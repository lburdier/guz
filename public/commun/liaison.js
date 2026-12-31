// GUZ — la liaison avec le PC du jeu, la même pour la télé et les téléphones.
// Le PC envoie un battement par seconde. Plusieurs battements manqués : la liaison est morte, même si le navigateur la croit vivante
// (le wifi d'un téléphone se tait sans prévenir). On la refait aussitôt, et l'état complet de la partie revient avec elle.
import { VERSION } from '/commun/version.js';
const SILENCE = 3000, ATTENTE = [1200, 1200, 1800, 2600, 4000], ESSAIS = [1600, 2400, 3600], cle = () => Math.random().toString(36).slice(2, 12), pause = (ms) => new Promise((ok) => setTimeout(ok, ms));

/**
 * pid : fonction qui rend l'identifiant (« tv », ou celui du joueur) ; surEtat(avant, apres) ; surFx(effet) ;
 * surCoupure(coupee, depuis) : la liaison vient de lâcher, ou de revenir ; battre : donner signe de vie au PC (les téléphones) ;
 * autres : { evenement: fonction }, pour les messages que tout le monde ne reçoit pas
 */
export function creerLiaison({ pid, surEtat, surFx, surCoupure = () => {}, battre = false, autres = {}, suite = () => '' }) {
  let flux = null, signe = performance.now(), ecarts = [], decalage = Date.now() - performance.now(), etat = null, coupeeA = 0, pouls = false, dernierBattement = 0, relance = 0, tours = 0, recu = false, essai = 0;
  // l'heure du PC, et l'heure de la partie : la même, sauf en pause, où elle s'arrête
  const heure = () => performance.now() + decalage, maintenant = () => { const h = heure(); return etat && etat.pause ? Math.min(h, etat.pause.depuis) : h; };
  /** le message le plus rapide des dernières secondes donne l'heure la plus juste : un message en retard ne retarde plus l'horloge */
  function accorder(t) { const n = performance.now(); ecarts = ecarts.filter((x) => n - x[1] < 40000).slice(-50); ecarts.push([t - n, n]); decalage = Math.max(...ecarts.map((x) => x[0])); }
  function vivant() { signe = performance.now(); recu = true; essai = 0; if (coupeeA) { const d = signe - coupeeA; coupeeA = 0; tours = 0; surCoupure(false, d); } }
  const couper = () => { if (!coupeeA) { coupeeA = performance.now(); surCoupure(true, 0); } };

  function brancher() {
    if (flux) flux.close(); clearTimeout(relance); signe = performance.now(); recu = false;
    const f = flux = new EventSource(`/flux?pid=${encodeURIComponent(pid() || '')}&v=${VERSION}${suite()}`), ecouter = (nom, fn) => f.addEventListener(nom, (ev) => { if (f !== flux) return; vivant(); fn(JSON.parse(ev.data)); });
    ecouter('etat', (e) => {
      accorder(e.maintenant); const p = etat; if (!e.themes) e.themes = p ? p.themes : []; if (!e.historique) e.historique = p ? p.historique : null; pouls = !!e.pouls; etat = e; surEtat(p, e);
    });
    ecouter('pouls', (x) => { accorder(x.t); });
    ecouter('fx', surFx); for (const [nom, fn] of Object.entries(autres)) ecouter(nom, fn);
    f.onerror = () => { if (f !== flux) return; if (performance.now() - signe > 700) couper(); if (f.readyState === 2) { clearTimeout(relance); relance = setTimeout(brancher, Math.min(4000, 500 + 400 * tours++)); } };
  }
  function surveiller() {
    if (!flux || document.hidden) return; const n = performance.now(), muet = n - signe; if (pouls && recu && muet > 2300) couper();
    // le navigateur garde de vieilles liaisons en réserve, mortes elles aussi : tant que rien ne répond, on insiste vite.
    // l'image a pu bloquer la page un instant : on laisse arriver les messages en attente avant de conclure
    if (muet > (recu ? (pouls ? SILENCE : 1e9) : ATTENTE[Math.min(essai, ATTENTE.length - 1)])) { const s = signe; setTimeout(() => { if (signe === s && flux) { essai++; couper(); brancher(); } }, 200); }
    if (battre && pid() && n - dernierBattement > (coupeeA ? 1500 : 4000)) { dernierBattement = n; battement(); }
  }
  /** un signe de vie, qui garde aussi le wifi du téléphone éveillé */
  async function battement() {
    const c = new AbortController(), m = setTimeout(() => c.abort(), 3000), t = performance.now();
    try { const r = await fetch('/api/ici?pid=' + encodeURIComponent(pid()), { signal: c.signal, cache: 'no-store' }).then((x) => x.json()); api.trajet = Math.round(performance.now() - t); accorder(r.t); if (coupeeA && flux && flux.readyState !== 0) brancher(); } catch { /* le prochain passera */ } finally { clearTimeout(m); }
  }
  setInterval(surveiller, 300);
  // on revient sur la page : on vérifie tout de suite, sans attendre trois secondes
  document.addEventListener('visibilitychange', () => { if (document.hidden || !flux) return; dernierBattement = 0; if (flux.readyState !== 1 || performance.now() - signe > 1600) brancher(); surveiller(); });
  addEventListener('online', () => { if (flux) brancher(); });

  /** une action part avec une clé : si le wifi perd la réponse, on renvoie, et le PC ne la compte qu'une fois. L'heure du doigt voyage avec. */
  async function agir(a, extra, { patient = true, delai = 0, force = false } = {}) {
    if (api.enVeille && !force) return { ok: false, veille: true };                      // une autre page mène l'émission
    const corps = JSON.stringify(Object.assign({ pid: pid(), a, k: cle(), t: Math.round(heure()), v: VERSION }, extra));
    for (let i = 0; ; i++) {
      const c = new AbortController(), m = setTimeout(() => c.abort(), delai || ESSAIS[i]);
      try { const r = await fetch('/api/action', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: corps, signal: c.signal }); return await r.json(); }
      catch { if (!patient || i >= ESSAIS.length - 1) return { ok: false, perdu: true }; if (flux && performance.now() - signe > 1500) brancher(); await pause(150 + 250 * i); }
      finally { clearTimeout(m); }
    }
  }
  const api = { brancher, agir, heure, maintenant, trajet: 0, enVeille: false, fermer() { if (flux) flux.close(); flux = null; clearTimeout(relance); }, essai(e) { this.fermer(); etat = e; decalage = Date.now() - performance.now(); }, get relie() { return !!flux && flux.readyState === 1 && !coupeeA; }, get etat() { return etat; } };
  return api;
}
