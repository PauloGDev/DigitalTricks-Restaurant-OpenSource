package com.ecommerce.digitaltricks.analytics;
import static com.ecommerce.digitaltricks.analytics.AnalyticsMotor.m;
import com.ecommerce.digitaltricks.admin.enums.StatusUsuario;
import com.ecommerce.digitaltricks.admin.repository.UsuarioRepository;
import com.ecommerce.digitaltricks.notificacao.service.AvisoPainelService;
import com.ecommerce.digitaltricks.shared.security.EmpresaAccessService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import java.time.*;
import java.util.*;

/**
 * Confere os alertas no horário escolhido por cada pessoa (diário ou toda segunda) sobre o dia ou a semana
 * fechados, guarda o histórico e avisa no sino só quem configurou. Reconfere o acesso de gestão a cada execução.
 */
@Service
public class AnalyticsAlertaService {
 private static final Logger log=LoggerFactory.getLogger(AnalyticsAlertaService.class);
 private final AnalyticsPreferenciaRepository preferencias;private final AnalyticsAlertaRepository historico;
 private final Analytics360Service analytics;private final UsuarioRepository usuarios;private final AvisoPainelService avisos;
 private final EmpresaAccessService acesso;private final ObjectMapper json;private final TransactionTemplate tx;
 private final com.ecommerce.digitaltricks.plano.PlanoService planos;
 public AnalyticsAlertaService(AnalyticsPreferenciaRepository preferencias,AnalyticsAlertaRepository historico,Analytics360Service analytics,
     UsuarioRepository usuarios,AvisoPainelService avisos,EmpresaAccessService acesso,ObjectMapper json,PlatformTransactionManager ptm,com.ecommerce.digitaltricks.plano.PlanoService planos){
  this.planos=planos;this.preferencias=preferencias;this.historico=historico;this.analytics=analytics;this.usuarios=usuarios;this.avisos=avisos;this.acesso=acesso;this.json=json;this.tx=new TransactionTemplate(ptm);
 }

 @Scheduled(fixedDelayString="${analytics.alertas.intervalo-ms:300000}",initialDelay=90000)
 public void conferirAgendados(){conferir(Instant.now());}

 /** Devolve quantos alertas novos foram avisados. */
 public int conferir(Instant agora){
  int novos=0;
  for(Long id:preferencias.comAgenda()){
   try{novos+=conferirUm(id,agora);}catch(Exception e){log.warn("Alertas do analytics não conferidos ({}): {}",id,e.getMessage());}
  }
  return novos;
 }

 @SuppressWarnings("unchecked")
 private int conferirUm(Long prefId,Instant agora) throws Exception{
  var p=preferencias.findById(prefId).orElse(null);if(p==null)return 0;
  Map<String,Object> dados=json.readValue(p.dados,Map.class);
  var agenda=AnalyticsInteligencia.agendaAlertas(dados.get("alertas"));
  LocalDate hoje=agenda.diaParaConferir(agora,p.alertasAvaliadosEm);if(hoje==null)return 0;
  // Marca antes de calcular: uma falha não vira repetição a cada 5 minutos.
  Integer marcado=tx.execute(s->preferencias.marcarAvaliado(prefId,hoje));if(marcado==null||marcado==0)return 0;
  if(!planos.permite(p.empresaId,com.ecommerce.digitaltricks.plano.Recurso.ALERTAS_GERENCIAIS))return 0;
  var usuario=usuarios.findById(p.usuarioId).orElse(null);
  if(usuario==null||usuario.getStatus()!=StatusUsuario.ATIVO)return 0;
  acesso.exigirGestao(usuario.getUsername(),p.empresaId);
  LocalDate fim=hoje.minusDays(1),inicio="SEMANAL".equals(agenda.frequencia())?hoje.minusDays(7):fim;
  var resultado=analytics.consultar(p.empresaId,usuario.getUsername(),Map.of("inicio",inicio.toString(),"fim",fim.toString(),"zona",agenda.zona(),"comparar","true","unidade",p.empresaId.toString()));
  var intel=(Map<String,Object>)resultado.get("inteligencia");
  var lista=intel==null?List.<Map<String,Object>>of():(List<Map<String,Object>>)intel.getOrDefault("alertas",List.of());
  int novos=0;
  for(var a:lista){
   String tipo=String.valueOf(a.get("tipo")),periodo=String.valueOf(a.get("periodo"));
   if(periodo.length()>40)periodo=periodo.substring(0,40);
   if(historico.existsByUsuarioIdAndEmpresaIdAndTipoAndPeriodo(p.usuarioId,p.empresaId,tipo,periodo))continue;
   var h=new AnalyticsAlerta();h.empresaId=p.empresaId;h.usuarioId=p.usuarioId;h.tipo=tipo;h.periodo=periodo;
   h.titulo=corte(a.get("titulo"),160);h.evidencia=corte(a.get("evidencia"),500);h.impacto=corte(a.get("impacto"),500);
   h.severidade=corte(a.get("severidade"),20);h.caminho=json.writeValueAsString(a.get("caminho"));h.criadoEm=agora;
   tx.executeWithoutResult(s->historico.save(h));novos++;
   avisos.registrarPara(p.empresaId,p.usuarioId,new AvisoPainelService.Aviso("analytics-alerta-"+tipo+"-"+periodo,"analytics",h.titulo,
     h.evidencia==null?"Abra o Analytics para investigar.":h.evidencia,"analytics","alta".equals(h.severidade),false,null,null,null,false));
  }
  return novos;
 }

 public List<Map<String,Object>> listar(Long empresa,String usuario){
  acesso.exigirGestao(usuario,empresa);Long uid=acesso.exigirVinculo(usuario,empresa).getUsuario().getId();
  return historico.findTop100ByEmpresaIdAndUsuarioIdOrderByCriadoEmDesc(empresa,uid).stream().map(h->{
   Object caminho;try{caminho=h.caminho==null?null:json.readValue(h.caminho,Map.class);}catch(Exception e){caminho=null;}
   return m("id",h.id,"tipo",h.tipo,"periodo",h.periodo,"titulo",h.titulo,"evidencia",h.evidencia,"impacto",h.impacto,"severidade",h.severidade,"caminho",caminho,"criadoEm",h.criadoEm);
  }).toList();
 }

 @Scheduled(cron="0 20 4 * * *")
 public void limpar(){tx.executeWithoutResult(s->historico.limpar(Instant.now().minus(Duration.ofDays(180))));}

 private static String corte(Object v,int n){if(v==null)return null;String s=v.toString();return s.length()>n?s.substring(0,n):s;}
}
