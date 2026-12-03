package com.ecommerce.digitaltricks.order.controller;

import com.ecommerce.digitaltricks.admin.enums.*;
import com.ecommerce.digitaltricks.admin.model.UsuarioEmpresa;
import com.ecommerce.digitaltricks.admin.repository.*;
import com.ecommerce.digitaltricks.order.dto.pedido.ItemPedidoRequestDTO;
import com.ecommerce.digitaltricks.order.dto.pedido.PedidoCozinhaDTO;
import com.ecommerce.digitaltricks.order.enums.*;
import com.ecommerce.digitaltricks.order.model.*;
import com.ecommerce.digitaltricks.order.repository.*;
import com.ecommerce.digitaltricks.order.service.*;
import com.ecommerce.digitaltricks.product.repository.ProdutoRepository;
import com.ecommerce.digitaltricks.shared.exception.*;
import com.fasterxml.jackson.databind.*;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.springframework.data.domain.*;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.util.*;

@RestController
@RequestMapping("/api/pedidos/admin")
@Transactional
public class PedidoAdminController {
    private final UsuarioEmpresaRepository vinculos;
    private final PedidoRepository pedidos;
    private final PedidoStatusLogRepository logs;
    private final PedidoFacadeService facade;
    private final PedidoStatusService status;
    private final ProdutoRepository produtos;
    private final ObjectMapper mapper;
    private final NotificacaoPedidoService notificacoes;
    public PedidoAdminController(UsuarioEmpresaRepository vinculos,PedidoRepository pedidos,PedidoStatusLogRepository logs,
            PedidoFacadeService facade,PedidoStatusService status,ProdutoRepository produtos,ObjectMapper mapper,NotificacaoPedidoService notificacoes) {
        this.vinculos=vinculos;this.pedidos=pedidos;this.logs=logs;this.facade=facade;this.status=status;this.produtos=produtos;this.mapper=mapper;this.notificacoes=notificacoes;
    }
    private UsuarioEmpresa membro(Authentication auth) {
        if(auth==null) throw new ForbiddenException("Acesso negado");
        var v=vinculos.findByUsuarioUsernameAndAtivoTrue(auth.getName()).stream().min(Comparator.comparing(UsuarioEmpresa::getId))
            .orElseThrow(() -> new ForbiddenException("Usuário sem restaurante"));
        if(v.getPapel()==PapelEmpresa.ENTREGADOR || v.getUsuario().getStatus()!=StatusUsuario.ATIVO) throw new ForbiddenException("Acesso restrito à operação");
        return v;
    }
    private boolean financeiro(UsuarioEmpresa v) { return v.getPapel()==PapelEmpresa.DONO || v.getPapel()==PapelEmpresa.GERENTE; }
    private void exigirFinanceiro(UsuarioEmpresa v) { if(!financeiro(v)) throw new ForbiddenException("Somente dono ou gerente pode acessar informações financeiras e caixa"); }
    private Pedido pedido(Long id,UsuarioEmpresa v,boolean lock) {
        var p=(lock?pedidos.buscarParaAtualizar(id):pedidos.findById(id)).orElseThrow(() -> new NotFoundException("Pedido não encontrado"));
        if(!p.getEmpresa().getId().equals(v.getEmpresa().getId())) throw new ForbiddenException("Pedido de outro restaurante");
        return p;
    }
    private static final Set<String> FINANCEIROS=Set.of("total","subTotal","subtotal","precoUnitario","precoExtra","subtotalExtra","totalOpcionais","totalItem","valorFrete","tipoPagamento","pagamentoNaEntrega","cpf","email");
    private void removerFinanceiros(JsonNode node) {
        if(node.isObject()) { ((ObjectNode)node).remove(FINANCEIROS); node.elements().forEachRemaining(this::removerFinanceiros); }
        else if(node.isArray()) node.elements().forEachRemaining(this::removerFinanceiros);
    }
    private ObjectNode view(Pedido p,boolean valores) {
        ObjectNode node=mapper.valueToTree(facade.toDTO(p));
        if(!valores) removerFinanceiros(node);
        node.put("podeVerFinanceiro",valores);
        if(p.getEntregadorUsuarioId()!=null) node.put("entregadorNome",nomeEntregador(p.getEntregadorUsuarioId(),p.getEmpresa().getId()));
        node.set("proximosStatus",mapper.valueToTree(status.getProximosStatus(p)));
        for(int i=0;i<p.getItens().size();i++) ((ObjectNode)node.path("itens").get(i)).put("necessitaPreparo",p.getItens().get(i).isNecessitaPreparo());
        return node;
    }
    private Pageable pagina(int page,int size) {
        if(page<0||size<1||size>200) throw new IllegalArgumentException("Paginação inválida (1 a 200 itens)");
        return PageRequest.of(page,size);
    }
    // Compatibilidade com telas existentes; campos financeiros são filtrados no servidor.
    @GetMapping public Page<ObjectNode> listar(@RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="50") int size,Authentication auth) {
        var v=membro(auth); return pedidos.findByEmpresaIdOrderByDataDesc(v.getEmpresa().getId(),pagina(page,size)).map(p->view(p,financeiro(v)));
    }
    @GetMapping("/gestao") public Map<String,Object> gestao(Authentication auth) {
        var v=membro(auth);
        var lista=pedidos.findByEmpresaIdAndStatusNotInOrderByDataAsc(v.getEmpresa().getId(),PedidoWorkflow.FINAIS);
        return Map.of("pedidos",lista.stream().map(p->view(p,false)).toList(),"podeVerFinanceiro",financeiro(v),"empresaId",v.getEmpresa().getId());
    }
    @GetMapping("/cozinha") @Transactional(readOnly=true)
    public Map<String,Object> cozinha(Authentication auth) {
        var v=membro(auth);
        var lista=pedidos.findByEmpresaIdAndStatusOrderByDataAsc(v.getEmpresa().getId(),StatusPedido.EM_PREPARO)
            .stream().filter(p->p.getItens().stream().anyMatch(ItemPedido::isNecessitaPreparo)).toList();
        Map<Long,java.time.LocalDateTime> entradas=new HashMap<>();
        if(!lista.isEmpty()) logs.entradasEmPreparo(lista.stream().map(Pedido::getId).toList(),StatusPedido.EM_PREPARO)
            .forEach(l->entradas.put(l.getPedidoId(),l.getEntradaEm()));
        var agora=java.time.LocalDateTime.now();
        var fila=lista.stream().map(p->PedidoCozinhaDTO.from(p,entradas.getOrDefault(p.getId(),p.getData()),agora))
            .sorted(Comparator.comparing(PedidoCozinhaDTO::entradaEm).thenComparing(PedidoCozinhaDTO::id)).toList();
        return Map.of("pedidos",fila,"empresaId",v.getEmpresa().getId());
    }
    @PostMapping("/cozinha/{pedidoId}/pronto")
    public Map<String,Object> concluirPreparo(@PathVariable Long pedidoId,Authentication auth) {
        var p=pedido(pedidoId,membro(auth),true);
        if(p.getStatus()!=StatusPedido.EM_PREPARO)
            throw new org.springframework.dao.OptimisticLockingFailureException("O pedido já saiu do preparo. A fila será atualizada.");
        if(p.getItens().stream().noneMatch(ItemPedido::isNecessitaPreparo))
            throw new IllegalArgumentException("Pedido sem itens de cozinha");
        status.alterarStatus(p,StatusPedido.PRONTO);
        return Map.of("pedidoId",p.getId(),"status",p.getStatus());
    }
    @GetMapping("/historico") public Page<ObjectNode> historico(
            @RequestParam(defaultValue="0") int page, @RequestParam(defaultValue="30") int size,
            @RequestParam(required=false) String busca, @RequestParam(required=false) StatusPedido status,
            @RequestParam(required=false) TipoEntrega modalidade,
            @RequestParam(required=false) @org.springframework.format.annotation.DateTimeFormat(iso=org.springframework.format.annotation.DateTimeFormat.ISO.DATE) java.time.LocalDate inicio,
            @RequestParam(required=false) @org.springframework.format.annotation.DateTimeFormat(iso=org.springframework.format.annotation.DateTimeFormat.ISO.DATE) java.time.LocalDate fim,
            Authentication auth) {
        var v=membro(auth);
        var limites=pagina(page,size);
        var ordem=PageRequest.of(limites.getPageNumber(),limites.getPageSize(),Sort.by(Sort.Direction.DESC,"data","id"));
        return pedidos.findAll(HistoricoPedidosFiltro.criar(v.getEmpresa().getId(),busca,status,modalidade,inicio,fim),ordem).map(p->view(p,false));
    }
    @GetMapping("/{pedidoId}/detalhes") public ObjectNode detalhes(@PathVariable Long pedidoId,Authentication auth) {
        var v=membro(auth);var p=pedido(pedidoId,v,false);var node=view(p,financeiro(v));
        node.set("historico",mapper.valueToTree(logs.findByPedidoIdOrderByDataAsc(pedidoId).stream().map(l->map(
            "id",l.getId(),"status",l.getStatus(),"statusAnterior",l.getStatusAnterior(),"data",l.getData(),"responsavel",l.getResponsavel()==null?"Registro anterior à auditoria":l.getResponsavel(),"motivo",l.getMotivo())).toList()));
        return node;
    }
    @GetMapping("/{pedidoId}/proximos-status") public Map<String,Object> proximos(@PathVariable Long pedidoId,Authentication auth) {
        var p=pedido(pedidoId,membro(auth),false);return Map.of("atual",p.getStatus(),"proximos",status.getProximosStatus(p));
    }
    public record Mudanca(@NotNull StatusPedido novoStatus,StatusPedido statusEsperado,@Size(max=500) String motivo) {}
    @PostMapping("/{pedidoId}/analisar-transicao") public PedidoStatusService.TransicaoInfo analisar(@PathVariable Long pedidoId,@Valid @RequestBody Mudanca req,Authentication auth) {
        return status.analisarTransicao(pedido(pedidoId,membro(auth),false),req.novoStatus());
    }
    @PatchMapping("/{pedidoId}/status") public Map<String,Object> alterar(@PathVariable Long pedidoId,@Valid @RequestBody Mudanca req,Authentication auth) {
        var v=membro(auth);var p=pedido(pedidoId,v,true);
        if(req.statusEsperado()!=null && p.getStatus()!=req.statusEsperado()) throw new org.springframework.dao.OptimisticLockingFailureException("Pedido atualizado por outra pessoa");
        if(req.novoStatus()==StatusPedido.SAIU_PARA_ENTREGA) validarEntregador(p.getEntregadorUsuarioId(),v.getEmpresa().getId());
        if(req.novoStatus()==StatusPedido.CANCELADO) status.cancelar(p,MotivoCancelamento.OUTRO,OrigemCancelamento.LOJA,req.motivo());
        else status.alterarStatus(p,req.novoStatus());
        return Map.of("sucesso",true,"pedidoId",p.getId(),"novoStatus",p.getStatus(),"mensagem","Pedido atualizado");
    }
    @PatchMapping("/{pedidoId}/enviar-entrega") public Map<String,Object> enviar(@PathVariable Long pedidoId,Authentication auth) {
        return alterar(pedidoId,new Mudanca(StatusPedido.SAIU_PARA_ENTREGA,StatusPedido.PRONTO,null),auth);
    }
    public record InicioEntrega(@NotNull Long entregadorId, @NotNull StatusPedido statusEsperado) {}
    @PostMapping("/{pedidoId}/iniciar-entrega")
    public Map<String,Object> iniciarEntrega(@PathVariable Long pedidoId, @Valid @RequestBody InicioEntrega req, Authentication auth) {
        var v=membro(auth);var p=pedido(pedidoId,v,true);
        if(p.getStatus()!=req.statusEsperado())
            throw new org.springframework.dao.OptimisticLockingFailureException("Pedido atualizado por outra pessoa. Confira a fila antes de iniciar a entrega.");
        if(p.getTipoEntrega()!=TipoEntrega.DELIVERY || p.getStatus()!=StatusPedido.PRONTO)
            throw new IllegalArgumentException("Somente pedidos de delivery prontos podem iniciar a entrega");
        validarEntregador(req.entregadorId(),v.getEmpresa().getId());
        // A atribuição e a mudança de etapa usam o mesmo lock e a mesma transação.
        atribuir(pedidoId,new Atribuicao(req.entregadorId()),auth);
        status.alterarStatus(p,StatusPedido.SAIU_PARA_ENTREGA);
        return Map.of("sucesso",true,"pedidoId",p.getId(),"novoStatus",p.getStatus());
    }
    @GetMapping("/entregadores") public List<Map<String,Object>> entregadores(Authentication auth) {
        var v=membro(auth);return vinculos.findByEmpresaIdAndAtivoTrue(v.getEmpresa().getId()).stream()
            .filter(e->e.getPapel()==PapelEmpresa.ENTREGADOR && e.getUsuario().getStatus()==StatusUsuario.ATIVO)
            .map(e->map("id",e.getUsuario().getId(),"nome",e.getUsuario().getNome()==null?e.getUsuario().getUsername():e.getUsuario().getNome())).toList();
    }
    private String nomeEntregador(Long id,Long empresaId) {
        return vinculos.findByUsuarioIdAndEmpresaIdAndAtivoTrue(id,empresaId).map(e->e.getUsuario().getNome()==null?e.getUsuario().getUsername():e.getUsuario().getNome()).orElse("#"+id);
    }
    private void validarEntregador(Long id,Long empresaId) {
        if(id==null) throw new IllegalArgumentException("Atribua um entregador antes de iniciar a rota");
        var v=vinculos.findByUsuarioIdAndEmpresaIdAndAtivoTrue(id,empresaId).orElseThrow(()->new IllegalArgumentException("Entregador inválido"));
        if(v.getPapel()!=PapelEmpresa.ENTREGADOR || v.getUsuario().getStatus()!=StatusUsuario.ATIVO) throw new IllegalArgumentException("Entregador inativo ou inválido");
    }
    public record Atribuicao(Long entregadorId) {}
    @PutMapping("/{pedidoId}/entregador") public void atribuir(@PathVariable Long pedidoId,@RequestBody Atribuicao req,Authentication auth) {
        var v=membro(auth);var p=pedido(pedidoId,v,true);
        if(p.getTipoEntrega()!=TipoEntrega.DELIVERY || PedidoWorkflow.FINAIS.contains(p.getStatus()) || p.getStatus()==StatusPedido.SAIU_PARA_ENTREGA)
            throw new IllegalArgumentException("Atribuição permitida apenas antes da saída para entrega");
        if(Objects.equals(p.getEntregadorUsuarioId(),req.entregadorId())) return;
        if(req.entregadorId()!=null) validarEntregador(req.entregadorId(),v.getEmpresa().getId());
        p.setEntregadorUsuarioId(req.entregadorId());p.setEntregaLatitude(null);p.setEntregaLongitude(null);p.setLocalizacaoAtualizadaEm(null);
        var log=new PedidoStatusLog(p,p.getStatus(),java.time.LocalDateTime.now());log.setStatusAnterior(p.getStatus());log.setResponsavel(auth.getName());
        log.setMotivo(req.entregadorId()==null?"Entregador removido":"Entregador atribuído: "+nomeEntregador(req.entregadorId(),v.getEmpresa().getId()));logs.save(log);
        notificacoes.notificarAtualizacao(p,"ATRIBUICAO");
    }
    @GetMapping("/catalogo-presencial") public Page<Map<String,Object>> catalogo(@RequestParam(defaultValue="") String busca,@RequestParam(defaultValue="0") int page,Authentication auth) {
        var v=membro(auth);exigirFinanceiro(v);
        return produtos.findByEmpresaIdAndNomeContainingIgnoreCase(v.getEmpresa().getId(),busca,pagina(page,30)).map(p->map(
            "id",p.getId(),"nome",p.getNome(),"ativo",p.isAtivo(),"necessitaPreparo",p.isNecessitaPreparo(),"preco",p.calcularPrecoComPromocao(p.getPrecoBase()),
            "permiteObservacao",p.isPermiteObservacao(),"maxObservacaoChars",p.getMaxObservacaoChars(),
            "variacoes",p.getVariacoes().stream().map(x->map("id",x.getId(),"nome",x.getNome(),"preco",p.calcularPrecoComPromocao(x.getPreco()!=null&&x.getPreco().signum()>0?x.getPreco():p.getPrecoBase()))).toList(),
            "grupos",p.getGruposOpcionais().stream().filter(g->g.isAtivo()).map(g->map("id",g.getId(),"nome",g.getNome(),"tipoGrupo",g.getTipoGrupo(),"remocao",g.isRemocao(),"min",g.isObrigatorio()?Math.max(1,g.getMinSelecionaveis()):g.getMinSelecionaveis(),"max",g.getMaxSelecionaveis(),
                "itens",g.getItens().stream().filter(i->i.isAtivo()).map(i->map("id",i.getId(),"nome",i.getNome(),"preco",g.isRemocao()?BigDecimal.ZERO:i.getPrecoExtra())).toList())).toList()));
    }
    public record Preparo(@NotNull Boolean necessitaPreparo) {}
    @PostMapping("/{pedidoId}/recebimento") public void receber(@PathVariable Long pedidoId,Authentication auth) {
        var v=membro(auth);exigirFinanceiro(v);var p=pedido(pedidoId,v,true);
        if(p.getTipoPagamento()!=TipoPagamento.PAY_ON_DELIVERY || p.getStatus()==StatusPedido.CANCELADO)
            throw new IllegalArgumentException("Confirmação manual disponível apenas para pagamento presencial/na entrega de pedido não cancelado");
        if(p.getStatusPagamento()==StatusPagamento.APROVADO) return;
        if(p.getStatusPagamento()!=StatusPagamento.PENDENTE) throw new IllegalArgumentException("Situação de pagamento não permite recebimento manual");
        p.setStatusPagamento(StatusPagamento.APROVADO);
        var log=new PedidoStatusLog(p,p.getStatus(),java.time.LocalDateTime.now());log.setStatusAnterior(p.getStatus());log.setResponsavel(auth.getName());log.setMotivo("Recebimento manual confirmado no caixa");logs.save(log);
        notificacoes.notificarAtualizacao(p,"PAGAMENTO");
    }
    @PatchMapping("/catalogo-presencial/{produtoId}/preparo") public void configurarPreparo(@PathVariable Long produtoId,@Valid @RequestBody Preparo req,Authentication auth) {
        var v=membro(auth);exigirFinanceiro(v);var p=produtos.findByIdAndEmpresaId(produtoId,v.getEmpresa().getId()).orElseThrow(()->new NotFoundException("Produto não encontrado"));
        p.setNecessitaPreparo(req.necessitaPreparo());
    }
    public record Presencial(@NotNull UUID chave,@Size(max=120) String nomeCompleto,@Size(max=25) String telefone,
            @Min(1) @Max(9999) Integer numeroMesa,@NotEmpty @Size(max=100) List<ItemPedidoRequestDTO> itens,
            @NotNull MetodoPagamentoNaEntrega metodo,boolean pagamentoRecebido,boolean finalizarDireto,@Size(max=500) String observacao) {}
    @PostMapping("/presencial") public ObjectNode presencial(@Valid @RequestBody Presencial req,Authentication auth) {
        var v=membro(auth);exigirFinanceiro(v);String chave=v.getEmpresa().getId()+":"+req.chave();
        var existente=pedidos.findByChaveLancamento(chave);if(existente.isPresent()) return view(existente.get(),true);
        var itens=req.itens().stream().map(i->facade.criarItemPedido(v.getEmpresa(),i)).toList();
        if(req.finalizarDireto() && (itens.stream().anyMatch(ItemPedido::isNecessitaPreparo)||!req.pagamentoRecebido()))
            throw new IllegalArgumentException("Venda direta exige produtos sem preparo e pagamento recebido");
        var p=new Pedido();p.setChaveLancamento(chave);p.setEmpresa(v.getEmpresa());p.setTipoEntrega(TipoEntrega.MESA);
        p.setObservacao(req.observacao());p.setNomeCompleto(req.nomeCompleto());p.setTelefone(req.telefone());p.setNumeroMesa(req.numeroMesa());p.setItens(itens);
        var total=itens.stream().map(ItemPedido::getTotalItem).reduce(BigDecimal.ZERO,BigDecimal::add);p.setSubtotal(total);p.setTotal(total);p.setValorFrete(0d);
        p.setTipoPagamento(TipoPagamento.PAY_ON_DELIVERY);var pg=new PagamentoNaEntrega();pg.setMetodo(req.metodo());pg.setPrecisaTroco(false);p.setPagamentoNaEntrega(pg);
        p.setStatusPagamento(req.pagamentoRecebido()?StatusPagamento.APROVADO:StatusPagamento.PENDENTE);
        p.setStatus(req.finalizarDireto()?StatusPedido.ENTREGUE:itens.stream().anyMatch(ItemPedido::isNecessitaPreparo)?StatusPedido.EM_PREPARO:StatusPedido.PRONTO);
        facade.baixarEstoque(p);pedidos.saveAndFlush(p);status.registrarStatusInicial(p);notificacoes.notificarNovoPedido(p);return view(p,true);
    }
    private static Map<String,Object> map(Object... pairs) { Map<String,Object> m=new LinkedHashMap<>();for(int i=0;i<pairs.length;i+=2)m.put((String)pairs[i],pairs[i+1]);return m; }
}
