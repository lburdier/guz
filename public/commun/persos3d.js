// Personnages 3D de GUZ : douze humains réalistes, riggés, avec leurs animations et leurs expressions.
// Un fichier par perso dans /persos/<id>.glb : 8 clips (idle, gag, buzz, bon, faux, touche, victoire, defaite).
import * as THREE from '/vendor/three.min.js';
import { matierePerso, lumiereVide, fondre as enUnePiece, adopter, lacher } from '/commun/leger.js';
export { THREE };
let atelier = null;                                       // le créateur ne se charge que si on s'en sert
const ouvrirAtelier = () => atelier || (atelier = import('/commun/createur.js'));

// ---------------------------------------------------------------- matières et formes
export function mat(couleur, o = {}) {
  return new THREE.MeshStandardMaterial(Object.assign({ color: couleur, roughness: 0.72, metalness: 0 }, o));
}
export const toon = mat; // ancien nom, gardé pour le décor
const brillant = (c) => mat(c, { roughness: 0.22 });
const metal = (c) => mat(c, { roughness: 0.28, metalness: 0.85 });
const OR = () => metal('#F2C230');
const SOMBRE = '#1b1622';

export const G = {
  sphere: (r, w = 28, h = 20) => new THREE.SphereGeometry(r, w, h),
  demi: (r, w = 24) => new THREE.SphereGeometry(r, w, 12, 0, Math.PI * 2, 0, Math.PI / 2),
  bande: (r, debut, haut) => new THREE.SphereGeometry(r, 32, 8, 0, Math.PI * 2, Math.PI * debut, Math.PI * haut),
  cyl: (r1, r2, h, n = 24) => new THREE.CylinderGeometry(r1, r2, h, n),
  cone: (r, h, n = 20) => new THREE.ConeGeometry(r, h, n),
  boite: (x, y, z) => new THREE.BoxGeometry(x, y, z),
  rond: (x, y, z, r = 0.03) => new THREE.RoundedBoxGeometry(x, y, z, 3, Math.min(r, x / 2.01, y / 2.01, z / 2.01)),
  tore: (R, r, arc = Math.PI * 2) => new THREE.TorusGeometry(R, r, 10, 32, arc),
  capsule: (r, l) => new THREE.CapsuleGeometry(r, l, 8, 20),
  disque: (r, n = 24) => new THREE.CircleGeometry(r, n),
};

export function piece(geo, matiere) {
  const m = new THREE.Mesh(geo, matiere);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
export function pose(m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s) {
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  if (Array.isArray(s)) m.scale.set(s[0], s[1], s[2]); else if (s != null) m.scale.setScalar(s);
  return m;
}

// ---------------------------------------------------------------- yeux, sourcils, bouches
function oeil(r, iris = '#5a4634', repos = -0.6, regard = [0, 0]) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(G.sphere(r, 24, 18), mat('#ffffff', { roughness: 0.15 })));
  const globe = new THREE.Group();
  const calot = (rayon, angle, m) => {
    const c = new THREE.Mesh(new THREE.SphereGeometry(rayon, 22, 8, 0, Math.PI * 2, 0, angle), m);
    c.rotation.x = Math.PI / 2;
    return c;
  };
  globe.add(calot(r * 1.012, 0.64, mat(iris, { roughness: 0.25 })));
  globe.add(calot(r * 1.022, 0.34, new THREE.MeshBasicMaterial({ color: 0x0b0710 })));
  globe.add(pose(new THREE.Mesh(G.sphere(r * 0.13, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff })), r * 0.27, r * 0.3, r * 0.93));
  globe.rotation.set(-regard[1], regard[0], 0);
  g.add(globe);
  return Object.assign(g, { userData: { repos, r } });
}
function paupiere(o, peau) {
  const p = new THREE.Mesh(G.demi(o.userData.r * 1.09, 20), peau);
  p.rotation.x = o.userData.repos;
  o.add(p);
  o.userData.paupiere = p;
  return o;
}
// ---------------------------------------------------------------- chapeaux de saison
const hasardFixe = (n) => { const x = Math.sin(n * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };
function manchon(points, tours = 26, pli = 0, N = 22) {                                          // un tube souple dont le rayon varie : [x, y, z, rayon]
  const C = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2]))), P = [], I = [], a = new THREE.Vector3(), b = new THREE.Vector3(), t = new THREE.Vector3(), n = new THREE.Vector3(), z = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i <= N; i++) { const u = i / N, k = u * (points.length - 1), q = Math.min(points.length - 2, Math.floor(k)), f = k - q, r = points[q][3] + (points[q + 1][3] - points[q][3]) * f; C.getPoint(u, a); C.getTangent(u, t); n.crossVectors(t, z).normalize(); b.crossVectors(n, t); for (let j = 0; j <= tours; j++) { const w = j / tours * Math.PI * 2, e = r * (1 + pli * Math.sin(w * 3 + u * 9) * 0.05); P.push(a.x + (n.x * Math.cos(w) + b.x * Math.sin(w)) * e, a.y + (n.y * Math.cos(w) + b.y * Math.sin(w)) * e, a.z + (n.z * Math.cos(w) + b.z * Math.sin(w)) * e); if (i < N && j < tours) { const o = i * (tours + 1) + j; I.push(o, o + 1, o + tours + 1, o + 1, o + tours + 2, o + tours + 1); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
function fourrer(g, force) { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const k = (hasardFixe(Math.round(p.getX(i) * 900) + Math.round(p.getY(i) * 700) * 7 + Math.round(p.getZ(i) * 800) * 13) - 0.4) * force; p.setXYZ(i, p.getX(i) + n.getX(i) * k, p.getY(i) + n.getY(i) * k, p.getZ(i) + n.getZ(i) * k); } g.computeVertexNormals(); return g; }
function bonnetNoel(leger = 0) {
  const g = new THREE.Group(), rouge = mat('#B8121D', { roughness: 0.92, side: THREE.DoubleSide }), fourrure = mat('#F4F1EC', { roughness: 1 });
  g.add(pose(piece(fourrer(leger ? new THREE.TorusGeometry(0.335, 0.066, leger > 1 ? 5 : 7, leger > 1 ? 13 : 26) : new THREE.TorusGeometry(0.335, 0.062, 14, 64), leger ? 0.012 : 0.022), fourrure), 0, 0.03, 0, Math.PI / 2, 0, 0, [1, 1, 1.35]));
  g.add(piece(manchon([[0, 0.02, 0, 0.335], [0, 0.17, 0, 0.318], [0.01, 0.31, -0.01, 0.262], [0.05, 0.43, -0.02, 0.192], [0.11, 0.50, -0.02, 0.150]], leger > 1 ? 9 : leger ? 16 : 30, 1, leger > 1 ? 5 : leger ? 9 : 22), rouge));
  const bout = new THREE.Group(); bout.position.set(0.09, 0.49, -0.02);                 // la pointe et le pompon suivent la tête avec un temps de retard
  bout.add(piece(manchon([[-0.015, -0.03, 0, 0.158], [0.07, 0.05, 0, 0.126], [0.18, 0.055, 0.01, 0.092], [0.27, -0.01, 0.015, 0.064], [0.32, -0.10, 0.02, 0.040]], leger > 1 ? 6 : leger ? 11 : 22, 0, leger > 1 ? 4 : leger ? 8 : 22), rouge), pose(piece(fourrer(leger ? new THREE.SphereGeometry(0.088, leger > 1 ? 6 : 12, leger > 1 ? 5 : 9) : new THREE.SphereGeometry(0.088, 26, 20), leger ? 0.012 : 0.026), fourrure), 0.335, -0.165, 0.02));
  g.add(bout); g.userData.bout = bout;
  return g;
}
/** le même bonnet en deux pièces : le corps, et la pointe qui balance */
function bonnetLeger() {
  const e = bonnetNoel(1), b = e.userData.bout, p = b.position.clone(); b.removeFromParent(); const g = new THREE.Group(), corps = enUnePiece(e), bout = new THREE.Group(); b.position.set(0, 0, 0); bout.add(enUnePiece(b)); bout.position.copy(p); g.add(corps, bout); g.userData.bout = bout; const loin = enUnePiece(bonnetNoel(2)); loin.visible = false; g.add(loin); g.userData.lod = [[corps, bout], loin]; return g;
}
function chapeauSorciere() {
  const g = new THREE.Group();
  const noir = mat('#241a3d', { roughness: 0.85 });
  g.add(pose(piece(G.cyl(0.68, 0.7, 0.04, 32), noir), 0, 0.02, 0));
  g.add(pose(piece(G.cone(0.37, 0.9, 26), noir), 0, 0.47, 0, 0, 0, 0.1));
  g.add(pose(piece(G.tore(0.325, 0.045), mat('#FF8A1C')), 0, 0.1, 0, Math.PI / 2));
  g.add(pose(piece(G.rond(0.14, 0.12, 0.04, 0.02), OR()), 0, 0.1, 0.34));
  return g;
}

// ---------------------------------------------------------------- les personnages (modèles GLB)
const chargeur = new THREE.GLTFLoader();
chargeur.setMeshoptDecoder(THREE.MeshoptDecoder);
{ const lire = chargeur.loadAsync.bind(chargeur); chargeur.loadAsync = (u, f) => lire(u, f).then((g) => { g.parser = null; return g; }); }      // le fichier d'origine ne sert plus une fois ouvert : on rend sa place
const FICHES = await (await fetch('/persos/fiches.json')).json();
export const LISTE_PERSOS = Object.keys(FICHES);
export const reglages = { eclat: 1, temoin: null };      // temoin : prévenu de chaque geste (voir tv/temoin.js)
const modeles = new Map();
/** `leger` : la version pour les voir à plusieurs sur un téléphone, trois fois moins de triangles */
export function chargerModele(id, leger = false) {
  const fichier = leger === true ? 'l/' + id : reglages.tele ? 't/' + id : id; if (fichier !== id) id = fichier;
  if (!modeles.has(id)) {
    const p = chargeur.loadAsync(`/persos/${id}.glb`).then((g) => {
      if (id.startsWith('t/')) { g.scene.traverse((o) => { if (o.isMesh && o.material.map && !o.material.map.userData.taille) { o.material.map.anisotropy = 2; lacher(o.material.map); } }); return g; }
      const vues = new Set();
      g.scene.traverse((o) => { if (o.isMesh && !vues.has(o.material)) { vues.add(o.material); o.material.color.multiplyScalar(reglages.eclat); for (const k of ['map', 'normalMap', 'roughnessMap', 'emissiveMap']) if (o.material[k]) o.material[k].anisotropy = reglages.contact ? 8 : 2; if (!o.material.name.startsWith('tenue') && !reglages.contact) matiereVivante(o.material); } });
      return g;
    });
    p.catch(() => modeles.delete(id));
    modeles.set(id, p);
  }
  return modeles.get(id);
}
chargerModele.loader = chargeur;
/** le téléphone ne garde que les personnages voisins de celui qu'il montre : les autres rendent leurs images et leurs formes */
export function oublierModeles(garder, legers = false) {
  for (const [id, p] of [...modeles]) {
    if (garder.includes(id) || id.startsWith('l/') !== legers) continue; modeles.delete(id);      // la cabine et la vue du plateau rangent chacune les leurs
    p.then((g) => g.scene.traverse((o) => { if (!o.isMesh) return; o.geometry.dispose(); for (const m of [].concat(o.material)) { for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'alphaMap']) { const t = m[k]; if (t) { t.dispose(); const i = t.image; if (i && i.close) i.close(); } } m.dispose(); } })).catch(() => {});
  }
}
const ECHELLE = 1.3;      // les humains sont en mètres, le plateau est un peu plus grand que nature
const TETE = 0.26;        // les accessoires ajoutés à la tête (bonnet, tomate) sont dessinés pour une tête quatre fois plus grosse
const BOUCLES = new Set(['dessine', 'idle', 'victoire', 'defaite', 'neutre', 'pense', 'guette', 'nerveux', 'applaudit', 'montre']);

