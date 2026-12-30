// GUZ — l'ombre douce des endroits qui se touchent : menton et cou, bras et torse, bonnet et front.
// On regarde d'abord la profondeur des personnages seuls, puis on mesure combien chaque point est entouré.
import * as THREE from '/vendor/three.min.js';

export function creerContact(rendu, decor, qualite) {
  const blanche = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); blanche.needsUpdate = true;
  const U = { tAO: { value: blanche }, kAO: { value: 0 }, pxAO: { value: new THREE.Vector2(1, 1) } };
  if (qualite === 'basse') return { U, taille() {}, calculer() {}, couper() {} };
  const NE = THREE.NearestFilter, LI = THREE.LinearFilter, prof = new THREE.WebGLRenderTarget(4, 4, { minFilter: NE, magFilter: NE, generateMipmaps: false, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
  const R8 = { format: THREE.RedFormat, depthBuffer: false, generateMipmaps: false, minFilter: LI, magFilter: LI }, a0 = new THREE.WebGLRenderTarget(4, 4, R8), a1 = new THREE.WebGLRenderTarget(4, 4, R8), nu = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  const m = decor.passe(`precision highp float; precision highp sampler2D; uniform sampler2D d; uniform mat4 ip; uniform vec2 px; uniform float foc; in vec2 u; out vec4 c;
    vec3 pos(vec2 v){ vec4 p = ip * vec4(vec3(v, texture(d, v).r) * 2. - 1., 1.); return p.xyz / p.w; }
    float h(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
    void main(){ if (texture(d, u).r >= .999999) { c = vec4(1.); return; } vec3 P = pos(u), x1 = pos(u + vec2(px.x, 0.)) - P, x2 = P - pos(u - vec2(px.x, 0.)), y1 = pos(u + vec2(0., px.y)) - P, y2 = P - pos(u - vec2(0., px.y)); vec3 N = normalize(cross(abs(x1.z) < abs(x2.z) ? x1 : x2, abs(y1.z) < abs(y2.z) ? y1 : y2));
      float f = h(gl_FragCoord.xy) * 6.2832, s = 0.; for (int k = 0; k < 2; k++) { float ray = k == 0 ? .055 : .22, R = clamp(ray * foc / -P.z, px.y * 2.5, .25), q = 0.; for (int i = 0; i < 8; i++) { float a = (float(i) + float(k) * .5) * 2.39996 + f, r = sqrt((float(i) + .5) / 8.) * R; vec3 v = pos(u + vec2(cos(a) * px.x / px.y, sin(a)) * r) - P; float l = dot(v, v), n = dot(v, N); q += max(0., n - .0025 * -P.z) / (l + ray * ray * .06) * smoothstep(ray * ray * 5., ray * ray * 1.2, l) * ray; } s += q * (k == 0 ? .055 : .085); }
      c = vec4(clamp(exp(-s * 1.55), 0., 1.)); }`, { d: { value: prof.depthTexture }, ip: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() }, foc: { value: 1 } });
  const f = decor.passe(`precision highp float; precision highp sampler2D; uniform sampler2D a, d; uniform vec2 px; in vec2 u; out vec4 c; float z(vec2 v){ return texture(d, v).r; }
    void main(){ float z0 = z(u), s = 0., n = 0.; for (int i = -2; i <= 2; i++) for (int j = -2; j <= 2; j++) { vec2 v = u + vec2(i, j) * px; float w = exp(-abs(z(v) - z0) * 900.) * (3.2 - length(vec2(i, j))); s += texture(a, v).r * w; n += w; } c = vec4(s / n); }`, { a: { value: a0.texture }, d: { value: prof.depthTexture }, px: { value: new THREE.Vector2() } });
  const calques = new THREE.Layers(); let L = 0, H = 0;
  return {
    U, taille(l, h) { L = Math.max(2, l >> 1); H = Math.max(2, h >> 1); prof.setSize(L, H); a0.setSize(L, H); a1.setSize(L, H); m.uniforms.px.value.set(1 / L, 1 / H); f.uniforms.px.value.set(1 / L, 1 / H); U.pxAO.value.set(1 / l, 1 / h); },
    /** les personnages sont aussi sur le calque 1 : eux seuls comptent */
    calculer(scenes, cam) {
      const c = rendu.getRenderTarget(), o = rendu.shadowMap.autoUpdate; rendu.shadowMap.autoUpdate = false; calques.mask = cam.layers.mask; cam.layers.set(1); rendu.setRenderTarget(prof); rendu.setClearColor(0, 0); rendu.clear(true, true, false);
      for (const s of scenes) { const p = s.overrideMaterial; s.overrideMaterial = nu; rendu.render(s, cam); s.overrideMaterial = p; }
      cam.layers.mask = calques.mask; rendu.shadowMap.autoUpdate = o; m.uniforms.ip.value.copy(cam.projectionMatrixInverse); m.uniforms.foc.value = cam.projectionMatrix.elements[5] / 2; decor.dessiner(m, a0); decor.dessiner(f, a1); rendu.setRenderTarget(c); U.tAO.value = a1.texture; U.kAO.value = 1;
    },
    couper(oui) { U.kAO.value = oui ? 0 : 1; },
  };
}
