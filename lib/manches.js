'use strict';
// Les questions des manches spéciales (dossier « manches ») : vrai ou faux, images mystère, nombres à deviner, mots à dessiner, « qui de nous ».
// On peut en ajouter à la main, dans le même format ; une ligne mal remplie est simplement ignorée.
const fs = require('fs'), path = require('path');
const lire = (f) => { try { const j = JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '')); return Array.isArray(j) ? j : []; } catch { return []; } };
function chargerManches(racine) {
  const pub = path.join(racine, 'public'), image = (u) => (u && String(u).startsWith('/visuels/') && fs.existsSync(path.join(pub, path.normalize(String(u)))) ? String(u) : null), d = path.join(racine, 'manches');
  return {
    vraifaux: lire(path.join(d, 'vrai-faux.json')).filter((x) => x && x.q && typeof x.vrai === 'boolean').map((x, i) => ({ id: 'vf#' + i, q: String(x.q), vrai: x.vrai, info: String(x.info || ''), image: image(x.image), photo: x.photo })),
    image: lire(path.join(d, 'images.json')).filter((x) => x && x.nom && (image(x.image) || x.photo)).map((x, i) => ({ id: 'im#' + i, nom: String(x.nom), genre: String(x.genre || ''), image: image(x.image), photo: x.photo })),
    nombre: lire(path.join(d, 'nombres.json')).filter((x) => x && x.q && [x.valeur, x.min, x.max].every(Number.isFinite) && x.min < x.valeur && x.valeur < x.max).map((x, i) => ({ id: 'nb#' + i, q: String(x.q), valeur: x.valeur, min: x.min, max: x.max, pas: x.pas > 0 ? x.pas : 1, unite: String(x.unite || ''), info: String(x.info || ''), image: image(x.image), photo: x.photo })),
    dessin: lire(path.join(d, 'dessins.json')).filter((x) => x && x.mot && Array.isArray(x.proches) && x.proches.length >= 3).map((x, i) => ({ id: 'de#' + i, mot: String(x.mot), proches: x.proches.map(String) })),
    baratin: lire(path.join(d, 'baratin.json')).filter((x) => x && x.q && x.v && Array.isArray(x.l) && x.l.length >= 3).map((x, i) => ({ id: 'ba#' + i, q: String(x.q), v: String(x.v), l: x.l.map(String), info: String(x.info || '') })),
    bataille: lire(path.join(d, 'bataille.json')).filter((x) => x && x.q && x.bonne && Array.isArray(x.fausses) && x.fausses.length >= 3).map((x, i) => ({ id: 'bt#' + i, type: 'texte', niveau: Math.max(1, Math.min(3, Number(x.niveau) || 2)), q: String(x.q), bonne: String(x.bonne), variantes: [], fausses: [...new Set(x.fausses.map(String))].filter((f) => f !== String(x.bonne)), info: String(x.info || ''), photo: x.photo, image: image(x.image) })),
    quidenous: lire(path.join(d, 'qui-de-nous.json')).filter((x) => x && (typeof x === 'string' || x.q)).map((x, i) => ({ id: 'qn#' + i, q: String(x.q || x) })),
  };
}
module.exports = { chargerManches };
