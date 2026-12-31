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
const VISEUR = '<svg class="viseur" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="31"/><path d="M50 4v24M50 72v24M4 50h24M72 50h24"/></svg>';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/ ([?!:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mem = {
  // dans l'appli Android, tout est gardé par l'appli elle-même ; sinon par le navigateur
  lire(k) { try { if (window.GuzAppli) { const v = window.GuzAppli.lire(k); if (v) return v; } return localStorage.getItem(k); } catch { return null; } },
  ecrire(k, v) { try { if (window.GuzAppli) window.GuzAppli.ecrire(k, v == null ? '' : String(v)); } catch { /* ancien téléphone */ } try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* stockage indisponible */ } },
};
const D = await (await fetch('/commun/persos.json')).json();
const info = await fetch('/api/info').then((r) => r.json()).catch(() => ({ saison: 'aucune' }));

const LETTRES = 'ABCD';
const NOMS = { chrono: 'Le Chrono', roquette: 'La Roquette', tomates: 'Les Tomates', battle: 'La Battle finale', vraifaux: 'Vrai ou Faux', image: 'L\'Image mystère', nombre: 'Le Juste Nombre', mise: 'Les Enchères', ballon: 'Ça va péter', echo: 'L\'Écho', dessin: 'Le Gribouillage', quidenous: 'Qui de nous ?' };
const COLLECTIF = new Set(['chrono', 'battle', 'vraifaux', 'image', 'mise', 'dessin', 'quidenous']);
const REGLES = {
  chrono: 'Tout le monde répond. Plus tu es rapide, plus tu marques.',
  roquette: 'Si elle est sur toi, réponds juste pour la renvoyer. Quand elle explose, son porteur perd 300 points.',
  tomates: 'Buzze le premier. Bonne réponse : tu arroses qui tu veux.',
  battle: 'Tes points deviennent ton énergie. Chaque erreur en coûte. Le dernier debout gagne.',
  vraifaux: 'Vrai ou faux ? Réponds vite. Une erreur coûte 100 points.',
  image: 'L\'image devient nette petit à petit. Réponds tôt pour marquer plus.',
  nombre: 'Règle ton nombre et valide. Les plus proches marquent, avec un bonus si tu tombes pile.',
  mise: 'Mise avant de voir la question. Bonne réponse, tu gagnes ta mise. Sinon, tu la perds.',
  ballon: 'Tapote pour gonfler ton ballon. Le plus gros gagne. S\'il éclate, tu n\'as rien.',
  echo: 'Regarde les couleurs s\'allumer, retiens l\'ordre, et refais-le ici.',
  dessin: 'Un joueur dessine avec le doigt. Les autres devinent, le plus vite possible.',
  quidenous: 'Vote pour l\'un de vous. Si tu votes comme la majorité, tu gagnes 300 points.',
};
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
  buzzer: D.buzzers.some((b) => b.id === profil.buzzer) ? profil.buzzer : 'classique',
};
let couleurChoisie = profil.couleur >= 0 && !!profil.libre;   // true si le joueur a changé la couleur du perso lui-même
if (!couleurChoisie) profil.couleur = D.persos.find((p) => p.id === profil.perso).couleur;
// personnage sur mesure : la création en cours, et la petite collection gardée sur ce téléphone
const lireJSON = (k, d) => { try { return JSON.parse(mem.lire(k)) || d; } catch { return d; } };
let mode = profil0.creation ? 'atelier' : 'casting', collection = lireJSON('guz-mes-persos', []);
if (!Array.isArray(collection)) collection = [];
let etat = null, decalage = 0, flux = null, edition = false, envoi = null;
const maintenant = () => Date.now() + decalage;

// ---------------------------------------------------------------- petits outils
let minuterieToast = null;
function toast(texte) {
  const t = $('#toast');
  t.textContent = texte;
  t.classList.add('vu');
  clearTimeout(minuterieToast);
  minuterieToast = setTimeout(() => t.classList.remove('vu'), 2600);
}
function vibrer(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch { /* pas de vibreur */ } }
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
function majBuzzer() { const z = $('#mon-buzzer'); if (z) html(z, `<button class="apercu-buzzer" data-a="essai-buzzer" aria-label="Écouter">${dessinBuzzer(unBuzzer(D, profil.buzzer))}</button>` + coffre.carrousel(profil.buzzer)); }
const coffre = creerCoffre({ D, info, mem, act: (a, x) => act(a, x), toast: (t) => toast(t), monBuzzer, choisirBuzzer });

async function act(a, extra, silencieux) {
  try {
    const r = await fetch('/api/action', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ pid, a }, extra)) });
    const j = await r.json();
    if (!j.ok && j.e && !silencieux) toast(j.e);
    return j;
  } catch {
    if (!silencieux) toast('Le PC du jeu ne répond pas.');
    return { ok: false };
  }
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
function fermerFeuille() { const f = $('#feuille'); if (f.contains(document.activeElement)) document.activeElement.blur(); f.hidden = true; f.className = ''; }
async function entrer() {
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
  const envoyerPhotos = () => { if (photos) fetch('/api/images', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ pid }, photos)) }).catch(() => {}); };
  mem.ecrire('guz-profil', JSON.stringify(profil));
  if (edition) {
    const r = await act('profil', profil);
    if (r.ok) { envoyerPhotos(); edition = false; montrer('jeu'); rendre(); } else majFiche();
    return;
  }
  const r = await act('rejoindre', { nom: profil.nom, perso: profil.perso, couleur: profil.couleur, motif: profil.motif, creation: profil.creation, buzzer: profil.buzzer, code: coffre.code, tresors: coffre.tresors });
  if (!r.ok) { majFiche(); return; }
  pid = r.pid; coffre.garder(r.profil);
  envoyerPhotos();
  mem.ecrire('guz-pid', pid);
  brancher();
  montrer('jeu');
  veiller();
}

