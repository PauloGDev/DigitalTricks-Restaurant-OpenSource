package com.ecommerce.digitaltricks.order.service;

import com.ecommerce.digitaltricks.admin.model.Empresa;
import com.ecommerce.digitaltricks.customer.model.Cliente;
import com.ecommerce.digitaltricks.customer.model.ClientePerfil;
import com.ecommerce.digitaltricks.customer.service.ClienteEmpresaService;
import com.ecommerce.digitaltricks.customer.model.Endereco;
import com.ecommerce.digitaltricks.customer.dto.EnderecoDTO;
import com.ecommerce.digitaltricks.order.dto.pedido.*;
import com.ecommerce.digitaltricks.order.enums.*;
import com.ecommerce.digitaltricks.order.model.ItemPedido;
import com.ecommerce.digitaltricks.order.model.ItemPedidoOpcional;
import com.ecommerce.digitaltricks.order.model.PagamentoNaEntrega;
import com.ecommerce.digitaltricks.order.model.Pedido;
import com.ecommerce.digitaltricks.product.model.Produto;
import com.ecommerce.digitaltricks.product.model.ProdutoOpcionalGrupo;
import com.ecommerce.digitaltricks.product.model.ProdutoOpcionalItem;
import com.ecommerce.digitaltricks.product.model.Variacao;
import com.ecommerce.digitaltricks.product.service.ProdutoService;
import com.ecommerce.digitaltricks.cart.repository.CarrinhoRepository;
import com.ecommerce.digitaltricks.cart.model.Carrinho;
import com.ecommerce.digitaltricks.order.repository.PedidoRepository;
import com.ecommerce.digitaltricks.product.repository.ProdutoRepository;
import com.ecommerce.digitaltricks.admin.repository.UsuarioRepository;
import com.ecommerce.digitaltricks.bot.repository.NumeroWhatsappRepository;
import com.ecommerce.digitaltricks.bot.service.WhatsAppSenderService;
import jakarta.transaction.Transactional;
import org.springframework.data.domain.Page;
import org.springframework.stereotype.Service;
import org.springframework.data.domain.Pageable;
import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Objects;
import java.util.stream.Collectors;

@Service
/**
 * Orquestra a criacao e consulta de pedidos.
 *
 * <p>Esta classe concentra a montagem do pedido final a partir do payload do
 * checkout, validando empresa, itens, entrega, cupom, notificacoes e efeitos
 * colaterais como status inicial e fidelidade.</p>
 */
public class PedidoFacadeService {

    private final PedidoRepository pedidoRepository;
    private final FreteService freteService;
    private final UsuarioRepository usuarioRepository;
    private final ProdutoRepository produtoRepository;
    private final ProdutoService produtoService;
    private final CarrinhoRepository carrinhoRepository;
    private final CupomService cupomService;
    private final ClienteEmpresaService clienteEmpresaService;
    private final PedidoStatusService pedidoStatusService;
    private final WhatsAppSenderService whatsAppSenderService;
    private final NumeroWhatsappRepository numeroWhatsappRepository;
    private final NotificacaoPedidoService notificacaoPedidoService;
    private final MercadoPagoService mercadoPagoService;

    public PedidoFacadeService(
            PedidoRepository pedidoRepository,
            FreteService freteService,
            UsuarioRepository usuarioRepository,
            ProdutoRepository produtoRepository,
            ProdutoService produtoService,
            CarrinhoRepository carrinhoRepository,
            CupomService cupomService,
            ClienteEmpresaService clienteEmpresaService,
            PedidoStatusService pedidoStatusService,
            WhatsAppSenderService whatsAppSenderService, NumeroWhatsappRepository numeroWhatsappRepository, NotificacaoPedidoService notificacaoPedidoService,
            MercadoPagoService mercadoPagoService) {
        this.mercadoPagoService = mercadoPagoService;
        this.pedidoRepository = pedidoRepository;
        this.freteService = freteService;
        this.usuarioRepository = usuarioRepository;
        this.produtoRepository = produtoRepository;
        this.produtoService = produtoService;
        this.carrinhoRepository = carrinhoRepository;
        this.cupomService = cupomService;
        this.clienteEmpresaService = clienteEmpresaService;
        this.pedidoStatusService = pedidoStatusService;
        this.whatsAppSenderService = whatsAppSenderService;
        this.numeroWhatsappRepository = numeroWhatsappRepository;
        this.notificacaoPedidoService = notificacaoPedidoService;
    }

