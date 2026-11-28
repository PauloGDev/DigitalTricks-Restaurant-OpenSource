import { API_BASE_URL } from "../config/apiConfig.js";
let refreshing;
export function refreshSession() {
  if (!refreshing) refreshing = window.fetch(`${API_BASE_URL}/auth/refresh`, { method: "POST", credentials: "include" })
    .then(async response => { if (!response.ok) throw new Error("Sessão expirada"); const { token } = await response.json(); localStorage.setItem("token", token); window.dispatchEvent(new Event("auth-token")); return token; })
    .finally(() => { refreshing = null; });
  return refreshing;
}
export async function apiFetch(input, init = {}) {
  const url = typeof input === "string" ? input : input.url;
  if (!url.startsWith(API_BASE_URL + "/")) return window.fetch(input, init);
  const options = { ...init, credentials: "include" };
  const response = await window.fetch(input, options);
  if (response.status !== 401 || /\/auth\/(login|register|refresh|logout|forgot-password|reset-password)/.test(url)) return response;
  try {
    const token = await refreshSession(); const headers = new Headers(options.headers); headers.set("Authorization", `Bearer ${token}`);
    return window.fetch(input, { ...options, headers });
  } catch { return response; }
}
