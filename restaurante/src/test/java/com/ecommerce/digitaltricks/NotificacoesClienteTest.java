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
import com.ecommerce.digitaltricks.notificacao.service.AvisoStatusPedidoCliente;
import com.ecommerce.digitaltricks.notificacao.service.AvisoStatusPedidoCliente.StatusPedidoAlterado;
import com.ecommerce.digitaltricks.order.enums.StatusPedido;
import com.ecommerce.digitaltricks.order.enums.TipoEntrega;
import com.ecommerce.digitaltricks.order.service.MercadoPagoService;
import com.ecommerce.digitaltricks.shared.security.CifraSegredos;
import com.ecommerce.digitaltricks.shared.security.JwtUtil;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.util.HexFormat;
import java.util.Set;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** Avisos de status do pedido ao cliente e preferências de notificação da loja. */
@SpringBootTest @AutoConfigureMockMvc
@TestPropertySource(properties = "whatsapp.app-secret=segredo-de-teste")
class NotificacoesClienteTest {
    @Autowired MockMvc mvc;
    @Autowired EmpresaRepository empresas; @Autowired UsuarioRepository usuarios; @Autowired UsuarioEmpresaRepository vinculos;
    @Autowired NumeroWhatsappRepository numeros; @Autowired CifraSegredos cifra; @Autowired JwtUtil jwt;
    @Autowired AvisoStatusPedidoCliente avisos;
    @MockitoBean JavaMailSender mail; @MockitoBean MercadoPagoService mp; @MockitoBean EnderecoGeocodingService geocoding;
    @MockitoBean WhatsAppSenderService sender;
    Empresa empresa, outra; String dono, entregador, donoOutra, phoneNumberId, waId, telefoneLocal;

    @BeforeEach void setup() {
        String s = UUID.randomUUID().toString().substring(0, 8);
        empresa = empresa("nt" + s); outra = empresa("no" + s);
        dono = membro(empresa, "dono" + s, PapelEmpresa.DONO);
        entregador = membro(empresa, "entreg" + s, PapelEmpresa.ENTREGADOR);
        donoOutra = membro(outra, "outro" + s, PapelEmpresa.DONO);
        phoneNumberId = String.valueOf(Math.abs(s.hashCode()) + 200000L);
        NumeroWhatsapp n = new NumeroWhatsapp(); n.setEmpresa(empresa); n.setPhoneNumberId(phoneNumberId); n.setToken(cifra.cifrar("token")); n.setAtivo(true);
        numeros.saveAndFlush(n);
        telefoneLocal = "859" + String.format("%08d", Math.abs(s.hashCode()) % 100_000_000);
        waId = "55" + telefoneLocal;
        when(sender.sendText(any(), anyString(), anyString())).thenReturn("{\"messages\":[{\"id\":\"wamid.teste\"}]}");
    }

    @Test void preferenciasTemPadraoESoGestaoAltera() throws Exception {
        String url = "/api/empresas/" + empresa.getId() + "/notificacoes/preferencias";
        mvc.perform(get(url).header("Authorization", "Bearer " + dono)).andExpect(status().isOk())
            .andExpect(jsonPath("$.clienteWhatsapp").value(true)).andExpect(jsonPath("$.clienteEmail").value(false))
            .andExpect(jsonPath("$.avisarEmPreparo").value(true)).andExpect(jsonPath("$.whatsappConectado").value(true));
        mvc.perform(put(url).header("Authorization", "Bearer " + entregador).contentType(MediaType.APPLICATION_JSON).content("{\"avisarEmPreparo\":false}"))
            .andExpect(status().isForbidden());
        mvc.perform(get(url).header("Authorization", "Bearer " + donoOutra)).andExpect(status().isForbidden());
        mvc.perform(put(url).header("Authorization", "Bearer " + dono).contentType(MediaType.APPLICATION_JSON).content("{\"modeloStatusWhatsapp\":\"Modelo Inválido!\"}"))
            .andExpect(status().isBadRequest());
        mvc.perform(put(url).header("Authorization", "Bearer " + dono).contentType(MediaType.APPLICATION_JSON)
                .content("{\"avisarEmPreparo\":false,\"clienteEmail\":true,\"modeloStatusWhatsapp\":\"status_pedido\"}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.avisarEmPreparo").value(false)).andExpect(jsonPath("$.clienteEmail").value(true));
        mvc.perform(get(url).header("Authorization", "Bearer " + dono)).andExpect(status().isOk())
            .andExpect(jsonPath("$.avisarEmPreparo").value(false)).andExpect(jsonPath("$.modeloStatusWhatsapp").value("status_pedido"))
            .andExpect(jsonPath("$.avisarSaiuEntrega").value(true));
    }

