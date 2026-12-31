// GUZ — sur le téléphone : la collection de récompenses, le choix du buzzer, l'appli.
import { ic, nu } from '/commun/icones.js';
import { dessinBuzzer, unBuzzer } from '/commun/buzzers.js';
const esc = (s) => String(s).replace(/ ([?!:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ORDRE = ['gros', 'legendaire', 'epique', 'rare', 'commun'];

export function creerCoffre({ D, info = {}, mem, act, toast, monBuzzer, choisirBuzzer, jouer }) {
  const hote = document.createElement('div'); hote.id = 'coffre'; hote.hidden = true; document.body.appendChild(hote);
  let vit = null, tresors = [], code = mem.lire('guz-code') || null, ongletBuzzer = false;
  try { tresors = JSON.parse(mem.lire('guz-tresors')) || []; } catch { tresors = []; } if (!Array.isArray(tresors)) tresors = [];
  const jouerBuzzer = (id) => jouer(id);
  const garder = (p) => { if (!p) return; code = p.code; const vus = new Set(tresors.map((t) => t.id + t.date)); for (const t of p.tresors) if (!vus.has(t.id + t.date)) tresors.push(t); tresors.sort((a, b) => a.date.localeCompare(b.date)); mem.ecrire('guz-code', code); mem.ecrire('guz-tresors', JSON.stringify(tresors.slice(-400)));
    if (p.nom) { let q = {}; try { q = JSON.parse(mem.lire('guz-profil')) || {}; } catch { q = {}; } if (!q.nom) { q.nom = p.nom; mem.ecrire('guz-profil', JSON.stringify(q)); } } };
  const ajouter = (t) => { if (t && !tresors.some((x) => x.id === t.id && x.date === t.date)) garder({ code: code || '', tresors: [t] }); };
  const combien = () => new Set(tresors.map((t) => t.id)).size;
  const appli = () => !!window.GuzAppli || matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  /** l'appli installée est plus ancienne que celle livrée avec le jeu */
  const vieille = () => { try { return !!window.GuzAppli && parseFloat(window.GuzAppli.version()) < parseFloat(info.appli || '0'); } catch { return false; } };
  const lienAppli = () => { if (!appli()) return '<a class="lien-appli" href="/appli">Installer l\'appli GUZ sur ce téléphone</a>'; if (!vieille()) return ''; return parseFloat(window.GuzAppli.version()) >= 2 ? '<a class="lien-appli" href="/appli/GUZ.apk">Mettre à jour l\'appli GUZ</a>' : '<p class="lien-appli">Une nouvelle appli GUZ est sortie. Scanne le code de la télé avec l\'appareil photo pour l\'installer.</p>'; };
  /** toute la collection dans un lien, pour le site qui l'affiche sans le PC (iPhone) */
  const emporter = () => { let nom = ''; try { nom = (JSON.parse(mem.lire('guz-profil')) || {}).nom || ''; } catch { nom = ''; } return info.site + '#n=' + encodeURIComponent(nom) + (code ? '&p=' + code : '') + '&c=' + tresors.map((t) => [t.id, Math.floor(Date.parse(t.date) / 60000).toString(36), (t.score || 0).toString(36), encodeURIComponent((t.contre || []).join(','))].join('~')).join('!'); };
  async function proposerSite() { if (appli() && window.GuzAppli || !info.site || !tresors.length) return; try { const r = await fetch(info.site + 'donnees.json', { cache: 'no-store' }); if (!r.ok) return; } catch { return; } const z = hote.querySelector('.emporter'); if (z) z.innerHTML = `<a class="bouton" href="${emporter()}">Emporter ma collection</a><p>Elle s'ouvre partout, même loin du PC du jeu. Sur iPhone, touche ensuite Partager, puis « Sur l'écran d'accueil ».</p>`; }
  function fermer() { hote.hidden = true; if (vit) { vit.arreter(); vit.rendu.dispose(); vit.rendu.forceContextLoss(); vit = null; } hote.replaceChildren(); document.body.classList.remove('coffre-ouvert'); }
  function ouvrir() {
    const n = combien(), total = D.recompenses.length, qte = new Map(); for (const t of tresors) qte.set(t.id, (qte.get(t.id) || 0) + 1);
    hote.innerHTML = `<header><button class="rond-verre" data-c="fermer" aria-label="Fermer">${nu('gauche')}</button><div><h1>Ma collection</h1><p>${n ? `${n} objet${n > 1 ? 's' : ''} sur ${total}` : 'Gagne une partie pour ouvrir ton premier cadeau.'}</p></div></header>
      <div class="jauge-coll"><i style="width:${n / total * 100}%"></i></div>
      ${ORDRE.filter((r) => D.recompenses.some((x) => x.rarete === r)).map((r) => `<section><h2 style="--r:${D.raretes[r].c}"><i></i>${D.raretes[r].nom}<small>${D.recompenses.filter((x) => x.rarete === r && qte.has(x.id)).length} sur ${D.recompenses.filter((x) => x.rarete === r).length}</small></h2><div class="objets">${D.recompenses.filter((x) => x.rarete === r).sort((a, b) => (qte.has(b.id) ? 1 : 0) - (qte.has(a.id) ? 1 : 0)).filter((x, i) => r !== 'gros' || qte.has(x.id) || i < 6).map((x) => { const q = qte.get(x.id); return `<button class="${q ? '' : 'manque'}" data-c="voir" data-id="${x.id}" aria-label="${q ? esc(x.nom) : 'Objet à gagner'}"><img src="/visuels/${q ? 'r' : 'o'}/${x.id}.webp" alt="" loading="lazy">${q > 1 ? `<em>×${q}</em>` : ''}</button>`; }).join('')}</div></section>`).join('')}
      <section class="profil-code"><h2><i></i>Ton code de profil</h2><p class="code">${code ? code.slice(0, 4) + ' ' + code.slice(4) : '—'}</p><p>Garde-le : il retrouve ta collection sur un autre téléphone.</p><button class="bouton discret" data-c="restaurer">J'ai déjà un code</button>${appli() ? '' : '<a class="bouton" href="/appli">Installer l\'appli GUZ</a>'}<div class="emporter"></div></section>`; proposerSite();
    hote.hidden = false; hote.scrollTop = 0; document.body.classList.add('coffre-ouvert');
  }
  async function voir(id) {
    const x = D.recompenses.find((r) => r.id === id), L = tresors.filter((t) => t.id === id), t = L[L.length - 1]; if (!t) { toast('Pas encore gagné. Il est peut-être dans la prochaine boîte.'); return; }
    const d = document.createElement('div'); d.className = 'vitrine'; d.style.setProperty('--r', D.raretes[x.rarete].c);
    d.innerHTML = `<button class="rond-verre" data-c="retour" aria-label="Retour">${nu('gauche')}</button><canvas></canvas><div class="fiche-objet"><span class="rarete">${D.raretes[x.rarete].nom}</span><h1>${esc(x.nom)}</h1><p>${esc(x.texte)}</p><small>Gagné le ${new Date(t.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}${t.contre && t.contre.length ? ' contre ' + esc(t.contre.join(', ')) : ''}, avec ${t.score} points.${x.par ? `<br>Modèle 3D : ${esc(x.par)}, ${esc(x.lic)}` : ''}</small></div>`;
    hote.appendChild(d); const { vitrine } = await import('/commun/tresor.js'); if (!d.isConnected) return; if (vit) { vit.arreter(); vit.rendu.dispose(); vit.rendu.forceContextLoss(); } vit = vitrine(d.querySelector('canvas')); vit.montrer(id);
  }
  hote.addEventListener('click', async (ev) => {
    const el = ev.target.closest('[data-c]'); if (!el) return; const c = el.dataset.c;
    if (c === 'fermer') fermer(); if (c === 'voir') voir(el.dataset.id); if (c === 'retour') { if (vit) { vit.arreter(); vit.rendu.dispose(); vit.rendu.forceContextLoss(); vit = null; } el.closest('.vitrine').remove(); }
    if (c === 'restaurer') { el.outerHTML = '<label class="ligne"><span>Code</span><input id="code-profil" class="champ" maxlength="9" autocomplete="off" autocapitalize="characters" placeholder="ABCD 2345"></label><button class="bouton" data-c="valider">Retrouver ma collection</button>'; document.querySelector('#code-profil').focus(); }
    if (c === 'valider') { const v = document.querySelector('#code-profil').value.toUpperCase().replace(/[^A-Z0-9]/g, ''), r = await act('profilJoueur', { code: v, restaurer: true }); if (r.ok) { garder(r.profil); toast('Collection retrouvée.'); ouvrir(); } }
  });
  // ---- choix du buzzer
  const carrousel = (id, note = '') => { const b = unBuzzer(D, id); return `<div class="choix-buzzer"><button class="rond-verre" data-a="buzzer-prec" aria-label="Buzzer précédent">${nu('gauche')}</button><button class="nom-buzzer" data-a="buzzers"><b>${esc(b.nom)}</b><small>${note || 'Voir tous les buzzers'}</small></button><button class="rond-verre droite" data-a="buzzer-suiv" aria-label="Buzzer suivant">${nu('droite')}</button></div>`; };
  function grille(feuille) { const m = monBuzzer(); feuille.innerHTML = `<div class="carte grande"><h2>Ton buzzer</h2><p>Touche pour l'entendre. Il résonnera sur la télé à chaque fois que tu buzzes.</p><div class="grille-buzzers">${D.buzzers.map((b) => `<button data-a="buzzer" data-id="${b.id}" aria-pressed="${b.id === m}">${dessinBuzzer(b)}<span>${esc(b.nom)}</span></button>`).join('')}</div><button class="bouton" data-a="fermer">C'est le bon</button></div>`; feuille.hidden = false; }
  const voisin = (s) => { const i = D.buzzers.findIndex((b) => b.id === monBuzzer()); return D.buzzers[(i + s + D.buzzers.length) % D.buzzers.length].id; };
  return { ouvrir, fermer, garder, ajouter, combien, jouerBuzzer, carrousel, grille, voisin, appli, lienAppli, emporter, get code() { return code; }, get tresors() { return tresors; }, voir, _: { ongletBuzzer, choisirBuzzer } };
}
