package com.ecommerce.digitaltricks.order.service;

import com.ecommerce.digitaltricks.admin.model.Empresa;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.*;

/**
 * Horários para agendar pedido. O agendamento vale só para o expediente do dia do pedido:
 * de 30 minutos a partir de agora até o horário em que a loja fecha.
 */
@Service
public class AgendaPedidoService {
    private final ZoneId zona;
    private static final String[] DIAS = {"segunda","terca","quarta","quinta","sexta","sabado","domingo"};
    private static final ObjectMapper JSON = new ObjectMapper();
    private static final long ANTECEDENCIA_SEGUNDOS = 1800;
    private static final long INTERVALO_SEGUNDOS = 900;
    public AgendaPedidoService(@Value("${app.time-zone:America/Fortaleza}") String zona) { this.zona = ZoneId.of(zona); }
    public record Horario(Instant instante, String rotulo) {}
    private record Turno(ZonedDateTime abre, ZonedDateTime fecha) {}
    public String fuso() { return zona.getId(); }

    private JsonNode horarios(Empresa empresa) {
        try { return JSON.readTree(empresa.getHorariosFuncionamento()); } catch (Exception e) { return JSON.createObjectNode(); }
    }

    /** Turno que começa no dia {@code origem}; pode terminar no dia seguinte (ex.: 22:00–02:00). */
    private Turno turno(JsonNode horarios, LocalDate origem) {
        JsonNode dia = horarios.path(DIAS[origem.getDayOfWeek().getValue()-1]);
        if (!dia.path("aberto").asBoolean(false)) return null;
        try {
            LocalTime inicio = LocalTime.parse(dia.path("inicio").asText());
            LocalTime fim = LocalTime.parse(dia.path("fim").asText());
            if (inicio.equals(fim)) return null;
            return new Turno(origem.atTime(inicio).atZone(zona), (fim.isBefore(inicio) ? origem.plusDays(1) : origem).atTime(fim).atZone(zona));
        } catch (DateTimeException e) { return null; }
    }

    /**
     * Expediente que vale para um pedido feito agora: o turno de ontem, se ainda estiver aberto
     * (madrugada de um turno que passa da meia-noite), senão o turno de hoje.
     */
    private Turno expedienteDoDia(JsonNode horarios, Instant agora) {
        ZonedDateTime alvo = agora.atZone(zona);
        Turno ontem = turno(horarios, alvo.toLocalDate().minusDays(1));
        if (ontem != null && alvo.isBefore(ontem.fecha())) return ontem;
        Turno hoje = turno(horarios, alvo.toLocalDate());
        return hoje != null && alvo.isBefore(hoje.fecha()) ? hoje : null;
    }

    private static boolean dentro(Turno turno, Instant instante) {
        return !instante.isBefore(turno.abre().toInstant()) && instante.isBefore(turno.fecha().toInstant());
    }

    /** Loja aberta agora? Se não, quando abre ("hoje às 18:00", "amanhã às 11:00", "sexta às 11:00"). */
    public record Funcionamento(boolean aberto, String proximaAbertura) {}

    /** Sem nenhum horário cadastrado, considera aberta (não avisa o cliente de que está fechada). */
    public Funcionamento funcionamento(Empresa empresa, Instant agora) {
        JsonNode h = horarios(empresa);
        LocalDate hoje = agora.atZone(zona).toLocalDate();
        boolean algum = false;
        for (int d = -1; d <= 7; d++) {
            Turno t = turno(h, hoje.plusDays(d));
            if (t == null) continue;
            algum = true;
            if (dentro(t, agora)) return new Funcionamento(true, null);
        }
        if (!algum) return new Funcionamento(true, null);
        for (int d = 0; d <= 7; d++) {
            Turno t = turno(h, hoje.plusDays(d));
            if (t != null && t.abre().toInstant().isAfter(agora)) {
                String hora = t.abre().format(DateTimeFormatter.ofPattern("HH:mm"));
                String dia = d == 0 ? "hoje" : d == 1 ? "amanhã"
                        : t.abre().getDayOfWeek().getDisplayName(java.time.format.TextStyle.FULL, Locale.forLanguageTag("pt-BR"));
                return new Funcionamento(false, dia + " às " + hora);
            }
        }
        return new Funcionamento(false, null);
    }

    public List<Horario> listar(Empresa empresa, Instant agora) {
        Turno turno = expedienteDoDia(horarios(empresa), agora);
        if (turno == null) return List.of();
        long primeiro = ((agora.plusSeconds(ANTECEDENCIA_SEGUNDOS).getEpochSecond() / INTERVALO_SEGUNDOS) + 1) * INTERVALO_SEGUNDOS;
        DateTimeFormatter formato = DateTimeFormatter.ofPattern("EEE, dd/MM 'às' HH:mm", Locale.forLanguageTag("pt-BR")).withZone(zona);
        List<Horario> resultado = new ArrayList<>();
        for (Instant i = Instant.ofEpochSecond(primeiro); i.isBefore(turno.fecha().toInstant()); i = i.plusSeconds(INTERVALO_SEGUNDOS))
            if (dentro(turno, i)) resultado.add(new Horario(i, formato.format(i)));
        return resultado;
    }

    public void validar(Empresa empresa, Instant agendado, Instant agora) {
        if (agendado == null) return;
        if (agendado.isBefore(agora.plusSeconds(ANTECEDENCIA_SEGUNDOS)))
            throw new IllegalArgumentException("Agende com pelo menos 30 minutos de antecedência.");
        Turno turno = expedienteDoDia(horarios(empresa), agora);
        if (turno == null || !dentro(turno, agendado))
            throw new IllegalArgumentException("Agende para hoje, dentro do horário de funcionamento e até o fechamento da loja.");
    }
}
