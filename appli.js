// GUZ sur le téléphone : la collection, visible partout, et le chemin vers la partie en cours.
import { creerFond } from './fond.js';
import { lireCode } from './code.js';
const A = window.GuzAppli || null, $ = (i) => document.getElementById(i), PC = 'guz-dernier-pc';
const lire = (k) => { try { if (A) { const v = A.lire(k); if (v) return v; } } catch { /* vieille appli */ } try { return localStorage.getItem(k) || ''; } catch { return ''; } };
const ecrire = (k, v) => { try { if (A) A.ecrire(k, v); } catch { /* vieille appli */ } try { localStorage.setItem(k, v); } catch { /* stockage fermé */ } };
const json = (k, d) => { try { return JSON.parse(lire(k)) || d; } catch { return d; } }, vibrer = (n) => { try { navigator.vibrate(n); } catch { /* pas de vibreur */ } };
const el = (n, props = {}, ...enfants) => { const e = Object.assign(document.createElement(n), props); e.append(...enfants); return e; };
const calme = matchMedia('(prefers-reduced-motion: reduce)').matches, D = await (await fetch('donnees.json')).json(), ORDRE = ['gros', 'legendaire', 'epique', 'rare', 'commun'], UN = { gros: 'trop gros', legendaire: 'légendaire', epique: 'épique', rare: 'rare', commun: 'commun' };
let minuteur = 0; const toast = (t) => { $('toast').textContent = t; $('toast').classList.add('la'); clearTimeout(minuteur); minuteur = setTimeout(() => $('toast').classList.remove('la'), 3200); };

