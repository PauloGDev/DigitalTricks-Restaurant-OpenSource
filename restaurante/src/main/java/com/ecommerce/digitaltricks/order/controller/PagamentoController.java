package com.ecommerce.digitaltricks.order.controller;

import com.ecommerce.digitaltricks.order.enums.StatusPagamento;
import com.ecommerce.digitaltricks.order.enums.StatusPedido;
import com.ecommerce.digitaltricks.order.enums.TipoPagamento;
import com.ecommerce.digitaltricks.customer.model.Cliente;
import com.ecommerce.digitaltricks.customer.model.ClientePerfil;
import com.ecommerce.digitaltricks.order.model.Pedido;
import com.ecommerce.digitaltricks.customer.repository.ClienteRepository;
import com.ecommerce.digitaltricks.order.repository.PedidoRepository;
import com.ecommerce.digitaltricks.order.service.MercadoPagoService;
import com.ecommerce.digitaltricks.admin.repository.EmpresaRepository;
import com.ecommerce.digitaltricks.admin.model.Empresa;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;
import com.ecommerce.digitaltricks.shared.exception.NotFoundException;

@RestController
@RequestMapping("/api/pagamentos")
public class PagamentoController {

    private static final Logger log = LoggerFactory.getLogger(PagamentoController.class);
    /** Situações do Mercado Pago em que uma cobrança de cartão já está aprovada ou em análise: não cobrar de novo. */
    private static final Set<String> CARTAO_EM_ANDAMENTO = Set.of("approved", "authorized", "in_process", "in_mediation");

    private final PedidoRepository pedidoRepository;
    private final EmpresaRepository empresaRepository;
    private final ClienteRepository clienteRepository;
    private final MercadoPagoService mercadoPagoService;

    public PagamentoController(
            PedidoRepository pedidoRepository,
            EmpresaRepository empresaRepository,
            ClienteRepository clienteRepository,
            MercadoPagoService mercadoPagoService
    ) {
        this.pedidoRepository = pedidoRepository;
        this.empresaRepository = empresaRepository;
        this.clienteRepository = clienteRepository;
        this.mercadoPagoService = mercadoPagoService;
    }

    private Cliente getCliente(Authentication auth) {
        String telefone = auth.getName();

        return clienteRepository.findByTelefone(telefone)
                .orElseThrow(() -> new NotFoundException("Cliente não encontrado"));
    }

    /**
     * Resolve o token MP do restaurante atraves da empresa do pedido.
     */
    private String getEmpresaToken(Pedido pedido) {
        if (pedido == null || pedido.getEmpresa() == null) return null;
        Empresa empresa = empresaRepository.findById(pedido.getEmpresa().getId())
                .orElse(null);
        if (empresa == null) return null;
        return empresa.getMercadoPagoAccessToken();
    }

    private static ResponseEntity<Map<String, Object>> erro(int status, String mensagem) {
        return ResponseEntity.status(status).body(Map.of("erro", mensagem, "message", mensagem));
    }

    /**
     * Carrega o pedido com bloqueio de linha (duas abas/cliques não cobram em paralelo) e aplica as regras comuns.
     * Devolve a resposta de erro, ou null quando a cobrança pode seguir.
     */
    /** Pode pagar: quem tem o código de acesso do pedido (sem login) ou o dono logado. */
    private static boolean podeAcessar(Pedido pedido, Authentication auth, String codigo) {
        if (com.ecommerce.digitaltricks.order.service.PedidoFacadeService.codigoAcessoValido(pedido, codigo)) return true;
        boolean cliente = auth != null && auth.isAuthenticated()
                && auth.getAuthorities().stream().anyMatch(a -> "ROLE_CLIENTE".equals(a.getAuthority()));
        return cliente && pedido.getCliente() != null && auth.getName().equals(pedido.getCliente().getTelefone());
    }

    private ResponseEntity<Map<String, Object>> validarCobranca(Pedido pedido, Authentication auth, String codigo) {
        if (!podeAcessar(pedido, auth, codigo))
            return erro(403, "Acesso negado");
        if (pedido.getStatus() == StatusPedido.CANCELADO)
            return erro(409, "Pedido cancelado não pode ser pago.");
        if (pedido.getStatusPagamento() == StatusPagamento.APROVADO)
            return erro(409, "Este pedido já está pago.");
        if (!mercadoPagoService.recebeOnline(getEmpresaToken(pedido)))
            return erro(409, MercadoPagoService.SEM_PAGAMENTO_ONLINE);
        return null;
    }

