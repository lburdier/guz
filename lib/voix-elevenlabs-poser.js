'use strict';
// Installe les voix et les bruitages générés sur le compte ElevenLabs de Lucas : au premier lancement, le jeu télécharge les prises
// (liens privés valables un jour, dans lib/voix-elevenlabs.json), les garde dans donnees/elevenlabs, puis les découpe phrase par phrase.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { trames } = require('./extraits');
const cleDe = (qui, t) => crypto.createHash('sha1').update(qui + '|' + t).digest('hex').slice(0, 12);
const lire = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const permis = (u) => { const h = new URL(u); return h.protocol === 'https:' && (/(^|\.)elevenlabsusercontent\.com$/.test(h.hostname) || (h.hostname === 'storage.googleapis.com' && h.pathname.startsWith('/xi-backend/'))); };

/** le volume de chaque trame MP3, en décibels approximatifs, lu dans son en-tête : pas besoin de décoder le son */
function volumes(b, T) {
  return T.map(([p]) => {
    const v1 = ((b[p + 1] >> 3) & 3) === 3, mono = (b[p + 3] >> 6) === 3, canaux = mono ? 1 : 2; let bit = (p + 4 + ((b[p + 1] & 1) ? 0 : 2)) * 8;
    const lireBits = (n) => { let r = 0; for (; n--; bit++) r = (r << 1) | ((b[bit >> 3] >> (7 - (bit & 7))) & 1); return r; };
    bit += v1 ? 9 + (mono ? 5 : 3) + 4 * canaux : 8 + (mono ? 1 : 2); let m = 0;
    for (let g = 0; g < (v1 ? 2 : 1); g++) for (let c = 0; c < canaux; c++) { const long = lireBits(12), gros = lireBits(9), gain = lireBits(8); bit += (v1 ? 4 : 9) + 1 + 22 + (v1 ? 3 : 2); if (long && gros + long > 12) m = Math.max(m, gain * 1.505 + Math.min(12, gros / 12)); }
    return m;
  });
}
/** où couper entre deux phrases : au milieu du plus long passage silencieux entre la fin de l'une et le début de l'autre */
function silence(T, V, a, z, repli) {
  let i = T.findIndex((t) => t[1] >= a), k = T.findIndex((t) => t[1] > z); if (i < 0) i = 0; if (k < 0) k = T.length; if (k - i < 2) return [repli, repli];
  const L = V.slice(i, k), bas = Math.min(...L), haut = Math.max(...L), seuil = bas + Math.max(4, (haut - bas) * 0.28); let best = null, d = -1;
  for (let j = 0; j <= L.length; j++) { const calme = j < L.length && L[j] <= seuil; if (calme && d < 0) d = j; if (!calme && d >= 0) { const n = j - d, note = n + j * 0.02; if (!best || note > best.note) best = { note, d, f: j }; d = -1; } }
  return best ? [T[i + best.d][1], (T[i + best.f] || T[T.length - 1])[1]] : [repli, repli];
}
function decouper(b, prise) {
  const { t: T, fin } = trames(b); if (T.length < 20) throw new Error('fichier illisible');
  if (/Xing|Info/.test(b.toString('latin1', T[0][0], T[0][0] + 48))) T.shift();      // cette première trame ne contient pas de son : elle annonce la durée de toute la prise
  const V = volumes(b, T), L = prise.lignes, B = [];
  for (let i = 0; i + 1 < L.length; i++) { const suivant = L[i + 1][1]; B.push(silence(T, V, Math.max(L[i][3] == null ? L[i][2] - 0.9 : L[i][3], suivant - 1.6), suivant + 0.06, suivant - 0.05)); }
  return L.map(([texte], i) => {
    const a = i ? Math.max(B[i - 1][0], B[i - 1][1] - 0.13) : Math.max(0, L[0][1] - 0.15), z = i < B.length ? Math.min(B[i][1], B[i][0] + 0.3) : T[T.length - 1][1] + 1;
    let x = T.findIndex((t) => t[1] >= a - 0.026), y = T.findIndex((t) => t[1] >= z); if (x < 0) x = 0; if (y < 0) y = T.length;
    [x, y] = rogner(V, x, y); return { texte, a: T[x][1], z: y < T.length ? T[y][1] : T[T.length - 1][1], donnees: b.subarray(T[x][0], y < T.length ? T[y][0] : fin) };
  });
}
// un petit bruit de bouche isolé après la phrase (ou avant) ferait attendre plus d'une seconde de silence : on coupe avant lui
function rogner(V, x, y) {
  const tri = V.slice(x, y).sort((a, b) => a - b), fond = tri[Math.floor(tri.length * 0.1)] || 0, S = [];
  for (let i = x; i < y; i++) if (V[i] > fond + 25) { const d = S[S.length - 1]; if (d && i - d[1] <= 8) d[1] = i; else S.push([i, i]); }
  const bruit = (s, vide) => s[1] - s[0] < 4 && vide >= 20;                           // moins d'un dixième de seconde, après une demi-seconde de silence
  while (S.length > 1 && bruit(S[S.length - 1], S[S.length - 1][0] - S[S.length - 2][1])) { S.pop(); y = Math.min(y, S[S.length - 1][1] + 13); }
  while (S.length > 1 && bruit(S[0], S[1][0] - S[0][1])) { S.shift(); x = Math.max(x, S[0][0] - 6); }
  return [x, y];
}
async function telecharger(prise) {
  let err = null;
  for (const u of prise.liens) { if (!u) continue; const v = process.env.GUZ_PRISES ? process.env.GUZ_PRISES + prise.id + '.mp3' : u; if (!process.env.GUZ_PRISES && !permis(u)) continue; try { const r = await fetch(v, { signal: AbortSignal.timeout(45000) }); if (!r.ok) throw new Error('réponse ' + r.status); const b = Buffer.from(await r.arrayBuffer()); if (b.length < 4000 || trames(b).t.length < 20) throw new Error('ce n\'est pas un son'); return b; } catch (e) { err = e; } }
  throw err || new Error('aucun lien');
}
/** public_ : dossier public du jeu ; donnees : dossier des données ; surAvance(etat) à chaque prise posée */
async function poser(public_, donnees, surAvance = () => {}) {
  const M = lire(path.join(__dirname, 'voix-elevenlabs.json'), null); if (!M) return null;
  const garde = path.join(donnees, 'elevenlabs'), dv = path.join(public_, 'voix-elevenlabs'), dm = path.join(public_, 'musique-elevenlabs'), iv = path.join(dv, 'index.json'), im = path.join(dm, 'index.json');
  const V = Object.assign({ moteur: 'elevenlabs', fichiers: {} }, lire(iv, {})), S = lire(im, {}), manque = (p) => (p.son ? !S[p.son] : p.lignes.some((l) => l[0] && !V.fichiers[p.qui + '|' + l[0]]));
  const aFaire = M.prises.filter(manque), bilan = { total: M.prises.length, reste: aFaire.length, posees: 0, erreurs: 0, expire: false }; if (!aFaire.length) return bilan;
  for (const d of [garde, dv, dm]) fs.mkdirSync(d, { recursive: true });
  for (const p of aFaire) {
    try {
      const f = path.join(garde, p.id + '.mp3'); let b = fs.existsSync(f) ? fs.readFileSync(f) : null; if (!b) { b = await telecharger(p); fs.writeFileSync(f, b); }
      if (p.son) { fs.writeFileSync(path.join(dm, p.son + '.mp3'), b); S[p.son] = { fichier: p.son + '.mp3', duree: p.duree, ...(p.son === 'brouhaha' ? { boucle: true, fondu: 1.2 } : {}) }; fs.writeFileSync(im, JSON.stringify(S, null, 1)); } else {
        for (const x of decouper(b, p)) { if (!x.texte) continue; const k = p.qui + '|' + x.texte; if (V.fichiers[k]) continue; const n = cleDe(p.qui, x.texte) + '.mp3'; fs.writeFileSync(path.join(dv, n), x.donnees); V.fichiers[k] = n; }
        fs.writeFileSync(iv, JSON.stringify(V, null, 0));
      }
      bilan.posees++;
    } catch (e) { bilan.erreurs++; bilan.erreur = e.message; if (Date.now() / 1000 > (p.expire || M.expirent)) bilan.expire = true; if (bilan.erreurs >= 4 && !bilan.posees) break; }
    bilan.reste--; surAvance(bilan);
  }
  return bilan;
}
module.exports = { rogner, poser, decouper, volumes };
