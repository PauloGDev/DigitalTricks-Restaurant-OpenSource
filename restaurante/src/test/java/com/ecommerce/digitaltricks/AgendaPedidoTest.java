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
        assertThrows(IllegalArgumentException.class, () -> agenda.validar(e,agora.plusSeconds(8*86400),agora));
    }
    @Test void turnoAtravessaMeiaNoiteSemAbrirDiaSeguinteInteiro() {
        var e = loja("{\"sexta\":{\"aberto\":true,\"inicio\":\"22:00\",\"fim\":\"02:00\"}}");
        Instant agora = Instant.parse("2026-12-05T02:00:00Z");
        assertDoesNotThrow(() -> agenda.validar(e,Instant.parse("2026-12-05T04:00:00Z"),agora));
        assertThrows(IllegalArgumentException.class, () -> agenda.validar(e,Instant.parse("2026-12-05T05:00:00Z"),agora));
        assertThrows(IllegalArgumentException.class, () -> agenda.validar(e,Instant.parse("2026-12-05T21:00:00Z"),agora));
    }
    @Test void semConfiguracaoNaoOfereceAgendamentoMasAceitaPedidoImediato() {
        var e=loja("invalido"); var agora=Instant.parse("2026-12-02T20:00:00Z");
        assertTrue(agenda.listar(e,agora).isEmpty());
        assertDoesNotThrow(() -> agenda.validar(e,null,agora));
        assertThrows(IllegalArgumentException.class, () -> agenda.validar(e,agora.plusSeconds(3600),agora));
    }
}