// la couleur choisie ne teinte que le vêtement : son masque est rangé dans l'alpha de la texture (1 = fixe, 0,5 = teinté)
function teindre(m, couleur) {
  const teinte = { value: new THREE.Color(couleur) };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTeinte = teinte;
    sh.fragmentShader = 'uniform vec3 uTeinte;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#ifdef USE_MAP
      vec4 tx = texture2D(map, vMapUv);
      diffuseColor.rgb *= tx.rgb * mix(vec3(1.0), uTeinte, clamp((1.0 - tx.a) * 2.0, 0.0, 1.0));
    #endif`);
  };
  m.customProgramCacheKey = () => 'tenue';
  return teinte;
}

export function creerPerso({ perso = 'regis', couleur = '#FF4B3A', saison = 'aucune', creation = null, dessin = null, leger = false } = {}) {
  if (creation) return creerSurMesure({ perso, couleur, saison, creation, dessin });
  const id = FICHES[perso] ? perso : 'regis', f = FICHES[id];
  const racine = new THREE.Group(), corps = new THREE.Group(), tete = new THREE.Group();
  corps.scale.setScalar(ECHELLE);
  tete.position.set(0, f.oeil, 0);
  tete.scale.setScalar(TETE);
  corps.add(tete);
  racine.add(corps);
  const chapeau = new THREE.Group();
  tete.add(chapeau);
  corps.visible = false;                                // rien ne flotte dans le vide pendant le chargement
  racine.userData = { perso: id, corps, tete, chapeau, couleur, saison: null, mixeur: null, clips: null, enCours: null, demande: 'idle', repos: 'idle', gag: 6 + Math.random() * 16, teinte: null, haut: f.haut, oeil: f.oeil, cadre: f.haut * ECHELLE - (f.chapeau ? 0.92 : 1.02) };
  poserChapeau(racine, saison);
  racine.userData.pret = chargerModele(id, leger).then((g) => { installer(racine, g); return racine; }).catch(() => racine);
  return racine;
}
function reposer0(u) {
  u.corps.updateWorldMatrix(true, true); const inv = u.corps.matrixWorld.clone().invert();
  u.modele.traverse((o) => { if (!o.isSkinnedMesh || o.userData.repos0) return; const i = Math.max(0, o.skeleton.bones.findIndex((b) => b.name === 'head')); o.userData.repos0 = inv.clone().multiply(o.skeleton.bones[i].matrixWorld).multiply(o.skeleton.boneInverses[i]).multiply(o.bindMatrix); });
}
const AILLEURS = new THREE.Matrix4().makeTranslation(0, 99, 0);
/** la copie donne à chaque morceau son propre squelette : vingt fois les mêmes os à recalculer et à renvoyer à la carte graphique, à chaque passe. On les remet en commun */
function partagerOs(modele, copie) {
  const A = [], vus = new Map(); let i = 0; modele.traverse((o) => A.push(o));
  copie.traverse((o) => { const s = A[i++]; if (!o.isSkinnedMesh || !s || !s.isSkinnedMesh) return; const k = vus.get(s.skeleton); if (k) o.skeleton = k; else vus.set(s.skeleton, o.skeleton); });
}
// pour ses ombres, un personnage n'a pas besoin de ses vingt matières : ses morceaux pleins sont soudés en un ou deux, qui ne se dessinent que dans les cartes d'ombre et de contact
const SOUDURES = new WeakMap(), VIDES = new Map(), vide = (cote) => { let m = VIDES.get(cote); if (!m) VIDES.set(cote, m = new THREE.MeshBasicMaterial({ name: 'ombre', colorWrite: false, depthWrite: false, side: cote })); return m; };
function coudre(L) {
  let n = 0, ni = 0; for (const o of L) { const g = o.geometry; n += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const p = new Float32Array(n * 3), os = new Uint16Array(n * 4), w = new Float32Array(n * 4), I = n > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let a = 0, b = 0;
  for (const o of L) {
    const g = o.geometry, P = g.attributes.position, S = g.attributes.skinIndex, W = g.attributes.skinWeight, X = g.index;
    for (let i = 0; i < P.count; i++) { const k = a + i; p[k * 3] = P.getX(i); p[k * 3 + 1] = P.getY(i); p[k * 3 + 2] = P.getZ(i); os[k * 4] = S.getX(i); os[k * 4 + 1] = S.getY(i); os[k * 4 + 2] = S.getZ(i); os[k * 4 + 3] = S.getW(i); w[k * 4] = W.getX(i); w[k * 4 + 1] = W.getY(i); w[k * 4 + 2] = W.getZ(i); w[k * 4 + 3] = W.getW(i); }
    if (X) for (let i = 0; i < X.count; i++) I[b++] = a + X.getX(i); else for (let i = 0; i < P.count; i++) I[b++] = a + i;
    a += P.count;
  }
  const G_ = new THREE.BufferGeometry(); G_.setAttribute('position', new THREE.BufferAttribute(p, 3)); G_.setAttribute('skinIndex', new THREE.BufferAttribute(os, 4)); G_.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4)); G_.setIndex(new THREE.BufferAttribute(I, 1)); return G_;
}
const SANS_CONTACT = /^(cheveux|cils|sourcils|meches|poils)/;
function souder(m) {
  const L = new Map(); m.traverse((o) => {
    if (!o.isSkinnedMesh || Array.isArray(o.material) || !o.visible || !o.castShadow) return; const x = o.material; if (x.alphaTest > 0 || x.transparent || x.alphaToCoverage) return;
    const seul = SANS_CONTACT.test(x.name), k = [o.parent.uuid, o.skeleton.uuid, x.side, seul].join(); if (!L.has(k)) L.set(k, { seul, cote: x.side, l: [] }); L.get(k).l.push(o);
  });
  for (const { seul, cote, l } of L.values()) {
    if (l.length < 2) continue; const o = l[0]; let geo = SOUDURES.get(o.geometry); if (!geo) SOUDURES.set(o.geometry, geo = coudre(l)); const v = vide(cote), s = new THREE.SkinnedMesh(geo, v);
    s.name = 'ombre'; s.castShadow = true; s.frustumCulled = false; s.position.copy(o.position); s.quaternion.copy(o.quaternion); s.scale.copy(o.scale); if (!seul) s.layers.enable(1); s.userData.soude = true;
    s.onBeforeRender = (r_, sc, c, g, mat_) => { if (mat_ === v) g.setDrawRange(0, 0); }; s.onAfterRender = (r_, sc, c, g) => g.setDrawRange(0, Infinity);      // rien à montrer à l'image
    o.parent.add(s); s.bind(o.skeleton, o.bindMatrix); for (const x of l) { x.castShadow = false; x.userData.soude = true; x.layers.disable(1); }
  }
}
function installer(racine, g) {
  const u = racine.userData, m = THREE.clonerSquelette(g.scene); partagerOs(g.scene, m);
  if (reglages.tele) { let M = null; m.traverse((o) => { if (!o.isMesh) return; if (!M) M = matierePerso(o.material.map, u, u.lumiere || (u.lumiere = lumiereVide())); o.material = M.propre; o.frustumCulled = false; o.castShadow = o.receiveShadow = false; }); u.leger = M; u.teinte = M.U.uTeinte; racine.userData.estLeger = true; }
  else m.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
    const n = o.material.name;
    if (n.startsWith('chaussures') && u.perso === 'eve') o.visible = false;                      // sa robe touche le sol : les souliers passaient au travers
    if (n.startsWith('tenue')) { o.material = o.material.clone(); u.teinte = teindre(o.material, u.couleur); if (!reglages.contact) matiereVivante(o.material); }
    else if (n.startsWith('cheveux')) o.material.alphaToCoverage = true;
    else if (n.startsWith('sourcils') || n.startsWith('cils')) { o.material.depthWrite = false; o.castShadow = false; }
  });
  if (reglages.souder) souder(m);
  u.corps.add(m);
  m.updateWorldMatrix(true, true);
  const os = m.getObjectByName('head');
  if (os) {                                             // la tête « virtuelle » suit l'os, axes droits
    u.corps.updateWorldMatrix(true, false);
    const but = new THREE.Matrix4().multiplyMatrices(u.corps.matrixWorld, new THREE.Matrix4().compose(new THREE.Vector3(0, FICHES[u.perso].oeil, FICHES[u.perso].tete), new THREE.Quaternion(), new THREE.Vector3(TETE, TETE, TETE)));
    but.premultiply(os.matrixWorld.clone().invert());
    but.decompose(u.tete.position, u.tete.quaternion, u.tete.scale);
    os.add(u.tete);
  }
  u.modele = m; reposer0(u);
  u.corps.visible = true;
  brancherClips(u, g.animations);
}
function brancherClips(u, animations) {
  if (u.mixeur) u.mixeur.stopAllAction();
  u.mixeur = new THREE.AnimationMixer(u.modele);
  u.clips = {}; u.enCours = null; u.poids = new Map(); u.fondu = null; u.rythme = u.rythme || 0.93 + Math.random() * 0.15;
  for (const c of animations) {
    const a = u.mixeur.clipAction(c);
    if (c.name.startsWith('danse_')) { a.setLoop(THREE.LoopRepeat, Math.max(2, Math.round(4.4 / c.duration))); a.clampWhenFinished = true; }      // une danse dure quatre à six secondes
    else if (!BOUCLES.has(c.name)) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
    u.clips[c.name] = a;
  }
  u.mixeur.addEventListener('finished', (e) => { if (e.action === u.enCours) lancerClip(u, u.repos, 0.4); });
  lancerClip(u, u.demande, 0);
}
// ---------------------------------------------------------------- un personnage créé par un joueur
function creerSurMesure({ perso, couleur, saison, creation, dessin }) {
  const racine = new THREE.Group(), corps = new THREE.Group(), tete = new THREE.Group(), chapeau = new THREE.Group();
  corps.scale.setScalar(ECHELLE); corps.visible = false; tete.position.y = 1.6; tete.scale.setScalar(TETE); tete.add(chapeau); corps.add(tete); racine.add(corps);
  const u = racine.userData = { perso, creation, corps, tete, chapeau, couleur, saison: null, mixeur: null, clips: null, enCours: null, demande: 'idle', repos: 'idle', gag: 6 + Math.random() * 16, teinte: null, cadre: 1.1, fiche: null, atelier: null };
  let suite = Promise.resolve();
  const caler = () => {                                   // la tête virtuelle, le chapeau de saison et le cadrage suivent le corps
    u.relief = null; const f = u.fiche = u.atelier.fiche(), osT = u.atelier.os.head; let p = new THREE.Vector3(0, 0, 0), b = osT;
    while (b && b.isBone) { p.add(b.userData.repos || (b.userData.repos = b.position.clone())); b = b.parent; }
    u.tete.position.set(0, f.oeil, f.tete).sub(p); osT.add(u.tete);
    u.cadre = f.haut * ECHELLE - (f.chapeau ? 0.92 : 1.02); const s = u.saison; u.saison = null; poserChapeau(racine, s || 'aucune');
  };
  const os0 = () => { for (const b of Object.values(u.atelier.os)) b.userData.repos = b.name === 'pelvis' ? new THREE.Vector3() : b.position.clone(); };
  u.saison = saison;
  u.pret = ouvrirAtelier().then(async (A) => {
    A.fabriquer.eclat = reglages.eclat;
    u.atelier = await A.fabriquer(creation, chargerModele, dessin); u.modele = u.atelier.groupe; os0(); corps.add(u.modele); reposer0(u);
    brancherClips(u, await u.atelier.clips()); corps.visible = true; caler(); u.comme = creation.comme;
    return racine;
  });
  // change des réglages en direct ; les demandes se suivent dans l'ordre
  u.appliquer = (n) => { suite = suite.then(() => u.pret).then(async () => {
    const enCours = u.nom || 'idle', temps = u.enCours ? u.enCours.time : 0; u.creation = n;
    if (!(await u.atelier.appliquer(n))) return; os0(); caler();
    if (n.comme !== u.comme) { u.comme = n.comme; brancherClips(u, await u.atelier.clips()); jouer(racine, 'gag', 0); } else if (u.enCours) { u.enCours.time = temps; void enCours; }
  }).catch((e) => console.error(e)); return suite; };
  return racine;
}
// d'un mouvement à l'autre : le nouveau monte en douceur pendant que tous les anciens s'effacent, sans à-coup même si on change d'avis en route
function lancerClip(u, nom, fondu = 0.3) {
  const a = u.clips && u.clips[nom], P = u.poids;
  if (!a) { u.demande = nom; return false; }
  const boucle = BOUCLES.has(nom); if (a === u.enCours && boucle) return true;
  const w0 = P.get(a) || 0; if (a === u.enCours || w0 < 0.02 || !boucle) { a.reset(); if (boucle) a.time = Math.random() * a.getClip().duration; }
  a.enabled = true; a.paused = false; a.setEffectiveTimeScale(boucle ? u.rythme : 0.97 + 0.06 * Math.random()); a.play();
  if (fondu <= 0 || !P.size) { for (const b of P.keys()) if (b !== a) b.stop(); P.clear(); P.set(a, 1); a.setEffectiveWeight(1); u.fondu = null; }
  else { const de = [...P].filter(([b]) => b !== a); u.fondu = { vers: a, de, w0, t: 0, d: fondu }; P.set(a, w0); a.setEffectiveWeight(Math.max(w0, 0.0001)); }
  u.enCours = a; u.nom = nom; if (reglages.temoin) reglages.temoin(u, 'c', nom, fondu, a); return true;
}
/** un téléphone qui regarde le plateau : le personnage fait ce que la télé vient de lui faire faire, au même instant du geste. Il ne décide plus de rien tout seul. */
export function suivre(perso, nom, fondu = 0.3, temps = 0, allure = 0) {
  const u = perso.userData; u.sage = true; if (BOUCLES.has(nom)) u.repos = nom; if (!u.clips) { u.demande = nom; return; } if (!u.clips[nom]) return;
  lancerClip(u, nom, fondu); const a = u.enCours, d = a.getClip().duration; if (temps > 0) a.time = BOUCLES.has(nom) || nom.startsWith('danse_') ? temps % d : Math.min(temps, Math.max(0, d - 0.05)); if (allure > 0) a.setEffectiveTimeScale(allure);
}
function fondre(u, dt) {
  const f = u.fondu; if (!f) return; f.t = Math.min(1, f.t + dt / f.d); const k = f.t * f.t * (3 - 2 * f.t), P = u.poids;
  for (const [b, w] of f.de) { const x = w * (1 - k); if (f.t >= 1) { b.stop(); P.delete(b); } else { b.setEffectiveWeight(x); P.set(b, x); } } const w = f.w0 + (1 - f.w0) * k; f.vers.setEffectiveWeight(w); P.set(f.vers, w); if (f.t >= 1) u.fondu = null;
}
// joue une animation, puis revient à la pose de repos (« idle », « pense », « victoire »...)
export function jouer(perso, nom, fondu) {
  const u = perso.userData;
  if (BOUCLES.has(nom)) u.repos = nom;
  u.gag = 12 + Math.random() * 20;
  return lancerClip(u, nom, fondu == null ? (nom === 'buzz' || nom === 'touche' ? 0.09 : nom === 'tape' ? 0.12 : BOUCLES.has(nom) ? 0.45 : 0.24) : fondu);
}
/** change ce qu'il fait au repos ; s'il est au milieu d'un geste, il le finit d'abord */
export function reposer(perso, nom, fondu = 0.6) {
  const u = perso.userData; if (u.repos === nom) return; if (u.clips && !u.clips[nom]) nom = 'idle'; const avant = u.repos; if (avant === nom) return; u.repos = nom; if (!u.clips) { u.demande = nom; return; } if (BOUCLES.has(u.nom) && !(u.nom || '').startsWith('danse_')) lancerClip(u, nom, fondu);
}
/** vrai s'il connaît ce geste */
export const sait = (perso, nom) => !!(perso.userData.clips && perso.userData.clips[nom]);

