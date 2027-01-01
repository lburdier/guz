// GUZ — écran télé : affiche la partie, pilote le plateau 3D, le son et les cinématiques.
import { dessinBuzzer, unBuzzer } from '/commun/buzzers.js';
import { creerPlateau } from '/tv/plateau.js';
import { creerSon } from '/tv/son.js';
import { creerVoix } from '/commun/voix.js';
import { creerCartes } from '/tv/cartes.js';
import { ic, nu } from '/commun/icones.js';
import { html } from '/commun/dom.js';
import { MANCHES, img, pochette, platine, precharger, secourirImages, nombreFr } from '/commun/visuels.js';
import { TOUCHES } from '/tv/tableaux.js';
import { creerMinuit } from '/tv/minuit.js';
import { creerLiaison } from '/commun/liaison.js';
import { creerAntenne } from '/tv/antenne.js';
import { fondDe } from '/tv/musiques.js';
import { creerIntro } from '/tv/intro.js';
import { creerDirect } from '/tv/direct.js';
import { creerScenes } from '/tv/scenes.js';
import { creerSix, estSix, NOMS6, ICONES6, SANS_CHRONO } from '/tv/epreuves2.js';
import * as ouverture from '/tv/ouverture.js';
import { aJour } from '/commun/version.js';
import { creerDiffusion } from '/tv/diffusion.js';
import { creerTelecommande, lireReglage } from '/tv/telecommande.js';
import { creerTemoin } from '/tv/temoin.js';
import { creerTuto } from '/tv/tuto.js';
import { TUTOS } from '/commun/essai.js';
import { momentAtout } from '/commun/moment.js';

secourirImages();
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const choisir = (t) => t[Math.floor(Math.random() * t.length)];
// une réplique ne revient que lorsque toutes les autres du même moment sont passées
const sacs = new Map();
let voeuxDits = false;                                                         // « Bonne année ! » : une fois par soirée, jusqu'au 6 janvier
function tirer(L, va = null) {
  if (etat && etat.phase !== 'accueil' && etat.joueurs.filter((j) => j.connecte).length < 2) { const S = L.filter((x) => !(A_PLUSIEURS || []).includes(x)); if (S.length && S.length < L.length) { if (!L.solo) L.solo = S; L = L.solo; } }        // seul sur le plateau : pas de blague sur « les autres »
  let s = sacs.get(L); if (!s || !s.length) { const d = s && s.dite; s = L.slice(); for (let i = s.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [s[i], s[j]] = [s[j], s[i]]; } if (s.length > 1 && s[s.length - 1] === d) s.unshift(s.pop()); sacs.set(L, s); }
  let i = s.length - 1; if (va) while (i >= 0 && !va(s[i])) i--; const x = i >= 0 ? s.splice(i, 1)[0] : choisir(L.filter(va)); if (x) s.dite = x; return x; }
const D = await (await fetch('/commun/persos.json')).json();
const info = await (await fetch('/api/info')).json(); if (!aJour(info, true)) await new Promise(() => {});
const prm = new URLSearchParams(location.search);
const saison = prm.get('saison') || info.saison;

const LETTRES = 'ABCD';
const NOMS = { chrono: 'Le Chrono', roquette: 'La Roquette', tomates: 'Les Tomates', battle: 'La Battle finale', vraifaux: 'Vrai ou Faux', image: 'L\'Image mystère', nombre: 'Le Juste Nombre', mise: 'Les Enchères', ballon: 'Ça va péter', echo: 'L\'Écho', dessin: 'Le Gribouillage', quidenous: 'Qui de nous ?', ...NOMS6 };
const COLLECTIF = new Set(['chrono', 'battle', 'vraifaux', 'image', 'nombre', 'mise', 'dessin', 'vestiaire']);       // tout le monde répond en même temps
const ICONES = { chrono: 'chrono', roquette: 'roquette', tomates: 'tomate', battle: 'battle', vraifaux: 'vraifaux', image: 'image', nombre: 'nombre', mise: 'mise', ballon: 'baudruche', echo: 'echo', dessin: 'gribouille', quidenous: 'doigt', ...ICONES6 };
const { regles: REGLES, repliques: REPLIQUES, aide: AIDE, aPlusieurs: A_PLUSIEURS } = await fetch('/commun/repliques.json').then((r) => r.json());

const TAILLES = { petite: 0.62, normale: 0.74, grande: 0.96 };
let taille = prm.get('taille'); if (!taille) { try { taille = localStorage.getItem('guz-taille'); } catch { taille = null; } } if (!TAILLES[taille]) taille = 'normale';
const TELE = !!prm.get('tele'), ICI = TELE ? 'cette télé' : 'ce PC';      // dans l'appli de la télé, le jeu tourne sans PC
const reglerTaille = () => document.documentElement.style.setProperty('--ui', TAILLES[taille]); reglerTaille();
let qualite = prm.get('qualite') || (TELE ? 'tele' : null);
if (!qualite) { try { qualite = localStorage.getItem('guz-image'); } catch { qualite = null; } }
if (!['haute', 'moyenne', 'basse', 'tele'].includes(qualite)) qualite = 'haute';
// superposé à Unreal : pas de plateau 3D ici, seulement l'interface et le son
const superpose = !!prm.get('superpose');
if (superpose) { document.documentElement.classList.add('superpose'); $('#plateau').remove(); }
// un seul plateau à la fois dans ce navigateur : le dernier ouvert garde la main, les autres rendent la carte graphique et se taisent
if (!prm.get('auto') && !superpose && window.BroadcastChannel) { const canal = new BroadcastChannel('guz-plateau'), moi = Math.random(); canal.onmessage = (ev) => { if (ev.data && ev.data.neuf !== moi) location.replace('/tv/endormi.html'); }; canal.postMessage({ neuf: moi }); }
const lien = { lire: null };                            // le plateau lit l'état de la partie quand il en a besoin
const plateau = superpose
  ? new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === 'ecran' ? () => null : k === 'compterImages' ? () => 999
    : k === 'sequence' ? (l) => l.forEach(([d, f]) => setTimeout(f, d)) : () => {}) })
  : creerPlateau($('#plateau'), D, saison, { qualite, hauteur: prm.get('hauteur'), finesse: TELE ? lireReglage('guz-image-tele', 'auto') : 'auto', persoDe: (id) => persoDe(id), NOMS, ICONES, etat: () => (lien.lire ? lien.lire() : null) });
const son = creerSon(saison);
const jalon = () => { let ok; const p = new Promise((r) => { ok = r; }); return { p, ok }; }, voixLa = jalon(), regieLa = jalon();
if (!superpose) {
  const accueilLa = plateau.arrive('accueil').then((ok) => { if (!ok) throw new Error('décor'); });
  ouverture.etape('On branche les projecteurs', 4, accueilLa, { max: 40000 });
  ouverture.etape('Le public s\'installe. Doucement, on ne pousse pas', 2, plateau.publicPret());
  ouverture.etape('Guz cherche sa veste. Ève l\'a cachée', 2, plateau.hotesPrets());
  ouverture.etape('L\'orchestre accorde ses cuivres', 1, son.preparer());
  ouverture.etape('Guz s\'éclaircit la voix', 1, voixLa.p);
  ouverture.etape('On astique les buzzers', 1, Promise.all([ouverture.preparer(D), document.fonts ? document.fonts.ready : 0]));
  ouverture.etape('Les caméras se mettent en place', 3, accueilLa.then(() => Promise.all(['question', 'hote', 'mur', 'large'].map((v) => plateau.arrive(v)))), { max: 30000 });
  ouverture.etape('On attend le feu vert de la régie', 1, regieLa.p, { max: 0, aide: TELE ? 'Encore quelques secondes : la télé prépare les questions.' : 'Le jeu est fermé sur ce PC ? Relance Lancer-GUZ.bat : cette page repartira toute seule.' });
}
const cartes = creerCartes({ D, persoDe: (id) => persoDe(id), son });
const voix = await creerVoix({ son, bouche: (qui, v) => plateau.bouche(qui, v) }); voixLa.ok();
plateau.spectre = () => son.spectre();
if (document.fonts) {
  document.fonts.load('96px "Bagel Fat One"').then(() => plateau.redessinerPlaques()).catch(() => {});
  document.fonts.ready.then(() => plateau.redessinerPlaques());
}

