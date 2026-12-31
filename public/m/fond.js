// GUZ — le fond du téléphone : les néons du plateau, peints une fois par couleur puis laissés tranquilles. Tant que rien ne change, le téléphone n'a rien à recalculer.
// Les vitres (réponses, barre du haut…) montrent ce même fond, flouté d'avance : le verre dépoli ne coûte plus rien, même sur un petit téléphone.
const NUIT = '#0D0920', charger = (u) => new Promise((ok, non) => { const i = new Image(); i.onload = () => ok(i); i.onerror = non; i.src = u; });
/** tout ce qui est en verre pendant la partie */
const VITRES = '#tete, .atout, .etiquette, .rep, .raccourcis button, .manches, .morceau, .bascule, .rond-de';
const toile = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

/** `dossier` : où sont les images ; `voile` : assombrir le milieu, derrière les textes de la partie ; `verre` : préparer le fond flouté des vitres */
export function creerFond(hote, { dossier = '/visuels/fond/', voile = true, verre = true } = {}) {
  let images = null, demande = null, peinte = '', W = 0, H = 0, devant = null, adresse = null, attente = 0, fini = 0;
  const taille = () => { const l = document.documentElement.clientWidth || innerWidth, h = Math.max(innerHeight, hote.clientHeight || 0); if (l === W && Math.abs(h - H) < 2) return false; if (l === W && h < H) return false; W = l; H = h; return true; };
  function peindre(a, b) {
    const k = Math.min(1.5, window.devicePixelRatio || 1), c = toile(W * k, H * k), x = c.getContext('2d'), w = c.width, h = c.height, [lum, coeur] = images, e = Math.max(w / lum.naturalWidth, h / lum.naturalHeight), L = lum.naturalWidth * e, HL = lum.naturalHeight * e;
    x.fillStyle = NUIT; x.fillRect(0, 0, w, h); x.imageSmoothingQuality = 'high'; x.drawImage(lum, (w - L) / 2, 0, L, HL);
    const t = 174 * Math.PI / 180, dx = Math.sin(t), dy = -Math.cos(t), m = (Math.abs(w * dx) + Math.abs(h * dy)) / 2, g = x.createLinearGradient(w / 2 - dx * m, h / 2 - dy * m, w / 2 + dx * m, h / 2 + dy * m); g.addColorStop(0.12, a); g.addColorStop(0.88, b);
    x.globalCompositeOperation = 'multiply'; x.fillStyle = g; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'source-over'; x.drawImage(coeur, (w - L) / 2, 0, L, HL);
    if (!voile) return c;
    // un voile sombre au milieu, et derrière les titres : aucune barre lumineuse ne passe au travers des lettres
    const v = x.createLinearGradient(0, 0, 0, h); for (const [p, o] of [[0, 0.04], [0.09, 0.46], [0.64, 0.44], [1, 0.06]]) v.addColorStop(p, `rgba(9,6,24,${o})`); x.fillStyle = v; x.fillRect(0, 0, w, h);
    const sur = parseFloat(getComputedStyle(document.getElementById('app') || hote).paddingTop) || 0; x.save(); x.translate(w / 2, (112 + sur) * k); x.scale(0.56 * w / (128 * k), 1); const r = x.createRadialGradient(0, 0, 0, 0, 0, 128 * k); for (const [p, o] of [[0, 0.88], [0.3, 0.88], [0.62, 0.6], [1, 0]]) r.addColorStop(p, `rgba(9,6,24,${o})`); x.fillStyle = r; x.fillRect(-w, -140 * k, 2 * w, 280 * k); x.restore(); return c;
  }
  /** le même fond, flouté et plus vif : réduit de moitié en moitié, puis agrandi */
  function depolir(c) {
    let p = c, w = W / 2, h = H / 2; while (w > 8) { const q = toile(w, h), x = q.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(p, 0, 0, q.width, q.height); p = q; w /= 2; h /= 2; }
    for (const n of [8, 4]) { const q = toile(W / n, H / n), x = q.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(p, 0, 0, q.width, q.height); p = q; }
    const x = p.getContext('2d'), d = x.getImageData(0, 0, p.width, p.height), v = d.data; for (let i = 0; i < v.length; i += 4) { const l = v[i] * 0.213 + v[i + 1] * 0.715 + v[i + 2] * 0.072; for (let j = 0; j < 3; j++) v[i + j] = l + (v[i + j] - l) * 1.7; } x.putImageData(d, 0, 0);
    return new Promise((ok) => { p.toBlob((b) => ok(b && URL.createObjectURL(b)), 'image/png'); });
  }
  async function appliquer() {
    const la = demande, cle = la.join() + W + 'x' + H; if (!images || cle === peinte) return; peinte = cle; const c = peindre(...la), avant = devant, u = verre ? await depolir(c) : null; if (peinte !== cle) { if (u) URL.revokeObjectURL(u); return; }
    c.style.width = W + 'px'; c.style.height = H + 'px'; hote.append(c); devant = c; const doux = avant && c.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches, a = doux ? c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 520, easing: 'ease-out' }) : null, n = ++fini;
    setTimeout(() => { if (u) { const s = document.documentElement.style; s.setProperty('--verre', `url("${u}")`); s.setProperty('--fl', W + 'px'); s.setProperty('--fh', H + 'px'); const v = adresse; adresse = u; if (v) setTimeout(() => URL.revokeObjectURL(v), 4000); } }, doux ? 200 : 0);
    const nettoyer = () => { if (n === fini) for (const x of [...hote.children]) if (x !== devant) x.remove(); }; if (a) a.onfinish = nettoyer; else nettoyer();
  }
  const demander = (ms) => { clearTimeout(attente); attente = setTimeout(appliquer, ms); };
  Promise.all(['calme.webp', 'calme-coeur.webp'].map((n) => charger(dossier + n))).then((l) => { images = l; if (demande) { taille(); appliquer(); } }).catch(() => { /* sans image, il reste la nuit violette */ });
  addEventListener('resize', () => { if (demande && taille()) demander(180); });
  return {
    /** les deux couleurs des néons ; `calme` : on attend que le doigt ait fini de choisir */
    teindre(a, b, patience = 0) { const s = document.documentElement.style; s.setProperty('--fa', a); s.setProperty('--fb', b); demande = [a, b]; taille(); if (images) demander(patience); },
    /** chaque vitre montre le morceau de fond qui est derrière elle */
    vitrer(racine) { const l = racine.querySelectorAll(VITRES), r = [...l].map((e) => e.getBoundingClientRect()); l.forEach((e, i) => { const x = Math.round(r[i].left), y = Math.round(r[i].top), k = x + ',' + y; if (e._givre === k && e.style.getPropertyValue('--vx')) return; e._givre = k; e.style.setProperty('--vx', -x + 'px'); e.style.setProperty('--vy', -y + 'px'); }); },
  };
}
