package com.ecommerce.digitaltricks.analytics;

import static com.ecommerce.digitaltricks.analytics.AnalyticsMotor.*;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.*;
import java.time.format.TextStyle;
import java.util.*;

/**
 * Previsão, anomalias, sugestões, metas e alertas. Cálculos puros sobre os mesmos pedidos normalizados
 * do painel. Nada aqui inventa dado: sem histórico suficiente, a resposta diz o que falta.
 */
public final class AnalyticsInteligencia {
    private AnalyticsInteligencia() {}

    /** Semanas de histórico usadas como base (mesmo dia da semana). */
    public static final int SEMANAS = 8;
    /** Mínimo de dias equivalentes (mesmo dia da semana) para prever ou apontar anomalia. */
    public static final int MINIMO_AMOSTRA = 4;
    /** Faixa provável: média ± 1,28 desvio-padrão (cerca de 80% dos dias parecidos). */
    private static final double Z80 = 1.2816;

    private static final Locale BR = Locale.forLanguageTag("pt-BR");

    /** Vendas e pedidos por dia operacional, só com pedidos concluídos sem estorno integral. */
    public static Map<LocalDate, double[]> porDia(List<Ordem> ordens, int virada) {
        Map<LocalDate, double[]> dias = new HashMap<>();
        for (Ordem o : ordens) {
            if (!venda(o)) continue;
            LocalDate d = o.data().minusHours(virada).toLocalDate();
            double[] v = dias.computeIfAbsent(d, k -> new double[2]);
            v[0] += liquido(o).doubleValue();
            v[1] += 1;
        }
        return dias;
    }

    /** Primeiro dia com qualquer pedido: dias anteriores não contam como "zero vendas". */
    public static LocalDate primeiroDia(List<Ordem> ordens, int virada) {
        return ordens.stream().map(o -> o.data().minusHours(virada).toLocalDate()).min(Comparator.naturalOrder()).orElse(null);
    }

    /** Valores do mesmo dia da semana nas semanas anteriores a {@code dia}, desde o início do histórico. */
    static List<Double> mesmosDias(Map<LocalDate, double[]> dias, LocalDate dia, LocalDate inicio, int indice) {
        List<Double> valores = new ArrayList<>();
        if (inicio == null) return valores;
        for (int s = 1; s <= SEMANAS; s++) {
            LocalDate d = dia.minusWeeks(s);
            if (d.isBefore(inicio)) break;
            double[] v = dias.get(d);
            valores.add(v == null ? 0d : v[indice]);
        }
        return valores;
    }

    static double media(List<Double> v) { return v.stream().mapToDouble(Double::doubleValue).average().orElse(0); }
    static double desvio(List<Double> v) {
        if (v.size() < 2) return 0;
        double m = media(v);
        return Math.sqrt(v.stream().mapToDouble(x -> (x - m) * (x - m)).sum() / (v.size() - 1));
    }
    static double mediana(List<Double> v) {
        var s = v.stream().sorted().toList();
        int n = s.size();
        return n == 0 ? 0 : n % 2 == 1 ? s.get(n / 2) : (s.get(n / 2 - 1) + s.get(n / 2)) / 2;
    }
    static BigDecimal reais(double v) { return BigDecimal.valueOf(Math.max(0, v)).setScale(2, RoundingMode.HALF_UP); }
    static double umaCasa(double v) { return Math.round(v * 10) / 10d; }
    static String nomeDia(LocalDate d) { return d.getDayOfWeek().getDisplayName(TextStyle.FULL, BR); }

