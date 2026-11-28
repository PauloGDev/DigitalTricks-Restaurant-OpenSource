package com.ecommerce.digitaltricks;
import org.junit.jupiter.api.Test;
import java.sql.DriverManager;
import java.nio.file.*;
import static org.junit.jupiter.api.Assertions.*;
class Etapa02MigracaoTest {
    @Test void migracaoAditivaReexecutavelPreservaPedidosEOpcionais() throws Exception {
        Path file=Path.of("migrations/20261127_etapa02_cozinha.sql");if(!Files.exists(file))file=Path.of("restaurante").resolve(file);
        String sql=Files.readString(file).replace("\uFEFF","");
        try(var db=DriverManager.getConnection("jdbc:h2:mem:migracao_etapa02;MODE=PostgreSQL","sa","");var s=db.createStatement()) {
            s.execute("create table pedido(id bigint primary key,status varchar(255))");
            s.execute("create table produto_opcional_grupo(id bigint primary key,nome varchar(255))");
            s.execute("create table item_pedido_opcional(id bigint primary key,nome varchar(255),preco_extra decimal(10,2))");
            s.execute("insert into pedido values(1,'EM_PREPARO')");s.execute("insert into produto_opcional_grupo values(1,'Escolhas')");s.execute("insert into item_pedido_opcional values(1,'Cebola',3.50)");
            for(int run=0;run<2;run++)for(String statement:sql.split(";"))if(!statement.isBlank())s.execute(statement);
            try(var r=s.executeQuery("select status,observacao from pedido where id=1")){assertTrue(r.next());assertEquals("EM_PREPARO",r.getString(1));assertNull(r.getString(2));}
            try(var r=s.executeQuery("select remocao from produto_opcional_grupo where id=1")){assertTrue(r.next());assertFalse(r.getBoolean(1));}
            try(var r=s.executeQuery("select removido,preco_extra from item_pedido_opcional where id=1")){assertTrue(r.next());assertFalse(r.getBoolean(1));assertEquals(new java.math.BigDecimal("3.50"),r.getBigDecimal(2));}
        }
    }
}
