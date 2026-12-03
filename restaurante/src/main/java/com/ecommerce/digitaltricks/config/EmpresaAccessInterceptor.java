package com.ecommerce.digitaltricks.config;
import com.ecommerce.digitaltricks.shared.security.EmpresaAccessService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.HandlerMapping;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * Exige vínculo (leitura) ou gestão (escrita) com a empresa das rotas /api/empresas/{id}/** e /api/admin/empresas/{id}/**.
 * O id é lido do padrão de rota resolvido pelo Spring (valor já decodificado, o mesmo que o controller recebe),
 * e não da URI bruta: "/api/empresas/%31/..." não escapa mais da verificação.
 */
@Component
public class EmpresaAccessInterceptor implements HandlerInterceptor {
    private static final Pattern ROTA_EMPRESA = Pattern.compile("^/api/(?:admin/)?empresas/\\{([^}/:]+)(?::[^}]*)?}(/.*)?$");
    private static final Pattern NUMERICO = Pattern.compile("\\d{1,18}");
    private final EmpresaAccessService access;
    public EmpresaAccessInterceptor(EmpresaAccessService access) { this.access = access; }
    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        Object padrao = request.getAttribute(HandlerMapping.BEST_MATCHING_PATTERN_ATTRIBUTE);
        if (!(padrao instanceof String rota)) return true;
        var match = ROTA_EMPRESA.matcher(rota);
        if (!match.matches()) return true;
        @SuppressWarnings("unchecked")
        Map<String, String> variaveis = (Map<String, String>) request.getAttribute(HandlerMapping.URI_TEMPLATE_VARIABLES_ATTRIBUTE);
        String valor = variaveis == null ? null : variaveis.get(match.group(1));
        // Formatos que o conversor do Spring também aceitaria (0x1, +1, #1, espaços) são recusados: só dígitos simples.
        if (valor == null || !NUMERICO.matcher(valor).matches()) throw new IllegalArgumentException("Identificador de restaurante inválido");
        String resto = match.group(2) == null ? "" : match.group(2);
        if ("GET".equals(request.getMethod()) && "/mp/public-key".equals(resto)) return true;
        String username = request.getUserPrincipal() == null ? null : request.getUserPrincipal().getName();
        Long empresaId = Long.valueOf(valor);
        boolean leitura = "GET".equals(request.getMethod()) || "HEAD".equals(request.getMethod());
        // Atendimento (WhatsApp), chamados das mesas e o sino de cada um são usados também por atendentes: o controller confere o papel.
        if (leitura || resto.endsWith("/localizacao") || resto.endsWith("/concluir-entrega") || resto.startsWith("/atendimento/")
                || (resto.startsWith("/mesas/") && (resto.endsWith("/atender-chamado") || resto.endsWith("/transferir")))
                || resto.startsWith("/notificacoes/painel")) access.exigirVinculo(username, empresaId);
        else access.exigirGestao(username, empresaId);
        return true;
    }
}
