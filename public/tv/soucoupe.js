// GUZ — la soucoupe. Elle passe au-dessus des pupitres, elle vise, elle allume son rayon, et elle emporte ceux qui sont restés dessous.
// Tout se lit dans l'état de la partie (les heures du serveur) : si la télé recharge sa page au milieu, elle retombe pile au bon endroit.
import { THREE } from '/commun/persos3d.js';
import { chargerGros } from '/commun/gros.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2, borne = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), doux = (x) => { x = borne(x); return x * x * (3 - 2 * x); };
const ENTREE = V(12.5, 8.6, -7), SORTIE = V(-13.5, 10.5, -9), REPOS = V(0, 4.05, -2.7), HAUT = 3.62, MONTEE = 900;

export function creerSoucoupe({ avant, sol, halo }) {
  const G = new THREE.Group(), coque = new THREE.Group(), toupie = new THREE.Group(); G.visible = false; coque.add(toupie); G.add(coque); avant.add(G); let modele = null, demande = false, ventre = -0.42;
  function charger() {
    if (demande) return; demande = true;
    chargerGros('gros_ovni').then((g) => {                      // aucun projecteur ne monte si haut : elle s'éclaire toute seule
      const m = g.scene.clone(true); m.traverse((o) => { if (!o.isMesh) return; o.castShadow = true; o.frustumCulled = false; const eclairer = (a) => { const n = a.clone(); if (n.emissive) { n.emissiveMap = n.map || null; n.emissive.set(n.map ? '#ffffff' : n.color); n.emissiveIntensity = 0.62; } n.envMapIntensity = 1.8; return n; }; o.material = Array.isArray(o.material) ? o.material.map(eclairer) : eclairer(o.material); }); m.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(m, true), d = b.getSize(V()), c = b.getCenter(V()), k = 3.3 / Math.max(d.x, d.z); m.scale.multiplyScalar(k); m.position.set(-c.x * k, -c.y * k, -c.z * k); toupie.add(m); modele = m; ventre = -d.y * k / 2;
    }).catch(() => { demande = false; });
  }
  // le rayon : un cône de lumière avec des anneaux qui remontent, et une tache au sol
  const mat = (frag) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { c: { value: new THREE.Color('#7CFFB6') }, k: { value: 0 }, t: { value: 0 } }, vertexShader: 'varying vec2 u; varying float n; void main(){ u = uv; vec4 p = modelViewMatrix * vec4(position, 1.); n = abs(dot(normalize(normalMatrix * normal), normalize(-p.xyz))); gl_Position = projectionMatrix * p; }', fragmentShader: 'uniform vec3 c; uniform float k, t; varying vec2 u; varying float n; ' + frag });
  const cone = new THREE.CylinderGeometry(0.42, 1, 1, 64, 1, true); cone.translate(0, -0.5, 0);
  const rayon = new THREE.Mesh(cone, mat('void main(){ float a = .5 + .5 * sin((u.y * 9. - t * 2.6) * 6.2832), b = pow(n, 1.5); gl_FragColor = vec4(c, k * b * (.20 + .26 * a * a * a) * (.45 + .55 * u.y) * smoothstep(0., .06, u.y)); }')), coeur = new THREE.Mesh(cone, mat('void main(){ gl_FragColor = vec4(mix(c, vec3(1.), .55), k * pow(n, 2.4) * .30 * (.35 + .65 * u.y)); }')); coeur.scale.set(0.45, 1, 0.45);
  const tache = new THREE.Mesh(new THREE.CircleGeometry(1, 64), mat('void main(){ float r = length(u - .5) * 2.; gl_FragColor = vec4(c, k * (.55 * smoothstep(1., .82, r) * smoothstep(.62, .96, r) + .34 * (1. - r))); }')); tache.rotation.x = -Math.PI / 2; for (const m of [rayon, coeur, tache]) { m.frustumCulled = false; m.renderOrder = 6; avant.add(m); m.visible = false; }
  const lueur = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color: '#7CFFB6', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0 })), feux = [...Array(10)].map((_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, color: ['#7CFFB6', '#FFD23F', '#B79BFF'][i % 3] })); s.userData.a = i / 10 * TAU; coque.add(s); return s; }); coque.add(lueur);
  const VERT = new THREE.Color('#7CFFB6'), ORANGE = new THREE.Color('#FFB23A'), P = V(), avantP = V(), but = V(), A_ = V(), B_ = V(); const depose = V(); let uid = null, gourmand = 0, neuf = true, roulis = 0, tangage = 0, partie = false, etatRayon = { k: 0, l: 1, tir: null, vise: 0 };

  /** au-dessus de qui, et sur quelle largeur */
  function viser(tir, ids, place, v) {
    const L = (tir.tous ? ids : tir.qui).map(place).filter(Boolean); if (!L.length) { v.copy(REPOS); return 0.8; } let g = 99, d = -99, z = 0; for (const p of L) { g = Math.min(g, p.x); d = Math.max(d, p.x); z += p.z / L.length; } v.set((g + d) / 2, tir.tous && L.length > 1 ? Math.min(5.1, 3.7 + (d - g) * 0.16) : HAUT + (d - g) * 0.12, z + 0.06); return (d - g) / 2 + 0.86;
  }
  /** la place de la soucoupe à l'heure `now` : elle rejoint chaque cible avant de viser, et ne traîne pas */
  function situer(E, q, ids, place, now, v) {
    const T = E.tirs; let de = E.arriveA, p0 = A_.copy(ENTREE), l0 = 0.8;
    for (let i = 0; i <= T.length; i++) {
      const x = T[i], a = x ? x.a - x.al : q.finA + 1500, l = x ? viser(x, ids, place, but) : 0.8; if (!x) but.copy(SORTIE);
      const depart = i === 0 ? de : Math.max(de, a - 760), u = borne((now - depart) / Math.max(1, a - depart)), k = i === 0 ? 1 - (1 - u) ** 2.6 : x ? doux(u) : u * u;
      if (now < a) { v.lerpVectors(p0, but, k); v.y += Math.sin(Math.PI * k) * (i === 0 ? -0.5 : 0.42); return { x: null, u: 0, l: l0 + (l - l0) * k }; }
      if (x && now < x.a + x.d) { v.copy(but); return { x, l, u: now < x.a ? (now - a) / x.al : 1 }; }
      p0.copy(but); l0 = l; de = x ? x.a + x.d : a;
    }
    v.copy(SORTIE); return { x: null, u: 0, l: 0.8 };
  }

  const api = {
    charger, position: P, get la() { return G.visible; }, get vise() { return etatRayon.vise; }, groupe: G,
    /** E : l'épreuve en cours, ou null ; `joueurs` : la Map du plateau ; `r` : le verdict est là depuis `r` secondes (ou null) */
    avancer(E, q, joueurs, ordre, now, dt, t, r, faire, vite = 1) {
      if (!E) { if (G.visible && uid != null) this.ranger(joueurs); return; } charger(); const ids = ordre.filter((id) => joueurs.get(id).donnees.connecte), place = (id) => { const j = joueurs.get(id); return j && (j.pos || j.g.position); };
      if (uid !== q.uid) { uid = q.uid; neuf = true; partie = false; }
      // au verdict : elle rend tout le monde, puis elle s'en va
      if (r != null && !partie) { partie = true; depose.copy(G.visible ? P : REPOS); } let e = { x: null, l: 0.8, u: 0 }; if (r == null) e = situer(E, q, ids, place, now, but); else { const u = borne((r - 1.15) / 1.0) ** 2.2; but.lerpVectors(depose, SORTIE, u); but.y += Math.sin(Math.PI * Math.min(1, u * 1.4)) * 0.4; } P.copy(but); G.visible = now > E.arriveA - 50 && (r == null || r < 2.4); if (!G.visible && r == null) return;
      // elle flotte, elle penche dans ses virages, elle avale en gonflant un peu
      P.y += Math.sin(t * 2.1) * 0.05; if (neuf) { avantP.copy(P); neuf = false; } const vx = dt > 0 ? (P.x - avantP.x) / dt : 0, vz = dt > 0 ? (P.z - avantP.z) / dt : 0, f = 1 - Math.exp(-dt * 11); avantP.copy(P); roulis += (borne(-vx * 0.055, -0.62, 0.62) - roulis) * f; tangage += (borne(vz * 0.05, -0.45, 0.45) - tangage) * f; G.position.copy(P); coque.rotation.set(tangage + Math.sin(t * 1.7) * 0.03, 0, roulis + Math.sin(t * 1.3) * 0.03); toupie.rotation.y = t * 1.1; gourmand = Math.max(0, gourmand - dt * 2.6); { const s = 1 + 0.16 * Math.sin(gourmand * Math.PI) * gourmand; coque.scale.set(s, 2 - s, s); }
      // le rayon : fin et orange quand elle vise, plein et vert quand elle tire ; une feinte s'éteint au moment de tirer
      const x = r == null ? e.x : null, tire = x && now >= x.a && !x.f, vise = x && now < x.a ? e.u : 0, k = tire ? doux((now - x.a) / 90) * (1 - doux((now - x.a - x.d + 130) / 130)) : vise * (0.20 + 0.14 * Math.sin(t * (14 + 22 * vise))); etatRayon = { k, l: e.l, tir: x, vise: x ? (tire ? 2 : vise) : 0 };
      const base = V(0, ventre * 0.8, 0).applyEuler(coque.rotation).add(P), h = base.y - sol, l = tire ? e.l * (0.72 + 0.28 * doux((now - x.a) / 200)) : e.l * 0.62; for (const m of [rayon, coeur]) { m.visible = k > 0.004; m.position.copy(base); m.scale.set(m === rayon ? l : l * 0.45, h, m === rayon ? l : l * 0.45); m.material.uniforms.k.value = tire ? k * 1.5 : k; m.material.uniforms.t.value = t; m.material.uniforms.c.value.copy(tire ? VERT : ORANGE); }
      tache.visible = k > 0.004; tache.position.set(base.x, sol + 0.02, base.z); tache.scale.setScalar(l); tache.material.uniforms.k.value = tire ? k * 1.3 : k; tache.material.uniforms.c.value.copy(tire ? VERT : ORANGE); lueur.position.set(0, ventre, 0); lueur.scale.setScalar(1.6 + 2.4 * k); lueur.material.opacity = 0.35 + 0.65 * k; lueur.material.color.copy(tire ? VERT : vise ? ORANGE : VERT); for (const s of feux) { const a = s.userData.a + t * 1.1; s.position.set(Math.cos(a) * 1.55, ventre * 0.22, Math.sin(a) * 1.55); s.scale.setScalar(0.22 + 0.16 * (0.5 + 0.5 * Math.sin(t * 9 + s.userData.a * 3))); }
      // ceux qui se cachent, ceux qui s'envolent, ceux qu'elle rend à la fin
      for (const id of ordre) {
        const j = joueurs.get(id), p = E.j[id]; if (!p) continue; const u = p.pris ? (now - p.pris) * vite / MONTEE : 0; j.sousBut = r == null && !p.pris && p.c ? 0.70 : 0; j.raide = 330; if (j.sous == null) j.sous = 0;
        if (r != null && p.pris) {                         // rendu : il retombe derrière son pupitre
          const a = 0.55 + 0.16 * ordre.indexOf(id), w = (r - a) / 0.62; if (w < 0) { j.rapt = { x: 0, y: 5.5, z: 0, a: 0, e: 1, vu: false }; continue; } if (w >= 1) { if (j.rapt) { j.rapt = null; faire('rendu', id); } continue; } j.rapt = { x: 0, y: 5.2 * (1 - w * w), z: 0, a: (1 - w) * 5, e: 1, vu: true };
        } else if (p.pris) {
          if (u >= 1) { if (!j.rapt || j.rapt.vu) { gourmand = 1; faire('avale', id); } j.rapt = { x: 0, y: 6, z: 0, a: 0, e: 0.2, vu: false }; continue; }
          const w = u * u * (1.6 - 0.6 * u), o = j.pos || j.g.position; B_.set((P.x - o.x) * w, 0, (P.z - o.z) * w).applyAxisAngle(V(0, 1, 0), -j.angle); j.rapt = { x: B_.x, z: B_.z, y: (P.y + ventre - o.y - 0.35) * w, a: 9 * u * u, e: 1 - 0.78 * doux((u - 0.45) / 0.55), vu: true };
        } else j.rapt = null;
      }
    },
    /** la soucoupe fait le taxi : posée là où on le dit, avec son rayon (entrees.js) */
    montrer(p, t, { roulis: ro = 0, k = 0, l = 0.86 } = {}) {
      charger(); G.visible = true; P.copy(p); G.position.copy(p); coque.rotation.set(Math.sin(t * 1.7) * 0.03, 0, ro); toupie.rotation.y = t * 1.6; coque.scale.setScalar(1); const y = p.y + ventre * 0.8, h = y - sol; for (const m of [rayon, coeur]) { m.visible = k > 0.004; m.position.set(p.x, y, p.z); m.scale.set(m === rayon ? l : l * 0.45, h, m === rayon ? l : l * 0.45); m.material.uniforms.k.value = k * 1.5; m.material.uniforms.t.value = t; m.material.uniforms.c.value.copy(VERT); }
      tache.visible = k > 0.004; tache.position.set(p.x, sol + 0.02, p.z); tache.scale.setScalar(l); tache.material.uniforms.k.value = k * 1.3; tache.material.uniforms.c.value.copy(VERT); lueur.position.set(0, ventre, 0); lueur.scale.setScalar(1.6 + 2.4 * k); lueur.material.opacity = 0.35 + 0.65 * k; lueur.material.color.copy(VERT); for (const s of feux) { const a = s.userData.a + t * 1.6; s.position.set(Math.cos(a) * 1.55, ventre * 0.22, Math.sin(a) * 1.55); s.scale.setScalar(0.30); }
    },
    cacher() { G.visible = false; for (const m of [rayon, coeur, tache]) m.visible = false; },
    /** tout le monde est rendu, la soucoupe n'est plus là */
    ranger(joueurs) { G.visible = false; uid = null; etatRayon = { k: 0, l: 1, tir: null, vise: 0 }; for (const m of [rayon, coeur, tache]) m.visible = false; for (const j of joueurs.values()) { j.rapt = null; j.sousBut = 0; } },
  };
  return api;
}
