// GUZ — l'entrée de chaque candidat. Chacun arrive à sa façon : la soucoupe pour le fou d'ovnis, le scooter pour mamie, la limousine pour la star…
// Tout est écrit en fonction du temps écoulé depuis le début de l'entrée (en secondes). Repère : x = droite de la télé, y = haut, z = vers le public ; l'avant des objets regarde vers +z.
import { THREE, G, pose, mat, chargerModele, reglages } from '/commun/persos3d.js';
import { chargerGros, oublierGros } from '/commun/gros.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PI = Math.PI, TAU = PI * 2, SOL = 0.2, borne = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), doux = (x) => { x = borne(x); return x * x * (3 - 2 * x); }, sortie = (x, n = 2) => 1 - (1 - borne(x)) ** n, mix = (a, b, k) => a + (b - a) * k;
const M = (geo, m, ...p) => { const o = pose(new THREE.Mesh(geo, m), ...p); o.castShadow = true; return o; }, vif = (c, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false });
const toile = (l, h, dessiner) => { const c = document.createElement('canvas'); c.width = l; c.height = h; dessiner(c.getContext('2d'), l, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

// ---------------------------------------------------------------- les accessoires faits maison ; posés sur y = 0
/** le scooter de mamie : un siège, un panier à tricot, un fanion et un klaxon en laiton */
function scooter() {
  const g = new THREE.Group(), R = mat('#B7213F', { roughness: 0.28 }), N = mat('#17151d', { roughness: 0.6 }), C = mat('#d9dde6', { roughness: 0.2, metalness: 0.9 }), K = mat('#4a2a5e', { roughness: 0.75 }), O = mat('#E9B63A', { roughness: 0.25, metalness: 0.8 });
  g.add(M(G.rond(0.66, 0.15, 1.55, 0.07), R, 0, 0.27, -0.02), M(G.rond(0.54, 0.03, 0.72, 0.014), N, 0, 0.355, 0.12), M(G.rond(0.60, 0.34, 0.52, 0.12), R, 0, 0.46, -0.56)); for (const [x, z, r] of [[-0.36, 0.56, 0.17], [0.36, 0.56, 0.17], [-0.38, -0.56, 0.21], [0.38, -0.56, 0.21]]) g.add(M(G.cyl(r, r, 0.13, 32), N, x, r, z, 0, 0, PI / 2), M(G.cyl(r * 0.58, r * 0.58, 0.14, 24), C, x, r, z, 0, 0, PI / 2));
  g.add(M(G.cyl(0.05, 0.05, 0.3), C, 0, 0.72, -0.52), M(G.rond(0.58, 0.14, 0.54, 0.06), K, 0, 0.90, -0.48), M(G.rond(0.58, 0.66, 0.13, 0.06), K, 0, 1.24, -0.78, -0.14)); for (const s of [-1, 1]) g.add(M(G.capsule(0.035, 0.34), N, s * 0.33, 1.10, -0.44, PI / 2), M(G.cyl(0.018, 0.018, 0.26), C, s * 0.33, 0.98, -0.62));
  g.add(M(G.cyl(0.045, 0.055, 0.86), C, 0, 0.72, 0.62, -0.26), M(G.capsule(0.026, 0.62), N, 0, 1.14, 0.52, 0, 0, PI / 2), M(G.rond(0.30, 0.20, 0.12, 0.05), R, 0, 1.06, 0.60), M(G.sphere(0.075), vif('#FFF1C4', 2.4), 0, 0.98, 0.70)); for (const s of [-1, 1]) g.add(M(G.sphere(0.05), N, s * 0.36, 1.14, 0.52), M(G.disque(0.075), C, s * 0.42, 1.34, 0.50, 0, PI), M(G.cyl(0.008, 0.008, 0.2), C, s * 0.40, 1.24, 0.51));
  g.add(M(G.cone(0.085, 0.2, 24), O, 0.24, 1.22, 0.66, PI / 2), M(G.sphere(0.05), N, 0.24, 1.22, 0.52)); const osier = mat('#C08A4A', { roughness: 0.85 }); for (let i = 0; i < 5; i++) g.add(M(G.tore(0.19 + i * 0.012, 0.016), osier, 0, 0.70 + i * 0.055, 0.98, PI / 2, 0, 0, [1.25, 0.9, 1])); g.add(M(G.cyl(0.2, 0.18, 0.02), osier, 0, 0.68, 0.98, 0, 0, 0, [1.2, 1, 0.9])); for (const [c, x, y, z] of [['#FF7AB8', -0.08, 0.86, 0.95], ['#7DD3FC', 0.10, 0.85, 1.02], ['#FACC15', 0.01, 0.94, 0.98]]) g.add(M(G.sphere(0.095), mat(c, { roughness: 0.9 }), x, y, z)); for (const s of [-1, 1]) g.add(M(G.cyl(0.007, 0.007, 0.34), O, s * 0.05, 1.02, 0.97, 0.5, 0, s * 0.5));
  const mat_ = M(G.cyl(0.010, 0.010, 1.15), C, -0.30, 1.05, -0.80), fanion = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.26, 8, 1), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8, map: toile(230, 130, (x, l, h) => { x.fillStyle = '#FFD23F'; x.fillRect(0, 0, l, h); x.fillStyle = '#B7213F'; x.font = '700 52px Inter, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('MAMIE', l / 2, h / 2 + 4); }) })); fanion.position.set(-0.30, 1.48, -1.03); fanion.rotation.y = PI / 2; g.add(mat_, fanion); g.userData.fanion = fanion; g.userData.siege = V(0, 0.37, 0.12); return g;
}
/** un burger de la taille d'une table */
function burger() {
  const g = new THREE.Group(), P = mat('#D98B3A', { roughness: 0.55 }), S = mat('#5a2c16', { roughness: 0.8 }), F = mat('#FFC23A', { roughness: 0.45 }), L = mat('#5FBF3F', { roughness: 0.6, side: THREE.DoubleSide }), T = mat('#D93A2B', { roughness: 0.35 }), tour_ = (pts, m, y) => M(new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), 56), m, 0, y, 0);
  g.add(tour_([[0, 0], [0.92, 0], [1.04, 0.08], [1.05, 0.20], [0.98, 0.26], [0, 0.26]], P, 0), tour_([[0, 0], [1.02, 0], [1.10, 0.08], [1.02, 0.18], [0, 0.18]], S, 0.27)); g.add(M(G.rond(1.62, 0.045, 1.62, 0.02), F, 0, 0.475, 0, 0, PI / 4)); const v = new THREE.CylinderGeometry(1.08, 1.16, 0.10, 90, 1, true), p = v.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.05 * Math.sin(a * 11), y = p.getY(i) + 0.045 * Math.sin(a * 17); p.setXYZ(i, p.getX(i) * k, y, p.getZ(i) * k); } v.computeVertexNormals(); g.add(M(v, L, 0, 0.53, 0), M(G.cyl(0.9, 0.9, 0.07, 48), T, 0, 0.57, 0));
  g.add(tour_([[0, 0], [1.02, 0], [1.08, 0.08], [1.02, 0.28], [0.80, 0.50], [0.45, 0.64], [0, 0.68]].map(([a, b]) => [Math.max(0.001, a), b]), P, 0.62)); const s = mat('#FFF0C8', { roughness: 0.6 }); for (let i = 0; i < 46; i++) { const a = i * 2.4, r = 0.13 + 0.78 * Math.sqrt(i / 46), h = 0.62 + 0.66 * Math.sqrt(Math.max(0, 1 - (r / 1.06) ** 2)); g.add(M(G.sphere(0.034, 8, 6), s, Math.cos(a) * r, h, Math.sin(a) * r, 0, a, 0, [1.5, 0.55, 0.9])); } g.userData.siege = V(0, 1.28, 0); return g;
}
/** une pizza volante */
function pizza() {
  const g = new THREE.Group(), dessus = toile(512, 512, (x, l) => { const c = l / 2; x.fillStyle = '#C8752B'; x.fillRect(0, 0, l, l); const f = x.createRadialGradient(c, c, 10, c, c, c * 0.94); f.addColorStop(0, '#F7C64B'); f.addColorStop(0.86, '#F0A93A'); f.addColorStop(1, '#D9572B'); x.fillStyle = f; x.beginPath(); x.arc(c, c, c * 0.93, 0, 7); x.fill(); for (let i = 0; i < 70; i++) { const a = i * 2.4, r = c * 0.88 * Math.sqrt(i / 70); x.fillStyle = i % 3 ? 'rgba(255,240,190,.55)' : 'rgba(214,92,40,.35)'; x.beginPath(); x.ellipse(c + Math.cos(a) * r, c + Math.sin(a) * r, 10 + (i * 7) % 16, 7 + (i * 5) % 11, a, 0, 7); x.fill(); } for (let i = 0; i < 13; i++) { const a = i * 2.4 + 0.5, r = c * 0.76 * Math.sqrt((i + 0.6) / 13), X = c + Math.cos(a) * r, Y = c + Math.sin(a) * r; x.fillStyle = '#8f1f14'; x.beginPath(); x.arc(X, Y, 33, 0, 7); x.fill(); x.fillStyle = '#c9382a'; x.beginPath(); x.arc(X, Y, 29, 0, 7); x.fill(); x.fillStyle = 'rgba(255,190,150,.5)'; for (let k = 0; k < 5; k++) { x.beginPath(); x.arc(X + Math.cos(k * 2.1) * 15, Y + Math.sin(k * 2.1) * 13, 3.4, 0, 7); x.fill(); } } for (let i = 0; i < 9; i++) { const a = i * 1.9 + 1, r = c * (0.24 + 0.07 * i); x.strokeStyle = '#1c1a16'; x.lineWidth = 9; x.beginPath(); x.arc(c + Math.cos(a) * r, c + Math.sin(a) * r, 11, 0, 7); x.stroke(); x.fillStyle = '#3c8f35'; x.beginPath(); x.ellipse(c + Math.cos(a + 0.7) * r, c + Math.sin(a + 0.7) * r, 19, 9, a, 0, 7); x.fill(); } });
  g.add(M(G.cyl(1.22, 1.16, 0.07, 72), [mat('#C8752B', { roughness: 0.8 }), new THREE.MeshStandardMaterial({ map: dessus, roughness: 0.5 }), mat('#B8652A', { roughness: 0.9 })], 0, 0.04, 0), M(G.tore(1.18, 0.085), mat('#CF8136', { roughness: 0.7 }), 0, 0.06, 0, PI / 2)); g.userData.siege = V(0, 0.09, 0); return g;
}
/** la pelote de laine d'un chat géant */
function pelote() {
  const t = toile(1024, 512, (x, l, h) => { x.fillStyle = '#D93C86'; x.fillRect(0, 0, l, h); for (let i = 0; i < 150; i++) { const s = ['#FF7AB8', '#FF5CA6', '#C22A74', '#FF96C8'][i % 4], a = (i * 97) % l, b = (i * 61) % h, p = (i % 5 - 2) * 0.5; x.strokeStyle = s; x.lineWidth = 7; x.beginPath(); x.moveTo(a - 380, b - 380 * p); x.bezierCurveTo(a - 120, b - 60 * p + 46, a + 120, b + 60 * p - 46, a + 380, b + 380 * p); x.stroke(); x.strokeStyle = 'rgba(70,0,40,.28)'; x.lineWidth = 2; x.stroke(); } }); t.wrapS = THREE.RepeatWrapping;
  const g = new THREE.Group(), b = M(new THREE.SphereGeometry(0.82, 48, 32), new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 1.4, roughness: 0.92 }), 0, 0.82, 0); g.add(b); g.userData.siege = V(0, 1.62, 0); g.userData.boule = b; g.userData.rayon = 0.82; return g;
}
/** une boule à facettes : chaque petit miroir a son éclat */
function boule() {
  const g = new THREE.Group(), geo = new THREE.SphereGeometry(0.66, 30, 20).toNonIndexed(), n = geo.attributes.position.count, c = new Float32Array(n * 3), k = new THREE.Color(); for (let i = 0; i < n; i += 6) { const h = Math.random(), v = h < 0.16 ? 2.6 : h < 0.5 ? 0.9 : 0.22 + Math.random() * 0.3; k.set(['#ffffff', '#ff9be6', '#9be7ff', '#ffe9a8', '#c9b6ff'][Math.floor(Math.random() * 5)]).multiplyScalar(v); for (let j = 0; j < 6; j++) c.set([k.r, k.g, k.b], (i + j) * 3); } geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.add(M(geo, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), 0, 0.66, 0), M(G.cyl(0.10, 0.12, 0.10), mat('#d9dde6', { metalness: 0.8, roughness: 0.25 }), 0, 1.35, 0)); g.userData.siege = V(0, 1.38, 0); return g;
}
/** un croissant de lune, avec ses cratères */
function lune() {
  const s = new THREE.Shape(); s.absarc(0, 0, 1.35, -2.25, 1.15, false); s.absarc(-0.62, 0.36, 1.16, 0.93, -2.02, true); const g = new THREE.Group(), geo = new THREE.ExtrudeGeometry(s, { depth: 0.30, bevelEnabled: true, bevelSize: 0.10, bevelThickness: 0.10, bevelSegments: 5, curveSegments: 48 }); geo.translate(0, 1.36, -0.15); g.add(M(geo, new THREE.MeshStandardMaterial({ color: '#FFE39A', roughness: 0.7, emissive: '#FFC95A', emissiveIntensity: 0.9 }))); const c = mat('#E8B955', { roughness: 0.9, emissive: '#C98A2A', emissiveIntensity: 0.4 }); for (const [x, y, r] of [[0.86, 1.16, 0.12], [1.02, 1.62, 0.08], [0.40, 0.42, 0.10], [0.70, 0.74, 0.06]]) g.add(M(G.cyl(r, r, 0.02, 24), c, x, y, 0.262, PI / 2)); g.userData.siege = V(0.30, 0.40, 0); return g;
}
/** le barbecue du chef, prêt à décoller */
function barbecue() {
  const g = new THREE.Group(), R = mat('#C62A1E', { roughness: 0.2 }), N = mat('#1c1a20', { roughness: 0.5, metalness: 0.4 }), C = mat('#c9ced8', { roughness: 0.25, metalness: 0.9 }), braise = vif('#FF7A24', 2.6), bas = M(new THREE.SphereGeometry(0.72, 40, 20, 0, TAU, PI / 2, PI / 2), R, 0, 0.98, 0); bas.material.side = THREE.DoubleSide; g.add(bas, M(G.tore(0.72, 0.03), C, 0, 0.98, 0, PI / 2), M(G.cyl(0.66, 0.66, 0.03, 40), braise, 0, 0.88, 0)); for (let i = -4; i <= 4; i++) g.add(M(G.cyl(0.011, 0.011, 2 * Math.sqrt(0.70 ** 2 - (i * 0.15) ** 2)), C, i * 0.15, 1.0, 0, PI / 2)); for (const a of [0.5, 2.6, 4.7]) g.add(M(G.cyl(0.03, 0.03, 0.95), N, Math.cos(a) * 0.52, 0.40, Math.sin(a) * 0.52, Math.sin(a) * 0.24, 0, -Math.cos(a) * 0.24)); const s = mat('#A8452A', { roughness: 0.4 }); for (const [x, z, r] of [[-0.40, 0.24, 0.5], [0.42, 0.18, -0.3], [0.02, 0.48, 0.1], [-0.30, -0.36, 1.2], [0.36, -0.34, -0.9]]) g.add(M(G.capsule(0.055, 0.26), s, x, 1.06, z, PI / 2, 0, r)); g.userData.siege = V(0, 1.02, 0); return g;
}
/** un haut-de-forme retourné, avec quelque chose dedans */
function chapeau() { const g = new THREE.Group(), N = mat('#15121d', { roughness: 0.35, side: THREE.DoubleSide }); g.add(M(new THREE.LatheGeometry([[0.001, 0.02], [0.78, 0.02], [0.72, 1.10], [0.74, 1.24], [1.20, 1.30], [1.22, 1.34], [0.72, 1.30], [0.68, 1.12], [0.70, 0.08]].map(([a, b]) => new THREE.Vector2(a, b)), 64), N), M(G.cyl(0.735, 0.745, 0.24, 64), mat('#D6223E', { roughness: 0.4 }), 0, 0.98, 0)); g.userData.siege = V(0, 0.1, 0); return g; }
/** une paire de skis, spatules levées */
function skis() { const g = new THREE.Group(), m = mat('#2E9BFF', { roughness: 0.25 }), j = mat('#FFD23F', { roughness: 0.3 }); for (const s of [-1, 1]) { g.add(M(G.rond(0.105, 0.028, 1.65, 0.012), m, s * 0.13, 0.015, 0.05)); for (let i = 0; i < 5; i++) g.add(M(G.rond(0.105, 0.026, 0.09, 0.01), i % 2 ? j : m, s * 0.13, 0.02 + 0.013 * i * i, 0.90 + i * 0.075, -0.13 * i)); g.add(M(G.rond(0.12, 0.05, 0.3, 0.02), j, s * 0.13, 0.05, 0)); } return g; }
/** une vieille américaine étirée : on écarte l'avant et l'arrière, le milieu s'allonge */
function limousine(modele, plus) {
  modele.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(modele, true), c = b.getCenter(V()), d = b.getSize(V()), v = V(); modele.traverse((o) => {
    if (!o.isMesh) return; const a = o.geometry.attributes.position, n = new Float32Array(a.count * 3), inv = o.matrixWorld.clone().invert(); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld); const z = (v.z - c.z) / d.z; v.z += plus * d.z * borne((z - 0.02) / 0.10 + 0.5, 0, 1) - plus * d.z * 0.5; v.applyMatrix4(inv).toArray(n, i * 3); } o.geometry = o.geometry.clone(); o.geometry.setAttribute('position', new THREE.BufferAttribute(n, 3)); o.geometry.computeBoundingSphere(); o.geometry.computeBoundingBox();
  }); return modele;
}

