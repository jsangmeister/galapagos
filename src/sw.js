const CACHE_NAME = 'galapagos-field-guide-v1-15';
const MAP_LAYERS = Array.from({length:7},(_,index)=>`./assets/maps/population-layers-${index}.png`);
const CORE = ['./','./index.html','./styles.css','./app.js','./manifest.webmanifest','./data/species.json','./data/map-layers.json','./assets/maps/galapagos-map-base.jpg',...MAP_LAYERS,'./assets/icon.svg','./assets/icon-192.png','./assets/icon-512.png'];
self.addEventListener('install', event => {
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE_NAME);
    await cache.addAll(CORE);
    try {
      const response=await fetch('./data/species.json');
      const data=await response.clone().json();
      const localAssets=[];
      const remoteImages=[];
      for(const s of (data.species||[])) {
        for(const key of ['photo','mapImage','image']) {
          const value=s[key];
          if(value && !/^https?:/i.test(value)) localAssets.push('./'+value.replace(/^\.\//,''));
        }
        for(const item of (s.photos||[])) {
          if(item.src && !/^https?:/i.test(item.src)) localAssets.push('./'+item.src.replace(/^\.\//,''));
          if(item.src && /^https?:/i.test(item.src)) remoteImages.push(item.src);
        }
        const remote=s.photoRemote || (s.photo && /^https?:/i.test(s.photo) ? s.photo : '');
        if(remote) remoteImages.push(remote);
      }
      await Promise.all([...new Set(localAssets)].map(async url=>{try{const r=await fetch(url);if(r.ok)await cache.put(url,r);}catch(_){}}));
      // Cache optional Commons images too. Opaque responses are valid Cache API entries.
      await Promise.all([...new Set(remoteImages)].map(async url=>{try{const req=new Request(url,{mode:'no-cors'});const r=await fetch(req);if(r.ok||r.type==='opaque')await cache.put(req,r);}catch(_){}}));
    } catch(_) {}
    self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>event.waitUntil((async()=>{const keys=await caches.keys();await Promise.all(keys.filter(k=>k.startsWith('galapagos-field-guide-')&&k!==CACHE_NAME).map(k=>caches.delete(k)));await self.clients.claim();})()));
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  const url=new URL(request.url);
  if(url.origin===self.location.origin){
    event.respondWith(caches.match(request).then(cached=>cached||fetch(request).then(response=>{if(response.ok){const clone=response.clone();caches.open(CACHE_NAME).then(c=>c.put(request,clone));}return response;}).catch(()=>caches.match('./index.html'))));
  } else if(url.hostname==='tile.openstreetmap.org'){
    // OSM tiles stay in the browser's regular HTTP cache and are not made available offline.
    return;
  } else if(request.destination==='image'){
    event.respondWith(caches.match(request).then(cached=>cached||fetch(request).then(response=>{if(response.type==='opaque'||response.ok){const clone=response.clone();caches.open(CACHE_NAME).then(c=>c.put(request,clone));}return response;}).catch(()=>new Response('',{status:504,statusText:'Offline image unavailable'}))));
  }
});
