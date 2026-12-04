package com.ecommerce.digitaltricks.analytics;

import com.ecommerce.digitaltricks.plano.Plano;
import com.ecommerce.digitaltricks.plano.PlanoInsuficienteException;
import com.ecommerce.digitaltricks.plano.Recurso;
import java.util.*;

/**
 * O que cada plano vê no Analytics (PLANOS.md). Essencial: vendas, ticket e produtos mais vendidos, exportação
 * simples de pedidos. Gestão: vendas, cardápio, financeiro, operação, estoque, metas e exportação completa.
 * Crescimento: clientes a fundo, marketing, unidades, visões salvas, previsões, sugestões, anomalias e alertas.
 */
public final class AnalyticsPlano {
    private AnalyticsPlano() {}
    static final Set<String> TABELAS_ESSENCIAL = Set.of("pedidos", "serie", "produtos", "modalidades");
    private static final Set<String> SO_GESTAO = Set.of("custos", "custosProdutos", "calor", "pagamentos", "status", "cupons", "cancelamentos", "pares", "adicionais", "filas", "mesas", "estoque", "unidades", "bairros", "inteligencia");

    public static Plano de(Map<String, Object> snapshot) {
        Object p = snapshot.get("plano") instanceof Map<?, ?> m ? m.get("efetivo") : null;
        try { return p == null ? Plano.CRESCIMENTO : Plano.valueOf(p.toString()); } catch (IllegalArgumentException e) { return Plano.ESSENCIAL; }
    }

    public static void exigirExportacao(Plano p, String tabela, String formato) {
        if (p.inclui(Plano.CRESCIMENTO)) return;
        if (p.inclui(Plano.GESTAO)) { if ("clientes".equals(tabela)) throw new PlanoInsuficienteException(Recurso.ANALYTICS_AVANCADO); return; }
        if (!TABELAS_ESSENCIAL.contains(tabela) || !"csv".equals(formato)) throw new PlanoInsuficienteException(Recurso.EXPORTACAO_COMPLETA);
    }

    @SuppressWarnings("unchecked")
    public static Map<String, Object> filtrar(Map<String, Object> r, Plano p) {
        Map<String, Boolean> recursos = new LinkedHashMap<>();
        for (Recurso x : Recurso.values()) recursos.put(x.name(), p.inclui(x.minimo));
        r.put("plano", AnalyticsMotor.m("efetivo", p.name(), "nome", p.nome, "recursos", recursos));
        if (p.inclui(Plano.CRESCIMENTO)) return r;
        // Contagens de clientes ficam; a lista (RFV) é do Crescimento.
        if (r.get("clientes") instanceof Map<?, ?> c) { var copia = new LinkedHashMap<>((Map<String, Object>) c); copia.remove("lista"); copia.put("lista", List.of()); r.put("clientes", copia); }
        if (p.inclui(Plano.GESTAO)) {
            if (r.get("inteligencia") instanceof Map<?, ?> i) r.put("inteligencia", AnalyticsMotor.m("hoje", i.get("hoje"), "metas", i.get("metas"), "bloqueado", true));
            return r;
        }
        SO_GESTAO.forEach(r::remove);
        if (r.get("produtos") instanceof List<?> l && l.size() > 10) r.put("produtos", l.subList(0, 10));
        return r;
    }
}
