'use strict';
// Le moteur du jeu dans la télé : le même « server.js » que sur le PC, lancé dans un fil à part de la page de l'appli.
// Ce fichier lui prépare ce que Node lui donne d'habitude : fichiers, réseau, minuteries.
const { Buffer } = require('buffer'), pont = require('./pont'), fs = require('fs');
self.Buffer = Buffer; Object.defineProperty(Number.prototype, 'unref', { value() { return this; }, configurable: true });      // « setInterval(...).unref() » : ici une minuterie n'est qu'un numéro
self.setImmediate = (f, ...a) => setTimeout(f, 0, ...a);
if (!AbortSignal.timeout) AbortSignal.timeout = (ms) => { const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal; };
let env = {}; try { env = pont.essai ? JSON.parse(pont.essai) : {}; } catch { /* réglages d'essai illisibles */ }
self.process = { argv: ['node', 'server.js', '--port=3000', '--sans-voix', '--sans-maj', ...(env.ARGS || [])], env, platform: 'android', pid: 1, version: 'v20', exit: (c) => { console.log('Le moteur demande à s\'arrêter (' + c + ').'); } };
// Internet : seulement les extraits de Deezer, par l'appli (une page n'a pas le droit d'y aller elle-même)
const sortir = self.fetch.bind(self); self.fetch = (u, o) => { const a = String(u); return /^https:\/\/([a-z0-9-]+\.)*(deezer\.com|dzcdn\.net)\//.test(a) ? sortir(pont.adresse('dehors', 'u=' + encodeURIComponent(a)), { signal: o && o.signal }) : sortir(u, o); };
for (const n of ['log', 'warn', 'error']) { const f = console[n].bind(console); console[n] = (...a) => { f(...a); pont.dire(a.map((x) => (x && x.stack) || (typeof x === 'object' ? JSON.stringify(x) : x)).join(' ')); }; }
self.addEventListener('unhandledrejection', (e) => console.error('Moteur :', e.reason)); self.addEventListener('error', (e) => console.error('Moteur :', e.message, e.filename, e.lineno));
(async () => {
  await pont.brancher(); await fs.preparer(pont.adresse, pont.sauver);
  process.argv[2] = '--port=' + pont.port; require('GUZ/server.js');
  postMessage({ pret: true, port: pont.port });
})().catch((e) => { console.error('Le moteur ne démarre pas :', e); postMessage({ rate: String((e && e.message) || e) }); });
