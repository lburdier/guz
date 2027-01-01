// GUZ — le plateau pour la petite puce d'une télé.
// Le décor, le public et les faisceaux ne sont pas refaits à chaque image : ils se calculent par tranches, en coulisses, et la télé montre le dernier fond terminé
// (quatre à huit par seconde). Par-dessus, à chaque image : le grand mur et les écrans, bien vivants, les personnages, puis les pupitres.
import * as THREE from '/vendor/three.min.js';
import { DEC, TEINTE_HDR, SURFACES } from '/tv/decor.js';
import { COURBE, adopter, lumiereVide, resumer } from '/commun/leger.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), S = (p) => V(-p[1], p[2], -p[0]);
const ENTREE = 'precision highp float; precision highp sampler2D; in vec2 u; out vec4 sortie;';
// le décor, remélangé avec les lumières du moment : une lecture par couche, sans les calculs de caméra ni les ombres
const DECOR = (couche) => `${ENTREE} uniform sampler2D xA, xB, tC, tE, tM, tN, xK, tZ, tMur; uniform vec4 F, G; uniform vec2 GE, ta; uniform vec3 pc, pr, pu, pf, murMoy, dalMoy, vC[5]; uniform vec4 vP[5], vD[5]; uniform float temps, expo;
${DEC} ${TEINTE_HDR} ${SURFACES} ${COURBE}
float hacher(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); } vec3 lin(vec3 c){ return pow(max(c, 0.), vec3(2.2)); }
void main(){
  vec2 q = F.xy + u * F.zw; vec4 m = texture(tM, q); float a = 1.;
  ${couche ? 'if (m.b < .012) discard; a = smoothstep(0., 1., m.b * 1.06 - .03);' : ''}
  float z = 1. / max(texture(tZ, q).r, .0167); vec3 d = pf + pr * (2. * q.x - 1.) * ta.x + pu * (2. * q.y - 1.) * ta.y, P = pc + d * z, N = normalize(texture(tN, q).rgb * 2. - 1.), n = normalize(d); N = vec3(-N.y, N.z, -N.x); bool sol = N.y > .90 && P.y < .25;
  vec3 A = ouvrir(texture(xA, q).rgb), B = teinterFort(ouvrir(texture(xB, q).rgb)), C = teinterFort(ouvrir(texture(tC, q).rgb)), eb = texture(tE, q).rgb; vec2 e = ouvrir(vec3(eb.rg, 0.)).rg;
  if (eb.b > .02) { float h = hacher(floor(P.xz * 14.) + floor(P.y * 14.) * 17.); A *= mix(1., .55 + .75 * pow(.5 + .5 * sin(temps * (1.6 + 3.5 * h) + h * 60.), 2.) + G.w, eb.b); }
  float mat = 1. - .975 * max(m.r, m.g); vec3 c = A * G.x + B * G.y + C * G.z, cm = murMoy;
  if (sol && e.r > .003) { vec3 k = toucherMur(st(P), st(vec3(d.x, -d.y, d.z))); if (k.z > 0.) { float w = smoothstep(-.06, .04, k.x) * smoothstep(1.06, .96, k.x) * smoothstep(-.10, .02, k.y) * smoothstep(1.08, .96, k.y); cm = mix(cm, lin(textureLod(tMur, clamp(k.xy, .01, .99), 3.).rgb) * 1.6, w); } }
  c = (c + e.r * cm * GE.x + e.g * dalMoy * GE.y) * mat;
  // les lumières qui bougent : la poursuite, le buzzer allumé, la flamme
  if (vC[0].r + vC[1].r + vC[1].g + vC[1].b + vC[2].r + vC[3].r > 0.) { vec3 alb = lin(texture(xK, q).rgb); for (int i = 0; i < 4; i++) { if (vC[i].r + vC[i].g + vC[i].b <= 0.) continue; vec3 L = vP[i].xyz - P; float r2 = dot(L, L), r = sqrt(r2); L /= r; float w = vD[i].w > -.99 ? smoothstep(vD[i].w, mix(vD[i].w, 1., .30), dot(-L, vD[i].xyz)) : 1.; c += vC[i] * w / (r2 + .04) * ((alb + .012) * max(dot(N, L), 0.) * .3183 + (sol ? pow(max(dot(N, normalize(L - n)), 0.), 90.) * .2 : 0.)); } }
  ${couche ? 'sortie = vec4(courbe(c * expo * 1.1), a);' : 'sortie = vec4(min(c, vec3(64.)), 1.);'} }`;
