// GUZ — le réveillon : le 31 décembre au soir, un compte à rebours se pose au-dessus du jeu, qui continue. À minuit, feu d'artifice.
// Pour l'essayer un autre jour : ajouter  ?minuit=20  à l'adresse de la télé (minuit dans vingt secondes).
const COULEURS = ['#FFD23F', '#FF5FA8', '#5CE0E6', '#9BE564', '#FF8A3D', '#B48CFF', '#FFFFFF'];
/** heure() : l'heure du PC du jeu ; dire(qui, texte) ; libre() : personne ne parle et aucune question n'est posée ; fete() et finFete() : la salle */
import { flotter, ranger } from '/tv/flottants.js';
export function creerMinuit({ heure, essai, phrases, dire, libre, tic, petard, fete, finFete }) {
  const boite = document.createElement('div'); boite.id = 'minuit'; boite.hidden = true; document.body.append(boite); flotter(boite, ['haut', 'sous', 'plus-bas', 'gauche', 'droite', 'bas'], '.puce');
  let cible = 0, an = 0, dernier = null, fait = false; const dits = new Set();
  const viser = () => { const d = new Date(heure()); an = d.getFullYear() + 1; if (essai) cible = heure() + essai * 1000; else if (d.getMonth() === 11 && d.getDate() === 31) cible = new Date(an, 0, 1).getTime(); };
  const montrer = (cle, html) => { if (dernier === cle) return false; dernier = cle; boite.hidden = !html; boite.innerHTML = html || ''; if (html) ranger(boite); return true; };
  const une = (qui, texte) => { if (!texte || dits.has(texte) || !libre()) return; dits.add(texte); dire(qui, texte); };
  function tic_() {
    if (!cible) return; const r = (cible - heure()) / 1000;
    if (r > 600) return; if (r < -17) { montrer('', ''); cible = 0; finFete(); return; }
    if (r > 10) {
      const s = Math.ceil(r), t = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; montrer('p' + s, `<p class="puce"><b>${an}</b> dans ${t}</p>`);
      if (r < 598 && r > 480) une('eve', phrases.eveMinuit && phrases.eveMinuit[0]); if (r < 61 && r > 24) une('guz', phrases.minuitBientot && phrases.minuitBientot[0]); return;
    }
    if (r > 0) { const n = Math.ceil(r); if (montrer('c' + n, `<b class="chiffre">${n}</b>`)) { tic(n); dire('guz', phrases.compte[10 - n]); } return; }
    if (!fait) { fait = true; montrer('fin', `<p class="voeux"><small>Bonne année</small><b>${an}</b></p>`); fete(); dire('guz', phrases.bonneAnnee[0]); setTimeout(() => { if (libre()) dire('guz', phrases.bonneAnnee[1]); }, 4200); feux(15000); }
  }
  // des fusées en 2D, légères : une traînée, une gerbe, des étincelles qui retombent
  function feux(duree) {
    const c = document.createElement('canvas'), x = c.getContext('2d'), L = c.width = 1280, H = c.height = Math.round(1280 * innerHeight / innerWidth); c.id = 'feux'; document.body.append(c);
    const F = [], E = [], t0 = performance.now(); let avant = t0, prochaine = 0;
    const tirer = (t) => { const a = 0.12 + Math.random() * 0.76; F.push({ x: a * L, y: H, vy: -(0.62 + Math.random() * 0.26) * H, but: (0.10 + Math.random() * 0.34) * H, c: COULEURS[Math.floor(Math.random() * COULEURS.length)] }); prochaine = t + 260 + Math.random() * 420; };
    const eclater = (f) => { const n = 54, v = 150 + Math.random() * 130, deux = COULEURS[Math.floor(Math.random() * COULEURS.length)]; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + Math.random() * 0.1, k = v * (i % 3 ? 1 : 0.55) * (0.86 + Math.random() * 0.2); E.push({ x: f.x, y: f.y, vx: Math.cos(a) * k, vy: Math.sin(a) * k, v: 1, d: 0.55 + Math.random() * 0.35, c: i % 3 ? f.c : deux }); } petard(f.x / L * 2 - 1); };
    (function image(t) {
      const dt = Math.min(0.05, (t - avant) / 1000); avant = t; if (t - t0 < duree - 2500 && t > prochaine) tirer(t);
      x.globalCompositeOperation = 'destination-out'; x.fillStyle = 'rgba(0,0,0,.17)'; x.fillRect(0, 0, L, H); x.globalCompositeOperation = 'lighter';
      for (let i = F.length - 1; i >= 0; i--) { const f = F[i]; f.y += f.vy * dt; f.vy *= 1 - 0.55 * dt; x.fillStyle = f.c; x.fillRect(f.x - 1.5, f.y, 3, 9); if (f.y <= f.but || f.vy > -60) { eclater(f); F.splice(i, 1); } }
      for (let i = E.length - 1; i >= 0; i--) { const e = E[i]; e.v -= dt * e.d; if (e.v <= 0) { E.splice(i, 1); continue; } e.vx *= 1 - 1.5 * dt; e.vy = e.vy * (1 - 1.5 * dt) + 95 * dt; e.x += e.vx * dt; e.y += e.vy * dt; x.globalAlpha = Math.min(1, e.v * 1.4); x.fillStyle = e.c; x.beginPath(); x.arc(e.x, e.y, 2.3, 0, 6.283); x.fill(); } x.globalAlpha = 1;
      if (t - t0 < duree || E.length) requestAnimationFrame(image); else c.remove();
    })(t0);
  }
  viser(); setInterval(() => { if (!cible && !fait) viser(); }, 30000); setInterval(tic_, 100);
}
