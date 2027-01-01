'use strict';
// Les profils des joueurs : un code par téléphone, et la collection des récompenses gagnées.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const LETTRES = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const valide = (c) => typeof c === 'string' && /^[A-HJ-NP-Z2-9]{8}$/.test(c);
function creerProfils(fichier, recompenses, ecrire) {
  const connues = new Set(recompenses.map((r) => r.id)); let P = {};
  try { P = JSON.parse(fs.readFileSync(fichier, 'utf8')) || {}; } catch { P = {}; }
  const sauver = () => { if (!ecrire) return; try { fs.mkdirSync(path.dirname(fichier), { recursive: true }); fs.writeFileSync(fichier + '.tmp', JSON.stringify(P, null, 1)); fs.renameSync(fichier + '.tmp', fichier); } catch (e) { console.error('Profil non enregistré :', e.message); } };
  const code = () => { let c; do { c = Array.from(crypto.randomBytes(8), (b) => LETTRES[b % 32]).join(''); } while (P[c]); return c; };
  const net = (t) => (t && connues.has(t.id) && Number.isFinite(Date.parse(t.date)) ? { id: t.id, date: new Date(t.date).toISOString(), contre: (Array.isArray(t.contre) ? t.contre : []).slice(0, 7).map((x) => String(x).replace(/[<>]/g, '').slice(0, 12)), score: Math.max(0, Math.min(99999, Number(t.score) || 0)) } : null);
  return {
    valide,
    lire: (c) => (valide(c) && P[c] ? Object.assign({ code: c }, P[c]) : null),
    /** réunit ce que sait le téléphone et ce que sait le PC */
    accorder(c, nom, tresors) {
      if (!valide(c)) c = code();
      const p = P[c] || (P[c] = { nom: '', tresors: [], parties: 0, victoires: 0 }), vus = new Set(p.tresors.map((t) => t.id + t.date)); let change = false;
      if (nom && nom !== p.nom) { p.nom = String(nom).slice(0, 12); change = true; }
      for (const t of (Array.isArray(tresors) ? tresors.slice(0, 400) : []).map(net)) if (t && !vus.has(t.id + t.date)) { p.tresors.push(t); vus.add(t.id + t.date); change = true; }
      if (change) { p.tresors.sort((a, b) => a.date.localeCompare(b.date)); sauver(); }
      return Object.assign({ code: c }, p);
    },
    partie(c, gagnee) { const p = P[c]; if (!p) return; p.parties = (p.parties || 0) + 1; if (gagnee) p.victoires = (p.victoires || 0) + 1; sauver(); },
    donner(c, t) { const p = P[c]; if (!p) return; p.tresors.push(t); sauver(); },
    /** tire une récompense : la rareté d'abord, puis de préférence un objet que le joueur n'a pas. `gros` : la chance (0 à 1) d'un gros lot, ceux qui ne tiennent pas dans la boîte */
    tirer(c, saison, gros = 0, sauf = []) {
      const pris = new Set(sauf), p = valide(c) && P[c], a = new Set(p ? p.tresors.map((t) => t.id) : []), poids = { commun: 40, rare: 33, epique: 19, legendaire: 8 };
      const lots = recompenses.filter((r) => r.rarete === 'gros' && !pris.has(r.id)); if (lots.length && Math.random() < gros) { const neufs = lots.filter((r) => !a.has(r.id)), t = neufs.length ? neufs : lots; return t[Math.floor(Math.random() * t.length)]; }
      const possibles = recompenses.filter((r) => r.rarete !== 'gros' && !pris.has(r.id) && (!r.saison || r.saison === saison)), niveaux = Object.keys(poids).filter((n) => possibles.some((r) => r.rarete === n));
      let x = Math.random() * niveaux.reduce((s, n) => s + poids[n], 0), n = niveaux[0]; for (const k of niveaux) { n = k; x -= poids[k]; if (x < 0) break; }
      const l = possibles.filter((r) => r.rarete === n), neufs = l.filter((r) => !a.has(r.id)), t = neufs.length ? neufs : l;
      return t[Math.floor(Math.random() * t.length)];
    },
  };
}
module.exports = { creerProfils };
