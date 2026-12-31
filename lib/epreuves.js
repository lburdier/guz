'use strict';
// GUZ — sept épreuves : Feu vert, Pile poil, Le Défilé, Le Vestiaire, Le Derby, Le Baratin et La Soucoupe.
// Chacune sait se préparer, régler ses horaires, recevoir les appuis des téléphones et compter les points. server.js s'occupe du reste (chronos, pause, diffusion).
// Les objets du Défilé et du Vestiaire : [identifiant de l'image dans /visuels/objets, au singulier, au pluriel]
const OBJETS = [
  ['oie', 'Un canard', 'canards'], ['cactus', 'Un cactus', 'cactus'], ['ananas', 'Un ananas', 'ananas'], ['tortue', 'Une tortue', 'tortues'], ['hibou', 'Un hibou', 'hiboux'], ['dinosaure', 'Un dinosaure', 'dinosaures'], ['requin', 'Un requin', 'requins'], ['pieuvre', 'Une pieuvre', 'pieuvres'], ['lapin', 'Un lapin', 'lapins'], ['baleine', 'Une baleine', 'baleines'],
  ['serpent', 'Un serpent', 'serpents'], ['astronaute', 'Un astronaute', 'astronautes'], ['bonhomme', 'Un bonhomme de neige', 'bonshommes de neige'], ['fusee', 'Une fusée', 'fusées'], ['soucoupe', 'Une soucoupe volante', 'soucoupes volantes'], ['toque', 'Une toque', 'toques'], ['cowboy', 'Un chapeau de cow-boy', 'chapeaux de cow-boy'], ['couronne', 'Une couronne', 'couronnes'], ['guitare_e', 'Une guitare', 'guitares'], ['radio', 'Une radio', 'radios'],
  ['manette', 'Une manette', 'manettes'], ['basket', 'Des baskets', 'paires de baskets'], ['botte', 'Une botte', 'bottes'], ['parapluie', 'Un parapluie', 'parapluies'], ['globe', 'Un globe', 'globes'], ['marteau', 'Un marteau', 'marteaux'], ['tournesol', 'Un tournesol', 'tournesols'], ['pain', 'Une baguette', 'baguettes'], ['fromage', 'Un fromage', 'fromages'], ['canette', 'Une canette', 'canettes'],
  ['yoyo', 'Un yoyo', 'yoyos'], ['crayon', 'Un crayon', 'crayons'], ['train', 'Un petit train', 'petits trains'], ['cassette', 'Une cassette', 'cassettes'], ['escarpin', 'Un escarpin', 'escarpins'], ['micro', 'Un micro', 'micros'], ['baudruche', 'Un chien en ballon', 'chiens en ballon'], ['lunettes', 'Des lunettes', 'paires de lunettes'], ['coupe', 'Une coupe', 'coupes'], ['diamant', 'Un diamant', 'diamants'],
];
// ceux qu'on confond de loin : pour que compter ne soit pas trop facile
const COUSINS = [['oie', 'lapin', 'bonhomme', 'toque'], ['requin', 'baleine', 'pieuvre'], ['tortue', 'dinosaure', 'serpent', 'cactus'], ['fusee', 'soucoupe', 'astronaute'], ['couronne', 'coupe', 'ananas', 'fromage'], ['basket', 'botte', 'escarpin'], ['radio', 'cassette', 'manette'], ['toque', 'cowboy', 'couronne'], ['hibou', 'oie', 'lapin'], ['canette', 'micro', 'crayon'], ['tournesol', 'ananas', 'yoyo'], ['globe', 'yoyo', 'diamant']];
const fiche = (id) => OBJETS.find((o) => o[0] === id), image = (id) => `/visuels/objets/${id}.webp`;

