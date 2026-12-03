package com.ecommerce.digitaltricks;

import com.ecommerce.digitaltricks.admin.enums.PapelEmpresa;
import com.ecommerce.digitaltricks.admin.model.Empresa;
import com.ecommerce.digitaltricks.admin.model.Usuario;
import com.ecommerce.digitaltricks.admin.model.UsuarioEmpresa;
import com.ecommerce.digitaltricks.admin.repository.EmpresaRepository;
import com.ecommerce.digitaltricks.admin.repository.UsuarioEmpresaRepository;
import com.ecommerce.digitaltricks.admin.repository.UsuarioRepository;
import com.ecommerce.digitaltricks.customer.service.EnderecoGeocodingService;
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

import java.time.Instant;
import java.util.Set;
import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** Plano por unidade: teste de 14 dias do Crescimento, bloqueio no servidor e troca pelo dono. */
@SpringBootTest(properties={"planos.troca-imediata=true","analytics.relatorios.intervalo-ms=3600000","analytics.alertas.intervalo-ms=3600000"}) @AutoConfigureMockMvc
class PlanosTest {
    @Autowired MockMvc mvc;
    @Autowired EmpresaRepository empresas; @Autowired UsuarioRepository usuarios; @Autowired UsuarioEmpresaRepository vinculos; @Autowired JwtUtil jwt;
    @MockitoBean JavaMailSender mail; @MockitoBean MercadoPagoService mp; @MockitoBean EnderecoGeocodingService geocoding; @MockitoBean SimpMessagingTemplate messaging;
    Empresa empresa; String dono, gerente, base;

    @BeforeEach void setup() {
        String s = UUID.randomUUID().toString().substring(0, 8);
        var e = new Empresa(); e.setNomeFantasia("pl" + s); e.setCnpj("pl" + s); e.setSlug("pl" + s); e.setAceitaRetirada(true); e.setAceitaDelivery(true);
        empresa = empresas.saveAndFlush(e);
        dono = membro("pdono" + s, PapelEmpresa.DONO);
        gerente = membro("pger" + s, PapelEmpresa.GERENTE);
        base = "/api/empresas/" + empresa.getId();
    }

    void encerrarTeste() { var e = empresas.findById(empresa.getId()).orElseThrow(); e.setTesteAte(Instant.now().minusSeconds(60)); e.setPlano("ESSENCIAL"); empresas.saveAndFlush(e); }

    @Test void unidadeNovaComecaNoTesteDoCrescimento() throws Exception {
        mvc.perform(get(base + "/plano").header("Authorization", "Bearer " + gerente)).andExpect(status().isOk())
            .andExpect(jsonPath("$.emTeste").value(true)).andExpect(jsonPath("$.planoEfetivo").value("CRESCIMENTO"))
            .andExpect(jsonPath("$.plano").value("ESSENCIAL")).andExpect(jsonPath("$.diasTeste").value(14))
            .andExpect(jsonPath("$.recursos.FIDELIDADE").value(true));
        mvc.perform(get(base + "/mesas").header("Authorization", "Bearer " + dono)).andExpect(status().isOk());
    }

