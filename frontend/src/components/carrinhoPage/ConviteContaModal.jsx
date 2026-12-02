import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { CheckCircle2, Eye, EyeOff, Gift, History, Loader2, Lock, Phone, User, UserPlus, X, Zap } from 'lucide-react';
import { API_BASE_URL } from '../../config/apiConfig.js';
import { apiFetch } from '../../context/http.js';
import { useAuth } from '../../context/AuthContext';
import { respostaJson } from '../../utils/checkoutLocal.js';
import { vincularPedidosLocais } from '../../utils/retornoLogin.js';
import useModalFocus from '../../utils/useModalFocus.js';

const telefoneFormatado = t => t.length === 11 ? `(${t.slice(0, 2)}) ${t.slice(2, 7)}-${t.slice(7)}` : t.length === 10 ? `(${t.slice(0, 2)}) ${t.slice(2, 6)}-${t.slice(6)}` : t;
const VANTAGENS = [[History, 'Histórico dos seus pedidos em qualquer aparelho'], [Gift, 'Pontos de fidelidade e recompensas'], [Zap, 'Pedidos mais rápidos, com seus dados prontos']];

/**
 * Convite exibido depois de um pedido feito sem login: cria a conta com o nome e o telefone
 * já informados e pede só uma senha. Endereço e pagamento nunca vão para a conta.
 */
