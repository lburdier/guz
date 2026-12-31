// GUZ sur une autre télé : le PC envoie son image et son son, cette page les montre en plein écran. La télécommande : OK pour lancer ou passer, lecture/pause pour la pause.
const $ = (s) => document.querySelector(s), id = Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => b.toString(16).padStart(2, '0')).join(''), video = $('video'); let pc = null, file = [], muette = false, minuterie = 0;
const dire = (m) => fetch('/api/image', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Guz': 'tele' }, body: JSON.stringify({ de: id, ...m }) }).catch(() => {});
const etat = (titre, texte) => { $('#attente').hidden = false; $('#attente h1').textContent = titre; $('#attente p').innerHTML = texte; };
const CONSIGNE = 'Sur le PC, ouvre GUZ dans Chrome, appuie sur <kbd>C</kbd>, puis choisis <b>Partager</b>.';
function bonjour() { clearTimeout(minuterie); etat('La télé est prête', CONSIGNE); dire({ type: 'bonjour' }); minuterie = setTimeout(() => { if (!pc) bonjour(); }, 12000); }
function finir() { if (pc) { pc.ontrack = pc.onicecandidate = pc.onconnectionstatechange = null; pc.close(); pc = null; } file = []; video.srcObject = null; document.body.classList.remove('image'); }
async function jouer() { try { video.muted = false; await video.play(); muette = false; } catch { video.muted = true; muette = true; await video.play().catch(() => {}); } $('#son').hidden = !muette; }
async function offre(sdp) {
  finir(); clearTimeout(minuterie); etat('L\'image arrive', 'Encore une seconde.'); const p = pc = new RTCPeerConnection({ iceServers: [], bundlePolicy: 'max-bundle' });
  p.ontrack = (e) => { try { e.receiver.jitterBufferTarget = 0; } catch { /* vieux navigateur */ } if ('playoutDelayHint' in e.receiver) e.receiver.playoutDelayHint = 0; if (video.srcObject !== e.streams[0]) { video.srcObject = e.streams[0]; jouer(); } };
  p.onicecandidate = (e) => { if (e.candidate) dire({ type: 'candidat', c: e.candidate.toJSON() }); };
  p.onconnectionstatechange = () => { if (p !== pc) return; if (p.connectionState === 'failed' || p.connectionState === 'closed') { finir(); etat('L\'image s\'est coupée', 'Elle revient toute seule.'); setTimeout(bonjour, 1200); } };
  await p.setRemoteDescription({ type: 'offer', sdp }); for (const c of file.splice(0)) await p.addIceCandidate(c).catch(() => {}); await p.setLocalDescription(await p.createAnswer()); dire({ type: 'reponse', sdp: p.localDescription.sdp });
}
video.addEventListener('playing', () => { document.body.classList.add('image'); $('#attente').hidden = true; });
const source = new EventSource('/flux-image?qui=tele&id=' + id); let ouvert = false;
source.addEventListener('open', () => { if (!pc || pc.connectionState !== 'connected') bonjour(); ouvert = true; }); source.addEventListener('error', () => { if (ouvert && !document.body.classList.contains('image')) etat('Le PC ne répond plus', 'Relance GUZ sur le PC, la télé se reconnecte toute seule.'); });
source.addEventListener('image', async (e) => {
  const m = JSON.parse(e.data); if (m.type === 'offre') offre(m.sdp).catch((x) => { console.warn(x); finir(); setTimeout(bonjour, 1500); });
  else if (m.type === 'candidat') { if (pc && pc.remoteDescription) pc.addIceCandidate(m.c).catch(() => {}); else file.push(m.c); } else if (m.type === 'pret') bonjour(); else if (m.type === 'fin') { finir(); bonjour(); } else if (m.type === 'patience') etat('La télé est prête', CONSIGNE);
});
/** l'appli de l'Android TV appelle cette fonction ; dans un navigateur, le clavier fait pareil */
window.surTouche = (t) => { if (muette && document.body.classList.contains('image')) { jouer(); return; } if (!document.body.classList.contains('image')) { if (t === 'ok') bonjour(); return; } if (['ok', 'pause', 'haut', 'bas', 'menu'].includes(t)) dire({ type: 'touche', touche: t }); };
if (!new URLSearchParams(location.search).get('appli')) addEventListener('keydown', (e) => { const t = { Enter: 'ok', ' ': 'ok', MediaPlayPause: 'pause', p: 'pause', ArrowUp: 'haut', ArrowDown: 'bas' }[e.key]; if (t) { e.preventDefault(); surTouche(t); } if (e.key === 'f') document.documentElement.requestFullscreen().catch(() => {}); });
document.addEventListener('click', () => { if (muette) jouer(); }); addEventListener('pagehide', () => { navigator.sendBeacon('/api/image', new Blob([JSON.stringify({ de: id, type: 'adieu' })], { type: 'application/json' })); });
if (navigator.wakeLock) { const veiller = () => navigator.wakeLock.request('screen').catch(() => {}); veiller(); document.addEventListener('visibilitychange', () => { if (!document.hidden) veiller(); }); }
window.telePrete = { get pc() { return pc; }, get muette() { return muette; } };
