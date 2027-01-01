// GUZ — manette téléphone : choix du perso, buzzer, réponses, atout.
import { THREE, creerPerso, animerPerso, majTenue, jouer, chargerModele, oublierModeles } from '/commun/persos3d.js';
import { creerAtelier } from '/m/atelier.js';
import { creerCabine } from '/m/cabine.js';
import { ic, nu, picto } from '/commun/icones.js';
import { MANCHES, img, pochette, secourirImages, nombreFr } from '/commun/visuels.js';
secourirImages();
import { dessinBuzzer, unBuzzer } from '/commun/buzzers.js';
import { creerCoffre } from '/m/coffre.js';
import { html, compter, calme } from '/commun/dom.js';
import { creerToucher, onde } from '/m/toucher.js';
import { creerClavier } from '/m/clavier.js';
import { creerFond } from '/m/fond.js';
import { veiller, dormir } from '/m/veille.js';
import { creerEpreuves } from '/m/epreuves.js';
import { creerLiaison } from '/commun/liaison.js';
import { codeDe } from '/commun/code.js';
import { guetterSite, nomDuSite } from '/commun/site.js';
import { creerSons } from '/m/sons.js';
import { aJour } from '/commun/version.js';
import { creerEssai } from '/commun/essai.js';
import { momentAtout } from '/commun/moment.js';
import { creerSalle } from '/m/salle.js';
// « ?demo » : la télé montre ce téléphone pendant les explications. Il ne joue pas, ne parle pas au PC, ne garde rien et reste muet.
const DEMO = new URLSearchParams(location.search).has('demo') && window.parent !== window;
const OEIL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.4 12S6 5.6 12 5.6 21.6 12 21.6 12 18 18.4 12 18.4 2.4 12 2.4 12z"/><circle cx="12" cy="12" r="3.1"/></svg>';
const VISEUR = '<svg class="viseur" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="31"/><path d="M50 4v24M50 72v24M4 50h24M72 50h24"/></svg>';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/ ([?!:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mem = {
  // dans l'appli Android, tout est gardé par l'appli elle-même ; sinon par le navigateur
  lire(k) { if (DEMO) return k === 'guz-sons' ? 'non' : null; try { if (window.GuzAppli) { const v = window.GuzAppli.lire(k); if (v) return v; } return localStorage.getItem(k); } catch { return null; } },
  ecrire(k, v) { if (DEMO) return; try { if (window.GuzAppli) window.GuzAppli.ecrire(k, v == null ? '' : String(v)); } catch { /* ancien téléphone */ } try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* stockage indisponible */ } },
};
const D = await (await fetch('/commun/persos.json')).json();
const info = await fetch('/api/info').then((r) => r.json()).catch(() => ({ saison: 'aucune' })); if (!aJour(info)) await new Promise(() => {});
guetterSite(info.site);
const sons = creerSons({ mem, info });

const LETTRES = 'ABCD';
const NOMS = { chrono: 'Le Chrono', roquette: 'La Roquette', tomates: 'Les Tomates', battle: 'La Battle finale', vraifaux: 'Vrai ou Faux', image: 'L\'Image mystère', nombre: 'Le Juste Nombre', mise: 'Les Enchères', ballon: 'Ça va péter', echo: 'L\'Écho', dessin: 'Le Gribouillage', quidenous: 'Qui de nous ?', feu: 'Feu vert', pile: 'Pile poil', defile: 'Le Défilé', vestiaire: 'Le Vestiaire', derby: 'Le Derby', baratin: 'Le Baratin', soucoupe: 'La Soucoupe' };
const COLLECTIF = new Set(['chrono', 'battle', 'vraifaux', 'image', 'mise', 'dessin', 'quidenous', 'vestiaire', 'baratin']);
const SANS_BARRE = new Set(['feu', 'pile', 'soucoupe']);                                        // la barre de temps y donnerait la réponse
const PHASES_ATOUT = new Set(['choixTheme', 'annonceManche', 'mise', 'question', 'reponseBuzz', 'cible', 'transfert', 'resultat', 'boom', 'scores']);

let pid = mem.lire('guz-pid');
let profil = {};
try { profil = JSON.parse(mem.lire('guz-profil')) || {}; } catch { profil = {}; }
const profil0 = profil;
profil = {
  nom: typeof profil.nom === 'string' ? profil.nom : '',
  perso: D.persos.some((p) => p.id === profil.perso) ? profil.perso : D.persos[Math.floor(Math.random() * D.persos.length)].id,
  couleur: Number.isInteger(profil.couleur) && profil.couleur < D.couleurs.length ? profil.couleur : -1,
  motif: Number.isInteger(profil.motif) && profil.motif < D.motifs.length ? profil.motif : 0,
  buzzer: D.buzzers.some((b) => b.id === profil.buzzer) ? profil.buzzer : 'classique', atoutId: D.atouts[profil.atoutId] ? profil.atoutId : undefined,
};
let couleurChoisie = profil.couleur >= 0 && !!profil.libre;   // true si le joueur a changé la couleur du perso lui-même
if (!couleurChoisie) profil.couleur = D.persos.find((p) => p.id === profil.perso).couleur;
// personnage sur mesure : la création en cours, et la petite collection gardée sur ce téléphone
const lireJSON = (k, d) => { try { return JSON.parse(mem.lire(k)) || d; } catch { return d; } };
let mode = profil0.creation ? 'atelier' : 'casting', collection = lireJSON('guz-mes-persos', []);
if (!Array.isArray(collection)) collection = [];
let etat = null, edition = false, envoi = null, versionVue = null, enVol = null;
const liaison = creerLiaison({
  pid: () => pid, battre: true, surFx: (f) => reagir(f), surCoupure: (oui) => { coupure(oui); if (!oui && regard) regard.reprendre(); }, autres: { scene: (s) => { if (regard) regard.entendre(s); } },
  surEtat(avant, e) {
    if (versionVue && e.version !== versionVue) { location.reload(); return; } versionVue = e.version;                 // le jeu vient d'être mis à jour sur le PC
    if (essai.actif) { vrai = e; if (['accueil', 'annonceManche'].includes(e.phase) && !e.depart && !e.pause && e.joueurs.some((j) => j.id === pid)) return; fermerEssai(); }      // la vraie partie reprend la main
    etat = e;
    if (envoi && (!e.question || e.question.uid !== envoi.uid)) envoi = null; if (enVol && !['resultat', 'question', 'reponseBuzz', 'cible'].includes(e.phase)) enVol = null;
    rendre(); ouvrirAlHeure(); suivreSons(avant, e);
  },
});
const maintenant = DEMO ? () => { const g = window.parent.guz, T = window.parent.guzTuto; if (T && T.maintenant) return T.maintenant(); return g && g.liaison ? g.liaison.maintenant() : Date.now(); } : liaison.maintenant;

// ---------------------------------------------------------------- petits outils
let minuterieToast = null;
function toast(texte) {
  const t = $('#toast');
  t.textContent = texte;
  t.classList.add('vu');
  clearTimeout(minuterieToast);
  minuterieToast = setTimeout(() => t.classList.remove('vu'), 2600);
}
const vibrer = (p) => sons.sentir((Array.isArray(p) ? p : [p]).map((d, i) => [d, i % 2 ? 0 : 1]));
const eclair = Object.assign(document.createElement('div'), { id: 'eclair' }); document.body.appendChild(eclair);
function flash(c) { eclair.className = c; if (eclair.animate) eclair.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 550, easing: 'ease-out' }); }
/** rejoue une petite animation sur un élément */
const rejouer = (el, images, ms, o = {}) => { if (el && el.animate && !calme()) el.animate(images, { duration: ms, easing: 'ease-out', ...o }); };
// une gerbe de confettis quand on a bon
function confettis(n = 24, haut = 40) {
  if (calme()) return; const c = document.createElement('div'); c.className = 'confettis'; c.setAttribute('aria-hidden', 'true'); c.style.setProperty('--h', haut + '%');
  c.innerHTML = Array.from({ length: n }, (_, i) => { const a = Math.random() * Math.PI * 2, d = 70 + Math.random() * 190; return `<i style="--x:${(Math.cos(a) * d).toFixed(0)}px;--y:${(Math.sin(a) * d * 0.8 - 130).toFixed(0)}px;--r:${Math.round(Math.random() * 900 - 450)}deg;--c:${['#FFC93C', '#FF6A5E', '#37E39B', '#7CC7FF', '#C39BFF', '#ffffff'][i % 6]};--t:${(0.95 + Math.random() * 0.75).toFixed(2)}s"></i>`; }).join('');
  document.body.appendChild(c); setTimeout(() => c.remove(), 1900);
}

const monBuzzer = () => { const moi = etat && etat.joueurs.find((j) => j.id === pid); return profil.buzzer || (moi && moi.buzzer) || 'classique'; };
function choisirBuzzer(id, muet) {
  profil.buzzer = id; const p = lireJSON('guz-profil', {}); p.buzzer = id; mem.ecrire('guz-profil', JSON.stringify(p));
  if (!muet) coffre.jouerBuzzer(id); vibrer(25); majBuzzer();
  if (pid && etat) { const moi = etat.joueurs.find((j) => j.id === pid); if (moi) moi.buzzer = id; act('buzzer', { buzzer: id }, true); rendre(); }
}
// ---- les mini-jeux qu'on ne veut pas voir : le meneur les retire avant la partie
const DES = { roquette: 2, tomates: 2, battle: 2, dessin: 2, quidenous: 3, baratin: 2 }, exclusDe = (e) => e.reglages.exclus || [], horsJeu = (e, t) => exclusDe(e).includes(t);
const resumeJeux = (e) => { const L = exclusDe(e); return !L.length ? 'Tous. Touche pour en retirer' : L.length <= 2 ? 'Sans ' + L.map((t) => NOMS[t]).join(' ni ') : `${Object.keys(NOMS).length - L.length} gardés, ${L.length} retirés`; };
function feuilleJeux() {
  const e = etat, n = e.joueurs.filter((j) => j.connecte).length, f = $('#feuille'), L = exclusDe(e), haut = f.querySelector('.carte') ? f.querySelector('.carte').scrollTop : 0;
  f.innerHTML = `<div class="carte grande"><h2>Mini-jeux</h2><p>Touche ceux que tu ne veux pas dans la partie.</p><div class="grille-jeux">${Object.keys(NOMS).map((t) => `<button data-a="jeu" data-t="${t}" role="switch" aria-checked="${!L.includes(t)}"><img src="${MANCHES[t]}" alt=""><b>${NOMS[t]}</b><small>${L.includes(t) ? 'Retiré' : n < (DES[t] || 1) ? `Dès ${DES[t]} joueurs` : 'Dans la partie'}</small><i>${nu('bon')}</i></button>`).join('')}</div><button class="bouton" data-a="fermer">C'est bon</button>${L.length ? '<button class="bouton discret" data-a="jeux-tous">Tout remettre</button>' : ''}</div>`;
  f.hidden = false; f.dataset.jeux = '1'; f.querySelector('.carte').scrollTop = haut;
}
async function reglerJeux(L) { const avant = exclusDe(etat); if (L.length >= Object.keys(NOMS).length) { toast('Garde au moins un mini-jeu.'); vibrer(30); return; } etat.reglages.exclus = L; feuilleJeux(); rendre(); const r = await act('reglage', { exclus: L }); if (!r.ok) { etat.reglages.exclus = avant; feuilleJeux(); rendre(); } }
function majBuzzer() { const z = $('#mon-buzzer'); if (z) html(z, `<button class="apercu-buzzer" data-a="essai-buzzer" aria-label="Écouter">${dessinBuzzer(unBuzzer(D, profil.buzzer))}</button>` + coffre.carrousel(profil.buzzer)); }
const coffre = creerCoffre({ D, info, mem, act: (a, x) => act(a, x), toast: (t) => toast(t), monBuzzer, choisirBuzzer, jouer: (id) => { sons.eveiller(); setTimeout(() => sons.S.buzzer(id), 0); } });

// ---- l'essai : on joue à un mini-jeu pour de faux, sur les vrais écrans. Le vrai état attend dans `vrai`.
const POUR_DE_FAUX = new Set(['atout', 'repondre', 'estimer', 'miser', 'buzz', 'cibler', 'pompe', 'note', 'feu', 'stop', 'pas', 'cacher', 'ecrire', 'mot', 'trait']);
let vrai = null, filEssai = 0;
const essai = creerEssai({ reel: () => vrai || etat, moi: () => pid, maintenant: () => liaison.maintenant() });
function poserEssai() { etat = essai.etat; if (envoi && (!etat.question || etat.question.uid !== envoi.uid)) envoi = null; rendre(); ouvrirAlHeure(); }
function ouvrirEssai(type) { if (!etat || DEMO) return; if (!essai.actif) vrai = etat; if (!essai.demarrer(type)) { vrai = null; return; } fermerFeuille(); envoi = null; clearInterval(filEssai); filEssai = setInterval(() => { if (essai.actif && essai.avancer(false)) poserEssai(); }, 60); poserEssai(); }
function fermerEssai() { if (!essai.actif) return; clearInterval(filEssai); essai.arreter(); etat = vrai; vrai = null; envoi = null; sons.arreterMeche(); }
async function act(a, extra, silencieux, options) {
  if (DEMO) { const T = window.parent.guzTuto; return T ? T.agir(a, extra || {}) : { ok: false }; }
  if (essai.actif && POUR_DE_FAUX.has(a)) { const r = essai.agir(a, extra || {}); poserEssai(); return r; }
  const j = await liaison.agir(a, extra, options);
  if (!j.ok && !silencieux) { if (j.perdu) toast('Le PC du jeu ne répond pas.'); else if (j.e) toast(j.e); }
  return j;
}

