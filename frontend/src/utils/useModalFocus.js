import { useEffect, useRef } from 'react';

// Mantém teclado no diálogo e devolve foco ao controle que o abriu.
export default function useModalFocus(onClose) {
  const panel = useRef(null), fechar = useRef(onClose);
  fechar.current = onClose;
  useEffect(() => {
    const anterior = document.activeElement;
    const alvo = panel.current;
    const controles = () => [...(alvo?.querySelectorAll('button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), iframe, [tabindex="0"]') || [])].filter(e=>e.getClientRects().length);
    const timer = requestAnimationFrame(()=>(controles()[0] || alvo)?.focus());
    function teclado(event) {
      if(event.key==='Escape') {event.preventDefault();fechar.current?.();}
      if(event.key!=='Tab') return;
      const itens=controles(), primeiro=itens[0], ultimo=itens.at(-1);
      if(!primeiro) {event.preventDefault();alvo?.focus();return;}
      if(event.shiftKey && (document.activeElement===primeiro || !alvo.contains(document.activeElement))) {event.preventDefault();ultimo.focus();}
      else if(!event.shiftKey && (document.activeElement===ultimo || !alvo.contains(document.activeElement))) {event.preventDefault();primeiro.focus();}
    }
    alvo?.addEventListener('keydown',teclado);
    return ()=>{cancelAnimationFrame(timer);alvo?.removeEventListener('keydown',teclado);if(anterior?.isConnected)anterior.focus();};
  }, []);
  return panel;
}
