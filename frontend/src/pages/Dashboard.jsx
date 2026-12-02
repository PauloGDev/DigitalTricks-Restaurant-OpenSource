import { useState, useEffect, useMemo, lazy, Suspense } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, ShoppingBag, ChevronRight, Package, Users, TicketPercent, BarChart3, Store, QrCode, Trophy, Menu, MessageCircle } from "lucide-react";
import PageTitle from "../context/PageTitle";
import Sidebar from "../components/dashboard/SideBar";
// Cada aba é carregada só quando aberta: o painel inicial não baixa o código de todas as seções.
const GerenciarProdutos = lazy(() => import("../components/dashboard/GerenciarProdutos"));
const GerenciarUsuarios = lazy(() => import("../components/dashboard/GerenciarUsuarios"));
const GerenciarClientes = lazy(() => import("../components/dashboard/GerenciarClientes"));
const GerenciarPedidos = lazy(() => import("../components/dashboard/GerenciarPedidos"));
const GerenciarCupons = lazy(() => import("../components/dashboard/cupons/GerenciarCupons"));
const DashboardAnalytics = lazy(() => import("../components/dashboard/analytics/DashboardAnalytics"));
const GerenciarPerfil = lazy(() => import("../components/dashboard/GerenciarPerfil"));
const GerenciarQRCode = lazy(() => import("../components/dashboard/GerenciarQRCode"));
const GerenciarFidelidade = lazy(() => import("../components/dashboard/GerenciarFidelidade"));
const AtendimentoWhatsApp = lazy(() => import("../components/dashboard/AtendimentoWhatsApp"));
import { useRestaurantNotifications } from "../context/RestaurantNotificationContext";
import { useAuth } from "../context/AuthContext";

const formatCurrency = (value) =>
  new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(Number(value || 0));

