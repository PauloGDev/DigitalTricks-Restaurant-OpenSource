import { Bike, Store, UtensilsCrossed, Clock3, ChefHat, PackageCheck, CircleCheck, XCircle, Inbox } from 'lucide-react';
import { STATUS_LABELS } from './pedidoWorkflow';
export const STAGE_VISUAL = {
  aceite: { Icon: Inbox, tone: 'amber', description: 'Confira e aceite os novos pedidos' },
  preparo: { Icon: ChefHat, tone: 'violet', description: 'Acompanhe a fila da cozinha' },
  prontos: { Icon: PackageCheck, tone: 'green', description: 'Organize a retirada ou a saída' },
  rota: { Icon: Bike, tone: 'blue', description: 'Confirme as entregas concluídas' },
};
export function ModalityIcon({ order, ...props }) {
  const Icon = order.numeroMesa || order.tipoEntrega === 'MESA' ? UtensilsCrossed : order.tipoEntrega === 'DELIVERY' ? Bike : Store;
  return <Icon aria-hidden="true" {...props} />;
}
export function StatusBadge({ status }) {
  const cancelled = status === 'CANCELADO';
  const final = ['ENTREGUE', 'RETIRADO'].includes(status);
  const tone = cancelled ? 'red' : final || ['PRONTO', 'AGUARDANDO_RETIRADA'].includes(status) ? 'green' : status === 'EM_PREPARO' ? 'violet' : status === 'SAIU_PARA_ENTREGA' ? 'blue' : 'amber';
  const Icon = cancelled ? XCircle : final ? CircleCheck : Clock3;
  return <span className={`orders-badge orders-tone-${tone}`}><Icon size={14} aria-hidden="true" />{STATUS_LABELS[status] || status || 'Sem situação'}</span>;
}
export function EmptyOrders({ title, description, children }) {
  return <div className="orders-empty"><span className="orders-empty-icon"><Inbox size={26} aria-hidden="true" /></span><h3>{title}</h3><p>{description}</p>{children}</div>;
}