let adresseVue = false, minuterieAdresse = null;       // l'adresse du PC reste cachée ; la touche A la montre quinze secondes
let etat = null, ouvert = false, iAdresse = 0, minuterieExtrait = null, dernierTic = 0, dernierEchap = 0, aLHeure = 0;
// Une seule page mène l'émission. Avec deux onglets ouverts, tout jouerait en double : la musique, les voix, et la carte graphique dessinerait deux plateaux.
const PAGE = Math.random().toString(36).slice(2, 10); let ecranVeille = null;
function regie(oui) {
  if (liaison.enVeille === !oui) return; liaison.enVeille = !oui; son.veiller(!oui); plateau.pause = !oui; if (!oui) { voix.taire('plateau'); voix.taire('joueurs'); }
  if (oui) { if (ecranVeille) ecranVeille.remove(); ecranVeille = null; son.relancerAmbiance(); rendre(); return; }
  ecranVeille = document.createElement('div'); ecranVeille.id = 'autre-page'; ecranVeille.innerHTML = '<b>GUZ</b><p>Le jeu est ouvert dans une autre fenêtre.</p><button type="button">Continuer ici</button>'; ecranVeille.querySelector('button').onclick = () => liaison.agir('regie', { page: PAGE, vue: 1, ici: 1 }, { force: true }); document.body.append(ecranVeille);
}
document.addEventListener('visibilitychange', () => { liaison.agir('regie', { page: PAGE, vue: document.hidden ? 0 : 1 }, { force: true, patient: false }); });
const liaison = creerLiaison({
  pid: () => 'tv', surFx: (f) => surFx(f), surCoupure: (oui) => { antenne.coupure(oui); }, autres: { regards: (x) => { if (temoin) temoin.regards(x.n, x.neuf); }, regie: (x) => regie(!!x.oui) }, suite: () => `&page=${PAGE}&vue=${document.hidden ? 0 : 1}`,
  surEtat(p, e) {
    etat = e; regieLa.ok(); if (p && p.version && e.version && p.version !== e.version) { location.reload(); return; }          // le jeu vient d'être mis à jour
    if (p && p.voix !== e.voix) { voix.recharger(); if (!e.installation) son.recharger(); }          // les voix ElevenLabs viennent d'arriver
    if (p && !!p.pause !== !!e.pause) surPause(p, e); surEtat(p, e); rendre(); ouvrirAlHeure();
  },
});
const maintenant = liaison.maintenant;
/** les réponses s'affichent à l'instant exact où elles s'ouvrent sur les téléphones */
function ouvrirAlHeure() { clearTimeout(aLHeure); const q = !etat.pause && etat.phase === 'question' && etat.question, d = q ? q.ouvreA - maintenant() : 0; if (d > 0 && d < 90000) aLHeure = setTimeout(rendre, d + 3); }
/** la télé prévient les téléphones au moment où le coup porte à l'image : leurs sons et leurs vibrations tombent juste */
const signaler = (quoi, id) => { liaison.agir('tele', { quoi, id }, { patient: false }); };
const antenne = creerAntenne({ esc, D, persoDe: (id) => persoDe(id), qrSvg: (u) => qrSvg(u), adresse: () => adresseJeu(), info, annoncer: (t, ms) => annoncer(t, ms), agir: (a, x) => act(a, x), heure: liaison.heure, son });
let lot = null, demo = null;                              // le gros lot en cours : { scene, id, nom } ; demo : on le montre pour le plaisir, depuis l'accueil
let regleVue = false;                                   // Ève montre la règle de la manche
lien.lire = () => ({ e: etat, ouvert, regle: regleVue, now: maintenant(), lot });
const tuto = superpose ? null : creerTuto({ etat: () => etat, maintenant, plateau, NOMS, ICONES, nu, esc, son, qualite });
const COEUR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.800C5 16 2.500 12.400 2.500 8.600 2.500 5.700 4.700 3.700 7.300 3.700c2 0 3.700 1.100 4.700 2.900 1-1.800 2.700-2.900 4.700-2.900 2.600 0 4.800 2 4.800 4.900 0 3.800-2.500 7.400-9.500 12.200z"/></svg>';
/** les vies de la Roquette : les cœurs pleins, et celui qui vient de se briser */
const vies = (n, max, perdue) => `<em class="vies">${Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'la' : perdue && i === n ? 'perdue' : ''}">${COEUR}</i>`).join('')}</em>`;
const nomDe = (id) => { const j = etat && etat.joueurs.find((x) => x.id === id); return j ? esc(j.nom) : 'Quelqu\'un'; };

async function act(a, extra) {
  const j = await liaison.agir(a, extra); if (!j.ok && j.e && a !== 'suite') annoncer(j.e); return j;      // « suite » est un signe de la télé, pas un geste de joueur : arrivé trop tard, il ne regarde personne
}

// ---------------------------------------------------------------- petits éléments d'affichage
let minuterieAnnonce = null;
function annoncer(texte, ms = 2600) {
  const a = $('#annonce');
  a.textContent = texte;
  a.classList.add('vu');
  clearTimeout(minuterieAnnonce);
  minuterieAnnonce = setTimeout(() => a.classList.remove('vu'), ms);
}
let minuterieBulle = null;
function dire(texte, ms = 5200, qui = 'Guz') {
  const b = $('#bulle');
  clearTimeout(minuterieBulle);
  if (!texte) { b.hidden = true; voix.taire('plateau'); return Promise.resolve(0); }
  const parle = Promise.resolve(voix.dire(qui === 'Guz' ? 'guz' : 'eve', texte));
  b.querySelector('span').innerHTML = insecable(texte); b.querySelector('b').textContent = qui === 'Guz' ? 'Guz' : 'Ève'; b.querySelector('img').src = `/visuels/persos/${qui === 'Guz' ? 'guz' : 'eve'}_tete.webp`; b.classList.toggle('eve', qui !== 'Guz');
  parle.then((s) => { if (plateau.parler) plateau.parler(qui === 'Guz' ? 'guz' : 'eve', s || Math.min(6, 1.2 + texte.length * 0.06)); });
  b.hidden = true; void b.offsetWidth; b.hidden = false;
  if (ms) minuterieBulle = setTimeout(() => { b.hidden = true; }, ms);
  return parle;
}
// un commentaire attend que les joueurs aient fini de parler ; s'il arrive trop tard, on s'en passe
function commenter(L, { delai = 250, limite = 1500, ms = 3000, qui = 'Guz', duree = 0 } = {}) {
  const cle = () => etat.phase + '|' + (etat.question ? etat.question.uid : ''), c = cle(), t0 = performance.now();
  const f = () => { if (cle() !== c) return; if (voix.occupe('joueurs')) { if (performance.now() - t0 < limite) setTimeout(f, 90); return; }
    const reste = duree ? (duree - (performance.now() - t0)) / 1000 + 0.1 : 0, x = tirer(L, reste ? (y) => voix.estimer(qui === 'Guz' ? 'guz' : 'eve', y) < reste : null); if (x) dire(x, ms, qui); };      // une phrase qui n'aurait pas le temps de finir, on ne la commence pas
  setTimeout(f, delai);
}
function pop(id, texte, classe = '') {
  const p = plateau.ecran(id);
  if (!p) return;
  const d = document.createElement('div');
  d.className = 'pop ' + classe;
  if (classe === 'emoji') d.innerHTML = ic(texte); else d.innerHTML = esc(texte).replace(/⚡/, nu('battle')).replace(/🍅/, nu('tomate')).replace(/^✓$/, nu('bon')).replace(/^✗$/, nu('faux'));
  d.style.left = p.x + 'px';
  d.style.top = p.y + 'px'; suivreJoueur(d, id);
  $('#pops').appendChild(d);
  setTimeout(() => d.remove(), 1950);
}
// une étiquette reste au-dessus de son joueur même quand la caméra coupe ; hors champ, elle se cache
const suivis = new Map();
function suivreJoueur(d, id, dx = 0, dy = 0) { suivis.set(d, { id, dx, dy }); }
function replacer() {
  for (const [d, s] of suivis) {
    if (!d.isConnected) { suivis.delete(d); continue; } const p = plateau.ecran(s.id); d.style.visibility = p ? '' : 'hidden'; if (!p) continue;
    const dx = s.dx || (p.y < innerHeight * 0.17 ? 0.11 : 0), l = d.offsetWidth / 2 + 14;                    // en gros plan la tête touche le haut de l'image : l'étiquette passe à côté du visage
    d.style.left = Math.max(l, Math.min(innerWidth - l, p.x + dx * innerWidth)) + 'px'; d.style.top = Math.max(60, p.y + s.dy * innerHeight) + 'px';
  }
}
// une phrase du personnage, avec sa photo, près de sa tête (ou en bas à gauche par-dessus Unreal)
const persoDe = (id) => {
  const j = etat && etat.joueurs.find((x) => x.id === id), p = j && D.persos.find((x) => x.id === j.perso), c = j && j.creation;
  const a = j && D.atouts[j.atoutId], perso = p && j.atoutId && j.atoutId !== p.atout;
  if (!c) return p && Object.assign({}, p, perso && a ? { atout: j.atoutId, atoutNom: a.nom } : null, { tete: `/visuels/persos/${p.id}_tete.webp`, carte: `/visuels/persos/${p.id}_carte.webp` });
  const l = Object.assign({}, p.lignes); if (c.cri) { l.entre = [c.cri]; l.buzz = [c.cri]; l.bon = [c.cri, ...l.bon]; l.gagne = [c.cri]; }
  const im = (k) => (j.images.includes(k) ? `/creation/${j.id}/${k}?v=${j.cv}` : `/visuels/persos/${p.id}_${k}.webp`);
  return Object.assign({}, p, { nom: c.nom || j.nom, lignes: l, atoutNom: (a || D.atouts[c.atout]).nom, tete: im('tete'), carte: im('carte') });
};
const dernieres = new Map();
function replique(id, quand, delai = 0, temps = 0) {
  const p = persoDe(id);
  if (!p || !p.lignes[quand]) return;
  const autres = p.lignes[quand].filter((x) => x !== dernieres.get(id)), libres = autres.length ? autres : p.lignes[quand], tient = temps ? libres.filter((x) => voix.estimer(p.id, x) < temps) : libres, phrase = tient.length ? choisir(tient) : libres.slice().sort((a, b) => a.length - b.length)[0];
  dernieres.set(id, phrase);
  setTimeout(() => {
    if (delai && ['choixTheme', 'annonceManche', 'scores'].includes(document.body.dataset.phase)) return;
    document.querySelectorAll('.replique').forEach((x) => { if (x.dataset.id === id || $('.haut')) x.remove(); });
    voix.dire(p.id, phrase, { de: id });
    const d = document.createElement('div'), pos = plateau.ecran(id, 0.75);
    d.className = 'replique'; d.dataset.id = id;
    d.innerHTML = `<img src="${p.tete}" alt=""><div><b>${esc(p.nom)}</b><span>${insecable(phrase)}</span></div>`;
    $('#pops').appendChild(d);
    const haut = $('.haut');
    if (haut) {                                                    // pendant une question : en haut à droite
      d.classList.add('pose'); d.style.right = '2.8rem'; d.style.top = $('.haut .energie') ? haut.getBoundingClientRect().bottom + 10 + 'px' : '1.7rem';
    } else if (pos) {
      const w = d.offsetWidth, h = d.offsetHeight;
      d.style.left = Math.max(16, Math.min(innerWidth - w - 16, pos.x - w / 2)) + 'px';
      d.style.top = Math.max(16, Math.min(innerHeight - h - 16, pos.y - h - 14)) + 'px';
    } else {
      const n = document.querySelectorAll('.replique.pose').length;
      d.classList.add('pose'); d.style.left = '3.4rem'; d.style.bottom = 2.4 + n * 5.6 + 'rem';
    }
    setTimeout(() => d.remove(), 2600 + phrase.length * 28);
  }, delai);
}
// le buzzer du joueur surgit à l'écran quand il buzze
let dernierAppui = -9999;                                                          // quelqu'un vient de répondre : le verdict attend la fin de son buzzer
const apresAppui = () => Math.max(0, 460 - (performance.now() - dernierAppui)) / ((etat && etat.vitesse) || 1);
/** une réponse arrive : on entend le buzzer que ce joueur a choisi, depuis sa place, et il s'affiche au-dessus de lui */
function appui(id, doux) {
  const L = etat.joueurs, i = L.findIndex((j) => j.id === id); if (i < 0) return; dernierAppui = performance.now();
  son.fx.buzzer(L[i].buzzer, { court: true, cote: L.length > 1 ? (i / (L.length - 1) - 0.5) * 1.1 : 0, vol: doux ? 0.8 : 1.35 }); popBuzzer(id, L[i].buzzer, true);
}
function popBuzzer(id, buzzer, petit = false) {
  const p = plateau.ecran(id) || { x: innerWidth / 2, y: innerHeight * 0.5 }, d = document.createElement('div');
  d.className = 'pop-buzzer' + (petit ? ' petit' : ''); d.innerHTML = dessinBuzzer(unBuzzer(D, buzzer)); d.style.left = p.x + 'px'; d.style.top = p.y + 'px'; suivreJoueur(d, id, 0.15, 0.16); $('#pops').appendChild(d); setTimeout(() => d.remove(), petit ? 1000 : 1300);
}
// ---------------------------------------------------------------- la remise du cadeau
function lancerRemise(f) {
  const r = D.recompenses.find((x) => x.id === f.objet), c = D.raretes[r.rarete].c, v = etat.vitesse; if (r.gros) return lancerGros(f.id, r, heureCadeau, v, { choix: f.choix }); clearTimeout(minuterieExtrait); dire(null);
  plateau.remettreCadeau(f.id, f.objet, { vitesse: v, couleur: c, choix: f.choix, autres: f.autres, quand(m, x) {
    if (etat.phase !== 'cadeau') return; if (m === 'autres') { plateau.sequence([]); dire(tirer(REPLIQUES.boitesPerdues), 4200 / v); plateau.public('suspense', 1, 0); }
    if (m === 'autre') { const o = D.recompenses.find((k) => k.id === x.objet), gros = o && (o.gros || o.rarete === 'legendaire'); son.public(gros ? 'deception' : 'rire', 0.9); plateau.public(gros ? 'decu' : 'joie', 1, 2 / v); rendre(); }
  }, son: (n) => { if (n === 'ouverture') signaler('ouverture'); if (son.fx[n]) son.fx[n](); } });
  plateau.sequence([[3300 / v, () => dire(tirer(REPLIQUES.remise), 4600 / v)], [9600 / v, () => { dire(null); replique(f.id, 'gagne', 500); }]]);
}
// ---- les gros lots : trop gros pour la boîte, ils arrivent sur le plateau par leurs propres moyens
const heureCadeau = () => { const k = etat && etat.cadeau; return k && k.ouvertA ? Math.max(0, (etat.pause ? etat.pause.depuis : maintenant()) - k.ouvertA) * etat.vitesse / 1000 : 0; };
const finGros = (r) => 6.4 + (D.arrivees[r.gros.arrivee] || 5);                       // de l'ouverture de la boîte jusqu'à l'objet posé, en secondes
const AMB_GROS = { alerte: { cle: 'alerte', a: '#ff2a1c', b: '#ff8a1c', motif: 'vitesse', grains: 'braises' }, pose: { cle: 'grosLot', a: '#ff4fa0', b: '#ffc93a', motif: 'rayons', grains: 'paillettes' } };
function lancerGros(id, r, heure, v, o = {}) {
  clearTimeout(minuterieExtrait); dire(null); const scene = (s) => { lot = { scene: s, id: r.id, nom: r.nom }; plateau.ambiancer(AMB_GROS[s]); rendre(); }, ici = () => lot && lot.id === r.id;
  if (o.direct) { lot = { scene: 'pose', id: r.id, nom: r.nom }; return plateau.grosLot(id, { ...r.gros, id: r.id }, { direct: true }); }
  const cri = r.gros.cri, apres = cri ? 1300 : 0; if (cri) son.fx.cri(cri, true);
  plateau.grosLot(id, { ...r.gros, id: r.id }, { vitesse: v, heure, choix: o.choix, graine: Math.floor(heure() * 7 + r.id.length * 131 + (etat.cadeau ? etat.cadeau.ouvertA % 1e6 : 5)), son: (n) => { if (n === 'ouverture') signaler('ouverture'); if (son.fx[n]) son.fx[n](); else son.fx.lot(n); }, quand(m) {
    if (m === 'vide') { son.public('deception', 0.8); dire(tirer(REPLIQUES.vide), 2500 / v); }
    if (m === 'alerte') { scene('alerte'); signaler('alarme'); son.ambiance(false); son.preparerFond('podium'); plateau.poursuivre(null); plateau.public('suspense', 1, 0); setTimeout(() => { if (ici()) dire(tirer(REPLIQUES.alerte), 3000 / v); }, 700 / v); }
    if (m === 'pose') {
      scene('pose'); signaler('lot'); dire(null); if (cri) setTimeout(() => { if (ici()) son.fx.cri(cri); }, 420 / v); son.fx.gagne(); plateau.eclairage('geant', 9); plateau.public('delire', 1, 8 / v); plateau.ola(); plateau.photos(3); if (!demo) replique(id, 'gagne', (900 + apres) / v);
      setTimeout(() => { if (ici()) { son.ambiance(true, 'podium', 0.62); dire(tirer(REPLIQUES.grosLot), 4200 / v); } }, (3300 + apres * 0.7) / v); if (demo) setTimeout(finDemo, 9000 / v);
    }
  } });
}
/** depuis l'accueil, la touche D fait arriver un gros lot, sans rien donner à personne : juste pour voir */
const melange = []; function demoLot(nom, heure) {
  const L = D.recompenses.filter((r) => r.gros), r = nom ? L.find((x) => x.id === nom || x.id === 'gros_' + nom) : (melange.length || melange.push(...L.slice().sort(() => Math.random() - 0.5)), melange.pop()); if (!r || demo || !etat || etat.phase !== 'accueil') return;
  const t0 = performance.now() - 3350, j = etat.joueurs[0]; demo = r.id; plateau.confettis(false); lancerGros(j ? j.id : '', r, heure || (() => (performance.now() - t0) / 1000), 1);
}
function finDemo() { if (!demo) return; demo = null; lot = null; dire(null); plateau.rangerCadeau(); if (etat.phase === 'accueil') { plateau.ambiancer(etat.ambiance); plateau.podium(null); plateau.confettis(false); plateau.eclairage('accueil', 2); plateau.public('calme', 0, 0); plateau.plan('accueil', { direct: true }); son.ambiance(true); } rendre(); }
const carteGros = (id) => { const r = D.recompenses.find((x) => x.id === id); return `<div class="lot-titre" style="--r:${D.raretes.gros.c}"><span class="rarete">${D.raretes.gros.nom}</span><h1>${esc(r.nom)}</h1><p>${esc(r.texte)}</p>${etat.phase === 'cadeau' && etat.cadeau ? `<p class="garde">${nu('bon')} Rangé dans la collection de ${nomDe(etat.cadeau.id)}</p>` : ''}</div>`; };
const vignetteTresor = (id) => `/visuels/r/${id}.webp`;
function carteTresor(id, classe = '', bas = '') {
  const r = D.recompenses.find((x) => x.id === id), n = r && D.raretes[r.rarete]; if (!r) return '';
  return `<div class="pancarte carte-tresor ${classe}" style="--r:${n.c}"><div class="affiche">${img(vignetteTresor(id))}</div><div><span class="rarete">${n.nom}</span><h2>${esc(r.nom)}</h2><p>${esc(r.texte)}</p>${bas}</div></div>`;
}
function vueCadeau(e) {
  const c = e.cadeau, t = c.ouvert ? (maintenant() - c.ouvertA) * e.vitesse : -1;
  if (!c.ouvert) return `<div class="haut"><div class="pancarte titre-phase">${nomDe(c.id)}, choisis ta boîte</div><div class="barre" style="width:26rem;justify-self:center"><i data-fin="${c.finA}" data-duree="${16000 / e.vitesse}"></i></div></div><p class="suite-final bas">La 1, la 2 ou la 3 : ça se passe sur son téléphone</p>`;
  const perdus = (c.autres || []).map((a) => ({ n: a.n + 1, r: D.recompenses.find((r) => r.id === a.objet) })).filter((a) => a.r), nomPerdu = (a) => `<div class="perdu" style="--r:${D.raretes[a.r.rarete].c}">${img(vignetteTresor(a.r.id))}<p><small>Dans la ${a.n}</small><b>${esc(a.r.nom)}</b><span class="rarete">${D.raretes[a.r.rarete].nom}</span></p></div>`;
  const x = D.recompenses.find((r) => r.id === c.objet); if (x && x.gros) return t > (finGros(x) + 1) * 1000 ? carteGros(c.objet) + (t > (finGros(x) + 5) * 1000 && perdus.length ? `<div class="perdus haute">${perdus.map(nomPerdu).join('')}</div>` : '') : '';
  if (t > 12700 && perdus.length) return `<div class="perdus">${perdus.filter((a, i) => t > 13700 + 1500 * i).map(nomPerdu).join('')}</div>`;
  return t > 2300 ? carteTresor(c.objet, t > 9300 ? 'posee' : '', t > 9300 ? `<p class="garde">${nu('bon')} Rangé dans la collection de ${nomDe(c.id)}</p>` : '') : '';
}
/** le volet qui passe devant l'image entre deux moments ; rend le temps à attendre avant de changer de plan */
function volet(image, V_ = 1) {
  if (superpose || matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden) return 0;
  document.querySelectorAll('.volet').forEach((x) => x.remove()); const v = document.createElement('div'); v.className = 'volet'; v.setAttribute('aria-hidden', 'true');
  v.innerHTML = `<i></i><i></i><i></i><div>${image ? `<img src="${esc(image)}" alt="">` : '<span class="logo">GUZ</span>'}</div>`; document.body.appendChild(v); setTimeout(() => v.remove(), 1250); son.fx.volet && son.fx.volet(); return 420 / V_;
}
function eclair() { const f = $('#flash'); f.classList.remove('actif'); void f.offsetWidth; f.classList.add('actif'); }

function adresseJeu() {
  const local = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  if (!local) return location.origin + '/m';
  if (!info.adresses.length) return null;
  return info.adresses[iAdresse % info.adresses.length].url;
}
function qrSvg(url) {
  const q = window.qrcode(0, 'M');
  q.addData(url);
  q.make();
  return q.createSvgTag({ cellSize: 8, margin: 1, scalable: true });
}
const dateCourte = (iso) => { try { return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }); } catch { return ''; } };
function compte(t) {
  if (t.nbAudio && t.nbTexte) return `${t.nbTexte} questions et ${t.nbAudio} extraits`;
  if (t.nbAudio) return `${t.nbAudio} extraits à reconnaître`;
  return `${t.nbTexte} questions`;
}

// ---------------------------------------------------------------- vues
function blocHistorique(h, classe, max) {
  if (!h || !h.total) return '';
  const recentes = h.recentes.slice(0, max).map((p) => `<li><span>${dateCourte(p.date)}</span><b>${esc(p.joueurs[0] ? p.joueurs[0].nom : '')}</b><span>${p.joueurs[0] ? p.joueurs[0].score + ' pts' : ''}</span></li>`).join('');
  const general = h.general.slice(0, max).map((g) => `<li><b>${esc(g.nom)}</b><span>${g.victoires} victoire${g.victoires > 1 ? 's' : ''}, ${g.points} pts</span></li>`).join('');
  return `<div class="pancarte ${classe}"><h3>Anciennes parties</h3><ol>${recentes}</ol><h3>Classement général</h3><ol>${general}</ol></div>`;
}

// neuf thèmes en vitrine, qui changent toutes les douze secondes
const vitrine = (L) => { const n = Math.ceil(L.length / 9), k = L.length > 9 ? Math.floor(maintenant() / 12000) % n * 9 : 0; return L.length > 9 ? Array.from({ length: 9 }, (_, i) => L[(k + i) % L.length]) : L; };
/** une nouvelle version du jeu est publiée : la télé la propose, et suit son installation */
const puceMaj = (m) => { const v = esc(m.version); return `<p class="puce maj">${{ dispo: `<b>GUZ ${v} est sorti.</b> Touche U pour l'installer.`, ailleurs: `<b>GUZ ${v} est sorti.</b> Il t'attend sur GitHub.`, telecharge: `<b>GUZ ${v} arrive :</b> ${m.part || 0} %`, prepare: `<b>GUZ ${v}</b> se déballe.`, relance: `<b>GUZ ${v}</b> est installé. Le jeu redémarre.`, rate: '<b>La mise à jour n\'est pas passée.</b> Touche U pour réessayer.' }[m.etape] || ''}</p>`; };
/** les options de la partie, telles que le meneur les règle sur son téléphone : tout le monde les voit changer */
const DES = { roquette: 2, tomates: 2, battle: 2, dessin: 2, quidenous: 3, baratin: 2 }, exclusDe = (e) => (e && e.reglages.exclus) || [], COURT = (t) => NOMS[t].replace(/^(Le |La |Les |L')/, '').replace(' finale', '').replace(/^./, (c) => c.toUpperCase());
const dureeDe = (nb) => { const m = nb < 2 ? 5 : nb === 2 ? 8 : Math.round((6.1 * nb - 5) / 5) * 5; return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + String(m % 60).padStart(2, '0') : ''); };
function vueOptions(e) {
  const nb = e.reglages.nb || 5, L = exclusDe(e), T = Object.keys(NOMS), n = e.joueurs.filter((j) => j.connecte).length, meneur = e.joueurs.find((j) => j.id === e.meneurId), reste = T.length - L.length;
  return `<div class="pancarte options-partie" data-cle="options"><h3>La partie${meneur ? `<small>réglée par ${esc(meneur.nom)}</small>` : ''}</h3>
    <div class="opt-tete"><p data-opt="nb"><b>${nb}</b><span>manche${nb > 1 ? 's' : ''}<small>environ ${dureeDe(nb)}</small></span></p><p data-opt="aide" class="${e.reglages.aide ? 'oui' : ''}"><i>${nu(e.reglages.aide ? 'bon' : 'faux')}</i><span>${e.reglages.aide ? 'Ève explique' : 'Sans explication'}<small>${e.reglages.aide ? 'les règles au début' : 'ça démarre direct'}</small></span></p></div>
    <p class="opt-compte" data-opt="jeux">${L.length ? `<b>${reste}</b> mini-jeu${reste > 1 ? 'x' : ''} sur ${T.length}` : `Les <b>${T.length}</b> mini-jeux sont dans la partie`}</p>
    <ul>${T.map((t) => { const non = L.includes(t), tot = !non && DES[t] > 1 && n < DES[t]; return `<li data-cle="${t}" data-jeu="${t}" class="${non ? 'non' : tot ? 'attend' : ''}">${nu(ICONES[t])}<span>${COURT(t)}</span>${tot ? `<em>${DES[t]}+</em>` : ''}</li>`; }).join('')}</ul></div>`;
}
/** une option vient de changer : la ligne s'éclaire, et on le dit en haut de l'écran */
function surOptions(p, e) {
  if (!p || p.phase !== 'accueil' || e.phase !== 'accueil' || !p.reglages || !e.joueurs.length) return; const A = p.reglages, B = e.reglages, dits = [], clignote = [], sors = exclusDe(e).filter((t) => !exclusDe(p).includes(t)), reviens = exclusDe(p).filter((t) => !exclusDe(e).includes(t));
  if (A.nb !== B.nb) { dits.push(`${B.nb} manche${B.nb > 1 ? 's' : ''}, environ ${dureeDe(B.nb)}`); clignote.push('[data-opt="nb"]'); }
  if (!!A.aide !== !!B.aide) { dits.push(B.aide ? 'Ève expliquera les règles' : 'Pas d\'explication, on y va direct'); clignote.push('[data-opt="aide"]'); }
  if (sors.length || reviens.length) { dits.push(sors.length === 1 ? `Sans « ${NOMS[sors[0]]} »` : reviens.length === 1 ? `« ${NOMS[reviens[0]]} » revient` : reviens.length ? 'Tous les mini-jeux sont revenus' : `${sors.length} mini-jeux retirés`); clignote.push('[data-opt="jeux"]', ...[...sors, ...reviens].map((t) => `[data-jeu="${t}"]`)); }
  if (!dits.length) return; annoncer(dits.join('. '), 2400); son.fx.pop(); rendre(); for (const c of clignote) { const x = document.querySelector('#ui .options-partie ' + c); if (x && x.animate) x.animate([{ background: 'rgba(255,210,63,.85)', color: '#14162b', transform: 'scale(1.06)' }, { background: 'rgba(255,210,63,.55)', color: '#14162b', offset: 0.45 }, {}], { duration: 1100, easing: 'ease-out' }); }
}
const enumerer = (L) => (L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' et ' + L[L.length - 1]), attendus = (e) => e.joueurs.filter((j) => j.connecte && !j.pret && j.id !== e.meneurId);
/** trois, deux, un : la partie commence */
function vueDepart(e) { const k = Math.max(1, Math.ceil((e.depart.finA - maintenant()) / 1000 * (e.vitesse || 1))); return `<div class="depart"><p>La partie commence</p><b data-cle="d${k}">${k}</b></div>`; }
function vueAccueil(e) {
  if (e.depart) return vueDepart(e);
  const url = adresseJeu();
  const n = e.joueurs.length;
  const meneur = e.joueurs.find((j) => j.id === e.meneurId);
  const nb = e.reglages.nb || 5, touche = (t, quoi) => `<span>${[].concat(t).map((k) => `<kbd>${k}</kbd>`).join('')}${quoi}</span>`;
  const touches = TELE ? [[['▲', '▼'], `${nb} manche${nb > 1 ? 's' : ''}`], ['OK', 'lancer'], ['►', 'musique suivante'], ['Retour', 'menu']] : [[['+', '−'], `${nb} manche${nb > 1 ? 's' : ''}`], ['Entrée', 'lancer'], ['F', 'plein écran'], ['M', 'son'], ['N', 'musique suivante'], ['V', 'voix'], ['T', 'taille des textes'], ['G', `graphismes : ${qualite}`], ['C', 'image sur une autre télé'], ...(D.recompenses.some((x) => x.gros) ? [['D', 'voir un gros lot']] : [])];
  return `<div class="pancarte rejoindre">
      <h2>Scanne pour jouer</h2>
      ${url ? `<div class="qr">${qrSvg(url)}</div>${adresseVue ? `<p class="url">${esc(url.replace('http://', ''))}</p>` : ''}<p class="aide">Téléphone sur le même wifi que ${ICI}.</p>${antenne.sansPhoto()}${info.adresses.length > 1 && !TELE ? '<p class="aide">Le code ne s\'ouvre pas ? Touche A.</p>' : ''}`
    : '<p class="url">Aucun réseau détecté</p><p class="aide">' + (TELE ? 'Connecte la télé au wifi : le code apparaîtra tout seul.' : 'Connecte ce PC au wifi, puis recharge la page.') + '</p>'}
    </div>
    <div class="bas-accueil"><div class="pied-accueil">
      <p>${n ? `<b>${n} joueur${n > 1 ? 's' : ''}</b> sur le plateau. ${attendus(e).length ? `On attend ${enumerer(attendus(e).map((j) => esc(j.nom)))} : touchez « Je suis prêt ».` : meneur ? `${n > 1 ? 'Tout le monde est prêt. ' : ''}${esc(meneur.nom)} lance la partie depuis son téléphone.` : ''}` : 'Le plateau attend ses premiers joueurs.'}</p>
    </div>
    <div class="touches-accueil">${touches.map(([t, q]) => touche(t, q)).join('')}${e.themes.some((t) => t.deezer) ? '<p>Extraits musicaux : Deezer, pour une écoute privée en famille.</p>' : ''}${e.installation ? `<p>Installation des voix : ${e.installation.fait} sur ${e.installation.total}</p>` : ''}</div></div>
    ${n ? vueOptions(e) : ''}${e.themes.length && !n ? `<div class="pancarte programme"><h3>${e.themes.length > 9 ? `Au programme : ${e.themes.length} thèmes` : 'Au programme'}</h3><div>${vitrine(e.themes).map((t) => `<figure>${img(t.image)}<figcaption>${esc(t.nom)}</figcaption></figure>`).join('')}</div></div>` : ''}
    ${blocHistorique(e.historique, 'anciennes', 3)}${e.maj ? puceMaj(e.maj) : ''}`;
}

function meta(e, plus = '') {
  const m = e.manche, q = e.question;
  let h = e.phase === 'annonceManche' ? `<span class="puce">Manche ${e.mancheIndex + 1} sur ${e.manches.length}</span>` : '';
  h += `<span class="puce">${nu(ICONES[m.type])} ${NOMS[m.type]}</span>`;
  if (q && q.total && m.type !== 'battle') h += `<span class="puce">Question ${q.n} sur ${q.total}</span>`;
  if (m.type === 'roquette' && m.fusees) h += `<span class="puce">${m.fusees > 1 ? 'Encore ' + m.fusees + ' roquettes' : 'Dernière roquette'}</span>`;
  if (m.type === 'battle' && m.enjeu && e.phase === 'question') h += `<span class="puce enjeu">Une erreur : −${m.enjeu}</span>`;
  if (m.theme) h += `<span class="puce theme">${img(m.theme.image, 'vignette')} ${esc(m.theme.nom)}</span>`;
  return `<div class="meta">${h}${superpose ? '' : plus}</div>`;
}

// les épreuves (ballon, écho, gribouillage, qui de nous) : ce qu'on dit en haut de l'écran
function statutEpreuve(e) {
  if (estSix(e.question)) return six.statut(e);
  const q = e.question, E = q.epreuve, r = e.phase === 'resultat' ? e.resultat : null, C = e.joueurs.filter((j) => j.connecte), n = Object.keys(e.repondu).length, noms = (L) => L.map((id) => `<b>${nomDe(id)}</b>`).join(' et '), prets = maintenant() >= q.ouvreA, s = (k) => (k > 1 ? 's' : '');
  if (E.type === 'ballon') {
    if (r) { const G = Object.entries(r.resultats).filter(([, x]) => x.gros); return G.length ? `${noms(G.map(([id]) => id))} : ${G[0][1].taille} coups de pompe, sans éclater` : 'Tous les ballons ont éclaté'; }
    const c = Object.values(E.ballons).filter((b) => b.creve).length; return !prets ? 'Pouces prêts ?' : c ? `<b>${c}</b> ballon${s(c)} éclaté${s(c)}, encore ${C.length - c} en l'air` : 'Tapotez ! Si vous arrêtez, ça fuit';
  }
  if (E.type === 'echo') { if (r) { const G = Object.entries(r.resultats).filter(([, x]) => x.ok).map(([id]) => id); return G.length ? `Sans faute : ${noms(G)}` : 'Personne n\'a tout retenu'; } return !prets ? 'Regardez bien l\'ordre' : `<b>${n}</b> sur ${C.length} ${n > 1 ? 'ont' : 'a'} fini`; }
  if (E.type === 'dessin') { if (r) { const t = Object.values(r.resultats).filter((x) => x.ok && !x.artiste).length; return t ? `<b>${t}</b> bonne${s(t)} réponse${s(t)}. ${nomDe(E.artiste)} marque aussi` : 'Personne n\'a trouvé'; } return prets ? `<b>${n}</b> réponse${s(n)} sur ${Math.max(1, C.length - 1)}` : `<b>${nomDe(E.artiste)}</b> dessine`; }
  if (r) { const L = E.elus || [], v = L.length ? ((E.votes || {})[L[0]] || []).length : 0; return L.length ? `${noms(L)}, avec ${v} vote${s(v)}${L.length > 1 ? ' chacun' : ''}` : 'Pas de majorité cette fois'; } return `<b>${n}</b> vote${s(n)} sur ${C.length}`;
}
function statut(e) {
  const m = e.manche, q = e.question, r = e.resultat;
  if (q && q.epreuve && ['question', 'resultat'].includes(e.phase)) return `<div class="statut">${statutEpreuve(e)}</div>`;
  const sec = 7000 / e.vitesse;
  switch (e.phase) {
    case 'question':
      if (m.type === 'roquette') return `<div class="statut alerte">${nu('roquette')} La roquette est sur <b>${nomDe(e.porteurId)}</b></div>`;
      if (m.type === 'tomates') {
        const hors = e.joueurs.filter((j) => j.verrou).map((j) => esc(j.nom));
        return `<div class="statut">${nu('tomate')} Buzzez dès que vous savez${hors.length ? '. Hors jeu : ' + hors.join(', ') : ''}</div>`;
      }
      if (maintenant() < q.ouvreA) return '<div class="statut">Prêts ?</div>';
      { const attendus = e.joueurs.filter((j) => j.connecte && !(m.type === 'battle' && j.elimine)).length;
        return `<div class="statut"><b>${Object.keys(e.repondu).length}</b> réponse${Object.keys(e.repondu).length > 1 ? 's' : ''} sur ${attendus}</div>`; }
    case 'reponseBuzz': return `<div class="statut alerte"><b>${nomDe(e.buzzeurId)}</b> a buzzé. À lui de répondre.</div><div class="barre" style="width:24rem"><i data-fin="${e.finReponseA}" data-duree="${sec}"></i></div>`;
    case 'cible': return `<div class="statut alerte"><b>${nomDe(e.cible && e.cible.id)}</b> ${e.cible && e.cible.raison === 'roquette' ? 'choisit sur qui renvoyer la roquette' : 'choisit qui arroser'}</div>`;
    case 'transfert': return `<div class="statut alerte">${nu('roquette')} La roquette file vers <b>${nomDe(e.transfert && e.transfert.a)}</b></div>`;
    case 'resultat': {
      if (r.nombre) { const t = Object.entries(r.resultats).filter(([, x]) => x.rang).sort((a, b) => a[1].rang - b[1].rang)[0]; const seul = Object.keys(r.resultats).length === 1; return `<div class="statut ${r.info ? 'info' : ''}">${t ? (t[1].pile ? `<b>${nomDe(t[0])}</b> tombe pile dessus !` : seul ? `<b>${nomDe(t[0])}</b>, à ${esc(nombreFr(Math.abs(t[1].valeur - r.valeur), { ...q.nombre, min: 0, unite: '' }))} près.` : `Le plus proche : <b>${nomDe(t[0])}</b>.`) : 'Personne n\'a répondu.'} ${esc(r.info || '')}</div>`; }
      if (r.court) return `<div class="statut alerte">Raté. La roquette reste sur <b>${nomDe(e.porteurId)}</b></div>`;
      if (m.type === 'tomates') {
        if (!r.gagnantId) return '<div class="statut">Personne n\'a trouvé.</div>';
        return `<div class="statut"><b>${nomDe(r.gagnantId)}</b> a trouvé${r.cibleId ? ` et arrose <b>${nomDe(r.cibleId)}</b>` : ''}.</div>`;
      }
      if (r.info) return `<div class="statut info">${esc(r.info)}</div>`;
      { const bons = Object.values(r.resultats).filter((x) => x.ok).length;
        return `<div class="statut">${bons ? `<b>${bons}</b> bonne${bons > 1 ? 's' : ''} réponse${bons > 1 ? 's' : ''}` : 'Personne n\'a trouvé.'}</div>`; }
    }
    default: return '';
  }
}

