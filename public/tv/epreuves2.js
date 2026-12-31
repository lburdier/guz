// GUZ — la mise en scène de Feu vert, Pile poil, Le Défilé, Le Vestiaire, Le Derby et Le Baratin : ce que dit la télé, les sons à la seconde près, les caméras et le verdict.
import { secondes, ecartFr } from '/tv/tableaux2.js';
export const NOMS6 = { feu: 'Feu vert', pile: 'Pile poil', defile: 'Le Défilé', vestiaire: 'Le Vestiaire', derby: 'Le Derby', baratin: 'Le Baratin', soucoupe: 'La Soucoupe' };
export const ICONES6 = { feu: 'feu', pile: 'pile', defile: 'defile', vestiaire: 'vestiaire', derby: 'derby', baratin: 'baratin', soucoupe: 'soucoupe' };
/** ici, montrer le temps qui reste donnerait la réponse : ni barre, ni compte à rebours, ni tic-tac */
export const SANS_CHRONO = new Set(['feu', 'pile', 'soucoupe']);
export const estSix = (q) => !!(q && q.epreuve && NOMS6[q.epreuve.type]);
const s = (n) => (n > 1 ? 's' : '');

const EVE = 'Ève Idemment', pileOuFace = (k = 0.5) => Math.random() < k;
export function creerSix({ etat, maintenant, nomDe, son, plateau, voix, pop, REPLIQUES, tirer, insecable, glisser = () => {} }) {
  let minuteries = []; const arreter = () => { minuteries.forEach(clearTimeout); minuteries = []; son.fx.ovni(false); }, a = (t, fn) => { const d = t - maintenant(); if (d > -120) minuteries.push(setTimeout(fn, Math.max(0, d))); };
  const la = (q) => { const e = etat(); return e && e.phase === 'question' && e.question && e.question.uid === q.uid && !e.pause; };

  /** les bruits calés sur l'heure du serveur : ils sonnent en même temps que l'image */
  function programmer(q, V = 1) {
    arreter(); const E = q.epreuve, B = son.fx;
    if (E.type === 'feu') { a(q.ouvreA, () => la(q) && B.feu('rouge')); if (E.leurre) a(E.leurre.a, () => la(q) && B.feu('leurre')); a(E.vertA, () => { if (!la(q)) return; B.feu('vert'); plateau.public('debout', 1, 2.5); }); }
    else if (E.type === 'pile') { a(E.departA, () => la(q) && B.feu('depart')); for (let k = 1; E.departA + k * 1000 / V < E.cacheA - 50; k++) a(E.departA + k * 1000 / V, () => la(q) && B.tac()); a(E.cacheA, () => la(q) && B.volet()); }
    else if (E.type === 'defile') { a(E.montreA, () => la(q) && B.carte()); a(q.ouvreA, () => la(q) && B.pop()); }
    else if (E.type === 'vestiaire') { a(E.montreA, () => la(q) && B.pop()); a(E.rideauA, () => la(q) && B.rideau()); a(q.ouvreA - 420 / V, () => la(q) && B.rideau(true)); }
    else if (E.type === 'soucoupe') {
      a(Math.max(E.arriveA, maintenant() + 30), () => { if (!la(q)) return; B.ovni(true); B.ovniPasse(); plateau.public('debout', 0.6, 1.6); }); a(q.ouvreA, () => la(q) && B.feu('depart'));
      for (const x of E.tirs) { a(x.a - x.al, () => la(q) && B.ovniVise(x.al / 1000)); a(x.a, () => { if (!la(q)) return; if (x.f) { B.ovniRate(); if (Math.random() < 0.6) son.public('rire', 0.5); } else { B.ovniRayon(x.d / 1000); plateau.secousse(x.tous ? 0.5 : 0.22); } }); }
      const c = E.tirs[E.tirs.length - 1]; a(c.a - c.al - 250, () => { if (!la(q)) return; Promise.resolve(voix.dire('guz', tirer(REPLIQUES.soucoupeTous))).then((d) => plateau.parler('guz', d || 1.5)); });
    }
    else if (E.type === 'derby') { for (let k = 0; k < 3; k++) a(q.ouvreA - (3 - k) * 700 / V, () => la(q) && B.feu('rouge')); a(q.ouvreA, () => { if (!la(q)) return; B.feu('vert'); plateau.public('delire', 1, 12); son.public('applaudir', 0.5); }); }
  }
  /** combien de secondes la caméra reste sur le grand écran : le temps qu'il y ait quelque chose à y regarder */
  function mur(q) { const E = q.epreuve, d = (t) => Math.max(0, (t - maintenant()) / 1000); return E.type === 'soucoupe' ? 0 : E.type === 'pile' ? d(E.cacheA) + 0.4 : E.type === 'defile' ? d(q.ouvreA) + 1.6 : E.type === 'baratin' && E.etape === 'ecrire' ? 5 : d(q.finA) + 2; }

  const compte = (e) => { const C = e.joueurs.filter((j) => j.connecte); return [Object.keys(e.repondu).filter((id) => C.some((j) => j.id === id)).length, C.length]; };
  const premier = (r, si = () => true) => Object.entries(r.resultats).filter(([, x]) => x.rang === 1 && si(x)).map(([id]) => id), liste = (L) => L.map((id) => `<b>${nomDe(id)}</b>`).join(' et ');
  /** la petite phrase du haut */
  function statut(e) {
    const q = e.question, E = q.epreuve, r = e.phase === 'resultat' ? e.resultat : null, now = maintenant(), [n, tous] = compte(e), seul = tous === 1;
    switch (E.type) {
      case 'feu': { if (r) { const P = premier(r); return P.length ? `${liste(P)}${seul ? '' : ' devant tout le monde'} : ${secondes(r.resultats[P[0]].ms)} s` : 'Personne n\'est parti'; } const c = Object.values(E.coups).filter((x) => x.cale).length; return now < q.ouvreA ? 'Un pouce sur la pédale' : c ? `<b>${c}</b> moteur${s(c)} calé${s(c)}` : now < E.vertA ? 'On attend le vert…' : 'Partez !'; }
      case 'pile': if (r) { const P = premier(r); return P.length ? `${liste(P)} : ${ecartFr(r.resultats[P[0]].ecart)}` : 'Personne n\'a arrêté le chrono'; } { const f = Object.keys(E.faits).length; return now < E.departA ? 'Prêts ?' : f ? `<b>${f}</b> chrono${s(f)} arrêté${s(f)} sur ${tous}` : 'Comptez dans votre tête'; }
      case 'defile': if (r) { const P = premier(r); return P.length ? `${r.resultats[P[0]].pile ? 'Le compte est bon pour' : 'Le plus proche :'} ${liste(P)}` : 'Personne n\'a répondu'; } return now < q.ouvreA ? `Comptez les ${E.pluriel}` : `<b>${n}</b> réponse${s(n)} sur ${tous}`;
      case 'vestiaire': if (r) { const b = Object.values(r.resultats).filter((x) => x.ok).length; return b ? `<b>${b}</b> bonne${s(b)} réponse${s(b)}` : 'Personne n\'a trouvé'; } return now < E.rideauA ? 'Retenez tout ce que vous voyez' : now < q.ouvreA ? 'Rideau !' : `<b>${n}</b> réponse${s(n)} sur ${tous}`;
      case 'soucoupe': { if (r) { const L = Object.values(r.resultats).filter((x) => x.pris).length; return L ? `<b>${L}</b> enlèvement${s(L)}` : 'Aucun enlèvement'; } const n2 = Object.values(E.j).filter((x) => x.pris).length; return now < q.ouvreA ? 'Un pouce sur le téléphone' : n2 ? `<b>${n2}</b> enlevé${s(n2)} sur ${tous}` : 'Tout le monde est encore là'; }
      case 'derby': if (r) { const P = premier(r); return seul ? (Object.values(r.resultats)[0] || {}).ok ? 'Guz est battu' : 'Guz a gagné' : P.length ? `${liste(P)} gagne la course` : 'Personne n\'a couru'; } return now < q.ouvreA ? 'En ligne…' : E.arrives.length ? `${liste([E.arrives[0]])} est arrivé, dépêchez-vous !` : 'Un pied, l\'autre pied, un pied…';
      default: if (r) { const b = Object.values(r.resultats).filter((x) => x.ok).length, M = Object.entries(r.resultats).filter(([, x]) => x.pieges).sort((x, y) => y[1].pieges - x[1].pieges)[0]; return M ? `Meilleur baratineur : <b>${nomDe(M[0])}</b>, ${M[1].pieges} piégé${s(M[1].pieges)}` : b ? `<b>${b}</b> ${b > 1 ? 'ont' : 'a'} trouvé la vraie` : 'Personne n\'a trouvé la vraie'; } if (E.etape === 'ecrire') { const f = Object.keys(E.ecrits).length; return `<b>${f}</b> baratin${s(f)} sur ${tous}`; } return `<b>${n}</b> vote${s(n)} sur ${tous}`;
    }
  }
  /** la pancarte du bas : une ligne en grand, une en petit */
  function textes(e) {
    const q = e.question, E = q.epreuve, r = e.phase === 'resultat' ? e.resultat : null, now = maintenant(), seul = compte(e)[1] === 1;
    switch (E.type) {
      case 'feu': return r ? ['Le vert, c\'est le vert', seul ? 'Sous un quart de seconde, c\'est 500 points.' : '400 points pour le premier, 150 de plus sous un quart de seconde.'] : [q.texte, now < q.ouvreA ? 'Le téléphone devient une pédale.' : 'Trop tôt, vous calez : moins 100 points.'];
      case 'pile': return r ? [`Le but, c'était ${E.cible} secondes`, 'Pile dessus, ça rapporte un bonus.'] : [q.texte, now < E.cacheA ? 'Regardez le rythme, ensuite il se cache.' : 'On ne triche pas avec sa montre.'];
      case 'defile': return r ? [`Il y avait ${E.total} ${E.total > 1 ? E.pluriel : 'seul passage'}`, seul ? 'Plus tu es proche, plus tu marques.' : 'Le plus proche marque le plus, et le compte exact a un bonus.'] : now < q.ouvreA ? [`Comptez les ${E.pluriel}`, 'Et rien d\'autre.'] : [q.texte, 'Réglez votre nombre sur le téléphone.'];
      case 'soucoupe': return r ? [Object.values(r.resultats).some((x) => x.pris) ? 'Retour sur Terre' : 'Personne à bord', `${E.parSeconde} points par seconde dehors, ${E.bonus} de plus si elle ne t'a pas eu. Enlevé : la moitié.`] : [q.texte, 'Garde le doigt appuyé pour te cacher.'];
      case 'derby': return r ? ['Fin de la course', seul ? 'Bats Guz pour marquer le plus.' : 'Les canards vont se reposer, les pouces aussi.'] : [q.texte, 'Deux pattes sur le téléphone. Deux fois la même, et ça trébuche.'];
      default: return r ? [insecable ? e.resultat.info || q.texte : q.texte, '400 points pour la vraie, 200 par personne piégée.'] : E.etape === 'ecrire' ? ['Inventez une réponse', 'Écrivez-la sur votre téléphone. Elle doit avoir l\'air vraie.'] : ['Laquelle est vraie ?', 'Votez. On ne vote pas pour son propre baratin.'];
    }
  }
  const sansBarre = (q) => SANS_CHRONO.has(q.epreuve.type) || (q.epreuve.type === 'defile' && maintenant() < q.ouvreA);

  // ---------------------------------------------------------------- pendant le jeu : ce qui arrive des téléphones
  let clapot = 0;
  function fx(f) {
    const e = etat(), q = e && e.question, E = q && q.epreuve; if (!E) return false; const B = son.fx;
    switch (f.type) {
      case 'demarre': if (E.coups) E.coups[f.id] = { cale: f.cale, ms: f.ms }; if (f.cale) { B.cale(); pop(f.id, 'Calé !', 'moins'); plateau.secouer(f.id); if (Math.random() < 0.4) son.public('rire', 0.6); } else { B.moteur(); plateau.sauter(f.id); } return true;
      case 'arret': if (E.faits) E.faits[f.id] = true; return true;
      case 'pas': if (E.pas) E.pas[f.id] = f.n; if (performance.now() - clapot > 90) { clapot = performance.now(); B.clapot(); } return true;
      case 'arrivee': if (E.arrives && !E.arrives.includes(f.id)) E.arrives.push(f.id); if (f.rang === 1) { B.bon(); plateau.eclairage('bon', 6); son.public('bravo', 0.8); } pop(f.id, f.rang === 1 ? '1er !' : `${f.rang}e`, f.rang === 1 ? 'bon' : 'emoji'); plateau.sauter(f.id); return true;
      case 'cache': if (E.j) { const p = E.j[f.id] || (E.j[f.id] = { pris: 0 }); if (!p.pris) Object.assign(p, { c: f.v, vu: f.vu, d: f.d }); B.planque(f.v); } return true;
      case 'enleve': if (E.j) { Object.assign(E.j[f.id] || (E.j[f.id] = {}), { c: false, pris: f.t, vu: f.vu, d: f.t }); B.ovniEnleve(); pop(f.id, 'Enlevé !', 'moins'); son.public('surprise', 0.8); plateau.public('debout', 1, 1.8); glisser('guz', REPLIQUES.soucoupePris, 600, 900); } return true;
      case 'ecrit': if (E.ecrits) E.ecrits[f.id] = true; return true;
      case 'vote': plateau.sequence([]); plateau.realiser({ genre: 'image', mur: 40 }); B.volet(); setTimeout(() => { const x = etat(); if (x.phase === 'question' && x.question && x.question.uid === q.uid && !x.pause) Promise.resolve(voix.dire('guz', tirer(REPLIQUES.baratinVote), { delai: 0.2 })).then((d) => plateau.parler('guz', d || 3)); }, 300); return true;
      default: return false;
    }
  }

  // ---------------------------------------------------------------- le verdict
  function verdict(e, V, { L, gains, dit, lumiere, apres }) {
    arreter(); const q = e.question, r = e.resultat, E = q.epreuve, bons = L.filter(([, x]) => x.ok).map(([id]) => id), P = premier(r), seul = L.length === 1, B = son.fx, joie = (ids, c = '#2EE6C5') => { for (const id of ids) { plateau.sauter(id); plateau.allumer(id, c); } };
    plateau.plan(E.type === 'soucoupe' ? 'ovni' : 'mur', { direct: E.type !== 'soucoupe' }); const finir = (t, ids) => plateau.sequence([[t / V, () => (ids.length ? plateau.coupeGroupe(ids[0]) : plateau.coupeGroupe(null))]]);
    switch (E.type) {
      case 'feu': { lumiere(); gains(700); const cale = L.some(([, x]) => x.cale); (P.length ? B.bon : B.faux)(); plateau.public(P.length ? 'debout' : 'decu', 1, 3 / V); son.public(P.length ? 'bravo' : 'rire', 0.7); joie(P, '#37E36B'); for (const [id, x] of L) if (x.cale) plateau.geste(id, 'faux'); { const parEve = cale && pileOuFace(0.35); dit(!P.length && !cale ? REPLIQUES.feuRien : parEve ? REPLIQUES.eveFeu : cale && (pileOuFace() || !P.length) ? REPLIQUES.feuCale : REPLIQUES.feuBon, 900, 1900, parEve ? EVE : 'Guz'); } finir(3400, P); break; }
      case 'pile': { const poil = L.some(([, x]) => x.pile), loin = L.some(([, x]) => x.ecart != null && Math.abs(x.ecart) > 1.3); plateau.eclairage('viser', 8); B.roulement(); gains(1150); apres(900, () => { lumiere(); (P.length ? B.bon : B.faux)(); joie(P, '#FFD23F'); son.public(poil ? 'bravo' : 'applaudir', 0.7); plateau.public(P.length ? 'debout' : 'decu', 1, 3 / V); }); dit(poil ? REPLIQUES.pilePoil : loin ? REPLIQUES.pileLoin : REPLIQUES.bon, 1300, 1900); finir(4200, P); break; }
      case 'defile': { const exact = L.filter(([, x]) => x.pile).map(([id]) => id); plateau.eclairage('viser', 8); B.roulement(); gains(1500); apres(1150, () => { lumiere(); (exact.length || P.length ? B.bon : B.faux)(); joie(exact.length ? exact : P, '#37E39B'); son.public(exact.length ? 'bravo' : 'applaudir', 0.7); plateau.public(exact.length ? 'debout' : 'joie', 1, 3 / V); }); dit(exact.length ? REPLIQUES.defileBon : REPLIQUES.defileFaux, 1700, 1900); finir(4600, exact.length ? exact : P); break; }
      case 'vestiaire': lumiere(); gains(700); (bons.length ? B.bon : B.faux)(); joie(bons); for (const [id, x] of L) if (!x.ok && x.choix >= 0) plateau.secouer(id); else if (!x.ok) plateau.geste(id, 'doute'); son.public(bons.length ? 'bravo' : 'deception', 0.7); plateau.public(bons.length ? 'debout' : 'decu', 1, 3 / V); if (q.choix[r.bonne] && voix.connait('guz', `${q.choix[r.bonne].t} !`)) apres(300, () => { Promise.resolve(voix.dire('guz', `${q.choix[r.bonne].t} !`)).then((d) => plateau.parler('guz', d || 1.2)); }); dit(bons.length ? REPLIQUES.vestiaireBon : REPLIQUES.vestiaireFaux, 1950, 1900); finir(3800, bons); break;
      case 'soucoupe': {
        const pris = L.filter(([, x]) => x.pris).map(([id]) => id), fin = pris.length ? 1500 + 160 * pris.length : 500; B.ovniPasse(); lumiere(); if (pris.length) { son.public('rire', 0.9); plateau.public('joie', 1, 3 / V); }
        apres(fin, () => { plateau.plan('mur', { direct: true }); (bons.length ? B.bon : B.faux)(); joie(bons, '#7CFFB6'); son.public(bons.length ? 'bravo' : 'rire', 0.8); plateau.public('debout', 1, 3 / V); }); gains(fin + 700); { const parEve = pileOuFace(); dit(!pris.length ? (parEve ? REPLIQUES.eveSoucoupeVide : REPLIQUES.soucoupeVide) : parEve ? REPLIQUES.eveSoucoupe : bons.length ? REPLIQUES.soucoupeBon : REPLIQUES.soucoupeFaux, fin + 500, 1900, parEve ? EVE : 'Guz'); } finir(fin + 3400, bons.length ? bons : pris); break;
      }
      case 'derby': lumiere(); gains(900); (bons.length ? B.bon : B.faux)(); son.public('bravo', 0.9); plateau.public('delire', 1, 4 / V); joie(bons, '#FFD23F'); { const parEve = pileOuFace(0.35); dit(parEve ? REPLIQUES.eveDerby : seul ? (bons.length ? REPLIQUES.derbyMoi : REPLIQUES.derbyGuz) : REPLIQUES.derbyBon, 1000, 1900, parEve ? EVE : 'Guz'); } finir(4000, bons); break;
      default: {
        // les baratins tombent l'un après l'autre, la vraie réponse s'allume à la fin : mêmes moments que le tableau (tableaux2.js)
        const faux = q.choix.length - 1, t = 900 + faux * 850, M = L.filter(([, x]) => x.pieges).sort((x, y) => y[1].pieges - x[1].pieges); plateau.eclairage('viser', 9); for (let k = 0; k < faux; k++) apres(700 + 850 * k, () => { B.vote(k % 5); if (k > faux - 3) plateau.public('suspense', 1, 1); });
        apres(t, () => { lumiere(); (bons.length ? B.bon : B.faux)(); joie(bons); for (const [id] of M.slice(0, 1)) plateau.geste(id, 'rit'); son.public(M.length ? 'rire' : 'bravo', 0.8); plateau.public('debout', 1, 3 / V); }); gains(t + 600); dit(M.length ? REPLIQUES.baratinPiege : REPLIQUES.baratinBon, t + 900, 2200); finir(t + 3000, M.length ? [M[0][0]] : bons);
      }
    }
  }
  return { programmer, arreter, mur, statut, textes, sansBarre, fx, verdict };
}