    private static String emailPagador(Pedido pedido, Authentication auth) {
        if (pedido.getEmail() != null && !pedido.getEmail().isBlank()) return pedido.getEmail();
        // Compatibilidade com pedidos antigos: somente o dono autenticado pode usar o perfil.
        boolean dono = auth != null && auth.isAuthenticated() && pedido.isVinculadoAConta()
                && auth.getAuthorities().stream().anyMatch(a -> "ROLE_CLIENTE".equals(a.getAuthority()))
                && pedido.getCliente() != null && auth.getName().equals(pedido.getCliente().getTelefone());
        return dono && pedido.getCliente().getPerfil() != null ? pedido.getCliente().getPerfil().getEmail() : null;
    }

    @PostMapping("/{pedidoId}/pix")
    @Transactional
    public ResponseEntity<?> pagarPix(
            @PathVariable Long pedidoId,
            Authentication auth,
            @RequestHeader(value = PedidoSemLoginController.CABECALHO_CODIGO, required = false) String codigo
    ) {


        Pedido pedido = pedidoRepository.buscarParaAtualizar(pedidoId)
                .orElseThrow(() -> new NotFoundException("Pedido não encontrado"));

        var bloqueio = validarCobranca(pedido, auth, codigo);
        if (bloqueio != null) return bloqueio;

        if (pedido.getTipoPagamento() != TipoPagamento.PIX) {
            return erro(400, "Este pedido não está configurado para PIX.");
        }

        // PIX já gerado e ainda pendente: devolve o mesmo QR code em vez de criar outra cobrança.
        if (pedido.getPixPayload() != null && !pedido.getPixPayload().isBlank() && pedido.getMpPaymentId() != null
                && "pending".equalsIgnoreCase(pedido.getMpStatus())) {
            return ResponseEntity.ok(respostaPix(pedido));
        }

        // Dados do pagador vêm do próprio pedido (vale para quem pediu sem login).
        String emailPagador = emailPagador(pedido, auth);
        if (emailPagador == null || !emailPagador.contains("@")) return erro(400, "Informe um e-mail para pagar online.");

        String cpf = pedido.getCpf();
        if (cpf == null || cpf.isBlank()) return erro(400, "CPF obrigatório para pagamento via PIX.");

        BigDecimal value = pedido.getTotal().setScale(2, RoundingMode.HALF_UP);

        // Primeira tentativa: chave "pix-{pedido}" (mesma de antes). Depois de um PIX expirado/recusado,
        // a tentativa muda e o Mercado Pago gera um QR novo em vez de devolver o vencido.
        String tentativa = pedido.getMpPaymentId() == null ? null : "apos-" + pedido.getMpPaymentId();
        Map<String, Object> payment = mercadoPagoService.criarPix(
                getEmpresaToken(pedido),
                String.valueOf(pedido.getId()),
                "Pedido #" + pedido.getId(),
                value,
                emailPagador,
                cpf,
                tentativa
        );

        String mpPaymentId = String.valueOf(payment.get("id"));
        String status = String.valueOf(payment.get("status"));

        @SuppressWarnings("unchecked")
        Map<String, Object> poi = (Map<String, Object>) payment.get("point_of_interaction");
        @SuppressWarnings("unchecked")
        Map<String, Object> tx = poi != null ? (Map<String, Object>) poi.get("transaction_data") : null;

        pedido.setTipoPagamento(TipoPagamento.PIX);
        pedido.setInvoiceUrl(tx != null ? (String) tx.get("ticket_url") : null);
        pedido.setPixPayload(tx != null ? (String) tx.get("qr_code") : null);
        pedido.setPixQrCodeBase64(tx != null ? (String) tx.get("qr_code_base64") : null);
        pedido.setMpPaymentId(mpPaymentId);
        pedido.setMpStatus(status);
        pedido.setPaymentProvider("MERCADO_PAGO");

        pedidoRepository.save(pedido);

        return ResponseEntity.ok(respostaPix(pedido));
    }

    private static Map<String, Object> respostaPix(Pedido pedido) {
        // HashMap: o Mercado Pago pode não devolver alguns campos (Map.of não aceita null).
        Map<String, Object> resposta = new HashMap<>();
        resposta.put("pedidoId", pedido.getId());
        resposta.put("mpPaymentId", pedido.getMpPaymentId());
        resposta.put("status", pedido.getMpStatus());
        resposta.put("invoiceUrl", pedido.getInvoiceUrl());
        resposta.put("pixPayload", pedido.getPixPayload());
        resposta.put("pixQrCodeBase64", pedido.getPixQrCodeBase64());
        return resposta;
    }