    @Test void essencialBloqueiaNoServidorERecortaOAnalytics() throws Exception {
        encerrarTeste();
        mvc.perform(get(base + "/mesas").header("Authorization", "Bearer " + dono)).andExpect(status().isForbidden())
            .andExpect(jsonPath("$.details.codigo").value("PLANO")).andExpect(jsonPath("$.details.planoNecessario").value("GESTAO"));
        mvc.perform(post("/api/public/restaurantes/" + empresa.getSlug() + "/mesas/1/chamar-garcom")).andExpect(status().isForbidden());
        mvc.perform(get("/api/admin/empresas/" + empresa.getId() + "/niveis-fidelidade").header("Authorization", "Bearer " + dono)).andExpect(status().isForbidden());
        mvc.perform(get(base + "/atendimento/conversas").header("Authorization", "Bearer " + dono)).andExpect(status().isForbidden());

        String a = base + "/analytics360";
        mvc.perform(get(a).header("Authorization", "Bearer " + dono)).andExpect(status().isOk())
            .andExpect(jsonPath("$.plano.efetivo").value("ESSENCIAL")).andExpect(jsonPath("$.resumo").exists())
            .andExpect(jsonPath("$.estoque").doesNotExist()).andExpect(jsonPath("$.inteligencia").doesNotExist());
        mvc.perform(get(a + "/exportar?tabela=pedidos&formato=csv").header("Authorization", "Bearer " + dono)).andExpect(status().isOk());
        mvc.perform(get(a + "/exportar?tabela=pedidos&formato=xlsx").header("Authorization", "Bearer " + dono)).andExpect(status().isForbidden());
        mvc.perform(get(a + "/exportar?tabela=estoque&formato=csv").header("Authorization", "Bearer " + dono)).andExpect(status().isForbidden());
        mvc.perform(post(a + "/relatorios").header("Authorization", "Bearer " + dono).contentType(MediaType.APPLICATION_JSON).content("{\"tabela\":\"pedidos\",\"formato\":\"csv\"}"))
            .andExpect(status().isForbidden());
        mvc.perform(put(a + "/preferencias").header("Authorization", "Bearer " + dono).contentType(MediaType.APPLICATION_JSON)
            .content("{\"visoes\":[{\"nome\":\"x\",\"filtros\":{},\"tab\":\"visao\"}]}")).andExpect(status().isForbidden());
    }

    @Test void soODonoTrocaEGestaoLiberaMesasMasNaoPrevisoes() throws Exception {
        encerrarTeste();
        mvc.perform(put(base + "/plano").header("Authorization", "Bearer " + gerente).contentType(MediaType.APPLICATION_JSON).content("{\"plano\":\"GESTAO\"}"))
            .andExpect(status().isForbidden());
        mvc.perform(put(base + "/plano").header("Authorization", "Bearer " + dono).contentType(MediaType.APPLICATION_JSON).content("{\"plano\":\"GESTAO\",\"ciclo\":\"ANUAL\"}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.planoEfetivo").value("GESTAO")).andExpect(jsonPath("$.ciclo").value("ANUAL")).andExpect(jsonPath("$.emTeste").value(false));
        mvc.perform(get(base + "/mesas").header("Authorization", "Bearer " + dono)).andExpect(status().isOk());
        mvc.perform(get(base + "/analytics360").header("Authorization", "Bearer " + dono)).andExpect(status().isOk())
            .andExpect(jsonPath("$.estoque").exists()).andExpect(jsonPath("$.inteligencia.bloqueado").value(true))
            .andExpect(jsonPath("$.inteligencia.previsao").doesNotExist());
        mvc.perform(post(base + "/analytics360/relatorios").header("Authorization", "Bearer " + dono).contentType(MediaType.APPLICATION_JSON)
            .content("{\"tabela\":\"pedidos\",\"formato\":\"xlsx\",\"frequencia\":\"DIARIO\"}")).andExpect(status().isForbidden());
        mvc.perform(post(base + "/analytics360/relatorios").header("Authorization", "Bearer " + dono).contentType(MediaType.APPLICATION_JSON)
            .content("{\"tabela\":\"pedidos\",\"formato\":\"xlsx\"}")).andExpect(status().isOk());
        mvc.perform(put(base + "/plano").header("Authorization", "Bearer " + dono).contentType(MediaType.APPLICATION_JSON).content("{\"plano\":\"OURO\"}"))
            .andExpect(status().isBadRequest());
    }

    String membro(String username, PapelEmpresa papel) {
        Usuario u = new Usuario(); u.setUsername(username); u.setPassword("x"); u.setEmail(username + "@test.local");
        u.setRoles(Set.of(papel == PapelEmpresa.DONO ? "ROLE_ADMIN" : "ROLE_FUNCIONARIO")); usuarios.save(u);
        UsuarioEmpresa v = new UsuarioEmpresa(); v.setUsuario(u); v.setEmpresa(empresa); v.setPapel(papel); v.setAtivo(true); vinculos.save(v);
        return jwt.generateToken(u.getId(), u.getUsername(), u.getRoles(), empresa.getId());
    }
}