    /**
     * Previsão diária de vendas e pedidos para os próximos {@code horizonte} dias a partir de {@code hoje}
     * (inclusive), pela média do mesmo dia da semana nas últimas semanas, com faixa provável.
     */
    public static Map<String, Object> previsao(List<Ordem> historico, LocalDate hoje, int horizonte, int virada) {
        var dias = porDia(historico, virada);
        LocalDate inicio = primeiroDia(historico, virada);
        List<Map<String, Object>> linhas = new ArrayList<>();
        int semBase = 0;
        for (int i = 0; i < horizonte; i++) {
            LocalDate d = hoje.plusDays(i);
            var vendas = mesmosDias(dias, d, inicio, 0);
            var pedidos = mesmosDias(dias, d, inicio, 1);
            if (vendas.size() < MINIMO_AMOSTRA) {
                semBase++;
                linhas.add(m("dia", d.toString(), "diaSemana", nomeDia(d), "amostra", vendas.size(), "vendas", null, "vendasMin", null,
                        "vendasMax", null, "pedidos", null, "pedidosMin", null, "pedidosMax", null));
                continue;
            }
            double mv = media(vendas), sv = desvio(vendas), mp = media(pedidos), sp = desvio(pedidos);
            linhas.add(m("dia", d.toString(), "diaSemana", nomeDia(d), "amostra", vendas.size(),
                    "vendas", reais(mv), "vendasMin", reais(mv - Z80 * sv), "vendasMax", reais(mv + Z80 * sv),
                    "pedidos", umaCasa(mp), "pedidosMin", umaCasa(Math.max(0, mp - Z80 * sp)), "pedidosMax", umaCasa(mp + Z80 * sp)));
        }
        boolean disponivel = semBase < horizonte;
        return m("disponivel", disponivel, "horizonteDias", horizonte, "semanasBase", SEMANAS, "minimoAmostra", MINIMO_AMOSTRA,
                "metodo", "Média do mesmo dia da semana nas últimas " + SEMANAS + " semanas; faixa provável = média ± 1,28 desvio-padrão (cerca de 80% dos dias parecidos). Não considera feriados, campanhas ou clima.",
                "motivo", disponivel ? null : "Ainda não há " + MINIMO_AMOSTRA + " semanas de histórico para prever. Continue vendendo pelo sistema; a previsão aparece sozinha.",
                "dias", linhas);
    }

    /**
     * Dias do período com vendas ou pedidos fora do padrão do mesmo dia da semana (mediana ± 3 desvios
     * absolutos medianos). Só avalia dias completos com amostra mínima.
     */
    public static List<Map<String, Object>> anomalias(List<Ordem> historico, LocalDate inicio, LocalDate fimCompleto, int virada) {
        var dias = porDia(historico, virada);
        LocalDate primeiro = primeiroDia(historico, virada);
        List<Map<String, Object>> achados = new ArrayList<>();
        if (primeiro == null || fimCompleto == null) return achados;
        for (LocalDate d = inicio; !d.isAfter(fimCompleto); d = d.plusDays(1)) {
            if (d.isBefore(primeiro)) continue;
            for (int indice = 0; indice < 2; indice++) {
                var base = mesmosDias(dias, d, primeiro, indice);
                if (base.size() < MINIMO_AMOSTRA) continue;
                double med = mediana(base);
                double mad = mediana(base.stream().map(x -> Math.abs(x - med)).toList()) * 1.4826;
                // Sem variação nenhuma na base, exige diferença relevante (metade do normal e pelo menos 2 pedidos/R$ 50).
                double tolerancia = mad > 0 ? 3 * mad : Math.max(med * 0.5, indice == 0 ? 50 : 2);
                double[] v = dias.get(d);
                double obs = v == null ? 0 : v[indice];
                if (Math.abs(obs - med) <= tolerancia) continue;
                boolean queda = obs < med;
                String metrica = indice == 0 ? "vendas" : "pedidos";
                achados.add(m("dia", d.toString(), "diaSemana", nomeDia(d), "metrica", metrica,
                        "observado", indice == 0 ? reais(obs) : obs, "esperado", indice == 0 ? reais(med) : med,
                        "faixaMin", indice == 0 ? reais(med - tolerancia) : umaCasa(Math.max(0, med - tolerancia)),
                        "faixaMax", indice == 0 ? reais(med + tolerancia) : umaCasa(med + tolerancia),
                        "variacao", med == 0 ? null : Math.round((obs - med) / med * 1000) / 10d,
                        "direcao", queda ? "Abaixo do normal" : "Acima do normal", "amostra", base.size()));
            }
        }
        achados.sort(Comparator.comparing((Map<String, Object> a) -> (String) a.get("dia")).reversed());
        return achados;
    }

