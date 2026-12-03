import { useCallback, useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { AlertTriangle, ArrowUpRight, Lock, Download, X, CalendarClock, Target, Sparkles } from 'lucide-react';
import { apiFetch } from '../../../context/http';
import { Panel, DataTable } from './Analytics360UI';
import { brl, number, display } from './analytics360Utils';
import { responderPergunta, EXEMPLOS } from './analyticsPergunta';
import { RECURSOS, nomePlano, abrirPlanos } from '../../../utils/planos.js';

const auth = () => ({ Authorization: `Bearer ${localStorage.getItem('token')}` });
const dia = iso => iso ? String(iso).split('-').reverse().join('/') : '—';
const quando = v => v ? new Date(v).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—';
const NOMES_ALERTA = { queda_vendas: 'Queda de vendas', cancelamento: 'Cancelamentos', ticket: 'Queda do ticket médio', preparo: 'Preparo demorando (min)', entrega: 'Entrega demorando (min)', ruptura: 'Produtos sem estoque', anomalia: 'Dias fora do padrão', dados: 'Registros incompletos (%)' };
const UNIDADE_LIMITE = { queda_vendas: '% de queda', cancelamento: '% de cancelamento', ticket: '% de queda', preparo: 'minutos (90º percentil)', entrega: 'minutos (90º percentil)', ruptura: 'produtos', anomalia: 'dias', dados: '% sem registro' };
const INDICADORES = { vendas: 'Vendas de produtos (R$)', concluidos: 'Pedidos concluídos', ticket: 'Ticket médio (R$)', cancelamento: 'Cancelamento máximo (%)', preparo: 'Preparo médio máximo (min)' };

/** Aviso dentro do Analytics quando o bloco é de outro plano. */
export function Bloqueio({ recurso, titulo }) {
  const r = RECURSOS[recurso];
  return <Panel title={titulo || r?.nome} detail={`Disponível no plano ${nomePlano(r?.minimo)}.`}><p className="a360-footnote"><Lock size={14} aria-hidden="true"/> Mude de plano para ver este bloco. Nenhum dado é apagado ao trocar de plano.</p><button type="button" className="dw-button" onClick={abrirPlanos}>Ver planos</button></Panel>;
}
Bloqueio.propTypes = { recurso: PropTypes.string.isRequired, titulo: PropTypes.string };

export function AlertasPanel({ alertas, onInvestigar, onConfigurar }) {
  return <Panel title="O que merece atenção" detail="Alertas sobre este recorte, com evidência, impacto e onde investigar. Limites e amostra mínima são configuráveis.">
    {!alertas.length && <p className="a360-empty">Nenhum alerta ativo neste recorte.</p>}
    {alertas.map(a => <div key={a.tipo} className="a360-insight">
      <span className="a360-badge">{a.severidade === 'alta' ? 'Investigar agora' : 'Acompanhar'}</span>
      <h4><AlertTriangle size={16} aria-hidden="true"/> {a.titulo}</h4>
      <p>{a.evidencia}</p>
      <p className="a360-footnote"><b>Impacto:</b> {a.impacto} · <b>Período:</b> {a.periodo}</p>
      <button type="button" className="a360-link" onClick={() => onInvestigar(a.caminho)}>Investigar <ArrowUpRight size={15}/></button>
    </div>)}
    <button type="button" className="a360-link" onClick={onConfigurar}>Configurar alertas</button>
  </Panel>;
}
AlertasPanel.propTypes = { alertas: PropTypes.array.isRequired, onInvestigar: PropTypes.func.isRequired, onConfigurar: PropTypes.func.isRequired };

export function MetasPanel({ metas, onConfigurar }) {
  return <Panel title="Metas" detail="Metas por indicador, período e modalidade. Metas diárias de vendas e pedidos são multiplicadas pelos dias do recorte.">
    {!metas.length && <p className="a360-empty">Nenhuma meta definida.</p>}
    {metas.map((m, i) => {
      const dinheiro = m.indicador === 'vendas' || m.indicador === 'ticket';
      const fmt = v => v == null ? '—' : dinheiro ? brl(v) : `${number(v)}${m.indicador === 'cancelamento' ? '%' : m.indicador === 'preparo' ? ' min' : ''}`;
      return <div key={i} className="a360-goal"><Target size={18} aria-hidden="true"/><div>
        <h4>{INDICADORES[m.indicador] || m.indicador}{m.modalidade ? ` · ${display(m.modalidade)}` : ''}</h4>
        <strong>{fmt(m.atual)} <small>/ {fmt(m.alvo)}</small></strong>
        {m.progresso != null && !m.menorMelhor && <progress value={Math.min(m.progresso, 100)} max={100} aria-label={`${number(m.progresso)}% da meta`}/>}
        <p>{m.situacao}{m.progresso != null ? ` · ${number(m.progresso)}%` : ''}{m.observacao ? ` · ${m.observacao}` : ''}</p>
      </div></div>;
    })}
    <button type="button" className="a360-link" onClick={onConfigurar}>Definir metas</button>
  </Panel>;
}
MetasPanel.propTypes = { metas: PropTypes.array.isRequired, onConfigurar: PropTypes.func.isRequired };

export function PrevisaoPanel({ previsao }) {
  if (!previsao?.disponivel) return <Panel title="Previsão dos próximos 7 dias" detail="Calculada pelo histórico do mesmo dia da semana."><p className="a360-empty">{previsao?.motivo || 'Previsão indisponível.'}</p></Panel>;
  return <Panel title="Previsão dos próximos 7 dias" detail={previsao.metodo}>
    <div className="dw-table-wrap"><table className="dw-table"><caption className="sr-only">Previsão de vendas e pedidos</caption>
      <thead><tr><th scope="col">Dia</th><th scope="col">Vendas esperadas</th><th scope="col">Faixa provável</th><th scope="col">Pedidos</th><th scope="col">Semanas na base</th></tr></thead>
      <tbody>{previsao.dias.map(d => <tr key={d.dia}><th scope="row">{d.diaSemana}, {dia(d.dia)}</th>{d.vendas == null ? <td colSpan={3}>Sem histórico suficiente</td> : <><td>{brl(d.vendas)}</td><td>{brl(d.vendasMin)} a {brl(d.vendasMax)}</td><td>{number(d.pedidos)} ({number(d.pedidosMin)}–{number(d.pedidosMax)})</td></>}<td>{d.amostra}</td></tr>)}</tbody>
    </table></div>
  </Panel>;
}
PrevisaoPanel.propTypes = { previsao: PropTypes.object };

export function AnomaliasPanel({ anomalias, onDia }) {
  return <Panel title="Dias fora do padrão" detail="Dias completos do recorte comparados ao mesmo dia da semana das 8 semanas anteriores (mediana ± 3 desvios). Mostra o que fugiu do normal, não a causa.">
    {!anomalias.length && <p className="a360-empty">Nenhum dia fora do padrão neste recorte.</p>}
    {anomalias.slice(0, 8).map((a, i) => <button type="button" key={`${a.dia}-${a.metrica}-${i}`} className="a360-ranking" onClick={() => onDia(a.dia)}>
      <b>{a.direcao === 'Abaixo do normal' ? '↓' : '↑'}</b>
      <span>{a.diaSemana}, {dia(a.dia)} · {a.metrica}<small>{a.direcao}: {a.metrica === 'vendas' ? brl(a.observado) : number(a.observado)} contra {a.metrica === 'vendas' ? brl(a.esperado) : number(a.esperado)} esperado{a.variacao != null ? ` (${a.variacao > 0 ? '+' : ''}${number(a.variacao)}%)` : ''}</small></span>
      <ArrowUpRight size={15}/>
    </button>)}
  </Panel>;
}
AnomaliasPanel.propTypes = { anomalias: PropTypes.array.isRequired, onDia: PropTypes.func.isRequired };

export function SugestoesProducao({ sugestoes }) {
  const lista = sugestoes?.producao || [];
  return <Panel title={`Sugestão de produção para ${sugestoes ? `${sugestoes.diaSemana}, ${dia(sugestoes.dia)}` : 'amanhã'}`} detail={sugestoes?.regra}>
    {lista.length ? <DataTable rows={lista} columns={['nome', 'esperado', 'sugerido', 'amostra']} title="Produção sugerida"/> : <p className="a360-empty">Ainda não há 4 semanas de vendas do mesmo dia da semana para sugerir produção.</p>}
  </Panel>;
}
SugestoesProducao.propTypes = { sugestoes: PropTypes.object };

export function SugestoesReposicao({ sugestoes }) {
  const lista = sugestoes?.reposicao || [];
  return <Panel title="Sugestão de reposição para 7 dias" detail={sugestoes?.regra}>
    {lista.length ? <DataTable rows={lista} columns={['nome', 'saldo', 'minimo', 'consumo7Dias', 'repor']} title="Reposição sugerida"/> : <p className="a360-empty">Nenhum produto controlado precisa de reposição pelo ritmo atual, ou ainda não há histórico suficiente.</p>}
  </Panel>;
}
SugestoesReposicao.propTypes = { sugestoes: PropTypes.object };

/** Pergunta em linguagem natural respondida só com os indicadores deste recorte. */
export function ConsultaGuiada({ data, filtros, onAbrir }) {
  const [pergunta, setPergunta] = useState(''), [resposta, setResposta] = useState(null);
  const responder = texto => { setPergunta(texto); setResposta(responderPergunta(texto, data, filtros)); };
  return <Panel title="Pergunte sobre este recorte" detail="Responde com os mesmos números do painel, dentro das suas permissões, e mostra de onde veio. Não estima o que o sistema não registra.">
    <form className="a360-question" onSubmit={e => { e.preventDefault(); responder(pergunta); }}>
      <label className="sr-only" htmlFor="analytics-question">Pergunta sobre o restaurante</label>
      <input id="analytics-question" value={pergunta} onChange={e => setPergunta(e.target.value)} placeholder="Ex.: qual o produto mais vendido?" maxLength={160}/>
      <button type="submit" className="dw-button dw-button-primary">Perguntar</button>
    </form>
    <div className="a360-presets">{EXEMPLOS.map(x => <button type="button" key={x} onClick={() => responder(x)}>{x}</button>)}</div>
    {resposta && <div className="a360-answer" role="status">
      <p><strong>{resposta.resposta}</strong></p>
      {resposta.detalhe && <p className="a360-footnote">{resposta.detalhe}</p>}
      {resposta.ok && <p className="a360-footnote">Fonte: {resposta.fonte.rotulo}{resposta.periodo ? ` · recorte ${resposta.periodo}, com os filtros ativos` : ''}. <button type="button" className="a360-link" onClick={() => onAbrir(resposta.fonte.aba, resposta.filtros)}>Abrir relatório de origem <ArrowUpRight size={14}/></button></p>}
    </div>}
  </Panel>;
}
ConsultaGuiada.propTypes = { data: PropTypes.object.isRequired, filtros: PropTypes.object.isRequired, onAbrir: PropTypes.func.isRequired };

const ESTADOS = { PENDENTE: 'Na fila', PROCESSANDO: 'Gerando', PRONTO: 'Pronto', ERRO: 'Erro', CANCELADO: 'Cancelado', EXPIRADO: 'Expirado', AGENDADO: 'Agenda ativa' };

/** Relatórios em segundo plano: fila, histórico, download e agendas. */
export function RelatoriosFila({ endpoint, montarPedido, podeAgendar, nomes }) {
  const [lista, setLista] = useState([]), [erro, setErro] = useState(''), [enviando, setEnviando] = useState(false);
  const [frequencia, setFrequencia] = useState(''), [horario, setHorario] = useState('08:00'), [nome, setNome] = useState('');
  const vivo = useRef(true);
  const carregar = useCallback(() => apiFetch(`${endpoint}/relatorios`, { headers: auth() }).then(r => r.ok ? r.json() : r.json().then(e => { throw Error(e.message); })).then(l => { if (vivo.current) setLista(l); }).catch(e => vivo.current && setErro(e.message)), [endpoint]);
  useEffect(() => { vivo.current = true; carregar(); return () => { vivo.current = false; }; }, [carregar]);
  const andamento = lista.some(r => r.estado === 'PENDENTE' || r.estado === 'PROCESSANDO');
  useEffect(() => { if (!andamento) return undefined; const t = setInterval(carregar, 5000); return () => clearInterval(t); }, [andamento, carregar]);
  async function pedir(e) {
    e.preventDefault(); setEnviando(true); setErro('');
    try {
      const corpo = { ...montarPedido(), nome: nome.trim() || undefined, frequencia, horario };
      const r = await apiFetch(`${endpoint}/relatorios`, { method: 'POST', headers: { ...auth(), 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
      if (!r.ok) throw Error((await r.json()).message || 'Não foi possível pedir o relatório.');
      setNome(''); await carregar();
    } catch (x) { setErro(x.message); } finally { setEnviando(false); }
  }
  async function baixar(r) {
    const res = await apiFetch(`${endpoint}/relatorios/${r.id}/arquivo`, { headers: auth() });
    if (!res.ok) { setErro((await res.json()).message || 'Arquivo indisponível.'); return; }
    const url = URL.createObjectURL(await res.blob()); const a = document.createElement('a'); a.href = url; a.download = `${r.nome}.${r.formato}`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function cancelar(r) { await apiFetch(`${endpoint}/relatorios/${r.id}`, { method: 'DELETE', headers: auth() }); carregar(); }
  return <Panel title="Gerar em segundo plano e agendar" detail="Para recortes grandes: o arquivo é gerado no servidor, fica 7 dias aqui e você recebe aviso no sino. Agendas geram o período fechado (ontem, a semana até ontem ou o mês anterior) no horário escolhido.">
    <form className="a360-report-controls" onSubmit={pedir}>
      <label>Nome<input value={nome} maxLength={80} onChange={e => setNome(e.target.value)} placeholder="Ex.: Fechamento do mês"/></label>
      <label>Quando<select value={frequencia} onChange={e => setFrequencia(e.target.value)}><option value="">Uma vez, agora</option>{podeAgendar && <><option value="DIARIO">Todo dia</option><option value="SEMANAL">Toda segunda</option><option value="MENSAL">Todo dia 1º</option></>}</select></label>
      {frequencia && <label>Horário<input type="time" value={horario} onChange={e => setHorario(e.target.value)} required/></label>}
      <button className="dw-button dw-button-primary" disabled={enviando}><CalendarClock size={17}/>{enviando ? 'Enviando…' : frequencia ? 'Criar agenda' : 'Gerar relatório'}</button>
    </form>
    {!podeAgendar && <p className="a360-footnote"><Lock size={13} aria-hidden="true"/> Relatórios agendados fazem parte do plano Crescimento.</p>}
    <p className="a360-footnote">Usa o relatório, o formato, as colunas e os filtros escolhidos acima. Envio por e-mail ainda não está disponível.</p>
    {erro && <p role="alert" className="a360-notice">{erro}</p>}
    <div className="dw-table-wrap"><table className="dw-table"><caption className="sr-only">Histórico de relatórios</caption>
      <thead><tr><th scope="col">Relatório</th><th scope="col">Situação</th><th scope="col">Período</th><th scope="col">Criado</th><th scope="col"><span className="sr-only">Ações</span></th></tr></thead>
      <tbody>{lista.map(r => <tr key={r.id}>
        <th scope="row">{r.nome}<br/><small>{nomes[r.tabela] || r.tabela} · {r.formato.toUpperCase()}</small></th>
        <td>{ESTADOS[r.estado] || r.estado}{r.estado === 'AGENDADO' && r.proximaExecucao ? <><br/><small>Próxima: {quando(r.proximaExecucao)}</small></> : null}{r.erro ? <><br/><small>{r.erro}</small></> : null}</td>
        <td>{r.inicio ? `${dia(r.inicio)} a ${dia(r.fim)}` : r.frequencia ? { DIARIO: 'Dia anterior', SEMANAL: 'Semana anterior', MENSAL: 'Mês anterior' }[r.frequencia] : '—'}</td>
        <td>{quando(r.criadoEm)}</td>
        <td>{r.estado === 'PRONTO' && <button type="button" className="a360-link" onClick={() => baixar(r)}><Download size={14}/>Baixar</button>}{['PENDENTE', 'AGENDADO', 'PRONTO'].includes(r.estado) && <button type="button" className="a360-link" onClick={() => cancelar(r)} aria-label={`${r.estado === 'AGENDADO' ? 'Encerrar agenda' : 'Cancelar'} ${r.nome}`}><X size={14}/>{r.estado === 'AGENDADO' ? 'Encerrar' : 'Cancelar'}</button>}</td>
      </tr>)}{!lista.length && <tr><td colSpan={5}>Nenhum relatório pedido ainda.</td></tr>}</tbody>
    </table></div>
  </Panel>;
}
RelatoriosFila.propTypes = { endpoint: PropTypes.string.isRequired, montarPedido: PropTypes.func.isRequired, podeAgendar: PropTypes.bool, nomes: PropTypes.object.isRequired };

export function AlertasHistorico({ endpoint, onInvestigar }) {
  const [lista, setLista] = useState(null);
  useEffect(() => { apiFetch(`${endpoint}/alertas/historico`, { headers: auth() }).then(r => r.ok ? r.json() : []).then(setLista).catch(() => setLista([])); }, [endpoint]);
  return <Panel title="Histórico de alertas enviados" detail="Alertas da checagem agendada que chegaram ao seu sino (últimos 180 dias).">
    {lista == null ? <p role="status">Carregando…</p> : !lista.length ? <p className="a360-empty">Nenhum alerta enviado ainda. Ligue a checagem agendada em Personalizar.</p> :
      lista.map(a => <div key={a.id} className="a360-insight"><span className="a360-badge">{quando(a.criadoEm)}</span><h4>{a.titulo}</h4><p>{a.evidencia}</p><p className="a360-footnote">Período: {a.periodo} · {a.impacto}</p>{a.caminho && <button type="button" className="a360-link" onClick={() => onInvestigar(a.caminho)}>Investigar <ArrowUpRight size={15}/></button>}</div>)}
  </Panel>;
}
AlertasHistorico.propTypes = { endpoint: PropTypes.string.isRequired, onInvestigar: PropTypes.func.isRequired };

/** Edição de metas (lista) e alertas (por tipo + agenda). Devolve o formato que o servidor aceita. */
export function ConfigInteligencia({ prefs, configAtual, podeMetas, podeAlertas, onChange }) {
  const metas = Array.isArray(prefs.metas) ? prefs.metas : prefs.metas?.vendas ? [{ indicador: 'vendas', valor: Number(prefs.metas.vendas), base: 'recorte', modalidade: '' }] : [];
  const tipos = prefs.alertas?.tipos || {}, agenda = prefs.alertas?.agenda || { frequencia: 'DESLIGADO', horario: '08:00', zona: 'America/Fortaleza' };
  const setMetas = l => onChange({ metas: l });
  const setTipo = (t, campo, v) => onChange({ alertas: { ...(prefs.alertas || {}), tipos: { ...tipos, [t]: { ...(tipos[t] || {}), [campo]: v } } } });
  const setAgenda = (campo, v) => onChange({ alertas: { ...(prefs.alertas || {}), agenda: { ...agenda, [campo]: v } } });
  return <>
    <fieldset className="a360-card-settings"><legend>Metas {podeMetas ? `· até 20` : '· plano Gestão'}</legend>
      {!podeMetas && <p className="a360-footnote"><Lock size={13}/> Metas fazem parte do plano Gestão.</p>}
      {podeMetas && metas.map((m, i) => <div key={i} className="a360-settings-fields">
        <label>Indicador<select value={m.indicador} onChange={e => setMetas(metas.map((x, n) => n === i ? { ...x, indicador: e.target.value } : x))}>{Object.entries(INDICADORES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label>Valor<input type="number" min="0" step="0.01" required value={m.valor} onChange={e => setMetas(metas.map((x, n) => n === i ? { ...x, valor: Number(e.target.value) } : x))}/></label>
        <label>Período<select value={m.base} onChange={e => setMetas(metas.map((x, n) => n === i ? { ...x, base: e.target.value } : x))}><option value="dia">Por dia</option><option value="recorte">Para o recorte</option></select></label>
        <label>Canal<select value={m.modalidade || ''} onChange={e => setMetas(metas.map((x, n) => n === i ? { ...x, modalidade: e.target.value } : x))}><option value="">Todos</option><option value="DELIVERY">Delivery</option><option value="RETIRADA">Retirada</option><option value="MESA">Mesa</option></select></label>
        <button type="button" className="a360-link" onClick={() => setMetas(metas.filter((_, n) => n !== i))}>Remover meta</button>
      </div>)}
      {podeMetas && metas.length < 20 && <button type="button" className="dw-button" onClick={() => setMetas([...metas, { indicador: 'vendas', valor: 0, base: 'dia', modalidade: '' }])}><Target size={15}/>Adicionar meta</button>}
      <p className="a360-footnote">Metas valem para a unidade selecionada. Use o canal para metas por modalidade.</p>
    </fieldset>
    <fieldset className="a360-card-settings"><legend>Alertas gerenciais {podeAlertas ? '' : '· plano Crescimento'}</legend>
      {!podeAlertas && <p className="a360-footnote"><Lock size={13}/> Alertas gerenciais fazem parte do plano Crescimento. Alertas de pedido atrasado e estoque baixo continuam no sino.</p>}
      {podeAlertas && (configAtual || []).map(c => <div key={c.tipo} className="a360-settings-fields">
        <label className="a360-check"><input type="checkbox" checked={tipos[c.tipo]?.ativo ?? c.ativo} onChange={e => setTipo(c.tipo, 'ativo', e.target.checked)}/>{NOMES_ALERTA[c.tipo] || c.tipo}</label>
        <label>Limite ({UNIDADE_LIMITE[c.tipo]})<input type="number" min="0" step="0.1" value={tipos[c.tipo]?.limite ?? c.limite} onChange={e => setTipo(c.tipo, 'limite', Number(e.target.value))}/></label>
        <label>Amostra mínima<input type="number" min="1" value={tipos[c.tipo]?.amostra ?? c.amostra} onChange={e => setTipo(c.tipo, 'amostra', Number(e.target.value))}/></label>
        <label>Silenciar até<input type="date" value={tipos[c.tipo]?.silenciadoAte ?? c.silenciadoAte ?? ''} onChange={e => setTipo(c.tipo, 'silenciadoAte', e.target.value)}/></label>
      </div>)}
      {podeAlertas && <div className="a360-settings-fields">
        <label>Conferir sozinho e avisar no sino<select value={agenda.frequencia} onChange={e => setAgenda('frequencia', e.target.value)}><option value="DESLIGADO">Não, só ao abrir o painel</option><option value="DIARIO">Todo dia (dia anterior)</option><option value="SEMANAL">Toda segunda (semana anterior)</option></select></label>
        <label>Horário<input type="time" value={agenda.horario} onChange={e => setAgenda('horario', e.target.value)}/></label>
        <p className="a360-footnote"><Sparkles size={13}/> O aviso chega só para você, com evidência e o caminho para investigar. Cada alerta é enviado uma vez por período.</p>
      </div>}
    </fieldset>
  </>;
}
ConfigInteligencia.propTypes = { prefs: PropTypes.object.isRequired, configAtual: PropTypes.array, podeMetas: PropTypes.bool, podeAlertas: PropTypes.bool, onChange: PropTypes.func.isRequired };
