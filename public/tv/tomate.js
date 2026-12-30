// GUZ — la tomate : le fruit qui vole, l'éclaboussure, et les morceaux qui glissent sur la figure avant de tomber
import { THREE, relief, tacher, essuyer } from '/commun/persos3d.js';

const TETE = 0.26, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), au = (a, b) => a + Math.random() * (b - a);
const brosse = (x, y, z) => { const s = Math.sin(x * 12.9 + y * 78.2 + z * 37.7) * 43758.5; return s - Math.floor(s); };

// un vrai fruit : cinq côtes, un creux en haut, un peu de vert autour de la queue
function fruit() {
  const g = new THREE.SphereGeometry(1, 44, 30), p = g.attributes.position, C = new Float32Array(p.count * 3), a = new THREE.Color('#E8260F'), b = new THREE.Color('#EE7A2C'), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const f = Math.atan2(z, x), h = Math.hypot(x, z), k = 1 + 0.045 * Math.cos(f * 5 + 0.4) * h ** 1.5 + 0.02 * Math.cos(f * 3 + 2) * h; x *= k; z *= k; y = y * 0.84 - (y > 0 ? 0.24 * Math.exp(-((h / 0.30) ** 2)) : -0.05 * Math.exp(-((h / 0.2) ** 2))); p.setXYZ(i, x, y, z); c.copy(a).lerp(b, y > 0 ? Math.exp(-((h / 0.5) ** 2)) * 0.8 : 0); C.set([c.r, c.g, c.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.computeVertexNormals(); return g;
}
// l'étoile verte : cinq sépales recourbés et la queue
function etoile() {
  const P = [], I = [], N = 9;
  for (let s = 0; s < 5; s++) { const a = s / 5 * Math.PI * 2 + brosse(s, 1, 2) * 0.35, ca = Math.cos(a), sa = Math.sin(a), long = 0.72 + brosse(s, 4, 1) * 0.22, o = P.length / 3; for (let i = 0; i <= N; i++) { const t = i / N, r = 0.05 + t * long, l = 0.13 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.14)) ** 0.8, y = 0.10 * Math.sin(t * 3.0) - 0.30 * t * t + (t > 0.8 ? (t - 0.8) * 0.9 : 0); for (const q of [-1, 0, 1]) P.push(ca * r - sa * l * q, y - (q ? 0.035 : 0), sa * r + ca * l * q); if (i < N) for (const q of [0, 1]) { const k = o + i * 3 + q; I.push(k, k + 3, k + 1, k + 1, k + 3, k + 4); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
function morceau(n) { const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.78 + 0.20 * Math.sin(x * 3.1 + n) * Math.cos(y * 2.7 + n * 2) + 0.14 * Math.sin(z * 5.3 + x * 4.1 + n * 3) + 0.06 * Math.sin(y * 11 + n); p.setXYZ(i, x * k, y * k, z * k); } g.computeVertexNormals(); return g; }

export function creerTomates({ avant, sol }) {
  const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.14, metalness: 0, ...o }), peau = M('#ffffff', { vertexColors: true, roughness: 0.20, envMapIntensity: 1.7, emissive: '#7E1206', emissiveIntensity: 0.62 }), vert = M('#3C8A2C', { roughness: 0.55, side: THREE.DoubleSide, emissive: '#12330C', emissiveIntensity: 0.5 }), chair = M('#B01C0A', { roughness: 0.10 }), clair = M('#D04A1E', { roughness: 0.12 }), lambeau = M('#B4200C', { roughness: 0.12, side: THREE.DoubleSide }), jus = M('#D2210F', { roughness: 0.12, emissive: '#7A0A04', emissiveIntensity: 0.55 }), jus2 = M('#E2512A', { roughness: 0.14, emissive: '#7A1605', emissiveIntensity: 0.5 }), toutes = [peau, vert, chair, clair, lambeau, jus, jus2];
  const gFruit = fruit(), gEtoile = etoile(), gQueue = new THREE.CylinderGeometry(0.035, 0.055, 0.34, 8), gM = [0, 1, 2].map((n) => morceau(n * 2.3)), gPeau = new THREE.SphereGeometry(1, 12, 8, 0, 1.5, 0.75, 1.0), gGoutte = new THREE.SphereGeometry(1, 10, 8);
  const colles = [], chutes = [], n = V(), z = V(0, 0, 1), haut = V(0, 1, 0), q = new THREE.Quaternion(), w = V();
  const ombre = (m) => { m.castShadow = true; return m; };
  const eclairage = (j) => { let env = null; j.perso.traverse((o) => { if (!env && o.isMesh && o.material && o.material.envMap) env = o.material.envMap; }); if (env) for (const m of toutes) if (m.envMap !== env) m.envMap = env; };
  const tomber = (m, v, vie, goutte = 0) => { avant.add(m); chutes.push({ m, v, t: 0, vie, goutte, s: m.scale.clone() }); };
  return {
    /** la lumière de l'endroit où elle vole : sans elle, une peau aussi brillante paraît noire */
    lumiere(env) { if (env) for (const m of toutes) if (m.envMap !== env) m.envMap = env; },
    /** le fruit entier, rayon 12 cm sur ce plateau un peu plus grand que nature */
    entiere() { const g = new THREE.Group(), v = ombre(new THREE.Mesh(gEtoile, vert)), t = new THREE.Mesh(gQueue, vert); g.add(ombre(new THREE.Mesh(gFruit, peau))); v.position.y = 0.60; t.position.set(0.03, 0.76, 0); t.rotation.z = -0.25; g.add(v, t); g.scale.setScalar(0.12); return g; },
    /** elle s'écrase sur la figure de ce joueur */
    ecraser(j, pos) {
      this.nettoyer(j); tacher(j.perso); eclairage(j); const R = relief(j.perso), tete = j.perso.userData.tete, poser = (geo, mat, x, y, e, o = {}) => { const m = ombre(new THREE.Mesh(geo, mat)); tete.add(m); m.scale.set(e[0] / TETE, e[1] / TETE, e[2] / TETE); colles.push({ m, j, R, x, y, e: e[2], v: 0, vmax: au(0.022, 0.06), attend: au(0.4, 1.8), spin: au(0, 6.28), bas: -au(0.10, 0.135), t: 0, ...o }); };
      poser(gEtoile, vert, au(-0.022, 0.022), au(0.012, 0.034), [0.030, 0.022, 0.030], { etoile: true, vmax: 0.022, attend: au(1.4, 2.6) });
      for (let i = 0; i < 7; i++) { const s = au(0.0065, 0.0135); poser(gM[i % 3], i % 3 ? chair : clair, au(-0.040, 0.040), au(-0.050, 0.030), [s * au(0.8, 1.3), s * au(0.7, 1.1), s * 0.55]); }
      for (let i = 0; i < 2; i++) poser(gPeau, lambeau, au(-0.035, 0.035), au(-0.045, 0.02), [0.018, 0.018, 0.010], { attend: au(0.8, 3) });
      // le jus part en gouttes étirées par la vitesse, avec quelques vrais morceaux
      for (let i = 0; i < 46; i++) { const gros = i < 5, m = new THREE.Mesh(gros ? gM[i % 3] : gGoutte, i % 4 ? jus : jus2), s = gros ? au(0.013, 0.024) : 0.0035 + 0.0105 * Math.random() ** 2.2, a = au(0, 6.28), f = gros ? au(0.5, 1.5) : au(0.9, 3.4); m.position.copy(pos).add(w.set(au(-0.05, 0.05), au(-0.06, 0.06), 0.07)); m.scale.setScalar(s); tomber(m, V(Math.cos(a) * f, Math.sin(a) * f * 0.8 + 0.8, au(0.1, 1.5)), au(0.7, 1.4), gros ? 0 : s); }
    },
    /** il s'essuie : la main descend du front au menton et emporte les morceaux ; s'il a les mains prises, il secoue la tête et ça vole */
    essuyer(j, cote, main) { essuyer(j.perso); let reste = 0; for (const c of colles) if (c.j === j) { if (main && c.etoile && Math.random() < 0.55 && !reste) { reste = 1; c.attend = c.t + au(0.6, 1.2); continue; } if (main && Math.random() < 0.22) continue; c.balai = main ? 0.04 + 0.44 * Math.max(0, Math.min(1, (0.045 - c.y) / 0.13)) : au(0, 0.75); c.cote = main ? cote : (Math.random() < 0.5 ? -1 : 1); c.jet = main ? 0.5 : 1.3; } },
    /** la pulpe secouée des doigts */
    gicler(pos, dir, n = 9) { for (let i = 0; i < n; i++) { const m = new THREE.Mesh(i < 2 ? gM[i] : gGoutte, i % 3 ? jus : jus2), s = i < 2 ? au(0.010, 0.016) : 0.004 + 0.008 * Math.random() ** 2; m.position.copy(pos).add(w.set(au(-0.03, 0.03), au(-0.03, 0.03), au(-0.03, 0.03))); m.scale.setScalar(s); tomber(m, V(dir.x * au(0.6, 1.5) + au(-0.3, 0.3), dir.y * au(0.6, 1.3) + au(-0.2, 0.3), dir.z * au(0.6, 1.4) + au(-0.3, 0.3)), au(0.6, 1.1), i < 2 ? 0 : s); } },
    nettoyer(j) { for (let i = colles.length - 1; i >= 0; i--) if (!j || colles[i].j === j) { colles[i].m.removeFromParent(); colles.splice(i, 1); } if (j) tacher(j.perso, false); },
    avancer(dt) {
      for (let i = colles.length - 1; i >= 0; i--) {
        const c = colles[i]; c.t += dt; if (c.t > c.attend) { c.v = Math.min(c.vmax, c.v + dt * 0.03); c.y -= c.v * dt; c.x += Math.sin(c.t * 1.3 + c.spin) * 0.0010 * dt * 10; }
        const z0 = c.R(c.x, c.y), d = 0.006, part = c.balai != null && (c.balai -= dt) <= 0; if (part || c.y < c.bas || z0 <= 0.002) { c.m.updateWorldMatrix(true, false); const m = c.m, s = V(); m.matrixWorld.decompose(w, q, s); m.removeFromParent(); m.position.copy(w); m.quaternion.copy(q); m.scale.copy(s); tomber(m, part ? V(c.cote * au(0.4, 1) * c.jet, au(-0.2, 0.5) * c.jet, au(0.2, 0.6)) : V(au(-0.1, 0.1), 0, 0.12), 1.6); colles.splice(i, 1); continue; }
        n.set(-(c.R(c.x + d, c.y) - c.R(c.x - d, c.y)) / (2 * d), -(c.R(c.x, c.y + d) - c.R(c.x, c.y - d)) / (2 * d), 1).normalize(); c.m.position.set(c.x, c.y, z0).addScaledVector(n, c.etoile ? 0.006 : c.e * 0.35).multiplyScalar(1 / TETE);
        c.m.quaternion.setFromUnitVectors(z, n); if (c.etoile) c.m.quaternion.multiply(q.setFromAxisAngle(w.set(1, 0, 0), Math.PI / 2 - 0.25)).multiply(q.setFromAxisAngle(w.set(0, 1, 0), c.spin)); else c.m.quaternion.multiply(q.setFromAxisAngle(z, c.spin + c.v * c.t * 2));
      }
      for (let i = chutes.length - 1; i >= 0; i--) { const c = chutes[i]; c.t += dt; c.v.y -= 7 * dt; c.m.position.addScaledVector(c.v, dt); if (c.goutte) { const f = c.v.length(); c.m.quaternion.setFromUnitVectors(haut, w.copy(c.v).divideScalar(f || 1)); c.s.set(c.goutte * 0.8, c.goutte * (0.9 + f * 0.75), c.goutte * 0.8); c.m.scale.copy(c.s); } else c.m.rotation.x += dt * 5; if (c.t > c.vie || c.m.position.y < sol) { c.m.removeFromParent(); chutes.splice(i, 1); } else if (c.t > c.vie - 0.25) c.m.scale.copy(c.s).multiplyScalar((c.vie - c.t) / 0.25); }
    },
  };
}
