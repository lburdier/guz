// GUZ — écrire sur le téléphone. On ouvre le clavier du téléphone ; s'il ne vient pas, le jeu sort le sien, et on peut toujours taper son prénom.
const RANGS = ['1234567890', 'AZERTYUIOP', 'QSDFGHJKLM', 'WXCVBN\'-.!', 'ÉÈÊËÇÀÂÎÏÔ'], TEXTE = 'input[type="text"], input:not([type])';
const DESSINS = { effacer: '<path d="M21 5H9l-7 7 7 7h12z"/><path d="M12 9.5l5 5m0-5l-5 5"/>', ranger: '<path d="M5 9l7 7 7-7"/>' }, dessin = (n) => `<svg class="trait" viewBox="0 0 24 24" aria-hidden="true">${DESSINS[n]}</svg>`;

export function creerClavier({ vibrer = () => {}, valider = () => {} } = {}) {
  const hote = document.createElement('div'); hote.id = 'clavier'; hote.hidden = true; document.body.appendChild(hote);
  const doigt = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0, vv = window.visualViewport, haut = () => (vv ? vv.height * vv.scale : innerHeight);
  let champ = null, plein = haut(), refus = false, minuteurs = [];
  const app = () => window.GuzAppli, ouvert = () => { try { if (app() && app().clavierOuvert) return !!app().clavierOuvert(); } catch { /* vieille appli */ } return plein - haut() > 110; };
  // la hauteur de l'écran sans clavier, pour reconnaître le moment où celui du téléphone arrive
  const mesurer = () => { if (!champ) plein = haut(); else if (ouvert()) ranger(); }; if (vv) vv.addEventListener('resize', mesurer); addEventListener('resize', mesurer);
  const majuscule = () => !champ || champ.dataset.casse === 'haut' || /(^|[ '-])$/.test(champ.value);
  function montrer() {
    if (!champ || !champ.isConnected || refus || ouvert()) return; const g = majuscule();
    if (hote.hidden) { hote.innerHTML = `<div class="ecrit"><output></output><button data-t="ranger" aria-label="Ranger le clavier">${dessin('ranger')}</button></div>` + RANGS.map((r) => `<div class="rang">${[...r].map((c) => `<button data-c="${c}">${c}</button>`).join('')}</div>`).join('') + `<div class="rang bas"><button data-t="effacer" aria-label="Effacer">${dessin('effacer')}</button><button data-c=" " class="espace">Espace</button><button data-t="ok" class="ok">OK</button></div>`; hote.hidden = false; document.body.classList.add('au-clavier'); }
    hote.classList.toggle('petit', !g); hote.querySelector('output').textContent = champ.value || champ.placeholder; hote.querySelector('output').classList.toggle('vide', !champ.value);
  }
  function ranger() { if (hote.hidden) return; hote.hidden = true; document.body.classList.remove('au-clavier'); }
  function ecrire(f) { if (!champ) return; const v = f(champ.value), n = champ.maxLength > 0 ? champ.maxLength : 60; if (v.length > n) { vibrer(30); return; } champ.value = v; champ.dispatchEvent(new Event('input', { bubbles: true })); montrer(); }
  hote.addEventListener('pointerdown', (ev) => {
    ev.preventDefault(); const b = ev.target.closest('button'); if (!b || !champ) return; vibrer(6); b.classList.add('presse'); setTimeout(() => b.classList.remove('presse'), 110);
    if (b.dataset.c) { const c = b.dataset.c; ecrire((v) => (c === ' ' && (!v || v.endsWith(' ')) ? v : v + (majuscule() ? c : c.toLowerCase()))); }
    else if (b.dataset.t === 'effacer') ecrire((v) => [...v].slice(0, -1).join('')); else if (b.dataset.t === 'ranger') { refus = true; ranger(); champ.blur(); } else { const c = champ; ranger(); c.blur(); valider(c); }
  });
  for (const n of ['mousedown', 'touchend', 'click']) hote.addEventListener(n, (ev) => { if (ev.cancelable) ev.preventDefault(); ev.stopPropagation(); });      // le champ garde la main
  document.addEventListener('focusin', (ev) => {
    const c = ev.target; if (!c.matches || !c.matches(TEXTE)) return; champ = c; refus = false; for (const m of minuteurs) clearTimeout(m); if (!doigt) return;
    try { if (app() && app().clavier) app().clavier(); } catch { /* vieille appli */ } minuteurs = [900, 1600].map((ms) => setTimeout(() => { if (champ === c && document.activeElement === c) montrer(); }, ms));
  });
  document.addEventListener('focusout', (ev) => { if (ev.target !== champ) return; for (const m of minuteurs) clearTimeout(m); champ = null; ranger(); setTimeout(() => { if (!champ) plein = haut(); }, 500); });
  // on touche encore le champ : c'est qu'on attend un clavier
  document.addEventListener('pointerdown', (ev) => { if (doigt && ev.target === champ && document.activeElement === champ) { refus = false; try { if (app() && app().clavier) app().clavier(); } catch { /* vieille appli */ } const c = champ; minuteurs.push(setTimeout(() => { if (champ === c) montrer(); }, 700)); } }, true);
  return { ranger, get la() { return !hote.hidden; } };
}
