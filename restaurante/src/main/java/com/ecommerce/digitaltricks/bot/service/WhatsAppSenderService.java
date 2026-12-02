package com.ecommerce.digitaltricks.bot.service;

import com.ecommerce.digitaltricks.bot.model.NumeroWhatsapp;
import com.ecommerce.digitaltricks.shared.security.CifraSegredos;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.reactive.function.client.WebClient;
import org.springframework.web.reactive.function.client.WebClientResponseException;

import java.time.Duration;
import java.util.List;
import java.util.Map;

/** Envio pela API oficial do WhatsApp (Cloud API da Meta). */
@Service
public class WhatsAppSenderService {
    private static final Logger log = LoggerFactory.getLogger(WhatsAppSenderService.class);
    private static final ObjectMapper JSON = new ObjectMapper();
    private static final Duration TEMPO_LIMITE = Duration.ofSeconds(15);

    private final boolean enabled;
    private final String versao;
    private final CifraSegredos cifra;
    private final WebClient webClient = WebClient.builder().baseUrl("https://graph.facebook.com").build();

    public WhatsAppSenderService(@Value("${whatsapp.enabled:true}") boolean enabled,
                                 @Value("${whatsapp.api-version:v25.0}") String versao,
                                 CifraSegredos cifra) {
        this.enabled = enabled;
        this.versao = versao;
        this.cifra = cifra;
    }

    /** Dados do número na Meta, usados para confirmar a conexão. */
    public record InfoNumero(String numero, String nomeVerificado, boolean modoLocal) {}

    /** Erro devolvido pela Meta (mensagem já legível para o painel). */
    public static class FalhaWhatsApp extends RuntimeException {
        public FalhaWhatsApp(String mensagem) { super(mensagem); }
    }

    public boolean envioAtivo() { return enabled; }

    /** Telefone brasileiro só com dígitos → formato internacional (55 + DDD + número). */
    public static String paraInternacional(String telefone) {
        String digitos = telefone == null ? "" : telefone.replaceAll("\\D", "");
        return digitos.length() == 10 || digitos.length() == 11 ? "55" + digitos : digitos;
    }

    public String sendText(NumeroWhatsapp numero, String to, String message) {
        if (!enabled) return "{\"localOnly\":true,\"sent\":false}";
        return enviar(numero.getPhoneNumberId(), cifra.abrir(numero.getToken()), Map.of(
                "messaging_product", "whatsapp",
                "to", paraInternacional(to),
                "type", "text",
                "text", Map.of("body", message)
        ));
    }

    /**
     * Mensagem de modelo aprovado na Meta (ex.: categoria Utilidade), com as variáveis {{1}}, {{2}}… do corpo.
     * É o único jeito de escrever para quem não conversou com a loja nas últimas 24 horas.
     */
    public String enviarModelo(NumeroWhatsapp numero, String para, String modelo, String idioma, List<String> variaveisDoCorpo) {
        if (!enabled) return "{\"localOnly\":true,\"sent\":false}";
        List<Map<String, Object>> parametros = variaveisDoCorpo.stream()
                .map(v -> Map.<String, Object>of("type", "text", "text", v == null ? "" : v)).toList();
        return enviar(numero.getPhoneNumberId(), cifra.abrir(numero.getToken()), Map.of(
                "messaging_product", "whatsapp",
                "to", paraInternacional(para),
                "type", "template",
                "template", Map.of(
                        "name", modelo.trim(),
                        "language", Map.of("code", idioma == null || idioma.isBlank() ? "pt_BR" : idioma.trim()),
                        "components", List.of(Map.of("type", "body", "parameters", parametros)))));
    }

    /** Envia um código de verificação pelo número da loja. */
    public void enviarCodigo(NumeroWhatsapp numero, String para, String codigo) {
        enviarCodigo(numero.getPhoneNumberId(), cifra.abrir(numero.getToken()), numero.getModeloCodigo(), numero.getIdiomaModelo(), para, codigo);
    }

