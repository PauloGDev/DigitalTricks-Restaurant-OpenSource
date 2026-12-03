package com.ecommerce.digitaltricks;

import com.ecommerce.digitaltricks.admin.model.Empresa;
import com.ecommerce.digitaltricks.admin.repository.EmpresaRepository;
import com.ecommerce.digitaltricks.customer.service.EnderecoGeocodingService;
import com.ecommerce.digitaltricks.notificacao.service.AvisoPainelService;
import com.ecommerce.digitaltricks.order.enums.MotivoCancelamento;
import com.ecommerce.digitaltricks.order.enums.OrigemCancelamento;
import com.ecommerce.digitaltricks.order.repository.PedidoRepository;
import com.ecommerce.digitaltricks.order.service.MercadoPagoService;
import com.ecommerce.digitaltricks.order.service.PedidoStatusService;
import com.ecommerce.digitaltricks.product.model.Produto;
import com.ecommerce.digitaltricks.product.model.Variacao;
import com.ecommerce.digitaltricks.product.repository.ProdutoRepository;
import com.jayway.jsonpath.JsonPath;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Controle de estoque: baixa a cada pedido, bloqueia quando falta, devolve no cancelamento e avisa no sino. */
@SpringBootTest @AutoConfigureMockMvc @Transactional
class EstoqueTest {
    @Autowired MockMvc mvc;
    @Autowired EmpresaRepository empresas; @Autowired ProdutoRepository produtos; @Autowired PedidoRepository pedidos;
    @Autowired PedidoStatusService statusService; @Autowired EntityManager em;
    @MockitoBean JavaMailSender mail; @MockitoBean MercadoPagoService mp; @MockitoBean EnderecoGeocodingService geocoding;
    @MockitoBean AvisoPainelService avisos;
    Empresa empresa; String telefone;

    @BeforeEach void setup() {
        String s = UUID.randomUUID().toString().substring(0, 8);
        empresa = new Empresa(); empresa.setNomeFantasia("e" + s); empresa.setCnpj("e" + s); empresa.setSlug("e" + s); empresa.setAceitaRetirada(true);
        empresa = empresas.saveAndFlush(empresa);
        telefone = "8898" + String.format("%07d", Math.abs(s.hashCode()) % 10_000_000);
    }

    Produto produto(String nome, Integer estoque, boolean controlar, Integer minimo) {
        Produto p = new Produto(); p.setEmpresa(empresa); p.setNome(nome); p.setPrecoBase(new BigDecimal("10.00"));
        p.setSlug(nome.toLowerCase() + UUID.randomUUID().toString().substring(0, 4)); p.setEstoque(estoque);
        p.setControlarEstoque(controlar); p.setEstoqueMinimo(minimo);
        return produtos.saveAndFlush(p);
    }

    String corpo(Produto p, Long variacaoId, int quantidade) {
        return "{\"tipoEntrega\":\"RETIRADA\",\"tipoPagamento\":\"PAY_ON_DELIVERY\",\"pagamentoNaEntrega\":{\"metodo\":\"CASH\",\"precisaTroco\":false},"
                + "\"cliente\":{\"nome\":\"Ana Estoque\",\"telefone\":\"" + telefone + "\"},"
                + "\"itens\":[{\"produtoId\":" + p.getId() + (variacaoId == null ? "" : ",\"variacaoId\":" + variacaoId) + ",\"quantidade\":" + quantidade + "}]}";
    }

    org.springframework.test.web.servlet.ResultActions pedir(Produto p, Long variacaoId, int quantidade, String sufixo) throws Exception {
        return mvc.perform(post("/api/restaurantes/" + empresa.getSlug() + "/pedidos" + sufixo)
                .contentType(MediaType.APPLICATION_JSON).content(corpo(p, variacaoId, quantidade)));
    }

    int estoqueDe(Produto p) { return produtos.estoqueDe(p.getId()); }

    /** Avisos de estoque enviados ao sino desde a última limpeza (o pedido novo também gera o seu aviso). */
    java.util.List<AvisoPainelService.Aviso> avisosDeEstoque() {
        var aviso = ArgumentCaptor.forClass(AvisoPainelService.Aviso.class);
        verify(avisos, atLeast(0)).registrar(eq(empresa.getId()), aviso.capture());
        return aviso.getAllValues().stream().filter(a -> "estoque".equals(a.categoria())).toList();
    }

    @Test void baixaBloqueiaDevolveEAvisa() throws Exception {
        Produto pizza = produto("Pizza", 3, true, 2);

        String r = pedir(pizza, null, 1, "").andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        long primeiro = ((Number) JsonPath.read(r, "$.id")).longValue();
        assertEquals(2, estoqueDe(pizza));
        var baixo = avisosDeEstoque();
        assertEquals(1, baixo.size());
        assertEquals("Estoque baixo: Pizza", baixo.get(0).titulo());
        assertEquals("produtos", baixo.get(0).secao());
        assertFalse(baixo.get(0).alerta());

        // Mais do que há: recusa na revisão e na criação, sem mexer no estoque.
        for (String sufixo : new String[]{"/previa", ""})
            pedir(pizza, null, 3, sufixo).andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.message").value("Só restam 2 unidades de Pizza."));
        assertEquals(2, estoqueDe(pizza));

        clearInvocations(avisos);
        pedir(pizza, null, 2, "").andExpect(status().isOk());
        assertEquals(0, estoqueDe(pizza));
        var esgotou = avisosDeEstoque();
        assertEquals(1, esgotou.size());
        assertEquals("Pizza esgotou", esgotou.get(0).titulo());
        assertTrue(esgotou.get(0).alerta());
        pedir(pizza, null, 1, "").andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").value("Pizza esgotou."));

        // Cancelado devolve uma vez só.
        var pedido = pedidos.findById(primeiro).orElseThrow();
        statusService.cancelar(pedido, MotivoCancelamento.CLIENTE_DESISTIU, OrigemCancelamento.LOJA, "Cliente desistiu");
        em.flush();
        assertEquals(1, estoqueDe(pizza));
        assertFalse(pedido.getItens().get(0).isEstoqueBaixado());
        statusService.cancelar(pedido, MotivoCancelamento.CLIENTE_DESISTIU, OrigemCancelamento.LOJA, "De novo");
        assertEquals(1, estoqueDe(pizza));
    }

    @Test void variacaoUsaOProprioEstoqueESemControleNadaMuda() throws Exception {
        Produto sem = produto("Suco", 0, false, null);
        pedir(sem, null, 5, "").andExpect(status().isOk());
        assertEquals(0, estoqueDe(sem));

        Produto acai = produto("Acai", null, true, null);
        Variacao grande = new Variacao("Grande", new BigDecimal("20.00"), 1, acai);
        acai.getVariacoes().add(grande);
        produtos.saveAndFlush(acai);
        Long vid = acai.getVariacoes().get(0).getId();
        pedir(acai, vid, 1, "").andExpect(status().isOk());
        em.flush(); em.clear();
        assertEquals(0, produtos.findById(acai.getId()).orElseThrow().getVariacoes().get(0).getEstoque());
        pedir(acai, vid, 1, "").andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").value("Acai - Grande esgotou."));
        assertEquals(1, avisosDeEstoque().size());
    }
}
