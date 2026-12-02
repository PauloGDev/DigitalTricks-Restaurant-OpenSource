export const STAGES = [
  { id: 'aceite', title: 'Em aceite', statuses: ['RECEBIDO', 'AGUARDANDO_PAGAMENTO'] },
  { id: 'preparo', title: 'Em preparo', statuses: ['EM_PREPARO'] },
  { id: 'prontos', title: 'Prontos', statuses: ['PRONTO', 'AGUARDANDO_RETIRADA'] },
  { id: 'rota', title: 'Em rota de entrega', statuses: ['SAIU_PARA_ENTREGA'] },
];
export const STATUS_LABELS = {
  RECEBIDO: 'Em aceite', AGUARDANDO_PAGAMENTO: 'Em aceite', EM_PREPARO: 'Em preparo',
  PRONTO: 'Pronto', AGUARDANDO_RETIRADA: 'Pronto para retirada', SAIU_PARA_ENTREGA: 'Em rota de entrega',
  ENTREGUE: 'Entregue', RETIRADO: 'Retirado', CANCELADO: 'Cancelado',
};
export const PAYMENT_LABELS = {
  PENDENTE: 'Pendente', PROCESSANDO: 'Em processamento', APROVADO: 'Aprovado', RECUSADO: 'Recusado',
  CANCELADO: 'Cancelado', ESTORNADO: 'Estornado', REEMBOLSADO: 'Reembolsado',
};
export function historyTitle(log) {
  if (log.statusAnterior && log.statusAnterior !== log.status) return `${STATUS_LABELS[log.statusAnterior] || log.statusAnterior} → ${STATUS_LABELS[log.status] || log.status}`;
  if (!log.statusAnterior) return `Pedido criado · ${STATUS_LABELS[log.status] || log.status}`;
  return `Registro na etapa ${STATUS_LABELS[log.status] || log.status}`;
}
export const FINAL_STATUSES = ['ENTREGUE', 'RETIRADO', 'CANCELADO'];
export function nextAction(order) {
  const transitions = order.proximosStatus || [];
  const next = transitions.find(status => status !== 'CANCELADO');
  if (!next) return null;
  const labels = { EM_PREPARO: 'Aceitar e preparar', PRONTO: 'Marcar pronto', SAIU_PARA_ENTREGA: 'Iniciar entrega',
    RETIRADO: order.numeroMesa ? 'Entregue na mesa' : 'Confirmar retirada', ENTREGUE: order.tipoEntrega === 'MESA' ? 'Concluir atendimento' : 'Confirmar entrega' };
  return { status: next, label: labels[next] || STATUS_LABELS[next] };
}
export function groupOrders(orders) {
  return STAGES.map(stage => ({ ...stage, orders: orders.filter(order => stage.statuses.includes(order.status)) }));
}
export function deliveryLabel(order) {
  if (order.tipoEntrega === 'MESA') return `Presencial${order.numeroMesa ? ` · Mesa ${order.numeroMesa}` : ''}`;
  // Pedido feito pelo QR Code da mesa: chega como retirada, com o número da mesa.
  if (order.tipoEntrega === 'RETIRADA') return order.numeroMesa ? `Mesa ${order.numeroMesa} · QR Code` : 'Retirada';
  return 'Delivery';
}
export const money = value => value == null ? '—' : new Intl.NumberFormat('pt-BR', {style:'currency',currency:'BRL'}).format(Number(value));
export const dateTime = value => value ? new Date(value).toLocaleString('pt-BR') : '—';

export function filterOrders(orders, search = '', modality = '') {
  const term = search.trim().toLocaleLowerCase('pt-BR');
  const digits = term.replace(/\D/g, '');
  return orders.filter(order => {
    const atTable = order.tipoEntrega === 'MESA' || Number(order.numeroMesa) > 0;
    if (modality === 'MESA' && !atTable) return false;
    if (modality && modality !== 'MESA' && (order.tipoEntrega !== modality || (modality === 'RETIRADA' && atTable))) return false;
    return !term || String(order.id) === term.replace(/^#/, '') ||
      (order.nomeCompleto || '').toLocaleLowerCase('pt-BR').includes(term) ||
      (digits.length >= 3 && (order.telefone || '').replace(/\D/g, '').includes(digits));
  });
}