// ---------------------------------------------------------------- création du perso
let cabine = null, sans3D = false;
function initCabine() {
  if (cabine || sans3D) return;
  try { cabine = creerCabine($('.scene-perso'), { surBalayage: (sens) => { if (mode !== 'casting') return false; changerPerso(sens); vibrer(12); return true; }, gelee: () => !$('#feuille').hidden, surPerte: () => { fermerCabine(); setTimeout(() => { if (!$('#creation').hidden) { initCabine(); majApercu(true); if (cabine) cabine.marche(true); } }, 400); } }); }
  catch { sans3D = true; $('.scene-perso').classList.add('sans-3d'); }
}
/** pendant la partie, le personnage en 3D ne sert plus : le téléphone récupère sa mémoire et sa carte graphique */
function fermerCabine() { if (!cabine) return; const c = cabine; cabine = null; c.fermer(); oublierModeles([]); }
function majApercu(reconstruire) {
  if (!cabine) return;
  const couleur = D.couleurs[profil.couleur], perso = mode === 'atelier' ? atelier.creation.comme : profil.perso; cabine.teinter(mode === 'atelier' ? atelier.creation.c1 : couleur);
  if (!reconstruire && cabine.perso) { if (mode === 'casting') majTenue(cabine.perso, couleur); return; }
  const saison = (etat && etat.saison) || info.saison, ici = cabine, m = mode;
  const p = creerPerso({ perso, couleur, saison: m === 'atelier' ? 'aucune' : saison, creation: m === 'atelier' ? JSON.parse(JSON.stringify(atelier.creation)) : null, dessin: () => atelier.imageDessin() });
  p.userData.sage = true; const tourne = setTimeout(() => $('.scene-perso').classList.add('charge'), 350);
  ici.presenter(p).then((la) => {
    clearTimeout(tourne); if (!la || ici !== cabine) return; $('.scene-perso').classList.remove('charge');
    if (m === 'atelier') { poserVue(vueAtelier, true); return; }
    ici.tour = 0; ici.tailles({ haut: p.userData.haut + (saison === 'noel' ? 0.13 : 0), oeil: p.userData.oeil }); ici.cadrer('entier', true); majTenue(p, D.couleurs[profil.couleur]); jouer(p, 'gag', 0);
    // les voisins, d'avance ; les autres rendent leur place : un téléphone ne garde pas vingt personnages en mémoire
    const i = D.persos.findIndex((x) => x.id === perso), n = D.persos.length, autour = [0, 1, -1, 2].map((k) => D.persos[(i + k + n) % n].id); oublierModeles(autour);
    setTimeout(() => { if (mode === 'casting' && cabine === ici && profil.perso === perso) chargerModele(autour[1]).then(() => (profil.perso === perso ? chargerModele(autour[2]) : 0)).catch(() => {}); }, 600);
  }).catch(() => { clearTimeout(tourne); $('.scene-perso').classList.remove('charge'); toast('Le personnage ne se charge pas. Recharge la page.'); });
}

// ---------------------------------------------------------------- l'atelier
let vueAtelier = 'corps', prochaine = null, enTravail = false;
const atelier = creerAtelier({ hote: $('#atelier'), D,
  surChange(c) { prochaine = JSON.parse(JSON.stringify(c)); if (!enTravail) travailler(); },
  surVue(v) { vueAtelier = v; poserVue(v); } });
async function travailler() {                           // seul le dernier réglage compte : le doigt va plus vite que les calculs
  enTravail = true;
  while (prochaine) { const n = prochaine, p = cabine && cabine.perso; prochaine = null; if (p && p.userData.appliquer) { await p.userData.appliquer(n); if (!cabine) break; cabine.teinter(n.c1); cabine.reveil(); if (!prochaine) poserVue(vueAtelier); await new Promise((ok) => requestAnimationFrame(() => setTimeout(ok, 0))); } }
  enTravail = false;
}
function poserVue(v, direct) {
  const u = cabine && cabine.perso && cabine.perso.userData; if (!u || !u.fiche || mode !== 'atelier') return;
  cabine.tailles(u.fiche); if (direct || v !== cabine.cadre) cabine.cadrer(v, direct); const scene = v === 'scene' || $('#creation').classList.contains('plein'); u.atelier.montrerObjets(scene);
  if (scene) { if (u.repos !== 'idle' || u.nom === 'neutre') { u.repos = 'idle'; jouer(cabine.perso, 'gag', 0.25); } } else if (u.nom !== 'neutre') jouer(cabine.perso, 'neutre', direct ? 0 : 0.25);
}
/** plus rien que le personnage, en pleine page ; on touche encore pour revenir */
function voirEnGrand(oui) {
  const c = $('#creation'), b = $('[data-a="grand"]'); c.classList.toggle('plein', oui); b.setAttribute('aria-pressed', oui); b.setAttribute('aria-label', oui ? 'Revenir aux réglages' : 'Voir en grand'); b.innerHTML = nu(oui ? 'reduire' : 'agrandir'); scrollTo(0, 0);
  if (!cabine) return; cabine.refaire(); if (mode === 'atelier') poserVue(oui ? 'scene' : vueAtelier); else cabine.cadrer('entier');
}
function changerMode(m) {
  if (m === mode && !$('#creation').classList.contains('attente')) return;
  mode = m; $('#creation').classList.toggle('sur-mesure', m === 'atelier'); document.querySelectorAll('.modes button').forEach((b) => b.setAttribute('aria-checked', b.dataset.m === m));
  if (m === 'atelier' && !atelier.creation) { const c = profil0.creation; atelier.ouvrir(c, null); if (c) dessinDe(mem.lire('guz-dessin')).then((i) => { if (i) { atelier.ouvrir(c, i); majApercu(true); } }); }
  if (cabine) cabine.refaire(); scrollTo(0, 0);
  majFiche(); majApercu(true);
}
const dessinDe = (url) => (url ? new Promise((ok) => { const i = new Image(); i.onload = () => { const k = document.createElement('canvas'); k.width = k.height = 384; k.getContext('2d').drawImage(i, 0, 0, 384, 384); ok(k); }; i.onerror = () => ok(null); i.src = url; }) : Promise.resolve(null));
// deux photos du personnage, prises dans l'aperçu : elles servent à la télé et dans la collection
async function photographier() {
  while (enTravail) await new Promise((ok) => setTimeout(ok, 40));
  return cabine.photo((rendu, scene, p) => {
    const u = p.userData, cam = new THREE.PerspectiveCamera(24, 1, 0.1, 50), v = new THREE.Vector3(), out = {}; p.scale.setScalar(1);
    p.rotation.y = 0.12; u.atelier.montrerObjets(true); u.repos = 'idle'; jouer(p, 'idle', 0); for (let i = 0; i < 40; i++) animerPerso(p, i / 30, 1 / 30); p.updateMatrixWorld(true); u.tete.getWorldPosition(v); rendu.setPixelRatio(1);
    for (const [k, w, h, dy, d] of [['tete', 240, 240, 0.02, 1.75], ['carte', 400, 480, -0.40, 3.75]]) { rendu.setSize(w * 2, h * 2, false); cam.aspect = w / h; cam.updateProjectionMatrix(); cam.position.set(v.x + d * 0.1, v.y + dy + 0.06, v.z + d); cam.lookAt(v.x, v.y + dy, v.z); rendu.render(scene, cam); const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(rendu.domElement, 0, 0, w, h); out[k] = c.toDataURL('image/webp', 0.86); }
    return out;
  });
}
function garderDansCollection(c, tete) {
  collection = [{ creation: c, tete, dessin: atelier.dessinURL() }, ...collection.filter((x) => x.creation.nom !== c.nom)].slice(0, 6);
  try { localStorage.setItem('guz-mes-persos', JSON.stringify(collection)); } catch { collection = collection.slice(0, 2); }
}

function majFiche() {
  majBuzzer();
  const p = D.persos.find((x) => x.id === profil.perso), a = D.atouts[p.atout];
  $('#perso-nom').textContent = p.nom;
  $('#perso-trait').textContent = p.trait;
  html($('#atout-icone'), ic(a.emoji));
  html($('#portraits'), `<button class="creer" data-a="mode" data-m="atelier" aria-label="Créer mon personnage">${nu('plus')}</button>` + collection.map((x, i) => `<button data-a="reprendre" data-i="${i}" aria-label="${esc(x.creation.nom)}"><img src="${esc(x.tete)}" alt=""></button>`).join('') + D.persos.map((x) => `<button role="radio" aria-checked="${x.id === profil.perso}" aria-label="${esc(x.nom)}" data-a="perso" data-id="${x.id}"><img src="/visuels/persos/${x.id}_tete.webp" alt="" loading="lazy"></button>`).join(''));
  const vu = $('#portraits [aria-checked="true"]'); if (vu) $('#portraits').scrollTo({ left: vu.offsetLeft - $('#portraits').clientWidth / 2 + 31, behavior: 'smooth' });
  $('#atout-nom').textContent = p.atoutNom + '.';
  $('#atout-desc').textContent = a.desc;
  html($('#couleurs'), D.couleurs.map((c, i) => `<button role="radio" aria-checked="${i === profil.couleur}" aria-label="Couleur ${i + 1}" style="background:${c}" data-a="couleur" data-i="${i}"></button>`).join(''));
  $('#motifs').hidden = D.motifs.length < 2;
  html($('#motifs'), D.motifs.map((m, i) => `<button role="radio" aria-checked="${i === profil.motif}" data-a="motif" data-i="${i}">${esc(m.nom)}</button>`).join(''));
  $('#entrer').textContent = edition ? 'Valider' : `Entrer avec ${p.nom.split(' ')[0]}`; $('.valider').textContent = edition ? 'Valider' : 'Entrer';
}

function montrer(quoi) {
  clearTimeout(guet); if (quoi === 'creation' && !edition) guet = setTimeout(guetterPlaces, 60);
  $('#creation').hidden = quoi !== 'creation';
  $('#jeu').hidden = quoi !== 'jeu'; document.body.classList.toggle('en-jeu', quoi === 'jeu'); document.body.classList.toggle('fixe', false); teindreFond();
  if (quoi === 'creation') {
    dormir(); $('#nom').value = profil.nom;
    initCabine(); voirEnGrand(false);
    if (mode === 'atelier') { $('#creation').classList.add('attente'); changerMode('atelier'); $('#creation').classList.remove('attente'); } else { majFiche(); majApercu(true); }
    if (cabine) cabine.marche(true);
  } else fermerCabine();
}

// chaque perso arrive avec sa couleur, sauf si le joueur en a choisi une lui-même
function choisirPerso(id) {
  profil.perso = id;
  if (!couleurChoisie) profil.couleur = D.persos.find((p) => p.id === id).couleur;
}
function changerPerso(sens) {
  const i = D.persos.findIndex((p) => p.id === profil.perso);
  choisirPerso(D.persos[(i + sens + D.persos.length) % D.persos.length].id);
  majFiche();
  majApercu(true);
}

/** le prénom se demande en haut de l'écran : le clavier ne le cache jamais */
function demanderPrenom() {
  const f = $('#feuille'); f.className = 'haut'; f.innerHTML = '<div class="carte"><h2>C\'est quoi ton prénom ?</h2><input id="nom2" class="champ" type="text" maxlength="12" autocomplete="off" autocapitalize="words" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="Écris ton prénom"><button class="bouton" data-a="prenom">C\'est parti</button></div>';
  f.hidden = false; $('#nom2').focus({ preventScroll: true });
}
function fermerFeuille() { const f = $('#feuille'); if (f.contains(document.activeElement)) document.activeElement.blur(); f.hidden = true; f.className = ''; delete f.dataset.places; delete f.dataset.jeux; }
async function entrer(neuf) {
  const nom = $('#nom').value.replace(/\s+/g, ' ').trim();
  if (!nom) { demanderPrenom(); return; }
  profil.nom = nom;
  let photos = null;
  if (mode === 'atelier') {
    if (!cabine || !cabine.perso || !cabine.perso.userData.fiche) { toast('Une seconde, il s\'habille…'); return; }
    const bv = $('.valider'); bv.disabled = true; bv.textContent = 'Photo…';
    try { photos = await photographier(); } catch { photos = {}; } finally { bv.disabled = false; bv.textContent = edition ? 'Valider' : 'Entrer'; }
    const c = JSON.parse(JSON.stringify(atelier.creation)); if (!c.nom.trim()) c.nom = nom;
    profil.creation = c; profil.perso = c.comme; const lum = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), a = lum(c.c1);
    profil.couleur = D.couleurs.map((x, i) => [lum(x).reduce((q, y, k) => q + (y - a[k]) ** 2, 0), i]).sort((x, y) => x[0] - y[0])[0][1];
    photos.dessin = atelier.dessinURL(); mem.ecrire('guz-dessin', photos.dessin); if (photos.tete) garderDansCollection(c, photos.tete);
  } else profil.creation = null;
  const envoyerPhotos = (qui = pid) => { if (photos) fetch('/api/images', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ pid: qui }, photos)) }).catch(() => {}); };
  mem.ecrire('guz-profil', JSON.stringify(profil));
  if (edition) {
    const r = await act('profil', profil);
    if (r.ok) { envoyerPhotos(); edition = false; montrer('jeu'); rendre(); } else majFiche();
    return;
  }
  const r = await act('rejoindre', { nom: profil.nom, perso: profil.perso, couleur: profil.couleur, motif: profil.motif, creation: profil.creation, buzzer: profil.buzzer, atoutId: profil.atoutId || undefined, code: coffre.code, tresors: coffre.tresors, neuf: neuf === true || undefined });
  if (r.place) { majFiche(); feuillePlaces([r.place], true); return; }
  if (!r.ok) { majFiche(); return; }
  envoyerPhotos(r.pid); sinstaller(r);
}
/** ce téléphone tient une place : on s'en souvient, et on se branche */
function sinstaller(r) {
  pid = r.pid; mem.ecrire('guz-pid', pid); mem.ecrire('guz-prete', r.prete ? '1' : null); if (r.profil) coffre.garder(r.profil);
  fermerFeuille(); liaison.brancher(); montrer('jeu'); veiller(); sons.S.entre();
}
// ---- quelqu'un jouait déjà, et son téléphone s'est éteint ou a perdu le wifi : il reprend sa place, d'ici ou d'un autre téléphone
const refusees = new Set(); let guet = 0;
async function guetterPlaces() {
  if ($('#creation').hidden || edition) return; const r = await fetch('/api/places?code=' + encodeURIComponent(coffre.code || ''), { cache: 'no-store' }).then((x) => x.json()).catch(() => null);
  if (r && !$('#creation').hidden && !edition) { const L = r.places.filter((p) => !refusees.has(p.id)), f = $('#feuille'); if (L.length && (f.hidden || f.dataset.places)) feuillePlaces(L); else if (!L.length && f.dataset.places) fermerFeuille(); }
  clearTimeout(guet); guet = setTimeout(guetterPlaces, 2500);
}
function feuillePlaces(L, memeNom) {
  const f = $('#feuille'), k = L.map((p) => p.id + p.score).join() + !!memeNom; if (!f.hidden && f.dataset.places === k) return; L = L.slice().sort((a, b) => b.toi - a.toi);
  f.innerHTML = `<div class="carte"><h2>${memeNom ? esc(L[0].nom) + ' joue déjà. C\'est toi ?' : 'Tu jouais déjà ?'}</h2><p>Reprends ta place : tu retrouves ton score et ton atout.</p><div class="places">${L.map((p) => `<button data-a="place" data-id="${esc(p.id)}" style="--c:${D.couleurs[p.couleur]}"><img src="${ficheDe({ ...p, images: p.images || [] }).tete}" alt=""><span><b>${esc(p.nom)}</b><small>${p.score} points</small></span><i>${p.toi ? 'C\'est toi' : 'Reprendre'}</i></button>`).join('')}</div><button class="bouton discret" data-a="${memeNom ? 'autre-moi' : 'nouveau'}">Non, je suis quelqu'un d'autre</button></div>`;
  f.className = ''; f.dataset.places = k; f.hidden = false; vibrer(20);
}

