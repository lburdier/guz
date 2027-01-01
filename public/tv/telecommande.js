// GUZ — la télécommande. Dans l'appli de la télé il n'y a ni clavier ni souris : des flèches, OK, Retour et la touche lecture/pause.
// OK fait avancer, Retour ouvre un menu. L'appli Android appelle surTouche('ok' | 'retour' | 'haut' | 'bas' | 'gauche' | 'droite' | 'pause' | 'menu'), et 'fond' ou 'devant' quand elle passe derrière une autre appli ou en revient.
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const lireReglage = (cle, defaut) => { try { return localStorage.getItem(cle) || defaut; } catch { return defaut; } }, garderReglage = (cle, v) => { try { localStorage.setItem(cle, v); } catch { /* la télé n'a plus de place */ } };
export const IMAGES = { auto: 'automatique', fluide: 'plus fluide', fine: 'plus fine' };
/** ce que l'appli Android sait de la télé ; rien dans un navigateur */
const appareil = () => { try { return JSON.parse(window.GuzTele.infos()); } catch { return {}; } };

export function creerTelecommande({ etat, agir, touche, ouverture, son, voix, antenne, plateau, annoncer, version, taille, mesure }) {
  const M = document.createElement('div'); M.id = 'menu-tv'; M.hidden = true; M.setAttribute('role', 'dialog'); M.setAttribute('aria-label', 'Menu'); document.body.append(M);
  let i = 0, page = 'menu', pausee = false, sur = '', fil = 0; const enJeu = () => { const e = etat(); return !!e && !['accueil', 'final'].includes(e.phase); }, oui = (v) => (v ? 'oui' : 'non');
  const cycle = (L, v, sens) => L[(L.indexOf(v) + sens + L.length) % L.length];
  /** les lignes du menu : texte, valeur, ce que fait OK, et ce que font gauche et droite */
  function lignes() {
    const e = etat() || {}, R = e.reglages || {}, nb = R.nb || 5, jeu = enJeu(), L = [];
    if (jeu) L.push({ t: 'Reprendre la partie', ok: fermer }, { t: 'Faire venir quelqu\'un', d: 'Le QR code et les six chiffres', ok: () => { page = 'venir'; peindre(); } });
    else L.push({ t: 'Lancer la partie', ok: () => { fermer(); touche('Enter'); } }, { t: 'Nombre de manches', v: nb, sens: (s) => agir('reglage', { nb: Math.max(1, Math.min(15, nb + s)) }) }, { t: 'Ève explique les règles', v: oui(R.aide), sens: () => agir('reglage', { aide: !R.aide }) });
    L.push({ t: 'Voix', v: oui(!voix.estCoupee()), sens: () => voix.couper(!voix.estCoupee()) }, { t: 'Son', v: oui(!son.estMuet()), sens: () => son.couper(!son.estMuet()) }, { t: 'Taille des textes', v: { petite: 'petite', normale: 'normale', grande: 'grande' }[taille.lire()], sens: (s) => taille.poser(cycle(['petite', 'normale', 'grande'], taille.lire(), s)) });
    const im = lireReglage('guz-image-tele', 'auto'); L.push({ t: 'Image', v: IMAGES[im], sens: (s) => { const n = cycle(Object.keys(IMAGES), im, s); garderReglage('guz-image-tele', n); plateau.finesseTele(n); } });
    if (jeu) L.push({ t: 'Arrêter la partie', d: 'Les points de cette partie sont perdus', grave: true, ok: () => { pausee = false; fermer(); agir('arreter'); } });
    L.push({ t: 'À propos de cette télé', ok: () => { page = 'propos'; peindre(); } }, { t: 'Quitter GUZ', grave: true, ok: () => { if (window.GuzTele) window.GuzTele.quitter(); else annoncer('Ferme cette page pour quitter GUZ.'); } }); return L;
  }
  function vuePropos() {
    const a = appareil(), m = mesure(), L = [['Jeu', 'GUZ ' + version + (a.appli ? ', appli ' + a.appli : '')], ['Télé', a.modele || 'inconnue'], ['Android', a.android || '-'], ['Affichage web', a.vue || (navigator.userAgent.match(/Chrome\/([\d.]+)/) || [])[1] || '-'], ['Puce graphique', m.puce || '-'], ['Image', m.taille], ['Fluidité', m.ips], ['Mémoire', a.memoire || (navigator.deviceMemory ? navigator.deviceMemory + ' Go' : '-')], ['Place libre', a.place || '-']];
    return `<h1>À propos de cette télé</h1><dl>${L.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl><p class="aide-menu">Si l'image saccade, prends cet écran en photo : tout ce qu'il faut pour l'améliorer est là.</p><p class="pied-menu"><kbd>Retour</kbd>menu</p>`;
  }
  function peindre() {
    if (M.hidden) return; let h;
    if (page === 'propos') h = vuePropos(); else if (page === 'venir') h = `<h1>Faire venir quelqu'un</h1>${antenne.invitation()}<p class="pied-menu"><kbd>Retour</kbd>menu</p>`;
    else { const L = lignes(); i = Math.max(0, Math.min(L.length - 1, i)); h = `<h1>${enJeu() ? 'Pause' : 'Menu'}</h1><ul>${L.map((l, k) => `<li class="${k === i ? 'ici' : ''}${l.grave ? ' grave' : ''}"><span>${esc(l.t)}${l.grave && sur === l.t ? '<small>Appuie encore sur OK pour confirmer</small>' : l.d && k === i ? `<small>${esc(l.d)}</small>` : ''}</span>${l.v != null ? `<b>${k === i ? '<i>‹</i>' : ''}${esc(l.v)}${k === i ? '<i>›</i>' : ''}</b>` : ''}</li>`).join('')}</ul><p class="pied-menu"><kbd>▲</kbd><kbd>▼</kbd>choisir<kbd>OK</kbd>valider<kbd>Retour</kbd>fermer</p>`; }
    if (h !== M.dataset.h) { M.dataset.h = h; M.innerHTML = `<div>${h}</div>`; }
  }
  function ouvrir() { if (!M.hidden) return; i = 0; page = 'menu'; sur = ''; M.hidden = false; document.body.classList.add('menu-ouvert'); const e = etat(); if (enJeu() && e && !e.pause) { pausee = true; agir('pause'); } peindre(); fil = setInterval(peindre, 700); son.fx.pop(); }
  function fermer() { if (M.hidden) return; clearInterval(fil); M.hidden = true; M.replaceChildren(); M.dataset.h = ''; document.body.classList.remove('menu-ouvert'); const e = etat(); if (pausee && e && e.pause) agir('reprendre'); pausee = false; }
  function dansMenu(t) {
    if (t === 'retour' || t === 'menu') { if (page !== 'menu') { page = 'menu'; peindre(); } else fermer(); return true; } if (page !== 'menu') return true;
    const L = lignes(), l = L[i]; if (t === 'haut' || t === 'bas') { i = (i + (t === 'bas' ? 1 : -1) + L.length) % L.length; sur = ''; son.fx.tic(); } else if (t === 'gauche' || t === 'droite') { if (l.sens) { l.sens(t === 'droite' ? 1 : -1); son.fx.tac(); } }
    else if (t === 'ok') { if (l.sens) { l.sens(1); son.fx.tac(); } else if (l.grave && sur !== l.t) { sur = l.t; son.fx.tac(); } else { sur = ''; l.ok(); } } else if (t === 'pause') fermer(); peindre(); setTimeout(peindre, 120); return true;
  }
  let auFond = false;
  function fond(oui) {
    if (oui === auFond) return; auFond = oui; const e = etat(); if (oui) { if (M.hidden && ouverture.enPlace() && enJeu() && !e.pause) { pausee = true; agir('pause'); } son.veiller(true); voix.taire('plateau'); voix.taire('joueurs'); plateau.pause = true; return; }
    plateau.pause = false; son.veiller(false); son.debloquer(); son.relancerAmbiance(); if (pausee && M.hidden) ouvrir();
  }
  window.surTouche = (t) => {
    if (t === 'fond' || t === 'devant') { fond(t === 'fond'); return true; }
    if (!ouverture.enPlace()) { if (t === 'retour') { if (window.GuzTele) window.GuzTele.quitter(); return true; } ouverture.appuyer(); return true; }
    if (!M.hidden) return dansMenu(t); const e = etat(); if (!e) return true;
    if (t === 'retour' || t === 'menu') ouvrir(); else if (t === 'ok') touche('Enter'); else if (t === 'pause') { if (enJeu()) touche('p'); else ouvrir(); } else if (e.phase === 'accueil' && (t === 'haut' || t === 'bas')) touche(t === 'haut' ? '+' : '-'); else if (e.phase === 'accueil' && t === 'droite') touche('n'); else if (enJeu() && t === 'haut') antenne.code();
    return true;
  };
  // sur un ordinateur, pour essayer : les flèches du clavier font la télécommande
  addEventListener('keydown', (ev) => { const t = { ArrowUp: 'haut', ArrowDown: 'bas', ArrowLeft: 'gauche', ArrowRight: 'droite', Escape: 'retour', Enter: M.hidden ? null : 'ok' }[ev.key]; if (!t || !ev.isTrusted) return; ev.preventDefault(); ev.stopImmediatePropagation(); window.surTouche(t); }, true);
  return { ouvrir, fermer, get ouvert() { return !M.hidden; } };
}
