package com.ecommerce.digitaltricks.customer.repository;

import com.ecommerce.digitaltricks.customer.model.CodigoRecuperacaoSenha;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Optional;

public interface CodigoRecuperacaoSenhaRepository extends JpaRepository<CodigoRecuperacaoSenha, Long> {
    long countByClienteIdAndCriadoEmAfter(Long clienteId, Instant desde);

    Optional<CodigoRecuperacaoSenha> findFirstByClienteIdAndUsadoFalseOrderByCriadoEmDesc(Long clienteId);

    @Modifying(flushAutomatically = true)
    @Query("update CodigoRecuperacaoSenha c set c.usado = true where c.clienteId = :clienteId and c.usado = false")
    void invalidarAbertos(@Param("clienteId") Long clienteId);
}
