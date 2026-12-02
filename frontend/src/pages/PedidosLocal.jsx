import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import ConviteContaModal from '../components/carrinhoPage/ConviteContaModal';
import { API_BASE_URL } from '../config/apiConfig.js';
import { apiFetch } from '../context/http.js';
import { useAuth } from '../context/AuthContext';
import { acessoPedido, cabecalhosPedido, ehCliente, lerLocal, respostaJson } from '../utils/checkoutLocal.js';
import CartaoBrickModal from '../components/carrinhoPage/CartaoBrickModal';
import PageTitle from '../context/PageTitle';

const brl = n => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const status = { RECEBIDO:'Recebido', AGUARDANDO_PAGAMENTO:'Aguardando pagamento', EM_PREPARO:'Em preparo', PRONTO:'Pronto', PRONTO_PARA_RETIRADA:'Pronto para retirada', SAIU_PARA_ENTREGA:'Saiu para entrega', ENTREGUE:'Entregue', RETIRADO:'Retirado', CANCELADO:'Cancelado', PENDENTE:'Pendente', APROVADO:'Aprovado', RECUSADO:'Recusado', REEMBOLSADO:'Reembolsado', ESTORNADO:'Estornado' };

export default function PedidosLocal() {
  const { pedidoId } = useParams();
  const location = useLocation();
  const { user } = useAuth();
  const registro = acessoPedido(pedidoId);
  const codigo = registro?.codigo || location.state?.pedido?.codigoAcesso;
  const slug = registro?.restaurante || location.state?.restaurante;
  const [pedido, setPedido] = useState(location.state?.pedido || null);
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(false);
  const [pix, setPix] = useState(null);
  const [cartao, setCartao] = useState(false);
  const [aviso, setAviso] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [pagando, setPagando] = useState(false);
  const [vinculando, setVinculando] = useState(false);
  const trava = useRef(false);
  const registros = lerLocal('pedidos', []);
  const navigate = useNavigate();
  // Convite para criar conta: só logo após um pedido feito sem login (vem no state da navegação).
  const [convite, setConvite] = useState(() => ehCliente(user) ? null : location.state?.convite || null);
  function fecharConvite() {
    setConvite(null);
    // Remove o convite do histórico para não reaparecer ao recarregar ou voltar.
    navigate(location.pathname, { replace: true, state: { ...location.state, convite: null } });
  }

  useEffect(() => {
    if (!pedidoId || !codigo) return;
    let ativo = true, timer;
    setCarregando(true);
    const carregar = async () => {
      try {
        const data = await apiFetch(`${API_BASE_URL}/public/pedidos/${pedidoId}`, { headers: cabecalhosPedido(pedidoId, codigo) }).then(respostaJson);
        if (ativo) { setPedido(data); setErro(''); }
      } catch (e) { if (ativo) setErro(e.message); }
      finally { if (ativo) { setCarregando(false); timer = setTimeout(carregar, 10000); } }
    };
    carregar();
    return () => { ativo = false; clearTimeout(timer); };
  }, [pedidoId, codigo, refresh]);

  async function gerarPix() {
    if (trava.current) return;
    trava.current = true; setPagando(true); setErro('');
    try {
      const data = await apiFetch(`${API_BASE_URL}/pagamentos/${pedidoId}/pix`, { method:'POST', headers:cabecalhosPedido(pedidoId, codigo) }).then(respostaJson);
      if (!data.pixPayload && !data.pixQrCodeBase64) throw new Error('O PIX ainda não está disponível. Tente novamente neste mesmo pedido.');
      setPix(data);
    } catch (e) { setErro(e.message); }
    finally { trava.current = false; setPagando(false); }
  }
  async function vincular() {
    setVinculando(true); setErro('');
    try {
      const result = await apiFetch(`${API_BASE_URL}/clientes/pedidos/vincular`, { method:'POST', headers:{ 'Content-Type':'application/json', Authorization:`Bearer ${user.token}` }, body:JSON.stringify(registros.map(({id,codigo}) => ({id,codigo}))) }).then(respostaJson);
      setAviso(`${result.vinculados} pedido(s) vinculado(s). Somente pedidos do telefone desta conta entram no histórico.`);
    } catch (e) { setErro(e.message); }
    finally { setVinculando(false); }
  }
  const podePagar = pedido && codigo && !['APROVADO','REEMBOLSADO','ESTORNADO'].includes(pedido.statusPagamento) && pedido.status !== 'CANCELADO';
  return <main className="min-h-screen bg-canvas px-4 py-8 text-ink"><PageTitle title="Pedidos deste aparelho" /><div className="mx-auto max-w-3xl space-y-6">
    <header><Link className="text-sm text-brand-700 underline" to={slug ? `/restaurante/${slug}` : '/'}>Voltar ao cardápio</Link><h1 className="mt-4 text-3xl font-bold">{pedidoId ? `Pedido #${pedidoId}` : 'Pedidos deste aparelho'}</h1><p className="mt-3 text-zinc-600">Acompanhe sem login neste navegador. Ao limpar os dados do navegador, você perde este acesso.</p></header>
    {location.state?.armazenamentoIndisponivel && <p role="alert" className="surface-card text-amber-900">Seu navegador não salvou o acesso. Mantenha esta página aberta e anote o número do pedido para falar com a loja.</p>}
    {erro && <p role="alert" className="rounded-2xl bg-red-50 p-4 text-red-800">{erro}</p>}
    {aviso && <p role="status" className="surface-card">{aviso}</p>}
    {!pedidoId ? <>
      {registros.length ? <ul className="space-y-3">{registros.map(p => <li className="surface-card" key={p.id}><Link className="flex flex-wrap items-center justify-between gap-3 font-semibold text-brand-700" to={`/pedidos-local/${p.id}`}><span>Pedido #{p.id} · {p.restaurante}</span><span>Acompanhar</span></Link></li>)}</ul> : <p className="surface-card">Nenhum pedido salvo neste navegador.</p>}
      {ehCliente(user) ? <button className="button-secondary" disabled={vinculando || !registros.length} onClick={vincular}>{vinculando ? 'Vinculando…' : 'Vincular pedidos à minha conta'}</button> : <p className="text-sm text-zinc-600">Para levar os pedidos ao histórico da sua conta, <Link to="/login" state={{from:"/pedidos-local"}} className="text-brand-700 underline">entre com seu telefone</Link> e volte aqui para vinculá-los.</p>}
    </> : <>
      {!codigo && <p className="surface-card">O código deste pedido não está neste navegador. Use o aparelho em que fez a compra ou acesse o histórico da sua conta.</p>}
      {carregando && !pedido && <p role="status">Carregando pedido…</p>}
      {pedido && <section className="surface-card space-y-5"><div className="grid gap-4 sm:grid-cols-2"><div><p className="text-sm text-zinc-500">Pedido</p><p className="text-xl font-bold">{status[pedido.status] || pedido.status}</p></div><div><p className="text-sm text-zinc-500">Pagamento</p><p className="text-xl font-bold">{pedido.tipoPagamento === 'PAY_ON_DELIVERY' && pedido.statusPagamento !== 'APROVADO' ? 'Ao receber' : status[pedido.statusPagamento] || pedido.statusPagamento}</p></div></div>
        <ul className="divide-y divide-zinc-100">{pedido.itens?.map((item,i) => <li key={item.id || i} className="flex justify-between gap-3 py-3"><span>{item.quantidade}× {item.nomeProduto || item.nome}</span></li>)}</ul><p className="flex justify-between text-xl font-bold"><span>Total</span><span>{brl(pedido.total)}</span></p>
        <p className="text-sm text-zinc-600">{pedido.tipoEntrega === 'RETIRADA' ? 'Retirada no estabelecimento.' : `${pedido.enderecoEntrega?.logradouro || ''}, ${pedido.enderecoEntrega?.numero || ''}`}</p>
        <button type="button" className="button-secondary" disabled={carregando} onClick={() => setRefresh(r => r + 1)}>Atualizar pedido</button>
        {podePagar && pedido.tipoPagamento === 'PIX' && <div className="space-y-4"><button className="button-primary w-full" disabled={pagando} onClick={gerarPix}>{pagando ? 'Carregando PIX…' : pix ? 'Atualizar PIX deste pedido' : 'Exibir PIX deste pedido'}</button>{pix?.pixQrCodeBase64 && <img className="mx-auto h-60 w-60" alt="QR Code para pagar este pedido" src={`data:image/png;base64,${pix.pixQrCodeBase64}`} />}{pix?.pixPayload && <><label className="block text-sm">Código PIX<textarea readOnly className="mt-2 w-full rounded-xl border p-3" value={pix.pixPayload} /></label><button className="button-secondary" onClick={async () => { try { await navigator.clipboard.writeText(pix.pixPayload); setAviso('Código PIX copiado.'); } catch { setAviso('Selecione e copie o código no campo acima.'); } }}>Copiar código PIX</button></>}</div>}
        {podePagar && ['CREDIT_CARD','DEBIT_CARD'].includes(pedido.tipoPagamento) && <button className="button-primary w-full" onClick={() => setCartao(true)}>Pagar este pedido com cartão</button>}
      </section>}
      <Link className="button-secondary" to="/pedidos-local">Todos os pedidos deste aparelho</Link>
    </>}
    {convite && !cartao && <ConviteContaModal convite={convite} onClose={fecharConvite} />}
    {cartao && <CartaoBrickModal pedidoId={pedidoId} codigoAcesso={codigo} empresaId={pedido.empresaId} total={pedido.total} tipoEntrega={pedido.tipoEntrega} onClose={() => setCartao(false)} onPaymentSent={() => { setCartao(false); setRefresh(r => r + 1); }} />}
  </div></main>;
}
