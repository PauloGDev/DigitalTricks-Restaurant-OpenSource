import { useState, useEffect, lazy, Suspense } from "react";
import { useNavigate } from "react-router-dom";
import { Menu } from "lucide-react";
import DashboardNotifications from "../components/dashboard/DashboardNotifications";
import PageTitle from "../context/PageTitle";
import Sidebar from "../components/dashboard/SideBar";
// Cada aba é carregada só quando aberta: o painel inicial não baixa o código de todas as seções.
const GerenciarInsumos = lazy(() => import("../components/dashboard/GerenciarInsumos"));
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
const GerenciarMesas = lazy(() => import("../components/dashboard/GerenciarMesas"));
import { useRestaurantNotifications } from "../context/RestaurantNotificationContext";
import { useAuth } from "../context/AuthContext";
import usePlano from "../hooks/usePlano.js";
import PlanoBloqueado from "../components/dashboard/plano/PlanoBloqueado.jsx";
import { Workspace } from "../components/dashboard/DashboardUI";
import { RECURSO_DA_SECAO, permite } from "../utils/planos.js";

const Dashboard = () => {
  const navigate = useNavigate();
  const [section, setSection] = useState("pedidos");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [pedidoRefreshKey, setPedidoRefreshKey] = useState(0);
  const [theme, setTheme] = useState(
    localStorage.getItem("navbar-theme-override") || "dark"
  );

  const { user, loadingAuth } = useAuth();
  const plano = usePlano(user?.empresaId);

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

  const { ultimoPedido } = useRestaurantNotifications();

  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.replace("#", "");

      if (
        ["insumos", "produtos", "usuarios", "clientes", "pedidos", "mesas", "cupons", "analytics", "perfil", "restaurante", "qrcode", "fidelidade", "atendimento"].includes(hash)
      ) {
        // "Perfil" agora fica dentro de "Meu restaurante".
        setSection(hash === "perfil" ? "restaurante" : hash);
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

  const irParaPedidos = () => changeSection("pedidos");

  const renderSection = {
    insumos: <GerenciarInsumos key={empresaId} isDark={isDark} empresaId={empresaId} />,
    produtos: <GerenciarProdutos user={user} />,
    usuarios: <GerenciarUsuarios isDark={isDark} empresaId={empresaId} />,
    clientes: <GerenciarClientes isDark={isDark} empresaId={empresaId} />,
    pedidos: <GerenciarPedidos isDark={isDark} refreshKey={pedidoRefreshKey} />,
    cupons: <GerenciarCupons isDark={isDark} user={user} />,
    analytics: <DashboardAnalytics isDark={isDark} empresaId={empresaId} />,
    restaurante: <GerenciarPerfil isDark={isDark} empresaId={empresaId} />,
    qrcode: <GerenciarQRCode isDark={isDark} empresaId={empresaId} />,
    fidelidade: <GerenciarFidelidade isDark={isDark} empresaId={empresaId} />,
    atendimento: <AtendimentoWhatsApp isDark={isDark} empresaId={empresaId} />,
    mesas: <GerenciarMesas isDark={isDark} empresaId={empresaId} />,
  }[section];
  const recursoDaSecao = RECURSO_DA_SECAO[section];
  const gestao = ["DONO", "GERENTE"].includes(user?.papel);
  const conteudo = recursoDaSecao && !permite(plano, recursoDaSecao)
    ? <PlanoBloqueado recurso={recursoDaSecao} isDark={isDark} />
    : ["analytics", "insumos"].includes(section) && user?.papel && !gestao
    ? <Workspace isDark={isDark}><div className="dw-empty" role="note"><h3 className="dw-panel-title">Área da gestão</h3><p className="dw-muted">Só dono e gerente veem os números do restaurante.</p></div></Workspace>
    : renderSection;

  const sectionLabel =
    section === "pedidos"
      ? "Pedidos"
      : section === "insumos"
      ? "Insumos e fichas técnicas"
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
      : section === "restaurante"
      ? "Meu restaurante"
      : section === "qrcode"
      ? "QR Code Cardápio"
      : section === "fidelidade"
      ? "Fidelidade"
      : section === "atendimento"
      ? "Atendimento WhatsApp"
      : section === "mesas"
      ? "Mesas"
      : "Dashboard";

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
        plano={plano}
        notificationControl={<DashboardNotifications isDark={isDark} onOrders={irParaPedidos} />}
      />

      <main className="min-w-0 flex-1 min-h-screen px-3 pb-8 pt-20 sm:px-5 lg:px-7 md:pt-5">
        <PageTitle title={`Dashboard | ${sectionLabel}`} />
        <h1 className="sr-only">{sectionLabel}</h1>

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
          <p className="min-w-0 flex-1 font-display text-sm font-extrabold">Geste</p>
          <DashboardNotifications isDark={isDark} onOrders={irParaPedidos} />
        </div>

        <div>
          {/* Conteúdo direto, sem moldura extra (cada seção já tem os próprios cards). */}
          <Suspense
            fallback={
              <div role="status" className={["rounded-2xl border p-8 text-center text-sm", isDark ? "border-white/10 text-white/60" : "border-zinc-200 bg-white text-zinc-500"].join(" ")}>
                Carregando {sectionLabel.toLowerCase()}…
              </div>
            }
          >
            {conteudo}
          </Suspense>
        </div>
      </main>
    </section>
  );
};

export default Dashboard;
