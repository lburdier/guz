'use strict';
// Test automatique : lance le serveur en accéléré et fait jouer des robots jusqu'au podium.
//   node tests/partie-auto.js            -> série complète
//   node tests/partie-auto.js 4 complete -> une seule partie à 4 joueurs
const { spawn } = require('child_process');
const path = require('path');

const DEJA = Number(process.env.GUZ_PORT) || 0, PORT = DEJA || 3900 + Math.floor(Math.random() * 80);      // GUZ_PORT : faire jouer les robots sur un jeu déjà ouvert, avec la télé affichée
const BASE = 'http://127.0.0.1:' + PORT;
const VITESSE = Number(process.env.VITESSE_TEST || 25);
// une musique livrée sans sa ligne dans index.json ne se joue jamais, et rien ne le signale : on le vérifie avant de lancer les robots
{ const fs = require('fs'), M = path.join(__dirname, '..', 'public', 'musique'), I = JSON.parse(fs.readFileSync(path.join(M, 'index.json'), 'utf8')), F = fs.readdirSync(M).filter((x) => x.endsWith('.ogg')).map((x) => x.slice(0, -4));
  const perdues = F.filter((x) => !I[x]), vides = Object.keys(I).filter((x) => !F.includes(x)); if (perdues.length || vides.length) { console.error('Musiques : absentes de index.json :', perdues, '; sans fichier :', vides); process.exit(1); } }
// deux questions que la mémoire confondrait reviendraient tout le temps : chacune doit avoir son propre nom
{ const R = path.join(__dirname, '..'), { texteDe } = require('../lib/memoire'), T = require('../lib/themes').chargerThemes(path.join(R, 'themes'), {}), P = Object.entries(require('../lib/manches').chargerManches(R)).concat((T.themes || T).map((t) => [t.id, t.questions || []]));
  for (const [nom, L] of P) { const vus = new Set(), doubles = L.map(texteDe).filter((x) => vus.size === vus.add(x).size); if (doubles.length) { console.error(`Questions confondues dans « ${nom} » :`, doubles.slice(0, 5)); process.exit(1); } } }
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const alea = (t) => t[Math.floor(Math.random() * t.length)];

async function action(corps) {
  const r = await fetch(BASE + '/api/action', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });
  return r.json();
}

async function ecouter(pid, surEvenement, signal) {
  const r = await fetch(BASE + '/flux?pid=' + pid, { signal });
  const lecteur = r.body.getReader();
  const dec = new TextDecoder();
  let tampon = '';
  for (;;) {
    const { value, done } = await lecteur.read();
    if (done) return;
    tampon += dec.decode(value, { stream: true });
    let i;
    while ((i = tampon.indexOf('\n\n')) >= 0) {
      const bloc = tampon.slice(0, i); tampon = tampon.slice(i + 2);
      const ev = /^event: (.+)$/m.exec(bloc), da = /^data: (.+)$/m.exec(bloc);
      if (ev && da) surEvenement(ev[1], JSON.parse(da[1]));
    }
  }
}

