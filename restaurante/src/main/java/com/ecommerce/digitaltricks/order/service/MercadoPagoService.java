package com.ecommerce.digitaltricks.order.service;

import org.apache.hc.client5.http.config.RequestConfig;
import org.apache.hc.client5.http.impl.classic.CloseableHttpClient;
import org.apache.hc.client5.http.impl.classic.HttpClients;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.web.client.RestTemplateBuilder;
import org.springframework.http.*;
import org.springframework.http.client.HttpComponentsClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.*;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
/**
 * Cliente HTTP para a API do Mercado Pago.
 *
 * <p>Isola construcao de headers, idempotencia, timeouts e tratamento de erro
 * para que o restante do dominio de pedidos nao precise conhecer detalhes da
 * integracao externa.</p>
 */
public class MercadoPagoService {

    private static final Logger log = LoggerFactory.getLogger(MercadoPagoService.class);
    private static final String BASE = "https://api.mercadopago.com";

    private final RestTemplate rest;

    @Value("${mp.accessToken}")
    private String fallbackAccessToken;

    /**
     * Conta global da plataforma como recebedora quando o restaurante não conectou o Mercado Pago.
     * Desligada por padrão: sem isso, o dinheiro de um restaurante caía na conta da plataforma sem aviso.
     * Ligar (MP_PERMITIR_CONTA_GLOBAL=true) só em sandbox ou quando a plataforma repassa os valores por contrato.
     */
    @Value("${mp.permitir-conta-global:false}")
    private boolean permitirContaGlobal;

    /** Mensagem exibida ao cliente quando a loja não pode receber online. */
    public static final String SEM_PAGAMENTO_ONLINE =
            "Este restaurante ainda não aceita pagamento online. Escolha pagar na entrega ou na retirada.";

    /** Indica se o restaurante pode receber PIX/cartão: conta própria conectada ou conta global autorizada. */
    public boolean recebeOnline(String restauranteToken) {
        if (restauranteToken != null && !restauranteToken.isBlank()) return true;
        return usaContaGlobal(restauranteToken);
    }

    public boolean usaContaGlobal(String restauranteToken) {
        return (restauranteToken == null || restauranteToken.isBlank())
                && permitirContaGlobal && fallbackAccessToken != null && !fallbackAccessToken.isBlank();
    }

