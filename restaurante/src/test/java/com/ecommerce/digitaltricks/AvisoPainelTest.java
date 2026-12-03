package com.ecommerce.digitaltricks;

import com.ecommerce.digitaltricks.admin.enums.PapelEmpresa;
import com.ecommerce.digitaltricks.admin.model.Empresa;
import com.ecommerce.digitaltricks.admin.model.Usuario;
import com.ecommerce.digitaltricks.admin.model.UsuarioEmpresa;
import com.ecommerce.digitaltricks.admin.repository.EmpresaRepository;
import com.ecommerce.digitaltricks.admin.repository.UsuarioEmpresaRepository;
import com.ecommerce.digitaltricks.admin.repository.UsuarioRepository;
import com.ecommerce.digitaltricks.customer.service.EnderecoGeocodingService;
import com.ecommerce.digitaltricks.notificacao.service.AvisoPainelService;
import com.ecommerce.digitaltricks.order.service.MercadoPagoService;
import com.ecommerce.digitaltricks.shared.security.JwtUtil;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.Map;
import java.util.Set;
import java.util.UUID;

import static org.hamcrest.Matchers.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** Sino do painel guardado no servidor: um histórico por pessoa, igual em qualquer computador. */
@SpringBootTest @AutoConfigureMockMvc
class AvisoPainelTest {
    @Autowired MockMvc mvc;
    @Autowired EmpresaRepository empresas; @Autowired UsuarioRepository usuarios; @Autowired UsuarioEmpresaRepository vinculos;
    @Autowired JwtUtil jwt; @Autowired AvisoPainelService avisos;
    @MockitoBean JavaMailSender mail; @MockitoBean MercadoPagoService mp; @MockitoBean EnderecoGeocodingService geocoding;
    @MockitoBean SimpMessagingTemplate messaging;
    Empresa empresa, outra; String dono, atendente, entregador, donoOutra, sino, publico;

    @BeforeEach void setup() {
        String s = UUID.randomUUID().toString().substring(0, 8);
        empresa = empresa("av" + s); outra = empresa("ao" + s);
        dono = membro(empresa, "dono" + s, PapelEmpresa.DONO);
        atendente = membro(empresa, "atend" + s, PapelEmpresa.ATENDENTE);
        entregador = membro(empresa, "entreg" + s, PapelEmpresa.ENTREGADOR);
        donoOutra = membro(outra, "outro" + s, PapelEmpresa.DONO);
        sino = "/api/empresas/" + empresa.getId() + "/notificacoes/painel";
        publico = "/api/public/restaurantes/" + empresa.getSlug() + "/mesas";
    }

