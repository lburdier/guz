// GUZ — l'essai : chaque mini-jeu, joué pour de faux, avec les vrais écrans.
// À la télé, un doigt montre le geste sur un vrai téléphone pendant qu'Ève explique. Sur le téléphone, chacun peut essayer en même temps.
// Rien ne part au PC et rien ne compte : ce fichier fabrique un faux état de partie, le même que celui du serveur.
const OBJ = (id) => `/visuels/objets/${id}.webp`, arrondi = (x, n = 10) => Math.round(x / n) * n;

/** etapes : ce qu'on lit ; marques : quand chaque étape s'allume ; periode : la durée d'un exemple ; script : ce que fait le doigt, en secondes */
export const TUTOS = {
  chrono: { periode: 8.4, marques: [0, 1.6, 4.0], etapes: ['La question est à la télé.', 'Touche ta réponse sur ton téléphone.', 'Plus tu vas vite, plus tu marques. Une erreur ne coûte rien.'], script: [[2.6, 'tape', '.rep-A']] },
  roquette: { periode: 12.4, marques: [0, 2.0, 7.4], etapes: ['Tu as deux vies : les cœurs, en haut de ton téléphone.', 'La roquette est sur toi ? Réponds juste, et envoie-la à quelqu\'un.', 'Si elle explose sur toi, tu perds un cœur et 200 points.'], script: [[3.0, 'tape', '.rep-B'], [4.9, 'tape', '.victime']] },
  tomates: { periode: 10.6, marques: [0, 2.9, 5.0], etapes: ['Tu connais la réponse ? Buzze avant les autres.', 'Réponds. Si c\'est faux, la tomate est pour toi.', 'Si c\'est juste, tu choisis qui la reçoit.'], script: [[2.0, 'tape', '.buzz-choisi'], [3.9, 'tape', '.rep-C'], [5.9, 'tape', '.victime']] },
  battle: { periode: 12.6, marques: [0, 3.4, 7.2], etapes: ['Tes points sont devenus ton énergie.', 'Chaque erreur t\'en fait perdre, de plus en plus.', 'À zéro, tu as une dernière chance. Le dernier debout a gagné.'], script: [[2.5, 'tape', '.rep-D'], [8.2, 'tape', '.rep-A']] },
  vraifaux: { periode: 8.4, marques: [0, 1.8, 4.3], etapes: ['Guz affirme quelque chose.', 'Touche Vrai ou Faux, le plus vite possible.', 'Une erreur coûte 100 points. Dans le doute, ne touche à rien.'], script: [[2.8, 'tape', '.rep-B']] },
  image: { periode: 10.6, marques: [0, 2.6, 6.6], etapes: ['L\'image est floue. Elle devient nette petit à petit.', 'Dès que tu la reconnais, touche ta réponse.', 'Plus tu réponds tôt, plus tu marques.'], script: [[5.4, 'tape', '.rep-C']] },
  nombre: { periode: 10.6, marques: [0, 1.8, 6.6], etapes: ['On te demande un nombre.', 'Fais glisser le curseur, puis valide.', 'Le plus proche gagne. Pile dessus, c\'est 300 points de plus.'], script: [[2.2, 'glisse', '#curseur', 30], [5.4, 'tape', '[data-a="estimer"]']] },
  mise: { periode: 11, marques: [0, 3.6, 7.6], etapes: ['Mise des points avant de voir la question.', 'Bonne réponse : tu gagnes ta mise.', 'Mauvaise réponse : tu la perds.'], script: [[1.8, 'tape', '.jeton:nth-child(3)'], [5.6, 'tape', '.rep-B']] },
  ballon: { periode: 10.6, marques: [0, 3.0, 6.4], etapes: ['Tapote l\'écran : ton ballon gonfle.', 'Arrête-toi avant qu\'il éclate. Personne ne sait quand.', 'Le plus gros ballon gagne. Éclaté, c\'est zéro.'], script: [[1.4, 'mitraille', '.pompe', 3.4]] },
  echo: { periode: 11, marques: [0, 3.6, 7.0], etapes: ['Des couleurs s\'allument à la télé. Retiens l\'ordre.', 'Refais le même ordre sur ton téléphone.', 'À chaque tour, il y en a une de plus.'], script: [[4.3, 'tape', '[data-i="0"]'], [5.1, 'tape', '[data-i="2"]'], [5.9, 'tape', '[data-i="1"]']] },
  dessin: { periode: 13.4, marques: [0, 7.0, 10.0], etapes: ['L\'un de vous dessine un mot avec son doigt.', 'Les autres regardent la télé, et devinent.', 'Plus tu trouves vite, plus tu marques.'], script: [[1.2, 'dessine', '.feuille-tel'], [8.8, 'tape', '.rep-B']] },
  quidenous: { periode: 9.4, marques: [0, 1.8, 4.6], etapes: ['Une question sur vous : qui de nous ?', 'Vote pour quelqu\'un. Tu peux voter pour toi.', 'Si tu votes comme la majorité, tu gagnes 300 points.'], script: [[2.9, 'tape', '.votes .victime:last-child']] },
  feu: { periode: 8.8, marques: [0, 3.7, 5.6], etapes: ['Ton écran est rouge : n\'y touche pas.', 'Il passe au vert : appuie, vite !', 'Trop tôt, tu cales : moins 100 points.'], script: [[3.75, 'tape', '.feu-tel']] },
  pile: { periode: 10.8, marques: [0, 3.4, 7.4], etapes: ['Le chrono part, puis il se cache.', 'Compte dans ta tête, et appuie sur Stop à cinq secondes.', 'Le plus près du but marque le plus.'], script: [[6.28, 'tape', '.stop']] },
  defile: { periode: 12.6, marques: [0, 1.9, 6.6], etapes: ['On te dit quoi compter. Ici, les canards.', 'Tout défile à la télé. Compte seulement les canards.', 'Donne ton nombre sur le téléphone.'], script: [[7.2, 'glisse', '#curseur', 4], [9.0, 'tape', '[data-a="estimer"]']] },
  vestiaire: { periode: 11.4, marques: [0, 3.4, 5.6], etapes: ['Retiens les objets de l\'étagère.', 'Le rideau tombe, et un objet disparaît.', 'Touche celui qui manque.'], script: [[6.7, 'tape', '.objets .rep-B']] },
  derby: { periode: 9.8, marques: [0, 2.0, 5.6], etapes: ['Ton canard avance quand tu tapes ses pattes.', 'Une patte, puis l\'autre, le plus vite possible.', 'Deux fois la même patte, et il trébuche.'], script: [[1.3, 'pattes', '.pattes', 4.6]] },
  baratin: { periode: 14.6, marques: [0, 6.6, 10.6], etapes: ['Une question bizarre : invente une fausse réponse.', 'Ensuite, vote pour celle que tu crois vraie.', 'La trouver rapporte 400 points. Piéger quelqu\'un, 200.'], script: [[1.4, 'ecrit', '#baratin', 'Une fourchette'], [4.6, 'tape', '[data-p="baratiner"]'], [9.2, 'tape', '.baratins [data-choix="2"]']] },
  atout: { periode: 11, marques: [0, 3.2, 7.4], etapes: ['Chacun a un atout, en bas de son téléphone.', 'Quand il clignote, c\'est le bon moment : touche-le.', 'Il revient toutes les trois manches. Alors, sers-t\'en !'], script: [[3.6, 'tape', '.atout'], [5.6, 'tape', '.victime']] },
  soucoupe: { periode: 11.4, marques: [0, 3.0, 7.0], etapes: ['Ne touche à rien : tu es dehors, et tu marques.', 'La soucoupe vise ? Pose ton doigt, et garde-le : tu te caches.', 'Attrapé par le rayon, tu perds la moitié.'], script: [[3.7, 'garde', '.abri', 2.1]] },
};
// un petit cactus, trait par trait : [couleur, épaisseur, points]
export const CACTUS = [[4, 2, 500, 640, 500, 420, 500, 210], [4, 2, 500, 430, 420, 430, 360, 430, 360, 360, 360, 300], [4, 2, 500, 500, 580, 500, 640, 500, 640, 420, 640, 350], [2, 1, 380, 640, 500, 640, 620, 640, 580, 730, 420, 730, 380, 640]];

