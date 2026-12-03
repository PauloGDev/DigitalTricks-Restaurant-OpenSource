import { apiFetch as fetch } from "../../context/http.js";
import { API_BASE_URL } from "../../config/apiConfig.js";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Download, Copy, ExternalLink, Plus, Printer, Trash2, QrCode, ScanLine, Store } from "lucide-react";
import { htmlFolhaQRCodes, urlDaMesa } from "../../utils/folhaQRCodes.js";
import { Workspace, PageHeading, SectionNav, EmptyState } from "./DashboardUI";
import { respostaJson } from "../../utils/checkoutLocal.js";
import "./qrcode.css";

function MesaQRCard({ slug, mesa, onRemove }) {
  const [imagem, setImagem] = useState("");
  const [feedback, setFeedback] = useState("");
  const ready = Boolean(imagem);
  const url = mesa ? urlDaMesa(window.location.origin, slug, mesa) : `${window.location.origin}/menu/${encodeURIComponent(slug)}`;
  useEffect(() => {
    let active = true;
    setImagem(""); setFeedback("");
    QRCode.toDataURL(url, {width:480, margin:3, color:{dark:"#17151d",light:"#ffffff"}}).then(data=>{if(active) setImagem(data);}).catch(()=>{if(active) setFeedback("Não foi possível gerar o código.");});
    return ()=>{active=false;};
  },[url]);
  const download = () => {
    if (!ready) return;
    const a = document.createElement("a"); a.download=`qr-${mesa ? `mesa-${mesa}` : "universal"}.png`; a.href=imagem; a.click();
    setFeedback("Imagem preparada para download.");
  };
  const copy = async () => {try {await navigator.clipboard.writeText(url);setFeedback("Link copiado.");} catch {setFeedback("Não foi possível copiar. Selecione o link abaixo.");}};
  return <article className="dw-panel qr-card">
    <div className="qr-card-heading"><div><span className="qr-eyebrow">{mesa ? "Pedido na mesa" : "Balcão e divulgação"}</span><h3>{mesa ? `Mesa ${mesa}` : "Cardápio da loja"}</h3></div>{mesa && <button type="button" className="dw-button qr-remove" aria-label={`Remover mesa ${mesa}`} title="Remover mesa" onClick={()=>onRemove(mesa)}><Trash2 aria-hidden="true" /></button>}</div>
    <div className="qr-preview">{imagem ? <img src={imagem} width="480" height="480" alt={mesa ? `QR Code da mesa ${mesa}` : "QR Code do cardápio"} /> : <div role="status" className="qr-placeholder"><QrCode aria-hidden="true"/><span>{feedback || "Gerando QR Code…"}</span></div>}</div>
    <p className="qr-caption">{mesa ? "Escaneie para pedir nesta mesa" : "Escaneie para abrir o cardápio"}</p>
    <a href={url} target="_blank" rel="noreferrer" className="qr-url">{url}<ExternalLink aria-hidden="true" /></a>
    <div className="qr-card-actions"><button type="button" className="dw-button dw-button-primary" disabled={!ready} onClick={download}><Download aria-hidden="true"/>Baixar PNG</button><button type="button" className="dw-button" onClick={copy}><Copy aria-hidden="true"/>Copiar link</button></div>
    {feedback && <p role="status" className="dw-muted">{feedback}</p>}
  </article>;
}

