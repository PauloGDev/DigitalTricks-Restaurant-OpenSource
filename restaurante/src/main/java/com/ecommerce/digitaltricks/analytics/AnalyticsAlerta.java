package com.ecommerce.digitaltricks.analytics;
import jakarta.persistence.*;
import java.time.Instant;
/** Histórico dos alertas enviados pela checagem agendada. */
@Entity @Table(name="analytics_alerta",uniqueConstraints=@UniqueConstraint(columnNames={"usuario_id","empresa_id","tipo","periodo"}))
public class AnalyticsAlerta {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
 @Column(name="empresa_id",nullable=false) public Long empresaId;
 @Column(name="usuario_id",nullable=false) public Long usuarioId;
 @Column(nullable=false,length=40) public String tipo;
 @Column(nullable=false,length=40) public String periodo;
 @Column(nullable=false,length=160) public String titulo;
 @Column(length=500) public String evidencia;
 @Column(length=500) public String impacto;
 @Column(length=20) public String severidade;
 @Column(columnDefinition="text") public String caminho;
 @Column(nullable=false) public Instant criadoEm;
}
