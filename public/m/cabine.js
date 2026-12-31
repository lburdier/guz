// GUZ — la cabine : son personnage en grand sur une estrade, sous les néons du plateau. On le fait tourner au doigt, on zoome à deux doigts,
// et la vue va d'elle-même sur ce qu'on est en train de changer (les yeux, la coupe, les chaussures…).
// Tout tient dans une seule image 3D, décor compris : la page n'a rien d'autre à recalculer, et le téléphone garde du temps pour les doigts.
import { THREE, animerPerso } from '/commun/persos3d.js';
import { calme } from '/commun/dom.js';

const E = 1.3, V = (x, y, z) => new THREE.Vector3(x, y, z);
// La caméra est celle de l'image du fond (visuels/fond/scene.webp) : les pieds tombent donc pile sur l'estrade. Elle ne bouge pas ; on zoome dans son image, qui dépasse un peu vers le haut.
const L = 1290, H = 1452, DESSUS = 308, FOV = 2 * Math.atan(12 / 62 * H / L) * 180 / Math.PI, NUIT = [13 / 255, 9 / 255, 32 / 255];
// ce qu'on regarde : [centre, hauteur visible, angle du personnage], d'après sa taille (T), ses yeux (O) — tout en unités de la scène
const CADRES = {
  entier: (T) => [T * 0.5, T * 1.05], corps: (T) => [T * 0.5, T * 1.06], scene: (T) => [T * 0.56, T * 1.28], jambes: (T) => [T * 0.29, T * 0.66], pieds: (T) => [T * 0.085, T * 0.30],
  buste: (T, O) => [O - 0.40, 1.22], tete: (T, O) => [O - 0.02, 0.92], chapeau: (T, O) => [O + 0.03, 0.96], visage: (T, O) => [O - 0.035, 0.62], yeux: (T, O) => [O - 0.005, 0.34], bouche: (T, O) => [O - 0.10, 0.36], oreille: (T, O) => [O - 0.05, 0.60, 1.0], profil: (T, O) => [O - 0.05, 0.60, 1.25],
};
// du plus fin au plus léger : le téléphone descend d'une marche quand il n'arrive plus à suivre, et s'en souvient
const FINESSES = [2, 1.7, 1.4, 1.15, 1], CLE = 'guz-finesse';

/** la couleur des néons d'après celle de la tenue : une teinte vive, et sa voisine. Une tenue noire, grise ou blanche garde le violet et le bleu du plateau. */
export function neons(hex) {
  const [r, v, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), x = Math.max(r, v, b), n = Math.min(r, v, b), d = x - n; if (!(d > 0.16) || x < 0.22) return ['#8A4DFF', '#3F7BFF'];
  let h = x === r ? ((v - b) / d + 6) % 6 : x === v ? (b - r) / d + 2 : (r - v) / d + 4; h = h / 6 * 360; return [`hsl(${h.toFixed(0)}, 92%, 62%)`, `hsl(${(h + (h > 200 && h < 330 ? -38 : 34)).toFixed(0)}, 92%, 58%)`];
}
const brut = (css, out) => { const c = new THREE.Color(css), o = { r: 0, g: 0, b: 0 }; c.getRGB(o, THREE.SRGBColorSpace); return out.set(o.r, o.g, o.b); };
const LUMIERE = { cle: 118, yeux: 0.55, ciel: 0.44, cA: 3.0, cB: 3.0, tour: 0.36 };

