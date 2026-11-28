import test from 'node:test';
import assert from 'node:assert/strict';
import { segundosDeEspera, formatarEspera, novosNaFila, estaAtrasado } from '../src/components/dashboard/pedidos/cozinhaWorkflow.js';

test('espera usa duração do servidor e avança sem depender de fuso ou relógio sincronizado', () => {
  assert.equal(segundosDeEspera({ esperaSegundos: 120 }, 1000, 62000), 181);
  assert.equal(segundosDeEspera({ esperaSegundos: 120 }, 1000, 0), 120);
  assert.equal(segundosDeEspera({ esperaSegundos: -10 }, 1000, 1000), 0);
});
test('atraso respeita o limite escolhido, inclusive na fronteira', () => {
  assert.equal(estaAtrasado(1799, 30), false);
  assert.equal(estaAtrasado(1800, 30), true);
  assert.equal(estaAtrasado(1800, 45), false);
});
test('som apenas para chegadas, não para primeira carga, conclusão ou reordenação', () => {
  assert.deepEqual(novosNaFila(null, [{ id: 1 }]), []);
  assert.deepEqual(novosNaFila([{ id: 1 }, { id: 2 }], [{ id: 2 }]), []);
  assert.deepEqual(novosNaFila([{ id: 1 }, { id: 2 }], [{ id: 2 }, { id: 1 }]), []);
  assert.deepEqual(novosNaFila([{ id: 2 }], [{ id: 2 }, { id: 3 }]), [{ id: 3 }]);
  assert.deepEqual(novosNaFila([], [{ id: 4 }]), [{ id: 4 }]);
});
test('tempo continua legível após uma hora e não volta a zero', () => {
  assert.equal(formatarEspera(59), 'Menos de 1 min');
  assert.equal(formatarEspera(60), '1 min');
  assert.equal(formatarEspera(3660), '1h 01min');
  assert.equal(formatarEspera(90000), '25h 00min');
});
