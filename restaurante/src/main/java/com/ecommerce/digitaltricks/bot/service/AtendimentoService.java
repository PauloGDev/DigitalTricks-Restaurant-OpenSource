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

    public AtendimentoService(ConversaRepository conversas, MensagemWhatsappRepository mensagens, WhatsAppSenderService sender,
                              WhatsAppConexaoService conexao, ClienteRepository clientes, SimpMessagingTemplate messaging,
                              com.ecommerce.digitaltricks.admin.repository.EmpresaRepository empresas) {
        this.conversas = conversas;
        this.mensagens = mensagens;
        this.sender = sender;
        this.conexao = conexao;
        this.clientes = clientes;
        this.messaging = messaging;
        this.empresas = empresas;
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

    /** Mensagem recebida do cliente. Devolve a conversa atualizada (para o bot decidir o que responder). */
    @Transactional
    public Conversa registrarEntrada(Long conversaId, String texto, String nomeContato) {
        Conversa c = conversas.findById(conversaId).orElseThrow();
        Instant agora = Instant.now();
        MensagemWhatsapp m = new MensagemWhatsapp();
        m.setConversa(c);
        m.setDirecao(Direcao.ENTRADA);
        m.setAutor(Autor.CLIENTE);
        m.setTexto(limitar(texto));
        m.setCriadoEm(agora);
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
    public void enviarDoBot(Long conversaId, NumeroWhatsapp numero, String texto) {
        Conversa c = conversas.findById(conversaId).orElseThrow();
        try {
            enviar(c, numero, texto, Autor.BOT, null);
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

    /** Envia, guarda no histórico e atualiza a conversa. Em caso de falha, guarda o motivo e repassa o erro. */
    private MensagemWhatsapp enviar(Conversa c, NumeroWhatsapp numero, String texto, Autor autor, String atendente) {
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
            m.setWamid(extrairWamid(sender.sendText(numero, c.getTelefone(), texto)));
        } catch (WhatsAppSenderService.FalhaWhatsApp e) {
            falha = e.getMessage();
        }
        m.setFalha(falha);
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
        r.put("criadoEm", m.getCriadoEm());
        return r;
    }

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