// ---------------------------------------------------------------- vues de la partie
let sortieTenue = 0;
/** la partie commence pendant qu'il s'habille : sa tenue du moment est enregistrée, et il retrouve sa manette quoi qu'il arrive */
function quitterTenue(e) {
  const fermer = () => { clearTimeout(sortieTenue); sortieTenue = 0; if (!edition) return; edition = false; fermerFeuille(); montrer('jeu'); cleEcran = ''; rendre(); };
  if (!e.depart) { fermer(); toast('La partie a commencé !'); return; } if (sortieTenue) return;
  sortieTenue = setTimeout(fermer, Math.max(300, e.depart.finA - liaison.maintenant() - 250)); toast('La partie commence : on garde cette tenue.'); if (!$('#nom').value.trim()) $('#nom').value = profil.nom || (e.joueurs.find((j) => j.id === pid) || {}).nom || 'Joueur'; entrer().then(() => { if (!edition) { clearTimeout(sortieTenue); sortieTenue = 0; } }).catch(() => {});
}
const attente = (titre, texte) => `<p class="grand">${titre}</p>${texte ? `<p class="note">${texte}</p>` : ''}`;
// le personnage d'un joueur, du casting ou sur mesure
function ficheDe(j) {
  const p = D.persos.find((x) => x.id === j.perso) || D.persos[0], c = j.creation, a = D.atouts[j.atoutId] || D.atouts[c ? c.atout : p.atout];
  const im = (k) => (c && j.images.includes(k) ? `/creation/${j.id}/${k}?v=${j.cv}` : `/visuels/persos/${p.id}_${k}.webp`);
  const l = Object.assign({}, p.lignes); if (c && c.cri) { l.entre = [c.cri]; l.gagne = [c.cri]; }
  return { nom: c ? c.nom || j.nom : p.nom, lignes: l, atout: a, atoutNom: c || (j.atoutId && j.atoutId !== p.atout) ? a.nom : p.atoutNom, tete: im('tete'), carte: im('carte') };
}
// les thèmes proposés à la télé d'abord, puis tous les autres
function themesRanges(e) { const P = e.proposes || [], la = e.themes.filter((t) => P.includes(t.id)), reste = e.themes.filter((t) => !P.includes(t.id)); return [...la.filter((t) => !t.joue), ...reste.filter((t) => !t.joue), ...e.themes.filter((t) => t.joue)]; }
let vise = null, survole = null, minuterieSurvol = null;
const mini = (t) => (t.affiche ? t.affiche.replace('/a/', '/a/mini/') : t.image);
const afficheTheme = (t, classe = '', balise = 'button') => { const [a, b] = t.teintes || [t.couleur || '#8A4DFF', '#3F7BFF']; return `<${balise} class="affiche-theme ${classe}" data-cle="${esc(t.id)}" ${balise === 'button' ? `data-a="theme-voir" data-id="${esc(t.id)}"` : ''} style="--a:${esc(a)};--b:${esc(b)}"><img src="${esc(t.affiche || t.image)}" alt="" draggable="false" ${balise === 'button' ? 'loading="lazy"' : ''} decoding="async"><span class="sorte">${picto(t.emoji)}${compte(t)}</span>${t.joue ? '<span class="joue">Déjà joué</span>' : ''}<span class="bas"><b>${esc(t.nom)}</b><em>${esc(t.description || '')}</em></span></${balise}>`; };
/** l'affiche du milieu est celle qu'on regarde : elle s'allume, le fond prend ses couleurs, et la télé la montre à tout le monde */
function suivreAffiches(R) {
  let n = 0, X = null, W = 0; const mesurer = () => { W = R.clientWidth; X = [...R.children].map((x) => [x.dataset.id, x.offsetLeft + x.offsetWidth / 2]); };
  R.addEventListener('scroll', () => { if (n) return; n = requestAnimationFrame(() => { n = 0; if (!X || X.length !== R.children.length || W !== R.clientWidth) mesurer(); const c = R.scrollLeft + W / 2; let id = null, d = 1e9; for (const [k, x] of X) { const e = Math.abs(x - c); if (e < d) { d = e; id = k; } } if (id && id !== vise) { vise = id; sons.S.glisse(); vibrer(6); majAffiches(); } }); }, { passive: true });
}
let viseLa = null;
function majAffiches(glisse) {
  const R = $('.affiches'); if (!R) return; const M = $('.mini-themes'); if (!R._suivi) { R._suivi = true; suivreAffiches(R); viseLa = null; }
  if (viseLa !== vise) {
    viseLa = vise; for (const x of R.children) x.classList.toggle('visee', x.dataset.id === vise);
    for (const x of M.children) { const la = x.dataset.id === vise; if (la !== (x.getAttribute('aria-current') === 'true')) { x.setAttribute('aria-current', la); if (la) M.scrollTo({ left: x.offsetLeft - M.clientWidth / 2 + 27, behavior: 'smooth' }); } }
  }
  if (glisse) { const x = [...R.children].find((y) => y.dataset.id === vise); if (x) R.scrollTo({ left: x.offsetLeft + x.offsetWidth / 2 - R.clientWidth / 2, behavior: glisse === 'net' ? 'auto' : 'smooth' }); }
  teindreFond(); if (survole !== vise) { clearTimeout(minuterieSurvol); minuterieSurvol = setTimeout(() => { survole = vise; act('survol', { themeId: vise }, true, { patient: false }); }, 180); }
}
// les néons du fond suivent la partie : le thème, la manche, une bonne ou une mauvaise réponse
const fond = creerFond($('#fond')); let teinteLa = '';
function teindreFond() {
  const e = etat; let c = ['#8A4DFF', '#3F7BFF']; if (e) { const t = e.phase === 'choixTheme' && e.themes.find((x) => x.id === (e.choisisseurId === pid ? vise : e.survol)), r = e.phase === 'resultat' && e.resultat && e.resultat.resultats && e.resultat.resultats[pid]; if (t && t.teintes) c = t.teintes; else if (r && (r.ok || r.choix >= 0)) c = r.ok ? ['#1FE08F', '#22B8E6'] : ['#FF3B4E', '#9A2BFF']; else if (e.ambiance) c = [e.ambiance.a, e.ambiance.b]; }
  if ($('#jeu').hidden || c.join() === teinteLa) return; teinteLa = c.join(); fond.teindre(c[0], c[1], e && e.phase === 'choixTheme' ? 260 : 0);
}
function compte(t) {
  if (t.nbAudio && t.nbTexte) return `${t.nbTexte} questions et ${t.nbAudio} extraits`;
  if (t.nbAudio) return `${t.nbAudio} extraits à reconnaître`;
  return `${t.nbTexte} questions`;
}

