package com.ecommerce.digitaltricks;

import com.ecommerce.digitaltricks.admin.model.Usuario;
import com.ecommerce.digitaltricks.admin.repository.UsuarioRepository;
import com.ecommerce.digitaltricks.customer.service.EnderecoGeocodingService;
import com.ecommerce.digitaltricks.order.service.MercadoPagoService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.Set;
import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** Erros causados pela requisição respondem 4xx, nunca 500, e o login não revela quais usuários existem. */
@SpringBootTest(properties={"analytics.relatorios.intervalo-ms=3600000","analytics.alertas.intervalo-ms=3600000"}) @AutoConfigureMockMvc
class ErrosRequisicaoTest {
    @Autowired MockMvc mvc;
    @Autowired UsuarioRepository usuarios; @Autowired PasswordEncoder encoder;
    @MockitoBean JavaMailSender mail; @MockitoBean MercadoPagoService mp; @MockitoBean EnderecoGeocodingService geocoding; @MockitoBean SimpMessagingTemplate messaging;

    private org.springframework.test.web.servlet.ResultActions login(String usuario, String senha) throws Exception {
        return mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"username\":\"" + usuario + "\",\"password\":\"" + senha + "\"}"));
    }

    @Test void loginComUsuarioInexistenteOuSenhaErradaRespondeIgual() throws Exception {
        String nome = "erro" + UUID.randomUUID().toString().substring(0, 8);
        Usuario u = new Usuario(); u.setUsername(nome); u.setEmail(nome + "@test.local");
        u.setPassword(encoder.encode("senha-certa")); u.setRoles(Set.of("ROLE_ADMIN")); usuarios.save(u);

        login(nome, "senha-certa").andExpect(status().isOk()).andExpect(jsonPath("$.token").isNotEmpty());
        login(nome + "@test.local", "senha-certa").andExpect(status().isOk());
        login(nome, "errada").andExpect(status().isUnauthorized()).andExpect(jsonPath("$.message").value("Credenciais inválidas"));
        login("ninguem" + nome, "errada").andExpect(status().isUnauthorized()).andExpect(jsonPath("$.message").value("Credenciais inválidas"));
        login("ninguem@" + nome + ".local", "errada").andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content("{}")).andExpect(status().isUnauthorized());
    }

    @Test void erroDaRequisicaoNaoViraErroDoServidor() throws Exception {
        mvc.perform(get("/api/public/restaurantes")).andExpect(status().isNotFound());
        mvc.perform(get("/api/public/restaurantes/nao-existe-" + UUID.randomUUID()))
                .andExpect(status().isNotFound()).andExpect(jsonPath("$.message").value("Restaurante não encontrado"));
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content("{ruim"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").value("Requisição inválida"));
        mvc.perform(get("/api/public/restaurantes/qualquer/carrinho/limpar"))
                .andExpect(status().isMethodNotAllowed()).andExpect(header().string("Allow", "POST"));
        mvc.perform(post("/api/auth/login").contentType(MediaType.TEXT_PLAIN).content("x"))
                .andExpect(status().isUnsupportedMediaType());
    }
}