// où chaque point du décor regarde les écrans : le grand mur (0), les écrans de côté (1), les bandeaux (2). Calculé une fois par cadrage
const ECRANS = `${ENTREE} uniform sampler2D tM, tZ; uniform vec4 F; uniform vec3 pc, pr, pu, pf; uniform vec2 ta, tailleMur, tailleDal; ${SURFACES}
void main(){ vec2 q = F.xy + u * F.zw; vec4 m = texture(tM, q); vec3 d = pf + pr * (2. * q.x - 1.) * ta.x + pu * (2. * q.y - 1.) * ta.y, o_ = st(pc), d_ = st(d); vec3 kM = toucherMur(o_, d_); vec2 v = clamp(kM.xy, .001, .999); float gain = m.r * 1.6, sorte = 0.;
  // juste à côté d'un écran, on garde la même correspondance que dedans : la lecture adoucie ne mélange alors rien d'étranger
  if (m.g > m.r || m.r < .004 && (kM.z < 0. || abs(kM.x - .5) > .54 || abs(kM.y - .5) > .58)) { float z = 1. / max(texture(tZ, q).r, .0167); sorte = -1.; vec2 co = o_.xy - vec2(2.4, 0.); float cout = 1e6, lim = z - .45, a_ = dot(d_.xy, d_.xy), b_ = dot(co, d_.xy), c_ = dot(co, co);
    for (int i = 0; i < 2; i++) { float s_ = i == 0 ? 1. : -1.; vec3 k = toucherDalle(o_, d_, s_); float g_ = k.z >= lim ? k.z : 1e3 + lim - k.z; if (k.z > 0. && g_ < cout && abs(k.x - .5) < .53 && abs(k.y - .5) < .54) { cout = g_; sorte = 1.; v = vec2(clamp(k.x, .002, .998), clamp(k.y, .002, .998) * .5 + (s_ > 0. ? .5 : 0.)); }
      k = toucherGeant(o_, d_, s_); g_ = k.z >= lim ? k.z : 1e3 + lim - k.z; if (k.z > 0. && g_ < cout && abs(k.x - .5) < .53 && abs(k.y - .5) < .54) { cout = g_; sorte = 0.; v = vec2(.5 + (clamp(k.x, .002, .998) - .5) * .717, clamp(k.y, .002, .998)); } }
    for (int i = 0; i < 4; i++) { float R = i == 0 ? 5.10 : i == 1 ? 5.25 : i == 2 ? 13.328 : 16.728, k = b_ * b_ - a_ * (c_ - R * R); if (k < 0.) continue; float t = (-b_ + (i == 1 ? -1. : 1.) * sqrt(k)) / a_, g_ = t >= lim ? t : 1e3 + lim - t; if (t <= 0. || g_ >= cout) continue;
      vec3 p = o_ + d_ * t; float h = i < 2 ? (p.z - 7.95) / .8 : (p.z - .30) / .68; if (abs(h - .5) > .56) continue; vec2 w = p.xy - vec2(2.4, 0.); cout = g_; sorte = 2.; v = vec2((i == 1 ? atan(-w.y, -w.x) : -atan(w.y, w.x)) * (i < 2 ? 5.1 / 12.8 : R / 10.88), clamp(h, .02, .98)); }
    gain = sorte < -.5 || m.g < .004 ? 0. : m.g * (sorte < .5 ? 1.6 : sorte < 1.5 ? 1.9 : 2.2); }
  vec2 T = sorte < .5 ? tailleMur : sorte < 1.5 ? tailleDal : vec2(2048., 128.); float l = max(length(dFdx(v) * T), length(dFdy(v) * T)); l = clamp(log2(max(l, 1e-3)) - .6, 0., 5.); sortie = vec4(v, gain, max(sorte, 0.) * 16. + l); }`;
