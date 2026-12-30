// La collection reste consultable sans réseau : tout est gardé à la première visite.
const NOM = 'guz-__VERSION__', FICHIERS = [/*FICHIERS*/];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(NOM).then((c) => c.addAll(FICHIERS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((l) => Promise.all(l.filter((n) => n.startsWith('guz-') && n !== NOM).map((n) => caches.delete(n)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => { if (e.request.method === 'GET' && new URL(e.request.url).origin === location.origin) e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((r) => r || fetch(e.request))); });
