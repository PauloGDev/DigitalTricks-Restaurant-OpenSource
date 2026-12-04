export const brl = value => value == null ? '—' : Number(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const number = value => value == null ? '—' : Number(value).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
export const moneyKeys = new Set(['vendasComCusto','cmv','resultadoIngredientes','custoCancelamentos','vendas','bruto','descontos','estornos','receita','precoMedio','ticket','total','frete','desconto','pendente','recebimentosRegistrados']);
export const labels = { cmv:'CMV de ingredientes', vendasComCusto:'Vendas com custo completo', resultadoIngredientes:'Resultado após ingredientes', margemIngredientes:'Margem após ingredientes (%)', coberturaCusto:'Cobertura de custos (%)', itensComCusto:'Itens com custo completo', custoCancelamentos:'Ingredientes em cancelamentos/estornos', id:'Pedido', nome:'Nome', dia:'Dia', vendas:'Vendas de produtos', pedidos:'Pedidos', concluidos:'Concluídos', pedidosComVenda:'Pedidos com venda', bruto:'Produtos brutos', descontos:'Descontos', desconto:'Desconto', estornos:'Estornos integrais', ticket:'Ticket médio', cancelados:'Cancelados', cancelamento:'Cancelamento (%)', itens:'Itens', frete:'Frete', total:'Total do pedido', receita:'Vendas atribuídas', quantidade:'Quantidade', categoria:'Categoria atual', variacao:'Variação', abc:'Curva ABC', participacao:'Participação (%)', precoMedio:'Preço médio realizado', margem:'Margem', produtoId:'Produto', data:'Criado em', unidade:'Unidade', status:'Situação', modalidade:'Modalidade', pagamento:'Forma de pagamento', statusPagamento:'Situação do pagamento', cupom:'Cupom', cliente:'Cliente', agendado:'Agendado', mesa:'Mesa', bairro:'Bairro', motivo:'Motivo', combinacao:'Combinação', recenciaDias:'Recência (dias)', primeira:'Primeira compra', ultima:'Última compra no recorte', tipo:'Perfil', segmento:'Segmento', estoque:'Saldo atual', minimo:'Mínimo', vendidos:'Vendidos no recorte', coberturaDias:'Cobertura estimada (dias)', situacao:'Situação', variacoes:'Tem variações', idadeMin:'Tempo (min)', origemTempo:'Base do tempo', abertaEm:'Aberta em', contaSolicitada:'Conta solicitada', esperado:'Esperado', sugerido:'Sugerido', amostra:'Semanas na base', consumo7Dias:'Consumo em 7 dias', repor:'Repor', saldo:'Saldo atual', origem:'Origem operacional', aquisicao:'Aquisição', recebimentosRegistrados:'Pagamentos aprovados', pendente:'Pagamento não aprovado' };
export function display(value, key) {
  if (value == null) return '—';
  if (moneyKeys.has(key)) return brl(value);
  if (typeof value === 'boolean') return value ? 'Sim' : 'Não';
  if (typeof value === 'number') return number(value);
  if (['data','primeira','ultima','abertaEm'].includes(key)) return new Date(value).toLocaleString('pt-BR', { dateStyle:'short', timeStyle:'short' });
  if (key === 'dia') return String(value).split('-').reverse().join('/');
  return String(value).replaceAll('_',' ');
}
export function delta(current, previous) { return current == null || previous == null || Number(previous) === 0 ? null : (Number(current) - Number(previous)) / Math.abs(Number(previous)) * 100; }
export function tableRows(rows, search, sort, direction) {
  const query = search.trim().toLocaleLowerCase('pt-BR');
  return rows.filter(row => !query || Object.values(row).some(v => typeof v !== 'object' && String(v ?? '').toLocaleLowerCase('pt-BR').includes(query)))
    .sort((a,b) => { const x=a[sort], y=b[sort]; if(x == null)return y == null ? 0 : 1;if(y == null)return -1;return (typeof x === 'number' && typeof y === 'number' ? x-y : String(x).localeCompare(String(y),'pt-BR',{numeric:true})) * direction; });
}
export const sections = [['visao','Visão geral'],['vendas','Vendas e pedidos'],['cardapio','Cardápio'],['financeiro','Financeiro'],['clientes','Clientes'],['marketing','Marketing'],['operacao','Operação'],['estoque','Estoque e compras'],['unidades','Unidades'],['relatorios','Relatórios']];
export const cardDefs = [['vendas','Vendas de produtos','Itens menos descontos e estornos'],['concluidos','Pedidos concluídos','Entregues ou retirados'],['ticket','Ticket médio','Mesmo conjunto de vendas'],['cancelamento','Cancelamento','Sobre pedidos criados no recorte'],['preparo','Preparo médio','Somente etapas com registros'],['clientes','Clientes recorrentes','Somente contas identificadas'],['frete','Frete nas vendas','Separado da venda de produtos'],['margem','Margem de contribuição','Aguardando custos históricos']];
export function period(days, now = new Date()) {
  const today = new Intl.DateTimeFormat('en-CA',{timeZone:'America/Fortaleza',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
  const start = new Date(`${today}T12:00:00Z`);start.setUTCDate(start.getUTCDate()-days+1);
  return { inicio:start.toISOString().slice(0,10), fim:today };
}
