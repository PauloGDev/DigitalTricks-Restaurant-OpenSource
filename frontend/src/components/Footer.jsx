import { useMemo } from "react";
import { useLocation, Link } from "react-router-dom";
import { RiInstagramLine, RiWhatsappLine } from "react-icons/ri";
import { FaPix, FaCcVisa, FaCcMastercard, FaCcAmex, FaCcDinersClub } from "react-icons/fa6";
import { useAuth } from "../context/AuthContext";
import { useCarrinho } from "../context/CarrinhoContext";

const PERFIL = { GUEST: "GUEST", CLIENTE: "CLIENTE", ADMIN: "ADMIN" };
const WHATSAPP_URL = "https://wa.me/5585984642900";
const INSTAGRAM_URL = "https://www.instagram.com/digitaltricks";

const Footer = () => {
  const location = useLocation();
  const { user } = useAuth();
  const { carrinho, restauranteSlug } = useCarrinho();

  const perfil = useMemo(() => {
    if (!user) return PERFIL.GUEST;
    const roles = Array.isArray(user.roles) ? user.roles : [];
    const isAdmin = roles.some((r) =>
      ["ROLE_ADMIN", "ROLE_GERENTE", "ROLE_FUNCIONARIO", "ROLE_SUPER_ADMIN"].includes(r)
    );
    return isAdmin ? PERFIL.ADMIN : PERFIL.CLIENTE;
  }, [user?.roles, !!user]);

  const isRestaurante = location.pathname.startsWith("/restaurante/");

  const qtdItensCarrinho = useMemo(() => {
    const itens = Array.isArray(carrinho?.itens) ? carrinho.itens : [];
    return itens.reduce((a, i) => a + (Number(i?.quantidade) || 0), 0);
  }, [carrinho?.itens]);

  const colNav = useMemo(() => {
    if (perfil === PERFIL.CLIENTE) {
      return {
        titulo: "Minha conta",
        links: [
          { label: "Cardápios", path: "/" },
          { label: "Meus pedidos", path: "/meus-pedidos" },
          { label: "Meu perfil", path: "/perfil" },
          { label: "Suporte", path: WHATSAPP_URL, external: true },
        ],
      };
    }
    if (perfil === PERFIL.ADMIN) {
      return {
        titulo: "Painel administrativo",
        links: [
          { label: "Dashboard", path: "/dashboard" },
          { label: "Modo TV", path: "/dashboard/tv" },
          { label: "Suporte", path: WHATSAPP_URL, external: true },
        ],
      };
    }
    return {
      titulo: "Plataforma",
      links: [
        { label: "Recursos", path: "/#recursos" },
        { label: "Como funciona", path: "/#como-funciona" },
        { label: "Planos", path: "/#planos" },
        { label: "Dúvidas", path: "/#faq" },
        { label: "Acessar painel", path: "/dashboard/login" },
        { label: "Quero ser parceiro", path: "/dashboard/register" },
      ],
    };
  }, [perfil]);

  return (
    <footer className="w-full z-10 bg-zinc-950 text-white/80 relative border-t border-white/10">
      {/* CTA carrinho — apenas em páginas de restaurante */}
      {isRestaurante && qtdItensCarrinho > 0 && (
        <div className="border-b border-white/10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 py-4 flex items-center justify-between">
            <p className="text-sm text-white/60">
              {qtdItensCarrinho} {qtdItensCarrinho === 1 ? "item" : "itens"} no carrinho
            </p>
            <Link
              to={restauranteSlug ? `/restaurante/${restauranteSlug}/carrinho` : "/"}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-brand-600 hover:bg-brand-500 text-white text-sm font-semibold transition shadow-[0_10px_30px_rgba(124,92,255,0.25)]"
            >
              Ver carrinho
            </Link>
          </div>
        </div>
      )}

      {/* Área principal */}
      <div className="relative mx-auto grid max-w-7xl gap-12 px-4 py-16 sm:px-6 md:grid-cols-12 lg:px-12">
        {/* Marca */}
        <div className="md:col-span-5">
          <Link to="/" className="inline-flex items-center gap-3">
            <img src="/logo1.svg" alt="" className="h-12 w-auto" />
            <span className="leading-tight">
              <span className="block text-2xl font-extrabold text-white">Geste</span>
              <span className="block text-xs text-white/50">por Digital Tricks</span>
            </span>
          </Link>

          {perfil === PERFIL.GUEST && (
            <>
              <p className="mt-5 max-w-sm text-sm leading-relaxed text-white/60">
                Cardápio digital, pedidos e pagamentos no{" "}
                <strong className="text-white/85">link do seu restaurante</strong>, sem comissão por pedido.
              </p>
              <div className="mt-5 inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white/75 sm:text-sm">
                <span className="inline-flex h-2 w-2 rounded-full bg-green-400" />
                <span>digitaltricks.com.br/restaurante/<span className="font-semibold text-brand-300">seu-restaurante</span></span>
              </div>
            </>
          )}

          {perfil === PERFIL.CLIENTE && (
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-white/60">
              Peça comida dos melhores restaurantes da sua região.{" "}
              <strong className="text-white/85">Entrega rápida</strong> e{" "}
              <strong className="text-white/85">pagamento seguro</strong>.
            </p>
          )}

          {perfil === PERFIL.ADMIN && (
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-white/60">
              Gerencie seus{" "}
              <strong className="text-white/85">pedidos</strong>,{" "}
              <strong className="text-white/85">produtos</strong> e{" "}
              <strong className="text-white/85">equipe</strong> em um só lugar.
            </p>
          )}

          <div className="mt-6 flex gap-3">
            <a
              href={INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Instagram"
              className="grid h-11 w-11 place-items-center rounded-2xl border border-white/10 bg-white/5 transition hover:border-brand-400 hover:text-brand-300"
            >
              <RiInstagramLine className="h-5 w-5" />
            </a>
            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="WhatsApp"
              className="grid h-11 w-11 place-items-center rounded-2xl border border-white/10 bg-white/5 transition hover:border-green-400 hover:text-green-400"
            >
              <RiWhatsappLine className="h-5 w-5" />
            </a>
          </div>
        </div>

        {/* Navegação por perfil */}
        <nav aria-label={colNav.titulo} className="md:col-span-3">
          <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-white/45">{colNav.titulo}</h3>
          <ul className="mt-5 grid gap-3 text-sm">
            {colNav.links.map((link) => (
              <li key={link.label}>
                {link.external ? (
                  <a href={link.path} target="_blank" rel="noopener noreferrer" className="transition hover:text-brand-300">
                    {link.label}
                  </a>
                ) : (
                  <Link to={link.path} className="transition hover:text-brand-300">
                    {link.label}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </nav>

        {/* Suporte */}
        <div className="md:col-span-4">
          <div className="relative overflow-hidden rounded-[28px] border border-white/10 bg-gradient-to-br from-brand-600/25 via-white/[0.04] to-transparent p-6">
            <div aria-hidden className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-brand-500/30 blur-3xl" />
            <h3 className="relative text-lg font-bold text-white">Fale com a gente</h3>
            <p className="relative mt-1.5 text-sm leading-6 text-white/60">
              Dúvidas sobre o sistema, planos ou o seu cardápio? Nossa equipe responde pelo WhatsApp.
            </p>
            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="relative mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-white px-5 py-3 text-sm font-semibold text-ink transition hover:bg-brand-50 sm:w-auto"
            >
              <RiWhatsappLine className="h-5 w-5 text-green-600" />
              Entrar em contato com o suporte
            </a>
          </div>
        </div>
      </div>

      {/* Nome da marca em destaque (só para visitantes) */}
      {perfil === PERFIL.GUEST && !isRestaurante && (
        <div aria-hidden className="pointer-events-none mx-auto max-w-7xl select-none overflow-hidden px-4 sm:px-6 lg:px-12">
          <p className="-mb-[0.22em] bg-gradient-to-b from-white/[0.09] to-transparent bg-clip-text text-center text-[26vw] font-extrabold leading-none tracking-tighter text-transparent lg:text-[300px]">
            Geste
          </p>
        </div>
      )}

      {/* Pagamentos */}
      {isRestaurante && (
        <>
          <div className="border-t border-white/10" />
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 py-6 flex flex-col items-center space-y-3">
            <h3 className="text-xs sm:text-sm font-extrabold text-white">
              Pagamentos suportados
            </h3>
            <div className="flex flex-wrap justify-center gap-5 text-white/55 text-3xl">
              <FaCcVisa />
              <FaCcMastercard />
              <FaCcAmex />
              <FaCcDinersClub />
              <FaPix />
            </div>
          </div>
        </>
      )}

      {/* Créditos */}
      <div className="border-t border-white/10" />
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-white/50 sm:px-6 md:flex-row lg:px-12">
        <p className="text-center md:text-left">
          &copy; {new Date().getFullYear()} Digital Tricks. Todos os direitos reservados.
        </p>
        <div className="flex items-center gap-5">
          <Link to="/direitos" className="transition hover:text-white/80">Privacidade e Termos</Link>
          <a
            href="https://digitaltricks.com.br"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 transition hover:text-white/80"
          >
            Desenvolvido por <span className="font-bold text-white/70">Digital Tricks</span>
          </a>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
