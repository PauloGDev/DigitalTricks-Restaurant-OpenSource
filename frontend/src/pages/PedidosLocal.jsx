import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, RefreshCw, MapPin, ShoppingBag, ReceiptText, ShieldCheck, Utensils, Clock3 } from 'lucide-react';
import ConviteContaModal from '../components/carrinhoPage/ConviteContaModal';
import { API_BASE_URL } from '../config/apiConfig.js';
import { apiFetch } from '../context/http.js';
import { useAuth } from '../context/AuthContext';
import { acessoPedido, cabecalhosPedido, ehCliente, lerLocal, respostaJson } from '../utils/checkoutLocal.js';
import { destinoCardapio, pagamentoPedido } from '../utils/acompanhamentoPedido';
import CartaoBrickModal from '../components/carrinhoPage/CartaoBrickModal';
import ProgressoPedido from '../components/pedidos/ProgressoPedido';
import PageTitle from '../context/PageTitle';
import './acompanhamento-pedido.css';
const brl = n => Number(n || 0).toLocaleString('pt-BR', { style:'currency',currency:'BRL' });

export default function PedidosLocal() {
 const {pedidoId}=useParams(),location=useLocation(),navigate=useNavigate();const {user}=useAuth();
 const registro=acessoPedido(pedidoId),codigo=registro?.codigo||location.state?.pedido?.codigoAcesso;
 const [pedido,setPedido]=useState(location.state?.pedido||null),[erro,setErro]=useState(''),[carregando,setCarregando]=useState(false);
 const [pix,setPix]=useState(null),[cartao,setCartao]=useState(false),[aviso,setAviso]=useState(''),[refresh,setRefresh]=useState(0),[pagando,setPagando]=useState(false),[atualizado,setAtualizado]=useState(null);
 const trava=useRef(false);const registros=lerLocal('pedidos',[]),token=ehCliente(user)?user.token:null;
 const [convite,setConvite]=useState(()=>ehCliente(user)?null:location.state?.convite||null);
 const cardapio=destinoCardapio(pedido,registro,location.state);
 function fecharConvite(){setConvite(null);navigate(location.pathname,{replace:true,state:{...location.state,convite:null}});}
 useEffect(()=>{
  if(!pedidoId||(!codigo&&!token))return;
  let ativo=true,timer;const controller=new AbortController();setCarregando(true);
  const carregar=async()=>{
   if(document.hidden){timer=setTimeout(carregar,10000);return;}
   try{const path=codigo?`/public/pedidos/${pedidoId}`:`/clientes/pedidos/${pedidoId}`;
    const data=await apiFetch(`${API_BASE_URL}${path}`,{headers:cabecalhosPedido(pedidoId,codigo,token),signal:controller.signal}).then(respostaJson);
    if(ativo){setPedido(data);setErro('');setAtualizado(new Date());}
   }catch(e){if(ativo&&e.name!=='AbortError')setErro(e.message);}
   finally{if(ativo){setCarregando(false);timer=setTimeout(carregar,10000);}}
  };carregar();return()=>{ativo=false;controller.abort();clearTimeout(timer);};
 },[pedidoId,codigo,token,refresh]);
 async function gerarPix(){
  if(trava.current)return;trava.current=true;setPagando(true);setErro('');
  try{const data=await apiFetch(`${API_BASE_URL}/pagamentos/${pedidoId}/pix`,{method:'POST',headers:cabecalhosPedido(pedidoId,codigo,token)}).then(respostaJson);if(!data.pixPayload&&!data.pixQrCodeBase64)throw Error('O PIX ainda não está disponível. Tente novamente neste mesmo pedido.');setPix(data);}
  catch(e){setErro(e.message);}finally{trava.current=false;setPagando(false);}
 }
 const podePagar=pedido&&(codigo||token)&&!['APROVADO','REEMBOLSADO','ESTORNADO'].includes(pedido.statusPagamento)&&pedido.status!=='CANCELADO';
 const local=pedido?.tipoEntrega==='MESA',retirada=pedido?.tipoEntrega==='RETIRADA';
 const DeliveryIcon=local?Utensils:retirada?ShoppingBag:MapPin;
 return <main className="order-page"><PageTitle title={pedidoId?`Pedido #${pedidoId}`:'Meus pedidos'}/><div className="order-shell">
  <header className="order-topbar"><Link to={cardapio||'/pedidos-local'} className="order-back"><ArrowLeft size={17}/>{cardapio?'Voltar ao cardápio':'Meus pedidos'}</Link><span className="order-powered">feito com <b>geste<span>.</span></b></span></header>
  <div className="order-store"><div>{pedido?.empresaLogoUrl?<img src={pedido.empresaLogoUrl} alt="" width="42" height="42" onError={e=>{e.currentTarget.style.display='none';}}/>:<span className="order-store-icon"><Utensils size={19}/></span>}<div><strong>{pedido?.empresaNome||'Seu restaurante'}</strong><p>{pedidoId?`Pedido #${pedidoId}`:'Pedidos salvos neste aparelho'}</p></div></div>{pedido?.data&&<time dateTime={pedido.data}>{new Date(pedido.data).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'})}</time>}</div>
  {location.state?.armazenamentoIndisponivel&&<p role="alert" className="order-notice">Seu navegador não salvou o acesso. Mantenha esta página aberta e anote o número do pedido para falar com a loja.</p>}
  {erro&&<p role="alert" className="order-notice order-error">{erro} {pedido&&'A situação exibida é a da última consulta bem-sucedida.'}</p>}
  {aviso&&<p role="status" className="order-notice">{aviso}</p>}
  {!pedidoId?<section className="order-card order-history"><span className="order-eyebrow">Seu histórico</span><h1>O próximo bom momento começa aqui.</h1><p>Acesse um pedido para acompanhar as etapas e voltar ao cardápio da loja.</p>{registros.length?<ul>{registros.map(p=><li key={p.id}><Link to={`/pedidos-local/${p.id}`}><ReceiptText size={22}/><span><b>Pedido #{p.id}</b><small>{p.restaurante||'Ver restaurante no pedido'}</small></span><ArrowUpRight size={19}/></Link></li>)}</ul>:<p className="order-empty">Nenhum pedido salvo neste navegador.</p>}{token?<p className="order-note"><ShieldCheck size={16}/>Os pedidos elegíveis deste aparelho são vinculados automaticamente à sua conta.</p>:<p className="order-note">Para guardar seus pedidos na conta, <Link to="/login" state={{from:'/pedidos-local'}}>entre com seu telefone</Link>. Os pedidos elegíveis serão vinculados automaticamente.</p>}</section>:<>
   {!codigo&&!token&&<div className="order-card"><h1>Vamos encontrar seu pedido</h1><p>Use o aparelho em que fez a compra ou entre na conta vinculada ao pedido.</p><Link className="order-button order-primary" to="/login" state={{from:location.pathname}}>Entrar na minha conta</Link></div>}
   {carregando&&!pedido&&<div role="status" className="order-card order-empty">Carregando seu pedido…</div>}
   {pedido&&<><ProgressoPedido pedido={pedido}/><div className="order-live"><span><i aria-hidden="true"/>{atualizado?`Atualizado às ${atualizado.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}`:'Conferindo a situação no restaurante'} · atualização automática</span><button onClick={()=>setRefresh(n=>n+1)} disabled={carregando} aria-label="Atualizar pedido"><RefreshCw size={14}/>Atualizar</button></div>
    <div className="order-details-layout"><section className="order-card order-items"><header><h2>Seu pedido</h2><ReceiptText size={19}/></header><ul>{pedido.itens?.map((item,i)=><li key={item.id||i}><span className="order-quantity">{item.quantidade}×</span><div><strong>{item.nomeProduto||item.nome}</strong>{item.variacaoNome&&<small>{item.variacaoNome}</small>}{item.opcionais?.map((g,j)=><small key={g.grupoId||j}>{g.grupoNome}: {g.itens?.map(o=>`${o.quantidade>1?`${o.quantidade}× `:''}${o.nome}`).join(', ')}</small>)}{item.observacao&&<p className="order-observation">{item.observacao}</p>}</div><b>{item.totalItem!=null?brl(item.totalItem):''}</b></li>)}</ul>{pedido.observacao&&<p className="order-observation">Observação do pedido: {pedido.observacao}</p>}<div className="order-totals">{pedido.subTotal!=null&&<p><span>Produtos</span><b>{brl(pedido.subTotal)}</b></p>}{Number(pedido.subTotal)+Number(pedido.valorFrete||0)>Number(pedido.total)&&<p><span>Descontos</span><b>− {brl(Number(pedido.subTotal)+Number(pedido.valorFrete||0)-Number(pedido.total))}</b></p>}{!local&&!retirada&&<p><span>Entrega</span><b>{Number(pedido.valorFrete)===0?'Grátis':brl(pedido.valorFrete)}</b></p>}<p className="order-grand-total"><span>Total</span><b>{brl(pedido.total)}</b></p></div></section>
    <aside className="order-aside"><section className="order-card"><header><h2>{local?'Na mesa':retirada?'Retirada':'Endereço de entrega'}</h2><DeliveryIcon size={19}/></header>{local?<p>Mesa {pedido.numeroMesa||'informada ao restaurante'}</p>:retirada?<p>Retire seu pedido em <b>{pedido.empresaNome||'seu restaurante'}</b>. Aguarde a indicação de pronto para retirar.</p>:<address>{[pedido.enderecoEntrega?.logradouro,pedido.enderecoEntrega?.numero].filter(Boolean).join(', ')}<br/>{pedido.enderecoEntrega?.complemento}<br/>{[pedido.enderecoEntrega?.bairro,pedido.enderecoEntrega?.cidade].filter(Boolean).join(' · ')}</address>}{pedido.agendadoPara&&<p className="order-note"><Clock3 size={16}/>Agendado para {new Date(pedido.agendadoPara).toLocaleString('pt-BR')}</p>}{pedido.prazoFrete&&!local&&!retirada&&<p className="order-note">Estimativa informada: {pedido.prazoFrete}. Não é uma contagem regressiva.</p>}</section>
     <section className="order-card"><header><h2>Pagamento</h2><ShieldCheck size={19}/></header><p className="order-payment-label">{pagamentoPedido(pedido)}</p>{pedido.pagamentoNaEntrega?.precisaTroco&&<p className="order-note">Troco para {brl(pedido.pagamentoNaEntrega.trocoPara)}</p>}
     {podePagar&&pedido.tipoPagamento==='PIX'&&<div className="order-payment"><button className="order-button order-primary" disabled={pagando} onClick={gerarPix}>{pagando?'Carregando PIX…':pix?'Atualizar PIX':'Pagar com PIX'}</button>{pix?.pixQrCodeBase64&&<img className="order-pix" alt="QR Code para pagar este pedido" src={`data:image/png;base64,${pix.pixQrCodeBase64}`}/>} {pix?.pixPayload&&<><label>Código PIX<textarea readOnly value={pix.pixPayload}/></label><button className="order-button" onClick={async()=>{try{await navigator.clipboard.writeText(pix.pixPayload);setAviso('Código PIX copiado.');}catch{setAviso('Selecione e copie o código no campo acima.');}}}>Copiar código PIX</button></>}</div>}
     {podePagar&&['CREDIT_CARD','DEBIT_CARD'].includes(pedido.tipoPagamento)&&<button className="order-button order-primary" onClick={()=>setCartao(true)}>Pagar com cartão</button>}</section>
    </aside></div></>}
   <div className="order-footer-actions"><Link to="/pedidos-local">Todos os pedidos deste aparelho</Link>{cardapio&&<Link to={cardapio}>Ver cardápio <ArrowUpRight size={15}/></Link>}</div>
  </>}
  <footer className="order-footer"><ShieldCheck size={14}/>{token?'Acompanhamento da sua compra.':'Guarde este acesso. Limpar os dados do navegador pode remover os pedidos deste aparelho.'}</footer>
  {convite&&!cartao&&<ConviteContaModal convite={convite} onClose={fecharConvite}/>}
  {cartao&&<CartaoBrickModal pedidoId={pedidoId} codigoAcesso={codigo} empresaId={pedido.empresaId} total={pedido.total} tipoEntrega={pedido.tipoEntrega} onClose={()=>setCartao(false)} onPaymentSent={()=>{setCartao(false);setRefresh(n=>n+1);}}/>}
 </div></main>;
}
