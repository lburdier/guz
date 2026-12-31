'use strict';
// GUZ — les vraies photos des questions (public/visuels/photos). Une fiche dit « photo: "tour-eiffel" » ; tant que l'image n'est pas là, la question garde son dessin.
const fs = require('fs'), path = require('path');
const NOM = /^[a-z0-9-]{2,40}$/;
module.exports = (pub) => {
  const dossier = path.join(pub, 'visuels', 'photos'), la = new Map();
  /** l'adresse de la photo, ou null ; on regarde le disque une fois toutes les dix secondes au plus */
  function photo(id) {
    if (!id || !NOM.test(id)) return null; const v = la.get(id), t = Date.now(); if (v && (v.oui || t - v.t < 10000)) return v.oui ? '/visuels/photos/' + id + '.webp' : null;
    const oui = fs.existsSync(path.join(dossier, id + '.webp')); la.set(id, { oui, t }); return oui ? '/visuels/photos/' + id + '.webp' : null;
  }
  /** un paquet de photos : la taille de l'en-tête, l'en-tête (noms, tailles, auteurs, licences), puis les images bout à bout */
  function deballer(b) {
    const n = b.readUInt32LE(0), T = JSON.parse(b.toString('utf8', 8, 8 + n)); let p = 8 + n, k = 0; fs.mkdirSync(dossier, { recursive: true });
    for (const x of T.photos) { const d = b.subarray(p, p + x.n); p += x.n; if (!NOM.test(x.id) || d.length !== x.n || x.n > 900000 || d.toString('latin1', 0, 4) !== 'RIFF' || d.toString('latin1', 8, 12) !== 'WEBP') continue; fs.writeFileSync(path.join(dossier, x.id + '.webp'), d); k++; }
    fs.writeFileSync(path.join(dossier, 'credits.json'), JSON.stringify(T.photos.map(({ n: _, ...x }) => x), null, 1)); la.clear(); return k;
  }
  return { photo, deballer };
};
