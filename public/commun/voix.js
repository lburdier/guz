// GUZ — les voix : fichiers déjà fabriqués (moteur libre, ou ElevenLabs s'ils ont été générés). La bouche du personnage suit le son.
const lireIndex = async (d, essais = 1) => { for (let k = 1; k < essais; k++) { const t = await lireIndex(d); if (Object.keys(t).length) return t; await new Promise((ok) => setTimeout(ok, 500 * k)); } try { const r = await fetch(`/${d}/index.json`, { cache: 'no-cache' }); if (!r.ok) return {}; const j = await r.json(); return Object.fromEntries(Object.entries(j.fichiers).map(([k, v]) => [k, `/${d}/${v}`])); } catch { return {}; } };
// chaque phrase démarre sans blanc et sort au même niveau, d'où qu'elle vienne : un murmure reste un peu plus bas qu'un cri, pas dix fois
function regler(b) {
  const d = b.getChannelData(0), n = Math.floor(b.sampleRate / 100), H = []; for (let i = 0; i + n <= d.length; i += n) { let s = 0; for (let k = i; k < i + n; k++) s += d[k] * d[k]; H.push(Math.sqrt(s / n)); }
  const pic = Math.max(0.001, ...H), a = H.findIndex((v) => v > pic * 0.035), z = H.length - 1 - [...H].reverse().findIndex((v) => v > pic * 0.025); if (a < 0) return { b, debut: 0, duree: b.duration, gain: 1 };
  const parle = H.slice(a, z + 1).filter((v) => v > pic * 0.12), moyen = Math.sqrt(parle.reduce((s, v) => s + v * v, 0) / Math.max(1, parle.length));
  const debut = Math.max(0, a / 100 - 0.05), fin = Math.min(b.duration, z / 100 + 0.16); return { b, debut, duree: fin - debut, gain: Math.max(0.5, Math.min(2.6, Math.pow(0.115 / moyen, 0.8))) };
}
export async function creerVoix({ son, bouche = () => {} }) {
  const libre = await lireIndex('voix'), tampons = new Map(), parlent = new Map(), durees = new Map(); let eleven = {}, F = libre;
  async function recharger() { const t = await lireIndex('voix-elevenlabs', 4); if (Object.keys(t).length || !Object.keys(eleven).length) eleven = t; F = { ...libre, ...eleven }; }
  await recharger();
  let coupees = false, file = Promise.resolve(); try { coupees = localStorage.getItem('guz-voix') === 'non'; } catch { /* sans mémoire */ }
  const charger = (u) => { if (!tampons.has(u)) { tampons.set(u, fetch(u).then((r) => r.arrayBuffer()).then((b) => son.ctx().decodeAudioData(b)).then(regler).then((r) => { durees.set(u, r.duree); return r; })); if (tampons.size > (/[?&]tele=1/.test(location.search) ? 24 : 90)) tampons.delete(tampons.keys().next().value); } return tampons.get(u); };
  const taire = (canal) => { const p = parlent.get(canal); if (p) { parlent.delete(canal); try { p.g.gain.setTargetAtTime(0, son.ctx().currentTime, 0.03); p.src.stop(son.ctx().currentTime + 0.15); } catch { /* déjà fini */ } bouche(p.qui, 0); son.baisser(parlent.size > 0); } };
  // une phrase inventée par un joueur (son cri de guerre) n'a pas de fichier : la voix française du PC la dit, s'il en a une
  let perdues = 0;
  function secours(texte, de) {
    perdues++;    const S = window.speechSynthesis, v = S && S.getVoices().find((x) => /^fr/i.test(x.lang)); if (!v || !texte) return 0;
    const p = new SpeechSynthesisUtterance(texte); p.voice = v; p.lang = v.lang; p.rate = 1.12; p.pitch = 0.7 + (String(de).charCodeAt(0) % 9) / 10; p.onstart = () => son.baisser(true); p.onend = p.onerror = () => son.baisser(parlent.size > 0); S.cancel(); S.speak(p); return 1;
  }
  /** qui : 'guz', 'eve' ou l'identifiant d'un perso ; de : le joueur dont la bouche bouge. Rend la durée en secondes, 0 sans voix. */
  async function dire(qui, texte, { de = qui, delai = 0, canal = qui === 'guz' || qui === 'eve' ? 'plateau' : 'joueurs' } = {}) {
    const u = F[`${qui}|${texte}`], ctx = son.ctx(); if (!ctx || coupees || son.estMuet()) return 0; if (!u) { if (qui === 'guz' || qui === 'eve') { perdues++; return 0; } return secours(texte, de); }      // Guz et Ève se taisent plutôt que de prendre la voix du PC : le sous-titre reste
    let b; try { b = await charger(u); } catch { return 0; }
    taire(canal); if (canal === 'plateau') { const j = parlent.get('joueurs'); if (j) j.g.gain.setTargetAtTime(j.g.gain.value * 0.28, ctx.currentTime + delai, 0.12); }      // Guz prend la parole : le joueur qui finit sa phrase passe derrière lui
    const src = ctx.createBufferSource(), an = ctx.createAnalyser(), g = ctx.createGain(); src.buffer = b.b; an.fftSize = 512; g.gain.value = (canal === 'joueurs' ? 1.0 : 1.1) * b.gain; src.connect(an); an.connect(g); g.connect(son.sortie());
    const p = { src, g, qui: de }, d = new Uint8Array(an.fftSize); parlent.set(canal, p); son.baisser(true); src.start(ctx.currentTime + delai, b.debut, b.duree);
    const suivre = () => { if (parlent.get(canal) !== p) return; an.getByteTimeDomainData(d); let s = 0; for (const v of d) s += (v - 128) ** 2; bouche(de, Math.min(1, Math.sqrt(s / d.length) * b.gain / 26)); setTimeout(suivre, 33); }; suivre();
    src.onended = () => { if (parlent.get(canal) === p) { parlent.delete(canal); bouche(de, 0); son.baisser(parlent.size > 0); } };
    return b.duree + delai;
  }
  // combien de temps prend une phrase, en secondes : exact si le son est déjà chargé, sinon d'après sa longueur
  const estimer = (qui, texte) => durees.get(F[`${qui}|${texte}`]) || 0.75 + texte.length * 0.053;
  return { dire, taire, estimer, connait: (qui, texte) => !!F[`${qui}|${texte}`], occupe: (canal) => parlent.has(canal), prevoir: (qui, texte) => { const u = F[`${qui}|${texte}`]; if (u && son.ctx() && !coupees) charger(u).catch(() => {}); }, couper(oui) { coupees = oui; try { localStorage.setItem('guz-voix', oui ? 'non' : 'oui'); } catch { /* tant pis */ } if (oui) for (const c of [...parlent.keys()]) taire(c); }, estCoupee: () => coupees, recharger, get nombre() { return Object.keys(F).length; }, get elevenlabs() { return Object.keys(eleven).length; }, get perdues() { return perdues; } };
}
