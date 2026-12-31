// GUZ — images : thèmes, manches, pochettes de disques.
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const MANCHES = { soucoupe: '/visuels/soucoupe.jpg', chrono: '/visuels/chrono.jpg', roquette: '/visuels/roquette.jpg', tomates: '/visuels/tomates.jpg', battle: '/visuels/battle.jpg', vraifaux: '/visuels/vraifaux.jpg', image: '/visuels/image.jpg', nombre: '/visuels/nombre.jpg', mise: '/visuels/mise.jpg', ballon: '/visuels/ballon.jpg', echo: '/visuels/echo.jpg', dessin: '/visuels/dessin.jpg', quidenous: '/visuels/quidenous.jpg', feu: '/visuels/feu.jpg', pile: '/visuels/pile.jpg', defile: '/visuels/defile.jpg', vestiaire: '/visuels/vestiaire.jpg', derby: '/visuels/derby.jpg', baratin: '/visuels/baratin.jpg' };
// un nombre et son unité, à la française ; les années restent sans espace
export const nombreFr = (v, n) => (!n.unite && n.min >= 900 && n.max <= 2100 ? String(v) : Number(v).toLocaleString('fr-FR', { maximumFractionDigits: 2 })) + (n.unite ? ' ' + n.unite : '');
export const img = (url, classe = '') => `<img class="${classe}" src="${esc(url)}" alt="" draggable="false">`;
// une image qui manque ne laisse jamais de case vide : on met celle du genre, sinon on l'enlève
export function secourirImages() {
  addEventListener('error', (ev) => {
    const i = ev.target; if (!i || i.tagName !== 'IMG') return; if (i.dataset.secours || i.classList.contains('vraie')) { i.style.visibility = 'hidden'; return; }
    i.dataset.secours = '1'; const u = i.getAttribute('src') || ''; i.src = u.includes('/visuels/m/') ? '/visuels/musique.jpg' : u.includes('/visuels/r/') ? '/appli/icone-192.png' : u.includes('/persos/') || u.includes('/creation/') ? '/visuels/persos/guz_tete.webp' : '/visuels/question.jpg';
  }, true);
}
/** pochette d'un morceau : la vraie si le fichier en contient une, sinon une pochette composée avec l'image du thème */
export function pochette(q, choix) {
  const mage = choix.i || (q.morceau && q.morceau.image);
  if (mage) return `<div class="pochette sur-mesure">${img(mage, 'fond')}<div class="titres"><b>${esc(q.morceau ? q.morceau.titre : choix.t)}</b><span>${esc(q.morceau ? q.morceau.artiste : choix.s || '')}</span></div></div>`;
  let h = 0; for (const c of choix.t) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const long = choix.t.length > 22 ? ' longue' : '';
  return `<div class="pochette${long}" style="--v:${h % 5 * 72}deg">${q.theme ? img(q.theme.image, 'fond') : ''}<div class="titres"><b>${esc(choix.t)}</b><span>${esc(choix.s || '')}</span></div><img class="vraie" src="${esc(q.audio.replace(/^\/extrait\//, '/pochette/').replace(/\?.*/, ''))}" alt="" onload="this.classList.add('la')" onerror="this.remove()"></div>`;
}
/** pendant l'extrait : pochette mystère et disque qui tourne */
export const platine = (q) => `<div class="platine"><div class="disque"><i>${q.theme ? img(q.theme.image) : ''}</i></div><div class="pochette mystere">${q.theme ? img(q.theme.image, 'fond') : ''}<strong>?</strong></div></div>`;
export function precharger(urls) { for (const u of new Set(urls)) { const i = new Image(); i.src = u; } }
