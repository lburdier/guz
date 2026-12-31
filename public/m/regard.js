// GUZ — le plateau vu par son personnage, sur le téléphone. Le décor est une image à la ronde prise depuis sa place, avec sa profondeur ; les autres joueurs,
// Guz, Ève et le public sont en 3D. La télé raconte ce que font ses personnages (voir tv/temoin.js) : ici, ils font exactement la même chose au même moment.
import { THREE, creerPerso, suivre, noircir, tacher, essuyer, animerPerso, majTenue, oublierModeles } from '/commun/persos3d.js';
import { calme } from '/commun/dom.js';
import { TEINTE } from '/tv/ambiance.js';
import { SURFACES } from '/tv/decor.js';
import { creerFoule } from '/tv/foule.js';
import { creerFaisceaux } from '/tv/faisceaux.js';
import { creerArrivee, chargerGros } from '/commun/gros.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), S = ([x, y, z]) => V(-y, z, -x), SCENE = 0.2, HUMAIN = 1.04 / 1.3, TAU = Math.PI * 2;
const PLACES = [[0.867, -6.149, -0.942], [2.34, -4.74, -0.673], [3.39, -2.99, -0.404], [3.93, -1.02, -0.135], [3.93, 1.02, 0.135], [3.39, 2.99, 0.404], [2.34, 4.74, 0.673], [0.867, 6.149, 0.942]];
const OEIL = PLACES.map(([x, y, l]) => S([x + Math.cos(l) * 0.60, y + Math.sin(l) * 0.60, 1.86])), DOME = PLACES.map(([x, y, l]) => S([x + Math.cos(l) * 0.12, y + Math.sin(l) * 0.12, SCENE + 1.10]));
// sur la télé, les présentateurs changent de place à chaque plan de caméra. Vu du plateau, ils restent au milieu et parlent aux joueurs.
const HOTES = { guz: { p: S([-1.55, 0.62, SCENE]), a: Math.PI - 0.12 }, eve: { p: S([-1.35, -0.78, SCENE]), a: Math.PI + 0.16 } };
// les faisceaux qui balaient la salle, d'après l'éclairage du moment (mêmes noms que tv/plateau.js)
const FAISCEAUX = { ecoute: 'fete', suspense: 'suspense', buzz: 'cible', viser: 'suspense', bon: 'foule', faux: 'sommeil', boum: 'battle', theme: 'eventail', annonce: 'eventail', mise: 'suspense', battle: 'battle', cadeau: 'cible', fete: 'fete', noir: 'sommeil' };
const FINESSES = [2, 1.6, 1.3, 1, 0.8], borner = (x, a, b) => Math.max(a, Math.min(b, x)), tour = (a) => Math.atan2(Math.sin(a), Math.cos(a)), doux = (x) => { x = borner(x, 0, 1); return x * x * (3 - 2 * x); };

const FOND = `precision highp float; precision highp sampler2D;
in vec2 u; out vec4 sortie;
uniform sampler2D iA, iB, iD, iMur, iDal, iBan; uniform mat3 oeil; uniform vec2 demi, clip; uniform vec3 pc; uniform float sombre, jour, temps, eclat, vMur, vDal, vBan; uniform vec3 lueur;
${TEINTE} ${SURFACES}
vec3 lin(vec3 c){ return pow(max(c, 0.), vec3(2.2)); }
void main(){
  vec3 d = normalize(oeil * vec3((u * 2. - 1.) * demi, -1.)), q = st(d); vec2 e = vec2(atan(q.y, -q.x) * .15915494 + .5, .5 - asin(clamp(q.z, -1., 1.)) * .31830989);
  ivec2 n = textureSize(iD, 0); vec4 p = texelFetch(iD, ivec2(min(e * vec2(n), vec2(n) - 1.)), 0); float k = (p.r * 65280. + p.g * 255.) / 65535., z = 1. / (k * k * (2. - 1. / 60.) + 1. / 60.), m = texture(iD, e).b;
  vec3 c = lin(mix(texture(iA, e).rgb, texture(iB, e).rgb, sombre)); c = teinter(c);
  if (m > .02) {                                                     // un écran : on calcule lequel, et ce qu'il montre en ce moment
    vec3 o = st(pc), x = vec3(0.); float lim = z - .5, cout = 1e6; int sorte = 0; vec2 v = vec2(0.), co = o.xy - vec2(2.4, 0.); float a = dot(q.xy, q.xy), b = dot(co, q.xy), s2 = dot(co, co); vec3 h = toucherMur(o, q); if (h.z > 0. && abs(h.z - z) < 1.2 && h.y > -.02 && h.y < 1.02) { sorte = 2; v = h.xy; cout = 0.; }
    if (sorte == 0) { for (int i = 0; i < 2; i++) { float s = i == 0 ? 1. : -1.; h = toucherDalle(o, q, s); float g = h.z >= lim ? h.z : 1e3 + lim - h.z; if (h.z > 0. && g < cout && abs(h.x - .5) < .53 && abs(h.y - .5) < .54) { cout = g; sorte = 1; v = vec2(clamp(h.x, .002, .998), clamp(h.y, .002, .998) * .5 + (s > 0. ? .5 : 0.)); }
        h = toucherGeant(o, q, s); g = h.z >= lim ? h.z : 1e3 + lim - h.z; if (h.z > 0. && g < cout && abs(h.x - .5) < .53 && abs(h.y - .5) < .54) { cout = g; sorte = 2; v = vec2(.5 + (clamp(h.x, .002, .998) - .5) * .717, clamp(h.y, .002, .998)); } }
      for (int i = 0; i < 4; i++) { float R = i == 0 ? 5.10 : i == 1 ? 5.25 : i == 2 ? 13.328 : 16.728, w = b * b - a * (s2 - R * R); if (w < 0.) continue; float t = (-b + (i == 1 ? -1. : 1.) * sqrt(w)) / a, g = t >= lim ? t : 1e3 + lim - t; if (t <= 0. || g >= cout) continue;
        vec3 y = o + q * t; float l = i < 2 ? (y.z - 7.95) / .8 : (y.z - .30) / .68; if (abs(l - .5) > .56) continue; vec2 r = y.xy - vec2(2.4, 0.); cout = g; sorte = 3; v = vec2((i == 1 ? atan(-r.y, -r.x) : -atan(r.y, r.x)) * (i < 2 ? 5.1 / 12.8 : R / 10.88) - temps * .045, clamp(l, .02, .98)); } }
    if (sorte == 1) x = lin(texture(iDal, vec2(v.x, 1. - v.y)).rgb) * vDal; else if (sorte == 2) x = lin(texture(iMur, vec2(clamp(v.x, .002, .998), 1. - clamp(v.y, .002, .998))).rgb) * vMur; else if (sorte == 3) x = lin(texture(iBan, vec2(v.x, 1. - v.y)).rgb) * vBan * 1.2;
    c = mix(c, c * .2 + x * 1.12, clamp(m, 0., 1.));
  }
  c += lueur * .02 + c * eclat; c *= jour * (1. - .34 * dot(u - .5, u - .5) * 2.); sortie = vec4(pow(clamp(c, 0., 1.), vec3(1. / 2.2)), 1.);
  vec3 w = st(pc) + q * z; z += .5 * smoothstep(10., 12., length(w.xy - vec2(2.4, 0.))); float t = max(z * dot(d, -oeil[2]), clip.x * 1.001); gl_FragDepth = clamp((1. / clip.x - 1. / t) / (1. / clip.x - 1. / clip.y), 0., .999999);
}`;

