package com.ecommerce.digitaltricks;

import com.ecommerce.digitaltricks.admin.model.Empresa;
import com.ecommerce.digitaltricks.admin.repository.EmpresaRepository;
import com.ecommerce.digitaltricks.notificacao.service.AlertaPedidoParadoJob;
import com.ecommerce.digitaltricks.notificacao.service.PreferenciaNotificacaoService;
import com.ecommerce.digitaltricks.order.enums.StatusPagamento;
import com.ecommerce.digitaltricks.order.enums.StatusPedido;
import com.ecommerce.digitaltricks.order.enums.TipoEntrega;
import com.ecommerce.digitaltricks.order.enums.TipoPagamento;
import com.ecommerce.digitaltricks.order.model.ItemPedido;
import com.ecommerce.digitaltricks.order.model.Pedido;
import com.ecommerce.digitaltricks.order.model.PedidoStatusLog;
import com.ecommerce.digitaltricks.order.repository.PedidoRepository;
import com.ecommerce.digitaltricks.order.repository.PedidoStatusLogRepository;
import com.ecommerce.digitaltricks.order.service.MercadoPagoService;
import com.ecommerce.digitaltricks.order.service.NotificacaoPedidoService;
import com.ecommerce.digitaltricks.product.model.Produto;
import com.ecommerce.digitaltricks.product.repository.ProdutoRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

/** Aviso à equipe de pedido parado em "Recebido" sem aceite. */
@SpringBootTest
class AlertaPedidoParadoTest {
    @Autowired AlertaPedidoParadoJob job;
    @Autowired PreferenciaNotificacaoService preferencias;
    @Autowired EmpresaRepository empresas; @Autowired ProdutoRepository produtos;
    @Autowired PedidoRepository pedidos; @Autowired PedidoStatusLogRepository logs;
    @MockitoBean NotificacaoPedidoService notificacoes;
    @MockitoBean JavaMailSender mail; @MockitoBean MercadoPagoService mp;
    Empresa empresa; Produto produto;

    @BeforeEach void setup() {
        String s = UUID.randomUUID().toString().substring(0, 8);
        empresa = new Empresa(); empresa.setNomeFantasia("al" + s); empresa.setCnpj("al" + s); empresa.setSlug("al" + s);
        empresa.setAceitaRetirada(true); empresa.setAceitaDelivery(true); empresas.saveAndFlush(empresa);
        produto = new Produto(); produto.setEmpresa(empresa); produto.setNome("Pizza"); produto.setPrecoBase(new BigDecimal("30.00")); produto.setSlug("pizza" + s);
        produtos.saveAndFlush(produto);
    }

    Pedido pedido(LocalDateTime criado, LocalDateTime recebido) {
        var p = new Pedido(); p.setEmpresa(empresa); p.setNomeCompleto("Cliente"); p.setTelefone("85999990000");
        p.setTipoEntrega(TipoEntrega.DELIVERY); p.setTipoPagamento(TipoPagamento.PAY_ON_DELIVERY); p.setStatusPagamento(StatusPagamento.PENDENTE);
        p.setStatus(StatusPedido.RECEBIDO); p.setData(criado);
        p.setTotal(new BigDecimal("30")); p.setSubtotal(new BigDecimal("30"));
        p.setItens(new ArrayList<>(List.of(new ItemPedido(produto, produto.getNome(), 1, new BigDecimal("30.00"), null))));
        pedidos.saveAndFlush(p);
        if (recebido != null) logs.saveAndFlush(new PedidoStatusLog(p, StatusPedido.RECEBIDO, recebido));
        return p;
    }

    boolean avisado(Pedido p) { return pedidos.findById(p.getId()).orElseThrow().getAlertaAceiteEm() != null; }

    @Test void avisaUmaVezSoQuandoPassaDoLimite() {
        var agora = LocalDateTime.now();
        var parado = pedido(agora.minusMinutes(20), agora.minusMinutes(20));
        var recente = pedido(agora.minusMinutes(2), agora.minusMinutes(2));
        var pixAtrasado = pedido(agora.minusMinutes(20), agora.minusMinutes(2)); // criado há 20 min, pago agora

        job.verificar(Instant.now());
        assertTrue(avisado(parado));
        assertFalse(avisado(recente));
        assertFalse(avisado(pixAtrasado));
        verify(notificacoes).notificarAtualizacao(argThat(p -> p.getId().equals(parado.getId())), eq("ATRASO_ACEITE"));

        clearInvocations(notificacoes);
        job.verificar(Instant.now());
        verify(notificacoes, never()).notificarAtualizacao(argThat(p -> p.getId().equals(parado.getId())), anyString());
    }

