import { apiFetch as fetch } from "../../context/http.js";
import { API_BASE_URL, MP_PUBLIC_KEY } from "../../config/apiConfig.js";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { initMercadoPago, CardPayment } from "@mercadopago/sdk-react";
import { X, CreditCard } from "lucide-react";
import { useNotification } from "../../context/NotificationContext";

// Forca recriacao do Brick quando props mudam
let brickKey = 0;

export default function CartaoBrickModal({ onClose, pedidoId, tokenJwt, empresaId, tipoEntrega = "DELIVERY", enderecoEntrega = null, total: totalProp }) {
  const { showNotification } = useNotification();
  const navigate = useNavigate();

  const mpKeyRef = useRef(null);
  const [amount, setAmount] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sdkReady, setSdkReady] = useState(false);

  // 1. Fetch MP public key and init SDK
  useEffect(() => {
    let active = true;

    const loadKey = async () => {
      let key = null;
      if (empresaId) {
        try {
          const res = await fetch(
            `${API_BASE_URL}/empresas/${empresaId}/mp/public-key`,
            { headers: { Authorization: `Bearer ${tokenJwt}` } }
          );
          if (res.ok) {
            const data = await res.json();
            if (data?.pagamentoOnline === false) {
              showNotification("Este restaurante ainda não aceita pagamento online. Escolha pagar na entrega ou na retirada.", "error");
              return;
            }
            if (data?.publicKey) key = data.publicKey;
            // A chave do .env do frontend é da conta da plataforma: só vale quando o backend usa essa mesma conta.
            else if (data?.usandoContaGlobal) key = MP_PUBLIC_KEY;
          }
        } catch (e) { /* sem chave: o Brick não é exibido */ }
      }
      if (!key) return;

      mpKeyRef.current = key;
      // initMercadoPago nao retorna Promise — marcar async com timeout
      await new Promise(r => setTimeout(r, 500));
      initMercadoPago(key, { locale: "pt-BR" });
      if (active) setSdkReady(true);
    };

    loadKey();
    return () => { active = false; };
  }, [empresaId, tokenJwt]);

  // 2. Fetch order total
  useEffect(() => {
    let active = true;

    const loadPedido = async () => {
      try {
        setLoading(true);
        const res = await fetch(
          `${API_BASE_URL}/pedidos/${pedidoId}`,
          { headers: { Authorization: `Bearer ${tokenJwt}` } }
        );

        if (!res.ok) {
          const t = await res.text().catch(() => "");
          throw new Error(t || `Erro ao buscar pedido (${res.status})`);
        }

        const data = await res.json();
        const parsed = Number(String(data?.total ?? "").replace(",", "."));

        if (!active) return;
        if (!parsed || parsed <= 0) {
          showNotification("Total do pedido inválido para pagamento.", "error");
          setAmount(0);
        } else {
          setAmount(parsed);
        }
      } catch (e) {
        if (!active) return;
        setAmount(0);
        showNotification(e.message || "Erro ao carregar valor do pedido.", "error");
      } finally {
        if (active) setLoading(false);
      }
    };

    if (pedidoId && tokenJwt) loadPedido();
    return () => { active = false; };
  }, [pedidoId, tokenJwt, showNotification]);

  const initialization = useMemo(() => ({
    amount: amount,
  }), [amount]);

  const customization = useMemo(() => ({
    paymentMethods: {
      maxInstallments: 12,
      minInstallments: 1,
    },
    visual: { style: { theme: "default" } },
  }), []);

  const onSubmit = async (formData) => {
    try {
      // payment_type_id nativo do Brick (credit_card ou debit_card)
      const paymentTypeId = formData.payment_type_id || "credit_card";

      // Não registrar formData/payload no console: contêm o token do cartão e o CPF.
      const payload = {
        token: formData.token,
        installments: formData.installments || 1,
        paymentMethodId: formData.payment_method_id,
        paymentTypeId: paymentTypeId,
        issuerId: formData.issuer_id || null,
        cpf: formData.payer?.identification?.number || null,
      };

      const res = await fetch(
        `${API_BASE_URL}/pagamentos/${pedidoId}/cartao`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${tokenJwt}`,
          },
          body: JSON.stringify(payload),
        }
      );

      if (!res.ok) {
        const t = await res.text().catch(() => "");
        let mensagem = t;
        try { const j = JSON.parse(t); mensagem = j.message || j.erro || t; } catch { /* texto simples */ }
        throw new Error(mensagem || "Erro ao processar cartão");
      }

      const data = await res.json();
      showNotification(`Pagamento enviado! Status: ${data.status}`, "success");
      onClose();

      navigate("/aguardando-pagamento", {
        state: {
          pedidoId,
          total: totalProp || Number(amount),
          tipoPagamento: paymentTypeId === "debit_card" ? "DEBIT_CARD" : "CREDIT_CARD",
          tipoEntrega,
          enderecoEntrega,
          status: "AGUARDANDO_PAGAMENTO",
        },
      });
    } catch (e) {
      showNotification(e.message || "Erro no cartão", "error");
    }
  };

  const onError = (error) => {
    console.error(error);
    showNotification("Erro ao carregar pagamento no cartão.", "error");
  };

  const showBrick = !loading && sdkReady && Number.isFinite(amount) && amount > 0;

  return (
    <div className="fixed inset-0 z-[999]">
      <div className="absolute inset-0 bg-black/55" onClick={onClose} />
      <div className="absolute inset-0 flex items-end sm:items-center justify-center p-0 sm:p-4">
        <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl">
          <div className="px-5 py-4 border-b border-zinc-100 flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h3 className="text-lg font-extrabold flex items-center gap-2">
                <CreditCard className="w-5 h-5" /> Pagamento no cartão
              </h3>
              <p className="text-sm text-zinc-500 mt-1">
                Os dados do cartão ficam no Mercado Pago (tokenização).
              </p>
            </div>
            <button
              onClick={onClose}
              className="h-10 w-10 rounded-2xl border border-zinc-200 bg-white hover:bg-zinc-50 transition grid place-items-center"
              aria-label="Fechar"
            >
              <X className="w-5 h-5 text-zinc-700" />
            </button>
          </div>

          <div className="px-5 py-4">
            {loading ? (
              <div className="text-sm text-zinc-600">Carregando valor do pedido...</div>
            ) : showBrick ? (
              <CardPayment
                initialization={initialization}
                customization={customization}
                onSubmit={onSubmit}
                onError={onError}
              />
            ) : (
              <div className="text-sm text-red-600">
                Não foi possível carregar o valor do pedido para pagamento.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
