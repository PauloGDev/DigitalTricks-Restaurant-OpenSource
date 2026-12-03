package com.ecommerce.digitaltricks.analytics;

import java.time.*;
import java.time.temporal.ChronoUnit;
import java.util.Map;

/** Uma janela semiaberta, compartilhada pelos painéis e arquivos. */
public record AnalyticsFiltro(LocalDate inicio, LocalDate fim, String zona, int virada,
        String modalidade, String pagamento, String status, String cupom, String busca,
        Long produto, String categoria, Integer diaSemana, Integer hora, Boolean agendado,
        boolean comparar) {
    public static AnalyticsFiltro de(Map<String,String> p, Clock clock) {
        String zona=p.getOrDefault("zona","America/Fortaleza");
        ZoneId z;
        try { z=ZoneId.of(zona); } catch (DateTimeException e) { throw new IllegalArgumentException("Fuso horário inválido"); }
        int virada=Integer.parseInt(p.getOrDefault("virada","0"));
        if(virada<0 || virada>12) throw new IllegalArgumentException("Virada do dia deve estar entre 0 e 12 horas");
        LocalDate hoje=LocalDateTime.ofInstant(clock.instant(),z).minusHours(virada).toLocalDate();
        LocalDate inicio=LocalDate.parse(p.getOrDefault("inicio",hoje.minusDays(29).toString()));
        LocalDate fim=LocalDate.parse(p.getOrDefault("fim",hoje.toString()));
        if(fim.isBefore(inicio)||ChronoUnit.DAYS.between(inicio,fim)>366||fim.isAfter(hoje)) throw new IllegalArgumentException("Selecione um período de até 367 dias, sem datas futuras");
        if(!p.getOrDefault("agendado","").isEmpty()&&!java.util.Set.of("true","false").contains(p.get("agendado")))throw new IllegalArgumentException("Filtro de agendamento inválido");
        Integer dia=inteiro(p.get("diaSemana")),hora=inteiro(p.get("hora"));
        if(dia!=null&&(dia<1||dia>7)||hora!=null&&(hora<0||hora>23)) throw new IllegalArgumentException("Dia da semana ou hora inválidos");
        return new AnalyticsFiltro(inicio,fim,zona,virada,v(p,"modalidade"),v(p,"pagamento"),v(p,"status"),v(p,"cupom"),v(p,"busca"),p.getOrDefault("produto","").isBlank()?null:Long.valueOf(p.get("produto")),v(p,"categoria"),dia,hora,p.getOrDefault("agendado","").isBlank()?null:Boolean.valueOf(p.get("agendado")),!"false".equals(p.get("comparar")));
    }
    private static String v(Map<String,String> p,String k){String v=p.getOrDefault(k,"").trim();if(v.length()>120)throw new IllegalArgumentException("Filtro muito longo");return v;}
    private static Integer inteiro(String v){return v==null||v.isBlank()?null:Integer.valueOf(v);}
    public ZonedDateTime desde(){return inicio.atTime(virada,0).atZone(ZoneId.of(zona));}
    public ZonedDateTime ate(Instant agora){var fimDia=fim.plusDays(1).atTime(virada,0).atZone(ZoneId.of(zona));var atual=agora.atZone(ZoneId.of(zona));return fimDia.isAfter(atual)?atual:fimDia;}
    public long dias(){return ChronoUnit.DAYS.between(inicio,fim)+1;}
}