// après l'explosion : des plaques de cendre grise sur la peau, la tenue et le bonnet (voir CENDRE plus bas)
export function noircir(perso, oui) { const u = perso.userData; u.cendre = u.cendre || { value: 0 }; u.cendreBut = oui ? 1 : 0; if (!oui) u.cendre.value = 0; if (reglages.temoin) reglages.temoin(u, 'n', !!oui); }

// une tomate en pleine figure : la pulpe colle au visage, épaisse et luisante, coule, puis glisse en laissant des traces (voir TOMATE plus bas)
export function tacher(perso, oui = true, graine = Math.random()) {
  const u = perso.userData, T = u.tomate = u.tomate || { value: new THREE.Vector4() }, C = u.visage = u.visage || { value: new THREE.Vector3(0, 1.65, 0.06) }, f = u.creation ? u.fiche : FICHES[u.perso]; if (f && f.oeil) C.value.set(0, f.oeil, f.tete);
  u.essuie = null; if (oui) { T.value.set(0, 0, graine, 0); u.tache = 0; } else { T.value.set(0, 0, 0, 0); u.tache = null; } if (reglages.temoin) reglages.temoin(u, 't', !!oui, graine);
}
/** il s'essuie : la moitié de la pulpe part d'un revers de main, le reste sèche plus tard */
export function essuyer(perso) { const u = perso.userData; if (u.tache != null) { u.essuie = u.tache; if (reglages.temoin) reglages.temoin(u, 'e'); } }
/** la main avec laquelle il lance, et si elle est libre pour s'essuyer */
export const mainDe = (perso) => { const u = perso.userData, f = FICHES[u.creation ? u.creation.comme : u.perso] || {}; return { cote: f.main || 'r', libre: f.libre !== false }; };
/** le relief du visage, en mètres depuis le milieu des yeux : (x, y) => z ; pour y poser quelque chose */
export function relief(perso) {
  const u = perso.userData; if (u.relief) return u.relief; const f = u.creation ? u.fiche : FICHES[u.perso]; if (!u.modele || !f) return () => 0.1;
  const L = 26, H = 40, X0 = -0.095, Y0 = -0.17, dx = 0.19 / (L - 1), dy = 0.29 / (H - 1), g = new Float32Array(L * H).fill(-1);
  u.modele.traverse((o) => { if (!o.isMesh || !(/^cr_corps/.test(o.name) || /^(peau|visage)/.test([].concat(o.material)[0].name))) return; const p = o.geometry.attributes.position, M = o.userData.repos0, w = new THREE.Vector3(); if (!M) return; for (let i = 0; i < p.count; i++) { w.fromBufferAttribute(p, i).applyMatrix4(M); const x = w.x, y = w.y - f.oeil, z = w.z - f.tete, a = Math.round((x - X0) / dx), b = Math.round((y - Y0) / dy); if (a >= 0 && a < L && b >= 0 && b < H && z > 0) g[b * L + a] = Math.max(g[b * L + a], z); } });
  for (let n = 0; n < 6; n++) { const q = g.slice(); for (let b = 0; b < H; b++) for (let a = 0; a < L; a++) if (q[b * L + a] < 0) { let s = 0, k = 0; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const c = a + i, d = b + j; if (c >= 0 && c < L && d >= 0 && d < H && q[d * L + c] >= 0) { s += q[d * L + c]; k++; } } if (k) g[b * L + a] = s / k; } }
  const v = (a, b) => Math.max(0, g[Math.max(0, Math.min(H - 1, b)) * L + Math.max(0, Math.min(L - 1, a))]);
  return (u.relief = (x, y) => { const a = (x - X0) / dx, b = (y - Y0) / dy, i = Math.floor(a), j = Math.floor(b), p = a - i, q = b - j; return (v(i, j) * (1 - p) + v(i + 1, j) * p) * (1 - q) + (v(i, j + 1) * (1 - p) + v(i + 1, j + 1) * p) * q; });
}

