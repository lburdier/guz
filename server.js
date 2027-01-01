'use strict';
// GUZ — serveur de jeu. Aucune dépendance : `node server.js` suffit.
// La télé ouvre  http://<adresse>:3000/     (plateau 3D)
// Les téléphones http://<adresse>:3000/m    (manette)
const zlib = require('zlib');
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { exec } = require('child_process');
const { chargerThemes, decoderPiste } = require('./lib/themes');
const { pochette, IMAGES } = require('./lib/pochettes');
const { extrait, DUREE } = require('./lib/extraits');
const deezer = require('./lib/deezer');
const { creerProfils } = require('./lib/profils');
const { ambianceDe, deTheme } = require('./lib/ambiances');
const voixEleven = require('./lib/voix-elevenlabs-poser');
const PHOTOS = require('./lib/photos')(path.join(__dirname, 'public'));
const { chargerManches } = require('./lib/manches');
const { creerMaj } = require('./lib/mise-a-jour');
const unSeul = require('./lib/un-seul');
const DONNEES = require('./public/commun/persos.json');
const PAQUET = require('./package.json'), APPLI = PAQUET.appli || '1.0', SITE = process.env.GUZ_SITE || PAQUET.homepage || '';
let POCHETTES = {}; try { POCHETTES = require('./public/visuels/musiques.json'); } catch { /* pas d'images de morceaux */ }

const RACINE = __dirname;
const DOSSIER_THEMES = path.join(RACINE, 'themes');
const DOSSIER_PUBLIC = path.join(RACINE, 'public');
const DOSSIER_DONNEES = path.join(RACINE, 'donnees');
const FICHIER_PARTIES = path.join(DOSSIER_DONNEES, 'parties.json');

const ARGS = process.argv.slice(2);
const arg = (nom) => {
  const a = ARGS.find((x) => x.startsWith('--' + nom + '='));
  return a ? a.split('=').slice(1).join('=') : null;
};
let VITESSE = Number(process.env.GUZ_VITESSE || arg('vitesse') || 1); // > 1 : accéléré, pour les tests
const MODE_TEST = !!process.env.GUZ_TEST;
const profils = creerProfils(path.join(DOSSIER_DONNEES, 'profils.json'), DONNEES.recompenses, !MODE_TEST || process.env.GUZ_TEST === 'ecrire');
const ms = (s) => Math.max(15, Math.round((s * 1000) / VITESSE));

// ---------------------------------------------------------------- règles
const R = {
  maxJoueurs: 8,
  intro: 11, introMax: 80, choixTheme: 40,
  // la présentation d'Ève : durée maximale de chaque page (la télé passe à la suivante dès qu'Ève a fini de parler)
  aide: { bonjour: 11, telephone: 17, vitesse: 13, atouts: 19, programme: 12, danse: 11, fin: 8 },
  // le tutoriel de chaque manche : la télé dit quand il est fini, ces durées ne servent que si elle ne répond plus
  annonce: { chrono: 34, roquette: 38, tomates: 36, battle: 44, vraifaux: 34, image: 34, nombre: 34, mise: 34, ballon: 34, echo: 34, dessin: 36, quidenous: 34, feu: 34, pile: 34, defile: 34, vestiaire: 34, derby: 34, baratin: 36, soucoupe: 36 }, scores: 8, lectureAudio: 1.5,
  depart: 3.4, instant: 16,
  lecture: (t) => Math.max(2.5, Math.min(5.6, 0.7 + t.length * 0.056)),          // Guz finit de lire la question, puis les réponses s'ouvrent
  chrono: { n: 5, texte: 15, audio: 22, resultat: 6 },
  roquette: { fusees: [3, 3, 3, 4], vies: 2, faute: 3.5, meche: [24, 36], mecheAudio: [42, 58], presse: [1, 0.86, 0.74, 0.66], texte: 12, audio: 20, bonus: 150, malus: 200, cible: 7, rate: 2.8, boom: 6.8, bilan: 3.4, transfert: 2, intact: 700, debout: 350 },
  tomates: { n: 5, texte: 15, audio: 25, reponse: 7, gain: 500, vol: 200, malus: 100, cible: 7, resultat: 7.4 },
  // la bataille : on part tous avec beaucoup d'énergie, les premières erreurs coûtent peu, et chacun a droit à une dernière chance
  battle: { max: 16, texte: 13, audio: 18, resultat: 5.6, base: 70, bonus: 30, perte: (n) => (n <= 8 ? 12 + 3 * n : 36 + 8 * (n - 8)), lent: (n) => 2 + n, rapide: 6, chance: 10, chanceMax: 12, niveaux: [3, 8] },
  // les manches spéciales
  vraifaux: { n: 8, texte: 7, resultat: 4.6, gain: 200, vitesse: 200, malus: 100 },
  image: { n: 5, texte: 18, resultat: 5 },
  nombre: { n: 4, texte: 18, resultat: 7.5, places: [800, 500, 300, 150], pile: 300 },
  mise: { n: 4, pari: 10, texte: 13, audio: 22, resultat: 6, mises: [100, 250, 500], pret: 100, plafond: 2500 },
  // les épreuves : pas de bonne réponse à savoir, il faut faire quelque chose
  ballon: { n: 3, texte: 13, resultat: 6.6, limite: [15, 44], cadence: 9, fuite: 1.5, repos: 0.7, point: 20, gros: 250, seul: 300 },
  echo: { n: 4, texte: 15, resultat: 5.4, longueurs: [4, 5, 6, 7], note: 0.62, juste: 40, complet: 300, rapide: 200 },
  dessin: { n: 4, texte: 46, resultat: 8, avance: 9, gain: 300, vitesse: 400, artiste: 200 },
  quidenous: { n: 5, texte: 14, resultat: 7.5, gain: 300, elu: 150 },
  feu: { n: 5, texte: 3, attente: [2.0, 5.6], resultat: 5.8, places: [400, 300, 200, 150, 100, 60], eclair: 150, cale: 100, seul: [[0.24, 500], [0.3, 400], [0.38, 300], [0.55, 200], [99, 100]] },
  pile: { n: 4, texte: 4, resultat: 7.4, visible: 2.4, cibles: [[5, 6], [7, 8], [10], [4, 9, 12]], places: [500, 300, 200, 100, 60], poil: 300 },
  defile: { n: 4, texte: 14, resultat: 7.4, spectacle: [8.5, 9.5, 10.5, 11.5], places: [500, 300, 200, 100, 60], pile: 300 },
  vestiaire: { n: 4, texte: 15, resultat: 6.4, montre: [5.5, 6.5, 7.5, 8.5], objets: [6, 8, 10, 12], gain: 300, vitesse: 500 },
  derby: { n: 2, texte: 26, resultat: 7, but: 70, cadence: 12, places: [900, 650, 450, 300, 200, 120], guz: 10.5 },
  baratin: { n: 3, ecriture: 50, texte: 26, resultat: 13, vrai: 400, piege: 200 },
  soucoupe: { n: 2, texte: 17, resultat: 8.4, parSeconde: 60, bonus: 200, rayon: 0.95, grace: 0.30, marge: 0.12 },
  cadeau: { attente: 16, remise: 21, depart: 6.4, vitrine: 9.4 },      // un gros lot : l'alarme, puis l'arrivée (DONNEES.arrivees), puis le temps de l'admirer
  gel: 8, volAtout: 150, trajet: 0.15, duel: 0.06, bancoGain: 300, bancoPerte: 150,
};
// les manches où tout le monde répond en même temps
const COLLECTIVES = new Set(['chrono', 'battle', 'vraifaux', 'image', 'nombre', 'mise', 'ballon', 'echo', 'dessin', 'quidenous', 'feu', 'pile', 'defile', 'vestiaire', 'derby', 'baratin', 'soucoupe']);
const SANS_THEME = new Set(['battle', 'vraifaux', 'image', 'nombre', 'ballon', 'echo', 'dessin', 'quidenous', 'feu', 'pile', 'defile', 'vestiaire', 'derby', 'baratin', 'soucoupe']);
// les épreuves, et le nombre de joueurs qu'il faut pour que ça ait un intérêt
const EPREUVES = { ballon: 1, echo: 1, dessin: 2, quidenous: 3, feu: 1, pile: 1, defile: 1, vestiaire: 1, derby: 1, baratin: 2, soucoupe: 1 }, JOUEURS_MIN = { roquette: 2, tomates: 2, battle: 2, ...EPREUVES };
const PASSABLES = new Set(['cadeau', 'intro', 'aide', 'annonceManche', 'atouts', 'resultat', 'scores', 'boom', 'transfert']);
const PHASES_ATOUT = new Set(['choixTheme', 'annonceManche', 'atouts', 'mise', 'question', 'reponseBuzz', 'cible', 'transfert', 'resultat', 'boom', 'scores']);
// les manches où un atout ne servirait à rien : joué à l'avance, il attend la suivante
const SANS_EFFET = { moitie: ['vraifaux', 'nombre', 'ballon', 'echo', 'quidenous', 'feu', 'pile', 'defile', 'derby', 'baratin', 'soucoupe'], bazar: ['vraifaux', 'nombre', 'ballon', 'quidenous', 'feu', 'pile', 'defile', 'derby', 'baratin', 'soucoupe'], copie: ['roquette', 'tomates', 'ballon', 'echo', 'feu', 'pile', 'derby', 'baratin', 'soucoupe'], gel: ['baratin', 'soucoupe'] };

