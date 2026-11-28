package com.ecommerce.digitaltricks.shared.security;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
public final class WebhookSignatures {
    private WebhookSignatures() {}
    public static boolean matches(String secret, byte[] payload, String signature) {
        if (secret == null || secret.isBlank() || signature == null) return false;
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            return MessageDigest.isEqual(mac.doFinal(payload), HexFormat.of().parseHex(signature));
        } catch (Exception e) { return false; }
    }
    public static boolean mercadoPago(String secret, String dataId, String requestId, String signature) {
        if (dataId == null || requestId == null || signature == null) return false;
        String ts = null, hash = null;
        for (String part : signature.split(",")) {
            String[] kv = part.trim().split("=", 2);
            if (kv.length == 2 && kv[0].equals("ts")) ts=kv[1];
            if (kv.length == 2 && kv[0].equals("v1")) hash=kv[1];
        }
        if (ts == null || !ts.matches("[0-9]{10,13}")) return false;
        String manifest="id:"+dataId.toLowerCase(java.util.Locale.ROOT)+";request-id:"+requestId+";ts:"+ts+";";
        return matches(secret,manifest.getBytes(StandardCharsets.UTF_8),hash);
    }
}
