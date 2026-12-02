import test from 'node:test';
import assert from 'node:assert/strict';
import { lerConfirmacao, obterConfirmacao, concluirConfirmacao, recuperarConfirmacao, enviarConfirmacao } from '../src/utils/confirmacaoPedido.js';
const storageNovo = () => {
  const data = new Map();
  return { getItem: k => data.get(k) ?? null, setItem: (k,v) => data.set(k,v), removeItem: k => data.delete(k) };
};
const resposta = (data, status = 200) => new Response(JSON.stringify(data), { status });

test('resposta perdida e recarga reutilizam a chave persistida; lojas ficam isoladas', async () => {
  const storage = storageNovo();
  const chave = await obterConfirmacao('loja', storage);
  const pedido = { id: 7, codigoAcesso: chave };
  let chamadas = 0;
  const api = async (url, init) => {
    assert.equal(init.headers['X-Pedido-Requisicao'], chave);
    if (++chamadas === 1) throw new TypeError('Conexão perdida após gravação');
    return resposta(pedido);
  };
  await assert.rejects(enviarConfirmacao(api, '/api', 'loja', chave, {}, '{}'));
  assert.equal(await obterConfirmacao('loja', storage), chave);
  assert.deepEqual(await recuperarConfirmacao(api, '/api', 'loja', lerConfirmacao('loja', storage)), pedido);
  assert.notEqual(await obterConfirmacao('outra', storage), chave);
  concluirConfirmacao('loja', 'outro', storage); assert.equal(lerConfirmacao('loja', storage), chave);
  concluirConfirmacao('loja', chave, storage); assert.equal(lerConfirmacao('loja', storage), null);
});
test('alteração do formulário após resposta perdida recupera o pedido original no conflito', async () => {
  const chamadas = [];
  const api = async (url, init) => { chamadas.push([url, init]); return chamadas.length === 1 ? resposta({ message: 'Conflito' }, 409) : resposta({ id: 9 }); };
  assert.deepEqual(await enviarConfirmacao(api, '/api', 'loja', 'a'.repeat(64), {}, '{}'), { id: 9 });
  assert.equal(chamadas.length, 2); assert.match(chamadas[1][0], /\/confirmacao$/);
});
test('falha ao persistir impede iniciar confirmação; chave inválida não é substituída', async () => {
  await assert.rejects(obterConfirmacao('loja', { getItem: () => null, setItem: () => { throw Error('Quota'); } }), /armazenamento/);
  assert.throws(() => lerConfirmacao('loja', { getItem: () => 'corrompido' }), /pendente/);
});
test('consulta ausente e falhas de servidor preservam a tentativa', async () => {
  assert.equal(await recuperarConfirmacao(async () => resposta({}, 404), '/api', 'loja', 'a'), null);
  await assert.rejects(recuperarConfirmacao(async () => resposta({}, 500), '/api', 'loja', 'a'));
  await assert.rejects(enviarConfirmacao(async () => resposta({ message: 'Indisponível' }, 503), '/api', 'loja', 'a', {}, '{}'), /Indisponível/);
});
