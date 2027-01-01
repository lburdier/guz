// GUZ — le plateau télé. Le décor est calculé d'avance, vue par vue, en couches de lumière que la page rallume comme elle veut (decor.js) ;
// les personnages, l'animateur, le public, les objets et les faisceaux sont en 3D temps réel, posés dedans avec les mêmes caméras et les mêmes projecteurs.
import { THREE, reglages, creerPerso, animerPerso, finesseDe, eclairerPerso, majTenue, jouer, reposer, sait, noircir, mainDe, toon, piece, pose, tailleYeux, G } from '/commun/persos3d.js';
import { creerObjet } from '/commun/tresor.js';
import { creerArrivee, chargerGros, CENTRE as CENTRE_GROS } from '/commun/gros.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const S = (p) => V(-p[1], p[2], -p[0]);            // repère du décor (fond = x, gauche = y, haut = z) vers three.js
const PAS_MAX = Number(new URLSearchParams(location.search).get('pas')) || 0.07;
const SCENE = 0.2, HUMAIN = 1.04 / 1.3;            // hauteur de l'estrade ; taille des personnages
const POSTES = [[0.867, -6.149, -0.942], [2.34, -4.74, -0.673], [3.39, -2.99, -0.404], [3.93, -1.02, -0.135], [3.93, 1.02, 0.135], [3.39, 2.99, 0.404], [2.34, 4.74, 0.673], [0.867, 6.149, 0.942]].map(([x, y, l]) => ({ p: S([x, y, SCENE]), l, pied: S([x + Math.cos(l) * 0.68, y + Math.sin(l) * 0.68, SCENE]), dome: S([x + Math.cos(l) * 0.12, y + Math.sin(l) * 0.12, SCENE + 1.10]) }));
const CAMERAS = await fetch('/plateau2/cameras.json').then((r) => r.json());
const doux = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

