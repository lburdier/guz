// GUZ — la version des pages. La même que dans package.json (les essais le vérifient).
export const VERSION = '3.1.1';
/** Les fichiers viennent d'être mis à jour, mais le PC fait encore tourner le jeu d'avant : on le dit clairement, et la page repart toute seule dès qu'il est relancé. */
export function aJour(info, tele) {
  if (!info || !info.adresses || info.version === VERSION) return true;
  const d = document.createElement('div'); d.setAttribute('role', 'alert'); d.style.cssText = 'position:fixed;inset:0;z-index:999;display:grid;place-content:center;justify-items:center;gap:.5em;padding:8vmin;text-align:center;color:#fff;background:radial-gradient(circle at 50% 38%,#5a2fc4,#120a33 72%);font:450 clamp(17px,2.4vmin,30px)/1.4 Inter,sans-serif';
  d.innerHTML = '<b style="font:400 clamp(54px,14vmin,150px)/1 \'Bagel Fat One\',sans-serif">GUZ</b><b style="font-weight:640;font-size:1.45em;letter-spacing:-.02em">Une nouvelle version est installée</b><span style="max-width:34em">' + (tele ? 'Ferme la fenêtre noire de GUZ, puis double-clique de nouveau sur Lancer-GUZ.bat. Cette page repartira toute seule.' : 'Il faut relancer GUZ sur le PC. Cette page repartira toute seule.') + '</span>'; document.body.append(d);
  setInterval(async () => { try { if ((await (await fetch('/api/info', { cache: 'no-store' })).json()).version === VERSION) location.reload(); } catch { /* il redémarre */ } }, 2000); return false;
}
