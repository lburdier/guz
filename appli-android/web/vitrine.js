// La vitrine : l'objet choisi tourne sur son socle, en 3D. On le fait pivoter au doigt.
import * as THREE from './three.min.js';
const chargeur = new THREE.GLTFLoader(); chargeur.setMeshoptDecoder(THREE.MeshoptDecoder);
const cache = new Map();
const charger = (id) => { if (!cache.has(id)) { const p = chargeur.loadAsync(`tresors/${id}.glb`); p.catch(() => cache.delete(id)); cache.set(id, p); } return cache.get(id); };
function pastille(coeur, bord) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 2, 64, 64, 63); g.addColorStop(0, coeur); g.addColorStop(1, bord); x.fillStyle = g; x.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

/** `zone` donne le haut et le bas (en pixels) de la place laissée à l'objet et à son socle */
export function creerVitrine(toile, { calme = false, zone = (H) => [0, H] } = {}) {
  const rendu = new THREE.WebGLRenderer({ canvas: toile, antialias: true, alpha: true }); rendu.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); rendu.toneMapping = THREE.ACESFilmicToneMapping; rendu.toneMappingExposure = 1.05;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, 0.1, 30); scene.environment = new THREE.PMREMGenerator(rendu).fromScene(new THREE.RoomEnvironment(), 0.03).texture; scene.environmentIntensity = 0.85;
  const cle = new THREE.DirectionalLight(0xfff0dc, 2.4), gauche = new THREE.DirectionalLight(0xff5fb0, 2.2), droite = new THREE.DirectionalLight(0x4fa8ff, 2.2); cle.position.set(2, 4, 4); gauche.position.set(-4, 2, -3); droite.position.set(4, 2, -3); scene.add(cle, gauche, droite);
  // le socle, son anneau de lumière et l'ombre de l'objet
  const couleur = new THREE.Color('#A45CFF'), voulue = couleur.clone(), HAUT = -0.6;
  const socle = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.65, 0.1, 80), new THREE.MeshStandardMaterial({ color: '#2a2154', roughness: 0.3, metalness: 0.5 })); socle.position.y = HAUT - 0.05;
  const anneau = new THREE.Mesh(new THREE.TorusGeometry(0.625, 0.011, 10, 110), new THREE.MeshBasicMaterial({ color: couleur, toneMapped: false })); anneau.rotation.x = Math.PI / 2; anneau.position.y = HAUT - 0.05;
  const lueur = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshBasicMaterial({ map: pastille('rgba(255,255,255,.75)', 'rgba(255,255,255,0)'), color: couleur, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending })); lueur.rotation.x = -Math.PI / 2; lueur.position.y = HAUT - 0.11;
  const ombre = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: pastille('rgba(6,3,22,.9)', 'rgba(6,3,22,0)'), transparent: true, depthWrite: false })); ombre.rotation.x = -Math.PI / 2; ombre.position.y = HAUT + 0.004; scene.add(lueur, socle, anneau, ombre);
  // étincelles : elles montent autour des objets légendaires, et saluent les nouveautés
  const N = 46, P = new Float32Array(N * 3), V = Array.from({ length: N }, () => ({ a: Math.random() * 6.283, r: 0.42 + Math.random() * 0.42, y: Math.random(), v: 0.1 + Math.random() * 0.16 })), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
  const poussiere = new THREE.Points(geo, new THREE.PointsMaterial({ map: pastille('rgba(255,255,255,1)', 'rgba(255,255,255,0)'), color: '#FFE08A', size: 0.042, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); poussiere.frustumCulled = false; scene.add(poussiere);
  const tournant = new THREE.Group(); scene.add(tournant); const NOIR = new THREE.MeshStandardMaterial({ color: '#0c0826', roughness: 0.62, metalness: 0.1, envMapIntensity: 0.35 });
  let actif = false, w = 0, h = 0, tour = -0.45, elan = 0, penche = 0, arrivee = 0, depart = 0, demande = 0, doigt = null, suivant = null, eclat = 0, brille = 0, attend = null; const horloge = new THREE.Clock();
  toile.addEventListener('pointerdown', (e) => { doigt = { x: e.clientX, y: e.clientY }; try { toile.setPointerCapture(e.pointerId); } catch { /* vieux téléphone */ } });
  toile.addEventListener('pointermove', (e) => { if (!doigt) return; elan = (e.clientX - doigt.x) * 0.011; tour += elan; doigt = { x: e.clientX, y: e.clientY }; }); for (const n of ['pointerup', 'pointercancel']) toile.addEventListener(n, () => { doigt = null; });
  function cadrer(l, H, [haut, bas]) { const z = Math.max(1.5 / (bas - haut), 1.42 / l) * H / 0.4987; cam.aspect = l / H; cam.position.set(0, 0.2 * z - 0.1, z); cam.lookAt(0, -0.1, 0); cam.setViewOffset(l, H, 0, H / 2 - (haut + bas) / 2, l, H); cam.updateProjectionMatrix(); }
  function poser(o) {
    const b = new THREE.Box3().setFromObject(o, true), t = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), k = Math.min(1.06 / t.y, 1.14 / Math.max(t.x, t.z, 0.01)), g = new THREE.Group();
    o.position.set(-c.x, -b.min.y, -c.z); g.add(o); g.userData = { k, large: Math.max(t.x, t.z) * k, haut: t.y * k }; return g;
  }
  function avancer(dt, t) {
    couleur.lerp(voulue, Math.min(1, dt * 5)); anneau.material.color.copy(couleur); lueur.material.color.copy(couleur);
    if (depart > 0) { depart = Math.max(0, depart - dt * 6); if (!depart && suivant) { tournant.clear(); tournant.add(suivant); suivant = null; arrivee = 0; } } else arrivee = Math.min(1, arrivee + dt * 1.7);
    const o = tournant.children[0]; if (!doigt) { elan *= Math.pow(0.05, dt); tour += elan * dt * 60 * 0.9 + (calme ? 0 : dt * 0.55); }
    const k = 1 - Math.pow(1 - arrivee, 3), s = depart > 0 ? depart : k * (1 + 0.22 * Math.sin(Math.PI * k) * (1 - k)), leve = 0.055 + (calme ? 0 : Math.sin(t * 1.7) * 0.02);
    tournant.rotation.y = tour + (depart > 0 ? (1 - depart) * 2.4 : (1 - k) * 6); if (o) { o.scale.setScalar(Math.max(0.001, o.userData.k * s)); o.position.y = HAUT + leve + Math.max(0, (0.5 - o.userData.haut * 0.5)) * 0.5; ombre.scale.setScalar(Math.max(0.01, o.userData.large * 1.35 * s)); ombre.material.opacity = 0.62 * s; } else ombre.material.opacity = 0;
    eclat = Math.max(0, eclat - dt * 0.55); const m = poussiere.material; m.opacity += ((eclat > 0 ? 1 : brille) - m.opacity) * Math.min(1, dt * 4);
    for (let i = 0; i < N; i++) { const p = V[i]; p.y = (p.y + p.v * dt * (1 + eclat * 7)) % 1; const r = p.r * (1 + eclat * 0.35); P[i * 3] = Math.cos(p.a + t * 0.12) * r; P[i * 3 + 1] = HAUT + p.y * 1.5; P[i * 3 + 2] = Math.sin(p.a + t * 0.12) * r; } geo.attributes.position.needsUpdate = true;
  }
  // si le téléphone n'arrive pas à suivre, l'image s'allège
  let densite = Math.min(2, window.devicePixelRatio || 1), avantT = 0, images = 0, lentes = 0;
  function suivre(t) { const e = t - avantT; avantT = t; if (!(e > 0 && e < 600)) return; images++; if (e > 24) lentes++; if (images < 50 && lentes < 30) return; if (lentes > images * 0.6 && densite > 1) { densite = Math.max(1, densite * 0.78); rendu.setPixelRatio(densite); w = 0; } images = lentes = 0; }
  function boucle(t) {
    if (!actif) return; requestAnimationFrame(boucle); if (t) suivre(t); const dt = Math.min(0.05, horloge.getDelta());
    const l = toile.clientWidth, H = toile.clientHeight; if (l && (l !== w || H !== h)) { w = l; h = H; rendu.setSize(w, h, false); cadrer(w, h, zone(h)); } if (!w) return;
    avancer(dt, horloge.elapsedTime); rendu.render(scene, cam);
  }
  return {
    /** montre un objet ; `manque` : seulement sa silhouette */
    montrer(id, { teinte, manque = false, legende = false, neuf = false }) {
      const n = ++demande; voulue.set(teinte); brille = legende && !manque ? 0.85 : 0;
      attend = charger(id).then((g) => { if (n !== demande) return; const o = g.scene.clone(true); if (manque) o.traverse((x) => { if (x.isMesh) x.material = NOIR; }); suivant = poser(o); if (!tournant.children[0]) { tournant.add(suivant); suivant = null; arrivee = 0; depart = 0; } else depart = depart || 1; tour = -0.45; elan = 0; if (neuf) eclat = 1; }); return attend;
    },
    marche(oui) { if (oui && !actif) { actif = true; horloge.getDelta(); requestAnimationFrame(boucle); } actif = oui; },
    /** une photo de la vitrine, fond transparent */
    photo(l, H, z) { rendu.setPixelRatio(1); rendu.setSize(l, H, false); cadrer(l, H, z); rendu.render(scene, cam); const c = document.createElement('canvas'); c.width = l; c.height = H; c.getContext('2d').drawImage(toile, 0, 0); rendu.setPixelRatio(densite); w = 0; return c; },
    avancer, scene, cam, rendu, _: { NOIR, tournant, charger, poser, THREE },
  };
}
