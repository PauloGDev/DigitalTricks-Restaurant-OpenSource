import { API_BASE_URL } from '../config/apiConfig.js';
import { apiFetch } from '../context/http.js';

const CHAVE='geste_push_aparelho';
export const EVENTO_PUSH='geste-push-alterado';
export const suportaPush=()=>typeof window!=='undefined' && window.isSecureContext && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
export function estadoPush() { try { return JSON.parse(localStorage.getItem(CHAVE)||'null'); } catch { return null; } }
export function pushAtivoPara(usuarioId,empresaId,estado=estadoPush()) {
  return Boolean(estado && estado.usuarioId===String(usuarioId) && estado.empresaId===String(empresaId));
}
function guardar(estado) {
  if(estado) localStorage.setItem(CHAVE,JSON.stringify(estado));else localStorage.removeItem(CHAVE);
  window.dispatchEvent(new Event(EVENTO_PUSH));
}
export function chaveAplicacao(valor) {
  const texto=atob(valor.replace(/-/g,'+').replace(/_/g,'/'));
  return Uint8Array.from(texto,c=>c.charCodeAt(0));
}
export function categoriasPush(prefs) { return ['pedidos','pagamentos','mesas','atendimento','estoque'].filter(c=>prefs[c]!==false); }
async function api(empresaId,method='GET',body) {
  const res=await apiFetch(`${API_BASE_URL}/empresas/${empresaId}/notificacoes/painel/push`,{
    method,signal:AbortSignal.timeout(10000),headers:{'Content-Type':'application/json',Authorization:`Bearer ${localStorage.getItem('token')}`},...(body?{body:JSON.stringify(body)}:{})
  });
  if(!res.ok) throw new Error('Não foi possível salvar os avisos deste aparelho. Tente novamente.');
  return method==='GET'?res.json():null;
}
export const consultarConfiguracaoPush = empresaId => api(empresaId);
export async function ativarPush(usuarioId,empresaId,prefs,config) {
  if(!suportaPush()) throw new Error('Este navegador não oferece push. No iPhone/iPad, adicione o painel à Tela de Início e abra por esse ícone.');
  if(!config?.disponivel || !config.chavePublica) throw new Error('Os avisos com o painel fechado ainda não estão disponíveis no servidor.');
  // O pedido de permissão parte diretamente do clique, antes de chamadas de rede (Safari).
  const permissao=await Notification.requestPermission();
  if(permissao!=='granted') throw new Error('Libere as notificações nas configurações do navegador para ativar.');
  const registration=await navigator.serviceWorker.register('/dashboard-push-sw.js',{scope:'/dashboard',updateViaCache:'none'});
  if(!registration.active) await new Promise((resolve,reject)=>{
    const worker=registration.installing||registration.waiting;
    if(!worker) return reject(new Error('Não foi possível preparar as notificações.'));
    const timer=setTimeout(()=>reject(new Error('A ativação demorou. Tente novamente.')),15000);
    const observar=()=>{if(worker.state==='activated'){clearTimeout(timer);resolve();}else if(worker.state==='redundant'){clearTimeout(timer);reject(new Error('Atualize a página e tente novamente.'));}};
    worker.addEventListener('statechange',observar);observar();
  });
  let subscription=await registration.pushManager.getSubscription();
  const key=chaveAplicacao(config.chavePublica);
  if(subscription && String(new Uint8Array(subscription.options.applicationServerKey))!==String(key)) { await subscription.unsubscribe();subscription=null; }
  if(!subscription) subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
  try { await api(empresaId,'PUT',{endpoint:subscription.endpoint,categorias:categoriasPush(prefs)}); }
  catch(e) { await subscription.unsubscribe().catch(()=>{});guardar(null);throw e; }
  guardar({usuarioId:String(usuarioId),empresaId:String(empresaId)});
}
export async function desativarPush() {
  const anterior=estadoPush(),token=localStorage.getItem('token');guardar(null);
  if(!('serviceWorker' in navigator)) return;
  const registration=await navigator.serviceWorker.getRegistration('/dashboard');
  for(const notification of (await registration?.getNotifications())||[]) notification.close();
  const subscription=await registration?.pushManager.getSubscription();
  if(!subscription) return;
  // Mesmo com a API indisponível, cancelar no navegador invalida o endpoint antigo.
  const endpoint=subscription.endpoint;
  try { await subscription.unsubscribe(); } finally { await registration.unregister(); }
  if(anterior && token) await window.fetch(`${API_BASE_URL}/empresas/${anterior.empresaId}/notificacoes/painel/push`,{
    method:'DELETE',signal:AbortSignal.timeout(5000),credentials:'include',
    headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},body:JSON.stringify({endpoint})
  }).catch(()=>{});
}
export async function sincronizarPush(usuarioId,empresaId,prefs) {
  const estado=estadoPush();if(!estado || !suportaPush()) return false;
  if(estado.usuarioId!==String(usuarioId) || estado.empresaId!==String(empresaId) || Notification.permission!=='granted') {await desativarPush();return false;}
  const registration=await navigator.serviceWorker.getRegistration('/dashboard');
  const subscription=await registration?.pushManager.getSubscription();
  if(!subscription) {guardar(null);return false;}
  await api(empresaId,'PUT',{endpoint:subscription.endpoint,categorias:categoriasPush(prefs)});
  return true;
}
