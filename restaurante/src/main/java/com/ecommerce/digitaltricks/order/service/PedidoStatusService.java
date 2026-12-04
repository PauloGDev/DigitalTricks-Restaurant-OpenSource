package com.ecommerce.digitaltricks.order.service;

import com.ecommerce.digitaltricks.customer.service.ClienteEmpresaService;
import com.ecommerce.digitaltricks.order.enums.*;
import com.ecommerce.digitaltricks.order.model.*;
import com.ecommerce.digitaltricks.order.repository.*;
import com.ecommerce.digitaltricks.notificacao.service.AvisoStatusPedidoCliente;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDateTime;
import java.util.List;

@Service
@Transactional
public class PedidoStatusService {
    private final PedidoRepository pedidos;
    private final PedidoStatusLogRepository logs;
    private final ClienteEmpresaService fidelidade;
    private final NotificacaoPedidoService notificacoes;
    private final ApplicationEventPublisher eventos;
    private final com.ecommerce.digitaltricks.product.service.EstoqueService estoque;
    public PedidoStatusService(PedidoRepository pedidos, PedidoStatusLogRepository logs, ClienteEmpresaService fidelidade, NotificacaoPedidoService notificacoes, ApplicationEventPublisher eventos,
                               com.ecommerce.digitaltricks.product.service.EstoqueService estoque) {
        this.pedidos=pedidos; this.logs=logs; this.fidelidade=fidelidade; this.notificacoes=notificacoes; this.eventos=eventos; this.estoque=estoque;
    }
    private String autor() {
        var auth=SecurityContextHolder.getContext().getAuthentication();
        return auth!=null && auth.isAuthenticated() && !"anonymousUser".equals(auth.getName()) ? auth.getName() : "SISTEMA";
    }
    private void registrar(Pedido pedido, StatusPedido anterior, String motivo) {
        var log=new PedidoStatusLog(pedido,pedido.getStatus(),LocalDateTime.now());
        log.setStatusAnterior(anterior); log.setResponsavel(autor()); log.setMotivo(motivo); logs.save(log);
    }
    public void registrarStatusInicial(Pedido pedido) {
        if(pedido!=null && pedido.getId()!=null && !logs.existsByPedidoId(pedido.getId())) registrar(pedido,null,null);
    }
    public Pedido alterarStatus(Pedido pedido, StatusPedido novo) { return alterar(pedido,novo,null); }
    private Pedido alterar(Pedido pedido, StatusPedido novo, String motivo) {
        PedidoWorkflow.validar(pedido,novo);
        if(pedido.getStatus()==novo) return pedido;
        if(novo==StatusPedido.CANCELADO && (motivo==null || motivo.isBlank())) throw new IllegalArgumentException("Informe o motivo do cancelamento");
        var anterior=pedido.getStatus(); pedido.setStatus(novo);
        pedidos.save(pedido); registrar(pedido,anterior,motivo);
        if(novo==StatusPedido.CANCELADO) { fidelidade.estornarFidelidadeSeNecessario(pedido); estoque.devolver(pedido, anterior == StatusPedido.RECEBIDO || anterior == StatusPedido.AGUARDANDO_PAGAMENTO); }
        else fidelidade.processarFidelidadeSeElegivel(pedido);
        notificacoes.notificarAtualizacao(pedido,"STATUS");
        // Aviso ao cliente (WhatsApp/e-mail) só depois de gravar, conforme as preferências da loja.
        var empresa=pedido.getEmpresa();
        eventos.publishEvent(new AvisoStatusPedidoCliente.StatusPedidoAlterado(pedido.getId(), empresa.getId(), empresa.getNomeFantasia(),
                pedido.getNomeCompleto(), pedido.getTelefone(), pedido.getEmail(), novo, pedido.getTipoEntrega(), pedido.getNumeroMesa()));
        return pedido;
    }
    // Assinaturas legadas preservadas; não permitem mais pular etapas.
    public Pedido avancarPara(Pedido pedido, StatusPedido destino) { return alterarStatus(pedido,destino); }
    public Pedido enviarParaEntrega(Pedido pedido) { return alterarStatus(pedido,StatusPedido.SAIU_PARA_ENTREGA); }
    public Pedido marcarEntregue(Pedido pedido) { return alterarStatus(pedido,StatusPedido.ENTREGUE); }
    public Pedido cancelar(Pedido pedido, MotivoCancelamento motivo, OrigemCancelamento origem) { return cancelar(pedido,motivo,origem,motivo==null?null:motivo.name()); }
    public Pedido cancelar(Pedido pedido, MotivoCancelamento motivo, OrigemCancelamento origem, String detalhe) {
        if(motivo==null || origem==null || detalhe==null || detalhe.isBlank() || detalhe.length()>500)
            throw new IllegalArgumentException("Informe um motivo de cancelamento de até 500 caracteres");
        PedidoWorkflow.validar(pedido,StatusPedido.CANCELADO);
        if(pedido.getStatus()==StatusPedido.CANCELADO) return pedido;
        pedido.setMotivoCancelamento(motivo); pedido.setOrigemCancelamento(origem);
        return alterar(pedido,StatusPedido.CANCELADO,detalhe.trim());
    }
    /** Primeira vez que o pedido chegou em cada situação. */
    @Transactional(readOnly = true)
    public java.util.Map<String, LocalDateTime> etapas(Long pedidoId) {
        var etapas = new java.util.LinkedHashMap<String, LocalDateTime>();
        if (pedidoId == null) return etapas;
        for (var log : logs.findByPedidoIdOrderByDataAsc(pedidoId))
            if (log.getStatus() != null) etapas.putIfAbsent(log.getStatus().name(), log.getData());
        return etapas;
    }
    public List<StatusPedido> getProximosStatus(Pedido pedido) { return PedidoWorkflow.proximos(pedido); }
    public TransicaoInfo analisarTransicao(Pedido pedido, StatusPedido destino) {
        try { PedidoWorkflow.validar(pedido,destino); return new TransicaoInfo(pedido.getStatus(),destino,pedido.getStatus()==destino?List.of():List.of(destino),true); }
        catch(IllegalArgumentException e) { return new TransicaoInfo(pedido.getStatus(),destino,List.of(),false); }
    }
    public record TransicaoInfo(StatusPedido atual,StatusPedido desejado,List<StatusPedido> caminho,boolean possivel) {}
}