    /** Linha de estoque usada nas sugestões (produto sem variação com controle ligado). */
    public record Saldo(Long produtoId, String nome, int saldo, int minimo) {}

    /**
     * Quanto preparar amanhã e quanto repor para a próxima semana, por produto, pelo ritmo do mesmo dia da semana.
     */
    public static Map<String, Object> sugestoes(List<Ordem> historico, LocalDate hoje, int virada, List<Saldo> saldos) {
        LocalDate amanha = hoje.plusDays(1);
        LocalDate inicio = primeiroDia(historico, virada);
        // quantidade por produto e dia
        Map<Long, Map<LocalDate, Double>> porProduto = new HashMap<>();
        Map<Long, String> nomes = new HashMap<>();
        for (Ordem o : historico) {
            if (!venda(o)) continue;
            LocalDate d = o.data().minusHours(virada).toLocalDate();
            for (Item i : o.itens()) {
                if (i.id() == null) continue;
                porProduto.computeIfAbsent(i.id(), k -> new HashMap<>()).merge(d, (double) i.quantidade(), Double::sum);
                nomes.putIfAbsent(i.id(), i.nome().replaceFirst(" - .*$", ""));
            }
        }
        List<Map<String, Object>> producao = new ArrayList<>();
        Map<Long, Double> semana = new HashMap<>();
        for (var e : porProduto.entrySet()) {
            Map<LocalDate, double[]> serie = new HashMap<>();
            e.getValue().forEach((d, q) -> serie.put(d, new double[]{q}));
            var base = mesmosDias(serie, amanha, inicio, 0);
            if (base.size() >= MINIMO_AMOSTRA) {
                double mq = media(base), sq = desvio(base);
                if (mq > 0) producao.add(m("produtoId", e.getKey(), "nome", nomes.get(e.getKey()), "dia", amanha.toString(),
                        "diaSemana", nomeDia(amanha), "esperado", umaCasa(mq), "sugerido", (int) Math.ceil(mq + Z80 * sq), "amostra", base.size()));
            }
            double total = 0; boolean ok = true;
            for (int i = 1; i <= 7; i++) {
                var b = mesmosDias(serie, hoje.plusDays(i), inicio, 0);
                if (b.size() < MINIMO_AMOSTRA) { ok = false; break; }
                total += media(b);
            }
            if (ok) semana.put(e.getKey(), total);
        }
        producao.sort(Comparator.comparing((Map<String, Object> r) -> (Integer) r.get("sugerido")).reversed());
        List<Map<String, Object>> reposicao = new ArrayList<>();
        for (Saldo s : saldos) {
            Double consumo = semana.get(s.produtoId());
            if (consumo == null) continue;
            int repor = (int) Math.ceil(consumo + s.minimo() - s.saldo());
            if (repor <= 0) continue;
            reposicao.add(m("produtoId", s.produtoId(), "nome", s.nome(), "saldo", s.saldo(), "minimo", s.minimo(),
                    "consumo7Dias", umaCasa(consumo), "repor", repor));
        }
        reposicao.sort(Comparator.comparing((Map<String, Object> r) -> (Integer) r.get("repor")).reversed());
        return m("dia", amanha.toString(), "diaSemana", nomeDia(amanha),
                "producao", producao.size() > 50 ? producao.subList(0, 50) : producao, "reposicao", reposicao,
                "regra", "Produção: média do mesmo dia da semana nas últimas " + SEMANAS + " semanas, arredondada para cima com folga de ~80%. "
                        + "Reposição: consumo previsto dos próximos 7 dias + estoque mínimo − saldo atual, só para produtos com controle de estoque e sem variações. "
                        + "Insumos dependem da ficha técnica, que ainda não existe.");
    }

    // ------------------------------------------------------------------ metas

    public static final Set<String> INDICADORES_META = Set.of("vendas", "concluidos", "ticket", "cancelamento", "preparo");
    private static final Set<String> MENOR_MELHOR = Set.of("cancelamento", "preparo");
    private static final Set<String> SOMAVEIS = Set.of("vendas", "concluidos");

