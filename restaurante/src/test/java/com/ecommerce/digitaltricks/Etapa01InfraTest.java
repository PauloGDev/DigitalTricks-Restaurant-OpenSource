package com.ecommerce.digitaltricks;
import com.ecommerce.digitaltricks.admin.model.Empresa;
import com.ecommerce.digitaltricks.order.enums.StatusPedido;
import com.ecommerce.digitaltricks.order.model.Pedido;
import com.ecommerce.digitaltricks.order.service.NotificacaoPedidoService;
import org.junit.jupiter.api.Test;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionSynchronization;
import java.sql.DriverManager;
import java.nio.file.*;
import java.util.Map;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
class Etapa01InfraTest {
    @Test void notificacaoSoAposCommitSemDadosFinanceiros() {
        var template=mock(SimpMessagingTemplate.class);var service=new NotificacaoPedidoService(template);
        var empresa=new Empresa();empresa.setId(71L);var pedido=new Pedido();pedido.setId(8L);pedido.setEmpresa(empresa);pedido.setStatus(StatusPedido.PRONTO);
        TransactionSynchronizationManager.initSynchronization();
        try {
            service.notificarAtualizacao(pedido,"STATUS");verifyNoInteractions(template);
            TransactionSynchronizationManager.getSynchronizations().forEach(TransactionSynchronization::afterCommit);
            verify(template).convertAndSend(eq("/topic/empresas/71/pedidos"),argThat((Object body)->body instanceof Map<?,?> m && "STATUS".equals(m.get("tipo"))&&!m.containsKey("total")&&!m.containsKey("telefone")));
        } finally {TransactionSynchronizationManager.clearSynchronization();}
        reset(template);TransactionSynchronizationManager.initSynchronization();
        try {service.notificarAtualizacao(pedido,"STATUS");TransactionSynchronizationManager.getSynchronizations().forEach(s->s.afterCompletion(TransactionSynchronization.STATUS_ROLLED_BACK));verifyNoInteractions(template);}
        finally {TransactionSynchronizationManager.clearSynchronization();}
    }
    @Test void migracaoPreservaDadosEPermiteReexecucao() throws Exception {
        Path file=Path.of("migrations/20261121_etapa01_pedidos.sql");if(!Files.exists(file))file=Path.of("restaurante").resolve(file);
        String sql=Files.readString(file).replace("\uFEFF","");
        try(var db=DriverManager.getConnection("jdbc:h2:mem:migracao_etapa01;MODE=PostgreSQL","sa","");var s=db.createStatement()) {
            s.execute("create table pedido(id bigint primary key,status varchar(255))");
            s.execute("create table pedido_status_log(id bigint primary key,status varchar(255))");
            s.execute("create table produto(id bigint primary key)");s.execute("create table item_pedido(id bigint primary key)");
            s.execute("insert into pedido values(1,'AGUARDANDO_RETIRADA')");s.execute("insert into pedido_status_log values(1,'PRONTO')");s.execute("insert into produto values(1)");s.execute("insert into item_pedido values(1)");
            for(int run=0;run<2;run++)for(String statement:sql.split(";"))if(!statement.isBlank())s.execute(statement);
            try(var r=s.executeQuery("select status,chave_lancamento from pedido where id=1")){assertTrue(r.next());assertEquals("AGUARDANDO_RETIRADA",r.getString(1));assertNull(r.getString(2));}
            try(var r=s.executeQuery("select necessita_preparo from produto where id=1")){assertTrue(r.next());assertTrue(r.getBoolean(1));}
            try(var r=s.executeQuery("select status,responsavel from pedido_status_log where id=1")){assertTrue(r.next());assertEquals("PRONTO",r.getString(1));assertNull(r.getString(2));}
        }
    }
}
