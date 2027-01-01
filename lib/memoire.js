'use strict';
// La mémoire des questions : ce qui a déjà été posé sur ce PC, d'une partie à l'autre et d'un soir à l'autre.
// On pioche dans ce qui n'est jamais sorti. Quand tout est sorti, on reprend ce qui est passé il y a le plus longtemps.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
// un drapeau ou un rébus se reconnaît à sa réponse : la question, elle, est toujours la même
const texteDe = (b) => (b.q && b.visuel ? b.q + '|' + b.bonne : b.q) || b.mot || b.nom || ((b.artiste || '') + '/' + (b.titre || '')) || b.id, cle = (b) => crypto.createHash('sha1').update(String(texteDe(b))).digest('base64').slice(0, 10);
module.exports = (fichier, ecrire) => {
  let vues = {}, n = 0, minuterie = null;
  try { const j = JSON.parse(fs.readFileSync(fichier, 'utf8')); if (j && typeof j.vues === 'object') { vues = j.vues; n = Number(j.n) || 0; } } catch { /* première soirée */ }
  function sauver() {
    if (!ecrire || minuterie) return;
    minuterie = setTimeout(() => { minuterie = null; try { fs.mkdirSync(path.dirname(fichier), { recursive: true }); fs.writeFileSync(fichier + '.tmp', JSON.stringify({ n, vues })); fs.renameSync(fichier + '.tmp', fichier); } catch (e) { console.error('Mémoire des questions :', e.message); } }, 1500); if (minuterie.unref) minuterie.unref();
  }
  return {
    /** parmi L : ce qui n'est jamais sorti, sinon le quart le plus ancien */
    fraiches(L) { const T = L.map((b) => [vues[cle(b)] || 0, b]), jamais = T.filter(([v]) => !v); if (jamais.length) return jamais.map(([, b]) => b); return T.sort((a, b) => a[0] - b[0]).slice(0, Math.max(3, Math.ceil(T.length / 4))).map(([, b]) => b); },
    noter(b) { vues[cle(b)] = ++n; sauver(); },
    inedites: (L) => L.filter((b) => !vues[cle(b)]).length,
    get total() { return n; },
  };
};
module.exports.texteDe = texteDe;
