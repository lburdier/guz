'use strict';
// Prépare les fichiers de l'appli : le moteur (server.js et lib/, en un seul fichier), les textes lus d'avance, et la liste de tout ce que la télé peut donner.
//   node assembler.js <dossier du jeu> <dossier de sortie> [--essai] [--source=adresse]      --essai : rien n'est recopié, la liste pointe sur les fichiers du jeu
//   sortie/appli : ce qui va dans l'APK (le code du jeu, quelques mégas) ; sortie/paquets : les données, que l'appli télécharge une fois depuis les adresses « source »
// Pour la vraie appli, lancer d'abord alleger.py : images et sons plus légers, rangés dans leger/, prennent la place de ceux du PC.
const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto'), esbuild = require('esbuild');
const [JEU, DEST] = process.argv.slice(2).filter((x) => !x.startsWith('--')).map((x) => path.resolve(x)), ESSAI = process.argv.includes('--essai'), ICI = __dirname, SORTIE = ESSAI ? DEST : path.join(DEST, 'appli');
const SOURCES = process.argv.filter((x) => x.startsWith('--source=')).map((x) => x.slice(9)); if (!SOURCES.length) SOURCES.push('https://raw.githubusercontent.com/lburdier/guz/tele-contenu/');
// un paquet par famille : quand une version change les décors, la télé ne recharge que les décors
const PAQUETS = [['voix', /^public\/voix(-elevenlabs)?\//], ['sons', /^(public\/musique\/|themes\/.*\.(ogg|mp3|wav|m4a|opus)$)/], ['decors', /^public\/plateau2\//], ['persos', /^public\/(persos|atelier)\//], ['objets', /^public\/tresors\//], ['images', /^(public\/visuels\/|themes\/)/]], paquets = new Map();
const SANS = [/^public\/(dev|tele|voix|voix-elevenlabs|musique-elevenlabs|plateau)\//, /^public\/appli\/GUZ(-TV)?\.apk$/, /\.(map|md)$/];
// ce que la télé ne montre jamais : les gros modèles du PC (les mêmes objets existent en léger), les spectateurs vus de tout près, la table de couleurs du PC
const LOURDS = [/^public\/tresors\/grand\//, /^public\/persos\/[a-z]+\.glb$/, /^public\/plateau2\/(gens\.(bin|json)|agx\.bin)$/], REMPLACE = [[/^public\/tresors\/grand\//, 'public/tresors/'], [/^public\/persos\/(?=[a-z]+\.glb$)/, 'public/persos/l/']];
const LEGER = path.join(ICI, 'leger'), SERRER = /\.(js|json|css|html|svg|txt|webmanifest|glb|gbin|bin|etc)$/;
const tous = (d, r = '') => fs.readdirSync(path.join(d, r), { withFileTypes: true }).flatMap((x) => (fs.statSync(path.join(d, r, x.name)).isDirectory() ? tous(d, path.join(r, x.name)) : [path.join(r, x.name)]));
(async () => {
  fs.rmSync(DEST, { recursive: true, force: true }); fs.mkdirSync(path.join(SORTIE, 'f'), { recursive: true });
  const cale = (n) => path.join(ICI, 'moteur/cales', n + '.js'), R = { fs: 'fs', path: 'path', http: 'http', crypto: 'crypto', os: 'os', zlib: 'rien', child_process: 'rien', dgram: 'rien' };
  await esbuild.build({ entryPoints: [path.join(ICI, 'moteur/entree.js')], outfile: path.join(SORTIE, 'moteur.js'), bundle: true, format: 'iife', platform: 'browser', target: 'chrome89', charset: 'utf8', minify: !ESSAI, legalComments: 'none', define: { __dirname: '"/guz"' }, loader: { '.json': 'json' }, nodePaths: [path.join(ICI, 'node_modules')],
    plugins: [{ name: 'guz', setup(b) {
      b.onResolve({ filter: /^(node:)?(fs|path|http|crypto|os|zlib|child_process|dgram)$/ }, (a) => ({ path: cale(R[a.path.replace('node:', '')]) }));
      b.onResolve({ filter: /un-seul$/ }, () => ({ path: cale('un-seul') }));
      b.onResolve({ filter: /^GUZ\// }, (a) => ({ path: path.join(JEU, a.path.slice(4)) }));
    } }] });
  const L = [...tous(JEU, 'public'), ...tous(JEU, 'themes')].filter((f) => !SANS.some((r) => r.test(f)) && !/^public\/persos\/t\//.test(f)).sort(), lignes = [], fichiers = [], textes = {}, parts = {}, places = new Map(), manquants = []; let n = 0, poids = 0;
  const poser = (chemin, source, contenu) => {                // range un fichier et l'inscrit sur la liste
    let b = contenu, z = false; if (SERRER.test(chemin) && !ESSAI) { b = b || fs.readFileSync(source); const c = zlib.gzipSync(b, { level: 9 }); if (c.length < b.length * 0.92) { b = c; z = true; } else if (!contenu) b = null; }
    const famille = !ESSAI && (PAQUETS.find(([, r]) => r.test(chemin)) || [])[0]; let range;
    if (famille) { const q = paquets.get(famille) || { L: [], t: 0 }; paquets.set(famille, q); b = b || fs.readFileSync(source); range = `${famille}:${q.t}`; q.L.push(b); q.t += b.length; }
    else range = ESSAI && source ? source : 'f/' + (++n).toString(36); if (!famille && range[0] !== '/') { if (b) fs.writeFileSync(path.join(SORTIE, range), b); else fs.copyFileSync(source, path.join(SORTIE, range)); }
    const t = b ? b.length : fs.statSync(source).size; poids += t; lignes.push(`${range}\t${t}\t${z ? 'z' : '-'}\t${chemin}`); const d = path.dirname(chemin).split('/').slice(0, 3).join('/'); parts[d] = (parts[d] || 0) + t; places.set(chemin, lignes[lignes.length - 1]);
  };
  for (const f of L) { if (!ESSAI && LOURDS.some((r) => r.test(f))) { manquants.push(f); continue; } const l = path.join(LEGER, f), s = !ESSAI && fs.existsSync(l) ? l : path.join(JEU, f); poser(f, s); if (/^(themes|public\/visuels)\//.test(f)) fichiers.push(fs.statSync(s).size + '\t' + f); if (/^themes\/.*\.json$/.test(f)) textes[f] = fs.readFileSync(s, 'utf8'); }
  for (const f of tous(JEU, 'manches')) if (f.endsWith('.json')) textes[f] = fs.readFileSync(path.join(JEU, f), 'utf8');
  if (!ESSAI) for (const f of tous(LEGER, 'public/plateau2')) if (f.endsWith('.etc')) poser(f, path.join(LEGER, f));      // les vues du décor, prêtes pour la carte graphique (alleger.py)
  for (const f of fs.readdirSync(path.join(ICI, 'persos-t')).sort()) poser('public/persos/t/' + f, path.join(ICI, 'persos-t', f));      // les personnages refaits pour la puce d'une télé (persos-tele.mjs)
  // un gros modèle demandé quand même (par un téléphone) reçoit le léger : deux adresses, un seul fichier
  let doubles = 0; for (const f of manquants) { const r = REMPLACE.find(([x]) => x.test(f)); if (!r) continue; const l = places.get(f.replace(r[0], r[1])); if (!l) throw new Error('pas de version légère : ' + f); lignes.push(l.replace(/[^\t]*$/, f)); doubles++; }
  // les voix : celles d'ElevenLabs, et les voix libres seulement pour les phrases qui n'en ont pas
  const voix = ESSAI ? process.env.VOIX || path.join(JEU, 'public/voix-elevenlabs') : path.join(LEGER, 'public/voix-elevenlabs');
  if (fs.existsSync(voix)) { textes['public/voix-elevenlabs/index.json'] = fs.readFileSync(path.join(voix, 'index.json'), 'utf8'); for (const f of tous(voix)) poser('public/voix-elevenlabs/' + f, path.join(voix, f)); }
  if (!ESSAI) for (const f of tous(LEGER, 'public/voix')) poser(f, path.join(LEGER, f));
  if (!ESSAI) poser('public/musique-elevenlabs/index.json', null, Buffer.from('{}'));
  poser('moteur/textes.json', null, Buffer.from(JSON.stringify({ fichiers, textes }))); poser('moteur/page.html', path.join(ICI, 'moteur/page.html')); poser('moteur/moteur.js', path.join(SORTIE, 'moteur.js')); if (!ESSAI) fs.rmSync(path.join(SORTIE, 'moteur.js'));
  const tete = []; if (paquets.size) { fs.mkdirSync(path.join(DEST, 'paquets')); for (const s of SOURCES) tete.push('#source\t' + s); for (const [nom, q] of [...paquets].sort()) { const d = Buffer.concat(q.L), e = crypto.createHash('sha256').update(d).digest('hex'); fs.writeFileSync(path.join(DEST, 'paquets', `${nom}-${e.slice(0, 12)}.pack`), d); tete.push(['#paquet', nom, d.length, e].join('\t')); console.log(`  paquet ${nom} : ${(d.length / 1e6).toFixed(1)} Mo, ${q.L.length} fichiers`); } }
  fs.writeFileSync(path.join(SORTIE, 'manifeste.txt'), [...tete, ...lignes].join('\n') + '\n');
  if (!ESSAI) console.log(Object.entries(parts).sort((a, b) => b[1] - a[1]).slice(0, 24).map(([d, t]) => `${(t / 1e6).toFixed(1).padStart(6)} Mo  ${d}`).join('\n'));
  console.log(`${lignes.length} adresses dont ${doubles} en double, ${(poids / 1e6).toFixed(1)} Mo ; moteur ${(fs.statSync(ESSAI ? path.join(SORTIE, 'moteur.js') : path.join(SORTIE, lignes.find((l) => l.endsWith('moteur/moteur.js')).split('\t')[0])).size / 1e3).toFixed(0)} ko`);
})().catch((e) => { console.error(e); process.exit(1); });
