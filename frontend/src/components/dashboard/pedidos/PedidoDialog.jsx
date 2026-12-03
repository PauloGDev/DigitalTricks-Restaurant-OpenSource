import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

export default function PedidoDialog({ title, onClose, busy = false, isDark = false, drawer = false, children }) {
  const panel = useRef(null);
  useEffect(() => {
    const previous = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panel.current?.focus();
    return () => { document.body.style.overflow = overflow; previous?.focus?.(); };
  }, []);
  useEffect(() => {
    const escape = event => { if (event.key === 'Escape' && !busy) onClose(); };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [busy, onClose]);
  const keys = event => {
    if (event.key !== 'Tab') return;
    const elements = [...panel.current.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),a[href],[tabindex="0"]')].filter(el => el.getClientRects().length);
    if (!elements.length) { event.preventDefault(); return; }
    const first = elements[0], last = elements[elements.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && (document.activeElement === last || document.activeElement === panel.current)) { event.preventDefault(); first.focus(); }
  };
  return <div className={`fixed inset-0 z-[100] flex bg-black/65 ${drawer ? 'items-stretch justify-end' : 'items-center justify-center p-3'}`} onClick={() => !busy && onClose()}>
    <section ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="pedido-dialog-title" onKeyDown={keys} onClick={e => e.stopPropagation()} className={`orders-dialog w-full overflow-y-auto shadow-xl outline-none ${drawer ? 'orders-detail-drawer max-w-2xl' : 'max-h-[92dvh] max-w-3xl rounded-2xl'} ${isDark ? 'bg-zinc-900 text-zinc-100' : 'bg-white text-zinc-900'}`}>
      <header className={`sticky top-0 z-10 flex items-center justify-between gap-3 border-b px-5 py-3 ${isDark ? 'border-zinc-700 bg-zinc-900' : 'border-zinc-200 bg-white'}`}><h2 id="pedido-dialog-title" className="text-xl font-bold">{title}</h2><button type="button" disabled={busy} aria-label="Fechar" className="rounded-lg p-3 focus-visible:ring-2 focus-visible:ring-brand-600" onClick={onClose}><X size={20}/></button></header>
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  </div>;
}
