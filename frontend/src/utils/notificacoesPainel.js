// Central de notificações do painel: monta os avisos a partir dos eventos em tempo real,
// guarda o histórico por restaurante e as preferências deste aparelho.

export const LIMITE_HISTORICO = 100;
export const EVENTO_PREFERENCIAS = "geste-notificacoes-preferencias";

export const PREFERENCIAS_PADRAO = Object.freeze({
  som: true,          // tocar som nos avisos
  navegador: false,   // aviso do sistema quando a aba está em segundo plano
  pedidos: true,      // novos pedidos
  pagamentos: true,   // problemas de pagamento que pedem ação
  atendimento: true,  // cliente pede atendente ou escreve numa conversa com a equipe
});

export const CATEGORIAS = [
  { chave: "pedidos", rotulo: "Pedidos", descricao: "Pedido novo e pedido parado esperando aceite." },
  { chave: "pagamentos", rotulo: "Problemas de pagamento", descricao: "Estorno, pagamento duplicado ou pago depois de cancelado." },
  { chave: "atendimento", rotulo: "Atendimento no WhatsApp", descricao: "Cliente pede atendente ou responde numa conversa com a equipe." },
];

const ALERTAS_PAGAMENTO = {
  PAGAMENTO_ESTORNADO: id => `Pagamento do pedido #${id} estornado. Decida se o pedido segue ou deve ser cancelado.`,
  PAGAMENTO_DUPLICADO: id => `O pedido #${id} recebeu dois pagamentos aprovados. Reembolse um deles no Mercado Pago.`,
  PAGAMENTO_EM_PEDIDO_CANCELADO: id => `O pedido #${id} estava cancelado e foi pago. Reembolse no Mercado Pago.`,
};

const chaveHistorico = empresaId => `geste_notificacoes_${empresaId}`;
const CHAVE_PREFERENCIAS = "geste_notificacoes_preferencias";

function lerJson(chave) {
  try { return JSON.parse(localStorage.getItem(chave) || "null"); } catch { return null; }
}

/** Aviso do canal de pedidos, ou null quando o evento só sincroniza as telas. */
export function avisoDePedido(evento, agora = new Date()) {
  if (!evento?.pedidoId) return null;
  const id = evento.notificationId || `${evento.pedidoId}-${evento.tipo}-${evento.criadaEm || agora.toISOString()}`;
  const base = { id, pedidoId: evento.pedidoId, secao: "pedidos", recebidaEm: agora.toISOString(), lida: false };
  const pagamento = ALERTAS_PAGAMENTO[evento.tipo];
  if (pagamento) return { ...base, categoria: "pagamentos", titulo: "Atenção ao pagamento", mensagem: pagamento(evento.pedidoId), fixo: true };
  if (evento.tipo === "ATRASO_ACEITE")
    return { ...base, categoria: "pedidos", titulo: `Pedido #${evento.pedidoId} esperando aceite`, mensagem: "O cliente está aguardando. Aceite ou recuse o pedido em Pedidos.", alerta: true };
  if (evento.tipo && evento.tipo !== "NOVO") return null;
  return { ...base, categoria: "pedidos", titulo: `Novo pedido #${evento.pedidoId}`, mensagem: "Abra Pedidos para aceitar e começar o preparo." };
}

/** Aviso do canal de atendimento, ou null quando não é preciso chamar a equipe. */
export function avisoDeAtendimento(evento, agora = new Date()) {
  if (!evento?.conversaId) return null;
  const quem = evento.nome || evento.telefone || "Um cliente";
  const base = { secao: "atendimento", categoria: "atendimento", conversaId: evento.conversaId, recebidaEm: agora.toISOString(), lida: false };
  if (evento.tipo === "ATENDENTE_SOLICITADO")
    return { ...base, id: `atd-${evento.conversaId}-${agora.getTime()}`, titulo: `${quem} pediu um atendente`, mensagem: "O bot parou de responder. Abra Atendimento para continuar a conversa." };
  if (evento.tipo === "MENSAGEM_CLIENTE" && (evento.estado === "EM_ATENDIMENTO" || evento.estado === "AGUARDANDO"))
    return { ...base, id: `msg-${evento.conversaId}-${agora.getTime()}`, titulo: `Nova mensagem de ${quem}`, mensagem: evento.previa || "Abra Atendimento para responder." };
  return null;
}

/** Junta um aviso novo ao histórico: mais recente primeiro, sem repetir e com limite. */
export function adicionarAoHistorico(lista, aviso, limite = LIMITE_HISTORICO) {
  if (!aviso || lista.some(n => n.id === aviso.id)) return lista;
  return [aviso, ...lista].slice(0, limite);
}

export function carregarHistorico(empresaId) {
  const lista = lerJson(chaveHistorico(empresaId));
  return Array.isArray(lista) ? lista.slice(0, LIMITE_HISTORICO) : [];
}

export function salvarHistorico(empresaId, lista) {
  try { localStorage.setItem(chaveHistorico(empresaId), JSON.stringify(lista.slice(0, LIMITE_HISTORICO))); } catch { /* armazenamento cheio ou bloqueado */ }
}

export function carregarPreferencias() {
  const salvas = lerJson(CHAVE_PREFERENCIAS);
  return { ...PREFERENCIAS_PADRAO, ...(salvas && typeof salvas === "object" ? salvas : {}) };
}

export function salvarPreferencias(preferencias) {
  const completas = { ...PREFERENCIAS_PADRAO, ...preferencias };
  try { localStorage.setItem(CHAVE_PREFERENCIAS, JSON.stringify(completas)); } catch { /* sem armazenamento: vale só nesta sessão */ }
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
