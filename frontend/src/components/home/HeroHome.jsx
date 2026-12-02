import { useCallback, useEffect, useState } from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { ArrowRight, Beef, Drumstick, Fish, MessageCircle, Pizza, Sandwich, Soup } from "lucide-react";

/* Pratos do hero: 3 chips à esquerda e 3 à direita do prato. */
const PRATOS = [
  { img: "/images/home/hero-pizza.webp", label: "Pizzas", Icon: Pizza, w: 820, h: 586 },
  { img: "/images/home/hero-burger.webp", label: "Hambúrgueres", Icon: Beef, w: 820, h: 803 },
  { img: "/images/home/hero-sushi.webp", label: "Sushi", Icon: Fish, w: 820, h: 818 },
  { img: "/images/home/hero-frango.webp", label: "Pratos", Icon: Drumstick, w: 820, h: 811 },
  { img: "/images/home/hero-wrap.webp", label: "Wraps", Icon: Sandwich, w: 703, h: 820 },
  { img: "/images/home/hero-massa.webp", label: "Massas", Icon: Soup, w: 820, h: 537 },
];

const TROCA_MS = 5000;

/* Posição de cada chip ao longo do arco (só no desktop). */
const POSICOES = [
  "top-[4%] right-[calc(50%+250px)] xl:right-[calc(50%+280px)]",
  "top-[34%] right-[calc(50%+320px)] xl:right-[calc(50%+360px)]",
  "top-[64%] right-[calc(50%+370px)] xl:right-[calc(50%+420px)]",
  "top-[4%] left-[calc(50%+250px)] xl:left-[calc(50%+280px)]",
  "top-[34%] left-[calc(50%+320px)] xl:left-[calc(50%+360px)]",
  "top-[64%] left-[calc(50%+370px)] xl:left-[calc(50%+420px)]",
];

const sortearOutro = (atual) => {
  const n = Math.floor(Math.random() * (PRATOS.length - 1));
  return n >= atual ? n + 1 : n;
};

const HeroHome = ({ whatsappUrl }) => {
  const [ativo, setAtivo] = useState(() => Math.floor(Math.random() * PRATOS.length));
  const [rodada, setRodada] = useState(0); // reinicia o tempo quando o visitante troca o prato
  const [carregarTodas, setCarregarTodas] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setAtivo((a) => sortearOutro(a)), TROCA_MS);
    return () => clearInterval(id);
  }, [rodada]);

  const escolher = useCallback((i) => {
    setAtivo((i + PRATOS.length) % PRATOS.length);
    setRodada((r) => r + 1);
  }, []);

  return (
    <section className="home-hero relative overflow-hidden text-white">
      {/* Grade e brilhos de fundo */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.05)_1px,transparent_1px)] bg-[size:72px_72px] [mask-image:radial-gradient(ellipse_at_50%_70%,black_10%,transparent_70%)]"
      />
      <div aria-hidden className="pointer-events-none absolute bottom-0 left-1/2 h-[760px] w-[760px] -translate-x-1/2 translate-y-1/3 rounded-full bg-[radial-gradient(circle,rgba(255,140,60,0.30),transparent_62%)]" />

      <div className="relative mx-auto max-w-7xl px-4 pt-32 text-center sm:px-6 sm:pt-40 lg:px-12">
        <h1 className="mx-auto max-w-3xl text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl lg:text-[60px]">
          <span className="bg-gradient-to-r from-brand-300 to-[#ffb36b] bg-clip-text text-transparent">O delivery que é seu,</span> sem pagar comissão.
        </h1>

        <p className="mx-auto mt-5 max-w-3xl text-base leading-7 text-white/70 sm:text-lg">
          Cardápio digital, PIX na hora e WhatsApp integrado, tudo no link do seu restaurante.
        </p>

        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link
            to="/dashboard/register"
            className="group inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-brand-600 to-brand-700 px-6 py-3.5 text-base font-semibold text-white transition-all hover:shadow-[0_14px_35px_rgba(124,92,255,0.35)]"
          >
            Comece grátis
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/20 bg-white/5 px-6 py-3.5 text-base font-semibold text-white transition-all hover:bg-white/10"
          >
            <MessageCircle className="h-4 w-4 text-green-400" />
            Falar no WhatsApp
          </a>
        </div>

        {/* Palco do prato: a borda de baixo do hero corta o prato */}
        <div className="relative mx-auto mt-12 h-[260px] sm:mt-14 sm:h-[360px] lg:h-[380px]">
          {/* Arcos */}
          <div aria-hidden className="pointer-events-none absolute left-1/2 top-[8%] h-[640px] w-[640px] -translate-x-1/2 rounded-full border border-white/10 sm:h-[900px] sm:w-[900px] lg:h-[1040px] lg:w-[1040px]" />
          <div aria-hidden className="pointer-events-none absolute left-1/2 top-[26%] h-[420px] w-[420px] -translate-x-1/2 rounded-full border border-dashed border-white/10 sm:h-[620px] sm:w-[620px] lg:h-[720px] lg:w-[720px]" />

          {/* Chips dos pratos (desktop) */}
          {PRATOS.map(({ label, Icon }, i) => (
            <button
              key={label}
              type="button"
              onClick={() => escolher(i)}
              aria-pressed={i === ativo}
              className={[
                "absolute z-10 hidden items-center gap-3 rounded-2xl border py-2 pl-2 pr-5 text-sm font-semibold backdrop-blur transition-all lg:flex",
                POSICOES[i],
                i === ativo
                  ? "border-[#ffb36b]/60 bg-white/15 text-white shadow-[0_10px_30px_rgba(255,140,60,0.25)]"
                  : "border-white/10 bg-white/[0.06] text-white/75 hover:bg-white/10",
              ].join(" ")}
            >
              <span className={`grid h-10 w-10 place-items-center rounded-xl ${i === ativo ? "bg-[#ffb36b] text-ink" : "bg-white/10 text-[#ffb36b]"}`}>
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              {label}
            </button>
          ))}

          {/* Pratos empilhados: só o ativo aparece */}
          <div className="absolute left-1/2 top-0 aspect-square w-[300px] -translate-x-1/2 sm:w-[480px] lg:w-[580px]">
            <div aria-hidden className="absolute inset-[12%] translate-y-[8%] rounded-full bg-black/60 blur-3xl" />
            {PRATOS.map((p, i) => {
              const visivel = i === ativo;
              if (!visivel && !carregarTodas) return null;
              return (
                <img
                  key={p.img}
                  src={p.img}
                  alt={visivel ? p.label : ""}
                  aria-hidden={!visivel}
                  width={p.w}
                  height={p.h}
                  decoding="async"
                  onLoad={visivel ? () => setCarregarTodas(true) : undefined}
                  className={[
                    "absolute inset-0 h-full w-full object-contain object-top drop-shadow-[0_30px_40px_rgba(0,0,0,0.6)] transition-all duration-700 ease-out motion-reduce:transition-none",
                    visivel ? "scale-100 rotate-0 opacity-100" : "pointer-events-none scale-90 -rotate-12 opacity-0",
                  ].join(" ")}
                />
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};

HeroHome.propTypes = {
  whatsappUrl: PropTypes.string.isRequired,
};

export default HeroHome;
