package com.ecommerce.digitaltricks;
import com.ecommerce.digitaltricks.admin.model.Empresa;
import com.ecommerce.digitaltricks.order.service.AgendaPedidoService;
import org.junit.jupiter.api.Test;
import java.time.Instant;
import static org.junit.jupiter.api.Assertions.*;

class AgendaPedidoTest {
    final AgendaPedidoService agenda = new AgendaPedidoService("America/Fortaleza");
    Empresa loja(String horarios) { Empresa e = new Empresa(); e.setHorariosFuncionamento(horarios); return e; }
    @Test void horariosRespeitamAberturaFechamentoEAntecedencia() {
        var e = loja("{\"quarta\":{\"aberto\":true,\"inicio\":\"18:00\",\"fim\":\"23:00\"}}");
        Instant agora = Instant.parse("2026-12-02T20:40:00Z"); // 17:40 local
        var lista = agenda.listar(e, agora);
        assertEquals(Instant.parse("2026-12-02T21:15:00Z"), lista.getFirst().instante());
        assertEquals(Instant.parse("2026-12-03T01:45:00Z"), lista.getLast().instante());
        lista.forEach(h -> assertDoesNotThrow(() -> agenda.validar(e,h.instante(),agora)));
        assertThrows(IllegalArgumentException.class, () -> agenda.validar(e,Instant.parse("2026-12-03T02:00:00Z"),agora));
        assertThrows(IllegalArgumentException.class, () -> agenda.validar(e,agora.plusSeconds(60),agora));
        assertThrows(IllegalArgumentException.class, () -> agenda.validar(e,Instant.parse("2026-12-09T22:00:00Z"),agora)); // próxima quarta
    }
    @Test void funcionamentoDizSeEstaAbertoEQuandoAbre() {
        var e = loja("{\"quarta\":{\"aberto\":true,\"inicio\":\"18:00\",\"fim\":\"23:00\"},\"sexta\":{\"aberto\":true,\"inicio\":\"22:00\",\"fim\":\"02:00\"}}");
        assertEquals(new AgendaPedidoService.Funcionamento(false, "hoje às 18:00"), agenda.funcionamento(e, Instant.parse("2026-12-02T15:00:00Z"))); // quarta 12:00
        assertTrue(agenda.funcionamento(e, Instant.parse("2026-12-02T22:00:00Z")).aberto()); // quarta 19:00
        assertEquals("sexta-feira às 22:00", agenda.funcionamento(e, Instant.parse("2026-12-03T02:30:00Z")).proximaAbertura()); // quarta 23:30 → sexta
        assertTrue(agenda.funcionamento(e, Instant.parse("2026-12-05T04:30:00Z")).aberto()); // sábado 01:30, turno de sexta
        assertEquals("amanhã às 22:00", agenda.funcionamento(e, Instant.parse("2026-12-03T15:00:00Z")).proximaAbertura()); // quinta 12:00
        assertTrue(agenda.funcionamento(loja(null), Instant.now()).aberto()); // sem horário cadastrado não diz que está fechada
    }

    @Test void turnoAtravessaMeiaNoiteSemAbrirDiaSeguinteInteiro() {
        var e = loja("{\"sexta\":{\"aberto\":true,\"inicio\":\"22:00\",\"fim\":\"02:00\"}}");
        Instant agora = Instant.parse("2026-12-05T02:00:00Z");
        assertDoesNotThrow(() -> agenda.validar(e,Instant.parse("2026-12-05T04:00:00Z"),agora));
        assertThrows(IllegalArgumentException.class, () -> agenda.validar(e,Instant.parse("2026-12-05T05:00:00Z"),agora));
        assertThrows(IllegalArgumentException.class, () -> agenda.validar(e,Instant.parse("2026-12-05T21:00:00Z"),agora));
    }
    @Test void agendamentoValeSoAteOFechamentoDoDiaDoPedido() {
        String todoDia = "{" + String.join(",", java.util.stream.Stream.of("segunda","terca","quarta","quinta","sexta","sabado","domingo")
                .map(d -> "\"" + d + "\":{\"aberto\":true,\"inicio\":\"18:00\",\"fim\":\"23:00\"}").toList()) + "}";
        var e = loja(todoDia);
        Instant agora = Instant.parse("2026-12-02T15:00:00Z"); // quarta, 12:00 local, antes de abrir
        var lista = agenda.listar(e, agora);
        assertEquals(Instant.parse("2026-12-02T21:00:00Z"), lista.getFirst().instante()); // 18:00 de hoje
        assertEquals(Instant.parse("2026-12-03T01:45:00Z"), lista.getLast().instante());  // 22:45 de hoje
        assertEquals(20, lista.size());
        // Amanhã a loja também abre, mas o agendamento não passa do fechamento de hoje.
        assertThrows(IllegalArgumentException.class, () -> agenda.validar(e, Instant.parse("2026-12-03T22:00:00Z"), agora));
        // Depois do fechamento não há horários até virar o dia.
        assertTrue(agenda.listar(e, Instant.parse("2026-12-03T02:30:00Z")).isEmpty());
        // Turno da madrugada: às 00:30 vale o turno de ontem (22:00–02:00), até 02:00.
        var madrugada = loja("{\"quarta\":{\"aberto\":true,\"inicio\":\"22:00\",\"fim\":\"02:00\"},\"quinta\":{\"aberto\":true,\"inicio\":\"22:00\",\"fim\":\"02:00\"}}");
        Instant meiaNoiteEMeia = Instant.parse("2026-12-03T03:30:00Z"); // quinta, 00:30 local
        var slots = agenda.listar(madrugada, meiaNoiteEMeia);
        assertEquals(Instant.parse("2026-12-03T04:45:00Z"), slots.getLast().instante()); // 01:45
        assertThrows(IllegalArgumentException.class, () -> agenda.validar(madrugada, Instant.parse("2026-12-04T01:00:00Z"), meiaNoiteEMeia)); // quinta 22:00
    }
    @Test void semConfiguracaoNaoOfereceAgendamentoMasAceitaPedidoImediato() {
        var e=loja("invalido"); var agora=Instant.parse("2026-12-02T20:00:00Z");
        assertTrue(agenda.listar(e,agora).isEmpty());
        assertDoesNotThrow(() -> agenda.validar(e,null,agora));
        assertThrows(IllegalArgumentException.class, () -> agenda.validar(e,agora.plusSeconds(3600),agora));
    }
}
