package com.ecommerce.digitaltricks.bot.controller;

import com.ecommerce.digitaltricks.admin.enums.PapelEmpresa;
import com.ecommerce.digitaltricks.bot.service.AtendimentoService;
import com.ecommerce.digitaltricks.shared.security.EmpresaAccessService;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/** Atendimento pelo WhatsApp no painel: dono, gerente e atendente; entregador não. */
@RestController
@RequestMapping("/api/empresas/{empresaId}/atendimento")
public class AtendimentoController {
    private final AtendimentoService atendimento;
    private final EmpresaAccessService access;

    public AtendimentoController(AtendimentoService atendimento, EmpresaAccessService access) {
        this.atendimento = atendimento;
        this.access = access;
    }

    private String exigirEquipe(Authentication auth, Long empresaId) {
        var vinculo = access.exigirVinculo(auth.getName(), empresaId);
        if (vinculo.getPapel() == PapelEmpresa.ENTREGADOR) throw new AccessDeniedException("Atendimento disponível para dono, gerente e atendente");
        return auth.getName();
    }

    @GetMapping("/conversas")
    public List<Map<String, Object>> conversas(@PathVariable Long empresaId, Authentication auth) {
        exigirEquipe(auth, empresaId);
        return atendimento.listar(empresaId);
    }

    @GetMapping("/conversas/{conversaId}")
    public Map<String, Object> abrir(@PathVariable Long empresaId, @PathVariable Long conversaId, Authentication auth) {
        exigirEquipe(auth, empresaId);
        return atendimento.abrir(empresaId, conversaId);
    }

    @PostMapping("/conversas/{conversaId}/responder")
    public Map<String, Object> responder(@PathVariable Long empresaId, @PathVariable Long conversaId,
                                         @RequestBody Map<String, String> corpo, Authentication auth) {
        return atendimento.responder(empresaId, conversaId, corpo.get("texto"), exigirEquipe(auth, empresaId));
    }

    @PostMapping("/conversas/{conversaId}/assumir")
    public Map<String, Object> assumir(@PathVariable Long empresaId, @PathVariable Long conversaId, Authentication auth) {
        return atendimento.assumir(empresaId, conversaId, exigirEquipe(auth, empresaId));
    }

    @PostMapping("/conversas/{conversaId}/devolver-bot")
    public Map<String, Object> devolverAoBot(@PathVariable Long empresaId, @PathVariable Long conversaId, Authentication auth) {
        exigirEquipe(auth, empresaId);
        return atendimento.devolverAoBot(empresaId, conversaId);
    }
}
