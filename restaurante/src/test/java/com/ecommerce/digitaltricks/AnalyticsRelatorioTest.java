package com.ecommerce.digitaltricks;

import com.ecommerce.digitaltricks.admin.enums.PapelEmpresa;
import com.ecommerce.digitaltricks.admin.model.Empresa;
import com.ecommerce.digitaltricks.admin.model.Usuario;
import com.ecommerce.digitaltricks.admin.model.UsuarioEmpresa;
import com.ecommerce.digitaltricks.admin.repository.EmpresaRepository;
import com.ecommerce.digitaltricks.admin.repository.UsuarioEmpresaRepository;
import com.ecommerce.digitaltricks.admin.repository.UsuarioRepository;
import com.ecommerce.digitaltricks.analytics.AnalyticsRelatorioService;
import com.ecommerce.digitaltricks.customer.service.EnderecoGeocodingService;
import com.ecommerce.digitaltricks.order.service.MercadoPagoService;
import com.ecommerce.digitaltricks.shared.security.JwtUtil;
import com.jayway.jsonpath.JsonPath;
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

import java.util.Set;
import java.util.UUID;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** Relatórios em segundo plano: só gestão pede, só quem pediu baixa, aviso no sino de quem pediu. */
@SpringBootTest(properties={"analytics.relatorios.intervalo-ms=3600000","analytics.alertas.intervalo-ms=3600000"}) @AutoConfigureMockMvc
class AnalyticsRelatorioTest {
    @Autowired MockMvc mvc;
    @Autowired EmpresaRepository empresas; @Autowired UsuarioRepository usuarios; @Autowired UsuarioEmpresaRepository vinculos;
    @Autowired JwtUtil jwt; @Autowired AnalyticsRelatorioService relatorios;
    @MockitoBean JavaMailSender mail; @MockitoBean MercadoPagoService mp; @MockitoBean EnderecoGeocodingService geocoding;
    @MockitoBean SimpMessagingTemplate messaging;
    Empresa empresa, outra; String dono, gerente, atendente, donoOutra, base;

    @BeforeEach void setup() {
        String s = UUID.randomUUID().toString().substring(0, 8);
        empresa = empresa("ar" + s); outra = empresa("ax" + s);
        dono = membro(empresa, "rdono" + s, PapelEmpresa.DONO);
        gerente = membro(empresa, "rger" + s, PapelEmpresa.GERENTE);
        atendente = membro(empresa, "ratend" + s, PapelEmpresa.ATENDENTE);
        donoOutra = membro(outra, "routro" + s, PapelEmpresa.DONO);
        base = "/api/empresas/" + empresa.getId() + "/analytics360";
    }

    @Test void filaGeraArquivoSoParaQuemPediuEAvisaNoSino() throws Exception {
        mvc.perform(post(base + "/relatorios").header("Authorization", "Bearer " + atendente)
            .contentType(MediaType.APPLICATION_JSON).content("{\"tabela\":\"pedidos\",\"formato\":\"csv\"}"))
            .andExpect(status().is4xxClientError());

        String corpo = mvc.perform(post(base + "/relatorios").header("Authorization", "Bearer " + dono)
            .contentType(MediaType.APPLICATION_JSON).content("{\"tabela\":\"pedidos\",\"formato\":\"csv\",\"nome\":\"Pedidos do mês\"}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.estado").value("PENDENTE"))
            .andReturn().getResponse().getContentAsString();
        Integer id = JsonPath.read(corpo, "$.id");

        // Antes de gerar, não há arquivo.
        mvc.perform(get(base + "/relatorios/" + id + "/arquivo").header("Authorization", "Bearer " + dono)).andExpect(status().is4xxClientError());

        relatorios.processar(id.longValue());

        mvc.perform(get(base + "/relatorios").header("Authorization", "Bearer " + dono))
            .andExpect(status().isOk()).andExpect(jsonPath("$[0].estado").value("PRONTO")).andExpect(jsonPath("$[0].expiraEm").exists());
        mvc.perform(get(base + "/relatorios/" + id + "/arquivo").header("Authorization", "Bearer " + dono))
            .andExpect(status().isOk()).andExpect(header().string("Content-Disposition", containsString(".csv")));

        // Outra pessoa da gestão não vê nem baixa o relatório de quem pediu; outra loja também não.
        mvc.perform(get(base + "/relatorios").header("Authorization", "Bearer " + gerente)).andExpect(status().isOk()).andExpect(jsonPath("$", hasSize(0)));
        mvc.perform(get(base + "/relatorios/" + id + "/arquivo").header("Authorization", "Bearer " + gerente)).andExpect(status().is4xxClientError());
        mvc.perform(get("/api/empresas/" + outra.getId() + "/analytics360/relatorios/" + id + "/arquivo").header("Authorization", "Bearer " + donoOutra)).andExpect(status().is4xxClientError());

        String sino = "/api/empresas/" + empresa.getId() + "/notificacoes/painel";
        mvc.perform(get(sino).header("Authorization", "Bearer " + dono)).andExpect(status().isOk())
            .andExpect(jsonPath("$.avisos[0].titulo").value("Relatório pronto: Pedidos do mês"))
            .andExpect(jsonPath("$.avisos[0].categoria").value("analytics"));
        mvc.perform(get(sino).header("Authorization", "Bearer " + gerente)).andExpect(status().isOk())
            .andExpect(jsonPath("$.avisos[*].titulo", not(hasItem("Relatório pronto: Pedidos do mês"))));

        // Cancelar tira o arquivo.
        mvc.perform(delete(base + "/relatorios/" + id).header("Authorization", "Bearer " + dono)).andExpect(status().isNoContent());
        mvc.perform(get(base + "/relatorios/" + id + "/arquivo").header("Authorization", "Bearer " + dono)).andExpect(status().is4xxClientError());
    }

