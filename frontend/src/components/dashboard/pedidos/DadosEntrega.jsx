import { UserRound, Phone, MapPin } from 'lucide-react';

export default function DadosEntrega({ order }) {
  const address = order.enderecoEntrega;
  return <div className="orders-delivery-data">
    <p><UserRound size={16} aria-hidden="true" /><strong>{order.nomeCompleto || 'Cliente não identificado'}</strong></p>
    <p><Phone size={15} aria-hidden="true" /><span>{order.telefone || 'Telefone não informado'}</span></p>
    {order.tipoEntrega === 'DELIVERY' && <div className="orders-delivery-address"><MapPin size={17} aria-hidden="true" /><div>{address ? <>
      <strong>{[address.logradouro, address.numero].filter(Boolean).join(', ') || 'Logradouro não informado'}</strong>
      {address.complemento && <p>{address.complemento}</p>}
      <p>{[address.bairro, address.cidade, address.uf].filter(Boolean).join(' · ')}</p>
      {address.cep && <p>CEP {address.cep}</p>}
    </> : <p>Endereço de entrega não informado.</p>}</div></div>}
  </div>;
}
