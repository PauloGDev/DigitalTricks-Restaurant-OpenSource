package com.ecommerce.digitaltricks.analytics;
import jakarta.persistence.*;
@Entity @Table(name="analytics_preferencia",uniqueConstraints=@UniqueConstraint(columnNames={"usuario_id","empresa_id"}))
public class AnalyticsPreferencia {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
 @Column(name="usuario_id",nullable=false) public Long usuarioId;
 @Column(name="empresa_id",nullable=false) public Long empresaId;
 @Column(columnDefinition="text",nullable=false) public String dados="{}";
 /** Último dia (no fuso escolhido) em que os alertas agendados foram conferidos. */
 @Column(name="alertas_avaliados_em") public java.time.LocalDate alertasAvaliadosEm;
 @Version public Long versao;
}
