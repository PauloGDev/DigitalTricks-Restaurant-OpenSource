import { guardarEndereco as guardarNaAgenda, listarEnderecos } from "../../utils/agendaLocal.js";
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft, ArrowRight, Banknote, BookmarkPlus, Bike, CalendarClock, Check, CreditCard, HandCoins,
  Loader2, MapPin, Phone, Plus, QrCode, Search, ShoppingBag, Store, Ticket, Truck, User, Wallet, Zap,
} from 'lucide-react';
import { API_BASE_URL } from '../../config/apiConfig.js';
import { apiFetch } from '../../context/http.js';
import { useAuth } from '../../context/AuthContext';
import { useCarrinho } from '../../context/CarrinhoContext';
import PageTitle from '../../context/PageTitle';
import CarrinhoItensSection from './CarrinhoItensSection';
import { useNotification } from '../../context/NotificationContext';
import {
  convitePosPedido, ehCliente, enderecoPayload, etapaComErro, itensPayload, lerLocal, salvarLocal, salvarPedidoLocal,
  validarEtapa, respostaJson,
} from '../../utils/checkoutLocal.js';

const vazio = { cep: '', logradouro: '', numero: '', complemento: '', bairro: '', cidade: '', uf: '' };
const dinheiro = n => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const field = 'mt-2 w-full min-h-12 rounded-xl border border-zinc-300 bg-white px-3 py-3 text-base text-ink focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-200';
const ETAPAS = [
  { titulo: 'Pedido e dados', icone: ShoppingBag },
  { titulo: 'Entrega e endereço', icone: Truck },
  { titulo: 'Pagamento', icone: Wallet },
];
const PAGAR_NA_ENTREGA = [['CASH', 'Dinheiro', Banknote], ['CREDIT_CARD', 'Crédito', CreditCard], ['DEBIT_CARD', 'Débito', CreditCard]];
const mesmoEndereco = (a, b) => JSON.stringify(enderecoPayload(a)) === JSON.stringify(enderecoPayload(b));

function Campo({ titulo, icone: Icone, ...props }) {
  return <label className="block text-sm font-semibold">{titulo}
    <span className="relative block">
      {Icone && <Icone aria-hidden className="pointer-events-none absolute left-3 top-1/2 mt-1 h-5 w-5 -translate-y-1/2 text-zinc-400" />}
      <input className={`${field} ${Icone ? 'pl-10' : ''}`} {...props} />
    </span>
  </label>;
}

/** Opção grande e tocável (radio acessível) com ícone. */
function Opcao({ icone: Icone, titulo, descricao, ativo, disabled, onClick, compacta }) {
  return <button type="button" role="radio" aria-checked={ativo} disabled={disabled} onClick={onClick}
    className={`group flex w-full items-center gap-3 rounded-2xl border-2 text-left transition ${compacta ? 'p-3' : 'p-4'} ${ativo ? 'border-brand-600 bg-brand-50 shadow-sm' : 'border-zinc-200 bg-white hover:border-brand-300'} disabled:cursor-not-allowed disabled:opacity-50`}>
    <span className={`grid shrink-0 place-items-center rounded-xl transition ${compacta ? 'h-10 w-10' : 'h-12 w-12'} ${ativo ? 'bg-brand-600 text-white' : 'bg-zinc-100 text-zinc-600 group-hover:text-brand-700'}`}><Icone aria-hidden className="h-5 w-5" /></span>
    <span className="min-w-0 flex-1"><span className="block font-semibold text-ink">{titulo}</span>{descricao && <span className="mt-0.5 block text-sm text-zinc-600">{descricao}</span>}</span>
    <span aria-hidden className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 ${ativo ? 'border-brand-600 bg-brand-600 text-white' : 'border-zinc-300'}`}>{ativo && <Check className="h-3.5 w-3.5" />}</span>
  </button>;
}

function Indicador({ etapa, concluidas, irPara }) {
  return <nav aria-label="Etapas do pedido" className="mb-6">
    <ol className="flex items-center gap-2 sm:gap-3">
      {ETAPAS.map((e, i) => {
        const atual = i === etapa, feita = concluidas[i] && !atual;
        const Icone = feita ? Check : e.icone;
        // No celular só a etapa atual mostra o nome; as demais ficam só com o ícone.
        return <li key={e.titulo} className={`flex min-w-0 items-center gap-2 sm:flex-1 sm:gap-3 ${atual ? 'flex-[3]' : 'flex-1'}`}>
          <button type="button" onClick={() => irPara(i)} aria-current={atual ? 'step' : undefined} aria-label={`Etapa ${i + 1}: ${e.titulo}${feita ? ' (concluída)' : ''}`}
            className="flex min-w-0 items-center gap-2 rounded-xl text-left">
            <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full transition ${atual ? 'bg-brand-600 text-white shadow-md shadow-brand-600/30' : feita ? 'bg-brand-100 text-brand-700' : 'bg-zinc-100 text-zinc-500'}`}><Icone aria-hidden className="h-5 w-5" /></span>
            <span className={`min-w-0 ${atual ? '' : 'hidden sm:block'}`}><span className="block whitespace-nowrap text-xs text-zinc-500">Etapa {i + 1} de {ETAPAS.length}</span><span className={`block truncate text-sm font-semibold ${atual ? 'text-ink' : 'text-zinc-600'}`}>{e.titulo}</span></span>
          </button>
          {i < ETAPAS.length - 1 && <span aria-hidden className={`h-0.5 min-w-4 flex-1 rounded ${concluidas[i] ? 'bg-brand-400' : 'bg-zinc-200'}`} />}
        </li>;
      })}
    </ol>
  </nav>;
}

