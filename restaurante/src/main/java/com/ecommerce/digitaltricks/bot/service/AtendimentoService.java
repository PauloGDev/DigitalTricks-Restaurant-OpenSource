package com.ecommerce.digitaltricks.bot.service;

import com.ecommerce.digitaltricks.bot.enums.EstadoBot;
import com.ecommerce.digitaltricks.bot.model.Conversa;
import com.ecommerce.digitaltricks.bot.model.MensagemWhatsapp;
import com.ecommerce.digitaltricks.bot.model.MensagemWhatsapp.Autor;
import com.ecommerce.digitaltricks.bot.model.MensagemWhatsapp.Direcao;
import com.ecommerce.digitaltricks.bot.model.NumeroWhatsapp;
import com.ecommerce.digitaltricks.bot.repository.ConversaRepository;
import com.ecommerce.digitaltricks.bot.repository.MensagemWhatsappRepository;
import com.ecommerce.digitaltricks.customer.repository.ClienteRepository;
import com.ecommerce.digitaltricks.shared.exception.NotFoundException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.Instant;
import java.time.LocalDateTime;
import java.util.*;

/**
 * Atendimento pelo WhatsApp: guarda o histórico das conversas, envia as respostas (do bot ou da equipe)
 * e avisa o painel em tempo real pelo canal {@code /topic/empresas/{id}/atendimento}.
 */
@Service
public class AtendimentoService {
    private static final Logger log = LoggerFactory.getLogger(AtendimentoService.class);
    private static final ObjectMapper JSON = new ObjectMapper();
    private static final int LIMITE_TEXTO = 4096;
    private static final int HISTORICO = 200;

    private final ConversaRepository conversas;
    private final MensagemWhatsappRepository mensagens;
    private final WhatsAppSenderService sender;
    private final WhatsAppConexaoService conexao;
    private final ClienteRepository clientes;
    private final SimpMessagingTemplate messaging;
    private final com.ecommerce.digitaltricks.admin.repository.EmpresaRepository empresas;
    private final com.ecommerce.digitaltricks.notificacao.service.AvisoPainelService avisos;

    public AtendimentoService(ConversaRepository conversas, MensagemWhatsappRepository mensagens, WhatsAppSenderService sender,
                              WhatsAppConexaoService conexao, ClienteRepository clientes, SimpMessagingTemplate messaging,
                              com.ecommerce.digitaltricks.admin.repository.EmpresaRepository empresas,
                              com.ecommerce.digitaltricks.notificacao.service.AvisoPainelService avisos) {
        this.conversas = conversas;
        this.mensagens = mensagens;
        this.sender = sender;
        this.conexao = conexao;
        this.clientes = clientes;
        this.messaging = messaging;
        this.empresas = empresas;
        this.avisos = avisos;
    }

    /* ───────────── Telefone ───────────── */

    /**
     * O WhatsApp entrega o telefone no formato internacional (55 + DDD + número), às vezes sem o 9 do celular.
     * Os pedidos e clientes guardam só DDD + número. Devolve as formas possíveis, da mais provável à menos.
     */
    public static List<String> telefonesPossiveis(String internacional) {
        String t = internacional == null ? "" : internacional.replaceAll("\\D", "");
        LinkedHashSet<String> r = new LinkedHashSet<>();
        if (t.startsWith("55") && (t.length() == 12 || t.length() == 13)) {
            String local = t.substring(2);
            r.add(local);
            if (local.length() == 10) r.add(local.substring(0, 2) + "9" + local.substring(2));
        }
        r.add(t);
        return new ArrayList<>(r);
    }

    /**
     * Telefone guardado no pedido (DDD + número) → formas em que o WhatsApp pode identificar o cliente:
     * com 55 e, para celular, também sem o 9 (contas antigas do WhatsApp no Brasil).
     */
    public static List<String> internacionaisPossiveis(String telefoneLocal) {
        String t = telefoneLocal == null ? "" : telefoneLocal.replaceAll("\\D", "");
        if (t.startsWith("55") && (t.length() == 12 || t.length() == 13)) t = t.substring(2);
        LinkedHashSet<String> r = new LinkedHashSet<>();
        if (t.length() == 10 || t.length() == 11) {
            r.add("55" + t);
            if (t.length() == 11 && t.charAt(2) == '9') r.add("55" + t.substring(0, 2) + t.substring(3));
        } else if (!t.isEmpty()) r.add(t);
        return new ArrayList<>(r);
    }