function reponses(q, moi, actifs, choisie) {
  let ordre = q.choix.map((_, i) => i);
  if (moi.bazar) {
    const tour = Math.floor(maintenant() / 1300) + q.uid * 7;
    ordre = ordre.map((i) => [((i + 1) * 9301 + tour * 49297) % 233, i]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  }
  const taille = q.choix.length === 2 ? 'deux' : q.choix.length === 3 ? 'trois' : '';
  return `<div class="reponses ${taille}">` + ordre.map((i) => {
    if (moi.caches.includes(i)) return '<div class="rep cachee"></div>';
    const c = q.choix[i];
    return `<button class="rep rep-${LETTRES[i]} ${choisie === i ? 'choisie' : ''}" data-a="repondre" data-choix="${i}" ${actifs || choisie === i ? '' : 'aria-disabled="true"'} ${choisie === i ? 'aria-pressed="true"' : ''}><b>${LETTRES[i]}</b><div><span>${esc(c.t)}</span>${c.s ? `<small>${esc(c.s)}</small>` : ''}</div>${epreuves.espions(etat, moi, i)}</button>`;
  }).join('') + '</div>';
}

// les touches de danse : elles font bouger son personnage sur la télé quand on n'a rien à répondre
const salle = creerSalle({ D, esc, ic, nu, ficheDe, moiId: () => pid, coffre, dessinBuzzer: () => dessinBuzzer(unBuzzer(D, monBuzzer()), false), monBuzzer: () => unBuzzer(D, monBuzzer()).nom, duree: (n) => duree(n), resumeJeux, horsJeu, MANCHES, NOMS, enumerer: (L) => enumerer(L), maintenant: () => liaison.maintenant() });
const danses = (titre = 'Fais danser ton perso') => `<div class="danses"><p>${titre}</p><div>${D.danses.map((d) => `<button data-a="danse" data-id="${d.id}" style="--c:${d.c}" aria-label="${esc(d.nom)}"><i></i><span>${esc(d.nom)}</span></button>`).join('')}</div></div>`;
const epreuves = creerEpreuves({ sons, flash: () => flash('flash-faux'), act: (a, x, s, o) => act(a, x, s, o), secouer: () => liaison.brancher(), maintenant, vibrer, esc, nu, D, ficheDe, moiId: () => pid, toast, rendre: () => rendre(), html });
const PEUT_DANSER = new Set(['accueil', 'intro', 'aide', 'choixTheme', 'annonceManche', 'transfert', 'resultat', 'boom', 'scores', 'cadeau', 'final']);
/** le temps d'une partie, à cinq minutes près */
const duree = (nb) => { const m = nb < 2 ? 5 : nb === 2 ? 8 : Math.round((6.1 * nb - 5) / 5) * 5; return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + String(m % 60).padStart(2, '0') : ''); };
const enumerer = (L) => (L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' et ' + L[L.length - 1]);
function vuePause(e, moi) {
  const p = e.pause, absents = e.joueurs.filter((j) => !j.connecte).map((j) => `<b>${esc(j.nom)}</b>`), par = p.par && e.joueurs.find((j) => j.id === p.par);
  if (p.finA) return `<span class="etiquette">Pause</span><p class="grand jaune">Ça repart</p><p class="chiffre">${Math.max(1, Math.ceil((p.finA - liaison.heure()) / 1000 * (e.vitesse || 1)))}</p>`;
  return `<span class="etiquette">Pause</span><div class="deux-barres" aria-hidden="true"><i></i><i></i></div><p class="grand jaune">${par ? (par.id === pid ? 'Tu as mis le jeu en pause' : esc(par.nom) + ' fait une pause') : p.vide ? 'La partie t\'attendait' : 'Le jeu est en pause'}</p><p class="note">${absents.length ? `On attend ${enumerer(absents)}.` : 'Tout le monde est là.'}</p>${e.meneurId === pid || p.par === pid ? '<button class="bouton gros menthe" data-a="relancer">Reprendre la partie</button>' : '<p class="note">Le meneur relance la partie.</p>'}<button class="bouton discret" data-a="inviter">Faire venir quelqu'un</button>` + danses('En attendant, danse !');
}
const ALLER = `<button class="aller-plateau" data-a="regard">${OEIL}Regarder le plateau</button>`;
function vue(e, moi) {
  if (e.pause) return vuePause(e, moi);
  const h = scene_(e, moi), q = e.question;
  const libre = e.phase === 'question' && q && (e.repondu[pid] || moi.verrou || moi.elimine), cible = e.phase === 'choixTheme' && e.choisisseurId === pid;
  if (cible || (e.phase === 'cadeau' && e.cadeau && e.cadeau.id === pid)) return h;
  if (e.phase === 'accueil') return e.depart ? h : h.replace('<div class="raccourcis trois">', danses() + '<div class="raccourcis trois">');
  if (e.phase === 'atouts' || e.essai) return h;
  return PEUT_DANSER.has(e.phase) || libre ? h + ALLER + danses(libre ? 'En attendant, danse !' : 'Fais danser ton perso') : h;
}
// le Juste Nombre : le curseur garde sa place même quand l'écran se redessine
let curseur = null, pari = null, presente = false;                              // presente : pendant l'intro, la caméra est sur moi
function poserCurseur() { const c = $('#curseur'), o = $('#mon-nombre'); if (!c || !curseur) return; if (document.activeElement !== c || Number(c.value) !== curseur.v) c.value = curseur.v; const t = curseur.touche ? nombreFr(curseur.v, curseur.n) : '?'; if (o.textContent !== t) o.textContent = t; }
const toucherCurseur = () => { const neuf = !curseur.touche; curseur.touche = true; poserCurseur(); if (neuf) rendre(); };
document.addEventListener('input', (ev) => { if (ev.target.id === 'curseur' && curseur) { curseur.v = Number(ev.target.value); toucherCurseur(); } });
function decaler(s) { if (!curseur) return; const n = curseur.n; curseur.v = Math.max(n.min, Math.min(n.max, Number((curseur.v + s * n.pas).toFixed(4)))); vibrer(8); toucherCurseur(); }
function resultatNombre(q, r, x) {
  const vrai = `<p class="note">C'était <b>${esc(nombreFr(r.valeur, q.nombre))}</b>${x && x.valeur != null ? `, tu as dit ${esc(nombreFr(x.valeur, { ...q.nombre, unite: '' }))}` : ''}.</p>` + (r.info ? `<p class="note">${esc(r.info)}</p>` : '');
  if (!x || x.valeur == null) return '<p class="grand rouge">Trop tard</p>' + vrai;
  const seul = Object.keys(r.resultats).length === 1;
  return `<p class="grand ${x.gain ? 'menthe' : 'rouge'}">${x.pile ? 'Pile dessus !' : seul && x.gain ? (x.gain >= 600 ? 'Tout près !' : x.gain >= 300 ? 'Pas mal' : 'Un peu loin') : x.rang === 1 && !seul ? 'Le plus proche !' : x.gain ? `${x.rang}e plus proche` : 'Trop loin'}</p>${x.gain ? `<p class="chiffre">+${x.gain}</p>` : ''}` + vrai;
}
function scene_(e, moi) {
  const m = e.manche, q = e.question, now = maintenant();
  const nomDe = (id) => { const j = e.joueurs.find((x) => x.id === id); return j ? esc(j.nom) : 'Quelqu\'un'; };
  const chef = e.meneurId === pid;
  const barre = (fin, duree) => `<div class="barre"><i data-fin="${fin}" data-duree="${duree}"></i></div>`;

  switch (e.phase) {
    case 'accueil': return salle.accueil(e, moi);
    case 'atouts': return salle.instant(e, moi);
    case 'intro':
      return (presente ? attente('C\'est toi !', 'Toute la salle te regarde. Souris.') : attente('C\'est parti !', 'Regarde la télé.')) + (chef ? '<button class="bouton discret" data-a="passer">Passer l\'intro</button>' : '');
    case 'aide': {
      const P = { bonjour: ['Ève explique tout', 'Regarde la télé, ça dure une minute.'], telephone: ['Ton téléphone, c\'est ton buzzer', 'La question est à la télé, les réponses sont ici.'], vitesse: ['Réponds vite', 'Plus tu es rapide, plus tu marques.'], atouts: [`Ton atout : ${esc(ficheDe(moi).atoutNom)}`, `${esc(ficheDe(moi).atout.desc)} Il clignote quand c'est le bon moment.`], programme: ['Au programme', 'Ève remontre la règle avant chaque manche.'], danse: ['Rien à faire ? Danse !', 'Les touches sont juste en dessous. Essaie.'], fin: ['À toi de jouer', ''] }[e.aide ? e.aide.page : 'bonjour'] || ['Regarde la télé', ''];
      return `<span class="etiquette">Les règles, ${e.aide ? e.aide.n : 1} sur ${e.aide ? e.aide.total : 7}</span><div class="eve-parle"><img src="/visuels/persos/eve_tete.webp" alt=""></div><p class="grand jaune">${P[0]}</p>${P[1] ? `<p class="note">${P[1]}</p>` : ''}${chef ? '<button class="bouton" data-a="passer">Passer les explications</button>' : ''}`;
    }
    case 'choixTheme':
      if (e.choisisseurId === pid) {
        const L = themesRanges(e); if (!L.some((x) => x.id === vise)) vise = L[0].id;
        return `<div class="choix-theme"><div class="tete-choix"><p class="grand">Choisis le thème</p><button class="rond-de" data-a="theme-hasard" aria-label="Un thème au hasard">${nu('banco')}</button></div>${barre(e.finChoixA, (e.dureeChoix || 40000))}
          <div class="affiches" tabindex="0" aria-label="Les thèmes">${L.map((x) => afficheTheme(x)).join('')}</div>
          <div class="mini-themes">${L.map((x) => `<button data-a="theme-voir" data-id="${esc(x.id)}" class="${x.joue ? 'joue' : ''}" aria-label="${esc(x.nom)}"><img src="${esc(mini(x))}" alt="" draggable="false" decoding="async"></button>`).join('')}</div>
          <button class="bouton gros" data-a="theme">Je prends ce thème</button></div>`;
      }
      { const t = e.themes.find((x) => x.id === e.survol); return attente(`${nomDe(e.choisisseurId)} choisit le thème`, t ? 'Son doigt hésite…' : 'Regarde la télé.') + (t ? afficheTheme(t, 'visee seule', 'div') : ''); }
    case 'annonceManche':
      return salle.regle(e, m);
    case 'mise': {
      const mien = e.mises && e.mises[pid] != null, plafond = Math.max(100, Math.min(e.plafondMise || Infinity, moi.score)), T = m.theme ? `<div class="morceau">${img(m.theme.image, 'vignette-theme')}<p><small>Le thème</small><b>${esc(m.theme.nom)}</b></p></div>` : '';
      if (mien) return `<span class="etiquette">${NOMS.mise}, question ${(m.n || 0) + 1} sur ${m.total}</span>` + attente(pari && pari.v === 'tapis' ? 'Tapis !' : pari && pari.v ? `Tu mises ${pari.v}` : 'C\'est misé', 'La question arrive.') + T;
      return `<span class="etiquette">${NOMS.mise}, question ${(m.n || 0) + 1} sur ${m.total}</span><p class="grand jaune">Tu mises combien ?</p>${barre(e.finMiseA, 10000 / e.vitesse)}${T}<div class="jetons">${e.choixMises.map((v) => `<button class="jeton" data-a="miser" data-v="${v}" ${v <= plafond ? '' : 'disabled'}><b>${v}</b></button>`).join('')}<button class="jeton tapis" data-a="miser" data-v="tapis" ${(e.tapisFaits || []).includes(pid) ? 'disabled' : ''}><b>Tapis</b><small>${(e.tapisFaits || []).includes(pid) ? 'Déjà fait' : plafond}</small></button></div><p class="note">${moi.score < 100 ? 'Tu n\'as plus rien : la maison te prête 100.' : `Un seul tapis par manche${moi.score > plafond ? `, jusqu'à ${plafond} points` : ''}. Sans réponse, tu mises 100.`}</p>`;
    }
    case 'question': {
      const ouvert = now >= q.ouvreA;
      const entete = `<span class="etiquette">${NOMS[m.type]}${q.total && m.type !== 'battle' ? ', question ' + q.n + ' sur ' + q.total : ''}</span>`;
      if (q.epreuve) { const mien = envoi && envoi.uid === q.uid ? envoi.choix : -1; if (q.epreuve.type !== 'defile' || !ouvert) return epreuves.question(e, moi, entete + (SANS_BARRE.has(q.epreuve.type) || (!ouvert && ['defile', 'vestiaire', 'derby'].includes(q.epreuve.type)) ? '' : barre(q.finA, q.duree)), mien, (actifs) => reponses(q, moi, actifs, mien)); }
      if (m.type === 'nombre' || m.type === 'defile') {
        const n = q.nombre, fait = !!e.repondu[pid] || (envoi && envoi.uid === q.uid); if (!curseur || curseur.uid !== q.uid) curseur = { uid: q.uid, v: n.min, n, touche: false };      // il part du minimum, et il faut le bouger : sinon la position de départ pourrait être la bonne réponse
        return entete + barre(q.finA, q.duree) + `<p class="intitule">${esc(q.texte)}</p><output class="mon-nombre" id="mon-nombre"></output><div class="reglette"><button data-a="moins" aria-label="Moins" ${fait ? 'disabled' : ''}>−</button><input type="range" id="curseur" min="${n.min}" max="${n.max}" step="${n.pas}" aria-label="Ton nombre" ${fait ? 'disabled' : ''}><button data-a="plus" aria-label="Plus" ${fait ? 'disabled' : ''}>+</button></div><div class="bornes"><span>${esc(nombreFr(n.min, n))}</span><span>${esc(nombreFr(n.max, n))}</span></div><button class="bouton gros rouge" data-a="estimer" ${ouvert && !fait && curseur.touche ? '' : 'aria-disabled="true"'}>${fait ? 'C\'est envoyé' : !ouvert ? 'Prépare-toi…' : curseur.touche ? 'Valider mon nombre' : 'Règle ton nombre'}</button>` + (moi.espion && e.vus ? `<p class="note">Les autres : ${e.joueurs.filter((j) => j.id !== pid && e.vus[j.id] != null).map((j) => `${esc(j.nom)} <b>${esc(nombreFr(e.vus[j.id], { ...n, unite: '' }))}</b>`).join(', ') || 'personne pour l\'instant'}</p>` : '');
      }
      if (COLLECTIF.has(m.type)) {
        if (m.type === 'battle' && moi.elimine) return attente('Tu es éliminé', 'Encourage les autres. Ou siffle-les.');
        const mien = envoi && envoi.uid === q.uid ? envoi.choix : -1;
        const fait = !!e.repondu[pid] || mien >= 0;
        return (m.type === 'battle' ? salle.energie(e, moi) : entete) + barre(q.finA, q.duree) + reponses(q, moi, ouvert && !fait, mien)
          + `<p class="note">${fait ? 'Réponse envoyée.' : ouvert ? (moi.bazar ? 'Grand bazar : tes boutons valsent !' : m.type === 'image' ? 'Regarde la télé et réponds dès que tu sais.' : m.type === 'vraifaux' ? 'Une erreur coûte 100 points.' : 'Touche la bonne réponse.') : 'Prépare-toi…'}</p>`;
      }
      if (m.type === 'roquette') {
        if (e.porteurId !== pid) return salle.roquette(e, moi);
        return salle.surMoi(e, moi) + barre(q.finA, q.duree) + reponses(q, moi, ouvert, -1);
      }
      return entete + barre(q.finA, q.duree)
        + `<div class="zone-buzz"><button class="buzz-choisi" data-a="buzz" aria-label="Buzzer" ${ouvert && !moi.verrou ? '' : 'aria-disabled="true"'}>${dessinBuzzer(unBuzzer(D, monBuzzer()))}</button></div>` + coffre.carrousel(monBuzzer(), 'Change quand tu veux')
        + `<p class="note">${moi.verrou ? 'Tu as déjà tenté ta chance sur cette question.' : 'Buzze dès que tu connais la réponse.'}</p>`;
    }
    case 'reponseBuzz':
      if (e.buzzeurId === pid) return '<div class="alerte">À toi de répondre !</div>' + barre(e.finReponseA, 7000 / e.vitesse) + reponses(q, moi, true, -1);
      return attente(`${nomDe(e.buzzeurId)} a buzzé`, 'Quelques secondes pour répondre.');
    case 'cible': {
      if (!e.cible || e.cible.id !== pid) return attente(`${nomDe(e.cible && e.cible.id)} choisit sa cible`, 'Fais-toi tout petit.');
      const titre = e.cible.raison === 'roquette' ? 'À qui envoies-tu la roquette ?' : 'Qui se prend la tomate ?';
      return `<p class="grand menthe">${titre}</p>${barre(e.cible.finA, 7000 / e.vitesse)}<div class="victimes">${e.joueurs.filter((j) => j.id !== pid && j.connecte && !(e.cible.raison === 'roquette' && salle.viesDe(e, j.id) < 1)).map((j) =>
        `<button class="victime" data-a="cibler" data-id="${j.id}" style="--c:${D.couleurs[j.couleur]}">${e.cible.raison === 'roquette' ? salle.vies(salle.viesDe(e, j.id), e.manche.viesMax || 2) : `<b>${j.score}</b>`}<img src="${ficheDe(j).tete}" alt="">${VISEUR}<span class="et">${'★'.repeat(j.etoiles || 0)}</span><span>${esc(j.nom)}</span></button>`).join('')}</div>`;
    }
    case 'transfert':
      return attente(`La roquette file vers ${nomDe(e.transfert && e.transfert.a)}`, e.transfert && e.transfert.a === pid ? 'C\'est pour toi. Prépare-toi.' : '');
    case 'resultat': {
      const r = e.resultat, mien = r.resultats[pid];
      if (r.epreuve) return epreuves.resultat(e, moi, mien);
      if (r.nombre) return resultatNombre(q, r, mien);
      if (r.miroir && r.gagnantId === pid) return `<p class="grand rouge">Retour à l'envoyeur !</p>${mien ? `<p class="chiffre ${mien.gain < 0 ? 'moins' : ''}">${mien.gain > 0 ? '+' : ''}${mien.gain}</p>` : ''}<p class="note">Bonne réponse, mais ${nomDe(r.cibleId)} avait un miroir.</p>`;
      const bonne = !q ? '' : q.type === 'audio' ? `<div class="morceau">${pochette(q, q.choix[r.bonne])}<p><small>Le titre</small><b>${esc(q.choix[r.bonne].t)}</b>${esc(q.choix[r.bonne].s || '')}</p></div>`
        : `<p class="note">La bonne réponse : <b>${esc(q.choix[r.bonne].t)}</b></p>`;
      const infoQ = r.info ? `<p class="note">${esc(r.info)}</p>` : '';
      if (r.battle) {
        if (!mien) return attente('La battle continue', '') + bonne;
        const signe = mien.gain > 0 ? '+' : '';
        const titre = mien.elimine ? '<p class="grand rouge">Éliminé !</p>' : mien.sauve ? '<p class="grand rouge">Dernière chance !</p>'
          : mien.ok ? `<p class="grand menthe">${mien.rapide ? 'Le plus rapide !' : mien.lent ? 'Juste, mais le plus lent' : 'Bonne réponse'}</p>`
            : `<p class="grand rouge">${mien.choix < 0 ? 'Trop tard' : 'Raté'}</p>`;
        return titre + `<p class="chiffre ${mien.gain < 0 ? 'moins' : ''}">${mien.gain ? signe + mien.gain : ''}</p>` + (mien.elimine ? '<p class="note">Tu peux encore encourager les autres, ou les déconcentrer.</p>' : salle.energie(e, moi)) + (mien.sauve ? '<p class="note">Tu étais à zéro. Tu n\'en auras pas d\'autre.</p>' : '') + bonne;
      }
      if (enVol && mien && mien.tomate) return attente('Attention…', 'Une tomate arrive sur toi.');      // le verdict attend que la tomate touche, sur la télé
      if (!mien) return attente('Réponse', '') + bonne + infoQ;
      if (mien.tomate && !mien.ok) return `<p class="grand rouge">Splash !</p><p class="chiffre moins">${mien.gain}</p><p class="note">Une tomate en pleine figure.</p>` + bonne;
      if (mien.ok) return `<p class="grand menthe">Bonne réponse !</p><p class="chiffre">+${mien.gain}</p>` + (q && q.type === 'audio' ? bonne : '') + infoQ;
      return `<p class="grand rouge">${mien.choix < 0 && !mien.rate ? 'Trop tard' : 'Raté'}</p>${mien.gain < 0 ? `<p class="chiffre moins">${mien.gain}</p>` : ''}` + bonne + infoQ;
    }
    case 'boom': return salle.boom(e, moi);
    case 'scores': {
      const tri = e.joueurs.slice().sort((a, b) => b.score - a.score);
      const rang = tri.findIndex((j) => j.id === pid) + 1;
      return `<span class="etiquette">Classement</span><p class="grand jaune">${rang === 1 ? 'Tu es en tête' : 'Tu es ' + rang + 'e'}</p><p class="chiffre">${moi.score}</p><p class="note">points</p>`;
    }
    case 'cadeau': {
      const c = e.cadeau, mien = c.id === pid;
      if (!c.ouvert) return mien ? `<p class="grand jaune">Tu as gagné !</p><p class="grand">Choisis ta boîte</p><div class="trois-boites">${[0, 1, 2].slice(0, c.boites || 1).map((n) => `<button class="boite-cadeau b${n + 1}" data-a="ouvrir-cadeau" data-n="${n}" aria-label="Ouvrir la boîte ${n + 1}"><span class="couvercle"></span><span class="fond-boite"></span><b>${n + 1}</b></button>`).join('')}</div>${barre(c.finA, 16000 / e.vitesse)}<p class="note">Tu verras après ce qu'il y avait dans les autres.</p>` : attente(`${nomDe(c.id)} a gagné`, 'Il reste à choisir une boîte sur trois. Regarde la télé.');
      const x = D.recompenses.find((r) => r.id === c.objet), t = (now - c.ouvertA) * e.vitesse;
      if (x.gros) return vueGros(c, x, t, mien);
      if (!mien || t < 2300) return attente(mien ? 'Regarde la télé !' : `${nomDe(c.id)} ouvre son cadeau`, mien ? 'Guz te l\'apporte.' : 'Tu peux être jaloux.');
      return `<div class="gain" style="--r:${D.raretes[x.rarete].c}"><img src="/visuels/r/${x.id}.webp" alt=""><span class="rarete">${D.raretes[x.rarete].nom}</span><p class="grand">${esc(x.nom)}</p><p class="note">${esc(x.texte)}</p></div><p class="note">Rangé dans ta collection.</p>`;
    }
    case 'final': {
      const c = e.final.classement.find((x) => x.id === pid);
      const titre = !c ? 'Partie terminée' : c.rang === 1 ? 'Tu remportes la partie !' : 'Tu termines ' + c.rang + 'e';
      const p = ficheDe(moi);
      return `<img class="ma-carte" src="${p.carte}" alt=""><p class="ma-replique">« ${esc(p.lignes[c && c.rang === 1 ? 'gagne' : 'perd'][0])} »</p>` + `<p class="grand jaune">${titre}</p><p class="chiffre">${moi.score}</p><p class="note">points</p>${((x) => (x ? `<p class="mon-prix"><small>Ton prix</small><b>${esc(x.nom)}</b><span>${esc(x.dit)}</span></p>` : ''))((e.final.prix || []).find((x) => x.id === pid))}<button class="bouton discret" data-a="collection">Voir ma collection</button>`
        + (chef ? '<button class="bouton gros menthe" data-a="rejouer">Revenir à l\'accueil</button>' : '<p class="note">Le meneur peut relancer une partie.</p>');
    }
    default: return attente('Regarde la télé', '');
  }
}

