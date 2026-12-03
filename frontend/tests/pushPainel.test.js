import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { categoriasPush, chaveAplicacao, desativarPush, pushAtivoPara, ativarPush } from '../src/utils/pushPainel.js';

test('push indisponível no servidor não solicita permissão nem registra aparelho',async()=>{
  const originais=Object.fromEntries(['window','navigator','Notification'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
  let solicitou=false;
  try {
    Object.defineProperty(globalThis,'window',{configurable:true,value:{isSecureContext:true,PushManager:{},Notification:{}}});
    Object.defineProperty(globalThis,'navigator',{configurable:true,value:{serviceWorker:{register:()=>assert.fail('Não registrar')}}});
    Object.defineProperty(globalThis,'Notification',{configurable:true,value:{requestPermission:()=>{solicitou=true;}}});
    await assert.rejects(ativarPush(1,2,{}, {disponivel:false}),/não estão disponíveis/);
    assert.equal(solicitou,false);
  } finally {for(const [k,d] of Object.entries(originais)){if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k];}}
});

test('push respeita as categorias desligadas e decodifica chave base64url',()=>{
  assert.deepEqual(categoriasPush({pedidos:true,mesas:false,atendimento:false,estoque:false,pagamentos:false}),['pedidos']);
  assert.deepEqual([...chaveAplicacao('BP_-AA')],[4,255,254,0]);
});
test('aviso do navegador só é substituído pelo push da conta e loja atuais',()=>{
  const estado={usuarioId:'1',empresaId:'2'};
  assert.equal(pushAtivoPara(1,2,estado),true);
  assert.equal(pushAtivoPara(3,2,estado),false);
  assert.equal(pushAtivoPara(1,4,estado),false);
  assert.equal(pushAtivoPara(1,2,null),false);
});
test('sair cancela a inscrição e fecha avisos mesmo se a API falhar',async()=>{
  const originais=Object.fromEntries(['window','navigator','localStorage'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
  const dados=new Map([['geste_push_aparelho',JSON.stringify({usuarioId:'1',empresaId:'2'})],['token','token-local-ficticio']]);
  let unsubscribed=false,unregistered=false,closed=false,called=false;
  try {
    Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>dados.get(k),removeItem:k=>dados.delete(k)}});
    Object.defineProperty(globalThis,'window',{configurable:true,value:{dispatchEvent:()=>{},fetch:async()=>{called=true;throw new Error('offline');}}});
    Object.defineProperty(globalThis,'navigator',{configurable:true,value:{serviceWorker:{getRegistration:async()=>({
      getNotifications:async()=>[{close:()=>closed=true}],pushManager:{getSubscription:async()=>({endpoint:'https://fcm.googleapis.com/teste',unsubscribe:async()=>unsubscribed=true})},unregister:async()=>unregistered=true,
    })}}});
    await desativarPush();assert.equal(unsubscribed,true);assert.equal(unregistered,true);assert.equal(closed,true);assert.equal(called,true);assert.equal(dados.has('geste_push_aparelho'),false);
  } finally { for(const [k,d] of Object.entries(originais)) {if(d) Object.defineProperty(globalThis,k,d);else delete globalThis[k];} }
});
function worker() {
  const events={},shows=[],opened=[];
  const self={location:{origin:'https://www.digitaltricks.com.br'},
    addEventListener:(name,fn)=>events[name]=fn,
    registration:{showNotification:async(...args)=>shows.push(args)},
    clients:{matchAll:async()=>[],openWindow:async path=>opened.push(path)},skipWaiting:async()=>{},
  };
  vm.runInNewContext(readFileSync(new URL('../public/dashboard-push-sw.js',import.meta.url),'utf8'),{self,URL});
  return {events,shows,opened,self};
}
test('push não expõe dados recebidos e não instala interceptação/cache de páginas',async()=>{
  const w=worker();let done;
  w.events.push({data:{json:()=>({cliente:'Nome privado',url:'https://evil.test'})},waitUntil:p=>done=p});await done;
  assert.equal(w.shows.length,1);assert.equal(w.shows[0][1].data.url,'/dashboard');
  assert.ok(!JSON.stringify(w.shows).includes('Nome privado'));assert.equal(w.events.fetch,undefined);
});
test('clique abre o painel e ignora URL arbitrária do evento',async()=>{
  const w=worker();let done,closed=false;
  w.events.notificationclick({notification:{data:{url:'https://evil.test'},close:()=>closed=true},waitUntil:p=>done=p});await done;
  assert.equal(closed,true);assert.deepEqual(w.opened,['/dashboard']);
});
test('clique reutiliza somente painel da mesma origem',async()=>{
  const w=worker();let done,focused=false;
  w.self.clients.matchAll=async()=>[{url:'https://evil.test/dashboard',focus:()=>assert.fail('origem externa')},{url:'https://www.digitaltricks.com.br/dashboard#mesas',focus:async()=>focused=true}];
  w.events.notificationclick({notification:{close:()=>{}},waitUntil:p=>done=p});await done;
  assert.equal(focused,true);assert.equal(w.opened.length,0);
});
