// GUZ — le décor rallumable. Chaque vue du plateau est calculée d'avance en couches : une lumière par groupe (blanche, colorée, néons, mur, écrans),
// plus la profondeur, les normales, les matières et des masques. La page les remélange à chaque image : les lumières changent pour de vrai,
// les écrans montrent ce qu'on veut, les personnages font de l'ombre sur le décor, et la caméra peut se déplacer un peu.
import * as THREE from '/vendor/three.min.js';
import { TEINTE } from '/tv/ambiance.js';

export const DEC = 'vec3 ouvrir(vec3 x){ x = min(pow(x, vec3(2.2)), vec3(.985)); return x / (1. - x); }';   // les valeurs sont rangées sur huit bits, des ombres aux néons
export const TEINTE_HDR = `${TEINTE}
vec3 teinterFort(vec3 c){ if (tK <= 0.) return c; float m = max(1., max(c.r, max(c.g, c.b))); return teinter(c / m) * m; }`;
// tout ce qui se calcule sans texture : où un rayon touche le mur courbe et les deux murs de dalles (repère du décor : fond = x, gauche = y, haut = z)
export const SURFACES = `
vec3 st(vec3 p){ return vec3(-p.z, -p.x, p.y); }
vec3 toucherMur(vec3 o, vec3 d){ vec2 c = o.xy - vec2(3.2, 0.); float a = dot(d.xy, d.xy), b = dot(c, d.xy), k = b * b - a * (dot(c, c) - 100.); if (k < 0.) return vec3(0., 0., -1.); float t = (-b + sqrt(k)) / a; vec3 p = o + d * t; if (t < 0. || p.x < 8.) return vec3(0., 0., -1.); return vec3((.62 - atan(p.y, p.x - 3.2)) / 1.24, (p.z - .55) / 5., t); }
vec3 toucherDalle(vec3 o, vec3 d, float s){ float la = .55668 * s, c = cos(la), n = sin(la); vec3 q = vec3(13.106, 11.8903 * s, 2.94) + vec3(c, n, 0.) * .735; float t = dot(q - o, vec3(c, n, 0.)) / dot(d, vec3(c, n, 0.)); vec3 p = o + d * t - q; return vec3(.5 - dot(p, vec3(-n, c, 0.)) / 4.7, .5 + p.z / 2.685, t); }
vec3 toucherGeant(vec3 o, vec3 d, float s){ float la = 2.62339 * s, c = cos(la), n = sin(la); vec3 N = vec3(c, n, 0.), q = vec3(-20.8, 13. * s, 8.4) - N * .10; float t = dot(q - o, N) / dot(d, N); vec3 p = o + d * t - q; return vec3(.5 - dot(p, vec3(-n, c, 0.)) / 6.4, .5 + p.z / 3.6, t); }`;

