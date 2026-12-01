import { API_BASE_URL } from "../../config/apiConfig.js";
import { apiFetch } from "../../context/http.js";
import { useNavigate } from "react-router-dom";
import { useState } from "react";
import useMeusPedidos from "./useMeusPedidos";
import PedidosView from "./pedidosView";
import CartaoBrickModal from "../../components/carrinhoPage/CartaoBrickModal";
import { useNotification } from "../../context/NotificationContext";

/** Pedido com pagamento online que ainda pode ser pago (retomada do mesmo pedido, sem criar outro). */
export function podeRetomarPagamento(pedido) {
  const online = ["PIX", "CREDIT_CARD", "DEBIT_CARD"].includes(pedido?.tipoPagamento);
  const cartaoEmAnalise = pedido?.tipoPagamento !== "PIX" && pedido?.statusPagamento === "PROCESSANDO";
  return online && pedido?.status === "AGUARDANDO_PAGAMENTO"
    && pedido?.statusPagamento !== "APROVADO" && !cartaoEmAnalise;
}

export default function PedidosPage() {
  const navigate = useNavigate();
  const { showNotification } = useNotification();
  const [cartao, setCartao] = useState(null);

  const {
    pedidos,
    pedidosFiltrados,
    pedidosPaginados,
    loading,
    search,
    statusFilter,
    currentPage,
    totalPages,
    setSearch,
    setStatusFilter,
    setCurrentPage,
  } = useMeusPedidos({
    apiUrlRaw: API_BASE_URL || "",
    itemsPerPage: 6,
  });

  const retomarPagamento = async (pedido) => {
    if (pedido.tipoPagamento === "PIX") {
      // Devolve o PIX pendente ou gera um novo se o anterior expirou — sempre para o mesmo pedido.
      try {
        const res = await apiFetch(`${API_BASE_URL}/pagamentos/${pedido.id}/pix`, {
          method: "POST",
          headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.message || data.erro || "Não foi possível gerar o PIX.");
        navigate("/aguardando-pagamento", {
          state: { pedidoId: pedido.id, total: pedido.total, tipoPagamento: "PIX", tipoEntrega: pedido.tipoEntrega, pixInfo: data },
        });
      } catch (e) {
        showNotification(e.message, "error");
      }
      return;
    }
    setCartao(pedido);
  };

  return (
    <>
      <PedidosView
        pedidos={pedidos}
        pedidosFiltrados={pedidosFiltrados}
        pedidosPaginados={pedidosPaginados}
        loading={loading}
        search={search}
        statusFilter={statusFilter}
        currentPage={currentPage}
        totalPages={totalPages}
        onSearchChange={setSearch}
        onStatusChange={setStatusFilter}
        onPrevPage={() => setCurrentPage((p) => Math.max(1, p - 1))}
        onNextPage={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
        podePagar={podeRetomarPagamento}
        onPay={retomarPagamento}
      />
      {cartao && (
        <CartaoBrickModal
          empresaId={cartao.empresaId}
          pedidoId={cartao.id}
          tokenJwt={localStorage.getItem("token")}
          tipoEntrega={cartao.tipoEntrega}
          enderecoEntrega={cartao.enderecoEntrega}
          total={cartao.total}
          onClose={() => setCartao(null)}
        />
      )}
    </>
  );
}
