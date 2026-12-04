package com.ecommerce.digitaltricks.analytics;

import static com.ecommerce.digitaltricks.analytics.AnalyticsMotor.*;
import com.ecommerce.digitaltricks.admin.enums.PapelEmpresa;
import com.ecommerce.digitaltricks.admin.repository.UsuarioEmpresaRepository;
import com.ecommerce.digitaltricks.order.model.*;
import com.ecommerce.digitaltricks.order.repository.*;
import com.ecommerce.digitaltricks.product.repository.ProdutoRepository;
import com.ecommerce.digitaltricks.mesa.repository.ComandaMesaRepository;
import com.ecommerce.digitaltricks.shared.security.EmpresaAccessService;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.persistence.EntityManager;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.core.env.Environment;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.jpa.domain.Specification;
import java.time.*;
import java.math.*;
import java.util.*;
import java.util.stream.Collectors;

@Service
@Transactional(readOnly=true)
public class Analytics360Service {
 private final PedidoRepository pedidos; private final PedidoStatusLogRepository logs;
 private final EmpresaAccessService acesso; private final UsuarioEmpresaRepository vinculos;
 private final ProdutoRepository produtos; private final ComandaMesaRepository comandas;
 private final AnalyticsPreferenciaRepository preferencias; private final ObjectMapper json;
 private final EntityManager em; private final Environment env;
 private final com.ecommerce.digitaltricks.plano.PlanoService planos;
 public Analytics360Service(PedidoRepository pedidos,PedidoStatusLogRepository logs,EmpresaAccessService acesso,
    UsuarioEmpresaRepository vinculos,ProdutoRepository produtos,ComandaMesaRepository comandas,
    AnalyticsPreferenciaRepository preferencias,ObjectMapper json,EntityManager em,Environment env,com.ecommerce.digitaltricks.plano.PlanoService planos){
   this.planos=planos;
   this.pedidos=pedidos;this.logs=logs;this.acesso=acesso;this.vinculos=vinculos;this.produtos=produtos;
   this.comandas=comandas;this.preferencias=preferencias;this.json=json;this.em=em;this.env=env;
 }
 private static String s(Object v){return v==null?"Não informado":v.toString();}
 public Map<String,Object> consultar(Long empresa,String usuario,Map<String,String> params){return consultar(empresa,usuario,params,null);}
 /**
  * {@code unidadesFixas}: escopo congelado de um relatório em segundo plano. O acesso a cada unidade é
  * conferido de novo aqui, na hora de executar; quem perdeu o acesso não recebe os dados.
  */
 public Map<String,Object> consultar(Long empresa,String usuario,Map<String,String> params,List<Long> unidadesFixas){
   acesso.exigirGestao(usuario,empresa);
   var autorizadas=vinculos.findByUsuarioUsernameAndAtivoTrue(usuario).stream()
     .filter(v->v.getPapel()==PapelEmpresa.DONO||v.getPapel()==PapelEmpresa.GERENTE).toList();
   String unidade=params.getOrDefault("unidade",empresa.toString());
   List<Long> ids=unidadesFixas!=null?List.copyOf(unidadesFixas):"todas".equals(unidade)?autorizadas.stream().map(v->v.getEmpresa().getId()).toList():List.of(Long.valueOf(unidade));
   if(ids.isEmpty())throw new IllegalArgumentException("Nenhuma unidade autorizada para este relatório.");
   for(Long id:ids)acesso.exigirGestao(usuario,id);
   // Plano do recorte: o menor entre as unidades. Consolidar exige Crescimento em todas.
   var plano=ids.stream().map(planos::efetivo).min(Comparator.naturalOrder()).orElse(com.ecommerce.digitaltricks.plano.Plano.ESSENCIAL);
   if(ids.size()>1&&!plano.inclui(com.ecommerce.digitaltricks.plano.Plano.CRESCIMENTO))throw new com.ecommerce.digitaltricks.plano.PlanoInsuficienteException(com.ecommerce.digitaltricks.plano.Recurso.COMPARACAO_UNIDADES);
   Instant agora=Instant.now();var f=AnalyticsFiltro.de(params,Clock.fixed(agora,ZoneOffset.UTC));
   // O legado armazena LocalDateTime no fuso da aplicação. Convertemos os limites, não reinterpretamos os registros.
   ZoneId origem=ZoneId.of(env.getProperty("app.storage-time-zone",ZoneId.systemDefault().getId())), zona=ZoneId.of(f.zona());
   var desde=f.desde();var ate=f.ate(agora);var anteriorDesde=desde.minusDays(f.dias());
   var anteriorAte=anteriorDesde.plus(Duration.between(desde,ate));
   // Base das anomalias: as 8 semanas antes do início do recorte (mesmo dia da semana).
   var baseDesde=desde.minusWeeks(AnalyticsInteligencia.SEMANAS);
   var inicioLeitura=f.comparar()&&anteriorDesde.isBefore(baseDesde)?anteriorDesde:baseDesde;
   var inicioEventos=f.comparar()?anteriorDesde:desde;
   LocalDateTime consultaDesde=inicioLeitura.withZoneSameInstant(origem).toLocalDateTime();
   LocalDateTime consultaAte=ate.withZoneSameInstant(origem).toLocalDateTime();
   var registros=ler(ids,consultaDesde,consultaAte);
   LocalDateTime eventosDesde=inicioEventos.withZoneSameInstant(origem).toLocalDateTime();
   Map<Long,Map<String,LocalDateTime>> eventos=new HashMap<>();
   var pedidoIds=registros.stream().filter(p->!p.getData().isBefore(eventosDesde)).map(Pedido::getId).toList();
   for(int i=0;i<pedidoIds.size();i+=500){
     for(var log:logs.findByPedidoIdInOrderByDataAsc(pedidoIds.subList(i,Math.min(i+500,pedidoIds.size())))){
       if(log.getStatus()==log.getStatusAnterior()||log.getData()==null)continue;
       eventos.computeIfAbsent(log.getPedido().getId(),k->new HashMap<>()).putIfAbsent(s(log.getStatus()),converter(log.getData(),origem,zona));
     }
   }
   List<Ordem> todas=registros.stream().map(p->normalizar(p,eventos.getOrDefault(p.getId(),Map.of()),origem,zona)).toList();
   var atual=todas.stream().filter(o->!o.data().isBefore(desde.toLocalDateTime())&&o.data().isBefore(ate.toLocalDateTime())&&filtrar(o,f)).toList();
   var anterior=f.comparar()?todas.stream().filter(o->!o.data().isBefore(anteriorDesde.toLocalDateTime())&&o.data().isBefore(anteriorAte.toLocalDateTime())&&filtrar(o,f)).toList():List.<Ordem>of();
   Map<Long,LocalDateTime> primeiras=new HashMap<>();
   // Primeira compra em todo o histórico autorizado, sem filtros de produto/cupom/período.
   var clientesIds=atual.stream().map(Ordem::cliente).filter(Objects::nonNull).distinct().toList();
   for(int i=0;i<clientesIds.size();i+=500){
     List<Object[]> rows=em.createQuery("select p.cliente.id,min(p.data) from Pedido p where p.empresa.id in :ids and p.cliente.id in :clientes and p.vinculadoAConta=true and p.status in :finais and p.statusPagamento not in :reembolsos group by p.cliente.id",Object[].class)
       .setParameter("ids",ids).setParameter("clientes",clientesIds.subList(i,Math.min(i+500,clientesIds.size())))
       .setParameter("finais",List.of(com.ecommerce.digitaltricks.order.enums.StatusPedido.ENTREGUE,com.ecommerce.digitaltricks.order.enums.StatusPedido.RETIRADO))
       .setParameter("reembolsos",List.of(com.ecommerce.digitaltricks.order.enums.StatusPagamento.ESTORNADO,com.ecommerce.digitaltricks.order.enums.StatusPagamento.REEMBOLSADO)).getResultList();
     rows.forEach(r->primeiras.put((Long)r[0],converter((LocalDateTime)r[1],origem,zona)));
   }
   List<Map<String,Object>> estoque=new ArrayList<>(),mesas=new ArrayList<>();
   for(Long id:ids){
     var pagina=produtos.findByEmpresaId(id,PageRequest.of(0,5000));
     if(pagina.hasNext())throw new IllegalArgumentException("O estoque desta unidade excede o limite de 5 mil produtos desta consulta.");
     for(var p:pagina){if(!p.isControlarEstoque())continue;
       long vendidos=atual.stream().filter(AnalyticsMotor::venda).flatMap(o->o.itens().stream()).filter(it->p.getId().equals(it.id())).mapToLong(Item::quantidade).sum();
       int saldo=p.getEstoque()==null?0:p.getEstoque(),min=p.getEstoqueMinimo()==null?0:p.getEstoqueMinimo();
       boolean variantes=!p.getVariacoes().isEmpty();
       estoque.add(m("id",p.getId(),"nome",p.getNome(),"unidade",p.getEmpresa().getNomeFantasia(),"estoque",saldo,"minimo",min,"vendidos",vendidos,"coberturaDias",vendidos==0||variantes?null:Math.round(saldo/(vendidos/(double)f.dias())*10)/10d,"situacao",saldo<=0?"Sem saldo":saldo<=min?"Abaixo do mínimo":"Disponível","variacoes",variantes));
     }
     for(var c:comandas.findByEmpresaIdAndAbertaTrue(id))mesas.add(m("id",c.getId(),"unidade",id,"mesa",c.getNumeroMesa(),"abertaEm",c.getAbertaEm(),"idadeMin",minutos(converter(c.getAbertaEm(),origem,zona),ate.toLocalDateTime()),"contaSolicitada",c.getContaPedidaEm()!=null));
   }
   var resumo=resumo(atual);var ranking=produtos(atual);
   var filas=atual.stream().filter(o->!FINAIS.contains(o.status())&&!o.status().equals("CANCELADO")).map(o->m("id",o.id(),"status",o.status(),"modalidade",o.modalidade(),"idadeMin",minutos(o.eventos().getOrDefault(o.status(),o.data()),ate.toLocalDateTime()),"origemTempo",o.eventos().containsKey(o.status())?"Entrada na etapa":"Criação (sem log da etapa)")).toList();
   var adicionais=new TreeMap<String,Integer>();atual.stream().filter(AnalyticsMotor::venda).flatMap(o->o.itens().stream()).forEach(i->i.adicionais().stream().distinct().forEach(a->adicionais.merge(a,i.quantidade(),Integer::sum)));
   var inteligencia=plano.inclui(com.ecommerce.digitaltricks.plano.Plano.GESTAO)?inteligencia(f,ids,todas,atual,resumo,f.comparar()?resumo(anterior):null,estoque,desde,ate,agora,origem,zona,empresa,usuario):null;
   var resultado=m("meta",m("geradoEm",agora.toString(),"demo",Arrays.asList(env.getActiveProfiles()).contains("demo"),"inicio",desde.toString(),"fimExclusivo",ate.toString(),"anteriorInicio",anteriorDesde.toString(),"anteriorFimExclusivo",anteriorAte.toString(),"fusoOrigem",origem.toString(),"zona",f.zona(),"virada",f.virada(),"unidade",unidade,"limite",25000),
     "filtros",params,"unidadesDisponiveis",autorizadas.stream().map(v->m("id",v.getEmpresa().getId(),"nome",v.getEmpresa().getNomeFantasia())).toList(),
     "resumo",resumo,"anterior",f.comparar()?resumo(anterior):null,"serie",serie(atual,f),"calor",calor(atual,f),
     "modalidades",grupos(atual,Ordem::modalidade),"pagamentos",grupos(atual,Ordem::forma),"status",grupos(atual,Ordem::status),
     "cupons",grupos(atual,o->o.cupom().isBlank()?"Sem cupom":o.cupom()),"cancelamentos",grupos(atual.stream().filter(o->o.status().equals("CANCELADO")).toList(),Ordem::motivo),
     "produtos",ranking,"pares",pares(atual),"adicionais",adicionais.entrySet().stream().map(e->m("nome",e.getKey(),"itens",e.getValue())).toList(),
     "clientes",clientes(atual,primeiras,desde.toLocalDateTime(),ate.toLocalDateTime(),30),"pedidos",pedidos(atual),"filas",filas,"mesas",mesas,"estoque",estoque,
     "unidades",grupos(atual,o->o.unidade()+" · "+o.loja()),"bairros",grupos(atual.stream().filter(o->o.modalidade().equals("DELIVERY")).toList(),Ordem::bairro),
     "inteligencia",inteligencia,"dependencias",dependencias(),"dicionario",dicionario(),"preferencias",preferencias(empresa,usuario));
   var custos=AnalyticsCustos.calcular(registros,atual);
   resultado.put("custos",custos.get("resumo"));resultado.put("custosProdutos",custos.get("produtos"));
   return AnalyticsPlano.filtrar(resultado,plano);
 }
 private List<Pedido> ler(List<Long> ids,LocalDateTime desde,LocalDateTime ate){
   Specification<Pedido> spec=(r,q,b)->b.and(r.get("empresa").get("id").in(ids),b.greaterThanOrEqualTo(r.get("data"),desde),b.lessThan(r.get("data"),ate));
   if(pedidos.count(spec)>25000)throw new IllegalArgumentException("Este recorte, somado às 8 semanas usadas como base de comparação, passa de 25 mil pedidos. Reduza o período ou selecione uma unidade.");
   return pedidos.findAll(spec);
 }
 /** Previsão, anomalias, sugestões, metas e alertas, com as mesmas regras do restante do painel. */
 @SuppressWarnings("unchecked")
 private Map<String,Object> inteligencia(AnalyticsFiltro f,List<Long> ids,List<Ordem> todas,List<Ordem> atual,Map<String,Object> resumo,Map<String,Object> anterior,
     List<Map<String,Object>> estoque,ZonedDateTime desde,ZonedDateTime ate,Instant agora,ZoneId origem,ZoneId zona,Long empresa,String usuario){
   LocalDate hoje=LocalDateTime.ofInstant(agora,zona).minusHours(f.virada()).toLocalDate();
   var hojeInicio=hoje.atTime(f.virada(),0).atZone(zona);
   var baseInicio=hojeInicio.minusWeeks(AnalyticsInteligencia.SEMANAS);
   // Previsão sempre a partir de hoje: reaproveita a leitura quando ela já cobre as últimas 8 semanas.
   List<Ordem> historico;
   boolean cobre=!desde.minusWeeks(AnalyticsInteligencia.SEMANAS).isAfter(baseInicio)&&!ate.isBefore(hojeInicio);
   if(cobre)historico=todas.stream().filter(o->!o.data().isBefore(baseInicio.toLocalDateTime())&&o.data().isBefore(hojeInicio.toLocalDateTime())).toList();
   else historico=ler(ids,baseInicio.withZoneSameInstant(origem).toLocalDateTime(),hojeInicio.withZoneSameInstant(origem).toLocalDateTime()).stream()
     .map(p->normalizar(p,Map.of(),origem,zona)).toList();
   historico=historico.stream().filter(o->f.modalidade().isEmpty()||f.modalidade().equals(o.modalidade())).toList();
   var previsao=AnalyticsInteligencia.previsao(historico,hoje,7,f.virada());
   var saldos=estoque.stream().filter(e->!Boolean.TRUE.equals(e.get("variacoes"))).map(e->new AnalyticsInteligencia.Saldo((Long)e.get("id"),(String)e.get("nome"),(Integer)e.get("estoque"),(Integer)e.get("minimo"))).toList();
   var sugestoes=AnalyticsInteligencia.sugestoes(historico,hoje,f.virada(),saldos);
   // Anomalias: dias completos do recorte contra o mesmo dia da semana das 8 semanas anteriores (com os filtros da tela).
   var fimDia=f.fim().plusDays(1).atTime(f.virada(),0).atZone(zona);
   LocalDate fimCompleto=ate.isBefore(fimDia)?f.fim().minusDays(1):f.fim();
   var baseAnomalia=todas.stream().filter(o->filtrar(o,f)&&o.data().isBefore(ate.toLocalDateTime())).toList();
   var anomalias=fimCompleto.isBefore(f.inicio())?List.<Map<String,Object>>of():AnalyticsInteligencia.anomalias(baseAnomalia,f.inicio(),fimCompleto,f.virada());
   Map<String,Object> prefs;
   try{prefs=json.convertValue(preferencias(empresa,usuario),Map.class);}catch(Exception e){prefs=Map.of();}
   if(prefs==null)prefs=Map.of();
   var metas=AnalyticsInteligencia.avaliarMetas(prefs.get("metas"),resumo,grupos(atual,Ordem::modalidade),f.dias(),f.modalidade());
   String periodo=f.inicio().equals(f.fim())?f.inicio().toString():f.inicio()+" a "+f.fim();
   var config=AnalyticsInteligencia.configAlertas(prefs.get("alertas"));
   var alertas=AnalyticsInteligencia.avaliarAlertas(config,resumo,anterior,estoque,anomalias,periodo,hoje);
   return m("hoje",hoje.toString(),"previsao",previsao,"sugestoes",sugestoes,"anomalias",anomalias,"metas",metas,"alertas",alertas,
     "configAlertas",config.entrySet().stream().map(e->m("tipo",e.getKey(),"ativo",e.getValue().ativo(),"limite",e.getValue().limite(),"amostra",e.getValue().amostra(),"silenciadoAte",e.getValue().silenciadoAte()==null?null:e.getValue().silenciadoAte().toString())).toList());
 }
 private static LocalDateTime converter(LocalDateTime t,ZoneId origem,ZoneId destino){return t==null?null:t.atZone(origem).withZoneSameInstant(destino).toLocalDateTime();}
 private Ordem normalizar(Pedido p,Map<String,LocalDateTime> eventos,ZoneId origem,ZoneId zona){
   var itens=p.getItens().stream().map(i->new Item(i.getProduto()==null?null:i.getProduto().getId(),i.getNomeProduto()==null?"Produto sem nome":i.getNomeProduto(),i.getProduto()==null?"Sem categoria":i.getProduto().getCategorias().stream().map(c->c.getNome()).collect(Collectors.joining(", ")),i.getVariacao()==null?"Padrão":i.getVariacao().getNome(),i.getQuantidade(),i.getTotalItem(),i.getOpcionais().stream().filter(o->!o.isRemovido()).map(ItemPedidoOpcional::getNome).toList())).toList();
   String forma=p.getPagamentoNaEntrega()!=null?s(p.getPagamentoNaEntrega().getMetodo()):s(p.getTipoPagamento());
   return new Ordem(p.getId(),p.getEmpresa().getId(),p.getEmpresa().getNomeFantasia(),converter(p.getData(),origem,zona),s(p.getStatus()),s(p.getStatusPagamento()),s(p.getTipoEntrega()),forma,p.getCupomCodigo()==null?"":p.getCupomCodigo(),p.getDescontoCupom(),p.getValorFrete()==null?ZERO:BigDecimal.valueOf(p.getValorFrete()),p.getTotal(),p.isVinculadoAConta()&&p.getCliente()!=null?p.getCliente().getId():null,p.getAgendadoPara()!=null,s(p.getMotivoCancelamento()),p.getNumeroMesa(),p.getEnderecoEntrega()==null?"Não informado":s(p.getEnderecoEntrega().getBairro()),itens,eventos);
 }
 public Object preferencias(Long empresa,String usuario){
   acesso.exigirGestao(usuario,empresa);Long uid=acesso.exigirVinculo(usuario,empresa).getUsuario().getId();
   try{return json.readTree(preferencias.findByUsuarioIdAndEmpresaId(uid,empresa).map(p->p.dados).orElse("{}"));}
   catch(Exception e){return Map.of();}
 }
 @Transactional public Object salvarPreferencias(Long empresa,String usuario,Map<String,Object> dados){
   acesso.exigirGestao(usuario,empresa);Long uid=acesso.exigirVinculo(usuario,empresa).getUsuario().getId();
   if(!Set.of("cards","visoes","metas","alertas","blocos").containsAll(dados.keySet()))throw new IllegalArgumentException("Preferência desconhecida");
   if(dados.get("metas") instanceof List<?> l&&l.size()>20)throw new IllegalArgumentException("Até 20 metas por restaurante.");
   if(dados.get("visoes") instanceof List<?> v&&!v.isEmpty())planos.exigir(empresa,com.ecommerce.digitaltricks.plano.Recurso.VISOES_SALVAS);
   if(dados.get("metas") instanceof List<?> mt&&!mt.isEmpty())planos.exigir(empresa,com.ecommerce.digitaltricks.plano.Recurso.ANALYTICS_GESTAO);
   if(AnalyticsInteligencia.agendaAlertas(dados.get("alertas")).ligada())planos.exigir(empresa,com.ecommerce.digitaltricks.plano.Recurso.ALERTAS_GERENCIAIS);
   try{String valor=json.writeValueAsString(dados);if(valor.length()>24000)throw new IllegalArgumentException("Limite de preferências excedido");
     var p=preferencias.findByUsuarioIdAndEmpresaId(uid,empresa).orElseGet(AnalyticsPreferencia::new);p.usuarioId=uid;p.empresaId=empresa;p.dados=valor;preferencias.save(p);return dados;
   }catch(com.fasterxml.jackson.core.JsonProcessingException e){throw new IllegalArgumentException("Preferências inválidas");}
 }
 public static List<Map<String,Object>> dependencias(){return List.of(
   m("area","financeiro","titulo","Margem, CMV e resultado","motivo","Custos de ingredientes são registrados nos novos pedidos com ficha técnica. Margem de contribuição e lucro líquido ainda dependem de taxas, tributos, embalagens e despesas. Pedidos antigos ou com adicionais sem ficha ficam fora da cobertura de custos.","contrato","custo_item { produtoId, unidadeId, vigenteDesde, custoUnitario }; despesa { categoria, competencia, valor }; repasse { pedidoId, liquidadoEm, bruto, taxa, liquido }"),
   m("area","financeiro","titulo","Estornos parciais e caixa por data","motivo","O legado registra status de reembolso integral e status de pagamento, sem razão de estornos parciais ou data de liquidação.","contrato","evento_financeiro { idempotencyKey, pedidoId, tipo, valorItens, valorFrete, ocorridoEm, referenciaProvedor }"),
   m("area","marketing","titulo","Funil e atribuição","motivo","Não há sessões, carrinhos, checkouts, campanhas nem investimento registrados. Pedidos são reais; conversão e ROAS ainda não são calculáveis.","contrato","evento { eventId único, unidadeId, sessionId pseudônimo, tipo: visita|produto|carrinho|checkout|compra, ocorridoEm, pedidoId, consentimento, utm }; campanha { custo, inicio, fim }. Compra confirmada apenas pelo servidor; deduplicação por eventId e pedidoId; atribuição deve ter janela e modelo definidos."),
   m("area","clientes","titulo","Coortes, fidelidade e satisfação","motivo","A identificação usa apenas contas vinculadas; visitantes anônimos ficam fora de recorrência. Retenção exige janelas completas; NPS exige pesquisa própria.","contrato","compra identificada por clienteId; cohort por primeira compra histórica; retorno D30 somente com 30 dias completos; pesquisa { tipo, nota, respondidaEm, pedidoId }"),
   m("area","operacao","titulo","Pontualidade, estações e equipe","motivo","Os logs permitem medir preparo e deslocamento. Faltam promessa original estruturada, estações, escalas e horas trabalhadas.","contrato","promessa { pedidoId, prometidoOriginalEm imutável }; etapa { pedidoId, estacaoId, inicio, fim }; jornada { usuarioId, entrada, saida, custo autorizado }"),
   m("area","estoque","titulo","Compras, perdas e validade","motivo","Insumos têm saldo, custo médio, compras, perdas e fichas técnicas. Ainda faltam lotes, validade, fornecedores e notas fiscais. Cancelamentos antes do preparo devolvem ingredientes; após preparo conservam a baixa.","contrato","movimento { id, insumoId, lote, tipo, quantidade, custo, ocorridoEm, motivo }; ficha { produtoId, insumoId, consumo, vigencia }; compra { fornecedorId, recebidoEm, itens }"),
   m("area","relatorios","titulo","Envio dos relatórios por e-mail ou WhatsApp","motivo","Relatórios em segundo plano, histórico e agendas diárias, semanais e mensais já funcionam: o arquivo fica 7 dias em Relatórios e o aviso chega no sino. Envio para canais externos ainda não está integrado.","contrato","job { usuarioId, unidades autorizadas, filtros, colunas, formato, estado, expiraEm }; agenda { frequencia, fuso, horario, destinatario autorizado }. Revalidar acesso ao executar e baixar; nunca enviar dados a destino livre."),
   m("area","unidades","titulo","Comparação de lojas equivalentes","motivo","A consolidação usa apenas unidades em que você é dono ou gerente. Comparação de mesmas lojas requer datas confiáveis de abertura/fechamento.","contrato","unidade { abertaEm, encerradaEm, fuso, viradaDia }; usar interseção de unidades ativas nos dois períodos")
 );}
 public static List<Map<String,Object>> dicionario(){return List.of(
   m("indicador","Vendas de produtos","regra","Itens de pedidos ENTREGUE/RETIRADO, usando preço e adicionais gravados no pedido, menos desconto e estorno integral. Não inclui frete. Período seleciona a criação do pedido; status é o atual."),
   m("indicador","Ticket médio","regra","Vendas de produtos ÷ pedidos concluídos sem estorno integral. Sem pedidos, indisponível."),
   m("indicador","Cancelamento","regra","Pedidos atualmente cancelados ÷ todos os pedidos criados no recorte. Percentual sem denominador é indisponível."),
   m("indicador","Produtos e categorias","regra","Descontos rateados proporcionalmente ao valor bruto histórico, com resíduo de centavos no último item. Filtros de produto/categoria selecionam pedidos completos. Categorias e nomes de variação vêm do cadastro atual; não há histórico de composição de combos."),
   m("indicador","Recebimentos registrados","regra","Total dos pedidos criados no recorte com pagamento APROVADO, incluindo frete. Não representa extrato de caixa nem repasse bancário."),
   m("indicador","Tempos operacionais","regra","Primeira entrada em cada etapa dos logs, ignorando repetição sem mudança. Preparo: EM_PREPARO até PRONTO; entrega: SAIU_PARA_ENTREGA até ENTREGUE. Amostra apenas com os dois registros em ordem; não estima etapas ausentes."),
   m("indicador","Cliente novo","regra","Conta identificada cuja primeira compra concluída sem estorno no histórico das unidades selecionadas está neste recorte. Anônimos não entram na recorrência; nenhum telefone é usado para presumir identidade."),
   m("indicador","Comparação e fuso","regra","Período anterior deslocado pelo número de dias selecionados, com a mesma duração transcorrida. Data operacional desconta a hora de virada. Datas do legado são interpretadas no fuso da aplicação antes da conversão."),
   m("indicador","Estoque e salão","regra","Saldo e comandas abertas são fotografias atuais das unidades selecionadas. Os demais filtros não alteram esses saldos. Cobertura é projeção simples pelo ritmo de vendas do recorte, não previsão de demanda; indisponível para produtos com variações.")
 );}
}
