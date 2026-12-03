import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "../context/http.js";
import { API_BASE_URL } from "../config/apiConfig.js";

export const EVENTO_PLANO = "geste-plano";

/** Plano ativo da unidade. Atualiza quando o dono muda o plano (evento "geste-plano"). */
export default function usePlano(empresaId) {
  const [plano, setPlano] = useState(null);
  const carregar = useCallback(() => {
    if (!empresaId) return Promise.resolve(null);
    return apiFetch(`${API_BASE_URL}/empresas/${empresaId}/plano`, { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } })
      .then(res => (res.ok ? res.json() : null))
      .then(p => { if (p) setPlano(p); return p; })
      .catch(() => null);
  }, [empresaId]);
  useEffect(() => {
    setPlano(null);
    carregar();
    const aoMudar = event => { if (event.detail) setPlano(event.detail); else carregar(); };
    window.addEventListener(EVENTO_PLANO, aoMudar);
    return () => window.removeEventListener(EVENTO_PLANO, aoMudar);
  }, [carregar]);
  return plano;
}
