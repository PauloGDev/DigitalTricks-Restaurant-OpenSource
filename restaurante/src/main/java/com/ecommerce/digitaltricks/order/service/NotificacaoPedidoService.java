package com.ecommerce.digitaltricks.order.service;
import com.ecommerce.digitaltricks.notificacao.service.AvisoPainelService;
import com.ecommerce.digitaltricks.order.model.Pedido;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.*;
import java.time.Instant;
import java.util.*;
@Service
public class NotificacaoPedidoService {
    private final SimpMessagingTemplate messaging;
    private final AvisoPainelService avisos;
    public NotificacaoPedidoService(SimpMessagingTemplate messaging) { this(messaging, null); }
    @Autowired
    public NotificacaoPedidoService(SimpMessagingTemplate messaging, AvisoPainelService avisos) { this.messaging=messaging; this.avisos=avisos; }
    public void notificarNovoPedido(Pedido pedido) { notificarAtualizacao(pedido,"NOVO"); }
    public void notificarAtualizacao(Pedido pedido,String tipo) {
        String notificationId=UUID.randomUUID().toString();
        Long empresaId=pedido.getEmpresa().getId();
        // Sino de cada pessoa da equipe (gravado antes do evento, que usa a mesma chave).
        if(avisos!=null) { var aviso=avisoDoPainel(pedido.getId(),tipo,notificationId); if(aviso!=null) avisos.registrar(empresaId,aviso); }
        // Canal compartilhado pela equipe: eventos não transportam valores financeiros.
        var dto=Map.of("notificationId",notificationId,"pedidoId",pedido.getId(),"empresaId",empresaId,
                "status",pedido.getStatus().name(),"tipo",tipo,"mensagem","Pedido atualizado","criadaEm",Instant.now().toString());
        String destino="/topic/empresas/"+empresaId+"/pedidos";
        Runnable enviar=() -> messaging.convertAndSend(destino,dto);
        if(TransactionSynchronizationManager.isSynchronizationActive()) TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override public void afterCommit() { enviar.run(); }
        }); else enviar.run();
    }

    /** Aviso do sino para o evento, ou null quando o evento só atualiza as telas. Textos iguais aos do painel. */
    static AvisoPainelService.Aviso avisoDoPainel(Long pedidoId, String tipo, String chave) {
        String pagamento = switch (tipo == null ? "" : tipo) {
            case "PAGAMENTO_ESTORNADO" -> "Pagamento do pedido #" + pedidoId + " estornado. Decida se o pedido segue ou deve ser cancelado.";
            case "PAGAMENTO_DUPLICADO" -> "O pedido #" + pedidoId + " recebeu dois pagamentos aprovados. Reembolse um deles no Mercado Pago.";
            case "PAGAMENTO_EM_PEDIDO_CANCELADO" -> "O pedido #" + pedidoId + " estava cancelado e foi pago. Reembolse no Mercado Pago.";
            default -> null;
        };
        if (pagamento != null) return new AvisoPainelService.Aviso(chave, "pagamentos", "Atenção ao pagamento", pagamento, "pedidos", false, true, pedidoId, null, null, false);
        return switch (tipo == null ? "" : tipo) {
            case "NOVO" -> new AvisoPainelService.Aviso(chave, "pedidos", "Novo pedido #" + pedidoId, "Abra Pedidos para aceitar e começar o preparo.", "pedidos", false, false, pedidoId, null, null, false);
            case "ATRASO_ACEITE" -> new AvisoPainelService.Aviso(chave, "pedidos", "Pedido #" + pedidoId + " esperando aceite", "O cliente está aguardando. Aceite ou recuse o pedido em Pedidos.", "pedidos", true, false, pedidoId, null, null, false);
            case "ATRASO_PREPARO" -> new AvisoPainelService.Aviso(chave, "pedidos", "Pedido #" + pedidoId + " atrasado no preparo", "Passou do tempo de preparo definido. Confira com a cozinha.", "pedidos", true, false, pedidoId, null, null, false);
            case "ATRASO_ENTREGA" -> new AvisoPainelService.Aviso(chave, "pedidos", "Pedido #" + pedidoId + " atrasado na entrega", "Saiu para entrega há mais tempo que o definido. Fale com o entregador.", "pedidos", true, false, pedidoId, null, null, false);
            default -> null;
        };
    }
}
