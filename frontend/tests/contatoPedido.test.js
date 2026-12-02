import test from 'node:test';
import assert from 'node:assert/strict';
import { telefoneWhatsApp, contatoPedido } from '../src/components/dashboard/pedidos/contatoPedido.js';

test('contato preserva DDI e distingue DDD 55 de prefixo internacional', () => {
  assert.equal(telefoneWhatsApp('(85) 99988-7766'),'5585999887766');
  assert.equal(telefoneWhatsApp('5585999887766'),'5585999887766');
  assert.equal(telefoneWhatsApp('+55 (85) 99988-7766'),'5585999887766');
  assert.equal(telefoneWhatsApp('(55) 99988-7766'),'5555999887766');
  assert.equal(telefoneWhatsApp('0055 85 99988-7766'),'5585999887766');
  assert.equal(telefoneWhatsApp('+351 912 345 678'),'351912345678');
  for (const value of [null, '', '123', '999887766', 'telefone indisponível']) assert.equal(telefoneWhatsApp(value),null);
});
test('mensagem de contato identifica só o pedido, sem incluir dados de entrega ou pagamento', () => {
  const contact=contatoPedido({id:47,telefone:'85999887766',nomeCompleto:'Cliente privado',total:125,enderecoEntrega:{logradouro:'Rua privada'}});
  const url=new URL(contact.url);
  assert.equal(url.hostname,'wa.me');assert.equal(url.pathname,'/5585999887766');
  assert.equal(url.searchParams.get('text'),contact.message);assert.ok(contact.message.includes('#47'));
  assert.ok(!contact.message.includes('Cliente privado'));assert.ok(!contact.message.includes('Rua privada'));assert.ok(!contact.message.includes('125'));
  assert.equal(contatoPedido({id:47}),null);
});
