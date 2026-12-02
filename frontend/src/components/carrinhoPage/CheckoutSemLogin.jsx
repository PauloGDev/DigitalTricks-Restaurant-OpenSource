import { guardarEndereco as guardarNaAgenda, listarEnderecos } from "../../utils/agendaLocal.js";
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { API_BASE_URL } from '../../config/apiConfig.js';
import { apiFetch } from '../../context/http.js';
import { useAuth } from '../../context/AuthContext';
import { useCarrinho } from '../../context/CarrinhoContext';
import PageTitle from '../../context/PageTitle';
import CarrinhoItensSection from './CarrinhoItensSection';
import { useNotification } from '../../context/NotificationContext';
import { enderecoPayload, itensPayload, lerLocal, salvarLocal, salvarPedidoLocal, validarCheckout, respostaJson } from '../../utils/checkoutLocal.js';

const vazio = { cep: '', logradouro: '', numero: '', complemento: '', bairro: '', cidade: '', uf: '' };
const dinheiro = n => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const field = 'mt-2 w-full min-h-12 rounded-xl border border-zinc-300 bg-white px-3 py-3 text-base text-ink';
function Campo({ titulo, ...props }) { return <label className="block text-sm font-semibold">{titulo}<input className={field} {...props} /></label>; }

