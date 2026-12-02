import test from 'node:test';
import assert from 'node:assert/strict';
import { groupOrders, nextAction, deliveryLabel, historyTitle } from '../src/components/dashboard/pedidos/pedidoWorkflow.js';

test('historico nao mostra transicao falsa em registros sem mudanca de etapa',()=>{
  assert.equal(historyTitle({statusAnterior:'PRONTO',status:'PRONTO'}),'Registro na etapa Pronto');
  assert.equal(historyTitle({statusAnterior:'PRONTO',status:'SAIU_PARA_ENTREGA'}),'Pronto → Em rota de entrega');
  assert.equal(historyTitle({statusAnterior:null,status:'EM_PREPARO'}),'Pedido criado · Em preparo');
});

test('quatro filas incluem status legados e excluem finalizados',()=>{
  const statuses=['RECEBIDO','AGUARDANDO_PAGAMENTO','EM_PREPARO','PRONTO','AGUARDANDO_RETIRADA','SAIU_PARA_ENTREGA','ENTREGUE','RETIRADO','CANCELADO'];
  const groups=groupOrders(statuses.map((status,id)=>({id,status})));
  assert.equal(groups.length,4);assert.deepEqual(groups.map(g=>g.orders.length),[2,1,2,1]);
  assert.deepEqual(groups[2].orders.map(o=>o.status),['PRONTO','AGUARDANDO_RETIRADA']);
});
test('acao de retirada vem das transicoes do servidor e nao envia para rota',()=>{
  assert.deepEqual(nextAction({tipoEntrega:'RETIRADA',proximosStatus:['RETIRADO','CANCELADO']}),{status:'RETIRADO',label:'Confirmar retirada'});
  assert.equal(nextAction({proximosStatus:[]}),null);
});
test('pagamento nao muda a coluna operacional',()=>{
  const grouped=groupOrders([{id:1,status:'EM_PREPARO',statusPagamento:'APROVADO'},{id:2,status:'EM_PREPARO',statusPagamento:'PENDENTE'}]);
  assert.equal(grouped[1].orders.length,2);
});
test('presencial tem rotulo e conclusao proprios',()=>{
  assert.equal(deliveryLabel({tipoEntrega:'MESA',numeroMesa:4}),'Presencial · Mesa 4');
  assert.equal(deliveryLabel({tipoEntrega:'RETIRADA',numeroMesa:7}),'Mesa 7 · QR Code');
  assert.equal(deliveryLabel({tipoEntrega:'RETIRADA'}),'Retirada');
  assert.equal(nextAction({tipoEntrega:'RETIRADA',numeroMesa:7,proximosStatus:['RETIRADO']}).label,'Entregue na mesa');
  assert.equal(nextAction({tipoEntrega:'MESA',proximosStatus:['ENTREGUE','CANCELADO']}).label,'Concluir atendimento');
});
