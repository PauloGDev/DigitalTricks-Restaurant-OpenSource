package com.ecommerce.digitaltricks.plano;

import com.ecommerce.digitaltricks.admin.repository.EmpresaRepository;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.HandlerMapping;
import java.util.List;
import java.util.Map;

/**
 * Recusa no servidor as rotas de recursos fora do plano da unidade (a tela também esconde, mas não é a garantia).
 * Roda depois do {@code EmpresaAccessInterceptor}: o vínculo já foi conferido.
 */
@Component
public class PlanoInterceptor implements HandlerInterceptor {
    private record Regra(String prefixo, String variavel, boolean slug, Recurso recurso) {}
    private static final List<Regra> REGRAS = List.of(
            new Regra("/api/empresas/{empresaId}/mesas", "empresaId", false, Recurso.MESAS),
            new Regra("/api/public/restaurantes/{slug}/mesas", "slug", true, Recurso.MESAS),
            new Regra("/api/empresas/{empresaId}/atendimento", "empresaId", false, Recurso.WHATSAPP),
            new Regra("/api/empresas/{empresaId}/whatsapp", "empresaId", false, Recurso.WHATSAPP),
            new Regra("/api/admin/empresas/{empresaId}/fidelidade", "empresaId", false, Recurso.FIDELIDADE),
            new Regra("/api/admin/empresas/{empresaId}/niveis-fidelidade", "empresaId", false, Recurso.FIDELIDADE),
            new Regra("/api/admin/empresas/{empresaId}/recompensas-fidelidade", "empresaId", false, Recurso.FIDELIDADE));
    private final PlanoService planos; private final EmpresaRepository empresas;
    public PlanoInterceptor(PlanoService planos, EmpresaRepository empresas) { this.planos = planos; this.empresas = empresas; }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        if (!(request.getAttribute(HandlerMapping.BEST_MATCHING_PATTERN_ATTRIBUTE) instanceof String rota)) return true;
        @SuppressWarnings("unchecked")
        Map<String, String> vars = (Map<String, String>) request.getAttribute(HandlerMapping.URI_TEMPLATE_VARIABLES_ATTRIBUTE);
        if (vars == null) return true;
        for (Regra r : REGRAS) {
            if (!rota.equals(r.prefixo()) && !rota.startsWith(r.prefixo() + "/")) continue;
            String valor = vars.get(r.variavel());
            if (valor == null) return true;
            Long empresaId = r.slug() ? empresas.findBySlugIgnoreCase(valor).map(e -> e.getId()).orElse(null) : Long.valueOf(valor);
            if (empresaId != null) planos.exigir(empresaId, r.recurso());
            return true;
        }
        return true;
    }
}
