package com.ecommerce.digitaltricks.mesa.service;

import com.ecommerce.digitaltricks.admin.model.Empresa;
import com.ecommerce.digitaltricks.admin.repository.EmpresaRepository;
import com.ecommerce.digitaltricks.mesa.model.ComandaMesa;
import com.ecommerce.digitaltricks.mesa.model.Mesa;
import com.ecommerce.digitaltricks.mesa.repository.ComandaMesaRepository;
import com.ecommerce.digitaltricks.mesa.repository.MesaRepository;
import com.ecommerce.digitaltricks.order.enums.StatusPagamento;
import com.ecommerce.digitaltricks.order.enums.StatusPedido;
import com.ecommerce.digitaltricks.order.enums.TipoPagamento;
import com.ecommerce.digitaltricks.order.model.Pedido;
import com.ecommerce.digitaltricks.order.model.PedidoStatusLog;
import com.ecommerce.digitaltricks.order.repository.PedidoRepository;
import com.ecommerce.digitaltricks.order.repository.PedidoStatusLogRepository;
import com.ecommerce.digitaltricks.order.service.NotificacaoPedidoService;
import com.ecommerce.digitaltricks.shared.exception.NotFoundException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.*;

/**
 * Mesas e comandas: junta os pedidos de cada mesa, recebe o chamado do garçom e o pedido de conta
 * vindos do celular do cliente e permite à equipe fechar a conta.
 */
@Service
public class MesaService {
    private static final Logger log = LoggerFactory.getLogger(MesaService.class);
    /** Pedidos mais antigos que isso não reabrem a comanda (mesa esquecida aberta no dia anterior). */
    static final Duration JANELA_ABERTURA = Duration.ofHours(12);
    /** Chamados repetidos dentro deste intervalo não geram novo aviso. */
    static final Duration INTERVALO_CHAMADO = Duration.ofSeconds(60);
    public static final Set<String> FORMAS = Set.of("DINHEIRO", "CARTAO", "PIX");
    private static final int MAX_MESAS = 300;

    private final MesaRepository mesas;
    private final ComandaMesaRepository comandas;
    private final PedidoRepository pedidos;
    private final PedidoStatusLogRepository logs;
    private final EmpresaRepository empresas;
    private final NotificacaoPedidoService notificacoes;
    private final SimpMessagingTemplate messaging;
    private final com.ecommerce.digitaltricks.notificacao.service.AvisoPainelService avisos;

    public MesaService(MesaRepository mesas, ComandaMesaRepository comandas, PedidoRepository pedidos, PedidoStatusLogRepository logs,
                       EmpresaRepository empresas, NotificacaoPedidoService notificacoes, SimpMessagingTemplate messaging,
                       com.ecommerce.digitaltricks.notificacao.service.AvisoPainelService avisos) {
        this.mesas = mesas; this.comandas = comandas; this.pedidos = pedidos; this.logs = logs;
        this.empresas = empresas; this.notificacoes = notificacoes; this.messaging = messaging; this.avisos = avisos;
    }

    /* ───────────── Equipe ───────────── */

    @Transactional
    public List<Map<String, Object>> listar(Long empresaId) {
        LocalDateTime agora = LocalDateTime.now().truncatedTo(java.time.temporal.ChronoUnit.MICROS);
        // Mesa usada num pedido (QR Code ou balcão) entra na lista mesmo sem cadastro prévio.
        for (Integer numero : pedidos.mesasComPedidoDesde(empresaId, agora.minus(JANELA_ABERTURA)))
            if (numero != null && numero > 0 && numero <= 9999 && mesas.findByEmpresaIdAndNumero(empresaId, numero).isEmpty())
                mesas.save(new Mesa(empresaId, numero));
        List<Map<String, Object>> lista = new ArrayList<>();
        for (Mesa m : mesas.findByEmpresaIdOrderByNumeroAsc(empresaId)) {
            Optional<ComandaMesa> c = comandaAtual(empresaId, m.getNumero(), false);
            if (!m.isAtiva() && c.isEmpty()) continue;
            lista.add(resumo(m.getNumero(), c.orElse(null), false));
        }
        return lista;
    }

    @Transactional
    public Map<String, Object> conta(Long empresaId, int numero) {
        exigirMesa(empresaId, numero);
        return resumo(numero, comandaAtual(empresaId, numero, false).orElse(null), false);
    }

