import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, ArrowLeft, Bot, Clock, Headset, Loader2, MessageCircle, RotateCcw, Search, Send, UserCheck } from "lucide-react";
import { apiFetch as fetch } from "../../context/http.js";
import { API_BASE_URL } from "../../config/apiConfig.js";
import { useNotification } from "../../context/NotificationContext";
import { respostaJson } from "../../utils/checkoutLocal.js";

const FILTROS = [
  ["todas", "Todas"],
  ["AGUARDANDO", "Pedem atendente"],
  ["EM_ATENDIMENTO", "Em atendimento"],
  ["BOT", "Com o bot"],
];
const hora = iso => iso ? new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "";
const quando = iso => {
  if (!iso) return "";
  const d = new Date(iso), hoje = new Date();
  return d.toDateString() === hoje.toDateString() ? hora(iso) : d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
};
const dia = iso => new Date(iso).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" });
const iniciais = nome => (nome || "?").split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0]).join("").toUpperCase();

/** Atendimento pelo WhatsApp: conversas dos clientes, histórico e resposta pela equipe. */
export default function AtendimentoWhatsApp({ empresaId, isDark = true }) {
  const { showNotification } = useNotification();
  const [conversas, setConversas] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [whatsapp, setWhatsapp] = useState(null);
  const [filtro, setFiltro] = useState("todas");
  const [busca, setBusca] = useState("");
  const [selecionada, setSelecionada] = useState(null);
  const [detalhe, setDetalhe] = useState(null);
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [acao, setAcao] = useState("");
  const [erro, setErro] = useState("");
  const fimRef = useRef(null);
  const selecionadaRef = useRef(null); selecionadaRef.current = selecionada;
  const base = `${API_BASE_URL}/empresas/${empresaId}/atendimento`;
  const headers = () => ({ "Content-Type": "application/json", Authorization: `Bearer ${localStorage.getItem("token")}` });

  const carregarLista = useCallback(async () => {
    try { setConversas(await fetch(`${base}/conversas`, { headers: headers() }).then(respostaJson)); }
    catch (e) { setErro(e.message); }
    finally { setCarregando(false); }
  }, [base]);

  const carregarDetalhe = useCallback(async (id = selecionadaRef.current) => {
    if (!id) return;
    try {
      const d = await fetch(`${base}/conversas/${id}`, { headers: headers() }).then(respostaJson);
      if (selecionadaRef.current === id) setDetalhe(d);
      setConversas(lista => lista.map(c => c.id === id ? { ...c, ...d.conversa } : c));
    } catch (e) { setErro(e.message); }
  }, [base]);

  useEffect(() => {
    if (!empresaId) return;
    carregarLista();
    fetch(`${API_BASE_URL}/empresas/${empresaId}/whatsapp/status`, { headers: headers() }).then(respostaJson).then(setWhatsapp).catch(() => {});
    // Atualização em tempo real (canal do painel) e, como garantia, a cada 15s.
    const aoEvento = event => {
      carregarLista();
      if (event.detail?.conversaId === selecionadaRef.current) carregarDetalhe(event.detail.conversaId);
    };
    window.addEventListener("geste-atendimento", aoEvento);
    const timer = setInterval(() => { carregarLista(); carregarDetalhe(); }, 15000);
    return () => { window.removeEventListener("geste-atendimento", aoEvento); clearInterval(timer); };
  }, [empresaId, carregarLista, carregarDetalhe]);

  useEffect(() => { setDetalhe(null); setErro(""); setTexto(""); if (selecionada) carregarDetalhe(selecionada); }, [selecionada, carregarDetalhe]);
  useEffect(() => { fimRef.current?.scrollIntoView({ block: "end" }); }, [detalhe?.mensagens?.length]);

  const visiveis = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return conversas.filter(c => (filtro === "todas" || c.estado === filtro)
      && (!termo || `${c.nome || ""} ${c.telefone} ${c.previa || ""}`.toLowerCase().includes(termo)));
  }, [conversas, filtro, busca]);
  const contagem = useMemo(() => Object.fromEntries(FILTROS.map(([k]) => [k, k === "todas" ? conversas.length : conversas.filter(c => c.estado === k).length])), [conversas]);

  async function executar(caminho, corpo) {
    setErro("");
    const d = await fetch(`${base}/conversas/${selecionada}/${caminho}`, { method: "POST", headers: headers(), body: corpo ? JSON.stringify(corpo) : undefined }).then(respostaJson);
    setDetalhe(d);
    setConversas(lista => lista.map(c => c.id === selecionada ? { ...c, ...d.conversa } : c));
    return d;
  }
  async function enviar(event) {
    event?.preventDefault();
    if (!texto.trim() || enviando) return;
    setEnviando(true);
    try { await executar("responder", { texto }); setTexto(""); }
    catch (e) { setErro(e.message); carregarDetalhe(); }
    finally { setEnviando(false); }
  }
  async function mudarEstado(caminho, mensagem) {
    setAcao(caminho);
    try { await executar(caminho); showNotification(mensagem, "success"); }
    catch (e) { setErro(e.message); }
    finally { setAcao(""); }
  }

  const conversa = detalhe?.conversa;
  const t = {
    card: isDark ? "border-white/10 bg-white/[0.04]" : "border-zinc-200 bg-white",
    titulo: isDark ? "text-white" : "text-zinc-900",
    suave: isDark ? "text-white/50" : "text-zinc-500",
    linha: isDark ? "border-white/10" : "border-zinc-100",
    campo: isDark ? "border-white/10 bg-white/5 text-white placeholder:text-white/30" : "border-zinc-200 bg-white text-zinc-900",
    hover: isDark ? "hover:bg-white/5" : "hover:bg-zinc-50",
    ativo: isDark ? "bg-brand-600/20" : "bg-brand-50",
    chip: isDark ? "border-white/10 bg-white/5 text-white/70" : "border-zinc-200 bg-white text-zinc-600",
    balaoCliente: isDark ? "bg-white/10 text-white" : "bg-zinc-100 text-zinc-900",
    balaoBot: isDark ? "bg-brand-500/20 text-white" : "bg-brand-50 text-zinc-900",
  };
  const etiqueta = estado => ({
    AGUARDANDO: [isDark ? "bg-amber-500/15 text-amber-300" : "bg-amber-100 text-amber-800", "Pede atendente"],
    EM_ATENDIMENTO: [isDark ? "bg-emerald-500/15 text-emerald-300" : "bg-emerald-100 text-emerald-800", "Em atendimento"],
    BOT: [isDark ? "bg-white/10 text-white/60" : "bg-zinc-100 text-zinc-600", "Bot"],
  }[estado] || ["", estado]);
  const Etiqueta = ({ estado }) => { const [cls, txt] = etiqueta(estado); return <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${cls}`}>{txt}</span>; };

  if (whatsapp && !whatsapp.conectado && !conversas.length && !carregando) {
    return <div className={`rounded-3xl border p-8 text-center ${t.card}`}>
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#25D366]/15 text-[#25D366]"><MessageCircle className="h-7 w-7" /></span>
      <h3 className={`mt-4 text-lg font-extrabold ${t.titulo}`}>Conecte o WhatsApp para atender por aqui</h3>
      <p className={`mx-auto mt-2 max-w-md text-sm ${t.suave}`}>As conversas dos clientes aparecem nesta tela depois que o número da loja estiver conectado em Perfil do restaurante → WhatsApp.</p>
      <a href="#perfil" className="mt-5 inline-flex rounded-2xl bg-gradient-to-r from-brand-600 to-brand-700 px-5 py-3 text-sm font-bold text-white">Ir para a conexão</a>
    </div>;
  }

  return (
    <div className={`grid h-[calc(100dvh-190px)] min-h-[480px] grid-rows-[minmax(0,1fr)] overflow-hidden rounded-3xl border lg:h-[calc(100vh-230px)] lg:min-h-[560px] lg:grid-cols-[280px_minmax(0,1fr)] xl:grid-cols-[340px_minmax(0,1fr)] ${t.card}`}>
      {/* Lista de conversas */}
      <section className={`min-h-0 flex-col border-r ${t.linha} ${selecionada ? "hidden lg:flex" : "flex"}`} aria-label="Conversas">
        <div className={`space-y-3 border-b p-4 ${t.linha}`}>
          <div className="relative"><Search className={`pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 ${t.suave}`} />
            <input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar nome, telefone ou mensagem" aria-label="Buscar conversas" className={`w-full rounded-xl border py-2.5 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-brand-500/30 ${t.campo}`} /></div>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {FILTROS.map(([k, rotulo]) => <button key={k} type="button" onClick={() => setFiltro(k)} aria-pressed={filtro === k}
              className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-bold transition ${filtro === k ? "border-brand-600 bg-brand-600 text-white" : t.chip}`}>{rotulo} {contagem[k] ? `(${contagem[k]})` : ""}</button>)}
          </div>
        </div>
        <ul className="min-h-0 flex-1 overflow-y-auto">
          {carregando ? <li className={`flex items-center gap-2 p-4 text-sm ${t.suave}`}><Loader2 className="h-4 w-4 animate-spin" />Carregando conversas…</li>
          : !visiveis.length ? <li className={`p-6 text-center text-sm ${t.suave}`}>{conversas.length ? "Nenhuma conversa neste filtro." : "Ainda não há conversas. Quando um cliente escrever para o WhatsApp da loja, ela aparece aqui."}</li>
          : visiveis.map(c => <li key={c.id}>
              <button type="button" onClick={() => setSelecionada(c.id)} className={`flex w-full items-start gap-3 border-b px-4 py-3 text-left transition ${t.linha} ${selecionada === c.id ? t.ativo : t.hover}`}>
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-xs font-bold text-white">{iniciais(c.nome || c.telefone)}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2"><span className={`truncate text-sm font-bold ${t.titulo}`}>{c.nome || c.telefone}</span><span className={`shrink-0 text-[11px] ${c.naoLidas ? "font-bold text-[#25D366]" : t.suave}`}>{quando(c.ultimaMensagemEm)}</span></span>
                  <span className={`mt-0.5 block truncate text-xs ${t.suave}`}>{c.previa}</span>
                  <span className="mt-1.5 flex items-center justify-between gap-2"><Etiqueta estado={c.estado} />{c.naoLidas > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-[#25D366] px-1.5 text-[11px] font-bold text-white">{c.naoLidas}</span>}</span>
                </span>
              </button>
            </li>)}
        </ul>
      </section>

      {/* Conversa aberta */}
      <section className={`min-h-0 flex-col ${selecionada ? "flex" : "hidden lg:flex"}`} aria-label="Conversa">
        {!selecionada ? <div className={`m-auto max-w-sm p-8 text-center ${t.suave}`}><MessageCircle className="mx-auto h-10 w-10 opacity-40" /><p className="mt-3 text-sm">Escolha uma conversa para ver as mensagens e responder.</p></div>
        : !conversa ? <div className={`m-auto flex items-center gap-2 text-sm ${t.suave}`}><Loader2 className="h-4 w-4 animate-spin" />Abrindo conversa…</div>
        : <>
          <header className={`flex flex-wrap items-center gap-3 border-b px-4 py-3 ${t.linha}`}>
            <button type="button" onClick={() => setSelecionada(null)} aria-label="Voltar para a lista" className={`grid h-9 w-9 place-items-center rounded-xl lg:hidden ${t.hover}`}><ArrowLeft className={`h-5 w-5 ${t.titulo}`} /></button>
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-xs font-bold text-white">{iniciais(conversa.nome || conversa.telefone)}</span>
            <div className="min-w-[150px] flex-1">
              <p className={`truncate font-bold ${t.titulo}`}>{conversa.nome || conversa.telefone}</p>
              {conversa.nome && <p className={`whitespace-nowrap text-xs ${t.suave}`}>{conversa.telefone}</p>}
              <p className={`mt-1 flex min-w-0 items-center gap-2 text-xs ${t.suave}`}><Etiqueta estado={conversa.estado} />{conversa.atendente && conversa.estado === "EM_ATENDIMENTO" && <span className="truncate">com {conversa.atendente}</span>}</p>
            </div>
            <div className="flex shrink-0 gap-2">
              {conversa.estado !== "EM_ATENDIMENTO" && <button type="button" disabled={!!acao} onClick={() => mudarEstado("assumir", "Você assumiu a conversa. O bot não responde enquanto isso.")} className="inline-flex items-center gap-1.5 rounded-xl bg-[#25D366] px-3 py-2 text-xs font-bold text-white disabled:opacity-50">{acao === "assumir" ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserCheck className="h-4 w-4" />}Assumir</button>}
              {conversa.estado !== "BOT" && <button type="button" disabled={!!acao} onClick={() => mudarEstado("devolver-bot", "Conversa devolvida ao bot.")} className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold disabled:opacity-50 ${t.chip}`}>{acao === "devolver-bot" ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}Devolver ao bot</button>}
            </div>
          </header>

          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-4 py-4" aria-live="polite">
            {detalhe.mensagens.map((m, i) => {
              const anterior = detalhe.mensagens[i - 1];
              const novoDia = !anterior || new Date(anterior.criadoEm).toDateString() !== new Date(m.criadoEm).toDateString();
              const saida = m.direcao === "SAIDA";
              return <div key={m.id}>
                {novoDia && <p className={`my-3 text-center text-[11px] font-semibold uppercase tracking-wide ${t.suave}`}>{dia(m.criadoEm)}</p>}
                <div className={`flex ${saida ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm shadow-sm ${!saida ? `${t.balaoCliente} rounded-bl-md` : m.autor === "BOT" || m.autor === "SISTEMA" ? `${t.balaoBot} rounded-br-md` : "rounded-br-md bg-brand-600 text-white"}`}>
                    {saida && <p className={`mb-0.5 flex items-center gap-1 text-[11px] font-bold ${m.autor === "BOT" || m.autor === "SISTEMA" ? "text-brand-500" : "text-white/80"}`}>{m.autor === "BOT" ? <><Bot className="h-3 w-3" />Bot</> : m.autor === "SISTEMA" ? <><Bot className="h-3 w-3" />Aviso automático</> : <><Headset className="h-3 w-3" />{m.atendente || "Equipe"}</>}</p>}
                    <p className="whitespace-pre-wrap break-words">{m.texto}</p>
                    <p className={`mt-1 text-right text-[10px] ${saida && m.autor === "ATENDENTE" ? "text-white/70" : t.suave}`}>{hora(m.criadoEm)}</p>
                    {m.falha && <p className="mt-1 flex items-start gap-1 rounded-lg bg-red-500/15 px-2 py-1 text-[11px] text-red-500"><AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />Não entregue: {m.falha}</p>}
                  </div>
                </div>
              </div>;
            })}
            <div ref={fimRef} />
          </div>

          <footer className={`border-t p-3 ${t.linha}`}>
            {erro && <p role="alert" className="mb-2 rounded-xl bg-red-500/10 px-3 py-2 text-xs text-red-500">{erro}</p>}
            {conversa.janelaAberta ? <form onSubmit={enviar} className="flex items-end gap-2">
              <textarea value={texto} onChange={e => setTexto(e.target.value)} rows={1} maxLength={4096} placeholder="Escreva uma resposta…" aria-label="Mensagem"
                onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); enviar(); } }}
                className={`max-h-32 min-h-11 flex-1 resize-y rounded-2xl border px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-brand-500/30 ${t.campo}`} />
              <button type="submit" disabled={enviando || !texto.trim()} aria-label="Enviar" className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#25D366] text-white disabled:opacity-50">{enviando ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}</button>
            </form> : <p className={`flex items-start gap-2 rounded-xl px-3 py-2.5 text-xs ${isDark ? "bg-amber-500/10 text-amber-200" : "bg-amber-50 text-amber-800"}`}><Clock className="mt-0.5 h-4 w-4 shrink-0" />Passaram mais de 24 horas desde a última mensagem do cliente. Pela regra do WhatsApp, só dá para responder quando ele escrever de novo.</p>}
            {conversa.janelaAberta && conversa.janelaFechaEm && <p className={`mt-1.5 text-[11px] ${t.suave}`}>Enter envia · Shift+Enter quebra linha · pode responder até {new Date(conversa.janelaFechaEm).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</p>}
          </footer>
        </>}
      </section>
    </div>
  );
}
