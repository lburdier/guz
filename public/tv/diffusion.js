// GUZ — l'image du jeu envoyée à une autre télé de la maison : l'appli GUZ d'une Android TV, ou n'importe quel navigateur ouvert sur /tele.
// Le PC dessine, la télé montre. L'image et le son vont directement de l'un à l'autre par le wifi ou le câble ; le serveur ne sert qu'à les présenter.
export function creerDiffusion({ annoncer, touche }) {
  let capture = null, demande = false; const liens = new Map(), attente = new Set();
  const dire = (a, m) => fetch('/api/image', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Guz': 'pc' }, body: JSON.stringify({ a, ...m }) }).catch(() => {});
  const source = new EventSource('/flux-image?qui=pc'); source.addEventListener('image', (e) => { recevoir(JSON.parse(e.data)).catch((x) => console.warn('image vers la télé :', x)); });
  async function recevoir(m) {
    if (m.type === 'touche') return touche(m.touche);
    if (m.type === 'adieu') { attente.delete(m.de); return couper(m.de); }
    if (m.type === 'bonjour') { if (capture) return appeler(m.de); attente.add(m.de); annoncer('Une télé attend l\'image du jeu : appuie sur C', 9000); return dire(m.de, { type: 'patience' }); }
    const L = liens.get(m.de); if (!L) return;
    if (m.type === 'reponse') { await L.pc.setRemoteDescription({ type: 'answer', sdp: muscler(m.sdp) }); for (const c of L.file.splice(0)) await L.pc.addIceCandidate(c).catch(() => {}); L.pret = true; }
    if (m.type === 'candidat' && m.c) { if (L.pret) await L.pc.addIceCandidate(m.c).catch(() => {}); else L.file.push(m.c); }
  }
  // l'image démarre nette au lieu de monter doucement, et le son reste en stéréo
  function muscler(sdp) {
    const h = [...sdp.matchAll(/a=rtpmap:(\d+) (H264|VP9|VP8|AV1)\/90000/g)].map((x) => x[1]), plus = 'x-google-start-bitrate=14000;x-google-min-bitrate=5000;x-google-max-bitrate=32000';
    for (const n of h) sdp = new RegExp(`a=fmtp:${n} `).test(sdp) ? sdp.replace(new RegExp(`(a=fmtp:${n} [^\\r\\n]*)`), '$1;' + plus) : sdp.replace(new RegExp(`(a=rtpmap:${n} [^\\r\\n]*)`), `$1\r\na=fmtp:${n} ${plus}`);
    return sdp.replace(/(a=fmtp:\d+ [^\r\n]*useinbandfec=1)/g, '$1;stereo=1;maxaveragebitrate=192000');
  }
  async function appeler(id) {
    couper(id); const pc = new RTCPeerConnection({ iceServers: [], bundlePolicy: 'max-bundle' }), L = { pc, file: [], pret: false }; liens.set(id, L);
    for (const t of capture.getTracks()) {
      const v = t.kind === 'video', x = pc.addTransceiver(t, { direction: 'sendonly', streams: [capture], sendEncodings: v ? [{ maxBitrate: 30e6, maxFramerate: 60 }] : undefined });
      if (v) { try { const C = RTCRtpSender.getCapabilities('video').codecs, n = (c) => (/H264/i.test(c.mimeType) ? 0 : /VP8/i.test(c.mimeType) ? 1 : 2); x.setCodecPreferences(C.slice().sort((a, b) => n(a) - n(b))); } catch { /* l'ordre du navigateur */ } const p = x.sender.getParameters(); p.degradationPreference = 'balanced'; x.sender.setParameters(p).catch(() => {}); }
    }
    pc.onicecandidate = (e) => { if (e.candidate) dire(id, { type: 'candidat', c: e.candidate.toJSON() }); };
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'connected') annoncer('L\'image part sur la télé', 2600); if (pc.connectionState === 'failed') couper(id); };
    await pc.setLocalDescription(await pc.createOffer()); dire(id, { type: 'offre', sdp: pc.localDescription.sdp });
  }
  function couper(id) { const L = liens.get(id); if (!L) return; liens.delete(id); L.pc.onicecandidate = L.pc.onconnectionstatechange = null; L.pc.close(); }
  function arreter() { if (!capture) return; for (const t of capture.getTracks()) { t.onended = null; t.stop(); } capture = null; for (const id of [...liens.keys()]) { dire(id, { type: 'fin' }); couper(id); attente.add(id); } annoncer('L\'image n\'est plus envoyée à la télé'); }
  return {
    get active() { return !!capture; }, get nombre() { return liens.size; }, arreter,
    /** touche C : Chrome demande quel onglet montrer, on choisit celui-ci */
    async basculer() {
      if (capture) return arreter(); if (demande) return; if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) return annoncer('Ouvre le jeu dans Chrome sur le PC, à l\'adresse localhost', 5000);
      demande = true; let f = null; try { f = await navigator.mediaDevices.getDisplayMedia({ preferCurrentTab: true, selfBrowserSurface: 'include', surfaceSwitching: 'exclude', monitorTypeSurfaces: 'exclude', video: { frameRate: { ideal: 60 }, width: { ideal: 1920 }, height: { ideal: 1080 }, displaySurface: 'browser' }, audio: { suppressLocalAudioPlayback: true, echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); } catch { /* refusé */ } demande = false;
      if (!f) return annoncer('L\'image reste sur ce PC'); capture = f; const v = f.getVideoTracks()[0]; v.contentHint = 'motion'; v.onended = arreter;
      if (!attente.size) { dire('*', { type: 'pret' }); annoncer('C\'est prêt. Ouvre GUZ sur la télé.', 6000); } for (const id of [...attente]) { attente.delete(id); appeler(id).catch(() => {}); }
    },
  };
}