let momentVu = '', momentDepuis = 0;
function pied(e, moi) {
  if (e.essai && !e.essaiAtout) return DEMO ? '' : salle.piedEssai(e); if (e.phase === 'accueil') return salle.piedAccueil(e, moi); if (['atouts', 'cadeau', 'final'].includes(e.phase)) return '';      // la partie est finie, ou l'atout est déjà en grand
  const p = ficheDe(moi), a = p.atout;
  const enBattle = !!e.manche && e.manche.type === 'battle' && e.phase !== 'final';
  const actif = !e.pause && moi.atout && PHASES_ATOUT.has(e.phase) && !(enBattle && (!a.battle || moi.elimine));
  const M = actif ? momentAtout(e, moi, maintenant()) : null; signalerMoment(e, M); const retour = !moi.atout && (e.recharges || []).find((k) => k > e.mancheIndex);
  const texte = !moi.atout ? (retour ? `Joué. Il revient à la manche ${retour + 1}` : 'Déjà joué') : M ? esc(M.mot) : e.pause ? 'Après la pause' : enBattle && !a.battle ? 'Pas pendant la battle' : actif ? 'Touche pour le jouer' : 'Il clignotera au bon moment';
  const badges = [moi.bouclier && 'bouclier', moi.double && 'double', moi.banco && 'banco', moi.chance && 'chance', moi.miroir && 'miroir', moi.espion && 'copie'].filter(Boolean);
  return `<button class="atout ${M ? 'moment' : ''} ${M && M.presse ? 'presse-toi' : ''}" data-a="atout" ${M && M.cible ? `data-cible="${M.cible}"` : ''} ${actif ? '' : 'disabled'}>${ic(a.emoji)}<span><b>${M ? 'C\'est le moment !' : esc(p.atoutNom)}</b><small>${texte}</small></span>${M ? '<em>Jouer</em>' : ''}</button>`
    + (badges.length ? `<div class="badges" title="Atouts armés">${badges.map((b) => ic(b)).join('')}</div>` : '');
}

/** la première fois dans une manche que son atout tombe bien, le téléphone le fait sentir ; ensuite il se contente de clignoter */
function signalerMoment(e, M) { if (!M) return; const k = e.mancheIndex + e.manche.type; if (k === momentVu) return; momentVu = k; setTimeout(() => { sons.S.moment(); rejouer($('#pied .atout'), [{ transform: 'scale(1)' }, { transform: 'scale(1.05)', offset: 0.3 }, { transform: 'scale(.99)', offset: 0.6 }, { transform: 'none' }], 620); }, 0); }
function ouvrirFeuille(e, moi, conseil) {
  const p = ficheDe(moi), a = p.atout;
  const enBattle = !!e.manche && e.manche.type === 'battle';
  const cibles = e.joueurs.filter((j) => j.id !== pid && j.connecte && !(enBattle && j.elimine)).sort((x, y) => (y.id === conseil) - (x.id === conseil) || (enBattle ? y.energie - x.energie : y.score - x.score));
  let corps;
  if (a.cible) {
    corps = cibles.length ? `<p>Sur qui ?</p><div class="victimes">` + cibles.map((j) => `<button class="victime ${j.id === conseil ? 'conseil' : ''}" data-a="atout-go" data-id="${j.id}" style="--c:${D.couleurs[j.couleur]}"><b>${enBattle ? j.energie : j.score}</b><img src="${ficheDe(j).tete}" alt=""><span>${esc(j.nom)}</span></button>`).join('') + '</div>'
      : '<p>Personne à viser pour l\'instant.</p>';
  } else corps = '<button class="bouton menthe" data-a="atout-go">Utiliser maintenant</button>';
  $('#feuille').innerHTML = `<div class="carte"><h2>${ic(a.emoji)} ${esc(a.nom)}</h2><p>${esc(a.desc)}</p>${corps}<button class="bouton discret" data-a="fermer">Garder pour plus tard</button></div>`;
  $('#feuille').hidden = false;
}

