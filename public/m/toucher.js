// GUZ — le toucher : un appui compte dès que le doigt se pose. Il compte encore si le doigt glisse un peu, s'il reste, ou si un autre doigt traîne au bord de l'écran.
// Les touches du jeu (`direct`) partent à la pose du doigt ; les autres attendent qu'il se lève, pour ne pas gêner le défilement de la page.
const GLISSE = 36;                                        // en dessous de cette distance, un doigt qui bouge reste un appui

export function creerToucher({ agir, direct, onde = () => {} }) {
  const appuis = new Map(), poses = new Set(); let mange = null, avaler = false, defile = -1e9;
  const touche = (n) => (n && n.closest ? n.closest('[data-a]') : null), libre = (el) => el.isConnected && !el.disabled;
  addEventListener('scroll', () => { defile = performance.now(); }, { capture: true, passive: true });
  document.addEventListener('pointerdown', (ev) => {
    if (ev.pointerType === 'touch') { poses.add(ev.pointerId); if (poses.size > 1) for (const a of appuis.values()) a.seul = false; }
    const el = touche(ev.target); if (!el || ev.button > 0 || !libre(el)) return;
    // un doigt qui arrête une page en train de défiler ne veut rien dire d'autre
    const a = { el, x: ev.clientX, y: ev.clientY, seul: poses.size < 2, fait: false, fin: null, arret: performance.now() - defile < 80 }; appuis.set(ev.pointerId, a); el.classList.add('presse'); onde(el, ev);
    if (direct(el)) { a.fait = true; agir(el, a); }
  }, { capture: true, passive: true });
  const finir = (ev, compte) => {
    poses.delete(ev.pointerId); const a = appuis.get(ev.pointerId); if (!a) return; appuis.delete(ev.pointerId); a.el.classList.remove('presse'); if (a.fin) a.fin(); if (!compte) return;
    if (!a.fait) {                                        // l'appui net, le navigateur s'en charge (« click ») ; les autres, il les oublie : nous, non
      const d = Math.hypot(ev.clientX - a.x, ev.clientY - a.y); if (ev.pointerType !== 'touch' || a.arret || (a.seul && d < 9) || d > GLISSE || !libre(a.el)) return;
      if (touche(document.elementFromPoint(ev.clientX, ev.clientY)) !== a.el) return; agir(a.el, a);
    }
    mange = { id: ev.pointerId, t: performance.now() }; avaler = ev.pointerType === 'touch';
  };
  document.addEventListener('pointerup', (ev) => finir(ev, true), { capture: true, passive: true }); document.addEventListener('pointercancel', (ev) => finir(ev, false), { capture: true, passive: true });
  // l'action est déjà partie : le « click » que le navigateur enverrait ensuite tomberait sur l'écran suivant
  document.addEventListener('touchend', (ev) => { if (avaler) { avaler = false; if (ev.cancelable) ev.preventDefault(); } }, { capture: true, passive: false });
  document.addEventListener('click', (ev) => { if (ev.detail && mange && performance.now() - mange.t < 400 && (ev.pointerId == null || ev.pointerId === mange.id)) { mange = null; ev.preventDefault(); ev.stopImmediatePropagation(); } }, true);
  document.addEventListener('click', (ev) => { const el = touche(ev.target); if (el && libre(el)) agir(el, null); });
  // un appui long n'ouvre pas le menu des images, et rien ne se laisse traîner
  document.addEventListener('contextmenu', (ev) => { if (!(ev.target.closest && ev.target.closest('input, textarea'))) ev.preventDefault(); }); document.addEventListener('dragstart', (ev) => ev.preventDefault());
}

/** une onde part du doigt ; deux animations jumelles se relaient, pour repartir sans recalculer la page */
export function onde(el, ev) {
  if (!el.matches('.rep, .bouton, .jeton, .atout, .bascule') || el.getAttribute('aria-disabled') === 'true') return; const r = el.getBoundingClientRect(); el.style.setProperty('--px', (ev.clientX - r.left).toFixed(0) + 'px'); el.style.setProperty('--py', (ev.clientY - r.top).toFixed(0) + 'px');
  const [va, vient] = el.classList.contains('onde') ? ['onde', 'onde-b'] : ['onde-b', 'onde']; el.classList.remove(va); el.classList.add(vient);
}
