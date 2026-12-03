package com.ecommerce.digitaltricks.order.repository;

import com.ecommerce.digitaltricks.order.model.PedidoStatusLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface PedidoStatusLogRepository extends JpaRepository<PedidoStatusLog, Long> {
    List<PedidoStatusLog> findByPedidoIdInOrderByDataAsc(java.util.Collection<Long> ids);
    interface EntradaPreparo {
        Long getPedidoId();
        java.time.LocalDateTime getEntradaEm();
    }
    @org.springframework.data.jpa.repository.Query("""
        select l.pedido.id as pedidoId, min(l.data) as entradaEm from PedidoStatusLog l
        where l.pedido.id in :ids and l.status = :status
        and (l.statusAnterior is null or l.statusAnterior <> :status)
        group by l.pedido.id
        """)
    List<EntradaPreparo> entradasEmPreparo(
        @org.springframework.data.repository.query.Param("ids") java.util.Collection<Long> ids,
        @org.springframework.data.repository.query.Param("status") com.ecommerce.digitaltricks.order.enums.StatusPedido status);
    List<PedidoStatusLog> findByPedidoIdOrderByDataAsc(Long pedidoId);
    boolean existsByPedidoId(Long pedidoId);
}
