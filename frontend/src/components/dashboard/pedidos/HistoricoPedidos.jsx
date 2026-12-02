import { ChevronLeft, ChevronRight, Eye, ShoppingBag } from 'lucide-react';
import { deliveryLabel, dateTime } from './pedidoWorkflow';
import { EmptyOrders, ModalityIcon, StatusBadge } from './PedidoVisual';

export default function HistoricoPedidos({ history, page, loading, onPage, onDetails, filtered, onClear }) {
  const total = history?.totalElements || 0;
  const list = history?.content || [];
  return <div className="orders-history">
    <header className="orders-results"><div><h3>{filtered ? 'Resultado da busca' : 'Pedidos finalizados'}</h3><p>{total} {total === 1 ? 'pedido encontrado' : 'pedidos encontrados'} · mais recentes primeiro</p></div><span className="orders-muted">Finalizados e cancelados</span></header>
    {!list.length ? <EmptyOrders title={filtered ? 'Nenhum pedido com esses filtros' : 'Seu histórico começa aqui'} description={filtered ? 'Tente outro nome, número, período ou situação.' : 'Pedidos entregues, retirados e cancelados ficam disponíveis nesta lista.'}>{filtered && <button className="orders-button" onClick={onClear}>Limpar filtros</button>}</EmptyOrders> : <>
      <div className="orders-history-heading" aria-hidden="true"><span>Pedido / cliente</span><span>Itens</span><span>Modalidade</span><span>Situação</span><span>Detalhes</span></div>
      <ul className="orders-history-list">{list.map(order => <li key={order.id}>
        <button className="orders-history-row" onClick={() => onDetails(order)} aria-label={`Ver pedido ${order.id}, ${order.nomeCompleto || 'cliente não identificado'}, ${dateTime(order.data)}`}>
          <div className="orders-history-id"><strong>#{order.id} <span>{order.nomeCompleto || 'Cliente não identificado'}</span></strong><small>{dateTime(order.data)}</small></div>
          <div className="orders-history-items"><ShoppingBag size={15} aria-hidden="true" /><span>{order.itens?.slice(0, 2).map(item => `${item.quantidade}× ${item.nomeProduto}`).join(' · ') || 'Sem itens'}{order.itens?.length > 2 ? ` +${order.itens.length - 2}` : ''}</span></div>
          <span className="orders-modality"><ModalityIcon order={order} size={15} />{deliveryLabel(order)}</span>
          <StatusBadge status={order.status} />
          <span className="orders-history-open"><Eye size={17} aria-hidden="true" /><span>Ver detalhes</span><ChevronRight size={15} aria-hidden="true" /></span>
        </button>
      </li>)}</ul>
    </>}
    {total > 0 && <footer className="orders-pagination"><span>{page * 30 + 1}–{Math.min(page * 30 + list.length, total)} de {total}</span><div><button className="orders-button" aria-label="Página anterior do histórico" disabled={page === 0 || loading} onClick={() => onPage(page - 1)}><ChevronLeft size={17} aria-hidden="true" /><span>Anterior</span></button><span className="orders-page-label">{page + 1} / {Math.max(1, history?.totalPages || 0)}</span><button className="orders-button" aria-label="Próxima página do histórico" disabled={history?.last !== false || loading} onClick={() => onPage(page + 1)}><span>Próxima</span><ChevronRight size={17} aria-hidden="true" /></button></div></footer>}
  </div>;
}