    public ItemPedido criarItemPedido(Empresa empresa, ItemPedidoRequestDTO i) {
        if (i == null || i.produtoId() == null || i.quantidade() < 1 || i.quantidade() > 100) {
            throw new IllegalArgumentException("Quantidade deve estar entre 1 e 100");
        }
        Produto produto = produtoRepository.findById(i.produtoId())
                .orElseThrow(() -> new IllegalArgumentException("Produto não encontrado: " + i.produtoId()));

        if (produto.getEmpresa() == null || !produto.getEmpresa().getId().equals(empresa.getId())) {
            throw new IllegalArgumentException("Produto não pertence à empresa informada: " + produto.getId());
        }

        if (!produto.isAtivo()) throw new IllegalArgumentException("Produto indisponível");
        if (i.observacao() != null && (!produto.isPermiteObservacao() || i.observacao().length() > produto.getMaxObservacaoChars()))
            throw new IllegalArgumentException("Observação não permitida ou muito longa");
        // O catalogo acompanha quantas vezes um produto aparece em pedidos para
        // alimentar analytics e ordenacoes internas.
        produtoService.atualizarPedidosProduto(empresa.getId(), i.produtoId());

        Variacao variacaoSelecionada = null;
        String nomeProduto = produto.getNome();
        String imagemUrl = produto.getImagemUrl();

        BigDecimal precoUnitario;

        if (i.variacaoId() != null) {
            variacaoSelecionada = produto.getVariacoes().stream()
                    .filter(v -> v.getId().equals(i.variacaoId()))
                    .findFirst()
                    .orElseThrow(() -> new IllegalArgumentException("Variação não encontrada: " + i.variacaoId()));

            precoUnitario = (variacaoSelecionada.getPreco() != null
                    && variacaoSelecionada.getPreco().compareTo(BigDecimal.ZERO) > 0)
                    ? variacaoSelecionada.getPreco()
                    : produto.getPrecoBase();

            nomeProduto = nomeProduto + " - " + variacaoSelecionada.getNome();
        } else {
            if (!produto.getVariacoes().isEmpty()) throw new IllegalArgumentException("Selecione uma variação");
            precoUnitario = produto.getPrecoBase();
        }

        if (precoUnitario == null) {
            throw new IllegalArgumentException("Preço base não encontrado para o produto: " + produto.getId());
        }

        precoUnitario = produto.calcularPrecoComPromocao(precoUnitario);
        validarGruposObrigatorios(produto, i.opcionais());

        ItemPedido item = new ItemPedido(
                produto,
                nomeProduto,
                i.quantidade(),
                precoUnitario,
                imagemUrl
        );

        item.setVariacao(variacaoSelecionada);
        item.setNecessitaPreparo(produto.isNecessitaPreparo());
        item.setObservacao(i.observacao());

        if (i.opcionais() != null) {
            // Cada grupo selecionado e revalidado contra o produto para evitar
            // confiar em ids enviados pelo cliente sem rechecagem.
            for (GrupoOpcionalSelecionadoDTO grupoSelecionado : i.opcionais()) {
                if (grupoSelecionado.itens() == null || grupoSelecionado.itens().isEmpty()) {
                    continue;
                }

                ProdutoOpcionalGrupo grupoProduto = produto.getGruposOpcionais().stream()
                        .filter(gr -> gr.getId().equals(grupoSelecionado.grupoId()))
                        .findFirst()
                        .orElseThrow(() -> new IllegalArgumentException(
                                "Grupo de opcional inválido: " + grupoSelecionado.grupoId()
                        ));

                for (ItemSelecionadoDTO itemSel : grupoSelecionado.itens()) {
                    ProdutoOpcionalItem opcionalItem = grupoProduto.getItens().stream()
                            .filter(it -> it.getId().equals(itemSel.itemId()))
                            .findFirst()
                            .orElseThrow(() -> new IllegalArgumentException(
                                    "Opcional inválido para o grupo '" + grupoProduto.getNome() + "': " + itemSel.itemId()
                            ));

                    int qtd = (itemSel.quantidade() != null && itemSel.quantidade() > 0)
                            ? itemSel.quantidade()
                            : 1;

                    BigDecimal precoExtra = opcionalItem.getPrecoExtra() != null
                            ? opcionalItem.getPrecoExtra()
                            : BigDecimal.ZERO;

                    TipoItemPedidoOpcional tipo = mapTipoOpcional(grupoProduto.getTipoGrupo());

                    ItemPedidoOpcional opc = new ItemPedidoOpcional(
                            opcionalItem.getId(),
                            opcionalItem.getNome(),
                            precoExtra,
                            qtd,
                            tipo,
                            grupoProduto.getId(),
                            grupoProduto.getNome(),
                            item
                    );

                    opc.setRemovido(grupoProduto.isRemocao());
                    if (grupoProduto.isRemocao()) opc.setPrecoExtra(BigDecimal.ZERO);
                    item.addOpcional(opc);
                }
            }
        }

        item.recalcularTotalOpcionais();
        return item;
    }

