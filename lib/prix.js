'use strict';
// Les prix de la soirée : on note en passant ce que chacun fait, et à la fin chacun repart avec le sien.
// Un prix va toujours à celui qui a fait ça plus que tous les autres. Ceux qui n'en ont aucun reçoivent un prix qui leur ressemble.
const pl = (n) => (n > 1 ? 's' : ''), virgule = (x) => x.toFixed(1).replace('.', ',');
const VIDE = () => ({ bons: 0, faux: 0, buzz: 0, mesures: 0, temps: 0, serie: 0, tomates: 0, booms: 0, ballon: 0, danses: 0, cales: 0, enleves: 0, pieges: 0, tapis: 0, atouts: 0, sauve: 0 });
// v : ce qu'on compare ; min : en dessous, ça ne vaut pas un prix ; poids : les plus drôles passent devant
const PRIX = [
  { cle: 'tomate', nom: 'La Tomate d\'or', v: (c) => c.tomates, min: 2, poids: 1.6, dit: (c) => `${c.tomates} tomates en pleine figure` },
  { cle: 'paratonnerre', nom: 'Le Paratonnerre', v: (c) => c.booms, min: 2, poids: 1.5, dit: (c) => `${c.booms} roquettes dans les mains` },
  { cle: 'etoiles', nom: 'La Tête dans les étoiles', v: (c) => c.enleves, min: 1, poids: 1.3, dit: (c) => `${c.enleves} voyage${pl(c.enleves)} en soucoupe` },
  { cle: 'pinocchio', nom: 'Le Nez de Pinocchio', v: (c) => c.pieges, min: 2, poids: 1.5, dit: (c) => `${c.pieges} personnes ont mordu` },
  { cle: 'poumon', nom: 'Le Poumon d\'acier', v: (c) => c.ballon, min: 14, poids: 1.1, dit: (c) => `un ballon de ${c.ballon} coups de pompe` },
  { cle: 'frisson', nom: 'Le Grand Frisson', v: (c) => c.tapis, min: 1, poids: 1.2, dit: (c) => `${c.tapis} tapis, sans trembler` },
  { cle: 'pied', nom: 'Le Pied lourd', v: (c) => c.cales, min: 2, poids: 1.4, dit: (c) => `${c.cales} départs avant le feu vert` },
  { cle: 'serie', nom: 'La Grande Série', v: (c) => c.serie, min: 4, poids: 1.2, dit: (c) => `${c.serie} bonnes réponses d'affilée` },
  { cle: 'eclair', nom: 'L\'Éclair', v: (c) => (c.mesures >= 3 ? 30 / (1 + c.temps / c.mesures) : 0), min: 2, poids: 1.3, dit: (c) => `${virgule(c.temps / c.mesures)} seconde${c.temps / c.mesures >= 2 ? 's' : ''} par bonne réponse` },
  { cle: 'tirelire', nom: 'La Tirelire d\'or', v: (c) => (c.premier ? 0 : c.score), min: 1500, poids: 1.9, dit: (c) => `${c.score.toLocaleString('fr-FR').replace(/\s/g, ' ')} points marqués, et pas la victoire` },
  { cle: 'imagination', nom: 'Le Prix de l\'imagination', v: (c) => c.faux, min: 4, poids: 1.15, dit: (c) => `${c.faux} réponses que personne n'attendait` },
  { cle: 'tortue', nom: 'La Tortue', v: (c) => (c.mesures >= 3 ? c.temps / c.mesures : 0), min: 2.5, poids: 1.2, dit: (c) => `${virgule(c.temps / c.mesures)} secondes par bonne réponse, sans se presser` },
  { cle: 'gachette', nom: 'La Gâchette', v: (c) => c.buzz, min: 2, poids: 1.1, dit: (c) => `${c.buzz} fois la main sur le buzzer avant tout le monde` },
  { cle: 'machine', nom: 'La Machine', v: (c) => c.bons, min: 4, poids: 1.1, dit: (c) => `${c.bons} bonnes réponses` },
  { cle: 'danse', nom: 'Les Pieds en feu', v: (c) => c.danses, min: 5, poids: 1, dit: (c) => `${c.danses} danses, sans se fatiguer` },
  { cle: 'bras', nom: 'Le Bras long', v: (c) => c.atouts, min: 2, poids: 1, dit: (c) => `${c.atouts} atouts sortis au bon moment` },
];
// pour ceux qui ne sont premiers en rien
const AUTRES = [
  { cle: 'chat', nom: 'Le Chat à neuf vies', si: (c) => c.sauve > 0, dit: () => 'une dernière chance, et pas une de plus' },
  { cle: 'col', nom: 'Le Col blanc', si: (c, T) => T.tomates > 0 && c.tomates === 0, dit: () => 'pas une tache de tomate' },
  { cle: 'tranquille', nom: 'La Force tranquille', si: (c) => c.bons > 0, dit: (c) => `${c.bons} bonne${pl(c.bons)} réponse${pl(c.bons)}, sans un bruit` },
  { cle: 'mascotte', nom: 'La Mascotte', si: () => true, dit: () => 'du début à la fin, et avec le sourire' },
  { cle: 'bonheur', nom: 'Le Porte-bonheur', si: () => true, dit: () => 'les autres disent merci' },
  { cle: 'fairplay', nom: 'Le Fair-play', si: () => true, dit: () => 'quelqu\'un doit bien perdre avec classe' },
  { cle: 'timide', nom: 'Le Grand Timide', si: () => true, dit: () => 'n\'a pas voulu déranger' },
  { cle: 'public', nom: 'L\'Invité d\'honneur', si: () => true, dit: () => 'la meilleure place du plateau' },
];

