package com.ecommerce.digitaltricks.mesa.controller;

import com.ecommerce.digitaltricks.admin.enums.PapelEmpresa;
import com.ecommerce.digitaltricks.mesa.service.MesaService;
import com.ecommerce.digitaltricks.shared.security.EmpresaAccessService;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/**
 * Mesas no painel da loja. O {@code EmpresaAccessInterceptor} exige vínculo para ler e para atender
 * chamados, e papel de gestão (dono ou gerente) para cadastrar, remover e fechar a conta.
 */
@RestController
@RequestMapping("/api/empresas/{empresaId}/mesas")
public class MesaController {
    public record NovasMesas(Integer quantidade, Integer numero) {}
    public record Fechamento(String formaPagamento) {}
    public record Transferencia(Integer destino, List<Long> pedidoIds) {}

    private final MesaService mesas;
    private final EmpresaAccessService access;

    public MesaController(MesaService mesas, EmpresaAccessService access) { this.mesas = mesas; this.access = access; }

    @GetMapping
    public List<Map<String, Object>> listar(@PathVariable Long empresaId, Authentication auth) {
        exigirEquipe(auth, empresaId);
        return mesas.listar(empresaId);
    }

    @GetMapping("/{numero}")
    public Map<String, Object> conta(@PathVariable Long empresaId, @PathVariable int numero, Authentication auth) {
        exigirEquipe(auth, empresaId);
        return mesas.conta(empresaId, numero);
    }

    @PostMapping
    public List<Map<String, Object>> criar(@PathVariable Long empresaId, @RequestBody NovasMesas corpo) {
        return mesas.criar(empresaId, corpo == null ? null : corpo.quantidade(), corpo == null ? null : corpo.numero());
    }

    @DeleteMapping("/{numero}")
    public void remover(@PathVariable Long empresaId, @PathVariable int numero) { mesas.remover(empresaId, numero); }

    @PostMapping("/{numero}/atender-chamado")
    public Map<String, Object> atender(@PathVariable Long empresaId, @PathVariable int numero, Authentication auth) {
        exigirEquipe(auth, empresaId);
        return mesas.atenderChamado(empresaId, numero);
    }

    @PostMapping("/{numero}/fechar-conta")
    public Map<String, Object> fechar(@PathVariable Long empresaId, @PathVariable int numero, @RequestBody(required = false) Fechamento corpo, Authentication auth) {
        return mesas.fecharConta(empresaId, numero, corpo == null ? null : corpo.formaPagamento(), auth.getName());
    }

    @PostMapping("/{numero}/transferir")
    public Map<String, Object> transferir(@PathVariable Long empresaId, @PathVariable int numero, @RequestBody Transferencia corpo, Authentication auth) {
        exigirEquipe(auth, empresaId);
        return mesas.transferir(empresaId, numero, corpo == null ? null : corpo.destino(), corpo == null ? null : corpo.pedidoIds(), auth.getName());
    }

    /** Entregador não atende mesa. */
    private void exigirEquipe(Authentication auth, Long empresaId) {
        var vinculo = access.exigirVinculo(auth.getName(), empresaId);
        if (vinculo.getPapel() == PapelEmpresa.ENTREGADOR) throw new AccessDeniedException("Mesas disponíveis para dono, gerente e atendente");
    }
}
