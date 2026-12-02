import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { MessageCircle, X } from "lucide-react";

const DISMISSED_KEY = "geste_convite_home_fechado";

export default function ContactInvite() {
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    try { return sessionStorage.getItem(DISMISSED_KEY) === "1"; } catch { return false; }
  });
  const root = useRef(null);
  const trigger = useRef(null);

  // Um convite automático por sessão, sem mover o foco de quem está lendo.
  useEffect(() => {
    if (dismissed) return;
    const timer = setTimeout(() => setOpen(true), 8000);
    return () => clearTimeout(timer);
  }, [dismissed]);

  function close(restoreFocus = false) {
    setOpen(false);
    setDismissed(true);
    try { sessionStorage.setItem(DISMISSED_KEY, "1"); } catch { /* preferência só em memória */ }
    if (restoreFocus) trigger.current?.focus();
  }

  useEffect(() => {
    if (!open) return;
    const outside = event => { if (!root.current?.contains(event.target)) close(); };
    const escape = event => { if (event.key === "Escape") close(root.current?.contains(document.activeElement)); };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return <aside ref={root} className="home-contact fixed z-40 flex flex-col items-end gap-3" aria-label="Contato e cadastro">
    {open && <div id="home-contact-invite" className="home-contact-bubble relative w-64 max-w-[calc(100vw-2rem)] rounded-2xl border border-brand-100 bg-white p-4 text-ink shadow-xl">
      <button type="button" onClick={() => close(true)} aria-label="Fechar convite" className="absolute right-0 top-0 grid h-11 w-11 place-items-center rounded-xl text-zinc-500 hover:bg-zinc-100"><X className="h-4 w-4" aria-hidden="true" /></button>
      <p className="pr-7 text-base font-bold">Vamos colocar seu cardápio online?</p>
      <p className="mt-2 text-sm leading-5 text-zinc-600">Crie sua conta e comece a receber pedidos.</p>
      <Link to="/dashboard/register" onClick={() => close()} className="mt-3 flex min-h-11 items-center justify-center rounded-xl bg-brand-600 px-3 text-sm font-bold text-white hover:bg-brand-700">Criar minha conta</Link>
      <a href="https://wa.me/5585984642900" target="_blank" rel="noopener noreferrer" className="mt-1 flex min-h-11 items-center justify-center gap-2 text-sm font-semibold text-brand-700"><MessageCircle className="h-4 w-4" aria-hidden="true" />Tirar dúvidas no WhatsApp</a>
    </div>}
    <button ref={trigger} type="button" aria-expanded={open} aria-controls="home-contact-invite" aria-label={open ? "Fechar contato e cadastro" : "Abrir contato e criar conta"} onClick={() => open ? close() : setOpen(true)} className={`grid h-12 w-12 place-items-center rounded-full bg-brand-600 text-white shadow-lg shadow-brand-900/25 hover:bg-brand-700 sm:h-14 sm:w-14 ${!dismissed ? "home-contact-nudge" : ""}`}>
      <MessageCircle className="h-6 w-6" aria-hidden="true" />
    </button>
  </aside>;
}
