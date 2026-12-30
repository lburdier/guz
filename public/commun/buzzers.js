// GUZ — les buzzers au choix : chacun a sa forme, sa couleur, son mot et son bruit (tous fabriqués ici, rien d'enregistré).
const FORMES = {
  rond: () => 1, carre: (a) => 0.94 / Math.pow(Math.abs(Math.cos(a)) ** 4.5 + Math.abs(Math.sin(a)) ** 4.5, 1 / 4.5), fleur: (a) => 0.95 + 0.07 * Math.cos(a * 8), hexa: (a) => 0.93 / Math.cos(((a % (Math.PI / 3)) + Math.PI / 3) % (Math.PI / 3) - Math.PI / 6) * 0.98 + 0.02,
  etoile: (a) => 0.94 + 0.09 * (1 - 2 * Math.abs(((a * 14 / Math.PI / 2) % 1 + 1) % 1 - 0.5) * 2), nuage: (a) => 0.90 + 0.13 * Math.abs(Math.cos(a * 3.5)), goutte: (a) => 0.95 + 0.20 * Math.max(0, -Math.sin(a)) ** 9, cloche: (a) => 0.92 + 0.13 * Math.max(0, Math.cos(a - Math.PI * 0.2)) ** 12 + 0.13 * Math.max(0, Math.cos(a - Math.PI * 0.8)) ** 12,
  pixel: (a) => { const c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)), g = (v) => v; let r = 1.02; for (const [x, y] of [[0.98, 0.42], [0.72, 0.72], [0.42, 0.98]]) { const t = Math.min(x / Math.max(c, 1e-6), y / Math.max(s, 1e-6)); r = Math.max(r === 1.02 ? 0 : r, t); } return g(r); },
};
const contour = (f, r, dy = 0) => { let d = ''; for (let i = 0; i < 180; i++) { const a = i / 180 * Math.PI * 2, q = FORMES[f](a) * r; d += (i ? 'L' : 'M') + (100 + q * Math.cos(a)).toFixed(1) + ' ' + (100 + dy + q * Math.sin(a)).toFixed(1); } return d + 'Z'; };
const melange = (c, v, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(c.slice(i, i + 2), 16) * (1 - k) + v * k).toString(16).padStart(2, '0')).join('');
let teintes = null;                                  // les dégradés vivent une seule fois dans la page : un écran caché ne doit pas les emporter
function teinter(b, k) {
  if (!teintes) { teintes = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); teintes.setAttribute('width', 0); teintes.setAttribute('height', 0); teintes.setAttribute('aria-hidden', 'true'); teintes.style.position = 'absolute'; document.body.appendChild(teintes); }
  if (!teintes.querySelector('#' + k)) teintes.insertAdjacentHTML('beforeend', `<radialGradient id="${k}" cx=".38" cy=".26" r=".95"><stop offset="0" stop-color="${melange(b.c, 255, 0.42)}"/><stop offset=".5" stop-color="${b.c}"/><stop offset="1" stop-color="${melange(b.c, 0, 0.30)}"/></radialGradient><linearGradient id="${k}r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#C9CED8"/><stop offset="1" stop-color="#7E8694"/></linearGradient>`);
}
export function dessinBuzzer(b, mot = true) {
  const k = 'bz-' + b.id, n = b.mot.length, t = n <= 4 ? 44 : n <= 6 ? 33 : 27; teinter(b, k);
  return `<svg class="buzzer" viewBox="0 0 200 212" aria-hidden="true">
  <ellipse cx="100" cy="190" rx="84" ry="13" fill="rgba(0,0,0,.38)"/><path d="${contour(b.f, 88, 12)}" fill="#3a3f4a"/><path d="${contour(b.f, 88, 4)}" fill="url(#${k}r)"/><path d="${contour(b.f, 75, 7)}" fill="#1d2027"/>
  <g class="dessus"><path d="${contour(b.f, 70, 6)}" fill="${melange(b.c, 0, 0.45)}"/><path d="${contour(b.f, 70, -6)}" fill="url(#${k})"/><ellipse cx="82" cy="58" rx="36" ry="15" fill="#fff" opacity=".34" transform="rotate(-14 82 58)"/>${mot ? `<text x="100" y="${98 + t * 0.34}" text-anchor="middle" font-family="'Bagel Fat One', 'Arial Black', sans-serif" font-size="${t}" fill="#fff" stroke="${melange(b.c, 0, 0.55)}" stroke-width="5" paint-order="stroke" stroke-linejoin="round">${b.mot}</text>` : ''}</g></svg>`;
}
/** bruits : n(fréquence, début, durée, options) joue une note ; b(début, durée, options) un souffle */
export const BRUITS = {
  classique: (n) => { n(118, 0, 0.5, { type: 'sawtooth', vol: 0.3, filtre: 1400 }); n(122, 0, 0.5, { type: 'sawtooth', vol: 0.3, filtre: 1400 }); n(236, 0, 0.5, { type: 'square', vol: 0.08, filtre: 1800 }); },
  klaxon: (n) => { for (const f of [233, 294, 349]) { n(f, 0, 0.22, { type: 'sawtooth', vol: 0.16, filtre: 1500 }); n(f, 0.28, 0.6, { type: 'sawtooth', vol: 0.18, filtre: 1500 }); } },
  canard: (n, b) => { for (const t of [0, 0.24]) { n(430, t, 0.17, { type: 'sawtooth', vers: 270, vol: 0.32, filtre: 1700 }); n(860, t, 0.15, { type: 'square', vers: 520, vol: 0.08, filtre: 2400 }); b(t, 0.12, { type: 'bandpass', freq: 1100, vers: 700, q: 6, vol: 0.22 }); } },
  laser: (n) => { for (const t of [0, 0.13, 0.26]) n(2100, t, 0.16, { type: 'square', vers: 160, vol: 0.13, filtre: 4200 }); },
  airhorn: (n) => { for (const t of [0, 0.17, 0.34, 0.51]) for (const f of [466, 587, 698]) n(f, t, t === 0.51 ? 0.7 : 0.13, { type: 'sawtooth', vol: 0.12, filtre: 3400 }); },
  cloche: (n) => { for (const [f, v, d] of [[880, 0.3, 1.5], [1760, 0.14, 1.1], [2637, 0.09, 0.8], [4224, 0.05, 0.45]]) { n(f, 0, d, { type: 'sine', vol: v }); n(f, 0.2, d, { type: 'sine', vol: v * 0.7 }); } },
  sirene: (n) => { [[660, 0], [494, 0.24], [660, 0.48], [494, 0.72]].forEach(([f, t]) => { n(f, t, 0.24, { type: 'triangle', vol: 0.3 }); n(f, t, 0.24, { type: 'square', vol: 0.05, filtre: 1800 }); }); },
  prout: (n, b) => { let t = 0; for (let i = 0; i < 13; i++) { const d = 0.032 + i * 0.0035; n(105 - i * 3.2 + (i % 3) * 9, t, d * 1.5, { type: 'sawtooth', vers: 62, vol: 0.34, filtre: 620 }); t += d; } b(0, 0.5, { freq: 420, vers: 160, vol: 0.16 }); },
  basse: (n) => { for (let i = 0; i < 6; i++) { n(55, i * 0.11, 0.13, { type: 'sawtooth', vol: 0.42, filtre: i % 2 ? 900 : 260 }); n(110, i * 0.11, 0.11, { type: 'square', vol: 0.10, filtre: i % 2 ? 1600 : 420 }); } n(41, 0, 0.75, { type: 'sine', vol: 0.5 }); },
  arcade: (n) => { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => n(f, i * 0.05, 0.07, { type: 'square', vol: 0.12, filtre: 5000 })); },
  gong: (n, b) => { for (const [f, v, d] of [[98, 0.5, 2.4], [147, 0.25, 2.0], [233, 0.16, 1.6], [311, 0.10, 1.2], [523, 0.05, 0.8]]) n(f, 0, d, { type: 'sine', vol: v }); b(0, 0.12, { freq: 900, vers: 200, vol: 0.4 }); },
  ovni: (n) => { for (let i = 0; i < 7; i++) n(i % 2 ? 980 : 520, i * 0.075, 0.09, { type: 'sine', vers: i % 2 ? 520 : 1250, vol: 0.24 }); n(1700, 0.5, 0.35, { type: 'sine', vers: 280, vol: 0.16 }); },
};
export const unBuzzer = (D, id) => D.buzzers.find((b) => b.id === id) || D.buzzers[0];