const Dashboard = () => {
  const navigate = useNavigate();
  const [section, setSection] = useState("pedidos");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [pedidoRefreshKey, setPedidoRefreshKey] = useState(0);
  const [theme, setTheme] = useState(
    localStorage.getItem("navbar-theme-override") || "dark"
  );

  const { user, loadingAuth } = useAuth();

  useEffect(() => {
    if (!loadingAuth && !user) {
      navigate("/dashboard/login", { replace: true });
    }
  }, [user, loadingAuth, navigate]);

  const empresaId = user?.empresaId;

  useEffect(() => {
    const syncTheme = () => {
      setTheme(localStorage.getItem("navbar-theme-override") || "dark");
    };

    window.addEventListener("storage", syncTheme);
    syncTheme();

    return () => window.removeEventListener("storage", syncTheme);
  }, []);

  const isDark = theme === "dark";

  const {
    conectado,
    notificacoes,
    ultimoPedido,
    quantidadeNaoLidas,
    marcarTodasComoLidas,
    limparNotificacoes,
  } = useRestaurantNotifications();

  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.replace("#", "");

      if (
        ["produtos", "usuarios", "clientes", "pedidos", "cupons", "analytics", "perfil", "qrcode", "fidelidade", "atendimento"].includes(hash)
      ) {
        setSection(hash);
      }
    };

    handleHashChange();
    window.addEventListener("hashchange", handleHashChange);

    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  useEffect(() => {
    if (!ultimoPedido) return;
    setPedidoRefreshKey((prev) => prev + 1);
  }, [ultimoPedido]);

  const changeSection = (key) => {
    window.location.hash = key;
    setSection(key);
    setSidebarOpen(false);
  };

  const abrirNotificacoes = () => {
    const proximoEstado = !notifOpen;
    setNotifOpen(proximoEstado);

    if (proximoEstado) {
      marcarTodasComoLidas();
    }
  };

  const irParaPedidos = () => {
    changeSection("pedidos");
    setNotifOpen(false);
    marcarTodasComoLidas();
  };

  const renderSection = {
    produtos: <GerenciarProdutos user={user} />,
    usuarios: <GerenciarUsuarios isDark={isDark} empresaId={empresaId} />,
    clientes: <GerenciarClientes isDark={isDark} empresaId={empresaId} />,
    pedidos: <GerenciarPedidos isDark={isDark} refreshKey={pedidoRefreshKey} />,
    cupons: <GerenciarCupons isDark={isDark} user={user} />,
    analytics: <DashboardAnalytics isDark={isDark} empresaId={empresaId} />,
    perfil: <GerenciarPerfil isDark={isDark} empresaId={empresaId} />,
    qrcode: <GerenciarQRCode isDark={isDark} empresaId={empresaId} />,
    fidelidade: <GerenciarFidelidade isDark={isDark} empresaId={empresaId} />,
    atendimento: <AtendimentoWhatsApp isDark={isDark} empresaId={empresaId} />,
  }[section];

  const sectionLabel =
    section === "pedidos"
      ? "Pedidos"
      : section === "produtos"
      ? "Cardápio"
      : section === "cupons"
      ? "Cupons"
      : section === "usuarios"
      ? "Equipe"
      : section === "clientes"
      ? "Clientes"
      : section === "analytics"
      ? "Analytics"
      : section === "perfil"
      ? "Perfil do restaurante"
      : section === "qrcode"
      ? "QR Code Cardápio"
      : section === "fidelidade"
      ? "Fidelidade"
      : section === "atendimento"
      ? "Atendimento WhatsApp"
      : "Dashboard";

  const sectionMeta = useMemo(() => {
    if (section === "pedidos") {
      return {
        icon: ShoppingBag,
        badge: "Operação ao vivo",
        badgeClass: isDark
          ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-300"
          : "border-emerald-200 bg-emerald-50 text-emerald-700",
      };
    }

    if (section === "produtos") {
      return {
        icon: Package,
        badge: "Cardápio ativo",
        badgeClass: isDark
          ? "border-sky-500/20 bg-sky-500/10 text-sky-300"
          : "border-sky-200 bg-sky-50 text-sky-700",
      };
    }

    if (section === "usuarios") {
      return {
        icon: Users,
        badge: "Controle interno",
        badgeClass: isDark
          ? "border-violet-500/20 bg-violet-500/10 text-violet-300"
          : "border-violet-200 bg-violet-50 text-violet-700",
      };
    }

    if (section === "clientes") {
      return {
        icon: Users,
        badge: "Relacionamento",
        badgeClass: isDark
          ? "border-cyan-500/20 bg-cyan-500/10 text-cyan-300"
          : "border-cyan-200 bg-cyan-50 text-cyan-700",
      };
    }

    if (section === "cupons") {
      return {
        icon: TicketPercent,
        badge: "Promoções em foco",
        badgeClass: isDark
          ? "border-amber-500/20 bg-amber-500/10 text-amber-300"
          : "border-amber-200 bg-amber-50 text-amber-700",
      };
    }

    if (section === "perfil") {
      return {
        icon: Store,
        badge: "Configurações",
        badgeClass: isDark
          ? "border-gray-500/20 bg-gray-500/10 text-gray-300"
          : "border-gray-200 bg-gray-50 text-gray-700",
      };
    }

    if (section === "atendimento") {
      return {
        icon: MessageCircle,
        badge: "WhatsApp",
        badgeClass: isDark
          ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-300"
          : "border-emerald-200 bg-emerald-50 text-emerald-700",
      };
    }

    if (section === "fidelidade") {
      return {
        icon: Trophy,
        badge: "Programa de pontos",
        badgeClass: isDark
          ? "border-purple-500/20 bg-purple-500/10 text-purple-300"
          : "border-purple-200 bg-purple-50 text-purple-700",
      };
    }

    return {
      icon: BarChart3,
      badge: "Inteligência de negócio",
      badgeClass: isDark
        ? "border-fuchsia-500/20 bg-fuchsia-500/10 text-fuchsia-300"
        : "border-fuchsia-200 bg-fuchsia-50 text-fuchsia-700",
    };
  }, [section, isDark]);

  const CurrentSectionIcon = sectionMeta.icon;

  if (loadingAuth || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-night">
        <div className="w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <section
      className={[
        "min-h-screen flex transition-colors duration-300",
        isDark ? "bg-night text-white" : "bg-canvas text-ink",
      ].join(" ")}
    >
      <Sidebar
        section={section}
        changeSection={changeSection}
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
      />

      <main className="min-w-0 flex-1 min-h-screen px-4 pb-10 pt-20 sm:px-6 lg:px-10 md:pt-6">
        <PageTitle title={`Dashboard | ${sectionLabel}`} />

        {/* Barra do celular: sem ela não havia como abrir o menu lateral em telas pequenas. */}
        <div
          className={[
            "fixed inset-x-0 top-0 z-20 flex h-16 items-center gap-3 border-b px-4 backdrop-blur-xl md:hidden",
            isDark ? "border-white/10 bg-night/85 text-white" : "border-zinc-200 bg-white/90 text-ink",
          ].join(" ")}
        >
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Abrir menu"
            aria-expanded={sidebarOpen}
            className={[
              "grid h-11 w-11 place-items-center rounded-2xl border transition",
              isDark ? "border-white/10 bg-white/5 hover:bg-white/10" : "border-zinc-200 bg-white hover:bg-zinc-50",
            ].join(" ")}
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <p className="font-display text-sm font-extrabold leading-tight">Geste</p>
            <p className={["truncate text-xs", isDark ? "text-white/55" : "text-zinc-500"].join(" ")}>{sectionLabel}</p>
          </div>
        </div>

        <div className="space-y-5">
          {/* Cabeçalho único e compacto da aba (antes eram três blocos empilhados antes do conteúdo). */}
          <div
            className={[
              "relative rounded-2xl border transition-colors duration-300",
              isDark ? "border-white/10 bg-white/[0.03]" : "border-zinc-200 bg-white shadow-card",
            ].join(" ")}
          >
            <div className="relative px-4 py-3 sm:px-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                {/* No celular o título já aparece na barra superior. */}
                <div className="hidden min-w-0 items-center gap-3 md:flex">
                  <div
                    className={[
                      "grid h-10 w-10 shrink-0 place-items-center rounded-xl border",
                      isDark
                        ? "border-brand-600/20 bg-gradient-to-br from-brand-600/20 to-brand-700/10 text-brand-300"
                        : "border-brand-200 bg-gradient-to-br from-brand-50 to-white text-brand-600",
                    ].join(" ")}
                  >
                    <CurrentSectionIcon className="h-5 w-5" />
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="font-display text-lg font-extrabold sm:text-xl">{sectionLabel}</h1>

                      <span
                        className={[
                          "inline-flex items-center rounded-full border px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.12em]",
                          sectionMeta.badgeClass,
                        ].join(" ")}
                      >
                        {sectionMeta.badge}
                      </span>
                    </div>

                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={[
                      "inline-flex items-center gap-2 rounded-full border px-3 py-2 text-xs font-bold",
                      conectado
                        ? isDark
                          ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-300"
                          : "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : isDark
                        ? "border-white/10 bg-white/5 text-white/70"
                        : "border-zinc-200 bg-zinc-100 text-zinc-600",
                    ].join(" ")}
                  >
                    <span
                      className={[
                        "h-2 w-2 rounded-full",
                        conectado ? "bg-emerald-400" : isDark ? "bg-white/35" : "bg-zinc-400",
                      ].join(" ")}
                    />
                    {conectado ? "Tempo real ativo" : "Reconectando..."}
                  </span>

                  <div className="relative">
                    <button
                      type="button"
                      onClick={abrirNotificacoes}
                      className={[
                        "relative rounded-2xl border p-3 transition-all duration-300 hover:scale-[1.02]",
                        isDark
                          ? "border-white/10 bg-white/5 text-white hover:bg-white/10"
                          : "border-zinc-200 bg-white text-zinc-700 hover:bg-canvas",
                      ].join(" ")}
                      aria-label="Abrir notificações"
                    >
                      <Bell className="h-5 w-5" />

                      {quantidadeNaoLidas > 0 && (
                        <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-brand-600 px-1 text-[11px] font-bold text-white shadow-lg">
                          {quantidadeNaoLidas > 99 ? "99+" : quantidadeNaoLidas}
                        </span>
                      )}
                    </button>

                    {notifOpen && (
                      <div
                        className={[
                          "absolute right-0 z-30 mt-3 w-[min(360px,calc(100vw-2rem))] overflow-hidden rounded-3xl border backdrop-blur-2xl shadow-2xl",
                          isDark
                            ? "border-white/10 bg-[#121212]"
                            : "border-zinc-200 bg-white",
                        ].join(" ")}
                      >
                        <div
                          className={[
                            "flex items-center justify-between border-b px-4 py-4",
                            isDark ? "border-white/10" : "border-zinc-100",
                          ].join(" ")}
                        >
                          <div>
                            <p className="text-sm font-extrabold">Notificações</p>
                            <p
                              className={[
                                "text-xs",
                                isDark ? "text-white/45" : "text-zinc-500",
                              ].join(" ")}
                            >
                              Novos pedidos em tempo real
                            </p>
                          </div>

                          {notificacoes.length > 0 && (
                            <button
                              type="button"
                              onClick={limparNotificacoes}
                              className="text-xs font-bold text-brand-500 transition hover:opacity-80"
                            >
                              Limpar
                            </button>
                          )}
                        </div>

                        <div className="max-h-96 overflow-y-auto">
                          {notificacoes.length === 0 ? (
                            <div
                              className={[
                                "px-4 py-8 text-center text-sm",
                                isDark ? "text-white/45" : "text-zinc-500",
                              ].join(" ")}
                            >
                              Nenhuma notificação por enquanto.
                            </div>
                          ) : (
                            notificacoes.slice(0, 10).map((n, index) => (
                              <button
                                key={`${n.pedidoId}-${index}`}
                                type="button"
                                onClick={irParaPedidos}
                                className={[
                                  "flex w-full items-start gap-3 border-b px-4 py-4 text-left transition-all duration-300",
                                  isDark
                                    ? "border-white/10 hover:bg-white/5"
                                    : "border-zinc-100 hover:bg-canvas",
                                  !n.lida
                                    ? isDark
                                      ? "bg-brand-500/5"
                                      : "bg-brand-50/70"
                                    : "",
                                ].join(" ")}
                              >
                                <div
                                  className={[
                                    "mt-0.5 rounded-2xl p-2",
                                    isDark
                                      ? "bg-brand-500/10 text-brand-300"
                                      : "bg-brand-100 text-brand-600",
                                  ].join(" ")}
                                >
                                  <ShoppingBag className="h-4 w-4" />
                                </div>

                                <div className="min-w-0 flex-1">
                                  <p className="text-sm font-bold">
                                    {String(n.tipo || "").startsWith("PAGAMENTO_") ? `Atenção ao pagamento #${n.pedidoId}` : `Novo pedido #${n.pedidoId}`}
                                  </p>
                                  <p
                                    className={[
                                      "mt-1 text-sm",
                                      isDark ? "text-white/60" : "text-zinc-600",
                                    ].join(" ")}
                                  >
                                    {String(n.tipo || "").startsWith("PAGAMENTO_") ? n.mensagem : n.nomeCliente || "Cliente"}
                                  </p>
                                  <p
                                    className={[
                                      "mt-1 text-xs",
                                      isDark ? "text-white/40" : "text-zinc-500",
                                    ].join(" ")}
                                  >
                                    {n.status ? `Status: ${n.status}` : "Consulte os detalhes do pedido"}
                                  </p>
                                </div>

                                <ChevronRight
                                  className={[
                                    "mt-1 h-4 w-4 shrink-0",
                                    isDark ? "text-white/25" : "text-zinc-300",
                                  ].join(" ")}
                                />
                              </button>
                            ))
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                </div>
              </div>
            </div>
          </div>

          {/* Conteúdo direto, sem moldura extra (cada seção já tem os próprios cards). */}
          <Suspense
            fallback={
              <div role="status" className={["rounded-2xl border p-8 text-center text-sm", isDark ? "border-white/10 text-white/60" : "border-zinc-200 bg-white text-zinc-500"].join(" ")}>
                Carregando {sectionLabel.toLowerCase()}…
              </div>
            }
          >
            {renderSection}
          </Suspense>
        </div>
      </main>
    </section>
  );
};

export default Dashboard;
