package com.ecommerce.digitaltricks.estoque;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.core.Authentication;
import java.util.Map;
@RestController @RequestMapping("/api/empresas/{empresa}/insumos")
public class InsumosController {
 private final InsumosService service;
 public InsumosController(InsumosService service){this.service=service;}
 @GetMapping public Map<String,Object> listar(@PathVariable Long empresa,@RequestParam(defaultValue="0") int pagina,Authentication auth){return service.consultar(empresa,auth.getName(),pagina);}
 @PostMapping public Insumo criar(@PathVariable Long empresa,@RequestBody InsumosService.NovoInsumo r,Authentication auth){return service.criar(empresa,auth.getName(),r);}
 @PostMapping("/{id}/movimentos") public Insumo movimento(@PathVariable Long empresa,@PathVariable Long id,@RequestBody InsumosService.Movimento r,Authentication auth){return service.movimentar(empresa,id,auth.getName(),r);}
 @GetMapping("/fichas/{produto}") public Map<String,Object> ficha(@PathVariable Long empresa,@PathVariable Long produto,@RequestParam(defaultValue="0") Long variacao,Authentication auth){return service.ficha(empresa,produto,variacao,auth.getName());}
 @PutMapping("/fichas/{produto}") public Map<String,Object> ficha(@PathVariable Long empresa,@PathVariable Long produto,@RequestBody InsumosService.Ficha r,Authentication auth){return service.salvarFicha(empresa,produto,auth.getName(),r);}
}
