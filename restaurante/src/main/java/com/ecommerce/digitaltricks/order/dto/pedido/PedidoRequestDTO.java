package com.ecommerce.digitaltricks.order.dto.pedido;

import com.ecommerce.digitaltricks.order.enums.TipoEntrega;
import com.ecommerce.digitaltricks.order.enums.TipoPagamento;

import java.util.List;

public record PedidoRequestDTO(
        TipoEntrega tipoEntrega,          // DELIVERY | RETIRADA
        FreteDTO frete,                   // ignorado: o servidor recalcula
        List<ItemPedidoRequestDTO> itens,
        TipoPagamento tipoPagamento,      // PIX | CREDIT_CARD | PAY_ON_DELIVERY
        PagamentoNaEntregaDTO pagamentoNaEntrega, // obrigatório se PAY_ON_DELIVERY
        Long empresaId,
        String cpf,                       // obrigatório para PIX
        Integer numeroMesa,
        java.time.Instant agendadoPara,
        @jakarta.validation.constraints.Size(max=500) String observacao,
        /** Quem pede, quando não há login (nome e telefone; e-mail exigido só para PIX/cartão). */
        ClientePedidoDTO cliente,
        /** Endereço de entrega digitado no pedido (DELIVERY). Fica só no pedido: não há agenda no servidor. */
        EnderecoPedidoDTO endereco,
        /** Cupom informado no checkout sem login (com login, vale também o cupom aplicado no carrinho). */
        String cupomCodigo
) {
    public record ClientePedidoDTO(String nome, String telefone, String email) {}

    public record EnderecoPedidoDTO(String cep, String logradouro, String numero, String complemento,
                                    String bairro, String cidade, String uf) {}
}
