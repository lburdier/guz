// GUZ — ce que le grand mur montre pendant les épreuves : l'écho, le gribouillage, « qui de nous », les ballons ; et la démonstration d'Ève pour chacune.
// `o` : les outils de dessin de ecrans.js. Chaque tableau reçoit (x : dessin, e : état de la partie, t : secondes depuis son arrivée).
const pi = Math.PI;
// les quatre touches de l'écho : les couleurs des réponses, avec une forme pour ne pas dépendre des couleurs
export const TOUCHES = [['#2EE6C5', 'rond'], ['#FFC22E', 'triangle'], ['#FF5FA8', 'carre'], ['#7C8CFF', 'etoile']];
export const ENCRES = ['#17131F', '#E8301A', '#FF8A1C', '#FFC928', '#2FA84F', '#2C7BE8', '#8A4FE0', '#FFFFFF'], TRAITS = [7, 16, 34, 70];
// sur le mur de LED, le blanc brûle les couleurs : la feuille y est plus sombre, et les encres plus profondes
export const PAPIER_MUR = '#C9C5BB', ENCRES_MUR = ['#05040A', '#B80E02', '#CF5200', '#D89A00', '#04701F', '#0446A8', '#5014AC', PAPIER_MUR];

/** une forme centrée en (a, b), de rayon r */
export function forme(x, nom, a, b, r) {
  x.beginPath();
  if (nom === 'rond') x.arc(a, b, r * 0.88, 0, 2 * pi);
  else if (nom === 'carre') x.roundRect(a - r * 0.78, b - r * 0.78, r * 1.56, r * 1.56, r * 0.22);
  else if (nom === 'triangle') { for (let i = 0; i < 3; i++) { const g = -pi / 2 + i * 2 * pi / 3; x.lineTo(a + Math.cos(g) * r * 1.08, b + r * 0.16 + Math.sin(g) * r * 1.08); } x.closePath(); }
  else { for (let i = 0; i < 10; i++) { const g = -pi / 2 + i * pi / 5, q = i % 2 ? r * 0.50 : r * 1.10; x.lineTo(a + Math.cos(g) * q, b + Math.sin(g) * q); } x.closePath(); }
}
/** un trait de crayon, lissé entre les points ; coordonnées 0-1000 en largeur, 0-750 en hauteur */
export function tracer(x, s, k, encres = ENCRES, gros = 1) {
  const p = s.p, n = p.length; x.lineCap = x.lineJoin = 'round'; x.lineWidth = TRAITS[s.e] * k * gros; x.strokeStyle = x.fillStyle = encres[s.c];
  if (n === 2) { x.beginPath(); x.arc(p[0] * k, p[1] * k, TRAITS[s.e] * k * gros / 2, 0, 2 * pi); x.fill(); return; }
  x.beginPath(); x.moveTo(p[0] * k, p[1] * k); for (let i = 2; i < n - 2; i += 2) x.quadraticCurveTo(p[i] * k, p[i + 1] * k, (p[i] + p[i + 2]) / 2 * k, (p[i + 1] + p[i + 3]) / 2 * k); x.lineTo(p[n - 2] * k, p[n - 1] * k); x.stroke();
}
/** la feuille en cours : elle garde les traits reçus, et ne redessine que les nouveaux */
export function creerFeuille(l = 1200) {
  const c = document.createElement('canvas'); c.width = l; c.height = l * 0.75; const x = c.getContext('2d'); let L = [], version = 0;
  const vider = () => { x.fillStyle = PAPIER_MUR; x.fillRect(0, 0, l, l * 0.75); version++; }, encrer = (s) => tracer(x, s, l / 1000, ENCRES_MUR, 1.2); vider();
  return { c, get version() { return version; }, get vide() { return !L.length; }, get traits() { return L; },
    ajouter(s) { L.push(s); encrer(s); version++; }, effacer() { L = []; vider(); }, poser(l2) { L = l2.slice(); vider(); for (const s of L) encrer(s); version++; } };
}
export function tableaux(o) {
  const { W, H, texte, lignes, tete, pastille, boite, puce, pose, etoile, telephone, doigt, joueursDe, rebond, doux, borne, D, BAGEL, INTER, feuille, heure } = o;
  const touche = (x, i, a, b, r, on, o2 = {}) => { const [c, f] = TOUCHES[i]; x.save(); x.translate(a, b); const s = 1 + 0.10 * on; x.scale(s, s); if (on > 0.02) { x.shadowColor = c; x.shadowBlur = 130 * on; } boite(x, -r, -r, 2 * r, 2 * r, r * 0.42); x.globalAlpha = o2.pale ?? (0.34 + 0.66 * on); x.fillStyle = c; x.fill(); x.shadowColor = 'transparent'; x.globalAlpha = 1; x.lineWidth = r * 0.055; x.strokeStyle = `rgba(255,255,255,${0.35 + 0.65 * on})`; x.stroke(); forme(x, f, 0, 0, r * 0.46); x.fillStyle = on > 0.3 ? '#fff' : 'rgba(255,255,255,.72)'; x.fill(); x.restore(); };
  // un ballon de baudruche à plat
  const ballon = (x, a, b, r, c, o2 = {}) => { x.save(); x.translate(a, b); x.scale(1 + (o2.e || 0), 1 - (o2.e || 0)); const g = x.createRadialGradient(-r * 0.35, -r * 0.42, r * 0.08, 0, 0, r * 1.15); g.addColorStop(0, '#fff'); g.addColorStop(0.16, c); g.addColorStop(1, c); x.beginPath(); x.moveTo(0, r * 1.22); x.bezierCurveTo(-r * 0.5, r * 0.95, -r, r * 0.4, -r, -r * 0.08); x.bezierCurveTo(-r, -r * 0.66, -r * 0.55, -r, 0, -r); x.bezierCurveTo(r * 0.55, -r, r, -r * 0.66, r, -r * 0.08); x.bezierCurveTo(r, r * 0.4, r * 0.5, r * 0.95, 0, r * 1.22); x.closePath(); x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = 30; x.shadowOffsetY = 12; x.fillStyle = g; x.fill(); x.shadowColor = 'transparent'; x.beginPath(); x.moveTo(-r * 0.10, r * 1.36); x.lineTo(0, r * 1.18); x.lineTo(r * 0.10, r * 1.36); x.closePath(); x.fillStyle = c; x.fill(); x.restore(); };
  const eclat = (x, a, b, r, t, c) => { etoile(x, a, b, 13, r * 1.25, r * 0.72, t); x.fillStyle = '#fff'; x.fill(); etoile(x, a, b, 11, r * 0.92, r * 0.55, -t); x.fillStyle = c; x.fill(); };
  const connectes = (e) => e.joueurs.filter((j) => j.connecte);
  // à quel moment de la suite en est-on ? rend [numéro, allumage 0..1] ou null
  const note = (E, now) => { const u = (now - E.montreA) / E.pas; if (u < 0 || u >= E.suite.length) return null; const n = Math.floor(u), f = u - n; return [n, f < 0.76 ? 1 - 0.25 * f : 0]; };
  // le dessin sur sa feuille scotchée
  const papier = (x, a, b, l, tourne = 0) => { const h = l * 0.75; x.save(); x.translate(a, b); x.rotate(tourne); x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 50; x.shadowOffsetY = 18; x.fillStyle = PAPIER_MUR; boite(x, -l / 2, -h / 2, l, h, 18); x.fill(); x.shadowColor = 'transparent'; boite(x, -l / 2, -h / 2, l, h, 18); x.save(); x.clip(); x.drawImage(feuille.c, -l / 2, -h / 2, l, h); x.restore(); x.fillStyle = 'rgba(255,214,120,.72)'; for (const s of [-1, 1]) { x.save(); x.translate(s * l * 0.44, -h / 2); x.rotate(s * 0.5); x.fillRect(-52, -17, 104, 34); x.restore(); } x.restore(); };
  // un petit cactus dessiné trait par trait, pour la démonstration
  const CACTUS = [[4, 1, 500, 640, 500, 210], [4, 1, 500, 430, 360, 430, 360, 300], [4, 1, 500, 500, 640, 500, 640, 350], [2, 1, 380, 640, 620, 640, 580, 730, 420, 730, 380, 640], [0, 0, 470, 330, 470, 332], [0, 0, 530, 330, 530, 332], [0, 0, 465, 385, 500, 405, 535, 385]];
  return {
    // ------------------------------------------------------------ les ballons
    ballon(x, e, t) {
      const q = e.question, E = q.epreuve, s = Math.max(0, Math.ceil((q.finA - heure()) * (e.vitesse || 1) / 1000)), pret = heure() >= q.ouvreA; texte(x, pret ? 'Pompez !' : 'Prêts ?', 640, 330 + (pret ? Math.sin(t * 9) * 8 : 0), 270, { max: 1050, lueur: 'rgba(255,255,255,.45)' }); if (pret) texte(x, String(s), 1560, 330, 420, { c: s <= 4 ? '#FFD23F' : '#fff', lueur: s <= 4 ? '#FF3B2F' : 'rgba(255,255,255,.4)' }); else ballon(x, 1560, 300, 170 + Math.sin(t * 5) * 12, '#FF5FA8'); void E;
    },
    ballon_fin(x, e, t) {
      const r = e.resultat, E = e.question.epreuve, L = connectes(e).map((j) => ({ j, r: r.resultats[j.id] || {} })).sort((a, b) => (b.r.taille || 0) - (a.r.taille || 0)), n = L.length, d = Math.min(330, 1750 / n), max = Math.max(1, E.limite); texte(x, `Ils éclataient à ${E.limite}`, W / 2, 92, 96, { max: 1500 });
      L.forEach(({ j, r: y }, i) => { const a = W / 2 + (i - (n - 1) / 2) * d, k = rebond((t - 0.15 * i) / 0.55), c = D.couleurs[j.couleur], z = d * (0.16 + 0.24 * Math.pow((y.taille || 0) / max, 0.6)) * k; if (k <= 0) return; if (y.creve) { x.save(); x.translate(a, 320); x.scale(k, k); eclat(x, 0, 0, d * 0.36, 0.3, '#FF4B3A'); texte(x, 'PAF', 0, 4, d * 0.24, { c: '#fff' }); x.restore(); } else { ballon(x, a, 320, z, c); texte(x, String(y.taille || 0), a, 320, Math.max(40, z * 0.8), { c: '#fff', lueur: 'rgba(0,0,0,.5)', flou: 14 }); if (y.gros) pose(x, 'couronne', '#FFD23F', a, 320 - z - 48, 100); } texte(x, j.nom, a, 545, 46, { f: INTER, max: d - 16 }); });
    },
    regle_ballon(x, e, t) {
      const c = t % 7, L = joueursDe(e).slice(0, 3), T = [Math.min(1, c / 4.4), Math.min(0.62, c / 5.2), Math.min(1, c / 3.1)], paf = c > 3.1; telephone(x, 350, 400, 560, (y, l, h) => { const on = Math.sin(t * 11) > 0.2 && c < 4.4; pastille(y, l / 2, h * 0.56, l * (on ? 0.34 : 0.38), '#FF4B6E', 10); texte(y, 'POMPE', l / 2, h * 0.56 + 4, 52); texte(y, 'Ton ballon', l / 2, 74, 40, { f: INTER }); }, -0.05); if (c < 4.4) doigt(x, 368, 440 + (Math.sin(t * 11) > 0.2 ? 6 : -14), 1.1, 0);
      L.forEach((j, i) => { const a = 860 + i * 400, r = 60 + 150 * T[i] ** 0.6, co = D.couleurs[j.couleur]; if (i === 2 && paf) { const k = rebond((c - 3.1) * 4); x.save(); x.translate(a, 300); x.scale(k, k); eclat(x, 0, 0, 190, t, '#FF4B3A'); texte(x, 'PAF !', 0, 6, 104); x.restore(); } else ballon(x, a + (i === 0 && T[0] > 0.86 && c < 4.6 ? Math.sin(t * 50) * 7 : 0), 300, r, co, { e: 0.04 * Math.sin(t * 11 + i) }); if (i === 0 && c > 4.8) pose(x, 'couronne', '#FFD23F', a, 300 - r - 50, 130); tete(x, j, a, 610, 78, { gris: i === 2 && paf }); }); texte(x, 'Le plus gros gagne. S\'il éclate : zéro.', 1220, 62, 64, { f: INTER, g: 700, max: 1300 });
    },
    // ------------------------------------------------------------ l'écho
    echo(x, e, t) {
      const q = e.question, E = q.epreuve, now = heure(), N = note(E, now), montre = now < q.ouvreA, L = connectes(e), n = L.length;
      for (let i = 0; i < 4; i++) touche(x, i, W / 2 + (i - 1.5) * 400, montre ? 370 : 235, montre ? 168 : 116, N && E.suite[N[0]] === i ? N[1] : 0);
      if (montre) { texte(x, now < E.montreA ? 'Regardez bien…' : 'Retenez !', W / 2, 88, 100); for (let k = 0; k < E.suite.length; k++) pastille(x, W / 2 + (k - (E.suite.length - 1) / 2) * 62, 618, N && N[0] === k ? 21 : 14, N && k <= N[0] ? '#fff' : 'rgba(255,255,255,.32)', 0); return; }
      texte(x, 'À vous !', W / 2, 74, 84, { lueur: 'rgba(255,255,255,.45)' }); const d = Math.min(420, 1800 / n), u = E.suite.length;
      L.forEach((j, i) => { const a = W / 2 + (i - (n - 1) / 2) * d, f = E.faits[j.id] || 0, faux = E.rates[j.id], fini = f >= u, r = Math.min(70, d * 0.26); tete(x, j, a, 470, r, { gris: faux, trait: fini ? '#37E39B' : faux ? '#FF5A4E' : '#fff' }); if (fini || faux) { pastille(x, a + r * 0.78, 470 - r * 0.72, r * 0.36, fini ? '#37E39B' : '#FF5A4E', 5); pose(x, fini ? 'bon' : 'faux', '#101534', a + r * 0.78, 470 - r * 0.72, r * 0.5); } const p = Math.min(34, (d - 24) / u); for (let k = 0; k < u; k++) pastille(x, a + (k - (u - 1) / 2) * p, 470 + r + 42, p * 0.36, k < f ? '#37E39B' : faux && k === f ? '#FF5A4E' : 'rgba(255,255,255,.35)', 0); });
    },
    echo_fin(x, e, t) {
      const E = e.question.epreuve, r = e.resultat, u = E.suite.length, d = Math.min(230, 1760 / u), L = connectes(e).filter((j) => r.resultats[j.id] && r.resultats[j.id].ok), k0 = Math.floor(t / 0.34) % (u + 4); texte(x, 'Il fallait faire', W / 2, 92, 92); E.suite.forEach((i, k) => { const s = rebond((t - 0.12 * k) / 0.45); if (s <= 0) return; x.save(); x.translate(W / 2 + (k - (u - 1) / 2) * d, 285); x.scale(s, s); touche(x, i, 0, 0, d * 0.40, k === k0 ? 1 : 0.45, { pale: 1 }); x.restore(); });
      if (!L.length) { texte(x, 'Personne n\'a tout retenu', W / 2, 500, 70, { f: INTER, g: 650 }); return; } const g = Math.min(190, 1500 / L.length); L.forEach((j, i) => { const a = W / 2 + (i - (L.length - 1) / 2) * g; tete(x, j, a, 500, 66, { trait: '#37E39B' }); texte(x, j.nom, a, 598, 38, { f: INTER, max: g - 10 }); });
    },
    regle_echo(x, e, t) {
      const c = t % 7.4, S = [0, 2, 1, 3], k = Math.floor(c / 0.62), on = c < 2.6 && c % 0.62 < 0.48 ? S[k] : -1, d = c > 3.4 ? Math.floor((c - 3.4) / 0.7) : -1, tap = d >= 0 && d < 4 && (c - 3.4) % 0.7 > 0.34 ? S[d] : -1; texte(x, c < 3 ? 'Regarde bien l\'ordre' : 'Refais-le sur ton téléphone', 1130, 78, 84, { max: 1500 });
      for (let i = 0; i < 4; i++) touche(x, i, 760 + i * 330, 330, 138, i === on ? 1 : 0.05); const P = (i, l, h) => [l * (0.29 + 0.42 * (i % 2)), h * (0.38 + 0.31 * Math.floor(i / 2))]; telephone(x, 330, 390, 600, (y, l, h) => { texte(y, 'À toi !', l / 2, 68, 44); for (let i = 0; i < 4; i++) { const [a, b] = P(i, l, h); touche(y, i, a, b, l * 0.18, i === tap ? 1 : 0.25); } }, -0.05); if (d >= 0) { const i = S[Math.min(3, d)], [a, b] = P(i, 300, 600); doigt(x, 330 - 150 + a, 390 - 300 + b + (tap >= 0 ? 0 : -22), 1.05, tap >= 0 ? 0.4 : 0); } const f = d < 0 ? 0 : Math.min(4, d + (tap >= 0 ? 1 : 0)); for (let i = 0; i < 4; i++) pastille(x, 1090 + i * 110, 580, 34, i < f ? '#37E39B' : 'rgba(255,255,255,.3)', 0);
    },
    // ------------------------------------------------------------ le gribouillage
    dessin(x, e, t) {
      const q = e.question, j = e.joueurs.find((k) => k.id === q.epreuve.artiste); papier(x, 740, 325, 800, -0.012); if (!j) return; tete(x, j, 1590, 235, 140, { trait: '#FFD23F' }); texte(x, j.nom, 1590, 430, 92, { max: 560 }); texte(x, feuille.vide ? 'cherche l\'inspiration' : 'dessine', 1590, 510, 58, { f: INTER, g: 600, max: 560 }); pose(x, 'gribouille', '#FFD23F', 1590 + Math.sin(t * 7) * 24, 625 + Math.cos(t * 9) * 8, 120);
    },
    dessin_fin(x, e, t) { const q = e.question, r = e.resultat, n = Object.values(r.resultats).filter((k) => k.ok && !k.artiste).length; papier(x, 640, 325, 800, -0.02); texte(x, 'C\'était', 1560, 150, 66, { f: INTER, g: 600 }); lignes(x, q.epreuve.mot || (q.choix[r.bonne] || {}).t || '', 1560, 345, 150, 830, { f: BAGEL, nb: 3, inter: 1.0, lueur: n ? 'rgba(55,227,155,.6)' : 'rgba(255,90,78,.5)' }); texte(x, n ? `${n} ${n > 1 ? 'ont' : 'a'} trouvé` : 'Personne n\'a trouvé', 1560, 590, 60, { f: INTER, g: 650, c: n ? '#7CF0B8' : '#FFB3AC', max: 800 }); },
    regle_dessin(x, e, t) {
      const c = t % 8, L = joueursDe(e), n = Math.min(CACTUS.length, c / 0.62), J = L[0]; x.save(); x.translate(980, 385); x.rotate(-0.015); x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 40; x.shadowOffsetY = 14; x.fillStyle = PAPIER_MUR; boite(x, -360, -270, 720, 540, 16); x.fill(); x.shadowColor = 'transparent'; x.translate(-360, -270); let pt = null; for (let i = 0; i < Math.ceil(n); i++) { const [co, ep, ...p] = CACTUS[i], f = Math.min(1, n - i), nb = Math.max(2, Math.ceil(p.length / 2 * f)) * 2; tracer(x, { c: co, e: ep, p: p.slice(0, nb) }, 0.72, ENCRES_MUR, 1.2); pt = [p[nb - 2] * 0.72, p[nb - 1] * 0.72]; } x.restore(); if (pt && c < 4.4) doigt(x, 980 - 360 + pt[0], 385 - 270 + pt[1], 1.0, 0); tete(x, J, 330, 300, 150, { trait: '#FFD23F' }); texte(x, 'dessine', 330, 505, 66, { f: INTER, g: 650 }); texte(x, 'Un dessine, les autres devinent', W / 2, 60, 78, { max: 1600 });
      ['Une fourchette', 'Un cactus', 'Un peigne'].forEach((m, i) => { const on = i === 1 && c > 5.2; boite(x, 1430, 170 + i * 130, 500, 104, 52); x.fillStyle = on ? '#37E39B' : 'rgba(255,255,255,.18)'; x.fill(); texte(x, m, 1680, 224 + i * 130, 54, { f: INTER, c: on ? '#0b1020' : '#fff' }); }); L.slice(1, 4).forEach((j, i) => { const k = rebond((c - 5.2 - i * 0.25) / 0.4); if (k > 0) { x.save(); x.translate(1520 + i * 160, 610); x.scale(k, k); tete(x, j, 0, 0, 64, { trait: '#37E39B' }); x.restore(); } });
    },
    // ------------------------------------------------------------ qui de nous
    quidenous(x, e, t) { const q = e.question, L = q.epreuve.qui.map((id) => e.joueurs.find((j) => j.id === id)).filter(Boolean), n = L.length, d = Math.min(300, 1800 / n), r = Math.min(98, d * 0.38); lignes(x, q.texte, W / 2, 205, 130, 1750, { f: BAGEL, nb: 2, inter: 1.08, lueur: 'rgba(255,255,255,.35)' }); L.forEach((j, i) => { const a = W / 2 + (i - (n - 1) / 2) * d, v = e.repondu && e.repondu[j.id], b = 480 + (v ? 0 : Math.sin(t * 3 + i) * 7); tete(x, j, a, b, r, { trait: v ? '#37E39B' : '#fff' }); texte(x, j.nom, a, 480 + r + 42, 42, { f: INTER, max: d - 14 }); if (v) { pastille(x, a + r * 0.76, b - r * 0.72, r * 0.34, '#37E39B', 5); pose(x, 'bon', '#101534', a + r * 0.76, b - r * 0.72, r * 0.46); } }); },
    quidenous_fin(x, e, t) {
      const q = e.question, E = q.epreuve, r = e.resultat, V = E.votes || {}, elus = E.elus || [], L = E.qui.map((id) => e.joueurs.find((j) => j.id === id)).filter(Boolean).sort((a, b) => (V[b.id] || []).length - (V[a.id] || []).length), n = L.length, d = Math.min(330, 1850 / n), R0 = Math.min(104, d * 0.36), max = Math.max(1, ...Object.values(V).map((v) => v.length)); lignes(x, q.texte, W / 2, 70, 74, 1800, { f: BAGEL, nb: 1 }); void r;
      L.forEach((j, i) => { const a = W / 2 + (i - (n - 1) / 2) * d, v = V[j.id] || [], elu = elus.includes(j.id), fin = 0.5 + max * 0.42, s = elu && t > fin ? 1 + 0.12 * rebond((t - fin) / 0.5) : 1, b = 270; if (elu && t > fin) { x.save(); x.translate(a, b); for (let k = 0; k < 14; k++) { x.rotate(pi / 7); x.beginPath(); x.moveTo(0, 0); x.lineTo(R0 * 2.6, -26); x.lineTo(R0 * 2.6, 26); x.closePath(); x.fillStyle = 'rgba(255,210,63,.20)'; x.fill(); } x.restore(); } tete(x, j, a, b, R0 * s, { trait: elu && t > fin ? '#FFD23F' : '#fff', gris: !elu && t > fin && elus.length }); if (elu && t > fin) pose(x, 'couronne', '#FFD23F', a, b - R0 * s - 34, 100); texte(x, j.nom, a, b + R0 + 48, 44, { f: INTER, max: d - 14 }); const z = Math.min(40, d * 0.13); v.forEach((id, k) => { const w = e.joueurs.find((y) => y.id === id), p = rebond((t - 0.4 - k * 0.42) / 0.35); if (w && p > 0) { x.save(); x.translate(a + (k % 4 - (Math.min(4, v.length) - 1) / 2) * z * 2.15, b + R0 + 128 + Math.floor(k / 4) * z * 2.1); x.scale(p, p); tete(x, w, 0, 0, z); x.restore(); } }); if (!v.length && t > 0.6) texte(x, '0', a, b + R0 + 132, 56, { c: 'rgba(255,255,255,.55)' }); });
    },
    regle_quidenous(x, e, t) {
      const c = t % 7, L = joueursDe(e).slice(0, 4), n = L.length, vote = [1, 1, 3, 1]; lignes(x, 'Qui de nous arrive toujours en retard ?', W / 2, 78, 88, 1750, { f: BAGEL, nb: 1 }); L.forEach((j, i) => { const a = W / 2 + (i - (n - 1) / 2) * 400, elu = i === 1 && c > 4.2; tete(x, j, a, 290, elu ? 150 : 128, { trait: elu ? '#FFD23F' : '#fff', gris: c > 4.2 && i !== 1 }); if (elu) pose(x, 'couronne', '#FFD23F', a, 100, 110); }); vote.slice(0, n).forEach((v, k) => { const p = doux((c - 1.2 - k * 0.5) / 0.6); if (p <= 0 || !L[v]) return; const de = W / 2 + (k - (n - 1) / 2) * 400, a = W / 2 + (v - (n - 1) / 2) * 400 + ([-90, 0, 0, 90][k]); tete(x, L[k], de + (a - de) * p, 660 + (510 - 660) * p - Math.sin(p * pi) * 60, 46); }); if (c > 4.6) texte(x, 'La majorité gagne 300 points', W / 2, 640, 78, { f: INTER, g: 700, c: '#FFD23F' });
    },
  };
}
