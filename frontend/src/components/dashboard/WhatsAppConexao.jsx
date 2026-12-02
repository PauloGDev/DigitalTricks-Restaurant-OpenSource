import { useEffect, useState } from "react";
import {
  AlertTriangle, CheckCircle2, Copy, ExternalLink, KeyRound, Loader2, MessageCircle, Send, ShieldCheck, Trash2, Unplug, Webhook,
} from "lucide-react";
import { apiFetch as fetch } from "../../context/http.js";
import { API_BASE_URL } from "../../config/apiConfig.js";
import { useNotification } from "../../context/NotificationContext";
import { respostaJson } from "../../utils/checkoutLocal.js";

const vazio = { phoneNumberId: "", token: "", modeloCodigo: "", modeloConfirmacao: "", idiomaModelo: "pt_BR" };
const PASSOS = [
  ["Crie o app na Meta", "Em developers.facebook.com, crie um app do tipo Empresa e adicione o produto WhatsApp."],
  ["Adicione o número da loja", "Em WhatsApp → Configuração da API, adicione e verifique o número. Copie o Identificador do número de telefone (Phone Number ID)."],
  ["Gere um token permanente", "Em Configurações do negócio → Usuários do sistema, gere um token com as permissões whatsapp_business_messaging e whatsapp_business_management."],
  ["Crie o modelo de código", "Para enviar códigos de recuperação de senha, crie um modelo na categoria Autenticação, com o botão Copiar código, e aguarde a aprovação."],
];

