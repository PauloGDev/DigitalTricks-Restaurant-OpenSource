package com.ecommerce.digitaltricks.customer.service;

import com.ecommerce.digitaltricks.admin.dto.ClienteEmpresaDTO;
import com.ecommerce.digitaltricks.admin.model.ClienteEmpresa;
import com.ecommerce.digitaltricks.admin.model.Empresa;
import com.ecommerce.digitaltricks.admin.repository.ClienteEmpresaRepository;
import com.ecommerce.digitaltricks.customer.model.Cliente;
import com.ecommerce.digitaltricks.customer.model.ClientePerfil;
import com.ecommerce.digitaltricks.order.enums.StatusPagamento;
import com.ecommerce.digitaltricks.order.enums.StatusPedido;
import com.ecommerce.digitaltricks.order.enums.TipoPagamento;
import com.ecommerce.digitaltricks.order.model.Pedido;
import com.ecommerce.digitaltricks.order.repository.PedidoRepository;
import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.List;
import java.util.stream.Collectors;

@Service
/**
 * Mantem o relacionamento entre cliente e empresa.
 *
 * <p>Esse vinculo agrega indicadores de recorrencia, gasto e fidelidade por
 * restaurante, sem misturar o historico global do cliente.</p>
 */
public class ClienteEmpresaService {

    private final ClienteEmpresaRepository clienteEmpresaRepository;
    private final PedidoRepository pedidoRepository;

    public ClienteEmpresaService(ClienteEmpresaRepository clienteEmpresaRepository,
                                 PedidoRepository pedidoRepository) {
        this.clienteEmpresaRepository = clienteEmpresaRepository;
        this.pedidoRepository = pedidoRepository;
    }

    @Transactional
    public void processarFidelidadeSeElegivel(Pedido pedido) {
        // Fidelidade é do plano Crescimento: fora dele, os pontos já ganhos ficam guardados, mas não somam novos.
        if (pedido != null && pedido.getEmpresa() != null && !com.ecommerce.digitaltricks.plano.PlanoService.permite(pedido.getEmpresa(), com.ecommerce.digitaltricks.plano.Recurso.FIDELIDADE, java.time.Instant.now())) return;
        if (!isPedidoElegivelParaFidelidade(pedido)) {
            return;
        }

        ClienteEmpresa clienteEmpresa = getOrCreateClienteEmpresa(pedido);
        if (clienteEmpresa == null) {
            return;
        }

        int totalPedidosAtual = clienteEmpresa.getTotalPedidos() != null
                ? clienteEmpresa.getTotalPedidos()
                : 0;
        BigDecimal totalGastoAtual = clienteEmpresa.getTotalGasto() != null
                ? clienteEmpresa.getTotalGasto()
                : BigDecimal.ZERO;
        int pontosAtual = clienteEmpresa.getPontosFidelidade() != null
                ? clienteEmpresa.getPontosFidelidade()
                : 0;

        // O relacionamento concentra os indicadores derivados do pedido para
        // consultas rapidas no dashboard e na area do cliente.
        clienteEmpresa.setTotalPedidos(totalPedidosAtual + 1);
        clienteEmpresa.setTotalGasto(
                totalGastoAtual.add(
                        pedido.getTotal() != null ? pedido.getTotal() : BigDecimal.ZERO
                )
        );
        clienteEmpresa.setUltimoPedidoEm(pedido.getData());
        int ganhos = Boolean.TRUE.equals(pedido.getEmpresa().getFidelidadeAtiva())
            ? Math.addExact(pedido.getEmpresa().getPontosPorPedido(), pedido.getTotal()
                .multiply(pedido.getEmpresa().getPontosPorValor()).setScale(0, java.math.RoundingMode.DOWN).intValueExact()) : 0;
        clienteEmpresa.setPontosFidelidade(Math.addExact(pontosAtual, ganhos));
        pedido.setPontosCreditados(ganhos);

        pedido.setFidelidadeProcessada(true);
        pedido.setFidelidadeEstornada(false);

        clienteEmpresaRepository.save(clienteEmpresa);
        pedidoRepository.save(pedido);
    }

