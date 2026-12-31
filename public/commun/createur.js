// GUZ — créateur de personnages : un corps paramétrique (curseurs), des pièces qui s'y ajustent, un squelette recalculé.
// Données : /atelier/*.gbin (voir atelier.py). Les calculs se font une fois par réglage ; l'animation, elle, tourne sur la carte graphique.
import * as THREE from '/vendor/three.min.js';

const RACINE = '/atelier/', TYPES = { u1: Uint8Array, u2: Uint16Array, i2: Int16Array, f4: Float32Array, u4: Uint32Array };
const cache = new Map();
const unique = (cle, fn) => { if (!cache.has(cle)) { const p = fn(); p.catch(() => cache.delete(cle)); cache.set(cle, p); } return cache.get(cle); };
const lire = (f) => unique(f, async () => {
  const r = await fetch(RACINE + f + '.gbin'); if (!r.ok) throw new Error(f);
  const b = await r.arrayBuffer(), n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)));
  for (const [k, [t, o, s]] of Object.entries(h.t)) h[k] = new TYPES[t](b, 4 + n + o, s);
  return h;
});
const chargeurT = new THREE.TextureLoader();
// ImageBitmap sans prémultiplication : sinon les bords transparents des cheveux deviennent blancs
const texture = (f) => unique('t:' + f, async () => {
  let t;
  try { const b = await createImageBitmap(await (await fetch(f)).blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); t = new THREE.Texture(b); t.flipY = false; t.needsUpdate = true; } catch { t = await chargeurT.loadAsync(f); }
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
});
const image = (f) => unique('i:' + f, () => new Promise((ok, non) => { const i = new Image(); i.onload = () => ok(i); i.onerror = non; i.src = f; }));

export const CATALOGUE = await (await fetch(RACINE + 'catalogue.json')).json();
const C = CATALOGUE;

