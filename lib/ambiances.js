'use strict';
// L'ambiance de la salle pour chaque thème et chaque manche : deux couleurs de lumière, l'image animée du grand mur, les grains.
// Un thème peut choisir la sienne dans son theme.json : "ambiance": { "couleurs": ["#ff4fa3", "#ff9a3d"], "motif": "coucher" }
const MOTIFS = ['rayons', 'egaliseur', 'coucher', 'espace', 'disco', 'neige', 'bulles', 'globe', 'route', 'fumee', 'cuisine', 'vitesse', 'horloge'];
// a : lumières chaudes et violettes ; b : lumières bleues
const THEMES = {
  'gta-6': { a: '#ff4f9e', b: '#ff9a4a', motif: 'coucher' },
  jul: { a: '#7dff8a', b: '#2fb8ff', motif: 'espace' },
  'tubes-de-soiree': { a: '#ff3fa4', b: '#ffc93a', motif: 'disco', grains: 'paillettes' },
  noel: { a: '#ff3a3a', b: '#ffc46a', motif: 'neige', grains: 'neige' },
  'noel-en-musique': { a: '#2fc47a', b: '#ffcf7a', motif: 'neige', grains: 'neige' },
  argot: { a: '#ff5ec4', b: '#8b6bff', motif: 'bulles' },
  'culture-generale': { a: '#6f7bff', b: '#35b8ff', motif: 'rayons' },
  'monde-et-actu': { a: '#3fd17f', b: '#2aa9ff', motif: 'globe' },
  'code-de-la-route': { a: '#ff8a1c', b: '#ffd23f', motif: 'route' },
  puffs: { a: '#a45cff', b: '#39d6b4', motif: 'fumee' },
  recettes: { a: '#ff6a3d', b: '#ffc23f', motif: 'cuisine' },
  'airs-connus': { a: '#8a7bff', b: '#46d3ff', motif: 'egaliseur' },
};
const MANCHES = {
  chrono: { a: '#2ee6c5', b: '#4f9cff', motif: 'horloge' }, roquette: { a: '#ff3b2e', b: '#ff9a3d', motif: 'vitesse', grains: 'braises' },
  tomates: { a: '#ff5a4a', b: '#7ed957', motif: 'bulles' }, battle: { a: '#ff2a3d', b: '#ffb02e', motif: 'vitesse', grains: 'braises' },
  vraifaux: { a: '#2ee67a', b: '#ff4b5c', motif: 'horloge' }, image: { a: '#4f8cff', b: '#b06cff', motif: 'bulles' }, nombre: { a: '#ffb020', b: '#8b5bff', motif: 'egaliseur' }, mise: { a: '#ffc93c', b: '#ff3b4e', motif: 'rayons', grains: 'paillettes' },
  ballon: { a: '#ff4fa0', b: '#38c6ff', motif: 'bulles' }, echo: { a: '#7c5cff', b: '#2ee6c5', motif: 'egaliseur' }, dessin: { a: '#ff9a3d', b: '#35b8ff', motif: 'bulles' }, quidenous: { a: '#ff5a7a', b: '#ffb52e', motif: 'rayons' },
  feu: { a: '#ff3b2e', b: '#2ee67a', motif: 'vitesse' }, pile: { a: '#46d3ff', b: '#8b5bff', motif: 'fumee' }, defile: { a: '#ffb52e', b: '#ff4fa0', motif: 'fumee' }, vestiaire: { a: '#8b6bff', b: '#ffc46a', motif: 'rayons' }, derby: { a: '#38c6ff', b: '#ffd23f', motif: 'vitesse', grains: 'paillettes' }, baratin: { a: '#ff5ec4', b: '#ffb02e', motif: 'bulles' }, soucoupe: { a: '#5cf2a0', b: '#7a4bff', motif: 'espace' },
  musique: { a: '#c05cff', b: '#46d3ff', motif: 'egaliseur' },
};
const NOMS = { chrono: 'Le Chrono', roquette: 'La Roquette', tomates: 'Les Tomates', battle: 'La Battle finale', vraifaux: 'Vrai ou Faux', image: 'L\'Image mystère', nombre: 'Le Juste Nombre', mise: 'Les Enchères', ballon: 'Ça va péter', echo: 'L\'Écho', dessin: 'Le Gribouillage', quidenous: 'Qui de nous ?', feu: 'Feu vert', pile: 'Pile poil', defile: 'Le Défilé', vestiaire: 'Le Vestiaire', derby: 'Le Derby', baratin: 'Le Baratin', soucoupe: 'La Soucoupe' };
// une couleur voisine, assez vive pour un projecteur
function voisine(hex, decale) {
  const [r, v, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), haut = Math.max(r, v, b), bas = Math.min(r, v, b), d = haut - bas;
  let h = !d ? 0.62 : haut === r ? ((v - b) / d + 6) % 6 / 6 : haut === v ? ((b - r) / d + 2) / 6 : ((r - v) / d + 4) / 6;
  h = (h + decale + 1) % 1; const l = Math.min(0.66, Math.max(0.5, (haut + bas) / 2)), s = 0.85, a = s * Math.min(l, 1 - l);
  return '#' + [0, 8, 4].map((n) => { const k = (n + h * 12) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }).join('');
}
/** les deux couleurs et le motif d'un thème */
function deTheme(t) {
  const p = t.ambiance || {}, [a, b] = p.couleurs || [], d = THEMES[t.id] || { a: voisine(t.couleur, 0), b: voisine(t.couleur, 0.12), motif: t.nbAudio ? 'egaliseur' : 'rayons' };
  return { ...d, ...(a ? { a, b: b || voisine(a, 0.12) } : {}), ...(MOTIFS.includes(p.motif) ? { motif: p.motif } : {}) };
}
/** L'ambiance du moment ; null = couleurs d'origine du plateau. `t` : le thème public de la question ou de la manche. */
function ambianceDe(phase, manche, t, saison) {
  if (!manche || ['accueil', 'intro', 'choixTheme', 'scores', 'cadeau', 'final'].includes(phase)) return saison === 'halloween' ? { cle: 'halloween', a: '#ff7a1c', b: '#8b4dff', motif: 'fumee' } : null;
  if (!t || manche.type === 'battle') return { cle: 'manche-' + manche.type, ...(MANCHES[manche.type] || MANCHES.chrono), nom: NOMS[manche.type] || 'GUZ', image: '/visuels/' + manche.type + '.jpg' };
  return { cle: 'theme-' + t.id, ...deTheme(t), nom: t.nom, image: t.image };
}
module.exports = { ambianceDe, deTheme, MOTIFS, THEMES, MANCHES };
