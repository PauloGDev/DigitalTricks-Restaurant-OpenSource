package com.ecommerce.digitaltricks.order.service;

import org.junit.jupiter.api.Test;
import org.springframework.boot.web.client.RestTemplateBuilder;
import org.springframework.test.util.ReflectionTestUtils;

import static org.junit.jupiter.api.Assertions.*;

/** Regras locais do serviço (sem chamadas de rede). */
class MercadoPagoServiceTest {

    private MercadoPagoService servico(String tokenPlataforma, boolean permitirGlobal) {
        var s = new MercadoPagoService(new RestTemplateBuilder());
        ReflectionTestUtils.setField(s, "fallbackAccessToken", tokenPlataforma);
        ReflectionTestUtils.setField(s, "permitirContaGlobal", permitirGlobal);
        return s;
    }

    @Test void lojaSemContaNaoUsaContaDaPlataformaPorPadrao() {
        var s = servico("APP_USR-plataforma", false);
        assertTrue(s.recebeOnline("APP_USR-loja"));
        assertFalse(s.recebeOnline(null));
        assertFalse(s.recebeOnline(" "));
        // Mesmo chamando direto, nenhuma requisição sai com o token da plataforma.
        var e = assertThrows(IllegalStateException.class, () -> s.consultarPagamento(null, "123"));
        assertEquals(MercadoPagoService.SEM_PAGAMENTO_ONLINE, e.getMessage());
    }

    @Test void contaGlobalSoQuandoAutorizadaEConfigurada() {
        assertTrue(servico("APP_USR-plataforma", true).recebeOnline(null));
        assertTrue(servico("APP_USR-plataforma", true).usaContaGlobal(null));
        assertFalse(servico("", true).recebeOnline(null));
        assertFalse(servico("APP_USR-plataforma", true).usaContaGlobal("APP_USR-loja"));
    }

    @Test void chaveDeIdempotenciaDoCartaoEEstavelPorTentativa() {
        String a = MercadoPagoService.chaveIdempotenciaCartao("42", "tok_cartao_1");
        assertEquals(a, MercadoPagoService.chaveIdempotenciaCartao("42", "tok_cartao_1"), "reenvio não pode gerar nova cobrança");
        assertNotEquals(a, MercadoPagoService.chaveIdempotenciaCartao("42", "tok_cartao_2"), "outro cartão é outra tentativa");
        assertNotEquals(a, MercadoPagoService.chaveIdempotenciaCartao("43", "tok_cartao_1"));
        assertFalse(a.contains("tok_cartao_1"), "o token do cartão não vai em claro na chave");
        assertTrue(a.startsWith("card-42-"));
    }
}
