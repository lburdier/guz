// GUZ — l'écran de chargement, puis l'ouverture de l'émission.
// La page montre d'abord le buzzer dans le noir : ses ampoules s'allument à mesure que le plateau arrive, et la troupe sort de l'ombre.
// Quand tout est prêt, un appui : le buzzer s'enfonce, trois coups pour G, U et Z, six personnages présentés en musique, et le rideau s'ouvre sur le plateau.
const O = document.getElementById('ouverture'), $ = (s) => O.querySelector(s), prm = new URLSearchParams(location.search);
const TEMPS = 60000 / 126, calme = matchMedia('(prefers-reduced-motion: reduce)').matches, SANS = !!prm.get('auto') || !!prm.get('superpose'), TELE = !!prm.get('tele');      // 126 à la minute, comme la musique « ouverture »
const pause = (ms) => new Promise((ok) => setTimeout(ok, ms)), melanger = (L) => { const t = L.slice(); for (let i = t.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [t[i], t[j]] = [t[j], t[i]]; } return t; };
const image = (id, quoi = 'carte') => `/visuels/persos/${id}_${quoi}.webp`;
const TOUS = ['regis', 'kevin', 'steeve', 'jeanmi', 'bacon', 'gloria', 'mangalie', 'pauline', 'luna', 'theo', 'patrick', 'mamie', 'albert', 'cathy', 'ella', 'alain', 'anna', 'bernard', 'lara', 'harry'];

// ---------------------------------------------------------------- le chargement
const N = 34, etapes = []; let vu = 0, fini = false, pretA = 0, texteVu = '', bulbes = [], troupe = [], affiche = performance.now(), demande = false, lancer = null, fil = 0;
function monter() {
  // la guirlande : de l'arrière gauche à l'arrière droit, en passant par devant. Le reste est caché par le buzzer.
  let h = ''; for (let i = 0; i < N; i++) { const a = (212 - 244 * i / (N - 1)) * Math.PI / 180, x = 320 + 231 * Math.cos(a), y = 262 + 91 * Math.sin(a), r = 6.4 + 2.4 * Math.sin(a); h += `<circle class="halo" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(r * 2.3).toFixed(1)}"/><circle class="bulbe" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}"/>`; }
  $('.ampoules').innerHTML = h; bulbes = [...O.querySelectorAll('.ampoules .bulbe')]; const G = melanger(TOUS).slice(0, 8), rangs = [[G[0], 6], [G[1], 15], [G[2], 24], [G[3], 32], ['guz', 39.5], ['eve', 60.5], [G[4], 68], [G[5], 76], [G[6], 85], [G[7], 94]];
  $('.troupe').innerHTML = rangs.map(([id, x]) => `<img src="${image(id)}" alt="" style="left:${x}%;z-index:${Math.round(Math.abs(x - 50))}">`).join(''); troupe = melanger([...O.querySelectorAll('.troupe img')]);
}
function dire(t, sous = '') { if (t + sous === texteVu) return; texteVu = t + sous; const p = $('.etape'); p.textContent = t; if (sous) p.append(Object.assign(document.createElement('small'), { textContent: sous })); p.classList.remove('change'); void p.offsetWidth; p.classList.add('change'); affiche = performance.now(); }
function avancer() {
  if (fini) return; const total = etapes.reduce((a, e) => a + e.p, 0), fait = etapes.reduce((a, e) => a + (e.fini ? e.p : e.p * 0.55 * (1 - Math.exp(-(performance.now() - e.t0) / 6000))), 0), t = performance.now();
  const but = total ? 0.10 + 0.90 * fait / total : 0.10 * (1 - Math.exp(-t / 2500)); vu += Math.max(0, Math.min(but - vu, 0.045));
  const n = Math.round(vu * N); bulbes.forEach((b, i) => { if (b.classList.contains('oui') !== i < n) { b.classList.toggle('oui', i < n); b.previousSibling.classList.toggle('oui', i < n); } });
  troupe.forEach((im, i) => { if (!im.classList.contains('la') && vu > 0.12 + 0.80 * (i + 0.5) / troupe.length) im.classList.add('la'); });
  $('.nuit').style.opacity = (1 - 0.72 * vu).toFixed(2); $('progress').value = Math.round(vu * 100);
  const reste = etapes.filter((e) => !e.fini), e = reste[0]; if (e && t - affiche > 900) dire(e.texte, t - e.t0 > 14000 ? e.aide || (TELE ? 'La télé prépare le plateau. La première fois est la plus longue.' : 'C\'est plus long que d\'habitude. S\'il y a d\'autres onglets GUZ ouverts, ferme-les.') : '');
  if (total && !reste.length && vu > 0.995) { pret(); return; }
  if (!total && t > 16000) dire('Le jeu n\'arrive pas à se charger', TELE ? 'Quitte GUZ avec la touche Retour, puis rouvre-le.' : 'Recharge la page avec la touche F5. Si ça recommence, relance Lancer-GUZ.bat.');
}
/** une part du chargement : ce qu'on affiche, son poids, et la promesse qui la termine. Une part en panne n'empêche pas d'entrer. */
export function etape(texte, p, promesse, { max = TELE ? 90000 : 25000, aide = '' } = {}) {
  const e = { texte, p, fini: false, t0: performance.now(), aide }; etapes.push(e); if (SANS) return;
  Promise.race([Promise.resolve(promesse).then(() => true, () => false), max ? pause(max).then(() => false) : new Promise(() => {})]).then((ok) => { e.fini = true; if (!ok) console.warn('GUZ, chargement incomplet :', texte); });
}
function pret() {
  if (pretA) return; pretA = performance.now(); clearInterval(fil); O.classList.add('pret'); $('.etape').hidden = true; if (TELE) $('.invite-o kbd').textContent = 'OK'; $('.invite-o').hidden = false; $('.invite-o button').focus({ preventScroll: true });
  // la guirlande défile, comme à la fête foraine
  let k = 0; fil = setInterval(() => { k++; bulbes.forEach((b, i) => { const o = (i + k) % 3 !== 0; b.classList.toggle('oui', o); b.previousSibling.classList.toggle('oui', o); }); }, 210); if (demande && lancer) lancer();
}