const FOND = `
precision highp float; precision highp sampler2D; precision highp sampler2DShadow; precision highp sampler3D;
in vec2 u; out vec4 sortie;
uniform sampler2D tA, tB, tC, tE, tM, tN, tK, tZ, tMur, tDal, tBan, tRef; uniform vec4 f; uniform vec3 pc, pr, pu, pf, de; uniform vec2 ta, taille; uniform mat4 vp; uniform int couche; uniform float temps, kRef;
uniform vec4 G; uniform vec2 GE; uniform vec3 murMoy, dalMoy, banA, banB;
uniform vec3 fP[6], fD[6], fC[6]; uniform sampler2DShadow o0, o1, o2, o3; uniform mat4 oM[4]; uniform vec4 oI, oK; uniform vec4 pied[8];
uniform vec4 vP[5], vD[5]; uniform vec3 vC[5]; uniform vec2 fais[24]; uniform vec3 faisC[24]; uniform float kFais;
${DEC} ${TEINTE_HDR} ${SURFACES}
float hacher(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float prof(vec2 q){ return 1. / max(texture(tZ, q).r, .0167); }
vec2 replacer(vec2 s){ vec2 q = s; if (dot(de, de) > 1e-9) for (int i = 0; i < 5; i++) { float z = prof(q); q = .5 + .5 * ((2. * s - 1.) * (z - de.z) + de.xy / ta) / z; } return q; }
vec3 lin(vec3 c){ return pow(max(c, 0.), vec3(2.2)); }
float ombre(sampler2DShadow t, mat4 M, vec3 P, float r, float phi){ vec4 k = M * vec4(P, 1.); if (k.w <= 0.) return 1.; k.xyz /= k.w; if (k.z > 1. || k.x < 0. || k.y < 0. || k.x > 1. || k.y > 1.) return 1.; k.z -= .0016; float s = 0.; for (int i = 0; i < 9; i++) { float a = float(i) * 2.39996 + phi, e = sqrt((float(i) + .5) / 9.) * r; s += texture(t, vec3(k.xy + vec2(cos(a), sin(a)) * e, k.z)); } return s / 9.; }
// l'aspect d'un vrai mur de LED quand la caméra s'en approche : petits points et joints des panneaux
vec3 led(vec3 c, vec2 q, vec2 n, vec2 pan){ vec2 g = q * n, w = fwidth(g); float e = max(w.x, w.y), k = smoothstep(.62, .22, e); if (k > 0.) { float r = length(fract(g) - .5); c *= mix(1., .42 + 1.25 * smoothstep(.52, .12, r), k); } vec2 j = abs(fract(q * pan) - .5), l = fwidth(q * pan) * 1.2; float t = max(smoothstep(.5 - l.x - .004, .5, j.x), smoothstep(.5 - l.y - .004, .5, j.y)); return c * (1. - .30 * t * smoothstep(.12, .02, max(l.x, l.y))); }
void main(){
  vec2 s = f.xy + u * f.zw, q = replacer(s), px = 1. / vec2(textureSize(tM, 0)); vec4 m = texture(tM, q); float a = 1.;
  if (couche == 1) { if (m.b < .004) discard; a = m.b; if (a < .97) { vec2 g = vec2(texture(tM, q + vec2(px.x, 0.)).b - texture(tM, q - vec2(px.x, 0.)).b, texture(tM, q + vec2(0., px.y)).b - texture(tM, q - vec2(0., px.y)).b); float l = length(g); if (l > .02) q += g / l * px * 2.2; m = texture(tM, q); } }
  float z = prof(q); vec3 d = pf + pr * (2. * q.x - 1.) * ta.x + pu * (2. * q.y - 1.) * ta.y, P = pc + d * z, N = normalize(texture(tN, q).rgb * 2. - 1.); vec3 o_ = st(pc), d_ = st(d), Q = st(P), n = normalize(d);
  N = vec3(-N.y, N.z, -N.x);                                                              // du repère du décor à celui de la 3D
  vec3 A = ouvrir(texture(tA, q).rgb), B = teinterFort(ouvrir(texture(tB, q).rgb)), C = teinterFort(ouvrir(texture(tC, q).rgb)), eb = texture(tE, q).rgb; vec2 e = ouvrir(vec3(eb.rg, 0.)).rg; vec3 alb = lin(texture(tK, q).rgb);
  bool sol = N.y > .90 && P.y < .25;
  // les ampoules des guirlandes scintillent, chacune à son rythme
  float am = eb.b; if (am > .02) { float h = hacher(floor(P.xz * 14.) + floor(P.y * 14.) * 17.); A *= mix(1., .55 + .75 * pow(.5 + .5 * sin(temps * (1.6 + 3.5 * h) + h * 60.), 2.) + G.w, am); }
  // les personnages font de l'ombre : on retire la part de chaque projecteur de face qu'ils arrêtent
  if (oK.x + oK.y + oK.z + oK.w > 0.) { float t = 1e-4, w[6]; for (int i = 0; i < 6; i++) { vec3 L = fP[i] - P; float r2 = dot(L, L); L /= sqrt(r2); float c = smoothstep(.9563, .978, dot(-L, fD[i])); w[i] = c / r2 * fC[i].x * (sol ? 1. : max(dot(N, L), 0.) + .04); t += w[i]; }
    float phi = hacher(gl_FragCoord.xy) * 6.283, k = 0.; if (oK.x > 0.) k += w[int(oI.x)] * (1. - ombre(o0, oM[0], P, .0032, phi)) * oK.x; if (oK.y > 0.) k += w[int(oI.y)] * (1. - ombre(o1, oM[1], P, .0032, phi)) * oK.y; if (oK.z > 0.) k += w[int(oI.z)] * (1. - ombre(o2, oM[2], P, .0032, phi)) * oK.z; if (oK.w > 0.) k += w[int(oI.w)] * (1. - ombre(o3, oM[3], P, .0032, phi)) * oK.w;
    A *= 1. - min(.94, k / t) * (sol ? .75 : .95); }
  vec3 col = A * G.x + B * G.y + C * G.z;
  // la lumière du grand mur et des écrans, telle qu'elle est en ce moment
  vec3 cm = murMoy; if (sol && e.r > .003) { vec3 k = toucherMur(Q, vec3(d_.xy, -d_.z)); if (k.z > 0.) { float w = smoothstep(-.06, .04, k.x) * smoothstep(1.06, .96, k.x) * smoothstep(-.10, .02, k.y) * smoothstep(1.08, .96, k.y); cm = mix(cm, lin(textureLod(tMur, clamp(k.xy, .01, .99), 3.2).rgb) * 1.6, w); } }
  col += e.r * cm * GE.x + e.g * dalMoy * GE.y;
  if (m.r > .004) { vec3 k = toucherMur(o_, d_); col += m.r * led(lin(texture(tMur, clamp(k.xy, .001, .999)).rgb) * 1.6, k.xy, vec2(620., 250.), vec2(24., 10.)) * GE.x; }
  if (m.g > .004) {
    if (abs(Q.y) > 7.5 && Q.x > 9.5 && Q.z > 1.45 && Q.z < 4.6) { float c_ = sign(Q.y); vec3 k = toucherDalle(o_, d_, c_); vec2 v = clamp(k.xy, .002, .998); col += m.g * led(lin(texture(tDal, vec2(v.x, v.y * .5 + (c_ > 0. ? .5 : 0.))).rgb) * 1.9, k.xy, vec2(300., 170.), vec2(4., 3.)) * GE.y; }
    else if (Q.x < -12. && Q.z > 6.) { vec3 k = toucherGeant(o_, d_, sign(Q.y)); vec2 v = clamp(k.xy, .002, .998); col += m.g * led(lin(texture(tMur, vec2(.5 + (v.x - .5) * .717, v.y)).rgb) * 1.6, k.xy, vec2(330., 186.), vec2(6., 4.)) * GE.x; }
    else { vec2 w = Q.xy - vec2(2.4, 0.); float r = length(w), h = Q.z > 5. ? (Q.z - 7.95) / .8 : (Q.z - .30) / .68, an = atan(w.y, w.x) * (Q.z > 5. ? 5.1 / (.8 * 16.) : r < 30. ? r / (.68 * 16.) : 0.); if (dot(w, d_.xy) < 0. && Q.z > 5.) an = -an; vec3 b = lin(texture(tBan, vec2(-an - temps * .045, clamp(h, .02, .98))).rgb); col += m.g * (b * 2.2) * GE.y; } }
  // lumières vivantes : poursuite, dôme de buzzer, explosion
  for (int i = 0; i < 5; i++) { if (vC[i].r + vC[i].g + vC[i].b <= 0.) continue; vec3 L = vP[i].xyz - P; float r2 = dot(L, L), r = sqrt(r2); L /= r; float c = vD[i].w > -.99 ? smoothstep(vD[i].w, mix(vD[i].w, 1., .30), dot(-L, vD[i].xyz)) : 1.; float nl = max(dot(N, L), 0.), sp = pow(max(dot(N, normalize(L - n)), 0.), sol ? 90. : 24.) * (sol ? 5. : .5); col += vC[i] * c / (r2 + .04) * ((alb + .012) * nl * .3183 + sp * .04 * step(0., dot(N, L))); }
  // les taches des faisceaux qui balaient le sol
  if (sol && kFais > 0.) for (int i = 0; i < 24; i++) { vec2 w = P.xz - fais[i]; float r = dot(w, w); if (r < 2.6) col += faisC[i] * kFais * smoothstep(1.55, .5, sqrt(r)) * (alb * .55 + .010); }
  if (sol) {
    for (int i = 0; i < 8; i++) if (pied[i].w > 0.) { vec2 w = (P.xz - pied[i].xy) / pied[i].z; col *= 1. - pied[i].w * exp(-dot(w, w)); }
    if (kRef > 0.) { vec2 g = gl_FragCoord.xy / taille; vec4 r = vec4(0.); for (int i = -3; i <= 3; i++) r += texture(tRef, g + vec2(float(i) * .0010, float(i) * .0030)); r /= 7.; float F = .05 + .95 * pow(1. - clamp(-n.y, 0., 1.), 5.); col = col * (1. - r.a * .82) + r.rgb * F * kRef; } }
  if (isnan(col.r + col.g + col.b)) col = vec3(0.); sortie = vec4(clamp(col, 0., 64.), a);
  if (couche == 0) { float rec = smoothstep(10., 12., length(Q.xy - vec2(2.4, 0.))) * .45; vec4 h = vp * vec4(P + d * rec, 1.); gl_FragDepth = m.b > .01 ? 1. : clamp(h.z / h.w * .5 + .5, 0., 1.); } else gl_FragDepth = gl_FragCoord.z;
}`;

