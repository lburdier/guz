// GUZ sur une Android TV : trouve le PC tout seul, puis montre son image. Si la box ne laisse pas chercher, on tape le code affiché par le jeu.
import { creerFond } from './fond.js';
import { lireCode } from './code.js';
const A = window.GuzAppli || null, $ = (i) => document.getElementById(i), RANGEE = 5, el = (t, fn) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.onclick = fn; return b; };
if (!A || !A.regarder) location.replace('./'); creerFond($('fond'), { dossier: 'fond/', voile: false, verre: false }).teindre('#8A4DFF', '#3F7BFF');
let boutons = [], ou = 0, code = '', mode = 'cherche', essais = 0;
const dire = (t, d = '') => { $('etat').textContent = t; $('detail').textContent = d; document.body.classList.toggle('cherche', mode === 'cherche'); };
const viser = (i) => { ou = Math.max(0, Math.min(boutons.length - 1, i)); boutons.forEach((b, k) => b.classList.toggle('la', k === ou)); };
function poser(l, clavier = false) { const c = $('choix'); boutons = l; c.className = clavier ? 'clavier' : ''; c.replaceChildren(...(clavier ? [Object.assign(document.createElement('div'), { id: 'code' })] : []), ...l); viser(0); }
const aller = (base) => { mode = 'part'; dire('C\'est parti', 'J\'ouvre l\'image du PC.'); poser([]); A.regarder(base); };

function chercher() { mode = 'cherche'; essais = 0; dire('Je cherche le PC du jeu', 'Lance GUZ sur ton PC. Il doit être sur la même box que cette télé.'); poser([]); A.chercher(); }
window.surTrouve = (l) => { if (mode === 'code' || mode === 'part') return; if (l.length === 1) { mode = 'trouve'; setTimeout(() => { if (mode === 'trouve') aller(l[0].url); }, 900); dire('PC trouvé'); } else { mode = 'plusieurs'; dire('Quel PC ?', 'Plusieurs PC ont GUZ ouvert.'); poser(l.map((p) => el(p.nom, () => aller(p.url)))); } };
window.surFin = (n) => { if (n || mode !== 'cherche') return; if (++essais < 3) { A.chercher(); return; } mode = 'rien'; dire('Je ne trouve pas le PC', 'Vérifie que GUZ est ouvert sur le PC, et que le PC et la télé sont sur la même box.'); poser([el('Chercher encore', chercher), el('Taper le code', taper)]); };
window.surErreur = () => { mode = 'rien'; dire('Cette adresse n\'est pas chez toi', 'Le code vient d\'un autre réseau.'); poser([el('Chercher encore', chercher), el('Taper le code', taper)]); };

function taper() { mode = 'code'; code = ''; dire('Tape le code', 'Il est affiché sur l\'écran du PC, à côté du QR code.'); poser([...'12345'].map((c) => el(c, () => chiffre(c))).concat([...'67890'].map((c) => el(c, () => chiffre(c)))), true); montrer(); }
const montrer = () => { const c = $('code'); if (c) c.textContent = (code + '······'.slice(code.length)).replace(/^(.{3})/, '$1 '); };
function chiffre(c) { if (mode !== 'code') return; code = (code + c).slice(0, 6); montrer(); if (code.length < 6) return; const b = lireCode(code); if (b) aller(b); else { dire('Ce code n\'existe pas', 'Vérifie les chiffres et recommence.'); code = ''; setTimeout(() => { if (mode === 'code') montrer(); }, 900); } }

// la télécommande (l'appli donne le nom des touches) ; un clavier branché marche aussi
window.surTouche = (t) => {
  if (/^\d$/.test(t)) { if (mode !== 'code') taper(); chiffre(t); return; }
  if (t === 'ok') { if (boutons[ou]) boutons[ou].click(); return; } if (t === 'efface') { code = code.slice(0, -1); montrer(); return; }
  if (t === 'gauche') viser(ou - 1); else if (t === 'droite') viser(ou + 1); else if (mode === 'code' && t === 'haut') viser(ou >= RANGEE ? ou - RANGEE : ou); else if (mode === 'code' && t === 'bas') viser(ou < RANGEE ? ou + RANGEE : ou);
};
window.surRetour = () => { if (mode === 'code' || mode === 'plusieurs') { if (mode === 'code' && code) { code = code.slice(0, -1); montrer(); } else chercher(); return true; } return false; };
addEventListener('keydown', (e) => { const t = { Enter: 'ok', ArrowLeft: 'gauche', ArrowRight: 'droite', ArrowUp: 'haut', ArrowDown: 'bas', Backspace: 'efface' }[e.key] || (/^\d$/.test(e.key) ? e.key : ''); if (t) { e.preventDefault(); window.surTouche(t); } });

if (location.hash === '#injoignable') { mode = 'rien'; dire('Le PC du jeu ne répond plus', 'Relance GUZ sur le PC.'); poser([el('Chercher encore', chercher), el('Taper le code', taper)]); } else if (location.hash === '#retour') { mode = 'rien'; dire('Tu as quitté la partie', 'Elle continue sur le PC.'); poser([el('Revenir au jeu', chercher), el('Taper le code', taper)]); } else if (A && A.regarder) chercher();
window.telePrete = true;