// ---------------------------------------------------------------- la collection
/** une collection emportée par un lien : #c=objet~jour~points~adversaires!… */
function recevoir() {
  const m = /[#&]c=([^&]+)/.exec(location.hash); if (!m) return 0; const connus = new Set(D.recompenses.map((r) => r.id)), T = json('guz-tresors', []), vus = new Set(T.map((t) => t.id + t.date.slice(0, 16))); let n = 0;
  for (const bout of m[1].split('!').slice(0, 400)) { const [id, quand, points, contre] = bout.split('~'), date = new Date(parseInt(quand, 36) * 60000); if (!connus.has(id) || !Number.isFinite(date.getTime()) || vus.has(id + date.toISOString().slice(0, 16))) continue; let noms = []; try { noms = decodeURIComponent(contre || '').split(',').filter(Boolean).slice(0, 7).map((x) => x.slice(0, 12)); } catch { /* lien abîmé */ } T.push({ id, date: date.toISOString(), score: Math.max(0, parseInt(points, 36) || 0), contre: noms }); n++; }
  const nom = /[#&]n=([^&]+)/.exec(location.hash), code = /[#&]p=([A-HJ-NP-Z2-9]{8})/.exec(location.hash); try { if (nom && !json('guz-profil', {}).nom) ecrire('guz-profil', JSON.stringify({ nom: decodeURIComponent(nom[1]).slice(0, 12) })); } catch { /* lien abîmé */ } if (code) ecrire('guz-code', code[1]);
  T.sort((a, b) => a.date.localeCompare(b.date)); if (n) ecrire('guz-tresors', JSON.stringify(T.slice(-400))); return n;
}
const recus = recevoir();
let T = json('guz-tresors', []); if (!Array.isArray(T)) T = []; T = T.filter((t) => t && t.id && t.date);
const profil = json('guz-profil', {}), gagnes = new Map(); for (const t of T) { if (!gagnes.has(t.id)) gagnes.set(t.id, []); gagnes.get(t.id).push(t); }
let vus = json('guz-vus', null); const premiere = !Array.isArray(vus); if (premiere) vus = [];
const liste = ORDRE.flatMap((k) => { const l = D.recompenses.filter((r) => r.rarete === k); return [...l.filter((r) => gagnes.has(r.id)), ...l.filter((r) => !gagnes.has(r.id))]; }), par = new Map(liste.map((r) => [r.id, r]));
const n = liste.filter((r) => gagnes.has(r.id)).length, neuf = (id) => gagnes.has(id) && !vus.includes(id) && !premiere, eli = (m) => (/^[aeiouyhéèêâîô]/i.test(m) ? 'd\'' : 'de ') + m;
let choisi = null, vitrine = null; const fond = creerFond($('fond'), { dossier: 'fond/', voile: false, verre: false });

function dresser() {
  $('titre').textContent = profil.nom ? 'La collection ' + eli(profil.nom) : 'Ma collection'; $('compte').textContent = `${n} sur ${liste.length}`; $('jauge').style.width = n / liste.length * 100 + '%'; $('jauge').hidden = !n;
  for (const k of ORDRE.filter((x) => liste.some((r) => r.rarete === x))) {
    const l = liste.filter((r) => r.rarete === k), cases = el('div', { className: 'cases' });
    for (const r of k === 'gros' ? l.filter((x, i) => gagnes.has(x.id) || i < 6) : l) {                       // les gros lots sont nombreux : ceux qu'on a, et quelques ombres
      const q = gagnes.has(r.id) ? gagnes.get(r.id).length : 0, b = el('button', { type: 'button', className: (q ? '' : 'manque') + (neuf(r.id) ? ' neuf' : '') }, el('img', { src: q ? `r/${r.id}.webp` : `o/${r.id}.webp`, alt: '', loading: 'lazy', decoding: 'async' }));
      b.dataset.id = r.id; b.setAttribute('aria-pressed', 'false'); b.setAttribute('aria-label', q ? r.nom : `Objet ${UN[k]} à gagner`); if (q > 1) b.append(el('em', { textContent: '×' + q })); cases.append(b);
    }
    const s = el('section', { className: 'rayon' }, el('h3', {}, el('i'), D.raretes[k].nom, el('small', { textContent: `${l.filter((r) => gagnes.has(r.id)).length} sur ${l.length}` })), cases); s.style.setProperty('--c', D.raretes[k].c); $('rayons').append(s);
  }
  const code = lire('guz-code'), p = $('pied'); if (code) p.append(el('p', {}, el('b', { textContent: code.slice(0, 4) + ' ' + code.slice(4) }), 'C\'est ton code de profil. Il retrouve ta collection sur un autre téléphone, pendant une partie.'));
  else p.append(el('p', { textContent: A ? 'Tu as déjà une collection sur un autre téléphone ? Rejoins une partie, ouvre « Ma collection » et tape ton code de profil.' : 'Pour ramener ici tes nouveaux objets, ouvre « Ma collection » pendant une partie et touche « Emporter ma collection ».' }));
}
const jour = (d) => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).replace(/^1 /, '1er ');
const noms = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' et ' + l[l.length - 1]);
function choisir(id, remonter) {
  const r = par.get(id); if (!r) return; const g = gagnes.get(id), k = D.raretes[r.rarete], estNeuf = neuf(id); choisi = id;
  $('scene').style.setProperty('--r', k.c); { const [a, b] = { gros: ['#FF4D6D', '#FFC93A'], legendaire: ['#FFA63A', '#FF6A45'], epique: ['#A45CFF', '#E04DFF'], rare: ['#3C9BFF', '#27C7E8'], commun: ['#9FB6E8', '#7C8CFF'] }[r.rarete] || ['#8A4DFF', '#3F7BFF']; fond.teindre(a, b); } $('rarete').textContent = k.nom; $('nom').textContent = g ? r.nom : 'À gagner';
  $('texte').textContent = g ? r.texte : r.saison ? 'On ne le trouve que pendant les fêtes.' : 'Gagne une partie pour tenter ta chance.';
  const t = g && g[g.length - 1]; $('histoire').textContent = t ? `Gagné le ${jour(t.date)}${t.contre && t.contre.length ? ' contre ' + noms(t.contre) : ''}${g.length > 1 ? `. Tu l'as ${g.length} fois.` : ''}` : '';
  const f = $('fiche'); f.classList.remove('neuve'); void f.offsetWidth; f.classList.add('neuve'); $('partager').hidden = !g;
  document.querySelectorAll('.cases button').forEach((b) => { const oui = b.dataset.id === id; b.setAttribute('aria-pressed', oui); if (oui) b.classList.remove('neuf'); });
  if (g && !vus.includes(id)) { vus.push(id); ecrire('guz-vus', JSON.stringify(vus)); }
  if (vitrine) vitrine.montrer(id, { teinte: k.c, manque: !g, legende: r.rarete === 'legendaire', neuf: estNeuf }).catch(() => aPlat(r, g)); else aPlat(r, g);
  if (remonter) scrollTo({ top: 0, behavior: calme ? 'auto' : 'smooth' });
}
function aPlat(r, g) { $('plat').hidden = false; $('plat').src = g ? `r/${r.id}.webp` : `o/${r.id}.webp`; $('toile').style.visibility = 'hidden'; }
/** les flèches passent d'un objet gagné à l'autre ; sans objet, elles montrent ce qu'il y a à gagner */
const voisin = (s) => { const l = n > 1 ? liste.filter((r) => gagnes.has(r.id)) : liste, i = l.findIndex((r) => r.id === choisi); choisir(l[(i < 0 ? 0 : i + s + l.length) % l.length].id); };