    @Test void avisoDaMesaFicaNoSinoDeCadaUmComLeituraSeparada() throws Exception {
        mvc.perform(post("/api/empresas/" + empresa.getId() + "/mesas").header("Authorization", "Bearer " + dono)
            .contentType(MediaType.APPLICATION_JSON).content("{\"quantidade\":2}")).andExpect(status().isOk());
        mvc.perform(post(publico + "/2/chamar-garcom")).andExpect(status().isOk());

        // O evento em tempo real leva a mesma chave gravada no sino.
        verify(messaging).convertAndSend(org.mockito.ArgumentMatchers.endsWith("/mesas"), (Object) argThat((Object m) -> m instanceof Map<?, ?> mapa
            && "MESA_GARCOM".equals(mapa.get("tipo")) && String.valueOf(mapa.get("avisoChave")).startsWith("mesa-2-garcom-")));

        String chave = com.jayway.jsonpath.JsonPath.read(mvc.perform(get(sino).header("Authorization", "Bearer " + dono))
            .andExpect(status().isOk()).andExpect(jsonPath("$.naoLidas").value(1))
            .andExpect(jsonPath("$.avisos[0].titulo").value("Mesa 2 chamou o garçom"))
            .andExpect(jsonPath("$.avisos[0].categoria").value("mesas"))
            .andExpect(jsonPath("$.avisos[0].lida").value(false))
            .andReturn().getResponse().getContentAsString(), "$.avisos[0].id");
        mvc.perform(get(sino).header("Authorization", "Bearer " + atendente)).andExpect(status().isOk()).andExpect(jsonPath("$.naoLidas").value(1));

        // Dono lê; o atendente continua com o aviso não lido.
        mvc.perform(post(sino + "/lidas").header("Authorization", "Bearer " + dono).contentType(MediaType.APPLICATION_JSON)
            .content("{\"chaves\":[\"" + chave + "\"]}")).andExpect(status().isOk()).andExpect(jsonPath("$.naoLidas").value(0));
        mvc.perform(get(sino).header("Authorization", "Bearer " + atendente)).andExpect(jsonPath("$.naoLidas").value(1));

        // Entregador não recebe avisos do salão; outra loja não acessa este sino.
        mvc.perform(get(sino).header("Authorization", "Bearer " + entregador)).andExpect(status().isOk()).andExpect(jsonPath("$.avisos", hasSize(0)));
        mvc.perform(get(sino).header("Authorization", "Bearer " + donoOutra)).andExpect(status().isForbidden());
        mvc.perform(get(sino)).andExpect(status().is4xxClientError());

        // Atendente marca todas e depois limpa o próprio histórico; o do dono continua.
        mvc.perform(post(sino + "/lidas").header("Authorization", "Bearer " + atendente)).andExpect(status().isOk()).andExpect(jsonPath("$.naoLidas").value(0));
        mvc.perform(delete(sino).header("Authorization", "Bearer " + atendente)).andExpect(status().isOk());
        mvc.perform(get(sino).header("Authorization", "Bearer " + atendente)).andExpect(jsonPath("$.avisos", hasSize(0)));
        mvc.perform(get(sino).header("Authorization", "Bearer " + dono)).andExpect(jsonPath("$.avisos", hasSize(1)));
    }

    @Test void avisoQueAcumulaSobeComoNaoLidoSemDuplicar() throws Exception {
        avisos.registrar(empresa.getId(), new AvisoPainelService.Aviso("msg-1", "atendimento", "Nova mensagem de Ana", "Oi", "atendimento", false, false, null, 1L, null, true));
        avisos.registrar(empresa.getId(), new AvisoPainelService.Aviso("pedido-x", "pedidos", "Novo pedido #5", "Abra Pedidos", "pedidos", false, false, 5L, null, null, false));
        mvc.perform(post(sino + "/lidas").header("Authorization", "Bearer " + dono)).andExpect(jsonPath("$.naoLidas").value(0));
        Thread.sleep(5);
        avisos.registrar(empresa.getId(), new AvisoPainelService.Aviso("msg-1", "atendimento", "Nova mensagem de Ana", "Tem pizza?", "atendimento", false, false, null, 1L, null, true));
        avisos.registrar(empresa.getId(), new AvisoPainelService.Aviso("pedido-x", "pedidos", "Novo pedido #5", "Repetido", "pedidos", false, false, 5L, null, null, false));
        mvc.perform(get(sino).header("Authorization", "Bearer " + dono)).andExpect(status().isOk())
            .andExpect(jsonPath("$.avisos", hasSize(2))).andExpect(jsonPath("$.naoLidas").value(1))
            .andExpect(jsonPath("$.avisos[0].id").value("msg-1")).andExpect(jsonPath("$.avisos[0].mensagem").value("Tem pizza?"))
            .andExpect(jsonPath("$.avisos[1].mensagem").value("Abra Pedidos"));
    }

    Empresa empresa(String slug) {
        var e = new Empresa(); e.setNomeFantasia(slug); e.setCnpj(slug); e.setSlug(slug); e.setAceitaRetirada(true); e.setAceitaDelivery(true);
        return empresas.saveAndFlush(e);
    }
    String membro(Empresa e, String username, PapelEmpresa papel) {
        Usuario u = new Usuario(); u.setUsername(username); u.setPassword("x"); u.setEmail(username + "@test.local");
        u.setRoles(Set.of(papel == PapelEmpresa.DONO ? "ROLE_ADMIN" : "ROLE_FUNCIONARIO")); usuarios.save(u);
        UsuarioEmpresa v = new UsuarioEmpresa(); v.setUsuario(u); v.setEmpresa(e); v.setPapel(papel); v.setAtivo(true); vinculos.save(v);
        return jwt.generateToken(u.getId(), u.getUsername(), u.getRoles(), e.getId());
    }
}
