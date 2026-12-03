import { useEffect, useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Search, X, SlidersHorizontal } from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, CartesianGrid, XAxis, YAxis, Tooltip, BarChart, Bar } from 'recharts';
import { brl, number, labels, display, tableRows } from './analytics360Utils';

export function Panel({ title, detail, actions, children, className='' }) {
  return <section className={`a360-panel ${className}`}><header><div><h3>{title}</h3>{detail && <p>{detail}</p>}</div>{actions}</header>{children}</section>;
}
Panel.propTypes={title:PropTypes.string,detail:PropTypes.node,actions:PropTypes.node,children:PropTypes.node,className:PropTypes.string};

export function DataTable({ rows=[], columns, title='Dados', onRow, rowLabel='Ver detalhes', onColumns }) {
  const available = columns || Object.keys(rows[0] || {}).filter(k=>!(rows[0]?.[k] instanceof Object));
  const signature=available.join('|');
  const [visible,setVisible]=useState(available);
  const [search,setSearch]=useState('');const [sort,setSort]=useState('');const [direction,setDirection]=useState(1);const [page,setPage]=useState(0);const [config,setConfig]=useState(false);
  useEffect(()=>{setVisible(signature ? signature.split('|') : []);setSearch('');setPage(0);},[signature]);
  const results=useMemo(()=>tableRows(rows,search,sort,direction),[rows,search,sort,direction]);
  const max=Math.max(0,Math.ceil(results.length/12)-1),current=Math.min(page,max);
  function changeColumns(next){setVisible(next);onColumns?.(next);}
  return <div className="a360-table-block"><div className="a360-table-tools"><label className="a360-search"><Search size={16}/><input aria-label={`Buscar em ${title}`} placeholder="Buscar nesta tabela" value={search} onChange={e=>{setSearch(e.target.value);setPage(0);}}/></label><button className="dw-button" onClick={()=>setConfig(!config)} aria-expanded={config}><SlidersHorizontal size={16}/>Colunas</button></div>
    {config && <fieldset className="a360-columns"><legend>Colunas visíveis</legend>{available.map(k=><label key={k}><input type="checkbox" checked={visible.includes(k)} disabled={visible.length===1&&visible.includes(k)} onChange={()=>changeColumns(visible.includes(k)?visible.filter(c=>c!==k):available.filter(c=>c===k||visible.includes(c)))}/>{labels[k]||k}</label>)}</fieldset>}
    <div className="a360-table-scroll" tabIndex={0} role="region" aria-label={`${title}, tabela com rolagem horizontal`}><table><caption className="sr-only">{title}</caption><thead><tr>{visible.map(k=><th key={k} aria-sort={sort===k?(direction===1?'ascending':'descending'):'none'}><button onClick={()=>{setSort(k);setDirection(sort===k?-direction:1);}}>{labels[k]||k}{sort===k&&(direction===1?<ArrowUp size={12}/>:<ArrowDown size={12}/>)}</button></th>)}{onRow&&<th>Detalhes</th>}</tr></thead><tbody>{results.slice(current*12,current*12+12).map((row,i)=><tr key={`${row.id||row.nome||'row'}-${i}`}>{visible.map(k=><td key={k}>{k==='abc'?<span className={`a360-grade grade-${row[k]}`}>{display(row[k],k)}</span>:display(row[k],k)}</td>)}{onRow&&<td><button className="a360-link" onClick={()=>onRow(row)} aria-label={`${rowLabel} ${row.id||row.nome||i+1}`}>Investigar <ChevronRight size={14}/></button></td>}</tr>)}</tbody></table>{results.length===0&&<div className="a360-empty">Nenhum registro corresponde a este recorte.</div>}</div>
    <div className="a360-pagination"><span>{number(results.length)} registros{search?' encontrados':''} · página {current+1} de {max+1}</span><div><button className="dw-button" aria-label="Página anterior" disabled={current===0} onClick={()=>setPage(current-1)}><ChevronLeft size={16}/></button><button className="dw-button" aria-label="Próxima página" disabled={current===max} onClick={()=>setPage(current+1)}><ChevronRight size={16}/></button></div></div>
  </div>;
}
DataTable.propTypes={rows:PropTypes.array,columns:PropTypes.array,title:PropTypes.string,onRow:PropTypes.func,rowLabel:PropTypes.string,onColumns:PropTypes.func};