export function creerCabine(zone, { surBalayage = () => {}, surPerte = () => {}, gelee = () => false } = {}) {
  const fin = new AbortController(), S = { signal: fin.signal }, toile = zone.querySelector('canvas'), rendu = new THREE.WebGLRenderer({ canvas: toile, antialias: true, alpha: true, powerPreference: 'high-performance' }), densite = window.devicePixelRatio || 1;
  // on repart de la finesse de la dernière fois, une marche plus haut : le téléphone a peut-être plus de souffle aujourd'hui
  let marche_ = 0; try { marche_ = Math.max(0, Math.min(FINESSES.length - 1, (Number(localStorage.getItem(CLE)) || 0) - 1)); } catch { /* stockage fermé */ } const finesse = () => Math.min(densite, FINESSES[marche_]);
  rendu.setPixelRatio(finesse()); rendu.toneMapping = THREE.NeutralToneMapping; rendu.toneMappingExposure = 0.90; rendu.shadowMap.enabled = true; rendu.shadowMap.type = THREE.PCFShadowMap; rendu.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(FOV, L / H, 0.5, 40), pleine = cam.clone(); for (const c of [cam, pleine]) { c.position.set(0, 1.5 * E, 5.6 * E); c.rotation.x = -6.3 * Math.PI / 180; c.updateMatrixWorld(); c.updateProjectionMatrix(); }
  { const g = new THREE.PMREMGenerator(rendu); scene.environment = g.fromScene(new THREE.RoomEnvironment(), 0.04).texture; g.dispose(); } scene.environmentIntensity = LUMIERE.tour;
  // un projecteur de face qui fait les ombres, un peu de lumière au niveau des yeux, et deux contre-jours aux couleurs des néons
  const cle = new THREE.SpotLight(0xfff0de, LUMIERE.cle, 0, 0.36, 0.7, 2); cle.position.set(2.5, 5.0, 6.2); cle.target.position.set(0, 1.25, 0); cle.castShadow = true; cle.shadow.mapSize.set(1024, 1024); cle.shadow.radius = 3; cle.shadow.bias = -0.0004; cle.shadow.normalBias = 0.018; cle.shadow.camera.near = 3; cle.shadow.camera.far = 14;
  const yeux = new THREE.DirectionalLight(0xffffff, LUMIERE.yeux), ciel = new THREE.HemisphereLight(0xfff4ea, 0x32265c, LUMIERE.ciel), cA = new THREE.DirectionalLight(0x8a4dff, LUMIERE.cA), cB = new THREE.DirectionalLight(0x3f7bff, LUMIERE.cB); yeux.position.set(-1.2, 2.4, 6); cA.position.set(-4, 3.4, -3.4); cB.position.set(4, 2.8, -3.2); scene.add(cle, cle.target, yeux, ciel, cA, cB);
  // l'ombre au sol : celle du projecteur, et une tache douce sous les pieds
  const sol = new THREE.Mesh(new THREE.CircleGeometry(0.62 * E, 64), new THREE.ShadowMaterial({ opacity: 0.42, color: 0x05030f })); sol.rotation.x = -Math.PI / 2; sol.position.y = 0.002; sol.receiveShadow = true;
  const tache = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, 'rgba(3,2,12,.85)'); g.addColorStop(0.45, 'rgba(3,2,12,.42)'); g.addColorStop(1, 'rgba(3,2,12,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); const m = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 1.0), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = 0.004; return m; })(); scene.add(sol, tache);

  // ------------------------------------------------------------ le décor : l'image des néons est en lumière blanche, on lui donne ici ses deux couleurs
  const noire = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); noire.needsUpdate = true;
  const U = { tLum: { value: noire }, tFlou: { value: noire }, tCoeur: { value: noire }, fa: { value: V(0.54, 0.30, 1) }, fb: { value: V(0.25, 0.48, 1) }, nuit: { value: V(...NUIT) }, vue: { value: new THREE.Vector4(0, 0, 1, 1) }, flou: { value: 0 }, bords: { value: 0 }, la: { value: 0 } }, butA = U.fa.value.clone(), butB = U.fb.value.clone();
  const decor = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: U, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: 'uniform vec4 vue; varying vec2 q; void main(){ q = vue.xy + vec2(position.x * .5 + .5, .5 - position.y * .5) * vue.zw; gl_Position = vec4(position.xy, 1., 1.); }',
    fragmentShader: `precision highp float; uniform sampler2D tLum, tFlou, tCoeur; uniform vec3 fa, fb, nuit; uniform float flou, bords, la; varying vec2 q;
      void main(){ vec3 c = nuit; if (la > 0. && q.x >= 0. && q.x <= 1. && q.y >= 0. && q.y <= 1.) {
          float l = 0.; if (flou < .999) l = texture2D(tLum, q).r; if (flou > .001) l = mix(l, texture2D(tFlou, q).r, flou); float g = clamp((dot(q - .5, vec2(.0715, .9285)) + .5 - .10) / .82, 0., 1.);      // le dégradé penche un peu, comme les faisceaux
          c = mix(l * mix(fa, fb, g), vec3(1.), texture2D(tCoeur, q).r * (1. - .94 * flou)); c = mix(c, nuit, bords * (1. - smoothstep(0., .1, q.x) * smoothstep(1., .9, q.x))); c = mix(nuit, c, la); }
        gl_FragColor = vec4(c, 1.); }` })); decor.renderOrder = -1000; decor.frustumCulled = false; scene.add(decor);
  const charger = async (u) => { const r = await fetch(u), b = await r.blob(); let i; try { i = await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch { i = new Image(); i.src = URL.createObjectURL(b); await i.decode(); } const t = new THREE.Texture(i); t.format = THREE.RedFormat; t.flipY = false; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
  Promise.all(['scene', 'scene-flou', 'scene-coeur-l'].map((n) => charger(`/visuels/fond/${n}.webp`))).then(([a, b, c]) => { U.tLum.value = a; U.tFlou.value = b; U.tCoeur.value = c; decorLa = true; reveil(); }).catch(() => { /* sans image, il reste la nuit violette */ });

  const doigts = new Map(), horloge = new THREE.Clock(), p_ = V(0, 0, 0), pro = (y) => (1 - p_.set(0, y, 0).project(pleine).y) / 2;
  let perso = null, actif = false, decorLa = false, tour = 0, elan = 0, but = null, cadre = 'entier', vu = null, lib = null, l = 0, h = 0, T = 2.3, O = 2.1, touche = -1e9, geste = null, dernierTap = 0, marges = [0, 0], angle = null, apparait = 1, temps = 0, jour = 1, butJour = 1, demande_ = 0, ombre = 0, reveille = 0, aTailler = true, dernierRendu = 0, avantT = 0, lent = 16.7, essai = null, fige = false, cout = 3, defile = -1e9, duree = 0; const ecarts = [];
  const reveil = () => { reveille = performance.now() + 500; };
  const vise = () => { const [y, k, a] = (CADRES[cadre] || CADRES.corps)(T, O); angle = a == null ? null : a; return lib ? [lib.y, lib.h] : [y, k]; };
  function cadrer(nom, direct) { if (nom) cadre = nom; lib = null; but = vise(); reveil(); if (angle != null) { tour = Math.atan2(Math.sin(tour), Math.cos(tour)); } else if (nom && Math.abs(Math.atan2(Math.sin(tour), Math.cos(tour))) > 0.5 && performance.now() - touche > 1500) angle = 0; if (direct || !vu) { vu = but.slice(); if (angle != null) { tour = angle; angle = null; } } }
  function poser() {                                      // l'image du fond et la caméra 3D montrent exactement le même morceau
    const [cy, k] = vu, y1 = pro(cy + k / 2), y2 = pro(cy - k / 2), HI = Math.max(1, (h - marges[0] - marges[1]) / (y2 - y1)), LI = HI * L / H, x0 = 0.5 - l / LI / 2, y0 = y1 - marges[0] / HI;
    cam.setViewOffset(L, H, x0 * L, y0 * H, l / LI * L, h / HI * H); const gr = Math.max(1, Math.min(1.4, l * 1.03 / LI)), PX = 0.5, PY = 0.85, dx = -x0 * LI + PX * LI * (1 - gr), dy = -(y0 + DESSUS / H) * HI + (PY + DESSUS / H) * HI * (1 - gr), large = LI * gr, haute = large * (H + DESSUS) / L;      // si l'image est moins large que l'écran, elle grandit autour de l'estrade
    U.vue.value.set(-dx / large, -dy / haute, l / large, h / haute); const gros = T * 1.06 / k; U.flou.value = Math.max(0, Math.min(1, (gros - 1.12) / 0.9)); U.bords.value = large < l * 1.01 ? 1 : 0;
  }
  function eclairer(dt) {                                 // pendant qu'un personnage se prépare, l'ancien reste dans l'ombre ; le nouveau arrive avec la lumière
    const q = 1 - Math.exp(-dt * 9); jour += (butJour - jour) * q; const j = 0.10 + 0.90 * jour; cle.intensity = LUMIERE.cle * j; yeux.intensity = LUMIERE.yeux * j; ciel.intensity = LUMIERE.ciel * j; scene.environmentIntensity = LUMIERE.tour * j; const c = 1 - Math.exp(-dt * 5); U.fa.value.lerp(butA, c); U.fb.value.lerp(butB, c); if (decorLa && U.la.value < 1) U.la.value = Math.min(1, U.la.value + dt * 4);
  }
  function image(dt) {
    temps += dt; if (aTailler || !l) { const a = toile.clientWidth, b = toile.clientHeight; if (!a || !b) return; aTailler = false; if (a !== l || b !== h) { const premier = !l; l = a; h = b; rendu.setSize(l, h, false); const s = getComputedStyle(zone); marges = [parseFloat(s.getPropertyValue('--marge-haut')) || 0, parseFloat(s.getPropertyValue('--marge-bas')) || 0]; if (premier && but) vu = but.slice(); } }
    if (!but) cadrer(cadre, true); const q = 1 - Math.exp(-dt * (doigts.size ? 22 : 6.5)); vu[0] += (but[0] - vu[0]) * q; vu[1] *= Math.pow(but[1] / vu[1], q);
    if (!doigts.size) { elan *= Math.pow(0.03, dt); tour += elan * dt; if (angle != null) { tour += (angle - tour) * (1 - Math.exp(-dt * 5)); if (Math.abs(angle - tour) < 0.01) angle = null; } }
    const libre = performance.now() - touche > 2600 && angle == null && !calme(), berce = libre ? Math.sin(temps * 0.55) * (cadre === 'tete' || cadre === 'chapeau' ? 0.42 : 0.13) : 0;
    if (perso) { apparait = Math.min(1, apparait + dt * 3.2); perso.rotation.y += (tour + berce - perso.rotation.y) * (1 - Math.exp(-dt * (doigts.size ? 40 : 9))); animerPerso(perso, temps, dt); const e = 1 - (1 - apparait) ** 3; perso.scale.setScalar(0.95 + 0.05 * e); }
    eclairer(dt); poser(); if (ombre-- <= 0) { rendu.shadowMap.needsUpdate = true; ombre = 1; } rendu.render(scene, cam);
  }
  // Le rythme : 60 images par seconde quand on le touche ou qu'il bouge, 30 quand il attend (10 sur un téléphone vraiment lent : le doigt passe d'abord), aucune quand on ne le voit pas ou que la page défile.
  const bouge = () => doigts.size || apparait < 1 || Math.abs(elan) > 0.02 || angle != null || Math.abs(jour - butJour) > 0.02 || (vu && but && (Math.abs(vu[0] - but[0]) > 0.002 || Math.abs(vu[1] / but[1] - 1) > 0.002)) || performance.now() < reveille;
  const couverte = () => h > 0 && scrollY > h - 70 && !doigts.size;
  function boucle(t) {
    if (!actif) return; requestAnimationFrame(boucle); const e = t - avantT; avantT = t;
    if (t - defile < 130 || gelee() || couverte()) { ecarts.length = duree = 0; return; } if (e > 0 && e < 700 && butJour === 1 && apparait >= 1) { ecarts.push(e); duree += e; if (ecarts.length >= 48 || (duree > 2500 && ecarts.length > 6)) juger(); }
    if (t - dernierRendu < (bouge() ? 12.5 : fige && lent > 30 ? 90 : cout > 13 ? 38 : 29)) return; dernierRendu = t;
    const c0 = performance.now(); image(Math.min(0.05, horloge.getDelta())); cout += (performance.now() - c0 - cout) * 0.1;
  }
  const regler = (n) => { marche_ = n; try { localStorage.setItem(CLE, n); } catch { /* stockage fermé */ } const m = n >= 2 ? 512 : 1024; if (cle.shadow.mapSize.x !== m) { cle.shadow.mapSize.set(m, m); if (cle.shadow.map) { cle.shadow.map.dispose(); cle.shadow.map = null; } ombre = 0; } rendu.setPixelRatio(finesse()); aTailler = true; l = h = 0; };
  /** une fenêtre d'une seconde : s'il manque des images, on descend d'une marche ; si ça ne change rien, ce n'était pas la faute de l'image et on remonte */
  function juger() {
    const m = ecarts.slice().sort((x, y) => x - y)[ecarts.length >> 1]; ecarts.length = duree = 0; lent = m; if (fige) return; if (essai && m < essai.m * 0.85) essai = null; else if (essai && essai.pas >= 3) { if (Math.abs(m - 33.4) < 2.5) regler(essai.n); fige = true; return; }      // bloqué à 30 pile : c'est l'économie d'énergie, pas l'image
    if (m < 21) return; let n = marche_; while (n < FINESSES.length - 1 && Math.min(densite, FINESSES[n]) >= finesse() - 0.01) n++; if (n === marche_ || Math.min(densite, FINESSES[n]) >= finesse()) { if (essai && Math.abs(m - 33.4) < 2.5) regler(essai.n); fige = true; return; } essai = essai ? { ...essai, pas: essai.pas + 1 } : { m, n: marche_, pas: 1 }; regler(n);
  }
  // la taille change pendant une animation de la page : on étire l'image en attendant, et on la refait une fois à l'arrivée
  let retaille = 0; const oeil = new ResizeObserver(() => { clearTimeout(retaille); if (!l) { aTailler = true; return; } retaille = setTimeout(() => { aTailler = true; reveil(); }, 90); }); oeil.observe(toile);
  addEventListener('scroll', () => { defile = performance.now(); }, { passive: true, signal: fin.signal });

  // ------------------------------------------------------------ les doigts
  const ecart = () => { const [a, b] = [...doigts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); }, limite = (y, k) => Math.max(k * 0.30, Math.min(T * 1.12 - k * 0.30, y));
  zone.addEventListener('pointerdown', (e) => { if (e.target.closest('button, a, input')) return; doigts.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { zone.setPointerCapture(e.pointerId); } catch { /* vieux téléphone */ } touche = performance.now(); angle = null; elan = 0; if (doigts.size === 1) geste = { x: e.clientX, y: e.clientY, t: e.timeStamp, tour, seul: true, y0: but ? but[0] : 0, v: 0, tv: e.timeStamp }; if (doigts.size === 2) { if (geste) geste.seul = false; geste = { ...geste, d: ecart(), h: vu[1], y0: vu[0] }; } }, S);
  zone.addEventListener('pointermove', (e) => {
    const d = doigts.get(e.pointerId); if (!d || !geste) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY; touche = performance.now(); { const q = Math.max(1, e.timeStamp - geste.tv); geste.tv = e.timeStamp; geste.v += (dx / q - geste.v) * Math.min(1, q / 40); }
    if (doigts.size === 1 && geste.d == null) { tour += dx * 0.0105; elan = dx * 0.0105 * 38; if (but && but[1] < T * 0.9) { const k = but[1], y = limite(but[0] + dy / h * k, k); lib = { y, h: k }; but = [y, k]; } }
    else if (doigts.size === 2) { const z = ecart() / Math.max(20, geste.d), k = Math.max(0.24, Math.min(T * 1.35, geste.h / z)), y = limite(geste.y0 + dy / h * k * 0.5, k); geste.y0 = y; lib = { y, h: k }; but = [y, k]; }
  }, S);
  zone.addEventListener('pointerup', (e) => {
    const d = doigts.get(e.pointerId); if (!d || !geste) return; doigts.delete(e.pointerId); const dx = e.clientX - geste.x, dy = e.clientY - geste.y, dt = e.timeStamp - geste.t, vif = e.timeStamp - geste.tv < 90 ? geste.v : 0;
    if (geste.seul && doigts.size === 0) {
      // un coup de doigt change de personnage, un geste lent le fait tourner
      if (Math.abs(dx) > 34 && Math.abs(dx) > 1.5 * Math.abs(dy) && (dt < 360 || (Math.abs(vif) > 0.55 && vif * dx > 0)) && surBalayage(dx < 0 ? 1 : -1)) { tour = geste.tour; elan = 0; }
      else if (Math.abs(dx) + Math.abs(dy) < 16 && dt < 320) { const t = e.timeStamp; if (t - dernierTap < 360) { dernierTap = 0; if (vu[1] < T * 0.8) cadrer(null); else { const y = O - 0.035; lib = { y, h: 0.66 }; but = [y, 0.66]; } } else dernierTap = t; }      // deux touches : le visage, puis retour
    }
    if (!doigts.size) geste = null;
  }, S);
  // la page s'est mise à défiler sous le doigt : ce n'était pas un geste pour le personnage
  zone.addEventListener('pointercancel', (e) => { if (!doigts.delete(e.pointerId)) return; if (geste && geste.seul && !doigts.size) { tour = geste.tour; elan = 0; } if (!doigts.size) geste = null; }, S);
  zone.addEventListener('wheel', (e) => { e.preventDefault(); if (!but) return; const k = Math.max(0.24, Math.min(T * 1.35, but[1] * Math.exp(e.deltaY * 0.0012))); lib = { y: limite(but[0], k), h: k }; but = [lib.y, k]; reveil(); }, { passive: false, signal: fin.signal });

  // Android reprend parfois la carte graphique quand on change d'appli : la page refait alors une cabine neuve
  toile.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (!fermee) { actif = false; surPerte(); } }, S); let fermee = false;
  const suivante = () => new Promise((ok) => { let f = false; const g = () => { if (!f) { f = true; ok(); } }; requestAnimationFrame(g); setTimeout(g, 60); });
  /** les textures montent une par une et les matières se préparent à part : l'écran ne se fige plus quand un personnage arrive */
  async function preparer(p, encore) {
    const vus = new Set(); p.traverse((o) => { for (const m of [].concat(o.material || [])) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'alphaMap']) if (m[k] && m[k].image && !vus.has(m[k])) vus.add(m[k]); });
    let t0 = performance.now(); for (const t of vus) { if (!encore()) return; rendu.initTexture(t); if (performance.now() - t0 > 7) { await suivante(); t0 = performance.now(); } } try { await Promise.race([rendu.compileAsync(p, cam, scene), new Promise((ok) => setTimeout(ok, 4000))]); } catch { /* la première image s'en chargera */ }
  }
  // dents, langue, yeux et cils ne font pas d'ombre : autant de calculs en moins
  const alleger = (p) => p.traverse((o) => { if (o.isMesh && /^(cr_)?(dents|langue|yeux|cils|sourcils)/.test(/^cr_/.test(o.name) ? o.name : [].concat(o.material)[0].name || '')) o.castShadow = false; });
  const poserPerso = (p) => { if (perso && perso !== p) { scene.remove(perso); perso.traverse((o) => { if (o.isSkinnedMesh && o.skeleton) o.skeleton.dispose(); }); } perso = p; if (p) { scene.add(p); p.rotation.y = tour; apparait = 0; jour = 0.12; butJour = 1; ombre = 0; reveil(); } };

  return {
    rendu, scene, lum: { cle, yeux, ciel, cA, cB }, get perso() { return perso; }, get tour() { return tour; }, set tour(v) { tour = v; elan = 0; }, get cadre() { return cadre; }, get finesse() { return [finesse(), marche_, Math.round(lent * 10) / 10, Math.round(cout * 10) / 10]; },
    /** change de personnage quand il est prêt ; si on en demande un autre entre-temps, celui-ci ne monte pas sur scène */
    async presenter(p) { const n = ++demande_, encore = () => n === demande_ && !fermee; if (perso) butJour = 0.12; reveil(); await p.userData.pret; if (!encore()) return false; if (!p.userData.modele) { butJour = 1; throw new Error('modèle absent'); } await preparer(p, encore); if (!encore()) return false; alleger(p); poserPerso(p); return true; },
    /** `tailles` : { haut, oeil } en mètres */
    tailles(f) { if (!f) return; T = f.haut * E + 0.05; O = f.oeil * E; if (!lib) but = vise(); }, cadrer,
    teinter(hex) { const [a, b] = neons(hex); brut(a, butA); brut(b, butB); cA.color.set(a); cB.color.set(b); reveil(); },
    refaire() { aTailler = true; l = h = 0; reveil(); }, marche(oui) { if (oui && !actif && !fermee) { actif = true; horloge.getDelta(); ecarts.length = duree = 0; reveil(); requestAnimationFrame(boucle); } actif = oui; }, image, reveil,
    /** on entre en jeu : la carte graphique est rendue au téléphone */
    fermer() { fermee = true; actif = false; demande_++; oeil.disconnect(); fin.abort(); if (perso) perso.traverse((o) => { if (o.isSkinnedMesh && o.skeleton) o.skeleton.dispose(); }); perso = null; const neuve = toile.cloneNode(false); toile.replaceWith(neuve); rendu.dispose(); rendu.forceContextLoss(); },
    /** une photo sans le décor : les ombres au sol disparaissent le temps de la prise */
    async photo(fn) { const j = jour; jour = butJour = 1; eclairer(0); sol.visible = tache.visible = decor.visible = false; rendu.shadowMap.needsUpdate = true; rendu.shadowMap.autoUpdate = true; try { return await fn(rendu, scene, perso); } finally { sol.visible = tache.visible = decor.visible = true; rendu.shadowMap.autoUpdate = false; jour = Math.max(j, 0.5); rendu.setPixelRatio(finesse()); aTailler = true; l = h = 0; } },
  };
}
