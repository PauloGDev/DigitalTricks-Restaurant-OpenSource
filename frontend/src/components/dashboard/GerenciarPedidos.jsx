import { useCallback, useEffect, useRef, useState } from 'react';
import { ClipboardList, History, LayoutGrid, Plus, RefreshCw, Search, SlidersHorizontal, Tv, X } from 'lucide-react';
import HistoricoPedidos from './pedidos/HistoricoPedidos';
import SaidaEntrega from './pedidos/SaidaEntrega';
import PedidoDetalhes from './pedidos/PedidoDetalhes';
import './pedidos/orders.css';
import { toast } from 'react-toastify';
import GestaoPedidosBoard from './pedidos/GestaoPedidosBoard';
import PedidoDialog from './pedidos/PedidoDialog';
import NovoPedidoPresencial from './pedidos/NovoPedidoPresencial';
import { pedidosApi } from './pedidos/pedidosApi';
import { STATUS_LABELS, filterOrders } from './pedidos/pedidoWorkflow';

export default function GerenciarPedidos({ refreshKey = 0, isDark = false }) {
  const [pedidos, setPedidos] = useState([]), [history, setHistory] = useState(null);
  const [mode, setMode] = useState('operacao'), [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true), [error, setError] = useState('');
  const [financial, setFinancial] = useState(false), [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState(null), [modalError, setModalError] = useState('');
  const [reason, setReason] = useState(''), [couriers, setCouriers] = useState([]), [courier, setCourier] = useState('');
  const [detail, setDetail] = useState(null), [detailLoading, setDetailLoading] = useState(false);
  const [newOrder, setNewOrder] = useState(false);
  const [search, setSearch] = useState(''), [appliedSearch, setAppliedSearch] = useState('');
  const [modality, setModality] = useState(''), [statusFilter, setStatusFilter] = useState('');
  const [start, setStart] = useState(''), [end, setEnd] = useState(''), [updatedAt, setUpdatedAt] = useState(null);
  useEffect(() => { const timer = setTimeout(() => { setAppliedSearch(search); setPage(0); }, 300); return () => clearTimeout(timer); }, [search]);
  const query = new URLSearchParams({ page: String(page), size: '30' });
  if (appliedSearch.trim()) query.set('busca', appliedSearch.trim());
  if (modality) query.set('modalidade', modality);
  if (statusFilter) query.set('status', statusFilter);
  if (start) query.set('inicio', start);
  if (end) query.set('fim', end);
  const endpoint = mode === 'operacao' ? '/gestao' : `/historico?${query}`;
  const invalidPeriod = mode === 'historico' && start && end && start > end;
  const sequence = useRef(0), detailSequence = useRef(0), busyRef = useRef(false);
  const load = useCallback(async (silent = false) => {
    const request = ++sequence.current;
    if (invalidPeriod) { setLoading(false); return; }
    if (!silent) setLoading(true);
    try {
      const data = await pedidosApi(endpoint);
      if (request !== sequence.current) return;
      if (mode === 'operacao') { setPedidos(data.pedidos); setFinancial(data.podeVerFinanceiro); }
      else { if (page > 0 && page >= data.totalPages) { setPage(Math.max(0, data.totalPages - 1)); return; } setHistory(data); }
      setError(''); setUpdatedAt(new Date());
    } catch (e) { if (request === sequence.current) setError(e.message); }
    finally { if (request === sequence.current) setLoading(false); }
  }, [endpoint, invalidPeriod, mode, page]);
  useEffect(() => { load(); return () => { sequence.current++; }; }, [load]);
  const previousRefresh = useRef(refreshKey);
  useEffect(() => { if (previousRefresh.current !== refreshKey) { previousRefresh.current = refreshKey; load(true); } }, [refreshKey, load]);
  useEffect(() => { const timer = setInterval(() => load(true),30000); return () => clearInterval(timer); }, [load]);
  const loadDetail = useCallback(async id => {
    const request=++detailSequence.current; setDetailLoading(true); setModalError('');
    try { const data=await pedidosApi(`/${id}/detalhes`); if(request===detailSequence.current) setDetail(data); }
    catch(e) { if(request===detailSequence.current) setModalError(e.message); }
    finally { if(request===detailSequence.current) setDetailLoading(false); }
  },[]);
  useEffect(() => { if(dialog?.kind==='details') loadDetail(dialog.order.id); },[dialog,refreshKey,loadDetail]);
  function open(order,kind,status) { detailSequence.current++; setDetailLoading(false); setModalError('');setReason('');setDetail(null);setDialog({order,kind,status}); }
  function close() { if(busyRef.current) return; detailSequence.current++;setDialog(null);setModalError(''); }
  async function assign(order) {
    open(order,'assign');setCourier(order.entregadorUsuarioId ? String(order.entregadorUsuarioId) : '');setCouriers([]);setDetailLoading(true);
    const request = ++detailSequence.current;
    try { const data = await pedidosApi('/entregadores'); if (request === detailSequence.current) setCouriers(data); } catch(e) { if (request === detailSequence.current) setModalError(e.message); }
    finally { if (request === detailSequence.current) setDetailLoading(false); }
  }
  async function startDelivery(order) {
    open(order, 'dispatch'); setCouriers([]); setCourier(''); setDetailLoading(true);
    const request = ++detailSequence.current;
    const results = await Promise.allSettled([pedidosApi('/entregadores'), pedidosApi(`/${order.id}/detalhes`)]);
    if (request !== detailSequence.current) return;
    const failure = results.find(result => result.status === 'rejected');
    if (failure) setModalError(failure.reason.message || 'Não foi possível carregar os dados da entrega. Feche e tente novamente.');
    else {
      const people = results[0].value, latest = results[1].value;
      setCouriers(people); setDetail(latest);
      setCourier(people.some(person => person.id === latest.entregadorUsuarioId) ? String(latest.entregadorUsuarioId) : '');
      if (latest.tipoEntrega !== 'DELIVERY' || !latest.proximosStatus?.includes('SAIU_PARA_ENTREGA'))
        setModalError('Este pedido já mudou de etapa ou não está disponível para entrega. Feche esta janela e atualize a fila.');
    }
    setDetailLoading(false);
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
    if(dialog.kind==='dispatch') return mutate(() => pedidosApi(`/${dialog.order.id}/iniciar-entrega`, {method:'POST',body:JSON.stringify({entregadorId:Number(courier),statusEsperado:detail.status})}), 'Entrega iniciada');
    if(dialog.kind==='assign') return mutate(() => pedidosApi(`/${dialog.order.id}/entregador`,{method:'PUT',body:JSON.stringify({entregadorId:courier?Number(courier):null})}),'Entregador atualizado');
    if(dialog.kind==='receive') return mutate(() => pedidosApi(`/${dialog.order.id}/recebimento`,{method:'POST'}),'Recebimento registrado');
    return mutate(() => pedidosApi(`/${dialog.order.id}/status`,{method:'PATCH',body:JSON.stringify({novoStatus:dialog.status,statusEsperado:dialog.order.status,motivo:reason.trim() || null})}),'Pedido atualizado');
  };
  const button = 'orders-button';
  const filteredOrders = filterOrders(pedidos, search, modality);
  const filtered = Boolean(search.trim() || modality || (mode === 'historico' && (statusFilter || start || end)));
  function clearFilters() { setSearch(''); setAppliedSearch(''); setModality(''); setStatusFilter(''); setStart(''); setEnd(''); setPage(0); }
  function changeFilter(setter, value) { setter(value); setPage(0); }
  return <div className={`orders-workspace ${isDark ? 'orders-dark' : ''}`}>
    <header className="orders-header">
      <div className="orders-title"><span className="orders-title-icon"><ClipboardList size={24} aria-hidden="true" /></span><div><h2>Pedidos</h2><p>Acompanhe cada etapa, do aceite à entrega.</p></div></div>
      <div className="orders-header-actions"><a className="orders-button orders-tv" href="/dashboard/tv" target="_blank" rel="noreferrer"><Tv size={17} aria-hidden="true" />TV da cozinha</a><button className="orders-button orders-refresh" disabled={loading} aria-label="Atualizar pedidos" title="Atualizar pedidos" onClick={()=>load()}><RefreshCw size={17} aria-hidden="true" className={loading ? 'animate-spin' : ''} /></button>{financial && <button className="orders-button orders-primary" onClick={()=>setNewOrder(true)}><Plus size={18} aria-hidden="true" />Novo pedido<span className="orders-desktop-text"> presencial</span></button>}</div>
    </header>
    <div className="orders-view-bar"><div className="orders-view-tabs" aria-label="Visualização de pedidos">{[['operacao','Em andamento',LayoutGrid],['historico','Histórico',History]].map(([key,label,Icon])=><button key={key} className={mode===key?'is-active':''} aria-pressed={mode===key} onClick={()=>{setMode(key);setPage(0);}}><Icon size={17} aria-hidden="true" />{label}{key==='operacao' && mode==='operacao' && <span>{pedidos.length}</span>}</button>)}</div><p className="orders-updated"><span aria-hidden="true" />{updatedAt ? `Atualizado às ${updatedAt.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}` : 'Sincronizando pedidos'}<small>Atualização a cada 30 segundos</small></p></div>
    <div className="orders-filter-panel">
      <div className="orders-filters"><label className="orders-search"><span className="sr-only">Buscar por número, cliente ou telefone</span><Search size={18} aria-hidden="true" /><input maxLength={100} placeholder="Buscar nº, cliente ou telefone" value={search} onChange={e=>setSearch(e.target.value)} />{search && <button aria-label="Limpar busca" onClick={()=>setSearch('')}><X size={16} aria-hidden="true" /></button>}</label>
        <label className="orders-field"><span>Modalidade</span><select value={modality} onChange={e=>changeFilter(setModality,e.target.value)}><option value="">Todas as modalidades</option><option value="DELIVERY">Delivery</option><option value="RETIRADA">Retirada</option><option value="MESA">Mesa / presencial</option></select></label>
        {mode==='historico' && <><label className="orders-field"><span>Situação</span><select value={statusFilter} onChange={e=>changeFilter(setStatusFilter,e.target.value)}><option value="">Todas as situações</option>{['ENTREGUE','RETIRADO','CANCELADO'].map(status=><option key={status} value={status}>{STATUS_LABELS[status]}</option>)}</select></label><label className="orders-field orders-date"><span>Criado de</span><input type="date" value={start} max={end || undefined} onChange={e=>changeFilter(setStart,e.target.value)} /></label><label className="orders-field orders-date"><span>Até</span><input type="date" value={end} min={start || undefined} onChange={e=>changeFilter(setEnd,e.target.value)} /></label></>}
        {filtered && <button className="orders-clear" onClick={clearFilters}><X size={14} aria-hidden="true" />Limpar filtros</button>}
      </div>
      {mode==='operacao' && <p className="orders-filter-summary"><SlidersHorizontal size={14} aria-hidden="true" />{filtered ? `${filteredOrders.length} de ${pedidos.length} pedidos em andamento` : 'Organizados por etapa de atendimento'}<span>Valores disponíveis nos detalhes, conforme seu acesso.</span></p>}
    </div>
    {error && <div role="alert" className="orders-alert">{error} Os dados exibidos podem estar desatualizados. <button onClick={()=>load()}>Tentar novamente</button></div>}
    {invalidPeriod ? <div role="alert" className="orders-alert">A data final deve ser igual ou posterior à data inicial.</div> : loading ? <div className="orders-loading" role="status"><RefreshCw className="animate-spin" size={22} aria-hidden="true" /><span>Carregando pedidos…</span><div aria-hidden="true">{[1,2,3,4].map(n=><i key={n} />)}</div></div> : mode==='operacao' ? <GestaoPedidosBoard pedidos={filteredOrders} onAction={(order,status)=>open(order,'status',status)} onDetails={order=>open(order,'details')} onAssign={assign} onStartDelivery={startDelivery} busy={busy}/> : <HistoricoPedidos history={history} page={page} loading={loading} onPage={setPage} onDetails={order=>open(order,'details')} filtered={filtered} onClear={clearFilters} />}
    {dialog && <PedidoDialog title={`Pedido #${dialog.order.id} · ${dialog.kind==='details'?'Detalhes':dialog.kind==='dispatch'?'Iniciar entrega':dialog.kind==='assign'?'Entregador':dialog.kind==='receive'?'Recebimento':STATUS_LABELS[dialog.status]}`} onClose={close} busy={busy} isDark={isDark} drawer={dialog.kind==='details'}>
      {modalError && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-red-800">{modalError}</p>}
      {dialog.kind==='details' ? detailLoading ? <p role="status">Carregando detalhes…</p> : detail && <PedidoDetalhes detail={detail} onReceive={()=>open(detail,'receive')} /> : dialog.kind==='dispatch' ? detailLoading ? <p role="status">Carregando entregador e dados da entrega…</p> : detail && <SaidaEntrega order={detail} couriers={couriers} courier={courier} onCourierChange={setCourier} /> : dialog.kind==='assign' ? <>
        <p className="mb-3 text-sm">Selecione um entregador ativo deste restaurante. A atribuição não inicia a entrega.</p>
        {detailLoading ? <p role="status">Carregando entregadores…</p> : <label className="block text-sm font-semibold">Entregador<select value={courier} onChange={e=>setCourier(e.target.value)} className="orders-dialog-input mt-2 w-full rounded-lg border p-3"><option value="">Sem entregador</option>{couriers.map(c=><option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>}
        {!detailLoading && !couriers.length && <p className="mt-3 text-sm">Nenhum entregador ativo. Cadastre ou vincule alguém com o papel Entregador na seção Equipe.</p>}
      </> : dialog.kind==='receive' ? <p>Confirma que o valor deste pedido já foi recebido no local ou na entrega? Este registro não realiza cobrança online e não altera a etapa operacional.</p> : <>
        <p>Confirma mover o pedido de <strong>{STATUS_LABELS[dialog.order.status]}</strong> para <strong>{STATUS_LABELS[dialog.status]}</strong>?</p>
        {dialog.status==='CANCELADO' && <label className="mt-4 block text-sm font-semibold">Motivo do cancelamento (obrigatório)<textarea autoFocus maxLength={500} value={reason} onChange={e=>setReason(e.target.value)} className="orders-dialog-input mt-2 min-h-24 w-full rounded-lg border p-3"/><span className="font-normal">O cancelamento operacional não executa estorno financeiro automaticamente.</span></label>}
      </>}
      {dialog.kind!=='details' && <div className="mt-5 flex justify-end gap-2"><button className={button} disabled={busy} onClick={close}>Voltar</button><button className="min-h-11 rounded-xl bg-brand-600 px-5 py-2 font-bold text-white disabled:opacity-50" disabled={busy||detailLoading||(dialog.kind==='dispatch'&&(!detail||!courier||!couriers.some(person=>String(person.id)===courier)||Boolean(modalError)))||(dialog.status==='CANCELADO'&&!reason.trim())||(dialog.kind==='assign'&&courier===(dialog.order.entregadorUsuarioId?String(dialog.order.entregadorUsuarioId):''))} onClick={confirm}>{busy?'Salvando…':dialog.kind==='dispatch'?'Confirmar e iniciar entrega':'Confirmar'}</button></div>}
    </PedidoDialog>}
    {newOrder && <NovoPedidoPresencial onClose={()=>setNewOrder(false)} onCreated={()=>{setNewOrder(false);setMode('operacao');load(true);}}/>}
  </div>;
}
