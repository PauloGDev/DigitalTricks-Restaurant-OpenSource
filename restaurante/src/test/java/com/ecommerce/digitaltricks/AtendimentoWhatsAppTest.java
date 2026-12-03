package com.ecommerce.digitaltricks;

import com.ecommerce.digitaltricks.admin.enums.PapelEmpresa;
import com.ecommerce.digitaltricks.admin.model.Empresa;
import com.ecommerce.digitaltricks.admin.model.Usuario;
import com.ecommerce.digitaltricks.admin.model.UsuarioEmpresa;
import com.ecommerce.digitaltricks.admin.repository.EmpresaRepository;
import com.ecommerce.digitaltricks.admin.repository.UsuarioEmpresaRepository;
import com.ecommerce.digitaltricks.admin.repository.UsuarioRepository;
import com.ecommerce.digitaltricks.bot.model.NumeroWhatsapp;
import com.ecommerce.digitaltricks.bot.repository.ConversaRepository;
import com.ecommerce.digitaltricks.bot.repository.NumeroWhatsappRepository;
import com.ecommerce.digitaltricks.bot.service.AtendimentoService;
import com.ecommerce.digitaltricks.bot.service.WhatsAppSenderService;
import com.ecommerce.digitaltricks.customer.service.EnderecoGeocodingService;
import com.ecommerce.digitaltricks.order.service.MercadoPagoService;
import com.ecommerce.digitaltricks.product.model.Produto;
import com.ecommerce.digitaltricks.product.repository.ProdutoRepository;
import com.ecommerce.digitaltricks.shared.security.CifraSegredos;
import com.ecommerce.digitaltricks.shared.security.JwtUtil;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.HexFormat;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.AdditionalMatchers.and;
import static org.mockito.AdditionalMatchers.not;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** Atendimento pelo WhatsApp: webhook → histórico → bot → painel (responder, assumir, devolver ao bot). */
@SpringBootTest @AutoConfigureMockMvc
@TestPropertySource(properties = "whatsapp.app-secret=segredo-de-teste")
class AtendimentoWhatsAppTest {
    @Autowired MockMvc mvc;
    @Autowired EmpresaRepository empresas; @Autowired UsuarioRepository usuarios; @Autowired UsuarioEmpresaRepository vinculos;
    @Autowired ProdutoRepository produtos; @Autowired NumeroWhatsappRepository numeros; @Autowired ConversaRepository conversas;
    @Autowired CifraSegredos cifra; @Autowired JwtUtil jwt;
    @MockitoBean JavaMailSender mail; @MockitoBean MercadoPagoService mp; @MockitoBean EnderecoGeocodingService geocoding;
    @MockitoBean WhatsAppSenderService sender;
    Empresa empresa, outra; Produto produto; String dono, entregador, donoOutra, phoneNumberId, waId, telefoneLocal;

    @BeforeEach void setup() {
        String s = UUID.randomUUID().toString().substring(0, 8);
        empresa = empresa("at" + s); outra = empresa("ou" + s);
        dono = membro(empresa, "dono" + s, PapelEmpresa.DONO);
        entregador = membro(empresa, "entregador" + s, PapelEmpresa.ENTREGADOR);
        donoOutra = membro(outra, "outra" + s, PapelEmpresa.DONO);
        produto = new Produto(); produto.setEmpresa(empresa); produto.setNome("Pizza"); produto.setPrecoBase(new BigDecimal("30.00")); produto.setSlug("pizza"); produtos.saveAndFlush(produto);
        phoneNumberId = String.valueOf(Math.abs(s.hashCode()) + 100000L);
        NumeroWhatsapp n = new NumeroWhatsapp(); n.setEmpresa(empresa); n.setPhoneNumberId(phoneNumberId); n.setToken(cifra.cifrar("token")); n.setAtivo(true);
        numeros.saveAndFlush(n);
        telefoneLocal = "859" + String.format("%08d", Math.abs(s.hashCode()) % 100_000_000);
        waId = "55" + telefoneLocal;
        when(sender.sendText(any(), anyString(), anyString())).thenReturn("{\"messages\":[{\"id\":\"wamid.teste\"}]}");
        when(sender.enviarInterativo(any(), anyString(), anyMap())).thenReturn("{\"messages\":[{\"id\":\"wamid.botao\"}]}");
    }

