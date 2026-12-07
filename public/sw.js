const CACHE='cle-valeur-pages-v4';
const BASE='/testdw/';
const ASSETS=[BASE,BASE+'index.html',BASE+'style.css',BASE+'app.js',BASE+'jsQR.js',BASE+'manifest.webmanifest',BASE+'icon-192.png',BASE+'icon-512.png'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(Promise.all([self.clients.claim(),caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('cle-valeur-pages-')&&k!==CACHE).map(k=>caches.delete(k))))])));
self.addEventListener('message',event=>{if(event.data?.type==='SKIP_WAITING')self.skipWaiting()});
self.addEventListener('fetch',event=>{const r=event.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==self.location.origin||!u.pathname.startsWith(BASE)||u.pathname===BASE+'version.json')return;event.respondWith(fetch(r).then(res=>{if(res.ok){const copy=res.clone();caches.open(CACHE).then(c=>c.put(r,copy))}return res}).catch(()=>caches.match(r).then(hit=>hit||(r.mode==='navigate'?caches.match(BASE):Response.error()))))});