    private void validarGruposObrigatorios(
            Produto produto,
            List<GrupoOpcionalSelecionadoDTO> opcionaisSelecionados
    ) {
        var selecionados = opcionaisSelecionados == null ? List.<GrupoOpcionalSelecionadoDTO>of() : opcionaisSelecionados;
        java.util.Set<Long> grupos = new java.util.HashSet<>();
        for (var selecao : selecionados) {
            if (selecao == null || selecao.grupoId() == null || !grupos.add(selecao.grupoId()))
                throw new IllegalArgumentException("Grupo opcional duplicado ou inválido");
            var grupo = produto.getGruposOpcionais().stream().filter(g -> g.getId().equals(selecao.grupoId()) && g.isAtivo())
                .findFirst().orElseThrow(() -> new IllegalArgumentException("Grupo opcional indisponível"));
            java.util.Set<Long> ids = new java.util.HashSet<>();
            int quantidade = 0;
            for (var opc : selecao.itens() == null ? List.<ItemSelecionadoDTO>of() : selecao.itens()) {
                if (opc == null || opc.itemId() == null || !ids.add(opc.itemId()) || (opc.quantidade() != null && (opc.quantidade() < 1 || opc.quantidade() > 100)))
                    throw new IllegalArgumentException("Opcional duplicado ou quantidade inválida");
                if (grupo.getItens().stream().noneMatch(it -> it.getId().equals(opc.itemId()) && it.isAtivo()))
                    throw new IllegalArgumentException("Opcional indisponível");
                quantidade += opc.quantidade() == null ? 1 : opc.quantidade();
            }
            int minimo = Math.max(grupo.isObrigatorio() ? 1 : 0, grupo.getMinSelecionaveis() == null ? 0 : grupo.getMinSelecionaveis());
            int maximo = grupo.getMaxSelecionaveis() == null ? 0 : grupo.getMaxSelecionaveis();
            if (quantidade < minimo || (maximo > 0 && quantidade > maximo)) throw new IllegalArgumentException("Quantidade inválida no grupo " + grupo.getNome());
        }
        for (var grupo : produto.getGruposOpcionais()) {
            if (grupo.isAtivo() && grupo.isObrigatorio() && !grupos.contains(grupo.getId()))
                throw new IllegalArgumentException("Selecione o grupo obrigatório " + grupo.getNome());
        }
    }

    private TipoItemPedidoOpcional mapTipoOpcional(Object tipoGrupo) {
        if (tipoGrupo == null) {
            return TipoItemPedidoOpcional.OPCIONAL_SELECAO;
        }

        if (tipoGrupo instanceof TipoItemPedidoOpcional tipoEnum) {
            return tipoEnum;
        }

        try {
            return TipoItemPedidoOpcional.valueOf(tipoGrupo.toString());
        } catch (IllegalArgumentException ex) {
            return TipoItemPedidoOpcional.OPCIONAL_SELECAO;
        }
    }