/** une carrosserie bleu canard devient rose bonbon : le rouge et le vert échangent leur place, les chromes ne bougent pas */
function enRose(t) { const i = t.image, c = document.createElement('canvas'); c.width = Math.min(1024, i.width); c.height = Math.min(1024, i.height); const x = c.getContext('2d'); x.drawImage(i, 0, 0, c.width, c.height); const d = x.getImageData(0, 0, c.width, c.height), p = d.data; for (let k = 0; k < p.length; k += 4) { const r = p[k], v = p[k + 1], b = p[k + 2], e = Math.max(0, Math.min(1, (v - r) / 60)); p[k] = r + (Math.min(255, v * 1.65 + 30) - r) * e; p[k + 1] = v + (r * 0.9 + 18 - v) * e; p[k + 2] = b + (Math.min(255, b * 1.05) - b) * e; } x.putImageData(d, 0, 0); const n = new THREE.CanvasTexture(c); n.colorSpace = t.colorSpace; n.wrapS = t.wrapS; n.wrapT = t.wrapT; n.flipY = t.flipY; n.channel = t.channel; n.repeat.copy(t.repeat); n.offset.copy(t.offset); n.anisotropy = 4; return n; }

// ---------------------------------------------------------------- qui arrive comment. `cri` : [à quel moment, quel bruit]
const FAITS = { scooter, burger, pizza, pelote, lune, boule, barbecue, chapeau };
export const ENTREES = {
  albert: { genre: 'ovni', cri: [[0, 'ovniPasse'], [1.0, 'ovniRayon']] },
  mamie: { genre: 'passe', objet: 'scooter', cri: [[0, 'cri:klaxon'], [0.9, 'cri:sonnette']], hoquet: 1, regard: 'avant', arrivee: 1.7 },
  gloria: { genre: 'passe', modele: 'gros_americaine', taille: 7.6, limousine: 0.55, siege: [0, -0.60, -0.02], regard: 'public', cri: [[0, 'cri:klaxon']], photos: 1, large: 0.86 },
  kevin: { genre: 'passe', modele: 'gros_moto2', taille: 2.7, siege: [0, 0, -0.16], cabre: 0.62, regard: 'avant', cri: [[0, 'cri:vroum']], fumee: 1 },
  steeve: { genre: 'passe', modele: 'gros_bolide', taille: 4.4, siege: [0, 0, -0.04], derape: 1.15, regard: 'public', cri: [[0, 'cri:vroum'], [0.8, 'cri:pompiers']], fumee: 2, large: 0.74 },
  harry: { genre: 'passe', modele: 'gros_tracteur', taille: 3.5, siege: [0, 0, 0.02], regard: 'public', hoquet: 1, cri: [[0, 'lot:moteur'], [0.7, 'cri:meuh']], fumee: 1, arrivee: 1.6, large: 0.72 },
  pauline: { genre: 'passe', modele: 'gros_busanglais', taille: 5.2, siege: [0, 0, 0.12], regard: 'public', cri: [[0, 'cri:klaxon'], [0.8, 'cri:fanfare']], confettis: 1, large: 0.92 },
  bernard: { genre: 'passe', modele: 'gros_canot', taille: 5.0, siege: [0, 0, 0.02], vague: 1, regard: 'public', cri: [[0, 'lot:vague'], [0.5, 'cri:corne']], large: 0.76 },
  patrick: { genre: 'passe', objet: 'barbecue', vol: 0.75, flamme: 1, regard: 'public', cri: [[0, 'lot:fusee'], [0.9, 'cri:bruleur']], fumee: 1 },
  regis: { genre: 'passe', objet: 'pizza', vol: 0.45, toupie: 2.4, regard: 'public', cri: [[0, 'lot:chute'], [0.6, 'cri:couic']] },
  cathy: { genre: 'passe', objet: 'pelote', roule: 1, regard: 'avant', cri: [[0, 'cri:couic'], [0.8, 'cri:couic']], fil: '#FF5CA6' },
  bacon: { genre: 'rebond', objet: 'burger', cri: [[0, 'cri:couic']] },
  luna: { genre: 'descend', objet: 'lune', cri: [[0, 'cri:fantome']], couleur: '#C9A7FF' },
  jeanmi: { genre: 'descend', objet: 'boule', boule: 1, cri: [[0, 'cri:arcade']], couleur: '#FF7AD9', danse: 'danse_moonwalk' },
  theo: { genre: 'helico', modele: 'gros_helico', taille: 5.4, cri: [[0, 'lot:helico']], large: 0.86 },
  mangalie: { genre: 'foudre', cri: [[0.1, 'ovniVise'], [0.52, 'boum']], couleur: '#FF5CC8' },
  ella: { genre: 'salto', cri: [[0, 'cri:sifflet_arbitre']] },
  alain: { genre: 'chapeau', objet: 'chapeau', cri: [[0.32, 'lot:impact'], [0.95, 'miroir']] },
  anna: { genre: 'liane', cri: [[0, 'cri:rugit']] },
  lara: { genre: 'ski', cri: [[0, 'lot:chute'], [0.9, 'splash']] },
};
// les personnages faits maison : une entrée tirée de leur nom, toujours la même
const LIBRES = [
  { genre: 'passe', modele: 'gros_van', taille: 4.2, siege: [0, 0, 0], regard: 'public', cri: [[0, 'cri:klaxon']], large: 0.76 }, { genre: 'passe', modele: 'gros_kart', taille: 2.6, siege: [0, 0, -0.1], derape: 1.2, regard: 'public', cri: [[0, 'cri:vroum']], fumee: 2 }, { genre: 'rebond', modele: 'gros_canard', taille: 2.2, cri: [[0, 'cri:couic']] },
  { genre: 'salto', cri: [[0, 'cri:sifflet_arbitre']] }, { genre: 'foudre', cri: [[0.1, 'ovniVise'], [0.52, 'boum']], couleur: '#5CD6FF' }, { genre: 'passe', objet: 'pizza', vol: 0.45, toupie: 2.4, regard: 'public', cri: [[0, 'lot:chute']] },
];
export const entreeDe = (d) => { if (d.creation) { let n = 7; for (const c of String(d.creation.nom || d.nom || d.id)) n = (n * 31 + c.charCodeAt(0)) >>> 0; return LIBRES[n % LIBRES.length]; } return ENTREES[d.perso] || LIBRES[0]; };

