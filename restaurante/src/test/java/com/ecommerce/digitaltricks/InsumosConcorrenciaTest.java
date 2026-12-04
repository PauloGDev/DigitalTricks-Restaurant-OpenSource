package com.ecommerce.digitaltricks;
import com.ecommerce.digitaltricks.admin.model.Empresa;
import com.ecommerce.digitaltricks.product.model.Produto;
import com.ecommerce.digitaltricks.order.model.*;
import com.ecommerce.digitaltricks.estoque.*;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import java.math.BigDecimal;
import java.util.UUID;
import java.util.concurrent.*;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
class InsumosConcorrenciaTest {
 @Autowired EntityManager em; @Autowired PlatformTransactionManager manager; @Autowired InsumosService service;
 @MockitoBean JavaMailSender mail;
 @MockitoBean com.ecommerce.digitaltricks.order.service.MercadoPagoService mercadoPago;
 @MockitoBean com.ecommerce.digitaltricks.customer.service.EnderecoGeocodingService geocoding;
 @Test void doisPedidosNaoConsomemAUltimaPorcaoDuasVezes() throws Exception {
  var tx=new TransactionTemplate(manager);var ids=tx.execute(s->{
   var e=new Empresa();e.setCnpj(UUID.randomUUID().toString());e.setNomeFantasia("Concorrência");e.setSlug("concorrencia-"+UUID.randomUUID());em.persist(e);
   var p=new Produto();p.setEmpresa(e);p.setNome("Pizza teste");p.setSlug("pizza");p.setPrecoBase(BigDecimal.TEN);p.setEstoqueAvancado(true);em.persist(p);
   var i=new Insumo();i.empresaId=e.getId();i.nome="Farinha teste";i.unidade="G";i.saldo=new BigDecimal("250");i.custoMedio=new BigDecimal("0.01");em.persist(i);
   var f=new FichaIngrediente();f.produtoId=p.getId();f.insumoId=i.id;f.quantidade=new BigDecimal("250");em.persist(f);return new Long[]{e.getId(),p.getId(),i.id};
  });
  var barreira=new CyclicBarrier(2);
  Callable<Boolean> venda=()->{try{return tx.execute(s->{
   var p=em.find(Produto.class,ids[1]);var pedido=new Pedido();pedido.setEmpresa(p.getEmpresa());pedido.getItens().add(new ItemPedido(p,p.getNome(),1,BigDecimal.TEN,null));
   try{barreira.await(10,TimeUnit.SECONDS);}catch(Exception ex){throw new RuntimeException(ex);}
   service.baixar(pedido);return true;
  });}catch(IllegalArgumentException e){assertTrue(e.getMessage().contains("ingredientes suficientes"));return false;}};
  try(var pool=Executors.newFixedThreadPool(2)){var a=pool.submit(venda);var b=pool.submit(venda);assertNotEquals(a.get(20,TimeUnit.SECONDS),b.get(20,TimeUnit.SECONDS));}
  tx.executeWithoutResult(s->{assertEquals(0,em.find(Insumo.class,ids[2]).saldo.signum());assertEquals(1L,em.createQuery("select count(m) from MovimentoInsumo m where m.empresaId=:e",Long.class).setParameter("e",ids[0]).getSingleResult());});
 }
}