import { creerAmbiance } from '/tv/ambiance.js';
import { creerEffets } from '/tv/effets.js';
import { creerDecor } from '/tv/decor.js';
import { creerProjecteurs, creerSondes, FACES } from '/tv/lumieres.js';
import { creerFoule } from '/tv/foule.js';
import { creerFaisceaux } from '/tv/faisceaux.js';
import { creerEcrans } from '/tv/ecrans.js';
import { nu } from '/commun/icones.js';
import { momentAtout } from '/commun/moment.js';
import { creerContact } from '/tv/contact.js';
import { creerFondLeger, creerSondesLegeres } from '/tv/fondleger.js';
import { adopter, lumiereVide, toileLegere } from '/commun/leger.js';
import { creerPouvoirs } from '/tv/pouvoirs.js';
import { creerTomates } from '/tv/tomate.js';
import { creerBallons } from '/tv/ballons.js';
import { creerSoucoupe } from '/tv/soucoupe.js';
import { creerEntrees } from '/tv/entrees.js';
export function creerPlateau(canvas, D, saison, options = {}) {
  reglages.eclat = 0.92; reglages.instance = true;
  const Q = options.qualite || 'haute', TELE = Q === 'tele', BAS = Q === 'basse' || TELE, QM = TELE ? 'basse' : Q;      // « tele » : la petite puce d'une télé, voir fondleger.js
  const rendu = new THREE.WebGLRenderer({ canvas, antialias: TELE, powerPreference: 'high-performance', depth: TELE, stencil: false }); reglages.tele = TELE ? {} : null;
  rendu.setPixelRatio(Math.min(Q === 'haute' ? 1.5 : 1, window.devicePixelRatio || 1)); rendu.autoClear = false; rendu.toneMapping = TELE ? THREE.CustomToneMapping : THREE.NoToneMapping;
  if (!BAS) { rendu.shadowMap.enabled = true; rendu.shadowMap.type = THREE.PCFShadowMap; }
  // deux scènes : derrière les pupitres, et devant
  const arriere = new THREE.Scene(), avant = new THREE.Scene(), scenes = [arriere, avant];
  const cam = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 80), basic = (c, o = {}) => new THREE.MeshBasicMaterial(Object.assign({ color: c, toneMapped: false }, o));
  const ADD = { transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
  const decor = creerDecor(rendu, { saison, qualite: Q, cameras: CAMERAS }), amb = creerAmbiance(rendu, { saison, qualite: QM, tele: TELE, avant, sol: SCENE }), effets = creerEffets(rendu, { qualite: QM, tele: TELE }), sondes = TELE ? { sondes: [], pres: () => null, avancer() {} } : creerSondes(rendu, decor, { saison, qualite: Q });
  const temoin = { dire: null }, dire = (...x) => { if (temoin.dire) temoin.dire(...x); };      // les téléphones qui regardent le plateau (voir temoin.js)
  const spots = [creerProjecteurs(arriere, QM), creerProjecteurs(avant, QM)], foule = creerFoule({ qualite: QM, tele: TELE, decor, D }), faisceaux = creerFaisceaux(decor, QM);
  const ecrans = creerEcrans({ D, persoDe: options.persoDe || (() => null), NOMS: options.NOMS || {}, ICONES: options.ICONES || {}, amb, qualite: QM, tele: TELE });
  decor.U.tMur.value = amb.mur; decor.U.tDal.value = ecrans.dalles; decor.U.tBan.value = ecrans.bandeau; decor.U.murMoy.value = amb.moyenne; decor.U.dalMoy.value = ecrans.moyDalles;
  const quadFoule = decor.quad(null, -900); if (!TELE) arriere.add(decor.quadFond, quadFoule, faisceaux.mesh, decor.quadDevant); const vue = decor.vue, tampon = new THREE.Vector2();
  // l'image se compose en pleine lumière (HDR), puis passe par la courbe de couleurs
  const MS = BAS ? 0 : 4, toileP = new THREE.WebGLRenderTarget(16, 9, { type: THREE.HalfFloatType, samples: MS, depthBuffer: true, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }), cFoule = [0, 1].map(() => new THREE.WebGLRenderTarget(16, 9, { type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }));
  const mFoule = decor.passe('precision highp float; uniform sampler2D x; uniform vec2 d; in vec2 u; out vec4 c; void main(){ c = texture(x, u) * .28; c += (texture(x, u + d) + texture(x, u - d)) * .22; c += (texture(x, u + d * 2.) + texture(x, u - d * 2.)) * .14; }', { x: { value: null }, d: { value: new THREE.Vector2() } }), mPose = decor.passe('precision highp float; uniform sampler2D x; in vec2 u; out vec4 c; void main(){ c = texture(x, u); }', { x: { value: null } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }); quadFoule.material = mPose; quadFoule.visible = false;
  const reflet = new THREE.WebGLRenderTarget(16, 9, { type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  // l'ombre douce là où deux choses se touchent (menton et cou, bras et torse, bonnet et front), calculée sur les personnages
  const contact = creerContact(rendu, decor, QM); reglages.contact = TELE ? null : contact.U; reglages.souder = !BAS; const leger = TELE ? creerFondLeger({ rendu, decor, amb, ecrans, foule, faisceaux, effets, arriere, avant, spots }) : null, sondesL = TELE ? creerSondesLegeres(decor, { saison }) : null; if (TELE) for (const s of scenes) s.traverse((l) => { if (l.isLight) l.visible = false; }); const pouvoirs = creerPouvoirs({ avant, G });

  // ------------------------------------------------------------ l'animateur et son assistante
  const hotes = {};
  for (const [id, clip] of [['guz', 'idle'], ['eve', 'idle']]) { const g = new THREE.Group(), p = creerPerso({ perso: id, couleur: id === 'guz' ? '#E8A41C' : '#0FA06E', saison }); p.scale.setScalar(HUMAIN); g.add(p); avant.add(g); hotes[id] = { g, p, but: V(0, SCENE, 0), angle: 0, butAngle: 0, clip }; p.userData.gag = 9e9; }
  const placerHotes = (l, direct) => { for (const [id, x, y, a] of l) { const h = hotes[id]; h.but.copy(S([x, y, SCENE])); h.butAngle = a || 0; h.vu = true; if (direct) { h.g.position.copy(h.but); h.angle = h.butAngle; } } for (const id of Object.keys(hotes)) if (!l.some((x) => x[0] === id)) hotes[id].vu = false; };

  // ------------------------------------------------------------ joueurs
  const joueurs = new Map(), ordre = [], tmpC = new THREE.Color();
  const halo = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(0.25, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const lueur = (c, t) => { const s = new THREE.Sprite(new THREE.SpriteMaterial(Object.assign({ map: halo, color: c }, ADD))); s.scale.setScalar(t); return s; };
  // l'écran de chaque pupitre fait partie du décor : il affiche en direct la variable « score » du joueur (ou son énergie en battle)
  const INC = Math.atan2(0.028, 0.86), LE = 832, HE = 448, FLOU = { hote: 2.2, cadeau: 3.4, gros: 6, joueur: 0 };
  function coinsEcran(poste) {
    const q = POSTES[poste], X = -q.p.z, Y = -q.p.x, c = Math.cos(q.l), n = Math.sin(q.l), x0 = -0.31 - 0.495 / 0.86 * 0.028 - 0.028;
    return [[0.39, 0.21], [-0.39, 0.21], [0.39, -0.21], [-0.39, -0.21]].map(([y, z]) => { const lx = x0 + z * Math.sin(INC), lz = 0.60 + z * Math.cos(INC); return S([X + lx * c - y * n, Y + lx * n + y * c, SCENE + lz]); });
  }
  const COEUR2D = new Path2D('M12 20.8C5 16 2.5 12.4 2.5 8.6 2.5 5.7 4.7 3.7 7.3 3.7c2 0 3.7 1.1 4.7 2.9 1-1.800 2.700-2.900 4.700-2.900 2.600 0 4.800 2 4.800 4.900 0 3.800-2.500 7.400-9.500 12.200z'), dessinsAtout = new Map();
  function dessinAtout(id) { let e = dessinsAtout.get(id); if (!e) { const i = new Image(); e = { i, ok: false }; i.onload = () => { e.ok = true; }; i.src = 'data:image/svg+xml,' + encodeURIComponent(nu(id).replace('<svg class="trait"', '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" fill="none" stroke="#14162b" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"').replace(/class="p"/g, 'fill="#14162b" fill-opacity=".2" stroke="none"').replace(/class="f"/g, 'fill="#14162b" stroke="none"')); dessinsAtout.set(id, e); } return e; }
  function creerEcran() {
    const c = document.createElement('canvas'); c.width = LE; c.height = HE; const x = c.getContext('2d'); if (TELE) toileLegere(c, x, 0.4); const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = TELE ? 2 : 8; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter;
    const geo = new THREE.PlaneGeometry(1, 1), m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, color: new THREE.Color().setScalar(1.7) })); m.visible = false; m.frustumCulled = false; avant.add(m);
    const e = { m, score: 0, affiche: null, couleur: '#fff', nom: '', mode: 'score', eclat: 0, sens: 0, poste: null, dessin: '', marque: '', valeur: null, ton: '', vies: null, atout: '', chaud: false,
      regler(d) {
        const mode = d.elimine ? 'ko' : d.energie != null ? 'energie' : 'score', v = mode === 'energie' ? d.energie : d.score || 0;
        if (e.mode !== mode || e.affiche == null) { e.affiche = v; } else if (v !== e.score) { e.eclat = 1; e.sens = Math.sign(v - e.score); }
        e.score = v; e.mode = mode; e.nom = d.nom; e.couleur = D.couleurs[d.couleur];
      },
      placer(poste) { if (e.poste === poste) return; e.poste = poste; const p = geo.attributes.position; coinsEcran(poste).forEach((q, i) => p.setXYZ(i, q.x, q.y, q.z)); p.needsUpdate = true; },
      avancer(dt) {
        const ecart = e.score - e.affiche; e.affiche = Math.abs(ecart) < 1 ? e.score : e.affiche + ecart * (1 - Math.exp(-dt * 6)); e.eclat = Math.max(0, e.eclat - dt * 0.9);
        const flou = nomVue.startsWith('joueur') ? 0 : FLOU[nomVue] || 0, cle = [Math.round(e.affiche), e.nom, e.couleur, e.mode, Math.round(e.eclat * 12), flou, e.marque, e.valeur, e.ton, e.vies, e.atout, e.chaud && 1 + Math.floor(temps * 3.2) % 2, e.atout && dessinAtout(e.atout).ok].join('|'); if (cle !== e.dessin) { e.dessin = cle; peindre(flou); }
      },
      retirer() { m.removeFromParent(); geo.dispose(); tex.dispose(); m.material.dispose(); } };
    function peindre(flou) {
      x.setTransform(1, 0, 0, 1, 0, 0); x.filter = 'none'; const g = x.createLinearGradient(0, 0, 0, HE); g.addColorStop(0, '#1c3f9c'); g.addColorStop(1, '#0b1a4a'); x.fillStyle = g; x.fillRect(0, 0, LE, HE); if (flou) x.filter = `blur(${flou}px)`;
      const teinte = e.eclat > 0 ? (e.sens > 0 ? '#5CF29A' : '#FF5A4E') : e.couleur, bloc = (a, b, w, h, r) => { x.beginPath(); x.roundRect(a, b, w, h, r); };
      bloc(14, 14, LE - 28, HE - 28, 30); x.lineWidth = 9; x.strokeStyle = teinte; x.stroke(); bloc(40, 40, LE - 80, 226, 24); x.fillStyle = e.eclat > 0 ? `rgba(${e.sens > 0 ? '40,190,110' : '210,50,44'},${0.25 + 0.6 * e.eclat})` : e.ton || 'rgba(6,14,48,.72)'; x.fill();
      bloc(40, 284, LE - 80, 124, 22); x.fillStyle = e.couleur; x.fill(); x.textAlign = 'center'; x.textBaseline = 'middle';
      const t = e.valeur || (e.mode === 'ko' ? 'K.-O.' : String(Math.round(e.affiche))); let T = 218; x.font = `400 ${T}px "Bagel Fat One", sans-serif`; const l = x.measureText(t).width, max = LE - (e.mode === 'energie' ? 260 : 130); if (l > max) { T *= max / l; x.font = `400 ${T}px "Bagel Fat One", sans-serif`; }
      const cx = e.mode === 'energie' ? LE / 2 + 52 : LE / 2; x.shadowColor = e.mode === 'ko' ? '#FF3A2E' : 'rgba(255,214,110,.75)'; x.shadowBlur = 26; x.fillStyle = e.mode === 'ko' ? '#FF7A70' : e.ton ? '#ffffff' : '#FFF3CF'; if (!e.vies) x.fillText(t, cx, 160); x.shadowBlur = 0;
      if (e.vies) { const [n, max] = e.vies; for (let i = 0; i < max; i++) { const a = LE / 2 + (i - (max - 1) / 2) * 190, la = i < n; x.save(); x.translate(a - 82, 76); x.scale(6.85, 6.85); x.shadowColor = '#FF3B52'; x.shadowBlur = la ? 34 : 0; x.fillStyle = la ? '#FF4B5F' : 'rgba(0,0,0,.45)'; x.fill(COEUR2D); x.shadowBlur = 0; x.lineWidth = 1.5; x.strokeStyle = la ? '#fff' : 'rgba(255,255,255,.4)'; x.stroke(COEUR2D); x.restore(); } }
      if (e.atout) { const o = e.chaud && Math.floor(temps * 3.2) % 2, r = e.chaud ? (o ? 64 : 56) : 46; x.beginPath(); x.arc(94, 94, r, 0, 7); x.fillStyle = e.chaud ? '#FFD23F' : 'rgba(255,255,255,.94)'; x.shadowColor = '#FFD23F'; x.shadowBlur = e.chaud ? 60 : 0; x.fill(); x.shadowBlur = 0; const im = dessinAtout(e.atout); if (im.ok) x.drawImage(im.i, 94 - r * 0.66, 94 - r * 0.66, r * 1.32, r * 1.32); }
      if (!e.vies && e.mode === 'energie') { const w = x.measureText(t).width, a = cx - w / 2 - 92; x.fillStyle = '#FFD23F'; x.beginPath(); [[46, 0], [0, 84], [32, 84], [16, 150], [74, 56], [40, 56], [60, 0]].forEach(([u, v], i) => (i ? x.lineTo(a + u, 80 + v) : x.moveTo(a + u, 80 + v))); x.fill(); }
      const [R, V_, B] = [1, 3, 5].map((k) => parseInt(e.couleur.slice(k, k + 2), 16)); x.fillStyle = R * 0.3 + V_ * 0.59 + B * 0.11 > 150 ? '#17131f' : '#fff'; let N = 100; x.font = `700 ${N}px Inter, sans-serif`; const ln = x.measureText(e.nom).width; if (ln > LE - 130) { N *= (LE - 130) / ln; x.font = `700 ${N}px Inter, sans-serif`; } x.fillText(e.nom, LE / 2, 351);
      if (e.marque) {                                       // il a répondu, il a juste, il est hors jeu : une pastille dans le coin de son écran
        const [f, d] = { envoye: ['#FFFFFF', [[-26, 2], [-8, 20], [28, -18]]], bon: ['#37E39B', [[-26, 2], [-8, 20], [28, -18]]], faux: ['#FF5A4E', [[-20, -20], [20, 20], null, [20, -20], [-20, 20]]] }[e.marque]; x.beginPath(); x.arc(LE - 92, 92, 52, 0, 7); x.fillStyle = f; x.shadowColor = f; x.shadowBlur = 30; x.fill(); x.shadowBlur = 0; x.lineWidth = 17; x.lineCap = x.lineJoin = 'round'; x.strokeStyle = '#101534'; x.beginPath(); let nouveau = true; for (const p of d) { if (!p) { nouveau = true; continue; } if (nouveau) x.moveTo(LE - 92 + p[0], 92 + p[1]); else x.lineTo(LE - 92 + p[0], 92 + p[1]); nouveau = false; } x.stroke(); }
      tex.needsUpdate = true;
    }
    return e;
  }
  // un pupitre libre n'est pas éteint : il attend quelqu'un
  const veille = [0, 3].map((flou) => { const c = document.createElement('canvas'); c.width = LE; c.height = HE; const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.minFilter = THREE.LinearMipmapLinearFilter; return { c, tex, flou, m: new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, color: new THREE.Color().setScalar(1.15) }) }; });
  function peindreVeille() {
    for (const v of veille) {
      const x = v.c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.filter = 'none'; const g = x.createRadialGradient(LE / 2, HE * 0.42, 20, LE / 2, HE * 0.42, LE * 0.62); g.addColorStop(0, '#3b2c9e'); g.addColorStop(1, '#0c1138'); x.fillStyle = g; x.fillRect(0, 0, LE, HE); if (v.flou) x.filter = `blur(${v.flou}px)`;
      x.lineWidth = 6; x.strokeStyle = 'rgba(160,150,255,.55)'; x.beginPath(); x.roundRect(14, 14, LE - 28, HE - 28, 30); x.stroke(); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = 'rgba(255,255,255,.92)'; x.shadowColor = 'rgba(170,150,255,.9)'; x.shadowBlur = 34; x.font = '400 190px "Bagel Fat One", sans-serif'; x.fillText('GUZ', LE / 2, 186); x.shadowBlur = 0; x.fillStyle = 'rgba(214,210,255,.8)'; x.font = '600 58px Inter, sans-serif'; x.fillText('Place libre', LE / 2, 336); v.tex.needsUpdate = true;
    }
  }
  peindreVeille(); const libres = POSTES.map((_, i) => { const geo = new THREE.PlaneGeometry(1, 1), p = geo.attributes.position; coinsEcran(i).forEach((q, k) => p.setXYZ(k, q.x, q.y, q.z)); const m = new THREE.Mesh(geo, veille[0].m); m.frustumCulled = false; avant.add(m); return m; });
  const majVeille = () => { const pris = new Set([...joueurs.values()].filter((j) => j.poste != null && j.donnees.connecte).map((j) => j.poste)), m = veille[FLOU[nomAffiche] ? 1 : 0].m; libres.forEach((x, i) => { x.visible = !pris.has(i); x.material = m; }); };
  function creerJoueur(d) {
    const g = new THREE.Group(), glace = pouvoirs.glace(), bulle = pouvoirs.bulle(), dome = lueur('#ffffff', 0.62); dome.material.opacity = 0.55;
    glace.visible = bulle.visible = dome.visible = false; g.add(glace, bulle); arriere.add(g); avant.add(dome);
    const j = { id: d.id, g, glace, bulle, dome, ecran: creerEcran(), perso: null, donnees: { ...d }, saut: 0, secousse: 0, envol: 0, pos: null, but: V(0, 0, 0), angle: 0, butAngle: 0, devant: null };
    reconstruire(j, d); return j;
  }
  function reconstruire(j, d) {
    if (j.perso) { tomates.nettoyer(j); j.g.remove(j.perso); }
    j.perso = creerPerso({ perso: d.perso, couleur: D.couleurs[d.couleur], saison, creation: d.creation && { ...d.creation, dessinV: d.cv }, dessin: () => new Promise((ok, non) => { const i = new Image(); i.onload = () => ok(i); i.onerror = non; i.src = `/creation/${d.id}/dessin?v=${j.donnees.cv}`; }) });
    j.perso.scale.setScalar(HUMAIN); j.g.add(j.perso); const p = j.perso; p.userData.pret.then(async () => { if (j.perso === p && p.userData.nom === 'idle') jouer(p, 'gag'); await chauffer(p, { scene: arriere }); if (j.perso !== p) return; await chauffer(p, { scene: arriere, auSol: true }); if (j.perso === p) await chauffer(p); }).catch(() => {});
  }
  function majJoueurs(liste) {
    const vus = new Set();
    for (const d of liste) {
      vus.add(d.id); let j = joueurs.get(d.id);
      if (!j) { j = creerJoueur(d); j.id = d.id; joueurs.set(d.id, j); ordre.push(d.id); j.saut = 1; }
      const a = j.donnees;
      if (!a.creation !== !d.creation || (!d.creation && a.perso !== d.perso)) { j.donnees = { ...d }; reconstruire(j, d); }
      else if (d.creation) { if (a.cv !== d.cv || JSON.stringify(a.creation) !== JSON.stringify(d.creation)) j.perso.userData.appliquer({ ...d.creation, dessinV: d.cv }); }
      else if (a.couleur !== d.couleur) majTenue(j.perso, D.couleurs[d.couleur]);
      if (!!a.elimine !== !!d.elimine) jouer(j.perso, d.elimine ? 'defaite' : 'idle');
      if (a.bouclier && !d.bouclier) { j.touche = temps; }
      j.donnees = { ...d }; j.perso.visible = d.connecte || !!j.devant;
      j.ecran.regler(d);
    }
    for (const id of [...joueurs.keys()]) if (!vus.has(id)) { const j = joueurs.get(id); tomates.nettoyer(j); j.g.removeFromParent(); j.dome.removeFromParent(); j.ecran.retirer(); joueurs.delete(id); ordre.splice(ordre.indexOf(id), 1); }
    placer();
  }
  const general = () => (ordre.length <= 4 ? 'mur' : 'question');                         // le plan large des questions : les joueurs devant le grand écran
  function placer() {
    const n = ordre.length, d0 = Math.max(0, Math.floor((8 - n) / 2));
    ordre.forEach((id, i) => { const j = joueurs.get(id), q = POSTES[Math.min(7, d0 + i)]; j.poste = Math.min(7, d0 + i); if (j.devant) { j.but.copy(j.devant.p); j.butAngle = j.devant.a; } else { j.but.copy(q.pied); j.butAngle = q.l; } if (!j.pos) { j.pos = j.but.clone(); j.angle = j.butAngle; } });
    if (['question', 'accueil', 'mur'].includes(planCourant)) viser(planCourant);
  }
  function mettreDevant(id, p, a, direct) { const j = joueurs.get(id); if (!j) return; j.devant = p ? { p: S(p), a } : null; (p ? avant : arriere).add(j.g); placer(); if (direct || !p) { j.pos.copy(j.but); j.angle = j.butAngle; } }
  const lumiere = (vert, frag) => new THREE.ShaderMaterial(Object.assign({ side: THREE.DoubleSide }, ADD, { uniforms: { c: { value: new THREE.Color('#FFE7A0') }, k: { value: 0 }, t: { value: 0 } }, vertexShader: vert, fragmentShader: frag }));
  // les touches de danse du téléphone : le personnage danse à sa place, sous un projecteur de sa couleur
  const pistes = new Map(), coneDanse = new THREE.CylinderGeometry(0.34, 0.95, 4.6, 48, 1, true);
  function danser(id, danse, couleur) {
    const j = joueurs.get(id); if (!j || !j.perso.visible) return; const nom = 'danse_' + danse, u = j.perso.userData; if (!u.clips || !u.clips[nom]) return;
    const clip = u.clips[nom], duree = clip.getClip().duration * clip.repetitions;
    if (!pistes.has(id)) { const m = lumiere('varying vec2 u; varying float n; void main(){ u = uv; n = abs(normalize(normalMatrix * normal).z); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', 'uniform vec3 c; uniform float k; varying vec2 u; varying float n; void main(){ gl_FragColor = vec4(c, k * pow(max(u.y, 0.), 1.5) * n * n * .34); }'); m.uniforms.c.value.set(couleur).lerp(tmpC.set('#ffffff'), 0.25); const r = new THREE.Mesh(coneDanse, m); (j.devant ? avant : arriere).add(r); pistes.set(id, { r, fin: 0, j }); }
    dire('danse', id, danse, couleur, duree); Object.assign(pistes.get(id), { fin: temps + duree, debut: temps, danse }); jouer(j.perso, nom, 0.22);
  }
  // derrière un pupitre on ne voit pas les pieds : tout le corps marque le tempo, sans quitter sa place
  const ELAN = { dehanche: [0.11, 0.03, 0.10, 0], pompe: [0, 0.11, 0.03, 0], charleston: [0.24, 0.08, 0.12, 0.25], vague: [0.13, 0.03, 0.08, 0], pas: [0.32, 0.07, 0.07, 0.35], moonwalk: [0.42, 0.015, -0.10, 1.0], dab: [0.06, 0.05, 0.02, 0], etoile: [0.05, 0.17, 0, 0], canard: [0.07, 0.05, 0.05, 0], twist: [0.09, 0.04, 0.05, 0.45] };
  function elan(id, o) {
    const p = pistes.get(id); o.x = o.y = o.z = o.r = 0; if (!p || !p.danse) return o; const lisse = (v) => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); }, k = lisse((temps - p.debut) / 0.35) * lisse((p.fin - temps) / 0.35), [a, h, i, r] = ELAN[p.danse] || ELAN.dehanche, b = (temps - p.debut) * 118 / 60 * Math.PI, l = p.danse === 'moonwalk' ? b / 3 : b / 2;
    o.x = a * Math.sin(l) * k; o.y = h * Math.abs(Math.sin(b)) * k; o.z = -i * Math.sin(l) * k; o.r = r * Math.cos(l) * (p.danse === 'moonwalk' ? -1 : 1) * k; return o;
  }
  const oElan = { x: 0, y: 0, z: 0, r: 0 };
  function quitterPiste(id) { const p = pistes.get(id); if (!p) return; p.r.removeFromParent(); p.r.material.dispose(); pistes.delete(id); }
  function majPistes(t, dt) { for (const [id, p] of pistes) { const u = p.r.material.uniforms.k, fini = t > p.fin || !joueurs.has(id); u.value += ((fini ? 0 : 0.8 + 0.2 * Math.sin(t * 6.2)) - u.value) * Math.min(1, dt * 7); if (p.j.pos) p.r.position.copy(p.j.pos).add(V(0, 2.3, 0)); if (fini && u.value < 0.02) quitterPiste(id); } }
  const tetePos = (j, dy = 0) => j.perso.userData.tete.getWorldPosition(V(0, 0, 0)).add(V(0, dy, 0));

  // ------------------------------------------------------------ caméra : une vue, et un cadre dans cette vue
  let planCourant = 'accueil', nomVue = 'question', debutPlan = 0, vitesseCadre = 1.6, secousseCam = 0, minuteries = [], joueurVise = null, vie = 0.03;
  let nomAffiche = 'question'; const cadre = { x: 0.5, y: 0.5, w: 1 }, but = { x: 0.5, y: 0.5, w: 1 }, horloge = new THREE.Clock(); let temps = 0;
  const MISES = {                                       // vue, cadre (centre x, y, largeur), place des hôtes : [qui, fond, gauche, angle]
    ciel: ['large', [0.52, 0.40, 1], []], large: ['large', [0.53, 0.47, 0.62], [['guz', -0.4, 0.75, -0.3], ['eve', -0.4, -0.75, -0.3]]],
    hote: ['hote', [0.54, 0.5, 0.92], [['guz', -0.75, 0.22, 0.05], ['eve', -0.55, -0.86, -0.1]]], hoteCote: ['hote', [0.37, 0.52, 0.74], [['guz', -0.75, 0.22, 0.05], ['eve', -0.55, -0.86, -0.1]]],
    annonce: ['hote', [0.52, 0.44, 0.64], [['guz', -0.75, 1.0, 0.12]]],                    // Guz à gauche, le nom de la manche à côté de lui
    aide: ['hote', [0.53, 0.44, 0.84], [['eve', -0.55, -2.0, -0.22]]], duo: ['hote', [0.53, 0.45, 0.88], [['guz', -0.6, 1.95, 0.25], ['eve', -0.55, -2.0, -0.22]]],
    introEve: ['hote', [0.60, 0.46, 0.80], [['eve', -0.55, -1.75, -0.16]]], introGuz: ['hote', [0.5, 0.5, 0.94], [['guz', -0.75, 0.0, 0], ['eve', -0.55, -2.05, -0.22]]], introSerre: ['hote', [0.5, 0.42, 0.66], [['guz', -0.75, 0.0, 0]]],
    public1: ['public1', [0.5, 0.5, 0.94], []], public2: ['public2', [0.5, 0.5, 0.94], []], salle: ['salle', [0.5, 0.5, 0.96], [['guz', -1.2, 1.0, 0], ['eve', -1.0, -0.6, 0]]],
    podium: ['hote', [0.5, 0.5, 0.96], [['guz', -0.3, -2.15, 0.2], ['eve', -0.2, 0.55, -0.05]]], cadeau: ['cadeau', [0.5, 0.5, 0.96], null], gros: ['gros', [0.5, 0.5, 0.98], null],
  };
  function viser(nom) {
    const n = Math.max(1, ordre.length), i0 = Math.max(0, Math.floor((8 - n) / 2)), a = (window.innerWidth || 16) / (window.innerHeight || 9);
    if (nom === 'question') { const W = Math.max(...ordre.map((id) => Math.abs(POSTES[joueurs.get(id).poste].p.x)), 1.1), demi = Math.min(0.5, (W + (W > 5 ? 1.35 : 2.05)) * 27 / 36 / (12.2 - (W > 5 ? 1.6 : 0))); but.w = Math.max(0.5, demi * 2); but.x = 0.5; nomVue = 'question'; if (n === 7) but.w = 1; if (n % 2) but.x = 0.5 - 0.075 * 0.72; but.y = Math.min(0.58, 1 - but.w / 2); void i0; void a; }
    if (nom === 'mur') { const W = Math.max(...ordre.map((id) => Math.abs(POSTES[joueurs.get(id).poste].p.x)), 1.1); nomVue = 'mur'; but.w = Math.min(1, Math.max(0.74, (W + 1.05) / 5.4)); but.x = 0.5; but.y = Math.max(0.10 + but.w / 2, 0.50); }
    if (nom === 'accueil') { nomVue = 'accueil'; but.w = n <= 4 ? 0.74 : 0.98; but.x = n <= 4 ? 0.56 : 0.5; but.y = n <= 4 ? 0.56 : 0.5; }
  }
  function plan(nom, o = {}) {
    if (!enRegie) regie = null;
    if (nom === 'ovni') { plan('question', o); placerHotes([], true); but.w = Math.min(1, Math.max(0.70, but.w * 1.16)); but.y = Math.max(but.w / 2, Math.min(1 - but.w / 2, 0.43)); if (o.direct) { Object.assign(cadre, but); cadre.w = Math.min(1, but.w * 1.03); } planCourant = 'ovni'; return; }
    const avantVue = nomVue; planCourant = nom; joueurVise = null; vitesseCadre = o.raideur || 1.4; vie = 0.03;
    const mise = MISES[nom];
    if (nom === 'question' || nom === 'accueil' || nom === 'mur') { viser(nom); placerHotes(nom === 'mur' ? [] : nom === 'question' ? hotesQuestion() : [['guz', -1.5, -2.75, -0.35], ['eve', -1.3, -3.75, -0.45]], true); if (nom === 'accueil' && ordre.length > 4) placerHotes([], true); }
    else { const m = mise || MISES.large; nomVue = m[0]; [but.x, but.y, but.w] = m[1]; if (m[2]) placerHotes(m[2], avantVue !== m[0] || o.direct); }
    if (!['accueil', 'large'].includes(nom)) for (const id of [...pistes.keys()]) quitterPiste(id);
    if (nom === 'question') for (const j of joueurs.values()) if ((j.perso.userData.nom || '').startsWith('danse_')) jouer(j.perso, 'idle');
    if (!['cadeau', 'gros', 'podium'].includes(nom)) for (const j of joueurs.values()) if (j.devant) mettreDevant(j.id, null);
    vue(nomVue);
    if (o.direct || avantVue !== nomVue) { Object.assign(cadre, but); cadre.w = Math.min(1, but.w * 1.035); debutPlan = temps; }
  }
  const hotesQuestion = () => { const x = but.w * 6.8 * 0.83; return ordre.some((id) => Math.abs(POSTES[joueurs.get(id).poste].p.x) > 5) ? [] : [['guz', 0.6, x, 0.28], ['eve', 0.6, -x, -0.28]]; };
  function planJoueur(id, o = {}) {
    if (!enRegie) regie = null;
    const j = joueurs.get(id); if (!j) return plan('large');
    const v = 'joueur' + j.poste, V_ = vue(v);
    if (!V_.T) {                                     // sa vue n'est pas chargée : gros plan dans la vue générale en attendant
      const c = CAMERAS.question, k = new THREE.PerspectiveCamera(2 * Math.atan(20.25 / 2 / c.f) * 180 / Math.PI, 16 / 9, 0.1, 80), p = POSTES[j.poste].p.clone(); k.position.copy(S(c.p)); k.lookAt(S(c.v)); k.updateMatrixWorld(); p.y = SCENE + 1.25; p.project(k);
      planCourant = 'joueur'; joueurVise = id; nomVue = 'question'; but.w = 0.36; but.x = (p.x + 1) / 2; but.y = (1 - p.y) / 2; Object.assign(cadre, but); placerHotes([], true); V_.pret.then(() => { if (V_.T && joueurVise === id && planCourant === 'joueur') planJoueur(id, o); }); return;
    }
    const change = nomVue !== v; planCourant = 'joueur'; joueurVise = id; nomVue = v; but.x = 0.5; but.y = 0.5; but.w = o.distance ? 1 : 0.86; if (o.bas) { but.w = o.distance ? 0.88 : 0.76; but.y = 0.205 - 0.05 * (but.w - 0.76) / 0.12 + but.w / 2; } vitesseCadre = 0.8; vie = 0.02; placerHotes([], true); vue(v);
    if (o.serre) {                                   // gros plan sur le visage, où qu'il soit : le petit est sur sa marche, le grand dépasse
      const c = CAMERAS[v], k = new THREE.PerspectiveCamera(2 * Math.atan(20.25 / 2 / c.f) * 180 / Math.PI, 16 / 9, 0.1, 80), p = j.g.position.clone(), w = o.serre; k.position.copy(S(c.p)); k.lookAt(S(c.v)); k.updateMatrixWorld(); p.y += tailleYeux(j.perso) * 1.3 * HUMAIN; p.project(k);
      but.w = w; but.x = Math.max(w / 2, Math.min(1 - w / 2, (p.x + 1) / 2 + (o.cote || 0) * w)); but.y = Math.max(w / 2, Math.min(1 - w / 2, (1 - p.y) / 2 + w * (o.baisse ?? 0.10))); Object.assign(cadre, but); debutPlan = temps; vie = 0; vitesseCadre = 0.45; if (o.vers) { but.w = o.vers; but.y += (o.vers - w) * (o.baisse ?? 0.10); } return;
    }
    if (change) { Object.assign(cadre, but); cadre.w = Math.min(1, but.w * 1.12); }
  }
  // ------------------------------------------------------------ la réalisation : on coupe d'un plan à l'autre comme à la télé
  // `bas` : le tiers bas de l'image est pris par la question, les visages se cadrent donc au-dessus
  let regie = null, enRegie = false;
  const GROUPES = { trio: [2, 5], trioD: [0, 3], trioG: [4, 7] };
  const groupeDe = (id) => { const p = joueurs.get(id) ? joueurs.get(id).poste : 3; return ordre.length <= 4 ? 'trio' : p <= 3 ? 'trioD' : 'trioG'; };
  function planGroupe(nom, vise) {
    const V_ = vue(nom); if (!V_.T) { V_.pret.then(() => { if (regie && regie.plan === nom && V_.T) { enRegie = true; planGroupe(nom, vise); enRegie = false; } }); return plan('question', { direct: true }); }
    const c = CAMERAS[nom], k = new THREE.PerspectiveCamera(2 * Math.atan(20.25 / 2 / c.f) * 180 / Math.PI, 16 / 9, 0.1, 80), [a, b] = GROUPES[nom]; k.position.copy(S(c.p)); k.lookAt(S(c.v)); k.updateMatrixWorld(); let g = 1, d = 0;
    for (const id of ordre) { const p = joueurs.get(id).poste; if (p < a || p > b) continue; const x = (POSTES[p].p.clone().project(k).x + 1) / 2; g = Math.min(g, x); d = Math.max(d, x); }
    planCourant = 'groupe'; joueurVise = null; nomVue = nom; vitesseCadre = 0.24; vie = 0.02; placerHotes([], true);
    const large = Math.min(1, d - g + 0.24), w = Math.max(0.56, Math.min(0.70, large)), sens = Math.random() < 0.5, a0 = Math.min(1 - w / 2, Math.max(w / 2, g - 0.12 + w / 2)), a1 = Math.max(w / 2, Math.min(1 - w / 2, d + 0.12 - w / 2)), y = Math.max(0, 0.255 - 0.30 * w) + w / 2;
    if (vise && joueurs.has(vise)) { const x = (POSTES[joueurs.get(vise).poste].p.clone().project(k).x + 1) / 2, l = Math.min(w, 0.60); but.w = l; but.x = Math.max(l / 2, Math.min(1 - l / 2, x)); Object.assign(cadre, but); cadre.w = Math.min(1, l * 1.08); }
    else if (large <= w + 0.04) { but.w = w; but.x = (a0 + a1) / 2; Object.assign(cadre, but); cadre.w = Math.min(1, w * 1.06); } else { but.w = w; but.x = sens ? a1 : a0; cadre.x = sens ? a0 : a1; cadre.w = w; }
    but.y = y; cadre.y = y; debutPlan = temps;
  }
  const COUPES = { normal: ['general', 'groupe', 'visage', 'general', 'visage', 'groupe', 'visage'], image: ['general', 'visage', 'general', 'groupe'], vise: ['groupe', 'visage', 'general', 'visage'], ecoute: ['general', 'groupe', 'public', 'visage', 'groupe', 'visage'],
    ballon: ['general', 'groupe', 'general', 'visage'], echo: ['groupe', 'visage', 'general', 'visage'], dessin: ['artiste', ...Array(11).fill('general')], quidenous: ['general', 'groupe', 'visage', 'groupe'] }, DUREES = { general: 5.4, groupe: 4.4, visage: 3.4, public: 2.8, artiste: 3.0 };
  function planSuivant() {
    const R = regie; if (!R) return; const n = R.n++; let nom, duree, sorte;
    if (n === 0 && R.hote) { nom = 'hote'; duree = R.hote; }
    else {
      const G = R.vise ? [groupeDe(R.vise)] : ordre.length <= 4 ? ['trio'] : ['trioD', 'trioG'], k = n - (R.hote ? 1 : 0), C = COUPES[R.genre] || (R.vise ? COUPES.vise : COUPES.normal); sorte = C[k % C.length]; duree = DUREES[sorte] * (R.genre === 'dessin' && sorte === 'general' ? 1.5 : 1);
      if (sorte === 'general') nom = R.genre === 'image' || R.genre === 'dessin' ? 'mur' : general(); else if (sorte === 'artiste') nom = joueurs.has(R.artiste) ? R.artiste : 'mur'; else if (sorte === 'public') nom = Math.random() < 0.5 ? 'public1' : 'public2';
      else if (sorte === 'groupe') nom = G[(R.g = (R.g ?? -1) + 1) % G.length];
      else { const L = R.vise ? [R.vise] : ordre.filter((id) => joueurs.get(id).donnees.connecte && !joueurs.get(id).donnees.elimine && id !== R.dernier); nom = L.length ? L[Math.floor(Math.random() * L.length)] : G[0]; R.dernier = nom; }
    }
    R.plan = nom; R.fin = temps + duree / (R.v || 1); enRegie = true; if (GROUPES[nom]) planGroupe(nom, R.vise); else if (joueurs.has(nom)) planJoueur(nom, { bas: true }); else plan(nom === 'hote' ? 'hoteCote' : nom, { direct: true }); enRegie = false;
  }
  /** o : { mur: secondes sur le grand écran d'abord, hote: secondes sur Guz avant les joueurs, vise: joueur à suivre, v: vitesse du jeu } */
  function realiser(o = {}) { if (!ordre.length) return plan('question'); if (o.genre === 'soucoupe') return plan('ovni', { direct: true }); regie = { n: 0, fin: 0, ...o }; if (o.mur > 0) { regie.plan = 'mur'; regie.fin = temps + o.mur; enRegie = true; plan('mur', { direct: true }); enRegie = false; } else planSuivant(); }
  function coupeGroupe(id) { regie = null; if (ordre.length > 4 && !id) return plan('question', { direct: true }); enRegie = true; planGroupe(id ? groupeDe(id) : 'trio', id); enRegie = false; }
  function sequence(etapes) { minuteries.forEach(clearTimeout); minuteries = etapes.map(([ms, fn]) => setTimeout(fn, ms)); }

  // ------------------------------------------------------------ effets
  const roquette = new THREE.Group(), eR = { porteur: null, t: 0, vol: null, angle: 0 };
  { const B = toon('#F6F4EF', { roughness: 0.25 }), R = toon('#E2231A', { roughness: 0.2 }), o = new THREE.Group(); o.add(pose(new THREE.Mesh(G.capsule(0.16, 0.42), B), 0, 0, 0), pose(new THREE.Mesh(G.cone(0.155, 0.28, 28), R), 0, 0.47, 0), pose(new THREE.Mesh(G.sphere(0.075, 20, 14), toon('#1B57B8', { roughness: 0.1 })), 0, 0.1, 0.13)); for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; o.add(pose(new THREE.Mesh(G.boite(0.035, 0.26, 0.2), R), Math.sin(a) * 0.2, -0.28, Math.cos(a) * 0.2, 0, a, 0)); }
    const f = new THREE.Mesh(new THREE.CylinderGeometry(0.0, 0.115, 0.62, 28, 8, true), pouvoirs.mFlamme); pose(f, 0, -0.62, 0, Math.PI); o.add(f); const l = lueur('#FF7A2E', 0.9); l.position.y = -0.55; o.add(l); roquette.userData.flamme = f; roquette.add(o); roquette.visible = false; avant.add(roquette); }
  // de loin elle tourne autour de la tête ; en gros plan elle passe derrière, plus petite, jamais devant l'objectif
  const orbite = (j, a) => { if (nomAffiche.startsWith('joueur')) { const c = tetePos(j, 0.16); return V(c.x + Math.cos(a) * 0.60, c.y + Math.sin(a * 2) * 0.07, c.z - 0.34 + Math.sin(a) * 0.16); } const c = tetePos(j, 0.28); return V(c.x + Math.cos(a) * 0.62, c.y + Math.sin(a * 2) * 0.09, c.z + Math.sin(a) * 0.62); };
  const tirs = [], eclats = [], geoEclat = G.sphere(0.06, 8, 6);
  const tomates = creerTomates({ avant, sol: SCENE }), ballons = creerBallons({ avant, sol: SCENE }), soucoupe = creerSoucoupe({ avant, sol: SCENE, halo }); let verdictS = { uid: null, t: 0 };
  // chaque ballon est au bord du pupitre, à la gauche du joueur : on voit les deux
  const placeBallon = (id) => { const j = joueurs.get(id); if (!j || j.poste == null || !j.donnees.connecte) return null; const q = POSTES[j.poste], s = sondes.pres(q.dome); return { p: q.dome.clone().add(V(Math.cos(q.l) * 0.50, -0.02, -Math.sin(q.l) * 0.50)), couleur: D.couleurs[j.donnees.couleur], env: s && s.env ? s.env.texture : null }; };
  let epreuve = null;
  function majEpreuve(E, dt, t) {
    const e = E && E.e, q = e && e.question, x = q && q.epreuve && ['question', 'resultat'].includes(e.phase) ? q.epreuve : null; epreuve = x; const B = x && x.type === 'ballon' ? { ...x, uid: q.uid } : null;
    if (B && e.phase === 'resultat') for (const [id, r] of Object.entries((e.resultat && e.resultat.resultats) || {})) ballons.gagne(id, !!r.gros);
    if (x && x.type === 'soucoupe') {
      const fini = e.phase === 'resultat'; if (!fini) verdictS.uid = null; else if (verdictS.uid !== q.uid) verdictS = { uid: q.uid, t }; soucoupe.avancer(x, q, joueurs, ordre, E.now, dt, t, fini ? (t - verdictS.t) * (e.vitesse || 1) : null, (quoi, id) => {
        const j = joueurs.get(id); if (quoi === 'avale') { eclater(soucoupe.position.clone().add(V(0, -0.4, 0)), ['#7CFFB6', '#ffffff', D.couleurs[j.donnees.couleur]], 12, 3.0, 0.4); } else { fumer(V(j.g.position.x, SCENE, j.g.position.z), 10, '#c9ffe0', 0.8); j.secousse = 0.8; jouer(j.perso, sait(j.perso, 'sursaute') ? 'sursaute' : 'faux', 0.05); } if (api.surSoucoupe) api.surSoucoupe(quoi, id); }, e.vitesse || 1);
    } else if (soucoupe.la) soucoupe.avancer(null, null, joueurs);
    ballons.avancer(B, B ? ordre : [], placeBallon, E ? E.now : 0, dt, t, e && e.phase === 'resultat');
  }
  function eclater(pos, couleurs, n, force, taille = 1) { for (let i = 0; i < n; i++) { const m = new THREE.Mesh(geoEclat, basic(couleurs[i % couleurs.length])); m.position.copy(pos); m.scale.setScalar(taille * (0.5 + Math.random())); avant.add(m); eclats.push({ m, v: V(Math.random() - 0.5, Math.random() * 0.9 + 0.1, Math.random() - 0.5).normalize().multiplyScalar(force * (0.5 + Math.random())), t: 0, vie: 0.8 + Math.random() * 0.6 }); } }
  // ------------------------------------------------------------ la tomate : il la soupèse, il arme, on coupe en plein vol, l'autre la voit venir, et splatch
  const os_ = (j, n) => j.perso.userData.modele && j.perso.userData.modele.getObjectByName(n), devantLui = (j) => V(Math.sin(j.angle), 0, Math.cos(j.angle));
  function dansLaMain(L) {                                                       // posée au creux de la paume, quelle que soit la pose de la main
    const c = L.cote, H = os_(L.jd, 'hand_' + c), M = os_(L.jd, 'middle_01_' + c), I = os_(L.jd, 'index_01_' + c), P = os_(L.jd, 'pinky_01_' + c), p = L.m.position; if (!H || !M || !I || !P) { p.copy(tetePos(L.jd, 0.1)); return; }
    const a = H.getWorldPosition(V(0, 0, 0)), f = M.getWorldPosition(V(0, 0, 0)).sub(a), n = f.clone().cross(P.getWorldPosition(V(0, 0, 0)).sub(I.getWorldPosition(V(0, 0, 0)))).normalize(); if (!L.sens && L.t > 0.15) L.sens = n.y > 0 ? 1 : -1; const u = Math.max(0, Math.min(1, (L.t - 0.27) / 0.29));
    p.copy(a).addScaledVector(f, 0.95).addScaledVector(n, (L.sens || (c === 'r' ? 1 : -1)) * L.rayon * 0.92); p.y += 0.62 * u * (1 - u); L.m.rotation.x = u * Math.PI * 2; L.m.rotation.z = 0.5;
  }
  function lancerTomate(de, a, protege, quand = {}) {
    const ja = joueurs.get(a), jd = joueurs.get(de); if (!ja) return; const seul = !jd || jd === ja || !sait(jd.perso, 'vise'), m = tomates.entiere(), M = seul ? null : mainDe(jd.perso); avant.add(m); m.visible = !seul;
    const L = { m, ja, jd: seul ? null : jd, protege, quand, miroir: !seul && !!quand.miroir, t: 0, rayon: 0.09, cote: M && M.cote, lache: seul ? 0.30 : 0.95, duree: seul ? 0.58 : 0.72 }; for (let i = tirs.length - 1; i >= 0; i--) if (tirs[i].ja === ja && !tirs[i].fait) { tirs[i].m.removeFromParent(); tirs.splice(i, 1); } tirs.push(L); regie = null;
    if (!seul) { m.scale.setScalar(L.rayon); jd.suivi = () => tetePos(ja).lerp(cam.position, 0.55); planJoueur(de, { serre: 0.58, baisse: 0.14 }); jouer(jd.perso, 'vise', 0.12); }
  }
  function avancerTirs(dt, vite) {
    for (let i = tirs.length - 1; i >= 0; i--) {
      const L = tirs[i], ja = L.ja; L.t += dt * vite; if (!joueurs.has(ja.id)) { L.m.removeFromParent(); tirs.splice(i, 1); continue; }
      if (L.fait) {                                                               // après le choc : il s'essuie, il secoue la main, il cherche le coupable
        const t = L.t - L.fait, M = L.M; if (!L.essuye && t > 1.86) { L.essuye = true; tomates.essuyer(ja, M.cote === 'r' ? -1 : 1, M.libre); if (L.quand.essuie) L.quand.essuie(); }
        if (!L.secoue && t > 2.64) { L.secoue = true; const o = M.libre && os_(ja, 'middle_01_' + M.cote); if (o) tomates.gicler(o.getWorldPosition(V(0, 0, 0)), devantLui(ja).multiplyScalar(0.5).add(V(M.cote === 'r' ? -0.8 : 0.8, -0.5, 0))); if (L.jd) { const d = L.jd; ja.suivi = () => tetePos(d).lerp(cam.position, 0.42); } }
        if (t > (L.jd ? 3.75 : 2.6)) { ja.suivi = null; tirs.splice(i, 1); if (L.quand.fin) L.quand.fin(); } continue;
      }
      if (L.m.visible) { const s = sondes.pres(L.t > L.lache ? ja.g.position : L.jd.g.position); if (s && s.env) tomates.lumiere(s.env.texture); }
      if (!L.vu && L.t > L.lache - 0.05) { L.vu = true; ja.suivi = () => { const k = L.t < L.lache ? 0 : Math.min(1, (L.t - L.lache) / L.duree); return L.m.position.clone().lerp(cam.position, 0.30 + 0.55 * k); }; jouer(ja.perso, sait(ja.perso, 'voit') ? 'voit' : 'idle', 0.10); }
      if (L.t < L.lache) { if (L.jd) dansLaMain(L); continue; }
      const tete = tetePos(ja, 0), f = devantLui(ja), c = V(f.z, 0, -f.x);
      if (!L.de) { L.m.visible = true; L.sg = Math.random() < 0.5 ? -1 : 1; if (L.jd) { dansLaMain(L); L.de = L.m.position.clone(); } else L.de = tete.clone().addScaledVector(f, 2.5).addScaledVector(c, 0.75 * L.sg).add(V(0, 0.15, 0)); dire('tomate', L.jd ? L.jd.id : null, ja.id, L.duree / vite, L.sg, !!L.protege); if (L.quand.part) L.quand.part(); }
      if (!L.coupe && L.t > L.lache + (L.jd ? 0.13 : 0.02)) { L.coupe = true; if (L.jd) L.jd.suivi = null; planJoueur(ja.id, L.jd ? { serre: 0.39, vers: 0.32 } : { serre: 0.46, vers: 0.37 }); if (L.quand.coupe) L.quand.coupe(); }
      const k = Math.min(1, (L.t - L.lache) / L.duree), b = tete.addScaledVector(f, 0.15), h = L.jd ? L.de.clone().lerp(b, 0.70).addScaledVector(f, 1.45).add(V(0, 0.42, 0)) : L.de.clone().lerp(b, 0.5).add(V(0, 0.42, 0)), q = 1 - k; L.m.position.set(0, 0, 0).addScaledVector(L.de, q * q).addScaledVector(h, 2 * q * k).addScaledVector(b, k * k); L.m.scale.setScalar(L.rayon + (0.115 - L.rayon) * k); L.m.rotation.x += dt * 13; L.m.rotation.y += dt * 4; if (L.protege && k > 0.3) ja.touche = temps;
      if (k < 1) continue;
      if (L.miroir) {                                                            // un miroir : elle rebondit, et c'est le lanceur qui la voit revenir
        const c = L.ja, d = L.jd; L.miroir = false; eclater(b, ['#ffffff', '#CFEFFF', '#8FD3FF'], 16, 3, 0.35); effets.flash(0.35, 0.45, 0.6); c.suivi = null; jouer(c.perso, sait(c.perso, 'rit') ? 'rit' : 'bon', 0.15);
        L.ja = d; L.jd = c; L.de = L.m.position.clone(); L.lache = L.t; L.duree = 0.85; L.coupe = false; d.suivi = () => { const u = Math.min(1, (L.t - L.lache) / L.duree); return L.m.position.clone().lerp(cam.position, 0.30 + 0.55 * u); }; jouer(d.perso, sait(d.perso, 'voit') ? 'voit' : 'idle', 0.10); dire('tomate', c.id, d.id, L.duree / vite, 1, false); if (L.quand.rebond) L.quand.rebond(); continue;
      }
      L.m.removeFromParent(); L.fait = L.t; ja.suivi = null; L.M = mainDe(ja.perso);
      if (L.protege) { b.addScaledVector(f, 0.35); tomates.gicler(b, f.clone().multiplyScalar(1.1).add(V(0, 0.9, 0)), 34); ja.bulle.material.uniforms.choc.value = 1; ja.touche = temps + 0.7; secousseCam = Math.max(secousseCam, 0.5); setTimeout(() => jouer(ja.perso, 'bon', 0.3), 650 / vite); L.essuye = L.secoue = true; }
      else { tomates.ecraser(ja, tetePos(ja, 0)); ja.secousse = 0.25; secousseCam = Math.max(secousseCam, 0.85); jouer(ja.perso, sait(ja.perso, 'tomate') ? 'tomate' : 'touche', 0.045); }
      if (L.quand.arrive) L.quand.arrive();
    }
  }
  // le public aussi a des tomates : celle-là est pour un présentateur
  const jets = [];
  function tomateHote(id, quand = {}) {
    const h = hotes[id]; if (!h || !h.vu || !h.p.userData.tete) return false; const m = tomates.entiere(), b = tetePos({ perso: h.p }), de = b.clone().lerp(cam.position, 0.62).add(V(0.9, -0.25, 0)); m.scale.setScalar(0.09); avant.add(m); const s = sondes.pres(h.g.position); if (s && s.env) tomates.lumiere(s.env.texture);
    if (!h.faux) h.faux = { id: '_' + id, perso: h.p, g: h.g }; jets.push({ m, h, de, t: 0, quand, fait: false }); return true;
  }
  function majJets(dt) {
    for (let i = jets.length - 1; i >= 0; i--) {
      const L = jets[i], h = L.h; L.t += dt; if (!h.vu) { L.m.removeFromParent(); tomates.nettoyer(h.faux); jets.splice(i, 1); continue; }
      if (L.fait) { const t = L.t - 0.5; if (!L.essuye && t > 1.5) { L.essuye = true; tomates.essuyer(h.faux, 1, false); } if (t > 3.4) { tomates.nettoyer(h.faux); jets.splice(i, 1); } continue; }
      const k = Math.min(1, L.t / 0.5), b = tetePos({ perso: h.p }), d = b.clone().sub(L.de).normalize(); b.addScaledVector(d, -0.13); L.m.position.lerpVectors(L.de, b, k); L.m.position.y += Math.sin(Math.PI * k) * 0.28; L.m.rotation.x += dt * 13; L.m.rotation.y += dt * 4; if (k < 1) continue;
      L.fait = true; L.m.removeFromParent(); tomates.ecraser(h.faux, tetePos({ perso: h.p })); secousseCam = Math.max(secousseCam, 0.7); jouer(h.p, sait(h.p, 'tomate') ? 'tomate' : sait(h.p, 'sursaute') ? 'sursaute' : 'gag', 0.05); if (L.quand.arrive) L.quand.arrive();
    }
  }
  const NB = 320, confettis = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.075, 0.045), basic('#ffffff', { side: THREE.DoubleSide }), NB), conf = [], m4 = new THREE.Object3D();
  for (let i = 0; i < NB; i++) { conf.push({ x: (Math.random() - 0.5) * 9, y: Math.random() * 5, z: -1 + Math.random() * 6, v: 0.7 + Math.random() * 0.9, r: Math.random() * 6, vr: 2 + Math.random() * 5 }); confettis.setColorAt(i, tmpC.set(['#FF4B3A', '#FFD23F', '#2EE6C5', '#FF7AC6', '#7C8CFF', '#ffffff'][i % 6])); }
  confettis.visible = false; confettis.frustumCulled = false; avant.add(confettis);
  let pouls = 0, coup = 0;

  // ------------------------------------------------------------ où chacun regarde
  const attention = { p: null, fin: 0 }, scenePoint = S([-2.2, 0, 1.75]);
  function regarder(id, duree = 3.5) { const j = joueurs.get(id) || hotes[id]; if (!j) return; attention.id = id; attention.fin = temps + duree; }
  function majRegards(t) {
    if (gros && gros.A && gros.ta > -0.6 && gros.ta < gros.A.duree + 5) { const o = gros.oeil || (gros.oeil = V(0, 1.4, 0)); gros.A.centreDe(o); for (const x of [...joueurs.values(), ...Object.values(hotes)]) { const u = (x.perso || x.p).userData; u.cible = o; x.prochain = 0; } return; }
    if (soucoupe.la) { const o = soucoupe.oeil || (soucoupe.oeil = V()); o.copy(soucoupe.position); for (const x of [...joueurs.values(), ...Object.values(hotes)]) { (x.perso || x.p).userData.cible = o; x.prochain = 0; } return; }
    const cible = t < attention.fin ? joueurs.get(attention.id) || hotes[attention.id] : null;
    const tete = (x, v) => { const p = x.perso || x.p; return p.userData.tete ? p.userData.tete.getWorldPosition(v) : v.copy(x.g.position).add(V(0, 1.6, 0)); };
    for (const [id, j] of joueurs) {
      const u = j.perso.userData; j.oeil = j.oeil || V(0, 1.5, 4);
      if (cible && cible !== j) { tete(cible, j.oeil); j.prochain = 0; }
      else if (t > (j.prochain || 0)) {
        j.prochain = t + 1.6 + Math.random() * 3.4; const d = Math.random(), i = ordre.indexOf(id), voisin = joueurs.get(ordre[i + (Math.random() < 0.5 ? 1 : -1)]);
        if (d < 0.26 && voisin) tete(voisin, j.oeil); else if (d < 0.42) j.oeil.copy(cam.position); else if (d < 0.54 && j.poste != null) j.oeil.copy(POSTES[j.poste].dome); else j.oeil.copy(scenePoint).add(V((Math.random() - 0.5) * 1.4, (Math.random() - 0.5) * 0.3, 0));
      }
      if (j.suivi) j.oeil.copy(j.suivi()); u.cible = j.oeil;
    }
    hotes.guz.p.userData.cible = cible && cible !== hotes.guz ? tete(cible, hotes.guz.oeil = hotes.guz.oeil || V(0, 0, 0)) : cam.position; const e = hotes.eve; if (e) { e.oeil = e.oeil || V(0, 0, 0); e.p.userData.cible = (Math.sin(t * 0.37) > 0.25 && hotes.guz.vu) ? tete(hotes.guz, e.oeil) : cam.position; }
  }

  // ------------------------------------------------------------ ce que chacun fait selon le moment : réfléchir, guetter son buzzer, trembler, applaudir
  // ------------------------------------------------------------ l'intro : on sort du sol, dans la fumée
  const PLAN_SOL = new THREE.Plane(V(0, 1, 0), -SCENE - 0.002), COUPE = [PLAN_SOL], bouffees = [], trappes = []; let dessous = false;
  /** coupe quelqu'un au ras du sol, lui et ce qu'il porte. Le reste du plateau n'est pas touché : la carte graphique n'a que ses matières à refaire */
  function couperAuSol(x, oui) {
    if (!!x.coupe === oui) return; x.coupe = oui; const vus = new Set();
    x.g.traverse((m) => { if (m.material) for (const y of [].concat(m.material)) if (!vus.has(y)) { vus.add(y); const n = Math.max(0, (y.userData.coupe || 0) + (oui ? 1 : -1)); y.userData.coupe = n; if (y.leger) { if (y.uniforms.uSol) y.uniforms.uSol.value = n ? SCENE + 0.002 : -99; } else y.clippingPlanes = n ? COUPE : null; } });
  }
  // La carte graphique fabrique un programme par matière la première fois qu'elle la dessine, et l'image se fige pendant ce temps. On le fait d'avance, dans les conditions de l'image finale.
  /** g : ce qui va apparaître. auSol : sa version coupée au ras du sol. Rend une promesse, sans bloquer l'image */
  function chauffer(g, { scene = avant, auSol = false } = {}) {
    const cible = rendu.getRenderTarget(), plans = rendu.clippingPlanes; let p;
    try { if (TELE) adopter(g, leger.LUM[scene === avant ? 1 : 0]); rendu.clippingPlanes = auSol ? COUPE : []; rendu.setRenderTarget(TELE ? null : toileP); p = rendu.compileAsync(g, cam, scene); } catch (e) { p = Promise.resolve(); console.warn('GUZ, préparation :', e); }
    rendu.setRenderTarget(cible); rendu.clippingPlanes = plans; return Promise.race([p.catch(() => {}), new Promise((ok) => setTimeout(ok, 9000))]);
  }
  /** un nuage qui monte et s'étale ; `noir` : 0 blanc, 1 dans l'ombre */
  function fumer(p, n = 14, couleur = '#ffffff', force = 1) {
    for (let i = 0; i < n; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color: couleur, transparent: true, depthWrite: false, toneMapped: false, opacity: 0 })), a = Math.random() * Math.PI * 2, k = 0.35 + Math.random() * 0.65; m.position.copy(p).add(V(Math.cos(a) * 0.35 * k, 0.05 + Math.random() * 0.2, Math.sin(a) * 0.35 * k)); avant.add(m); bouffees.push({ m, v: V(Math.cos(a) * (0.9 + Math.random()) * force, (0.5 + Math.random() * 1.5) * force, Math.sin(a) * (0.9 + Math.random()) * force), t: -Math.random() * 0.12, vie: 1.1 + Math.random() * 1.1, r: 0.35 + Math.random() * 0.4 }); }
  }
  const mTrou = new THREE.MeshBasicMaterial({ color: '#05030c', transparent: true, depthWrite: false, toneMapped: false }), gTrou = new THREE.CircleGeometry(1, 48), gBord = new THREE.RingGeometry(0.93, 1.06, 64);
  function ouvrirTrappe(p, couleur = '#FFD98A', duree = 1.9) { const g = new THREE.Group(), trou = new THREE.Mesh(gTrou, mTrou), bord = new THREE.Mesh(gBord, basic(couleur, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); g.add(trou, bord); g.rotation.x = -Math.PI / 2; g.position.copy(p); g.position.y = SCENE + 0.012; g.scale.setScalar(0.001); g.renderOrder = -2; avant.add(g); trappes.push({ g, bord, t: 0, duree }); }
  /** quelqu'un attend sous le plateau (joueur ou hôte), puis monte */
  const quiEst = (id) => hotes[id] || joueurs.get(id);
  function enfouir(id, h = 1.95) { const x = quiEst(id); if (x) { x.sous = x.sousBut = h; x.vSous = 0; } }
  function monter(id, o = {}) {
    const x = quiEst(id); if (!x) return; x.sousBut = 0; x.raide = o.raide || 60; const p = x.g.position, c = o.couleur || '#ffffff';
    if (hotes[id]) ouvrirTrappe(p, '#FFD98A', o.duree || 1.9); fumer(V(p.x, SCENE, p.z), o.n || (hotes[id] ? 26 : 12), c, o.force || 1);
  }
  /** la trappe s'ouvre sous ses pieds : un sursaut, il tombe ; un peu plus tard il remonte juste assez pour voir la suite, les yeux au ras du pupitre */
  function tomber(id, { remonte = 3, reste = 0.42 } = {}) {
    const x = joueurs.get(id); if (!x || x.chute) return; x.chute = true; x.vSous = -1.5; x.reste = reste; x.remonteA = temps + remonte; jouer(x.perso, sait(x.perso, 'sursaute') ? 'sursaute' : 'touche', 0.05); fumer(V(x.g.position.x, SCENE, x.g.position.z), 16, '#cfd6ff', 0.9); dire('trappe', id);
  }
  function deterrer() { for (const x of [...Object.values(hotes), ...joueurs.values()]) { x.sous = x.sousBut = 0; x.vSous = 0; x.chute = false; x.remonteA = 0; couperAuSol(x, false); } for (const q of trappes.splice(0)) q.g.removeFromParent(); for (const b of bouffees.splice(0)) { b.m.removeFromParent(); b.m.material.dispose(); } }
  function majDessous(dt) {
    let oui = false;
    for (const x of [...Object.values(hotes), ...joueurs.values()]) {
      if (x.chute) { x.vSous += 11 * dt; x.sous += x.vSous * dt; if (x.sous > 2.4) { x.chute = false; x.sous = x.sousBut = 2.4; x.vSous = 0; secousseCam = Math.max(secousseCam, 0.45); fumer(V(x.g.position.x, SCENE, x.g.position.z), 10, '#ffffff', 0.7); } oui = oui || x.sous > 0.004; couperAuSol(x, x.sous > 0.004); continue; }
      if (x.remonteA && temps > x.remonteA && x.sousBut > 1) { x.remonteA = 0; x.sousBut = x.reste; x.raide = 22; }
      if (!x.sous && !x.sousBut) { couperAuSol(x, false); continue; } for (let r = dt; r > 0; r -= 0.008) { const h = Math.min(0.008, r); x.vSous = (x.vSous || 0) + ((x.sousBut - x.sous) * (x.raide || 60) - (x.vSous || 0) * 2 * Math.sqrt(x.raide || 60) * 0.62) * h; x.sous += x.vSous * h; } if (!x.sousBut && Math.abs(x.sous) < 0.002 && Math.abs(x.vSous) < 0.02) { x.sous = 0; x.vSous = 0; } if (x.sous > 0.004) oui = true; couperAuSol(x, x.sous > 0.004); if (hotes.guz === x || hotes.eve === x) x.p.position.y = -x.sous; }
    for (let i = trappes.length - 1; i >= 0; i--) { const q = trappes[i]; q.t += dt; const k = doux(q.t / 0.22) * (1 - doux((q.t - q.duree) / 0.35)); q.g.scale.setScalar(Math.max(0.001, 0.62 * k)); q.bord.material.opacity = 0.9 * k; if (q.t > q.duree + 0.4) { q.g.removeFromParent(); q.bord.material.dispose(); trappes.splice(i, 1); } }
    for (let i = bouffees.length - 1; i >= 0; i--) { const b = bouffees[i]; b.t += dt; if (b.t < 0) continue; b.v.multiplyScalar(Math.pow(0.12, dt)); b.m.position.addScaledVector(b.v, dt); const k = b.t / b.vie; b.m.scale.setScalar(b.r * (0.7 + 2.6 * Math.sqrt(k))); b.m.material.opacity = 0.34 * Math.min(1, b.t / 0.08) * (1 - k) ** 1.4; if (k >= 1) { b.m.removeFromParent(); b.m.material.dispose(); bouffees.splice(i, 1); } }
    if (oui !== dessous) { dessous = oui; rendu.localClippingEnabled = oui; }
  }

  // ------------------------------------------------------------ la couronne : elle flotte au-dessus du premier, et saute d'une tête à l'autre quand ça change
  const couronne = (() => {
    const g = new THREE.Group(), N = 7, S_ = N * 12, pos = [], idx = [], or = new THREE.MeshStandardMaterial({ color: '#FFC531', metalness: 0.45, roughness: 0.28, emissive: '#7a4a00', emissiveIntensity: 0.55, side: THREE.DoubleSide }), bijou = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.12, metalness: 0.1, emissive: c, emissiveIntensity: 0.35 });
    for (let i = 0; i <= S_; i++) { const a = i / S_ * Math.PI * 2, p = (i % 12) / 12, h = 0.42 + 0.62 * (1 - Math.abs(p - 0.5) * 2), r = 1 + 0.12 * h; pos.push(Math.cos(a) * 1, 0, Math.sin(a) * 1, Math.cos(a) * r, h, Math.sin(a) * r); if (i < S_) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals(); g.add(new THREE.Mesh(geo, or)); for (const [y, r] of [[0, 0.075], [0.34, 0.045]]) { const t = new THREE.Mesh(new THREE.TorusGeometry(1.02 + 0.1 * y, r, 12, 64), or); t.rotation.x = Math.PI / 2; t.position.y = y; g.add(t); }
    const C = ['#E3263B', '#2C7BE5', '#1FB574'], gp = new THREE.SphereGeometry(0.115, 18, 12); for (let i = 0; i < N; i++) { const a = (i + 0.5) / N * Math.PI * 2, p = new THREE.Mesh(gp, or), b = new THREE.Mesh(gp, bijou(C[i % 3])); p.position.set(Math.cos(a) * 1.13, 1.08, Math.sin(a) * 1.13); b.position.set(Math.cos(a) * 1.06, 0.18, Math.sin(a) * 1.06); b.scale.set(0.9, 0.9, 0.9); g.add(p, b); }
    const l = lueur('#FFD76A', 3.4); l.material.opacity = 0.26; l.position.y = 0.45; g.add(l); g.visible = false; g.scale.setScalar(0.001); arriere.add(g); return { g, id: null, vers: null, t: 9, de: new THREE.Vector3(), k: 0 };
  })();
  /** pose la couronne sur quelqu'un (nul : elle disparaît). Rend vrai si elle change de tête */
  function couronner(id) { const c = couronne, a = id && joueurs.has(id) ? id : null; if (a === c.id) return false; const change = !!c.id && !!a; if (change) { c.de.copy(c.g.position); c.t = 0; } else c.t = 9; c.id = a; return change; }
  function majCouronne(dt, t) {
    const c = couronne, j = c.id && joueurs.get(c.id), oui = !!j && j.perso.visible && !j.sous && !j.entree && !j.rapt; c.k += ((oui ? 1 : 0) - c.k) * Math.min(1, dt * 6); c.g.visible = c.k > 0.02; if (!c.g.visible) return;
    if (j) { const monde = j.devant ? avant : arriere; if (c.g.parent !== monde) monde.add(c.g); const b = tetePos(j, 0.40 + 0.022 * Math.sin(t * 2.1)); c.t += dt; const u = Math.min(1, c.t / 1.15); if (u < 1) { const e = doux(u); c.g.position.lerpVectors(c.de, b, e); c.g.position.y += Math.sin(Math.PI * e) * 0.85; c.g.rotation.z = Math.sin(Math.PI * e) * 0.5; if (Math.random() < dt * 30) eclater(c.g.position, ['#FFE48A', '#ffffff'], 1, 0.9, 0.18); } else { c.g.position.lerp(b, 1 - Math.exp(-dt * 11)); c.g.rotation.z = 0.06 * Math.sin(t * 1.3); } }
    c.g.rotation.y = t * 0.9; c.g.scale.setScalar(0.105 * c.k * (c.t < 1.5 && c.t > 1.1 ? 1 + 0.25 * Math.sin((c.t - 1.1) * 16) * (1.5 - c.t) : 1));
  }

  // ------------------------------------------------------------ l'intro : chacun arrive à sa façon (entrees.js)
  const entrees = creerEntrees({ avant, halo, fumer, eclater, soucoupe, eclairer: (g) => { const s = sondes.pres(V(0, SCENE, -1)); if (s && s.env) g.traverse((m) => { if (m.isMesh) for (const x of [].concat(m.material)) if (x.isMeshStandardMaterial) { x.envMap = s.env.texture; if (x.metalness > 0.78) x.metalness = 0.78; } }); }, preparer: async (g) => { const T = new Set(); g.traverse((m) => { if (m.isMesh) for (const x of [].concat(m.material)) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap']) if (x[k]) T.add(x[k]); }); for (const x of T) { rendu.initTexture(x); await new Promise((ok) => setTimeout(ok, 30)); } avant.add(g); g.visible = false; await chauffer(g); g.removeFromParent(); g.visible = true; } });
  let entreeA = null; const camE = new THREE.PerspectiveCamera(41, 16 / 9, 0.1, 80), pE = V(), qE = V();
  const marcheDe = (j) => Math.max(0, Math.min(0.36, (1.58 - tailleYeux(j.perso)) * HUMAIN));
  /** joue l'entrée d'un candidat ; rend le temps qu'il lui faut pour être à sa place, en secondes. o : { cote, vitesse, son(nom), quand(evenement) } */
  async function entrer(id, o = {}) {
    const j = joueurs.get(id); if (!j) return 0; finirEntree(); const F = entrees.entreeDe(j.donnees), objet = await entrees.charger(F), manque = (F.modele || F.objet || F.tresor) && !objet; j.sous = j.sousBut = 0; const q = POSTES[j.poste ?? 3], but_ = { p: q.pied.clone(), a: q.l }; but_.p.y += marcheDe(j);
    const A = entrees.lancer(manque ? { genre: 'salto', cri: F.cri } : F, but_, o.cote || (but_.p.x < 0 ? -1 : 1), manque ? null : objet); entreeA = { j, A, F, t: 0, v: o.vitesse || 1, o, faits: new Set(), pose: false }; plan('question', { direct: true }); placerHotes([], true); cadrerEntree(true); jouer(j.perso, ['liane', 'chapeau', 'foudre'].includes(F.genre) ? 'victoire' : F.regard === 'avant' ? 'idle' : 'salut', 0.05); return A.duree / entreeA.v;
  }
  /** la caméra suit celui qui arrive, sans perdre sa place de vue */
  function cadrerEntree(direct) {
    const e = entreeA, c = CAMERAS.question; camE.position.copy(S(c.p)); camE.lookAt(S(c.v)); camE.fov = 2 * Math.atan(20.25 / 2 / c.f) * 180 / Math.PI; camE.updateProjectionMatrix(); camE.updateMatrixWorld(); e.A.regard(pE); qE.copy(POSTES[e.j.poste ?? 3].pied).setY(1.5); const k = doux((e.t - e.A.pose + 0.5) / 0.6); pE.lerp(qE, 0.28 + 0.72 * k); pE.project(camE); const w = Math.min(1, e.A.large * (1 - 0.18 * k)); but.w = w; but.x = Math.max(w / 2, Math.min(1 - w / 2, (pE.x + 1) / 2)); but.y = Math.max(w / 2, Math.min(1 - w / 2, (1 - pE.y) / 2 - 0.02)); vitesseCadre = 6; if (direct) { Object.assign(cadre, but); debutPlan = temps; }
  }
  function finirEntree() { const e = entreeA; entreeA = null; if (!e) return; e.A.fermer(); e.j.entree = null; e.j.perso.visible = e.j.donnees.connecte; if (e.j.g.parent !== arriere && !e.j.devant) arriere.add(e.j.g); }
  function majEntree(dt) {
    const e = entreeA; if (!e) return; const avantT = e.t; e.t += dt * e.v; e.j.entree = e.A.avancer(e.t, dt * e.v); for (const [t0, nom] of e.F.cri || []) if (avantT <= t0 && e.t > t0 && e.o.son) e.o.son(nom); if (!e.pose && e.t >= e.A.duree) { e.pose = true; fumer(V(e.j.g.position.x, SCENE, e.j.g.position.z), 8, '#ffffff', 0.7); e.j.saut = 0.6; if (e.o.quand) e.o.quand('pose'); } if (!e.pose && planCourant === 'question') cadrerEntree(false); if (e.t > e.A.duree + 2.2) finirEntree();
  }

  let prochaineAttitude = 0;
  function majAttitudes(E) {
    const e = E && E.e; if (!e || temps < prochaineAttitude) return; prochaineAttitude = temps + 0.25; const m = e.manche, q = e.question; if (['final', 'cadeau'].includes(e.phase)) { for (const j of joueurs.values()) Object.assign(j.ecran, { marque: '', valeur: null, ton: '', vies: null, atout: '', chaud: false }); return; }
    for (const j of joueurs.values()) {
      const d = j.donnees, r = e.phase === 'resultat' && e.resultat && e.resultat.resultats ? e.resultat.resultats[d.id] : null; let a = 'idle'; j.ecran.marque = !E.ouvert ? '' : e.phase === 'question' && e.repondu && e.repondu[d.id] || e.phase === 'mise' && e.mises && e.mises[d.id] != null ? 'envoye' : e.phase === 'question' && d.verrou ? 'faux' : r ? (r.ok || r.rang === 1 && r.gain > 0 ? 'bon' : r.choix >= 0 && !e.resultat.nombre ? 'faux' : '') : ''; j.ecran.valeur = r && e.resultat.nombre && r.valeur != null ? r.valeur.toLocaleString('fr-FR') : null; if (E.ouvert && e.phase === 'question' && q && q.epreuve && q.epreuve.type === 'soucoupe' && E.now >= q.ouvreA) { const p = q.epreuve.j[d.id]; j.ecran.valeur = !p ? null : p.pris ? 'Enlevé' : p.c ? 'Caché' : '+' + Math.floor((p.vu + Math.max(0, E.now - p.d)) / 1000 * (e.vitesse || 1) * q.epreuve.parSeconde / 10) * 10; }
      { const X = j.ecran, roq = m && m.type === 'roquette' && ['question', 'reponseBuzz', 'cible', 'transfert', 'boom', 'resultat'].includes(e.phase); X.ton = ''; X.vies = E.ouvert && roq && m.vies ? [m.vies[d.id] == null ? m.viesMax : m.vies[d.id], m.viesMax] : null;      // la Roquette : les vies à la place du score
        if (E.ouvert && e.phase === 'accueil') { const chef = d.id === e.meneurId; X.valeur = e.depart ? null : chef ? 'GUZ' : d.pret ? 'Prêt' : d.tenue ? 'S\'habille' : 'Pas prêt'; X.ton = e.depart ? '' : chef || !(d.pret || d.tenue) ? '' : d.pret ? 'rgba(24,160,92,.92)' : 'rgba(196,128,16,.9)'; if (chef) X.valeur = null; }
        const enJeu = E.ouvert && d.atout && d.atoutId && !['accueil', 'intro', 'aide'].includes(e.phase) && !d.elimine; X.atout = enJeu ? d.atoutId : ''; X.chaud = enJeu && (e.phase === 'atouts' ? !!e.instant && e.instant.pour.includes(d.id) && !e.instant.faits[d.id] : !!momentAtout(e, d, E.now)); }
      if (d.elimine) a = 'defaite';
      else if (E.ouvert && e.phase === 'question' && q) {
        const ouvre = E.now >= q.ouvreA, reste = (q.finA - E.now) * (e.vitesse || 1), h = (Number('0x' + String(d.id).slice(0, 4)) || 7) * (q.uid || 1) % 10;
        if (q.epreuve) a = q.epreuve.type === 'dessin' && q.epreuve.artiste === d.id ? (E.now > q.epreuve.debutA ? 'dessine' : 'pense') : ['ballon', 'soucoupe'].includes(q.epreuve.type) ? (ouvre ? 'nerveux' : 'guette') : e.repondu && e.repondu[d.id] ? 'idle' : q.epreuve.type === 'echo' ? (ouvre ? 'guette' : 'pense') : 'pense'; else if (m.type === 'tomates') a = d.verrou ? 'idle' : ouvre ? 'guette' : 'pense'; else if (m.type === 'roquette') a = d.id === e.porteurId ? 'nerveux' : 'idle';
        else a = e.repondu && e.repondu[d.id] ? 'idle' : ouvre && reste < 5200 ? 'nerveux' : h < 7 ? 'pense' : 'idle';
      } else if (E.ouvert && e.phase === 'mise') a = e.mises && e.mises[d.id] != null ? 'idle' : 'pense';
      else if (E.ouvert && e.phase === 'choixTheme') a = d.id === e.choisisseurId ? 'pense' : 'idle';
      else if (E.ouvert && e.phase === 'cible') a = e.cible && d.id === e.cible.id ? 'pense' : 'nerveux';
      else if (E.ouvert && e.phase === 'transfert') a = e.transfert && d.id === e.transfert.a ? 'nerveux' : 'idle';
      else if (E.ouvert && e.phase === 'reponseBuzz') a = d.id === e.buzzeurId ? 'pense' : 'idle';
      if (j.bravo && temps < j.bravo) a = 'applaudit'; reposer(j.perso, a);
    }
  }
  // un hôte qui parle fait de vrais gestes, jamais deux fois le même de suite
  function parler(qui, s) { const h = hotes[qui]; if (h) h.parle = temps + s; }
  function majParole() { for (const h of Object.values(hotes)) { const u = h.p.userData; if (!h.vu || !(temps < (h.parle || 0) - 0.4) || !['idle', 'montre'].includes(u.nom) || u.fondu || temps < (h.pause || 0)) continue; const L = ['parle1', 'parle2', 'parle3'].filter((x) => sait(h.p, x) && x !== h.dernier); if (!L.length) continue; h.dernier = L[Math.floor(Math.random() * L.length)]; h.pause = temps + (u.repos === 'montre' ? 6.5 : 0.8); jouer(h.p, h.dernier, 0.4); } }

  // ------------------------------------------------------------ la remise du cadeau
  const PAPIERS = ['#C41F2B', '#1F5FD0', '#1C9A57'], boites = [], socles = [], PIED = 0.46; let boite = null, objet = null, remise = null;      // boite : celle qu'on ouvre
  for (let n_ = 0; n_ < 3; n_++) { const boite = new THREE.Group(), R = toon(PAPIERS[n_], { roughness: 0.35 }), O = toon(n_ === 1 ? '#F4F6FA' : '#FFC552', { roughness: 0.25, metalness: n_ === 1 ? 0.25 : 0.8 }), bas = new THREE.Group(), haut = new THREE.Group(); bas.add(pose(new THREE.Mesh(G.rond(0.62, 0.46, 0.62, 0.02), R), 0, 0.23, 0), pose(new THREE.Mesh(G.boite(0.09, 0.462, 0.63), O), 0, 0.232, 0), pose(new THREE.Mesh(G.boite(0.63, 0.462, 0.09), O), 0, 0.232, 0)); haut.add(pose(new THREE.Mesh(G.rond(0.67, 0.11, 0.67, 0.02), R), 0, 0, 0), pose(new THREE.Mesh(G.boite(0.095, 0.115, 0.68), O), 0, 0, 0), pose(new THREE.Mesh(G.boite(0.68, 0.115, 0.095), O), 0, 0, 0)); for (const s of [-1, 1]) haut.add(pose(new THREE.Mesh(new THREE.TorusGeometry(0.10, 0.028, 12, 28), O), s * 0.10, 0.12, 0, 0, 0, s * 0.5, [1, 0.72, 1])); haut.add(pose(new THREE.Mesh(G.sphere(0.045), O), 0, 0.08, 0)); haut.position.y = 0.5; bas.traverse((o) => { o.castShadow = true; }); haut.traverse((o) => { o.castShadow = true; }); boite.add(bas, haut);
    { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 256; x.fillStyle = '#ffffff'; x.beginPath(); x.arc(128, 128, 122, 0, 7); x.fill(); x.fillStyle = PAPIERS[n_]; x.font = '800 188px "Instrument Sans", "Segoe UI", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(n_ + 1), 128, 140); const T = new THREE.CanvasTexture(c); T.colorSpace = THREE.SRGBColorSpace; T.anisotropy = 4; const M = toon('#ffffff', { roughness: 0.5 }); M.map = T; M.alphaTest = 0.5; for (let k = 0; k < 4; k++) { const d = new THREE.Mesh(new THREE.CircleGeometry(0.135, 40), M), an = k * Math.PI / 2; d.position.set(Math.sin(an) * 0.3165, 0.23, Math.cos(an) * 0.3165); d.rotation.y = an; bas.add(d); } }
    boite.userData = { haut, n: n_, vol: null, ouverte: 0 }; boite.visible = false; avant.add(boite); boites.push(boite);
    { const s = new THREE.Group(), N = toon('#1B1E3C', { roughness: 0.24, metalness: 0.55 }), L = basic(['#FF5B5B', '#6FA0FF', '#4FE39A'][n_]), f = pose(new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.37, PIED - 0.03, 48), N), 0, (PIED - 0.03) / 2, 0), h = pose(new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.03, 48), N), 0, PIED - 0.015, 0), a = pose(new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.011, 10, 64), L), 0, PIED - 0.014, 0, Math.PI / 2), b = pose(new THREE.Mesh(new THREE.TorusGeometry(0.375, 0.010, 10, 64), L), 0, 0.02, 0, Math.PI / 2); s.add(f, h, a, b); f.castShadow = h.castShadow = true; s.visible = false; avant.add(s); socles.push(s); }
    } boite = boites[1];
  const faisceau = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.22, 3.4, 48, 1, true), lumiere('varying vec2 u; varying float n; void main(){ u = uv; n = abs(normalize(normalMatrix * normal).z); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', 'uniform vec3 c; uniform float k; varying vec2 u; varying float n; void main(){ gl_FragColor = vec4(c, k * pow(max(1. - u.y, 0.), 2.2) * n * n * .30); }')); faisceau.visible = false; avant.add(faisceau);
  const rayons = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3), lumiere('varying vec2 u; void main(){ u = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', 'uniform vec3 c; uniform float k, t; varying vec2 u; void main(){ float r = length(u), a = atan(u.y, u.x), f = pow(.5 + .5 * sin(a * 9. + t), 2.) * .6 + pow(.5 + .5 * sin(a * 14. - t * 1.7), 3.) * .4; float d = max(0., 1. - r); gl_FragColor = vec4(c, k * (f * d * d * .55 + pow(d, 3.) * .45)); }')); rayons.visible = false; avant.add(rayons);
  const PLACE_GUZ = [-0.75, -0.10], PLACE_GAGNANT = [-0.85, 1.02], PLACE_BOITE = [-1.55, 0.42], placeBoite = (n) => S([-1.55 + (n === 1 ? -0.06 : 0), 0.42 + (1 - n) * 0.98, SCENE + PIED]), cacherBoites = () => { for (const b of [...boites, ...socles]) b.visible = false; for (const x of boites) if (x.userData.objet) { x.userData.objet.removeFromParent(); x.userData.objet = null; } };
  function preparerCadeau(id) {                       // la boîte est fermée : on attend que le gagnant l'ouvre
    sequence([]); plan('cadeau', { direct: true }); placerHotes([['guz', ...PLACE_GUZ, -0.25], ['eve', -0.25, -1.15, 0.15]], true); mettreDevant(id, [...PLACE_GAGNANT, SCENE], 0.12, true);
    boites.forEach((b, n) => { b.position.copy(placeBoite(n)); socles[n].position.copy(b.position); socles[n].position.y -= PIED; socles[n].visible = true; b.rotation.set(0, 0.10 - 0.16 * (n - 1), 0); b.scale.setScalar(0.92); b.visible = true; b.userData.haut.position.set(0, 0.5, 0); b.userData.haut.rotation.set(0, 0, 0); b.userData.haut.visible = true; b.userData.vol = null; if (b.userData.objet) { b.userData.objet.removeFromParent(); b.userData.objet = null; } }); boite = boites[1]; if (objet) { objet.removeFromParent(); objet = null; } remise = { etape: 'attente', id, t: 0 }; faisceau.visible = rayons.visible = false; const j = joueurs.get(id); if (j) jouer(j.perso, 'idle'); jouer(hotes.guz.p, 'gag');
  }
  function remettreCadeau(id, objId, o = {}) {        // elle s'ouvre, l'objet monte, Guz l'attrape et le donne au gagnant
    if (!remise || remise.id !== id) preparerCadeau(id);
    boite = boites[o.choix ?? 1] || boites[1]; boite.scale.setScalar(1);
    const r = remise = { etape: 'ouverture', id, t: 0, tf: 0, v: o.vitesse || 1, legende: o.couleur || '#FFE7A0', p0: boite.position.clone(), autres: (o.autres || []).filter((x) => boites[x.n] && boites[x.n] !== boite).map((x) => ({ ...x, b: boites[x.n], p0: boites[x.n].position.clone() })) };
    for (const x of r.autres) creerObjet(x.objet, 0.40).then((m) => { if (remise !== r || !r.autres.includes(x)) return; m.visible = false; avant.add(m); x.b.userData.objet = m; x.m = m; }).catch(() => {}); faisceau.material.uniforms.c.value.set(r.legende); rayons.material.uniforms.c.value.set(r.legende); rayons.material.uniforms.k.value = 0.9;
    creerObjet(objId, 0.52).then((x) => { if (remise !== r) return; const d = new THREE.Box3().setFromObject(x, true).getSize(new THREE.Vector3()).divideScalar(0.52).toArray().sort((p, q) => q - p); x.scale.setScalar(x.userData.e *= Math.min(1.32, 2 / (1 + d[1])));          // un objet tout en longueur se montre un peu plus grand
      objet = x; x.visible = r.etape === 'fini'; avant.add(x); r.objet = x; }).catch(() => {});
    if (o.son) r.son = o.son; if (o.quand) r.quand = o.quand;
  }
  const mainsDe = (p) => { const m = p.userData.modele; if (!m) return null; const a = m.getObjectByName('hand_l'), b = m.getObjectByName('hand_r'); if (!a || !b) return null; const x = a.getWorldPosition(V(0, 0, 0)), y = b.getWorldPosition(V(0, 0, 0)); return x.add(y).multiplyScalar(0.5); };
  function jouerRemise(dt, t) {
    const r = remise; if (!r) return; if (r.gros) return jouerGros(dt, t, r); const h = boite.userData.haut;
    if (r.etape === 'attente') { boites.forEach((b, n) => { const u = Math.max(0, Math.sin(t * 1.9 - n * 1.25)); b.rotation.z = Math.sin(t * 22) * 0.022 * u; b.position.y = placeBoite(n).y + 0.05 * u * Math.abs(Math.sin(t * 9)); b.userData.haut.position.y = 0.5 + 0.022 * Math.max(0, Math.sin(t * 11)) * u; }); return; }
    if (r.etape === 'fini') { if (objet) flotter(dt, t, r); if (r.autres && r.autres.length) montrerAutres(dt, t, r); return; }
    const p = r.t; r.t += dt * r.v; const a = r.t, fois = (x) => p < x && a >= x, G_ = hotes.guz, j = joueurs.get(r.id); boite.rotation.z = 0;
    if (fois(0.02)) { if (r.son) r.son('roulement'); }
    for (const x of r.autres) { const k = doux(a / 0.9); x.b.position.copy(x.p0).addScaledVector(tmpV.copy(x.p0).sub(r.p0).setY(0).normalize(), 0.05 * k); x.b.scale.setScalar(0.92 - 0.07 * k); x.b.rotation.z = 0; x.b.position.y = x.p0.y; }
    if (a < 0.9) { boite.position.x = r.p0.x + Math.sin(a * 60) * 0.012; h.position.y = 0.5 + 0.03 * Math.abs(Math.sin(a * 26)); }
    if (fois(0.9)) { r.volCouvercle = V(1.5, 5.2, 0.8); if (r.son) r.son('ouverture'); eclater(boite.position.clone().add(V(0, 0.6, 0)), ['#FFD23F', '#ffffff', r.legende], 46, 4.2, 0.8); coup = 1; secousseCam = 0.35; faisceau.visible = true; faisceau.position.copy(boite.position).add(V(0, 0.45 + 1.7, 0)); if (j) jouer(j.perso, 'bon'); jouer(hotes.eve.p, 'gag'); }
    if (r.volCouvercle && a < 3) { r.volCouvercle.y -= 12 * dt; h.position.addScaledVector(r.volCouvercle, dt); h.rotation.x += dt * 7; h.rotation.z += dt * 5; if (h.position.y < 0.05 - PIED) { h.position.y = 0.05 - PIED; r.volCouvercle.multiplyScalar(0); h.rotation.x = Math.PI; h.rotation.z = 0; r.volCouvercle = null; } }
    faisceau.material.uniforms.k.value = doux((a - 0.9) / 0.4) * (1 - doux((a - 5.2) / 0.8)); if (a > 6) faisceau.visible = false;
    if (objet) {
      const depart = boite.position.clone().add(V(0, 0.35, 0)), sommet = boite.position.clone().add(V(0, 1.18, 0)); objet.visible = a > 1.0; rayons.visible = a > 1.0; let c;
      const mg = mainsDe(G_.p);
      if (a < 3.6) { const k = doux((a - 1.0) / 1.5); c = depart.clone().lerp(sommet, k); c.y += Math.sin(t * 2.2) * 0.02 * k; objet.scale.setScalar((objet.userData.e || 1) * (0.25 + 0.75 * doux((a - 1.0) / 0.9))); objet.rotation.y += dt * (7 - 4.6 * k); }
      else {
        const main = mg ? mg.clone().add(V(Math.sin(G_.angle) * 0.20, 0.10, Math.cos(G_.angle) * 0.20)) : sommet, prise = doux((a - 3.6) / 1.0), don = doux((a - 8.2) / 0.9), devant = j ? j.g.position.clone().add(V(Math.sin(j.angle) * 0.46, 1.12, Math.cos(j.angle) * 0.46)) : main;
        c = sommet.clone().lerp(main, prise).lerp(devant, don); c.y += Math.sin(Math.PI * prise) * 0.14 * (1 - don) + Math.sin(Math.PI * don) * 0.10; objet.rotation.y += dt * (don > 0.98 ? 1.5 : 0.9);
      }
      objet.position.copy(c); rayons.position.copy(c).add(V(0, 0, -0.12)); rayons.lookAt(cam.position); rayons.material.uniforms.t.value = t * 0.8; rayons.scale.setScalar(0.75 + 0.25 * Math.sin(t * 3));
    }
    if (fois(3.1)) { jouer(G_.p, 'offre', 0.25); if (r.son) r.son('prise'); }
    if (fois(6.6)) { G_.butAngle = -1.05; if (j) { j.devant.a = 1.0; j.butAngle = 1.0; } if (r.son) r.son('don'); }
    if (fois(8.4)) { if (j) jouer(j.perso, 'bon', 0.2); }
    if (fois(9.3)) { plan('gros'); if (j) { j.butAngle = j.devant.a = 0.12; } jouer(hotes.eve.p, 'bon'); jouer(G_.p, 'bon', 0.4); G_.butAngle = -0.5; placerHotes([['guz', -0.55, -0.35, -0.5], ['eve', -0.2, -1.5, -0.2]], true); confettis.visible = true; eclater(tetePos(j || { perso: G_.p }, 0.4), ['#FFD23F', '#ffffff', r.legende], 40, 3.2, 0.7); if (r.son) r.son('gagne'); r.etape = 'fini'; if (j) setTimeout(() => { if (remise === r) jouer(j.perso, 'victoire', 0.4); }, 1800); }
  }
  /** ce qu'il y avait dans les deux autres : elles s'ouvrent l'une après l'autre, et l'objet fait un petit tour */
  const AUTRES = 3.4; function montrerAutres(dt, t, r) {
    const p = r.tf; r.tf += dt * r.v; const a = r.tf, fois = (x) => p < x && a >= x;
    if (fois(AUTRES)) { plan('cadeau', { direct: true }); placerHotes([['guz', ...PLACE_GUZ, -0.25], ['eve', -0.25, -1.15, 0.15]], true); confettis.visible = false; jouer(hotes.guz.p, 'accuse'); if (r.son) r.son('roulement'); if (r.quand) r.quand('autres'); }
    r.autres.forEach((x, i) => {
      const t0 = AUTRES + 0.75 + i * 1.5, h = x.b.userData.haut, u = a - t0; if (u < -0.35) return; if (u < 0) { h.position.y = 0.5 + 0.035 * Math.abs(Math.sin(a * 26)); return; }
      if (fois(t0)) { x.vol = V((i ? 1 : -1) * 1.3, 4.6, 0.5); eclater(x.b.position.clone().add(V(0, 0.55, 0)), [PAPIERS[x.n], '#ffffff', '#FFD23F'], 22, 3.2, 0.6); if (r.son) r.son('pop'); const j = joueurs.get(r.id); if (j) jouer(j.perso, 'sursaute', 0.1); if (r.quand) r.quand('autre', x); }
      if (x.vol) { x.vol.y -= 12 * dt; h.position.addScaledVector(x.vol, dt); h.rotation.x += dt * 6; h.rotation.z += dt * 4; if (h.position.y < 0.05 - PIED) { h.position.y = 0.05 - PIED; h.rotation.set(Math.PI, 0, 0); x.vol = null; } }
      if (x.m) { x.m.visible = true; const k = doux(u / 0.9); x.m.position.copy(x.b.position).add(V(0, 0.30 + 0.78 * k + Math.sin(t * 2.2 + i) * 0.02, 0)); x.m.scale.setScalar((x.m.userData.e || 1) * (0.25 + 0.75 * doux(u / 0.6))); x.m.rotation.y += dt * 1.5; }
    });
  }
  function flotter(dt, t, r) { const j = joueurs.get(r.id); if (!j) return; const c = j.g.position.clone().add(V(Math.sin(j.angle + 0.42) * 0.62, 1.10 + Math.sin(t * 2) * 0.025, Math.cos(j.angle + 0.42) * 0.62)); objet.position.lerp(c, 1 - Math.exp(-dt * 6)); objet.rotation.y += dt * 1.4; rayons.visible = true; rayons.position.copy(objet.position).add(V(0, 0, -0.1)); rayons.lookAt(cam.position); rayons.material.uniforms.t.value = t * 0.6; }
  // ------------------------------------------------------------ les gros lots : la boîte est vide, l'alarme sonne, et l'objet arrive tout seul (gros.js)
  const DEPART_GROS = 6.4, camG = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 80), pG = V(0, 0, 0); let gros = null;
  // d'où on filme : le départ, puis l'arrivée. La caméra suit l'objet dans la vue.
  const FILM_GROS = { roule: ['salle', 'accueil'], rail: ['salle', 'accueil'], vole: ['salle', 'large'], helico: ['salle', 'large'], vague: ['large', 'accueil'], fusee: ['large', 'accueil'], parachute: ['large', 'accueil'], tombe: ['accueil', 'accueil'], grue: ['large', 'accueil'], monte: ['question', 'question'], kit: ['question', 'accueil'], gonfle: ['question', 'question'] };
  const PLACES_GROS = { gagnant: [-1.75, 2.55, SCENE], ecart: [-1.85, -1.95, SCENE], hotes: [['guz', -1.45, -2.95, -0.85], ['eve', -1.05, -3.8, -0.8]] };      // ce qui arrive par la gauche ne doit écraser personne : le gagnant passe à droite
  /** cadre l'objet dans la vue : `part` = la place qu'il prend dans la largeur de l'image */
  function cadrerGros(direct) {
    const A = gros && gros.A, c = CAMERAS[nomVue]; if (!A || !c) return; camG.position.copy(S(c.p)); camG.lookAt(S(c.v)); camG.fov = 2 * Math.atan(20.25 / 2 / c.f) * 180 / Math.PI; camG.updateProjectionMatrix(); camG.updateMatrixWorld();
    A.centreDe(pG); if (gros.ta < 0) pG.set(CENTRE_GROS.x, SCENE + 1.2, CENTRE_GROS.z); const d = Math.max(2, pG.distanceTo(camG.position)), L = Math.max(A.rayon * 2, A.dim.y * 1.5) * c.f / 36 / d; pG.project(camG); const la = pG.z < 1 && Math.abs(pG.x) < 1.25 && Math.abs(pG.y) < 1.25;
    const w = Math.max(gros.min || 0.46, Math.min(1, L / gros.part)); if (la) { but.x = (pG.x + 1) / 2; but.y = (1 - pG.y) / 2; but.w = w; } else { but.w = Math.max(w, 0.8); } but.x = Math.max(but.w / 2, Math.min(1 - but.w / 2, but.x + (gros.decale || 0) * but.w)); but.y = Math.max(but.w / 2, Math.min(1 - but.w / 2, but.y)); if (direct) { Object.assign(cadre, but); debutPlan = temps; }
  }
  function filmerGros(v, part, o = {}) { regie = null; planCourant = 'grosLot'; joueurVise = null; nomVue = v; vitesseCadre = o.raideur || 3.2; vie = 0.02; gros.part = part; gros.min = o.min; gros.decale = o.decale || 0; if (!o.direct) but.w = Math.min(but.w, 1); vue(v); cadrerGros(o.direct !== false); }
  /** o : heure() = secondes depuis l'ouverture de la boîte, son(nom), quand(moment) */
  function grosLot(id, fiche, o = {}) {
    if (!remise || remise.id !== id) preparerCadeau(id); ['large', ...(FILM_GROS[fiche.arrivee] || []), 'question', 'accueil'].forEach((n) => vue(n)); if (gros) rangerGros();
    boite = boites[o.choix ?? 1] || boites[1]; boite.scale.setScalar(1); const r = remise = { etape: 'ouverture', id, t: 0, v: o.vitesse || 1, p0: boite.position.clone(), legende: fiche.couleur || '#FF4D6D', gros: fiche, son: o.son || (() => {}), quand: o.quand || (() => {}), heure: o.heure, retard: 0 };
    gros = { A: null, ta: -99, part: 0.5, fiche, graine: o.graine || 1 }; const g0 = gros; dire('gros', fiche.id, gros.graine, o.direct ? 60 : (o.heure ? o.heure() : 0) - DEPART_GROS);
    chargerGros(fiche.id).then((gltf) => {
      if (gros !== g0) return; const A = creerArrivee({ parent: avant, fiche, gltf, graine: o.graine || 1, dire: (e) => momentGros(r, e) }); gros.A = A; if (gros.fige) A.figer(true);
      const s = sondes.pres(CENTRE_GROS); if (s && s.env) objets(s.env.texture);
      // les textures montent dans la carte graphique une par une pendant l'alarme, pour que l'arrivée ne saccade pas
      const T = new Set(); A.modele.traverse((m) => { if (m.isMesh) for (const x of [].concat(m.material)) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap']) if (x[k]) T.add(x[k]); }); const L = [...T], suite = () => { if (gros !== g0) return; const x = L.shift(); if (x) { rendu.initTexture(x); setTimeout(suite, 40); } else chauffer(A.groupe); }; suite();
    }).catch(() => { r.rate = true; });
    if (o.direct) { r.t = 60; r.etape = 'fini'; gros.direct = true; cacherBoites(); }
  }
  function rangerGros() { if (gros) dire('gros', null); if (gros && gros.A) gros.A.fermer(); gros = null; }
  const SONS_GROS = { roule: 'moteur', rail: 'train', vole: 'avion', helico: 'helico', tombe: 'chute', parachute: 'avion', grue: 'treuil', monte: 'trappe', fusee: 'fusee', vague: 'vague' };
  function momentGros(r, e) {
    if (remise !== r || !gros || gros.direct) return; const F = r.gros, j = joueurs.get(r.id), film = FILM_GROS[F.arrivee] || FILM_GROS.tombe;
    if (e === 'part') { poursuivre('gros', 0.9); dire('gros', F.id, gros.graine, 0); if (SONS_GROS[F.arrivee]) r.son(SONS_GROS[F.arrivee]); filmerGros(film[0], film[0] === 'salle' ? 0.30 : 0.34, { direct: nomVue !== film[0], min: film[0] === 'salle' ? 0.55 : 0.5 }); r.quand('part'); }
    if (e === 'coupe' && film[1] !== film[0]) filmerGros(film[1], film[1] === 'large' ? 0.30 : 0.46, { min: film[1] === 'large' ? 0.5 : 0.5 });
    if (e === 'coupe' && ['vole', 'helico'].includes(F.arrivee)) gros.repli = true;                 // il se pose vu de face
    if (e === 'piece') { r.son('piece'); secousseCam = Math.max(secousseCam, 0.22); } if (e === 'pompe') { r.son('pompe'); secousseCam = Math.max(secousseCam, 0.25); }
    if (e === 'pose') {
      const lourd = ['tombe', 'parachute', 'fusee', 'gonfle', 'vole'].includes(F.arrivee); r.son(lourd ? 'impact' : 'pose'); secousseCam = lourd ? 1 : 0.6; coup = 1; effets.coup(lourd ? 1 : 0.6); if (lourd) effets.flash(0.55, 0.5, 0.4); dire('onde'); r.quand('pose');
      const c = V(CENTRE_GROS.x, SCENE + Math.min(2.6, gros.A.dim.y * 0.8), CENTRE_GROS.z); eclater(c, ['#FFD23F', '#ffffff', r.legende], 54, 6.2, 0.85); api.confettis(true); if (j) jouer(j.perso, 'victoire', 0.2); for (const h of Object.values(hotes)) jouer(h.p, 'bon', 0.25); for (const k of joueurs.values()) if (k !== j) k.bravo = temps + 6;
    }
  }
  function jouerGros(dt, t, r) {
    const p = r.t; if (gros && gros.direct) { if (gros.A) { gros.ta = gros.A.duree + 9; if (!gros.pose) { gros.pose = true; for (let i = 0; i < 40; i++) gros.A.avancer(gros.A.duree + i * 0.1, 0.1); } gros.A.lumiere = 0.35 + 0.65 * decor.U.G.value.x; gros.A.avancer(gros.ta += dt, dt); } return; }
    const h = r.heure ? r.heure() : p + dt * r.v; r.t = Math.max(p, h); const a = r.t, pas = Math.min(0.1, a - p), fois = (x) => p < x && a >= x, G_ = hotes.guz, j = joueurs.get(r.id), H = boite.userData.haut, A = gros.A;
    if (r.etape !== 'fini') {
      boite.rotation.z = 0; if (fois(0.02)) r.son('roulement');
      if (a < 0.9) { boite.position.x = r.p0.x + Math.sin(a * 60) * 0.012; H.position.y = 0.5 + 0.03 * Math.abs(Math.sin(a * 26)); }
      if (fois(0.9)) { r.volCouvercle = V(1.5, 5.2, 0.8); r.son('ouverture'); secousseCam = 0.35; for (let i = 0; i < 7; i++) pouvoirs.bouffee(boite.position.clone().add(V((Math.random() - 0.5) * 0.4, 0.5, (Math.random() - 0.5) * 0.4)), { vy: 0.5, vie: 1.4, de: 0.10, a: 0.5, chaud: 0, op: 0.30, monte: 0.4 }); if (j) jouer(j.perso, 'bon'); }
      if (r.volCouvercle && a < 3) { r.volCouvercle.y -= 12 * pas; H.position.addScaledVector(r.volCouvercle, pas); H.rotation.x += pas * 7; H.rotation.z += pas * 5; if (H.position.y < 0.05 - PIED) { H.position.y = 0.05 - PIED; H.rotation.x = Math.PI; H.rotation.z = 0; r.volCouvercle = null; } }
      if (fois(1.5)) { r.quand('vide'); jouer(G_.p, 'gag', 0.25); regarder('guz', 2); if (j) jouer(j.perso, sait(j.perso, 'sursaute') ? 'sursaute' : 'faux', 0.2); }
      if (fois(3.4)) { r.son('alarme'); r.quand('alerte'); cacherBoites(); sequence([]); filmerGros('large', 0.30, { min: 0.62 }); placerHotes(PLACES_GROS.hotes, true); { const g = ['roule', 'rail', 'vague'].includes(r.gros.arrivee); mettreDevant(r.id, g ? PLACES_GROS.ecart : PLACES_GROS.gagnant, g ? -0.8 : 0.8, true); } eclairage('alerte', 9); if (j) jouer(j.perso, 'idle'); for (const h_ of Object.values(hotes)) jouer(h_.p, sait(h_.p, 'sursaute') ? 'sursaute' : 'gag', 0.15); for (const k of joueurs.values()) if (k !== j && sait(k.perso, 'sursaute')) setTimeout(() => jouer(k.perso, 'sursaute', 0.12), Math.random() * 300); }
      if (a > 3.4 && a < DEPART_GROS) { const s = (a - 3.4) * 1.45; if (Math.floor(s) !== Math.floor((p - 3.4) * 1.45)) coup = Math.max(coup, 0.55); secousseCam = Math.max(secousseCam, 0.18 + 0.32 * doux((a - 3.6) / 2.6)); }
    }
    if (!A) { if (a > DEPART_GROS - 1.1) r.retard += pas; if (r.rate && r.etape !== 'fini' && a > 7) { r.etape = 'fini'; r.quand('pose'); } return; }
    const avantT = gros.ta; gros.ta = a - DEPART_GROS - r.retard; A.lumiere = 0.35 + 0.65 * decor.U.G.value.x; A.avancer(gros.ta, Math.max(0.0001, Math.min(0.1, gros.ta - (avantT < -90 ? gros.ta : avantT)))); const T = A.duree, vu = (x) => avantT < x && gros.ta >= x;
    if (['fusee', 'roule'].includes(r.gros.arrivee) && gros.ta > 0 && gros.ta < T) { feu.p.copy(A.position); if (r.gros.arrivee === 'fusee') feu.k = Math.max(feu.k, 0.16 + 0.10 * Math.random()); }
    if (gros.repli && gros.ta > T * 0.74) { gros.repli = false; filmerGros('accueil', 0.46, { min: 0.5 }); }
    if (r.etape === 'fini') return;
    if (vu(T + 3.6)) filmerGros('question', 0.50, { min: 0.58, raideur: 1.2 });
    if (vu(T + 6.9)) filmerGros('large', 0.36, { min: 0.46, raideur: 1.0 });
    if (vu(T + 9.2)) r.etape = 'fini';
    if (gros.ta > 0 || nomVue === 'large') cadrerGros(false);
  }
  function rangerCadeau() { rangerGros(); remise = null; cacherBoites(); faisceau.visible = rayons.visible = false; if (objet) { objet.removeFromParent(); objet = null; } }

  const api = {
    onde() { coup = 1; effets.coup(0.7); dire('onde'); },
    sauter(id) { const j = joueurs.get(id); if (j) { j.saut = 1; jouer(j.perso, 'bon'); } }, geste(id, nom) { const j = joueurs.get(id) || (hotes[id] && { perso: hotes[id].p }); if (j && sait(j.perso, nom)) jouer(j.perso, nom); return !!j; },
    /** les autres applaudissent quelques secondes */
    applaudir(sauf, s = 3) { for (const j of joueurs.values()) if (j.id !== sauf && Math.random() < 0.75) j.bravo = temps + s * (0.7 + 0.5 * Math.random()); }, parler, reposHote(id, nom) { reposer(hotes[id].p, nom); }, secouer(id) { const j = joueurs.get(id); if (j) { j.secousse = 0.6; jouer(j.perso, 'faux'); } }, jouer(id, nom) { const j = joueurs.get(id); if (j) jouer(j.perso, nom); }, hote(id, clip) { jouer(hotes[id].p, clip); },
    allumer(id, c) { const j = joueurs.get(id); if (j) { dire('dome', id, c || '#ffffff'); j.dome.visible = true; j.allume = temps; j.dome.material.color.set(c || '#ffffff'); } }, eteindreDomes() { dire('dome', null); for (const j of joueurs.values()) j.dome.visible = false; },
    tomate: lancerTomate, feuille: ecrans.feuille, apercu: (...a) => ecrans.apercu(...a),
    /** un coup de pompe : le ballon réagit tout de suite, le personnage tape sur sa pompe */
    pompe(id, n, now) { const j = joueurs.get(id); ballons.pompe(id, n, now); if (j && temps - (j.pompeA || 0) > 0.42) { j.pompeA = temps; jouer(j.perso, 'tape'); } },
    creve(id) { const j = joueurs.get(id), b = ballons.crever(id); if (b) { effets.flash(0.22, 0.22, 0.20); effets.coup(0.5); secousseCam = Math.max(secousseCam, 0.7); eclater(b.p, ['#ffffff', D.couleurs[j ? j.donnees.couleur : 0]], 12, 4.2, 0.35); } if (j) jouer(j.perso, sait(j.perso, 'sursaute') ? 'sursaute' : 'faux', 0.06); for (const k of joueurs.values()) if (k !== j && Math.random() < 0.5) setTimeout(() => jouer(k.perso, 'rit'), 350 + Math.random() * 400); },
    lacherBallons() { let n = 0; for (const id of [...ballons.actifs.keys()]) if (ballons.lacher(id)) n++; return n; }, tension(id) { const o = ballons.actifs.get(id); return o && !o.creve ? o.tendu || 0 : 0; },
    /** une note jouée par un joueur : son buzzer s'allume de la couleur de la touche */
    note(id, c, juste) { const j = joueurs.get(id); if (!j) return; api.allumer(id, juste ? c : '#FF3B2F'); if (juste) { if (temps - (j.pompeA || 0) > 0.3) { j.pompeA = temps; jouer(j.perso, 'tape'); } } else jouer(j.perso, 'faux'); },
    /** tout le monde montre du doigt les élus */
    accuser(elus) { for (const j of joueurs.values()) { if (!j.donnees.connecte) continue; const vise = elus.includes(j.id); setTimeout(() => jouer(j.perso, vise ? 'sursaute' : sait(j.perso, 'accuse') ? 'accuse' : 'rit', 0.14), vise ? 260 : Math.random() * 260); } if (elus[0]) regarder(elus[0], 4); },
    puree(id) { const j = joueurs.get(id); if (j) tomates.ecraser(j, tetePos(j)); },
    roquetteSur(id) { if (eR.porteur !== id) dire('roquette', 'sur', id || null); if (eR.porteur !== id) eR.t = 0; eR.porteur = id; roquette.visible = !!id && joueurs.has(id); },
    roquetteVers(de, a) { const jd = joueurs.get(de), ja = joueurs.get(a); if (!jd || !ja) return api.roquetteSur(a); dire('roquette', 'vers', a, de); eR.vol = { de: roquette.visible ? roquette.position.clone() : tetePos(jd, 0.6), a, t: 0 }; eR.porteur = a; eR.t = 0; roquette.visible = true; },
    boum(id, protege) { dire('roquette', 'boum', id, !!protege); const j = joueurs.get(id); roquette.visible = false; eR.porteur = null; eR.vol = null; secousseCam = 1; coup = 1; effets.coup(1); effets.flash(1.4, 0.7, 0.25); feu.k = 1; if (!j) return; feu.p.copy(tetePos(j, 0.2)); pouvoirs.boum(tetePos(j, 0.15)); eclater(tetePos(j, 0.2), ['#FFD23F', '#FF9F1C', '#FF4B3A', '#ffffff'], 46, 5.2, 0.55); if (protege) { j.bulle.material.uniforms.choc.value = 1; j.touche = temps; return; } j.envol = 1; j.fume = temps + 7; noircir(j.perso, true); jouer(j.perso, 'touche'); },
    nettoyer() { ballons.ranger(); for (const j of joueurs.values()) { if (j.sous && !j.donnees.elimine && !document.body.classList.contains('intro-tv')) { j.sous = j.sousBut = 0; j.chute = false; j.remonteA = 0; } tomates.nettoyer(j); noircir(j.perso, false); j.fume = 0; if (!j.donnees.elimine) jouer(j.perso, 'idle'); if (j.devant) mettreDevant(j.id, null); } rangerCadeau(); api.eteindreDomes(); },
    confettis(oui) { if (confettis.visible !== !!oui) dire('confettis', !!oui); confettis.visible = !!oui; },
    podium(classement) {
      if (!classement) { for (const j of joueurs.values()) if (j.perso.userData.repos !== 'idle') jouer(j.perso, 'idle'); return; }
      if (remise && remise.etape !== 'fini') { remise.etape = 'fini'; if (objet) { objet.visible = true; objet.scale.setScalar(objet.userData.e || 1); } }   // PC lent, ou cadeau passé : la remise s'arrête net
      if (remise && remise.autres) remise.autres = [];                             // et les deux autres boîtes ne viennent plus reprendre la caméra
      if (gros) { gros.fige = true; if (gros.A) gros.A.figer(true); dire('gros', gros.fiche.id, gros.graine, gros.ta > -50 ? gros.ta : 60, true); } const Z = gros ? -0.75 : 0;
      const l = classement.slice(0, 3); plan('podium', { direct: true }); const P = [[-1.15, -0.78, 0.1], [-0.45, 0.12, -0.12], [-0.45, -1.66, 0.25]]; l.forEach((c, i) => mettreDevant(c.id, [P[i][0] + Z, P[i][1], SCENE], P[i][2], true)); placerHotes([['guz', gros ? -1.15 : 0.25, -2.42, 0.3], ['eve', gros ? -0.95 : 0.45, -3.2, 0.3]], true);
      classement.forEach((c, i) => { const j = joueurs.get(c.id); if (j) setTimeout(() => jouer(j.perso, i === 0 ? 'victoire' : i < 3 ? 'bon' : 'defaite'), i * 180); }); jouer(hotes.guz.p, 'bon'); jouer(hotes.eve.p, 'bon'); cacherBoites(); faisceau.visible = false; if (objet && remise) remise.id = l[0] && l[0].id; else rayons.visible = false;
    },
    ecran(id, dy = 0.3) { const h = hotes[id], j = joueurs.get(id); if (!j && !h) return null; const p = (h ? tetePos({ perso: h.p }, dy) : tetePos(j, Math.min(dy, 0.42))).project(cam), r = canvas.getBoundingClientRect(); if (Math.abs(p.x) > 1.02 || p.z > 1) return null; return { x: (p.x + 1) / 2 * r.width, y: (1 - p.y) / 2 * r.height }; },
    bouche(qui, v) { const p = hotes[qui] ? hotes[qui].p : joueurs.has(qui) ? joueurs.get(qui).perso : null; if (p) p.userData.bouche = v; },
    danser, regarder, majJoueurs, grosLot, get gros() { return gros; }, plan, general, planJoueur, realiser, coupeGroupe, sequence, /** charge une vue avant d'en avoir besoin, et la garde en mémoire */ prevoir: (...L) => L.forEach((n) => vue(n)), prevoirJoueurs: () => { if (TELE) return api.preparerVues(); for (const j of joueurs.values()) vue('joueur' + j.poste); }, preparerVues: () => decor.avance(['trio', ...[...joueurs.values()].filter((j) => j.poste != null).map((j) => 'joueur' + j.poste), 'salle', 'cadeau', 'public1', 'public2']), preparerCadeau, remettreCadeau, rangerCadeau, redessinerPlaques() { peindreVeille(); for (const j of joueurs.values()) j.ecran.dessin = ''; }, qualite: Q, compterImages() { const n = images; images = 0; return n; }, spectre: null, ambiance: 0.25, _: { cam, avant, arriere, hotes, joueurs, cadre, etape: () => remise, dessiner: decor.dessiner, temoin },
  };

  // ------------------------------------------------------------ la conduite lumière : une ambiance par moment du jeu, et on glisse de l'une à l'autre
  //            blancs, couleurs, néons, mur, écrans, scintillement, exposition, faisceaux
  const LUMIERES = {
    accueil: [0.95, 1.10, 1.00, 1.00, 1.0, 0.0, 1.00, 'calme'], plein: [1.00, 1.00, 1.00, 1.00, 1.0, 0.0, 1.00, 'calme'], jeu: [0.88, 1.00, 0.95, 1.05, 1.0, 0.0, 1.00, 'calme'],
    ecoute: [0.55, 1.45, 1.10, 1.30, 1.1, 0.3, 1.00, 'fete'], suspense: [0.52, 0.80, 0.75, 1.10, 1.0, 0.0, 1.00, 'suspense'], buzz: [0.05, 0.16, 0.20, 0.09, 0.22, 0.0, 1.06, 'cible'],
    viser: [0.34, 0.95, 0.80, 1.05, 1.0, 0.0, 1.00, 'suspense'], bon: [1.08, 1.20, 1.10, 1.15, 1.1, 0.5, 1.02, 'foule'], faux: [0.62, 0.70, 0.70, 0.85, 0.8, 0.0, 0.97, 'sommeil'], boum: [0.26, 0.90, 0.80, 0.90, 0.9, 0.0, 1.00, 'battle'],
    theme: [0.66, 1.30, 1.05, 1.20, 1.1, 0.4, 1.00, 'eventail'], annonce: [0.74, 1.25, 1.10, 1.20, 1.1, 0.4, 1.00, 'eventail'], mise: [0.58, 1.10, 0.95, 1.15, 1.0, 0.2, 1.00, 'suspense'], battle: [0.60, 1.45, 1.10, 1.25, 1.2, 0.3, 1.00, 'battle'],
    alerte: [0.12, 1.45, 1.35, 0.95, 0.9, 0.0, 1.00, 'battle'], geant: [1.05, 1.35, 1.25, 1.20, 1.1, 0.9, 1.02, 'fete'],
    aide: [0.90, 1.00, 0.95, 1.10, 1.0, 0.1, 1.00, 'calme'], cadeau: [0.50, 0.70, 0.75, 0.90, 0.9, 0.6, 1.00, 'cible'], fete: [1.00, 1.50, 1.20, 1.25, 1.2, 1.0, 1.02, 'fete'], noir: [0.03, 0.10, 0.22, 0.12, 0.2, 0.0, 1.00, 'sommeil'],
  };
  const lum = { but: LUMIERES.accueil.slice(0, 7), v: LUMIERES.accueil.slice(0, 7), nom: 'accueil', faisceaux: 'calme', vitesse: 2.4 }, suivi = { id: null, k: 0, but: 0, p: V(0, 1.4, 0), c: new THREE.Color(1, 0.93, 0.82), de: S([-8.2, 0, 9.0]) }, dernierDome = { c: new THREE.Color(), k: 0, p: V(0, 0, 0) }, feu = { p: V(0, 0, 0), k: 0, c: new THREE.Color(1, 0.42, 0.10) }, rCible = V(0, 0.2, -3);
  /** passe à une autre ambiance ; vitesse : 1 = lent, 10 = d'un coup */
  function eclairage(nom, vitesse = 2.4) { const L = LUMIERES[nom] || LUMIERES.plein; lum.nom = nom; lum.but = L.slice(0, 7); lum.faisceaux = L[7]; lum.vitesse = vitesse; if (vitesse >= 50) lum.v = lum.but.slice(); }
  const suivable = (id) => (id === 'gros' ? (gros && gros.A ? { pos: gros.A.position, large: Math.max(1.6, gros.A.rayon * 1.05) } : null) : joueurs.get(id) || hotes[id]);
  function poursuivre(id, force = 1) { suivi.but = id ? force : 0; if (id) { if (suivi.id !== id && suivi.k < 0.05) { const j = suivable(id); if (j) suivi.p.copy(j.pos || (j.g || j.p).position); } suivi.id = id; } }
  const FF = decor.U; FACES.forEach((f, i) => { FF.fP.value[i].copy(f.p); FF.fD.value[i].copy(f.d); FF.fC.value[i].set(f.i, f.i, f.i); });
  const GAIN = [1.55, 1.70], centre = V(0, 0, 0), milieu = [V(0, 1.2, -3.5), V(0, 1.2, 0.8)], etendue = [6, 2];
  function majLumiere(dt, t) {
    const k = 1 - Math.exp(-dt * lum.vitesse); for (let i = 0; i < 7; i++) lum.v[i] += (lum.but[i] - lum.v[i]) * k; const [b, c, n, m, e, sc, ex] = lum.v, bat = 1 + 0.30 * pouls + 1.3 * coup, U = decor.U;
    U.G.value.set(b * (1 + 0.10 * coup), c * bat, n * (1 + 0.22 * pouls + 0.8 * coup), sc); U.GE.value.set(m * (1 + 0.25 * coup), e); effets.U.expo.value = ex; U.temps.value = t;
    U.pc && decor.teinte.tA.value.copy(amb.As); decor.teinte.tB.value.copy(amb.Bs); decor.teinte.tK.value = amb.k;
    // qui est éclairé par quoi : le centre et l'étendue de ce qu'on regarde
    const vus = [...joueurs.values()].filter((j) => !j.devant && j.pos && j.donnees.connecte), dev = [...joueurs.values()].filter((j) => j.devant), H = Object.values(hotes).filter((h) => h.vu), cadrer = (L, i, dy) => { if (!L.length) return; centre.set(0, 0, 0); for (const p of L) centre.add(p); centre.multiplyScalar(1 / L.length); let r = 0; for (const p of L) r = Math.max(r, Math.hypot(p.x - centre.x, p.z - centre.z)); centre.y = SCENE + dy; milieu[i].copy(centre); etendue[i] = r + 0.75; };
    const seul = planCourant === 'joueur' && joueurs.get(joueurVise); cadrer((seul && nomAffiche.startsWith('joueur') ? [seul] : vus).map((j) => j.pos), 0, 1.05); cadrer([...H.map((h) => h.g.position), ...dev.map((j) => j.pos)], 1, 1.0); if (gros && gros.A && gros.ta > -1) { milieu[1].set(0, SCENE + 1.1, 0.4); etendue[1] = 4; }
    spots.forEach((s, i) => { s.regler(milieu[i], etendue[i], U.G.value.x * GAIN[i], U.G.value.y * 1.15, amb.A, amb.B, amb.k); });     // les visages passent avant tout : un peu plus de lumière de face sur les gens que sur les meubles
    // un peu de lumière douce depuis la caméra, comme sur un vrai plateau : on voit les yeux sous les bonnets
    spots.forEach((s, i) => { const f = s.doux; f.position.copy(cam.position); f.position.y += 0.6; f.target.position.copy(milieu[i]); f.target.updateMatrixWorld(); f.intensity = (i ? 1.15 : 1.10) * (0.30 + 0.70 * U.G.value.x) * (!i && seul && !suivi.but ? 1 + 1.1 * doux((0.86 - U.G.value.x) / 0.34) : 1); });
    // la poursuite : un rond de lumière qui rejoint quelqu'un et ne le lâche plus
    const j = suivi.id && suivable(suivi.id); { const auto = !suivi.but && seul ? Math.max(0, 0.95 - lum.v[0]) * 0.8 : 0; if (auto && suivi.id !== joueurVise) { suivi.id = joueurVise; suivi.p.copy(seul.pos).setY(SCENE + 1.12); } suivi.vise = suivi.but || auto; } suivi.k += (suivi.vise - suivi.k) * (1 - Math.exp(-dt * (suivi.vise ? 6 : 3))); if (j) { centre.copy(j.pos || j.g.position); centre.y = SCENE + 1.12; if (j.large) centre.y = j.pos.y + 0.6; suivi.p.lerp(centre, 1 - Math.exp(-dt * (j.large ? 14 : 6))); suivi.de.x = suivi.p.x * 0.6; }
    const d = suivi.de.distanceTo(suivi.p), I = suivi.k * 560, an = Math.atan((j && j.large || 1.05) / d); for (const s of spots) { const q = s.poursuite; q.position.copy(suivi.de); q.target.position.copy(suivi.p); q.target.updateMatrixWorld(); q.angle = an; q.penumbra = 0.30; q.intensity = I; q.color.copy(suivi.c); }
    const poser = (i, p, D_, cos, col, f) => { U.vP.value[i].set(p.x, p.y, p.z, 1); if (D_) U.vD.value[i].set(D_.x, D_.y, D_.z, cos); else U.vD.value[i].w = -1; U.vC.value[i].set(col.r * f, col.g * f, col.b * f); };
    // le fond de la télé se redessine en plusieurs fois : un rond de lumière qui court aurait toujours un temps de retard. Il s'efface pendant la course et revient à l'arrêt
    if (TELE) { if (!suivi.av) { suivi.av = suivi.p.clone(); suivi.calme = 1; } const lent = suivi.p.distanceTo(suivi.av) < 0.35 * Math.max(dt, 0.001); suivi.av.copy(suivi.p); suivi.calme += ((lent ? 1 : 0) - suivi.calme) * (1 - Math.exp(-dt * (lent ? 3 : 16))); }
    centre.copy(suivi.p).sub(suivi.de).normalize(); poser(0, suivi.de, centre, Math.cos(an), suivi.c, TELE ? I * suivi.calme : I);
    // les buzzers allumés, la flamme de la roquette et les explosions éclairent vraiment autour d'eux
    let dome = null; for (const q of joueurs.values()) if (q.dome.visible && !q.devant && (!dome || q.allume > dome.allume)) dome = q; dernierDome.k += ((dome ? 1 : 0) - dernierDome.k) * Math.min(1, dt * 9); if (dome) { dernierDome.c.copy(dome.dome.material.color); dernierDome.p.copy(dome.dome.position); dernierDome.p.y += 0.10; } poser(1, dernierDome.p, null, 0, dernierDome.c, dernierDome.k * 0.5);
    feu.k *= Math.exp(-dt * 3.2); const fl = roquette.visible ? 0.9 + 0.5 * Math.random() : 0; if (fl) feu.p.copy(roquette.position); poser(2, feu.p, null, 0, feu.c, feu.k * 60 + fl); if (faisceau.visible) { centre.copy(boite.position); centre.y += 0.55; tmpC.set(remise && remise.legende || '#FFE7A0'); poser(3, centre, null, 0, tmpC, 3.2 * faisceau.material.uniforms.k.value); } else U.vC.value[3].set(0, 0, 0);
    for (const [i, s] of spots.entries()) { const q = s.pres; if (feu.k > 0.03 || fl) { q.position.copy(feu.p); q.color.copy(feu.c); q.intensity = feu.k * 60 + fl; q.distance = 14; } else if (i && faisceau.visible) { q.position.copy(boite.position); q.position.y += 0.7; q.color.copy(tmpC); q.intensity = 3.2 * faisceau.material.uniforms.k.value; q.distance = 7; } else { q.position.copy(dernierDome.p); q.color.copy(dernierDome.c); q.intensity = i ? 0 : dernierDome.k * 0.22; q.distance = 4; } }
    // les ombres que les personnages font sur le décor
    const O = [[spots[0], 0], [spots[0], 1], [spots[1], 0], [spots[1], 1]], oui = [vus.length, vus.length, H.length + dev.length, H.length + dev.length], oI = [], oK = []; O.forEach(([s, q], i) => { const l = s.face[q], w = l && l.castShadow && l.shadow.map && l.shadow.map.depthTexture; U['o' + i].value = w || null; if (w) U.oM.value[i].copy(l.shadow.matrix); oI.push(s.ordreFace[q]); oK.push(w && oui[i] ? 1 : 0); }); U.oI.value.set(...oI); U.oK.value.set(...oK);
    let q = 0; for (const x of [...H.map((h) => h.g.position), ...dev.map((x) => x.pos), ...vus.map((x) => x.pos)]) if (q < 8) U.pied.value[q++].set(x.x, x.z, 0.30, 0.50); if (boite.visible && q < 8) U.pied.value[q++].set(boite.position.x, boite.position.z, 0.46, 0.62); while (q < 8) U.pied.value[q++].w = 0;
    // les faisceaux qui balaient la salle ; de près, on ne filme pas à travers la brume
    if (lum.faisceaux === 'cible') { const x = suivi.id && suivable(suivi.id); if (x) rCible.copy(x.pos || x.g.position); else if (boite.visible) rCible.copy(boite.position); } faisceaux.regler(lum.faisceaux, rCible); { const pres = /^(joueur|trio|gros|cadeau)/.test(nomAffiche); faisceaux.U.k.value = (BRUME[nomAffiche] ?? (pres ? 0.40 : 1)) * (lum.faisceaux === 'cible' ? (pres ? 0.18 : 0.6) : 1); } faisceaux.avancer(dt, t, { A: V(amb.A.r, amb.A.g, amb.A.b), B: V(amb.B.r, amb.B.g, amb.B.b), pouls, ambiance: api.ambiance, coup });
    foule.avancer(dt, t, { lueur: centre.copy(amb.moyenne).multiplyScalar(0.55 * U.GE.value.x), eclair: tmpV.set(1, 0.95, 0.85).multiplyScalar(0.05 * coup), A: amb.A3, B: amb.B3, tempo: 2.05, noel: saison === 'noel', kB: U.G.value.x, kC: U.G.value.y, kT: amb.k, pouls, noms: ordre.map((id) => joueurs.get(id).donnees.nom), fond: api.ambiance > 0.6 ? 0.5 : 0, hauteur: H_, gain: nomAffiche.startsWith('public') ? 2.3 : nomAffiche === 'salle' ? 3.2 : 1.35 });
  }
  const tmpV = V(0, 0, 0); amb.A3 = V(1, 1, 1); amb.B3 = V(1, 1, 1);
  // chacun reçoit la lumière du lieu où il se tient
  let tourEnv = 0;
  function majMatieres() {
    tourEnv++; const utiles = new Set(), un = (perso, p, i) => { const s = sondes.pres(p); if (!s) return; utiles.add(s); if (s.env && ((tourEnv + i) % 16 === 0 || perso.userData.sonde !== s || perso.userData.nbM !== perso.userData.modele)) { eclairerPerso(perso, s.env.texture, 1); perso.userData.sonde = s; perso.userData.nbM = perso.userData.modele; } };
    let i = 0; for (const h of Object.values(hotes)) if (h.vu) un(h.p, h.g.position, i++); for (const j of joueurs.values()) if (j.pos) un(j.perso, j.pos, i++); if (boite.visible || roquette.visible || gros) { const s = sondes.pres(gros ? CENTRE_GROS : boite.position); if (s && s.env) objets(s.env.texture); }
    if (tourEnv % (Q === 'haute' ? 2 : 5) === 0) sondes.avancer(utiles);
  }
  const objets = (env) => { for (const o of [...boites, ...socles, ...boites.map((b) => b.userData.objet), objet, roquette, gros && gros.A && gros.A.groupe]) if (o && o.visible) o.traverse((m) => { if (m.isMesh) for (const x of [].concat(m.material)) if (x.isMeshStandardMaterial && x.envMap !== env) { x.envMap = env; if (x.metalness > 0.78) { x.metalness = 0.78; if (!x.roughnessMap) x.roughness = Math.max(x.roughness, 0.17); } } }); };   // un métal parfait ne renvoie que le noir de la salle : on lui laisse un peu de sa couleur

  // ------------------------------------------------------------ boucle
  let largeur = 0, hauteur = 0, images = 0, L_ = 16, H_ = 9;
  // La finesse de l'image : la plus haute que la carte graphique tient sans forcer. Un chargement ou un à-coup ne compte pas : il faut que ça dure,
  // et si réduire l'image n'accélère rien (c'est alors le processeur ou un autre programme qui freine), elle redevient fine et n'est plus réduite.
  const finesse = TELE ? finesseTele() : (() => {
    const [BAS, HAUT] = { haute: [0.8, 1.4], moyenne: [0.75, 1], basse: [0.65, 1] }[Q] || [0.75, 1], gl = rendu.getContext(), attente = [], images_ = [], carte = [];
    let chrono = gl.getExtension('EXT_disjoint_timer_query_webgl2'), k = 1, voulu = 1, enCours = null, bilan = 8, peine = 0, aise = 0, avant = 0, repos = 0, tour = 0, patience = 3, montee = -99; const milieu = (L) => { L.sort((a, b) => a - b); return L.length ? L[L.length >> 1] : 0; }, moyenne = (L) => { L.sort((a, b) => a - b); const n = Math.ceil(L.length * 0.88); let s = 0; for (let i = 0; i < n; i++) s += L[i]; return n ? s / n : 0; };      // sans le dixième le plus lent : les à-coups
    return {
      get k() { return k; }, get etat() { return { k, voulu, peine, aise, repos, chrono: !!chrono, ms: api._.ms }; },
      /** entoure le dessin d'une image, pour savoir combien de temps la carte graphique y passe vraiment */
      debut() { if (chrono && !enCours && attente.length < 4 && ++tour % 6 === 0 && !gl.isContextLost()) { enCours = gl.createQuery(); gl.beginQuery(chrono.TIME_ELAPSED_EXT, enCours); } },
      fin() { if (enCours) { gl.endQuery(chrono.TIME_ELAPSED_EXT); attente.push(enCours); enCours = null; } while (attente.length && gl.getQueryParameter(attente[0], gl.QUERY_RESULT_AVAILABLE)) { const q = attente.shift(); if (!gl.getParameter(chrono.GPU_DISJOINT_EXT)) carte.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(q); } },
      oublier() { attente.length = carte.length = 0; enCours = null; chrono = gl.getExtension('EXT_disjoint_timer_query_webgl2'); },
      /** à une coupe de plan, un changement de finesse ne se voit pas */
      coupe() { if (voulu !== k) { k = voulu; largeur = 0; } },
      image(d) {
        if (d > 0.25 || document.hidden) return; images_.push(d * 1000); if (temps < bilan) return; bilan = temps + 2; const nb = images_.length, m = moyenne(images_), g = milieu(carte), sur = carte.length > 4; images_.length = carte.length = 0; if (nb < 12) return; api._.ms = { image: m, carte: sur ? g : null };
        const dur = sur ? g > 12.5 && m > 17.6 && (g > m * 0.42 || k > 1) : m > 23, facile = sur ? (g < 7.5 && m < 19) || (k < 1 && g < Math.min(11, m * 0.36)) : k < 1 && m < 17.8; peine = dur ? peine + 1 : 0; aise = facile ? aise + 1 : 0;
        if (avant && !sur) { if (dur && m > avant * 0.93) { voulu = 1; k = 1; largeur = 0; repos = temps + 90; } avant = 0; peine = 0; return; }
        if (peine >= 3 && temps > repos && k > BAS) { if (temps - montee < 40) patience = Math.min(60, patience * 2); avant = m; k = voulu = sur ? Math.max(BAS, k * 0.88) : BAS; largeur = 0; peine = aise = 0; repos = temps + 8; } else if (aise >= patience && temps > repos && voulu < HAUT && (sur || k < 1)) { voulu = Math.min(sur ? HAUT : 1, k * 1.12); aise = 0; repos = temps + 6; montee = temps; }
      },
    };
  })();
  // à la télé : la taille de l'image et le rythme du fond suivent ce que la puce tient vraiment, mesuré sur des images normales
  function finesseTele() {
    const PAS = [1080, 900, 720, 630, 540, 450, 396], L = []; let i = PAS.indexOf(Number(options.hauteur) || 540), bilan = 5, peine = 0, aise = 0, dernier = 0, plafond = 0, mini = 2, maxi = PAS.length - 1; if (i < 0) i = 4;
    const choisir = (n) => { [mini, maxi, i] = n === 'fluide' ? [5, 6, 5] : n === 'fine' ? [1, 3, 2] : [2, 6, options.hauteur ? i : 4]; plafond = 0; largeur = 0; }; if (options.finesse && options.finesse !== 'auto') choisir(options.finesse);
    return { k: 1, choisir, get hauteur() { return Math.min(PAS[i], Math.round(canvas.clientHeight * (window.devicePixelRatio || 1))); }, get etat() { return { k: PAS[i] / 540, voulu: PAS[i] / 540, peine, aise, chrono: false, ms: api._.ms }; }, debut() {}, fin() {}, oublier() {}, coupe() { if (dernier) { dernier = 0; largeur = 0; } },
      image(d) {
        if (d > 0.4 || document.hidden) return; L.push(d * 1000); if (temps < bilan) return; bilan = temps + 2.5; const n = L.length; if (n < 8) { L.length = 0; return; } L.sort((a, b) => a - b); const m = L[n >> 1], q = L[Math.floor(n * 0.9)]; L.length = 0; api._.ms = { image: m, carte: null };
        effortFond = m < 20 ? 3 : m < 30 ? 2 : 1; peine = m > 44 ? peine + 1 : 0; aise = m < 18.5 && q < 26 ? aise + 1 : 0;
        if (peine >= 2 && i < maxi) { plafond = Math.max(plafond, i + 1); i++; peine = 0; dernier = 1; } else if (aise >= 5 && i > Math.max(plafond, mini)) { i--; aise = 0; dernier = 1; }
      } };
  }
  const de = decor.U.de.value, bougeCam = { x: 0, y: 0, z: 0, bx: 0, by: 0, bz: 0 };
  function reglerCamera(w, h) {
    const c = CAMERAS[nomAffiche] || CAMERAS.question, a = w / h, R = 16 / 9; cam.position.copy(S(c.p)); cam.up.set(0, 1, 0); cam.lookAt(S(c.v)); cam.fov = 2 * Math.atan(20.25 / 2 / c.f) * 180 / Math.PI; cam.aspect = R; cam.updateMatrixWorld();
    const s = secousseCam * secousseCam * 0.02, base = cadre.w * (1 - vie * doux((temps - debutPlan) / 12)); let fw = Math.min(1, base * Math.max(1, a / R)) * Math.min(1, a / R), fh = fw * R / a;             // fenêtre très large : on montre plus de côtés, sans rien couper en haut ni en bas
    if (fh > 1) { fw /= fh; fh = 1; }
    const x = Math.max(fw / 2, Math.min(1 - fw / 2, cadre.x + Math.sin(temps * 0.23) * 0.004 + (Math.random() - 0.5) * s)), y = Math.max(fh / 2, Math.min(1 - fh / 2, cadre.y + Math.sin(temps * 0.31) * 0.003 + (Math.random() - 0.5) * s));
    cam.setViewOffset(1600, 900, (x - fw / 2) * 1600, (y - fh / 2) * 900, fw * 1600, fh * 900); decor.U.f.value.set(x - fw / 2, 1 - (y + fh / 2), fw, fh);
    // la caméra flotte : un petit travelling, avec la vraie perspective (le décor connaît sa profondeur)
    const G_ = glisse(nomAffiche), age = temps - debutPlan, am = G_.a; de.set((Math.sin(temps * 0.21) * 0.6 + Math.sin(temps * 0.47 + 1) * 0.4) * am + G_.x * doux(age / 9) * sensGlisse, (Math.sin(temps * 0.27 + 2) * 0.6 + Math.sin(temps * 0.61) * 0.25) * am * 0.6, G_.z * doux(age / 9)); if (BAS) de.set(0, 0, 0);
    cam.position.addScaledVector(decor.U.pr.value, de.x).addScaledVector(decor.U.pu.value, de.y).addScaledVector(decor.U.pf.value, de.z); cam.updateMatrixWorld(); decor.U.vp.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  }
  const GLISSE = { large: { a: 0.10, x: 0.30, z: 0.9 }, accueil: { a: 0.06, x: 0.10, z: 0.5 }, question: { a: 0.05, x: 0.08, z: 0.5 }, mur: { a: 0.05, x: 0.08, z: 0.5 }, public1: { a: 0.02, x: 0.18, z: 0.3 }, public2: { a: 0.02, x: 0.18, z: 0.3 }, salle: { a: 0.04, x: 0.22, z: 0.4 }, hote: { a: 0.02, x: 0.04, z: 0.16 }, cadeau: { a: 0.018, x: 0.03, z: 0.12 }, gros: { a: 0.012, x: 0.02, z: 0.08 } }, glisse = (n) => GLISSE[n] || (n.startsWith('trio') ? { a: 0.018, x: 0.035, z: 0.16 } : { a: 0.010, x: 0.018, z: 0.08 }); let sensGlisse = 1;
  const montre = { js: [], retard: [], ecart: [], avant: 0, n: 0, attente: 0, detail() {
    const L = this.ecart.sort((a, b) => a - b), moy = (x) => (x.length ? x.reduce((a, b) => a + b, 0) / x.length : 0), q = (k) => (L.length ? L[Math.min(L.length - 1, Math.floor(L.length * k))] : 0), d = `js${moy(this.js).toFixed(1)} r${moy(this.retard).toFixed(1)} v${q(0.05).toFixed(1)} i${q(0.5).toFixed(1)} h${q(0.95).toFixed(0)} s${this.attente.toFixed(1)}`; this.js = []; this.retard = []; this.ecart = []; return d; } };
  function boucle(quand) {
    requestAnimationFrame(boucle); if (api.pause) return; const d = horloge.getDelta(), a = performance.now(); finesse.image(d); image_(Math.min(PAS_MAX, d)); const b = performance.now();
    if (quand && montre.js.length < 3000) { montre.js.push(b - a); montre.retard.push(a - quand); if (montre.avant) montre.ecart.push(quand - montre.avant); montre.avant = quand; if (++montre.n % 300 === 0) { rendu.getContext().getError(); montre.attente = performance.now() - b; } }
  }
  // ------------------------------------------------------------ à la télé : peu de puissance, alors chacun ne bouge que si on le voit, et sa lumière se calcule à part
  let dernierMur = -1, tourL = 0; const projete = V(0, 0, 0), chemin = new Map();
  function animer(p, t, dt, pos) {
    if (!TELE) return animerPerso(p, t, dt); const u = p.userData; projete.copy(pos); projete.y += 1.1; projete.project(cam); const vu = projete.z < 1 && Math.abs(projete.x) < 1.35 && Math.abs(projete.y) < 2.1; u.attente = (u.attente || 0) + dt; u.tourA = (u.tourA || 0) + 1;
    if (u.modele && u.modele.visible !== vu) u.modele.visible = vu; if (vu && u.leger) { const d = cam.position.distanceTo(pos) || 1, h = H_ * 1.95 / (2 * d * Math.tan(cam.fov * Math.PI / 360)) / decor.U.f.value.w; finesseDe(p, h < (u.loin ? 200 : 175)); } const pas = !vu ? 0.25 : large_() && (u.tourA & 1) ? 1 : 0; if (pas === 1 || u.attente < pas) return; animerPerso(p, t, Math.min(0.12, u.attente)); u.attente = 0;
  }
  const large_ = () => cadre.w > 0.55 && !/^(joueur|hote|cadeau)/.test(nomAffiche);
  function dessinerLeger(dt, t) {
    decor.U.taille.value.set(L_, H_); if (!leger.avancer(nomAffiche, cam, [but.x - but.w / 2, 1 - but.y - but.w / 2, but.w, but.w], t, effortFond)) { rendu.setRenderTarget(null); rendu.setClearColor(0x0d0920, 1); rendu.clear(); return; } tourL++;
    const un = (p, pos, monde, i) => { const u = p.userData, L = u.lumiere || (u.estLeger || !u.creation ? u.lumiere = lumiereVide() : leger.LUM[monde]); if ((tourL + i) % 3 === 0 || u.monde !== monde) { u.monde = monde; projete.set(pos.x, SCENE + 1.25, pos.z); leger.eclairer(monde, projete, L, sondesL); } const M = u.leger; if (M) { const sale = (u.cendre && u.cendre.value > 0) || (u.tomate && u.tomate.value.x > 0), m = sale ? M.sale : M.propre; if (u.sale !== sale) { u.sale = sale; u.modele.traverse((o) => { if (o.isSkinnedMesh) { o.material = m; if (sale && o.userData.repos0) M.U.uRep.value.copy(o.userData.repos0); } }); } } };
    let i = 0; const gens = []; for (const h of Object.values(hotes)) if (h.vu) { un(h.p, h.g.position, 1, i++); gens.push({ x: h.g.position.x, y: SCENE, z: h.g.position.z, r: 1.15 }); } for (const j of joueurs.values()) if (j.pos) { const m = j.devant || (j.entree && j.entree.devant) ? 1 : 0; un(j.perso, j.g.position, m, i++); if (m && j.g.position.y < SCENE + 0.3) gens.push({ x: j.g.position.x, y: SCENE, z: j.g.position.z, r: 1 }); }
    if (tourL % 3 === 1) { projete.set(0, SCENE + 1.2, -3.4); leger.eclairer(0, projete, leger.LUM[0], sondesL); if (gros) projete.copy(CENTRE_GROS); else projete.set(boite.position.x, SCENE + 0.9, boite.position.z); leger.eclairer(1, projete, leger.LUM[1], sondesL); }
    const F_ = effets.U.flash.value; F_.multiplyScalar(Math.exp(-dt * 7)); effets.U.eclat.value = Math.max(0, effets.U.eclat.value - dt * 1.6);
    leger.dessiner(cam, { cache: !!entreeA || !!(gros && gros.A) || soucoupe.visible === true || [...joueurs.values()].some((j) => j.entree || j.rapt), gens });
  }
  let effortFond = 1;
  let vueFoule = '', vueOmbres = '', tourOmbres = 0; rendu.shadowMap.autoUpdate = false;
  const BRUME = { mur: 0.55, hote: 0.55, question: 0.75, gros: 0.30 };
  // au-delà, une image très lente ralentit les gestes au lieu de les faire sauter ; 15 images par seconde suffisent pour rester à l'heure
  const FLOU_FOULE = { mur: 0, trio: 2, trioD: 2, trioG: 2, hote: 2, cadeau: 3, gros: 4 };
  const miroir = new THREE.Matrix4().makeTranslation(0, 2 * SCENE, 0).multiply(new THREE.Matrix4().makeScale(1, -1, 1)), mSauve = [];
  function image_(dt) {
    temps += dt; const t = temps, w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    if (w !== largeur || h !== hauteur) { largeur = w; hauteur = h; const dpr = TELE ? finesse.hauteur / h : Math.min(Q === 'haute' ? 1.5 : 1, window.devicePixelRatio || 1); if (rendu.getPixelRatio() !== dpr || canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) { rendu.setPixelRatio(dpr); rendu.setSize(w, h, false); } rendu.getDrawingBufferSize(tampon); L_ = Math.max(2, Math.round(tampon.x * finesse.k)); H_ = Math.max(2, Math.round(tampon.y * finesse.k)); if (TELE) leger.taille(L_, H_); else { toileP.setSize(L_, H_); reflet.setSize(Math.ceil(L_ / 2.5), Math.ceil(H_ / 2.5)); } contact.taille(L_, H_); decor.U.taille.value.set(L_, H_); faisceaux.U.taille.value.set(L_, H_); amb.taille(H_); if (['question', 'accueil', 'mur'].includes(planCourant)) viser(planCourant); }
    const k = 1 - Math.exp(-dt * vitesseCadre); cadre.x += (but.x - cadre.x) * k; cadre.y += (but.y - cadre.y) * k; cadre.w += (but.w - cadre.w) * k; secousseCam = Math.max(0, secousseCam - dt * 1.6); coup = Math.max(0, coup - dt * 1.8);
    const sp = api.spectre ? api.spectre() : null, niveau = sp ? (sp[1] + sp[2] + sp[3] + sp[4]) / 4 : api.ambiance * (0.25 + 0.25 * Math.sin(t * 2.4)); pouls += (niveau - pouls) * Math.min(1, dt * 12);
    // la vue : tant que la nouvelle n'est pas arrivée, on reste sur la précédente
    if (decor.choisir(nomVue)) { if (nomAffiche !== nomVue) { nomAffiche = nomVue; finesse.coupe(); sensGlisse = Math.random() < 0.5 ? -1 : 1; } } else decor.choisir(nomAffiche);
    if (foule.pret && vueFoule !== nomAffiche) { vueFoule = nomAffiche; foule.cadrer(CAMERAS[nomAffiche] || CAMERAS.question, FLOU_FOULE[nomAffiche] || nomAffiche.startsWith('joueur')); }
    // personnages
    const E = options.etat ? options.etat() : null, lumP = 0.35 + 0.65 * decor.U.G.value.x;
    for (const H of Object.values(hotes)) { H.g.visible = H.vu; if (!H.vu) continue; H.g.position.lerp(H.but, 1 - Math.exp(-dt * 3.5)); H.angle += (H.butAngle - H.angle) * (1 - Math.exp(-dt * 4)); H.g.rotation.y = H.angle; animer(H.p, t, dt, H.g.position); }
    for (const j of joueurs.values()) {
      j.pos.lerp(j.but, 1 - Math.exp(-dt * 4)); j.angle += (j.butAngle - j.angle) * (1 - Math.exp(-dt * 4)); j.g.position.copy(j.pos); if (!j.devant) j.g.position.y += Math.max(0, Math.min(0.36, (1.58 - tailleYeux(j.perso)) * HUMAIN)); j.g.rotation.y = j.angle; if (j.entree) { const R_ = j.entree, monde = R_.devant ? avant : arriere; j.g.position.copy(R_.p); j.g.rotation.y = R_.a; if (j.g.parent !== monde) monde.add(j.g); } const fige = j.donnees.gel > 0 && (!E || E.now < j.donnees.gel) && !j.devant; if (!fige) j.tGel = t; animer(j.perso, fige ? j.tGel : t, fige && t > j.tGel + 0.25 ? 0 : dt, j.g.position);   // une marche derrière le pupitre pour les petits
      j.saut = Math.max(0, j.saut - dt * 2.4); j.secousse = Math.max(0, j.secousse - dt * 2.2); j.envol = Math.max(0, j.envol - dt * 0.75);
      elan(j.id, oElan); j.perso.position.set(Math.sin(t * 46) * 0.03 * j.secousse + oElan.x, Math.sin(j.saut * Math.PI) * 0.08 + Math.sin(j.envol * Math.PI) * 3.2 + oElan.y - (j.sous || 0) * 1.25, 0); j.perso.rotation.set(j.envol * Math.PI * 4, oElan.r, Math.sin(t * 46) * 0.03 * j.secousse + oElan.z); { const a = j.rapt; if (a) { j.perso.position.x += a.x; j.perso.position.y += a.y; j.perso.position.z += a.z; j.perso.rotation.y += a.a; j.perso.scale.setScalar(j.taille0 * a.e); j.perso.visible = a.vu && j.donnees.connecte; j.pris = true; } else if (j.entree) { const R_ = j.entree, h = 0.92; j.perso.rotation.x += R_.rx; j.perso.rotation.z += R_.rz; j.perso.position.y += h - h * Math.cos(R_.rx); j.perso.position.z -= h * Math.sin(R_.rx); j.perso.scale.setScalar(HUMAIN * R_.e); j.perso.visible = R_.vu; j.pris = true; } else if (j.pris) { j.pris = false; j.perso.scale.setScalar(j.taille0); j.perso.visible = j.donnees.connecte; } else j.taille0 = j.perso.scale.x; }
      if (t < (j.fume || 0) && j.envol <= 0 && Math.random() < dt * 9 * Math.min(1, (j.fume - t) / 3)) pouvoirs.bouffee(tetePos(j, 0.20).add(tmpV.set((Math.random() - 0.5) * 0.16, 0, (Math.random() - 0.5) * 0.10)), { vy: 0.22, vie: 1.5 + Math.random() * 0.6, de: 0.04, a: 0.30, chaud: 0.12, op: 0.34, monte: 0.32 });
      if (j.poste != null) { j.dome.position.copy(POSTES[j.poste].dome); j.ecran.placer(j.poste); } j.ecran.avancer(dt); j.ecran.m.visible = j.poste != null && j.donnees.connecte;
      // la glace dure ce que dit le serveur, et casse en éclats ; la carapace encaisse puis éclate
      const gele = j.donnees.gel > 0 && (!E || E.now < j.donnees.gel) && j.donnees.connecte && !j.devant; if (pouvoirs.vivre(j.glace, gele, dt, t, { lum: lumP })) eclater(tetePos(j, -0.35), ['#CFF1FF', '#8FD3FF', '#ffffff'], 26, 2.6, 0.55);
      if (j.touche && t > j.touche + 0.75) { j.touche = 0; eclater(tetePos(j, -0.2), ['#5CC8FF', '#CFEFFF'], 16, 2.4, 0.4); } if (pouvoirs.vivre(j.bulle, (!!j.donnees.bouclier || !!j.touche) && j.donnees.connecte && !j.devant, dt, t, { lum: lumP, monte: 3, baisse: 9 })) j.bulle.scale.setScalar(1); if (j.bulle.visible) j.bulle.scale.setScalar((0.6 + 0.4 * doux(j.bulle.material.uniforms.k.value)) * (1 + Math.sin(t * 2.6) * 0.012));
    }
    majVeille(); reglerCamera(w, h);
    if (roquette.visible) {
      roquette.scale.setScalar(nomAffiche.startsWith('joueur') ? 0.62 : 1); eR.t += dt; const jp = joueurs.get(eR.porteur), f = roquette.userData.flamme; f.scale.set(1 + Math.random() * 0.14, 0.85 + Math.random() * 0.35, 1 + Math.random() * 0.14); pouvoirs.mFlamme.uniforms.t.value = t; roquette.updateMatrixWorld(); pouvoirs.trainee(tmpV.set(0, -0.72, 0).applyMatrix4(roquette.matrixWorld), dt);
      if (eR.vol && jp) { eR.vol.t = Math.min(1, eR.vol.t + dt / 1.25); const b = orbite(jp, 0), e = doux(eR.vol.t), d = b.clone().sub(eR.vol.de); roquette.position.lerpVectors(eR.vol.de, b, e); roquette.position.y += Math.sin(e * Math.PI) * 1.1; roquette.rotation.set(0, 0, 0); roquette.lookAt(roquette.position.clone().add(V(d.x, Math.cos(e * Math.PI) * 2.4, d.z))); roquette.rotateX(Math.PI / 2); if (eR.vol.t >= 1) { eR.vol = null; eR.angle = 0; } }
      else if (jp) { eR.angle += dt * (2.3 + Math.min(1, eR.t / 22) * 4.2); roquette.position.copy(orbite(jp, eR.angle)); roquette.rotation.set(0, 0, 0); roquette.lookAt(orbite(jp, eR.angle + 0.3)); roquette.rotateX(Math.PI / 2); }
    }
    avancerTirs(dt, (E && E.e && E.e.vitesse) || 1);
    for (let i = eclats.length - 1; i >= 0; i--) { const e = eclats[i]; e.t += dt; e.v.y -= 7 * dt; e.m.position.addScaledVector(e.v, dt); if (e.t > e.vie || e.m.position.y < SCENE) { e.m.removeFromParent(); eclats.splice(i, 1); } else e.m.scale.multiplyScalar(Math.pow(0.98, dt * 60)); }
    majJets(dt); tomates.avancer(dt);
    if (confettis.visible) { conf.forEach((c, i) => { c.y -= c.v * dt; c.r += c.vr * dt; if (c.y < SCENE) c.y = 4.4 + Math.random(); m4.position.set(c.x + Math.sin(c.r * 0.6) * 0.18, c.y, c.z); m4.rotation.set(c.r, c.r * 0.7, c.r * 0.3); m4.scale.setScalar(doux((m4.position.distanceTo(cam.position) - 1.7) / 0.9)); m4.updateMatrix(); confettis.setMatrixAt(i, m4.matrix); }); confettis.instanceMatrix.needsUpdate = true; }
    if (regie && t > regie.fin) planSuivant();
    majDessous(dt); majEntree(dt); majCouronne(dt, t); majEpreuve(E, dt, t); pouvoirs.avancer(dt, lumP); majAttitudes(E); majParole(); jouerRemise(dt, t); majPistes(temps, dt); majRegards(t);
    // les écrans du plateau, puis la lumière
    if (!TELE) finesse.debut(); amb.A3.set(amb.A.r, amb.A.g, amb.A.b); amb.B3.set(amb.B.r, amb.B.g, amb.B.b); amb.serre = !/^(accueil|large|salle|public)/.test(nomAffiche); amb.avancer(dt, t, sp, pouls, coup); ecrans.lot = (E && E.lot) || null; if (E && E.e) ecrans.avancer(E.e, E.ouvert, E.regle, E.now, t, () => temps); if (!TELE || t - dernierMur > 0.085) { dernierMur = t; amb.peindre(t); }
    majLumiere(dt, t); if (TELE) { dessinerLeger(dt, t); images++; return; } majMatieres();
    // le public : net au loin, flou quand l'objectif est réglé sur quelqu'un
    const fl = FLOU_FOULE[nomAffiche] || (nomAffiche.startsWith('joueur') ? 5 : 0), F = foule.pret ? foule.scene : null; quadFoule.visible = false;
    if (F && fl) { F.visible = true; if (F.parent) F.removeFromParent(); const l = Math.ceil(L_ / fl), g = Math.ceil(H_ / fl); for (const c of cFoule) if (c.width !== l || c.height !== g) c.setSize(l, g); foule.P.taille.value.set(l, g); rendu.setRenderTarget(cFoule[0]); rendu.setClearColor(0, 0); rendu.clear(); rendu.render(F, cam); mFoule.uniforms.x.value = cFoule[0].texture; mFoule.uniforms.d.value.set(1 / l, 0); decor.dessiner(mFoule, cFoule[1]); mFoule.uniforms.x.value = cFoule[1].texture; mFoule.uniforms.d.value.set(0, 1 / g); decor.dessiner(mFoule, cFoule[0]); mPose.uniforms.x.value = cFoule[0].texture; quadFoule.visible = true; }
    else if (F) { if (F.parent !== arriere) arriere.add(F); foule.P.taille.value.set(L_, H_); }
    contact.calculer(scenes, cam);
    // les reflets dans le sol laqué : la scène de devant, à l'envers
    const devant = Object.values(hotes).some((x) => x.vu) || !!entreeA || [...joueurs.values()].some((j) => j.devant); decor.U.kRef.value = 0;
    if (Q !== 'basse' && devant && !nomAffiche.startsWith('joueur')) {
      const auto = rendu.shadowMap.autoUpdate, cv = confettis.visible; rendu.shadowMap.autoUpdate = false; confettis.visible = false; if (gros && gros.A) gros.A.masque.visible = false; contact.couper(true); mSauve.length = 0; for (const s of spots[1].L) if (s.castShadow) { mSauve.push(s.shadow.matrix.clone()); s.shadow.matrix.multiply(miroir); }
      avant.scale.y = -1; avant.position.y = 2 * SCENE; avant.updateMatrixWorld(true); rendu.setRenderTarget(reflet); rendu.setClearColor(0, 0); rendu.clear(); rendu.render(avant, cam); avant.scale.y = 1; avant.position.y = 0; avant.updateMatrixWorld(true);
      let i = 0; for (const s of spots[1].L) if (s.castShadow) s.shadow.matrix.copy(mSauve[i++]); confettis.visible = cv; if (gros && gros.A) gros.A.masque.visible = true; contact.couper(false); rendu.shadowMap.autoUpdate = auto; decor.U.tRef.value = reflet.texture; decor.U.kRef.value = 1;
    }
    // l'image : décor, public, joueurs, faisceaux, pupitres ; puis tout ce qui est devant
    rendu.setRenderTarget(toileP); rendu.setClearColor(0, 1); rendu.clear(); const pret = !!decor.courante; decor.quadFond.visible = decor.quadDevant.visible = faisceaux.mesh.visible = pret; if (F && !fl) F.visible = pret; quadFoule.visible = quadFoule.visible && pret;
    // les ombres : la scène du fond et celle de devant se relaient, une image sur deux. À une coupe, les deux sont refaites tout de suite
    const neuves = vueOmbres !== nomAffiche || tourOmbres < 4, ombre = rendu.shadowMap; vueOmbres = nomAffiche; tourOmbres++;
    ombre.needsUpdate = neuves || (tourOmbres & 1) === 0; rendu.render(arriere, cam); ombre.needsUpdate = neuves || (tourOmbres & 1) === 1; rendu.render(avant, cam); ombre.needsUpdate = false;
    effets.appliquer(toileP.texture, L_, H_, t, dt, amb.Bs); rendu.setRenderTarget(null); finesse.fin();
    images++;
  }
  // si la carte graphique se relance (veille du PC, Unreal qui prend tout), le plateau se reconstruit au lieu de rester noir
  canvas.addEventListener('webglcontextrestored', () => { if (TELE) { location.reload(); return; } finesse.oublier(); decor.oublier(); for (const s of sondes.sondes) { s.env = null; s.sale = true; } vueFoule = ''; largeur = 0; ['accueil', 'hote', 'large', 'mur', 'question', 'trio'].forEach(vue); vue(nomAffiche); });
  const attendre_ = (ms) => new Promise((ok) => setTimeout(ok, ms));
  /** une vue est là, prête à s'afficher ; faux si elle n'a pas pu se charger */
  api.arrive = async (nom) => { for (let i = 0; i < 400; i++) { const v = decor.vue(nom); if (v.T) return true; if (v.echecs > 4) return false; if (v.pret) await v.pret; if (!v.T) await attendre_(200); } return false; };
  api.publicPret = async () => { while (!foule.pret) await attendre_(120); };
  api.hotesPrets = () => Promise.all(Object.values(hotes).map((h) => h.p.userData.pret)).then(async () => { const g = new THREE.Group(), f = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, transparent: true, depthWrite: false, toneMapped: false, opacity: 0 })), b = new THREE.Mesh(gBord, basic('#FFD98A', { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); g.add(f, new THREE.Mesh(gTrou, mTrou), b); await chauffer(g); for (const h of Object.values(hotes)) { await chauffer(h.g); await chauffer(h.g, { auSol: true }); } });
  Object.assign(api, { essaiEntree: (t) => { if (!entreeA) return false; entreeA.v = 0; entreeA.t = t; Object.assign(cadre, but); return true; }, entrer, finirEntree, preparerEntree: (id) => { const j = joueurs.get(id); if (j) { const F = entrees.entreeDe(j.donnees); if (F.genre === 'ovni') soucoupe.charger(); return entrees.charger(F); } }, viderEntrees: () => entrees.vider(), rapt: (id) => { const j = joueurs.get(id); return j && { r: j.rapt, v: j.perso.visible, s: j.perso.scale.x, p: j.pris, sous: j.sous, t0: j.taille0 }; }, secousse: (k) => { secousseCam = Math.max(secousseCam, k); }, soucoupe, enfouir, monter, deterrer, tomber, couronner, tomateHote, get couronne() { return couronne.id; }, fumer: (id, n, c, f) => { const x = quiEst(id); if (x) fumer(V(x.g.position.x, SCENE, x.g.position.z), n, c, f); }, tourner(id, a, direct) { const h = hotes[id]; if (h) { h.butAngle = a; if (direct) h.angle = a; } }, poserHotes: (l, direct) => placerHotes(l, direct), image: image_, ambiancer: (a, direct) => amb.regler(a, direct), eclairage, poursuivre, public(nom, force, duree) { foule.humeur(nom, force, duree); }, ola() { foule.ola(); }, photos(k) { foule.photographier(k); }, reflet() { amb.reflet(); } });
  if (TELE) api.finesseTele = (n) => finesse.choisir(n);
  api.mesure = () => { const m = api._.ms; return { puce: String(api._.carte || '').replace(/^ANGLE \(|, OpenGL.*$|\)$/g, ''), taille: L_ + ' × ' + H_, ips: m && m.image ? Math.round(1000 / m.image) + ' images par seconde' : '-' }; };
  Object.assign(api._, { leger, TELE, arriere, avant, cam, eR, toileP, reflet, cFoule, decor, amb, foule, faisceaux, ecrans, spots, sondes, lum, contact, effets, rendu, suivi, finesse, montre, vue: () => nomAffiche, carte: (() => { const g = rendu.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''; })() });
  // les vues se chargent l'une après l'autre, dans l'ordre où la partie en a besoin (celle qu'on demande tout de suite passe devant)
  (async () => { for (const n of ['accueil', 'question', 'hote', 'mur', 'large', 'trio', 'joueur3', 'joueur4', 'salle', 'public1', 'joueur2', 'joueur5', 'trioD', 'trioG', 'cadeau', 'public2'].slice(0, TELE ? 3 : Q === 'basse' ? 10 : 16)) await vue(n).pret; })();
  plan('accueil', { direct: true }); requestAnimationFrame(boucle);
  return api;
}