// « y a-t-il », « peut-on », « ? » : jamais coupés en bout de ligne
const insecable = (t) => esc(t).replace(/(\S+-(?:t-)?(?:il|elle|on|ce|tu|vous|ils|elles|je|nous|là|être))(?![\wà-ÿ])/gi, '<span class="uni">$1</span>').replace(/ ([?!:;»])/g, '&nbsp;$1').replace(/« /g, '«&nbsp;');
function vueEpreuve(e) {
  const q = e.question, E = q.epreuve, r = e.phase === 'resultat' ? e.resultat : null, prets = maintenant() >= q.ouvreA, forme = { rond: '●', triangle: '▲', carre: '■', etoile: '★' };
  const [grand, petit] = estSix(q) ? six.textes(e) : E.type === 'ballon' ? (r ? [`Ils éclataient à ${E.limite} coups de pompe`, 'Chaque coup rapporte 20 points, et le plus gros 250 de plus.'] : [q.texte, prets ? 'Tapotez votre téléphone. Quand vous arrêtez, le ballon fuit.' : 'Le téléphone devient une pompe.'])
    : E.type === 'echo' ? (r ? ['Il fallait faire', `<span class="suite-echo">${E.suite.map((i) => `<i style="--c:${TOUCHES[i][0]}">${forme[TOUCHES[i][1]]}</i>`).join('')}</span>`] : prets ? ['À vous !', `${E.suite.length} touches, dans le même ordre.`] : [q.texte, `${E.suite.length} touches à retenir.`])
      : [q.texte, r ? ((E.elus || []).length ? 'La majorité gagne 300 points, et les élus 150.' : 'Personne n\'est d\'accord : personne ne marque.') : 'Votez sur votre téléphone. On a le droit de voter pour soi.'];
  return `<div class="haut">${meta(e, statut(e))}</div><div class="bas"><div class="rang-statut"><div>${superpose ? statut(e) : ''}</div></div><div class="tiers mise epreuve" data-cle="q${q.uid}${E.etape || ''}${r ? 'r' : ''}"><div class="colonne"><div class="pancarte question ${grand.length > 70 ? 'longue' : ''}"><p>${insecable(grand)}<small>${petit}</small></p></div>${r || (estSix(q) && six.sansBarre(q)) ? '' : `<div class="barre"><i data-fin="${q.finA}" data-duree="${q.duree}"></i></div>`}</div></div></div>`;
}
function vueQuestion(e) {
  const q = e.question, r = e.phase === 'resultat' ? e.resultat : null; if (q.epreuve && !['dessin', 'vestiaire'].includes(q.epreuve.type)) return vueEpreuve(e);
  const now = maintenant();
  const visibles = now >= q.ouvreA || e.phase !== 'question';
  const bonne = r ? r.bonne : e.phase === 'boom' && e.boom ? e.boom.bonne : -1;
  const long = q.texte.length > 70;
  const reps = q.choix.map((c, i) => `<div class="rep rep-${LETTRES[i]} ${bonne >= 0 ? (i === bonne ? 'bonne' : 'terne') : ''} ${c.i ? 'avec-image' : ''}">${c.i ? img(c.i, 'mini') : ''}<b>${LETTRES[i]}</b><div><span>${esc(c.t)}</span>${c.s ? `<small>${esc(c.s)}</small>` : ''}</div></div>`).join('');
  const mystere = e.manche.type === 'image' && e.phase === 'question';
  const barre = e.phase === 'question' ? `<div class="barre"><i data-fin="${q.finA}" data-duree="${q.duree}"></i></div>` : '';
  const tir = ['cible', 'transfert'].includes(e.phase), enonce = q.type === 'audio' && bonne >= 0 ? `<p><small>C'était</small>${esc(q.morceau ? q.morceau.titre : q.choix[bonne].t)}${(q.morceau ? q.morceau.artiste : q.choix[bonne].s) ? `<em>${esc(q.morceau ? q.morceau.artiste : q.choix[bonne].s)}</em>` : ''}</p>` : `<p>${insecable(q.texte)}</p>`;
  return `<div class="haut">${meta(e, statut(e))}${e.manche.type === 'battle' ? vueEnergie(e) : e.manche.type === 'roquette' ? vueVies(e) : ''}</div>
    ${mystere ? `<div class="mystere-cadre"><img src="${esc(q.image)}" alt="" data-net="${q.ouvreA}" data-duree="${q.duree}" style="filter:blur(3rem)"></div>` : ''}
    <div class="bas ${tir ? 'tir' : ''}"><div class="rang-statut"><div>${superpose ? statut(e) : ''}</div></div>
      ${tir ? '' : `<div class="tiers ${q.choix.some((c) => c.t.length > (c.i ? 26 : 34)) ? 'longs' : ''} ${q.type === 'audio' ? 'sonore' : ''} ${visibles ? '' : 'lecture'} ${mystere ? 'mystere' : ''} ${q.choix.length === 2 ? 'duo' : ''}" data-cle="q${q.uid}">${mystere ? '' : `<div class="illu">${illustration(q, bonne)}</div>`}<div class="colonne">
        <div class="pancarte question ${long ? 'longue' : ''}">${enonce}${q.type === 'audio' && bonne < 0 ? '<div class="egaliseur">' + '<i></i>'.repeat(17) + '</div>' : ''}</div>${barre}
        ${q.nombre ? regleNombre(e, q, r) : `<div class="reponses">${visibles ? reps : ''}</div>`}</div></div>`}</div>`;
}