    @Test void limiteZeroDesligaELimiteMaiorEspera() {
        var agora = LocalDateTime.now();
        var p = pedido(agora.minusMinutes(20), agora.minusMinutes(20));
        preferencias.salvar(empresa.getId(), new PreferenciaNotificacaoService.Dados(null, null, null, null, null, null, null, null, 0));
        job.verificar(Instant.now());
        assertFalse(avisado(p));

        preferencias.salvar(empresa.getId(), new PreferenciaNotificacaoService.Dados(null, null, null, null, null, null, null, null, 30));
        job.verificar(Instant.now());
        assertFalse(avisado(p));
        job.verificar(Instant.now().plus(Duration.ofMinutes(11)));
        assertTrue(avisado(p));
    }

    @Test void agendadoSoContaDepoisDeAparecerParaAEquipe() {
        var agora = LocalDateTime.now();
        var p = pedido(agora.minusMinutes(20), agora.minusMinutes(20));
        p.setAgendadoPara(Instant.now().plus(Duration.ofMinutes(60))); pedidos.saveAndFlush(p);
        job.verificar(Instant.now());
        assertFalse(avisado(p));
        // Aparece 30 min antes do horário; 6 min depois disso já passou do limite padrão (5).
        job.verificar(Instant.now().plus(Duration.ofMinutes(36)));
        assertTrue(avisado(p));
    }

    @Test void avisaAtrasoNoPreparoENaEntregaUmaVezCada() {
        var agora = LocalDateTime.now();
        var preparo = pedido(agora.minusMinutes(50), null);
        preparo.setStatus(StatusPedido.EM_PREPARO); preparo.setAlertaAceiteEm(Instant.now()); pedidos.saveAndFlush(preparo);
        logs.saveAndFlush(new PedidoStatusLog(preparo, StatusPedido.EM_PREPARO, agora.minusMinutes(20)));
        var rota = pedido(agora.minusMinutes(90), null);
        rota.setStatus(StatusPedido.SAIU_PARA_ENTREGA); rota.setAlertaAceiteEm(Instant.now()); pedidos.saveAndFlush(rota);
        logs.saveAndFlush(new PedidoStatusLog(rota, StatusPedido.SAIU_PARA_ENTREGA, agora.minusMinutes(10)));

        // Padrões: 30 min em preparo, 45 min em rota. Conta da entrada no status, não da hora do pedido.
        job.verificar(Instant.now());
        verify(notificacoes, never()).notificarAtualizacao(argThat(p -> p.getId().equals(preparo.getId())), anyString());
        verify(notificacoes, never()).notificarAtualizacao(argThat(p -> p.getId().equals(rota.getId())), anyString());

        job.verificar(Instant.now().plus(Duration.ofMinutes(11)));
        verify(notificacoes).notificarAtualizacao(argThat(p -> p.getId().equals(preparo.getId())), eq("ATRASO_PREPARO"));
        verify(notificacoes, never()).notificarAtualizacao(argThat(p -> p.getId().equals(rota.getId())), anyString());

        job.verificar(Instant.now().plus(Duration.ofMinutes(36)));
        verify(notificacoes).notificarAtualizacao(argThat(p -> p.getId().equals(rota.getId())), eq("ATRASO_ENTREGA"));
        verify(notificacoes, times(1)).notificarAtualizacao(argThat(p -> p.getId().equals(preparo.getId())), anyString());

        // Limite 0 desliga o aviso de preparo para pedidos novos.
        preferencias.salvar(empresa.getId(), new PreferenciaNotificacaoService.Dados(null, null, null, null, null, null, null, null, null, 0, null));
        var outro = pedido(agora.minusMinutes(50), null);
        outro.setStatus(StatusPedido.EM_PREPARO); outro.setAlertaAceiteEm(Instant.now()); pedidos.saveAndFlush(outro);
        job.verificar(Instant.now().plus(Duration.ofMinutes(60)));
        verify(notificacoes, never()).notificarAtualizacao(argThat(p -> p.getId().equals(outro.getId())), anyString());
        assertThrows(IllegalArgumentException.class, () -> preferencias.salvar(empresa.getId(),
                new PreferenciaNotificacaoService.Dados(null, null, null, null, null, null, null, null, null, null, 601)));
    }

    @Test void limiteForaDaFaixaEhRecusado() {
        assertThrows(IllegalArgumentException.class, () -> preferencias.salvar(empresa.getId(),
                new PreferenciaNotificacaoService.Dados(null, null, null, null, null, null, null, null, 500)));
    }
}
