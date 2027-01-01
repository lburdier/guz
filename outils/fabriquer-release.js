'use strict';
// Fabrique les fichiers d'une version à publier : node outils/fabriquer-release.js [version] [dossier de sortie]
//   GUZ-Windows.zip : le jeu complet avec Node.js dedans, il suffit de décompresser et de double-cliquer sur Lancer-GUZ.bat
//   GUZ.apk         : l'appli Android (la manette et la collection)
//   GUZ-TV.apk      : l'appli Android TV (elle télécharge les données du jeu au premier lancement, voir appli-tele)
// C'est ce que fait GitHub à chaque version (.github/workflows/release.yml). Il faut Node.js, npm et tar ; aucune dépendance.
const fs = require('fs'), path = require('path'), os = require('os'), zlib = require('zlib'), { execFileSync } = require('child_process');
const RACINE = path.join(__dirname, '..'), paquet = JSON.parse(fs.readFileSync(path.join(RACINE, 'package.json'), 'utf8')), VERSION = String(process.argv[2] || paquet.version).replace(/^v/, ''), SORTIE = path.resolve(process.argv[3] || path.join(RACINE, 'sortie')), NOEUD = process.env.GUZ_NODE || '22.24.0';
if (!/^\d+\.\d+\.\d+$/.test(VERSION)) { console.error('Version attendue : 2.1.0'); process.exit(1); }

/** un zip, écrit au fur et à mesure ; les noms accentués sont en UTF-8 */
function creerZip(fichier) {
  const f = fs.openSync(fichier, 'w'), T = [], d = new Date(), date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(), heure = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1); let ou = 0;
  const poser = (b) => { fs.writeSync(f, b); ou += b.length; }, DEJA = /\.(mp3|ogg|webp|jpg|png|woff2|apk|mp4)$/i;                 // déjà compressés : on les range tels quels
  return {
    ajouter(nom, contenu) {
      const n = Buffer.from(nom, 'utf8'), crc = zlib.crc32(contenu), petit = DEJA.test(nom) ? null : zlib.deflateRawSync(contenu, { level: 9 }), serre = petit && petit.length < contenu.length, corps = serre ? petit : contenu, e = Buffer.alloc(30);
      e.writeUInt32LE(0x04034b50, 0); e.writeUInt16LE(20, 4); e.writeUInt16LE(0x0800, 6); e.writeUInt16LE(serre ? 8 : 0, 8); e.writeUInt16LE(heure, 10); e.writeUInt16LE(date, 12); e.writeUInt32LE(crc, 14); e.writeUInt32LE(corps.length, 18); e.writeUInt32LE(contenu.length, 22); e.writeUInt16LE(n.length, 26);
      T.push({ n, e, ou }); poser(e); poser(n); poser(corps);
    },
    fermer() {
      const debut = ou; for (const { n, e, ou: o } of T) { const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); e.copy(c, 6, 4, 30); c.writeUInt32LE(o, 42); poser(c); poser(n); }
      const z = Buffer.alloc(22); z.writeUInt32LE(0x06054b50, 0); z.writeUInt16LE(T.length, 8); z.writeUInt16LE(T.length, 10); z.writeUInt32LE(ou - debut, 12); z.writeUInt32LE(debut, 16); poser(z); fs.closeSync(f); return T.length;
    },
  };
}
/** node.exe, pris sur npm : c'est le fichier officiel de nodejs.org */
function noeud() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'guz-node-')), npm = process.platform === 'win32' ? 'npm.cmd' : 'npm', o = { cwd: d, stdio: ['ignore', 'pipe', 'inherit'], shell: process.platform === 'win32' };
  const tgz = process.env.GUZ_NODE_TGZ || path.join(d, String(execFileSync(npm, ['pack', 'node-win-x64@' + NOEUD, '--silent'], o)).trim().split('\n').pop()); execFileSync('tar', ['-xzf', tgz, '-C', d]);
  const trouver = (r) => fs.readdirSync(r, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? trouver(path.join(r, e.name)) : [path.join(r, e.name)])), L = trouver(path.join(d, 'package'));
  return { exe: fs.readFileSync(L.find((f) => f.endsWith('node.exe'))), licence: L.filter((f) => /LICENSE$/i.test(f)).map((f) => fs.readFileSync(f))[0] };
}
const SANS = [/^\./, /^donnees\//, /^docs\//, /^tests\//, /^sortie\//, /^appli-android\//, /^appli-tele\//, /^node_modules\//, /^public\/dev\//, /^README\.md$/, /^BILAN-DES-TESTS\.txt$/, /^Voix-ElevenLabs\.bat$/, /^Telecharger-les-voix\.bat$/, /^outils\//, /^lib\/voix-elevenlabs\.json$/];
const lister = (r = '') => fs.readdirSync(path.join(RACINE, r), { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name)).flatMap((e) => { const n = r + e.name + (e.isDirectory() ? '/' : ''); return SANS.some((x) => x.test(n)) ? [] : e.isDirectory() ? lister(n) : [n]; });

// ce que le jeu doit contenir : mieux vaut s'arrêter ici que publier une version muette
const voix = JSON.parse(fs.readFileSync(path.join(RACINE, 'public/voix-elevenlabs/index.json'), 'utf8')).fichiers, muettes = Object.values(voix).filter((f) => !fs.existsSync(path.join(RACINE, 'public/voix-elevenlabs', f)));
if (Object.keys(voix).length < 1000 || muettes.length) { console.error(`Il manque des voix : ${Object.keys(voix).length} phrases, ${muettes.length} fichiers absents.`); process.exit(1); }
fs.mkdirSync(SORTIE, { recursive: true });
const z = creerZip(path.join(SORTIE, 'GUZ-Windows.zip')); for (const n of lister()) z.ajouter('GUZ/' + n, n === 'package.json' ? Buffer.from(JSON.stringify(Object.assign({}, paquet, { version: VERSION }), null, 2) + '\n') : fs.readFileSync(path.join(RACINE, n)));
const node = noeud(); z.ajouter('GUZ/node/node.exe', node.exe); if (node.licence) z.ajouter('GUZ/node/LICENSE.txt', node.licence); const nb = z.fermer();
for (const f of ['GUZ.apk', 'GUZ-TV.apk']) fs.copyFileSync(path.join(RACINE, 'public/appli', f), path.join(SORTIE, f));
const mo = (f) => Math.round(fs.statSync(path.join(SORTIE, f)).size / 1e6) + ' Mo'; console.log(`GUZ ${VERSION} : ${nb} fichiers, ${Object.keys(voix).length} phrases. GUZ-Windows.zip (${mo('GUZ-Windows.zip')}), GUZ.apk (${mo('GUZ.apk')}), GUZ-TV.apk (${mo('GUZ-TV.apk')}).`);
