import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Link, matchPath, useLocation } from 'react-router-dom';
import { ShoppingCart, Trash2, X, ShoppingBag, ArrowRight } from 'lucide-react';
import { useCarrinho } from './CarrinhoContext';
import { useNotification } from './NotificationContext';
import './carrinho-popup.css';
const money=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
const subtotal=item=>Number(item.subtotal??Number(item.precoUnitario||0)*Number(item.quantidade||0));
const EMPTY=[];
const CartRow=memo(function CartRow({item,onRemove,busy}){
 return <li className="cart-drawer-row"><img src={item.imagemUrl||'/placeholder-food.svg'} alt="" width="52" height="52" loading="lazy" decoding="async" onError={e=>{e.currentTarget.onerror=null;e.currentTarget.src='/placeholder-food.svg';}}/><div><strong>{item.nomeProduto}{item.variacaoNome?` · ${item.variacaoNome}`:''}</strong><small>{item.quantidade}× · {money.format(Number(item.precoUnitario)||0)}</small>{item.observacao&&<small>{item.observacao}</small>}</div><div className="cart-row-action"><b>{money.format(subtotal(item))}</b><button disabled={busy} onClick={()=>onRemove(item)} aria-label={`Remover ${item.nomeProduto}`}><Trash2 size={15}/></button></div></li>;
});
CartRow.propTypes={item:PropTypes.object.isRequired,onRemove:PropTypes.func.isRequired,busy:PropTypes.bool};
function Drawer({itens,total,qtd,slug,onClose,onRemove,busy}){
 const ref=useRef(null);
 useEffect(()=>{const before=document.activeElement,dialog=ref.current,overflow=document.body.style.overflow;dialog.showModal();document.body.style.overflow='hidden';return()=>{dialog.close();document.body.style.overflow=overflow;before?.focus?.();};},[]);
 return <dialog ref={ref} className="cart-drawer" aria-label="Seu carrinho" onCancel={onClose} onClick={e=>{if(e.target===ref.current)onClose();}}><div className="cart-drawer-inner"><header><div><span>Seu pedido</span><h2>Carrinho <small>{qtd}</small></h2></div><button aria-label="Fechar carrinho" onClick={onClose}><X size={21}/></button></header><div className="cart-drawer-scroll">{itens.length?<ul>{itens.map((item,index)=><CartRow key={item.id??`${item.produtoId}-${index}`} item={item} onRemove={onRemove} busy={busy===(item.id??item.itemId??item.carrinhoItemId)}/>)}</ul>:<div className="cart-drawer-empty"><ShoppingBag size={32}/><h3>O que vai ser hoje?</h3><p>Escolha seus favoritos no cardápio para começar.</p>{slug&&<Link onClick={onClose} to={`/restaurante/${slug}`}>Explorar cardápio <ArrowRight size={16}/></Link>}</div>}</div>{qtd>0&&<footer><p><span>Subtotal dos produtos</span><strong>{money.format(total)}</strong></p><small>Entrega e descontos são conferidos na próxima etapa.</small><Link onClick={onClose} to={`/restaurante/${slug}/carrinho`}>Continuar pedido <ArrowRight size={17}/></Link><button className="cart-continue" onClick={onClose}>Escolher mais itens</button></footer>}</div></dialog>;
}
Drawer.propTypes={itens:PropTypes.array.isRequired,total:PropTypes.number.isRequired,qtd:PropTypes.number.isRequired,slug:PropTypes.string,onClose:PropTypes.func.isRequired,onRemove:PropTypes.func.isRequired,busy:PropTypes.oneOfType([PropTypes.number,PropTypes.string])};
export default function CarrinhoPopup(){
 const {carrinho,removerDoCarrinho,restauranteSlug}=useCarrinho();const {showNotification}=useNotification();const location=useLocation();
 const [aberto,setAberto]=useState(false),[busy,setBusy]=useState(null);const removing=useRef(new Set());
 const itens=Array.isArray(carrinho?.itens)?carrinho.itens:EMPTY;
 const {total,qtd}=useMemo(()=>itens.reduce((sum,item)=>({total:sum.total+subtotal(item),qtd:sum.qtd+(Number(item.quantidade)||0)}),{total:0,qtd:0}),[itens]);
 const close=useCallback(()=>setAberto(false),[]);
 const remove=useCallback(async item=>{const id=item.id??item.itemId??item.carrinhoItemId;if(id==null)return;if(removing.current.has(id))return;removing.current.add(id);setBusy(id);try{await removerDoCarrinho(id,restauranteSlug);}catch{showNotification('Não foi possível remover o item. Tente novamente.','error');}finally{removing.current.delete(id);setBusy(null);}},[removerDoCarrinho,restauranteSlug,showNotification]);
 const hidden=!restauranteSlug||location.pathname==='/checkout'||location.pathname==='/carrinho'||matchPath('/restaurante/:slug/carrinho',location.pathname)||matchPath('/restaurantes/:slug/carrinho',location.pathname);
 if(hidden)return null;
 return <><button className="cart-floating" onClick={()=>setAberto(true)} aria-label={`Abrir carrinho, ${qtd} itens`}><ShoppingCart size={21}/>{qtd>0&&<span>{qtd}</span>}</button>{qtd>0&&<Link className="cart-mobile-bar" to={`/restaurante/${restauranteSlug}/carrinho`}><span><small>{qtd} {qtd===1?'item':'itens'}</small><b>Continuar pedido</b></span><strong>{money.format(total)}</strong><ArrowRight size={18}/></Link>}{aberto&&<Drawer itens={itens} qtd={qtd} total={total} slug={restauranteSlug} onClose={close} onRemove={remove} busy={busy}/>}</>;
}
