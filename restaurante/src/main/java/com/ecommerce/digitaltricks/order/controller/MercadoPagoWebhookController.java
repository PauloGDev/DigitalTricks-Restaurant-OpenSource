package com.ecommerce.digitaltricks.order.controller;

import com.ecommerce.digitaltricks.admin.repository.EmpresaRepository;
import com.ecommerce.digitaltricks.customer.service.ClienteEmpresaService;
import com.ecommerce.digitaltricks.order.enums.StatusPagamento;
import com.ecommerce.digitaltricks.order.enums.StatusPedido;
import com.ecommerce.digitaltricks.order.model.Pedido;
import com.ecommerce.digitaltricks.order.repository.PedidoRepository;
import com.ecommerce.digitaltricks.order.service.MercadoPagoService;
import com.ecommerce.digitaltricks.order.service.NotificacaoPedidoService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;

/**
 * Webhook de pagamentos do Mercado Pago.
 *
 * <p>Regras:</p>
 * <ul>
 *   <li>Assinatura obrigatória (x-signature). A situação do pagamento nunca vem do corpo da notificação:
 *       é sempre consultada na API do Mercado Pago, então repetir uma notificação só ressincroniza.</li>
 *   <li>Somente notificações de pagamento são processadas; outros tipos (merchant_order etc.) recebem 200 e são
 *       ignorados, em vez de 500 e reenvio infinito.</li>
 *   <li>Idempotente: notificação sem mudança não gera nova gravação nem novo aviso à equipe.</li>
 *   <li>Notificação de um pagamento antigo do pedido (ex.: cartão recusado antes de outro aprovado) não
 *       sobrescreve o pagamento atual.</li>
 *   <li>Pagamento e operação são independentes (Etapa 01): estorno/reembolso não cancela o pedido sozinho, mas
 *       a loja é avisada e o fluxo operacional fica bloqueado até a decisão dela (PedidoWorkflow exige APROVADO).</li>
 * </ul>
 */
@RestController
@RequestMapping("/api/webhooks/mercadopago")
public class MercadoPagoWebhookController {

    @org.springframework.beans.factory.annotation.Value("${mp.webhook-secret:}")
    private String webhookSecret;

    private static final Logger log = LoggerFactory.getLogger(MercadoPagoWebhookController.class);

    private final MercadoPagoService mercadoPagoService;
    private final PedidoRepository pedidoRepository;
    private final EmpresaRepository empresaRepository;
    private final ClienteEmpresaService clienteEmpresaService;
    private final NotificacaoPedidoService notificacoes;

    public MercadoPagoWebhookController(
            MercadoPagoService mercadoPagoService,
            PedidoRepository pedidoRepository,
            EmpresaRepository empresaRepository,
            ClienteEmpresaService clienteEmpresaService,
            NotificacaoPedidoService notificacoes
    ) {
        this.mercadoPagoService = mercadoPagoService;
        this.pedidoRepository = pedidoRepository;
        this.empresaRepository = empresaRepository;
        this.clienteEmpresaService = clienteEmpresaService;
        this.notificacoes = notificacoes;
    }

