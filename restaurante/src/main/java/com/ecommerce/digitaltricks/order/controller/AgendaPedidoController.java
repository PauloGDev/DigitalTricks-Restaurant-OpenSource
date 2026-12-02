package com.ecommerce.digitaltricks.order.controller;

import com.ecommerce.digitaltricks.admin.repository.EmpresaRepository;
import com.ecommerce.digitaltricks.order.service.AgendaPedidoService;
import com.ecommerce.digitaltricks.shared.exception.NotFoundException;
import org.springframework.web.bind.annotation.*;
import java.time.Instant;
import java.util.Map;

@RestController
public class AgendaPedidoController {
    private final EmpresaRepository empresas;
    private final AgendaPedidoService agenda;
    public AgendaPedidoController(EmpresaRepository empresas, AgendaPedidoService agenda) { this.empresas=empresas; this.agenda=agenda; }
    @GetMapping("/api/public/restaurantes/{slug}/agendamentos")
    public Map<String,Object> listar(@PathVariable String slug) {
        var empresa = empresas.findBySlugIgnoreCase(slug).orElseThrow(() -> new NotFoundException("Restaurante não encontrado"));
        return Map.of("fuso", agenda.fuso(), "horarios", agenda.listar(empresa, Instant.now()));
    }
}