export default function GerenciarQRCode({ isDark=true, empresaId }) {
  const [restaurante,setRestaurante]=useState(null);
  const [loading,setLoading]=useState(true);
  const [erro,setErro]=useState("");
  const [view,setView]=useState("universal");
  const [novaMesa,setNovaMesa]=useState("");
  const [quantidade,setQuantidade]=useState("10");
  const [mesas,setMesas]=useState([]);
  const [aviso,setAviso]=useState("");
  const slug=restaurante?.slug;
  useEffect(()=>{
    let active=true;
    setLoading(true); setErro("");
    fetch(`${API_BASE_URL}/public/restaurantes/me`,{headers:{Authorization:`Bearer ${localStorage.getItem("token")}`}})
      .then(async res=>{if(!res.ok)throw new Error("Não foi possível carregar o cardápio.");return res.json();})
      .then(data=>{if(active)setRestaurante(data);}).catch(e=>{if(active)setErro(e.message);}).finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;};
  },[empresaId]);
  // Mesas ficam no servidor (valem para toda a equipe e para a tela Mesas).
  const urlMesas=`${API_BASE_URL}/empresas/${empresaId}/mesas`;
  const cabecalhos=()=>({"Content-Type":"application/json",Authorization:`Bearer ${localStorage.getItem("token")}`});
  const numeros=lista=>(Array.isArray(lista)?lista.map(m=>m.numero):[]);
  const enviar=(metodo,caminho="",corpo)=>fetch(`${urlMesas}${caminho}`,{method:metodo,headers:cabecalhos(),body:corpo?JSON.stringify(corpo):undefined}).then(respostaJson);
  useEffect(()=>{
    if(!slug||!empresaId)return;
    let active=true;
    (async()=>{
      try{
        let lista=numeros(await enviar("GET"));
        // Lista antiga guardada só neste navegador: envia ao servidor uma vez.
        const chave=`qr_mesas_${slug}`;let antigas=[];
        try{antigas=JSON.parse(localStorage.getItem(chave)||"[]").filter(n=>Number.isInteger(n)&&n>0&&n<=9999);}catch{antigas=[];}
        const faltam=antigas.filter(n=>!lista.includes(n));
        for(const n of faltam){try{lista=numeros(await enviar("POST","",{numero:n}));}catch{break;}}
        if(antigas.length && antigas.every(n=>lista.includes(n))){try{localStorage.removeItem(chave);}catch{/* sem armazenamento */}}
        if(active)setMesas(lista);
      }catch(e){if(active)setAviso(e.message);}
    })();
    return ()=>{active=false;};
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[slug,empresaId]);
  const addMesa = async e => {e.preventDefault();const n=Number(novaMesa);if(!Number.isInteger(n)||n<1||n>9999){setAviso("Informe uma mesa de 1 a 9999.");return;}if(mesas.includes(n)){setAviso(`A mesa ${n} já está na lista.`);return;}
    try{setMesas(numeros(await enviar("POST","",{numero:n})));setAviso("");setNovaMesa("");}catch(err){setAviso(err.message);}};
  const generate = async e => {e.preventDefault();const n=Number(quantidade);if(!Number.isInteger(n)||n<1||n>200){setAviso("Gere de 1 a 200 mesas por vez.");return;}
    try{setMesas(numeros(await enviar("POST","",{quantidade:n})));setAviso(`Códigos das mesas 1 a ${n} gerados.`);}catch(err){setAviso(err.message);}};
  const imprimirFolha = async () => {
    // A janela abre já no clique (senão o navegador bloqueia) e recebe a folha quando os códigos ficam prontos.
    const janela = window.open("", "_blank");
    if (!janela) { setAviso("O navegador bloqueou a nova janela. Permita pop-ups deste site para imprimir a folha."); return; }
    janela.document.write('<p style="font-family:sans-serif;padding:24px">Gerando os QR Codes das mesas…</p>');
    try {
      const cartoes = await Promise.all([...mesas].sort((a,b)=>a-b).map(async mesa => ({ mesa,
        imagem: await QRCode.toDataURL(urlDaMesa(window.location.origin, slug, mesa), {width:480, margin:2, color:{dark:"#17151d",light:"#ffffff"}}) })));
      janela.document.open();
      janela.document.write(htmlFolhaQRCodes({ nomeLoja: restaurante?.nomeFantasia || restaurante?.nome, cartoes }));
      janela.document.close();
    } catch { janela.close(); setAviso("Não foi possível gerar a folha de QR Codes. Tente novamente."); }
  };
  const removeMesa = async n => {try{await enviar("DELETE",`/${n}`);setMesas(mesas.filter(v=>v!==n));setAviso("");}catch(err){setAviso(err.message);}};
  return <Workspace isDark={isDark} className="qr-workspace">
    <PageHeading title="QR Code do cardápio" description="Leve seu cardápio ao balcão e às mesas. Baixe, imprima e deixe o cliente pedir pelo celular." actions={slug && <a className="dw-button" href={`/menu/${slug}`} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4"/>Abrir cardápio</a>} />
    {loading ? <div role="status" className="dw-empty">Carregando cardápio…</div> : erro || !slug ? <EmptyState title="Cardápio indisponível" description={erro || "Preencha os dados do restaurante para gerar os códigos."} action={<a className="dw-button" href="#perfil">Ir ao perfil</a>} /> : <>
      <SectionNav value={view} onChange={setView} label="Tipo de QR Code" items={[{value:"universal",label:"Balcão e divulgação"},{value:"mesas",label:"Mesas",count:mesas.length}]} />
      {view==="universal" ? <div className="qr-overview"><MesaQRCard slug={slug}/><div className="dw-panel qr-guide"><span className="qr-eyebrow">Do balcão ao celular</span><h3>Seu cardápio sempre à mão</h3><p className="dw-muted">Um único código para a entrada, embalagens e redes sociais. O cliente abre o cardápio e escolhe como quer receber o pedido.</p><ol className="qr-steps"><li><Download aria-hidden="true"/><div><h4>Baixe e imprima</h4><p>PNG em alta resolução, com fundo branco para facilitar a leitura.</p></div></li><li><ScanLine aria-hidden="true"/><div><h4>Teste com o celular</h4><p>Escaneie a impressão e confira se o cardápio da sua loja abriu.</p></div></li><li><Store aria-hidden="true"/><div><h4>Coloque à vista</h4><p>Deixe o código em um local bem iluminado e de fácil acesso.</p></div></li></ol><div className="qr-tip"><strong>Atende nas mesas?</strong><p>Crie um código por mesa para identificar de onde veio cada pedido.</p><button type="button" className="dw-button" onClick={()=>setView("mesas")}>Preparar códigos das mesas</button></div></div></div> : <>
        <div className="qr-forms">
          <form className="dw-panel" onSubmit={addMesa}><h3 className="dw-panel-title">Adicionar uma mesa</h3><p className="dw-muted">O número acompanha o pedido automaticamente.</p><label htmlFor="qr-mesa">Número da mesa</label><div className="qr-form-row"><input id="qr-mesa" className="dw-select" type="number" min="1" max="9999" step="1" placeholder="Ex.: 12" required value={novaMesa} onChange={e=>setNovaMesa(e.target.value)}/><button className="dw-button dw-button-primary" type="submit"><Plus aria-hidden="true"/>Adicionar</button></div></form>
          <form className="dw-panel" onSubmit={generate}><h3 className="dw-panel-title">Gerar uma sequência</h3><p className="dw-muted">Da mesa 1 até o número informado, mantendo as existentes.</p><label htmlFor="qr-quantidade">Quantidade de mesas (até 200)</label><div className="qr-form-row"><input id="qr-quantidade" className="dw-select" type="number" min="1" max="200" step="1" required value={quantidade} onChange={e=>setQuantidade(e.target.value)}/><button type="submit" className="dw-button">Gerar mesas</button></div></form>
        </div>
        {aviso && <p role="status" className="dw-panel">{aviso}</p>}
        {!mesas.length ? <EmptyState title="Prepare os códigos das suas mesas" description="Adicione uma mesa ou gere uma sequência para começar."/> : <><div className="qr-list-heading"><div><h3>{mesas.length} {mesas.length===1 ? "mesa cadastrada" : "mesas cadastradas"}</h3><p className="dw-muted">Códigos compartilhados com toda a equipe.</p></div><button type="button" className="dw-button dw-button-primary" onClick={imprimirFolha} disabled={!slug}><Printer aria-hidden="true"/>Imprimir todas</button></div><div className="qr-card-grid">{[...mesas].sort((a,b)=>a-b).map(m=><MesaQRCard key={m} slug={slug} mesa={m} onRemove={removeMesa}/>)}</div></>}
      </>}
    </>}
  </Workspace>;
}
