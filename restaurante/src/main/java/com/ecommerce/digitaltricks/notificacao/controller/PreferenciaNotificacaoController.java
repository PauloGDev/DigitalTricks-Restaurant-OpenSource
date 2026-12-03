package com.ecommerce.digitaltricks.notificacao.controller;

import com.ecommerce.digitaltricks.notificacao.service.PreferenciaNotificacaoService;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * Preferências de aviso ao cliente. As rotas ficam sob /api/empresas/{empresaId}, então o
 * {@code EmpresaAccessInterceptor} exige vínculo para ler e papel de gestão para alterar.
 */
@RestController
@RequestMapping("/api/empresas/{empresaId}/notificacoes/preferencias")
public class PreferenciaNotificacaoController {
    private final PreferenciaNotificacaoService preferencias;

    public PreferenciaNotificacaoController(PreferenciaNotificacaoService preferencias) { this.preferencias = preferencias; }

    @GetMapping
    public Map<String, Object> obter(@PathVariable Long empresaId) { return preferencias.paraTela(empresaId); }

    @PutMapping
    public Map<String, Object> salvar(@PathVariable Long empresaId, @RequestBody PreferenciaNotificacaoService.Dados dados) {
        return preferencias.salvar(empresaId, dados);
    }
}
