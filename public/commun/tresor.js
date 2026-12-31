// GUZ — les récompenses en 3D : chargement, vitrine tournante (télé et téléphone).
import { THREE, chargerModele } from '/commun/persos3d.js';
const objets = new Map();
export function creerObjet(id, taille = 1) {
  if (!objets.has(id)) { const p = chargerModele.loader.loadAsync(`/tresors/${id}.glb`); p.catch(() => objets.delete(id)); objets.set(id, p); }
  return objets.get(id).then((g) => { const r = new THREE.Group(), m = g.scene.clone(true); m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } }); r.add(m); r.scale.setScalar(taille); r.userData.e = taille; return r; });
}
/** une petite scène avec l'objet qui tourne ; on le fait pivoter au doigt */
export function vitrine(canvas) {
  const rendu = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); rendu.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); rendu.toneMapping = THREE.ACESFilmicToneMapping; rendu.toneMappingExposure = 1.05;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 20), socle = new THREE.Group(); cam.position.set(0, 0.32, 2.6); cam.lookAt(0, 0, 0); scene.add(socle);
  scene.environment = new THREE.PMREMGenerator(rendu).fromScene(new THREE.RoomEnvironment(), 0.03).texture; scene.environmentIntensity = 0.9; const l = new THREE.DirectionalLight(0xfff0dc, 2.4), r = new THREE.DirectionalLight(0xff5fb0, 2), b = new THREE.DirectionalLight(0x4fa8ff, 2); l.position.set(2, 4, 4); r.position.set(-4, 2, -3); b.position.set(4, 2, -3); scene.add(l, r, b);
  let actif = false, w = 0, h = 0, tour = 0, elan = 0, arrivee = 0, doigt = null, demande = 0; const horloge = new THREE.Clock();
  canvas.addEventListener('pointerdown', (e) => { doigt = e.clientX; canvas.setPointerCapture(e.pointerId); }); canvas.addEventListener('pointermove', (e) => { if (doigt == null) return; elan = (e.clientX - doigt) * 0.012; tour += elan; doigt = e.clientX; }); for (const x of ['pointerup', 'pointercancel']) canvas.addEventListener(x, () => { doigt = null; });
  // si le téléphone n'arrive pas à suivre, l'image s'allège
  let densite = Math.min(2, window.devicePixelRatio || 1), avantT = 0, images = 0, lentes = 0;
  function suivre(t) { const e = t - avantT; avantT = t; if (!(e > 0 && e < 600)) return; images++; if (e > 24) lentes++; if (images < 50 && lentes < 30) return; if (lentes > images * 0.6 && densite > 1) { densite = Math.max(1, densite * 0.78); rendu.setPixelRatio(densite); w = 0; } images = lentes = 0; }
  function boucle(t_) {
    if (!actif) return; requestAnimationFrame(boucle); if (t_) suivre(t_); const dt = Math.min(0.05, horloge.getDelta()), t = horloge.elapsedTime;
    if (canvas.clientWidth && (canvas.clientWidth !== w || canvas.clientHeight !== h)) { w = canvas.clientWidth; h = canvas.clientHeight; rendu.setSize(w, h, false); cam.aspect = w / h; cam.position.z = 2.6 * Math.max(1, 1.05 / cam.aspect); cam.updateProjectionMatrix(); }
    if (doigt == null) { elan *= 0.95; tour += elan + dt * 0.7; } arrivee = Math.min(1, arrivee + dt * 1.5); const k = 1 - Math.pow(1 - arrivee, 3); socle.scale.setScalar(k * (1 + 0.25 * Math.sin(Math.PI * k) * (1 - k))); socle.rotation.y = tour + (1 - k) * 7; socle.position.y = Math.sin(t * 1.8) * 0.02; rendu.render(scene, cam);
  }
  return { montrer(id) { const n = ++demande; arrivee = 0; tour = -0.5; while (socle.children.length) socle.remove(socle.children[0]); creerObjet(id, 1).then((o) => { if (n === demande) { socle.add(o); arrivee = 0; } }); if (!actif) { actif = true; horloge.getDelta(); requestAnimationFrame(boucle); } }, arreter() { actif = false; }, scene, cam, rendu };
}
