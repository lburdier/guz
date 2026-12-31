// GUZ — l'intro de l'émission. Survol de la salle dans le noir pendant qu'Ève annonce, les lumières claquent une à une ; Guz sort du sol, mais du mauvais côté ;
// puis chaque candidat fait son entrée à lui (entrees.js), et sa présentation. La deuxième partie de la soirée a droit à une version courte.
const pauseReelle = (ms) => new Promise((ok) => setTimeout(ok, ms));
export function creerIntro({ plateau, son, voix, dire, tirer, REPLIQUES, act, D, esc, persoDe, etat, attendre, lecture, calme = false, unBuzzer = () => null, replique = () => {} }) {
  let jeton = 0, vue = false, arrive = null;
  const film = document.createElement('div'); film.id = 'film-intro'; film.hidden = true; film.innerHTML = '<video muted playsinline preload="none" disablepictureinpicture></video><p></p>';
  const nom = document.createElement('div'); nom.id = 'nom-candidat'; nom.hidden = true; document.getElementById('ui').before(film, nom); const V = film.querySelector('video'), sous = film.querySelector('p');
  /** le film se charge pendant la salle d'attente ; s'il n'est pas là, la caméra du plateau fait l'ouverture à sa place */
  function preparer() { if (calme || arrive) return arrive; arrive = new Promise((ok) => { V.addEventListener('canplaythrough', () => ok(true), { once: true }); V.addEventListener('error', () => ok(false), { once: true }); fetch('/visuels/intro/index.json').then((r) => (r.ok ? r.json() : null)).then((x) => { if (!x) return ok(false); V.src = x.film; V.preload = 'auto'; V.load(); }).catch(() => ok(false)); setTimeout(() => ok(V.readyState >= 3), 45000); }); return arrive; }
  /** le bruit d'une entrée : « cri:klaxon », « lot:moteur », ou un effet du jeu */
  const bruiter = (nom) => { const [a, b] = nom.split(':'); if (a === 'cri') son.fx.cri(b); else if (a === 'lot') son.fx.lot(b); else if (son.fx[a]) son.fx[a](a === 'ovniRayon' ? 0.95 : a === 'ovniVise' ? 0.4 : undefined); };
  const couper = () => { film.hidden = true; film.classList.remove('fin'); sous.textContent = ''; try { V.pause(); } catch { /* pas de film */ } };
  function arreter() { if (!jeton || !document.body.classList.contains('intro-tv')) return; jeton++; document.body.classList.remove('intro-tv'); couper(); nom.hidden = true; plateau.finirEntree(); plateau.deterrer(); plateau.poursuivre(null); plateau.viderEntrees(); }
  function figer(oui) { if (film.hidden) return; if (oui) V.pause(); else V.play().catch(() => {}); }
  function presenter(x, i) {
    const p = persoDe(x.id), b = unBuzzer(x.buzzer); nom.hidden = true; void nom.offsetWidth; nom.style.setProperty('--c', D.couleurs[x.couleur]); nom.className = i % 2 ? 'droite' : ''; nom.innerHTML = `<b>${esc(x.nom)}</b><span>${p ? esc(p.nom) : 'Candidat'}${b ? `<small>Son buzzer : ${esc(b.nom.toLowerCase())}</small>` : ''}</span>`; nom.hidden = false;
  }

  async function jouer(e) {
    const j = ++jeton, v = e.vitesse || 1, la = () => j === jeton && etat() && etat().phase === 'intro', att = async (ms) => { await attendre(ms / v); return la(); }, temps = (t, s) => (s || lecture(t)) * 1000, C = e.joueurs.filter((x) => x.connecte), seul = C.length < 2, courte = vue || calme; vue = true;
    const T = { voix: tirer(REPLIQUES.eveIntro), annonce: tirer(REPLIQUES.eveAnnonce), mot: tirer(courte ? REPLIQUES.intro : REPLIQUES.introGuz), candidats: tirer(seul ? REPLIQUES.introSeul : REPLIQUES.introCandidats), fin: tirer(REPLIQUES.introFin) };
    for (const k of ['voix', 'annonce']) voix.prevoir('eve', T[k]); for (const k of ['mot', 'candidats', 'fin']) voix.prevoir('guz', T[k]);
    document.body.classList.add('intro-tv'); plateau.sequence([]); plateau.nettoyer(); dire(null); son.ambiance(false); son.fond(null); plateau.deterrer(); for (const x of C) plateau.enfouir(x.id, 1.5); plateau.enfouir('guz', 2.1); plateau.photos(0.4); plateau.public('calme', 0, 0); plateau.poursuivre(null);
    if (!courte) {
      // ---- le survol : neuf secondes, un coup de projecteur par seconde à partir de la deuxième, et le grand accord à la sixième
      plateau.eclairage('noir', 60); plateau.plan('introEve', { direct: true }); const ok = await Promise.race([preparer() || false, pauseReelle(1200).then(() => V.readyState >= 3)]); if (!la()) return;
      if (ok) { film.hidden = false; V.currentTime = 0; V.playbackRate = Math.min(4, v); V.play().catch(() => { film.hidden = true; }); } son.fx.introVol(); if (!ok) plateau.sequence([[0, () => plateau.plan('ciel', { direct: true })], [2000 / v, () => plateau.eclairage('theme', 1.2)], [3800 / v, () => plateau.plan('salle', { direct: true })], [6000 / v, () => { plateau.plan('large', { direct: true, raideur: 0.8 }); plateau.eclairage('fete', 6); }]]);
      const d = voix.estimer('eve', T.voix) * 1000, debut = Math.max(350, 5950 - d); if (!await att(debut)) return; voix.dire('eve', T.voix); sous.textContent = T.voix; if (!await att(6000 - debut)) return;      // « … voici GUZ ! » tombe sur l'accord
      son.public('bravo', 1); plateau.public('delire', 1, 5 / v); plateau.photos(3); if (!await att(700)) return; sous.textContent = ''; if (!await att(2150)) return;
      // ---- Ève le fait entrer
      plateau.plan('introEve', { direct: true }); plateau.eclairage('fete', 8); film.classList.add('fin'); son.finirJingle(0.7); son.fond('intro-plateau', 0.5, 0.6); setTimeout(() => { if (la()) couper(); }, 380 / v); plateau.geste('eve', 'montre'); const s = await dire(T.annonce, 0, 'Ève Idemment'); if (!await att(temps(T.annonce, s) - 180)) return;
    } else { plateau.eclairage('noir', 60); son.fond('intro-plateau', 0.62, 0.15); }
    // ---- la trappe : il monte dans la fumée, de dos, et salue le mur
    dire(null); plateau.plan('introGuz', { direct: true }); plateau.tourner('guz', Math.PI, true); plateau.eclairage('buzz', 30); plateau.poursuivre('guz', 1); if (!await att(courte ? 900 : 260)) return;
    plateau.monter('guz', { raide: 46, n: 34, force: 1.25 }); son.fx.trappe(); plateau.secousse(0.6); son.public('bravo', 1); plateau.public('delire', 1, 3 / v); plateau.photos(3.5); if (!await att(620)) return; plateau.geste('guz', 'victoire'); if (!await att(1500)) return;
    son.public('rire', 1); plateau.public('joie', 1, 2.5 / v); plateau.geste('eve', 'accuse'); if (!await att(750)) return; plateau.geste('guz', 'sursaute'); if (!await att(520)) return; plateau.tourner('guz', 0); if (!await att(620)) return;
    plateau.eclairage('plein', 5); plateau.poursuivre(null); plateau.plan('introSerre', { raideur: 1.6 }); const s2 = await dire(T.mot, 0); if (!await att(temps(T.mot, s2) + 220)) return;
    // ---- les candidats, un par un
    plateau.geste('guz', 'accuse'); const s3 = await dire(T.candidats, 0); if (!await att(temps(T.candidats, s3) - 120)) return; dire(null); plateau.eclairage('buzz', 9); son.niveau(0.3, 0.5);                       // chacun arrive avec ses bruits à lui : la musique passe derrière
    const vif = C.length > 5 ? 1.18 : C.length > 3 ? 1.06 : 1, pose_ = C.length > 5 ? 950 : C.length > 3 ? 1250 : 1700;
    for (const [i, x] of C.entries()) {
      nom.hidden = true; plateau.poursuivre(null); plateau.eclairage(i % 2 ? 'theme' : 'fete', 7); let pose = null; const place = new Promise((ok) => { pose = ok; }), d = await plateau.entrer(x.id, { vitesse: v * vif, son: bruiter, quand: pose }); if (!la()) return; if (!await Promise.race([place.then(() => true), pauseReelle(400 + d * 2500)])) plateau.finirEntree(); if (!await att(30)) return;      // un PC trop lent : on le pose à sa place, et on continue
      act('presente', { id: x.id, n: i }); son.fx.buzzer(x.buzzer); plateau.public('debout', 1, 1.8 / v); son.public(i % 2 ? 'applaudir' : 'bravo', 0.8); plateau.photos(3); if (!await att(150)) return; plateau.eclairage('buzz', 12); plateau.planJoueur(x.id, { distance: 8 }); plateau.poursuivre(x.id, 1); plateau.allumer(x.id, D.couleurs[x.couleur]); presenter(x, i);
      if (Math.random() < 0.45) plateau.danser(x.id, D.danses[Math.floor(Math.random() * D.danses.length)].id, D.couleurs[x.couleur]); else plateau.geste(x.id, i % 2 ? 'victoire' : 'salut'); if (C.length < 4) replique(x.id); if (!await att(pose_)) return;
    }
    plateau.finirEntree();
    // ---- tout le monde est là
    nom.hidden = true; plateau.poursuivre(null); plateau.poserHotes([]); plateau.plan('large', { direct: true, raideur: 0.7 }); plateau.eclairage('fete', 6); plateau.confettis(true); plateau.public('delire', 1, 4 / v); plateau.ola(); plateau.photos(3); son.fond(null, 0, 0.3); son.fx.introFin(); son.public('bravo', 1); for (const x of C) plateau.geste(x.id, 'bon');
    if (!await att(700)) return; const s4 = await dire(T.fin, 0); if (!await att(Math.max(2100, temps(T.fin, s4) + 350))) return; plateau.confettis(false); act('suite', { n: 'intro' });
  }
  return { jouer, arreter, preparer, figer, get courte() { return vue; } };
}
