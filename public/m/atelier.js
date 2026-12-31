// GUZ — l'atelier : créer son propre personnage sur le téléphone.
import { CATALOGUE as C, vierge, hasard, dessinerMotif } from '/commun/createur.js';
import { ic, nu } from '/commun/icones.js';
import { html } from '/commun/dom.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s).replace(/ ([?!:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ONGLETS = [['corps', 'silhouette', 'Corps', 'corps'], ['visage', 'visage', 'Visage', 'visage'], ['cheveux', 'coiffure', 'Cheveux', 'tete'], ['maq', 'maquillage', 'Maquillage', 'visage'], ['tenue', 'habits', 'Tenue', 'corps'], ['dessin', 'crayon', 'T-shirt', 'buste'], ['bonus', 'lunettes', 'Accessoires', 'chapeau'], ['caractere', 'caractere', 'Caractère', 'scene']];
const V = '/atelier/vignettes/';
// ce que la caméra va regarder quand on change quelque chose
const OU = { sexe: 'corps', visage: 'visage', yeux: 'yeux', sourcils: 'yeux', cils: 'yeux', cheveux: 'tete', cCheveux: 'tete', barbe: 'visage', maq: 'visage', tenue: 'corps', c1: 'buste', motif: 'buste', cMotif: 'buste', c2: 'jambes', chaussures: 'pieds', c3: 'pieds', texte: 'buste', cTexte: 'buste', dessin: 'buste', dessinV: 'buste', chapeau: 'chapeau', cChapeau: 'chapeau', lunettes: 'visage', bijou: 'oreille', compagnon: 'scene', objets: 'scene', comme: 'scene' };
const OU_CURSEUR = { cou: 'buste', epaules: 'buste', age: 'visage', tete: 'tete', machoire: 'visage', menton: 'visage', joues: 'visage', yeux: 'yeux', ecart: 'yeux', regard: 'yeux', nez: 'visage', nezlarge: 'visage', nezpointe: 'profil', bouche: 'bouche', levres: 'bouche', oreilles: 'oreille', decolle: 'tete' };