    @Transactional
    public PedidoDTO criarPedidoCliente(
            Cliente cliente,
            Empresa empresa,
            PedidoRequestDTO pedidoRequest
    ) {
        ClientePerfil perfil = cliente.getPerfil();

        if (perfil == null) {
            throw new IllegalArgumentException("Perfil do cliente não encontrado");
        }

        String nomeCompleto = perfil.getNomeCompleto();
        String telefone = perfil.getTelefone();
        String email = perfil.getEmail();

        if (nomeCompleto == null || nomeCompleto.isBlank()) {
            throw new IllegalArgumentException("Nome obrigatório");
        }

        if (telefone == null || telefone.isBlank()) {
            throw new IllegalArgumentException("Telefone obrigatório");
        }

        if (pedidoRequest == null) {
            throw new IllegalArgumentException("Body do pedido está vazio.");
        }

        if (empresa == null || empresa.getId() == null) {
            throw new IllegalArgumentException("Empresa não encontrada.");
        }

        if (pedidoRequest.itens() == null || pedidoRequest.itens().isEmpty()) {
            throw new IllegalArgumentException("Nenhum item foi enviado no pedido.");
        }

        TipoEntrega tipoEntrega = pedidoRequest.tipoEntrega() != null
                ? pedidoRequest.tipoEntrega()
                : TipoEntrega.DELIVERY;

        if (tipoEntrega == TipoEntrega.RETIRADA && !Boolean.TRUE.equals(empresa.getAceitaRetirada()))
            throw new IllegalArgumentException("Restaurante não aceita retirada");
        TipoPagamento tipoPagamento = pedidoRequest.tipoPagamento();
        if (tipoPagamento == null) {
            throw new IllegalArgumentException("tipoPagamento é obrigatório.");
        }
        // Não criar pedido que não poderá ser pago: PIX/cartão exigem uma conta recebedora válida para esta loja.
        if (tipoPagamento != TipoPagamento.PAY_ON_DELIVERY && !mercadoPagoService.recebeOnline(empresa.getMercadoPagoAccessToken())) {
            throw new IllegalArgumentException(MercadoPagoService.SEM_PAGAMENTO_ONLINE);
        }

        // CPF: obrigatório para PIX, opcional para cartão (Brick MP ja coleta) e dinheiro
        if (tipoPagamento == TipoPagamento.PIX) {
            if (pedidoRequest.cpf() == null || pedidoRequest.cpf().isBlank()) {
                throw new IllegalArgumentException("CPF é obrigatório para pagamento via PIX.");
            }
        }

        Endereco endereco = null;
        if (tipoEntrega == TipoEntrega.DELIVERY) {
            endereco = perfil.getEnderecos().stream()
                    .filter(e -> pedidoRequest.enderecoId() != null
                            ? e.getId().equals(pedidoRequest.enderecoId())
                            : e.isPadrao())
                    .findFirst()
                    .orElseThrow(() -> new IllegalArgumentException("Endereço inválido"));
        }

        PagamentoNaEntrega pagamentoNaEntrega = null;
        if (tipoPagamento == TipoPagamento.PAY_ON_DELIVERY) {
            if (pedidoRequest.pagamentoNaEntrega() == null
                    || pedidoRequest.pagamentoNaEntrega().metodo() == null) {
                throw new IllegalArgumentException(
                        "pagamentoNaEntrega.metodo é obrigatório quando tipoPagamento=PAY_ON_DELIVERY."
                );
            }

            var pneDto = pedidoRequest.pagamentoNaEntrega();
            pagamentoNaEntrega = new PagamentoNaEntrega();
            pagamentoNaEntrega.setMetodo(pneDto.metodo());

            if (pneDto.metodo() == MetodoPagamentoNaEntrega.CASH) {
                boolean precisaTroco = Boolean.TRUE.equals(pneDto.precisaTroco());
                pagamentoNaEntrega.setPrecisaTroco(precisaTroco);

                if (precisaTroco) {
                    if (pneDto.trocoPara() == null || pneDto.trocoPara().compareTo(BigDecimal.ZERO) <= 0) {
                        throw new IllegalArgumentException("trocoPara deve ser > 0 quando precisaTroco=true (dinheiro).");
                    }
                    pagamentoNaEntrega.setTrocoPara(pneDto.trocoPara());
                } else {
                    pagamentoNaEntrega.setTrocoPara(null);
                }
            } else {
                pagamentoNaEntrega.setPrecisaTroco(false);
                pagamentoNaEntrega.setTrocoPara(null);
            }
        }

        // O pedido reaproveita o estado final do carrinho para preservar o
        // desconto efetivamente aplicado no checkout.
        Carrinho carrinho = carrinhoRepository.findByClienteTelefoneAndEmpresaId(
                perfil.getTelefone(), empresa.getId()).orElse(null);

        List<ItemPedido> itens = pedidoRequest.itens().stream().map(i -> criarItemPedido(empresa, i)).toList();
        BigDecimal subtotal = itens.stream().map(ItemPedido::getTotalItem).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal descontoCupom = BigDecimal.ZERO;
        if (carrinho != null && carrinho.getCupom() != null) {
            if (!carrinho.getCupom().getEmpresa().getId().equals(empresa.getId())) throw new IllegalArgumentException("Cupom inválido");
            cupomService.validarCupom(carrinho.getCupom(), cliente, subtotal,
                itens.stream().mapToInt(ItemPedido::getQuantidade).sum(),
                pedidoRepository.existsByClienteIdAndEmpresaId(cliente.getId(), empresa.getId()), tipoEntrega, tipoPagamento);
            descontoCupom = cupomService.calcularDesconto(carrinho.getCupom(), subtotal);
        }
        FreteDTO freteCalculado = tipoEntrega == TipoEntrega.DELIVERY
            ? freteService.calcularFreteParaPedido(empresa, endereco, subtotal.doubleValue()) : null;
        BigDecimal valorFrete = freteCalculado == null ? BigDecimal.ZERO : BigDecimal.valueOf(freteCalculado.valor());
        if (carrinho != null && carrinho.getCupom() != null && Boolean.TRUE.equals(carrinho.getCupom().getFreteGratis())) valorFrete = BigDecimal.ZERO;
        BigDecimal totalFinal = subtotal.subtract(descontoCupom).max(BigDecimal.ZERO).add(valorFrete);
        if (pagamentoNaEntrega != null && Boolean.TRUE.equals(pagamentoNaEntrega.getPrecisaTroco())
                && pagamentoNaEntrega.getTrocoPara().compareTo(totalFinal) < 0)
            throw new IllegalArgumentException("Valor para troco inferior ao total");

        if (pedidoRequest.agendadoPara()!=null && (pedidoRequest.agendadoPara().isBefore(java.time.Instant.now().plusSeconds(1800)) || pedidoRequest.agendadoPara().isAfter(java.time.Instant.now().plusSeconds(604800))))
            throw new IllegalArgumentException("Agende entre 30 minutos e 7 dias de antecedência");
        Pedido pedido = new Pedido();
        pedido.setAgendadoPara(pedidoRequest.agendadoPara());
        pedido.setAgendamentoNotificado(pedidoRequest.agendadoPara()==null);
        pedido.setEmpresa(empresa);
        pedido.setCliente(cliente);
        pedido.setItens(itens);
        pedido.setTotal(totalFinal);

        // Novos pedidos externos entram em aceite; pagamento é um estado separado.
        pedido.setStatus(StatusPedido.RECEBIDO);

        pedido.setStatusPagamento(StatusPagamento.PENDENTE);
        pedido.setTipoEntrega(tipoEntrega);
        pedido.setTipoPagamento(tipoPagamento);
        pedido.setPagamentoNaEntrega(pagamentoNaEntrega);

        if (tipoEntrega == TipoEntrega.DELIVERY) {
            pedido.setEnderecoEntrega(endereco);
            pedido.setServicoFrete(freteCalculado.servico());
            pedido.setValorFrete(valorFrete.doubleValue());
            pedido.setPrazoFrete(freteCalculado.prazo());
        } else {
            pedido.setEnderecoEntrega(null);
            pedido.setServicoFrete(null);
            pedido.setValorFrete(null);
            pedido.setPrazoFrete(null);
        }

        pedido.setNomeCompleto(nomeCompleto);
        pedido.setObservacao(pedidoRequest.observacao());
        pedido.setTelefone(telefone);
        pedido.setEmail(email);
        pedido.setCpf(pedidoRequest.cpf());
        pedido.setSubtotal(subtotal);
        pedido.setDescontoCupom(descontoCupom);
        pedido.setCupomCodigo(carrinho != null && carrinho.getCupom() != null ? carrinho.getCupom().getCodigo() : null);
        pedido.setNumeroMesa(pedidoRequest.numeroMesa());

        Pedido salvo = pedidoRepository.save(pedido);

        if (carrinho != null && carrinho.getCupom() != null) {
            // O uso do cupom e registrado no momento em que o pedido nasce,
            // evitando reaproveitamento no mesmo carrinho depois da compra.
            cupomService.registrarUso(carrinho.getCupom(), cliente, salvo);
            cupomService.removerDoCarrinho(carrinho);
            carrinhoRepository.save(carrinho);
        }

        pedidoStatusService.registrarStatusInicial(salvo);
        clienteEmpresaService.processarFidelidadeSeElegivel(salvo);

        // WhatsApp é opcional - não pode bloquear o pedido
        numeroWhatsappRepository
                .findByEmpresaId(empresa.getId())
                .ifPresent(numero -> {
                    try {
                        whatsAppSenderService.sendText(
                                numero,
                                salvo.getTelefone(),
                                "\u2705 Pedido confirmado!\n" +
                                        "N\u00famero: " + salvo.getId() +
                                        "\nTotal: R$ " + salvo.getTotal()
                        );
                    } catch (Exception e) {
                        System.out.println("[PEDIDO] Falha ao enviar WhatsApp: " + e.getMessage());
                    }
                });

        notificacaoPedidoService.notificarNovoPedido(salvo);
        return toDTO(salvo);
    }

