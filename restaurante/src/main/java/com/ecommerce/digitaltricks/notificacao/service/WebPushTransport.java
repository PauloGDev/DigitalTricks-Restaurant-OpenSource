package com.ecommerce.digitaltricks.notificacao.service;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.SignatureAlgorithm;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import java.net.URI;
import java.net.http.*;
import java.security.*;
import java.security.spec.*;
import java.security.interfaces.ECPrivateKey;
import java.math.BigInteger;
import java.time.*;
import java.util.*;

/** RFC 8030/8292: sinal sem payload; a notificação não contém dados pessoais. */
@Component
public class WebPushTransport {
    private final PrivateKey privateKey;
    private final String publicKey, subject;
    private final HttpClient http=HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).followRedirects(HttpClient.Redirect.NEVER).build();

    public WebPushTransport(@Value("${push.enabled:false}") boolean enabled,
            @Value("${push.public-key:}") String publicKey, @Value("${push.private-key:}") String privateKey,
            @Value("${push.subject:https://www.digitaltricks.com.br}") String subject) {
        this.publicKey=publicKey; this.subject=subject;
        if (!enabled) { this.privateKey=null; return; }
        try {
            var factory=KeyFactory.getInstance("EC");
            this.privateKey=factory.generatePrivate(new PKCS8EncodedKeySpec(Base64.getUrlDecoder().decode(privateKey)));
            byte[] raw=Base64.getUrlDecoder().decode(publicKey);
            if(raw.length!=65 || raw[0]!=4 || !(((ECPrivateKey)this.privateKey).getParams().getOrder().bitLength()==256)) throw new GeneralSecurityException();
            var params=AlgorithmParameters.getInstance("EC"); params.init(new ECGenParameterSpec("secp256r1"));
            var point=new ECPoint(new BigInteger(1,Arrays.copyOfRange(raw,1,33)),new BigInteger(1,Arrays.copyOfRange(raw,33,65)));
            var pub=factory.generatePublic(new ECPublicKeySpec(point,params.getParameterSpec(ECParameterSpec.class)));
            var sig=Signature.getInstance("SHA256withECDSA"); sig.initSign(this.privateKey); sig.update(new byte[]{1}); byte[] signed=sig.sign();
            sig.initVerify(pub); sig.update(new byte[]{1}); if(!sig.verify(signed)) throw new GeneralSecurityException();
            URI contact=URI.create(subject); if(!Set.of("https","mailto").contains(contact.getScheme())) throw new GeneralSecurityException();
        } catch(Exception e) { throw new IllegalStateException("Configuração VAPID inválida; confira as chaves push do servidor."); }
    }
    public boolean disponivel() { return privateKey!=null; }
    public String chavePublica() { return disponivel()?publicKey:""; }
    public static URI validarEndpoint(String endpoint) {
        try {
            URI u=URI.create(endpoint);
            String host=u.getHost();
            if(endpoint.length()>2048 || !"https".equals(u.getScheme()) || u.getPort()!=-1 || u.getUserInfo()!=null || u.getFragment()!=null
                    || !Set.of("fcm.googleapis.com","updates.push.services.mozilla.com","web.push.apple.com").contains(host)
                    || u.getRawPath()==null || u.getRawPath().length()<2) throw new IllegalArgumentException();
            return u;
        } catch(Exception e) { throw new IllegalArgumentException("Endereço de push não suportado."); }
    }
    HttpRequest requisicao(String endpoint) {
        URI uri=validarEndpoint(endpoint);
        String jwt=Jwts.builder().setAudience("https://"+uri.getHost()).setSubject(subject)
                .setExpiration(Date.from(Instant.now().plus(Duration.ofHours(1)))).signWith(privateKey,SignatureAlgorithm.ES256).compact();
        return HttpRequest.newBuilder(uri).timeout(Duration.ofSeconds(8))
                .header("Authorization","vapid t="+jwt+", k="+publicKey).header("TTL","300").header("Urgency","normal")
                .POST(HttpRequest.BodyPublishers.noBody()).build();
    }
    public int enviar(String endpoint) throws Exception {
        if(!disponivel()) throw new IllegalStateException("Push não configurado");
        return http.send(requisicao(endpoint),HttpResponse.BodyHandlers.discarding()).statusCode();
    }
}
