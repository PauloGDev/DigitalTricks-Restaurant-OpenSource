import { useEffect, useState } from "react";
import PropTypes from "prop-types";
import { AlertTriangle, BellRing, CheckCircle2, Copy, Loader2, Monitor, Send, Timer } from "lucide-react";
import { apiFetch as fetch } from "../../context/http.js";
import { API_BASE_URL } from "../../config/apiConfig.js";
import { useNotification } from "../../context/NotificationContext";
import { respostaJson } from "../../utils/checkoutLocal.js";
import { CATEGORIAS, carregarPreferencias, salvarPreferencias } from "../../utils/notificacoesPainel.js";
import { ativarPush, desativarPush, estadoPush, sincronizarPush, suportaPush, consultarConfiguracaoPush, EVENTO_PUSH } from "../../utils/pushPainel.js";
import { useAuth } from "../../context/AuthContext.jsx";

/** Limites de "pedido parado" (minutos; 0 desliga). */
const LIMITES = [
  { chave: "minutosAlertaAceite", id: "minutos-aceite", titulo: "Esperando aceite", sufixo: "min sem aceite", max: 240, padrao: 5 },
  { chave: "minutosAlertaPreparo", id: "minutos-preparo", titulo: "No preparo", sufixo: "min em preparo", max: 600, padrao: 30 },
  { chave: "minutosAlertaEntrega", id: "minutos-entrega", titulo: "Na entrega", sufixo: "min em rota", max: 600, padrao: 45 },
];

const STATUS_CLIENTE = [
  ["avisarEmPreparo", "Pedido aceito", "Quando a loja aceita e começa o preparo."],
  ["avisarPronto", "Pronto para retirada ou mesa", "No delivery, o próximo aviso é a saída para entrega."],
  ["avisarSaiuEntrega", "Saiu para entrega", "Quando o entregador sai com o pedido."],
  ["avisarEntregue", "Entregue ou retirado", "Fecha o pedido com um agradecimento."],
  ["avisarCancelado", "Cancelado", "Avisa o cliente para ele não ficar esperando."],
];

function Interruptor({ checked, onChange, label, description, disabled = false }) {
  return (
    <label className={`flex items-start justify-between gap-4 rounded-xl border p-4 ${disabled ? "opacity-60" : "cursor-pointer"} border-[var(--dw-border)]`}>
      <span className="min-w-0"><span className="block text-sm font-bold text-[var(--dw-text)]">{label}</span>{description && <span className="dw-muted mt-0.5 block">{description}</span>}</span>
      <input type="checkbox" role="switch" className="mt-1 h-5 w-9 shrink-0 accent-[#7c5cff]" checked={checked} disabled={disabled} onChange={e => onChange(e.target.checked)} />
    </label>
  );
}
Interruptor.propTypes = { checked: PropTypes.bool, onChange: PropTypes.func, label: PropTypes.string, description: PropTypes.string, disabled: PropTypes.bool };

