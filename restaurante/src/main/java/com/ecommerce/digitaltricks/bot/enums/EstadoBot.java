package com.ecommerce.digitaltricks.bot.enums;

public enum EstadoBot {
    INICIO,
    MENU_PRINCIPAL,
    ESCOLHENDO_CATEGORIA,
    ESCOLHENDO_PRODUTO,
    CONFIRMANDO_PEDIDO,
    FINALIZANDO,
    AGUARDANDO_HUMANO,
    /** Um atendente assumiu a conversa pelo painel: o bot não responde. */
    EM_ATENDIMENTO
}