    private Optional<Conversa> conversaDoTelefone(Long empresaId, String telefoneLocal) {
        for (String t : internacionaisPossiveis(telefoneLocal)) {
            var c = conversas.findByTelefoneAndEmpresaId(t, empresaId);
            if (c.isPresent()) return c;
        }
        return Optional.empty();
    }

    /** O cliente escreveu para a loja nas últimas 24h? (dá para mandar texto livre) */
    @Transactional(readOnly = true)
    public boolean janelaAberta(Long empresaId, String telefoneLocal) {
        return conversaDoTelefone(empresaId, telefoneLocal).map(c -> c.janelaAberta(Instant.now())).orElse(false);
    }

    /**
     * Aviso automático enviado (ou tentado) a um cliente: entra no histórico do atendimento.
     * Transação própria: é chamado logo depois do commit do pedido (fila de avisos).
     */
    @Transactional(propagation = org.springframework.transaction.annotation.Propagation.REQUIRES_NEW)
    public void registrarAvisoAutomatico(Long empresaId, String telefoneLocal, String texto, String respostaMeta, String falha) {
        Conversa c = conversaDoTelefone(empresaId, telefoneLocal).orElseGet(() -> {
            Conversa nova = new Conversa();
            nova.setTelefone(internacionaisPossiveis(telefoneLocal).stream().findFirst().orElse(telefoneLocal));
            nova.setEmpresa(empresas.getReferenceById(empresaId));
            nova.setEstado(EstadoBot.INICIO);
            return conversas.save(nova);
        });
        Instant agora = Instant.now();
        MensagemWhatsapp m = new MensagemWhatsapp();
        m.setConversa(c);
        m.setDirecao(Direcao.SAIDA);
        m.setAutor(Autor.SISTEMA);
        m.setTexto(limitar(texto));
        m.setWamid(extrairWamid(respostaMeta));
        m.setFalha(falha);
        m.setStatus(falha != null ? "FALHOU" : m.getWamid() != null ? "ENVIADA" : null);
        m.setStatusEm(agora);
        m.setCriadoEm(agora);
        mensagens.save(m);
        c.setUltimaMensagemEm(agora);
        c.setUltimaPrevia(previa(texto));
        conversas.save(c);
        publicar(c, "MENSAGEM");
    }

    public static String formatarTelefone(String internacional) {
        String t = internacional == null ? "" : internacional.replaceAll("\\D", "");
        if (t.startsWith("55") && t.length() == 13) return "+55 (" + t.substring(2, 4) + ") " + t.substring(4, 9) + "-" + t.substring(9);
        if (t.startsWith("55") && t.length() == 12) return "+55 (" + t.substring(2, 4) + ") " + t.substring(4, 8) + "-" + t.substring(8);
        return t.isEmpty() ? "" : "+" + t;
    }

    /* ───────────── Webhook / bot ───────────── */

    /** Mídia recebida do cliente (id na Meta, tipo e nome do arquivo). */
    public record MidiaRecebida(String id, String tipo, String nome) {}

    /** Mensagem interativa do bot e o texto usado se o WhatsApp recusar a versão com botões. */
    public record Interativo(Map<String, Object> conteudo, String textoAlternativo) {}

    /** Mensagem recebida do cliente. Devolve a conversa atualizada (para o bot decidir o que responder). */
    @Transactional
    public Conversa registrarEntrada(Long conversaId, String texto, String nomeContato) { return registrarEntrada(conversaId, texto, nomeContato, null); }

    @Transactional
    public Conversa registrarEntrada(Long conversaId, String texto, String nomeContato, MidiaRecebida midia) {
        Conversa c = conversas.findById(conversaId).orElseThrow();
        Instant agora = Instant.now();
        MensagemWhatsapp m = new MensagemWhatsapp();
        m.setConversa(c);
        m.setDirecao(Direcao.ENTRADA);
        m.setAutor(Autor.CLIENTE);
        m.setTexto(limitar(texto));
        m.setCriadoEm(agora);
        if (midia != null && midia.id() != null) {
            m.setMidiaId(corte(midia.id(), 128));
            m.setMidiaTipo(corte(midia.tipo(), 100));
            m.setMidiaNome(corte(midia.nome(), 200));
        }
        mensagens.save(m);
        if (nomeContato != null && !nomeContato.isBlank()) c.setNomeContato(nomeContato.trim());
        c.setUltimaEntradaEm(agora);
        c.setUltimaMensagemEm(agora);
        c.setUltimaInteracao(LocalDateTime.now());
        c.setUltimaPrevia(previa(texto));
        c.setNaoLidas(c.getNaoLidas() + 1);
        conversas.save(c);
        publicar(c, "MENSAGEM_CLIENTE"); // o painel avisa a equipe quando a conversa está com uma pessoa
        return c;
    }