export function majTenue(perso, couleur) {
  const u = perso.userData;
  u.couleur = couleur;
  if (u.creation) return;                                // sur mesure : la tenue a ses propres couleurs
  if (u.teinte) u.teinte.value.set(couleur);
}

/** à la télé : de loin, une version quatre fois plus simple, sans expressions ; de près, la belle */
export function finesseDe(perso, loin) {
  const u = perso.userData; if (!u.modele || !u.leger || (u.loin === loin && u.lodDe === u.modele && u.lodB === u.bonnetLod)) return; u.loin = loin; u.lodDe = u.modele; u.lodB = u.bonnetLod;
  u.modele.traverse((o) => { if (o.isSkinnedMesh) o.visible = (o.name === 'loin') === loin; }); if (u.bonnetLod) { for (const o of u.bonnetLod[0]) o.visible = !loin; u.bonnetLod[1].visible = loin; }
}
/** hauteur des yeux du modèle, en mètres */
export const tailleYeux = (perso) => { const u = perso.userData, f = u.creation ? u.fiche : FICHES[u.perso]; return (f && f.oeil) || 1.65; };

export function poserChapeau(perso, saison) {
  const u = perso.userData, f = u.creation ? u.fiche : FICHES[u.perso];
  if (u.saison === saison || !f) return;
  u.saison = saison;
  const c = u.chapeau;
  while (c.children.length) c.remove(c.children[0]);
  if ((saison !== 'noel' && saison !== 'halloween') || f.sansBonnet) return;
  const h = saison === 'noel' ? (reglages.tele ? bonnetLeger() : bonnetNoel()) : reglages.tele ? new THREE.Group().add(enUnePiece(chapeauSorciere())) : chapeauSorciere(); u.bout = h.userData.bout || null;
  const y = (f.haut - f.oeil) / TETE;                   // sommet de la tête (ou de son couvre-chef)
  if (f.chapeau) { h.scale.setScalar(0.6); h.position.set(0.1, y - 0.03, 0); h.rotation.z = -0.22; }
  else { const s = f.largeur / TETE / 0.345; h.scale.set(s, s, s * 1.18); h.position.set(0, y - 0.20, -0.05); h.rotation.set(-0.24, 0, -0.07); }
  c.add(h); u.bonnetLod = h.userData.lod || null; if (u.bonnetLod) { const l = !!u.loin; for (const o of u.bonnetLod[0]) o.visible = true; u.bonnetLod[1].visible = true; } if (reglages.tele) adopter(h, u.lumiere || (u.lumiere = lumiereVide()));
}

