package com.ecommerce.digitaltricks;

import com.ecommerce.digitaltricks.admin.model.*;
import com.ecommerce.digitaltricks.admin.enums.*;
import com.ecommerce.digitaltricks.admin.repository.*;
import com.ecommerce.digitaltricks.order.enums.*;
import com.ecommerce.digitaltricks.order.model.*;
import com.ecommerce.digitaltricks.order.repository.*;
import com.ecommerce.digitaltricks.order.service.*;
import com.ecommerce.digitaltricks.product.model.*;
import com.ecommerce.digitaltricks.product.repository.*;
import com.ecommerce.digitaltricks.shared.security.JwtUtil;
import com.fasterxml.jackson.databind.ObjectMapper;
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
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.mockito.Mockito.*;

@SpringBootTest(properties="mp.webhook-secret=stage01-secret") @AutoConfigureMockMvc @Transactional
class Etapa01PedidosTest {
    @Autowired MockMvc mvc; @Autowired ObjectMapper json;
    @Autowired EmpresaRepository empresas; @Autowired UsuarioRepository usuarios; @Autowired UsuarioEmpresaRepository vinculos;
    @Autowired PedidoRepository pedidos; @Autowired PedidoStatusLogRepository logs; @Autowired ProdutoRepository produtos;
    @Autowired JwtUtil jwt;
    @MockitoBean JavaMailSender mail; @MockitoBean MercadoPagoService mp;
    Empresa empresa, outra; Produto produto; String dono, atendente, externo; Long courier;
    @BeforeEach void setup() {
        empresa=empresa();outra=empresa();dono=user(empresa,PapelEmpresa.DONO);atendente=user(empresa,PapelEmpresa.ATENDENTE);externo=user(outra,PapelEmpresa.DONO);
        String c=user(empresa,PapelEmpresa.ENTREGADOR);courier=((Number)jwt.extractAllClaims(c).get("id")).longValue();
        produto=new Produto();produto.setNome("Produto real do teste");produto.setSlug("produto");produto.setEmpresa(empresa);produto.setPrecoBase(new BigDecimal("12.50"));produtos.saveAndFlush(produto);
    }
    Empresa empresa() {var e=new Empresa();String key=UUID.randomUUID().toString();e.setNomeFantasia(key);e.setCnpj(key);e.setSlug(key);return empresas.saveAndFlush(e);}
    String user(Empresa e,PapelEmpresa papel) {var u=new Usuario();String key=UUID.randomUUID().toString();u.setUsername(key);u.setNome("Equipe teste");u.setEmail(key+"@test.local");u.setPassword("unused");u.setStatus(StatusUsuario.ATIVO);u.setRoles(Set.of("ROLE_ADMIN"));usuarios.save(u);var v=new UsuarioEmpresa();v.setEmpresa(e);v.setUsuario(u);v.setAtivo(true);v.setPapel(papel);vinculos.saveAndFlush(v);return jwt.generateToken(u.getId(),key,u.getRoles(),e.getId());}
    Pedido order(TipoEntrega tipo,StatusPedido etapa) {
        var p=new Pedido();p.setEmpresa(empresa);p.setNomeCompleto("Cliente teste");p.setTipoEntrega(tipo);p.setTipoPagamento(TipoPagamento.PAY_ON_DELIVERY);p.setStatusPagamento(StatusPagamento.PENDENTE);p.setStatus(etapa);
        p.setTotal(new BigDecimal("25"));p.setSubtotal(new BigDecimal("25"));p.setItens(new ArrayList<>(List.of(new ItemPedido(produto,produto.getNome(),2,new BigDecimal("12.50"),null))));return pedidos.saveAndFlush(p);
    }
    org.springframework.test.web.servlet.ResultActions move(Pedido p,String token,StatusPedido next,StatusPedido expected,String motivo) throws Exception {
        Map<String,Object> body=new HashMap<>();body.put("novoStatus",next);body.put("statusEsperado",expected);body.put("motivo",motivo);
        return mvc.perform(patch("/api/pedidos/admin/"+p.getId()+"/status").header("Authorization","Bearer "+token).contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsBytes(body)));
    }
    @Test void deliveryPercorreEtapasEAuditaAutorSemAlterarPagamento() throws Exception {
        var p=order(TipoEntrega.DELIVERY,StatusPedido.RECEBIDO);
        move(p,dono,StatusPedido.EM_PREPARO,StatusPedido.RECEBIDO,null).andExpect(status().isOk());
        move(p,dono,StatusPedido.PRONTO,StatusPedido.EM_PREPARO,null).andExpect(status().isOk());
        mvc.perform(put("/api/pedidos/admin/"+p.getId()+"/entregador").header("Authorization","Bearer "+dono).contentType(MediaType.APPLICATION_JSON).content("{\"entregadorId\":"+courier+"}")).andExpect(status().isOk());
        move(p,dono,StatusPedido.SAIU_PARA_ENTREGA,StatusPedido.PRONTO,null).andExpect(status().isOk());
        move(p,dono,StatusPedido.ENTREGUE,StatusPedido.SAIU_PARA_ENTREGA,null).andExpect(status().isOk());
        assertEquals(StatusPagamento.PENDENTE,p.getStatusPagamento());
        var history=logs.findByPedidoIdOrderByDataAsc(p.getId());assertEquals(5,history.size());assertTrue(history.stream().allMatch(l->l.getResponsavel().equals(jwt.extractUsername(dono))&&l.getData()!=null));
    }
    @Test void retiradaNaoPassaPelaRota() throws Exception {
        var p=order(TipoEntrega.RETIRADA,StatusPedido.PRONTO);
        move(p,dono,StatusPedido.SAIU_PARA_ENTREGA,null,null).andExpect(status().isBadRequest());
        move(p,dono,StatusPedido.RETIRADO,null,null).andExpect(status().isOk());
        move(p,dono,StatusPedido.EM_PREPARO,null,null).andExpect(status().isBadRequest());
    }
    @Test void retiradaLegadaContinuaCompativel() throws Exception {var p=order(TipoEntrega.RETIRADA,StatusPedido.AGUARDANDO_RETIRADA);move(p,dono,StatusPedido.RETIRADO,null,null).andExpect(status().isOk());}
    @Test void presencialNaoPassaPelaRota() throws Exception {var p=order(TipoEntrega.MESA,StatusPedido.PRONTO);move(p,dono,StatusPedido.SAIU_PARA_ENTREGA,null,null).andExpect(status().isBadRequest());move(p,dono,StatusPedido.ENTREGUE,null,null).andExpect(status().isOk());}
    @Test void impedeSaltosEEntregaSemEntregador() throws Exception {
        var p=order(TipoEntrega.DELIVERY,StatusPedido.RECEBIDO);move(p,dono,StatusPedido.PRONTO,null,null).andExpect(status().isBadRequest());
        p.setStatus(StatusPedido.PRONTO);pedidos.saveAndFlush(p);move(p,dono,StatusPedido.ENTREGUE,null,null).andExpect(status().isBadRequest());move(p,dono,StatusPedido.SAIU_PARA_ENTREGA,null,null).andExpect(status().isBadRequest());
    }
    @Test void cancelamentoExigeMotivoEMantemPagamento() throws Exception {
        var p=order(TipoEntrega.DELIVERY,StatusPedido.PRONTO);p.setStatusPagamento(StatusPagamento.APROVADO);pedidos.saveAndFlush(p);
        move(p,dono,StatusPedido.CANCELADO,null," ").andExpect(status().isBadRequest());
        move(p,dono,StatusPedido.CANCELADO,null,"Cliente desistiu").andExpect(status().isOk());
        assertEquals(StatusPagamento.APROVADO,p.getStatusPagamento());assertEquals("Cliente desistiu",logs.findByPedidoIdOrderByDataAsc(p.getId()).getFirst().getMotivo());
    }
    @Test void statusDesatualizadoRetornaConflito() throws Exception {var p=order(TipoEntrega.RETIRADA,StatusPedido.EM_PREPARO);move(p,dono,StatusPedido.PRONTO,StatusPedido.RECEBIDO,null).andExpect(status().isConflict());assertEquals(StatusPedido.EM_PREPARO,p.getStatus());}
    @Test void repetirMesmaTransicaoNaoDuplicaHistorico() throws Exception {var p=order(TipoEntrega.RETIRADA,StatusPedido.RECEBIDO);move(p,dono,StatusPedido.EM_PREPARO,null,null).andExpect(status().isOk());move(p,dono,StatusPedido.EM_PREPARO,null,null).andExpect(status().isOk());assertEquals(1,logs.findByPedidoIdOrderByDataAsc(p.getId()).size());}
    @Test void outroRestauranteNaoConsultaNemAlteraPedido() throws Exception {
        var p=order(TipoEntrega.DELIVERY,StatusPedido.RECEBIDO);
        mvc.perform(get("/api/pedidos/admin/"+p.getId()+"/detalhes").header("Authorization","Bearer "+externo)).andExpect(status().isForbidden());
        move(p,externo,StatusPedido.EM_PREPARO,null,null).andExpect(status().isForbidden());
    }
    @Test void naoAtribuiEntregadorDeOutraEmpresa() throws Exception {
        var p=order(TipoEntrega.DELIVERY,StatusPedido.PRONTO);String c=user(outra,PapelEmpresa.ENTREGADOR);long id=((Number)jwt.extractAllClaims(c).get("id")).longValue();
        mvc.perform(put("/api/pedidos/admin/"+p.getId()+"/entregador").header("Authorization","Bearer "+dono).contentType(MediaType.APPLICATION_JSON).content("{\"entregadorId\":"+id+"}")).andExpect(status().isBadRequest());
    }
    @Test void atribuicaoRepetidaNaoDuplicaHistoricoERegistraNome() throws Exception {
        var p=order(TipoEntrega.DELIVERY,StatusPedido.PRONTO);
        mvc.perform(put("/api/pedidos/admin/"+p.getId()+"/entregador").header("Authorization","Bearer "+dono).contentType(MediaType.APPLICATION_JSON).content("{\"entregadorId\":null}")).andExpect(status().isOk());
        assertTrue(logs.findByPedidoIdOrderByDataAsc(p.getId()).isEmpty());
        for(int i=0;i<2;i++) mvc.perform(put("/api/pedidos/admin/"+p.getId()+"/entregador").header("Authorization","Bearer "+dono).contentType(MediaType.APPLICATION_JSON).content("{\"entregadorId\":"+courier+"}")).andExpect(status().isOk());
        var history=logs.findByPedidoIdOrderByDataAsc(p.getId());assertEquals(1,history.size());assertEquals("Entregador atribuído: Equipe teste",history.getFirst().getMotivo());
        mvc.perform(get("/api/pedidos/admin/gestao").header("Authorization","Bearer "+dono)).andExpect(jsonPath("$.pedidos[0].entregadorNome").value("Equipe teste"));
    }
    org.springframework.test.web.servlet.ResultActions iniciarEntrega(Pedido p,String token,Long entregador,StatusPedido esperado) throws Exception {
        Map<String,Object> body=new HashMap<>();body.put("entregadorId",entregador);body.put("statusEsperado",esperado);
        return mvc.perform(post("/api/pedidos/admin/"+p.getId()+"/iniciar-entrega").header("Authorization","Bearer "+token).contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsBytes(body)));
    }
    @Test void iniciarEntregaAtribuiEAvancaJuntosSemAlterarPagamento() throws Exception {
        var p=order(TipoEntrega.DELIVERY,StatusPedido.PRONTO);
        iniciarEntrega(p,atendente,courier,StatusPedido.PRONTO).andExpect(status().isOk()).andExpect(jsonPath("$.novoStatus").value("SAIU_PARA_ENTREGA"));
        assertEquals(courier,p.getEntregadorUsuarioId());assertEquals(StatusPedido.SAIU_PARA_ENTREGA,p.getStatus());assertEquals(StatusPagamento.PENDENTE,p.getStatusPagamento());
        var history=logs.findByPedidoIdOrderByDataAsc(p.getId());assertEquals(2,history.size());assertTrue(history.stream().allMatch(log->jwt.extractUsername(atendente).equals(log.getResponsavel())));
        iniciarEntrega(p,atendente,courier,StatusPedido.PRONTO).andExpect(status().isConflict());assertEquals(2,logs.findByPedidoIdOrderByDataAsc(p.getId()).size());
    }
    @Test void iniciarEntregaMantemEntregadorExistenteSemDuplicarAtribuicao() throws Exception {
        var p=order(TipoEntrega.DELIVERY,StatusPedido.PRONTO);p.setEntregadorUsuarioId(courier);pedidos.saveAndFlush(p);
        iniciarEntrega(p,dono,courier,StatusPedido.PRONTO).andExpect(status().isOk());
        assertEquals(courier,p.getEntregadorUsuarioId());assertEquals(1,logs.findByPedidoIdOrderByDataAsc(p.getId()).size());
    }
    @Test void iniciarEntregaRejeitaEntregadorAusenteExternoOuInativoSemAlterarPedido() throws Exception {
        var p=order(TipoEntrega.DELIVERY,StatusPedido.PRONTO);
        String token=user(outra,PapelEmpresa.ENTREGADOR);Long outroCourier=((Number)jwt.extractAllClaims(token).get("id")).longValue();
        iniciarEntrega(p,dono,null,StatusPedido.PRONTO).andExpect(status().isBadRequest());
        iniciarEntrega(p,dono,outroCourier,StatusPedido.PRONTO).andExpect(status().isBadRequest());
        var u=usuarios.findById(courier).orElseThrow();u.setStatus(StatusUsuario.INATIVO);usuarios.flush();
        iniciarEntrega(p,dono,courier,StatusPedido.PRONTO).andExpect(status().isBadRequest());
        assertNull(p.getEntregadorUsuarioId());assertEquals(StatusPedido.PRONTO,p.getStatus());assertTrue(logs.findByPedidoIdOrderByDataAsc(p.getId()).isEmpty());
    }
    @Test void iniciarEntregaRejeitaOutraEmpresaEtapaDesatualizadaERetirada() throws Exception {
        var p=order(TipoEntrega.DELIVERY,StatusPedido.EM_PREPARO);
        iniciarEntrega(p,externo,courier,StatusPedido.EM_PREPARO).andExpect(status().isForbidden());
        iniciarEntrega(p,dono,courier,StatusPedido.PRONTO).andExpect(status().isConflict());
        iniciarEntrega(p,dono,courier,StatusPedido.EM_PREPARO).andExpect(status().isBadRequest());
        var retirada=order(TipoEntrega.RETIRADA,StatusPedido.PRONTO);
        iniciarEntrega(retirada,dono,courier,StatusPedido.PRONTO).andExpect(status().isBadRequest());
        assertNull(p.getEntregadorUsuarioId());assertNull(retirada.getEntregadorUsuarioId());assertTrue(logs.findByPedidoIdOrderByDataAsc(p.getId()).isEmpty());
    }
    @Test void filaSemValoresEHistoricoSoFinais() throws Exception {
        order(TipoEntrega.RETIRADA,StatusPedido.RECEBIDO);order(TipoEntrega.RETIRADA,StatusPedido.RETIRADO);order(TipoEntrega.DELIVERY,StatusPedido.CANCELADO);
        mvc.perform(get("/api/pedidos/admin/gestao").header("Authorization","Bearer "+dono)).andExpect(status().isOk()).andExpect(jsonPath("$.pedidos.length()").value(1)).andExpect(jsonPath("$.pedidos[0].total").doesNotExist()).andExpect(jsonPath("$.pedidos[0].itens[0].precoUnitario").doesNotExist());
        mvc.perform(get("/api/pedidos/admin/historico").header("Authorization","Bearer "+dono)).andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(2));
    }
    @Test void historicoFiltraAntesDePaginarSemVazarOutraEmpresaOuValores() throws Exception {
        for(int i=0;i<3;i++) { var p=order(TipoEntrega.DELIVERY,StatusPedido.ENTREGUE);p.setNomeCompleto("Ana da Silva");pedidos.saveAndFlush(p); }
        order(TipoEntrega.DELIVERY,StatusPedido.RECEBIDO).setNomeCompleto("Ana da Silva");
        var outro=order(TipoEntrega.DELIVERY,StatusPedido.ENTREGUE);outro.setEmpresa(outra);outro.setNomeCompleto("Ana da Silva");pedidos.saveAndFlush(outro);
        mvc.perform(get("/api/pedidos/admin/historico").header("Authorization","Bearer "+atendente).param("busca","  ANA  ").param("size","2").param("page","1"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(3)).andExpect(jsonPath("$.totalPages").value(2))
            .andExpect(jsonPath("$.content.length()").value(1)).andExpect(jsonPath("$.content[0].total").doesNotExist()).andExpect(jsonPath("$.content[0].itens[0].precoUnitario").doesNotExist());
    }
    @Test void historicoBuscaNumeroTelefoneELiterais() throws Exception {
        var p=order(TipoEntrega.DELIVERY,StatusPedido.ENTREGUE);p.setNomeCompleto("Cliente 100%_especial");p.setTelefone("(85) 99988-7766");pedidos.saveAndFlush(p);
        order(TipoEntrega.DELIVERY,StatusPedido.ENTREGUE);
        for(String termo:List.of("#"+p.getId(),"(85) 99988-7766","100%_"))
            mvc.perform(get("/api/pedidos/admin/historico").header("Authorization","Bearer "+dono).param("busca",termo)).andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(1)).andExpect(jsonPath("$.content[0].id").value(p.getId()));
    }
    @Test void historicoFiltraPeriodoInclusivoEStatusComOrdemEstavel() throws Exception {
        var primeiro=order(TipoEntrega.DELIVERY,StatusPedido.ENTREGUE);primeiro.setData(java.time.LocalDateTime.of(2026,12,1,0,0));
        var ultimo=order(TipoEntrega.DELIVERY,StatusPedido.ENTREGUE);ultimo.setData(java.time.LocalDateTime.of(2026,12,2,23,59,59));
        var fora=order(TipoEntrega.DELIVERY,StatusPedido.ENTREGUE);fora.setData(java.time.LocalDateTime.of(2026,12,3,0,0));
        var cancelado=order(TipoEntrega.DELIVERY,StatusPedido.CANCELADO);cancelado.setData(java.time.LocalDateTime.of(2026,12,2,12,0));pedidos.flush();
        mvc.perform(get("/api/pedidos/admin/historico").header("Authorization","Bearer "+dono).param("inicio","2026-12-01").param("fim","2026-12-02").param("status","ENTREGUE"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(2)).andExpect(jsonPath("$.content[0].id").value(ultimo.getId())).andExpect(jsonPath("$.content[1].id").value(primeiro.getId()));
    }
    @Test void historicoDistingueMesaQrPresencialERetirada() throws Exception {
        order(TipoEntrega.MESA,StatusPedido.ENTREGUE);
        var qr=order(TipoEntrega.RETIRADA,StatusPedido.RETIRADO);qr.setNumeroMesa(4);pedidos.saveAndFlush(qr);
        var retirada=order(TipoEntrega.RETIRADA,StatusPedido.RETIRADO);order(TipoEntrega.DELIVERY,StatusPedido.ENTREGUE);
        mvc.perform(get("/api/pedidos/admin/historico").header("Authorization","Bearer "+dono).param("modalidade","MESA")).andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(2));
        mvc.perform(get("/api/pedidos/admin/historico").header("Authorization","Bearer "+dono).param("modalidade","RETIRADA")).andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(1)).andExpect(jsonPath("$.content[0].id").value(retirada.getId()));
    }
    @Test void historicoRejeitaFiltrosInvalidos() throws Exception {
        mvc.perform(get("/api/pedidos/admin/historico").header("Authorization","Bearer "+dono).param("inicio","2026-12-03").param("fim","2026-12-01")).andExpect(status().isBadRequest());
        mvc.perform(get("/api/pedidos/admin/historico").header("Authorization","Bearer "+dono).param("status","EM_PREPARO")).andExpect(status().isBadRequest());
        mvc.perform(get("/api/pedidos/admin/historico").header("Authorization","Bearer "+dono).param("busca","a".repeat(101))).andExpect(status().isBadRequest());
    }
    @Test void filaAtivaNaoTruncaEmCinquentaPedidos() throws Exception {for(int i=0;i<55;i++)order(TipoEntrega.RETIRADA,StatusPedido.RECEBIDO);mvc.perform(get("/api/pedidos/admin/gestao").header("Authorization","Bearer "+dono)).andExpect(jsonPath("$.pedidos.length()").value(55));}
    @Test void atendenteOperaMasNaoVeValoresNemRegistraCaixa() throws Exception {
        var p=order(TipoEntrega.MESA,StatusPedido.RECEBIDO);
        mvc.perform(get("/api/pedidos/admin/"+p.getId()+"/detalhes").header("Authorization","Bearer "+atendente)).andExpect(status().isOk()).andExpect(jsonPath("$.total").doesNotExist()).andExpect(jsonPath("$.itens[0].totalItem").doesNotExist());
        mvc.perform(get("/api/pedidos/admin").header("Authorization","Bearer "+atendente)).andExpect(jsonPath("$.content[0].total").doesNotExist());
        mvc.perform(post("/api/pedidos/admin/"+p.getId()+"/recebimento").header("Authorization","Bearer "+atendente)).andExpect(status().isForbidden());
        move(p,atendente,StatusPedido.EM_PREPARO,null,null).andExpect(status().isOk());
    }
    @Test void donoVeFinanceiroSomenteNosDetalhesERegistraRecebimentoUmaVez() throws Exception {
        var p=order(TipoEntrega.MESA,StatusPedido.EM_PREPARO);
        mvc.perform(get("/api/pedidos/admin/"+p.getId()+"/detalhes").header("Authorization","Bearer "+dono)).andExpect(jsonPath("$.total").value(25));
        for(int i=0;i<2;i++)mvc.perform(post("/api/pedidos/admin/"+p.getId()+"/recebimento").header("Authorization","Bearer "+dono)).andExpect(status().isOk());
        assertEquals(StatusPagamento.APROVADO,p.getStatusPagamento());assertEquals(StatusPedido.EM_PREPARO,p.getStatus());assertEquals(1,logs.findByPedidoIdOrderByDataAsc(p.getId()).size());
    }
    String presencial(boolean paid,boolean direct,String key) throws Exception {return json.writeValueAsString(Map.of("chave",key,"itens",List.of(Map.of("produtoId",produto.getId(),"quantidade",2,"precoUnitario",0.01)),"metodo","CASH","pagamentoRecebido",paid,"finalizarDireto",direct));}
    @Test void presencialCalculaNoServidorEntraEmPreparoEPreservaRepeticao() throws Exception {
        String body=presencial(false,false,UUID.randomUUID().toString());
        var r=mvc.perform(post("/api/pedidos/admin/presencial").header("Authorization","Bearer "+dono).contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("EM_PREPARO")).andExpect(jsonPath("$.total").value(25)).andReturn();
        long id=json.readTree(r.getResponse().getContentAsString()).get("id").asLong();
        mvc.perform(post("/api/pedidos/admin/presencial").header("Authorization","Bearer "+dono).contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(jsonPath("$.id").value(id));
        assertEquals(1,pedidos.findByEmpresaId(empresa.getId()).size());assertEquals(1,logs.findByPedidoIdOrderByDataAsc(id).size());
    }
    @Test void vendaDiretaExigeSemPreparoEPagamento() throws Exception {
        mvc.perform(post("/api/pedidos/admin/presencial").header("Authorization","Bearer "+dono).contentType(MediaType.APPLICATION_JSON).content(presencial(true,true,UUID.randomUUID().toString()))).andExpect(status().isBadRequest());
        produto.setNecessitaPreparo(false);produtos.saveAndFlush(produto);
        mvc.perform(post("/api/pedidos/admin/presencial").header("Authorization","Bearer "+dono).contentType(MediaType.APPLICATION_JSON).content(presencial(false,true,UUID.randomUUID().toString()))).andExpect(status().isBadRequest());
        mvc.perform(post("/api/pedidos/admin/presencial").header("Authorization","Bearer "+dono).contentType(MediaType.APPLICATION_JSON).content(presencial(true,true,UUID.randomUUID().toString()))).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("ENTREGUE")).andExpect(jsonPath("$.statusPagamento").value("APROVADO")).andExpect(jsonPath("$.itens[0].necessitaPreparo").value(false));
    }
    @Test void configuracaoPreparoIsoladaENaoAlteraSnapshot() throws Exception {
        var p=order(TipoEntrega.MESA,StatusPedido.EM_PREPARO);
        mvc.perform(patch("/api/pedidos/admin/catalogo-presencial/"+produto.getId()+"/preparo").header("Authorization","Bearer "+externo).contentType(MediaType.APPLICATION_JSON).content("{\"necessitaPreparo\":false}")).andExpect(status().isNotFound());
        mvc.perform(patch("/api/pedidos/admin/catalogo-presencial/"+produto.getId()+"/preparo").header("Authorization","Bearer "+dono).contentType(MediaType.APPLICATION_JSON).content("{\"necessitaPreparo\":false}")).andExpect(status().isOk());
        assertTrue(p.getItens().getFirst().isNecessitaPreparo());assertFalse(produto.isNecessitaPreparo());
    }
    @Test void pedidoPresencialRejeitaProdutoDeOutraEmpresa() throws Exception {
        mvc.perform(post("/api/pedidos/admin/presencial").header("Authorization","Bearer "+externo).contentType(MediaType.APPLICATION_JSON).content(presencial(false,false,UUID.randomUUID().toString()))).andExpect(status().isBadRequest());
    }
    @Test void webhookMudaPagamentoSemAvancarOuCancelarOperacao() throws Exception {
        var p=order(TipoEntrega.DELIVERY,StatusPedido.EM_PREPARO);p.setMpPaymentId("123");pedidos.saveAndFlush(p);
        when(mp.consultarPagamento(any(),eq("123"))).thenReturn(Map.of("external_reference",p.getId().toString(),"transaction_amount",25,"status","refunded"));
        String ts=String.valueOf(System.currentTimeMillis());String request="teste-etapa01";
        var mac=javax.crypto.Mac.getInstance("HmacSHA256");mac.init(new javax.crypto.spec.SecretKeySpec("stage01-secret".getBytes(java.nio.charset.StandardCharsets.UTF_8),"HmacSHA256"));
        String signature=HexFormat.of().formatHex(mac.doFinal(("id:123;request-id:"+request+";ts:"+ts+";").getBytes(java.nio.charset.StandardCharsets.UTF_8)));
        mvc.perform(post("/api/webhooks/mercadopago").param("data.id","123").header("x-request-id",request).header("x-signature","ts="+ts+",v1="+signature).contentType(MediaType.APPLICATION_JSON).content("{}")).andExpect(status().isOk());
        assertEquals(StatusPedido.EM_PREPARO,p.getStatus());assertEquals(StatusPagamento.REEMBOLSADO,p.getStatusPagamento());
    }
    @Test @Transactional(propagation=org.springframework.transaction.annotation.Propagation.NOT_SUPPORTED)
    void doisOperadoresNaoAvancamPedidoDuasVezes() throws Exception {
        var p=order(TipoEntrega.RETIRADA,StatusPedido.RECEBIDO);
        var gate=new java.util.concurrent.CountDownLatch(1);
        try(var executor=java.util.concurrent.Executors.newFixedThreadPool(2)) {
            java.util.concurrent.Callable<Integer> action=()->{gate.await();return move(p,dono,StatusPedido.EM_PREPARO,StatusPedido.RECEBIDO,null).andReturn().getResponse().getStatus();};
            var first=executor.submit(action);var second=executor.submit(action);gate.countDown();
            var results=new ArrayList<>(List.of(first.get(15,java.util.concurrent.TimeUnit.SECONDS),second.get(15,java.util.concurrent.TimeUnit.SECONDS)));Collections.sort(results);
            assertEquals(List.of(200,409),results);
            assertEquals(1,logs.findByPedidoIdOrderByDataAsc(p.getId()).size());
        }
    }
}