// la règle du Juste Nombre : une fois les réponses closes, chacun est posé là où il a visé
const EN_TOUTES = { m: 'mètres', km: 'kilomètres', cm: 'centimètres', kg: 'kilos', g: 'grammes', 'km/h': 'kilomètres par heure', '°C': 'degrés' };
function regleNombre(e, q, r) {
  const n = q.nombre, ou = (v) => ((v - n.min) / (n.max - n.min)) * 100, court = (v) => esc(nombreFr(v, { ...n, unite: '' }));
  const traits = (r ? [0, 1] : [0, 0.25, 0.5, 0.75, 1]).map((f) => `<i style="left:${f * 100}%"><small>${court(Number((Math.round((n.min + (n.max - n.min) * f) / n.pas) * n.pas).toFixed(2)))}</small></i>`).join('');
  if (!r) return `<div class="pancarte regle-nb"><div class="piste">${traits}</div><p>${maintenant() < q.ouvreA ? 'Préparez votre pouce.' : `Réglez votre nombre sur le téléphone${n.unite ? ', en ' + esc(EN_TOUTES[n.unite] || n.unite) : ''}.`}</p></div>`;
  // les têtes s'écartent quand plusieurs joueurs ont visé au même endroit ; un fil montre où chacun est tombé
  const L = Object.entries(r.resultats).filter(([, x]) => x.valeur != null).map(([id, x]) => ({ id, x, p: ou(x.valeur) })).sort((u, v) => u.p - v.p), ecart = Math.min(9, 100 / Math.max(1, L.length - 1)); let fin = -99;
  for (const t of L) { t.q = Math.max(t.p, fin + ecart); fin = t.q; } fin = 100 + ecart; for (const t of L.slice().reverse()) { t.q = Math.min(t.q, fin - ecart); fin = t.q; }
  for (let k = 0; k < 40; k++) for (let i = 0; i < L.length; i++) { const v = L[i].q + (L[i].p - L[i].q) * 0.3; L[i].q = Math.max(i ? L[i - 1].q + ecart : 0, Math.min(i < L.length - 1 ? L[i + 1].q - ecart : 100, v)); }
  const fils = `<svg viewBox="0 0 100 10" preserveAspectRatio="none">${L.map((t) => `<path d="M${t.q.toFixed(2)} 0L${t.p.toFixed(2)} 10" stroke="${t.x.rang === 1 ? '#FFC93C' : 'rgba(255,255,255,.6)'}"/>`).join('')}</svg>`;
  const tetes = L.map((t) => { const f = persoDe(t.id), j = e.joueurs.find((y) => y.id === t.id); return `<span class="tete ${t.x.rang === 1 ? 'premier' : ''}" style="left:${t.q.toFixed(2)}%;--c:${D.couleurs[j ? j.couleur : 0]}"><img src="${f ? f.tete : ''}" alt=""><b>${court(t.x.valeur)}</b></span>`; }).join(''), v = ou(r.valeur);
  return `<div class="pancarte regle-nb close"><div class="piste">${traits}${fils}${tetes}<strong style="left:${v}%"><span class="${v > 84 ? 'a-droite' : v < 16 ? 'a-gauche' : ''}">${esc(nombreFr(r.valeur, n))}</span></strong></div></div>`;
}
function vueMise(e) {
  const m = e.manche, n = Object.keys(e.mises || {}).length, t = e.joueurs.filter((j) => j.connecte).length;
  if (!superpose) return `<div class="haut">${meta({ ...e, question: null }, `<span class="puce">Question ${(m.n || 0) + 1} sur ${m.total}</span>`)}</div><div class="bas"><div class="tiers mise" data-cle="mise${m.n || 0}"><div class="colonne"><div class="pancarte question"><p>Vous misez combien ?<small>Sans voir la question. ${n} mise${n > 1 ? 's' : ''} sur ${t}</small></p></div><div class="barre"><i data-fin="${e.finMiseA}" data-duree="${10000 / e.vitesse}"></i></div></div></div></div>`;
  return `<div class="haut"><div class="meta"><span class="puce">${nu('mise')} ${NOMS.mise}</span><span class="puce">Question ${(m.n || 0) + 1} sur ${m.total}</span></div></div>
    <div class="pancarte pari"><div class="affiche">${img((m.theme && m.theme.image) || MANCHES.mise)}</div><div><p class="petit">${m.theme ? esc(m.theme.nom) : ''}</p><h1>Vous misez combien ?</h1><p class="regle">Sans voir la question. Bonne réponse : la mise est à vous. Sinon, elle s'envole.</p><div class="barre"><i data-fin="${e.finMiseA}" data-duree="${10000 / e.vitesse}"></i></div><p class="compte"><b>${n}</b> mise${n > 1 ? 's' : ''} sur ${t}</p></div></div>`;
}

function illustration(q, bonne) {
  if (q.type === 'audio') return bonne >= 0 ? pochette(q, q.choix[bonne]) : platine(q);
  const u = q.image || (q.theme && q.theme.image);
  return u ? img(u) : '';
}

function vueVies(e, perdue) {
  const m = e.manche, max = m.viesMax || 2, de = (j) => (m.vies && m.vies[j.id] != null ? m.vies[j.id] : max);
  return `<div class="energie vies-tv">${e.joueurs.filter((j) => j.connecte).map((j) => `<div class="${de(j) < 1 ? 'ko' : ''} ${j.id === e.porteurId && e.phase !== 'boom' ? 'porte' : ''}" data-cle="${j.id}"><span>${esc(j.nom)}</span>${vies(de(j), max, perdue === j.id)}</div>`).join('')}</div>`;
}
function vueEnergie(e) {
  const tri = e.joueurs.filter((j) => j.energie != null).sort((a, b) => (a.elimine - b.elimine) || b.energie - a.energie);
  return `<div class="energie">${tri.map((j) =>
    `<div class="${j.elimine ? 'ko' : j.sauve ? 'fil' : ''}"><span>${esc(j.nom)}</span><b>${j.elimine ? 'K.-O.' : j.energie}</b><span class="jauge"><i style="width:${j.energie}%;background:${D.couleurs[j.couleur]}"></i></span></div>`).join('')}</div>`;
}

function listeClassement(lignes, max, prix) {
  return `<ol>${lignes.map((j, i) => `<li><span class="rang">${j.rang || i + 1}</span><span class="pastille" style="background:${D.couleurs[j.couleur]}"></span><span class="nom">${esc(j.nom)}${((p) => (p ? `<small>${esc(p.nom)}</small>` : ''))((prix || []).find((x) => x.id === j.id))}</span>${max != null ? `<span class="jauge"><i style="width:${Math.round((j.score / Math.max(1, max)) * 100)}%"></i></span>` : ''}<span class="pts">${j.score}</span></li>`).join('')}</ol>`;
}

const auChoix = (e) => { const L = e.themes.filter((t) => (e.proposes || []).includes(t.id)); return L.length ? L : e.themes; };
const colonnes = (n) => (n <= 3 ? Math.max(1, n) : n <= 6 ? 3 : n <= 8 ? 4 : n === 9 ? 3 : n <= 10 ? 5 : n <= 12 ? 6 : Math.ceil(n / 3));
function vue(e) {
  if (!ouvert) return ''; if (demo) return lot && lot.scene === 'pose' ? carteGros(lot.id) : '';
  const m = e.manche;
  switch (e.phase) {
    case 'accueil': return vueAccueil(e);
    case 'intro': return '';                                                                                       // tout se passe sur le plateau (intro.js)
    case 'aide': return `<div class="pas-a-pas" aria-label="Les règles, ${e.aide.n} sur ${e.aide.total}">${Array.from({ length: e.aide.total }, (_, i) => `<i class="${i < e.aide.n ? 'fait' : ''}"></i>`).join('')}<span>Entrée pour passer</span></div>`;
    case 'choixTheme':
      if (!superpose) return `<div class="bas"><div class="sous-titre"><b>${nomDe(e.choisisseurId)}</b> choisit sur son téléphone</div><div class="barre courte"><i data-fin="${e.finChoixA}" data-duree="${(e.dureeChoix || 40000)}"></i></div></div>`;
      return `<div class="haut"><div class="pancarte titre-phase">${nomDe(e.choisisseurId)} choisit le thème de la manche ${e.mancheIndex + 1}${auChoix(e).length < e.themes.length ? `<small>Et ${e.themes.length - auChoix(e).length} autres sur son téléphone</small>` : ''}</div>
          <div class="barre"><i data-fin="${e.finChoixA}" data-duree="${(e.dureeChoix || 40000)}"></i></div></div>
        <div class="grille-themes" style="--col:${colonnes(auChoix(e).length)}">${auChoix(e).map((t) => `<button class="carte-theme ${t.joue ? 'jouee' : ''}" data-a="theme" data-id="${esc(t.id)}" style="--c:${t.couleur}">${img(t.image)}${ic(t.emoji)}<span class="legende"><b>${esc(t.nom)}</b><small>${compte(t)}${t.joue ? ', déjà joué' : ''}</small></span></button>`).join('')}</div>`;
    case 'annonceManche':
      if (!superpose) return `<div class="haut">${meta(e)}</div>`;
      return `<div class="centre cote"><div class="pancarte annonce-manche"><div class="affiche">${img(MANCHES[m.type])}</div><div class="contenu"><p class="petit">Manche ${e.mancheIndex + 1} sur ${e.manches.length}</p><h1>${NOMS[m.type]}</h1><p class="regle">${REGLES[m.type]}</p>${m.theme ? `<span class="puce theme">${img(m.theme.image, 'vignette')} ${esc(m.theme.nom)}</span>` : m.type === 'battle' ? '<span class="puce">Tous les thèmes mélangés</span>' : ''}</div></div></div>`;
    case 'mise': return vueMise(e);
    case 'atouts': { const I = e.instant; if (!I) return ''; const n = Object.keys(I.faits).length; return `<div class="bas decision"><div class="sous-titre">${n < I.pour.length ? `Jouez-le ou gardez-le, sur votre téléphone<span><b>${n}</b> sur ${I.pour.length}</span>` : 'Tout le monde a décidé'}</div><div class="barre"><i data-fin="${I.finA}" data-duree="${I.duree}"></i></div></div>`; }
    case 'question': case 'reponseBuzz': case 'cible': case 'transfert': case 'resultat':
      return e.question ? vueQuestion(e) : '';
    case 'boom': {
      const b = e.boom || {};
      const dit = b.protege ? `La carapace de <b>${nomDe(b.victimeId)}</b> a tenu` : `<b>${nomDe(b.victimeId)}</b> perd une vie${b.malus ? ` et ${b.malus} points` : ''}${b.grille ? '. Plus de vie !' : ''}`, P = Object.keys(b.primes || {});
      if (!superpose) return `<div class="haut">${meta(e)}${vueVies(e, b.protege ? null : b.victimeId)}</div><div class="bas"><div class="sous-titre">${dit}${b.fini && P.length ? `<small>${P.length > 1 ? 'Encore debout' : 'Seul debout'} : ${P.map((id) => `<b>${nomDe(id)}</b> +${b.primes[id]}`).join(', ')}</small>` : ''}</div></div>`;
      return `<div class="centre"><div class="boum">BOUM !</div><p>${b.protege ? `La carapace de <b>${nomDe(b.victimeId)}</b> a tenu` : `<b>${nomDe(b.victimeId)}</b> perd ${b.malus} points`}</p></div>`;
    }
    case 'scores': {
      const suivante = e.manches[e.mancheIndex + 1];
      return `<div class="scores">${superpose ? '<h1>Classement</h1>' : ''}${suivante ? `<div class="pancarte suite">${img(MANCHES[suivante.type], 'vignette')}<p><small>À suivre</small>${NOMS[suivante.type]}</p></div>` : ''}</div>`;
    }
    case 'cadeau': return e.cadeau ? vueCadeau(e) : '';
    case 'final': {
      const c = e.final.classement;
      return `<div class="final"><div class="cote-final">
        <div class="pancarte gagnant"><div class="affiche heros">${c[0] ? `<img src="${(persoDe(c[0].id) || { carte: `/visuels/persos/${c[0].perso}_carte.webp` }).carte}" alt="">` : img(MANCHES.battle)}</div><p>${e.final.battle ? 'Dernier debout de la Battle finale' : 'Meilleur score'}</p><h1>${c[0] ? esc(c[0].nom) + ' remporte la partie' : 'Partie terminée'}</h1>${c[0] ? `<p class="mot">«&nbsp;${esc(((persoDe(c[0].id) || D.persos.find((p) => p.id === c[0].perso) || D.persos[0]).lignes.gagne)[0])}&nbsp;»</p>` : ''}${e.final.record ? `<p class="record">Record battu${c[0] && e.final.record.id !== c[0].id ? ' par ' + esc(e.final.record.nom) : ''} : ${e.final.record.score.toLocaleString('fr-FR')} points</p>` : ''}${e.cadeau && e.cadeau.objet ? carteTresor(e.cadeau.objet) : ''}</div>
        <div class="pancarte classement"><h2>Classement de la partie</h2>${e.final.battle ? '<p class="note">Dans l\'ordre de la Battle finale. À droite, les points marqués avant.</p>' : ''}${listeClassement(c, null, e.final.prix)}</div></div>
        ${blocHistorique(e.historique, 'historique', 4)}
        <p class="suite-final">${TELE ? 'OK' : 'Entrée'}, ou le téléphone du meneur, pour revenir à l'accueil</p></div>`;
    }
    default: return '';
  }
}