export function creerDecor(rendu, { saison, qualite, cameras }) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z), S = (p) => V(-p[1], p[2], -p[0]), plein = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), carre = new THREE.PlaneGeometry(2, 2);
  const LARGE = { haute: 0, moyenne: 1440, basse: 960 }[qualite], GARDE = { haute: 16, moyenne: 16, basse: 20 }[qualite] || 16, dossiers = saison === 'noel' ? ['/plateau2/noel/', '/plateau2/'] : ['/plateau2/', '/plateau2/noel/'];
  const noire = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); noire.needsUpdate = true;
  const sommet = 'out vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }', passe = (frag, uniforms, o = {}) => new THREE.ShaderMaterial(Object.assign({ glslVersion: THREE.GLSL3, vertexShader: sommet, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false }, o));
  const ecran = new THREE.Mesh(carre), scene = new THREE.Scene(); ecran.frustumCulled = false; scene.add(ecran);
  const dessiner = (mat, cible) => { ecran.material = mat; const c = rendu.getRenderTarget(); if (cible !== undefined) rendu.setRenderTarget(cible); rendu.render(scene, plein); if (cible !== undefined) rendu.setRenderTarget(c); };

  // ------------------------------------------------------------------ chargement des vues
  const mProf = passe('precision highp float; precision highp sampler2D; uniform sampler2D t; in vec2 u; out vec4 c; void main(){ ivec2 p = ivec2(gl_FragCoord.xy); vec2 x = texelFetch(t, p, 0).rg; float k = (x.r * 65280. + x.g * 255.) / 65535.; c = vec4(k * k * (2. - 1. / 60.) + 1. / 60., 0., 0., 1.); }', { t: { value: null } });
  const lireImage = (u, large) => fetch(u).then((r) => (r.ok ? r.blob() : null)).then((b) => b && createImageBitmap(b, Object.assign({ premultiplyAlpha: 'none', colorSpaceConversion: 'none', imageOrientation: 'flipY' }, large ? { resizeWidth: large, resizeHeight: Math.round(large * 9 / 16), resizeQuality: 'medium' } : {}))).catch(() => null);
  const texture = (im, o = {}) => { const t = new THREE.Texture(im); Object.assign(t, { flipY: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, colorSpace: THREE.NoColorSpace }, o); t.needsUpdate = true; return t; };
  const vues = new Map(); let horloge = 0;
  async function charger(nom, d) {
    const l = await Promise.all(['a', 'b', 'c', 'm', 'e', 'n', 'k', 'd'].map((x) => lireImage(`${d}${nom}_${x}.webp`, 'abcm'.includes(x) ? LARGE : 0))); if (l.some((x) => !x)) return null;
    const T = {}; ['a', 'b', 'c', 'm', 'e', 'n', 'k'].forEach((x, i) => { T[x] = texture(l[i]); }); const p = texture(l[7], { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    T.z = new THREE.WebGLRenderTarget(l[7].width, l[7].height, { type: THREE.HalfFloatType, format: THREE.RedFormat, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); mProf.uniforms.t.value = p; dessiner(mProf, T.z); p.dispose();
    for (const x of ['a', 'b', 'c', 'm', 'e', 'n', 'k']) { rendu.initTexture(T[x]); } l.forEach((x) => x.close && x.close()); return T;
  }
  function vue(nom) {
    let v = vues.get(nom); if (!v) { v = { nom, T: null, pret: null, vu: 0 }; vues.set(nom, v); }
    v.vu = ++horloge;
    if (!v.T && !v.pret) v.pret = (async () => { for (const d of dossiers) { const T = await charger(nom, d); if (T) { v.T = T; break; } } if (!v.T) v.vide = true; menage(); return v; })();
    return v;
  }
  function menage() { const L = [...vues.values()].filter((v) => v.T).sort((a, b) => b.vu - a.vu); for (const v of L.slice(GARDE)) { for (const x of Object.values(v.T)) x.dispose(); v.T = null; v.pret = null; } }

  // ------------------------------------------------------------------ le mélange
  const tab = (n, f) => Array.from({ length: n }, f), U = { f: { value: new THREE.Vector4(0, 0, 1, 1) }, pc: { value: V(0, 0, 0) }, pr: { value: V(1, 0, 0) }, pu: { value: V(0, 1, 0) }, pf: { value: V(0, 0, -1) }, de: { value: V(0, 0, 0) }, ta: { value: new THREE.Vector2(1, 1) }, taille: { value: new THREE.Vector2(1, 1) }, vp: { value: new THREE.Matrix4() }, couche: { value: 0 }, temps: { value: 0 }, kRef: { value: 0 },
    G: { value: new THREE.Vector4(1, 1, 1, 0) }, GE: { value: new THREE.Vector2(1, 1) }, murMoy: { value: V(0.4, 0.3, 0.9) }, dalMoy: { value: V(0.3, 0.3, 0.9) }, banA: { value: V(1, 1, 1) }, banB: { value: V(1, 1, 1) }, fP: { value: tab(6, () => V(0, 9, 0)) }, fD: { value: tab(6, () => V(0, -1, 0)) }, fC: { value: tab(6, () => V(0, 0, 0)) }, oM: { value: tab(4, () => new THREE.Matrix4()) }, oI: { value: new THREE.Vector4() }, oK: { value: new THREE.Vector4() }, o0: { value: null }, o1: { value: null }, o2: { value: null }, o3: { value: null }, pied: { value: tab(8, () => new THREE.Vector4()) },
    vP: { value: tab(5, () => new THREE.Vector4()) }, vD: { value: tab(5, () => new THREE.Vector4(0, -1, 0, -1)) }, vC: { value: tab(5, () => V(0, 0, 0)) }, fais: { value: tab(24, () => new THREE.Vector2(99, 99)) }, faisC: { value: tab(24, () => V(0, 0, 0)) }, kFais: { value: 0 }, tMur: { value: noire }, tDal: { value: noire }, tBan: { value: noire }, tRef: { value: noire }, tA: { value: noire }, tB: { value: noire }, tC: { value: noire }, tE: { value: noire }, tM: { value: noire }, tN: { value: noire }, tK: { value: noire }, tZ: { value: noire }, tA_: { value: null }, tB_: { value: null }, tK_: { value: null } };
  const teinte = { tA: { value: V(1, 1, 1) }, tB: { value: V(1, 1, 1) }, tK: { value: 0 } };
  // les noms tA, tB et tK servent déjà aux couleurs de l'ambiance : les textures prennent d'autres noms dans le programme
  const frag = FOND.replace('uniform sampler2D tA, tB, tC, tE, tM, tN, tK, tZ,', 'uniform sampler2D xA, xB, tC, tE, tM, tN, xK, tZ,').replace('texture(tA, q)', 'texture(xA, q)').replace('texture(tB, q)', 'texture(xB, q)').replace('texture(tK, q)', 'texture(xK, q)');
  const X = { xA: { value: noire }, xB: { value: noire }, xK: { value: noire } }; for (const k of ['tA', 'tB', 'tK', 'tA_', 'tB_', 'tK_']) delete U[k];
  const tous = { ...U, ...X, ...teinte }, mFond = passe(frag, { ...tous, couche: { value: 0 } }, { depthTest: true, depthWrite: true, depthFunc: THREE.AlwaysDepth }), mDevant = passe(frag, { ...tous, couche: { value: 1 } }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  let courante = null, cam = null;
  const quad = (m, ordre) => { const q = new THREE.Mesh(carre, m); q.frustumCulled = false; q.renderOrder = ordre; q.castShadow = q.receiveShadow = false; return q; };
  const api = {
    U, teinte, vue, vues, dessiner, plein, noire, sommet, passe, menage,
    /** la carte graphique a tout perdu (veille, pilote relancé) : on recharge les vues */
    oublier() { for (const v of vues.values()) { v.T = null; v.pret = null; } courante = null; },
    /** prépare une vue : ses textures et sa caméra. Rend faux si elle n'est pas chargée. */
    choisir(nom) { const v = vue(nom); if (!v.T) return false; courante = v; const T = v.T; X.xA.value = T.a; X.xB.value = T.b; U.tC.value = T.c; U.tM.value = T.m; U.tE.value = T.e; U.tN.value = T.n; X.xK.value = T.k; U.tZ.value = T.z.texture; const c = cameras[nom]; cam = c; U.pc.value.copy(S(c.p)); U.pf.value.copy(S(c.v)).sub(U.pc.value).normalize(); U.pr.value.crossVectors(U.pf.value, V(0, 1, 0)).normalize(); U.pu.value.crossVectors(U.pr.value, U.pf.value); U.ta.value.set(18 / c.f, 10.125 / c.f); return true; },
    /** le fond et les pupitres, à poser dans la scène : ils remplissent l'écran, dans l'ordre voulu */
    quadFond: quad(mFond, -1000), quadDevant: quad(mDevant, 1000), quad,
    get courante() { return courante; }, get camera() { return cam; }, profondeur: () => (courante ? courante.T.z.texture : noire),
  };
  return api;
}
