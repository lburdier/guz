'use strict';
// Le serveur web du jeu, sans prise réseau : c'est l'appli de la télé qui reçoit les appareils, et qui nous passe leurs demandes (voir pont.js)
const { Buffer } = require('buffer'), pont = require('../pont');
class Crieur { constructor() { this.qui = new Map(); } on(n, f) { if (!this.qui.has(n)) this.qui.set(n, []); this.qui.get(n).push(f); return this; } once(n, f) { const g = (...a) => { this.off(n, g); f(...a); }; return this.on(n, g); } off(n, f) { const L = this.qui.get(n); if (L) this.qui.set(n, L.filter((x) => x !== f)); return this; } emit(n, ...a) { const L = this.qui.get(n); if (!L || !L.length) return false; for (const f of [...L]) f(...a); return true; } }
class Demande extends Crieur {
  constructor(d) { super(); this.id = d.id; this.method = d.methode; this.url = d.url; this.headers = d.tetes; this.corps = d.corps; this.code = null; this.partie = false; this.socket = { remoteAddress: d.ip, setNoDelay() {}, setKeepAlive() {}, on() {}, destroy() {} }; }
  setEncoding(e) { this.code = e; return this; }
  destroy() { if (!this.partie) { this.partie = true; pont.finir(this.id); } }
  livrer() { if (this.corps.length) this.emit('data', this.code ? Buffer.from(this.corps.buffer, this.corps.byteOffset, this.corps.length).toString(this.code) : Buffer.from(this.corps.buffer, this.corps.byteOffset, this.corps.length)); if (!this.partie) this.emit('end'); }
}
const octets = (x) => (typeof x === 'string' ? pont.coder(x) : x);
class Reponse extends Crieur {
  constructor(id) { super(); this.id = id; this.statusCode = 200; this.tetes = {}; this.headersSent = false; this.writableEnded = false; }
  setHeader(n, v) { this.tetes[n] = v; return this; }
  writeHead(c, t) { this.statusCode = c; Object.assign(this.tetes, t || {}); return this; }
  tete() { this.headersSent = true; let s = this.statusCode + '\n'; for (const [n, v] of Object.entries(this.tetes)) s += n + ': ' + v + '\n'; return pont.coder(s); }
  write(x) { if (this.writableEnded) return false; if (!this.headersSent) pont.tete(this.id, this.tete()); pont.morceau(this.id, octets(x)); return true; }
  end(x) { if (this.writableEnded) return this; this.writableEnded = true; const b = x == null ? null : octets(x); if (!this.headersSent) pont.tout(this.id, this.tete(), b); else pont.fin(this.id, b); this.emit('finish'); return this; }
}
function createServer(traiter) {
  const s = new Crieur(), ouvertes = new Map();
  s.listen = () => { pont.surDemande((d) => { const q = new Demande(d), r = new Reponse(d.id); ouvertes.set(d.id, q); try { traiter(q, r); q.livrer(); } catch (e) { console.error(e); r.statusCode = 500; r.end('Erreur'); } }, (id) => { const q = ouvertes.get(id); if (!q) return; ouvertes.delete(id); if (!q.partie) { q.partie = true; q.emit('close'); } }); setTimeout(() => s.emit('listening'), 0); return s; };
  s.close = () => s; s.address = () => ({ port: pont.port }); return s;
}
module.exports = { createServer };