export default function CheckoutSemLogin() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { user } = useAuth();
  const { carrinho, loading, incrementarItem, decrementarItem, removerDoCarrinho, limparCarrinho, numeroMesa, setNumeroMesa } = useCarrinho();
  const { showNotification } = useNotification();
  const [etapa, setEtapa] = useState(0);
  const [alcancada, setAlcancada] = useState(0);
  useEffect(() => { setAlcancada(a => Math.max(a, etapa)); }, [etapa]);
  const [cliente, setCliente] = useState(() => lerLocal('cliente', { nome: '', telefone: '', email: '' }));
  const [enderecos, setEnderecos] = useState(listarEnderecos);
  const [endereco, setEndereco] = useState(() => listarEnderecos()[0] || vazio);
  const [novoEndereco, setNovoEndereco] = useState(() => !listarEnderecos().length);
  const [tipoEntrega, setTipoEntrega] = useState(() => params.get('entrega') === 'DELIVERY' ? 'DELIVERY' : 'RETIRADA');
  const [tipoPagamento, setTipoPagamento] = useState('PAY_ON_DELIVERY');
  const [metodo, setMetodo] = useState('CASH');
  const [troco, setTroco] = useState('');
  const [cpf, setCpf] = useState('');
  const [cupom, setCupom] = useState('');
  const [agendar, setAgendar] = useState(false);
  const [agendado, setAgendado] = useState('');
  const [agenda, setAgenda] = useState({ horarios: [], fuso: 'America/Fortaleza' });
  const [erroAgenda, setErroAgenda] = useState('');
  const [recarregarAgenda, setRecarregarAgenda] = useState(0);
  const [empresa, setEmpresa] = useState(null);
  const [online, setOnline] = useState(false);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [consultaCep, setConsultaCep] = useState(false);
  const [revisao, setRevisao] = useState(null);
  const trava = useRef(false);
  const erroRef = useRef(null);
  const tituloRef = useRef(null);
  const resumoRef = useRef(null);
  const versaoCep = useRef(0);
  const primeiraRenderizacao = useRef(true);
  const token = ehCliente(user) ? user.token : null;
  const headers = { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) };
  const itens = carrinho?.itens || [];

  useEffect(() => {
    let ativo = true;
    const carregar = () => apiFetch(`${API_BASE_URL}/public/restaurantes/${slug}/agendamentos`).then(respostaJson).then(data => { if (ativo) { setAgenda(data); setErroAgenda(''); } }).catch(() => { if (ativo) setErroAgenda('Não foi possível carregar os horários. Tente novamente.'); });
    carregar(); const timer = setInterval(carregar, 60000);
    return () => { ativo = false; clearInterval(timer); };
  }, [slug, recarregarAgenda]);
  useEffect(() => { const atualizar = () => setEnderecos(listarEnderecos()); window.addEventListener('storage', atualizar); window.addEventListener('geste-local', atualizar); return () => { window.removeEventListener('storage', atualizar); window.removeEventListener('geste-local', atualizar); }; }, []);
  useEffect(() => { if (params.get('mesa')) setNumeroMesa(params.get('mesa')); }, [params, setNumeroMesa]);
  useEffect(() => { if (carrinho?.cupom?.codigo) setCupom(carrinho.cupom.codigo); }, [carrinho?.cupom?.codigo]);
  useEffect(() => {
    let ativo = true;
    setEmpresa(null); setOnline(false);
    apiFetch(`${API_BASE_URL}/public/restaurantes/${slug}`).then(respostaJson).then(async data => {
      if (!ativo) return;
      setEmpresa(data);
      if (data.aceitaRetirada === false) setTipoEntrega('DELIVERY');
      if (data.aceitaDelivery === false) setTipoEntrega('RETIRADA');
      const config = await apiFetch(`${API_BASE_URL}/empresas/${data.id}/mp/public-key`).then(respostaJson);
      if (ativo) setOnline(config.pagamentoOnline === true);
    }).catch(() => { if (ativo) setAviso('Se os dados da loja ou o pagamento online não carregarem, atualize a página.'); });
    return () => { ativo = false; };
  }, [slug]);
  useEffect(() => {
    if (!token) return;
    let ativo = true;
    apiFetch(`${API_BASE_URL}/clientes/me`, { headers: { Authorization: `Bearer ${token}` } }).then(respostaJson).then(data => {
      if (ativo) setCliente(c => ({ ...c, nome: data.nomeCompleto || data.perfil?.nomeCompleto || c.nome, telefone: data.telefone || user.username || c.telefone, email: data.email || data.perfil?.email || c.email }));
    }).catch(() => { if (ativo) setCliente(c => ({ ...c, telefone: user.username || c.telefone })); });
    return () => { ativo = false; };
  }, [token, user?.username]);
  useEffect(() => { if (erro) erroRef.current?.focus(); }, [erro]);
  // Ao trocar de etapa, leva o foco (e a rolagem) para o título da nova etapa.
  useEffect(() => {
    if (primeiraRenderizacao.current) { primeiraRenderizacao.current = false; return; }
    tituloRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [etapa]);

  const payload = {
    empresaId: empresa?.id, cliente: { ...cliente, telefone: String(cliente.telefone).replace(/\D/g, '') },
    tipoEntrega, tipoPagamento, endereco: tipoEntrega === 'DELIVERY' ? enderecoPayload(endereco) : null,
    itens: itensPayload(itens), cpf: tipoPagamento === 'PIX' ? cpf.replace(/\D/g, '') : null,
    numeroMesa: tipoEntrega === 'RETIRADA' && numeroMesa ? Number(numeroMesa) : null,
    agendadoPara: agendar && agendado && !Number.isNaN(new Date(agendado).getTime()) ? new Date(agendado).toISOString() : null,
    cupomCodigo: cupom.trim(),
    pagamentoNaEntrega: tipoPagamento === 'PAY_ON_DELIVERY' ? { metodo, precisaTroco: metodo === 'CASH' && !!troco, trocoPara: metodo === 'CASH' && troco ? Number(troco.replace(',', '.')) : null } : null,
  };
  const assinatura = JSON.stringify(payload);
  const revisado = revisao?.assinatura === assinatura;
  // O aviso de erro some assim que o cliente mexe nos dados para corrigir.
  useEffect(() => { setErro(''); }, [assinatura]);
  const dados = { cliente, endereco, tipoEntrega, tipoPagamento, cpf, itens };
  // Só conta como concluída a etapa que o cliente já passou e que continua válida.
  const concluidas = ETAPAS.map((_, i) => i < alcancada && !validarEtapa(i, dados) && (i !== 1 || erroAgendamento() === null));

  function erroAgendamento() {
    if (!agendar) return null;
    if (!agendado || !agenda.horarios.some(h => h.instante === agendado)) return 'Escolha um horário disponível para agendamento.';
    const quando = new Date(agendado).getTime();
    if (quando < Date.now() + 30 * 60000 || quando > Date.now() + 7 * 86400000) return 'Agende entre 30 minutos e 7 dias de antecedência.';
    return null;
  }
  function irPara(destino) {
    setErro('');
    if (destino <= etapa) { setEtapa(destino); return; }
    for (let i = etapa; i < destino; i++) {
      const problema = validarEtapa(i, dados) || (i === 1 ? erroAgendamento() : null);
      if (problema) { setEtapa(i); setErro(problema); return; }
    }
    setEtapa(destino);
  }

  async function buscarCep() {
    const cep = endereco.cep.replace(/\D/g, '');
    if (cep.length !== 8) { setErro('Informe um CEP com 8 dígitos.'); return; }
    const versao = ++versaoCep.current;
    setConsultaCep(true); setErro('');
    try {
      const data = await apiFetch(`${API_BASE_URL}/cep/${cep}`).then(respostaJson);
      if (versao !== versaoCep.current) return;
      if (data.erro) throw new Error('CEP não encontrado. Confira o número ou preencha o endereço.');
      setEndereco(e => ({ ...e, logradouro: data.logradouro || '', bairro: data.bairro || '', cidade: data.localidade || data.cidade || '', uf: data.uf || '' }));
    } catch (e) { if (versao === versaoCep.current) setErro(e.message); }
    finally { if (versao === versaoCep.current) setConsultaCep(false); }
  }
  function alterarEndereco(key, value) {
    versaoCep.current++; setConsultaCep(false); setEndereco(e => ({ ...e, [key]: value }));
  }
  function escolherEndereco(salvo) {
    versaoCep.current++; setConsultaCep(false); setEndereco(salvo); setNovoEndereco(false); setErro('');
  }
  function guardarEndereco() {
    try {
      const ok = guardarNaAgenda(endereco);
      const lista = listarEnderecos();
      setEnderecos(lista);
      // O endereço recém-salvo fica selecionado e o formulário se fecha.
      if (ok && lista[0]) { setEndereco(lista[0]); setNovoEndereco(false); }
      setAviso(ok ? 'Endereço salvo neste navegador.' : 'Não foi possível salvar no navegador. O endereço vale para este pedido.');
    } catch (e) { setErro(e.message); }
  }

  async function revisar() {
    if (trava.current) return;
    setErro(''); setRevisao(null);
    const problema = etapaComErro(dados);
    if (problema) { setEtapa(problema.etapa); setErro(problema.erro); return; }
    const agendamento = erroAgendamento();
    if (agendamento) { setEtapa(1); setErro(agendamento); return; }
    if (!empresa) { setErro('Aguarde carregar os dados da loja.'); return; }
    trava.current = true; setOcupado(true);
    try {
      const totais = await apiFetch(`${API_BASE_URL}/restaurantes/${slug}/pedidos/previa`, { method: 'POST', headers, body: assinatura }).then(respostaJson);
      if (payload.pagamentoNaEntrega?.precisaTroco && (!Number.isFinite(payload.pagamentoNaEntrega.trocoPara) || payload.pagamentoNaEntrega.trocoPara < totais.total)) throw new Error('O valor para troco deve ser igual ou maior que o total.');
      setRevisao({ ...totais, assinatura });
      requestAnimationFrame(() => resumoRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
    } catch (e) { setErro(e.message); }
    finally { trava.current = false; setOcupado(false); }
  }
  async function confirmar() {
    if (trava.current || !revisado) return;
    trava.current = true; setOcupado(true); setErro('');
    const convite = convitePosPedido(cliente, !!token);
    let criado;
    try {
      criado = await apiFetch(`${API_BASE_URL}/restaurantes/${slug}/pedidos`, { method: 'POST', headers, body: assinatura }).then(respostaJson);
      const persistido = salvarPedidoLocal(criado, slug);
      salvarLocal('cliente', cliente);
      await limparCarrinho(slug);
      navigate(`/pedidos-local/${criado.id}`, { replace: true, state: { pedido: criado, restaurante: slug, armazenamentoIndisponivel: !persistido, convite } });
    } catch (e) {
      if (criado) { navigate(`/pedidos-local/${criado.id}`, { replace: true, state: { pedido: criado, restaurante: slug, armazenamentoIndisponivel: true, convite } }); return; }
      setErro(`${e.message} Se a conexão caiu durante a confirmação, confira com o restaurante antes de repetir.`);
    } finally { trava.current = false; setOcupado(false); }
  }

  const rotuloPagamento = tipoPagamento === 'PIX' ? 'PIX' : tipoPagamento === 'CREDIT_CARD' ? 'Cartão online' : `Ao receber · ${PAGAR_NA_ENTREGA.find(([v]) => v === metodo)?.[1] || ''}`;
  const rotuloQuando = agendar && agendado ? agenda.horarios.find(h => h.instante === agendado)?.rotulo : 'Assim que possível';
  const qtdItens = itens.reduce((n, i) => n + Number(i.quantidade || 0), 0);
  const Rodape = ({ children }) => <div className="mt-8 flex flex-col-reverse gap-3 border-t border-zinc-100 pt-5 sm:flex-row sm:items-center sm:justify-between">{children}</div>;
  const Voltar = () => <button type="button" className="button-secondary inline-flex items-center justify-center gap-2" onClick={() => irPara(etapa - 1)}><ArrowLeft aria-hidden className="h-4 w-4" />Voltar</button>;

  return <main className="checkout-page min-h-screen bg-canvas px-4 py-8 text-ink sm:px-6">
    <PageTitle title="Finalizar pedido" />
    <div className="mx-auto max-w-6xl">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div><p className="text-sm font-semibold text-brand-700">{empresa?.nomeFantasia || 'Seu pedido'}</p><h1 className="mt-1 text-3xl font-bold">Finalizar pedido</h1><p className="mt-1 text-zinc-600">{token ? 'Confira o total antes de confirmar.' : 'Peça sem criar conta. Confira o total antes de confirmar.'}</p></div>
        <Link className="button-secondary inline-flex items-center gap-2" to={`/restaurante/${slug}`}><ArrowLeft aria-hidden className="h-4 w-4" />Voltar ao cardápio</Link>
      </header>
      <Indicador etapa={etapa} concluidas={concluidas} irPara={irPara} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section className="surface-card min-w-0" aria-labelledby="titulo-etapa">
          <h2 id="titulo-etapa" ref={tituloRef} tabIndex={-1} className="flex items-center gap-2 text-xl font-bold focus:outline-none">{(() => { const Icone = ETAPAS[etapa].icone; return <Icone aria-hidden className="h-5 w-5 text-brand-600" />; })()}{ETAPAS[etapa].titulo}</h2>
          {erro && <p ref={erroRef} tabIndex={-1} role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{erro}</p>}
          {aviso && <p role="status" className="mt-4 rounded-xl bg-brand-50 p-3 text-sm text-brand-800">{aviso}</p>}

          <fieldset disabled={ocupado} className="mt-5 min-w-0">
            {etapa === 0 && <>
              <legend className="sr-only">Itens do pedido e seus dados</legend>
              <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-zinc-500">Itens</h3>
              <CarrinhoItensSection carrinho={carrinho} loading={loading} incrementarItem={id => incrementarItem(id, slug)} decrementarItem={id => decrementarItem(id, slug)} removerDoCarrinho={id => removerDoCarrinho(id, slug)} showNotification={showNotification} />
              <h3 className="mb-3 mt-8 text-sm font-semibold uppercase tracking-wide text-zinc-500">Seus dados</h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <Campo titulo="Nome" icone={User} autoComplete="name" required maxLength={120} value={cliente.nome} onChange={e => setCliente({ ...cliente, nome: e.target.value })} />
                <Campo titulo="Telefone com DDD" icone={Phone} type="tel" autoComplete="tel" required value={cliente.telefone} onChange={e => setCliente({ ...cliente, telefone: e.target.value })} />
              </div>
              <p className="mt-3 text-sm text-zinc-600">{token ? 'Dados da sua conta.' : 'Usado para identificar seu pedido. Nenhuma senha é necessária.'}</p>
              <Rodape><span /><button type="button" className="button-primary inline-flex items-center justify-center gap-2" disabled={!itens.length} onClick={() => irPara(1)}>Continuar para entrega<ArrowRight aria-hidden className="h-4 w-4" /></button></Rodape>
            </>}

            {etapa === 1 && <>
              <legend className="sr-only">Entrega e endereço</legend>
              <div role="radiogroup" aria-label="Como receber" className="grid gap-3 sm:grid-cols-2">
                <Opcao icone={Store} titulo="Retirar no local" descricao="Busque no restaurante · sem frete" ativo={tipoEntrega === 'RETIRADA'} disabled={empresa?.aceitaRetirada === false} onClick={() => setTipoEntrega('RETIRADA')} />
                <Opcao icone={Bike} titulo="Entrega" descricao="Receba no seu endereço" ativo={tipoEntrega === 'DELIVERY'} disabled={empresa?.aceitaDelivery === false} onClick={() => setTipoEntrega('DELIVERY')} />
              </div>

              {tipoEntrega === 'DELIVERY' ? <div className="mt-6 space-y-4">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">Endereço de entrega</h3>
                {!!enderecos.length && <div role="radiogroup" aria-label="Endereços salvos neste navegador" className="grid gap-3">
                  {enderecos.map(salvo => <Opcao key={salvo.id} compacta icone={MapPin} titulo={`${salvo.logradouro}, ${salvo.numero}`} descricao={`${salvo.bairro} · ${salvo.cidade}/${salvo.uf}`} ativo={!novoEndereco && mesmoEndereco(salvo, endereco)} onClick={() => escolherEndereco(salvo)} />)}
                  <Opcao compacta icone={Plus} titulo="Usar outro endereço" ativo={novoEndereco} onClick={() => { versaoCep.current++; setEndereco(vazio); setNovoEndereco(true); }} />
                </div>}
                {novoEndereco && <div className="space-y-4 rounded-2xl border border-zinc-200 p-4">
                  <div className="grid grid-cols-[1fr_auto] items-end gap-2">
                    <Campo titulo="CEP" icone={MapPin} inputMode="numeric" autoComplete="postal-code" required value={endereco.cep} maxLength={9} onChange={e => alterarEndereco('cep', e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); buscarCep(); } }} />
                    <button type="button" className="button-secondary inline-flex min-h-12 items-center gap-2" disabled={consultaCep} onClick={buscarCep}>{consultaCep ? <Loader2 aria-hidden className="h-4 w-4 animate-spin" /> : <Search aria-hidden className="h-4 w-4" />}{consultaCep ? 'Buscando…' : 'Buscar'}</button>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">{[['logradouro', 'Rua'], ['numero', 'Número'], ['bairro', 'Bairro'], ['cidade', 'Cidade'], ['uf', 'UF'], ['complemento', 'Complemento (opcional)']].map(([key, label]) => <Campo key={key} titulo={label} required={key !== 'complemento'} value={endereco[key] || ''} maxLength={key === 'uf' ? 2 : 150} onChange={e => alterarEndereco(key, e.target.value)} />)}</div>
                  <button type="button" className="inline-flex items-center gap-2 text-sm font-semibold text-brand-700 hover:underline" onClick={guardarEndereco}><BookmarkPlus aria-hidden className="h-4 w-4" />Salvar endereço neste navegador</button>
                </div>}
                <p className="text-sm text-zinc-600">A agenda fica neste aparelho. Só a cópia do endereço desta compra vai para o restaurante.</p>
              </div> : <div className="mt-6 space-y-3">
                <p className="flex items-center gap-2 text-sm text-zinc-600"><Store aria-hidden className="h-4 w-4" />{[empresa?.logradouro, empresa?.numero, empresa?.bairro].filter(Boolean).join(', ') || 'Você busca no estabelecimento.'}</p>
                <Campo titulo="Mesa (opcional, para consumo no local)" type="number" min="1" value={numeroMesa} onChange={e => setNumeroMesa(e.target.value)} />
              </div>}

              <h3 className="mb-3 mt-8 text-sm font-semibold uppercase tracking-wide text-zinc-500">Quando receber</h3>
              <div role="radiogroup" aria-label="Quando receber" className="grid gap-3 sm:grid-cols-2">
                <Opcao compacta icone={Zap} titulo="Assim que possível" ativo={!agendar} onClick={() => setAgendar(false)} />
                <Opcao compacta icone={CalendarClock} titulo="Agendar horário" descricao="De 30 min a 7 dias" ativo={agendar} disabled={!agenda.horarios.length && !erroAgenda} onClick={() => setAgendar(true)} />
              </div>
              {agendar && <label className="mt-4 block text-sm font-semibold">Horário<select className={field} value={agendado} onChange={e => setAgendado(e.target.value)}><option value="" disabled>Escolha um horário</option>{agendado && !agenda.horarios.some(h => h.instante === agendado) && <option value={agendado} disabled>Horário vencido — escolha outro</option>}{agenda.horarios.map(h => <option key={h.instante} value={h.instante}>{h.rotulo}</option>)}</select></label>}
              {!agenda.horarios.length && !erroAgenda && <p className="mt-2 text-sm text-zinc-600">Sem horários para agendar nos próximos 7 dias.</p>}
              {erroAgenda && <div role="status" className="mt-2 flex flex-wrap items-center gap-3 text-sm"><p>{erroAgenda}</p><button type="button" className="button-secondary" onClick={() => setRecarregarAgenda(n => n + 1)}>Recarregar horários</button></div>}

              <Rodape><Voltar /><button type="button" className="button-primary inline-flex items-center justify-center gap-2" onClick={() => irPara(2)}>Continuar para pagamento<ArrowRight aria-hidden className="h-4 w-4" /></button></Rodape>
            </>}

            {etapa === 2 && <>
              <legend className="sr-only">Forma de pagamento</legend>
              <div role="radiogroup" aria-label="Forma de pagamento" className="grid gap-3">
                <Opcao icone={HandCoins} titulo={tipoEntrega === 'DELIVERY' ? 'Pagar na entrega' : 'Pagar na retirada'} descricao="Dinheiro ou cartão na maquininha" ativo={tipoPagamento === 'PAY_ON_DELIVERY'} onClick={() => setTipoPagamento('PAY_ON_DELIVERY')} />
                <Opcao icone={QrCode} titulo="PIX" descricao={online ? 'QR Code na hora, aprovação rápida' : 'Indisponível nesta loja'} ativo={tipoPagamento === 'PIX'} disabled={!online} onClick={() => setTipoPagamento('PIX')} />
                <Opcao icone={CreditCard} titulo="Cartão online" descricao={online ? 'Crédito ou débito pelo Mercado Pago' : 'Indisponível nesta loja'} ativo={tipoPagamento === 'CREDIT_CARD'} disabled={!online} onClick={() => setTipoPagamento('CREDIT_CARD')} />
              </div>

              {tipoPagamento === 'PAY_ON_DELIVERY' ? <div className="mt-6 space-y-4">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">Como vai pagar</h3>
                <div role="radiogroup" aria-label="Como pagar ao receber" className="grid grid-cols-3 gap-2">
                  {PAGAR_NA_ENTREGA.map(([valor, rotulo, Icone]) => <button key={valor} type="button" role="radio" aria-checked={metodo === valor} onClick={() => setMetodo(valor)} className={`flex flex-col items-center gap-1.5 rounded-2xl border-2 p-3 text-sm font-semibold transition ${metodo === valor ? 'border-brand-600 bg-brand-50 text-brand-800' : 'border-zinc-200 bg-white text-zinc-700 hover:border-brand-300'}`}><Icone aria-hidden className="h-6 w-6" />{rotulo}</button>)}
                </div>
                {metodo === 'CASH' && <Campo titulo="Troco para (opcional)" icone={Banknote} inputMode="decimal" placeholder="Deixe vazio se não precisa" value={troco} onChange={e => setTroco(e.target.value)} />}
              </div> : <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <Campo titulo="E-mail para o recibo" required type="email" autoComplete="email" value={cliente.email} onChange={e => setCliente({ ...cliente, email: e.target.value })} />
                {tipoPagamento === 'PIX' && <Campo titulo="CPF" required inputMode="numeric" maxLength={14} value={cpf} onChange={e => setCpf(e.target.value)} />}
                {tipoPagamento === 'CREDIT_CARD' && <p className="text-sm text-zinc-600 sm:col-span-2">Após confirmar, digite o cartão no formulário do Mercado Pago. A Geste não salva os dados do cartão.</p>}
              </div>}

              <div className="mt-6"><Campo titulo="Cupom de desconto (opcional)" icone={Ticket} value={cupom} onChange={e => setCupom(e.target.value.toUpperCase())} /></div>
              <Rodape><Voltar /><button type="button" className="button-primary inline-flex items-center justify-center gap-2" disabled={ocupado || loading || !itens.length || !empresa} onClick={revisar}>{ocupado ? <Loader2 aria-hidden className="h-4 w-4 animate-spin" /> : <Check aria-hidden className="h-4 w-4" />}{revisado ? 'Recalcular valores' : 'Revisar valores'}</button></Rodape>
            </>}
          </fieldset>
        </section>

        <aside className="min-w-0" aria-label="Resumo do pedido">
          <div ref={resumoRef} className="surface-card space-y-4 lg:sticky lg:top-6">
            <h2 className="text-xl font-bold">Resumo</h2>
            <dl className="space-y-3 text-sm">
              {[[ShoppingBag, 'Itens', `${qtdItens} ${qtdItens === 1 ? 'item' : 'itens'}`, 0],
                [tipoEntrega === 'DELIVERY' ? Bike : Store, tipoEntrega === 'DELIVERY' ? 'Entrega' : 'Retirada', tipoEntrega === 'DELIVERY' ? (endereco.logradouro ? `${endereco.logradouro}, ${endereco.numero}` : 'Endereço a informar') : 'No restaurante', 1],
                [CalendarClock, 'Quando', rotuloQuando || 'Escolha o horário', 1],
                [Wallet, 'Pagamento', rotuloPagamento, 2]].map(([Icone, rotulo, valor, alvo]) => <div key={rotulo} className="flex items-start gap-3">
                <Icone aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" />
                <div className="min-w-0 flex-1"><dt className="text-zinc-500">{rotulo}</dt><dd className="truncate font-semibold">{valor}</dd></div>
                {alvo !== etapa && <button type="button" className="text-xs font-semibold text-brand-700 hover:underline" onClick={() => irPara(alvo)}>Alterar</button>}
              </div>)}
            </dl>
            <div className="border-t border-zinc-100 pt-4">
              {revisado ? <>
                <dl className="space-y-2 text-sm">{[['Produtos e adicionais', revisao.subtotal], ['Desconto', -revisao.desconto], ['Frete', revisao.frete]].map(([label, value]) => <div key={label} className="flex justify-between gap-3"><dt className="text-zinc-600">{label}</dt><dd className="font-semibold">{dinheiro(value)}</dd></div>)}</dl>
                <p className="mt-3 flex justify-between text-lg font-bold"><span>Total</span><span>{dinheiro(revisao.total)}</span></p>
                {revisao.prazo && <p className="mt-1 text-sm text-zinc-600">Prazo estimado: {revisao.prazo}</p>}
                <button type="button" onClick={confirmar} disabled={ocupado || loading} className="button-primary mt-4 inline-flex w-full items-center justify-center gap-2">{ocupado ? <Loader2 aria-hidden className="h-4 w-4 animate-spin" /> : <Check aria-hidden className="h-4 w-4" />}{ocupado ? 'Confirmando…' : 'Confirmar pedido'}</button>
              </> : <>
                <p className="flex justify-between text-sm"><span className="text-zinc-600">Itens (estimativa)</span><span className="font-semibold">{dinheiro(carrinho?.subtotal)}</span></p>
                <p className="mt-2 text-sm text-zinc-600">{etapa === 2 ? 'Clique em "Revisar valores" para ver frete, descontos e total calculados pela loja.' : 'Frete, descontos e total são calculados pela loja na última etapa.'}</p>
              </>}
            </div>
            <Link className="block text-center text-sm text-brand-700 underline" to="/pedidos-local">Pedidos deste aparelho</Link>
          </div>
        </aside>
      </div>
    </div>
  </main>;
}