    /** cpf: número informado pelo comprador no formulário do cartão (Brick do Mercado Pago). */
    public record CartaoDTO(String token, Integer installments, String paymentMethodId, String paymentTypeId, String issuerId, String cpf) {}

    @PostMapping("/{pedidoId}/cartao")
    @Transactional
    public ResponseEntity<?> pagarCartao(
            @PathVariable Long pedidoId,
            Authentication auth,
            @RequestHeader(value = PedidoSemLoginController.CABECALHO_CODIGO, required = false) String codigo,
            @RequestBody CartaoDTO cartao
    ) {

        if (cartao == null || cartao.token() == null || cartao.token().isBlank()
                || cartao.paymentMethodId() == null || cartao.paymentMethodId().isBlank()) {
            return erro(400, "token e paymentMethodId são obrigatórios");
        }


        Pedido pedido = pedidoRepository.buscarParaAtualizar(pedidoId)
                .orElseThrow(() -> new NotFoundException("Pedido não encontrado"));

        var bloqueio = validarCobranca(pedido, auth, codigo);
        if (bloqueio != null) return bloqueio;

        // Débito também é cartão, mas só vale para pedidos criados para cartão (antes, débito passava em qualquer pedido).
        if (pedido.getTipoPagamento() != TipoPagamento.CREDIT_CARD && pedido.getTipoPagamento() != TipoPagamento.DEBIT_CARD) {
            return erro(400, "Este pedido não está configurado para Cartão.");
        }
        if (pedido.getMpPaymentId() != null && pedido.getMpStatus() != null
                && CARTAO_EM_ANDAMENTO.contains(pedido.getMpStatus().toLowerCase())) {
            return erro(409, "Já existe um pagamento aprovado ou em análise para este pedido.");
        }

        boolean isDebito = "debit_card".equalsIgnoreCase(cartao.paymentTypeId());

        // Dados do pagador vêm do próprio pedido (vale para quem pediu sem login).
        String emailPagador = emailPagador(pedido, auth);
        if (emailPagador == null || !emailPagador.contains("@")) return erro(400, "Informe um e-mail para pagar online.");

        // CPF real: o do formulário do cartão tem prioridade; senão, o do pedido. Nunca um valor fictício.
        String cpf = cartao.cpf() != null && !cartao.cpf().isBlank() ? cartao.cpf() : pedido.getCpf();

        double value = pedido.getTotal().setScale(2, RoundingMode.HALF_UP).doubleValue();

        // Envia nome completo e telefone do comprador para o MP
        String nomeCompleto = pedido.getNomeCompleto();
        String primeiroNome = "";
        String sobrenome = "";
        if (nomeCompleto != null && !nomeCompleto.isBlank()) {
            String[] partes = nomeCompleto.trim().split("\\s+", 2);
            primeiroNome = partes[0];
            if (partes.length > 1) sobrenome = partes[1];
        }

        Map<String, Object> payment = mercadoPagoService.criarCartaoComItens(
                getEmpresaToken(pedido),
                String.valueOf(pedido.getId()),
                "Pedido #" + pedido.getId(),
                value,
                cartao.token(),
                cartao.installments() != null ? cartao.installments() : 1,
                cartao.paymentMethodId(),
                emailPagador,
                cpf,
                isDebito ? "debit_card" : "credit_card",
                emailPagador,           // payer.email
                primeiroNome,                // payer.first_name
                sobrenome,                   // payer.last_name
                pedido.getTelefone()         // payer.phone
        );

        String mpPaymentId = String.valueOf(payment.get("id"));
        String status = String.valueOf(payment.get("status"));
        String statusDetail = String.valueOf(payment.get("status_detail"));

        log.info("Cartão pedido={} pagamento={} status={} detalhe={} tipo={}",
                pedidoId, mpPaymentId, status, statusDetail, isDebito ? "debito" : "credito");

        // Salva o tipo real (credito ou debito)
        pedido.setTipoPagamento(isDebito ? TipoPagamento.DEBIT_CARD : TipoPagamento.CREDIT_CARD);
        pedido.setMpPaymentId(mpPaymentId);
        pedido.setMpStatus(status);
        pedido.setPaymentProvider("MERCADO_PAGO");

        pedidoRepository.save(pedido);

        Map<String, Object> resposta = new HashMap<>();
        resposta.put("pedidoId", pedido.getId());
        resposta.put("mpPaymentId", mpPaymentId);
        resposta.put("status", status);
        resposta.put("statusDetail", statusDetail);
        return ResponseEntity.ok(resposta);
    }
}
