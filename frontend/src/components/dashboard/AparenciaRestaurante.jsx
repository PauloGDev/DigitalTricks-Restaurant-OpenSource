import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { apiFetch } from '../../context/http.js';
import { API_BASE_URL } from '../../config/apiConfig.js';
import { estiloAparencia, normalizarAparencia, APARENCIA_PADRAO } from '../../utils/aparenciaLoja.js';
import '../../pages/aparencia-loja.css';

export default function AparenciaRestaurante({ empresaId, permitido }) {
  const [empresa, setEmpresa] = useState(null);
  const [aparencia, setAparencia] = useState(APARENCIA_PADRAO);
  const [salva, setSalva] = useState(APARENCIA_PADRAO);
  const [arquivo, setArquivo] = useState(null);
  const [previewLogo, setPreviewLogo] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [tela, setTela] = useState('mobile');
  const headers = () => ({ Authorization: `Bearer ${localStorage.getItem('token')}` });
  useEffect(() => {
    const abort = new AbortController();
    apiFetch(`${API_BASE_URL}/empresas/${empresaId}`, { headers: headers(), signal: abort.signal })
      .then(async r => { if (!r.ok) throw new Error('Não foi possível carregar a aparência.'); return r.json(); })
      .then(e => { setEmpresa(e); setAparencia(normalizarAparencia(e.aparencia)); setSalva(normalizarAparencia(e.aparencia)); })
      .catch(e => { if (!abort.signal.aborted) setErro(e.message); });
    return () => abort.abort();
  }, [empresaId]);
  useEffect(() => {
    if (!arquivo) { setPreviewLogo(''); return; }
    const url = URL.createObjectURL(arquivo); setPreviewLogo(url);
    return () => URL.revokeObjectURL(url);
  }, [arquivo]);
  async function resposta(r) { const data = await r.json().catch(() => ({})); if (!r.ok) throw new Error(data.message || 'Não foi possível salvar. Tente novamente.'); return data; }
  async function salvarVisual() {
    setOcupado(true); setErro(''); setMensagem('');
    try {
      const data = await resposta(await apiFetch(`${API_BASE_URL}/empresas/${empresaId}/aparencia`, { method: 'PUT', headers: { ...headers(), 'Content-Type': 'application/json' }, body: JSON.stringify(aparencia) }));
      setSalva(data); setAparencia(data); setMensagem('Aparência publicada no cardápio.');
    } catch (e) { setErro(e.message); } finally { setOcupado(false); }
  }
  async function salvarLogo() {
    setOcupado(true); setErro(''); setMensagem('');
    try {
      const body = new FormData(); body.append('file', arquivo);
      const data = await resposta(await apiFetch(`${API_BASE_URL}/empresas/${empresaId}/logo`, { method: 'POST', headers: headers(), body }));
      setEmpresa(data); setArquivo(null); setMensagem('Logotipo atualizado.');
    } catch (e) { setErro(e.message); } finally { setOcupado(false); }
  }
  const mudar = (key, value) => { setAparencia(a => ({ ...a, [key]: value })); setMensagem(''); };
  const alterada = JSON.stringify(salva) !== JSON.stringify(aparencia);
  return <section className="aparencia-editor">
    <header><h2 className="text-xl font-bold">A identidade do seu restaurante</h2><p className="dw-muted mt-1">Experimente o visual antes de publicar no cardápio.</p></header>
    {erro && <p role="alert" className="text-red-500">{erro}</p>}
    {mensagem && <p role="status">{mensagem}</p>}
    <div className="aparencia-painel">
      <div className="space-y-5 min-w-0">
        <div className="dw-panel p-4 space-y-3">
          <h3 className="font-bold">Logotipo</h3><p className="dw-muted text-sm">PNG, JPG ou WebP, até 5 MB. Prefira uma imagem quadrada.</p>
          <input aria-label="Escolher logotipo" type="file" accept="image/png,image/jpeg,image/webp" disabled={ocupado || !empresa} className="w-full text-sm" onChange={e => {
            const file = e.target.files?.[0]; e.target.value = ''; setErro('');
            if (!file) return;
            if (!['image/png','image/jpeg','image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) { setErro('Escolha PNG, JPG ou WebP de até 5 MB.'); return; }
            setArquivo(file);
          }} />
          {arquivo && <div className="flex flex-wrap gap-2"><button className="dw-button dw-button-primary" disabled={ocupado} onClick={salvarLogo}>Publicar logotipo</button><button className="dw-button" disabled={ocupado} onClick={() => setArquivo(null)}>Descartar imagem</button></div>}
        </div>
        {!permitido && <p className="dw-muted">Cores, temas e layouts estão disponíveis a partir do plano Gestão. Seu logotipo continua disponível.</p>}
        <fieldset disabled={!permitido || ocupado || !empresa} className="dw-panel p-4 space-y-4 disabled:opacity-60">
          <legend className="font-bold">Visual do cardápio</legend>
          <label className="block">Cor de destaque<div className="flex items-center gap-3 mt-2"><input type="color" aria-label="Cor de destaque" value={aparencia.cor} onChange={e => mudar('cor',e.target.value)} className="h-11 w-14 cursor-pointer" /><span className="text-sm font-mono">{aparencia.cor}</span></div></label>
          <label className="block">Tema<select aria-label="Tema" className="dw-select w-full mt-2" value={aparencia.tema} onChange={e => mudar('tema', e.target.value)}><option value="CLARO">Claro</option><option value="ESCURO">Escuro</option><option value="ACOLHEDOR">Acolhedor</option></select></label>
          <label className="block">Layout dos produtos<select aria-label="Layout dos produtos" className="dw-select w-full mt-2" value={aparencia.layout} onChange={e => mudar('layout', e.target.value)}><option value="GRADE">Grade</option><option value="LISTA">Lista</option><option value="COMPACTO">Compacto</option></select></label>
          <button className="dw-button" onClick={() => setAparencia(APARENCIA_PADRAO)}>Restaurar visual padrão</button>
        </fieldset>
        <div className="flex flex-wrap gap-2"><button className="dw-button dw-button-primary" disabled={ocupado || !permitido || !alterada} onClick={salvarVisual}>{ocupado ? 'Salvando…' : 'Publicar aparência'}</button><button className="dw-button" disabled={ocupado || !alterada} onClick={() => setAparencia(salva)}>Descartar alterações</button></div>
        {alterada && <p className="dw-muted text-sm">Você tem alterações de aparência para publicar.</p>}
      </div>
      <div className="min-w-0">
        <div className="flex items-center justify-between gap-2 mb-3"><h3 className="font-bold">Prévia</h3><div className="flex gap-1">{['mobile','desktop'].map(t => <button key={t} className="dw-button" aria-pressed={tela === t} onClick={() => setTela(t)}>{t === 'mobile' ? 'Celular' : 'Desktop'}</button>)}</div></div>
        <div className="aparencia-preview-wrap" data-tela={tela}><div className="loja-visual aparencia-preview" data-layout={aparencia.layout} style={estiloAparencia(aparencia)}>
          <div className="aparencia-preview-capa" /><div className="aparencia-preview-nome">{previewLogo || empresa?.logoUrl ? <img src={previewLogo || empresa.logoUrl} alt="Logotipo na prévia" /> : <span className="aparencia-monograma">{empresa?.nomeFantasia?.slice(0,1) || 'R'}</span>}<h4>{empresa?.nomeFantasia || 'Seu restaurante'}</h4><p>Feito com carinho, servido do seu jeito.</p></div>
          <div className="aparencia-preview-conteudo"><span className="loja-destaque">Destaques</span><h4>Para experimentar</h4><div className="loja-produtos">{[['Prato da casa','Uma combinação especial da nossa cozinha.','32,90'],['Favorito do chef','Ingredientes frescos e muito sabor.','28,90']].map(([nome,descricao,preco]) => <article className="loja-produto" key={nome}><div><h5>{nome}</h5><p>{descricao}</p><strong>R$ {preco}</strong></div><img className="loja-produto-imagem" src="/placeholder-food.svg" alt="" /></article>)}</div><button className="loja-destaque aparencia-preview-cta" type="button" disabled>Ver sacola · R$ 32,90</button></div>
        </div></div><p className="dw-muted text-xs mt-3">Produtos ilustrativos. O cardápio usa seus produtos cadastrados e adapta as colunas à largura da tela.</p>
      </div>
    </div>
  </section>;
}
AparenciaRestaurante.propTypes = { empresaId: PropTypes.oneOfType([PropTypes.number,PropTypes.string]).isRequired, permitido: PropTypes.bool.isRequired };
