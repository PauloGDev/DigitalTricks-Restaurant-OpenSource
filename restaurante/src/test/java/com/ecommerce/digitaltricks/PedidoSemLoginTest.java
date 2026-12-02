package com.ecommerce.digitaltricks;

import com.ecommerce.digitaltricks.admin.model.Empresa;
import com.ecommerce.digitaltricks.admin.repository.EmpresaRepository;
import com.ecommerce.digitaltricks.customer.model.Endereco;
import com.ecommerce.digitaltricks.customer.repository.ClienteRepository;
import com.ecommerce.digitaltricks.customer.service.EnderecoGeocodingService;
import com.ecommerce.digitaltricks.order.repository.PedidoRepository;
import com.ecommerce.digitaltricks.order.service.MercadoPagoService;
import com.ecommerce.digitaltricks.product.model.Produto;
import com.ecommerce.digitaltricks.product.repository.ProdutoRepository;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import java.math.BigDecimal;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** Pedido sem login: só nome e telefone; endereço vai no pedido; código de acesso para acompanhar/pagar/vincular. */
@SpringBootTest @AutoConfigureMockMvc @Transactional
class PedidoSemLoginTest {
    @Autowired MockMvc mvc;
    @Autowired EmpresaRepository empresas; @Autowired ProdutoRepository produtos; @Autowired PedidoRepository pedidos; @Autowired ClienteRepository clientes;
    @Autowired com.ecommerce.digitaltricks.customer.repository.EnderecoRepository enderecos;
    @Autowired com.ecommerce.digitaltricks.order.repository.CupomRepository cupons;
    @MockitoBean JavaMailSender mail; @MockitoBean MercadoPagoService mp; @MockitoBean EnderecoGeocodingService geocoding;
    Empresa empresa; Produto produto; String telefone;

    @BeforeEach void setup() {
        String s = UUID.randomUUID().toString().substring(0, 8);
        empresa = new Empresa(); empresa.setNomeFantasia("g" + s); empresa.setCnpj("g" + s); empresa.setSlug("g" + s);
        empresa.setLatitude(-3.7); empresa.setLongitude(-38.5); empresa.setTaxaEntregaFixa(8d); empresa.setAceitaDelivery(true); empresa.setAceitaRetirada(true);
        empresa = empresas.saveAndFlush(empresa);
        produto = new Produto(); produto.setEmpresa(empresa); produto.setNome("Pizza"); produto.setPrecoBase(new BigDecimal("30.00")); produto.setSlug("pizza"); produtos.saveAndFlush(produto);
        telefone = "8899" + String.format("%07d", Math.abs(s.hashCode()) % 10_000_000);
        doAnswer(inv -> { Endereco e = inv.getArgument(0); e.setLatitude(-3.7); e.setLongitude(-38.5); return null; }).when(geocoding).enriquecerEndereco(any(Endereco.class));
    }

    String pedidoSemLogin(String tipoEntrega) {
        String endereco = "DELIVERY".equals(tipoEntrega) ? ",\"endereco\":{\"cep\":\"60000000\",\"logradouro\":\"Rua A\",\"numero\":\"1\",\"bairro\":\"Centro\",\"cidade\":\"Fortaleza\",\"uf\":\"CE\"}" : "";
        return "{\"tipoEntrega\":\"" + tipoEntrega + "\",\"tipoPagamento\":\"PAY_ON_DELIVERY\",\"pagamentoNaEntrega\":{\"metodo\":\"CASH\",\"precisaTroco\":false},"
                + "\"cliente\":{\"nome\":\"Ana Visitante\",\"telefone\":\"(" + telefone.substring(0, 2) + ") " + telefone.substring(2) + "\"},"
                + "\"itens\":[{\"produtoId\":" + produto.getId() + ",\"quantidade\":1}]" + endereco + "}";
    }

