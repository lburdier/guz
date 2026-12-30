'use strict';
// Retrouve la pochette d'un morceau : image du même nom à côté du fichier, sinon image intégrée au fichier (MP3, FLAC, M4A).
const fs = require('fs');
const path = require('path');
const IMAGES = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
const LIMITE = 24 * 1024 * 1024;

function typeImage(b) {
  if (!b || b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8) return 'image/jpeg';
  if (b.readUInt32BE(0) === 0x89504e47) return 'image/png';
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}
const image = (b) => { const type = typeImage(b); return type ? { type, donnees: b } : null; };
const synchsafe = (b, i) => ((b[i] & 127) << 21) | ((b[i + 1] & 127) << 14) | ((b[i + 2] & 127) << 7) | (b[i + 3] & 127);

function lire(fd, pos, n) {
  const b = Buffer.alloc(n);
  return b.subarray(0, fs.readSync(fd, b, 0, n, pos));
}
function sansResynchro(b) {                       // retire les 00 ajoutés après FF
  const r = Buffer.alloc(b.length); let n = 0;
  for (let i = 0; i < b.length; i++) { r[n++] = b[i]; if (b[i] === 0xff && b[i + 1] === 0) i++; }
  return r.subarray(0, n);
}
function id3(fd) {
  const t = lire(fd, 0, 10);
  if (t.length < 10 || t.toString('latin1', 0, 3) !== 'ID3') return null;
  const v = t[3], taille = synchsafe(t, 6);
  if (taille > LIMITE) return null;
  let b = lire(fd, 10, taille);
  if ((t[5] & 0x80) && v < 4) b = sansResynchro(b);
  let i = 0;
  if (t[5] & 0x40) i = v === 4 ? synchsafe(b, 0) : b.readUInt32BE(0) + 4;
  const tete = v === 2 ? 6 : 10;
  while (i + tete < b.length && b[i]) {
    const id = b.toString('latin1', i, i + (v === 2 ? 3 : 4));
    const n = v === 2 ? b.readUIntBE(i + 3, 3) : v === 4 ? synchsafe(b, i + 4) : b.readUInt32BE(i + 4);
    if (n <= 0 || i + tete + n > b.length) return null;
    if (id === 'APIC' || id === 'PIC') {
      let c = b.subarray(i + tete, i + tete + n);
      if (v === 4 && (b[i + 9] & 1)) c = c.subarray(4);
      if (v === 4 && (b[i + 9] & 2)) c = sansResynchro(c);
      const enc = c[0];
      let p = v === 2 ? 4 : c.indexOf(0, 1) + 1;   // format ou type MIME
      p += 1;                                     // nature de l'image
      if (enc === 1 || enc === 2) { while (p + 1 < c.length && (c[p] || c[p + 1])) p += 2; p += 2; } else p = c.indexOf(0, p) + 1;
      const r = image(c.subarray(p));
      if (r) return r;
    }
    i += tete + n;
  }
  return null;
}
function flac(fd) {
  let pos = 0;
  const d = lire(fd, 0, 10);
  if (d.toString('latin1', 0, 3) === 'ID3') pos = 10 + synchsafe(d, 6);
  if (lire(fd, pos, 4).toString('latin1') !== 'fLaC') return null;
  pos += 4;
  for (let k = 0; k < 64; k++) {
    const t = lire(fd, pos, 4);
    if (t.length < 4) return null;
    const n = t.readUIntBE(1, 3);
    if ((t[0] & 127) === 6 && n < LIMITE) {
      const b = lire(fd, pos + 4, n);
      let i = 4; i += 4 + b.readUInt32BE(i); i += 4 + b.readUInt32BE(i); i += 16;
      return image(b.subarray(i + 4, i + 4 + b.readUInt32BE(i)));
    }
    if (t[0] & 128) return null;
    pos += 4 + n;
  }
  return null;
}
function mp4(fd, fin) {
  const chercher = (debut, stop, route) => {
    let p = debut;
    while (p + 8 <= stop) {
      const t = lire(fd, p, 16);
      if (t.length < 8) return null;
      let n = t.readUInt32BE(0), tete = 8;
      if (n === 1 && t.length === 16) { n = Number(t.readBigUInt64BE(8)); tete = 16; } else if (n === 0) n = stop - p;
      if (n < tete) return null;
      if (t.toString('latin1', 4, 8) === route[0]) {
        if (route.length === 1) return n - tete - 8 < LIMITE ? image(lire(fd, p + tete + 8, n - tete - 8)) : null;
        return chercher(p + tete + (route[0] === 'meta' ? 4 : 0), p + n, route.slice(1));
      }
      p += n;
    }
    return null;
  };
  return chercher(0, fin, ['moov', 'udta', 'meta', 'ilst', 'covr', 'data']);
}

function pochette(fichier) {
  const base = fichier.replace(/\.[^.]+$/, '');
  for (const e of Object.keys(IMAGES)) if (fs.existsSync(base + e)) return { type: IMAGES[e], donnees: fs.readFileSync(base + e) };
  let fd;
  try {
    fd = fs.openSync(fichier, 'r');
    const ext = path.extname(fichier).toLowerCase();
    if (ext === '.flac') return flac(fd);
    if (ext === '.m4a' || ext === '.aac') return mp4(fd, fs.fstatSync(fd).size) || id3(fd);
    return id3(fd);
  } catch { return null; } finally { if (fd !== undefined) fs.closeSync(fd); }
}
module.exports = { pochette, IMAGES };
