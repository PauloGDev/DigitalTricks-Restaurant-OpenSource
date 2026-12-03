import { API_BASE_URL } from "../config/apiConfig.js";
import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Client } from "@stomp/stompjs";
import { toast } from "react-toastify";
import SockJS from "sockjs-client/dist/sockjs";
import { avisoDeAtendimento, avisoDeMesa, avisoDePedido, adicionarAoHistorico, carregarHistorico, carregarPreferencias, limparHistoricoCompartilhado, salvarHistorico, EVENTO_PREFERENCIAS } from "../utils/notificacoesPainel.js";

const RestaurantNotificationContext = createContext(null);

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

/* Aviso do sistema (fora da aba): só com permissão e com a aba em segundo plano. */
function avisoDoNavegador(aviso) {
  try {
    if (typeof Notification === "undefined" || Notification.permission !== "granted" || !document.hidden) return;
    const n = new Notification(aviso.titulo, { body: aviso.mensagem, tag: aviso.id, icon: "/logo1.svg" });
    n.onclick = () => { window.focus(); window.location.hash = aviso.secao; n.close(); };
  } catch (e) {
    console.warn("Aviso do navegador indisponível:", e.message);
  }
}

/**
 * Avisos em tempo real do painel. Cada usuário logado tem a sua conexão, o seu histórico e as suas
 * preferências; sem usuário (ou depois de sair) não há conexão, som nem aviso.
 */
export function RestaurantNotificationProvider({ children, empresaId, usuarioId = null, alertarNovosPedidos = true }) {
  const [notificacoes, setNotificacoes] = useState(() => carregarHistorico(empresaId, usuarioId));
  const [ultimoPedido, setUltimoPedido] = useState(null);
  const [conectado, setConectado] = useState(false);
  const [preferencias, setPreferencias] = useState(() => carregarPreferencias(usuarioId));

  const clientRef = useRef(null);
  const vistosRef = useRef(new Set());
  const preferenciasRef = useRef(preferencias);
  preferenciasRef.current = preferencias;

  // Histórico por restaurante, guardado neste navegador (sobrevive a recarregar a página).
  // Troca de usuário ou de restaurante: carrega o histórico e as preferências de quem entrou.
  useEffect(() => {
    if (empresaId) limparHistoricoCompartilhado(empresaId);
    setNotificacoes(carregarHistorico(empresaId, usuarioId));
    setPreferencias(carregarPreferencias(usuarioId));
    vistosRef.current = new Set();
  }, [empresaId, usuarioId]);
  useEffect(() => { salvarHistorico(empresaId, notificacoes, usuarioId); }, [empresaId, usuarioId, notificacoes]);
  useEffect(() => {
    const aoMudar = event => setPreferencias(event.detail || carregarPreferencias(usuarioId));
    window.addEventListener(EVENTO_PREFERENCIAS, aoMudar);
    return () => window.removeEventListener(EVENTO_PREFERENCIAS, aoMudar);
  }, [usuarioId]);

  /** Registra o aviso e alerta a equipe conforme as preferências deste aparelho. */
  const avisar = (aviso, { toastTipo = "info", fixo = false } = {}) => {
    const prefs = preferenciasRef.current;
    if (!aviso || prefs[aviso.categoria] === false) return;
    // Sessão encerrada (saiu ou expirou): nenhum som nem aviso, mesmo que um evento atrasado chegue.
    if (!localStorage.getItem("token")) return;
    if (vistosRef.current.has(aviso.id)) return;
    vistosRef.current.add(aviso.id);
    setNotificacoes(prev => adicionarAoHistorico(prev, aviso));
    if (!alertarNovosPedidos) return;
    if (prefs.som) playNotificationSound();
    // O título já diz o essencial (pedido, mesa, cliente); pagamento precisa da instrução completa.
    toast[toastTipo](aviso.categoria === "pagamentos" ? aviso.mensagem : aviso.titulo, { autoClose: fixo ? false : 8000 });
    if (prefs.navegador) avisoDoNavegador(aviso);
  };
  const avisarRef = useRef(avisar);
  avisarRef.current = avisar;

  useEffect(() => {
    const token =
      localStorage.getItem("token") ||
      localStorage.getItem("authToken") ||
      sessionStorage.getItem("token") ||
      "";

    if (!token || !empresaId || usuarioId == null) return;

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
            const aviso = avisoDeAtendimento(body);
            if (!aviso) return;
            // Mensagem nova numa conversa que a equipe já está vendo não precisa de alerta.
            const vendoAtendimento = window.location.hash === "#atendimento" && !document.hidden;
            if (body.tipo === "MENSAGEM_CLIENTE" && vendoAtendimento) return;
            avisarRef.current(aviso, { toastTipo: "warning" });
          } catch (error) {
            console.error("Erro ao processar aviso de atendimento:", error);
          }
        });

        // Mesas: cliente chama o garçom ou pede a conta pelo celular.
        client.subscribe(`/topic/empresas/${empresaId}/mesas`, (message) => {
          try {
            const body = JSON.parse(message.body);
            if (Number(body.empresaId) !== Number(empresaId)) return;
            window.dispatchEvent(new CustomEvent("geste-mesas", { detail: body }));
            const aviso = avisoDeMesa(body);
            if (aviso) avisarRef.current(aviso, { toastTipo: "warning" });
          } catch (error) {
            console.error("Erro ao processar aviso de mesa:", error);
          }
        });

        client.subscribe(`/topic/empresas/${empresaId}/pedidos`, (message) => {
          try {
            const body = JSON.parse(message.body);
            if (Number(body.empresaId) !== Number(empresaId)) return;
            setUltimoPedido(body);
            const aviso = avisoDePedido(body);
            if (aviso) avisarRef.current(aviso, { toastTipo: aviso.fixo || aviso.alerta ? "warning" : "info", fixo: aviso.fixo });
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
      toast.dismiss(); // avisos abertos não seguem para a tela de login nem para o próximo usuário
      clientRef.current = null;
    };
  }, [empresaId, usuarioId, alertarNovosPedidos]);

  const marcarTodasComoLidas = () => {
    setNotificacoes((prev) => prev.map((n) => ({ ...n, lida: true })));
  };

  const marcarComoLida = (id) => {
    setNotificacoes((prev) => prev.map((n) => (n.id === id ? { ...n, lida: true } : n)));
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
      marcarComoLida,
      limparNotificacoes,
      preferencias,
    }),
    [conectado, notificacoes, ultimoPedido, quantidadeNaoLidas, preferencias]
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