    @Test void agendaMensalFicaNoHistoricoComProximaExecucao() throws Exception {
        mvc.perform(post(base + "/relatorios").header("Authorization", "Bearer " + gerente)
            .contentType(MediaType.APPLICATION_JSON).content("{\"tabela\":\"produtos\",\"formato\":\"xlsx\",\"frequencia\":\"MENSAL\",\"horario\":\"07:30\"}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.estado").value("AGENDADO")).andExpect(jsonPath("$.proximaExecucao").exists());
        mvc.perform(post(base + "/relatorios").header("Authorization", "Bearer " + gerente)
            .contentType(MediaType.APPLICATION_JSON).content("{\"tabela\":\"produtos\",\"formato\":\"xlsx\",\"frequencia\":\"HORA_EM_HORA\"}"))
            .andExpect(status().is4xxClientError());
    }

    @Test void painelTrazInteligenciaEHistoricoDeAlertasSoParaGestao() throws Exception {
        mvc.perform(get(base).header("Authorization", "Bearer " + dono)).andExpect(status().isOk())
            .andExpect(jsonPath("$.inteligencia.previsao.disponivel").value(false))
            .andExpect(jsonPath("$.inteligencia.previsao.motivo").exists())
            .andExpect(jsonPath("$.inteligencia.configAlertas", hasSize(8)));
        mvc.perform(get(base + "/alertas/historico").header("Authorization", "Bearer " + dono)).andExpect(status().isOk()).andExpect(jsonPath("$", hasSize(0)));
        mvc.perform(get(base + "/alertas/historico").header("Authorization", "Bearer " + atendente)).andExpect(status().is4xxClientError());
        mvc.perform(get(base).header("Authorization", "Bearer " + atendente)).andExpect(status().is4xxClientError());
        // Metas em lista, no máximo 20; chave desconhecida recusada.
        mvc.perform(put(base + "/preferencias").header("Authorization", "Bearer " + dono).contentType(MediaType.APPLICATION_JSON)
            .content("{\"metas\":[{\"indicador\":\"vendas\",\"valor\":500,\"base\":\"dia\"}],\"alertas\":{\"agenda\":{\"frequencia\":\"DIARIO\",\"horario\":\"08:00\"}}}"))
            .andExpect(status().isOk());
        mvc.perform(get(base).header("Authorization", "Bearer " + dono)).andExpect(status().isOk())
            .andExpect(jsonPath("$.inteligencia.metas[0].indicador").value("vendas"))
            .andExpect(jsonPath("$.inteligencia.metas[0].situacao").value("Abaixo da meta"));
        mvc.perform(put(base + "/preferencias").header("Authorization", "Bearer " + dono).contentType(MediaType.APPLICATION_JSON)
            .content("{\"segredo\":1}")).andExpect(status().is4xxClientError());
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
