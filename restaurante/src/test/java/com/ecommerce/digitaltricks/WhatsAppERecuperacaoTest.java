package com.ecommerce.digitaltricks;

import com.ecommerce.digitaltricks.admin.enums.PapelEmpresa;
import com.ecommerce.digitaltricks.admin.model.Empresa;
import com.ecommerce.digitaltricks.admin.model.Usuario;
import com.ecommerce.digitaltricks.admin.model.UsuarioEmpresa;
import com.ecommerce.digitaltricks.admin.repository.EmpresaRepository;
import com.ecommerce.digitaltricks.admin.repository.UsuarioEmpresaRepository;
import com.ecommerce.digitaltricks.admin.repository.UsuarioRepository;
import com.ecommerce.digitaltricks.bot.model.NumeroWhatsapp;
import com.ecommerce.digitaltricks.bot.repository.NumeroWhatsappRepository;
import com.ecommerce.digitaltricks.bot.service.WhatsAppSenderService;
import com.ecommerce.digitaltricks.customer.service.EnderecoGeocodingService;
import com.ecommerce.digitaltricks.order.service.MercadoPagoService;
import com.ecommerce.digitaltricks.product.model.Produto;
import com.ecommerce.digitaltricks.product.repository.ProdutoRepository;
import com.ecommerce.digitaltricks.shared.security.CifraSegredos;
import com.ecommerce.digitaltricks.shared.security.JwtUtil;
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
import java.util.Set;
import java.util.UUID;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** Conexão do WhatsApp no painel, recuperação de senha por WhatsApp e formas de pagar na entrega por loja. */
@SpringBootTest @AutoConfigureMockMvc @Transactional
class WhatsAppERecuperacaoTest {
    @Autowired MockMvc mvc;
    @Autowired EmpresaRepository empresas; @Autowired UsuarioRepository usuarios; @Autowired UsuarioEmpresaRepository vinculos;
    @Autowired ProdutoRepository produtos; @Autowired NumeroWhatsappRepository numeros; @Autowired CifraSegredos cifra; @Autowired JwtUtil jwt;
    @MockitoBean JavaMailSender mail; @MockitoBean MercadoPagoService mp; @MockitoBean EnderecoGeocodingService geocoding;
    @MockitoBean WhatsAppSenderService sender;
    Empresa empresa, outra; Produto produto; String staff, staffOutra, telefone;

    @BeforeEach void setup() {
        String s = UUID.randomUUID().toString().substring(0, 8);
        empresa = empresa("w" + s); outra = empresa("x" + s);
        staff = dono(empresa, "dono" + s); staffOutra = dono(outra, "outro" + s);
        produto = new Produto(); produto.setEmpresa(empresa); produto.setNome("Pizza"); produto.setPrecoBase(new BigDecimal("30.00")); produto.setSlug("pizza"); produtos.saveAndFlush(produto);
        telefone = "8597" + String.format("%07d", Math.abs(s.hashCode()) % 10_000_000);
        when(sender.envioAtivo()).thenReturn(true);
        when(sender.consultarNumero(anyString(), anyString())).thenReturn(new WhatsAppSenderService.InfoNumero("+55 85 3333-4444", "Loja Teste", false));
    }

