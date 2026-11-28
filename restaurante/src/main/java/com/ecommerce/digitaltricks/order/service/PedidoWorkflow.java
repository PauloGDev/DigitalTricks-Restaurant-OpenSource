package com.ecommerce.digitaltricks.order.service;

import com.ecommerce.digitaltricks.order.enums.*;
import com.ecommerce.digitaltricks.order.model.Pedido;
import java.util.*;

/** Regras únicas do fluxo operacional, sem saltos entre etapas. */
public final class PedidoWorkflow {
    private PedidoWorkflow() {}
    public static final Set<StatusPedido> FINAIS = Set.of(StatusPedido.ENTREGUE, StatusPedido.RETIRADO, StatusPedido.CANCELADO);
    public static List<StatusPedido> proximos(Pedido pedido) {
        if (pedido == null || pedido.getStatus() == null || FINAIS.contains(pedido.getStatus())) return List.of();
        StatusPedido next = switch (pedido.getStatus()) {
            case AGUARDANDO_PAGAMENTO, RECEBIDO -> StatusPedido.EM_PREPARO;
            case EM_PREPARO -> StatusPedido.PRONTO;
            case PRONTO -> pedido.getTipoEntrega() == TipoEntrega.DELIVERY ? StatusPedido.SAIU_PARA_ENTREGA
                    : pedido.getTipoEntrega() == TipoEntrega.RETIRADA ? StatusPedido.RETIRADO : StatusPedido.ENTREGUE;
            case AGUARDANDO_RETIRADA -> pedido.getTipoEntrega() == TipoEntrega.RETIRADA ? StatusPedido.RETIRADO : null;
            case SAIU_PARA_ENTREGA -> pedido.getTipoEntrega() == TipoEntrega.DELIVERY ? StatusPedido.ENTREGUE : null;
            default -> null;
        };
        return next == null ? List.of(StatusPedido.CANCELADO) : List.of(next, StatusPedido.CANCELADO);
    }
    public static void validar(Pedido pedido, StatusPedido destino) {
        if (pedido == null || destino == null || pedido.getStatus() == null) throw new IllegalArgumentException("Pedido/status inválido");
        if (pedido.getStatus() == destino) return;
        if (!proximos(pedido).contains(destino)) throw new IllegalArgumentException("Transição inválida para a modalidade do pedido. Avance uma etapa por vez.");
        if (destino == StatusPedido.CANCELADO) return;
        if (pedido.getTipoPagamento() != TipoPagamento.PAY_ON_DELIVERY && pedido.getStatusPagamento() != StatusPagamento.APROVADO)
            throw new IllegalArgumentException("Confirme o pagamento antes de avançar o pedido");
        if (pedido.getAgendadoPara() != null && pedido.getAgendadoPara().isAfter(java.time.Instant.now().plusSeconds(1800)))
            throw new IllegalArgumentException("Pedido agendado: preparo liberado 30 minutos antes");
        if (destino == StatusPedido.SAIU_PARA_ENTREGA && pedido.getEntregadorUsuarioId() == null)
            throw new IllegalArgumentException("Atribua um entregador antes de iniciar a rota");
    }
}