    /**
     * Mesma tentativa com o mesmo cartão gera a mesma chave: duplo clique, reenvio do navegador ou retry de rede
     * não criam uma segunda cobrança. Um novo cartão (novo token do Brick) gera nova chave e permite nova tentativa.
     */
    static String chaveIdempotenciaCartao(String externalReference, String cardToken) {
        try {
            byte[] hash = java.security.MessageDigest.getInstance("SHA-256")
                    .digest(cardToken.getBytes(java.nio.charset.StandardCharsets.UTF_8));
            return "card-" + externalReference + "-" + java.util.HexFormat.of().formatHex(hash, 0, 12);
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    public MercadoPagoService(RestTemplateBuilder builder) {
        int connectTimeoutMs = (int) Duration.ofSeconds(8).toMillis();
        int responseTimeoutMs = (int) Duration.ofSeconds(20).toMillis();

        RequestConfig config = RequestConfig.custom()
                .setConnectTimeout(connectTimeoutMs, java.util.concurrent.TimeUnit.MILLISECONDS)
                .setResponseTimeout(responseTimeoutMs, java.util.concurrent.TimeUnit.MILLISECONDS)
                .build();

        CloseableHttpClient client = HttpClients.custom()
                .setDefaultRequestConfig(config)
                .build();

        HttpComponentsClientHttpRequestFactory factory = new HttpComponentsClientHttpRequestFactory(client);

        this.rest = builder
                .requestFactory(() -> factory)
                .build();
    }

    private HttpHeaders headers(String accessToken, String idempotencyKey) {
        HttpHeaders h = new HttpHeaders();
        h.setContentType(MediaType.APPLICATION_JSON);
        h.setAccept(List.of(MediaType.APPLICATION_JSON));
        h.setBearerAuth(accessToken);

        // Operacoes de pagamento precisam de idempotencia para evitar cobranca
        // duplicada em retries de rede ou reenvio do frontend.
        if (idempotencyKey != null && !idempotencyKey.isBlank()) {
            h.set("X-Idempotency-Key", idempotencyKey);
        }
        return h;
    }

    private RuntimeException mpError(String action, HttpStatusCode status, String body) {
        return new RuntimeException("MercadoPago API error (" + action + "): HTTP " + status + " - " + body);
    }

    private String resolveToken(String restauranteToken) {
        // Credencial do restaurante sempre tem prioridade. A conta da plataforma só é usada
        // quando explicitamente autorizada (mp.permitir-conta-global).
        if (restauranteToken != null && !restauranteToken.isBlank()) return restauranteToken;
        if (usaContaGlobal(restauranteToken)) return fallbackAccessToken;
        throw new IllegalStateException(SEM_PAGAMENTO_ONLINE);
    }

    @SuppressWarnings("rawtypes")
    private Map<String, Object> exchangeForMap(String url, HttpMethod method, Object requestBody,
                                                String accessToken, String idemKey, String action) {
        try {
            HttpEntity<?> req = (requestBody == null)
                    ? new HttpEntity<>(headers(accessToken, idemKey))
                    : new HttpEntity<>(requestBody, headers(accessToken, idemKey));

            ResponseEntity<Map> resp = rest.exchange(url, method, req, Map.class);

            if (!resp.getStatusCode().is2xxSuccessful() || resp.getBody() == null) {
                throw mpError(action, resp.getStatusCode(), String.valueOf(resp.getBody()));
            }

            return (Map<String, Object>) resp.getBody();

        } catch (HttpStatusCodeException e) {
            log.error("MercadoPago API error ({}): HTTP {} - {}", action, e.getStatusCode(), e.getResponseBodyAsString());
            throw mpError(action, e.getStatusCode(), e.getResponseBodyAsString());
        } catch (ResourceAccessException e) {
            throw new RuntimeException("Falha de rede ao chamar MercadoPago (" + action + "): " + e.getMessage(), e);
        } catch (RestClientException e) {
            throw new RuntimeException("Erro ao chamar MercadoPago (" + action + "): " + e.getMessage(), e);
        }
    }

    public Map<String, Object> criarPix(String externalReference, String description,
                                        BigDecimal value, String email, String cpf) {
        return criarPix(null, externalReference, description, value, email, cpf);
    }

    public Map<String, Object> criarPix(String restauranteAccessToken,
                                        String externalReference, String description,
                                        BigDecimal value, String email, String cpf) {
        return criarPix(restauranteAccessToken, externalReference, description, value, email, cpf, null);
    }

    /**
     * @param tentativa identifica a tentativa de PIX do pedido. A mesma tentativa reaproveita a cobrança
     *                  (idempotência); uma nova (ex.: após PIX expirado ou recusado) gera outro QR code.
     */
    public Map<String, Object> criarPix(String restauranteAccessToken,
                                        String externalReference, String description,
                                        BigDecimal value, String email, String cpf, String tentativa) {
        if (externalReference == null || externalReference.isBlank()) throw new IllegalArgumentException("externalReference obrigatório");
        if (description == null || description.isBlank()) throw new IllegalArgumentException("description obrigatória");
        if (value == null || value.compareTo(BigDecimal.ZERO) <= 0) throw new IllegalArgumentException("value deve ser > 0");
        if (email == null || email.isBlank()) throw new IllegalArgumentException("email obrigatório");
        if (cpf == null || cpf.isBlank()) throw new IllegalArgumentException("cpf obrigatório");

        String cpfDigits = cpf.replaceAll("\\D", "");
        String token = resolveToken(restauranteAccessToken);

        Map<String, Object> payer = Map.of(
                "email", email,
                "identification", Map.of("type", "CPF", "number", cpfDigits)
        );

        Map<String, Object> body = new HashMap<>();
        body.put("transaction_amount", value.setScale(2, RoundingMode.HALF_UP));
        body.put("description", description);
        body.put("payment_method_id", "pix");
        body.put("payer", payer);
        body.put("external_reference", externalReference);

        String idemKey = "pix-" + externalReference + (tentativa == null || tentativa.isBlank() ? "" : "-" + tentativa);
        log.info("Criando PIX MP externalReference={} amount={} payerEmail={}", externalReference, value, email);

        return exchangeForMap(
                BASE + "/v1/payments", HttpMethod.POST, body, token, idemKey, "criarPix");
    }

    public Map<String, Object> criarCartao(String externalReference, String description, double value,
                                           String token, int installments, String paymentMethodId,
                                           String email, String cpf) {
        return criarCartao(null, externalReference, description, value, token, installments, paymentMethodId, email, cpf, null);
    }

    public Map<String, Object> criarCartao(String restauranteAccessToken,
                                           String externalReference, String description, double value,
                                           String token, int installments, String paymentMethodId,
                                           String email, String cpf, String paymentTypeId) {
        return criarCartao(restauranteAccessToken, externalReference, description, value,
                token, installments, paymentMethodId, email, cpf, paymentTypeId, email, null, null, null);
    }

    public Map<String, Object> criarCartaoComItens(String restauranteAccessToken,
                                           String externalReference, String description, double value,
                                           String token, int installments, String paymentMethodId,
                                           String email, String cpf, String paymentTypeId,
                                           String payerEmail, String payerFirstName, String payerLastName,
                                           String payerPhone) {
        return criarCartao(restauranteAccessToken, externalReference, description, value,
                token, installments, paymentMethodId, email, cpf, paymentTypeId,
                payerEmail, payerFirstName, payerLastName, payerPhone);
    }

    public Map<String, Object> criarCartao(String restauranteAccessToken,
                                           String externalReference, String description, double value,
                                           String token, int installments, String paymentMethodId,
                                           String email, String cpf, String paymentTypeId,
                                           String payerEmail, String payerFirstName, String payerLastName,
                                           String payerPhone) {
        if (externalReference == null || externalReference.isBlank()) throw new IllegalArgumentException("externalReference obrigatório");
        if (description == null || description.isBlank()) throw new IllegalArgumentException("description obrigatória");
        if (value <= 0) throw new IllegalArgumentException("value deve ser > 0");
        if (token == null || token.isBlank()) throw new IllegalArgumentException("token obrigatório");
        if (installments < 1) throw new IllegalArgumentException("installments deve ser >= 1");
        if (paymentMethodId == null || paymentMethodId.isBlank()) throw new IllegalArgumentException("paymentMethodId obrigatório");
        if (email == null || email.isBlank()) throw new IllegalArgumentException("email obrigatório");

        String accessToken = resolveToken(restauranteAccessToken);

        // CPF real do comprador (coletado pelo Brick ou informado no pedido). Sem CPF, a identificação é omitida:
        // nunca enviar um CPF fictício.
        Map<String, Object> payer = new HashMap<>();
        payer.put("email", email);
        String cpfDigits = cpf == null ? "" : cpf.replaceAll("\\D", "");
        if (cpfDigits.length() == 11 && !cpfDigits.chars().allMatch(c -> c == cpfDigits.charAt(0))) {
            payer.put("identification", Map.of("type", "CPF", "number", cpfDigits));
        }
        if (payerFirstName != null && !payerFirstName.isBlank()) {
            payer.put("first_name", payerFirstName);
        }
        if (payerLastName != null && !payerLastName.isBlank()) {
            payer.put("last_name", payerLastName);
        }
        if (payerPhone != null && !payerPhone.isBlank()) {
            payer.put("phone", Map.of("number", payerPhone));
        }

        // additional_info com items (obrigatorio pelo MP para aprovar)
        List<Map<String, Object>> additionalItems = List.of(
                Map.of(
                        "id", externalReference,
                        "title", description,
                        "description", "Pedido #" + externalReference,
                        "quantity", 1,
                        "unit_price", value,
                        "category_id", "marketplace"
                )
        );
        Map<String, Object> additionalInfo = Map.of(
                "items", additionalItems
        );

        Map<String, Object> body = new HashMap<>();
        body.put("transaction_amount", value);
        body.put("description", description);
        body.put("statement_descriptor", "Digital Tricks");
        body.put("token", token);
        body.put("installments", installments);
        body.put("payment_method_id", paymentMethodId);
        if (paymentTypeId != null && !paymentTypeId.isBlank()) {
            body.put("payment_type_id", paymentTypeId);
        }
        body.put("payer", payer);
        body.put("external_reference", externalReference);
        // notification_url será definida via env ou fallback
        String notificationUrl = System.getenv("MP_NOTIFICATION_URL");
        if (notificationUrl != null && !notificationUrl.isBlank()) {
            body.put("notification_url", notificationUrl);
        }
        body.put("additional_info", additionalInfo);

        String idemKey = chaveIdempotenciaCartao(externalReference, token);
        log.info("Criando CARTÃO MercadoPago externalReference={} value={} installments={} paymentType={}",
                externalReference, value, installments, paymentTypeId != null ? paymentTypeId : "auto");

        return exchangeForMap(
                BASE + "/v1/payments", HttpMethod.POST, body, accessToken, idemKey, "criarCartao");
    }

    public Map<String, Object> consultarPagamento(String paymentId) {
        return consultarPagamento(null, paymentId);
    }

    public Map<String, Object> consultarPagamento(String restauranteAccessToken, String paymentId) {
        if (paymentId == null || paymentId.isBlank()) throw new IllegalArgumentException("paymentId obrigatório");
        return exchangeForMap(BASE + "/v1/payments/" + paymentId, HttpMethod.GET, null,
                resolveToken(restauranteAccessToken), null, "consultarPagamento");
    }

    /**
     * Retorna o URL de autorização OAuth para conectar conta MP do restaurante.
     */
    public String getAuthorizationUrl(String empresaId) {
        String clientIdMp = getEnvOrConfig("MP_CLIENT_ID");
        String redirectUri = getEnvOrConfig("MP_REDIRECT_URI",
                "http://localhost:8080/api/empresas/mp/callback");
        return String.format(
                "https://auth.mercadopago.com/authorization?response_type=code&client_id=%s&redirect_uri=%s&state=%s",
                clientIdMp, redirectUri, empresaId);
    }

    /**
     * Realiza OAuth com MercadoPago para conectar conta do restaurante.
     */
    @SuppressWarnings("unchecked")
    public Map<String, Object> oauthToken(String authorizationCode) {
        String clientIdMp = getEnvOrConfig("MP_CLIENT_ID");
        String clientSecretMp = getEnvOrConfig("MP_CLIENT_SECRET");
        String redirectUri = getEnvOrConfig("MP_REDIRECT_URI",
                "http://localhost:8080/api/empresas/mp/callback");
        if (clientIdMp == null || clientSecretMp == null) {
            throw new RuntimeException("MP_CLIENT_ID e MP_CLIENT_SECRET devem ser configurados como variaveis de ambiente.");
        }
        try {
            Map<String, String> body = new HashMap<>();
            body.put("grant_type", "authorization_code");
            body.put("client_id", clientIdMp);
            body.put("client_secret", clientSecretMp);
            body.put("code", authorizationCode);
            body.put("redirect_uri", redirectUri);

            ResponseEntity<Map> response = rest.exchange(
                    "https://api.mercadopago.com/oauth/token", HttpMethod.POST,
                    new HttpEntity<>(body, new HttpHeaders() {{ setContentType(MediaType.APPLICATION_JSON); }}), Map.class);

            if (!response.getStatusCode().is2xxSuccessful() || response.getBody() == null) {
                throw new RuntimeException("Falha no OAuth MP: HTTP " + response.getStatusCode());
            }
            return response.getBody();
        } catch (Exception e) {
            throw new RuntimeException("Erro no OAuth do MercadoPago: " + e.getMessage(), e);
        }
    }

    /**
     * Renova o access token do restaurante usando o refresh token.
     */
    @SuppressWarnings("unchecked")
    public Map<String, Object> refreshToken(String refreshToken) {
        String clientIdMp = getEnvOrConfig("MP_CLIENT_ID");
        String clientSecretMp = getEnvOrConfig("MP_CLIENT_SECRET");
        if (clientIdMp == null || clientSecretMp == null) {
            throw new RuntimeException("MP_CLIENT_ID e MP_CLIENT_SECRET devem ser configurados.");
        }
        try {
            Map<String, String> body = new HashMap<>();
            body.put("grant_type", "refresh_token");
            body.put("client_id", clientIdMp);
            body.put("client_secret", clientSecretMp);
            body.put("refresh_token", refreshToken);

            ResponseEntity<Map> response = rest.exchange(
                    "https://api.mercadopago.com/oauth/token", HttpMethod.POST,
                    new HttpEntity<>(body, new HttpHeaders() {{ setContentType(MediaType.APPLICATION_JSON); }}), Map.class);

            if (!response.getStatusCode().is2xxSuccessful() || response.getBody() == null) {
                throw new RuntimeException("Falha ao renovar token MP: HTTP " + response.getStatusCode());
            }
            return response.getBody();
        } catch (Exception e) {
            throw new RuntimeException("Erro ao renovar token MercadoPago: " + e.getMessage(), e);
        }
    }

    @SuppressWarnings("unchecked")
    public String getMpPublicKey(String accessToken) {
        try {
            ResponseEntity<Map> response = rest.exchange(BASE + "/users/me", HttpMethod.GET,
                    new HttpEntity<>(headers(accessToken, null)), Map.class);
            if (response.getStatusCode().is2xxSuccessful() && response.getBody() != null) {
                Map<String, Object> body = response.getBody();
                Map<String, Object> creds = (Map<String, Object>) body.get("credentials");
                if (creds != null) {
                    Object pk = creds.get("public_key");
                    if (pk != null) return String.valueOf(pk);
                }
            }
            return null;
        } catch (Exception e) {
            log.warn("Erro ao buscar public key MP: {}", e.getMessage());
            return null;
        }
    }

    private String getEnvOrConfig(String key) {
        String val = System.getenv(key);
        if (val == null) val = System.getProperty(key);
        return val;
    }

    private String getEnvOrConfig(String key, String defaultValue) {
        String val = getEnvOrConfig(key);
        return val != null ? val : defaultValue;
    }
}
