import test from 'node:test';
import assert from 'node:assert/strict';
import { avisoDePedido, avisoDeAtendimento, avisoDeMesa, carregarHistorico, salvarHistorico, carregarPreferencias, salvarPreferencias, adicionarAoHistorico, tempoRelativo } from '../src/utils/notificacoesPainel.js';

const agora = new Date('2026-12-03T12:00:00Z');

test('pedido novo e problemas de pagamento viram aviso; mudanças comuns não', () => {
  const novo = avisoDePedido({ notificationId: 'n1', pedidoId: 7, tipo: 'NOVO' }, agora);
  assert.equal(novo.categoria, 'pedidos');
  assert.equal(novo.titulo, 'Novo pedido #7');
  assert.equal(novo.secao, 'pedidos');
  const estorno = avisoDePedido({ notificationId: 'n2', pedidoId: 8, tipo: 'PAGAMENTO_ESTORNADO' }, agora);
  assert.equal(estorno.categoria, 'pagamentos');
  assert.match(estorno.mensagem, /#8/);
  const parado = avisoDePedido({ notificationId: 'n3', pedidoId: 10, tipo: 'ATRASO_ACEITE' }, agora);
  assert.equal(parado.titulo, 'Pedido #10 esperando aceite');
  assert.equal(parado.categoria, 'pedidos');
  assert.equal(avisoDePedido({ pedidoId: 9, tipo: 'STATUS' }, agora), null);
  assert.equal(avisoDePedido({ tipo: 'NOVO' }, agora), null);
});

test('atendimento avisa pedido de atendente e mensagem em conversa com a equipe', () => {
  const pedido = avisoDeAtendimento({ conversaId: 3, tipo: 'ATENDENTE_SOLICITADO', nome: 'Ana' }, agora);
  assert.equal(pedido.titulo, 'Ana pediu um atendente');
  assert.equal(pedido.secao, 'atendimento');
  const msg = avisoDeAtendimento({ conversaId: 3, tipo: 'MENSAGEM_CLIENTE', estado: 'EM_ATENDIMENTO', telefone: '(85) 99999-0000', previa: 'Oi' }, agora);
  assert.equal(msg.titulo, 'Nova mensagem de (85) 99999-0000');
  assert.equal(msg.mensagem, 'Oi');
  assert.equal(avisoDeAtendimento({ conversaId: 3, tipo: 'MENSAGEM_CLIENTE', estado: 'BOT' }, agora), null);
  assert.equal(avisoDeAtendimento({ conversaId: 3, tipo: 'MENSAGEM' }, agora), null);
});

test('histórico não repete, coloca o mais novo primeiro e respeita o limite', () => {
  let lista = [];
  lista = adicionarAoHistorico(lista, { id: 'a' });
  lista = adicionarAoHistorico(lista, { id: 'b' });
  lista = adicionarAoHistorico(lista, { id: 'a' });
  assert.deepEqual(lista.map(n => n.id), ['b', 'a']);
  assert.equal(adicionarAoHistorico(['x', 'y', 'z'].map(id => ({ id })), { id: 'w' }, 3).length, 3);
});

test('tempo relativo', () => {
  assert.equal(tempoRelativo('2026-12-03T11:59:50Z', agora), 'agora');
  assert.equal(tempoRelativo('2026-12-03T11:55:00Z', agora), 'há 5 min');
  assert.equal(tempoRelativo('2026-12-03T09:00:00Z', agora), 'há 3 h');
});

test('mesa avisa chamado do garçom e pedido de conta; outras mudanças só atualizam a tela', () => {
  const garcom = avisoDeMesa({ tipo: 'MESA_GARCOM', numeroMesa: 4 }, agora);
  assert.equal(garcom.titulo, 'Mesa 4 chamou o garçom');
  assert.equal(garcom.secao, 'mesas');
  assert.equal(garcom.categoria, 'mesas');
  const conta = avisoDeMesa({ tipo: 'MESA_CONTA', numeroMesa: 4, formaPagamento: 'CARTAO' }, agora);
  assert.equal(conta.titulo, 'Mesa 4 pediu a conta');
  assert.match(conta.mensagem, /cartão/);
  assert.equal(avisoDeMesa({ tipo: 'MESA_FECHADA', numeroMesa: 4 }, agora), null);
  assert.equal(avisoDeMesa({ tipo: 'MESA_GARCOM' }, agora), null);
});

test('histórico e preferências são de cada usuário logado', () => {
  const dados = new Map();
  globalThis.localStorage = { getItem: k => (dados.has(k) ? dados.get(k) : null), setItem: (k, v) => dados.set(k, String(v)), removeItem: k => dados.delete(k) };
  globalThis.window = globalThis.window || { dispatchEvent() {} };
  globalThis.CustomEvent = globalThis.CustomEvent || class { constructor(t, o) { this.type = t; this.detail = o?.detail; } };

  salvarHistorico(1, [{ id: 'a', titulo: 'Novo pedido #1' }], 10);
  assert.equal(carregarHistorico(1, 10).length, 1);
  assert.deepEqual(carregarHistorico(1, 11), [], 'outro usuário do mesmo restaurante não vê o histórico');
  assert.deepEqual(carregarHistorico(1, null), [], 'sem usuário, sem histórico');

  salvarPreferencias({ som: false }, 10);
  assert.equal(carregarPreferencias(10).som, false);
  assert.equal(carregarPreferencias(11).som, true, 'preferência de um usuário não muda a do outro');
  delete globalThis.localStorage;
});
