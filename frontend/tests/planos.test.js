import test from "node:test";
import assert from "node:assert/strict";
import { PLANOS, permite, equivalenteMensal, economiaAnual, tipoDeMudanca, recursosPerdidos, erroDePlano } from "../src/utils/planos.js";

test("preços e anual de 12 pelo preço de 10", () => {
  const [essencial, gestao, crescimento] = PLANOS;
  assert.deepEqual(PLANOS.map(p => p.mensal), [79.9, 199.9, 299.9]);
  assert.equal(equivalenteMensal(essencial), 66.58);
  assert.equal(equivalenteMensal(gestao), 166.58);
  assert.equal(equivalenteMensal(crescimento), 249.92);
  assert.deepEqual(PLANOS.map(economiaAnual), [159.8, 399.8, 599.8]);
  assert.equal(PLANOS.filter(p => p.recomendado).map(p => p.id).join(), "GESTAO");
});

test("sem resposta do servidor não bloqueia; com resposta segue o servidor", () => {
  assert.equal(permite(null, "MESAS"), true);
  assert.equal(permite({ recursos: { MESAS: false } }, "MESAS"), false);
  assert.equal(permite({ recursos: { MESAS: true } }, "MESAS"), true);
});

test("downgrade lista o que deixa de funcionar", () => {
  assert.equal(tipoDeMudanca("GESTAO", "CRESCIMENTO"), "upgrade");
  assert.equal(tipoDeMudanca("CRESCIMENTO", "ESSENCIAL"), "downgrade");
  const perdidos = recursosPerdidos("CRESCIMENTO", "GESTAO");
  assert.ok(perdidos.some(r => /Fidelidade/.test(r)));
  assert.ok(!perdidos.some(r => /Mesas/.test(r)));
  assert.ok(recursosPerdidos("GESTAO", "ESSENCIAL").some(r => /WhatsApp/.test(r)));
});

test("reconhece a recusa do servidor por plano", () => {
  assert.deepEqual(erroDePlano({ message: "x", details: { codigo: "PLANO", recurso: "MESAS", planoNecessario: "GESTAO" } }), { recurso: "MESAS", planoNecessario: "GESTAO", mensagem: "x" });
  assert.equal(erroDePlano({ message: "Acesso negado", details: {} }), null);
});
