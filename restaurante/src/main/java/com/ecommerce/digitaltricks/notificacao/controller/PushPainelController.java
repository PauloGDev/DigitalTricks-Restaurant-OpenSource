package com.ecommerce.digitaltricks.notificacao.controller;

import com.ecommerce.digitaltricks.admin.enums.PapelEmpresa;
import com.ecommerce.digitaltricks.shared.security.EmpresaAccessService;
import com.ecommerce.digitaltricks.notificacao.service.PushPainelService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import java.util.*;

@RestController
@RequestMapping("/api/empresas/{empresaId}/notificacoes/painel/push")
public class PushPainelController {
    public record Inscricao(@NotBlank @Size(max=2048) String endpoint,@NotNull @Size(max=5) Set<String> categorias) {}
    public record Remocao(@NotBlank @Size(max=2048) String endpoint) {}
    private final EmpresaAccessService access;private final PushPainelService push;
    public PushPainelController(EmpresaAccessService access,PushPainelService push) { this.access=access;this.push=push; }
    Long usuario(Authentication auth,Long empresa) {
        var v=access.exigirVinculo(auth.getName(),empresa);
        if(v.getPapel()==PapelEmpresa.ENTREGADOR) throw new AccessDeniedException("Avisos do painel disponíveis para a equipe do salão.");
        return v.getUsuario().getId();
    }
    @GetMapping public Map<String,Object> config(@PathVariable Long empresaId,Authentication auth) { usuario(auth,empresaId);return push.config(); }
    @PutMapping public void salvar(@PathVariable Long empresaId,@Valid @RequestBody Inscricao body,Authentication auth) { push.salvar(usuario(auth,empresaId),empresaId,body.endpoint(),body.categorias()); }
    @DeleteMapping public void remover(@PathVariable Long empresaId,@Valid @RequestBody Remocao body,Authentication auth) { push.remover(usuario(auth,empresaId),empresaId,body.endpoint()); }
}
