import PropTypes from 'prop-types';
import { BellRing, ChefHat, Bike, ShoppingBag, CircleCheck, CircleX, CreditCard, Utensils, Check } from 'lucide-react';
import { progressoPedido } from '../../utils/acompanhamentoPedido';
const icons={aceite:BellRing,preparo:ChefHat,entrega:Bike,retirada:ShoppingBag,mesa:Utensils,finalizado:CircleCheck,cancelado:CircleX,pagamento:CreditCard};
export default function ProgressoPedido({pedido}) {
 const p=progressoPedido(pedido),Icon=icons[p.icone];
 return <section className={`order-progress order-progress-${p.icone}`} aria-label="Acompanhamento do pedido"><div className="order-progress-heading"><div className={`order-scene scene-${p.icone}`} aria-hidden="true"><span className="scene-ring"/><span className="scene-dot dot-one"/><span className="scene-dot dot-two"/><Icon strokeWidth={1.4}/></div><div aria-live="polite"><span className="order-eyebrow">Cada etapa, mais perto de você</span><h1>{p.label}</h1><p>{p.texto}</p></div></div>
 <ol className="order-steps">{p.etapas.map((e,i)=>{const Step=icons[e.icone],time=pedido.etapas?.[e.id]||(e.id==='PRONTO'?pedido.etapas?.AGUARDANDO_RETIRADA:null);return <li key={e.id} className={i===p.indice?'current':i<p.indice?'done':''} aria-current={i===p.indice?'step':undefined}><span className="order-step-icon" aria-hidden="true">{i<p.indice?<Check size={17}/>:<Step size={18}/>}</span><span><b>{e.label}</b><small>{time?new Date(time).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}):i===p.indice?'Agora':i>p.indice?'Próxima etapa':' '}</small></span></li>;})}</ol>
 </section>;
}
ProgressoPedido.propTypes={pedido:PropTypes.object.isRequired};
