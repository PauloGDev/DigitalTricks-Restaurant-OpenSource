import { useEffect, useMemo, useState } from "react";
import PropTypes from "prop-types";
import {
  Armchair,
  Package,
  Users,
  ShoppingCart,
  LayoutDashboard,
  Store,
  Home,
  LogOut,
  TicketPercent,
  ChevronRight,
  UserCog,
  Moon,
  Sun,
  X,
  BarChart3,
  QrCode,
  Trophy,
  MessageCircle,
  Lock,
} from "lucide-react";
import { permite, nomePlano, RECURSOS } from "../../utils/planos.js";
import { Link, useNavigate } from "react-router-dom";
import { apiFetch } from "../../context/http.js";
import { API_BASE_URL } from "../../config/apiConfig.js";
import { useAuth } from "../../context/AuthContext";
import { buildPermissions, normalizeRoles } from "../../utils/acl";

function NavItemButton({ active, onClick, icon: Icon, label, hint, isDark, badge = 0, badgeLabel, bloqueado }) {
  return (
    <button
      onClick={onClick}
      aria-label={bloqueado ? `${label}, disponível no plano ${bloqueado}` : badge > 0 ? `${label}, ${badgeLabel || badge}` : undefined}
      className={[
        "group w-full rounded-2xl border px-4 py-3 text-left transition-all duration-300",
        "flex items-center gap-3",
        active
          ? isDark
            ? "border-brand-600/30 bg-gradient-to-r from-brand-600 to-brand-700 text-white shadow-[0_16px_35px_rgba(124,92,255,0.25)]"
            : "border-brand-200 bg-gradient-to-r from-brand-600 to-brand-700 text-white shadow-[0_16px_35px_rgba(124,92,255,0.22)]"
          : isDark
          ? "border-white/10 bg-white/5 text-white/85 hover:border-white/15 hover:bg-white/[0.075]"
          : "border-zinc-200 bg-white text-zinc-800 hover:border-zinc-300 hover:bg-zinc-50",
      ].join(" ")}
    >
      <span
        className={[
          "grid h-10 w-10 shrink-0 place-items-center rounded-2xl border transition-all duration-300",
          active
            ? "border-white/15 bg-white/10"
            : isDark
            ? "border-white/10 bg-white/5 group-hover:bg-white/10"
            : "border-zinc-200 bg-zinc-50 group-hover:bg-white",
        ].join(" ")}
      >
        <Icon
          className={[
            "h-5 w-5 transition",
            active ? "text-white" : isDark ? "text-brand-300" : "text-brand-600",
          ].join(" ")}
        />
      </span>

      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-extrabold">{label}</span>
        {hint ? (
          <span
            className={[
              "mt-0.5 block truncate text-xs",
              active ? "text-white/80" : isDark ? "text-white/45" : "text-zinc-500",
            ].join(" ")}
          >
            {hint}
          </span>
        ) : null}
      </span>

      {bloqueado && <Lock aria-hidden="true" className={["h-4 w-4 shrink-0", active ? "text-white" : isDark ? "text-white/45" : "text-zinc-400"].join(" ")} />}
      {!bloqueado && badge > 0 && (
        <span aria-hidden="true" className={["grid h-6 min-w-6 shrink-0 place-items-center rounded-full px-1.5 text-xs font-bold", active ? "bg-white text-brand-700" : "bg-[#25D366] text-white"].join(" ")}>
          {badge > 99 ? "99+" : badge}
        </span>
      )}

      <ChevronRight
        className={[
          "h-4 w-4 shrink-0 transition-all duration-300",
          active
            ? "translate-x-0 text-white/85"
            : isDark
            ? "text-white/20 group-hover:text-white/35"
            : "text-zinc-300 group-hover:text-zinc-400",
        ].join(" ")}
      />
    </button>
  );
}

function NavItemLink({ to, icon: Icon, label, hint, isDark }) {
  return (
    <Link
      to={to}
      className={[
        "group flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-all duration-300",
        isDark
          ? "border-white/10 bg-white/5 text-white/85 hover:border-white/15 hover:bg-white/[0.075]"
          : "border-zinc-200 bg-white text-zinc-800 hover:border-zinc-300 hover:bg-zinc-50",
      ].join(" ")}
    >
      <span
        className={[
          "grid h-10 w-10 shrink-0 place-items-center rounded-2xl border transition",
          isDark
            ? "border-white/10 bg-white/5 group-hover:bg-white/10"
            : "border-zinc-200 bg-zinc-50 group-hover:bg-white",
        ].join(" ")}
      >
        <Icon className={`h-5 w-5 ${isDark ? "text-brand-300" : "text-brand-600"}`} />
      </span>

      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-extrabold">{label}</span>
        {hint ? (
          <span
            className={`mt-0.5 block truncate text-xs ${
              isDark ? "text-white/45" : "text-zinc-500"
            }`}
          >
            {hint}
          </span>
        ) : null}
      </span>

      <ChevronRight
        className={`h-4 w-4 shrink-0 transition ${
          isDark
            ? "text-white/20 group-hover:text-white/35"
            : "text-zinc-300 group-hover:text-zinc-400"
        }`}
      />
    </Link>
  );
}

