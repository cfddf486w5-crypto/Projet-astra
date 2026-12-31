const CACHE='astra-v32';
const ASSETS=['./','./index.html','./css/style.css','./js/three.min.js','./js/data.js','./js/data2.js','./js/data3.js','./js/data4.js','./js/data5.js','./js/data6.js','./js/data7.js','./js/data8.js','./js/data9.js','./js/data10.js','./js/orbit.js','./js/sim.js','./js/career.js','./js/asteroids.js','./js/industry.js','./js/autopilot.js','./js/gfx.js','./js/ui.js','./js/cloud.js','./js/feat.js','./js/feat2.js','./js/feat3.js','./js/feat4.js','./js/feat5.js','./js/feat6.js','./manifest.webmanifest','./icon-180.png','./icon-192.png','./icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;
  e.respondWith(caches.match(e.request).then(r=>{const net=fetch(e.request).then(res=>{if(res.ok){const cp=res.clone();caches.open(CACHE).then(c=>c.put(e.request,cp));}return res;}).catch(()=>r||caches.match('./index.html'));return r||net;}));});