export function Trend({ rows, onDay }) {
 const [mode,setMode]=useState('grafico');const [metric,setMetric]=useState('vendas');
 return <Panel title="Ritmo do restaurante" detail="Evolução diária pela data operacional de criação do pedido." actions={<div className="a360-segment"><button aria-pressed={mode==='grafico'} onClick={()=>setMode('grafico')}>Gráfico</button><button aria-pressed={mode==='tabela'} onClick={()=>setMode('tabela')}>Tabela</button></div>}>
 <div className="a360-chart-toolbar"><label>Indicador <select value={metric} onChange={e=>setMetric(e.target.value)}><option value="vendas">Vendas de produtos</option><option value="pedidos">Pedidos</option></select></label><span>Clique em um dia para investigar</span></div>
 {mode==='tabela'?<DataTable rows={rows} columns={['dia','vendas','pedidos']} title="Evolução diária" onRow={r=>onDay(r.dia)}/>:<div className="a360-chart" role="img" aria-label="Evolução diária. Os mesmos valores estão disponíveis no botão Tabela."><ResponsiveContainer width="100%" height="100%"><AreaChart data={rows} margin={{top:18,right:18,bottom:0,left:4}} onClick={s=>s?.activeLabel&&onDay(s.activeLabel)}><defs><linearGradient id="a360-vendas" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#9b83ff" stopOpacity={.35}/><stop offset="100%" stopColor="#9b83ff" stopOpacity={0}/></linearGradient></defs><CartesianGrid vertical={false} stroke="var(--dw-border)"/><XAxis dataKey="dia" tickFormatter={v=>v.slice(5).split('-').reverse().join('/')} minTickGap={28} tick={{fill:'var(--dw-muted)',fontSize:11}} axisLine={false} tickLine={false}/><YAxis width={60} tickFormatter={v=>metric==='vendas'?`R$ ${number(v)}`:number(v)} tick={{fill:'var(--dw-muted)',fontSize:10}} axisLine={false} tickLine={false}/><Tooltip contentStyle={{background:'var(--dw-bg)',border:'1px solid var(--dw-border)',borderRadius:12,color:'var(--dw-text)'}} labelFormatter={v=>display(v,'dia')} formatter={v=>[metric==='vendas'?brl(v):number(v),labels[metric]]}/><Area type="monotone" dataKey={metric} stroke="#a58aff" fill="url(#a360-vendas)" strokeWidth={2.5} isAnimationActive={false}/></AreaChart></ResponsiveContainer></div>}
 </Panel>;
}
Trend.propTypes={rows:PropTypes.array.isRequired,onDay:PropTypes.func.isRequired};

export function Distribution({ rows, title, onSelect }) {
 const [table,setTable]=useState(false);
 return <Panel title={title} detail="Vendas de produtos no recorte selecionado." actions={<button className="a360-link" onClick={()=>setTable(!table)}>{table?'Ver gráfico':'Ver tabela'}</button>}>
 {table?<DataTable rows={rows} columns={['nome','pedidos','vendas','ticket']} title={title} onRow={onSelect}/>:rows.length?<div className="a360-chart a360-chart-small" role="img" aria-label={`${title}. Alternativa acessível no botão Ver tabela.`}><ResponsiveContainer width="100%" height="100%"><BarChart layout="vertical" data={rows.slice(0,10)} margin={{left:0,right:20}} onClick={s=>s?.activePayload?.[0]?.payload&&onSelect?.(s.activePayload[0].payload)}><XAxis type="number" hide/><YAxis type="category" dataKey="nome" width={110} tick={{fill:'var(--dw-muted)',fontSize:11}} tickFormatter={v=>display(v).slice(0,18)} axisLine={false} tickLine={false}/><Tooltip contentStyle={{background:'var(--dw-bg)',border:'1px solid var(--dw-border)',borderRadius:10}} formatter={v=>[brl(v),'Vendas']}/><Bar dataKey="vendas" fill="#9b83ff" radius={[0,5,5,0]} maxBarSize={28} isAnimationActive={false}/></BarChart></ResponsiveContainer></div>:<div className="a360-empty">Sem vendas neste recorte.</div>}
 </Panel>;
}
Distribution.propTypes={rows:PropTypes.array.isRequired,title:PropTypes.string.isRequired,onSelect:PropTypes.func};

export function Heatmap({ cells, onSelect }) {
 const max=Math.max(1,...cells.map(c=>c.pedidos));
 return <Panel title="Quando os pedidos chegam" detail="Dia operacional × hora local. Selecione uma célula para filtrar os pedidos."><div className="a360-heat-scroll"><div className="a360-heat"><span/>{Array.from({length:24},(_,h)=><span key={h}>{h%3===0?`${h}h`:''}</span>)}{['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'].map((d,i)=><div className="a360-heat-row" key={d}><span>{d}</span>{cells.filter(c=>c.dia===i+1).map(c=><button key={c.hora} title={`${d}, ${c.hora}h: ${c.pedidos} pedidos`} aria-label={`${d}, ${c.hora} horas, ${c.pedidos} pedidos`} style={{background:`rgba(155,131,255,${c.pedidos? .22+.78*c.pedidos/max:.06})`}} onClick={()=>onSelect(c)}/>)}</div>)}</div></div><p className="a360-footnote">Quanto mais intensa a cor, maior o número de pedidos. Não representa capacidade ocupada.</p></Panel>;
}
Heatmap.propTypes={cells:PropTypes.array.isRequired,onSelect:PropTypes.func.isRequired};

export function Dependencies({ items }) {
 return <div className="a360-dependencies">{items.map(item=><Panel key={item.titulo} title={item.titulo} detail={item.motivo}><span className="a360-badge">Dados necessários</span><details><summary>Ver dependência de integração</summary><p>{item.contrato}</p></details></Panel>)}</div>;
}
Dependencies.propTypes={items:PropTypes.array.isRequired};

export function Dialog({ title, children, onClose }) {
 const ref=useRef(null);
 useEffect(()=>{const dialog=ref.current;dialog.showModal();return()=>dialog.close();},[]);
 return <dialog className="a360-dialog" ref={ref} onCancel={onClose} onClick={e=>{if(e.target===ref.current)onClose();}} aria-label={title}><div className="a360-dialog-inner"><header><h3>{title}</h3><button className="dw-button" onClick={onClose} aria-label="Fechar detalhes"><X size={20}/></button></header>{children}</div></dialog>;
}
Dialog.propTypes={title:PropTypes.string.isRequired,children:PropTypes.node,onClose:PropTypes.func.isRequired};