function SectionTitle({ children, isDark }) {
  return (
    <p
      className={`px-2 text-[11px] font-extrabold uppercase tracking-[0.14em] ${
        isDark ? "text-white/35" : "text-zinc-400"
      }`}
    >
      {children}
    </p>
  );
}

const Sidebar = ({ section, changeSection, sidebarOpen, setSidebarOpen, notificationControl, plano }) => {
  const { user, logout: authLogout } = useAuth();
  // Item fora do plano: continua no menu com cadeado e leva à explicação de como liberar.
  const bloqueio = recurso => (permite(plano, recurso) ? undefined : nomePlano(RECURSOS[recurso].minimo));
  const mesasLiberadas = permite(plano, "MESAS"), whatsappLiberado = permite(plano, "WHATSAPP");
  const gestao = !user?.papel || ["DONO", "GERENTE"].includes(user.papel);
  const [mobile, setMobile] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches);
  useEffect(() => {
    const query = window.matchMedia('(max-width: 767px)');
    const update = () => setMobile(query.matches);
    update(); query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem("navbar-theme-override") || "dark";
  });

  const navigate = useNavigate();

  const isDark = theme === "dark";

  // Mesas chamando o garçom ou pedindo a conta: contador no item Mesas.
  const [mesasChamando, setMesasChamando] = useState(0);
  useEffect(() => {
    const empresaId = user?.empresaId;
    if (!empresaId || !mesasLiberadas) return undefined;
    let ativo = true, espera = null;
    const contar = () => apiFetch(`${API_BASE_URL}/empresas/${empresaId}/mesas`, { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } })
      .then(res => (res.ok ? res.json() : null))
      .then(lista => { if (ativo && Array.isArray(lista)) setMesasChamando(lista.filter(m => m.situacao === "CHAMANDO" || m.situacao === "CONTA").length); })
      .catch(() => {});
    const aoEvento = () => { clearTimeout(espera); espera = setTimeout(contar, 500); };
    contar();
    window.addEventListener("geste-mesas", aoEvento);
    const timer = setInterval(contar, 60000);
    return () => { ativo = false; clearTimeout(espera); clearInterval(timer); window.removeEventListener("geste-mesas", aoEvento); };
  }, [user?.empresaId, mesasLiberadas]);

  // Conversas do WhatsApp com mensagens não lidas: contador no item Atendimento.
  const [conversasNaoLidas, setConversasNaoLidas] = useState(0);
  useEffect(() => {
    const empresaId = user?.empresaId;
    if (!empresaId || !whatsappLiberado) return undefined;
    let ativo = true, espera = null;
    const contar = () => apiFetch(`${API_BASE_URL}/empresas/${empresaId}/atendimento/conversas`, { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } })
      .then(res => (res.ok ? res.json() : null))
      .then(lista => { if (ativo && Array.isArray(lista)) setConversasNaoLidas(lista.filter(c => Number(c.naoLidas) > 0).length); })
      .catch(() => {});
    const aoEvento = () => { clearTimeout(espera); espera = setTimeout(contar, 800); };
    contar();
    window.addEventListener("geste-atendimento", aoEvento);
    const timer = setInterval(contar, 60000);
    return () => { ativo = false; clearTimeout(espera); clearInterval(timer); window.removeEventListener("geste-atendimento", aoEvento); };
  }, [user?.empresaId, whatsappLiberado]);

  // Endereço público do cardápio deste restaurante (o link antigo ia para /produtos, rota inexistente).
  const [slugLoja, setSlugLoja] = useState(null);
  useEffect(() => {
    let ativo = true;
    apiFetch(`${API_BASE_URL}/public/restaurantes/me`, { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => { if (ativo && data?.slug) setSlugLoja(data.slug); })
      .catch(() => {});
    return () => { ativo = false; };
  }, [user?.empresaId]);

  useEffect(() => {
    const syncTheme = () => {
      setTheme(localStorage.getItem("navbar-theme-override") || "dark");
    };

    window.addEventListener("storage", syncTheme);
    syncTheme();

    return () => window.removeEventListener("storage", syncTheme);
  }, []);

  const perms = useMemo(() => {
    const roles = normalizeRoles(user?.roles || []);
    return buildPermissions(roles);
  }, [user?.roles]);

  const closeMobile = () => setSidebarOpen?.(false);

  const handleLogout = () => {
    authLogout();
    navigate("/dashboard/login", { replace: true });
  };

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    localStorage.setItem("navbar-theme-override", next);
    setTheme(next);
    window.dispatchEvent(new Event("storage"));
  };

  const themeLabel = isDark ? "Modo Escuro" : "Modo Claro";


  return (
    <>
      <div
        className={[
          "fixed inset-0 z-30 transition-opacity md:hidden",
          isDark ? "bg-black/60 backdrop-blur-[4px]" : "bg-black/40 backdrop-blur-[2px]",
          sidebarOpen
            ? "pointer-events-auto opacity-100"
            : "pointer-events-none opacity-0",
        ].join(" ")}
        onClick={closeMobile}
      />

      <aside
        inert={mobile && !sidebarOpen ? "" : undefined}
        aria-hidden={mobile && !sidebarOpen ? true : undefined}
        className={[
          // md:sticky + h-screen: a barra fica na altura da tela com rolagem própria. Antes esticava até o fim
          // da página (5 mil px) com backdrop-blur, o que deixava a rolagem pesada.
          "fixed inset-y-0 left-0 z-40 w-[310px] transform border-r md:sticky md:top-0 md:z-0 md:h-screen md:w-72 md:shrink-0 md:translate-x-0",
          "transition-transform duration-300",
          isDark
            ? "border-white/10 bg-[#121212]/95 shadow-[0_25px_70px_rgba(0,0,0,0.45)]"
            : "border-zinc-200 bg-white/95 shadow-xl md:shadow-sm",
          sidebarOpen ? "translate-x-0" : "-translate-x-full",
        ].join(" ")}
      >
        <div className="flex h-full flex-col">
          <div
            className={`px-6 pb-5 pt-6 border-b ${
              isDark ? "border-white/10" : "border-zinc-100"
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={[
                    "grid h-12 w-12 place-items-center rounded-3xl text-white",
                    "bg-gradient-to-br from-brand-600 to-brand-700",
                    "shadow-[0_14px_30px_rgba(124,92,255,0.28)]",
                  ].join(" ")}
                >
                  <LayoutDashboard className="h-6 w-6" />
                </span>

                <div className="min-w-0">
                  <p
                    className={`truncate text-sm font-extrabold ${
                      isDark ? "text-white" : "text-zinc-900"
                    }`}
                  >
                    Painel do Restaurante
                  </p>
                  <p
                    className={`truncate text-xs ${
                      isDark ? "text-white/45" : "text-zinc-500"
                    }`}
                  >
                    {perms.isAdmin ? "Administrador"
                      : perms.isRestaurantStaff ? "Operador"
                      : "Visitante"}
                  </p>
                </div>
              </div>

              <button
                onClick={closeMobile}
                className={[
                  "md:hidden grid h-10 w-10 place-items-center rounded-2xl border transition",
                  isDark
                    ? "border-white/10 bg-white/5 text-white/70 hover:bg-white/10 hover:text-white"
                    : "border-zinc-200 bg-white text-zinc-500 hover:bg-zinc-50 hover:text-zinc-800",
                ].join(" ")}
                aria-label="Fechar menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 flex items-center gap-2">
            <button
              onClick={toggleTheme}
              className={[
                "min-h-11 min-w-0 flex-1 flex items-center justify-between rounded-xl border px-3 py-2 transition-colors",
                isDark
                  ? "border-white/10 bg-white/5 text-white hover:bg-white/10"
                  : "border-zinc-200 bg-zinc-50 text-ink hover:bg-zinc-100",
              ].join(" ")}
            >
              <span className="flex items-center gap-2 text-sm font-bold">
                {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                {themeLabel}
              </span>

              <span
                className={`text-[10px] font-extrabold uppercase tracking-[0.14em] ${
                  isDark ? "text-white/40" : "text-zinc-400"
                }`}
              >

              </span>
            </button>
              <div className="hidden md:block">{notificationControl}</div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-4 py-4">
            <nav className="space-y-5">
              <div className="space-y-3">
                <SectionTitle isDark={isDark}>Gestão</SectionTitle>

                <div className="space-y-2">
                  <NavItemButton
                    active={section === "produtos"}
                    onClick={() => {
                      changeSection("produtos");
                      closeMobile();
                    }}
                    icon={Package}
                    label="Produtos / Cardápio"
                    hint="Itens, preços e disponibilidade"
                    isDark={isDark}
                  />

                  <NavItemButton
                    active={section === "usuarios"}
                    onClick={() => {
                      changeSection("usuarios");
                      closeMobile();
                    }}
                    icon={UserCog}
                    label="Equipe"
                    hint="Donos, gerentes e atendentes"
                    isDark={isDark}
                  />

                  <NavItemButton
                    active={section === "clientes"}
                    onClick={() => {
                      changeSection("clientes");
                      closeMobile();
                    }}
                    icon={Users}
                    label="Clientes"
                    hint="Quem já comprou no restaurante"
                    isDark={isDark}
                  />

                  <NavItemButton
                    active={section === "pedidos"}
                    onClick={() => {
                      changeSection("pedidos");
                      closeMobile();
                    }}
                    icon={ShoppingCart}
                    label="Pedidos"
                    hint="Acompanhe pedidos em tempo real"
                    isDark={isDark}
                  />

                  <NavItemButton
                    active={section === "mesas"}
                    onClick={() => {
                      changeSection("mesas");
                      closeMobile();
                    }}
                    icon={Armchair}
                    label="Mesas"
                    hint="Comandas, chamados e contas"
                    badge={mesasChamando}
                    bloqueado={bloqueio("MESAS")}
                    badgeLabel={`${mesasChamando} ${mesasChamando === 1 ? "mesa chamando" : "mesas chamando"}`}
                    isDark={isDark}
                  />

                  <NavItemButton
                    active={section === "atendimento"}
                    onClick={() => {
                      changeSection("atendimento");
                      closeMobile();
                    }}
                    icon={MessageCircle}
                    label="Atendimento"
                    hint="Conversas do WhatsApp"
                    badge={conversasNaoLidas}
                    bloqueado={bloqueio("WHATSAPP")}
                    badgeLabel={`${conversasNaoLidas} ${conversasNaoLidas === 1 ? "conversa com mensagem não lida" : "conversas com mensagens não lidas"}`}
                    isDark={isDark}
                  />

                  <NavItemButton
                    active={section === "cupons"}
                    onClick={() => {
                      changeSection("cupons");
                      closeMobile();
                    }}
                    icon={TicketPercent}
                    label="Cupons"
                    hint="Descontos, regras e vigência"
                    isDark={isDark}
                  />

                  {gestao && <NavItemButton active={section === "insumos"} onClick={() => { changeSection("insumos"); closeMobile(); }} icon={Package} label="Insumos e custos" hint="Inventário e fichas técnicas" bloqueado={bloqueio("INSUMOS_CUSTOS")} isDark={isDark} />}
                  {gestao && <NavItemButton
                    active={section === "analytics"}
                    onClick={() => {
                      changeSection("analytics");
                      closeMobile();
                    }}
                    icon={BarChart3}
                    label="Analytics"
                    hint="Métricas e desempenho"
                    isDark={isDark}
                  />}

                  <NavItemButton
                    active={section === "qrcode"}
                    onClick={() => {
                      changeSection("qrcode");
                      closeMobile();
                    }}
                    icon={QrCode}
                    label="QR Code Cardápio"
                    hint="Gerar QR codes para mesas"
                    isDark={isDark}
                  />

                  <NavItemButton
                    active={section === "fidelidade"}
                    onClick={() => {
                      changeSection("fidelidade");
                      closeMobile();
                    }}
                    icon={Trophy}
                    label="Fidelidade"
                    hint="Pontos, níveis e recompensas"
                    bloqueado={bloqueio("FIDELIDADE")}
                    isDark={isDark}
                  />

                  <NavItemButton
                    active={section === "restaurante"}
                    onClick={() => {
                      changeSection("restaurante");
                      closeMobile();
                    }}
                    icon={Store}
                    label="Meu restaurante"
                    hint={plano?.emTeste ? `Teste grátis · ${plano.diasTeste} ${plano.diasTeste === 1 ? "dia" : "dias"}` : plano ? `Plano ${nomePlano(plano.planoEfetivo)}` : "Dados da loja, plano e conexões"}
                    isDark={isDark}
                  />
                </div>
              </div>

              <div className={`h-px ${isDark ? "bg-white/10" : "bg-zinc-100"}`} />

              <div className="space-y-3">
                <SectionTitle isDark={isDark}>Navegação</SectionTitle>

                <div className="space-y-2">
                  <NavItemLink
                    to="/"
                    icon={Home}
                    label="Home"
                    hint="Página inicial"
                    isDark={isDark}
                  />

                  {slugLoja && (
                    <NavItemLink
                      to={`/restaurante/${slugLoja}`}
                      icon={Store}
                      label="Visitar Loja"
                      hint="Ver o cardápio como o cliente vê"
                      isDark={isDark}
                    />
                  )}
                </div>
              </div>

              <div className={`h-px ${isDark ? "bg-white/10" : "bg-zinc-100"}`} />

              <div className="space-y-3">
                <SectionTitle isDark={isDark}>Conta</SectionTitle>

                {user ? (
                  <button
                    onClick={() => {
                      handleLogout();
                      closeMobile();
                    }}
                    className={[
                      "flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left text-sm font-extrabold transition-all duration-300",
                      isDark
                        ? "border-red-500/20 bg-red-500/10 text-red-200 hover:bg-red-500/15"
                        : "border-red-200 bg-red-50 text-red-700 hover:bg-red-100",
                    ].join(" ")}
                  >
                    <span
                      className={[
                        "grid h-10 w-10 shrink-0 place-items-center rounded-2xl border",
                        isDark
                          ? "border-brand-600/20 bg-white/5"
                          : "border-red-200 bg-white",
                      ].join(" ")}
                    >
                      <LogOut className={`h-5 w-5 ${isDark ? "text-red-300" : "text-red-600"}`} />
                    </span>

                    <span className="min-w-0 flex-1">
                      <span className="block truncate">Sair</span>
                      <span
                        className={`block truncate text-xs font-semibold ${
                          isDark ? "text-red-300/70" : "text-red-500"
                        }`}
                      >
                        Encerrar sessão atual
                      </span>
                    </span>
                  </button>
                ) : (
                  <Link
                    to="/dashboard/login"
                    onClick={closeMobile}
                    className="block rounded-2xl bg-gradient-to-r from-brand-600 to-brand-700 px-4 py-3 text-center font-extrabold text-white transition-all duration-300 hover:shadow-[0_14px_30px_rgba(124,92,255,0.25)]"
                  >
                    Fazer Login
                  </Link>
                )}
              </div>
            </nav>
          </div>

          <div className={`px-4 py-4 border-t ${isDark ? "border-white/10" : "border-zinc-100"}`}>
            <div
              className={[
                "rounded-2xl border px-4 py-3",
                isDark
                  ? "border-white/10 bg-white/5"
                  : "border-zinc-200 bg-zinc-50",
              ].join(" ")}
            >
              <p className={`text-xs font-bold ${isDark ? "text-white/85" : "text-zinc-700"}`}>
                Dica rápida
              </p>
              <p
                className={`mt-1 text-[11px] leading-relaxed ${
                  isDark ? "text-white/45" : "text-zinc-500"
                }`}
              >
                Use{" "}
                <span className={`font-semibold ${isDark ? "text-white/80" : "text-zinc-700"}`}>
                  Pedidos
                </span>{" "}
                para acompanhar cozinha e entregas,{" "}
                <span className={`font-semibold ${isDark ? "text-white/80" : "text-zinc-700"}`}>
                  Equipe
                </span>{" "}
                para acessos internos e{" "}
                <span className={`font-semibold ${isDark ? "text-white/80" : "text-zinc-700"}`}>
                  Clientes
                </span>{" "}
                para relacionamento.
              </p>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
};

NavItemButton.propTypes = { active: PropTypes.bool, onClick: PropTypes.func, icon: PropTypes.elementType.isRequired, label: PropTypes.string.isRequired, hint: PropTypes.string, isDark: PropTypes.bool, badge: PropTypes.number, badgeLabel: PropTypes.string, bloqueado: PropTypes.string };
NavItemLink.propTypes = { to: PropTypes.string.isRequired, icon: PropTypes.elementType.isRequired, label: PropTypes.string.isRequired, hint: PropTypes.string, isDark: PropTypes.bool };
SectionTitle.propTypes = { children: PropTypes.node, isDark: PropTypes.bool };
Sidebar.propTypes = { section: PropTypes.string, changeSection: PropTypes.func.isRequired, sidebarOpen: PropTypes.bool, setSidebarOpen: PropTypes.func.isRequired, notificationControl: PropTypes.node,
  plano: PropTypes.shape({ emTeste: PropTypes.bool, diasTeste: PropTypes.number, planoEfetivo: PropTypes.string, recursos: PropTypes.object }) };

export default Sidebar;
