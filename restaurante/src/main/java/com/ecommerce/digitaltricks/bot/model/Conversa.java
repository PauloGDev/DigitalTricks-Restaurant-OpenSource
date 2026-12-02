package com.ecommerce.digitaltricks.bot.model;

import com.ecommerce.digitaltricks.admin.model.Empresa;
import com.ecommerce.digitaltricks.bot.enums.EstadoBot;
import jakarta.persistence.*;

import java.time.Instant;
import java.time.LocalDateTime;

/** Conversa de WhatsApp entre um telefone e uma loja (bot + atendimento pelo painel). */
@Entity
@Table(uniqueConstraints = @UniqueConstraint(columnNames = {"telefone", "empresa_id"}))
public class Conversa {

    @Id
    @GeneratedValue
    private Long id;

    private String telefone; // SEMPRE formato internacional, só dígitos

    @ManyToOne
    @JoinColumn(name = "empresa_id")
    private Empresa empresa;

    @Enumerated(EnumType.STRING)
    private EstadoBot estado;

    private Long produtoSelecionadoId;

    private Long pedidoRascunhoId;

    private LocalDateTime ultimaInteracao;

    private Boolean ativo = true;

    /** Nome do perfil do WhatsApp informado pela Meta. */
    private String nomeContato;

    /** Última mensagem (de qualquer lado), para ordenar a lista no painel. */
    private Instant ultimaMensagemEm;

    /** Última mensagem do cliente: a Meta só aceita resposta livre até 24h depois dela. */
    private Instant ultimaEntradaEm;

    @Column(length = 200)
    private String ultimaPrevia;

    private Integer naoLidas = 0;

    /** Usuário da equipe que assumiu a conversa. */
    private String atendente;

    private Instant atendenteSolicitadoEm;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getTelefone() { return telefone; }
    public void setTelefone(String telefone) { this.telefone = telefone; }

    public Empresa getEmpresa() { return empresa; }
    public void setEmpresa(Empresa empresa) { this.empresa = empresa; }

    public EstadoBot getEstado() { return estado; }
    public void setEstado(EstadoBot estado) { this.estado = estado; }

    public Long getProdutoSelecionadoId() { return produtoSelecionadoId; }
    public void setProdutoSelecionadoId(Long produtoSelecionadoId) { this.produtoSelecionadoId = produtoSelecionadoId; }

    public Long getPedidoRascunhoId() { return pedidoRascunhoId; }
    public void setPedidoRascunhoId(Long pedidoRascunhoId) { this.pedidoRascunhoId = pedidoRascunhoId; }

    public LocalDateTime getUltimaInteracao() { return ultimaInteracao; }
    public void setUltimaInteracao(LocalDateTime ultimaInteracao) { this.ultimaInteracao = ultimaInteracao; }

    public Boolean getAtivo() { return ativo; }
    public void setAtivo(Boolean ativo) { this.ativo = ativo; }

    public String getNomeContato() { return nomeContato; }
    public void setNomeContato(String nomeContato) { this.nomeContato = nomeContato; }

    public Instant getUltimaMensagemEm() { return ultimaMensagemEm; }
    public void setUltimaMensagemEm(Instant ultimaMensagemEm) { this.ultimaMensagemEm = ultimaMensagemEm; }

    public Instant getUltimaEntradaEm() { return ultimaEntradaEm; }
    public void setUltimaEntradaEm(Instant ultimaEntradaEm) { this.ultimaEntradaEm = ultimaEntradaEm; }

    public String getUltimaPrevia() { return ultimaPrevia; }
    public void setUltimaPrevia(String ultimaPrevia) { this.ultimaPrevia = ultimaPrevia; }

    public int getNaoLidas() { return naoLidas == null ? 0 : naoLidas; }
    public void setNaoLidas(Integer naoLidas) { this.naoLidas = naoLidas; }

    public String getAtendente() { return atendente; }
    public void setAtendente(String atendente) { this.atendente = atendente; }

    public Instant getAtendenteSolicitadoEm() { return atendenteSolicitadoEm; }
    public void setAtendenteSolicitadoEm(Instant atendenteSolicitadoEm) { this.atendenteSolicitadoEm = atendenteSolicitadoEm; }

    /** A Meta aceita resposta de texto livre até 24h depois da última mensagem do cliente. */
    public boolean janelaAberta(Instant agora) {
        return ultimaEntradaEm != null && ultimaEntradaEm.isAfter(agora.minusSeconds(24 * 3600));
    }
}
