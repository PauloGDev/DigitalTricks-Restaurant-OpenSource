package com.ecommerce.digitaltricks.order.service;
import com.ecommerce.digitaltricks.order.model.Pedido;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.*;
import java.time.Instant;
import java.util.*;
@Service
public class NotificacaoPedidoService {
    private final SimpMessagingTemplate messaging;
    public NotificacaoPedidoService(SimpMessagingTemplate messaging) { this.messaging=messaging; }
    public void notificarNovoPedido(Pedido pedido) { notificarAtualizacao(pedido,"NOVO"); }
    public void notificarAtualizacao(Pedido pedido,String tipo) {
        // Canal compartilhado pela equipe: eventos não transportam valores financeiros.
        var dto=Map.of("notificationId",UUID.randomUUID().toString(),"pedidoId",pedido.getId(),"empresaId",pedido.getEmpresa().getId(),
                "status",pedido.getStatus().name(),"tipo",tipo,"mensagem","Pedido atualizado","criadaEm",Instant.now().toString());
        String destino="/topic/empresas/"+pedido.getEmpresa().getId()+"/pedidos";
        Runnable enviar=() -> messaging.convertAndSend(destino,dto);
        if(TransactionSynchronizationManager.isSynchronizationActive()) TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override public void afterCommit() { enviar.run(); }
        }); else enviar.run();
    }
}
