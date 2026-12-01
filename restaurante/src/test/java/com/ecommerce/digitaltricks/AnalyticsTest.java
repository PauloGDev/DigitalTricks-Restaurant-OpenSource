package com.ecommerce.digitaltricks;

import com.ecommerce.digitaltricks.admin.model.Empresa;
import com.ecommerce.digitaltricks.admin.repository.EmpresaRepository;
import com.ecommerce.digitaltricks.order.enums.*;
import com.ecommerce.digitaltricks.order.model.Pedido;
import com.ecommerce.digitaltricks.order.repository.PedidoRepository;
import com.ecommerce.digitaltricks.order.service.AnalyticsService;
import com.ecommerce.digitaltricks.order.service.MercadoPagoService;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.annotation.Transactional;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;
import static org.junit.jupiter.api.Assertions.*;

/** Faturamento, ticket médio, gráfico e períodos usam a mesma regra: pagamento efetivamente recebido. */
@SpringBootTest @Transactional
class AnalyticsTest {
    @Autowired EmpresaRepository empresas; @Autowired PedidoRepository pedidos; @Autowired AnalyticsService analytics;
    @MockitoBean JavaMailSender mail; @MockitoBean MercadoPagoService mp;
    Empresa empresa;

    @BeforeEach void setup() {
        String s = UUID.randomUUID().toString().substring(0, 8);
        empresa = new Empresa(); empresa.setNomeFantasia("a" + s); empresa.setCnpj("a" + s); empresa.setSlug("a" + s);
        empresa = empresas.saveAndFlush(empresa);
    }

    void pedido(String total, StatusPedido status, TipoPagamento tipo, StatusPagamento pagamento) {
        var p = new Pedido(); p.setEmpresa(empresa); p.setNomeCompleto("Cliente"); p.setTipoEntrega(TipoEntrega.RETIRADA);
        p.setStatus(status); p.setTipoPagamento(tipo); p.setStatusPagamento(pagamento);
        p.setTotal(new BigDecimal(total)); p.setSubtotal(new BigDecimal(total)); p.setData(LocalDateTime.now().minusHours(1));
        pedidos.saveAndFlush(p);
    }

    @Test void faturamentoETicketMedioUsamApenasPagamentoRecebido() {
        pedido("100.00", StatusPedido.EM_PREPARO, TipoPagamento.PIX, StatusPagamento.APROVADO);           // conta: pago online, ainda em preparo
        pedido("50.00", StatusPedido.ENTREGUE, TipoPagamento.PAY_ON_DELIVERY, StatusPagamento.PENDENTE);  // conta: pago na entrega concluída
        pedido("30.00", StatusPedido.EM_PREPARO, TipoPagamento.PAY_ON_DELIVERY, StatusPagamento.PENDENTE);// não: ainda não recebido
        pedido("40.00", StatusPedido.AGUARDANDO_PAGAMENTO, TipoPagamento.PIX, StatusPagamento.PENDENTE);  // não: PIX não pago
        pedido("70.00", StatusPedido.ENTREGUE, TipoPagamento.CREDIT_CARD, StatusPagamento.REEMBOLSADO);   // não: reembolsado
        pedido("20.00", StatusPedido.CANCELADO, TipoPagamento.PIX, StatusPagamento.APROVADO);              // não: cancelado (perdido)

        var r = analytics.getAnalytics(empresa.getId());

        assertEquals(0, new BigDecimal("150.00").compareTo(r.resumo.faturamentoTotal));
        assertEquals(0, new BigDecimal("75.00").compareTo(r.resumo.ticketMedio), "150 ÷ 2 pedidos pagos");
        assertEquals(6, r.resumo.totalPedidos);
        assertEquals(1, r.resumo.cancelados);
        // Gráfico por dia e comparação de período batem com o card.
        BigDecimal somaGrafico = r.faturamento.stream().map(d -> d.valor).reduce(BigDecimal.ZERO, BigDecimal::add);
        assertEquals(0, new BigDecimal("150.00").compareTo(somaGrafico));
        assertEquals(0, new BigDecimal("150.00").compareTo(r.comparacao.faturamentoAtual));
    }

    @Test void semPedidoPagoTicketMedioEZero() {
        pedido("40.00", StatusPedido.AGUARDANDO_PAGAMENTO, TipoPagamento.PIX, StatusPagamento.PENDENTE);
        var r = analytics.getAnalytics(empresa.getId());
        assertEquals(0, BigDecimal.ZERO.compareTo(r.resumo.ticketMedio));
        assertEquals(0, BigDecimal.ZERO.compareTo(r.resumo.faturamentoTotal));
    }
}