    /** Resposta automática do bot. Falha de envio fica registrada na mensagem e não interrompe o webhook. */
    @Transactional
    public void enviarDoBot(Long conversaId, NumeroWhatsapp numero, String texto) { enviarDoBot(conversaId, numero, texto, null); }

    /** Resposta do bot com botões; se o WhatsApp recusar os botões, manda o texto alternativo. */
    @Transactional
    public void enviarDoBot(Long conversaId, NumeroWhatsapp numero, String texto, Interativo interativo) {
        Conversa c = conversas.findById(conversaId).orElseThrow();
        try {
            enviar(c, numero, texto, Autor.BOT, null, interativo);
        } catch (WhatsAppSenderService.FalhaWhatsApp e) {
            log.warn("Bot não conseguiu responder pelo WhatsApp: {}", e.getMessage());
        }
    }

    @Transactional
    public void alterarEstado(Long conversaId, EstadoBot estado) {
        Conversa c = conversas.findById(conversaId).orElseThrow();
        c.setEstado(estado);
        conversas.save(c);
    }

    /** O cliente pediu para falar com uma pessoa: o bot para de responder e a loja é avisada. */
    @Transactional
    public void solicitarAtendente(Long conversaId) {
        Conversa c = conversas.findById(conversaId).orElseThrow();
        c.setEstado(EstadoBot.AGUARDANDO_HUMANO);
        c.setAtendenteSolicitadoEm(Instant.now());
        conversas.save(c);
        publicar(c, "ATENDENTE_SOLICITADO");
    }

    private MensagemWhatsapp enviar(Conversa c, NumeroWhatsapp numero, String texto, Autor autor, String atendente) {
        return enviar(c, numero, texto, autor, atendente, null);
    }

    /** Envia, guarda no histórico e atualiza a conversa. Em caso de falha, guarda o motivo e repassa o erro. */
    private MensagemWhatsapp enviar(Conversa c, NumeroWhatsapp numero, String texto, Autor autor, String atendente, Interativo interativo) {
        Instant agora = Instant.now();
        MensagemWhatsapp m = new MensagemWhatsapp();
        m.setConversa(c);
        m.setDirecao(Direcao.SAIDA);
        m.setAutor(autor);
        m.setAtendente(atendente);
        m.setTexto(limitar(texto));
        m.setCriadoEm(agora);
        String falha = null;
        try {
            String resposta;
            if (interativo == null) resposta = sender.sendText(numero, c.getTelefone(), texto);
            else {
                try { resposta = sender.enviarInterativo(numero, c.getTelefone(), interativo.conteudo()); }
                catch (WhatsAppSenderService.FalhaWhatsApp e) {
                    log.info("Mensagem com botões recusada ({}); enviando só texto.", e.getMessage());
                    m.setTexto(limitar(interativo.textoAlternativo()));
                    resposta = sender.sendText(numero, c.getTelefone(), interativo.textoAlternativo());
                }
            }
            m.setWamid(extrairWamid(resposta));
        } catch (WhatsAppSenderService.FalhaWhatsApp e) {
            falha = e.getMessage();
        }
        m.setFalha(falha);
        m.setStatus(falha == null ? (m.getWamid() == null ? null : "ENVIADA") : "FALHOU");
        m.setStatusEm(agora);
        mensagens.save(m);
        c.setUltimaMensagemEm(agora);
        c.setUltimaPrevia(previa(texto));
        conversas.save(c);
        publicar(c, "MENSAGEM");
        if (falha != null) throw new WhatsAppSenderService.FalhaWhatsApp(falha);
        return m;
    }

    /* ───────────── Painel ───────────── */

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listar(Long empresaId) {
        Instant agora = Instant.now();
        return conversas.findTop100ByEmpresaIdAndUltimaMensagemEmNotNullOrderByUltimaMensagemEmDesc(empresaId)
                .stream().map(c -> resumo(c, agora)).toList();
    }

