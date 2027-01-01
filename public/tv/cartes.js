// GUZ — les cartes des joueurs : portrait, score en direct, étoiles (bonnes réponses d'affilée) et viseur quand on est pris pour cible.
import { nu } from '/commun/icones.js';
import { momentAtout } from '/commun/moment.js';
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ETOILE = '<svg viewBox="0 0 24 24"><path d="M12 1.6l3.1 6.6 7.2.9-5.3 5 1.4 7.2L12 17.7l-6.4 3.6L7 14.1l-5.3-5 7.2-.9z"/></svg>';
export const VISEUR = '<svg class="viseur" viewBox="0 0 100 100"><circle cx="50" cy="50" r="31"/><circle class="fin" cx="50" cy="50" r="21"/><path d="M50 4v24M50 72v24M4 50h24M72 50h24"/><circle class="point" cx="50" cy="50" r="3.4"/></svg>';
const PHASES = { accueil: 'bas', annonceManche: 'bas', atouts: 'bas', cible: 'bas', mise: 'bas', transfert: 'bas', boom: 'bas', scores: 'grand' };
export function creerCartes({ D, persoDe, son }) {
  const hote = document.createElement('div'); hote.id = 'cartes'; hote.setAttribute('aria-hidden', 'true'); document.body.insertBefore(hote, document.querySelector('#pops'));
  const C = new Map(); let etat = null, ronde = null, iVise = -1, verrou = null;
  function creer(j) {
    const d = document.createElement('div'); d.className = 'carte-joueur entre'; d.innerHTML = `<b class="score">0</b><div class="portrait"><img alt=""><span class="badge"></span>${VISEUR}</div><div class="etoiles">${ETOILE.repeat(5)}</div><span class="nom"></span><i class="rang"></i><span class="mot"></span><span class="main-atout"></span>`;
    hote.appendChild(d); setTimeout(() => d.classList.remove('entre'), 700); return { d, score: d.querySelector('.score'), img: d.querySelector('img'), nom: d.querySelector('.nom'), rang: d.querySelector('.rang'), badge: d.querySelector('.badge'), mot: d.querySelector('.mot'), main: d.querySelector('.main-atout'), et: [...d.querySelectorAll('.etoiles svg')], affiche: null, but: 0 };
  }
  const secouer = (c, k, ms = 700) => { c.d.classList.remove(k); void c.d.offsetWidth; c.d.classList.add(k); setTimeout(() => c.d.classList.remove(k), ms); };
  function compter() { let encore = false; for (const c of C.values()) { if (c.affiche === c.but) continue; const e = c.but - c.affiche; c.affiche = Math.abs(e) < 6 ? c.but : c.affiche + Math.round(e * 0.22); c.score.textContent = c.texte || c.affiche; encore = encore || c.affiche !== c.but; } if (encore) setTimeout(compter, 40); }
  // en salle d'attente : qui est prêt ; ailleurs : l'atout qu'il a encore en main, et s'il ferait bien de le jouer maintenant
  function dits(c, j, e) {
    const I = e.instant, f = I && I.faits[j.id], [t, k] = e.phase === 'accueil' ? (!j.connecte || e.depart ? ['', ''] : j.id === e.meneurId ? ['Meneur', ''] : j.pret ? ['Prêt', 'pret'] : j.tenue ? ['S\'habille', 'tenue'] : ['Pas encore prêt', '']) : e.phase === 'atouts' ? (!I.pour.includes(j.id) ? ['Déjà joué', ''] : f ? [f === 'joue' ? 'Joué !' : 'Gardé', f === 'joue' ? 'pret' : ''] : ['Réfléchit', 'tenue']) : ['', ''];
    if (c.mot.textContent !== t) c.mot.textContent = t; c.mot.className = 'mot ' + k; const voir = !['accueil', 'boom'].includes(e.phase) && j.atoutId && (j.atout || e.phase === 'atouts'), id = voir ? j.atoutId : ''; if (c.atoutVu !== id) { c.atoutVu = id; c.main.innerHTML = id ? nu(id) : ''; }
    c.main.className = 'main-atout' + (!j.atout ? ' use' : voir && (e.phase === 'atouts' ? !f : momentAtout(e, j, e.maintenant)) ? ' moment' : '');
  }
  function maj(e) {
    etat = e; const mode = e && PHASES[e.phase]; hote.className = mode || ''; hote.hidden = !mode; const L = e ? e.joueurs : [], tri = L.slice().sort((a, b) => b.score - a.score), vus = new Set(); hote.style.setProperty('--n', Math.max(1, L.length));
    for (const j of L) {
      vus.add(j.id); let c = C.get(j.id); if (!c) { c = creer(j); C.set(j.id, c); } const p = persoDe(j.id); if (!p) continue; const v = j.energie != null ? j.energie : j.score;
      if (c.src !== p.tete) { c.src = p.tete; c.img.src = p.tete; } if (c.nom.textContent !== j.nom) c.nom.textContent = j.nom; c.d.style.setProperty('--c', D.couleurs[j.couleur]); c.texte = j.elimine ? 'K.-O.' : '';
      if (c.affiche == null) { c.affiche = c.but = v; c.score.textContent = c.texte || v; } else if (v !== c.but) { secouer(c, v > c.but ? 'monte' : 'baisse'); c.but = v; compter(); } if (c.texte) c.score.textContent = c.texte;
      dits(c, j, e); c.et.forEach((x, i) => { const oui = i < (j.etoiles || 0); if (oui !== x.classList.contains('oui')) x.classList.toggle('oui', oui); });
      const r = tri.indexOf(j), o = mode === 'grand' ? r : L.indexOf(j); c.d.style.order = o; c.rang.textContent = r + 1; for (const [k, q] of [['ko', j.elimine], ['parie', e.phase === 'mise' && e.mises && e.mises[j.id]], ['gele', j.gel > 0], ['absent', !j.connecte], ['premier', r === 0 && j.score > 0], ['porteur', e.porteurId === j.id && e.manche && e.manche.type === 'roquette'], ['tireur', e.phase === 'cible' && e.cible && e.cible.id === j.id], ['protege', j.bouclier]]) c.d.classList.toggle(k, !!q);
    }
    for (const [id, c] of C) if (!vus.has(id)) { c.d.remove(); C.delete(id); }
    // le viseur hésite d'un joueur à l'autre, puis se verrouille
    if (e && e.phase === 'cible' && e.cible) { if (!ronde) { verrou = null; ronde = setInterval(viser, 340); viser(); } } else { clearInterval(ronde); ronde = null; }
    const cibleVue = e && e.phase === 'transfert' && e.transfert ? e.transfert.a : verrou; for (const [id, c] of C) { c.d.classList.toggle('verrou', id === cibleVue); if (!ronde) c.d.classList.remove('vise'); }
  }
  function viser() { if (!etat || !etat.cible) return; const L = etat.joueurs.filter((j) => j.id !== etat.cible.id && j.connecte); if (!L.length) return; iVise = (iVise + 1) % L.length; for (const [id, c] of C) c.d.classList.toggle('vise', id === L[iVise].id); if (son) son.fx.tic(); }
  function fx(f) {
    const c = C.get(f.id), a = C.get(f.a);
    if (f.type === 'tomate' && a) { verrou = f.a; a.d.classList.add('verrou'); setTimeout(() => { verrou = null; a.d.classList.remove('verrou'); secouer(a, 'touche', 900); }, 1300); }
    if (f.type === 'boom' && c) secouer(c, 'touche', 900); if (f.type === 'buzz' && c) secouer(c, 'monte'); if (f.type === 'danse' && c) secouer(c, 'danse', 1500);
  }
  return { maj, fx };
}