const REDUIRE = (premier) => `${ENTREE} uniform sampler2D t, tU, tMur; uniform vec2 p, GE; void main(){ vec3 a = texture(t, u + p * vec2(-1., 1.)).rgb, b = texture(t, u + p).rgb, c = texture(t, u - p).rgb, d = texture(t, u + p * vec2(1., -1.)).rgb;
  ${premier ? 'vec4 w = 1. / (1. + vec4(max(a.r, max(a.g, a.b)), max(b.r, max(b.g, b.b)), max(c.r, max(c.g, c.b)), max(d.r, max(d.g, d.b)))); vec3 r = (a * w.x + b * w.y + c * w.z + d * w.w) / (w.x + w.y + w.z + w.w); vec4 k = texture(tU, u); if (k.z > .1 && k.w < 16.) r += pow(textureLod(tMur, k.xy, 2.).rgb, vec3(2.2)) * k.z * GE.x; float m = max(r.r, max(r.g, r.b)); sortie = vec4(min(r * (smoothstep(.12, 1.1, m) * .9 + .1), vec3(14.)), 1.);' : 'sortie = vec4((a + b + c + d) * .25, 1.);'} }`;
// le fond terminé : halo des lampes, coins plus sombres, courbe de couleurs, et un soupçon de bruit pour que les dégradés ne fassent pas de marches
const FINIR = `${ENTREE} uniform sampler2D t, h0, h1, h2, rais; uniform vec2 p2; uniform float expo, eclat; ${COURBE}
float al(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main(){ vec3 o = texture(t, u).rgb + texture(rais, u).rgb, b = texture(h0, u).rgb * .5 + texture(h1, u).rgb * .9 + (texture(h2, u + p2).rgb + texture(h2, u - p2).rgb + texture(h2, u + vec2(p2.x, -p2.y)).rgb + texture(h2, u + vec2(-p2.x, p2.y)).rgb) * .35; o += b * (.045 + .05 * eclat) + b * b / (1. + b) * vec3(.014, .006, .004);
  vec2 c = u - .5; float r2 = dot(c * vec2(1., .8), c * vec2(1., .8)); sortie = vec4(courbe(o * expo * 1.10 * (1. - .34 * smoothstep(.16, .62, r2))) + (al(gl_FragCoord.xy) - .5) / 255., 1.); }`;
// à chaque image : le fond, et les écrans qui bougent dessus
const MONTRER = (profondeur) => `${ENTREE} uniform sampler2D tF, tU, tMur, tDal, tBan, tZ; uniform vec4 f, F; uniform vec2 GE; uniform vec3 flash, pc, pf; uniform float temps, expo; uniform mat4 vp; ${COURBE}
void main(){ vec2 s = f.xy + u * f.zw, q = (s - F.xy) / F.zw; vec3 c = texture(tF, q).rgb; vec4 k = texture(tU, q);
  if (k.z > .004) { float l = mod(k.w, 16.); vec3 x = k.w < 16. ? textureLod(tMur, k.xy, l).rgb : k.w < 32. ? textureLod(tDal, k.xy, l).rgb : textureLod(tBan, vec2(k.x - temps * .045, k.y), l).rgb; vec3 e = courbe(pow(x, vec3(2.2)) * k.z * (k.w < 16. ? GE.x : GE.y) * expo * 1.1); c = e + c * (1. - e) * .8; }
  sortie = vec4(c + flash, 1.); ${profondeur ? 'float z = 1. / max(texture(tZ, s).r, .0167); vec4 a = vp * vec4(pc + pf * z, 1.); gl_FragDepth = clamp(a.z / a.w * .5 + .5, 0., 1.);' : ''} }`;

