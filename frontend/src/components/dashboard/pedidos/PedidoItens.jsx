import { MessageSquareText } from 'lucide-react';

export default function PedidoItens({ order }) {
  return <>
    <ul className="orders-products">{order.itens?.map((item, index) => <li key={item.id || index}>
      <span>{item.quantidade}×</span>
      <div className="orders-product-content">
        <strong className="orders-product-name">{item.nomeProduto}</strong>
        {item.variacaoNome && !item.nomeProduto?.includes(item.variacaoNome) && <p className="orders-product-variation">{item.variacaoNome}</p>}
        {item.opcionais?.map((group, groupIndex) => <div className="orders-product-options" key={group.grupoId || groupIndex}>
          <strong>{group.nomeGrupo || group.grupoNome || 'Seleções'}</strong>
          {group.itens?.map((option, optionIndex) => <p key={option.itemId || option.id || optionIndex} className={option.removido ? 'orders-option-removed' : ''}>{option.removido ? 'Sem: ' : `${option.quantidade ?? 1}× `}{option.nome}</p>)}
        </div>)}
        {item.observacao && <p className="orders-product-note"><MessageSquareText size={15} aria-hidden="true" /><span>{item.observacao}</span></p>}
      </div>
    </li>)}</ul>
    {order.observacao && <div className="orders-general-note"><strong>Observação do pedido</strong><p>{order.observacao}</p></div>}
  </>;
}
