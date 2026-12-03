package com.ecommerce.digitaltricks.mesa.controller;

import com.ecommerce.digitaltricks.mesa.service.MesaService;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * Ações do cliente sentado à mesa (cardápio aberto pelo QR Code): ver a conta, chamar o garçom e pedir a conta.
 * Só valem para mesas cadastradas pela loja; a resposta não traz dados pessoais.
 */
@RestController
@RequestMapping("/api/public/restaurantes/{slug}/mesas/{numero}")
public class MesaPublicaController {
    public record PedidoConta(String formaPagamento, Integer pessoas) {}

    private final MesaService mesas;

    public MesaPublicaController(MesaService mesas) { this.mesas = mesas; }

    @GetMapping("/conta")
    public Map<String, Object> conta(@PathVariable String slug, @PathVariable int numero) { return mesas.contaPublica(slug, numero); }

    @PostMapping("/chamar-garcom")
    public Map<String, Object> chamarGarcom(@PathVariable String slug, @PathVariable int numero) { return mesas.chamarGarcom(slug, numero); }

    @PostMapping("/pedir-conta")
    public Map<String, Object> pedirConta(@PathVariable String slug, @PathVariable int numero, @RequestBody(required = false) PedidoConta corpo) {
        return mesas.pedirConta(slug, numero, corpo == null ? null : corpo.formaPagamento(), corpo == null ? null : corpo.pessoas());
    }
}
