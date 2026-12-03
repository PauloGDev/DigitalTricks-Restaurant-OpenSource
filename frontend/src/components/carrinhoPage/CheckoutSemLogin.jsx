import { guardarEndereco as guardarNaAgenda, listarEnderecos } from "../../utils/agendaLocal.js";
import { lerConfirmacao, obterConfirmacao, concluirConfirmacao, recuperarConfirmacao, enviarConfirmacao } from '../../utils/confirmacaoPedido.js';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft, ArrowRight, Banknote, BookmarkPlus, Bike, CalendarClock, Check, CreditCard,
  Loader2, MapPin, Phone, Armchair, Plus, QrCode, Search, ShoppingBag, Store, Ticket, Truck, User, Wallet, Zap,
} from 'lucide-react';
import { API_BASE_URL } from '../../config/apiConfig.js';
import { apiFetch } from '../../context/http.js';
import { useAuth } from '../../context/AuthContext';
import { useCarrinho } from '../../context/CarrinhoContext';
import PageTitle from '../../context/PageTitle';
import CarrinhoItensSection from './CarrinhoItensSection';
import TrocoModal from './TrocoModal';
import { lerCupomPendente, limparCupomPendente } from '../../utils/carrinhoLocal.js';
import { useNotification } from '../../context/NotificationContext';
import {
  FORMAS_PAGAMENTO, convitePosPedido, ehCliente, enderecoPayload, etapaComErro, formasDisponiveis, itensPayload, lerLocal,
  salvarLocal, salvarPedidoLocal, validarEtapa, respostaJson,
} from '../../utils/checkoutLocal.js';

const vazio = { cep: '', logradouro: '', numero: '', complemento: '', bairro: '', cidade: '', uf: '' };
const dinheiro = n => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const field = 'mt-2 w-full min-h-12 rounded-xl border border-zinc-300 bg-white px-3 py-3 text-base text-ink focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-200';
const ETAPAS = [
  { titulo: 'Pedido e dados', icone: ShoppingBag },
  { titulo: 'Entrega e endereço', icone: Truck },
  { titulo: 'Pagamento', icone: Wallet },
];
const VISUAL_FORMAS = {
  PIX: { titulo: 'PIX', descricao: 'QR Code na hora, aprovação rápida', icone: QrCode },
  CARTAO_ONLINE: { titulo: 'Cartão online', descricao: 'Crédito ou débito pelo Mercado Pago', icone: CreditCard },
  DINHEIRO: { titulo: 'Dinheiro', descricao: 'Informe se vai precisar de troco', icone: Banknote },
  CREDITO_ENTREGA: { titulo: 'Cartão de crédito', descricao: 'Na maquininha', icone: CreditCard },
  DEBITO_ENTREGA: { titulo: 'Cartão de débito', descricao: 'Na maquininha', icone: CreditCard },
};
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

