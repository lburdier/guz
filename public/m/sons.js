// GUZ — le téléphone fait du bruit et tremble dans la main, un peu comme une manette de console. Chacun a ses sons à lui, calés sur la télé :
// la tomate siffle sur le téléphone du lanceur, traverse la télé, et s'écrase dans la main de la victime. Tout est fabriqué ici, il n'y a aucun fichier à télécharger.
import { BRUITS } from '/commun/buzzers.js';

export function creerSons({ mem, info = {} }) {
  let ctx = null, sortie = null, coupe = mem.lire('guz-sons') === 'non', bruitBlanc = null, meche = null;
  const pret = () => !coupe && ctx && ctx.state === 'running';
  /** un navigateur n'autorise le son qu'après un premier appui */
  function eveiller() {
    if (coupe) return; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    if (!ctx) {
      try { ctx = new AC({ latencyHint: 'interactive' }); } catch { return; }
      // un petit haut-parleur ne rend pas les graves : on les enlève pour garder de la force ailleurs, et un compresseur évite que ça crache
      const grave = ctx.createBiquadFilter(), present = ctx.createBiquadFilter(), limite = ctx.createDynamicsCompressor(); sortie = ctx.createGain(); sortie.gain.value = 0.9; grave.type = 'highpass'; grave.frequency.value = 105; present.type = 'peaking'; present.frequency.value = 2600; present.gain.value = 2.5; present.Q.value = 0.7;
      limite.threshold.value = -10; limite.knee.value = 6; limite.ratio.value = 10; limite.attack.value = 0.002; limite.release.value = 0.14; sortie.connect(grave); grave.connect(present); present.connect(limite); limite.connect(ctx.destination);
      const n = ctx.sampleRate; bruitBlanc = ctx.createBuffer(1, n, n); const d = bruitBlanc.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  }
  for (const e of ['pointerdown', 'pointerup', 'keydown']) document.addEventListener(e, eveiller, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { arreterMeche(); if (ctx) ctx.suspend().catch(() => {}); } else if (ctx && !coupe) ctx.resume().catch(() => {}); });

  // ---------------------------------------------------------------- deux briques : une note, un souffle
  function n(f, debut, duree, o = {}) {
    if (!pret()) return; const t = ctx.currentTime + debut, s = ctx.createOscillator(), g = ctx.createGain(); s.type = o.type || 'triangle'; s.frequency.setValueAtTime(f, t); if (o.vers) s.frequency.exponentialRampToValueAtTime(o.vers, t + duree);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.vol == null ? 0.2 : o.vol, t + (o.attaque || 0.006)); g.gain.exponentialRampToValueAtTime(0.0001, t + duree); let z = g; if (o.filtre) { z = ctx.createBiquadFilter(); z.type = 'lowpass'; z.frequency.value = o.filtre; g.connect(z); } s.connect(g); z.connect(o.vers_ || sortie); s.start(t); s.stop(t + duree + 0.04);
  }
  function b(debut, duree, o = {}) {
    if (!pret()) return; const t = ctx.currentTime + debut, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = bruitBlanc; s.loop = true; f.type = o.type || 'lowpass'; f.frequency.setValueAtTime(o.freq || 1000, t); if (o.vers) f.frequency.exponentialRampToValueAtTime(o.vers, t + duree); f.Q.value = o.q || 0.8;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.vol || 0.25, t + (o.attaque || 0.008)); g.gain.exponentialRampToValueAtTime(0.0001, t + duree); s.connect(f); f.connect(g); g.connect(o.vers_ || sortie); s.start(t, Math.random() * 0.9); s.stop(t + duree + 0.04);
  }

  // ---------------------------------------------------------------- les vibrations
  /** une forme : des paliers [durée en ms, force de 0 à 1]. L'appli règle vraiment la force ; un navigateur ne sait qu'allumer ou éteindre, alors on hache. */
  function sentir(forme) {
    const A = window.GuzAppli; if (A && A.vibrer) { try { if (A.vibrer(forme.map((x) => Math.max(1, Math.round(x[0]))).join(), forme.map((x) => Math.round(255 * Math.max(0, Math.min(1, x[1])))).join()) !== false) return; } catch { /* vieille appli */ } }
    if (!navigator.vibrate) return; const L = [0]; const mettre = (d, oui) => { const i = L.length - 1, la = i % 2 === 0; if (la === oui) L[i] += d; else L.push(d); };
    for (const [d, f] of forme) { if (f >= 0.92) mettre(d, true); else if (f <= 0.04) mettre(d, false); else for (let r = d; r > 0; r -= 24) { const c = Math.min(24, r), on = Math.max(3, Math.round(c * f ** 0.8)); mettre(on, true); if (c > on) mettre(c - on, false); } }
    if (!L[0]) { L[0] = 1; } try { navigator.vibrate(L.slice(0, 99).map(Math.round)); } catch { /* pas de vibreur */ }
  }
  const monter = (d, de, a, k = 6) => Array.from({ length: k }, (_, i) => [d / k, de + (a - de) * i / (k - 1)]);

  // ---------------------------------------------------------------- les effets
  const S = {
    // sous le doigt
    touche(i = 0) { n([520, 620, 740, 880][i % 4], 0, 0.08, { type: 'sine', vol: 0.42 }); b(0, 0.03, { type: 'highpass', freq: 3200, vol: 0.14 }); sentir([[13, 0.7]]); },
    refus() { n(210, 0, 0.10, { type: 'square', vol: 0.19, filtre: 1300 }); sentir([[10, 0.6], [30, 0], [10, 0.6]]); },
    enfonce() { b(0, 0.06, { type: 'bandpass', freq: 1900, vers: 700, q: 1.2, vol: 0.85 }); n(230, 0, 0.10, { type: 'square', vers: 120, vol: 0.32, filtre: 1700 }); sentir([[34, 1], [16, 0.35], [26, 0.75]]); },
    buzzer(id, court) {
      if (!pret()) return; if (!court) { (BRUITS[id] || BRUITS.classique)(n, b); return; }
      const g = ctx.createGain(), t = ctx.currentTime; g.connect(sortie); g.gain.setValueAtTime(0.8, t); g.gain.setValueAtTime(0.8, t + 0.34); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.58); (BRUITS[id] || BRUITS.classique)((f, d, l, x) => n(f, d, l, { ...x, vers_: g }), (d, l, x) => b(d, l, { ...x, vers_: g })); setTimeout(() => g.disconnect(), 3000);
    },
    glisse() { n(1500, 0, 0.026, { type: 'square', vol: 0.10, filtre: 4200 }); },
    /** son atout tombe bien : deux notes, et une vibration qu'on ne confond avec rien d'autre */
    moment() { [784, 1175].forEach((f, i) => n(f, i * 0.11, 0.26, { type: 'sine', vol: 0.24 })); sentir([[30, 0.9], [70, 0], [30, 0.9], [70, 0], [120, 1]]); },
    choisi() { [660, 880, 1320].forEach((f, i) => n(f, i * 0.06, 0.2, { type: 'triangle', vol: 0.16 })); sentir([[18, 0.7], [34, 0], [30, 1]]); },
    jeton(tapis) { [2093, 2637].forEach((f, i) => n(f, i * 0.05, 0.16, { type: 'sine', vol: 0.13 })); if (tapis) { b(0.08, 0.5, { type: 'highpass', freq: 2600, vol: 0.10 }); for (let i = 0; i < 9; i++) n(1800 + Math.random() * 1400, 0.08 + i * 0.045, 0.09, { type: 'sine', vol: 0.09 }); sentir([[40, 0.8], [40, 0], [150, 1]]); } else sentir([[24, 0.8]]); },
    /** les danses : le téléphone vibre en rythme, sans bruit (la musique est à la télé) */
    danse() { sentir([[26, 0.9], [228, 0], [26, 0.9], [228, 0], [26, 0.9], [228, 0], [26, 0.9]]); },
    // la question
    ouvre() { n(988, 0, 0.11, { type: 'sine', vol: 0.28 }); sentir([[14, 0.6]]); },
    coeur(k = 0) { for (const [t, v] of [[0, 1], [0.17, 0.7]]) { n(118, t, 0.13, { type: 'sine', vers: 62, vol: 0.55 * v }); n(236, t, 0.08, { type: 'triangle', vers: 124, vol: 0.20 * v }); } sentir([[28, 0.75 + 0.25 * k], [142, 0], [44, 0.45 + 0.25 * k]]); },
    aToi() { n(784, 0, 0.13, { vol: 0.22 }); n(1175, 0.11, 0.24, { vol: 0.22 }); sentir([[60, 1], [50, 0], [60, 1]]); },
    viser() { n(1240, 0, 0.12, { type: 'sine', vers: 1180, vol: 0.12 }); n(1240, 0.26, 0.12, { type: 'sine', vers: 1180, vol: 0.12 }); sentir([[20, 0.6], [240, 0], [20, 0.6]]); },
    manche() { b(0, 0.5, { type: 'bandpass', freq: 500, vers: 4200, q: 0.8, vol: 0.13, attaque: 0.3 }); [523, 659, 784].forEach((f, i) => n(f, 0.40 + i * 0.03, 0.5, { vol: 0.10 })); sentir([...monter(380, 0.05, 0.6), [44, 1]]); },
    // le verdict
    bon(fort) { [523, 659, 784, 1047].forEach((f, i) => n(f, i * 0.065, 0.24, { vol: 0.20 })); [2093, 2637, 3136].forEach((f, i) => n(f, 0.24 + i * 0.05, 0.3, { type: 'sine', vol: 0.07 })); if (fort) [1319, 1568, 2093].forEach((f, i) => n(f, 0.42 + i * 0.09, 0.4, { type: 'square', vol: 0.06, filtre: 3600 })); sentir([[22, 0.5], [36, 0], [24, 0.75], [36, 0], [fort ? 130 : 60, 1]]); },
    faux() { n(233, 0, 0.17, { type: 'sawtooth', vers: 196, vol: 0.20, filtre: 1300 }); n(185, 0.19, 0.42, { type: 'sawtooth', vers: 98, vol: 0.22, filtre: 1000 }); sentir([[90, 0.85], [60, 0], [200, 0.6]]); },
    pieces(k, gagne = true) { const m = Math.max(3, Math.min(14, Math.round(Math.abs(k) / 45))); for (let i = 0; i < m; i++) { const f = gagne ? 1319 + i * 62 : 1100 - i * 52; n(f, i * 0.045, 0.07, { type: 'sine', vol: 0.10 }); n(f * 2.01, i * 0.045, 0.05, { type: 'sine', vol: 0.03 }); } },
    // les coups
    part() { b(0, 0.42, { type: 'bandpass', freq: 700, vers: 4600, q: 1.6, vol: 0.42, attaque: 0.09 }); n(300, 0, 0.32, { type: 'sine', vers: 950, vol: 0.10 }); sentir([[46, 1], ...monter(240, 0.8, 0.05)]); },
    arme() { n(140, 0, 0.6, { type: 'triangle', vers: 300, vol: 0.18 }); b(0, 0.6, { type: 'bandpass', freq: 300, vers: 900, q: 2, vol: 0.16, attaque: 0.5 }); sentir(monter(560, 0.06, 0.55, 8)); },
    approche(s = 0.6) { b(0, s, { type: 'bandpass', freq: 4800, vers: 700, q: 1.8, vol: 0.40, attaque: s * 0.8 }); n(1500, 0, s, { type: 'sine', vers: 420, vol: 0.09, attaque: s * 0.8 }); sentir(monter(s * 1000 - 20, 0.08, 0.7, 8)); },
    splash() { b(0, 0.24, { freq: 2600, vers: 260, vol: 0.9, attaque: 0.003 }); b(0.01, 0.12, { type: 'highpass', freq: 3000, vol: 0.30 }); n(330, 0, 0.17, { type: 'sine', vers: 92, vol: 0.55 }); for (const t of [0.34, 0.55, 0.62, 0.95, 1.4]) n(560 + Math.random() * 300, t, 0.055, { type: 'sine', vers: 1250, vol: 0.13 }); sentir([[110, 1], [60, 0.35], [190, 0.85], [90, 0.3], [150, 0.45], [120, 0.15]]); },
    boum(sur) { const v = sur ? 1 : 0.28; b(0, 1.3, { freq: 3200, vers: 110, vol: 0.95 * v, attaque: 0.003 }); n(200, 0, 0.8, { type: 'sawtooth', vers: 42, vol: 0.55 * v, filtre: 900 }); if (sur) { b(0.10, 0.5, { type: 'highpass', freq: 2200, vol: 0.18 }); sentir([[420, 1], [160, 0.6], [200, 0.38], [240, 0.18], [260, 0.08]]); } else sentir([[70, 0.45], [120, 0.15]]); },
    gel() { for (let i = 0; i < 16; i++) { b(i * 0.032 + Math.random() * 0.02, 0.03, { type: 'highpass', freq: 5200, vol: 0.10 + Math.random() * 0.16 }); if (i % 3 === 0) n(1800 + Math.random() * 2400, i * 0.032, 0.12, { type: 'sine', vol: 0.06 }); } [2093, 1568, 1319, 1047].forEach((f, i) => n(f, 0.3 + i * 0.07, 0.5, { type: 'sine', vol: 0.10 })); sentir(Array.from({ length: 24 }, (_, i) => [i % 2 ? 20 : 14, i % 2 ? 0 : 0.35 + 0.5 * i / 24])); },
    degel() { b(0, 0.16, { type: 'highpass', freq: 2600, vol: 0.4, attaque: 0.002 }); for (let i = 0; i < 9; i++) n(2200 + Math.random() * 3600, 0.02 + i * 0.038, 0.16, { type: 'sine', vol: 0.08 }); sentir([[30, 1], [40, 0], [18, 0.6], [34, 0], [10, 0.4]]); },
    carapace() { for (const [f, v, d] of [[420, 0.30, 0.6], [1130, 0.16, 0.45], [1890, 0.08, 0.3]]) n(f, 0, d, { type: 'triangle', vol: v }); b(0, 0.05, { type: 'bandpass', freq: 2400, q: 1, vol: 0.4 }); sentir([[52, 1], [30, 0], ...monter(200, 0.5, 0.05)]); },
    miroir() { [1568, 1976, 2349, 3136].forEach((f, i) => n(f, i * 0.045, 0.5, { type: 'sine', vol: 0.10 })); sentir([[14, 0.4], [28, 0], [14, 0.6], [28, 0], [14, 0.8], [28, 0], [50, 1]]); },
    atout() { [392, 523, 784, 1047].forEach((f, i) => n(f, i * 0.05, 0.26, { type: 'square', vol: 0.08, filtre: 3000 })); b(0, 0.35, { type: 'bandpass', freq: 800, vers: 5200, q: 1, vol: 0.14, attaque: 0.2 }); sentir([...monter(220, 0.1, 0.7), [60, 1]]); },
    attaque() { n(220, 0, 0.22, { type: 'sawtooth', vol: 0.18, filtre: 1400 }); n(207, 0.02, 0.24, { type: 'sawtooth', vol: 0.18, filtre: 1400 }); sentir([[60, 1], [40, 0], [160, 0.9]]); },
    elimine() { n(440, 0, 1.1, { type: 'sawtooth', vers: 55, vol: 0.24, filtre: 1500 }); b(0.9, 0.3, { freq: 500, vers: 90, vol: 0.3 }); sentir([...monter(900, 1, 0.1, 12), [60, 0], [120, 1]]); },
    // la pompe : l'air siffle plus aigu quand le caoutchouc est tendu, et la main le sent
    pompe(plein = 0, tendu = 0) { b(0, 0.09, { type: 'bandpass', freq: 620 + 900 * plein, vers: 1300 + 1500 * plein, q: 1.6, vol: 0.85 }); n(210 + 260 * plein, 0, 0.08, { type: 'sine', vers: 290 + 360 * plein, vol: 0.34 }); if (tendu > 0.1 && Math.random() < 0.5) n(900 + 500 * Math.random(), 0.02, 0.12, { type: 'sawtooth', vers: 1300 + 400 * Math.random(), vol: 0.05 + 0.06 * tendu, filtre: 3200 }); sentir([[9 + Math.round(20 * plein), 0.4 + 0.6 * Math.max(plein * 0.6, tendu)]]); },
    paf() { b(0, 0.10, { type: 'highpass', freq: 900, vol: 1, attaque: 0.001 }); n(260, 0, 0.14, { type: 'square', vers: 60, vol: 0.4, filtre: 1800 }); b(0.12, 0.7, { type: 'bandpass', freq: 900, vers: 240, q: 3, vol: 0.22 }); sentir([[120, 1], [40, 0], [90, 0.7], [40, 0], [60, 0.4]]); },
    // la soirée
    entre() { [392, 523, 659, 784].forEach((f, i) => n(f, i * 0.07, 0.4, { vol: 0.15 })); sentir([[20, 0.6], [60, 0], [40, 1]]); },
    retour() { [523, 784, 1047].forEach((f, i) => n(f, i * 0.08, 0.3, { vol: 0.17 })); sentir([[30, 0.8], [50, 0], [30, 0.8], [50, 0], [70, 1]]); },
    pause() { n(520, 0, 0.55, { type: 'sawtooth', vers: 70, vol: 0.16, filtre: 1600 }); sentir(monter(420, 0.8, 0.05, 8)); },
    compte(k) { n(k ? 660 : 1320, 0, k ? 0.14 : 0.4, { type: 'square', vol: 0.20, filtre: 3000 }); sentir([[k ? 24 : 80, k ? 0.6 : 1]]); },
    roulement() { for (let i = 0; i < 22; i++) b(i * 0.042, 0.04, { type: 'bandpass', freq: 1500, q: 0.7, vol: 0.08 + i * 0.010 }); sentir(monter(900, 0.1, 0.95, 14)); },
    // la boîte s'ouvre sur du vide : un petit « pouf »
    vide() { b(0, 0.35, { type: 'lowpass', freq: 900, vol: 0.22 }); n(392, 0.25, 0.35, { type: 'triangle', vol: 0.12 }); n(330, 0.55, 0.5, { type: 'triangle', vol: 0.12 }); sentir([[40, 0.6], [180, 0], [60, 0.3]]); },
    // l'alarme : deux tons, et le téléphone gronde de plus en plus fort
    alarme() { for (let i = 0; i < 8; i++) n(i % 2 ? 660 : 880, i * 0.34, 0.30, { type: 'square', vol: 0.055, filtre: 2200 }); sentir([...[0.35, 0.45, 0.55, 0.65, 0.8, 1].flatMap((f) => [[230, f], [220, 0]])]); },
    // il se pose : le choc, puis la secousse qui s'éteint
    impact() { b(0, 0.7, { type: 'lowpass', freq: 240, vol: 0.5 }); n(82, 0, 0.6, { type: 'sine', vol: 0.45 }); sentir([[260, 1], [40, 0], [140, 0.8], [40, 0], [110, 0.5], [40, 0], [90, 0.25]]); },
    cadeau() { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => n(f, i * 0.06, 0.6, { type: 'square', vol: 0.08, filtre: 3400 })); for (let i = 0; i < 12; i++) n(2000 + Math.random() * 2600, 0.3 + i * 0.06, 0.3, { type: 'sine', vol: 0.06 }); sentir([[180, 1], [60, 0], [40, 0.7], [50, 0], [40, 0.7], [50, 0], [120, 1]]); },
    victoire() { [[523, 0], [523, 0.13], [523, 0.26], [698, 0.39], [880, 0.62], [1047, 0.86]].forEach(([f, t], i) => { n(f, t, i > 3 ? 0.5 : 0.16, { type: 'square', vol: 0.11, filtre: 3000 }); n(f / 2, t, 0.3, { vol: 0.12 }); }); sentir([[60, 1], [70, 0], [60, 1], [70, 0], [60, 1], [70, 0], [320, 1]]); },
    petards() { for (let i = 0; i < 6; i++) { b(i * 0.42 + Math.random() * 0.2, 0.5, { freq: 2600, vers: 160, vol: 0.5, attaque: 0.003 }); b(i * 0.42 + 0.12, 0.6, { type: 'highpass', freq: 4800, vol: 0.08 }); } sentir([[80, 1], [60, 0], [80, 1], [60, 0], [80, 1], [60, 0], [400, 1]]); },
  };

  // ---------------------------------------------------------------- la mèche de la roquette : elle grésille dans la main tant qu'on la porte
  function allumerMeche() {
    if (meche || !pret()) return; const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = bruitBlanc; s.loop = true; f.type = 'bandpass'; f.frequency.value = 4300; f.Q.value = 0.9; g.gain.value = 0.0001; s.connect(f); f.connect(g); g.connect(sortie); s.start(); const m = meche = { s, g, debut: ctx.currentTime, tic: 0, fil: 0 };
    const crepiter = () => { if (meche !== m) return; const t = ctx.currentTime, age = t - m.debut; for (let i = 0; i < 7; i++) g.gain.setValueAtTime(0.03 + 0.11 * Math.random() ** 2.5 * Math.min(1, 0.4 + age / 14), t + i * 0.03); if (Math.random() < 0.35) b(0, 0.025, { type: 'highpass', freq: 5600, vol: 0.22 });
      const pas = Math.max(0.17, 0.62 - age * 0.022); if (t - m.tic > pas) { m.tic = t; n(m.pair ? 1180 : 940, 0, 0.035, { type: 'square', vol: 0.10, filtre: 3600 }); m.pair = !m.pair; sentir([[14, 0.45 + Math.min(0.55, age / 26)]]); } }; m.fil = setInterval(crepiter, 200); crepiter();
  }
  function arreterMeche() { if (!meche) return; const m = meche; meche = null; clearInterval(m.fil); try { m.g.gain.cancelScheduledValues(ctx.currentTime); m.g.gain.setTargetAtTime(0, ctx.currentTime, 0.03); m.s.stop(ctx.currentTime + 0.2); } catch { /* déjà éteinte */ } }

  /** la télé dit quand le coup porte. Sans télé, ou si elle rame, on se fie à la montre. */
  const attentes = new Map();
  function quand(nom, delai, fn, marge = 700) { const a = { fait: false }; const jouer = () => { if (a.fait) return; a.fait = true; clearTimeout(a.m); if (attentes.get(nom) === a) attentes.delete(nom); fn(); }; a.jouer = jouer; a.m = setTimeout(jouer, delai + marge); const v = attentes.get(nom); if (v) clearTimeout(v.m); attentes.set(nom, a); }
  const signal = (nom) => { const a = attentes.get(nom); if (a) a.jouer(); };
  void info;
  return { S, sentir, allumerMeche, arreterMeche, quand, signal, eveiller, get coupe() { return coupe; }, get ctx() { return ctx; }, couper(oui) { coupe = !!oui; mem.ecrire('guz-sons', oui ? 'non' : 'oui'); if (oui) { arreterMeche(); if (ctx) ctx.suspend().catch(() => {}); } else eveiller(); } };
}
