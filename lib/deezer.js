'use strict';
// Extraits officiels de 30 secondes, lus en direct chez Deezer pendant la partie. Rien n'est enregistré sur le disque.
// Conditions de Deezer : usage non commercial, écoute privée en famille, extraits de 30 secondes. https://developers.deezer.com/termsofuse
const API = process.env.GUZ_DEEZER || 'https://api.deezer.com', pause = (ms) => new Promise((r) => setTimeout(r, ms));
const net = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' ').replace(/\s*[([].*?[)\]]/g, ' ').replace(/\b(feat|ft)\b.*$/, '').replace(/[^a-z0-9]+/g, ' ').trim();
const FAUX = /karaok|tribute|made famous|in the style|instrumental|8d audio|sped up|slowed|nightcore|cover|reprise|lullaby|piano version/i;
const trouves = new Map();                           // « artiste|titre » -> { id, lien } ou null, en mémoire seulement
async function lire(chemin) {
  const r = await fetch(API + chemin, { signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error('Deezer ' + r.status);
  const j = await r.json(); if (j.error) throw Object.assign(new Error(j.error.message || 'erreur Deezer'), { quota: j.error.code === 4 }); return j;
}
function choisir(liste, artiste, titre) {
  const noms = artiste.split(/\s*(?:&|,| x | et )\s*/i).map(net).filter(Boolean), T = net(titre);
  const bons = (liste || []).filter((x) => {
    if (!x || !x.preview || !x.artist || (FAUX.test(`${x.title} ${x.artist.name} ${(x.album || {}).title || ''}`) && !FAUX.test(titre))) return false;
    const a = net(x.artist.name), t = net(x.title_short || x.title); return noms.some((n) => a === n || a.includes(n) || n.includes(a)) && (t === T || t.startsWith(T) || T.startsWith(t));
  });
  return bons.sort((a, b) => (net(b.title_short || b.title) === T) - (net(a.title_short || a.title) === T) || (b.rank || 0) - (a.rank || 0))[0] || null;
}
async function chercher(artiste, titre) {
  const k = net(artiste) + '|' + net(titre); if (trouves.has(k)) return trouves.get(k);
  for (const q of [`artist:"${artiste.split(/\s*&\s*/)[0]}" track:"${titre.replace(/\s*\(.*\)/, '')}"`, `${artiste} ${titre}`]) {
    for (let essai = 0; essai < 3; essai++) {
      try { const x = choisir((await lire('/search?limit=15&q=' + encodeURIComponent(q))).data, artiste, titre); if (x) { const r = { id: x.id, lien: x.link || '' }; trouves.set(k, r); return r; } break; } catch (e) { if (!e.quota) throw e; await pause(5200); }
    }
    await pause(130);                                // Deezer accepte 50 demandes toutes les 5 secondes
  }
  trouves.set(k, null); return null;
}
/** cherche les titres un par un ; surTrouve(titre) à chaque succès. Sans Internet, on s'arrête au premier échec. */
async function preparer(titres, surTrouve) {
  let n = 0; for (const t of titres) { let r; try { r = await chercher(t.artiste, t.titre); } catch (e) { return { trouves: n, erreur: e.message }; } if (r) { n++; surTrouve(t, r); } await pause(130); }
  return { trouves: n };
}
/** l'extrait lui-même : l'adresse Deezer expire vite, on la redemande à chaque question */
async function extraitDeezer(id) {
  const x = await lire('/track/' + Number(id)); if (!x.preview) throw new Error('extrait indisponible');
  const u = new URL(x.preview); if (!process.env.GUZ_DEEZER && !/(^|\.)(dzcdn\.net|deezer\.com)$/.test(u.hostname)) throw new Error('adresse inattendue');
  const r = await fetch(u, { signal: AbortSignal.timeout(10000) }); if (!r.ok) throw new Error('extrait ' + r.status); return Buffer.from(await r.arrayBuffer());
}
module.exports = { preparer, extraitDeezer, net, choisir, dejaTrouve: (a, t) => trouves.get(net(a) + '|' + net(t)) || null };
