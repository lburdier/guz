// GUZ — les épreuves sur le téléphone : la pompe à ballon, les touches de l'écho, la feuille à dessin, le vote.
import { TOUCHES, ENCRES, TRAITS, tracer } from '/tv/tableaux.js';
import { creerEpreuves2 } from '/m/epreuves2.js';

const FORMES = { rond: '<circle cx="50" cy="50" r="34"/>', triangle: '<path d="M50 12L92 84H8z" stroke-linejoin="round" stroke-width="10" stroke="currentColor"/>', carre: '<rect x="18" y="18" width="64" height="64" rx="10"/>', etoile: '<path d="M50 6l13 28 31 4-23 21 6 31-27-15-27 15 6-31L6 38l31-4z"/>' };
const forme = (i) => `<svg viewBox="0 0 100 100" aria-hidden="true" fill="currentColor">${FORMES[TOUCHES[i][1]]}</svg>`, BAUDRUCHE = 'M100 226C58 196 14 142 14 86 14 38 52 6 100 6s86 32 86 80c0 56-44 110-86 140z', NOMS = ['Rond vert', 'Triangle jaune', 'Carré rose', 'Étoile bleue'];
export function creerEpreuves({ sons, secouer = () => {}, flash = () => {}, act, maintenant, vibrer, esc, nu, D, ficheDe, moiId, toast, rendre, html }) {
  let pompe = { uid: 0 }, echo = { uid: 0 }, dessin = { uid: 0 };
  const nomDe = (e, id) => { const j = e.joueurs.find((x) => x.id === id); return j ? esc(j.nom) : 'Quelqu\'un'; };
  // les notes sonnent aussi dans la main ; aucun fichier, juste un petit vibraphone
  function note(i, juste = true) {
    const ctx = sons.ctx; if (sons.coupe || !ctx) return; try { const t = ctx.currentTime, f = juste ? [523.25, 659.25, 783.99, 1046.5][i] : 130; for (const [k, v, d] of juste ? [[1, 0.22, 0.5], [2, 0.07, 0.3], [4, 0.05, 0.16]] : [[1, 0.2, 0.3], [1.06, 0.2, 0.3]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = juste ? 'sine' : 'sawtooth'; o.frequency.value = f * k; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + d + 0.05); } } catch { /* pas de son sur ce téléphone */ }
  }
  // ---------------------------------------------------------------- la pompe
  function vuePompe(e, moi, q, tete) {
    const E = q.epreuve, now = maintenant(), b = E.ballons[moiId()], pret = now >= q.ouvreA && now < q.finA; if (pompe.uid !== q.uid) pompe = { uid: q.uid, n: b ? b.n : 0, t: now, coups: b ? b.c || 0 : 0, recu: b ? b.c || 0 : 0, vol: 0, dernier: 0, rates: 0, minuteur: 0, creve: !!(b && b.creve), e: 0, ve: 0, E }; if (b && b.creve) pompe.creve = true; pompe.E = E; pompe.pret = pret; pompe.de = q.ouvreA; pompe.a = q.finA; souffler();
    if (pompe.creve) return tete + '<div class="paf"><p class="grand rouge">PAF !</p></div><p class="note">Ton ballon a éclaté. Chut, ne dis pas aux autres à combien.</p>';
    return tete + `<div class="zone-pompe" data-cle="pompe" style="--c:${D.couleurs[moi.couleur]}"><button class="pompe" data-p="pompe" aria-label="Pomper" ${pret ? '' : 'aria-disabled="true"'}><svg viewBox="0 0 200 250" aria-hidden="true"><path class="corps" d="${BAUDRUCHE}"/><path class="noeud" d="M86 244l14-20 14 20z"/><path class="reflet" d="M52 92c2-26 16-44 38-50"/></svg><b>${pret ? 'Pompe !' : 'Prêt ?'}</b></button></div><p class="note">${pret ? 'Tapote partout, avec tous tes doigts. Arrête-toi avant que ça pète.' : 'Tu vas tapoter ici le plus vite possible.'}</p>`;
  }
  // on envoie le total des coups de pompe, pas chaque coup : si le wifi en perd un paquet, le suivant le rattrape, et rien ne reste bloqué
  function viderPompe() { const p = pompe; if (p.minuteur || p.creve || p.coups <= p.recu) return; p.minuteur = setTimeout(() => { p.minuteur = 0; pousser(p); }, Math.max(0, 70 - (performance.now() - p.dernier))); }
  async function pousser(p) {
    if (p !== pompe || p.creve || p.vol > 2) return; p.vol++; p.dernier = performance.now(); const c = p.coups, r = await act('pompe', { c }, true, { patient: false, delai: 1300 }); p.vol--; if (p !== pompe) return;
    if (r.creve) { if (!p.creve) { p.creve = true; flash(); sons.S.paf(); rendre(); } return; }
    if (r.ok) { p.rates = 0; p.recu = Math.max(p.recu, c); if (r.n != null && p.coups === c) { p.n = r.n; p.t = maintenant(); } } else if (r.perdu) { if (++p.rates === 2) secouer(); } else p.recu = Math.max(p.recu, c); viderPompe();
  }
  // le ballon du téléphone respire, rebondit à chaque coup, tremble quand il est tendu ; quand il n'est pas à l'écran, rien ne tourne
  let avant = 0, souffle = false, vuLa = 0;
  function souffler() { vuLa = performance.now(); if (!souffle) { souffle = true; avant = 0; requestAnimationFrame(animer); } }
  function animer(t) {
    const s = document.querySelector('.pompe svg'); if (s) vuLa = performance.now(); else if (performance.now() - vuLa > 1500) { souffle = false; return; } requestAnimationFrame(animer); if (!s || !pompe.E) return; const dt = Math.min(0.04, avant ? (t - avant) / 1000 : 0); avant = t;
    const E = pompe.E, fuite = Math.max(0, maintenant() - pompe.t - E.repos) / 1000 * E.fuite, n = Math.max(0, pompe.n - fuite), k = 0.24 + 0.76 * Math.min(1, n / E.max) ** 0.62; pompe.ve += (-300 * pompe.e - 14 * pompe.ve) * dt; pompe.e += pompe.ve * dt; const tendu = Math.max(0, Math.min(1, (n - E.tendu) / (E.tendu * 0.25))), v = tendu * 0.02 * Math.sin(t / 7); s.style.transform = `scale(${(k * (1 - pompe.e * 0.6 + v)).toFixed(3)},${(k * (1 + pompe.e - v)).toFixed(3)}) rotate(${(Math.sin(t / 900) * 2.5 + tendu * Math.sin(t / 23) * 2).toFixed(2)}deg)`;
  }
  // ---------------------------------------------------------------- l'écho
  function vueEcho(e, moi, q, tete) {
    const E = q.epreuve, now = maintenant(), l = E.suite.length, pret = now >= q.ouvreA; if (echo.uid !== q.uid) echo = { uid: q.uid, n: E.faits[moiId()] || 0, faux: !!E.rates[moiId()], file: [], envoi: false }; echo.l = l; echo.de = q.ouvreA; echo.a = q.finA; const fini = echo.n >= l;
    let ordre = [0, 1, 2, 3]; if (moi.bazar && pret) { const tour = Math.floor(now / 1500) + q.uid * 7; ordre = ordre.map((i) => [((i + 1) * 9301 + tour * 49297) % 233, i]).sort((a, b) => a[0] - b[0]).map((x) => x[1]); }
    return tete + `<div class="points-echo">${E.suite.map((_, i) => `<i class="${i < echo.n ? 'fait' : echo.faux && i === echo.n ? 'rate' : ''}"></i>`).join('')}</div><div class="touches ${pret && !echo.faux && !fini ? '' : 'attend'}" data-cle="touches">${ordre.map((i) => `<button data-p="note" data-i="${i}" data-cle="t${i}" style="--c:${TOUCHES[i][0]}" aria-label="${NOMS[i]}">${forme(i)}</button>`).join('')}</div>`
      + `<p class="${!pret || echo.faux || fini ? 'grand' : 'note'} ${fini ? 'menthe' : echo.faux ? 'rouge' : ''}">${!pret ? 'Regarde la télé et retiens l\'ordre' : fini ? 'Sans faute !' : echo.faux ? 'Perdu à la ' + (echo.n + 1) + (echo.n ? 'e' : 're') + ' touche' : 'À toi : refais la même suite.'}</p>`;
  }
  async function viderEcho() { if (echo.envoi || !echo.file.length) return; echo.envoi = true; const p = echo, i = p.file.shift(), r = await act('note', { i }, true); p.envoi = false; if (p !== echo) return; if (r.ok) { if (r.rejoue) { p.file = []; toast('Deuxième service : rejoue cette touche !'); } else { p.n = r.n; if (!r.juste) { p.faux = true; p.file = []; note(0, false); vibrer(240); } else if (r.fini) vibrer([30, 40, 30, 40, 60]); } rendre(); } viderEcho(); }
  // ---------------------------------------------------------------- la feuille
  function vueArtiste(e, moi, q, tete) {
    if (dessin.uid !== q.uid) { dessin = { uid: q.uid, mot: null, change: true, c: 0, e: 1, traits: [], s: 1, enCours: null, attente: [] }; chercherMot(); fetch('/api/dessin').then((r) => r.json()).then((l) => { if (dessin.uid === q.uid && l.length && !dessin.traits.length) { dessin.traits = l; dessin.s = Math.max(...l.map((x) => x.s)) + 1; redessiner(); } }).catch(() => {}); }
    setTimeout(brancherFeuille, 0); const d = dessin;
    return tete + `<div class="mot-dessin"><p><small>Dessine</small><b>${d.mot ? esc(d.mot) : '…'}</b></p>${d.change && d.mot && maintenant() < q.ouvreA ? '<button data-p="autre-mot">Un autre mot</button>' : ''}</div><canvas class="feuille-tel" data-cle="feuille" width="1000" height="750" aria-label="Ta feuille"></canvas>`
      + `<div class="outils-dessin"><div class="encres">${ENCRES.map((c, i) => `<button data-p="encre" data-i="${i}" style="--c:${c}" class="${i === 7 ? 'gomme' : ''}" aria-pressed="${d.c === i}" aria-label="${i === 7 ? 'Gomme' : 'Couleur ' + (i + 1)}">${i === 7 ? nu('gomme') : ''}</button>`).join('')}</div><div class="traits-dessin">${TRAITS.map((t, i) => `<button data-p="taille" data-i="${i}" aria-pressed="${d.e === i}" aria-label="Trait ${i + 1}"><i style="--t:${[5, 10, 18, 28][i]}px"></i></button>`).join('')}<button data-p="annuler" aria-label="Annuler le dernier trait">${nu('chance')}</button><button data-p="effacer" aria-label="Tout effacer">${nu('poubelle')}</button></div></div><p class="note">Pas de lettres, pas de chiffres. 200 points par personne qui trouve.</p>`;
  }
  async function chercherMot(change) { const d = dessin, r = await act('mot', change ? { change: 1 } : {}, true); if (d !== dessin) return; if (r.ok) { d.mot = r.mot; d.change = r.change; rendre(); } else setTimeout(() => { if (d === dessin && !d.mot) chercherMot(); }, 600); }
  const toile = () => document.querySelector('.feuille-tel');
  function redessiner() { const c = toile(); if (!c) return; const x = c.getContext('2d'); x.fillStyle = '#FFFEFA'; x.fillRect(0, 0, 1000, 750); for (const s of dessin.traits) tracer(x, s, 1); }
  function brancherFeuille() {
    const c = toile(); if (!c || c._pret === dessin.uid) return; c._pret = dessin.uid; redessiner(); if (c._ecoute) return; c._ecoute = true;
    let r = null; const x2 = c.getContext('2d'); addEventListener('resize', () => { r = null; });      // la place de la feuille se mesure une fois par trait, pas à chaque point
    const lieu = (ev) => { if (!r) r = c.getBoundingClientRect(); return [Math.round((ev.clientX - r.left) / r.width * 1000), Math.round((ev.clientY - r.top) / r.height * 750)]; };
    c.addEventListener('pointerdown', (ev) => { ev.preventDefault(); if (dessin.enCours) return; r = null; try { c.setPointerCapture(ev.pointerId); } catch { /* le doigt de la démonstration n'en a pas besoin */ } const p = lieu(ev), t = { s: dessin.s++, c: dessin.c, e: dessin.e, id: ev.pointerId, p: [...p], envoye: 0 }; dessin.enCours = t; tracer(x2, { ...t, p }, 1); enDirect(); });
    c.addEventListener('pointermove', (ev) => { const t = dessin.enCours; if (!t || t.id !== ev.pointerId) return; ev.preventDefault(); const L = ev.getCoalescedEvents ? ev.getCoalescedEvents() : [ev], x = x2; for (const v of L.length ? L : [ev]) { const [a, b] = lieu(v), n = t.p.length; if (Math.hypot(a - t.p[n - 2], b - t.p[n - 1]) < 5) continue; t.p.push(a, b); const q = t.p.slice(Math.max(0, n - 4)); tracer(x, { c: t.c, e: t.e, p: q }, 1); } });
    const fin = (ev) => { const t = dessin.enCours; if (!t || t.id !== ev.pointerId) return; envoyerTrait(true); dessin.enCours = null; }; c.addEventListener('pointerup', fin); c.addEventListener('pointercancel', fin);
  }
  // les traits partent par petits paquets pendant qu'on dessine : la télé suit presque en direct
  let enRoute = false;
  function envoyerTrait(fini) { const t = dessin.enCours; if (!t) return; const n = t.p.length; if (n - t.envoye < (fini ? (t.envoye ? 2 : 2) : 6) && t.envoye) return; if (!fini && n - t.envoye < 4) return; const de = Math.max(0, t.envoye - 2), p = t.p.slice(de); if (t.envoye && p.length < 4) return; t.envoye = n; for (let i = 0; i < p.length; i += 200) { const m = { s: t.s, c: t.c, e: t.e, p: p.slice(Math.max(0, i - 2), i + 200) }; dessin.traits.push(m); dessin.attente.push(m); } viderDessin(); }
  async function viderDessin() { if (enRoute) return; enRoute = true; const d = dessin; while (d === dessin && d.attente.length) { const m = d.attente.shift(); await act('trait', m, true); } enRoute = false; if (d !== dessin && dessin.attente.length) viderDessin(); }
  let depart = 0; const enDirect = () => { clearInterval(depart); depart = setInterval(() => { if (dessin.enCours) envoyerTrait(false); else clearInterval(depart); }, 60); };
  // ---------------------------------------------------------------- le vote
  function vueVote(e, moi, q, tete, choisie) {
    const E = q.epreuve, now = maintenant(), fait = !!e.repondu[moiId()] || choisie >= 0, pret = now >= q.ouvreA; return tete + `<p class="intitule">${esc(q.texte)}</p><div class="victimes votes">${E.qui.map((id, i) => { const j = e.joueurs.find((x) => x.id === id); return j ? `<button class="victime ${choisie === i ? 'choisie' : ''}" data-a="repondre" data-choix="${i}" ${pret && !fait || choisie === i ? '' : 'aria-disabled="true"'} style="--c:${D.couleurs[j.couleur]}"><img src="${ficheDe(j).tete}" alt=""><span>${id === moiId() ? 'Moi' : esc(j.nom)}</span>${espions(e, moi, i)}</button>` : ''; }).join('')}</div><p class="note">${fait ? 'C\'est voté.' : 'Vote comme la majorité : 300 points.'}</p>`;
  }
  /** les réponses des autres, pour celui qui a joué « Coup d'œil » */
  function espions(e, moi, i) { if (!moi.espion || !e.vus) return ''; const L = e.joueurs.filter((j) => j.id !== moi.id && e.vus[j.id] === i); return L.length ? `<span class="espions">${L.map((j) => `<img src="${ficheDe(j).tete}" alt="${esc(j.nom)}">`).join('')}</span>` : ''; }
  // ---------------------------------------------------------------- les gestes
  document.addEventListener('pointerdown', (ev) => {
    const el = ev.target.closest('[data-p]'); if (!el || el.disabled) return; const p = el.dataset.p;
    const now = maintenant();
    if (p === 'pompe') { ev.preventDefault(); if (!pompe.E || now < pompe.de || now >= pompe.a || pompe.creve) return; const fuite = Math.max(0, maintenant() - pompe.t - pompe.E.repos) / 1000 * pompe.E.fuite; pompe.n = Math.max(0, pompe.n - fuite) + 1; pompe.t = maintenant(); pompe.ve += 5; pompe.coups++; sons.S.pompe(Math.min(1, pompe.n / pompe.E.max), Math.max(0, Math.min(1, (pompe.n - pompe.E.tendu) / (pompe.E.tendu * 0.25)))); viderPompe(); }
    else if (p === 'note') { ev.preventDefault(); if (now < echo.de || now >= echo.a || echo.faux || echo.n + echo.file.length + (echo.envoi ? 1 : 0) >= echo.l) return; const i = Number(el.dataset.i); echo.file.push(i); note(i); vibrer(14); if (el.animate) el.animate([{ filter: 'brightness(1.6)', transform: 'scale(.95)' }, { filter: 'none', transform: 'none' }], 260); viderEcho(); }
    else if (p === 'encre') { dessin.c = Number(el.dataset.i); if (dessin.c === 7 && dessin.e < 2) { dessin.eAvant = dessin.e; dessin.e = 2; } else if (dessin.c !== 7 && dessin.eAvant != null) { dessin.e = dessin.eAvant; dessin.eAvant = null; } vibrer(8); rendre(); }
    else if (p === 'taille') { dessin.e = Number(el.dataset.i); dessin.eAvant = null; vibrer(8); rendre(); }
    else if (p === 'annuler') { if (!dessin.traits.length) return; const s = dessin.traits[dessin.traits.length - 1].s; dessin.traits = dessin.traits.filter((x) => x.s !== s); redessiner(); vibrer(8); dessin.attente.push({ annule: 1 }); viderDessin(); }
    else if (p === 'effacer') { dessin.traits = []; dessin.attente = [{ efface: 1 }]; redessiner(); vibrer(20); viderDessin(); }
    else if (p === 'autre-mot') { dessin.change = false; dessin.traits = []; redessiner(); chercherMot(true); rendre(); }
  });
  void html; const six = creerEpreuves2({ sons, flash, act, maintenant, vibrer, esc, nu, moiId, toast, rendre, espions, secouer, ficheDe, D });
  return {
    espions, enlever: (f, moi) => six.enlever(f, moi),
    question(e, moi, tete, choisie, reponses) {
      const q = e.question, E = q.epreuve; if (six.a(E.type)) return six.question(e, moi, tete, choisie); if (E.type === 'ballon') return vuePompe(e, moi, q, tete); if (E.type === 'echo') return vueEcho(e, moi, q, tete); if (E.type === 'quidenous') return vueVote(e, moi, q, tete, choisie);
      if (E.artiste === moiId()) return vueArtiste(e, moi, q, tete); const pret = maintenant() >= q.ouvreA, fait = !!e.repondu[moiId()] || choisie >= 0;
      return pret ? tete + reponses(pret && !fait) + `<p class="note">${fait ? 'Réponse envoyée.' : `Que dessine ${nomDe(e, E.artiste)} ? Plus tu trouves vite, plus tu marques.`}</p>` : tete + `<p class="grand jaune">${nomDe(e, E.artiste)} dessine</p><p class="note">Regarde la télé. Les propositions arrivent dans un instant.</p>`;
    },
    resultat(e, moi, x) {
      if (six.a(e.question.epreuve.type)) return six.resultat(e, moi, x);
      const q = e.question, E = q.epreuve, r = e.resultat, gain = (v) => (v ? `<p class="chiffre ${v < 0 ? 'moins' : ''}">${v > 0 ? '+' : ''}${v}</p>` : ''); if (!x) x = { gain: 0, choix: -1 };
      if (E.type === 'ballon') return (x.creve ? '<p class="grand rouge">PAF !</p><p class="note">Zéro point pour ce ballon.</p>' : x.gros ? '<p class="grand menthe">Le plus gros ballon !</p>' : `<p class="grand">${x.taille ? 'Il a tenu' : 'Pas un coup de pompe ?'}</p>`) + gain(x.gain) + `<p class="note">Ils éclataient à <b>${E.limite}</b> coups de pompe${x.taille && !x.creve ? `, le tien en était à <b>${x.taille}</b>` : ''}.</p>`;
      if (E.type === 'echo') return `<p class="grand ${x.ok ? 'menthe' : 'rouge'}">${x.ok ? 'Sans faute !' : x.choix < 0 ? 'Trop tard' : `${x.notes} sur ${E.suite.length}`}</p>` + gain(x.gain) + `<p class="note">Il fallait faire :</p><div class="suite-tel">${E.suite.map((i) => `<i style="--c:${TOUCHES[i][0]}">${forme(i)}</i>`).join('')}</div>`;
      if (E.type === 'dessin') { if (x.artiste) return `<p class="grand ${x.trouve ? 'menthe' : 'rouge'}">${x.trouve ? (x.trouve > 1 ? `${x.trouve} ont trouvé` : 'Trouvé !') : 'Personne n\'a trouvé'}</p>` + gain(x.gain) + `<p class="note">${x.trouve ? 'Quel talent.' : 'Les grands artistes sont toujours incompris.'}</p>`; return `<p class="grand ${x.ok ? 'menthe' : 'rouge'}">${x.ok ? 'Bien vu !' : x.choix < 0 ? 'Trop tard' : 'Raté'}</p>` + gain(x.gain) + `<p class="note">C'était : <b>${esc(E.mot || '')}</b></p>`; }
      const elus = E.elus || [], seul = x.choix >= 0 && ((E.votes || {})[E.qui[x.choix]] || []).length === 1; return `<p class="grand ${x.gain ? 'menthe' : ''}">${x.elu ? 'C\'est toi !' : x.ok ? 'Comme la majorité' : !elus.length ? 'Pas de majorité' : seul ? 'Tu es seul à le penser' : 'Pas la majorité'}</p>` + gain(x.gain) + `<p class="note">${elus.length ? `Élu${elus.length > 1 ? 's' : ''} : <b>${elus.map((id) => nomDe(e, id)).join(' et ')}</b>` : 'Tout le monde a voté différemment.'}</p>`;
    },
  };
}
