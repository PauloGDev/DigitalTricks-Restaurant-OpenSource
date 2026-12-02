import { montarCarrinhoLocal, alterarItemLocal, lerCarrinho, gravarCarrinho, atualizarCarrinho, chaveCarrinho } from "../utils/carrinhoLocal.js";
import { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useLocation, matchPath } from "react-router-dom";

/**
 * Carrinho de compras: fica só no navegador, por restaurante, para todos (com ou sem login).
 * Preços, adicionais, cupom e frete são conferidos pelo servidor na revisão do pedido.
 */
const CarrinhoContext = createContext();

const MESA_KEY = "carrinho_mesa";

const brNumber = (v) => {
  const n = typeof v === "string" ? Number(v.replace(",", ".")) : Number(v);
  return Number.isFinite(n) ? n : 0;
};

const carrinhoVazio = () => ({ itens: [], subtotal: 0, descontoCupom: 0, total: 0, cupom: null, motivoCupomInvalido: null, codigoErroCupom: null });
const montar = itens => itens.length > 0 ? montarCarrinhoLocal(itens) : carrinhoVazio();

const getSlug = (pathname) => {
  const m = matchPath("/restaurante/:slug/*", pathname) || matchPath("/restaurante/:slug", pathname);
  return m?.params?.slug || null;
};

export const CarrinhoProvider = ({ children }) => {
  const location = useLocation();
  const slug = useMemo(() => getSlug(location.pathname), [location.pathname]);
  const loja = slug || localStorage.getItem("carrinho_last_rest");
  const lojaAtual = useRef(loja); lojaAtual.current = loja;

  const [carrinho, setCarrinho] = useState(() => montar(lerCarrinho(loja)));
  const [numeroMesa, setNumeroMesa] = useState(() => {
    try { return sessionStorage.getItem(`${MESA_KEY}_${loja}`) || ""; } catch { return ""; }
  });

  const setNumeroMesaPersisted = useCallback((value) => {
    setNumeroMesa(value);
    try { if (value) sessionStorage.setItem(`${MESA_KEY}_${loja}`, String(value)); else sessionStorage.removeItem(`${MESA_KEY}_${loja}`); } catch { /* sem armazenamento */ }
  }, [loja]);

  // Troca de loja e alterações feitas em outra aba.
  useEffect(() => {
    if (!loja) return;
    setCarrinho(montar(lerCarrinho(loja)));
    localStorage.setItem("carrinho_last_rest", loja);
    try { setNumeroMesa(sessionStorage.getItem(`${MESA_KEY}_${loja}`) || ""); } catch { setNumeroMesa(""); }
    const atualizar = event => {
      if (event.key === chaveCarrinho(loja) || event.key === null) setCarrinho(montar(lerCarrinho(loja)));
    };
    window.addEventListener("storage", atualizar);
    return () => window.removeEventListener("storage", atualizar);
  }, [loja]);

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

  const carregarCarrinho = useCallback(async () => {
    setCarrinho(montar(lerCarrinho(lojaAtual.current)));
  }, []);

  async function adicionarAoCarrinho(payloadOrId, variacaoId, quantidade = 1) {
    const payload = typeof payloadOrId === "object" && payloadOrId !== null
      ? payloadOrId
      : { produtoId: payloadOrId, variacaoId, quantidade };
    const s = payload.slug || slug || localStorage.getItem("carrinho_last_rest");
    if (!s) throw new Error("Slug nao informado");
    localStorage.setItem("carrinho_last_rest", s);
    const itens = await atualizarCarrinho(s, atuais => [...atuais, montarItemLocal(payload)]);
    setCarrinho(montarCarrinhoLocal(itens));
  }

  async function incrementarItem(itemId, slugOverride = null) {
    setCarrinho(montarCarrinhoLocal(await atualizarCarrinho(slugOverride || loja, atuais => alterarItemLocal(atuais, itemId, 1))));
  }

  async function decrementarItem(itemId, slugOverride = null) {
    setCarrinho(montarCarrinhoLocal(await atualizarCarrinho(slugOverride || loja, atuais => alterarItemLocal(atuais, itemId, -1))));
  }

  async function removerDoCarrinho(itemId, slugOverride = null) {
    setCarrinho(montar(await atualizarCarrinho(slugOverride || loja, atuais => atuais.filter(i => i.id !== itemId))));
  }

  async function limparCarrinho(slugOverride = null) {
    gravarCarrinho(slugOverride || loja, []);
    setCarrinho(carrinhoVazio());
  }

  return (
    <CarrinhoContext.Provider value={{
      carrinho, setCarrinho, numeroMesa, setNumeroMesa: setNumeroMesaPersisted,
      adicionarAoCarrinho, removerDoCarrinho,
      incrementarItem, decrementarItem, limparCarrinho, carregarCarrinho,
      loading: false,
      restauranteSlug: slug || localStorage.getItem("carrinho_last_rest"),
    }}>
      {children}
    </CarrinhoContext.Provider>
  );
};

export const useCarrinho = () => useContext(CarrinhoContext);
