import { Children, useRef, useState } from "react";
import PropTypes from "prop-types";
import { MoveHorizontal } from "lucide-react";

export default function BeforeAfterCarousel({ children }) {
  const track = useRef(null);
  const [active, setActive] = useState(0);
  const labels = ["Antes · Sem a Geste", "Depois · Com a Geste"];

  function goTo(index) {
    const container = track.current;
    const slide = container?.children[index];
    if (slide) container.scrollTo({ left: slide.offsetLeft, behavior: "smooth" });
  }

  return <>
    <div className="mt-10 hidden gap-6 sm:grid lg:grid-cols-2">{children}</div>
    <div className="mx-auto mt-6 sm:hidden">
    <div className="mb-3 grid grid-cols-2 gap-2 rounded-2xl bg-brand-100/60 p-1.5" role="group" aria-label="Escolher comparação">
      {labels.map((label, index) => <button key={label} type="button" aria-pressed={active === index} aria-controls="before-after-track" onClick={() => goTo(index)} className={`min-h-11 rounded-xl px-2 py-2 text-sm font-bold transition-colors ${active === index ? "bg-brand-600 text-white shadow-sm" : "text-brand-800 hover:bg-white/70"}`}>
        {label}
      </button>)}
    </div>
    <p className="mb-4 flex items-center justify-center gap-2 text-sm text-zinc-600">
      <MoveHorizontal className="h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
      {active === 0 ? "Deslize para a esquerda e veja o depois" : "Deslize para a direita e compare o antes"}
    </p>
    <div ref={track} id="before-after-track" className="home-before-after-track" role="region" aria-label="Conversas antes e depois da Geste" aria-roledescription="carrossel" tabIndex={0}
      onScroll={event => {
        const el = event.currentTarget;
        const limit = el.scrollWidth - el.clientWidth;
        setActive(limit > 0 && el.scrollLeft > limit / 2 ? 1 : 0);
      }}
      onKeyDown={event => {
        if (event.target !== event.currentTarget) return;
        if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
          event.preventDefault(); goTo(event.key === "ArrowRight" ? 1 : 0);
        }
      }}>
      {Children.map(children, (child, index) => <div className="home-before-after-slide" role="group" aria-roledescription="slide" aria-label={`${index + 1} de 2: ${labels[index]}`}>
        {child}
      </div>)}
    </div>
    <p className="mt-3 text-center text-sm font-semibold text-brand-700">{active + 1} de 2 · {active === 0 ? "O problema" : "A transformação"}</p>
    </div>
  </>;
}
BeforeAfterCarousel.propTypes = { children: PropTypes.node.isRequired };
