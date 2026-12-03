import { Workspace, PageHeading, Metrics, SectionNav } from "./DashboardUI";
import { apiFetch as fetch } from "../../context/http.js";
import { API_BASE_URL } from "../../config/apiConfig.js";
import { useEffect, useMemo, useState, useCallback } from "react";

import { Star, Settings, RefreshCw, Save, Plus, Trash2, Award, Gift, ToggleLeft, ToggleRight, Package, Percent, DollarSign, Calendar, Edit, Check, X } from "lucide-react";

const API_URL = API_BASE_URL || "";

const initialLevels = [
  { id: 1, nome: "Bronze", minPontos: 0, cor: "#f97316", descricao: "Cliente inicial", recompensaId: null },
  { id: 2, nome: "Prata", minPontos: 5, cor: "#71717a", descricao: "Cliente frequente", recompensaId: null },
  { id: 3, nome: "Ouro", minPontos: 10, cor: "#f59e0b", descricao: "Cliente VIP", recompensaId: null },
  { id: 4, nome: "Mestre", minPontos: 15, cor: "#8b5cf6", descricao: "Cliente Mestre", recompensaId: null },
];

const levelColorOptions = [
  { nome: "Laranja", valor: "#f97316" },
  { nome: "Cinza", valor: "#71717a" },
  { nome: "Dourado", valor: "#f59e0b" },
  { nome: "Roxo", valor: "#8b5cf6" },
  { nome: "Azul", valor: "#3b82f6" },
  { nome: "Verde", valor: "#22c55e" },
  { nome: "Vermelho", valor: "#ef4444" },
  { nome: "Rosa", valor: "#ec4899" },
];

