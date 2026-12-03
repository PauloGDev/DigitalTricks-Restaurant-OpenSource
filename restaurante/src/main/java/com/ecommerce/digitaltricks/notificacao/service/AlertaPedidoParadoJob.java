package com.ecommerce.digitaltricks.notificacao.service;

import com.ecommerce.digitaltricks.order.enums.StatusPedido;
import com.ecommerce.digitaltricks.order.model.Pedido;
import com.ecommerce.digitaltricks.order.repository.PedidoRepository;
import com.ecommerce.digitaltricks.order.repository.PedidoStatusLogRepository;
import com.ecommerce.digitaltricks.order.service.NotificacaoPedidoService;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Avisa a equipe quando um pedido fica parado: em "Recebido" sem ser aceito, tempo demais em
 * preparo ou tempo demais em rota de entrega.
 * <p>Aceite:
 * Conta a partir da entrada em "Recebido" (um PIX pago com atraso não dispara na hora) e, para
 * pedidos agendados, a partir de quando aparecem para a equipe (30 min antes do horário).
 * Preparo e entrega contam da entrada em "Em preparo" / "Saiu para entrega".
 * Cada pedido gera um aviso só de cada tipo; os limites são configurados pelo restaurante (0 desliga).
 */
@Service
public class AlertaPedidoParadoJob {
    /** Pedidos mais antigos que isso não geram aviso (evita alertar pedidos esquecidos de dias atrás). */
    static final Duration JANELA = Duration.ofHours(12);
    private static final Duration ANTECEDENCIA_AGENDADO = Duration.ofMinutes(30);

    private final PedidoRepository pedidos;
    private final PedidoStatusLogRepository logs;
    private final PreferenciaNotificacaoService preferencias;
    private final NotificacaoPedidoService notificacoes;

    public AlertaPedidoParadoJob(PedidoRepository pedidos, PedidoStatusLogRepository logs,
                                 PreferenciaNotificacaoService preferencias, NotificacaoPedidoService notificacoes) {
        this.pedidos = pedidos;
        this.logs = logs;
        this.preferencias = preferencias;
        this.notificacoes = notificacoes;
    }

    @Scheduled(fixedDelay = 60000, initialDelay = 60000)
    public void executar() { verificar(Instant.now()); }

    /** Devolve quantos avisos foram enviados (usado nos testes). */
    @Transactional
    public int verificar(Instant agora) {
        return verificarAceite(agora)
                + verificarEtapa(agora, StatusPedido.EM_PREPARO, pedidos.candidatosAlertaPreparo(StatusPedido.EM_PREPARO, desde(agora)),
                    id -> preferencias.obter(id).getMinutosAlertaPreparo(), Pedido::setAlertaPreparoEm, "ATRASO_PREPARO")
                + verificarEtapa(agora, StatusPedido.SAIU_PARA_ENTREGA, pedidos.candidatosAlertaEntrega(StatusPedido.SAIU_PARA_ENTREGA, desde(agora)),
                    id -> preferencias.obter(id).getMinutosAlertaEntrega(), Pedido::setAlertaEntregaEm, "ATRASO_ENTREGA");
    }

    private static LocalDateTime desde(Instant agora) { return LocalDateTime.ofInstant(agora.minus(JANELA), ZoneId.systemDefault()); }

    /** Preparo ou entrega: conta da entrada no status (sem registro, da hora do pedido). */
    private int verificarEtapa(Instant agora, StatusPedido status, List<Pedido> candidatos, java.util.function.Function<Long, Integer> limite,
                               java.util.function.BiConsumer<Pedido, Instant> marcar, String tipo) {
        if (candidatos.isEmpty()) return 0;
        ZoneId zona = ZoneId.systemDefault();
        Map<Long, LocalDateTime> entradas = logs.entradasEmPreparo(candidatos.stream().map(Pedido::getId).toList(), status)
                .stream().collect(Collectors.toMap(PedidoStatusLogRepository.EntradaPreparo::getPedidoId, PedidoStatusLogRepository.EntradaPreparo::getEntradaEm));
        Map<Long, Integer> limitePorEmpresa = new HashMap<>();
        int enviados = 0;
        for (Pedido p : candidatos) {
            int minutos = limitePorEmpresa.computeIfAbsent(p.getEmpresa().getId(), limite);
            if (minutos <= 0) continue;
            Instant desde = entradas.getOrDefault(p.getId(), p.getData()).atZone(zona).toInstant();
            if (Duration.between(desde, agora).toMinutes() < minutos) continue;
            marcar.accept(p, agora);
            pedidos.save(p);
            notificacoes.notificarAtualizacao(p, tipo);
            enviados++;
        }
        return enviados;
    }

    private int verificarAceite(Instant agora) {
        ZoneId zona = ZoneId.systemDefault();
        List<Pedido> candidatos = pedidos.candidatosAlertaAceite(StatusPedido.RECEBIDO, LocalDateTime.ofInstant(agora.minus(JANELA), zona));
        if (candidatos.isEmpty()) return 0;

        Map<Long, LocalDateTime> entradas = logs.entradasEmPreparo(candidatos.stream().map(Pedido::getId).toList(), StatusPedido.RECEBIDO)
                .stream().collect(Collectors.toMap(PedidoStatusLogRepository.EntradaPreparo::getPedidoId, PedidoStatusLogRepository.EntradaPreparo::getEntradaEm));
        Map<Long, Integer> limitePorEmpresa = new HashMap<>();
        int enviados = 0;
        for (Pedido p : candidatos) {
            int minutos = limitePorEmpresa.computeIfAbsent(p.getEmpresa().getId(), id -> preferencias.obter(id).getMinutosAlertaAceite());
            if (minutos <= 0) continue;
            Instant desde = entradas.getOrDefault(p.getId(), p.getData()).atZone(zona).toInstant();
            if (p.getAgendadoPara() != null) {
                Instant visivel = p.getAgendadoPara().minus(ANTECEDENCIA_AGENDADO);
                if (visivel.isAfter(desde)) desde = visivel;
            }
            if (Duration.between(desde, agora).toMinutes() < minutos) continue;
            p.setAlertaAceiteEm(agora);
            pedidos.save(p);
            notificacoes.notificarAtualizacao(p, "ATRASO_ACEITE");
            enviados++;
        }
        return enviados;
    }
}
