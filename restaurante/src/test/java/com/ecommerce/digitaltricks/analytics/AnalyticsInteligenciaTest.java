package com.ecommerce.digitaltricks.analytics;
import static com.ecommerce.digitaltricks.analytics.AnalyticsMotor.*;
import static org.junit.jupiter.api.Assertions.*;
import org.junit.jupiter.api.Test;
import java.math.BigDecimal;
import java.time.*;
import java.util.*;

/** Previsão, anomalias, sugestões, metas, alertas e agendas: regras puras, sem banco. */
class AnalyticsInteligenciaTest {
 static final LocalDate HOJE=LocalDate.of(2026,12,3); // quinta-feira
 static long seq=1;
 static Ordem venda(LocalDate dia,String valor,long produto,int qtd){
  var item=new Item(produto,"Produto "+produto,"Pratos","Padrão",qtd,new BigDecimal(valor),List.of());
  return new Ordem(seq++,1L,"Loja",dia.atTime(12,0),"ENTREGUE","APROVADO","DELIVERY","PIX","",BigDecimal.ZERO,BigDecimal.ZERO,new BigDecimal(valor),1L,false,null,null,"Centro",List.of(item),Map.of());
 }
 /** 8 semanas de histórico: todo dia R$ 100 (2 pedidos de R$ 50, 3 unidades do produto 7). */
 static List<Ordem> historico(){
  List<Ordem> r=new ArrayList<>();
  for(LocalDate d=HOJE.minusWeeks(8);d.isBefore(HOJE);d=d.plusDays(1)){r.add(venda(d,"50",7,1));r.add(venda(d,"50",7,2));}
  return r;
 }

 @Test void previsaoTemFaixaESemHistoricoNaoInventaNumero(){
  var p=AnalyticsInteligencia.previsao(historico(),HOJE,7,0);
  assertEquals(true,p.get("disponivel"));
  @SuppressWarnings("unchecked") var dias=(List<Map<String,Object>>)p.get("dias");
  assertEquals(7,dias.size());
  assertEquals(new BigDecimal("100.00"),dias.get(0).get("vendas"));
  assertEquals(new BigDecimal("100.00"),dias.get(0).get("vendasMin"));
  assertEquals(2.0,dias.get(0).get("pedidos"));
  var h=historico();var vazio=AnalyticsInteligencia.previsao(h.subList(h.size()-10,h.size()),HOJE,7,0); // só 5 dias de uso
  assertEquals(false,vazio.get("disponivel"));
  assertNotNull(vazio.get("motivo"));
  @SuppressWarnings("unchecked") var semBase=(List<Map<String,Object>>)vazio.get("dias");
  assertTrue(semBase.stream().allMatch(d->d.get("vendas")==null));
 }

 @Test void anomaliaApontaDiaForaDoPadraoENaoDiasNormais(){
  var base=new ArrayList<>(historico());
  LocalDate ontem=HOJE.minusDays(1);
  base.removeIf(o->o.data().toLocalDate().equals(ontem));
  base.add(venda(ontem,"10",7,1)); // R$ 10 contra R$ 100 de costume
  var achados=AnalyticsInteligencia.anomalias(base,HOJE.minusDays(7),ontem,0);
  assertFalse(achados.isEmpty());
  assertTrue(achados.stream().allMatch(a->a.get("dia").equals(ontem.toString())));
  assertTrue(achados.stream().anyMatch(a->"vendas".equals(a.get("metrica"))&&"Abaixo do normal".equals(a.get("direcao"))));
  assertTrue(AnalyticsInteligencia.anomalias(historico(),HOJE.minusDays(7),ontem,0).isEmpty());
 }

 @Test void sugestaoDeProducaoEReposicao(){
  var s=AnalyticsInteligencia.sugestoes(historico(),HOJE,0,List.of(new AnalyticsInteligencia.Saldo(7L,"Produto 7",5,4)));
  @SuppressWarnings("unchecked") var producao=(List<Map<String,Object>>)s.get("producao");
  assertEquals(1,producao.size());
  assertEquals(3,producao.get(0).get("sugerido"));
  @SuppressWarnings("unchecked") var repor=(List<Map<String,Object>>)s.get("reposicao");
  // 7 dias × 3 unidades + mínimo 4 − saldo 5 = 20
  assertEquals(20,repor.get(0).get("repor"));
 }

 @Test void metasDiariasEPorModalidade(){
  var resumo=m("vendas",new BigDecimal("300.00"),"pedidos",6,"concluidos",6,"cancelamento",0d,"ticket",new BigDecimal("50.00"),"preparo",m("media",20d));
  var modalidades=List.of(m("nome","DELIVERY","vendas",new BigDecimal("300.00")));
  var metas=AnalyticsInteligencia.avaliarMetas(List.of(
    m("indicador","vendas","valor",100,"base","dia"),
    m("indicador","preparo","valor",15,"base","recorte"),
    m("indicador","vendas","valor",500,"base","recorte","modalidade","DELIVERY"),
    m("indicador","inventado","valor",1)),resumo,modalidades,3,"");
  assertEquals(3,metas.size());
  assertEquals(300.0,metas.get(0).get("alvo"));
  assertEquals("Meta atingida",metas.get(0).get("situacao"));
  assertEquals("Acima do limite",metas.get(1).get("situacao"));
  assertEquals("Abaixo da meta",metas.get(2).get("situacao"));
  // Formato antigo continua valendo.
  assertEquals(1,AnalyticsInteligencia.normalizarMetas(Map.of("vendas",1000)).size());
 }

