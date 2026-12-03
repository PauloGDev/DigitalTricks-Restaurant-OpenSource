import { Workspace, PageHeading, Metrics } from "./DashboardUI";
import { apiFetch as fetch } from "../../context/http.js";
import { API_BASE_URL } from "../../config/apiConfig.js";
import { useEffect, useState, useMemo, useRef, useCallback } from "react";
import {
  Search,
  Plus,
  Package2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import ProductForm from "./produtos/ProductForm";
import { estoqueBaixo } from "../../utils/estoqueProduto.js";
import ProductList from "./produtos/ProductList";

const STORAGE_KEY = "filtrosGerenciarProdutos";

const getThemeState = () => {
  if (typeof window === "undefined") return "dark";
  return localStorage.getItem("navbar-theme-override") || "dark";
};

const getAuthHeaders = () => {
  const token = localStorage.getItem("token");

  return {
    Authorization: `Bearer ${token}`,
    Accept: "application/json",
  };
};

const getEstoqueTotal = (produto) =>
  produto?.variacoes?.length
    ? produto.variacoes.reduce((total, v) => total + Number(v?.estoque || 0), 0)
    : Number(produto?.estoque || 0);

const getPrecoMinimo = (produto) => {
  if (produto?.variacoes?.length) {
    const precos = produto.variacoes
      .map((v) => Number(v?.preco))
      .filter((p) => !Number.isNaN(p) && p >= 0);

    if (precos.length) return Math.min(...precos);
  }

  return Number(produto?.precoMinimo ?? produto?.precoBase ?? 0);
};

const extrairCategorias = (lista = []) => {
  const set = new Set();

  lista.forEach((produto) => {
    (produto?.categorias || []).forEach((cat) => {
      if (cat) set.add(cat);
    });
  });

  return [...set].sort((a, b) => a.localeCompare(b, "pt-BR"));
};

const extrairVariacoes = (lista = []) => {
  const set = new Set();

  lista.forEach((produto) => {
    (produto?.variacoes || []).forEach((v) => {
      if (v?.nome) set.add(v.nome);
    });
  });

  return [...set].sort((a, b) => a.localeCompare(b, "pt-BR"));
};

const GerenciarProdutos = ({user}) => {
  const API_URL = API_BASE_URL;

  const [theme, setTheme] = useState(getThemeState());
  const [produtos, setProdutos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [produtoEditando, setProdutoEditando] = useState(null);
  const [criando, setCriando] = useState(false);

  const filtrosSalvos = useMemo(() => {
    try {
      return JSON.parse(sessionStorage.getItem(STORAGE_KEY)) || {};
    } catch {
      return {};
    }
  }, []);

  const [search, setSearch] = useState(filtrosSalvos.search || "");
  const [filtroEstoque, setFiltroEstoque] = useState(
    filtrosSalvos.filtroEstoque || "todos"
  );
  const [ordenacao, setOrdenacao] = useState(
    filtrosSalvos.ordenacao || "nome"
  );
  const [categoriaSelecionada, setCategoriaSelecionada] = useState(
    filtrosSalvos.categoriaSelecionada || ""
  );
  const [variacaoSelecionada, setVariacaoSelecionada] = useState(
    filtrosSalvos.variacaoSelecionada || ""
  );

  const [paginaAtual, setPaginaAtual] = useState(
    filtrosSalvos.paginaAtual || 1
  );
  const [totalPaginas, setTotalPaginas] = useState(1);
  const [totalProdutos, setTotalProdutos] = useState(0);

  const [todasCategorias, setTodasCategorias] = useState([]);
  const [todasVariacoes, setTodasVariacoes] = useState([]);

  const itensPorPagina = 20;

  const listaRef = useRef(null);

  const empresaId = user?.empresaId;

  const isDark = theme === "dark";

  useEffect(() => {
    const syncTheme = () => setTheme(getThemeState());

    window.addEventListener("storage", syncTheme);
    syncTheme();

    return () => window.removeEventListener("storage", syncTheme);
  }, []);

  useEffect(() => {
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        search,
        filtroEstoque,
        ordenacao,
        categoriaSelecionada,
        variacaoSelecionada,
        paginaAtual,
      })
    );
  }, [
    search,
    filtroEstoque,
    ordenacao,
    categoriaSelecionada,
    variacaoSelecionada,
    paginaAtual,
  ]);

  const carregarProdutos = useCallback(
    async (pagina = 1) => {
      try {
        setLoading(true);

        if (!empresaId) {
          setProdutos([]);
          setTotalPaginas(1);
          setTotalProdutos(0);
          setTodasCategorias([]);
          setTodasVariacoes([]);
          return;
        }

        const params = new URLSearchParams({
          page: String(pagina - 1),
          size: String(itensPorPagina),
        });

        if (search.trim()) params.append("search", search.trim());

        if (categoriaSelecionada) {
          params.append("categoria", categoriaSelecionada);
        }

        const res = await fetch(
          `${API_URL}/empresas/${empresaId}/produtos?${params.toString()}`,
          {
            headers: getAuthHeaders(),
          }
        );

        if (!res.ok) {
          const text = await res.text().catch(() => "");
          throw new Error(text || "Erro ao carregar produtos");
        }

        const data = await res.json();

        const listaProdutos = Array.isArray(data?.produtos) ? data.produtos : [];

        setProdutos(listaProdutos);
        setTotalPaginas(Number(data?.totalPaginas || 1));
        setTotalProdutos(Number(data?.totalProdutos || 0));

        setTodasCategorias(extrairCategorias(listaProdutos));
        setTodasVariacoes(extrairVariacoes(listaProdutos));
      } catch (err) {
        console.error("Erro ao carregar produtos:", err);
        setProdutos([]);
        setTotalPaginas(1);
        setTotalProdutos(0);
        setTodasCategorias([]);
        setTodasVariacoes([]);
      } finally {
        setLoading(false);
      }
    },
    [API_URL, empresaId, search, categoriaSelecionada]
  );

  useEffect(() => {
    if (!empresaId) {
      setProdutos([]);
      setTotalPaginas(1);
      setTotalProdutos(0);
      setTodasCategorias([]);
      setTodasVariacoes([]);
      return;
    }

    carregarProdutos(paginaAtual);
  }, [empresaId, paginaAtual, carregarProdutos]);

  const produtosFiltrados = useMemo(() => {
    let lista = [...produtos];

    if (filtroEstoque === "disponivel") {
      lista = lista.filter((p) => getEstoqueTotal(p) > 0);
    } else if (filtroEstoque === "esgotado") {
      lista = lista.filter((p) => getEstoqueTotal(p) === 0);
    } else if (filtroEstoque === "baixo") {
      lista = lista.filter(estoqueBaixo);
    }

    if (variacaoSelecionada) {
      lista = lista.filter((p) =>
        p?.variacoes?.some((v) => v?.nome === variacaoSelecionada)
      );
    }

    lista.sort((a, b) => {
      switch (ordenacao) {
        case "precoMenor":
          return getPrecoMinimo(a) - getPrecoMinimo(b);
        case "precoMaior":
          return getPrecoMinimo(b) - getPrecoMinimo(a);
        case "estoque":
          return getEstoqueTotal(b) - getEstoqueTotal(a);
        default:
          return String(a?.nome || "").localeCompare(String(b?.nome || ""), "pt-BR");
      }
    });

    return lista;
  }, [produtos, filtroEstoque, variacaoSelecionada, ordenacao]);

  const filtrosLocaisAtivos =
    filtroEstoque !== "todos" ||
    !!variacaoSelecionada ||
    ordenacao !== "nome";

  const produtosPaginados = produtosFiltrados;

  const totalPaginasExibidas = totalPaginas;

  const totalExibido = filtrosLocaisAtivos ? produtosFiltrados.length : totalProdutos;

  const handleTrocarPagina = (novaPagina) => {
    if (novaPagina < 1 || novaPagina > totalPaginasExibidas) return;

    setPaginaAtual(novaPagina);

    if (listaRef.current) {
      const y = listaRef.current.getBoundingClientRect().top + window.scrollY - 100;
      window.scrollTo({ top: y, behavior: "smooth" });
    }
  };

  const handleProdutoAtualizado = (produtoAtualizado) => {
    if (!produtoAtualizado?.id) {
      carregarProdutos(paginaAtual);
      setProdutoEditando(null);
      return;
    }

    setProdutos((prev) =>
      prev.map((p) => (p.id === produtoAtualizado.id ? produtoAtualizado : p))
    );

    setTodasCategorias((prev) =>
      [...new Set([...prev, ...(produtoAtualizado.categorias || [])])].sort((a, b) =>
        a.localeCompare(b, "pt-BR")
      )
    );

    setTodasVariacoes((prev) =>
      [
        ...new Set([
          ...prev,
          ...((produtoAtualizado.variacoes || []).map((v) => v.nome).filter(Boolean)),
        ]),
      ].sort((a, b) => a.localeCompare(b, "pt-BR"))
    );

    setProdutoEditando(null);
  };

  const handleProdutoCriado = (produtoSalvo) => {
    if (produtoSalvo?.id) {
      setProdutos((prev) => [produtoSalvo, ...prev]);
      setTotalProdutos((prev) => prev + 1);

      setTodasCategorias((prev) =>
        [...new Set([...prev, ...(produtoSalvo.categorias || [])])].sort((a, b) =>
          a.localeCompare(b, "pt-BR")
        )
      );

      setTodasVariacoes((prev) =>
        [
          ...new Set([
            ...prev,
            ...((produtoSalvo.variacoes || []).map((v) => v.nome).filter(Boolean)),
          ]),
        ].sort((a, b) => a.localeCompare(b, "pt-BR"))
      );
    } else {
      carregarProdutos(paginaAtual);
    }

    setProdutoEditando(null);
  };

  const resetFiltros = () => {
    setSearch("");
    setFiltroEstoque("todos");
    setOrdenacao("nome");
    setCategoriaSelecionada("");
    setVariacaoSelecionada("");
    setPaginaAtual(1);
  };

  return (
    <Workspace isDark={isDark}>
      <PageHeading title="Cardápio" description="Organize os produtos que seus clientes encontram na loja."
        actions={<button type="button" className={`dw-button ${criando ? "" : "dw-button-primary"}`} onClick={() => setCriando(!criando)}><Plus className="h-4 w-4" />{criando ? "Voltar ao catálogo" : "Novo produto"}</button>} />
      {criando || produtoEditando ? <div className="dw-panel"><ProductForm
        empresaId={empresaId} produtoInicial={produtoEditando}
        onSaved={(produtoSalvo) => {
          if (produtoEditando?.id) handleProdutoAtualizado(produtoSalvo);
          else handleProdutoCriado(produtoSalvo);
          carregarProdutos(paginaAtual); setCriando(false);
        }} onCancel={() => { setProdutoEditando(null); setCriando(false); }}
      /></div> : <>
      <Metrics items={[
        { label: "Produtos encontrados", value: totalProdutos },
        { label: "Disponíveis nesta página", value: produtos.filter(p => p.ativo && getEstoqueTotal(p) > 0).length },
        { label: "Esgotados nesta página", value: produtos.filter(p => getEstoqueTotal(p) === 0).length },
      ]} />
      <div className="dw-toolbar">
        <label className="dw-search"><Search /><input aria-label="Buscar produto" placeholder="Buscar produto…" value={search} onChange={e => { setSearch(e.target.value); setPaginaAtual(1); }} /></label>
        <select className="dw-select" aria-label="Filtrar categoria" value={categoriaSelecionada} onChange={e => { setCategoriaSelecionada(e.target.value); setPaginaAtual(1); }}>
          <option value="">Todas as categorias</option>{todasCategorias.map(cat => <option key={cat}>{cat}</option>)}
        </select>
      </div>
      <details className="dw-panel py-3">
        <summary className="cursor-pointer text-sm font-semibold">Mais filtros e ordenação {filtrosLocaisAtivos && "· ativos"}</summary>
        <p className="dw-muted mt-3">Estoque, variação e ordenação são aplicados aos produtos desta página.</p>
        <div className="grid gap-3 mt-3 sm:grid-cols-3">
          <select className="dw-select" aria-label="Filtrar estoque" value={filtroEstoque} onChange={e => setFiltroEstoque(e.target.value)}><option value="todos">Todos os estoques</option><option value="disponivel">Disponíveis</option><option value="esgotado">Esgotados</option><option value="baixo">Estoque baixo</option></select>
          <select className="dw-select" aria-label="Filtrar variação" value={variacaoSelecionada} onChange={e => setVariacaoSelecionada(e.target.value)}><option value="">Todas as variações</option>{todasVariacoes.map(v => <option key={v}>{v}</option>)}</select>
          <select className="dw-select" aria-label="Ordenar produtos" value={ordenacao} onChange={e => setOrdenacao(e.target.value)}><option value="nome">Nome</option><option value="precoMenor">Menor preço</option><option value="precoMaior">Maior preço</option><option value="estoque">Maior estoque</option></select>
        </div>
        <button type="button" className="dw-button mt-3" onClick={resetFiltros}>Limpar filtros</button>
      </details>
      <div ref={listaRef}>
        <AnimatePresence mode="wait">
          <motion.div
            key={`${paginaAtual}-${filtrosLocaisAtivos ? "local" : "backend"}-${search}-${categoriaSelecionada}`}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.35 }}
          >
            <ProductList
              produtos={produtosPaginados}
              onChange={() => carregarProdutos(paginaAtual)}
              onEdit={setProdutoEditando}
              onProdutoAtualizado={handleProdutoAtualizado}
              loading={loading}
            />
          </motion.div>
        </AnimatePresence>
      </div>

      <div
        className={[
          "mt-6 flex flex-col gap-3 rounded-[24px] border p-4 sm:flex-row sm:items-center sm:justify-between",
          isDark
            ? "border-white/10 bg-white/[0.03]"
            : "border-zinc-200 bg-white",
        ].join(" ")}
      >
        <div
          className={[
            "flex items-center gap-2 text-sm",
            isDark ? "text-white/60" : "text-zinc-600",
          ].join(" ")}
        >
          <Package2 className="h-4 w-4" />
          <p>
            Exibindo{" "}
            <span
              className={[
                "font-extrabold",
                isDark ? "text-white" : "text-zinc-900",
              ].join(" ")}
            >
              {produtosPaginados.length}
            </span>{" "}
            de{" "}
            <span
              className={[
                "font-extrabold",
                isDark ? "text-white" : "text-zinc-900",
              ].join(" ")}
            >
              {totalExibido}
            </span>{" "}
            produtos
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => handleTrocarPagina(paginaAtual - 1)}
            disabled={paginaAtual === 1}
            className={[
              "inline-flex h-10 items-center justify-center gap-2 rounded-2xl border px-3 text-sm font-extrabold transition",
              paginaAtual === 1
                ? isDark
                  ? "cursor-not-allowed border-white/10 bg-white/5 text-white/30"
                  : "cursor-not-allowed border-zinc-200 bg-zinc-100 text-zinc-400"
                : isDark
                ? "border-white/10 bg-white/5 text-white hover:bg-white/10"
                : "border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50",
            ].join(" ")}
          >
            <ChevronLeft className="h-4 w-4" />
            Anterior
          </button>

          <span
            className={[
              "rounded-2xl px-3 text-sm font-bold",
              isDark ? "text-white/70" : "text-zinc-700",
            ].join(" ")}
          >
            Página {paginaAtual} de {totalPaginasExibidas || 1}
          </span>

          <button
            onClick={() => handleTrocarPagina(paginaAtual + 1)}
            disabled={paginaAtual === totalPaginasExibidas}
            className={[
              "inline-flex h-10 items-center justify-center gap-2 rounded-2xl border px-3 text-sm font-extrabold transition",
              paginaAtual === totalPaginasExibidas
                ? isDark
                  ? "cursor-not-allowed border-white/10 bg-white/5 text-white/30"
                  : "cursor-not-allowed border-zinc-200 bg-zinc-100 text-zinc-400"
                : isDark
                ? "border-white/10 bg-white/5 text-white hover:bg-white/10"
                : "border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50",
            ].join(" ")}
          >
            Próxima
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </>}
    </Workspace>
  );
};

export default GerenciarProdutos;