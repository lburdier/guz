'use strict';
// La liaison entre le moteur du jeu (ce fil à part) et le petit serveur web de l'appli. Des messages courts, dans les deux sens :
// de l'appli : 1 = une demande d'un appareil, 2 = il est parti, 3 = l'adresse de la télé ; vers l'appli : voir Serveur.duMoteur.
const P = new URLSearchParams(self.location.search), cle = P.get('cle') || '', codeur = new TextEncoder(), lecteur = new TextDecoder();
const adresse = (quoi, plus) => '/_moteur/' + quoi + '?cle=' + encodeURIComponent(cle) + (plus ? '&' + plus : '');
let ws = null, demande = null, parti = null; const attente = [];
const envoyer = (b) => { if (ws && ws.readyState === 1) ws.send(b); };
function paquet(genre, id, a, b) { const n = (a ? a.length : 0) + (b ? b.length : 0), r = new Uint8Array(5 + n); r[0] = genre; new DataView(r.buffer).setInt32(1, id, true); if (a) r.set(a, 5); if (b) r.set(b, 5 + (a ? a.length : 0)); return r; }
const api = module.exports = {
  cle, adresse, port: 3000, reseau: {}, essai: P.get('essai') || '',
  coder: (t) => codeur.encode(t),
  tete: (id, t) => envoyer(paquet(1, id, t)), morceau: (id, b) => envoyer(paquet(2, id, b)), fin: (id, b) => envoyer(paquet(3, id, b)), finir: (id) => envoyer(paquet(3, id)),
  tout(id, t, b) { const r = new Uint8Array(9 + t.length + (b ? b.length : 0)), v = new DataView(r.buffer); r[0] = 4; v.setInt32(1, id, true); v.setInt32(5, t.length, true); r.set(t, 9); if (b) r.set(b, 9 + t.length); envoyer(r); },
  sauver(nom, b) { const n = codeur.encode(nom), r = new Uint8Array(5 + n.length + b.length); r[0] = 5; new DataView(r.buffer).setInt32(1, n.length, true); r.set(n, 5); r.set(b, 5 + n.length); envoyer(r); },
  dire(t) { const n = codeur.encode(String(t).slice(0, 3000)), r = new Uint8Array(1 + n.length); r[0] = 6; r.set(n, 1); envoyer(r); },
  surDemande(f, g) { demande = f; parti = g; for (const d of attente.splice(0)) f(d); },
  /** se branche à l'appli, et se rebranche si la liaison tombe */
  brancher: () => new Promise((ok) => {
    const ouvrir = () => {
      ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + adresse('lien')); ws.binaryType = 'arraybuffer';
      ws.onmessage = (e) => {
        const b = new Uint8Array(e.data), v = new DataView(e.data), genre = b[0];
        if (genre === 3) { const R = {}; for (const l of lecteur.decode(b.subarray(1)).split('\n')) { const [n, a] = l.split('\t'); if (n === 'port') api.port = Number(a); else if (a) (R[n] = R[n] || []).push({ family: 'IPv4', internal: false, address: a }); } api.reseau = R; if (api.surReseau) api.surReseau(); ok(); return; }
        const id = v.getInt32(1, true); if (genre === 2) { if (parti) parti(id); return; } if (genre !== 1) return;
        const n = v.getInt32(5, true), L = lecteur.decode(b.subarray(9, 9 + n)).split('\n'), tetes = {}; for (let i = 3; i < L.length; i++) { const k = L[i].indexOf(': '); if (k > 0) tetes[L[i].slice(0, k)] = L[i].slice(k + 2); }
        const d = { id, methode: L[0], url: L[1], ip: L[2], tetes, corps: b.subarray(9 + n) }; if (demande) demande(d); else attente.push(d);
      };
      ws.onclose = () => { setTimeout(ouvrir, 500); };
    }; ouvrir();
  }),
};
