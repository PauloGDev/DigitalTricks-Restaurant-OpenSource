package com.ecommerce.digitaltricks.order.service;
import com.ecommerce.digitaltricks.order.repository.PedidoRepository;
import com.ecommerce.digitaltricks.order.enums.StatusPedido;
import org.springframework.stereotype.Service;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.transaction.annotation.Transactional;
@Service
public class PedidosAgendadosJob {
    private final PedidoRepository pedidos;private final NotificacaoPedidoService notifications;
    public PedidosAgendadosJob(PedidoRepository pedidos,NotificacaoPedidoService notifications){this.pedidos=pedidos;this.notifications=notifications;}
    @Scheduled(fixedDelay=60000) @Transactional public void liberar() {
        for(var p:pedidos.findByAgendamentoNotificadoFalseAndAgendadoParaLessThanEqualAndStatus(java.time.Instant.now().plusSeconds(1800),StatusPedido.RECEBIDO)) {
            p.setAgendamentoNotificado(true);pedidos.save(p);notifications.notificarNovoPedido(p);
        }
    }
}
