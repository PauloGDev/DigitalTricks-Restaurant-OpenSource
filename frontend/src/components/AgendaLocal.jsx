import { useEffect, useRef, useState } from 'react';
import { definirEnderecoPadrao, guardarEndereco, listarEnderecos, removerEndereco } from '../utils/agendaLocal.js';
import { respostaJson } from '../utils/checkoutLocal.js';
import { API_BASE_URL } from '../config/apiConfig.js';
import { apiFetch } from '../context/http.js';

export default function AgendaLocal() {
  const [lista, setLista] = useState(listarEnderecos);
  const [form, setForm] = useState(null);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const [buscando, setBuscando] = useState(false);
  const dialog = useRef(null), versao = useRef(0), erroRef = useRef(null);
  useEffect(() => {
    const atualizar = () => setLista(listarEnderecos());
    window.addEventListener('storage', atualizar); window.addEventListener('geste-local', atualizar);
    return () => { window.removeEventListener('storage', atualizar); window.removeEventListener('geste-local', atualizar); };
  }, []);
  useEffect(() => { if (form) dialog.current?.showModal(); else dialog.current?.close(); }, [!!form]);
  useEffect(() => { if (erro) erroRef.current?.focus(); }, [erro]);
  const fechar = () => { versao.current++; setBuscando(false); setForm(null); setErro(''); };
  function persistido(ok) { setLista(listarEnderecos()); setAviso(ok ? 'Agenda atualizada neste navegador.' : 'O navegador não permitiu salvar. A alteração vale somente enquanto esta página estiver aberta.'); }
  async function buscarCep() {
    const cep = (form.cep || '').replace(/\D/g,'');
    if (cep.length !== 8) { setErro('Informe um CEP com 8 dígitos.'); return; }
    const atual = ++versao.current; setBuscando(true); setErro('');
    try {
      const data = await apiFetch(`${API_BASE_URL}/cep/${cep}`).then(respostaJson);
      if (atual !== versao.current) return;
      if (data.erro) throw new Error('CEP não encontrado. Preencha o endereço manualmente.');
      setForm(f => ({...f, logradouro:data.logradouro || '', bairro:data.bairro || '', cidade:data.localidade || data.cidade || '', uf:data.uf || ''}));
    } catch (e) { if (atual === versao.current) setErro(e.message); }
    finally { if (atual === versao.current) setBuscando(false); }
  }
  function salvar(event) {
    event.preventDefault();
    try { persistido(guardarEndereco(form)); fechar(); } catch (e) { setErro(e.message); }
  }
  return <section className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-bold">Endereços deste navegador</h2><button type="button" className="button-primary" onClick={() => {setErro(''); setForm({});}}>Novo endereço</button></div>
    <p className="text-sm text-zinc-600">Esta agenda fica neste aparelho. O endereço usado em uma compra é enviado ao restaurante junto com o pedido.</p>
    {aviso && <p role="status">{aviso}</p>}
    {!lista.length && <p className="surface-card">Nenhum endereço salvo neste navegador.</p>}
    <ul className="grid gap-4 sm:grid-cols-2">{lista.map(e => <li key={e.id} className="surface-card min-w-0 space-y-3">
      <p className="font-semibold break-words">{e.logradouro}, {e.numero}</p><p className="text-sm text-zinc-600">{[e.complemento,e.bairro,e.cidade,e.uf,e.cep].filter(Boolean).join(' · ')}</p>
      {e.padrao && <p className="text-sm font-semibold text-brand-700">Endereço padrão</p>}
      <div className="flex flex-wrap gap-2"><button type="button" className="button-secondary" aria-label={`Editar ${e.logradouro}, ${e.numero}`} onClick={()=>{setErro('');setForm(e);}}>Editar</button>
      {!e.padrao && <button type="button" className="button-secondary" onClick={()=>persistido(definirEnderecoPadrao(e.id))}>Usar como padrão</button>}
      <button type="button" className="button-secondary text-red-700" aria-label={`Excluir ${e.logradouro}, ${e.numero}`} onClick={()=>persistido(removerEndereco(e.id))}>Excluir</button></div>
    </li>)}</ul>
    <dialog ref={dialog} onCancel={fechar} aria-labelledby="agenda-titulo" className="w-[calc(100%-2rem)] max-w-lg max-h-[90dvh] overflow-y-auto rounded-3xl p-6 text-ink backdrop:bg-black/60">
      {form && <form onSubmit={salvar} className="space-y-4"><h2 id="agenda-titulo" className="text-xl font-bold">{form.id ? 'Editar endereço' : 'Novo endereço'}</h2>
        {erro && <p ref={erroRef} tabIndex={-1} role="alert" className="rounded-xl bg-red-50 p-3 text-red-800">{erro}</p>}
        <div className="grid gap-4 sm:grid-cols-2">{[['cep','CEP'],['logradouro','Rua'],['numero','Número'],['complemento','Complemento (opcional)'],['bairro','Bairro'],['cidade','Cidade'],['uf','UF']].map(([key,label]) => <label key={key} className="block text-sm font-semibold">{label}<input autoFocus={key==='cep'} required={key!=='complemento'} maxLength={key==='uf'?2:150} value={form[key] || ''} onChange={e=>{versao.current++;setBuscando(false);setForm({...form,[key]:e.target.value});}} className="mt-2 min-h-12 w-full rounded-xl border border-zinc-300 px-3 text-base" /></label>)}</div>
        <button type="button" className="button-secondary" disabled={buscando} onClick={buscarCep}>{buscando?'Buscando…':'Buscar CEP'}</button>
        <div className="flex flex-wrap justify-end gap-3"><button type="button" className="button-secondary" onClick={fechar}>Cancelar</button><button type="submit" className="button-primary">Salvar endereço</button></div>
      </form>}
    </dialog>
  </section>;
}