// ce qui fait qu'on y croit : il respire, change d'appui, cligne des yeux sans régularité, regarde quelqu'un, hausse les sourcils en parlant
const Z = { q: new THREE.Quaternion(), p: new THREE.Quaternion(), d: new THREE.Quaternion(), e: new THREE.Euler(), v: new THREE.Vector3(), w: new THREE.Vector3(), r: new THREE.Quaternion() };
function tourner(os, racineQ, x, y, z) {                // une petite rotation, dans les axes du personnage, ajoutée à la pose de l'animation
  os.parent.getWorldQuaternion(Z.p); Z.p.premultiply(Z.r.copy(racineQ).invert());       // parent -> personnage
  Z.d.setFromEuler(Z.e.set(x, y, z, 'YXZ')); Z.q.copy(Z.p).invert().multiply(Z.d).multiply(Z.p); os.quaternion.premultiply(Z.q);
}
const humeur = { voit: 0.95, tomate: 0.12, vise: 0.6, sursaute: 0.2, accuse: 0.5, dessine: 0.25, idle: 0.8, neutre: 1, buzz: 0.35, bon: 0.45, faux: 0.45, gag: 0.2, victoire: 0.5, defaite: 0.4, lance: 0.15, touche: 0.1, pense: 0.55, guette: 0.75, nerveux: 0.6, applaudit: 0.8, montre: 0.35, tape: 0.5, doute: 0.6, salut: 0.5, rit: 0.1, baille: 0.1, colere: 0.4, parle1: 0.55, parle2: 0.55, parle3: 0.55 };
function vivre(perso, u, t, dt) {
  if (!u.modele || !u.corps.visible) return;
  if (!u.vie) {
    const os = (n) => u.modele.getObjectByName(n) || null; u.vie = { tete: os('head'), cou: os('neck_01'), dos: os('spine_03'), bassin: os('spine_01'), y: 0, x: 0, by: 0, bx: 0, k: 0, regard: 0, cil: 1 + Math.random() * 3, ferme: -1, double: false, f: Math.random() * 99, sourcil: 0, sourire: 0.08 + Math.random() * 0.14, faces: [] };
    u.modele.traverse((o) => { const d = o.morphTargetDictionary; if (!d) return; const c = (n) => d[n] ?? d['cr_' + n]; if (c('cligne') != null) u.vie.faces.push({ o, cligne: c('cligne'), sourcil: c('sourcil'), sourire: c('sourire') }); });
  }
  if (!u.vie.poses) u.vie.poses = [u.vie.tete, u.vie.cou, u.vie.dos, u.vie.bassin].filter(Boolean).map((os) => [os, new THREE.Quaternion()]); for (const [os, q] of u.vie.poses) q.copy(os.quaternion); for (const f of u.vie.faces) { const m = f.o.morphTargetInfluences; if (!f.base) f.base = new Float32Array(m.length); for (let i = 0; i < m.length; i++) f.base[i] = m[i]; }
  const v = u.vie, k = u.nom && u.nom.startsWith('danse_') ? 0 : humeur[u.nom] ?? 0.3; v.k += (k - v.k) * Math.min(1, dt * 5); const racineQ = perso.getWorldQuaternion(new THREE.Quaternion()), parle = u.levres || 0, T = t + v.f;
  // le regard : vers une cible, avec un petit saut puis un arrêt, comme un vrai coup d'oeil
  if (v.tete && v.cou) {
    let by = v.by, bx = v.bx;
    if (u.cible) { v.tete.getWorldPosition(Z.w); Z.v.copy(u.cible).sub(Z.w).applyQuaternion(Z.q.copy(racineQ).invert()); by = Math.atan2(Z.v.x, Z.v.z); bx = -Math.atan2(Z.v.y, Math.hypot(Z.v.x, Z.v.z)); if (Math.abs(by) > 1.9) by = 0; }
    else if ((v.regard -= dt) <= 0) { v.regard = 1.3 + Math.random() * 3.6; const loin = Math.random() < 0.45; v.by = loin ? (Math.random() - 0.5) * 0.9 : 0; v.bx = loin ? (Math.random() - 0.4) * 0.22 : 0; }
    by = Math.max(-0.95, Math.min(0.95, by)); bx = Math.max(-0.32, Math.min(0.42, bx)); const h = Math.min(dt, 0.04), R_ = 46, A_ = 11.5; v.vy = (v.vy || 0) + ((by - v.y) * R_ - (v.vy || 0) * A_) * h; v.vx = (v.vx || 0) + ((bx - v.x) * R_ - (v.vx || 0) * A_) * h; v.y += v.vy * h; v.x += v.vx * h;
    const oy = Math.max(-1, Math.min(1, (by - v.y * (0.35 + 0.65 * v.k)) * 1.5)), ox = Math.max(-1, Math.min(1, (bx - v.x * (0.35 + 0.65 * v.k)) * 1.7)), ey = 1 - Math.exp(-dt * 26); if ((v.saccade = (v.saccade || 0) - dt) <= 0) { v.saccade = 0.35 + Math.random() * 1.7; v.sy = (Math.random() - 0.5) * 0.22; v.sx = (Math.random() - 0.5) * 0.14; } if (u.regardYeux) { const g = u.regardYeux.value; g.x += (oy + v.sy - g.x) * ey; g.y += (ox + v.sx - g.y) * ey; }
    const oui = parle * (0.05 + 0.04 * Math.sin(T * 5.1)), y = v.y * v.k + 0.018 * Math.sin(T * 0.83), x = v.x * v.k + oui + 0.012 * Math.sin(T * 1.17 + 1), z = 0.03 * Math.sin(T * 0.47) + parle * 0.04 * Math.sin(T * 3.3) - v.y * v.k * 0.10;
    tourner(v.cou, racineQ, x * 0.35, y * 0.36, z * 0.4); v.cou.updateMatrixWorld(true); tourner(v.tete, racineQ, x * 0.65, y * 0.64, z * 0.6);
  }
  // le pompon du bonnet : un petit ressort, secoué par les mouvements de la tête
  if (u.bout && v.tete) {
    v.tete.getWorldPosition(Z.w); const B = u.balance || (u.balance = { p: Z.w.clone(), v: new THREE.Vector3(), a: 0, b: 0, va: 0, vb: 0 }), h = Math.max(0.004, Math.min(dt, 0.04)); Z.v.copy(Z.w).sub(B.p).divideScalar(h); if (Z.v.lengthSq() > 60) Z.v.set(0, 0, 0); const ax = (Z.v.x - B.v.x) / h, ay = (Z.v.y - B.v.y) / h, az = (Z.v.z - B.v.z) / h; B.v.lerp(Z.v, 0.6); B.p.copy(Z.w);
    B.va += (-95 * B.a - 7.5 * B.va + Math.max(-60, Math.min(60, ax * 0.9 + ay * 1.1))) * h; B.vb += (-95 * B.b - 7.5 * B.vb + Math.max(-60, Math.min(60, az * 0.9))) * h; B.a = Math.max(-0.75, Math.min(0.75, B.a + B.va * h)); B.b = Math.max(-0.6, Math.min(0.6, B.b + B.vb * h)); u.bout.rotation.set(B.b, 0, B.a);
  }
  // la respiration et l'appui d'une jambe sur l'autre
  if (v.dos) tourner(v.dos, racineQ, -0.014 * Math.sin(T * 1.55), v.y * v.k * 0.10, 0);
  if (v.bassin) tourner(v.bassin, racineQ, 0, 0.018 * Math.sin(T * 0.31), 0.016 * Math.sin(T * 0.42) * v.k);
  // les paupières et les sourcils
  if ((v.cil -= dt) <= 0) { v.ferme = 0; v.cil = v.double ? 0.24 : 1.6 + Math.random() * 4.4; v.double = !v.double && Math.random() < 0.18; }
  let paupiere = 0; if (v.ferme >= 0) { v.ferme += dt; paupiere = v.ferme < 0.06 ? v.ferme / 0.06 : v.ferme < 0.09 ? 1 : 1 - (v.ferme - 0.09) / 0.11; if (paupiere <= 0) { v.ferme = -1; paupiere = 0; } }
  v.sourcil += ((parle > 0.25 ? 0.55 : 0) - v.sourcil) * Math.min(1, dt * 4);
  for (const f of v.faces) { const m = f.o.morphTargetInfluences; m[f.cligne] = Math.max(m[f.cligne] || 0, paupiere); if (f.sourcil != null) m[f.sourcil] = Math.max(m[f.sourcil] || 0, v.sourcil * (0.6 + 0.4 * Math.sin(T * 2.7))); if (f.sourire != null && (u.nom === 'idle' || u.nom === 'neutre')) m[f.sourire] = Math.max(m[f.sourire] || 0, v.sourire); }
}

