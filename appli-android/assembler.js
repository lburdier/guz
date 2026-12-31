'use strict';
// Réunit les fichiers de la page « Ma collection » : node assembler.js <dossier de sortie> [dossier du jeu]
// Le même dossier sert à l'appli Android et au site de la collection.
const fs = require('fs'), path = require('path');
const SORTIE = path.resolve(process.argv[2] || 'assets'), JEU = path.resolve(process.argv[3] || [path.join(__dirname, '..'), path.join(__dirname, '../guz')].find((d) => fs.existsSync(path.join(d, 'public/tresors')))), P = path.join(JEU, 'public');
const copier = (de, vers) => { fs.mkdirSync(path.dirname(path.join(SORTIE, vers)), { recursive: true }); fs.copyFileSync(de, path.join(SORTIE, vers)); };
const d = JSON.parse(fs.readFileSync(path.join(P, 'commun/persos.json'), 'utf8')), ids = d.recompenses.map((r) => r.id);
fs.mkdirSync(SORTIE, { recursive: true });
for (const f of fs.readdirSync(path.join(__dirname, 'web'))) if (fs.statSync(path.join(__dirname, 'web', f)).isFile()) copier(path.join(__dirname, 'web', f), f);
for (const id of ids) { copier(path.join(P, 'tresors', id + '.glb'), 'tresors/' + id + '.glb'); copier(path.join(P, 'visuels/r', id + '.webp'), 'r/' + id + '.webp'); copier(path.join(P, 'visuels/o', id + '.webp'), 'o/' + id + '.webp'); }
copier(path.join(P, 'vendor/three.min.js'), 'three.min.js'); copier(path.join(P, 'fonts/bagel-fat-one-latin-400-normal.woff2'), 'polices/bagel.woff2'); copier(path.join(P, 'fonts/inter-latin-wght-normal.woff2'), 'polices/inter.woff2');
copier(path.join(P, 'm/fond.js'), 'fond.js'); copier(path.join(P, 'commun/code.js'), 'code.js'); for (const f of ['calme.webp', 'calme-coeur.webp']) copier(path.join(P, 'visuels/fond', f), 'fond/' + f);
for (const n of [180, 192, 512]) copier(path.join(P, 'appli', `icone-${n}.png`), `icone-${n}.png`);
fs.writeFileSync(path.join(SORTIE, 'donnees.json'), JSON.stringify({ recompenses: d.recompenses, raretes: d.raretes }));
const tout = []; (function lister(r) { for (const e of fs.readdirSync(path.join(SORTIE, r), { withFileTypes: true })) e.isDirectory() ? lister(r + e.name + '/') : tout.push(r + e.name); })('');
// hors ligne : le site garde tout ; l'étiquette change dès qu'un fichier change
const h = require('crypto').createHash('sha1'); for (const f of tout.filter((x) => x !== 'sw.js').sort()) h.update(f).update(fs.readFileSync(path.join(SORTIE, f))); const sw = path.join(SORTIE, 'sw.js'); if (fs.existsSync(sw)) fs.writeFileSync(sw, fs.readFileSync(sw, 'utf8').replace('__VERSION__', h.digest('hex').slice(0, 10)).replace('[/*FICHIERS*/]', JSON.stringify(['./', ...tout.filter((x) => x !== 'sw.js' && !/\.glb$/.test(x))])));
console.log(`${tout.length} fichiers, ${ids.length} objets, dans ${SORTIE}`);
