package com.ecommerce.digitaltricks.notificacao.controller;

import com.ecommerce.digitaltricks.admin.repository.UsuarioRepository;
import com.ecommerce.digitaltricks.notificacao.service.AvisoPainelService;
import com.ecommerce.digitaltricks.shared.security.EmpresaAccessService;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/**
 * Sino do painel: avisos da pessoa logada nesta loja. O {@code EmpresaAccessInterceptor} exige
 * vínculo com a loja; cada um só vê e altera os próprios avisos.
 */
@RestController
@RequestMapping("/api/empresas/{empresaId}/notificacoes/painel")
public class AvisoPainelController {
    public record Leitura(List<String> chaves) {}

    private final AvisoPainelService avisos;
    private final UsuarioRepository usuarios;
    private final EmpresaAccessService access;

    public AvisoPainelController(AvisoPainelService avisos, UsuarioRepository usuarios, EmpresaAccessService access) {
        this.avisos = avisos; this.usuarios = usuarios; this.access = access;
    }

    @GetMapping
    public Map<String, Object> listar(@PathVariable Long empresaId, Authentication auth) {
        return avisos.listar(usuario(auth, empresaId), empresaId);
    }

    @PostMapping("/lidas")
    public Map<String, Object> marcarLidas(@PathVariable Long empresaId, @RequestBody(required = false) Leitura corpo, Authentication auth) {
        Long usuarioId = usuario(auth, empresaId);
        avisos.marcarLidas(usuarioId, empresaId, corpo == null ? null : corpo.chaves());
        return avisos.listar(usuarioId, empresaId);
    }

    @DeleteMapping
    public void limpar(@PathVariable Long empresaId, Authentication auth) { avisos.limpar(usuario(auth, empresaId), empresaId); }

    private Long usuario(Authentication auth, Long empresaId) {
        access.exigirVinculo(auth.getName(), empresaId);
        return usuarios.findByUsername(auth.getName()).orElseThrow().getId();
    }
}
