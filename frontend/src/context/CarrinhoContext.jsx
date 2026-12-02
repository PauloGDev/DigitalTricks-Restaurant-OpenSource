import { montarCarrinhoLocal, alterarItemLocal, lerCarrinho, gravarCarrinho, atualizarCarrinho, chaveCarrinho } from "../utils/carrinhoLocal.js";
import { apiFetch as fetch } from "./http.js";
import { API_BASE_URL } from "../config/apiConfig.js";
import { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useLocation, matchPath } from "react-router-dom";

const CarrinhoContext = createContext();

const API_URL = API_BASE_URL;
const MESA_KEY = "carrinho_mesa";

const brNumber = (v) => {
  const n = typeof v === "string" ? Number(v.replace(",", ".")) : Number(v);
  return Number.isFinite(n) ? n : 0;
};

const getHeaders = () => {
  const t = localStorage.getItem("token");
  return t ? { "Content-Type": "application/json", Authorization: `Bearer ${t}` } : null;
};

const normalizarItem = (item) => {
  const b = item && typeof item === "object" ? item : {};
  return {
    ...b,
    quantidade: Math.max(1, parseInt(b.quantidade, 10) || 1),
    precoUnitario: brNumber(b.precoUnitario),
    subtotal: brNumber(b.subtotal),
    opcionais: Array.isArray(b.opcionais) ? b.opcionais : [],
    opcionaisDetalhados: Array.isArray(b.opcionaisDetalhados) ? b.opcionaisDetalhados : [],
    opcionaisResumo: Array.isArray(b.opcionaisResumo) ? b.opcionaisResumo : [],
  };
};

const normalizarCarrinho = (data) => {
  const b = data && typeof data === "object" ? data : {};
  const itens = Array.isArray(b.itens) ? b.itens.map(normalizarItem) : [];
  const subtotal = brNumber(b.subtotal);
  const totalCalc = Math.max(
    brNumber(b.total) > 0 ? brNumber(b.total) : itens.reduce((a, i) => a + brNumber(i.subtotal), 0),
    0
  );
  return { ...b, itens, subtotal, descontoCupom: brNumber(b.descontoCupom), total: totalCalc, cupom: b.cupom ?? null, motivoCupomInvalido: b.motivoCupomInvalido ?? null, codigoErroCupom: b.codigoErroCupom ?? null };
};

const carrinhoLocal = montarCarrinhoLocal;

const carrinhoVazio = () => ({ itens: [], subtotal: 0, descontoCupom: 0, total: 0, cupom: null, motivoCupomInvalido: null, codigoErroCupom: null });

const getSlug = (pathname) => {
  const m = matchPath("/restaurante/:slug/*", pathname) || matchPath("/restaurante/:slug", pathname);
  return m?.params?.slug || null;
};