    /**
     * Metas aceitas: {indicador, valor, base: "dia" | "recorte", modalidade?}. Metas diárias de vendas e pedidos
     * são multiplicadas pelos dias do recorte; taxas e tempos valem como estão.
     */
    @SuppressWarnings("unchecked")
    public static List<Map<String, Object>> avaliarMetas(Object config, Map<String, Object> resumo,
                                                         List<Map<String, Object>> modalidades, long dias, String modalidadeFiltro) {
        List<Map<String, Object>> metas = normalizarMetas(config);
        List<Map<String, Object>> r = new ArrayList<>();
        for (var meta : metas) {
            String ind = (String) meta.get("indicador");
            double valor = ((Number) meta.get("valor")).doubleValue();
            String base = (String) meta.getOrDefault("base", "recorte");
            String mod = (String) meta.getOrDefault("modalidade", "");
            Map<String, Object> fonte = resumo;
            String observacao = null;
            if (!mod.isBlank()) {
                if (!modalidadeFiltro.isBlank() && !modalidadeFiltro.equals(mod)) {
                    r.add(m("indicador", ind, "modalidade", mod, "alvo", null, "atual", null, "progresso", null,
                            "situacao", "Fora do filtro", "observacao", "O filtro de modalidade atual exclui esta meta."));
                    continue;
                }
                fonte = modalidades.stream().filter(g -> mod.equals(g.get("nome"))).findFirst().orElse(null);
                if (fonte == null) fonte = Map.of();
            }
            Object atualBruto = "preparo".equals(ind) ? Optional.ofNullable((Map<String, Object>) fonte.get("preparo")).map(p -> p.get("media")).orElse(null) : fonte.get(ind);
            Double atual = atualBruto == null ? null : ((Number) atualBruto).doubleValue();
            double alvo = "dia".equals(base) && SOMAVEIS.contains(ind) ? valor * dias : valor;
            boolean menor = MENOR_MELHOR.contains(ind);
            Double progresso = atual == null || alvo == 0 ? null : Math.round(atual / alvo * 1000) / 10d;
            String situacao = atual == null ? "Sem dados" : menor ? (atual <= alvo ? "Dentro da meta" : "Acima do limite") : (atual >= alvo ? "Meta atingida" : "Abaixo da meta");
            if ("dia".equals(base) && SOMAVEIS.contains(ind)) observacao = "Meta diária × " + dias + (dias == 1 ? " dia" : " dias") + " do recorte.";
            r.add(m("indicador", ind, "modalidade", mod, "alvo", alvo, "atual", atual, "progresso", progresso,
                    "situacao", situacao, "menorMelhor", menor, "observacao", observacao));
        }
        return r;
    }

    @SuppressWarnings("unchecked")
    public static List<Map<String, Object>> normalizarMetas(Object config) {
        List<Map<String, Object>> metas = new ArrayList<>();
        if (config instanceof Map<?, ?> antigo) { // formato anterior: { vendas: 1000 } para o recorte
            Object v = antigo.get("vendas");
            if (v instanceof Number n && n.doubleValue() > 0) metas.add(m("indicador", "vendas", "valor", n.doubleValue(), "base", "recorte", "modalidade", ""));
            return metas;
        }
        if (!(config instanceof List<?> lista)) return metas;
        for (Object o : lista) {
            if (!(o instanceof Map<?, ?> mapa)) continue;
            var meta = (Map<String, Object>) mapa;
            if (!INDICADORES_META.contains(String.valueOf(meta.get("indicador")))) continue;
            if (!(meta.get("valor") instanceof Number n) || n.doubleValue() <= 0) continue;
            Map<String, Object> limpa = m("indicador", meta.get("indicador"), "valor", n.doubleValue(),
                    "base", "dia".equals(meta.get("base")) ? "dia" : "recorte",
                    "modalidade", Set.of("DELIVERY", "RETIRADA", "MESA").contains(String.valueOf(meta.get("modalidade"))) ? meta.get("modalidade") : "");
            metas.add(limpa);
        }
        return metas;
    }

    // ------------------------------------------------------------------ alertas