async function partie(nb, format, bilan) {
  const ctrl = new AbortController();
  const stats = { phases: new Set(), fx: {}, refus: {}, themes: new Set(), types: new Set(), questions: 0, anomalies: [] };
  const persos = ['alain', 'bernard', 'anna', 'lara', 'harry', 'cathy', 'ella', 'albert', 'regis', 'kevin', 'steeve', 'jeanmi', 'bacon', 'gloria', 'mangalie', 'pauline', 'luna', 'theo', 'patrick', 'mamie']; bilan.tour = bilan.tour || 0; persos.push(...persos.splice(0, bilan.tour * 3 % persos.length)); bilan.tour++;   // chaque partie fait monter d'autres personnages, donc d'autres atouts
  const noms = ['Lucas', 'Maman', 'Papa', 'Léo', 'Inès', 'Mamie', 'Tonton', 'Zoé'];
  const bots = [];
  let etatTv = null, fini = null;
  const termine = new Promise((r) => { fini = r; });

  ecouter('tv', (ev, d) => {
    if (ev === 'fx') { stats.fx[d.type] = (stats.fx[d.type] || 0) + 1; if (d.type === 'atout') bilan.atouts[d.atout] = (bilan.atouts[d.atout] || 0) + 1; return; }
    if (ev !== 'etat') return;                                                      // le pouls de chaque seconde n'est pas un état
    etatTv = d;
    stats.phases.add(d.phase);
    // ce que rapporte chaque manche : sert à vérifier que les mini-jeux pèsent à peu près pareil
    if (d.manche && d.phase === 'annonceManche' && stats.manche !== d.mancheIndex) { stats.manche = d.mancheIndex; stats.avant = Object.fromEntries(d.joueurs.map((j) => [j.id, j.score])); stats.type = d.manche.type; }
    if (['scores', 'atouts', 'cadeau', 'final'].includes(d.phase) && stats.avant) { const G = bilan.gains[stats.type] = bilan.gains[stats.type] || []; for (const j of d.joueurs) if (stats.avant[j.id] != null) G.push(j.score - stats.avant[j.id]); stats.avant = null; }
    if (d.manche) { stats.types.add(d.manche.type); if (d.manche.theme) stats.themes.add(d.manche.theme.id); }
    for (const j of d.joueurs) {
      if (j.score < 0) stats.anomalies.push('score négatif ' + j.nom);
      if (j.energie != null && (j.energie < 0 || j.energie > 100)) stats.anomalies.push('énergie hors bornes ' + j.nom);
      if (d.manche && d.manche.type === 'roquette' && d.manche.vies && (d.manche.vies[j.id] < 0 || d.manche.vies[j.id] > d.manche.viesMax)) stats.anomalies.push('vies hors bornes ' + j.nom);
    }
    if (d.question) {
      const T = d.manche && d.manche.type, c = d.question.choix.length, juste = T === 'nombre' || T === 'defile' ? !!d.question.nombre && !c : ['ballon', 'echo', 'feu', 'pile', 'derby', 'soucoupe'].includes(T) ? !c : T === 'baratin' ? (d.question.epreuve.etape === 'ecrire' ? !c : c >= 4 && c <= 10) : T === 'quidenous' ? c >= 2 && c <= 8 : c >= 2 && c <= 4; if (!juste) stats.anomalies.push('nombre de choix ' + c + ' en ' + T);
      if (d.question.type === 'audio' && !d.question.audio) stats.anomalies.push('question audio sans fichier');
      if (new Set(d.question.choix.map((c) => c.t)).size !== d.question.choix.length) stats.anomalies.push('choix en double');
      if (d.question.morceau && ['question', 'reponseBuzz', 'cible'].includes(d.phase)) stats.anomalies.push('le titre du morceau fuit avant la réponse');
      const im = d.question.choix.filter((c) => c.i).length; if (im && im !== d.question.choix.length) stats.anomalies.push('images de choix incomplètes : elles trahiraient la réponse');
      stats.formes = stats.formes || new Set(); stats.formes.add(d.question.texte);
    }
    if (d.phase === 'question' && d.manche.type === 'nombre' && 'valeur' in d.question) stats.anomalies.push('le nombre à trouver fuit avant la réponse');
    if (d.phase === 'mise' && Object.values(d.mises || {}).some((x) => x !== true)) stats.anomalies.push('les mises des autres sont visibles');
    if (d.phase === 'aide' && d.aide) {                                              // la présentation d'Ève : les pages défilent dans l'ordre, une seule fois chacune
      stats.pages = stats.pages || []; const p = stats.pages[stats.pages.length - 1];
      if (!p || p.n !== d.aide.n) { if (d.aide.n !== (p ? p.n + 1 : 1)) stats.anomalies.push('page des règles sautée'); stats.pages.push({ n: d.aide.n, page: d.aide.page }); if (nb % 2) { action({ pid: 'tv', a: 'suite', n: d.aide.n }); action({ pid: 'tv', a: 'suite', n: d.aide.n }); } }      // deux fois de suite : la seconde ne doit rien faire
      if (nb < 2 && d.aide.page === 'atouts') stats.anomalies.push('les atouts expliqués à un joueur seul');
    }
    if (d.phase === 'annonceManche' && nb === 5) action({ pid: 'tv', a: 'suite', n: d.mancheIndex });
    if (d.phase === 'cadeau' && d.cadeau.ouvert && !(d.cadeau.choix >= 0 && d.cadeau.choix < 3 && d.cadeau.autres.length === 2 && new Set([d.cadeau.objet, ...d.cadeau.autres.map((x) => x.objet)]).size === 3)) stats.anomalies.push('les trois boîtes ne contiennent pas trois objets différents');
    if (d.phase === 'cadeau' && !d.cadeau.ouvert && (d.cadeau.objet || /_objet|_boites/.test(JSON.stringify(d.cadeau)))) stats.anomalies.push('le cadeau est connu avant d\'être ouvert');
    if (d.phase === 'cadeau' && d.cadeau.ouvert) stats.cadeau = d.cadeau;
    if (d.phase === 'final') { if (!d.cadeau || !d.cadeau.tresor || d.cadeau.id !== d.final.classement[0].id) stats.anomalies.push('pas de cadeau pour le gagnant'); fini(d); }
  }, ctrl.signal).catch(() => {});

  for (let i = 0; i < nb; i++) {
    const r = await action({ a: 'rejoindre', nom: noms[i], perso: persos[i % persos.length], couleur: i, motif: 0 });
    if (!r.ok) throw new Error('rejoindre : ' + r.e);
    if (!r.profil || !/^[A-HJ-NP-Z2-9]{8}$/.test(r.profil.code)) throw new Error('profil absent');
    const bot = { pid: r.pid, code: r.profil.code, etat: null, vu: {} };
    bots.push(bot);
    ecouter(bot.pid, (ev, d) => { if (ev === 'etat') bot.etat = d; }, ctrl.signal).catch(() => {});
  }
  await pause(150);
  const noter = (r) => { if (r && !r.ok) stats.refus[r.e] = (stats.refus[r.e] || 0) + 1; };
  noter(await action({ pid: bots[0].pid, a: 'reglage', format, aide: nb !== 6 }));
  // la salle d'attente : tant que quelqu'un n'est pas prêt, la partie ne part pas toute seule ; le meneur peut forcer
  for (const b of bots.slice(1)) noter(await action({ pid: b.pid, a: 'pret', oui: true }));
  if (nb > 1) { await action({ pid: bots[1].pid, a: 'pret', oui: false }); const x = await action({ pid: bots[0].pid, a: 'lancer' }); if (x.ok || !(x.attend || []).includes(bots[1].pid)) stats.anomalies.push('la partie part sans attendre ceux qui ne sont pas prêts'); }
  noter(await action({ pid: bots[0].pid, a: 'lancer', force: true }));

  let tourTheme = bilan.tourTheme || 0;
  const boucle = setInterval(async () => {
    for (const bot of bots) {
      const e = bot.etat; if (!e || bot.occupe) continue;
      const moi = e.joueurs.find((j) => j.id === bot.pid); if (!moi) continue;
      const autres = e.joueurs.filter((j) => j.id !== bot.pid && j.connecte && !j.elimine);
      const q = e.question, now = Date.now();
      const envoyer = async (corps) => { bot.occupe = true; try { noter(await action(Object.assign({ pid: bot.pid }, corps))); } finally { bot.occupe = false; } };
      // les quatre épreuves : gonfler, refaire la suite, dessiner et deviner, voter
      if (e.phase === 'question' && q && q.epreuve && now >= q.ouvreA && !(moi.gel > now)) {
        if (bot.uid !== q.uid) { bot.uid = q.uid; bot.but = (q._limite || 0) * (0.45 + Math.random() * 0.62); bot.n = 0; bot.fini = false; bot.trait = 0; }
        const T = q.epreuve.type; if (bot.fini) continue;
        if (T === 'ballon') { if (Math.random() < 0.5) { const k = bot.n + 1 < bot.but; if (!k) { bot.fini = true; continue; } bot.occupe = true; try { const x = await action({ pid: bot.pid, a: 'pompe', n: 1 }); if (x.creve || !x.ok) bot.fini = true; else bot.n = x.n; stats.fx.gonfle = (stats.fx.gonfle || 0) + 1; } finally { bot.occupe = false; } } continue; }
        if (T === 'echo') { if (Math.random() < 0.3) { bot.occupe = true; try { const v = q._suite[bot.n], x = await action({ pid: bot.pid, a: 'note', i: Math.random() < 0.94 ? v : (v + 1) % 4 }); bot.n++; if (!x.ok || x.fini) bot.fini = true; stats.fx.notes = (stats.fx.notes || 0) + 1; } finally { bot.occupe = false; } } continue; }
        if (T === 'dessin' && q.epreuve.artiste === bot.pid) { if (bot.trait < 6 && now >= (q.epreuve.debutA || 0)) { bot.trait++; bot.occupe = true; try { if (bot.trait === 1) { const x = await action({ pid: bot.pid, a: 'mot' }); if (!x.mot && x.e !== 'Pas maintenant.') stats.anomalies.push('le dessinateur ne reçoit pas son mot'); } const x = await action({ pid: bot.pid, a: 'trait', s: bot.trait, c: 0, e: 1, p: [100 * bot.trait, 200, 100 * bot.trait + 60, 500] }); if (x.ok) stats.fx.traits = (stats.fx.traits || 0) + 1; } finally { bot.occupe = false; } } continue; }
        // les six dernières : démarrer au vert, arrêter le chrono, compter, se souvenir, courir, baratiner
        if (T === 'feu') { const E = q.epreuve, avant = Math.random() < 0.004; if (avant || now > E.vertA + Math.random() * 200) { bot.fini = true; stats.fx.demarrages = (stats.fx.demarrages || 0) + 1; await envoyer({ a: 'feu', t: now }); } continue; }
        if (T === 'pile') { const E = q.epreuve; if (now > E.departA + E.cible * 1000 / VITESSE + (Math.random() - 0.5) * 60) { bot.fini = true; stats.fx.arrets = (stats.fx.arrets || 0) + 1; await envoyer({ a: 'stop', t: now }); } continue; }
        if (T === 'soucoupe') { const E = q.epreuve, moiS = E.j[bot.pid]; if (moiS && moiS.pris) { bot.fini = true; stats.fx.enlevements = (stats.fx.enlevements || 0) + 1; continue; } const v = E.tirs.some((x) => now > x.a - 70 && now < x.a + x.d + 25 && (x.tous || x.qui.includes(bot.pid))) && Math.random() < 0.93; if (v !== !!bot.cache) { bot.cache = v; bot.occupe = true; try { await action({ pid: bot.pid, a: 'cacher', v, t: now }); } finally { bot.occupe = false; } stats.fx.cachettes = (stats.fx.cachettes || 0) + 1; } continue; }
        if (T === 'defile') { if (Math.random() < 0.2) { bot.fini = true; stats.fx.comptes = (stats.fx.comptes || 0) + 1; await envoyer({ a: 'estimer', valeur: Math.max(q.nombre.min, Math.min(q.nombre.max, q._valeur + Math.round((Math.random() - 0.5) * 5))) }); } continue; }
        if (T === 'derby') { bot.n += Math.round(1 + Math.random() * 3); bot.occupe = true; try { const x = await action({ pid: bot.pid, a: 'pas', c: bot.n }); if (x.fini) { bot.fini = true; stats.fx.arrivees = (stats.fx.arrivees || 0) + 1; } } finally { bot.occupe = false; } continue; }
        if (T === 'baratin' && q.epreuve.etape === 'ecrire') { if (Math.random() < 0.2 && bot.ecrit !== q.uid) { bot.ecrit = q.uid; const x = await action({ pid: bot.pid, a: 'ecrire', x: alea(['un radis', 'des chaussettes', 'la tour de Pise', 'mon oncle', 'du gravier', 'un trombone', 'des moufles']) + ' ' + alea(['bleu', 'mou', 'géant', 'de Lyon', 'qui parle']) }); if (!x.ok) stats.anomalies.push('baratin refusé : ' + x.e); else stats.fx.baratins = (stats.fx.baratins || 0) + 1; } continue; }
        if (T === 'baratin') { if (Math.random() < 0.15) { const x = await action({ pid: bot.pid, a: 'repondre', choix: alea(q.choix.map((_, i) => i)) }); if (x.ok) bot.fini = true; } continue; }
        if (T === 'vestiaire') { if (Math.random() < 0.15) { bot.fini = true; await envoyer({ a: 'repondre', choix: Math.random() < 0.6 ? q._bonne : alea([0, 1, 2, 3]) }); } continue; }
        if (Math.random() < 0.12) { bot.fini = true; await envoyer({ a: 'repondre', choix: T === 'dessin' && Math.random() < 0.6 ? q._bonne : alea(q.choix.map((_, i) => i)) }); } continue;
      }
      const reponse = () => {
        const bonne = q._bonne;
        if (Math.random() < 0.62) return bonne;
        const f = q.choix.map((_, i) => i).filter((i) => i !== bonne && !moi.caches.includes(i));
        return f.length ? alea(f) : bonne;
      };
      if (e.phase === 'cadeau' && !e.cadeau.ouvert && e.cadeau.id === bot.pid && Math.random() < 0.3) { bot.choix = alea([0, 1, 2]); await envoyer({ a: 'ouvrirCadeau', n: bot.choix }); continue; }
      // l'instant atout : chacun joue le sien ou le garde
      if (e.phase === 'atouts' && e.instant && e.instant.pour.includes(bot.pid) && !e.instant.faits[bot.pid]) { if (Math.random() < 0.08) { stats.fx.instants = (stats.fx.instants || 0) + 1; await envoyer(Math.random() < 0.5 || !autres.length ? { a: 'garder' } : { a: 'atout', cibleId: alea(autres).id }); } continue; }
      if (Math.random() < 0.01) { await envoyer({ a: 'danse', danse: alea(['dab', 'moonwalk', 'vague', 'etoile', 'canard', 'twist']) }); continue; }
      if (Math.random() < 0.004) { await envoyer({ a: 'buzzer', buzzer: alea(['klaxon', 'canard', 'prout', 'gong']) }); continue; }
      // atout, de temps en temps
      if (moi.atout && autres.length && ['question', 'resultat', 'annonceManche', 'scores'].includes(e.phase) && Math.random() < 0.03) { await envoyer({ a: 'atout', cibleId: alea(autres).id }); continue; }
      if (e.phase === 'choixTheme' && e.choisisseurId === bot.pid && Math.random() < 0.3) {
        const t = e.themes[tourTheme++ % e.themes.length];
        await envoyer({ a: 'theme', themeId: t.id }); continue;
      }
      if (e.phase === 'question' && q && now >= q.ouvreA && !(moi.gel > now)) {
        const type = e.manche.type;
        if (type === 'nombre' && !e.repondu[bot.pid] && Math.random() < 0.18) { const n = q.nombre, x = Math.random() < 0.1 ? q._valeur : n.min + Math.random() * (n.max - n.min); await envoyer({ a: 'estimer', valeur: Math.round(x / n.pas) * n.pas < n.min ? n.min : Math.min(n.max, Math.round(x / n.pas) * n.pas) }); continue; }
        if (['chrono', 'battle', 'vraifaux', 'image', 'mise'].includes(type) && !e.repondu[bot.pid] && !moi.elimine && Math.random() < 0.18) { await envoyer({ a: 'repondre', choix: reponse() }); continue; }
        if (type === 'roquette' && e.porteurId === bot.pid && Math.random() < 0.2) { await envoyer({ a: 'repondre', choix: reponse() }); continue; }
        if (type === 'tomates' && !moi.verrou && Math.random() < 0.08) { await envoyer({ a: 'buzz' }); continue; }
      }
      if (e.phase === 'mise' && !(e.mises || {})[bot.pid] && Math.random() < 0.15) { const p = Math.max(100, moi.score); await envoyer({ a: 'miser', mise: Math.random() < 0.15 ? 'tapis' : alea([100, 250, 500].filter((v) => v <= p)) }); continue; }
      if (e.phase === 'reponseBuzz' && e.buzzeurId === bot.pid && Math.random() < 0.3) { await envoyer({ a: 'repondre', choix: reponse() }); continue; }
      if (e.phase === 'cible' && e.cible && e.cible.id === bot.pid && autres.length && Math.random() < 0.3) { await envoyer({ a: 'cibler', cibleId: alea(e.joueurs.filter((j) => j.id !== bot.pid && j.connecte && !(e.manche.vies && e.manche.type === 'roquette' && e.manche.vies[j.id] < 1))).id }); continue; }
    }
  }, DEJA ? 150 : 12);

  const delai = setTimeout(() => fini(null), DEJA ? 2400000 : 240000);
  const fin = await termine;
  clearTimeout(delai); clearInterval(boucle);
  bilan.tourTheme = tourTheme;
  let verdict = 'OK';
  const vues = (stats.pages || []).length, prevues = nb === 6 ? 0 : 5 - (format === 'express' ? 1 : 0) - (nb < 2 ? 1 : 0); if (vues !== prevues) stats.anomalies.push(`règles d'Ève : ${vues} pages au lieu de ${prevues}`);
  if (!fin) { verdict = 'BLOQUÉ en phase ' + (etatTv && etatTv.phase); }
  else {
    const c = fin.final.classement;
    const rangs = c.map((x) => x.rang).sort((a, b) => a - b).join(',');
    if (c.length !== nb) stats.anomalies.push('classement incomplet ' + c.length + '/' + nb);
    if (rangs !== Array.from({ length: nb }, (_, i) => i + 1).join(',')) stats.anomalies.push('rangs incohérents ' + rangs);
    const px = fin.final.prix || [], cles = require('../lib/prix').PRIX; if (px.length !== nb || new Set(px.map((x) => x.id)).size !== nb || px.some((x) => !cles.includes(x.cle) || !x.nom || !x.dit || /undefined|NaN|Infinity/.test(x.dit))) stats.anomalies.push('prix de la soirée : ' + JSON.stringify(px)); else stats.prix = px;
    const g = bots.find((b) => b.pid === c[0].id), p = g && await action({ a: 'profilJoueur', code: g.code, restaurer: true });
    if (!p || !p.ok || !p.profil.tresors.some((t) => t.id === fin.cadeau.objet)) stats.anomalies.push('le cadeau n\'est pas dans le profil du gagnant');
    if (stats.anomalies.length) verdict = 'ANOMALIES';
  }
  const attendus = process.env.GUZ_MANCHES ? process.env.GUZ_MANCHES.split(',') : nb < 2 ? ['chrono'] : format === 'express' ? ['battle'] : ['chrono', 'battle'];
  if (format === 'marathon' && nb > 2 && stats.types.size < 8) { stats.anomalies.push('marathon : ' + stats.types.size + ' manches différentes au lieu de 8'); verdict = 'ANOMALIES'; }
  for (const t of attendus) if (!stats.types.has(t)) { stats.anomalies.push('manche jamais jouée : ' + t); verdict = 'ANOMALIES'; }
  console.log(`\n[${verdict}] ${nb} joueur(s), format ${format}`);
  console.log('  manches :', [...stats.types].join(', '), '| thèmes :', [...stats.themes].join(', '));
  console.log('  effets  :', Object.entries(stats.fx).map(([k, v]) => k + '×' + v).join(' '));
  if (fin && fin.cadeau) console.log('  cadeau  :', fin.cadeau.objet, '| formulations vues :', stats.formes ? stats.formes.size : 0);
  if (stats.prix) console.log('  prix    :', stats.prix.map((x) => `${bots.length ? (fin.final.classement.find((k) => k.id === x.id) || {}).nom : ''} : ${x.nom} (${x.dit})`).join(' ; '));
  if (fin) console.log('  podium  :', fin.final.classement.map((x) => x.rang + '. ' + x.nom + ' (' + x.score + ')').join('  '));
  const refus = Object.entries(stats.refus);
  if (refus.length) console.log('  refus   :', refus.map(([k, v]) => `« ${k} » ×${v}`).join('  '));
  if (stats.anomalies.length) console.log('  ANOMALIES :', [...new Set(stats.anomalies)].join(' ; '));
  for (const t of stats.types) bilan.types.add(t);
  for (const [k, v] of Object.entries(stats.fx)) bilan.fx[k] = (bilan.fx[k] || 0) + v;
  bilan.resultats.push(verdict);
  // retour à l'accueil pour la partie suivante
  if (fin) await action({ pid: 'tv', a: 'arreter' }); else await action({ pid: 'tv', a: 'arreter' });
  ctrl.abort();
  await pause(1600);
}

