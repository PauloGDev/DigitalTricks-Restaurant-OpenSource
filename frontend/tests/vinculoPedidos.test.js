import test from "node:test";
import assert from "node:assert/strict";
import { marcarVinculoTentado, pendentesDeVinculo } from "../src/utils/retornoLogin.js";

test("só apresenta à conta os pedidos ainda não tentados por ela", () => {
  const pedidos = [{ id: 1, codigo: "a" }, { id: 2, codigo: "b", vinculoTentado: ["7"] }, { id: 3 }];
  assert.deepEqual(pendentesDeVinculo(pedidos, 7).map(p => p.id), [1]);
  assert.deepEqual(pendentesDeVinculo(pedidos, 8).map(p => p.id), [1, 2]);
  const marcados = marcarVinculoTentado(pedidos, [1], 7);
  assert.deepEqual(pendentesDeVinculo(marcados, 7), []);
  assert.deepEqual(marcados[1].vinculoTentado, ["7"]);
});