// ---------------------------------------------------------------- partager un objet
async function partager() {
  const r = par.get(choisi), k = D.raretes[r.rarete], L = 1080, H = 1350, c = el('canvas', { width: L, height: H }), x = c.getContext('2d'); await document.fonts.ready;
  let f = x.createLinearGradient(0, 0, 0, H); f.addColorStop(0, '#2f2760'); f.addColorStop(1, '#17142c'); x.fillStyle = f; x.fillRect(0, 0, L, H); f = x.createRadialGradient(L / 2, 520, 0, L / 2, 520, 660); f.addColorStop(0, k.c + 'b0'); f.addColorStop(1, k.c + '00'); x.fillStyle = f; x.fillRect(0, 0, L, H);
  if (vitrine && $('plat').hidden) x.drawImage(vitrine.photo(L, H, [196, 962]), 0, 0); else x.drawImage($('plat'), 190, 260, 700, 467);
  x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = '104px Bagel'; x.fillText('GUZ', L / 2, 146);
  let t = 68; do { x.font = `650 ${t}px Inter`; t -= 2; } while (x.measureText(r.nom).width > L - 120 && t > 34); x.fillText(r.nom, L / 2, 1132); x.font = '640 34px Inter'; const l = x.measureText(k.nom).width + 60; x.fillStyle = k.c; x.beginPath(); if (x.roundRect) x.roundRect(L / 2 - l / 2, 1000, l, 58, 29); else x.rect(L / 2 - l / 2, 1000, l, 58); x.fill(); x.fillStyle = '#17131f'; x.fillText(k.nom, L / 2, 1041);
  x.fillStyle = 'rgba(255,255,255,.76)'; x.font = '450 36px Inter'; x.fillText(`${profil.nom ? 'La collection ' + eli(profil.nom) : 'Ma collection'} : ${n} objet${n > 1 ? 's' : ''} sur ${liste.length}`, L / 2, 1206);
  const texte = `J'ai gagné « ${r.nom} » à GUZ !`; if (A && A.partager) { A.partager(c.toDataURL('image/png').split(',')[1], texte); return; }
  const b = await new Promise((ok) => c.toBlob(ok, 'image/png')), fichier = new File([b], 'GUZ-' + r.id + '.png', { type: 'image/png' });
  try { if (navigator.canShare && navigator.canShare({ files: [fichier] })) await navigator.share({ files: [fichier], text: texte }); else el('a', { href: URL.createObjectURL(b), download: fichier.name }).click(); } catch { /* partage annulé */ }
}