module.exports = (o) => {
  const { R, ms, hasard, choisir, melanger, formulation, connectes, joueur, gagner, perdre, erreurBanco, fx, oui, non, planifier, planifierMs, diffuser, jeu, cle, clore, tempsEcoule } = o;
  const entier = (a, b) => Math.floor(hasard(a, b + 1)), courant = (type) => { const e = jeu(), q = e.q; return q && q.epreuve === type && e.phase === 'question' ? q : null; }, tousOnt = (f) => connectes().every((j) => f(j.id));
  const refus = (j, q, now) => (j.gelJusqua > now ? 'Tu es gelé.' : now < q.ouvreA ? 'Trop tôt.' : null);
  /** les plus proches du but marquent le plus ; `seul` : on est jugé sur la précision */
  function auPlusPres(L, ecart, places, max, bonus, res) {
    const D = L.filter((j) => ecart(j) != null).map((j) => ({ j, e: Math.abs(ecart(j)) })).sort((a, b) => a.e - b.e), seul = L.length === 1; for (const j of L) res[j.id] = { choix: -1, ok: false, gain: 0 };
    D.forEach(({ j, e }, i) => { const pile = bonus.si(e), pts = (seul ? Math.round(60 * Math.max(0, 1 - e / max)) * 10 : places[i] || 20) + (pile ? bonus.pts : 0); res[j.id] = { choix: 0, ok: seul ? pts >= 350 : i === 0 || pile, gain: gagner(j, pts), rang: i + 1, pile }; }); return D;
  }

  const J = {
    // ------------------------------------------------------------ Feu vert : le premier à démarrer, sans caler
    feu: {
      creer(q) { return { ...q, coups: {}, texte: formulation('feu', ['Le pied sur la pédale, les yeux sur le feu.', 'Vert, vous appuyez. Pas vert, vous attendez.', 'Celui qui démarre avant, il cale. Prêts ?']) }; },
      caler(q) { q.vertA = q.ouvreA + ms(hasard(...R.feu.attente)); const w = (q.vertA - q.ouvreA) / ms(1); q.leurre = w > 2.6 && Math.random() < 0.6 ? { a: q.ouvreA + ms(hasard(0.9, w - 1.2)), d: ms(0.7), c: choisir(['bleu', 'rose', 'orange']) } : null; q.duree = q.vertA - q.ouvreA + ms(R.feu.texte); },
      publique: (q) => ({ vertA: q.vertA, leurre: q.leurre, coups: q.coups }),
      clore(q, L, res) {
        const seul = L.length === 1, D = L.filter((j) => q.coups[j.id] && !q.coups[j.id].cale).sort((a, b) => q.coups[a.id].ms - q.coups[b.id].ms); for (const j of L) { const c = q.coups[j.id]; res[j.id] = { choix: c ? 0 : -1, ok: false, gain: c && c.cale ? -perdre(j, R.feu.cale) : 0, cale: !!(c && c.cale), ms: c ? c.ms : null }; }
        D.forEach((j, i) => { const s = q.coups[j.id].ms / 1000, pts = seul ? R.feu.seul.find(([max]) => s <= max)[1] : (R.feu.places[i] || 30) + (s <= 0.25 ? R.feu.eclair : 0); Object.assign(res[j.id], { ok: seul ? pts >= 300 : i === 0, gain: gagner(j, pts), rang: i + 1 }); });
      },
    },
    // ------------------------------------------------------------ Pile poil : arrêter le chrono au bon moment, sans le voir
    pile: {
      creer(q, m) { return { ...q, cible: choisir(R.pile.cibles[(m.n || 0) % R.pile.cibles.length]), arrets: {}, texte: 'Arrêtez le chrono pile au bon moment', dite: formulation('pile', ['Arrêtez-vous pile au bon moment. L\'horloge, moi, je la cache.', 'Comptez dans votre tête. Et sans bouger les lèvres, on vous voit.', 'Fermez les yeux si vous voulez. De toute façon, il n\'y a plus rien à voir.']) }; },
      caler(q) { q.ouvreA += ms(1.7); q.departA = q.ouvreA; q.duree = ms(q.cible + R.pile.texte); },
      publique: (q, fini) => ({ cible: q.cible, departA: q.departA, cacheA: q.departA + ms(R.pile.visible), faits: Object.fromEntries(Object.keys(q.arrets).map((k) => [k, true])), arrets: fini ? q.arrets : undefined }),
      clore(q, L, res) { auPlusPres(L, (j) => (q.arrets[j.id] == null ? null : q.arrets[j.id]), R.pile.places, 1.4, { si: (e) => e <= 0.07, pts: R.pile.poil }, res); for (const j of L) res[j.id].ecart = q.arrets[j.id] ?? null; },
    },
    // ------------------------------------------------------------ Le Défilé : compter une seule sorte d'objets dans la cohue
    defile: {
      creer(q, m) {
        const n = Math.min(m.n || 0, 3), g = choisir(COUSINS), but = choisir(g), L = [but, ...melanger(g.filter((x) => x !== but)).slice(0, n > 1 ? 3 : 2)]; if (n > 0) L.push(choisir(OBJETS.filter((x) => !g.includes(x[0])))[0]); if (n > 2) L.push(choisir(OBJETS.filter((x) => !L.includes(x[0])))[0]);
        const total = [13, 19, 26, 34][n], bons = entier(Math.round(total * 0.24), Math.round(total * 0.5)), D = R.defile.spectacle[n], sortes = melanger([...Array(bons).fill(0), ...Array.from({ length: total - bons }, () => entier(1, L.length - 1))]), libre = [0, 0, 0];
        // chacun part à son tour, sur la voie qui est libre depuis le plus longtemps
        const passages = sortes.map((s, i) => { const v = libre.indexOf(Math.min(...libre)), voie = Math.random() < 0.3 ? entier(0, 2) : v, dure = hasard(2.5, 3.5) - 0.2 * n, d = Math.max((i / total) * (D - 3.1) + hasard(0, 0.25), libre[voie]); libre[voie] = d + 0.42; return [s, voie, Math.round(Math.min(d, D - 2.4) * 100) / 100, Math.round(dure * 100) / 100, Math.round(hasard(0, 6.28) * 10) / 10]; });
        return { ...q, objets: L, passages, valeur: bons, nombre: { min: 0, max: Math.max(20, Math.ceil(total / 10) * 10), pas: 1, unite: '' }, spectacle: D, texte: `Combien de ${fiche(but)[2]} ?`, dite: formulation('defile', ['Comptez bien ceux-là. Et seulement ceux-là.', 'Ça va défiler. Ouvrez l\'œil, et le bon.', 'Attention, il y a des intrus. Ne comptez pas n\'importe quoi.']) };
      },
      caler(q) { q.montreA = q.ouvreA + ms(1.6); q.ouvreA = q.montreA + ms(q.spectacle + 0.9); q.duree = ms(R.defile.texte); },
      publique: (q, fini) => ({ montreA: q.montreA, spectacle: q.spectacle, objets: q.objets, passages: q.passages, pluriel: fiche(q.objets[0])[2], total: fini ? q.valeur : undefined }),
      clore(q, L, res) { const e = jeu(); auPlusPres(L, (j) => (e.reponses[j.id] ? e.reponses[j.id].valeur - q.valeur : null), R.defile.places, 6, { si: (x) => x < 0.5, pts: R.defile.pile }, res); for (const j of L) res[j.id].valeur = e.reponses[j.id] ? e.reponses[j.id].valeur : null; return { valeur: q.valeur }; },
    },
    // ------------------------------------------------------------ Le Vestiaire : quelque chose a disparu de l'étagère
    vestiaire: {
      creer(q, m) {
        const n = Math.min(m.n || 0, 3), T = melanger(OBJETS), nb = R.vestiaire.objets[n], L = T.slice(0, nb).map((x) => x[0]), manque = choisir(L), restent = L.filter((x) => x !== manque), autres = [...melanger(restent).slice(0, n < 2 ? 1 : 2), ...T.slice(nb, nb + 3).map((x) => x[0])].slice(0, 3), choix = melanger([manque, ...autres]);
        return { ...q, objets: L, apres: n > 1 ? melanger(restent) : L.map((x) => (x === manque ? null : x)), manque, choix: choix.map((x) => ({ t: fiche(x)[1], i: image(x) })), bonne: choix.indexOf(manque), texte: 'Qu\'est-ce qui a disparu ?', dite: formulation('vestiaire', ['Regardez bien l\'étagère. Il va manquer quelque chose.', 'Photographiez tout ça avec vos yeux. Un objet va disparaître.', 'Quelqu\'un va se servir dans l\'étagère. Et ce n\'est pas moi. Enfin si.']) };
      },
      caler(q) { const m = jeu().manches[jeu().mancheIndex], n = Math.min(Math.max(0, (m ? m.n : 1) - 1), 3); q.montreA = q.ouvreA; q.rideauA = q.montreA + ms(R.vestiaire.montre[n]); q.ouvreA = q.rideauA + ms(1.7); q.duree = ms(R.vestiaire.texte); },
      publique: (q, fini) => ({ montreA: q.montreA, rideauA: q.rideauA, objets: q.objets, apres: q.apres, manque: fini ? q.manque : undefined }),
      clore(q, L, res) { const e = jeu(); for (const j of L) { const r = e.reponses[j.id], ok = !!r && r.choix === q.bonne; res[j.id] = { choix: r ? r.choix : -1, ok, gain: ok ? gagner(j, Math.round((R.vestiaire.gain + R.vestiaire.vitesse * Math.max(0, q.finA - r.t) / q.duree) / 10) * 10) : r ? -erreurBanco(j) : 0 }; } },
    },
    // ------------------------------------------------------------ Le Derby : un pied, l'autre pied, et le canard avance
    derby: {
      creer(q) { return { ...q, pas: {}, arrives: [], guz: connectes().length < 2 ? ms(R.derby.guz) : 0, texte: formulation('derby', ['Un pied, puis l\'autre. Et on ne pousse pas les canards.', 'En ligne ! Celui qui double le même pied trébuche.', 'Que le meilleur palmipède gagne.']) }; },
      caler(q) { q.ouvreA += ms(1.4); q.duree = ms(R.derby.texte); },
      publique: (q) => ({ but: R.derby.but, pas: Object.fromEntries(Object.entries(q.pas).map(([k, p]) => [k, p.n])), arrives: q.arrives, guz: q.guz }),
      clore(q, L, res) {
        const seul = L.length === 1, n = (j) => (q.pas[j.id] ? q.pas[j.id].n : 0), rang = (j) => { const i = q.arrives.indexOf(j.id); return i < 0 ? 99 : i; }, D = L.slice().sort((a, b) => rang(a) - rang(b) || n(b) - n(a));
        D.forEach((j, i) => { const p = q.pas[j.id], fini = q.arrives.includes(j.id), temps = p && p.fin ? (p.fin - q.ouvreA) / ms(1) : null, devant = seul && fini && p.fin - q.ouvreA < q.guz, pts = !p || p.n < 3 ? 0 : seul ? (devant ? 400 + Math.round(Math.min(20, (R.derby.guz - temps) * 8)) * 10 : fini ? 200 : 50) : R.derby.places[i] || 30; res[j.id] = { choix: p ? 0 : -1, ok: seul ? devant : i === 0 && pts > 0, gain: pts ? gagner(j, pts) : 0, rang: i + 1, temps, pas: n(j), arrive: fini }; });
      },
    },
    // ------------------------------------------------------------ Le Baratin : inventer une fausse réponse, et reconnaître la vraie
    baratin: {
      creer(q, m, base) { const tous = base, e = jeu(), libres = tous.filter((x) => !e.utilisees.has(x.id)), b = choisir(libres.length ? libres : tous); if (!b || connectes().length < 2) return null; e.utilisees.add(b.id); return { ...q, id: b.id, texte: b.q, info: b.info, fiche: b, ecrits: {}, etape: 'ecrire' }; },
      caler(q) { q.duree = ms(R.baratin.ecriture); },
      publique: (q, fini) => ({ etape: q.etape, ecrits: Object.fromEntries(Object.keys(q.ecrits).map((k) => [k, true])), auteurs: fini ? q.auteurs : undefined, votes: fini ? q.votes : undefined }),
      clore(q, L, res) {
        const e = jeu(), V = q.choix.map(() => []); for (const j of L) { const r = e.reponses[j.id]; if (r && V[r.choix]) V[r.choix].push(j.id); } q.votes = V;
        for (const j of L) { const r = e.reponses[j.id], ok = !!r && r.choix === q.bonne, pieges = q.auteurs.reduce((s, a, i) => s + (a.includes(j.id) ? V[i].length : 0), 0), pts = (ok ? R.baratin.vrai : 0) + pieges * R.baratin.piege; res[j.id] = { choix: r ? r.choix : -1, ok, pieges, gain: pts ? gagner(j, pts) : 0 }; }
      },
    },
  };

  // ------------------------------------------------------------ La Soucoupe : on marque tant qu'on est à découvert ; celui que le rayon attrape disparaît
  /** où en est quelqu'un : `c` caché, `d` depuis quand, `vu` le temps passé à découvert avant ça, `pris` l'heure de l'enlèvement */
  const abri = (q, id) => q.j[id] || (q.j[id] = { c: false, d: Math.max(q.ouvreA, Date.now()), vu: 0, pris: 0 });
  J.soucoupe = {
    creer(q, m) { return { ...q, passe: Math.min(m.n || 0, 2), j: {}, tirs: [], texte: formulation('soucoupe', ['Dehors, vous marquez. Sous le rayon, vous partez.', 'Planquez-vous avant le rayon, pas après.', 'Restez à découvert, mais gardez un œil en l\'air.']) }; },
    caler(q) {
      const S = R.soucoupe, L = connectes().map((j) => j.id), n = L.length, vus = Object.fromEntries(L.map((id) => [id, 0])), feintes = new Set(melanger([1, 2, 3, 4]).slice(0, q.passe ? 2 : 1)), T = []; q.j = {}; q.arriveA = q.ouvreA - ms(2.2); for (const id of L) q.j[id] = { c: false, d: q.ouvreA, vu: 0, pris: 0 };
      // elle vise des voisins, à tour de rôle ; de plus en plus vite, et parfois pour rien
      let t = 2.5, avant = -1; for (let k = 0; t < S.texte - 3.9; k++) {
        const large = n > 5 ? entier(2, 3) : n > 3 ? entier(1, 2) : 1, al = Math.max(0.66, 1.2 - 0.09 * k - 0.12 * q.passe), P = []; for (let i = 0; i + large <= n; i++) P.push({ i, v: L.slice(i, i + large).reduce((s, id) => s + vus[id], 0) / large + (i === avant && n > large ? 1.4 : 0) + Math.random() * 0.8 });
        P.sort((a, b) => a.v - b.v); avant = P[0].i; const qui = L.slice(avant, avant + large), f = feintes.has(k); if (!f) for (const id of qui) vus[id]++; T.push({ a: q.ouvreA + ms(t), al: ms(al), d: ms(S.rayon), qui, f }); t += S.rayon + 0.42 + Math.max(0.66, al - 0.09) + hasard(0, 0.4);
      }
      T.push({ a: q.ouvreA + ms(S.texte - 1.75), al: ms(1.15), d: ms(S.rayon), qui: L, f: false, tous: true }); q.tirs = T; q.duree = ms(S.texte); guetter(q);
    },
    publique: (q) => ({ arriveA: q.arriveA, tirs: q.tirs, j: q.j, parSeconde: R.soucoupe.parSeconde, bonus: R.soucoupe.bonus }),
    clore(q, L, res) {
      const S = R.soucoupe, fin = Math.min(Date.now(), q.finA), D = L.map((j) => { const p = abri(q, j.id); if (!p.pris && !p.c) { p.vu += Math.max(0, fin - p.d); p.d = fin; } const s = p.vu / ms(1), libre = !p.pris && s > S.texte * 0.3; return { j, p, s, libre, pts: Math.round(s * S.parSeconde / (p.pris ? 20 : 10)) * 10 + (libre ? S.bonus : 0) }; }).sort((a, b) => b.pts - a.pts);
      D.forEach(({ j, p, s, libre, pts }, i) => { res[j.id] = { choix: 0, ok: libre, gain: pts ? gagner(j, pts) : 0, rang: i + 1, pris: !!p.pris, vu: Math.round(s * 10) / 10, tenu: p.pris ? Math.round((p.pris - q.ouvreA) / ms(1) * 10) / 10 : null }; });
    },
  };
  let guet = null;
  /** quelqu'un est resté sous le rayon */
  function enlever(q, id, t) {
    const j = joueur(id), p = abri(q, id); if (!j || !j.connecte || p.pris) return; if (j.chance) { j.chance = false; fx('chance', { id }); return; }
    if (!p.c) p.vu += Math.max(0, t - p.d); p.c = false; p.d = t; p.pris = t; fx('enleve', { id, t, vu: p.vu }); if (tousOnt((x) => q.j[x] && q.j[x].pris)) planifier(2.6, clore);
  }
  /** le rayon regarde qui est là : une fois, un peu après s'être allumé, pour que le wifi ait le temps d'apporter les doigts posés à temps */
  function guetter(q) {
    clearInterval(guet); const de = Date.now(); guet = setInterval(() => {
      const e = jeu(), now = Date.now(); if (e.q !== q) { if (now - de > 3000) clearInterval(guet); return; } if (e.phase !== 'question') return clearInterval(guet); if (e.pause) return; let n = 0;
      for (const x of q.tirs) if (!x.vu && now >= x.a + ms(R.soucoupe.grace)) { x.vu = true; if (x.f) continue; for (const id of x.tous ? connectes().map((j) => j.id) : x.qui) { const p = abri(q, id); if (!p.pris && (!p.c || p.d > x.a + ms(R.soucoupe.marge))) { enlever(q, id, p.c ? p.d : now); n++; } } }
      if (n) diffuser();
    }, 40); if (guet.unref) guet.unref();
  }

  // ---------------------------------------------------------------- ce que les téléphones envoient ; `t` : l'instant où le doigt s'est posé
  const A = {
    cacher(j, m, t) {
      const q = courant('soucoupe'), now = Date.now(); if (!q) return non('Pas maintenant.'); const n = refus(j, q, now); if (n) return non(n); if (now > q.finA + ms(R.trajet)) return non('Trop tard.'); const p = abri(q, j.id); if (p.pris) return non('Tu es dans la soucoupe.');
      const v = !!m.v; if (v === p.c) return oui({ v, vu: p.vu, d: p.d }); const T = Math.max(p.d, Math.min(now, t)); if (!p.c) p.vu += T - p.d; p.c = v; p.d = T; fx('cache', { id: j.id, v, vu: p.vu, d: T });
      if (!v && q.tirs.some((x) => x.vu && !x.f && (x.tous || x.qui.includes(j.id)) && T < x.a + x.d - ms(0.05))) enlever(q, j.id, T);                       // sorti de sa cachette pendant que le rayon cherchait encore
      diffuser(); return oui({ v, vu: p.vu, d: p.d });
    },
    feu(j, m, t) {
      const q = courant('feu'), now = Date.now(); if (!q) return non('Pas maintenant.'); if (q.coups[j.id]) return non('Tu es déjà parti.'); const n = refus(j, q, now); if (n) return non(n);
      const cale = t < q.vertA; if (cale && j.chance) { j.chance = false; fx('chance', { id: j.id }); diffuser(); return oui({ rejoue: true }); }
      const c = q.coups[j.id] = { cale, ms: cale ? null : Math.max(1, Math.round((t - q.vertA) / ms(1) * 1000)) }; jeu().reponses[j.id] = { choix: 0, t }; fx('demarre', { id: j.id, ...c }); if (tousOnt((id) => q.coups[id])) planifier(1.5, clore); diffuser(); return oui(c);
    },
    stop(j, m, t) {
      const q = courant('pile'), now = Date.now(); if (!q) return non('Pas maintenant.'); if (q.arrets[j.id] != null) return non('C\'est déjà arrêté.'); const n = refus(j, q, now); if (n) return non(n); if (t < q.departA + ms(0.6)) return non('Attends un peu !');
      q.arrets[j.id] = Math.round(((t - q.departA) / ms(1) - q.cible) * 100) / 100; jeu().reponses[j.id] = { choix: 0, t }; fx('arret', { id: j.id }); if (tousOnt((id) => q.arrets[id] != null)) planifier(1.1, clore); diffuser(); return oui();
    },
    // le téléphone envoie le total de ses pas : si le wifi en perd un paquet, le suivant le rattrape
    pas(j, m) {
      const q = courant('derby'), now = Date.now(); if (!q) return non('Pas maintenant.'); const n = refus(j, q, now); if (n) return non(n); if (now > q.finA + ms(R.trajet)) return non('Trop tard.');
      const p = q.pas[j.id] || (q.pas[j.id] = { n: 0, c: 0, reserve: 4, r: now, fin: 0 }), total = Math.max(0, Math.round(Number(m.c) || 0)), veut = Math.max(0, Math.min(total, R.derby.but + 40) - p.c); if (p.fin) return oui({ n: p.n, fini: true });
      p.reserve = Math.min(16, p.reserve + (now - p.r) / ms(1) * R.derby.cadence); p.r = now; const k = Math.min(veut, Math.floor(p.reserve)); p.reserve -= k; p.c += k; p.n = Math.min(R.derby.but, p.n + k); if (k) fx('pas', { id: j.id, n: p.n });
      if (p.n < R.derby.but) return oui({ n: p.n }); p.fin = now; q.arrives.push(j.id); jeu().reponses[j.id] = { choix: 0, t: now }; fx('arrivee', { id: j.id, rang: q.arrives.length });
      if (tousOnt((id) => q.arrives.includes(id))) planifier(1.4, clore); else if (q.arrives.length === 1) planifierMs(Math.min(ms(5), q.finA - now), tempsEcoule); diffuser(); return oui({ n: p.n, fini: true });
    },
    ecrire(j, m) {
      const q = courant('baratin'); if (!q || q.etape !== 'ecrire') return non('Trop tard, on vote.'); const x = propre(m.x); if (x.length < 2) return non('Écris au moins un mot.');
      if (pareil(x, q.fiche.v)) return non('Aïe, c\'est la vraie réponse ! Garde-la pour toi, et invente autre chose.'); const neuf = !q.ecrits[j.id]; q.ecrits[j.id] = x; jeu().reponses[j.id] = { choix: 0, t: Date.now() }; if (neuf) fx('ecrit', { id: j.id });
      if (tousOnt((id) => q.ecrits[id])) planifier(0.9, ouvrirVote); diffuser(); return oui({ x });
    },
  };
  const propre = (s) => { const t = String(s || '').replace(/[<>\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().replace(/[.!…]+$/, '').slice(0, 46).trim(); return t ? t[0].toUpperCase() + t.slice(1) : ''; };
  const os = (s) => cle(String(s).toLowerCase().replace(/^(des?|du|la|le|les|un|une|l'|d'|en|a|à|au|aux)\s+/i, '').replace(/^(l'|d')/i, '')), pareil = (a, b) => { const x = os(a), y = os(b); return !!x && !!y && (x === y || (Math.min(x.length, y.length) > 4 && (x.includes(y) || y.includes(x)) && Math.abs(x.length - y.length) < 4)); };
  /** tout le monde a écrit (ou le temps est passé) : les inventions se mélangent à la vraie réponse */
  function ouvrirVote() {
    const e = jeu(), q = e.q; if (!q || q.etape !== 'ecrire' || e.phase !== 'question') return; const P = []; for (const [id, x] of Object.entries(q.ecrits)) { const d = P.find((p) => pareil(p.t, x)); if (d) d.a.push(id); else P.push({ t: x, a: [id] }); }
    for (const l of melanger(q.fiche.l)) if (P.length < Math.max(3, Math.min(5, connectes().length)) && !P.some((p) => pareil(p.t, l))) P.push({ t: propre(l), a: [] });
    const vrai = { t: propre(q.fiche.v), a: [] }, T = melanger([vrai, ...P]).slice(0, 10); if (!T.includes(vrai)) T[0] = vrai; q.choix = T.map((x) => ({ t: x.t })); q.auteurs = T.map((x) => x.a); q.bonne = T.indexOf(vrai); q.etape = 'vote'; e.reponses = {};
    const now = Date.now(); q.ouvreA = now + ms(1.6); q.duree = ms(R.baratin.texte); q.finA = q.finReelle = q.ouvreA + q.duree; planifierMs(q.finReelle - now + ms(R.trajet), tempsEcoule); fx('vote', {}); diffuser();
  }
  return {
    TYPES: Object.keys(J), A, ouvrirVote, a: (type) => !!J[type],
    creer: (type, base, m, contenu) => J[type].creer(base, m, contenu),
    /** les horaires de la question, à partir de q.ouvreA ; on les refait à la reprise d'une pause */
    caler: (q) => { J[q.epreuve].caler(q); q.finA = q.finReelle = q.ouvreA + q.duree; },
    publique: (q, fini) => ({ type: q.epreuve, ...J[q.epreuve].publique(q, fini) }),
    clore: (q, L, res) => J[q.epreuve].clore(q, L, res) || {},
    /** une pause au milieu d'une épreuve qui se regarde ou se chronomètre : on la rejoue depuis le début */
    aRejouer: (q, depuis) => (['feu', 'pile', 'soucoupe'].includes(q.epreuve) ? true : ['defile', 'vestiaire'].includes(q.epreuve) && depuis < q.ouvreA),
    rejouer(q, t) { if (q.epreuve === 'pile') { q.arrets = {}; jeu().reponses = {}; } if (q.epreuve === 'feu') { for (const [k, c] of Object.entries(q.coups)) if (!c.cale) delete q.coups[k]; } q.ouvreA = t + ms(1.2); J[q.epreuve].caler(q); q.finA = q.finReelle = q.ouvreA + q.duree; q.reprise = (q.reprise || 0) + 1; },
    /** peut-il voter pour ça ? */
    refusVote: (q, j, choix) => (q.epreuve !== 'baratin' ? null : q.etape !== 'vote' ? 'Pas encore, on invente.' : (q.auteurs[choix] || []).includes(j.id) ? 'Ça, c\'est ton baratin ! Choisis une autre réponse.' : null),
    OBJETS,
  };
};
module.exports.OBJETS = OBJETS;
