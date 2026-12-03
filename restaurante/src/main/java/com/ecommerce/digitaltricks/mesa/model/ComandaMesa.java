package com.ecommerce.digitaltricks.mesa.model;

import jakarta.persistence.*;

import java.time.LocalDateTime;

/**
 * Comanda de uma mesa: junta os pedidos feitos naquela mesa desde que ela foi aberta até a conta ser fechada.
 * Os pedidos não guardam a comanda; entram nela pelo número da mesa e pelo horário.
 */
@Entity
@Table(name = "comanda_mesa", indexes = @Index(name = "ix_comanda_mesa_empresa_numero", columnList = "empresa_id, numero_mesa, aberta"))
public class ComandaMesa {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "empresa_id", nullable = false)
    private Long empresaId;

    @Column(name = "numero_mesa", nullable = false)
    private Integer numeroMesa;

    private boolean aberta = true;
    private LocalDateTime abertaEm;
    private LocalDateTime fechadaEm;
    private String fechadaPor;

    /** Cliente chamou o garçom e ainda não foi atendido. */
    private LocalDateTime garcomChamadoEm;
    /** Cliente pediu a conta. */
    private LocalDateTime contaPedidaEm;
    /** Como o cliente disse que vai pagar: DINHEIRO, CARTAO ou PIX. */
    private String formaPagamentoPedida;
    /** Em quantas pessoas o cliente pediu para dividir a conta (nulo: sem divisão). */
    private Integer contaDividirEm;
    /** Como a conta foi paga, informado pela equipe ao fechar. */
    private String formaPagamentoFechamento;

    public ComandaMesa() {}
    public ComandaMesa(Long empresaId, int numeroMesa, LocalDateTime abertaEm) {
        this.empresaId = empresaId; this.numeroMesa = numeroMesa; this.abertaEm = abertaEm;
    }

    public Long getId() { return id; }
    public Long getEmpresaId() { return empresaId; }
    public Integer getNumeroMesa() { return numeroMesa; }
    public boolean isAberta() { return aberta; }
    public LocalDateTime getAbertaEm() { return abertaEm; }
    public void setAbertaEm(LocalDateTime v) { abertaEm = v; }
    public LocalDateTime getFechadaEm() { return fechadaEm; }
    public String getFechadaPor() { return fechadaPor; }
    public LocalDateTime getGarcomChamadoEm() { return garcomChamadoEm; }
    public void setGarcomChamadoEm(LocalDateTime v) { garcomChamadoEm = v; }
    public LocalDateTime getContaPedidaEm() { return contaPedidaEm; }
    public void setContaPedidaEm(LocalDateTime v) { contaPedidaEm = v; }
    public String getFormaPagamentoPedida() { return formaPagamentoPedida; }
    public void setFormaPagamentoPedida(String v) { formaPagamentoPedida = v; }
    public Integer getContaDividirEm() { return contaDividirEm; }
    public void setContaDividirEm(Integer v) { contaDividirEm = v; }
    public String getFormaPagamentoFechamento() { return formaPagamentoFechamento; }

    public void fechar(LocalDateTime quando, String usuario, String forma) {
        aberta = false; fechadaEm = quando; fechadaPor = usuario; formaPagamentoFechamento = forma;
        garcomChamadoEm = null;
    }
}
