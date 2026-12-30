// GUZ — les faisceaux des projecteurs motorisés : ils bougent, se croisent, convergent sur quelqu'un, et laissent leur tache au sol.
import * as THREE from '/vendor/three.min.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), S = (p) => V(-p[1], p[2], -p[0]), pi = Math.PI;
// anneau au-dessus du plateau (24), contre-jours du fond (8), au-dessus du public (12)
const L = []; for (let k = 0; k < 24; k++) { const a = (k + 0.5) / 24 * 2 * pi; L.push({ o: S([2.4 + Math.cos(a) * 8.4, Math.sin(a) * 8.4, 8.75]), a, g: 'anneau', c: k % 2, r: k % 2 ? 5.6 : 9.6 }); }
[-9.6, -7.2, -4.8, -2.4, 2.4, 4.8, 7.2, 9.6].forEach((y, i) => L.push({ o: S([11.6, y, 8.35]), a: i, g: 'fond', c: i % 3 === 2 ? 2 : i % 2, y }));
for (const s of [-1, 1]) for (let i = 0; i < 6; i++) L.push({ o: S([-10 + i * 3.9, s * 16.2, 9.45]), a: i, g: 'public', c: (i + (s > 0)) % 2, s, i });
export function creerFaisceaux(decor, qualite) {
  const N = L.length, geo = new THREE.CylinderGeometry(0.105, 1.0, 1, qualite === 'basse' ? 20 : 36, 1, true); geo.translate(0, -0.5, 0); const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; g.setAttribute('position', geo.attributes.position); g.setAttribute('normal', geo.attributes.normal); g.setAttribute('uv', geo.attributes.uv); g.instanceCount = N;
  const att = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; }, aO = att(4), aD = att(4), aC = att(4); g.setAttribute('io', aO); g.setAttribute('id', aD); g.setAttribute('ic', aC); L.forEach((b, i) => { aO.setXYZW(i, b.o.x, b.o.y, b.o.z, i); b.d = V(0, -1, 0); b.f = i * 1.7; });
  const U = { t: { value: 0 }, k: { value: 1 }, tZ: decor.U.tZ, f: decor.U.f, pc: decor.U.pc, pf: decor.U.pf, de: decor.U.de, ta: decor.U.ta, taille: { value: new THREE.Vector2(1, 1) } };
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, toneMapped: false, uniforms: U,
    vertexShader: 'in vec4 io, id, ic; out vec2 u; out float n; out vec3 c, vP; out float g; void main(){ u = uv; vec3 y = -id.xyz, x = normalize(cross(abs(y.x) > .9 ? vec3(0., 0., 1.) : vec3(1., 0., 0.), y)), z = cross(x, y); mat3 R = mat3(x, y, z); vec3 p = position; p.xz *= mix(1., ic.w, 1. - uv.y); p.y *= id.w; p = R * p + io.xyz; vP = p; vec4 q = viewMatrix * vec4(p, 1.); vec3 k = normalize(mat3(viewMatrix) * R * vec3(normalize(normal.xz), (ic.w - .105) / id.w).xzy); n = abs(dot(k, normalize(q.xyz))); c = ic.rgb; g = io.w; gl_Position = projectionMatrix * q; }',
    fragmentShader: `precision highp float; precision highp sampler2D; in vec2 u; in float n, g; in vec3 c, vP; out vec4 s_; uniform float t, k; uniform sampler2D tZ; uniform vec4 f; uniform vec3 pc, pf, de; uniform vec2 ta, taille;
    float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); } float b(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
    void main(){ vec2 q = f.xy + gl_FragCoord.xy / taille * f.zw; float Z = 1. / max(texture(tZ, q).r, .0167), z = dot(vP - pc, pf), fin = smoothstep(0., 1.4, Z - z) * smoothstep(.4, 2.2, z); if (fin <= 0.) discard; float brume = .55 + .75 * b(vP.xy * 1.1 + vec2(t * .16 + g, -t * .10)) * b(vP.zy * .8 - vec2(t * .11, g)) * 2.; float h_ = clamp(u.y, 0., 1.), n_ = clamp(n, 0., 1.), a = k * h_ * sqrt(h_) * n_ * n_ * brume * fin * smoothstep(1., .90, h_); s_ = vec4(c * a, 0.); }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = -2; const w = V(0, 0, 0), but = V(0, 0, 0); let mode = 'calme', cible = V(0, 0.2, -3), force = 0.5, chrono = 0;
  return { mesh: o, U, L,
    /** mode : calme, suspense, fete, cible, battle, eventail, sommeil */
    regler(m_, c) { if (m_ !== mode) chrono = 0; mode = m_; if (c) cible.copy(c); },
    avancer(dt, t, { A, B, pouls, ambiance, coup }) {
      U.t.value = t; chrono += dt; const v = { calme: 0.42, suspense: 0.25, fete: 1.5, cible: 0.3, battle: 1.15, eventail: 0.7, sommeil: 0.2, foule: 0.9 }[mode] || 0.4; const F = { calme: 0.30, suspense: 0.20, fete: 0.50, cible: 0.55, battle: 0.42, eventail: 0.5, sommeil: 0.12, foule: 0.42 }[mode] ?? 0.3; force += (F * (0.75 + 0.5 * ambiance) - force) * Math.min(1, dt * 3);
      const W = V(1, 0.80, 0.58);
      L.forEach((b, i) => {
        b.f += dt * v; const s1 = Math.sin(b.f * 0.9), s2 = Math.sin(b.f * 0.63 + 1);
        if (b.g === 'public') { if (mode === 'foule' || mode === 'fete' || mode === 'eventail') but.copy(S([b.i * 3.4 - 9 + 3 * s1, b.s * (16.5 + 2.4 * s2), 2.2])); else but.copy(S([-4 + b.i * 2.2 + 2 * s1, b.s * ((b.i % 2 ? 6.5 : 11) + 1.6 * s2), 0])); }
        else if (mode === 'cible') { but.copy(cible); const e = Math.max(0, 1 - chrono * 1.6); but.x += Math.cos(b.a * 3) * (0.5 + 5 * e); but.z += Math.sin(b.a * 5) * (0.5 + 5 * e); but.y = 0; }
        else if (mode === 'eventail') { const q = b.g === 'fond' ? b.y * (1.0 + 0.7 * Math.sin(t * 0.8)) : 0; if (b.g === 'fond') but.copy(S([-3, q * 1.6, 1.5 + 3 * Math.abs(s2)])); else but.copy(S([2.4 + Math.cos(b.a) * (8.4 + 5 * Math.sin(t * 0.8 + 1)), Math.sin(b.a) * (8.4 + 5 * Math.sin(t * 0.8 + 1)), 0])); }
        else if (b.g === 'fond') but.copy(S([0.5 + 2.2 * s1, b.y * (0.55 + 0.35 * s2), 0]));
        else { const r = b.r * (mode === 'suspense' ? 0.55 : 0.8 + 0.25 * s2), a = b.a + (i % 2 ? 0.5 : -0.4) + 0.35 * s1 * (mode === 'fete' || mode === 'battle' ? 1.8 : 1); but.copy(S([2.4 + Math.cos(a) * r, Math.sin(a) * r, 0])); }
        w.copy(but).sub(b.o).normalize(); b.d.lerp(w, 1 - Math.exp(-dt * (mode === 'cible' ? 5 : 2.6))).normalize(); const l = b.d.y < -0.05 ? Math.min(17, (b.o.y - 0.2) / -b.d.y) : 15; aD.setXYZW(i, b.d.x, b.d.y, b.d.z, l); b.sol = b.d.y < -0.05 ? [b.o.x + b.d.x * (b.o.y - 0.2) / -b.d.y, b.o.z + b.d.z * (b.o.y - 0.2) / -b.d.y] : null;
        const c = b.c === 2 ? W : b.c ? A : B, strobe = mode === 'battle' ? 0.55 + 0.75 * (Math.sin(t * 11 + i * 2.1) > 0.2 ? 1 : 0) : 1, y = Math.max(0.10, c.x * 0.3 + c.y * 0.6 + c.z * 0.1), k = force * strobe * (1 + 1.2 * pouls + 1.6 * coup) * (b.g === 'public' ? 0.75 : b.g === 'fond' ? 1.15 : 0.9) * 0.42 / Math.sqrt(y); b.k = k; aC.setXYZW(i, c.x * k, c.y * k, c.z * k, 0.055 * l + 0.15); });
      aD.needsUpdate = aC.needsUpdate = true; const D = decor.U; D.kFais.value = 1; for (let i = 0; i < 24; i++) { const b = L[i], q = b.sol; if (q) D.fais.value[i].set(q[0], q[1]); else D.fais.value[i].set(99, 99); const c = b.c ? A : B; D.faisC.value[i].set(c.x, c.y, c.z).multiplyScalar(b.k * 1.5); }
    } };
}