    @Transactional
    public List<Map<String, Object>> criar(Long empresaId, Integer quantidade, Integer numero) {
        if (quantidade == null && numero == null) throw new IllegalArgumentException("Informe a quantidade de mesas ou o número da mesa.");
        if (quantidade != null && (quantidade < 1 || quantidade > MAX_MESAS)) throw new IllegalArgumentException("Informe de 1 a " + MAX_MESAS + " mesas.");
        if (numero != null && (numero < 1 || numero > 9999)) throw new IllegalArgumentException("O número da mesa vai de 1 a 9999.");
        List<Integer> numeros = numero != null ? List.of(numero) : java.util.stream.IntStream.rangeClosed(1, quantidade).boxed().toList();
        for (int n : numeros) {
            Mesa m = mesas.findByEmpresaIdAndNumero(empresaId, n).orElseGet(() -> new Mesa(empresaId, n));
            m.setAtiva(true);
            mesas.save(m);
        }
        return listar(empresaId);
    }

    @Transactional
    public void remover(Long empresaId, int numero) {
        Mesa m = exigirMesa(empresaId, numero);
        if (comandaAtual(empresaId, numero, false).isPresent()) throw new IllegalArgumentException("Feche a conta da mesa " + numero + " antes de removê-la.");
        m.setAtiva(false);
        mesas.save(m);
    }

    @Transactional
    public Map<String, Object> atenderChamado(Long empresaId, int numero) {
        ComandaMesa c = comandaAtual(empresaId, numero, false).orElseThrow(() -> new IllegalArgumentException("A mesa " + numero + " não tem chamado aberto."));
        c.setGarcomChamadoEm(null);
        comandas.save(c);
        publicar(empresaId, "MESA_ATUALIZADA", numero, null);
        return resumo(numero, c, false);
    }

    @Transactional
    public Map<String, Object> fecharConta(Long empresaId, int numero, String forma, String usuario) {
        String formaNormalizada = forma == null || forma.isBlank() ? null : forma.trim().toUpperCase(Locale.ROOT);
        if (formaNormalizada != null && !FORMAS.contains(formaNormalizada)) throw new IllegalArgumentException("Forma de pagamento inválida.");
        ComandaMesa c = comandaAtual(empresaId, numero, false).orElseThrow(() -> new IllegalArgumentException("A mesa " + numero + " não tem conta aberta."));
        List<Pedido> lista = pedidosDa(c);
        if (lista.stream().anyMatch(p -> p.getStatus() == StatusPedido.AGUARDANDO_PAGAMENTO))
            throw new IllegalArgumentException("Há pedido desta mesa aguardando pagamento online. Confirme ou cancele esse pedido antes de fechar a conta.");
        LocalDateTime agora = LocalDateTime.now().truncatedTo(java.time.temporal.ChronoUnit.MICROS);
        for (Pedido p : lista) {
            if (p.getStatus() == StatusPedido.CANCELADO || p.getTipoPagamento() != TipoPagamento.PAY_ON_DELIVERY
                    || p.getStatusPagamento() != StatusPagamento.PENDENTE) continue;
            p.setStatusPagamento(StatusPagamento.APROVADO);
            pedidos.save(p);
            PedidoStatusLog l = new PedidoStatusLog(p, p.getStatus(), agora);
            l.setStatusAnterior(p.getStatus()); l.setResponsavel(usuario); l.setMotivo("Conta da mesa " + numero + " fechada");
            logs.save(l);
            notificacoes.notificarAtualizacao(p, "PAGAMENTO");
        }
        c.fechar(agora, usuario, formaNormalizada);
        comandas.save(c);
        publicar(empresaId, "MESA_FECHADA", numero, formaNormalizada);
        return resumo(numero, c, false);
    }

