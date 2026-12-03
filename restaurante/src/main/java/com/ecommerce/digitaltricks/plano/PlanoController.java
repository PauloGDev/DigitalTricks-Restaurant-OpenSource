package com.ecommerce.digitaltricks.plano;

import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import java.util.Map;

@RestController
@RequestMapping("/api/empresas/{empresaId}/plano")
public class PlanoController {
    private final PlanoService planos;
    public PlanoController(PlanoService planos) { this.planos = planos; }
    @GetMapping public Map<String, Object> ver(@PathVariable Long empresaId, Authentication auth) { return planos.resumo(empresaId, auth.getName()); }
    @PutMapping public Map<String, Object> escolher(@PathVariable Long empresaId, @RequestBody Map<String, String> pedido, Authentication auth) {
        return planos.escolher(empresaId, auth.getName(), pedido.get("plano"), pedido.get("ciclo"));
    }
    @DeleteMapping("/solicitacao") public Map<String, Object> cancelar(@PathVariable Long empresaId, Authentication auth) { return planos.cancelarSolicitacao(empresaId, auth.getName()); }
}