    /** Abre a conversa no painel: devolve o histórico e zera as não lidas. */
    @Transactional
    public Map<String, Object> abrir(Long empresaId, Long conversaId) {
        Conversa c = buscar(empresaId, conversaId);
        if (c.getNaoLidas() > 0) { c.setNaoLidas(0); conversas.save(c); }
        List<MensagemWhatsapp> recentes = new ArrayList<>(mensagens.findByConversaIdOrderByCriadoEmDescIdDesc(c.getId(), PageRequest.of(0, HISTORICO)));
        Collections.reverse(recentes);
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("conversa", resumo(c, Instant.now()));
        r.put("mensagens", recentes.stream().map(AtendimentoService::mensagem).toList());
        return r;
    }

    /** A equipe responde pelo painel (assume a conversa automaticamente). */
    @Transactional(noRollbackFor = IllegalArgumentException.class)
    public Map<String, Object> responder(Long empresaId, Long conversaId, String texto, String usuario) {
        String corpo = texto == null ? "" : texto.trim();
        if (corpo.isEmpty()) throw new IllegalArgumentException("Escreva a mensagem.");
        if (corpo.length() > LIMITE_TEXTO) throw new IllegalArgumentException("A mensagem pode ter no máximo " + LIMITE_TEXTO + " caracteres.");
        Conversa c = buscar(empresaId, conversaId);
        if (!c.janelaAberta(Instant.now()))
            throw new IllegalArgumentException("Passaram mais de 24 horas desde a última mensagem do cliente. Pela regra do WhatsApp, só é possível responder depois que ele escrever de novo.");
        NumeroWhatsapp numero = conexao.conectado(empresaId)
                .orElseThrow(() -> new IllegalArgumentException("Conecte o WhatsApp da loja em Perfil do restaurante → WhatsApp."));
        c.setEstado(EstadoBot.EM_ATENDIMENTO);
        c.setAtendente(usuario);
        c.setNaoLidas(0);
        try {
            enviar(c, numero, corpo, Autor.ATENDENTE, usuario);
        } catch (WhatsAppSenderService.FalhaWhatsApp e) {
            throw new IllegalArgumentException("O WhatsApp não entregou a mensagem: " + e.getMessage());
        }
        return abrir(empresaId, conversaId);
    }

