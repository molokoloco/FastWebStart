/* Copie locale de la page : elle s'affiche sans attendre le réseau, même hors ligne.
   construire.js remplace VERSION et FICHIERS ; un nouveau contenu change la version, qui remplace la copie d'un bloc. */
const VERSION = 'fws-/*VERSION*/', FICHIERS = [/*FICHIERS*/];
self.addEventListener('install', (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FICHIERS.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('fws-') && n !== VERSION).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(async (c) => {
    const copie = await c.match(e.request, { ignoreSearch: true }); if (copie) return copie;
    const r = await fetch(e.request);
    if (r.ok && e.request.url.includes('/polices/liens-')) e.waitUntil(c.put(e.request, r.clone())); // la police choisie, copiée à son premier usage
    return r;
  }));
});
