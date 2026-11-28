package com.ecommerce.digitaltricks.cart.repository;

import com.ecommerce.digitaltricks.cart.model.Carrinho;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface CarrinhoRepository extends JpaRepository<Carrinho, Long> {

    Optional<Carrinho> findByClienteIdAndEmpresaId(Long clienteId, Long empresaId);

    Optional<Carrinho> findByClienteTelefoneAndEmpresaId(String telefone, Long empresaId);

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select c from Carrinho c where c.cliente.id = :clienteId and c.empresa.id = :empresaId")
    Optional<Carrinho> buscarParaAtualizar(@org.springframework.data.repository.query.Param("clienteId") Long clienteId, @org.springframework.data.repository.query.Param("empresaId") Long empresaId);

    Optional<Carrinho> findBySessionIdAndEmpresaId(String sessionId, Long empresaId);
}