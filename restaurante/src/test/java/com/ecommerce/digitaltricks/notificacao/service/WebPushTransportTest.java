package com.ecommerce.digitaltricks.notificacao.service;

import org.junit.jupiter.api.Test;
import io.jsonwebtoken.Jwts;
import java.security.*;
import java.security.interfaces.ECPublicKey;
import java.security.spec.ECGenParameterSpec;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;

class WebPushTransportTest {
    @Test void assinaVapidSemPayloadNemDadosDoCliente() throws Exception {
        var gen=KeyPairGenerator.getInstance("EC");gen.initialize(new ECGenParameterSpec("secp256r1"));var pair=gen.generateKeyPair();
        var pub=(ECPublicKey)pair.getPublic();byte[] raw=new byte[65];raw[0]=4;
        byte[] x=pub.getW().getAffineX().toByteArray(),y=pub.getW().getAffineY().toByteArray();
        System.arraycopy(x,Math.max(0,x.length-32),raw,33-Math.min(32,x.length),Math.min(32,x.length));
        System.arraycopy(y,Math.max(0,y.length-32),raw,65-Math.min(32,y.length),Math.min(32,y.length));
        var b64=Base64.getUrlEncoder().withoutPadding();String chave=b64.encodeToString(raw);
        var transport=new WebPushTransport(true,chave,b64.encodeToString(pair.getPrivate().getEncoded()),"https://www.digitaltricks.com.br");
        var req=transport.requisicao("https://fcm.googleapis.com/fcm/send/endpoint-teste");
        assertEquals(0,req.bodyPublisher().orElseThrow().contentLength());
        assertEquals("300",req.headers().firstValue("TTL").orElseThrow());
        String auth=req.headers().firstValue("Authorization").orElseThrow();
        String jwt=auth.substring("vapid t=".length(),auth.indexOf(", k="));
        var claims=Jwts.parserBuilder().setSigningKey(pair.getPublic()).build().parseClaimsJws(jwt).getBody();
        assertEquals("https://fcm.googleapis.com",claims.getAudience());assertEquals("https://www.digitaltricks.com.br",claims.getSubject());
        assertTrue(claims.getExpiration().after(new Date()));assertEquals(3,claims.size());assertTrue(auth.endsWith(", k="+chave));
    }
    @Test void bloqueiaSsrfPortasUsuariosEHostsParecidos() {
        for(String endpoint:List.of("http://fcm.googleapis.com/a","https://127.0.0.1/a","https://fcm.googleapis.com.evil.test/a","https://fcm.googleapis.com:8443/a","https://u@fcm.googleapis.com/a","https://web.push.apple.com/a#x","https://localhost/a"))
            assertThrows(IllegalArgumentException.class,()->WebPushTransport.validarEndpoint(endpoint),endpoint);
        for(String host:List.of("fcm.googleapis.com","updates.push.services.mozilla.com","web.push.apple.com"))
            assertEquals(host,WebPushTransport.validarEndpoint("https://"+host+"/teste").getHost());
    }
    @Test void semConfiguracaoNaoAnunciaDisponibilidade() {
        assertFalse(new WebPushTransport(false,"","","https://www.digitaltricks.com.br").disponivel());
        assertThrows(IllegalStateException.class,()->new WebPushTransport(true,"invalida","invalida","https://www.digitaltricks.com.br"));
    }
}
