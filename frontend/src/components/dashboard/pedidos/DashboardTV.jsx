import { useCallback, useEffect, useRef, useState } from 'react';
import { ChefHat, Check, Clock3, RefreshCw, Maximize, Minimize, Volume2, VolumeX, Sun, Moon, AlertTriangle, Wifi, WifiOff } from 'lucide-react';
import { useRestaurantNotifications } from '../../../context/RestaurantNotificationContext';
import { useAuth } from '../../../context/AuthContext';
import PedidoDialog from './PedidoDialog';
import { pedidosApi } from './pedidosApi';
import { segundosDeEspera, formatarEspera, novosNaFila, estaAtrasado } from './cozinhaWorkflow';

function preferencia(key, fallback) { try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; } }
function salvar(key, value) { try { localStorage.setItem(key, String(value)); } catch { /* Preferências não impedem a operação. */ } }

export default function DashboardTV() {
  const { user } = useAuth();
  const { conectado, ultimoPedido } = useRestaurantNotifications();
  const empresaId = user?.empresaId;
  const [fila, setFila] = useState({ pedidos: [], recebidoEm: null });
  const [carregando, setCarregando] = useState(true), [atualizando, setAtualizando] = useState(false);
  const [erro, setErro] = useState(''), [aviso, setAviso] = useState('');
  const [agora, setAgora] = useState(Date.now()), [confirmar, setConfirmar] = useState(null), [salvando, setSalvando] = useState(false);
  const [tema, setTema] = useState(() => preferencia('dashboard-tv-theme', 'dark'));
  const [limite, setLimite] = useState(() => {
    const n = Number(preferencia(`cozinha-atraso-${empresaId}`, '30'));
    return [15, 20, 30, 45, 60].includes(n) ? n : 30;
  });
  const [som, setSom] = useState(false), [erroSom, setErroSom] = useState(''), [telaCheia, setTelaCheia] = useState(false);
  const raiz = useRef(null), audio = useRef(null), somAtivo = useRef(false), anteriores = useRef(null);
  const requisicao = useRef(null), sequencia = useRef(0), enviando = useRef(false);
  const escuro = tema !== 'light';
  const painel = escuro ? 'border-zinc-700 bg-zinc-900' : 'border-zinc-200 bg-white';
  const secundario = escuro ? 'text-zinc-300' : 'text-zinc-600';
  const botao = `inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 disabled:opacity-50 ${escuro ? 'border-zinc-600 bg-zinc-900 hover:bg-zinc-800' : 'border-zinc-300 bg-white hover:bg-zinc-100'}`;

  const tocarSom = useCallback(() => {
    if (!somAtivo.current || !audio.current) return;
    if (audio.current.state !== 'running') {
      somAtivo.current = false; setSom(false); setErroSom('O navegador pausou o áudio. Ative o som novamente.'); return;
    }
    const contexto = audio.current;
    for (let i = 0; i < 2; i++) {
      const oscilador = contexto.createOscillator(), volume = contexto.createGain();
      const inicio = contexto.currentTime + i * 0.24;
      oscilador.frequency.value = i ? 880 : 660;
      volume.gain.setValueAtTime(0, inicio);
      volume.gain.linearRampToValueAtTime(0.15, inicio + 0.02);
      volume.gain.exponentialRampToValueAtTime(0.001, inicio + 0.18);
      oscilador.connect(volume); volume.connect(contexto.destination);
      oscilador.start(inicio); oscilador.stop(inicio + 0.2);
    }
  }, []);

  const carregar = useCallback(async () => {
    const seq = ++sequencia.current;
    requisicao.current?.abort();
    const controller = new AbortController(); requisicao.current = controller;
    setAtualizando(true);
    try {
      const data = await pedidosApi('/cozinha', { signal: controller.signal });
      if (seq !== sequencia.current) return;
      if (!Array.isArray(data?.pedidos) || Number(data.empresaId) !== Number(empresaId)) throw new Error('Não foi possível confirmar a fila deste restaurante. Atualize a página.');
      const novos = novosNaFila(anteriores.current, data.pedidos);
      anteriores.current = data.pedidos;
      setFila({ pedidos: data.pedidos, recebidoEm: Date.now() }); setErro('');
      if (novos.length) { tocarSom(); setAviso(`${novos.length === 1 ? 'Novo pedido recebido' : `${novos.length} novos pedidos recebidos`} na cozinha.`); }
    } catch (e) {
      if (seq === sequencia.current && !controller.signal.aborted) setErro(e.message || 'Não foi possível atualizar a fila.');
    } finally {
      if (seq === sequencia.current) { setCarregando(false); setAtualizando(false); }
    }
  }, [empresaId, tocarSom]);

  useEffect(() => {
    carregar();
    const consulta = setInterval(carregar, 10000);
    const relogio = setInterval(() => setAgora(Date.now()), 1000);
    const aoVoltar = () => { if (!document.hidden) carregar(); };
    document.addEventListener('visibilitychange', aoVoltar);
    window.addEventListener('online', carregar);
    return () => {
      ++sequencia.current; requisicao.current?.abort(); clearInterval(consulta); clearInterval(relogio);
      document.removeEventListener('visibilitychange', aoVoltar); window.removeEventListener('online', carregar);
    };
  }, [carregar]);
  useEffect(() => { if (ultimoPedido || conectado) carregar(); }, [ultimoPedido, conectado, carregar]);
  useEffect(() => {
    const changed = () => setTelaCheia(document.fullscreenElement === raiz.current);
    document.addEventListener('fullscreenchange', changed);
    return () => document.removeEventListener('fullscreenchange', changed);
  }, []);
  useEffect(() => () => { audio.current?.close().catch(() => {}); audio.current = null; somAtivo.current = false; }, []);
  useEffect(() => { if (!aviso) return; const timer = setTimeout(() => setAviso(''), 7000); return () => clearTimeout(timer); }, [aviso]);

  async function alternarSom() {
    if (somAtivo.current) { somAtivo.current = false; setSom(false); setErroSom(''); return; }
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) throw new Error();
      audio.current ||= new Audio(); await audio.current.resume();
      if (audio.current.state !== 'running') throw new Error();
      somAtivo.current = true; setSom(true); setErroSom(''); tocarSom();
    } catch { setErroSom('Áudio indisponível neste navegador. Os avisos visuais continuam ativos.'); }
  }
  async function alternarTelaCheia() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (raiz.current.requestFullscreen) await raiz.current.requestFullscreen();
      else setAviso('Tela cheia indisponível neste navegador. Você pode ampliar a janela.');
    } catch { setAviso('Não foi possível abrir a tela cheia neste navegador.'); }
  }
  async function concluir() {
    if (!confirmar || enviando.current) return;
    enviando.current = true; setSalvando(true);
    const id = confirmar.id;
    try {
      await pedidosApi(`/cozinha/${id}/pronto`, { method: 'POST' });
      setConfirmar(null); setFila(prev => ({ ...prev, pedidos: prev.pedidos.filter(p => p.id !== id) }));
      setAviso(`Pedido #${id} pronto. A gestão de pedidos foi atualizada.`); await carregar();
    } catch (e) {
      setConfirmar(null); await carregar();
      setAviso(e.status === 409 ? `Pedido #${id} já foi atualizado por outra pessoa. Confira a fila.` : `Pedido #${id}: ${e.message} Confira a fila antes de tentar novamente.`);
    } finally { enviando.current = false; setSalvando(false); }
  }

  const atrasados = fila.pedidos.filter(p => estaAtrasado(segundosDeEspera(p, fila.recebidoEm, agora), limite)).length;
  const unidades = fila.pedidos.reduce((sum, p) => sum + p.itens.reduce((s, i) => s + i.quantidade, 0), 0);

  return <main ref={raiz} className={`min-h-dvh overflow-y-auto p-4 sm:p-6 lg:p-8 ${escuro ? 'bg-night text-zinc-50' : 'bg-canvas text-ink'}`}>
    <div className="mx-auto max-w-[1920px]">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-500/30 pb-5">
        <div className="flex items-center gap-3"><span className="rounded-2xl bg-brand-600 p-3 text-white"><ChefHat size={28} /></span><div><h1 className="text-2xl font-bold sm:text-3xl">Cozinha</h1><p className={`mt-1 text-sm ${secundario}`}>Preparo por ordem de entrada</p></div></div>
        <nav aria-label="Controles da cozinha" className="flex flex-wrap gap-2">
          <a href="/dashboard" className={botao}>Gestão de pedidos</a>
          <button className={botao} aria-pressed={som} onClick={alternarSom}>{som ? <Volume2 size={19} /> : <VolumeX size={19} />}{som ? 'Som ativado' : 'Ativar som'}</button>
          <button className={botao} aria-label={escuro ? 'Usar tema claro' : 'Usar tema escuro'} onClick={() => { const novo = escuro ? 'light' : 'dark'; setTema(novo); salvar('dashboard-tv-theme', novo); }}>{escuro ? <Sun size={19} /> : <Moon size={19} />}</button>
          <button className={botao} aria-pressed={telaCheia} onClick={alternarTelaCheia}>{telaCheia ? <Minimize size={19} /> : <Maximize size={19} />}{telaCheia ? 'Sair da tela cheia' : 'Tela cheia'}</button>
        </nav>
      </header>
      <section aria-label="Resumo da fila" className="my-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2"><h2 className="text-xl font-bold">Em preparo <span className="ml-2 rounded-lg bg-brand-600 px-2.5 py-1 text-white">{fila.pedidos.length}</span></h2><span className={secundario}>{unidades} itens</span><span className={`font-semibold ${atrasados ? escuro ? 'text-amber-300' : 'text-amber-800' : secundario}`}>{atrasados} {atrasados === 1 ? 'pedido atrasado' : 'pedidos atrasados'}</span></div>
        <label className={`flex items-center gap-2 text-sm ${secundario}`}>Destacar após
          <select aria-label="Limite de atraso" value={limite} onChange={e => { setLimite(Number(e.target.value)); salvar(`cozinha-atraso-${empresaId}`, e.target.value); }} className={`min-h-11 rounded-lg border px-3 ${painel}`}>
            {[15, 20, 30, 45, 60].map(n => <option key={n} value={n}>{n} min</option>)}
          </select>
        </label>
      </section>
      <div className={`mb-5 flex flex-wrap items-center justify-between gap-3 text-sm ${secundario}`}>
        <p className="flex flex-wrap items-center gap-2">{conectado && !erro ? <Wifi size={18} className="text-emerald-500" /> : <WifiOff size={18} />} {erro ? 'Atualização indisponível' : conectado ? 'Tempo real ativo' : 'Reconectando · consulta automática a cada 10 s'}{fila.recebidoEm && <span> · Última atualização {new Date(fila.recebidoEm).toLocaleTimeString('pt-BR')}</span>}</p>
        <button className={botao} onClick={carregar} disabled={atualizando}><RefreshCw size={17} className={atualizando ? 'animate-spin' : ''} />Atualizar fila</button>
      </div>
      {erro && <div role="alert" className="mb-5 rounded-xl border border-red-400 bg-red-50 p-4 text-red-900"><p className="font-bold">Não foi possível atualizar a cozinha</p><p>{erro}</p><p className="mt-1 text-sm">{fila.pedidos.length ? 'Os pedidos abaixo são da última atualização. Aguarde a reconexão ou atualize a fila antes de concluir o preparo.' : 'Verifique a conexão e tente atualizar a fila.'}</p></div>}
      {erroSom && <p role="status" className="mb-4 rounded-lg bg-amber-100 p-3 text-amber-950">{erroSom}</p>}
      <p role="status" aria-live="polite" className={aviso ? 'mb-5 rounded-xl border border-blue-300 bg-blue-50 p-4 text-blue-950' : 'sr-only'}>{aviso}</p>
      {carregando ? <div role="status" className={`rounded-2xl border p-12 text-center ${painel}`}>Carregando a fila de preparo…</div>
        : !fila.pedidos.length && !erro ? <div className={`rounded-2xl border px-6 py-20 text-center ${painel}`}><ChefHat className="mx-auto mb-4 text-emerald-500" size={44} /><h2 className="text-2xl font-bold">Tudo em dia na cozinha</h2><p className={`mx-auto mt-3 max-w-lg ${secundario}`}>Os pedidos aceitos aparecem aqui automaticamente. Produtos sem preparo seguem direto para a operação.</p></div>
        : <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {fila.pedidos.map((pedido, index) => {
            const espera = segundosDeEspera(pedido, fila.recebidoEm, agora), atrasado = estaAtrasado(espera, limite);
            return <article key={pedido.id} aria-label={`Pedido ${pedido.id}`} className={`min-w-0 overflow-hidden rounded-2xl border-2 ${atrasado ? escuro ? 'border-amber-500 bg-zinc-900' : 'border-amber-500 bg-white' : painel}`}>
              <header className={`flex items-start justify-between gap-2 border-b p-4 ${atrasado ? escuro ? 'border-amber-700 bg-amber-950/40' : 'border-amber-200 bg-amber-50' : 'border-zinc-500/25'}`}>
                <div><p className={`mb-1 text-sm ${secundario}`}>{index === 0 ? 'Primeiro da fila' : `${index + 1}º na fila`}</p><h3 className="text-3xl font-black">#{pedido.id}</h3>{pedido.numeroMesa != null && <p className="mt-2 inline-flex rounded-lg bg-brand-600 px-2.5 py-1 text-lg font-black text-white">Mesa {pedido.numeroMesa}</p>}</div>
                <div className="text-right"><p className="flex items-center justify-end gap-1.5 text-lg font-bold"><Clock3 size={18} />{formatarEspera(espera)}</p><p className={`mt-2 flex items-center justify-end gap-1 text-sm font-semibold ${atrasado ? escuro ? 'text-amber-300' : 'text-amber-800' : secundario}`}>{atrasado && <AlertTriangle size={16} />}{atrasado ? 'Atrasado' : 'Em preparo'}</p></div>
              </header>
              <ul className="divide-y divide-zinc-500/25 px-4">
                {pedido.itens.map(item => <li key={item.id} className="py-4 [overflow-wrap:anywhere]">
                  <p className="flex items-start gap-3 text-lg font-bold"><span className="min-w-10 shrink-0 rounded-lg bg-brand-600 px-2 py-1 text-center text-white">{item.quantidade}×</span><span className="pt-1">{item.nomeProduto}</span></p>
                  {!!item.opcionais.filter(o => !o.removido).length && <div className="mt-3"><p className={`text-sm ${secundario}`}>Adicionais e escolhas · por unidade</p><ul className="mt-1 space-y-1">{item.opcionais.filter(o => !o.removido).map((o, n) => <li key={n}>{o.quantidade}× {o.nome}{o.grupo && <span className={`text-sm ${secundario}`}> · {o.grupo}</span>}</li>)}</ul></div>}
                  {item.opcionais.filter(o => o.removido).map((o, n) => <p key={n} className={`mt-2 rounded-lg px-3 py-2 font-bold ${escuro ? 'bg-red-950 text-red-200' : 'bg-red-50 text-red-800'}`}>Remover: {o.nome}</p>)}
                  {item.observacao && <p className={`mt-3 whitespace-pre-wrap rounded-lg border-l-4 border-amber-500 p-3 ${escuro ? 'bg-zinc-800' : 'bg-amber-50'}`}><span className="font-bold">Observação: </span>{item.observacao}</p>}
                </li>)}
              </ul>
              {pedido.observacao && <div className={`mx-4 mb-4 whitespace-pre-wrap rounded-xl p-3 [overflow-wrap:anywhere] ${escuro ? 'bg-zinc-800' : 'bg-zinc-100'}`}><p className="mb-1 font-bold">Observação geral</p>{pedido.observacao}</div>}
              <div className="p-4 pt-0"><button disabled={salvando || !!erro} className="flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-base font-bold text-white hover:bg-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500 disabled:opacity-50" onClick={() => setConfirmar(pedido)}><Check size={21} />Marcar pronto</button></div>
            </article>;
          })}
        </div>}
      <p className={`mt-6 text-sm ${secundario}`}>Tempo contado desde a entrada no preparo. O limite de atraso é uma preferência deste dispositivo.</p>
    </div>
    {confirmar && <PedidoDialog title={`Concluir preparo do pedido #${confirmar.id}?`} busy={salvando} onClose={() => setConfirmar(null)}>
      <p className="mb-4">Confirme que todos os itens abaixo estão preparados. O pedido sairá da cozinha e aparecerá em Prontos na gestão.</p>
      <ul className="mb-5 space-y-2">{confirmar.itens.map(i => <li key={i.id} className="font-semibold">{i.quantidade}× {i.nomeProduto}</li>)}</ul>
      {!fila.pedidos.some(p => p.id === confirmar.id) && <p role="alert" className="mb-4 text-red-700">Este pedido já saiu da fila. Feche esta confirmação para continuar.</p>}
      <div className="flex flex-wrap justify-end gap-3"><button disabled={salvando} className="min-h-12 rounded-xl border border-zinc-300 px-5 font-semibold" onClick={() => setConfirmar(null)}>Continuar preparando</button><button disabled={salvando || !!erro || !fila.pedidos.some(p => p.id === confirmar.id)} className="min-h-12 rounded-xl bg-emerald-700 px-5 font-bold text-white disabled:opacity-50" onClick={concluir}>{salvando ? 'Confirmando…' : 'Confirmar pedido pronto'}</button></div>
    </PedidoDialog>}
  </main>;
}
