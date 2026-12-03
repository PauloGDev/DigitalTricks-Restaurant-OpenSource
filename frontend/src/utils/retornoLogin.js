import { API_BASE_URL } from '../config/apiConfig.js';
import { apiFetch } from '../context/http.js';
import { lerLocal, respostaJson, salvarLocal } from './checkoutLocal.js';

export function destinoInterno(value) {
  return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') && !value.includes('\\') ? value : null;
}

/** Pedidos deste aparelho que ainda não foram apresentados à conta deste usuário. */
export function pendentesDeVinculo(pedidos, usuarioId) {
  if (usuarioId === undefined || usuarioId === null) return pedidos;
  return pedidos.filter(p => p?.codigo && !(p.vinculoTentado || []).map(String).includes(String(usuarioId)));
}

/** Marca os pedidos já apresentados, para não repetir a cada página aberta. */
export function marcarVinculoTentado(pedidos, ids, usuarioId) {
  const enviados = new Set(ids.map(String));
  return pedidos.map(p => enviados.has(String(p.id))
    ? { ...p, vinculoTentado: [...new Set([...(p.vinculoTentado || []).map(String), String(usuarioId)])] }
    : p);
}

/**
 * Leva ao histórico da conta os pedidos feitos sem login neste aparelho. A prova de que o pedido é
 * da pessoa é o código guardado aqui na hora da compra; o servidor ainda confere o telefone da conta.
 * Nunca vincula só pelo telefone ou e-mail digitado.
 */
export async function vincularPedidosLocais(token, usuarioId) {
  const todos = lerLocal('pedidos', []);
  const pedidos = pendentesDeVinculo(todos, usuarioId);
  let vinculados = 0;
  for (let i=0; i<pedidos.length; i+=100) {
    const lote = pedidos.slice(i,i+100);
    const res = await apiFetch(`${API_BASE_URL}/clientes/pedidos/vincular`, {method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},body:JSON.stringify(lote.map(({id,codigo})=>({id,codigo})))}).then(respostaJson);
    vinculados += res.vinculados;
    if (usuarioId !== undefined && usuarioId !== null) salvarLocal('pedidos', marcarVinculoTentado(lerLocal('pedidos', []), lote.map(p => p.id), usuarioId));
  }
  return vinculados;
}
