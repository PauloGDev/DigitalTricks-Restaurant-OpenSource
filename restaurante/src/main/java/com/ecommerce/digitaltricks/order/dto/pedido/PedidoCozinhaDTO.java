package com.ecommerce.digitaltricks.order.dto.pedido;

import com.ecommerce.digitaltricks.order.model.Pedido;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;

/** Lista explícita de campos: a cozinha não recebe dados pessoais ou financeiros. */
public record PedidoCozinhaDTO(Long id, LocalDateTime entradaEm, long esperaSegundos,
        Integer numeroMesa, String observacao, List<Item> itens) {
    public record Opcional(String nome, int quantidade, String grupo, boolean removido) {}
    public record Item(Long id, String nomeProduto, int quantidade, String observacao, List<Opcional> opcionais) {}

    public static PedidoCozinhaDTO from(Pedido pedido, LocalDateTime entrada, LocalDateTime agora) {
        return new PedidoCozinhaDTO(pedido.getId(), entrada,
            Math.max(0, Duration.between(entrada, agora).getSeconds()), pedido.getNumeroMesa(), pedido.getObservacao(),
            pedido.getItens().stream().filter(i -> i.isNecessitaPreparo()).map(i -> new Item(
                i.getId(), i.getNomeProduto(), i.getQuantidade(), i.getObservacao(),
                i.getOpcionais().stream().map(o -> new Opcional(o.getNome(), o.getQuantidade(), o.getGrupoNome(), o.isRemovido())).toList()
            )).toList());
    }
}
