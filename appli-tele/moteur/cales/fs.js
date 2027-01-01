'use strict';
// Les fichiers du jeu, vus par le moteur quand il tourne dans la télé. Les textes sont lus d'avance, les sons à la demande,
// et seul le dossier « donnees » (profils, parties, questions déjà vues) s'écrit : l'appli le garde dans sa mémoire.
const { Buffer } = require('buffer'), path = require('./path');
const RACINE = '/guz', DONNEES = RACINE + '/donnees/';
const poids = new Map(), dossiers = new Map(), textes = new Map(), ecrits = new Map();          // chemin -> poids ; dossier -> noms ; chemin -> contenu
let lien = null, sauver = () => {};
const erreur = (code, p) => Object.assign(new Error(code + ': ' + p), { code }), net = (p) => { const n = path.normalize(String(p)); return n.length > 1 && n.endsWith('/') ? n.slice(0, -1) : n; };
function ranger(p) { const d = path.dirname(p), n = path.basename(p); if (!dossiers.has(d)) { dossiers.set(d, new Set()); if (d !== '/' && d !== '.') ranger(d); } dossiers.get(d).add(n); }
/** à appeler avant de démarrer le jeu */
async function preparer(adresse, ecrire) {
  lien = adresse; sauver = ecrire;
  const [T, D] = await Promise.all([fetch(adresse('textes')).then((r) => r.json()), fetch(adresse('donnees')).then((r) => r.arrayBuffer())]);
  for (const l of T.fichiers) { const i = l.indexOf('\t'), p = RACINE + '/' + l.slice(i + 1); poids.set(p, Number(l.slice(0, i))); ranger(p); }
  for (const [n, t] of Object.entries(T.textes)) { const p = RACINE + '/' + n; textes.set(p, t); if (!poids.has(p)) { poids.set(p, t.length); ranger(p); } }
  const b = new Uint8Array(D); let i = 0, L = []; while (i < b.length && b[i] !== 10) { const f = b.indexOf(10, i), [n, k] = new TextDecoder().decode(b.subarray(i, f)).split('\t'); L.push([n, Number(k)]); i = f + 1; } i++;
  for (const [n, k] of L) { ecrits.set(DONNEES + n, Buffer.from(b.slice(i, i + k))); ranger(DONNEES + n); i += k; }
  dossiers.has(RACINE + '/donnees') || ranger(DONNEES + '.');
}
function octets(p) {
  p = net(p); if (ecrits.has(p)) return ecrits.get(p); if (textes.has(p)) return Buffer.from(textes.get(p), 'utf8'); if (!poids.has(p)) throw erreur('ENOENT', p);
  const x = new XMLHttpRequest(); x.open('GET', lien('fichier', 'nom=' + encodeURIComponent(p.slice(RACINE.length + 1))), false); x.responseType = 'arraybuffer'; x.send(); if (x.status !== 200) throw erreur('EIO', p); return Buffer.from(x.response);
}
const existsSync = (p) => { p = net(p); return ecrits.has(p) || poids.has(p) || dossiers.has(p); };
function readFileSync(p, o) { const enc = typeof o === 'string' ? o : o && o.encoding, q = net(p); if (enc && textes.has(q) && !ecrits.has(q)) return textes.get(q); const b = octets(p); return enc ? b.toString(enc) : b; }
function statSync(p) { p = net(p); const f = ecrits.has(p) ? ecrits.get(p).length : poids.get(p), d = dossiers.has(p); if (f == null && !d) throw erreur('ENOENT', p); return { size: f || 0, mtimeMs: 1, isFile: () => f != null, isDirectory: () => f == null && d }; }
function readdirSync(p, o) { p = net(p); const d = dossiers.get(p); if (!d) throw erreur('ENOENT', p); const L = [...d].filter((n) => n !== '.' && n !== '').sort(); return o && o.withFileTypes ? L.map((n) => ({ name: n, isDirectory: () => dossiers.has(p + '/' + n), isFile: () => !dossiers.has(p + '/' + n) })) : L; }
function writeFileSync(p, c) { p = net(p); if (!p.startsWith(DONNEES)) throw erreur('EROFS', p); const b = typeof c === 'string' ? Buffer.from(c, 'utf8') : Buffer.from(c); ecrits.set(p, b); ranger(p); if (p.endsWith('.json')) sauver(p.slice(DONNEES.length), b); }
function renameSync(a, b) { a = net(a); const c = ecrits.get(a); if (!c) throw erreur('ENOENT', a); ecrits.delete(a); dossiers.get(path.dirname(a)).delete(path.basename(a)); writeFileSync(b, c); }
function mkdirSync(p) { p = net(p); if (!dossiers.has(p)) { dossiers.set(p, new Set()); ranger(p); } }
function rmSync(p) { p = net(p); if (ecrits.delete(p)) dossiers.get(path.dirname(p)).delete(path.basename(p)); }
const ouverts = new Map(); let numero = 3;
const plusTard = (f) => (...a) => { const suite = a.pop(); let r, e = null; try { r = f(...a); } catch (x) { e = x; } setTimeout(() => (e ? suite(e) : suite(null, r)), 0); }, promesse = (f) => async (...a) => f(...a);
module.exports = {
  preparer, existsSync, readFileSync, statSync, readdirSync, writeFileSync, renameSync, mkdirSync, rmSync, unlinkSync: rmSync,
  openSync(p) { const n = numero++; ouverts.set(n, octets(p)); return n; }, closeSync(n) { ouverts.delete(n); }, fstatSync: (n) => ({ size: ouverts.get(n).length }),
  readSync(n, b, o, l, pos) { const s = ouverts.get(n).subarray(pos, pos + l); b.set(s, o); return s.length; },
  stat: plusTard(statSync), readFile: plusTard(readFileSync), createReadStream(p, o = {}) { return { on() { return this; }, pipe(res) { let b; try { b = octets(p); } catch { res.end(); return res; } res.end(o.start != null ? b.subarray(o.start, o.end + 1) : b); return res; } }; },
  promises: { readFile: promesse(readFileSync), writeFile: promesse(writeFileSync), mkdir: promesse(mkdirSync), stat: promesse(statSync), readdir: promesse(readdirSync) },
};
