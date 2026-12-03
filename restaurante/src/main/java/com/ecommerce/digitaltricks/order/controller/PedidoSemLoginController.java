package com.ecommerce.digitaltricks.order.controller;

import com.ecommerce.digitaltricks.admin.model.Empresa;
import com.ecommerce.digitaltricks.admin.repository.EmpresaRepository;
import com.ecommerce.digitaltricks.customer.model.Cliente;
import com.ecommerce.digitaltricks.customer.model.Endereco;
import com.ecommerce.digitaltricks.customer.repository.ClienteRepository;
import com.ecommerce.digitaltricks.customer.service.EnderecoGeocodingService;
import com.ecommerce.digitaltricks.order.dto.pedido.CalculoFreteResponseDTO;
import com.ecommerce.digitaltricks.order.dto.pedido.PedidoDTO;
import com.ecommerce.digitaltricks.order.dto.pedido.PedidoRequestDTO;
import com.ecommerce.digitaltricks.order.model.Pedido;
import com.ecommerce.digitaltricks.order.repository.PedidoRepository;
import com.ecommerce.digitaltricks.order.service.FreteService;
import com.ecommerce.digitaltricks.order.service.PedidoFacadeService;
import com.ecommerce.digitaltricks.shared.exception.NotFoundException;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/**
 * Pedido sem login. O navegador que fez o pedido guarda o código de acesso (devolvido uma única vez) e usa para:
 * acompanhar o pedido, pagar e, depois de entrar na conta, vinculá-lo ao histórico.
 */
@RestController
public class PedidoSemLoginController {
    public static final String CABECALHO_CODIGO = "X-Pedido-Codigo";

    private final PedidoRepository pedidos;
    private final PedidoFacadeService facade;
    private final EmpresaRepository empresas;
    private final FreteService freteService;
    private final EnderecoGeocodingService geocoding;
    private final ClienteRepository clientes;

    public PedidoSemLoginController(PedidoRepository pedidos, PedidoFacadeService facade, EmpresaRepository empresas,
                                    FreteService freteService, EnderecoGeocodingService geocoding, ClienteRepository clientes) {
        this.pedidos = pedidos;
        this.facade = facade;
        this.empresas = empresas;
        this.freteService = freteService;
        this.geocoding = geocoding;
        this.clientes = clientes;
    }

    /** Acompanhar o pedido sem login. Resposta genérica (404) para código errado, sem revelar se o pedido existe. */
    @GetMapping("/api/public/pedidos/{id}")
    @Transactional(readOnly = true)
    public PedidoDTO acompanhar(@PathVariable Long id, @RequestHeader(value = CABECALHO_CODIGO, required = false) String codigo) {
        Pedido pedido = pedidos.findById(id).orElse(null);
        if (!PedidoFacadeService.codigoAcessoValido(pedido, codigo)) throw new NotFoundException("Pedido não encontrado");
        return facade.toDTOAcompanhamento(pedido);
    }

    public record FreteRequest(PedidoRequestDTO.EnderecoPedidoDTO endereco, Double subtotal) {}

    /** Prévia do frete para um endereço digitado (o valor final é recalculado ao criar o pedido). */
    @PostMapping("/api/public/restaurantes/{slug}/frete")
    public CalculoFreteResponseDTO previaFrete(@PathVariable String slug, @RequestBody FreteRequest req) {
        Empresa empresa = empresas.findBySlugIgnoreCase(slug).orElseThrow(() -> new NotFoundException("Restaurante não encontrado"));
        if (req == null || req.endereco() == null) throw new IllegalArgumentException("Informe o endereço.");
        var d = req.endereco();
        Endereco e = new Endereco(); // não é salvo: só para calcular a distância
        e.setCep(d.cep()); e.setLogradouro(d.logradouro()); e.setNumero(d.numero()); e.setComplemento(d.complemento());
        e.setBairro(d.bairro()); e.setCidade(d.cidade()); e.setUf(d.uf());
        geocoding.enriquecerEndereco(e);
        if (e.getLatitude() == null || e.getLongitude() == null) throw new IllegalArgumentException("Não encontramos esse endereço. Confira CEP, rua e número.");
        double subtotal = req.subtotal() == null || req.subtotal() < 0 ? 0 : req.subtotal();
        return freteService.calcularFrete(empresa, e, subtotal);
    }

    public record Vinculo(Long id, String codigo) {}

    /**
     * Depois de entrar na conta, o navegador apresenta os códigos dos pedidos feitos nele sem login.
     * Só entram no histórico os pedidos do mesmo telefone da conta e com código válido.
     */
    @PostMapping("/api/clientes/pedidos/vincular")
    @Transactional
    public Map<String, Object> vincular(@RequestBody List<Vinculo> vinculos, Authentication auth) {
        Cliente cliente = clientes.findByTelefone(auth.getName()).orElseThrow(() -> new NotFoundException("Cliente não encontrado"));
        int vinculados = 0;
        for (Vinculo v : vinculos == null ? List.<Vinculo>of() : vinculos.stream().limit(100).toList()) {
            if (v == null || v.id() == null) continue;
            Pedido p = pedidos.findById(v.id()).orElse(null);
            if (p == null || p.isVinculadoAConta() || p.getCliente() == null || !p.getCliente().getId().equals(cliente.getId())) continue;
            if (!PedidoFacadeService.codigoAcessoValido(p, v.codigo())) continue;
            p.setVinculadoAConta(true);
            vinculados++;
        }
        return Map.of("vinculados", vinculados);
    }
}