    /**
     * Passa pedidos da conta aberta de uma mesa para outra (cliente trocou de mesa ou juntou mesas).
     * Sem {@code pedidoIds}, passa todos. A mesa de origem que fica sem pedidos é liberada.
     */
    @Transactional
    public Map<String, Object> transferir(Long empresaId, int origem, Integer destino, Collection<Long> pedidoIds, String usuario) {
        if (destino == null) throw new IllegalArgumentException("Escolha a mesa de destino.");
        if (destino == origem) throw new IllegalArgumentException("Escolha uma mesa diferente da atual.");
        exigirMesa(empresaId, destino);
        ComandaMesa c = comandaAtual(empresaId, origem, false).orElseThrow(() -> new IllegalArgumentException("A mesa " + origem + " não tem conta aberta."));
        List<Pedido> daMesa = pedidosDa(c);
        Set<Long> escolhidos = pedidoIds == null || pedidoIds.isEmpty() ? null : new HashSet<>(pedidoIds);
        List<Pedido> mover = daMesa.stream().filter(p -> escolhidos == null || escolhidos.contains(p.getId())).toList();
        if (mover.isEmpty() || (escolhidos != null && mover.size() != escolhidos.size()))
            throw new IllegalArgumentException("Escolha pedidos que estão na conta da mesa " + origem + ".");
        LocalDateTime agora = LocalDateTime.now().truncatedTo(java.time.temporal.ChronoUnit.MICROS);
        for (Pedido p : mover) {
            p.setNumeroMesa(destino);
            p.setMesaTransferidaEm(agora);
            pedidos.save(p);
            PedidoStatusLog l = new PedidoStatusLog(p, p.getStatus(), agora);
            l.setStatusAnterior(p.getStatus()); l.setResponsavel(usuario); l.setMotivo("Transferido da mesa " + origem + " para a mesa " + destino);
            logs.save(l);
        }
        pedidos.flush();
        if (mover.size() == daMesa.size()) {
            // Mesa de origem ficou vazia: libera, sem forma de pagamento (nada foi cobrado nela).
            c.fechar(agora, usuario, null);
            comandas.save(c);
        }
        comandaAtual(empresaId, destino, false);
        publicar(empresaId, "MESA_ATUALIZADA", origem, null);
        publicar(empresaId, "MESA_ATUALIZADA", destino, null);
        return resumo(destino, comandaAtual(empresaId, destino, false).orElse(null), false);
    }

    /* ───────────── Cliente (celular na mesa) ───────────── */

    @Transactional
    public Map<String, Object> contaPublica(String slug, int numero) {
        Empresa e = empresa(slug);
        exigirMesa(e.getId(), numero);
        return resumo(numero, comandaAtual(e.getId(), numero, false).orElse(null), true);
    }

    @Transactional
    public Map<String, Object> chamarGarcom(String slug, int numero) {
        Empresa e = empresa(slug);
        exigirMesa(e.getId(), numero);
        ComandaMesa c = comandaAtual(e.getId(), numero, true).orElseThrow();
        LocalDateTime agora = LocalDateTime.now().truncatedTo(java.time.temporal.ChronoUnit.MICROS);
        if (c.getGarcomChamadoEm() == null || c.getGarcomChamadoEm().isBefore(agora.minus(INTERVALO_CHAMADO))) {
            c.setGarcomChamadoEm(agora); // novo chamado (ou reforço depois de 1 min sem atendimento)
            comandas.save(c);
            publicar(e.getId(), "MESA_GARCOM", numero, null);
        }
        return resumo(numero, c, true);
    }

    @Transactional
    public Map<String, Object> pedirConta(String slug, int numero, String forma, Integer pessoas) {
        Integer dividirEm = pessoas == null || pessoas <= 1 ? null : Math.min(pessoas, 50);
        String formaNormalizada = forma == null ? "" : forma.trim().toUpperCase(Locale.ROOT);
        if (!FORMAS.contains(formaNormalizada)) throw new IllegalArgumentException("Escolha como vai pagar: dinheiro, cartão ou PIX.");
        Empresa e = empresa(slug);
        exigirMesa(e.getId(), numero);
        ComandaMesa c = comandaAtual(e.getId(), numero, false)
                .orElseThrow(() -> new IllegalArgumentException("Ainda não há pedidos nesta mesa."));
        Map<String, Object> antes = resumo(numero, c, true);
        if (((BigDecimal) antes.get("total")).signum() == 0) throw new IllegalArgumentException("Ainda não há pedidos nesta mesa.");
        LocalDateTime agora = LocalDateTime.now().truncatedTo(java.time.temporal.ChronoUnit.MICROS);
        boolean repetido = c.getContaPedidaEm() != null && formaNormalizada.equals(c.getFormaPagamentoPedida())
                && Objects.equals(dividirEm, c.getContaDividirEm()) && c.getContaPedidaEm().isAfter(agora.minus(INTERVALO_CHAMADO));
        if (!repetido) {
            c.setContaPedidaEm(agora);
            c.setFormaPagamentoPedida(formaNormalizada);
            c.setContaDividirEm(dividirEm);
            comandas.save(c);
            publicar(e.getId(), "MESA_CONTA", numero, formaNormalizada, dividirEm);
        }
        return resumo(numero, c, true);
    }

