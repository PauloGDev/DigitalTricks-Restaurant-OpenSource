package com.ecommerce.digitaltricks;

import com.ecommerce.digitaltricks.admin.enums.*;
import com.ecommerce.digitaltricks.admin.model.*;
import com.ecommerce.digitaltricks.admin.repository.*;
import com.ecommerce.digitaltricks.notificacao.repository.InscricaoPushRepository;
import com.ecommerce.digitaltricks.notificacao.service.*;
import com.ecommerce.digitaltricks.shared.security.JwtUtil;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.http.MediaType;
import java.time.Instant;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest @AutoConfigureMockMvc
class PushPainelTest {
    @Autowired MockMvc mvc;@Autowired EmpresaRepository empresas;@Autowired UsuarioRepository usuarios;
    @Autowired UsuarioEmpresaRepository vinculos;@Autowired JwtUtil jwt;@Autowired PushPainelService push;
    @Autowired InscricaoPushRepository repo;@Autowired AvisoPainelService avisos;
    @MockitoBean WebPushTransport transporte;
    Empresa empresa,outra;Usuario dono,atendente,entregador,intruso;String url,endpoint;
    @BeforeEach void setup() {
        String s=UUID.randomUUID().toString();empresa=empresa("push"+s);outra=empresa("outra"+s);
        dono=membro(empresa,"d"+s,PapelEmpresa.DONO);atendente=membro(empresa,"a"+s,PapelEmpresa.ATENDENTE);
        entregador=membro(empresa,"e"+s,PapelEmpresa.ENTREGADOR);intruso=membro(outra,"i"+s,PapelEmpresa.DONO);
        url="/api/empresas/"+empresa.getId()+"/notificacoes/painel/push";endpoint="https://fcm.googleapis.com/fcm/send/"+s;
        when(transporte.disponivel()).thenReturn(true);when(transporte.chavePublica()).thenReturn("chave-publica-teste");
    }
    @AfterEach void limpar(){ repo.deleteAll(); }
    String auth(Usuario u) {return "Bearer "+jwt.generateToken(u.getId(),u.getUsername(),u.getRoles(),u==intruso?outra.getId():empresa.getId());}
    String corpo(String endpoint) {return "{\"endpoint\":\""+endpoint+"\",\"categorias\":[\"pedidos\",\"mesas\"]}";}
    @Test void acessoPorPapelELojaEExclusaoSoDoProprioUsuario() throws Exception {
        mvc.perform(put(url).header("Authorization",auth(atendente)).contentType(MediaType.APPLICATION_JSON).content(corpo(endpoint))).andExpect(status().isOk());
        mvc.perform(get(url).header("Authorization",auth(atendente))).andExpect(status().isOk()).andExpect(jsonPath("$.disponivel").value(true));
        mvc.perform(put(url).header("Authorization",auth(intruso)).contentType(MediaType.APPLICATION_JSON).content(corpo(endpoint))).andExpect(status().isForbidden());
        mvc.perform(put(url).header("Authorization",auth(entregador)).contentType(MediaType.APPLICATION_JSON).content(corpo(endpoint))).andExpect(status().isForbidden());
        mvc.perform(get(url)).andExpect(status().is4xxClientError());
        mvc.perform(delete(url).header("Authorization",auth(dono)).contentType(MediaType.APPLICATION_JSON).content(corpo(endpoint))).andExpect(status().isOk());
        assertEquals(1,repo.count());
        mvc.perform(delete(url).header("Authorization",auth(atendente)).contentType(MediaType.APPLICATION_JSON).content(corpo(endpoint))).andExpect(status().isOk());assertEquals(0,repo.count());
    }
    @Test void rejeitaEndpointArbitrarioECategoriasInvalidas() throws Exception {
        mvc.perform(put(url).header("Authorization",auth(dono)).contentType(MediaType.APPLICATION_JSON).content(corpo("https://127.0.0.1/admin"))).andExpect(status().isBadRequest());
        assertThrows(IllegalArgumentException.class,()->push.salvar(dono.getId(),empresa.getId(),endpoint,Set.of("invalida")));
        assertEquals(0,repo.count());
    }
    @Test void avisoAgendaSoOptInDaCategoriaEEntregaForaDaTransacaoDoPedido() throws Exception {
        push.salvar(dono.getId(),empresa.getId(),endpoint,Set.of("pedidos"));
        avisos.registrar(empresa.getId(),new AvisoPainelService.Aviso("mesa","mesas","Mesa","", "mesas",false,false,null,null,1,false));
        assertNull(repo.findAll().getFirst().pendenteEm);
        avisos.registrar(empresa.getId(),new AvisoPainelService.Aviso("pedido","pedidos","Pedido","", "pedidos",false,false,1L,null,null,false));
        assertNotNull(repo.findAll().getFirst().pendenteEm);verify(transporte,never()).enviar(anyString());
        when(transporte.enviar(endpoint)).thenReturn(201);push.enviarPendentes();
        assertNull(repo.findAll().getFirst().pendenteEm);verify(transporte).enviar(endpoint);
    }
    @Test void removeInscricaoExpiradaNoProvedorEVinculoRevogado() throws Exception {
        push.salvar(dono.getId(),empresa.getId(),endpoint,Set.of("pedidos"));push.agendar(dono.getId(),empresa.getId(),"pedidos");
        when(transporte.enviar(endpoint)).thenReturn(410);push.enviarPendentes();assertEquals(0,repo.count());
        push.salvar(dono.getId(),empresa.getId(),endpoint,Set.of("pedidos"));push.agendar(dono.getId(),empresa.getId(),"pedidos");
        var v=vinculos.findByUsuarioIdAndEmpresaId(dono.getId(),empresa.getId()).orElseThrow();v.setAtivo(false);vinculos.saveAndFlush(v);
        clearInvocations(transporte);push.enviarPendentes();assertEquals(0,repo.count());verify(transporte,never()).enviar(anyString());
    }
    @Test void falhaTemRetentativaENaoApagaAvisoQueChegouDuranteEnvio() throws Exception {
        push.salvar(dono.getId(),empresa.getId(),endpoint,Set.of("pedidos"));push.agendar(dono.getId(),empresa.getId(),"pedidos");
        when(transporte.enviar(endpoint)).thenReturn(503);push.enviarPendentes();
        verify(transporte).enviar(endpoint);
        var p=repo.findAll().getFirst();assertEquals(1,p.falhas,"A tentativa deve persistir para a mesma marca de fila");assertTrue(p.proximaTentativa.isAfter(Instant.now()));
        p.proximaTentativa=Instant.now().minusSeconds(1);repo.saveAndFlush(p);
        when(transporte.enviar(endpoint)).thenAnswer(inv->{push.agendar(dono.getId(),empresa.getId(),"pedidos");return 201;});
        push.enviarPendentes();assertNotNull(repo.findAll().getFirst().pendenteEm);
    }
    Empresa empresa(String nome) {var e=new Empresa();e.setNomeFantasia(nome);e.setSlug(nome);e.setCnpj(nome);return empresas.saveAndFlush(e);}
    Usuario membro(Empresa e,String nome,PapelEmpresa papel) {
        var u=new Usuario();u.setUsername(nome);u.setPassword("teste");u.setEmail(nome+"@test.local");u.setStatus(StatusUsuario.ATIVO);u.setRoles(Set.of("ROLE_ADMIN"));usuarios.saveAndFlush(u);
        var v=new UsuarioEmpresa();v.setUsuario(u);v.setEmpresa(e);v.setPapel(papel);v.setAtivo(true);vinculos.saveAndFlush(v);return u;
    }
}