// ---------------------------------------------------------------- la partie en cours
let parties = [], cherche = false, tours = 0;
function pilule(etat, titre, detail) { const p = $('partie'); p.hidden = false; p.className = 'pilule ' + etat; $('partie-titre').textContent = titre; $('partie-detail').textContent = detail; }
function chercher() { if (!A || cherche || document.hidden) return; cherche = true; if (!parties.length) pilule('cherche', 'Je cherche la partie', 'Ouvre GUZ sur la télé'); A.chercher(); }
window.surTrouve = (l) => { parties = l; pilule('trouve', 'Rejoindre la partie', l.length > 1 ? `${l.length} PC trouvés` : 'sur ' + l[0].nom); if (!tours) vibrer(30); };
window.surFin = (nb) => { cherche = false; tours++; if (!nb) { parties = []; pilule('rien', 'Pas de partie en vue', 'Touche ici pour de l\'aide'); } const b = $('chercher-encore'); if (b) { b.disabled = false; b.textContent = nb ? 'Partie trouvée' : 'Chercher encore'; } setTimeout(chercher, nb ? 20000 : 9000); };
window.surErreur = () => toast('Cette adresse n\'est pas sur ton réseau.');
function feuille(titre, ...corps) { $('feuille-titre').textContent = titre; $('feuille-corps').replaceChildren(...corps); $('voile').hidden = false; }
const fermer = () => { $('voile').hidden = true; };
/** l'adresse du PC, depuis le code de la télé ou une adresse tapée en entier ; null si ce n'est ni l'un ni l'autre */
function adresseDe(texte) {
  const v = String(texte).trim().replace(/^https?:\/\//, '').replace(/,/g, '.').replace(/\/.*$/, ''); if (/^\d{1,3}(\.\d{1,3}){3}(:\d+)?$/.test(v)) return 'http://' + v + (v.includes(':') ? '' : ':3000'); return lireCode(v);
}
/** l'appli ouvre la partie elle-même ; un navigateur y va comme sur n'importe quelle page */
let enRoute = 0;
function aller(base) { ecrire(PC, base); if (A) { A.rejoindre(base); return; } clearTimeout(enRoute); enRoute = setTimeout(() => { if (!document.hidden) toast('Toujours rien ? Vérifie que ce téléphone est sur le même wifi que le PC du jeu.'); }, 6000); location.href = base + '/m'; }
/** le code affiché à la télé : six chiffres, regroupés pendant qu'on les tape */
function saisieCode() {
  const champ = el('input', { inputMode: 'decimal', placeholder: '482 913', autocomplete: 'off', id: 'code', maxLength: 26, className: 'code' }), valider = () => { const b = adresseDe(champ.value); if (b) { champ.blur(); aller(b); } else toast('Ce code n\'existe pas. Vérifie les chiffres sur la télé.'); };
  champ.addEventListener('input', () => { if (/[.:,]/.test(champ.value)) return; const c = champ.value.replace(/\D/g, '').slice(0, 10); champ.value = c.length > 6 ? c.replace(/(\d)(?=(\d{3})+$)/g, '$1 ') : c.replace(/^(\d{3})(\d)/, '$1 $2'); if (c.length === 6 && lireCode(c)) vibrer(20); });
  champ.addEventListener('keydown', (e) => { if (e.key === 'Enter') valider(); }); for (const n of ['focus', 'click']) champ.addEventListener(n, () => { try { if (A && A.clavier) A.clavier(); } catch { /* vieille appli */ } });
  return [el('label', { htmlFor: 'code', textContent: 'Le code affiché sur la télé' }), el('div', { className: 'adresse' }, champ, el('button', { type: 'button', textContent: 'Entrer', onclick: valider }))];
}
function aide() {
  const encore = el('button', { type: 'button', id: 'chercher-encore', className: 'bouton', textContent: 'Chercher encore', onclick() { encore.disabled = true; encore.textContent = 'Je cherche…'; cherche = false; chercher(); } });
  feuille('Trouver la partie', el('p', { textContent: 'Ouvre GUZ sur le PC branché à la télé, et mets ce téléphone sur le même wifi. L\'appli trouve la partie toute seule.' }), encore, ...saisieCode());
}
/** depuis un navigateur : pas de recherche possible, on passe par le code */
function entrer() { feuille('Rejoindre une partie', el('p', { textContent: 'Mets ce téléphone sur le même wifi que le PC du jeu, puis tape les six chiffres.' }), ...saisieCode()); setTimeout(() => { const c = $('code'); if (c) c.focus(); }, 60); }
$('partie').onclick = () => { vibrer(15); if (!A) entrer(); else if (parties.length === 1) A.rejoindre(parties[0].url); else if (parties.length) feuille('Quelle partie ?', ...parties.map((p) => el('button', { type: 'button', className: 'bouton pc', onclick: () => A.rejoindre(p.url) }, p.nom, el('small', { textContent: p.url.replace('http://', '') })))); else aide(); };
$('feuille-fermer').onclick = fermer; $('voile').onclick = (e) => { if (e.target === $('voile')) fermer(); };
/** le bouton retour du téléphone : vrai si la page s'en est servie */
window.surRetour = () => { if (!$('voile').hidden) { fermer(); return true; } if (scrollY > 40) { scrollTo({ top: 0, behavior: 'smooth' }); return true; } return false; };

// ---------------------------------------------------------------- c'est parti
// un lien d'invitation finit par le code de la partie : on y va tout droit
let partance = false; function suivreInvitation() { const m = /^#(\d{6}|\d{10})$/.exec(location.hash), b = m && lireCode(m[1]); if (!m) return; history.replaceState(null, '', location.pathname); if (b) { partance = true; feuille('Je t\'emmène à la partie', el('p', { textContent: 'Ce téléphone doit être sur le même wifi que le PC du jeu.' }), el('button', { type: 'button', className: 'bouton', textContent: 'Rejoindre la partie', onclick: () => aller(b) })); setTimeout(() => aller(b), 700); } else toast('Ce lien n\'est plus bon. Demande le code affiché sur la télé.'); }
suivreInvitation(); addEventListener('hashchange', suivreInvitation);
dresser();
$('rayons').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { vibrer(10); choisir(b.dataset.id, true); } });
$('avant').onclick = () => voisin(-1); $('apres').onclick = () => voisin(1); $('partager').onclick = () => { vibrer(10); partager().catch(() => toast('Le partage n\'a pas marché sur ce téléphone.')); };
if (!partance) try { const { creerVitrine } = await import('./vitrine.js'); vitrine = creerVitrine($('toile'), { calme, zone: () => [$('partager').offsetTop + 34, $('fiche').offsetTop - 6] }); } catch { vitrine = null; }
const eveil = () => { if (vitrine) vitrine.marche(!document.hidden && scrollY < $('scene').clientHeight * 0.86); }; addEventListener('scroll', eveil, { passive: true }); document.addEventListener('visibilitychange', () => { eveil(); chercher(); });
// on ouvre sur la nouveauté, sinon sur la plus belle pièce, sinon sur un objet légendaire à gagner
const dernier = T.length && neuf(T[T.length - 1].id) ? T[T.length - 1].id : null; choisir(dernier || liste[0].id); if (premiere && n) { vus = [...gagnes.keys()]; ecrire('guz-vus', JSON.stringify(vus)); } eveil();
if (recus) { toast(recus > 1 ? `${recus} objets ajoutés à ta collection.` : 'Un objet ajouté à ta collection.'); }
if (location.hash === '#injoignable') { toast('Le PC du jeu ne répond plus.'); }
if (A) chercher(); else pilule('libre', 'Rejoindre une partie', 'avec le code de la télé');
if (!A && 'serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
window.appliPrete = true;