    /* ───────────── Comanda ───────────── */

    /**
     * Comanda aberta da mesa. Sem comanda aberta, abre uma se houver pedido da mesa depois da última
     * conta fechada (nas últimas 12h) ou se {@code criarSemPedido} (cliente chamou o garçom ao sentar).
     */
    Optional<ComandaMesa> comandaAtual(Long empresaId, int numero, boolean criarSemPedido) {
        Optional<ComandaMesa> aberta = comandas.findFirstByEmpresaIdAndNumeroMesaAndAbertaTrueOrderByAbertaEmDesc(empresaId, numero);
        if (aberta.isPresent()) return aberta;
        LocalDateTime agora = LocalDateTime.now().truncatedTo(java.time.temporal.ChronoUnit.MICROS);
        LocalDateTime desde = agora.minus(JANELA_ABERTURA);
        LocalDateTime ultimaFechada = comandas.findFirstByEmpresaIdAndNumeroMesaAndAbertaFalseOrderByFechadaEmDesc(empresaId, numero)
                .map(ComandaMesa::getFechadaEm).orElse(null);
        if (ultimaFechada != null && ultimaFechada.isAfter(desde)) desde = ultimaFechada.plusNanos(1000);
        Optional<Pedido> primeiro = pedidos.pedidosDaMesaDesde(empresaId, numero, desde)
                .stream().filter(p -> p.getStatus() != StatusPedido.CANCELADO).findFirst();
        if (primeiro.isEmpty() && !criarSemPedido) return Optional.empty();
        return Optional.of(comandas.save(new ComandaMesa(empresaId, numero, primeiro.map(MesaService::naMesaDesde).orElse(agora))));
    }

    List<Pedido> pedidosDa(ComandaMesa c) {
        return pedidos.pedidosDaMesaDesde(c.getEmpresaId(), c.getNumeroMesa(), c.getAbertaEm().truncatedTo(java.time.temporal.ChronoUnit.MICROS))
                .stream().filter(p -> c.getFechadaEm() == null || !naMesaDesde(p).isAfter(c.getFechadaEm())).toList();
    }

    /** Desde quando o pedido está na mesa atual: a hora do pedido ou a da transferência. */
    static LocalDateTime naMesaDesde(Pedido p) {
        LocalDateTime horario = p.getMesaTransferidaEm() != null ? p.getMesaTransferidaEm() : p.getData();
        // TIMESTAMP(6) não guarda nanossegundos. A entidade gerenciada pode ainda ter
        // o valor original depois do flush; usá-lo como limite excluía o próprio pedido.
        return horario.truncatedTo(java.time.temporal.ChronoUnit.MICROS);
    }

    /** Resumo da mesa. A versão pública não leva nome, telefone nem dados de pagamento do cliente. */
    Map<String, Object> resumo(int numero, ComandaMesa c, boolean publico) {
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("numero", numero);
        r.put("aberta", c != null && c.isAberta());
        BigDecimal total = BigDecimal.ZERO, pago = BigDecimal.ZERO;
        List<Map<String, Object>> lista = new ArrayList<>();
        if (c != null) {
            for (Pedido p : pedidosDa(c)) {
                boolean conta = p.getStatus() != StatusPedido.CANCELADO && p.getStatus() != StatusPedido.AGUARDANDO_PAGAMENTO;
                boolean pagoPedido = p.getStatusPagamento() == StatusPagamento.APROVADO;
                if (conta) {
                    total = total.add(nz(p.getTotal()));
                    if (pagoPedido) pago = pago.add(nz(p.getTotal()));
                }
                Map<String, Object> item = new LinkedHashMap<>();
                item.put("id", p.getId());
                item.put("status", p.getStatus().name());
                item.put("total", nz(p.getTotal()));
                item.put("pago", pagoPedido);
                item.put("pagoOnline", pagoPedido && p.getTipoPagamento() != TipoPagamento.PAY_ON_DELIVERY);
                item.put("criadoEm", p.getData());
                item.put("itens", p.getItens().stream().map(i -> Map.of("nome", i.getNomeProduto(), "quantidade", i.getQuantidade(), "total", nz(i.getTotalItem()))).toList());
                if (!publico) item.put("cliente", p.getNomeCompleto() == null ? "" : p.getNomeCompleto());
                lista.add(item);
            }
            r.put("abertaEm", c.getAbertaEm());
            r.put("garcomChamadoEm", c.getGarcomChamadoEm());
            r.put("contaPedidaEm", c.getContaPedidaEm());
            r.put("formaPagamentoPedida", c.getFormaPagamentoPedida());
            r.put("dividirEm", c.getContaDividirEm());
            if (!c.isAberta()) { r.put("fechadaEm", c.getFechadaEm()); r.put("formaPagamentoFechamento", c.getFormaPagamentoFechamento()); }
        }
        r.put("pedidos", lista);
        r.put("total", total);
        r.put("pago", pago);
        r.put("aPagar", total.subtract(pago).max(BigDecimal.ZERO));
        r.put("situacao", c == null || !c.isAberta() ? "LIVRE" : c.getContaPedidaEm() != null ? "CONTA" : c.getGarcomChamadoEm() != null ? "CHAMANDO" : "OCUPADA");
        return r;
    }

