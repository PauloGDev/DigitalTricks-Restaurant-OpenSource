import test from "node:test";
import assert from "node:assert/strict";
import { responderPergunta, normalizar } from "../src/components/dashboard/analytics/analyticsPergunta.js";

const data = {
  resumo: { vendas: 1500, ticket: 50, pedidosComVenda: 30, pedidos: 40, concluidos: 30, cancelados: 4, cancelamento: 10, descontos: 20, frete: 60,
    preparo: { amostra: 20, media: 18, mediana: 16, p90: 30 }, entrega: { amostra: 0 } },
  anterior: { vendas: 1000, ticket: 40, concluidos: 25 },
  produtos: [{ nome: "X-Burger", receita: 900, quantidade: 30, participacao: 60 }, { nome: "Suco", receita: 30, quantidade: 5, participacao: 2 }],
  cancelamentos: [{ nome: "Cliente desistiu", pedidos: 3 }],
  calor: [{ dia: 5, hora: 20, pedidos: 9 }, { dia: 1, hora: 12, pedidos: 2 }],
  estoque: [{ nome: "Coca", situacao: "Sem saldo" }, { nome: "Pão", situacao: "Disponível" }],
  inteligencia: { previsao: { disponivel: false, motivo: "Ainda não há 4 semanas de histórico." } },
};
const filtros = { inicio: "2026-11-01", fim: "2026-11-30" };

test("normaliza acentos e caixa", () => {
  assert.equal(normalizar("  Previsão   AMANHÃ "), "previsao amanha");
});

test("responde vendas com a variação e aponta a origem", () => {
  const r = responderPergunta("Quanto eu vendi?", data, filtros);
  assert.equal(r.ok, true);
  assert.equal(r.id, "vendas");
  assert.match(r.resposta, /1\.500,00/);
  assert.match(r.detalhe, /\+50%/);
  assert.equal(r.fonte.aba, "visao");
  assert.equal(r.periodo, "01/11/2026 a 30/11/2026");
});

test("produto mais vendido e menos vendido", () => {
  assert.match(responderPergunta("qual o produto mais vendido", data, filtros).resposta, /X-Burger/);
  assert.match(responderPergunta("o que vende pouco?", data, filtros).resposta, /Suco/);
});

test("cancelamento leva o filtro de cancelados ao relatório de origem", () => {
  const r = responderPergunta("Por que tantos cancelamentos?", data, filtros);
  assert.deepEqual(r.filtros, { status: "CANCELADO" });
  assert.match(r.resposta, /Cliente desistiu/);
});

test("horário de pico usa o mapa de calor", () => {
  const r = responderPergunta("qual o horário de pico", data, filtros);
  assert.match(r.resposta, /sexta às 20h/);
  assert.deepEqual(r.filtros, { diaSemana: "5", hora: "20" });
});

test("sem base, diz o que falta em vez de inventar", () => {
  const lucro = responderPergunta("qual foi meu lucro?", data, filtros);
  assert.equal(lucro.semDados, true);
  assert.doesNotMatch(lucro.resposta, /R\$/);
  const prev = responderPergunta("quanto vou vender amanhã?", data, filtros);
  assert.equal(prev.semDados, true);
  assert.match(prev.resposta, /4 semanas/);
  assert.equal(responderPergunta("quanto tempo leva a entrega?", data, filtros).semDados, true);
});

test("pergunta desconhecida devolve sugestões", () => {
  const r = responderPergunta("qual a cor do céu", data, filtros);
  assert.equal(r.ok, false);
  assert.ok(r.sugestoes.length > 0);
});

test("estoque conta sem saldo", () => {
  assert.match(responderPergunta("o que esgotou?", data, filtros).resposta, /1 sem saldo \(Coca\)/);
});
