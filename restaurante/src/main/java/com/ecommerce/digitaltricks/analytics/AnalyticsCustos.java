package com.ecommerce.digitaltricks.analytics;
import com.ecommerce.digitaltricks.order.model.Pedido;
import java.math.*;
import java.util.*;
import java.util.stream.Collectors;
import static com.ecommerce.digitaltricks.analytics.AnalyticsMotor.*;

/** Mesma coorte de pedidos do painel. Custos são históricos, receita proporcional ao desconto do pedido. */
public final class AnalyticsCustos {
 private AnalyticsCustos(){}
 public static Map<String,Object> calcular(List<Pedido> registros,List<Ordem> recorte){
  var porId=registros.stream().collect(Collectors.toMap(Pedido::getId,p->p));
  var grupos=new LinkedHashMap<String,Acumulador>();var total=new Acumulador();
  for(var o:recorte){var p=porId.get(o.id());if(p==null)continue;
   if("CANCELADO".equals(o.status())||REEMBOLSOS.contains(o.pagamento())){
    for(var it:p.getItens())for(var c:it.getConsumos())if(!c.devolvido)total.desperdicio=total.desperdicio.add(c.custo());
   }
   if(!venda(o))continue;
   BigDecimal bruto=bruto(o), restante=liquido(o);int indice=0;
   for(var it:p.getItens()){
    String chave=(it.getProduto()==null?"excluido-"+it.getNomeProduto():it.getProduto().getId())+":"+(it.getVariacao()==null?0:it.getVariacao().getId());
    var a=grupos.computeIfAbsent(chave,k->{var novo=new Acumulador();novo.produto=it.getProduto()==null?null:it.getProduto().getId();novo.nome=it.getNomeProduto();novo.variacao=it.getVariacao()==null?"Padrão":it.getVariacao().getNome();return novo;});
    var receita=++indice==p.getItens().size()?restante:bruto.signum()==0?ZERO:it.getTotalItem().multiply(liquido(o)).divide(bruto,2,RoundingMode.HALF_UP).min(restante);restante=restante.subtract(receita);boolean conhecido=it.getCustoIngredientes()!=null&&it.isCustoCompleto();
    for(var x:List.of(a,total)){x.quantidade+=it.getQuantidade();if(conhecido){x.cobertos+=it.getQuantidade();x.cmv=x.cmv.add(it.getCustoIngredientes());x.receita=x.receita.add(receita);}}
   }
  }
  return m("resumo",total.dto(),"produtos",grupos.values().stream().map(Acumulador::dto).toList());
 }
 private static final class Acumulador {
  Long produto;String nome,variacao;long quantidade,cobertos;BigDecimal cmv=ZERO,receita=ZERO,desperdicio=ZERO;
  Map<String,Object> dto(){return m("produtoId",produto,"nome",nome,"variacao",variacao,"quantidade",quantidade,"itensComCusto",cobertos,"coberturaCusto",razao(cobertos,quantidade),"vendasComCusto",cobertos==0?null:dinheiro(receita),"cmv",cobertos==0?null:dinheiro(cmv),"resultadoIngredientes",cobertos==0?null:dinheiro(receita.subtract(cmv)),"margemIngredientes",cobertos==0?null:razao(receita.subtract(cmv).doubleValue(),receita.doubleValue()),"custoCancelamentos",dinheiro(desperdicio));}
 }
}