    private Mesa exigirMesa(Long empresaId, int numero) {
        return mesas.findByEmpresaIdAndNumero(empresaId, numero).filter(Mesa::isAtiva)
                .orElseThrow(() -> new NotFoundException("Mesa " + numero + " não encontrada."));
    }

    private Empresa empresa(String slug) {
        return empresas.findBySlugIgnoreCase(slug).orElseThrow(() -> new NotFoundException("Restaurante não encontrado."));
    }

    private static BigDecimal nz(BigDecimal v) { return v == null ? BigDecimal.ZERO : v; }

    private static final Map<String, String> FORMAS_TEXTO = Map.of("CARTAO", "cartão", "DINHEIRO", "dinheiro", "PIX", "PIX");

    /** Aviso do sino: mesa chamou o garçom ou pediu a conta. Textos iguais aos do painel. */
    static com.ecommerce.digitaltricks.notificacao.service.AvisoPainelService.Aviso avisoDoPainel(String tipo, int numero, String forma, Integer dividirEm) {
        String chave = "mesa-" + numero + "-" + ("MESA_GARCOM".equals(tipo) ? "garcom" : "conta") + "-" + System.currentTimeMillis();
        if ("MESA_GARCOM".equals(tipo))
            return new com.ecommerce.digitaltricks.notificacao.service.AvisoPainelService.Aviso(chave, "mesas", "Mesa " + numero + " chamou o garçom",
                    "O cliente está esperando atendimento na mesa.", "mesas", true, false, null, null, numero, false);
        if ("MESA_CONTA".equals(tipo))
            return new com.ecommerce.digitaltricks.notificacao.service.AvisoPainelService.Aviso(chave, "mesas", "Mesa " + numero + " pediu a conta",
                    "Vai pagar com " + FORMAS_TEXTO.getOrDefault(forma, "a forma escolhida no celular") + (dividirEm != null && dividirEm > 1 ? ", dividida em " + dividirEm + " pessoas" : "") + ".",
                    "mesas", true, false, null, null, numero, false);
        return null;
    }

    /** Avisa o painel depois que a transação for gravada. */
    private void publicar(Long empresaId, String tipo, int numero, String forma) { publicar(empresaId, tipo, numero, forma, null); }

    private void publicar(Long empresaId, String tipo, int numero, String forma, Integer dividirEm) {
        Map<String, Object> evento = new LinkedHashMap<>();
        evento.put("tipo", tipo);
        evento.put("empresaId", empresaId);
        evento.put("numeroMesa", numero);
        if (forma != null) evento.put("formaPagamento", forma);
        if (dividirEm != null) evento.put("dividirEm", dividirEm);
        var aviso = avisoDoPainel(tipo, numero, forma, dividirEm);
        if (aviso != null) {
            avisos.registrar(empresaId, aviso); // sino de cada pessoa da equipe, com a mesma chave do evento
            evento.put("avisoChave", aviso.chave());
        }
        evento.put("criadoEm", LocalDateTime.now().toString());
        String destino = "/topic/empresas/" + empresaId + "/mesas";
        Runnable enviar = () -> {
            try { messaging.convertAndSend(destino, evento); } catch (Exception ex) { log.warn("Falha ao avisar o painel sobre a mesa {}: {}", numero, ex.getMessage()); }
        };
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override public void afterCommit() { enviar.run(); }
            });
        } else enviar.run();
    }
}
