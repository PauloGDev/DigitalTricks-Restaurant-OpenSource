// Consulta guiada em linguagem natural: entende a pergunta, responde só com indicadores que o servidor
// já devolveu para este recorte (e que a pessoa tem permissão de ver) e aponta a aba de origem.
// Nunca estima números que o sistema não tem: nesses casos diz o que falta.

const brl = v => v == null ? '—' : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const num = v => v == null ? '—' : Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
const dia = iso => iso ? String(iso).split('-').reverse().join('/') : '—';
const DIAS = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];

export function normalizar(texto) {
  return String(texto || '').toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
}

function variacao(atual, antes) {
  if (atual == null || antes == null || Number(antes) === 0) return null;
  const v = (Number(atual) - Number(antes)) / Math.abs(Number(antes)) * 100;
  return `${v >= 0 ? '+' : ''}${num(v)}% contra o período anterior`;
}

/** Cada regra: palavras que ativam, aba de origem e como responder com os dados do recorte. */
const REGRAS = [
  { id: 'sem-custo', teste: /\b(lucro|margem|cmv|custo|rentab)/, aba: 'financeiro', rotulo: 'Financeiro · dados que faltam',
    responder: () => ({ semDados: true, resposta: 'Lucro, margem e CMV dependem do custo histórico de cada produto e das despesas, que o sistema ainda não registra. Não há como responder sem inventar números.' }) },
  { id: 'sem-funil', teste: /\b(visita|acesso|conversao|funil|abandono|carrinho)/, aba: 'marketing', rotulo: 'Marketing · dados que faltam',
    responder: () => ({ semDados: true, resposta: 'Visitas, carrinho e conversão dependem de eventos de navegação que ainda não são registrados. Só os pedidos concluídos estão disponíveis.' }) },
  { id: 'producao', teste: /\b(produzir|preparar|producao|quanto fazer)/, aba: 'operacao', rotulo: 'Operação · Cozinha · Sugestão de produção',
    responder: d => {
      const s = d.inteligencia?.sugestoes;
      if (!s?.producao?.length) return { semDados: true, resposta: 'Ainda não há 4 semanas de vendas do mesmo dia da semana para sugerir produção.' };
      const top = s.producao.slice(0, 3).map(p => `${p.nome}: ${p.sugerido}`).join('; ');
      return { resposta: `Para ${s.diaSemana} (${dia(s.dia)}), sugestão de produção: ${top}.`, detalhe: s.regra };
    } },
  { id: 'repor', teste: /\b(repor|reposicao|comprar|compra)/, aba: 'estoque', rotulo: 'Estoque e compras · Sugestão de reposição',
    responder: d => {
      const r = d.inteligencia?.sugestoes?.reposicao || [];
      if (!r.length) return { resposta: 'Nenhum produto com controle de estoque precisa de reposição para os próximos 7 dias, pelo ritmo de vendas atual.' };
      return { resposta: `Repor: ${r.slice(0, 3).map(p => `${p.nome} (${p.repor} un.)`).join('; ')}${r.length > 3 ? ` e mais ${r.length - 3}` : ''}.`, detalhe: d.inteligencia.sugestoes.regra };
    } },
  { id: 'previsao', teste: /\b(previsao|prever|amanha|proxim|vai vender|esperad)/, aba: 'visao', rotulo: 'Visão geral · Previsão',
    responder: d => {
      const p = d.inteligencia?.previsao;
      if (!p?.disponivel) return { semDados: true, resposta: p?.motivo || 'Previsão indisponível para este restaurante.' };
      const alvo = /amanha/.test(d.__pergunta) ? p.dias[1] : p.dias.find(x => x.vendas != null);
      if (!alvo || alvo.vendas == null) return { semDados: true, resposta: 'Não há histórico suficiente desse dia da semana para prever.' };
      return { resposta: `Previsão para ${alvo.diaSemana} (${dia(alvo.dia)}): cerca de ${brl(alvo.vendas)} em vendas (faixa provável ${brl(alvo.vendasMin)} a ${brl(alvo.vendasMax)}) e ${num(alvo.pedidos)} pedidos.`, detalhe: p.metodo };
    } },
  { id: 'esgotado', teste: /\b(estoque|esgot|acabou|sem saldo|falt)/, aba: 'estoque', rotulo: 'Estoque e compras',
    responder: d => {
      const lista = d.estoque || [];
      if (!lista.length) return { semDados: true, resposta: 'Nenhum produto está com controle de estoque ligado. Ative em Produtos para acompanhar saldo.' };
      const sem = lista.filter(e => e.situacao === 'Sem saldo'), baixo = lista.filter(e => e.situacao === 'Abaixo do mínimo');
      return { resposta: `${sem.length} sem saldo${sem.length ? ` (${sem.slice(0, 3).map(e => e.nome).join(', ')})` : ''} e ${baixo.length} abaixo do mínimo, entre ${lista.length} produtos controlados.` };
    } },
  { id: 'menos-vendido', teste: /\b(menos vendid|pior|vende pouco|encalh)/, aba: 'cardapio', rotulo: 'Cardápio · Curva ABC',
    responder: d => {
      const p = d.produtos || [];
      if (!p.length) return { semDados: true, resposta: 'Não há vendas concluídas neste recorte.' };
      const x = p[p.length - 1];
      return { resposta: `Entre os produtos vendidos, ${x.nome} teve a menor venda atribuída: ${brl(x.receita)} (${num(x.quantidade)} unidades). Produtos sem nenhuma venda não aparecem nesta lista.` };
    } },
  { id: 'mais-vendido', teste: /\b(mais vendid|campea|top|melhor produto|carro.chefe|protagonista)/, aba: 'cardapio', rotulo: 'Cardápio · Curva ABC',
    responder: d => {
      const p = d.produtos || [];
      if (!p.length) return { semDados: true, resposta: 'Não há vendas concluídas neste recorte.' };
      return { resposta: `${p[0].nome} lidera com ${brl(p[0].receita)} em vendas atribuídas (${num(p[0].quantidade)} unidades, ${num(p[0].participacao)}% do total).` };
    } },
  { id: 'ticket', teste: /\b(ticket|gasto medio|valor medio)/, aba: 'visao', rotulo: 'Visão geral · Ticket médio',
    responder: d => ({ resposta: `Ticket médio de ${brl(d.resumo.ticket)} em ${num(d.resumo.pedidosComVenda)} pedidos com venda.`, detalhe: variacao(d.resumo.ticket, d.anterior?.ticket) }) },
  { id: 'cancelamento', teste: /\b(cancel)/, aba: 'vendas', rotulo: 'Vendas e pedidos · Motivos de cancelamento',
    responder: d => {
      const motivo = (d.cancelamentos || [])[0];
      return { resposta: `${num(d.resumo.cancelamento)}% de cancelamento: ${num(d.resumo.cancelados)} de ${num(d.resumo.pedidos)} pedidos.${motivo ? ` Motivo mais comum: ${motivo.nome} (${num(motivo.pedidos)}).` : ''}`, detalhe: variacao(d.resumo.cancelamento, d.anterior?.cancelamento), filtros: { status: 'CANCELADO' } };
    } },
  { id: 'preparo', teste: /\b(preparo|cozinha|demor|tempo de)/, aba: 'operacao', rotulo: 'Operação · Cozinha',
    responder: d => {
      const t = d.resumo.preparo || {};
      if (!t.amostra) return { semDados: true, resposta: 'Nenhum pedido do recorte tem início e fim de preparo registrados.' };
      return { resposta: `Preparo médio de ${num(t.media)} min (mediana ${num(t.mediana)}, 1 em cada 10 passa de ${num(t.p90)} min), em ${num(t.amostra)} pedidos com registro.` };
    } },
  { id: 'entrega', teste: /\b(entrega|rota|motoboy|entregador)/, aba: 'operacao', rotulo: 'Operação · Delivery e retirada',
    responder: d => {
      const t = d.resumo.entrega || {};
      if (!t.amostra) return { semDados: true, resposta: 'Nenhuma entrega do recorte tem saída e chegada registradas.' };
      return { resposta: `Entregas levam em média ${num(t.media)} min em rota (1 em cada 10 passa de ${num(t.p90)} min), em ${num(t.amostra)} entregas com registro.` };
    } },
  { id: 'pagamento', teste: /\b(pagamento|pix|cartao|dinheiro|forma de pag)/, aba: 'financeiro', rotulo: 'Financeiro · Formas de pagamento',
    responder: d => {
      const p = [...(d.pagamentos || [])].sort((a, b) => Number(b.vendas) - Number(a.vendas));
      if (!p.length) return { semDados: true, resposta: 'Não há pedidos neste recorte.' };
      return { resposta: `Forma com mais vendas: ${String(p[0].nome).replaceAll('_', ' ')} (${brl(p[0].vendas)} em ${num(p[0].pedidos)} pedidos).` };
    } },
  { id: 'modalidade', teste: /\b(delivery|retirada|mesa|salao|modalidade|canal)/, aba: 'vendas', rotulo: 'Vendas e pedidos · Modalidades',
    responder: d => {
      const m = d.modalidades || [];
      if (!m.length) return { semDados: true, resposta: 'Não há pedidos neste recorte.' };
      return { resposta: m.map(x => `${String(x.nome).replaceAll('_', ' ').toLocaleLowerCase('pt-BR')}: ${brl(x.vendas)} (${num(x.pedidos)} pedidos)`).join('; ') + '.' };
    } },
  { id: 'clientes', teste: /\b(cliente|recorrent|fiel|novos)/, aba: 'clientes', rotulo: 'Clientes',
    responder: d => ({ resposta: `${num(d.clientes?.novos)} clientes novos e ${num(d.clientes?.recorrentes)} recorrentes, entre ${num(d.clientes?.identificados)} identificados. ${num(d.clientes?.cobertura)}% dos pedidos têm cliente identificado.` }) },
  { id: 'pico', teste: /\b(horario|pico|hora|movimento|dia da semana)/, aba: 'vendas', rotulo: 'Vendas e pedidos · Mapa de calor',
    responder: d => {
      const c = [...(d.calor || [])].sort((a, b) => b.pedidos - a.pedidos)[0];
      if (!c?.pedidos) return { semDados: true, resposta: 'Não há pedidos neste recorte.' };
      return { resposta: `O horário com mais pedidos foi ${DIAS[c.dia - 1]} às ${c.hora}h (${num(c.pedidos)} pedidos no recorte).`, filtros: { diaSemana: String(c.dia), hora: String(c.hora) } };
    } },
  { id: 'desconto', teste: /\b(desconto|cupom|cupons|promo)/, aba: 'vendas', rotulo: 'Vendas e pedidos · Cupons',
    responder: d => {
      const c = (d.cupons || []).filter(x => x.nome !== 'Sem cupom')[0];
      return { resposta: `${brl(d.resumo.descontos)} em descontos concedidos.${c ? ` Cupom mais usado: ${c.nome} (${num(c.pedidos)} pedidos).` : ' Nenhum cupom usado no recorte.'}` };
    } },
  { id: 'frete', teste: /\b(frete|taxa de entrega)/, aba: 'financeiro', rotulo: 'Financeiro',
    responder: d => ({ resposta: `${brl(d.resumo.frete)} de frete nas vendas, apresentado separado da venda de produtos.` }) },
  { id: 'pedidos', teste: /\b(pedido|quantos)/, aba: 'vendas', rotulo: 'Vendas e pedidos',
    responder: d => ({ resposta: `${num(d.resumo.pedidos)} pedidos criados, ${num(d.resumo.concluidos)} concluídos (entregues ou retirados).`, detalhe: variacao(d.resumo.concluidos, d.anterior?.concluidos) }) },
  { id: 'vendas', teste: /\b(venda|vendeu|vendi|fatur|receita|ganhei|ganhamos)/, aba: 'visao', rotulo: 'Visão geral · Vendas de produtos',
    responder: d => ({ resposta: `${brl(d.resumo.vendas)} em vendas de produtos (itens menos descontos e estornos).`, detalhe: variacao(d.resumo.vendas, d.anterior?.vendas) }) },
];

