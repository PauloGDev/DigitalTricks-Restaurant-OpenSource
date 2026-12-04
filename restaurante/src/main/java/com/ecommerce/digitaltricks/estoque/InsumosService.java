package com.ecommerce.digitaltricks.estoque;

import com.ecommerce.digitaltricks.product.model.Produto;
import com.ecommerce.digitaltricks.order.model.*;
import com.ecommerce.digitaltricks.plano.*;
import com.ecommerce.digitaltricks.shared.security.EmpresaAccessService;
import com.ecommerce.digitaltricks.shared.exception.NotFoundException;
import jakarta.persistence.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.math.*;
import java.util.*;
import static com.ecommerce.digitaltricks.analytics.AnalyticsMotor.m;

@Service @Transactional
public class InsumosService {
 private final EntityManager em;
 private final EmpresaAccessService acesso;
 private final PlanoService planos;
 public InsumosService(EntityManager em,EmpresaAccessService acesso,PlanoService planos){this.em=em;this.acesso=acesso;this.planos=planos;}
 public record NovoInsumo(String nome,String unidade,BigDecimal minimo){}
 public record Movimento(String chave,String tipo,BigDecimal quantidade,String unidade,BigDecimal custoTotal,String motivo){}
 public record Ingrediente(Long insumoId,BigDecimal quantidade,String unidade){}
 public record Ficha(boolean ativo,Long variacaoId,BigDecimal rendimento,List<Ingrediente> ingredientes){}
 private void exigir(Long empresa,String usuario){acesso.exigirGestao(usuario,empresa);planos.exigir(empresa,Recurso.INSUMOS_CUSTOS);}
 private static String texto(String s,int limite,String campo){if(s==null||s.isBlank()||s.trim().length()>limite)throw new IllegalArgumentException(campo+" deve ter de 1 a "+limite+" caracteres.");return s.trim();}
 private static BigDecimal numero(BigDecimal n,boolean zero){if(n==null||(zero?n.signum()<0:n.signum()<=0)||n.compareTo(new BigDecimal("1000000000"))>0||n.scale()>6)throw new IllegalArgumentException("Use uma quantidade válida com até 6 casas decimais.");return n;}
 public static String base(String unidade){if(unidade==null)throw new IllegalArgumentException("Informe a unidade.");return switch(unidade){case "UN"->"UN";case "G","KG"->"G";case "ML","L"->"ML";default->throw new IllegalArgumentException("Use UN, G, KG, ML ou L.");};}
 public static BigDecimal converter(BigDecimal q,String unidade,String destino){numero(q,true);if(!base(unidade).equals(destino))throw new IllegalArgumentException("Unidades incompatíveis: não é possível converter peso, volume e unidades entre si.");if("UN".equals(unidade)&&q.stripTrailingZeros().scale()>0)throw new IllegalArgumentException("Unidades precisam ser inteiras.");return (Set.of("KG","L").contains(unidade)?q.multiply(new BigDecimal("1000")):q).setScale(6,RoundingMode.UNNECESSARY);}
 private Insumo insumo(Long empresa,Long id,boolean bloquear){if(id==null)throw new IllegalArgumentException("Selecione um insumo.");var i=em.find(Insumo.class,id,bloquear?LockModeType.PESSIMISTIC_WRITE:LockModeType.NONE);if(i==null||!i.empresaId.equals(empresa))throw new NotFoundException("Insumo não encontrado nesta unidade.");return i;}
 @Transactional(readOnly=true) public Map<String,Object> consultar(Long empresa,String usuario,int pagina){
  exigir(empresa,usuario);if(pagina<0||pagina>100000)throw new IllegalArgumentException("Página inválida.");
  var insumos=em.createQuery("from Insumo where empresaId=:e order by nome",Insumo.class).setParameter("e",empresa).setMaxResults(5001).getResultList();
  if(insumos.size()>5000)throw new IllegalArgumentException("Esta consulta suporta até 5 mil insumos por unidade.");
  var produtos=em.createQuery("from Produto p where p.empresa.id=:e order by p.nome",Produto.class).setParameter("e",empresa).setMaxResults(5001).getResultList();
  if(produtos.size()>5000)throw new IllegalArgumentException("Esta consulta suporta até 5 mil produtos por unidade.");
  var movimentos=em.createQuery("from MovimentoInsumo where empresaId=:e order by id desc",MovimentoInsumo.class).setParameter("e",empresa).setFirstResult(pagina*50).setMaxResults(51).getResultList();
  return m("insumos",insumos,"produtos",produtos.stream().map(p->m("id",p.getId(),"nome",p.getNome(),"ativo",p.isEstoqueAvancado(),"variacoes",p.getVariacoes().stream().map(v->m("id",v.getId(),"nome",v.getNome())).toList())).toList(),"movimentos",movimentos.stream().limit(50).toList(),"mais",movimentos.size()>50,"pagina",pagina);
 }
 public Insumo criar(Long empresa,String usuario,NovoInsumo r){exigir(empresa,usuario);var i=new Insumo();i.empresaId=empresa;i.nome=texto(r.nome(),120,"Nome");i.unidade=base(r.unidade());i.minimo=converter(r.minimo(),r.unidade(),i.unidade);em.persist(i);return i;}
 public Insumo movimentar(Long empresa,Long id,String usuario,Movimento r){
  exigir(empresa,usuario);String chave=texto(r.chave(),100,"Identificador");var i=insumo(empresa,id,true);
  var anterior=em.createQuery("from MovimentoInsumo where empresaId=:e and chave=:c",MovimentoInsumo.class).setParameter("e",empresa).setParameter("c",chave).getResultList();
  if(!anterior.isEmpty()){if(!anterior.getFirst().insumoId.equals(id))throw new IllegalArgumentException("Identificador já utilizado em outro insumo.");return i;}
  if(r.tipo()==null||!Set.of("COMPRA","PERDA","AJUSTE_ENTRADA","AJUSTE_SAIDA").contains(r.tipo()))throw new IllegalArgumentException("Tipo de movimento inválido.");
  var q=converter(numero(r.quantidade(),false),r.unidade(),i.unidade);
  boolean entrada=Set.of("COMPRA","AJUSTE_ENTRADA").contains(r.tipo());
  BigDecimal custo=i.custoMedio;
  if(entrada&&i.saldo.add(q).compareTo(new BigDecimal("1000000000000"))>0)throw new IllegalArgumentException("Saldo acima do limite permitido.");
  if(entrada){
   numero(r.custoTotal(),true);custo=r.custoTotal().divide(q,8,RoundingMode.HALF_UP);
   if(custo.compareTo(new BigDecimal("1000000000"))>0)throw new IllegalArgumentException("Custo por unidade acima do limite permitido.");
   i.custoMedio=i.saldo.multiply(i.custoMedio).add(r.custoTotal()).divide(i.saldo.add(q),8,RoundingMode.HALF_UP);
  }else if(i.saldo.compareTo(q)<0)throw new IllegalArgumentException("Quantidade maior que o saldo disponível.");
  i.saldo=i.saldo.add(entrada?q:q.negate());
  registrar(i,r.tipo(),chave,entrada?q:q.negate(),custo,texto(r.motivo(),250,"Motivo"),usuario);return i;
 }
 private Produto produto(Long empresa,Long id,boolean bloquear){var p=em.find(Produto.class,id,bloquear?LockModeType.PESSIMISTIC_WRITE:LockModeType.NONE);if(p==null||!p.getEmpresa().getId().equals(empresa))throw new NotFoundException("Produto não encontrado nesta unidade.");return p;}
 private long variacao(Produto p,Long id){long v=id==null?0:id;if(v!=0&&p.getVariacoes().stream().noneMatch(x->x.getId().equals(v)))throw new IllegalArgumentException("Variação não pertence ao produto.");return v;}
 private List<FichaIngrediente> ficha(Long produto,long variacao){return em.createQuery("from FichaIngrediente where produtoId=:p and variacaoId=:v order by insumoId",FichaIngrediente.class).setParameter("p",produto).setParameter("v",variacao).getResultList();}
 @Transactional(readOnly=true) public Map<String,Object> ficha(Long empresa,Long id,Long variacao,String usuario){exigir(empresa,usuario);var p=produto(empresa,id,false);var lista=ficha(id,variacao(p,variacao));return m("ativo",p.isEstoqueAvancado(),"ingredientes",lista.stream().map(f->{var i=insumo(empresa,f.insumoId,false);return m("insumoId",i.id,"nome",i.nome,"quantidade",f.quantidade,"unidade",i.unidade,"custo",f.quantidade.multiply(i.custoMedio));}).toList());}
 public Map<String,Object> salvarFicha(Long empresa,Long id,String usuario,Ficha r){
  exigir(empresa,usuario);var p=produto(empresa,id,true);long v=variacao(p,r.variacaoId());
  if(r.ingredientes()==null||r.ingredientes().size()>100)throw new IllegalArgumentException("A ficha aceita até 100 ingredientes.");
  if(r.ativo()&&r.ingredientes().isEmpty())throw new IllegalArgumentException("Inclua os ingredientes antes de ativar o estoque avançado.");
  var rendimento=numero(r.rendimento(),false);var ids=new HashSet<Long>();var novas=new ArrayList<FichaIngrediente>();
  for(var x:r.ingredientes()){
   var i=insumo(empresa,x.insumoId(),false);if(!ids.add(i.id))throw new IllegalArgumentException("Agrupe as quantidades do mesmo ingrediente.");
   var q=converter(numero(x.quantidade(),false),x.unidade(),i.unidade).divide(rendimento,6,RoundingMode.HALF_UP);
   if(q.signum()==0)throw new IllegalArgumentException("Quantidade por porção muito pequena.");
   if("UN".equals(i.unidade)&&q.stripTrailingZeros().scale()>0)throw new IllegalArgumentException("A quantidade por porção de UN precisa ser inteira. Use peso ou volume para fracionar.");
   var f=new FichaIngrediente();f.produtoId=id;f.variacaoId=v;f.insumoId=i.id;f.quantidade=q;novas.add(f);
  }
  ficha(id,v).forEach(em::remove);em.flush();novas.forEach(em::persist);p.setEstoqueAvancado(r.ativo());if(r.ativo())p.setControlarEstoque(false);
  // Uma ficha base é usada pelas variações que não têm uma ficha própria.
  if(r.ativo()&&v!=0&&ficha(id,0).isEmpty()&&p.getVariacoes().stream().anyMatch(x->!x.getId().equals(v)&&ficha(id,x.getId()).isEmpty()))throw new IllegalArgumentException("Cadastre primeiro a ficha base para cobrir todas as variações.");
  return ficha(empresa,id,v,usuario);
 }
 /** Opera mesmo após downgrade: nunca permite vender sem baixar uma ficha já ativada. */
 public void baixar(Pedido pedido){
  if(pedido==null||pedido.getItens()==null||pedido.getEmpresa()==null)return;
  Long empresa=pedido.getEmpresa().getId();
  var produtos=new TreeMap<Long,Produto>();pedido.getItens().forEach(it->{if(it.getProduto()!=null)produtos.put(it.getProduto().getId(),it.getProduto());});
  produtos.replaceAll((id,p)->produto(empresa,id,true));
  var receitas=new LinkedHashMap<ItemPedido,List<FichaIngrediente>>();var totais=new TreeMap<Long,BigDecimal>();
  for(var it:pedido.getItens()){
   if(it.getProduto()==null||!produtos.get(it.getProduto().getId()).isEstoqueAvancado()||it.getCustoIngredientes()!=null||it.isEstoqueBaixado())continue;
   var lista=ficha(it.getProduto().getId(),it.getVariacao()==null?0:it.getVariacao().getId());
   if(lista.isEmpty())lista=ficha(it.getProduto().getId(),0);
   if(lista.isEmpty())throw new IllegalArgumentException("Ficha técnica incompleta para "+it.getNomeProduto()+". Contate o restaurante.");
   receitas.put(it,lista);for(var f:lista)totais.merge(f.insumoId,f.quantidade.multiply(BigDecimal.valueOf(it.getQuantidade())),BigDecimal::add);
  }
  var saldos=new HashMap<Long,Insumo>();
  for(var total:totais.entrySet()){var i=insumo(empresa,total.getKey(),true);if(i.saldo.compareTo(total.getValue())<0)throw new IllegalArgumentException("Um dos produtos está sem ingredientes suficientes. Atualize seu pedido ou contate o restaurante.");saldos.put(i.id,i);}
  for(var entrada:receitas.entrySet()){
   var it=entrada.getKey();BigDecimal custo=BigDecimal.ZERO;
   for(var f:entrada.getValue()){
    var i=saldos.get(f.insumoId);var c=new ConsumoInsumo();c.insumoId=i.id;c.nome=i.nome;c.unidade=i.unidade;c.quantidade=f.quantidade.multiply(BigDecimal.valueOf(it.getQuantidade()));c.custoUnitario=i.custoMedio;c.chave=UUID.randomUUID().toString();
    i.saldo=i.saldo.subtract(c.quantidade);registrar(i,"CONSUMO",c.chave,c.quantidade.negate(),c.custoUnitario,"Produção de "+it.getNomeProduto(),"PEDIDO");it.getConsumos().add(c);custo=custo.add(c.custo());
   }
   it.setCustoIngredientes(custo);
   // Adicionais e remoções ainda não têm ficha própria; não apresentar margem completa nesses itens.
   it.setCustoCompleto(it.getOpcionais()==null||it.getOpcionais().isEmpty());
  }
 }
 public void devolver(Pedido pedido,boolean antesDoPreparo){
  if(pedido==null||pedido.getEmpresa()==null)return;
  // Pedido cancelado após preparo conserva a baixa física e seu custo (desperdício).
  if(!antesDoPreparo)return;
  var consumos=pedido.getItens().stream().flatMap(it->it.getConsumos().stream()).filter(c->!c.devolvido).sorted(Comparator.comparing(c->c.insumoId)).toList();
  for(var c:consumos){var i=insumo(pedido.getEmpresa().getId(),c.insumoId,true);
   boolean existe=!em.createQuery("select m.id from MovimentoInsumo m where m.empresaId=:e and m.chave=:c",Long.class).setParameter("e",i.empresaId).setParameter("c","devolucao-"+c.chave).getResultList().isEmpty();
   if(!existe){i.custoMedio=i.saldo.multiply(i.custoMedio).add(c.custo()).divide(i.saldo.add(c.quantidade),8,RoundingMode.HALF_UP);i.saldo=i.saldo.add(c.quantidade);registrar(i,"DEVOLUCAO","devolucao-"+c.chave,c.quantidade,c.custoUnitario,"Cancelamento antes do preparo do pedido #"+pedido.getId(),"PEDIDO");}
   c.devolvido=true;
  }
 }
 private void registrar(Insumo i,String tipo,String chave,BigDecimal q,BigDecimal custo,String motivo,String usuario){var m=new MovimentoInsumo();m.empresaId=i.empresaId;m.insumoId=i.id;m.nome=i.nome;m.unidade=i.unidade;m.tipo=tipo;m.chave=chave;m.quantidade=q;m.custoUnitario=custo;m.saldoDepois=i.saldo;m.motivo=motivo.length()>250?motivo.substring(0,250):motivo;m.responsavel=usuario;em.persist(m);}
}
