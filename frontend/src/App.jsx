import { lazy, Suspense, useMemo } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import Home from "./pages/Home";
import NavBar from "./components/NavBar";
import Footer from "./components/Footer";
import { ToastContainer } from "react-toastify";
import ScrollToTop from "./utils/ScrollToTop";
import VinculoPedidosAutomatico from "./components/VinculoPedidosAutomatico";
import Error404 from "./pages/Error404";
import PrivacyNotice from "./components/PrivacyNotice";
import LoadingScreen from "./components/LoadingScreen";
const Cardapio = lazy(() => import("./pages/Cardapio"));
const PoliticaPrivacidade = lazy(() => import("./components/PoliticaPrivacidade"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
import CarrinhoPopup from "./context/CarrinhoPopup";
import PrivateRoute from "./context/PrivateRoute";
import PublicRoute from "./context/PublicRoute";
const Register = lazy(() => import("./pages/Register"));
const SuccessPage = lazy(() => import("./pages/SuccessPage"));
const CancelPage = lazy(() => import("./pages/CancelPage"));
const ForgotPassword = lazy(() => import("./pages/login/ForgotPassword"));
const RecuperarSenha = lazy(() => import("./pages/RecuperarSenha"));
const ResetPassword = lazy(() => import("./pages/login/ResetPassword"));
const DireitosPage = lazy(() => import("./pages/Direitos"));
const PedidoConfirmadoPage = lazy(() => import("./components/carrinhoPage/PedidoConfirmadoPage"));
const UserPanel = lazy(() => import("./pages/painel-usuario/UserPanel"));
const Perfil = lazy(() => import("./pages/Perfil"));
const PedidosPage = lazy(() => import("./pages/painel-usuario/PedidosPage"));
const Login = lazy(() => import("./pages/Login"));
const PedidosLocal = lazy(() => import("./pages/PedidosLocal"));
const CarrinhoPage = lazy(() => import("./components/CarrinhoPage"));
const PedidoFeitoPage = lazy(() => import("./pages/PedidoFeitoPage"));
const AguardandoPagamentoPage = lazy(() => import("./pages/AguardandoPagamentoPage"));
const RestaurantNotificationProvider = lazy(() => import("./context/RestaurantNotificationContext").then(module => ({ default: module.RestaurantNotificationProvider })));
const DashboardTV = lazy(() => import("./components/dashboard/pedidos/DashboardTV"));
import { useAuth } from "./context/AuthContext";
const LoginAdmin = lazy(() => import("./pages/login-admin/LoginAdmin"));
const RegisterAdmin = lazy(() => import("./pages/register-admin/RegisterAdmin"));
const MenuPublico = lazy(() => import("./pages/MenuPublico"));
import { normalizeRoles, getPrimaryRole, buildPermissions } from "./utils/acl";

const App = () => {
  const location = useLocation();
  const { user, loadingAuth } = useAuth();


  const pathname = location.pathname;

  const roles = useMemo(() => normalizeRoles(user?.roles || []), [user?.roles]);
  const role = useMemo(() => getPrimaryRole(roles), [roles]);
  const permissions = useMemo(() => buildPermissions(roles), [roles]);

  const isDashboard = pathname.startsWith("/dashboard");
  const isRestaurante = pathname.startsWith("/restaurante/");
  const isCarrinho = pathname.includes("/carrinho");
  const isRestaurantFlow = isRestaurante || isCarrinho || pathname.startsWith("/pedidos-local");

  const hideNavbar = useMemo(() => {
    if (permissions.canAccessDashboard) {
      return isDashboard || isRestaurantFlow;
    }

    if (permissions.isClientOnly) {
      return isDashboard || isRestaurantFlow;
    }

    return isDashboard || isRestaurantFlow;
  }, [permissions, isDashboard, isRestaurantFlow]);

  const hideFooter = useMemo(() => {
    if (permissions.canAccessDashboard) {
      return isDashboard || isRestaurantFlow;
    }

    if (permissions.isClientOnly) {
      return isDashboard || isRestaurantFlow;
    }

    return isDashboard || isRestaurantFlow;
  }, [permissions, isDashboard, isRestaurantFlow]);

  const showCarrinhoPopup = useMemo(() => {
    return !hideNavbar && permissions.isClientOnly;
  }, [hideNavbar, permissions.isClientOnly]);

  if (loadingAuth) {
    return (
      <div className="min-h-screen bg-canvas text-ink">
        <div className="absolute inset-0 z-50">
          <LoadingScreen />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-canvas text-ink">

      <ToastContainer />
      <ScrollToTop />
      <VinculoPedidosAutomatico />

      {!hideNavbar && (
        <div>
          {showCarrinhoPopup && <CarrinhoPopup />}

          <nav className="fixed left-0 top-0 z-20 w-full">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
              <NavBar />
            </div>
          </nav>
        </div>
      )}

      <Suspense fallback={<div role="status" className="min-h-screen bg-canvas px-6 py-28 text-center">Carregando página…</div>}>
      <Routes>
        <Route path="/pedidos-local" element={<PedidosLocal />} />
        <Route path="/pedidos-local/:pedidoId" element={<PedidosLocal key={pathname} />} />
        {/* Públicas */}
        <Route path="/" element={<Home />} />

        <Route path="/restaurante/:slug" element={<Cardapio />} />
        <Route path="/menu/:slug" element={<MenuPublico />} />
        <Route
          path="/restaurante/:slug/carrinho"
          element={<CarrinhoPage />}
        />

        <Route
          path="/pedido-confirmado/:pedidoId"
          element={<PedidoConfirmadoPage />}
        />
        <Route path="/pedido-feito" element={<PedidoFeitoPage />} />
        <Route path="/aguardando-pagamento" element={<AguardandoPagamentoPage />} />

        <Route
          path="/login"
          element={
            <PublicRoute>
              <Login />
            </PublicRoute>
          }
        />

        <Route
          path="/dashboard/login"
          element={
            <PublicRoute>
              <LoginAdmin />
            </PublicRoute>
          }
        />

        <Route
          path="/dashboard/register"
          element={
            <PublicRoute>
              <RegisterAdmin />
            </PublicRoute>
          }
        />

        <Route
          path="/direitos"
          element={
            <PublicRoute>
              <DireitosPage />
            </PublicRoute>
          }
        />
        <Route
          path="/recuperar-senha"
          element={
            <PublicRoute>
              <RecuperarSenha />
            </PublicRoute>
          }
        />
        <Route
          path="/forgot-password"
          element={
            <PublicRoute>
              <ForgotPassword />
            </PublicRoute>
          }
        />
        <Route
          path="/reset-password"
          element={
            <PublicRoute>
              <ResetPassword />
            </PublicRoute>
          }
        />
        <Route
          path="/register"
          element={
            <PublicRoute>
              <Register />
            </PublicRoute>
          }
        />

        {/* Cliente */}
        <Route
          path="/perfil"
          element={
            <PrivateRoute
              roles={["USER", "ADMIN", "GERENTE", "FUNCIONARIO", "SUPER_ADMIN"]}
              showDeniedScreen
            >
              <Perfil />
            </PrivateRoute>
          }
        />
        <Route
          path="/meu-painel"
          element={
            <PrivateRoute
              roles={["USER", "ADMIN", "GERENTE", "FUNCIONARIO", "SUPER_ADMIN"]}
              showDeniedScreen
            >
              <UserPanel />
            </PrivateRoute>
          }
        />
        <Route
          path="/meus-pedidos"
          element={
            <PrivateRoute
              role="USER"
              permissions={["canViewOrders"]}
              showDeniedScreen
            >
              <PedidosPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/success"
          element={
            <PrivateRoute role="USER" showDeniedScreen>
              <SuccessPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/cancel"
          element={
            <PrivateRoute role="USER" showDeniedScreen>
              <CancelPage />
            </PrivateRoute>
          }
        />

        {/* Restaurante / Operação */}
        <Route
          path="/dashboard"
          element={
            <PrivateRoute
              roles={["ADMIN", "GERENTE", "FUNCIONARIO", "SUPER_ADMIN"]}
              permissions={["canAccessDashboard"]}
              empresaOnly
              showDeniedScreen
              redirectToLoginIfDenied
            >
              <RestaurantNotificationProvider
                key={user?.id || "sem-usuario"}
                empresaId={Number(user?.empresaId || 0)}
                usuarioId={user?.id ?? null}
              >
                <Dashboard />
              </RestaurantNotificationProvider>
            </PrivateRoute>
          }
        />

        <Route
          path="/dashboard/tv"
          element={
            <PrivateRoute
              roles={["ADMIN", "GERENTE", "FUNCIONARIO", "SUPER_ADMIN"]}
              permissions={["canAccessDashboard"]}
              empresaOnly
              showDeniedScreen
              redirectToLoginIfDenied
            >
              <RestaurantNotificationProvider
                key={user?.id || "sem-usuario"}
                empresaId={Number(user?.empresaId || 0)} usuarioId={user?.id ?? null} alertarNovosPedidos={false}
              >
                <DashboardTV key={user?.empresaId} />
              </RestaurantNotificationProvider>
            </PrivateRoute>
          }
        />

        {/* Informativas */}
        <Route
          path="/politica-de-privacidade"
          element={<PoliticaPrivacidade />}
        />

        {/* 404 */}
        <Route path="*" element={<Error404 />} />
      </Routes>
      </Suspense>

      {!hideFooter && (
        <footer className="mt-auto">
          <Footer />
        </footer>
      )}

      <PrivacyNotice />
    </div>
  );
};

export default App;
