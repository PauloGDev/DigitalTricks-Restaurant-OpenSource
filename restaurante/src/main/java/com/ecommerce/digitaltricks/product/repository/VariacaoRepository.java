package com.ecommerce.digitaltricks.product.repository;

import com.ecommerce.digitaltricks.product.model.Variacao;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface VariacaoRepository extends JpaRepository<Variacao, Long> {
    @Override
    Optional<Variacao> findById(Long aLong);

    /** Pedidos antigos guardam a variação vendida; ela não pode ser apagada sem quebrar o histórico. */
    @Query("select count(i) > 0 from ItemPedido i where i.variacao.id = :variacaoId")
    boolean possuiPedidos(@Param("variacaoId") Long variacaoId);

    @org.springframework.data.jpa.repository.Modifying(flushAutomatically = true)
    @Query("update Variacao v set v.estoque = v.estoque - :quantidade where v.id = :id and v.estoque >= :quantidade")
    int baixarEstoque(@Param("id") Long id, @Param("quantidade") int quantidade);

    @org.springframework.data.jpa.repository.Modifying(flushAutomatically = true)
    @Query("update Variacao v set v.estoque = v.estoque + :quantidade where v.id = :id and v.estoque is not null")
    int devolverEstoque(@Param("id") Long id, @Param("quantidade") int quantidade);

    @Query("select v.estoque from Variacao v where v.id = :id")
    Integer estoqueDe(@Param("id") Long id);
}
