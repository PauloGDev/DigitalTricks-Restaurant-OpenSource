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
import com.fasterxml.jackson.databind.*;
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
import java.time.LocalDateTime;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties="mp.webhook-secret=stage01-secret") @AutoConfigureMockMvc @Transactional
class Etapa02CozinhaTest {
    @Autowired MockMvc mvc; @Autowired ObjectMapper json;
    @Autowired EmpresaRepository empresas; @Autowired UsuarioRepository usuarios; @Autowired UsuarioEmpresaRepository vinculos;
    @Autowired PedidoRepository pedidos; @Autowired PedidoStatusLogRepository logs; @Autowired ProdutoRepository produtos;
    @Autowired JwtUtil jwt;
    @MockitoBean JavaMailSender mail; @MockitoBean MercadoPagoService mp;
    Empresa empresa, outra; Produto produto; String dono, atendente, externo, entregador;

    @BeforeEach void setup() {
        empresa=empresa(); outra=empresa(); dono=user(empresa,PapelEmpresa.DONO);
        atendente=user(empresa,PapelEmpresa.ATENDENTE); externo=user(outra,PapelEmpresa.DONO); entregador=user(empresa,PapelEmpresa.ENTREGADOR);
        produto=new Produto(); produto.setNome("Hambúrguer"); produto.setSlug("hamburguer"); produto.setEmpresa(empresa);
        produto.setPrecoBase(new BigDecimal("12.50")); produtos.saveAndFlush(produto);
    }
    Empresa empresa() { var e=new Empresa(); String key=UUID.randomUUID().toString(); e.setNomeFantasia(key);e.setCnpj(key);e.setSlug(key);return empresas.saveAndFlush(e); }
    String user(Empresa e,PapelEmpresa papel) {
        var u=new Usuario();String key=UUID.randomUUID().toString();u.setUsername(key);u.setNome("Equipe cozinha");u.setEmail(key+"@test.local");u.setPassword("unused");u.setStatus(StatusUsuario.ATIVO);u.setRoles(Set.of("ROLE_ADMIN"));usuarios.save(u);
        var v=new UsuarioEmpresa();v.setEmpresa(e);v.setUsuario(u);v.setAtivo(true);v.setPapel(papel);vinculos.saveAndFlush(v);return jwt.generateToken(u.getId(),key,u.getRoles(),e.getId());
    }
    Pedido pedido(StatusPedido status) {
        var p=new Pedido();p.setEmpresa(empresa);p.setNomeCompleto("Cliente confidencial");p.setTelefone("85999990000");p.setCpf("12345678909");p.setEmail("privado@test.local");
        p.setTipoEntrega(TipoEntrega.DELIVERY);p.setTipoPagamento(TipoPagamento.PAY_ON_DELIVERY);p.setStatusPagamento(StatusPagamento.PENDENTE);p.setStatus(status);
        p.setTotal(new BigDecimal("25"));p.setSubtotal(new BigDecimal("25"));p.setItens(new ArrayList<>(List.of(new ItemPedido(produto,produto.getNome(),2,new BigDecimal("12.50"),null))));return pedidos.saveAndFlush(p);
    }
    JsonNode fila(String token) throws Exception {
        return json.readTree(mvc.perform(get("/api/pedidos/admin/cozinha").header("Authorization","Bearer "+token)).andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray()).get("pedidos");
    }
    org.springframework.test.web.servlet.ResultActions pronto(Pedido p,String token) throws Exception {
        return mvc.perform(post("/api/pedidos/admin/cozinha/"+p.getId()+"/pronto").header("Authorization","Bearer "+token));
    }
    void log(Pedido p, LocalDateTime data, StatusPedido anterior) {
        var l=new PedidoStatusLog(p,StatusPedido.EM_PREPARO,data);l.setStatusAnterior(anterior);logs.saveAndFlush(l);
    }
    @Test void somenteAceitosComPreparoSemItensProntosOuOutrosRestaurantes() throws Exception {
        for(var s:StatusPedido.values()) if(s!=StatusPedido.EM_PREPARO) pedido(s);
        var misto=pedido(StatusPedido.EM_PREPARO);var agua=new ItemPedido(produto,"Água sem preparo",1,BigDecimal.ONE,null);agua.setNecessitaPreparo(false);misto.getItens().add(agua);
        var direto=pedido(StatusPedido.EM_PREPARO);direto.getItens().getFirst().setNecessitaPreparo(false);
        var estrangeiro=pedido(StatusPedido.EM_PREPARO);estrangeiro.setEmpresa(outra);pedidos.flush();
        var fila=fila(atendente);assertEquals(1,fila.size());assertEquals(misto.getId(),fila.get(0).get("id").asLong());assertEquals(1,fila.get(0).get("itens").size());
        produto.setNecessitaPreparo(false);produtos.flush();assertEquals(1,fila(atendente).size(),"Snapshot do pedido deve ser preservado");
    }
    @Test void respostaDaCozinhaTemApenasCamposOperacionaisMesmoParaDono() throws Exception {
        var p=pedido(StatusPedido.EM_PREPARO);p.setObservacao("Embalar separado");p.getItens().getFirst().setObservacao("Bem passado");
        for(String token:List.of(dono,atendente)) {
            var row=fila(token).get(0); Set<String> fields=new HashSet<>();row.fieldNames().forEachRemaining(fields::add);
            assertEquals(Set.of("id","entradaEm","esperaSegundos","numeroMesa","observacao","itens"),fields);
            var item=row.get("itens").get(0);fields.clear();item.fieldNames().forEachRemaining(fields::add);
            assertEquals(Set.of("id","nomeProduto","quantidade","observacao","opcionais"),fields);
            assertEquals("Embalar separado",row.get("observacao").asText());assertEquals("Bem passado",item.get("observacao").asText());
            assertFalse(row.toString().contains("Cliente confidencial"));assertFalse(row.toString().contains("85999990000"));
        }
    }
    @Test void fifoUsaAceiteEIgnoraEventosSemMudancaDeStatus() throws Exception {
        var a=pedido(StatusPedido.EM_PREPARO);a.setData(LocalDateTime.now().minusHours(3));
        var b=pedido(StatusPedido.EM_PREPARO);b.setData(LocalDateTime.now().minusHours(1));
        var agora=LocalDateTime.now();log(a,agora.minusMinutes(5),StatusPedido.RECEBIDO);log(b,agora.minusMinutes(12),StatusPedido.RECEBIDO);
        log(b,agora.minusMinutes(1),StatusPedido.EM_PREPARO); // recebimento ou atribuição não reinicia o tempo
        var fila=fila(dono);assertEquals(b.getId(),fila.get(0).get("id").asLong());assertEquals(a.getId(),fila.get(1).get("id").asLong());
        long espera=fila.get(0).get("esperaSegundos").asLong();assertTrue(espera>=720 && espera<730);
    }
    @Test void registroLegadoSemHistoricoUsaDataOriginalENaoCortaFilaEmCinquenta() throws Exception {
        for(int n=0;n<55;n++) {var p=pedido(StatusPedido.EM_PREPARO);p.setData(LocalDateTime.now().minusMinutes(55-n));}
        var fila=fila(dono);assertEquals(55,fila.size());assertTrue(fila.get(0).get("esperaSegundos").asLong()>=3300);
    }
    @Test void concluirAtualizaGestaoAuditaAutorEPreservaPagamento() throws Exception {
        var p=pedido(StatusPedido.EM_PREPARO);pronto(p,atendente).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("PRONTO"));
        assertTrue(fila(dono).isEmpty());assertEquals(StatusPagamento.PENDENTE,p.getStatusPagamento());
        var history=logs.findByPedidoIdOrderByDataAsc(p.getId());assertEquals(1,history.size());assertEquals(jwt.extractUsername(atendente),history.getFirst().getResponsavel());assertEquals(StatusPedido.EM_PREPARO,history.getFirst().getStatusAnterior());
        mvc.perform(get("/api/pedidos/admin/gestao").header("Authorization","Bearer "+dono)).andExpect(jsonPath("$.pedidos[0].status").value("PRONTO"));
        pronto(p,atendente).andExpect(status().isConflict());assertEquals(1,logs.findByPedidoIdOrderByDataAsc(p.getId()).size());
    }
    @Test void rejeitaCanceladoNaoAceitoSemPreparoEOutroRestaurante() throws Exception {
        pronto(pedido(StatusPedido.CANCELADO),dono).andExpect(status().isConflict());
        pronto(pedido(StatusPedido.RECEBIDO),dono).andExpect(status().isConflict());
        var p=pedido(StatusPedido.EM_PREPARO);pronto(p,externo).andExpect(status().isForbidden());
        p.getItens().getFirst().setNecessitaPreparo(false);pronto(p,dono).andExpect(status().isBadRequest());
        mvc.perform(get("/api/pedidos/admin/cozinha").header("Authorization","Bearer "+entregador)).andExpect(status().isForbidden());
        pronto(p,entregador).andExpect(status().isForbidden());
    }
    @Test void observacaoGeralPresencialPersistidaEValidada() throws Exception {
        var body=new HashMap<String,Object>();body.put("chave",UUID.randomUUID());body.put("itens",List.of(Map.of("produtoId",produto.getId(),"quantidade",1)));body.put("metodo","CASH");body.put("observacao","Servir todos juntos");
        mvc.perform(post("/api/pedidos/admin/presencial").header("Authorization","Bearer "+dono).contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsBytes(body)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.observacao").value("Servir todos juntos"));
        assertEquals("Servir todos juntos",fila(dono).get(0).get("observacao").asText());
        body.put("chave",UUID.randomUUID());body.put("observacao","x".repeat(501));
        mvc.perform(post("/api/pedidos/admin/presencial").header("Authorization","Bearer "+dono).contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsBytes(body))).andExpect(status().isBadRequest());
    }
    @Test void cadastroPersisteGrupoDeRemocaoSemPrecoExtra() throws Exception {
        var body=Map.of("nome","Produto com remoção","precoBase",12.50,"permiteObservacao",true,"maxObservacaoChars",140,
            "gruposOpcionais",List.of(Map.of("nome","Retirar","remocao",true,"ativo",true,"tipoSelecao","MULTIPLE","maxSelecionaveis",2,
                "itens",List.of(Map.of("nome","Cebola","ativo",true,"precoExtra",8)))));
        var response=mvc.perform(post("/api/empresas/"+empresa.getId()+"/produtos").header("Authorization","Bearer "+dono)
            .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsBytes(body))).andExpect(status().isOk())
            .andExpect(jsonPath("$.gruposOpcionais[0].remocao").value(true)).andExpect(jsonPath("$.gruposOpcionais[0].itens[0].precoExtra").value(0)).andReturn();
        var id=json.readTree(response.getResponse().getContentAsByteArray()).get("id").asLong();
        mvc.perform(get("/api/empresas/"+empresa.getId()+"/produtos/"+id).header("Authorization","Bearer "+dono))
            .andExpect(status().isOk()).andExpect(jsonPath("$.gruposOpcionais[0].remocao").value(true));
    }
    @Test void remocaoExplicitamenteConfiguradaNaoCobraEMantemSnapshot() throws Exception {
        var g=new ProdutoOpcionalGrupo();g.setProduto(produto);g.setNome("Retirar ingredientes");g.setRemocao(true);
        var o=new ProdutoOpcionalItem();o.setGrupo(g);o.setNome("Cebola");o.setPrecoExtra(new BigDecimal("8"));g.getItens().add(o);produto.getGruposOpcionais().add(g);produto=produtos.saveAndFlush(produto);
        g=produto.getGruposOpcionais().getFirst();o=g.getItens().getFirst();
        var body=Map.of("chave",UUID.randomUUID(),"metodo","CASH","itens",List.of(Map.of("produtoId",produto.getId(),"quantidade",2,"opcionais",List.of(Map.of("grupoId",g.getId(),"itens",List.of(Map.of("itemId",o.getId(),"quantidade",1)))))));
        mvc.perform(post("/api/pedidos/admin/presencial").header("Authorization","Bearer "+dono).contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsBytes(body)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(25));
        g.setRemocao(false);produtos.flush();var opc=fila(dono).get(0).get("itens").get(0).get("opcionais").get(0);
        assertTrue(opc.get("removido").asBoolean());assertEquals("Cebola",opc.get("nome").asText());assertFalse(opc.has("precoExtra"));assertFalse(opc.has("subtotal"));
    }
}