    /** Tipos de alerta, limite padrão e amostra mínima padrão. */
    public static final Map<String, double[]> ALERTAS_PADRAO = Map.of(
            "queda_vendas", new double[]{20, 10},   // % de queda vs. período anterior; pedidos mínimos
            "cancelamento", new double[]{10, 10},   // % de cancelamento
            "ticket", new double[]{15, 10},         // % de queda do ticket
            "preparo", new double[]{40, 10},        // P90 do preparo em minutos
            "entrega", new double[]{50, 10},        // P90 em rota em minutos
            "ruptura", new double[]{1, 1},          // produtos sem saldo
            "anomalia", new double[]{1, 1},         // dias fora do padrão
            "dados", new double[]{50, 10});         // % de concluídos sem registro de preparo

    private static final Map<String, String> TITULOS = Map.of(
            "queda_vendas", "Queda de vendas", "cancelamento", "Cancelamentos acima do limite", "ticket", "Queda do ticket médio",
            "preparo", "Preparo demorando", "entrega", "Entregas demorando", "ruptura", "Produtos sem estoque",
            "anomalia", "Dia fora do padrão", "dados", "Registros de etapas incompletos");

    public record Config(boolean ativo, double limite, int amostra, LocalDate silenciadoAte) {}

    /** Quando conferir os alertas sozinho e avisar no sino. Sem agenda salva, não confere. */
    public record Agenda(String frequencia, LocalTime horario, String zona) {
        public boolean ligada() { return !"DESLIGADO".equals(frequencia); }
        /** Dia operacional cujo fechamento deve ser conferido agora, ou null se ainda não é hora. */
        public LocalDate diaParaConferir(Instant agora, LocalDate ultimo) {
            if (!ligada()) return null;
            var local = LocalDateTime.ofInstant(agora, ZoneId.of(zona));
            if (local.toLocalTime().isBefore(horario)) return null;
            LocalDate hoje = local.toLocalDate();
            if ("SEMANAL".equals(frequencia) && !segunda(hoje)) return null;
            return ultimo != null && !ultimo.isBefore(hoje) ? null : hoje;
        }
    }

    @SuppressWarnings("unchecked")
    public static Agenda agendaAlertas(Object prefsAlertas) {
        Map<String, Object> salvo = prefsAlertas instanceof Map<?, ?> mapa ? (Map<String, Object>) mapa : Map.of();
        Map<String, Object> a = salvo.get("agenda") instanceof Map<?, ?> x ? (Map<String, Object>) x : Map.of();
        String freq = a.get("frequencia") instanceof String s && Set.of("DIARIO", "SEMANAL").contains(s) ? s : "DESLIGADO";
        LocalTime hora = LocalTime.of(8, 0);
        try { if (a.get("horario") instanceof String s) hora = LocalTime.parse(s); } catch (Exception ignorado) { hora = LocalTime.of(8, 0); }
        String zona = "America/Fortaleza";
        try { if (a.get("zona") instanceof String s) { ZoneId.of(s); zona = s; } } catch (Exception ignorado) { zona = "America/Fortaleza"; }
        return new Agenda(freq, hora, zona);
    }

    @SuppressWarnings("unchecked")
    public static Map<String, Config> configAlertas(Object prefsAlertas) {
        Map<String, Config> r = new LinkedHashMap<>();
        Map<String, Object> salvo = prefsAlertas instanceof Map<?, ?> mapa ? (Map<String, Object>) mapa : Map.of();
        Map<String, Object> tipos = salvo.get("tipos") instanceof Map<?, ?> t ? (Map<String, Object>) t : Map.of();
        for (var e : new TreeMap<>(ALERTAS_PADRAO).entrySet()) {
            Map<String, Object> c = tipos.get(e.getKey()) instanceof Map<?, ?> x ? (Map<String, Object>) x : Map.of();
            double limite = c.get("limite") instanceof Number n ? n.doubleValue() : e.getValue()[0];
            int amostra = c.get("amostra") instanceof Number n ? Math.max(1, n.intValue()) : (int) e.getValue()[1];
            // Compatível com o formato anterior { cancelamento, amostra, silenciado }.
            if ("cancelamento".equals(e.getKey()) && salvo.get("cancelamento") instanceof Number n && !c.containsKey("limite")) limite = n.doubleValue();
            if ("cancelamento".equals(e.getKey()) && salvo.get("amostra") instanceof Number n && !c.containsKey("amostra")) amostra = Math.max(1, n.intValue());
            boolean ativo = !(c.get("ativo") instanceof Boolean b) || b;
            if ("cancelamento".equals(e.getKey()) && Boolean.TRUE.equals(salvo.get("silenciado")) && !c.containsKey("ativo")) ativo = false;
            LocalDate silencio = null;
            try { if (c.get("silenciadoAte") instanceof String s && !s.isBlank()) silencio = LocalDate.parse(s); } catch (Exception ignorado) { silencio = null; }
            r.put(e.getKey(), new Config(ativo, limite, amostra, silencio));
        }
        return r;
    }

