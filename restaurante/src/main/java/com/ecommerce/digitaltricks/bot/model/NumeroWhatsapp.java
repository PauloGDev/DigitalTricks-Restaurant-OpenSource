package com.ecommerce.digitaltricks.bot.model;

import com.ecommerce.digitaltricks.admin.model.Empresa;
import jakarta.persistence.*;

import java.time.Instant;

/**
 * Número de WhatsApp (API oficial da Meta) conectado por uma loja no painel.
 * O token fica cifrado ({@code CifraSegredos}); nunca é devolvido ao frontend.
 */
@Entity
public class NumeroWhatsapp {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String phoneNumberId; // Meta

    private String numero; // número exibido pela Meta, ex.: +55 85 9999-9999

    @Column(length = 2048)
    private String tokenCriptografado;

    private Boolean ativo = true;

    /** Nome verificado do perfil comercial, retornado pela Meta ao conectar. */
    private String nomeVerificado;

    /** Modelo aprovado (categoria Autenticação) usado para enviar códigos de verificação. */
    private String modeloCodigo;

    private String idiomaModelo = "pt_BR";

    /** Modelo aprovado (categoria Utilidade) para confirmar pedidos feitos pelo site. */
    private String modeloConfirmacao;

    private Instant conectadoEm;

    @Column(length = 500)
    private String ultimoErro;

    @ManyToOne
    @JoinColumn(name = "empresa_id", nullable = false)
    private Empresa empresa;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getPhoneNumberId() { return phoneNumberId; }
    public void setPhoneNumberId(String phoneNumberId) { this.phoneNumberId = phoneNumberId; }

    public String getNumero() { return numero; }
    public void setNumero(String numero) { this.numero = numero; }

    /** Valor guardado (cifrado). Para usar, abra com {@code CifraSegredos.abrir}. */
    public String getToken() { return tokenCriptografado; }
    public void setToken(String tokenCriptografado) { this.tokenCriptografado = tokenCriptografado; }

    public Boolean getAtivo() { return ativo; }
    public void setAtivo(Boolean ativo) { this.ativo = ativo; }

    public String getNomeVerificado() { return nomeVerificado; }
    public void setNomeVerificado(String nomeVerificado) { this.nomeVerificado = nomeVerificado; }

    public String getModeloCodigo() { return modeloCodigo; }
    public void setModeloCodigo(String modeloCodigo) { this.modeloCodigo = modeloCodigo; }

    public String getIdiomaModelo() { return idiomaModelo; }
    public void setIdiomaModelo(String idiomaModelo) { this.idiomaModelo = idiomaModelo; }

    public String getModeloConfirmacao() { return modeloConfirmacao; }
    public void setModeloConfirmacao(String modeloConfirmacao) { this.modeloConfirmacao = modeloConfirmacao; }

    public Instant getConectadoEm() { return conectadoEm; }
    public void setConectadoEm(Instant conectadoEm) { this.conectadoEm = conectadoEm; }

    public String getUltimoErro() { return ultimoErro; }
    public void setUltimoErro(String ultimoErro) { this.ultimoErro = ultimoErro; }

    public Empresa getEmpresa() { return empresa; }
    public void setEmpresa(Empresa empresa) { this.empresa = empresa; }
}
