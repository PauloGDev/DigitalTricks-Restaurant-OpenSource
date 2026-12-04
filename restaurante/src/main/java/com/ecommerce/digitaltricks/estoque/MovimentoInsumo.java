package com.ecommerce.digitaltricks.estoque;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
@Entity @Table(name="estoque_movimento",uniqueConstraints=@UniqueConstraint(columnNames={"empresa_id","chave"}),indexes=@Index(name="idx_movimento_empresa_data",columnList="empresa_id,data"))
public class MovimentoInsumo {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
 @Column(name="empresa_id",nullable=false) public Long empresaId;
 @Column(nullable=false) public Long insumoId;
 @Column(nullable=false,length=120) public String nome;
 @Column(nullable=false,length=40) public String tipo;
 @Column(nullable=false,length=160) public String chave;
 @Column(nullable=false,precision=19,scale=6) public BigDecimal quantidade;
 @Column(nullable=false,precision=19,scale=8) public BigDecimal custoUnitario;
 @Column(nullable=false,precision=19,scale=6) public BigDecimal saldoDepois;
 @Column(nullable=false,length=4) public String unidade;
 @Column(nullable=false) public Instant data=Instant.now();
 @Column(nullable=false,length=250) public String motivo;
 @Column(nullable=false) public String responsavel;
}