export function creerRegard({ hote, D, saison, etat, pid, agir, sons, fermer, info = {} }) {
  const toile = hote.querySelector('canvas'), noms = hote.querySelector('.noms'), rendu = new THREE.WebGLRenderer({ canvas: toile, antialias: true, powerPreference: 'high-performance' }), densite = window.devicePixelRatio || 1; let finesse = 0;
  const regler = () => rendu.setPixelRatio(Math.min(densite, FINESSES[finesse])); regler(); rendu.toneMapping = THREE.NeutralToneMapping; rendu.toneMappingExposure = 0.92; rendu.autoClear = false;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 1, 0.08, 70); cam.rotation.order = 'YXZ'; scene.add(cam);
  const noire = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); noire.needsUpdate = true;
  const U = { iA: { value: noire }, iB: { value: noire }, iD: { value: noire }, iMur: { value: noire }, iDal: { value: noire }, iBan: { value: noire }, oeil: { value: new THREE.Matrix3() }, demi: { value: new THREE.Vector2(1, 1) }, clip: { value: new THREE.Vector2(cam.near, cam.far) }, pc: { value: V() }, sombre: { value: 0 }, jour: { value: 0 }, temps: { value: 0 }, eclat: { value: 0 }, vMur: { value: 1 }, vDal: { value: 1 }, vBan: { value: 1 }, lueur: { value: V() }, tA: { value: V(0.64, 0.36, 1) }, tB: { value: V(0.31, 0.61, 1) }, tK: { value: 0 } };
  const fond = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, toneMapped: false, depthFunc: THREE.AlwaysDepth, vertexShader: 'out vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: FOND })); fond.frustumCulled = false; fond.renderOrder = -1000; scene.add(fond);

  // ------------------------------------------------------------ les images
  const enTexture = (i, nette) => { const t = new THREE.Texture(i); t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; void nette; t.needsUpdate = true; return t; };
  async function image(u, large = 0) {
    for (let i = 0; i < 3; i++) { try { const r = await fetch(u); if (r.status === 404) return null; if (!r.ok) throw new Error(u); return await createImageBitmap(await r.blob(), Object.assign({ premultiplyAlpha: 'none', colorSpaceConversion: 'none' }, large ? { resizeWidth: large, resizeHeight: large / 2, resizeQuality: 'high' } : {})); } catch { await new Promise((ok) => setTimeout(ok, 300 + 500 * i)); } } return null;
  }
  const dossiers = saison === 'noel' ? ['/plateau2/pov/noel/', '/plateau2/pov/'] : ['/plateau2/pov/', '/plateau2/pov/noel/']; let place = -1, demande = 0, pretDecor = false, env = null;
  async function sInstaller(n) {
    if (n === place || n < 0) return; place = n; const moi = ++demande, max = rendu.capabilities.maxTextureSize; let L = null; for (const d of dossiers) { L = await Promise.all(['a', 'b', 'd'].map((x) => image(`${d}pov${n}_${x}.webp`, x === 'a' && max < 4096 ? 2048 : 0))); if (L.every(Boolean)) break; L = null; }
    if (moi !== demande || !L || fini) return; const T = L.map((i) => enTexture(i)); for (const t of T) rendu.initTexture(t); for (const [k, t] of [['iA', T[0]], ['iB', T[1]], ['iD', T[2]]]) { const v = U[k].value; U[k].value = t; if (v !== noire) v.dispose(); }
    // la lumière du décor éclaire aussi les personnages : on la prend dans la même image
    const g = new THREE.PMREMGenerator(rendu), e = enTexture(L[1]); e.mapping = THREE.EquirectangularReflectionMapping; e.colorSpace = THREE.SRGBColorSpace; const avant = env, petite = enTexture(L[0]); petite.mapping = THREE.EquirectangularReflectionMapping; petite.colorSpace = THREE.SRGBColorSpace; petite.flipY = false; env = g.fromEquirectangular(petite).texture; scene.environment = env; scene.environmentRotation = new THREE.Euler(0, Math.PI / 2, 0); petite.dispose(); e.dispose(); g.dispose(); if (avant) avant.dispose();
    cam.position.copy(OEIL[n]); U.pc.value.copy(OEIL[n]); if (!pretDecor) { yaw = butYaw = -PLACES[n][2] * 0.8; pitch = butPitch = -0.10; } pretDecor = true;
  }
  const vuEcran = {}; async function ecran(nom, n) { if (vuEcran[nom] === n) return; vuEcran[nom] = n; const i = await image('/api/ecran/' + nom + '?n=' + n); if (!i || fini || vuEcran[nom] !== n) return; const k = { mur: 'iMur', dalles: 'iDal', bandeau: 'iBan' }[nom], t = enTexture(i), v = U[k].value; rendu.initTexture(t); U[k].value = t; if (v !== noire) v.dispose(); }

  // ------------------------------------------------------------ la lumière sur les gens : la face, deux contre-jours aux couleurs du thème, et la poursuite
  const face = new THREE.DirectionalLight(0xfff0de, 2.1), appoint = new THREE.DirectionalLight(0xffffff, 0.35), cA = new THREE.DirectionalLight(0x8a4dff, 1.9), cB = new THREE.DirectionalLight(0x3f7bff, 1.9), ciel = new THREE.HemisphereLight(0xd9d4ff, 0x1a1440, 0.55), poursuite = new THREE.SpotLight(0xffedd0, 0, 0, 0.16, 0.4, 2), braise = new THREE.PointLight(0xff6b1a, 0, 12, 2);
  face.position.copy(S([-9, 0, 9])); cA.position.copy(S([8, -7, 6])); cB.position.copy(S([8, 7, 6])); poursuite.position.copy(S([-8.2, 0, 9])); scene.add(face, appoint, cA, cB, ciel, poursuite, poursuite.target, braise);
  // au repos, à l'accueil, blanc 0,95 ; quand la salle retient son souffle, 0,05 (mêmes réglages que la télé)
  const lum = { but: [0.95, 1.1, 1, 1, 1], v: [0.4, 0.6, 0.6, 1, 1], vitesse: 2.4 }, As = V(0.64, 0.36, 1), Bs = V(0.31, 0.61, 1), A3 = V(0.5, 0.25, 1), B3 = V(0.2, 0.45, 1), moyenne = V(0.45, 0.36, 0.95), coul = new THREE.Color();

  // ------------------------------------------------------------ le public
  const faux = { U: { tZ: { value: noire }, f: { value: new THREE.Vector4(0, 0, 1, 1) }, pc: { value: V() }, pf: { value: V(0, 0, 1) }, de: { value: V() }, ta: { value: new THREE.Vector2(1, 1) }, kFais: { value: 0 }, fais: { value: Array.from({ length: 24 }, () => new THREE.Vector2()) }, faisC: { value: Array.from({ length: 24 }, () => V()) } } };
  const foule = creerFoule({ qualite: 'basse', decor: faux, D, finale: 'c.rgb = max(vec3(0.), c.rgb * 1.5 - .003); c.rgb = clamp((c.rgb * (6.2 * c.rgb + .5)) / (c.rgb * (6.2 * c.rgb + 1.7) + .06), 0., 1.);' }); scene.add(foule.scene, foule.flashs); let vuPublic = 99, avecPublic = true;
  const faisceaux = creerFaisceaux(faux, 'basse'); faisceaux.mesh.renderOrder = 5; faisceaux.mesh.material.uniforms.k.value = 0.55; scene.add(faisceaux.mesh);

  // ------------------------------------------------------------ les gens
  const gens = new Map(), lueur = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,.42)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const halo = (c, t) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: lueur, color: c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); s.scale.setScalar(t); return s; };
  function habiller(g, d) {
    if (g.perso) { scene.remove(g.perso); g.perso.traverse((o) => { if (o.isSkinnedMesh && o.skeleton) o.skeleton.dispose(); }); }
    const p = g.perso = creerPerso({ leger: true, perso: d.perso, couleur: d.teinte, saison: g.hote ? 'noel' === saison ? 'noel' : 'aucune' : saison, creation: d.creation && { ...d.creation, dessinV: d.cv }, dessin: () => new Promise((ok, non) => { const i = new Image(); i.onload = () => ok(i); i.onerror = non; i.src = `/creation/${d.id}/dessin?v=${d.cv}`; }) });
    p.scale.setScalar(HUMAIN); p.visible = false; p.userData.sage = true; scene.add(p); g.pret = false;
    p.userData.pret.then(async () => { if (g.perso !== p || fini) return; p.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = false; }); try { await Promise.race([rendu.compileAsync(p, cam, scene), new Promise((ok) => setTimeout(ok, 3500))]); } catch { /* la première image s'en chargera */ } if (g.perso !== p) return; g.pret = true; if (g.clip) suivre(p, ...g.clip); });
  }
  const ombre = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(2,1,10,.66)'); g.addColorStop(0.5, 'rgba(2,1,10,.36)'); g.addColorStop(1, 'rgba(2,1,10,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); const m = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false }); return () => { const o = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.95), m); o.rotation.x = -Math.PI / 2; o.renderOrder = -5; scene.add(o); return o; }; })();
  const etiquette = (g) => { const e = g.etiquette = document.createElement('div'); e.className = 'nom'; e.innerHTML = '<b></b><span></span>'; noms.append(e); return e; };
  function gerer(id, d) {
    let g = gens.get(id); if (!g) { g = { id, hote: !!HOTES[id], pos: V(), angle: 0, la: false, poste: -1, devant: false, oeil: V(0, 1.5, 4), oeilBut: V(0, 1.5, 4), bouche: 0, dome: null, vu: false, d: null }; gens.set(id, g); etiquette(g); g.ombre = ombre(); }
    const a = g.d; g.d = d; if (!a || !a.creation !== !d.creation || (!d.creation && a.perso !== d.perso)) habiller(g, d); else if (d.creation && (a.cv !== d.cv || JSON.stringify(a.creation) !== JSON.stringify(d.creation))) g.perso.userData.appliquer({ ...d.creation, dessinV: d.cv }); else if (a.teinte !== d.teinte) majTenue(g.perso, d.teinte);
    g.etiquette.firstChild.textContent = d.nom; g.etiquette.lastChild.textContent = d.points || ''; return g;
  }
  /** l'état de la partie change : qui est là, avec quelle tenue et combien de points */
  function majGens() {
    const e = etat(); if (!e) return; const vus = new Set(['guz', 'eve']); for (const h of ['guz', 'eve']) if (!gens.has(h)) gerer(h, { id: h, perso: h, nom: h === 'guz' ? 'Guz' : 'Ève', teinte: h === 'guz' ? '#E8A41C' : '#0FA06E' });
    for (const j of e.joueurs) { vus.add(j.id); gerer(j.id, { id: j.id, perso: j.perso, creation: j.creation, cv: j.cv, teinte: D.couleurs[j.couleur], nom: j.nom, points: j.elimine ? 'K.-O.' : j.energie != null ? j.energie + ' %' : (j.score || 0).toLocaleString('fr-FR') + ' pts' }); }
    for (const [id, g] of gens) if (!vus.has(id)) { scene.remove(g.perso, g.ombre); if (g.dome) scene.remove(g.dome); if (g.piste) scene.remove(g.piste); g.etiquette.remove(); gens.delete(id); } peindreChoix();
  }

  // ------------------------------------------------------------ ce que raconte la télé
  const projectiles = [], fusee = { porteur: null, vol: null, t: 0, o: null }, geoTomate = new THREE.SphereGeometry(1, 20, 14), mTomate = new THREE.MeshStandardMaterial({ color: 0xd8260f, roughness: 0.28 }), rayonT = 0.10; let entendu = false, choc = 0, secousse = 0;
  const teteDe = (g, out = V()) => { const u = g.perso && g.perso.userData; if (u && u.modele && u.tete) return u.tete.getWorldPosition(out); return out.copy(g.pos).setY(g.pos.y + 1.7); };
  const mainDe = (g) => { const m = g.perso && g.perso.userData.modele, h = m && (m.getObjectByName('hand_r') || m.getObjectByName('hand_l')); return h ? h.getWorldPosition(V()) : teteDe(g); };
  function evenement([quoi, ...a]) {
    if (quoi === 'tomate') {                                         // de la main du lanceur jusqu'à la tête visée ; si c'est la nôtre, elle nous arrive en pleine figure
      const [de, vers, duree, cote] = a, g = gens.get(de), c = gens.get(vers); if (!c) return; const m = new THREE.Mesh(geoTomate, mTomate), moi = vers === pid(); m.scale.setScalar(rayonT); scene.add(m); const depart = g ? (de === pid() ? cam.position.clone().add(V(0, -0.25, 0)).add(cam.getWorldDirection(V()).multiplyScalar(0.4)) : mainDe(g)) : teteDe(c).add(V(Math.sin(c.angle) * 2.5 + 0.75 * cote * Math.cos(c.angle), 0.15, Math.cos(c.angle) * 2.5 - 0.75 * cote * Math.sin(c.angle)));
      projectiles.push({ m, depart, c, moi, t: 0, duree: Math.max(0.25, duree) }); if (moi) viser(depart, 1.6, 9); else interet(vers, 3.6, 8);
    } else if (quoi === 'roquette') {
      const [sorte, id, de] = a; if (!fusee.o) fusee.o = creerFusee();
      if (sorte === 'sur') { fusee.porteur = id; fusee.vol = null; fusee.t = 0; if (id) interet(id, 2.6, 4); } else if (sorte === 'vers') { fusee.vol = { de: fusee.o.position.clone(), t: 0, g: gens.get(de) }; fusee.porteur = id; interet(id, 3.4, 6); }
      else { fusee.porteur = null; fusee.vol = null; const g = gens.get(id); choc = 1; secousse = 1; braise.position.copy(g ? (id === pid() ? cam.position : teteDe(g)) : cam.position); braise.intensity = 60; fumer(braise.position); if (id !== pid()) interet(id, 4, 9); }
      fusee.o.visible = !!fusee.porteur;
    } else if (quoi === 'dome') { const [id, c] = a; if (!id) { for (const g of gens.values()) if (g.dome) g.dome.visible = false; return; } const g = gens.get(id); if (!g || g.poste < 0) return; if (!g.dome) { g.dome = halo(c, 0.85); scene.add(g.dome); } g.dome.material.color.set(c); g.dome.position.copy(DOME[g.poste]); g.dome.visible = true; g.domeA = temps; interet(id, 3, 5); }
    else if (quoi === 'danse') { const [id, , c, duree] = a; const g = gens.get(id); if (g) { if (!g.piste) { g.piste = halo(c, 1); g.piste.material.opacity = 0.28; scene.add(g.piste); } g.piste.material.color.set(c); g.pisteFin = temps + duree; if (id !== pid()) interet(id, Math.min(4, duree), 3); } }
    else if (quoi === 'gros') arriverGros(...a);
    else if (quoi === 'public') { const [m, ...x] = a; if (foule[m]) foule[m](...x); } else if (quoi === 'onde') { choc = Math.max(choc, 0.35); } else if (quoi === 'confettis') { fete = !!a[0]; }
  }
  function entendre(s) {
    const D_ = 0; void D_; entendu = true; dernierMot = performance.now();
    if (s.p) for (const [id, x] of Object.entries(s.p)) { const g = gens.get(id); if (!g) continue; g.poste = x[5]; g.la = !!x[4]; g.devant = !!x[6]; if (id === pid() && x[5] >= 0) sInstaller(x[5]); g.but = V(x[0], x[1], x[2]); g.butAngle = x[3]; if (!g.placee) { g.pos.copy(g.but); g.angle = g.butAngle; g.placee = true; } }
    if (s.r) for (const [id, x] of Object.entries(s.r)) { const g = gens.get(id); if (g) g.oeilBut.set(...x); }
    if (s.b) for (const [id, x] of Object.entries(s.b)) { const g = gens.get(id); if (g) { g.bouche = x; if (x > 0.15 && g.hote && temps - (g.parleA || -9) > 5) { g.parleA = temps; interet(id, 3.2, 1); } } }
    if (s.c) for (const [id, nom, fondu, t, allure] of s.c) { const g = gens.get(id); if (!g) continue; g.clip = [nom, fondu, t, allure]; if (g.pret) suivre(g.perso, nom, fondu, t, allure); if (nom === 'vise' && id !== pid()) interet(id, 1.6, 7); }
    if (s.m) for (const [id, sorte, ...x] of s.m) { const g = gens.get(id); if (!g || !g.perso) continue; if (sorte === 't') { tacher(g.perso, x[0], x[1]); if (x[2] && g.perso.userData.tache != null) g.perso.userData.tache = x[2]; } else if (sorte === 'e') essuyer(g.perso); else if (sorte === 'n') noircir(g.perso, x[0]); }
    if (s.l) { lum.nom = s.l[0]; lum.but = s.l.slice(1, 6); lum.vitesse = s.l[8] || 2.4; } if (s.s) { suivi.id = s.s[0]; suivi.k = s.s[1]; } if (s.a) { const a = s.a; As.set(a[0], a[1], a[2]); Bs.set(a[3], a[4], a[5]); U.tK.value = a[6]; A3.set(a[7], a[8], a[9]); B3.set(a[10], a[11], a[12]); moyenne.set(a[13], a[14], a[15]); }
    if (s.e) for (const [nom, n] of Object.entries(s.e)) ecran(nom, n); if (s.v) for (const v of s.v) evenement(v);
  }
  const suivi = { id: null, k: 0 };
  // un gros lot arrive sur le plateau : la même arrivée que sur la télé, au même moment, vue d'ici
  let gros = null, recul = 1; function arriverGros(id, graine, t, fige) {
    if (!id) { if (gros && gros.A) gros.A.fermer(); gros = null; return; } if (gros && gros.id === id) { if (Math.abs(gros.t - t) > 0.12) gros.t = t; if (fige && !gros.fige) { gros.fige = true; if (gros.A) gros.A.figer(true); } return; } if (gros && gros.A) gros.A.fermer();
    const x = D.recompenses.find((r) => r.id === id); if (!x || !x.gros) return; const g = gros = { id, t, A: null, fige: !!fige, pos: V(0, 1.6, 0), large: 3 };
    chargerGros(id, true).then((gltf) => { if (gros !== g || fini) return; const A_ = creerArrivee({ parent: scene, fiche: { ...x.gros, id }, gltf, graine, leger: true, dire: (e) => { if (e === 'pose') { choc = Math.max(choc, 0.6); secousse = 1; } if (e === 'piece' || e === 'pompe') secousse = Math.max(secousse, 0.25); } }); if (g.t > A_.duree) for (let i = 0; i < 20; i++) A_.avancer(A_.duree + i * 0.1, 0.1); rendu.compileAsync(A_.groupe, cam, scene).catch(() => {}); g.A = A_; if (g.fige) A_.figer(true); }).catch(() => {});
  }
  function creerFusee() { const g = new THREE.Group(), B = new THREE.MeshStandardMaterial({ color: 0xf6f4ef, roughness: 0.25 }), R = new THREE.MeshStandardMaterial({ color: 0xe2231a, roughness: 0.2 }), c = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.40, 6, 18), B), n = new THREE.Mesh(new THREE.ConeGeometry(0.145, 0.27, 18), R), f = halo('#ff8a2e', 0.9); n.position.y = 0.45; f.position.y = -0.52; g.add(c, n, f); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU, w = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.24, 0.18), R); w.position.set(Math.sin(a) * 0.19, -0.26, Math.cos(a) * 0.19); w.rotation.y = a; g.add(w); } g.userData.f = f; g.visible = false; scene.add(g); return g; }
  const fumees = []; function fumer(p) { for (let i = 0; i < 9; i++) { const s = halo(i < 4 ? '#ffb04a' : '#8c8894', 0.5); if (i >= 4) s.material.blending = THREE.NormalBlending; s.position.copy(p).add(V((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4)); scene.add(s); fumees.push({ s, t: 0, v: V((Math.random() - 0.5) * 1.6, 0.6 + Math.random(), (Math.random() - 0.5) * 1.6), d: 0.9 + Math.random() * 0.9, g: i < 4 ? 2.4 : 1.7 }); } }
  // les confettis de la fin
  let fete = false; const NB = 140, confettis = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.06, 0.036), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), NB), brins = [], ob = new THREE.Object3D(); for (let i = 0; i < NB; i++) { brins.push({ x: (Math.random() - 0.5) * 7, y: Math.random() * 5, z: (Math.random() - 0.5) * 7, v: 0.7 + Math.random(), r: Math.random() * 6 }); confettis.setColorAt(i, coul.set(['#FF4B3A', '#FFD23F', '#2EE6C5', '#FF7AC6', '#7C8CFF', '#ffffff'][i % 6])); } confettis.visible = false; confettis.frustumCulled = false; scene.add(confettis);

  // ------------------------------------------------------------ où l'on regarde : au doigt, en bougeant le téléphone, ou tout seul vers ce qui se passe
  let yaw = 0, pitch = -0.1, butYaw = 0, butPitch = -0.1, elanY = 0, elanP = 0, auto = true, cible = null, doigts = new Map(), zoom = 1, butZoom = 1, touche = -99, prochain = 0, dernierMot = 0, gyro = null, capAvant = null;
  const angles = (p) => { const d = V().copy(p).sub(cam.position), x = -d.z, y = -d.x; return [Math.atan2(y, -x), Math.atan2(d.y, Math.hypot(x, y))]; };
  const interet = (id, duree, force) => { if (id === pid() || !auto) return; if (cible && cible.fin > temps && cible.force > force) return; cible = { id, fin: temps + duree, force }; }, viser = (p, duree, force) => { if (!auto || (cible && cible.fin > temps && cible.force > force)) return; cible = { p, fin: temps + duree, force }; };
  function balader() {                                               // rien de spécial : le regard se promène, comme quelqu'un qui attend son tour
    const L = [...gens.values()].filter((g) => g.id !== pid() && (g.hote || (g.la && !g.devant))); if (!L.length) return; const d = Math.random(); prochain = temps + 4 + Math.random() * 3; if (d < 0.32) cible = { p: V(cam.position.x * 0.25, 1.75, 3.5), fin: prochain, force: 0 }; else { const g = d < 0.55 && gens.get('guz') ? gens.get('guz') : L[Math.floor(Math.random() * L.length)]; cible = { id: g.id, fin: prochain, force: 0 }; }
  }
  const S_ = { passive: true }, largeurVue = () => cam.fov * Math.PI / 180 * Math.min(1.6, cam.aspect);
  const pointeurs = [['pointerdown', (e) => { if (e.target.closest('button')) return; doigts.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { toile.setPointerCapture(e.pointerId); } catch { /* vieux téléphone */ } touche = temps; elanY = elanP = 0; if (doigts.size === 1) debut = { x: e.clientX, y: e.clientY, t: performance.now() }; if (doigts.size === 2) ecart0 = ecart() / butZoom; }],
    ['pointermove', (e) => { const d = doigts.get(e.pointerId); if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY; touche = temps; if (doigts.size === 2) { butZoom = borner(ecart() / ecart0, 1, 3.2); return; } const k = largeurVue() / toile.clientWidth; if (auto && Math.hypot(e.clientX - debut.x, e.clientY - debut.y) > 9) reglerAuto(false); if (auto) return; butYaw -= dx * k; butPitch = borner(butPitch + dy * k, -1.25, 1.25); yaw = butYaw; pitch = butPitch; elanY = -dx * k * 45; elanP = dy * k * 45; }],
    ['pointerup', (e) => { if (!doigts.delete(e.pointerId)) return; if (performance.now() - debut.t < 260 && Math.hypot(e.clientX - debut.x, e.clientY - debut.y) < 10) toucher(e.clientX, e.clientY); }], ['pointercancel', (e) => { doigts.delete(e.pointerId); }]];
  let debut = { x: 0, y: 0, t: 0 }, ecart0 = 1; const ecart = () => { const [a, b] = [...doigts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); }; for (const [n, f] of pointeurs) toile.addEventListener(n, f, S_);
  function toucher(x, y) { const r = toile.getBoundingClientRect(); let m = null, d0 = 70; for (const g of gens.values()) { if (!g.ecran) continue; const d = Math.hypot(g.ecran[0] - (x - r.left), g.ecran[1] - (y - r.top)); if (d < d0) { d0 = d; m = g; } } if (m) regarder(m.id); }
  /** on choisit quelqu'un : la vue va sur lui et y reste */
  function regarder(id) { const g = gens.get(id); if (!g) return; reglerAuto(false); const [a, b] = angles(teteDe(g)); butYaw = yaw + tour(a - yaw); butPitch = b - 0.06; elanY = elanP = 0; fixe = id; peindreChoix(); }
  let fixe = null; function reglerAuto(oui) { if (auto === oui) return; auto = oui; if (oui) { fixe = null; prochain = 0; } else { cible = null; butYaw = yaw; butPitch = pitch; } if (!oui) fixe = null; peindreChoix(); }
  // l'appli sait comment le téléphone est tenu : le tourner, c'est tourner la tête
  const A = window.GuzAppli, qT = new THREE.Quaternion(), qE = new THREE.Quaternion(), eul = new THREE.Euler(), axeZ = V(0, 0, 1), couche = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -Math.PI / 2);
  function lireCap() {
    if (!gyro) return; let t = ''; try { t = A.cap(); } catch { return; } if (!t) return; const [w, x, y, z, o] = t.split(',').map(Number); qT.set(x, y, z, w).multiply(qE.setFromAxisAngle(axeZ, o * Math.PI / 180)).premultiply(couche); eul.setFromQuaternion(qT, 'YXZ'); const c = [eul.y, eul.x]; if (capAvant && !auto && !doigts.size) { butYaw -= tour(c[0] - capAvant[0]); butPitch = borner(butPitch + (c[1] - capAvant[1]), -1.25, 1.25); } else if (capAvant && Math.abs(tour(c[0] - capAvant[0])) > 0.03) reglerAuto(false); capAvant = c;
  }

  // ------------------------------------------------------------ les boutons : suivre l'action, ou choisir qui regarder
  const choix = hote.querySelector('.qui'); let dessinChoix = '';
  function peindreChoix() {
    const e = etat(); if (!e || !choix) return; const L = e.joueurs.filter((j) => j.id !== pid() && j.connecte), cle = [auto, fixe, ...L.map((j) => j.id + j.perso + j.couleur + (j.cv || ''))].join('|'); if (cle === dessinChoix) return; dessinChoix = cle;
    choix.replaceChildren(); const b = (cls, html, fn, dit, on) => { const x = document.createElement('button'); x.type = 'button'; x.className = cls; x.innerHTML = html; x.setAttribute('aria-label', dit); x.setAttribute('aria-pressed', !!on); x.onclick = () => { sons.S.glisse(); fn(); }; choix.append(x); };
    b('auto', '<i></i>Suivre l\'action', () => reglerAuto(!auto), 'Suivre l\'action', auto); b('face', '<img src="/visuels/persos/guz_tete.webp" alt="">', () => regarder('guz'), 'Regarder Guz', fixe === 'guz');
    for (const j of L) b('face', `<img src="${j.creation ? `/creation/${j.id}/tete?v=${j.cv}` : `/visuels/persos/${j.perso}_tete.webp`}" alt="" style="--c:${D.couleurs[j.couleur]}">`, () => regarder(j.id), 'Regarder ' + j.nom, fixe === j.id);
  }

  // ------------------------------------------------------------ chaque image
  let temps = 0, actif = false, fini = false, l = 0, h = 0, avant = 0, mesures = [], tremble = 0; const t1 = V(), t2 = V(), horizon = () => (l < h ? 2 * Math.atan(Math.tan(24 * Math.PI / 180) * h / l) * 180 / Math.PI : 58);
  function tailler() { const a = toile.clientWidth, b = toile.clientHeight; if (!a || !b || (a === l && b === h)) return; l = a; h = b; rendu.setSize(l, h, false); cam.aspect = l / h; }
  function dessiner(dt) {
    tailler(); if (!l) return; temps += dt; lireCap(); const n = lum.v; for (let i = 0; i < 5; i++) n[i] += ((lum.but[i] ?? 1) - n[i]) * (1 - Math.exp(-dt * lum.vitesse)); const clair = doux((n[0] - 0.05) / 0.80), couleur = borner(n[1], 0.1, 1.5); choc = Math.max(0, choc - dt * 1.7); secousse = Math.max(0, secousse - dt * 1.6); braise.intensity *= Math.exp(-dt * 3.2);
    // le regard
    if (auto) { if (cible && cible.fin < temps) cible = null; if (!cible && temps > prochain) balader(); if (cible) { const g = cible.id && gens.get(cible.id), [a, b] = g ? angles(teteDe(g, t1)) : cible.p ? angles(cible.p) : [butYaw, butPitch]; butYaw = yaw + tour(a - yaw); butPitch = b - 0.05; } }
    else if (!doigts.size) { elanY *= Math.pow(0.02, dt); elanP *= Math.pow(0.02, dt); butYaw += elanY * dt; butPitch = borner(butPitch + elanP * dt, -1.25, 1.25); if (fixe) { const g = gens.get(fixe); if (g) { const [a, b] = angles(teteDe(g, t1)); butYaw = yaw + tour(a - yaw); butPitch = b - 0.06; } } }
    const q = 1 - Math.exp(-dt * (doigts.size ? 60 : gyro && !auto ? 26 : cible && cible.force > 6 ? 6.5 : 3.4)); yaw += (butYaw - yaw) * q; pitch += (butPitch - pitch) * q; zoom += (butZoom - zoom) * (1 - Math.exp(-dt * 10)); tremble += dt * 31;
    const vie = calme() ? 0 : 1, dy = vie * (0.004 * Math.sin(temps * 0.7) + 0.003 * Math.sin(temps * 1.31)) + secousse * secousse * 0.05 * Math.sin(tremble * 2.1), dp = vie * 0.004 * Math.sin(temps * 1.05) + secousse * secousse * 0.05 * Math.sin(tremble * 2.9); cam.rotation.set(pitch + dp, Math.PI - yaw + dy, secousse * secousse * 0.03 * Math.sin(tremble * 1.7)); recul += ((gros && auto && gros.t > 1.5 ? 0.62 : 1) - recul) * (1 - Math.exp(-dt * 1.6)); cam.fov = Math.min(96, 2 * Math.atan(Math.tan(horizon() * Math.PI / 360) / (zoom * recul)) * 180 / Math.PI); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    { const m = cam.matrixWorld.elements; U.oeil.value.set(m[0], m[4], m[8], m[1], m[5], m[9], m[2], m[6], m[10]); const t = Math.tan(cam.fov * Math.PI / 360); U.demi.value.set(t * cam.aspect, t); }
    // la lumière
    U.temps.value = temps; U.sombre.value = 1 - clair; if (pretDecor && U.jour.value < 1) U.jour.value = Math.min(1, U.jour.value + dt * 1.6); U.eclat.value = choc * 1.4; U.lueur.value.copy(moyenne).multiplyScalar(choc * 2); U.vMur.value = 0.92 * borner(n[3], 0.25, 1.15); U.vDal.value = U.vBan.value = borner(n[4], 0.25, 1.1); U.tA.value.lerp(As, 1 - Math.exp(-dt * 2)); U.tB.value.lerp(Bs, 1 - Math.exp(-dt * 2));
    face.intensity = 0.20 + 2.0 * n[0]; appoint.intensity = 0.12 + 0.30 * n[0]; appoint.position.copy(cam.position); ciel.intensity = 0.16 + 0.42 * clair; cA.intensity = cB.intensity = 0.5 + 1.5 * couleur * (0.4 + 0.6 * clair); cA.color.setRGB(A3.x, A3.y, A3.z, THREE.LinearSRGBColorSpace); cB.color.setRGB(B3.x, B3.y, B3.z, THREE.LinearSRGBColorSpace); scene.environmentIntensity = 0.45 + 1.15 * clair;
    { const g = suivi.id && (suivi.id === 'gros' ? gros : gens.get(suivi.id)); poursuite.intensity += ((g ? suivi.k * 420 : 0) - poursuite.intensity) * (1 - Math.exp(-dt * 7)); poursuite.angle = g && g.large ? 0.34 : 0.16; if (g) { t1.copy(g.pos).setY(g.pos.y + (g.large ? 0 : 1.15)); poursuite.target.position.lerp(t1, 1 - Math.exp(-dt * 7)); } }
    // les gens
    cam.getWorldDirection(t2); for (const g of gens.values()) {
      if (g.hote) { const H = HOTES[g.id], libre = g.but && ['cadeau', 'final'].includes((etat() || {}).phase); t1.copy(libre ? g.but : H.p); const a = libre ? g.butAngle : H.a; if (!g.pose) { g.pos.copy(t1); g.angle = a; g.pose = true; } if (g.pos.distanceTo(t1) > 0.4) { g.fuite = (g.fuite || 0) + dt; if (g.fuite > 0.22) { g.pos.copy(t1); g.fuite = 0; } } g.angle += tour(a - g.angle) * (1 - Math.exp(-dt * 6)); g.la = true; } else if (g.but) { const k = 1 - Math.exp(-dt * 18); g.pos.lerp(g.but, g.pos.distanceTo(g.but) > 2.5 ? 1 : k); g.angle += tour(g.butAngle - g.angle) * k; }
      const p = g.perso; if (!p) continue; const moi = g.id === pid(), la = g.pret && g.la && g.placee !== false && (!moi || g.devant); p.position.copy(g.pos); p.rotation.y = g.angle; t1.copy(g.pos).setY(1.3).sub(cam.position); const d = t1.length(), dedans = t1.dot(t2) / d > Math.cos(Math.min(1.4, Math.atan(Math.hypot(U.demi.value.x, U.demi.value.y)) + 1.0 / Math.max(0.8, d)));
      p.visible = la && dedans; g.ombre.visible = p.visible; g.ombre.position.set(g.pos.x, g.pos.y + 0.016, g.pos.z); g.oeil.lerp(g.oeilBut, 1 - Math.exp(-dt * 14)); const u = p.userData; u.cible = g.oeil; if (g.hote && g.oeilBut.z > 5) { u.cible = g.regardeA || (g.regardeA = V()); const j = [...gens.values()].filter((x) => !x.hote && x.la); const c = j.length ? j[Math.floor(temps / 3.7) % j.length] : null; if (c) { if (c.id === pid()) u.cible.copy(cam.position); else teteDe(c, u.cible); } else u.cible.copy(cam.position); } u.bouche = g.bouche;
      if (la && (dedans || (g.saute = !g.saute))) animerPerso(p, temps, dedans ? dt : dt * 2);
      if (g.dome) { if (g.poste >= 0) g.dome.position.copy(DOME[g.poste]); g.dome.scale.setScalar(0.8 + 0.12 * Math.sin(temps * 9)); } if (g.piste) { const on = temps < g.pisteFin; g.piste.material.opacity += ((on ? 0.30 : 0) - g.piste.material.opacity) * Math.min(1, dt * 6); g.piste.visible = g.piste.material.opacity > 0.01 && !moi; g.piste.position.copy(g.pos).setY(g.pos.y + 1.5); g.piste.scale.set(2.2, 3.6, 1); }
      // son prénom et ses points, au-dessus de la tête
      if (p.visible) { teteDe(g, t1); t1.y += 0.44; t1.project(cam); const x = (t1.x + 1) / 2 * l, y = (1 - t1.y) / 2 * h, ok = t1.z < 1 && Math.abs(t1.x) < 1.25 && !g.hote; g.ecran = t1.z < 1 ? [x, y + 60] : null; g.etiquette.style.opacity = ok ? borner(1.6 - d / 9, 0.35, 1) : 0; if (ok) g.etiquette.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-100%) scale(${borner(1.25 - d / 14, 0.7, 1.1).toFixed(3)})`; } else { g.ecran = null; g.etiquette.style.opacity = 0; }
    }
    if (gros) { gros.t += dt; const A_ = gros.A; if (A_) { A_.lumiere = 0.3 + 0.7 * clair; A_.avancer(gros.t, dt); A_.centreDe(gros.pos); } if (auto && gros.t > -1.4 && gros.t < (A_ ? A_.duree : 5) + 4) cible = { p: gros.pos, fin: temps + 0.4, force: 10 }; if (gros.t > -3 && gros.t < 0) secousse = Math.max(secousse, 0.16 + 0.10 * (gros.t + 3)); }
    // la tomate en vol, la roquette qui tourne, la fumée, les confettis
    for (let i = projectiles.length - 1; i >= 0; i--) { const x = projectiles[i]; x.t += dt; const k = Math.min(1, x.t / x.duree), b = x.moi ? t1.copy(cam.position).addScaledVector(t2, 0.12) : teteDe(x.c, t1).add(V(Math.sin(x.c.angle) * 0.15, 0, Math.cos(x.c.angle) * 0.15)), m = V().copy(x.depart).lerp(b, 0.55); m.y += 0.42; const r = 1 - k; x.m.position.set(0, 0, 0).addScaledVector(x.depart, r * r).addScaledVector(m, 2 * r * k).addScaledVector(b, k * k); x.m.rotation.x += dt * 13; if (k >= 1) { scene.remove(x.m); projectiles.splice(i, 1); if (x.moi) { choc = 0.5; secousse = 0.9; } } }
    if (fusee.o) { const g = fusee.porteur && gens.get(fusee.porteur); fusee.o.visible = !!g; if (g) { fusee.t += dt; const moi = g.id === pid(), a = fusee.t * 3.1, c = moi ? t1.copy(cam.position) : teteDe(g, t1).add(V(0, 0.28, 0)), r = moi ? 0.95 : 0.62, but = V(c.x + Math.cos(a) * r, c.y + Math.sin(a * 2) * 0.09, c.z + Math.sin(a) * r); if (fusee.vol) { fusee.vol.t += dt / 0.85; const k = doux(fusee.vol.t), p = fusee.vol.de.clone().lerp(but, k); p.y += Math.sin(Math.PI * k) * 0.9; fusee.o.position.copy(p); if (fusee.vol.t >= 1) fusee.vol = null; } else fusee.o.position.copy(but); fusee.o.rotation.set(Math.PI / 2 * 0.9, 0, -a, 'ZXY'); fusee.o.scale.setScalar(0.7); fusee.o.userData.f.scale.setScalar(0.7 + 0.3 * Math.random()); } }
    for (let i = fumees.length - 1; i >= 0; i--) { const f = fumees[i]; f.t += dt / f.d; f.s.position.addScaledVector(f.v, dt); f.s.scale.setScalar(0.4 + f.t * f.g); f.s.material.opacity = Math.max(0, 1 - f.t) * 0.8; if (f.t >= 1) { scene.remove(f.s); f.s.material.dispose(); fumees.splice(i, 1); } }
    confettis.visible = fete; if (fete) { brins.forEach((b, i) => { b.y -= b.v * dt; if (b.y < -1.5) b.y = 3.4; ob.position.set(cam.position.x + b.x, cam.position.y + b.y - 0.8, cam.position.z + b.z); ob.rotation.set(temps * 3 + b.r, temps * 2 + b.r, b.r); ob.updateMatrix(); confettis.setMatrixAt(i, ob.matrix); }); confettis.instanceMatrix.needsUpdate = true; }
    if (avecPublic && foule.pret) { if (Math.abs(tour(yaw - vuPublic)) > 0.14) { vuPublic = yaw; const o = cam.position, c = [-o.z, -o.x, o.y], m = 0.30; foule.cadrer({ p: c, v: [c[0] - Math.cos(yaw) * 5, c[1] + Math.sin(yaw) * 5, c[2] - 0.2], f: 18, tx: U.demi.value.x + m, ty: Math.max(0.9, U.demi.value.y) + 0.4 }, false); } foule.avancer(dt, temps, { lueur: t1.copy(moyenne).multiplyScalar(0.55 * n[3]), eclair: V(1, 0.95, 0.85).multiplyScalar(0.05 * choc), A: A3, B: B3, tempo: 2.05, noel: saison === 'noel', kB: n[0], kC: n[1], kT: U.tK.value, pouls: 0, noms: (etat() || { joueurs: [] }).joueurs.map((j) => j.nom), fond: 0, hauteur: h * rendu.getPixelRatio(), gain: 3.0 }); }
    if ((faisceaux.mesh.visible = avecPublic && finesse < 3)) { const g = suivi.id && gens.get(suivi.id); faisceaux.regler(FAISCEAUX[lum.nom] || 'calme', g ? g.pos : null); faisceaux.avancer(dt, temps, { A: A3, B: B3, pouls: 0, ambiance: 0.5, coup: choc }); }
    foule.scene.visible = foule.flashs.visible = avecPublic && foule.pret; rendu.clear(); rendu.render(scene, cam);
  }
  /** s'il manque des images, l'image s'allège d'une marche ; au bout, le public rentre chez lui */
  function juger(ms) { mesures.push(ms); if (mesures.length < 50) return; const m = mesures.sort((a, b) => a - b)[30]; mesures = []; if (m > 27) { if (finesse < FINESSES.length - 1) { do finesse++; while (finesse < FINESSES.length - 1 && FINESSES[finesse] >= densite); regler(); l = 0; } else avecPublic = false; } }
  function boucle(t) { if (!actif || fini) return; requestAnimationFrame(boucle); const e = t - avant; if (e < 12) return; avant = t; if (document.hidden) return; if (e < 400 && temps > 2) juger(e); dessiner(Math.min(0.06, e / 1000)); }

  const api = {
    entendre, majGens, regarder, evenement, get pret() { return pretDecor && entendu; }, get place() { return place; }, get auto() { return auto; }, get gens() { return gens; }, get finesse() { return [FINESSES[finesse], avecPublic]; }, vue: (a, b) => { reglerAuto(false); yaw = butYaw = a; pitch = butPitch = b; }, dessiner,
    marche(oui) { if (fini) return; if (oui && !actif) { actif = true; avant = performance.now(); mesures = []; majGens(); if (A && A.regard) { try { gyro = A.regard(true); capAvant = null; if (A.pivoter) A.pivoter(true); } catch { gyro = null; } } agir('regard', { oui: true }).then((r) => { if (r && r.ok) for (const [k, n] of Object.entries(r.ecrans || {})) ecran(k, n); if (r && r.ok && !r.tele) hote.classList.add('sans-tele'); else hote.classList.remove('sans-tele'); }); requestAnimationFrame(boucle); } else if (!oui && actif) { actif = false; agir('regard', { oui: false }); if (A && A.regard) { try { A.regard(false); if (A.pivoter) A.pivoter(false); } catch { /* vieille appli */ } } gyro = null; } },
    /** la liaison vient de revenir : on redemande tout */
    reprendre() { if (actif) agir('regard', { oui: true }); },
    fermer() { this.marche(false); fini = true; for (const [n, f] of pointeurs) toile.removeEventListener(n, f); noms.replaceChildren(); const neuve = toile.cloneNode(false); toile.replaceWith(neuve); rendu.dispose(); rendu.forceContextLoss(); oublierModeles([], true); },
  };
  toile.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (!fini) { api.fermer(); fermer(true); } }); void info; majGens(); return api;
}
