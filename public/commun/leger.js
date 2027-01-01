// GUZ — le rendu léger, pour la petite puce d'une télé.
// Sur un PC, chaque point d'un visage additionne dix projecteurs, un reflet de la salle et trois cartes de détails. Ici la lumière est calculée
// une fois par personne (d'où elle vient, sa couleur), puis posée sur les sommets : un seul programme pour tout le monde, une seule image par personnage.
import * as THREE from '/vendor/three.min.js';

// la même courbe de couleurs que sur le PC (AgX, puis un peu de contraste), résumée en deux mélanges et une fraction
export const COURBE = `
vec3 courbe(vec3 c){ vec3 x = pow(max(mat3(1.0149,.1170,.0896,.2654,1.1326,.1714,.0987,.1670,1.1528) * c, 1e-5), vec3(1.1628)); return clamp(mat3(1.5093,-.1670,-.1560,-.3233,1.26,-.2499,-.1403,-.0601,1.4286) * (x * (2.2271 * x + .3996) / (x * (2.3059 * x + .8742) + .0942)), 0., 1.); }`;
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\(\s*vec3 color\s*\)\s*\{\s*return color;\s*\}/, `${COURBE}\nvec3 CustomToneMapping(vec3 color){ return pow(courbe(color * toneMappingExposure * 1.1), vec3(2.2)); }`);

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), tab = (n) => Array.from({ length: n }, () => V());
export const NL = 7;                                      // deux faces, deux contre-jours, la douce, la poursuite, celle d'à côté (buzzer, flamme)
/** la lumière reçue à un endroit */
export const lumiereVide = () => ({ uAmb: { value: tab(6) }, uLd: { value: tab(NL) }, uLc: { value: tab(NL) }, uExpo: { value: 1.1 }, uSol: { value: -99 } });

const ECLAIRER = `
uniform vec3 uAmb[6], uLd[${NL}], uLc[${NL}]; uniform float uExpo, uSol;
vec3 ambiante(vec3 n){ vec3 q = n * n; return q.x * (n.x > 0. ? uAmb[0] : uAmb[1]) + q.y * (n.y > 0. ? uAmb[2] : uAmb[3]) + q.z * (n.z > 0. ? uAmb[4] : uAmb[5]); }`;
// ce qu'un objet brillant renvoie du plateau : la couleur de la salle, la bande claire des écrans à hauteur d'homme, les montants de néon, les projecteurs du plafond
const REFLET = `
vec3 reflet(vec3 r, float lisse){ float h = r.y, a = atan(r.x, r.z), net = mix(.35, 1., lisse); vec3 c = ambiante(r) * (.55 + .75 * smoothstep(-.3, .5, h)), m = (uAmb[0] + uAmb[1] + uAmb[4] + uAmb[5]) * .5 + vec3(.10);
  c += m * (smoothstep(-.12, .10, h) * smoothstep(.55, .25, h) * 1.1 + pow(.5 + .5 * sin(a * 7. + 1.), 10.) * smoothstep(-.25, .2, h) * 1.5 * net); c += (uLc[0] + uLc[1]) * 3.14 * smoothstep(.62, .78, h) * smoothstep(.97, .86, h) * (.35 + .65 * step(.5, fract(a * 1.6))) * .22 * net; return c; }`;

