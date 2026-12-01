import { LoaderCircle, UtensilsCrossed } from "lucide-react";

export default function LoadingScreen() {
  return (
    <div role="status" aria-live="polite" className="fixed inset-0 z-50 grid place-items-center bg-canvas p-6 text-ink">
      <div className="flex flex-col items-center text-center">
        <span className="mb-6 grid h-16 w-16 place-items-center rounded-3xl bg-brand-100 text-brand-700"><UtensilsCrossed size={30} aria-hidden="true" /></span>
        <p className="font-display text-xl font-bold">Preparando seu acesso</p>
        <p className="mt-2 text-sm text-zinc-600">Só um instante. Estamos carregando seus dados.</p>
        <LoaderCircle aria-hidden="true" className="mt-6 h-6 w-6 animate-spin text-brand-600 motion-reduce:animate-none" />
      </div>
    </div>
  );
}