/**
 * avant : la scène devant les pupitres ; fumer(p, n, couleur, force), eclater(p, couleurs, n, force, taille) : les effets du plateau ;
 * soucoupe : celle du mini-jeu, elle sert de taxi à Albert ; eclairer(groupe) : lui donne les reflets du plateau
 */
export function creerEntrees({ avant, halo, fumer, eclater, soucoupe, eclairer, preparer }) {
  const prets = new Map();
  /** l'objet d'une entrée, à sa taille, posé sur y = 0 et centré ; `siege` : là où on se tient dessus */
  function charger(F) {
    const cle = F.modele || F.tresor || F.objet; if (!cle) return Promise.resolve(null); const nom = cle + '|' + (F.taille || '') + (F.limousine || ''); if (prets.has(nom)) return prets.get(nom);
    const p = (async () => {
      const g = new THREE.Group(); if (F.objet) { const o = FAITS[F.objet](); g.add(o); Object.assign(g.userData, o.userData); const b = new THREE.Box3().setFromObject(o, true); g.userData.dim = b.getSize(V()); }
      else {
        let m = (F.tresor ? await chargerModele.loader.loadAsync(`/tresors/${F.tresor}.glb`) : await chargerGros(F.modele)).scene.clone(true); if (F.limousine) { m = limousine(m, F.limousine); m.traverse((o) => { if (o.isMesh && o.material.name === 'Body' && o.material.map) { o.material = o.material.clone(); o.material.map = enRose(o.material.map); o.material.roughness = 0.35; } }); } const noir = F.genre === 'helico'; m.traverse((o) => { if (!o.isMesh) return; o.castShadow = true; o.frustumCulled = false; if (noir) { const n = (a) => { const c = a.clone(); c.color.multiplyScalar(0.26); return c; }; o.material = Array.isArray(o.material) ? o.material.map(n) : n(o.material); } });
        m.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(m, true), d = b.getSize(V()), c = b.getCenter(V()), k = F.taille / Math.max(d.x, d.y, d.z), w = new THREE.Group(); w.add(m); w.scale.setScalar(k); w.position.set(-c.x * k, -b.min.y * k, -c.z * k); g.add(w); g.userData.dim = d.multiplyScalar(k); g.updateMatrixWorld(true);
        // on se pose sur ce qu'il y a de plus haut à cet endroit : le toit, la selle, le capot
        const S = F.siege || [0, 0, 0], r = new THREE.Raycaster(V(S[0] * d.x, 40, S[2] * d.z), V(0, -1, 0)), t = r.intersectObject(g, true)[0]; g.userData.siege = V(S[0] * d.x, (t ? t.point.y : d.y) + S[1], S[2] * d.z); if (noir) { g.userData.rotors = []; m.traverse((o) => { if (o.name && /rotor/i.test(o.name)) g.userData.rotors.push(o); }); }
      }
      // loin des projecteurs, un objet garde un peu de sa couleur
      g.traverse((o) => { if (!o.isMesh) return; const un = (a) => { if (!a.isMeshStandardMaterial || a.emissiveMap || a.emissive.getHex()) return a; const c = a.clone(); c.emissive.set(c.map ? '#ffffff' : c.color); c.emissiveMap = c.map || null; c.emissiveIntensity = F.genre === 'helico' ? 0.1 : 0.26; return c; }; o.material = Array.isArray(o.material) ? o.material.map(un) : un(o.material); });
      if (eclairer) eclairer(g); if (preparer) await preparer(g); return g;
    })().catch((e) => { console.warn('entrée', cle, e); return null; }); prets.set(nom, p); return p;
  }

  // le jet de flammes du barbecue, et le halo de tout ce qui brille
  const flamme = () => { const g = new THREE.Group(), geo = new THREE.ConeGeometry(0.5, 1, 26, 1, true); geo.translate(0, -0.5, 0); for (const [c, k, s] of [['#FF6A1E', 2.6, 1], ['#FFE0A0', 3.4, 0.5]]) { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); m.rotation.x = PI; m.scale.set(s, 1.5 * s + 0.4, s); g.add(m); } g.scale.y = -1; return g; };
  const lueur = (c, t, o = 0.8) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color: c, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); s.scale.setScalar(t); return s; };

  /** une entrée prête à jouer. `but` : { p, a } la place derrière le pupitre ; `cote` : -1 il vient de la gauche, 1 de la droite */
  function lancer(F, but, cote, objet) {
    const g = new THREE.Group(), extra = {}, R = { p: V(), a: but.a, rx: 0, rz: 0, e: 1, vu: true, devant: true, clip: null, regard: V() }, zV = but.p.z + 2.75, xV = (9.6 - zV) * 0.667 * 0.76, voie = V(borne(but.p.x * 0.96, -xV, xV), SOL, zV), w = V(), d = V(), S = V(), dim = objet ? objet.userData.dim : V(1, 1, 1), jetables = []; avant.add(g); if (objet) { if (eclairer) eclairer(objet); objet.visible = true; objet.position.set(0, 0, 0); objet.rotation.set(0, 0, 0); objet.scale.setScalar(1); g.add(objet); }
    let saut = { t0: 1.25, d: 0.62, h: 1.7, tours: 1 }, dernier = -1, depart = null; const siege = () => (objet ? objet.localToWorld(w.copy(objet.userData.siege || V())) : w.copy(voie));
    /** le saut jusqu'à la place : un arc, une pirouette, et on se reçoit */
    function sauter(t) {
      const k = borne((t - saut.t0) / saut.d); if (!depart) depart = { p: R.p.clone(), a: R.a }; R.p.lerpVectors(depart.p, but.p, k); R.p.y += saut.h * 4 * k * (1 - k); const da = Math.atan2(Math.sin(but.a - depart.a), Math.cos(but.a - depart.a)); R.a = depart.a + da * doux(k); R.rx = -TAU * saut.tours * doux(k); R.rz = 0; R.e = 1; R.devant = !(k > 0.5 && R.p.y < SOL + 1.12); if (k >= 1) { R.p.copy(but.p); R.a = but.a; R.rx = 0; R.devant = false; } return k >= 1;
    }
    const trajet = (pts) => new THREE.CatmullRomCurve3(pts.map((p) => (p.isVector3 ? p : V(...p))), false, 'centripetal');

    const GENRES = {
      // ---- il traverse le plateau, freine devant son pupitre, son passager saute, et ça repart de l'autre côté
      passe() {
        const ta = F.arrivee || 1.35, vol = F.vol || 0, C = trajet([[cote * 14, SOL + vol * 3.2, 3.0], [cote * 7.4, SOL + vol * 1.6, 1.9], voie.clone().setY(SOL + vol), [-cote * 7.6, SOL + vol * 1.8, 2.1], [-cote * 15, SOL + vol * 4.5, 3.2]]), tan = V(); saut = { t0: ta - 0.06, d: 0.62, h: 1.35, tours: F.regard === 'avant' && F.hoquet ? 1 : 1 }; if (F.flamme) { extra.feu = flamme(); objet.add(extra.feu); extra.feu.position.y = 0.30; objet.add(lueur('#FF8A3A', 2.6, 0.5)); } if (F.fil) { extra.fil = new THREE.Mesh(new THREE.BoxGeometry(1, 0.03, 0.05), mat(F.fil, { roughness: 0.9 })); g.add(extra.fil); } let roule = 0; const avantP = V(cote * 14, 0, 0);
        return (t, dt) => {
          const u = t < ta ? 0.5 * sortie(t / ta, F.hoquet ? 1.35 : 1.75) : 0.5 + 0.5 * borne((t - ta - 0.34) / 1.25) ** 2; C.getPoint(borne(u, 0, 0.9999), objet.position); C.getTangent(borne(u, 0, 0.9999), tan); let cap = Math.atan2(tan.x, tan.z); const frein = Math.sin(PI * borne((t - ta + 0.30) / 0.55)); objet.rotation.order = 'YXZ';
          if (F.derape) cap += -cote * F.derape * doux((t - ta + 0.42) / 0.40) * (1 - doux((t - ta - 0.42) / 0.5)); objet.rotation.set(0.05 * frein, cap, 0); if (F.cabre) { const c = F.cabre * (t < ta ? 1 - doux((t - ta + 0.28) / 0.24) : doux((t - ta - 0.36) / 0.3)); objet.rotation.x = -c; objet.position.y += Math.sin(c) * dim.z * 0.36; }
          if (F.hoquet) { objet.position.y += Math.abs(Math.sin(t * 17)) * 0.035; objet.rotation.z = Math.sin(t * 17) * 0.02; } if (F.vague) { objet.position.y += 0.10 + 0.10 * Math.sin(t * 6); objet.rotation.x += 0.09 * Math.sin(t * 5 + 1) - 0.07 * (1 - frein); objet.rotation.z = 0.08 * Math.sin(t * 4.2); } if (F.vol) { objet.position.y += 0.07 * Math.sin(t * 7); objet.rotation.z = 0.10 * Math.sin(t * 5); if (F.toupie) objet.rotation.y = t * F.toupie * (t < ta ? 1 : 1 + 3 * (t - ta)); }
          if (F.roule) { roule += Math.hypot(objet.position.x - avantP.x, objet.position.z - avantP.z) / objet.userData.rayon; objet.userData.boule.rotation.set(roule, 0, 0); } avantP.copy(objet.position); if (extra.feu) extra.feu.scale.set(1, -(0.9 + 0.25 * Math.sin(t * 61) + 0.15 * Math.sin(t * 97)), 1); if (extra.fil) { const x0 = cote * 14, x1 = objet.position.x; extra.fil.position.set((x0 + x1) / 2, SOL + 0.03, objet.position.z); extra.fil.scale.x = Math.max(0.01, Math.abs(x1 - x0)); }
          objet.updateMatrixWorld(true); if (objet.userData.fanion) objet.userData.fanion.rotation.z = 0.12 * Math.sin(t * 13);
          if (dt > 0 && t < ta + 0.1 && Math.random() < dt * (F.vague ? 34 : 13 * (F.fumee || 0.5))) fumer(objet.localToWorld(d.set((Math.random() - 0.5) * dim.x, 0.1, -dim.z * 0.42)), F.vague ? 2 : 1, F.vague ? '#d9f3ff' : F.flamme ? '#e8d0c0' : '#d8d3e6', F.vague ? 1.1 : 0.5); if (F.fumee > 1 && frein > 0.2 && Math.random() < dt * 40) fumer(objet.localToWorld(d.set((Math.random() - 0.5) * dim.x, 0.1, (Math.random() - 0.5) * dim.z)), 1, '#e6e2f0', 0.9);
          if (t < saut.t0) { R.p.copy(siege()); R.a = F.regard === 'avant' ? cap : 0.35 * Math.sin(t * 2) - cote * 0.35; R.rx = F.cabre ? objet.rotation.x * 0.5 : 0.06 * frein; R.rz = -cote * 0.09 * (1 - borne(t / ta)) * (F.regard === 'avant' ? 0 : 1); R.devant = true; } else sauter(t);
        };
      },
      // ---- à dos de burger : trois bonds, et le dernier l'envoie à sa place
      rebond() {
        const x0 = voie.x + cote * 8.4, T = 0.46, h0 = dim.y; saut = { t0: T * 3, d: 0.66, h: 2.1, tours: 2 };
        return (t) => {
          const n = Math.min(3, Math.floor(t / T)), k = borne(t / T - n), x = t < T * 3 ? mix(x0, voie.x, t / (T * 3)) : voie.x - cote * 9 * borne((t - T * 3) / 1.5) ** 1.4, b = t < T * 3 ? Math.sin(PI * k) * (1.5 - 0.15 * n) : Math.abs(Math.sin(PI * (t - T * 3) / 0.5)) * 1.1 * Math.exp(-(t - T * 3) * 0.4), tasse = Math.exp(-((k < 0.5 ? k : 1 - k) * T) * 16) * 0.34; if (n !== dernier && t > 0.05 && n) { dernier = n; fumer(V(x, SOL + 0.05, voie.z), 8, '#ffe9c8', 0.8); }
          objet.position.set(x, SOL + b, voie.z); objet.scale.set(1 + tasse * 0.5, 1 - tasse, 1 + tasse * 0.5); objet.rotation.set(0, t * 1.6, 0.10 * Math.sin(t * 6)); objet.updateMatrixWorld(true); if (t < saut.t0) { R.p.copy(objet.userData.siege || V(0, h0 * 0.94, 0)).applyMatrix4(objet.matrixWorld); R.a = 0.3 * Math.sin(t * 3); R.rx = 0; R.rz = 0.14 * Math.sin(t * 7); R.devant = true; } else sauter(t);
        };
      },
      // ---- elle descend du ciel, debout sur la lune ou sur la boule à facettes
      descend() {
        const c = F.couleur || '#ffffff', l = lueur(c, 4.2, 0.75); g.add(l); saut = { t0: 1.45, d: 0.42, h: 0.42, tours: 0 }; if (F.boule) { extra.rais = [...Array(9)].map((_, i) => { const s = lueur(['#FF7AD9', '#7DE3FF', '#FFE27A'][i % 3], 0.5, 0.9); g.add(s); return s; }); } 
        return (t) => { const k = sortie(t / 1.35, 2.2), part = borne((t - 1.62) / 0.9) ** 2, y = mix(9.5, SOL + 1.25, k) + 8.5 * part, x = but.p.x + Math.sin(t * 2.2) * 0.35 * (1 - k); objet.position.set(x, y, but.p.z + 0.05); objet.rotation.set(0, F.boule ? t * 1.8 : 0.14 * Math.sin(t * 2), F.boule ? 0 : 0.07 * Math.sin(t * 2.6)); objet.updateMatrixWorld(true); l.position.set(x, y + dim.y * 0.5, but.p.z - 0.4); l.scale.setScalar(4.2 + 0.4 * Math.sin(t * 9)); if (extra.rais) extra.rais.forEach((s, i) => { const a = t * 2.2 + i / 9 * TAU, r = 1.1 + 0.8 * ((i * 7) % 5) / 5; s.position.set(x + Math.cos(a) * r, y + dim.y * 0.5 + Math.sin(a * 1.7) * r * 0.7, but.p.z + Math.sin(a) * 0.4); }); if (t < saut.t0) { R.p.copy(siege()); R.a = but.a; R.rx = 0; R.rz = 0.04 * Math.sin(t * 5); R.devant = true; } else sauter(t); };
      },
      // ---- la soucoupe le dépose dans son rayon
      ovni() {
        const haut = 3.9; return (t) => { const a = sortie(t / 0.95, 2.6), part = borne((t - 2.05) / 0.8) ** 2, p = d.set(but.p.x + cote * 12 * (1 - a) - cote * 13 * part, haut + 4.5 * (1 - a) + 6 * part, but.p.z + 0.1), k = doux((t - 0.95) / 0.12) * (1 - doux((t - 1.95) / 0.15)); soucoupe.montrer(p, t, { roulis: cote * (0.5 * (1 - a) - 0.6 * part), k, l: 0.86 }); const u = borne((t - 1.02) / 0.95); R.vu = t > 1.02; R.p.copy(but.p); R.p.y += 2.9 * (1 - doux(u)); R.a = but.a + 7 * (1 - sortie(u)); R.rz = 0.2 * Math.sin(t * 6) * (1 - u); R.e = mix(0.35, 1, doux(u * 3)); R.devant = false; };
      },
      // ---- l'hélicoptère noir, et la corde
      helico() {
        const corde = M(new THREE.CylinderGeometry(0.018, 0.018, 1, 8), mat('#cfc7b0')); g.add(corde); const y0 = 4.25, phare = lueur('#ffffff', 1.5, 0.9), feuR = lueur('#ff3b30', 0.9, 0.9), feuV = lueur('#37e36b', 0.8, 0.9), cone = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 1.15, 1, 40, 1, true), new THREE.MeshBasicMaterial({ color: '#dfe9ff', transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false })); g.add(phare, feuR, feuV, cone); return (t) => { const a = sortie(t / 1.0, 2.2), part = borne((t - 1.95) / 1.1) ** 2, p = objet.position.set(but.p.x + cote * 13 * (1 - a) - cote * 15 * part, SOL + y0 - 0.6 + 2.2 * (1 - a) + 3.5 * part + 0.08 * Math.sin(t * 5), but.p.z + 0.5); objet.rotation.order = 'YXZ'; objet.rotation.set(0.22 * (1 - a) + 0.20 * part, -cote * (PI / 2 - 0.5 * a), 0.05 * Math.sin(t * 3)); for (const r of objet.userData.rotors || []) r.rotation.y = t * 38; phare.position.set(p.x, p.y + 0.15, p.z + 0.9); feuR.position.set(p.x + cote * 1.9, p.y + 1.1, p.z + 0.2); feuV.position.set(p.x - cote * 0.9, p.y + 0.5, p.z + 0.9); feuR.material.opacity = Math.sin(t * 22) > 0 ? 0.95 : 0.1; cone.position.set(p.x, SOL + (p.y - SOL) / 2, p.z); cone.scale.y = p.y - SOL; cone.visible = part < 0.3; const bas = SOL + 0.3, u = borne((t - 0.98) / 0.85), h = p.y + 0.4 - bas; corde.visible = t > 0.9 && t < 2.15; corde.position.set(but.p.x, bas + h / 2, but.p.z); corde.scale.y = h; R.vu = t > 0.98; R.p.copy(but.p); R.p.y = mix(p.y - 1.2, but.p.y, u * u * (1.7 - 0.7 * u)); R.a = but.a + 2.6 * (1 - u); R.devant = false; if (Math.random() < 0.14 && t < 2) fumer(V(but.p.x + (Math.random() - 0.5) * 3, SOL + 0.05, but.p.z + 1.4), 1, '#cfcadd', 1.3); };
      },
      // ---- un éclair, une chute, l'onde de choc, et elle bondit par-dessus son pupitre
      foudre() {
        const c = F.couleur, eclair = new THREE.Group(), onde = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 72), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(2.4), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false })), aura = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.55, 3.4, 40, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.6), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false })), l = lueur(c, 3.4, 0); onde.rotation.x = -PI / 2; g.add(eclair, onde, aura, l); saut = { t0: 1.12, d: 0.60, h: 1.9, tours: -1 };
        for (let i = 0; i < 3; i++) { let a = V(voie.x + (i - 1) * 1.6, 9, voie.z - 1); for (let k = 0; k < 9; k++) { const b = V(mix(a.x, voie.x, 0.18) + (Math.random() - 0.5) * 0.9, 9 - (k + 1) * 0.98, voie.z + (Math.random() - 0.5) * 0.4), m = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, a.distanceTo(b), 6), vif(i % 2 ? '#ffffff' : c, 4)); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); eclair.add(m); a = b; } }
        return (t) => { const u = borne((t - 0.26) / 0.26), choc = t - 0.52; eclair.visible = t < 0.56 && Math.sin(t * 75) > -0.3; R.vu = t > 0.26; if (choc > 0 && dernier < 0) { dernier = 1; fumer(voie, 22, '#ffe3f6', 1.3); eclater(voie.clone().setY(0.5), [c, '#ffffff', '#FFE27A'], 24, 5, 0.5); } onde.visible = choc > 0 && choc < 0.8; onde.position.copy(voie).setY(SOL + 0.03); onde.scale.setScalar(0.3 + 5.4 * sortie(choc / 0.7)); onde.material.opacity = 1 - borne(choc / 0.75); aura.position.copy(voie).setY(SOL + 1.6); aura.rotation.y = t * 9; aura.scale.set(1 + 0.1 * Math.sin(t * 40), 1, 1 + 0.1 * Math.cos(t * 37)); aura.material.opacity = choc > 0 && t < 1.2 ? 0.34 + 0.12 * Math.sin(t * 50) : 0; l.position.copy(voie).setY(1.2); l.material.opacity = choc > 0 && t < 1.25 ? 0.8 : 0; if (t < saut.t0) { R.p.copy(voie); R.p.y += 8 * (1 - u * u); R.a = 0; R.rx = 0; R.devant = true; } else sauter(t); };
      },
      // ---- trois saltos, et hop
      salto() {
        const x0 = voie.x + cote * 7.2, T = 0.42; saut = { t0: T * 3, d: 0.6, h: 1.9, tours: 1 }; return (t) => { const n = Math.min(2, Math.floor(t / T)), k = borne(t / T - n); if (n !== dernier) { if (dernier >= 0) fumer(V(R.p.x, SOL + 0.03, voie.z), 7, '#fff2dc', 0.6); dernier = n; } if (t < saut.t0) { R.p.set(mix(x0, voie.x, t / (T * 3)), SOL + Math.sin(PI * k) * 1.35, voie.z); R.a = -cote * PI / 2; R.rx = TAU * doux(k); R.devant = true; } else sauter(t); };
      },
      // ---- le chapeau tombe, le lapin s'échappe, et le magicien sort avec trois pirouettes
      chapeau() {
        extra.lapin = null; chargerModele.loader.loadAsync('/tresors/lapin.glb').then((m) => { const o = m.scene.clone(true), b = new THREE.Box3().setFromObject(o, true), h = b.getSize(V()); o.scale.multiplyScalar(0.55 / Math.max(h.x, h.y, h.z)); const w_ = new THREE.Group(); w_.add(o); if (eclairer) eclairer(w_); w_.visible = false; g.add(w_); extra.lapin = w_; }).catch(() => {}); saut = { t0: 1.05, d: 0.70, h: 2.6, tours: 2 }; let pouf = false;
        return (t) => { const u = borne(t / 0.34), a = t - 0.34, tasse = a > 0 ? Math.exp(-a * 9) * Math.cos(a * 26) * 0.22 : 0, fin = borne((t - 1.75) / 0.25); objet.position.set(voie.x, SOL + 7 * (1 - u * u), voie.z); objet.scale.set((1 + tasse * 0.5) * (1 - fin), (1 - tasse) * (1 - fin) + 0.001, (1 + tasse * 0.5) * (1 - fin)); objet.rotation.z = t > 0.45 && t < 1.05 ? 0.05 * Math.sin(t * 60) : 0; if (u >= 1 && dernier < 0) { dernier = 1; fumer(voie, 12, '#cfc6ea', 1); } if (t > 1.02 && !pouf) { pouf = true; fumer(voie.clone().setY(SOL + 1.5), 18, '#ffffff', 0.9); eclater(voie.clone().setY(1.8), ['#FFD23F', '#ffffff', '#B79BFF'], 26, 4.2, 0.45); } if (extra.lapin) { const k = borne((t - 0.55) / 0.75); extra.lapin.visible = k > 0 && k < 1; extra.lapin.position.set(voie.x - cote * 2.6 * k, SOL + 0.9 * (1 - k) + 2.6 * 4 * k * (1 - k) * 0.5, voie.z + 1.2 * k); extra.lapin.rotation.set(-5 * k, -cote * 1.2, 0); } R.vu = t >= 1.05; if (t < saut.t0) { R.p.copy(voie).setY(SOL + 0.4); R.a = 0; R.devant = true; } else { if (!depart) { R.p.copy(voie).setY(SOL + 0.9); R.a = 0; } sauter(t); R.a += 6 * (1 - doux((t - saut.t0) / saut.d)); } };
      },
      // ---- au bout d'une liane, par-dessus tout le monde
      liane() {
        const L = 9.2, haut = SOL + 11.4, liane = new THREE.Group(), v = mat('#5a7a34', { roughness: 0.9 }), f = mat('#3f9a3a', { roughness: 0.8, side: THREE.DoubleSide }); liane.add(M(new THREE.CylinderGeometry(0.035, 0.045, L, 10), v, 0, -L / 2, 0)); for (let i = 0; i < 26; i++) { const y = -L + i * L / 26, a = i * 2.4; liane.add(M(new THREE.CircleGeometry(0.12, 5), f, Math.cos(a) * 0.12, y, Math.sin(a) * 0.12, 0.6, a, 0.4, [0.7, 1.6, 1])); } liane.position.set(voie.x + cote * 0.6, haut, voie.z - 0.4); g.add(liane); saut = { t0: 1.18, d: 0.66, h: 1.0, tours: 1 };
        return (t) => { const a = cote * 1.25 * Math.cos(PI * borne(t / 2.1)) * (t > 2.1 ? -1 : 1); liane.rotation.z = a; liane.visible = t < 2.6; if (t < saut.t0) { R.p.set(liane.position.x + Math.sin(a) * (L - 0.1), haut - Math.cos(a) * (L - 0.1) - 0.95, liane.position.z); R.p.y = Math.max(SOL + 0.25, R.p.y); R.a = -cote * PI / 2 * 0.7; R.rx = 0; R.rz = a * 0.8; R.devant = true; } else sauter(t); };
      },
      // ---- tout schuss : elle arrive en l'air, se reçoit, et freine en couvrant tout le monde de neige
      ski() {
        const K = skis(); if (eclairer) eclairer(K); g.add(K); const C = trajet([[voie.x + cote * 12, 7.6, 2.2], [voie.x + cote * 7.5, 5.4, 1.8], [voie.x + cote * 3.6, SOL, voie.z + 0.6], voie.clone()]), tan = V(); saut = { t0: 1.32, d: 0.62, h: 1.6, tours: 1 };
        return (t, dt) => { const u = borne(t < 0.72 ? (t / 0.72) ** 1.15 * 0.667 : 0.667 + 0.333 * sortie((t - 0.72) / 0.55, 2), 0, 0.9999), p = C.getPoint(u, d); C.getTangent(u, tan); const cap = Math.atan2(tan.x, tan.z), f = doux((t - 1.0) / 0.26), a = cap + cote * 1.35 * f; if (t < saut.t0) { R.p.copy(p).setY(Math.max(SOL, p.y) + 0.05); R.a = a; R.rx = 0.28 * (1 - f) - (p.y > SOL + 0.4 ? -0.10 : 0); R.rz = cote * 0.30 * f; R.devant = true; K.position.copy(R.p).setY(R.p.y - 0.04); K.rotation.set(p.y > SOL + 0.3 ? 0.35 : 0, a, 0, 'YXZ'); } else { const k = t - saut.t0; sauter(t); K.position.y = SOL + 0.05; K.position.x -= cote * dt * 7 * k; K.visible = k < 1.4; } if (dt > 0 && t > 0.7 && t < 1.34 && Math.random() < 0.8) fumer(V(p.x, SOL + 0.1, p.z), f > 0.2 ? 5 : 2, '#ffffff', 0.7 + 1.5 * f); };
      },
    };
    const faire = (GENRES[F.genre] || GENRES.salto)(), larg = F.large || 0.66;
    return {
      R, large: larg, get pose() { return saut.t0 + saut.d; }, duree: F.genre === 'ovni' || F.genre === 'helico' ? 2.0 : saut.t0 + saut.d,
      /** où la caméra doit regarder : entre lui et sa place */
      regard(v) { return v.copy(R.vu ? R.p : objet ? objet.position : voie).setY(borne((R.vu ? R.p.y : 2.4) + 0.9, 1.2, 3.4)); },
      avancer(t, dt) { faire(Math.max(0, t), dt); return R; },
      fermer() { if (objet) { objet.removeFromParent(); if (extra.feu) extra.feu.removeFromParent(); } g.traverse((o) => { if (o.isMesh || o.isSprite) jetables.push(o); }); g.removeFromParent(); for (const o of jetables) { if (o.geometry && !o.isSprite) o.geometry.dispose(); for (const m of [].concat(o.material)) m.dispose(); } if (F.genre === 'ovni') soucoupe.cacher(); },
    };
  }
  return { charger, lancer, entreeDe, /** l'intro est finie : on rend la mémoire */ vider() { for (const p of prets.values()) p.then((g) => { if (!g) return; g.removeFromParent(); g.traverse((o) => { if (!o.isMesh) return; o.geometry.dispose(); for (const x of [].concat(o.material)) { const m = x.source || x; for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap']) if (m[k]) m[k].dispose(); m.dispose(); if (m !== x) x.dispose(); } }); }); prets.clear(); if (reglages.tele) oublierGros(['gros_ovni']); } };
}
