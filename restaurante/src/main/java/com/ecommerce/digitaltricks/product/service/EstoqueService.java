package com.ecommerce.digitaltricks.product.service;

import com.ecommerce.digitaltricks.notificacao.service.AvisoPainelService;
import com.ecommerce.digitaltricks.order.model.ItemPedido;
import com.ecommerce.digitaltricks.order.model.Pedido;
import com.ecommerce.digitaltricks.product.model.Produto;
import com.ecommerce.digitaltricks.product.model.Variacao;
import com.ecommerce.digitaltricks.product.repository.ProdutoRepository;
import com.ecommerce.digitaltricks.product.repository.VariacaoRepository;
import jakarta.persistence.EntityManager;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Baixa de estoque dos produtos com "controlar estoque" ligado. Produtos sem controle continuam
 * como antes (o número de estoque é só informativo). Produto com variações usa o estoque da variação.
 * A baixa é atômica no banco: dois pedidos ao mesmo tempo não vendem a mesma última unidade.
 */
@Service
public class EstoqueService {

    private final ProdutoRepository produtos;
    private final VariacaoRepository variacoes;
    private final EntityManager em;
    private final AvisoPainelService avisos;
    private final com.ecommerce.digitaltricks.estoque.InsumosService insumos;

    public EstoqueService(ProdutoRepository produtos, VariacaoRepository variacoes, EntityManager em, AvisoPainelService avisos, com.ecommerce.digitaltricks.estoque.InsumosService insumos) {
        this.insumos = insumos;
        this.produtos = produtos;
        this.variacoes = variacoes;
        this.em = em;
        this.avisos = avisos;
    }

    /** Quanto há para vender; null quando o produto não controla estoque (sem limite). */
    public static Integer disponivel(Produto produto, Variacao variacao) {
        if (produto == null || produto.isEstoqueAvancado() || !produto.isControlarEstoque()) return null;
        return variacao != null ? variacao.getEstoque() : produto.getEstoque();
    }

    /** Confere antes de montar o pedido (também na prévia do checkout), com uma mensagem clara para o cliente. */
    public static void conferir(Produto produto, Variacao variacao, int quantidade) {
        Integer disponivel = disponivel(produto, variacao);
        if (disponivel == null || disponivel >= quantidade) return;
        String nome = nome(produto, variacao);
        throw new IllegalArgumentException(disponivel <= 0
                ? nome + " esgotou."
                : "Só " + (disponivel == 1 ? "resta 1 unidade" : "restam " + disponivel + " unidades") + " de " + nome + ".");
    }

    /** Baixa o estoque dos itens do pedido (antes de gravar o pedido). Falta de estoque desfaz tudo. */
    @Transactional
    public void baixar(Pedido pedido) {
        if (pedido == null || pedido.getItens() == null) return;
        insumos.baixar(pedido);
        Map<String, Alvo> porAlvo = agrupar(pedido.getItens(), false);
        for (Alvo alvo : porAlvo.values()) {
            int alterados = alvo.variacao != null
                    ? variacoes.baixarEstoque(alvo.variacao.getId(), alvo.quantidade)
                    : produtos.baixarEstoque(alvo.produto.getId(), alvo.quantidade);
            Integer depois = alvo.variacao != null ? variacoes.estoqueDe(alvo.variacao.getId()) : produtos.estoqueDe(alvo.produto.getId());
            if (alterados == 0) {
                // Outro pedido levou antes: a mensagem usa o número atual do banco.
                if (alvo.variacao != null) alvo.variacao.setEstoque(depois); else alvo.produto.setEstoque(depois);
                conferir(alvo.produto, alvo.variacao, alvo.quantidade);
                throw new IllegalArgumentException("Estoque insuficiente para " + nome(alvo.produto, alvo.variacao) + ".");
            }
            atualizarNaMemoria(alvo.produto);
            alvo.itens.forEach(i -> i.setEstoqueBaixado(true));
            if (depois != null) avisarSePreciso(pedido.getEmpresa() == null ? null : pedido.getEmpresa().getId(),
                    alvo.produto, alvo.variacao, depois + alvo.quantidade, depois);
        }
    }

