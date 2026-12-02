package com.ecommerce.digitaltricks.shared.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.Cipher;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.HexFormat;

/**
 * Cifra segredos de terceiros guardados no banco (ex.: token do WhatsApp da loja) com AES-256-GCM.
 *
 * <p>A chave vem de {@code APP_SECRETS_KEY} (32 bytes em Base64). Sem ela, é derivada do segredo do JWT,
 * o que funciona, mas faz os segredos dependerem dele: defina {@code APP_SECRETS_KEY} em produção.
 * Valores sem o prefixo {@code v1:} são tratados como texto puro (registros antigos).</p>
 */
@Component
public class CifraSegredos {
    private static final String PREFIXO = "v1:";
    private static final SecureRandom ALEATORIO = new SecureRandom();
    private final SecretKeySpec chave;
    private final SecretKeySpec chaveHmac;

    public CifraSegredos(@Value("${app.secrets-key:}") String chaveBase64, @Value("${jwt.secret:}") String jwtSecret) {
        byte[] bytes;
        try {
            bytes = chaveBase64 != null && !chaveBase64.isBlank()
                    ? Base64.getDecoder().decode(chaveBase64.trim())
                    : MessageDigest.getInstance("SHA-256").digest(("geste-segredos:" + jwtSecret).getBytes(StandardCharsets.UTF_8));
        } catch (GeneralSecurityException e) { throw new IllegalStateException(e); }
        if (bytes.length != 32) throw new IllegalStateException("APP_SECRETS_KEY deve ter 32 bytes em Base64.");
        this.chave = new SecretKeySpec(bytes, "AES");
        this.chaveHmac = new SecretKeySpec(bytes, "HmacSHA256");
    }

    public String cifrar(String texto) {
        if (texto == null) return null;
        try {
            byte[] iv = new byte[12];
            ALEATORIO.nextBytes(iv);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, chave, new GCMParameterSpec(128, iv));
            byte[] cifrado = cipher.doFinal(texto.getBytes(StandardCharsets.UTF_8));
            return PREFIXO + Base64.getEncoder().encodeToString(ByteBuffer.allocate(iv.length + cifrado.length).put(iv).put(cifrado).array());
        } catch (GeneralSecurityException e) { throw new IllegalStateException("Falha ao cifrar segredo", e); }
    }

    public String abrir(String valor) {
        if (valor == null || !valor.startsWith(PREFIXO)) return valor;
        try {
            byte[] dados = Base64.getDecoder().decode(valor.substring(PREFIXO.length()));
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, chave, new GCMParameterSpec(128, dados, 0, 12));
            return new String(cipher.doFinal(dados, 12, dados.length - 12), StandardCharsets.UTF_8);
        } catch (GeneralSecurityException | IllegalArgumentException e) {
            throw new IllegalStateException("Não foi possível abrir o segredo guardado. A chave APP_SECRETS_KEY mudou?", e);
        }
    }

    /** HMAC-SHA256 em hexadecimal: para guardar códigos curtos (ex.: código de recuperação) sem o valor original. */
    public String hmac(String texto) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(chaveHmac);
            return HexFormat.of().formatHex(mac.doFinal(texto.getBytes(StandardCharsets.UTF_8)));
        } catch (GeneralSecurityException e) { throw new IllegalStateException(e); }
    }
}
