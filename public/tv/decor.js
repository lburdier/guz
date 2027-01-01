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
// pour déplacer le décor avec la caméra, la profondeur des contours est élargie de deux points : le bord d'un objet bouge d'un seul bloc, sans se denteler
float profBord(vec2 q){ return 1. / max(texture(tZ, q).g, .0167); }
vec2 glisser(vec2 s, float z){ return .5 + .5 * ((2. * s - 1.) * (z - de.z) + de.xy / ta) / z; }
// au bord d'un objet, le calcul hésite entre l'objet et ce qu'il y a derrière : l'objet gagne s'il est vraiment là, sinon c'est le fond
vec2 replacer(vec2 s){ if (dot(de, de) <= 1e-9) return s; float z = profBord(s), n = 99., l = 0.; vec2 q = glisser(s, z); for (int i = 0; i < 4; i++) { z = profBord(q); q = glisser(s, z); if (i > 0) { n = min(n, z); l = max(l, z); } }
  if (l > n * 1.06) { vec2 p = glisser(s, n), r = glisser(s, l); q = profBord(p) < mix(n, l, .35) || profBord(r) < mix(n, l, .65) ? p : r; } return q; }
vec3 lin(vec3 c){ return pow(max(c, 0.), vec3(2.2)); }
float ombre(sampler2DShadow t, mat4 M, vec3 P, float r){ vec4 k = M * vec4(P, 1.); if (k.w <= 0.) return 1.; k.xyz /= k.w; if (k.z > 1. || k.x < 0. || k.y < 0. || k.x > 1. || k.y > 1.) return 1.; k.z -= .0016; float s = 0.; for (int i = 0; i < 20; i++) { float a = float(i) * 2.39996, e = sqrt((float(19 - i) + .5) / 20.) * r; s += texture(t, vec3(k.xy + vec2(cos(a), sin(a)) * e, k.z)); if (i == 5 && (s < .001 || s > 5.999)) return s / 6.; } return s / 20.; }
// une vue plus fine que l'écran se lit en quatre points, pour qu'elle ne scintille pas ; une vue plus grosse se lit en courbe, pour qu'elle reste nette
#ifdef SIMPLE
vec4 lire(sampler2D x, vec2 q){ return texture(x, q); }
#else
vec4 lire(sampler2D x, vec2 q){ float finesse = float(textureSize(x, 0).x) * f.z / taille.x; if (finesse > 1.12) { vec2 e = f.zw / taille * .25; return (texture(x, q + e) + texture(x, q - e) + texture(x, q + vec2(e.x, -e.y)) + texture(x, q + vec2(-e.x, e.y))) * .25; }
  if (finesse > .92) return texture(x, q); vec2 n = vec2(textureSize(x, 0)), p = q * n - .5, i = floor(p), w = p - i; vec2 a = w * (-.5 + w * (1. - .5 * w)), b = 1. + w * w * (-2.5 + 1.5 * w), c = w * (.5 + w * (2. - 1.5 * w)), d = w * w * (-.5 + .5 * w), m = b + c, h = (i + .5 + c / m) / n, g = (i - .5) / n, k = (i + 2.5) / n;
  vec4 s = texture(x, h) * m.x * m.y + texture(x, vec2(h.x, g.y)) * m.x * a.y + texture(x, vec2(h.x, k.y)) * m.x * d.y + texture(x, vec2(g.x, h.y)) * a.x * m.y + texture(x, vec2(k.x, h.y)) * d.x * m.y; return clamp(s / (m.x * m.y + m.x * a.y + m.x * d.y + a.x * m.y + d.x * m.y), 0., 1.); }
