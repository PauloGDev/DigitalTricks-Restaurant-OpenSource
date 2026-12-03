import { useEffect, useRef } from "react";
import { useAuth } from "../context/AuthContext";
import { ehCliente, lerLocal } from "../utils/checkoutLocal.js";
import { pendentesDeVinculo, vincularPedidosLocais } from "../utils/retornoLogin.js";

/**
 * Cliente logado com pedidos feitos sem login neste aparelho: leva esses pedidos ao histórico da
 * conta sem precisar apertar nada. Roda em segundo plano, uma vez por pedido e por conta.
 */
export default function VinculoPedidosAutomatico() {
  const { user } = useAuth();
  const emAndamento = useRef(false);

  useEffect(() => {
    if (!ehCliente(user) || !user?.token || emAndamento.current) return undefined;
    const verificar = () => {
      if (emAndamento.current || !pendentesDeVinculo(lerLocal("pedidos", []), user.id).length) return;
      emAndamento.current = true;
      vincularPedidosLocais(user.token, user.id)
        .then(n => { if (n > 0) window.dispatchEvent(new CustomEvent("geste-pedidos-vinculados", { detail: n })); })
        .catch(() => { /* tenta de novo na próxima vez que um pedido for salvo neste aparelho */ })
        .finally(() => { emAndamento.current = false; });
    };
    verificar();
    window.addEventListener("geste-local", verificar);
    return () => window.removeEventListener("geste-local", verificar);
  }, [user]);

  return null;
}
