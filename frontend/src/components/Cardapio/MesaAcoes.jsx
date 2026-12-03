import { useEffect, useState } from "react";
import PropTypes from "prop-types";
import { Banknote, CheckCircle2, ConciergeBell, CreditCard, Loader2, QrCode, Receipt, X } from "lucide-react";
import { apiFetch as fetch } from "../../context/http.js";
import { API_BASE_URL } from "../../config/apiConfig.js";
import { respostaJson } from "../../utils/checkoutLocal.js";
import { resumoDivisao } from "../../utils/divisaoConta.js";

const moeda = v => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const FORMAS = [
  { valor: "CARTAO", rotulo: "Cartão", detalhe: "Crédito ou débito na maquininha", Icon: CreditCard },
  { valor: "DINHEIRO", rotulo: "Dinheiro", detalhe: "O garçom traz o troco", Icon: Banknote },
  { valor: "PIX", rotulo: "PIX", detalhe: "Pague pelo QR Code da loja", Icon: QrCode },
];
const STATUS = { RECEBIDO: "Recebido", EM_PREPARO: "Em preparo", PRONTO: "Pronto", ENTREGUE: "Servido", RETIRADO: "Servido", CANCELADO: "Cancelado", AGUARDANDO_PAGAMENTO: "Aguardando pagamento" };