function rendre() {
  const e = etat;
  if (!e) return;
  const moi = e.joueurs.find((j) => j.id === pid);
  if (!moi) {
    if (!$('#jeu').hidden) { pid = null; mem.ecrire('guz-pid', null); edition = false; sons.arreterMeche(); $('#hors-ligne').hidden = true; montrer('creation'); toast('Tu n\'es plus dans la partie : entre à nouveau.'); }
    return;
  }
  if (edition) { if (e.phase === 'accueil' && !e.depart) return; quitterTenue(e); if (edition) return; }      // la partie démarre : on garde la tenue qu'il avait sous les yeux, et on lui rend sa manette
  const enBattle = !!e.manche && e.manche.type === 'battle'; document.body.classList.toggle('salle', e.phase === 'accueil' && !e.essai);
  const score = enVol && scoreVu != null ? scoreVu : moi.score;
  html($('#tete'), `<span class="logo">GUZ</span><span class="nom">${esc(moi.nom)}</span><span class="score">${e.essai ? 'Essai' : enBattle && moi.energie != null ? nu('battle') + ' ' + moi.energie : score + ' pts'}</span><button class="voir-plateau" data-a="regard" aria-label="Voir le plateau depuis ma place">${OEIL}</button><button class="menu-partie" data-a="menu" aria-label="Menu"><i></i><i></i><i></i></button>`);
  const ecran = $('#vue'), q_ = e.question, k = [e.phase, e.mancheIndex, q_ ? q_.uid : '', e.aide ? e.aide.n : '', e.phase === 'question' && (e.porteurId === pid) + '' + !!moi.elimine, e.phase === 'cadeau' && !!(e.cadeau && e.cadeau.ouvert), e.phase === 'mise' && `${!!(e.mises && e.mises[pid] != null)}${e.manche && e.manche.n}`, e.pause && 'pause' + !!e.pause.finA, !!enVol, !!e.depart, !!e.essai, e.phase === 'atouts' && !!(e.instant && e.instant.faits[pid]), e.phase === 'boom' && e.boom && e.boom.victimeId].join('|'), neuf = k !== cleEcran;
  if (neuf) { ecran.replaceChildren(); ecran._h = null; ecranDepuis = performance.now(); }
  const places = moi.bazar && !neuf ? new Map([...ecran.querySelectorAll('.rep[data-choix]')].map((x) => [x.dataset.choix, x.getBoundingClientRect().top])) : null;
  const avant = ecran._h; html(ecran, vue(e, moi)); const change = avant !== ecran._h; if (change) { poserCurseur(); lancerBarres(); } teindreFond(); if (e.phase !== 'choixTheme') survole = null; else if (change || viseLa !== vise) majAffiches(neuf && 'net');
  if (places && places.size && !calme()) for (const x of ecran.querySelectorAll('.rep[data-choix]')) { const y = places.get(x.dataset.choix) - x.getBoundingClientRect().top; if (y) x.animate([{ transform: `translateY(${y}px)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.3,1.35,.5,1)' }); }
  if (neuf) { const premier = !cleEcran; cleEcran = k; ecran.classList.remove('theme-pris'); ecran.classList.add('entre'); clearTimeout(finEntree); finEntree = setTimeout(() => ecran.classList.remove('entre'), 1000); if (!premier) arrivee(e, moi, ecran); }
  { const s = $('#tete .score'); if (s && !enBattle && !e.essai && scoreVu != null && scoreVu !== score) { compter(s, scoreVu, score, 800, (x) => x + ' pts'); sons.S.pieces(score - scoreVu, score > scoreVu); const c = score > scoreVu ? '#7CF2B8' : '#FF9A92'; rejouer(s, [{ transform: 'none' }, { transform: 'scale(1.28)', color: c, offset: 0.3 }, { color: c, offset: 0.75 }, { transform: 'none' }], 700); } if (!e.essai) scoreVu = score; }
  $('#pied').hidden = e.phase === 'atouts' || (e.phase === 'accueil' && !!e.depart) || (e.phase === 'choixTheme' && e.choisisseurId === pid) || (DEMO && !!e.essai && !e.essaiAtout); html($('#pied'), pied(e, moi)); caler(change || neuf); suivreRegard(e, moi);
  const gele = moi.gel > maintenant() && !e.pause, G = $('#gel'); if (G.hidden === gele) { if (!gele && !e.pause && moi.gel <= maintenant()) sons.S.degel(); G.hidden = !gele; }
  if (gele) { const t = 'Encore ' + Math.ceil((moi.gel - maintenant()) / 1000 * (e.vitesse || 1)) + ' secondes sans pouvoir répondre', g = $('#gel-texte'); if (g.textContent !== t) g.textContent = t; }
}
// ---------------------------------------------------------------- le plateau vu par son personnage
// Il s'ouvre quand on veut, et s'efface tout seul dès qu'il y a quelque chose à faire sur le téléphone ; ensuite il revient.
let regard = null, regardVoulu = false, regardArrive = false, regardLache = 0;
/** ce joueur a quelque chose à faire sur son téléphone, maintenant */
function occupe(e, moi) {
  if (e.pause || !moi) return false; const q = e.question, T = e.manche && e.manche.type;
  switch (e.phase) {
    case 'question': if (moi.elimine) return false; if (T === 'roquette') return e.porteurId === pid; if (T === 'tomates') return !moi.verrou; if (T === 'dessin' && q.epreuve && q.epreuve.artiste === pid) return true; return !(e.repondu[pid] || (envoi && envoi.uid === q.uid));
    case 'reponseBuzz': return e.buzzeurId === pid; case 'cible': return !!e.cible && e.cible.id === pid; case 'transfert': return !!e.transfert && e.transfert.a === pid; case 'mise': return !(e.mises && e.mises[pid] != null);
    case 'choixTheme': return e.choisisseurId === pid; case 'cadeau': return !!e.cadeau && e.cadeau.id === pid && !e.cadeau.ouvert; default: return false;
  }
}
async function ouvrirRegard() {
  if (regardVoulu) return; regardVoulu = true; clearTimeout(regardLache); const Z = $('#regard'); Z.classList.add('la'); vibrer(14); sons.S.glisse();
  if (!regard && !regardArrive) {
    regardArrive = true;
    try { const { creerRegard } = await import('/m/regard.js'); regard = creerRegard({ hote: Z, D, saison: info.saison, etat: () => etat, pid: () => pid, agir: (a, x) => liaison.agir(a, x), sons, fermer: () => { regard = null; fermerRegard(true); toast('La vue du plateau s\'est arrêtée. Tu peux la rouvrir.'); } }); }
    catch (err) { console.error(err); regardVoulu = false; Z.classList.remove('la'); toast('Ce téléphone n\'arrive pas à afficher le plateau.'); } finally { regardArrive = false; }
  }
  if (regard) { window.guzRegard = regard; rendre(); }
}
function fermerRegard(tout) { regardVoulu = false; $('#regard').classList.remove('la'); if (regard) regard.marche(false); clearTimeout(regardLache); regardLache = setTimeout(() => { if (!regardVoulu && regard) { regard.fermer(); regard = null; $('#regard').classList.remove('pret'); } }, tout ? 0 : 90000); }
let ditVu = '', gensVus = '';
function suivreRegard(e, moi) {
  if (!regard) return; const Z = $('#regard'), la = regardVoulu && !occupe(e, moi); if (Z.classList.contains('la') !== la) Z.classList.toggle('la', la); regard.marche(la); if (!la) return; if (regard.pret && !Z.classList.contains('pret')) Z.classList.add('pret');
  const g = e.joueurs.map((j) => [j.id, j.perso, j.couleur, j.cv, j.score, j.energie, j.elimine, j.connecte].join()).join('|'); if (g !== gensVus) { gensVus = g; regard.majGens(); }
  // la même phrase que sur la manette, en une ligne
  const V = $('#vue'), t = V.querySelector('.grand') || V.querySelector('.etiquette'), c = V.querySelector('.chiffre'), n = V.querySelector('.note'), tx = (x) => (x ? x.textContent.trim() : ''), cls = t && t.classList.contains('menthe') ? 'dit bon' : t && t.classList.contains('rouge') ? 'dit faux' : 'dit', titre = [tx(t), c && !/^\d+$/.test(tx(c)) ? tx(c) : ''].filter(Boolean).join(' ') || 'Le plateau', cle = titre + '|' + tx(n) + cls; if (cle === ditVu) return; ditVu = cle; const d = Z.querySelector('.dit'); d.className = cls; d.firstChild.textContent = titre; d.lastChild.textContent = tx(n).slice(0, 90);
}
/** quand tout tient à l'écran, la page ne défile plus : un doigt qui glisse sur une réponse reste une réponse. Et chaque vitre retrouve son morceau de fond. */
let calage = '';
function caler(force) {
  const k = innerWidth + 'x' + innerHeight + $('#pied').hidden; if (!force && k === calage) return; calage = k;
  const J = $('#jeu'), b = document.body.classList, V = $('#vue'), h = V.firstElementChild, z = V.lastElementChild; b.add('fixe'); if (h && (h.offsetTop < V.offsetTop - 1 || z.offsetTop + z.offsetHeight > V.offsetTop + V.offsetHeight + 2 || J.offsetHeight > innerHeight + 4)) b.remove('fixe'); fond.vitrer(J);      // on serre d'abord ce qui peut l'être (l'affiche, le personnage, la hauteur des réponses)
}

// ce qui se passe quand un nouvel écran s'ouvre : le gain défile, confettis si c'est bon, un petit sursaut sinon
let cleEcran = '', finEntree = null, scoreVu = null, ecranDepuis = 0;
const sursaut = (el) => rejouer(el, [0, -13, 11, -8, 6, -3, 0].map((x) => ({ transform: `translateX(${x}px)` })), 460, { easing: 'ease-in-out' });
function arrivee(e, moi, ecran) {
  const c = ecran.querySelector('.chiffre'), n = c && Number(c.textContent.replace(/[^0-9-]/g, '')); if (c && n > 20 && !c.classList.contains('moins')) { const p = c.textContent.trim().startsWith('+') ? '+' : ''; compter(c, 0, n, 650, (x) => p + x); }
  if (e.phase === 'resultat' && e.resultat) { const r = e.resultat.resultats[pid]; if (r && !r.tomate && (r.ok || r.rang === 1 && Object.keys(e.resultat.resultats).length > 1)) { confettis(r.pile || r.rapide ? 34 : 24); if (e.resultat.epreuve || COLLECTIF.has(e.manche.type) || e.resultat.nombre) sons.S.bon(r.pile || r.rapide || r.gros); } else if (r && !r.tomate && r.choix >= 0 && !(e.resultat.nombre && r.gain)) { sursaut(ecran); if (!r.rate && !e.resultat.court) sons.S.faux(); } }
  if (e.phase === 'final' && e.final) { const f = e.final.classement.find((x) => x.id === pid); if (f && f.rang === 1) for (const t of [0, 500, 1000, 1700]) setTimeout(() => confettis(26, 22 + Math.random() * 26), t); if (f && f.rang === 1) sons.S.victoire(); }
  if (e.phase === 'boom' && e.boom && e.boom.victimeId === pid && !e.boom.protege) sursaut(ecran);
}

// la barre de temps avance toute seule (c'est la carte graphique qui s'en occupe) ; elle rougit au dernier quart
function lancerBarres() {
  for (const i of document.querySelectorAll('#vue .barre i')) {
    const fin = Number(i.dataset.fin), d = Number(i.dataset.duree), k = fin + '|' + d; if (i._cle === k || !(d > 0)) continue; i._cle = k; if (i._anim) i._anim.cancel(); const reste = fin - maintenant();
    if (i.animate) { i._anim = i.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: d, fill: 'both' }); i._anim.currentTime = d - reste; }
    clearTimeout(i._rouge); const rougir = () => { if (i._cle === k) i.style.background = 'var(--klaxon)'; }; i.style.background = ''; if (reste < d * 0.25) rougir(); else i._rouge = setTimeout(rougir, reste - d * 0.25);
  }
}

// ---------------------------------------------------------------- liaison avec le PC du jeu
let ouverture = 0, perteVue = 0;
/** les réponses s'allument à l'instant exact où elles s'ouvrent, pas un quart de seconde après */
function ouvrirAlHeure() {
  clearTimeout(ouverture); const q = etat && !etat.pause && etat.phase === 'question' && etat.question, d = q ? q.ouvreA - maintenant() : 0; if (!(d > 0 && d < 90000)) return;
  ouverture = setTimeout(() => { rendre(); const moi = etat && etat.joueurs.find((x) => x.id === pid), m = etat && etat.manche; if (moi && m && etat.phase === 'question' && !moi.elimine && !moi.verrou && !(moi.gel > maintenant()) && (m.type !== 'roquette' || etat.porteurId === pid)) sons.S.ouvre(); }, d + 3);
}
/** la liaison a lâché : on le dit sans affoler, et on explique quoi faire si ça dure */
function coupure(oui) {
  const z = $('#hors-ligne'); clearTimeout(perteVue); clearTimeout(z._long); if (!oui) { const la = !z.hidden && z.classList.contains('long'); z.hidden = true; z.classList.remove('long'); if (la) { toast('De retour dans la partie.'); sons.S.retour(); } return; }
  if ($('#jeu').hidden) return; sons.arreterMeche(); perteVue = setTimeout(() => { z.hidden = false; z._long = setTimeout(() => { z.classList.add('long'); sons.sentir([[60, 0.8], [80, 0], [60, 0.8]]); }, 2600); }, 600);
}
/** une tomate s'écrase sur l'écran du téléphone, et dégouline */
function eclabousser() {
  flash('flash-faux'); sons.S.splash(); const P = Array.from({ length: 26 }, (_, i) => { const a = i / 26 * Math.PI * 2, r = (i % 2 ? 92 : 128 + Math.random() * 70) * (0.86 + Math.random() * 0.3); return [200 + Math.cos(a) * r, 210 + Math.sin(a) * r * 0.94]; });
  const trace = P.map((p, i) => { const q = P[(i + 1) % P.length]; return (i ? '' : `M${((P[P.length - 1][0] + p[0]) / 2).toFixed(0)} ${((P[P.length - 1][1] + p[1]) / 2).toFixed(0)}`) + `Q${p[0].toFixed(0)} ${p[1].toFixed(0)} ${((p[0] + q[0]) / 2).toFixed(0)} ${((p[1] + q[1]) / 2).toFixed(0)}`; }).join('') + 'Z';
  const goutte = (x, h, l, i) => `<g style="--r:${0.09 * i}s;--h:${-h * 0.93}px"><rect x="${x - l}" y="226" width="${l * 2}" height="${h}" rx="${l}"/><circle cx="${x}" cy="${226 + h - l}" r="${(l * 1.62).toFixed(1)}"/></g>`;
  const graine = (_, i) => { const a = i * 2.4 + trace.length, r = 26 + 11.5 * i; return `<ellipse cx="${(200 + Math.cos(a) * r).toFixed(0)}" cy="${(206 + Math.sin(a) * r * 0.9).toFixed(0)}" rx="5.4" ry="8.6" transform="rotate(${(a * 57.3 % 180).toFixed(0)} ${(200 + Math.cos(a) * r).toFixed(0)} ${(206 + Math.sin(a) * r * 0.9).toFixed(0)})"/>`; };
  const d = document.createElement('div'); d.className = 'tache'; d.setAttribute('aria-hidden', 'true'); d.innerHTML = `<svg viewBox="0 0 400 640"><defs><radialGradient id="pulpe" cx=".42" cy=".36" r=".72"><stop offset="0" stop-color="#F4492F"/><stop offset=".5" stop-color="#DD2812"/><stop offset="1" stop-color="#AE1405"/></radialGradient></defs><g class="coulures">${[[126, 212, 8], [168, 318, 12], [214, 176, 6], [246, 268, 10], [292, 196, 7]].map(([x, h, l], i) => goutte(x, h, l, i)).join('')}</g><path class="pulpe" d="${trace}"/><g class="chair"><ellipse cx="236" cy="236" rx="52" ry="34" transform="rotate(-18 236 236)"/><ellipse cx="156" cy="244" rx="36" ry="24" transform="rotate(24 156 244)"/><ellipse cx="216" cy="152" rx="40" ry="22" transform="rotate(12 216 152)"/></g><g class="gouttes">${Array.from({ length: 11 }, () => `<circle cx="${(30 + Math.random() * 340).toFixed(0)}" cy="${(30 + Math.random() * 360).toFixed(0)}" r="${(4 + Math.random() * 11).toFixed(0)}"/>`).join('')}</g><g class="graines">${Array.from({ length: 8 }, graine).join('')}</g><path class="reflet" d="M118 168c10-34 38-54 70-58-20 14-38 32-48 60-6 14-26 14-22-2z"/></svg>`;
  document.body.appendChild(d); setTimeout(() => d.remove(), 3200);
}

/** un gros lot : la boîte est vide, puis l'alarme, puis il est là. En secondes depuis l'ouverture. */
const finGros = (x) => 6.4 + ((D.arrivees || {})[x.gros.arrivee] || 5);
function vueGros(c, x, t, mien) {
  const qui = c.id && etat.joueurs.find((j) => j.id === c.id), nom = qui ? esc(qui.nom) : 'Quelqu\'un';
  if (t < 1500) return `<p class="grand">${mien ? 'Regarde la télé !' : nom + ' ouvre son cadeau'}</p>`;
  if (t < 3400) return `<p class="grand jaune">Elle est vide ?!</p><p class="note">Pas normal, ça.</p>`;
  if (t < finGros(x) * 1000 + 900) return `<div class="alerte-lot"><i></i><b>Attention</b><p>Ça ne rentrait pas dans la boîte. Regarde la télé !</p><i></i></div>${ALLER.replace('Regarder le plateau', 'Le voir arriver d\'ici')}`;
  return `<div class="gain gros" style="--r:${D.raretes.gros.c}"><img src="/visuels/r/${x.id}.webp" alt=""><span class="rarete">${D.raretes.gros.nom}</span><p class="grand">${esc(x.nom)}</p><p class="note">${esc(x.texte)}</p></div><p class="note">${mien ? 'Rangé dans ta collection.' : `Gagné par ${nom}.`}</p>`;
}

/** les effets de la partie : ce que ce téléphone doit faire entendre et sentir, au moment où la télé le montre */
function reagir(f) {
  if (!etat) return; const S = sons.S, V = etat.vitesse || 1, moi = (id) => id === pid, plus = (ms, fn) => setTimeout(fn, ms / V);
  const nomDe = (id) => { const j = etat.joueurs.find((x) => x.id === id); return j ? j.nom : 'Quelqu\'un'; };
  const nomAtout = (id) => (D.atouts[id] ? D.atouts[id].nom : 'un atout');
  switch (f.type) {
    case 'tele': sons.signal(f.quoi + (f.id ? ':' + f.id : '')); break;                                                          // la télé dit : maintenant
    case 'cede': $('#hors-ligne').hidden = true; toast('Le jeu redémarre sur le PC.'); break;
    case 'depart': if (!moi(f.id)) toast(`${nomDe(f.id)} a perdu la connexion.`); break;
    case 'retour': if (!moi(f.id)) toast(`${nomDe(f.id)} est de retour.`); break;
    case 'presente': if (moi(f.id)) { presente = true; S.entre(); vibrer([60, 50, 160]); confettis(18); rendre(); plus(2600, () => { presente = false; rendre(); }); } break;
    case 'buzz': if (moi(f.id)) S.aToi(); break;
    case 'nouvelAn': S.petards(); toast(`Bonne année ${f.an} !`); confettis(); break;
    case 'cadeau': {
      const lot = D.recompenses.find((x) => x.id === f.objet); if (lot && lot.gros) {                                            // trop gros pour la boîte : elle est vide, l'alarme sonne, et il arrive
        if (moi(f.id)) { S.roulement(); sons.quand('ouverture', 900 / V, () => S.vide()); }
        sons.quand('alarme', 3400 / V, S.alarme); sons.quand('lot', finGros(lot) * 1000 / V, () => { S.impact(); if (moi(f.id)) { plus(650, S.cadeau); if (etat && etat.cadeau && etat.cadeau.tresor) coffre.ajouter(etat.cadeau.tresor); } rendre(); }, 1600); break;
      }
      if (moi(f.id)) { S.roulement(); sons.quand('ouverture', 900 / V, () => { S.cadeau(); if (etat && etat.cadeau && etat.cadeau.tresor) coffre.ajouter(etat.cadeau.tresor); }); } break;
    }
    case 'bon': if (moi(f.id)) { flash('flash-bon'); S.bon(); } break;
    case 'faux': if (moi(f.id)) { flash('flash-faux'); S.faux(); } break;
    case 'autoTomate': if (moi(f.id)) { S.faux(); sons.quand('splash:' + pid, 880 / V, eclabousser); } break;
    case 'tomate': {
      if (moi(f.de)) { S.arme(); plus(950, S.part); }
      if (moi(f.a)) { toast(`Attention, ${nomDe(f.de)} vise…`); plus(950, () => S.approche(0.70 / V)); }
      if (f.miroir) { if (moi(f.a)) sons.quand('rebond:' + pid, 1670 / V, () => { S.miroir(); toast(`Ton miroir renvoie la tomate à ${nomDe(f.de)} !`); }); if (moi(f.de)) { enVol = f; plus(1700, () => S.approche(0.80 / V)); sons.quand('splash:' + pid, 2520 / V, () => { enVol = null; eclabousser(); rendre(); }); } }
      else if (moi(f.a)) { if (!f.protege) enVol = f; sons.quand('splash:' + pid, 1670 / V, () => { enVol = null; if (f.protege) { S.carapace(); toast(`Ta carapace arrête la tomate de ${nomDe(f.de)}.`); } else eclabousser(); rendre(); }); }
      break;
    }
    case 'miroir': if (f.atout === 'roquette' || f.atout) { if (moi(f.id)) { S.miroir(); toast(`Ton miroir renvoie tout à ${nomDe(f.de)}.`); } else if (moi(f.de)) { S.attaque(); toast(`${nomDe(f.id)} avait un miroir : ça te revient !`); } } break;
    case 'roquetteVers':
      if (moi(f.de)) S.part(); if (moi(f.par || f.a)) plus(560, () => S.approche(0.68 / V));
      if (f.par && moi(f.a)) plus(1950, () => S.approche(0.65 / V)); if (moi(f.a)) plus(f.par ? 2600 : 1250, () => S.attaque()); break;
    case 'pret': if (!moi(f.id) && f.oui) S.glisse(); if (f.tous && etat.joueurs.length > 1) { toast('Tout le monde est prêt !'); if (etat.meneurId === pid) { S.aToi(); vibrer([40, 60, 120]); } } break;
    case 'refus': if (f.e) toast(f.e); break;
    case 'sauve': if (moi(f.id)) { S.attaque(); toast('Dernière chance : tu repars avec 10 d\'énergie.'); } else toast(`${nomDe(f.id)} sauve sa peau, une seule fois.`); break;
    case 'recharge': if (f.ids.includes(pid)) { S.atout(); } break;
    case 'boom': sons.arreterMeche(); if (moi(f.id) && f.protege) S.carapace(); else S.boum(moi(f.id)); break;
    case 'elimine': if (moi(f.id)) plus(400, S.elimine); break;
    case 'enleve': epreuves.enlever(f, moi(f.id)); break;
    case 'chance': if (moi(f.id)) { envoi = null; S.atout(); toast('Deuxième service : rejoue !'); rendre(); } break;
    case 'atout':
      if (moi(f.a)) { if (f.atout === 'gel') S.gel(); else S.attaque(); toast(`${nomDe(f.de)} t'envoie : ${nomAtout(f.atout)}.`); }
      else if (moi(f.de)) { S.atout(); toast(`${nomAtout(f.atout)} : c'est lancé.`); } break;
    case 'bouclier': if (moi(f.id)) { S.carapace(); toast(`Ta carapace bloque ${nomAtout(f.atout)} de ${nomDe(f.de)}.`); } else if (moi(f.de)) toast(`${nomDe(f.id)} avait une carapace : atout bloqué.`); break;
    default: break;
  }
}
/** les sons qui suivent la partie, écran après écran */
function suivreSons(p, e) {
  const S = sons.S, m = e.manche, neuf = !p || p.phase !== e.phase || (e.question && (!p.question || p.question.uid !== e.question.uid)); if (!e.joueurs.some((j) => j.id === pid)) { sons.arreterMeche(); return; }
  if (p && !!p.pause !== !!e.pause) { if (e.pause) S.pause(); } if (m && m.type === 'roquette' && e.porteurId === pid && !e.pause && ['question'].includes(e.phase)) sons.allumerMeche(); else sons.arreterMeche();
  if (!neuf || !p) return;
  if (e.phase === 'annonceManche') S.manche(); if (e.phase === 'choixTheme' && e.choisisseurId === pid) S.aToi(); if (e.phase === 'cible' && e.cible && e.cible.id === pid) S.viser(); if (e.phase === 'mise') S.glisse();
}
// le cœur bat dans la main pendant les dernières secondes, tant qu'on n'a pas répondu ; et la reprise se compte
let battementA = 0, compteVu = 0, departVu = 0;
function rythme() {
  const e = etat; if (!e || document.hidden) return; if (e.depart) { const k = Math.ceil((e.depart.finA - liaison.maintenant()) / 1000 * (e.vitesse || 1)); if (k > 0 && k <= 3 && k !== departVu) { departVu = k; sons.S.compte(k); } } else departVu = 0; if (e.pause) { if (e.pause.finA) { const k = Math.ceil((e.pause.finA - liaison.heure()) / 1000 * (e.vitesse || 1)); if (k > 0 && k <= 3 && k !== compteVu) { compteVu = k; sons.S.compte(k); } } return; } if (compteVu) { compteVu = 0; sons.S.compte(0); }
  const q = e.phase === 'question' && e.question, m = e.manche; if (!q || !m || maintenant() < q.ouvreA) return; const moi = e.joueurs.find((j) => j.id === pid), reste = (q.finA - maintenant()) * (e.vitesse || 1); if (!moi || moi.elimine || moi.verrou || e.repondu[pid] || (envoi && envoi.uid === q.uid) || m.type === 'roquette' || (q.epreuve && ['ballon', 'dessin', 'feu', 'pile', 'derby', 'baratin', 'soucoupe'].includes(q.epreuve.type)) || moi.gel > maintenant()) return;
  if (reste < 5300 && reste > 250) { const n = performance.now(); if (n - battementA > 560 + reste * 0.075) { battementA = n; sons.S.coeur(1 - reste / 5300); } }
}

// ---------------------------------------------------------------- le menu de la partie, et comment faire venir quelqu'un
function menu() {
  const e = etat, chef = e && e.meneurId === pid, enJeu = e && !['accueil', 'final'].includes(e.phase), f = $('#feuille'); f.className = ''; delete f.dataset.places;
  f.innerHTML = `<div class="carte"><h2>La partie</h2>${enJeu && !e.pause ? (chef ? '<button class="bouton" data-a="pause">Mettre le jeu en pause</button>' : '<p>Besoin d\'une pause ? Le meneur peut l\'arrêter depuis son téléphone, ou la touche P sur le PC.</p>') : ''}<button class="bouton discret" data-a="inviter">Faire venir quelqu'un</button><button class="bascule" data-a="sons" role="switch" aria-checked="${!sons.coupe}"><span><b>Sons sur ce téléphone</b><small>Ils suivent la partie. Monte le volume.</small></span><i></i></button><button class="bouton discret" data-a="fermer">Fermer</button></div>`; f.hidden = false;
}
function inviter() {
  const code = codeDe(location.origin), site = nomDuSite(info.site), lien = code && site ? info.site + '#' + code.replace(/\D/g, '') : location.origin + '/m', f = $('#feuille'); f.className = ''; delete f.dataset.places; let app = false; try { app = !!(window.GuzAppli && window.GuzAppli.envoyer); } catch { app = false; }
  f.innerHTML = `<div class="carte"><h2>Faire venir quelqu'un</h2><p>Sur le même wifi que le PC du jeu. Il ouvre cette adresse${code && site ? ', puis tape le code' : ''} :</p>${code && site ? `<p class="adresse-site">${esc(site)}</p><p class="code-partie">${code}</p>` : `<p class="adresse-site">${esc(location.host)}/m</p>`}<p class="fin">${code && !site ? `Dans l'appli GUZ, le code ${code} marche aussi.` : "Dans l'appli GUZ, le même code marche aussi."}</p>${app ? `<button class="bouton" data-a="envoyer" data-v="${esc('Rejoins ma partie de GUZ : ' + lien)}">Envoyer le lien</button>` : `<button class="bouton" data-a="copier" data-v="${esc(lien)}">Copier le lien</button>`}<button class="bouton discret" data-a="fermer">Fermer</button></div>`; f.hidden = false;
}

// ---------------------------------------------------------------- gestes
// pendant la partie, ces touches partent dès que le doigt se pose ; ailleurs, la page peut défiler : elles attendent qu'il se lève
const TOUT_DE_SUITE = new Set(['repondre', 'buzz', 'cibler', 'miser', 'estimer', 'danse', 'moins', 'plus', 'ouvrir-cadeau']);
const nonNon = (el) => rejouer(el, [0, -5, 5, -3, 0].map((x) => ({ transform: `translateX(${x}px)` })), 240);
creerToucher({ agir, onde, direct: (el) => TOUT_DE_SUITE.has(el.dataset.a) && document.body.classList.contains('fixe') && $('#feuille').hidden });
async function agir(el, appui) {
  const a = el.dataset.a;
  switch (a) {
    case 'perso': choisirPerso(el.dataset.id); majFiche(); majApercu(true); break;
    case 'mode': changerMode(el.dataset.m); break;
    case 'hasard': atelier.hasard(); if (cabine) cabine.tour = 0; if (!$('#creation').classList.contains('plein')) poserVue(vueAtelier = 'corps'); vibrer(20); break;
    case 'grand': voirEnGrand(!$('#creation').classList.contains('plein')); vibrer(12); break;
    case 'reprendre': { const x = collection[Number(el.dataset.i)]; if (!x) break; const im = await dessinDe(x.dessin); atelier.ouvrir(x.creation, im); changerMode('atelier'); break; }
    case 'prenom': { const v = $('#nom2').value.replace(/\s+/g, ' ').trim(); if (!v) { $('#nom2').focus(); break; } $('#nom').value = v; fermerFeuille(); entrer(); break; }
    case 'perso-prec': changerPerso(-1); break;
    case 'perso-suiv': changerPerso(1); break;
    case 'couleur': profil.couleur = Number(el.dataset.i); profil.libre = couleurChoisie = true; majFiche(); majApercu(false); break;
    case 'motif': profil.motif = Number(el.dataset.i); majFiche(); majApercu(false); break;
    case 'entrer': entrer(); break;
    case 'modifier': {
      const moi = etat && etat.joueurs.find((j) => j.id === pid);
      if (moi) profil = { nom: moi.nom, perso: moi.perso, couleur: moi.couleur, motif: moi.motif, libre: couleurChoisie, creation: moi.creation, buzzer: moi.buzzer, atoutId: profil.atoutId };
      edition = true; montrer('creation'); act('tenue', { oui: true }, true); break;
    }
    case 'nb': act('reglage', { nb: Number(el.dataset.nb) }); vibrer(14); break;
    case 'nb-moins': case 'nb-plus': { if (el.getAttribute('aria-disabled') === 'true') { nonNon(el); break; } const nb = Math.max(1, Math.min(15, (etat.reglages.nb || 5) + (a === 'nb-plus' ? 1 : -1))); etat.reglages.nb = nb; rendre(); act('reglage', { nb }); vibrer(12); break; }
    case 'place': { el.disabled = true; const r = await act('rejoindre', { place: el.dataset.id, code: coffre.code }); if (r.ok) { sinstaller(r); toast('Content de te revoir !'); } else { el.disabled = false; guetterPlaces(); } break; }
    case 'nouveau': for (const b of document.querySelectorAll('#feuille [data-a="place"]')) refusees.add(b.dataset.id); fermerFeuille(); break;
    case 'autre-moi': fermerFeuille(); entrer(true); break;
    case 'regard': ouvrirRegard(); break;
    case 'regard-fermer': fermerRegard(); vibrer(10); break;
    case 'menu': menu(); break;
    case 'pause': fermerFeuille(); act('pause'); vibrer(40); break;
    case 'relancer': act('reprendre'); vibrer(40); break;
    case 'inviter': inviter(); break;
    case 'copier': { const v = el.dataset.v, x = document.createElement('textarea'); let fait = false; try { if (navigator.clipboard && isSecureContext) { await navigator.clipboard.writeText(v); fait = true; } } catch { /* on passe à l'ancienne méthode */ } if (!fait) { x.value = v; x.style.cssText = 'position:fixed;opacity:0;top:0'; document.body.append(x); x.focus(); x.select(); try { fait = document.execCommand('copy'); } catch { fait = false; } x.remove(); } toast(fait ? 'Lien copié. Colle-le dans un message.' : 'La copie n\'a pas marché. Donne-lui le code.'); break; }
    case 'envoyer': try { window.GuzAppli.envoyer(el.dataset.v); } catch { toast('Donne-lui le code, ça marche aussi.'); } break;
    case 'sons': sons.couper(!sons.coupe); if (!sons.coupe) setTimeout(() => sons.S.choisi(), 60); menu(); break;
    case 'rebrancher': el.disabled = true; setTimeout(() => { el.disabled = false; }, 1500); liaison.brancher(); vibrer(20); break;
    case 'recharger': location.reload(); break;
    case 'aide': act('reglage', { aide: el.dataset.v === '1' }); break;
    case 'jeux': feuilleJeux(); break;
    case 'jeu': { const t = el.dataset.t, L = exclusDe(etat); vibrer(16); reglerJeux(L.includes(t) ? L.filter((x) => x !== t) : [...L, t]); break; }
    case 'jeux-tous': vibrer(16); reglerJeux([]); break;
    case 'passer': act('passer'); break;
    case 'lancer': { if (etat && salle.attendus(etat).length) { const f = $('#feuille'); f.className = ''; f.innerHTML = salle.feuilleLancer(etat); f.hidden = false; vibrer(20); break; } act('lancer'); break; }
    case 'theme': if (!etat || etat.phase !== 'choixTheme') break; sons.S.choisi(); $('#vue').classList.add('theme-pris'); act('theme', { themeId: vise }).then((r) => { if (!r.ok) $('#vue').classList.remove('theme-pris'); }); break;
    case 'theme-voir': if (el.dataset.id !== vise) { vise = el.dataset.id; majAffiches('doux'); } else if (el.classList.contains('affiche-theme')) sons.S.glisse(); break;
    case 'theme-hasard': { const L = [...document.querySelectorAll('.affiches > :not(:has(.joue))')].map((x) => x.dataset.id); if (L.length > 1) { let n; do n = L[Math.floor(Math.random() * L.length)]; while (n === vise); vise = n; vibrer([10, 40, 10, 40, 20]); majAffiches('doux'); } break; }
    case 'buzz': {
      const q = etat && etat.phase === 'question' && etat.question, moi = q && etat.joueurs.find((j) => j.id === pid); if (!q) break;
      if (moi.verrou || maintenant() < q.ouvreA) { sons.S.refus(); nonNon(el); break; }
      act('buzz'); sons.S.enfonce(); setTimeout(() => sons.S.buzzer(monBuzzer()), 20); const z = el.closest('.zone-buzz'); if (z) { const i = z.classList.contains('parti') ? 'parti-b' : 'parti'; z.classList.remove('parti', 'parti-b'); z.classList.add(i); } break;
    }
    case 'buzzers': coffre.grille($('#feuille')); break;
    case 'buzzer': choisirBuzzer(el.dataset.id); document.querySelectorAll('.grille-buzzers button').forEach((b) => b.setAttribute('aria-pressed', b === el)); break;
    case 'buzzer-prec': choisirBuzzer(coffre.voisin(-1)); break;
    case 'buzzer-suiv': choisirBuzzer(coffre.voisin(1)); break;
    case 'essai-buzzer': coffre.jouerBuzzer(monBuzzer()); vibrer(40); break;
    case 'danse': act('danse', { danse: el.dataset.id }, true, { patient: false }); sons.S.danse(); rejouer(el.querySelector('i'), [{ transform: 'scale(.84)' }, { transform: 'scale(1.12)', offset: 0.45 }, { transform: 'none' }], 340); break;
    case 'collection': coffre.ouvrir(); break;
    case 'ouvrir-cadeau': vibrer([30, 30, 80]); el.classList.add('ouverte'); act('ouvrirCadeau', { n: Number(el.dataset.n) || 0 }); break;
    case 'moins': case 'plus': {                          // on garde le doigt dessus : ça continue, de plus en plus vite
      const s = a === 'plus' ? 1 : -1; decaler(s); if (appui && !appui.fin) { let n = 0, m = setTimeout(function suite() { n++; decaler(s * (n > 45 ? 10 : n > 18 ? 3 : 1)); m = setTimeout(suite, 60); }, 380); appui.fin = () => clearTimeout(m); } break;
    }
    case 'miser': { if (el.getAttribute('aria-disabled') === 'true') { nonNon(el); break; } const v = el.dataset.v; pari = { v }; sons.S.jeton(v === 'tapis'); const r = await act('miser', { mise: v === 'tapis' ? v : Number(v) }); if (!r.ok) pari = null; break; }
    case 'estimer': {
      const q = etat && etat.question; if (!q || !curseur || etat.repondu[pid] || (envoi && envoi.uid === q.uid)) break; if (maintenant() < q.ouvreA || !curseur.touche) { vibrer(12); nonNon(el); break; }
      envoi = { uid: q.uid, choix: -1 }; const r_ = act('estimer', { valeur: curseur.v }); sons.S.choisi(); setTimeout(() => sons.S.buzzer(monBuzzer(), true), 30); rendre(); const r = await r_; if (!r.ok) { envoi = null; rendre(); } break;
    }
    case 'cibler': if (appui && performance.now() - ecranDepuis < 260) break; act('cibler', { cibleId: el.dataset.id }); sons.S.choisi(); break;
    case 'rejouer': act('rejouer'); break;
    case 'repondre': {
      const q = etat && etat.question, choix = Number(el.dataset.choix); if (!q) break;
      const collectif = etat.manche && COLLECTIF.has(etat.manche.type) && etat.phase === 'question', deja = etat.repondu[pid] || (envoi && envoi.uid === q.uid); if (collectif && deja) break;
      // il vient de buzzer et martèle encore : ce doigt-là ne choisit pas une réponse
      if (etat.phase === 'reponseBuzz' && appui && performance.now() - ecranDepuis < 320) break;
      if (etat.phase === 'question' && maintenant() < q.ouvreA) { sons.S.refus(); nonNon(el); break; }
      const reponse = act('repondre', { choix }); sons.S.touche(choix); if (collectif) { setTimeout(() => sons.S.buzzer(monBuzzer(), true), 30); envoi = { uid: q.uid, choix }; rendre(); }      // la réponse part d'abord, l'écran suit
      const r = await reponse; if (collectif && (!r.ok || r.rejoue)) { envoi = null; rendre(); }
      break;
    }
    case 'atout': { const moi = etat && etat.joueurs.find((j) => j.id === pid); if (moi) ouvrirFeuille(etat, moi, el.dataset.cible); break; }
    case 'garder': vibrer(14); act('garder'); break;
    case 'atouts': { const moi = etat && etat.joueurs.find((j) => j.id === pid); if (!moi) break; const f = $('#feuille'); f.className = ''; f.innerHTML = salle.feuilleAtouts(moi); f.hidden = false; f.dataset.jeux = '1'; break; }
    case 'atout-choisi': { const id = el.dataset.id, moi = etat && etat.joueurs.find((j) => j.id === pid); if (!moi) break; moi.atoutId = id; document.querySelectorAll('.liste-atouts button').forEach((b) => b.setAttribute('aria-pressed', b === el)); sons.S.choisi(); profil.atoutId = id; const g = lireJSON('guz-profil', {}); g.atoutId = id; mem.ecrire('guz-profil', JSON.stringify(g)); act('choisirAtout', { id }); rendre(); break; }
    case 'pret': { const moi = etat && etat.joueurs.find((j) => j.id === pid); if (!moi) break; const oui = !moi.pret; moi.pret = oui; if (oui) { sons.S.choisi(); confettis(14); } else vibrer(16); rendre(); act('pret', { oui }); break; }
    case 'lancer-force': fermerFeuille(); act('lancer', { force: true }); break;
    case 'essais': { const f = $('#feuille'); f.className = ''; f.innerHTML = salle.feuilleEssais(); f.hidden = false; f.dataset.jeux = '1'; break; }
    case 'essai': vibrer(16); sons.S.glisse(); ouvrirEssai(el.dataset.t); break;
    case 'essai-encore': vibrer(12); envoi = null; essai.recommencer(); poserEssai(); break;
    case 'essai-fin': vibrer(12); fermerEssai(); rendre(); break;
    case 'atout-go': fermerFeuille(); act('atout', { cibleId: el.dataset.id || null }); break;
    case 'fermer': fermerFeuille(); break;
    default: break;
  }
}
creerClavier({ vibrer, valider: (c) => { if (c.id === 'nom2') $('[data-a="prenom"]').click(); if (c.id === 'baratin') $('[data-p="baratiner"]').click(); } });
$('#feuille').addEventListener('click', (ev) => { if (ev.target.id === 'feuille' && !$('#nom2')) fermerFeuille(); });
document.addEventListener('keydown', (ev) => { if (ev.key !== 'Enter' || !ev.target.matches('#nom, #nom2')) return; ev.preventDefault(); if (ev.target.id === 'nom2') $('[data-a="prenom"]').click(); else ev.target.blur(); });

// ---------------------------------------------------------------- démarrage
$('[data-a="hasard"]').innerHTML = nu('banco'); $('[data-a="grand"]').innerHTML = nu('agrandir');
$('.fleche.gauche').innerHTML = nu('gauche'); $('.fleche.droite').innerHTML = nu('droite'); $('#gel-icone').innerHTML = ic('gel');
setInterval(() => { if (!document.hidden) { rendre(); rythme(); } }, 200); addEventListener('resize', () => { if (!$('#jeu').hidden) caler(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && pid && !$('#jeu').hidden) { veiller(); rendre(); } });
// on passe du navigateur à l'appli : la collection et la partie suivent
if (window.GuzAppli) { const q = new URLSearchParams(location.search), c = q.get('code'), p = q.get('pid'); if (c && c !== coffre.code) { const r = await act('profilJoueur', { code: c, restaurer: true }, true); if (r.ok) { coffre.garder(r.profil); toast('Ta collection est dans l\'appli.'); } } if (p && !pid) { pid = p; mem.ecrire('guz-pid', p); } }
// le bouton retour du téléphone, dans l'appli : il ferme ce qui est ouvert, et demande deux fois avant de quitter la partie
let dernierRetour = 0;
window.surRetour = () => { if (regardVoulu && $('#regard').classList.contains('la')) { fermerRegard(); return true; } const v = $('.vitrine [data-c="retour"]'), c = $('#coffre:not([hidden]) [data-c="fermer"]'); if (v) v.click(); else if (c) c.click(); else if (!$('#feuille').hidden) fermerFeuille(); else if (etat && Date.now() - dernierRetour > 2600) { dernierRetour = Date.now(); toast(window.GuzAppli ? 'Encore une fois retour pour revoir ta collection.' : 'Encore une fois retour pour quitter la partie.'); } else return false; return true; };
// dans le navigateur aussi : un doigt parti du bord de l'écran ne fait plus quitter la page par accident
if (!window.GuzAppli) { let garde = false; const garder = () => { if (!garde) { garde = true; history.pushState({ guz: 1 }, ''); } }; addEventListener('pointerup', garder); addEventListener('popstate', () => { if (!garde) return; garde = false; if (window.surRetour()) garder(); else history.back(); }); }
if (DEMO) { $('#creation').hidden = true; $('#jeu').hidden = false; document.body.classList.add('en-jeu', 'demo'); teindreFond(); const { creerDoigt } = await import('/m/doigt.js'); window.guzDemo = { ...creerDoigt(), poser(e, id) { if (!e) return; if (envoi && (!e.question || e.question.uid !== envoi.uid)) envoi = null; pid = id; etat = e; rendre(); ouvrirAlHeure(); } }; }
else if (pid) {
  const r = await act('rejoindre', { code: coffre.code, tresors: coffre.tresors, prete: mem.lire('guz-prete') === '1' || undefined }, true);
  // le PC ne répond pas encore : on garde sa place en tête, et on insiste
  if (r.ok || r.perdu) { if (r.profil) coffre.garder(r.profil); liaison.brancher(); montrer('jeu'); veiller(); if (r.perdu) coupure(true); }
  else { pid = null; mem.ecrire('guz-pid', null); montrer('creation'); }
} else montrer('creation');
window.guzCabine = () => cabine; window.guzPret = true;

if (location.hash === '#collection') coffre.ouvrir();