export default function CheckoutSemLogin() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { user } = useAuth();
  const { carrinho, loading, incrementarItem, decrementarItem, removerDoCarrinho, limparCarrinho, numeroMesa, setNumeroMesa } = useCarrinho();
  const { showNotification } = useNotification();
  const [cliente, setCliente] = useState(() => lerLocal('cliente', { nome: '', telefone: '', email: '' }));
  const [enderecos, setEnderecos] = useState(listarEnderecos);
  const [endereco, setEndereco] = useState(() => listarEnderecos()[0] || vazio);
  const [tipoEntrega, setTipoEntrega] = useState(() => params.get('entrega') === 'DELIVERY' ? 'DELIVERY' : 'RETIRADA');
  const [tipoPagamento, setTipoPagamento] = useState('PAY_ON_DELIVERY');
  const [metodo, setMetodo] = useState('CASH');
  const [troco, setTroco] = useState('');
  const [cpf, setCpf] = useState('');
  const [cupom, setCupom] = useState('');
  const [agendado, setAgendado] = useState('');
  const [agenda, setAgenda] = useState({horarios:[], fuso:'America/Fortaleza'});
  const [erroAgenda, setErroAgenda] = useState('');
  const [recarregarAgenda, setRecarregarAgenda] = useState(0);
  useEffect(() => {
    let ativo = true;
    const carregar = () => apiFetch(`${API_BASE_URL}/public/restaurantes/${slug}/agendamentos`).then(respostaJson).then(data => {if(ativo){setAgenda(data);setErroAgenda('');}}).catch(()=>{if(ativo)setErroAgenda('Não foi possível carregar os horários. Tente novamente.');});
    carregar(); const timer = setInterval(carregar, 60000);
    return () => {ativo=false;clearInterval(timer);};
  }, [slug, recarregarAgenda]);
  const [empresa, setEmpresa] = useState(null);
  const [online, setOnline] = useState(false);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [consultaCep, setConsultaCep] = useState(false);
  const [revisao, setRevisao] = useState(null);
  const trava = useRef(false);
  const erroRef = useRef(null);
  const versaoCep = useRef(0);
  const token = user?.roles?.includes('ROLE_CLIENTE') ? user.token : null;
  const headers = { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) };
  const itens = carrinho?.itens || [];

  useEffect(() => { const atualizar=()=>setEnderecos(listarEnderecos()); window.addEventListener('storage',atualizar);window.addEventListener('geste-local',atualizar);return()=>{window.removeEventListener('storage',atualizar);window.removeEventListener('geste-local',atualizar);}; }, []);
  useEffect(() => { if (params.get('mesa')) setNumeroMesa(params.get('mesa')); }, [params, setNumeroMesa]);
  useEffect(() => { if (carrinho?.cupom?.codigo) setCupom(carrinho.cupom.codigo); }, [carrinho?.cupom?.codigo]);
  useEffect(() => {
    let ativo = true;
    setEmpresa(null); setOnline(false);
    apiFetch(`${API_BASE_URL}/public/restaurantes/${slug}`).then(respostaJson).then(async data => {
      if (!ativo) return;
      setEmpresa(data);
      if (data.aceitaRetirada === false) setTipoEntrega('DELIVERY');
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

  const payload = {
    empresaId: empresa?.id, cliente: { ...cliente, telefone: String(cliente.telefone).replace(/\D/g, '') },
    tipoEntrega, tipoPagamento, endereco: tipoEntrega === 'DELIVERY' ? enderecoPayload(endereco) : null,
    itens: itensPayload(itens), cpf: tipoPagamento === 'PIX' ? cpf.replace(/\D/g, '') : null,
    numeroMesa: tipoEntrega === 'RETIRADA' && numeroMesa ? Number(numeroMesa) : null,
    agendadoPara: agendado && !Number.isNaN(new Date(agendado).getTime()) ? new Date(agendado).toISOString() : null,
    cupomCodigo: cupom.trim(),
    pagamentoNaEntrega: tipoPagamento === 'PAY_ON_DELIVERY' ? { metodo, precisaTroco: metodo === 'CASH' && !!troco, trocoPara: metodo === 'CASH' && troco ? Number(troco.replace(',', '.')) : null } : null,
  };
  const assinatura = JSON.stringify(payload);
  const revisado = revisao?.assinatura === assinatura;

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
  function guardarEndereco() {
    try {
      const ok = guardarNaAgenda(endereco);
      setEnderecos(listarEnderecos());
      setAviso(ok ? 'Endereço salvo neste navegador.' : 'Não foi possível salvar no navegador. O endereço vale para este pedido.');
    } catch (e) { setErro(e.message); }
  }

  async function revisar(event) {
    event.preventDefault();
    if (trava.current) return;
    setErro(''); setRevisao(null);
    const problema = validarCheckout({ cliente, endereco, tipoEntrega, tipoPagamento, cpf, itens });
    if (problema) { setErro(problema); return; }
    if (!empresa) { setErro('Aguarde carregar os dados da loja.'); return; }
    if (agendado && !agenda.horarios.some(h=>h.instante===agendado)) { setErro('Escolha um horário disponível para agendamento.'); return; }
    if (agendado && (!payload.agendadoPara || new Date(agendado).getTime() < Date.now() + 30 * 60000 || new Date(agendado).getTime() > Date.now() + 7 * 86400000)) { setErro('Agende entre 30 minutos e 7 dias de antecedência.'); return; }
    trava.current = true; setOcupado(true);
    try {
      const totais = await apiFetch(`${API_BASE_URL}/restaurantes/${slug}/pedidos/previa`, { method: 'POST', headers, body: assinatura }).then(respostaJson);
      if (payload.pagamentoNaEntrega?.precisaTroco && (!Number.isFinite(payload.pagamentoNaEntrega.trocoPara) || payload.pagamentoNaEntrega.trocoPara < totais.total)) throw new Error('O valor para troco deve ser igual ou maior que o total.');
      setRevisao({ ...totais, assinatura });
    } catch (e) { setErro(e.message); }
    finally { trava.current = false; setOcupado(false); }
  }
  async function confirmar() {
    if (trava.current || !revisado) return;
    trava.current = true; setOcupado(true); setErro('');
    let criado;
    try {
      criado = await apiFetch(`${API_BASE_URL}/restaurantes/${slug}/pedidos`, { method: 'POST', headers, body: assinatura }).then(respostaJson);
      const persistido = salvarPedidoLocal(criado, slug);
      salvarLocal('cliente', cliente);
      await limparCarrinho(slug);
      navigate(`/pedidos-local/${criado.id}`, { replace: true, state: { pedido: criado, restaurante: slug, armazenamentoIndisponivel: !persistido } });
    } catch (e) {
      if (criado) { navigate(`/pedidos-local/${criado.id}`, { replace: true, state: { pedido: criado, restaurante: slug, armazenamentoIndisponivel: true } }); return; }
      setErro(`${e.message} Se a conexão caiu durante a confirmação, confira com o restaurante antes de repetir.`);
    } finally { trava.current = false; setOcupado(false); }
  }

  return <main className="checkout-page min-h-screen bg-canvas px-4 py-8 text-ink sm:px-6">
    <PageTitle title="Finalizar pedido" />
    <div className="mx-auto max-w-6xl">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4"><div><p className="text-sm text-brand-700">{empresa?.nomeFantasia || 'Seu pedido'}</p><h1 className="mt-1 text-3xl font-bold">Finalizar pedido</h1><p className="mt-2 text-zinc-600">Peça sem criar conta. Confira o total antes de confirmar.</p></div><Link className="button-secondary" to={`/restaurante/${slug}`}>Voltar ao cardápio</Link></header>
      <form onSubmit={revisar} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-6">
          <fieldset disabled={ocupado} className="surface-card min-w-0"><legend className="sr-only">Itens do pedido</legend><h2 className="mb-4 text-xl font-bold">Itens do pedido</h2><CarrinhoItensSection carrinho={carrinho} loading={loading} incrementarItem={id => incrementarItem(id, slug)} decrementarItem={id => decrementarItem(id, slug)} removerDoCarrinho={id => removerDoCarrinho(id, slug)} showNotification={showNotification} /></fieldset>
          <fieldset disabled={ocupado} className="surface-card min-w-0"><legend className="sr-only">Seus dados</legend><h2 className="mb-4 text-xl font-bold">Seus dados</h2><div className="grid gap-4 sm:grid-cols-2">
            <Campo titulo="Nome" autoComplete="name" required maxLength={120} value={cliente.nome} onChange={e => setCliente({ ...cliente, nome: e.target.value })} />
            <Campo titulo="Telefone com DDD" type="tel" autoComplete="tel" required value={cliente.telefone} onChange={e => setCliente({ ...cliente, telefone: e.target.value })} />
          </div><p className="mt-3 text-sm text-zinc-600">Usado para identificar seu pedido. Nenhuma senha é necessária.</p></fieldset>
          <fieldset disabled={ocupado} className="surface-card min-w-0"><legend className="sr-only">Entrega ou retirada</legend><h2 className="mb-4 text-xl font-bold">Como receber</h2><div className="flex flex-wrap gap-3">
            {[['RETIRADA','Retirada'],['DELIVERY','Entrega']].map(([value, label]) => <label key={value} className="flex min-h-12 items-center gap-2 rounded-xl border border-brand-200 px-4"><input type="radio" name="entrega" value={value} checked={tipoEntrega === value} disabled={value === 'RETIRADA' ? empresa?.aceitaRetirada === false : empresa?.aceitaDelivery === false} onChange={() => setTipoEntrega(value)} />{label}</label>)}
          </div>
          {tipoEntrega === 'DELIVERY' ? <div className="mt-5 space-y-4">
            {!!enderecos.length && <label className="block text-sm font-semibold">Endereços deste navegador<select className={field} value="" onChange={e => { versaoCep.current++; setConsultaCep(false); setEndereco(enderecos[Number(e.target.value)]); }}><option value="" disabled>Selecionar endereço salvo</option>{enderecos.map((e, i) => <option key={i} value={i}>{e.logradouro}, {e.numero} · {e.bairro}</option>)}</select></label>}
            <div className="grid grid-cols-[1fr_auto] items-end gap-2"><Campo titulo="CEP" inputMode="numeric" autoComplete="postal-code" required value={endereco.cep} maxLength={9} onChange={e => alterarEndereco('cep', e.target.value)} /><button type="button" className="button-secondary" disabled={consultaCep} onClick={buscarCep}>{consultaCep ? 'Buscando…' : 'Buscar CEP'}</button></div>
            <div className="grid gap-4 sm:grid-cols-2">{[['logradouro','Rua'],['numero','Número'],['bairro','Bairro'],['cidade','Cidade'],['uf','UF'],['complemento','Complemento (opcional)']].map(([key, label]) => <Campo key={key} titulo={label} required={key !== 'complemento'} value={endereco[key] || ''} maxLength={key === 'uf' ? 2 : 150} onChange={e => alterarEndereco(key, e.target.value)} />)}</div>
            <button type="button" className="button-secondary" onClick={guardarEndereco}>Salvar endereço neste navegador</button>
            <p className="text-sm text-zinc-600">A agenda fica neste aparelho. A cópia do endereço desta compra será enviada ao restaurante.</p>
          </div> : <div className="mt-5 space-y-4"><p className="text-sm text-zinc-600">Você busca no estabelecimento. Sem frete.</p><Campo titulo="Mesa (opcional, para consumo no local)" type="number" min="1" value={numeroMesa} onChange={e => setNumeroMesa(e.target.value)} /></div>}
          </fieldset>
          <fieldset disabled={ocupado} className="surface-card min-w-0 space-y-4"><legend className="sr-only">Pagamento</legend><h2 className="text-xl font-bold">Pagamento</h2>
            <label className="block text-sm font-semibold">Forma de pagamento<select className={field} value={tipoPagamento} onChange={e => setTipoPagamento(e.target.value)}><option value="PAY_ON_DELIVERY">Pagar ao receber</option>{online && <><option value="PIX">PIX</option><option value="CREDIT_CARD">Cartão online</option></>}</select></label>
            {!online && <p className="text-sm text-zinc-600">Pagamento online indisponível nesta loja no momento.</p>}
            {tipoPagamento === 'PAY_ON_DELIVERY' ? <><label className="block text-sm font-semibold">Como pagar ao receber<select className={field} value={metodo} onChange={e => setMetodo(e.target.value)}><option value="CASH">Dinheiro</option><option value="CREDIT_CARD">Cartão de crédito</option><option value="DEBIT_CARD">Cartão de débito</option></select></label>{metodo === 'CASH' && <Campo titulo="Troco para (opcional)" inputMode="decimal" placeholder="Deixe vazio se não precisa" value={troco} onChange={e => setTroco(e.target.value)} />}</> : <Campo titulo="E-mail para pagamento" required type="email" autoComplete="email" value={cliente.email} onChange={e => setCliente({ ...cliente, email: e.target.value })} />}
            {tipoPagamento === 'PIX' && <Campo titulo="CPF" required inputMode="numeric" maxLength={14} value={cpf} onChange={e => setCpf(e.target.value)} />}
            {tipoPagamento === 'CREDIT_CARD' && <p className="text-sm text-zinc-600">Após confirmar, digite o cartão no formulário do Mercado Pago. Os dados do cartão não são salvos pela Geste.</p>}
            <label className="block text-sm font-semibold">Quando receber<select className={field} value={agendado} onChange={e=>setAgendado(e.target.value)}><option value="">Assim que possível</option>{agendado && !agenda.horarios.some(h=>h.instante===agendado) && <option value={agendado} disabled>Horário vencido — escolha outro</option>}{agenda.horarios.map(h=><option key={h.instante} value={h.instante}>{h.rotulo}</option>)}</select></label>
            <p className="text-sm text-zinc-600">Agende de 30 minutos a 7 dias, durante o funcionamento da loja. Fuso: {agenda.fuso}.</p>
            {!agenda.horarios.length && !erroAgenda && <p className="text-sm text-zinc-600">Nenhum horário disponível para agendamento nos próximos 7 dias.</p>}
            {erroAgenda && <div role="status"><p>{erroAgenda}</p><button type="button" className="button-secondary" onClick={()=>setRecarregarAgenda(n=>n+1)}>Recarregar horários</button></div>}
          </fieldset>
        </div>
        <aside className="min-w-0"><div className="surface-card space-y-4 lg:sticky lg:top-6"><h2 className="text-xl font-bold">Revisão do pedido</h2><Campo titulo="Cupom (opcional)" disabled={ocupado} value={cupom} onChange={e => setCupom(e.target.value)} />
          <p className="text-sm text-zinc-600">Confira preços, adicionais, desconto e frete calculados pela loja antes de confirmar.</p>
          {erro && <p ref={erroRef} tabIndex={-1} role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{erro}</p>}
          {aviso && <p role="status" className="rounded-xl bg-brand-50 p-3 text-sm text-brand-800">{aviso}</p>}
          {revisado ? <><dl className="space-y-3">{[['Produtos e adicionais',revisao.subtotal],['Desconto',-revisao.desconto],['Frete',revisao.frete],['Total',revisao.total]].map(([label,value]) => <div key={label} className="flex justify-between gap-3"><dt>{label}</dt><dd className="font-bold">{dinheiro(value)}</dd></div>)}</dl>{revisao.prazo && <p className="text-sm text-zinc-600">Prazo: {revisao.prazo}</p>}<button type="button" onClick={confirmar} disabled={ocupado || loading} className="button-primary w-full">{ocupado ? 'Confirmando…' : 'Confirmar pedido'}</button></> : <><p className="text-sm">Itens: {dinheiro(carrinho?.subtotal)} <span className="text-zinc-500">(estimativa)</span></p><p className="text-sm text-zinc-600">{tipoEntrega === 'DELIVERY' ? 'Frete a calcular na revisão.' : 'Retirada sem frete.'}</p><button type="submit" disabled={ocupado || loading || !itens.length || !empresa} className="button-primary w-full">{ocupado ? 'Calculando…' : 'Revisar pedido'}</button></>}
          <Link className="block text-center text-sm text-brand-700 underline" to="/pedidos-local">Pedidos deste aparelho</Link>
        </div></aside>
      </form>
    </div>
  </main>;
}