/** Conexão do WhatsApp (API oficial da Meta) no painel da loja. O token nunca volta do servidor. */
export default function WhatsAppConexao({ empresaId, isDark = true }) {
  const { showNotification } = useNotification();
  const [status, setStatus] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [form, setForm] = useState(vazio);
  const [editando, setEditando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [telefoneTeste, setTelefoneTeste] = useState("");
  const [testando, setTestando] = useState(false);
  const [erro, setErro] = useState("");
  const headers = { "Content-Type": "application/json", Authorization: `Bearer ${localStorage.getItem("token")}` };
  const url = caminho => `${API_BASE_URL}/empresas/${empresaId}/whatsapp${caminho}`;

  useEffect(() => {
    if (!empresaId) return;
    setCarregando(true);
    fetch(url("/status"), { headers }).then(respostaJson).then(setStatus)
      .catch(e => setErro(e.message)).finally(() => setCarregando(false));
  }, [empresaId]);

  function abrirFormulario() {
    setForm(status?.conectado ? { phoneNumberId: status.phoneNumberId || "", token: "", modeloCodigo: status.modeloCodigo || "", modeloConfirmacao: status.modeloConfirmacao || "", idiomaModelo: status.idiomaModelo || "pt_BR" } : vazio);
    setErro(""); setEditando(true);
  }

  async function conectar(event) {
    event.preventDefault();
    setErro("");
    if (!/^\d{6,30}$/.test(form.phoneNumberId.trim())) { setErro("Informe o Phone Number ID (apenas números)."); return; }
    if (!status?.conectado && !form.token.trim()) { setErro("Cole o token de acesso permanente."); return; }
    setSalvando(true);
    try {
      const novo = await fetch(url("/conectar"), { method: "POST", headers, body: JSON.stringify(form) }).then(respostaJson);
      setStatus(novo); setEditando(false); setForm(vazio);
      showNotification("WhatsApp conectado!", "success");
    } catch (e) { setErro(e.message); }
    finally { setSalvando(false); }
  }

  async function testar() {
    setErro("");
    if (telefoneTeste.replace(/\D/g, "").length < 10) { setErro("Informe um telefone com DDD para o teste."); return; }
    setTestando(true);
    try {
      const r = await fetch(url("/teste"), { method: "POST", headers, body: JSON.stringify({ telefone: telefoneTeste }) }).then(respostaJson);
      showNotification(r.mensagem, r.enviado ? "success" : "info");
    } catch (e) { setErro(e.message); }
    finally { setTestando(false); }
  }

  async function desconectar() {
    if (!window.confirm("Desconectar o WhatsApp? O token salvo será apagado e a loja deixa de enviar mensagens por ele.")) return;
    setSalvando(true); setErro("");
    try {
      setStatus(await fetch(url("/desconectar"), { method: "POST", headers }).then(respostaJson));
      showNotification("WhatsApp desconectado.", "success");
    } catch (e) { setErro(e.message); }
    finally { setSalvando(false); }
  }

  const card = `rounded-3xl border p-6 ${isDark ? "border-white/10 bg-white/[0.04]" : "border-zinc-200 bg-white"}`;
  const titulo = isDark ? "text-white" : "text-zinc-900";
  const suave = isDark ? "text-white/55" : "text-zinc-500";
  const campo = `w-full mt-1 rounded-xl border px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-brand-500/20 ${isDark ? "border-white/10 bg-white/5 text-white placeholder:text-white/30" : "border-zinc-200 bg-white"}`;
  const rotulo = `text-sm font-bold ${isDark ? "text-white/80" : "text-zinc-700"}`;
  const botaoPrimario = "inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-[#25D366] to-[#128C7E] px-5 py-3 text-sm font-bold text-white shadow-lg disabled:opacity-50";
  const botaoSecundario = `inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold disabled:opacity-50 ${isDark ? "border-white/10 bg-white/5 text-white hover:bg-white/10" : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"}`;

  if (carregando) return <div className={card}><div className="flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /><span className={`text-sm ${suave}`}>Verificando conexão…</span></div></div>;

  return (
    <div className="space-y-6">
      <div className={card}>
        <div className="flex items-start gap-3">
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#25D366]/15 text-[#25D366]"><MessageCircle className="h-6 w-6" /></div>
          <div>
            <h3 className={`text-lg font-extrabold ${titulo}`}>WhatsApp da loja</h3>
            <p className={`text-sm mt-1 ${suave}`}>Conecte o número oficial (API do WhatsApp Business da Meta) para avisar clientes sobre pedidos e enviar códigos de recuperação de senha.</p>
          </div>
        </div>

        {status && !status.envioAtivo && <p className={`mt-5 flex items-start gap-2 rounded-2xl border p-4 text-sm ${isDark ? "border-amber-500/30 bg-amber-500/10 text-amber-200" : "border-amber-200 bg-amber-50 text-amber-800"}`}><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />Envio desativado neste servidor (modo demonstração). A conexão é salva, mas nenhuma mensagem sai para a Meta.</p>}
        {erro && <p role="alert" className={`mt-5 rounded-2xl border p-4 text-sm ${isDark ? "border-red-500/30 bg-red-500/10 text-red-200" : "border-red-200 bg-red-50 text-red-700"}`}>{erro}</p>}

        {status?.conectado && !editando ? (
          <div className={`mt-6 rounded-2xl border p-5 ${isDark ? "border-emerald-500/20 bg-emerald-500/10" : "border-emerald-200 bg-emerald-50"}`}>
            <div className="flex items-center gap-2"><CheckCircle2 className="h-5 w-5 text-emerald-500" /><span className={`font-bold ${isDark ? "text-emerald-300" : "text-emerald-700"}`}>Conectado</span></div>
            <dl className={`mt-3 grid gap-2 text-sm sm:grid-cols-2 ${isDark ? "text-emerald-100/80" : "text-emerald-800"}`}>
              <div><dt className="text-xs opacity-70">Número</dt><dd className="font-semibold">{status.numero || "— (confirmado ao enviar)"}</dd></div>
              <div><dt className="text-xs opacity-70">Nome verificado</dt><dd className="font-semibold">{status.nomeVerificado || "—"}</dd></div>
              <div><dt className="text-xs opacity-70">Phone Number ID</dt><dd className="font-mono text-xs">{status.phoneNumberId}</dd></div>
              <div><dt className="text-xs opacity-70">Confirmação de pedido</dt><dd className="font-semibold">{status.modeloConfirmacao ? `Modelo ${status.modeloConfirmacao}` : "Sem modelo — só para quem escreveu à loja nas últimas 24h"}</dd></div>
              <div><dt className="text-xs opacity-70">Modelo de código</dt><dd className="font-semibold">{status.modeloCodigo ? `${status.modeloCodigo} (${status.idiomaModelo})` : "Não informado — códigos só chegam em conversas abertas nas últimas 24h"}</dd></div>
              {status.conectadoEm && <div><dt className="text-xs opacity-70">Conectado em</dt><dd>{new Date(status.conectadoEm).toLocaleString("pt-BR")}</dd></div>}
              <div><dt className="text-xs opacity-70">Token</dt><dd className="inline-flex items-center gap-1"><ShieldCheck className="h-3.5 w-3.5" />Guardado cifrado</dd></div>
            </dl>
            {status.ultimoErro && <p className={`mt-3 flex items-start gap-2 rounded-xl p-3 text-sm ${isDark ? "bg-amber-500/10 text-amber-200" : "bg-amber-50 text-amber-800"}`}><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />Último erro de envio: {status.ultimoErro}</p>}

            <div className="mt-5 flex flex-wrap items-end gap-3">
              <label className="min-w-[220px] flex-1"><span className={rotulo}>Enviar mensagem de teste para</span>
                <input className={campo} type="tel" placeholder="(85) 99999-9999" value={telefoneTeste} onChange={e => setTelefoneTeste(e.target.value)} />
              </label>
              <button type="button" onClick={testar} disabled={testando} className={botaoSecundario}>{testando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}Enviar teste</button>
            </div>
            <div className="mt-5 flex flex-wrap gap-3">
              <button type="button" onClick={abrirFormulario} className={botaoSecundario}><KeyRound className="h-4 w-4" />Atualizar conexão</button>
              <button type="button" onClick={desconectar} disabled={salvando} className="inline-flex items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-2.5 text-sm font-bold text-red-400 hover:bg-red-500/15 disabled:opacity-50"><Trash2 className="h-4 w-4" />Desconectar</button>
            </div>
          </div>
        ) : !editando ? (
          <div className={`mt-6 rounded-2xl border p-5 ${isDark ? "border-white/10 bg-white/[0.03]" : "border-zinc-200 bg-zinc-50"}`}>
            <div className="flex items-center gap-3"><Unplug className={`h-6 w-6 ${isDark ? "text-white/40" : "text-zinc-400"}`} /><div><p className={`font-bold ${titulo}`}>Nenhum número conectado</p><p className={`text-sm ${suave}`}>Sem WhatsApp, os clientes desta loja não conseguem recuperar a senha por código.</p></div></div>
            <button type="button" onClick={abrirFormulario} className={`${botaoPrimario} mt-4`}><MessageCircle className="h-4 w-4" />Conectar WhatsApp</button>
          </div>
        ) : (
          <form onSubmit={conectar} noValidate className="mt-6 space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <label className="block"><span className={rotulo}>Phone Number ID *</span>
                <input className={campo} inputMode="numeric" placeholder="Ex.: 104857362918374" value={form.phoneNumberId} onChange={e => setForm({ ...form, phoneNumberId: e.target.value.replace(/\D/g, "") })} />
              </label>
              <label className="block"><span className={rotulo}>Token de acesso permanente {status?.conectado ? "" : "*"}</span>
                <input className={campo} type="password" autoComplete="off" placeholder={status?.conectado ? "Deixe em branco para manter o atual" : "Cole o token gerado na Meta"} value={form.token} onChange={e => setForm({ ...form, token: e.target.value })} />
              </label>
              <label className="block"><span className={rotulo}>Modelo de código (opcional)</span>
                <input className={campo} placeholder="Ex.: codigo_verificacao" value={form.modeloCodigo} onChange={e => setForm({ ...form, modeloCodigo: e.target.value })} />
              </label>
              <label className="block"><span className={rotulo}>Modelo de confirmação de pedido (opcional)</span>
                <input className={campo} placeholder="Ex.: confirmacao_pedido" value={form.modeloConfirmacao} onChange={e => setForm({ ...form, modeloConfirmacao: e.target.value })} />
              </label>
              <label className="block"><span className={rotulo}>Idioma dos modelos</span>
                <input className={campo} placeholder="pt_BR" value={form.idiomaModelo} onChange={e => setForm({ ...form, idiomaModelo: e.target.value })} />
              </label>
            </div>
            {status?.textoModeloConfirmacao && <div className={`rounded-2xl border p-4 text-sm ${isDark ? "border-white/10 bg-black/20" : "border-zinc-200 bg-zinc-50"}`}>
              <p className={`font-bold ${titulo}`}>Modelo de confirmação de pedido</p>
              <p className={`mt-1 ${suave}`}>Na Meta, crie um modelo da categoria <strong>Utilidade</strong>, idioma Português (BR), com exatamente este texto, e informe o nome dele acima. Sem o modelo, a confirmação só chega para quem escreveu à loja nas últimas 24h.</p>
              <div className="mt-2 flex items-start gap-2"><code className={`min-w-0 flex-1 whitespace-pre-wrap break-words rounded-lg px-2 py-1.5 text-xs ${isDark ? "bg-black/30 text-white/80" : "bg-white text-zinc-700"}`}>{status.textoModeloConfirmacao}</code>
                <button type="button" aria-label="Copiar texto do modelo" onClick={() => { navigator.clipboard?.writeText(status.textoModeloConfirmacao); showNotification("Texto do modelo copiado.", "success"); }} className={suave}><Copy className="h-4 w-4" /></button></div>
            </div>}
            <p className={`text-xs ${suave}`}>Ao salvar, conferimos o número e o token direto na Meta. O token fica guardado cifrado e nunca é exibido de volta.</p>
            <div className="flex flex-wrap gap-3">
              <button type="submit" disabled={salvando} className={botaoPrimario}>{salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}{status?.conectado ? "Salvar conexão" : "Conectar"}</button>
              <button type="button" onClick={() => { setEditando(false); setErro(""); }} className={botaoSecundario}>Cancelar</button>
            </div>
          </form>
        )}
      </div>

      <div className={card}>
        <h4 className={`font-extrabold ${titulo}`}>Como conseguir os dados na Meta</h4>
        <ol className="mt-4 space-y-3">
          {PASSOS.map(([t, d], i) => <li key={t} className="flex gap-3"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-600 text-xs font-bold text-white">{i + 1}</span><div><p className={`text-sm font-bold ${titulo}`}>{t}</p><p className={`text-sm ${suave}`}>{d}</p></div></li>)}
        </ol>
        <a href="https://developers.facebook.com/docs/whatsapp/cloud-api/get-started" target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-brand-500 hover:underline">Guia oficial da Meta <ExternalLink className="h-3.5 w-3.5" /></a>
      </div>

      {status?.webhookUrl && <div className={card}>
        <div className="flex items-start gap-3"><Webhook className={`mt-0.5 h-5 w-5 ${suave}`} /><div className="min-w-0 flex-1">
          <h4 className={`font-extrabold ${titulo}`}>Receber mensagens (bot de atendimento)</h4>
          <p className={`text-sm mt-1 ${suave}`}>Para o bot responder quem escreve para a loja, a Meta precisa avisar a Geste. No app da Meta, em WhatsApp → Configuração → Webhook, use este endereço e o token de verificação fornecido pela equipe Digital Tricks.</p>
          <div className={`mt-3 flex items-center gap-2 rounded-xl border px-3 py-2 ${isDark ? "border-white/10 bg-black/20" : "border-zinc-200 bg-zinc-50"}`}>
            <code className={`min-w-0 flex-1 truncate text-xs ${titulo}`}>{status.webhookUrl}</code>
            <button type="button" aria-label="Copiar endereço do webhook" onClick={() => { navigator.clipboard?.writeText(status.webhookUrl); showNotification("Endereço copiado.", "success"); }} className={suave}><Copy className="h-4 w-4" /></button>
          </div>
          {!status.webhookConfiguradoNoServidor && <p className={`mt-2 text-xs ${isDark ? "text-amber-200" : "text-amber-700"}`}>O recebimento ainda não foi habilitado neste servidor (falta o token de verificação e o segredo do app).</p>}
        </div></div>
      </div>}
    </div>
  );
}
