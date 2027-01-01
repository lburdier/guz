// GUZ — les petites scènes : l'ouverture de chaque manche, l'entrée des combattants, la dernière chance, la trappe, le duel, et le nouveau premier.
// Chaque scène se coupe net si la partie passe à autre chose (Entrée, le meneur, une pause) : rien ne reste accroché à l'écran.
export function creerScenes({ plateau, son, voix, dire, direEve, tirer, R, etat, attendre, lecture, pop, D, esc, persoDe, nu }) {
  const C = document.createElement('div'); C.id = 'scene'; C.hidden = true; C.setAttribute('aria-hidden', 'true'); document.getElementById('ui').before(C);
  let jeton = 0, minuteries = []; const connu = (qui) => (t) => voix.connait(qui, t);
  const ranger = () => { C.hidden = true; C.className = ''; C.replaceChildren(); document.body.classList.remove('en-scene', 'en-duel'); };
  function arreter() { jeton++; minuteries.forEach(clearTimeout); minuteries = []; if (!C.hidden || document.body.classList.contains('en-scene')) ranger(); }
  const plusTard = (ms, fn) => minuteries.push(setTimeout(fn, ms));
  const coul = (j) => D.couleurs[j.couleur], tete = (j) => { const p = persoDe(j.id); return p ? `<img src="${esc(p.tete)}" alt="">` : ''; }, joueur = (id) => etat().joueurs.find((j) => j.id === id);
  /** Guz parle si la phrase a une voix, sinon on la lit dans sa bulle. Rend la durée en millisecondes */
  const guz = async (L, ms = 0) => { const t = L && tirer(L); if (!t) return 0; const s = await dire(t, ms || 5200); return (s || lecture(t)) * 1000; };
  function montrer(classe, html) { C.hidden = true; C.className = classe; C.innerHTML = html; void C.offsetWidth; C.hidden = false; }

  // ------------------------------------------------------------ l'ouverture d'une manche : deux secondes qui ne ressemblent qu'à elle
  const AMBIANCE = (a, b) => plateau.ambiancer({ cle: 'ouverture' + a + b, a, b, motif: 'rayons' }, true);
  const OUVERTURES = {
    roquette(e, v) { const L = e.joueurs.filter((j) => j.connecte).map((j) => j.id); if (L.length < 2) return []; const S = []; for (let i = 0; i < 4; i++) S.push([i * 620, () => { if (!i) { plateau.plan('question', { direct: true }); plateau.eclairage('suspense', 6); plateau.roquetteSur(L[0]); son.fx.sifflement(); } else { plateau.roquetteVers(L[(i - 1) % L.length], L[i % L.length]); son.fx.sifflement(); plateau.geste(L[i % L.length], 'sursaute'); } }]); S.push([2700, () => plateau.roquetteSur(null)]); return S; },
    feu() { return [[0, () => { plateau.plan('large', { direct: true }); AMBIANCE('#FF2B2B', '#8E0E1E'); plateau.eclairage('suspense', 9); son.fx.feu('rouge'); }], [620, () => son.fx.feu('rouge')], [1240, () => { AMBIANCE('#FFA51F', '#B4560A'); son.fx.feu('rouge'); }], [1860, () => { AMBIANCE('#22D36B', '#0B7A4A'); plateau.eclairage('fete', 9); son.fx.feu('vert'); son.fx.moteur(); plateau.ola(); }]]; },
    echo() { const K = [['#FF4B5C', '#8E1230'], ['#FFC93C', '#A8680A'], ['#2EE6A0', '#0B7A5A'], ['#4DA3FF', '#1B3C9E']]; return K.map(([a, b], i) => [i * 430, () => { if (!i) plateau.plan('large', { direct: true }); AMBIANCE(a, b); plateau.eclairage('fete', 12); son.fx.echo(i, 0.55); plateau.onde(); }]); },
    vraifaux() { return [[0, () => { plateau.plan('large', { direct: true }); AMBIANCE('#22D36B', '#0B7A4A'); plateau.eclairage('fete', 12); son.fx.bon(); }], [900, () => { AMBIANCE('#FF2B2B', '#8E0E1E'); son.fx.faux(); }], [1700, () => plateau.ambiancer(etat().ambiance)]]; },
    pile() { const S = []; for (let i = 0; i < 5; i++) S.push([i * 480, () => { if (!i) { plateau.plan('large', { direct: true }); plateau.eclairage('suspense', 6); } (i % 2 ? son.fx.tac : son.fx.tic)(); if (i === 4) { plateau.eclairage('noir', 14); son.fx.eteindre(); } }]); S.push([3000, () => plateau.eclairage('annonce', 5)]); return S; },
    quidenous(e) { const L = e.joueurs.filter((j) => j.connecte).map((j) => j.id); if (L.length < 2) return []; const S = [[0, () => { plateau.plan('question', { direct: true }); plateau.eclairage('buzz', 9); }]]; for (let i = 0; i < 9; i++) S.push([200 + i * i * 32, () => { plateau.poursuivre(L[i % L.length], 1); son.fx.tic(); }]); S.push([2500, () => { const id = L[8 % L.length]; plateau.geste(id, 'sursaute'); son.public('rire', 0.8); }], [3300, () => { plateau.poursuivre(null); plateau.eclairage('annonce', 5); }]); return S; },
    mise() { return [[0, () => { plateau.plan('large', { direct: true }); AMBIANCE('#FFC93C', '#B4700A'); plateau.eclairage('fete', 9); son.fx.don(); plateau.photos(3); }], [700, () => son.fx.prise()], [1300, () => son.fx.don()]]; },
    derby(e) { const L = e.joueurs.filter((j) => j.connecte).map((j) => j.id); return [[0, () => { plateau.plan('question', { direct: true }); plateau.eclairage('fete', 6); son.fx.roulement(); }], ...[...L, ...L].map((id, i) => [260 + i * 170, () => { plateau.sauter(id); son.fx.clapot(); }])]; },
    soucoupe() { return [[0, () => { plateau.plan('large', { direct: true }); plateau.eclairage('noir', 8); son.fx.eteindre(); }], [800, () => { son.fx.ovniPasse(); AMBIANCE('#59F7A8', '#1A3A6A'); plateau.eclairage('suspense', 3); plateau.public('suspense', 1, 0); }], [2400, () => son.public('surprise', 0.8)]]; },
    tomates(e) { const L = e.joueurs.filter((j) => j.connecte).map((j) => j.id); return [[0, () => { plateau.plan('question', { direct: true }); AMBIANCE('#FF4B3A', '#8E1A12'); plateau.eclairage('suspense', 7); }], ...[0, 1, 2].map((i) => [300 + i * 620, () => { son.fx.splash(); plateau.secousse(0.35); plateau.geste(L[i % Math.max(1, L.length)], 'sursaute'); }])]; },
    ballon() { return [[0, () => { plateau.plan('large', { direct: true }); plateau.eclairage('fete', 6); son.fx.pompe(0.1); }], ...[1, 2, 3, 4].map((i) => [i * 320, () => son.fx.pompe(0.2 * i)]), [1900, () => { son.fx.pfrout(); son.public('rire', 0.7); plateau.ola(); }]]; },
    vestiaire() { return [[0, () => { plateau.plan('large', { direct: true }); plateau.eclairage('noir', 5); son.fx.rideau(false); }], [1300, () => { son.fx.rideau(true); plateau.eclairage('annonce', 4); }]]; },
    chrono(e) { const L = e.joueurs.filter((j) => j.connecte).map((j) => j.id); return [[0, () => { plateau.plan('question', { direct: true }); plateau.eclairage('suspense', 8); }], ...[0, 1, 2, 3, 4, 5].map((i) => [i * 260, () => (i % 2 ? son.fx.tac : son.fx.tic)()]), [1650, () => { plateau.eclairage('fete', 9); for (const id of L) plateau.geste(id, 'tape'); plateau.onde(); }]]; },
  };
  /** à donner à plateau.sequence : ce qui se passe entre le volet et l'annonce. Rend [étapes, durée] */
  function ouverture(e, debut, v) { const f = OUVERTURES[e.manche && e.manche.type], S = f ? f(e, v) : []; if (!S.length) return [[], 0]; const fin = Math.max(...S.map(([t]) => t)) + 750; return [S.map(([t, fn]) => [debut + t / v, () => { try { fn(); } catch (x) { console.warn('GUZ, ouverture :', x); } }]), fin / v]; }

  // ------------------------------------------------------------ et juste après la phrase de Guz, la première fois de la soirée : il lui arrive quelque chose
  const GAGS = {
    tomates: () => { const ok = plateau.tomateHote('guz', { arrive() { son.fx.splash(); son.public('rire', 1); plateau.public('joie', 1, 2.5); plateau.photos(3); plateau.geste('eve', 'rit'); } }); if (ok) son.fx.sifflement(); return ok ? 2900 : 0; },
    ballon: () => { son.fx.paf(); plateau.geste('guz', 'sursaute'); plateau.secousse(0.5); return 1500; },
    feu: () => { son.fx.cri('klaxon'); plateau.geste('guz', 'sursaute'); son.public('rire', 0.8); return 1500; },
    roquette: () => { son.fx.sifflement(); plateau.geste('guz', 'sursaute'); son.public('surprise', 0.7); return 1400; },
    soucoupe: () => { son.fx.ovniPasse(); plateau.eclairage('noir', 12); plusTard(260, () => plateau.eclairage('suspense', 14)); plusTard(520, () => plateau.eclairage('noir', 12)); plusTard(900, () => plateau.eclairage('annonce', 6)); plateau.geste('guz', 'sursaute'); son.public('surprise', 0.9); return 1900; },
    derby: () => { son.fx.cri('couic'); plateau.geste('guz', 'rit'); son.public('rire', 0.7); return 1300; },
    pile: () => { son.fx.cri('sonnette'); plateau.geste('guz', 'sursaute'); return 1200; },
    mise: () => { son.fx.don(); plateau.geste('guz', 'victoire'); plateau.photos(3); return 1000; },
  };
  /** rend le temps à attendre, en millisecondes */
  const gag = (type) => { try { return GAGS[type] ? GAGS[type]() : 0; } catch (x) { console.warn('GUZ, gag :', x); return 0; } };

  // ------------------------------------------------------------ la bataille : chaque combattant est présenté avec son énergie, du plus faible au plus fort
  async function combattants(e, ici) {
    arreter(); const j = ++jeton, v = e.vitesse || 1, la = () => j === jeton && ici(), att = async (ms) => { await attendre(ms / v); return la(); }, L = e.joueurs.filter((x) => x.connecte && x.energie != null).sort((a, b) => a.energie - b.energie); if (L.length < 2) return true;
    document.body.classList.add('en-scene'); dire(null); son.fond(null, 0, 0.4); son.ambiance(false); plateau.sequence([]); plateau.poursuivre(null); plateau.plan('large', { direct: true, raideur: 0.5 }); plateau.eclairage('noir', 7); son.fx.eteindre(); plateau.public('suspense', 1, 0); plateau.photos(0);
    if (!await att(750)) return false; const d = await guz(R.combattants); if (!la()) return false; if (!await att(Math.max(1200, d + 150))) return false; dire(null);
    const pas = L.length > 6 ? 1050 : L.length > 4 ? 1250 : 1600;
    for (const [i, x] of L.entries()) {
      son.fx.coeur(); plateau.eclairage('buzz', 16); plateau.poursuivre(x.id, 1); plateau.planJoueur(x.id, { distance: 8, bas: true }); plateau.allumer(x.id, coul(x)); plateau.geste(x.id, i === L.length - 1 ? 'victoire' : ['accuse', 'bon', 'salut', 'rit'][i % 4]);
      montrer('combattant' + (i % 2 ? ' droite' : ''), `<div style="--c:${coul(x)};--e:${x.energie}%">${tete(x)}<p><b>${esc(x.nom)}</b><span class="jauge-c"><i></i></span></p><em>${x.energie}</em></div>`); if (i === L.length - 1) { son.public('bravo', 0.9); plateau.photos(3); }
      if (!await att(pas + (i === L.length - 1 ? 500 : 0))) return false;
    }
    C.hidden = true; plateau.poursuivre(null); plateau.plan('large', { direct: true, raideur: 0.9 }); plateau.eclairage('battle', 6); son.fx.duel(); plateau.public('delire', 1, 3 / v); plateau.ola(); for (const x of L) plateau.geste(x.id, 'bon');
    const t = R.eveCombattants && Math.random() < 0.6 && tirer(R.eveCombattants, connu('eve')), s = t ? await direEve(t) : 0; if (!la()) return false; if (!await att(Math.max(1500, s * 1000 + 300))) return false; ranger(); return true;
  }

  // ------------------------------------------------------------ pendant la bataille : la dernière chance, la trappe, le duel
  /** rend vrai s'il se passe quelque chose : la scène s'occupe alors de la caméra et des commentaires */
  function bataille(e) {
    const r = e.resultat, L = Object.entries(r.resultats), sortis = L.filter(([, x]) => x.elimine).map(([id]) => id), sauves = L.filter(([, x]) => x.sauve).map(([id]) => id), duel = r.duel && r.duel.length === 2 ? r.duel : null; if (!sortis.length && !sauves.length && !duel) return false;
    arreter(); const j = ++jeton, v = e.vitesse || 1, uid = e.question && e.question.uid, la = () => j === jeton && etat().phase === 'resultat' && etat().question && etat().question.uid === uid, a = (ms, fn) => plusTard(ms / v, () => { if (la()) fn(); }), duree = r.duree || 7000;
    plateau.sequence([]); plateau.eclairage(L.some(([, x]) => x.ok) ? 'bon' : 'faux', 6); let t = 1250;
    for (const id of sauves) a(t, () => pop(id, 'Dernière chance !', 'ko'));
    if (sortis.length) {
      const id = sortis[0]; a(t, () => { plateau.eclairage('noir', 9); plateau.poursuivre(id, 1); if (sortis.length > 1) plateau.coupeGroupe(id); else plateau.planJoueur(id, { bas: true }); son.fond(null, 0, 0.3); son.fx.coeur(); plateau.public('suspense', 1, 0); }); a(t + 620, () => son.fx.coeur());
      a(t + 1250, () => { sortis.forEach((x, i) => plusTard(i * 170, () => { if (!la()) return; son.fx.trappe(); son.fx.chute(); plateau.tomber(x); pop(x, 'K.-O.', 'ko'); })); });
      a(t + 1750, () => { son.public('surprise', 1); plateau.public('debout', 1, 2 / v); });
      a(t + 2450, () => { plateau.eclairage('battle', 3); guz(R.elimine, 3600 / v); }); a(t + 3700, () => { plateau.poursuivre(null); if (!duel) plateau.coupeGroupe(null); });
      if (!duel && Math.random() < 0.45) a(t + 4700, () => { const x = tirer(R.eveElimine, connu('eve')); if (x && !voix.occupe('plateau') && voix.estimer('eve', x) * 1000 < duree - t - 4700) dire(x, 2600 / v, 'Ève Idemment'); });
    } else if (sauves.length) {
      const id = sauves[0]; a(t, () => { plateau.eclairage('alerte', 8); plateau.poursuivre(id, 1); plateau.planJoueur(id, { bas: true }); son.fond(null, 0, 0.3); son.fx.coeur(); plateau.secouer(id); guz(R.sauve, 3600 / v); }); for (const k of [700, 1400, 2100]) a(t + k, () => son.fx.coeur()); a(t + 3100, () => { plateau.poursuivre(null); plateau.eclairage('battle', 3); if (!duel) plateau.coupeGroupe(null); });
    }
    if (duel) {
      const [A, B] = duel.map(joueur), t0 = Math.max(sortis.length || sauves.length ? t + 3900 : t, duree * v - 3700); if (A && B) {
        a(t0, () => { plateau.poursuivre(null); plateau.eclairage('alerte', 9); son.fx.duel(); plateau.public('delire', 1, 3 / v); son.public('bravo', 0.8); plateau.planJoueur(A.id, { bas: true }); plateau.geste(A.id, 'accuse'); document.body.classList.add('en-duel'); montrer('duel', `${[A, B].map((x) => `<div style="--c:${coul(x)}">${tete(x)}<b>${esc(x.nom)}</b><em>${x.energie}</em></div>`).join('<strong>contre</strong>')}`); guz(R.duel, 3300 / v); });
        a(t0 + 1400, () => { plateau.planJoueur(B.id, { bas: true }); plateau.geste(B.id, 'accuse'); }); a(t0 + 2700, () => { plateau.plan('large', { direct: true }); plateau.eclairage('battle', 4); }); a(t0 + 3400, ranger);
      }
    }
    return true;
  }

  // ------------------------------------------------------------ la fin : chacun repart avec son prix, le gagnant en dernier
  const DESSINS = { tomate: 'tomate', paratonnerre: 'roquette', etoiles: 'soucoupe', pinocchio: 'masque', poumon: 'baudruche', frisson: 'mise', pied: 'feu', serie: 'bon', eclair: 'battle', machine: 'cerveau', danse: 'note', bras: 'doigt', chat: 'coeur', tirelire: 'mise', imagination: 'crayon', tortue: 'pile', gachette: 'chrono', col: 'habits', tranquille: 'sourire', mascotte: 'hibou', bonheur: 'fete', fairplay: 'couronne', timide: 'silhouette', public: 'clap' };
  const grandeur = (s) => s[0].toUpperCase() + s.slice(1);
  async function prix(e) {
    const L = (e.final && e.final.prix) || []; if (!L.length) return; arreter(); const j = ++jeton, v = e.vitesse || 1, la = () => j === jeton && etat().phase === 'final', att = async (ms) => { await attendre(ms / v); return la(); };
    if (!await att(10500)) return;
    for (const [i, p] of L.entries()) {
      const x = joueur(p.id); if (!x) continue; const t = R['prix' + grandeur(p.cle)] && tirer(R['prix' + grandeur(p.cle)], connu('guz'));
      montrer('prix', `<div style="--c:${coul(x)}"><i>${nu(DESSINS[p.cle] || 'bon')}</i>${tete(x)}<p><small>${L.length > 1 ? `Les prix de la soirée, ${i + 1} sur ${L.length}` : 'Le prix de la soirée'}</small><b>${esc(p.nom)}</b><span><strong>${esc(x.nom)}</strong>${esc(p.dit)}</span></p></div>`);
      plateau.poursuivre(p.id, 0.9); plateau.photos(2.4); son.fx.don(); son.public(['tomate', 'paratonnerre', 'etoiles', 'pied', 'fairplay', 'bonheur'].includes(p.cle) ? 'rire' : 'bravo', 0.8); plateau.geste(p.id, 'bon');
      let s = 0; if (t) { await attendre(550 / v); if (!la()) return; if (!voix.occupe('joueurs')) { s = await voix.dire('guz', t); if (s) plateau.parler('guz', s); } if (!la()) return; }
      if (!await att(Math.max(4300, (s || 0) * 1000 + 900))) return;
    }
    ranger(); const g = e.final.classement[0]; if (g) plateau.poursuivre(g.id, 0.5);
  }

  // ------------------------------------------------------------ les scores : la couronne change de tête
  let rangs = null;
  /** la couronne suit le premier, sauf quand elle n'a pas de sens */
  function couronne(e) { const L = e.joueurs.filter((j) => j.connecte && j.score > 0).sort((a, b) => b.score - a.score), ok = L.length > 0 && e.joueurs.filter((j) => j.connecte).length > 1 && !(L[1] && L[1].score === L[0].score); return ok ? L[0].id : undefined; }
  /** ce qu'il y a à raconter sur le classement. Rend { quoi, id } */
  function nouvelles(e) {
    const t = e.joueurs.filter((j) => j.connecte).sort((a, b) => b.score - a.score).map((j) => j.id), avant = rangs; rangs = t; if (!avant || t.length < 2) return null; const S = (id) => joueur(id).score;
    if (t[0] !== avant[0] && avant.includes(t[0]) && S(t[0]) > S(t[1])) return { quoi: 'tete', id: t[0] };
    const bond = t.map((id, i) => ({ id, d: avant.indexOf(id) - i })).filter((x) => x.d >= 2).sort((a, b) => b.d - a.d)[0]; if (bond) return { quoi: 'remontee', id: bond.id };
    return S(t[0]) - S(t[1]) < 100 && S(t[0]) > 0 ? { quoi: 'serre', id: null } : null;
  }
  return { arreter, ouverture, gag, prix, combattants, bataille, couronne, nouvelles, oublier() { rangs = null; }, get active() { return !C.hidden; } };
}
