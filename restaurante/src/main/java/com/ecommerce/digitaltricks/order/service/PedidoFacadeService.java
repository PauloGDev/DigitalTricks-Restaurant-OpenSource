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
import com.ecommerce.digitaltricks.order.model.Cupom;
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
import com.ecommerce.digitaltricks.bot.service.ConfirmacaoPedidoWhatsApp;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.transaction.annotation.Transactional;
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
    private final AgendaPedidoService agenda;

    private final PedidoRepository pedidoRepository;
    private final FreteService freteService;
    private final UsuarioRepository usuarioRepository;
    private final ProdutoRepository produtoRepository;
    private final ProdutoService produtoService;
    private final CarrinhoRepository carrinhoRepository;
    private final CupomService cupomService;
    private final ClienteEmpresaService clienteEmpresaService;
    private final PedidoStatusService pedidoStatusService;
    /** Publica o evento que confirma o pedido pelo WhatsApp depois de gravado (fora da transação). */
    private final ApplicationEventPublisher eventos;
    private final NotificacaoPedidoService notificacaoPedidoService;
    private final MercadoPagoService mercadoPagoService;
    private static final java.security.SecureRandom ALEATORIO = new java.security.SecureRandom();
    private final com.ecommerce.digitaltricks.customer.repository.ClienteRepository clienteRepository;
    private final com.ecommerce.digitaltricks.customer.repository.EnderecoRepository enderecoRepository;
    private final com.ecommerce.digitaltricks.customer.service.EnderecoGeocodingService enderecoGeocodingService;
    private final org.springframework.security.crypto.password.PasswordEncoder passwordEncoder;
    private final com.ecommerce.digitaltricks.order.repository.CupomRepository cupomRepository;
    private final com.ecommerce.digitaltricks.product.service.EstoqueService estoque;

    public PedidoFacadeService(
            AgendaPedidoService agenda, PedidoRepository pedidoRepository,
            FreteService freteService,
            UsuarioRepository usuarioRepository,
            ProdutoRepository produtoRepository,
            ProdutoService produtoService,
            CarrinhoRepository carrinhoRepository,
            CupomService cupomService,
            ClienteEmpresaService clienteEmpresaService,
            PedidoStatusService pedidoStatusService,
            ApplicationEventPublisher eventos, NotificacaoPedidoService notificacaoPedidoService,
            MercadoPagoService mercadoPagoService,
            com.ecommerce.digitaltricks.customer.repository.ClienteRepository clienteRepository,
            com.ecommerce.digitaltricks.customer.repository.EnderecoRepository enderecoRepository,
            com.ecommerce.digitaltricks.customer.service.EnderecoGeocodingService enderecoGeocodingService,
            org.springframework.security.crypto.password.PasswordEncoder passwordEncoder,
            com.ecommerce.digitaltricks.order.repository.CupomRepository cupomRepository,
            com.ecommerce.digitaltricks.product.service.EstoqueService estoque) {
        this.agenda = agenda;
        this.estoque = estoque;
        this.clienteRepository = clienteRepository;
        this.enderecoRepository = enderecoRepository;
        this.enderecoGeocodingService = enderecoGeocodingService;
        this.passwordEncoder = passwordEncoder;
        this.cupomRepository = cupomRepository;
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
        this.eventos = eventos;
        this.notificacaoPedidoService = notificacaoPedidoService;
    }

    public ItemPedido criarItemPedido(Empresa empresa, ItemPedidoRequestDTO i) {
        return criarItemPedido(empresa, i, true);
    }

    private ItemPedido criarItemPedido(Empresa empresa, ItemPedidoRequestDTO i, boolean registrarPedido) {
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
        if (registrarPedido) produtoService.atualizarPedidosProduto(empresa.getId(), i.produtoId());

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
        com.ecommerce.digitaltricks.product.service.EstoqueService.conferir(produto, variacaoSelecionada, i.quantidade());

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

    /** A loja precisa aceitar o método escolhido para pagar na entrega/retirada (configurado no painel). */
    private static void validarFormaPagamentoNaEntrega(Empresa empresa, PedidoRequestDTO req) {
        if (req.tipoPagamento() != TipoPagamento.PAY_ON_DELIVERY || req.pagamentoNaEntrega() == null || req.pagamentoNaEntrega().metodo() == null) return;
        if (!empresa.aceitaPagamentoNaEntrega(req.pagamentoNaEntrega().metodo()))
            throw new IllegalArgumentException(switch (req.pagamentoNaEntrega().metodo()) {
                case CASH -> "Esta loja não aceita pagamento em dinheiro.";
                case CREDIT_CARD -> "Esta loja não aceita cartão de crédito na entrega.";
                case DEBIT_CARD -> "Esta loja não aceita cartão de débito na entrega.";
            });
    }

    /** Recalcula preços e descontos sem criar cliente/pedido nem alterar estoque ou métricas. */
    @Transactional(readOnly = true)
    public java.util.Map<String, Object> previaCheckout(Cliente clienteLogado, Empresa empresa, PedidoRequestDTO req) {
        if (req == null || req.itens() == null || req.itens().isEmpty()) throw new IllegalArgumentException("Carrinho vazio.");
        agenda.validar(empresa, req.agendadoPara(), java.time.Instant.now());
        validarFormaPagamentoNaEntrega(empresa, req);
        Cliente cliente = clienteLogado;
        if (cliente == null && req.cliente() != null)
            cliente = clienteRepository.findByTelefone(normalizarTelefone(req.cliente().telefone())).orElse(null);
        TipoEntrega entrega = req.tipoEntrega() == null ? TipoEntrega.DELIVERY : req.tipoEntrega();
        if (entrega == TipoEntrega.RETIRADA && !Boolean.TRUE.equals(empresa.getAceitaRetirada())) throw new IllegalArgumentException("Restaurante não aceita retirada");
        List<ItemPedido> itens = req.itens().stream().map(i -> criarItemPedido(empresa, i, false)).toList();
        BigDecimal subtotal = itens.stream().map(ItemPedido::getTotalItem).reduce(BigDecimal.ZERO, BigDecimal::add);
        Cupom cupom = null;
        if (req.cupomCodigo() != null && !req.cupomCodigo().isBlank()) {
            cupom = cupomRepository.findByEmpresaIdAndCodigoIgnoreCase(empresa.getId(), req.cupomCodigo().trim())
                .orElseThrow(() -> new IllegalArgumentException("Cupom não encontrado."));
            cupomService.validarCupom(cupom, cliente, subtotal, itens.stream().mapToInt(ItemPedido::getQuantidade).sum(),
                cliente != null && pedidoRepository.existsByClienteIdAndEmpresaId(cliente.getId(), empresa.getId()), entrega, req.tipoPagamento());
        }
        BigDecimal desconto = cupom == null ? BigDecimal.ZERO : cupomService.calcularDesconto(cupom, subtotal);
        Endereco endereco = entrega == TipoEntrega.DELIVERY ? enderecoDoPedido(req.endereco(), false) : null;
        FreteDTO frete = endereco == null ? null : freteService.calcularFreteParaPedido(empresa, endereco, subtotal.doubleValue());
        BigDecimal valorFrete = frete == null ? BigDecimal.ZERO : BigDecimal.valueOf(frete.valor());
        if (cupom != null && Boolean.TRUE.equals(cupom.getFreteGratis())) valorFrete = BigDecimal.ZERO;
        return java.util.Map.of("subtotal", subtotal, "desconto", desconto, "frete", valorFrete,
            "total", subtotal.subtract(desconto).max(BigDecimal.ZERO).add(valorFrete), "prazo", frete == null || frete.prazo() == null ? "" : frete.prazo());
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

    /** Compatibilidade: pedido de cliente logado. */
    @Transactional
    public PedidoDTO criarPedidoCliente(Cliente cliente, Empresa empresa, PedidoRequestDTO pedidoRequest) {
        return criarPedido(cliente, empresa, pedidoRequest);
    }

    static String normalizarTelefone(String telefone) {
        String digitos = telefone == null ? "" : telefone.replaceAll("\\D", "");
        if (digitos.length() < 10 || digitos.length() > 13) throw new IllegalArgumentException("Informe um telefone válido com DDD.");
        return digitos;
    }

    /**
     * Cliente de quem pede sem login: localizado pelo telefone ou criado só com nome e telefone.
     * A senha fica com um hash aleatório (ninguém consegue entrar) até o "primeiro acesso".
     */
    private Cliente resolverClienteSemLogin(PedidoRequestDTO.ClientePedidoDTO dados) {
        if (dados == null || dados.nome() == null || dados.nome().isBlank()) throw new IllegalArgumentException("Informe seu nome.");
        if (dados.nome().trim().length() > 120) throw new IllegalArgumentException("Nome muito longo.");
        String telefone = normalizarTelefone(dados.telefone());
        return clienteRepository.findByTelefone(telefone).orElseGet(() -> {
            Cliente novo = new Cliente();
            novo.setTelefone(telefone);
            byte[] aleatorio = new byte[24]; ALEATORIO.nextBytes(aleatorio); // BCrypt aceita até 72 bytes
            novo.setPassword(passwordEncoder.encode(java.util.Base64.getEncoder().encodeToString(aleatorio)));
            novo.setSenhaDefinida(false);
            ClientePerfil perfil = new ClientePerfil();
            perfil.setCliente(novo);
            perfil.setNomeCompleto(dados.nome().trim());
            perfil.setTelefone(telefone);
            novo.setPerfil(perfil);
            return clienteRepository.save(novo);
        });
    }

    /** Endereço digitado no pedido: vira um registro só deste pedido (sem agenda), com localização calculada no servidor. */
    private Endereco enderecoDoPedido(PedidoRequestDTO.EnderecoPedidoDTO dados) {
        return enderecoDoPedido(dados, true);
    }

    private Endereco enderecoDoPedido(PedidoRequestDTO.EnderecoPedidoDTO dados, boolean salvar) {
        if (dados == null) throw new IllegalArgumentException("Informe o endereço de entrega.");
        Endereco e = new Endereco();
        e.setCep(dados.cep());
        e.setLogradouro(dados.logradouro());
        e.setNumero(dados.numero());
        e.setComplemento(dados.complemento());
        e.setBairro(dados.bairro());
        e.setCidade(dados.cidade());
        e.setUf(dados.uf());
        e.setPadrao(false);
        enderecoGeocodingService.enriquecerEndereco(e);
        if (e.getLogradouro() == null || e.getLogradouro().isBlank() || e.getNumero() == null || e.getNumero().isBlank())
            throw new IllegalArgumentException("Informe rua e número do endereço de entrega.");
        return salvar ? enderecoRepository.save(e) : e;
    }

    private static String sha256(String valor) {
        try {
            return java.util.HexFormat.of().formatHex(java.security.MessageDigest.getInstance("SHA-256").digest(valor.getBytes(java.nio.charset.StandardCharsets.UTF_8)));
        } catch (java.security.NoSuchAlgorithmException e) { throw new IllegalStateException(e); }
    }

    /** Confere o código de acesso do pedido (comparação em tempo constante). */
    public static boolean codigoAcessoValido(Pedido pedido, String codigo) {
        if (pedido == null || pedido.getAcessoTokenHash() == null || codigo == null || codigo.isBlank()) return false;
        return java.security.MessageDigest.isEqual(pedido.getAcessoTokenHash().getBytes(java.nio.charset.StandardCharsets.UTF_8),
                sha256(codigo.trim()).getBytes(java.nio.charset.StandardCharsets.UTF_8));
    }

    /**
     * Cria o pedido com cliente logado (clienteLogado != null) ou sem login (dados em pedidoRequest.cliente()).
     * Devolve o código de acesso uma única vez, para o navegador acompanhar e pagar o pedido.
     */
    @Transactional
    public PedidoDTO criarPedido(Cliente clienteLogado, Empresa empresa, PedidoRequestDTO pedidoRequest) {
        return criarPedidoConfirmado(clienteLogado, empresa, pedidoRequest, null, null, null);
    }

    @Transactional
    public PedidoDTO criarPedidoConfirmado(Cliente clienteLogado, Empresa empresa, PedidoRequestDTO pedidoRequest,
                                           String chaveConfirmacao, String conteudoHash, String codigoConfirmacao) {
        if (pedidoRequest == null) throw new IllegalArgumentException("Body do pedido está vazio.");
        agenda.validar(empresa, pedidoRequest.agendadoPara(), java.time.Instant.now());
        validarFormaPagamentoNaEntrega(empresa, pedidoRequest);
        boolean autenticado = clienteLogado != null;
        Cliente cliente = autenticado ? clienteLogado : resolverClienteSemLogin(pedidoRequest.cliente());
        ClientePerfil perfil = cliente.getPerfil();

        if (perfil == null) {
            throw new IllegalArgumentException("Perfil do cliente não encontrado");
        }

        // Sem login, vale o nome digitado agora (a conta existente pelo telefone não é alterada).
        String nomeCompleto = autenticado || pedidoRequest.cliente() == null ? perfil.getNomeCompleto() : pedidoRequest.cliente().nome().trim();
        String telefone = perfil.getTelefone() != null ? perfil.getTelefone() : cliente.getTelefone();
        String emailInformado = pedidoRequest.cliente() != null ? pedidoRequest.cliente().email() : null;
        String email = emailInformado != null && !emailInformado.isBlank() ? emailInformado.trim()
                : (autenticado ? perfil.getEmail() : null);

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
        // O Mercado Pago exige e-mail do pagador nos pagamentos online.
        if (tipoPagamento != TipoPagamento.PAY_ON_DELIVERY && (email == null || !email.contains("@"))) {
            throw new IllegalArgumentException("Informe um e-mail para pagar online.");
        }

        Endereco endereco = tipoEntrega == TipoEntrega.DELIVERY ? enderecoDoPedido(pedidoRequest.endereco()) : null;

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
        // Carrinho no servidor só existe para quem está logado; sem login o carrinho fica no navegador.
        Carrinho carrinho = autenticado
                ? carrinhoRepository.findByClienteTelefoneAndEmpresaId(perfil.getTelefone(), empresa.getId()).orElse(null)
                : null;

        // Hibernate substitui elementos da coleção ao atualizar o pagamento do pedido.
        List<ItemPedido> itens = pedidoRequest.itens().stream().map(i -> criarItemPedido(empresa, i)).collect(java.util.stream.Collectors.toCollection(java.util.ArrayList::new));
        BigDecimal subtotal = itens.stream().map(ItemPedido::getTotalItem).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal descontoCupom = BigDecimal.ZERO;
        Cupom cupom = pedidoRequest.cupomCodigo() == null && carrinho != null ? carrinho.getCupom() : null;
        if (cupom == null && pedidoRequest.cupomCodigo() != null && !pedidoRequest.cupomCodigo().isBlank()) {
            cupom = cupomRepository.findByEmpresaIdAndCodigoIgnoreCase(empresa.getId(), pedidoRequest.cupomCodigo().trim())
                    .orElseThrow(() -> new IllegalArgumentException("Cupom não encontrado."));
        }
        if (cupom != null) {
            if (!cupom.getEmpresa().getId().equals(empresa.getId())) throw new IllegalArgumentException("Cupom inválido");
            cupomService.validarCupom(cupom, cliente, subtotal,
                itens.stream().mapToInt(ItemPedido::getQuantidade).sum(),
                pedidoRepository.existsByClienteIdAndEmpresaId(cliente.getId(), empresa.getId()), tipoEntrega, tipoPagamento);
            descontoCupom = cupomService.calcularDesconto(cupom, subtotal);
        }
        FreteDTO freteCalculado = tipoEntrega == TipoEntrega.DELIVERY
            ? freteService.calcularFreteParaPedido(empresa, endereco, subtotal.doubleValue()) : null;
        BigDecimal valorFrete = freteCalculado == null ? BigDecimal.ZERO : BigDecimal.valueOf(freteCalculado.valor());
        if (cupom != null && Boolean.TRUE.equals(cupom.getFreteGratis())) valorFrete = BigDecimal.ZERO;
        BigDecimal totalFinal = subtotal.subtract(descontoCupom).max(BigDecimal.ZERO).add(valorFrete);
        if (pagamentoNaEntrega != null && Boolean.TRUE.equals(pagamentoNaEntrega.getPrecisaTroco())
                && pagamentoNaEntrega.getTrocoPara().compareTo(totalFinal) < 0)
            throw new IllegalArgumentException("Valor para troco inferior ao total");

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
        pedido.setCupomCodigo(cupom != null ? cupom.getCodigo() : null);
        if (pedidoRequest.numeroMesa() != null && !com.ecommerce.digitaltricks.plano.PlanoService.permite(empresa, com.ecommerce.digitaltricks.plano.Recurso.MESAS, java.time.Instant.now()))
            throw new com.ecommerce.digitaltricks.plano.PlanoInsuficienteException(com.ecommerce.digitaltricks.plano.Recurso.MESAS);
        pedido.setNumeroMesa(pedidoRequest.numeroMesa());

        // Código de acesso: o navegador que fez o pedido acompanha e paga sem login. Só o hash fica no banco.
        byte[] bytesCodigo = new byte[24]; ALEATORIO.nextBytes(bytesCodigo);
        String codigoAcesso = codigoConfirmacao != null ? codigoConfirmacao
                : java.util.Base64.getUrlEncoder().withoutPadding().encodeToString(bytesCodigo);
        pedido.setAcessoTokenHash(sha256(codigoAcesso));
        pedido.setChaveLancamento(chaveConfirmacao);
        pedido.setConteudoConfirmacaoHash(conteudoHash);
        pedido.setVinculadoAConta(autenticado);

        // Por último antes de gravar: se faltar estoque, nada do pedido fica salvo.
        estoque.baixar(pedido);
        Pedido salvo = pedidoRepository.save(pedido);

        if (cupom != null) {
            // O uso do cupom e registrado no momento em que o pedido nasce,
            // evitando reaproveitamento no mesmo carrinho depois da compra.
            cupomService.registrarUso(cupom, cliente, salvo);
            if (carrinho != null && carrinho.getCupom() != null) {
                cupomService.removerDoCarrinho(carrinho);
                carrinhoRepository.save(carrinho);
            }
        }

        pedidoStatusService.registrarStatusInicial(salvo);
        clienteEmpresaService.processarFidelidadeSeElegivel(salvo);

        // Confirmação pelo WhatsApp: só depois de o pedido ser gravado, em segundo plano (não atrasa nem derruba o pedido).
        eventos.publishEvent(new ConfirmacaoPedidoWhatsApp.PedidoCriado(
                salvo.getId(), empresa.getId(), empresa.getNomeFantasia(), salvo.getNomeCompleto(), salvo.getTelefone(), salvo.getTotal()));

        notificacaoPedidoService.notificarNovoPedido(salvo);
        return toDTO(salvo, codigoAcesso);
    }

    public Page<PedidoDTO> buscarPedidosEmpresa(Long empresaId, Pageable pageable) {
        return pedidoRepository.findByEmpresaIdOrderByDataDesc(empresaId, pageable)
                .map(this::toDTO);
    }

    public PedidoDTO toDTO(Pedido pedido) { return toDTO(pedido, null); }

    /** Lançamento pela equipe (balcão/mesa) também baixa o estoque. */
    public void baixarEstoque(Pedido pedido) { estoque.baixar(pedido); }

    /** Código entregue na criação ou recuperação mediante a chave secreta da confirmação. */
    public PedidoDTO toDTO(Pedido pedido, String codigoAcesso) {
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
                pedido.getEmpresa() != null ? pedido.getEmpresa().getId() : null,
                codigoAcesso,
                pedido.getEmpresa() != null ? pedido.getEmpresa().getSlug() : null,
                pedido.getEmpresa() != null ? pedido.getEmpresa().getNomeFantasia() : null,
                pedido.getEmpresa() != null ? pedido.getEmpresa().getLogoUrl() : null,
                null
        );
    }

    /** Para a página de acompanhamento: inclui quando cada etapa aconteceu. */
    public PedidoDTO toDTOAcompanhamento(Pedido pedido) {
        PedidoDTO d = toDTO(pedido);
        return new PedidoDTO(d.id(), d.data(), d.total(), d.subTotal(), d.tipoPagamento(), d.status(), d.statusPagamento(),
                d.motivoCancelamento(), d.origemCancelamento(), d.enderecoEntrega(), d.tipoEntrega(), d.pagamentoNaEntrega(),
                d.itens(), d.nomeCompleto(), d.cpf(), d.telefone(), d.email(), d.servicoFrete(), d.valorFrete(), d.prazoFrete(),
                d.numeroMesa(), d.agendadoPara(), d.entregadorUsuarioId(), d.observacao(), d.empresaId(), d.codigoAcesso(),
                d.empresaSlug(), d.empresaNome(), d.empresaLogoUrl(), pedidoStatusService.etapas(pedido.getId()));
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