// ---------------------------------------------------------------- l'ouverture
const el = (classe, html = '') => { const d = document.createElement('div'); d.className = classe; d.innerHTML = html; return d; };
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let vedettes = [];
/** prépare les six présentations pendant le chargement : les images doivent être décodées avant la musique */
export async function preparer(D) {
  if (SANS || TELE) return; vedettes = melanger(D.persos).slice(0, 6); const F = $('.defile'), d = document.documentElement.clientWidth;
  F.innerHTML = vedettes.map((p, i) => { const mots = p.nom.split(' '), lettres = Math.max(...mots.map((m) => m.length)), t = Math.min(13.5, 60 / Math.max(5, lettres)); return `<div class="panneau ${i % 2 ? 'b' : 'a'}" style="--c:${D.couleurs[p.couleur]};--d:${(i % 2 ? -1 : 1) * 101}%;--cote:${i % 2 ? 'left' : 'right'}"><div class="rais"></div><div class="points"></div><div class="cadre-p"><img src="${image(p.id)}" alt=""><p class="nom" style="--t:calc(${t.toFixed(2)} * var(--u))">${mots.map(esc).join('<br>')}<small>${esc(p.trait.split(/(?<=\.) /)[0])}</small></p></div></div>`; }).join('');
  const autres = melanger(D.persos).slice(0, 7).map((p) => p.id), rang = [[autres[0], 5], [autres[1], 95], [autres[2], 17], [autres[3], 83], [autres[4], 29], [autres[5], 71], ['guz', 41], ['eve', 59]];
  $('.bouquet').innerHTML = `<div class="soleil"><i></i></div><div class="foule-o">${rang.map(([id, x]) => `<img src="${image(id)}" alt="" style="left:${x}%">`).join('')}</div><div class="grand-logo">${['G', 'U', 'Z'].map((l) => `<b data-l="${l}">${l}</b>`).join('')}</div><p class="devise-o"><span>Le quiz qui fait du boucan</span></p>`;
  await Promise.all([...F.querySelectorAll('img'), ...O.querySelectorAll('.bouquet img')].map((i) => i.decode().catch(() => {}))); return d;
}
const COUP = 'cubic-bezier(.15, .9, .25, 1)', REBOND = 'cubic-bezier(.2, 1.6, .4, 1)';
let enCours = null;
/** musique() lance le son et rend de quoi l'arrêter ; ouvrir() met le plateau en place, derrière ; calmer(oui) met la 3D au repos pendant les présentations */
export async function jouer({ musique, ouvrir, calmer = () => {}, court = false }) {
  if (enCours) return enCours.fin; clearInterval(fil); fini = true; let suite = null; const minuteurs = [], arreter = court || calme ? null : musique(), c = {};
  c.fin = new Promise((ok) => { suite = ok; }); enCours = c; const a = (temps, fn) => minuteurs.push(setTimeout(fn, temps * TEMPS));
  const lever = async () => {                                                      // le rideau : un trou rond qui grandit, cerclé de jaune
    if (c.leve) return; c.leve = true; minuteurs.forEach(clearTimeout); calmer(false); ouvrir(); await pause(60);
    const r = document.createElement('div'); r.className = 'cercle-o'; O.classList.add('rideau'); const o = { duration: calme ? 1 : 720, easing: 'cubic-bezier(.6, 0, .4, 1)', fill: 'forwards' };
    if (CSS.registerProperty && !calme) { document.body.append(r); r.animate([{ transform: 'scale(0)' }, { transform: 'scale(3.4)' }], o); await O.animate([{ '--rideau': '0px' }, { '--rideau': '70vmax' }], o).finished.catch(() => {}); } else await O.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' }).finished.catch(() => {});
    O.classList.add('fini'); O.replaceChildren(); r.remove(); suite();
  };
  c.passer = () => { if (c.leve) return; if (arreter) arreter(); lever(); };
  O.classList.remove('pret'); O.classList.add('appuie'); bulbes.forEach((b) => { b.classList.add('oui'); b.previousSibling.classList.add('oui'); });
  if (!arreter) { setTimeout(lever, calme ? 0 : 260); return c.fin; }
  // tout est programmé d'un coup, sur l'horloge de la carte graphique : une saccade du programme ne décale pas l'image de la musique
  const anim = (e, images, temps, duree, easing = COUP, plus = {}) => e && e.animate(images, { delay: temps * TEMPS, duration: duree, easing, fill: 'both', ...plus }), blanc = O.querySelector('.blanc'), scene = $('.scene-o'), F = [...O.querySelectorAll('.panneau')], B = $('.bouquet');
  const eclat = (temps, force = 1, duree = 380) => blanc.animate([{ opacity: force }, { opacity: 0 }], { delay: temps * TEMPS, duration: duree, easing: 'ease-out', composite: 'add' });
  const secouer = (temps, k) => scene.animate([[0, 0], [-1, 0.6], [0.9, -0.7], [-0.6, -0.3], [0.3, 0.3], [0, 0]].map(([x, y]) => ({ transform: `translate(${x * k}vmin, ${y * k}vmin)` })), { delay: temps * TEMPS, duration: 260, composite: 'add' });
  eclat(0, 0.95, 420); secouer(0, 1.8); for (let i = 0; i < 2; i++) { const o = el('onde-o'); $('.cadre-o').append(o); anim(o, [{ transform: 'scale(.4)', opacity: 1 }, { transform: 'scale(7)', opacity: 0 }], 0.05 + i * 0.28, 900, 'cubic-bezier(.1, .7, .4, 1)'); }
  setTimeout(() => { O.classList.add('joue'); calmer(true); }, 40); setTimeout(() => O.classList.remove('appuie'), 330);
  // G, U, Z : trois lettres jetées à l'écran
  const [g, u, z] = O.querySelectorAll('.logo-o b'), b = $('.gros-buzzer');
  [[g, -30, 20, -34, -9.4], [u, 0, -34, 20, 0], [z, 32, 18, 30, 9.4]].forEach(([l, x, y, tour, place], i) => {
    const loin = `translate(${x}vmin, ${y}vmin) scale(5.5) rotate(${tour}deg)`, la = `translate(calc(${place} * var(--u)), calc(15.5 * var(--u))) scale(2.1) rotate(${[-5, 3, -3][i]}deg)`;
    anim(l, [{ opacity: 0, transform: loin }, { opacity: 1, transform: loin, offset: 0.02 }, { opacity: 1, transform: la }], i + 0.86, 0.14 * TEMPS, 'cubic-bezier(.5, 0, .9, .6)'); eclat(i + 1, 0.42, 240); secouer(i + 1, 1.5);
  });
  anim(b, [{ transform: 'translateY(0)' }, { transform: 'translateY(70vh)' }], 0.86, 260, 'cubic-bezier(.6, 0, 1, .7)');
  // la troupe : deux temps chacun, une fois à droite, une fois à gauche
  F.forEach((p, i) => {
    const t = 4 + 2 * i, s = i % 2 ? -1 : 1, im = p.querySelector('img'), nom = p.querySelector('.nom'), sous = nom.querySelector('small');
    anim(p, [{ transform: `translateX(${101 * s}%)` }, { transform: 'none' }], t - 0.22, 0.24 * TEMPS, 'cubic-bezier(.3, 0, .2, 1)');
    anim(im, [{ transform: `translateX(${46 * s}vmin) scale(.9)` }, { transform: `translateX(${-3 * s}vmin) scale(1.02)`, offset: 0.24, easing: 'linear' }, { transform: `translateX(${-7 * s}vmin) scale(1.05)` }], t - 0.12, 2.1 * TEMPS, COUP);
    anim(nom, [{ opacity: 0, transform: 'translateY(-50%) scale(2.1) rotate(-7deg)' }, { opacity: 1, transform: 'translateY(-50%) scale(.97) rotate(-4deg)' }], t + 0.13, 0.12 * TEMPS, 'cubic-bezier(.5, 0, .8, .8)'); anim(sous, [{ opacity: 0, transform: 'translateY(2vmin) scale(.8)' }, { opacity: 1, transform: 'none' }], t + 0.5, 150, REBOND);
    eclat(t, 0.30, 200); secouer(t + 0.25, 0.8); a(t + 2.05, () => { p.style.visibility = 'hidden'; });
  });
  // le bouquet : tout le monde, et le rideau
  a(15.6, () => calmer(false)); a(15.98, () => { B.classList.add('la'); for (const p of F) p.style.visibility = 'hidden'; }); eclat(16, 1, 520); secouer(16, 2.2);
  B.querySelectorAll('.grand-logo b').forEach((l, i) => anim(l, [{ transform: 'scale(2.6)', opacity: 0 }, { transform: 'scale(.94)', opacity: 1, offset: 0.5 }, { transform: `rotate(${[-4, 2, -2][i]}deg)`, opacity: 1 }], 16 + i * 0.07, 330)); anim(B.querySelector('.devise-o'), [{ transform: 'translateY(4vmin) scale(.7)', opacity: 0 }, { transform: 'none', opacity: 1 }], 16.7, 260, REBOND);
  B.querySelectorAll('.foule-o img').forEach((im, i) => anim(im, [{ transform: 'translateY(100%)' }, { transform: 'translateY(-5%)', offset: 0.6 }, { transform: 'none' }], 16.05 + (7 - i) * 0.09, 420));
  for (let i = 0; i < 70; i++) { const p = el('papier'); p.style.background = ['#FF4434', '#fff', '#7A35FF', '#7FE3D2', '#FFA8CD'][i % 5]; B.append(p); const an = Math.random() * Math.PI * 2, d = 25 + Math.random() * 70; anim(p, [{ transform: 'translate(0, 0) scale(0)' }, { transform: `translate(${Math.cos(an) * d}vmin, ${Math.sin(an) * d * 0.7 - 24}vmin) rotate(${Math.random() * 720}deg)`, offset: 0.35, easing: 'cubic-bezier(.4, 0, .9, .6)' }, { transform: `translate(${Math.cos(an) * d * 1.25}vmin, ${70 + Math.random() * 30}vmin) rotate(${Math.random() * 1600 - 800}deg)` }], 16, 1900 + Math.random() * 900, 'cubic-bezier(.1, .8, .3, 1)'); }
  a(18.9, lever); return c.fin;
}
/** l'écran disparaît sans cérémonie : essais, ou page posée sur Unreal */
export function effacer() { fini = true; clearInterval(fil); O.classList.add('fini'); O.replaceChildren(); }
/** ce qui se passe quand on appuie : tout de suite si c'est prêt, dès que ça l'est sinon */
export function surAppui(fn) { lancer = fn; if (pretA && demande) fn(); }
export function appuyer() {
  if (enCours) { enCours.passer(); return; } if (fini) return; if (pretA) { if (lancer) lancer(); return; }
  demande = true; O.classList.remove('presse'); void O.offsetWidth; O.classList.add('presse'); dire('Encore un instant, ça s\'ouvrira tout seul'); affiche = performance.now() + 1600;
}
export const enPlace = () => !!enCours && !!enCours.leve || fini && !enCours, estPret = () => !!pretA;
if (SANS) effacer(); else { monter(); fil = setInterval(avancer, 60); O.addEventListener('click', appuyer); }
window.guzOuverture = { appuyer, estPret, get etapes() { return etapes.map((e) => [e.texte, e.fini]); }, get part() { return vu; } };
