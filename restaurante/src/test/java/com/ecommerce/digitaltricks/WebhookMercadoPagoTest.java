package com.ecommerce.digitaltricks;

import com.ecommerce.digitaltricks.admin.model.*;
import com.ecommerce.digitaltricks.admin.repository.*;
import com.ecommerce.digitaltricks.order.enums.*;
import com.ecommerce.digitaltricks.order.model.*;
import com.ecommerce.digitaltricks.order.repository.*;
import com.ecommerce.digitaltricks.order.service.*;
import com.ecommerce.digitaltricks.product.model.*;
import com.ecommerce.digitaltricks.product.repository.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** Webhook do Mercado Pago: só pagamentos, idempotente, sem regressão por notificação antiga, avisos à loja. */
@SpringBootTest(properties = "mp.webhook-secret=webhook-secret") @AutoConfigureMockMvc @Transactional
class WebhookMercadoPagoTest {
    @Autowired MockMvc mvc;
    @Autowired EmpresaRepository empresas; @Autowired ProdutoRepository produtos; @Autowired PedidoRepository pedidos;
    @MockitoBean JavaMailSender mail;
    @MockitoBean MercadoPagoService mp;
    @MockitoBean NotificacaoPedidoService notificacoes;
    Empresa empresa; Produto produto;

    @BeforeEach void setup() {
        String s = UUID.randomUUID().toString().substring(0, 8);
        empresa = new Empresa(); empresa.setNomeFantasia("w" + s); empresa.setCnpj("w" + s); empresa.setSlug("w" + s); empresa = empresas.saveAndFlush(empresa);
        produto = new Produto(); produto.setEmpresa(empresa); produto.setNome("Pizza"); produto.setPrecoBase(new BigDecimal("30")); produto.setSlug("pizza"); produtos.saveAndFlush(produto);
    }