    public Page<PedidoDTO> buscarPedidosEmpresa(Long empresaId, Pageable pageable) {
        return pedidoRepository.findByEmpresaIdOrderByDataDesc(empresaId, pageable)
                .map(this::toDTO);
    }

    public PedidoDTO toDTO(Pedido pedido) {
        return new PedidoDTO(
                pedido.getId(),
                pedido.getData(),
                pedido.getTotal(),
                pedido.getSubtotal() != null ? pedido.getSubtotal() : BigDecimal.ZERO,
                pedido.getTipoPagamento(),
                pedido.getStatus(),
                pedido.getStatusPagamento(),
                pedido.getMotivoCancelamento(),
                pedido.getOrigemCancelamento(),
                pedido.getEnderecoEntrega() != null ? new EnderecoDTO(
                        pedido.getEnderecoEntrega().getId(),
                        pedido.getEnderecoEntrega().getLogradouro(),
                        pedido.getEnderecoEntrega().getNumero(),
                        pedido.getEnderecoEntrega().getBairro(),
                        pedido.getEnderecoEntrega().getCidade(),
                        pedido.getEnderecoEntrega().getUf(),
                        pedido.getEnderecoEntrega().getCep(),
                        pedido.getEnderecoEntrega().getComplemento(),
                        pedido.getEnderecoEntrega().isPadrao()
                ) : null,
                pedido.getTipoEntrega(),
                pedido.getPagamentoNaEntrega() != null
                        ? new PagamentoNaEntregaDTO(
                        pedido.getPagamentoNaEntrega().getMetodo(),
                        pedido.getPagamentoNaEntrega().getPrecisaTroco(),
                        pedido.getPagamentoNaEntrega().getTrocoPara()
                )
                        : null,
                pedido.getItens().stream()
                        .map(this::toItemDTO)
                        .toList(),
                pedido.getNomeCompleto(),
                pedido.getCpf(),
                pedido.getTelefone(),
                pedido.getEmail(),
                pedido.getServicoFrete(),
                pedido.getValorFrete(),
                pedido.getPrazoFrete(),
                pedido.getNumeroMesa(), pedido.getAgendadoPara(), pedido.getEntregadorUsuarioId(), pedido.getObservacao(),
                pedido.getEmpresa() != null ? pedido.getEmpresa().getId() : null
        );
    }

