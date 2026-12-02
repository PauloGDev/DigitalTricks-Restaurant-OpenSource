import { useId, useState } from "react";
import PropTypes from "prop-types";
import { Plus } from "lucide-react";

const FAQItem = ({ item, numero, abertoInicial = false }) => {
  const [open, setOpen] = useState(abertoInicial);
  const id = useId();

  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={`${id}-resposta`}
        onClick={() => setOpen((o) => !o)}
        className="group flex w-full items-start gap-4 py-6 text-left sm:gap-6"
      >
        {numero != null && (
          <span className="mt-1 w-7 shrink-0 text-sm font-bold tabular-nums text-brand-600">
            {String(numero).padStart(2, "0")}
          </span>
        )}
        <span className="flex-1 text-base font-bold text-ink transition-colors group-hover:text-brand-700 sm:text-lg">{item.q}</span>
        <span
          className={[
            "grid h-9 w-9 shrink-0 place-items-center rounded-full border transition-all duration-300",
            open ? "rotate-45 border-brand-600 bg-brand-600 text-white" : "border-zinc-300 text-zinc-500 group-hover:border-brand-400",
          ].join(" ")}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </span>
      </button>

      <div
        id={`${id}-resposta`}
        className={`grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
      >
        <div className="overflow-hidden">
          <p className={`pb-6 pr-12 text-sm leading-7 text-zinc-600 sm:text-base ${numero != null ? "pl-11 sm:pl-[52px]" : ""}`}>
            {item.a}
          </p>
        </div>
      </div>
    </div>
  );
};

FAQItem.propTypes = {
  item: PropTypes.shape({
    q: PropTypes.string.isRequired,
    a: PropTypes.string.isRequired,
  }).isRequired,
  numero: PropTypes.number,
  abertoInicial: PropTypes.bool,
};

export default FAQItem;