// ------------------------------------------------------------------ les personnages
const SOMMET_P = `
#include <common>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
attribute vec4 _genre; attribute vec4 color; varying vec2 vU; varying vec3 vD, vC, vN, vW, vR; varying vec4 vG; uniform vec2 uRegard, uOeil; uniform vec4 uTom; uniform vec3 uVis; uniform mat4 uRep; ${ECLAIRER}
void main(){
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <morphtarget_vertex>
  #include <skinning_vertex>
  vec4 w = modelMatrix * vec4(transformed, 1.); gl_Position = projectionMatrix * viewMatrix * w; vW = cameraPosition - w.xyz; vec3 n = normalize(mat3(modelMatrix) * objectNormal); vN = n;
  float g = floor(_genre.z + .5); vG = vec4(_genre.x / 255., _genre.y / 255., g, _genre.w / 64.); vU = uv + (g == 2. ? uRegard * uOeil : vec2(0.)); vC = pow(color.rgb, vec3(2.2));
  // la peau laisse passer un peu de lumière : elle s'éteint plus doucement, en rougissant
  float peau = g == 3. ? 1. : 0., o = color.a; vec3 L = ambiante(n) * o; for (int i = 0; i < ${NL}; i++) { float d = dot(n, uLd[i]), e = max(d, 0.); vec3 t = vec3(e); if (peau > 0.) t += vec3(.16, .05, .025) * smoothstep(-.45, .1, d) * (1. - smoothstep(0., .5, d)); L += uLc[i] * t * mix(1., o, i < 2 ? .55 : .35); }
  // les contre-jours accrochent le bord des épaules et des cheveux
  float r = pow(1. - clamp(dot(n, normalize(vW)), 0., 1.), 3.); vD = L * (1. + r * (g == 3. ? .25 : .5)); vR = (uLc[2] * max(dot(n, uLd[2]), 0.) + uLc[3] * max(dot(n, uLd[3]), 0.)) * r * .5 * o;
  #ifdef TACHE
  vRep = (uRep * vec4(position, 1.)).xyz;
  #endif
}`;
const POINT_P = `
precision highp float; uniform sampler2D map; uniform vec3 uTeinte; uniform vec4 uTom; uniform vec3 uVis; uniform float uCendre; varying vec2 vU; varying vec3 vD, vC, vN, vW, vR; varying vec4 vG; ${ECLAIRER} ${REFLET} ${COURBE}
float b3(vec3 p){ return .5 + .25 * (sin(p.x * 1.7 + sin(p.y * 2.3)) + sin(p.y * 1.9 + sin(p.z * 2.1 + p.x))); }
void main(){
  if (cameraPosition.y - vW.y < uSol) discard; vec4 t = vG.z > 3.5 ? vec4(1.) : texture2D(map, vU); if (vG.z > .5 && vG.z < 1.5 && t.a < .42) discard;
  vec3 a = t.rgb * vC; if (vG.z < .5) a *= mix(vec3(1.), uTeinte, clamp((1. - t.a) * 2., 0., 1.));
  vec3 n = normalize(vN), v = normalize(vW), c; float lisse = vG.x, metal = vG.y;
  #ifdef TACHE
  if (uCendre > 0.) { float k = smoothstep(.46, .6, b3(vRep * 21.) * .6 + b3(vRep * 57. + 3.) * .4) * uCendre; a = mix(a, vec3(.13, .125, .12) * (.6 + .8 * b3(vRep * 90.)), k * .85); }
  if (uTom.x > 0.) { vec3 p = vRep - uVis; float s = uTom.z * 7., r = length((p.xy - vec2(.01 * sin(s), -.01)) * vec2(1., .86)), e = b3(p * 95. + s) * .6 + b3(p * 210. + s) * .4, R = .036 + .052 * e * e * 1.6, k = smoothstep(R, R * .82, r) * step(0., p.z), x = p.x * 88. + s, f = abs(fract(x) - .5), al = fract(sin(floor(x) * 12.9) * 43758.), yb = -.03 - (.012 + .115 * al * al) * uTom.y;
    k = max(k, step(al, .8) * smoothstep(.36, .26, f) * step(yb, p.y) * step(p.y, 0.) * step(abs(p.x), .045) * step(0., p.z)); k *= uTom.x * (1. - uTom.w * smoothstep(.35, .55, b3(p * 130.))); a = mix(a, mix(vec3(.50, .03, .008), vec3(.84, .17, .03), e), k); lisse = mix(lisse, .86, k); }
  #endif
  if (lisse > .30 || metal > .1) {                         // ce qui brille : les yeux, l'or, le satin
    vec3 r = reflect(-v, n); float g = mix(6., 110., lisse * lisse), f = .04 + .5 * pow(1. - max(dot(n, v), 0.), 4.) * lisse; vec3 s = reflet(r, lisse); for (int i = 0; i < 4; i++) s += uLc[i] * pow(max(dot(r, uLd[i]), 0.), g) * (1.5 + g * .09);
    vec3 F = mix(vec3(f), a, metal); c = a * vD * (1. - metal * .8) + s * F * mix(lisse, 1., metal);
  } else c = a * vD;
  c += vR * (.25 + a) + a * vG.w * 2.; gl_FragColor = vec4(courbe(c * uExpo), 1.);
}`;
/** une matière par personnage : mêmes programmes, chacun sa lumière, sa couleur, son regard */
export function matierePerso(map, u, lumiere) {
  const o = (k, f) => u[k] || (u[k] = { value: f() });
  const [lm, hm] = map.userData.taille || (map.image ? [map.image.width, map.image.height] : [1024, 576]);
  const U = { map: { value: map }, uOeil: { value: new THREE.Vector2(-0.095 * 128 / lm, -0.075 * 128 / hm) }, uTeinte: { value: new THREE.Color(u.couleur || '#ffffff') }, uRegard: o('regardYeux', () => new THREE.Vector2()), uTom: o('tomate', () => new THREE.Vector4()), uVis: o('visage', () => V(0, 1.65, 0.06)), uCendre: o('cendre', () => 0), uRep: { value: new THREE.Matrix4() }, ...lumiere, uSol: { value: -99 } };
  const fab = (tache) => new THREE.ShaderMaterial({ name: 'perso_leger', uniforms: U, vertexShader: tache ? SOMMET_P.replace('varying vec2 vU;', 'varying vec3 vRep; varying vec2 vU;') : SOMMET_P, fragmentShader: tache ? POINT_P.replace('varying vec2 vU;', 'varying vec3 vRep; varying vec2 vU;') : POINT_P, defines: tache ? { TACHE: 1 } : {}, side: THREE.FrontSide, toneMapped: false });
  const propre = fab(false); let sale = null; propre.leger = true;
  return { propre, U, /** la version qui sait montrer la tomate et la cendre : plus chère, seulement quand il y en a */ get sale() { if (!sale) { sale = fab(true); sale.leger = true; } return sale; } };
}

