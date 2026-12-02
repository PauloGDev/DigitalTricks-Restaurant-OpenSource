import { respostaJson } from './checkoutLocal.js';

const registro = slug => `geste_confirmacao_${slug}`;
export function lerConfirmacao(slug, storage = globalThis.localStorage) {
  const chave = storage.getItem(registro(slug));
  if (chave && !/^[0-9a-f]{64}$/.test(chave)) throw new Error('Não foi possível ler a confirmação pendente. Consulte seus pedidos antes de continuar.');
  return chave;
}
export async function obterConfirmacao(slug, storage = globalThis.localStorage, locks = globalThis.navigator?.locks) {
  const obter = () => {
    const existente = lerConfirmacao(slug, storage);
    if (existente) return existente;
    const bytes = globalThis.crypto.getRandomValues(new Uint8Array(32));
    const chave = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
    // Persistir antes do envio é necessário para recuperar após recarregar a página.
    try { storage.setItem(registro(slug), chave); }
    catch { throw new Error('Libere o armazenamento deste navegador para confirmar e acompanhar seu pedido.'); }
    return chave;
  };
  return locks ? locks.request(registro(slug), obter) : obter();
}
export function concluirConfirmacao(slug, chave, storage = globalThis.localStorage) {
  if (lerConfirmacao(slug, storage) === chave) storage.removeItem(registro(slug));
}
export async function recuperarConfirmacao(fetcher, base, slug, chave) {
  const res = await fetcher(`${base}/public/restaurantes/${slug}/confirmacao`, { headers: { 'X-Pedido-Requisicao': chave } });
  return res.status === 404 ? null : respostaJson(res);
}
export async function enviarConfirmacao(fetcher, base, slug, chave, headers, body) {
  const res = await fetcher(`${base}/restaurantes/${slug}/pedidos`, {
    method: 'POST', headers: { ...headers, 'X-Pedido-Requisicao': chave }, body,
  });
  if (res.status === 409) {
    const anterior = await recuperarConfirmacao(fetcher, base, slug, chave);
    if (anterior) return anterior;
  }
  return respostaJson(res);
}
