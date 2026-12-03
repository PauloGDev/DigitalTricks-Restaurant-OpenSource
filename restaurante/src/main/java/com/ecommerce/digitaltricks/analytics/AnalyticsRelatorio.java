package com.ecommerce.digitaltricks.analytics;
import jakarta.persistence.*;
import java.time.Instant;
@Entity @Table(name="analytics_relatorio")
public class AnalyticsRelatorio {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
 @Column(nullable=false) public Long empresaId;
 @Column(nullable=false) public Long usuarioId;
 @Column(nullable=false) public String usuario;
 @Column(nullable=false) public String nome;
 @Column(nullable=false) public String tabela;
 @Column(nullable=false) public String formato;
 @Column(columnDefinition="text",nullable=false) public String filtros;
 @Column(columnDefinition="text",nullable=false) public String unidades;
 @Column(columnDefinition="text",nullable=false) public String colunas;
 @Column(nullable=false) public String estado;
 public String erro;
 public String frequencia;
 public String horario;
 public String zona;
 public Instant criadoEm;
 public Instant atualizadoEm;
 public Instant proximaExecucao;
 public Instant expiraEm;
 public Long agendaId;
 @Basic(fetch=FetchType.LAZY) @Column(columnDefinition="bytea") public byte[] arquivo;
 @Version public Long versao;
}
