// Não intercepta navegação nem guarda páginas, credenciais ou pedidos em cache.
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('push',event=>{
  event.waitUntil(self.registration.showNotification('Novidades no restaurante — Geste',{
    body:'Há novos avisos para sua equipe. Abra o painel para conferir.',
    icon:'/logo1.svg',tag:'geste-painel',renotify:true,data:{url:'/dashboard'},
  }));
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  event.waitUntil((async()=>{
    const tabs=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    const aberta=tabs.find(tab=>new URL(tab.url).origin===self.location.origin && new URL(tab.url).pathname.startsWith('/dashboard'));
    if(aberta) return aberta.focus();
    return self.clients.openWindow('/dashboard');
  })());
});