 @Test void alertaTrazEvidenciaCaminhoERespeitaAmostraESilencio(){
  var resumo=m("pedidos",20,"cancelados",5L,"cancelamento",25d,"vendas",new BigDecimal("500"),"pedidosComVenda",15,"concluidos",15,"ticket",new BigDecimal("33.33"),"preparo",m("amostra",15,"p90",20d,"mediana",15d),"entrega",m("amostra",0));
  var config=AnalyticsInteligencia.configAlertas(Map.of());
  var alertas=AnalyticsInteligencia.avaliarAlertas(config,resumo,null,List.of(),List.of(),"2026-12-02",HOJE);
  var cancel=alertas.stream().filter(a->"cancelamento".equals(a.get("tipo"))).findFirst().orElseThrow();
  assertNotNull(cancel.get("evidencia"));assertNotNull(cancel.get("impacto"));assertEquals("2026-12-02",cancel.get("periodo"));
  @SuppressWarnings("unchecked") var caminho=(Map<String,Object>)cancel.get("caminho");
  assertEquals("vendas",caminho.get("aba"));
  // Amostra mínima maior que os pedidos: não alerta.
  var exigente=AnalyticsInteligencia.configAlertas(Map.of("tipos",Map.of("cancelamento",Map.of("amostra",50))));
  assertTrue(AnalyticsInteligencia.avaliarAlertas(exigente,resumo,null,List.of(),List.of(),"x",HOJE).stream().noneMatch(a->"cancelamento".equals(a.get("tipo"))));
  // Silenciado até hoje: não alerta; amanhã volta.
  var silencio=AnalyticsInteligencia.configAlertas(Map.of("tipos",Map.of("cancelamento",Map.of("silenciadoAte",HOJE.toString()))));
  assertTrue(AnalyticsInteligencia.avaliarAlertas(silencio,resumo,null,List.of(),List.of(),"x",HOJE).stream().noneMatch(a->"cancelamento".equals(a.get("tipo"))));
  assertTrue(AnalyticsInteligencia.avaliarAlertas(silencio,resumo,null,List.of(),List.of(),"x",HOJE.plusDays(1)).stream().anyMatch(a->"cancelamento".equals(a.get("tipo"))));
 }

 @Test void agendaDosAlertasRodaUmaVezNoHorario(){
  var agenda=AnalyticsInteligencia.agendaAlertas(Map.of("agenda",Map.of("frequencia","DIARIO","horario","08:00","zona","America/Fortaleza")));
  Instant antes=Instant.parse("2026-12-03T10:59:00Z"),depois=Instant.parse("2026-12-03T11:01:00Z"); // 07:59 e 08:01 em Fortaleza
  assertNull(agenda.diaParaConferir(antes,null));
  assertEquals(HOJE,agenda.diaParaConferir(depois,null));
  assertNull(agenda.diaParaConferir(depois,HOJE));
  var semanal=AnalyticsInteligencia.agendaAlertas(Map.of("agenda",Map.of("frequencia","SEMANAL","horario","08:00")));
  assertNull(semanal.diaParaConferir(depois,null)); // quinta
  assertEquals(LocalDate.of(2026,12,7),semanal.diaParaConferir(Instant.parse("2026-12-07T12:00:00Z"),null));
  assertFalse(AnalyticsInteligencia.agendaAlertas(null).ligada());
 }

 @Test void periodosDasAgendasDeRelatorio(){
  var mensal=AnalyticsRelatorioService.periodoAgendado("MENSAL",LocalDate.of(2026,12,1));
  assertEquals(LocalDate.of(2026,11,1),mensal[0]);assertEquals(LocalDate.of(2026,11,30),mensal[1]);
  var semanal=AnalyticsRelatorioService.periodoAgendado("SEMANAL",LocalDate.of(2026,12,7));
  assertEquals(LocalDate.of(2026,11,30),semanal[0]);assertEquals(LocalDate.of(2026,12,6),semanal[1]);
  var diario=AnalyticsRelatorioService.periodoAgendado("DIARIO",HOJE);
  assertEquals(HOJE.minusDays(1),diario[0]);assertEquals(HOJE.minusDays(1),diario[1]);
  assertEquals(Instant.parse("2026-12-01T11:00:00Z"),AnalyticsRelatorioService.proxima("MENSAL","08:00","America/Fortaleza",Instant.parse("2026-11-15T12:00:00Z")));
 }
}
