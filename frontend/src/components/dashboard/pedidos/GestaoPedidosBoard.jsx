import { nextAction, deliveryLabel, groupOrders } from './pedidoWorkflow';

export default function GestaoPedidosBoard({ pedidos, onAction, onDetails, onAssign, busy, isDark }) {
  return <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-4">
    {groupOrders(pedidos).map(stage => <section key={stage.id} aria-label={stage.title} className={`min-w-0 rounded-2xl border p-3 ${isDark ? 'border-white/10 bg-zinc-950/40' : 'border-zinc-200 bg-zinc-50'}`}>
      <h3 className="mb-4 flex items-center justify-between gap-2 font-bold">{stage.title}<span aria-label={`${stage.orders.length} pedidos`} className="rounded-full bg-brand-600 px-2.5 py-1 text-sm text-white">{stage.orders.length}</span></h3>
      {!stage.orders.length && <p className={`rounded-xl border border-dashed p-5 text-sm ${isDark ? 'border-zinc-700 text-zinc-400' : 'border-zinc-300 text-zinc-500'}`}>Nenhum pedido nesta etapa.</p>}
      <div className="space-y-3">{stage.orders.map(order => {
        const action = nextAction(order);
        return <article key={order.id} aria-label={`Pedido ${order.id}`} className={`rounded-xl border p-4 ${isDark ? 'border-zinc-700 bg-zinc-900' : 'border-zinc-200 bg-white'}`}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h4 className="text-lg font-extrabold">#{order.id}</h4><span className={`rounded-lg px-2 py-1 text-xs font-semibold ${isDark ? 'bg-zinc-800' : 'bg-zinc-100'}`}>{deliveryLabel(order)}</span></div>
          <ul className="space-y-2">{order.itens?.map((item,index) => <li key={item.id || index} className="break-words text-sm"><strong>{item.quantidade}×</strong> {item.nomeProduto}</li>)}</ul>
          {(order.nomeCompleto || order.telefone) && <div className={`mt-3 border-t pt-3 text-sm ${isDark ? 'border-zinc-700' : 'border-zinc-100'}`}>{order.nomeCompleto && <p className="font-semibold">{order.nomeCompleto}</p>}{order.telefone && <p>{order.telefone}</p>}</div>}
          {order.tipoEntrega === 'DELIVERY' && order.entregadorUsuarioId && (stage.id === 'prontos' || stage.id === 'rota') && <p className="mt-3 text-sm"><span className={isDark ? 'text-zinc-400' : 'text-zinc-600'}>Entregador:</span> <strong>{order.entregadorNome || `#${order.entregadorUsuarioId}`}</strong></p>}
          {stage.id === 'prontos' && order.tipoEntrega === 'DELIVERY' && <button disabled={busy} onClick={() => onAssign(order)} className="mt-3 w-full rounded-lg border border-zinc-400 px-3 py-2.5 text-sm font-semibold">{order.entregadorUsuarioId ? 'Alterar entregador' : 'Atribuir entregador'}</button>}
          <div className="mt-3 flex flex-col gap-2">
            {action && <button disabled={busy} onClick={() => action.status === 'SAIU_PARA_ENTREGA' && !order.entregadorUsuarioId ? onAssign(order) : onAction(order, action.status)} className="min-h-11 rounded-lg bg-brand-600 px-3 py-2.5 text-sm font-bold text-white hover:bg-brand-700 disabled:opacity-50">{action.label}</button>}
            <div className="flex flex-wrap justify-between gap-2"><button onClick={() => onDetails(order)} className="min-h-11 px-1 text-sm font-semibold underline">Detalhes</button>{order.proximosStatus?.includes('CANCELADO') && <button disabled={busy} onClick={() => onAction(order,'CANCELADO')} className={`min-h-11 px-1 text-sm font-semibold ${isDark ? 'text-red-300' : 'text-red-700'}`}>Cancelar</button>}</div>
          </div>
        </article>;
      })}</div>
    </section>)}
  </div>;
}
