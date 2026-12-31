// GUZ — quelle musique, à quel moment. Une ambiance par mini-jeu, une par monde de questions, et de quoi faire patienter dans la salle.
/** la salle d'attente : elles s'enchaînent dans le désordre ; la première de la liste ouvre la soirée */
const TOUJOURS = ['accueil', 'salon-disco', 'salon-soul', 'salon-latin', 'salon-neon', 'salon-bossa'];
export function programme(saison, date = new Date()) {
  const j = date.getDate(), m = date.getMonth(), reveillon = (m === 11 && j === 31) || (m === 0 && j === 1);
  return [...(reveillon ? ['salon-reveillon'] : []), ...(saison === 'noel' ? ['accueil-noel', ...TOUJOURS.slice(1), 'salon-noel'] : TOUJOURS)];
}
export const TITRES = { accueil: 'Plateau funk', 'accueil-noel': 'Plateau de Noël', 'salon-disco': 'Boule à facettes', 'salon-soul': 'Claps au premier rang', 'salon-latin': 'La Havane en direct', 'salon-neon': 'Néon', 'salon-bossa': 'L\'apéro', 'salon-noel': 'Swing sous le sapin', 'salon-reveillon': 'Champagne' };
const MANCHE = { chrono: 'q-chrono', roquette: 'q-roquette', tomates: 'q-tomates', nombre: 'q-nombre', mise: 'q-mise', image: 'q-image', dessin: 'q-dessin', ballon: 'q-ballon', quidenous: 'q-quidenous', echo: 't-espace', vraifaux: 'suspense', feu: 'q-chrono', pile: 'suspense', defile: 'q-ballon', vestiaire: 'q-image', derby: 'q-tomates', baratin: 'q-quidenous', soucoupe: 'q-soucoupe' };
const THEME = {
  'cinema-series': 't-cinema', 'super-heros': 't-heros', 'jeux-video': 't-jeux', foot: 't-stade', sport: 't-stade', capitales: 't-voyage', drapeaux: 't-voyage', 'monde-et-actu': 't-voyage', france: 't-paname', histoire: 't-roi', 'airs-connus': 't-roi',
  'espace-sciences': 't-espace', 'corps-humain': 't-labo', 'culture-generale': 't-labo', 'annees-2000': 't-2000', 'annees-2000-en-sons': 't-2000', 'tubes-de-soiree': 't-2000', jul: 't-2000', 'annees-80': 't-80', internet: 't-net', emojis: 't-net', 'creation-3d': 't-net', argot: 't-rap', 'rap-francais': 't-rap',
  recettes: 't-cuisine', animaux: 't-jungle', mangas: 't-manga', 'code-de-la-route': 't-route', noel: 't-noel', 'noel-en-musique': 't-noel', 'nouvel-an': 't-reveillon', 'gta-6': 't-miami', puffs: 't-fumee', proverbes: 't-fable',
};
// ces manches gardent toujours la leur : c'est elle qui fait la tension
const A_SOI = new Set(['roquette', 'mise', 'battle']);
/** la musique d'une manche : celle du thème s'il en a une, sinon celle du mini-jeu */
export function fondDe(e) {
  const m = e.manche, q = e.question; if (!m) return null;
  if (m.type === 'battle') { const debout = e.joueurs.filter((j) => !j.elimine).length; return (q && q.n > 5) || (debout <= 2 && e.joueurs.length > 2) ? 'battle-2' : 'battle'; }
  const t = (q && q.theme) || m.theme; return (!A_SOI.has(m.type) && t && THEME[t.id]) || MANCHE[m.type] || 'suspense';
}
