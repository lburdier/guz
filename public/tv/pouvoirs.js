// GUZ — les effets de matière : le bloc de glace, la carapace, le feu et la fumée. Tout est calculé sur la carte graphique, sans image.
import * as THREE from '/vendor/three.min.js';

const BRUIT = `float h_(vec3 p){ p = fract(p * .3183099 + vec3(.1, .17, .13)); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float b_(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(h_(i), h_(i + vec3(1., 0., 0.)), f.x), mix(h_(i + vec3(0., 1., 0.)), h_(i + vec3(1., 1., 0.)), f.x), f.y), mix(mix(h_(i + vec3(0., 0., 1.)), h_(i + vec3(1., 0., 1.)), f.x), mix(h_(i + vec3(0., 1., 1.)), h_(i + vec3(1.)), f.x), f.y), f.z); }
  float f_(vec3 p){ return b_(p) * .5 + b_(p * 2.03 + 5.) * .27 + b_(p * 4.1 + 11.) * .15 + b_(p * 8.3 + 23.) * .08; }`;
const SOMMET = `varying vec3 vN, vW, vP; uniform float bosse; ${BRUIT} void main(){ vP = position; vec3 p = position + normal * (b_(position * 3.1) - .5) * bosse; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const matiere = (frag, U, o = {}) => new THREE.ShaderMaterial(Object.assign({ transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, uniforms: Object.assign({ k: { value: 0 }, t: { value: 0 }, choc: { value: 0 }, bosse: { value: 0 }, lum: { value: 1 } }, U), vertexShader: SOMMET, fragmentShader: `precision highp float; varying vec3 vN, vW, vP; uniform float k, t, choc, lum; ${BRUIT} ${frag}` }, o));

export function creerPouvoirs({ avant, G }) {
  // ---- la glace : elle monte du sol, se givre aux deux bouts, se fendille, et casse quand c'est fini
  const geoGlace = G.rond(1.0, 1.95, 0.9, 0.13), geoBulle = new THREE.SphereGeometry(0.92, 56, 36);
  function glace() {
    const m = new THREE.Mesh(geoGlace, matiere(`
      vec2 fente(vec3 x){ vec3 i = floor(x), f = fract(x); float a = 9., b = 9.; for (int X = -1; X <= 1; X++) for (int Y = -1; Y <= 1; Y++) for (int Z = -1; Z <= 1; Z++) { vec3 g = vec3(float(X), float(Y), float(Z)), q = i + g, r = g + vec3(h_(q), h_(q + 31.), h_(q + 57.)) - f; float d = dot(r, r); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return sqrt(vec2(a, b)); }
      void main(){
        float haut = mix(-1.1, 1.12, smoothstep(0., 1., k)) + (b_(vP * vec3(6., 0., 6.)) - .5) * .22 * (1. - k); if (vP.y > haut) discard;
        vec3 n = normalize(vN), v = normalize(cameraPosition - vW); if (dot(n, v) < 0.) n = -n; float f = 1. - max(dot(n, v), 0.);
        vec3 m = normalize(n + (vec3(b_(vP * 5.), b_(vP * 5. + 7.), b_(vP * 5. + 13.)) - .5) * .8), r = reflect(-v, m);
        float s = pow(max(dot(r, normalize(vec3(.25, .72, .64))), 0.), 46.) + .5 * pow(max(dot(r, normalize(vec3(-.6, .5, .6))), 0.), 24.);
        vec2 w = fente(vP * 2.1); float c = smoothstep(.07, .005, w.y - w.x) * smoothstep(.35, .7, b_(vP * 1.6 + 3.));
        float g = smoothstep(.42, .98, b_(vP * 9.) * .22 + b_(vP * 3.7) * .34 + .62 * pow(abs(vP.y) / .97, 4.) + .22 * f), bord = smoothstep(.10, .0, haut - vP.y) * step(k, .999);
        vec3 o = mix(vec3(.05, .24, .50), vec3(.55, .80, .98), clamp(g + f * .55, 0., 1.)) + c * vec3(.22, .36, .46) + s * vec3(1.1, 1.25, 1.4) + bord * vec3(.8, 1.1, 1.3);
        gl_FragColor = vec4(o * lum, clamp(.13 + .38 * f * f + .50 * g + .34 * c + s + bord, 0., .93)); }`, { bosse: { value: 0.07 } }));
    m.position.y = 0.97; m.visible = false; return m;
  }
  // ---- la carapace : une bulle presque invisible de face, irisée sur les bords, qui s'allume quand elle encaisse
  function bulle() {
    const m = new THREE.Mesh(geoBulle, matiere(`void main(){
        vec3 n = normalize(vN), v = normalize(cameraPosition - vW); bool dos = dot(n, v) < 0.; if (dos) n = -n; float f = 1. - max(dot(n, v), 0.);
        float o1 = f_(vP * 1.6 + vec3(0., t * .22, t * .13)); vec3 ir = .5 + .5 * cos(6.2831 * (f * 1.5 + o1 * 1.1 + t * .05 + vec3(0., .33, .67)));
        vec3 r = reflect(-v, n); float s = pow(max(dot(r, normalize(vec3(-.35, .75, .56))), 0.), 900.) + .4 * pow(max(dot(r, normalize(vec3(.72, .62, .30))), 0.), 500.);
        float onde = choc * smoothstep(.14, 0., abs(length(vP - vec3(0., .55, .85)) - (1. - choc) * 2.1));
        vec3 c = mix(vec3(.18, .55, 1.05), ir, .42) * (.35 + 1.3 * f) + s * vec3(1.6) + onde * vec3(.7, 1.3, 2.2) + choc * vec3(.10, .25, .45);
        gl_FragColor = vec4(c * lum, clamp((dos ? .35 : 1.) * (.035 + .80 * pow(max(f, 0.), 3.4) + s) + .55 * onde + .10 * choc, 0., .95) * k); }`, {}));
    m.position.y = 1.02; m.visible = false; return m;
  }
  /** fait vivre une glace ou une carapace ; rend vrai à l'instant où elle vient de disparaître */
  function vivre(m, actif, dt, t, o = {}) {
    const U = m.material.uniforms, avantK = U.k.value; U.t.value = t; U.choc.value = Math.max(0, U.choc.value - dt * 1.5); if (o.lum != null) U.lum.value = o.lum;
    U.k.value = actif ? Math.min(1, avantK + dt * (o.monte || 2.6)) : Math.max(0, avantK - dt * (o.baisse || 6)); m.visible = U.k.value > 0.001; return !actif && avantK >= 0.999;
  }

  // ---- le feu et la fumée : des bouffées qui gonflent, refroidissent et montent, en un seul dessin
  const N = 110, geo = new THREE.InstancedBufferGeometry(), plan = new THREE.PlaneGeometry(2, 2); geo.index = plan.index; geo.setAttribute('position', plan.attributes.position); geo.instanceCount = 0;
  const aP = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4), aQ = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); aP.setUsage(THREE.DynamicDrawUsage); aQ.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('iP', aP); geo.setAttribute('iQ', aQ);
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { lum: { value: 1 }, teinte: { value: new THREE.Vector3(1, 1, 1) } },
    vertexShader: 'attribute vec4 iP, iQ; varying vec2 u; varying vec4 q; void main(){ q = iQ; float a = iQ.y * 6.2831 + iQ.x * (fract(iQ.y * 7.) - .5) * 2.4, c = cos(a), s = sin(a); u = position.xy; vec4 m = modelViewMatrix * vec4(iP.xyz, 1.); m.xy += mat2(c, s, -s, c) * position.xy * iP.w; gl_Position = projectionMatrix * m; }',
    fragmentShader: `precision highp float; varying vec2 u; varying vec4 q; uniform float lum; uniform vec3 teinte; ${BRUIT} void main(){
      float a = q.x, r = length(u), n = f_(vec3(u * 1.9 + q.y * 37., a * 1.5 + q.y * 9.)), d = smoothstep(1., .18, r + (n - .5) * 1.25); if (d <= .003) discard;
      float T = max(0., q.z * (1.28 - a * 2.5) + (n - .5) * .95 * q.z - r * .42); vec3 feu = vec3(5.2, 2.55, .40) * T * T * T + vec3(2.1, .46, .02) * T;
      vec3 fumee = mix(vec3(.42, .43, .47), vec3(.055, .05, .055), clamp(q.z, 0., 1.)) * (.55 + .9 * n) * lum * teinte; float o = d * q.w * smoothstep(1., .45, a) * smoothstep(0., .06, a);
      gl_FragColor = vec4(fumee * o + feu * d * smoothstep(.8, .1, a), o); }` });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 40; avant.add(mesh); const L = [];
  /** o : v (vitesse), vie (secondes), de et a (tailles), chaud (0 fumée blanche, 1 feu), op (opacité), monte */
  function bouffee(p, o) { if (L.length >= N) L.shift(); L.push({ x: p.x, y: p.y, z: p.z, vx: 0, vy: 0, vz: 0, t: 0, vie: 1, de: 0.1, a: 0.4, chaud: 0, op: 0.5, monte: 0.3, g: Math.random(), ...o }); }
  const alea = (a) => (Math.random() - 0.5) * 2 * a;
  function boum(p) {
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2 + alea(0.2), v = 1.1 + Math.random() * 1.7; bouffee({ x: p.x + alea(0.1), y: p.y + alea(0.1), z: p.z + alea(0.1) }, { vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.8 + 0.5, vz: alea(0.7), vie: 0.9 + Math.random() * 0.7, de: 0.22, a: 0.85 + Math.random() * 0.4, chaud: 1, op: 0.85, monte: 0.5 }); }
    for (let i = 0; i < 9; i++) bouffee({ x: p.x + alea(0.3), y: p.y + alea(0.2), z: p.z + alea(0.2) }, { vx: alea(0.7), vy: 0.5 + Math.random() * 0.7, vz: alea(0.4), vie: 2.2 + Math.random() * 1.2, de: 0.3, a: 1.15 + Math.random() * 0.5, chaud: 0.55, op: 0.55, monte: 0.55 });
  }
  let reste = 0;
  /** la fumée que la roquette laisse derrière elle */
  function trainee(p, dt, taille = 1) { reste += dt; while (reste > 0.045) { reste -= 0.045; bouffee({ x: p.x + alea(0.02), y: p.y + alea(0.02), z: p.z + alea(0.02) }, { vx: alea(0.08), vy: 0.05, vz: alea(0.08), vie: 0.75 + Math.random() * 0.4, de: 0.05 * taille, a: 0.24 * taille, chaud: 0.12, op: 0.30, monte: 0.18 }); } }
  function avancer(dt, lum) {
    if (lum != null) mat.uniforms.lum.value = lum;
    for (let i = L.length - 1; i >= 0; i--) { const e = L[i]; e.t += dt; if (e.t >= e.vie) { L.splice(i, 1); continue; } const f = Math.exp(-dt * 2.6); e.vx *= f; e.vy = e.vy * f + e.monte * dt; e.vz *= f; e.x += e.vx * dt; e.y += e.vy * dt; e.z += e.vz * dt; }
    L.forEach((e, i) => { const a = e.t / e.vie, k = 1 - (1 - a) ** 2.6; aP.setXYZW(i, e.x, e.y, e.z, e.de + (e.a - e.de) * k); aQ.setXYZW(i, a, e.g, e.chaud, e.op); }); geo.instanceCount = L.length; mesh.visible = L.length > 0; aP.needsUpdate = aQ.needsUpdate = true;
  }
  // ---- la flamme du réacteur
  const mFlamme = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec2 u; varying float n; void main(){ u = uv; n = abs(normalize(normalMatrix * normal).z); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `precision highp float; varying vec2 u; varying float n; uniform float t; ${BRUIT} void main(){ float y = 1. - u.y, b = b_(vec3(u.x * 9., u.y * 5. + t * 9., t * 3.)), k = pow(max(n, 0.), 1.4) * smoothstep(0., .55, y + (b - .5) * .5); gl_FragColor = vec4((vec3(4.6, 1.5, .26) * k * k + vec3(1.2, 1.3, 2.6) * pow(max(y - .62, 0.) * 2.6, 2.) * n) * (.7 + .5 * b), 0.); }` });
  return { glace, bulle, vivre, boum, bouffee, trainee, avancer, mFlamme };
}