    Map<String, Object> criar(String tipoEntrega) throws Exception {
        String r = mvc.perform(post("/api/restaurantes/" + empresa.getSlug() + "/pedidos").contentType(MediaType.APPLICATION_JSON).content(pedidoSemLogin(tipoEntrega)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return Map.of("id", ((Number) JsonPath.read(r, "$.id")).longValue(), "codigo", JsonPath.read(r, "$.codigoAcesso"));
    }

    String entrar(String senha, boolean cadastro) throws Exception {
        String corpo = cadastro ? "{\"nomeCompleto\":\"Ana Cliente\",\"telefone\":\"" + telefone + "\",\"password\":\"" + senha + "\"}"
                : "{\"telefone\":\"" + telefone + "\",\"password\":\"" + senha + "\"}";
        String r = mvc.perform(post("/api/clientes/auth/" + (cadastro ? "register" : "login")).contentType(MediaType.APPLICATION_JSON).content(corpo))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return JsonPath.read(r, "$.token");
    }

    @Test void previaCalculaFreteSemCriarRegistrosOuAlterarMetricas() throws Exception {
        long pedidosAntes = pedidos.count(), clientesAntes = clientes.count(), enderecosAntes = enderecos.count();
        int vendidosAntes = produto.getPedidos();
        mvc.perform(post("/api/restaurantes/" + empresa.getSlug() + "/pedidos/previa")
                .contentType(MediaType.APPLICATION_JSON).content(pedidoSemLogin("DELIVERY")))
            .andExpect(status().isOk()).andExpect(jsonPath("$.subtotal").value(30))
            .andExpect(jsonPath("$.frete").value(8)).andExpect(jsonPath("$.total").value(38));
        assertEquals(pedidosAntes, pedidos.count()); assertEquals(clientesAntes, clientes.count());
        assertEquals(enderecosAntes, enderecos.count()); assertEquals(vendidosAntes, produto.getPedidos());
        var criado = criar("DELIVERY");
        assertEquals(0, pedidos.findById((Long) criado.get("id")).orElseThrow().getTotal().compareTo(new BigDecimal("38")));
    }

    @Test void agendaPublicaEValidacaoDeHorarioValemNaRevisaoENaCriacao() throws Exception {
        empresa.setHorariosFuncionamento("{}"); empresas.saveAndFlush(empresa);
        mvc.perform(get("/api/public/restaurantes/" + empresa.getSlug() + "/agendamentos"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.horarios.length()").value(0));
        String body = pedidoSemLogin("RETIRADA").replace("\"itens\":", "\"agendadoPara\":\"" + java.time.Instant.now().plusSeconds(3600) + "\",\"itens\":");
        for (String sufixo : List.of("/previa", ""))
            mvc.perform(post("/api/restaurantes/" + empresa.getSlug() + "/pedidos" + sufixo)
                .contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Agende para hoje, dentro do horário de funcionamento e até o fechamento da loja."));
        assertFalse(clientes.findByTelefone(telefone).isPresent());
    }

    @Test void previaRecusaProdutoDeOutroRestaurante() throws Exception {
        Empresa outra = new Empresa(); outra.setNomeFantasia("Outra"); outra.setSlug("outra-" + telefone); outra.setCnpj(telefone); outra.setAceitaRetirada(true);
        empresas.saveAndFlush(outra);
        mvc.perform(post("/api/restaurantes/" + outra.getSlug() + "/pedidos/previa")
                .contentType(MediaType.APPLICATION_JSON).content(pedidoSemLogin("RETIRADA")))
            .andExpect(status().is4xxClientError());
        assertFalse(clientes.findByTelefone(telefone).isPresent());
    }

    @Test void previaEConfirmacaoAplicamMesmoCupomSemConsumirNaRevisao() throws Exception {
        var cupom = new com.ecommerce.digitaltricks.order.model.Cupom();
        cupom.setEmpresa(empresa); cupom.setCodigo("VISITANTE"); cupom.setNome("Visitante");
        cupom.setTipoDesconto(com.ecommerce.digitaltricks.order.enums.TipoCupomDesconto.PERCENTUAL);
        cupom.setValorDesconto(new BigDecimal("10")); cupom.setFreteGratis(true); cupons.saveAndFlush(cupom);
        String body = pedidoSemLogin("DELIVERY").replace("\"itens\":", "\"cupomCodigo\":\"VISITANTE\",\"itens\":");
        mvc.perform(post("/api/restaurantes/" + empresa.getSlug() + "/pedidos/previa").contentType(MediaType.APPLICATION_JSON).content(body))
            .andExpect(status().isOk()).andExpect(jsonPath("$.desconto").value(3)).andExpect(jsonPath("$.frete").value(0)).andExpect(jsonPath("$.total").value(27));
        assertEquals(0, cupom.getTotalUsado());
        mvc.perform(post("/api/restaurantes/" + empresa.getSlug() + "/pedidos").contentType(MediaType.APPLICATION_JSON).content(body))
            .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(27));
        assertEquals(1, cupom.getTotalUsado());
    }

    @Test void pedidoSemLoginCriaClienteSemSenhaEEnderecoSoNoPedido() throws Exception {
        var criado = criar("DELIVERY");
        assertNotNull(criado.get("codigo"));
        var pedido = pedidos.findById((Long) criado.get("id")).orElseThrow();
        assertEquals("Ana Visitante", pedido.getNomeCompleto());
        assertEquals(telefone, pedido.getTelefone(), "telefone normalizado (só dígitos)");
        assertEquals("Rua A", pedido.getEnderecoEntrega().getLogradouro());
        assertNull(pedido.getEnderecoEntrega().getPerfil());
        assertFalse(pedido.isVinculadoAConta());
        assertNotEquals(criado.get("codigo"), pedido.getAcessoTokenHash(), "só o hash fica no banco");
        assertFalse(clientes.findByTelefone(telefone).orElseThrow().isSenhaDefinida());
    }

    @Test void acompanharExigeOCodigoCerto() throws Exception {
        var criado = criar("RETIRADA");
        mvc.perform(get("/api/public/pedidos/" + criado.get("id")).header("X-Pedido-Codigo", (String) criado.get("codigo")))
            .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("RECEBIDO")).andExpect(jsonPath("$.codigoAcesso").doesNotExist());
        mvc.perform(get("/api/public/pedidos/" + criado.get("id")).header("X-Pedido-Codigo", "errado")).andExpect(status().isNotFound());
        mvc.perform(get("/api/public/pedidos/" + criado.get("id"))).andExpect(status().isNotFound());
    }

    @Test void contaSemSenhaNaoEntraEPrimeiroAcessoCriaSenha() throws Exception {
        criar("RETIRADA");
        mvc.perform(post("/api/clientes/auth/login").contentType(MediaType.APPLICATION_JSON).content("{\"telefone\":\"" + telefone + "\",\"password\":\"qualquer\"}"))
            .andExpect(status().isBadRequest());
        entrar("segredo1", true);
        assertTrue(clientes.findByTelefone(telefone).orElseThrow().isSenhaDefinida());
        entrar("segredo1", false);
        // Segundo cadastro do mesmo telefone é recusado (não sequestra conta com senha).
        mvc.perform(post("/api/clientes/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content("{\"nomeCompleto\":\"Outra\",\"telefone\":\"" + telefone + "\",\"password\":\"outra123\"}")).andExpect(status().isBadRequest());
    }

    @Test void historicoSoMostraPedidosSemLoginDepoisDeVincularComCodigo() throws Exception {
        var criado = criar("RETIRADA");
        String token = entrar("segredo1", true);
        mvc.perform(get("/api/pedidos/me").header("Authorization", "Bearer " + token)).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
        mvc.perform(post("/api/clientes/pedidos/vincular").header("Authorization", "Bearer " + token).contentType(MediaType.APPLICATION_JSON)
                .content("[{\"id\":" + criado.get("id") + ",\"codigo\":\"errado\"}]")).andExpect(jsonPath("$.vinculados").value(0));
        mvc.perform(post("/api/clientes/pedidos/vincular").header("Authorization", "Bearer " + token).contentType(MediaType.APPLICATION_JSON)
                .content("[{\"id\":" + criado.get("id") + ",\"codigo\":\"" + criado.get("codigo") + "\"}]")).andExpect(jsonPath("$.vinculados").value(1));
        mvc.perform(get("/api/pedidos/me").header("Authorization", "Bearer " + token)).andExpect(jsonPath("$.length()").value(1));
    }

    @Test void pagamentoSemLoginExigeCodigoDoPedido() throws Exception {
        when(mp.recebeOnline(any())).thenReturn(true);
        String corpo = "{\"tipoEntrega\":\"RETIRADA\",\"tipoPagamento\":\"PIX\",\"cpf\":\"52998224725\",\"cliente\":{\"nome\":\"Ana\",\"telefone\":\"" + telefone + "\",\"email\":\"ana@test.local\"},\"itens\":[{\"produtoId\":" + produto.getId() + ",\"quantidade\":1}]}";
        String r = mvc.perform(post("/api/restaurantes/" + empresa.getSlug() + "/pedidos").contentType(MediaType.APPLICATION_JSON).content(corpo)).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        long id = ((Number) JsonPath.read(r, "$.id")).longValue(); String codigo = JsonPath.read(r, "$.codigoAcesso");
        when(mp.criarPix(any(), any(), any(), any(), any(), any(), any())).thenReturn(Map.of("id", 1, "status", "pending", "point_of_interaction", Map.of("transaction_data", Map.of("qr_code", "pix-teste"))));
        mvc.perform(post("/api/pagamentos/" + id + "/pix")).andExpect(status().isForbidden());
        mvc.perform(post("/api/pagamentos/" + id + "/pix").header("X-Pedido-Codigo", "errado")).andExpect(status().isForbidden());
        mvc.perform(post("/api/pagamentos/" + id + "/pix").header("X-Pedido-Codigo", codigo)).andExpect(status().isOk());
        mvc.perform(post("/api/pagamentos/" + id + "/pix").header("X-Pedido-Codigo", codigo)).andExpect(status().isOk()).andExpect(jsonPath("$.pixPayload").value("pix-teste"));
        verify(mp).criarPix(any(), eq(String.valueOf(id)), any(), any(), eq("ana@test.local"), any(), any());
    }

    @Test void pagamentoOnlineSemEmailERecusado() throws Exception {
        when(mp.recebeOnline(any())).thenReturn(true);
        String corpo = "{\"tipoEntrega\":\"RETIRADA\",\"tipoPagamento\":\"PIX\",\"cpf\":\"52998224725\",\"cliente\":{\"nome\":\"Ana\",\"telefone\":\"" + telefone + "\"},\"itens\":[{\"produtoId\":" + produto.getId() + ",\"quantidade\":1}]}";
        mvc.perform(post("/api/restaurantes/" + empresa.getSlug() + "/pedidos").contentType(MediaType.APPLICATION_JSON).content(corpo))
            .andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").value("Informe um e-mail para pagar online."));
    }

    @Test void visitanteNaoHerdaEmailDaContaMesmoInformandoTelefoneConhecido() throws Exception {
        String token = entrar("segredo1", true);
        var cliente = clientes.findByTelefone(telefone).orElseThrow();
        cliente.getPerfil().setEmail("privado@example.test"); clientes.saveAndFlush(cliente);
        var criado = criar("RETIRADA");
        assertNull(pedidos.findById((Long) criado.get("id")).orElseThrow().getEmail());
        mvc.perform(get("/api/public/pedidos/" + criado.get("id")).header("X-Pedido-Codigo", criado.get("codigo")))
            .andExpect(status().isOk()).andExpect(jsonPath("$.email").doesNotExist());
        assertEquals("privado@example.test", cliente.getPerfil().getEmail());
        mvc.perform(post("/api/restaurantes/" + empresa.getSlug() + "/pedidos")
            .header("Authorization", "Bearer " + token).contentType(MediaType.APPLICATION_JSON).content(pedidoSemLogin("RETIRADA")))
            .andExpect(status().isOk()).andExpect(jsonPath("$.email").value("privado@example.test"));
    }

    @Test void visitanteOnlineNaoUsaEmailDaContaNaCriacaoOuNaCobranca() throws Exception {
        entrar("segredo1", true);
        var cliente = clientes.findByTelefone(telefone).orElseThrow();
        cliente.getPerfil().setEmail("privado@example.test"); clientes.saveAndFlush(cliente);
        when(mp.recebeOnline(any())).thenReturn(true);
        String body = pedidoSemLogin("RETIRADA").replace("PAY_ON_DELIVERY", "PIX").replace("\"itens\":", "\"cpf\":\"52998224725\",\"itens\":");
        mvc.perform(post("/api/restaurantes/" + empresa.getSlug() + "/pedidos").contentType(MediaType.APPLICATION_JSON).content(body))
            .andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").value("Informe um e-mail para pagar online."));
        var criado = criar("RETIRADA");
        var pedido = pedidos.findById((Long) criado.get("id")).orElseThrow();
        pedido.setTipoPagamento(com.ecommerce.digitaltricks.order.enums.TipoPagamento.PIX); pedidos.saveAndFlush(pedido);
        mvc.perform(post("/api/pagamentos/" + criado.get("id") + "/pix").header("X-Pedido-Codigo", criado.get("codigo")))
            .andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").value("Informe um e-mail para pagar online."));
        pedido.setVinculadoAConta(true);
        pedido.setTipoPagamento(com.ecommerce.digitaltricks.order.enums.TipoPagamento.CREDIT_CARD); pedidos.saveAndFlush(pedido);
        mvc.perform(post("/api/pagamentos/" + criado.get("id") + "/cartao").header("X-Pedido-Codigo", criado.get("codigo"))
            .contentType(MediaType.APPLICATION_JSON).content("{\"token\":\"teste\",\"paymentMethodId\":\"visa\",\"installments\":1}"))
            .andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").value("Informe um e-mail para pagar online."));
        verify(mp, never()).criarPix(any(), any(), any(), any(), any(), any(), any());
        verify(mp, never()).criarCartaoComItens(any(), any(), any(), anyDouble(), any(), anyInt(), any(), any(), any(), any(), any(), any(), any(), any());
    }

    String confirmar(String chave, String body) throws Exception {
        return mvc.perform(post("/api/restaurantes/" + empresa.getSlug() + "/pedidos").header("X-Pedido-Requisicao", chave)
            .contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
    }

    @Test void repetirConfirmacaoPreservaPedidoPrecoECodigoSemRepetirMetricas() throws Exception {
        String chave = "a".repeat(64), body = pedidoSemLogin("RETIRADA");
        long antes = pedidos.count(); int vendidos = produto.getPedidos();
        String primeiro = confirmar(chave, body);
        produto.setPrecoBase(new BigDecimal("99")); produtos.saveAndFlush(produto);
        String repetido = confirmar(chave, body);
        assertEquals((Object) JsonPath.read(primeiro, "$.id"), JsonPath.read(repetido, "$.id"));
        assertEquals(30d, ((Number) JsonPath.read(repetido, "$.total")).doubleValue());
        assertEquals(chave, JsonPath.read(repetido, "$.codigoAcesso"));
        assertEquals(antes + 1, pedidos.count()); assertEquals(vendidos + 1, produto.getPedidos());
        var pedido = pedidos.findById(((Number) JsonPath.read(primeiro, "$.id")).longValue()).orElseThrow();
        assertFalse(pedido.getChaveLancamento().contains(chave)); assertNotEquals(chave, pedido.getAcessoTokenHash());
        mvc.perform(get("/api/public/pedidos/" + pedido.getId()).header("X-Pedido-Codigo", chave)).andExpect(status().isOk());
    }

    @Test void tentativaAlteradaNaoCriaOutroPedidoERecuperacaoExigeChave() throws Exception {
        String chave = "b".repeat(64), body = pedidoSemLogin("RETIRADA");
        String criado = confirmar(chave, body);
        mvc.perform(post("/api/restaurantes/" + empresa.getSlug() + "/pedidos").header("X-Pedido-Requisicao", chave)
            .contentType(MediaType.APPLICATION_JSON).content(body.replace("Ana Visitante", "Outro Nome"))).andExpect(status().isConflict());
        String url = "/api/public/restaurantes/" + empresa.getSlug() + "/confirmacao";
        mvc.perform(get(url)).andExpect(status().isNotFound());
        mvc.perform(get(url).header("X-Pedido-Requisicao", "c".repeat(64))).andExpect(status().isNotFound());
        mvc.perform(get(url).header("X-Pedido-Requisicao", chave)).andExpect(status().isOk())
            .andExpect(jsonPath("$.id").value((Integer) JsonPath.read(criado, "$.id"))).andExpect(jsonPath("$.codigoAcesso").value(chave));
        mvc.perform(get(url).header("X-Pedido-Requisicao", "curta")).andExpect(status().isBadRequest());
    }

    @org.junit.jupiter.params.ParameterizedTest @org.junit.jupiter.params.provider.ValueSource(booleans = {false, true})
    @Transactional(propagation = org.springframework.transaction.annotation.Propagation.NOT_SUPPORTED)
    void confirmacoesConcorrentesCriamUmUnicoPedido(boolean clienteExistente) throws Exception {
        if (clienteExistente) entrar("segredo1", true);
        String chave = "d".repeat(64), body = pedidoSemLogin("RETIRADA");
        var inicio = new java.util.concurrent.CountDownLatch(1);
        var pool = java.util.concurrent.Executors.newFixedThreadPool(2);
        try {
            java.util.concurrent.Callable<String> envio = () -> { inicio.await(); return confirmar(chave, body); };
            var a = pool.submit(envio); var b = pool.submit(envio); inicio.countDown();
            String ra = a.get(30, java.util.concurrent.TimeUnit.SECONDS), rb = b.get(30, java.util.concurrent.TimeUnit.SECONDS);
            assertEquals((Object) JsonPath.read(ra, "$.id"), JsonPath.read(rb, "$.id"));
            assertEquals(1, produtos.findById(produto.getId()).orElseThrow().getPedidos());
        } finally { pool.shutdownNow(); }
    }

    @Test void semLoginExigeNomeETelefoneValido() throws Exception {
        String semTelefone = pedidoSemLogin("RETIRADA").replace(telefone.substring(2), "1");
        mvc.perform(post("/api/restaurantes/" + empresa.getSlug() + "/pedidos").contentType(MediaType.APPLICATION_JSON).content(semTelefone)).andExpect(status().isBadRequest());
    }
}
