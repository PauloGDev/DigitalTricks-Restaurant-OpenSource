package com.ecommerce.digitaltricks.bot.model;

import jakarta.persistence.*;
import jakarta.persistence.Id;

import java.time.LocalDateTime;

@Entity
public class MensagemProcessada implements org.springframework.data.domain.Persistable<String> {

    /** Sempre inserção (nunca atualização): um id repetido falha na chave primária e a mensagem é ignorada. */
    @Transient
    private boolean novo = true;

    @Override public boolean isNew() { return novo; }

    @PostLoad @PostPersist
    void marcarExistente() { this.novo = false; }


    @Id
    private String id; // messageId do WhatsApp

    private LocalDateTime dataRecebimento;

    private String telefone;

    private Long empresaId;

    public MensagemProcessada() {
    }

    /** Guarda o id da mensagem do WhatsApp para ignorar reenvios do mesmo evento. */
    public MensagemProcessada(String messageId) {
        this.id = messageId;
        this.dataRecebimento = LocalDateTime.now();
    }

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public LocalDateTime getDataRecebimento() {
        return dataRecebimento;
    }

    public void setDataRecebimento(LocalDateTime dataRecebimento) {
        this.dataRecebimento = dataRecebimento;
    }

    public String getTelefone() {
        return telefone;
    }

    public void setTelefone(String telefone) {
        this.telefone = telefone;
    }

    public Long getEmpresaId() {
        return empresaId;
    }

    public void setEmpresaId(Long empresaId) {
        this.empresaId = empresaId;
    }
}
