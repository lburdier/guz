// GUZ — la page publique du jeu répond-elle ? Tant qu'elle ne répond pas, la télé et les téléphones ne donnent pas son adresse.
let vivant = false, guette = false;
/** « lburdier.github.io/guz » quand la page répond, sinon une chaîne vide */
export const nomDuSite = (url) => (vivant && url ? url.replace(/^https?:\/\//, '').replace(/\/$/, '') : '');
/** demande une fois, puis toutes les minutes tant que la page ne répond pas ; « change » est appelée quand elle répond */
export function guetterSite(url, change) {
  if (!url || guette) return; guette = true;
  const voir = async () => { try { vivant = (await fetch(url + 'donnees.json', { method: 'HEAD', cache: 'no-store' })).ok; } catch { vivant = false; } if (!vivant) setTimeout(voir, 60000); else if (change) change(); };
  voir();
}
