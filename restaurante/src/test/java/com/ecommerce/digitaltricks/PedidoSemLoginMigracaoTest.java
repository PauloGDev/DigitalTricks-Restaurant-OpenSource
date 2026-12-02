package com.ecommerce.digitaltricks;

import org.junit.jupiter.api.Test;
import java.nio.file.*;
import java.sql.DriverManager;
import static org.junit.jupiter.api.Assertions.*;

/** A migração preserva o endereço dos pedidos antigos e apaga só a agenda de endereços dos clientes. */
class PedidoSemLoginMigracaoTest {
    @Test void confirmacaoAdicionaHashesPreservaHistoricoEImpedeChavesDuplicadas() throws Exception {
        Path file = Path.of("migrations/20261205_confirmacao_idempotente.sql");
        if (!Files.exists(file)) file = Path.of("restaurante").resolve(file);
        String sql = Files.readString(file);
        try (var db = DriverManager.getConnection("jdbc:h2:mem:migracao_confirmacao;MODE=PostgreSQL", "sa", ""); var s = db.createStatement()) {
            s.execute("create table pedido(id bigint primary key)");
            s.execute("insert into pedido values(1),(2)");
            for (int run = 0; run < 2; run++) for (String st : sql.split(";")) if (!st.replaceAll("(?m)^\\s*--.*$", "").isBlank()) s.execute(st);
            try (var r = s.executeQuery("select count(*) from pedido where chave_lancamento is null and conteudo_confirmacao_hash is null")) {
                r.next(); assertEquals(2, r.getInt(1));
            }
            s.execute("update pedido set chave_lancamento='checkout:hash' where id=1");
            assertThrows(java.sql.SQLException.class, () -> s.execute("update pedido set chave_lancamento='checkout:hash' where id=2"));
        }
    }

    @Test void apagaAgendaMasMantemEnderecoDosPedidos() throws Exception {
        Path file = Path.of("migrations/20261201_pedido_sem_login.sql");
        if (!Files.exists(file)) file = Path.of("restaurante").resolve(file);
        String sql = Files.readString(file).replace("﻿", "");
        try (var db = DriverManager.getConnection("jdbc:h2:mem:migracao_sem_login;MODE=PostgreSQL", "sa", ""); var s = db.createStatement()) {
            s.execute("create table cliente(id bigint primary key, telefone varchar(30))");
            s.execute("create table endereco(id bigint primary key, logradouro varchar(255), cliente_id bigint, cliente_perfil_id bigint, padrao boolean)");
            s.execute("create table pedido(id bigint primary key, endereco_id bigint)");
            s.execute("insert into cliente values(1,'85999990000')");
            s.execute("insert into endereco values(10,'Rua do Pedido',1,1,true)");   // usado por pedido
            s.execute("insert into endereco values(11,'Rua da Agenda',1,1,false)");  // só agenda
            s.execute("insert into pedido values(100,10)");
            for (int run = 0; run < 2; run++) for (String st : sql.split(";")) if (!st.replaceAll("(?m)^\\s*--.*$", "").isBlank()) s.execute(st);
            try (var r = s.executeQuery("select logradouro, cliente_id, cliente_perfil_id from endereco where id=10")) {
                assertTrue(r.next()); assertEquals("Rua do Pedido", r.getString(1)); assertNull(r.getObject(2)); assertNull(r.getObject(3));
            }
            try (var r = s.executeQuery("select count(*) from endereco where id=11")) { r.next(); assertEquals(0, r.getInt(1)); }
            try (var r = s.executeQuery("select senha_definida from cliente where id=1")) { r.next(); assertTrue(r.getBoolean(1)); }
            try (var r = s.executeQuery("select vinculado_a_conta, acesso_token_hash from pedido where id=100")) { r.next(); assertTrue(r.getBoolean(1)); assertNull(r.getString(2)); }
        }
    }
}
