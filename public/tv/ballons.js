// GUZ — la manche « Ça va péter » : un ballon sur sa pompe au bord de chaque pupitre. Il gonfle à chaque coup de pouce, il tremble quand il est à bout, il éclate,
// et ceux qui restent à la fin s'échappent en faisant un bruit pas très distingué.
import { THREE } from '/commun/persos3d.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), au = (a, b) => a + Math.random() * (b - a), borne = (x, a, b) => Math.max(a, Math.min(b, x));

// la forme d'une vraie baudruche : ronde en haut, qui s'affine vers le nœud ; le nœud est à l'origine
function baudruche() {
  const P = [], N = 40; P.push(new THREE.Vector2(0.001, -0.10), new THREE.Vector2(0.085, -0.095), new THREE.Vector2(0.070, -0.055), new THREE.Vector2(0.045, -0.02));
  for (let i = 1; i <= N; i++) { const a = Math.PI * i / N, y = 1 - Math.cos(a), k = y < 1 ? 1 - 0.20 * (1 - y) ** 1.6 : 1; P.push(new THREE.Vector2(Math.max(0.001, Math.sin(a) * k) * (i < 4 ? 0.55 + 0.45 * i / 4 : 1), y * 1.10)); }
  const g = new THREE.LatheGeometry(P, 48); g.computeVertexNormals(); return g;
}
export function creerBallons({ avant, sol }) {
  const gB = baudruche(), gLambeau = new THREE.SphereGeometry(1, 8, 6, 0, 1.3, 0.7, 1.1), gTuyau = new THREE.CylinderGeometry(0.016, 0.020, 1, 18), gPied = new THREE.CylinderGeometry(0.055, 0.075, 0.05, 28), gBec = new THREE.CylinderGeometry(0.020, 0.034, 0.06, 18);
  const chrome = new THREE.MeshStandardMaterial({ color: '#dfe4ee', roughness: 0.18, metalness: 1 }), postes = new Map(), lambeaux = [], fuyards = [], q = new THREE.Quaternion(), w = V(), BLANC = new THREE.Color('#ffffff');
  const latex = (c) => { const k = new THREE.Color(c), m = new THREE.MeshStandardMaterial({ color: k.clone().lerp(new THREE.Color('#fff'), 0.08), roughness: 0.17, metalness: 0, emissive: k, emissiveIntensity: 0.16, transparent: true, opacity: 0.96, envMapIntensity: 1.5, side: THREE.FrontSide }); m.userData.c = k; return m; };
  const rayon = (n, max) => (n <= 0.05 ? 0.035 : 0.075 + 0.385 * Math.pow(Math.min(1.1, n / max), 0.66));
  function monter(id, couleur) {
    const g = new THREE.Group(), t = new THREE.Mesh(gTuyau, chrome), p = new THREE.Mesh(gPied, chrome), b = new THREE.Mesh(gBec, chrome), m = new THREE.Mesh(gB, latex(couleur)); t.position.y = 0.17; t.scale.y = 0.34; b.position.y = 0.36; m.position.y = 0.40; for (const x of [t, p, b, m]) { x.castShadow = true; g.add(x); }
    const o = { g, m, couleur, n: 0, vu: 0, e: 0, ve: 0, creve: false, entree: 0, r: 0.03, seed: Math.random() * 9 }; avant.add(g); postes.set(id, o); return o;
  }
  function demonter(id) { const o = postes.get(id); if (!o) return; o.g.removeFromParent(); o.m.material.dispose(); postes.delete(id); }
  /** la taille d'un ballon maintenant : il fuit dès qu'on arrête de pomper */
  const taille = (b, E, now) => (!b ? 0 : b.creve ? 0 : Math.max(0, b.n - Math.max(0, now - b.t - E.repos) / 1000 * E.fuite));
  return {
    taille, actifs: postes,
    /** E = l'épreuve en cours (ou null) ; place(id) rend { p, angle, couleur, env } */
    avancer(E, ids, place, now, dt, t, fini) {
      for (const id of [...postes.keys()]) if (!E || !ids.includes(id)) { const o = postes.get(id); if (!E && !o.creve && o.n > 0.6) this.lacher(id); o.sortie = (o.sortie || 0) + dt * 3; if (o.sortie >= 1) demonter(id); else o.g.scale.setScalar(1 - o.sortie); }
      if (E) for (const id of ids) {
        const P = place(id); if (!P) continue; let o = postes.get(id); if (o && (o.couleur !== P.couleur || o.uid !== E.uid)) { const e0 = o.couleur === P.couleur ? 1 : 0; this.lacher(id); demonter(id); o = monter(id, P.couleur); o.entree = e0; } if (!o) o = monter(id, P.couleur); o.uid = E.uid; const b = E.ballons[id], n = b && b.creve ? 0 : o.direct && (!b || b.t <= o.direct.t + 5) ? taille(o.direct, E, now) : taille(b, E, now);
        o.sortie = 0; o.entree = Math.min(1, o.entree + dt * 2.2); o.g.scale.setScalar(o.entree * o.entree * (3 - 2 * o.entree)); o.g.position.copy(P.p); o.creve = !!(b && b.creve); o.n = n;
        const but = rayon(n, E.max); o.r += (but - o.r) * (1 - Math.exp(-dt * 14)); for (let k = 0; k < 2; k++) { o.ve += (-260 * o.e - 13 * o.ve) * Math.min(dt, 0.04) / 2; o.e = borne(o.e + o.ve * Math.min(dt, 0.04) / 2, -0.16, 0.20); }
        const tendu = borne((n - E.tendu) / Math.max(1, E.tendu * 0.25), 0, 1), k = o.r, tremble = tendu * 0.035 * Math.sin(t * 47 + o.seed), sx = k * (1 - o.e * 0.5 + tremble), sy = k * (1 + o.e + (k < 0.08 ? 0.35 : 0) - tremble), M = o.m.material;
        o.m.visible = !o.creve; o.m.scale.set(sx, sy, sx); o.m.rotation.set(0.05 * Math.sin(t * 1.3 + o.seed) + tendu * 0.05 * Math.sin(t * 38), 0, 0.06 * Math.sin(t * 1.7 + o.seed * 2) + tendu * 0.05 * Math.sin(t * 43 + 1)); o.tendu = tendu;
        const pale = borne(n / E.max, 0, 1); M.color.copy(M.userData.c).lerp(BLANC, 0.06 + 0.26 * pale); M.opacity = 0.97 - 0.20 * pale; M.emissiveIntensity = 0.14 + 0.10 * pale + (fini && o.gagne ? 0.25 + 0.2 * Math.sin(t * 7) : 0); for (const m of [M, chrome]) if (P.env && m.envMap !== P.env) m.envMap = P.env;
      }
      for (let i = lambeaux.length - 1; i >= 0; i--) { const l = lambeaux[i]; l.t += dt; l.v.multiplyScalar(Math.exp(-dt * 2.6)); l.v.y -= 4.6 * dt; l.m.position.addScaledVector(l.v, dt); l.m.rotation.x += l.w.x * dt; l.m.rotation.y += l.w.y * dt; if (l.t > 1.5 || l.m.position.y < sol) { l.m.removeFromParent(); lambeaux.splice(i, 1); } }
      for (let i = fuyards.length - 1; i >= 0; i--) {                  // il file en spirale, à toute vitesse, en se dégonflant
        const f = fuyards[i]; f.t += dt; const u = f.t / f.duree, k = Math.max(0.05, f.r * (1 - u) ** 0.8); f.a += dt * (9 + 7 * Math.sin(f.t * 5 + f.s)); f.b += dt * 6 * Math.cos(f.t * 7 + f.s * 2); w.set(Math.cos(f.a) * Math.cos(f.b * 0.4), Math.sin(f.b) * 0.9 + 0.35, Math.sin(f.a) * 0.7).normalize(); f.m.position.addScaledVector(w, dt * f.v * (1 - 0.5 * u)); f.m.position.y = Math.max(sol + 0.1, f.m.position.y); q.setFromUnitVectors(V(0, 1, 0), w); f.m.quaternion.slerp(q, 1 - Math.exp(-dt * 18)); f.m.scale.set(k * 0.86, k * 1.12, k * 0.86);
        if (u >= 1) { f.m.removeFromParent(); f.m.material.dispose(); fuyards.splice(i, 1); }
      }
    },
    /** un coup de pompe vu en direct, avant même que l'état complet arrive */
    pompe(id, n, now) { const o = postes.get(id); if (!o) return; o.direct = { n, t: now }; o.ve = Math.min(4.2, Math.max(0, o.ve) + 3.4); },
    crever(id) {
      const o = postes.get(id); if (!o || o.creve) return null; o.creve = true; const c = o.m.getWorldPosition(V()).add(V(0, o.r, 0)), M = new THREE.MeshStandardMaterial({ color: o.m.material.userData.c, roughness: 0.3, side: THREE.DoubleSide, emissive: o.m.material.userData.c, emissiveIntensity: 0.2, envMap: o.m.material.envMap });
      for (let i = 0; i < 26; i++) { const m = new THREE.Mesh(gLambeau, M), d = V(au(-1, 1), au(-0.7, 1), au(-1, 1)).normalize(), s = o.r * au(0.10, 0.34); m.position.copy(c).addScaledVector(d, o.r * 0.7); m.scale.set(s, s * au(0.6, 1.6), s); m.rotation.set(au(0, 6), au(0, 6), 0); avant.add(m); lambeaux.push({ m, v: d.multiplyScalar(au(3.5, 8)), w: V(au(-14, 14), au(-14, 14)), t: 0 }); }
      o.m.visible = false; return { p: c, r: o.r };
    },
    gagne(id, oui) { const o = postes.get(id); if (o) o.gagne = oui; },
    /** il s'échappe de sa pompe */
    lacher(id) { const o = postes.get(id); if (!o || o.creve || o.r < 0.08) return false; const m = o.m; m.updateWorldMatrix(true, false); m.getWorldPosition(w); const p = w.clone(); o.g.remove(m); m.position.copy(p); avant.add(m); o.creve = true; o.m = new THREE.Mesh(gB, latex(o.couleur)); o.m.visible = false; o.g.add(o.m); fuyards.push({ m, r: o.r, t: 0, duree: 1.3 + o.r * 1.6, a: au(0, 6), b: au(0, 6), s: au(0, 6), v: 4.2 }); return true; },
    ranger() { for (const id of [...postes.keys()]) demonter(id); for (const l of [...lambeaux, ...fuyards]) l.m.removeFromParent(); lambeaux.length = fuyards.length = 0; },
  };
}