let prechargees = 0;
function rendre() {
  if (!etat) return; antenne.maj(etat);
  if (prechargees !== etat.themes.length) { prechargees = etat.themes.length; precharger([...D.recompenses.map((r) => `/visuels/r/${r.id}.webp`), ...Object.values(MANCHES), ...etat.themes.map((t) => t.image)]); }
  const ui = $('#ui'), phase = ouvert ? etat.phase : 'titre', famille = ['question', 'reponseBuzz', 'cible', 'transfert', 'resultat'].includes(phase) ? 'jeu' : phase;
  if (ui.dataset.famille && ui.dataset.famille !== famille && ui.childNodes.length && !superpose) { const f = ui.cloneNode(true); f.removeAttribute('id'); f.className = 'sortie'; f.setAttribute('aria-hidden', 'true'); ui.after(f); setTimeout(() => f.remove(), 280); ui.replaceChildren(); ui._h = null; }
  ui.dataset.famille = famille; html(ui, vue(etat)); cartes.maj(ouvert ? etat : null);
  document.body.dataset.phase = phase;
}

// ---------------------------------------------------------------- la présentation d'Ève et les règles de chaque manche
const attendre = async (ms) => { let reste = ms; while (reste > 0) { const t = performance.now(); await new Promise((r) => setTimeout(r, Math.min(reste, 160))); if (!(etat && etat.pause)) reste -= performance.now() - t; } };      // la pause ne compte pas
const lecture = (t) => 1.6 + t.length * 0.062;                                     // le temps de lire, quand il n'y a pas de voix
const variante = (L, cle) => L[Math.abs([...cle].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7)) % L.length];
const graineSoiree = String(Math.floor(Math.random() * 1e6));
/** Ève parle sans bulle : ce qu'elle dit est déjà écrit à l'écran. Rend la durée, ou 0 si la phrase n'a pas de voix */
const direEve = async (t) => { if (!voix.connait('eve', t)) return 0; const s = await voix.dire('eve', t); if (s) plateau.parler('eve', s); return s || 0; };
/** le tutoriel sur un vrai téléphone, raconté par Ève. Rend vrai quand il est fini, faux si la partie est passée à autre chose, null si on ne peut pas le montrer */
async function raconterTuto(type, o, ici, V_) {
  if (!tuto || !await tuto.jouer(type, o)) return null; if (!ici()) { tuto.arreter(); return false; }
  plateau.sequence([]); plateau.plan('aide', { direct: true }); plateau.eclairage('aide', 4); plateau.reposHote('eve', 'montre'); son.fx.page && son.fx.page(); dire(null);
  const ok = await tuto.raconter(type, { dire: direEve, lire: lecture, continuer: ici, vitesse: V_ });
  if (ok) { const f = REPLIQUES.eveRegle && Math.random() < 0.6 && tirer(REPLIQUES.eveRegle, (t) => voix.connait('eve', t)), s = f ? await direEve(f) : 0; await attendre((s * 1000 + 350) / V_); }
  tuto.arreter(); return ici();
}
async function presenterPage(e) {
  const a = e.aide, V_ = e.vitesse || 1, ici = () => etat && etat.phase === 'aide' && etat.aide && etat.aide.n === a.n, t = variante(AIDE[a.page], graineSoiree + a.page);
  await attendre((a.n === 1 ? 500 : 250) / V_); if (!ici()) return;
  const T = { telephone: ['chrono', 'Ton téléphone, c\'est ton buzzer', 'Pour commencer'], atouts: ['atout', 'Ton atout', 'Le petit plus'] }[a.page];
  if (T) { const r = await raconterTuto(T[0], { titre: T[1], sur: T[2] }, ici, V_); if (r) { reglesVues.add(T[0]); act('suite', { n: a.n }); } if (r !== null) return; }
  const s = await dire(t, 0, 'Ève Idemment'); await attendre(Math.max(a.page === 'fin' ? 2400 : 4600, (s || lecture(t)) * 1000 + 650) / V_); if (ici()) act('suite', { n: a.n });
}
const reglesVues = new Set();
async function presenterManche(e) {
  const i = e.mancheIndex, m = e.manche, V_ = e.vitesse || 1, ici = () => etat && etat.phase === 'annonceManche' && etat.mancheIndex === i;
  const mot = tirer(REPLIQUES[m.type]), t0 = performance.now(), s = await dire(mot, 0); await attendre(Math.max(2600 / V_, ((s || lecture(mot)) * 1000 + 350) / V_, finOuverture - t0 + 500 / V_)); if (!ici()) return;
  if (!reglesVues.has(m.type)) { const g = scenes.gag(m.type); if (g) { dire(null); await attendre(g / V_); if (!ici()) return; } }
  if (!reglesVues.has(m.type)) {                                                // la règle, montrée par Ève sur le grand mur ; une seule fois par soirée
    reglesVues.add(m.type); const r = await raconterTuto(m.type, {}, ici, V_); if (r === false) return;
    if (r === null) {                                                           // pas de téléphone à montrer : l'ancienne démonstration, sur le mur
      regleVue = true; plateau.plan('aide', { direct: true }); plateau.eclairage('aide', 4); plateau.reposHote('eve', 'montre'); son.fx.page && son.fx.page();
      for (const t of TUTOS[m.type].etapes) { const s = voix.connait('eve', t) ? await dire(t, 0, 'Ève Idemment') : (dire(t, 0, 'Ève Idemment'), 0); await attendre(Math.max(1700, (s || lecture(t)) * 1000 + 250) / V_); if (!ici()) return; }
    }
  } else await attendre(900 / V_);
  if (m.type === 'battle' && !await scenes.combattants(etat, ici)) return;
  if (m.type === 'roquette') { dire(null); plateau.plan('large'); plateau.roquetteSur(e.porteurId); son.fx.sifflement(); await attendre(1700 / V_); }
  if (ici()) act('suite', { n: i });
}

