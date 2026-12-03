package com.ecommerce.digitaltricks.order.repository;

import com.ecommerce.digitaltricks.order.enums.StatusPedido;
import com.ecommerce.digitaltricks.customer.model.Cliente;
import com.ecommerce.digitaltricks.order.model.Pedido;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;
import java.util.Optional;

@Repository
public interface PedidoRepository extends JpaRepository<Pedido, Long>, org.springframework.data.jpa.repository.JpaSpecificationExecutor<Pedido> {
    List<Pedido> findByEmpresaIdAndStatusOrderByDataAsc(Long empresaId, StatusPedido status);
    Optional<Pedido> findByChaveLancamento(String chaveLancamento);

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select p from Pedido p where p.id=:id")
    Optional<Pedido> buscarParaAtualizar(@org.springframework.data.repository.query.Param("id") Long id);
    List<Pedido> findByEmpresaIdAndStatusNotInOrderByDataAsc(Long empresaId, java.util.Collection<StatusPedido> finais);
    Page<Pedido> findByEmpresaIdAndStatusInOrderByDataDesc(Long empresaId, java.util.Collection<StatusPedido> finais, Pageable pageable);

    List<Pedido> findByAgendamentoNotificadoFalseAndAgendadoParaLessThanEqualAndStatus(java.time.Instant limite, StatusPedido status);
    /** Pedidos que estão na mesa a partir de um horário (feitos nela ou transferidos para ela): comanda da mesa. */
    @org.springframework.data.jpa.repository.Query("select p from Pedido p where p.empresa.id = :empresaId and p.numeroMesa = :numero and coalesce(p.mesaTransferidaEm, p.data) >= :desde order by coalesce(p.mesaTransferidaEm, p.data) asc, p.id asc")
    List<Pedido> pedidosDaMesaDesde(@org.springframework.data.repository.query.Param("empresaId") Long empresaId,
                                   @org.springframework.data.repository.query.Param("numero") Integer numero,
                                   @org.springframework.data.repository.query.Param("desde") java.time.LocalDateTime desde);
    /** Mesas com pedido recente (para abrir a comanda sozinha). */
    @org.springframework.data.jpa.repository.Query("select distinct p.numeroMesa from Pedido p where p.empresa.id = :empresaId and p.numeroMesa is not null and p.data >= :desde")
    List<Integer> mesasComPedidoDesde(@org.springframework.data.repository.query.Param("empresaId") Long empresaId,
                                      @org.springframework.data.repository.query.Param("desde") java.time.LocalDateTime desde);
    /** Pedidos recebidos e ainda sem aceite, que já apareceram para a equipe e ainda não geraram aviso de atraso. */
    @org.springframework.data.jpa.repository.Query("""
        select p from Pedido p where p.status = :status and p.alertaAceiteEm is null
        and (p.agendamentoNotificado is null or p.agendamentoNotificado = true) and p.data > :desde
        """)
    List<Pedido> candidatosAlertaAceite(@org.springframework.data.repository.query.Param("status") StatusPedido status,
                                        @org.springframework.data.repository.query.Param("desde") java.time.LocalDateTime desde);
    /** Pedidos em preparo que ainda não geraram aviso de atraso no preparo. */
    @org.springframework.data.jpa.repository.Query("select p from Pedido p where p.status = :status and p.alertaPreparoEm is null and p.data > :desde")
    List<Pedido> candidatosAlertaPreparo(@org.springframework.data.repository.query.Param("status") StatusPedido status,
                                         @org.springframework.data.repository.query.Param("desde") java.time.LocalDateTime desde);
    /** Pedidos em rota que ainda não geraram aviso de atraso na entrega. */
    @org.springframework.data.jpa.repository.Query("select p from Pedido p where p.status = :status and p.alertaEntregaEm is null and p.data > :desde")
    List<Pedido> candidatosAlertaEntrega(@org.springframework.data.repository.query.Param("status") StatusPedido status,
                                         @org.springframework.data.repository.query.Param("desde") java.time.LocalDateTime desde);
    List<Pedido> findByEmpresaIdAndDataBetweenOrderByDataAsc(Long empresaId, java.time.LocalDateTime inicio, java.time.LocalDateTime fim);

    Page<Pedido> findByStatus(StatusPedido status, Pageable pageable);

    Optional<Pedido> findByMpPaymentId(String mpPaymentId);

    List<Pedido> findByEmpresaId(Long empresaId);

    boolean existsByEnderecoEntrega_Id(Long enderecoId);

    boolean existsByClienteId(Long id);
    boolean existsByClienteIdAndEmpresaId(Long clienteId, Long empresaId);

    List<Pedido> findByCliente(Cliente cliente);

    List<Pedido> findByClienteId(Long clienteId);

    List<Pedido> findByClienteIdOrderByDataDesc(Long clienteId);

    List<Pedido> findByClienteIdAndEmpresaIdOrderByDataDesc(Long clienteId, Long empresaId);

    Page<Pedido> findByEmpresaIdOrderByDataDesc(Long empresaId, Pageable pageable);

    Optional<Pedido> findTopByTelefoneOrderByDataDesc(String telefone);

    Pedido findTopByTelefoneAndEmpresaIdOrderByDataDesc(String telefone, Long empresaId);
}