// la peau laisse passer un peu de lumière, le tissu accroche les contre-jours, les yeux brillent ; et les reliefs plus fins qu'un pixel deviennent du satiné au lieu de points qui scintillent
const SATINE = `#include <lights_physical_fragment>
      { vec3 nx = dFdx(normal), ny = dFdy(normal); float r2 = material.roughness * material.roughness; material.roughness = min(1., pow(r2 * r2 + min(.5 * (dot(nx, nx) + dot(ny, ny)), PLAFOND), .25)); }`;
const GRAIN = `#include <roughnessmap_fragment>
      #ifdef USE_MAP
      { vec2 g = vMapUv * 620.; vec2 i = floor(g), f = fract(g); f = f * f * (3. - 2. * f); vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1., 0.), vec2(127.1, 311.7)), dot(i + vec2(0., 1.), vec2(127.1, 311.7)), dot(i + 1., vec2(127.1, 311.7)))) * 43758.5); float pres = smoothstep(.95, .35, max(length(dFdx(g)), length(dFdy(g)))); roughnessFactor = clamp(roughnessFactor * mix(.98, .80 + .36 * mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y), pres), .2, 1.); }
      #endif`;
const PEAU = `
      #if NUM_DIR_LIGHTS > 0
      { vec3 rouge = vec3(.62, .17, .09); float d;
        #pragma unroll_loop_start
        for (int i = 0; i < NUM_DIR_LIGHTS; i ++) { d = dot(normal, directionalLights[ i ].direction); reflectedLight.directDiffuse += diffuseColor.rgb * rouge * directionalLights[ i ].color * smoothstep(-.42, .10, d) * (1. - smoothstep(.02, .52, d)) * .13; }
        #pragma unroll_loop_end
      }
      #endif
      #if NUM_SPOT_LIGHTS > 0
      { vec3 rouge = vec3(.62, .17, .09); float d; IncidentLight il;
        #pragma unroll_loop_start
        for (int i = 0; i < NUM_SPOT_LIGHTS; i ++) { getSpotLightInfo(spotLights[ i ], geometryPosition, il); d = dot(normal, il.direction); reflectedLight.directDiffuse += diffuseColor.rgb * rouge * il.color * smoothstep(-.42, .10, d) * (1. - smoothstep(.02, .52, d)) * .10; }
        #pragma unroll_loop_end
      }
      #endif
      { float f = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.); reflectedLight.indirectDiffuse += PLUS * vec3(.9, .45, .35) * f * .22; }`;
const TISSU = `
      { float f = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 2.6); reflectedLight.indirectDiffuse += PLUS2 * f * .55; }`;
const CONTACT = `
      { float a_ = mix(1., texture2D(tAO, gl_FragCoord.xy * pxAO).r, kAO); reflectedLight.indirectDiffuse *= ROUGE_; reflectedLight.indirectSpecular *= a_; reflectedLight.directDiffuse *= mix(1., a_, .50); reflectedLight.directSpecular *= mix(1., a_, .65); }`;
const CENDRE = `#include <color_fragment>
      if (uCendre > 0.) { vec3 q = vPos0 * 9.; float n = bC(q) * .55 + bC(q * 2.7 + 3.) * .30 + bC(q * 7.1 + 9.) * .15, c = smoothstep(.47, .60, n) * uCendre, s = smoothstep(.62, .76, bC(q * 1.7 + 21.)) * uCendre;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.36, .35, .34) * (.65 + .7 * bC(q * 15.)), c * .84); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.10, .098, .096), s * .62); }`;
// l'épaisseur de pulpe en un point du corps au repos : une masse aux bords déchiquetés, des coulures, des gouttes ; uTom = force, coulure, graine, usure
const PULPE = `uniform vec4 uTom; uniform vec3 uVis; varying vec3 vPosT;
    float eT(vec3 p){ float s = uTom.z * 7., d3 = length(p - vec3(0., 0., .07)); if (d3 > .42) return 0.; vec2 c = vec2((fract(s * 1.7) - .5) * .034, -.012 + .022 * fract(s * 3.1)), q = p.xy - c; float r = length(q * vec2(1., .88)), a = atan(q.y, q.x), av = smoothstep(.0, .05, p.z); vec2 u = vec2(cos(a), sin(a));
      float ray = bC(vec3(u * 3.9, s * 5. + 9.)), R = .034 + .026 * bC(vec3(u * 1.4, s * 6.)) + .052 * ray * ray * ray + .008 * (bC(p * 150.) - .5), h = smoothstep(R, R * .50, r);
      float x = p.x * 88. + s * 3.7, i = floor(x), f = abs(x - i - .5), al = hC(vec3(i, 3., floor(s * 9.) + 1.)), y0 = c.y - .012, yb = y0 - .018 - (.012 + .115 * al * al) * uTom.y, w = mix(.40, .27, smoothstep(y0, yb, p.y));
      float co = step(al, .82) * smoothstep(w, w * .45, f) * smoothstep(yb, yb + .004, p.y) * smoothstep(y0 + .02, y0, p.y) * smoothstep(.050, .034, abs(q.x)); co = max(co, step(al, .82) * smoothstep(.0052, .0024, length(vec2(f / 88., (p.y - yb - .003) * .8))) * smoothstep(.050, .034, abs(q.x)));
      h = max(h, co * .72) * av; float go = smoothstep(.735, .775, bC(p * 62. + s)) * smoothstep(.34, .05, d3); h = max(h, go * .55);
      h *= 1. - uTom.w * smoothstep(.20, .34, bC(p * 44. + 5.) * .62 + bC(p * 121.) * .38); return h * uTom.x; }`;
