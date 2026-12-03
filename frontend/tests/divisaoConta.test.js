import test from "node:test";
import assert from "node:assert/strict";
import { dividirConta, resumoDivisao } from "../src/utils/divisaoConta.js";

const brl = v => `R$ ${v.toFixed(2)}`;

test("divide em partes iguais sem perder centavos", () => {
  assert.deepEqual(dividirConta(100, 3), [33.34, 33.33, 33.33]);
  assert.equal(dividirConta(100, 3).reduce((a, b) => a + b, 0).toFixed(2), "100.00");
  assert.deepEqual(dividirConta(36.4, 2), [18.2, 18.2]);
  assert.deepEqual(dividirConta(0.05, 3), [0.02, 0.02, 0.01]);
});

test("entradas inválidas não dividem", () => {
  assert.deepEqual(dividirConta(50, 0), []);
  assert.deepEqual(dividirConta(0, 4), []);
  assert.deepEqual(dividirConta("abc", 2), []);
});

test("resumo da divisão", () => {
  assert.equal(resumoDivisao(100, 4, brl), "R$ 25.00 por pessoa");
  assert.equal(resumoDivisao(100, 3, brl), "R$ 33.34 para 1 pessoa e R$ 33.33 para 2");
  assert.equal(resumoDivisao(0, 3, brl), "");
});
