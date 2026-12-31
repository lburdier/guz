// GUZ — le témoin. Quand un téléphone regarde le plateau depuis la place de son joueur, la télé lui raconte ce qu'elle montre, au moment où elle le montre :
// le geste de chacun et où il en est, où il regarde, sa bouche quand il parle, la lumière, les projectiles, les écrans. Le téléphone ne décide de rien : il montre la même chose.
// Personne ne regarde ? Rien ne part, rien n'est calculé.
import * as THREE from '/vendor/three.min.js';
import { reglages } from '/commun/persos3d.js';

const r2 = (x) => Math.round(x * 100) / 100, r3 = (x) => Math.round(x * 1000) / 1000, p3 = (v) => [r2(v.x), r2(v.y), r2(v.z)], c3 = (v) => [r3(v.x ?? v.r), r3(v.y ?? v.g), r3(v.z ?? v.b)], pareil = (a, b, e) => a && b && a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) <= e);

export function creerTemoin({ plateau, heure }) {
  const P = plateau._; let n = 0, lot = {}, minuterie = 0, tour = 0, tout = false, enVol = 0; const vu = new Map(), envoyes = {};
  const qui = (u) => { for (const [id, j] of P.joueurs) if (j.perso && j.perso.userData === u) return id; for (const [id, h] of Object.entries(P.hotes)) if (h.p.userData === u) return id; return null; };
  const dire = (cle, x) => { if (n) (lot[cle] || (lot[cle] = [])).push(x); };
  // chaque changement de geste passe par ici (voir commun/persos3d.js)
  reglages.temoin = (u, sorte, ...a) => {
    if (!n) return; const id = qui(u); if (!id) return;
    if (sorte === 'c') dire('c', [id, a[0], r2(a[1] ?? 0.3), r2(a[2].time), r3(a[2].getEffectiveTimeScale())]); else dire('m', [id, sorte, ...a.map((x) => (typeof x === 'number' ? r3(x) : x))]);
  };
  for (const m of ['humeur', 'ola', 'photographier']) { const f = P.foule[m]; if (f) P.foule[m] = (...a) => { dire('v', ['public', m, ...a]); return f(...a); }; }
  P.temoin.dire = (...x) => dire('v', x);                                                     // les événements du plateau : projectiles, buzzers allumés, humeur du public…

  const tous = function* () { for (const [id, j] of P.joueurs) yield [id, j.perso, j.pos || j.g.position, j.angle, j.donnees.connecte || !!j.devant, j.poste, !!j.devant]; for (const [id, h] of Object.entries(P.hotes)) yield [id, h.p, h.g.position, h.angle, !!h.vu, -1, false]; };
  function change(cle, v, e) { const a = vu.get(cle); if (!tout && pareil(a, v, e)) return false; vu.set(cle, v); return true; }
  /** dix fois par seconde : les places, les regards, la lumière. Seul ce qui a bougé part. */
  function observer() {
    for (const [id, perso, pos, angle, la, poste, devant] of tous()) {
      const u = perso.userData, place = [r2(pos.x), r2(pos.y), r2(pos.z), r2(angle || 0), la ? 1 : 0, poste ?? -1, devant ? 1 : 0]; if (change('p' + id, place, 0.012)) (lot.p || (lot.p = {}))[id] = place;
      if (u.cible) { const o = p3(u.cible); if (change('r' + id, o, 0.09)) (lot.r || (lot.r = {}))[id] = o; }
      if (tout) { if (u.enCours) dire('c', [id, u.nom, 0, r2(u.enCours.time), r3(u.enCours.getEffectiveTimeScale())]); if (u.tache != null) dire('m', [id, 't', true, r3(u.tomate.value.z), r2(u.tache)]); if (u.cendreBut) dire('m', [id, 'n', true]); }
    }
    const l = [P.lum.nom, ...P.lum.but.map(r2), r2(P.lum.vitesse)]; if (tout || l.join() !== vu.get('l')) { vu.set('l', l.join()); lot.l = l; }
    const s = [P.suivi.k > 0.02 && P.suivi.id ? P.suivi.id : '', r2(P.suivi.k)]; if (tout || s.join() !== vu.get('s')) { vu.set('s', s.join()); lot.s = s; }
    const A = P.amb, a = [...c3(A.As), ...c3(A.Bs), r2(A.k), ...c3(A.A3 || A.A), ...c3(A.B3 || A.B), ...c3(A.moyenne)]; if (change('a', a, 0.02)) lot.a = a;
    if (tout) { const G = plateau.gros; if (G) dire('v', ['gros', G.fiche.id, G.graine, r2(Math.max(-6.4, G.ta)), !!G.fige]); const R = P.eR; dire('v', ['roquette', 'sur', R.porteur || null]); for (const [id, j] of P.joueurs) if (j.dome.visible) dire('v', ['dome', id, '#' + j.dome.material.color.getHexString()]); }
  }
  const parler = () => { for (const [id, perso] of tous()) { const b = perso.userData.bouche || 0, v = r2(b); if (Math.abs((vu.get('b' + id) || 0) - v) > 0.05 || (v === 0 && vu.get('b' + id))) { vu.set('b' + id, v); (lot.b || (lot.b = {}))[id] = v; } } };

  // ------------------------------------------------------------ les écrans, en petit : le grand mur en photo, les autres recopiés
  const W = 768, H = Math.round(W / 2.48), petit = document.createElement('canvas'); let cible = null, prise = false, dernierMur = 0; const signes = {};
  const poster = async (nom, toile, qualite) => { const b = await new Promise((ok) => toile.toBlob(ok, 'image/webp', qualite)); if (b) await fetch('/api/ecran/' + nom, { method: 'POST', headers: { 'X-Guz': 'tv' }, body: b }).catch(() => {}); };
  async function photographier() {
    if (prise || !n || document.hidden) return; prise = true;
    try {
      const rendu = P.rendu; if (!cible) { cible = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); cible.m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { x: { value: null } }, vertexShader: 'out vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'precision highp float; uniform sampler2D x; in vec2 u; out vec4 c; void main(){ c = vec4(texture(x, vec2(u.x, 1. - u.y)).rgb, 1.); }' }); }
      cible.m.uniforms.x.value = P.amb.mur; P.dessiner(cible.m, cible); const o = new Uint8Array(W * H * 4); await rendu.readRenderTargetPixelsAsync(cible, 0, 0, W, H, o); petit.width = W; petit.height = H; petit.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(o.buffer), W, H), 0, 0); await poster('mur', petit, 0.74);
      for (const [nom, t, w] of [['dalles', P.ecrans.dalles, 512], ['bandeau', P.ecrans.bandeau, 1024]]) if (signes[nom] !== t.version || !envoyes[nom]) { signes[nom] = t.version; envoyes[nom] = true; const i = t.image, h = Math.round(w * i.height / i.width); petit.width = w; petit.height = h; petit.getContext('2d').drawImage(i, 0, 0, w, h); await poster(nom, petit, 0.78); }
    } catch (e) { console.warn('écrans pour le téléphone :', e); } finally { prise = false; }
  }

  function envoyer() {
    if (!n) return; tour++; if (tout || tour % 3 === 0) { observer(); tout = false; } parler(); if (tour % 26 === 0 || !dernierMur) { dernierMur = tour; photographier(); }
    if (!Object.keys(lot).length || enVol > 4) return; const s = JSON.stringify(Object.assign({ t: Math.round(heure()) }, lot)); lot = {}; enVol++; fetch('/api/scene', { method: 'POST', headers: { 'X-Guz': 'tv' }, body: s }).catch(() => {}).finally(() => { enVol--; });
  }
  return {
    /** le PC dit combien de téléphones regardent ; `neuf` : quelqu'un vient d'arriver, on raconte tout depuis le début */
    regards(nb, neuf) { const avant = n; n = nb; if (n && !minuterie) minuterie = setInterval(envoyer, 34); if (!n && minuterie) { clearInterval(minuterie); minuterie = 0; lot = {}; } if (n && (neuf || !avant)) { tout = true; dernierMur = 0; } }, get nombre() { return n; },
  };
}
