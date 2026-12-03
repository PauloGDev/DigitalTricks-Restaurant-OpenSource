package com.ecommerce.digitaltricks.analytics;

import java.math.*;
import java.time.*;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Cálculos puros. Valores ausentes permanecem null; receita de itens nunca inclui frete. */
public final class AnalyticsMotor {
 public record Item(Long id,String nome,String categoria,String variacao,int quantidade,BigDecimal bruto,List<String> adicionais) {}
 public record Ordem(Long id,Long unidade,String loja,LocalDateTime data,String status,String pagamento,String modalidade,
     String forma,String cupom,BigDecimal desconto,BigDecimal frete,BigDecimal total,Long cliente,boolean agendado,
     String motivo,Integer mesa,String bairro,List<Item> itens,Map<String,LocalDateTime> eventos) {}
 public static final Set<String> FINAIS=Set.of("ENTREGUE","RETIRADO");
 public static final Set<String> REEMBOLSOS=Set.of("ESTORNADO","REEMBOLSADO");
 public static final BigDecimal ZERO=new BigDecimal("0.00");
 public static BigDecimal n(BigDecimal v){return v==null?ZERO:v;}
 public static BigDecimal dinheiro(BigDecimal v){return n(v).setScale(2,RoundingMode.HALF_UP);}
 public static Map<String,Object> m(Object...pares){Map<String,Object> m=new LinkedHashMap<>();for(int i=0;i<pares.length;i+=2)m.put((String)pares[i],pares[i+1]);return m;}
 public static Double razao(double a,double b){return b==0?null:Math.round(a/b*10000d)/100d;}
 public static BigDecimal dividir(BigDecimal v,long n){return n==0?null:v.divide(BigDecimal.valueOf(n),2,RoundingMode.HALF_UP);}
 public static LocalDate dia(Ordem o,AnalyticsFiltro f){return o.data.minusHours(f.virada()).toLocalDate();}
 public static boolean concluido(Ordem o){return FINAIS.contains(o.status);}
 public static boolean venda(Ordem o){return concluido(o)&&!REEMBOLSOS.contains(o.pagamento);}
 public static BigDecimal bruto(Ordem o){return dinheiro(o.itens.stream().map(Item::bruto).map(AnalyticsMotor::n).reduce(ZERO,BigDecimal::add));}
 public static BigDecimal desconto(Ordem o){return n(o.desconto).max(ZERO).min(bruto(o));}
 public static BigDecimal liquido(Ordem o){return venda(o)?bruto(o).subtract(desconto(o)):ZERO;}
 public static boolean filtrar(Ordem o,AnalyticsFiltro f){
   return (f.modalidade().isEmpty()||f.modalidade().equals(o.modalidade))&&(f.pagamento().isEmpty()||f.pagamento().equals(o.forma))
    &&(f.status().isEmpty()||f.status().equals(o.status))&&(f.cupom().isEmpty()||f.cupom().equalsIgnoreCase(o.cupom))
    &&(f.produto()==null||o.itens.stream().anyMatch(i->f.produto().equals(i.id)))
    &&(f.categoria().isEmpty()||o.itens.stream().anyMatch(i->i.categoria.toLowerCase(Locale.ROOT).contains(f.categoria().toLowerCase(Locale.ROOT))))
    &&(f.busca().isEmpty()||String.valueOf(o.id).contains(f.busca())||o.itens.stream().anyMatch(i->i.nome.toLowerCase(Locale.ROOT).contains(f.busca().toLowerCase(Locale.ROOT))))
    &&(f.diaSemana()==null||dia(o,f).getDayOfWeek().getValue()==f.diaSemana())&&(f.hora()==null||o.data.getHour()==f.hora())
    &&(f.agendado()==null||f.agendado()==o.agendado);
 }
 public static Map<String,Object> resumo(List<Ordem> lista){
   var concluidos=lista.stream().filter(AnalyticsMotor::concluido).toList();
   var vendas=lista.stream().filter(AnalyticsMotor::venda).toList();
   BigDecimal bruto=concluidos.stream().map(AnalyticsMotor::bruto).reduce(ZERO,BigDecimal::add);
   BigDecimal descontos=concluidos.stream().map(AnalyticsMotor::desconto).reduce(ZERO,BigDecimal::add);
   BigDecimal estornos=concluidos.stream().filter(o->REEMBOLSOS.contains(o.pagamento)).map(o->bruto(o).subtract(desconto(o))).reduce(ZERO,BigDecimal::add);
   BigDecimal liquido=bruto.subtract(descontos).subtract(estornos);
   long cancelados=lista.stream().filter(o->o.status.equals("CANCELADO")).count();
   BigDecimal recebido=lista.stream().filter(o->o.pagamento.equals("APROVADO")).map(o->n(o.total)).reduce(ZERO,BigDecimal::add);
   BigDecimal pendente=lista.stream().filter(o->!o.status.equals("CANCELADO")&&!o.pagamento.equals("APROVADO")&&!REEMBOLSOS.contains(o.pagamento)).map(o->n(o.total)).reduce(ZERO,BigDecimal::add);
   return m("pedidos",lista.size(),"concluidos",concluidos.size(),"pedidosComVenda",vendas.size(),"bruto",bruto,"descontos",descontos,"estornos",estornos,"vendas",liquido,
      "ticket",dividir(liquido,vendas.size()),"cancelados",cancelados,"cancelamento",razao(cancelados,lista.size()),
      "itens",vendas.stream().flatMap(o->o.itens.stream()).mapToInt(Item::quantidade).sum(),"recebimentosRegistrados",recebido,"pendente",pendente,
      "frete",concluidos.stream().filter(AnalyticsMotor::venda).map(o->n(o.frete)).reduce(ZERO,BigDecimal::add),
      "preparo",tempos(lista,"EM_PREPARO","PRONTO"),"entrega",tempos(lista,"SAIU_PARA_ENTREGA","ENTREGUE"),"margem",null,"noPrazo",null);
 }
 public static Map<String,Object> tempos(List<Ordem> lista,String inicio,String fim){
   List<Double> v=lista.stream().map(o->minutos(o.eventos.get(inicio),o.eventos.get(fim))).filter(Objects::nonNull).sorted().toList();
   int n=v.size();return m("amostra",n,"media",n==0?null:Math.round(v.stream().mapToDouble(Double::doubleValue).average().orElse(0)*10)/10d,
     "mediana",n==0?null:n%2==0?(v.get(n/2-1)+v.get(n/2))/2:v.get(n/2),"p90",n==0?null:v.get((int)Math.ceil(n*.9)-1));
 }
 public static Double minutos(LocalDateTime inicio,LocalDateTime fim){return inicio==null||fim==null||fim.isBefore(inicio)?null:Duration.between(inicio,fim).toSeconds()/60d;}
 public static List<Map<String,Object>> grupos(List<Ordem> lista,Function<Ordem,String> chave){
   return lista.stream().collect(Collectors.groupingBy(chave,TreeMap::new,Collectors.toList())).entrySet().stream()
     .map(e->{var r=resumo(e.getValue());r.put("nome",e.getKey());return r;}).toList();
 }
 public static List<Map<String,Object>> serie(List<Ordem> lista,AnalyticsFiltro f){
   var grupos=lista.stream().collect(Collectors.groupingBy(o->dia(o,f)));List<Map<String,Object>> r=new ArrayList<>();
   for(var d=f.inicio();!d.isAfter(f.fim());d=d.plusDays(1)){var l=grupos.getOrDefault(d,List.of());r.add(m("dia",d.toString(),"pedidos",l.size(),"vendas",l.stream().map(AnalyticsMotor::liquido).reduce(ZERO,BigDecimal::add)));}return r;
 }
 public static List<Map<String,Object>> produtos(List<Ordem> lista){
   Map<String,Map<String,Object>> rows=new LinkedHashMap<>();
   for(var o:lista){if(!venda(o))continue;
     var bruto=bruto(o);BigDecimal restante=liquido(o);
     for(int idx=0;idx<o.itens.size();idx++){
       var i=o.itens.get(idx);String chave=i.id+"|"+i.nome+"|"+i.variacao;
       BigDecimal receita=idx==o.itens.size()-1?restante:bruto.signum()==0?ZERO:i.bruto.multiply(liquido(o)).divide(bruto,2,RoundingMode.HALF_UP).min(restante);
       restante=restante.subtract(receita);
       var r=rows.computeIfAbsent(chave,k->m("produtoId",i.id,"nome",i.nome,"variacao",i.variacao,"categoria",i.categoria,"quantidade",0,"receita",ZERO,"pedidos",0));
       r.put("quantidade",(int)r.get("quantidade")+i.quantidade);r.put("receita",((BigDecimal)r.get("receita")).add(receita));r.put("pedidos",(int)r.get("pedidos")+1);
     }
   }
   var result=new ArrayList<>(rows.values());result.sort(Comparator.comparing(r->(BigDecimal)r.get("receita"),Comparator.reverseOrder()));
   var total=result.stream().map(r->(BigDecimal)r.get("receita")).reduce(ZERO,BigDecimal::add);BigDecimal acumulado=ZERO;
   for(var r:result){BigDecimal receita=(BigDecimal)r.get("receita");r.put("abc",total.signum()==0?"Sem base":acumulado.compareTo(total.multiply(new BigDecimal("0.8")))<0?"A":acumulado.compareTo(total.multiply(new BigDecimal("0.95")))<0?"B":"C");acumulado=acumulado.add(receita);r.put("participacao",razao(receita.doubleValue(),total.doubleValue()));r.put("precoMedio",dividir(receita,(int)r.get("quantidade")));r.put("margem",null);}
   return result;
 }
 public static List<Map<String,Object>> pedidos(List<Ordem> lista){return lista.stream().sorted(Comparator.comparing(Ordem::data).reversed()).map(o->m("id",o.id,"data",o.data.toString(),"unidade",o.loja,"status",o.status,"modalidade",o.modalidade,"origem","Não registrada","aquisicao","Desconhecida","pagamento",o.forma,"statusPagamento",o.pagamento,"cupom",o.cupom,"bruto",bruto(o),"desconto",n(o.desconto),"frete",n(o.frete),"vendas",liquido(o),"total",n(o.total),"cliente",o.cliente==null?"Anônimo":"Cliente #"+o.cliente,"agendado",o.agendado,"mesa",o.mesa,"bairro",o.bairro,"motivo",o.motivo,"eventos",o.eventos)).toList();}
 public static List<Map<String,Object>> calor(List<Ordem> lista,AnalyticsFiltro f){
   List<Map<String,Object>> r=new ArrayList<>();for(int dia=1;dia<=7;dia++)for(int hora=0;hora<24;hora++){final int d=dia,h=hora;long n=lista.stream().filter(o->dia(o,f).getDayOfWeek().getValue()==d&&o.data.getHour()==h).count();r.add(m("dia",d,"hora",h,"pedidos",n));}return r;
 }
 public static Map<String,Object> clientes(List<Ordem> lista,Map<Long,LocalDateTime> primeiras,LocalDateTime desde,LocalDateTime ate,int janela){
   var vendas=lista.stream().filter(AnalyticsMotor::venda).toList();var identificados=vendas.stream().filter(o->o.cliente!=null).collect(Collectors.groupingBy(Ordem::cliente));
   List<Map<String,Object>> rows=new ArrayList<>();long novos=0;
   for(var e:identificados.entrySet()){
     var compras=e.getValue().stream().sorted(Comparator.comparing(Ordem::data)).toList();var primeira=primeiras.get(e.getKey());
     boolean novo=primeira!=null&&!primeira.isBefore(desde)&&primeira.isBefore(ate);if(novo)novos++;
     var valor=compras.stream().map(AnalyticsMotor::liquido).reduce(ZERO,BigDecimal::add);var ultimo=compras.getLast().data;
     rows.add(m("id",e.getKey(),"nome","Cliente #"+e.getKey(),"pedidos",compras.size(),"vendas",valor,"ticket",dividir(valor,compras.size()),"primeira",primeira,"ultima",ultimo,"recenciaDias",ChronoUnit.DAYS.between(ultimo,ate),"tipo",novo?"Novo":"Recorrente","segmento",ChronoUnit.DAYS.between(ultimo,ate)>janela?"Sem compra recente":compras.size()>1?"Frequente":"Uma compra no período"));
   }
   return m("novos",novos,"recorrentes",identificados.size()-novos,"identificados",identificados.size(),"pedidosIdentificados",vendas.stream().filter(o->o.cliente!=null).count(),"cobertura",razao(vendas.stream().filter(o->o.cliente!=null).count(),vendas.size()),"lista",rows);
 }
 public static List<Map<String,Object>> pares(List<Ordem> lista){
   Map<String,Integer> pares=new HashMap<>();for(var o:lista){if(!venda(o))continue;var nomes=o.itens.stream().map(Item::nome).distinct().sorted().toList();for(int i=0;i<nomes.size();i++)for(int j=i+1;j<nomes.size();j++)pares.merge(nomes.get(i)+" + "+nomes.get(j),1,Integer::sum);}
   return pares.entrySet().stream().sorted(Map.Entry.comparingByValue(Comparator.reverseOrder())).limit(20).map(e->m("combinacao",e.getKey(),"pedidos",e.getValue())).toList();
 }
}
