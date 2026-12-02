import { MessageCircle } from 'lucide-react';
import { contatoPedido } from './contatoPedido';

export default function ContatoCliente({ order, compact = false }) {
  const contact = contatoPedido(order);
  const label = compact ? 'Contato' : 'Falar com cliente pelo WhatsApp';
  const className = compact ? 'orders-contact-link' : 'orders-button orders-contact-button';
  if (!contact) return <button type="button" disabled className={className} title="Cliente sem telefone válido para contato" aria-label={`Pedido ${order.id}: cliente sem telefone válido para contato`}><MessageCircle size={16} aria-hidden="true" />{label}</button>;
  return <a className={className} href={contact.url} target="_blank" rel="noopener noreferrer" title="Abrir WhatsApp com mensagem sobre este pedido" aria-label={`Falar com cliente sobre o pedido ${order.id} pelo WhatsApp (nova aba)`}><MessageCircle size={16} aria-hidden="true" />{label}</a>;
}