    /** Devolve ao estoque o que este pedido baixou (pedido cancelado). Só uma vez por item. */
    @Transactional
    public void devolver(Pedido pedido) { devolver(pedido, true); }

    public void devolver(Pedido pedido, boolean antesDoPreparo) {
        if (pedido == null || pedido.getItens() == null) return;
        insumos.devolver(pedido, antesDoPreparo);
        for (Alvo alvo : agrupar(pedido.getItens(), true).values()) {
            if (alvo.variacao != null) variacoes.devolverEstoque(alvo.variacao.getId(), alvo.quantidade);
            else produtos.devolverEstoque(alvo.produto.getId(), alvo.quantidade);
            atualizarNaMemoria(alvo.produto);
            alvo.itens.forEach(i -> i.setEstoqueBaixado(false));
        }
    }

    private void avisarSePreciso(Long empresaId, Produto produto, Variacao variacao, int antes, int depois) {
        Integer minimo = produto.getEstoqueMinimo();
        boolean esgotou = depois <= 0 && antes > 0;
        boolean baixo = !esgotou && minimo != null && depois <= minimo && antes > minimo;
        if (!esgotou && !baixo) return;
        String nome = nome(produto, variacao);
        String titulo = esgotou ? nome + " esgotou" : "Estoque baixo: " + nome;
        String mensagem = esgotou
                ? "Acabou o estoque. Os clientes não conseguem pedir até você repor."
                : (depois == 1 ? "Resta 1 unidade." : "Restam " + depois + " unidades.") + " Reponha para não esgotar.";
        String chave = "estoque-" + produto.getId() + (variacao == null ? "" : "-" + variacao.getId()) + "-" + System.currentTimeMillis();
        avisos.registrar(empresaId, new AvisoPainelService.Aviso(chave, "estoque", limitar(titulo, 160), mensagem,
                "produtos", esgotou, false, null, null, null, false));
    }

    /** A baixa é feita direto no banco; a cópia carregada nesta transação é relida para não regravar o número antigo. */
    private void atualizarNaMemoria(Produto produto) {
        if (produto != null && em.contains(produto)) em.refresh(produto);
    }

    private static Map<String, Alvo> agrupar(List<ItemPedido> itens, boolean soBaixados) {
        Map<String, Alvo> porAlvo = new LinkedHashMap<>();
        for (ItemPedido item : itens) {
            Produto produto = item.getProduto();
            if (produto == null) continue;
            if (soBaixados) {
                if (!item.isEstoqueBaixado()) continue;
            } else if (item.isEstoqueBaixado() || item.getCustoIngredientes() != null || disponivel(produto, item.getVariacao()) == null) continue;
            Variacao variacao = item.getVariacao();
            String chave = variacao != null ? "v" + variacao.getId() : "p" + produto.getId();
            Alvo alvo = porAlvo.computeIfAbsent(chave, k -> new Alvo(produto, variacao));
            alvo.quantidade += item.getQuantidade();
            alvo.itens.add(item);
        }
        return porAlvo;
    }

    private static String nome(Produto produto, Variacao variacao) {
        return variacao == null ? produto.getNome() : produto.getNome() + " - " + variacao.getNome();
    }

    private static String limitar(String texto, int max) {
        return texto.length() <= max ? texto : texto.substring(0, max - 1) + "…";
    }

    private static final class Alvo {
        final Produto produto;
        final Variacao variacao;
        int quantidade;
        final List<ItemPedido> itens = new java.util.ArrayList<>();
        Alvo(Produto produto, Variacao variacao) { this.produto = produto; this.variacao = variacao; }
    }
}
