package com.ecommerce.digitaltricks.estoque;
import jakarta.persistence.*;
import java.math.BigDecimal;
@Entity @Table(name="estoque_ficha",indexes=@Index(name="idx_ficha_produto_variacao",columnList="produtoId,variacaoId"),uniqueConstraints=@UniqueConstraint(columnNames={"produto_id","variacao_id","insumo_id"}))
public class FichaIngrediente {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
 @Column(name="produto_id",nullable=false) public Long produtoId;
 @Column(name="variacao_id",nullable=false) public Long variacaoId=0L;
 @Column(name="insumo_id",nullable=false) public Long insumoId;
 @Column(nullable=false,precision=19,scale=6) public BigDecimal quantidade;
}
