import { apiFetch as fetch } from "../../context/http.js";
import { API_BASE_URL } from "../../config/apiConfig.js";
import { useEffect, useState, useRef } from "react";
import QRCode from "qrcode";
import { Download, Copy, ExternalLink, Plus, Trash2 } from "lucide-react";
import { Workspace, PageHeading, SectionNav, EmptyState } from "./DashboardUI";
import { respostaJson } from "../../utils/checkoutLocal.js";

function MesaQRCard({ slug, mesa, onRemove }) {
  const canvasRef = useRef(null);
  const [feedback, setFeedback] = useState("");
  const [ready, setReady] = useState(false);
  const url = `${window.location.origin}/menu/${slug}${mesa ? `?mesa=${mesa}` : ""}`;
  useEffect(() => {
    let active = true;
    setReady(false);
    QRCode.toCanvas(canvasRef.current, url, {width:480, margin:3, color:{dark:"#17151d",light:"#ffffff"}}).then(()=>{if(active) setReady(true);}).catch(()=>{if(active) setFeedback("Não foi possível gerar o código.");});
    return ()=>{active=false;};
  },[url]);
  const download = () => {
    if (!ready) return;
    const a = document.createElement("a"); a.download=`qr-${mesa ? `mesa-${mesa}` : "universal"}.png`; a.href=canvasRef.current.toDataURL("image/png"); a.click();
    setFeedback("Imagem preparada para download.");
  };
  const copy = async () => {try {await navigator.clipboard.writeText(url);setFeedback("Link copiado.");} catch {setFeedback("Não foi possível copiar. Selecione o link abaixo.");}};
  return <article className="dw-panel flex flex-col items-center text-center">
    <div className="w-full flex items-center justify-between gap-2 mb-3"><h3 className="text-lg font-bold">{mesa ? `Mesa ${mesa}` : "Cardápio da loja"}</h3>{mesa && <button className="dw-button" aria-label={`Remover QR da mesa ${mesa}`} onClick={()=>onRemove(mesa)}><Trash2 className="h-4 w-4" /></button>}</div>
    <canvas ref={canvasRef} aria-label={mesa ? `QR Code da mesa ${mesa}` : "QR Code do cardápio"} style={{width:"min(100%, 200px)",height:"auto"}} className="rounded-xl" />
    <a href={url} target="_blank" rel="noreferrer" className="dw-muted mt-3 break-all hover:underline">{url}</a>
    <div className="flex flex-wrap justify-center gap-2 mt-4"><button className="dw-button dw-button-primary" disabled={!ready} onClick={download}><Download className="h-4 w-4"/>Baixar PNG</button><button className="dw-button" onClick={copy}><Copy className="h-4 w-4"/>Copiar link</button></div>
    {feedback && <p role="status" className="dw-muted mt-3">{feedback}</p>}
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
  const removeMesa = async n => {try{await enviar("DELETE",`/${n}`);setMesas(mesas.filter(v=>v!==n));setAviso("");}catch(err){setAviso(err.message);}};
  return <Workspace isDark={isDark}>
    <PageHeading title="QR Code do cardápio" description="Leve seu cardápio ao balcão e às mesas. Baixe, imprima e deixe o cliente pedir pelo celular." actions={slug && <a className="dw-button" href={`/menu/${slug}`} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4"/>Abrir cardápio</a>} />
    {loading ? <div role="status" className="dw-empty">Carregando cardápio…</div> : erro || !slug ? <EmptyState title="Cardápio indisponível" description={erro || "Preencha os dados do restaurante para gerar os códigos."} action={<a className="dw-button" href="#perfil">Ir ao perfil</a>} /> : <>
      <SectionNav value={view} onChange={setView} label="Tipo de QR Code" items={[{value:"universal",label:"Balcão e divulgação"},{value:"mesas",label:"Mesas",count:mesas.length}]} />
      {view==="universal" ? <div className="grid gap-5 lg:grid-cols-[minmax(0,360px)_1fr]"><MesaQRCard slug={slug}/><div className="dw-panel self-start"><h3 className="dw-panel-title">Um código para divulgar sua loja</h3><p className="dw-muted">Use na entrada, no balcão, em embalagens ou nas redes sociais. O cliente escolhe a modalidade do pedido no cardápio.</p><div className="mt-6 space-y-4"><div><h4 className="font-semibold">Pronto para imprimir</h4><p className="dw-muted">O PNG tem fundo branco e alto contraste, em qualquer tema do painel.</p></div><div><h4 className="font-semibold">Confira antes de distribuir</h4><p className="dw-muted">Escaneie a impressão com a câmera do celular e confirme que o cardápio correto abriu.</p></div></div></div></div> : <>
        <div className="grid gap-4 lg:grid-cols-2">
          <form className="dw-panel" onSubmit={addMesa}><h3 className="dw-panel-title">Adicionar uma mesa</h3><p className="dw-muted mb-4">O número acompanha o pedido automaticamente.</p><label className="dw-muted" htmlFor="qr-mesa">Número da mesa</label><div className="flex gap-2 mt-2"><input id="qr-mesa" className="dw-select w-full" type="number" min="1" max="9999" step="1" required value={novaMesa} onChange={e=>setNovaMesa(e.target.value)}/><button className="dw-button dw-button-primary" type="submit"><Plus className="h-4 w-4"/>Adicionar</button></div></form>
          <form className="dw-panel" onSubmit={generate}><h3 className="dw-panel-title">Gerar uma sequência</h3><p className="dw-muted mb-4">Da mesa 1 até o número informado, mantendo as existentes.</p><label className="dw-muted" htmlFor="qr-quantidade">Quantidade de mesas (até 200)</label><div className="flex gap-2 mt-2"><input id="qr-quantidade" className="dw-select w-full" type="number" min="1" max="200" step="1" required value={quantidade} onChange={e=>setQuantidade(e.target.value)}/><button type="submit" className="dw-button">Gerar mesas</button></div></form>
        </div>
        {aviso && <p role="status" className="dw-panel">{aviso}</p>}
        {!mesas.length ? <EmptyState title="Prepare os códigos das suas mesas" description="Adicione uma mesa ou gere uma sequência para começar."/> : <><p className="dw-muted">{mesas.length} mesas · cadastradas no restaurante, valem para toda a equipe</p><div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">{[...mesas].sort((a,b)=>a-b).map(m=><MesaQRCard key={m} slug={slug} mesa={m} onRemove={removeMesa}/>)}</div></>}
      </>}
    </>}
  </Workspace>;
}
