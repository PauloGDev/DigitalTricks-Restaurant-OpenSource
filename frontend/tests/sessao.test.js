import test from 'node:test';
import assert from 'node:assert/strict';
import { refreshSession, invalidateSession, apiFetch } from '../src/context/http.js';
import { API_BASE_URL } from '../src/config/apiConfig.js';

function preparar(t, fetch) {
  const dados = new Map();
  let eventos = 0;
  const anteriores = Object.fromEntries(['window', 'localStorage'].map(k => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: k => dados.get(k) ?? null, setItem: (k, v) => dados.set(k, v), removeItem: k => dados.delete(k) } });
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { fetch, dispatchEvent: () => eventos++ } });
  invalidateSession();
  t.after(() => { for (const [k, d] of Object.entries(anteriores)) { if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; } });
  return { dados, eventos: () => eventos };
}
const sucesso = token => ({ ok: true, json: async () => ({ token }) });

test('renovação atrasada depois de logout não restaura token nem emite login', async t => {
  let resolver;
  const a = preparar(t, () => new Promise(r => { resolver = r; }));
  const pendente = refreshSession();
  invalidateSession();
  resolver(sucesso('conta-antiga'));
  await assert.rejects(pendente, { code: 'SESSION_CHANGED' });
  assert.equal(a.dados.has('token'), false);
  assert.equal(a.eventos(), 0);
});

test('logout em outra aba invalida renovação em trânsito', async t => {
  let resolver;
  const a = preparar(t, () => new Promise(r => { resolver = r; }));
  const pendente = refreshSession();
  a.dados.set('geste_sessao_revisao', 'logout-outra-aba');
  resolver(sucesso('antigo'));
  await assert.rejects(pendente, { code: 'SESSION_CHANGED' });
  assert.equal(a.dados.has('token'), false);
});

test('resposta da conta antiga não sobrescreve login novo; renovação nova continua compartilhada', async t => {
  const resolvers = [];
  const a = preparar(t, () => new Promise(r => resolvers.push(r)));
  const antiga = refreshSession();
  invalidateSession(); a.dados.set('token', 'novo-login');
  const nova = refreshSession();
  resolvers[0](sucesso('conta-antiga'));
  await assert.rejects(antiga, { code: 'SESSION_CHANGED' });
  assert.equal(a.dados.get('token'), 'novo-login');
  assert.equal(refreshSession(), nova);
  resolvers[1](sucesso('conta-nova'));
  assert.equal(await nova, 'conta-nova');
  assert.equal(a.dados.get('token'), 'conta-nova');
});

test('401 atrasado após logout não inicia renovação nem repete a operação', async t => {
  let resolver, chamadas = 0;
  preparar(t, () => { chamadas++; return new Promise(r => { resolver = r; }); });
  const pendente = apiFetch(`${API_BASE_URL}/pedidos/admin`, { method: 'POST' });
  invalidateSession(); resolver({ status: 401 });
  assert.equal((await pendente).status, 401);
  assert.equal(chamadas, 1);
});

test('sessão atual renova uma vez e repete chamada com o novo bearer', async t => {
  const chamadas = [];
  preparar(t, async (url, init) => {
    chamadas.push({ url, init });
    if (url.endsWith('/auth/refresh')) return sucesso('renovado');
    return { status: chamadas.length === 1 ? 401 : 200 };
  });
  assert.equal((await apiFetch(`${API_BASE_URL}/pedidos/admin`)).status, 200);
  assert.equal(chamadas.length, 3);
  assert.equal(chamadas[2].init.headers.get('Authorization'), 'Bearer renovado');
});
