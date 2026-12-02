import { useState } from 'react';
import { Banknote, Check, Coins, Loader2 } from 'lucide-react';
import useModalFocus from '../../utils/useModalFocus.js';

const dinheiro = n => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const paraNumero = v => Number(String(v || '').replace(/\./g, '').replace(',', '.'));

/**
 * Pergunta obrigatória ao escolher dinheiro: precisa de troco (e para quanto) ou não.
 * Sem resposta não dá para seguir; "Escolher outra forma" desfaz a escolha de dinheiro.
 */
export default function TrocoModal({ total, calculando, valorInicial, onConfirmar, onCancelar }) {
  const panel = useModalFocus(onCancelar);
  const [precisa, setPrecisa] = useState(valorInicial ? true : null);
  const [valor, setValor] = useState(valorInicial || '');
  const [erro, setErro] = useState('');

  function confirmar(event) {
    event.preventDefault();
    if (precisa === null) { setErro('Escolha uma opção.'); return; }
    if (!precisa) { onConfirmar(''); return; }
    const numero = paraNumero(valor);
    if (!Number.isFinite(numero) || numero <= 0) { setErro('Informe para quanto precisa de troco.'); return; }
    if (Number.isFinite(total) && numero < total) { setErro(`O valor precisa ser igual ou maior que o total (${dinheiro(total)}).`); return; }
    onConfirmar(String(numero));
  }

  const opcao = ativo => `flex w-full items-center gap-3 rounded-2xl border-2 p-4 text-left transition ${ativo ? 'border-brand-600 bg-brand-50' : 'border-zinc-200 bg-white hover:border-brand-300'}`;
  const marca = ativo => <span aria-hidden className={`ml-auto grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 ${ativo ? 'border-brand-600 bg-brand-600 text-white' : 'border-zinc-300'}`}>{ativo && <Check className="h-3.5 w-3.5" />}</span>;

  return <div className="fixed inset-0 z-[999]">
    <div className="absolute inset-0 bg-black/55" />
    <div className="absolute inset-0 flex items-end justify-center sm:items-center sm:p-4">
      <form ref={panel} onSubmit={confirmar} noValidate role="dialog" aria-modal="true" aria-labelledby="troco-titulo" tabIndex={-1} className="w-full rounded-t-3xl bg-white p-6 text-ink shadow-2xl sm:max-w-md sm:rounded-3xl">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-100 text-brand-700"><Banknote aria-hidden className="h-6 w-6" /></span>
        <h2 id="troco-titulo" className="mt-4 text-2xl font-bold">Vai precisar de troco?</h2>
        <p className="mt-1 text-zinc-600">Total do pedido: {calculando || !Number.isFinite(total) ? <span className="inline-flex items-center gap-1"><Loader2 aria-hidden className="h-4 w-4 animate-spin" />calculando…</span> : <strong className="text-ink">{dinheiro(total)}</strong>}</p>

        <div role="radiogroup" aria-label="Troco" className="mt-5 space-y-3">
          <button type="button" role="radio" aria-checked={precisa === false} className={opcao(precisa === false)} onClick={() => { setPrecisa(false); setErro(''); }}>
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-zinc-100 text-zinc-600"><Check aria-hidden className="h-5 w-5" /></span>
            <span><span className="block font-semibold">Não preciso de troco</span><span className="block text-sm text-zinc-600">Vou pagar o valor exato</span></span>{marca(precisa === false)}
          </button>
          <button type="button" role="radio" aria-checked={precisa === true} className={opcao(precisa === true)} onClick={() => { setPrecisa(true); setErro(''); }}>
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-zinc-100 text-zinc-600"><Coins aria-hidden className="h-5 w-5" /></span>
            <span><span className="block font-semibold">Preciso de troco</span><span className="block text-sm text-zinc-600">Informe a nota que vai usar</span></span>{marca(precisa === true)}
          </button>
        </div>

        {precisa && <label className="mt-4 block text-sm font-semibold">Troco para quanto?
          <span className="relative mt-2 block"><span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500">R$</span>
            <input autoFocus inputMode="decimal" placeholder="Ex.: 100,00" value={valor} onChange={e => { setValor(e.target.value.replace(/[^\d,.]/g, '')); setErro(''); }} className="w-full min-h-12 rounded-xl border border-zinc-300 bg-white py-3 pl-10 pr-3 text-base focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-200" />
          </span>
        </label>}

        {erro && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{erro}</p>}
        <button type="submit" className="button-primary mt-6 w-full">Confirmar</button>
        <button type="button" onClick={onCancelar} className="mt-2 w-full rounded-xl py-3 text-sm font-semibold text-zinc-600 hover:bg-zinc-50">Escolher outra forma de pagamento</button>
      </form>
    </div>
  </div>;
}