// ------------------------------------------------------------------ une création par défaut, au hasard, vérifiée
const choisir = (l) => l[Math.floor(Math.random() * l.length)], entre = (a, b) => Math.round(a + Math.random() * (b - a));
export function vierge(sexe = 'f') {
  return { v: 1, nom: '', sexe, c: {}, visage: 0, peau: 1, yeux: 'brown', sourcils: 'fins', cils: sexe === 'f' ? 'cilslongs' : 'cils', cheveux: sexe === 'f' ? 'long' : 'court', cCheveux: '#4A2E1F', barbe: 'aucune', maq: 'naturel', tenue: sexe === 'f' ? 'ajuste' : 'tshirt', c1: '#2C6BE8', c2: '#3A4254', c3: '#F4F2F6', motif: 'uni', cMotif: '#FFFFFF', chaussures: 'baskets', chapeau: 'aucun', cChapeau: '#E8483B', lunettes: 'aucune', bijou: 'aucun', compagnon: 'aucun', texte: '', cTexte: '#FFFFFF', dessin: false, comme: 'kevin', objets: true, atout: 'double', cri: '' };
}
export function hasard(D, drole = 0.5) {
  const s = Math.random() < 0.5 ? 'h' : 'f', c = vierge(s), ids = (l) => l.map((x) => x.id), folie = Math.random() < drole;
  for (const k of C.curseurs.flatMap((g) => g.l.map((x) => x.id))) if (Math.random() < 0.6) c.c[k] = Math.max(-100, Math.min(100, Math.round((Math.random() + Math.random() - 1) * (folie ? 130 : 70))));
  if (c.c.age) c.c.age = Math.max(0, c.c.age);
  c.visage = entre(0, C.visages.length - 1); c.peau = entre(0, folie && Math.random() < 0.2 ? C.peaux.length - 1 : 5); c.yeux = choisir(ids(C.yeux)); c.sourcils = choisir(ids(C.sourcils));
  c.cheveux = choisir(ids(C.cheveux)); c.cCheveux = Math.random() < 0.65 ? choisir(C.couleursCheveux.slice(0, 7)) : choisir(C.couleursCheveux);
  if (s === 'h' && Math.random() < 0.5) c.barbe = choisir(ids(C.barbes));
  c.maq = Math.random() < (s === 'f' ? 0.6 : 0.2) ? choisir(ids(C.maquillages)) : 'naturel';
  c.tenue = choisir(C.tenues.filter((t) => folie || t.sexe === s || t.sexe === '*')).id; c.c1 = choisir(C.couleurs); c.c2 = choisir(C.couleurs); c.c3 = choisir(C.couleurs); c.chaussures = choisir(ids(C.chaussures));
  if (Math.random() < 0.4) { c.motif = choisir(ids(C.motifs)); c.cMotif = choisir(C.couleurs); }
  if (Math.random() < 0.55) { c.chapeau = choisir(ids(C.chapeaux)); c.cChapeau = choisir(C.couleurs); }
  if (Math.random() < 0.45) c.lunettes = choisir(ids(C.lunettes));
  if (Math.random() < 0.3) c.bijou = 'boucles'; if (Math.random() < 0.18) c.compagnon = choisir(['alien', 'soucoupe']);
  c.comme = choisir(D.persos).id; c.atout = choisir(Object.keys(D.atouts)); c.nom = choisir(C.noms[0]) + ' ' + choisir(C.noms[1]);
  return c;
}
const hx = (s, d) => (/^#[0-9a-f]{6}$/i.test(s) ? s : d);

// ------------------------------------------------------------------ animations des persos, transposées sur ce squelette

function transposer(g, visages) {
  g.scene.updateMatrixWorld(true);
  const R = {}, P = {}; let sk = null;
  g.scene.traverse((o) => { if (o.isSkinnedMesh && !sk) sk = o.skeleton; });
  for (const b of sk.bones) { R[b.name] = b.getWorldQuaternion(new THREE.Quaternion()); P[b.name] = b.parent && b.parent.isBone ? b.parent.name : null; }
  const inv = Object.fromEntries(Object.entries(R).map(([k, q]) => [k, q.clone().invert()])), un = new THREE.Quaternion(), q = new THREE.Quaternion(), v = new THREE.Vector3();
  const bassin = sk.bones.find((b) => b.name === 'pelvis').position.clone();
  return g.animations.map((c) => {
    const T = []; let vis = false;
    for (const t of c.tracks) {
      const i = t.name.lastIndexOf('.'), n = t.name.slice(0, i), p = t.name.slice(i + 1);
      if (p === 'quaternion' && R[n] && n !== 'Root' && !/^(ovni|tete_chat|queue_chat|lapin|serpent|crabe|pince|pompon|pousse)$/.test(n)) {
        const a = new Float32Array(t.values.length), rp = P[n] ? R[P[n]] : un;
        for (let k = 0; k < a.length; k += 4) { q.fromArray(t.values, k).premultiply(rp).multiply(inv[n]).normalize().toArray(a, k); }
        T.push(new THREE.QuaternionKeyframeTrack(n + '.quaternion', t.times, a));
      } else if (p === 'position' && n === 'pelvis') {
        const a = new Float32Array(t.values.length), rp = P[n] ? R[P[n]] : un;
        for (let k = 0; k < a.length; k += 3) v.fromArray(t.values, k).sub(bassin).applyQuaternion(rp).toArray(a, k);
        T.push(new THREE.VectorKeyframeTrack('pelvis.position', t.times, a));
      } else if (p === 'morphTargetInfluences' && !vis) { vis = true; for (const m of visages) T.push(new THREE.NumberKeyframeTrack(m + '.morphTargetInfluences', t.times, t.values)); }
    }
    return new THREE.AnimationClip(c.name, c.duration, T);
  });
}

// pose calme pour essayer les habits : bras le long du corps, respiration, clignements
function neutre(visages, F, formes) {
  const D = 6, n = 24, t = Array.from({ length: n + 1 }, (_, i) => i * D / n), T = [], q = new THREE.Quaternion(), e = new THREE.Euler();
  const os = (nom, f) => { const a = []; for (const x of t) { e.set(...f(x / D * Math.PI * 2)); q.setFromEuler(e); a.push(q.x, q.y, q.z, q.w); } T.push(new THREE.QuaternionKeyframeTrack(nom + '.quaternion', t, a)); };
  for (const [l, s] of [['l', 1], ['r', -1]]) {
    os('upperarm_' + l, (a) => [0.05, 0, -s * (0.56 + 0.015 * Math.sin(a * 2))]); os('lowerarm_' + l, () => [-0.22, 0, -s * 0.05]); os('hand_' + l, () => [-0.05, 0, 0]); os('clavicle_' + l, (a) => [0, 0, s * 0.01 * Math.sin(a * 2)]); os('thigh_' + l, () => [0, 0, 0]); os('calf_' + l, () => [0, 0, 0]); os('foot_' + l, () => [0, 0, 0]);
    for (const d of ['index', 'middle', 'ring', 'pinky']) for (const k of [1, 2, 3]) os(`${d}_0${k}_${l}`, () => [0, 0, -s * 0.18]); for (const k of [1, 2, 3]) os(`thumb_0${k}_${l}`, () => [0, 0, 0]);
  }
  os('spine_01', () => [0, 0, 0]); os('spine_02', (a) => [-0.008 * Math.sin(a * 2), 0, 0]); os('spine_03', (a) => [-0.012 * Math.sin(a * 2), 0, 0]); os('neck_01', () => [0, 0, 0]); os('head', (a) => [0.02 * Math.sin(a), 0.07 * Math.sin(a), 0.02 * Math.sin(a * 2)]); os('pelvis', () => [0, 0, 0]);
  T.push(new THREE.VectorKeyframeTrack('pelvis.position', [0, D], [0, 0, 0, 0, 0, 0]));
  const tv = [0, 2.05, 2.13, 2.21, 4.6, 4.68, 4.76, D], cl = [0, 0, 1, 0, 0, 1, 0, 0], v = []; for (const x of cl) for (let k = 0; k < F; k++) v.push(formes[k] === 'cligne' ? x : formes[k] === 'sourire' ? 0.28 : 0);
  for (const m of visages) T.push(new THREE.NumberKeyframeTrack(m + '.morphTargetInfluences', tv, v));
  return new THREE.AnimationClip('neutre', D, T);
}

// ------------------------------------------------------------------ tissus : deux zones teintées, motif et impression
const vide = (() => { const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 0]), 1, 1); t.needsUpdate = true; return t; })();
function tissu(m, u) {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = 'varying vec3 vR; varying vec3 vNR;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvR = position; vNR = normal;');
    sh.fragmentShader = 'uniform vec3 uTeinte; uniform sampler2D uMotif; uniform float uEch; uniform sampler2D uImpr; uniform vec4 uCadre; varying vec3 vR; varying vec3 vNR;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#ifdef USE_MAP
      vec4 tx = texture2D(map, vMapUv);
      vec2 qm = (abs(vNR.x) > 0.75 ? vR.zy : vR.xy) * uEch;
      vec4 mo = texture2D(uMotif, qm);
      vec3 te = mix(uTeinte, mo.rgb, mo.a) * 1.25;
      diffuseColor.rgb *= tx.rgb * mix(vec3(1.0), te, clamp((1.0 - tx.a) * 2.0, 0.0, 1.0));
      vec2 qi = (vR.xy - uCadre.xy) / uCadre.zw + 0.5;
      vec4 im = texture2D(uImpr, clamp(qi, 0.0, 1.0));
      float dans = step(0.0, qi.x) * step(qi.x, 1.0) * step(0.0, qi.y) * step(qi.y, 1.0) * smoothstep(0.02, 0.2, vNR.z);
      diffuseColor.rgb = mix(diffuseColor.rgb, im.rgb * (0.35 + 0.8 * tx.g), im.a * dans);
    #endif`);
  };
  m.customProgramCacheKey = () => 'tissu';
}
function teinter(m, u, gain) {
  m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, u); sh.fragmentShader = 'uniform vec3 uTeinte;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#ifdef USE_MAP\n vec4 tx = texture2D(map, vMapUv); diffuseColor.rgb *= uTeinte * min(tx.rgb * ${gain.toFixed(2)}, vec3(3.0)); diffuseColor.a *= tx.a;\n #endif`); };
  m.customProgramCacheKey = () => 'teinte' + gain;
}
const motifs = new Map();
export function dessinerMotif(id, couleur, t = 256) {
  const c = document.createElement('canvas'); c.width = c.height = t; const x = c.getContext('2d'); x.scale(t / 256, t / 256); x.fillStyle = couleur; x.strokeStyle = couleur;
  const fonce = '#' + new THREE.Color(couleur).multiplyScalar(0.35).getHexString();
  const partout = (fn) => { for (const dx of [-256, 0, 256]) for (const dy of [-256, 0, 256]) { x.save(); x.translate(dx, dy); fn(); x.restore(); } };
  const etoile = (a, b, r) => { x.beginPath(); for (let i = 0; i < 10; i++) { const q = i % 2 ? r * 0.42 : r, g = i * Math.PI / 5 - Math.PI / 2; x.lineTo(a + Math.cos(g) * q, b + Math.sin(g) * q); } x.closePath(); x.fill(); };
  if (id === 'rayures') for (let y = 0; y < 256; y += 64) x.fillRect(0, y, 256, 26);
  if (id === 'verticales') for (let y = 0; y < 256; y += 64) x.fillRect(y, 0, 16, 256);
  if (id === 'pois') partout(() => { for (const [a, b] of [[64, 64], [192, 64], [0, 192], [128, 192]]) { x.beginPath(); x.arc(a, b, 24, 0, 7); x.fill(); } });
  if (id === 'carreaux') { x.globalAlpha = 0.55; for (let i = 0; i < 256; i += 128) { x.fillRect(i, 0, 58, 256); x.fillRect(0, i, 256, 58); } }
  if (id === 'damier') for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) x.fillRect(i * 64, j * 64, 64, 64);
  if (id === 'etoiles') partout(() => { etoile(60, 66, 34); etoile(190, 180, 26); etoile(196, 44, 14); etoile(70, 200, 16); });
  if (id === 'coeurs') partout(() => { for (const [a, b, r] of [[64, 60, 30], [192, 188, 30]]) { x.beginPath(); x.moveTo(a, b + r); x.bezierCurveTo(a - r * 1.9, b - r * 0.2, a - r * 0.8, b - r * 1.4, a, b - r * 0.4); x.bezierCurveTo(a + r * 0.8, b - r * 1.4, a + r * 1.9, b - r * 0.2, a, b + r); x.fill(); } });
  if (id === 'fleurs') partout(() => { for (const [a, b, r] of [[62, 60, 20], [190, 180, 24], [196, 48, 13], [64, 196, 13]]) { x.fillStyle = couleur; for (let i = 0; i < 5; i++) { x.beginPath(); x.arc(a + Math.cos(i * 1.257) * r, b + Math.sin(i * 1.257) * r, r * 0.72, 0, 7); x.fill(); } x.fillStyle = '#FFD84A'; x.beginPath(); x.arc(a, b, r * 0.5, 0, 7); x.fill(); } });
  if (id === 'leopard') partout(() => { let s = 7; const h = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 26; i++) { const a = h() * 256, b = h() * 256, r = 9 + h() * 9; x.strokeStyle = fonce; x.lineWidth = 6; x.fillStyle = couleur; x.beginPath(); x.ellipse(a, b, r, r * 0.8, h() * 3, 0.4, 5.6); x.fill(); x.stroke(); } });
  if (id === 'camouflage') partout(() => { let s = 11; const h = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? couleur : fonce; const a = h() * 256, b = h() * 256; for (let k = 0; k < 4; k++) { x.beginPath(); x.ellipse(a + h() * 44, b + h() * 34, 16 + h() * 16, 12 + h() * 10, h() * 3, 0, 7); x.fill(); } } });
  if (id === 'eclairs') partout(() => { for (const [a, b] of [[60, 20], [186, 146]]) { x.beginPath(); for (const [p, q] of [[22, 0], [-14, 54], [8, 54], [-8, 98], [34, 38], [12, 38], [36, 0]]) x.lineTo(a + p, b + q); x.closePath(); x.fill(); } });
  return c;
}
function motif(id, couleur) {
  if (id === 'uni' || !C.motifs.some((m) => m.id === id)) return vide;
  const k = id + couleur;
  if (!motifs.has(k)) { const t = new THREE.CanvasTexture(dessinerMotif(id, couleur)); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; motifs.set(k, t); }
  return motifs.get(k);
}
export function dessinerImpression(cnv, c, dessin) {
  const x = cnv.getContext('2d'), n = cnv.width; x.clearRect(0, 0, n, n);
  if (dessin) { const k = c.texte ? 0.74 : 1; x.drawImage(dessin, n * (1 - k) / 2, 0, n * k, n * k); } // le texte passe sous le dessin
  const mots = (c.texte || '').trim(); if (!mots) return;
  let l = [mots]; if (!dessin && mots.length > 8 && mots.includes(' ')) { const m = mots.split(' '); let a = '', b = ''; for (const w of m) if ((a + ' ' + w).trim().length <= Math.ceil(mots.length / 2) + 1 && !b) a = (a + ' ' + w).trim(); else b = (b + ' ' + w).trim(); l = [a, b].filter(Boolean); }
  x.fillStyle = c.cTexte; x.textAlign = 'center'; x.textBaseline = 'middle';
  const haut = dessin ? n * 0.24 : n * 0.9 / Math.max(2, l.length), y0 = dessin ? n * 0.87 : n / 2 - (l.length - 1) * haut / 2;
  l.forEach((t, i) => { let s = haut * 0.92; do { x.font = `900 ${s}px Inter, "Arial Black", sans-serif`; s *= 0.95; } while (x.measureText(t).width > n * 0.96 && s > 8); if (c.motif !== 'uni') { x.lineJoin = 'round'; x.lineWidth = s * 0.3; x.strokeStyle = c.c1; x.strokeText(t, n / 2, y0 + i * haut); } x.fillText(t, n / 2, y0 + i * haut); });
}

