import { BRUITS } from '/commun/buzzers.js';
// GUZ — le son : extraits musicaux des thèmes, bruitages et ambiance, tous fabriqués au synthé (rien d'enregistré).
export function creerSon(saison = 'aucune') {
  let fond = null, etouffe = null, jingles = null, sortieFinale = null, salle = null, parole = null;
  let ctx = null, maitre = null, analyseur = null, gainMusique = null, donnees = null, bandes = null;
  const audio = new Audio();
  audio.preload = 'auto';
  let muet = false, ambianceActive = false, extraitActif = false;

  function debloquer() { creer(); if (ctx && ctx.state === 'suspended' && !gele) ctx.resume(); }
  let gele = false;
  function creer() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    maitre = ctx.createGain(); maitre.gain.value = 0.9; const limite = ctx.createDynamicsCompressor(); limite.threshold.value = -9; limite.knee.value = 6; limite.ratio.value = 12; limite.attack.value = 0.002; limite.release.value = 0.16; maitre.connect(limite); limite.connect(ctx.destination); sortieFinale = limite;
    fond = ctx.createGain(); fond.connect(maitre); etouffe = ctx.createGain(); etouffe.connect(maitre); jingles = ctx.createGain(); jingles.connect(maitre);      // la musique baisse quand quelqu'un parle
    salle = ctx.createConvolver(); { const n = Math.floor(ctx.sampleRate * 1.1), b = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let v = 0; for (let i = 0; i < n; i++) { const t = i / ctx.sampleRate; v += ((Math.random() * 2 - 1) - v) * 0.42; d[i] = t < 0.011 ? 0 : v * Math.exp(-t * 6.4); } } salle.buffer = b; }
    const humide = ctx.createGain(); humide.gain.value = 0.20; salle.connect(humide); humide.connect(maitre);          // les voix sonnent dans la salle, pas dans un placard
    parole = ctx.createGain(); parole.connect(maitre); parole.connect(salle);
    analyseur = ctx.createAnalyser(); analyseur.fftSize = 128; analyseur.smoothingTimeConstant = 0.72;
    gainMusique = ctx.createGain(); gainMusique.gain.value = 1;
    try { ctx.createMediaElementSource(audio).connect(gainMusique); } catch { /* déjà relié */ }
    gainMusique.connect(analyseur); analyseur.connect(etouffe);
    donnees = new Uint8Array(analyseur.frequencyBinCount);
    bandes = new Float32Array(24);
    prechargerMusiques();
  }
  const pret = () => !!ctx;
  /** avant le premier appui, le navigateur garde le son endormi ; on charge quand même ce dont l'ouverture a besoin */
  async function preparer() { creer(); if (ctx) await Promise.all(['ouverture', accueil(), 'brouhaha', 'bravo'].map(morceau)); }
  /** la musique de l'ouverture ; rend de quoi l'arrêter si on passe */
  function ouvertureTv() {
    let s = null, g = null, fini = false; morceau('ouverture').then((m) => { if (!m || fini || !ctx) return; s = ctx.createBufferSource(); g = ctx.createGain(); s.buffer = m.b; g.gain.value = muet ? 0 : 0.95; s.connect(g); g.connect(jingles); s.start(); });
    const b = setTimeout(() => { if (!fini) public_('bravo', 0.9); }, 7650); return () => { fini = true; clearTimeout(b); if (s) { g.gain.setTargetAtTime(0, ctx.currentTime, 0.12); try { s.stop(ctx.currentTime + 0.6); } catch { /* déjà finie */ } } };
  }
  /** la pause : tout s'arrête net, et repart exactement là où ça s'était arrêté */
  let jouaitExtrait = false;
  function geler(oui) {
    if (oui === gele) return; gele = oui; if (oui) { jouaitExtrait = extraitActif && !audio.paused; audio.pause(); if (ctx) { note(440, 0, 0.42, { type: 'sawtooth', vers: 60, vol: 0.14, filtre: 1500 }); setTimeout(() => { if (gele && ctx) ctx.suspend(); }, 460); } }
    else { if (ctx) ctx.resume(); if (jouaitExtrait && extraitActif && !extraitFini) audio.play().catch(() => {}); jouaitExtrait = false; }
  }

  // ---- briques de synthé
  function note(freq, debut, duree, o = {}) {
    if (!ctx || muet) return;
    const t = ctx.currentTime + debut;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = o.type || 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    if (o.vers) osc.frequency.exponentialRampToValueAtTime(o.vers, t + duree);
    const v = o.vol == null ? 0.2 : o.vol;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + (o.attaque || 0.008));
    g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
    let sortie = g;
    if (o.filtre) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.filtre; g.connect(f); sortie = f; }
    osc.connect(g); sortie.connect(o.dest || maitre);
    osc.start(t); osc.stop(t + duree + 0.05);
  }
  let tamponBruit = null;
  function bruit(debut, duree, o = {}) {
    if (!ctx || muet) return;
    if (!tamponBruit) {
      tamponBruit = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = tamponBruit.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t = ctx.currentTime + debut;
    const src = ctx.createBufferSource(); src.buffer = tamponBruit; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = o.type || 'lowpass'; f.frequency.setValueAtTime(o.freq || 1000, t);
    if (o.vers) f.frequency.exponentialRampToValueAtTime(o.vers, t + duree);
    f.Q.value = o.q || 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.vol || 0.25, t + (o.attaque || 0.01));
    g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
    src.connect(f); f.connect(g); g.connect(o.dest || maitre);
    src.start(t); src.stop(t + duree + 0.05);
  }

  const fx = {
    petard() { bruit(0, 0.85, { type: 'lowpass', freq: 950, vers: 85, q: 0.6, vol: 0.20, attaque: 0.004 }); bruit(0.10, 1.0, { type: 'highpass', freq: 5400, vers: 7200, vol: 0.035, attaque: 0.06 }); },
    volet() { bruit(0, 0.42, { type: 'bandpass', freq: 420, vers: 3800, q: 0.9, vol: 0.20, attaque: 0.20 }); bruit(0.50, 0.50, { type: 'bandpass', freq: 3600, vers: 320, q: 0.9, vol: 0.17, attaque: 0.06 }); note(70, 0.40, 0.35, { type: 'sine', vers: 42, vol: 0.30 }); },
    page() { bruit(0, 0.18, { type: 'bandpass', freq: 1400, vers: 4200, q: 1, vol: 0.06, attaque: 0.05 }); note(880, 0.05, 0.16, { type: 'sine', vol: 0.06 }); note(1319, 0.12, 0.24, { type: 'sine', vol: 0.05 }); },
    buzzer(id) { (BRUITS[id] || BRUITS.classique)(note, bruit); },
    ouverture() { bruit(0, 0.7, { freq: 300, vers: 5200, vol: 0.4 }); [523, 659, 784, 1047, 1319].forEach((f, i) => note(f, 0.08 + i * 0.07, 0.5, { vol: 0.17 })); },
    danse() {                                            // quatre temps de disco, une fois à la fois
      if (!ctx || ctx.currentTime < (fx.finDanse || 0)) return; const T = 60 / 118; fx.finDanse = ctx.currentTime + T * 8;
      for (let i = 0; i < 8; i++) { note(125, i * T, 0.2, { type: 'sine', vers: 44, vol: 0.34, dest: fond }); bruit((i + 0.5) * T, 0.07, { type: 'highpass', freq: 7000, vol: 0.07, dest: fond }); if (i % 2) bruit(i * T, 0.13, { type: 'bandpass', freq: 1900, q: 0.8, vol: 0.14, dest: fond }); [110, 110, 146.8, 130.8][i >> 1] && [0, 0.5].forEach((d) => note([110, 110, 146.8, 130.8][i >> 1] * (d ? 2 : 1), (i + d) * T, T * 0.42, { type: 'sawtooth', vol: 0.13, filtre: 620, dest: fond })); }
      [[659, 0], [784, 1.5], [880, 3], [784, 4], [988, 5.5], [880, 7]].forEach(([f, t]) => note(f, t * T, 0.24, { type: 'square', vol: 0.05, filtre: 2600, dest: fond }));
    },
    prise() { note(330, 0, 0.12, { vol: 0.2 }); note(494, 0.09, 0.25, { vol: 0.2 }); },
    don() { [392, 494, 587, 784].forEach((f, i) => note(f, i * 0.12, 0.35, { type: 'triangle', vol: 0.17 })); },
    gagne() { fx.fanfare(); [1568, 2093, 2637].forEach((f, i) => note(f, 1.0 + i * 0.1, 0.6, { type: 'sine', vol: 0.09 })); },
    buzz() { note(118, 0, 0.5, { type: 'sawtooth', vol: 0.3, filtre: 1400 }); note(122, 0, 0.5, { type: 'sawtooth', vol: 0.3, filtre: 1400 }); note(236, 0, 0.5, { type: 'square', vol: 0.08, filtre: 1800 }); },
    bon() { [523, 659, 784, 1047].forEach((f, i) => note(f, i * 0.07, 0.22, { vol: 0.2 })); },
    faux() { note(210, 0, 0.42, { type: 'sawtooth', vers: 80, vol: 0.22, filtre: 900 }); },
    tic() { note(1300, 0, 0.04, { type: 'square', vol: 0.08 }); },
    tac() { note(900, 0, 0.04, { type: 'square', vol: 0.08 }); },
    pop() { note(420, 0, 0.1, { type: 'sine', vers: 900, vol: 0.25 }); },
    sifflement() { bruit(0, 0.55, { type: 'bandpass', freq: 400, vers: 3200, q: 2.5, vol: 0.3 }); },
    boum() { bruit(0, 1.1, { freq: 900, vers: 60, vol: 0.9 }); note(110, 0, 1.0, { type: 'sine', vers: 28, vol: 0.8 }); note(55, 0.02, 0.7, { type: 'triangle', vers: 30, vol: 0.5 }); },
    splash() { bruit(0, 0.18, { freq: 1600, vers: 300, vol: 0.5 }); note(320, 0, 0.16, { type: 'sine', vers: 70, vol: 0.35 }); },
    fanfare() { [[392, 0], [523, 0.14], [659, 0.28], [784, 0.42], [659, 0.62], [784, 0.76], [1047, 0.9]].forEach(([f, t]) => { note(f, t, 0.3, { type: 'square', vol: 0.11, filtre: 2600 }); note(f / 2, t, 0.3, { vol: 0.16 }); }); },
    gel() { [2093, 1568, 1319, 1047].forEach((f, i) => note(f, i * 0.06, 0.4, { type: 'sine', vol: 0.12 })); },
    atout() { note(660, 0, 0.12, { vol: 0.18 }); note(990, 0.09, 0.2, { vol: 0.18 }); },
    bouclier() { note(300, 0, 0.3, { type: 'square', vol: 0.12, filtre: 1200 }); note(450, 0.05, 0.3, { type: 'square', vol: 0.1, filtre: 1200 }); },
    carte() { note(740, 0, 0.09, { vol: 0.14 }); },
    roulement() { for (let i = 0; i < 14; i++) bruit(i * 0.05, 0.05, { type: 'highpass', freq: 2500, vol: 0.12 + i * 0.012 }); },
  };

  // ---- les musiques du jeu : /musique (livrées), remplacées une à une par /musique-elevenlabs si tu les as générées
  const morceaux = new Map(), boucles = new Map(); let catalogue = null;
  const lireCatalogue = async () => { const L = await Promise.all(['musique', 'musique-elevenlabs'].map((d) => fetch(`/${d}/index.json`).then((r) => (r.ok ? r.json() : {})).then((j) => Object.fromEntries(Object.entries(j).map(([k, v]) => [k, { ...v, url: `/${d}/${v.fichier || k + '.ogg'}` }]))).catch(() => ({})))); return Object.assign({}, ...L); };
  catalogue = lireCatalogue();
  // une boucle sans couture : sa fin se fond dans son début
  function raccord(b, f) {
    const n = Math.floor(f * b.sampleRate), bord = Math.floor(0.05 * b.sampleRate), l = b.length - 2 * bord - n; if (l < n * 2) return b; const r = ctx.createBuffer(b.numberOfChannels, l, b.sampleRate);
    for (let c = 0; c < b.numberOfChannels; c++) { const x = b.getChannelData(c), y = r.getChannelData(c); for (let i = 0; i < l; i++) { const t = i / n; y[i] = t < 1 ? x[bord + i] * Math.sin(t * Math.PI / 2) + x[bord + l + i] * Math.cos(t * Math.PI / 2) : x[bord + i]; } } return r;
  }
  // les bruits du public arrivent à des niveaux très différents (les applaudissements vingt fois moins forts que les bravos) : on les remet à égalité
  const CIBLES = { bravo: -17, applaudir: -19, deception: -18, surprise: -18, rire: -18, brouhaha: -29, sifflement: -19 };
  function justesse(nom, b) {
    const cible = CIBLES[nom]; if (cible == null) return 1; const d = b.getChannelData(0), n = Math.floor(b.sampleRate * 0.05), H = []; let pic = 0.01;
    for (let i = 0; i + n <= d.length; i += n) { let s = 0; for (let k = i; k < i + n; k += 2) { s += d[k] * d[k]; pic = Math.max(pic, Math.abs(d[k])); } H.push(Math.sqrt(s * 2 / n)); }
    H.sort((x, y) => x - y); return Math.max(0.3, Math.min(9, 10 ** (cible / 20) / Math.max(1e-4, H[Math.floor(H.length * 0.9)] || 0), 1.1 / pic));
  }
  const morceau = (nom) => { if (!morceaux.has(nom)) morceaux.set(nom, catalogue.then((C) => (C[nom] ? fetch(C[nom].url).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)).then((b) => ({ b: C[nom].boucle && C[nom].fondu ? raccord(b, C[nom].fondu) : b, i: C[nom], k: justesse(nom, b) })) : null)).catch(() => null)); return morceaux.get(nom); };
  function prechargerMusiques() { [accueil(), 'brouhaha', 'generique', 'annonce', 'bon', 'faux', 'applaudir', 'bravo', 'deception', 'suspense', 'danse', 'battle', 'cadeau', 'victoire', 'surprise', 'rire', 'boum', 'splash', 'sifflement', 'pompe1', 'pompe2', 'pompe3', 'ballon-couine', 'ballon-paf', 'ballon-pfrout', 'echo1', 'echo2', 'echo3', 'echo4', 'miroir', 'vote'].reduce((p, n) => p.then(() => morceau(n)), Promise.resolve()); }
  const accueil = () => (saison === 'noel' ? 'accueil-noel' : 'accueil');
  // une boucle entre et sort en fondu ; elle tourne à l'échantillon près
  function boucle(nom, oui, vol = 1, t = 0.7) {
    let L = boucles.get(nom); if (!L) boucles.set(nom, L = { veut: false, src: null, g: null }); L.veut = oui; if (!ctx) return;
    if (!oui) { if (L.src) { const { src, g } = L; g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setTargetAtTime(0, ctx.currentTime, t / 3); src.stop(ctx.currentTime + t * 2); L.src = null; } return; }
    L.vol = vol; if (L.src) { L.g.gain.cancelScheduledValues(ctx.currentTime); L.g.gain.setTargetAtTime(vol * L.k, ctx.currentTime, t / 3); return; }
    morceau(nom).then((m) => { if (!m || !L.veut || L.src) return; const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = m.b; src.loop = true; if (m.i.duree && !m.i.fondu) { src.loopEnd = Math.min(m.b.duration, m.i.duree); } L.k = m.k || 1; g.gain.value = 0.0001; g.gain.setTargetAtTime(L.vol * L.k, ctx.currentTime, t / 3); src.connect(g); g.connect(fond); src.start(); L.src = src; L.g = g; });
  }
  // un son joué une fois ; `sinon` : le petit synthé, tant que le fichier n'est pas là
  function coup(nom, vol = 1, sinon = null, dest = null) { if (!ctx || muet) return; let pret_ = false; const p = morceau(nom); p.then((m) => { if (pret_) return; pret_ = true; if (!m) { if (sinon) sinon(); return; } const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = m.b; g.gain.value = vol * (m.k || 1); src.connect(g); g.connect(dest || maitre); src.start(); }); setTimeout(() => { if (!pret_ && sinon) { pret_ = true; sinon(); } }, 160); }
  const synth = { bon: fx.bon, faux: fx.faux, fanfare: fx.fanfare, ouverture: fx.ouverture, roulement: fx.roulement };
  fx.bon = () => coup('bon', 0.8, synth.bon, jingles); fx.faux = () => coup('faux', 0.7, synth.faux, jingles); fx.generique = () => { coup('generique', 0.95, synth.fanfare, jingles); setTimeout(() => public_('bravo', 0.8), 7200); }; fx.annonce = () => coup('annonce', 0.85, synth.roulement, jingles);
  fx.victoire = () => { coup('victoire', 0.95, synth.fanfare, jingles); setTimeout(() => public_('bravo', 1), 900); }; fx.ouverture = () => { coup('cadeau', 0.9, synth.ouverture, jingles); public_('surprise', 0.7); }; fx.gagne = () => { public_('bravo', 1); coup('bon', 0.7, synth.fanfare, jingles); };
  // l'explosion, la tomate et la fusée : le vrai bruit s'il est là, renforcé par le grave du synthé
  const net = { boum: fx.boum, splash: fx.splash, sifflement: fx.sifflement };
  fx.boum = () => { coup('boum', 1, net.boum); note(62, 0, 0.9, { type: 'sine', vers: 26, vol: 0.5 }); }; fx.splash = () => { coup('splash', 1, net.splash); setTimeout(() => public_('rire', 0.75), 420); }; fx.sifflement = () => coup('sifflement', 0.7, net.sifflement);
  fx.danse = () => { if (!ctx || ctx.currentTime < (fx.finDanse || 0)) return; fx.finDanse = ctx.currentTime + 4.3; for (const [n, L] of boucles) if (L.src && n !== 'brouhaha') { const v = L.g.gain.value; L.g.gain.setTargetAtTime(0.02, ctx.currentTime, 0.08); L.g.gain.setTargetAtTime(v, ctx.currentTime + 4.1, 0.25); } coup('danse', 0.85, null, jingles); };
  // les épreuves : un bruit court, rejoué plus aigu ou plus fort selon ce qui se passe
  const dernierBruit = new Map();
  function bref(nom, vol = 1, vite = 1, ecart = 0) {
    if (!ctx || muet) return; const t = ctx.currentTime; if (t - (dernierBruit.get(nom) || -9) < ecart) return; dernierBruit.set(nom, t);
    morceau(nom).then((m) => { if (!m) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = m.b; s.playbackRate.value = vite; g.gain.value = vol; s.connect(g); g.connect(maitre); s.start(); });
  }
  fx.pompe = (plein = 0) => bref('pompe' + (1 + Math.floor(Math.random() * 3)), 0.42, 0.88 + 0.5 * plein, 0.045); fx.couine = () => bref('ballon-couine', 0.34, 0.9 + Math.random() * 0.35, 0.28);
  fx.paf = () => { bref('ballon-paf', 1); note(70, 0, 0.35, { type: 'sine', vers: 34, vol: 0.4 }); setTimeout(() => public_('rire', 0.6), 520); }; fx.pfrout = () => { for (let i = 0; i < 2; i++) setTimeout(() => bref('ballon-pfrout', 0.55 - 0.18 * i, 0.9 + Math.random() * 0.4), i * 230); };
  fx.echo = (i, vol = 0.9) => bref('echo' + (i + 1), vol); fx.miroir = () => bref('miroir', 0.9); fx.vote = (k = 0) => bref('vote', 0.7, 1 + k * 0.06);
  // les gros lots : l'alarme, l'engin qui arrive, l'atterrissage, les pièces du kit
  const FORT = { alarme: 0.8, moteur: 0.95, avion: 0.95, helico: 0.9, impact: 1, pose: 0.9, fusee: 0.95, train: 0.9 };
  fx.cri = (nom, pret) => { if (pret) morceau('cri-' + nom); else coup('cri-' + nom, 1); };
  fx.lot = (nom) => { if (nom === 'piece') return bref('lot-piece' + (1 + Math.floor(Math.random() * 3)), 0.75, 0.88 + Math.random() * 0.3, 0.045); coup('lot-' + nom, FORT[nom] || 0.85); }; fx.preparerLot = () => ['alarme', 'impact', 'pose', 'moteur', 'avion', 'helico', 'fusee', 'train', 'treuil', 'vague', 'trappe', 'chute', 'piece1', 'piece2', 'piece3'].reduce((p, n) => p.then(() => morceau('lot-' + n)), Promise.resolve());
  /** le public : bravo, applaudir, deception, surprise, rire */
  function public_(quoi, vol = 1) { coup(quoi, 0.8 * vol, null, etouffe); }
  function suspense(oui, nom = 'suspense') { for (const n of ['suspense', 'battle']) boucle(n, !!oui && n === nom, n === 'battle' ? 0.55 : 0.62, 0.9); }
  function baisser(oui) { if (!ctx) return; for (const [g, v] of [[fond, 0.32], [etouffe, 0.30], [jingles, 0.38]]) { g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setTargetAtTime(oui ? v : 1, ctx.currentTime, oui ? 0.06 : 0.25); } }
  // la salle n'est jamais muette : un murmure de public, plus bas pendant la partie, presque rien pendant un extrait de musique
  function murmure() { boucle('brouhaha', true, extraitActif ? 0.10 : ambianceActive ? 0.8 : 0.42, 1.6); }
  function ambiance(oui) { ambianceActive = !!oui; boucle(accueil(), ambianceActive, 0.72); murmure(); if (oui) suspense(false); }

  // ---- extraits musicaux
  // jamais le morceau entier : « duree » secondes au plus, avec une entrée et une sortie en douceur
  let bornes = null;
  function fondu(v, t) { if (!ctx) return; const g = gainMusique.gain; g.cancelScheduledValues(ctx.currentTime); g.setValueAtTime(Math.max(0.0001, g.value), ctx.currentTime); g.linearRampToValueAtTime(Math.max(0.0001, v), ctx.currentTime + t); }
  let prepare = null;
  /** l'extrait se charge pendant que Guz parle : il part pile à l'heure, en même temps que les réponses sur les téléphones */
  function preparerExtrait(url) { if (!url || extraitActif) return; prepare = url; audio.onloadedmetadata = audio.ontimeupdate = null; audio.src = url; audio.load(); }
  function jouerExtrait(url, o = {}) {
    if (!url) return;
    const max = o.duree || 20, graine = Number((/[?&]g=([\d.]+)/.exec(url) || [])[1]) || 0;
    extraitActif = true; murmure(); bornes = null; audio.loop = false;
    const caler = audio.onloadedmetadata = () => {
      const d = audio.duration, entier = isFinite(d) && d > max + 6;                // le PC n'a pas pu couper ce format : on se place au milieu et on arrête à temps
      const a = entier && o.depart !== 'debut' ? Math.min(d - max - 2, d * (0.12 + 0.45 * graine)) : 0;
      if (a) audio.currentTime = a; bornes = { fin: a + Math.min(max, isFinite(d) ? d - a : max), sort: false }; fondu(1, 0.5);
    };
    audio.ontimeupdate = () => { if (!bornes) return; if (!bornes.sort && bornes.fin > 6 && audio.currentTime > bornes.fin - 1.3) { bornes.sort = true; fondu(0, 1.2); } if (audio.currentTime >= bornes.fin) { audio.pause(); extraitFini = true; } };
    extraitFini = false; if (gainMusique) gainMusique.gain.value = 0.0001;
    if (prepare !== url) audio.src = url; else if (audio.readyState >= 1) caler(); prepare = null; audio.volume = muet ? 0 : 1; audio.play().catch(() => {});
  }
  let extraitFini = false;
  function pauseExtrait() { if (extraitActif) audio.pause(); }
  function reprendreExtrait() { if (extraitActif && !extraitFini && audio.paused) audio.play().catch(() => {}); }
  function arreterExtrait() { const jouait = extraitActif; extraitActif = false; prepare = null; if (jouait) murmure(); audio.pause(); audio.removeAttribute('src'); try { audio.load(); } catch { /* rien */ } }
  function volumeExtrait(v) { audio.volume = muet ? 0 : v; }

  function spectre() {
    if (!analyseur || !extraitActif || audio.paused) return null;
    analyseur.getByteFrequencyData(donnees);
    for (let i = 0; i < bandes.length; i++) {
      const a = Math.floor(Math.pow(i / bandes.length, 1.6) * donnees.length * 0.8);
      bandes[i] = donnees[Math.min(donnees.length - 1, a)] / 255;
    }
    return bandes;
  }
  function couper(oui) { muet = oui; if (maitre) maitre.gain.value = oui ? 0 : 0.9; audio.volume = oui ? 0 : 1; }

  return { recharger() { catalogue = lireCatalogue(); catalogue.then((C) => { for (const [n, m] of [...morceaux]) m.then((x) => { if (C[n] && (!x || x.i.url !== C[n].url)) { morceaux.delete(n); if (boucles.has(n)) { const L = boucles.get(n); if (L.src) { boucle(n, false); boucle(n, true, 0.8); } } } }); }); }, ctx: () => ctx, sortie: () => parole || maitre, public: public_, suspense, finale: () => sortieFinale, baisser, debloquer, preparer, ouvertureTv, geler, pret, fx, ambiance, preparerExtrait, jouerExtrait, pauseExtrait, reprendreExtrait, arreterExtrait, volumeExtrait, spectre, couper, estMuet: () => muet, relancerAmbiance() { if (ambianceActive && ctx) ambiance(true); } };
}
