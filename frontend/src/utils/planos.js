// Planos da Geste (PLANOS.md). O servidor é quem decide o que está liberado; aqui ficam os nomes,
// preços e a regra para mostrar cadeados sem esperar uma recusa.

export const PLANOS = [
  { id: "ESSENCIAL", nome: "Essencial", mensal: 79.9, anual: 799, promessa: "Organize seus pedidos e venda pelo seu próprio cardápio.",
    destaques: ["Cardápio, link e QR Code geral", "Delivery, retirada, balcão e agendados", "Pix, cartão online e pagamento na entrega", "Painel de pedidos, cozinha e entregadores", "Cupons, estoque básico e notificações", "Analytics básico e exportação de pedidos"] },
  { id: "GESTAO", nome: "Gestão", mensal: 199.9, anual: 1999, recomendado: true, promessa: "Integre pedidos, salão, WhatsApp, estoque e custos em uma operação.",
    destaques: ["Mesas, comandas e QR Code por mesa", "Divisão de conta e transferência entre mesas", "WhatsApp: bot com botões e central de atendimento", "Insumos, fichas técnicas, custos e margens", "Analytics de vendas, cardápio e operação", "Exportação em CSV, Excel e PDF"] },
  { id: "CRESCIMENTO", nome: "Crescimento", mensal: 299.9, anual: 2999, promessa: "Use fidelidade e dados para melhorar a recorrência e as decisões.",
    destaques: ["Fidelidade com pontos, níveis e recompensas", "Analytics de clientes e marketing", "Previsões e sugestões de compra e produção", "Alertas gerenciais e dias fora do padrão", "Visões salvas e relatórios agendados", "Comparação entre unidades"] },
];

export const ORDEM = { ESSENCIAL: 0, GESTAO: 1, CRESCIMENTO: 2 };

/** Recurso → plano mínimo (igual ao servidor). */
export const RECURSOS = {
  MESAS: { minimo: "GESTAO", nome: "Mesas, comandas e QR Code por mesa" },
  WHATSAPP: { minimo: "GESTAO", nome: "WhatsApp integrado" },
  TEMAS: { minimo: "GESTAO", nome: "Temas, cores e layouts" },
  RASTREIO_ENTREGADOR: { minimo: "GESTAO", nome: "Localização do entregador em tempo real" },
  INSUMOS_CUSTOS: { minimo: "GESTAO", nome: "Insumos, fichas técnicas, custos e margens" },
  ANALYTICS_GESTAO: { minimo: "GESTAO", nome: "Analytics de vendas, cardápio e operação" },
  EXPORTACAO_COMPLETA: { minimo: "GESTAO", nome: "Exportação das análises em CSV, Excel e PDF" },
  FIDELIDADE: { minimo: "CRESCIMENTO", nome: "Fidelidade com pontos, níveis e recompensas" },
  ANALYTICS_AVANCADO: { minimo: "CRESCIMENTO", nome: "Analytics avançado de clientes e marketing" },
  PREVISOES: { minimo: "CRESCIMENTO", nome: "Previsões e sugestões de compra" },
  ALERTAS_GERENCIAIS: { minimo: "CRESCIMENTO", nome: "Alertas gerenciais por contexto" },
  VISOES_SALVAS: { minimo: "CRESCIMENTO", nome: "Visões salvas do Analytics" },
  RELATORIOS_AGENDADOS: { minimo: "CRESCIMENTO", nome: "Relatórios agendados" },
  COMPARACAO_UNIDADES: { minimo: "CRESCIMENTO", nome: "Comparação entre unidades" },
};

/** Seções do painel que dependem do plano. */
export const RECURSO_DA_SECAO = { insumos: "INSUMOS_CUSTOS", mesas: "MESAS", atendimento: "WHATSAPP", fidelidade: "FIDELIDADE" };

export const nomePlano = id => PLANOS.find(p => p.id === id)?.nome || "Essencial";
export const brl = v => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** Sem resposta do servidor ainda, não bloqueia nada (evita piscar cadeado); o servidor recusa se for o caso. */
export function permite(plano, recurso) {
  if (!plano?.recursos) return true;
  return plano.recursos[recurso] !== false;
}

export function equivalenteMensal(p) { return Math.round(p.anual / 12 * 100) / 100; }
export function economiaAnual(p) { return Math.round((p.mensal * 12 - p.anual) * 100) / 100; }

/** Mudança para um plano menor é downgrade: na renovação, sem apagar dados. */
export function tipoDeMudanca(atual, novo) {
  if (atual === novo) return "igual";
  return ORDEM[novo] > ORDEM[atual] ? "upgrade" : "downgrade";
}

/** Recursos que deixam de funcionar ao ir de um plano para outro menor. */
export function recursosPerdidos(atual, novo) {
  return Object.entries(RECURSOS).filter(([, r]) => ORDEM[r.minimo] <= ORDEM[atual] && ORDEM[r.minimo] > ORDEM[novo]).map(([, r]) => r.nome);
}

/** Erro do servidor por falta de plano ({details: {codigo: "PLANO"}}). */
export function erroDePlano(corpo) {
  return corpo?.details?.codigo === "PLANO" ? { recurso: corpo.details.recurso, planoNecessario: corpo.details.planoNecessario, mensagem: corpo.message } : null;
}

/** Abre Meu restaurante > Plano e assinatura. */
export function abrirPlanos() {
  try { sessionStorage.setItem("geste_perfil_aba", "plano"); } catch { /* sem sessionStorage */ }
  window.dispatchEvent(new CustomEvent("geste-perfil-aba", { detail: "plano" }));
  window.location.hash = "restaurante";
}