/** Aba "Notificações" do Perfil: avisos deste aparelho e avisos de status para os clientes. */
export default function NotificacoesConfig({ empresaId }) {
  const {user}=useAuth();
  const [pushAtivo,setPushAtivo]=useState(()=>estadoPush()?.usuarioId===String(user?.id) && estadoPush()?.empresaId===String(empresaId));
  const [pushOcupado,setPushOcupado]=useState(false);
  const [pushServidor,setPushServidor]=useState(null);
  const configPush=pushServidor?.empresaId===empresaId ? pushServidor.config : null;
  useEffect(()=>{
    let ativo=true;
    if(empresaId && suportaPush()) consultarConfiguracaoPush(empresaId)
      .then(config=>{if(ativo)setPushServidor({empresaId,config});})
      .catch(()=>{if(ativo)setPushServidor({empresaId,config:{disponivel:false,erro:true}});});
    return()=>{ativo=false;};
  },[empresaId]);
  const { showNotification } = useNotification();
  const [aparelho, setAparelho] = useState(carregarPreferencias);
  const [permissao, setPermissao] = useState(() => (typeof Notification === "undefined" ? "indisponivel" : Notification.permission));
  const [cliente, setCliente] = useState(null);
  const [original, setOriginal] = useState(null);
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);
  const url = `${API_BASE_URL}/empresas/${empresaId}/notificacoes/preferencias`;
  const headers = () => ({ "Content-Type": "application/json", Authorization: `Bearer ${localStorage.getItem("token")}` });

  useEffect(() => {
    if (!empresaId) return;
    fetch(url, { headers: headers() }).then(respostaJson).then(d => { setCliente(d); setOriginal(d); }).catch(e => setErro(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [empresaId]);

  useEffect(()=>{
    const atualizar=()=>setPushAtivo(estadoPush()?.usuarioId===String(user?.id) && estadoPush()?.empresaId===String(empresaId));
    window.addEventListener(EVENTO_PUSH,atualizar);return()=>window.removeEventListener(EVENTO_PUSH,atualizar);
  },[user?.id,empresaId]);
  const mudarAparelho = (chave, valor) => {
    const preferencias=salvarPreferencias({ ...aparelho, [chave]: valor });setAparelho(preferencias);
    sincronizarPush(user?.id,empresaId,preferencias).catch(()=>showNotification('Preferências locais salvas. Não foi possível atualizar o push; tente novamente.','error'));
  };
  async function mudarPush(valor) {
    setPushOcupado(true);
    try {
      if(valor) await ativarPush(user.id,empresaId,aparelho,configPush);else await desativarPush();
      setPushAtivo(valor);setPermissao(Notification.permission);
      showNotification(valor?'Avisos com o painel fechado ativados neste aparelho.':'Avisos com o painel fechado desativados.','success');
    } catch(e) {showNotification(e.message,'error');}
    finally {setPushOcupado(false);}
  }

  async function ativarNavegador(valor) {
    if (!valor) { mudarAparelho("navegador", false); return; }
    if (typeof Notification === "undefined") { setPermissao("indisponivel"); return; }
    const resultado = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
    setPermissao(resultado);
    mudarAparelho("navegador", resultado === "granted");
    if (resultado !== "granted") showNotification("O navegador não liberou os avisos. Libere nas configurações do site e tente de novo.", "error");
  }

  function testarAviso() {
    try {
      const n = new Notification("Teste de aviso — Geste", { body: "Assim os novos pedidos aparecem quando o painel está em outra aba.", icon: "/logo1.svg" });
      setTimeout(() => n.close(), 6000);
    } catch { showNotification("Não foi possível mostrar o aviso neste navegador.", "error"); }
  }

  const alterado = cliente && original && JSON.stringify(cliente) !== JSON.stringify(original);
  async function salvarCliente() {
    setSalvando(true); setErro("");
    try {
      const corpo = Object.fromEntries(["clienteWhatsapp", "clienteEmail", "modeloStatusWhatsapp", ...LIMITES.map(l => l.chave), ...STATUS_CLIENTE.map(([k]) => k)].map(k => [k, cliente[k]]));
      for (const { chave } of LIMITES) if (corpo[chave] === "" || corpo[chave] == null) corpo[chave] = original[chave];
      const salvo = await fetch(url, { method: "PUT", headers: headers(), body: JSON.stringify(corpo) }).then(respostaJson);
      setCliente(salvo); setOriginal(salvo);
      showNotification("Preferências do restaurante salvas.", "success");
    } catch (e) { setErro(e.message); }
    finally { setSalvando(false); }
  }

  return (
    <div className="space-y-4">
      {/* Neste aparelho */}
      <section className="dw-panel">
        <div className="flex items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[rgba(124,92,255,.15)] text-[var(--dw-brand)]"><Monitor className="h-5 w-5" aria-hidden="true" /></span>
          <div><h3 className="dw-panel-title">Neste aparelho</h3><p className="dw-muted">Como o painel avisa a equipe neste computador ou celular. Cada aparelho tem a sua escolha.</p></div>
        </div>
        <div className="mt-5 grid gap-3 md:grid-cols-2">
          <Interruptor label="Tocar som" description="Som curto a cada aviso." checked={aparelho.som} onChange={v => mudarAparelho("som", v)} />
          <Interruptor label="Aviso do navegador" description={permissao === "denied" ? "Bloqueado no navegador: libere nas configurações do site." : permissao === "indisponivel" ? "Este navegador não oferece avisos." : "Mostra o aviso mesmo com o painel em outra aba."}
            checked={aparelho.navegador && permissao === "granted"} disabled={permissao === "indisponivel"} onChange={ativarNavegador} />
        </div>
        {aparelho.navegador && permissao === "granted" && <button type="button" className="dw-button mt-3" onClick={testarAviso}><Send className="h-4 w-4" />Mostrar aviso de teste</button>}
        <div className="mt-3"><Interruptor label="Avisar com o painel fechado" checked={pushAtivo} disabled={pushOcupado || !suportaPush() || (!pushAtivo && !configPush?.disponivel)} onChange={mudarPush}
          description={pushOcupado?'Atualizando este aparelho…':!suportaPush()?'Disponível em navegadores compatíveis. No iPhone/iPad, adicione o painel à Tela de Início e abra por esse ícone.':!configPush?'Verificando disponibilidade…':configPush.erro?'Não foi possível verificar os avisos. Reabra esta aba para tentar novamente.':!configPush.disponivel?'Os avisos com o painel fechado não estão disponíveis neste ambiente.':'Receba um aviso mesmo sem uma aba do painel aberta. Ao sair da conta, os avisos são desligados neste aparelho.'} /></div>
        <p className="dw-muted mt-2">O aviso na tela bloqueada não mostra nomes ou dados de pedidos. A entrega depende da conexão e das permissões de notificação do aparelho.</p>
        <p className="mt-5 text-sm font-bold text-[var(--dw-text)]">O que avisar</p>
        <div className="mt-2 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {CATEGORIAS.map(c => <Interruptor key={c.chave} label={c.rotulo} description={c.descricao} checked={aparelho[c.chave]} onChange={v => mudarAparelho(c.chave, v)} />)}
        </div>
        <p className="dw-muted mt-3">Salvo automaticamente neste aparelho. O sino guarda seus últimos 100 avisos na sua conta, iguais em qualquer computador.</p>
      </section>

      {/* Pedido parado (vale para toda a equipe) */}
      {cliente && <section className="dw-panel">
        <div className="flex items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-amber-500/15 text-amber-500"><Timer className="h-5 w-5" aria-hidden="true" /></span>
          <div><h3 className="dw-panel-title">Pedido parado</h3><p className="dw-muted">Avisa a equipe quando um pedido demora em uma etapa. Vale para todos os aparelhos do restaurante.</p></div>
        </div>
        <div className="mt-5 grid gap-3 md:grid-cols-3">
          {LIMITES.map(({ chave, id, titulo, sufixo, max, padrao }) => <label key={chave} htmlFor={id} className="rounded-xl border border-[var(--dw-border)] p-3 text-sm font-bold text-[var(--dw-text)]">
            {titulo}
            <span className="mt-2 flex items-center gap-2 font-normal text-[var(--dw-muted)]">
              <input id={id} type="number" inputMode="numeric" min={0} max={max} className="dw-select w-20 text-center"
                value={cliente[chave] ?? padrao}
                onChange={e => setCliente({ ...cliente, [chave]: e.target.value === "" ? "" : Math.max(0, Math.min(max, Number(e.target.value))) })} />
              {sufixo}
            </span>
          </label>)}
        </div>
        <p className="dw-muted mt-2">Use 0 para desligar. Cada pedido gera um aviso só de cada tipo, no sino e com som.</p>
      </section>}

      {/* Para os clientes */}
      <section className="dw-panel">
        <div className="flex items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#25D366]/15 text-[#25D366]"><BellRing className="h-5 w-5" aria-hidden="true" /></span>
          <div><h3 className="dw-panel-title">Avisos para os clientes</h3><p className="dw-muted">Mensagens automáticas quando o pedido muda de situação. A confirmação do pedido continua sendo enviada assim que ele é feito.</p></div>
        </div>
        {erro && <p role="alert" className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-500">{erro}</p>}
        {!cliente ? !erro && <p className="dw-muted mt-4 flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" />Carregando…</p> : <>
          {!cliente.whatsappConectado && <p className="mt-4 flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-600 dark:text-amber-300"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />O WhatsApp da loja não está conectado. Os avisos por WhatsApp só saem depois da conexão, na aba WhatsApp.</p>}
          <p className="mt-5 text-sm font-bold text-[var(--dw-text)]">Canais</p>
          <div className="mt-2 grid gap-3 md:grid-cols-2">
            <Interruptor label="WhatsApp" description="Pelo número da loja. Sem modelo aprovado, só chega a quem escreveu para a loja nas últimas 24h." checked={cliente.clienteWhatsapp} onChange={v => setCliente({ ...cliente, clienteWhatsapp: v })} />
            <Interruptor label="E-mail" description="Só para quem informou e-mail no pedido. Depende do e-mail do servidor configurado." checked={cliente.clienteEmail} onChange={v => setCliente({ ...cliente, clienteEmail: v })} />
          </div>
          <p className="mt-5 text-sm font-bold text-[var(--dw-text)]">Quando avisar</p>
          <div className="mt-2 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {STATUS_CLIENTE.map(([chave, rotulo, descricao]) => <Interruptor key={chave} label={rotulo} description={descricao} checked={cliente[chave]} disabled={!cliente.clienteWhatsapp && !cliente.clienteEmail} onChange={v => setCliente({ ...cliente, [chave]: v })} />)}
          </div>
          <div className="mt-5 rounded-xl border border-[var(--dw-border)] p-4">
            <label className="block text-sm font-bold text-[var(--dw-text)]" htmlFor="modelo-status">Modelo do WhatsApp para avisos (opcional)</label>
            <p className="dw-muted mt-1">Para avisar também quem não escreveu nas últimas 24h, crie na Meta um modelo da categoria <strong>Utilidade</strong>, idioma Português (BR), com exatamente este texto, e informe o nome dele aqui.</p>
            <div className="mt-2 flex items-start gap-2"><code className="min-w-0 flex-1 whitespace-pre-wrap break-words rounded-lg bg-[var(--dw-surface)] px-3 py-2 text-xs text-[var(--dw-text)]">{cliente.textoModeloStatus}</code>
              <button type="button" className="dw-button" aria-label="Copiar texto do modelo" onClick={() => { navigator.clipboard?.writeText(cliente.textoModeloStatus); showNotification("Texto do modelo copiado.", "success"); }}><Copy className="h-4 w-4" /></button></div>
            <input id="modelo-status" className="mt-3 w-full rounded-xl border border-[var(--dw-border)] bg-[var(--dw-bg)] px-4 py-3 text-[var(--dw-text)] outline-none placeholder:text-[var(--dw-muted)]" placeholder="Ex.: atualizacao_pedido"
              value={cliente.modeloStatusWhatsapp || ""} onChange={e => setCliente({ ...cliente, modeloStatusWhatsapp: e.target.value.toLowerCase() })} />
          </div>
        </>}
      </section>
      {cliente && <div className="dw-savebar">
        <p role="status" className="dw-muted">{alterado ? "Você tem alterações para salvar." : "Preferências do restaurante salvas."}</p>
        <button type="button" className="dw-button dw-button-primary" onClick={salvarCliente} disabled={salvando || !alterado}>{salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}{salvando ? "Salvando…" : "Salvar preferências"}</button>
      </div>}
    </div>
  );
}

NotificacoesConfig.propTypes = { empresaId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]) };