    @Test void avisaPeloWhatsappSoDentroDaJanelaSemModelo() throws Exception {
        // Fora da janela de 24h e sem modelo: a Meta recusaria, então não envia.
        avisos.aoMudarStatus(evento(StatusPedido.EM_PREPARO, TipoEntrega.DELIVERY, null));
        verify(sender, never()).sendText(any(), anyString(), anyString());

        receber("oi"); // cliente escreveu: janela aberta
        reset(sender); when(sender.sendText(any(), anyString(), anyString())).thenReturn("{\"messages\":[{\"id\":\"wamid.x\"}]}");
        avisos.aoMudarStatus(evento(StatusPedido.EM_PREPARO, TipoEntrega.DELIVERY, null));
        verify(sender).sendText(any(), eq(telefoneLocal), contains("está sendo preparado"));

        // No delivery, "pronto" não gera aviso (o próximo é a saída para entrega); na mesa, gera.
        reset(sender); when(sender.sendText(any(), anyString(), anyString())).thenReturn("{\"messages\":[{\"id\":\"wamid.y\"}]}");
        avisos.aoMudarStatus(evento(StatusPedido.PRONTO, TipoEntrega.DELIVERY, null));
        verify(sender, never()).sendText(any(), anyString(), anyString());
        avisos.aoMudarStatus(evento(StatusPedido.PRONTO, TipoEntrega.RETIRADA, 7));
        verify(sender).sendText(any(), eq(telefoneLocal), contains("já vai para a mesa 7"));
    }

    @Test void respeitaPreferenciasEUsaModeloEEmail() throws Exception {
        String url = "/api/empresas/" + empresa.getId() + "/notificacoes/preferencias";
        mvc.perform(put(url).header("Authorization", "Bearer " + dono).contentType(MediaType.APPLICATION_JSON)
                .content("{\"avisarCancelado\":false,\"clienteEmail\":true,\"modeloStatusWhatsapp\":\"status_pedido\"}"))
            .andExpect(status().isOk());
        when(sender.enviarModelo(any(), anyString(), anyString(), any(), anyList())).thenReturn("{\"messages\":[{\"id\":\"wamid.m\"}]}");

        avisos.aoMudarStatus(evento(StatusPedido.CANCELADO, TipoEntrega.DELIVERY, null));
        verify(sender, never()).enviarModelo(any(), anyString(), anyString(), any(), anyList());
        verify(mail, never()).send(any(SimpleMailMessage.class));

        // Com modelo, envia mesmo fora da janela; o e-mail vai junto.
        avisos.aoMudarStatus(evento(StatusPedido.SAIU_PARA_ENTREGA, TipoEntrega.DELIVERY, null));
        verify(sender).enviarModelo(any(), eq(telefoneLocal), eq("status_pedido"), any(), argThat(v -> v.size() == 4 && v.get(3).contains("saiu para entrega")));
        verify(mail).send(argThat((SimpleMailMessage m) -> m.getText() != null && m.getText().contains("saiu para entrega")));
    }

    StatusPedidoAlterado evento(StatusPedido status, TipoEntrega tipo, Integer mesa) {
        return new StatusPedidoAlterado(123L, empresa.getId(), "Loja Teste", "Maria Silva", telefoneLocal, "maria@test.local", status, tipo, mesa);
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
    void receber(String texto) throws Exception {
        String corpo = """
            {"object":"whatsapp_business_account","entry":[{"id":"1","changes":[{"field":"messages","value":{
              "messaging_product":"whatsapp","metadata":{"display_phone_number":"15550000000","phone_number_id":"%s"},
              "contacts":[{"profile":{"name":"Maria WhatsApp"},"wa_id":"%s"}],
              "messages":[{"from":"%s","id":"wamid.%s","timestamp":"1","type":"text","text":{"body":"%s"}}]}}]}]}
            """.formatted(phoneNumberId, waId, waId, UUID.randomUUID(), texto);
        Mac mac = Mac.getInstance("HmacSHA256"); mac.init(new SecretKeySpec("segredo-de-teste".getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        String assinatura = "sha256=" + HexFormat.of().formatHex(mac.doFinal(corpo.getBytes(StandardCharsets.UTF_8)));
        mvc.perform(post("/webhooks/whatsapp").contentType(MediaType.APPLICATION_JSON).header("X-Hub-Signature-256", assinatura).content(corpo))
            .andExpect(status().isOk());
    }
}
