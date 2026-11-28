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

    public WhatsAppWebhookController(WhatsAppService whatsappService) {
        this.whatsappService = whatsappService;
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
        whatsappService.processWebhook(payload);
        return ResponseEntity.ok().build();
    }
}
