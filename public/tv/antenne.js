// GUZ — ce qui se passe autour de l'émission : la pause, quelqu'un qui a perdu la connexion et peut revenir, le code pour rejoindre sans appareil photo, et les boutons de la souris.
import { codeDe } from '/commun/code.js';
import { guetterSite, nomDuSite } from '/commun/site.js';
import { nu } from '/commun/icones.js';
import { flotter, ranger } from '/tv/flottants.js';

const TELE = /[?&]tele=1/.test(location.search);
export function creerAntenne({ esc, D, persoDe, qrSvg, adresse, info, annoncer, agir, heure, son }) {
  const cree = (id, props = {}) => { const d = document.createElement('div'); d.id = id; d.hidden = true; Object.assign(d, props); document.body.insertBefore(d, document.querySelector('#flash')); return d; };
  const P = cree('pause-tv'), A = cree('absent'), S = cree('souris'), L = cree('liaison-tv'); P.setAttribute('role', 'dialog'); P.setAttribute('aria-label', 'Pause'); flotter(S, ['droite', 'bas', 'haut', 'gauche']); flotter(A, ['haut', 'sous', 'plus-bas', 'milieu']);
  let etat = null, demande = 0, vuP = '', vuA = '', finSouris = 0, compteVu = 0, perdueA = 0; const partis = new Map();
  const site = () => nomDuSite(info.site), code = () => codeDe(adresse() || ''); guetterSite(info.site, () => { if (etat) { vuP = ''; vuA = ''; maj(etat); } });
  const ecrire = (z, h, vu) => { if (h !== vu) z.innerHTML = h; return h; };
  /** sans appareil photo : une adresse facile, et six chiffres */
  const sansPhoto = () => { const c = code(); return c ? `<p class="sans-photo">Pas d'appareil photo ? Ouvre<b>${esc(site()) || "l'appli GUZ"}</b>et tape le code<strong>${c}</strong></p>` : ''; };
  const qr = () => { const u = adresse(); return u ? `<div class="qr">${qrSvg(u)}</div>` : ''; };
  const noms = (l) => { const t = l.map((j) => `<b>${esc(j.nom)}</b>`); return t.length < 2 ? t.join('') : t.slice(0, -1).join(', ') + ' et ' + t[t.length - 1]; };
  const enJeu = () => !!etat && !['accueil', 'final'].includes(etat.phase);

  function vuePause(e) {
    const p = e.pause, V = e.vitesse || 1; if (p.finA) { const k = Math.max(1, Math.ceil((p.finA - heure()) / 1000 * V)); if (k !== compteVu && k <= 3) { compteVu = k; if (son.compte) son.compte(k); } return `<div class="compte-pause"><b data-k="${k}">${Math.min(3, k)}</b></div>`; }
    compteVu = 0; const par = p.par && e.joueurs.find((j) => j.id === p.par), abs = e.joueurs.filter((j) => !j.connecte);
    return `<div class="titre-pause"><div class="deux-barres" aria-hidden="true"><i></i><i></i></div><h1>Pause</h1><p>${p.vide ? 'Plus aucun téléphone connecté. La partie attend.' : par ? `${esc(par.nom)} a arrêté le chrono.` : 'Le chrono est arrêté.'}</p></div>
      <div class="pancarte rejoindre-pause"><h2>${abs.length ? 'Pour revenir dans la partie' : 'Pour rejoindre la partie'}</h2>${qr()}${sansPhoto()}</div>
      <div class="pancarte presents"><h2>${abs.length ? 'On attend ' + noms(abs) : 'Tout le monde est là'}</h2><ul>${e.joueurs.map((j) => { const f = persoDe(j.id); return `<li class="${j.connecte ? 'la' : 'parti'}" style="--c:${D.couleurs[j.couleur]}"><img src="${f ? f.tete : ''}" alt=""><span><b>${esc(j.nom)}</b><small>${j.connecte ? 'Prêt' : 'Son score est gardé'}</small></span><em>${j.connecte ? nu('bon') : '…'}</em></li>`; }).join('')}</ul></div>
      <p class="reprendre-pause"><button type="button" data-t="reprendre"><kbd>${TELE ? 'OK' : 'P'}</kbd>Reprendre la partie</button></p>`;
  }
  function vueAbsent(e) {
    const t = performance.now(), abs = e.joueurs.filter((j) => !j.connecte && t - (partis.get(j.id) || t) > 1200), force = t < demande; if (e.pause || !enJeu() || (!abs.length && !force)) return '';
    if (abs.length && !force && abs.every((j) => t - partis.get(j.id) > 45000)) return `<div class="pancarte petit"><span>${noms(abs)} ${abs.length > 1 ? 'sont absents' : 'est absent'}. ${TELE ? '▲' : 'Touche Q'} : le code pour revenir</span></div>`;
    return `<div class="pancarte"><div class="qr">${qrSvg(adresse() || location.origin)}</div><div><p>${abs.length ? `${noms(abs)} ${abs.length > 1 ? 'ont' : 'a'} perdu la connexion.` : 'Scanne pour rejoindre la partie.'}</p>${code() ? `<p class="code">${esc(site()) || 'Appli GUZ'}<strong>${code()}</strong></p>` : ''}<p class="aide-p"><kbd>${TELE ? '⏯' : 'P'}</kbd>pause, pour l'attendre</p></div></div>`;
  }
  function maj(e) {
    etat = e; const t = performance.now(); for (const j of e.joueurs) if (j.connecte) partis.delete(j.id); else if (!partis.has(j.id)) partis.set(j.id, t);
    document.body.classList.toggle('en-pause', !!e.pause); if (!!e.pause === P.hidden) { P.hidden = !e.pause; if (!e.pause) { vuP = ''; P.replaceChildren(); } } if (e.pause) { P.classList.toggle('reprise', !!e.pause.finA); vuP = ecrire(P, vuePause(e), vuP); }
    const h = vueAbsent(e); if (h !== vuA) { vuA = ecrire(A, h, vuA); A.hidden = !h; if (h) ranger(A); }
  }
  // la souris bouge : les boutons apparaissent, puis se cachent avec le curseur
  function boutons() { const jeu = enJeu(); return (jeu ? `<button type="button" data-t="${etat.pause ? 'reprendre' : 'pause'}">${etat.pause ? 'Reprendre' : 'Pause'}<kbd>P</kbd></button><button type="button" data-t="code">Code<kbd>Q</kbd></button>` : '') + `<button type="button" data-t="plein">${document.fullscreenElement ? 'Quitter le plein écran' : 'Plein écran'}<kbd>F</kbd></button>`; }
  addEventListener('mousemove', (ev) => { if (!ev.movementX && !ev.movementY) return; clearTimeout(finSouris); document.body.classList.add('souris'); if (document.querySelector('#ouverture:not(.fini)')) return; api.boutons(true); finSouris = setTimeout(() => { S.hidden = true; document.body.classList.remove('souris'); }, 2600); }, { passive: true });
  const api = {
    maj, sansPhoto, invitation: () => qr() + sansPhoto(),
    boutons(oui) { if (oui && S.hidden) { S.innerHTML = boutons(); S.hidden = false; ranger(S); } else if (!oui) S.hidden = true; },
    /** met en pause, ou reprend ; rend vrai si la touche a servi */
    pause() { if (!enJeu()) return false; agir(etat.pause ? 'reprendre' : 'pause'); return true; },
    code() { if (!enJeu() || etat.pause) return; demande = performance.now() < demande ? 0 : performance.now() + 25000; maj(etat); },
    async lien() { const c = code(), u = c && site() ? info.site + '#' + c.replace(/\D/g, '') : adresse(); try { await navigator.clipboard.writeText(u); annoncer('Lien copié. Colle-le dans un message.', 3000); } catch { annoncer(c ? 'Le code de la partie : ' + c : u, 6000); } },
    /** le PC du jeu ne répond plus */
    coupure(oui) { clearTimeout(perdueA); if (!oui) { L.hidden = true; return; } perdueA = setTimeout(() => { L.innerHTML = TELE ? '<div class="pancarte"><b>Le jeu reprend son souffle</b><span>Si rien ne bouge dans dix secondes, quitte GUZ avec la touche Retour, puis rouvre-le.</span></div>' : '<div class="pancarte"><b>Le jeu ne répond plus</b><span>Regarde la fenêtre noire de GUZ sur ce PC. Si elle est fermée, relance Lancer-GUZ.bat : cette page repartira toute seule.</span></div>'; L.hidden = false; }, 5000); },
  };
  for (const z of [P, S]) z.addEventListener('click', (ev) => { const b = ev.target.closest('[data-t]'); if (!b) return; b.blur(); const t = b.dataset.t; if (t === 'pause' || t === 'reprendre') { api.pause(); S.hidden = true; } else if (t === 'code') { api.code(); S.hidden = true; } else if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); });
  setInterval(() => { if (etat && (etat.pause || partis.size || demande)) { if (demande && performance.now() > demande) demande = 0; maj(etat); } }, 200);
  return api;
}
