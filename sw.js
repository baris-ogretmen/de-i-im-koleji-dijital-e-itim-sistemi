/* Değişim Koleji — bildirim servis çalışanı (sw.js)
   Okul sistemi dosyasıyla AYNI klasöre yükleyin. Önbellek tutmaz (güncellemeler hemen gelir).
   Görevi: telefona bildirim göstermek, bildirime dokununca uygulamayı açmak. */
self.addEventListener('install', function(e){ self.skipWaiting(); });
self.addEventListener('activate', function(e){ e.waitUntil(self.clients.claim()); });
/* Sürüm 91: Bildirim Kutusu — gelen her bildirim cihazda saklanır (uygulamada 🔔 ile okunur, silinir, cevaplanır). Yalnız bu telefonda, en çok 200 kayıt. */
function zkAc(){ return new Promise(function(res,rej){ try{ var q=indexedDB.open('zbildirim',1); q.onupgradeneeded=function(){ var db=q.result; if(!db.objectStoreNames.contains('kutu')) db.createObjectStore('kutu',{keyPath:'id'}); }; q.onsuccess=function(){ res(q.result); }; q.onerror=function(){ rej(q.error); }; }catch(x){ rej(x); } }); }
function zkYaz(k){ return zkAc().then(function(db){ return new Promise(function(res){ var t=db.transaction('kutu','readwrite'); var st=t.objectStore('kutu'); st.put(k);
  var c=st.getAll(); c.onsuccess=function(){ var l=(c.result||[]).sort(function(a,b){ return b.ts-a.ts; }); l.slice(200).forEach(function(x){ st.delete(x.id); }); };
  t.oncomplete=function(){ res(); }; t.onerror=function(){ res(); }; }); }).catch(function(){}); }
function zkOkundu(id){ return zkAc().then(function(db){ return new Promise(function(res){ var t=db.transaction('kutu','readwrite'); var st=t.objectStore('kutu'); var g=st.get(id); g.onsuccess=function(){ if(g.result){ g.result.okundu=true; st.put(g.result); } }; t.oncomplete=function(){ res(); }; t.onerror=function(){ res(); }; }); }).catch(function(){}); }
function zkHaber(){ return self.clients.matchAll({type:'window', includeUncontrolled:true}).then(function(l){ l.forEach(function(c){ try{ c.postMessage({tip:'zbildirim'}); }catch(x){} }); }).catch(function(){}); }
self.addEventListener('notificationclick', function(e){
  e.notification.close();
  var zid = e.notification.data && e.notification.data.zid; if (zid) { try { e.waitUntil(zkOkundu(zid)); } catch(x){} }
  var url = (e.notification.data && e.notification.data.url) || self.registration.scope;
  if (zid) url = url.split('#')[0] + '#zb=' + encodeURIComponent(zid);
  e.waitUntil(self.clients.matchAll({type:'window', includeUncontrolled:true}).then(function(list){
    for (var i=0;i<list.length;i++){ var c=list[i]; if (c.url.indexOf(self.registration.scope)===0 && 'focus' in c){ if (zid) { try { c.postMessage({tip:'zbildirim-ac', id:zid}); } catch(x){} } return c.focus(); } }
    if (self.clients.openWindow) return self.clients.openWindow(url);
  }));
});
/* Sürüm 52: uygulama KAPALIYKEN gelen bildirimler (kasa sunucusundan) */
self.addEventListener('push', function(e){
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch(x){ d = { baslik:'Değişim Koleji', govde: e.data ? e.data.text() : '' }; }
  var zid = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2,6);
  var opt = { body: d.govde || d.body || '', icon: d.icon, badge: d.icon, data: { url: d.url || self.registration.scope, zid: zid } };
  if (d.etiket) { opt.tag = d.etiket; opt.renotify = false; }
  e.waitUntil(Promise.all([
    self.registration.showNotification(d.baslik || d.title || 'Değişim Koleji', opt),
    zkYaz({ id: zid, baslik: d.baslik || d.title || 'Değişim Koleji', govde: d.govde || d.body || '', etiket: d.etiket || '', url: d.url || '', ts: Date.now(), okundu: false }).then(zkHaber),
    (self.navigator && self.navigator.setAppBadge) ? self.registration.getNotifications().then(function(l){ return self.navigator.setAppBadge(l.length||1); }).catch(function(){}) : Promise.resolve()
  ]));
});
