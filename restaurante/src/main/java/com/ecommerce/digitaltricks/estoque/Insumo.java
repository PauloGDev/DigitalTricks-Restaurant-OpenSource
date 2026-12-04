package com.ecommerce.digitaltricks.estoque;

import jakarta.persistence.*;
import java.math.BigDecimal;

@Entity @Table(name="estoque_insumo", indexes=@Index(name="idx_insumo_empresa",columnList="empresaId"))
public class Insumo {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
 @Column(nullable=false) public Long empresaId;
 @Column(nullable=false,length=120) public String nome;
 @Column(nullable=false,length=4) public String unidade;
 @Column(nullable=false,precision=19,scale=6) public BigDecimal saldo=BigDecimal.ZERO;
 @Column(nullable=false,precision=19,scale=6) public BigDecimal minimo=BigDecimal.ZERO;
 @Column(nullable=false,precision=19,scale=8) public BigDecimal custoMedio=BigDecimal.ZERO;
 @Version public Long versao;
}