    @PostMapping
    @org.springframework.transaction.annotation.Transactional
    public ResponseEntity<String> receber(
            @RequestHeader(value="x-signature", required=false) String signature,
            @RequestHeader(value="x-request-id", required=false) String requestId,
            @RequestParam(value="data.id", required=false) String dataId,
            @RequestParam(required = false) String topic,
            @RequestParam(required = false) String type,
            @RequestBody(required = false) Map<String, Object> body
    ) {
        if (!com.ecommerce.digitaltricks.shared.security.WebhookSignatures.mercadoPago(webhookSecret,dataId,requestId,signature))
            return ResponseEntity.status(401).body("Assinatura inválida");

        if (!ehNotificacaoDePagamento(topic, type, body)) {
            log.info("Webhook MP ignorado: não é de pagamento. type={} topic={}", type, topic);
            return ResponseEntity.ok("ignorado");
        }
        String paymentId = dataId;
        if (paymentId == null || paymentId.isBlank()) return ResponseEntity.ok("ignorado");

        Optional<Pedido> encontrado = encontrarPedidoPorPaymentId(paymentId);
        if (encontrado.isEmpty()) {
            // Pode ser a notificação chegando antes de o pagamento ser gravado no pedido: o Mercado Pago tenta de novo.
            log.warn("Webhook MP: pagamento {} ainda não associado a um pedido; aguardando reenvio.", paymentId);
            return ResponseEntity.status(503).body("Pagamento ainda não associado a um pedido");
        }

        Pedido ped = pedidoRepository.buscarParaAtualizar(encontrado.get().getId()).orElseThrow();
        String token = ped.getEmpresa() != null
                ? empresaRepository.findById(ped.getEmpresa().getId()).map(e -> e.getMercadoPagoAccessToken()).orElse(null)
                : null;

        Map<String, Object> payment = mercadoPagoService.consultarPagamento(token, paymentId);
        // Divergência não se resolve com reenvio: registra para análise, não altera nada e encerra (200).
        if (!String.valueOf(ped.getId()).equals(asString(payment.get("external_reference")))) {
            log.error("Webhook MP: pagamento {} com referência {} diferente do pedido {}. Nada alterado.", paymentId, payment.get("external_reference"), ped.getId());
            return ResponseEntity.ok("divergente");
        }
        if (payment.get("transaction_amount") == null || new BigDecimal(payment.get("transaction_amount").toString()).compareTo(ped.getTotal()) != 0) {
            log.error("Webhook MP: pagamento {} com valor {} diferente do total {} do pedido {}. Nada alterado.", paymentId, payment.get("transaction_amount"), ped.getTotal(), ped.getId());
            return ResponseEntity.ok("divergente");
        }

        String mpStatus = asString(payment.get("status"));
        StatusPagamento novo = mapearStatusPagamento(mpStatus);

        // Pagamento diferente do atual: só interessa se o cliente realmente pagou por ele.
        boolean outroPagamento = ped.getMpPaymentId() != null && !ped.getMpPaymentId().equals(paymentId);
        if (outroPagamento) {
            if (novo != StatusPagamento.APROVADO) {
                log.info("Webhook MP: pagamento antigo {} ({}) do pedido {} ignorado; atual é {}.", paymentId, mpStatus, ped.getId(), ped.getMpPaymentId());
                return ResponseEntity.ok("ignorado");
            }
            if (ped.getStatusPagamento() == StatusPagamento.APROVADO) {
                log.error("Pedido {} recebeu um segundo pagamento aprovado ({}; atual {}). Reembolse um deles no Mercado Pago.",
                        ped.getId(), paymentId, ped.getMpPaymentId());
                notificacoes.notificarAtualizacao(ped, "PAGAMENTO_DUPLICADO");
                return ResponseEntity.ok("duplicado");
            }
        }

        // Nada mudou: não regrava nem avisa a equipe de novo (repetições e reenvios do Mercado Pago).
        if (!outroPagamento && Objects.equals(ped.getMpStatus(), mpStatus) && ped.getStatusPagamento() == novo
                && "MERCADO_PAGO".equals(ped.getPaymentProvider())) {
            return ResponseEntity.ok("sem alteração");
        }

        StatusPagamento anterior = ped.getStatusPagamento();
        ped.setMpPaymentId(paymentId);
        ped.setMpStatus(mpStatus);
        ped.setPaymentProvider("MERCADO_PAGO");
        ped.setStatusPagamento(novo);

        if (novo == StatusPagamento.REEMBOLSADO || novo == StatusPagamento.ESTORNADO || ped.getStatus() == StatusPedido.CANCELADO) {
            clienteEmpresaService.estornarFidelidadeSeNecessario(ped);
        } else {
            clienteEmpresaService.processarFidelidadeSeElegivel(ped);
        }
        pedidoRepository.save(ped);

        String aviso = "PAGAMENTO";
        if (novo == StatusPagamento.APROVADO && ped.getStatus() == StatusPedido.CANCELADO) {
            log.warn("Pedido {} cancelado recebeu pagamento aprovado ({}). Reembolse no Mercado Pago.", ped.getId(), paymentId);
            aviso = "PAGAMENTO_EM_PEDIDO_CANCELADO";
        } else if ((novo == StatusPagamento.REEMBOLSADO || novo == StatusPagamento.ESTORNADO) && anterior != novo) {
            log.warn("Pedido {} teve pagamento {} ({}). Etapa operacional mantida para decisão da loja.", ped.getId(), mpStatus, paymentId);
            aviso = "PAGAMENTO_ESTORNADO";
        }
        notificacoes.notificarAtualizacao(ped, aviso);
        return ResponseEntity.ok("ok");
    }

    /** Sem tipo informado, mantém o comportamento anterior (trata como pagamento); com tipo, só "payment". */
    private static boolean ehNotificacaoDePagamento(String topic, String type, Map<String, Object> body) {
        String tipo = type != null ? type : topic;
        if (tipo == null && body != null) {
            Object t = body.get("type");
            if (t == null) t = body.get("topic");
            if (t == null && body.get("action") != null) {
                String action = String.valueOf(body.get("action"));
                t = action.contains(".") ? action.substring(0, action.indexOf('.')) : action;
            }
            tipo = t == null ? null : String.valueOf(t);
        }
        return tipo == null || tipo.isBlank() || tipo.equalsIgnoreCase("payment");
    }

    private Optional<Pedido> encontrarPedidoPorPaymentId(String paymentId) {
        // 1. Pagamento já associado ao pedido por nós
        var byPayment = pedidoRepository.findByMpPaymentId(paymentId);
        if (byPayment.isPresent()) return byPayment;

        // 2. Consulta o external_reference (conta da plataforma, quando autorizada). Sem ela, aguarda o reenvio.
        try {
            Map<String, Object> payment = mercadoPagoService.consultarPagamento(paymentId);
            String externalRef = asString(payment.get("external_reference"));
            if (externalRef != null && !externalRef.isBlank()) {
                try {
                    return pedidoRepository.findById(Long.valueOf(externalRef));
                } catch (NumberFormatException ignored) {}
            }
        } catch (Exception e) {
            log.info("Webhook MP: pagamento {} não consultável sem o pedido associado ({}).", paymentId, e.getMessage());
        }
        return Optional.empty();
    }

    private StatusPagamento mapearStatusPagamento(String mpStatus) {
        if (mpStatus == null) return StatusPagamento.PENDENTE;
        return switch (mpStatus.toLowerCase()) {
            case "approved" -> StatusPagamento.APROVADO;
            case "pending", "in_process", "in_mediation", "authorized" -> StatusPagamento.PROCESSANDO;
            case "rejected" -> StatusPagamento.RECUSADO;
            case "cancelled", "canceled" -> StatusPagamento.CANCELADO;
            case "refunded" -> StatusPagamento.REEMBOLSADO;
            case "charged_back" -> StatusPagamento.ESTORNADO;
            default -> StatusPagamento.PENDENTE;
        };
    }

    private String asString(Object v) {
        return v == null ? null : String.valueOf(v);
    }
}