    /**
     * Fora da janela de 24h de conversa a Meta só entrega mensagens de modelos aprovados: com um modelo de
     * Autenticação (código no corpo + botão "copiar código"), envia por ele; sem modelo, tenta texto simples.
     */
    public void enviarCodigo(String phoneNumberId, String token, String modelo, String idioma, String para, String codigo) {
        if (!enabled) {
            // Ambiente local/demo: nada sai para a Meta. O código aparece só no log do servidor para testes.
            log.info("[WhatsApp desativado] código de verificação para ...{}: {}", sufixo(para), codigo);
            return;
        }
        Map<String, Object> corpo;
        if (modelo != null && !modelo.isBlank()) {
            corpo = Map.of(
                    "messaging_product", "whatsapp",
                    "to", paraInternacional(para),
                    "type", "template",
                    "template", Map.of(
                            "name", modelo.trim(),
                            "language", Map.of("code", idioma == null || idioma.isBlank() ? "pt_BR" : idioma.trim()),
                            "components", List.of(
                                    Map.of("type", "body", "parameters", List.of(Map.of("type", "text", "text", codigo))),
                                    Map.of("type", "button", "sub_type", "url", "index", "0",
                                            "parameters", List.of(Map.of("type", "text", "text", codigo))))));
        } else {
            corpo = Map.of(
                    "messaging_product", "whatsapp",
                    "to", paraInternacional(para),
                    "type", "text",
                    "text", Map.of("body", "Seu código para redefinir a senha é " + codigo + ". Ele vale por 10 minutos. Não compartilhe este código."));
        }
        enviar(phoneNumberId, token, corpo);
    }

    /** Confere o Phone Number ID e o token na Meta e devolve o número e o nome verificado. */
    public InfoNumero consultarNumero(String phoneNumberId, String token) {
        if (!enabled) return new InfoNumero(null, null, true);
        try {
            String resposta = webClient.get()
                    .uri(uri -> uri.path("/{versao}/{id}").queryParam("fields", "display_phone_number,verified_name").build(versao, phoneNumberId))
                    .header("Authorization", "Bearer " + token)
                    .retrieve().bodyToMono(String.class).block(TEMPO_LIMITE);
            JsonNode no = JSON.readTree(resposta == null ? "{}" : resposta);
            return new InfoNumero(no.path("display_phone_number").asText(null), no.path("verified_name").asText(null), false);
        } catch (WebClientResponseException e) {
            throw new FalhaWhatsApp(mensagemDaMeta(e));
        } catch (FalhaWhatsApp e) {
            throw e;
        } catch (Exception e) {
            throw new FalhaWhatsApp("Não foi possível falar com a Meta agora. Tente novamente em instantes.");
        }
    }

    private String enviar(String phoneNumberId, String token, Map<String, Object> corpo) {
        try {
            return webClient.post()
                    .uri("/{versao}/{phoneNumberId}/messages", versao, phoneNumberId)
                    .header("Authorization", "Bearer " + token)
                    .bodyValue(corpo)
                    .retrieve().bodyToMono(String.class).block(TEMPO_LIMITE);
        } catch (WebClientResponseException e) {
            throw new FalhaWhatsApp(mensagemDaMeta(e));
        } catch (Exception e) {
            throw new FalhaWhatsApp("Não foi possível falar com a Meta agora. Tente novamente em instantes.");
        }
    }

    private static String mensagemDaMeta(WebClientResponseException e) {
        try {
            JsonNode erro = JSON.readTree(e.getResponseBodyAsString()).path("error");
            String detalhe = erro.path("error_data").path("details").asText("");
            String msg = erro.path("message").asText("");
            if (e.getStatusCode().value() == 401 || erro.path("code").asInt() == 190) return "Token inválido ou expirado. Gere um token permanente na Meta e conecte de novo.";
            String texto = !detalhe.isBlank() ? detalhe : !msg.isBlank() ? msg : "erro " + e.getStatusCode().value();
            return "A Meta recusou: " + texto;
        } catch (Exception ignored) {
            return "A Meta recusou a solicitação (erro " + e.getStatusCode().value() + ").";
        }
    }

    private static String sufixo(String telefone) {
        String d = telefone == null ? "" : telefone.replaceAll("\\D", "");
        return d.length() > 4 ? d.substring(d.length() - 4) : d;
    }
}