// ---------------------------------------------------------------- mise en scène
let finMinuit = null; const arreterMinuit = () => { if (finMinuit) finMinuit(2); finMinuit = null; };      // l'air de minuit, tant qu'il joue
let echos = [];                                                                 // les notes de l'écho, programmées à l'avance
function resultatEpreuve(e, V_) {
  const q = e.question, r = e.resultat, E = q.epreuve, L = Object.entries(r.resultats), bons = L.filter(([, x]) => x.ok).map(([id]) => id), ici = () => etat.phase === 'resultat' && etat.question && etat.question.uid === q.uid, apres = (ms, fn) => setTimeout(() => { if (ici()) fn(); }, ms / V_);
  const gains = (ms) => L.forEach(([id, x], i) => { if (x.gain) apres(ms + 90 * i, () => pop(id, (x.gain > 0 ? '+' : '') + x.gain, x.gain > 0 ? 'bon' : 'moins')); }), dit = (R, delai, limite = 2200, qui = 'Guz') => commenter(R, { duree: r.duree, delai: delai / V_, limite: limite / V_, ms: 3200 / V_, qui });
  son.niveau(0.2); son.reprendreExtrait(); plateau.photos(bons.length ? 1.1 : 0.1); const lumiere = () => { plateau.eclairage(bons.length ? 'bon' : 'faux', 6); apres(2300, () => plateau.eclairage('jeu', 1.6)); };
  if (estSix(q)) { six.verdict(e, V_, { L, gains, dit, lumiere, apres }); return; }
  if (r.epreuve === 'ballon') {
    lumiere(); plateau.plan(plateau.general(), { direct: true }); gains(500); plateau.public(bons.length ? 'debout' : 'decu', 1, 3 / V_); (bons.length ? son.fx.bon : son.fx.faux)(); son.public(bons.length ? 'bravo' : 'deception', 0.7); for (const id of bons) { plateau.sauter(id); plateau.allumer(id, '#FFD23F'); }
    dit(bons.length ? REPLIQUES.gros : REPLIQUES.crevesTous, 700); plateau.sequence([...(bons.length ? [[1700 / V_, () => plateau.planJoueur(bons[0], { distance: 8, bas: true })]] : []), [3900 / V_, () => plateau.plan(plateau.general(), { direct: true })], [4500 / V_, () => { if (plateau.lacherBallons()) { son.fx.pfrout(); son.public('rire', 0.7); } }]]);
  } else if (r.epreuve === 'echo') {
    lumiere(); plateau.plan('mur', { direct: true }); E.suite.forEach((i, k) => apres(150 + 340 * k, () => son.fx.echo(i, 0.7))); const t = 340 * E.suite.length + 300; gains(t); apres(t, () => { (bons.length ? son.fx.bon : son.fx.faux)(); for (const [id, x] of L) if (x.ok) { plateau.sauter(id); plateau.allumer(id, '#2EE6C5'); } else plateau.geste(id, 'doute'); });
    plateau.public(bons.length ? 'joie' : 'decu', 1, 3 / V_); dit(bons.length ? REPLIQUES.echoBon : REPLIQUES.echoFaux, t + 200, 1600); plateau.sequence([[(t + 500) / V_, () => plateau.coupeGroupe(bons[0] || null)]]);
  } else if (r.epreuve === 'dessin') {
    lumiere(); plateau.plan('mur', { direct: true }); gains(900); const n = L.filter(([, x]) => x.ok && !x.artiste).length; (n ? son.fx.bon : son.fx.faux)(); son.public(n ? 'bravo' : 'rire', 0.7); plateau.public(n ? 'debout' : 'joie', 1, 3 / V_); for (const [id, x] of L) if (!x.artiste) { if (x.ok) { plateau.sauter(id); plateau.allumer(id, '#2EE6C5'); } else if (x.choix >= 0) plateau.secouer(id); else plateau.geste(id, 'doute'); }
    dit(n ? REPLIQUES.dessinBon : REPLIQUES.dessinRate, 900); plateau.sequence([[3300 / V_, () => { plateau.planJoueur(E.artiste, { distance: 8, bas: true }); plateau.geste(E.artiste, n ? 'bon' : 'faux'); }], [5700 / V_, () => plateau.plan('mur', { direct: true })]]);
  } else {
    // les votes tombent un par un, puis tout le monde montre l'élu du doigt
    const elus = E.elus || [], max = Math.max(0, ...Object.values(E.votes || {}).map((v) => v.length)), t = 500 + 420 * Math.max(1, max); plateau.eclairage('viser', 9); plateau.plan('mur', { direct: true }); son.fx.annonce && son.fx.annonce(); for (let k = 0; k < max; k++) apres(400 + 420 * k, () => son.fx.vote(k)); gains(t + 900);
    apres(t, () => { plateau.eclairage(elus.length ? 'bon' : 'faux', 6); plateau.public(elus.length ? 'debout' : 'decu', 1, 3 / V_); if (elus.length) { son.fx.bon(); son.public('rire', 0.9); plateau.accuser(elus); for (const id of elus) plateau.allumer(id, '#FFD23F'); } else son.fx.faux(); }); dit(elus.length ? REPLIQUES.elu : REPLIQUES.pasElu, t + 1100);
    plateau.sequence([[(t + 250) / V_, () => (elus.length ? plateau.coupeGroupe(elus[0]) : plateau.plan('mur', { direct: true }))], [(t + 2500) / V_, () => (elus.length ? plateau.planJoueur(elus[0], { bas: true }) : plateau.coupeGroupe(null))]]);
  }
}
const direct = creerDirect({ etat: () => etat, maintenant, voix, plateau, tirer, REPLIQUES });
const six = creerSix({ etat: () => etat, maintenant, nomDe, son, plateau, voix, pop, REPLIQUES, tirer, insecable, glisser: direct.glisser });
plateau.surSoucoupe = (quoi) => (quoi === 'avale' ? son.fx.ovniAvale() : son.fx.ovniRend());
const intro = creerIntro({ plateau, son, voix, dire, tirer, REPLIQUES, act, D, esc, persoDe, etat: () => etat, attendre, lecture, calme: matchMedia('(prefers-reduced-motion: reduce)').matches, unBuzzer: (id) => D.buzzers.find((x) => x.id === id), replique: (id) => replique(id, 'entre', 380) });
const scenes = creerScenes({ plateau, son, voix, dire, direEve, tirer, R: REPLIQUES, etat: () => etat, attendre, lecture, pop, D, esc, persoDe, nu }); let finOuverture = 0;      // l'ouverture de la manche se termine avant le tutoriel
const entreesPretes = new Set(), seriesDites = new Map();                                                    // trois bonnes réponses d'affilée, puis cinq : on le dit une fois, pas à chaque question
let tension = false;                                                             // les cinq dernières secondes : la salle s'assombrit et retient son souffle
/** la pause : le son s'arrête net, l'image continue de vivre derrière ; à la reprise, tout repart où ça en était */
function surPause(p, e) {
  if (!ouvert) return; clearTimeout(minuterieExtrait); intro.figer(!!e.pause); if (e.pause) { son.geler(true); echos.forEach(clearTimeout); echos = []; six.arreter(); direct.arreter(); return; }
  son.geler(false); const q = e.question; if (e.phase !== 'question' || !q) return; direct.programmer(e);
  if (estSix(q)) { six.programmer(q, e.vitesse); plateau.realiser({ v: e.vitesse, genre: q.epreuve.type === 'soucoupe' ? 'soucoupe' : 'image', mur: six.mur(q) }); } if (q.epreuve && q.epreuve.type === 'echo' && maintenant() < q.ouvreA) jouerEcho(q); if (q.type === 'audio' && maintenant() < q.ouvreA) programmerExtrait(q);
}
/** les notes sonnent en même temps que les lumières */
function jouerEcho(q) { const ep = q.epreuve; echos.forEach(clearTimeout); echos = ep.suite.map((i, k) => setTimeout(() => son.fx.echo(i), Math.max(0, ep.montreA + k * ep.pas - maintenant()))); echos.push(setTimeout(() => { if (etat.phase === 'question') { son.fond(fondDe(etat), 0.5); son.fx.bon(); } }, Math.max(0, q.ouvreA - maintenant()))); }
function programmerExtrait(q) { son.preparerExtrait(q.audio); minuterieExtrait = setTimeout(() => son.jouerExtrait(q.audio, { depart: q.depart, duree: q.extrait }), Math.max(0, q.ouvreA - maintenant())); }
function entrerPhase(e, nouvelleQ, avant = null) {
  clearTimeout(minuterieExtrait); tension = false; scenes.arreter(); if (e.phase !== 'annonceManche') regleVue = false;
  if (['choixTheme', 'annonceManche', 'scores', 'final'].includes(e.phase)) document.querySelectorAll('.replique').forEach((x) => x.remove());
  if (!['reponseBuzz', 'cible', 'transfert', 'cadeau', 'final'].includes(e.phase)) plateau.poursuivre(null);
  if (tuto && !['aide', 'annonceManche'].includes(e.phase)) tuto.arreter(); if (tuto && e.phase === 'accueil' && e.joueurs.length) setTimeout(() => { if (etat.phase === 'accueil') tuto.preparer(); }, 4000);
  if (!['aide', 'annonceManche'].includes(e.phase)) plateau.reposHote && plateau.reposHote('eve', 'idle');
  if (e.phase === 'accueil') { plateau.couronner(null); scenes.oublier(); repondusA.clear(); } else if (!avant && e.manche && e.manche.type !== 'battle' && !['intro', 'aide', 'scores', 'final'].includes(e.phase)) plateau.couronner(scenes.couronne(e));      // page rechargée en pleine partie : la couronne est déjà à sa place
  if (e.phase === 'intro') entreesPretes.clear();                                // l'intro rend la mémoire de ses décors : on les rechargera pour la partie d'après
  if (TELE && ['accueil', 'intro', 'aide'].includes(e.phase)) setTimeout(() => plateau.preparerVues(), 2500);
  if (e.phase === 'accueil') for (const x of e.joueurs) if (!entreesPretes.has(x.id + x.perso)) { entreesPretes.add(x.id + x.perso); setTimeout(() => plateau.preparerEntree(x.id), 2500 * entreesPretes.size % 9000); }
  const m = e.manche, q = e.question, V_ = e.vitesse || 1; if (e.phase !== 'intro') intro.arreter(); if (e.phase === 'accueil' && e.joueurs.length) intro.preparer();
  switch (e.phase) {
    case 'accueil':
      plateau.eclairage('accueil'); plateau.plan('accueil'); plateau.confettis(false); plateau.podium(null); plateau.nettoyer(); plateau.roquetteSur(null); plateau.public('calme', 0, 0); plateau.photos(0.15);
      son.arreterExtrait(); son.ambiance(true); plateau.ambiance = 0.3;
      { const d = new Date(maintenant()), voeux = d.getMonth() === 0 && d.getDate() <= 6 && !voeuxDits && REPLIQUES.janvier; if (voeux) voeuxDits = true; dire(tirer(voeux || REPLIQUES.accueil), 0); }
      break;
    case 'intro': arreterMinuit(); plateau.ambiance = 0.95; intro.jouer(e); break;                                                  // le survol, Guz, les candidats (intro.js)
    case 'aide': {
      plateau.sequence([]); const a = e.aide; if (a.n === 1) { son.ambiance(true, 'salon-bossa', 0.5); son.public('applaudir', 0.6); plateau.ambiance = 0.25; plateau.photos(0.1); plateau.plan('aide', { direct: true }); plateau.eclairage('aide'); plateau.public('applaudit', 0.7, 2.2); }
      if (a.page === 'danse') { const L = e.joueurs.filter((j) => j.connecte).slice(0, 4); plateau.sequence([[1400 / V_, () => plateau.plan('mur', { direct: true })], ...L.map((j, i) => [(1500 + 260 * i) / V_, () => plateau.danser(j.id, D.danses[(i * 3 + 1) % D.danses.length].id, D.couleurs[j.couleur])])]); }
      else if (a.n > 1) { plateau.plan('aide', { direct: true }); plateau.reflet(); } if (a.n > 1) son.fx.page();
      plateau.reposHote('eve', a.page === 'bonjour' || a.page === 'fin' ? 'idle' : 'montre'); if (a.page === 'bonjour') plateau.geste('eve', 'salut') || 0; presenterPage(e);
      break;
    }
    case 'choixTheme':
      plateau.sequence([]); son.arreterExtrait(); son.ambiance(true, 'choix', 0.7); plateau.plan('mur', { direct: true }); plateau.eclairage('theme'); plateau.ambiance = 0.35; plateau.roquetteSur(null); plateau.public('calme', 0, 0); plateau.photos(0.2); dire(null);
      break;
    case 'annonceManche':
      if (m.type === 'battle') plateau.prevoirJoueurs();
      son.ambiance(false); son.arreterExtrait(); son.fx.annonce(); son.preparerFond(fondDe(e)); setTimeout(() => { if (etat.phase === 'annonceManche' && etat.mancheIndex === e.mancheIndex) son.fond(fondDe(e), 0.4, 1.8); }, 2300 / V_); son.public('applaudir', 0.7); plateau.nettoyer(); plateau.ambiance = 0.7; plateau.eclairage('annonce', 5); plateau.public('applaudit', 0.9, 2.6 / V_); plateau.photos(0.8);
      { const d = volet(MANCHES[m.type], V_); const [S, duree] = m.type === 'battle' ? [[], 0] : scenes.ouverture(e, d, V_); finOuverture = performance.now() + d + duree;
        plateau.sequence(S.length ? [...S, [d + duree, () => { plateau.ambiancer(etat.ambiance); plateau.eclairage('annonce', 4); plateau.plan('annonce', { direct: true }); }]] : [[d, () => plateau.plan('large', { direct: true, raideur: 2 })], [d + 1500 / V_, () => plateau.plan('annonce', { direct: true })]]); } if (m.type === 'battle') plateau.couronner(null);
      presenterManche(e);
      break;
    case 'atouts':
      plateau.sequence([[0, () => plateau.plan('mur', { direct: true })], [5200 / V_, () => plateau.coupeGroupe(null)], [8600 / V_, () => plateau.plan('mur', { direct: true })]]); plateau.eclairage('viser', 4); plateau.public('suspense', 1, 0); plateau.ambiance = 0.5; plateau.eteindreDomes(); plateau.photos(0.2); son.ambiance(false); son.fond('q-mise', 0.5); son.fx.atout();
      dire(tirer((e.instant.rendus.length && REPLIQUES.eveRecharge) || REPLIQUES.eveInstant), 6400 / V_, 'Ève Idemment'); plateau.reposHote('eve', 'montre');
      break;
    case 'mise': {
      const i = (m.n || 0);
      plateau.sequence([[0, () => plateau.plan(plateau.general(), { direct: true })], [3200 / V_, () => plateau.coupeGroupe(null)]]); plateau.eclairage('mise'); plateau.public('suspense', 1, 0); plateau.ambiance = 0.42; plateau.eteindreDomes(); son.arreterExtrait(); son.fond(fondDe(e), 0.58); if (i) son.fx.carte(); dire(null); direct.mise(e);
      break;
    }
    case 'question': {
      if (e.mancheIndex >= e.manches.length - 1) plateau.prevoir('cadeau');
      const ep = q.epreuve; plateau.sequence([]); echos.forEach(clearTimeout); echos = []; if (estSix(q)) six.programmer(q, e.vitesse); else six.arreter(); direct.programmer(e); plateau.ambiance = q.type === 'audio' ? 0.4 : 0.16; dire(null); plateau.public('calme', 0, 0); plateau.photos(0.1); plateau.eclairage(m.type === 'battle' ? 'battle' : q.type === 'audio' ? 'ecoute' : 'jeu', 3);
      { const rate = !nouvelleQ && avant && avant.phase === 'reponseBuzz' && avant.buzzeurId, plans = { v: e.vitesse, vise: m.type === 'roquette' ? e.porteurId : null, genre: estSix(q) ? (ep.type === 'soucoupe' ? 'soucoupe' : 'image') : ep ? ep.type : m.type === 'image' || q.nombre || q.visuel ? 'image' : q.type === 'audio' ? 'ecoute' : null, artiste: ep && ep.artiste, mur: m.type === 'image' || q.visuel ? Math.max(1, (q.finA - maintenant()) / 1000) + 3 : !nouvelleQ || !ep ? 0 : estSix(q) ? six.mur(q) : ep.type === 'echo' ? (q.ouvreA - maintenant()) / 1000 : ep.type === 'quidenous' ? 4.4 / e.vitesse : 0, hote: nouvelleQ && !ep && !q.visuel && q.type !== 'audio' && m.type !== 'image' && (m.type !== 'roquette' || m.n <= 1) && !(m.type === 'battle' && Math.random() < 0.6) ? 2.7 / e.vitesse : 0 };
        if (rate) plateau.sequence([[3500 / V_, () => plateau.realiser(plans)]]); else plateau.realiser(plans); }      // il s'est trompé : on reste sur lui et sa tomate
      if (nouvelleQ) {
        document.querySelectorAll('.pop').forEach((x) => x.remove()); plateau.eteindreDomes(); son.arreterExtrait(); son.fx.carte();
        if (ep && ep.type === 'dessin' && plateau.feuille) plateau.feuille.effacer();
        if (ep && ep.type === 'echo') jouerEcho(q);
        if (q.type !== 'audio') {
          const t = q.dite || q.texte, eve = Math.random() < 0.22, mot = voix.connait('guz', t) ? t : REPLIQUES.lecture && tirer(eve ? REPLIQUES.eveLecture : REPLIQUES.lecture, (x) => voix.connait(eve ? 'eve' : 'guz', x)), qui = eve && mot !== t ? 'eve' : 'guz';
          if (mot) Promise.resolve(voix.dire(qui, mot, { delai: 0.25 })).then((s) => plateau.parler(qui, s || 2));
        }
        else if (q.ouvreA - maintenant() > 1800) voix.dire('guz', tirer(REPLIQUES.titre), { delai: 0.1 });
        if (q.type === 'audio') programmerExtrait(q);
      } else son.reprendreExtrait();
      if (q.type === 'audio' || (ep && (ep.type === 'pile' || (ep.type === 'echo' && maintenant() < q.ouvreA)))) son.fond(null); else { son.fond(fondDe(e), m.type === 'battle' ? 0.55 : 0.6); if (ep && ep.type === 'ballon' && nouvelleQ) son.presser(1.22, Math.max(1, (q.finA - maintenant()) / 1000)); }
      if (m.type === 'roquette') plateau.roquetteSur(e.porteurId);
      break;
    }
    case 'reponseBuzz':                                                         // tout s'éteint, un seul projecteur sur celui qui a buzzé
      plateau.sequence([]); son.pauseExtrait(); son.niveau(0.3, 0.2); plateau.eclairage('buzz', 9); plateau.poursuivre(e.buzzeurId); plateau.public('suspense', 1, 0); plateau.planJoueur(e.buzzeurId, { bas: true }); plateau.regarder(e.buzzeurId, 6);
      break;
    case 'cible':
      son.niveau(0.24); plateau.eclairage('viser', 4); if (e.cible) { plateau.poursuivre(e.cible.id, 0.7); plateau.planJoueur(e.cible.id, { distance: 8, bas: true }); plateau.regarder(e.cible.id, 5); plateau.sequence([[2600 / V_, () => plateau.plan(plateau.general(), { direct: true })]]); }
      break;
    case 'transfert':
      if (e.transfert) { plateau.sequence([]); plateau.poursuivre(e.transfert.a, 0.6); plateau.coupeGroupe(e.transfert.a); plateau.regarder(e.transfert.a, 4); }
      break;
    case 'resultat': {
      echos.forEach(clearTimeout); echos = []; six.arreter(); direct.arreter(); if (e.resultat.epreuve) { resultatEpreuve(e, V_); break; }
      plateau.sequence([]); const r = e.resultat, rate = m.type === 'tomates' && avant && avant.phase === 'reponseBuzz' && avant.buzzeurId, victime = m.type === 'tomates' ? r.cibleId || rate : null, monter = (L) => { if (!victime) plateau.sequence(L); };
      if (m.type === 'image' && e.joueurs.length > 4) plateau.plan('mur', { direct: true }); else if (!victime) plateau.coupeGroupe(m.type === 'roquette' ? e.porteurId : null); son.reprendreExtrait(); son.niveau(0.2);
      // les tomates font leurs plans elles-mêmes (plateau.tomate) : le tireur, la victime, puis tout le monde
      for (const x of e.joueurs) if (x.etoiles < 3) seriesDites.delete(x.id);
      let unBon = false, delai = 0;
      const vifs = new Set(Object.entries(r.resultats).filter(([id, x]) => x.ok && repondusA.get(id) && q && repondusA.get(id) - q.ouvreA < 1100 / V_).map(([id]) => id));
      for (const [id, x] of Object.entries(r.resultats)) {
        if (x.ok) unBon = true;
        if (m.type === 'tomates' && (x.rate || x.tomate)) continue;                  // sa perte s'affiche au moment du choc
        setTimeout(() => {
          if (r.battle) {
            if (x.gain) pop(id, (x.gain > 0 ? '+' : '') + x.gain + ' ⚡', x.gain > 0 ? 'bon' : 'moins');
            else if (x.ok) pop(id, '✓', 'bon');
          } else if (x.gain > 0) pop(id, '+' + x.gain, 'bon');
          else if (x.gain < 0) pop(id, (x.tomate ? '🍅 ' : '') + x.gain, 'moins');
          else if (!x.ok && x.choix >= 0 && !r.nombre) pop(id, '✗', 'moins');
          if (x.ok) { if (!r.cibleId) plateau.sauter(id); plateau.allumer(id, '#2EE6C5'); }
          else if (x.choix >= 0 && COLLECTIF.has(m.type)) plateau.secouer(id);
          else if (x.choix < 0 && COLLECTIF.has(m.type)) plateau.geste(id, 'doute');
        }, delai);
        delai += 90;
      }
      if (victime) break;                                                          // lumière, public et commentaires suivent la tomate, pas l'horloge
      if (r.battle && scenes.bataille(e)) { if (unBon) son.fx.bon(); else son.fx.faux(); break; }
      const collectif = COLLECTIF.has(m.type), pile = Object.entries(r.resultats).find(([, x]) => x.pile), bons = Object.entries(r.resultats).filter(([, x]) => x.ok), presents = e.joueurs.filter((x) => x.connecte && !x.elimine).length, essais = Object.values(r.resultats).filter((x) => x.choix >= 0).length;
      plateau.eclairage(unBon ? 'bon' : 'faux', 6); setTimeout(() => { if (etat.phase === 'resultat') plateau.eclairage('jeu', 1.6); }, 2100 / V_); plateau.public(unBon ? (pile || bons.length === 1 ? 'debout' : 'joie') : 'decu', 1, (unBon ? 3.2 : 2.4) / V_); plateau.photos(unBon ? 1.2 : 0.1);
      if (bons.length === 1 && e.joueurs.length > 1) plateau.applaudir(bons[0][0], 2.6 / V_);
      if (collectif) setTimeout(() => { if (etat.phase !== 'resultat') return; (unBon ? son.fx.bon : son.fx.faux)(); son.public(unBon ? 'bravo' : 'deception', 0.7); }, apresAppui());
      // une seule voix à la fois : Guz, ou un joueur puis Ève
      const attente = m.type === 'tomates' ? { delai: 1750 / V_, limite: 3000 / V_ } : { delai: 250 / V_, limite: 1500 / V_ }, personne = !Object.values(r.resultats).some((x) => x.ok || x.choix >= 0), enFeu = e.joueurs.find((x) => [3, 5].includes(x.etoiles) && r.resultats[x.id] && r.resultats[x.id].ok && seriesDites.get(x.id) !== x.etoiles), des = Math.random(), foule_ = [900 / V_, () => plateau.plan(Math.random() < 0.5 ? 'public1' : 'public2', { direct: true })];
      if (personne && !r.battle) { if (m.type !== 'roquette') commenter(REPLIQUES.temps, { duree: r.duree, delai: 200 / V_, limite: 1500 / V_, ms: 3000 / V_ }); }      // à la roquette, c'est le joueur qui râle
      else if (pile) { setTimeout(() => { if (etat.phase === 'resultat') dire(tirer(REPLIQUES.pile), 3600 / V_); }, 300); monter([foule_, [2500 / V_, () => plateau.planJoueur(pile[0], { bas: true })]]); }
      else if (enFeu && des < 0.8) { seriesDites.set(enFeu.id, enFeu.etoiles); commenter(REPLIQUES.serie, { duree: r.duree, ...attente, ms: 3200 / V_ }); monter([[1500 / V_, () => plateau.planJoueur(enFeu.id, { bas: true })]]); }
      else if (collectif && !r.court && presents > 1 && bons.length === presents && des < 0.5) { commenter(REPLIQUES.tousBons, { duree: r.duree, ...attente, ms: 3000 / V_ }); monter([[1500 / V_, foule_[1]], [3300 / V_, () => plateau.plan(plateau.general(), { direct: true })]]); }
      else if (collectif && !r.court && essais > 1 && !bons.length && des < 0.5) { commenter(REPLIQUES.tousFaux, { duree: r.duree, ...attente, ms: 3200 / V_ }); monter([[1500 / V_, () => plateau.coupeGroupe(null)]]); }
      else if (collectif && !r.court && essais > 2 && bons.length === 1 && des < 0.6) { commenter(REPLIQUES.unSeul, { duree: r.duree, ...attente, ms: 3200 / V_ }); plateau.regarder(bons[0][0], 4); monter([[1300 / V_, () => plateau.planJoueur(bons[0][0], { bas: true })]]); }
      else if (collectif && !r.court && bons.length && vifs.has(bons[0][0]) && des < 0.7) { commenter(REPLIQUES.rapide, { duree: r.duree, ...attente, ms: 2600 / V_ }); const id = [...vifs][0]; monter([[1300 / V_, () => plateau.planJoueur(id, { bas: true })]]); }
      else if (!r.court && des < 0.38) { commenter(unBon ? REPLIQUES.bon : REPLIQUES.faux, { duree: r.duree, ...attente, ms: 3000 / V_ }); if (unBon) monter([[1500 / V_, foule_[1]], [3300 / V_, () => plateau.plan(plateau.general(), { direct: true })]]); }
      else if (collectif) {
        const bavards = Object.entries(r.resultats).filter(([, x]) => x.ok || x.choix >= 0);        // un seul perso commente, sinon c'est la cohue
        if (bavards.length) { const [id, x] = choisir(bavards); plateau.regarder(id, 4); replique(id, x.ok ? 'bon' : 'faux', delai + 450); monter([[1300 / V_, () => plateau.planJoueur(id, { bas: true })]]); }
        if (!r.court && Math.random() < 0.5) commenter(unBon ? REPLIQUES.eve : REPLIQUES.eveFaux, { duree: r.duree, delai: 2700 / V_, limite: (m.type === 'vraifaux' ? 2900 : 3500) / V_, ms: 2600 / V_, qui: 'Ève Idemment' });
      }
      break;
    }
    case 'boom': {
      const v = e.boom && e.boom.victimeId; son.arreterExtrait(); son.fond(null, 0, 0.3); son.public('deception', 1); plateau.eclairage('boum', 14); plateau.public('decu', 1, 3 / V_); plateau.photos(1.5); if (v) plateau.coupeGroupe(v); else plateau.plan('large', { direct: true, raideur: 3 }); dire(tirer(REPLIQUES.boom), 4500 / e.vitesse);
      plateau.sequence([[1500 / V_, () => plateau.plan('large', { direct: true, raideur: 3 })], [2600 / V_, () => { plateau.eclairage('jeu', 1.4); if (v) plateau.planJoueur(v, { bas: true }); }], [4800 / V_, () => { for (const j of e.joueurs) if (j.id !== v && Math.random() < 0.6) plateau.geste(j.id, 'rit'); plateau.coupeGroupe(null); }]]);
      break;
    }
    case 'cadeau':
      plateau.sequence([]); son.arreterExtrait(); plateau.roquetteSur(null); son.ambiance(true, 'coffre', 0.75); plateau.ambiance = 0.6; plateau.confettis(false); plateau.eteindreDomes(); plateau.preparerCadeau(e.cadeau.id); son.fx.preparerLot(); plateau.eclairage('cadeau', 3); plateau.poursuivre(e.cadeau.id, 0.55); plateau.public('suspense', 1, 0);
      if (!e.cadeau.ouvert) dire(tirer(REPLIQUES.boites || REPLIQUES.cadeau), 7000 / e.vitesse);
      break;
    case 'scores':
      if (e.mancheIndex >= e.manches.length - 1) plateau.prevoir('cadeau', 'gros'); else if (e.manches[e.mancheIndex + 1].type === 'battle') plateau.prevoirJoueurs();      // les plans d'après sont prêts quand on y arrive
      const nouv = scenes.nouvelles(e), premier = scenes.couronne(e), avantFin = e.manches.length > 2 && e.mancheIndex === e.manches.length - 3 && e.manches[e.manches.length - 1].type === 'battle' && Math.random() < 0.7;
      { const d = volet(null, V_), poser = () => { if (premier !== undefined && plateau.couronner(premier)) son.fx.couronne(); }, mur = () => { plateau.poursuivre(null); plateau.eclairage('theme', 3); plateau.plan('mur', { direct: true }); };
        if (nouv && nouv.quoi === 'tete') plateau.sequence([[d, () => plateau.plan(plateau.general(), { direct: true })], [d + 900 / V_, poser], [d + 2050 / V_, () => { plateau.eclairage('buzz', 7); plateau.poursuivre(nouv.id, 0.9); plateau.planJoueur(nouv.id, { distance: 8 }); plateau.geste(nouv.id, 'victoire'); plateau.photos(3); son.public('bravo', 0.8); }], [d + 4300 / V_, mur]]);
        else if (nouv && nouv.quoi === 'remontee') plateau.sequence([[d, () => plateau.plan('large', { direct: true })], [d + 700 / V_, poser], [d + 1500 / V_, () => { plateau.poursuivre(nouv.id, 0.5); plateau.planJoueur(nouv.id, { distance: 8 }); plateau.geste(nouv.id, 'bon'); }], [d + 3600 / V_, mur]]);
        else plateau.sequence([[d, () => plateau.plan('large', { direct: true })], [d + 700 / V_, poser], [d + 2500 / V_, mur]]); } son.arreterExtrait(); plateau.roquetteSur(null); son.ambiance(true, 'classement', 0.66); son.public('applaudir', 0.85); plateau.eclairage('theme', 3); plateau.public('applaudit', 0.9, 4 / V_); plateau.ola(); plateau.ambiance = 0.45;
      { const t = e.joueurs.slice().sort((a, b) => b.score - a.score); if (t[0]) plateau.geste(t[0].id, 'bon'); if (t.length > 1) plateau.geste(t[t.length - 1].id, 'doute'); }
      dire(null); setTimeout(() => { if (etat.phase !== 'scores') return; const L = (nouv && nouv.quoi !== 'serre' && REPLIQUES[nouv.quoi]) || (avantFin && REPLIQUES.avantBataille) || (nouv && REPLIQUES[nouv.quoi]) || REPLIQUES.scores, t = tirer(L, (x) => voix.connait('guz', x)) || tirer(REPLIQUES.scores); Promise.resolve(voix.dire('guz', t)).then((s) => plateau.parler('guz', s || 3)); }, (nouv && nouv.quoi === 'tete' ? 1900 : 700) / V_);
      break;
    case 'final':
      plateau.sequence([]); plateau.deterrer(); son.arreterExtrait(); plateau.roquetteSur(null); son.ambiance(false); son.preparerFond('podium'); son.fx.victoire(); { const g = e.final.classement[0]; plateau.couronner(null); if (g && e.joueurs.length > 1) setTimeout(() => { if (etat.phase === 'final') { plateau.couronner(g.id); son.fx.couronne(); } }, 1500 / V_); } setTimeout(() => { if (etat.phase === 'final') son.ambiance(true, 'podium', 0.7); }, 5200); plateau.ambiance = 0.95; plateau.eclairage('fete', 3); plateau.public('delire', 1, 9 / V_); plateau.ola(); plateau.photos(3);
      { const r = e.cadeau && e.cadeau.objet && D.recompenses.find((x) => x.id === e.cadeau.objet); if (r && r.gros && !plateau.gros) lancerGros(e.cadeau.id, r, heureCadeau, e.vitesse, { direct: true }); }
      plateau.confettis(true); plateau.podium(e.final.classement); if (e.final.classement[0]) plateau.poursuivre(e.final.classement[0].id, 0.5); dire(null); setTimeout(() => { if (etat.phase === 'final') Promise.resolve(voix.dire('guz', tirer(REPLIQUES.final))).then((s) => plateau.parler('guz', s || 4)); }, 2300);
      scenes.prix(e);
      break;
    default: break;
  }
}

