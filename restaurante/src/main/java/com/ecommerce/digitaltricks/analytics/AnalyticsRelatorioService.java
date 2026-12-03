package com.ecommerce.digitaltricks.analytics;
import static com.ecommerce.digitaltricks.analytics.AnalyticsMotor.m;
import com.ecommerce.digitaltricks.shared.security.EmpresaAccessService;
import com.ecommerce.digitaltricks.admin.repository.UsuarioEmpresaRepository;
import com.ecommerce.digitaltricks.admin.enums.*;
import com.ecommerce.digitaltricks.notificacao.service.AvisoPainelService;
import com.ecommerce.digitaltricks.shared.exception.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.core.type.TypeReference;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import java.time.*;
import java.util.*;

/**
 * Relatórios em segundo plano. Cada etapa grava em transação própria: o cálculo (que pode levar tempo)
 * fica fora dela, e um erro no cálculo nunca impede de registrar o ERRO no pedido do relatório.
 */
@Service
public class AnalyticsRelatorioService {
 static final Duration TRAVADO=Duration.ofMinutes(15);
 private final AnalyticsRelatorioRepository repo;private final Analytics360Service analytics;private final EmpresaAccessService acesso;
 private final UsuarioEmpresaRepository vinculos;private final ObjectMapper json;private final AvisoPainelService avisos;private final TransactionTemplate tx;
 private final com.ecommerce.digitaltricks.plano.PlanoService planos;
 public AnalyticsRelatorioService(AnalyticsRelatorioRepository repo,Analytics360Service analytics,EmpresaAccessService acesso,UsuarioEmpresaRepository vinculos,
     ObjectMapper json,AvisoPainelService avisos,PlatformTransactionManager ptm,com.ecommerce.digitaltricks.plano.PlanoService planos){
  this.planos=planos;this.repo=repo;this.analytics=analytics;this.acesso=acesso;this.vinculos=vinculos;this.json=json;this.avisos=avisos;this.tx=new TransactionTemplate(ptm);
 }
 public Map<String,Object> criar(Long empresa,String usuario,Map<String,String> p){
  return tx.execute(s->{
  acesso.exigirGestao(usuario,empresa);var vinculo=acesso.exigirVinculo(usuario,empresa);Long uid=vinculo.getUsuario().getId();
  if(repo.countByEmpresaIdAndUsuarioIdAndEstadoIn(empresa,uid,List.of("PENDENTE","PROCESSANDO","AGENDADO"))>=10)throw new IllegalArgumentException("Limite de 10 relatórios na fila ou agendas por restaurante.");
  String formato=p.getOrDefault("formato","xlsx"),tabela=p.getOrDefault("tabela","pedidos"),freq=p.getOrDefault("frequencia","");
  if(!Set.of("csv","xlsx","pdf").contains(formato)||!AnalyticsExportador.TABELAS.contains(tabela))throw new IllegalArgumentException("Relatório ou formato inválido");
  if(!Set.of("","DIARIO","SEMANAL","MENSAL").contains(freq))throw new IllegalArgumentException("Frequência inválida");
  // Fila em segundo plano: Gestão. Agenda: Crescimento (até 10 agendas ativas por unidade).
  planos.exigir(empresa,com.ecommerce.digitaltricks.plano.Recurso.EXPORTACAO_COMPLETA);
  if(!freq.isEmpty())planos.exigir(empresa,com.ecommerce.digitaltricks.plano.Recurso.RELATORIOS_AGENDADOS);
  AnalyticsPlano.exigirExportacao(planos.efetivo(empresa),tabela,formato);
  AnalyticsFiltro filtro=AnalyticsFiltro.de(p,Clock.systemUTC());
  var autorizadas=vinculos.findByUsuarioUsernameAndAtivoTrue(usuario).stream().filter(v->v.getPapel()==PapelEmpresa.DONO||v.getPapel()==PapelEmpresa.GERENTE).map(v->v.getEmpresa().getId()).toList();
  String unidade=p.getOrDefault("unidade",empresa.toString());var unidades=unidade.equals("todas")?autorizadas:List.of(Long.valueOf(unidade));for(Long id:unidades)acesso.exigirGestao(usuario,id);
  String horario=p.getOrDefault("horario","08:00");try{LocalTime.parse(horario);}catch(DateTimeException ex){throw new IllegalArgumentException("Horário inválido");}
  var r=new AnalyticsRelatorio();r.empresaId=empresa;r.usuarioId=uid;r.usuario=usuario;r.nome=p.getOrDefault("nome","Relatório de "+tabela).strip();if(r.nome.length()>80||r.nome.isBlank())throw new IllegalArgumentException("Nome deve ter de 1 a 80 caracteres");
  r.tabela=tabela;r.formato=formato;r.frequencia=freq;r.horario=horario;r.zona=filtro.zona();r.colunas=p.getOrDefault("colunas","");if(r.colunas.length()>1000)throw new IllegalArgumentException("Colunas inválidas");
  Map<String,String> filtros=new HashMap<>(p);filtros.keySet().retainAll(Set.of("inicio","fim","zona","virada","modalidade","pagamento","status","cupom","busca","produto","categoria","diaSemana","hora","agendado","comparar","unidade"));
  try{r.filtros=json.writeValueAsString(filtros);r.unidades=json.writeValueAsString(unidades);}catch(Exception ex){throw new IllegalArgumentException("Filtros inválidos");}
  r.criadoEm=Instant.now();r.atualizadoEm=r.criadoEm;r.estado=freq.isEmpty()?"PENDENTE":"AGENDADO";r.proximaExecucao=freq.isEmpty()?null:proxima(freq,horario,r.zona,r.criadoEm);
  return dto(repo.save(r));
  });
 }
 public static Instant proxima(String freq,String horario,String zona,Instant agora){
  ZonedDateTime atual=agora.atZone(ZoneId.of(zona));LocalTime h=LocalTime.parse(horario);LocalDate d=atual.toLocalDate();
  if(freq.equals("SEMANAL"))d=d.with(java.time.temporal.TemporalAdjusters.nextOrSame(DayOfWeek.MONDAY));if(freq.equals("MENSAL"))d=d.withDayOfMonth(1);
  var proxima=d.atTime(h).atZone(atual.getZone());if(!proxima.toInstant().isAfter(agora))proxima=switch(freq){case "SEMANAL"->proxima.plusWeeks(1);case "MENSAL"->proxima.plusMonths(1);default->proxima.plusDays(1);};return proxima.toInstant();
 }
 /** Período fechado que uma agenda cobre ao rodar no dia operacional {@code dia}. */
 public static LocalDate[] periodoAgendado(String freq,LocalDate dia){
  LocalDate ontem=dia.minusDays(1);
  return switch(freq){
   case "SEMANAL"->new LocalDate[]{dia.minusDays(7),ontem};
   case "MENSAL"->{LocalDate inicio=dia.minusMonths(1).withDayOfMonth(1);yield new LocalDate[]{inicio,inicio.plusMonths(1).minusDays(1)};}
   default->new LocalDate[]{ontem,ontem};
  };
 }
 private void autorizar(AnalyticsRelatorio r,String usuario){
  acesso.exigirGestao(usuario,r.empresaId);var u=acesso.exigirVinculo(usuario,r.empresaId).getUsuario();
  if(!u.getId().equals(r.usuarioId)||u.getStatus()!=StatusUsuario.ATIVO)throw new ForbiddenException("Relatório restrito ao solicitante ativo");for(Long id:ids(r))acesso.exigirGestao(usuario,id);
 }
 private List<Long> ids(AnalyticsRelatorio r){try{return json.readValue(r.unidades,new TypeReference<List<Long>>(){});}catch(Exception e){throw new IllegalArgumentException("Unidades do relatório inválidas");}}
 public List<Map<String,Object>> listar(Long empresa,String usuario){
  return tx.execute(s->{acesso.exigirGestao(usuario,empresa);Long uid=acesso.exigirVinculo(usuario,empresa).getUsuario().getId();return repo.findTop50ByEmpresaIdAndUsuarioIdOrderByCriadoEmDesc(empresa,uid).stream().map(this::dto).toList();});
 }
 public AnalyticsRelatorio baixar(Long empresa,Long id,String usuario){
  return tx.execute(s->{var r=repo.findById(id).filter(j->j.empresaId.equals(empresa)).orElseThrow(()->new NotFoundException("Relatório não encontrado"));autorizar(r,usuario);
   if(!r.estado.equals("PRONTO")||r.expiraEm==null||r.expiraEm.isBefore(Instant.now())||r.arquivo==null)throw new IllegalArgumentException("Arquivo ainda indisponível ou expirado");int tamanho=r.arquivo.length;return r;});
 }
 public void cancelar(Long empresa,Long id,String usuario){
  tx.executeWithoutResult(s->{var r=repo.findById(id).filter(j->j.empresaId.equals(empresa)).orElseThrow(()->new NotFoundException("Relatório não encontrado"));autorizar(r,usuario);
   r.estado="CANCELADO";r.arquivo=null;r.proximaExecucao=null;r.atualizadoEm=Instant.now();repo.save(r);});
 }
 public Map<String,Object> dto(AnalyticsRelatorio r){
  Map<String,String> filtros;try{filtros=json.readValue(r.filtros,new TypeReference<Map<String,String>>(){});}catch(Exception e){filtros=Map.of();}
  return m("id",r.id,"nome",r.nome,"tabela",r.tabela,"formato",r.formato,"estado",r.estado,"erro",r.erro,"frequencia",r.frequencia,"horario",r.horario,"zona",r.zona,
   "inicio",filtros.get("inicio"),"fim",filtros.get("fim"),"criadoEm",r.criadoEm,"atualizadoEm",r.atualizadoEm,"proximaExecucao",r.proximaExecucao,"expiraEm",r.expiraEm,"agendaId",r.agendaId);
 }
 /** Uma rodada da fila: agenda vencida gera um pedido PENDENTE; pedido PENDENTE vira arquivo. */
 public void processar(Long id){
  Boolean gerar=tx.execute(s->{
   var r=repo.findById(id).orElse(null);if(r==null)return false;
   Instant agora=Instant.now();
   if(r.estado.equals("AGENDADO")){
    if(r.proximaExecucao==null||r.proximaExecucao.isAfter(agora))return false;
    if(!planos.permite(r.empresaId,com.ecommerce.digitaltricks.plano.Recurso.RELATORIOS_AGENDADOS)){
     r.erro="Agenda pausada: relatórios agendados fazem parte do plano Crescimento.";r.proximaExecucao=proxima(r.frequencia,r.horario,r.zona,agora);r.atualizadoEm=agora;repo.save(r);return false;
    }
    try{
     Map<String,String> filtros=json.readValue(r.filtros,new TypeReference<Map<String,String>>(){});
     int virada=AnalyticsFiltro.de(Map.of("zona",r.zona,"virada",filtros.getOrDefault("virada","0")),Clock.systemUTC()).virada();
     var dia=LocalDateTime.ofInstant(agora,ZoneId.of(r.zona)).minusHours(virada).toLocalDate();var periodo=periodoAgendado(r.frequencia,dia);
     filtros.put("inicio",periodo[0].toString());filtros.put("fim",periodo[1].toString());
     var novo=new AnalyticsRelatorio();novo.empresaId=r.empresaId;novo.usuarioId=r.usuarioId;novo.usuario=r.usuario;novo.nome=r.nome;novo.tabela=r.tabela;novo.formato=r.formato;
     novo.filtros=json.writeValueAsString(filtros);novo.unidades=r.unidades;novo.colunas=r.colunas;novo.zona=r.zona;novo.estado="PENDENTE";novo.criadoEm=agora;novo.atualizadoEm=agora;novo.agendaId=r.id;repo.save(novo);
    }catch(Exception e){r.erro=corte("Última execução não pôde ser criada: "+e.getMessage());}
    r.proximaExecucao=proxima(r.frequencia,r.horario,r.zona,agora);r.atualizadoEm=agora;repo.save(r);return false;
   }
   if(!r.estado.equals("PENDENTE"))return false;
   r.estado="PROCESSANDO";r.atualizadoEm=agora;repo.save(r);return true;
  });
  if(!Boolean.TRUE.equals(gerar))return;
  byte[] arquivo=null;String erro=null;AnalyticsRelatorio r=null;
  try{
   r=tx.execute(s->{var x=repo.findById(id).orElseThrow();autorizar(x,x.usuario);return x;});
   Map<String,String> filtros=json.readValue(r.filtros,new TypeReference<Map<String,String>>(){});
   var snapshot=analytics.consultar(r.empresaId,r.usuario,filtros,ids(r));
   AnalyticsPlano.exigirExportacao(AnalyticsPlano.de(snapshot),r.tabela,r.formato);
   arquivo=AnalyticsExportador.exportar(snapshot,r.tabela,r.colunas,r.formato);
   if(arquivo.length>20_000_000){arquivo=null;erro="Arquivo acima de 20 MB; reduza o período ou as colunas.";}
  }catch(IllegalArgumentException|ForbiddenException|NotFoundException|com.ecommerce.digitaltricks.plano.PlanoInsuficienteException e){erro=corte(e.getMessage());}
  catch(Exception e){erro="Não foi possível gerar. Confira acesso e filtros e crie uma nova solicitação.";}
  final byte[] pronto=arquivo;final String falha=erro;
  var fim=tx.execute(s->{
   var x=repo.findById(id).orElse(null);if(x==null||!x.estado.equals("PROCESSANDO"))return null; // cancelado no meio
   x.atualizadoEm=Instant.now();
   if(falha==null){x.estado="PRONTO";x.arquivo=pronto;x.expiraEm=x.atualizadoEm.plus(Duration.ofDays(7));x.erro=null;}
   else{x.estado="ERRO";x.arquivo=null;x.erro=falha;}
   repo.save(x);return x;
  });
  if(fim!=null)avisar(fim);
 }
 private void avisar(AnalyticsRelatorio r){
  boolean ok="PRONTO".equals(r.estado);
  avisos.registrarPara(r.empresaId,r.usuarioId,new AvisoPainelService.Aviso("analytics-relatorio-"+r.id,"analytics",
   ok?"Relatório pronto: "+r.nome:"Relatório não gerado: "+r.nome,
   ok?"Baixe em Analytics > Relatórios. O arquivo fica disponível por 7 dias.":r.erro,"analytics",!ok,false,null,null,null,false));
 }
 /** Pedidos que ficaram em PROCESSANDO (servidor reiniciado no meio) viram ERRO com orientação. */
 public int liberarTravados(){
  return Optional.ofNullable(tx.execute(s->repo.travados(Instant.now().minus(TRAVADO),"Geração interrompida. Crie a solicitação de novo.",Instant.now()))).orElse(0);
 }
 public void limpar(){tx.executeWithoutResult(s->{repo.expirar(Instant.now());repo.limpar(Instant.now().minus(Duration.ofDays(30)));});}
 private static String corte(String s){if(s==null)return null;return s.length()>240?s.substring(0,240):s;}
}
