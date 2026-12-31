// GUZ — la cabine : son personnage en grand sur une estrade, sous les néons du plateau. On le fait tourner au doigt, on zoome à deux doigts,
// et la vue va d'elle-même sur ce qu'on est en train de changer (les yeux, la coupe, les chaussures…).
import { THREE, animerPerso } from '/commun/persos3d.js';
import { calme } from '/commun/dom.js';

const E = 1.3, V = (x, y, z) => new THREE.Vector3(x, y, z);
// La caméra est celle de l'image du fond (visuels/fond/scene.webp) : les pieds tombent donc pile sur l'estrade. Elle ne bouge pas ; on zoome dans son image, qui dépasse un peu vers le haut.
const L = 1290, H = 1452, DESSUS = 308, FOV = 2 * Math.atan(12 / 62 * H / L) * 180 / Math.PI;
// ce qu'on regarde : [centre, hauteur visible, angle du personnage], d'après sa taille (T), ses yeux (O) — tout en unités de la scène
const CADRES = {
  entier: (T) => [T * 0.5, T * 1.05], corps: (T) => [T * 0.5, T * 1.06], scene: (T) => [T * 0.56, T * 1.28], jambes: (T) => [T * 0.29, T * 0.66], pieds: (T) => [T * 0.085, T * 0.30],
  buste: (T, O) => [O - 0.40, 1.22], tete: (T, O) => [O - 0.02, 0.92], chapeau: (T, O) => [O + 0.03, 0.96], visage: (T, O) => [O - 0.035, 0.62], yeux: (T, O) => [O - 0.005, 0.34], bouche: (T, O) => [O - 0.10, 0.36], oreille: (T, O) => [O - 0.05, 0.60, 1.0], profil: (T, O) => [O - 0.05, 0.60, 1.25],
};

/** la couleur des néons d'après celle de la tenue : une teinte vive, et sa voisine. Une tenue noire, grise ou blanche garde le violet et le bleu du plateau. */
export function neons(hex) {
  const [r, v, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), x = Math.max(r, v, b), n = Math.min(r, v, b), d = x - n; if (!(d > 0.16) || x < 0.22) return ['#8A4DFF', '#3F7BFF'];
  let h = x === r ? ((v - b) / d + 6) % 6 : x === v ? (b - r) / d + 2 : (r - v) / d + 4; h = h / 6 * 360; return [`hsl(${h.toFixed(0)} 92% 62%)`, `hsl(${(h + (h > 200 && h < 330 ? -38 : 34)).toFixed(0)} 92% 58%)`];
}

