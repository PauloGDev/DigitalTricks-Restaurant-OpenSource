package com.ecommerce.digitaltricks.analytics;
import static com.ecommerce.digitaltricks.analytics.AnalyticsMotor.*;
import static org.junit.jupiter.api.Assertions.*;
import org.junit.jupiter.api.Test;
import java.time.*;
import java.math.*;
import java.util.*;
import java.util.zip.*;
import java.io.*;
class AnalyticsMotorTest {
 static final Clock CLOCK=Clock.fixed(Instant.parse("2026-12-03T18:30:00Z"),ZoneOffset.UTC);
 static Ordem ordem(long id,String status,String pagamento,String desconto,List<Item> itens){return new Ordem(id,1L,"Loja",LocalDateTime.of(2026,12,3,12,0),status,pagamento,"RETIRADA","PIX","CUPOM",new BigDecimal(desconto),new BigDecimal("8"),new BigDecimal("108"),1L,false,"Não informado",null,"Centro",itens,Map.of());}
 static Item item(long id,String valor){return new Item(id,"Item "+id,"Pratos","Padrão",1,new BigDecimal(valor),List.of());}
 @Test void deducoesSemFreteEConjuntoDoTicket(){var vendas=List.of(ordem(1,"ENTREGUE","APROVADO","10",List.of(item(1,"100"))),ordem(2,"RETIRADO","REEMBOLSADO","10",List.of(item(1,"100"))),ordem(3,"CANCELADO","APROVADO","0",List.of(item(1,"100"))),ordem(4,"EM_PREPARO","APROVADO","0",List.of(item(1,"100"))));var r=resumo(vendas);assertEquals(new BigDecimal("200.00"),r.get("bruto"));assertEquals(new BigDecimal("20.00"),r.get("descontos"));assertEquals(new BigDecimal("90.00"),r.get("estornos"));assertEquals(new BigDecimal("90.00"),r.get("vendas"));assertEquals(new BigDecimal("90.00"),r.get("ticket"));assertEquals(25d,r.get("cancelamento"));assertEquals(new BigDecimal("8.00"),r.get("frete"));}
 @Test void semBaseNaoViraZero(){var r=resumo(List.of());assertNull(r.get("ticket"));assertNull(r.get("cancelamento"));assertNull(r.get("margem"));assertNull(((Map<?,?>)r.get("preparo")).get("media"));assertEquals(ZERO,r.get("vendas"));}
 @Test void rateioConservaCadaCentavo(){var o=ordem(1,"ENTREGUE","APROVADO","0.01",List.of(item(1,"0.01"),item(2,"0.01"),item(3,"0.01")));var p=produtos(List.of(o));var soma=p.stream().map(r->(BigDecimal)r.get("receita")).reduce(ZERO,BigDecimal::add);assertEquals(liquido(o),soma);assertTrue(p.stream().allMatch(r->((BigDecimal)r.get("receita")).signum()>=0));}
 @Test void filtrosCombinadosSelecionamPedidoCompleto(){var o=ordem(1,"ENTREGUE","APROVADO","0",List.of(item(1,"10"),item(2,"20")));var f=AnalyticsFiltro.de(Map.of("produto","1","modalidade","RETIRADA","pagamento","PIX","cupom","cupom","hora","12"),CLOCK);assertTrue(filtrar(o,f));assertEquals(new BigDecimal("30.00"),resumo(List.of(o)).get("vendas"));assertFalse(filtrar(o,AnalyticsFiltro.de(Map.of("modalidade","MESA"),CLOCK)));}
 @Test void diaOperacionalEComparacaoTranscorrida(){var f=AnalyticsFiltro.de(Map.of("inicio","2026-12-03","fim","2026-12-03","virada","4"),CLOCK);assertEquals(Instant.parse("2026-12-03T07:00:00Z"),f.desde().toInstant());assertEquals(CLOCK.instant(),f.ate(CLOCK.instant()).toInstant());assertEquals(Duration.ofHours(11).plusMinutes(30),Duration.between(f.desde(),f.ate(CLOCK.instant())));assertThrows(IllegalArgumentException.class,()->AnalyticsFiltro.de(Map.of("fim","2026-12-04"),CLOCK));}
 @Test void temposAusentesEInvertidosNaoEntram(){assertNull(minutos(null,LocalDateTime.now()));assertNull(minutos(LocalDateTime.now(),LocalDateTime.now().minusMinutes(1)));assertEquals(30d,minutos(LocalDateTime.of(2026,1,1,12,0),LocalDateTime.of(2026,1,1,12,30)));}
 @Test void anonimatoNaoCriaClienteNovo(){var o=ordem(1,"ENTREGUE","APROVADO","0",List.of(item(1,"10")));var r=clientes(List.of(o),Map.of(1L,o.data().minusDays(300)),o.data().minusDays(30),o.data().plusDays(1),30);assertEquals(0L,r.get("novos"));assertEquals(1L,r.get("recorrentes"));}
 @Test void arquivosSaoReaisEProtegemFormulas()throws Exception{
  var snapshot=m("meta",m("inicio","2026-12-01","fimExclusivo","2026-12-04","zona","America/Fortaleza"),"filtros",Map.of(),"produtos",List.of(m("nome","=HYPERLINK(1)","receita",new BigDecimal("12.34"))));
  var csv=new String(AnalyticsExportador.exportar(snapshot,"produtos","nome,receita","csv"),java.nio.charset.StandardCharsets.UTF_8);assertTrue(csv.contains("'=HYPERLINK"));assertTrue(csv.contains("12.34"));
  var xlsx=AnalyticsExportador.exportar(snapshot,"produtos","nome,receita","xlsx");int count=0;String xml="";try(var zip=new ZipInputStream(new ByteArrayInputStream(xlsx))){ZipEntry e;while((e=zip.getNextEntry())!=null){count++;if(e.getName().endsWith("sheet1.xml"))xml=new String(zip.readAllBytes(),java.nio.charset.StandardCharsets.UTF_8);}}assertEquals(5,count);assertTrue(xml.contains("<v>12.34</v>"));assertFalse(xml.contains("<f>"));
  var pdf=AnalyticsExportador.exportar(snapshot,"produtos","nome,receita","pdf");assertEquals("%PDF",new String(pdf,0,4,java.nio.charset.StandardCharsets.US_ASCII));
 }
}