const GerenciarFidelidade = ({ empresaId, isDark = true }) => {
  const [config, setConfig] = useState({
    ativo: true,
    pontosPorPedido: 1,
    pontosPorValor: 0,
    mensagemBoasVindas: "Bem-vindo ao nosso programa de fidelidade!",
  });

  const [levels, setLevels] = useState(initialLevels);
  const [loading, setLoading] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [salvandoRecompensa, setSalvandoRecompensa] = useState(false);
  const [mensagem, setMensagem] = useState("");
  const [erro, setErro] = useState("");
  const [novoLevel, setNovoLevel] = useState({ nome: "", minPontos: 0, cor: "#3b82f6", descricao: "", recompensaId: null });
  const [recompensas, setRecompensas] = useState([]);
  const [editingRecompensa, setEditingRecompensa] = useState(null);
  const [novaRecompensa, setNovaRecompensa] = useState({
    nome: "",
    descricao: "",
    tipo: "DESCONTO_PERCENTUAL",
    valorPontos: 10,
    descontoPercentual: null,
    descontoValorFixo: null,
    produtoId: null,
    imagemUrl: "",
    ativo: true,
    estoque: 0,
    dataInicio: "",
    dataFim: ""
  });
  const [formRecompensaAberto, setFormRecompensaAberto] = useState(false);
  const [abaAtiva, setAbaAtiva] = useState("config"); // "config" ou "recompensas"
  const [produtos, setProdutos] = useState([]);
  const [carregandoProdutos, setCarregandoProdutos] = useState(false);
  const [carregandoRecompensas, setCarregandoRecompensas] = useState(false);
  const [estatisticas, setEstatisticas] = useState({
    totalClientes: 0,
    clientesAtivos: 0,
    pontosDistribuidos: 0,
    recompensasResgatadas: 0
  });
  const [levelEditandoRecompensas, setLevelEditandoRecompensas] = useState(null);
  const [colorPickerOpen, setColorPickerOpen] = useState(false);

  const carregarConfig = useCallback(async () => {
    setLoading(true);
    setErro("");
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        throw new Error("Não autenticado. Faça login novamente.");
      }

      const response = await fetch(`${API_URL}/admin/empresas/${empresaId}/niveis-fidelidade`, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        }
      });

      if (!response.ok) {
        throw new Error(`Erro ${response.status}: ${response.statusText}`);
      }

      const niveis = await response.json();

      const configRes = await fetch(`${API_URL}/admin/empresas/${empresaId}/fidelidade/config`, { headers: { Authorization: `Bearer ${token}` } });
      if (!configRes.ok) throw new Error("Falha ao carregar configuração");
      setConfig(await configRes.json());
      setLevels(Array.isArray(niveis) && niveis.length > 0 ? niveis : initialLevels);
      setLoading(false);
    } catch (err) {
      setErro("Erro ao carregar configuração: " + err.message);
      setLoading(false);
    }
  }, [empresaId]);

  useEffect(() => {
    if (empresaId) {
      carregarConfig();
    } else {
      setLoading(false);
      setErro("Nenhuma empresa selecionada.");
    }
  }, [empresaId, carregarConfig]);

  const salvarConfig = async () => {
    setSalvando(true);
    setMensagem("");
    setErro("");
    try {
      const token = localStorage.getItem("token");

      const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
      const response = await fetch(`${API_URL}/admin/empresas/${empresaId}/fidelidade/config`, { method: "PUT", headers, body: JSON.stringify(config) });
      if (!response.ok) throw new Error("Não foi possível salvar a configuração");
      const niveisRes = await fetch(`${API_URL}/admin/empresas/${empresaId}/niveis-fidelidade`, { method: "PUT", headers, body: JSON.stringify(levels) });
      if (!niveisRes.ok) throw new Error("Configuração salva, mas houve falha ao salvar níveis");
      setLevels(await niveisRes.json());
      setMensagem("Configuração e níveis salvos com sucesso!");
      setSalvando(false);
    } catch (err) {
      setErro("Erro ao salvar: " + err.message);
      setSalvando(false);
    }
  };

  const adicionarLevel = () => {
    if (!novoLevel.nome.trim() || novoLevel.minPontos < 0) {
      setErro("Preencha nome e pontos mínimos válidos");
      return;
    }

    const maxId = levels.length > 0 ? Math.max(...levels.map(l => l.id)) : 0;
    const novoId = maxId + 1;
    setLevels([...levels, { ...novoLevel, id: novoId }].sort((a, b) => a.minPontos - b.minPontos));
    setNovoLevel({ nome: "", minPontos: 0, cor: "#3b82f6", descricao: "", recompensaId: null });
    setErro("");
  };

  const removerLevel = (id) => {
    if (levels.length <= 1) {
      setErro("É necessário ter pelo menos um nível");
      return;
    }
    setLevels(levels.filter(l => l.id !== id));
  };

  const selecionarCorNovoNivel = (cor) => {
    setNovoLevel({ ...novoLevel, cor });
    setColorPickerOpen(false);
  };

  // Funcoes para recompensas
  const carregarRecompensas = useCallback(async () => {
    if (!empresaId || !API_URL) return;
    setCarregandoRecompensas(true);
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        setErro("Não autenticado. Faça login novamente.");
        setCarregandoRecompensas(false);
        return;
      }

      const response = await fetch(`${API_URL}/admin/empresas/${empresaId}/recompensas-fidelidade`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        if (response.status === 404) {
          // Endpoint nao encontrado ou nenhuma recompensa ainda
          setRecompensas([]);
          setCarregandoRecompensas(false);
          return;
        }
        throw new Error(`Erro ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      setRecompensas(data);
    } catch (err) {
      console.error("Erro ao carregar recompensas:", err);
      setErro("Falha ao carregar recompensas. Verifique sua conexão.");
      setRecompensas([]);
    } finally {
      setCarregandoRecompensas(false);
    }
  }, [empresaId]);

  const salvarRecompensa = async () => {
    if (!empresaId) return;
    setSalvandoRecompensa(true);
    setMensagem("");
    setErro("");
    try {
      // Validacao basica
      if (!novaRecompensa.nome.trim()) {
        throw new Error("Nome da recompensa e obrigatorio");
      }
      if (!novaRecompensa.valorPontos || novaRecompensa.valorPontos <= 0) {
        throw new Error("Pontos necessarios devem ser maior que zero");
      }

      // Validacao por tipo
      if (novaRecompensa.tipo === "DESCONTO_PERCENTUAL") {
        if (!novaRecompensa.descontoPercentual || novaRecompensa.descontoPercentual <= 0 || novaRecompensa.descontoPercentual > 100) {
          throw new Error("Desconto percentual deve estar entre 1 e 100");
        }
      } else if (novaRecompensa.tipo === "DESCONTO_VALOR_FIXO") {
        if (!novaRecompensa.descontoValorFixo || novaRecompensa.descontoValorFixo <= 0) {
          throw new Error("Desconto valor fixo deve ser maior que zero");
        }
      } else if (novaRecompensa.tipo === "PRODUTO_GRATIS") {
        if (!novaRecompensa.produtoId) {
          throw new Error("ID do produto e obrigatorio para produto gratis");
        }
      }

      // Validacao de datas
      if (novaRecompensa.dataInicio || novaRecompensa.dataFim) {
        // Se uma data existe, a outra deve existir tambem
        if ((novaRecompensa.dataInicio && !novaRecompensa.dataFim) ||
            (!novaRecompensa.dataInicio && novaRecompensa.dataFim)) {
          throw new Error("Ambas as datas (inicio e fim) devem ser preenchidas ou deixadas vazias");
        }

        if (novaRecompensa.dataInicio && novaRecompensa.dataFim) {
          const inicio = new Date(novaRecompensa.dataInicio);
          const fim = new Date(novaRecompensa.dataFim);
          if (fim < inicio) {
            throw new Error("A data de fim não pode ser anterior à data de início");
          }
        }
      }

      const payload = { ...novaRecompensa };
      // Converter campos vazios para null (mas 0 e valor valido para descontos)
      if (!payload.dataInicio) payload.dataInicio = null;
      if (!payload.dataFim) payload.dataFim = null;
      if (payload.descontoPercentual === undefined || payload.descontoPercentual === "") payload.descontoPercentual = null;
      if (payload.descontoValorFixo === undefined || payload.descontoValorFixo === "") payload.descontoValorFixo = null;
      if (!payload.produtoId) payload.produtoId = null;

      const token = localStorage.getItem("token");
      if (!token) {
        setErro("Não autenticado. Faça login novamente.");
        return;
      }

      const url = editingRecompensa
        ? `${API_URL}/admin/empresas/${empresaId}/recompensas-fidelidade/${editingRecompensa.id}`
        : `${API_URL}/admin/empresas/${empresaId}/recompensas-fidelidade`;
      const method = editingRecompensa ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Erro ${response.status}: ${errorText || response.statusText}`);
      }

      const data = await response.json();

      // Atualizar lista localmente
      if (editingRecompensa) {
        setRecompensas(recompensas.map(r => r.id === editingRecompensa.id ? data : r));
      } else {
        setRecompensas([...recompensas, data]);
      }

      setNovaRecompensa({
        nome: "",
        descricao: "",
        tipo: "DESCONTO_PERCENTUAL",
        valorPontos: 10,
        descontoPercentual: null,
        descontoValorFixo: null,
        produtoId: null,
        imagemUrl: "",
        ativo: true,
        estoque: 0,
        dataInicio: "",
        dataFim: ""
      });
      setEditingRecompensa(null);
      setMensagem(editingRecompensa ? "Recompensa atualizada!" : "Recompensa criada!");
      setFormRecompensaAberto(false);
    } catch (err) {
      setErro("Erro ao salvar recompensa: " + err.message);
    } finally {
      setSalvandoRecompensa(false);
    }
  };

  const excluirRecompensa = async (id) => {
    if (!empresaId) return;
    if (!confirm("Tem certeza que deseja excluir esta recompensa? Esta ação não pode ser desfeita.")) return;
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        setErro("Não autenticado. Faça login novamente.");
        return;
      }

      const response = await fetch(`${API_URL}/admin/empresas/${empresaId}/recompensas-fidelidade/${id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        throw new Error(`Erro ${response.status}: ${response.statusText}`);
      }

      setRecompensas(recompensas.filter(r => r.id !== id));
      setMensagem("Recompensa excluída com sucesso!");
    } catch (err) {
      setErro("Erro ao excluir recompensa: " + err.message);
    }
  };

  const toggleStatusRecompensa = async (id, ativoAtual) => {
    if (!empresaId) return;
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        setErro("Não autenticado. Faça login novamente.");
        return;
      }

      const response = await fetch(`${API_URL}/admin/empresas/${empresaId}/recompensas-fidelidade/${id}/status`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ ativo: !ativoAtual })
      });

      if (!response.ok) {
        throw new Error(`Erro ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      setRecompensas(recompensas.map(r => r.id === id ? data : r));
      setMensagem("Status atualizado com sucesso!");
    } catch (err) {
      setErro("Erro ao atualizar status: " + err.message);
    }
  };

  const editarRecompensa = (recompensa) => {
    setFormRecompensaAberto(true);
    setEditingRecompensa(recompensa);
    setNovaRecompensa({
      nome: recompensa.nome,
      descricao: recompensa.descricao || "",
      tipo: recompensa.tipo,
      valorPontos: recompensa.valorPontos,
      descontoPercentual: recompensa.descontoPercentual,
      descontoValorFixo: recompensa.descontoValorFixo,
      produtoId: recompensa.produtoId,
      imagemUrl: recompensa.imagemUrl || "",
      ativo: recompensa.ativo,
      estoque: recompensa.estoque,
      dataInicio: recompensa.dataInicio || "",
      dataFim: recompensa.dataFim || ""
    });
  };

  const cancelarEdicao = () => {
    setFormRecompensaAberto(false);
    setEditingRecompensa(null);
    setNovaRecompensa({
      nome: "",
      descricao: "",
      tipo: "DESCONTO_PERCENTUAL",
      valorPontos: 10,
      descontoPercentual: null,
      descontoValorFixo: null,
      produtoId: null,
      imagemUrl: "",
      ativo: true,
      estoque: 0,
      dataInicio: "",
      dataFim: ""
    });
  };

  const handleDataChange = (campo, valor) => {
    const novaData = { ...novaRecompensa, [campo]: valor };

    // Validar se dataFim nao e anterior a dataInicio
    if (campo === "dataFim" && valor && novaData.dataInicio) {
      const inicio = new Date(novaData.dataInicio);
      const fim = new Date(valor);
      if (fim < inicio) {
        setErro("A data de fim não pode ser anterior à data de início");
        // Nao atualizar o estado se a data for invalida
        return;
      }
    } else if (campo === "dataInicio" && valor && novaRecompensa.dataFim) {
      const inicio = new Date(valor);
      const fim = new Date(novaRecompensa.dataFim);
      if (fim < inicio) {
        setErro("A data de fim não pode ser anterior à data de início");
        return;
      }
    }

    setErro(""); // Limpar erro se validacao passar
    setNovaRecompensa(novaData);
  };

  const buscarProdutos = useCallback(async () => {
    if (!empresaId || !API_URL) return;
    setCarregandoProdutos(true);
    try {
      const token = localStorage.getItem("token");
      if (!token) return;

      const response = await fetch(`${API_URL}/empresas/${empresaId}/produtos?size=100`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const data = await response.json();
        const listaProdutos = Array.isArray(data?.produtos)
          ? data.produtos
          : Array.isArray(data)
            ? data
            : [];

        setProdutos(listaProdutos);
      } else {
        throw new Error(`Falha ao buscar produtos (${response.status})`);
      }
    } catch (err) {
      console.error("Erro ao buscar produtos:", err);
    } finally {
      setCarregandoProdutos(false);
    }
  }, [empresaId]);

  const buscarEstatisticas = useCallback(async () => {
    if (!empresaId || !API_URL) return;
    try {
      const token = localStorage.getItem("token");
      if (!token) return;

      const response = await fetch(`${API_URL}/admin/empresas/${empresaId}/fidelidade/estatisticas`, { headers: { Authorization: `Bearer ${token}` } });
      if (!response.ok) throw new Error("Não foi possível carregar as estatísticas");
      setEstatisticas(await response.json());
    } catch (err) {
      console.error("Erro ao buscar estatisticas:", err);
    }
  }, [empresaId, recompensas]);

  const salvarRecompensasLevel = async (levelId, recompensaId) => {
    setSalvandoRecompensa(true);
    setMensagem("");
    setErro("");
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        throw new Error("Não autenticado. Faça login novamente.");
      }

      const updatedLevels = levels.map(l => l.id === levelId ? { ...l, recompensaId } : l);

      const response = await fetch(`${API_URL}/admin/empresas/${empresaId}/niveis-fidelidade`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(updatedLevels.map((level) => ({
          id: level.id ?? null,
          nome: level.nome,
          minPontos: level.minPontos,
          cor: level.cor,
          descricao: level.descricao,
          recompensaId: level.recompensaId ?? null,
        })))
      });

      if (!response.ok) {
        const errorText = await response.text().catch(() => "");
        throw new Error(errorText || `Erro ${response.status}: ${response.statusText}`);
      }

      const savedLevels = await response.json();
      setLevels(Array.isArray(savedLevels) && savedLevels.length > 0 ? savedLevels : updatedLevels);
      setLevelEditandoRecompensas(null);
      setMensagem("Recompensa associada ao nível com sucesso!");
    } catch (err) {
      console.error("Erro ao salvar associação de nivel:", err);
      setErro("Erro ao salvar associação: " + err.message);
    } finally {
      setSalvandoRecompensa(false);
    }
  };

  useEffect(() => {
    if (empresaId && abaAtiva === "recompensas") {
      carregarRecompensas();
      // Buscar produtos quando estiver na aba de recompensas
      buscarProdutos();
    }
  }, [empresaId, abaAtiva, carregarRecompensas, buscarProdutos]);

  useEffect(() => {
    // Quando o tipo muda para PRODUTO_GRATIS e nao ha produtos carregados, buscar
    if (novaRecompensa.tipo === "PRODUTO_GRATIS" && produtos.length === 0 && empresaId) {
      buscarProdutos();
    }
  }, [novaRecompensa.tipo, produtos.length, empresaId, buscarProdutos]);

  useEffect(() => {
    // Buscar estatisticas quando carregar recompensas
    if (recompensas.length > 0) {
      buscarEstatisticas();
    }
  }, [recompensas, buscarEstatisticas]);

  const stats = useMemo(() => {
    return {
      totalClientes: estatisticas.totalClientes,
      clientesAtivos: estatisticas.clientesAtivos,
      pontosDistribuidos: estatisticas.pontosDistribuidos,
      recompensasResgatadas: estatisticas.recompensasResgatadas,
    };
  }, [estatisticas]);

  if (loading) {
    return (
      <div className={`flex h-64 items-center justify-center ${isDark ? "text-white/60" : "text-zinc-500"}`}>
        <RefreshCw className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <Workspace isDark={isDark} className="dw-loyalty">
      <PageHeading title="Fidelidade" description="Dê motivos para o cliente voltar: pontos a cada compra e recompensas que fazem sentido."
        actions={abaAtiva === "recompensas" ? <button className="dw-button dw-button-primary" onClick={()=>{cancelarEdicao();setFormRecompensaAberto(true);}}><Plus className="h-4 w-4"/>Nova recompensa</button> : <button className="dw-button dw-button-primary" onClick={salvarConfig} disabled={salvando}><Save className="h-4 w-4"/>{salvando ? "Salvando…" : "Salvar configuração"}</button>} />
      <Metrics items={[{label:"Clientes no programa",value:stats.totalClientes},{label:"Pontos distribuídos",value:stats.pontosDistribuidos},{label:"Resgates",value:stats.recompensasResgatadas},{label:"Clientes ativos",value:stats.clientesAtivos}]} />
      <SectionNav label="Configurações de fidelidade" value={abaAtiva} onChange={setAbaAtiva} items={[{value:"config",label:"Pontos e regras"},{value:"niveis",label:"Níveis",count:levels.length},{value:"recompensas",label:"Recompensas"}]} />
      {/* Mensagens */}
      {mensagem && (
        <div className={`rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 ${isDark ? "text-emerald-300" : "text-emerald-700"}`}>
          {mensagem}
        </div>
      )}
      {erro && (
        <div className={`rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 ${isDark ? "text-red-300" : "text-red-700"}`}>
          {erro}
        </div>
      )}

      {abaAtiva !== "recompensas" ? (
        <>
          {/* Conteudo da aba Configuracao */}

      <div hidden={abaAtiva !== "config"}>
      {/* Configuracao Geral */}
      <div className={`rounded-2xl border p-4 sm:p-5 ${isDark ? "border-white/10 bg-white/5" : "border-zinc-200 bg-white"}`}>
        <h3 className={`mb-4 flex items-center gap-2 text-lg font-bold ${isDark ? "text-white" : "text-zinc-900"}`}>
          <Settings className="h-5 w-5" />
          Configuração geral
        </h3>

        <p className="dw-muted mb-5">Escolha como os pontos são acumulados. As mudanças entram em vigor ao salvar a configuração.</p>
        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-4">
            <div>
              <label className={`block text-sm font-semibold mb-2 ${isDark ? "text-white/80" : "text-zinc-700"}`}>
                Programa ativo
              </label>
              <button
                role="switch" aria-checked={config.ativo} aria-label="Programa de fidelidade ativo" onClick={() => setConfig({...config, ativo: !config.ativo})}
                className="flex items-center gap-3"
              >
                {config.ativo ? (
                  <ToggleRight className="h-6 w-6 text-emerald-500" />
                ) : (
                  <ToggleLeft className="h-6 w-6 text-zinc-400" />
                )}
                <span className={`text-sm ${isDark ? "text-white/70" : "text-zinc-600"}`}>
                  {config.ativo ? "Programa ativo" : "Programa desativado"}
                </span>
              </button>
            </div>

            <div>
              <label className={`block text-sm font-semibold mb-2 ${isDark ? "text-white/80" : "text-zinc-700"}`}>
                Pontos por pedido
              </label>
              <input
                type="number"
                min="0"
                max="100"
                aria-label="Pontos por pedido" value={config.pontosPorPedido}
                onChange={(e) => setConfig({...config, pontosPorPedido: parseInt(e.target.value) || 0})}
                className={`w-full rounded-xl border px-4 py-3 ${isDark ? "border-white/10 bg-white/5 text-white" : "border-zinc-200 bg-white text-zinc-900"}`}
              />
              <p className={`mt-1 text-sm ${isDark ? "text-white/50" : "text-zinc-500"}`}>
                Pontos concedidos a cada pedido finalizado
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className={`block text-sm font-semibold mb-2 ${isDark ? "text-white/80" : "text-zinc-700"}`}>
                Pontos por valor gasto (R$)
              </label>
              <input
                type="number"
                min="0"
                max="100"
                value={config.pontosPorValor}
                onChange={(e) => setConfig({...config, pontosPorValor: parseInt(e.target.value) || 0})}
                className={`w-full rounded-xl border px-4 py-3 ${isDark ? "border-white/10 bg-white/5 text-white" : "border-zinc-200 bg-white text-zinc-900"}`}
              />
              <p className={`mt-1 text-sm ${isDark ? "text-white/50" : "text-zinc-500"}`}>
                Pontos a cada R$1 gasto (0 = desativado)
              </p>
            </div>

            <div>
              <label className={`block text-sm font-semibold mb-2 ${isDark ? "text-white/80" : "text-zinc-700"}`}>
                Mensagem de boas-vindas
              </label>
              <textarea
                aria-label="Mensagem de boas-vindas" value={config.mensagemBoasVindas}
                onChange={(e) => setConfig({...config, mensagemBoasVindas: e.target.value})}
                rows="2"
                className={`w-full rounded-xl border px-4 py-3 ${isDark ? "border-white/10 bg-white/5 text-white" : "border-zinc-200 bg-white text-zinc-900"}`}
              />
            </div>
          </div>
        </div>
      </div>

      </div>
      <div hidden={abaAtiva !== "niveis"}>
      {/* Niveis de Fidelidade */}
      <div className={`rounded-2xl border p-4 sm:p-5 ${isDark ? "border-white/10 bg-white/5" : "border-zinc-200 bg-white"}`}>
        <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <h3 className={`flex items-center gap-2 text-lg font-bold ${isDark ? "text-white" : "text-zinc-900"}`}>
            <Award className="h-5 w-5" />
            Níveis de fidelidade
          </h3>

        </div>

        <p className="dw-muted mb-5">Defina a pontuação mínima de cada nível e associe uma recompensa. Salve a configuração após ajustar os níveis.</p>
        <div className="mb-6 space-y-4">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
            <input
              type="text"
              placeholder="Nome do nível"
              aria-label="Nome" value={novoLevel.nome}
              onChange={(e) => setNovoLevel({...novoLevel, nome: e.target.value})}
              className={`rounded-xl border px-4 py-3 ${isDark ? "border-white/10 bg-white/5 text-white" : "border-zinc-200 bg-white text-zinc-900"}`}
            />
            <input
              type="number"
              min="0"
              placeholder="Pontos minimos"
              aria-label="Pontuação mínima" value={novoLevel.minPontos}
              onChange={(e) => setNovoLevel({...novoLevel, minPontos: parseInt(e.target.value) || 0})}
              className={`rounded-xl border px-4 py-3 ${isDark ? "border-white/10 bg-white/5 text-white" : "border-zinc-200 bg-white text-zinc-900"}`}
            />
            <button
              type="button"
              onClick={() => setColorPickerOpen(true)}
              className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left ${isDark ? "border-white/10 bg-white/5 text-white" : "border-zinc-200 bg-white text-zinc-900"}`}
            >
              <span className="flex items-center gap-3">
                <span
                  className="h-5 w-5 rounded-full border border-black/10"
                  style={{ backgroundColor: novoLevel.cor }}
                />
                <span>Selecionar cor</span>
              </span>
              <span className={`text-sm ${isDark ? "text-white/50" : "text-zinc-500"}`}>
                {levelColorOptions.find((option) => option.valor === novoLevel.cor)?.nome || "Padrao"}
              </span>
            </button>
            <input
              type="text"
              placeholder="Descrição"
              aria-label="Descrição" value={novoLevel.descricao}
              onChange={(e) => setNovoLevel({...novoLevel, descricao: e.target.value})}
              className={`rounded-xl border px-4 py-3 ${isDark ? "border-white/10 bg-white/5 text-white" : "border-zinc-200 bg-white text-zinc-900"}`}
            />
          </div>
          <button
            onClick={adicionarLevel}
            className="flex items-center gap-2 rounded-xl bg-brand-600 hover:bg-brand-500 px-4 py-3 font-bold text-white"
          >
            <Plus className="h-4 w-4" />
            Adicionar Nivel
          </button>
        </div>

        <div className="space-y-3">
          {levels.map((level) => (
            <div
              key={level.id}
              className={`flex items-center justify-between rounded-xl border p-4 ${isDark ? "border-white/10 bg-white/5" : "border-zinc-200 bg-white"}`}
            >
              <div className="flex items-center gap-4">
                <div
                  className="h-10 w-10 rounded-full"
                  style={{ backgroundColor: level.cor }}
                />
                <div>
                  <p className={`font-bold ${isDark ? "text-white" : "text-zinc-900"}`}>{level.nome}</p>
                  <p className={`text-sm ${isDark ? "text-white/60" : "text-zinc-500"}`}>
                    {level.minPontos} pontos minimos
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div className="text-right">
                  <p className={`text-sm font-semibold ${isDark ? "text-white/80" : "text-zinc-700"}`}>
                    {level.descricao}
                  </p>
                  <p className={`text-sm ${isDark ? "text-white/50" : "text-zinc-500"}`}>
                    Recompensa: {(() => {
                      if (!level.recompensaId) return "Nenhuma";
                      const recompensaAssociada = recompensas.find((r) => r.id === level.recompensaId);
                      return recompensaAssociada?.nome || "Associacao invalida";
                    })()}
                  </p>
                </div>

                <button
                  onClick={() => setLevelEditandoRecompensas(level)}
                  className={`min-h-11 min-w-11 grid place-items-center rounded-xl p-2 ${isDark ? "hover:bg-white/10" : "hover:bg-zinc-100"}`}
                >
                  <Gift className="h-4 w-4 text-blue-500" />
                </button>
                <button
                  onClick={() => removerLevel(level.id)}
                  className={`min-h-11 min-w-11 grid place-items-center rounded-xl p-2 ${isDark ? "hover:bg-white/10" : "hover:bg-zinc-100"}`}
                >
                  <Trash2 className="h-4 w-4 text-red-500" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {colorPickerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 backdrop-blur-sm">
          <div className={`w-full max-w-sm rounded-2xl border p-5 ${isDark ? "border-white/10 bg-zinc-950 text-white" : "border-zinc-200 bg-white text-zinc-900"}`}>
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h4 className="text-base font-bold">Escolha uma cor</h4>
                <p className={`text-sm ${isDark ? "text-white/60" : "text-zinc-500"}`}>
                  Selecione uma opcao padrao para o nivel.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setColorPickerOpen(false)}
                className={`min-h-11 min-w-11 grid place-items-center rounded-xl p-2 ${isDark ? "hover:bg-white/10" : "hover:bg-zinc-100"}`}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-4 gap-3">
              {levelColorOptions.map((option) => {
                const selected = novoLevel.cor === option.valor;
                return (
                  <button
                    key={option.valor}
                    type="button"
                    onClick={() => selecionarCorNovoNivel(option.valor)}
                    className={`flex flex-col items-center gap-2 rounded-2xl border px-2 py-3 transition ${selected ? (isDark ? "border-white/40 bg-white/10" : "border-zinc-400 bg-zinc-50") : (isDark ? "border-white/10 hover:border-white/20" : "border-zinc-200 hover:border-zinc-300")}`}
                  >
                    <span
                      className="flex h-9 w-9 items-center justify-center rounded-full border border-black/10"
                      style={{ backgroundColor: option.valor }}
                    >
                      {selected && <Check className="h-4 w-4 text-white" />}
                    </span>
                    <span className={`text-[11px] font-semibold ${isDark ? "text-white/80" : "text-zinc-700"}`}>
                      {option.nome}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Modal para Associar Recompensas ao Nivel */}
      {levelEditandoRecompensas && (
        <div className={`fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center ${isDark ? "" : ""}`}>
          <div className={`relative rounded-2xl border p-4 sm:p-5 max-w-lg w-full mx-4 ${isDark ? "border-white/10 bg-white/5" : "border-zinc-200 bg-white"}`}>
            <div className="flex items-center justify-between mb-4">
              <h3 className={`text-lg font-bold ${isDark ? "text-white" : "text-zinc-900"}`}>
                <Gift className="inline h-5 w-5 mr-2" />
                Recompensas para nivel {levelEditandoRecompensas.nome}
              </h3>
              <button
                onClick={() => setLevelEditandoRecompensas(null)}
                className={`min-h-11 min-w-11 grid place-items-center rounded-xl p-2 ${isDark ? "hover:bg-white/10" : "hover:bg-zinc-100"}`}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className={`mb-4 text-sm ${isDark ? "text-white/70" : "text-zinc-600"}`}>
              Selecione UMA recompensa que sera automaticamente oferecida aos clientes quando atingem este nivel.
            </p>

            {carregandoRecompensas ? (
              <div className={`rounded-xl border p-8 text-center ${isDark ? "border-white/10" : "border-zinc-200"}`}>
                <div className="flex flex-col items-center gap-2">
                  <RefreshCw className="h-6 w-6 animate-spin text-zinc-400" />
                  <p className={`text-sm ${isDark ? "text-white/70" : "text-zinc-700"}`}>
                    Carregando recompensas...
                  </p>
                </div>
              </div>
            ) : recompensas.length === 0 ? (
              <div className={`rounded-xl border p-4 text-center ${isDark ? "border-white/10" : "border-zinc-200"}`}>
                <Package className="mx-auto mb-2 h-8 w-8 text-zinc-400" />
                <p className={`text-sm ${isDark ? "text-white/70" : "text-zinc-700"}`}>
                  Nenhuma recompensa configurada
                </p>
                <p className={`text-sm ${isDark ? "text-white/50" : "text-zinc-500"}`}>
                  Crie recompensas primeiro na aba “Recompensas”
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {recompensas.map(recompensa => (
                  <div
                    key={recompensa.id}
                    onClick={() => {
                      // Se clicar na mesma recompensa, desmarca (null)
                      const newRecompensaId = levelEditandoRecompensas.recompensaId === recompensa.id ? null : recompensa.id;
                      setLevelEditandoRecompensas({...levelEditandoRecompensas, recompensaId: newRecompensaId});
                    }}
                    className={`flex items-center justify-between rounded-xl border p-3 cursor-pointer transition ${isDark ? "border-white/10 hover:border-white/30" : "border-zinc-200 hover:border-zinc-300"} ${levelEditandoRecompensas.recompensaId === recompensa.id ? (isDark ? "bg-blue-500/20 border-blue-500/30" : "bg-blue-50 border-blue-200") : ""}`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`h-4 w-4 rounded-full border flex items-center justify-center ${levelEditandoRecompensas.recompensaId === recompensa.id ? (isDark ? "border-blue-300 bg-blue-500" : "border-blue-400 bg-blue-500") : (isDark ? "border-white/30" : "border-zinc-300")}`}>
                        {levelEditandoRecompensas.recompensaId === recompensa.id && (
                          <div className={`h-2 w-2 rounded-full ${isDark ? "bg-white" : "bg-white"}`} />
                        )}
                      </div>
                      <div>
                        <p className={`text-sm font-semibold ${levelEditandoRecompensas.recompensaId === recompensa.id ? (isDark ? "text-blue-300" : "text-blue-700") : (isDark ? "text-white" : "text-zinc-900")}`}>
                          {recompensa.nome}
                        </p>
                        <p className={`text-sm ${levelEditandoRecompensas.recompensaId === recompensa.id ? (isDark ? "text-blue-300/80" : "text-blue-600") : (isDark ? "text-white/50" : "text-zinc-500")}`}>
                          {recompensa.tipo === "DESCONTO_PERCENTUAL" && `${recompensa.descontoPercentual}% de desconto`}
                          {recompensa.tipo === "DESCONTO_VALOR_FIXO" && `R$ ${recompensa.descontoValorFixo} de desconto`}
                          {recompensa.tipo === "PRODUTO_GRATIS" && `Produto gratis`}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`text-sm ${levelEditandoRecompensas.recompensaId === recompensa.id ? (isDark ? "text-blue-300" : "text-blue-600") : (isDark ? "text-white/60" : "text-zinc-500")}`}>
                        {recompensa.valorPontos} pontos
                      </span>
                    </div>
                  </div>
                ))}
                <div
                  onClick={() => setLevelEditandoRecompensas({...levelEditandoRecompensas, recompensaId: null})}
                  className={`flex items-center justify-center rounded-xl border p-3 cursor-pointer transition ${isDark ? "border-white/10 hover:border-white/30" : "border-zinc-200 hover:border-zinc-300"} ${levelEditandoRecompensas.recompensaId === null ? (isDark ? "bg-red-500/20 border-red-500/30" : "bg-red-50 border-red-200") : ""}`}
                >
                  <X className={`h-4 w-4 mr-2 ${levelEditandoRecompensas.recompensaId === null ? (isDark ? "text-red-300" : "text-red-600") : (isDark ? "text-white/50" : "text-zinc-500")}`} />
                  <span className={`text-sm ${levelEditandoRecompensas.recompensaId === null ? (isDark ? "text-red-300" : "text-red-700") : (isDark ? "text-white/70" : "text-zinc-600")}`}>
                    Nenhuma recompensa
                  </span>
                </div>
              </div>
            )}

            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setLevelEditandoRecompensas(null)}
                className={`rounded-xl px-4 py-2 font-bold ${isDark ? "text-white/70 hover:text-white/90" : "text-zinc-600 hover:text-zinc-800"}`}
              >
                Cancelar
              </button>
              <button
                onClick={() => salvarRecompensasLevel(levelEditandoRecompensas.id, levelEditandoRecompensas.recompensaId)}
                className="rounded-xl bg-brand-600 hover:bg-brand-500 px-4 py-2 font-bold text-white"
              >
                Salvar Associacao
              </button>
            </div>
          </div>
        </div>
      )}

      </div>
        </>
      ) : (
        <>
          {/* Conteudo da aba Recompensas */}
          {formRecompensaAberto && (
          <div className={`rounded-2xl border p-4 sm:p-5 ${isDark ? "border-white/10 bg-white/5" : "border-zinc-200 bg-white"}`}>
            <h3 className={`mb-4 flex items-center gap-2 text-lg font-bold ${isDark ? "text-white" : "text-zinc-900"}`}>
              {editingRecompensa ? <Edit className="h-5 w-5" /> : <Plus className="h-5 w-5" />}
              {editingRecompensa ? "Editar Recompensa" : "Nova Recompensa"}
            </h3>

            <div className={`mb-5 rounded-2xl border p-4 ${isDark ? "border-brand-500/20 bg-brand-500/10" : "border-brand-200 bg-brand-50"}`}>
              <p className={`text-sm font-semibold ${isDark ? "text-brand-200" : "text-brand-800"}`}>
                Dica de configuracao
              </p>
              <p className={`mt-2 text-sm ${isDark ? "text-white/70" : "text-zinc-700"}`}>
                Desconto percentual funciona bem para beneficios leves, desconto fixo ajuda em campanhas promocionais
                e produto gratis e ideal para brindes. Depois de criar a recompensa, volte para a aba de configuracao
                e associe ela a um nivel.
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className={`block text-sm font-semibold mb-2 ${isDark ? "text-white/80" : "text-zinc-700"}`}>
                  Nome da Recompensa *
                </label>
                <input
                  type="text"
                  placeholder="Ex: 10% de desconto"
                  aria-label="Nome" value={novaRecompensa.nome}
                  onChange={(e) => setNovaRecompensa({...novaRecompensa, nome: e.target.value})}
                  className={`w-full rounded-xl border px-4 py-3 ${isDark ? "border-white/10 bg-white/5 text-white" : "border-zinc-200 bg-white text-zinc-900"}`}
                />
              </div>

              <div>
                <label className={`block text-sm font-semibold mb-2 ${isDark ? "text-white/80" : "text-zinc-700"}`}>
                  Tipo *
                </label>
                <select
                  aria-label="Tipo de recompensa" value={novaRecompensa.tipo}
                  onChange={(e) => setNovaRecompensa({...novaRecompensa, tipo: e.target.value})}
                  className={`w-full rounded-xl border px-4 py-3 ${isDark ? "border-white/10 bg-white/5 text-white" : "border-zinc-200 bg-white text-zinc-900"}`}
                >
                  <option value="DESCONTO_PERCENTUAL">Desconto Percentual</option>
                  <option value="DESCONTO_VALOR_FIXO">Desconto Valor Fixo</option>
                  <option value="PRODUTO_GRATIS">Produto Gratis</option>
                </select>
              </div>

              <div>
                <label className={`block text-sm font-semibold mb-2 ${isDark ? "text-white/80" : "text-zinc-700"}`}>
                  Pontos Necessarios *
                </label>
                <input
                  type="number"
                  min="1"
                  aria-label="Pontos para resgate" value={novaRecompensa.valorPontos}
                  onChange={(e) => setNovaRecompensa({...novaRecompensa, valorPontos: parseInt(e.target.value) || 1})}
                  className={`w-full rounded-xl border px-4 py-3 ${isDark ? "border-white/10 bg-white/5 text-white" : "border-zinc-200 bg-white text-zinc-900"}`}
                />
              </div>

              {novaRecompensa.tipo === "DESCONTO_PERCENTUAL" && (
                <div>
                  <label className={`block text-sm font-semibold mb-2 ${isDark ? "text-white/80" : "text-zinc-700"}`}>
                    Desconto (%) *
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min="1"
                      max="100"
                      step="0.01"
                      placeholder="10"
                      value={novaRecompensa.descontoPercentual || ""}
                      onChange={(e) => setNovaRecompensa({...novaRecompensa, descontoPercentual: e.target.value ? parseFloat(e.target.value) : null})}
                      className={`w-full rounded-xl border px-4 py-3 pl-10 ${isDark ? "border-white/10 bg-white/5 text-white" : "border-zinc-200 bg-white text-zinc-900"}`}
                    />
                    <Percent className="absolute left-3 top-3.5 h-5 w-5 text-zinc-400" />
                  </div>
                </div>
              )}

              {novaRecompensa.tipo === "DESCONTO_VALOR_FIXO" && (
                <div>
                  <label className={`block text-sm font-semibold mb-2 ${isDark ? "text-white/80" : "text-zinc-700"}`}>
                    Valor do Desconto (R$) *
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      placeholder="5.00"
                      value={novaRecompensa.descontoValorFixo || ""}
                      onChange={(e) => setNovaRecompensa({...novaRecompensa, descontoValorFixo: e.target.value ? parseFloat(e.target.value) : null})}
                      className={`w-full rounded-xl border px-4 py-3 pl-10 ${isDark ? "border-white/10 bg-white/5 text-white" : "border-zinc-200 bg-white text-zinc-900"}`}
                    />
                    <DollarSign className="absolute left-3 top-3.5 h-5 w-5 text-zinc-400" />
                  </div>
                </div>
              )}

              {novaRecompensa.tipo === "PRODUTO_GRATIS" && (
                <div>
                  <label className={`block text-sm font-semibold mb-2 ${isDark ? "text-white/80" : "text-zinc-700"}`}>
                    Produto Gratis *
                  </label>
                  {carregandoProdutos ? (
                    <div className={`w-full rounded-xl border px-4 py-3 ${isDark ? "border-white/10 bg-white/5" : "border-zinc-200 bg-white"}`}>
                      <div className="flex items-center gap-2">
                        <div className={`h-4 w-4 animate-spin rounded-full border-2 ${isDark ? "border-white/20 border-t-white/60" : "border-zinc-200 border-t-zinc-600"}`}></div>
                        <span className={`text-sm ${isDark ? "text-white/60" : "text-zinc-500"}`}>Carregando produtos...</span>
                      </div>
                    </div>
                  ) : produtos.length === 0 ? (
                    <div className={`w-full rounded-xl border px-4 py-3 ${isDark ? "border-white/10 bg-white/5" : "border-zinc-200 bg-white"}`}>
                      <div className="flex flex-col gap-1">
                        <input
                          type="number"
                          min="1"
                          placeholder="ID do produto"
                          value={novaRecompensa.produtoId || ""}
                          onChange={(e) => setNovaRecompensa({...novaRecompensa, produtoId: e.target.value ? parseInt(e.target.value) : null})}
                          className={`w-full bg-transparent ${isDark ? "text-white placeholder-white/30" : "text-zinc-900 placeholder-zinc-400"}`}
                        />
                        <p className={`text-sm ${isDark ? "text-amber-300/70" : "text-amber-600"}`}>
                          Nenhum produto encontrado. Insira o ID manualmente.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <select
                      value={novaRecompensa.produtoId || ""}
                      onChange={(e) => setNovaRecompensa({...novaRecompensa, produtoId: e.target.value ? parseInt(e.target.value) : null})}
                      className={`w-full rounded-xl border px-4 py-3 ${isDark ? "border-white/10 bg-white/5 text-white" : "border-zinc-200 bg-white text-zinc-900"}`}
                    >
                      <option value="">Selecione um produto</option>
                      {produtos.map(produto => (
                        <option key={produto.id} value={produto.id}>
                          {produto.nome} - R$ {produto.preco?.toFixed(2) || '0.00'}
                        </option>
                      ))}
                    </select>
                  )}
                  <p className={`mt-1 text-sm ${isDark ? "text-white/50" : "text-zinc-500"}`}>
                    Produto que sera dado como brinde ao cliente
                  </p>
                </div>
              )}

              <div>
                <label className={`block text-sm font-semibold mb-2 ${isDark ? "text-white/80" : "text-zinc-700"}`}>
                  Descricao
                </label>
                <textarea
                  placeholder="Descrição da recompensa"
                  aria-label="Descrição" value={novaRecompensa.descricao}
                  onChange={(e) => setNovaRecompensa({...novaRecompensa, descricao: e.target.value})}
                  rows="2"
                  className={`w-full rounded-xl border px-4 py-3 ${isDark ? "border-white/10 bg-white/5 text-white" : "border-zinc-200 bg-white text-zinc-900"}`}
                />
              </div>

              <div>
                <label className={`block text-sm font-semibold mb-2 ${isDark ? "text-white/80" : "text-zinc-700"}`}>
                  Estoque (0 = ilimitado)
                </label>
                <input
                  type="number"
                  min="0"
                  aria-label="Estoque da recompensa" value={novaRecompensa.estoque}
                  onChange={(e) => setNovaRecompensa({...novaRecompensa, estoque: parseInt(e.target.value) || 0})}
                  className={`w-full rounded-xl border px-4 py-3 ${isDark ? "border-white/10 bg-white/5 text-white" : "border-zinc-200 bg-white text-zinc-900"}`}
                />
              </div>

              <div>
                <label className={`block text-sm font-semibold mb-2 ${isDark ? "text-white/80" : "text-zinc-700"}`}>
                  Data Inicio (opcional)
                </label>
                <input
                  type="datetime-local"
                  aria-label="Início da validade" value={novaRecompensa.dataInicio}
                  onChange={(e) => handleDataChange("dataInicio", e.target.value)}
                  className={`w-full rounded-xl border px-4 py-3 ${isDark ? "border-white/10 bg-white/5 text-white" : "border-zinc-200 bg-white text-zinc-900"}`}
                />
              </div>

              <div>
                <label className={`block text-sm font-semibold mb-2 ${isDark ? "text-white/80" : "text-zinc-700"}`}>
                  Data Fim (opcional)
                </label>
                <input
                  type="datetime-local"
                  aria-label="Fim da validade" value={novaRecompensa.dataFim}
                  onChange={(e) => handleDataChange("dataFim", e.target.value)}
                  className={`w-full rounded-xl border px-4 py-3 ${isDark ? "border-white/10 bg-white/5 text-white" : "border-zinc-200 bg-white text-zinc-900"}`}
                />
              </div>

              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="ativo"
                    checked={novaRecompensa.ativo}
                    onChange={(e) => setNovaRecompensa({...novaRecompensa, ativo: e.target.checked})}
                    className="h-4 w-4 rounded border-zinc-300"
                  />
                  <label htmlFor="ativo" className={`text-sm ${isDark ? "text-white/80" : "text-zinc-700"}`}>
                    Recompensa ativa
                  </label>
                </div>
                {editingRecompensa && (
                  <button
                    onClick={cancelarEdicao}
                    className="rounded-xl px-4 py-2 text-sm font-bold text-red-500 hover:bg-red-500/10"
                  >
                    Cancelar
                  </button>
                )}
              </div>
            </div>
            <div className="flex flex-wrap gap-2 mt-5"><button className="dw-button dw-button-primary" onClick={salvarRecompensa} disabled={salvandoRecompensa}>{salvandoRecompensa ? "Salvando…" : editingRecompensa ? "Salvar recompensa" : "Criar recompensa"}</button><button className="dw-button" onClick={cancelarEdicao}>Voltar às recompensas</button></div>
          </div>

          )}
          {/* Lista de Recompensas */}
          <div className={`rounded-2xl border p-4 sm:p-5 ${isDark ? "border-white/10 bg-white/5" : "border-zinc-200 bg-white"}`}>
            <h3 className={`mb-4 flex items-center gap-2 text-lg font-bold ${isDark ? "text-white" : "text-zinc-900"}`}>
              <Gift className="h-5 w-5" />
              Recompensas Configuradas
            </h3>

            {recompensas.length === 0 ? (
              <div className={`rounded-xl border p-8 text-center ${isDark ? "border-white/10" : "border-zinc-200"}`}>
                <Package className="mx-auto mb-4 h-12 w-12 text-zinc-400" />
                <p className={`font-bold ${isDark ? "text-white" : "text-zinc-900"}`}>Nenhuma recompensa criada</p>
                <p className={`text-sm ${isDark ? "text-white/60" : "text-zinc-500"}`}>
                  Crie sua primeira recompensa para clientes resgatarem com pontos
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {recompensas.map((recompensa) => (
                  <div
                    key={recompensa.id}
                    className={`rounded-xl border p-4 ${isDark ? "border-white/10 bg-white/5" : "border-zinc-200 bg-white"}`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-3">
                          <div className={`h-10 w-10 rounded-full flex items-center justify-center ${recompensa.ativo ? (isDark ? "bg-emerald-500/20" : "bg-emerald-100") : (isDark ? "bg-red-500/20" : "bg-red-100")}`}>
                            {recompensa.tipo === "DESCONTO_PERCENTUAL" && <Percent className={`h-5 w-5 ${recompensa.ativo ? (isDark ? "text-emerald-300" : "text-emerald-600") : (isDark ? "text-red-300" : "text-red-600")}`} />}
                            {recompensa.tipo === "DESCONTO_VALOR_FIXO" && <DollarSign className={`h-5 w-5 ${recompensa.ativo ? (isDark ? "text-emerald-300" : "text-emerald-600") : (isDark ? "text-red-300" : "text-red-600")}`} />}
                            {recompensa.tipo === "PRODUTO_GRATIS" && <Package className={`h-5 w-5 ${recompensa.ativo ? (isDark ? "text-emerald-300" : "text-emerald-600") : (isDark ? "text-red-300" : "text-red-600")}`} />}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <p className={`font-bold ${isDark ? "text-white" : "text-zinc-900"}`}>{recompensa.nome}</p>
                              <span className={`rounded-full px-2 py-0.5 text-sm font-bold ${recompensa.ativo ? (isDark ? "bg-emerald-500/20 text-emerald-300" : "bg-emerald-100 text-emerald-700") : (isDark ? "bg-red-500/20 text-red-300" : "bg-red-100 text-red-700")}`}>
                                {recompensa.ativo ? "Ativa" : "Inativa"}
                              </span>
                            </div>
                            <p className={`text-sm ${isDark ? "text-white/60" : "text-zinc-500"}`}>
                              {recompensa.tipo === "DESCONTO_PERCENTUAL" && `${recompensa.descontoPercentual}% de desconto`}
                              {recompensa.tipo === "DESCONTO_VALOR_FIXO" && `R$ ${recompensa.descontoValorFixo} de desconto`}
                              {recompensa.tipo === "PRODUTO_GRATIS" && `Produto gratis (ID: ${recompensa.produtoId})`}
                            </p>
                            <p className={`text-sm ${isDark ? "text-white/50" : "text-zinc-400"}`}>
                              {recompensa.descricao}
                            </p>
                          </div>
                        </div>
                        <div className="mt-3 flex flex-wrap gap-4">
                          <div className="flex items-center gap-2">
                            <Star className="h-4 w-4 text-amber-500" />
                            <span className={`text-sm ${isDark ? "text-white/70" : "text-zinc-600"}`}>
                              {recompensa.valorPontos} pontos
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Package className="h-4 w-4 text-blue-500" />
                            <span className={`text-sm ${isDark ? "text-white/70" : "text-zinc-600"}`}>
                              Estoque: {recompensa.estoque === 0 ? "Ilimitado" : `${recompensa.estoqueUtilizado || 0}/${recompensa.estoque}`}
                            </span>
                          </div>
                          {recompensa.dataInicio && (
                            <div className="flex items-center gap-2">
                              <Calendar className="h-4 w-4 text-brand-500" />
                              <span className={`text-sm ${isDark ? "text-white/70" : "text-zinc-600"}`}>
                                {new Date(recompensa.dataInicio).toLocaleDateString()}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          aria-label={`Editar ${recompensa.nome}`} onClick={() => editarRecompensa(recompensa)}
                          className={`min-h-11 min-w-11 grid place-items-center rounded-xl p-2 ${isDark ? "hover:bg-white/10" : "hover:bg-zinc-100"}`}
                        >
                          <Edit className="h-4 w-4 text-blue-500" />
                        </button>
                        <button
                          aria-label={`${recompensa.ativo ? "Pausar" : "Ativar"} ${recompensa.nome}`} onClick={() => toggleStatusRecompensa(recompensa.id, recompensa.ativo)}
                          className={`min-h-11 min-w-11 grid place-items-center rounded-xl p-2 ${isDark ? "hover:bg-white/10" : "hover:bg-zinc-100"}`}
                        >
                          {recompensa.ativo ? <X className="h-4 w-4 text-red-500" /> : <Check className="h-4 w-4 text-emerald-500" />}
                        </button>
                        <button
                          aria-label={`Excluir ${recompensa.nome}`} onClick={() => excluirRecompensa(recompensa.id)}
                          className={`min-h-11 min-w-11 grid place-items-center rounded-xl p-2 ${isDark ? "hover:bg-white/10" : "hover:bg-zinc-100"}`}
                        >
                          <Trash2 className="h-4 w-4 text-red-500" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </Workspace>
  );
};

export default GerenciarFidelidade;




