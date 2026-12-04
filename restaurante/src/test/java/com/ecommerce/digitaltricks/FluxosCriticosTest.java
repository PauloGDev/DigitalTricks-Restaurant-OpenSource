package com.ecommerce.digitaltricks;
import com.ecommerce.digitaltricks.admin.model.*;
import com.ecommerce.digitaltricks.admin.enums.*;
import com.ecommerce.digitaltricks.admin.repository.*;
import com.ecommerce.digitaltricks.customer.model.*;
import com.ecommerce.digitaltricks.customer.repository.*;
import com.ecommerce.digitaltricks.product.model.*;
import com.ecommerce.digitaltricks.product.repository.*;
import com.ecommerce.digitaltricks.order.model.*;
import com.ecommerce.digitaltricks.order.enums.*;
import com.ecommerce.digitaltricks.order.repository.*;
import com.ecommerce.digitaltricks.order.service.*;
import com.ecommerce.digitaltricks.shared.security.*;
import com.ecommerce.digitaltricks.customer.service.ClienteEmpresaService;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.MediaType;
import java.math.BigDecimal;
import java.util.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.junit.jupiter.api.Assertions.*;
@SpringBootTest @AutoConfigureMockMvc @Transactional
class FluxosCriticosTest {
    @Autowired MockMvc mvc;
    @Autowired EmpresaRepository empresas; @Autowired UsuarioRepository usuarios; @Autowired UsuarioEmpresaRepository vinculos;
    @Autowired ClienteRepository clientes; @Autowired ProdutoRepository produtos; @Autowired PedidoRepository pedidos;
    @Autowired JwtUtil jwt; @Autowired ClienteEmpresaRepository relacionamentos; @Autowired ClienteEmpresaService fidelidade;
    @Autowired SessionService sessions; @Autowired PedidoStatusService status; @Autowired RelatorioService reports;
    @MockitoBean JavaMailSender mail;
    @MockitoBean MercadoPagoService mercadoPago;
    // Geocodificação real chama serviços externos: nos testes, coordenadas fixas perto do restaurante.
    @MockitoBean com.ecommerce.digitaltricks.customer.service.EnderecoGeocodingService geocoding;
    Empresa empresa,outra;Cliente cliente;Produto produto;String staff,client;
    @BeforeEach void setup() {
        String suffix=UUID.randomUUID().toString().substring(0,8);
        empresa=empresa("a"+suffix);outra=empresa("b"+suffix);
        Usuario u=new Usuario();u.setUsername("admin"+suffix);u.setPassword("password");u.setEmail(u.getUsername()+"@test.local");u.setRoles(Set.of("ROLE_ADMIN"));usuarios.save(u);
        UsuarioEmpresa v=new UsuarioEmpresa();v.setUsuario(u);v.setEmpresa(empresa);v.setPapel(PapelEmpresa.DONO);v.setAtivo(true);vinculos.save(v);
        staff=jwt.generateToken(u.getId(),u.getUsername(),u.getRoles(),empresa.getId());
        cliente=new Cliente();cliente.setTelefone("85"+Math.abs(suffix.hashCode()));cliente.setPassword("test");
        var perfil=new ClientePerfil();perfil.setCliente(cliente);perfil.setNomeCompleto("Teste");perfil.setTelefone(cliente.getTelefone());perfil.setEmail("cliente@test.local");cliente.setPerfil(perfil);
        var endereco=new Endereco();endereco.setPerfil(perfil);endereco.setCliente(cliente);endereco.setPadrao(true);endereco.setLatitude(-3.7);endereco.setLongitude(-38.5);perfil.getEnderecos().add(endereco);clientes.saveAndFlush(cliente);
        client=jwt.generateClienteToken(cliente.getId(),cliente.getTelefone());
        produto=new Produto();produto.setEmpresa(empresa);produto.setNome("Pizza");produto.setPrecoBase(new BigDecimal("30.00"));produto.setSlug("pizza");produtos.saveAndFlush(produto);
    }
    @BeforeEach void geocodificacaoFixa() {
        org.mockito.Mockito.doAnswer(inv -> { Endereco e = inv.getArgument(0); e.setLatitude(-3.7); e.setLongitude(-38.5); return null; })
            .when(geocoding).enriquecerEndereco(org.mockito.ArgumentMatchers.any(Endereco.class));
    }
    static final String ENDERECO = ",\"endereco\":{\"cep\":\"60000000\",\"logradouro\":\"Rua Teste\",\"numero\":\"10\",\"bairro\":\"Centro\",\"cidade\":\"Fortaleza\",\"uf\":\"CE\"}";
    Empresa empresa(String slug) {var e=new Empresa();e.setNomeFantasia(slug);e.setCnpj(slug);e.setSlug(slug);e.setLatitude(-3.7);e.setLongitude(-38.5);e.setTaxaEntregaFixa(8d);e.setAceitaDelivery(true);e.setAceitaRetirada(true);return empresas.saveAndFlush(e);}
    String payload(int qty,double freight) {return "{\"tipoEntrega\":\"DELIVERY\",\"tipoPagamento\":\"PAY_ON_DELIVERY\",\"pagamentoNaEntrega\":{\"metodo\":\"CASH\",\"precisaTroco\":false},\"frete\":{\"valor\":"+freight+"},\"itens\":[{\"produtoId\":"+produto.getId()+",\"quantidade\":"+qty+"}]"+ENDERECO+"}";}
    @Autowired com.ecommerce.digitaltricks.estoque.InsumosService insumos;
    @Autowired com.ecommerce.digitaltricks.product.service.EstoqueService estoque;
    @Test void aparenciaRestritaAoDonoEPlanoComFallbackPublico() throws Exception {
        String rota="/api/empresas/"+empresa.getId()+"/aparencia", body="{\"cor\":\"#e9ab30\",\"tema\":\"ESCURO\",\"layout\":\"LISTA\"}";
        empresa.setTesteAte(null);empresa.setPlano("ESSENCIAL");empresas.saveAndFlush(empresa);
        mvc.perform(put(rota).header("Authorization","Bearer "+staff).contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isForbidden());
        empresa.setPlano("GESTAO");empresas.saveAndFlush(empresa);
        mvc.perform(put(rota).header("Authorization","Bearer "+staff).contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isOk()).andExpect(jsonPath("$.tema").value("ESCURO"));
        mvc.perform(get("/api/public/restaurantes/"+empresa.getSlug())).andExpect(status().isOk()).andExpect(jsonPath("$.aparencia.layout").value("LISTA"));
        mvc.perform(put(rota).header("Authorization","Bearer "+staff).contentType(MediaType.APPLICATION_JSON).content(body.replace("#e9ab30","red"))).andExpect(status().isBadRequest());
        mvc.perform(put("/api/empresas/"+outra.getId()+"/aparencia").header("Authorization","Bearer "+staff).contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isForbidden());
        var v=vinculos.findByUsuarioUsernameAndAtivoTrue(jwt.extractUsername(staff)).getFirst();v.setPapel(PapelEmpresa.GERENTE);vinculos.saveAndFlush(v);
        mvc.perform(put(rota).header("Authorization","Bearer "+staff).contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isForbidden());
        empresa.setPlano("ESSENCIAL");empresas.saveAndFlush(empresa);
        mvc.perform(get("/api/public/restaurantes/"+empresa.getSlug())).andExpect(status().isOk()).andExpect(jsonPath("$.aparencia.tema").value("CLARO"));
        assertEquals("ESCURO",empresa.getVisualTema());
    }
    private com.ecommerce.digitaltricks.estoque.Insumo prepararInsumo() {
        empresa.setPlano("GESTAO");empresas.saveAndFlush(empresa);
        var i=insumos.criar(empresa.getId(),jwt.extractUsername(staff),new com.ecommerce.digitaltricks.estoque.InsumosService.NovoInsumo("Farinha","G",BigDecimal.ZERO));
        insumos.movimentar(empresa.getId(),i.id,jwt.extractUsername(staff),new com.ecommerce.digitaltricks.estoque.InsumosService.Movimento("compra-1","COMPRA",new BigDecimal("2"),"KG",new BigDecimal("20"),"Compra"));
        insumos.salvarFicha(empresa.getId(),produto.getId(),jwt.extractUsername(staff),new com.ecommerce.digitaltricks.estoque.InsumosService.Ficha(true,0L,BigDecimal.ONE,List.of(new com.ecommerce.digitaltricks.estoque.InsumosService.Ingrediente(i.id,new BigDecimal("250"),"G"))));
        return i;
    }
    @Test void excluirProdutoSemVendaRemoveFichaSemApagarInsumo() throws Exception {
        var i=prepararInsumo();
        mvc.perform(delete("/api/empresas/"+empresa.getId()+"/produtos/"+produto.getId()).header("Authorization","Bearer "+staff)).andExpect(status().isOk());
        assertFalse(produtos.existsById(produto.getId()));assertTrue(((List<?>)insumos.consultar(empresa.getId(),jwt.extractUsername(staff),0).get("insumos")).stream().anyMatch(x->x instanceof com.ecommerce.digitaltricks.estoque.Insumo salvo && salvo.id.equals(i.id)));
    }
    @Test void excluirProdutoVendidoPreservaFichaECusto() throws Exception {
        prepararInsumo();var p=pedidoComInsumo(1);
        mvc.perform(delete("/api/empresas/"+empresa.getId()+"/produtos/"+produto.getId()).header("Authorization","Bearer "+staff)).andExpect(status().isOk());
        assertTrue(produtos.existsById(produto.getId()));assertFalse(produto.isAtivo());assertEquals(0,p.getItens().getFirst().getCustoIngredientes().compareTo(new BigDecimal("2.5")));
    }
    private Pedido pedidoComInsumo(int quantidade) {
        var p=new Pedido();p.setEmpresa(empresa);p.setCliente(cliente);p.setTotal(BigDecimal.valueOf(30L*quantidade));p.setStatus(StatusPedido.RECEBIDO);p.setStatusPagamento(StatusPagamento.APROVADO);p.setTipoPagamento(TipoPagamento.PIX);
        p.getItens().add(new ItemPedido(produto,produto.getNome(),quantidade,new BigDecimal("30"),null));estoque.baixar(p);return pedidos.saveAndFlush(p);
    }
    @Test void consumoHistoricoIdempotenteEDevolucaoAoCustoOriginal() {
        var i=prepararInsumo();var p=pedidoComInsumo(2);var item=p.getItens().getFirst();
        assertEquals(0,i.saldo.compareTo(new BigDecimal("1500")));assertEquals(0,item.getCustoIngredientes().compareTo(new BigDecimal("5")));
        estoque.baixar(p);assertEquals(0,i.saldo.compareTo(new BigDecimal("1500")));
        insumos.movimentar(empresa.getId(),i.id,jwt.extractUsername(staff),new com.ecommerce.digitaltricks.estoque.InsumosService.Movimento("compra-2","COMPRA",new BigDecimal("1.5"),"KG",new BigDecimal("45"),"Novo custo"));
        assertEquals(0,i.custoMedio.compareTo(new BigDecimal("0.02")));assertEquals(0,item.getCustoIngredientes().compareTo(new BigDecimal("5")));
        estoque.devolver(p,true);estoque.devolver(p,true);assertEquals(0,i.saldo.compareTo(new BigDecimal("3500")));assertTrue(item.getConsumos().getFirst().devolvido);
    }
    @Test void cancelamentoDepoisDoPreparoNaoDevolveIngrediente() {var i=prepararInsumo();var p=pedidoComInsumo(1);estoque.devolver(p,false);assertEquals(0,i.saldo.compareTo(new BigDecimal("1750")));assertFalse(p.getItens().getFirst().getConsumos().getFirst().devolvido);}
    @Test void faltaDeIngredienteImpedePedidoEUnidadesIncompativeis() {
        var i=prepararInsumo();assertThrows(IllegalArgumentException.class,()->pedidoComInsumo(9));assertEquals(0,i.saldo.compareTo(new BigDecimal("2000")));
        assertThrows(IllegalArgumentException.class,()->com.ecommerce.digitaltricks.estoque.InsumosService.converter(BigDecimal.ONE,"L","G"));
    }
    @Test void compraRepetidaNaoDuplicaSaldoEIsolaRestaurantes() throws Exception {
        var i=prepararInsumo();insumos.movimentar(empresa.getId(),i.id,jwt.extractUsername(staff),new com.ecommerce.digitaltricks.estoque.InsumosService.Movimento("compra-1","COMPRA",new BigDecimal("2"),"KG",new BigDecimal("20"),"Compra"));assertEquals(0,i.saldo.compareTo(new BigDecimal("2000")));
        mvc.perform(get("/api/empresas/"+outra.getId()+"/insumos").header("Authorization","Bearer "+staff)).andExpect(status().isForbidden());
        var v=vinculos.findByUsuarioUsernameAndAtivoTrue(jwt.extractUsername(staff)).getFirst();v.setPapel(PapelEmpresa.ATENDENTE);vinculos.saveAndFlush(v);
        mvc.perform(get("/api/empresas/"+empresa.getId()+"/insumos").header("Authorization","Bearer "+staff)).andExpect(status().isForbidden());
    }
    @Test void analyticsUsaCustoHistoricoComCoberturaENaoVazaNoEssencial() throws Exception {
        prepararInsumo();var p=pedidoComInsumo(2);p.setStatus(StatusPedido.ENTREGUE);p.setDescontoCupom(new BigDecimal("10"));pedidos.saveAndFlush(p);
        String rota="/api/empresas/"+empresa.getId()+"/analytics360";
        mvc.perform(get(rota).header("Authorization","Bearer "+staff)).andExpect(status().isOk()).andExpect(jsonPath("$.custos.cmv").value(5)).andExpect(jsonPath("$.custos.vendasComCusto").value(50)).andExpect(jsonPath("$.custos.resultadoIngredientes").value(45)).andExpect(jsonPath("$.custos.coberturaCusto").value(100));
        empresa.setTesteAte(null);empresa.setPlano("ESSENCIAL");empresas.saveAndFlush(empresa);
        mvc.perform(get(rota).header("Authorization","Bearer "+staff)).andExpect(status().isOk()).andExpect(jsonPath("$.custos").doesNotExist()).andExpect(jsonPath("$.custosProdutos").doesNotExist());
    }
    @Test void analytics360FiltraExportaEImpedeOutraUnidade() throws Exception {
        var item=new ItemPedido(produto,"Preço histórico",2,new BigDecimal("10"),null);
        var p=new Pedido();p.setEmpresa(empresa);p.setCliente(cliente);p.setData(java.time.LocalDateTime.now().minusDays(1));p.setItens(new ArrayList<>(List.of(item)));p.setTotal(new BigDecimal("25"));p.setValorFrete(8d);p.setDescontoCupom(new BigDecimal("3"));p.setStatus(StatusPedido.ENTREGUE);p.setStatusPagamento(StatusPagamento.APROVADO);p.setTipoPagamento(TipoPagamento.PIX);pedidos.saveAndFlush(p);
        String rota="/api/empresas/"+empresa.getId()+"/analytics360";
        mvc.perform(get(rota).header("Authorization","Bearer "+staff)).andExpect(status().isOk()).andExpect(jsonPath("$.meta.fusoOrigem").value(java.time.ZoneId.systemDefault().getId())).andExpect(jsonPath("$.resumo.vendas").value(17)).andExpect(jsonPath("$.produtos[0].receita").value(17)).andExpect(jsonPath("$.clientes.novos").value(1));
        mvc.perform(get(rota).param("modalidade","MESA").header("Authorization","Bearer "+staff)).andExpect(status().isOk()).andExpect(jsonPath("$.resumo.pedidos").value(0));
        mvc.perform(get(rota).param("unidade",outra.getId().toString()).header("Authorization","Bearer "+staff)).andExpect(status().isForbidden());
        mvc.perform(get(rota+"/exportar").param("formato","xlsx").header("Authorization","Bearer "+staff)).andExpect(status().isOk()).andExpect(header().string("Content-Type","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"));
        mvc.perform(get(rota+"/exportar").param("unidade",outra.getId().toString()).header("Authorization","Bearer "+staff)).andExpect(status().isForbidden());
        mvc.perform(put(rota+"/preferencias").header("Authorization","Bearer "+staff).contentType(MediaType.APPLICATION_JSON).content("{\"cards\":[\"vendas\"],\"metas\":{\"vendas\":500}}" )).andExpect(status().isOk());
        mvc.perform(get(rota+"/preferencias").header("Authorization","Bearer "+staff)).andExpect(status().isOk()).andExpect(jsonPath("$.metas.vendas").value(500));
    }
    @Test void analyticsRestritoAGestaoMesmoComRoleAdminNoToken() throws Exception {
        var v=vinculos.findByUsuarioUsernameAndAtivoTrue(jwt.extractUsername(staff)).getFirst();v.setPapel(PapelEmpresa.ATENDENTE);vinculos.saveAndFlush(v);
        for(String path:List.of("analytics","analytics360","analytics360/exportar","analytics360/preferencias"))mvc.perform(get("/api/empresas/"+empresa.getId()+"/"+path).header("Authorization","Bearer "+staff)).andExpect(status().isForbidden());
    }
    @Test void atualizaOrigemDoFreteAoMudarEndereco() throws Exception {
        org.mockito.Mockito.doAnswer(inv->{Empresa e=inv.getArgument(0);assertNull(e.getLatitude());e.setLatitude(-3.8);e.setLongitude(-38.6);return null;}).when(geocoding).enriquecerEmpresa(org.mockito.ArgumentMatchers.any(Empresa.class));
        mvc.perform(put("/api/empresas/"+empresa.getId()).header("Authorization","Bearer "+staff).contentType(MediaType.APPLICATION_JSON).content("{\"nomeFantasia\":\"Loja\",\"cnpj\":\"12345678000190\",\"logradouro\":\"Rua Nova\",\"numero\":\"42\",\"cidade\":\"Fortaleza\",\"uf\":\"CE\",\"taxaEntregaMinima\":6,\"freteGratisAteKm\":2,\"raioEntregaKm\":10}"))
          .andExpect(status().isOk()).andExpect(jsonPath("$.latitude").value(-3.8)).andExpect(jsonPath("$.taxaEntregaMinima").value(6)).andExpect(jsonPath("$.freteGratisAteKm").value(2));
        org.mockito.Mockito.verify(geocoding).enriquecerEmpresa(org.mockito.ArgumentMatchers.any(Empresa.class));
    }
    @Test void rejeitaConfiguracaoDeFreteNegativa() throws Exception {
        mvc.perform(put("/api/empresas/"+empresa.getId()).header("Authorization","Bearer "+staff).contentType(MediaType.APPLICATION_JSON).content("{\"nomeFantasia\":\"Loja\",\"cnpj\":\"12345678000190\",\"taxaEntregaMinima\":-5}" )).andExpect(status().isBadRequest());
    }
    @Test void impedeAdministradorDeOutraEmpresa() throws Exception {mvc.perform(get("/api/admin/empresas/"+outra.getId()+"/niveis-fidelidade").header("Authorization","Bearer "+staff)).andExpect(status().isForbidden());}
    @Test void permiteAdministradorDaEmpresa() throws Exception {mvc.perform(get("/api/admin/empresas/"+empresa.getId()+"/niveis-fidelidade").header("Authorization","Bearer "+staff)).andExpect(status().isOk());}
    @Test void clienteNaoAcessaPedidosAdmin() throws Exception {mvc.perform(get("/api/pedidos/admin?page=0&size=10").header("Authorization","Bearer "+client)).andExpect(status().isForbidden());}
    @Test void freteDoNavegadorNaoDefineTotal() throws Exception {mvc.perform(post("/api/restaurantes/"+empresa.getSlug()+"/pedidos").header("Authorization","Bearer "+client).contentType(MediaType.APPLICATION_JSON).content(payload(2,-100))).andExpect(status().isOk()).andExpect(jsonPath("$.total").value(68)).andExpect(jsonPath("$.valorFrete").value(8));}
    @Test void rejeitaQuantidadeNegativa() throws Exception {mvc.perform(post("/api/restaurantes/"+empresa.getSlug()+"/pedidos").header("Authorization","Bearer "+client).contentType(MediaType.APPLICATION_JSON).content(payload(-2,0))).andExpect(status().isBadRequest());}
    @Test void rejeitaProdutoDeOutraEmpresa() throws Exception {produto.setEmpresa(outra);produtos.saveAndFlush(produto);mvc.perform(post("/api/restaurantes/"+empresa.getSlug()+"/pedidos").header("Authorization","Bearer "+client).contentType(MediaType.APPLICATION_JSON).content(payload(1,0))).andExpect(status().is4xxClientError());}
    @Test void salvaConfiguracaoFidelidade() throws Exception {mvc.perform(put("/api/admin/empresas/"+empresa.getId()+"/fidelidade/config").header("Authorization","Bearer "+staff).contentType(MediaType.APPLICATION_JSON).content("{\"ativo\":true,\"pontosPorPedido\":3,\"pontosPorValor\":0.1,\"mensagemBoasVindas\":\"Olá\"}")).andExpect(status().isOk());assertEquals(3,empresas.findById(empresa.getId()).orElseThrow().getPontosPorPedido());}
    @Test void rejeitaPontuacaoNegativa() throws Exception {mvc.perform(put("/api/admin/empresas/"+empresa.getId()+"/fidelidade/config").header("Authorization","Bearer "+staff).contentType(MediaType.APPLICATION_JSON).content("{\"ativo\":true,\"pontosPorPedido\":-3,\"pontosPorValor\":0,\"mensagemBoasVindas\":\"Olá\"}")).andExpect(status().isBadRequest());}
    @Test void pontosConfiguradosNaoDuplicamEEstornamValorOriginal() {
        empresa.setPontosPorPedido(3);empresa.setPontosPorValor(new BigDecimal("0.1"));
        var p=new Pedido();p.setEmpresa(empresa);p.setCliente(cliente);p.setTotal(new BigDecimal("45"));p.setStatus(StatusPedido.RECEBIDO);p.setStatusPagamento(StatusPagamento.APROVADO);p.setTipoPagamento(TipoPagamento.PIX);pedidos.save(p);
        fidelidade.processarFidelidadeSeElegivel(p);fidelidade.processarFidelidadeSeElegivel(p);assertEquals(7,p.getPontosCreditados());
        var ce=relacionamentos.findByClienteIdAndEmpresaId(cliente.getId(),empresa.getId()).orElseThrow();assertEquals(7,ce.getPontosFidelidade());
        empresa.setPontosPorPedido(20);fidelidade.estornarFidelidadeSeNecessario(p);fidelidade.estornarFidelidadeSeNecessario(p);assertEquals(0,ce.getPontosFidelidade());
    }
    @Test void renovacaoRotacionaELogoutRevoga() {String original=sessions.create(client);var rotated=sessions.rotate(original);assertTrue(jwt.validateToken(rotated.token()));sessions.logout(rotated.refreshToken());assertThrows(org.springframework.security.authentication.BadCredentialsException.class,()->sessions.rotate(rotated.refreshToken()));}
    @Test void reutilizarRefreshAntigoRevogaFamilia() {
        String original=sessions.create(client);
        var rotated=sessions.rotate(original);
        assertThrows(org.springframework.security.authentication.BadCredentialsException.class,()->sessions.rotate(original));
        assertThrows(org.springframework.security.authentication.BadCredentialsException.class,()->sessions.rotate(rotated.refreshToken()));
    }
    @Test void clienteInativoNaoRenovaSessao() {
        String original=sessions.create(client);
        cliente.setStatus(Arrays.stream(StatusUsuario.values()).filter(s -> s!=StatusUsuario.ATIVO).findFirst().orElseThrow());
        clientes.saveAndFlush(cliente);
        assertThrows(org.springframework.security.authentication.BadCredentialsException.class,()->sessions.rotate(original));
    }
    @Test void equipeInativaPerdeAcessoMesmoComJwtAindaValido() throws Exception {
        var u=usuarios.findByUsername(jwt.extractUsername(staff)).orElseThrow();
        String refresh=sessions.create(staff);
        u.setStatus(Arrays.stream(StatusUsuario.values()).filter(s -> s!=StatusUsuario.ATIVO).findFirst().orElseThrow());
        usuarios.flush();
        mvc.perform(get("/api/admin/empresas/"+empresa.getId()+"/niveis-fidelidade").header("Authorization","Bearer "+staff)).andExpect(status().isUnauthorized());
        assertThrows(org.springframework.security.authentication.BadCredentialsException.class,()->sessions.rotate(refresh));
    }
    @Test void vinculoRevogadoBloqueiaJwtAntigo() throws Exception {
        var v=vinculos.findByUsuarioUsernameAndAtivoTrue(jwt.extractUsername(staff)).get(0);
        v.setAtivo(false);vinculos.saveAndFlush(v);
        mvc.perform(get("/api/admin/empresas/"+empresa.getId()+"/niveis-fidelidade").header("Authorization","Bearer "+staff)).andExpect(status().isForbidden());
    }
    @Test void papelAtualValeMaisQueRoleAdminDoJwtAntigo() throws Exception {
        var v=vinculos.findByUsuarioUsernameAndAtivoTrue(jwt.extractUsername(staff)).get(0);
        v.setPapel(PapelEmpresa.ATENDENTE);vinculos.saveAndFlush(v);
        mvc.perform(put("/api/admin/empresas/"+empresa.getId()+"/fidelidade/config").header("Authorization","Bearer "+staff).contentType(MediaType.APPLICATION_JSON).content("{\"ativo\":true,\"pontosPorPedido\":3,\"pontosPorValor\":0.1}" )).andExpect(status().isForbidden());
    }
    @Test void renovacaoELogoutRejeitamOrigemExterna() throws Exception {
        for(String rota:List.of("refresh","logout")) mvc.perform(post("/api/auth/"+rota).header("Origin","https://outro-site.invalid")).andExpect(status().isForbidden());
    }
    @Test void rejeitaWebhookSemAssinatura() throws Exception {mvc.perform(post("/api/webhooks/mercadopago").contentType(MediaType.APPLICATION_JSON).content("{\"data\":{\"id\":\"1\"}}")).andExpect(status().isUnauthorized());mvc.perform(post("/webhooks/whatsapp").contentType(MediaType.APPLICATION_JSON).content("{}")).andExpect(status().isUnauthorized());}
    @Test void exportaPdfValidoECsv() throws Exception {byte[] pdf=reports.pdf(empresa.getId(),java.time.LocalDate.now(),java.time.LocalDate.now());try(var doc=org.apache.pdfbox.Loader.loadPDF(pdf)){assertEquals(1,doc.getNumberOfPages());}assertTrue(new String(reports.csv(empresa.getId(),java.time.LocalDate.now(),java.time.LocalDate.now()),java.nio.charset.StandardCharsets.UTF_8).contains("Pedido;Data"));}
    @Test void csvNeutralizaFormula() {assertTrue(RelatorioService.cell("=SUM(A1)").startsWith("\"'="));}
    @Test void impedeAvancoSemPagamento() {var p=new Pedido();p.setTipoPagamento(TipoPagamento.PIX);p.setStatus(StatusPedido.AGUARDANDO_PAGAMENTO);p.setStatusPagamento(StatusPagamento.PENDENTE);assertThrows(IllegalArgumentException.class,()->status.avancarPara(p,StatusPedido.ENTREGUE));}
    static String codificado(Long id) {var s=new StringBuilder();for(char c:String.valueOf(id).toCharArray())s.append('%').append(Integer.toHexString(c).toUpperCase());return s.toString();}
    @Test void idDeEmpresaCodificadoNaUrlNaoEscapaDaVerificacao() throws Exception {
        for(String rota:List.of("/api/empresas/"+codificado(outra.getId())+"/mp/status","/api/admin/empresas/"+codificado(outra.getId())+"/niveis-fidelidade"))
            mvc.perform(get(java.net.URI.create(rota)).header("Authorization","Bearer "+staff)).andExpect(status().isForbidden());
        mvc.perform(post(java.net.URI.create("/api/empresas/"+codificado(outra.getId())+"/mp/disconnect")).header("Authorization","Bearer "+staff)).andExpect(status().isForbidden());
        mvc.perform(get(java.net.URI.create("/api/empresas/"+codificado(empresa.getId())+"/mp/status")).header("Authorization","Bearer "+staff)).andExpect(status().isOk());
    }
    @Test void idDeEmpresaEmFormatoAmbiguoERecusado() throws Exception {
        for(String id:List.of("0x"+Long.toHexString(outra.getId()),"%2B"+outra.getId(),"%23"+outra.getId()))
            mvc.perform(get(java.net.URI.create("/api/empresas/"+id+"/mp/status")).header("Authorization","Bearer "+staff)).andExpect(status().is4xxClientError()).andExpect(result->assertNotEquals(200,result.getResponse().getStatus()));
    }
    String produtoJson(String variacoes) {return "{\"nome\":\"Pizza\",\"precoBase\":30,\"estoque\":10,\"permiteObservacao\":true,\"maxObservacaoChars\":140,\"emOferta\":false,\"variacoes\":["+variacoes+"]}";}
    @Test void editarProdutoPreservaVariacaoJaVendida() throws Exception {
        var g=new Variacao();g.setNome("Grande");g.setPreco(new BigDecimal("40"));g.setEstoque(5);g.setProduto(produto);
        var pq=new Variacao();pq.setNome("Pequena");pq.setPreco(new BigDecimal("25"));pq.setEstoque(5);pq.setProduto(produto);
        produto.getVariacoes().addAll(List.of(g,pq));produto=produtos.saveAndFlush(produto);
        var vendida=produto.getVariacoes().stream().filter(v->"Grande".equals(v.getNome())).findFirst().orElseThrow();
        var outraVar=produto.getVariacoes().stream().filter(v->"Pequena".equals(v.getNome())).findFirst().orElseThrow();
        var item=new ItemPedido(produto,"Pizza Grande",1,new BigDecimal("40"),null);item.setVariacao(vendida);
        var p=new Pedido();p.setEmpresa(empresa);p.setStatus(StatusPedido.ENTREGUE);p.setTipoPagamento(TipoPagamento.PIX);p.setStatusPagamento(StatusPagamento.APROVADO);p.setTotal(new BigDecimal("40"));p.setItens(new ArrayList<>(List.of(item)));pedidos.saveAndFlush(p);
        String rota="/api/empresas/"+empresa.getId()+"/produtos/"+produto.getId();
        // Editar nome/estoque mantendo as duas variações: antes falhava com 409 (FK de item_pedido).
        mvc.perform(put(rota).header("Authorization","Bearer "+staff).contentType(MediaType.APPLICATION_JSON)
                .content(produtoJson("{\"id\":"+vendida.getId()+",\"nome\":\"Grande\",\"preco\":42,\"estoque\":9},{\"id\":"+outraVar.getId()+",\"nome\":\"Pequena\",\"preco\":25,\"estoque\":5}")))
            .andExpect(status().isOk());
        var atual=produtos.findById(produto.getId()).orElseThrow();
        assertEquals(2,atual.getVariacoes().size());
        var grande=atual.getVariacoes().stream().filter(v->v.getId().equals(vendida.getId())).findFirst().orElseThrow();
        assertEquals(0,new BigDecimal("42").compareTo(grande.getPreco()));assertEquals(9,grande.getEstoque());
        // Remover a variação nunca vendida funciona; remover a vendida é recusado com mensagem clara (400, não 409).
        mvc.perform(put(rota).header("Authorization","Bearer "+staff).contentType(MediaType.APPLICATION_JSON)
                .content(produtoJson("{\"id\":"+vendida.getId()+",\"nome\":\"Grande\",\"preco\":42,\"estoque\":9}")))
            .andExpect(status().isOk());
        mvc.perform(put(rota).header("Authorization","Bearer "+staff).contentType(MediaType.APPLICATION_JSON)
                .content(produtoJson("{\"nome\":\"Família\",\"preco\":60,\"estoque\":3}")))
            .andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("já foi vendida")));
    }
    @Test void editarProdutoComOpcionaisAtualizaNoLugar() throws Exception {
        for (String nomeGrupo : List.of("Coberturas","Extras")) {
            var grupo=new ProdutoOpcionalGrupo();grupo.setNome(nomeGrupo);grupo.setProduto(produto);
            var item=new ProdutoOpcionalItem();item.setNome(nomeGrupo+" 1");item.setPrecoExtra(new BigDecimal("2"));item.setAtivo(true);item.setGrupo(grupo);grupo.getItens().add(item);
            produto.getGruposOpcionais().add(grupo);
        }
        produto=produtos.saveAndFlush(produto);
        var cob=produto.getGruposOpcionais().stream().filter(g->"Coberturas".equals(g.getNome())).findFirst().orElseThrow();
        Long cobId=cob.getId(),itemId=cob.getItens().getFirst().getId();
        String grupos="[{\"id\":"+cobId+",\"nome\":\"Coberturas\",\"ativo\":true,\"tipoSelecao\":\"MULTIPLE\",\"maxSelecionaveis\":3,\"itens\":["
            +"{\"id\":"+itemId+",\"nome\":\"Chocolate\",\"precoExtra\":3,\"ativo\":true},{\"nome\":\"Morango\",\"precoExtra\":4,\"ativo\":true}]}]";
        mvc.perform(put("/api/empresas/"+empresa.getId()+"/produtos/"+produto.getId()).header("Authorization","Bearer "+staff).contentType(MediaType.APPLICATION_JSON)
                .content("{\"nome\":\"Pizza\",\"precoBase\":30,\"estoque\":10,\"permiteObservacao\":true,\"maxObservacaoChars\":140,\"emOferta\":false,\"variacoes\":[],\"gruposOpcionais\":"+grupos+"}"))
            .andExpect(status().isOk());
        var atual=produtos.findById(produto.getId()).orElseThrow();
        assertEquals(1,atual.getGruposOpcionais().size());
        var g=atual.getGruposOpcionais().getFirst();assertEquals(cobId,g.getId());assertEquals(2,g.getItens().size());
        var chocolate=g.getItens().stream().filter(i->i.getId().equals(itemId)).findFirst().orElseThrow();
        assertEquals("Chocolate",chocolate.getNome());assertEquals(0,new BigDecimal("3").compareTo(chocolate.getPrecoExtra()));
    }
    @Autowired EnderecoRepository enderecos;
    @Test void enderecoFicaSoNoPedidoSemAgendaNoCliente() throws Exception {
        String resposta = mvc.perform(post("/api/restaurantes/"+empresa.getSlug()+"/pedidos").header("Authorization","Bearer "+client).contentType(MediaType.APPLICATION_JSON).content(payload(1,0)))
            .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        long id = ((Number) com.jayway.jsonpath.JsonPath.read(resposta, "$.id")).longValue();
        var pedido = pedidos.findById(id).orElseThrow();
        assertEquals("Rua Teste", pedido.getEnderecoEntrega().getLogradouro());
        assertNull(pedido.getEnderecoEntrega().getPerfil(), "o endereço é só do pedido");
        assertEquals(-3.7, pedido.getEnderecoEntrega().getLatitude(), "coordenadas calculadas no servidor");
        assertTrue(enderecos.findByPerfilClienteId(cliente.getId()).stream().noneMatch(e -> "Rua Teste".equals(e.getLogradouro())), "nada vai para uma agenda");
    }
}
