import AparenciaRestaurante from "./AparenciaRestaurante.jsx";
import PropTypes from "prop-types";
import { Workspace, PageHeading } from "./DashboardUI";
import PlanoAssinatura from "./plano/PlanoAssinatura.jsx";
import PlanoBloqueado from "./plano/PlanoBloqueado.jsx";
import usePlano from "../../hooks/usePlano.js";
import { permite } from "../../utils/planos.js";
import { apiFetch as fetch } from "../../context/http.js";
import { API_BASE_URL } from "../../config/apiConfig.js";
import { useCallback, useEffect, useState } from "react";
import {
  Store,
  CreditCard,
  MapPin,
  Clock,
  Copy,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Trash2,
  ExternalLink,
  ShieldCheck,
  MessageCircle,
  Bell,
  Banknote,
} from "lucide-react";
import { useNotification } from "../../context/NotificationContext";
import WhatsAppConexao from "./WhatsAppConexao";
import NotificacoesConfig from "./NotificacoesConfig";

const API_URL = API_BASE_URL;

function getToken() {
  return localStorage.getItem("token");
}

export default function GerenciarPerfil({ isDark = true, empresaId }) {
  const plano = usePlano(empresaId);
  const { showNotification } = useNotification();
  // A aba pode vir pedida de fora (ex.: preferências pelo sino de notificações).
  const [tab, setTab] = useState(() => {
    try { const pedida = sessionStorage.getItem("geste_perfil_aba"); sessionStorage.removeItem("geste_perfil_aba"); return pedida || "geral"; } catch { return "geral"; }
  });
  useEffect(() => {
    const aoPedir = event => { if (event.detail) setTab(event.detail); try { sessionStorage.removeItem("geste_perfil_aba"); } catch { /* sem sessionStorage */ } };
    window.addEventListener("geste-perfil-aba", aoPedir);
    return () => window.removeEventListener("geste-perfil-aba", aoPedir);
  }, []);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  const [form, setForm] = useState({
    nomeFantasia: "",
    razaoSocial: "",
    cnpj: "",
    telefone: "",
    cep: "",
    logradouro: "",
    numero: "",
    bairro: "",
    cidade: "",
    uf: "",
    aceitaRetirada: true,
    aceitaDelivery: true,
    aceitaDinheiro: true,
    aceitaCreditoEntrega: true,
    aceitaDebitoEntrega: true,
    raioEntregaKm: 10,
    taxaEntregaFixa: 5.99,
    valorPorKm: 1.5,
    pedidoMinimoDelivery: 20,
    valorFreteGratis: null,
    taxaEntregaMinima: 0,
    freteGratisAteKm: 0,
    latitude: null,
    longitude: null,
  });

  const [mpStatus, setMpStatus] = useState({
    conectada: false,
    userId: null,
    temAccessToken: false,
    publicKey: null,
  });

  const [mpLoading, setMpLoading] = useState(false);
  const [mpConnectLoading, setMpConnectLoading] = useState(false);

  // Carrega dados da empresa
  useEffect(() => {
    if (!empresaId) return;
    setLoading(true);
    fetch(`${API_URL}/empresas/${empresaId}`, {
      headers: { Authorization: `Bearer ${getToken()}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) {
          setForm({
            nomeFantasia: data.nomeFantasia || "",
            razaoSocial: data.razaoSocial || "",
            cnpj: data.cnpj || "",
            telefone: data.telefone || "",
            cep: data.cep || "",
            logradouro: data.logradouro || "",
            numero: data.numero || "",
            bairro: data.bairro || "",
            cidade: data.cidade || "",
            uf: data.uf || "",
            aceitaRetirada: data.aceitaRetirada !== false,
            aceitaDelivery: data.aceitaDelivery !== false,
            aceitaDinheiro: data.aceitaDinheiro !== false,
            aceitaCreditoEntrega: data.aceitaCreditoEntrega !== false,
            aceitaDebitoEntrega: data.aceitaDebitoEntrega !== false,
            raioEntregaKm: data.raioEntregaKm ?? 10,
            taxaEntregaFixa: data.taxaEntregaFixa ?? 5.99,
            valorPorKm: data.valorPorKm ?? 1.5,
            pedidoMinimoDelivery: data.pedidoMinimoDelivery ?? 20,
            valorFreteGratis: data.valorFreteGratis ?? null,
            taxaEntregaMinima: data.taxaEntregaMinima ?? 0,
            freteGratisAteKm: data.freteGratisAteKm ?? 0,
            latitude: data.latitude ?? null,
            longitude: data.longitude ?? null,
          });
        }
      })
      .catch(() => showNotification("Erro ao carregar dados da empresa.", "error"))
      .finally(() => setLoading(false));
  }, [empresaId, showNotification]);

  // Carrega status do MercadoPago
  useEffect(() => {
    if (!empresaId) return;
    setMpLoading(true);
    fetch(`${API_URL}/empresas/${empresaId}/mp/status`, {
      headers: { Authorization: `Bearer ${getToken()}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setMpStatus(data);
      })
      .finally(() => setMpLoading(false));
  }, [empresaId]);

  const updateForm = useCallback((key, val) => {
    setForm((prev) => ({ ...prev, ...(['cep','logradouro','numero','bairro','cidade','uf'].includes(key) ? {latitude:null,longitude:null} : {}), [key]: val }));
    setDirty(true);
  }, []);

  const handleSalvar = async () => {
    if (!form.nomeFantasia) return showNotification("Nome fantasia é obrigatório.", "error");
    if (!form.cnpj) return showNotification("CNPJ é obrigatório.", "error");
    if (['raioEntregaKm','taxaEntregaFixa','valorPorKm','pedidoMinimoDelivery','taxaEntregaMinima','freteGratisAteKm'].some(key => !Number.isFinite(Number(form[key])) || Number(form[key]) < 0)) return showNotification("Use valores de entrega maiores ou iguais a zero.", "error");
    if (Number(form.freteGratisAteKm) > Number(form.raioEntregaKm)) return showNotification("O frete grátis deve ficar dentro do raio de entrega.", "error");

    setSaving(true);
    try {
      const res = await fetch(`${API_URL}/empresas/${empresaId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify(form)
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(error.message || "Erro ao atualizar empresa.");
      }
      const saved = await res.json();
      setForm(prev => ({...prev,latitude:saved.latitude ?? null,longitude:saved.longitude ?? null}));
      showNotification("Dados atualizados com sucesso!", "success");
      setDirty(false);
    } catch (e) {
      showNotification(e.message || "Erro ao salvar.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleConectarMp = async () => {
    if (!empresaId) return;
    setMpConnectLoading(true);

    try {
      const res = await fetch(`${API_URL}/empresas/${empresaId}/mp/connect`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      });

      if (!res.ok) throw new Error("Erro ao gerar URL de autorização.");

      const data = await res.json();
      if (data.url) {
        // Abre popup de OAuth
        const popupWidth = 600;
        const popupHeight = 700;
        const left = window.screen.width / 2 - popupWidth / 2;
        const top = window.screen.height / 2 - popupHeight / 2;

        const popup = window.open(
          data.url,
          "mp_oauth",
          `width=${popupWidth},height=${popupHeight},left=${left},top=${top}`
        );

        // Poll para verificar se o callback completou
        const poll = setInterval(() => {
          if (!popup || popup.closed) {
            clearInterval(poll);
            // Recarrega o status MP
            fetch(`${API_URL}/empresas/${empresaId}/mp/status`, {
              headers: { Authorization: `Bearer ${getToken()}` },
            })
              .then((r) => (r.ok ? r.json() : null))
              .then((data) => {
                if (data) {
                  setMpStatus(data);
                  if (data.conectada) {
                    showNotification("Conta MercadoPago conectada!", "success");
                  }
                }
              });
          }
        }, 1000);
      }
    } catch (e) {
      showNotification(e.message || "Erro ao conectar.", "error");
    } finally {
      setMpConnectLoading(false);
    }
  };

  const handleDesconectarMp = async () => {
    if (!empresaId) return;
    setMpConnectLoading(true);

    try {
      const res = await fetch(`${API_URL}/empresas/${empresaId}/mp/disconnect`, {
        method: "POST",
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      if (!res.ok) throw new Error("Erro ao desconectar.");

      setMpStatus({ conectada: false, userId: null, temAccessToken: false, publicKey: null });
      showNotification("Conta MercadoPago desconectada.", "success");
    } catch (e) {
      showNotification(e.message || "Erro ao desconectar.", "error");
    } finally {
      setMpConnectLoading(false);
    }
  };

  const tabs = [
    { id: "geral", label: "Dados gerais", icon: Store },
    { id: "aparencia", label: "Aparência e logotipo", icon: Store },
    { id: "plano", label: "Plano e assinatura", icon: CreditCard },
    { id: "endereco", label: "Endereço", icon: MapPin },
    { id: "entrega", label: "Entrega / Retirada", icon: Clock },
    { id: "pagamento", label: "Pagamentos", icon: CreditCard },
    { id: "whatsapp", label: "WhatsApp", icon: MessageCircle },
    { id: "notificacoes", label: "Notificações", icon: Bell },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-zinc-500" />
      </div>
    );
  }

  return (
    <Workspace isDark={isDark} className="dw-profile">
      <PageHeading title="Meu restaurante" description="Dados da loja, plano, entrega, recebimentos e conexões." />
      <div className="dw-settings-layout">
        <aside className="dw-settings-nav">
          <label className="lg:hidden dw-muted" htmlFor="perfil-secao">O que você quer configurar?</label>
          <select id="perfil-secao" className="dw-select w-full lg:hidden mt-2" value={tab} onChange={e=>setTab(e.target.value)}>{tabs.map(t=><option key={t.id} value={t.id}>{t.label}</option>)}</select>
          <nav className="hidden lg:flex flex-col gap-1" aria-label="Configurações do restaurante">{tabs.map(t=><button key={t.id} className="dw-settings-link" aria-current={tab===t.id ? "page":undefined} onClick={()=>setTab(t.id)}>{t.label}</button>)}</nav>
          <p className="dw-muted mt-4 hidden lg:block">As alterações nos dados e nas formas de atendimento precisam ser salvas. Conexões são gerenciadas separadamente.</p>
        </aside>
        <div className="min-w-0 space-y-4">
      {tab === "aparencia" && <AparenciaRestaurante key={empresaId} empresaId={empresaId} permitido={permite(plano, "TEMAS")} />}
      {/* Geral */}
      {tab === "geral" && (
        <div className={`rounded-2xl border p-4 sm:p-6 ${isDark ? "border-white/10 bg-white/[0.04]" : "border-zinc-200 bg-white"}`}>
          <h3 className={`text-lg font-extrabold ${isDark ? "text-white" : "text-zinc-900"}`}>
            Informações do restaurante
          </h3>
          <p className={`text-sm mt-1 ${isDark ? "text-white/50" : "text-zinc-500"}`}>
            Dados básicos que os clientes veem.
          </p>

          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={`text-sm font-bold ${isDark ? "text-white/80" : "text-zinc-700"}`}>
                Nome fantasia *
              </label>
              <input
                type="text"
                aria-label="Nome fantasia" value={form.nomeFantasia}
                onChange={(e) => updateForm("nomeFantasia", e.target.value)}
                className={`w-full mt-1 rounded-xl border px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-brand-500/20 ${
                  isDark ? "border-white/10 bg-white/5 text-white" : "border-zinc-200 bg-white"
                }`}
              />
            </div>
            <div>
              <label className={`text-sm font-bold ${isDark ? "text-white/80" : "text-zinc-700"}`}>
                Razão social
              </label>
              <input
                type="text"
                aria-label="Razão social" value={form.razaoSocial}
                onChange={(e) => updateForm("razaoSocial", e.target.value)}
                className={`w-full mt-1 rounded-xl border px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-brand-500/20 ${
                  isDark ? "border-white/10 bg-white/5 text-white" : "border-zinc-200 bg-white"
                }`}
              />
            </div>
            <div>
              <label className={`text-sm font-bold ${isDark ? "text-white/80" : "text-zinc-700"}`}>
                CNPJ *
              </label>
              <input
                type="text"
                aria-label="CNPJ" value={form.cnpj}
                onChange={(e) => updateForm("cnpj", e.target.value)}
                className={`w-full mt-1 rounded-xl border px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-brand-500/20 ${
                  isDark ? "border-white/10 bg-white/5 text-white" : "border-zinc-200 bg-white"
                }`}
              />
            </div>
            <div>
              <label className={`text-sm font-bold ${isDark ? "text-white/80" : "text-zinc-700"}`}>
                Telefone
              </label>
              <input
                type="text"
                aria-label="Telefone" value={form.telefone}
                onChange={(e) => updateForm("telefone", e.target.value)}
                className={`w-full mt-1 rounded-xl border px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-brand-500/20 ${
                  isDark ? "border-white/10 bg-white/5 text-white" : "border-zinc-200 bg-white"
                }`}
              />
            </div>
          </div>


        </div>
      )}

      {/* Endereço */}
      {tab === "endereco" && (
        <div className={`rounded-2xl border p-4 sm:p-6 ${isDark ? "border-white/10 bg-white/[0.04]" : "border-zinc-200 bg-white"}`}>
          <h3 className={`text-lg font-extrabold ${isDark ? "text-white" : "text-zinc-900"}`}>
            Endereço
          </h3>
          <p className={`text-sm mt-1 ${isDark ? "text-white/50" : "text-zinc-500"}`}>
            Endereço visível no seu perfil e cálculos de entrega.
          </p>

          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={`text-sm font-bold ${isDark ? "text-white/80" : "text-zinc-700"}`}>CEP</label>
              <input
                type="text"
                aria-label="CEP" value={form.cep}
                onChange={(e) => updateForm("cep", e.target.value)}
                className={`w-full mt-1 rounded-xl border px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-brand-500/20 ${isDark ? "border-white/10 bg-white/5 text-white" : "border-zinc-200 bg-white"}`}
              />
            </div>
            <div>
              <label className={`text-sm font-bold ${isDark ? "text-white/80" : "text-zinc-700"}`}>Número</label>
              <input
                type="text"
                aria-label="Número" value={form.numero}
                onChange={(e) => updateForm("numero", e.target.value)}
                className={`w-full mt-1 rounded-xl border px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-brand-500/20 ${isDark ? "border-white/10 bg-white/5 text-white" : "border-zinc-200 bg-white"}`}
              />
            </div>
            <div className="md:col-span-2">
              <label className={`text-sm font-bold ${isDark ? "text-white/80" : "text-zinc-700"}`}>Logradouro</label>
              <input
                type="text"
                aria-label="Logradouro" value={form.logradouro}
                onChange={(e) => updateForm("logradouro", e.target.value)}
                className={`w-full mt-1 rounded-xl border px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-brand-500/20 ${isDark ? "border-white/10 bg-white/5 text-white" : "border-zinc-200 bg-white"}`}
              />
            </div>
            <div>
              <label className={`text-sm font-bold ${isDark ? "text-white/80" : "text-zinc-700"}`}>Bairro</label>
              <input
                type="text"
                aria-label="Bairro" value={form.bairro}
                onChange={(e) => updateForm("bairro", e.target.value)}
                className={`w-full mt-1 rounded-xl border px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-brand-500/20 ${isDark ? "border-white/10 bg-white/5 text-white" : "border-zinc-200 bg-white"}`}
              />
            </div>
            <div>
              <label className={`text-sm font-bold ${isDark ? "text-white/80" : "text-zinc-700"}`}>Cidade</label>
              <input
                type="text"
                aria-label="Cidade" value={form.cidade}
                onChange={(e) => updateForm("cidade", e.target.value)}
                className={`w-full mt-1 rounded-xl border px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-brand-500/20 ${isDark ? "border-white/10 bg-white/5 text-white" : "border-zinc-200 bg-white"}`}
              />
            </div>
            <div>
              <label className={`text-sm font-bold ${isDark ? "text-white/80" : "text-zinc-700"}`}>UF</label>
              <input
                type="text"
                aria-label="UF" value={form.uf}
                onChange={(e) => updateForm("uf", e.target.value)}
                maxLength={2}
                className={`w-full mt-1 rounded-xl border px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-brand-500/20 ${isDark ? "border-white/10 bg-white/5 text-white" : "border-zinc-200 bg-white"}`}
              />
            </div>
          </div>


        </div>
      )}

      {/* Entrega / Retirada */}
      {tab === "entrega" && (
        <div className={`rounded-2xl border p-4 sm:p-6 ${isDark ? "border-white/10 bg-white/[0.04]" : "border-zinc-200 bg-white"}`}>
          <h3 className={`text-lg font-extrabold ${isDark ? "text-white" : "text-zinc-900"}`}>
            Configurações de entrega
          </h3>

          <div className="mt-6 space-y-4">
            <p className="dw-muted">O raio e a tarifa por km usam a distância em linha reta entre as coordenadas da loja e do endereço. Não representam o percurso pelas ruas. O endereço é conferido novamente ao confirmar o pedido.</p>
            {/* Toggles */}
            <ToggleField
              label="Aceita delivery"
              description="Clientes podem pedir entrega"
              value={form.aceitaDelivery}
              onChange={(v) => updateForm("aceitaDelivery", v)}
              isDark={isDark}
            />
            <ToggleField
              label="Aceita retirada no local"
              description="Clientes podem retirar no estabelecimento"
              value={form.aceitaRetirada}
              onChange={(v) => updateForm("aceitaRetirada", v)}
              isDark={isDark}
            />
          </div>

          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={`text-sm font-bold ${isDark ? "text-white/80" : "text-zinc-700"}`}>
                Raio de entrega (km)
              </label>
              <input
                type="number"
                min="0" step="0.1" aria-label="Raio de entrega em km" value={form.raioEntregaKm}
                onChange={(e) => updateForm("raioEntregaKm", Number(e.target.value))}
                className={`w-full mt-1 rounded-xl border px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-brand-500/20 ${isDark ? "border-white/10 bg-white/5 text-white" : "border-zinc-200 bg-white"}`}
              />
            </div>
            <div>
              <label className={`text-sm font-bold ${isDark ? "text-white/80" : "text-zinc-700"}`}>
                Taxa fixa de entrega (R$)
              </label>
              <input
                type="number"
                step="0.01"
                aria-label="Taxa fixa de entrega em reais" value={form.taxaEntregaFixa}
                onChange={(e) => updateForm("taxaEntregaFixa", Number(e.target.value))}
                className={`w-full mt-1 rounded-xl border px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-brand-500/20 ${isDark ? "border-white/10 bg-white/5 text-white" : "border-zinc-200 bg-white"}`}
              />
            </div>
            <div>
              <label className={`text-sm font-bold ${isDark ? "text-white/80" : "text-zinc-700"}`}>
                Valor por km (R$)
              </label>
              <input
                type="number"
                step="0.1"
                aria-label="Valor por km em reais" value={form.valorPorKm}
                onChange={(e) => updateForm("valorPorKm", Number(e.target.value))}
                className={`w-full mt-1 rounded-xl border px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-brand-500/20 ${isDark ? "border-white/10 bg-white/5 text-white" : "border-zinc-200 bg-white"}`}
              />
            </div>
            <div>
              <label className={`text-sm font-bold ${isDark ? "text-white/80" : "text-zinc-700"}`}>
                Pedido mínimo delivery (R$)
              </label>
              <input
                type="number"
                step="1"
                aria-label="Pedido mínimo delivery em reais" value={form.pedidoMinimoDelivery}
                onChange={(e) => updateForm("pedidoMinimoDelivery", Number(e.target.value))}
                className={`w-full mt-1 rounded-xl border px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-brand-500/20 ${isDark ? "border-white/10 bg-white/5 text-white" : "border-zinc-200 bg-white"}`}
              />
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
            {[['taxaEntregaMinima','Taxa mínima de entrega (R$)','Piso da tarifa: o maior valor entre esta taxa e taxa fixa + distância × valor por km.'],['freteGratisAteKm','Frete grátis até (km)','Zero desliga. Dentro desta distância, o frete é grátis e não aplica a taxa mínima.']].map(([key,label,help])=><label key={key} className="block text-sm font-semibold">{label}<input type="number" min="0" step="0.01" value={form[key]} onChange={e=>updateForm(key,Number(e.target.value))} className="dw-select w-full mt-2"/><span className="dw-muted block mt-2">{help}</span></label>)}
          </div>
          <p className="dw-muted mt-4">O raio máximo sempre prevalece. {form.valorFreteGratis != null ? `A regra já cadastrada de frete grátis para compras a partir de R$ ${Number(form.valorFreteGratis).toFixed(2).replace('.',',')} também continua válida.` : 'Não há gratuidade por valor de compra cadastrada.'} A gratuidade não dispensa o pedido mínimo.</p>
          <details className="mt-5 border-t border-current/10 pt-4"><summary className="text-sm font-semibold cursor-pointer">Localização usada no cálculo</summary><p className="dw-muted mt-3">Ao mudar o endereço da loja, a localização será recalculada ao salvar. Se necessário, informe as duas coordenadas corretas manualmente.</p><div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-3">{[['latitude','Latitude',90],['longitude','Longitude',180]].map(([key,label,max])=><label key={key} className="text-sm">{label}<input type="number" step="any" min={-max} max={max} value={form[key]??''} placeholder="Localizar pelo endereço" onChange={e=>updateForm(key,e.target.value===''?null:Number(e.target.value))} className="dw-select w-full mt-2"/></label>)}</div></details>
        </div>
      )}

      {/* Formas de pagar na entrega/retirada */}
      {tab === "pagamento" && (
        <div className={`rounded-2xl border p-4 sm:p-6 ${isDark ? "border-white/10 bg-white/[0.04]" : "border-zinc-200 bg-white"}`}>
          <div className="flex items-start gap-3">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-emerald-500/10 text-emerald-500">
              <Banknote className="h-6 w-6" />
            </div>
            <div>
              <h3 className={`text-lg font-extrabold ${isDark ? "text-white" : "text-zinc-900"}`}>
                Pagamento na entrega ou na retirada
              </h3>
              <p className={`text-sm mt-1 ${isDark ? "text-white/50" : "text-zinc-500"}`}>
                Escolha o que a loja aceita receber pessoalmente. Só as opções ligadas aparecem para o cliente.
              </p>
            </div>
          </div>
          <div className="mt-6 space-y-4">
            <ToggleField label="Dinheiro" description="O cliente informa se precisa de troco" value={form.aceitaDinheiro} onChange={(v) => updateForm("aceitaDinheiro", v)} isDark={isDark} />
            <ToggleField label="Cartão de crédito na maquininha" description="Cobrado na entrega ou no balcão" value={form.aceitaCreditoEntrega} onChange={(v) => updateForm("aceitaCreditoEntrega", v)} isDark={isDark} />
            <ToggleField label="Cartão de débito na maquininha" description="Cobrado na entrega ou no balcão" value={form.aceitaDebitoEntrega} onChange={(v) => updateForm("aceitaDebitoEntrega", v)} isDark={isDark} />
          </div>
          {!form.aceitaDinheiro && !form.aceitaCreditoEntrega && !form.aceitaDebitoEntrega && !mpStatus.conectada && (
            <p className={`mt-4 flex items-start gap-2 rounded-2xl border p-4 text-sm ${isDark ? "border-amber-500/30 bg-amber-500/10 text-amber-200" : "border-amber-200 bg-amber-50 text-amber-800"}`}>
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              Com tudo desligado e sem Mercado Pago conectado, os clientes não terão como pagar.
            </p>
          )}

        </div>
      )}

      {/* WhatsApp */}
      {tab === "plano" && <PlanoAssinatura empresaId={empresaId} />}
      {tab === "whatsapp" && (permite(plano, "WHATSAPP") ? <WhatsAppConexao empresaId={empresaId} isDark={isDark} /> : <PlanoBloqueado recurso="WHATSAPP" compacto />)}
      {tab === "notificacoes" && <NotificacoesConfig empresaId={empresaId} />}

      {/* Mercado Pago */}
      {tab === "pagamento" && (
        <div className={`rounded-2xl border p-4 sm:p-6 ${isDark ? "border-white/10 bg-white/[0.04]" : "border-zinc-200 bg-white"}`}>
          <div className="flex items-start gap-3">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-blue-500/10 text-blue-500">
              <CreditCard className="h-6 w-6" />
            </div>
            <div>
              <h3 className={`text-lg font-extrabold ${isDark ? "text-white" : "text-zinc-900"}`}>
                Mercado Pago
              </h3>
              <p className={`text-sm mt-1 ${isDark ? "text-white/50" : "text-zinc-500"}`}>
                Conecte sua conta do Mercado Pago para receber pagamentos diretamente.
              </p>
            </div>
          </div>

          {mpLoading ? (
            <div className="mt-6 flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span className={`text-sm ${isDark ? "text-white/50" : "text-zinc-500"}`}>
                Verificando conexão...
              </span>
            </div>
          ) : mpStatus.conectada ? (
            <div className={`mt-6 rounded-2xl border p-5 ${isDark ? "border-emerald-500/20 bg-emerald-500/10" : "border-emerald-200 bg-emerald-50"}`}>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                <span className={`font-bold ${isDark ? "text-emerald-300" : "text-emerald-700"}`}>
                  Conta conectada
                </span>
              </div>
              <p className={`text-sm mt-2 ${isDark ? "text-emerald-200/80" : "text-emerald-600"}`}>
                User ID: {mpStatus.userId || "—"}
              </p>
              {mpStatus.publicKey && (
                <div className="mt-2 flex items-center gap-2">
                  <span className={`text-xs ${isDark ? "text-emerald-200/60" : "text-emerald-500"}`}>
                    Public key:
                  </span>
                  <code className={`text-xs px-2 py-1 rounded ${isDark ? "bg-black/20" : "bg-white"}`}>
                    {mpStatus.publicKey}
                  </code>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(mpStatus.publicKey);
                      showNotification("Public key copiada.", "success");
                    }}
                    className={`text-xs ${isDark ? "text-emerald-200/60 hover:text-emerald-300" : "text-emerald-500"}`}
                  >
                    <Copy className="h-3 w-3" />
                  </button>
                </div>
              )}

              <div className="mt-4 flex gap-3">
                <button
                  onClick={handleDesconectarMp}
                  disabled={mpConnectLoading}
                  className="inline-flex items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-2 text-sm font-bold text-red-400 hover:bg-red-500/15 disabled:opacity-50"
                >
                  <Trash2 className="h-3 w-3" />
                  Desconectar
                </button>
              </div>
            </div>
          ) : (
            <div className={`mt-6 rounded-2xl border p-5 ${isDark ? "border-white/10 bg-white/[0.03]" : "border-zinc-200 bg-zinc-50"}`}>
              <div className="flex items-center gap-3 mb-4">
                <ShieldCheck className={`h-6 w-6 ${isDark ? "text-white/40" : "text-zinc-400"}`} />
                <div>
                  <p className={`font-bold ${isDark ? "text-white" : "text-zinc-900"}`}>
                    Nenhuma conta conectada
                  </p>
                  <p className={`text-sm ${isDark ? "text-white/50" : "text-zinc-500"}`}>
                    Ao conectar, os pagamentos vão para sua conta Mercado Pago automaticamente.
                  </p>
                </div>
              </div>

              <button
                onClick={handleConectarMp}
                disabled={mpConnectLoading}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#009EE3] to-[#007BB5] px-6 py-3 text-sm font-bold text-white shadow-lg disabled:opacity-50"
              >
                {mpConnectLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ExternalLink className="h-4 w-4" />
                )}
                Conectar Mercado Pago
              </button>
            </div>
          )}
        </div>
      )}
        </div>
      </div>
      {!["whatsapp", "notificacoes", "aparencia", "plano"].includes(tab) && <div className="dw-savebar"><p role="status" className="dw-muted">{dirty ? "Você tem alterações para salvar." : "Dados do restaurante carregados."}</p><button className="dw-button dw-button-primary" onClick={handleSalvar} disabled={saving || !dirty}>{saving ? <Loader2 className="h-4 w-4 animate-spin"/> : <CheckCircle2 className="h-4 w-4"/>}{saving ? "Salvando…" : "Salvar alterações"}</button></div>}
    </Workspace>
  );
}

GerenciarPerfil.propTypes = { isDark: PropTypes.bool, empresaId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]) };

function ToggleField({ label, description, value, onChange, isDark }) {
  return (
    <div className={`flex items-center justify-between gap-4 rounded-2xl border p-4 ${isDark ? "border-white/10 bg-white/5" : "border-zinc-200 bg-white"}`}>
      <div>
        <p className={`text-sm font-bold ${isDark ? "text-white" : "text-zinc-900"}`}>{label}</p>
        <p className={`text-xs ${isDark ? "text-white/45" : "text-zinc-500"}`}>{description}</p>
      </div>
      <button
        type="button" role="switch" aria-checked={!!value} aria-label={label}
        onClick={() => onChange(!value)}
        className={`shrink-0 h-11 w-14 rounded-full border transition ${
          value
            ? "bg-emerald-500 border-emerald-500/50"
            : isDark
            ? "bg-white/10 border-white/10"
            : "bg-zinc-200 border-zinc-200"
        }`}
      >
        <div className={`h-6 w-6 rounded-full bg-white transition transform ${value ? "ml-6" : "ml-1"}`} />
      </button>
    </div>
  );
}
ToggleField.propTypes = {label:PropTypes.string,description:PropTypes.string,value:PropTypes.bool,onChange:PropTypes.func,isDark:PropTypes.bool};
