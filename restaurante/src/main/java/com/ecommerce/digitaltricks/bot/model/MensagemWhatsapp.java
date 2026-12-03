package com.ecommerce.digitaltricks.bot.model;

import jakarta.persistence.*;

import java.time.Instant;

/** Mensagem trocada numa conversa de WhatsApp (histórico exibido no painel de atendimento). */
@Entity
@Table(name = "mensagem_whatsapp", indexes = @Index(name = "idx_mensagem_whatsapp_conversa", columnList = "conversa_id, criado_em"))
public class MensagemWhatsapp {

    public enum Direcao { ENTRADA, SAIDA }
    /** SISTEMA: avisos automáticos (ex.: confirmação de pedido feito pelo site). */
    public enum Autor { CLIENTE, BOT, ATENDENTE, SISTEMA }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "conversa_id")
    private Conversa conversa;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private Direcao direcao;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private Autor autor;

    /** Usuário da equipe que enviou (quando o autor é ATENDENTE). */
    private String atendente;

    @Column(length = 4096)
    private String texto;

    /** Id da mensagem na Meta (wamid). */
    private String wamid;

    /** Motivo informado pela Meta quando o envio falhou. */
    @Column(length = 500)
    private String falha;

    @Column(name = "criado_em", nullable = false)
    private Instant criadoEm;

    /** Situação na Meta: ENVIADA, ENTREGUE, LIDA ou FALHOU (atualizada pelos avisos de status). */
    @Column(length = 12)
    private String status;
    private Instant statusEm;

    /** Mídia (imagem, áudio, vídeo, documento): id na Meta, tipo (MIME) e nome do arquivo. */
    @Column(length = 128)
    private String midiaId;
    @Column(length = 100)
    private String midiaTipo;
    @Column(length = 200)
    private String midiaNome;

    public Long getId() { return id; }
    public Conversa getConversa() { return conversa; }
    public void setConversa(Conversa conversa) { this.conversa = conversa; }
    public Direcao getDirecao() { return direcao; }
    public void setDirecao(Direcao direcao) { this.direcao = direcao; }
    public Autor getAutor() { return autor; }
    public void setAutor(Autor autor) { this.autor = autor; }
    public String getAtendente() { return atendente; }
    public void setAtendente(String atendente) { this.atendente = atendente; }
    public String getTexto() { return texto; }
    public void setTexto(String texto) { this.texto = texto; }
    public String getWamid() { return wamid; }
    public void setWamid(String wamid) { this.wamid = wamid; }
    public String getFalha() { return falha; }
    public void setFalha(String falha) { this.falha = falha; }
    public Instant getCriadoEm() { return criadoEm; }
    public void setCriadoEm(Instant criadoEm) { this.criadoEm = criadoEm; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public Instant getStatusEm() { return statusEm; }
    public void setStatusEm(Instant statusEm) { this.statusEm = statusEm; }
    public String getMidiaId() { return midiaId; }
    public void setMidiaId(String midiaId) { this.midiaId = midiaId; }
    public String getMidiaTipo() { return midiaTipo; }
    public void setMidiaTipo(String midiaTipo) { this.midiaTipo = midiaTipo; }
    public String getMidiaNome() { return midiaNome; }
    public void setMidiaNome(String midiaNome) { this.midiaNome = midiaNome; }
}
