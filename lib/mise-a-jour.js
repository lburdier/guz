'use strict';
// Les nouvelles versions du jeu : au lancement, GUZ regarde la dernière version publiée sur GitHub. S'il y en a une,
// la télé la propose. Rien ne s'installe sans qu'on le demande, et le dossier donnees (profils, collections) n'est jamais touché.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), zlib = require('zlib');
const nombres = (v) => String(v).replace(/^v/i, '').split(/[.-]/).slice(0, 3).map((n) => Number(n) || 0);
const plusRecente = (a, b) => { const x = nombres(a), y = nombres(b); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
const ARCHIVE = 'GUZ-Windows.zip', RELANCE = 42;                        // ce code dit au lanceur : pose la nouvelle version et relance

/** décompresse un zip, fichier par fichier, en vérifiant chacun ; rien ne peut s'écrire hors du dossier */
async function decompresser(zip, vers) {
  const f = fs.openSync(zip, 'r'), lire = (ou, n) => { const b = Buffer.alloc(n); if (fs.readSync(f, b, 0, n, ou) !== n) throw new Error('archive incomplète'); return b; }, abri = path.resolve(vers) + path.sep;
  try {
    const taille = fs.fstatSync(f).size, bout = lire(Math.max(0, taille - 66000), Math.min(taille, 66000)), i = bout.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6])); if (i < 0) throw new Error('ce n\'est pas un zip');
    const T = lire(bout.readUInt32LE(i + 16), bout.readUInt32LE(i + 12)); let p = 0, n = 0;
    while (p + 46 <= T.length && T.readUInt32LE(p) === 0x02014b50) {
      const mode = T.readUInt16LE(p + 10), crc = T.readUInt32LE(p + 16), serre = T.readUInt32LE(p + 20), a = T.readUInt16LE(p + 28), nom = T.toString('utf8', p + 46, p + 46 + a), ou = T.readUInt32LE(p + 42), sortie = path.resolve(vers, nom); p += 46 + a + T.readUInt16LE(p + 30) + T.readUInt16LE(p + 32);
      if (!sortie.startsWith(abri)) throw new Error('nom interdit'); if (nom.endsWith('/')) { fs.mkdirSync(sortie, { recursive: true }); continue; }
      const e = lire(ou, 30), brut = lire(ou + 30 + e.readUInt16LE(26) + e.readUInt16LE(28), serre), c = mode === 8 ? zlib.inflateRawSync(brut) : brut; if (zlib.crc32 && zlib.crc32(c) !== crc) throw new Error('fichier abîmé : ' + nom);
      fs.mkdirSync(path.dirname(sortie), { recursive: true }); fs.writeFileSync(sortie, c); if (++n % 60 === 0) await new Promise((ok) => setImmediate(ok));
    }
    return n;
  } finally { fs.closeSync(f); }
}

function creerMaj({ donnees, depot, version, lanceur, serveur = 'https://api.github.com', essai = false, surChange = () => {}, arreter = () => process.exit(RELANCE) }) {
  const dossier = path.join(donnees, 'mise-a-jour'); let sortie = null, etat = null;
  const dire = (e) => { etat = e; surChange(); }, permis = (u) => { try { const l = new URL(u); return essai || (l.protocol === 'https:' && l.hostname === 'github.com' && l.pathname.startsWith('/' + depot + '/releases/')); } catch { return false; } };
  async function chercher() {
    if (!depot) return false;
    const r = await fetch(`${serveur}/repos/${depot}/releases/latest`, { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'GUZ' }, signal: AbortSignal.timeout(8000) }); if (!r.ok) return false;
    const j = await r.json(); if (!j || j.draft || j.prerelease || !plusRecente(j.tag_name, version)) return false;
    const z = (j.assets || []).find((a) => a.name === ARCHIVE && permis(a.browser_download_url));
    sortie = { version: nombres(j.tag_name).join('.'), lien: z ? z.browser_download_url : null, taille: z ? z.size : 0, empreinte: z && /^sha256:[0-9a-f]{64}$/.test(z.digest || '') ? z.digest.slice(7) : null };
    dire({ version: sortie.version, etape: lanceur && sortie.lien ? 'dispo' : 'ailleurs' }); return true;
  }
  async function telecharger(vers) {
    const r = await fetch(sortie.lien, { headers: { 'User-Agent': 'GUZ' }, signal: AbortSignal.timeout(30 * 60000) }); if (!r.ok || !r.body) throw new Error('réponse ' + r.status);
    const total = Number(r.headers.get('content-length')) || sortie.taille, h = crypto.createHash('sha256'), f = fs.createWriteStream(vers); let lu = 0, dernier = -1;
    try { for await (const b of r.body) { h.update(b); lu += b.length; if (!f.write(b)) await new Promise((ok) => f.once('drain', ok)); const p = total ? Math.min(99, Math.floor(lu / total * 100)) : 0; if (p !== dernier) { dernier = p; dire({ version: sortie.version, etape: 'telecharge', part: p }); } } } finally { await new Promise((ok) => f.end(ok)); }
    if (sortie.empreinte && h.digest('hex') !== sortie.empreinte) throw new Error('le fichier reçu est abîmé'); if (total && lu !== total) throw new Error('téléchargement coupé');
  }
  async function installer() {
    if (!sortie || !lanceur || !sortie.lien || !etat || !['dispo', 'rate'].includes(etat.etape)) return false;
    const zip = path.join(dossier, ARCHIVE); dire({ version: sortie.version, etape: 'telecharge', part: 0 });
    try {
      fs.rmSync(dossier, { recursive: true, force: true }); fs.mkdirSync(dossier, { recursive: true }); await telecharger(zip); dire({ version: sortie.version, etape: 'prepare' }); await decompresser(zip, dossier); fs.rmSync(zip, { force: true });
      const p = JSON.parse(fs.readFileSync(path.join(dossier, 'GUZ', 'package.json'), 'utf8')); if (p.name !== 'guz' || !plusRecente(p.version, version) || !fs.existsSync(path.join(dossier, 'GUZ', 'server.js'))) throw new Error('ce n\'est pas une version de GUZ');
      dire({ version: sortie.version, etape: 'relance' }); setTimeout(arreter, 1600);
    } catch (e) { console.error('  Mise à jour :', e.message); dire({ version: sortie.version, etape: 'rate' }); }
    return true;
  }
  /** après une mise à jour, le dossier de passage ne sert plus */
  const ranger = () => { try { fs.rmSync(dossier, { recursive: true, force: true }); } catch { /* encore ouvert : la prochaine fois */ } };
  return { chercher, installer, ranger, get etat() { return etat; } };
}
module.exports = { creerMaj, plusRecente, decompresser, RELANCE };