// ------------------------------------------------------------------ le personnage
const VISAGE = ['corps', 'yeux', 'dents', 'langue', 'cils', 'sourcils', 'barbe'];
export async function fabriquer(creation, chargerPerso, chargerImage) {
  const B = await lire('base'), N = B.n, F = B.formes.length;
  const indice = new Map(B.cibles.map((t) => [t[0] + '|' + t[1], t]));
  const g = new THREE.Group(), P = new Float32Array(N * 3), Z = {}, slots = {};
  let c = creation, sol = 0, X = null, version = 0;
  const ajouter = (nom, w) => {
    const t = indice.get(nom + '|' + c.sexe); if (!t || !w) return;
    const [, , d, n, e] = t, k = w * e; for (let i = 0; i < n; i++) { const v = B.cidx[d + i] * 3, s = (d + i) * 3; P[v] += B.cval[s] * k; P[v + 1] += B.cval[s + 1] * k; P[v + 2] += B.cval[s + 2] * k; }
  };
  // expressions : communes à tous
  X = unique('expressions', async () => B.formes.map((f) => { const t = indice.get('x_' + f + '|*'), a = new Float32Array(N * 3); for (let i = 0; i < t[3]; i++) { const v = B.cidx[t[2] + i] * 3, s = (t[2] + i) * 3; for (let k = 0; k < 3; k++) a[v + k] = B.cval[s + k] * t[4]; } return a; })); X = await X;

  // squelette : tous les os ont une orientation de repos neutre ; seules leurs positions dépendent du corps
  const O = {}, J = {}, liste = [];
  for (const [n, pere] of B.os) { const b = new THREE.Bone(); b.name = n; O[n] = b; liste.push(b); if (pere) O[pere].add(b); else g.add(b); J[n] = new THREE.Vector3(); }
  const inverses = liste.map(() => new THREE.Matrix4()), squelette = new THREE.Skeleton(liste, inverses), pere = Object.fromEntries(B.os.map(([n, p]) => [n, p]));
  const cle = B.os.map(([n]) => n);

  function morpher() {
    const e = B.ech[c.sexe], b = B['base_' + c.sexe]; for (let i = 0; i < b.length; i++) P[i] = b[i] * e;
    for (const [k, v] of Object.entries(c.c || {})) { const w = Math.max(-100, Math.min(100, Number(v) || 0)) / 100; if (w) ajouter(k + (w > 0 ? '+' : '-'), Math.abs(w)); }
    const vi = C.visages[c.visage] || C.visages[0]; ajouter('asiatique', vi.a); ajouter('africain', vi.n);
    sol = 1e9; for (const v of B.corps) sol = Math.min(sol, P[v * 3 + 1]);
    for (const [n, , l] of B.os) { const p = J[n].set(0, 0, 0); if (!l.length) continue; for (const v of l) { p.x += P[v * 3]; p.y += P[v * 3 + 1] - sol; p.z += P[v * 3 + 2]; } p.multiplyScalar(0.1 / l.length); }
    J.Root.copy(J.pelvis); O.Root.position.copy(J.pelvis);
    cle.forEach((n, i) => { if (n !== 'Root' && n !== 'pelvis') O[n].position.copy(J[n]).sub(J[pere[n]]); inverses[i].makeTranslation(-J[n].x, -J[n].y, -J[n].z); });
  }
  // place les sommets d'une pièce sur le corps
  function ajuster(D, src, decal) {
    const n = D.refs.length / 3, o = new Float32Array(n * 3), ax = [1, 1, 1];
    if (decal) D.ech.forEach((q, i) => { if (q) ax[i] = Math.abs(P[q[0] * 3 + i] - P[q[1] * 3 + i]) / q[2]; });
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) {
      let s = 0; for (let r = 0; r < 3; r++) s += src[D.refs[i * 3 + r] * 3 + k] * D.w[i * 3 + r] * D.ew;
      if (decal) { s += D.off[i * 3 + k] * D.eo * ax[k]; if (k === 1) s -= sol; }
      o[i * 3 + k] = s * 0.1;
    }
    return o;
  }
  function poids(D) {
    const n = D.refs.length / 3, I = new Uint16Array(n * 4), W = new Float32Array(n * 4), a = new Map();
    for (let i = 0; i < n; i++) {
      a.clear(); for (let r = 0; r < 3; r++) { const v = D.refs[i * 3 + r], w = Math.abs(D.w[i * 3 + r] * D.ew); if (w) for (let k = 0; k < 4; k++) { const q = B.poids_v[v * 4 + k]; if (q) a.set(B.poids_i[v * 4 + k], (a.get(B.poids_i[v * 4 + k]) || 0) + q * w); } }
      const l = [...a].sort((x, y) => y[1] - x[1]).slice(0, 4), s = l.reduce((x, y) => x + y[1], 0) || 1; l.forEach(([b, w], k) => { I[i * 4 + k] = b; W[i * 4 + k] = w / s; });
    }
    return [I, W];
  }
  const eclater = (a, vi, d) => { const o = new a.constructor(vi.length * d); for (let i = 0; i < vi.length; i++) for (let k = 0; k < d; k++) o[i * d + k] = a[vi[i] * d + k]; return o; };
  function normales(pos, vi, tri, nv) {
    const a = new Float32Array(nv * 3), n = new Float32Array(vi.length * 3);
    for (let i = 0; i < tri.length; i += 3) {
      const A = vi[tri[i]] * 3, Bb = vi[tri[i + 1]] * 3, Cc = vi[tri[i + 2]] * 3, ux = pos[Bb] - pos[A], uy = pos[Bb + 1] - pos[A + 1], uz = pos[Bb + 2] - pos[A + 2], wx = pos[Cc] - pos[A], wy = pos[Cc + 1] - pos[A + 1], wz = pos[Cc + 2] - pos[A + 2], nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      for (const t of [tri[i], tri[i + 1], tri[i + 2]]) { const v = vi[t] * 3; a[v] += nx; a[v + 1] += ny; a[v + 2] += nz; }
    }
    for (let i = 0; i < vi.length; i++) { const v = vi[i] * 3, l = Math.hypot(a[v], a[v + 1], a[v + 2]) || 1; n[i * 3] = a[v] / l; n[i * 3 + 1] = a[v + 1] / l; n[i * 3 + 2] = a[v + 2] / l; }
    return n;
  }
  function maillage(nom, geo, mats, visage) {
    const m = new THREE.SkinnedMesh(geo, mats); m.name = 'cr_' + nom; m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
    if (visage) { geo.morphTargetsRelative = true; m.morphTargetInfluences = new Array(F).fill(0); m.morphTargetDictionary = Object.fromEntries(B.formes.map((f, i) => [f, i])); }
    m.bind(squelette, new THREE.Matrix4()); g.add(m); return m;
  }
  function retirer(nom) { const s = slots[nom]; if (s) { g.remove(s.mesh); s.mesh.geometry.dispose(); const vieux = [].concat(s.mesh.material); setTimeout(() => vieux.forEach((m) => m.dispose()), 2500); delete slots[nom]; } }
  function poserPiece(nom, id, D, mats) {
    retirer(nom);
    const geo = new THREE.BufferGeometry(), [I, W] = D.peau || (D.peau = poids(D)), vis = VISAGE.includes(nom);
    geo.setAttribute('uv', new THREE.BufferAttribute(D.uv, 2)); geo.setAttribute('skinIndex', new THREE.BufferAttribute(eclater(I, D.vi, 4), 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(eclater(W, D.vi, 4), 4)); geo.setIndex(new THREE.BufferAttribute(D.tri, 1));
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(D.vi.length * 3), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(D.vi.length * 3), 3));
    if (vis) geo.morphAttributes.position = (D.formes || (D.formes = X.map((x) => eclater(ajuster(D, x, false), D.vi, 3)))).map((a) => new THREE.BufferAttribute(a, 3));
    if (Array.isArray(mats)) for (const [z, d, n] of D.g) geo.addGroup(d, n, Math.min(z, mats.length - 1));
    slots[nom] = { id, D, mesh: maillage(nom, geo, mats, vis), pos: null };
  }
  function placer(nom) {
    const s = slots[nom], a = s.mesh.geometry.attributes; let pos, vi, tri, nv;
    if (nom === 'corps') { pos = new Float32Array(N * 3); for (let i = 0; i < N; i++) { pos[i * 3] = P[i * 3] * 0.1; pos[i * 3 + 1] = (P[i * 3 + 1] - sol) * 0.1; pos[i * 3 + 2] = P[i * 3 + 2] * 0.1; } vi = B.vi; tri = s.tout; nv = N; } else { pos = ajuster(s.D, P, true); vi = s.D.vi; tri = s.D.tri; nv = pos.length / 3; }
    if (nom === 'chaussures') for (let i = 0; i < pos.length; i += 3) if (pos[i + 1] > 0.10) { const l = pos[i] > 0 ? 'l' : 'r', w = Math.min(1, (pos[i + 1] - 0.10) / 0.05) * 0.26, q = J['foot_' + l], z = J['calf_' + l]; pos[i] += (q.x + (z.x - q.x) * 0.2 - pos[i]) * w; pos[i + 2] += (q.z - pos[i + 2]) * w; } // la chaussette reste sous le pantalon
    s.pos = pos; a.position.array.set(eclater(pos, vi, 3)); a.position.needsUpdate = true; a.normal.array.set(normales(pos, vi, tri, nv)); a.normal.needsUpdate = true;
  }
  // mesures de la tête, pour poser chapeaux et lunettes
  function mesurer() {
    const y = slots.yeux.pos; let oy = 0, ox = 0, oz = -9; for (let i = 0; i < y.length; i += 3) { oy += y[i + 1]; ox += Math.abs(y[i]); oz = Math.max(oz, y[i + 2]); } oy /= y.length / 3; ox /= y.length / 3;
    let haut = 0, l = 0, a = 9, b = -9; for (const v of B.corps) { const py = (P[v * 3 + 1] - sol) * 0.1; haut = Math.max(haut, py); if (py > oy - 0.02) { l = Math.max(l, Math.abs(P[v * 3]) * 0.1); const pz = P[v * 3 + 2] * 0.1; a = Math.min(a, pz); b = Math.max(b, pz); } }
    Object.assign(Z, { oeil: oy, oeil_x: ox, oeil_z: oz, haut, tete_l: l, prof: b - a, cz: (a + b) / 2 }); return Z;
  }

  function coiffer() {
    const s = slots.cheveux; if (!s) return; placer('cheveux');
    if (!['bob', 'casquette', 'paille', 'alu'].includes(c.chapeau)) return;
    const p = s.pos, l = Z.tete_l + 0.004, pr = Z.prof / 2 + 0.006, y0 = Z.oeil + (Z.haut - Z.oeil) * 0.42, a = s.mesh.geometry.attributes.position;
    for (let i = 0; i < p.length; i += 3) if (p[i + 1] > y0) { const w = Math.min(1, (p[i + 1] - y0) / 0.02), d = Math.hypot(p[i] / l, (p[i + 2] - Z.cz) / pr, Math.max(0, (p[i + 1] - Z.oeil) / (Z.haut - Z.oeil + 0.004))); if (d > 1) { const k = 1 + (1 / d - 1) * w; p[i] *= k; p[i + 2] = Z.cz + (p[i + 2] - Z.cz) * k; p[i + 1] = Z.oeil + (p[i + 1] - Z.oeil) * k; } }
    a.array.set(eclater(p, s.D.vi, 3)); a.needsUpdate = true;
  }
  // ---------- matières
  const u1 = { uTeinte: { value: new THREE.Color() }, uMotif: { value: vide }, uEch: { value: 5 }, uImpr: { value: vide }, uCadre: { value: new THREE.Vector4(0, 1.2, 0.26, 0.26) } };
  const u2 = { uTeinte: { value: new THREE.Color() }, uMotif: { value: vide }, uEch: { value: 5 }, uImpr: { value: vide }, uCadre: { value: new THREE.Vector4(0, -9, 0.1, 0.1) } }, u3 = { uTeinte: { value: new THREE.Color() } }, uc = { uTeinte: { value: new THREE.Color() } }, us = { uTeinte: { value: new THREE.Color() } }, ub = { uTeinte: { value: new THREE.Color() } };
  const std = (o) => new THREE.MeshStandardMaterial(o), eclat = fabriquer.eclat || 1, toileT = document.createElement('canvas'); toileT.width = toileT.height = 768; const txTete = new THREE.CanvasTexture(toileT); txTete.colorSpace = THREE.SRGBColorSpace; txTete.anisotropy = 4;
  const toileI = document.createElement('canvas'); toileI.width = toileI.height = 512; const txImpr = new THREE.CanvasTexture(toileI); txImpr.colorSpace = THREE.SRGBColorSpace;
  const blanc = (m) => { m.color.setScalar(eclat); return m; };
  const mCorps = std({ roughness: 0.55 }), mTete = std({ roughness: 0.5, map: txTete });
  async function peau() {
    const p = C.peaux[c.peau] || C.peaux[1], a = Math.max(0, Math.min(1, ((c.c && c.c.age) || 0) / 80)), f = (x, y) => `${RACINE}peau_${c.sexe}${p.t}_${x}_${y}.webp`;
    const [jeune, vieux, maq, barbe] = await Promise.all([image(f('jeune', 'tete')), a > 0.05 ? image(f('vieux', 'tete')) : null, c.maq !== 'naturel' && C.maquillages.some((m) => m.id === c.maq) ? image(`${RACINE}maq_${c.maq}.webp`) : null, c.barbe !== 'aucune' ? image(RACINE + 'barbe_naissante.webp') : null]);
    const x = toileT.getContext('2d'), t = new THREE.Color(p.c), n = 768; x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.drawImage(jeune, 0, 0, n, n); if (vieux) { x.globalAlpha = a; x.drawImage(vieux, 0, 0, n, n); x.globalAlpha = 1; }
    x.globalCompositeOperation = 'multiply'; x.fillStyle = p.c; x.fillRect(0, 0, n, n); if (p.g > 1) { x.globalCompositeOperation = 'color-dodge'; const v = Math.round((1 - 1 / p.g) * 255); x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(0, 0, n, n); } x.globalCompositeOperation = 'source-over';
    if (barbe) { const o = document.createElement('canvas'); o.width = o.height = n; const y = o.getContext('2d'); y.drawImage(barbe, 0, 0, n, n); y.globalCompositeOperation = 'source-in'; y.fillStyle = hx(c.cCheveux, '#222222'); y.fillRect(0, 0, n, n); x.globalAlpha = c.barbe === 'naissante' ? 0.95 : 0.6; x.drawImage(o, 0, 0); x.globalAlpha = 1; }
    if (maq) x.drawImage(maq, 0, 0, n, n); txTete.needsUpdate = true;
    mCorps.map = await texture(f(a > 0.5 ? 'vieux' : 'jeune', 'corps')); mCorps.color.set(p.c).multiplyScalar((p.g || 1) * eclat); mTete.color.setScalar(eclat); mCorps.needsUpdate = true; void t;
  }

  // ---------- accessoires
  let acc = [], tics = [], objetsVus = true;
  async function accessoires() {
    const besoin = []; const ids = (k, id) => id && !/^aucune?$/.test(id) && C[k].some((x) => x.id === id);
    if (ids('chapeaux', c.chapeau)) besoin.push('chapeau_' + c.chapeau); if (ids('lunettes', c.lunettes)) besoin.push('lunettes_' + c.lunettes); if (ids('bijoux', c.bijou)) besoin.push('bijou_' + c.bijou); if (ids('compagnons', c.compagnon)) besoin.push('compagnon_' + c.compagnon);
    const A = besoin.length || c.objets ? await unique('accessoires', async () => { const [m, f] = await Promise.all([chargerPerso.loader.loadAsync(RACINE + 'accessoires.glb'), fetch(RACINE + 'accessoires.json').then((r) => r.json())]); const n = {}; m.scene.children.slice().forEach((o) => { n[o.name] = o; }); return { n, f }; }) : null;
    for (const o of acc) o.removeFromParent(); acc = []; tics = [];
    if (!A) return;
    const nom = (k) => A.n[k] || A.n[THREE.PropertyBinding.sanitizeNodeName(k)];
    const prendre = (k) => { const o = nom(k).clone(true); o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.frustumCulled = false; if (/^(bob$|casquette|bandeau|casque)/.test(m.material.name)) { m.material = m.material.clone(); m.material.color.set(c.cChapeau); } } }); return o; };
    const tenir = (parent, o) => { parent.add(o); acc.push(o); return o; };
    const tete = (k, f, h) => {
      const s = Z.tete_l / f.tete_l, bloc = new THREE.Group();
      if (f.ty === 'yeux') { bloc.scale.setScalar(Z.oeil_x / f.oeil_x); bloc.position.set(0, Z.oeil, Z.oeil_z); } else if (f.ty === 'sommet') { bloc.scale.setScalar(s); bloc.position.set(0, h || Z.haut, Z.cz); } else { bloc.scale.set(s, (Z.haut - Z.oeil) / f.haut, Z.prof / f.prof); bloc.position.set(0, Z.oeil, Z.cz); }
      bloc.position.sub(J.head); bloc.add(prendre(k)); return tenir(O.head, bloc);
    };
    for (const k of besoin) {
      const f = A.f[k];
      if (f.ty === 'epaule') {
        let h = -9; for (const n of ['tenue', 'corps']) { const p = slots[n] && slots[n].pos; if (p) for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i] - J.upperarm_l.x * 0.8) < 0.018 && Math.abs(p[i + 2] - J.upperarm_l.z) < 0.03 && p[i + 1] < J.head.y && p[i + 1] > h) h = p[i + 1]; if (h > 0) break; }
        const o = prendre(k); o.position.set(J.upperarm_l.x * 0.8, (h > 0 ? h : J.upperarm_l.y + 0.06), J.upperarm_l.z + 0.012).sub(J.clavicle_l); tenir(O.clavicle_l, o);
      } else if (f.ty === 'orbite') { const o = tenir(g, prendre(k)), y = Z.haut + 0.14; tics.push((t) => { const a = t * 1.6; o.position.set(0.36 * Math.sin(a), y + 0.035 * Math.sin(a * 2), 0.31 * Math.cos(a)); o.rotation.set(0.2 * Math.cos(a), a * 3, -0.2 * Math.sin(a)); }); } else {
        const bloc = tete(k, f);
        if (k === 'chapeau_chat') for (const p of ['tete', 'queue']) { const q = prendre(k + '|' + p), v = A.f[k + '|' + p].piv, pivot = new THREE.Group(); pivot.position.set(v[0], v[2], -v[1]); q.position.set(0, 0, 0); pivot.add(q); bloc.add(pivot); tics.push(p === 'tete' ? (t) => pivot.rotation.set(0.08 * Math.sin(t * 1.3), 0.5 * Math.sin(t * 0.9), 0.1 * Math.sin(t * 0.7)) : (t) => pivot.rotation.set(0.15 * Math.sin(t * 2), 0, 0.6 * Math.sin(t * 2.2))); }
      }
    }
    if (c.objets) for (const k of Object.keys(A.f)) if (k.startsWith('objet_' + c.comme + '|')) { const o = tenir(O[A.f[k].os], prendre(k)); o.userData.objet = true; o.visible = objetsVus; }
  }

  // ---------- applique une création : ne refait que ce qui change
  let avant = {};
  async function appliquer(n) {
    const v = ++version, change = (...k) => k.some((q) => JSON.stringify(n[q]) !== JSON.stringify(avant[q]));
    const pieces = { yeux: ['yeux'], dents: ['dents'], langue: ['langue'], cils: [n.cils === 'cilslongs' ? 'cilslongs' : 'cils'], sourcils: ['sourcils_' + n.sourcils], cheveux: n.cheveux === 'aucun' ? null : ['cheveux_' + n.cheveux], barbe: ['aucune', 'naissante'].includes(n.barbe) ? null : ['barbe_' + n.barbe], tenue: ['tenue_' + n.tenue], chaussures: ['chaussures_' + n.chaussures] };
    const charge = await Promise.all(Object.entries(pieces).map(async ([k, p]) => { if (!p) return [k, null]; const f = p[0], avecT = !['yeux', 'langue', 'barbe'].includes(k); const [D, t] = await Promise.all([lire(f), avecT ? texture(RACINE + f + '.webp') : k === 'yeux' ? texture(RACINE + 'oeil_' + n.yeux + '.webp') : null]); return [k, f, D, t]; }));
    if (v !== version) return false;                      // un réglage plus récent est arrivé entre-temps
    const forme = change('sexe', 'c', 'visage') || !slots.corps, tenueChange = change('tenue', 'chaussures', 'cheveux') || !slots.corps; c = n;
    if (forme) morpher();
    for (const [k, f, D, t] of charge) {
      if (!f) { retirer(k); continue; }
      if (slots[k] && slots[k].id === f && (k !== 'yeux' || slots[k].t === t)) { if (forme) placer(k); continue; }
      let m;
      if (k === 'tenue') { const a = std({ map: t, roughness: 0.82, side: THREE.DoubleSide }), b = std({ map: t, roughness: 0.85, side: THREE.DoubleSide }), d = std({ map: t, roughness: 0.6, side: THREE.DoubleSide }); tissu(a, u1); tissu(b, u2); tissu(d, { ...u2 }); m = [blanc(a), blanc(b), blanc(d)]; } else if (k === 'chaussures') { m = blanc(std({ map: t, roughness: 0.6 })); teinter(m, u3, 2.4); } else if (k === 'cheveux') { m = blanc(std({ map: t, roughness: 0.5, side: THREE.DoubleSide, alphaTest: 0.42, alphaToCoverage: true })); teinter(m, uc, 4.7); } else if (k === 'sourcils') { m = blanc(std({ map: t, roughness: 0.8, transparent: true, depthWrite: false })); teinter(m, us, 1.15); } else if (k === 'cils') m = std({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide }); else if (k === 'yeux') m = blanc(std({ map: t, roughness: 0.08 })); else if (k === 'dents') m = blanc(std({ map: t, roughness: 0.25 })); else if (k === 'langue') m = std({ color: '#A8434B', roughness: 0.4 }); else { m = std({ roughness: 0.65, side: THREE.DoubleSide }); }
      poserPiece(k, f, D, m); slots[k].t = t; if (['sourcils', 'cils'].includes(k)) slots[k].mesh.castShadow = false; placer(k);
    }
    // corps : les faces cachées sous les vêtements sont retirées
    if (tenueChange) {
      const cachee = new Uint8Array(N); for (const k of ['tenue', 'chaussures', 'cheveux']) if (slots[k]) for (const w of slots[k].D.cache) cachee[w] = 1;
      const I = [], fin = [], q = B.quads; for (let i = 0; i < q.length; i += 4) { if (i === B.nq_corps * 4) fin.push(I.length); if (!(cachee[B.vi[q[i]]] && cachee[B.vi[q[i + 1]]] && cachee[B.vi[q[i + 2]]] && cachee[B.vi[q[i + 3]]])) I.push(q[i], q[i + 1], q[i + 2], q[i], q[i + 2], q[i + 3]); }
      if (!slots.corps) {
        const geo = new THREE.BufferGeometry(), nv = B.vi.length, tout = new Uint16Array(q.length / 4 * 6); for (let i = 0, j = 0; i < q.length; i += 4, j += 6) tout.set([q[i], q[i + 1], q[i + 2], q[i], q[i + 2], q[i + 3]], j);
        geo.setAttribute('uv', new THREE.BufferAttribute(B.uv, 2)); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nv * 3), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nv * 3), 3));
        const W = new Float32Array(nv * 4), Q = new Uint16Array(nv * 4); for (let i = 0; i < nv; i++) for (let k = 0; k < 4; k++) { Q[i * 4 + k] = B.poids_i[B.vi[i] * 4 + k]; W[i * 4 + k] = B.poids_v[B.vi[i] * 4 + k] / 255; }
        geo.setAttribute('skinIndex', new THREE.BufferAttribute(Q, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4)); geo.morphAttributes.position = X.map((x) => { const a = eclater(x, B.vi, 3); for (let i = 0; i < a.length; i++) a[i] *= 0.1; return new THREE.BufferAttribute(a, 3); });
        slots.corps = { id: 'corps', mesh: maillage('corps', geo, [mCorps, mTete], true), tout };
      }
      const geo = slots.corps.mesh.geometry; geo.setIndex(I); geo.clearGroups(); geo.addGroup(0, fin[0], 0); geo.addGroup(fin[0], I.length - fin[0], 1);
    }
    if (forme || tenueChange) { placer('corps'); mesurer(); }
    if (forme || tenueChange || change('chapeau')) coiffer();
    // couleurs
    u1.uTeinte.value.set(hx(c.c1, '#2C6BE8')); u2.uTeinte.value.set(hx(c.c2, '#3A4254')); u3.uTeinte.value.set(hx(c.c3, '#F4F2F6')); uc.uTeinte.value.set(hx(c.cCheveux, '#4A2E1F')); us.uTeinte.value.set(hx(c.cCheveux, '#4A2E1F')).multiplyScalar(0.75); if (slots.barbe) slots.barbe.mesh.material.color.set(hx(c.cCheveux, '#4A2E1F')).multiplyScalar(eclat);
    u1.uMotif.value = motif(c.motif, hx(c.cMotif, '#FFFFFF'));
    if (change('texte', 'cTexte', 'dessin', 'dessinV') || forme || tenueChange) {
      const im = c.dessin && chargerImage ? await chargerImage().catch(() => null) : null; if (v !== version) return false;
      dessinerImpression(toileI, c, im); txImpr.needsUpdate = true; u1.uImpr.value = c.texte || im ? txImpr : vide;
      const court = c.tenue === 'sport', y = (J.spine_03.y + J.clavicle_l.y) / 2 - (court ? -0.012 : 0.035), l = Math.max(0.18, J.upperarm_l.x * (court ? 1.2 : 1.55)); u1.uCadre.value.set(0, y, l, l);
    }
    await Promise.all([change('sexe', 'peau', 'maq', 'barbe') || JSON.stringify((c.c || {}).age) !== JSON.stringify((avant.c || {}).age) || (c.barbe !== 'aucune' && change('cCheveux')) || !mCorps.map ? peau() : null, forme || tenueChange || change('chapeau', 'cChapeau', 'lunettes', 'bijou', 'compagnon', 'comme', 'objets') ? accessoires() : null]);
    avant = JSON.parse(JSON.stringify(c)); return true;
  }
  await appliquer(creation);
  const visages = VISAGE.map((k) => 'cr_' + k), clips = async () => [...transposer(await chargerPerso(c.comme), visages), neutre(visages, F, B.formes)];
  const fiche = () => { const top = c.chapeau !== 'aucun' ? { chat: 0.16, burger: 0.18, couronne: 0.05, paille: 0.03, bob: 0.03, casquette: 0.03, casque: 0.06, alu: 0.08 }[c.chapeau] : 0; return { haut: Z.haut + (top || 0), oeil: Z.oeil, largeur: Z.tete_l + 0.012, tete: Z.cz, chapeau: !!top }; };
  const montrerObjets = (v) => { objetsVus = v; for (const o of acc) if (o.userData.objet) o.visible = v; };
  return { groupe: g, appliquer, montrerObjets, clips, fiche, tic: (t) => { for (const f of tics) f(t); }, os: O };
}