/** Cliente sentado à mesa (cardápio aberto pelo QR Code): chamar o garçom e pedir a conta. */
export default function MesaAcoes({ slug, numero }) {
  const base = `${API_BASE_URL}/public/restaurantes/${slug}/mesas/${numero}`;
  const [conta, setConta] = useState(null);
  const [aberta, setAberta] = useState(false);
  const [forma, setForma] = useState("");
  const [pessoas, setPessoas] = useState(1);
  const [enviando, setEnviando] = useState("");
  const [aviso, setAviso] = useState("");
  const [erro, setErro] = useState("");

  const carregar = () => fetch(`${base}/conta`).then(respostaJson).then(setConta).catch(e => setErro(e.message));
  useEffect(() => { if (slug && numero) carregar(); }, [slug, numero]); // eslint-disable-line react-hooks/exhaustive-deps

  async function chamar() {
    setEnviando("garcom"); setErro(""); setAviso("");
    try { setConta(await fetch(`${base}/chamar-garcom`, { method: "POST" }).then(respostaJson)); setAviso("Chamado enviado. Um garçom já vem até a sua mesa."); }
    catch (e) { setErro(e.message); }
    finally { setEnviando(""); }
  }

  async function pedirConta() {
    if (!forma) { setErro("Escolha como você vai pagar."); return; }
    setEnviando("conta"); setErro("");
    try {
      setConta(await fetch(`${base}/pedir-conta`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ formaPagamento: forma, pessoas }) }).then(respostaJson));
      setAviso("Conta pedida. O garçom já vem com a conta."); setAberta(false);
    } catch (e) { setErro(e.message); }
    finally { setEnviando(""); }
  }

  const temPedidos = (conta?.pedidos || []).length > 0;
  const chamando = conta?.situacao === "CHAMANDO";
  const contaPedida = conta?.situacao === "CONTA";

  return (
    <div className="rounded-2xl border border-brand-200 bg-brand-50 p-3">
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-600 text-white"><QrCode className="h-5 w-5" aria-hidden="true" /></span>
        <div className="min-w-0">
          <p className="text-sm font-bold text-ink">Você está na mesa {numero}</p>
          <p className="text-xs text-zinc-600">Escolha os itens e faça o pedido por aqui. Ele vai direto para a cozinha.</p>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" onClick={chamar} disabled={enviando === "garcom"} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-brand-200 bg-white px-3 text-sm font-bold text-brand-700 disabled:opacity-60">
          {enviando === "garcom" ? <Loader2 className="h-4 w-4 animate-spin" /> : <ConciergeBell className="h-4 w-4" aria-hidden="true" />}Chamar garçom
        </button>
        <button type="button" onClick={() => { setErro(""); setAberta(true); carregar(); }} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand-600 px-3 text-sm font-bold text-white">
          <Receipt className="h-4 w-4" aria-hidden="true" />{temPedidos ? `Conta · ${moeda(conta.total)}` : "Ver a conta"}
        </button>
      </div>
      <p role="status" aria-live="polite" className={aviso || chamando || contaPedida ? "mt-2 flex items-center gap-1.5 text-xs font-semibold text-emerald-700" : "sr-only"}>
        {(aviso || chamando || contaPedida) && <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />}
        {aviso || (contaPedida ? "Conta pedida. O garçom já vem com a conta." : chamando ? "Chamado enviado. Um garçom já vem até a sua mesa." : "")}
      </p>
      {erro && !aberta && <p role="alert" className="mt-2 text-xs font-semibold text-red-600">{erro}</p>}

      {aberta && (
        <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={`Conta da mesa ${numero}`} onClick={e => { if (e.target === e.currentTarget) setAberta(false); }}>
          <div className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 text-ink shadow-2xl sm:rounded-3xl">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-extrabold">Conta da mesa {numero}</h2>
              <button type="button" aria-label="Fechar" onClick={() => setAberta(false)} className="grid h-10 w-10 place-items-center rounded-xl hover:bg-zinc-100"><X className="h-5 w-5" /></button>
            </div>
            {!conta ? <p className="mt-4 flex items-center gap-2 text-sm text-zinc-500"><Loader2 className="h-4 w-4 animate-spin" />Carregando…</p>
            : !temPedidos ? <p className="mt-4 rounded-2xl bg-zinc-50 p-4 text-sm text-zinc-600">Ainda não há pedidos nesta mesa. Escolha os itens no cardápio e faça o pedido.</p>
            : <>
              <ul className="mt-4 divide-y divide-zinc-100 rounded-2xl border border-zinc-200">
                {conta.pedidos.map(p => <li key={p.id} className="p-3 text-sm">
                  <div className="flex items-center justify-between gap-2"><span className="font-bold">Pedido #{p.id}</span><span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${p.status === "CANCELADO" ? "bg-red-50 text-red-700" : "bg-zinc-100 text-zinc-600"}`}>{STATUS[p.status] || p.status}</span></div>
                  <ul className="mt-1.5 space-y-0.5 text-zinc-600">{p.itens.map((i, n) => <li key={n} className="flex justify-between gap-2"><span>{i.quantidade}× {i.nome}</span><span>{moeda(i.total)}</span></li>)}</ul>
                  {p.pagoOnline && <p className="mt-1 text-xs font-semibold text-emerald-700">Já pago pelo celular</p>}
                </li>)}
              </ul>
              <dl className="mt-4 space-y-1 text-sm">
                <div className="flex justify-between"><dt className="text-zinc-600">Total da mesa</dt><dd className="font-semibold">{moeda(conta.total)}</dd></div>
                {Number(conta.pago) > 0 && <div className="flex justify-between"><dt className="text-zinc-600">Já pago</dt><dd className="font-semibold text-emerald-700">− {moeda(conta.pago)}</dd></div>}
                <div className="flex justify-between border-t border-zinc-100 pt-2 text-base"><dt className="font-bold">A pagar</dt><dd className="font-extrabold">{moeda(conta.aPagar)}</dd></div>
              </dl>
              {Number(conta.aPagar) > 0 ? <>
                <div className="mt-5 rounded-2xl border border-zinc-200 p-3">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-bold" id="dividir-rotulo">Dividir a conta</p>
                    <div className="flex items-center gap-1" role="group" aria-labelledby="dividir-rotulo">
                      <button type="button" aria-label="Menos uma pessoa" disabled={pessoas <= 1} onClick={() => setPessoas(p => Math.max(1, p - 1))} className="grid h-9 w-9 place-items-center rounded-xl border border-zinc-200 text-lg font-bold disabled:opacity-40">−</button>
                      <span className="w-20 text-center text-sm font-semibold" aria-live="polite">{pessoas === 1 ? "Sem dividir" : `${pessoas} pessoas`}</span>
                      <button type="button" aria-label="Mais uma pessoa" disabled={pessoas >= 20} onClick={() => setPessoas(p => Math.min(20, p + 1))} className="grid h-9 w-9 place-items-center rounded-xl border border-zinc-200 text-lg font-bold disabled:opacity-40">+</button>
                    </div>
                  </div>
                  {pessoas > 1 && <p className="mt-2 text-sm font-bold text-brand-700">{resumoDivisao(conta.aPagar, pessoas, moeda)}</p>}
                </div>
                <p className="mt-5 text-sm font-bold">Como você vai pagar?</p>
                <div className="mt-2 grid gap-2" role="radiogroup" aria-label="Forma de pagamento">
                  {FORMAS.map(({ valor, rotulo, detalhe, Icon }) => <button key={valor} type="button" role="radio" aria-checked={forma === valor} onClick={() => setForma(valor)}
                    className={`flex items-center gap-3 rounded-2xl border p-3 text-left ${forma === valor ? "border-brand-600 bg-brand-50" : "border-zinc-200"}`}>
                    <span className={`grid h-10 w-10 place-items-center rounded-xl ${forma === valor ? "bg-brand-600 text-white" : "bg-zinc-100 text-zinc-600"}`}><Icon className="h-5 w-5" aria-hidden="true" /></span>
                    <span><span className="block text-sm font-bold">{rotulo}</span><span className="block text-xs text-zinc-500">{detalhe}</span></span>
                  </button>)}
                </div>
                {erro && <p role="alert" className="mt-3 text-sm font-semibold text-red-600">{erro}</p>}
                <button type="button" onClick={pedirConta} disabled={enviando === "conta"} className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-ink text-sm font-bold text-white disabled:opacity-60">
                  {enviando === "conta" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Receipt className="h-4 w-4" />}{contaPedida ? "Pedir a conta de novo" : "Pedir a conta"}
                </button>
              </> : <p className="mt-4 rounded-2xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">Tudo pago. Obrigado pela visita!</p>}
            </>}
          </div>
        </div>
      )}
    </div>
  );
}

MesaAcoes.propTypes = { slug: PropTypes.string.isRequired, numero: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired };
