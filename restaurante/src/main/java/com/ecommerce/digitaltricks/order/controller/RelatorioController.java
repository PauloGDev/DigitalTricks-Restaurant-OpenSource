package com.ecommerce.digitaltricks.order.controller;
import com.ecommerce.digitaltricks.order.service.RelatorioService;
import com.ecommerce.digitaltricks.shared.security.EmpresaAccessService;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.*;
import org.springframework.security.core.Authentication;
import java.time.LocalDate;
@RestController
@RequestMapping("/api/empresas/{empresaId}/relatorios")
public class RelatorioController {
    private final RelatorioService service;private final EmpresaAccessService access;
    public RelatorioController(RelatorioService service,EmpresaAccessService access){this.service=service;this.access=access;}
    @GetMapping("/pedidos.{formato}") public ResponseEntity<byte[]> exportar(@PathVariable Long empresaId,@PathVariable String formato,@RequestParam LocalDate inicio,@RequestParam LocalDate fim,Authentication auth) throws java.io.IOException {
        access.exigirGestao(auth.getName(),empresaId);
        if(!formato.equals("pdf")&&!formato.equals("csv"))throw new IllegalArgumentException("Formato inválido");
        return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION,"attachment; filename=pedidos-"+inicio+"-"+fim+"."+formato)
            .contentType(MediaType.parseMediaType(formato.equals("pdf")?"application/pdf":"text/csv;charset=UTF-8"))
            .body(formato.equals("pdf")?service.pdf(empresaId,inicio,fim):service.csv(empresaId,inicio,fim));
    }
}
