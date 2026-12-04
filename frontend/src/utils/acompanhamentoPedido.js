export function destinoCardapio(pedido, registro, estado) {
  const slug = [pedido?.empresaSlug, registro?.restaurante, estado?.restaurante].find(s => typeof s === 'string' && /^[a-z0-9][a-z0-9-]*$/i.test(s));
  return slug ? `/restaurante/${encodeURIComponent(slug)}` : null;
}
export function progressoPedido(pedido = {}) {
  const mesa = pedido.tipoEntrega === 'MESA', retirada = pedido.tipoEntrega === 'RETIRADA';
  const etapas = [
    { id:'RECEBIDO', label:'Em aceite', texto:'O restaurante recebeu seu pedido e vai confirmar o preparo.', icone:'aceite' },
    { id:'EM_PREPARO', label:'Em preparo', texto:'Seu pedido está sendo preparado com cuidado.', icone:'preparo' },
    { id:mesa||retirada?'PRONTO':'SAIU_PARA_ENTREGA', label:mesa?'Pronto para servir':retirada?'Pronto para retirar':'Em rota de entrega', texto:mesa?'Seu pedido está pronto para ser servido na mesa.':retirada?'Seu pedido está pronto. Você já pode retirá-lo no restaurante.':'Seu pedido saiu do restaurante e está a caminho do endereço informado.', icone:mesa?'mesa':retirada?'retirada':'entrega' },
    { id:retirada?'RETIRADO':'ENTREGUE', label:'Finalizado', texto:mesa?'Pedido servido. Bom apetite!':retirada?'Pedido retirado. Bom apetite!':'Pedido entregue. Bom apetite!', icone:'finalizado' },
  ];
  if(pedido.status==='CANCELADO')return {etapas,indice:-1,label:'Pedido cancelado',texto:'Este pedido foi cancelado. Confira abaixo a situação do pagamento.',icone:'cancelado'};
  if(pedido.status==='AGUARDANDO_PAGAMENTO')return {etapas,indice:-1,label:'Aguardando pagamento',texto:'Conclua o pagamento deste pedido para dar continuidade. Você não precisa fazer outro pedido.',icone:'pagamento'};
  let indice = ['ENTREGUE','RETIRADO'].includes(pedido.status)?3:pedido.status==='SAIU_PARA_ENTREGA'?2:['PRONTO','AGUARDANDO_RETIRADA','PRONTO_PARA_RETIRADA'].includes(pedido.status)?mesa||retirada?2:1:pedido.status==='EM_PREPARO'?1:pedido.status==='RECEBIDO'?0:-1;
  if(indice===-1)return {etapas,indice,label:'Consultando situação',texto:'A situação aparecerá assim que o restaurante atualizar o pedido.',icone:'aceite'};
  if(pedido.status==='PRONTO'&&!mesa&&!retirada)return {etapas,indice,label:'Pronto para sair',texto:'O preparo terminou. Seu pedido aguarda a saída para entrega.',icone:'retirada'};
  return {etapas,indice,...etapas[indice]};
}
export function pagamentoPedido(pedido) {
 const status={APROVADO:'Pagamento aprovado',PENDENTE:'Pagamento pendente',PROCESSANDO:'Pagamento em análise',RECUSADO:'Pagamento não aprovado',CANCELADO:'Pagamento cancelado',ESTORNADO:'Pagamento estornado',REEMBOLSADO:'Pagamento reembolsado'};
 if(pedido.tipoPagamento==='PAY_ON_DELIVERY'&&['PENDENTE','PROCESSANDO'].includes(pedido.statusPagamento))return pedido.tipoEntrega==='MESA'?'Pagamento no estabelecimento':pedido.tipoEntrega==='RETIRADA'?'Pagamento na retirada':'Pagamento na entrega';
 return status[pedido.statusPagamento]||'Situação não informada';
}