    @Transactional
    public void estornarFidelidadeSeNecessario(Pedido pedido) {
        if (pedido == null
                || !Boolean.TRUE.equals(pedido.getFidelidadeProcessada())
                || Boolean.TRUE.equals(pedido.getFidelidadeEstornada())) {
            return;
        }

        ClienteEmpresa clienteEmpresa = getOrCreateClienteEmpresa(pedido);
        if (clienteEmpresa == null) {
            return;
        }

        int totalPedidosAtual = clienteEmpresa.getTotalPedidos() != null
                ? clienteEmpresa.getTotalPedidos()
                : 0;
        BigDecimal totalGastoAtual = clienteEmpresa.getTotalGasto() != null
                ? clienteEmpresa.getTotalGasto()
                : BigDecimal.ZERO;
        int pontosAtual = clienteEmpresa.getPontosFidelidade() != null
                ? clienteEmpresa.getPontosFidelidade()
                : 0;
        BigDecimal valorPedido = pedido.getTotal() != null ? pedido.getTotal() : BigDecimal.ZERO;

        // O estorno e defensivo para evitar numeros negativos caso o pedido ja
        // tenha passado por mais de uma reconciliacao.
        clienteEmpresa.setTotalPedidos(Math.max(0, totalPedidosAtual - 1));
        clienteEmpresa.setTotalGasto(totalGastoAtual.subtract(valorPedido).max(BigDecimal.ZERO));
        clienteEmpresa.setPontosFidelidade(Math.max(0, pontosAtual - (pedido.getPontosCreditados() == null ? 1 : pedido.getPontosCreditados())));
        pedido.setFidelidadeEstornada(true);

        clienteEmpresaRepository.save(clienteEmpresa);
        pedidoRepository.save(pedido);
    }

    @Transactional
    public int migrarPedidosParaClientes(Long empresaId) {
        List<Pedido> pedidos = pedidoRepository.findByEmpresaId(empresaId);
        int criados = 0;

        for (Pedido pedido : pedidos) {
            if (pedido.getCliente() == null) continue;

            boolean exists = clienteEmpresaRepository
                    .existsByClienteIdAndEmpresaId(pedido.getCliente().getId(), empresaId);

            if (!exists) {
                ClienteEmpresa novo = new ClienteEmpresa();
                novo.setCliente(pedido.getCliente());
                novo.setEmpresa(pedido.getEmpresa());
                novo.setAtivo(true);
                novo.setBloqueado(false);
                novo.setTotalPedidos(0);
                novo.setTotalGasto(BigDecimal.ZERO);
                novo.setPontosFidelidade(0);
                clienteEmpresaRepository.save(novo);
                criados++;
            }
        }

        return criados;
    }

    public List<ClienteEmpresaDTO> listarClientesDaEmpresa(Long empresaId) {
        return clienteEmpresaRepository.buscarComPerfil(empresaId)
                .stream()
                .map(this::toDTO)
                .collect(Collectors.toList());
    }

    public ClienteEmpresaDTO toDTO(ClienteEmpresa ce) {
        Cliente cliente = ce.getCliente();
        ClientePerfil perfil = cliente != null ? cliente.getPerfil() : null;

        String nomeCompleto = perfil != null ? perfil.getNomeCompleto() : null;
        String telefone = perfil != null ? perfil.getTelefone() : null;
        String email = perfil != null ? perfil.getEmail() : null;

        return new ClienteEmpresaDTO(
                ce.getId(),
                cliente != null ? cliente.getId() : null,
                telefone,
                nomeCompleto,
                email,
                ce.getEmpresa().getId(),
                ce.getEmpresa().getNomeFantasia(),
                ce.getAtivo(),
                ce.getBloqueado(),
                ce.getTotalPedidos(),
                ce.getTotalGasto(),
                ce.getUltimoPedidoEm(),
                ce.getObservacoesInternas(),
                ce.getPontosFidelidade()
        );
    }

    private ClienteEmpresa getOrCreateClienteEmpresa(Pedido pedido) {
        Cliente cliente = pedido.getCliente();
        Empresa empresa = pedido.getEmpresa();

        if (cliente == null || empresa == null) {
            return null;
        }

        return clienteEmpresaRepository
                .findByClienteIdAndEmpresaId(cliente.getId(), empresa.getId())
                .orElseGet(() -> {
                    // O relacionamento e criado sob demanda porque nem todo
                    // cliente existe no contexto da empresa antes do primeiro pedido.
                    ClienteEmpresa novo = new ClienteEmpresa();
                    novo.setCliente(cliente);
                    novo.setEmpresa(empresa);
                    novo.setAtivo(true);
                    novo.setBloqueado(false);
                    novo.setTotalPedidos(0);
                    novo.setTotalGasto(BigDecimal.ZERO);
                    novo.setPontosFidelidade(0);
                    return novo;
                });
    }

    private boolean isPedidoElegivelParaFidelidade(Pedido pedido) {
        // O objetivo aqui e creditar pontos apenas quando o pedido realmente
        // chegou a uma fase confiavel para reconhecimento de receita.
        if (pedido == null
                || pedido.getCliente() == null
                || pedido.getEmpresa() == null
                || pedido.getStatus() == StatusPedido.CANCELADO
                || Boolean.TRUE.equals(pedido.getFidelidadeProcessada())) {
            return false;
        }

        if (pedido.getStatusPagamento() == StatusPagamento.APROVADO) {
            return true;
        }

        if (pedido.getTipoPagamento() != TipoPagamento.PAY_ON_DELIVERY) {
            return false;
        }

        return pedido.getStatus() == StatusPedido.ENTREGUE
                || pedido.getStatus() == StatusPedido.RETIRADO;
    }
}