    Pedido pedido(String paymentId, String mpStatus, StatusPagamento pagamento, StatusPedido etapa) {
        var p = new Pedido(); p.setEmpresa(empresa); p.setNomeCompleto("Cliente"); p.setTipoEntrega(TipoEntrega.RETIRADA);
        p.setTipoPagamento(TipoPagamento.CREDIT_CARD); p.setStatus(etapa); p.setStatusPagamento(pagamento);
        p.setMpPaymentId(paymentId); p.setMpStatus(mpStatus); p.setPaymentProvider(paymentId == null ? null : "MERCADO_PAGO");
        p.setTotal(new BigDecimal("30")); p.setSubtotal(new BigDecimal("30"));
        p.setItens(new ArrayList<>(List.of(new ItemPedido(produto, "Pizza", 1, new BigDecimal("30"), null))));
        return pedidos.saveAndFlush(p);
    }
    void mpDevolve(Pedido p, String paymentId, String status, Object valor) {
        Map<String, Object> pagamento = Map.of("external_reference", p.getId().toString(), "transaction_amount", valor, "status", status);
        when(mp.consultarPagamento(any(), eq(paymentId))).thenReturn(pagamento);
        when(mp.consultarPagamento(eq(paymentId))).thenReturn(pagamento);
    }
    ResultActions webhook(String paymentId, String type) throws Exception {
        String ts = String.valueOf(System.currentTimeMillis()), request = UUID.randomUUID().toString();
        var mac = javax.crypto.Mac.getInstance("HmacSHA256");
        mac.init(new javax.crypto.spec.SecretKeySpec("webhook-secret".getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        String assinatura = HexFormat.of().formatHex(mac.doFinal(("id:" + paymentId + ";request-id:" + request + ";ts:" + ts + ";").getBytes(StandardCharsets.UTF_8)));
        var req = post("/api/webhooks/mercadopago").param("data.id", paymentId).header("x-request-id", request).header("x-signature", "ts=" + ts + ",v1=" + assinatura)
                .contentType(MediaType.APPLICATION_JSON).content("{}");
        if (type != null) req = req.param("type", type);
        return mvc.perform(req);
    }

    @Test void notificacaoQueNaoEDePagamentoEIgnoradaSemReenvio() throws Exception {
        webhook("555", "merchant_order").andExpect(status().isOk()).andExpect(content().string("ignorado"));
        verify(mp, never()).consultarPagamento(any(), any()); verify(mp, never()).consultarPagamento(any());
    }

    @Test void aprovacaoAtualizaPagamentoEAvisaUmaVezSo() throws Exception {
        var p = pedido("123", "pending", StatusPagamento.PROCESSANDO, StatusPedido.AGUARDANDO_PAGAMENTO);
        mpDevolve(p, "123", "approved", 30);
        webhook("123", "payment").andExpect(status().isOk()).andExpect(content().string("ok"));
        assertEquals(StatusPagamento.APROVADO, p.getStatusPagamento());
        // Repetição da mesma notificação: nada muda, nenhum novo aviso.
        webhook("123", "payment").andExpect(status().isOk()).andExpect(content().string("sem alteração"));
        verify(notificacoes, times(1)).notificarAtualizacao(any(), eq("PAGAMENTO"));
    }

    @Test void notificacaoDePagamentoAntigoNaoSobrescreveOAtual() throws Exception {
        var p = pedido("200", "approved", StatusPagamento.APROVADO, StatusPedido.EM_PREPARO);
        mpDevolve(p, "100", "rejected", 30);
        webhook("100", "payment").andExpect(status().isOk()).andExpect(content().string("ignorado"));
        assertEquals(StatusPagamento.APROVADO, p.getStatusPagamento()); assertEquals("200", p.getMpPaymentId());
        verify(notificacoes, never()).notificarAtualizacao(any(), any());
    }

    @Test void segundoPagamentoAprovadoAvisaParaReembolsarSemAlterar() throws Exception {
        var p = pedido("200", "approved", StatusPagamento.APROVADO, StatusPedido.EM_PREPARO);
        mpDevolve(p, "100", "approved", 30);
        webhook("100", "payment").andExpect(status().isOk()).andExpect(content().string("duplicado"));
        assertEquals("200", p.getMpPaymentId());
        verify(notificacoes).notificarAtualizacao(any(), eq("PAGAMENTO_DUPLICADO"));
    }

    @Test void estornoAvisaLojaSemCancelarNemLiberarOFluxo() throws Exception {
        var p = pedido("300", "approved", StatusPagamento.APROVADO, StatusPedido.RECEBIDO);
        mpDevolve(p, "300", "charged_back", 30);
        webhook("300", "payment").andExpect(status().isOk());
        assertEquals(StatusPagamento.ESTORNADO, p.getStatusPagamento()); assertEquals(StatusPedido.RECEBIDO, p.getStatus());
        verify(notificacoes).notificarAtualizacao(any(), eq("PAGAMENTO_ESTORNADO"));
        // A operação não avança com pagamento online estornado: a loja decide (cancelar com motivo).
        assertThrows(IllegalArgumentException.class, () -> PedidoWorkflow.validar(p, StatusPedido.EM_PREPARO));
    }

    @Test void pagamentoEmPedidoCanceladoAvisaParaReembolsar() throws Exception {
        var p = pedido("400", "pending", StatusPagamento.PROCESSANDO, StatusPedido.CANCELADO);
        mpDevolve(p, "400", "approved", 30);
        webhook("400", "payment").andExpect(status().isOk());
        verify(notificacoes).notificarAtualizacao(any(), eq("PAGAMENTO_EM_PEDIDO_CANCELADO"));
    }

    @Test void valorDivergenteNaoAlteraNadaENaoPedeReenvio() throws Exception {
        var p = pedido("500", "pending", StatusPagamento.PROCESSANDO, StatusPedido.AGUARDANDO_PAGAMENTO);
        mpDevolve(p, "500", "approved", 1);
        webhook("500", "payment").andExpect(status().isOk()).andExpect(content().string("divergente"));
        assertEquals(StatusPagamento.PROCESSANDO, p.getStatusPagamento());
    }

    @Test void pagamentoAindaNaoAssociadoPedeReenvio() throws Exception {
        when(mp.consultarPagamento(eq("999"))).thenThrow(new IllegalStateException(MercadoPagoService.SEM_PAGAMENTO_ONLINE));
        webhook("999", "payment").andExpect(status().isServiceUnavailable());
    }
}
