package com.ecommerce.digitaltricks.mesa.model;

import jakarta.persistence.*;

import java.time.LocalDateTime;

/** Mesa cadastrada pelo restaurante (cada uma tem o seu QR Code). */
@Entity
@Table(name = "mesa", uniqueConstraints = @UniqueConstraint(name = "ux_mesa_empresa_numero", columnNames = {"empresa_id", "numero"}))
public class Mesa {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "empresa_id", nullable = false)
    private Long empresaId;

    @Column(nullable = false)
    private Integer numero;

    private boolean ativa = true;

    private LocalDateTime criadaEm = LocalDateTime.now();

    public Mesa() {}
    public Mesa(Long empresaId, int numero) { this.empresaId = empresaId; this.numero = numero; }

    public Long getId() { return id; }
    public Long getEmpresaId() { return empresaId; }
    public Integer getNumero() { return numero; }
    public boolean isAtiva() { return ativa; }
    public void setAtiva(boolean ativa) { this.ativa = ativa; }
    public LocalDateTime getCriadaEm() { return criadaEm; }
}
