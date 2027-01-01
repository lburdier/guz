// GUZ — le code de la partie. Six chiffres qui contiennent l'adresse du PC sur le wifi de la maison : celui qui les tape la retrouve tout seul, rien ne passe par Internet.
// Un treizième du code sert à repérer les fautes de frappe. Les réseaux moins courants donnent un code de dix chiffres.
const PORT = 3000, PORTS = 21, CONTROLE = 15, COURT = 65536;
const inverse = (a, m) => { let [r, s] = [m, a], [u, v] = [0, 1]; while (s) { const q = Math.floor(r / s); [r, s] = [s, r - q * s]; [u, v] = [v, u - q * v]; } return ((u % m) + m) % m; };
// les familles d'adresses privées, avec leur taille : 192.168.x.y, 10.x.y.z, 172.16-31.x.y, 100.64-127.x.y, 169.254.x.y
const FAMILLES = [[65536, (n) => [192, 168, n >> 8, n & 255], (o) => (o[0] === 192 && o[1] === 168 ? o[2] * 256 + o[3] : -1)], [16777216, (n) => [10, (n >> 16) & 255, (n >> 8) & 255, n & 255], (o) => (o[0] === 10 ? o[1] * 65536 + o[2] * 256 + o[3] : -1)],
  [1048576, (n) => [172, 16 + (n >> 16), (n >> 8) & 255, n & 255], (o) => (o[0] === 172 && o[1] >= 16 && o[1] < 32 ? (o[1] - 16) * 65536 + o[2] * 256 + o[3] : -1)], [4194304, (n) => [100, 64 + (n >> 16), (n >> 8) & 255, n & 255], (o) => (o[0] === 100 && o[1] >= 64 && o[1] < 128 ? (o[1] - 64) * 65536 + o[2] * 256 + o[3] : -1)],
  [65536, (n) => [169, 254, n >> 8, n & 255], (o) => (o[0] === 169 && o[1] === 254 ? o[2] * 256 + o[3] : -1)]];
const TOTAL = FAMILLES.reduce((a, f) => a + f[0], 0) * PORTS, MC = 25173, ML = 7654321, controle = (n) => (n * 7 + Math.floor(n / 11) + 4) % CONTROLE;
const grouper = (t) => t.replace(/(\d)(?=(\d{3})+$)/g, '$1\u00a0');

/** « http://192.168.1.20:3000/m » donne « 482 913 » ; null si l'adresse n'est pas celle d'un réseau privé */
export function codeDe(url) {
  const m = /(\d+)\.(\d+)\.(\d+)\.(\d+)(?::(\d+))?/.exec(url || ''); if (!m) return null; const o = m.slice(1, 5).map(Number), p = (m[5] ? Number(m[5]) : 80) - PORT; if (o.some((x) => x > 255) || p < 0 || p >= PORTS) return null;
  const c = FAMILLES[0][2](o); if (c >= 0 && !p) { const n = (c * MC + 13849) % COURT; return grouper(String(n * CONTROLE + controle(n)).padStart(6, '0')); }
  let debut = 0; for (const [taille, , lire] of FAMILLES) { const i = lire(o); if (i >= 0) { const n = ((debut + i) * PORTS + p) % TOTAL, x = Number((BigInt(n) * BigInt(ML) + 91n) % BigInt(TOTAL)); return grouper(String(x * CONTROLE + controle(x)).padStart(10, '0')); } debut += taille; } return null;
}
/** « 482 913 » donne « http://192.168.1.20:3000 » ; null si le code est faux */
export function lireCode(texte) {
  const t = String(texte || '').replace(/\D/g, ''), court = t.length === 6; if (!court && t.length !== 10) return null; const v = Number(t), n = Math.floor(v / CONTROLE), M = court ? COURT : TOTAL; if (n >= M || v % CONTROLE !== controle(n)) return null;
  if (court) { const i = ((n - 13849 + COURT) * inverse(MC, COURT)) % COURT; return `http://${FAMILLES[0][1](i).join('.')}:${PORT}`; }
  const x = Number(((BigInt(n) - 91n + BigInt(M)) * BigInt(inverse(ML, M))) % BigInt(M)), p = x % PORTS; let i = Math.floor(x / PORTS); for (const [taille, ecrire] of FAMILLES) { if (i < taille) return `http://${ecrire(i).join('.')}:${PORT + p}`; i -= taille; } return null;
}
