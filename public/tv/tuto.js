// GUZ — le tutoriel d'une manche : un vrai téléphone qu'un doigt fait jouer, la télé à côté, et trois phrases qui s'allument au bon moment.
// Le téléphone est la vraie page des joueurs (/m/?demo), nourrie par une fausse partie (commun/essai.js) : ce qu'on montre est exactement ce qu'ils auront dans la main.
import { creerEssai, TUTOS } from '/commun/essai.js';
export function creerTuto({ etat, maintenant, plateau, NOMS, ICONES, nu, esc, son, qualite }) {
  const Z = document.createElement('section'); Z.id = 'tuto'; Z.hidden = true; Z.setAttribute('aria-hidden', 'true');
  Z.innerHTML = `<div class="tuto-tel"><div class="coque"><div class="vitre-tel"></div></div><p>Ton téléphone</p></div>
    <div class="tuto-droite"><header><i></i><p><small></small><b></b></p></header><div class="tuto-tv"><div class="dalle"><canvas width="1280" height="516"></canvas><p class="tuto-q" hidden></p></div><p>La télé</p></div><ol><li></li><li></li><li></li></ol></div>`;
  document.body.appendChild(Z); const $ = (s) => Z.querySelector(s), toile = $('canvas'), x = toile.getContext('2d'), L = [...Z.querySelectorAll('ol li')];
  let cadre = null, prete = null, fil = 0, tour = -1, faits = new Set(), vu = -1, dernier = 0, memoire = {}, porteur = '';
  // l'horloge de l'exemple : la même que la vraie, mais elle ralentit le temps qu'Ève finisse sa phrase, et s'arrête avec la pause
  let heure = 0, vraie = 0, rythme = 1;
  const horloge = () => { const r = maintenant(); if (!vraie || Math.abs(r - vraie) > 4000) { heure = Math.max(heure, r); vraie = r; } const e = etat(); heure += (r - vraie) * (e && e.pause ? 0 : rythme); vraie = r; return heure; };
  const essai = creerEssai({ reel: etat, maintenant: horloge, moi: () => porteur, surTrait: (t) => { if (plateau.feuille) plateau.feuille.ajouter({ ...t, p: t.p.slice() }); } });
  const tel = () => (cadre && cadre.contentWindow && cadre.contentWindow.guzDemo) || null;
  const poser = () => { const t = tel(), e = essai.etat; if (t && e) t.poser(e, essai.moi); vu = essai.numero; };
  window.guzTuto = { maintenant: () => (essai.actif ? horloge() : maintenant()), agir(a, m) { const r = essai.agir(a, m); poser(); return r; } };
  /** la page du téléphone se charge d'avance, en salle d'attente : au moment des règles elle est déjà là */
  function preparer() {
    if (prete) return prete; cadre = document.createElement('iframe'); cadre.src = '/m/?demo=1'; cadre.tabIndex = -1; cadre.title = 'Un téléphone de joueur'; $('.vitre-tel').appendChild(cadre);
    prete = new Promise((ok) => { const t0 = performance.now(), f = setInterval(() => { if (tel()) { clearInterval(f); ok(true); } else if (performance.now() - t0 > 15000) { clearInterval(f); ok(false); } }, 80); }); return prete;
  }
  function mettreALEchelle() { const v = $('.vitre-tel'); if (v.clientHeight) v.style.setProperty('--ech', v.clientHeight / 844); }
  /** la phrase sous l'image de la télé : la question qu'on y lit en vrai */
  function legende(e) {
    const q = e.question, r = e.resultat; if (essai.type === 'atout' && essai.gele) return `${essai.gele} est gelé pendant huit secondes !`;
    if (e.phase === 'mise') return 'Combien tu mises ?'; if (e.phase === 'cible') return essai.type === 'roquette' ? 'À qui l\'envoyer ?' : 'Qui la reçoit ?'; if (e.phase === 'transfert' || e.phase === 'boom') return ''; if (!q || (q.epreuve && ['ballon', 'echo', 'feu', 'pile', 'derby', 'soucoupe', 'defile', 'baratin', 'quidenous'].includes(q.epreuve.type))) return ''; if (r && !r.nombre && r.bonne >= 0 && q.choix[r.bonne]) return `C'était : ${q.choix[r.bonne].t}`; return e.phase === 'resultat' ? '' : q.texte;
  }
  function image(t) {
    fil = requestAnimationFrame(image); if (!essai.actif) return; const T = TUTOS[essai.type]; essai.avancer(true);
    if (essai.tour !== tour) { tour = essai.tour; faits = new Set(); memoire = {}; const d = tel(); if (d) d.repos(); if (plateau.feuille) plateau.feuille.effacer(); }
    if (essai.numero !== vu) poser(); const a = essai.age, d = tel();
    T.script.forEach((s, i) => { if (faits.has(i) || a < s[0] || !d) return; faits.add(i); d.geste(s[1], s[2], s[3]); if (s[1] === 'tape') setTimeout(() => { if (essai.actif && son.fx.tac) son.fx.tac(); }, 470); });
    const n = essai.etape; L.forEach((l, i) => { const c = i === n ? 'la' : i < n ? 'fait' : ''; if (l.className !== c) l.className = c; });
    if (t - dernier < (qualite === 'basse' ? 110 : 45)) return; dernier = t; const e = essai.etat, q = e.question;
    x.setTransform(1, 0, 0, 1, 0, 0); plateau.apercu(x, e, horloge(), memoire, toile.width, toile.height);
    const flou = essai.type === 'image' && e.phase === 'question' && q ? 30 * Math.max(0, 1 - Math.max(0, horloge() - q.ouvreA) / (q.duree * 0.9)) ** 1.5 : 0, f = flou > 0.4 ? `blur(${flou.toFixed(1)}px)` : 'none'; if (toile.style.filter !== f) toile.style.filter = f;
    const l = legende(e), P = $('.tuto-q'); if (P.textContent !== l) P.textContent = l; if (P.hidden !== !l) P.hidden = !l;
  }
  return {
    preparer, TUTOS, get actif() { return essai.actif; }, duree: (type) => (TUTOS[type] ? TUTOS[type].periode * 1000 : 0),
    /** montre `type` en boucle. Rend faux si le téléphone n'a pas pu se charger : on garde alors l'ancienne démonstration, sur le mur */
    async jouer(type, { titre, sur = 'Comment on joue' } = {}) {
      if (!TUTOS[type]) return false; if (!await Promise.race([preparer(), new Promise((ok) => setTimeout(() => ok(false), 2500))])) return false;
      const e = etat(), J = e.joueurs.filter((j) => j.connecte); if (!J.length) return false; porteur = J[Math.floor(Math.random() * J.length)].id; if (!essai.demarrer(type)) return false;
      $('header i').innerHTML = nu(ICONES[type] || (type === 'atout' ? 'gel' : 'question')); $('header small').textContent = sur; $('header b').textContent = titre || NOMS[type] || ''; L.forEach((l, i) => { l.textContent = TUTOS[type].etapes[i]; l.className = ''; });
      tour = -1; vu = -1; rythme = 1; Z.hidden = false; Z.classList.remove('sort'); document.body.classList.add('en-tuto'); mettreALEchelle(); cancelAnimationFrame(fil); fil = requestAnimationFrame(image); return true;
    },
    arreter() { if (!essai.actif) return; cancelAnimationFrame(fil); essai.arreter(); const d = tel(); if (d) d.repos(); if (plateau.feuille) plateau.feuille.effacer(); document.body.classList.remove('en-tuto'); Z.classList.add('sort'); setTimeout(() => { if (!essai.actif) Z.hidden = true; }, 320); },
    /** Ève dit les trois phrases, chacune quand son étape s'allume. dire(texte) rend la durée en secondes (0 sans voix) ; lire(texte) : le temps de la lire ; continuer() : faux dès qu'il faut s'arrêter */
    async raconter(type, { dire, lire, continuer, vitesse = 1 }) {
      const T = TUTOS[type], attendre = (ms) => new Promise((ok) => setTimeout(ok, ms)); if (!T) return false;
      for (let i = 0; i < 3; i++) {
        while (continuer() && essai.actif && essai.tour <= 1 && essai.etape < i) await attendre(40); if (!continuer() || !essai.actif || essai.tour > 1) return false;
        const fin = i < 2 ? T.marques[i + 1] : T.periode, reste = Math.max(0.3, fin - essai.age), s = (await dire(T.etapes[i])) || lire(T.etapes[i]); rythme = Math.max(0.5, Math.min(1, reste / (s + (i < 2 ? 0.45 : 0.9)))) * vitesse;
      }
      while (continuer() && essai.actif && essai.tour <= 1 && essai.age < T.periode - 0.12) await attendre(40); rythme = 0; return continuer();      // l'exemple reste sur sa dernière image
    },
    essai, echelle: mettreALEchelle,
  };
}
