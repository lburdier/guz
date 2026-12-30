// GUZ — mise à jour douce de la page : on ne touche que ce qui a changé, pour que les animations et les transitions aillent au bout.
const memeNoeud = (a, b) => a.nodeType === b.nodeType && a.nodeName === b.nodeName && (a.nodeType !== 1 || ((a.dataset.cle || '') === (b.dataset.cle || '') && a.classList[0] === b.classList[0]));
function rapprocher(a, b) {
  if (a.nodeType !== 1) { if (a.data !== b.data) a.data = b.data; return; }
  for (const t of b.attributes) if (a.getAttribute(t.name) !== t.value) a.setAttribute(t.name, t.value);
  for (const t of [...a.attributes]) if (t.name !== 'style' && !b.hasAttribute(t.name)) a.removeAttribute(t.name);
  if (a.namespaceURI === 'http://www.w3.org/2000/svg') { if (a.innerHTML !== b.innerHTML) a.innerHTML = b.innerHTML; return; }
  fusionner(a, b);
}
export function fusionner(a, b) {
  const N = [...b.childNodes]; let i = 0;
  for (const n of N) { const v = a.childNodes[i]; if (!v) a.appendChild(n); else if (memeNoeud(v, n)) rapprocher(v, n); else a.replaceChild(n, v); i++; }
  while (a.childNodes.length > N.length) a.lastChild.remove();
}
export function html(el, h) { if (el._h === h) return; el._h = h; const t = document.createElement('template'); t.innerHTML = h; fusionner(el, t.content); }
/** un nombre qui défile jusqu'à sa valeur */
export function compter(el, de, a, ms, ecrire) {
  const t0 = performance.now(), n = (el._compte = (el._compte || 0) + 1), f = (t) => { if (el._compte !== n || !el.isConnected) return; const k = Math.max(0, Math.min(1, (t - t0) / ms)); el.textContent = ecrire(Math.round(de + (a - de) * (1 - (1 - k) ** 3))); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f);
}
export const calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
