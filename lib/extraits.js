'use strict';
// Le jeu ne diffuse jamais un morceau entier : seulement un court extrait.
// MP3 et WAV sont coupés ici, le reste du fichier ne sort pas du disque. Les autres formats sont arrêtés par la télé au bout du même temps.
const fs = require('fs');
const path = require('path');
const DUREE = 20;                                   // secondes
const DEBITS = { 1: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], 2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160] };
const FREQS = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };

function trames(b) {                                // positions des trames MP3 (couche III)
  let p = 0; const t = []; let s = 0;
  if (b.toString('latin1', 0, 3) === 'ID3') p = 10 + (((b[6] & 127) << 21) | ((b[7] & 127) << 14) | ((b[8] & 127) << 7) | (b[9] & 127));
  while (p + 4 < b.length) {
    if (b[p] !== 0xff || (b[p + 1] & 0xe0) !== 0xe0) { p++; continue; }
    const v = (b[p + 1] >> 3) & 3, c = (b[p + 1] >> 1) & 3, d = (b[p + 2] >> 4) & 15, f = (b[p + 2] >> 2) & 3;
    if (v === 1 || c !== 1 || d === 0 || d === 15 || f === 3) { p++; continue; }
    const hz = FREQS[v][f], n = Math.floor(((v === 3 ? 144 : 72) * DEBITS[v === 3 ? 1 : 2][d] * 1000) / hz) + ((b[p + 2] >> 1) & 1);
    if (n < 24 || p + n > b.length) break;
    if (p + n + 1 < b.length && !(b[p + n] === 0xff && (b[p + n + 1] & 0xe0) === 0xe0) && b.toString('latin1', p + n, p + n + 3) !== 'TAG') { p++; continue; }
    t.push([p, s]); s += (v === 3 ? 1152 : 576) / hz; p += n;
  }
  return { t, duree: s, fin: p };
}
const debutDe = (duree, depart, graine) => (duree <= DUREE + 4 ? 0 : depart === 'debut' ? 0 : Math.min(duree - DUREE - 2, duree * (0.12 + 0.45 * graine)));

function mp3(b, depart, graine) {
  const { t, duree, fin } = trames(b);
  if (t.length < 20) return null;
  // la première trame annonce la longueur du morceau ENTIER : la télé croyait recevoir 50 secondes, sautait au milieu, et on n'entendait que la fin des 20 secondes
  const tete = b.toString('latin1', t[0][0], t[0][0] + 200), notice = /Xing|Info|VBRI/.test(tete) ? 1 : 0;
  const a = debutDe(duree, depart, graine), i = Math.max(notice, t.findIndex((x) => x[1] >= a)), k = t.findIndex((x) => x[1] >= a + DUREE);
  return b.subarray(t[i][0], k < 0 ? fin : t[k][0]);
}
function wav(b, depart, graine) {
  if (b.toString('latin1', 0, 4) !== 'RIFF') return null;
  let p = 12, fmt = null;
  while (p + 8 <= b.length) {
    const id = b.toString('latin1', p, p + 4), n = b.readUInt32LE(p + 4);
    if (id === 'fmt ') fmt = b.subarray(p, p + 8 + n);
    if (id === 'data' && fmt) {
      const oct = fmt.readUInt32LE(16), bloc = fmt.readUInt16LE(20), total = Math.min(n, b.length - p - 8), duree = total / oct;
      const a = Math.floor((debutDe(duree, depart, graine) * oct) / bloc) * bloc, l = Math.min(total - a, Math.floor((DUREE * oct) / bloc) * bloc);
      const t = Buffer.alloc(12); t.write('RIFF', 0, 'latin1'); t.writeUInt32LE(4 + fmt.length + 8 + l, 4); t.write('WAVE', 8, 'latin1');
      const h = Buffer.alloc(8); h.write('data', 0, 'latin1'); h.writeUInt32LE(l, 4);
      return Buffer.concat([t, fmt, h, b.subarray(p + 8 + a, p + 8 + a + l)]);
    }
    p += 8 + n + (n & 1);
  }
  return null;
}
const cache = new Map();
/** { type, donnees } pour un mp3 ou un wav, null pour les autres formats */
function extrait(fichier, depart, graine) {
  const ext = path.extname(fichier).toLowerCase(), k = fichier + '|' + depart + '|' + graine;
  if (cache.has(k)) return cache.get(k);
  if (ext !== '.mp3' && ext !== '.wav') return null;
  if (fs.statSync(fichier).size > 120e6) return null;
  const b = fs.readFileSync(fichier), d = ext === '.mp3' ? mp3(b, depart, graine) : wav(b, depart, graine);
  const r = d ? { type: ext === '.mp3' ? 'audio/mpeg' : 'audio/wav', donnees: Buffer.from(d) } : null;
  cache.set(k, r); if (cache.size > 6) cache.delete(cache.keys().next().value);
  return r;
}
module.exports = { trames, extrait, DUREE };
