import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, ArrowLeft, Bot, Check, CheckCheck, Clock, FileText, Headset, Loader2, MessageCircle, Paperclip, RefreshCw, RotateCcw, Search, Send, UserCheck, X } from "lucide-react";
import PropTypes from "prop-types";
import { Workspace, PageHeading, EmptyState, SectionNav } from "./DashboardUI";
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

const TIPOS_ARQUIVO = { "image/jpeg": 5, "image/png": 5, "application/pdf": 8 }; // MB

/** Situação da mensagem enviada: enviada, entregue, lida (azul) ou falhou. */
function StatusEntrega({ status, claro }) {
  if (!status || status === "FALHOU") return null;
  const rotulo = { ENVIADA: "Enviada", ENTREGUE: "Entregue", LIDA: "Lida" }[status] || status;
  const Icone = status === "ENVIADA" ? Check : CheckCheck;
  const cor = status === "LIDA" ? (claro ? "text-sky-200" : "text-sky-500") : "";
  return <span title={rotulo} className={`inline-flex items-center ${cor}`}><Icone className="h-3.5 w-3.5" aria-hidden="true" /><span className="sr-only">{rotulo}</span></span>;
}
StatusEntrega.propTypes = { status: PropTypes.string, claro: PropTypes.bool };

/** Foto, áudio ou documento da mensagem: baixado do servidor com o login da equipe. */
function ArquivoDaMensagem({ url, midia }) {
  const [endereco, setEndereco] = useState(null);
  const [estado, setEstado] = useState("");
  const imagem = midia.tipo?.startsWith("image/") || midia.tipo === "";
  const audio = midia.tipo?.startsWith("audio/");
  const buscar = useCallback(async () => {
    setEstado("carregando");
    try {
      const r = await fetch(url, { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
      if (!r.ok) throw new Error();
      const blob = await r.blob();
      const link = URL.createObjectURL(blob);
      setEndereco(atual => { if (atual) URL.revokeObjectURL(atual); return link; });
      setEstado("");
      return link;
    } catch { setEstado("erro"); return null; }
  }, [url]);
  useEffect(() => { if (midia.disponivel && (imagem || audio)) buscar(); }, [midia.disponivel, imagem, audio, buscar]);
  useEffect(() => () => { if (endereco) URL.revokeObjectURL(endereco); }, [endereco]);
  if (!midia.disponivel) return null;
  if (estado === "erro") return <p className="mt-1 text-xs opacity-80">Não foi possível abrir o arquivo agora.</p>;
  if (imagem) return endereco
    ? <a href={endereco} target="_blank" rel="noreferrer" className="mt-1 block"><img src={endereco} alt="Foto da conversa" className="max-h-64 rounded-xl object-contain" /></a>
    : <span className="mt-1 grid h-32 w-48 place-items-center rounded-xl bg-black/10"><Loader2 className="h-5 w-5 animate-spin" aria-label="Carregando foto" /></span>;
  if (audio) return endereco ? <audio controls src={endereco} className="mt-1 max-w-full" /> : <Loader2 className="mt-1 h-4 w-4 animate-spin" aria-label="Carregando áudio" />;
  return <button type="button" className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-black/10 px-2.5 py-1.5 text-xs font-semibold"
    onClick={async () => { const link = endereco || await buscar(); if (link) window.open(link, "_blank", "noopener"); }}>
    {estado === "carregando" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileText className="h-3.5 w-3.5" />}Abrir {midia.nome || "arquivo"}
  </button>;
}
ArquivoDaMensagem.propTypes = { url: PropTypes.string.isRequired, midia: PropTypes.shape({ tipo: PropTypes.string, nome: PropTypes.string, disponivel: PropTypes.bool }).isRequired };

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
  const [arquivo, setArquivo] = useState(null);
  const arquivoRef = useRef(null);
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

  useEffect(() => { setDetalhe(null); setErro(""); setTexto(""); setArquivo(null); if (selecionada) carregarDetalhe(selecionada); }, [selecionada, carregarDetalhe]);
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
  function escolherArquivo(event) {
    const f = event.target.files?.[0];
    event.target.value = "";
    if (!f) return;
    const limite = TIPOS_ARQUIVO[f.type];
    if (!limite) { setErro("Envie uma foto (JPG ou PNG) ou um PDF."); return; }
    if (f.size > limite * 1024 * 1024) { setErro(`${f.type === "application/pdf" ? "O PDF" : "A foto"} pode ter no máximo ${limite} MB.`); return; }
    setErro(""); setArquivo(f);
  }
  async function enviar(event) {
    event?.preventDefault();
    if ((!texto.trim() && !arquivo) || enviando) return;
    setEnviando(true);
    try {
      if (arquivo) {
        // O texto digitado vai como legenda do arquivo.
        const dados = new FormData();
        dados.append("arquivo", arquivo);
        if (texto.trim()) dados.append("legenda", texto.trim());
        const d = await fetch(`${base}/conversas/${selecionada}/arquivo`, { method: "POST", headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }, body: dados }).then(respostaJson);
        setDetalhe(d);
        setConversas(lista => lista.map(c => c.id === selecionada ? { ...c, ...d.conversa } : c));
        setArquivo(null);
      } else await executar("responder", { texto });
      setTexto("");
    }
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
  // Cores vêm das variáveis do tema do dashboard (dashboard-ui.css).
  const t = {
    titulo: "text-[var(--dw-text)]",
    suave: "text-[var(--dw-muted)]",
    linha: "border-[var(--dw-border)]",
    hover: "hover:bg-[var(--dw-surface)]",
    ativo: "bg-[rgba(124,92,255,.14)]",
    balaoCliente: "bg-[var(--dw-surface)] text-[var(--dw-text)]",
    balaoBot: "bg-[rgba(124,92,255,.14)] text-[var(--dw-text)]",
  };
  const etiqueta = estado => ({
    AGUARDANDO: [isDark ? "bg-amber-500/15 text-amber-300" : "bg-amber-100 text-amber-800", "Pede atendente"],
    EM_ATENDIMENTO: [isDark ? "bg-emerald-500/15 text-emerald-300" : "bg-emerald-100 text-emerald-800", "Em atendimento"],
    BOT: ["bg-[var(--dw-surface)] text-[var(--dw-muted)]", "Bot"],
  }[estado] || ["", estado]);
  const Etiqueta = ({ estado }) => { const [cls, txt] = etiqueta(estado); return <span className={`rounded-md px-2 py-0.5 text-xs font-bold ${cls}`}>{txt}</span>; };
  const atualizar = () => { setCarregando(true); carregarLista(); carregarDetalhe(); };
  const cabecalho = <PageHeading title="Atendimento" description="Conversas do WhatsApp da loja. Assuma quando o cliente pedir uma pessoa e devolva ao bot depois."
    actions={<button type="button" className="dw-button" onClick={atualizar} disabled={carregando}><RefreshCw className="h-4 w-4" />Atualizar</button>} />;

  if (whatsapp && !whatsapp.conectado && !conversas.length && !carregando) {
    return <Workspace isDark={isDark}>
      {cabecalho}
      <EmptyState title="Conecte o WhatsApp para atender por aqui"
        description="As conversas dos clientes aparecem nesta tela depois que o número da loja estiver conectado em Perfil do restaurante → WhatsApp."
        action={<a href="#perfil" className="dw-button dw-button-primary">Ir para a conexão</a>} />
    </Workspace>;
  }

  return (
    <Workspace isDark={isDark}>
      {cabecalho}
      <div className={`grid h-[calc(100dvh-260px)] min-h-[480px] grid-rows-[minmax(0,1fr)] overflow-hidden rounded-[18px] border bg-[var(--dw-bg)] lg:h-[calc(100vh-250px)] lg:min-h-[560px] lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[360px_minmax(0,1fr)] ${t.linha}`}>
        {/* Lista de conversas */}
        <section className={`min-h-0 flex-col border-r ${t.linha} ${selecionada ? "hidden lg:flex" : "flex"}`} aria-label="Conversas">
          <div className={`space-y-3 border-b p-4 ${t.linha}`}>
            <label className="dw-search"><Search aria-hidden="true" /><input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar nome, telefone ou mensagem" aria-label="Buscar conversas" /></label>
            <SectionNav label="Filtrar conversas" value={filtro} onChange={setFiltro}
              items={FILTROS.map(([k, rotulo]) => ({ value: k, label: rotulo, count: contagem[k] || null }))} />
          </div>
          <ul className="min-h-0 flex-1 overflow-y-auto">
            {carregando && !conversas.length ? <li className={`flex items-center gap-2 p-4 text-sm ${t.suave}`}><Loader2 className="h-4 w-4 animate-spin" />Carregando conversas…</li>
            : !visiveis.length ? <li className={`p-6 text-center text-sm leading-6 ${t.suave}`}>{conversas.length ? "Nenhuma conversa neste filtro." : "Ainda não há conversas. Quando um cliente escrever para o WhatsApp da loja, ela aparece aqui."}</li>
            : visiveis.map(c => <li key={c.id}>
                <button type="button" onClick={() => setSelecionada(c.id)} aria-current={selecionada === c.id ? "true" : undefined} className={`flex w-full items-start gap-3 border-b px-4 py-3.5 text-left transition ${t.linha} ${selecionada === c.id ? t.ativo : t.hover}`}>
                  <span className="dw-avatar text-xs" aria-hidden="true">{iniciais(c.nome || c.telefone)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2"><span className={`truncate text-sm font-bold ${t.titulo}`}>{c.nome || c.telefone}</span><span className={`shrink-0 text-xs ${c.naoLidas ? "font-bold text-[#25D366]" : t.suave}`}>{quando(c.ultimaMensagemEm)}</span></span>
                    <span className={`mt-0.5 block truncate text-sm ${t.suave}`}>{c.previa}</span>
                    <span className="mt-2 flex items-center justify-between gap-2"><Etiqueta estado={c.estado} />{c.naoLidas > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-[#25D366] px-1.5 text-xs font-bold text-white" aria-label={`${c.naoLidas} não lidas`}>{c.naoLidas}</span>}</span>
                  </span>
                </button>
              </li>)}
          </ul>
        </section>

        {/* Conversa aberta */}
        <section className={`min-h-0 flex-col ${selecionada ? "flex" : "hidden lg:flex"}`} aria-label="Conversa">
          {!selecionada ? <div className={`m-auto max-w-sm p-8 text-center ${t.suave}`}><MessageCircle className="mx-auto h-10 w-10 opacity-40" aria-hidden="true" /><p className="mt-3 text-sm leading-6">Escolha uma conversa para ver as mensagens e responder.</p></div>
          : !conversa ? <div className={`m-auto flex items-center gap-2 text-sm ${t.suave}`}><Loader2 className="h-4 w-4 animate-spin" />Abrindo conversa…</div>
          : <>
            <header className={`flex flex-wrap items-center gap-3 border-b px-4 py-3 ${t.linha}`}>
              <button type="button" onClick={() => setSelecionada(null)} aria-label="Voltar para a lista" className={`grid h-11 w-11 place-items-center rounded-xl lg:hidden ${t.hover}`}><ArrowLeft className={`h-5 w-5 ${t.titulo}`} /></button>
              <span className="dw-avatar text-xs" aria-hidden="true">{iniciais(conversa.nome || conversa.telefone)}</span>
              <div className="min-w-[150px] flex-1">
                <p className={`truncate font-bold ${t.titulo}`}>{conversa.nome || conversa.telefone}</p>
                <p className={`mt-1 flex min-w-0 flex-wrap items-center gap-2 text-sm ${t.suave}`}>{conversa.nome && <span className="whitespace-nowrap">{conversa.telefone}</span>}<Etiqueta estado={conversa.estado} />{conversa.atendente && conversa.estado === "EM_ATENDIMENTO" && <span className="truncate">com {conversa.atendente}</span>}</p>
              </div>
              <div className="flex shrink-0 gap-2">
                {conversa.estado !== "EM_ATENDIMENTO" && <button type="button" disabled={!!acao} onClick={() => mudarEstado("assumir", "Você assumiu a conversa. O bot não responde enquanto isso.")} className="dw-button dw-button-primary">{acao === "assumir" ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserCheck className="h-4 w-4" />}Assumir</button>}
                {conversa.estado !== "BOT" && <button type="button" disabled={!!acao} onClick={() => mudarEstado("devolver-bot", "Conversa devolvida ao bot.")} className="dw-button">{acao === "devolver-bot" ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}Devolver ao bot</button>}
              </div>
            </header>

            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-4 py-4" aria-live="polite">
              {detalhe.mensagens.map((m, i) => {
                const anterior = detalhe.mensagens[i - 1];
                const novoDia = !anterior || new Date(anterior.criadoEm).toDateString() !== new Date(m.criadoEm).toDateString();
                const saida = m.direcao === "SAIDA";
                const automatica = m.autor === "BOT" || m.autor === "SISTEMA";
                return <div key={m.id}>
                  {novoDia && <p className={`my-3 text-center text-xs font-semibold uppercase tracking-wide ${t.suave}`}>{dia(m.criadoEm)}</p>}
                  <div className={`flex ${saida ? "justify-end" : "justify-start"}`}>
                    <div className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm ${!saida ? `${t.balaoCliente} rounded-bl-md` : automatica ? `${t.balaoBot} rounded-br-md` : "rounded-br-md bg-[#7c5cff] text-white"}`}>
                      {saida && <p className={`mb-0.5 flex items-center gap-1 text-xs font-bold ${automatica ? "text-[var(--dw-brand)]" : "text-white/85"}`}>{m.autor === "BOT" ? <><Bot className="h-3 w-3" />Bot</> : m.autor === "SISTEMA" ? <><Bot className="h-3 w-3" />Aviso automático</> : <><Headset className="h-3 w-3" />{m.atendente || "Equipe"}</>}</p>}
                      {m.midia && <ArquivoDaMensagem url={`${base}/conversas/${selecionada}/mensagens/${m.id}/arquivo`} midia={m.midia} />}
                      <p className="whitespace-pre-wrap break-words leading-6">{m.texto}</p>
                      <p className={`mt-1 flex items-center justify-end gap-1 text-[11px] ${saida && !automatica ? "text-white/75" : t.suave}`}>{hora(m.criadoEm)}{saida && <StatusEntrega status={m.status} claro={!automatica} />}</p>
                      {m.falha && <p className="mt-1 flex items-start gap-1 rounded-lg bg-red-500/15 px-2 py-1 text-xs text-red-500"><AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />Não entregue: {m.falha}</p>}
                    </div>
                  </div>
                </div>;
              })}
              <div ref={fimRef} />
            </div>

            <footer className={`border-t p-3 ${t.linha}`}>
              {erro && <p role="alert" className="mb-2 rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-500">{erro}</p>}
              {conversa.janelaAberta && arquivo && <div className={`mb-2 flex items-center gap-2 rounded-xl border px-3 py-2 text-sm ${t.linha}`}>
                <FileText className="h-4 w-4 shrink-0 text-[var(--dw-brand)]" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate"><strong>{arquivo.name}</strong> <span className={t.suave}>· {(arquivo.size / 1024 / 1024).toFixed(1)} MB · o texto vai como legenda</span></span>
                <button type="button" aria-label="Remover arquivo" onClick={() => setArquivo(null)} className="grid h-8 w-8 place-items-center rounded-lg hover:bg-black/10"><X className="h-4 w-4" /></button>
              </div>}
              {conversa.janelaAberta ? <form onSubmit={enviar} className="flex items-end gap-2">
                <input ref={arquivoRef} type="file" accept="image/jpeg,image/png,application/pdf" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={escolherArquivo} />
                <button type="button" onClick={() => arquivoRef.current?.click()} disabled={enviando} aria-label="Anexar foto ou PDF" title="Anexar foto ou PDF"
                  className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl border ${t.linha} disabled:opacity-50`}><Paperclip className="h-5 w-5" /></button>
                <textarea value={texto} onChange={e => setTexto(e.target.value)} rows={1} maxLength={arquivo ? 1024 : 4096} placeholder={arquivo ? "Legenda (opcional)…" : "Escreva uma resposta…"} aria-label="Mensagem"
                  onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); enviar(); } }}
                  className={`max-h-32 min-h-11 flex-1 resize-y rounded-xl border bg-[var(--dw-bg)] px-4 py-2.5 text-[var(--dw-text)] outline-none placeholder:text-[var(--dw-muted)] ${t.linha}`} />
                <button type="submit" disabled={enviando || (!texto.trim() && !arquivo)} aria-label="Enviar" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#25D366] text-white disabled:opacity-50">{enviando ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}</button>
              </form> : <p className={`flex items-start gap-2 rounded-xl px-3 py-2.5 text-sm ${isDark ? "bg-amber-500/10 text-amber-200" : "bg-amber-50 text-amber-800"}`}><Clock className="mt-0.5 h-4 w-4 shrink-0" />Passaram mais de 24 horas desde a última mensagem do cliente. Pela regra do WhatsApp, só dá para responder quando ele escrever de novo.</p>}
              {conversa.janelaAberta && conversa.janelaFechaEm && <p className={`mt-1.5 hidden text-xs sm:block ${t.suave}`}>Enter envia · Shift+Enter quebra linha · pode responder até {new Date(conversa.janelaFechaEm).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</p>}
            </footer>
          </>}
        </section>
      </div>
    </Workspace>
  );
}