    private ItemPedidoDTO toItemDTO(ItemPedido item) {
        List<GrupoOpcionalPedidoDTO> opcionaisAgrupados =
                item.getOpcionais() != null
                        ? item.getOpcionais().stream()
                        .collect(Collectors.groupingBy(
                                ItemPedidoOpcional::getGrupoId,
                                LinkedHashMap::new,
                                Collectors.toList()
                        ))
                        .entrySet().stream()
                        .map(entry -> {
                            List<ItemPedidoOpcional> itensGrupo = entry.getValue();
                            ItemPedidoOpcional primeiro = itensGrupo.get(0);

                            return new GrupoOpcionalPedidoDTO(
                                    primeiro.getGrupoId(),
                                    primeiro.getGrupoNome(),
                                    primeiro.getTipo(),
                                    itensGrupo.stream()
                                            .map(op -> new ItemPedidoOpcionalDTO(
                                                    op.getId(),
                                                    op.getNome(),
                                                    op.getPrecoExtra(),
                                                    op.getQuantidade(),
                                                    op.getTipo(),
                                                    op.getGrupoId(),
                                                    op.getGrupoNome(), op.isRemovido()
                                            ))
                                            .toList()
                            );
                        })
                        .toList()
                        : List.of();

        return new ItemPedidoDTO(
                item.getId(),
                item.getVariacao() != null ? item.getVariacao().getId() : null,
                item.getVariacao() != null ? item.getVariacao().getNome() : null,
                item.getNomeProduto(),
                item.getQuantidade(),
                item.getPrecoUnitario(),
                item.getTotalOpcionais(),
                item.getTotalItem(),
                item.getImagemUrl(),
                item.getObservacao(),
                opcionaisAgrupados
        );
    }
}