    /** A equipe envia uma foto (JPG/PNG, até 5 MB) ou um PDF (até 8 MB) pelo painel. */
    @Transactional(noRollbackFor = IllegalArgumentException.class)
    public Map<String, Object> responderComArquivo(Long empresaId, Long conversaId, byte[] bytes, String mime, String nomeArquivo, String legenda, String usuario) {
        String tipoMime = mime == null ? "" : mime.toLowerCase(Locale.ROOT).split(";")[0].trim();
        String tipo = switch (tipoMime) {
            case "image/jpeg", "image/png" -> "image";
            case "application/pdf" -> "document";
            default -> throw new IllegalArgumentException("Envie uma foto (JPG ou PNG) ou um PDF.");
        };
        if (bytes == null || bytes.length == 0) throw new IllegalArgumentException("Escolha o arquivo.");
        if ("image".equals(tipo) && bytes.length > 5 * 1024 * 1024) throw new IllegalArgumentException("A foto pode ter no máximo 5 MB.");
        if (bytes.length > 8 * 1024 * 1024) throw new IllegalArgumentException("O PDF pode ter no máximo 8 MB.");
        if (!"image".equals(tipo) && !assinaturaPdf(bytes)) throw new IllegalArgumentException("O arquivo não é um PDF válido.");
        if ("image".equals(tipo) && !assinaturaImagem(bytes, tipoMime)) throw new IllegalArgumentException("O arquivo não é uma imagem JPG ou PNG válida.");
        String legendaLimpa = legenda == null ? "" : legenda.trim();
        if (legendaLimpa.length() > 1024) throw new IllegalArgumentException("A legenda pode ter no máximo 1024 caracteres.");
        String nome = nomeArquivo == null || nomeArquivo.isBlank() ? ("image".equals(tipo) ? "foto" : "documento.pdf") : nomeArquivo.replaceAll("[\\/\r\n\t]", "_");
        Conversa c = buscar(empresaId, conversaId);
        if (!c.janelaAberta(Instant.now()))
            throw new IllegalArgumentException("Passaram mais de 24 horas desde a última mensagem do cliente. Pela regra do WhatsApp, só é possível responder depois que ele escrever de novo.");
        NumeroWhatsapp numero = conexao.conectado(empresaId)
                .orElseThrow(() -> new IllegalArgumentException("Conecte o WhatsApp da loja em Perfil do restaurante → WhatsApp."));
        c.setEstado(EstadoBot.EM_ATENDIMENTO);
        c.setAtendente(usuario);
        c.setNaoLidas(0);
        Instant agora = Instant.now();
        MensagemWhatsapp m = new MensagemWhatsapp();
        m.setConversa(c);
        m.setDirecao(Direcao.SAIDA);
        m.setAutor(Autor.ATENDENTE);
        m.setAtendente(usuario);
        String rotulo = "image".equals(tipo) ? "📷 Foto" : "📄 " + corte(nome, 120);
        m.setTexto(limitar(legendaLimpa.isEmpty() ? rotulo : rotulo + "\n" + legendaLimpa));
        m.setMidiaTipo(tipoMime);
        m.setMidiaNome(corte(nome, 200));
        m.setCriadoEm(agora);
        String falha = null;
        try {
            var envio = sender.enviarMidia(numero, c.getTelefone(), tipo, bytes, tipoMime, nome, legendaLimpa);
            m.setWamid(extrairWamid(envio.resposta()));
            m.setMidiaId(envio.midiaId());
        } catch (WhatsAppSenderService.FalhaWhatsApp e) {
            falha = e.getMessage();
        }
        m.setFalha(falha);
        m.setStatus(falha == null ? (m.getWamid() == null ? null : "ENVIADA") : "FALHOU");
        m.setStatusEm(agora);
        mensagens.save(m);
        c.setUltimaMensagemEm(agora);
        c.setUltimaPrevia(previa(m.getTexto()));
        conversas.save(c);
        publicar(c, "MENSAGEM");
        if (falha != null) throw new IllegalArgumentException("O WhatsApp não entregou o arquivo: " + falha);
        return abrir(empresaId, conversaId);
    }

    private static boolean assinaturaPdf(byte[] b) { return b.length > 4 && b[0] == '%' && b[1] == 'P' && b[2] == 'D' && b[3] == 'F'; }