// ---------------------------------------------------------------- vues de la partie
const attente = (titre, texte) => `<p class="grand">${titre}</p>${texte ? `<p class="note">${texte}</p>` : ''}`;
// le personnage d'un joueur, du casting ou sur mesure
function ficheDe(j) {
  const p = D.persos.find((x) => x.id === j.perso) || D.persos[0], c = j.creation, a = D.atouts[c ? c.atout : p.atout];
  const im = (k) => (c && j.images.includes(k) ? `/creation/${j.id}/${k}?v=${j.cv}` : `/visuels/persos/${p.id}_${k}.webp`);
  const l = Object.assign({}, p.lignes); if (c && c.cri) { l.entre = [c.cri]; l.gagne = [c.cri]; }
  return { nom: c ? c.nom || j.nom : p.nom, lignes: l, atout: a, atoutNom: c ? a.nom : p.atoutNom, tete: im('tete'), carte: im('carte') };
}
// les thèmes proposés à la télé d'abord, puis tous les autres
function themesRanges(e) { const P = e.proposes || [], la = e.themes.filter((t) => P.includes(t.id)), reste = e.themes.filter((t) => !P.includes(t.id)); return [...la.filter((t) => !t.joue), ...reste.filter((t) => !t.joue), ...e.themes.filter((t) => t.joue)]; }
let vise = null, survole = null, minuterieSurvol = null;
const mini = (t) => (t.affiche ? t.affiche.replace('/a/', '/a/mini/') : t.image);
const afficheTheme = (t, classe = '', balise = 'button') => { const [a, b] = t.teintes || [t.couleur || '#8A4DFF', '#3F7BFF']; return `<${balise} class="affiche-theme ${classe}" data-cle="${esc(t.id)}" ${balise === 'button' ? `data-a="theme-voir" data-id="${esc(t.id)}"` : ''} style="--a:${esc(a)};--b:${esc(b)}"><img src="${esc(t.affiche || t.image)}" alt="" draggable="false" ${balise === 'button' ? 'loading="lazy"' : ''} decoding="async"><span class="sorte">${picto(t.emoji)}${compte(t)}</span>${t.joue ? '<span class="joue">Déjà joué</span>' : ''}<span class="bas"><b>${esc(t.nom)}</b><em>${esc(t.description || '')}</em></span></${balise}>`; };
/** l'affiche du milieu est celle qu'on regarde : elle s'allume, le fond prend ses couleurs, et la télé la montre à tout le monde */
function suivreAffiches(R) {
  let n = 0, X = null, W = 0; const mesurer = () => { W = R.clientWidth; X = [...R.children].map((x) => [x.dataset.id, x.offsetLeft + x.offsetWidth / 2]); };
  R.addEventListener('scroll', () => { if (n) return; n = requestAnimationFrame(() => { n = 0; if (!X || X.length !== R.children.length || W !== R.clientWidth) mesurer(); const c = R.scrollLeft + W / 2; let id = null, d = 1e9; for (const [k, x] of X) { const e = Math.abs(x - c); if (e < d) { d = e; id = k; } } if (id && id !== vise) { vise = id; vibrer(6); majAffiches(); } }); }, { passive: true });
}
let viseLa = null;
function majAffiches(glisse) {
  const R = $('.affiches'); if (!R) return; const M = $('.mini-themes'); if (!R._suivi) { R._suivi = true; suivreAffiches(R); viseLa = null; }
  if (viseLa !== vise) {
    viseLa = vise; for (const x of R.children) x.classList.toggle('visee', x.dataset.id === vise);
    for (const x of M.children) { const la = x.dataset.id === vise; if (la !== (x.getAttribute('aria-current') === 'true')) { x.setAttribute('aria-current', la); if (la) M.scrollTo({ left: x.offsetLeft - M.clientWidth / 2 + 27, behavior: 'smooth' }); } }
  }
  if (glisse) { const x = [...R.children].find((y) => y.dataset.id === vise); if (x) R.scrollTo({ left: x.offsetLeft + x.offsetWidth / 2 - R.clientWidth / 2, behavior: glisse === 'net' ? 'auto' : 'smooth' }); }
  teindreFond(); if (survole !== vise) { clearTimeout(minuterieSurvol); minuterieSurvol = setTimeout(() => { survole = vise; act('survol', { themeId: vise }, true); }, 180); }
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
const danses = (titre = 'Fais danser ton perso') => `<div class="danses"><p>${titre}</p><div>${D.danses.map((d) => `<button data-a="danse" data-id="${d.id}" style="--c:${d.c}" aria-label="${esc(d.nom)}"><i></i><span>${esc(d.nom)}</span></button>`).join('')}</div></div>`;
const epreuves = creerEpreuves({ flash: () => flash('flash-faux'), act: (a, x, s) => act(a, x, s), maintenant, vibrer, esc, nu, D, ficheDe, moiId: () => pid, toast, rendre: () => rendre(), html });
const PEUT_DANSER = new Set(['accueil', 'intro', 'aide', 'choixTheme', 'annonceManche', 'transfert', 'resultat', 'boom', 'scores', 'cadeau', 'final']);
function vue(e, moi) {
  const h = scene_(e, moi), q = e.question;
  const libre = e.phase === 'question' && q && (e.repondu[pid] || moi.verrou || moi.elimine), cible = e.phase === 'choixTheme' && e.choisisseurId === pid;
  if (cible || (e.phase === 'cadeau' && e.cadeau && e.cadeau.id === pid)) return h;
  if (e.phase === 'accueil') return h.replace('<div class="raccourcis">', danses() + '<div class="raccourcis">');
  return PEUT_DANSER.has(e.phase) || libre ? h + danses(libre ? 'En attendant, danse !' : 'Fais danser ton perso') : h;
}
// le Juste Nombre : le curseur garde sa place même quand l'écran se redessine
let curseur = null, pari = null;
const milieu = (n) => n.min + Math.round((n.max - n.min) / 2 / n.pas) * n.pas;
function poserCurseur() { const c = $('#curseur'), o = $('#mon-nombre'); if (!c || !curseur) return; if (document.activeElement !== c || Number(c.value) !== curseur.v) c.value = curseur.v; const t = nombreFr(curseur.v, curseur.n); if (o.textContent !== t) o.textContent = t; }
document.addEventListener('input', (ev) => { if (ev.target.id === 'curseur' && curseur) { curseur.v = Number(ev.target.value); poserCurseur(); } });
function decaler(s) { if (!curseur) return; const n = curseur.n; curseur.v = Math.max(n.min, Math.min(n.max, Number((curseur.v + s * n.pas).toFixed(4)))); vibrer(8); poserCurseur(); }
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
    case 'accueil': {
      const p = ficheDe(moi);
      const f = e.reglages.format;
      return `<img class="ma-carte" src="${p.carte}" alt=""><p class="grand jaune">Tu es sur le plateau</p>
        <p class="ma-replique">« ${esc(p.lignes.entre[pid.charCodeAt(0) % p.lignes.entre.length])} »</p>
        <p class="note">Tu joues <b>${esc(p.nom)}</b>. ${chef ? 'Tu es le meneur : c\'est toi qui lances la partie.' : 'Le meneur lance la partie quand tout le monde est là.'}</p>
        <div class="joueurs">${e.joueurs.map((j) => `<span><i style="background:${D.couleurs[j.couleur]}"></i>${esc(j.nom)}</span>`).join('')}</div>
        ${chef ? `<div class="format">
            <button data-a="format" data-f="complete" aria-pressed="${f === 'complete'}">Complète<small>5 manches, 25 min</small></button>
            <button data-a="format" data-f="express" aria-pressed="${f === 'express'}">Express<small>2 manches, 8 min</small></button>
            <button data-a="format" data-f="marathon" aria-pressed="${f === 'marathon'}">Marathon<small>8 manches, 45 min</small></button>
          </div>
          <button class="bascule" data-a="aide" data-v="${e.reglages.aide ? 0 : 1}" role="switch" aria-checked="${!!e.reglages.aide}"><span><b>Ève explique les règles</b><small>Une minute, au début de la partie</small></span><i></i></button>
          <button class="bouton gros rouge" data-a="lancer">Lancer la partie</button>` : ''}
        <div class="raccourcis"><button data-a="collection"><img src="/visuels/r/couronne.webp" alt=""><span><b>Ma collection</b><small>${coffre.combien()} sur ${D.recompenses.length}</small></span></button><button data-a="buzzers">${dessinBuzzer(unBuzzer(D, monBuzzer()), false)}<span><b>Mon buzzer</b><small>${esc(unBuzzer(D, monBuzzer()).nom)}</small></span></button></div>
        <button class="bouton discret" data-a="modifier">Changer de personnage ou de tenue</button>${coffre.lienAppli()}`;
    }
    case 'intro':
      return attente('C\'est parti !', 'Regarde la télé.');
    case 'aide': {
      const P = { bonjour: ['Ève explique tout', 'Regarde la télé, ça dure une minute.'], telephone: ['Ton téléphone, c\'est ton buzzer', 'La question est à la télé, les réponses sont ici.'], vitesse: ['Réponds vite', 'Plus tu es rapide, plus tu marques.'], atouts: [`Ton atout : ${esc(ficheDe(moi).atoutNom)}`, `${esc(ficheDe(moi).atout.desc)} Une seule fois par partie.`], programme: ['Au programme', 'Ève remontre la règle avant chaque manche.'], danse: ['Rien à faire ? Danse !', 'Les touches sont juste en dessous. Essaie.'], fin: ['À toi de jouer', ''] }[e.aide ? e.aide.page : 'bonjour'] || ['Regarde la télé', ''];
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
      return `<span class="etiquette">Manche ${e.mancheIndex + 1} sur ${e.manches.length}</span><div class="affiche">${img(MANCHES[m.type])}</div><p class="grand jaune">${NOMS[m.type]}</p><p class="note">${REGLES[m.type]}</p>`;
    case 'mise': {
      const mien = e.mises && e.mises[pid] != null, plafond = Math.max(100, moi.score), T = m.theme ? `<div class="morceau">${img(m.theme.image, 'vignette-theme')}<p><small>Le thème</small><b>${esc(m.theme.nom)}</b></p></div>` : '';
      if (mien) return `<span class="etiquette">${NOMS.mise}, question ${(m.n || 0) + 1} sur ${m.total}</span>` + attente(pari && pari.v === 'tapis' ? 'Tapis !' : pari && pari.v ? `Tu mises ${pari.v}` : 'C\'est misé', 'La question arrive.') + T;
      return `<span class="etiquette">${NOMS.mise}, question ${(m.n || 0) + 1} sur ${m.total}</span><p class="grand jaune">Tu mises combien ?</p>${barre(e.finMiseA, 10000 / e.vitesse)}${T}<div class="jetons">${e.choixMises.map((v) => `<button class="jeton" data-a="miser" data-v="${v}" ${v <= plafond ? '' : 'disabled'}><b>${v}</b></button>`).join('')}<button class="jeton tapis" data-a="miser" data-v="tapis" ${(e.tapisFaits || []).includes(pid) ? 'disabled' : ''}><b>Tapis</b><small>${(e.tapisFaits || []).includes(pid) ? 'Déjà fait' : plafond}</small></button></div><p class="note">${moi.score < 100 ? 'Tu n\'as plus rien : la maison te prête 100.' : 'Un seul tapis par manche. Sans réponse, tu mises 100.'}</p>`;
    }
    case 'question': {
      const ouvert = now >= q.ouvreA;
      const entete = `<span class="etiquette">${NOMS[m.type]}${q.total && m.type !== 'battle' ? ', question ' + q.n + ' sur ' + q.total : ''}</span>`;
      if (q.epreuve) { const mien = envoi && envoi.uid === q.uid ? envoi.choix : -1; return epreuves.question(e, moi, entete + barre(q.finA, q.duree), mien, (actifs) => reponses(q, moi, actifs, mien)); }
      if (m.type === 'nombre') {
        const n = q.nombre, fait = !!e.repondu[pid] || (envoi && envoi.uid === q.uid); if (!curseur || curseur.uid !== q.uid) curseur = { uid: q.uid, v: milieu(n), n };
        return entete + barre(q.finA, q.duree) + `<p class="intitule">${esc(q.texte)}</p><output class="mon-nombre" id="mon-nombre"></output><div class="reglette"><button data-a="moins" aria-label="Moins" ${fait ? 'disabled' : ''}>−</button><input type="range" id="curseur" min="${n.min}" max="${n.max}" step="${n.pas}" aria-label="Ton nombre" ${fait ? 'disabled' : ''}><button data-a="plus" aria-label="Plus" ${fait ? 'disabled' : ''}>+</button></div><div class="bornes"><span>${esc(nombreFr(n.min, n))}</span><span>${esc(nombreFr(n.max, n))}</span></div><button class="bouton gros rouge" data-a="estimer" ${ouvert && !fait ? '' : 'aria-disabled="true"'}>${fait ? 'C\'est envoyé' : ouvert ? 'Valider mon nombre' : 'Prépare-toi…'}</button>` + (moi.espion && e.vus ? `<p class="note">Les autres : ${e.joueurs.filter((j) => j.id !== pid && e.vus[j.id] != null).map((j) => `${esc(j.nom)} <b>${esc(nombreFr(e.vus[j.id], { ...n, unite: '' }))}</b>`).join(', ') || 'personne pour l\'instant'}</p>` : '');
      }
      if (COLLECTIF.has(m.type)) {
        if (m.type === 'battle' && moi.elimine) return attente('Tu es éliminé', 'Encourage les autres. Ou siffle-les.');
        const mien = envoi && envoi.uid === q.uid ? envoi.choix : -1;
        const fait = !!e.repondu[pid] || mien >= 0;
        return entete + barre(q.finA, q.duree) + reponses(q, moi, ouvert && !fait, mien)
          + `<p class="note">${fait ? 'Réponse envoyée.' : ouvert ? (moi.bazar ? 'Grand bazar : tes boutons valsent !' : m.type === 'image' ? 'Regarde la télé et réponds dès que tu sais.' : m.type === 'vraifaux' ? 'Une erreur coûte 100 points.' : 'Touche la bonne réponse.') : 'Prépare-toi…'}</p>`;
      }
      if (m.type === 'roquette') {
        if (e.porteurId !== pid) return entete + attente(`La roquette est sur ${nomDe(e.porteurId)}`, 'Croise les doigts pour qu\'elle y reste.');
        return `<div class="alerte">${nu('roquette')} La roquette est sur toi !</div>` + barre(q.finA, q.duree) + reponses(q, moi, ouvert, -1);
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
      return `<p class="grand menthe">${titre}</p>${barre(e.cible.finA, 7000 / e.vitesse)}<div class="victimes">${e.joueurs.filter((j) => j.id !== pid && j.connecte).map((j) =>
        `<button class="victime" data-a="cibler" data-id="${j.id}" style="--c:${D.couleurs[j.couleur]}"><b>${j.score}</b><img src="${ficheDe(j).tete}" alt="">${VISEUR}<span class="et">${'★'.repeat(j.etoiles || 0)}</span><span>${esc(j.nom)}</span></button>`).join('')}</div>`;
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
        const titre = mien.elimine ? '<p class="grand rouge">Éliminé !</p>'
          : mien.ok ? `<p class="grand menthe">${mien.rapide ? 'Le plus rapide !' : mien.lent ? 'Juste, mais le plus lent' : 'Bonne réponse'}</p>`
            : `<p class="grand rouge">${mien.choix < 0 ? 'Trop tard' : 'Raté'}</p>`;
        return titre + `<p class="chiffre ${mien.gain < 0 ? 'moins' : ''}">${signe}${mien.gain}</p><p class="note">Il te reste <b>${moi.energie}</b> d'énergie.</p>` + bonne;
      }
      if (!mien) return attente('Réponse', '') + bonne + infoQ;
      if (mien.tomate && !mien.ok) return `<p class="grand rouge">Splash !</p><p class="chiffre moins">${mien.gain}</p><p class="note">Une tomate en pleine figure.</p>` + bonne;
      if (mien.ok) return `<p class="grand menthe">Bonne réponse !</p><p class="chiffre">+${mien.gain}</p>` + (q && q.type === 'audio' ? bonne : '') + infoQ;
      return `<p class="grand rouge">${mien.choix < 0 && !mien.rate ? 'Trop tard' : 'Raté'}</p>${mien.gain < 0 ? `<p class="chiffre moins">${mien.gain}</p>` : ''}` + bonne + infoQ;
    }
    case 'boom':
      if (e.boom && e.boom.victimeId === pid) {
        return e.boom.protege ? attente('Ta carapace a tenu !', 'La roquette a explosé sans te coûter un point.')
          : `<p class="grand rouge">Boum !</p><p class="chiffre moins">−${e.boom.malus}</p>`;
      }
      return attente(`Boum sur ${nomDe(e.boom && e.boom.victimeId)}`, 'Ouf, ce n\'était pas toi.');
    case 'scores': {
      const tri = e.joueurs.slice().sort((a, b) => b.score - a.score);
      const rang = tri.findIndex((j) => j.id === pid) + 1;
      return `<span class="etiquette">Classement</span><p class="grand jaune">${rang === 1 ? 'Tu es en tête' : 'Tu es ' + rang + 'e'}</p><p class="chiffre">${moi.score}</p><p class="note">points</p>`;
    }
    case 'cadeau': {
      const c = e.cadeau, mien = c.id === pid;
      if (!c.ouvert) return mien ? `<p class="grand jaune">Tu as gagné !</p><button class="boite-cadeau" data-a="ouvrir-cadeau" aria-label="Ouvrir mon cadeau"><span class="couvercle"></span><span class="fond-boite"></span></button><p class="grand">Touche la boîte</p>${barre(c.finA, 14000 / e.vitesse)}` : attente(`${nomDe(c.id)} a gagné`, 'Son cadeau arrive sur le plateau. Regarde la télé.');
      const x = D.recompenses.find((r) => r.id === c.objet), t = (now - c.ouvertA) * e.vitesse;
      if (!mien || t < 2300) return attente(mien ? 'Regarde la télé !' : `${nomDe(c.id)} ouvre son cadeau`, mien ? 'Guz te l\'apporte.' : 'Tu peux être jaloux.');
      return `<div class="gain" style="--r:${D.raretes[x.rarete].c}"><img src="/visuels/r/${x.id}.webp" alt=""><span class="rarete">${D.raretes[x.rarete].nom}</span><p class="grand">${esc(x.nom)}</p><p class="note">${esc(x.texte)}</p></div><p class="note">Rangé dans ta collection.</p>`;
    }
    case 'final': {
      const c = e.final.classement.find((x) => x.id === pid);
      const titre = !c ? 'Partie terminée' : c.rang === 1 ? 'Tu remportes la partie !' : 'Tu termines ' + c.rang + 'e';
      const p = ficheDe(moi);
      return `<img class="ma-carte" src="${p.carte}" alt=""><p class="ma-replique">« ${esc(p.lignes[c && c.rang === 1 ? 'gagne' : 'perd'][0])} »</p>` + `<p class="grand jaune">${titre}</p><p class="chiffre">${moi.score}</p><p class="note">points</p><button class="bouton discret" data-a="collection">Voir ma collection</button>`
        + (chef ? '<button class="bouton gros menthe" data-a="rejouer">Revenir à l\'accueil</button>' : '<p class="note">Le meneur peut relancer une partie.</p>');
    }
    default: return attente('Regarde la télé', '');
  }
}

