// Controle de estoque do produto: com o controle ligado, cada pedido baixa o estoque
// (da variação, quando o produto tem variações) e o sino avisa quando chega no mínimo.

const numero = valor => (valor === null || valor === undefined || valor === "" ? null : Number(valor));

/** Estoques que contam: os das variações ou o do próprio produto. */
function estoquesDe(produto) {
  const variacoes = Array.isArray(produto?.variacoes) ? produto.variacoes : [];
  const lista = variacoes.length ? variacoes.map(v => numero(v?.estoque)) : [numero(produto?.estoque)];
  return lista.filter(n => n !== null && !Number.isNaN(n));
}

/** Produto com controle ligado e algum estoque no aviso (ou zerado). Sem aviso definido, só o zerado conta. */
export function estoqueBaixo(produto) {
  if (!produto?.controlarEstoque) return false;
  const minimo = numero(produto.estoqueMinimo) ?? 0;
  return estoquesDe(produto).some(n => n <= minimo);
}

/** Rótulo curto para o cartão do produto no painel. */
export function rotuloEstoque(produto) {
  if (!produto?.controlarEstoque) return null;
  if (estoquesDe(produto).some(n => n <= 0)) {
    return produto?.variacoes?.length ? "Variação esgotada" : "Esgotado";
  }
  return estoqueBaixo(produto) ? "Estoque baixo" : "Estoque controlado";
}