    /**
     * Avalia os alertas sobre o recorte. Cada alerta traz evidência, período, impacto e o caminho para investigar
     * (aba e filtros do painel).
     */
    @SuppressWarnings("unchecked")
    public static List<Map<String, Object>> avaliarAlertas(Map<String, Config> config, Map<String, Object> resumo, Map<String, Object> anterior,
                                                           List<Map<String, Object>> estoque, List<Map<String, Object>> anomalias,
                                                           String periodo, LocalDate hoje) {
        List<Map<String, Object>> r = new ArrayList<>();
        int pedidos = ((Number) resumo.getOrDefault("pedidos", 0)).intValue();
        for (var e : config.entrySet()) {
            String tipo = e.getKey(); Config c = e.getValue();
            if (!c.ativo() || (c.silenciadoAte() != null && !hoje.isAfter(c.silenciadoAte()))) continue;
            Map<String, Object> a = null;
            switch (tipo) {
                case "queda_vendas" -> {
                    if (anterior == null || ((Number) anterior.getOrDefault("pedidos", 0)).intValue() < c.amostra() || pedidos < c.amostra()) break;
                    double atual = num(resumo.get("vendas")), antes = num(anterior.get("vendas"));
                    if (antes <= 0) break;
                    double queda = (antes - atual) / antes * 100;
                    if (queda >= c.limite()) a = alerta(tipo, "Vendas " + fmt(queda) + "% abaixo do período anterior",
                            "R$ " + fmt2(atual) + " agora contra R$ " + fmt2(antes) + " no período anterior equivalente.",
                            "R$ " + fmt2(antes - atual) + " a menos em vendas de produtos.", "vendas", Map.of(), "alta");
                }
                case "cancelamento" -> {
                    Object taxa = resumo.get("cancelamento");
                    if (pedidos < c.amostra() || taxa == null || num(taxa) <= c.limite()) break;
                    a = alerta(tipo, fmt(num(taxa)) + "% dos pedidos cancelados",
                            resumo.get("cancelados") + " de " + pedidos + " pedidos foram cancelados (limite: " + fmt(c.limite()) + "%).",
                            "Pedidos cancelados não geram venda; veja os motivos para agir.", "vendas", Map.of("status", "CANCELADO"), "alta");
                }
                case "ticket" -> {
                    if (anterior == null) break;
                    int vendasAtual = ((Number) resumo.getOrDefault("pedidosComVenda", 0)).intValue();
                    int vendasAntes = ((Number) anterior.getOrDefault("pedidosComVenda", 0)).intValue();
                    if (vendasAtual < c.amostra() || vendasAntes < c.amostra() || resumo.get("ticket") == null || anterior.get("ticket") == null) break;
                    double atual = num(resumo.get("ticket")), antes = num(anterior.get("ticket"));
                    double queda = antes == 0 ? 0 : (antes - atual) / antes * 100;
                    if (queda >= c.limite()) a = alerta(tipo, "Ticket médio caiu " + fmt(queda) + "%",
                            "R$ " + fmt2(atual) + " agora contra R$ " + fmt2(antes) + " no período anterior.",
                            "Cerca de R$ " + fmt2((antes - atual) * vendasAtual) + " a menos nas " + vendasAtual + " vendas do recorte.", "cardapio", Map.of(), "media");
                }
                case "preparo", "entrega" -> {
                    var t = (Map<String, Object>) resumo.get(tipo);
                    if (t == null || ((Number) t.getOrDefault("amostra", 0)).intValue() < c.amostra() || t.get("p90") == null) break;
                    double p90 = num(t.get("p90"));
                    if (p90 > c.limite()) a = alerta(tipo, ("preparo".equals(tipo) ? "Preparo" : "Entrega em rota") + ": 1 em cada 10 pedidos passa de " + fmt(p90) + " min",
                            "Percentil 90 de " + fmt(p90) + " min em " + t.get("amostra") + " pedidos (limite: " + fmt(c.limite()) + " min). Mediana: " + fmt(num(t.get("mediana"))) + " min.",
                            "Clientes esperando mais que o normal; risco de cancelamento e avaliação ruim.", "operacao", Map.of(), "media");
                }
                case "ruptura" -> {
                    var sem = estoque.stream().filter(x -> "Sem saldo".equals(x.get("situacao"))).toList();
                    if (sem.size() < c.limite()) break;
                    a = alerta(tipo, sem.size() + (sem.size() == 1 ? " produto sem estoque" : " produtos sem estoque"),
                            String.join(", ", sem.stream().limit(5).map(x -> String.valueOf(x.get("nome"))).toList()) + (sem.size() > 5 ? " e outros." : "."),
                            "Clientes não conseguem pedir esses itens até a reposição.", "estoque", Map.of(), "alta");
                }
                case "anomalia" -> {
                    var quedas = anomalias.stream().filter(x -> "vendas".equals(x.get("metrica")) && "Abaixo do normal".equals(x.get("direcao"))).toList();
                    if (quedas.size() < c.limite()) break;
                    var d = quedas.getFirst();
                    a = alerta(tipo, "Vendas fora do padrão em " + d.get("diaSemana") + ", " + diaBr((String) d.get("dia")),
                            "R$ " + fmt2(num(d.get("observado"))) + " contra o normal de R$ " + fmt2(num(d.get("esperado"))) + " para o mesmo dia da semana" + (quedas.size() > 1 ? " (" + quedas.size() + " dias assim no recorte)." : "."),
                            "R$ " + fmt2(num(d.get("esperado")) - num(d.get("observado"))) + " abaixo do esperado no dia.", "vendas", Map.of("inicio", d.get("dia"), "fim", d.get("dia")), "media");
                }
                case "dados" -> {
                    int concluidos = ((Number) resumo.getOrDefault("concluidos", 0)).intValue();
                    var t = (Map<String, Object>) resumo.get("preparo");
                    if (concluidos < c.amostra() || t == null) break;
                    double sem = (concluidos - ((Number) t.getOrDefault("amostra", 0)).doubleValue()) / concluidos * 100;
                    if (sem >= c.limite()) a = alerta(tipo, fmt(sem) + "% dos pedidos concluídos sem registro de preparo",
                            "Só " + t.get("amostra") + " de " + concluidos + " pedidos concluídos passaram por \"em preparo\" e \"pronto\" no painel.",
                            "Tempos de cozinha ficam pouco confiáveis; avance as etapas no painel para medir.", "operacao", Map.of(), "baixa");
                }
                default -> { }
            }
            if (a != null) { a.put("periodo", periodo); r.add(a); }
        }
        return r;
    }

    private static Map<String, Object> alerta(String tipo, String titulo, String evidencia, String impacto, String aba, Map<String, ?> filtros, String severidade) {
        return m("tipo", tipo, "categoria", TITULOS.get(tipo), "titulo", titulo, "evidencia", evidencia, "impacto", impacto,
                "caminho", m("aba", aba, "filtros", new LinkedHashMap<>(filtros)), "severidade", severidade);
    }

    static double num(Object v) { return v == null ? 0 : v instanceof BigDecimal b ? b.doubleValue() : ((Number) v).doubleValue(); }
    static String fmt(double v) { return String.format(BR, "%.1f", v).replace(",0", ""); }
    static String fmt2(double v) { return String.format(BR, "%,.2f", v); }
    static String diaBr(String iso) { var d = LocalDate.parse(iso); return String.format("%02d/%02d", d.getDayOfMonth(), d.getMonthValue()); }
    public static boolean segunda(LocalDate d) { return d.getDayOfWeek() == DayOfWeek.MONDAY; }
}
