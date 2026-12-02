import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

let server, Board, Dispatch;
before(async () => {
  server = await createServer({ configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null }, esbuild: { jsx: 'automatic' } });
  Board = (await server.ssrLoadModule('/src/components/dashboard/pedidos/GestaoPedidosBoard.jsx')).default;
  Dispatch = (await server.ssrLoadModule('/src/components/dashboard/pedidos/SaidaEntrega.jsx')).default;
});
after(async () => { await server?.close(); });
const order = {
  id: 47, tipoEntrega: 'DELIVERY', data: '2026-12-02T10:00:00', nomeCompleto: 'Destinatário Exemplo', telefone: '85911223344',
  enderecoEntrega: { logradouro: 'Rua do Destino', numero: '123', complemento: 'Bloco B', bairro: 'Centro', cidade: 'Fortaleza', uf: 'CE', cep: '60000000' },
  itens: [{ id: 1, quantidade: 2, nomeProduto: 'Hambúrguer', variacaoNome: 'Grande', observacao: 'Sem cebola', opcionais: [{grupoId: 1, grupoNome: 'Adicionais', itens: [{itemId: 2, nome: 'Bacon', quantidade: 1}, {itemId: 3, nome: 'Picles', removido: true}]}] }],
  observacao: 'Entregar na portaria', statusPagamento: 'PENDENTE', tipoPagamento: 'PAY_ON_DELIVERY', total: 42,
  pagamentoNaEntrega: { metodo: 'CASH', precisaTroco: true, trocoPara: 50 }, podeVerFinanceiro: true,
};
const board = status => renderToStaticMarkup(createElement(Board, { pedidos: [{...order,status,proximosStatus:[]}], onAction(){}, onDetails(){}, onAssign(){}, onStartDelivery(){} }));
test('aceite e preparo priorizam itens e não exibem contato nem endereço nos cards', () => {
  for (const status of ['RECEBIDO','AGUARDANDO_PAGAMENTO','EM_PREPARO']) {
    const html=board(status);
    const visibleText=html.replace(/<[^>]*>/g, "");
    for (const text of [order.nomeCompleto,order.telefone,order.enderecoEntrega.logradouro]) assert.ok(!visibleText.includes(text));
    for (const text of ['Hambúrguer','Grande','Adicionais','Bacon','Sem: ','Picles','Sem cebola','Entregar na portaria']) assert.ok(html.includes(text));
    assert.ok(!html.includes('R$'));
  }
});
test('prontos e em rota incluem contato, endereço completo e complemento', () => {
  for (const status of ['PRONTO','SAIU_PARA_ENTREGA']) {
    const html=board(status);
    for (const text of [order.nomeCompleto,order.telefone,'Rua do Destino','123','Bloco B','Fortaleza','60000000']) assert.ok(html.includes(text));
  }
});
test('conferência de entrega reúne destino, seleções e troco conforme permissão', () => {
  const props={order,couriers:[{id:3,nome:'Entregador de teste'}],courier:'3',onCourierChange(){}};
  const html=renderToStaticMarkup(createElement(Dispatch,props));
  for (const text of ['Entregador de teste','Bloco B','Sem cebola','Bacon','Cobrar na entrega','Troco para','Levar de troco','42,00','50,00','8,00']) assert.ok(html.includes(text));
  const restricted=renderToStaticMarkup(createElement(Dispatch,{...props,order:{...order,podeVerFinanceiro:false}}));
  assert.ok(!restricted.includes('R$'));assert.ok(!restricted.includes('Troco para'));assert.ok(restricted.includes('Bloco B'));
});
