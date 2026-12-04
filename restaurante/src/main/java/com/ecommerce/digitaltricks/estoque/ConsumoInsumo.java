package com.ecommerce.digitaltricks.estoque;
import jakarta.persistence.*;
import com.fasterxml.jackson.annotation.JsonIgnore;
import java.math.BigDecimal;
/** Cópia imutável da composição e do custo na venda. Alterar a ficha não reescreve o passado. */
@Entity @Table(name="estoque_consumo")
public class ConsumoInsumo {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
 @Column(nullable=false) public Long insumoId;
 @Column(nullable=false,length=120) public String nome;
 @Column(nullable=false,length=4) public String unidade;
 @Column(nullable=false,precision=19,scale=6) public BigDecimal quantidade;
 @Column(nullable=false,precision=19,scale=8) public BigDecimal custoUnitario;
 @Column(nullable=false,length=160) public String chave;
 @Column(nullable=false) public boolean devolvido;
 @JsonIgnore public BigDecimal custo(){return quantidade.multiply(custoUnitario);}
}
