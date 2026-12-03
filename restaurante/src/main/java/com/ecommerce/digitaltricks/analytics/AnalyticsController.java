package com.ecommerce.digitaltricks.analytics;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.core.Authentication;
import org.springframework.http.*;
import java.util.*;
@RestController
@RequestMapping("/api/empresas/{empresa}/analytics360")
public class AnalyticsController {
 private final Analytics360Service service;private final AnalyticsRelatorioService relatorios;private final AnalyticsAlertaService alertas;
 public AnalyticsController(Analytics360Service service,AnalyticsRelatorioService relatorios,AnalyticsAlertaService alertas){this.service=service;this.relatorios=relatorios;this.alertas=alertas;}
 @GetMapping public Map<String,Object> consultar(@PathVariable Long empresa,@RequestParam Map<String,String> filtros,Authentication auth){return service.consultar(empresa,auth.getName(),filtros);}
 @GetMapping("/preferencias") public Object preferencias(@PathVariable Long empresa,Authentication auth){return service.preferencias(empresa,auth.getName());}
 @PutMapping("/preferencias") public Object salvar(@PathVariable Long empresa,Authentication auth,@RequestBody Map<String,Object> dados){return service.salvarPreferencias(empresa,auth.getName(),dados);}
 @GetMapping("/exportar") public ResponseEntity<byte[]> exportar(@PathVariable Long empresa,@RequestParam Map<String,String> filtros,Authentication auth) throws java.io.IOException{
   String formato=filtros.getOrDefault("formato","csv"),tabela=filtros.getOrDefault("tabela","pedidos");
   if(!Set.of("csv","xlsx","pdf").contains(formato))throw new IllegalArgumentException("Formato inválido");
   var snapshot=service.consultar(empresa,auth.getName(),filtros);
   AnalyticsPlano.exigirExportacao(AnalyticsPlano.de(snapshot),tabela,formato);
   return arquivo(AnalyticsExportador.exportar(snapshot,tabela,filtros.getOrDefault("colunas",""),formato),"geste-analytics-"+tabela,formato);
 }
 @GetMapping("/relatorios") public List<Map<String,Object>> relatorios(@PathVariable Long empresa,Authentication auth){return relatorios.listar(empresa,auth.getName());}
 @PostMapping("/relatorios") public Map<String,Object> pedirRelatorio(@PathVariable Long empresa,@RequestBody Map<String,String> pedido,Authentication auth){return relatorios.criar(empresa,auth.getName(),pedido);}
 @GetMapping("/relatorios/{id}/arquivo") public ResponseEntity<byte[]> baixar(@PathVariable Long empresa,@PathVariable Long id,Authentication auth){
   var r=relatorios.baixar(empresa,id,auth.getName());
   String nome=java.text.Normalizer.normalize(r.nome,java.text.Normalizer.Form.NFD).replaceAll("\\p{M}+","").replaceAll("[^A-Za-z0-9._-]+","-").replaceAll("^-+|-+$","");if(nome.isBlank())nome="relatorio";
   return arquivo(r.arquivo,"geste-"+nome,r.formato);
 }
 @DeleteMapping("/relatorios/{id}") public ResponseEntity<Void> cancelar(@PathVariable Long empresa,@PathVariable Long id,Authentication auth){relatorios.cancelar(empresa,id,auth.getName());return ResponseEntity.noContent().build();}
 @GetMapping("/alertas/historico") public List<Map<String,Object>> historicoAlertas(@PathVariable Long empresa,Authentication auth){return alertas.listar(empresa,auth.getName());}
 private static ResponseEntity<byte[]> arquivo(byte[] dados,String nome,String formato){
   String mime=switch(formato){case "xlsx"->"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";case "pdf"->"application/pdf";default->"text/csv;charset=UTF-8";};
   return ResponseEntity.ok().header("Content-Disposition","attachment; filename=\""+nome+"."+formato+"\"").header("Cache-Control","no-store").contentType(MediaType.parseMediaType(mime)).body(dados);
 }
}
