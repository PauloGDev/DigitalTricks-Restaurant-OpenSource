import { useEffect, useId, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { createPortal } from 'react-dom';
import { AlertTriangle, Bell, CheckCheck, ConciergeBell, MessageCircle, PackageMinus, Settings2, ShoppingBag, X, BarChart3 } from 'lucide-react';
import { useRestaurantNotifications } from '../../context/RestaurantNotificationContext';
import { abrirPreferenciasDeNotificacao, tempoRelativo } from '../../utils/notificacoesPainel';

const ICONES = { pedidos: ShoppingBag, pagamentos: AlertTriangle, atendimento: MessageCircle, mesas: ConciergeBell, estoque: PackageMinus, analytics: BarChart3 };

export default function DashboardNotifications({ isDark }) {
  const { conectado, notificacoes, quantidadeNaoLidas, marcarTodasComoLidas, marcarComoLida, limparNotificacoes } = useRestaurantNotifications();
  const [open, setOpen] = useState(false), [position, setPosition] = useState(null), [filtro, setFiltro] = useState('todas');
  const trigger = useRef(null), panel = useRef(null), closeButton = useRef(null);
  const id = useId();
  function close(restoreFocus = false) { setOpen(false); if (restoreFocus) trigger.current?.focus(); }
  function toggle() {
    if (open) { close(); return; }
    const rect = trigger.current.getBoundingClientRect();
    const width = Math.min(400, window.innerWidth - 32);
    const top = Math.min(rect.bottom + 8, window.innerHeight - 160);
    setPosition({ top, left: Math.max(16, Math.min(rect.right - width, window.innerWidth - width - 16)), width, maxHeight: window.innerHeight - top - 16 });
    setOpen(true);
  }
  useEffect(() => {
    if (!open) return;
    closeButton.current?.focus();
    const outside = event => { if (!panel.current?.contains(event.target) && !trigger.current?.contains(event.target)) setOpen(false); };
    const escape = event => { if (event.key === 'Escape') { setOpen(false); trigger.current?.focus(); } };
    const resize = () => setOpen(false);
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    window.addEventListener('resize', resize);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); window.removeEventListener('resize', resize); };
  }, [open]);

  const muted = isDark ? 'text-zinc-400' : 'text-zinc-500';
  const linha = isDark ? 'border-zinc-800' : 'border-zinc-100';
  const visiveis = filtro === 'nao-lidas' ? notificacoes.filter(n => !n.lida) : notificacoes;
  const abrir = aviso => { marcarComoLida(aviso.id); close(); window.location.hash = aviso.secao || 'pedidos'; };
  const aba = (valor, rotulo) => <button type="button" aria-pressed={filtro === valor} onClick={() => setFiltro(valor)}
    className={`min-h-9 rounded-lg px-3 text-sm font-semibold ${filtro === valor ? 'bg-brand-600/15 text-brand-500' : muted}`}>{rotulo}</button>;

  return <>
    <button ref={trigger} type="button" onClick={toggle} aria-expanded={open} aria-controls={open ? id : undefined} aria-haspopup="dialog" aria-label={`Notificações${quantidadeNaoLidas ? `, ${quantidadeNaoLidas} não lidas` : ''}`} title="Notificações" className={`relative grid h-11 w-11 shrink-0 place-items-center rounded-xl border transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-400 ${isDark ? 'border-white/10 bg-white/5 text-white hover:bg-white/10' : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'}`}>
      <Bell size={20} aria-hidden="true" />
      {quantidadeNaoLidas > 0 && <span aria-hidden="true" className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-600 px-1 text-xs font-bold text-white">{quantidadeNaoLidas > 99 ? '99+' : quantidadeNaoLidas}</span>}
    </button>
    {open && position && createPortal(<section ref={panel} id={id} role="dialog" aria-label="Notificações" style={position} className={`fixed z-[80] flex flex-col overflow-hidden rounded-2xl border shadow-2xl ${isDark ? 'border-zinc-700 bg-zinc-900 text-white' : 'border-zinc-200 bg-white text-zinc-900'}`}>
      <header className={`border-b p-4 ${isDark ? 'border-zinc-700' : 'border-zinc-200'}`}>
        <div className="flex items-start justify-between gap-3">
          <div><h2 className="text-base font-bold">Notificações</h2><p className={`mt-1 flex items-center gap-1.5 text-sm ${muted}`}><span aria-hidden="true" className={`h-2 w-2 rounded-full ${conectado ? 'bg-emerald-500' : 'bg-amber-500'}`} />{conectado ? 'Recebendo avisos em tempo real' : 'Reconectando aos avisos…'}</p></div>
          <div className="flex items-center gap-1">
            <button type="button" aria-label="Preferências de notificação" title="Preferências" onClick={() => { close(); abrirPreferenciasDeNotificacao(); }} className="rounded-lg p-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-400"><Settings2 size={18} aria-hidden="true" /></button>
            <button ref={closeButton} type="button" aria-label="Fechar notificações" onClick={() => close(true)} className="rounded-lg p-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-400"><X size={19} aria-hidden="true" /></button>
          </div>
        </div>
        {notificacoes.length > 0 && <div className="mt-3 flex gap-1" role="group" aria-label="Filtrar notificações">{aba('todas', 'Todas')}{aba('nao-lidas', `Não lidas${quantidadeNaoLidas ? ` (${quantidadeNaoLidas})` : ''}`)}</div>}
      </header>
      <ul className="min-h-0 overflow-y-auto">
        {!visiveis.length ? <li className={`p-6 text-center text-sm leading-6 ${muted}`}>{notificacoes.length ? 'Nenhuma notificação não lida.' : 'Nenhuma notificação por enquanto. Novos pedidos, chamados das mesas, problemas de pagamento e pedidos de atendimento aparecem aqui.'}</li>
          : visiveis.slice(0, 50).map(aviso => {
            const Icone = ICONES[aviso.categoria] || Bell;
            return <li key={aviso.id}><button type="button" onClick={() => abrir(aviso)} className={`flex w-full gap-3 border-b p-4 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-400 ${linha} ${isDark ? 'hover:bg-white/5' : 'hover:bg-zinc-50'}`}>
              <span aria-hidden="true" className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${aviso.categoria === 'pagamentos' || aviso.categoria === 'mesas' ? 'bg-amber-500/15 text-amber-500' : aviso.categoria === 'atendimento' ? 'bg-emerald-500/15 text-emerald-500' : 'bg-brand-600/15 text-brand-500'}`}><Icone size={17} /></span>
              <span className="min-w-0 flex-1">
                <span className="flex items-start justify-between gap-2"><strong className={`text-sm ${aviso.lida ? 'font-semibold' : 'font-bold'}`}>{aviso.titulo}</strong>{!aviso.lida && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-500"><span className="sr-only">Não lida</span></span>}</span>
                {aviso.mensagem && <span className={`mt-1 block text-sm leading-5 ${muted}`}>{aviso.mensagem}</span>}
                <span className={`mt-1 block text-xs ${muted}`}>{tempoRelativo(aviso.recebidaEm)}</span>
              </span>
            </button></li>;
          })}
      </ul>
      {notificacoes.length > 0 && <footer className={`flex items-center justify-between gap-2 border-t p-3 ${isDark ? 'border-zinc-700' : 'border-zinc-200'}`}>
        <button type="button" className={`min-h-10 rounded-lg px-3 text-sm font-semibold ${muted}`} onClick={limparNotificacoes}>Limpar tudo</button>
        <button type="button" disabled={!quantidadeNaoLidas} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-brand-600 px-3 text-sm font-semibold text-white disabled:opacity-50" onClick={marcarTodasComoLidas}><CheckCheck size={16} aria-hidden="true" />Marcar como lidas</button>
      </footer>}
    </section>, document.body)}
  </>;
}

DashboardNotifications.propTypes = {
  isDark: PropTypes.bool,
};
