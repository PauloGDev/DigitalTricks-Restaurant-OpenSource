// Central de notificações do painel: monta os avisos a partir dos eventos em tempo real (som e
// aviso na tela). O histórico fica no servidor, por usuário; aqui fica só uma cópia para abrir rápido.

export const LIMITE_HISTORICO = 100;
export const EVENTO_PREFERENCIAS = "geste-notificacoes-preferencias";

export const PREFERENCIAS_PADRAO = Object.freeze({
  som: true,          // tocar som nos avisos
  navegador: false,   // aviso do sistema quando a aba está em segundo plano
  pedidos: true,      // novos pedidos
  pagamentos: true,   // problemas de pagamento que pedem ação
  atendimento: true,  // cliente pede atendente ou escreve numa conversa com a equipe
  mesas: true,        // mesa chama o garçom ou pede a conta
  estoque: true,      // produto com controle de estoque chegou no mínimo ou esgotou
  analytics: true,    // relatório pronto e alertas gerenciais agendados
});

export const CATEGORIAS = [
  { chave: "pedidos", rotulo: "Pedidos", descricao: "Pedido novo e pedido parado no aceite, no preparo ou na entrega." },
  { chave: "pagamentos", rotulo: "Problemas de pagamento", descricao: "Estorno, pagamento duplicado ou pago depois de cancelado." },
  { chave: "mesas", rotulo: "Mesas", descricao: "Cliente chama o garçom ou pede a conta pelo celular." },
  { chave: "atendimento", rotulo: "Atendimento no WhatsApp", descricao: "Cliente pede atendente ou responde numa conversa com a equipe." },
  { chave: "estoque", rotulo: "Estoque baixo", descricao: "Produto com controle de estoque chegou no mínimo ou esgotou." },
  { chave: "analytics", rotulo: "Analytics", descricao: "Relatório pronto para baixar e alertas gerenciais que você agendou." },
];

const ALERTAS_PAGAMENTO = {
  PAGAMENTO_ESTORNADO: id => `Pagamento do pedido #${id} estornado. Decida se o pedido segue ou deve ser cancelado.`,
  PAGAMENTO_DUPLICADO: id => `O pedido #${id} recebeu dois pagamentos aprovados. Reembolse um deles no Mercado Pago.`,
  PAGAMENTO_EM_PEDIDO_CANCELADO: id => `O pedido #${id} estava cancelado e foi pago. Reembolse no Mercado Pago.`,
};

/** Usuário do painel logado neste navegador (cada pessoa tem o seu histórico e as suas preferências). */
export function usuarioAtualId() {
  try { return JSON.parse(localStorage.getItem("user") || "null")?.id ?? null; } catch { return null; }
}
const chaveHistorico = (empresaId, usuarioId) => `geste_notificacoes_${empresaId}_u${usuarioId}`;
const CHAVE_PREFERENCIAS_ANTIGA = "geste_notificacoes_preferencias";
const chavePreferencias = usuarioId => `${CHAVE_PREFERENCIAS_ANTIGA}_u${usuarioId}`;

function lerJson(chave) {
  try { return JSON.parse(localStorage.getItem(chave) || "null"); } catch { return null; }
}

/** Aviso do canal de pedidos, ou null quando o evento só sincroniza as telas. */
export function avisoDePedido(evento, agora = new Date()) {
  if (!evento?.pedidoId) return null;
  const id = evento.notificationId || `${evento.pedidoId}-${evento.tipo}-${evento.criadaEm || agora.toISOString()}`;
  const base = { id, pedidoId: evento.pedidoId, situacaoAviso: evento.tipo || "NOVO", secao: "pedidos", recebidaEm: agora.toISOString(), lida: false };
  const pagamento = ALERTAS_PAGAMENTO[evento.tipo];
  if (pagamento) return { ...base, categoria: "pagamentos", titulo: "Atenção ao pagamento", mensagem: pagamento(evento.pedidoId), fixo: true };
  if (evento.tipo === "ATRASO_ACEITE")
    return { ...base, categoria: "pedidos", titulo: `Pedido #${evento.pedidoId} esperando aceite`, mensagem: "O cliente está aguardando. Aceite ou recuse o pedido em Pedidos.", alerta: true };
  if (evento.tipo === "ATRASO_PREPARO")
    return { ...base, categoria: "pedidos", titulo: `Pedido #${evento.pedidoId} atrasado no preparo`, mensagem: "Passou do tempo de preparo definido. Confira com a cozinha.", alerta: true };
  if (evento.tipo === "ATRASO_ENTREGA")
    return { ...base, categoria: "pedidos", titulo: `Pedido #${evento.pedidoId} atrasado na entrega`, mensagem: "Saiu para entrega há mais tempo que o definido. Fale com o entregador.", alerta: true };
  if (evento.tipo && evento.tipo !== "NOVO") return null;
  return { ...base, categoria: "pedidos", titulo: `Novo pedido #${evento.pedidoId}`, mensagem: "Abra Pedidos para aceitar e começar o preparo." };
}

/** Aviso do canal de atendimento, ou null quando não é preciso chamar a equipe. */
export function avisoDeAtendimento(evento, agora = new Date()) {
  if (!evento?.conversaId) return null;
  const quem = evento.nome || evento.telefone || "Um cliente";
  const base = { secao: "atendimento", categoria: "atendimento", conversaId: evento.conversaId, recebidaEm: agora.toISOString(), lida: false };
  if (evento.tipo === "ATENDENTE_SOLICITADO")
    return { ...base, id: evento.avisoChave || `atd-${evento.conversaId}-${agora.getTime()}`, titulo: `${quem} pediu um atendente`, mensagem: "O bot parou de responder. Abra Atendimento para continuar a conversa." };
  if (evento.tipo === "MENSAGEM_CLIENTE" && (evento.estado === "EM_ATENDIMENTO" || evento.estado === "AGUARDANDO"))
    // Mensagens seguidas da mesma conversa viram um aviso só (o mais recente sobe para o topo).
    return { ...base, id: evento.avisoChave || `msg-${evento.conversaId}`, marca: evento.criadoEm || agora.toISOString(), acumular: true, titulo: `Nova mensagem de ${quem}`, mensagem: evento.previa || "Abra Atendimento para responder." };
  return null;
}

