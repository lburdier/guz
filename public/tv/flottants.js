// GUZ — ce qui se pose par-dessus le jeu (boutons de la souris, compte à rebours, nouvelle version, joueur absent) : chacun cherche une place libre, jamais sur un texte.
const TEXTES = ['.pancarte', '.puce', '.statut', '.suite-final', '.rep', '.energie > div', '.sous-titre', '.touches-accueil', '.pied-accueil', '.lot-titre', '.pas-a-pas'].map((c) => '#ui ' + c).join(',') + ',#bulle,#absent .pancarte,#pause-tv .pancarte,#pause-tv button,#pause-tv .titre-pause,#minuit .puce,#minuit .voeux,#souris button';
const suivis = [];
const boite = (e) => e.getBoundingClientRect();
/** « lieux » : les noms de place, dans l'ordre de préférence ; la feuille de style dit où ils sont ([data-lieu]) */
export function flotter(el, lieux, quoi = null) { suivis.push({ el, lieux, quoi }); }
export function ranger(seul = null) {
  let T = null;
  for (const { el, lieux, quoi } of suivis) {
    if ((seul && el !== seul) || el.hidden || !el.isConnected) continue; const m = quoi ? el.querySelector(quoi) : el; if (!m) continue;
    if (!T) T = [...document.querySelectorAll(TEXTES)].map((e) => ({ e, r: boite(e) })).filter((x) => x.r.width > 1 && x.r.height > 1);
    const L = T.filter((x) => !el.contains(x.e)), libre = (lieu) => { if (el.dataset.lieu !== lieu) el.dataset.lieu = lieu; const a = boite(m); return a.width && !L.some(({ r }) => r.left < a.right + 7 && r.right > a.left - 7 && r.top < a.bottom + 5 && r.bottom > a.top - 5); };
    if (el.dataset.lieu && libre(el.dataset.lieu)) continue; if (!lieux.some(libre)) el.dataset.lieu = lieux[0]; T = null;      // sa place a changé : on remesure pour le suivant
  }
}
setInterval(() => ranger(), 350);
