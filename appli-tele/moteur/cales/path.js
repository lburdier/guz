'use strict';
// les chemins, à la façon de Node (barres obliques seulement)
function normalize(p) { p = String(p); const abs = p[0] === '/', fin = p.endsWith('/'), L = []; for (const x of p.split('/')) { if (!x || x === '.') continue; if (x === '..') { if (L.length && L[L.length - 1] !== '..') L.pop(); else if (!abs) L.push('..'); } else L.push(x); } let r = L.join('/'); if (fin && r) r += '/'; return abs ? '/' + r : r || '.'; }
const join = (...L) => normalize(L.filter((x) => x !== '').join('/') || '.');
const resolve = (...L) => { let r = ''; for (const x of L) r = String(x)[0] === '/' ? x : r + '/' + x; const n = normalize(r[0] === '/' ? r : '/' + r); return n.length > 1 && n.endsWith('/') ? n.slice(0, -1) : n; };
const basename = (p, ext) => { const b = String(p).replace(/\/+$/, '').split('/').pop(); return ext && b.endsWith(ext) ? b.slice(0, -ext.length) : b; };
const dirname = (p) => { const s = String(p).replace(/\/+$/, ''), i = s.lastIndexOf('/'); return i < 0 ? '.' : i === 0 ? '/' : s.slice(0, i); };
const extname = (p) => { const b = basename(p), i = b.lastIndexOf('.'); return i <= 0 ? '' : b.slice(i); };
module.exports = { normalize, join, resolve, basename, dirname, extname, sep: '/' }; module.exports.posix = module.exports;
