import test from "node:test";
import assert from "node:assert/strict";
import { estoqueBaixo, rotuloEstoque } from "../src/utils/estoqueProduto.js";

test("sem controle de estoque nunca aparece como baixo", () => {
  assert.equal(estoqueBaixo({ controlarEstoque: false, estoque: 0, estoqueMinimo: 5 }), false);
  assert.equal(rotuloEstoque({ controlarEstoque: false, estoque: 0 }), null);
});

test("produto simples: baixo quando chega no aviso", () => {
  assert.equal(estoqueBaixo({ controlarEstoque: true, estoque: 6, estoqueMinimo: 5 }), false);
  assert.equal(estoqueBaixo({ controlarEstoque: true, estoque: 5, estoqueMinimo: 5 }), true);
  assert.equal(rotuloEstoque({ controlarEstoque: true, estoque: 5, estoqueMinimo: 5 }), "Estoque baixo");
  assert.equal(rotuloEstoque({ controlarEstoque: true, estoque: 9, estoqueMinimo: 5 }), "Estoque controlado");
});

test("sem aviso definido, só o zerado conta", () => {
  assert.equal(estoqueBaixo({ controlarEstoque: true, estoque: 1, estoqueMinimo: null }), false);
  assert.equal(estoqueBaixo({ controlarEstoque: true, estoque: 0, estoqueMinimo: null }), true);
  assert.equal(rotuloEstoque({ controlarEstoque: true, estoque: 0 }), "Esgotado");
});

test("com variações, olha cada variação", () => {
  const produto = { controlarEstoque: true, estoque: null, estoqueMinimo: 2, variacoes: [{ estoque: 10 }, { estoque: 0 }] };
  assert.equal(estoqueBaixo(produto), true);
  assert.equal(rotuloEstoque(produto), "Variação esgotada");
  assert.equal(estoqueBaixo({ ...produto, variacoes: [{ estoque: 10 }, { estoque: 3 }] }), false);
});