    /** Mensagem com botão de link (cta_url) para o cardápio da loja. */
    @SuppressWarnings("unchecked")
    java.util.Map<String, Object> botaoDoCardapio() {
        return argThat(m -> m != null && "cta_url".equals(m.get("type"))
                && String.valueOf(((java.util.Map<String, Object>) m.get("action")).get("parameters")).contains("/restaurante/" + empresa.getSlug()));
    }

    /** Mensagem com botão de resposta "Falar com atendente". */
    java.util.Map<String, Object> botaoAtendente() {
        return argThat(m -> m != null && "button".equals(m.get("type")) && String.valueOf(m).contains("Falar com atendente")
                && String.valueOf(m.get("body")).contains("/restaurante/" + empresa.getSlug()));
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

    /** Simula a Meta chamando o webhook, com a assinatura do app. */
    void receber(String texto) throws Exception {
        String corpo = """
            {"object":"whatsapp_business_account","entry":[{"id":"1","changes":[{"field":"messages","value":{
              "messaging_product":"whatsapp","metadata":{"display_phone_number":"15550000000","phone_number_id":"%s"},
              "contacts":[{"profile":{"name":"Maria WhatsApp"},"wa_id":"%s"}],
              "messages":[{"from":"%s","id":"wamid.%s","timestamp":"1","type":"text","text":{"body":"%s"}}]}}]}]}
            """.formatted(phoneNumberId, waId, waId, UUID.randomUUID(), texto);
        receberCorpo(corpo);
    }
    void receberCorpo(String corpo) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256"); mac.init(new SecretKeySpec("segredo-de-teste".getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        String assinatura = "sha256=" + HexFormat.of().formatHex(mac.doFinal(corpo.getBytes(StandardCharsets.UTF_8)));
        mvc.perform(post("/webhooks/whatsapp").contentType(MediaType.APPLICATION_JSON).header("X-Hub-Signature-256", assinatura).content(corpo))
            .andExpect(status().isOk());
    }
    String base() { return "/api/empresas/" + empresa.getId() + "/atendimento"; }
    Long conversaId() throws Exception {
        String r = mvc.perform(get(base() + "/conversas").header("Authorization", "Bearer " + dono)).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(r, "$[0].id")).longValue();
    }
    ResultActions abrir(Long id) throws Exception { return mvc.perform(get(base() + "/conversas/" + id).header("Authorization", "Bearer " + dono)); }
    ResultActions responder(Long id, String texto) throws Exception {
        return mvc.perform(post(base() + "/conversas/" + id + "/responder").header("Authorization", "Bearer " + dono)
                .contentType(MediaType.APPLICATION_JSON).content("{\"texto\":\"" + texto + "\"}"));
    }

    @Test void mensagemRecebidaFicaNoHistoricoEBotResponde() throws Exception {
        receber("oi");
        mvc.perform(get(base() + "/conversas").header("Authorization", "Bearer " + dono))
            .andExpect(jsonPath("$[0].nome").value("Maria WhatsApp")).andExpect(jsonPath("$[0].naoLidas").value(1))
            .andExpect(jsonPath("$[0].estado").value("BOT")).andExpect(jsonPath("$[0].janelaAberta").value(true));
        Long id = conversaId();
        abrir(id).andExpect(jsonPath("$.mensagens[0].texto").value("oi")).andExpect(jsonPath("$.mensagens[0].autor").value("CLIENTE"))
            .andExpect(jsonPath("$.mensagens[1].autor").value("BOT")).andExpect(jsonPath("$.mensagens[1].texto").value(containsString("/restaurante/" + empresa.getSlug())))
            .andExpect(jsonPath("$.conversa.naoLidas").value(0));
        // Primeira resposta: botão para o cardápio, sem oferecer atendente.
        verify(sender).enviarInterativo(any(), eq(waId), botaoDoCardapio());
        verify(sender, never()).sendText(any(), anyString(), anyString());
    }

    @Test void semBotoesOBotRespondeEmTexto() throws Exception {
        when(sender.enviarInterativo(any(), anyString(), anyMap())).thenThrow(new WhatsAppSenderService.FalhaWhatsApp("A Meta recusou: interativo"));
        receber("oi");
        verify(sender).sendText(any(), eq(waId), and(contains("faça seu pedido por aqui"), contains("/restaurante/" + empresa.getSlug())));
        abrir(conversaId()).andExpect(jsonPath("$.mensagens[1].texto").value(containsString("faça seu pedido por aqui")))
            .andExpect(jsonPath("$.mensagens[1].falha").doesNotExist());
        receber("e agora?");
        verify(sender).sendText(any(), eq(waId), contains("Responda *1*"));
    }

    @Test void botaoFalarComAtendenteChamaAEquipe() throws Exception {
        receber("oi");
        String corpo = """
            {"entry":[{"changes":[{"value":{"metadata":{"phone_number_id":"%s"},
              "messages":[{"from":"%s","id":"wamid.%s","type":"interactive","interactive":{"type":"button_reply","button_reply":{"id":"ATENDENTE","title":"Falar com atendente"}}}]}}]}]}
            """.formatted(phoneNumberId, waId, UUID.randomUUID());
        receberCorpo(corpo);
        abrir(conversaId()).andExpect(jsonPath("$.conversa.estado").value("AGUARDANDO"))
            .andExpect(jsonPath("$.mensagens[2].texto").value("Falar com atendente"));
    }

    @Test void statusDeEntregaSoAvancaEFalhaFicaRegistrada() throws Exception {
        receber("oi"); receber("1");
        Long id = conversaId();
        when(sender.sendText(any(), anyString(), eq("Oi!"))).thenReturn("{\"messages\":[{\"id\":\"wamid.st1\"}]}");
        when(sender.sendText(any(), anyString(), eq("Tudo bem?"))).thenReturn("{\"messages\":[{\"id\":\"wamid.st2\"}]}");
        responder(id, "Oi!").andExpect(jsonPath("$.mensagens[-1].status").value("ENVIADA"));
        responder(id, "Tudo bem?").andExpect(status().isOk());
        statusMeta("wamid.st1", "delivered", null); statusMeta("wamid.st1", "read", null); statusMeta("wamid.st1", "delivered", null);
        statusMeta("wamid.st2", "failed", "{\"code\":131047,\"title\":\"Re-engagement message\",\"error_data\":{\"details\":\"Mais de 24h\"}}");
        abrir(id).andExpect(jsonPath("$.mensagens[-2].status").value("LIDA"))
            .andExpect(jsonPath("$.mensagens[-1].status").value("FALHOU"))
            .andExpect(jsonPath("$.mensagens[-1].falha").value("Mais de 24h"));
        statusMeta("wamid.inexistente", "read", null); // status de mensagem desconhecida é ignorado
    }

    void statusMeta(String wamid, String status, String erro) throws Exception {
        String corpo = """
            {"entry":[{"changes":[{"value":{"metadata":{"phone_number_id":"%s"},
              "statuses":[{"id":"%s","status":"%s","timestamp":"1","recipient_id":"%s"%s}]}}]}]}
            """.formatted(phoneNumberId, wamid, status, waId, erro == null ? "" : ",\"errors\":[" + erro + "]");
        receberCorpo(corpo);
    }

    @Test void fotoRecebidaAbreNoPainelEEquipeEnviaFoto() throws Exception {
        String corpo = """
            {"entry":[{"changes":[{"value":{"metadata":{"phone_number_id":"%s"},
              "messages":[{"from":"%s","id":"wamid.%s","type":"image","image":{"id":"MID1","mime_type":"image/jpeg","caption":"olha o pedido"}}]}}]}]}
            """.formatted(phoneNumberId, waId, UUID.randomUUID());
        receberCorpo(corpo);
        Long id = conversaId();
        String historico = abrir(id).andExpect(jsonPath("$.mensagens[0].texto").value("📷 Foto\nolha o pedido"))
            .andExpect(jsonPath("$.mensagens[0].midia.tipo").value("image/jpeg"))
            .andExpect(jsonPath("$.mensagens[0].midia.disponivel").value(true)).andReturn().getResponse().getContentAsString();
        Number mensagemId = JsonPath.read(historico, "$.mensagens[0].id");
        byte[] jpeg = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 1, 2, 3};
        when(sender.baixarMidia(any(), eq("MID1"))).thenReturn(new WhatsAppSenderService.Midia(jpeg, "image/jpeg"));
        String arquivo = base() + "/conversas/" + id + "/mensagens/" + mensagemId + "/arquivo";
        mvc.perform(get(arquivo).header("Authorization", "Bearer " + dono)).andExpect(status().isOk())
            .andExpect(header().string("Content-Type", "image/jpeg")).andExpect(content().bytes(jpeg));
        // Tipo fora da lista segura vai como download.
        when(sender.baixarMidia(any(), eq("MID1"))).thenReturn(new WhatsAppSenderService.Midia("<script>".getBytes(), "text/html"));
        mvc.perform(get(arquivo).header("Authorization", "Bearer " + dono)).andExpect(status().isOk())
            .andExpect(header().string("Content-Type", "application/octet-stream")).andExpect(header().string("Content-Disposition", "attachment"));
        mvc.perform(get(arquivo).header("Authorization", "Bearer " + entregador)).andExpect(status().isForbidden());
        mvc.perform(get(arquivo).header("Authorization", "Bearer " + donoOutra)).andExpect(status().isForbidden());

        // Equipe envia uma foto; arquivo que não é JPG/PNG/PDF é recusado.
        when(sender.enviarMidia(any(), eq(waId), eq("image"), any(), eq("image/jpeg"), anyString(), eq("Cardápio do dia")))
            .thenReturn(new WhatsAppSenderService.EnvioMidia("{\"messages\":[{\"id\":\"wamid.foto\"}]}", "MID2"));
        mvc.perform(multipart(base() + "/conversas/" + id + "/arquivo")
                .file(new org.springframework.mock.web.MockMultipartFile("arquivo", "cardapio.jpg", "image/jpeg", jpeg))
                .param("legenda", "Cardápio do dia").header("Authorization", "Bearer " + dono))
            .andExpect(status().isOk()).andExpect(jsonPath("$.mensagens[-1].texto").value("📷 Foto\nCardápio do dia"))
            .andExpect(jsonPath("$.mensagens[-1].midia.disponivel").value(true)).andExpect(jsonPath("$.conversa.estado").value("EM_ATENDIMENTO"));
        mvc.perform(multipart(base() + "/conversas/" + id + "/arquivo")
                .file(new org.springframework.mock.web.MockMultipartFile("arquivo", "x.html", "text/html", "<b>".getBytes()))
                .header("Authorization", "Bearer " + dono))
            .andExpect(status().isBadRequest());
        mvc.perform(multipart(base() + "/conversas/" + id + "/arquivo")
                .file(new org.springframework.mock.web.MockMultipartFile("arquivo", "falso.jpg", "image/jpeg", "nao e imagem".getBytes()))
                .header("Authorization", "Bearer " + dono))
            .andExpect(status().isBadRequest());
    }

    @Test void mensagemRepetidaPelaMetaNaoDuplica() throws Exception {
        String corpo = """
            {"entry":[{"changes":[{"value":{"metadata":{"phone_number_id":"%s"},
              "messages":[{"from":"%s","id":"wamid.repetida","type":"text","text":{"body":"oi"}}]}}]}]}
            """.formatted(phoneNumberId, waId);
        receberCorpo(corpo); receberCorpo(corpo);
        abrir(conversaId()).andExpect(jsonPath("$.mensagens.length()").value(2)); // "oi" + resposta do bot, uma vez só
    }

    @Test void mensagensSeguintesRepetemOLinkEOferecemAtendente() throws Exception {
        String pedido = "{\"tipoEntrega\":\"RETIRADA\",\"tipoPagamento\":\"PAY_ON_DELIVERY\",\"pagamentoNaEntrega\":{\"metodo\":\"CASH\"},"
                + "\"cliente\":{\"nome\":\"Maria\",\"telefone\":\"" + telefoneLocal + "\"},\"itens\":[{\"produtoId\":" + produto.getId() + ",\"quantidade\":1}]}";
        mvc.perform(post("/api/restaurantes/" + empresa.getSlug() + "/pedidos").contentType(MediaType.APPLICATION_JSON).content(pedido)).andExpect(status().isOk());
        receber("oi"); receber("qual o horário de vocês?"); receber("e a taxa de entrega?");
        // A partir da segunda mensagem: o link de novo e o botão para falar com um atendente.
        verify(sender, times(2)).enviarInterativo(any(), eq(waId), botaoAtendente());
        abrir(conversaId()).andExpect(jsonPath("$.conversa.estado").value("BOT"));
        // O nome do cadastro (feito no pedido, telefone sem o 55) aparece no painel no lugar do nome do perfil.
        mvc.perform(get(base() + "/conversas").header("Authorization", "Bearer " + dono)).andExpect(jsonPath("$[0].nome").value("Maria"));
    }

    @Test void clientePedeAtendenteBotSilenciaEquipeRespondeEDevolve() throws Exception {
        receber("oi"); receber("1");
        Long id = conversaId();
        abrir(id).andExpect(jsonPath("$.conversa.estado").value("AGUARDANDO"));
        verify(sender).sendText(any(), eq(waId), contains("Já avisei a equipe"));
        reset(sender); when(sender.sendText(any(), anyString(), anyString())).thenReturn("{\"messages\":[{\"id\":\"wamid.x\"}]}");
        receber("alguém aí?");
        verify(sender, never()).sendText(any(), anyString(), anyString()); // bot em silêncio
        verify(sender, never()).enviarInterativo(any(), anyString(), anyMap());

        responder(id, "Olá Maria, sou da equipe!").andExpect(status().isOk())
            .andExpect(jsonPath("$.conversa.estado").value("EM_ATENDIMENTO"))
            .andExpect(jsonPath("$.mensagens[-1].autor").value("ATENDENTE"))
            .andExpect(jsonPath("$.mensagens[-1].texto").value("Olá Maria, sou da equipe!"));
        verify(sender).sendText(any(), eq(waId), eq("Olá Maria, sou da equipe!"));

        mvc.perform(post(base() + "/conversas/" + id + "/devolver-bot").header("Authorization", "Bearer " + dono))
            .andExpect(status().isOk()).andExpect(jsonPath("$.conversa.estado").value("BOT"));
        verify(sender).sendText(any(), eq(waId), contains("Atendimento encerrado"));
        receber("oi de novo"); // volta a ser atendida pelo bot: começa de novo pelo link
        verify(sender).enviarInterativo(any(), eq(waId), botaoDoCardapio());
    }

    @Test void foraDaJanelaDe24hNaoDeixaResponderEFalhaFicaRegistrada() throws Exception {
        receber("oi");
        Long id = conversaId();
        when(sender.sendText(any(), anyString(), eq("teste"))).thenThrow(new WhatsAppSenderService.FalhaWhatsApp("A Meta recusou: número não permitido"));
        responder(id, "teste").andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").value(containsString("número não permitido")));
        abrir(id).andExpect(jsonPath("$.mensagens[-1].falha").value(containsString("número não permitido")));

        var c = conversas.findById(id).orElseThrow(); c.setUltimaEntradaEm(Instant.now().minusSeconds(25 * 3600)); conversas.saveAndFlush(c);
        responder(id, "ainda aí?").andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").value(containsString("24 horas")));
    }

    @Test void entregadorEOutraLojaNaoVeemConversas() throws Exception {
        receber("oi");
        Long id = conversaId();
        mvc.perform(get(base() + "/conversas").header("Authorization", "Bearer " + entregador)).andExpect(status().isForbidden());
        mvc.perform(get(base() + "/conversas").header("Authorization", "Bearer " + donoOutra)).andExpect(status().isForbidden());
        mvc.perform(get("/api/empresas/" + outra.getId() + "/atendimento/conversas/" + id).header("Authorization", "Bearer " + donoOutra)).andExpect(status().isNotFound());
    }

    /** Pedido feito pelo site (sem login) com o telefone do cliente desta conversa. */
    ResultActions pedirPeloSite() throws Exception {
        String pedido = "{\"tipoEntrega\":\"RETIRADA\",\"tipoPagamento\":\"PAY_ON_DELIVERY\",\"pagamentoNaEntrega\":{\"metodo\":\"CASH\"},"
                + "\"cliente\":{\"nome\":\"Maria Souza\",\"telefone\":\"" + telefoneLocal + "\"},\"itens\":[{\"produtoId\":" + produto.getId() + ",\"quantidade\":1}]}";
        return mvc.perform(post("/api/restaurantes/" + empresa.getSlug() + "/pedidos").contentType(MediaType.APPLICATION_JSON).content(pedido));
    }
    void configurarModelo(String modelo, boolean ativo) {
        NumeroWhatsapp n = numeros.findByEmpresaId(empresa.getId()).orElseThrow();
        n.setModeloConfirmacao(modelo); n.setAtivo(ativo); numeros.saveAndFlush(n);
    }

    @Test void confirmacaoDePedidoUsaOModeloAprovadoEEntraNoHistorico() throws Exception {
        configurarModelo("confirmacao_pedido", true);
        String r = pedirPeloSite().andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        String pedidoId = String.valueOf(((Number) JsonPath.read(r, "$.id")).longValue());
        verify(sender).enviarModelo(any(), eq(telefoneLocal), eq("confirmacao_pedido"), any(),
                eq(List.of("Maria", pedidoId, empresa.getNomeFantasia(), "R$ 30,00")));
        verify(sender, never()).sendText(any(), anyString(), anyString());
        abrir(conversaId()).andExpect(jsonPath("$.mensagens[0].autor").value("SISTEMA"))
            .andExpect(jsonPath("$.mensagens[0].texto").value(containsString("pedido nº " + pedidoId)))
            .andExpect(jsonPath("$.conversa.janelaAberta").value(false));
    }

    @Test void semModeloSoConfirmaQuemEscreveuNasUltimas24h() throws Exception {
        pedirPeloSite().andExpect(status().isOk());
        verify(sender, never()).enviarModelo(any(), anyString(), anyString(), any(), any());
        verify(sender, never()).sendText(any(), anyString(), anyString()); // fora da janela: a Meta recusaria

        receber("oi"); // cliente escreveu: janela aberta
        reset(sender); when(sender.sendText(any(), anyString(), anyString())).thenReturn("{\"messages\":[{\"id\":\"wamid.c\"}]}");
        pedirPeloSite().andExpect(status().isOk());
        verify(sender).sendText(any(), eq(telefoneLocal), contains("Recebemos seu pedido nº"));
    }

    @Test void whatsappDesconectadoOuFalhaDaMetaNaoAtrapalhamOPedido() throws Exception {
        configurarModelo("confirmacao_pedido", false);
        pedirPeloSite().andExpect(status().isOk());
        verify(sender, never()).enviarModelo(any(), anyString(), anyString(), any(), any());

        configurarModelo("confirmacao_pedido", true);
        when(sender.enviarModelo(any(), anyString(), anyString(), any(), any()))
            .thenThrow(new WhatsAppSenderService.FalhaWhatsApp("A Meta recusou: modelo não aprovado"));
        pedirPeloSite().andExpect(status().isOk());
        abrir(conversaId()).andExpect(jsonPath("$.mensagens[-1].falha").value(containsString("modelo não aprovado")));
        assertTrue(numeros.findByEmpresaId(empresa.getId()).orElseThrow().getUltimoErro().contains("modelo não aprovado"));
    }

    @Test void telefonesPossiveisCobrem55ENonoDigito() {
        assertEquals(List.of("85999991001", "5585999991001"), AtendimentoService.telefonesPossiveis("5585999991001"));
        assertEquals(List.of("8599991001", "85999991001", "558599991001"), AtendimentoService.telefonesPossiveis("558599991001"));
        assertEquals("+55 (85) 99999-1001", AtendimentoService.formatarTelefone("5585999991001"));
    }
}
