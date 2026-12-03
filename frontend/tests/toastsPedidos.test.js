import test from 'node:test';
import assert from 'node:assert/strict';
import { criarToastsPedidos } from '../src/utils/toastsPedidos.js';
import { avisoDePedido } from '../src/utils/notificacoesPainel.js';

function ambiente() {
  const tela = new Map();
  const tarefas = new Map();
  let agora = 0, proximo = 0;
  const toast = (texto, opcoes) => tela.set(opcoes.toastId, { texto, ...opcoes });
  toast.update = (id, opcoes) => tela.set(id, { ...tela.get(id), ...opcoes, texto: opcoes.render });
  toast.dismiss = id => { const atual = tela.get(id); tela.delete(id); atual?.onClose(); };
  const controle = criarToastsPedidos(toast, {
    agendar(fn, ms) { const id = ++proximo; tarefas.set(id, { fn, quando: agora + ms }); return id; },
    cancelar(id) { tarefas.delete(id); },
  });
  const avancar = ms => {
    agora += ms;
    for (const [id, tarefa] of [...tarefas]) if (tarefa.quando <= agora) { tarefas.delete(id); tarefa.fn(); }
  };
  const adicionar = (pedidoId, tipo = 'ATRASO_PREPARO') => controle.adicionar(avisoDePedido({ pedidoId, tipo }));
  return { controle, tela, tarefas, avancar, adicionar, toast };
}

test('um ou dois pedidos ficam individuais; três viram um resumo e o quarto atualiza a contagem', () => {
  const a = ambiente();
  a.adicionar(1); a.avancar(150);
  assert.equal(a.tela.size, 1);
  a.adicionar(2); a.avancar(150);
  assert.equal(a.tela.size, 2);
  a.adicionar(3); a.avancar(150);
  assert.deepEqual([...a.tela.values()].map(x => x.texto), ['3 pedidos atrasados no preparo']);
  a.adicionar(4); a.avancar(150);
  assert.deepEqual([...a.tela.values()].map(x => x.texto), ['4 pedidos atrasados no preparo']);
});

test('uma rajada aparece já agrupada e situações diferentes não são misturadas', () => {
  const a = ambiente();
  for (let id = 1; id <= 3; id++) a.adicionar(id, 'ATRASO_ENTREGA');
  a.adicionar(4, 'ATRASO_ACEITE'); a.adicionar(5, 'NOVO'); a.adicionar(6, 'NOVO');
  assert.equal(a.tela.size, 0);
  a.avancar(150);
  assert.deepEqual([...a.tela.values()].map(x => x.texto), ['3 pedidos atrasados na entrega', '3 pedidos aguardando aceite']);
});

test('eventos repetidos do mesmo pedido não aumentam a contagem', () => {
  const a = ambiente();
  a.adicionar(1); a.adicionar('1'); a.adicionar(2); a.avancar(150);
  assert.equal(a.tela.size, 2);
  a.adicionar(3); a.avancar(150);
  assert.equal([...a.tela.values()][0].texto, '3 pedidos atrasados no preparo');
});

test('mudança de etapa remove aviso antigo e desfaz o grupo quando restam dois', () => {
  const a = ambiente();
  [1, 2, 3].forEach(id => a.adicionar(id)); a.avancar(150);
  a.controle.atualizarPedido(1, 'EM_PREPARO');
  assert.equal(a.tela.size, 1);
  a.controle.atualizarPedido(1, 'PRONTO');
  assert.equal(a.tela.size, 2);
  assert.ok([...a.tela.values()].every(x => !x.texto.includes('#1')));
  a.adicionar(1, 'ATRASO_ENTREGA'); a.avancar(150);
  assert.equal(a.tela.size, 3);
});

test('fechar o resumo não ressuscita os pedidos quando chega um novo aviso', () => {
  const a = ambiente();
  [1, 2, 3].forEach(id => a.adicionar(id)); a.avancar(150);
  a.toast.dismiss([...a.tela.keys()][0]);
  a.adicionar(4); a.avancar(150);
  assert.deepEqual([...a.tela.values()].map(x => x.texto), ['Pedido #4 atrasado no preparo']);
});

test('avisos expiram e limpar a sessão cancela inclusive o lote ainda não exibido', () => {
  const a = ambiente();
  [1, 2, 3].forEach(id => a.adicionar(id)); a.avancar(150); a.avancar(8000);
  assert.equal(a.tela.size, 0);
  a.adicionar(4); a.controle.limpar(); a.avancar(10000);
  assert.equal(a.tela.size, 0);
  assert.equal(a.tarefas.size, 0);
});

test('pagamentos não entram no resumo nem perdem sua instrução individual', () => {
  const a = ambiente();
  assert.equal(a.adicionar(1, 'PAGAMENTO_ESTORNADO'), false);
  a.avancar(150); assert.equal(a.tela.size, 0);
});

test('retorno aos avisos individuais usa IDs novos enquanto os anteriores ainda saem da tela', () => {
  const a = ambiente();
  a.adicionar(1); a.adicionar(2); a.avancar(150);
  const antigos = [...a.tela.keys()];
  a.adicionar(3); a.avancar(150);
  a.controle.atualizarPedido(3, 'PRONTO');
  assert.equal(a.tela.size, 2);
  assert.ok([...a.tela.keys()].every(id => !antigos.includes(id)));
  assert.ok([...a.tela.values()].every(item => item.delay === 0));
});
