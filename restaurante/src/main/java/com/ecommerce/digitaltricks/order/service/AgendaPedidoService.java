package com.ecommerce.digitaltricks.order.service;

import com.ecommerce.digitaltricks.admin.model.Empresa;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
public class AgendaPedidoService {
    private final ZoneId zona;
    private static final String[] DIAS = {"segunda","terca","quarta","quinta","sexta","sabado","domingo"};
    private static final ObjectMapper JSON = new ObjectMapper();
    public AgendaPedidoService(@Value("${app.time-zone:America/Fortaleza}") String zona) { this.zona = ZoneId.of(zona); }
    public record Horario(Instant instante, String rotulo) {}
    public String fuso() { return zona.getId(); }

    private JsonNode horarios(Empresa empresa) {
        try { return JSON.readTree(empresa.getHorariosFuncionamento()); } catch (Exception e) { return JSON.createObjectNode(); }
    }
    private boolean dentro(JsonNode horarios, LocalDate origem, ZonedDateTime alvo) {
        JsonNode dia = horarios.path(DIAS[origem.getDayOfWeek().getValue()-1]);
        if (!dia.path("aberto").asBoolean(false)) return false;
        try {
            LocalTime inicio = LocalTime.parse(dia.path("inicio").asText());
            LocalTime fim = LocalTime.parse(dia.path("fim").asText());
            if (inicio.equals(fim)) return false;
            ZonedDateTime abre = origem.atTime(inicio).atZone(zona);
            ZonedDateTime fecha = (fim.isBefore(inicio) ? origem.plusDays(1) : origem).atTime(fim).atZone(zona);
            return !alvo.isBefore(abre) && alvo.isBefore(fecha);
        } catch (DateTimeException e) { return false; }
    }
    private boolean aberto(JsonNode horarios, Instant instante) {
        ZonedDateTime alvo = instante.atZone(zona);
        return dentro(horarios, alvo.toLocalDate(), alvo) || dentro(horarios, alvo.toLocalDate().minusDays(1), alvo);
    }
    public List<Horario> listar(Empresa empresa, Instant agora) {
        JsonNode horarios = horarios(empresa);
        Instant limite = agora.plusSeconds(7 * 86400);
        long primeiro = ((agora.plusSeconds(1800).getEpochSecond() / 900) + 1) * 900;
        DateTimeFormatter formato = DateTimeFormatter.ofPattern("EEE, dd/MM 'às' HH:mm", Locale.forLanguageTag("pt-BR")).withZone(zona);
        List<Horario> resultado = new ArrayList<>();
        for (Instant i = Instant.ofEpochSecond(primeiro); !i.isAfter(limite); i = i.plusSeconds(900))
            if (aberto(horarios, i)) resultado.add(new Horario(i, formato.format(i)));
        return resultado;
    }
    public void validar(Empresa empresa, Instant agendado, Instant agora) {
        if (agendado == null) return;
        if (agendado.isBefore(agora.plusSeconds(1800)) || agendado.isAfter(agora.plusSeconds(7 * 86400)))
            throw new IllegalArgumentException("Agende entre 30 minutos e 7 dias de antecedência.");
        if (!aberto(horarios(empresa), agendado)) throw new IllegalArgumentException("Escolha um horário de funcionamento da loja.");
    }
}
