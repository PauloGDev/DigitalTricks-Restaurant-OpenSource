package com.ecommerce.digitaltricks.notificacao.model;

import jakarta.persistence.*;
import java.time.Instant;

/** Um navegador pertence a uma única conta/loja por vez. Não guarda conteúdo de pedidos. */
@Entity
@org.hibernate.annotations.DynamicUpdate
@Table(name="inscricao_push", indexes=@Index(name="ix_push_pendente", columnList="proxima_tentativa"))
public class InscricaoPush {
    @Id @Column(length=64) public String id;
    @Column(nullable=false) public Long usuarioId;
    @Column(nullable=false) public Long empresaId;
    @Column(nullable=false,length=2048) public String endpoint;
    @Column(nullable=false,length=100) public String categorias;
    @Column(nullable=false) public Instant expiraEm;
    public Instant pendenteEm;
    public Instant proximaTentativa;
    public int falhas;
}
