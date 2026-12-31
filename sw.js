self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('push',event=>{
  let message={title:'A little LuvLoop moment 💗',body:'There is something new in your shared space.',url:'/'};
  try { message={...message,...event.data?.json()}; } catch {}
  event.waitUntil(self.registration.showNotification(message.title,{body:message.body,icon:'/logo.png',badge:'/logo.png',data:{url:message.url||'/'},tag:'luvloop-update',renotify:true}));
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  const target=new URL(event.notification.data?.url||'/',self.location.origin).href;
  event.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(clients=>{
    const existing=clients.find(client=>client.url.startsWith(self.location.origin));
    return existing?existing.focus().then(()=>existing.navigate(target)):self.clients.openWindow(target);
  }));
});
