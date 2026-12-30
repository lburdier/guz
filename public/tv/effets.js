// GUZ — l'image finale. Le plateau est calculé en pleine lumière (HDR) ; ici on ajoute ce que ferait une vraie caméra :
// halo des lampes, traînées d'objectif, coins plus sombres, grain ; puis la même courbe de couleurs que le rendu du décor (AgX de Blender).
import * as THREE from '/vendor/three.min.js';

export function creerEffets(rendu, { qualite }) {
  const plein = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene = new THREE.Scene(), carre = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); carre.frustumCulled = false; scene.add(carre);
  const V2 = () => new THREE.Vector2(), sommet = 'out vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }', tete = 'precision highp float; precision highp sampler2D; precision highp sampler3D; in vec2 u; out vec4 c_; float sa(float v){ return isnan(v) || isinf(v) ? 0. : clamp(v, 0., 64.); } vec3 sain(vec3 v){ return vec3(sa(v.r), sa(v.g), sa(v.b)); }';
  const passe = (uniforms, frag, o = {}) => new THREE.ShaderMaterial(Object.assign({ glslVersion: THREE.GLSL3, uniforms, vertexShader: sommet, fragmentShader: tete + frag, depthTest: false, depthWrite: false, toneMapped: false }, o));
  const cible = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false });
  const NIV = qualite === 'basse' ? 3 : 5, bas = Array.from({ length: NIV }, cible), haut = Array.from({ length: NIV }, cible), trainee = [cible(), cible()]; let L = 0, H = 0;
  // la courbe de couleurs de Blender, en cube de 40
  const N = 40, cube = new THREE.Data3DTexture(new Uint16Array(N * N * N * 4), N, N, N); Object.assign(cube, { format: THREE.RGBAFormat, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, unpackAlignment: 1 }); let pret = 0;
  fetch('/plateau2/agx.bin').then((r) => r.arrayBuffer()).then((b) => { cube.image.data = new Uint16Array(b); cube.needsUpdate = true; pret = 1; }).catch(() => {});
  // 1. réduire en gardant la douceur (et sans que trois pixels très vifs fassent clignoter le halo)
  const mBas = passe({ t: { value: null }, p: { value: V2() }, premier: { value: 0 } }, `uniform sampler2D t; uniform vec2 p; uniform int premier; vec3 l(float x, float y){ vec3 v = texture(t, u + vec2(x, y) * p).rgb; return premier == 1 ? sain(v) : v; } float k(vec3 c){ return premier == 1 ? 1. / (1. + max(c.r, max(c.g, c.b))) : 1.; }
    void main(){ vec3 a = l(-2., 2.), b = l(0., 2.), c = l(2., 2.), d = l(-2., 0.), e = l(0., 0.), f = l(2., 0.), g = l(-2., -2.), h = l(0., -2.), i = l(2., -2.), j = l(-1., 1.), m = l(1., 1.), n = l(-1., -1.), o = l(1., -1.);
      vec3 A = (j + m + n + o) * .25, B = (a + b + d + e) * .25, C = (b + c + e + f) * .25, D = (d + e + g + h) * .25, E = (e + f + h + i) * .25; float x = k(A) * .5, y = k(B) * .125, z = k(C) * .125, w = k(D) * .125, v = k(E) * .125; vec3 r = (A * x + B * y + C * z + D * w + E * v) / (x + y + z + w + v);
      if (premier == 1) { float m_ = max(r.r, max(r.g, r.b)); r *= smoothstep(.12, 1.1, m_) * .9 + .1; r = min(r, vec3(14.)); } c_ = vec4(r, 1.); }`);
  // 2. remonter en étalant
  const mHaut = passe({ t: { value: null }, b: { value: null }, p: { value: V2() }, k: { value: 1 } }, `uniform sampler2D t, b; uniform vec2 p; uniform float k; void main(){ vec3 s = texture(t, u).rgb * 4.; s += (texture(t, u + vec2(p.x, 0.)).rgb + texture(t, u - vec2(p.x, 0.)).rgb + texture(t, u + vec2(0., p.y)).rgb + texture(t, u - vec2(0., p.y)).rgb) * 2.; s += texture(t, u + p).rgb + texture(t, u - p).rgb + texture(t, u + vec2(p.x, -p.y)).rgb + texture(t, u + vec2(-p.x, p.y)).rgb; c_ = vec4(texture(b, u).rgb + s / 16. * k, 1.); }`);
  const mTrainee = passe({ t: { value: null }, d: { value: 0 }, s: { value: 0 } }, `uniform sampler2D t; uniform float d, s; void main(){ vec3 c = vec3(0.); float n = 0.; for (int i = -8; i <= 8; i++) { float k = float(i), w = exp(-k * k * .035); vec3 x = texture(t, u + vec2(k * d, 0.)).rgb; float m = max(x.r, max(x.g, x.b)); c += x * w * mix(1., smoothstep(1.6, 4.5, m), s); n += w; } c_ = vec4(c / n, 1.); }`);
  // 3. l'image finale
  const mFin = passe({ t: { value: null }, h: { value: haut[0].texture }, tr: { value: trainee[0].texture }, cube: { value: cube }, px: { value: V2() }, temps: { value: 0 }, eclat: { value: 0 }, expo: { value: 1 }, voile: { value: 0 }, teinte: { value: new THREE.Vector3(0.5, 0.7, 1) }, flash: { value: new THREE.Vector3() }, doux: { value: qualite === 'basse' ? 0 : 1 }, ok: { value: 0 } }, `
    uniform sampler2D t, h, tr; uniform sampler3D cube; uniform vec2 px; uniform float temps, eclat, expo, doux, voile, ok; uniform vec3 teinte, flash;
    float al(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    vec3 courbe(vec3 c){ vec3 x = clamp((log2(max(c, vec3(1e-5))) + 10.) / 16.5, 0., 1.); return texture(cube, x * (39. / 40.) + .5 / 40.).rgb; }
    void main(){
      vec2 c = u - .5; float r2 = dot(c * vec2(1., .8), c * vec2(1., .8)); vec2 f = c * r2 * .006 * doux;
      vec3 o = sain(vec3(texture(t, u - f).r, texture(t, u).g, texture(t, u + f).b));
      if (doux > 0.) { vec3 n = sain(texture(t, u + vec2(px.x, 0.)).rgb + texture(t, u - vec2(px.x, 0.)).rgb + texture(t, u + vec2(0., px.y)).rgb + texture(t, u - vec2(0., px.y)).rgb) * .25; o = max(o + clamp(o - n, -.25 * o - .02, .25 * o + .02) * .45, 0.); }
      vec3 b = texture(h, u).rgb; o = o * (1. - .02 * doux) + b * (.060 + .05 * eclat) + b * b / (1. + b) * vec3(.018, .006, .004);        // halo, avec un soupçon de rouge autour des lampes
      if (doux > 0.) o += texture(tr, u).rgb * mix(vec3(1.), teinte, .65) * (.10 + eclat * .35);
      o = o * expo * (1. - .58 * smoothstep(.10, .60, r2)) + flash; vec3 s = ok > 0. ? courbe(o) : pow(o / (1. + o), vec3(.4545)); float y = dot(s, vec3(.3, .55, .15));
      s += (al(gl_FragCoord.xy + fract(temps * 7.13) * 511.) + al(gl_FragCoord.xy * 1.31 + fract(temps * 5.7) * 337.) - 1.) * mix(.024, .008, smoothstep(.1, .8, y));
      s = mix(s, s * vec3(.97, .99, 1.04), (1. - smoothstep(0., .35, y)) * .5); s = mix(s, s * vec3(1.015, 1.003, .975), smoothstep(.45, .95, y) * .6); c_ = vec4(s * (1. - voile), 1.); }`);
  const rendre = (m, r) => { carre.material = m; rendu.setRenderTarget(r); rendu.render(scene, plein); };
  let force = 0; const flash = new THREE.Vector3();
  return {
    U: mFin.uniforms, _: { bas, haut, trainee }, coup(v) { force = Math.max(force, v); }, flash(r, v, b) { flash.set(r, v, b); },
    appliquer(source, w, h, t, dt, teinte) {
      if (w !== L || h !== H) { L = w; H = h; for (let i = 0; i < NIV; i++) { const d = 2 << i, x = Math.max(2, Math.ceil(w / d)), y = Math.max(2, Math.ceil(h / d)); bas[i].setSize(x, y); haut[i].setSize(x, y); } trainee.forEach((x) => x.setSize(Math.max(2, Math.ceil(w / 8)), Math.max(2, Math.ceil(h / 8)))); mFin.uniforms.px.value.set(1 / w, 1 / h); }
      let s = source; for (let i = 0; i < NIV; i++) { mBas.uniforms.t.value = s; mBas.uniforms.p.value.set(1 / (i ? bas[i - 1].width : w), 1 / (i ? bas[i - 1].height : h)); mBas.uniforms.premier.value = i ? 0 : 1; rendre(mBas, bas[i]); s = bas[i].texture; }
      for (let i = NIV - 1; i >= 0; i--) { const d = i === NIV - 1; mHaut.uniforms.t.value = d ? bas[i].texture : haut[i + 1].texture; mHaut.uniforms.b.value = d ? bas[i].texture : bas[i].texture; mHaut.uniforms.k.value = d ? 0 : 1.05; mHaut.uniforms.p.value.set(1 / (d ? bas[i] : haut[i + 1]).width, 1 / (d ? bas[i] : haut[i + 1]).height); rendre(mHaut, haut[i]); }
      if (qualite !== 'basse') { mTrainee.uniforms.t.value = bas[2].texture; mTrainee.uniforms.s.value = 1; mTrainee.uniforms.d.value = 1.3 / trainee[0].width; rendre(mTrainee, trainee[1]); mTrainee.uniforms.s.value = 0; mTrainee.uniforms.t.value = trainee[1].texture; mTrainee.uniforms.d.value = 5.2 / trainee[0].width; rendre(mTrainee, trainee[0]); }
      force = Math.max(0, force - dt * 1.6); flash.multiplyScalar(Math.exp(-dt * 7)); const U = mFin.uniforms; U.t.value = source; U.temps.value = t % 97; U.eclat.value = force; U.flash.value.copy(flash); U.ok.value = pret; if (teinte) U.teinte.value.copy(teinte);
      rendre(mFin, null);
    },
  };
}