(async () => {
  const serveur = DEJA ? null : spawn(process.execPath, [path.join(__dirname, '..', 'server.js'), '--port=' + PORT, '--sans-voix'], {
    env: Object.assign({}, process.env, { GUZ_VITESSE: String(VITESSE), GUZ_TEST: '1' }), stdio: ['ignore', 'pipe', 'pipe'],
  });
  let sortie = '';
  if (serveur) { serveur.stdout.on('data', (d) => { sortie += d; }); serveur.stderr.on('data', (d) => { sortie += d; process.stderr.write(d); }); }
  if (serveur) for (let i = 0; i < 80 && !sortie.includes('GUZ est lancé'); i++) await pause(100);
  const bilan = { fx: {}, resultats: [], types: new Set(), atouts: {}, gains: {} };
  try {
    const [nb, format] = process.argv.slice(2);
    const serie = nb ? [[Number(nb), format || 'complete']] : [[4, 'complete'], [8, 'complete'], [2, 'complete'], [3, 'express'], [1, 'complete'], [5, 'marathon'], [6, 'complete'], [7, 'marathon'], [1, 'marathon']];
    for (const [n, f] of serie) await partie(n, f, bilan);
  } catch (e) { console.error('ERREUR', e); bilan.resultats.push('ERREUR'); }
  if (serveur) serveur.kill();
  const ok = bilan.resultats.filter((r) => r === 'OK').length;
  console.log(`\nBILAN : ${ok}/${bilan.resultats.length} parties menées jusqu'au podium sans anomalie.`);
  console.log('Manches jouées :', [...bilan.types].join(', '));
  console.log('Points gagnés par manche (moyenne, mini, maxi) :'); for (const [k, L] of Object.entries(bilan.gains).sort((a, b) => b[1].reduce((x, y) => x + y, 0) / b[1].length - a[1].reduce((x, y) => x + y, 0) / a[1].length)) console.log('  ' + k.padEnd(11), String(Math.round(L.reduce((x, y) => x + y, 0) / L.length)).padStart(5), String(Math.min(...L)).padStart(6), String(Math.max(...L)).padStart(6), ` (${L.length})`);
  console.log('Atouts joués :', Object.entries(bilan.atouts).map(([k, v]) => k + '×' + v).join(' '));
  console.log('Effets vus sur la série :', Object.entries(bilan.fx).map(([k, v]) => k + '×' + v).join(' '));
  process.exit(ok === bilan.resultats.length ? 0 : 1);
})();
