package com.ecommerce.digitaltricks.plano;

/** Recursos que dependem do plano da unidade. O que não está aqui vale para todos os planos. */
public enum Recurso {
    MESAS(Plano.GESTAO, "Mesas, comandas e QR Code por mesa"),
    WHATSAPP(Plano.GESTAO, "WhatsApp integrado"),
    TEMAS(Plano.GESTAO, "Temas, cores e layouts"),
    RASTREIO_ENTREGADOR(Plano.GESTAO, "Localização do entregador em tempo real"),
    INSUMOS_CUSTOS(Plano.GESTAO, "Insumos, fichas técnicas, custos e margens"),
    ANALYTICS_GESTAO(Plano.GESTAO, "Analytics de vendas, cardápio e operação"),
    EXPORTACAO_COMPLETA(Plano.GESTAO, "Exportação das análises em CSV, Excel e PDF"),
    FIDELIDADE(Plano.CRESCIMENTO, "Fidelidade com pontos, níveis e recompensas"),
    ANALYTICS_AVANCADO(Plano.CRESCIMENTO, "Analytics avançado de clientes e marketing"),
    PREVISOES(Plano.CRESCIMENTO, "Previsões e sugestões de compra"),
    ALERTAS_GERENCIAIS(Plano.CRESCIMENTO, "Alertas gerenciais por contexto"),
    VISOES_SALVAS(Plano.CRESCIMENTO, "Visões salvas do Analytics"),
    RELATORIOS_AGENDADOS(Plano.CRESCIMENTO, "Relatórios agendados"),
    COMPARACAO_UNIDADES(Plano.CRESCIMENTO, "Comparação entre unidades");

    public final Plano minimo; public final String nome;
    Recurso(Plano minimo, String nome) { this.minimo = minimo; this.nome = nome; }
}
