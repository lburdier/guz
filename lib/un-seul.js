'use strict';
// Un seul GUZ à la fois sur ce PC. Avec deux fenêtres ouvertes, le téléphone rejoint une partie pendant que la télé en montre une autre.
// Au lancement, on cherche donc les GUZ déjà ouverts : si c'est le même, on le garde ; si c'est un autre (une ancienne version), il laisse sa place.
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto'), { execFile } = require('child_process');
const PREMIER = 3000, DERNIER = 3020, DEJA = 43;                        // le code 43 dit au lanceur : tu peux fermer cette fenêtre
const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));

/** interroge un GUZ de ce PC ; null si rien ne répond, ou autre chose qu'un GUZ */
function demander(port, chemin, { methode = 'GET', attente = 1200 } = {}) {
  return new Promise((ok) => {
    const r = http.request({ host: '127.0.0.1', port, path: chemin, method: methode, timeout: attente, headers: { Connection: 'close', 'X-Guz': '1', 'Content-Length': 0 } }, (x) => {
      let t = ''; x.setEncoding('utf8'); x.on('data', (d) => { t += d; if (t.length > 200000) r.destroy(); }); x.on('end', () => { try { ok(JSON.parse(t)); } catch { ok(null); } }); x.on('error', () => ok(null));
    });
    r.on('timeout', () => { r.destroy(); ok(null); }); r.on('error', () => ok(null)); r.end();
  });
}
/** la carte d'identité d'un GUZ : son port, ses adresses et sa saison. Un autre programme ne répond pas ça. */
async function estUnGuz(port) { const i = await demander(port, '/api/info'); return i && i.port === port && Array.isArray(i.adresses) && typeof i.saison === 'string' ? { port, version: i.version || '', empreinte: i.empreinte || '', cede: !!i.empreinte } : null; }
async function chercher(premier = PREMIER, dernier = DERNIER) { return (await Promise.all(Array.from({ length: dernier - premier + 1 }, (_, i) => estUnGuz(premier + i)))).filter(Boolean); }

/** même dossier et même code : même empreinte */
function empreinteDe(racine) {
  const h = crypto.createHash('md5').update(path.resolve(racine).toLowerCase()), D = path.join(racine, 'lib');
  for (const f of [path.join(racine, 'package.json'), path.join(racine, 'server.js'), ...fs.readdirSync(D).filter((x) => x.endsWith('.js')).sort().map((x) => path.join(D, x))]) h.update(fs.readFileSync(f));
  return h.digest('hex').slice(0, 16);
}

const lancer = (programme, args) => new Promise((ok) => { execFile(programme, args, { windowsHide: true, timeout: 8000, maxBuffer: 8e6 }, (e, sortie) => ok(e && !sortie ? '' : String(sortie))); });
/** dans la réponse de netstat, le programme qui écoute sur ce port : l'autre bout d'une écoute est toujours vide, quelle que soit la langue de Windows */
function lireNetstat(texte, port) {
  const L = new Set();
  for (const l of texte.split(/\r?\n/)) { const m = l.trim().split(/\s+/); if (m[0] !== 'TCP' || m.length < 4 || !m[1].endsWith(':' + port) || !/^(0\.0\.0\.0|\[::\]):0$/.test(m[2])) continue; const n = Number(m[m.length - 1]); if (n > 4) L.add(n); }
  return [...L];
}
async function programmesDuPort(port) {
  if (process.platform !== 'win32') return (await lancer('lsof', ['-nP', '-t', '-iTCP:' + port, '-sTCP:LISTEN'])).split(/\s+/).map(Number).filter((n) => n > 1);
  const L = []; for (const n of lireNetstat(await lancer('netstat', ['-ano', '-p', 'TCP']), port)) if (/^"?node\.exe"?[,\s]/i.test((await lancer('tasklist', ['/FI', 'PID eq ' + n, '/FO', 'CSV', '/NH'])).trim())) L.push(n);
  return L;
}
/** demande à un autre GUZ de laisser sa place ; les anciennes versions ne savent pas répondre : on ferme leur programme */
async function fermer(g, { dire = () => {} } = {}) {
  const parti = async (essais) => { for (let i = 0; i < essais; i++) { if (!(await estUnGuz(g.port))) return true; await pause(250); } return false; };
  if (g.cede) { await demander(g.port, '/api/ceder', { methode: 'POST' }); if (await parti(12)) return true; }
  for (const n of await programmesDuPort(g.port)) if (n !== process.pid) { try { process.kill(n); } catch (e) { dire('  Impossible de fermer l\'autre GUZ : ' + e.message); } }
  return parti(12);
}
module.exports = { chercher, estUnGuz, fermer, empreinteDe, lireNetstat, DEJA, PREMIER, DERNIER };
