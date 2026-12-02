import { useEffect, useState } from 'react';
import { Clock3, CalendarClock, ChevronRight, Eye, Bike } from 'lucide-react';
import { nextAction, deliveryLabel, groupOrders, dateTime } from './pedidoWorkflow';
import ContatoCliente from './ContatoCliente';
import PedidoItens from './PedidoItens';
import DadosEntrega from './DadosEntrega';
import { STAGE_VISUAL, ModalityIcon } from './PedidoVisual';

export default function GestaoPedidosBoard({ pedidos, onAction, onDetails, onAssign, onStartDelivery, busy }) {
  const [mobileStage, setMobileStage] = useState('aceite');
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 60000); return () => clearInterval(timer); }, []);
  const groups = groupOrders(pedidos);
  return <>
    <nav className="orders-mobile-stages" aria-label="Filtrar fila no celular">{groups.map(stage => {
      const { Icon, tone } = STAGE_VISUAL[stage.id];
      return <button key={stage.id} className={`orders-stage-tab ${mobileStage === stage.id ? `orders-tone-${tone} is-selected` : ''}`} aria-pressed={mobileStage === stage.id} onClick={() => setMobileStage(stage.id)}>
        <Icon size={18} aria-hidden="true" /><span>{stage.title}</span><strong>{stage.orders.length}</strong>
      </button>;
    })}</nav>
    <div className="orders-board">{groups.map(stage => {
      const { Icon, tone, description } = STAGE_VISUAL[stage.id];
      return <section key={stage.id} aria-label={stage.title} className={`orders-lane ${mobileStage === stage.id ? 'is-mobile-selected' : ''}`}>
        <header className="orders-lane-heading"><div><span className={`orders-icon orders-tone-${tone}`}><Icon size={19} aria-hidden="true" /></span><h3>{stage.title}</h3><span className={`orders-count orders-tone-${tone}`}>{stage.orders.length}</span></div><p>{description}</p></header>
        {!stage.orders.length && <div className="orders-lane-empty"><Icon size={24} aria-hidden="true" /><strong>Fila livre</strong><p>Os pedidos desta etapa aparecem aqui.</p></div>}
        <div className="orders-lane-list">{stage.orders.map(order => {
          const action = nextAction(order);
          const minutes = Math.max(0, Math.floor((now - new Date(order.data).getTime()) / 60000));
          const age = !Number.isFinite(minutes) ? '—' : minutes < 1 ? 'Agora' : minutes < 60 ? `há ${minutes} min` : `há ${Math.floor(minutes / 60)}h ${minutes % 60}min`;
          return <article key={order.id} aria-label={`Pedido ${order.id}`} className="orders-order-card">
            <div className="orders-card-top"><div className="orders-card-identity"><h4>#{order.id}</h4><span className="orders-modality"><ModalityIcon order={order} size={16} />{deliveryLabel(order)}</span></div><span className="orders-age" title={`Criado em ${dateTime(order.data)}`}><Clock3 size={13} aria-hidden="true" />{age}</span></div>
            {order.agendadoPara && <p className="orders-schedule"><CalendarClock size={14} aria-hidden="true" />{dateTime(order.agendadoPara)}</p>}
            {order.status === 'AGUARDANDO_PAGAMENTO' && <p className="orders-payment-note">Aguardando confirmação do pagamento</p>}
            <PedidoItens order={order} />
            {(stage.id === 'prontos' || stage.id === 'rota') && <DadosEntrega order={order} />}
            {order.tipoEntrega === 'DELIVERY' && order.entregadorUsuarioId && (stage.id === 'prontos' || stage.id === 'rota') && <p className="orders-courier"><Bike size={15} aria-hidden="true" />{order.entregadorNome || `Entregador #${order.entregadorUsuarioId}`}</p>}
            {stage.id === 'prontos' && order.tipoEntrega === 'DELIVERY' && <button disabled={busy} onClick={() => onAssign(order)} className="orders-button orders-full"><Bike size={16} aria-hidden="true" />{order.entregadorUsuarioId ? 'Alterar entregador' : 'Atribuir entregador'}</button>}
            {action && <button disabled={busy} onClick={() => action.status === 'SAIU_PARA_ENTREGA' ? onStartDelivery(order) : onAction(order, action.status)} className="orders-button orders-primary orders-full">{action.label}<ChevronRight size={16} aria-hidden="true" /></button>}
            <div className="orders-card-footer"><button onClick={() => onDetails(order)} aria-label={`Ver detalhes do pedido ${order.id}`}><Eye size={15} aria-hidden="true" />Detalhes</button><ContatoCliente order={order} compact />{order.proximosStatus?.includes('CANCELADO') && <button disabled={busy} className="orders-cancel" onClick={() => onAction(order, 'CANCELADO')}>Cancelar</button>}</div>
          </article>;
        })}</div>
      </section>;
    })}</div>
  </>;
}
