import { API_BASE_URL } from "../config/apiConfig.js";
import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Client } from "@stomp/stompjs";
import { toast } from "react-toastify";
import SockJS from "sockjs-client/dist/sockjs";

const RestaurantNotificationContext = createContext(null);

const formatCurrency = (value) =>
  new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(Number(value || 0));

function resolveWsUrl() {
  const API_URL_RAW = API_BASE_URL || "";
  const apiBase = API_URL_RAW.replace(/\/api\/?$/, "").replace(/\/$/, "");

  let wsProtocol = "ws:";
  let wsHost = "localhost:8080";

  if (apiBase) {
    if (apiBase.startsWith("https://")) {
      wsProtocol = "wss:";
      wsHost = apiBase.replace("https://", "");
    } else if (apiBase.startsWith("http://")) {
      wsProtocol = "ws:";
      wsHost = apiBase.replace("http://", "");
    }
  } else {
    wsProtocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    wsHost = window.location.host;
  }

  return `${wsProtocol}//${wsHost}/ws`;
}

/* Toca o som de notificação */
function playNotificationSound() {
  try {
    const audio = new Audio("/sounds/notification.wav");
    audio.volume = 0.8;
    audio.play().catch((e) => {
      console.warn("Audio não pôde tocar (permissão necessária):", e.message);
    });
  } catch (e) {
    console.error("Erro ao tocar notificação:", e);
  }
}

export function RestaurantNotificationProvider({ children, empresaId, alertarNovosPedidos = true }) {
  const [notificacoes, setNotificacoes] = useState([]);
  const [ultimoPedido, setUltimoPedido] = useState(null);
  const [conectado, setConectado] = useState(false);

  const clientRef = useRef(null);
  const vistosRef = useRef(new Set());

  useEffect(() => {
    const token =
      localStorage.getItem("token") ||
      localStorage.getItem("authToken") ||
      sessionStorage.getItem("token") ||
      "";

    if (!token || !empresaId) return;

    const wsUrl = resolveWsUrl();
    console.log("[WS] Conectando em:", wsUrl);

    const client = new Client({
      webSocketFactory: () =>
        new SockJS(wsUrl.replace("ws://", "http://").replace("wss://", "https://")),
      reconnectDelay: 5000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
      connectHeaders: {
        Authorization: `Bearer ${token}`,
      },
      debug: (msg) => console.log("[STOMP]", msg),
      onConnect: () => {
        setConectado(true);
        console.log("[WS] Conectado!");

        // Atendimento pelo WhatsApp: atualiza a tela de conversas e avisa quando o cliente pede uma pessoa.
        client.subscribe(`/topic/empresas/${empresaId}/atendimento`, (message) => {
          try {
            const body = JSON.parse(message.body);
            if (Number(body.empresaId) !== Number(empresaId)) return;
            window.dispatchEvent(new CustomEvent("geste-atendimento", { detail: body }));
            if (body.tipo !== "ATENDENTE_SOLICITADO") return;
            if (alertarNovosPedidos) playNotificationSound();
            toast.warning(`${body.nome || body.telefone} pediu um atendente no WhatsApp. Abra Atendimento para responder.`, { autoClose: 12000 });
          } catch (error) {
            console.error("Erro ao processar aviso de atendimento:", error);
          }
        });

        client.subscribe(`/topic/empresas/${empresaId}/pedidos`, (message) => {
          try {
            const body = JSON.parse(message.body);
            if (Number(body.empresaId) !== Number(empresaId)) return;
            console.log("[WS] Novo pedido recebido via WS:", body);
            const id = body.notificationId || body.id || `${body.pedidoId}-${body.criadaEm || Date.now()}`;

            if (vistosRef.current.has(id)) return;
            vistosRef.current.add(id);

            const notificacao = {
              ...body,
              notificationId: id,
              lida: false,
              recebidaEm: new Date().toISOString(),
            };

            setUltimoPedido(body);
            // Problemas de pagamento que exigem ação da loja (reembolso ou decisão sobre o pedido).
            const alertaPagamento = {
              PAGAMENTO_ESTORNADO: `Pedido #${body.pedidoId}: pagamento estornado/reembolsado. Decida se o pedido segue ou deve ser cancelado.`,
              PAGAMENTO_DUPLICADO: `Pedido #${body.pedidoId}: recebeu dois pagamentos aprovados. Reembolse um deles no Mercado Pago.`,
              PAGAMENTO_EM_PEDIDO_CANCELADO: `Pedido #${body.pedidoId} estava cancelado e foi pago. Reembolse no Mercado Pago.`,
            }[body.tipo];
            if (alertaPagamento) {
              setNotificacoes((prev) => [{ ...notificacao, mensagem: alertaPagamento }, ...prev]);
              toast.warning(alertaPagamento, { autoClose: false });
              return;
            }
            // Demais mudanças só sincronizam as telas; pedidos novos geram alerta.
            if (body.tipo && body.tipo !== "NOVO") return;
            setNotificacoes((prev) => [notificacao, ...prev]);

            // Toca o som antes do toast
            if (!alertarNovosPedidos) return;
            playNotificationSound();

            toast.info(
              `Novo pedido #${body.pedidoId}`,
              { autoClose: 8000 }
            );
          } catch (error) {
            console.error("Erro ao processar notificação:", error);
          }
        });
      },
      onDisconnect: () => {
        setConectado(false);
        console.log("[WS] Desconectado");
      },
      onWebSocketClose: () => {
        setConectado(false);
        console.warn("[WS] WebSocket fechado");
      },
      onStompError: (frame) => {
        setConectado(false);
        console.error("Erro STOMP:", frame);
      },
      onWebSocketError: (error) => {
        setConectado(false);
        console.error("Erro WebSocket:", error);
      },
    });

    client.activate();
    clientRef.current = client;

    return () => {
      setConectado(false);
      client.deactivate();
      clientRef.current = null;
    };
  }, [empresaId, alertarNovosPedidos]);

  const marcarTodasComoLidas = () => {
    setNotificacoes((prev) => prev.map((n) => ({ ...n, lida: true })));
  };

  const limparNotificacoes = () => {
    setNotificacoes([]);
  };

  const quantidadeNaoLidas = useMemo(
    () => notificacoes.filter((n) => !n.lida).length,
    [notificacoes]
  );

  const value = useMemo(
    () => ({
      conectado,
      notificacoes,
      ultimoPedido,
      quantidadeNaoLidas,
      marcarTodasComoLidas,
      limparNotificacoes,
    }),
    [conectado, notificacoes, ultimoPedido, quantidadeNaoLidas]
  );

  return (
    <RestaurantNotificationContext.Provider value={value}>
      {children}
    </RestaurantNotificationContext.Provider>
  );
}

export function useRestaurantNotifications() {
  const context = useContext(RestaurantNotificationContext);

  if (!context) {
    throw new Error(
      "useRestaurantNotifications deve ser usado dentro de RestaurantNotificationProvider"
    );
  }

  return context;
}