const TOMATE = `
      eTom = 0.; if (uTom.x > 0.) { vec3 p = vPosT - uVis; float h = eT(p), n = bC(p * 96.); eTom = h; float k = smoothstep(.10, .26, h), jus = smoothstep(.0, .09, h); diffuseColor.rgb *= mix(vec3(1.), vec3(1., .46, .26), jus * .8);
        vec3 c = mix(vec3(.50, .030, .008), vec3(.84, .155, .028), n * .75 + .25 * bC(p * 230.)); vec3 g = p * vec3(165., 120., 165.) + uTom.z * 9., i = floor(g), o = fract(g) - .5 - (vec3(hC(i + 1.), hC(i + 2.), hC(i + 3.)) - .5) * .5; float gr = step(.72, hC(i + 7.)) * smoothstep(.36, .20, length(o * vec3(1.25, .75, 1.))) * smoothstep(.30, .55, h); c = mix(c, vec3(.86, .56, .17), gr * .9); diffuseColor.rgb = mix(diffuseColor.rgb, c, k); }`;
const TOMATE_R = `#include <roughnessmap_fragment>
      if (eTom > 0.) roughnessFactor = mix(roughnessFactor, .13 + .14 * bC(vPosT * 85.), smoothstep(.02, .20, eTom));`;
const TOMATE_N = `#include <normal_fragment_maps>
      if (uTom.x > 0.) { float H = (eTom * .0052 + smoothstep(.1, .4, eTom) * .0016 * bC(vPosT * 135.)) * 1.3; vec3 a = dFdx(-vViewPosition), b = dFdy(-vViewPosition), r1 = cross(b, normal), r2 = cross(normal, a); float d = dot(a, r1); vec3 g = sign(d) * (clamp(dFdx(H), -.004, .004) * r1 + clamp(dFdy(H), -.004, .004) * r2); normal = normalize(abs(d) * normal - g); }`;
const BRUIT_C = `uniform float uCendre; varying vec3 vPos0; float hC(vec3 p){ p = fract(p * .3183099 + vec3(.1, .17, .13)); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float bC(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(hC(i), hC(i + vec3(1., 0., 0.)), f.x), mix(hC(i + vec3(0., 1., 0.)), hC(i + vec3(1., 1., 0.)), f.x), f.y), mix(mix(hC(i + vec3(0., 0., 1.)), hC(i + vec3(1., 0., 1.)), f.x), mix(hC(i + vec3(0., 1., 1.)), hC(i + vec3(1.)), f.x), f.y), f.z); }
`;
function matiereVivante(m, genre) {
  const n = m.name || '', tele = reglages.contact; genre = genre || (/^peau|^visage/.test(n) ? 'peau' : /^tenue|^chapeau|^jupe|^robe|^veste|^etoffe/.test(n) ? 'tissu' : /^yeux/.test(n) ? 'yeux' : /^(cheveux|meches)/.test(n) ? 'cheveux' : 'autre');
  if (genre === 'yeux') { m.roughness = 0.05; m.envMapIntensity = tele ? 1.3 : 1.8; } else if (genre === 'cheveux') { m.roughness = Math.min(m.roughness ?? 0.6, 0.55); m.envMapIntensity = tele ? 0.75 : 0.8; }
  if (genre !== 'peau' && genre !== 'tissu' && !tele) return;
  const oeilVif = genre === 'yeux' && m.regard, cendre = tele && genre !== 'yeux' && m.cendre;
  const avant = m.onBeforeCompile, cle = Object.hasOwn(m, 'customProgramCacheKey') ? m.customProgramCacheKey() : '';
  m.onBeforeCompile = (sh, g) => {
    if (avant) avant.call(m, sh, g);
    // sur le plateau, la bordure claire vient de la vraie lumière du lieu ; ailleurs elle est fixe
    if (oeilVif) { sh.uniforms.uRegard = m.regard; sh.fragmentShader = 'uniform vec2 uRegard;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#ifdef USE_MAP\n diffuseColor *= texture2D(map, vMapUv + uRegard * vec2(-.095, -.075));\n#endif'); }
    if (cendre) {                                            // la cendre et la tomate se posent sur le corps au repos : elles suivent la peau et la tenue
      sh.uniforms.uCendre = cendre; sh.uniforms.uTom = m.tomate; sh.uniforms.uVis = m.visage; sh.uniforms.uRep = { value: m.userData.repos0 || AILLEURS }; sh.vertexShader = BRUIT_C + PULPE + ' uniform mat4 uRep;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vPos0 = position; vPosT = (uRep * vec4(position, 1.)).xyz; if (uTom.x > 0.) transformed += normal * eT(vPosT - uVis) * .0045 / length(uRep[0].xyz);');
      sh.fragmentShader = BRUIT_C + PULPE + ' float eTom;\n' + sh.fragmentShader.replace('#include <color_fragment>', CENDRE + TOMATE).replace('#include <roughnessmap_fragment>', TOMATE_R).replace('#include <normal_fragment_maps>', TOMATE_N);
    }
    let plus = genre === 'peau' ? PEAU.replace('PLUS', tele ? 'reflectedLight.indirectDiffuse * 2.2' : 'diffuseColor.rgb') : genre === 'tissu' ? TISSU.replace('PLUS2', tele ? '(reflectedLight.indirectDiffuse * 1.5)' : '(diffuseColor.rgb * .7 + .06)') : '';
    if (tele) { Object.assign(sh.uniforms, tele); sh.fragmentShader = 'uniform sampler2D tAO; uniform float kAO; uniform vec2 pxAO;\n' + sh.fragmentShader; plus += CONTACT.replace('ROUGE_', genre === 'peau' ? 'pow(vec3(a_), vec3(.72, 1.08, 1.18))' : 'a_'); }
    sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + plus);
    if (genre === 'peau') sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', GRAIN);
    if (tele) sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_fragment>', SATINE.replace('PLAFOND', genre === 'tissu' ? '.030' : '.10'));
  };
  m.customProgramCacheKey = () => cle + '|' + genre + (oeilVif ? '|vif' : '') + (cendre ? '|cendre' : '') + (tele ? '|tele' : ''); m.needsUpdate = true;
}
// à la télé, chacun a ses propres matières, branchées sur la lumière de l'endroit où il se tient
let numeros = 0;
export function eclairerPerso(perso, env, force = 1) {
  const u = perso.userData, moi = u.numero || (u.numero = ++numeros), L = u.matieres || (u.matieres = new Map()); let n = 0;
  perso.traverse((o) => {
    if (!o.isMesh || !o.material || Array.isArray(o.material) && !o.material.length) return; const cr = o.name.startsWith('cr_'), genre = cr ? { cr_corps: 'peau', cr_tenue: 'tissu', cr_cheveux: 'cheveux', cr_barbe: 'cheveux', cr_yeux: 'yeux' }[o.name] || 'autre' : null;
    const vif = (m) => { m.cendre = u.cendre || (u.cendre = { value: 0 }); m.tomate = u.tomate || (u.tomate = { value: new THREE.Vector4() }); m.visage = u.visage || (u.visage = { value: new THREE.Vector3(0, 1.65, 0.06) }); m.userData.repos0 = o.userData.repos0; if (cr ? o.name === 'cr_yeux' : /^yeux/.test(m.name)) m.regard = u.regardYeux || (u.regardYeux = { value: new THREE.Vector2() }); };
    const une = (m) => {
      if (!m.isMeshStandardMaterial) return m;
      if (m.userData.a !== moi) {
        if (cr || (m.name.startsWith('tenue') && !u.creation)) { m.userData.a = moi; vif(m); matiereVivante(m, genre); }                // déjà à lui
        else { let k = L.get(m); if (!k) { k = m.clone(); if (Object.hasOwn(m, 'onBeforeCompile')) k.onBeforeCompile = m.onBeforeCompile; if (Object.hasOwn(m, 'customProgramCacheKey')) k.customProgramCacheKey = m.customProgramCacheKey; k.userData.a = moi; vif(k); matiereVivante(k); L.set(m, k); } m = k; }
      }
      if (m.envMap !== env) { m.envMap = env; n++; } if (m.userData.e0 == null) m.userData.e0 = m.envMapIntensity; m.envMapIntensity = m.userData.e0 * force; return m;
    };
    if (Array.isArray(o.material)) { const N = o.material.map(une); if (N.some((m, i) => m !== o.material[i])) o.material = N; } else { const m = une(o.material); if (m !== o.material) o.material = m; }
    if (!(o.layers.mask & 2) && !o.userData.soude && !/^(cheveux|cils|sourcils|meches|poils)/.test((Array.isArray(o.material) ? o.material[0] : o.material).name) && !/cheveux|cils|sourcils|barbe/.test(o.name)) o.layers.enable(1);
  });
  return n;
}