const FORMAS_MESA = { CARTAO: "cartão", DINHEIRO: "dinheiro", PIX: "PIX" };

/** Aviso do canal de mesas, ou null quando o evento só atualiza a tela de Mesas. */
export function avisoDeMesa(evento, agora = new Date()) {
  const mesa = evento?.numeroMesa;
  if (!mesa) return null;
  const base = { secao: "mesas", categoria: "mesas", numeroMesa: mesa, recebidaEm: agora.toISOString(), lida: false };
  if (evento.tipo === "MESA_GARCOM")
    return { ...base, id: evento.avisoChave || `mesa-${mesa}-garcom-${agora.getTime()}`, titulo: `Mesa ${mesa} chamou o garçom`, mensagem: "O cliente está esperando atendimento na mesa.", alerta: true };
  if (evento.tipo === "MESA_CONTA")
    return { ...base, id: evento.avisoChave || `mesa-${mesa}-conta-${agora.getTime()}`, titulo: `Mesa ${mesa} pediu a conta`, mensagem: `Vai pagar com ${FORMAS_MESA[evento.formaPagamento] || "a forma escolhida no celular"}${evento.dividirEm > 1 ? `, dividida em ${evento.dividirEm} pessoas` : ""}.`, alerta: true };
  return null;
}

/**
 * Junta um aviso novo ao histórico: mais recente primeiro, sem repetir e com limite. Aviso que
 * acumula (mensagens de uma conversa) substitui o anterior de mesma chave e volta para o topo.
 */
export function adicionarAoHistorico(lista, aviso, limite = LIMITE_HISTORICO) {
  if (!aviso) return lista;
  const existe = lista.some(n => n.id === aviso.id);
  if (existe && !aviso.acumular) return lista;
  return [aviso, ...lista.filter(n => n.id !== aviso.id)].slice(0, limite);
}

/** Aviso vindo do servidor no formato da lista do sino. */
export function avisoDoServidor(a) {
  return { ...a, id: String(a.id), lida: Boolean(a.lida), recebidaEm: a.recebidaEm || new Date().toISOString() };
}

/** Avisos das categorias que a pessoa deixou ligadas. */
export function avisosVisiveis(lista, preferencias) {
  return lista.filter(n => preferencias?.[n.categoria] !== false);
}

export function carregarHistorico(empresaId, usuarioId = usuarioAtualId()) {
  if (!empresaId || usuarioId == null) return [];
  const lista = lerJson(chaveHistorico(empresaId, usuarioId));
  return Array.isArray(lista) ? lista.slice(0, LIMITE_HISTORICO) : [];
}

/** Apaga o histórico antigo, que era um só por restaurante e misturava os usuários do navegador. */
export function limparHistoricoCompartilhado(empresaId) {
  try { localStorage.removeItem(`geste_notificacoes_${empresaId}`); } catch { /* sem armazenamento */ }
}

export function salvarHistorico(empresaId, lista, usuarioId = usuarioAtualId()) {
  if (!empresaId || usuarioId == null) return;
  try { localStorage.setItem(chaveHistorico(empresaId, usuarioId), JSON.stringify(lista.slice(0, LIMITE_HISTORICO))); } catch { /* armazenamento cheio ou bloqueado */ }
}

export function carregarPreferencias(usuarioId = usuarioAtualId()) {
  // Sem preferência própria, aproveita a antiga deste aparelho (não tem dado pessoal).
  const salvas = (usuarioId != null && lerJson(chavePreferencias(usuarioId))) || lerJson(CHAVE_PREFERENCIAS_ANTIGA);
  return { ...PREFERENCIAS_PADRAO, ...(salvas && typeof salvas === "object" ? salvas : {}) };
}

export function salvarPreferencias(preferencias, usuarioId = usuarioAtualId()) {
  const completas = { ...PREFERENCIAS_PADRAO, ...preferencias };
  try { localStorage.setItem(usuarioId != null ? chavePreferencias(usuarioId) : CHAVE_PREFERENCIAS_ANTIGA, JSON.stringify(completas)); } catch { /* sem armazenamento: vale só nesta sessão */ }
  window.dispatchEvent(new CustomEvent(EVENTO_PREFERENCIAS, { detail: completas }));
  return completas;
}

/** "agora", "há 5 min", "há 2 h" ou a data, para a lista de avisos. */
export function tempoRelativo(iso, agora = new Date()) {
  const data = new Date(iso);
  const minutos = Math.round((agora - data) / 60000);
  if (!Number.isFinite(minutos)) return "";
  if (minutos < 1) return "agora";
  if (minutos < 60) return `há ${minutos} min`;
  if (minutos < 24 * 60) return `há ${Math.round(minutos / 60)} h`;
  return data.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

/** Abre a aba Notificações do Perfil (o Perfil lê a aba pedida ao montar ou pelo evento). */
export function abrirPreferenciasDeNotificacao() {
  try { sessionStorage.setItem("geste_perfil_aba", "notificacoes"); } catch { /* sem sessionStorage */ }
  window.dispatchEvent(new CustomEvent("geste-perfil-aba", { detail: "notificacoes" }));
  window.location.hash = "perfil";
}
