export function normalizeApiUrl(value) {
  const base = (value || "http://localhost:8080").trim().replace(/\/+$/, "").replace(/(?:\/api)+$/, "");
  return `${base}/api`;
}
const env = import.meta.env || {};
export const API_BASE_URL = normalizeApiUrl(env.VITE_API_URL);
export const MP_PUBLIC_KEY = env.VITE_MERCADO_PAGO_PUBLIC_KEY || env.VITE_MP_PUBLIC_KEY || "";
