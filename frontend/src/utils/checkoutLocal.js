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
export function validarCheckout({ cliente, endereco, tipoEntrega, tipoPagamento, cpf, itens }) {
  if (!itens?.length) return 'Adicione itens ao carrinho.';
  if (!cliente.nome?.trim()) return 'Informe seu nome.';
  if (!/^\d{10,13}$/.test(String(cliente.telefone || '').replace(/\D/g, ''))) return 'Informe um telefone com DDD.';
  if (tipoEntrega === 'DELIVERY' && ['cep','logradouro','numero','bairro','cidade','uf'].some(k => !String(endereco?.[k] || '').trim())) return 'Complete o endereço de entrega.';
  if (tipoEntrega === 'DELIVERY' && !/^\d{8}$/.test(endereco.cep.replace(/\D/g, ''))) return 'Informe um CEP com 8 dígitos.';
  if (tipoPagamento !== 'PAY_ON_DELIVERY' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cliente.email || '')) return 'Informe um e-mail válido para pagar online.';
  if (tipoPagamento === 'PIX' && String(cpf || '').replace(/\D/g, '').length !== 11) return 'Informe seu CPF para pagar com PIX.';
  return null;
}

export async function respostaJson(res) {
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.message || data?.mensagem || data?.erro || 'Não foi possível concluir. Confira os dados e tente novamente.');
  return data;
}
