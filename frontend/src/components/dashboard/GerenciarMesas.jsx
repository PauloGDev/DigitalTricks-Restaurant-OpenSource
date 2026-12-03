import { useCallback, useEffect, useMemo, useState } from "react";
import PropTypes from "prop-types";
import { ArrowRightLeft, CheckCircle2, ConciergeBell, Divide, Loader2, Plus, Receipt, RefreshCw, X } from "lucide-react";
import { apiFetch as fetch } from "../../context/http.js";
import { API_BASE_URL } from "../../config/apiConfig.js";
import { useNotification } from "../../context/NotificationContext";
import { respostaJson } from "../../utils/checkoutLocal.js";
import { Workspace, PageHeading, Metrics, EmptyState, SectionNav } from "./DashboardUI";
import { dividirConta, resumoDivisao } from "../../utils/divisaoConta.js";

const moeda = v => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const FORMAS = { CARTAO: "Cartão", DINHEIRO: "Dinheiro", PIX: "PIX" };
const STATUS = { RECEBIDO: "Recebido", EM_PREPARO: "Em preparo", PRONTO: "Pronto", ENTREGUE: "Servido", RETIRADO: "Servido", CANCELADO: "Cancelado", AGUARDANDO_PAGAMENTO: "Aguardando pagamento online", SAIU_PARA_ENTREGA: "Saiu", AGUARDANDO_RETIRADA: "Pronto" };
const SITUACAO = {
  LIVRE: { rotulo: "Livre", classe: "border-[var(--dw-border)] text-[var(--dw-muted)]" },
  OCUPADA: { rotulo: "Ocupada", classe: "border-[var(--dw-brand)]/40 text-[var(--dw-brand)]" },
  CHAMANDO: { rotulo: "Chamando garçom", classe: "border-amber-500/50 bg-amber-500/10 text-amber-500" },
  CONTA: { rotulo: "Pediu a conta", classe: "border-emerald-500/50 bg-emerald-500/10 text-emerald-500" },
};
const desde = iso => {
  if (!iso) return "";
  const min = Math.max(0, Math.round((Date.now() - new Date(iso)) / 60000));
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`;
};

function Janela({ titulo, onFechar, children }) {
  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/60 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={titulo}
      onClick={e => { if (e.target === e.currentTarget) onFechar(); }} onKeyDown={e => { if (e.key === "Escape") onFechar(); }}>
      <div className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-[var(--dw-border)] bg-[var(--dw-bg)] p-5 text-[var(--dw-text)] shadow-2xl sm:rounded-3xl">
        <div className="flex items-center justify-between gap-3"><h3 className="text-lg font-extrabold">{titulo}</h3>
          <button type="button" aria-label="Fechar" onClick={onFechar} className="grid h-10 w-10 place-items-center rounded-xl hover:bg-[var(--dw-surface)]"><X className="h-5 w-5" /></button></div>
        {children}
      </div>
    </div>
  );
}
Janela.propTypes = { titulo: PropTypes.string, onFechar: PropTypes.func, children: PropTypes.node };

/** Mesas: comandas abertas, chamados do garçom, pedidos de conta e fechamento. */
export default function GerenciarMesas({ isDark = true, empresaId }) {
  const { showNotification } = useNotification();
  const [mesas, setMesas] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [filtro, setFiltro] = useState("todas");
  const [aberta, setAberta] = useState(null);
  const [forma, setForma] = useState("");
  const [acao, setAcao] = useState("");
  const [novas, setNovas] = useState(null);
  const [modo, setModo] = useState("");
  const [pessoas, setPessoas] = useState("2");
  const [destino, setDestino] = useState("");
  const [selecionados, setSelecionados] = useState([]);
  const base = `${API_BASE_URL}/empresas/${empresaId}/mesas`;
  const headers = () => ({ "Content-Type": "application/json", Authorization: `Bearer ${localStorage.getItem("token")}` });

  const carregar = useCallback(async () => {
    if (!empresaId) return;
    try { setMesas(await fetch(base, { headers: headers() }).then(respostaJson)); setErro(""); }
    catch (e) { setErro(e.message); }
    finally { setCarregando(false); }
  }, [base, empresaId]);

  useEffect(() => {
    carregar();
    const aoEvento = () => carregar();
    window.addEventListener("geste-mesas", aoEvento);
    const timer = setInterval(carregar, 30000);
    return () => { window.removeEventListener("geste-mesas", aoEvento); clearInterval(timer); };
  }, [carregar]);

  // Mantém a janela aberta em dia quando a lista recarrega.
  const mesaAberta = aberta == null ? null : mesas.find(m => m.numero === aberta);

  const contagem = useMemo(() => ({
    ocupadas: mesas.filter(m => m.situacao !== "LIVRE").length,
    chamando: mesas.filter(m => m.situacao === "CHAMANDO").length,
    conta: mesas.filter(m => m.situacao === "CONTA").length,
    livres: mesas.filter(m => m.situacao === "LIVRE").length,
  }), [mesas]);
  const visiveis = mesas.filter(m => filtro === "todas" || (filtro === "ocupadas" ? m.situacao !== "LIVRE" : filtro === "chamando" ? m.situacao === "CHAMANDO" || m.situacao === "CONTA" : m.situacao === "LIVRE"));

  async function executar(caminho, corpo, mensagem) {
    setAcao(caminho);
    try {
      const resposta = await fetch(`${base}/${aberta}/${caminho}`, { method: "POST", headers: headers(), body: JSON.stringify(corpo || {}) }).then(respostaJson);
      showNotification(mensagem, "success");
      await carregar();
      if (caminho === "fechar-conta") setAberta(null);
      // Depois de transferir, mostra a mesa que recebeu os pedidos.
      if (caminho === "transferir") { setModo(""); setAberta(resposta.numero); }
    } catch (e) { showNotification(e.message, "error"); }
    finally { setAcao(""); }
  }

  async function criarMesas(e) {
    e.preventDefault();
    const quantidade = Number(novas);
    if (!quantidade || quantidade < 1 || quantidade > 300) { showNotification("Informe de 1 a 300 mesas.", "error"); return; }
    setAcao("criar");
    try { setMesas(await fetch(base, { method: "POST", headers: headers(), body: JSON.stringify({ quantidade }) }).then(respostaJson)); setNovas(null); showNotification("Mesas cadastradas. Gere os QR Codes em QR Code Cardápio.", "success"); }
    catch (err) { showNotification(err.message, "error"); }
    finally { setAcao(""); }
  }

  const abrir = m => { setAberta(m.numero); setForma(m.formaPagamentoPedida || ""); setModo(""); setPessoas(String(m.dividirEm > 1 ? m.dividirEm : 2)); };
  const alternarModo = m => {
    setModo(atual => atual === m ? "" : m);
    if (m === "transferir") { setDestino(""); setSelecionados(mesaAberta?.pedidos.map(p => p.id) || []); }
  };
  const outrasMesas = mesaAberta ? mesas.filter(m => m.numero !== mesaAberta.numero) : [];
  const partes = mesaAberta && modo === "dividir" ? dividirConta(mesaAberta.aPagar, pessoas) : [];

  return (
    <Workspace isDark={isDark}>
      <PageHeading title="Mesas" description="Comandas abertas, chamados do garçom e pedidos de conta feitos pelo celular do cliente."
        actions={<>
          <button type="button" className="dw-button" onClick={carregar} disabled={carregando}><RefreshCw className="h-4 w-4" />Atualizar</button>
          <button type="button" className="dw-button dw-button-primary" onClick={() => setNovas(String(Math.max(mesas.length, 10)))}><Plus className="h-4 w-4" />Cadastrar mesas</button>
        </>} />
      <Metrics items={[{ label: "Ocupadas", value: contagem.ocupadas }, { label: "Chamando garçom", value: contagem.chamando }, { label: "Pediram a conta", value: contagem.conta }, { label: "Livres", value: contagem.livres }]} />
      {mesas.length > 0 && <SectionNav label="Filtrar mesas" value={filtro} onChange={setFiltro}
        items={[{ value: "todas", label: "Todas", count: mesas.length }, { value: "chamando", label: "Precisam de atenção", count: contagem.chamando + contagem.conta || null }, { value: "ocupadas", label: "Ocupadas", count: contagem.ocupadas || null }, { value: "livres", label: "Livres" }]} />}

      {carregando ? <div className="dw-empty" role="status">Carregando mesas…</div>
      : erro ? <div className="dw-panel" role="alert"><p>{erro}</p><button className="dw-button mt-3" onClick={carregar}>Tentar novamente</button></div>
      : !mesas.length ? <EmptyState title="Cadastre as mesas do salão" description="Com as mesas cadastradas, cada uma ganha um QR Code. O cliente pede pelo celular, chama o garçom e pede a conta, e tudo aparece aqui."
          action={<button type="button" className="dw-button dw-button-primary" onClick={() => setNovas("10")}><Plus className="h-4 w-4" />Cadastrar mesas</button>} />
      : !visiveis.length ? <EmptyState title="Nenhuma mesa neste filtro" description="Escolha outro filtro para ver as demais mesas." />
      : <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
        {visiveis.map(m => {
          const s = SITUACAO[m.situacao] || SITUACAO.LIVRE;
          const destaque = m.situacao === "CHAMANDO" || m.situacao === "CONTA";
          return <li key={m.numero}>
            <button type="button" onClick={() => abrir(m)} className={`flex h-full w-full flex-col rounded-2xl border p-4 text-left transition hover:bg-[var(--dw-surface)] ${destaque ? s.classe : "border-[var(--dw-border)] bg-[var(--dw-bg)]"}`}>
              <span className="flex items-start justify-between gap-2">
                <span><span className="block text-xs font-semibold uppercase tracking-wide text-[var(--dw-muted)]">Mesa</span><span className="block text-3xl font-extrabold leading-none text-[var(--dw-text)]">{m.numero}</span></span>
                {m.situacao === "CHAMANDO" ? <ConciergeBell className="h-5 w-5 text-amber-500" aria-hidden="true" /> : m.situacao === "CONTA" ? <Receipt className="h-5 w-5 text-emerald-500" aria-hidden="true" /> : null}
              </span>
              <span className={`mt-3 inline-flex w-fit rounded-md border px-2 py-0.5 text-xs font-bold ${s.classe}`}>{s.rotulo}</span>
              {m.situacao !== "LIVRE" && <span className="mt-3 block text-sm text-[var(--dw-text)]"><strong className="tabular-nums">{moeda(m.total)}</strong><span className="block text-xs text-[var(--dw-muted)]">{m.pedidos.length} {m.pedidos.length === 1 ? "pedido" : "pedidos"} · há {desde(m.abertaEm)}</span></span>}
              {m.situacao === "CONTA" && m.formaPagamentoPedida && <span className="mt-1 block text-xs font-semibold text-emerald-500">Vai pagar com {FORMAS[m.formaPagamentoPedida]}{m.dividirEm > 1 ? ` · dividir em ${m.dividirEm}` : ""}</span>}
            </button>
          </li>;
        })}
      </ul>}

      {mesaAberta && <Janela titulo={`Mesa ${mesaAberta.numero}`} onFechar={() => setAberta(null)}>
        {mesaAberta.situacao === "LIVRE" ? <p className="dw-muted mt-4">Mesa livre. Quando o cliente fizer o primeiro pedido ou chamar o garçom, a comanda abre sozinha.</p> : <>
          {mesaAberta.garcomChamadoEm && <p className="mt-4 flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm font-semibold text-amber-500"><ConciergeBell className="h-4 w-4" />Chamando o garçom há {desde(mesaAberta.garcomChamadoEm)}</p>}
          {mesaAberta.contaPedidaEm && <p className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm font-semibold text-emerald-500"><Receipt className="h-4 w-4" />Pediu a conta há {desde(mesaAberta.contaPedidaEm)}{mesaAberta.formaPagamentoPedida ? ` · ${FORMAS[mesaAberta.formaPagamentoPedida]}` : ""}{mesaAberta.dividirEm > 1 ? ` · dividir em ${mesaAberta.dividirEm} (${resumoDivisao(mesaAberta.aPagar, mesaAberta.dividirEm, moeda)})` : ""}</p>}
          <ul className="mt-4 divide-y divide-[var(--dw-border)] rounded-2xl border border-[var(--dw-border)]">
            {mesaAberta.pedidos.length ? mesaAberta.pedidos.map(p => <li key={p.id} className="p-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2"><span className="font-bold">Pedido #{p.id}{p.cliente ? ` · ${p.cliente}` : ""}</span><span className="dw-tag">{STATUS[p.status] || p.status}</span></div>
              <ul className="mt-1.5 space-y-0.5 text-[var(--dw-muted)]">{p.itens.map((i, n) => <li key={n} className="flex justify-between gap-2"><span>{i.quantidade}× {i.nome}</span><span className="tabular-nums">{moeda(i.total)}</span></li>)}</ul>
              <p className={`mt-1 text-xs font-semibold ${p.pago ? "text-emerald-500" : "text-[var(--dw-muted)]"}`}>{p.pago ? (p.pagoOnline ? "Pago pelo celular" : "Pago no local") : "A pagar no local"}</p>
            </li>) : <li className="dw-muted p-3">Nenhum pedido ainda. O cliente só chamou o garçom.</li>}
          </ul>
          <dl className="mt-4 space-y-1 text-sm">
            <div className="flex justify-between"><dt className="text-[var(--dw-muted)]">Total da mesa</dt><dd className="font-semibold tabular-nums">{moeda(mesaAberta.total)}</dd></div>
            <div className="flex justify-between"><dt className="text-[var(--dw-muted)]">Já pago</dt><dd className="font-semibold tabular-nums">{moeda(mesaAberta.pago)}</dd></div>
            <div className="flex justify-between border-t border-[var(--dw-border)] pt-2 text-base"><dt className="font-bold">A receber</dt><dd className="font-extrabold tabular-nums">{moeda(mesaAberta.aPagar)}</dd></div>
          </dl>
          {mesaAberta.pedidos.length > 0 && <div className="mt-4 grid grid-cols-2 gap-2">
            <button type="button" aria-pressed={modo === "dividir"} className={`dw-button ${modo === "dividir" ? "dw-button-primary" : ""}`} disabled={Number(mesaAberta.aPagar) <= 0} onClick={() => alternarModo("dividir")}><Divide className="h-4 w-4" />Dividir a conta</button>
            <button type="button" aria-pressed={modo === "transferir"} className={`dw-button ${modo === "transferir" ? "dw-button-primary" : ""}`} disabled={!outrasMesas.length} onClick={() => alternarModo("transferir")}><ArrowRightLeft className="h-4 w-4" />Transferir</button>
          </div>}
          {modo === "dividir" && <section className="mt-3 rounded-2xl border border-[var(--dw-border)] p-4" aria-label="Dividir a conta">
            <label className="block text-sm font-bold" htmlFor="pessoas-mesa">Dividir {moeda(mesaAberta.aPagar)} entre quantas pessoas?</label>
            <div className="mt-2 flex items-center gap-2">
              <button type="button" className="dw-button" aria-label="Menos uma pessoa" onClick={() => setPessoas(p => String(Math.max(2, Number(p || 2) - 1)))}>−</button>
              <input id="pessoas-mesa" type="number" min={2} max={50} inputMode="numeric" className="dw-select w-20 text-center" value={pessoas} onChange={e => setPessoas(e.target.value)} />
              <button type="button" className="dw-button" aria-label="Mais uma pessoa" onClick={() => setPessoas(p => String(Math.min(50, Number(p || 1) + 1)))}>+</button>
            </div>
            {partes.length > 1 ? <p className="mt-3 text-lg font-extrabold" aria-live="polite">{resumoDivisao(mesaAberta.aPagar, pessoas, moeda)}</p>
              : <p className="dw-muted mt-3">Informe de 2 a 50 pessoas.</p>}
            <p className="dw-muted mt-1">Divide o que falta pagar. Pedidos já pagos pelo celular ficam de fora.</p>
          </section>}
          {modo === "transferir" && <section className="mt-3 rounded-2xl border border-[var(--dw-border)] p-4" aria-label="Transferir pedidos">
            <fieldset><legend className="text-sm font-bold">Quais pedidos vão para a outra mesa?</legend>
              <ul className="mt-2 space-y-1">{mesaAberta.pedidos.map(p => <li key={p.id}><label className="flex cursor-pointer items-center gap-2 text-sm">
                <input type="checkbox" className="h-4 w-4 accent-[var(--dw-brand)]" checked={selecionados.includes(p.id)} onChange={e => setSelecionados(lista => e.target.checked ? [...lista, p.id] : lista.filter(id => id !== p.id))} />
                <span>Pedido #{p.id}{p.cliente ? ` · ${p.cliente}` : ""} · <span className="tabular-nums">{moeda(p.total)}</span></span></label></li>)}</ul>
            </fieldset>
            <label className="mt-3 block text-sm font-bold" htmlFor="mesa-destino">Mesa de destino</label>
            <select id="mesa-destino" className="dw-select mt-1 w-full" value={destino} onChange={e => setDestino(e.target.value)}>
              <option value="">Escolha a mesa</option>
              {outrasMesas.map(m => <option key={m.numero} value={m.numero}>Mesa {m.numero}{m.situacao === "LIVRE" ? " · livre" : ` · ocupada (${moeda(m.total)})`}</option>)}
            </select>
            <button type="button" className="dw-button dw-button-primary mt-3 w-full" disabled={!!acao || !destino || !selecionados.length}
              onClick={() => executar("transferir", { destino: Number(destino), pedidoIds: selecionados.length === mesaAberta.pedidos.length ? [] : selecionados },
                `${selecionados.length === 1 ? "Pedido transferido" : "Pedidos transferidos"} para a mesa ${destino}.`)}>
              {acao === "transferir" ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRightLeft className="h-4 w-4" />}
              {destino ? `Transferir para a mesa ${destino}` : "Transferir"}</button>
            {selecionados.length === mesaAberta.pedidos.length && <p className="dw-muted mt-2">Com todos os pedidos transferidos, a mesa {mesaAberta.numero} fica livre.</p>}
          </section>}
          <div className="mt-5 grid gap-2">
            {mesaAberta.garcomChamadoEm && <button type="button" className="dw-button" disabled={!!acao} onClick={() => executar("atender-chamado", null, `Chamado da mesa ${mesaAberta.numero} atendido.`)}>
              {acao === "atender-chamado" ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}Atender chamado</button>}
            <label className="mt-2 text-sm font-bold" htmlFor="forma-fechamento">Forma de pagamento recebida</label>
            <select id="forma-fechamento" className="dw-select" value={forma} onChange={e => setForma(e.target.value)}>
              <option value="">Não informar</option>{Object.entries(FORMAS).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
            </select>
            <button type="button" className="dw-button dw-button-primary" disabled={!!acao} onClick={() => executar("fechar-conta", { formaPagamento: forma || null }, `Conta da mesa ${mesaAberta.numero} fechada.`)}>
              {acao === "fechar-conta" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Receipt className="h-4 w-4" />}Fechar conta e liberar a mesa</button>
            <p className="dw-muted">Ao fechar, os pedidos a pagar no local ficam como pagos e a mesa volta a ficar livre. Somente dono ou gerente fecha a conta.</p>
          </div>
        </>}
      </Janela>}

      {novas != null && <Janela titulo="Cadastrar mesas" onFechar={() => setNovas(null)}>
        <form onSubmit={criarMesas} className="mt-4 space-y-3">
          <label className="block text-sm font-bold" htmlFor="total-mesas">Quantas mesas o salão tem?</label>
          <input id="total-mesas" type="number" min={1} max={300} inputMode="numeric" className="dw-select w-full" value={novas} onChange={e => setNovas(e.target.value)} />
          <p className="dw-muted">Cria as mesas de 1 até esse número (as que já existem são mantidas). Depois, gere e imprima os QR Codes em QR Code Cardápio.</p>
          <button type="submit" className="dw-button dw-button-primary w-full" disabled={acao === "criar"}>{acao === "criar" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}Cadastrar</button>
        </form>
      </Janela>}
    </Workspace>
  );
}

GerenciarMesas.propTypes = { isDark: PropTypes.bool, empresaId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]) };
