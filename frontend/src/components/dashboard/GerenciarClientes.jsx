import { Workspace, PageHeading, Metrics, EmptyState } from "./DashboardUI";
import { apiFetch as fetch } from "../../context/http.js";
import { API_BASE_URL } from "../../config/apiConfig.js";
import { useEffect, useMemo, useState } from "react";

import { Search, RefreshCw } from "lucide-react";

const API_URL = API_BASE_URL || "";
// A API devolve o nome em nomeCompleto; nome fica como reserva.
const nomeDe = c => c.nomeCompleto || c.nome || "";

const GerenciarClientes = ({ empresaId, isDark = true }) => {
  const [busca, setBusca] = useState("");
  const [ordem, setOrdem] = useState("nome");
  const [pagina, setPagina] = useState(1);
  const [clientes, setClientes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState("");
  const [migrando, setMigrando] = useState(false);
  const [msgInfo, setMsgInfo] = useState("");

  useEffect(() => {
    if (empresaId) {
      fetchClientes();
    } else {
      setLoading(false);
      setErro("Nenhuma empresa selecionada.");
    }
  }, [empresaId]);

  const resumo = useMemo(() => {
    const totalClientes = clientes.length;
    const totalPedidos = clientes.reduce(
      (acc, cliente) => acc + Number(cliente.totalPedidos || 0),
      0
    );
    const totalGasto = clientes.reduce(
      (acc, cliente) => acc + Number(cliente.totalGasto || 0),
      0
    );

    return { totalClientes, totalPedidos, totalGasto };
  }, [clientes]);

  const migrarClientes = async () => {
    setMigrando(true);
    setMsgInfo("");
    setErro("");
    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`${API_URL}/empresas/${empresaId}/clientes/migrar`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Falha na migração");
      const text = await res.text();
      setMsgInfo(text);
      fetchClientes();
    } catch (err) {
      setErro("Erro ao migrar clientes: " + err.message);
    } finally {
      setMigrando(false);
    }
  };

  const formatCurrency = (value) => {
    const number = Number(value || 0);
    return number.toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
    });
  };

  const fetchClientes = async () => {
    try {
      setLoading(true);
      setErro("");
      const token = localStorage.getItem("token");

      const res = await fetch(`${API_URL}/empresas/${empresaId}/clientes`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        const text = await res.text().catch(() => "");
        throw new Error(res.status === 403
          ? "Você não tem permissão para ver os clientes. Apenas ADMIN pode acessar."
          : res.status === 404
          ? "Empresa não encontrada."
          : `Erro ao carregar clientes (${res.status})${text ? ": " + text : ""}`
        );
      }

      const data = await res.json();
      setClientes(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Erro ao buscar clientes:", err);
      setErro(err.message);
      setClientes([]);
    } finally {
      setLoading(false);
    }
  };

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLocaleLowerCase("pt-BR");
    return clientes.filter(c => [nomeDe(c), c.email, c.telefone].some(v => String(v || "").toLocaleLowerCase("pt-BR").includes(termo))).sort((a,b) => ordem === "gasto" ? Number(b.totalGasto || 0)-Number(a.totalGasto || 0) : ordem === "pedidos" ? Number(b.totalPedidos || 0)-Number(a.totalPedidos || 0) : nomeDe(a).localeCompare(nomeDe(b),"pt-BR"));
  }, [clientes, busca, ordem]);
  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / 12));
  const paginaSegura = Math.min(pagina, totalPaginas);
  const visiveis = filtrados.slice((paginaSegura-1)*12, paginaSegura*12);
  const identidade = c => <div className="dw-person"><span className="dw-avatar" aria-hidden="true">{(nomeDe(c) || "?").slice(0,1).toUpperCase()}</span><div className="min-w-0"><h3 className="font-bold">{nomeDe(c) || "Cliente"}</h3><p className="dw-muted break-all">{c.email || c.telefone || "Sem contato cadastrado"}</p></div></div>;
  return <Workspace isDark={isDark}>
    <PageHeading title="Clientes" description="Conheça quem compra com você e acompanhe o relacionamento com a loja."
      actions={<button className="dw-button" onClick={fetchClientes} disabled={loading}><RefreshCw className="h-4 w-4" />Atualizar</button>} />
    <Metrics items={[{label:"Clientes",value:resumo.totalClientes},{label:"Pedidos realizados",value:resumo.totalPedidos},{label:"Total comprado",value:formatCurrency(resumo.totalGasto)}]} />
    <div className="dw-toolbar"><label className="dw-search"><Search /><input aria-label="Buscar cliente" placeholder="Buscar por nome, e-mail ou telefone…" value={busca} onChange={e=>{setBusca(e.target.value);setPagina(1);}} /></label><select aria-label="Ordenar clientes" className="dw-select" value={ordem} onChange={e=>{setOrdem(e.target.value);setPagina(1);}}><option value="nome">Nome</option><option value="pedidos">Mais pedidos</option><option value="gasto">Maior total comprado</option></select></div>
    {msgInfo && <p role="status" className="dw-panel">{msgInfo}</p>}
    {loading ? <div className="dw-empty" role="status">Carregando clientes…</div> : erro ? <div className="dw-panel" role="alert"><p>{erro}</p><button className="dw-button mt-3" onClick={fetchClientes}>Tentar novamente</button></div> : !filtrados.length ? <EmptyState title={busca ? "Nenhum cliente com essa busca" : "Seu relacionamento começa no primeiro pedido"} description={busca ? "Tente buscar por outro nome, e-mail ou telefone." : "Os clientes que compram na loja aparecem aqui. Se já existem pedidos anteriores, importe seus clientes."} action={!clientes.length && <button className="dw-button" onClick={migrarClientes} disabled={migrando}>{migrando ? "Importando…" : "Importar clientes dos pedidos"}</button>} /> : <>
      <div className="dw-table-wrap dw-desktop-table"><table className="dw-table"><thead><tr><th>Cliente</th><th>Pedidos</th><th>Total comprado</th><th>Média por pedido</th></tr></thead><tbody>{visiveis.map(c=><tr key={c.id}><td>{identidade(c)}</td><td className="tabular-nums">{c.totalPedidos || 0}</td><td className="font-semibold tabular-nums">{formatCurrency(c.totalGasto)}</td><td className="dw-muted">{c.totalPedidos ? formatCurrency(c.totalGasto/c.totalPedidos) : "—"}</td></tr>)}</tbody></table></div>
      <div className="dw-mobile-list">{visiveis.map(c=><article key={c.id} className="dw-panel">{identidade(c)}<div className="mt-4 flex justify-between gap-3 border-t pt-3" style={{borderColor:"var(--dw-border)"}}><span className="dw-muted">{c.totalPedidos || 0} pedidos</span><strong>{formatCurrency(c.totalGasto)}</strong></div></article>)}</div>
      <div className="dw-pagination"><span>{filtrados.length} clientes · página {paginaSegura} de {totalPaginas}</span><div><button className="dw-button" disabled={paginaSegura===1} onClick={()=>setPagina(paginaSegura-1)}>Anterior</button><button className="dw-button" disabled={paginaSegura>=totalPaginas} onClick={()=>setPagina(paginaSegura+1)}>Próxima</button></div></div>
    </>}
  </Workspace>;
};
export default GerenciarClientes;
