// GUZ — les lumières du plateau sur les personnages : les vrais projecteurs du décor (mêmes places, mêmes forces), avec leurs ombres,
// et ce que le reste de la salle renvoie, mesuré à la place de chacun (les « sondes »).
import * as THREE from '/vendor/three.min.js';
import { DEC, TEINTE_HDR } from '/tv/decor.js';

// les ombres de three.js tirent leurs cinq points au hasard, ce qui sème du grain dans les bords flous : ici neuf points réguliers, donc un dégradé lisse
{ const C = THREE.ShaderChunk, k = 'shadowmap_pars_fragment', s = C[k], a = s.indexOf('float phi = interleavedGradientNoise'), b = s.indexOf(') * 0.2;', a);
  if (a > 0 && b > 0) C[k] = s.slice(0, a) + 'shadow = 0.; for (int j_ = -1; j_ <= 1; j_++) for (int i_ = -1; i_ <= 1; i_++) shadow += texture(shadowMap, vec3(shadowCoord.xy + vec2(float(i_), float(j_)) * radius * .62, shadowCoord.z)) * float((2 - abs(i_)) * (2 - abs(j_))); shadow *= .0625;' + s.slice(b + 8); }

const V = (x, y, z) => new THREE.Vector3(x, y, z), S = (p) => V(-p[1], p[2], -p[0]), lin = (r, v, b) => new THREE.Color().setRGB((r / 255) ** 2.2, (v / 255) ** 2.2, (b / 255) ** 2.2);
// nom, place, visée, candelas, couleur, ouverture
const CH = [255, 232, 206], BL = [90, 150, 255], RO = [150, 78, 255];
const FACE = [[[-8.3, -7.5, 8.4], [3.6, -5.4, 1.0], 170, CH, 34], [[-8.3, -2.5, 8.4], [3.6, -1.8, 1.0], 170, CH, 34], [[-8.3, 2.5, 8.4], [3.6, 1.8, 1.0], 170, CH, 34], [[-8.3, 7.5, 8.4], [3.6, 5.4, 1.0], 170, CH, 34], [[-5.6, -2.2, 8.8], [7.2, -0.22, 1.6], 150, CH, 24], [[-5.6, 2.2, 8.8], [7.2, 0.22, 1.6], 150, CH, 24]];
const CONTRE = [[[11.3, -9.6, 8.3], [0, -4.32, 0], 260, RO, 28], [[11.3, -4.8, 8.3], [0, -2.16, 0], 260, BL, 28], [[11.3, 4.8, 8.3], [0, 2.16, 0], 260, BL, 28], [[11.3, 9.6, 8.3], [0, 4.32, 0], 260, RO, 28]];
const DOUCHE = [[[7.5, 6.7, 8.7], [5.7, 4.4, 0], 190, RO, 26], [[-2.7, 6.7, 8.7], [-0.9, 4.4, 0], 190, BL, 26], [[-2.7, -6.7, 8.7], [-0.9, -4.4, 0], 190, BL, 26], [[7.5, -6.7, 8.7], [5.7, -4.4, 0], 190, RO, 26]];
const def = ([p, v, cd, c, a]) => { const P = S(p), D = S(v).sub(P).normalize(); return { p: P, d: D, i: cd * 0.955, c: lin(...c), rose: c === RO, blanc: c === CH, a: a / 2 * Math.PI / 180 }; };
export const FACES = FACE.map(def), CONTRES = CONTRE.concat(DOUCHE).map(def);
const eclaire = (l, q) => { const w = q.clone().sub(l.p), r2 = w.lengthSq(), c = Math.acos(Math.min(1, w.dot(l.d) / Math.sqrt(r2))), t = Math.max(0, Math.min(1, (l.a - c) / (l.a * 0.3))); return l.i / r2 * t * t * (3 - 2 * t); };

/** les projecteurs d'une scène ; les deux premiers de face (et le premier contre-jour) portent des ombres */
export function creerProjecteurs(scene, qualite) {
  const nb = { haute: 3, moyenne: 2, basse: 0 }[qualite] ?? 2, L = [];
  const spot = (ombre) => { const s = new THREE.SpotLight(0xffffff, 0, 0, 0.3, 0.3, 2); s.castShadow = ombre; if (ombre) { const T = qualite === 'haute' ? 2048 : 1024; s.shadow.mapSize.set(T, T); s.shadow.radius = qualite === 'haute' ? 2.6 : 2; s.shadow.bias = -0.00035; s.shadow.normalBias = 0.018; s.shadow.camera.near = 5; s.shadow.camera.far = 27; } scene.add(s, s.target); L.push(s); return s; };
  const face = [spot(nb > 0), spot(nb > 1)], contre = [spot(nb > 2)]; for (let i = 0; i < 4; i++) face.push(spot(false)); for (let i = 0; i < 3; i++) contre.push(spot(false));
  const poursuite = new THREE.SpotLight(0xffffff, 0, 0, 0.09, 0.55, 2), pres = new THREE.PointLight(0xffffff, 0, 6, 2); const doux = new THREE.DirectionalLight(0xfff0e0, 0); scene.add(poursuite, poursuite.target, pres, doux, doux.target);
  const poser = (s, l, but, serre, k) => { s.position.copy(l.p); if (serre) { s.target.position.copy(but); s.angle = serre / l.p.distanceTo(but); s.penumbra = 0.15; s.intensity = eclaire(l, but) * l.p.distanceToSquared(but) * k; } else { s.target.position.copy(l.p).addScaledVector(l.d, 14); s.angle = l.a; s.penumbra = 0.3; s.intensity = l.i * k; } s.target.updateMatrixWorld(); };
  return { L, face, contre, poursuite, pres, doux, nb, ordreFace: [0, 1],
    /** but : l'endroit regardé ; rayon : la largeur à couvrir (petit = ombres très fines) ; k : force des blancs et des couleurs ; A, B : couleurs de la manche */
    regler(but, rayon, kB, kC, A, B, kT) {
      const serre = rayon < 1.7 ? rayon + 0.5 : 0, o = FACES.map((l, i) => [eclaire(l, but), i]).sort((a, b) => b[0] - a[0]); this.ordreFace = o.map((x) => x[1]);
      o.forEach(([, i], n) => { poser(face[n], FACES[i], but, serre, kB); face[n].color.copy(FACES[i].c); });
      const c = CONTRES.map((l, i) => [eclaire(l, but), i]).sort((a, b) => b[0] - a[0]); contre.forEach((s, n) => { const l = CONTRES[c[n][1]]; poser(s, l, but, serre, kC); s.color.copy(l.c); if (kT > 0) { const T = l.rose ? A : B, m = 0.2126 * l.c.r + 0.7152 * l.c.g + 0.0722 * l.c.b, y = Math.max(0.05, 0.2126 * T.r + 0.7152 * T.g + 0.0722 * T.b); s.color.lerp(new THREE.Color(T.r, T.g, T.b).multiplyScalar(Math.min(2.2, m / y * 1.6 + 0.35)), kT); } });
    } };
}

