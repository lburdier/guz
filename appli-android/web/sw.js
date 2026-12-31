// La collection reste consultable sans réseau : les pages et les images dès la première visite, un modèle 3D dès qu'on l'a regardé une fois.
const NOM = 'guz-__VERSION__', FICHIERS = [/*FICHIERS*/];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(NOM).then((c) => c.addAll(FICHIERS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((l) => Promise.all(l.filter((n) => n.startsWith('guz-') && n !== NOM).map((n) => caches.delete(n)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => { if (e.request.method === 'GET' && new URL(e.request.url).origin === location.origin) e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((r) => r || fetch(e.request).then((x) => { if (x.ok && /\.glb$/.test(new URL(e.request.url).pathname)) { const c = x.clone(); e.waitUntil(caches.open(NOM).then((k) => k.put(e.request.url.split('?')[0], c))); } return x; }))); });
