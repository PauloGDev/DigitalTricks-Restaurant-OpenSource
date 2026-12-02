import AgendaLocal from "../components/AgendaLocal";
import { apiFetch as fetch } from "../context/http.js";
import { API_BASE_URL } from "../config/apiConfig.js";
import { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  User,
  MapPin,
  ShoppingBag,
  Plus,
  Pencil,
  X,
  LogOut,
  Phone,
  Mail,
  ChevronRight,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import PageTitle from "../context/PageTitle";
import { toast } from "react-toastify";

const API_URL = API_BASE_URL;

const formatPhone = (phone) => {
  if (!phone) return "";
  const c = phone.replace(/\D/g, "");
  if (c.length === 11) return `(${c.slice(0, 2)}) ${c.slice(2, 7)}-${c.slice(7)}`;
  if (c.length === 10) return `(${c.slice(0, 2)}) ${c.slice(2, 6)}-${c.slice(6)}`;
  return phone;
};

const formatDate = (d) => {
  if (!d) return "—";
  try {
    return new Date(d).toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  } catch {
    return "—";
  }
};

const formatMoney = (v) =>
  new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(Number(v || 0));

const STATUS_STYLE = {
  AGUARDANDO_PAGAMENTO: "text-yellow-700 bg-yellow-50 border-yellow-200",
  RECEBIDO: "text-amber-700 bg-amber-50 border-amber-200",
  EM_PREPARO: "text-orange-700 bg-orange-50 border-orange-200",
  PRONTO: "text-emerald-700 bg-emerald-50 border-emerald-200",
  SAIU_PARA_ENTREGA: "text-blue-700 bg-blue-50 border-blue-200",
  ENTREGUE: "text-zinc-500 bg-zinc-50 border-zinc-200",
  RETIRADO: "text-zinc-500 bg-zinc-50 border-zinc-200",
  CANCELADO: "text-red-700 bg-red-50 border-red-200",
};

const STATUS_LABEL = {
  AGUARDANDO_PAGAMENTO: "Aguardando Pagto.",
  RECEBIDO: "Recebido",
  EM_PREPARO: "Em Preparo",
  PRONTO: "Pronto",
  SAIU_PARA_ENTREGA: "Saiu p/ Entrega",
  ENTREGUE: "Entregue",
  RETIRADO: "Retirado",
  CANCELADO: "Cancelado",
};

/* ─────────────────────────── COMPONENT ─────────────────────────── */

export default function Perfil() {
  const { user, logout: authLogout, loadingAuth } = useAuth();
  const navigate = useNavigate();
  const token = localStorage.getItem("token");

  const [activeTab, setActiveTab] = useState("perfil");
  const [perfil, setPerfil] = useState(null);
  const [pedidos, setPedidos] = useState([]);
  const [loading, setLoading] = useState(true);

  /* Profile form */
  const [editingPerfil, setEditingPerfil] = useState(false);
  const [formPerfil, setFormPerfil] = useState({});
  const [savingPerfil, setSavingPerfil] = useState(false);

  /* ── Auth guard ── */
  useEffect(() => {
    if (!loadingAuth && !user) {
      navigate("/login", { replace: true });
    }
  }, [user, loadingAuth, navigate]);

  /* ── Data fetching ── */
  const fetchPerfil = useCallback(async () => {
    if (!token) return;
    try {
      const url = `${API_URL}/clientes/me`;
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        return;
      }
      const data = await res.json();
      const perfil = data?.perfil || {};
      setPerfil(perfil);
      setFormPerfil({
        nomeCompleto: perfil.nomeCompleto || "",
        email: data?.email || perfil.email || "",
        telefone: data?.telefone || perfil.telefone || user?.username || "",
        dataNascimento: perfil.dataNascimento || "",
      });
    } catch (e) {
      console.error("[PERFIL] Erro ao buscar perfil:", e);
    }
  }, [token, user?.username]);

  const fetchPedidos = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`${API_URL}/pedidos/me`, {
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      });
      if (!res.ok) return;
      const data = await res.json();
      setPedidos(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error("Erro ao buscar pedidos:", e);
    }
  }, [token]);

  const reloadData = useCallback(async () => {
    setLoading(true);
    await Promise.all([fetchPerfil(), fetchPedidos()]);
    setLoading(false);
  }, [fetchPerfil, fetchPedidos]);

  useEffect(() => {
    if (user) reloadData();
  }, [user, reloadData]);

  /* ── Profile save ── */
  const salvarPerfil = async () => {
    setSavingPerfil(true);
    try {
      const payload = {
        nomeCompleto: formPerfil.nomeCompleto,
        email: formPerfil.email,
        telefone: formPerfil.telefone,
        dataNascimento: formPerfil.dataNascimento,
      };
      const res = await fetch(`${API_URL}/clientes/me`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Erro ao atualizar perfil");
      toast.success("Perfil atualizado!");
      setEditingPerfil(false);
      await reloadData();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setSavingPerfil(false);
    }
  };

  const cancelPerfil = () => {
    setEditingPerfil(false);
    setFormPerfil({
      nomeCompleto: perfil?.nomeCompleto || "",
      email: perfil?.email || "",
      telefone: perfil?.telefone || "",
      dataNascimento: perfil?.dataNascimento || "",
    });
  };

  /* ── Logout ── */
  const handleLogout = () => {
    authLogout?.();
    navigate("/login", { replace: true });
  };

  /* ── Stats ── */
  const stats = useMemo(() => {
    const total = pedidos.length;
    const entregues = pedidos.filter((p) =>
      ["ENTREGUE", "RETIRADO"].includes(p.status)
    ).length;
    const cancelados = pedidos.filter((p) => p.status === "CANCELADO").length;
    // Mesma regra do Analytics: pagamento confirmado (online aprovado ou pago na entrega já concluída),
    // sem cancelados, estornos e reembolsos.
    const pago = (p) => {
      if (p.status === "CANCELADO") return false;
      if (["REEMBOLSADO", "ESTORNADO"].includes(p.statusPagamento)) return false;
      if (p.statusPagamento === "APROVADO") return true;
      return p.tipoPagamento === "PAY_ON_DELIVERY" && ["ENTREGUE", "RETIRADO"].includes(p.status);
    };
    const totalGasto = pedidos.filter(pago).reduce((acc, p) => acc + Number(p.total || 0), 0);
    return { total, entregues, cancelados, totalGasto };
  }, [pedidos]);

  /* ── Loading ── */
  if (loadingAuth || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="w-10 h-10 border-2 border-zinc-200 border-t-zinc-500 rounded-full animate-spin" />
      </div>
    );
  }

  /* ─────────────────────────── RENDER ─────────────────────────── */

  const TABS = [
    { key: "perfil", label: "Perfil", Icon: User },
    { key: "endereco", label: "Endereços", Icon: MapPin },
    { key: "pedidos", label: "Pedidos", Icon: ShoppingBag },
  ];

  return (
    <div className="min-h-screen bg-white text-zinc-900">
      <PageTitle title="Meu Perfil" />

      {/* ── Header ── */}
      <div className="border-b border-zinc-200 pt-20 pb-6">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-extrabold">Meu Perfil</h1>
              <p className="mt-1 text-sm text-zinc-500">
                Gerencie seus dados, endereços e pedidos
              </p>
            </div>
            <div className="hidden sm:flex items-center gap-3">
              <button
                onClick={() => navigate(-1)}
                className="rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-2 text-sm font-semibold text-zinc-700 hover:bg-white/10 transition"
              >
                Voltar
              </button>
              <button
                onClick={handleLogout}
                className="inline-flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-500/15 transition"
              >
                <LogOut className="h-4 w-4" />
                Sair
              </button>
            </div>
          </div>

          {/* Stats */}
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: "Total de pedidos", value: stats.total },
              { label: "Entregues", value: stats.entregues, tone: "emerald" },
              { label: "Cancelados", value: stats.cancelados, tone: "red" },
              { label: "Total gasto", value: formatMoney(stats.totalGasto) },
            ].map((s, i) => (
              <div
                key={i}
                className={`rounded-2xl border p-4 ${
                  s.tone === "emerald"
                    ? "border-emerald-200 bg-emerald-50"
                    : s.tone === "red"
                    ? "border-red-200 bg-red-50"
                    : "border-zinc-200 bg-zinc-50"
                }`}
              >
                <div className={`text-xs font-bold uppercase tracking-[0.12em] ${
                  s.tone === "emerald" ? "text-emerald-700" :
                  s.tone === "red" ? "text-red-700" : "text-zinc-900/35"
                }`}>
                  {s.label}
                </div>
                <div className="mt-2 text-xl font-extrabold sm:text-2xl">{s.value}</div>
              </div>
            ))}
          </div>

          {/* Tabs */}
          <div className="mt-4 flex gap-2">
            {TABS.map(({ key, label, Icon }) => (
              <button
                key={key}
                onClick={() => { setActiveTab(key); setModalEndereco(null); }}
                className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-bold transition-all ${
                  activeTab === key
                    ? "bg-gradient-to-r from-brand-600 to-brand-700 text-zinc-900 shadow-[0_12px_28px_rgba(124,92,255,0.25)]"
                    : "border border-zinc-200 bg-zinc-50 text-zinc-900/70 hover:bg-white/10"
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── Content ── */}
      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
        {/* ═══════ PERFIL ═══════ */}
        {activeTab === "perfil" && (
          <div className="rounded-[28px] border border-zinc-200 bg-zinc-50 p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-extrabold">Dados pessoais</h2>
              {!editingPerfil && (
                <button
                  onClick={() => setEditingPerfil(true)}
                  className="inline-flex items-center gap-2 rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-2 text-sm font-bold text-zinc-900/70 hover:bg-white/10 transition"
                >
                  <Pencil className="h-4 w-4" /> Editar
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {/* Nome */}
              <div className="sm:col-span-2">
                <label className="text-[11px] font-bold uppercase tracking-[0.12em] text-zinc-400">Nome completo</label>
                {editingPerfil ? (
                  <input
                    type="text"
                    value={formPerfil.nomeCompleto || ""}
                    onChange={(e) => setFormPerfil({ ...formPerfil, nomeCompleto: e.target.value })}
                    className="mt-1 w-full rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-900 outline-none placeholder:text-zinc-900/25 focus:border-brand-400 focus:ring-2 focus:ring-brand-500/20"
                  />
                ) : (
                  <div className="mt-1 rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-700">
                    {perfil?.nomeCompleto || "—"}
                  </div>
                )}
              </div>

              {/* Email */}
              <div>
                <label className="text-[11px] font-bold uppercase tracking-[0.12em] text-zinc-400">E-mail</label>
                {editingPerfil ? (
                  <input
                    type="email"
                    value={formPerfil.email || ""}
                    onChange={(e) => setFormPerfil({ ...formPerfil, email: e.target.value })}
                    className="mt-1 w-full rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-900 outline-none placeholder:text-zinc-900/25 focus:border-brand-400 focus:ring-2 focus:ring-brand-500/20"
                  />
                ) : (
                  <div className="mt-1 rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-700 flex items-center gap-2">
                    <Mail className="h-4 w-4 text-zinc-900/25" />
                    {perfil?.email || "—"}
                  </div>
                )}
              </div>

              {/* Telefone */}
              <div>
                <label className="text-[11px] font-bold uppercase tracking-[0.12em] text-zinc-400">Telefone</label>
                <div className="mt-1 rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-700 flex items-center gap-2">
                  <Phone className="h-4 w-4 text-zinc-900/25" />
                  {formatPhone(perfil?.telefone || user?.username)}
                </div>
              </div>

              {/* Data Nasc */}
              <div>
                <label className="text-[11px] font-bold uppercase tracking-[0.12em] text-zinc-400">Data de nascimento</label>
                {editingPerfil ? (
                  <input
                    type="date"
                    value={formPerfil.dataNascimento || ""}
                    onChange={(e) => setFormPerfil({ ...formPerfil, dataNascimento: e.target.value })}
                    className="mt-1 w-full rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-900 outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-500/20"
                  />
                ) : (
                  <div className="mt-1 rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-700">
                    {formatDate(perfil?.dataNascimento)}
                  </div>
                )}
              </div>
            </div>

            {editingPerfil && (
              <div className="mt-5 flex items-center gap-3">
                <button
                  onClick={salvarPerfil}
                  disabled={savingPerfil}
                  className="rounded-2xl bg-gradient-to-r from-brand-600 to-brand-700 px-5 py-2.5 text-sm font-bold text-zinc-900 disabled:opacity-50 shadow-[0_12px_28px_rgba(124,92,255,0.25)] transition"
                >
                  {savingPerfil ? "Salvando..." : "Salvar"}
                </button>
                <button
                  onClick={cancelPerfil}
                  className="rounded-2xl border border-zinc-200 bg-zinc-50 px-5 py-2.5 text-sm font-bold text-zinc-900/70 hover:bg-white/10 transition"
                >
                  Cancelar
                </button>
              </div>
            )}
          </div>
        )}

        {activeTab === "endereco" && <AgendaLocal />}

        {/* ═══════ PEDIDOS ═══════ */}
        {activeTab === "pedidos" && (
          <div>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-extrabold">Histórico de pedidos</h2>
              <span className="text-sm text-zinc-500">{pedidos.length} pedido(s)</span>
            </div>

            {pedidos.length === 0 ? (
              <div className="rounded-[28px] border border-zinc-200 bg-zinc-50 p-10 text-center">
                <ShoppingBag className="mx-auto h-10 w-10 text-zinc-900/20" />
                <p className="mt-3 text-sm text-zinc-500">Nenhum pedido realizado</p>
              </div>
            ) : (
              <div className="space-y-3">
                {[...pedidos].sort((a, b) => new Date(b.data) - new Date(a.data)).map((p) => {
                  const style = STATUS_STYLE[p.status] || "text-zinc-500 bg-white/10 border-zinc-200";
                  const label = STATUS_LABEL[p.status] || p.status || "—";
                  return (
                    <div
                      key={p.id}
                      className="rounded-[28px] border border-zinc-200 bg-zinc-50 p-5 transition hover:bg-white/[0.06]"
                    >
                      <div className="flex items-center justify-between gap-4">
                        {/* Left */}
                        <div className="flex items-center gap-4">
                          <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-brand-600 to-brand-700 text-zinc-900 grid place-items-center text-sm font-black shadow-[0_10px_24px_rgba(124,92,255,0.28)] shrink-0">
                            #{p.id}
                          </div>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm font-bold">
                                {(p.itens || []).length} itens</p>
                              <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-bold ${style}`}>{label}</span>
                            </div>
                            <p className="mt-1 text-xs text-zinc-500">
                              {formatDate(p.data)} • {formatMoney(p.total || 0)}
                            </p>
                          </div>
                        </div>

                        {/* Right */}
                        <div className="shrink-0">
                          <ChevronRight className="h-5 w-5 text-zinc-900/20" />
                        </div>
                      </div>

                      {/* Items */}
                      {(p.itens || []).length > 0 && (
                        <div className="mt-3 pt-3 border-t border-white/5">
                          <p className="text-xs text-zinc-500 mb-2">Itens do pedido</p>
                          <div className="flex flex-wrap gap-1.5">
                            {(p.itens || []).map((it, i) => (
                              <span key={i} className="text-xs bg-zinc-50 rounded-full px-2.5 py-1 text-zinc-900/60">
                                {it.quantidade}x {it.nomeProduto || it.nome || "Item"}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Mobile logout */}
      <div className="sm:hidden fixed bottom-4 right-4">
        <button
          onClick={handleLogout}
          className="inline-flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-bold text-red-700 shadow-lg"
        >
          <LogOut className="h-4 w-4" /> Sair
        </button>
      </div>
    </div>
  );
}
