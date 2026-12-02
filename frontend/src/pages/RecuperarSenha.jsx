import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, Eye, EyeOff, KeyRound, Loader2, Lock, MessageCircle, Phone, ShieldCheck } from "lucide-react";
import { apiFetch as fetch } from "../context/http.js";
import { API_BASE_URL } from "../config/apiConfig.js";
import { useAuth } from "../context/AuthContext";
import PageTitle from "../context/PageTitle";
import { respostaJson } from "../utils/checkoutLocal.js";
import { destinoInterno, vincularPedidosLocais } from "../utils/retornoLogin.js";

const ESPERA_REENVIO = 60;
const campo = "mt-1.5 w-full min-h-12 rounded-xl border border-zinc-300 bg-white py-3 pl-10 pr-3 text-base text-ink focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-200";
function Icone({ icone: I }) { return <I aria-hidden className="pointer-events-none absolute left-3 top-1/2 mt-[3px] h-5 w-5 -translate-y-1/2 text-zinc-400" />; }

/** Cliente esqueceu a senha: recebe um código no WhatsApp e cria uma senha nova. */
export default function RecuperarSenha() {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const { login } = useAuth();
  const restaurante = params.get("restaurante") || localStorage.getItem("carrinho_last_rest") || "";
  const [disponivel, setDisponivel] = useState(null);
  const [etapa, setEtapa] = useState("telefone");
  const [telefone, setTelefone] = useState(location.state?.telefone || "");
  const [codigo, setCodigo] = useState("");
  const [senha, setSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [mostrar, setMostrar] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [espera, setEspera] = useState(0);
  const codigoRef = useRef(null);

  useEffect(() => {
    fetch(`${API_BASE_URL}/clientes/auth/recuperar-senha/disponivel?restaurante=${encodeURIComponent(restaurante)}`)
      .then(respostaJson).then(d => setDisponivel(!!d.disponivel)).catch(() => setDisponivel(true));
  }, [restaurante]);
  useEffect(() => {
    if (!espera) return;
    const t = setTimeout(() => setEspera(e => e - 1), 1000);
    return () => clearTimeout(t);
  }, [espera]);
  useEffect(() => { if (etapa === "codigo") codigoRef.current?.focus(); }, [etapa]);

  async function enviarCodigo(event) {
    event?.preventDefault();
    setErro("");
    if (telefone.replace(/\D/g, "").length < 10) { setErro("Informe seu telefone com DDD."); return; }
    setEnviando(true);
    try {
      const r = await fetch(`${API_BASE_URL}/clientes/auth/recuperar-senha`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ telefone: telefone.replace(/\D/g, ""), restaurante }),
      }).then(respostaJson);
      setAviso(r.mensagem); setEtapa("codigo"); setEspera(ESPERA_REENVIO);
    } catch (e) { setErro(e.message); }
    finally { setEnviando(false); }
  }

  async function redefinir(event) {
    event.preventDefault();
    setErro("");
    if (codigo.replace(/\D/g, "").length !== 6) { setErro("Digite o código de 6 dígitos que chegou no WhatsApp."); return; }
    if (senha.length < 6) { setErro("A nova senha precisa ter pelo menos 6 caracteres."); return; }
    if (senha !== confirmacao) { setErro("As senhas não conferem."); return; }
    setEnviando(true);
    try {
      const data = await fetch(`${API_BASE_URL}/clientes/auth/redefinir-senha`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ telefone: telefone.replace(/\D/g, ""), codigo: codigo.replace(/\D/g, ""), password: senha }),
      }).then(respostaJson);
      login(data.token);
      try { await vincularPedidosLocais(data.token); } catch { /* vinculação pode ser feita depois em Pedidos deste aparelho */ }
      const destino = destinoInterno(sessionStorage.getItem("login_redirect_after_auth")) || "/perfil";
      sessionStorage.removeItem("login_redirect_after_auth");
      navigate(destino, { replace: true, state: { aviso: "Senha alterada. Você já está conectado." } });
    } catch (e) { setErro(e.message); }
    finally { setEnviando(false); }
  }

  return <main className="min-h-screen bg-canvas px-4 pb-10 pt-28 text-ink">
    <PageTitle title="Recuperar senha" />
    <div className="mx-auto max-w-md">
      <Link to="/login" className="inline-flex items-center gap-2 text-sm font-semibold text-brand-700 hover:underline"><ArrowLeft aria-hidden className="h-4 w-4" />Voltar para o login</Link>
      <div className="surface-card mt-4">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#25D366]/15 text-[#128C7E]"><MessageCircle aria-hidden className="h-6 w-6" /></span>
        <h1 className="mt-4 text-2xl font-bold">Recuperar senha</h1>

        {disponivel === null ? <p className="mt-4 flex items-center gap-2 text-zinc-600"><Loader2 aria-hidden className="h-4 w-4 animate-spin" />Carregando…</p>
        : !disponivel ? <div className="mt-3 space-y-3 text-zinc-600">
            <p>A recuperação pelo WhatsApp ainda não está disponível{restaurante ? " nesta loja" : ""}. Fale com o restaurante para trocar sua senha.</p>
            <p className="text-sm">Você continua podendo pedir sem senha: só nome e telefone.</p>
          </div>
        : etapa === "telefone" ? <form onSubmit={enviarCodigo} noValidate className="mt-2">
            <p className="text-zinc-600">Enviaremos um código de 6 dígitos para o seu WhatsApp.</p>
            <label className="mt-5 block text-sm font-semibold">Telefone com DDD<span className="relative block"><Icone icone={Phone} />
              <input className={campo} type="tel" autoComplete="tel" inputMode="tel" placeholder="(85) 99999-9999" value={telefone} onChange={e => setTelefone(e.target.value)} autoFocus /></span></label>
            {erro && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{erro}</p>}
            <button type="submit" disabled={enviando} className="button-primary mt-6 inline-flex w-full items-center justify-center gap-2">{enviando ? <Loader2 aria-hidden className="h-4 w-4 animate-spin" /> : <MessageCircle aria-hidden className="h-4 w-4" />}{enviando ? "Enviando…" : "Enviar código pelo WhatsApp"}</button>
          </form>
        : <form onSubmit={redefinir} noValidate className="mt-2">
            {aviso && <p role="status" className="rounded-xl bg-brand-50 p-3 text-sm text-brand-800">{aviso}</p>}
            <label className="mt-5 block text-sm font-semibold">Código recebido<span className="relative block"><Icone icone={ShieldCheck} />
              <input ref={codigoRef} className={`${campo} tracking-[0.4em]`} inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000" value={codigo} onChange={e => setCodigo(e.target.value.replace(/\D/g, "").slice(0, 6))} /></span></label>
            <label className="mt-4 block text-sm font-semibold">Nova senha<span className="relative block"><Icone icone={Lock} />
              <input className={`${campo} pr-12`} type={mostrar ? "text" : "password"} autoComplete="new-password" placeholder="Mínimo de 6 caracteres" value={senha} onChange={e => setSenha(e.target.value)} />
              <button type="button" onClick={() => setMostrar(m => !m)} aria-label={mostrar ? "Ocultar senha" : "Mostrar senha"} className="absolute right-2 top-1/2 mt-[3px] grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-zinc-500 hover:bg-zinc-100">{mostrar ? <EyeOff aria-hidden className="h-5 w-5" /> : <Eye aria-hidden className="h-5 w-5" />}</button></span></label>
            <label className="mt-4 block text-sm font-semibold">Confirmar nova senha<span className="relative block"><Icone icone={Lock} />
              <input className={campo} type={mostrar ? "text" : "password"} autoComplete="new-password" value={confirmacao} onChange={e => setConfirmacao(e.target.value)} /></span></label>
            {erro && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{erro}</p>}
            <button type="submit" disabled={enviando} className="button-primary mt-6 inline-flex w-full items-center justify-center gap-2">{enviando ? <Loader2 aria-hidden className="h-4 w-4 animate-spin" /> : <KeyRound aria-hidden className="h-4 w-4" />}{enviando ? "Salvando…" : "Salvar nova senha"}</button>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm">
              <button type="button" className="font-semibold text-zinc-600 hover:underline" onClick={() => { setEtapa("telefone"); setCodigo(""); setErro(""); }}>Trocar telefone</button>
              <button type="button" disabled={espera > 0 || enviando} onClick={() => enviarCodigo()} className="font-semibold text-brand-700 hover:underline disabled:text-zinc-400 disabled:no-underline">{espera > 0 ? `Reenviar código em ${espera}s` : "Reenviar código"}</button>
            </div>
          </form>}
      </div>
    </div>
  </main>;
}