#endif
void main(){
  vec2 s = f.xy + u * f.zw, q = replacer(s), px = max(1. / vec2(textureSize(tM, 0)), f.zw / taille * .75); vec4 m = lire(tM, q); float a = 1.;
  // au bord des pupitres, la couleur se prend un peu plus à l'intérieur ; sur un pied de micro, là où il est le plus plein
  if (couche == 1) { if (m.b < .012) discard; a = smoothstep(.0, 1., m.b * 1.06 - .03); if (a < .97) { vec2 g = vec2(texture(tM, q + vec2(px.x, 0.)).b - texture(tM, q - vec2(px.x, 0.)).b, texture(tM, q + vec2(0., px.y)).b - texture(tM, q - vec2(0., px.y)).b); float l = length(g), w = texture(tM, q).b; if (l > .02) { vec2 o = q; g *= px / l; for (int i = 1; i <= 4; i++) { vec2 v = o + g * float(i) * .6; float k = texture(tM, v).b; if (k > w + .01) { w = k; q = v; } } } m = texture(tM, q); } }
  float z = prof(q); vec3 d = pf + pr * (2. * q.x - 1.) * ta.x + pu * (2. * q.y - 1.) * ta.y, P = pc + d * z, N = normalize(texture(tN, q).rgb * 2. - 1.); vec3 o_ = st(pc), d_ = st(d), Q = st(P), n = normalize(d);
  N = vec3(-N.y, N.z, -N.x);                                                              // du repère du décor à celui de la 3D
  vec3 A = ouvrir(lire(tA, q).rgb), B = teinterFort(ouvrir(lire(tB, q).rgb)), C = teinterFort(ouvrir(lire(tC, q).rgb)), eb = texture(tE, q).rgb; vec2 e = ouvrir(vec3(eb.rg, 0.)).rg; vec3 alb = lin(texture(tK, q).rgb);
  bool sol = N.y > .90 && P.y < .25;
  // les ampoules des guirlandes scintillent, chacune à son rythme
  float am = eb.b; if (am > .02) { float h = hacher(floor(P.xz * 14.) + floor(P.y * 14.) * 17.); A *= mix(1., .55 + .75 * pow(.5 + .5 * sin(temps * (1.6 + 3.5 * h) + h * 60.), 2.) + G.w, am); }
  // les personnages font de l'ombre : on retire la part de chaque projecteur de face qu'ils arrêtent
  if (oK.x + oK.y + oK.z + oK.w > 0.) { float t = 1e-4, w[6]; for (int i = 0; i < 6; i++) { vec3 L = fP[i] - P; float r2 = dot(L, L); L /= sqrt(r2); float c = smoothstep(.9563, .978, dot(-L, fD[i])); w[i] = c / r2 * fC[i].x * (sol ? 1. : max(dot(N, L), 0.) + .04); t += w[i]; }
    float k = 0.; if (oK.x > 0.) k += w[int(oI.x)] * (1. - ombre(o0, oM[0], P, .0032)) * oK.x; if (oK.y > 0.) k += w[int(oI.y)] * (1. - ombre(o1, oM[1], P, .0032)) * oK.y; if (oK.z > 0.) k += w[int(oI.z)] * (1. - ombre(o2, oM[2], P, .0032)) * oK.z; if (oK.w > 0.) k += w[int(oI.w)] * (1. - ombre(o3, oM[3], P, .0032)) * oK.w;
    A *= 1. - min(.94, k / t) * (sol ? .75 : .95); }
  float mat = 1. - .975 * max(m.r, m.g); vec3 col = (A * G.x + B * G.y + C * G.z) * mat;                   // un écran allumé est noir mat : la salle ne s'y reflète presque pas
  // la lumière du grand mur et des écrans, telle qu'elle est en ce moment
  vec3 cm = murMoy; if (sol && e.r > .003) { vec3 k = toucherMur(Q, vec3(d_.xy, -d_.z)); if (k.z > 0.) { float w = smoothstep(-.06, .04, k.x) * smoothstep(1.06, .96, k.x) * smoothstep(-.10, .02, k.y) * smoothstep(1.08, .96, k.y); cm = mix(cm, lin(textureLod(tMur, clamp(k.xy, .01, .99), 3.2).rgb) * 1.6, w); } }
  col += (e.r * cm * GE.x + e.g * dalMoy * GE.y) * mat;
  if (m.r > .004) { vec3 k = toucherMur(o_, d_); col += m.r * lin(texture(tMur, clamp(k.xy, .001, .999), -.6).rgb) * 1.6 * GE.x; }
  // quel écran ce rayon touche-t-il ? on le calcule : la profondeur tremble au bord des objets, et les lettres trembleraient avec elle
  if (m.g > .004) {
    int sorte = 0; vec2 v = vec2(0.), co = o_.xy - vec2(2.4, 0.); float cout = 1e6, lim = z - .45, a_ = dot(d_.xy, d_.xy), b_ = dot(co, d_.xy), c_ = dot(co, co);
    for (int i = 0; i < 2; i++) { float s_ = i == 0 ? 1. : -1.; vec3 k = toucherDalle(o_, d_, s_); float g_ = k.z >= lim ? k.z : 1e3 + lim - k.z; if (k.z > 0. && g_ < cout && abs(k.x - .5) < .53 && abs(k.y - .5) < .54) { cout = g_; sorte = 1; v = vec2(clamp(k.x, .002, .998), clamp(k.y, .002, .998) * .5 + (s_ > 0. ? .5 : 0.)); }
      k = toucherGeant(o_, d_, s_); g_ = k.z >= lim ? k.z : 1e3 + lim - k.z; if (k.z > 0. && g_ < cout && abs(k.x - .5) < .53 && abs(k.y - .5) < .54) { cout = g_; sorte = 2; v = vec2(.5 + (clamp(k.x, .002, .998) - .5) * .717, clamp(k.y, .002, .998)); } }
    // les bandeaux : l'anneau du plafond (dedans, dehors) et les deux rangs de tribunes. La couture du texte est toujours du côté qu'on ne voit pas
    for (int i = 0; i < 4; i++) { float R = i == 0 ? 5.10 : i == 1 ? 5.25 : i == 2 ? 13.328 : 16.728, k = b_ * b_ - a_ * (c_ - R * R); if (k < 0.) continue; float t = (-b_ + (i == 1 ? -1. : 1.) * sqrt(k)) / a_, g_ = t >= lim ? t : 1e3 + lim - t; if (t <= 0. || g_ >= cout) continue;
      vec3 p = o_ + d_ * t; float h = i < 2 ? (p.z - 7.95) / .8 : (p.z - .30) / .68; if (abs(h - .5) > .56) continue; vec2 w = p.xy - vec2(2.4, 0.); cout = g_; sorte = 3; v = vec2((i == 1 ? atan(-w.y, -w.x) : -atan(w.y, w.x)) * (i < 2 ? 5.1 / 12.8 : R / 10.88) - temps * .045, clamp(h, .02, .98)); }
    if (sorte == 1) col += m.g * lin(texture(tDal, v, -.6).rgb) * 1.9 * GE.y; else if (sorte == 2) col += m.g * lin(texture(tMur, v, -.6).rgb) * 1.6 * GE.x; else if (sorte == 3) col += m.g * lin(texture(tBan, v).rgb) * 2.2 * GE.y;
  }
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
  const LARGE = { haute: 0, moyenne: 1440, basse: 960, tele: 1280 }[qualite], GARDE = { haute: 15, moyenne: 16, basse: 20, tele: 4 }[qualite] || 16, dossiers = saison === 'noel' ? ['/plateau2/noel/', '/plateau2/'] : ['/plateau2/', '/plateau2/noel/'];
  const noire = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); noire.needsUpdate = true;
  const sommet = 'out vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }', passe = (frag, uniforms, o = {}) => new THREE.ShaderMaterial(Object.assign({ glslVersion: THREE.GLSL3, vertexShader: sommet, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false }, o));
  const ecran = new THREE.Mesh(carre), scene = new THREE.Scene(); ecran.frustumCulled = false; scene.add(ecran);
  const dessiner = (mat, cible) => { ecran.material = mat; const c = rendu.getRenderTarget(); if (cible !== undefined) rendu.setRenderTarget(cible); rendu.render(scene, plein); if (cible !== undefined) rendu.setRenderTarget(c); };

  // ------------------------------------------------------------------ chargement des vues
  // la profondeur est tirée d'un seul rayon par point : au bord des objets elle est dentelée. On la lisse le long du contour, sans mélanger l'objet et le fond, puis on l'élargit de deux points
  const mLisse = passe('precision highp float; precision highp sampler2D; uniform sampler2D t; in vec2 u; out vec4 c; float l(ivec2 p){ vec2 x = texelFetch(t, clamp(p, ivec2(0), textureSize(t, 0) - 1), 0).rg; float k = (x.r * 65280. + x.g * 255.) / 65535.; return k * k * (2. - 1. / 60.) + 1. / 60.; } void main(){ ivec2 p = ivec2(gl_FragCoord.xy); float a = l(p), n = a, m = a; for (int i = -2; i <= 2; i++) for (int j = -2; j <= 2; j++) { float v = l(p + ivec2(i, j)); n = min(n, v); m = max(m, v); } if (m > n * 1.10) { float s = sqrt(n * m); vec4 k = vec4(0.); for (int i = -3; i <= 3; i++) for (int j = -3; j <= 3; j++) { float v = l(p + ivec2(i, j)), w = exp(-float(i * i + j * j) / 4.5); k += v > s ? vec4(w, w * v, 0., 0.) : vec4(0., 0., w, w * v); } a = mix(k.w / max(k.z, 1e-5), k.y / max(k.x, 1e-5), smoothstep(.36, .64, k.x / (k.x + k.z))); } c = vec4(a, a, 0., 1.); }', { t: { value: null } });
  const mProf = passe('precision highp float; precision highp sampler2D; uniform sampler2D t; in vec2 u; out vec4 c; float l(ivec2 p){ return texelFetch(t, clamp(p, ivec2(0), textureSize(t, 0) - 1), 0).r; } void main(){ ivec2 p = ivec2(gl_FragCoord.xy); float a = l(p), m = a; for (int i = -2; i <= 2; i++) for (int j = -2; j <= 2; j++) m = max(m, l(p + ivec2(i, j))); c = vec4(a, m, 0., 1.); }', { t: { value: null } });
  // trois essais par image : un réseau occupé ou une mémoire pleine, ça passe souvent la fois d'après
  async function lireImage(u, large) {
    for (let i = 0; i < 3; i++) {
      try { const r = await fetch(u); if (r.status === 404) return null; if (!r.ok) throw new Error(u); return await createImageBitmap(await r.blob(), Object.assign({ premultiplyAlpha: 'none', colorSpaceConversion: 'none', imageOrientation: 'flipY' }, large ? { resizeWidth: large, resizeHeight: Math.round(large * 9 / 16), resizeQuality: 'medium' } : {})); }
      catch { await new Promise((ok) => setTimeout(ok, 250 + 450 * i)); }
    } return null;
  }
  const texture = (im, o = {}) => { const t = new THREE.Texture(im); Object.assign(t, { flipY: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, colorSpace: THREE.NoColorSpace }, o); t.needsUpdate = true; return t; };
  const vues = new Map(); let horloge = 0;
  // l'appli de la télé range les trois lumières et les couleurs de chaque vue (a, b, c, k) en blocs que la carte graphique lit tels quels : huit fois moins de mémoire, et rien à décompresser
  const BLOCS = qualite === 'tele' && !!rendu.getContext().getExtension('WEBGL_compressed_texture_etc'); let garde = GARDE;
  async function lireBlocs(u) { for (let i = 0; i < 3; i++) { try { const r = await fetch(u); if (r.status === 404) return null; if (!r.ok) throw new Error(u); return new Uint8Array(await r.arrayBuffer()); } catch { await new Promise((ok) => setTimeout(ok, 250 + 450 * i)); } } return null; }
  const bloc = (data, l, h) => { const t = new THREE.CompressedTexture([{ data, width: l, height: h }], l, h, THREE.RGB_ETC2_Format); Object.assign(t, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, colorSpace: THREE.NoColorSpace }); t.needsUpdate = true; return t; };
  async function charger(nom, d) {
    const o = BLOCS ? await lireBlocs(`${d}${nom}.etc`) : null, noms = o ? ['m', 'e', 'n', 'd'] : ['a', 'b', 'c', 'm', 'e', 'n', 'k', 'd'], l = await Promise.all(noms.map((x) => lireImage(`${d}${nom}_${x}.webp`, 'abcm'.includes(x) ? LARGE : qualite === 'tele' && x !== 'd' ? 640 : 0))); if (l.some((x) => !x)) return null; const prof = l[l.length - 1];
    const T = {}; noms.slice(0, -1).forEach((x, i) => { T[x] = texture(l[i], o && x === 'm' ? { format: THREE.RGBFormat, internalFormat: 'RGB565' } : {}); }); const p = texture(prof, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    if (o) { let k = 0; for (const [x, w, h] of [['a', 1280, 720], ['b', 1280, 720], ['c', 1280, 720], ['k', 640, 360]]) { T[x] = bloc(o.subarray(k, k + w * h / 2), w, h); k += w * h / 2; } garde = 12; }
    const cible = () => new THREE.WebGLRenderTarget(prof.width, prof.height, { type: THREE.HalfFloatType, format: THREE.RGFormat, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }), lisse = cible(); T.z = cible();
    mLisse.uniforms.t.value = p; dessiner(mLisse, lisse); mProf.uniforms.t.value = lisse.texture; dessiner(mProf, T.z); p.dispose(); lisse.dispose();
    for (const x of ['a', 'b', 'c', 'm', 'e', 'n', 'k']) { rendu.initTexture(T[x]); if (T[x].isCompressedTexture) T[x].mipmaps = []; await new Promise((r) => setTimeout(r, 8)); } l.forEach((x) => x.close && x.close()); return T;            // une texture à la fois, pour ne jamais bloquer une image
  }
  function vue(nom) {
    let v = vues.get(nom); if (!v) { v = { nom, T: null, pret: null, vu: 0 }; vues.set(nom, v); }
    v.vu = ++horloge;
    if (!v.T && !v.pret) v.pret = (async () => { for (const d of dossiers) { const T = await charger(nom, d); if (T) { v.T = T; break; } } if (v.T) v.echecs = 0; else { v.vide = true; v.echecs = (v.echecs || 0) + 1; if (v.echecs < 6) setTimeout(() => { v.pret = null; }, 900 * v.echecs); } menage(); return v; })();      // ratée : on retente un peu plus tard, au lieu de rester dans le noir
    return v;
  }
  function menage() { const L = [...vues.values()].filter((v) => v.T).sort((a, b) => b.vu - a.vu); for (const v of L.slice(garde)) { for (const x of Object.values(v.T)) x.dispose(); v.T = null; v.pret = null; } }

  // ------------------------------------------------------------------ le mélange
  const tab = (n, f) => Array.from({ length: n }, f), U = { f: { value: new THREE.Vector4(0, 0, 1, 1) }, pc: { value: V(0, 0, 0) }, pr: { value: V(1, 0, 0) }, pu: { value: V(0, 1, 0) }, pf: { value: V(0, 0, -1) }, de: { value: V(0, 0, 0) }, ta: { value: new THREE.Vector2(1, 1) }, taille: { value: new THREE.Vector2(1, 1) }, vp: { value: new THREE.Matrix4() }, couche: { value: 0 }, temps: { value: 0 }, kRef: { value: 0 },
    G: { value: new THREE.Vector4(1, 1, 1, 0) }, GE: { value: new THREE.Vector2(1, 1) }, murMoy: { value: V(0.4, 0.3, 0.9) }, dalMoy: { value: V(0.3, 0.3, 0.9) }, banA: { value: V(1, 1, 1) }, banB: { value: V(1, 1, 1) }, fP: { value: tab(6, () => V(0, 9, 0)) }, fD: { value: tab(6, () => V(0, -1, 0)) }, fC: { value: tab(6, () => V(0, 0, 0)) }, oM: { value: tab(4, () => new THREE.Matrix4()) }, oI: { value: new THREE.Vector4() }, oK: { value: new THREE.Vector4() }, o0: { value: null }, o1: { value: null }, o2: { value: null }, o3: { value: null }, pied: { value: tab(8, () => new THREE.Vector4()) },
    vP: { value: tab(5, () => new THREE.Vector4()) }, vD: { value: tab(5, () => new THREE.Vector4(0, -1, 0, -1)) }, vC: { value: tab(5, () => V(0, 0, 0)) }, fais: { value: tab(24, () => new THREE.Vector2(99, 99)) }, faisC: { value: tab(24, () => V(0, 0, 0)) }, kFais: { value: 0 }, tMur: { value: noire }, tDal: { value: noire }, tBan: { value: noire }, tRef: { value: noire }, tA: { value: noire }, tB: { value: noire }, tC: { value: noire }, tE: { value: noire }, tM: { value: noire }, tN: { value: noire }, tK: { value: noire }, tZ: { value: noire }, tA_: { value: null }, tB_: { value: null }, tK_: { value: null } };
  const teinte = { tA: { value: V(1, 1, 1) }, tB: { value: V(1, 1, 1) }, tK: { value: 0 } };
  // les noms tA, tB et tK servent déjà aux couleurs de l'ambiance : les textures prennent d'autres noms dans le programme
  const frag = (qualite === 'basse' || qualite === 'tele' ? '#define SIMPLE\n' : '') + FOND.replace('uniform sampler2D tA, tB, tC, tE, tM, tN, tK, tZ,', 'uniform sampler2D xA, xB, tC, tE, tM, tN, xK, tZ,').replace('lire(tA, q)', 'lire(xA, q)').replace('lire(tB, q)', 'lire(xB, q)').replace('texture(tK, q)', 'texture(xK, q)');
  const X = { xA: { value: noire }, xB: { value: noire }, xK: { value: noire } }; for (const k of ['tA', 'tB', 'tK', 'tA_', 'tB_', 'tK_']) delete U[k];
  const tous = { ...U, ...X, ...teinte }, mFond = passe(frag, { ...tous, couche: { value: 0 } }, { depthTest: true, depthWrite: true, depthFunc: THREE.AlwaysDepth }), mDevant = passe(frag, { ...tous, couche: { value: 1 } }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  let courante = null, cam = null;
  const quad = (m, ordre) => { const q = new THREE.Mesh(carre, m); q.frustumCulled = false; q.renderOrder = ordre; q.castShadow = q.receiveShadow = false; return q; };
  const attente = []; let enAvance = false;
  const api = {
    /** la télé charge les vues suivantes pendant les temps calmes, une par une, tant qu'il reste de la place : les changements de plan n'attendent plus */
    async avance(noms) { if (!BLOCS) return; for (const n of noms) if (!attente.includes(n)) attente.push(n); if (enAvance) return; enAvance = true; while (attente.length) { const n = attente.shift(), v = vues.get(n); if (v && (v.T || v.pret)) continue; if ([...vues.values()].filter((x) => x.T).length >= garde) break; const w = vue(n); w.vu = 0.5; await w.pret; await new Promise((r) => setTimeout(r, 350)); } attente.length = 0; enAvance = false; },
    U, X, teinte, vue, vues, dessiner, plein, noire, sommet, passe, menage,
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
