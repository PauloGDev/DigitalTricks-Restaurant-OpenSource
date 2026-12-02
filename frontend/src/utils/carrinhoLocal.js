export function montarCarrinhoLocal(itens) {
  const normalizados = itens.map(i => ({ ...i, quantidade: Math.max(1, Math.min(100, Number(i.quantidade) || 1)),
    subtotal: (Number(i.precoUnitario) || 0) * Math.max(1, Math.min(100, Number(i.quantidade) || 1)) }));
  const subtotal = normalizados.reduce((s, i) => s + i.subtotal, 0);
  return { itens: normalizados, subtotal, total: subtotal, descontoCupom: 0, cupom: null, isLocal: true };
}
export function alterarItemLocal(itens, id, delta) {
  return itens.map(i => i.id === id ? { ...i, quantidade: Math.min(100, Math.max(1, Number(i.quantidade) + delta)) } : i);
}

const memoria = new Map();
export const chaveCarrinho = slug => `geste_carrinho_${slug}`;
export function lerCarrinho(slug, storage = globalThis.localStorage) {
  if (!slug) return [];
  try {
    let raw = storage.getItem(chaveCarrinho(slug));
    if (raw === null) {
      raw = storage.getItem('carrinho_last_rest') === slug ? storage.getItem('carrinho_local') : storage.getItem(`carrinho_rest_${slug}`);
      const legado = JSON.parse(raw || '[]');
      if (Array.isArray(legado)) { gravarCarrinho(slug, legado, storage); return legado; }
    }
    const itens = JSON.parse(raw || '[]'); return Array.isArray(itens) ? itens : [];
  } catch { return memoria.get(slug) || []; }
}
export function gravarCarrinho(slug, itens, storage = globalThis.localStorage) {
  memoria.set(slug, itens);
  try { storage.setItem(chaveCarrinho(slug), JSON.stringify(itens)); return true; } catch { return false; }
}
export async function atualizarCarrinho(slug, alterar) {
  const operacao = () => { const itens = alterar(lerCarrinho(slug)); gravarCarrinho(slug, itens); return itens; };
  return globalThis.navigator?.locks ? navigator.locks.request(chaveCarrinho(slug), operacao) : operacao();
}

/** Cupom resgatado na fidelidade, guardado para preencher o checkout daquela loja. */
export const chaveCupomPendente = slug => `fidelidade_cupom_${slug}`;
export function lerCupomPendente(slug, storage = globalThis.localStorage) {
  try { return JSON.parse(storage.getItem(chaveCupomPendente(slug)))?.codigo || ''; } catch { return ''; }
}
export function limparCupomPendente(slug, storage = globalThis.localStorage) {
  try { storage.removeItem(chaveCupomPendente(slug)); } catch { /* sem armazenamento */ }
}