// petite vie : l'animation avance ; de temps en temps le perso fait son numéro
export function animerPerso(perso, t, dt) {
  const u = perso.userData;
  if (!u.mixeur) return;
  if (u.cendreBut && u.cendre.value < 1) u.cendre.value = Math.min(1, u.cendre.value + dt * 6);
  if (u.tache != null) { u.tache += dt; const v = u.tomate.value, k = Math.max(0, Math.min(1, (u.tache - 5.2) / 5)); v.x = Math.min(1, u.tache / 0.06); v.y = 1 - Math.exp(-u.tache * 0.42); const e = u.essuie == null ? 0 : Math.max(0, Math.min(1, (u.tache - u.essuie) / 0.5)); v.w = Math.max(0.66 * e * e * (3 - 2 * e), k * k * (3 - 2 * k)); }
  if (u.nom === 'idle' && !u.sage && (u.gag -= dt) <= 0) jouer(perso, u.clips.baille && Math.random() < 0.18 ? 'baille' : 'gag');
  // three.js ne réécrit pas un os dont l'animation n'a pas bougé : on lui rend d'abord sa vraie pose, sinon le regard ajouté plus bas s'accumule et la tête fait un tour
  const V_ = u.vie; if (V_ && V_.poses) { for (const [os, q] of V_.poses) os.quaternion.copy(q); for (const f of V_.faces) if (f.base) for (let i = 0; i < f.base.length; i++) f.o.morphTargetInfluences[i] = f.base[i]; }
  fondre(u, dt); u.mixeur.update(dt);
  const ec = u.enCours; if (ec && !u.fondu && ec.loop === THREE.LoopOnce && !ec.paused && ec.getClip().duration - ec.time < 0.42) lancerClip(u, u.repos, 0.46);      // il enchaîne avant d'être tout à fait arrêté
  if (u.atelier) u.atelier.tic(t);
  vivre(perso, u, t, dt);
  if (u.bouche > 0.02 || u.levres > 0.02) {              // il parle : la mâchoire suit la voix
    u.levres = (u.levres || 0) + ((u.bouche || 0) - (u.levres || 0)) * Math.min(1, dt * 28);
    if (!u.parleurs && u.modele) { u.parleurs = []; u.modele.traverse((o) => { const d = o.morphTargetDictionary, i = d && (d.ouvre ?? d.cr_ouvre); if (i != null) u.parleurs.push([o, i]); }); }
    for (const [o, i] of u.parleurs || []) o.morphTargetInfluences[i] = Math.max(o.morphTargetInfluences[i] * 0.4, u.levres * 0.85);
  }
}

// ---------------------------------------------------------------- Baffle, le présentateur
export function creerHote(saison = 'aucune') {
  const g = new THREE.Group();
  const laque = (c) => mat(c, { roughness: 0.25, metalness: 0.15 });
  g.add(pose(piece(G.cyl(0.62, 0.74, 0.2, 36), metal('#3a3350')), 0, 0.1, 0));
  const corps = piece(G.capsule(0.5, 0.75), laque('#E8362E'));
  pose(corps, 0, 1.12, 0);
  g.add(corps);
  for (const s of [-1, 1]) g.add(pose(piece(G.cone(0.14, 0.3, 16), OR()), s * 0.15, 1.72, 0.44, 0, 0, s * Math.PI / 2));
  g.add(pose(piece(G.sphere(0.07), OR()), 0, 1.72, 0.47));
  for (const y of [1.3, 1.0]) g.add(pose(piece(G.sphere(0.055), OR()), 0, y, 0.5));
  const bras = [];
  for (const s of [-1, 1]) {
    const b = new THREE.Group();
    b.position.set(s * 0.56, 1.52, 0);
    b.rotation.z = s * 0.5;
    b.add(pose(piece(G.capsule(0.09, 0.5), metal('#4a4266')), 0, -0.34, 0));
    b.add(pose(piece(G.sphere(0.15), laque('#f4f1ea')), 0, -0.7, 0));
    g.add(b);
    bras.push(b);
  }
  const tete = new THREE.Group();
  tete.position.y = 2.42;
  tete.add(piece(G.rond(1.3, 1.0, 0.8, 0.1), laque('#3A2A8C')));
  tete.add(pose(piece(G.rond(1.36, 0.1, 0.86, 0.04), OR()), 0, 0.5, 0));
  const membrane = new THREE.Group();
  membrane.position.set(0, -0.13, 0.41);
  membrane.add(pose(piece(G.cyl(0.33, 0.33, 0.06, 36), mat('#15101f', { roughness: 0.5 })), 0, 0, 0, Math.PI / 2));
  membrane.add(pose(new THREE.Mesh(G.cyl(0.24, 0.24, 0.04, 36), mat('#5B47C9', { roughness: 0.6 })), 0, 0, 0.03, Math.PI / 2));
  membrane.add(pose(new THREE.Mesh(G.sphere(0.11), OR()), 0, 0, 0.03, 0, 0, 0, [1, 1, 0.55]));
  tete.add(membrane);
  const yeux = [];
  for (const s of [-1, 1]) {
    const o = oeil(0.15, '#2EE6C5', -0.7);
    pose(o, s * 0.34, 0.26, 0.35);
    paupiere(o, laque('#3A2A8C'));
    tete.add(o); yeux.push(o);
    tete.add(pose(piece(G.capsule(0.03, 0.2), mat('#15101f')), s * 0.34, 0.47, 0.42, 0, 0, Math.PI / 2 + s * -0.2));
    tete.add(pose(piece(G.cyl(0.14, 0.14, 0.12, 20), laque('#FF7AC6')), s * 0.7, 0, 0, 0, 0, Math.PI / 2));
  }
  const antenne = new THREE.Group();
  antenne.position.set(0.42, 0.55, 0);
  antenne.add(pose(piece(G.cyl(0.018, 0.018, 0.4, 8), metal('#b8bcc4')), 0, 0.2, 0));
  antenne.add(pose(piece(G.sphere(0.08), mat('#2EE6C5', { emissive: '#2EE6C5', emissiveIntensity: 1.6, roughness: 0.3 })), 0, 0.44, 0));
  tete.add(antenne);
  const chapeau = new THREE.Group();
  chapeau.position.set(-0.22, 0.56, 0);
  chapeau.scale.setScalar(1.15);
  if (saison === 'noel') chapeau.add(bonnetNoel());
  if (saison === 'halloween') chapeau.add(chapeauSorciere());
  tete.add(chapeau);
  g.add(tete);
  g.userData = { tete, membrane, bras, yeux, antenne, corps };
  return g;
}

export function animerHote(h, t, niveau = 0) {
  const u = h.userData;
  u.tete.position.y = 2.42 + Math.sin(t * 2.4) * 0.03;
  u.tete.rotation.z = Math.sin(t * 1.2) * 0.05;
  const s = 1 + niveau * 0.35 + Math.sin(t * 7) * 0.015;
  u.membrane.scale.set(s, s, 1 + niveau * 1.4);
  u.bras[0].rotation.z = -0.5 + Math.sin(t * 1.7) * 0.12 - niveau * 0.6;
  u.bras[1].rotation.z = 0.5 - Math.sin(t * 1.7 + 1) * 0.12 + niveau * 0.6;
  u.antenne.rotation.z = Math.sin(t * 3.1) * 0.25;
  const cligne = (t % 4.3) < 0.13;
  for (const o of u.yeux) o.userData.paupiere.rotation.x = cligne ? 0.62 : o.userData.repos;
}

// ---------------------------------------------------------------- éclairage simple (aperçu téléphone, galerie)
export function eclairer(scene) {
  scene.add(new THREE.HemisphereLight(0xfff4e6, 0x3a2a6c, 1.25));
  const cle = new THREE.DirectionalLight(0xfff1dd, 2.6);
  cle.position.set(3.5, 7, 7);
  scene.add(cle);
  const contre = new THREE.DirectionalLight(0xff7ac6, 1.3);
  contre.position.set(-5, 4, -6);
  scene.add(contre);
  const contre2 = new THREE.DirectionalLight(0x5cc8ff, 1.0);
  contre2.position.set(6, 3, -5);
  scene.add(contre2);
  return cle;
}