/**
 * reel() : le vrai état de la partie (pour les noms, les personnages et les couleurs) ; moi() : qui tient le téléphone montré ;
 * surTrait(trait) : un coup de crayon, pour la feuille de la télé
 */
export function creerEssai({ reel, moi, maintenant, surTrait = () => {} }) {
  let S = null, uid = 900000000;
  const res = (choix, ok, gain, plus = {}) => ({ choix, ok, gain, ...plus });
  function joueurs() {
    const e = reel(), id = moi(), L = e.joueurs.filter((j) => j.connecte !== false || j.id === id), m = L.find((j) => j.id === id) || L[0], J = [m, ...L.filter((j) => j !== m)].filter(Boolean).slice(0, 5).map((j) => ({ ...j, connecte: true, score: 0, atout: true, gel: 0, bazar: false, caches: [], double: false, banco: false, bouclier: false, chance: false, miroir: false, espion: false, energie: null, elimine: false, sauve: false, etoiles: 0, verrou: false }));
    if (J.length < 2) J.push({ ...J[0], id: '_guz', nom: 'Guz', couleur: (J[0].couleur + 3) % 8, creation: null, images: [], perso: J[0].perso === 'patrick' ? 'regis' : 'patrick' }); return J;
  }
  const poser = (x) => { S.e = { ...S.e, ...x }; S.n++; }, apres = (sec, fn) => { S.file.push({ a: maintenant() + sec * 1000, fn }); S.file.sort((a, b) => a.a - b.a); };
  const fait = (id) => poser({ repondu: { ...S.e.repondu, [id]: true } }), autres = () => S.J.slice(1), autre = () => S.J[1];
  const question = (x, duree = 8, avance = 0.9) => { const t = S.t0; return { uid: ++uid, n: 1, total: 5, type: 'texte', texte: '', choix: [], image: null, theme: null, audio: null, extrait: 20, morceau: null, ouvreA: t + avance * 1000, finA: t + (avance + duree) * 1000, duree: duree * 1000, ...x }; };
  const qcm = (texte, choix, bonne, image, duree, avance) => { S.bonne = bonne; return question({ texte, choix: choix.map((t) => ({ t })), image }, duree, avance); };
  const verdict = (resultats, plus = {}) => poser({ phase: 'resultat', resultat: { bonne: S.bonne ?? -1, resultats, info: '', duree: 4000, ...plus } });
  const change = (id, x) => { S.J = S.J.map((j) => (j.id === id ? { ...j, ...x } : j)); poser({ joueurs: S.J }); };
  const vite = (t) => { const q = S.e.question; return Math.max(0, Math.min(1, (q.finA - t) / q.duree)); };
  const ep = (x) => poser({ question: { ...S.e.question, epreuve: { ...S.e.question.epreuve, ...x } } });
  /** les autres répondent aussi : on les voit à la télé */
  const suivent = (de, pas = 0.5) => autres().forEach((j, i) => apres(de + pas * i, () => { if (S.e.phase === 'question') fait(j.id); }));

  // ---------------------------------------------------------------- comment commence chaque exemple, et ce qui se passe quand on touche l'écran
  const J_ = {
    chrono: { creer() { poser({ question: qcm('Combien de pattes a une araignée ?', ['Huit', 'Six', 'Dix', 'Quatre'], 0, '/visuels/animaux.jpg') }); suivent(2.6, 0.7); }, repondre(c, t) { const ok = c === 0, g = ok ? arrondi(500 + 500 * vite(t)) : 0; apres(0.9, () => { const R = { [S.moi]: res(c, ok, g) }; autres().forEach((j, i) => { R[j.id] = res(i % 2 ? 1 : 0, !(i % 2), i % 2 ? 0 : 640 - 60 * i); }); verdict(R); }); } },
    vraifaux: { creer() { poser({ question: qcm('Un poisson rouge peut rugir.', ['Vrai', 'Faux'], 1, '/visuels/animaux.jpg', 7) }); suivent(2.6, 0.7); }, repondre(c) { const ok = c === S.bonne; apres(0.9, () => { const R = { [S.moi]: res(c, ok, ok ? 340 : -100) }; autres().forEach((j, i) => { R[j.id] = res(i % 2 ? 1 : 0, !!(i % 2), i % 2 ? 300 : -100); }); verdict(R); }); } },
    image: { creer() { poser({ question: qcm('Qu\'est-ce que c\'est ?', ['Un château', 'Un bateau', 'La tour Eiffel', 'Un phare'], 2, '/visuels/france.jpg', 9) }); suivent(5.2, 0.9); }, repondre(c, t) { const ok = c === S.bonne, g = ok ? arrondi(300 + 700 * vite(t)) : 0; apres(0.9, () => { const R = { [S.moi]: res(c, ok, g) }; autres().forEach((j, i) => { R[j.id] = res(2, true, 420 - 60 * i); }); verdict(R); }); } },
    nombre: { creer() { poser({ question: question({ texte: 'Combien de dents a un adulte ?', image: '/visuels/corps-humain.jpg', nombre: { min: 0, max: 60, pas: 1, unite: '' } }, 9) }); suivent(3.4, 0.8); }, estimer(v) { const V = { [S.moi]: v }; autres().forEach((j, i) => { V[j.id] = [20, 40, 26, 50][i % 4]; }); apres(0.9, () => { const L = Object.entries(V).sort((a, b) => Math.abs(a[1] - 32) - Math.abs(b[1] - 32)), R = {}; L.forEach(([id, x], i) => { const p = x === 32; R[id] = res(0, i === 0 || p, [800, 500, 300, 150, 0][i] + (p ? 300 : 0), { valeur: x, rang: i + 1, pile: p }); }); verdict(R, { nombre: true, valeur: 32 }); }); } },
    mise: {
      creer() { poser({ phase: 'mise', question: null, finMiseA: S.t0 + 7000, mises: {}, tapisFaits: [] }); S.J = S.J.map((j) => ({ ...j, score: 800 })); poser({ joueurs: S.J }); autres().forEach((j, i) => apres(1.2 + 0.5 * i, () => poser({ mises: { ...S.e.mises, [j.id]: true } }))); },
      miser(v) { S.mise = v === 'tapis' ? 800 : v; poser({ mises: { ...S.e.mises, [S.moi]: true } }); apres(1.1, () => { S.t0 = maintenant(); S.e.repondu = {}; poser({ phase: 'question', question: qcm('Quelle est la capitale de l\'Italie ?', ['Milan', 'Rome', 'Venise', 'Naples'], 1, '/visuels/capitales.jpg', 6, 0.5) }); suivent(1.4, 0.5); }); },
      repondre(c) { const ok = c === 1; apres(0.8, () => { const R = { [S.moi]: res(c, ok, ok ? S.mise : -S.mise, { mise: S.mise }) }; autres().forEach((j, i) => { R[j.id] = res(i % 2 ? 1 : 0, !!(i % 2), i % 2 ? 250 : -100, { mise: i % 2 ? 250 : 100 }); }); verdict(R, { mise: true }); }); },
    },
    tomates: {
      creer() { poser({ question: qcm('Quel fromage est plein de trous ?', ['Le camembert', 'Le roquefort', 'L\'emmental', 'Le brie'], 2, '/visuels/recettes.jpg', 9) }); },
      buzz() { poser({ phase: 'reponseBuzz', buzzeurId: S.moi, finReponseA: maintenant() + 7000 }); },
      repondre(c) { if (c !== 2) { apres(0.3, () => verdict({ [S.moi]: res(c, false, -100, { rate: true }) })); return; } poser({ phase: 'cible', buzzeurId: null, cible: { id: S.moi, raison: 'tomate', finA: maintenant() + 7000, gain: 500 } }); },
      cibler(id) { verdict({ [S.moi]: res(2, true, 500), [id]: res(-1, false, -200, { tomate: true }) }, { gagnantId: S.moi, cibleId: id }); },
    },
    roquette: {
      creer() { S.vies = Object.fromEntries(S.J.map((j) => [j.id, 2])); poser({ porteurId: S.moi, manche: { ...S.e.manche, fusees: 3, vies: S.vies, viesMax: 2 }, question: qcm('Quel animal miaule ?', ['Le chien', 'Le chat', 'La vache', 'Le coq'], 1, '/visuels/animaux.jpg', 9) }); },
      repondre(c) { if (c !== 1) { const R = { [S.moi]: res(c, false, 0) }; verdict(R, { court: true }); return; } poser({ phase: 'cible', cible: { id: S.moi, raison: 'roquette', finA: maintenant() + 7000, gain: 50 } }); },
      cibler(id) {
        poser({ phase: 'transfert', cible: null, porteurId: id, transfert: { de: S.moi, a: id } });
        apres(1.7, () => { S.t0 = maintenant(); poser({ phase: 'question', transfert: null, question: qcm('Combien font trois fois trois ?', ['Six', 'Neuf', 'Douze', 'Trois'], 1, '/visuels/question.jpg', 8, 0.4) }); });
        apres(3.4, () => { S.vies = { ...S.vies, [id]: 1 }; poser({ phase: 'boom', boom: { victimeId: id, malus: 200, protege: false, vies: 1, bonne: 1 }, manche: { ...S.e.manche, fusees: 2, vies: S.vies } }); });
      },
    },
    battle: {
      creer() { S.J = S.J.map((j, i) => ({ ...j, energie: [100, 88, 80, 76, 72][i] })); S.manche2 = false; poser({ joueurs: S.J, manche: { ...S.e.manche, enjeu: 15 }, question: qcm('Dans quel pays se trouve Barcelone ?', ['Italie', 'Portugal', 'Mexique', 'Espagne'], 3, '/visuels/capitales.jpg', 8) }); suivent(2.2, 0.6); },
      repondre(c) {
        const ok = c === S.bonne, k = S.manche2; apres(0.8, () => {
          const R = {}; S.J.forEach((j, i) => { const mien = j.id === S.moi, b = mien ? ok : k ? i % 2 === 0 : i % 2 === 1, g = b ? (mien ? 6 : 0) : -(k ? 18 : 15); R[j.id] = res(mien ? c : 0, b, mien && b && j.energie === 100 ? 0 : g, { rapide: mien && b, avant: j.energie }); }); S.J = S.J.map((j) => ({ ...j, energie: Math.max(0, Math.min(100, j.energie + R[j.id].gain)) })); poser({ joueurs: S.J }); verdict(R, { battle: true });
          if (!k) apres(3.0, () => { S.manche2 = true; S.t0 = maintenant(); S.e.repondu = {}; poser({ phase: 'question', resultat: null, manche: { ...S.e.manche, enjeu: 18 }, question: { ...qcm('Combien de jours compte le mois de février, d\'habitude ?', ['28', '30', '31', '27'], 0, '/visuels/culture-generale.jpg', 8, 0.5), n: 2 } }); suivent(1.6, 0.6); });
        });
      },
    },
    ballon: {
      creer() { S.coups = 0; poser({ question: question({ texte: 'Gonflez ! Mais pas trop.', epreuve: { type: 'ballon', ballons: {}, fuite: 1.5, repos: 700, max: 44, tendu: 22, limite: undefined } }, 6.2) }); apres(7.1, () => J_.ballon.fin()); },
      pompe(c) { const q = S.e.question; if (S.coups >= 30) return { ok: false, creve: true }; S.coups = Math.min(30, c); const creve = S.coups >= 30; q.epreuve.ballons = { ...q.epreuve.ballons, [S.moi]: { n: S.coups, t: maintenant(), creve, c: S.coups } }; S.n++; return creve ? { ok: true, creve: true } : { ok: true, n: S.coups }; },
      fin() { if (S.e.phase !== 'question') return; const n = S.coups >= 30 ? 0 : S.coups, R = { [S.moi]: res(0, n >= 18, n ? n * 20 + (n >= 18 ? 250 : 0) : 0, { taille: n, creve: S.coups >= 30, gros: n >= 18 }) }; autres().forEach((j, i) => { R[j.id] = res(0, n < 18 && !i, i % 2 ? 0 : 360, { taille: i % 2 ? 0 : 18, creve: !!(i % 2), gros: n < 18 && !i }); }); ep({ limite: 30 }); verdict(R, { epreuve: 'ballon' }); },
    },
    echo: {
      creer() { const t = S.t0, suite = [0, 2, 1]; poser({ question: { ...question({ texte: 'Regardez, écoutez, et refaites pareil.', epreuve: { type: 'echo', suite, montreA: t + 1200, pas: 740, faits: {}, rates: {} } }, 8), ouvreA: t + 3700, finA: t + 11000, duree: 7300 } }); autres().forEach((j, i) => [1, 2, 3].forEach((k) => apres(4.2 + 0.6 * k + 0.25 * i, () => S.e.phase === 'question' && ep({ faits: { ...S.e.question.epreuve.faits, [j.id]: k } })))); },
      note(i) { const E = S.e.question.epreuve, n = E.faits[S.moi] || 0, juste = E.suite[n] === i, fini = !juste || n + 1 >= 3; if (juste) ep({ faits: { ...E.faits, [S.moi]: n + 1 } }); else ep({ rates: { ...E.rates, [S.moi]: true } }); if (fini) { fait(S.moi); apres(1.0, () => { const R = { [S.moi]: res(0, juste, juste ? 560 : n * 40, { notes: juste ? 3 : n }) }; autres().forEach((j) => { R[j.id] = res(0, true, 470, { notes: 3 }); }); verdict(R, { epreuve: 'echo' }); }); } return { ok: true, juste, n: juste ? n + 1 : n, fini }; },
    },
    dessin: {
      creer() { const t = S.t0; poser({ question: { ...question({ texte: `Qu'est-ce que ${S.J[0].nom} dessine ?`, epreuve: { type: 'dessin', artiste: S.moi, debutA: t } }, 30, 20) } }); apres(6.9, () => J_.dessin.deviner()); },
      mot: () => ({ ok: true, mot: 'Un cactus', change: false }), trait(x) { surTrait(x); return { ok: true }; },
      deviner() { const a = autre(); S.t0 = maintenant(); poser({ repondu: {}, question: { ...qcm(`Qu'est-ce que ${a.nom} dessine ?`, ['Une fourchette', 'Un cactus', 'Un peigne', 'Une main'], 1, null, 6, 0.4), epreuve: { type: 'dessin', artiste: a.id, debutA: S.t0 } } }); },
      repondre(c) { const ok = c === 1; apres(0.8, () => { ep({ mot: 'Un cactus' }); verdict({ [S.moi]: res(c, ok, ok ? 640 : 0), [autre().id]: res(0, ok, ok ? 200 : 0, { artiste: true, trouve: ok ? 1 : 0 }) }, { epreuve: 'dessin' }); }); },
    },
    quidenous: {
      creer() { const J = S.J; S.bonne = -1; poser({ question: question({ texte: 'Qui de nous arrive toujours en retard ?', choix: J.map((j) => ({ t: j.nom })), epreuve: { type: 'quidenous', qui: J.map((j) => j.id) } }, 9) }); suivent(1.8, 0.5); },
      repondre(c) { const E = S.e.question.epreuve, v = E.qui.length - 1, V = Object.fromEntries(E.qui.map((id) => [id, []])); V[E.qui[c]].push(S.moi); autres().forEach((j) => V[E.qui[v]].push(j.id)); apres(0.9, () => { ep({ votes: V, elus: [E.qui[v]] }); const R = {}; S.J.forEach((j) => { const k = j.id === S.moi ? c : v, elu = j.id === E.qui[v]; R[j.id] = res(k, k === v, (k === v ? 300 : 0) + (elu ? 150 : 0), { elu }); }); verdict(R, { epreuve: 'quidenous' }); }); },
    },
    feu: {
      creer() { const t = S.t0; poser({ question: { ...question({ texte: 'Vert, vous appuyez. Pas vert, vous attendez.', epreuve: { type: 'feu', vertA: t + 3900, leurre: null, coups: {} } }, 6), ouvreA: t + 800, finA: t + 6900, duree: 6100 } }); autres().forEach((j, i) => apres(4.45 + 0.2 * i, () => S.e.phase === 'question' && ep({ coups: { ...S.e.question.epreuve.coups, [j.id]: { cale: false, ms: 420 + 130 * i } } }))); apres(6.9, () => J_.feu.fin()); },
      feu(_, t) { const E = S.e.question.epreuve, cale = t < E.vertA, c = { cale, ms: cale ? null : Math.max(90, Math.round(t - E.vertA)) }; ep({ coups: { ...E.coups, [S.moi]: c } }); apres(cale ? 1.2 : 1.5, () => J_.feu.fin()); return { ok: true, ...c }; },
      fin() { if (S.e.phase !== 'question') return; const C = S.e.question.epreuve.coups, L = Object.entries(C).filter(([, c]) => !c.cale).sort((a, b) => a[1].ms - b[1].ms), R = {}; for (const j of S.J) { const c = C[j.id], r = L.findIndex(([id]) => id === j.id) + 1; R[j.id] = res(c ? 0 : -1, r === 1, c && c.cale ? -100 : r ? [400, 300, 200, 150, 100][r - 1] : 0, { cale: !!(c && c.cale), ms: c ? c.ms : null, rang: r || undefined }); } verdict(R, { epreuve: 'feu' }); },
    },
    pile: {
      creer() { const t = S.t0; poser({ question: { ...question({ texte: 'Arrêtez le chrono pile au bon moment', epreuve: { type: 'pile', cible: 5, departA: t + 1300, cacheA: t + 3300, faits: {} } }, 9), ouvreA: t + 1300, finA: t + 10000, duree: 8700 } }); autres().forEach((j, i) => apres(6.0 + 0.5 * i, () => S.e.phase === 'question' && ep({ faits: { ...S.e.question.epreuve.faits, [j.id]: true } }))); },
      stop(_, t) { const E = S.e.question.epreuve, e0 = Math.round((t - E.departA) / 10 - 500) / 100, D = [[S.moi, e0], ...autres().map((j, i) => [j.id, [-0.62, 0.85, 1.2, -1.1][i % 4]])].sort((a, b) => Math.abs(a[1]) - Math.abs(b[1])); ep({ faits: { ...E.faits, [S.moi]: true } }); apres(1.1, () => { const R = {}; D.forEach(([id, v], i) => { const p = Math.abs(v) <= 0.07; R[id] = res(0, !i || p, [500, 300, 200, 100, 60][i] + (p ? 300 : 0), { rang: i + 1, pile: p, ecart: v }); }); ep({ arrets: Object.fromEntries(D) }); verdict(R, { epreuve: 'pile' }); }); return { ok: true }; },
    },
    defile: {
      creer() { const t = S.t0, P = [[0, 1, 0, 2.3, 0], [1, 0, 0.3, 2.4, 1], [0, 2, 0.8, 2.3, 2], [2, 1, 1.1, 2.5, 3], [0, 0, 1.5, 2.4, 4], [1, 2, 1.9, 2.3, 5], [0, 1, 2.3, 2.2, 6], [2, 0, 2.5, 2.1, 1]]; poser({ question: { ...question({ texte: 'Combien de canards ?', nombre: { min: 0, max: 20, pas: 1, unite: '' }, epreuve: { type: 'defile', montreA: t + 1900, spectacle: 4.4, objets: ['oie', 'lapin', 'bonhomme'], passages: P, pluriel: 'canards' } }, 6), ouvreA: t + 6700, finA: t + 12400, duree: 5700 } }); suivent(8.2, 0.6); },
      estimer(v) { apres(0.9, () => { const L = [[S.moi, v], ...autres().map((j, i) => [j.id, [5, 3, 6, 2][i % 4]])].sort((a, b) => Math.abs(a[1] - 4) - Math.abs(b[1] - 4)), R = {}; L.forEach(([id, x], i) => { R[id] = res(0, !i, [500, 300, 200, 100, 60][i] + (x === 4 ? 300 : 0), { valeur: x, rang: i + 1, pile: x === 4 }); }); ep({ total: 4 }); verdict(R, { epreuve: 'defile', valeur: 4 }); }); },
    },
    vestiaire: {
      creer() { const t = S.t0, O = ['cactus', 'couronne', 'manette', 'fromage']; S.bonne = 1; poser({ question: { ...question({ texte: 'Qu\'est-ce qui a disparu ?', choix: [['cactus', 'Un cactus'], ['manette', 'Une manette'], ['hibou', 'Un hibou'], ['yoyo', 'Un yoyo']].map(([i, n]) => ({ t: n, i: OBJ(i) })), epreuve: { type: 'vestiaire', montreA: t + 500, rideauA: t + 3600, objets: O, apres: ['cactus', 'couronne', null, 'fromage'] } }, 6), ouvreA: t + 5300, finA: t + 11000, duree: 5700 } }); suivent(6.9, 0.5); },
      repondre(c, t) { const ok = c === 1; apres(0.8, () => { ep({ manque: 'manette' }); const R = { [S.moi]: res(c, ok, ok ? arrondi(300 + 500 * vite(t)) : 0) }; autres().forEach((j, i) => { R[j.id] = res(i % 2 ? 1 : 0, !!(i % 2), i % 2 ? 480 : 0); }); verdict(R, { epreuve: 'vestiaire' }); }); },
    },
    derby: {
      creer() { poser({ question: question({ texte: 'Un pied, puis l\'autre.', epreuve: { type: 'derby', but: 26, pas: {}, arrives: [], guz: 0 } }, 8) }); for (let k = 1; k <= 20; k++) apres(1 + 0.3 * k, () => S.e.phase === 'question' && ep({ pas: { ...S.e.question.epreuve.pas, ...Object.fromEntries(autres().map((j, i) => [j.id, Math.min(25, Math.round(k * (1.15 - 0.14 * i)))])) } })); apres(8.2, () => J_.derby.fin()); },
      pas(c) { const E = S.e.question.epreuve, n = Math.min(26, c), fini = n >= 26; ep({ pas: { ...E.pas, [S.moi]: n }, arrives: fini && !E.arrives.includes(S.moi) ? [...E.arrives, S.moi] : E.arrives }); if (fini && !E.arrives.includes(S.moi)) { S.arrive = (maintenant() - S.e.question.ouvreA) / 1000; apres(1.2, () => J_.derby.fin()); } return { ok: true, n, fini }; },
      fin() { if (S.e.phase !== 'question') return; const E = S.e.question.epreuve, L = S.J.slice().sort((a, b) => (E.pas[b.id] || 0) - (E.pas[a.id] || 0)), R = {}; L.forEach((j, i) => { const f = E.arrives.includes(j.id); R[j.id] = res(0, !i, [900, 650, 450, 300, 200][i], { rang: i + 1, pas: E.pas[j.id] || 0, arrive: f, temps: f ? S.arrive || 6 : null }); }); verdict(R, { epreuve: 'derby' }); },
    },
    baratin: {
      creer() { S.bonne = 2; poser({ question: question({ texte: 'En 1882, un Américain invente un piège à souris. Avec quoi dedans ?', epreuve: { type: 'baratin', etape: 'ecrire', ecrits: {} } }, 14, 0.3) }); autres().forEach((j, i) => apres(2.4 + 0.6 * i, () => S.e.phase === 'question' && ep({ ecrits: { ...S.e.question.epreuve.ecrits, [j.id]: true } }))); },
      ecrire(x) { const t = String(x).slice(0, 46); ep({ ecrits: { ...S.e.question.epreuve.ecrits, [S.moi]: true } }); apres(1.6, () => { S.t0 = maintenant(); const a = autre(); poser({ repondu: {}, question: { ...question({ uid: S.e.question.uid, texte: S.e.question.texte, choix: ['Un miroir', t, 'Un revolver', 'Un petit lit'].map((k) => ({ t: k })), epreuve: { type: 'baratin', etape: 'vote', ecrits: {} } }, 7, 0.4) } }); S.auteurs = [[a.id], [S.moi], [], ['_ordi']]; suivent(1.6, 0.5); }); return { ok: true, x: t }; },
      repondre(c) { const ok = c === 2; apres(0.9, () => { const A = autres(), votes = [[], A.slice(0, 1).map((j) => j.id), [], A.slice(1).map((j) => j.id)]; votes[c].push(S.moi); ep({ auteurs: S.auteurs, votes }); const R = { [S.moi]: res(c, ok, (ok ? 400 : 0) + 200, { pieges: 1 }) }; A.forEach((j) => { R[j.id] = res(1, false, 0, { pieges: 0 }); }); verdict(R, { epreuve: 'baratin' }); }); },
    },
    atout: {
      creer() { S.gele = ''; const a = S.J[1]; S.J = S.J.map((j, i) => ({ ...j, atout: i === 0, atoutId: 'gel', score: i === 0 ? 1200 : i === 1 ? 1900 : 900 - 100 * i })); poser({ essaiAtout: true, joueurs: S.J, manche: { ...S.e.manche, type: 'chrono' }, manches: [{ type: 'chrono' }, { type: 'chrono' }, { type: 'battle' }], mancheIndex: 0, recharges: [], question: qcm('Quel est le plus grand océan du monde ?', ['L\'Atlantique', 'Le Pacifique', 'L\'Indien', 'L\'Arctique'], 1, '/visuels/capitales.jpg', 14) }); void a; },
      atout(id) { const c = S.J.find((j) => j.id === id) || S.J[1]; S.gele = c.nom; change(S.moi, { atout: false }); change(c.id, { gel: maintenant() + 8000 }); return { ok: true }; },
      repondre(c) { const ok = c === 1; apres(0.8, () => verdict({ [S.moi]: res(c, ok, ok ? 780 : 0) })); },
    },
    soucoupe: {
      creer() { const t = S.t0, o = t + 900; S.cache = { c: false, vu: 0, d: o, pris: 0 }; poser({ question: { ...question({ texte: 'Restez à découvert, mais gardez un œil en l\'air.', epreuve: { type: 'soucoupe', arriveA: t, parSeconde: 60, bonus: 200, tirs: [{ a: t + 4700, al: 1500, d: 950, qui: [S.moi] }, { a: t + 8100, al: 1100, d: 950, qui: [autre().id] }], j: Object.fromEntries(S.J.map((j) => [j.id, { c: false, vu: 0, d: o, pris: 0 }])) } }, 8.6), ouvreA: o } }); apres(5.05, () => J_.soucoupe.regarder(S.moi)); apres(8.45, () => { const a = autre(); if (S.e.phase === 'question') J_.soucoupe.regarder(a.id); }); apres(9.5, () => J_.soucoupe.fin()); },
      etat(id, x) { const E = S.e.question.epreuve; ep({ j: { ...E.j, [id]: { ...E.j[id], ...x } } }); },
      regarder(id) { const p = S.e.question.epreuve.j[id]; if (p && !p.c && !p.pris && S.e.phase === 'question') { const t = maintenant(); J_.soucoupe.etat(id, { vu: p.vu + Math.max(0, t - p.d), d: t, pris: t }); } },
      cacher(v, t) { const p = S.e.question.epreuve.j[S.moi]; if (p.pris) return { ok: false }; const d = Math.max(p.d, Math.min(maintenant(), t || maintenant())), vu = p.c ? p.vu : p.vu + d - p.d; J_.soucoupe.etat(S.moi, { c: v, vu, d }); return { ok: true, v, vu, d }; },
      fin() { if (S.e.phase !== 'question') return; const E = S.e.question.epreuve, t = maintenant(), R = {}; S.J.forEach((j) => { const p = E.j[j.id], s = (p.vu + (p.c || p.pris ? 0 : t - p.d)) / 1000, libre = !p.pris; R[j.id] = res(0, libre, arrondi(s * 60 / (libre ? 1 : 2)) + (libre ? 200 : 0), { pris: !!p.pris, vu: Math.round(s * 10) / 10, tenu: p.pris ? Math.round((p.pris - S.e.question.ouvreA) / 100) / 10 : null }); }); verdict(R, { epreuve: 'soucoupe' }); },
    },
  };

  function nouveau() {
    const e = reel(), type = S.type, J = joueurs(); S.moi = J[0].id; S.J = J; S.file = []; S.bonne = -1; S.fini = false; S.t0 = maintenant(); S.debut = S.t0; S.tour++;
    S.e = { ...e, essai: true, pause: null, depart: undefined, phase: 'question', joueurs: J, manches: [{ type }], mancheIndex: 0, manche: { type, n: 1, total: 5, theme: null, fusees: 0 }, question: null, repondu: {}, vus: undefined, resultat: null, boom: null, cible: null, transfert: null, porteurId: null, buzzeurId: null, mises: {}, tapisFaits: [], choixMises: e.choixMises || [100, 250, 500], vitesse: 1, final: null, cadeau: null, aide: null };
    J_[type].creer(); S.n++;
  }
  return {
    get actif() { return !!S; }, get type() { return S && S.type; }, get etat() { return S && S.e; }, get moi() { return S && S.moi; }, get numero() { return S ? S.n : 0; }, get tour() { return S ? S.tour : 0; },
    /** où en est l'exemple, en secondes */
    get age() { return S ? (maintenant() - S.debut) / 1000 : 0; },
    get gele() { return S ? S.gele || '' : ''; },
    get etape() { if (!S) return 0; const a = this.age, M = TUTOS[S.type].marques; let i = 0; while (i + 1 < M.length && a >= M[i + 1]) i++; return i; },
    demarrer(type) { if (!J_[type]) return false; S = { type, tour: 0, n: 0 }; nouveau(); return true; },
    recommencer() { if (S) nouveau(); }, arreter() { S = null; },
    /** à appeler souvent : ce qui était prévu arrive. `seul` : l'exemple repart tout seul à la fin */
    avancer(seul) { if (!S) return false; const n = S.n, t = maintenant(); while (S.file.length && S.file[0].a <= t) S.file.shift().fn(); if (seul && (t - S.debut) / 1000 > TUTOS[S.type].periode) nouveau(); return S.n !== n; },
    /** ce que le téléphone envoie d'habitude au PC */
    agir(a, x = {}) {
      if (!S) return { ok: false }; const J = J_[S.type], t = x.t || maintenant(), q = S.e.question, n = S.n; let r = { ok: true };
      if (a === 'repondre' && J.repondre && q && Number.isInteger(x.choix)) { if (S.e.repondu[S.moi] && S.e.phase === 'question') return { ok: false }; if (S.e.phase === 'question' && S.type !== 'roquette') fait(S.moi); J.repondre(x.choix, t); }
      else if (a === 'estimer' && J.estimer) { if (S.e.repondu[S.moi]) return { ok: false }; fait(S.moi); J.estimer(x.valeur); }
      else if (a === 'miser' && J.miser) { if (S.e.phase === 'mise' && !S.e.mises[S.moi]) J.miser(x.mise); }
      else if (a === 'buzz' && J.buzz) { if (S.e.phase === 'question') J.buzz(); }
      else if (a === 'cibler' && J.cibler) { if (S.e.phase === 'cible') J.cibler(x.cibleId); }
      else if (a === 'atout' && J.atout) r = J.atout(x.cibleId);
      else if (a === 'pompe' && J.pompe) r = J.pompe(x.c); else if (a === 'note' && J.note) r = J.note(x.i); else if (a === 'pas' && J.pas) r = J.pas(x.c);
      else if (a === 'feu' && J.feu) r = S.e.question.epreuve.coups[S.moi] ? { ok: false } : J.feu(0, t); else if (a === 'stop' && J.stop) r = S.e.question.epreuve.faits[S.moi] ? { ok: false } : J.stop(0, t);
      else if (a === 'cacher' && J.cacher) r = J.cacher(!!x.v, t); else if (a === 'ecrire' && J.ecrire) r = J.ecrire(x.x); else if (a === 'mot' && J.mot) r = J.mot(); else if (a === 'trait' && J.trait) r = J.trait(x);
      if (S.n === n) S.n++; return r;
    },
  };
}
