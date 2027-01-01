// GUZ — le direct : ce que Guz et Ève disent pendant qu'on joue. Jamais par-dessus quelqu'un, jamais une phrase qui n'aurait pas le temps de finir, et jamais avec la voix de Windows.
import { momentAtout } from '/commun/moment.js';
const CHIFFRES = { 4: 'Quatre', 5: 'Cinq', 6: 'Six', 7: 'Sept', 8: 'Huit', 9: 'Neuf', 10: 'Dix', 12: 'Douze' };
export function creerDirect({ etat, maintenant, voix, plateau, tirer, REPLIQUES: R }) {
  let minuteries = [], rappel = 0; const faites = new Set();                     // rappel : combien de questions depuis le dernier « ton atout clignote »
  const arreter = () => { minuteries.forEach(clearTimeout); minuteries = []; };
  const cleDe = (e) => [e.phase, e.mancheIndex, e.question ? e.question.uid + ((e.question.epreuve || {}).etape || '') : e.manche ? e.manche.n : ''].join('|'), la = (cle) => { const e = etat(); return !!e && !e.pause && cleDe(e) === cle; };
  /** L : une liste où piocher, ou la phrase elle-même. Si quelqu'un parle, on attend un peu ; si ça dure, tant pis pour la phrase */
  function parler(cle, qui, L, fin, jusqua) {
    if (!la(cle)) return; const now = maintenant();
    if (voix.occupe('plateau') || voix.occupe('joueurs')) { if (now < jusqua) minuteries.push(setTimeout(() => parler(cle, qui, L, fin, jusqua), 90)); return; }
    const va = (t) => voix.connait(qui, t) && now + voix.estimer(qui, t) * 1000 < fin, x = typeof L === 'string' ? (va(L) ? L : null) : tirer(L, va); if (x) Promise.resolve(voix.dire(qui, x)).then((d) => plateau.parler(qui, d || 1.5));
  }
  /** tout de suite, ou dans un instant : une réaction à ce qui vient d'arriver */
  function glisser(qui, L, delai = 0, attente = 1100) { const e = etat(), q = e && e.question; if (!q || !L) return; const cle = cleDe(e); minuteries.push(setTimeout(() => parler(cle, qui, L, q.finA - 200, maintenant() + attente), delai)); }

  /** à appeler pour chaque nouvelle question, et quand la partie repart après une pause */
  function programmer(e) {
    arreter(); const q = e.question, m = e.manche, V = e.vitesse || 1, cle = cleDe(e), E = q && q.epreuve, type = E ? E.type : m && m.type, s = (x) => x * 1000 / V; if (!q || q.type === 'audio') return; if (faites.size > 300) faites.clear();
    const a = (nom, t, qui, L, { fin = q.finA, chance = 1, attente = 1100, si = null } = {}) => {
      const k = cle + nom, d = t - maintenant(); if (d < -80 || faites.has(k) || !L || Math.random() > chance) return; if (typeof L === 'string') voix.prevoir(qui, L);
      minuteries.push(setTimeout(() => { if (si && !si()) return; faites.add(k); parler(cle, qui, L, fin, maintenant() + attente / V); }, Math.max(0, d)));
    };
    const attendus = () => { const x = etat(); return x.joueurs.filter((j) => j.connecte && !(j.id in x.repondu)).length > 0; }, presse = (chance = 0.4) => { if (q.finA - q.ouvreA > s(9)) a('presse', q.finA - s(4.6), 'guz', R.presse, { chance, si: attendus }); };
    // quelqu'un a un atout qui tomberait bien maintenant, et il ne le joue pas : on le lui souffle, une question sur trois au plus
    const bonMoment = () => { const x = etat(), t = maintenant(); return x.phase === 'question' && x.joueurs.some((j) => j.connecte && !j.elimine && momentAtout(x, j, t)); };
    if (++rappel > 2 && ['chrono', 'mise', 'battle', 'roquette', 'tomates', 'vraifaux', 'image', undefined].includes(type)) a('atout', q.ouvreA + s(1.5), 'guz', R.atoutRappel, { chance: 0.6, attente: 1600, fin: q.finA - s(1.2), si: () => bonMoment() && !(rappel = 0) });
    switch (type) {
      case 'feu': if (E.vertA - q.ouvreA > s(3)) a('attend', q.ouvreA + s(0.9), 'guz', R.feuAttend, { fin: E.vertA - s(0.5) }); break;
      case 'pile': a('but', E.departA - s(1.8), 'eve', CHIFFRES[E.cible] && `${CHIFFRES[E.cible]} secondes, pile.`, { fin: E.departA + s(0.5), attente: 700 }); a('cache', E.cacheA + s(0.3), 'guz', R.pileCache, { chance: 0.6, fin: E.departA + s(E.cible - 0.6) }); break;
      case 'defile': a('objet', E.montreA - s(1.7), 'eve', `Comptez les ${E.pluriel}.`, { fin: E.montreA + s(1.2), attente: 900 }); a('combien', q.ouvreA + s(0.2), 'guz', R.defileCombien, { chance: 0.8 }); presse(); break;
      case 'vestiaire': a('rideau', E.rideauA + s(0.05), 'guz', R.vestiaireRideau, { fin: q.ouvreA + s(0.4) }); a('quoi', q.ouvreA + s(0.25), 'guz', R.vestiaireQuoi); presse(); break;
      case 'derby': a('depart', q.ouvreA + s(0.15), 'guz', R.derbyDepart); a('course', q.ouvreA + s(4.6), 'guz', R.derbyCourse); a('course2', q.ouvreA + s(9.4), 'guz', R.derbyCourse, { chance: 0.7 }); break;
      case 'soucoupe': a('arrive', q.ouvreA + s(0.1), 'guz', R.soucoupeArrive, { attente: 900 }); if (E.tirs[3]) a('encore', E.tirs[2].a + s(1), 'guz', R.soucoupeArrive, { chance: 0.6, attente: 500, fin: E.tirs[E.tirs.length - 1].a - s(1.6) }); break;
      case 'baratin': if (E.etape === 'ecrire') { a('invente', q.ouvreA + s(12), 'guz', R.baratinEcrire); a('invente2', q.ouvreA + s(30), 'guz', R.baratinEcrire); } break;
      case 'ballon': a('gonfle', q.ouvreA + s(4.2), 'guz', R.ballonGonfle); a('gonfle2', q.ouvreA + s(8.6), 'guz', R.ballonGonfle, { chance: 0.5 }); break;
      case 'echo': a('avous', q.ouvreA - s(0.05), 'guz', R.echoAVous, { attente: 600 }); break;
      case 'dessin': a('milieu', q.ouvreA + s(13), 'guz', R.dessinMilieu); a('milieu2', q.ouvreA + s(28), 'guz', R.dessinMilieu); break;
      case 'quidenous': a('vote', q.ouvreA + s(3.6), 'guz', R.quidenousVote, { si: attendus }); break;
      case 'image': a('milieu', q.ouvreA + s(6.5), 'guz', R.imageMilieu, { chance: 0.8, si: attendus }); break;
      case 'nombre': a('milieu', q.ouvreA + s(7), 'guz', R.nombreMilieu, { chance: 0.7, si: attendus }); presse(0.3); break;
      case 'chrono': case 'mise': presse(0.35); break;
      default: break;
    }
  }
  /** les joueurs choisissent leur mise : Ève regarde */
  function mise(e) { arreter(); const cle = cleDe(e), V = e.vitesse || 1; if (Math.random() < 0.6) minuteries.push(setTimeout(() => parler(cle, 'eve', R.eveMise, (e.finMiseA || maintenant() + 9000) - 300, maintenant() + 900), 2300 / V)); }
  return { programmer, mise, glisser, arreter };
}