// ---------------------------------------------------------------- utilitaires
const hasard = (a, b) => a + Math.random() * (b - a);
const choisir = (t) => t[Math.floor(Math.random() * t.length)];
function melanger(t) {
  const a = t.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const cle = (s) => String(s).toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');

function saisonDuJour(d = new Date()) {
  const m = d.getMonth() + 1, j = d.getDate();
  if (m === 12 || (m === 1 && j <= 6)) return 'noel';
  if ((m === 10 && j >= 15) || (m === 11 && j <= 2)) return 'halloween';
  return 'aucune';
}
const SAISON = arg('saison') || process.env.GUZ_SAISON || saisonDuJour();

// ---------------------------------------------------------------- thèmes
let themes = [];
let SPECIALES = { vraifaux: [], image: [], nombre: [], dessin: [], quidenous: [], baratin: [], bataille: [] };
const MEMOIRE = require('./lib/memoire')(path.join(DOSSIER_DONNEES, 'questions-vues.json'), !MODE_TEST || process.env.GUZ_TEST === 'ecrire');
/** une question qui n'a pas servi ce soir, et si possible jamais vue sur ce PC */
function piocher(L) { const libres = L.filter((b) => !etat.utilisees.has(b.id)), b = choisir(MEMOIRE.fraiches(libres.length ? libres : L)); if (b) { etat.utilisees.add(b.id); MEMOIRE.noter(b); } return b; }
function rechargerThemes() {
  SPECIALES = chargerManches(RACINE);
  themes = chargerThemes(DOSSIER_THEMES);
  themes.sort((a, b) => (b.saison === SAISON) - (a.saison === SAISON));
  for (const t of themes) for (const p of t.enLigne) { const r = deezer.dejaTrouve(p.artiste, p.titre); if (r) ajouterEnLigne(t, p, r); }
  chercherEnLigne();
}
// les titres des thèmes « enLigne » : on demande à Deezer s'il a l'extrait, le thème s'ouvre dès que deux titres répondent
function ajouterEnLigne(t, p, r) { if (!t.pistes.some((x) => cle(x.titre) === cle(p.titre))) t.pistes.push({ id: t.id + '/deezer/' + r.id, type: 'audio', deezer: r.id, titre: p.titre, artiste: p.artiste }); }
let rechercheEnCours = false, prochaineRecherche = 0;
function chercherEnLigne() {
  if (rechercheEnCours || Date.now() < prochaineRecherche || (MODE_TEST && !process.env.GUZ_DEEZER) || process.argv.includes('--sans-deezer')) return;
  const L = themes.flatMap((t) => t.enLigne.map((p) => ({ ...p, theme: t.id }))); if (!L.length) return; rechercheEnCours = true;
  deezer.preparer(L, (p, r) => { const t = themes.find((x) => x.id === p.theme); if (t) { const avant = jouable(t); ajouterEnLigne(t, p, r); if (!avant && jouable(t) && etat.phase === 'accueil') diffuser(); } }).then((b) => {
    rechercheEnCours = false; prochaineRecherche = Date.now() + (b.erreur ? 60000 : 6 * 3600000); console.log(b.erreur ? `  Extraits Deezer : pas joignable (${b.erreur}). Nouvel essai plus tard.` : `  Extraits Deezer : ${b.trouves} titres trouvés sur ${L.length}.`); if (etat.phase === 'accueil') diffuser();
  });
}
const enMemoire = new Map();                         // les trois derniers extraits, le temps de la question
function extraitEnLigne(id) {
  if (!enMemoire.has(id)) { const p = deezer.extraitDeezer(id); p.catch(() => { enMemoire.delete(id); for (const t of themes) t.pistes = t.pistes.filter((x) => x.deezer !== id); }); enMemoire.set(id, p); while (enMemoire.size > 3) enMemoire.delete(enMemoire.keys().next().value); }
  return enMemoire.get(id);
}
function jouable(t) {
  if (t.questions.length) return true;
  if (t.pistes.length >= 2) return true;
  return t.pistes.length === 1 && (t.leurres.length > 0 || themes.some((x) => x !== t && x.pistes.length));
}
const themesJouables = () => themes.filter(jouable);
function imageTheme(t) {
  if (t.couverture) return '/theme-image/' + encodeURIComponent(t.id) + '/' + encodeURIComponent(t.couverture);
  const nom = fs.existsSync(path.join(DOSSIER_PUBLIC, 'visuels', t.id + '.jpg')) ? t.id : t.pistes.length && !t.questions.length ? 'musique' : 'question';
  return '/visuels/' + encodeURIComponent(nom) + '.jpg';
}
const affiches = new Set((() => { try { return fs.readdirSync(path.join(DOSSIER_PUBLIC, 'visuels', 'a')).filter((f) => f.endsWith('.webp')).map((f) => f.slice(0, -5)); } catch { return []; } })());
const teintesDe = (t) => { try { const x = deTheme({ ...t, nbAudio: t.pistes.length }); return [x.a, x.b]; } catch { return undefined; } };
const themePublic = (t) => t && {
  affiche: !t.couverture && affiches.has(t.id) ? '/visuels/a/' + encodeURIComponent(t.id) + '.webp' : undefined, teintes: teintesDe(t),
  image: imageTheme(t),
  id: t.id, nom: t.nom, emoji: t.emoji, couleur: t.couleur, description: t.description,
  ambiance: t.ambiance || undefined,
  nbTexte: t.questions.length, nbAudio: t.pistes.length, saison: t.saison, deezer: t.pistes.some((p) => p.deezer),
};

// ---------------------------------------------------------------- historique
function lireParties() {
  try { return JSON.parse(fs.readFileSync(FICHIER_PARTIES, 'utf8')); } catch { return []; }
}
function ecrireParties(p) {
  try {
    fs.mkdirSync(DOSSIER_DONNEES, { recursive: true });
    fs.writeFileSync(FICHIER_PARTIES, JSON.stringify(p.slice(-300), null, 1));
  } catch (e) { console.error('Impossible d\'enregistrer la partie :', e.message); }
}
let parties = lireParties();
// le record de la maison, pour chaque longueur de partie
function recordDe(format) { let r = null; for (const p of parties) if (p.format === format) for (const j of p.joueurs || []) if (!r || j.score > r.score) r = { nom: j.nom, score: j.score }; return r; }
function historiquePublic() {
  const recentes = parties.slice(-6).reverse().map((p) => ({
    date: p.date, joueurs: p.joueurs.slice().sort((a, b) => a.rang - b.rang).map((j) => ({ nom: j.nom, score: j.score, rang: j.rang, perso: j.perso })),
  }));
  const cumul = new Map();
  for (const p of parties) {
    for (const j of p.joueurs) {
      const k = cle(j.nom);
      const c = cumul.get(k) || { nom: j.nom, parties: 0, victoires: 0, points: 0 };
      c.nom = j.nom; c.parties++; c.points += j.score; if (j.rang === 1) c.victoires++;
      cumul.set(k, c);
    }
  }
  const general = [...cumul.values()].sort((a, b) => b.victoires - a.victoires || b.points - a.points).slice(0, 8);
  return { recentes, general, total: parties.length, record: recordDe(etat.reglages.format) };
}

// ---------------------------------------------------------------- état de la partie
const etat = {
  phase: 'accueil',
  joueurs: [],
  reglages: { format: 'complete', nb: 5, aide: true, exclus: [] },                // exclus : les mini-jeux dont personne ne veut ce soir
  manches: [], mancheIndex: -1,
  utilisees: new Set(),
  q: null, reponses: {}, verrouilles: new Set(), pertes: {},
  choisisseurId: null, finChoixA: 0,
  porteurId: null, buzzeurId: null, finReponseA: 0,
  cible: null, transfert: null, resultat: null, boom: null, final: null, cadeau: null,
  mises: {}, finMiseA: 0, proposes: [], aide: null, dessin: [], pause: null, depart: null, instant: null,
};
let compteurQ = Date.now() % 1e8;                       // jamais les mêmes numéros d'un lancement à l'autre : un téléphone resté ouvert confondrait deux questions
const joueur = (id) => etat.joueurs.find((j) => j.id === id);
const connectes = () => etat.joueurs.filter((j) => j.connecte);
const meneur = () => connectes()[0] || etat.joueurs[0] || null;
const manche = () => etat.manches[etat.mancheIndex] || null;
const persoDe = (j) => DONNEES.persos.find((p) => p.id === j.perso) || DONNEES.persos[0];

const atoutDe = (j) => (DONNEES.atouts[j.atoutId] ? j.atoutId : j.creation && DONNEES.atouts[j.creation.atout] ? j.creation.atout : persoDe(j).atout);      // celui qu'il a choisi, sinon celui de son personnage

function etatPublic() {
  const now = Date.now();
  const m = manche();
  const q = etat.q;
  const montrerQ = q && ['question', 'reponseBuzz', 'cible', 'transfert', 'resultat', 'boom'].includes(etat.phase);
  const me = meneur();
  return {
    maintenant: now, r: revision, pouls: POULS, pause: etat.pause && { depuis: etat.pause.depuis, par: etat.pause.par, vide: etat.pause.vide || undefined, finA: etat.pause.finA || undefined }, phase: etat.phase, saison: SAISON, voix: Object.keys(VOIX).length, installation: installation || undefined, version: PAQUET.version, maj: MAJ.etat || undefined, vitesse: VITESSE,
    joueurs: etat.joueurs.map((j) => ({
      id: j.id, nom: j.nom, perso: j.perso, couleur: j.couleur, motif: j.motif, score: j.score, connecte: j.connecte,
      creation: j.creation || null, cv: j.cv || 0, images: Object.keys(j.images || {}),
      atout: j.atout, atoutId: atoutDe(j), pret: !!j.pret, tenue: !!j.tenue, attente: Object.keys(j.attente || {}), gel: j.gelJusqua > now ? j.gelJusqua : 0, bazar: !!j.bazar, caches: j.caches || [],
      double: !!j.double, banco: !!j.banco, bouclier: !!j.bouclier, chance: !!j.chance, miroir: !!j.miroir, espion: !!j.espion,
      energie: j.energie, elimine: !!j.elimine, sauve: !!j.sauve, etoiles: Math.min(5, j.serie || 0), verrou: etat.verrouilles.has(j.id), buzzer: j.buzzer || 'classique',
    })),
    meneurId: me ? me.id : null, depart: etat.depart ? { finA: etat.depart.finA } : undefined, instant: etat.phase === 'atouts' ? etat.instant : undefined, recharges: etat.manches.length ? rechargesDe(etat.manches.length) : undefined,
    reglages: etat.reglages,
    themes: themesJouables().map((t) => Object.assign(themePublic(t), { joue: etat.manches.some((x) => x.themeId === t.id) })),
    manches: etat.manches.map((x) => ({ type: x.type, themeId: x.themeId })),
    mancheIndex: etat.mancheIndex,
    manche: m && { type: m.type, n: m.n, total: m.total || 0, theme: themePublic(themes.find((t) => t.id === m.themeId)), fusees: m.fusees || 0, vies: m.vies || undefined, viesMax: m.vies ? R.roquette.vies : undefined, enjeu: m.type === 'battle' ? R.battle.perte(Math.max(1, m.n + (etat.phase === 'annonceManche' ? 1 : 0))) : undefined },
    ambiance: ambianceDe(etat.phase, m, m && themePublic(themes.find((t) => t.id === (montrerQ && q.themeId || m.themeId))), SAISON),
    choisisseurId: etat.choisisseurId, finChoixA: etat.finChoixA, dureeChoix: ms(R.choixTheme), proposes: etat.phase === 'choixTheme' ? etat.proposes : undefined, survol: etat.phase === 'choixTheme' ? etat.survol : undefined,
    mises: m && m.type === 'mise' ? (['resultat'].includes(etat.phase) ? etat.mises : Object.fromEntries(Object.keys(etat.mises).map((k) => [k, true]))) : undefined, finMiseA: etat.phase === 'mise' ? etat.finMiseA : undefined, choixMises: R.mise.mises, plafondMise: R.mise.plafond, tapisFaits: m && m.type === 'mise' ? m.tapis || [] : undefined,
    question: montrerQ ? Object.assign({
      uid: q.uid, n: q.n, total: q.total, type: q.type, texte: q.texte, choix: q.choix,
      image: q.image || null, visuel: q.visuel || undefined, theme: themePublic(themes.find((t) => t.id === q.themeId)),
      audio: q.audio || null, depart: q.depart || undefined, extrait: DUREE, morceau: ['resultat', 'boom'].includes(etat.phase) ? q.morceau || null : null,
      ouvreA: q.ouvreA, finA: q.finA, duree: q.duree, nombre: q.nombre || undefined, dite: q.dite || undefined, epreuve: q.epreuve ? epreuvePublique(q) : undefined,
    }, MODE_TEST ? { _bonne: q.bonne, _valeur: q.valeur, _suite: q.suite, _limite: q.limite } : {}) : null,
    repondu: Object.fromEntries(Object.keys(etat.reponses).map((k) => [k, true])),
    vus: montrerQ && etat.joueurs.some((j) => j.espion) ? Object.fromEntries(Object.entries(etat.reponses).map(([k, r]) => [k, r.valeur != null ? r.valeur : r.choix])) : undefined,
    porteurId: etat.porteurId, buzzeurId: etat.buzzeurId, finReponseA: etat.finReponseA,
    aide: etat.phase === 'aide' ? etat.aide : null,
    cible: etat.cible, transfert: etat.transfert, resultat: etat.resultat, boom: etat.boom, final: etat.final, cadeau: etat.cadeau && Object.fromEntries(Object.entries(etat.cadeau).filter(([k]) => k[0] !== '_')),
    historique: historiquePublic(),
  };
}

// ---------------------------------------------------------------- diffusion (SSE)
const flux = new Set(), POULS = 1000; let revision = 0;
const paquet = (evenement, objet) => 'event: ' + evenement + '\ndata: ' + JSON.stringify(objet) + '\n\n';
function ecrire(f, data) { try { if (f.res.writableLength > 3e6) f.res.destroy(); else f.res.write(data); } catch { /* flux fermé */ } }      // un téléphone parti sans prévenir ne garde pas des mégaoctets en attente
function envoyer(evenement, objet) { const data = paquet(evenement, objet); for (const f of flux) ecrire(f, data); }
/** l'état de la partie, pour tout le monde. La liste des thèmes et les anciennes parties pèsent les trois quarts du message : pendant une question, on ne les renvoie pas à qui les a déjà. */
function diffuser() {
  revision++; const e = etatPublic(), tout = paquet('etat', e), alleger = !['accueil', 'choixTheme', 'final'].includes(etat.phase); let leger = null;
  for (const f of flux) if (alleger && f.v && f.tout) ecrire(f, leger || (leger = paquet('etat', Object.assign({}, e, { themes: undefined, historique: undefined })))); else { ecrire(f, tout); f.tout = true; }
}
// la vue dans le plateau : la télé raconte ce qu'elle montre, et seuls les téléphones qui regardent le reçoivent. Personne ne regarde : rien ne circule.
const regards = new Set(), ecransTele = new Map(), ECRANS = ['mur', 'dalles', 'bandeau'];
function compterRegards(neuf) { for (const p of [...regards]) if (![...flux].some((f) => f.pid === p)) regards.delete(p); const d = paquet('regards', { n: regards.size, neuf: !!neuf }); for (const f of flux) if (f.pid === 'tv') ecrire(f, d); }
function raconter(texte) { const d = 'event: scene\ndata: ' + texte + '\n\n'; for (const f of flux) if (regards.has(f.pid)) ecrire(f, d); }
// Une seule page mène l'émission sur la télé. On choisit celle qu'on voit ; à égalité, la dernière ouverte. Les autres se taisent (tv.js, « regie »).
const pages = new Map(); let meneuse = '';
function placerPage(page, vue, ici) { if (!page) return; const p = pages.get(page) || { t: Date.now() }; if (ici || (vue && p.vue === false)) p.t = Date.now(); p.vue = vue; pages.set(page, p); setImmediate(regie); }
function regie() {
  const L = [...flux].filter((f) => f.pid === 'tv' && f.page), la = new Set(L.map((f) => f.page)); for (const k of pages.keys()) if (!la.has(k) && Date.now() - pages.get(k).t > 60000) pages.delete(k); if (!L.length) return;
  const note = (f) => { const p = pages.get(f.page) || {}; return (p.vue ? 1e14 : 0) + (p.t || 0); }; meneuse = L.reduce((a, b) => (note(b) > note(a) ? b : a)).page; for (const f of L) { const oui = f.page === meneuse; if (f.mene !== oui) { f.mene = oui; ecrire(f, paquet('regie', { oui })); } }
}
// un battement par seconde : la télé et les téléphones savent tout de suite que la liaison est coupée, et gardent la même heure que ce PC
setInterval(() => { if (flux.size) envoyer('pouls', { t: Date.now(), r: revision }); }, POULS).unref();
// les derniers effets sont numérotés pour Unreal, qui les lit par /api/etat?depuis=N
const journalFx = [], BAVARDS = new Set(['pompe', 'note', 'trait', 'tele', 'pas', 'ecrit', 'cache']); let numeroFx = 0;
const PRIX = require('./lib/prix')();      // ce que chacun fait de remarquable, pour les prix de la fin
const fx = (type, d = {}) => {
  if (!['accueil', 'final', 'cadeau'].includes(etat.phase)) PRIX.vu(type, d);
  if (!BAVARDS.has(type)) { journalFx.push(Object.assign({ n: ++numeroFx, type }, d)); if (journalFx.length > 60) journalFx.shift(); }
  envoyer('fx', Object.assign({ type }, d));
};

// à minuit, le 31 décembre, les téléphones souhaitent la bonne année (la télé, elle, compte à rebours toute seule)
function reveillon() {
  const d = new Date(); if (d.getMonth() !== 11 && !process.env.GUZ_MINUIT) return;
  const ms = process.env.GUZ_MINUIT ? Number(process.env.GUZ_MINUIT) * 1000 : new Date(d.getFullYear() + 1, 0, 1) - d; if (ms > 2e9) return;
  setTimeout(() => fx('nouvelAn', { an: d.getFullYear() + 1 }), ms).unref();
}

// ---------------------------------------------------------------- minuterie de phase
let minuterie = null, minuterieFn = null, minuterieA = 0;
function annuler() { if (minuterie) clearTimeout(minuterie); minuterie = null; minuterieFn = null; }
function planifierMs(delai, fn) {
  annuler();
  minuterieFn = fn; armer(delai);
}
function armer(delai) { minuterieA = Date.now() + Math.max(0, delai); minuterie = setTimeout(() => { const f = minuterieFn; minuterie = null; minuterieFn = null; if (f) f(); }, Math.max(0, delai)); }
const planifier = (sec, fn) => planifierMs(ms(sec), fn);
// ---------------------------------------------------------------- la pause
// Tout s'arrête : les chronos, les réponses, la musique. On en profite pour laisser revenir quelqu'un. À la reprise, chaque heure de fin est repoussée d'autant.
const PERMIS_EN_PAUSE = new Set(['regard', 'rejoindre', 'profilJoueur', 'reprendre', 'danse', 'buzzer', 'mesure', 'arreter', 'tele']);
function mettreEnPause(par, vide) {
  if (etat.pause) return oui();
  if (etat.phase === 'accueil' || etat.phase === 'final') return non('Il n\'y a rien à mettre en pause.');
  const t = Date.now(); etat.pause = { depuis: t, par: par || null, vide: !!vide, finA: 0, reste: minuterie ? Math.max(0, minuterieA - t) : null };
  if (minuterie) clearTimeout(minuterie); minuterie = null; diffuser(); return oui();
}
function reprendre() {
  const p = etat.pause; if (!p) return non('Le jeu n\'est pas en pause.'); if (p.finA) return oui();
  p.finA = Date.now() + ms(3.2); p.fil = setTimeout(finPause, ms(3.2)); diffuser(); return oui();
}
function decaler(d) {
  const plus = (o, ...L) => { if (o) for (const k of L) if (o[k]) o[k] += d; }, q = etat.q, m = manche();
  plus(etat, 'finChoixA', 'finMiseA', 'finReponseA'); plus(etat.instant, 'finA'); plus(etat.cible, 'finA'); plus(etat.cadeau, 'finA', 'ouvertA'); plus(m, 'tapisA'); plus(q, 'ouvreA', 'finA', 'finReelle', 'montreA', 'debutA', 'vertA', 'departA', 'rideauA'); if (q) { plus(q.leurre, 'a'); if (q.pas) for (const p of Object.values(q.pas)) plus(p, 'r', 'fin'); }
  if (q && q.ballons) for (const b of Object.values(q.ballons)) plus(b, 't', 'r'); for (const x of Object.values(etat.reponses)) plus(x, 't'); for (const j of etat.joueurs) plus(j, 'gelJusqua');
}
function finPause() {
  const p = etat.pause; if (!p) return; clearTimeout(p.fil); const t = Date.now(), q = etat.q; etat.pause = null; let reste = p.reste;
  if (q && q.epreuve === 'echo' && etat.phase === 'question' && p.depuis < q.ouvreA) {                       // l'écho s'est arrêté au milieu de sa mélodie : on la rejoue du début
    decaler(t - p.depuis); q.montreA = t + ms(0.9); q.ouvreA = q.montreA + q.pas * q.suite.length + ms(0.35); q.finA = q.finReelle = q.ouvreA + q.duree; reste = q.finReelle - t; q.reprise = (q.reprise || 0) + 1;
  } else if (q && E6.a(q.epreuve) && etat.phase === 'question' && E6.aRejouer(q, p.depuis) && !connectes().every((j) => etat.reponses[j.id])) { decaler(t - p.depuis); E6.rejouer(q, t); reste = q.finReelle - t + ms(R.trajet); }      // rien à regarder pendant la pause : on recommence l'épreuve
  else decaler(t - p.depuis);
  if (reste != null && minuterieFn) armer(reste); diffuser();
}
const oublierPause = () => { if (etat.pause) { clearTimeout(etat.pause.fil); etat.pause = null; } };

function passer() {
  if (etat.pause || !minuterieFn || !PASSABLES.has(etat.phase)) return false;
  if (etat.phase === 'aide') { annuler(); etat.aide = null; etat.reglages.aide = false; mancheSuivante(); return true; }          // on passe toute la présentation, pas une page
  const f = minuterieFn; annuler(); f(); return true;
}

// ---------------------------------------------------------------- six épreuves dans leur propre fichier
const E6 = require('./lib/epreuves')({ piocher: (L) => piocher(L), R, ms, hasard, choisir, melanger, formulation: (id, L) => formulation(id, L), connectes: () => connectes(), joueur: (id) => joueur(id), gagner: (j, p) => gagner(j, p), perdre: (j, p) => perdre(j, p), erreurBanco: (j) => erreurBanco(j), fx, oui: (x) => oui(x), non: (e) => non(e), planifier, planifierMs, diffuser: () => diffuser(), jeu: () => etat, cle, clore: () => cloreSpeciale(), tempsEcoule: () => tempsEcoule() });
// ---------------------------------------------------------------- questions
// chaque question a plusieurs formulations et une réserve de mauvaises réponses : elle ne revient jamais tout à fait pareille
const dernieresFormes = new Map();
// voix ElevenLabs : tant que Guz n'a enregistré que certaines tournures d'une question, on garde celles-là, pour qu'il ait toujours la même voix
let VOIX = {}, installation = null;
function relireVoix() { try { VOIX = JSON.parse(fs.readFileSync(path.join(DOSSIER_PUBLIC, 'voix-elevenlabs', 'index.json'), 'utf8')).fichiers || {}; } catch { VOIX = {}; } }
function formulation(id, toutes) {
  const dites = toutes.filter((x) => VOIX['guz|' + x]), liste = dites.length ? dites : toutes;
  const l = liste.length > 1 ? liste.filter((x) => x !== dernieresFormes.get(id)) : liste, x = choisir(l);
  dernieresFormes.set(id, x); return x;
}
const imageMorceau = (titre) => POCHETTES[cle(titre)] || null;
function fabriquer(t, b) {
  if (b.type === 'texte') {
    const choix = melanger([b.bonne, ...melanger(b.fausses).slice(0, 3)]);
    return { uid: ++compteurQ, id: b.id, themeId: t.id, type: 'texte', texte: formulation(b.id, [b.q, ...b.variantes]), choix: choix.map((x) => ({ t: x })), bonne: choix.indexOf(b.bonne), info: b.info, visuel: b.visuel,
      image: PHOTOS.photo(b.photo) ? PHOTOS.photo(b.photo) : !b.image ? null : b.image.startsWith('/') ? b.image : '/theme-image/' + encodeURIComponent(t.id) + '/' + encodeURIComponent(b.image) };
  }
  if (b.deezer) extraitEnLigne(b.deezer).catch(() => {});
  const morceau = { titre: b.titre, artiste: b.artiste, image: imageMorceau(b.titre), source: b.deezer ? 'Deezer' : '' }, graine = Math.round(Math.random() * 1e4) / 1e4;
  const base = { uid: ++compteurQ, id: b.id, themeId: t.id, type: 'audio', info: '', morceau, depart: t.depart, audio: (b.deezer ? '/extrait-deezer/' + b.deezer : '/extrait/' + encodeURIComponent(t.id) + '/' + encodeURIComponent(b.fichier)) + '?g=' + graine };
  const tous = [...melanger(t.pistes.filter((p) => p !== b)), ...melanger(t.leurres).map((l) => decoderPiste(l + '.x'))];
  const reserve = () => melanger(themes.filter((x) => x !== t).flatMap((x) => x.pistes));
  // une fois sur trois, on demande qui chante plutôt que le titre
  if (b.artiste && cle(b.artiste) !== 'traditionnel' && Math.random() < 0.34) {
    const vus = new Set([cle(b.artiste)]), noms = [];
    for (const p of [...tous, ...reserve()]) { const k = cle(p.artiste || ''); if (!k || k === 'traditionnel' || vus.has(k) || [...vus].some((v) => v.includes(k) || k.includes(v)) || noms.length >= 3) continue; vus.add(k); noms.push(p.artiste); }
    if (noms.length === 3) {
      const choix = melanger([b.artiste, ...noms]);
      return Object.assign(base, { texte: formulation('artiste', ['Qui est derrière ce morceau ?', 'C\'est de qui, ça ?', 'Quel artiste entends-tu ?']), choix: choix.map((x) => ({ t: x })), bonne: choix.indexOf(b.artiste) });
    }
  }
  const vus = new Set([cle(b.titre)]), leurres = [];
  const ajouter = (titre, artiste) => {
    const k = cle(titre);
    if (!titre || vus.has(k) || leurres.length >= 3) return;
    vus.add(k); leurres.push({ t: titre, s: artiste || '', i: imageMorceau(titre) });
  };
  for (const p of tous) ajouter(p.titre, p.artiste);
  if (leurres.length < 3) for (const p of reserve()) ajouter(p.titre, p.artiste);
  if (!leurres.length) return null;
  const bonne = { t: b.titre, s: b.artiste, i: morceau.image }, choix = melanger([bonne, ...leurres]);
  if (!choix.every((c) => c.i)) for (const c of choix) delete c.i;                 // toutes les pochettes, ou aucune : sinon l'image trahirait la réponse
  return Object.assign(base, { texte: formulation('titre', ['Quel est ce titre ?', 'Comment s\'appelle ce morceau ?', 'Tu reconnais ? Donne le titre.', 'Ça s\'appelle comment ?']), choix, bonne: choix.indexOf(bonne) });
}

// ce que la télé et les téléphones ont le droit de savoir d'une épreuve en cours
function epreuvePublique(q) {
  const fini = etat.phase === 'resultat'; if (E6.a(q.epreuve)) return E6.publique(q, fini);
  if (q.epreuve === 'ballon') return { type: 'ballon', ballons: Object.fromEntries(Object.entries(q.ballons).map(([k, b]) => [k, { n: b.n, t: b.t, creve: b.creve, c: b.c }])), fuite: R.ballon.fuite * VITESSE, repos: ms(R.ballon.repos), max: R.ballon.limite[1], tendu: q.limite * 0.8, limite: fini ? q.limite : undefined };
  if (q.epreuve === 'echo') return { type: 'echo', suite: q.suite, montreA: q.montreA, pas: q.pas, faits: q.faits, rates: q.rates };
  if (q.epreuve === 'dessin') return { type: 'dessin', artiste: q.artiste, debutA: q.debutA, mot: fini ? q.mot : undefined };
  return { type: q.epreuve, qui: q.qui, votes: fini ? q.votes : undefined, elus: fini ? q.elus : undefined };
}
function questionEpreuve(m) {
  const base = { uid: ++compteurQ, id: m.type + '#' + compteurQ, themeId: null, type: 'texte', info: '', image: null, epreuve: m.type, choix: [], bonne: -1 }, C = connectes(); if (E6.a(m.type)) return E6.creer(m.type, base, m, SPECIALES[m.type]);
  if (m.type === 'ballon') return { ...base, ballons: {}, limite: Math.round(hasard(...R.ballon.limite)), texte: formulation('ballon', ['Gonflez ! Mais pas trop.', 'Le plus gros ballon gagne. Sauf s\'il éclate.', 'Pompez, pompez… et sentez le moment où ça va péter.']) };
  if (m.type === 'echo') {                                                             // quatre notes, jamais trois fois de suite la même
    const l = R.echo.longueurs[Math.min(m.n, R.echo.longueurs.length - 1)], suite = []; while (suite.length < l) { const x = Math.floor(Math.random() * 4); if (suite.length < 2 || x !== suite[suite.length - 1] || x !== suite[suite.length - 2]) suite.push(x); }
    return { ...base, suite, faits: {}, rates: {}, texte: formulation('echo', ['Regardez, écoutez, et refaites pareil.', 'Ouvrez les oreilles, et retenez l\'ordre.', 'Attention, ça va s\'allumer. Retenez tout.']) };
  }
  if (m.type === 'dessin') {
    if (!m.ordre) m.ordre = []; const libres = C.filter((j) => !m.ordre.includes(j.id)), j = choisir(libres.length ? libres : C.filter((x) => x.id !== m.ordre[m.ordre.length - 1])); if (!j || C.length < 2) return null; if (!libres.length) m.ordre = []; m.ordre.push(j.id);
    const q = { ...base, artiste: j.id, texte: `Qu'est-ce que ${j.nom} dessine ?`, dite: formulation('dessin', ['Alors, c\'est quoi, ce chef-d\'œuvre ?', 'Qu\'est-ce que ça peut bien être ?', 'Vous voyez quoi, vous ?']) }; poserMot(q); etat.dessin = []; return q;
  }
  const b = C.length < 2 ? null : piocher(SPECIALES.quidenous); if (!b) return null;
  return { ...base, id: b.id, texte: b.q, qui: C.map((j) => j.id), choix: C.map((j) => ({ t: j.nom })) };
}
// le mot à dessiner, et trois mots qu'on pourrait confondre avec les premiers traits
function poserMot(q) {
  const b = piocher(SPECIALES.dessin);
  const choix = melanger([b.mot, ...melanger(b.proches).slice(0, 3)]); Object.assign(q, { mot: b.mot, choix: choix.map((t) => ({ t })), bonne: choix.indexOf(b.mot) });
}
function questionSpeciale(m) {
  const tous = (SPECIALES[m.type] || []).filter((x) => x.image || !x.photo || PHOTOS.photo(x.photo)), b = piocher(tous); if (!b) return null;
  const base = { uid: ++compteurQ, id: b.id, themeId: null, type: 'texte', info: b.info || '', image: PHOTOS.photo(b.photo) || b.image };
  if (m.type === 'vraifaux') return { ...base, texte: b.q, choix: [{ t: 'Vrai' }, { t: 'Faux' }], bonne: b.vrai ? 0 : 1 };
  if (m.type === 'nombre') return { ...base, texte: b.q, choix: [], bonne: -1, valeur: b.valeur, nombre: { min: b.min, max: b.max, pas: b.pas, unite: b.unite } };
  // image mystère : les mauvaises réponses sont du même genre, sinon la silhouette suffit
  const proches = melanger(tous.filter((x) => x !== b && x.genre === b.genre)), autres = melanger(tous.filter((x) => x !== b && x.genre !== b.genre)), choix = melanger([b.nom, ...[...proches, ...autres].slice(0, 3).map((x) => x.nom)]);
  return { ...base, texte: formulation('mystere', ['Qu\'est-ce que c\'est ?', 'Qu\'est-ce qui se cache là-dessous ?', 'Tu vois quoi, toi ?']), choix: choix.map((t) => ({ t })), bonne: choix.indexOf(b.nom) };
}
function tirerQuestion(m) {
  if (EPREUVES[m.type]) return questionEpreuve(m);
  if (SPECIALES[m.type]) return questionSpeciale(m);
  let candidats;
  if (m.type === 'battle') {
    // la bataille a ses propres questions, pour tout le monde, de plus en plus dures ; celles des thèmes ne viennent qu'en renfort
    const [a, b_] = R.battle.niveaux, niveau = m.n < a ? 1 : m.n < b_ ? 2 : 3, L = SPECIALES.bataille.filter((x) => x.niveau === niveau && !etat.utilisees.has(x.id));
    if (L.length) { const b = piocher(L), q = b && fabriquer({ id: null }, b); if (q) return q; }
    const tous = themesJouables(), ecrites = tous.filter((t) => t.pourTous).flatMap((t) => t.questions.map((b) => ({ t, b }))), secours = ecrites.length ? ecrites : tous.flatMap((t) => [...t.questions, ...t.pistes].map((b) => ({ t, b })));
    candidats = secours.filter((c) => !etat.utilisees.has(c.b.id)); if (!candidats.length) candidats = secours;
  } else {
    const t = themes.find((x) => x.id === m.themeId);
    if (!t) return null;
    const tous = [...t.questions, ...t.pistes].map((b) => ({ t, b }));
    const libres = tous.filter((c) => !etat.utilisees.has(c.b.id));
    candidats = libres.length ? libres : tous;
    if (candidats.length > 1) candidats = candidats.filter((c) => c.b.id !== m.derniere);
  }
  const fraiches = new Set(MEMOIRE.fraiches(candidats.map((c) => c.b)));
  for (const c of [...melanger(candidats.filter((x) => fraiches.has(x.b))), ...melanger(candidats.filter((x) => !fraiches.has(x.b)))]) {
    const q = fabriquer(c.t, c.b);
    if (q) { etat.utilisees.add(c.b.id); MEMOIRE.noter(c.b); m.derniere = c.b.id; return q; }
  }
  return null;
}

function effetSurQuestion(j, effet) {
  const q = etat.q;
  const enCours = q && (etat.phase === 'question' || etat.phase === 'reponseBuzz');
  if (!enCours) { j.attente[effet] = true; return; }
  if (effet === 'gel') j.gelJusqua = Math.max(Date.now(), q.ouvreA) + ms(R.gel);
  if (effet === 'bazar') j.bazar = true;
  if (effet === 'moitie') {
    const fausses = q.choix.map((_, i) => i).filter((i) => i !== q.bonne);
    j.caches = melanger(fausses).slice(0, Math.max(0, q.choix.length - 2));
  }
  if (effet === 'copie') j.espion = true;
}

function ouvrirQuestion() {
  const m = manche();
  if (!m) return finPartie();
  if (m.total && m.n >= m.total) return finManche();
  if (m.type === 'roquette') {
    const p = joueur(etat.porteurId);
    if (!p || !p.connecte || viesDe(m, p) < 1) { const c = enJeu(m); if (!c.length) return finManche(); etat.porteurId = choisir(c).id; }
  }
  if (m.type === 'mise' && !m.misee) return ouvrirMises(m);
  m.misee = false;
  const q = tirerQuestion(m);
  if (!q) return finManche();
  m.n++;
  const now = Date.now();
  q.n = m.n; q.total = m.total || 0;
  q.ouvreA = now + ms(q.type === 'audio' ? R.lectureAudio : R.lecture(q.texte || ''));
  if (q.epreuve === 'echo') { q.pas = ms(R.echo.note); q.montreA = q.ouvreA; q.ouvreA = q.montreA + q.pas * q.suite.length + ms(0.35); }      // d'abord la suite s'allume, ensuite on la refait
  if (q.epreuve === 'dessin') { q.debutA = now + ms(2.6); q.ouvreA = now + ms(R.dessin.avance); }                                   // le dessinateur a de l'avance, les propositions arrivent après
  q.duree = ms(R[m.type][q.type]);
  q.finA = q.ouvreA + q.duree;
  q.finReelle = m.type === 'roquette' ? q.ouvreA + Math.min(q.duree, Math.max(ms(1.5), m.meche)) : q.finA; if (E6.a(q.epreuve)) E6.caler(q);
  etat.q = q; etat.reponses = {}; etat.verrouilles = new Set(); etat.pertes = {};
  etat.buzzeurId = null; etat.cible = null; etat.transfert = null; etat.resultat = null; etat.boom = null;
  for (const j of etat.joueurs) { j.bazar = false; j.espion = false; j.caches = []; }
  etat.phase = 'question';
  for (const j of etat.joueurs) {
    const a = j.attente; j.attente = {};
    for (const e of Object.keys(a)) if ((SANS_EFFET[e] || []).includes(m.type) || (q.epreuve && e === 'copie' && !['quidenous', 'dessin', 'vestiaire', 'defile'].includes(q.epreuve))) j.attente[e] = true; else effetSurQuestion(j, e);
  }
  planifierMs(q.finReelle - Date.now() + ms(R.trajet), tempsEcoule);
  diffuser();
}

function tempsEcoule() {
  const m = manche();
  if (!m || !etat.q) return;
  if (m.type === 'chrono') return cloreChrono();
  if (m.type === 'battle') return cloreBattle();
  if (etat.q.etape === 'ecrire') return E6.ouvrirVote();                                // Le Baratin : on arrête d'inventer, on vote
  if (COLLECTIVES.has(m.type)) return cloreSpeciale();
  if (m.type === 'tomates') return duel && duel.q === etat.q ? planifierMs(ms(R.duel), tempsEcoule) : revelerTomates(null, null, 0);
  if (m.type === 'roquette') { bruler(); return m.meche <= 0 ? boom() : rateRoquette(-1); }
}

// points : atouts « double » et « banco »
// les étoiles des cartes : une par bonne réponse d'affilée, cinq au plus ; une erreur les éteint
function serie(j, ok) { if (!j) return; j.serie = ok ? (j.serie || 0) + 1 : 0; if (ok) { const r = etat.reponses[j.id], q = etat.q; PRIX.serie(j.id, j.serie); PRIX.bon(j.id, r && q && manche() && COLLECTIVES.has(manche().type) ? (r.t - q.ouvreA) / ms(1) : 0); } else if (etat.q && (!COLLECTIVES.has((manche() || {}).type) || etat.reponses[j.id])) PRIX.faux(j.id); }
function gagner(j, pts) {
  if (pts <= 0) return 0;
  if (j.double) { pts *= 2; j.double = false; }
  if (j.banco) { pts += R.bancoGain; j.banco = false; }
  j.score += pts;
  return pts;
}
function perdre(j, pts) {
  const x = Math.min(j.score, Math.max(0, pts));
  j.score -= x;
  return x;
}
function erreurBanco(j) {
  if (!j.banco) return 0;
  j.banco = false;
  return perdre(j, R.bancoPerte);
}

function reveler(resultats, sec, suite, extra) {
  if (manche() && COLLECTIVES.has(manche().type) && !EPREUVES[manche().type]) for (const [id, x] of Object.entries(resultats)) serie(joueur(id), x.ok);      // les épreuves ne font pas perdre ses étoiles
  else for (const [id, x] of Object.entries(resultats)) PRIX.epreuve(id, x);
  etat.resultat = Object.assign({ bonne: etat.q.bonne, resultats, info: etat.q.info || '', duree: ms(sec) }, extra || {});
  etat.phase = 'resultat';
  planifier(sec, suite || ouvrirQuestion);
  diffuser();
}

// ---- manche « Chrono » : tout le monde répond, la vitesse paie
function cloreChrono() {
  annuler();
  const q = etat.q, res = {};
  for (const j of etat.joueurs) {
    const r = etat.reponses[j.id];
    if (!r) { if (j.connecte) res[j.id] = { choix: -1, ok: false, gain: 0 }; continue; }
    const ok = r.choix === q.bonne;
    let gain = 0;
    if (ok) gain = gagner(j, Math.round((500 + (500 * Math.max(0, q.finA - r.t)) / q.duree) / 10) * 10);
    else gain = -erreurBanco(j);
    res[j.id] = { choix: r.choix, ok, gain };
  }
  reveler(res, R.chrono.resultat);
}

// ---- les manches spéciales : vrai ou faux, image mystère, juste nombre, enchères
function ouvrirMises(m) {
  etat.q = null; etat.resultat = null; etat.reponses = {}; etat.mises = {}; etat.phase = 'mise'; etat.finMiseA = Date.now() + ms(R.mise.pari);
  planifier(R.mise.pari, fermerMises); diffuser();
}
// ce qu'un joueur peut miser : ses points, et la maison en prête 100 à ceux qui n'ont plus rien
const plafond = (j) => Math.max(R.mise.pret, Math.min(R.mise.plafond, j.score));      // un tapis ne ruine personne, et ne fait pas gagner la partie à lui seul
function fermerMises() {
  annuler(); const m = manche(); if (!m || etat.phase !== 'mise') return;
  for (const j of connectes()) if (etat.mises[j.id] == null) etat.mises[j.id] = R.mise.pret;      // qui n'a rien dit mise le minimum
  m.misee = true; ouvrirQuestion();
}
function miser(j, v) {
  if (etat.phase !== 'mise') return non('Les mises sont fermées.');
  if (etat.mises[j.id] != null) return oui();                                          // déjà misé : une mise renvoyée par le wifi ne doit pas repousser la question
  const m = manche(), tapis = v === 'tapis'; if (!m.tapis) m.tapis = [];
  if (tapis && m.tapis.includes(j.id)) return non('Un seul tapis par manche !');      // sinon les scores doublent à chaque question
  const x = tapis ? plafond(j) : Number(v); if (!Number.isFinite(x) || x < R.mise.pret || x > plafond(j)) return non('Tu n\'as pas assez de points pour miser ça.');
  etat.mises[j.id] = Math.round(x); if (tapis) { m.tapis.push(j.id); m.tapisA = Date.now(); } fx('mise', { id: j.id, tapis });
  if (connectes().every((k) => etat.mises[k.id] != null)) planifier(Math.max(0.9, m.tapisA ? 2.7 - (Date.now() - m.tapisA) / 1000 * VITESSE : 0), fermerMises); diffuser();      // tout le monde a misé : le temps de voir la dernière mise, et d'entendre Guz si quelqu'un vient de tout miser
  return oui();
}
function cloreSpeciale() {
  annuler(); const q = etat.q, m = manche(), res = {}, L = etat.joueurs.filter((j) => j.connecte || etat.reponses[j.id]);
  if (q.epreuve) return cloreEpreuve(q, m, res, L);
  if (m.type === 'nombre') {                                                         // à plusieurs, on compare ; seul, on est jugé sur la distance au bon nombre
    const D = L.filter((j) => etat.reponses[j.id]).map((j) => ({ j, r: etat.reponses[j.id], e: Math.abs(etat.reponses[j.id].valeur - q.valeur) })).sort((a, b) => a.e - b.e || a.r.t - b.r.t), places = R.nombre.places, seul = L.length === 1;
    for (const j of L) res[j.id] = { choix: -1, ok: false, gain: 0, valeur: null };
    D.forEach((x, i) => { const pile = x.e < q.nombre.pas / 2 + 1e-9, pts = (seul ? Math.round(80 * Math.max(0, 1 - x.e / (q.nombre.max - q.nombre.min) / 0.25)) * 10 : places[i] || 0) + (pile ? R.nombre.pile : 0); res[x.j.id] = { choix: 0, ok: seul ? pts >= 400 : pts > 0 && (i === 0 || pile), gain: pts ? gagner(x.j, pts) : 0, valeur: x.r.valeur, rang: i + 1, pile }; });
    return reveler(res, R.nombre.resultat, ouvrirQuestion, { valeur: q.valeur, nombre: true });
  }
  for (const j of L) {
    const r = etat.reponses[j.id], ok = !!r && r.choix === q.bonne, reste = r ? Math.max(0, q.finA - r.t) / q.duree : 0; let gain = 0;
    if (m.type === 'vraifaux') gain = ok ? gagner(j, Math.round((R.vraifaux.gain + R.vraifaux.vitesse * reste) / 10) * 10) : r ? -(perdre(j, R.vraifaux.malus) + erreurBanco(j)) : 0;
    else if (m.type === 'image') gain = ok ? gagner(j, Math.round((300 + 700 * reste) / 10) * 10) : r ? -erreurBanco(j) : 0;
    else { const x = etat.mises[j.id] || 0; gain = ok ? gagner(j, x) : -(perdre(j, x) + (r ? erreurBanco(j) : 0)); }
    res[j.id] = { choix: r ? r.choix : -1, ok, gain, ...(m.type === 'mise' ? { mise: etat.mises[j.id] || 0 } : {}) };
  }
  reveler(res, R[m.type].resultat, ouvrirQuestion, m.type === 'mise' ? { mise: true } : {});
}
// ---- les épreuves : ballon, écho, gribouillage, qui de nous
// un ballon qu'on ne pompe plus fuit doucement : on calcule sa taille au moment où on la demande
const taille = (b, t) => (b ? Math.max(0, b.n - Math.max(0, t - b.t - ms(R.ballon.repos)) / 1000 * R.ballon.fuite * VITESSE) : 0);
// le téléphone envoie le total de ses coups (c) : si le wifi en perd un paquet, le suivant le rattrape. Les anciennes pages envoient des coups (n).
function pomper(j, m) {
  const q = etat.q, now = Date.now(); if (!q || q.epreuve !== 'ballon' || etat.phase !== 'question') return non('Pas maintenant.');
  if (now < q.ouvreA) return non('Trop tôt.'); if (now > q.finA + ms(R.trajet)) return non('Trop tard.'); if (j.gelJusqua > now) return non('Tu es gelé.');
  const b = q.ballons[j.id] || (q.ballons[j.id] = { n: 0, t: now, creve: false, reserve: 4, r: now, c: 0 }), total = Number.isFinite(m.c) ? Math.round(m.c) : null; if (b.creve) return Object.assign(non('Il a éclaté !'), { creve: true });
  const veut = total != null ? Math.max(0, total - b.c) : Math.max(1, Math.min(4, Math.round(Number(m.n) || 1))); if (total != null) b.c = Math.max(b.c, total);
  b.reserve = Math.min(total != null ? 14 : 4, b.reserve + (now - b.r) / 1000 * R.ballon.cadence * VITESSE); b.r = now; const k = Math.min(veut, Math.floor(b.reserve)); if (k < 1) return oui({ n: taille(b, now) });      // plus vite que ça, c'est un robot
  b.reserve -= k; b.n = taille(b, now) + k; b.t = now;
  if (b.n < q.limite) { fx('pompe', { id: j.id, n: Math.round(b.n * 10) / 10 }); return oui({ n: b.n }); }
  b.n = q.limite; b.creve = true; etat.reponses[j.id] = { choix: 0, t: now }; fx('creve', { id: j.id });
  if (connectes().every((x) => q.ballons[x.id] && q.ballons[x.id].creve)) planifier(1.5, cloreSpeciale); diffuser(); return oui({ n: b.n, creve: true });
}
function jouerNote(j, i) {
  const q = etat.q, now = Date.now(); if (!q || q.epreuve !== 'echo' || etat.phase !== 'question') return non('Pas maintenant.');
  if (now < q.ouvreA) return non('Attends la fin.'); if (j.gelJusqua > now) return non('Tu es gelé.'); if (etat.reponses[j.id]) return non('Tu as déjà fini.');
  if (!Number.isInteger(i) || i < 0 || i > 3) return non('Note inconnue.');
  const n = q.faits[j.id] || 0, juste = q.suite[n] === i; if (!juste && j.chance) { j.chance = false; fx('chance', { id: j.id }); diffuser(); return oui({ rejoue: true, n }); }
  if (juste) q.faits[j.id] = n + 1; else q.rates[j.id] = true; const fini = !juste || n + 1 >= q.suite.length; if (fini) etat.reponses[j.id] = { choix: 0, t: now, juste };
  fx('note', { id: j.id, i, juste, n: q.faits[j.id] || 0, fini }); if (fini) { if (connectes().every((x) => etat.reponses[x.id])) planifier(1.0, cloreSpeciale); diffuser(); }
  return oui({ juste, n: q.faits[j.id] || 0, fini });
}
// le dessin : des traits en coordonnées 0-1000, gardés pour ceux qui arrivent en cours de route
function tracer(j, m) {
  const q = etat.q; if (!q || q.epreuve !== 'dessin' || etat.phase !== 'question' || q.artiste !== j.id) return non('Ce n\'est pas à toi de dessiner.');
  if (m.efface) { etat.dessin = []; fx('trait', { efface: true }); return oui(); }
  if (m.annule) { const d = etat.dessin.length && etat.dessin[etat.dessin.length - 1].s; etat.dessin = etat.dessin.filter((x) => x.s !== d); fx('trait', { refait: true }); return oui(); }
  const p = Array.isArray(m.p) ? m.p.slice(0, 240).map((v) => Math.max(-20, Math.min(1020, Math.round(Number(v) || 0)))) : []; if (p.length < 2 || p.length % 2 || etat.dessin.length > 4000) return non();
  const x = { s: Math.max(0, Math.min(9999, Number(m.s) | 0)), c: Math.max(0, Math.min(7, Number(m.c) | 0)), e: Math.max(0, Math.min(3, Number(m.e) | 0)), p }; etat.dessin.push(x); fx('trait', x); return oui();
}
function motADessiner(j, change) {
  const q = etat.q; if (!q || q.epreuve !== 'dessin' || etat.phase !== 'question' || q.artiste !== j.id) return non('Pas maintenant.');
  if (change && !q.change && Date.now() < q.ouvreA) { q.change = true; poserMot(q); etat.dessin = []; fx('trait', { efface: true }); for (const x of etat.joueurs) if (x.caches.length) effetSurQuestion(x, 'moitie'); diffuser(); }
  return oui({ mot: q.mot, change: !q.change });
}
function cloreEpreuve(q, m, res, L) {
  const now = Math.min(Date.now(), q.finA), seul = L.length === 1, X = R[m.type]; if (E6.a(m.type)) { const plus = E6.clore(q, L, res); return reveler(res, X.resultat, ouvrirQuestion, { epreuve: m.type, ...plus }); }
  if (m.type === 'ballon') {
    const T = L.map((j) => ({ j, b: q.ballons[j.id], n: q.ballons[j.id] && !q.ballons[j.id].creve ? Math.round(taille(q.ballons[j.id], now)) : 0 })), max = Math.max(...T.map((x) => x.n), 0);
    for (const { j, b, n } of T) { const gros = n > 0 && n === max && (!seul || n >= q.limite * 0.82), pts = n * X.point + (gros ? (seul ? X.seul : X.gros) : 0); if (b) { b.n = b.creve ? q.limite : n; b.t = now + 1e7; } res[j.id] = { choix: b ? 0 : -1, ok: gros, gain: pts ? gagner(j, pts) : 0, taille: n, creve: !!(b && b.creve), gros }; }
    return reveler(res, X.resultat, ouvrirQuestion, { epreuve: 'ballon' });
  }
  if (m.type === 'echo') {
    for (const j of L) { const r = etat.reponses[j.id], n = q.faits[j.id] || 0, ok = !!r && r.juste, pts = n * X.juste + (ok ? X.complet + Math.round(X.rapide * Math.max(0, q.finA - r.t) / q.duree / 10) * 10 : 0); res[j.id] = { choix: r || n ? 0 : -1, ok, gain: pts ? gagner(j, pts) : 0, notes: n }; }
    return reveler(res, X.resultat, ouvrirQuestion, { epreuve: 'echo' });
  }
  if (m.type === 'dessin') {
    let n = 0; for (const j of L) { if (j.id === q.artiste) continue; const r = etat.reponses[j.id], ok = !!r && r.choix === q.bonne; if (ok) n++; res[j.id] = { choix: r ? r.choix : -1, ok, gain: ok ? gagner(j, Math.round((X.gain + X.vitesse * Math.max(0, q.finA - r.t) / q.duree) / 10) * 10) : r ? -erreurBanco(j) : 0 }; }
    const a = joueur(q.artiste); if (a) res[a.id] = { choix: 0, ok: n > 0, gain: n ? gagner(a, n * X.artiste) : 0, artiste: true, trouve: n }; return reveler(res, X.resultat, ouvrirQuestion, { epreuve: 'dessin' });
  }
  // qui de nous : la majorité a toujours raison
  const V = Object.fromEntries(q.qui.map((id) => [id, []])); for (const j of L) { const r = etat.reponses[j.id]; if (r && q.qui[r.choix]) V[q.qui[r.choix]].push(j.id); }
  const max = Math.max(0, ...Object.values(V).map((x) => x.length)), elus = max >= 2 || L.length <= 2 && max ? q.qui.filter((id) => V[id].length === max) : []; q.votes = V; q.elus = elus;
  for (const j of L) { const r = etat.reponses[j.id], vise = r && q.qui[r.choix], ok = !!r && elus.includes(vise), elu = elus.includes(j.id), pts = (ok ? X.gain : 0) + (elu ? X.elu : 0); res[j.id] = { choix: r ? r.choix : -1, ok, elu, gain: pts ? gagner(j, pts) : 0, voix: (V[j.id] || []).length }; }
  reveler(res, X.resultat, ouvrirQuestion, { epreuve: 'quidenous' });
}
function estimer(j, valeur, quand = Date.now()) {
  const q = etat.q, m = manche(), now = Date.now(); if (!q || !m || !q.nombre || etat.phase !== 'question') return non('Pas maintenant.');
  if (now < q.ouvreA) return non('Trop tôt.'); if (j.gelJusqua > now) return non('Tu es gelé.'); if (etat.reponses[j.id]) return non('Tu as déjà répondu.');
  const v = Number(valeur); if (!Number.isFinite(v) || v < q.nombre.min || v > q.nombre.max) return non('Nombre hors limites.');
  etat.reponses[j.id] = { choix: 0, valeur: v, t: Math.max(q.ouvreA, Math.min(quand, q.finA)) };
  if (connectes().every((x) => etat.reponses[x.id])) cloreSpeciale(); else diffuser();
  return oui();
}

// ---- manche « Roquette » : celui qui la porte doit répondre juste pour la renvoyer
function nouvelleMeche(m) {
  const t = themes.find((x) => x.id === m.themeId);
  const audio = t && !t.questions.length;
  const [a, b] = audio ? R.roquette.mecheAudio : R.roquette.meche, presse = R.roquette.presse[Math.min(m.tour || 0, R.roquette.presse.length - 1)];      // chaque roquette brûle un peu plus vite que la précédente
  m.meche = ms(hasard(a, b) * presse);
}
// la Roquette : deux vies chacun. Plus de vie, on regarde les autres
const viesDe = (m, j) => (m.vies ? (m.vies[j.id] == null ? (m.vies[j.id] = R.roquette.vies) : m.vies[j.id]) : 1);
const enJeu = (m) => connectes().filter((j) => viesDe(m, j) > 0);
function bruler() {
  const q = etat.q, m = manche();
  if (!q || q.brulee) return;
  q.brulee = true;
  m.meche -= Math.max(ms(1.6), Math.min(Date.now(), q.finReelle) - q.ouvreA);      // au moins un peu à chaque question : entre joueurs très rapides, elle n'exploserait jamais
}
function rateRoquette(choix) {
  const p = joueur(etat.porteurId);
  const perte = p && choix >= 0 ? erreurBanco(p) : 0, m = manche(); if (choix >= 0) m.meche = Math.max(ms(0.8), m.meche - ms(R.roquette.faute));      // une mauvaise réponse brûle un bout de mèche
  serie(p, false); fx('faux', { id: etat.porteurId });
  reveler({ [etat.porteurId]: { choix, ok: false, gain: -perte } }, R.roquette.rate, ouvrirQuestion, { court: true });
}
function boom() {
  annuler();
  const m = manche(), j = joueur(etat.porteurId);
  let perte = 0, protege = false, vies = null;
  if (j) {
    vies = viesDe(m, j);
    if (j.bouclier) { j.bouclier = false; protege = true; } else { perte = perdre(j, R.roquette.malus); vies = m.vies[j.id] = Math.max(0, vies - 1); }
  }
  m.fusees--; m.tour = (m.tour || 0) + 1;
  const reste = enJeu(m), fini = m.fusees <= 0 || reste.length <= 1, primes = {};
  if (fini) for (const x of reste) { const g = viesDe(m, x) >= R.roquette.vies ? R.roquette.intact : R.roquette.debout; x.score += g; primes[x.id] = g; }      // ceux qui tiennent encore debout sont payés
  etat.boom = { victimeId: j ? j.id : null, malus: perte, protege, vies, grille: vies === 0, fini, primes: fini ? primes : undefined, bonne: etat.q ? etat.q.bonne : -1 };
  etat.phase = 'boom';
  fx('boom', { id: j ? j.id : null, protege, vies, fini });
  planifier(R.roquette.boom + (fini ? R.roquette.bilan : 0), () => {
    if (fini) return finManche();
    const autres = enJeu(m).filter((x) => !j || x.id !== j.id);
    const suivant = autres.length ? choisir(autres) : j;
    if (!suivant) return finManche();
    etat.porteurId = suivant.id;
    nouvelleMeche(m);
    ouvrirQuestion();
  });
  diffuser();
}

// ---- manche « Tomates » : le premier qui buzze répond ; s'il a bon, il arrose qui il veut
let duel = null;
function buzz(j, quand = Date.now()) {
  const q = etat.q, m = manche(), now = Date.now();
  if (etat.phase !== 'question' || !m || m.type !== 'tomates') return non(etat.phase === 'reponseBuzz' ? 'Un autre a été plus rapide.' : 'Pas maintenant.');
  if (now < q.ouvreA) return non('Trop tôt.');
  if (j.gelJusqua > now) return non('Tu es gelé.');
  if (etat.verrouilles.has(j.id)) return non('Tu as déjà tenté ta chance.');
  if (duel && duel.q === q) { if (!duel.L.some((x) => x.j === j)) duel.L.push({ j, t: quand }); return oui(); }
  const D_ = duel = { q, L: [{ j, t: quand }] }, trancher = () => { if (duel === D_) duel = null; if (etat.pause || etat.phase !== 'question' || etat.q !== q) return; prendreLaMain(D_.L.sort((a, b) => a.t - b.t)[0].j); };
  // deux buzz presque en même temps : on attend l'autre un instant, puis on compare les doigts
  if (connectes().some((x) => x !== j && !etat.verrouilles.has(x.id) && !(x.gelJusqua > now))) setTimeout(trancher, ms(R.duel)); else trancher();
  return oui();
}
function prendreLaMain(j) {
  const q = etat.q, now = Date.now();
  annuler();
  q.restant = q.finA - now;
  etat.buzzeurId = j.id;
  etat.finReponseA = now + ms(R.tomates.reponse);
  etat.phase = 'reponseBuzz';
  fx('buzz', { id: j.id, buzzer: j.buzzer || 'classique' });
  planifierMs(ms(R.tomates.reponse) + ms(R.trajet), () => rateBuzz(j, -1));
  diffuser();
}
function rateBuzz(j, choix) {
  annuler();
  const q = etat.q;
  const perte = perdre(j, R.tomates.malus) + (choix >= 0 ? erreurBanco(j) : 0);
  etat.pertes[j.id] = { choix, ok: false, gain: -perte, rate: true };
  etat.verrouilles.add(j.id);
  etat.buzzeurId = null;
  serie(j, false); fx('autoTomate', { id: j.id, perte });
  const restants = connectes().filter((x) => !etat.verrouilles.has(x.id));
  if (!restants.length) return revelerTomates(null, null, 0);
  q.finA = Date.now() + Math.max(q.restant || 0, ms(5));
  q.finReelle = q.finA;
  etat.phase = 'question';
  planifierMs(q.finA - Date.now() + ms(R.trajet), tempsEcoule);
  diffuser();
}
function revelerTomates(gagnant, cible, perte, gain, miroir) {
  const res = Object.assign({}, etat.pertes);
  if (gagnant) res[gagnant.id] = { choix: etat.q.bonne, ok: true, gain: gain || 0 };
  if (cible) res[cible.id] = Object.assign(res[cible.id] || { choix: -1, ok: false }, { gain: ((res[cible.id] && res[cible.id].gain) || 0) - perte, tomate: true });
  etat.buzzeurId = null; etat.cible = null;
  reveler(res, R.tomates.resultat, ouvrirQuestion, { gagnantId: gagnant ? gagnant.id : null, cibleId: miroir ? miroir.id : cible ? cible.id : null, miroir: !!miroir || undefined });
}

// ---- choix d'une cible (roquette à renvoyer, tomate à lancer)
function demanderCible(j, raison, gain) {
  const visables = () => (raison === 'roquette' ? enJeu(manche()) : connectes()).filter((x) => x.id !== j.id), autres = visables();
  if (!autres.length) return raison === 'roquette' ? ouvrirQuestion() : revelerTomates(j, null, 0, gain);
  const sec = raison === 'roquette' ? R.roquette.cible : R.tomates.cible;
  etat.cible = { id: j.id, raison, finA: Date.now() + ms(sec), gain: gain || 0 };
  etat.phase = 'cible';
  planifier(sec, () => { const L = visables(); appliquerCible(j, choisir(L.length ? L : autres)); });
  diffuser();
}
function appliquerCible(j, c) {
  annuler();
  const raison = etat.cible ? etat.cible.raison : null;
  const gain = etat.cible ? etat.cible.gain : 0;
  if (raison === 'roquette') {
    const retour = !!c.miroir; if (retour) { c.miroir = false; fx('miroir', { id: c.id, de: j.id, atout: 'roquette' }); }
    etat.porteurId = retour ? j.id : c.id;
    etat.cible = null;
    etat.transfert = { de: j.id, a: etat.porteurId, par: retour ? c.id : undefined };
    etat.phase = 'transfert';
    fx('roquetteVers', { de: j.id, a: etat.porteurId, par: retour ? c.id : undefined });
    planifier(R.roquette.transfert * (retour ? 1.7 : 1), ouvrirQuestion);
    return diffuser();
  }
  let perte = 0, protege = false;
  if (c.miroir) {                                                                      // la tomate rebondit et revient chez son lanceur
    c.miroir = false; perte = perdre(j, R.tomates.vol); fx('tomate', { de: j.id, a: c.id, miroir: true, perte });
    return revelerTomates(j, j, perte, gain, c);
  }
  if (c.bouclier) { c.bouclier = false; protege = true; } else perte = perdre(c, R.tomates.vol);
  fx('tomate', { de: j.id, a: c.id, protege, perte });
  revelerTomates(j, c, perte, gain);
}

// ---- « Battle » finale : les points deviennent de l'énergie, le dernier debout gagne
function preparerBattle(m) {
  const max = Math.max(1, ...connectes().map((j) => j.score));
  for (const j of etat.joueurs) {
    j.sauve = false; if (j.connecte) { j.energie = R.battle.base + Math.round((R.battle.bonus * j.score) / max); j.elimine = false; }
    else { j.energie = 0; j.elimine = true; }
  }
  m.total = R.battle.max;
  m.ordre = [];
  m.jouee = true;
}
function cloreBattle() {
  annuler();
  const q = etat.q, m = manche(), n = m.n;
  const vivants = etat.joueurs.filter((j) => !j.elimine);
  const res = {}, bons = [];
  for (const j of vivants) {
    const r = etat.reponses[j.id];
    const ok = !!r && r.choix === q.bonne;
    res[j.id] = { choix: r ? r.choix : -1, ok, gain: ok ? 0 : -R.battle.perte(n), avant: j.energie };
    if (ok) bons.push({ j, t: r.t });
  }
  bons.sort((a, b) => a.t - b.t);
  if (bons.length) { res[bons[0].j.id].gain = R.battle.rapide; res[bons[0].j.id].rapide = true; }
  if (bons.length >= 3 && n >= 3) { const l = bons[bons.length - 1].j; res[l.id].gain = -R.battle.lent(n); res[l.id].lent = true; }      // le plus lent ne perd qu'un peu, et seulement quand on est nombreux à savoir
  for (const j of vivants) {
    j.energie = Math.max(0, Math.min(100, j.energie + res[j.id].gain));
    if (j.energie <= 0 && !j.sauve && n <= R.battle.chanceMax) { j.sauve = true; j.energie = R.battle.chance; res[j.id].sauve = true; fx('sauve', { id: j.id }); }      // la dernière chance : une seule, et elle ne tient qu'à un fil
  }
  let sortis = vivants.filter((j) => j.energie <= 0);
  if (sortis.length && sortis.length === vivants.length) {
    const survivant = sortis.slice().sort((a, b) => res[b.id].avant - res[a.id].avant || b.score - a.score)[0];
    survivant.energie = 1;
    sortis = sortis.filter((j) => j !== survivant);
  }
  sortis.sort((a, b) => res[a.id].avant - res[b.id].avant || a.score - b.score);
  for (const j of sortis) { j.elimine = true; m.ordre.push(j.id); res[j.id].elimine = true; fx('elimine', { id: j.id }); }
  const restants = etat.joueurs.filter((j) => !j.elimine);
  const fini = restants.length <= 1 || m.n >= m.total, duel = !fini && restants.length === 2 && !m.duel && etat.joueurs.filter((j) => j.energie != null).length > 2;
  if (duel) m.duel = restants.map((j) => j.id);
  reveler(res, R.battle.resultat + (sortis.length ? 2.2 : vivants.some((j) => res[j.id].sauve) ? 1.4 : 0) + (duel ? 3.8 : 0), fini ? finManche : ouvrirQuestion, { battle: true, duel: duel ? m.duel : undefined });
}

// ---------------------------------------------------------------- déroulé
const enumerer = (L) => (L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' et ' + L[L.length - 1]);
/** le meneur veut lancer : on attend ceux qui ne sont pas prêts, sauf s'il insiste. Puis trois, deux, un : le temps de ranger les tenues */
function demanderDepart(j, force) {
  if (etat.depart) return oui();
  rechargerThemes(); if (!themesJouables().length) return non('Aucun thème jouable dans le dossier « themes ».');
  if (!connectes().length) return non('Il faut au moins un joueur.');
  const L = connectes().filter((x) => x !== j && !x.pret); if (L.length && !force) return Object.assign(non(`On attend ${enumerer(L.map((x) => x.nom))}.`), { attend: L.map((x) => x.id) });
  if (!composer(connectes().length, etat.reglages.nb, true).length) return lancer();                  // lancer() dira ce qui ne va pas
  etat.depart = { finA: Date.now() + ms(R.depart) }; planifier(R.depart, () => { etat.depart = null; const r = lancer(); if (!r.ok) { fx('refus', { e: r.e }); diffuser(); } });
  fx('depart3', {}); diffuser(); return oui();
}
function lancer() {
  oublierPause(); rechargerThemes(); etat.depart = null;
  if (!themesJouables().length) return non('Aucun thème jouable dans le dossier « themes ».');
  if (!connectes().length) return non('Il faut au moins un joueur.');
  etat.utilisees = new Set();
  PRIX.vider(); for (const j of etat.joueurs) reinitJoueur(j);
  const types = composer(connectes().length, etat.reglages.nb); if (!types.length) return non(connectes().length < 2 ? 'Seul, aucun des mini-jeux gardés ne peut se jouer. Remets-en un.' : 'Aucun des mini-jeux gardés ne peut se jouer. Remets-en un.');
  etat.manches = types.map((type) => ({ type, themeId: null, n: 0, total: 0 }));
  etat.mancheIndex = -1;
  etat.q = null; etat.resultat = null; etat.final = null; etat.cadeau = null; etat.boom = null; etat.cible = null;
  etat.phase = 'intro'; etat.aide = null;
  // la télé mène l'intro et dit quand elle est finie ; sans télé, elle ne dure qu'un instant
  planifier([...flux].some((f) => f.pid === 'tv') ? R.introMax : R.intro, () => (etat.reglages.aide ? pageAide(0) : mancheSuivante()));
  diffuser();
  return oui();
}
// ---- la présentation : Ève montre comment on joue sur le grand mur, une page après l'autre
function pageAide(i) {
  const express = etat.reglages.nb <= 2, seul = connectes().length < 2, pages = ['bonjour', 'telephone', 'atouts', ...(express ? [] : ['programme']), 'fin'].filter((p) => !(seul && p === 'atouts'));
  if (i >= pages.length) { etat.aide = null; etat.reglages.aide = false; return mancheSuivante(); }      // vue une fois : la partie suivante démarre tout de suite, sauf si on la redemande
  etat.phase = 'aide'; etat.aide = { page: pages[i], n: i + 1, total: pages.length };
  planifier(R.aide[pages[i]], () => pageAide(i + 1));
  diffuser();
}
// le menu de la partie : une manche où on s'attaque, une épreuve où on joue, une où il faut savoir ; et jamais les mêmes deux fois de suite
let recentes = [];
const NB_MANCHES = { express: 2, complete: 5, marathon: 8 }, MAX_MANCHES = 15, formatDe = (nb) => Object.keys(NB_MANCHES).find((k) => NB_MANCHES[k] === nb) || 'libre-' + nb;
/** le menu pour n joueurs : le Chrono pour commencer, la Battle pour finir, et entre les deux on alterne attaque, épreuve et savoir */
function composer(n, nb, essai) {
  if (process.env.GUZ_MANCHES) return process.env.GUZ_MANCHES.split(',');
  const seul = n < 2, non_ = new Set(etat.reglages.exclus), pret = (t) => !non_.has(t) && (!SPECIALES[t] || SPECIALES[t].length >= 6) && n >= (JOUEURS_MIN[t] || 1), ancien = (t) => recentes.lastIndexOf(t);
  const F = { attaque: ['roquette', 'tomates'].filter(pret), jeu: Object.keys(EPREUVES).filter(pret), savoir: ['vraifaux', 'image', 'nombre', 'mise', ...(nb > 8 ? ['chrono'] : [])].filter(pret) };
  if (!Object.values(F).flat().length) { if (pret('chrono')) F.savoir = ['chrono']; else return pret('battle') ? ['battle'] : []; }
  const menu = [], combien = (t) => menu.filter((x) => x === t).length, fin = nb > 1 && pret('battle') ? ['battle'] : [], milieu = () => nb - fin.length - menu.length, parmi = (L) => { const K = L.filter(pret); return tirer(K.length ? K : Object.values(F).flat()); };
  if (seul || nb > 2) menu.push(parmi(['chrono'])); else if (nb === 2) menu.push(parmi([...F.jeu, 'chrono', 'vraifaux', 'image'])); else menu.push(parmi([...F.jeu, ...F.savoir, 'chrono']));
  function tirer(L) { return melanger(L).sort((a, b) => combien(a) - combien(b) || ancien(a) - ancien(b))[0]; }      // jamais jouée ce soir d'abord, puis la plus ancienne
  let tour = [];
  while (milieu() > 0) {
    if (!tour.length) { const avant = Object.keys(F).find((k) => F[k].includes(menu[menu.length - 1])); tour = melanger(Object.keys(F).filter((k) => F[k].length)); if (tour.length > 1 && tour[0] === avant) tour.push(tour.shift()); }
    const L = F[tour.shift()], neuves = L.filter((t) => !combien(t)), reste = Object.values(F).flat().some((t) => !combien(t)); if (!neuves.length && reste) continue;      // une famille épuisée laisse la place, tant qu'il reste des manches jamais vues
    const t = tirer(neuves.length ? neuves : L); if (t === menu[menu.length - 1] && Object.values(F).flat().length > 1) continue; menu.push(t);
  }
  if (!essai) recentes = [...recentes, ...menu.filter((t) => t !== 'chrono')].slice(-12); return [...menu, ...fin];
}
function reinitJoueur(j) {
  Object.assign(j, { score: 0, serie: 0, atout: true, gelJusqua: 0, bazar: false, caches: [], attente: {}, double: false, banco: false, bouclier: false, chance: false, miroir: false, espion: false, energie: null, elimine: false, sauve: false, pret: false, tenue: false });
}
// ---- les atouts reviennent toutes les trois manches : on peut donc s'en servir sans attendre
const rechargesDe = (nb) => { const L = []; for (let i = 3; i < nb - 1; i += 3) L.push(i); return L; }, instantsDe = (nb) => (nb > 2 ? [...new Set([1, ...rechargesDe(nb)])] : nb === 2 ? [1] : []);
let suiteInstant = null;
/** l'instant atout : avant une manche, chacun voit le sien en grand et décide. Il le joue, ou il le garde */
function instantAtout(suite) {
  const suivante = etat.manches[etat.mancheIndex + 1], C = connectes(), recharge = rechargesDe(etat.manches.length).includes(etat.mancheIndex + 1), rendus = [];
  if (recharge) for (const j of C) if (!j.atout) { j.atout = true; rendus.push(j.id); }
  const L = C.filter((j) => j.atout && (!suivante || suivante.type !== 'battle' || DONNEES.atouts[atoutDe(j)].battle)); if (C.length < 2 || !L.length || !suivante) return suite();
  etat.q = null; etat.resultat = null; etat.instant = { finA: Date.now() + ms(R.instant), duree: ms(R.instant), pour: L.map((j) => j.id), faits: {}, rendus, suivante: suivante.type }; etat.phase = 'atouts'; suiteInstant = suite;
  planifier(R.instant, finInstant); if (rendus.length) fx('recharge', { ids: rendus }); diffuser();
}
function finInstant() { const f = suiteInstant; suiteInstant = null; etat.instant = null; if (f) f(); }
function choisirInstant(j, quoi) {
  const I = etat.instant; if (etat.phase !== 'atouts' || !I || !I.pour.includes(j.id) || I.faits[j.id]) return false; I.faits[j.id] = quoi;
  if (I.pour.every((id) => I.faits[id] || !(joueur(id) || {}).connecte)) planifier(quoi === 'garde' ? 1.2 : 3.4, finInstant); diffuser(); return true;      // tout le monde a décidé : le temps de voir le dernier coup
}

function mancheSuivante() {
  etat.mancheIndex++;
  etat.q = null; etat.resultat = null; etat.boom = null; etat.cible = null; etat.transfert = null;
  etat.reponses = {}; etat.verrouilles = new Set();
  const m = manche();
  if (!m) return finPartie();
  if (m.type === 'battle') {
    if (connectes().length < 2) return finPartie();
    preparerBattle(m);
    return annoncer(m);
  }
  const c = connectes();
  if (!c.length) return finPartie();
  if (SANS_THEME.has(m.type)) return annoncer(m);                                   // ces manches ont leurs propres questions
  if (etat.mancheIndex === 0) etat.choisisseurId = meneur().id;
  else { const min = Math.min(...c.map((j) => j.score)); etat.choisisseurId = choisir(c.filter((j) => j.score === min)).id; }
  etat.proposes = proposer(); etat.survol = null; etat.finChoixA = Date.now() + ms(R.choixTheme);
  etat.phase = 'choixTheme';
  planifier(R.choixTheme, () => {
    const dispo = themesJouables();
    const neufs = dispo.filter((t) => !etat.manches.some((x) => x.themeId === t.id));
    choisirTheme(choisir(neufs.length ? neufs : dispo).id);
  });
  diffuser();
}
// neuf thèmes au choix sur la télé, jamais les mêmes d'une fois sur l'autre ; le téléphone montre aussi tous les autres
let dejaProposes = new Set();
function proposer() {
  const L = melanger(themesJouables().filter((t) => !etat.manches.some((x) => x.themeId === t.id))).sort((a, b) => (dejaProposes.has(a.id) - dejaProposes.has(b.id)) || ((b.saison === SAISON) - (a.saison === SAISON)));
  const sons = L.filter((t) => !t.questions.length).slice(0, 3), textes = L.filter((t) => t.questions.length).slice(0, 9 - sons.length), x = [...sons, ...textes]; for (const t of L) if (x.length < 9 && !x.includes(t)) x.push(t);
  if (dejaProposes.size > themesJouables().length - 9) dejaProposes = new Set(); for (const t of x) dejaProposes.add(t.id);
  return themes.filter((t) => x.includes(t)).map((t) => t.id);
}
function choisirTheme(id) {
  if (MODE_TEST && process.env.GUZ_THEME) id = process.env.GUZ_THEME;
  const m = manche();
  const t = themesJouables().find((x) => x.id === id);
  if (!m || !t || etat.phase !== 'choixTheme') return non('Thème indisponible.');
  annuler();
  m.themeId = t.id;
  annoncer(m);
  return oui();
}
function annoncer(m) {
  const t = themes.find((x) => x.id === m.themeId);
  const nb = t ? t.questions.length + t.pistes.length : 0;
  if (m.type === 'chrono') m.total = Math.max(1, Math.min(R.chrono.n, nb));
  if (m.type === 'tomates') m.total = Math.max(1, Math.min(R.tomates.n, nb));
  if (m.type === 'mise') m.total = Math.max(1, Math.min(R.mise.n, nb));
  if (EPREUVES[m.type]) m.total = m.type === 'dessin' ? Math.min(R.dessin.n, Math.max(2, connectes().length)) : R[m.type].n;
  else if (SPECIALES[m.type]) m.total = Math.max(1, Math.min(R[m.type].n, SPECIALES[m.type].length));
  if (m.type === 'roquette') {
    const c = connectes(); m.fusees = R.roquette.fusees[Math.min(R.roquette.fusees.length - 1, Math.max(0, c.length - 2))]; m.tour = 0; m.vies = Object.fromEntries(c.map((j) => [j.id, R.roquette.vies]));
    const max = Math.max(...c.map((j) => j.score));
    etat.porteurId = choisir(c.filter((j) => j.score === max)).id;
    nouvelleMeche(m);
  }
  etat.phase = 'annonceManche';
  planifier([...flux].some((f) => f.pid === 'tv') ? R.annonce[m.type] || 9 : Math.min(18, R.annonce[m.type] || 9), ouvrirQuestion);
  diffuser();
}
function finManche() {
  annuler();
  const m = manche();
  etat.q = null; etat.resultat = null; etat.cible = null; etat.transfert = null; etat.boom = null;
  etat.porteurId = null; etat.buzzeurId = null;
  if (!m || m.type === 'battle' || etat.mancheIndex >= etat.manches.length - 1) return finPartie();
  etat.phase = 'scores';
  planifier(R.scores, instantsDe(etat.manches.length).includes(etat.mancheIndex + 1) ? () => instantAtout(mancheSuivante) : mancheSuivante);
  diffuser();
}
function finPartie() {
  annuler();
  const b = etat.manches.find((m) => m.type === 'battle' && m.jouee);
  let ordre;
  if (b) {
    const vivants = etat.joueurs.filter((j) => !j.elimine && j.energie != null).sort((x, y) => y.energie - x.energie || y.score - x.score);
    const sortis = b.ordre.slice().reverse().map(joueur).filter(Boolean);
    const reste = etat.joueurs.filter((j) => !vivants.includes(j) && !sortis.includes(j)).sort((x, y) => y.score - x.score);
    ordre = [...vivants, ...sortis, ...reste];
  } else ordre = etat.joueurs.slice().sort((x, y) => y.score - x.score);
  etat.final = { battle: !!b, classement: ordre.map((j, i) => ({ id: j.id, nom: j.nom, perso: j.perso, couleur: j.couleur, motif: j.motif, score: j.score, rang: i + 1 })) };
  etat.final.prix = PRIX.decerner(ordre.filter((j) => j.connecte).map((j) => j.id), Object.fromEntries(ordre.map((j) => [j.id, j.score])));
  if (ordre.length) {
    const ancien = recordDe(etat.reglages.format), top = etat.final.classement.reduce((a, c) => (!a || c.score > a.score ? c : a), null);
    if (ancien && top && top.score > ancien.score) etat.final.record = { id: top.id, nom: top.nom, score: top.score, avant: ancien.score };
    parties.push({ date: new Date().toISOString(), format: etat.reglages.format, joueurs: etat.final.classement.map((c) => ({ nom: c.nom, perso: c.perso, score: c.score, rang: c.rang })) });
    if (!MODE_TEST || process.env.GUZ_TEST === 'ecrire') ecrireParties(parties);
  }
  etat.q = null; etat.resultat = null;
  for (const j of etat.joueurs) if (j.code) profils.partie(j.code, ordre[0] === j);
  if (!ordre.length || !joueur(ordre[0].id)) return montrerFinal();
  annoncerCadeau(ordre[0], ordre);
}
function montrerFinal() { annuler(); etat.phase = 'final'; diffuser(); }
// ---- le cadeau du gagnant : il l'ouvre sur son téléphone, Guz le lui remet sur le plateau
/** la chance d'un gros lot : rare, mais elle monte à chaque partie qui n'en a pas donné, et le soir du réveillon ils tombent plus souvent */
function chanceGros() {
  if (process.env.GUZ_GROS) return Number(process.env.GUZ_GROS);
  let sans = 0; for (let i = parties.length - 2; i >= 0 && !parties[i].gros && sans < 12; i--) sans++;
  const d = new Date(), fete = (d.getMonth() === 11 && d.getDate() === 31) || (d.getMonth() === 0 && d.getDate() === 1); return Math.min(0.6, fete ? 0.18 + 0.12 * sans : 0.07 + 0.045 * sans);
}
function annoncerCadeau(j, ordre) {
  // trois boîtes, trois objets tirés d'avance : c'est vraiment lui qui choisit, et on lui montre ensuite ce qu'il a laissé
  const L = []; while (L.length < 3) { const r = profils.tirer(j.code, SAISON, chanceGros(), L); if (!r) break; L.push(r.id); }
  etat.cadeau = { id: j.id, finA: Date.now() + ms(R.cadeau.attente), ouvert: false, objet: null, boites: L.length, choix: null, autres: null, _boites: L, _contre: ordre.slice(1).map((x) => x.nom) };
  etat.phase = 'cadeau';
  planifier(R.cadeau.attente, () => ouvrirCadeau());
  diffuser();
}
function ouvrirCadeau(n) {
  annuler();
  const c = etat.cadeau, j = c && joueur(c.id);
  if (!c || c.ouvert) return;
  c.choix = Number.isInteger(n) && n >= 0 && n < c._boites.length ? n : Math.floor(Math.random() * c._boites.length); c._objet = c._boites[c.choix];
  if (DONNEES.recompenses.some((x) => x.id === c._objet && x.gros) && parties.length) { parties[parties.length - 1].gros = c._objet; if (!MODE_TEST || process.env.GUZ_TEST === 'ecrire') ecrireParties(parties); }
  const t = { id: c._objet, date: new Date().toISOString(), contre: c._contre, score: j ? j.score : 0 };
  const lot = DONNEES.recompenses.find((x) => x.id === c._objet), dure = lot && lot.gros ? R.cadeau.depart + (DONNEES.arrivees[lot.gros.arrivee] || 5) + R.cadeau.vitrine : R.cadeau.remise;
  Object.assign(c, { ouvert: true, objet: c._objet, autres: c._boites.map((id, i) => ({ n: i, objet: id })).filter((x) => x.n !== c.choix), ouvertA: Date.now(), duree: ms(dure), tresor: t });
  if (j && j.code) profils.donner(j.code, t);
  fx('cadeau', { id: c.id, objet: c.objet, choix: c.choix, autres: c.autres });
  planifier(dure, montrerFinal);
  diffuser();
}
function retourAccueil() {
  annuler(); oublierPause();
  etat.joueurs = etat.joueurs.filter((j) => j.connecte);
  for (const j of etat.joueurs) reinitJoueur(j);
  Object.assign(etat, { phase: 'accueil', depart: null, instant: null, aide: null, mises: {}, manches: [], mancheIndex: -1, q: null, resultat: null, final: null, cadeau: null, boom: null, cible: null, transfert: null, porteurId: null, buzzeurId: null, choisisseurId: null });
  rechargerThemes();
  diffuser();
}

// ---------------------------------------------------------------- qui est là, qui est parti
// Un téléphone est là si sa liaison est ouverte et s'il donne signe de vie. Un wifi qui lâche ne prévient pas : au bout de neuf secondes de silence, on le compte parti.
const SILENCE = 9000;
function presence() {
  const t = Date.now(); let change = false;
  for (const j of etat.joueurs) {
    const la = [...flux].some((f) => f.pid === j.id && (!f.v || t - f.vu < SILENCE)) || t < (j.sursis || 0); if (la === j.connecte) continue;
    j.connecte = la; change = true; clearTimeout(j.depart);
    if (la) { if (j.partiA) fx('retour', { id: j.id }); j.partiA = 0; }
    else { j.partiA = t; fx('depart', { id: j.id }); j.depart = setTimeout(() => { if (!j.connecte && etat.phase === 'accueil') { etat.joueurs = etat.joueurs.filter((x) => x !== j); diffuser(); } }, ms(20)); }
  }
  if (change) { diffuser(); sansLui(); } return change;
}
/** quelqu'un est parti : la partie n'attend pas une réponse qui ne viendra plus */
function sansLui() {
  if (etat.pause) return; const C = connectes(), q = etat.q, m = manche(), t = Date.now(), parti = (id) => { const j = joueur(id); return !j || (!j.connecte && t - (j.partiA || 0) > ms(5)); };
  if (!C.length) { if (!['accueil', 'final'].includes(etat.phase) && etat.joueurs.some((j) => j.v)) mettreEnPause(null, true); return; }      // plus personne : on attend, au lieu de jouer dans le vide
  if (etat.phase === 'choixTheme' && parti(etat.choisisseurId)) { etat.choisisseurId = choisir(C).id; etat.survol = null; etat.finChoixA = Math.max(etat.finChoixA, t + ms(20)); if (minuterieFn) { const f = minuterieFn; planifierMs(etat.finChoixA - t, f); } return diffuser(); }
  if (etat.phase === 'mise' && C.every((j) => etat.mises[j.id] != null)) return fermerMises();
  if (etat.phase !== 'question' || !q || !m || t < q.ouvreA) return;
  if (q.epreuve === 'dessin' && parti(q.artiste)) return cloreSpeciale();
  if (q.epreuve === 'ballon' || !COLLECTIVES.has(m.type)) return;
  const attendus = C.filter((j) => !(m.type === 'battle' && j.elimine) && j.id !== q.artiste); if (attendus.length && attendus.every((j) => etat.reponses[j.id])) (m.type === 'chrono' ? cloreChrono : m.type === 'battle' ? cloreBattle : cloreSpeciale)();
}
setInterval(() => { if (etat.joueurs.length && !presence() && etat.joueurs.some((j) => !j.connecte)) sansLui(); }, 1000).unref();
/** les places que quelqu'un peut reprendre, avec son score et son atout */
const placePublique = (j, code) => ({ id: j.id, nom: j.nom, perso: j.perso, couleur: j.couleur, score: j.score, creation: j.creation || null, cv: j.cv || 0, images: Object.keys(j.images || {}), toi: !!code && j.code === code });
const enPartie = () => !['accueil', 'final'].includes(etat.phase);

// ---------------------------------------------------------------- actions des joueurs
const oui = (x) => Object.assign({ ok: true }, x || {});
const non = (e) => ({ ok: false, e: e || 'Action impossible.' });

// un personnage créé par un joueur : on ne garde que des valeurs connues et bornées
const ATELIER = require('./public/atelier/catalogue.json');
function nettoyerCreation(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return null;
  const parmi = (l, v, d) => (l.some((x) => x.id === v) ? v : d), couleur = (v, d) => (/^#[0-9a-fA-F]{6}$/.test(v) ? v : d), entier = (v, a, b, d) => (Number.isFinite(v) ? Math.max(a, Math.min(b, Math.round(v))) : d);
  const texte = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
  const o = { v: 1, sexe: c.sexe === 'h' ? 'h' : 'f', nom: texte(c.nom, 22), cri: texte(c.cri, 60), texte: texte(c.texte, 18), c: {} };
  for (const g of ATELIER.curseurs) for (const { id } of g.l) { const v = entier(c.c && c.c[id], id === 'age' ? 0 : -100, 100, 0); if (v) o.c[id] = v; }
  o.visage = entier(c.visage, 0, ATELIER.visages.length - 1, 0); o.peau = entier(c.peau, 0, ATELIER.peaux.length - 1, 1);
  for (const [k, l, d] of [['yeux', 'yeux', 'brown'], ['sourcils', 'sourcils', 'fins'], ['cils', 'cils', 'cils'], ['cheveux', 'cheveux', 'court'], ['barbe', 'barbes', 'aucune'], ['maq', 'maquillages', 'naturel'], ['tenue', 'tenues', 'manches'], ['chaussures', 'chaussures', 'baskets'], ['motif', 'motifs', 'uni'], ['chapeau', 'chapeaux', 'aucun'], ['lunettes', 'lunettes', 'aucune'], ['bijou', 'bijoux', 'aucun'], ['compagnon', 'compagnons', 'aucun']]) o[k] = parmi(ATELIER[l], c[k], d);
  for (const [k, d] of [['cCheveux', '#4A2E1F'], ['c1', '#2C6BE8'], ['c2', '#3A4254'], ['c3', '#F4F2F6'], ['cMotif', '#FFFFFF'], ['cChapeau', '#E8483B'], ['cTexte', '#FFFFFF']]) o[k] = couleur(c[k], d);
  o.comme = parmi(DONNEES.persos, c.comme, DONNEES.persos[0].id); o.atout = DONNEES.atouts[c.atout] ? c.atout : 'double'; o.objets = c.objets !== false; o.dessin = !!c.dessin;
  return o;
}
// portraits et dessin envoyés par le téléphone (petites images), gardés en mémoire le temps de la partie
function recevoirImages(m) {
  const j = m.pid && joueur(m.pid); if (!j || !j.creation) return non('Joueur inconnu.');
  j.images = {};
  for (const k of ['tete', 'carte', 'dessin']) {
    const x = /^data:image\/(webp|png|jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(m[k] || ''); if (!x) continue;
    const b = Buffer.from(x[2], 'base64'), sig = b.toString('latin1', 0, 12);
    if (b.length > 400000 || !(sig.startsWith('\x89PNG') || sig.startsWith('\xff\xd8') || (sig.startsWith('RIFF') && sig.slice(8) === 'WEBP'))) continue;
    j.images[k] = { type: 'image/' + x[1], b };
  }
  j.creation.dessin = !!j.images.dessin; j.cv = (j.cv || 0) + 1; diffuser();
  return oui();
}

function nettoyerProfil(m, j) {
  const p = {};
  if (m.nom != null) {
    let nom = String(m.nom).replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 12);
    if (nom) {
      let base = nom, i = 2;
      while (etat.joueurs.some((x) => x !== j && cle(x.nom) === cle(nom))) nom = base.slice(0, 10) + ' ' + i++;
      p.nom = nom;
    }
  }
  if (DONNEES.persos.some((x) => x.id === m.perso)) p.perso = m.perso;
  if (Number.isInteger(m.couleur) && m.couleur >= 0 && m.couleur < DONNEES.couleurs.length) p.couleur = m.couleur;
  if (Number.isInteger(m.motif) && m.motif >= 0 && m.motif < DONNEES.motifs.length) p.motif = m.motif;
  if (DONNEES.buzzers.some((x) => x.id === m.buzzer)) p.buzzer = m.buzzer;
  if (m.atoutId !== undefined) p.atoutId = DONNEES.atouts[m.atoutId] ? m.atoutId : null;
  if (m.creation !== undefined) { p.creation = nettoyerCreation(m.creation); if (p.creation) p.perso = p.creation.comme; }
  return p;
}

function rejoindre(m) {
  const deja = m.pid && joueur(m.pid);
  if (deja) { if ((m.code || !deja.code) && !m.prete) deja.code = profils.accorder(m.code, deja.nom, m.tresors).code; return oui({ pid: deja.id, profil: m.prete ? undefined : profils.lire(deja.code) }); }
  if (m.place) {                                                             // il jouait déjà : il reprend sa place, d'où il veut
    const j = joueur(m.place); if (!j) return non('Cette place n\'existe plus.'); if (j.connecte) return non(`${j.nom} est déjà revenu.`);
    j.sursis = Date.now() + ms(6); presence(); return oui({ pid: j.id, repris: true, profil: !m.code || m.code === j.code ? profils.lire(j.code) : undefined, prete: !!m.code && m.code !== j.code });
  }
  { const L = etat.joueurs.filter((j) => !j.connecte), n = cle(String(m.nom || '')), j = m.v && !m.neuf && n && L.find((x) => cle(x.nom) === n); if (j) return Object.assign(non(), { e: undefined, place: placePublique(j, m.code) }); }      // même prénom qu'un absent : c'est sûrement lui
  if (etat.joueurs.length >= R.maxJoueurs) return non(etat.joueurs.some((j) => !j.connecte) ? 'Le plateau est complet. Si tu jouais déjà, reprends ta place.' : 'Le plateau est complet (8 joueurs).');
  const p = nettoyerProfil(m, null);
  if (!p.nom) return non('Choisis un prénom ou un pseudo.');
  const libres = DONNEES.couleurs.map((_, i) => i).filter((i) => !etat.joueurs.some((x) => x.couleur === i));
  const j = {
    id: crypto.randomBytes(5).toString('hex'), nom: p.nom, v: !!m.v, sursis: 0,
    perso: p.perso || choisir(DONNEES.persos).id,
    couleur: p.couleur != null ? p.couleur : (libres.length ? libres[0] : 0),
    motif: p.motif || 0, connecte: false, creation: p.creation || null, cv: 0, images: {}, buzzer: p.buzzer || 'classique', atoutId: p.atoutId || null,
    code: profils.accorder(m.code, p.nom, m.tresors).code,
  };
  reinitJoueur(j);
  const m2 = manche();
  if (m2 && m2.type === 'battle') { j.energie = 0; j.elimine = true; }
  if (etat.phase === 'final') j.atout = false;
  etat.joueurs.push(j);
  fx('rejoint', { id: j.id });
  diffuser();
  return oui({ pid: j.id, profil: profils.lire(j.code) });
}

/** l'instant où le doigt s'est posé, à l'heure de ce PC. Un wifi lent ne coûte plus de points ; au-delà d'une seconde et demie, on ne remonte pas plus loin. */
const auDoigt = (m) => { const n = Date.now(), t = Number(m && m.t); return Number.isFinite(t) && t > 0 ? Math.max(n - 1500, Math.min(n, t)) : n; };
function repondre(j, choix, quand = Date.now()) {
  const q = etat.q, m = manche(), now = Date.now();
  if (!q || !m) return non('Pas de question en cours.');
  if (!Number.isInteger(choix) || choix < 0 || choix >= q.choix.length) return non('Réponse inconnue.');
  const faux = choix !== q.bonne;
  const rejoue = () => { j.chance = false; fx('chance', { id: j.id }); diffuser(); return oui({ rejoue: true }); };

  if (etat.phase === 'question') {
    if (now < q.ouvreA) return non('Trop tôt.');
    if (j.gelJusqua > now) return non('Tu es gelé.');
    if (m.type === 'nombre') return non('Choisis un nombre.');
    if (COLLECTIVES.has(m.type)) {
      if (m.type === 'battle' && j.elimine) return non('Tu es éliminé.');
      if (etat.reponses[j.id]) return non('Tu as déjà répondu.');
      if (q.artiste === j.id) return non('C\'est toi qui dessines !');
      if (q.epreuve && !['dessin', 'quidenous', 'vestiaire', 'baratin'].includes(q.epreuve)) return non('Pas de réponse à donner ici.');
      { const n = E6.refusVote(q, j, choix); if (n) return non(n); }
      if (faux && j.chance && q.bonne >= 0) return rejoue();
      etat.reponses[j.id] = { choix, t: Math.max(q.ouvreA, Math.min(quand, q.finA)) };
      const attendus = etat.joueurs.filter((x) => x.connecte && !(m.type === 'battle' && x.elimine) && x.id !== q.artiste);
      if (attendus.every((x) => etat.reponses[x.id])) (m.type === 'chrono' ? cloreChrono : m.type === 'battle' ? cloreBattle : cloreSpeciale)();
      else diffuser();
      return oui();
    }
    if (m.type === 'roquette') {
      if (j.id !== etat.porteurId) return non('La roquette n\'est pas sur toi.');
      if (faux && j.chance) return rejoue();
      annuler(); bruler();
      if (!faux) { const g = gagner(j, R.roquette.bonus); serie(j, true); fx('bon', { id: j.id }); demanderCible(j, 'roquette', g); }
      else if (m.meche <= 0) boom();
      else rateRoquette(choix);
      return oui();
    }
    return non('Il faut buzzer d\'abord.');
  }
  if (etat.phase === 'reponseBuzz') {
    if (j.id !== etat.buzzeurId) return non('Ce n\'est pas à toi de répondre.');
    if (faux && j.chance) return rejoue();
    annuler();
    if (!faux) { const g = gagner(j, R.tomates.gain); serie(j, true); fx('bon', { id: j.id }); demanderCible(j, 'tomate', g); }
    else rateBuzz(j, choix);
    return oui();
  }
  return non('Trop tard.');
}

function utiliserAtout(j, cibleId) {
  const def = DONNEES.atouts[atoutDe(j)];
  const idAtout = atoutDe(j);
  const m = manche();
  const enBattle = !!m && m.type === 'battle';
  if (!j.atout) return non('Ton atout est déjà utilisé.');
  if (!PHASES_ATOUT.has(etat.phase)) return non('Pas maintenant.');
  if (enBattle && !def.battle) return non('Cet atout ne marche pas pendant la battle.');
  if (enBattle && j.elimine) return non('Tu es éliminé.');
  if (etat.phase === 'atouts' && etat.instant.faits[j.id]) return non('Tu as déjà choisi.');
  if (m && etat.phase !== 'atouts' && ((SANS_EFFET[idAtout] || []).includes(m.type) || (idAtout === 'copie' && m.type === 'mise' && etat.phase !== 'question'))) return non('Cet atout ne servirait à rien ici. Garde-le.');
  let c = null;
  if (def.cible) {
    c = joueur(cibleId);
    if (!c || c.id === j.id || !c.connecte || (enBattle && c.elimine)) return non('Choisis un adversaire.');
  }
  j.atout = false;
  if (c && c.bouclier) {
    c.bouclier = false;
    fx('bouclier', { id: c.id, de: j.id, atout: idAtout });
    if (!choisirInstant(j, 'joue')) diffuser();
    return oui({ bloque: true });
  }
  // un miroir renvoie l'attaque à celui qui l'a lancée
  let sur = c, de = j; if (c && c.miroir) { c.miroir = false; fx('miroir', { id: c.id, de: j.id, atout: idAtout }); sur = j; de = c; }
  if (idAtout === 'gel') effetSurQuestion(sur, 'gel');
  else if (idAtout === 'bazar') effetSurQuestion(sur, 'bazar');
  else if (idAtout === 'moitie') effetSurQuestion(j, 'moitie');
  else if (idAtout === 'vol') { const x = perdre(sur, R.volAtout); de.score += x; }
  else if (idAtout === 'miroir') j.miroir = true;
  else if (idAtout === 'copie') effetSurQuestion(j, 'copie');
  else if (idAtout === 'double') j.double = true;
  else if (idAtout === 'banco') j.banco = true;
  else if (idAtout === 'bouclier') j.bouclier = true;
  else if (idAtout === 'chance') j.chance = true;
  fx('atout', { de: de.id, a: sur ? sur.id : null, atout: idAtout, retour: de !== j || undefined });
  if (!choisirInstant(j, 'joue')) diffuser();
  return oui(de !== j ? { retour: true } : {});
}

function agir(m) {
  const tv = m.pid === 'tv';
  if (m.a === 'rejoindre') return rejoindre(m);
  if (m.a === 'profilJoueur') {                         // collection consultée depuis le téléphone ou l'appli
    if (m.restaurer && !profils.lire(m.code)) return non('Aucun profil avec ce code ici.');
    return oui({ profil: m.restaurer ? profils.lire(m.code) : profils.accorder(m.code, m.nom, m.tresors) });
  }
  const j = tv ? null : joueur(m.pid);
  if (!tv && !j) return non('Joueur inconnu : rescanne le QR code.');
  const chef = tv || (meneur() && j.id === meneur().id);
  if (etat.pause && !PERMIS_EN_PAUSE.has(m.a)) return non('C\'est la pause.');
  switch (m.a) {
    case 'tele':                                          // la télé dit aux téléphones : le coup porte maintenant
      if (!tv) return non(); fx('tele', { quoi: String(m.quoi || '').slice(0, 20), id: joueur(m.id) ? m.id : undefined }); return oui();
    case 'regard':                                        // ce téléphone montre le plateau depuis la place de son joueur
      if (!j) return non(); if (m.oui) regards.add(j.id); else regards.delete(j.id); compterRegards(m.oui); return oui({ tele: [...flux].some((f) => f.pid === 'tv'), ecrans: Object.fromEntries([...ecransTele].map(([k, x]) => [k, x.n])) });
    case 'pause': return chef ? mettreEnPause(tv ? null : j.id) : non('Seul le meneur met le jeu en pause.');
    case 'reprendre': return chef || (etat.pause && etat.pause.par === j.id) ? reprendre() : non('Le meneur relance la partie.');
    case 'profil': {
      if (!j) return non();
      if (etat.phase !== 'accueil') return non('On ne change plus de tenue pendant la partie.');
      Object.assign(j, nettoyerProfil(m, j)); j.tenue = false;
      diffuser();
      return oui();
    }
    case 'danse': {                                       // les touches de danse : quand on n'a rien à répondre, son personnage danse sur la télé
      if (!j || !DONNEES.danses.some((x) => x.id === m.danse)) return non('Danse inconnue.');
      const occupe = !etat.pause && ((etat.phase === 'question' && !etat.reponses[j.id] && !etat.verrouilles.has(j.id) && !j.elimine) || (etat.phase === 'mise' && etat.mises[j.id] == null) || (etat.phase === 'reponseBuzz' && etat.buzzeurId === j.id) || (etat.phase === 'cadeau' && etat.cadeau && etat.cadeau.id === j.id));
      if (occupe) return non('Réponds d\'abord, tu danseras après.');
      if (Date.now() - (j.derniereDanse || 0) < 500) return oui();
      j.derniereDanse = Date.now(); fx('danse', { id: j.id, danse: m.danse });
      return oui();
    }
    case 'buzzer': {                                      // on peut changer de buzzer à tout moment
      if (!j || !DONNEES.buzzers.some((x) => x.id === m.buzzer)) return non('Buzzer inconnu.');
      if (j.buzzer !== m.buzzer) { j.buzzer = m.buzzer; fx('buzzer', { id: j.id, buzzer: j.buzzer }); diffuser(); }
      return oui();
    }
    case 'ouvrirCadeau':
      if (etat.phase !== 'cadeau' || !etat.cadeau || etat.cadeau.ouvert || !(tv || (j && j.id === etat.cadeau.id))) return non('Pas maintenant.');
      ouvrirCadeau(m.n == null ? undefined : Number(m.n));
      return oui();
    case 'reglage':
      if (!chef || etat.phase !== 'accueil') return non('Réservé au meneur, avant la partie.');
      if (NB_MANCHES[m.format]) Object.assign(etat.reglages, { format: m.format, nb: NB_MANCHES[m.format] });
      if (Number.isInteger(m.nb)) { const nb = Math.max(1, Math.min(MAX_MANCHES, m.nb)); Object.assign(etat.reglages, { nb, format: formatDe(nb) }); }
      if (typeof m.aide === 'boolean') etat.reglages.aide = m.aide;
      if (Array.isArray(m.exclus)) { const L = [...new Set(m.exclus)].filter((t) => R.annonce[t]); if (L.length >= Object.keys(R.annonce).length) return non('Garde au moins un mini-jeu.'); etat.reglages.exclus = L; }
      diffuser();
      return oui();
    case 'vitesseEssai':                                  // seulement pour les tests automatiques
      if (!MODE_TEST || !(m.v > 0)) return non('Non.');
      VITESSE = m.v;
      return oui();
    case 'lancer':
      if (!chef) return non('Seul le meneur lance la partie.');
      if (etat.phase !== 'accueil') return non('La partie est déjà lancée.');
      return demanderDepart(j, !!m.force);
    case 'pret':                                          // en salle d'attente : chacun dit quand il est prêt
      if (!j || etat.phase !== 'accueil') return non('La partie a déjà commencé.'); if (j.pret !== !!m.oui) { j.pret = !!m.oui; if (j.pret) j.tenue = false; fx('pret', { id: j.id, oui: j.pret, tous: connectes().every((x) => x.pret) || undefined }); diffuser(); } return oui();
    case 'tenue':                                         // il est en train de s'habiller : la télé le dit, et on l'attend
      if (!j || etat.phase !== 'accueil') return non(); if (!!j.tenue !== !!m.oui) { j.tenue = !!m.oui; if (j.tenue) j.pret = false; diffuser(); } return oui();
    case 'choisirAtout':                                  // on part avec l'atout qu'on veut, pas seulement celui du personnage
      if (!j || etat.phase !== 'accueil') return non('On choisit son atout avant la partie.'); if (m.id != null && !DONNEES.atouts[m.id]) return non('Atout inconnu.'); j.atoutId = m.id || null; diffuser(); return oui();
    case 'garder': return j && choisirInstant(j, 'garde') ? oui() : non('Pas maintenant.');
    case 'theme':
      if (!(tv || chef || j.id === etat.choisisseurId)) return non('Ce n\'est pas à toi de choisir.');
      return choisirTheme(m.themeId);
    case 'repondre': return j ? repondre(j, m.choix, auDoigt(m)) : non();
    case 'estimer': return j ? estimer(j, m.valeur, auDoigt(m)) : non();
    case 'miser': return j ? miser(j, m.mise) : non();
    case 'pompe': return j ? pomper(j, m) : non();
    case 'note': return j ? jouerNote(j, m.i) : non();
    case 'feu': case 'stop': case 'pas': case 'ecrire': case 'cacher': return j ? E6.A[m.a](j, m, auDoigt(m)) : non();
    case 'trait': return j ? tracer(j, m) : non();
    case 'mot': return j ? motADessiner(j, !!m.change) : non();
    case 'buzz': return j ? buzz(j, auDoigt(m)) : non();
    case 'cibler': {
      if (!j || etat.phase !== 'cible' || !etat.cible || etat.cible.id !== j.id) return non('Pas maintenant.');
      const c = joueur(m.cibleId);
      if (!c || c.id === j.id || !c.connecte) return non('Choisis un adversaire.');
      if (etat.cible.raison === 'roquette' && viesDe(manche(), c) < 1) return non(`${c.nom} n'a plus de vie.`);
      appliquerCible(j, c);
      return oui();
    }
    case 'atout': return j ? utiliserAtout(j, m.cibleId) : non();
    // Ève a fini sa phrase : la télé demande la suite (n : le numéro de la page qu'elle vient de montrer, ou de la manche)
    case 'suite':
      if (!tv || !minuterieFn) return non('Pas maintenant.');
      if (etat.phase === 'intro' && m.n === 'intro') { const f = minuterieFn; annuler(); f(); return oui(); }
      if (etat.phase === 'aide' && etat.aide && m.n === etat.aide.n) { const f = minuterieFn; annuler(); f(); return oui(); }
      if (etat.phase === 'annonceManche' && m.n === etat.mancheIndex) { const f = minuterieFn; annuler(); f(); return oui(); }
      return non('Pas maintenant.');
    case 'presente': if (!tv || etat.phase !== 'intro') return non('Pas maintenant.'); fx('presente', { id: String(m.id || ''), n: Number(m.n) || 0 }); return oui();      // la caméra arrive sur lui : son téléphone le sent
    case 'passer': return chef && passer() ? oui() : non('Rien à passer.');
    case 'rejouer':
      if (!chef || etat.phase !== 'final') return non('Pas maintenant.');
      retourAccueil();
      return oui();
    case 'mesure': {                                      // la fluidité de l'image sur la télé, gardée sur ce PC pour savoir quoi régler (donnees/image.json)
      if (!tv || MODE_TEST && process.env.GUZ_TEST !== 'ecrire') return oui();
      const nb = (v) => (Number.isFinite(v) ? Math.round(v * 100) / 100 : null), t = { quand: new Date().toISOString(), carte: String(m.carte || '').slice(0, 160), qualite: String(m.qualite || '').slice(0, 10), fenetre: String(m.fenetre || '').slice(0, 20), finesse: nb(m.finesse), msParImage: nb(m.ms), msCarteGraphique: nb(m.gpu), phase: etat.phase, joueurs: etat.joueurs.length };
      const f = path.join(DOSSIER_DONNEES, 'image.json'); fs.promises.readFile(f, 'utf8').then(JSON.parse).catch(() => []).then((L) => fs.promises.writeFile(f, JSON.stringify([...(Array.isArray(L) ? L : []), t].slice(-120), null, 1))).catch(() => {});
      return oui(); }
    case 'regie': if (!tv) return non(); placerPage(String(m.page || '').slice(0, 12), !!m.vue, !!m.ici); return oui();
    case 'survol':                                        // celui qui choisit fait défiler les affiches : la télé et les autres téléphones montrent celle qu'il regarde
      if (etat.phase !== 'choixTheme' || !j || etat.choisisseurId !== j.id || !themesJouables().some((t) => t.id === m.themeId)) return non('Pas maintenant.');
      if (etat.survol !== m.themeId) { etat.survol = m.themeId; diffuser(); } return oui();
    case 'maj':                                           // la nouvelle version proposée sur la télé
      if (!tv || etat.phase !== 'accueil') return non('Seulement depuis la télé, avant une partie.');
      MAJ.installer(); return oui();
    case 'arreter':
      if (!tv) return non('Réservé à la télé.');
      retourAccueil();
      return oui();
    default: return non('Action inconnue.');
  }
}

// ---------------------------------------------------------------- réseau
function adresses() {
  if (MODE_TEST && process.env.GUZ_ADRESSE) return process.env.GUZ_ADRESSE.split(',').map((ip) => ({ nom: 'essai', ip }));
  const liste = [];
  for (const [nom, infos] of Object.entries(os.networkInterfaces())) {
    for (const i of infos || []) {
      if (i.family !== 'IPv4' || i.internal) continue;
      let note = 0;
      if (/wi-?fi|wlan|wireless|ethernet|^en\d|^eth\d|^wl/i.test(nom)) note += 3;
      if (/vethernet|virtual|vmware|vbox|wsl|hyper-v|docker|tailscale|zerotier|loopback|bluetooth|tap|tun/i.test(nom)) note -= 6;
      if (i.address.startsWith('192.168.')) note += 3; else if (i.address.startsWith('10.')) note += 2; else if (/^172\.(1[6-9]|2\d|3[01])\./.test(i.address)) note += 1;
      if (i.address.startsWith('169.254.')) note -= 8;
      liste.push({ nom, ip: i.address, note });
    }
  }
  return liste.sort((a, b) => b.note - a.note);
}

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.gbin': 'application/octet-stream', '.apk': 'application/vnd.android.package-archive', '.webmanifest': 'application/manifest+json; charset=utf-8', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.glb': 'model/gltf-binary',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.oga': 'audio/ogg', '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.flac': 'audio/flac', '.opus': 'audio/ogg',
};

// les gros fichiers de données voyagent compressés (gardés en mémoire une fois calculés)
const compresses = new Map();
function servirCompresse(req, res, fichier, st, tete) {
  const cleF = fichier + '|' + st.mtimeMs + '|' + st.size, envoi = (b) => {
    tete['Content-Encoding'] = 'gzip'; tete['Content-Length'] = b.length; tete.Vary = 'Accept-Encoding'; delete tete['Accept-Ranges'];
    res.writeHead(200, tete); res.end(req.method === 'HEAD' ? undefined : b);
  };
  if (compresses.has(cleF)) return envoi(compresses.get(cleF));
  fs.readFile(fichier, (e, b) => {
    if (e) { res.writeHead(404); return res.end(); }
    zlib.gzip(b, { level: 6 }, (e2, z) => { if (e2) { res.writeHead(500); return res.end(); } compresses.set(cleF, z); envoi(z); });
  });
}

function servirFichier(req, res, base, relatif, cache) {
  const fichier = path.normalize(path.join(base, relatif));
  if (fichier !== base && !fichier.startsWith(base + path.sep)) { res.writeHead(403); return res.end(); }
  fs.stat(fichier, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Introuvable'); }
    const tete = { 'Content-Type': MIME[path.extname(fichier).toLowerCase()] || 'application/octet-stream', 'Accept-Ranges': 'bytes', 'Cache-Control': cache || 'no-cache' };
    // le téléphone garde les fichiers déjà reçus : s'ils n'ont pas changé, on lui répond « rien de neuf » au lieu de tout renvoyer
    if (!/^audio\//.test(tete['Content-Type'])) { tete.ETag = 'W/"' + st.size.toString(36) + '-' + Math.round(st.mtimeMs).toString(36) + '"'; if (!req.headers.range && req.headers['if-none-match'] === tete.ETag) { res.writeHead(304, { ETag: tete.ETag, 'Cache-Control': tete['Cache-Control'] }); return res.end(); } }
    if (/\.(gbin|glb|js|json|css)$/.test(fichier) && !req.headers.range && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) return servirCompresse(req, res, fichier, st, tete);
    const plage = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (plage && (plage[1] || plage[2])) {
      let debut = plage[1] ? Number(plage[1]) : Math.max(0, st.size - Number(plage[2]));
      let fin = plage[1] && plage[2] ? Math.min(Number(plage[2]), st.size - 1) : st.size - 1;
      if (debut > fin || debut >= st.size) { res.writeHead(416, { 'Content-Range': 'bytes */' + st.size }); return res.end(); }
      tete['Content-Range'] = 'bytes ' + debut + '-' + fin + '/' + st.size;
      tete['Content-Length'] = fin - debut + 1;
      res.writeHead(206, tete);
      if (req.method === 'HEAD') return res.end();
      return fs.createReadStream(fichier, { start: debut, end: fin }).pipe(res);
    }
    tete['Content-Length'] = st.size;
    res.writeHead(200, tete);
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(fichier).pipe(res);
  });
}

let port = Number(arg('port') || process.env.PORT || 3000);

const faites = new Map();                               // les dernières réponses, pour une action renvoyée parce que le wifi a perdu la première
const EMPREINTE = unSeul.empreinteDe(RACINE), chezNous = (req) => /^(::ffff:)?127\.|^::1$/.test(req.socket.remoteAddress || '');
const relais = new Set(), ipDe = (req) => String(req.socket.remoteAddress || '').replace(/^::ffff:/, '').replace(/^::1$/, '127.0.0.1');
const envoyerImage = (f, m) => { try { f.res.write('event: image\ndata: ' + JSON.stringify(m) + '\n\n'); } catch { /* fermé */ } }, relayer = (qui, m) => { for (const f of relais) if (f.qui === qui) envoyerImage(f, m); };
/** l'adresse de ce PC sur le même réseau que cet appareil */
const voisine = (ip) => { const L = adresses(), tete = ip.split('.').slice(0, 3).join('.') + '.', x = L.find((a) => a.ip.startsWith(tete)); return x ? x.ip : ip === '127.0.0.1' || !L.length ? '127.0.0.1' : L[0].ip; };
const serveur = http.createServer((req, res) => {
  let url;
  try { url = new URL(req.url, 'http://x'); } catch { res.writeHead(400); return res.end(); }
  let chemin;
  try { chemin = decodeURIComponent(url.pathname); } catch { res.writeHead(400); return res.end(); }

  if (chemin === '/flux') {
    const pid = url.searchParams.get('pid') || '';
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.write('retry: 1500\n\n');
    req.socket.setNoDelay(true);
    const f = { res, pid, v: url.searchParams.get('v') || '', vu: Date.now(), tout: false };
    flux.add(f);
    if (pid === 'tv') { f.page = (url.searchParams.get('page') || '').slice(0, 12); placerPage(f.page, url.searchParams.get('vue') !== '0', false); }
    if (pid === 'tv' && etat.phase === 'accueil') rechargerThemes();
    if (joueur(pid)) joueur(pid).sursis = 0;
    if (pid === 'tv') setImmediate(() => compterRegards(true));
    if (!presence()) { if (pid === 'tv') diffuser(); else { ecrire(f, paquet('etat', etatPublic())); f.tout = true; } }      // un téléphone qui se rebranche ne dérange pas les autres
    req.on('close', () => {
      flux.delete(f); if (pid === 'tv' && f.page) setTimeout(regie, 3500); if (regards.has(pid)) setTimeout(compterRegards, 4000); const j = joueur(pid); if (!j || !j.connecte || [...flux].some((x) => x.pid === pid)) return;
      j.sursis = Date.now() + ms(2.5); setTimeout(presence, ms(2.5) + 20);                                    // une coupure de deux secondes ne compte pas
    });
    return;
  }

  // l'image du jeu sur une autre télé (voir public/tv/diffusion.js) : le serveur met le PC et la télé en relation, puis ils se parlent en direct
  if (chemin === '/flux-image') {
    const f = { res, qui: url.searchParams.get('qui') === 'pc' ? 'pc' : 'tele', id: String(url.searchParams.get('id') || '').replace(/[^0-9a-f]/g, '').slice(0, 12), ip: ipDe(req) };
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' }); res.write('retry: 1500\n\n'); req.socket.setNoDelay(true); relais.add(f);
    const vie = setInterval(() => { try { res.write(': \n\n'); } catch { /* fermé */ } }, 15000); req.on('close', () => { clearInterval(vie); relais.delete(f); if (f.qui === 'tele') relayer('pc', { de: f.id, type: 'adieu' }); }); return;
  }
  if (chemin === '/api/image' && req.method === 'POST') {
    let t = ''; req.setEncoding('utf8'); req.on('data', (d) => { t += d; if (t.length > 60000) req.destroy(); });
    req.on('end', () => {
      let m = null; try { m = JSON.parse(t); } catch { /* illisible */ } res.writeHead(204, { 'Cache-Control': 'no-store' }); res.end(); if (!m || typeof m.type !== 'string') return;
      // Chrome cache l'adresse de chaque appareil derrière un nom en « .local », que l'autre ne sait pas toujours trouver : on remet la vraie
      const vraie = (ip) => JSON.parse(JSON.stringify(m).replace(/[0-9a-f]{8}-[0-9a-f-]{27}\.local/g, ip));
      if (req.headers['x-guz'] === 'pc') { for (const f of relais) if (f.qui === 'tele' && (m.a === '*' || m.a === f.id)) envoyerImage(f, vraie(voisine(f.ip))); } else { const de = String(m.de || '').slice(0, 12), x = [...relais].find((f) => f.qui === 'tele' && f.id === de); if (x || m.type === 'adieu') relayer('pc', { ...vraie(ipDe(req)), de }); }
    }); return;
  }

  const im = /^\/creation\/([0-9a-f]{10})\/(tete|carte|dessin)$/.exec(chemin);
  if (im) {
    const j = joueur(im[1]), i = j && j.images && j.images[im[2]];
    if (!i) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': i.type, 'Content-Length': i.b.length, 'Cache-Control': 'private, max-age=86400', 'X-Content-Type-Options': 'nosniff' });
    return res.end(i.b);
  }

  // les photos des questions : un seul paquet, posé par le navigateur de ce PC, et seulement là où le jeu se fabrique
  if (chemin === '/api/photos') {
    const o = req.headers.origin || '', ok = chezNous(req) && (o === 'https://commons.wikimedia.org' || /^http:\/\/localhost(:\d+)?$/.test(o)) && fs.existsSync(path.join(RACINE, '..', 'Archives', 'transfert')); if (!ok) { res.writeHead(403); return res.end(); }
    const H = { 'Access-Control-Allow-Origin': o, 'Access-Control-Allow-Headers': 'x-guz, content-type', 'Access-Control-Allow-Private-Network': 'true', 'Cache-Control': 'no-store' }; if (req.method === 'OPTIONS') { res.writeHead(204, H); return res.end(); } if (req.method !== 'POST') { res.writeHead(405, H); return res.end(); }
    const L = []; let n = 0; req.on('data', (d) => { n += d.length; if (n > 8e7) req.destroy(); else L.push(d); }); req.on('end', () => { let k = -1; try { k = PHOTOS.deballer(Buffer.concat(L)); } catch (e) { console.log('Photos : paquet illisible', e.message); } res.writeHead(k < 0 ? 400 : 200, { ...H, 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: k >= 0, photos: k })); }); return;
  }

  if (chemin === '/api/images' && req.method === 'POST') {
    const L = []; let n = 0;
    req.on('data', (d) => { n += d.length; if (n > 1600000) req.destroy(); else L.push(d); });
    req.on('end', () => {
      let rep;
      try { rep = recevoirImages(JSON.parse(Buffer.concat(L).toString('utf8'))); } catch { rep = non('Image illisible.'); }
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(rep));
    });
    return;
  }

  if (chemin === '/api/scene' && req.method === 'POST') {      // la télé raconte : le texte passe tel quel aux téléphones qui regardent
    if (req.headers['x-guz'] !== 'tv') { res.writeHead(403); return res.end(); } let t = '';
    req.setEncoding('utf8'); req.on('data', (d) => { t += d; if (t.length > 60000) req.destroy(); }); req.on('end', () => { if (t[0] === '{' && !/[\r\n]/.test(t)) raconter(t); res.writeHead(204, { 'Cache-Control': 'no-store' }); res.end(); }); return;
  }
  const ec = /^\/api\/ecran\/([a-z]+)$/.exec(chemin);
  if (ec && ECRANS.includes(ec[1])) {                     // ce que montrent le grand mur et les écrans de la télé, en petit
    if (req.method === 'POST') {
      if (req.headers['x-guz'] !== 'tv') { res.writeHead(403); return res.end(); } const L = []; let n = 0; req.on('data', (d) => { n += d.length; if (n > 600000) req.destroy(); else L.push(d); });
      req.on('end', () => { const b = Buffer.concat(L), type = b.toString('latin1', 8, 12) === 'WEBP' ? 'image/webp' : b[0] === 0xff ? 'image/jpeg' : null; if (type) { const x = { b, type, n: ((ecransTele.get(ec[1]) || {}).n || 0) + 1 }; ecransTele.set(ec[1], x); raconter(JSON.stringify({ e: { [ec[1]]: x.n } })); } res.writeHead(204, { 'Cache-Control': 'no-store' }); res.end(); }); return;
    }
    const x = ecransTele.get(ec[1]); if (!x) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': x.type, 'Content-Length': x.b.length, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }); return res.end(x.b);
  }

  if (chemin === '/api/action' && req.method === 'POST') {
    let corps = '';
    req.on('data', (d) => { corps += d; if (corps.length > 20000) req.destroy(); });
    req.on('end', () => {
      let r;
      try {
        const m = JSON.parse(corps || '{}'), k = typeof m.k === 'string' && m.k.length <= 24 ? (m.pid || '') + '|' + m.k : null; r = k && faites.get(k);
        if (!r) { r = agir(m); if (k) { faites.set(k, r); if (faites.size > 600) faites.delete(faites.keys().next().value); } }
      } catch (e) { console.error(e); r = non('Erreur du serveur.'); }
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(r));
    });
    return;
  }

  if (chemin === '/api/etat') {
    const depuis = Number(url.searchParams.get('depuis') || 0);
    const e = etatPublic(); delete e.historique; delete e.themes;
    e.fx = depuis < 0 ? [] : journalFx.filter((f) => f.n > depuis);
    e.numeroFx = numeroFx;
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify(e));
  }

  if (chemin === '/api/dessin') {                      // le dessin en cours, pour une télé qui vient de se recharger
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); return res.end(JSON.stringify(etat.dessin || []));
  }
  if (chemin === '/api/ici') {                         // un signe de vie toutes les quatre secondes ; la réponse redonne l'heure
    const pid = url.searchParams.get('pid') || '', j = joueur(pid), t = Date.now(); for (const f of flux) if (f.pid === pid) f.vu = t; if (j && !j.connecte) presence();
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); return res.end(JSON.stringify({ t: Date.now(), r: revision, la: !!j, relie: [...flux].some((f) => f.pid === pid) }));
  }
  if (chemin === '/api/places') {                      // qui a perdu la connexion, et peut reprendre sa place
    const code = url.searchParams.get('code') || ''; res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify({ enCours: enPartie(), pause: !!etat.pause, joueurs: etat.joueurs.length, max: R.maxJoueurs, places: etat.joueurs.filter((j) => !j.connecte).map((j) => placePublique(j, code)) }));
  }
  if (chemin === '/api/ceder' && req.method === 'POST') {      // un GUZ plus récent vient d'être lancé sur ce PC : celui-ci lui laisse la place (voir lib/un-seul.js)
    if (!chezNous(req) || !req.headers['x-guz']) { res.writeHead(403); return res.end(); }
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', Connection: 'close' }); res.end('{"ok":true}'); console.log('\n  Un autre GUZ vient d\'être lancé : il prend la suite, cette fenêtre se ferme.'); fx('cede'); serveur.close(); setTimeout(() => process.exit(unSeul.DEJA), 350); return;
  }
  if (chemin === '/api/info') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify({ version: PAQUET.version, empreinte: EMPREINTE, port, adresses: adresses().map((a) => ({ nom: a.nom, url: 'http://' + a.ip + ':' + port + '/m' })), saison: SAISON, appli: APPLI, site: SITE }));
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
  if (chemin.startsWith('/extrait-deezer/')) {         // relayé sans être écrit sur le disque
    const id = Number(chemin.slice(16)); if (!themes.some((t) => t.pistes.some((p) => p.deezer === id))) { res.writeHead(404); return res.end(); }
    extraitEnLigne(id).then((d) => {
      const n = d.length, p = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || ''); let a = 0, b = n - 1; if (p) { a = p[1] ? Number(p[1]) : Math.max(0, n - Number(p[2])); b = p[1] && p[2] ? Math.min(n - 1, Number(p[2])) : n - 1; if (a > b) { res.writeHead(416, { 'Content-Range': 'bytes */' + n }); return res.end(); } }
      res.writeHead(p ? 206 : 200, Object.assign({ 'Content-Type': 'audio/mpeg', 'Content-Length': b - a + 1, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store' }, p ? { 'Content-Range': `bytes ${a}-${b}/${n}` } : {})); res.end(req.method === 'HEAD' ? undefined : d.subarray(a, b + 1));
    }).catch(() => { res.writeHead(502); res.end(); });
    return;
  }
  if (chemin.startsWith('/extrait/')) {
    const f = path.normalize(path.join(DOSSIER_THEMES, chemin.slice(9))), t = themes.find((x) => x.pistes.some((p) => path.join(DOSSIER_THEMES, x.id, p.fichier) === f));
    if (!t) { res.writeHead(404); return res.end(); }
    let x = null; try { x = extrait(f, t.depart, Math.max(0, Math.min(1, Number(url.searchParams.get('g')) || 0))); } catch (e) { console.error('Extrait illisible :', e.message); }
    if (!x) return servirFichier(req, res, DOSSIER_THEMES, chemin.slice(9), 'no-store');
    const n = x.donnees.length, p = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || ''); let a = 0, b = n - 1;
    if (p) { a = p[1] ? Number(p[1]) : Math.max(0, n - Number(p[2])); b = p[1] && p[2] ? Math.min(n - 1, Number(p[2])) : n - 1; if (a > b) { res.writeHead(416, { 'Content-Range': 'bytes */' + n }); return res.end(); } }
    res.writeHead(p ? 206 : 200, Object.assign({ 'Content-Type': x.type, 'Content-Length': b - a + 1, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store', 'X-Guz-Extrait': '1' }, p ? { 'Content-Range': `bytes ${a}-${b}/${n}` } : {}));
    return res.end(req.method === 'HEAD' ? undefined : x.donnees.subarray(a, b + 1));
  }
  if (chemin.startsWith('/theme-image/')) {
    if (!IMAGES[path.extname(chemin).toLowerCase()]) { res.writeHead(404); return res.end(); }
    return servirFichier(req, res, DOSSIER_THEMES, chemin.slice(13), 'no-cache');
  }
  if (chemin.startsWith('/pochette/')) {
    const f = path.normalize(path.join(DOSSIER_THEMES, chemin.slice(10)));
    const p = f.startsWith(DOSSIER_THEMES + path.sep) && fs.existsSync(f) ? pochette(f) : null;
    if (!p) { res.writeHead(404, { 'Cache-Control': 'no-store' }); return res.end(); }
    res.writeHead(200, { 'Content-Type': p.type, 'Content-Length': p.donnees.length, 'Cache-Control': 'no-cache' });
    return res.end(req.method === 'HEAD' ? undefined : p.donnees);
  }
  if (chemin === '/') chemin = '/tv/index.html';
  else if (chemin === '/m' || chemin === '/m/') chemin = '/m/index.html';
  else if (chemin === '/tele' || chemin === '/tele/') chemin = '/tele/index.html';
  else if (chemin === '/apk') { res.writeHead(302, { Location: '/appli/GUZ.apk' }); return res.end(); }
  else if (chemin === '/tv.apk' && !fs.existsSync(path.join(DOSSIER_PUBLIC, 'tv.apk'))) { res.writeHead(302, { Location: 'https://github.com/' + DEPOT + '/releases/latest/download/GUZ-TV.apk' }); return res.end(); }      // l'appli Android TV, trop lourde pour voyager avec le jeu
  else if (chemin === '/appli' || chemin === '/appli/') chemin = '/appli/index.html';
  else if (chemin === '/favicon.ico') { res.writeHead(204); return res.end(); }
  const longCache = chemin.startsWith('/vendor/') || chemin.startsWith('/fonts/');
  servirFichier(req, res, DOSSIER_PUBLIC, chemin, longCache ? 'public, max-age=86400' : 'no-cache');
});

// l'appli du téléphone crie « GUZ? » sur le wifi, le PC lui répond : pas d'adresse à taper
function ecouterAppli() {
  try {
    const s = require('dgram').createSocket({ type: 'udp4', reuseAddr: true });
    s.on('error', () => { try { s.close(); } catch { /* déjà fermé */ } });
    s.on('message', (m, de) => { if (m.toString('latin1', 0, 4) === 'GUZ?') { const r = Buffer.from('GUZ!' + JSON.stringify({ port, nom: os.hostname().slice(0, 30), version: PAQUET.version, tele: [...flux].some((f) => f.pid === 'tv') })); s.send(r, de.port, de.address); } });
    s.bind(3999, '0.0.0.0'); s.unref();
  } catch { /* pas de réseau */ }
}
setInterval(() => { for (const f of flux) { try { f.res.write(': ping\n\n'); } catch { /* fermé */ } } }, 15000).unref();

const DEPOT = String(PAQUET.repository || '').replace(/^github:/, ''), PAGE = 'https://github.com/' + DEPOT + '/releases/latest';
const MAJ = creerMaj({ donnees: DOSSIER_DONNEES, depot: DEPOT, version: PAQUET.version, lanceur: process.env.GUZ_LANCEUR === '1', serveur: (MODE_TEST && process.env.GUZ_MAJ) || undefined, essai: MODE_TEST, surChange: () => { if (etat.phase === 'accueil') diffuser(); } });

// au premier lancement : télécharge et découpe les voix ElevenLabs, sans bloquer le jeu
async function poserVoix() {
  if (ARGS.includes('--sans-voix')) return;
  try {
    let dit = false; const avance = (b) => { if (!dit) { dit = true; console.log('  Voix ElevenLabs : installation en cours...'); } installation = { fait: b.total - b.reste, total: b.total }; relireVoix(); if (etat.phase === 'accueil') diffuser(); };
    const b = await voixEleven.poser(DOSSIER_PUBLIC, DOSSIER_DONNEES, avance); installation = null; relireVoix(); if (!b) return;
    if (b.posees) console.log('  Voix ElevenLabs : ' + Object.keys(VOIX).length + ' phrases installées.');
    if (b.erreurs) console.log('  Voix ElevenLabs : ' + b.erreurs + ' prise(s) non téléchargée(s) (' + b.erreur + '). ' + (b.expire ? 'Les liens ont expiré : demande à Claude de les renouveler.' : 'Le jeu réessaiera au prochain lancement.') + ' En attendant, il garde ses voix habituelles.');
    if (b.posees || b.erreurs) diffuser();
  } catch (e) { installation = null; console.error('  Voix ElevenLabs :', e.message); }
}
function ouvrirNavigateur(p) {
  const u = 'http://localhost:' + p + '/'; exec(process.platform === 'win32' ? 'start "" "' + u + '"' : process.platform === 'darwin' ? 'open "' + u + '"' : 'xdg-open "' + u + '"', () => {});
}
const SEUL = process.env.GUZ_SEUL === '1' || !(arg('port') || process.env.PORT || MODE_TEST);
/** le même GUZ tourne déjà : on rouvre le plateau dans le navigateur, et cette fenêtre se ferme */
function dejaLance(p) { console.log('\n  GUZ est déjà lancé sur ce PC. Je rouvre le plateau.\n'); if (ARGS.includes('--ouvrir')) ouvrirNavigateur(p); setTimeout(() => process.exit(unSeul.DEJA), 1200); }
async function faireLaPlace() {
  const L = await unSeul.chercher(), meme = L.find((g) => g.empreinte === EMPREINTE);
  for (const g of L) { if (g === meme) continue; console.log(`  Un autre GUZ${g.version ? ' (version ' + g.version + ')' : ''} était resté ouvert : je le ferme, pour que la télé et les téléphones soient dans la même partie.`); if (!(await unSeul.fermer(g, { dire: console.log }))) console.log('  Il ne se ferme pas. Ferme toi-même son autre fenêtre noire, puis relance GUZ.'); }
  return meme || null;
}
async function demarrer() {
  if (SEUL) { let g = null; try { g = await faireLaPlace(); } catch { /* on démarre quand même */ } if (g) return dejaLance(g.port); }
  relireVoix();
  fs.mkdirSync(DOSSIER_THEMES, { recursive: true });
  fs.mkdirSync(DOSSIER_DONNEES, { recursive: true });
  rechargerThemes();
  serveur.on('error', (e) => {
    if (e.code === 'EADDRINUSE' && port < 3020) unSeul.estUnGuz(port).then((g) => { if (SEUL && g && g.empreinte === EMPREINTE) return dejaLance(port); port++; serveur.listen(port, '0.0.0.0'); });
    else { console.error('Le serveur ne démarre pas :', e.message); process.exit(1); }
  });
  serveur.on('listening', () => {
    ecouterAppli();
    const ad = adresses();
    console.log('\n  GUZ est lancé.\n');
    console.log('  Sur ce PC (branché à la télé) : http://localhost:' + port + '/');
    if (ad.length) console.log('  Sur les téléphones (même wifi) : http://' + ad[0].ip + ':' + port + '/m   (ou le QR code affiché à l\'écran)');
    else console.log('  Aucun réseau détecté : connecte le PC au wifi pour que les téléphones puissent rejoindre.');
    const j = themesJouables();
    console.log('\n  ' + j.length + ' thèmes prêts : ' + j.map((t) => t.nom).join(', '));
    const vides = themes.filter((t) => !jouable(t));
    if (vides.length) console.log('  Dossiers en attente de musiques : ' + vides.map((t) => t.id).join(', '));
    console.log('\n  Laisse cette fenêtre ouverte pendant la partie. Ctrl+C pour arrêter.\n');
    poserVoix(); reveillon(); MAJ.ranger(); if (!ARGS.includes('--sans-maj') && (!MODE_TEST || process.env.GUZ_MAJ)) MAJ.chercher().then((oui_) => { if (oui_) console.log('  Une nouvelle version de GUZ est sortie : ' + MAJ.etat.version + '. ' + (MAJ.etat.etape === 'dispo' ? 'Touche U sur la télé pour l\'installer.' : 'Elle est sur ' + PAGE + '\n')); }).catch(() => { /* pas d'Internet : on joue quand même */ });
    if (ARGS.includes('--ouvrir')) ouvrirNavigateur(port);
  });
  serveur.keepAliveTimeout = 75000; serveur.headersTimeout = 80000;                  // les téléphones gardent leur liaison ouverte : un appui part sans refaire connaissance
  serveur.listen(port, '0.0.0.0');
}
demarrer().catch((e) => { console.error(e); process.exit(1); });
