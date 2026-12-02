const keys = { cliente: 'geste_checkout_cliente', enderecos: 'geste_enderecos_locais', pedidos: 'geste_pedidos_locais' };
const memory = new Map();
const somenteMemoria = new Set();

export function lerLocal(tipo, fallback, storage = globalThis.localStorage) {
  try {
    const value = JSON.parse(storage.getItem(keys[tipo])) ?? (somenteMemoria.has(tipo) ? memory.get(tipo) : fallback);
    return Array.isArray(fallback) && !Array.isArray(value) ? fallback : value;
  }
  catch { return memory.get(tipo) ?? fallback; }
}
export function salvarLocal(tipo, value, storage = globalThis.localStorage) {
  memory.set(tipo, value);
  let ok = true;
  try { storage.setItem(keys[tipo], JSON.stringify(value)); somenteMemoria.delete(tipo); } catch { ok = false; somenteMemoria.add(tipo); }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('geste-local'));
  return ok;
}
export function salvarPedidoLocal(pedido, restaurante, storage = globalThis.localStorage) {
  const anteriores = lerLocal('pedidos', [], storage);
  const anterior = anteriores.find(p => String(p.id) === String(pedido.id));
  const registro = { id: pedido.id, codigo: pedido.codigoAcesso || anterior?.codigo, restaurante, data: pedido.data || new Date().toISOString() };
  if (!registro.codigo) throw new Error('O pedido foi criado, mas o código de acompanhamento não foi recebido. Anote o número do pedido.');
  return salvarLocal('pedidos', [registro, ...anteriores.filter(p => String(p.id) !== String(pedido.id))], storage);
}
export function acessoPedido(id) {
  return lerLocal('pedidos', []).find(p => String(p.id) === String(id));
}
export function cabecalhosPedido(id, codigo, token) {
  const acesso = codigo || acessoPedido(id)?.codigo;
  return acesso ? { 'X-Pedido-Codigo': acesso } : token ? { Authorization: `Bearer ${token}` } : {};
}
export function enderecoPayload(endereco = {}) {
  return Object.fromEntries(['cep', 'logradouro', 'numero', 'complemento', 'bairro', 'cidade', 'uf'].map(k => [k, String(endereco[k] || '').trim()]));
}
export function itensPayload(itens = []) {
  return itens.map(i => ({ produtoId: Number(i.produtoId), variacaoId: i.variacaoId ?? null,
    quantidade: Number(i.quantidade), observacao: i.observacao || null,
    opcionais: (i.opcionais || []).map(g => ({ grupoId: g.grupoId ?? g.id, tipoGrupo: g.tipoGrupo ?? null,
      itens: (g.itens || []).map(o => ({ itemId: o.itemId ?? o.id ?? o.opcionalItemId, quantidade: Number(o.quantidade) || 1 })) })) }));
}
/** Etapas do checkout: 0 = itens e dados, 1 = entrega e endereço, 2 = pagamento. */
export const ETAPAS_CHECKOUT = ['itens', 'entrega', 'pagamento'];

/** Forma de pagamento escolhida no checkout → tipo do pedido e método na entrega. Nada vem pré-selecionado. */
export const FORMAS_PAGAMENTO = {
  PIX: { tipoPagamento: 'PIX', metodo: null, online: true },
  CARTAO_ONLINE: { tipoPagamento: 'CREDIT_CARD', metodo: null, online: true },
  DINHEIRO: { tipoPagamento: 'PAY_ON_DELIVERY', metodo: 'CASH', online: false },
  CREDITO_ENTREGA: { tipoPagamento: 'PAY_ON_DELIVERY', metodo: 'CREDIT_CARD', online: false },
  DEBITO_ENTREGA: { tipoPagamento: 'PAY_ON_DELIVERY', metodo: 'DEBIT_CARD', online: false },
};
/** Campo da loja que liga cada forma de pagar na entrega (configurado no painel). */
const CONFIG_ENTREGA = { DINHEIRO: 'aceitaDinheiro', CREDITO_ENTREGA: 'aceitaCreditoEntrega', DEBITO_ENTREGA: 'aceitaDebitoEntrega' };
/** Formas que a loja aceita: as online só com pagamento online ativo; as na entrega conforme o painel. */
export function formasDisponiveis(pagamentoOnline, empresa = {}) {
  return Object.keys(FORMAS_PAGAMENTO).filter(f => FORMAS_PAGAMENTO[f].online ? pagamentoOnline : empresa?.[CONFIG_ENTREGA[f]] !== false);
}

export function validarEtapa(etapa, { cliente = {}, endereco, tipoEntrega, tipoPagamento, metodo, trocoDecidido, cpf, itens }) {
  if (etapa === 0) {
    if (!itens?.length) return 'Adicione itens ao carrinho.';
    if (!cliente.nome?.trim()) return 'Informe seu nome.';
    if (!/^\d{10,13}$/.test(String(cliente.telefone || '').replace(/\D/g, ''))) return 'Informe um telefone com DDD.';
  }
  if (etapa === 1 && tipoEntrega === 'DELIVERY') {
    if (['cep','logradouro','numero','bairro','cidade','uf'].some(k => !String(endereco?.[k] || '').trim())) return 'Complete o endereço de entrega.';
    if (!/^\d{8}$/.test(String(endereco.cep).replace(/\D/g, ''))) return 'Informe um CEP com 8 dígitos.';
  }
  if (etapa === 2) {
    if (!tipoPagamento || (tipoPagamento === 'PAY_ON_DELIVERY' && !metodo)) return 'Escolha a forma de pagamento.';
    if (tipoPagamento === 'PAY_ON_DELIVERY' && metodo === 'CASH' && trocoDecidido === false) return 'Informe se vai precisar de troco.';
    if (tipoPagamento !== 'PAY_ON_DELIVERY' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cliente.email || '')) return 'Informe um e-mail válido para pagar online.';
    if (tipoPagamento === 'PIX' && String(cpf || '').replace(/\D/g, '').length !== 11) return 'Informe seu CPF para pagar com PIX.';
  }
  return null;
}

/** Primeira etapa com problema, ou null se tudo estiver certo. */
export function etapaComErro(dados) {
  for (let etapa = 0; etapa < ETAPAS_CHECKOUT.length; etapa++) {
    const erro = validarEtapa(etapa, dados);
    if (erro) return { etapa, erro };
  }
  return null;
}

export function validarCheckout(dados) {
  return etapaComErro(dados)?.erro ?? null;
}

/** Cliente final logado. O token do cliente traz type=CLIENTE (o papel no token é ROLE_USER). */
export function ehCliente(user) {
  return user?.tipo === 'CLIENTE' || !!user?.roles?.includes('ROLE_CLIENTE');
}

/** Convite para criar conta depois do pedido: só os dados de identificação, nunca endereço ou pagamento. */
export function convitePosPedido(cliente = {}, logado = false) {
  const telefone = String(cliente.telefone || '').replace(/\D/g, '');
  if (logado || !/^\d{10,13}$/.test(telefone) || !cliente.nome?.trim()) return null;
  return { nome: cliente.nome.trim(), telefone, email: String(cliente.email || '').trim() };
}

export async function respostaJson(res) {
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.message || data?.mensagem || data?.erro || 'Não foi possível concluir. Confira os dados e tente novamente.');
  return data;
}