function surEtat(p, e) {
  if (lot && !demo && !['cadeau', 'final'].includes(e.phase)) lot = null; if (demo && e.phase !== 'accueil') { demo = lot = null; plateau.rangerCadeau(); }
  plateau.majJoueurs(e.joueurs); plateau.ambiancer(lot && e.phase !== 'final' ? AMB_GROS[lot.scene] : e.ambiance);      // lumières et grand mur : ceux du thème de la manche
  if (!ouvert) return; surOptions(p, e);
  const q = e.question, qp = p && p.question;
  const nouvelleQ = !!q && (!qp || qp.uid !== q.uid);
  if (p && q && qp && qp.uid === q.uid && p.phase === 'question' && (e.phase === 'question' || e.phase === 'resultat') && e.manche.type !== 'ballon') { const N = Object.keys(e.repondu).filter((id) => !p.repondu[id] && !(q.epreuve && q.epreuve.type === 'feu' && (q.epreuve.coups[id] || {}).cale)); N.forEach((id, i) => (i ? setTimeout(() => appui(id, q.type === 'audio'), i * 110) : appui(id, q.type === 'audio'))); }
  if (p && qp && p.phase === 'question' && p.porteurId && e.manche && e.manche.type === 'roquette' && (e.phase === 'transfert' || (e.phase === 'resultat' && ((e.resultat.resultats || {})[p.porteurId] || {}).choix >= 0))) appui(p.porteurId);
  if (!p || p.phase !== e.phase || nouvelleQ || (e.aide && (!p.aide || p.aide.n !== e.aide.n))) entrerPhase(e, nouvelleQ, p); else if (TELE && p.joueurs.length !== e.joueurs.length) setTimeout(() => plateau.preparerVues(), 1500);
  if (nouvelleQ) repondusA.clear(); if (e.phase === 'question' || e.phase === 'resultat') for (const id of Object.keys(e.repondu)) if (!repondusA.has(id)) repondusA.set(id, maintenant());
  if (e.phase === 'question') for (const id of Object.keys(e.repondu)) { plateau.allumer(id, '#ffffff'); if (!(p && p.phase === 'question' && p.repondu[id])) plateau.geste(id, 'tape'); }
}

const repondusA = new Map();                                                   // à quelle heure chacun a répondu, vu d'ici
let lanceForce = 0;
function surFx(f) {
  if (!ouvert || !etat || f.type === 'tele') return;
  const a = f.atout && D.atouts[f.atout]; cartes.fx(f); if (six.fx(f)) return;
  switch (f.type) {
    case 'rejoint': intro.preparer(); son.fx.pop(); if (etat.phase === 'accueil' && !demo) { plateau.plan('accueil', { raideur: 2 }); plateau.public('applaudit', 0.8, 2.5); son.public('applaudir', 0.5); } setTimeout(() => plateau.geste(f.id, 'salut'), 900); replique(f.id, 'entre', 1500); break;
    case 'buzzer': if (etat.phase === 'accueil') son.fx.buzzer(f.buzzer); break;
    case 'danse': { const c = D.couleurs[(etat.joueurs.find((j) => j.id === f.id) || {}).couleur || 0]; plateau.danser(f.id, f.danse, c); if (etat.phase !== 'question') son.fx.danse(); if (etat.phase === 'accueil' && Math.random() < 0.3) dire(tirer(REPLIQUES.danse), 3200); break; }
    case 'pret': if (etat.phase !== 'accueil') break; if (f.oui) { son.fx.pop(); pop(f.id, 'Prêt !', 'bon'); plateau.geste(f.id, 'bon'); if (f.tous && etat.joueurs.length > 1) { son.public('applaudir', 0.8); plateau.public('joie', 0.8, 2.4); if (REPLIQUES.tousPrets) setTimeout(() => { if (etat.phase === 'accueil' && !etat.depart) dire(tirer(REPLIQUES.tousPrets), 4200); }, 500); } } break;
    case 'depart3': { dire(null); son.fx.roulement && son.fx.roulement(); plateau.plan('large', { direct: true, raideur: 1.2 }); plateau.eclairage('suspense', 5); plateau.public('suspense', 1, 0); let k0 = 0; const V_ = etat.vitesse || 1, f3 = setInterval(() => { const e = etat; if (!e.depart) { clearInterval(f3); return; } const k = Math.ceil((e.depart.finA - maintenant()) / 1000 * V_); if (k !== k0 && k > 0 && k < 4) { k0 = k; son.fx.tic(); rendre(); } }, 60); break; }
    case 'refus': if (f.e) annoncer(f.e); break;
    case 'recharge': f.ids.forEach((id, i) => setTimeout(() => pop(id, D.atouts[(etat.joueurs.find((j) => j.id === id) || {}).atoutId] ? D.atouts[etat.joueurs.find((j) => j.id === id).atoutId].emoji : '✓', 'emoji'), 500 + 160 * i)); break;
    case 'mise': son.fx.pop(); pop(f.id, f.tapis ? 'Tapis !' : 'Misé', f.tapis ? 'buzz' : 'bon'); plateau.sauter(f.id); if (f.tapis) { plateau.public('joie', 0.7, 2); if (Math.random() < 0.7) setTimeout(() => { if (etat.phase === 'mise') dire(tirer(REPLIQUES.tapis), 3400); }, 200); } break;
    case 'cadeau': lancerRemise(f); break;
    case 'buzz': voix.taire('plateau'); son.fx.buzzer(f.buzzer); popBuzzer(f.id, f.buzzer); if (plateau.hote) plateau.hote('guz', 'buzz'); plateau.onde(); plateau.allumer(f.id, '#FFD23F'); plateau.jouer(f.id, 'buzz'); replique(f.id, 'buzz', 450); break;
    case 'bon': son.fx.bon(); plateau.sauter(f.id); plateau.eclairage('bon', 6); plateau.public('debout', 1, 2.6); plateau.applaudir(f.id, 2.2); replique(f.id, 'bon', 200); break;
    case 'faux': son.fx.faux(); plateau.secouer(f.id); plateau.public('decu', 1, 2); replique(f.id, 'faux', 250, etat.manche && etat.manche.type === 'roquette' ? 2.9 : 0); break;
    case 'autoTomate': son.fx.faux(); plateau.tomate(f.id, f.id, false, { arrive() { signaler('splash', f.id); son.fx.splash(); if (f.perte) pop(f.id, '🍅 -' + f.perte, 'moins'); replique(f.id, 'tomate', 1500 / (etat.vitesse || 1)); }, fin() { if (etat.phase === 'resultat') plateau.plan(plateau.general(), { direct: true }); } }); break;
    case 'tomate': {
      const v = etat.vitesse || 1; plateau.sequence([]); plateau.eclairage('viser', 9); plateau.poursuivre(f.de, 0.7); plateau.public('suspense', 1, 1.2 / v);
      const V = f.miroir ? f.de : f.a;                                            // avec un miroir, c'est le lanceur qui la prend
      plateau.tomate(f.de, f.a, f.protege, {
        miroir: f.miroir, rebond() { signaler('rebond', f.a); son.fx.miroir(); pop(f.a, '🪞', 'emoji'); plateau.poursuivre(f.de, 0.8); setTimeout(() => son.fx.sifflement(), 120 / v); },
        part() { son.fx.sifflement(); plateau.poursuivre(f.a, 0.8); },
        arrive() { signaler('splash', V); son.fx.splash(); plateau.public('joie', 1, 3 / v); plateau.regarder(V, 3); if (f.protege) pop(f.a, '🛡️', 'emoji'); else { if (f.perte) pop(V, '🍅 -' + f.perte, 'moins'); if (Math.random() < 0.45) setTimeout(() => { if (etat.phase === 'resultat') dire(tirer(REPLIQUES.tomate), 3200 / v); }, 700 / v); else replique(V, 'tomate', 2300 / v); } if (!f.miroir) setTimeout(() => plateau.geste(f.de, 'rit'), 500 / v); },
        fin() { if (etat.phase !== 'resultat') return; plateau.plan(plateau.general(), { direct: true }); plateau.eclairage('bon', 5); setTimeout(() => { if (etat.phase === 'resultat') plateau.eclairage('jeu', 1.6); }, 1600 / v); plateau.sauter(f.miroir ? f.a : f.de); plateau.applaudir(f.miroir ? f.a : f.de, 2); },
      });
      break;
    }
    case 'roquetteVers': son.fx.sifflement(); plateau.roquetteVers(f.de, f.par || f.a); if (f.par) setTimeout(() => { son.fx.miroir(); plateau.geste(f.par, 'rit'); son.fx.sifflement(); plateau.roquetteVers(f.par, f.a); plateau.coupeGroupe(f.a); }, 1350 / (etat.vitesse || 1)); break;
    case 'boom': son.fx.boum(); plateau.boum(f.id, f.protege); break;
    case 'pompe': { const E = etat.question && etat.question.epreuve; son.fx.pompe(E ? Math.min(1, f.n / E.max) : 0); plateau.pompe(f.id, f.n, maintenant()); break; }
    case 'creve': son.fx.paf(); plateau.creve(f.id); pop(f.id, 'PAF !', 'moins'); plateau.public('joie', 0.8, 1.6); if (Math.random() < 0.5) commenter(REPLIQUES.creve, { delai: 700, limite: 900, ms: 2600 }); else replique(f.id, 'faux', 900); break;
    case 'note': plateau.note(f.id, TOUCHES[f.i][0], f.juste); if (f.juste) son.fx.echo(f.i, 0.16); else son.fx.tac(); if (etat.question && etat.question.epreuve && etat.question.epreuve.faits) { const E = etat.question.epreuve; E.faits[f.id] = f.n; if (!f.juste) E.rates[f.id] = true; } if (f.fini) pop(f.id, f.juste ? '✓' : '✗', f.juste ? 'bon' : 'moins'); break;
    case 'trait': { const F = plateau.feuille; if (!F) break; if (f.efface) F.effacer(); else if (f.refait) fetch('/api/dessin').then((x) => x.json()).then((l) => F.poser(l)).catch(() => {}); else F.ajouter(f); break; }
    case 'miroir': son.fx.miroir(); pop(f.id, '🪞', 'emoji'); annoncer(`${(persoDe(f.id) || {}).atoutNom || 'Le miroir'} : ${nomDe(f.id).replace(/&amp;/g, '&')} renvoie tout à ${nomDe(f.de).replace(/&amp;/g, '&')}`); plateau.geste(f.id, 'rit'); break;
    case 'atout':
      (f.atout === 'gel' ? son.fx.gel : son.fx.atout)();
      pop(f.de, a.emoji, 'emoji');
      if (f.a) setTimeout(() => pop(f.a, a.emoji, 'emoji'), 380);
      if (f.a && Math.random() < 0.55) { if (etat.phase === 'question') direct.glisser('guz', REPLIQUES.atoutJoue, 650 / (etat.vitesse || 1), 1500); else setTimeout(() => { if (['atouts', 'scores', 'choixTheme'].includes(etat.phase)) dire(tirer(REPLIQUES.atoutJoue, (x) => voix.connait('guz', x)), 2600); }, 650); }
      annoncer(`${nomDe(f.de).replace(/&amp;/g, '&')} : ${(persoDe(f.de) || a).atoutNom || a.nom}${f.a ? ' sur ' + nomDe(f.a).replace(/&amp;/g, '&') : ''}`);
      break;
    case 'bouclier': son.fx.bouclier(); pop(f.id, '🛡️', 'emoji'); annoncer(`${(persoDe(f.id) || {}).atoutNom || 'Le bouclier'} : ${nomDe(f.id)} bloque l'attaque`); break;
    case 'chance': son.fx.atout(); pop(f.id, '♻️', 'emoji'); break;
    case 'retour': son.fx.pop(); annoncer(`${(etat.joueurs.find((x) => x.id === f.id) || {}).nom || 'Quelqu\'un'} est de retour !`, 2200); setTimeout(() => plateau.geste(f.id, 'salut'), 500); break;
    case 'cede': annoncer('GUZ redémarre.', 4000); break;
    case 'elimine': case 'sauve': break;                                          // la scène arrive avec le résultat (scenes.js)
    default: break;
  }
}