export const EXEMPLOS = ['Quanto vendi?', 'Qual o produto mais vendido?', 'Por que tantos cancelamentos?', 'Quanto devo produzir amanhã?', 'O que preciso repor?', 'Qual o horário de pico?'];

/**
 * @returns {{ok:boolean, id?:string, resposta:string, detalhe?:string, semDados?:boolean, fonte?:{aba:string, rotulo:string}, periodo?:string, filtros?:object, sugestoes?:string[]}}
 */
export function responderPergunta(texto, data, filtros = {}) {
  const pergunta = normalizar(texto);
  if (pergunta.length < 3) return { ok: false, resposta: 'Escreva a pergunta com um pouco mais de detalhe.', sugestoes: EXEMPLOS };
  if (!data?.resumo) return { ok: false, resposta: 'Os dados ainda estão carregando.', sugestoes: [] };
  const regra = REGRAS.find(r => r.teste.test(pergunta));
  if (!regra) return { ok: false, resposta: 'Ainda não sei responder isso com os dados do painel. Tente uma das perguntas abaixo.', sugestoes: EXEMPLOS };
  const r = regra.responder({ ...data, __pergunta: pergunta });
  const periodo = filtros.inicio && filtros.fim ? (filtros.inicio === filtros.fim ? dia(filtros.inicio) : `${dia(filtros.inicio)} a ${dia(filtros.fim)}`) : '';
  return { ok: true, id: regra.id, ...r, fonte: { aba: regra.aba, rotulo: regra.rotulo }, periodo };
}