module.exports = function creerPrix() {
  let N = new Map(); const c = (id) => { if (!N.has(id)) N.set(id, VIDE()); return N.get(id); }, plus = (id, k, n = 1) => { if (id) c(id)[k] += n; };
  // ce qui se voit à l'écran passe par ici : il suffit d'écouter
  const ECOUTE = {
    tomate: (d) => { if (d.miroir) plus(d.de, 'tomates'); else if (!d.protege) plus(d.a, 'tomates'); }, autoTomate: (d) => plus(d.id, 'tomates'), boom: (d) => { if (!d.protege) plus(d.id, 'booms'); },
    buzz: (d) => plus(d.id, 'buzz'), enleve: (d) => plus(d.id, 'enleves'), demarre: (d) => { if (d.cale) plus(d.id, 'cales'); }, atout: (d) => plus(d.de, 'atouts'), danse: (d) => plus(d.id, 'danses'), mise: (d) => { if (d.tapis) plus(d.id, 'tapis'); }, sauve: (d) => plus(d.id, 'sauve'),
  };
  return {
    vider() { N = new Map(); },
    vu(type, d) { if (ECOUTE[type]) ECOUTE[type](d); },
    /** une bonne réponse, avec le temps qu'elle a pris quand tout le monde répond en même temps */
    bon(id, temps) { const x = c(id); x.bons++; if (temps > 0) { x.mesures++; x.temps += temps; } },
    faux(id) { plus(id, 'faux'); },
    serie(id, n) { const x = c(id); x.serie = Math.max(x.serie, n); },
    epreuve(id, r) { if (r.pieges) plus(id, 'pieges', r.pieges); if (r.taille && !r.creve) { const x = c(id); x.ballon = Math.max(x.ballon, r.taille); } },
    /** L : les identifiants, du premier au dernier ; points : leurs scores. Rend un prix pour chacun, le dernier d'abord : la télé garde le gagnant pour la fin */
    decerner(L, points = {}) {
      const J = L.map((id, i) => ({ id, c: { ...c(id), score: points[id] || 0, premier: i === 0 }, gagne: [] })), total = VIDE(); for (const x of J) for (const k of Object.keys(total)) total[k] += x.c[k];
      for (const p of PRIX) {
        const T = J.map((x) => ({ x, v: p.v(x.c) })).sort((a, b) => b.v - a.v), a = T[0], b = T[1]; if (!a || a.v < p.min || (b && b.v === a.v)) continue;      // à égalité, ce n'est le prix de personne
        a.x.gagne.push({ p, force: (b ? Math.min(3, a.v / Math.max(b.v, p.min * 0.5)) : Math.min(3, a.v / p.min)) * p.poids });
      }
      const pris = new Set(), R = [];
      for (const x of J) if (x.gagne.length) { const g = x.gagne.sort((a, b) => b.force - a.force)[0].p; pris.add(g.cle); R.push({ id: x.id, cle: g.cle, nom: g.nom, dit: g.dit(x.c) }); }
      for (const x of J) if (!x.gagne.length) { const g = AUTRES.find((p) => !pris.has(p.cle) && p.si(x.c, total)) || AUTRES[3]; pris.add(g.cle); R.push({ id: x.id, cle: g.cle, nom: g.nom, dit: g.dit(x.c) }); }
      return R.sort((a, b) => L.indexOf(b.id) - L.indexOf(a.id));
    },
    comptes: (id) => ({ ...c(id) }),
  };
};
module.exports.PRIX = [...PRIX, ...AUTRES].map((p) => p.cle);
