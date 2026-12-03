/**
 * Divide um valor em partes iguais entre pessoas, em centavos, sem perder nem sobrar centavo:
 * os centavos que não fecham a divisão vão para as primeiras pessoas.
 * Ex.: R$ 100,00 entre 3 → [33,34, 33,33, 33,33].
 */
export function dividirConta(valor, pessoas) {
  const n = Math.floor(Number(pessoas));
  const centavos = Math.round(Number(valor || 0) * 100);
  if (!Number.isFinite(n) || n < 1 || !Number.isFinite(centavos) || centavos <= 0) return [];
  const base = Math.floor(centavos / n), resto = centavos - base * n;
  return Array.from({ length: n }, (_, i) => (base + (i < resto ? 1 : 0)) / 100);
}

/** Resumo para mostrar: "R$ 33,34 para 1 pessoa e R$ 33,33 para 2" ou "R$ 25,00 por pessoa". */
export function resumoDivisao(valor, pessoas, moeda = v => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })) {
  const partes = dividirConta(valor, pessoas);
  if (!partes.length) return "";
  const maior = partes[0], menor = partes[partes.length - 1];
  if (maior === menor) return `${moeda(maior)} por pessoa`;
  const qtdMaior = partes.filter(p => p === maior).length, qtdMenor = partes.length - qtdMaior;
  return `${moeda(maior)} para ${qtdMaior} ${qtdMaior === 1 ? "pessoa" : "pessoas"} e ${moeda(menor)} para ${qtdMenor}`;
}