// ------------------------------------------------------------------ les objets : cadeaux, roquette, bonnets
const SOMMET_O = `
#include <common>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
varying vec2 vU; varying vec3 vN, vW, vD; ${ECLAIRER} uniform mat3 uvT;
#ifdef COUL
attribute vec3 color;
#endif
#ifdef TEINTEE
varying vec3 vC;
#endif
void main(){
  #include <beginnormal_vertex>
  #include <morphinstance_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <morphtarget_vertex>
  #include <skinning_vertex>
  vec4 p = vec4(transformed, 1.); vec3 n = objectNormal;
  #ifdef USE_INSTANCING
  p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
  #endif
  vec4 w = modelMatrix * p; gl_Position = projectionMatrix * viewMatrix * w; vW = cameraPosition - w.xyz; vN = normalize(mat3(modelMatrix) * n); vU = (uvT * vec3(uv, 1.)).xy;
  vec3 m = vN; vD = vec3(0.);
  #ifndef DEUX
  vD = ambiante(m); for (int i = 0; i < ${NL}; i++) vD += uLc[i] * max(dot(m, uLd[i]), 0.);
  #endif
  #ifdef TEINTEE
  vC = vec3(1.);
  #ifdef COUL
  vC *= color;
  #endif
  #ifdef USE_INSTANCING_COLOR
  vC *= instanceColor;
  #endif
  #endif
}`;
const POINT_O = `
precision highp float; uniform sampler2D map, emap; uniform vec3 diffuse, emissive; uniform float op, lisse, metal, seuil, eclat; varying vec2 vU; varying vec3 vN, vW, vD; ${ECLAIRER} ${REFLET} ${COURBE}
#ifdef TEINTEE
varying vec3 vC;
#endif
void main(){
  if (cameraPosition.y - vW.y < uSol) discard; vec4 t = vec4(diffuse, op);
  #ifdef IMAGE
  t *= texture2D(map, vU);
  #endif
  #ifdef TEINTEE
  t.rgb *= vC;
  #endif
  if (t.a < seuil) discard; vec3 n = normalize(vN), v = normalize(vW), D = vD;
  #ifdef DEUX
  if (!gl_FrontFacing) n = -n; D = ambiante(n); for (int i = 0; i < ${NL}; i++) D += uLc[i] * max(dot(n, uLd[i]), 0.);
  #endif
  vec3 c = t.rgb * D * (1. - metal * .85); float fr = pow(1. - max(dot(n, v), 0.), 4.);
  if (lisse > .25 || metal > .1) { vec3 r = reflect(-v, n); float g = mix(5., 130., lisse * lisse); vec3 s = reflet(r, lisse); for (int i = 0; i < 4; i++) s += uLc[i] * pow(max(dot(r, uLd[i]), 0.), g) * (1.5 + g * .09);
    c += s * mix(vec3(.04 + .55 * fr * lisse), t.rgb, metal) * mix(lisse, 1., metal) * eclat; }
  vec3 e = emissive;
  #ifdef LUEUR
  e *= texture2D(emap, vU).rgb;
  #endif
  gl_FragColor = vec4(courbe((c + e) * uExpo), t.a);
}`;
const jumelles = new WeakMap(), BLANC = (() => { const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.needsUpdate = true; return t; })();
/** la jumelle légère d'une matière de PC : même couleur, même image, même éclat ; elle suit les changements de l'original */
function jumelle(m, geo, lumiere, inst) {
  const coul = !!(m.vertexColors && geo.attributes.color), cle = (coul ? 1 : 0) + (inst ? 2 : 0); let L = jumelles.get(m); if (!L) jumelles.set(m, L = []); if (L[cle]) return L[cle];
  const img = m.map || null, em = m.emissiveMap && m.emissiveMap !== img ? m.emissiveMap : m.emissiveMap || null, deux = m.side === THREE.DoubleSide;
  const U = { ...lumiere, uSol: { value: -99 }, map: { value: img || BLANC }, emap: { value: em || BLANC }, diffuse: { value: m.color }, emissive: { value: V() }, op: { value: 1 }, lisse: { value: 0.3 }, metal: { value: 0 }, seuil: { value: 0 }, eclat: { value: 1 }, uvT: { value: img ? img.matrix : new THREE.Matrix3() } }, defines = {};
  if (img) defines.IMAGE = 1; if (em) defines.LUEUR = 1; if (coul) defines.COUL = 1; if (coul || inst) defines.TEINTEE = 1; if (deux) defines.DEUX = 1;
  const r = new THREE.ShaderMaterial({ name: 'leger', uniforms: U, defines, vertexShader: SOMMET_O, fragmentShader: POINT_O, side: m.side === THREE.DoubleSide ? THREE.DoubleSide : m.side, transparent: m.transparent, depthWrite: m.depthWrite, depthTest: m.depthTest, blending: m.blending, toneMapped: false });
  // le jeu continue de parler à l'original : sa couleur, son éclat, sa transparence passent à travers la jumelle
  r.leger = true; r.source = m; r.userData = m.userData; r.clone = () => m.clone(); for (const n of ['color', 'emissive', 'emissiveIntensity', 'opacity', 'roughness', 'metalness', 'envMapIntensity']) Object.defineProperty(r, n, { get: () => m[n], set: (v) => { m[n] = v; }, configurable: true });
  r.onBeforeRender = () => { const s = m; U.emissive.value.set(s.emissive ? s.emissive.r : 0, s.emissive ? s.emissive.g : 0, s.emissive ? s.emissive.b : 0).multiplyScalar(s.emissiveIntensity ?? 1); U.op.value = s.opacity; U.lisse.value = 1 - (s.roughness ?? 0.7); U.metal.value = s.metalness ?? 0; U.seuil.value = s.alphaTest || 0; U.eclat.value = Math.min(1.6, s.envMapIntensity ?? 1); if (img && img.matrixAutoUpdate) img.updateMatrix(); r.uniformsNeedUpdate = true; };
  return (L[cle] = r);
}
const vus = new WeakSet();
/** une matière faite maison sort en pleine lumière : on lui ajoute la courbe de couleurs, puisque plus rien ne passe derrière elle */
function finir(m) {
  if (vus.has(m) || m.leger) return; vus.add(m); if (m.colorWrite === false) return;
  if (m.isShaderMaterial) {
    const f = m.fragmentShader, out = m.glslVersion === THREE.GLSL3 ? (f.match(/\bout\s+(?:(?:lowp|mediump|highp)\s+)?vec4\s+(\w+)/) || [])[1] : 'gl_FragColor'; if (!out || /courbe\(/.test(f)) return;
    m.fragmentShader = f.replace(/#include <(colorspace|tonemapping)_fragment>/g, '').replace(/void\s+main\s*\(\s*(void)?\s*\)/, `${COURBE}\nvoid cle_()`) + `\nvoid main(){ cle_(); ${out}.rgb = courbe(${out}.rgb * 1.1); }`; m.needsUpdate = true;
  } else if (m.toneMapped === false) { m.toneMapped = true; m.needsUpdate = true; }
}
/** passe une scène en revue, et habille de léger ce qui vient d'y entrer. `lumiere` : celle de cette scène. */
export function adopter(racine, lumiere) {
  const voir = (o) => {
    if (!o.visible || o.userData.leger) return; const m = o.material;
    if (m && o.userData.mLeger !== m) {
      const un = (x) => { if (!x || x.leger) return x; if (x.isMeshStandardMaterial || x.isMeshLambertMaterial || x.isMeshPhongMaterial) return jumelle(x, o.geometry, lumiere, !!(o.isInstancedMesh && o.instanceColor)); finir(x); return x; };
      if (Array.isArray(m)) { const n = m.map(un); if (n.some((x, i) => x !== m[i])) o.material = n; } else { const n = un(m); if (n !== m) o.material = n; } o.userData.mLeger = o.material;
    }
    if (o.isBone) return; const L = o.children; for (let i = 0; i < L.length; i++) voir(L[i]);
  }; voir(racine);
}
/** une fois l'image dans la carte graphique, la page rend la sienne (quatre octets par point) ; sa taille reste notée */
export function lacher(t) { const i = t && t.image; if (!i || !i.close) return; t.userData.taille = [i.width, i.height]; t.onUpdate = () => { t.onUpdate = null; setTimeout(() => i.close(), 0); }; }
/** l'original derrière une jumelle */
export const origine = (m) => (m && m.source) || m;

// ------------------------------------------------------------------ d'où vient la lumière, à cet endroit
const lisseP = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, dir = V(), ax = V(), AXES = [V(1, 0, 0), V(-1, 0, 0), V(0, 1, 0), V(0, -1, 0), V(0, 0, 1), V(0, 0, -1)];
/** résume les projecteurs d'une scène (voir tv/lumieres.js) pour quelqu'un qui se tient en p. `amb` : six couleurs venues de la salle. */
export function resumer(s, p, amb, L) {
  const A = L.uAmb.value, D = L.uLd.value, C = L.uLc.value; for (let i = 0; i < 6; i++) A[i].copy(amb[i]);
  const spot = (l) => { dir.copy(l.position).sub(p); const d2 = Math.max(0.01, dir.lengthSq()); dir.multiplyScalar(1 / Math.sqrt(d2)); ax.copy(l.position).sub(l.target.position).normalize(); return l.intensity * lisseP(Math.cos(l.angle), Math.cos(l.angle * (1 - l.penumbra)), dir.dot(ax)) / d2 / Math.PI; };
  const rester = (e, c) => { for (let k = 0; k < 6; k++) { const w = Math.max(0, AXES[k].dot(dir)) * e; A[k].x += c.r * w; A[k].y += c.g * w; A[k].z += c.b * w; } };
  for (const [liste, o] of [[s.face, 0], [s.contre, 2]]) {
    let a = -1, b = -1, ea = 0, eb = 0; const E = liste.map(spot); E.forEach((e, i) => { if (e > ea) { b = a; eb = ea; a = i; ea = e; } else if (e > eb) { b = i; eb = e; } });
    E.forEach((e, i) => { spot(liste[i]); if (i === a) { D[o].copy(dir); C[o].set(liste[i].color.r, liste[i].color.g, liste[i].color.b).multiplyScalar(e); } else if (i === b) { D[o + 1].copy(dir); C[o + 1].set(liste[i].color.r, liste[i].color.g, liste[i].color.b).multiplyScalar(e); } else if (e > 0) rester(e, liste[i].color); });
    if (a < 0) C[o].set(0, 0, 0); if (b < 0) C[o + 1].set(0, 0, 0);
  }
  const f = s.doux; D[4].copy(f.position).sub(f.target.position).normalize(); C[4].set(f.color.r, f.color.g, f.color.b).multiplyScalar(f.intensity / Math.PI);
  const q = s.poursuite, eq = spot(q); D[5].copy(dir); C[5].set(q.color.r, q.color.g, q.color.b).multiplyScalar(eq);
  const r = s.pres; dir.copy(r.position).sub(p); const d = Math.max(0.15, dir.length()); D[6].copy(dir).multiplyScalar(1 / d); const w = r.distance > 0 ? Math.max(0, 1 - (d / r.distance) ** 4) ** 2 : 1; C[6].set(r.color.r, r.color.g, r.color.b).multiplyScalar(r.intensity * w / (d * d) / Math.PI);
}
/** une seule pièce, colorée sommet par sommet, à partir d'un petit assemblage (bonnets, chapeaux) : un dessin au lieu de huit */
export function fondre(groupe, reduire = 1) {
  const P = [], N = [], C = [], I = [], v = V(), n = V(), M3 = new THREE.Matrix3(), c = new THREE.Color(); groupe.updateMatrixWorld(true); const inv = groupe.matrixWorld.clone().invert(), M = new THREE.Matrix4(); void reduire;
  groupe.traverse((o) => { if (!o.isMesh) return; const g = o.geometry, p = g.attributes.position, q = g.attributes.normal, b = P.length / 3, x = g.index, m = [].concat(o.material)[0]; M.multiplyMatrices(inv, o.matrixWorld); M3.getNormalMatrix(M); c.copy(m.color); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M); n.fromBufferAttribute(q, i).applyMatrix3(M3).normalize(); P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); C.push(c.r, c.g, c.b); } const k = x ? x.count : p.count; for (let i = 0; i < k; i++) I.push(b + (x ? x.getX(i) : i)); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I);
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }));
}
/** une toile de dessin plus petite, sans que celui qui dessine le sache : mêmes coordonnées, moins de points, et ni ombres ni flous (les plus chers) */
export function toileLegere(c, x, k) {
  const poser = x.setTransform.bind(x); c.width = Math.round(c.width * k); c.height = Math.round(c.height * k); x.setTransform = (a, b, d, e, f, g) => (a && typeof a === 'object' ? poser(a) : poser(a * k, b * k, d * k, e * k, f * k, g * k)); x.setTransform(1, 0, 0, 1, 0, 0);
  for (const [n, v] of [['shadowBlur', 0], ['shadowColor', 'transparent'], ['filter', 'none']]) Object.defineProperty(x, n, { get: () => v, set() {}, configurable: true }); return x;
}