export default function ConviteContaModal({ convite, onClose }) {
  const { login } = useAuth();
  const location = useLocation();
  const panel = useModalFocus(onClose);
  const [nome, setNome] = useState(convite.nome);
  const [senha, setSenha] = useState('');
  const [confirmacao, setConfirmacao] = useState('');
  const [mostrar, setMostrar] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const [jaTemConta, setJaTemConta] = useState(false);
  const [criada, setCriada] = useState(null);

  async function criar(event) {
    event.preventDefault();
    if (enviando) return;
    setErro(''); setJaTemConta(false);
    if (!nome.trim()) { setErro('Informe seu nome.'); return; }
    if (senha.length < 6) { setErro('A senha precisa ter pelo menos 6 caracteres.'); return; }
    if (senha !== confirmacao) { setErro('As senhas não conferem.'); return; }
    setEnviando(true);
    try {
      const data = await apiFetch(`${API_BASE_URL}/clientes/auth/register`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nomeCompleto: nome.trim(), telefone: convite.telefone, password: senha, email: convite.email || null }),
      }).then(respostaJson);
      login(data.token);
      let vinculados = 0;
      try { vinculados = await vincularPedidosLocais(data.token); } catch { vinculados = -1; }
      setCriada({ vinculados });
    } catch (e) {
      setErro(e.message);
      setJaTemConta(/já tem cadastro/i.test(e.message));
    } finally { setEnviando(false); }
  }

  const campo = 'mt-1.5 w-full min-h-12 rounded-xl border border-zinc-300 bg-white py-3 pl-10 pr-3 text-base text-ink focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-200';
  const Icone = ({ icone: I }) => <I aria-hidden className="pointer-events-none absolute left-3 top-1/2 mt-[3px] h-5 w-5 -translate-y-1/2 text-zinc-400" />;

  return <div className="fixed inset-0 z-[999]">
    <div className="absolute inset-0 bg-black/55" onClick={onClose} />
    <div className="absolute inset-0 flex items-end justify-center p-0 sm:items-center sm:p-4">
      <div ref={panel} role="dialog" aria-modal="true" aria-labelledby="convite-titulo" tabIndex={-1} className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white text-ink shadow-2xl sm:max-w-md sm:rounded-3xl">
        <div className="flex items-start justify-between gap-3 px-6 pt-6">
          <span className={`grid h-12 w-12 place-items-center rounded-2xl ${criada ? 'bg-emerald-100 text-emerald-700' : 'bg-brand-100 text-brand-700'}`}>{criada ? <CheckCircle2 aria-hidden className="h-6 w-6" /> : <UserPlus aria-hidden className="h-6 w-6" />}</span>
          <button type="button" onClick={onClose} aria-label="Fechar" className="grid h-10 w-10 place-items-center rounded-2xl border border-zinc-200 hover:bg-zinc-50"><X aria-hidden className="h-5 w-5 text-zinc-700" /></button>
        </div>

        {criada ? <div className="px-6 pb-6 pt-4">
          <h2 id="convite-titulo" className="text-2xl font-bold">Conta criada!</h2>
          <p className="mt-2 text-zinc-600">Você já está conectado. Para entrar depois, use seu telefone e a senha que acabou de criar.</p>
          <p className="mt-3 rounded-xl bg-brand-50 p-3 text-sm text-brand-800">{criada.vinculados > 0 ? 'Os pedidos feitos neste aparelho já estão no histórico da sua conta.' : criada.vinculados < 0 ? 'Não foi possível levar os pedidos ao histórico agora. Tente em "Pedidos deste aparelho".' : 'Seus próximos pedidos aparecerão no histórico da sua conta.'}</p>
          <button type="button" className="button-primary mt-6 w-full" onClick={onClose}>Acompanhar meu pedido</button>
        </div> : <form onSubmit={criar} noValidate className="px-6 pb-6 pt-4">
          <h2 id="convite-titulo" className="text-2xl font-bold">Pedido enviado! Quer criar sua conta?</h2>
          <p className="mt-2 text-zinc-600">Aproveitamos os dados deste pedido. Só falta escolher uma senha.</p>
          <ul className="mt-4 space-y-2">{VANTAGENS.map(([I, texto]) => <li key={texto} className="flex items-center gap-3 text-sm text-zinc-700"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700"><I aria-hidden className="h-4 w-4" /></span>{texto}</li>)}</ul>

          <div className="mt-5 space-y-4">
            <label className="block text-sm font-semibold">Nome<span className="relative block"><Icone icone={User} /><input className={campo} autoComplete="name" maxLength={120} value={nome} onChange={e => setNome(e.target.value)} /></span></label>
            <label className="block text-sm font-semibold">Telefone (seu login)<span className="relative block"><Icone icone={Phone} /><input className={`${campo} bg-zinc-50 text-zinc-600`} value={telefoneFormatado(convite.telefone)} readOnly aria-readonly="true" autoComplete="username" /></span></label>
            <label className="block text-sm font-semibold">Senha<span className="relative block"><Icone icone={Lock} /><input className={`${campo} pr-12`} type={mostrar ? 'text' : 'password'} autoComplete="new-password" minLength={6} value={senha} onChange={e => setSenha(e.target.value)} placeholder="Mínimo de 6 caracteres" /><button type="button" onClick={() => setMostrar(m => !m)} aria-label={mostrar ? 'Ocultar senha' : 'Mostrar senha'} className="absolute right-2 top-1/2 mt-[3px] grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-zinc-500 hover:bg-zinc-100">{mostrar ? <EyeOff aria-hidden className="h-5 w-5" /> : <Eye aria-hidden className="h-5 w-5" />}</button></span></label>
            <label className="block text-sm font-semibold">Confirmar senha<span className="relative block"><Icone icone={Lock} /><input className={campo} type={mostrar ? 'text' : 'password'} autoComplete="new-password" value={confirmacao} onChange={e => setConfirmacao(e.target.value)} /></span></label>
          </div>

          {erro && <div role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{erro}{jaTemConta && <> <Link to="/login" state={{ from: location.pathname }} className="font-semibold underline">Entrar com minha senha</Link></>}</div>}

          <button type="submit" disabled={enviando} className="button-primary mt-6 inline-flex w-full items-center justify-center gap-2">{enviando ? <Loader2 aria-hidden className="h-4 w-4 animate-spin" /> : <UserPlus aria-hidden className="h-4 w-4" />}{enviando ? 'Criando conta…' : 'Criar minha conta'}</button>
          <button type="button" onClick={onClose} className="mt-2 w-full rounded-xl py-3 text-sm font-semibold text-zinc-600 hover:bg-zinc-50">Agora não</button>
          <p className="mt-2 text-center text-xs text-zinc-500">Seu endereço e dados de pagamento não são guardados na conta.</p>
        </form>}
      </div>
    </div>
  </div>;
}
