package com.ecommerce.digitaltricks.notificacao.model;

import jakarta.persistence.*;

import java.time.Instant;

/**
 * Preferências de aviso ao cliente de cada restaurante: canais e mudanças de status que geram mensagem.
 * Sem registro gravado, valem os padrões deste objeto (WhatsApp ligado, e-mail desligado).
 */
@Entity
@Table(name = "preferencia_notificacao", uniqueConstraints = @UniqueConstraint(name = "ux_preferencia_notificacao_empresa", columnNames = "empresa_id"))
public class PreferenciaNotificacao {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "empresa_id", nullable = false)
    private Long empresaId;

    /** Avisar o cliente pelo WhatsApp da loja (exige número conectado). */
    private boolean clienteWhatsapp = true;

    /** Avisar o cliente por e-mail, quando ele informou e-mail e o servidor tem SMTP. */
    private boolean clienteEmail = false;

    private boolean avisarEmPreparo = true;
    private boolean avisarPronto = true;
    private boolean avisarSaiuEntrega = true;
    private boolean avisarEntregue = true;
    private boolean avisarCancelado = true;

    /**
     * Modelo aprovado na Meta (categoria Utilidade) para avisar fora da janela de 24h.
     * Variáveis: {{1}} nome, {{2}} número do pedido, {{3}} loja, {{4}} situação.
     */
    private String modeloStatusWhatsapp;

    /** Minutos sem aceite até avisar a equipe que o pedido está parado (0 desliga). */
    private Integer minutosAlertaAceite = 5;

    /** Minutos em preparo até avisar a equipe do atraso (0 desliga). */
    private Integer minutosAlertaPreparo = 30;

    /** Minutos depois de sair para entrega até avisar a equipe do atraso (0 desliga). */
    private Integer minutosAlertaEntrega = 45;

    private Instant atualizadoEm;

    public static PreferenciaNotificacao padrao(Long empresaId) {
        PreferenciaNotificacao p = new PreferenciaNotificacao();
        p.empresaId = empresaId;
        return p;
    }

    public Long getId() { return id; }
    public Long getEmpresaId() { return empresaId; }
    public void setEmpresaId(Long empresaId) { this.empresaId = empresaId; }
    public boolean isClienteWhatsapp() { return clienteWhatsapp; }
    public void setClienteWhatsapp(boolean v) { clienteWhatsapp = v; }
    public boolean isClienteEmail() { return clienteEmail; }
    public void setClienteEmail(boolean v) { clienteEmail = v; }
    public boolean isAvisarEmPreparo() { return avisarEmPreparo; }
    public void setAvisarEmPreparo(boolean v) { avisarEmPreparo = v; }
    public boolean isAvisarPronto() { return avisarPronto; }
    public void setAvisarPronto(boolean v) { avisarPronto = v; }
    public boolean isAvisarSaiuEntrega() { return avisarSaiuEntrega; }
    public void setAvisarSaiuEntrega(boolean v) { avisarSaiuEntrega = v; }
    public boolean isAvisarEntregue() { return avisarEntregue; }
    public void setAvisarEntregue(boolean v) { avisarEntregue = v; }
    public boolean isAvisarCancelado() { return avisarCancelado; }
    public void setAvisarCancelado(boolean v) { avisarCancelado = v; }
    public String getModeloStatusWhatsapp() { return modeloStatusWhatsapp; }
    public void setModeloStatusWhatsapp(String v) { modeloStatusWhatsapp = v; }
    public int getMinutosAlertaAceite() { return minutosAlertaAceite == null ? 5 : minutosAlertaAceite; }
    public void setMinutosAlertaAceite(Integer v) { minutosAlertaAceite = v; }
    public int getMinutosAlertaPreparo() { return minutosAlertaPreparo == null ? 30 : minutosAlertaPreparo; }
    public void setMinutosAlertaPreparo(Integer v) { minutosAlertaPreparo = v; }
    public int getMinutosAlertaEntrega() { return minutosAlertaEntrega == null ? 45 : minutosAlertaEntrega; }
    public void setMinutosAlertaEntrega(Integer v) { minutosAlertaEntrega = v; }
    public Instant getAtualizadoEm() { return atualizadoEm; }
    public void setAtualizadoEm(Instant v) { atualizadoEm = v; }
}
