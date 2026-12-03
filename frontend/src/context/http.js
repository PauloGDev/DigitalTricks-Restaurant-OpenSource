import { API_BASE_URL } from "../config/apiConfig.js";
let refreshing;
const CHAVE_SESSAO = 'geste_sessao_revisao';
const revisao = () => localStorage.getItem(CHAVE_SESSAO);
const sessaoAlterada = () => Object.assign(new Error('Sessão alterada'), { code: 'SESSION_CHANGED' });

// Invalida respostas em trânsito ao sair ou entrar em outra conta, inclusive em outra aba.
export function invalidateSession() {
  localStorage.setItem(CHAVE_SESSAO, `${Date.now()}-${Math.random()}`);
  refreshing = null;
}
export function refreshSession() {
  const inicio = revisao();
  if (!refreshing || refreshing.revisao !== inicio) {
    const tarefa = { revisao: inicio };
    tarefa.promise = window.fetch(`${API_BASE_URL}/auth/refresh`, { method: "POST", credentials: "include" })
      .then(async response => {
        if (!response.ok) throw new Error("Sessão expirada");
        const { token } = await response.json();
        if (inicio !== revisao()) throw sessaoAlterada();
        if (typeof token !== 'string' || !token) throw new Error('Resposta de sessão inválida');
        localStorage.setItem("token", token);
        window.dispatchEvent(new Event("auth-token"));
        return token;
      }).catch(error => { throw inicio !== revisao() ? sessaoAlterada() : error; })
      .finally(() => { if (refreshing === tarefa) refreshing = null; });
    refreshing = tarefa;
  }
  return refreshing.promise;
}
export async function apiFetch(input, init = {}) {
  const url = typeof input === "string" ? input : input.url;
  if (!url.startsWith(API_BASE_URL + "/")) return window.fetch(input, init);
  const options = { ...init, credentials: "include" };
  const inicio = revisao();
  const response = await window.fetch(input, options);
  if (inicio !== revisao() || response.status !== 401 || /\/auth\/(login|register|refresh|logout|forgot-password|reset-password)/.test(url)) return response;
  try {
    const token = await refreshSession();
    if (inicio !== revisao()) return response;
    const headers = new Headers(options.headers); headers.set("Authorization", `Bearer ${token}`);
    return window.fetch(input, { ...options, headers });
  } catch { return response; }
}