function Rodape({ children }) {
  return <div className="mt-8 flex flex-col-reverse gap-3 border-t border-zinc-100 pt-5 sm:flex-row sm:items-center sm:justify-between">{children}</div>;
}
function Voltar({ onClick }) {
  return <button type="button" className="button-secondary inline-flex items-center justify-center gap-2" onClick={onClick}><ArrowLeft aria-hidden className="h-4 w-4" />Voltar</button>;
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
  // Quem chegou pelo QR Code da mesa só vê a opção "Na mesa": sem entrega, retirada nem agendamento.
  const [pelaMesa, setPelaMesa] = useState(() => Boolean(params.get('mesa') || numeroMesa));
  const [tipoEntrega, setTipoEntrega] = useState(() => !pelaMesa && params.get('entrega') === 'DELIVERY' ? 'DELIVERY' : 'RETIRADA');
  // Nenhuma forma de pagamento vem marcada: o cliente escolhe.
  const [forma, setForma] = useState('');
  const [troco, setTroco] = useState({ decidido: false, valor: '' });
  const [trocoAberto, setTrocoAberto] = useState(false);
  const [cpf, setCpf] = useState('');
  // Cupom resgatado na fidelidade já vem preenchido.
  const [cupom, setCupom] = useState(() => lerCupomPendente(slug));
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
  const [calculando, setCalculando] = useState(false);
  const [consultaCep, setConsultaCep] = useState(false);
  const [revisao, setRevisao] = useState(null);
  const trava = useRef(false);
  const erroRef = useRef(null);
  const tituloRef = useRef(null);
  const confirmarRef = useRef(null);
  const versaoCep = useRef(0);
  const versaoCalculo = useRef(0);
  const primeiraRenderizacao = useRef(true);
  const token = ehCliente(user) ? user.token : null;
  const headers = { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) };
  const itens = carrinho?.itens || [];
  const { tipoPagamento = '', metodo = null } = FORMAS_PAGAMENTO[forma] || {};
  const formas = formasDisponiveis(online, empresa || {});

  useEffect(() => {
    let ativo = true;
    trava.current = true; setOcupado(true);
    (async () => {
      const chave = lerConfirmacao(slug);
      if (!chave) return;
      const pedido = await recuperarConfirmacao(apiFetch, API_BASE_URL, slug, chave);
      if (ativo && pedido) await finalizar(pedido, chave, null);
    })().catch(() => { if (ativo) setAviso('Há uma confirmação pendente. Ao confirmar novamente, recuperaremos o pedido se ele já foi recebido.'); })
      .finally(() => { if (ativo) { trava.current = false; setOcupado(false); } });
    return () => { ativo = false; };
  }, [slug]);

  useEffect(() => {
    let ativo = true;
    const carregar = () => apiFetch(`${API_BASE_URL}/public/restaurantes/${slug}/agendamentos`).then(respostaJson).then(data => { if (ativo) { setAgenda(data); setErroAgenda(''); } }).catch(() => { if (ativo) setErroAgenda('Não foi possível carregar os horários. Tente novamente.'); });
    carregar(); const timer = setInterval(carregar, 60000);
    return () => { ativo = false; clearInterval(timer); };
  }, [slug, recarregarAgenda]);
  useEffect(() => { const atualizar = () => setEnderecos(listarEnderecos()); window.addEventListener('storage', atualizar); window.addEventListener('geste-local', atualizar); return () => { window.removeEventListener('storage', atualizar); window.removeEventListener('geste-local', atualizar); }; }, []);
  useEffect(() => { if (params.get('mesa')) { setNumeroMesa(params.get('mesa')); setPelaMesa(true); } }, [params, setNumeroMesa]);
  const pelaMesaRef = useRef(pelaMesa); pelaMesaRef.current = pelaMesa;
  useEffect(() => { if (pelaMesa) { setTipoEntrega('RETIRADA'); setAgendar(false); } }, [pelaMesa]);
  function sairDaMesa() { setNumeroMesa(''); setPelaMesa(false); }
  useEffect(() => {
    let ativo = true;
    setEmpresa(null); setOnline(false);
    apiFetch(`${API_BASE_URL}/public/restaurantes/${slug}`).then(respostaJson).then(async data => {
      if (!ativo) return;
      setEmpresa(data);
      if (!pelaMesaRef.current && data.aceitaRetirada === false) setTipoEntrega('DELIVERY');
      if (data.aceitaDelivery === false) setTipoEntrega('RETIRADA');
      const config = await apiFetch(`${API_BASE_URL}/empresas/${data.id}/mp/public-key`).then(respostaJson);
      if (ativo) setOnline(config.pagamentoOnline === true);
    }).catch(() => { if (ativo) setAviso('Se os dados da loja ou o pagamento online não carregarem, atualize a página.'); });
    return () => { ativo = false; };
  }, [slug]);
  // Se a loja deixar de aceitar a forma escolhida (ex.: pagamento online indisponível), desmarca.
  useEffect(() => { if (forma && !formas.includes(forma)) setForma(''); }, [forma, formas.join()]);
  // Agendamento é só para hoje: se o horário escolhido sumir da lista (passou ou a loja fechou), desmarca.
  useEffect(() => { if (agendado && !agenda.horarios.some(h => h.instante === agendado)) setAgendado(''); }, [agenda]);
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

  const trocoPara = metodo === 'CASH' && troco.valor ? Number(troco.valor) : null;
  const payload = {
    empresaId: empresa?.id, cliente: { ...cliente, telefone: String(cliente.telefone).replace(/\D/g, '') },
    tipoEntrega, tipoPagamento, endereco: tipoEntrega === 'DELIVERY' ? enderecoPayload(endereco) : null,
    itens: itensPayload(itens), cpf: tipoPagamento === 'PIX' ? cpf.replace(/\D/g, '') : null,
    numeroMesa: tipoEntrega === 'RETIRADA' && numeroMesa ? Number(numeroMesa) : null,
    agendadoPara: agendar && agendado && !Number.isNaN(new Date(agendado).getTime()) ? new Date(agendado).toISOString() : null,
    cupomCodigo: cupom.trim(),
    pagamentoNaEntrega: tipoPagamento === 'PAY_ON_DELIVERY' ? { metodo, precisaTroco: trocoPara != null, trocoPara } : null,
  };
  const assinatura = JSON.stringify(payload);
  const revisado = revisao?.assinatura === assinatura;
  // O aviso de erro some assim que o cliente mexe nos dados para corrigir.
  useEffect(() => { setErro(''); }, [assinatura]);
  const dados = { cliente, endereco, tipoEntrega, tipoPagamento, metodo, trocoDecidido: troco.decidido, cpf, itens };
  // Só conta como concluída a etapa que o cliente já passou e que continua válida.
  const concluidas = ETAPAS.map((_, i) => i < alcancada && !validarEtapa(i, dados) && (i !== 1 || erroAgendamento() === null));

  // Total calculado sozinho pela loja assim que a forma de pagamento estiver completa.
  // Enquanto o pop-up de troco está aberto também calcula, para mostrar o total nele.
  const prontoParaCalcular = etapa === 2 && !!empresa && itens.length > 0 && !validarEtapa(2, { ...dados, trocoDecidido: true });
  const precisaRolar = useRef(false);
  useEffect(() => {
    if (!prontoParaCalcular || revisado) return;
    const versao = ++versaoCalculo.current;
    const timer = setTimeout(async () => {
      setCalculando(true);
      try {
        const totais = await apiFetch(`${API_BASE_URL}/restaurantes/${slug}/pedidos/previa`, { method: 'POST', headers, body: assinatura }).then(respostaJson);
        if (versao !== versaoCalculo.current) return;
        setRevisao({ ...totais, assinatura });
        if (trocoPara != null && trocoPara < totais.total) { setErro(`O troco precisa ser para um valor igual ou maior que o total (${dinheiro(totais.total)}).`); setTroco({ decidido: false, valor: troco.valor }); setTrocoAberto(true); return; }
        precisaRolar.current = true;
      } catch (e) { if (versao === versaoCalculo.current) setErro(e.message); }
      finally { if (versao === versaoCalculo.current) setCalculando(false); }
    }, FORMAS_PAGAMENTO[forma]?.online ? 700 : 250);
    return () => clearTimeout(timer);
  }, [prontoParaCalcular, assinatura]);
  // Depois de calcular, desce até o botão de confirmar (não enquanto o pop-up de troco estiver aberto).
  useEffect(() => {
    if (!revisado || trocoAberto || !precisaRolar.current || validarEtapa(2, dados)) return;
    precisaRolar.current = false;
    requestAnimationFrame(() => confirmarRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
  }, [revisado, trocoAberto, troco.decidido]);

  function erroAgendamento() {
    if (!agendar) return null;
    if (!agendado || !agenda.horarios.some(h => h.instante === agendado)) return 'Escolha um horário disponível para hoje.';
    if (new Date(agendado).getTime() < Date.now() + 30 * 60000) return 'Agende com pelo menos 30 minutos de antecedência.';
    return null;
  }
  function irPara(destino) {
    setErro('');
    if (destino <= etapa) { setEtapa(destino); return; }
    for (let i = etapa; i < destino; i++) {
      const problema = validarEtapa(i, dados) || (i === 1 && pelaMesa && !(Number(numeroMesa) > 0) ? 'Informe o número da mesa.' : null) || (i === 1 ? erroAgendamento() : null);
      if (problema) { setEtapa(i); setErro(problema); return; }
    }
    setEtapa(destino);
  }
  function escolherForma(nova) {
    setForma(nova); setErro('');
    if (nova === 'DINHEIRO') { setTroco({ decidido: false, valor: '' }); setTrocoAberto(true); }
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

  async function finalizar(criado, chave, convite) {
    const persistido = salvarPedidoLocal(criado, slug);
    await limparCarrinho(slug);
    if (payload.cupomCodigo && payload.cupomCodigo === lerCupomPendente(slug)) limparCupomPendente(slug);
    if (persistido) concluirConfirmacao(slug, chave);
    navigate(`/pedidos-local/${criado.id}`, { replace: true, state: { pedido: criado, restaurante: slug, armazenamentoIndisponivel: !persistido, convite } });
  }

  async function confirmar() {
    if (trava.current || !revisado || calculando) return;
    const problema = etapaComErro(dados) || (erroAgendamento() ? { etapa: 1, erro: erroAgendamento() } : null);
    if (problema) { setEtapa(problema.etapa); setErro(problema.erro); if (problema.erro.includes('troco')) setTrocoAberto(true); return; }
    trava.current = true; setOcupado(true); setErro('');
    const convite = convitePosPedido(cliente, !!token);
    let criado;
    try {
      const chave = await obterConfirmacao(slug);
      criado = await enviarConfirmacao(apiFetch, API_BASE_URL, slug, chave, headers, assinatura);
      salvarLocal('cliente', cliente);
      await finalizar(criado, chave, convite);
    } catch (e) {
      if (criado) { navigate(`/pedidos-local/${criado.id}`, { replace: true, state: { pedido: criado, restaurante: slug, armazenamentoIndisponivel: true, convite } }); return; }
      setErro(`${e.message} Você pode tentar confirmar novamente: a mesma tentativa recupera o pedido já recebido.`);
    } finally { trava.current = false; setOcupado(false); }
  }

  const rotuloPagamento = !forma ? 'A escolher' : forma === 'DINHEIRO'
    ? `Dinheiro · ${!troco.decidido ? 'troco a informar' : trocoPara ? `troco para ${dinheiro(trocoPara)}` : 'sem troco'}`
    : `${VISUAL_FORMAS[forma].titulo}${FORMAS_PAGAMENTO[forma].online ? '' : ' na maquininha'}`;
  const rotuloQuando = agendar && agendado ? `Hoje às ${new Date(agendado).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : 'Assim que possível';
  const qtdItens = itens.reduce((n, i) => n + Number(i.quantidade || 0), 0);
  const ultimaEtapa = etapa === ETAPAS.length - 1;
  const voltar = () => irPara(etapa - 1);
  const grupoOnline = formas.filter(f => FORMAS_PAGAMENTO[f].online);
  const grupoEntrega = formas.filter(f => !FORMAS_PAGAMENTO[f].online);

  return <main className="checkout-page min-h-screen bg-canvas px-4 py-8 text-ink sm:px-6">
    <PageTitle title="Finalizar pedido" />
    <div className={`mx-auto ${ultimaEtapa ? 'max-w-6xl' : 'max-w-3xl'}`}>
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div><p className="text-sm font-semibold text-brand-700">{empresa?.nomeFantasia || 'Seu pedido'}</p><h1 className="mt-1 text-3xl font-bold">Finalizar pedido</h1><p className="mt-1 text-zinc-600">{token ? 'Confira o total antes de confirmar.' : 'Peça sem criar conta. Confira o total antes de confirmar.'}</p></div>
        <Link className="button-secondary inline-flex items-center gap-2" to={`/restaurante/${slug}`}><ArrowLeft aria-hidden className="h-4 w-4" />Voltar ao cardápio</Link>
      </header>
      <Indicador etapa={etapa} concluidas={concluidas} irPara={irPara} />

      <div className={ultimaEtapa ? 'grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]' : ''}>
        <section className="surface-card min-w-0" aria-labelledby="titulo-etapa">
          <h2 id="titulo-etapa" ref={tituloRef} tabIndex={-1} className="flex items-center gap-2 text-xl font-bold focus:outline-none">{(() => { const Icone = ETAPAS[etapa].icone; return <Icone aria-hidden className="h-5 w-5 text-brand-600" />; })()}{ETAPAS[etapa].titulo}</h2>
          {erro && <p ref={erroRef} tabIndex={-1} role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{erro}</p>}
          {aviso && <p role="status" className="mt-4 rounded-xl bg-brand-50 p-3 text-sm text-brand-800">{aviso}</p>}

          <fieldset disabled={ocupado} className="mt-5 min-w-0">
            {etapa === 0 && <>
              <legend className="sr-only">Itens do pedido e seus dados</legend>
              <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-zinc-500">Itens</h3>
              <CarrinhoItensSection carrinho={carrinho} loading={loading} incrementarItem={id => incrementarItem(id, slug)} decrementarItem={id => decrementarItem(id, slug)} removerDoCarrinho={id => removerDoCarrinho(id, slug)} showNotification={showNotification} />
              <p className="mt-4 flex justify-between text-sm"><span className="text-zinc-600">Subtotal dos itens</span><span className="font-semibold">{dinheiro(carrinho?.subtotal)}</span></p>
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
              {pelaMesa ? <div className="space-y-3">
                <div role="radiogroup" aria-label="Como receber" className="grid gap-3">
                  <Opcao icone={Armchair} titulo={numeroMesa ? `Na mesa ${numeroMesa}` : 'Na mesa'} descricao="Levamos o pedido até a sua mesa" ativo onClick={() => {}} />
                </div>
                {!numeroMesa && <Campo titulo="Número da mesa" type="number" min="1" required value={numeroMesa} onChange={e => setNumeroMesa(e.target.value)} />}
                <button type="button" className="text-sm font-semibold text-brand-700 hover:underline" onClick={sairDaMesa}>Não estou numa mesa</button>
              </div> : <><div role="radiogroup" aria-label="Como receber" className="grid gap-3 sm:grid-cols-2">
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
              </div>}</>}

              {!pelaMesa && <><h3 className="mb-3 mt-8 text-sm font-semibold uppercase tracking-wide text-zinc-500">Quando receber</h3>
              <div role="radiogroup" aria-label="Quando receber" className="grid gap-3 sm:grid-cols-2">
                <Opcao compacta icone={Zap} titulo="Assim que possível" ativo={!agendar} onClick={() => setAgendar(false)} />
                <Opcao compacta icone={CalendarClock} titulo="Agendar para hoje" descricao={agenda.horarios.length ? 'Até o fechamento da loja' : 'Sem horários hoje'} ativo={agendar} disabled={!agenda.horarios.length} onClick={() => setAgendar(true)} />
              </div>
              {agendar && <label className="mt-4 block text-sm font-semibold">Horário de hoje<select className={field} value={agendado} onChange={e => setAgendado(e.target.value)}><option value="" disabled>Escolha um horário</option>{agenda.horarios.map(h => <option key={h.instante} value={h.instante}>{new Date(h.instante).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</option>)}</select></label>}
              {agendar && <p className="mt-2 text-sm text-zinc-600">Com pelo menos 30 minutos de antecedência, até o horário em que a loja fecha hoje.</p>}
              {erroAgenda && <div role="status" className="mt-2 flex flex-wrap items-center gap-3 text-sm"><p>{erroAgenda}</p><button type="button" className="button-secondary" onClick={() => setRecarregarAgenda(n => n + 1)}>Recarregar horários</button></div>}</>}

              <Rodape><Voltar onClick={voltar} /><button type="button" className="button-primary inline-flex items-center justify-center gap-2" onClick={() => irPara(2)}>Continuar para pagamento<ArrowRight aria-hidden className="h-4 w-4" /></button></Rodape>
            </>}

            {etapa === 2 && <>
              <legend className="sr-only">Forma de pagamento</legend>
              {empresa && !formas.length && <p role="alert" className="mb-6 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Esta loja não tem formas de pagamento disponíveis no momento. Fale com o restaurante.</p>}
              {[[grupoOnline, 'Pague agora'], [grupoEntrega, tipoEntrega === 'DELIVERY' ? 'Pague na entrega' : pelaMesa ? 'Pague na mesa' : 'Pague na retirada']].filter(([grupo]) => grupo.length).map(([grupo, rotulo]) => <div key={rotulo} className="mb-6">
                <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-zinc-500">{rotulo}</h3>
                <div role="radiogroup" aria-label={rotulo} className="grid gap-3">
                  {grupo.map(f => { const v = VISUAL_FORMAS[f]; return <Opcao key={f} icone={v.icone} titulo={v.titulo}
                    descricao={f === 'DINHEIRO' && forma === 'DINHEIRO' && troco.decidido ? (trocoPara ? `Troco para ${dinheiro(trocoPara)}` : 'Sem troco') : v.descricao}
                    ativo={forma === f} onClick={() => forma === f && f === 'DINHEIRO' ? setTrocoAberto(true) : escolherForma(f)} />; })}
                </div>
              </div>)}
              {forma === 'DINHEIRO' && troco.decidido && <button type="button" className="-mt-3 mb-6 inline-flex items-center gap-2 text-sm font-semibold text-brand-700 hover:underline" onClick={() => setTrocoAberto(true)}><Banknote aria-hidden className="h-4 w-4" />Alterar troco</button>}

              {FORMAS_PAGAMENTO[forma]?.online && <div className="mb-6 grid gap-4 sm:grid-cols-2">
                <Campo titulo="E-mail para o recibo" required type="email" autoComplete="email" value={cliente.email} onChange={e => setCliente({ ...cliente, email: e.target.value })} />
                {forma === 'PIX' && <Campo titulo="CPF" required inputMode="numeric" maxLength={14} value={cpf} onChange={e => setCpf(e.target.value)} />}
                {forma === 'CARTAO_ONLINE' && <p className="text-sm text-zinc-600 sm:col-span-2">Após confirmar, digite o cartão no formulário do Mercado Pago. A Geste não salva os dados do cartão.</p>}
              </div>}

              <Campo titulo="Cupom de desconto (opcional)" icone={Ticket} value={cupom} onChange={e => setCupom(e.target.value.toUpperCase())} />
              <Rodape><Voltar onClick={voltar} /><span /></Rodape>
            </>}
          </fieldset>
        </section>

        {ultimaEtapa && <aside className="min-w-0" aria-label="Resumo do pedido">
          <div className="surface-card space-y-4 lg:sticky lg:top-6">
            <h2 className="text-xl font-bold">Resumo do pedido</h2>
            <dl className="space-y-3 text-sm">
              {[[ShoppingBag, 'Itens', `${qtdItens} ${qtdItens === 1 ? 'item' : 'itens'}`, 0],
                [pelaMesa ? Armchair : tipoEntrega === 'DELIVERY' ? Bike : Store, pelaMesa ? 'Consumo' : tipoEntrega === 'DELIVERY' ? 'Entrega' : 'Retirada', pelaMesa ? `Na mesa ${numeroMesa}` : tipoEntrega === 'DELIVERY' ? `${endereco.logradouro}, ${endereco.numero}` : 'No restaurante', 1],
                [CalendarClock, 'Quando', rotuloQuando, 1],
                [Wallet, 'Pagamento', rotuloPagamento, 2]].map(([Icone, rotulo, valor, alvo]) => <div key={rotulo} className="flex items-start gap-3">
                <Icone aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" />
                <div className="min-w-0 flex-1"><dt className="text-zinc-500">{rotulo}</dt><dd className="truncate font-semibold">{valor}</dd></div>
                {alvo !== etapa && <button type="button" className="text-xs font-semibold text-brand-700 hover:underline" onClick={() => irPara(alvo)}>Alterar</button>}
              </div>)}
            </dl>
            <div className="border-t border-zinc-100 pt-4" aria-live="polite">
              {revisado ? <>
                <dl className="space-y-2 text-sm">{[['Produtos e adicionais', revisao.subtotal], ['Desconto', -revisao.desconto], ['Frete', revisao.frete]].map(([label, value]) => <div key={label} className="flex justify-between gap-3"><dt className="text-zinc-600">{label}</dt><dd className="font-semibold">{dinheiro(value)}</dd></div>)}</dl>
                <p className="mt-3 flex justify-between text-lg font-bold"><span>Total</span><span>{dinheiro(revisao.total)}</span></p>
                {revisao.prazo && <p className="mt-1 text-sm text-zinc-600">Prazo estimado: {revisao.prazo}</p>}
              </> : calculando ? <p className="flex items-center gap-2 text-sm text-zinc-600"><Loader2 aria-hidden className="h-4 w-4 animate-spin" />Calculando o total…</p>
                : <p className="text-sm text-zinc-600">{forma ? 'Complete os dados do pagamento para ver o total.' : 'Escolha a forma de pagamento para ver o total com frete e descontos.'}</p>}
              <button ref={confirmarRef} type="button" onClick={confirmar} disabled={!revisado || calculando || ocupado || loading || (forma === 'DINHEIRO' && !troco.decidido)} className="button-primary mt-4 inline-flex w-full items-center justify-center gap-2">{ocupado ? <Loader2 aria-hidden className="h-4 w-4 animate-spin" /> : <Check aria-hidden className="h-4 w-4" />}{ocupado ? 'Confirmando…' : 'Confirmar pedido'}</button>
            </div>
            <Link className="block text-center text-sm text-brand-700 underline" to="/pedidos-local">Pedidos deste aparelho</Link>
          </div>
        </aside>}
      </div>
    </div>
    {trocoAberto && <TrocoModal total={revisado || revisao ? revisao?.total : NaN} calculando={calculando} valorInicial={troco.valor}
      onConfirmar={valor => { setTroco({ decidido: true, valor }); setTrocoAberto(false); setErro(''); }}
      onCancelar={() => { setTrocoAberto(false); if (!troco.decidido) { setForma(''); setTroco({ decidido: false, valor: '' }); } }} />}
  </main>;
}