export function creerAtelier({ hote, D, surChange, surVue, lireDessin }) {
  let c = null, onglet = 'corps', dessin = null, sale = false, vueLa = '';
  const regarder = (v) => { if (v && v !== vueLa) surVue(vueLa = v); }, maj = (p, redessine = true) => { for (const k of Object.keys(p)) regarder(OU[k]); Object.assign(c, p); sale = true; if (redessine) panneau(); surChange(c); };
  hote.innerHTML = `<nav class="onglets" role="tablist" aria-label="Réglages">${ONGLETS.map(([k, i, n]) => `<button role="tab" data-o="${k}">${nu(i)}<span>${n}</span></button>`).join('')}</nav><div class="panneau" role="tabpanel"></div>`;
  const P = $('.panneau', hote);

  // ---------- briques
  const titre = (t, note = '') => `<h3>${t}${note ? `<small>${note}</small>` : ''}</h3>`;
  const couleurs = (k, l = C.couleurs) => `<div class="nuancier" data-k="${k}" data-cle="${k}">${l.map((x) => `<button style="background:${x}" data-v="${x}" aria-pressed="${String(c[k]).toLowerCase() === x.toLowerCase()}" aria-label="Couleur ${x}"></button>`).join('')}<label class="libre" style="--c:${esc(c[k])}" aria-label="Autre couleur"><input type="color" value="${esc(c[k])}"></label></div>`;
  const grille = (k, l, dossier, classe = '') => `<div class="grille ${classe}" data-k="${k}" data-cle="${k}">${l.map((x) => `<button data-v="${x.id}" aria-pressed="${c[k] === x.id}"><img src="${V}${dossier}_${x.id}.webp" alt="" loading="lazy" decoding="async"><span>${esc(x.nom)}</span></button>`).join('')}</div>`;
  const puces = (k, l) => `<div class="puces" data-k="${k}" data-cle="${k}">${l.map((x) => `<button data-v="${x.id}" aria-pressed="${c[k] === x.id}">${esc(x.nom)}</button>`).join('')}</div>`;
  const curseurs = (o) => C.curseurs.filter((g) => g.onglet === o).map((g) => titre(g.titre) + g.l.map((x) => { const v = c.c[x.id] || 0, m = x.id === 'age' ? 0 : -100; return `<label class="curseur"><span>${esc(x.nom)}</span><input type="range" min="${m}" max="100" value="${v}" data-c="${x.id}" style="--v:${(v - m) / (100 - m) * 100}%;--z:${(0 - m) / (100 - m) * 100}%"><small><i>${esc(x.moins)}</i><i>${esc(x.plus)}</i></small></label>`; }).join('')).join('');

  const VUES = {
    corps: () => titre('Base') + puces('sexe', [{ id: 'f', nom: 'Féminine' }, { id: 'h', nom: 'Masculine' }]) + titre('Peau') + `<div class="nuancier teints" data-k="peau">${C.pastilles.map((x, i) => `<button style="background:${x}" data-i="${i}" aria-pressed="${c.peau === i}" aria-label="Teint ${i + 1}"></button>`).join('')}</div>` + curseurs('corps'),
    visage: () => titre('Type de visage') + `<div class="grille" data-k="visage">${C.visages.map((_, i) => `<button data-i="${i}" aria-pressed="${c.visage === i}"><img src="${V}visages_${i}.webp" alt=""><span>Visage ${i + 1}</span></button>`).join('')}</div>` + titre('Couleur des yeux') + `<div class="nuancier iris" data-k="yeux">${C.yeux.map((x) => `<button data-v="${x.id}" aria-pressed="${c.yeux === x.id}" aria-label="${esc(x.nom)}" style="background-image:url(/atelier/oeil_${x.id}.webp)"></button>`).join('')}</div>` + curseurs('visage') + titre('Sourcils et cils') + puces('sourcils', C.sourcils) + puces('cils', C.cils.map((x) => ({ id: x.id, nom: 'Cils ' + x.nom.toLowerCase() }))),
    cheveux: () => titre('Coupe') + grille('cheveux', C.cheveux, 'cheveux') + titre('Couleur', 'cheveux, sourcils et barbe') + couleurs('cCheveux', C.couleursCheveux) + titre('Barbe et moustache') + grille('barbe', C.barbes, 'barbes'),
    maq: () => titre('Maquillage') + grille('maq', C.maquillages, 'maquillages'),
    tenue: () => { const t = C.tenues.find((x) => x.id === c.tenue); return titre('Tenue') + grille('tenue', C.tenues, 'tenues', 'haute') + titre(t.bas ? 'Haut' : 'Couleur') + couleurs('c1') + titre('Motif') + `<div class="grille motifs" data-k="motif">${C.motifs.map((x) => `<button data-v="${x.id}" aria-pressed="${c.motif === x.id}"><canvas width="96" height="96" data-m="${x.id}"></canvas><span>${esc(x.nom)}</span></button>`).join('')}</div>` + (c.motif !== 'uni' ? titre('Couleur du motif') + couleurs('cMotif') : '') + (t.bas ? titre('Bas') + couleurs('c2') : '') + titre('Chaussures') + puces('chaussures', C.chaussures) + couleurs('c3'); },
    dessin: () => titre('Écris dessus') + `<input class="champ" type="text" maxlength="18" data-t="texte" value="${esc(c.texte)}" placeholder="Ex. : 100 % RACLETTE" autocomplete="off" enterkeyhint="done">` + couleurs('cTexte') + titre('Ou dessine avec le doigt') + `<div class="ardoise"><canvas width="384" height="384"></canvas><div class="stylos"><div class="nuancier" data-stylo>${['#FFFFFF', '#17110E', '#E8483B', '#FFC22E', '#2F9A57', '#2C6BE8', '#FF5E8A', '#7A3DF0'].map((x) => `<button style="background:${x}" data-v="${x}" aria-label="Crayon ${x}"></button>`).join('')}</div><div class="puces" data-taille><button data-v="8">Fin</button><button data-v="18">Moyen</button><button data-v="38">Gros</button></div><div class="puces"><button data-b="gomme">${nu('gomme')} Gomme</button><button data-b="annuler">${nu('chance')} Annuler</button><button data-b="effacer">${nu('poubelle')} Tout effacer</button></div></div></div>`,
    bonus: () => { const h = C.chapeaux.find((x) => x.id === c.chapeau); return titre('Sur la tête') + grille('chapeau', C.chapeaux, 'chapeaux') + (h && h.teinte ? couleurs('cChapeau') : '') + titre('Lunettes') + grille('lunettes', C.lunettes, 'lunettes') + titre('Boucles d\'oreilles') + puces('bijou', C.bijoux) + titre('Compagnon') + puces('compagnon', C.compagnons); },
    caractere: () => titre('Son nom') + `<div class="avec-de"><input class="champ" type="text" maxlength="22" data-t="nom" value="${esc(c.nom)}" placeholder="Ex. : Capitaine Raclette" autocomplete="off" enterkeyhint="done"><button class="de" data-b="nom" aria-label="Un nom au hasard">${nu('banco')}</button></div>` + titre('Son cri de guerre', 'affiché à la télé quand il buzze') + `<input class="champ" type="text" maxlength="60" data-t="cri" value="${esc(c.cri)}" placeholder="Ex. : Ça sent le fromage !" autocomplete="off" enterkeyhint="done">` + titre('Il se comporte comme…', 'ses gestes et ses mimiques') + `<div class="portraits comme" data-k="comme">${D.persos.map((x) => `<button data-v="${x.id}" aria-pressed="${c.comme === x.id}" aria-checked="${c.comme === x.id}" aria-label="${esc(x.nom)}"><img src="/visuels/persos/${x.id}_tete.webp" alt="" loading="lazy"></button>`).join('')}</div><p class="note-comme">${esc(D.persos.find((x) => x.id === c.comme).nom)}. ${esc(D.persos.find((x) => x.id === c.comme).trait)}</p><button class="bascule" data-b="objets" role="switch" aria-checked="${!!c.objets}"><span>Avec ses objets dans les mains</span><i></i></button>` + titre('Son atout', 'une fois par partie') + `<div class="atouts" data-k="atout">${Object.entries(D.atouts).map(([k, a]) => `<button data-v="${k}" aria-pressed="${c.atout === k}">${ic(a.emoji)}<span><b>${esc(a.nom)}</b><small>${esc(a.desc)}</small></span></button>`).join('')}</div>` + `<button class="bouton discret choisir-buzzer" data-a="buzzers">Choisir mon buzzer</button>`,
  };
  let motifsLa = '';
  function panneau() {                                    // on ne touche que ce qui a changé : les vignettes ne clignotent plus, les listes gardent leur place
    html(P, VUES[onglet]()); for (const i of P.querySelectorAll('input')) { const v = i.getAttribute('value'); if (i !== document.activeElement && i.value !== v) i.value = v; }
    for (const e of P.querySelectorAll('.grille, .portraits')) if (!e._vu) { e._vu = true; const v = e.querySelector('[aria-pressed="true"]'); if (v && v.offsetLeft > e.clientWidth - 60) e.scrollLeft = v.offsetLeft - e.clientWidth / 2 + 30; }
    if (onglet === 'tenue' && motifsLa !== c.c1 + c.cMotif) { motifsLa = c.c1 + c.cMotif; P.querySelectorAll('canvas[data-m]').forEach((k) => { const x = k.getContext('2d'); x.fillStyle = c.c1; x.fillRect(0, 0, 96, 96); if (k.dataset.m !== 'uni') x.drawImage(dessinerMotif(k.dataset.m, c.cMotif, 128), 0, 0, 128, 128); }); }
    if (onglet === 'dessin') brancherArdoise();
  }
  function choisirOnglet(o) {
    onglet = o; hote.querySelectorAll('[data-o]').forEach((b) => b.setAttribute('aria-selected', b.dataset.o === o)); const b = hote.querySelector(`[data-o="${o}"]`), n = b.parentElement; n.scrollTo({ left: b.offsetLeft - n.clientWidth / 2 + b.offsetWidth / 2, behavior: 'smooth' });
    P.replaceChildren(); P._h = null; motifsLa = ''; P.scrollTop = 0; panneau(); surVue(vueLa = ONGLETS.find((x) => x[0] === o)[3]);
  }

  // ---------- dessin au doigt
  const plume = { c: '#FFFFFF', t: 18, gomme: false }, pile = [];
  function brancherArdoise() {
    const k = $('.ardoise canvas', P), x = k.getContext('2d'); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, 384, 384); if (dessin) x.drawImage(dessin, 0, 0, 384, 384);
    const etat = () => { P.querySelectorAll('[data-stylo] button').forEach((b) => b.setAttribute('aria-pressed', !plume.gomme && b.dataset.v === plume.c)); P.querySelectorAll('[data-taille] button').forEach((b) => b.setAttribute('aria-pressed', Number(b.dataset.v) === plume.t)); $('[data-b="gomme"]', P).setAttribute('aria-pressed', plume.gomme); }; etat();
    const garder = () => { const o = document.createElement('canvas'); o.width = o.height = 384; o.getContext('2d').drawImage(k, 0, 0); return o; };
    const plein = (o) => { const d = o.getContext('2d').getImageData(0, 0, 384, 384).data; for (let i = 3; i < d.length; i += 40) if (d[i] > 20) return true; return false; };
    const valider = () => { const o = garder(); dessin = plein(o) ? o : null; maj({ dessin: !!dessin, dessinV: (c.dessinV || 0) + 1 }, false); };
    let p = null, r = null; const pt = (e) => { if (!r) r = k.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 384, (e.clientY - r.top) / r.height * 384]; };
    const trait = (a, b) => { x.globalCompositeOperation = plume.gomme ? 'destination-out' : 'source-over'; x.strokeStyle = plume.c; x.lineWidth = plume.t; x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.moveTo(...a); x.lineTo(b[0] + 0.01, b[1]); x.stroke(); };
    k.onpointerdown = (e) => { e.preventDefault(); r = null; k.setPointerCapture(e.pointerId); pile.push(garder()); if (pile.length > 12) pile.shift(); p = pt(e); trait(p, p); };
    k.onpointermove = (e) => { if (!p) return; for (const q of e.getCoalescedEvents ? e.getCoalescedEvents() : [e]) { const n = pt(q); trait(p, n); p = n; } };
    k.onpointerup = k.onpointercancel = () => { if (p) { p = null; valider(); } };
    $('.stylos', P).onclick = (e) => { const b = e.target.closest('button'); if (!b) return; e.stopPropagation(); if (b.closest('[data-stylo]')) { plume.c = b.dataset.v; plume.gomme = false; } else if (b.closest('[data-taille]')) plume.t = Number(b.dataset.v); else if (b.dataset.b === 'gomme') plume.gomme = !plume.gomme; else if (b.dataset.b === 'annuler' || b.dataset.b === 'effacer') { const o = b.dataset.b === 'annuler' ? pile.pop() : null; if (b.dataset.b === 'effacer') pile.push(garder()); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, 384, 384); if (o) x.drawImage(o, 0, 0); valider(); } etat(); };
  }

  // ---------- gestes
  hote.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.o) return choisirOnglet(b.dataset.o);
    if (b.dataset.b === 'objets') return maj({ objets: !c.objets });
    if (b.dataset.b === 'nom') { const n = C.noms.map((l) => l[Math.floor(Math.random() * l.length)]).join(' '); return maj({ nom: n }); }
    const g = b.closest('[data-k]'); if (!g) return; const k = g.dataset.k;
    if (b.dataset.i != null) return maj({ [k]: Number(b.dataset.i) });
    if (k === 'sexe' && c.sexe !== b.dataset.v) return maj({ sexe: b.dataset.v, cils: b.dataset.v === 'f' ? 'cilslongs' : 'cils' });
    maj({ [k]: b.dataset.v });
  });
  hote.addEventListener('input', (e) => {
    const i = e.target;
    if (i.dataset.c) { let v = Number(i.value); if (Math.abs(v) < 6 && i.dataset.c !== 'age') v = 0; const m = Number(i.min); i.style.setProperty('--v', (i.value - m) / (100 - m) * 100 + '%'); const n = Object.assign({}, c.c); if (v) n[i.dataset.c] = v; else delete n[i.dataset.c]; regarder(OU_CURSEUR[i.dataset.c] || 'corps'); maj({ c: n }, false); } else if (i.dataset.t) maj({ [i.dataset.t]: i.value }, false); else if (i.type === 'color') { const g = i.closest('[data-k]'); i.parentElement.style.setProperty('--c', i.value); g.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', false)); maj({ [g.dataset.k]: i.value }, false); }
  });
  hote.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.dataset.t) e.target.blur(); });

  return {
    ouvrir(cr, im) { c = JSON.parse(JSON.stringify(cr || Object.assign(vierge(Math.random() < 0.5 ? 'h' : 'f'), { nom: C.noms.map((l) => l[Math.floor(Math.random() * l.length)]).join(' ') }))); dessin = im || null; c.dessin = !!dessin; pile.length = 0; sale = false; choisirOnglet('corps'); return c; },
    hasard() { vueLa = ''; const n = hasard(D); dessin = null; c = Object.assign(n, { dessinV: (c.dessinV || 0) + 1 }); panneau(); surChange(c); return c; },
    get creation() { return c; }, get dessin() { return dessin; }, get modifie() { return sale; }, onglet: choisirOnglet,
    imageDessin: async () => { if (!dessin) throw new Error('aucun'); return dessin; }, dessinURL: () => (dessin ? dessin.toDataURL('image/png') : null), lireDessin,
  };
}
