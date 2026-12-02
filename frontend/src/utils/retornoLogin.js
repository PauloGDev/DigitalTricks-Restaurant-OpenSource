import { API_BASE_URL } from '../config/apiConfig.js';
import { apiFetch } from '../context/http.js';
import { lerLocal, respostaJson } from './checkoutLocal.js';

export function destinoInterno(value) {
  return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') && !value.includes('\\') ? value : null;
}
export async function vincularPedidosLocais(token) {
  const pedidos = lerLocal('pedidos', []);
  let vinculados = 0;
  for (let i=0; i<pedidos.length; i+=100) {
    const res = await apiFetch(`${API_BASE_URL}/clientes/pedidos/vincular`, {method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},body:JSON.stringify(pedidos.slice(i,i+100).map(({id,codigo})=>({id,codigo})))}).then(respostaJson);
    vinculados += res.vinculados;
  }
  return vinculados;
}
