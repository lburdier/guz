// GUZ — le bon moment pour jouer son atout. Une seule règle, partagée par le téléphone, qui prévient son joueur, et par la télé, qui le montre à tout le monde.
// Rend null quand il vaut mieux attendre, sinon { mot : ce qu'on lui dit, cible : sur qui, presse : il va le perdre s'il attend }
const SANS_EFFET = { moitie: ['vraifaux', 'nombre', 'ballon', 'echo', 'quidenous', 'feu', 'pile', 'defile', 'derby', 'baratin', 'soucoupe'], bazar: ['vraifaux', 'nombre', 'ballon', 'quidenous', 'feu', 'pile', 'defile', 'derby', 'baratin', 'soucoupe'], copie: ['roquette', 'tomates', 'ballon', 'echo', 'feu', 'pile', 'derby', 'baratin', 'soucoupe'], gel: ['baratin', 'soucoupe'] };
const ATTAQUES = ['roquette', 'tomates'];
/** en deux mots, quand il sert : pour la fiche de l'atout */
export const QUAND = {
  gel: 'Pendant une question, sur celui qui est devant toi et qui n\'a pas encore répondu.', double: 'Juste avant de répondre à une question dont tu es sûr.', vol: 'Quand quelqu\'un a beaucoup de points.', moitie: 'Quand tu hésites entre quatre réponses.', bouclier: 'Avant la Roquette ou les Tomates, ou quand tu es premier.',
  bazar: 'Pendant une question, sur celui qui est devant toi.', chance: 'Avant une question qui coûte cher si tu te trompes.', banco: 'Juste avant de répondre à une question dont tu es sûr.', miroir: 'Avant la Roquette ou les Tomates, ou quand tu es premier.', copie: 'Pendant une question, quand les autres ont répondu et pas toi.',
};
export function momentAtout(e, j, now) {
  if (!j || !j.atout || e.pause || j.elimine || (e.essai && !e.essaiAtout)) return null; const a = j.atoutId, m = e.manche, q = e.question, T = m && m.type, L = e.joueurs.filter((x) => x.id !== j.id && x.connecte && !x.elimine); if (!L.length || !T) return null;
  const bataille = T === 'battle', force = (x) => (bataille ? x.energie || 0 : x.score), devant = L.slice().sort((x, y) => force(y) - force(x)), i = e.mancheIndex, R = e.recharges || [], N = e.manches.length, fin = e.manches[N - 1] && e.manches[N - 1].type === 'battle' ? N - 2 : N - 1, presse = R.includes(i + 1) || i === fin;
  if (bataille && ['double', 'vol', 'banco'].includes(a)) return null; const inutile = (SANS_EFFET[a] || []).includes(T), dit = (mot, cible) => ({ mot, cible: cible ? cible.id : null, presse });
  const enJeu = e.phase === 'question' && q && now >= q.ouvreA && now < q.finA - 1500 && !(e.repondu && e.repondu[j.id]) && !j.verrou && !(j.gel > now) && !(T === 'roquette' && e.porteurId !== j.id) && !(q.epreuve && q.epreuve.artiste === j.id), age = enJeu ? now - q.ouvreA : 0, libre = (x) => !(e.repondu && e.repondu[x.id]) && !(x.gel > now);
  switch (a) {
    case 'gel': case 'bazar': { if (inutile || e.phase !== 'question' || !q || now < q.ouvreA || now > q.finA - 2500 || T === 'roquette') return null; const c = devant.find((x) => libre(x) && force(x) >= force(j)) || (presse ? devant.find(libre) : null); return c ? dit(a === 'gel' ? `Gèle ${c.nom} avant sa réponse` : `Mélange les boutons de ${c.nom}`, c) : null; }
    case 'moitie': return enJeu && !inutile && q.choix.length > 2 && age > 2600 ? dit('Tu hésites ? Efface deux réponses') : null;
    case 'copie': return enJeu && !inutile && age > 1500 && Object.keys(e.repondu || {}).length > 0 ? dit('Regarde ce qu\'ils ont répondu') : null;
    case 'vol': { if (!['resultat', 'scores', 'choixTheme', 'annonceManche'].includes(e.phase)) return null; const c = devant[0]; return c.score >= 150 && (c.score > j.score || presse) ? dit(`Pique 150 points à ${c.nom}`, c) : null; }
    case 'double': return !j.double && ((enJeu && T !== 'battle') || (e.phase === 'annonceManche' && !ATTAQUES.includes(T))) ? dit(enJeu ? 'Double les points de cette question' : 'Double tes prochains points') : null;
    case 'banco': return !j.banco && enJeu && q.choix.length > 1 && T !== 'quidenous' && T !== 'baratin' ? dit('Sûr de toi ? 300 points de plus') : null;
    case 'chance': return !j.chance && enJeu && (['vraifaux', 'mise', 'battle', 'echo', 'tomates', 'feu'].includes(T) || presse) ? dit('Cette fois, une erreur ne compte pas') : null;
    case 'bouclier': case 'miroir': { if (j[a]) return null; const moi = T === 'roquette' && e.porteurId === j.id && e.phase === 'question', avant = e.phase === 'annonceManche' && (ATTAQUES.includes(T) || bataille), tete = ['scores', 'resultat'].includes(e.phase) && j.score > devant[0].score && j.score > 400; return moi && a === 'bouclier' ? dit('La roquette est sur toi, protège-toi') : avant ? dit(a === 'miroir' ? 'Ça va attaquer, sors ton miroir' : 'Ça va attaquer, protège-toi') : tete ? dit(a === 'miroir' ? 'Tu es en tête, sors ton miroir' : 'Tu es en tête, protège-toi') : null; }
    default: return null;
  }
}