/** les sondes : onze panoramas de la salle, remélangés avec les lumières du moment puis transformés en éclairage */
export function creerSondes(rendu, decor, { saison, qualite }) {
  const N = 11, dossiers = saison === 'noel' ? ['/plateau2/noel/', '/plateau2/'] : ['/plateau2/', '/plateau2/noel/'], pm = new THREE.PMREMGenerator(rendu), D = decor, places = [], sondes = Array.from({ length: N }, () => ({ t: null, env: null, sale: true }));
  const cible = new THREE.WebGLRenderTarget(256, 128, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping }); cible.texture.mapping = THREE.EquirectangularReflectionMapping;
  const U = { t: { value: null }, G: D.U.G, GE: D.U.GE, murMoy: D.U.murMoy, dalMoy: D.U.dalMoy, ...D.teinte }, m = D.passe(`precision highp float; precision highp sampler2D; in vec2 u; out vec4 c; uniform sampler2D t; uniform vec4 G; uniform vec2 GE; uniform vec3 murMoy, dalMoy; ${DEC} ${TEINTE_HDR}
    vec3 l(float k){ return ouvrir(texture(t, vec2(u.x, (3. - k + clamp(u.y, .004, .996)) * .25)).rgb); }
    void main(){ vec3 e = l(3.); c = vec4(min(l(0.) * G.x + teinterFort(l(1.)) * G.y + teinterFort(l(2.)) * G.z + e.r * murMoy * GE.x + e.g * dalMoy * GE.y, vec3(24.)), 1.); }`, U);
  let signature = '', tour = 0;
  (async () => { for (const d of dossiers) { const p = await fetch(d + 'sondes.json').then((r) => (r.ok ? r.json() : null)).catch(() => null); if (!p) continue; p.forEach((q, i) => { places[i] = S(q); }); await Promise.all(p.map((_, i) => fetch(`${d}sonde_${i}.webp`).then((r) => r.blob()).then((b) => createImageBitmap(b, { imageOrientation: 'flipY', colorSpaceConversion: 'none', premultiplyAlpha: 'none' })).then((im) => { const t = new THREE.Texture(im); Object.assign(t, { flipY: false, generateMipmaps: false, minFilter: THREE.LinearFilter, colorSpace: THREE.NoColorSpace }); t.needsUpdate = true; sondes[i].t = t; sondes[i].sale = true; }).catch(() => {}))); break; } })();
  const calculer = (s) => { U.t.value = s.t; D.dessiner(m, cible); const c = rendu.getRenderTarget(); s.env = pm.fromEquirectangular(cible.texture, s.env || undefined); rendu.setRenderTarget(c); s.sale = false; };
  return { sondes, places,
    /** la sonde la plus proche d'un point */
    pres(p) { let b = null, d = 1e9; places.forEach((q, i) => { const e = (q.x - p.x) ** 2 + (q.z - p.z) ** 2; if (sondes[i].t && e < d) { d = e; b = sondes[i]; } }); return b; },
    /** à appeler à chaque image : recalcule deux sondes au plus quand la lumière a changé */
    avancer(utiles) {
      const g = U.G.value, w = U.murMoy.value, T = D.teinte, q = (x) => Math.round(x * 14), cle = [q(g.x), q(g.y), q(g.z), q(w.x * U.GE.value.x), q(w.y * U.GE.value.x), q(w.z * U.GE.value.x), q(T.tA.value.x), q(T.tA.value.y), q(T.tB.value.x), q(T.tB.value.z), q(T.tK.value)].join(); if (cle !== signature) { signature = cle; for (const s of sondes) s.sale = true; }
      let n = qualite === 'basse' ? 1 : 2; for (const s of utiles) if (n && s && s.t && (s.sale || !s.env)) { calculer(s); n--; }
      if (n) for (let i = 0; i < N && n; i++) { const s = sondes[(tour + i) % N]; if (s.t && (s.sale || !s.env) && !s.env) { calculer(s); n--; tour = (tour + i + 1) % N; } }
    } };
}
