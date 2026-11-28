package com.ecommerce.digitaltricks.admin.controller;
import com.ecommerce.digitaltricks.admin.model.Empresa;
import com.ecommerce.digitaltricks.admin.repository.*;
import com.ecommerce.digitaltricks.order.repository.PedidoRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.transaction.annotation.Transactional;
import java.math.BigDecimal;
import java.util.Map;
@RestController
@RequestMapping("/api/admin/empresas/{empresaId}/fidelidade")
public class FidelidadeConfigController {
    private final EmpresaRepository empresas;
    private final ClienteEmpresaRepository clientes;
    private final RecompensaFidelidadeRepository recompensas;
    private final PedidoRepository pedidos;
    public FidelidadeConfigController(EmpresaRepository empresas, ClienteEmpresaRepository clientes,
        RecompensaFidelidadeRepository recompensas, PedidoRepository pedidos) {
        this.empresas=empresas; this.clientes=clientes; this.recompensas=recompensas; this.pedidos=pedidos;
    }
    public record Config(@NotNull Boolean ativo, @NotNull @Min(0) @Max(100) Integer pontosPorPedido,
        @NotNull @DecimalMin("0") @DecimalMax("100") BigDecimal pontosPorValor, @NotNull @Size(max=255) String mensagemBoasVindas) {}
    private Empresa empresa(Long id) { return empresas.findById(id).orElseThrow(() -> new IllegalArgumentException("Restaurante inexistente")); }
    @GetMapping("/config")
    public Config get(@PathVariable Long empresaId) {
        var e=empresa(empresaId); return new Config(e.getFidelidadeAtiva(),e.getPontosPorPedido(),e.getPontosPorValor(),e.getMensagemBoasVindas());
    }
    @PutMapping("/config") @Transactional
    public Config save(@PathVariable Long empresaId,@Valid @RequestBody Config c) {
        var e=empresa(empresaId); e.setFidelidadeAtiva(c.ativo()); e.setPontosPorPedido(c.pontosPorPedido());
        e.setPontosPorValor(c.pontosPorValor()); e.setMensagemBoasVindas(c.mensagemBoasVindas()); empresas.save(e); return c;
    }
    @GetMapping("/estatisticas") @Transactional(readOnly=true)
    public Map<String,Long> stats(@PathVariable Long empresaId) {
        var e=empresa(empresaId); var lista=clientes.buscarComPerfil(empresaId);
        return Map.of("totalClientes",(long)lista.size(), "clientesAtivos",lista.stream().filter(c -> Boolean.TRUE.equals(c.getAtivo()) && !Boolean.TRUE.equals(c.getBloqueado())).count(),
            "pontosDistribuidos",pedidos.findByEmpresaId(empresaId).stream().filter(p -> !Boolean.TRUE.equals(p.getFidelidadeEstornada())).mapToLong(p -> p.getPontosCreditados()==null?0:p.getPontosCreditados()).sum(),
            "recompensasResgatadas",recompensas.findByEmpresaOrderByValorPontosAsc(e).stream().mapToLong(v -> v.getEstoqueUtilizado()==null?0:v.getEstoqueUtilizado()).sum());
    }
}