function ouvrir() {
  if (ouvert) return;
  ouvert = true;
  son.debloquer();
  if (etat) { entrerPhase(etat, !!etat.question); rendre(); }
}

// ---------------------------------------------------------------- boucles légères
function animerBarres() {
  const now = maintenant();
  for (const i of document.querySelectorAll('.barre i')) {
    const f = Math.max(0, Math.min(1, (Number(i.dataset.fin) - now) / Number(i.dataset.duree)));
    i.style.transform = 'scaleX(' + f.toFixed(3) + ')';
    i.style.background = f < 0.25 ? 'var(--klaxon)' : 'var(--citron)';
  }
  if (!superpose) replacer();
  // l'image mystère devient nette pendant le temps de réponse
  for (const i of document.querySelectorAll('[data-net]')) { const f = Math.max(0, Math.min(1, (now - Number(i.dataset.net)) / (Number(i.dataset.duree) * 0.9))); i.style.filter = `blur(${(3 * (1 - f) ** 1.7).toFixed(2)}rem) saturate(${(0.5 + f * 0.5).toFixed(2)})`; i.style.transform = `scale(${(1.22 - f * 0.2).toFixed(3)})`; }
  requestAnimationFrame(animerBarres);
}
setInterval(() => {
  rendre();
  const e = etat;
  if (!ouvert || !e || e.pause || e.phase !== 'question' || !e.question) return;
  const now = maintenant(), q = e.question;
  if (now < q.ouvreA || (q.epreuve && SANS_CHRONO.has(q.epreuve.type))) return;
  const reste = (q.finA - now) * e.vitesse;
  if (reste < 5200 && !tension && e.manche.type !== 'roquette') { tension = true; if (q.type !== 'audio') plateau.eclairage(e.manche.type === 'battle' ? 'battle' : 'suspense', 1.8); plateau.public('suspense', 1, 0); }
  if (q.epreuve && q.epreuve.type === 'ballon' && plateau.tension) for (const j of e.joueurs) if (plateau.tension(j.id) > 0.15 && Math.random() < 0.10 + 0.4 * plateau.tension(j.id)) { son.fx.couine(); break; }
  if (e.manche.type === 'roquette') { if (now - dernierTic > 430) { dernierTic = now; (Math.floor(now / 430) % 2 ? son.fx.tic : son.fx.tac)(); } }
  else if (reste < 5200 && now - dernierTic > 950) { dernierTic = now; son.fx.tic(); }
}, 150);
requestAnimationFrame(animerBarres);

// ---------------------------------------------------------------- liaison et commandes
liaison.brancher();
if (!superpose) creerMinuit({
  heure: liaison.heure, essai: Number(prm.get('minuit')) || 0, phrases: REPLIQUES, dire: (qui, t) => dire(t, 0, qui === 'eve' ? 'Ève' : 'Guz'), tic: () => son.fx.tic(), petard: (x) => son.fx.petard(x),
  libre: () => !!etat && !etat.pause && ['accueil', 'choixTheme', 'scores', 'final'].includes(etat.phase) && !voix.occupe('plateau'),
  fete() { plateau.confettis(true); plateau.public('delire', 1, 13); plateau.ola(); plateau.photos(3); finMinuit = son.minuit(); son.public('bravo', 1); if (['accueil', 'scores', 'final', 'choixTheme'].includes(etat.phase)) { plateau.eclairage('fete', 3); for (const j of etat.joueurs) plateau.geste(j.id, 'gagne'); setTimeout(() => { if (['accueil', 'choixTheme', 'scores'].includes(etat.phase)) plateau.eclairage(etat.phase === 'accueil' ? 'accueil' : 'jeu', 1.2); }, 14000); } },
  // dans la salle d'attente ou au podium, on laisse l'air aller jusqu'au bout ; en pleine partie, il s'efface et la musique du jeu revient
  finFete() { if (etat.phase !== 'final') plateau.confettis(false); const libre = ['accueil', 'final'].includes(etat.phase); setTimeout(arreterMinuit, libre ? 57000 : 0); },
});
// une télé rechargée en plein gribouillage retrouve le dessin
if (plateau.feuille) fetch('/api/dessin').then((r) => r.json()).then((l) => { if (l.length && plateau.feuille.vide) plateau.feuille.poser(l); }).catch(() => {});

document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-a]');
  if (!el) return;
  if (el.dataset.a === 'theme') act('theme', { themeId: el.dataset.id });
});
document.addEventListener('keydown', (ev) => {
  if (ev.repeat) return;
  const k = ev.key.toLowerCase(); if (k === 'c' && diffusion && !ev.ctrlKey && !ev.metaKey) { diffusion.basculer(); return; }
  if (k === 'f') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); return; }
  if (!superpose && !ouverture.enPlace()) { if (!['shift', 'control', 'alt', 'meta', 'tab', 'f5', 'f11', 'f12'].includes(k)) { ev.preventDefault(); ouverture.appuyer(); } return; }
  if (!ouvert) { if (k === 'enter' || k === ' ') { ev.preventDefault(); ouvrir(); } return; }
  if (!etat) return;
  if (k === 'p') { antenne.pause(); return; } if (k === 'q') { antenne.code(); return; } if (k === 'l') { antenne.lien(); return; }
  if (etat.phase === 'accueil' && ['+', '=', '-', '_'].includes(k)) { const nb = Math.max(1, Math.min(15, (etat.reglages.nb || 5) + ('+='.includes(k) ? 1 : -1))); act('reglage', { nb }); annoncer(nb > 1 ? `${nb} manches` : '1 manche', 1200); return; }
  if (etat.pause) { if (k === 'enter' || k === ' ') { ev.preventDefault(); antenne.pause(); return; } if (k !== 'escape') return; }
  if (k === 'v') { voix.couper(!voix.estCoupee()); annoncer(voix.estCoupee() ? 'Voix coupées' : 'Voix rétablies'); }
  if (k === 'n' && etat.phase === 'accueil') { const t = son.suivante(); if (t) annoncer(`♪ ${t}`, 2200); return; }
  if (k === 'm') { son.couper(!son.estMuet()); annoncer(son.estMuet() ? 'Son coupé' : 'Son rétabli'); }
  if (k === 'g') {
    const suivante = { haute: 'moyenne', moyenne: 'basse', basse: 'haute' }[qualite];
    try { localStorage.setItem('guz-image', suivante); } catch { /* stockage indisponible */ }
    location.reload();
  }
  if (k === 't') { const L = Object.keys(TAILLES); taille = L[(L.indexOf(taille) + 1) % L.length]; try { localStorage.setItem('guz-taille', taille); } catch { /* stockage indisponible */ } reglerTaille(); annoncer({ petite: 'Petits textes', normale: 'Textes normaux', grande: 'Grands textes' }[taille], 1500); }
  if (k === 'd' && etat.phase === 'accueil') { demoLot(); return; }
  if (k === 'u' && etat.phase === 'accueil' && etat.maj && ['dispo', 'rate'].includes(etat.maj.etape)) act('maj');
  if (k === 'a' && etat.phase === 'accueil') { if (adresseVue) iAdresse++; adresseVue = true; clearTimeout(minuterieAdresse); minuterieAdresse = setTimeout(() => { adresseVue = false; rendre(); }, 15000); rendre(); }
  if (k === 'enter' || k === ' ') {
    ev.preventDefault();
    if (etat.phase === 'accueil') { if (etat.depart) return; const force = Date.now() - lanceForce < 6000; lanceForce = 0; liaison.agir('lancer', { force }).then((r) => { if (r.ok) return; if (r.attend) { lanceForce = Date.now(); annoncer(`${r.e} Encore ${TELE ? 'OK' : 'Entrée'} pour lancer quand même.`, 5600); } else if (r.e) annoncer(r.e); }); }
    else if (etat.phase === 'final') act('rejouer');
    else if (['intro', 'aide', 'annonceManche', 'resultat', 'scores', 'boom', 'transfert'].includes(etat.phase)) act('passer');
  }
  if (k === 'escape' && etat.phase !== 'accueil') {
    if (Date.now() - dernierEchap < 1800) act('arreter');
    else { dernierEchap = Date.now(); annoncer('Appuie encore sur Échap pour arrêter la partie'); }
  }
});
// si l'image saccade encore après que le jeu s'est réglé tout seul, on le dit une fois
let mesures = 0, lentes = 0;
const veille = setInterval(() => {
  const ips = plateau.compterImages() / 3;
  if (!ouvert || document.hidden) return;
  mesures++;
  lentes = ips < 24 ? lentes + 1 : 0;
  if (mesures >= 10) {
    clearInterval(veille);
    if (lentes >= 4 && qualite !== 'basse' && !TELE) annoncer('Image saccadée ? Appuie sur G pour alléger les graphismes', 7000);
  }
}, 3000);
const navigateur = ((navigator.userAgentData && navigator.userAgentData.brands) || []).map((b) => b.brand).filter((b) => !/Not|Chromium/.test(b)).join('+').slice(0, 16) || 'autre';
// la fluidité mesurée reste sur ce PC (donnees/image.json) : elle dit si l'image est réglée comme il faut
setInterval(() => { const f = plateau._ && plateau._.finesse, m = f && f.etat; if (ouvert && !document.hidden && m && m.ms) liaison.agir('mesure', { carte: `${plateau._.montre.detail()} voix${voix.elevenlabs}-${voix.perdues} ${navigateur} ${screen.width}x${screen.height} ${plateau._.carte.replace(/^ANGLE \(|\(0x.*$/g, '')}`, qualite, fenetre: innerWidth + 'x' + innerHeight + (devicePixelRatio === 1 ? '' : ' @' + devicePixelRatio), finesse: m.k, ms: m.ms.image, gpu: m.ms.carte }, { patient: false }); }, 20000);
if (prm.get('cadeau')) { const f = setInterval(() => { if (ouvert && etat && etat.phase === 'accueil' && !document.hidden) { clearInterval(f); setTimeout(() => demoLot(prm.get('cadeau')), 1200); } }, 300); }      // ?cadeau=gros_avion dans l’adresse : pour voir arriver un gros lot précis
if (prm.get('auto')) ouvrir();
else if (!superpose) ouverture.surAppui(() => { son.debloquer(); ouverture.jouer({ court: TELE || !etat || etat.phase !== 'accueil', musique: () => son.ouvertureTv(), calmer: (oui) => { plateau.pause = oui; }, ouvrir }); });      // au milieu d'une partie, pas de générique : on revient tout de suite
if (TELE && etat && etat.phase !== 'accueil') ouverture.appuyer();      // l'écran s'est rechargé au milieu d'une partie : on y retourne sans rien demander
const diffusion = superpose || TELE ? null : creerDiffusion({ annoncer, touche: (t) => { const k = { ok: 'Enter', pause: 'p', menu: 'q', haut: '+', bas: '-' }[t]; if (k) document.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })); } });      // l'image du jeu sur une autre télé
const temoin = superpose ? null : creerTemoin({ plateau, heure: liaison.heure });      // les téléphones qui regardent le plateau voient la même chose que la télé
const telecommande = TELE ? creerTelecommande({ etat: () => etat, agir: (a, x) => act(a, x), touche: (k) => document.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })), ouverture, son, voix, antenne, plateau, annoncer: (t, d) => annoncer(t, d), version: info.version,
  taille: { lire: () => taille, poser(t) { taille = t; try { localStorage.setItem('guz-taille', t); } catch { /* stockage indisponible */ } reglerTaille(); } }, mesure: () => plateau.mesure() }) : null;
window.guz = { telecommande, tuto, diffusion, demoLot, finDemo, temoin, plateau, son, voix, ouvrir, etat: () => etat, liaison, antenne, poser: (e) => { const p = etat; liaison.essai(e); etat = e; surEtat(p, e); rendre(); } };
window.guzPret = true;

// ---------------------------------------------------------------- vitres : Unreal floute la 3D sous chaque panneau.
// La page lui donne la place de ses vitres dans son titre : V|gauche,haut,droite,bas,arrondi;…  (en 1/10000 de l'écran)
if (superpose) {
  const VITRES = '.carte-joueur,.pancarte:not(.regle-nb),.replique,#bulle,.carte-theme,.energie > div,.puce,.statut:not(.alerte),.pied-accueil,.suite-final,.boum + p,.rep:not(.bonne),#annonce.vu,.titre';
  setInterval(() => {
    const L = innerWidth, H = innerHeight, r = [];
    for (const v of document.querySelectorAll(VITRES)) {
      if (v.parentElement.closest('.pancarte,.cachees')) continue;
      const b = v.getBoundingClientRect(); if (!b.width) continue;
      r.push([b.left / L, b.top / H, b.right / L, b.bottom / H, Math.min(parseFloat(getComputedStyle(v).borderTopLeftRadius) || 0, b.height / 2) / H].map((x) => Math.round(x * 1e4)).join(','));
    }
    const t = 'V|' + r.join(';');
    if (document.title !== t) document.title = t;
  }, 60);
}