    private static boolean assinaturaImagem(byte[] b, String mime) {
        if ("image/png".equals(mime)) return b.length > 8 && (b[0] & 0xFF) == 0x89 && b[1] == 'P' && b[2] == 'N' && b[3] == 'G';
        return b.length > 3 && (b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8 && (b[2] & 0xFF) == 0xFF;
    }

    /** Arquivo de uma mensagem da conversa (foto, áudio, documento), buscado na Meta. */
    @Transactional(readOnly = true)
    public WhatsAppSenderService.Midia arquivoDaMensagem(Long empresaId, Long conversaId, Long mensagemId) {
        Conversa c = buscar(empresaId, conversaId);
        MensagemWhatsapp m = mensagens.findByIdAndConversaId(mensagemId, c.getId())
                .filter(x -> x.getMidiaId() != null).orElseThrow(() -> new NotFoundException("Arquivo não encontrado"));
        NumeroWhatsapp numero = conexao.conectado(empresaId)
                .orElseThrow(() -> new IllegalArgumentException("Conecte o WhatsApp da loja para abrir os arquivos."));
        try { return sender.baixarMidia(numero, m.getMidiaId()); }
        catch (WhatsAppSenderService.FalhaWhatsApp e) { throw new IllegalArgumentException(e.getMessage()); }
    }

    private static final Map<String, Integer> ORDEM_STATUS = Map.of("ENVIADA", 1, "ENTREGUE", 2, "LIDA", 3, "FALHOU", 4);

    /**
     * Aviso de status da Meta (sent, delivered, read, failed) para uma mensagem enviada pela loja.
     * O status só avança (um "entregue" atrasado não desfaz o "lida"); falha registra o motivo.
     */
    @Transactional
    public void atualizarStatus(String wamid, String statusMeta, String motivoFalha) {
        if (wamid == null || statusMeta == null) return;
        String novo = switch (statusMeta) {
            case "sent" -> "ENVIADA";
            case "delivered" -> "ENTREGUE";
            case "read" -> "LIDA";
            case "failed" -> "FALHOU";
            default -> null;
        };
        if (novo == null) return;
        mensagens.findFirstByWamid(wamid).ifPresent(m -> {
            int atual = m.getStatus() == null ? 0 : ORDEM_STATUS.getOrDefault(m.getStatus(), 0);
            boolean falhaAntesDeEntregar = "FALHOU".equals(novo) && atual <= 1;
            if (!falhaAntesDeEntregar && ORDEM_STATUS.get(novo) <= atual) return;
            if ("FALHOU".equals(novo) && !falhaAntesDeEntregar) return;
            m.setStatus(novo);
            m.setStatusEm(Instant.now());
            if ("FALHOU".equals(novo)) m.setFalha(corte(motivoFalha == null || motivoFalha.isBlank() ? "O WhatsApp não conseguiu entregar." : motivoFalha, 500));
            mensagens.save(m);
            publicar(m.getConversa(), "STATUS_MENSAGEM");
        });
    }

    @Transactional
    public Map<String, Object> assumir(Long empresaId, Long conversaId, String usuario) {
        Conversa c = buscar(empresaId, conversaId);
        c.setEstado(EstadoBot.EM_ATENDIMENTO);
        c.setAtendente(usuario);
        c.setNaoLidas(0);
        conversas.save(c);
        publicar(c, "ESTADO");
        return abrir(empresaId, conversaId);
    }

    /** Encerra o atendimento humano: a próxima mensagem do cliente volta a ser respondida pelo bot. */
    @Transactional
    public Map<String, Object> devolverAoBot(Long empresaId, Long conversaId) {
        Conversa c = buscar(empresaId, conversaId);
        boolean estavaComHumano = c.getEstado() == EstadoBot.EM_ATENDIMENTO || c.getEstado() == EstadoBot.AGUARDANDO_HUMANO;
        c.setEstado(EstadoBot.INICIO);
        c.setAtendente(null);
        c.setAtendenteSolicitadoEm(null);
        conversas.save(c);
        if (estavaComHumano && c.janelaAberta(Instant.now())) {
            conexao.conectado(empresaId).ifPresent(numero -> {
                try { enviar(c, numero, "✅ Atendimento encerrado. Se precisar de algo, é só mandar uma mensagem.", Autor.BOT, null); }
                catch (WhatsAppSenderService.FalhaWhatsApp e) { log.warn("Aviso de encerramento não entregue: {}", e.getMessage()); }
            });
        }
        publicar(c, "ESTADO");
        return abrir(empresaId, conversaId);
    }

    private Conversa buscar(Long empresaId, Long conversaId) {
        return conversas.findByIdAndEmpresaId(conversaId, empresaId).orElseThrow(() -> new NotFoundException("Conversa não encontrada"));
    }

    /* ───────────── Formato para o painel ───────────── */

    private Map<String, Object> resumo(Conversa c, Instant agora) {
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("id", c.getId());
        r.put("telefone", formatarTelefone(c.getTelefone()));
        r.put("nome", nome(c));
        r.put("previa", c.getUltimaPrevia());
        r.put("naoLidas", c.getNaoLidas());
        r.put("estado", estadoPainel(c.getEstado()));
        r.put("atendente", c.getAtendente());
        r.put("ultimaMensagemEm", c.getUltimaMensagemEm());
        r.put("janelaAberta", c.janelaAberta(agora));
        r.put("janelaFechaEm", c.getUltimaEntradaEm() == null ? null : c.getUltimaEntradaEm().plusSeconds(24 * 3600));
        r.put("atendenteSolicitadoEm", c.getAtendenteSolicitadoEm());
        return r;
    }

    /** Nome do cliente cadastrado com o mesmo telefone; senão, o nome do perfil do WhatsApp. */
    private String nome(Conversa c) {
        for (String telefone : telefonesPossiveis(c.getTelefone())) {
            var cliente = clientes.findByTelefone(telefone);
            if (cliente.isPresent() && cliente.get().getPerfil() != null && cliente.get().getPerfil().getNomeCompleto() != null)
                return cliente.get().getPerfil().getNomeCompleto();
        }
        return c.getNomeContato();
    }

    private static String estadoPainel(EstadoBot estado) {
        if (estado == EstadoBot.AGUARDANDO_HUMANO) return "AGUARDANDO";
        if (estado == EstadoBot.EM_ATENDIMENTO) return "EM_ATENDIMENTO";
        return "BOT";
    }

    private static Map<String, Object> mensagem(MensagemWhatsapp m) {
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("id", m.getId());
        r.put("direcao", m.getDirecao());
        r.put("autor", m.getAutor());
        r.put("atendente", m.getAtendente());
        r.put("texto", m.getTexto());
        r.put("falha", m.getFalha());
        r.put("status", m.getStatus());
        if (m.getMidiaId() != null || m.getMidiaTipo() != null)
            r.put("midia", Map.of("tipo", m.getMidiaTipo() == null ? "" : m.getMidiaTipo(), "nome", m.getMidiaNome() == null ? "" : m.getMidiaNome(),
                    "disponivel", m.getMidiaId() != null));
        r.put("criadoEm", m.getCriadoEm());
        return r;
    }

    private static String corte(String s, int max) { return s == null || s.length() <= max ? s : s.substring(0, max); }

    private static String limitar(String texto) {
        String t = texto == null ? "" : texto;
        return t.length() > LIMITE_TEXTO ? t.substring(0, LIMITE_TEXTO) : t;
    }

    private static String previa(String texto) {
        String t = texto == null ? "" : texto.replaceAll("\\s+", " ").trim();
        return t.length() > 120 ? t.substring(0, 117) + "…" : t;
    }

    private static String extrairWamid(String resposta) {
        try { return JSON.readTree(resposta == null ? "{}" : resposta).path("messages").path(0).path("id").asText(null); }
        catch (Exception e) { return null; }
    }

    /** Aviso do sino: cliente pediu atendente, ou escreveu numa conversa que está com a equipe. */
    private com.ecommerce.digitaltricks.notificacao.service.AvisoPainelService.Aviso avisoDoPainel(Conversa c, String tipo) {
        String estado = estadoPainel(c.getEstado());
        String quem = c.getNomeContato() != null && !c.getNomeContato().isBlank() ? c.getNomeContato()
                : c.getTelefone() != null ? formatarTelefone(c.getTelefone()) : "Um cliente";
        if ("ATENDENTE_SOLICITADO".equals(tipo))
            return new com.ecommerce.digitaltricks.notificacao.service.AvisoPainelService.Aviso("atd-" + c.getId() + "-" + System.currentTimeMillis(), "atendimento",
                    quem + " pediu um atendente", "O bot parou de responder. Abra Atendimento para continuar a conversa.", "atendimento", false, false, null, c.getId(), null, false);
        if ("MENSAGEM_CLIENTE".equals(tipo) && ("EM_ATENDIMENTO".equals(estado) || "AGUARDANDO".equals(estado)))
            return new com.ecommerce.digitaltricks.notificacao.service.AvisoPainelService.Aviso("msg-" + c.getId(), "atendimento",
                    "Nova mensagem de " + quem, c.getUltimaPrevia() != null ? c.getUltimaPrevia() : "Abra Atendimento para responder.", "atendimento", false, false, null, c.getId(), null, true);
        return null;
    }

    /** Avisa o painel da loja depois que a transação for gravada. */
    private void publicar(Conversa c, String tipo) {
        Long empresaId = c.getEmpresa().getId();
        Map<String, Object> evento = new LinkedHashMap<>();
        evento.put("tipo", tipo);
        evento.put("empresaId", empresaId);
        evento.put("conversaId", c.getId());
        evento.put("nome", c.getNomeContato());
        evento.put("telefone", formatarTelefone(c.getTelefone()));
        evento.put("previa", c.getUltimaPrevia());
        evento.put("estado", estadoPainel(c.getEstado()));
        evento.put("criadoEm", java.time.Instant.now().toString());
        var aviso = avisoDoPainel(c, tipo);
        if (aviso != null) {
            avisos.registrar(empresaId, aviso); // sino de cada pessoa da equipe, com a mesma chave do evento
            evento.put("avisoChave", aviso.chave());
        }
        String destino = "/topic/empresas/" + empresaId + "/atendimento";
        Runnable enviar = () -> {
            try { messaging.convertAndSend(destino, evento); } catch (Exception e) { log.warn("Falha ao avisar o painel: {}", e.getMessage()); }
        };
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override public void afterCommit() { enviar.run(); }
            });
        } else enviar.run();
    }
}
