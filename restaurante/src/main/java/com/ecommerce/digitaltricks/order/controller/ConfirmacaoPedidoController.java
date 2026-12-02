package com.ecommerce.digitaltricks.order.controller;
import com.ecommerce.digitaltricks.admin.repository.EmpresaRepository;
import com.ecommerce.digitaltricks.order.dto.pedido.PedidoDTO;
import com.ecommerce.digitaltricks.order.service.ConfirmacaoPedidoService;
import com.ecommerce.digitaltricks.shared.exception.NotFoundException;
import org.springframework.web.bind.annotation.*;

@RestController
public class ConfirmacaoPedidoController {
    private final EmpresaRepository empresas;
    private final ConfirmacaoPedidoService confirmacao;
    public ConfirmacaoPedidoController(EmpresaRepository empresas, ConfirmacaoPedidoService confirmacao) { this.empresas=empresas; this.confirmacao=confirmacao; }
    @GetMapping("/api/public/restaurantes/{slug}/confirmacao")
    public PedidoDTO recuperar(@PathVariable String slug, @RequestHeader(value=ConfirmacaoPedidoService.CABECALHO,required=false) String chave) {
        if(chave==null) throw new NotFoundException("Confirmação não encontrada.");
        var empresa=empresas.findBySlugIgnoreCase(slug).orElseThrow(()->new NotFoundException("Confirmação não encontrada."));
        return confirmacao.recuperar(empresa,chave);
    }
}
