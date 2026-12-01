import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import GestaoPedidosBoard from './pedidos/GestaoPedidosBoard';
import PedidoDialog from './pedidos/PedidoDialog';
import NovoPedidoPresencial from './pedidos/NovoPedidoPresencial';
import { pedidosApi } from './pedidos/pedidosApi';
import { STATUS_LABELS, PAYMENT_LABELS, historyTitle, deliveryLabel, money, dateTime } from './pedidos/pedidoWorkflow';

export default function GerenciarPedidos({ refreshKey = 0, isDark = false }) {
  const [pedidos, setPedidos] = useState([]), [history, setHistory] = useState(null);
  const [mode, setMode] = useState('operacao'), [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true), [error, setError] = useState('');
  const [financial, setFinancial] = useState(false), [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState(null), [modalError, setModalError] = useState('');
  const [reason, setReason] = useState(''), [couriers, setCouriers] = useState([]), [courier, setCourier] = useState('');
  const [detail, setDetail] = useState(null), [detailLoading, setDetailLoading] = useState(false);
  const [newOrder, setNewOrder] = useState(false);
  const sequence = useRef(0), detailSequence = useRef(0), busyRef = useRef(false);
  const load = useCallback(async (silent = false) => {
    const request = ++sequence.current;
    if (!silent) setLoading(true);
    try {
      const data = await pedidosApi(mode === 'operacao' ? '/gestao' : `/historico?page=${page}&size=30`);
      if (request !== sequence.current) return;
      if (mode === 'operacao') { setPedidos(data.pedidos); setFinancial(data.podeVerFinanceiro); }
      else setHistory(data);
      setError('');
    } catch (e) { if (request === sequence.current) setError(e.message); }
    finally { if (request === sequence.current) setLoading(false); }
  }, [mode, page]);
  useEffect(() => { load(); return () => { sequence.current++; }; }, [load]);
  useEffect(() => { load(true); }, [refreshKey, load]);
  useEffect(() => { const timer = setInterval(() => load(true),30000); return () => clearInterval(timer); }, [load]);
  const loadDetail = useCallback(async id => {
    const request=++detailSequence.current; setDetailLoading(true); setModalError('');
    try { const data=await pedidosApi(`/${id}/detalhes`); if(request===detailSequence.current) setDetail(data); }
    catch(e) { if(request===detailSequence.current) setModalError(e.message); }
    finally { if(request===detailSequence.current) setDetailLoading(false); }
  },[]);
  useEffect(() => { if(dialog?.kind==='details') loadDetail(dialog.order.id); },[dialog,refreshKey,loadDetail]);
  function open(order,kind,status) { setModalError('');setReason('');setDetail(null);setDialog({order,kind,status}); }
  function close() { if(busyRef.current) return; detailSequence.current++;setDialog(null);setModalError(''); }
  async function assign(order) {
    open(order,'assign');setCourier(order.entregadorUsuarioId ? String(order.entregadorUsuarioId) : '');setCouriers([]);setDetailLoading(true);
    try { setCouriers(await pedidosApi('/entregadores')); } catch(e) { setModalError(e.message); }
    finally { setDetailLoading(false); }
  }
  async function mutate(task, message, keepDetails = false) {
    if(busyRef.current) return; busyRef.current=true;setBusy(true);setModalError('');
    try {
      await task(); toast.success(message);await load(true);
      if(keepDetails && dialog) await loadDetail(dialog.order.id); else setDialog(null);
    } catch(e) { setModalError(e.message);await load(true); }
    finally { busyRef.current=false;setBusy(false); }
  }
  const confirm = () => {
    if(dialog.kind==='assign') return mutate(() => pedidosApi(`/${dialog.order.id}/entregador`,{method:'PUT',body:JSON.stringify({entregadorId:courier?Number(courier):null})}),'Entregador atualizado');
    if(dialog.kind==='receive') return mutate(() => pedidosApi(`/${dialog.order.id}/recebimento`,{method:'POST'}),'Recebimento registrado');
    return mutate(() => pedidosApi(`/${dialog.order.id}/status`,{method:'PATCH',body:JSON.stringify({novoStatus:dialog.status,statusEsperado:dialog.order.status,motivo:reason.trim() || null})}),'Pedido atualizado');
  };
  const button = 'min-h-11 rounded-xl border border-zinc-400 px-4 py-2 text-sm font-semibold disabled:bg-transparent disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-brand-600';
  return <div className={`p-3 sm:p-5 ${isDark?'text-zinc-100':'text-zinc-900'}`}>
    <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-xl font-extrabold">Gestão de pedidos</h2><p className={`mt-1 text-sm ${isDark?'text-zinc-400':'text-zinc-600'}`}>Aceite, preparo, retirada e entrega em um só lugar.</p></div>
      <div className="flex flex-wrap gap-2"><button className={button} disabled={loading} onClick={()=>load()}>Atualizar</button>{financial && <button className="min-h-11 rounded-xl bg-brand-600 px-4 py-2 text-sm font-bold text-white" onClick={()=>setNewOrder(true)}>Novo pedido presencial</button>}<a className={button} href="/dashboard/tv" target="_blank" rel="noreferrer">TV da cozinha</a></div>
    </header>
    <div className="mb-5 flex gap-2" aria-label="Visualização de pedidos">{[['operacao','Operação'],['historico','Histórico']].map(([key,label])=><button key={key} className={`${button} ${mode===key?'border-brand-600 bg-brand-600 text-white':''}`} aria-pressed={mode===key} onClick={()=>{setMode(key);setPage(0);}}>{label}</button>)}</div>
    {error && <div role="alert" className="mb-4 rounded-xl border border-red-300 bg-red-50 p-4 text-red-800">{error} Os dados exibidos podem estar desatualizados. <button onClick={()=>load()} className="underline">Tentar novamente</button></div>}
    {loading ? <p role="status" className="py-10 text-center">Carregando pedidos…</p> : mode==='operacao' ? <GestaoPedidosBoard pedidos={pedidos} onAction={(order,status)=>open(order,'status',status)} onDetails={order=>open(order,'details')} onAssign={assign} busy={busy} isDark={isDark}/> : <div>
      <p className="mb-4 text-sm">{history?.totalElements || 0} pedidos finalizados ou cancelados.</p>
      {!history?.content?.length ? <p className="rounded-xl border border-dashed p-8 text-center">Nenhum pedido no histórico.</p> : <ul className="space-y-3">{history.content.map(order=><li key={order.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-400 p-4"><div><strong>#{order.id} · {STATUS_LABELS[order.status]}</strong><p className="text-sm">{deliveryLabel(order)} · {order.nomeCompleto || 'Cliente não identificado'}</p><p className="text-sm">{dateTime(order.data)}</p></div><button className={button} onClick={()=>open(order,'details')}>Detalhes e histórico</button></li>)}</ul>}
      <div className="mt-5 flex items-center justify-between gap-2"><button className={button} disabled={page===0||loading} onClick={()=>setPage(p=>p-1)}>Anterior</button><span>Página {page+1} de {Math.max(1,history?.totalPages||0)}</span><button className={button} disabled={history?.last!==false||loading} onClick={()=>setPage(p=>p+1)}>Próxima</button></div>
    </div>}
    {dialog && <PedidoDialog title={`Pedido #${dialog.order.id} · ${dialog.kind==='details'?'Detalhes':dialog.kind==='assign'?'Entregador':dialog.kind==='receive'?'Recebimento':STATUS_LABELS[dialog.status]}`} onClose={close} busy={busy}>
      {modalError && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-red-800">{modalError}</p>}
      {dialog.kind==='details' ? detailLoading ? <p role="status">Carregando detalhes…</p> : detail && <>
        <p className="font-semibold">{STATUS_LABELS[detail.status]} · {deliveryLabel(detail)}</p>
        <p className="mt-1 text-sm">{detail.nomeCompleto || 'Cliente não identificado'}{detail.telefone ? ` · ${detail.telefone}` : ''}</p>
        <p className="text-sm">Criado em {dateTime(detail.data)}</p>
        {detail.agendadoPara && <p className="mt-2 font-semibold">Agendado para {dateTime(detail.agendadoPara)}</p>}
        {detail.enderecoEntrega && <p className="mt-2 text-sm">{[detail.enderecoEntrega.logradouro,detail.enderecoEntrega.numero,detail.enderecoEntrega.bairro,detail.enderecoEntrega.cidade].filter(Boolean).join(', ')}</p>}
        {detail.entregadorUsuarioId && <p className="mt-2 text-sm">Entregador: {detail.entregadorNome || `#${detail.entregadorUsuarioId}`}</p>}
        <ul className="my-4 space-y-3">{detail.itens.map(item=><li key={item.id} className="rounded-xl bg-zinc-50 p-3"><p className="font-semibold">{item.quantidade}× {item.nomeProduto}</p>{item.opcionais?.map(group=><div key={group.grupoId} className="mt-1 text-sm"><strong>{group.nomeGrupo || group.grupoNome}</strong>{group.itens?.map(op=><p key={op.id}>{op.removido?'Remover: ':''}{op.quantidade}× {op.nome}</p>)}</div>)}{item.observacao && <p className="mt-1 text-sm">Observação: {item.observacao}</p>}{detail.podeVerFinanceiro && <p className="mt-2 text-sm">Unitário: {money(item.precoUnitario)} · Total: {money(item.totalItem)}</p>}</li>)}</ul>
        <p className="mb-3 whitespace-pre-wrap text-sm">{detail.observacao && <><strong>Observação geral: </strong>{detail.observacao}</>}</p>
        <p className="text-sm">Situação do pagamento: <strong>{PAYMENT_LABELS[detail.statusPagamento] || detail.statusPagamento || '—'}</strong></p>
        {detail.podeVerFinanceiro ? <div className="my-4 rounded-xl bg-zinc-100 p-4"><p>Subtotal: {money(detail.subTotal)}</p><p>Frete: {money(detail.valorFrete||0)}</p><p className="font-bold">Total: {money(detail.total)}</p><p className="text-sm">Forma: {detail.tipoPagamento==='PAY_ON_DELIVERY'?'Pagamento no local/na entrega':detail.tipoPagamento} {detail.pagamentoNaEntrega?.metodo}</p>{detail.tipoPagamento==='PAY_ON_DELIVERY' && detail.statusPagamento==='PENDENTE' && detail.status!=='CANCELADO' && <button className={`${button} mt-3`} onClick={()=>open(detail,'receive')}>Registrar recebimento</button>}</div> : <p className="my-4 text-sm text-zinc-600">Valores e caixa disponíveis para dono ou gerente.</p>}
        <h3 className="mb-3 font-bold">Histórico de operações</h3><ol className="space-y-3">{detail.historico?.map(log=><li key={log.id} className="border-l-2 border-red-200 pl-3 text-sm"><strong>{historyTitle(log)}</strong><p>{dateTime(log.data)} · {log.responsavel}</p>{log.motivo && <p>{log.motivo}</p>}</li>)}</ol>{!detail.historico?.length && <p className="text-sm">Pedido anterior ao registro de operações. Novas mudanças serão registradas.</p>}
      </> : dialog.kind==='assign' ? <>
        <p className="mb-3 text-sm">Selecione um entregador ativo deste restaurante. A atribuição não inicia a entrega.</p>
        {detailLoading ? <p role="status">Carregando entregadores…</p> : <label className="block text-sm font-semibold">Entregador<select value={courier} onChange={e=>setCourier(e.target.value)} className="mt-2 w-full rounded-lg border p-3"><option value="">Sem entregador</option>{couriers.map(c=><option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>}
        {!detailLoading && !couriers.length && <p className="mt-3 text-sm">Nenhum entregador ativo. Cadastre ou vincule alguém com o papel Entregador na seção Equipe.</p>}
      </> : dialog.kind==='receive' ? <p>Confirma que o valor deste pedido já foi recebido no local ou na entrega? Este registro não realiza cobrança online e não altera a etapa operacional.</p> : <>
        <p>Confirma mover o pedido de <strong>{STATUS_LABELS[dialog.order.status]}</strong> para <strong>{STATUS_LABELS[dialog.status]}</strong>?</p>
        {dialog.status==='CANCELADO' && <label className="mt-4 block text-sm font-semibold">Motivo do cancelamento (obrigatório)<textarea autoFocus maxLength={500} value={reason} onChange={e=>setReason(e.target.value)} className="mt-2 min-h-24 w-full rounded-lg border p-3"/><span className="font-normal">O cancelamento operacional não executa estorno financeiro automaticamente.</span></label>}
      </>}
      {dialog.kind!=='details' && <div className="mt-5 flex justify-end gap-2"><button className={button} disabled={busy} onClick={close}>Voltar</button><button className="min-h-11 rounded-xl bg-brand-600 px-5 py-2 font-bold text-white disabled:opacity-50" disabled={busy||detailLoading||(dialog.status==='CANCELADO'&&!reason.trim())||(dialog.kind==='assign'&&courier===(dialog.order.entregadorUsuarioId?String(dialog.order.entregadorUsuarioId):''))} onClick={confirm}>{busy?'Salvando…':'Confirmar'}</button></div>}
    </PedidoDialog>}
    {newOrder && <NovoPedidoPresencial onClose={()=>setNewOrder(false)} onCreated={()=>{setNewOrder(false);setMode('operacao');load(true);}}/>}
  </div>;
}