    Empresa empresa(String slug) {
        var e = new Empresa(); e.setNomeFantasia(slug); e.setCnpj(slug); e.setSlug(slug); e.setAceitaRetirada(true); e.setAceitaDelivery(true);
        return empresas.saveAndFlush(e);
    }
    String dono(Empresa e, String username) {
        Usuario u = new Usuario(); u.setUsername(username); u.setPassword("x"); u.setEmail(username + "@test.local"); u.setRoles(Set.of("ROLE_ADMIN")); usuarios.save(u);
        UsuarioEmpresa v = new UsuarioEmpresa(); v.setUsuario(u); v.setEmpresa(e); v.setPapel(PapelEmpresa.DONO); v.setAtivo(true); vinculos.save(v);
        return jwt.generateToken(u.getId(), u.getUsername(), u.getRoles(), e.getId());
    }
    void conectar() throws Exception {
        mvc.perform(post("/api/empresas/" + empresa.getId() + "/whatsapp/conectar").header("Authorization", "Bearer " + staff)
                .contentType(MediaType.APPLICATION_JSON).content("{\"phoneNumberId\":\"1234567890\",\"token\":\"EAAG-segredo-123\",\"modeloCodigo\":\"codigo_verificacao\"}"))
            .andExpect(status().isOk());
    }
    void cadastrar(String senha) throws Exception {
        mvc.perform(post("/api/clientes/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content("{\"nomeCompleto\":\"Ana\",\"telefone\":\"" + telefone + "\",\"password\":\"" + senha + "\"}")).andExpect(status().isOk());
    }
    org.springframework.test.web.servlet.ResultActions pedirCodigo(String tel) throws Exception {
        return mvc.perform(post("/api/clientes/auth/recuperar-senha").contentType(MediaType.APPLICATION_JSON)
                .content("{\"telefone\":\"" + tel + "\",\"restaurante\":\"" + empresa.getSlug() + "\"}"));
    }
    org.springframework.test.web.servlet.ResultActions redefinir(String codigo, String senha) throws Exception {
        return mvc.perform(post("/api/clientes/auth/redefinir-senha").contentType(MediaType.APPLICATION_JSON)
                .content("{\"telefone\":\"" + telefone + "\",\"codigo\":\"" + codigo + "\",\"password\":\"" + senha + "\"}"));
    }
    org.springframework.test.web.servlet.ResultActions login(String senha) throws Exception {
        return mvc.perform(post("/api/clientes/auth/login").contentType(MediaType.APPLICATION_JSON).content("{\"telefone\":\"" + telefone + "\",\"password\":\"" + senha + "\"}"));
    }

    @Test void conexaoGuardaTokenCifradoENuncaDevolveAoPainel() throws Exception {
        mvc.perform(post("/api/empresas/" + empresa.getId() + "/whatsapp/conectar").header("Authorization", "Bearer " + staff)
                .contentType(MediaType.APPLICATION_JSON).content("{\"phoneNumberId\":\"1234567890\",\"token\":\"EAAG-segredo-123\"}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.conectado").value(true)).andExpect(jsonPath("$.numero").value("+55 85 3333-4444"))
            .andExpect(content().string(not(containsString("EAAG-segredo-123"))));
        NumeroWhatsapp salvo = numeros.findByEmpresaId(empresa.getId()).orElseThrow();
        assertTrue(salvo.getToken().startsWith("v1:"));
        assertEquals("EAAG-segredo-123", cifra.abrir(salvo.getToken()));
        mvc.perform(get("/api/empresas/" + empresa.getId() + "/whatsapp/status").header("Authorization", "Bearer " + staff))
            .andExpect(status().isOk()).andExpect(jsonPath("$.webhookUrl").value(containsString("/webhooks/whatsapp")))
            .andExpect(content().string(not(containsString("segredo"))));
        mvc.perform(post("/api/empresas/" + empresa.getId() + "/whatsapp/desconectar").header("Authorization", "Bearer " + staff))
            .andExpect(status().isOk()).andExpect(jsonPath("$.conectado").value(false));
        assertNull(numeros.findByEmpresaId(empresa.getId()).orElseThrow().getToken());
    }

    @Test void outraLojaNaoMexeNoWhatsAppETokenRecusadoVoltaComoErroLegivel() throws Exception {
        mvc.perform(post("/api/empresas/" + empresa.getId() + "/whatsapp/conectar").header("Authorization", "Bearer " + staffOutra)
                .contentType(MediaType.APPLICATION_JSON).content("{\"phoneNumberId\":\"1234567890\",\"token\":\"x\"}")).andExpect(status().isForbidden());
        when(sender.consultarNumero(anyString(), anyString())).thenThrow(new WhatsAppSenderService.FalhaWhatsApp("Token inválido ou expirado."));
        mvc.perform(post("/api/empresas/" + empresa.getId() + "/whatsapp/conectar").header("Authorization", "Bearer " + staff)
                .contentType(MediaType.APPLICATION_JSON).content("{\"phoneNumberId\":\"1234567890\",\"token\":\"ruim\"}"))
            .andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").value("Token inválido ou expirado."));
        assertTrue(numeros.findByEmpresaId(empresa.getId()).isEmpty());
    }

    @Test void recuperaSenhaPeloWhatsAppDaLoja() throws Exception {
        conectar(); cadastrar("antiga1");
        pedirCodigo(telefone).andExpect(status().isOk());
        ArgumentCaptor<String> codigo = ArgumentCaptor.forClass(String.class);
        verify(sender).enviarCodigo(any(NumeroWhatsapp.class), eq(telefone), codigo.capture());
        assertTrue(codigo.getValue().matches("\\d{6}"));

        String errado = codigo.getValue().equals("000000") ? "111111" : "000000";
        redefinir(errado, "novaSenha1").andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").value(containsString("mais 4 tentativa")));
        redefinir(codigo.getValue(), "novaSenha1").andExpect(status().isOk()).andExpect(jsonPath("$.token").isNotEmpty());
        login("novaSenha1").andExpect(status().isOk());
        login("antiga1").andExpect(status().isUnauthorized());
        redefinir(codigo.getValue(), "outraSenha9").andExpect(status().isBadRequest()); // código já usado
    }

    @Test void respostaIgualSemCadastroESemWhatsAppAvisaIndisponivel() throws Exception {
        pedirCodigo(telefone).andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").value(containsString("ainda não está disponível")));
        conectar();
        String semCadastro = pedirCodigo(telefone).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        cadastrar("senha123");
        String comCadastro = pedirCodigo(telefone).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertEquals(semCadastro, comCadastro);
        verify(sender, times(1)).enviarCodigo(any(NumeroWhatsapp.class), eq(telefone), anyString());
    }

    @Test void limitaCodigosPorTelefoneECodigoErradoVariasVezesBloqueia() throws Exception {
        conectar(); cadastrar("senha123");
        for (int i = 0; i < 5; i++) pedirCodigo(telefone).andExpect(status().isOk());
        verify(sender, times(3)).enviarCodigo(any(NumeroWhatsapp.class), eq(telefone), anyString());
        ArgumentCaptor<String> codigo = ArgumentCaptor.forClass(String.class);
        verify(sender, atLeastOnce()).enviarCodigo(any(NumeroWhatsapp.class), eq(telefone), codigo.capture());
        String errado = codigo.getValue().equals("000000") ? "111111" : "000000";
        for (int i = 0; i < 5; i++) redefinir(errado, "novaSenha1").andExpect(status().isBadRequest());
        redefinir(codigo.getValue(), "novaSenha1").andExpect(status().isBadRequest()); // bloqueado após 5 erros
    }

    @Test void lojaEscolheFormasDePagarNaEntregaEPainelNaoApagaCamposNaoEnviados() throws Exception {
        empresa.setLogoUrl("https://exemplo/logo.png"); empresa.setEmail("loja@test.local"); empresas.saveAndFlush(empresa);
        mvc.perform(put("/api/empresas/" + empresa.getId()).header("Authorization", "Bearer " + staff).contentType(MediaType.APPLICATION_JSON)
                .content("{\"nomeFantasia\":\"" + empresa.getNomeFantasia() + "\",\"cnpj\":\"" + empresa.getCnpj() + "\",\"aceitaDinheiro\":false}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.aceitaDinheiro").value(false)).andExpect(jsonPath("$.aceitaDebitoEntrega").value(true));
        Empresa salva = empresas.findById(empresa.getId()).orElseThrow();
        assertEquals("https://exemplo/logo.png", salva.getLogoUrl());
        assertEquals("loja@test.local", salva.getEmail());
        mvc.perform(get("/api/public/restaurantes/" + empresa.getSlug())).andExpect(jsonPath("$.aceitaDinheiro").value(false));

        String pedido = "{\"tipoEntrega\":\"RETIRADA\",\"tipoPagamento\":\"PAY_ON_DELIVERY\",\"pagamentoNaEntrega\":{\"metodo\":\"%s\"},"
                + "\"cliente\":{\"nome\":\"Ana\",\"telefone\":\"" + telefone + "\"},\"itens\":[{\"produtoId\":" + produto.getId() + ",\"quantidade\":1}]}";
        for (String rota : new String[]{"/previa", ""})
            mvc.perform(post("/api/restaurantes/" + empresa.getSlug() + "/pedidos" + rota).contentType(MediaType.APPLICATION_JSON).content(pedido.formatted("CASH")))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").value("Esta loja não aceita pagamento em dinheiro."));
        mvc.perform(post("/api/restaurantes/" + empresa.getSlug() + "/pedidos/previa").contentType(MediaType.APPLICATION_JSON).content(pedido.formatted("DEBIT_CARD")))
            .andExpect(status().isOk());
    }
}
