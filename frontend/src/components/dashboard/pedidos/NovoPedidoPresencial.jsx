import { useEffect, useMemo, useRef, useState } from 'react';
import PedidoDialog from './PedidoDialog';
import { pedidosApi } from './pedidosApi';
import { money } from './pedidoWorkflow';

export default function NovoPedidoPresencial({ onClose, onCreated }) {
  const [catalog, setCatalog] = useState(null), [search,setSearch] = useState(''), [page,setPage] = useState(0);
  const [product,setProduct] = useState(null), [variation,setVariation] = useState(''), [qty,setQty] = useState(1), [extras,setExtras] = useState({}), [note,setNote] = useState('');
  const [items,setItems] = useState([]), [name,setName] = useState(''), [phone,setPhone] = useState(''), [table,setTable] = useState('');
  const [generalNote,setGeneralNote] = useState('');
  const [method,setMethod] = useState('CASH'), [paid,setPaid] = useState(false), [direct,setDirect] = useState(false);
  const [busy,setBusy] = useState(false), [loading,setLoading] = useState(false), [error,setError] = useState(''), [frozen,setFrozen] = useState(false);
  const pending = useRef(null), submitting = useRef(false), key = useRef(crypto.randomUUID());
  const input = 'mt-1 w-full rounded-lg border border-zinc-300 bg-white p-2.5';
  const button = 'min-h-11 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm font-semibold text-zinc-900 disabled:bg-zinc-100 disabled:text-zinc-500';
  useEffect(() => {
    let live=true; setLoading(true);
    const timer=setTimeout(async()=>{try {const result=await pedidosApi(`/catalogo-presencial?busca=${encodeURIComponent(search)}&page=${page}`);if(live){setCatalog(result);setError('');}}catch(e){if(live)setError(e.message);}finally{if(live)setLoading(false);}},250);
    return()=>{live=false;clearTimeout(timer);};
  },[search,page]);
  const allReady = items.length>0 && items.every(i=>!i.needsPrep);
  const total = useMemo(()=>items.reduce((sum,i)=>sum+i.cents*i.quantidade,0)/100,[items]);
  function select(p) {setProduct(p);setVariation('');setQty(1);setExtras({});setNote('');setError('');}
  function add() {
    if(!product || !product.ativo) return;
    if(product.variacoes.length&&!variation) {setError('Selecione uma variação.');return;}
    if(!Number.isInteger(Number(qty))||Number(qty)<1||Number(qty)>100) {setError('Quantidade deve estar entre 1 e 100.');return;}
    const groups=[];let extraCents=0;
    for(const g of product.grupos) {
      const selected=g.itens.filter(i=>Number(extras[i.id]||0)>0).map(i=>({itemId:i.id,quantidade:Number(extras[i.id])}));
      const count=selected.reduce((s,i)=>s+i.quantidade,0);
      if(count<g.min || (g.max>0&&count>g.max)) {setError(`Confira ${g.nome}: mínimo ${g.min}, máximo ${g.max || 'sem limite'}.`);return;}
      selected.forEach(i=>{extraCents+=Math.round(Number(g.itens.find(x=>x.id===i.itemId).preco||0)*100)*i.quantidade;});
      if(selected.length)groups.push({grupoId:g.id,tipoGrupo:g.tipoGrupo,itens:selected});
    }
    const v=product.variacoes.find(v=>String(v.id)===variation);
    setItems(prev=>[...prev,{produtoId:product.id,variacaoId:v?.id || null,quantidade:Number(qty),opcionais:groups,observacao:note,
      display:product.nome+(v?` · ${v.nome}`:''),needsPrep:product.necessitaPreparo,cents:Math.round(Number(v?.preco??product.preco)*100)+extraCents}]);
    setProduct(null);setDirect(false);setError('');
  }
  async function configurePreparation() {
    setBusy(true);setError('');
    try {await pedidosApi(`/catalogo-presencial/${product.id}/preparo`,{method:'PATCH',body:JSON.stringify({necessitaPreparo:!product.necessitaPreparo})});
      const updated={...product,necessitaPreparo:!product.necessitaPreparo};setProduct(updated);setCatalog(c=>({...c,content:c.content.map(p=>p.id===updated.id?updated:p)}));
      // O servidor revalida os itens ao lançar; removemos escolhas anteriores deste produto para evitar uma prévia desatualizada.
      setItems(prev=>prev.filter(i=>i.produtoId!==updated.id));setDirect(false);
    }catch(e){setError(e.message);}finally{setBusy(false);}
  }
  async function submit() {
    if(submitting.current) return;
    if(!items.length) {setError('Adicione pelo menos um produto.');return;}
    if(!pending.current) pending.current={chave:key.current,nomeCompleto:name.trim()||null,telefone:phone.trim()||null,numeroMesa:table?Number(table):null,observacao:generalNote.trim()||null,
      itens:items.map(({produtoId,variacaoId,quantidade,opcionais,observacao})=>({produtoId,variacaoId,quantidade,opcionais,observacao})),metodo:method,pagamentoRecebido:paid,finalizarDireto:direct};
    submitting.current=true;setBusy(true);setFrozen(true);setError('');
    try {await pedidosApi('/presencial',{method:'POST',body:JSON.stringify(pending.current)});onCreated();}
    catch(e){setError(`${e.message}${!e.status || e.status>=500 ? ' Use Tentar novamente para consultar ou concluir este mesmo lançamento.' : ''}`);
      if(e.status && e.status<500 && e.status!==409){pending.current=null;setFrozen(false);}}
    finally{submitting.current=false;setBusy(false);}
  }
  return <PedidoDialog title="Novo pedido presencial" onClose={onClose} busy={busy}>
    <p className="mb-4 text-sm text-zinc-600">Use produtos do catálogo. Itens com preparo seguem para a cozinha; produtos sem preparo podem ser vendidos diretamente no caixa.</p>
    {error&&<p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-red-800">{error}</p>}
    <fieldset disabled={busy||frozen} className="space-y-4 disabled:opacity-60">
      <div className="grid gap-3 sm:grid-cols-3"><label className="text-sm">Nome (opcional)<input className={input} maxLength={120} value={name} onChange={e=>setName(e.target.value)}/></label><label className="text-sm">Telefone (opcional)<input className={input} maxLength={25} value={phone} onChange={e=>setPhone(e.target.value)}/></label><label className="text-sm">Mesa (opcional)<input type="number" min="1" max="9999" className={input} value={table} onChange={e=>setTable(e.target.value)}/></label></div>
      <label className="block text-sm font-semibold">Observação geral para a cozinha (opcional)<textarea className={input} maxLength={500} value={generalNote} onChange={e=>setGeneralNote(e.target.value)} /></label>
      <label className="block text-sm font-semibold">Buscar produto<input className={input} type="search" value={search} onChange={e=>{setSearch(e.target.value);setPage(0);}}/></label>
      {loading?<p role="status">Buscando catálogo…</p>:<><div className="max-h-48 overflow-y-auto rounded-xl border">{catalog?.content?.map(p=><button key={p.id} disabled={!p.ativo} onClick={()=>select(p)} className="flex min-h-12 w-full items-center justify-between gap-3 border-b p-3 text-left text-sm hover:bg-zinc-50"><span>{p.nome}{!p.ativo?' · Indisponível':''}</span><span>{p.variacoes.length?'A partir de ':''}{money(p.preco)}</span></button>)}{!catalog?.content?.length&&<p className="p-4 text-sm">Nenhum produto encontrado.</p>}</div><div className="flex justify-between"><button className={button} disabled={!page} onClick={()=>setPage(p=>p-1)}>Anterior</button><button className={button} disabled={catalog?.last!==false} onClick={()=>setPage(p=>p+1)}>Próxima</button></div></>}
      {product&&<div className="space-y-3 rounded-xl border border-red-200 p-4"><h3 className="font-bold">{product.nome}</h3>
        <p className="text-sm">{product.necessitaPreparo?'Necessita preparo':'Pronto para consumo'}</p><button type="button" className={button} onClick={configurePreparation}>{product.necessitaPreparo?'Configurar produto como sem preparo':'Configurar produto como exige preparo'}</button><p className="text-xs text-zinc-600">Esta configuração vale para novas vendas deste produto. Pedidos já registrados mantêm a informação original.</p>
        {!!product.variacoes.length&&<label className="block text-sm">Variação<select className={input} value={variation} onChange={e=>setVariation(e.target.value)}><option value="">Selecione</option>{product.variacoes.map(v=><option key={v.id} value={v.id}>{v.nome} · {money(v.preco)}</option>)}</select></label>}
        {product.grupos.map(g=><fieldset key={g.id} className="rounded-lg border p-3"><legend className="px-1 text-sm font-semibold">{g.remocao ? `Remover ingredientes · ${g.nome}` : g.nome} · mínimo {g.min} / máximo {g.max||'livre'}</legend>{g.itens.map(i=><label key={i.id} className="flex items-center justify-between gap-3 py-1 text-sm"><span>{i.nome} {Number(i.preco)>0?`+ ${money(i.preco)}`:''}</span><input aria-label={`Quantidade de ${i.nome}`} type="number" min="0" max={g.max||100} className="w-20 rounded border p-2" value={extras[i.id]||0} onChange={e=>setExtras({...extras,[i.id]:e.target.value})}/></label>)}</fieldset>)}
        <label className="block text-sm">Quantidade<input type="number" min="1" max="100" className={input} value={qty} onChange={e=>setQty(e.target.value)}/></label>
        {product.permiteObservacao&&<label className="block text-sm">Observação do item<textarea className={input} maxLength={product.maxObservacaoChars} value={note} onChange={e=>setNote(e.target.value)}/></label>}
        <button className={`${button} bg-zinc-900 text-white`} onClick={add}>Adicionar ao pedido</button>
      </div>}
      <ul className="space-y-2">{items.map((i,index)=><li key={index} className="flex items-center justify-between gap-2 rounded-lg bg-zinc-50 p-3 text-sm"><span>{i.quantidade}× {i.display} · {money(i.cents*i.quantidade/100)}<small className="block">{i.needsPrep?'Com preparo':'Sem preparo'}</small></span><button className={button} onClick={()=>{setItems(prev=>prev.filter((_,n)=>n!==index));setDirect(false);}}>Remover</button></li>)}</ul>
      <p className="text-lg font-bold">Total previsto: {money(total)}</p><p className="text-xs text-zinc-600">Preços, disponibilidade e regras serão conferidos pelo servidor ao confirmar.</p>
      <label className="block text-sm">Pagamento no local<select className={input} value={method} onChange={e=>setMethod(e.target.value)}><option value="CASH">Dinheiro</option><option value="DEBIT_CARD">Débito na maquininha</option><option value="CREDIT_CARD">Crédito na maquininha</option></select></label>
      <label className="flex items-center gap-3 text-sm"><input type="checkbox" checked={paid} onChange={e=>{setPaid(e.target.checked);if(!e.target.checked)setDirect(false);}}/>Confirmo que o pagamento já foi recebido</label>
      <label className="flex items-center gap-3 text-sm"><input type="checkbox" disabled={!allReady||!paid} checked={direct} onChange={e=>setDirect(e.target.checked)}/>Finalizar venda diretamente no caixa</label><p className="text-xs text-zinc-600">Venda direta exige todos os produtos sem preparo e pagamento recebido. Sem venda direta, o pedido entra em preparo ou pronto conforme os itens.</p>
    </fieldset>
    {frozen&&!busy&&<p className="mt-4 text-sm">As escolhas foram preservadas para evitar um lançamento duplicado.</p>}
    <div className="mt-5 flex justify-end gap-3"><button className={button} disabled={busy} onClick={onClose}>Fechar</button><button disabled={busy||!items.length} className="min-h-11 rounded-lg bg-brand-600 px-5 py-2 font-bold text-white disabled:opacity-50" onClick={submit}>{busy?'Registrando…':frozen?'Tentar novamente':direct?'Confirmar venda recebida':'Confirmar pedido presencial'}</button></div>
  </PedidoDialog>;
}