export const CarrinhoProvider = ({ children }) => {
  const location = useLocation();
  const slug = useMemo(() => getSlug(location.pathname), [location.pathname]);
  const loja = slug || localStorage.getItem('carrinho_last_rest');
  const lojaAtual = useRef(loja); lojaAtual.current = loja;
  const lerLocal = useCallback(() => lerCarrinho(loja), [loja]);
  const gravarLocal = useCallback(itens => gravarCarrinho(loja, itens), [loja]);
  const limparLocal = useCallback(() => gravarCarrinho(loja, []), [loja]);


  const [carrinho, setCarrinho] = useState(() => {
    const itens = lerLocal();
    return itens.length > 0 ? carrinhoLocal(itens) : carrinhoVazio();
  });
  const [loading, setLoading] = useState(false);
  const [numeroMesa, setNumeroMesa] = useState(() => {
    try { return sessionStorage.getItem(`${MESA_KEY}_${loja}`) || ""; } catch { return ""; }
  });

  const setNumeroMesaPersisted = useCallback((value) => {
    setNumeroMesa(value);
    try { if (value) sessionStorage.setItem(`${MESA_KEY}_${loja}`, String(value)); else sessionStorage.removeItem(`${MESA_KEY}_${loja}`); } catch {}
  }, [loja]);

  /* Track login state */
  const [token, setToken] = useState(localStorage.getItem("token"));

  useEffect(() => {
    const interval = setInterval(() => {
      const t = localStorage.getItem("token");
      if (t !== token) setToken(t);
    }, 500);
    return () => clearInterval(interval);
  }, [token]);

  useEffect(() => {
    const t = localStorage.getItem("token");
    if (t !== token) setToken(t);
  }, [location.pathname, token]);

  const logado = useMemo(() => {
    try { const data = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); return data.exp * 1000 > Date.now() && (data.roles || []).includes('ROLE_CLIENTE'); } catch { return false; }
  }, [token]);

  useEffect(() => {
    if (!loja) return;
    setCarrinho(carrinhoLocal(lerCarrinho(loja)));
    localStorage.setItem('carrinho_last_rest', loja);
    setNumeroMesa(sessionStorage.getItem(`${MESA_KEY}_${loja}`) || '');
    syncDoneRef.current = false;
    const atualizar = event => {
      if (!logado && (event.key === chaveCarrinho(loja) || event.key === null)) setCarrinho(carrinhoLocal(lerCarrinho(loja)));
    };
    window.addEventListener('storage', atualizar);
    return () => window.removeEventListener('storage', atualizar);
  }, [loja, logado]);

  /* ── Montar item local ── */
  const montarItemLocal = (p) => ({
    id: Date.now().toString(36) + Math.random().toString(36).slice(2),
    produtoId: Number(p.produtoId ?? p.id),
    variacaoId: p.variacaoId != null ? Number(p.variacaoId) : null,
    quantidade: Math.max(1, Number(p.quantidade ?? 1)),
    observacao: p.observacao || null,
    opcionais: Array.isArray(p.opcionais) ? p.opcionais : [],
    nomeProduto: p.nomeProduto || p.produtoNombre || p.nome || null,
    variacaoNome: p.variacaoNome || p.variacao || null,
    precoUnitario: brNumber(p.precoUnitarioComExtras ?? p.precoUnitario ?? p.precoPromocional ?? p.precoMinimo ?? p.precoBase),
    opcionaisResumo: p.opcionaisResumo || [],
    imagemUrl: p.imagemUrl || p.produtoImagemUrl || null,
  });

  /* ── Flag para sync (só sync uma vez por sessão) ── */
  const syncDoneRef = useRef(false);
  const processingRef = useRef(false);

  /* ── Carregar carrinho ── */
  const carregarCarrinho = useCallback(async () => {
    if (processingRef.current === loja) return;
    processingRef.current = loja;

    const s = loja;

    // ─── Guest: apenas lê localStorage ───
    if (!logado) {
      const itens = lerLocal();
      setCarrinho(itens.length > 0 ? carrinhoLocal(itens) : carrinhoVazio());
      processingRef.current = false;
      return;
    }

    setLoading(true);

    // ─── Logado: sync + busca backend ───
    const locais = lerLocal();

    // Sync só na PRIMEIRA vez que loga (evita duplicação)
    if (s && locais.length > 0 && !syncDoneRef.current) {
      syncDoneRef.current = true; // TRAVA antes de async

      let allOk = true;
      for (let i = 0; i < locais.length; i++) {
        const item = locais[i];
        try {
          const res = await fetch(`${API_URL}/restaurantes/${s}/carrinho/adicionar`, {
            method: "POST",
            headers: getHeaders() || {},
            body: JSON.stringify({
              produtoId: Number(item.produtoId),
              variacaoId: item.variacaoId != null ? Number(item.variacaoId) : null,
              quantidade: Math.max(1, Number(item.quantidade) || 1),
              observacao: item.observacao || null,
              opcionais: Array.isArray(item.opcionais) ? item.opcionais : [],
            }),
          });
          if (!res.ok) { allOk = false; break; }
        } catch { allOk = false; break; }
      }

      if (allOk) {
        gravarCarrinho(s, []);
      }
    }

    // Busca backend
    if (s) {
      try {
        const res = await fetch(`${API_URL}/restaurantes/${s}/carrinho`, {
          headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        });
        if (res.ok) {
          const data = await res.json();
          if (lojaAtual.current !== s) return;
          if (data && data.itens) {
            setCarrinho(normalizarCarrinho(data));
            setLoading(false);
            processingRef.current = false;
            return;
          }
        }
      } catch (err) {
        console.warn("Backend indisponivel:", err.message);
      }
    }

    // Fallback
    if (lojaAtual.current !== s) return;
    const itens = lerLocal();
    setCarrinho(itens.length > 0 ? carrinhoLocal(itens) : carrinhoVazio());
    setLoading(false);
    processingRef.current = false;
  // eslint-disable-next-line
  }, [logado, loja, lerLocal]);

  /* ── SINGLE effect to trigger carregamento ── */
  useEffect(() => {
    carregarCarrinho();
  }, [carregarCarrinho]);

  /* ── Adicionar ── */
  async function adicionarAoCarrinho(payloadOrId, variacaoId, quantidade = 1) {
    const payload = typeof payloadOrId === "object" && payloadOrId !== null
      ? payloadOrId
      : { produtoId: payloadOrId, variacaoId, quantidade };

    const s = payload.slug || slug || localStorage.getItem("carrinho_last_rest");
    if (!s) throw new Error("Slug nao informado");
    if (s) localStorage.setItem("carrinho_last_rest", s);

    if (!logado) {
      const itens = await atualizarCarrinho(s, atuais => [...atuais, montarItemLocal(payload)]);
      setCarrinho(carrinhoLocal(itens));
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/restaurantes/${s}/carrinho/adicionar`, {
        method: "POST",
        headers: getHeaders() || {},
        body: JSON.stringify({
          produtoId: Number(payload.produtoId),
          variacaoId: payload.variacaoId != null ? Number(payload.variacaoId) : null,
          quantidade: Number(payload.quantidade ?? 1),
          ...(payload.observacao ? { observacao: String(payload.observacao) } : {}),
          ...(Array.isArray(payload.opcionais) ? { opcionais: payload.opcionais } : {}),
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setCarrinho(normalizarCarrinho(data));
      }
    } catch (e) {
      console.warn("Erro adicionar:", e.message);
    } finally {
      setLoading(false);
    }
  }

  /* ── Operar em item ── */
  async function incrementarItem(itemId, slugOverride = null) {
    if (!logado) { const itens = await atualizarCarrinho(slugOverride || loja, atuais => alterarItemLocal(atuais, itemId, 1)); setCarrinho(carrinhoLocal(itens)); return; }
    const s = slugOverride || slug;
    if (!s || !logado) return;
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/restaurantes/${s}/carrinho/item/${itemId}/aumentar`, { method: "POST", headers: getHeaders() || {} });
      if (res.ok) setCarrinho(normalizarCarrinho(await res.json()));
    } catch (e) { console.warn(e); }
    finally { setLoading(false); }
  }

  async function decrementarItem(itemId, slugOverride = null) {
    if (!logado) { const itens = await atualizarCarrinho(slugOverride || loja, atuais => alterarItemLocal(atuais, itemId, -1)); setCarrinho(carrinhoLocal(itens)); return; }
    const s = slugOverride || slug;
    if (!s || !logado) return;
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/restaurantes/${s}/carrinho/item/${itemId}/diminuir`, { method: "POST", headers: getHeaders() || {} });
      if (res.ok) setCarrinho(normalizarCarrinho(await res.json()));
    } catch (e) { console.warn(e); }
    finally { setLoading(false); }
  }

  async function removerDoCarrinho(itemId, slugOverride = null) {
    if (!logado) { const itens = await atualizarCarrinho(slugOverride || loja, atuais => atuais.filter(i => i.id !== itemId)); setCarrinho(carrinhoLocal(itens)); return; }
    const s = slugOverride || slug;
    if (!s || !logado) return;
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/restaurantes/${s}/carrinho/item/${itemId}`, { method: "DELETE", headers: getHeaders() || {} });
      if (res.ok) setCarrinho(normalizarCarrinho(await res.json()));
    } catch (e) { console.warn(e); }
    finally { setLoading(false); }
  }

  /* ── Limpar ── */
  async function limparCarrinho(slugOverride = null) {
    gravarCarrinho(slugOverride || loja, []);
    setCarrinho(carrinhoVazio());
    syncDoneRef.current = false;
    if (logado) {
      const s = slugOverride || slug;
      if (s) try { await fetch(`${API_URL}/restaurantes/${s}/carrinho/limpar`, { method: "POST", headers: getHeaders() || {} }); } catch {}
    }
  }

  /* ── Cupom ── */
  async function aplicarCupom(codigo, slugOverride = null) {
    if (!logado) { const e = new Error("Faca login para aplicar cupom"); e.status = 401; throw e; }
    const s = slugOverride || slug;
    if (!s) throw new Error("Slug nao informado");
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/restaurantes/${s}/carrinho/cupom/aplicar`, {
        method: "POST", headers: getHeaders() || {}, body: JSON.stringify({ codigo }),
      });
      let data = null, text = "";
      const ct = res.headers.get("content-type") || "";
      if (ct.includes("application/json")) data = await res.json().catch(() => null);
      else text = await res.text().catch(() => "");
      if (!res.ok) {
        const p = data && typeof data === "object" ? data : { message: text || "Erro ao aplicar cupom" };
        const err = new Error(p.message || p.erro || p.error || p.mensagem || "Erro");
        err.status = res.status; err.response = { data: p }; throw err;
      }
      setCarrinho(normalizarCarrinho(data));
      return normalizarCarrinho(data);
    } finally { setLoading(false); }
  }

  async function removerCupom(slugOverride = null) {
    if (!logado) { const itens = lerLocal(); setCarrinho(itens.length > 0 ? carrinhoLocal(itens) : carrinhoVazio()); return; }
    const s = slugOverride || slug;
    if (!s) throw new Error("Slug nao informado");
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/restaurantes/${s}/carrinho/cupom/remover`, { method: "DELETE", headers: getHeaders() || {} });
      let data = null, text = "";
      const ct = res.headers.get("content-type") || "";
      if (ct.includes("application/json")) data = await res.json().catch(() => null);
      else text = await res.text().catch(() => "");
      if (!res.ok) {
        const p = data && typeof data === "object" ? data : { message: text || "Erro" };
        const err = new Error(p.message || p.erro || p.error || "Erro");
        err.status = res.status; err.response = { data: p }; throw err;
      }
      setCarrinho(normalizarCarrinho(data));
      return normalizarCarrinho(data);
    } finally { setLoading(false); }
  }

  const sincronizarComBackend = async () => { syncDoneRef.current = false; await carregarCarrinho(); };
  const limparEstadoLocal = useCallback(() => {
    limparLocal();
    syncDoneRef.current = false;
    setCarrinho(carrinhoVazio());
  }, [limparLocal]);

  return (
    <CarrinhoContext.Provider value={{
      carrinho, setCarrinho, numeroMesa, setNumeroMesa: setNumeroMesaPersisted,
      adicionarAoCarrinho, removerDoCarrinho,
      incrementarItem, decrementarItem, limparCarrinho, carregarCarrinho,
      aplicarCupom, removerCupom, loading, normalizarCarrinho,
      restauranteSlug: slug || localStorage.getItem("carrinho_last_rest"), limparEstadoLocal, sincronizarComBackend,
    }}>
      {children}
    </CarrinhoContext.Provider>
  );
};

export const useCarrinho = () => useContext(CarrinhoContext);
