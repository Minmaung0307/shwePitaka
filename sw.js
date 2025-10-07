const CACHE='shwetipitaka-mm-v1';
const ASSETS=[
  './','./index.html','./style.css','./app.js','./manifest.webmanifest',
  './icons/icon-192.png','./icons/icon-512.png',
  './sutta/dn1.json','./sutta/mn1.json',
  './vinaya/parajika.json','./abhi/dhammasangani.json',
  './dict/pali-my.json'
];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS))); self.skipWaiting();});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.map(k=>k!==CACHE&&caches.delete(k))))); self.clients.claim();});
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET') return;
  e.respondWith(
    caches.match(e.request).then(r=> r || fetch(e.request).then(resp=>{
      const clone=resp.clone(); caches.open(CACHE).then(c=>c.put(e.request, clone)); return resp;
    }).catch(()=>caches.match('./index.html')))
  );
});