function pied(e, moi) {
  const p = ficheDe(moi), a = p.atout;
  const enBattle = !!e.manche && e.manche.type === 'battle' && e.phase !== 'final';
  const actif = moi.atout && PHASES_ATOUT.has(e.phase) && !(enBattle && (!a.battle || moi.elimine));
  const texte = !moi.atout ? 'Déjà utilisé' : enBattle && !a.battle ? 'Pas pendant la battle' : actif ? 'Touche pour l\'utiliser' : 'Ton atout, une fois par partie';
  const badges = [moi.bouclier && 'bouclier', moi.double && 'double', moi.banco && 'banco', moi.chance && 'chance', moi.miroir && 'miroir', moi.espion && 'copie'].filter(Boolean);
  return `<button class="atout" data-a="atout" ${actif ? '' : 'disabled'}>${ic(a.emoji)}<span><b>${esc(p.atoutNom)}</b><small>${texte}</small></span></button>`
    + (badges.length ? `<div class="badges" title="Atouts armés">${badges.map((b) => ic(b)).join('')}</div>` : '');
}

function ouvrirFeuille(e, moi) {
  const p = ficheDe(moi), a = p.atout;
  const enBattle = !!e.manche && e.manche.type === 'battle';
  const cibles = e.joueurs.filter((j) => j.id !== pid && j.connecte && !(enBattle && j.elimine));
  let corps;
  if (a.cible) {
    corps = cibles.length ? `<p>Sur qui ?</p>` + cibles.map((j) => `<button class="bouton cible" data-a="atout-go" data-id="${j.id}"><i class="rond" style="background:${D.couleurs[j.couleur]}"></i>${esc(j.nom)}</button>`).join('')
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
    if (!$('#jeu').hidden) { pid = null; mem.ecrire('guz-pid', null); edition = false; montrer('creation'); toast('Tu n\'es plus dans la partie : entre à nouveau.'); }
    return;
  }
  if (edition) return;
  const enBattle = !!e.manche && e.manche.type === 'battle';
  html($('#tete'), `<span class="logo">GUZ</span><span class="nom">${esc(moi.nom)}</span><span class="score">${enBattle && moi.energie != null ? nu('battle') + ' ' + moi.energie : moi.score + ' pts'}</span>`);
  const ecran = $('#vue'), q_ = e.question, k = [e.phase, e.mancheIndex, q_ ? q_.uid : '', e.aide ? e.aide.n : '', e.phase === 'question' && (e.porteurId === pid) + '' + !!moi.elimine, e.phase === 'cadeau' && !!(e.cadeau && e.cadeau.ouvert), e.phase === 'mise' && `${!!(e.mises && e.mises[pid] != null)}${e.manche && e.manche.n}`].join('|'), neuf = k !== cleEcran;
  if (neuf) { ecran.replaceChildren(); ecran._h = null; ecranDepuis = performance.now(); }
  const places = moi.bazar && !neuf ? new Map([...ecran.querySelectorAll('.rep[data-choix]')].map((x) => [x.dataset.choix, x.getBoundingClientRect().top])) : null;
  const avant = ecran._h; html(ecran, vue(e, moi)); const change = avant !== ecran._h; if (change) { poserCurseur(); lancerBarres(); } teindreFond(); if (e.phase !== 'choixTheme') survole = null; else if (change || viseLa !== vise) majAffiches(neuf && 'net');
  if (places && places.size && !calme()) for (const x of ecran.querySelectorAll('.rep[data-choix]')) { const y = places.get(x.dataset.choix) - x.getBoundingClientRect().top; if (y) x.animate([{ transform: `translateY(${y}px)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.3,1.35,.5,1)' }); }
  if (neuf) { const premier = !cleEcran; cleEcran = k; ecran.classList.remove('theme-pris'); ecran.classList.add('entre'); clearTimeout(finEntree); finEntree = setTimeout(() => ecran.classList.remove('entre'), 1000); if (!premier) arrivee(e, moi, ecran); }
  { const s = $('#tete .score'); if (s && !enBattle && scoreVu != null && scoreVu !== moi.score) { compter(s, scoreVu, moi.score, 800, (x) => x + ' pts'); const c = moi.score > scoreVu ? '#7CF2B8' : '#FF9A92'; rejouer(s, [{ transform: 'none' }, { transform: 'scale(1.28)', color: c, offset: 0.3 }, { color: c, offset: 0.75 }, { transform: 'none' }], 700); } scoreVu = moi.score; }
  $('#pied').hidden = e.phase === 'choixTheme' && e.choisisseurId === pid; html($('#pied'), pied(e, moi)); caler(change || neuf);
  const gele = moi.gel > maintenant(), G = $('#gel'); if (G.hidden === gele) G.hidden = !gele;
  if (gele) { const t = 'Encore ' + Math.ceil((moi.gel - maintenant()) / 1000 * (e.vitesse || 1)) + ' secondes sans pouvoir répondre', g = $('#gel-texte'); if (g.textContent !== t) g.textContent = t; }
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
  if (e.phase === 'resultat' && e.resultat) { const r = e.resultat.resultats[pid]; if (r && (r.ok || r.rang === 1 && Object.keys(e.resultat.resultats).length > 1)) { confettis(r.pile || r.rapide ? 34 : 24); vibrer([25, 40, 25]); } else if (r && r.choix >= 0 && !(e.resultat.nombre && r.gain)) { sursaut(ecran); vibrer(90); } }
  if (e.phase === 'final' && e.final) { const f = e.final.classement.find((x) => x.id === pid); if (f && f.rang === 1) for (const t of [0, 500, 1000, 1700]) setTimeout(() => confettis(26, 22 + Math.random() * 26), t); }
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
let ecarts = [], ouverture = 0, coupure = 0;
/** les réponses s'allument à l'instant exact où elles s'ouvrent, pas un quart de seconde après */
function ouvrirAlHeure() { clearTimeout(ouverture); const q = etat && etat.phase === 'question' && etat.question, d = q ? q.ouvreA - maintenant() : 0; if (d > 0 && d < 90000) ouverture = setTimeout(rendre, d + 3); }
function brancher() {
  if (flux) flux.close();
  flux = new EventSource('/flux?pid=' + encodeURIComponent(pid || ''));
  flux.addEventListener('etat', (ev) => {
    etat = JSON.parse(ev.data);
    { const d = etat.maintenant - Date.now(), n = performance.now(); ecarts = ecarts.filter((x) => n - x[1] < 45000).slice(-40); ecarts.push([d, n]); decalage = Math.max(...ecarts.map((x) => x[0])); }
    if (envoi && (!etat.question || etat.question.uid !== envoi.uid)) envoi = null;
    rendre(); ouvrirAlHeure();
  });
  flux.addEventListener('fx', (ev) => reagir(JSON.parse(ev.data)));
  flux.onopen = () => { clearTimeout(coupure); $('#hors-ligne').hidden = true; };
  flux.onerror = () => { clearTimeout(coupure); coupure = setTimeout(() => { if (!flux || flux.readyState !== 1) $('#hors-ligne').hidden = false; }, 900); };
}

function reagir(f) {
  if (!etat) return;
  const nomDe = (id) => { const j = etat.joueurs.find((x) => x.id === id); return j ? j.nom : 'Quelqu\'un'; };
  const nomAtout = (id) => (D.atouts[id] ? D.atouts[id].nom : 'un atout');
  if (f.type === 'buzz' && f.id === pid) vibrer(80);
  if (f.type === 'nouvelAn') { vibrer([80, 60, 80, 60, 80, 60, 400]); toast(`Bonne année ${f.an} !`); confettis(); }
  if (f.type === 'cadeau' && f.id === pid) { vibrer([60, 60, 60, 60, 240]); setTimeout(() => { if (etat && etat.cadeau && etat.cadeau.tresor) coffre.ajouter(etat.cadeau.tresor); }, 900); }
  if (f.type === 'bon' && f.id === pid) { flash('flash-bon'); vibrer([40, 40, 40]); }
  if ((f.type === 'faux' || f.type === 'autoTomate') && f.id === pid) { flash('flash-faux'); vibrer(220); }
  if (f.type === 'tomate' && f.a === pid) { setTimeout(() => vibrer(f.miroir ? [30, 30, 30] : 320), 1650 / (etat.vitesse || 1)); toast(f.miroir ? `Ton miroir renvoie la tomate à ${nomDe(f.de)} !` : f.protege ? `Ta carapace arrête la tomate de ${nomDe(f.de)}.` : `Attention, ${nomDe(f.de)} vise…`); }
  if (f.type === 'tomate' && f.miroir && f.de === pid) setTimeout(() => vibrer(320), 2500 / (etat.vitesse || 1));
  if (f.type === 'miroir') { if (f.id === pid) toast(`Ton miroir renvoie tout à ${nomDe(f.de)}.`); else if (f.de === pid) { vibrer([60, 40, 160]); toast(`${nomDe(f.id)} avait un miroir : ça te revient !`); } }
  if (f.type === 'roquetteVers' && f.a === pid) vibrer([100, 50, 100]);
  if (f.type === 'boom' && f.id === pid) vibrer(600);
  if (f.type === 'elimine' && f.id === pid) vibrer(500);
  if (f.type === 'chance' && f.id === pid) { envoi = null; toast('Deuxième service : rejoue !'); rendre(); }
  if (f.type === 'atout') {
    if (f.a === pid) { vibrer([60, 40, 160]); toast(`${nomDe(f.de)} t'envoie : ${nomAtout(f.atout)}.`); }
    else if (f.de === pid) toast(`${nomAtout(f.atout)} : c'est lancé.`);
  }
  if (f.type === 'bouclier') {
    if (f.id === pid) toast(`Ta carapace bloque ${nomAtout(f.atout)} de ${nomDe(f.de)}.`);
    else if (f.de === pid) toast(`${nomDe(f.id)} avait une carapace : atout bloqué.`);
  }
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
      if (moi) profil = { nom: moi.nom, perso: moi.perso, couleur: moi.couleur, motif: moi.motif, libre: couleurChoisie, creation: moi.creation, buzzer: moi.buzzer };
      edition = true; montrer('creation'); break;
    }
    case 'format': act('reglage', { format: el.dataset.f }); break;
    case 'aide': act('reglage', { aide: el.dataset.v === '1' }); break;
    case 'passer': act('passer'); break;
    case 'lancer': act('lancer'); break;
    case 'theme': if (!etat || etat.phase !== 'choixTheme') break; vibrer([25, 30, 25]); $('#vue').classList.add('theme-pris'); act('theme', { themeId: vise }).then((r) => { if (!r.ok) $('#vue').classList.remove('theme-pris'); }); break;
    case 'theme-voir': if (el.dataset.id !== vise) { vise = el.dataset.id; majAffiches('doux'); } else if (el.classList.contains('affiche-theme')) vibrer(8); break;
    case 'theme-hasard': { const L = [...document.querySelectorAll('.affiches > :not(:has(.joue))')].map((x) => x.dataset.id); if (L.length > 1) { let n; do n = L[Math.floor(Math.random() * L.length)]; while (n === vise); vise = n; vibrer([10, 40, 10, 40, 20]); majAffiches('doux'); } break; }
    case 'buzz': {
      const q = etat && etat.phase === 'question' && etat.question, moi = q && etat.joueurs.find((j) => j.id === pid); if (!q) break;
      if (moi.verrou || maintenant() < q.ouvreA) { vibrer(12); nonNon(el); break; }
      act('buzz'); vibrer(40); const z = el.closest('.zone-buzz'); if (z) { const i = z.classList.contains('parti') ? 'parti-b' : 'parti'; z.classList.remove('parti', 'parti-b'); z.classList.add(i); } break;
    }
    case 'buzzers': coffre.grille($('#feuille')); break;
    case 'buzzer': choisirBuzzer(el.dataset.id); document.querySelectorAll('.grille-buzzers button').forEach((b) => b.setAttribute('aria-pressed', b === el)); break;
    case 'buzzer-prec': choisirBuzzer(coffre.voisin(-1)); break;
    case 'buzzer-suiv': choisirBuzzer(coffre.voisin(1)); break;
    case 'essai-buzzer': coffre.jouerBuzzer(monBuzzer()); vibrer(40); break;
    case 'danse': act('danse', { danse: el.dataset.id }, true); vibrer(18); rejouer(el.querySelector('i'), [{ transform: 'scale(.84)' }, { transform: 'scale(1.12)', offset: 0.45 }, { transform: 'none' }], 340); break;
    case 'collection': coffre.ouvrir(); break;
    case 'ouvrir-cadeau': vibrer([30, 30, 80]); el.classList.add('ouverte'); act('ouvrirCadeau'); break;
    case 'moins': case 'plus': {                          // on garde le doigt dessus : ça continue, de plus en plus vite
      const s = a === 'plus' ? 1 : -1; decaler(s); if (appui && !appui.fin) { let n = 0, m = setTimeout(function suite() { n++; decaler(s * (n > 45 ? 10 : n > 18 ? 3 : 1)); m = setTimeout(suite, 60); }, 380); appui.fin = () => clearTimeout(m); } break;
    }
    case 'miser': { if (el.getAttribute('aria-disabled') === 'true') { nonNon(el); break; } const v = el.dataset.v; pari = { v }; vibrer(v === 'tapis' ? [40, 40, 120] : 30); const r = await act('miser', { mise: v === 'tapis' ? v : Number(v) }); if (!r.ok) pari = null; break; }
    case 'estimer': {
      const q = etat && etat.question; if (!q || !curseur || etat.repondu[pid] || (envoi && envoi.uid === q.uid)) break; if (maintenant() < q.ouvreA) { vibrer(12); nonNon(el); break; }
      envoi = { uid: q.uid, choix: -1 }; const r_ = act('estimer', { valeur: curseur.v }); vibrer(30); rendre(); const r = await r_; if (!r.ok) { envoi = null; rendre(); } break;
    }
    case 'cibler': if (appui && performance.now() - ecranDepuis < 260) break; act('cibler', { cibleId: el.dataset.id }); vibrer(30); break;
    case 'rejouer': act('rejouer'); break;
    case 'repondre': {
      const q = etat && etat.question, choix = Number(el.dataset.choix); if (!q) break;
      const collectif = etat.manche && COLLECTIF.has(etat.manche.type) && etat.phase === 'question', deja = etat.repondu[pid] || (envoi && envoi.uid === q.uid); if (collectif && deja) break;
      // il vient de buzzer et martèle encore : ce doigt-là ne choisit pas une réponse
      if (etat.phase === 'reponseBuzz' && appui && performance.now() - ecranDepuis < 320) break;
      if (etat.phase === 'question' && maintenant() < q.ouvreA) { vibrer(12); nonNon(el); break; }
      const reponse = act('repondre', { choix }); vibrer(14); if (collectif) { envoi = { uid: q.uid, choix }; rendre(); }      // la réponse part d'abord, l'écran suit
      const r = await reponse; if (collectif && (!r.ok || r.rejoue)) { envoi = null; rendre(); }
      break;
    }
    case 'atout': { const moi = etat && etat.joueurs.find((j) => j.id === pid); if (moi) ouvrirFeuille(etat, moi); break; }
    case 'atout-go': fermerFeuille(); act('atout', { cibleId: el.dataset.id || null }); break;
    case 'fermer': fermerFeuille(); break;
    default: break;
  }
}
creerClavier({ vibrer, valider: (c) => { if (c.id === 'nom2') $('[data-a="prenom"]').click(); } });
$('#feuille').addEventListener('click', (ev) => { if (ev.target.id === 'feuille' && !$('#nom2')) fermerFeuille(); });
document.addEventListener('keydown', (ev) => { if (ev.key !== 'Enter' || !ev.target.matches('#nom, #nom2')) return; ev.preventDefault(); if (ev.target.id === 'nom2') $('[data-a="prenom"]').click(); else ev.target.blur(); });

// ---------------------------------------------------------------- démarrage
$('[data-a="hasard"]').innerHTML = nu('banco'); $('[data-a="grand"]').innerHTML = nu('agrandir');
$('.fleche.gauche').innerHTML = nu('gauche'); $('.fleche.droite').innerHTML = nu('droite'); $('#gel-icone').innerHTML = ic('gel');
setInterval(() => { if (!document.hidden) rendre(); }, 200); addEventListener('resize', () => { if (!$('#jeu').hidden) caler(); });
// on revient sur la page : on se rebranche tout de suite, sans attendre
document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (pid && !$('#jeu').hidden) { if (!flux || flux.readyState !== 1) brancher(); veiller(); } rendre(); });
// on passe du navigateur à l'appli : la collection et la partie suivent
if (window.GuzAppli) { const q = new URLSearchParams(location.search), c = q.get('code'), p = q.get('pid'); if (c && c !== coffre.code) { const r = await act('profilJoueur', { code: c, restaurer: true }, true); if (r.ok) { coffre.garder(r.profil); toast('Ta collection est dans l\'appli.'); } } if (p && !pid) { pid = p; mem.ecrire('guz-pid', p); } }
// le bouton retour du téléphone, dans l'appli : il ferme ce qui est ouvert, et demande deux fois avant de quitter la partie
let dernierRetour = 0;
window.surRetour = () => { const v = $('.vitrine [data-c="retour"]'), c = $('#coffre:not([hidden]) [data-c="fermer"]'); if (v) v.click(); else if (c) c.click(); else if (!$('#feuille').hidden) fermerFeuille(); else if (etat && Date.now() - dernierRetour > 2600) { dernierRetour = Date.now(); toast(window.GuzAppli ? 'Encore une fois retour pour revoir ta collection.' : 'Encore une fois retour pour quitter la partie.'); } else return false; return true; };
// dans le navigateur aussi : un doigt parti du bord de l'écran ne fait plus quitter la page par accident
if (!window.GuzAppli) { let garde = false; const garder = () => { if (!garde) { garde = true; history.pushState({ guz: 1 }, ''); } }; addEventListener('pointerup', garder); addEventListener('popstate', () => { if (!garde) return; garde = false; if (window.surRetour()) garder(); else history.back(); }); }
if (pid) {
  const r = await act('rejoindre', { code: coffre.code, tresors: coffre.tresors }, true);
  if (r.ok) { coffre.garder(r.profil); brancher(); montrer('jeu'); veiller(); }
  else { pid = null; mem.ecrire('guz-pid', null); montrer('creation'); }
} else montrer('creation');
window.guzCabine = () => cabine; window.guzPret = true;

if (location.hash === '#collection') coffre.ouvrir();
