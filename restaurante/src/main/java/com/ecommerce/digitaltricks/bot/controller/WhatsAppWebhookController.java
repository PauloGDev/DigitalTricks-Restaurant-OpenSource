package com.ecommerce.digitaltricks.bot.controller;

import com.ecommerce.digitaltricks.bot.service.WhatsAppService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/webhooks/whatsapp")
public class WhatsAppWebhookController {

    @Value("${whatsapp.verify.token}")
    private String verifyToken;
    @Value("${whatsapp.app-secret:}")
    private String appSecret;

    private final WhatsAppService whatsappService;
    private final org.springframework.core.task.TaskExecutor fila;

    public WhatsAppWebhookController(WhatsAppService whatsappService,
                                     @org.springframework.beans.factory.annotation.Qualifier("filaWebhookWhatsapp") org.springframework.core.task.TaskExecutor fila) {
        this.whatsappService = whatsappService;
        this.fila = fila;
    }

    @GetMapping
    public ResponseEntity<String> verify(
            @RequestParam("hub.mode") String mode,
            @RequestParam("hub.verify_token") String token,
            @RequestParam("hub.challenge") String challenge
    ) {
        if ("subscribe".equals(mode) && !verifyToken.isBlank() && verifyToken.equals(token)) {
            return ResponseEntity.ok(challenge);
        }
        return ResponseEntity.status(403).build();
    }

    @PostMapping
    public ResponseEntity<Void> receive(@RequestBody byte[] raw, @RequestHeader(value="X-Hub-Signature-256", required=false) String signature) throws java.io.IOException {
        if (signature == null || !signature.startsWith("sha256=") || !com.ecommerce.digitaltricks.shared.security.WebhookSignatures.matches(appSecret,raw,signature.substring(7)))
            return ResponseEntity.status(401).build();
        Map<String,Object> payload = new com.fasterxml.jackson.databind.ObjectMapper().readValue(raw, new com.fasterxml.jackson.core.type.TypeReference<Map<String,Object>>() {});
        // Responde na hora para a Meta; o bot processa na fila (uma mensagem por vez, na ordem de chegada).
        try {
            fila.execute(() -> whatsappService.processWebhook(payload));
        } catch (org.springframework.core.task.TaskRejectedException e) {
            return ResponseEntity.status(503).build(); // fila cheia: a Meta tenta de novo
        }
        return ResponseEntity.ok().build();
    }
}
