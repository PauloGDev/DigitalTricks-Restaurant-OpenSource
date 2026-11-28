package com.ecommerce.digitaltricks.order.controller;
import com.ecommerce.digitaltricks.order.repository.PedidoRepository;
import com.ecommerce.digitaltricks.order.enums.StatusPedido;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import java.util.*;
@RestController
@RequestMapping("/api/pedidos")
public class RastreamentoController {
    private final PedidoRepository pedidos;
    public RastreamentoController(PedidoRepository pedidos){this.pedidos=pedidos;}
    @GetMapping("/{id}/rastreamento") @Transactional(readOnly=true)
    public Map<String,Object> get(@PathVariable Long id,Authentication auth) {
        var p=pedidos.findById(id).orElseThrow();
        if(p.getCliente()==null || !p.getCliente().getTelefone().equals(auth.getName()))throw new org.springframework.security.access.AccessDeniedException("Pedido de outro cliente");
        Map<String,Object> result=new LinkedHashMap<>();result.put("status",p.getStatus());result.put("agendadoPara",p.getAgendadoPara());
        if(p.getStatus()==StatusPedido.SAIU_PARA_ENTREGA){result.put("latitude",p.getEntregaLatitude());result.put("longitude",p.getEntregaLongitude());result.put("atualizadoEm",p.getLocalizacaoAtualizadaEm());}
        return result;
    }
}
