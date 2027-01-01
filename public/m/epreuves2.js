// GUZ — sur le téléphone : la pédale de Feu vert, le stop de Pile poil, le vote du Vestiaire, les deux pattes du Derby, le Baratin, et la cachette de La Soucoupe.
// Le Défilé se compte avec la même réglette que le Juste Nombre (m.js).
const sec = (ms) => (ms / 1000).toFixed(3).replace('.', ',') + ' s', ecart = (v) => (Math.abs(v) < 0.005 ? 'pile dessus' : Math.abs(v).toFixed(2).replace('.', ',') + ' s ' + (v > 0 ? 'trop tard' : 'trop tôt'));
const PATTE = '<svg viewBox="0 0 140 160" aria-hidden="true"><path d="M70 152C54 104 26 78 6 52c10-20 26-14 40-4C48 18 58 4 70 4s22 14 24 44c14-10 30-16 40 4-20 26-48 52-64 100z"/></svg>';
export function creerEpreuves2({ sons, flash = () => {}, act, maintenant, vibrer, esc, nu, moiId, toast, rendre, espions, secouer = () => {}, ficheDe, D }) {
  let coup = { uid: 0 }, derby = { uid: 0 }, bluff = { uid: 0 }, abri = { uid: 0 };
  const LET = 'ABCDEFGHIJ', gain = (v) => (v ? `<p class="chiffre ${v < 0 ? 'moins' : ''}">${v > 0 ? '+' : ''}${v}</p>` : ''), dire = (t, c = '') => `<p class="grand ${c}">${t}</p>`, note = (t) => `<p class="note">${t}</p>`;
  const neuf = (q) => { if (coup.uid !== q.uid) coup = { uid: q.uid, r: null, envoi: false, rep: q.reprise || 0 }; coup.de = q.ouvreA; coup.a = q.finA; return coup; };

  // ---------------------------------------------------------------- un seul appui, au bon moment : l'instant part avec le message, le wifi ne compte pas
  function vueFeu(e, moi, q, tete) {
    const c = neuf(q), m = q.epreuve.coups[moiId()], r = m || c.r; c.feu = q.epreuve;
    if (r) return tete + (r.cale ? dire('Calé !', 'rouge') + note('Trop tôt. Moins 100 points, et tout le monde t\'a vu.') : dire('Parti !', 'menthe') + `<p class="chiffre temps">${sec(r.ms)}</p>` + note('Regarde la télé : qui a fait mieux ?'));
    setTimeout(allumerFeu, 0); return tete + `<div class="zone-coup" data-cle="feu"><button class="feu-tel" data-p="feu" data-feu="attend" aria-label="Appuie quand c'est vert"><b>Prépare-toi</b></button></div>` + note('Rouge, tu attends. Vert, tu appuies.');
  }
  // l'écran entier est le feu : il change de couleur à l'instant exact où celui de la télé change
  let prochainFeu = 0; const DIT_FEU = { attend: 'Prépare-toi', rouge: 'Attends…', orange: 'Attends encore…', vert: 'Appuie !' };
  function allumerFeu() {
    clearTimeout(prochainFeu); const el = document.querySelector('.feu-tel'), E = coup.feu; if (!el || !E) return; const t = maintenant(), l = E.leurre, c = t < coup.de ? 'attend' : t >= E.vertA ? 'vert' : l && t >= l.a && t < l.a + l.d ? 'orange' : 'rouge';
    if (el.dataset.feu !== c) { el.dataset.feu = c; el.firstElementChild.textContent = DIT_FEU[c]; if (c === 'vert') vibrer(20); } if (c === 'vert') return;
    const suite = [coup.de, E.vertA, l && l.a, l && l.a + l.d].filter((x) => x && x > t); if (suite.length) prochainFeu = setTimeout(allumerFeu, Math.max(4, Math.min(...suite) - t));
  }
  function vuePile(e, moi, q, tete) {
    const E = q.epreuve, c = neuf(q), fait = E.faits[moiId()] || c.r, pret = maintenant() >= E.departA; if (fait) return tete + dire('Arrêté !', 'menthe') + note('Garde ton impression pour toi, le verdict arrive.');
    return tete + `<p class="but-pile"><small>Arrête-toi à</small><b>${E.cible}</b><small>secondes</small></p><div class="zone-coup" data-cle="pile"><button class="stop" data-p="stop" ${pret ? '' : 'aria-disabled="true"'} aria-label="Stop"><b>${pret ? 'Stop' : 'Prêt ?'}</b></button></div>` + note(pret ? 'Compte dans ta tête, et appuie au bon moment.' : 'Le chrono part à la télé.');
  }
  // ---------------------------------------------------------------- quatre objets, un seul a disparu
  function vueVestiaire(e, moi, q, tete, choisie) {
    const pret = maintenant() >= q.ouvreA, fait = !!e.repondu[moiId()] || choisie >= 0; if (!pret) return tete + dire('Retiens tout', 'jaune') + note('Regarde l\'étagère à la télé. Un objet va disparaître.');
    let ordre = q.choix.map((_, i) => i); if (moi.bazar) { const tour = Math.floor(maintenant() / 1300) + q.uid * 7; ordre = ordre.map((i) => [((i + 1) * 9301 + tour * 49297) % 233, i]).sort((a, b) => a[0] - b[0]).map((x) => x[1]); }
    return tete + `<p class="intitule">${esc(q.texte)}</p><div class="objets">${ordre.map((i) => (moi.caches.includes(i) ? '<div class="objet cache"></div>' : `<button class="objet rep rep-${LET[i]} ${choisie === i ? 'choisie' : ''}" data-a="repondre" data-choix="${i}" ${!fait || choisie === i ? '' : 'aria-disabled="true"'}><img src="${esc(q.choix[i].i)}" alt=""><span>${esc(q.choix[i].t)}</span>${espions(e, moi, i)}</button>`)).join('')}</div>` + note(fait ? 'Réponse envoyée.' : 'Lequel n\'est plus là ?');
  }
  // ---------------------------------------------------------------- les deux pattes : une, puis l'autre. On envoie le total, le wifi peut en perdre un bout
  function vueDerby(e, moi, q, tete) {
    const E = q.epreuve, now = maintenant(), n = E.pas[moiId()] || 0, rang = E.arrives.indexOf(moiId()), pret = now >= q.ouvreA && now < q.finA; if (derby.uid !== q.uid) derby = { uid: q.uid, c: n, recu: n, pied: -1, vol: 0, dernier: 0, minuteur: 0, rates: 0, bloque: 0 }; Object.assign(derby, { de: q.ouvreA, a: q.finA, but: E.but, fini: rang >= 0 || derby.fini });
    if (derby.fini) return tete + dire(rang < 0 ? 'Arrivé !' : rang === 0 ? 'Premier arrivé !' : `Arrivé ${rang + 1}e`, 'menthe') + note('Repose tes pouces, et encourage les autres.');
    setTimeout(avancerDerby, 0); return tete + `<div class="course" data-cle="course"><i></i><b>${nu('derby')}</b></div><div class="pattes ${pret ? '' : 'attend'}" data-cle="pattes"><button data-p="patte" data-i="0" data-cle="p0" aria-label="Patte gauche">${PATTE}</button><button data-p="patte" data-i="1" data-cle="p1" aria-label="Patte droite">${PATTE}</button></div>` + note(pret ? 'Une patte, puis l\'autre. Deux fois la même, tu trébuches.' : 'En ligne ! Deux pouces, un sur chaque patte.');
  }
  function avancerDerby() { const p = document.querySelector('.course'); if (p && derby.but) p.style.setProperty('--p', Math.min(1, derby.c / derby.but).toFixed(3)); for (const b of document.querySelectorAll('.pattes button')) b.classList.toggle('suivante', derby.pied >= 0 && Number(b.dataset.i) !== derby.pied); }
  function viderDerby() { const p = derby; if (p.minuteur || p.fini || p.c <= p.recu) return; p.minuteur = setTimeout(() => { p.minuteur = 0; pousser(p); }, Math.max(0, 80 - (performance.now() - p.dernier))); }
  async function pousser(p) {
    if (p !== derby || p.fini || p.vol > 2) return; p.vol++; p.dernier = performance.now(); const c = p.c, r = await act('pas', { c }, true, { patient: false, delai: 1300 }); p.vol--; if (p !== derby) return;
    if (r.ok) { p.rates = 0; if (r.fini) { if (!p.fini) { p.fini = true; vibrer([40, 40, 40, 40, 120]); sons.S.bon(true); rendre(); } return; } p.recu = Math.max(p.recu, Math.min(c, r.n)); if (c >= p.but && r.n < p.but) { setTimeout(() => { if (p === derby && !p.fini) pousser(p); }, 160); return; } } else if (r.perdu) { if (++p.rates === 2) secouer(); } else p.recu = Math.max(p.recu, c); viderDerby();
  }
  // ---------------------------------------------------------------- le baratin : j'écris n'importe quoi, puis je cherche la vraie
  function vueBaratin(e, moi, q, tete, choisie) {
    const E = q.epreuve, id = moiId(); if (bluff.uid !== q.uid) bluff = { uid: q.uid, texte: '', envoye: '', edite: true, envoi: false };
    if (E.etape === 'ecrire') {
      if (E.ecrits[id] && !bluff.envoye && !bluff.repris) { bluff.repris = true; bluff.edite = false; }
      const tq = `<p class="intitule">${esc(q.texte)}</p>`; if (!bluff.edite) return tete + tq + `<p class="mon-baratin">${bluff.envoye ? `« ${esc(bluff.envoye)} »` : 'C\'est envoyé'}</p>` + note('On vote quand tout le monde a fini.') + '<button class="bouton discret" data-p="rebaratiner">Changer ma réponse</button>';
      return tete + tq + `<div class="ecrire-baratin" data-cle="ecrire"><input id="baratin" class="champ" type="text" maxlength="46" autocomplete="off" autocapitalize="sentences" autocorrect="off" spellcheck="false" enterkeyhint="send" placeholder="Invente une réponse"><button class="bouton gros rouge" data-p="baratiner">Envoyer mon baratin</button></div>` + note('Elle doit avoir l\'air vraie. 200 points par personne que tu pièges.');
    }
    const pret = maintenant() >= q.ouvreA, fait = !!e.repondu[id] || choisie >= 0;
    return tete + `<p class="intitule">${esc(q.texte)}</p><div class="baratins ${q.choix.length > 6 ? 'serre' : ''}">${q.choix.map((c, i) => { const mien = bluff.envoye && c.t === bluff.envoye; return `<button class="rep rep-${'ABCD'[i % 4]} ${choisie === i ? 'choisie' : ''} ${mien ? 'mienne' : ''}" data-a="repondre" data-choix="${i}" ${pret && !fait && !mien || choisie === i ? '' : 'aria-disabled="true"'}><b>${LET[i]}</b><div><span>${esc(c.t)}</span>${mien ? '<small>Ton baratin</small>' : ''}</div>${espions(e, moi, i)}</button>`; }).join('')}</div>` + note(fait ? 'C\'est voté.' : 'Une seule est vraie : 400 points.');
  }
  async function envoyerBaratin() {
    const c = document.getElementById('baratin'), x = c ? c.value.replace(/\s+/g, ' ').trim() : ''; if (x.length < 2) { toast('Écris au moins un mot.'); vibrer(30); if (c) c.focus({ preventScroll: true }); return; } if (bluff.envoi) return; bluff.envoi = true; const p = bluff, r = await act('ecrire', { x }, false); p.envoi = false; if (p !== bluff) return;
    if (r.ok) { p.envoye = r.x || x; p.edite = false; if (c) c.blur(); vibrer([20, 40, 20]); sons.S.choisi(); rendre(); } else vibrer(60);
  }

  // ---------------------------------------------------------------- la soucoupe : doigt posé, on est caché derrière son pupitre ; doigt levé, on marque
  function vueSoucoupe(e, moi, q, tete) {
    const E = q.epreuve, srv = E.j[moiId()] || { c: false, vu: 0, d: q.ouvreA, pris: 0 }, rep = q.reprise || 0, pret = maintenant() >= q.ouvreA; if (abri.uid !== q.uid || abri.rep !== rep) abri = { uid: q.uid, rep, veut: false, dit: false, vol: false, t: 0, doigt: null, pris: false, n: 0, phase: '' };
    Object.assign(abri, { E, srv, de: q.ouvreA, a: q.finA, V: e.vitesse || 1, pris: abri.pris || !!srv.pris }); if (abri.pris) return tete + '<div class="enleve" data-cle="enleve"><i></i><img src="/visuels/objets/soucoupe.webp" alt=""></div>' + dire('Enlevé !', 'rouge') + note('Tu gardes la moitié de tes points. Elle te rend à la fin.');
    if (!abri.fil) { const p = abri; p.fil = setInterval(() => { if (p !== abri || p.pris || !document.querySelector('.abri')) { clearInterval(p.fil); p.fil = 0; } else suivreAbri(); }, 50); }
    const p = abri; lireAbri(); return tete + `<div class="abri ${p.pret ? '' : 'attend'} ${p.veut ? 'cache' : ''} ${p.phase || ''}" data-p="abri" data-cle="abri" style="--c:${D.couleurs[moi.couleur]}"><div class="ciel"><span></span><img src="/visuels/objets/soucoupe.webp" alt=""></div><img class="moi" src="${esc(ficheDe(moi).tete)}" alt=""><div class="bureau"><b>+${p.n}</b><small>${ditAbri()}</small></div></div>` + note(pret ? 'Pose le doigt n\'importe où pour te cacher. Lève-le pour marquer.' : 'Dehors, tu marques. Sous le rayon, tu disparais.');
  }
  const ditAbri = () => (!abri.pret ? 'Prêt ?' : abri.veut ? 'Caché : ça ne rapporte rien' : 'Dehors : ça rapporte');
  /** ce que j'ai déjà gagné, à l'instant, et ce que fait la soucoupe : le PC compte, le téléphone suit */
  function lireAbri() {
    const p = abri, now = maintenant(), s = p.srv, id = moiId(), vu = s.vu + (s.c ? 0 : Math.max(0, Math.min(p.a, p.veut ? p.t : now) - s.d)), x = p.E.tirs.find((y) => now >= y.a - y.al && now < y.a + y.d && (y.tous || y.qui.includes(id)));
    p.pret = now >= p.de && now < p.a; p.n = Math.floor(vu / 1000 * p.V * p.E.parSeconde / 10) * 10; p.phase = !x ? '' : now < x.a ? 'vise' : x.f ? '' : 'tire'; p.heure = x ? x.a : 0;
  }
  function suivreAbri() {
    const p = abri, z = document.querySelector('.abri'); lireAbri(); const b = z.querySelector('.bureau b'), d = z.querySelector('.bureau small'), n = '+' + p.n, t = ditAbri(); if (b.textContent !== n) b.textContent = n; if (d.textContent !== t) d.textContent = t;
    z.classList.toggle('attend', !p.pret); z.classList.toggle('cache', p.veut); z.classList.toggle('vise', p.phase === 'vise'); z.classList.toggle('tire', p.phase === 'tire'); if (p.pret && p.veut !== p.dit) direAbri();
    const cle = p.phase + p.heure; if (cle !== p.senti) { p.senti = cle; if (p.phase === 'vise') vibrer([16, 90, 16, 80, 18, 70, 20, 60, 24, 50, 28]); else if (p.phase === 'tire' && p.veut) { vibrer([260, 40, 120]); sons.S.impact(); } }                   // on la sent arriver dans la main, sans quitter la télé des yeux
  }
  async function direAbri() {
    const p = abri; if (p.vol || p.veut === p.dit || p.pris || maintenant() < p.de) return; p.vol = true; const v = p.veut, r = await act('cacher', { v, t: Math.max(p.t, p.de) }, true, { patient: false, delai: 1200 }); p.vol = false; if (p !== abri) return;
    if (r.ok) { p.dit = v; Object.assign(p.srv, { c: r.v, vu: r.vu ?? p.srv.vu, d: r.d ?? p.srv.d }); } else if (r.perdu) { setTimeout(() => p === abri && direAbri(), 140); return; } else { p.dit = v; if (/gelé/.test(r.e || '')) toast(r.e); } if (p.veut !== p.dit) direAbri();
  }
  function bouger(v, doigt) { const p = abri; if (p.pris || p.veut === v || !p.E || maintenant() >= p.a) return; p.veut = v; p.t = maintenant(); p.doigt = v ? doigt : null; vibrer(v ? 22 : 9); if (v) sons.S.enfonce(); else sons.S.touche(1); if (document.querySelector('.abri')) suivreAbri(); direAbri(); }
  addEventListener('pointerup', (ev) => { if (abri.doigt === ev.pointerId) bouger(false); }); addEventListener('pointercancel', (ev) => { if (abri.doigt === ev.pointerId) bouger(false); }); addEventListener('blur', () => bouger(false)); document.addEventListener('visibilitychange', () => { if (document.hidden) bouger(false); });
  /** la soucoupe a attrapé quelqu'un : moi, ou un autre */
  function enlever(f, moi_) { if (!abri.E) return; if (!moi_) { sons.S.approche(0.5); return; } abri.pris = true; abri.veut = false; flash(); vibrer([60, 30, 60, 30, 420]); sons.S.elimine(); rendre(); }

  // ---------------------------------------------------------------- les gestes
  async function unCoup(a, el) {
    const c = coup, t = maintenant(); if (c.r || c.envoi) return; if (t < c.de) { vibrer(12); return; } c.envoi = true; vibrer(26); if (el.animate) el.animate([{ transform: 'scale(.93)', filter: 'brightness(1.5)' }, { transform: 'none', filter: 'none' }], 240); sons.S.touche();
    let r = await act(a, { t }, true, { patient: false, delai: 1500 }); if (r.perdu) r = await act(a, { t }, true); c.envoi = false; if (c !== coup) return;
    if (!r.ok) { if (r.e && !/déjà/.test(r.e)) toast(r.e); rendre(); return; } if (r.rejoue) { toast('Deuxième chance : attends le vert !'); return; }
    c.r = r; if (r.cale) { flash(); sons.S.faux(); vibrer([80, 60, 160]); } else { vibrer([20, 30, 60]); if (a === 'feu') sons.S.part(); else sons.S.choisi(); } rendre();
  }
  document.addEventListener('pointerdown', (ev) => {
    const el = ev.target.closest('[data-p]'); if (!el || el.disabled) return; const p = el.dataset.p;
    if (p === 'feu' || p === 'stop') { ev.preventDefault(); unCoup(p, el); }
    else if (p === 'abri') { ev.preventDefault(); bouger(true, ev.pointerId); }
    else if (p === 'patte') {
      ev.preventDefault(); const d = derby, now = maintenant(), i = Number(el.dataset.i); if (d.fini || now < d.de || now >= d.a || performance.now() < d.bloque) return;
      if (i === d.pied) { d.bloque = performance.now() + 380; d.pied = -1; vibrer(120); sons.S.refus(); const Z = el.parentElement; if (Z.animate) Z.animate([0, -12, 10, -7, 4, 0].map((x) => ({ transform: `translateX(${x}px)` })), 380); avancerDerby(); return; }
      d.pied = i; d.c = Math.min(d.but, d.c + 1); vibrer(10); sons.S.touche(); if (el.animate) el.animate([{ transform: 'scale(.9)', filter: 'brightness(1.35)' }, { transform: 'none', filter: 'none' }], 160); avancerDerby(); viderDerby();
    }
  });
  // écrire demande un vrai clic : un pointerdown volerait la main au clavier
  document.addEventListener('click', (ev) => { const el = ev.target.closest('[data-p="baratiner"], [data-p="rebaratiner"]'); if (!el) return; if (el.dataset.p === 'baratiner') envoyerBaratin(); else { bluff.edite = true; rendre(); const c = document.getElementById('baratin'); if (c) { c.value = bluff.envoye; c.focus({ preventScroll: true }); } } });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && ev.target.id === 'baratin') { ev.preventDefault(); envoyerBaratin(); } });

  const VUES = { soucoupe: vueSoucoupe, feu: vueFeu, pile: vuePile, vestiaire: vueVestiaire, derby: vueDerby, baratin: vueBaratin, defile: (e, moi, q, tete) => tete + `<div class="a-compter" data-cle="compter"><img src="/visuels/objets/${q.epreuve.objets[0]}.webp" alt=""></div>` + dire(`Compte les ${esc(q.epreuve.pluriel)}`, 'jaune') + note('Regarde la télé. Tu donneras ton nombre après.') };
  const FINS = {
    soucoupe: (x, e, q) => dire(x.pris ? 'Elle t\'a rendu' : x.ok ? 'Jamais attrapé !' : 'Trop bien caché', x.pris ? 'rouge' : x.ok ? 'menthe' : '') + gain(x.gain) + note(x.pris ? `Tu as tenu <b>${String(x.tenu).replace('.', ',')} secondes</b>. Enlevé, on garde la moitié.` : x.ok ? `<b>${String(x.vu).replace('.', ',')} secondes</b> dehors, et ${q.epreuve.bonus} points de courage.` : `Dehors, c'est ${q.epreuve.parSeconde} points par seconde. Caché, c'est zéro.`),
    feu: (x) => (x.cale ? dire('Calé !', 'rouge') : x.rang ? dire(x.rang === 1 ? 'Premier au feu !' : `${x.rang}e au démarrage`, x.rang === 1 ? 'menthe' : '') : dire('Resté au feu', 'rouge')) + gain(x.gain) + note(x.ms ? `Ton temps : <b>${sec(x.ms)}</b>` : x.cale ? 'Attends que ce soit bien vert.' : 'Il fallait appuyer au vert.'),
    pile: (x, e, q) => (x.ecart == null ? dire('Jamais arrêté', 'rouge') : dire(x.pile ? 'Pile poil !' : x.rang === 1 ? 'Le plus près !' : `${x.rang}e`, x.pile || x.rang === 1 ? 'menthe' : '')) + gain(x.gain) + note(x.ecart == null ? `Il fallait t'arrêter à <b>${q.epreuve.cible} secondes</b>.` : `Tu étais <b>${ecart(x.ecart)}</b>.`),
    defile: (x, e, q) => (x.valeur == null ? dire('Pas de réponse', 'rouge') : dire(x.pile ? 'Le compte est bon !' : `Tu as dit ${x.valeur}`, x.pile ? 'menthe' : '')) + gain(x.gain) + note(`Il y en avait <b>${q.epreuve.total}</b>.`),
    vestiaire: (x, e, q) => dire(x.ok ? 'Bien vu !' : x.choix < 0 ? 'Trop tard' : 'Raté', x.ok ? 'menthe' : 'rouge') + gain(x.gain) + `<div class="a-compter petit"><img src="/visuels/objets/${q.epreuve.manque}.webp" alt=""></div>` + note(`Il manquait : <b>${esc((q.choix[e.resultat.bonne] || {}).t || '')}</b>`),
    derby: (x, e, q) => { const seul = Object.keys(e.resultat.resultats).length === 1; return dire(seul ? (x.ok ? 'Tu bats Guz !' : 'Guz est passé devant') : x.rang === 1 && x.gain ? 'Premier !' : `${x.rang}e`, x.ok ? 'menthe' : '') + gain(x.gain) + note(x.arrive ? `Arrivé en <b>${x.temps.toFixed(1).replace('.', ',')} secondes</b>.` : `Ton canard a fait <b>${Math.round((x.pas || 0) / q.epreuve.but * 100)} %</b> du bassin.`); },
    baratin: (x, e, q) => dire(x.ok && x.pieges ? 'Trouvé, et piégé !' : x.ok ? 'Tu as trouvé la vraie !' : x.pieges ? `Tu en as piégé ${x.pieges} !` : x.choix < 0 ? 'Trop tard' : 'Tu t\'es fait avoir', x.ok || x.pieges ? 'menthe' : 'rouge') + gain(x.gain) + (x.pieges && x.ok ? note(`<b>${x.pieges}</b> ${x.pieges > 1 ? 'personnes ont cru' : 'personne a cru'} à ton baratin.`) : '') + note(`La vraie réponse : <b>${esc((q.choix[e.resultat.bonne] || {}).t || '')}</b>`),
  };
  return { enlever, a: (t) => !!VUES[t], question: (e, moi, tete, choisie) => VUES[e.question.epreuve.type](e, moi, e.question, tete, choisie), resultat: (e, moi, x) => FINS[e.question.epreuve.type](x || { gain: 0, choix: -1 }, e, e.question) };
}
