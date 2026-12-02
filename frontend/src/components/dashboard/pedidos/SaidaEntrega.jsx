import { Bike, CreditCard, ShoppingBag, MapPin, CalendarClock } from 'lucide-react';
import ContatoCliente from './ContatoCliente';
import DadosEntrega from './DadosEntrega';
import PedidoItens from './PedidoItens';
import { PAYMENT_LABELS, money, dateTime } from './pedidoWorkflow';

const methods = { CASH: 'Dinheiro', PIX: 'Pix', CREDIT_CARD: 'Cartão de crédito', DEBIT_CARD: 'Cartão de débito', PAY_ON_DELIVERY: 'Pagamento na entrega' };
export default function SaidaEntrega({ order, couriers, courier, onCourierChange }) {
  const payment = order.pagamentoNaEntrega;
  const pending = order.tipoPagamento === 'PAY_ON_DELIVERY' && order.statusPagamento === 'PENDENTE';
  return <div className="orders-dispatch">
    <p className="orders-muted">Confira o destino e selecione quem fará a entrega. O pedido entra em rota ao confirmar.</p>
    <section className="orders-detail-section"><h3><Bike size={19} aria-hidden="true" />Responsável pela entrega</h3>
      <label className="orders-field"><span>Entregador (obrigatório)</span><select value={courier} onChange={event => onCourierChange(event.target.value)}><option value="">Selecione um entregador</option>{couriers.map(person => <option key={person.id} value={person.id}>{person.nome}</option>)}</select></label>
      {!couriers.length && <p className="orders-alert">Nenhum entregador ativo. Cadastre ou vincule um entregador na seção Equipe para iniciar a entrega.</p>}
    </section>
    <section className="orders-detail-section"><h3><MapPin size={19} aria-hidden="true" />Destino e contato</h3><DadosEntrega order={order} /><ContatoCliente order={order} />{order.agendadoPara && <p className="orders-schedule"><CalendarClock size={16} aria-hidden="true" />Agendado para {dateTime(order.agendadoPara)}</p>}</section>
    <section className="orders-detail-section"><h3><ShoppingBag size={19} aria-hidden="true" />Conferência do pedido</h3><PedidoItens order={order} /></section>
    <section className="orders-detail-section"><h3><CreditCard size={19} aria-hidden="true" />Pagamento</h3><div className="orders-payment"><div><span>Situação</span><strong>{PAYMENT_LABELS[order.statusPagamento] || order.statusPagamento || 'Não informada'}</strong></div>
      {order.podeVerFinanceiro ? <><div><span>Forma</span><strong>{methods[payment?.metodo] || methods[order.tipoPagamento] || 'Não informada'}</strong></div><div className="orders-payment-total"><span>{pending ? 'Cobrar na entrega' : 'Total do pedido'}</span><strong>{money(order.total)}</strong></div>{pending && payment?.metodo === 'CASH' && <>{payment.precisaTroco ? <><div><span>Troco para</span><strong>{money(payment.trocoPara)}</strong></div>{payment.trocoPara != null && order.total != null && <div><span>Levar de troco</span><strong>{money(Math.max(0, Number(payment.trocoPara) - Number(order.total)))}</strong></div>}</> : <p>Cliente não solicitou troco.</p>}</>}</> : <p className="orders-muted">Valores e forma de pagamento disponíveis para dono ou gerente.</p>}
    </div></section>
  </div>;
}
