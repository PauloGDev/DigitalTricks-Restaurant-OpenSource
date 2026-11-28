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
}