/** la lumière de la salle à onze endroits, résumée en six couleurs (devant, derrière, dessus...) au lieu d'une image à recalculer */
export function creerSondesLegeres(decor, { saison }) {
  const dossiers = saison === 'noel' ? ['/plateau2/noel/', '/plateau2/'] : ['/plateau2/', '/plateau2/noel/'], places = [], sondes = [], ouvrir = (x) => { x = Math.min(x ** 2.2, 0.985); return x / (1 - x); }, AX = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  const pret = (async () => { for (const d of dossiers) { const p = await fetch(d + 'sondes.json').then((r) => (r.ok ? r.json() : null)).catch(() => null); if (!p) continue;
    await Promise.all(p.map(async (q, n) => { try {
      const im = await createImageBitmap(await (await fetch(`${d}sonde_${n}.webp`)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none', resizeWidth: 32, resizeHeight: 64, resizeQuality: 'medium' }), c = document.createElement('canvas'); c.width = 32; c.height = 64; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); const D = x.getImageData(0, 0, 32, 64).data, R = Array.from({ length: 4 }, () => AX.map(() => [0, 0, 0])), P = AX.map(() => 0);
      for (let j = 0; j < 16; j++) for (let i = 0; i < 32; i++) { const la = (0.5 - (j + 0.5) / 16) * Math.PI, lo = ((i + 0.5) / 32 - 0.5) * 2 * Math.PI, co = Math.cos(la), v = [co * Math.cos(lo), Math.sin(la), co * Math.sin(lo)]; AX.forEach((a, k) => { const w = Math.max(0, a[0] * v[0] + a[1] * v[1] + a[2] * v[2]) * co; if (!w) return; P[k] += w; for (let l = 0; l < 4; l++) for (let h = 0; h < 3; h++) R[l][k][h] += ouvrir(D[((l * 16 + j) * 32 + i) * 4 + h] / 255) * w; }); }
      places[n] = S(q); sondes[n] = R.map((L) => L.map((c_, k) => c_.map((v) => v / P[k])));
    } catch { /* une sonde de moins */ } })); if (sondes.some(Boolean)) break; } })();
  // la même teinte que dans le décor : les bleus et les violets prennent les couleurs de la manche
  const teinter = (c, A, B, kT) => { if (kT <= 0) return c; const l = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], b = Math.max(...c), s = b - Math.min(...c), w = kT * Math.min(1, s / Math.max(b, 1e-4) * 1.6), x = c[0] > c[2] * 0.75 ? A : B, y = Math.max(0.08, 0.2126 * x.r + 0.7152 * x.g + 0.0722 * x.b); return [x.r, x.g, x.b].map((v, i) => c[i] * (1 - w) + v * l / y * w); };
  return { pret, places,
    /** six couleurs au point p, avec les lumières du moment */
    lire(p, sortie, A, B) { let n = -1, d = 1e9; places.forEach((q, i) => { const e = (q.x - p.x) ** 2 + (q.z - p.z) ** 2; if (sondes[i] && e < d) { d = e; n = i; } }); if (n < 0) { sortie.forEach((v) => v.set(0.2, 0.2, 0.3)); return; } const U = decor.U, G = U.G.value, E = U.GE.value, m = U.murMoy.value, q = U.dalMoy.value, kT = decor.teinte.tK.value, R = sondes[n];
      for (let k = 0; k < 6; k++) { const b = teinter(R[1][k], A, B, kT), c = teinter(R[2][k], A, B, kT), a = R[0][k], e = R[3][k]; sortie[k].set(a[0] * G.x + b[0] * G.y + c[0] * G.z + e[0] * m.x * E.x + e[1] * q.x * E.y, a[1] * G.x + b[1] * G.y + c[1] * G.z + e[0] * m.y * E.x + e[1] * q.y * E.y, a[2] * G.x + b[2] * G.y + c[2] * G.z + e[0] * m.z * E.x + e[1] * q.z * E.y); } },
  };
}

export function creerFondLeger({ rendu, decor, amb, ecrans, foule, faisceaux, effets, arriere, avant, spots }) {
  const LI = THREE.LinearFilter, cible = (o = {}) => new THREE.WebGLRenderTarget(16, 9, Object.assign({ depthBuffer: false, generateMipmaps: false, minFilter: LI, magFilter: LI }, o)), HF = THREE.HalfFloatType;
  const hdr = cible({ type: HF, depthBuffer: true }), rais = cible({ type: HF }), halos = [0, 1, 2].map(() => cible({ type: HF })), fonds = [0, 1].map(() => ({ c: cible(), d: cible(), u: cible({ type: HF }), F: new THREE.Vector4(0, 0, 1, 1), vue: null, cle: '' }));
  const U = decor.U, X = decor.X, uF = { value: new THREE.Vector4(0, 0, 1, 1) }, uExpo = effets.U.expo, commun = { ...U, ...X, ...decor.teinte, F: uF, expo: uExpo, tailleMur: { value: new THREE.Vector2(1024, 413) }, tailleDal: { value: new THREE.Vector2(832, 952) } };
  const mDecor = decor.passe(DECOR(0), commun), mPupitres = decor.passe(DECOR(1), commun), mEcrans = decor.passe(ECRANS, commun), mR1 = decor.passe(REDUIRE(true), { t: { value: hdr.texture }, p: { value: new THREE.Vector2() }, tU: { value: null }, tMur: U.tMur, GE: U.GE }), mR2 = decor.passe(REDUIRE(false), { t: { value: null }, p: { value: new THREE.Vector2() } });
  const mFinir = decor.passe(FINIR, { t: { value: hdr.texture }, h0: { value: halos[0].texture }, h1: { value: halos[1].texture }, h2: { value: halos[2].texture }, rais: { value: rais.texture }, p2: { value: new THREE.Vector2() }, expo: uExpo, eclat: effets.U.eclat });
  const uMontre = { tF: { value: null }, tU: { value: null }, tMur: U.tMur, tDal: U.tDal, tBan: U.tBan, tZ: U.tZ, f: U.f, F: { value: new THREE.Vector4(0, 0, 1, 1) }, GE: U.GE, flash: effets.U.flash, pc: U.pc, pf: U.pf, temps: U.temps, expo: uExpo, vp: U.vp };
  const mMontre = decor.passe(MONTRER(false), uMontre), mMontreZ = decor.passe(MONTRER(true), uMontre, { depthTest: true, depthWrite: true, depthFunc: THREE.AlwaysDepth }), mPose = decor.passe(`${ENTREE} uniform sampler2D t; uniform vec4 f, F; uniform vec3 flash; void main(){ vec4 c = texture(t, (f.xy + u * f.zw - F.xy) / F.zw); if (c.a < .01) discard; sortie = vec4(c.rgb + flash, c.a); }`, { t: { value: null }, f: U.f, F: uMontre.F, flash: effets.U.flash }, { transparent: true, blending: THREE.NormalBlending });
  for (const m of [mMontre, mMontreZ, mPose]) m.leger = true;
  const qFond = decor.quad(mMontre, -1000), qDevant = decor.quad(mPose, 1000); arriere.add(qFond, qDevant); qFond.userData.leger = qDevant.userData.leger = true;
  const sFaisceaux = new THREE.Scene(); sFaisceaux.add(faisceaux.mesh); const cam2 = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 80);
  // l'ombre douce sous les pieds de ceux qui sont devant
  const oTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(0,0,0,.78)'); g.addColorStop(0.45, 'rgba(0,0,0,.45)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })(), plat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const pieds = new THREE.InstancedMesh(plat, new THREE.MeshBasicMaterial({ map: oTex, transparent: true, depthWrite: false, color: 0x000000 }), 10); pieds.material.leger = true; pieds.frustumCulled = false; pieds.renderOrder = -5; pieds.count = 0; avant.add(pieds); const mat4 = new THREE.Matrix4();

  let L = 0, H = 0, devant = 0, etapes = [], vueEnCours = null, fini = -1, cycles = 0, tCycle = 0, parTour = 1; const LUM = [lumiereVide(), lumiereVide()], amb6 = Array.from({ length: 6 }, () => V()), passer = (m, r) => decor.dessiner(m, r);
  /** les bandes d'une passe : l'image se calcule en plusieurs fois, sans à-coup */
  const bandes = (m, r, n) => Array.from({ length: n }, (_, i) => () => { const h = Math.ceil(r.height / n); r.scissorTest = true; r.scissor.set(0, i * h, r.width, h); passer(m, r); r.scissorTest = false; });
  /** la fenêtre du prochain fond : ce qu'on voit, ce qu'on va voir, et une petite marge */
  function fenetre(f, but, sortie) { const a = but ? [Math.min(f.x, but[0]), Math.min(f.y, but[1]), Math.max(f.x + f.z, but[0] + but[2]), Math.max(f.y + f.w, but[1] + but[3])] : [f.x, f.y, f.x + f.z, f.y + f.w], s = Math.min(1, Math.max(a[2] - a[0], a[3] - a[1]) + 0.014), x = Math.max(0, Math.min(1 - s, (a[0] + a[2] - s) / 2)), y = Math.max(0, Math.min(1 - s, (a[1] + a[3] - s) / 2)); return sortie.set(x, y, s, s); }
  function preparer(vue, cam, but, coupe) {
    const B = fonds[devant ^ 1], n = coupe ? 1 : 3; fenetre(U.f.value, but, B.F); vueEnCours = vue; const cle = vue + [B.F.x, B.F.y, B.F.z].map((v) => v.toFixed(4)).join(), vraie = new THREE.Vector4();
    const dans = (fn) => () => { vraie.copy(U.f.value); uF.value.copy(B.F); U.f.value.copy(B.F); U.taille.value.set(hdr.width, hdr.height); fn(); U.f.value.copy(vraie); U.taille.value.set(L, H); };
    cam2.position.copy(cam.position); cam2.quaternion.copy(cam.quaternion); cam2.fov = cam.fov; cam2.aspect = cam.aspect; cam2.near = cam.near; cam2.far = cam.far; cam2.setViewOffset(1600, 900, B.F.x * 1600, (1 - B.F.y - B.F.w) * 900, B.F.z * 1600, B.F.w * 900); cam2.updateMatrixWorld(true);
    const E = []; if (B.cle !== cle) E.push(dans(() => passer(mEcrans, B.u))); E.push(...bandes(mDecor, hdr, n).map(dans));
    if (foule.pret) { const peindre = (pres, vider) => dans(() => { foule.P.taille.value.set(hdr.width, hdr.height); foule.scene.visible = true; if (foule.scene.parent) foule.scene.removeFromParent(); const C = foule.scene.children, mem = C.map((o) => o.visible); C.forEach((o) => { if (foule.loins.includes(o) !== pres) o.visible = false; }); rendu.setRenderTarget(hdr); if (vider) rendu.clear(false, true, false); rendu.render(foule.scene, cam2); rendu.setRenderTarget(null); C.forEach((o, i) => { o.visible = mem[i]; }); }); E.push(peindre(false, true)); if (foule.loins.some((o) => o.visible)) E.push(peindre(true, false)); }
    E.push(dans(() => { faisceaux.U.taille.value.set(rais.width, rais.height); faisceaux.mesh.visible = true; rendu.setRenderTarget(rais); rendu.setClearColor(0, 0); rendu.clear(); rendu.render(sFaisceaux, cam2); rendu.setRenderTarget(null); mR1.uniforms.tU.value = B.u.texture; mR1.uniforms.p.value.set(1 / hdr.width, 1 / hdr.height); passer(mR1, halos[0]); for (const i of [1, 2]) { mR2.uniforms.t.value = halos[i - 1].texture; mR2.uniforms.p.value.set(0.5 / halos[i - 1].width, 0.5 / halos[i - 1].height); passer(mR2, halos[i]); } mFinir.uniforms.p2.value.set(0.75 / halos[2].width, 0.75 / halos[2].height); }));
    E.push(...bandes(mFinir, B.c, coupe ? 1 : 2), dans(() => { rendu.setRenderTarget(B.d); rendu.setClearColor(0, 0); rendu.clear(); rendu.setRenderTarget(null); passer(mPupitres, B.d); }), () => { B.vue = vue; B.cle = cle; devant ^= 1; cycles++; vueEnCours = null; fini = tCycle; }); return E;
  }
  return {
    LUM, fonds, hdr, get cycles() { return cycles; }, pieds,
    taille(l, h, lf = l, hf = h) { L = l; H = h; if (hdr.width === lf && hdr.height === hf) return; hdr.setSize(lf, hf); for (const f of fonds) { f.c.setSize(lf, hf); f.d.setSize(lf, hf); f.u.setSize(lf, hf); f.vue = null; f.cle = ''; } rais.setSize(Math.max(2, Math.ceil(lf / 3.5)), Math.max(2, Math.ceil(hf / 3.5))); halos.forEach((x, i) => x.setSize(Math.max(2, lf >> (i + 2)), Math.max(2, hf >> (i + 2)))); etapes = []; vueEnCours = null; },
    /** fait avancer le fond d'une étape ; à une coupe de plan, tout d'un coup. Rend vrai si la vue demandée est à l'écran. `but` : le cadrage vers lequel la caméra va */
    avancer(vue, cam, but, t, effort = 1) {
      tCycle = t; const A = fonds[devant]; if (!decor.courante) return false;
      // la caméra part vers un endroit que le fond ne couvre pas : on le refait tout de suite, assez large pour tout le trajet
      const loin = (F) => but && (but[0] < F.x - 0.012 || but[1] < F.y - 0.012 || but[0] + but[2] > F.x + F.z + 0.012 || but[1] + but[3] > F.y + F.w + 0.012);
      if (A.vue !== vue || loin(A.F)) { if (vueEnCours !== vue || etapes.coupe !== true) { etapes = preparer(vue, cam, but, true); etapes.coupe = true; } while (etapes.length) etapes.shift()(); }
      else { if (!etapes.length || vueEnCours !== vue) { etapes = preparer(vue, cam, but, false); parTour = Math.max(1, effort); } for (let i = 0; i < parTour && etapes.length; i++) etapes.shift()(); }
      const M = fonds[devant]; uMontre.tF.value = M.c.texture; uMontre.tU.value = M.u.texture; uMontre.F.value.copy(M.F); mPose.uniforms.t.value = M.d.texture; return true;
    },
    oublier() { for (const f of fonds) { f.vue = null; f.cle = ''; } etapes = []; vueEnCours = null; },
    /** l'image : `cache` quand quelque chose peut passer derrière le décor (une entrée, la soucoupe) */
    dessiner(cam, { cache = false, gens = [] } = {}) {
      qFond.material = cache ? mMontreZ : mMontre; let n = 0; for (const p of gens) if (n < 10) { mat4.makeScale(p.r || 0.95, 1, (p.r || 0.95) * 0.8); mat4.setPosition(p.x, p.y + 0.006, p.z); pieds.setMatrixAt(n++, mat4); } pieds.count = n; pieds.visible = n > 0; if (n) pieds.instanceMatrix.needsUpdate = true;
      adopter(arriere, LUM[0]); adopter(avant, LUM[1]); rendu.setRenderTarget(null); rendu.setClearColor(0, 1); rendu.clear(); rendu.render(arriere, cam); rendu.render(avant, cam);
    },
    /** la lumière de quelqu'un : monde 0 = derrière les pupitres, 1 = devant */
    eclairer(monde, p, lumiere, sondes) { sondes.lire(p, amb6, amb.A, amb.B); resumer(spots[monde], p, amb6, lumiere); lumiere.uExpo.value = uExpo.value * 1.1; },
    regler(l, h) { commun.tailleMur.value.set(l, h); },
    ecrans,
  };
}