export function creerCabine(zone, { surBalayage = () => {} } = {}) {
  const toile = zone.querySelector('canvas'), decor = zone.querySelector('.decor-perso'), flou = decor.querySelector('.flou'), coeur = decor.querySelector('.coeur');
  const rendu = new THREE.WebGLRenderer({ canvas: toile, antialias: true, alpha: true, powerPreference: 'high-performance' }), DPR = Math.min(2.5, window.devicePixelRatio || 1); rendu.setPixelRatio(DPR);
  rendu.toneMapping = THREE.NeutralToneMapping; rendu.toneMappingExposure = 0.90; rendu.shadowMap.enabled = true; rendu.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(FOV, L / H, 0.5, 40), pleine = cam.clone(); for (const c of [cam, pleine]) { c.position.set(0, 1.5 * E, 5.6 * E); c.rotation.x = -6.3 * Math.PI / 180; c.updateMatrixWorld(); c.updateProjectionMatrix(); }
  scene.environment = new THREE.PMREMGenerator(rendu).fromScene(new THREE.RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.36;
  // un projecteur de face qui fait les ombres, un peu de lumière au niveau des yeux, et deux contre-jours aux couleurs des néons
  const cle = new THREE.SpotLight(0xfff0de, 118, 0, 0.36, 0.7, 2); cle.position.set(2.5, 5.0, 6.2); cle.target.position.set(0, 1.25, 0); cle.castShadow = true; cle.shadow.mapSize.set(1024, 1024); cle.shadow.radius = 3; cle.shadow.bias = -0.0004; cle.shadow.normalBias = 0.018; cle.shadow.camera.near = 3; cle.shadow.camera.far = 14;
  const yeux = new THREE.DirectionalLight(0xffffff, 0.55), ciel = new THREE.HemisphereLight(0xfff4ea, 0x32265c, 0.44), cA = new THREE.DirectionalLight(0x8a4dff, 3.0), cB = new THREE.DirectionalLight(0x3f7bff, 3.0); yeux.position.set(-1.2, 2.4, 6); cA.position.set(-4, 3.4, -3.4); cB.position.set(4, 2.8, -3.2); scene.add(cle, cle.target, yeux, ciel, cA, cB);
  // l'ombre au sol : celle du projecteur, et une tache douce sous les pieds
  const sol = new THREE.Mesh(new THREE.CircleGeometry(0.62 * E, 64), new THREE.ShadowMaterial({ opacity: 0.42, color: 0x05030f })); sol.rotation.x = -Math.PI / 2; sol.position.y = 0.002; sol.receiveShadow = true;
  const tache = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, 'rgba(3,2,12,.85)'); g.addColorStop(0.45, 'rgba(3,2,12,.42)'); g.addColorStop(1, 'rgba(3,2,12,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); const m = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 1.0), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = 0.004; return m; })(); scene.add(sol, tache);

  const doigts = new Map(), horloge = new THREE.Clock(), p_ = V(0, 0, 0), pro = (y) => (1 - p_.set(0, y, 0).project(pleine).y) / 2;
  let perso = null, actif = false, tour = 0, elan = 0, but = null, cadre = 'entier', vu = null, lib = null, l = 0, h = 0, T = 2.3, O = 2.1, touche = 0, geste = null, dernierTap = 0, marges = [0, 0], angle = null, apparait = 1, temps = 0;
  const vise = () => { const [y, k, a] = (CADRES[cadre] || CADRES.corps)(T, O); angle = a == null ? null : a; return lib ? [lib.y, lib.h] : [y, k]; };
  function cadrer(nom, direct) { if (nom) cadre = nom; lib = null; but = vise(); if (angle != null) { tour = Math.atan2(Math.sin(tour), Math.cos(tour)); } else if (nom && Math.abs(Math.atan2(Math.sin(tour), Math.cos(tour))) > 0.5 && performance.now() - touche > 1500) angle = 0; if (direct || !vu) { vu = but.slice(); if (angle != null) { tour = angle; angle = null; } } }
  function poser() {                                      // l'image du fond et la caméra 3D montrent exactement le même morceau
    const [cy, k] = vu, y1 = pro(cy + k / 2), y2 = pro(cy - k / 2), HI = Math.max(1, (h - marges[0] - marges[1]) / (y2 - y1)), LI = HI * L / H, x0 = 0.5 - l / LI / 2, y0 = y1 - marges[0] / HI;
    cam.setViewOffset(L, H, x0 * L, y0 * H, l / LI * L, h / HI * H); const gr = Math.max(1, Math.min(1.4, l * 1.03 / LI)), PX = 0.5, PY = 0.85, dx = -x0 * LI + PX * LI * (1 - gr), dy = -(y0 + DESSUS / H) * HI + (PY + DESSUS / H) * HI * (1 - gr);      // si l'image est moins large que l'écran, elle grandit autour de l'estrade
    decor.style.width = l + 'px'; decor.style.height = (l * (H + DESSUS) / L).toFixed(1) + 'px'; decor.style.transform = `translate3d(${dx.toFixed(2)}px,${dy.toFixed(2)}px,0) scale(${(LI * gr / l).toFixed(4)})`;
    const gros = T * 1.06 / k; const f = Math.max(0, Math.min(1, (gros - 1.12) / 0.9)); flou.style.opacity = f.toFixed(3); coeur.style.opacity = (1 - 0.94 * f).toFixed(3); zone.classList.toggle('large', LI * gr < l * 1.01);
  }
  function image(dt) {
    temps += dt; const a = toile.clientWidth, b = toile.clientHeight; if (!a || !b) return;
    if (a !== l || b !== h) { const premier = !l; l = a; h = b; rendu.setSize(l, h, false); const s = getComputedStyle(zone); marges = [parseFloat(s.getPropertyValue('--marge-haut')) || 0, parseFloat(s.getPropertyValue('--marge-bas')) || 0]; if (premier && but) vu = but.slice(); }
    if (!but) cadrer(cadre, true); const q = 1 - Math.exp(-dt * (doigts.size ? 22 : 6.5)); vu[0] += (but[0] - vu[0]) * q; vu[1] *= Math.pow(but[1] / vu[1], q);
    if (!doigts.size) { elan *= Math.pow(0.03, dt); tour += elan * dt; if (angle != null) { tour += (angle - tour) * (1 - Math.exp(-dt * 5)); if (Math.abs(angle - tour) < 0.01) angle = null; } }
    const libre = performance.now() - touche > 2600 && angle == null && !calme(), berce = libre ? Math.sin(temps * 0.55) * (cadre === 'tete' || cadre === 'chapeau' ? 0.42 : 0.13) : 0;
    if (perso) { apparait = Math.min(1, apparait + dt * 3.2); perso.rotation.y += (tour + berce - perso.rotation.y) * (1 - Math.exp(-dt * (doigts.size ? 40 : 9))); animerPerso(perso, temps, dt); const e = 1 - (1 - apparait) ** 3; perso.scale.setScalar(0.94 + 0.06 * e); toile.style.opacity = e.toFixed(2); }
    poser(); rendu.render(scene, cam);
  }
  function boucle() { if (!actif) return; requestAnimationFrame(boucle); image(Math.min(0.05, horloge.getDelta())); }

  // ------------------------------------------------------------ les doigts
  const ecart = () => { const [a, b] = [...doigts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); }, limite = (y, k) => Math.max(k * 0.30, Math.min(T * 1.12 - k * 0.30, y));
  zone.addEventListener('pointerdown', (e) => { if (e.target.closest('button, a, input')) return; doigts.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { zone.setPointerCapture(e.pointerId); } catch { /* vieux téléphone */ } touche = performance.now(); angle = null; elan = 0; if (doigts.size === 1) geste = { x: e.clientX, y: e.clientY, t: e.timeStamp, tour, seul: true, y0: but ? but[0] : 0 }; if (doigts.size === 2) { if (geste) geste.seul = false; geste = { ...geste, d: ecart(), h: vu[1], y0: vu[0] }; } });
  zone.addEventListener('pointermove', (e) => {
    const d = doigts.get(e.pointerId); if (!d || !geste) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY; touche = performance.now();
    if (doigts.size === 1 && geste.d == null) { tour += dx * 0.0105; elan = dx * 0.0105 * 38; if (but && but[1] < T * 0.9) { const k = but[1], y = limite(but[0] + dy / h * k, k); lib = { y, h: k }; but = [y, k]; } }
    else if (doigts.size === 2) { const z = ecart() / Math.max(20, geste.d), k = Math.max(0.24, Math.min(T * 1.35, geste.h / z)), y = limite(geste.y0 + dy / h * k * 0.5, k); geste.y0 = y; lib = { y, h: k }; but = [y, k]; }
  });
  const lever = (e) => {
    if (!doigts.delete(e.pointerId) || !geste) return; const dx = e.clientX - geste.x, dy = e.clientY - geste.y, dt = e.timeStamp - geste.t;
    if (geste.seul && doigts.size === 0) {
      if (Math.abs(dx) > 46 && dt < 340 && Math.abs(dx) > 1.8 * Math.abs(dy) && surBalayage(dx < 0 ? 1 : -1)) { tour = geste.tour; elan = 0; }
      else if (Math.abs(dx) + Math.abs(dy) < 12 && dt < 260) { const t = e.timeStamp; if (t - dernierTap < 340) { dernierTap = 0; if (vu[1] < T * 0.8) cadrer(null); else { const y = O - 0.035; lib = { y, h: 0.66 }; but = [y, 0.66]; } } else dernierTap = t; }      // deux touches : le visage, puis retour
    }
    if (!doigts.size) geste = null;
  };
  for (const n of ['pointerup', 'pointercancel']) zone.addEventListener(n, lever); zone.addEventListener('wheel', (e) => { e.preventDefault(); if (!but) return; const k = Math.max(0.24, Math.min(T * 1.35, but[1] * Math.exp(e.deltaY * 0.0012))); lib = { y: limite(but[0], k), h: k }; but = [lib.y, k]; }, { passive: false });

  return {
    rendu, scene, lum: { cle, yeux, ciel, cA, cB }, get perso() { return perso; }, get tour() { return tour; }, set tour(v) { tour = v; elan = 0; }, get cadre() { return cadre; },
    /** change de personnage ; `tailles` : { haut, oeil } en mètres */
    poser(p) { if (perso) scene.remove(perso); perso = p; if (p) { scene.add(p); p.rotation.y = tour; apparait = 0; } },
    tailles(f) { if (!f) return; T = f.haut * E + 0.05; O = f.oeil * E; if (!lib) but = vise(); }, cadrer,
    teinter(hex) { const [a, b] = neons(hex); zone.style.setProperty('--fa', a); zone.style.setProperty('--fb', b); cA.color.set(a.replace(/ /g, ', ')); cB.color.set(b.replace(/ /g, ', ')); },
    refaire() { l = h = 0; }, marche(oui) { if (oui && !actif) { actif = true; horloge.getDelta(); requestAnimationFrame(boucle); } actif = oui; }, image,
    /** une photo sans le décor : les ombres au sol disparaissent le temps de la prise */
    async photo(fn) { sol.visible = tache.visible = false; const o = toile.style.opacity; try { return await fn(rendu, scene, perso); } finally { sol.visible = tache.visible = true; toile.style.opacity = o; rendu.setPixelRatio(DPR); l = h = 0; } },
  };
}
