package com.ecommerce.digitaltricks.notificacao.model;

import jakarta.persistence.*;

import java.time.Instant;

/**
 * Aviso do sino do painel, guardado por usuário: o histórico (e o que já foi lido) é o mesmo em
 * qualquer computador, e o aviso que chega com o painel fechado aparece quando a pessoa entra.
 */
@Entity
@Table(name = "aviso_painel",
        uniqueConstraints = @UniqueConstraint(name = "ux_aviso_painel_usuario_chave", columnNames = {"usuario_id", "empresa_id", "chave"}),
        indexes = @Index(name = "ix_aviso_painel_usuario", columnList = "usuario_id, empresa_id, criado_em"))
public class AvisoPainel {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "empresa_id", nullable = false) private Long empresaId;
    @Column(name = "usuario_id", nullable = false) private Long usuarioId;
    /** Identifica o aviso (igual em todos os usuários e no evento em tempo real). */
    @Column(nullable = false, length = 120) private String chave;
    @Column(nullable = false, length = 30) private String categoria;
    @Column(nullable = false, length = 160) private String titulo;
    @Column(length = 500) private String mensagem;
    @Column(length = 30) private String secao;
    private boolean alerta;
    private boolean fixo;
    private boolean lida;
    private Long pedidoId;
    private Long conversaId;
    private Integer numeroMesa;
    @Column(name = "criado_em", nullable = false) private Instant criadoEm;

    protected AvisoPainel() {}

    public AvisoPainel(Long empresaId, Long usuarioId, String chave) {
        this.empresaId = empresaId; this.usuarioId = usuarioId; this.chave = chave;
    }

    public Long getId() { return id; }
    public Long getEmpresaId() { return empresaId; }
    public Long getUsuarioId() { return usuarioId; }
    public String getChave() { return chave; }
    public String getCategoria() { return categoria; }
    public void setCategoria(String v) { categoria = v; }
    public String getTitulo() { return titulo; }
    public void setTitulo(String v) { titulo = v; }
    public String getMensagem() { return mensagem; }
    public void setMensagem(String v) { mensagem = v; }
    public String getSecao() { return secao; }
    public void setSecao(String v) { secao = v; }
    public boolean isAlerta() { return alerta; }
    public void setAlerta(boolean v) { alerta = v; }
    public boolean isFixo() { return fixo; }
    public void setFixo(boolean v) { fixo = v; }
    public boolean isLida() { return lida; }
    public void setLida(boolean v) { lida = v; }
    public Long getPedidoId() { return pedidoId; }
    public void setPedidoId(Long v) { pedidoId = v; }
    public Long getConversaId() { return conversaId; }
    public void setConversaId(Long v) { conversaId = v; }
    public Integer getNumeroMesa() { return numeroMesa; }
    public void setNumeroMesa(Integer v) { numeroMesa = v; }
    public Instant getCriadoEm() { return criadoEm; }
    public void setCriadoEm(Instant v) { criadoEm = v; }
}
