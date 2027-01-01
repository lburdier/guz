'use strict';
const { Buffer } = require('buffer');
const tourne = (x, n) => (x << n) | (x >>> (32 - n));
function sha1(b) {
  const n = b.length, N = ((n + 8) >> 6) + 1, m = new Uint32Array(N * 16), w = new Uint32Array(80); for (let i = 0; i < n; i++) m[i >> 2] |= b[i] << (24 - (i & 3) * 8); m[n >> 2] |= 0x80 << (24 - (n & 3) * 8); m[N * 16 - 1] = n * 8;
  let A = 0x67452301, B = 0xefcdab89, C = 0x98badcfe, D = 0x10325476, E = 0xc3d2e1f0;
  for (let o = 0; o < m.length; o += 16) { let a = A, c = C, d = D, e = E, x = B; for (let i = 0; i < 80; i++) { w[i] = i < 16 ? m[o + i] : tourne(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1); const f = i < 20 ? ((x & c) | (~x & d)) + 0x5a827999 : i < 40 ? (x ^ c ^ d) + 0x6ed9eba1 : i < 60 ? ((x & c) | (x & d) | (c & d)) + 0x8f1bbcdc : (x ^ c ^ d) + 0xca62c1d6, t = (tourne(a, 5) + f + e + w[i]) | 0; e = d; d = c; c = tourne(x, 30); x = a; a = t; } A = (A + a) | 0; B = (B + x) | 0; C = (C + c) | 0; D = (D + d) | 0; E = (E + e) | 0; }
  const r = Buffer.alloc(20); [A, B, C, D, E].forEach((v, i) => r.writeInt32BE(v, i * 4)); return r;
}
module.exports = {
  randomBytes: (n) => { const b = Buffer.alloc(n); self.crypto.getRandomValues(b); return b; },
  createHash(genre) { if (genre !== 'sha1') throw new Error('empreinte ' + genre + ' absente'); const L = []; return { update(x) { L.push(typeof x === 'string' ? Buffer.from(x, 'utf8') : x); return this; }, digest(f) { const r = sha1(Buffer.concat(L)); return f ? r.toString(f) : r; } }; },
};
