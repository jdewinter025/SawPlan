// Génère build/icon.ico (16 à 256 px) et build/icon.png sans outil externe.
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const SHEET = [0xea, 0xdc, 0xc2], EDGE = [0xa8, 0x8b, 0x5a], ACC = [0x1d, 0x6b, 0x57];
const mix = (a, b, t) => a.map((v, i) => Math.round(v * t + b[i] * (1 - t)));
// Formes sur une grille de 256 : [x0, y0, x1, y1, couleur, rayon]
const SHAPES = [
  [10, 40, 246, 216, EDGE, 18],
  [20, 50, 236, 206, SHEET, 10],
  [32, 62, 126, 140, ACC, 3],
  [136, 62, 224, 140, mix(ACC, SHEET, 0.62), 3],
  [32, 150, 224, 194, mix(ACC, SHEET, 0.36), 3],
];
function inside(x, y, [x0, y0, x1, y1, , r]) {
  if (x < x0 || x > x1 || y < y0 || y > y1) return false;
  const cx = Math.min(Math.max(x, x0 + r), x1 - r), cy = Math.min(Math.max(y, y0 + r), y1 - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}
function render(S) {
  const px = Buffer.alloc(S * S * 4), N = 4;
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let sy = 0; sy < N; sy++) for (let sx = 0; sx < N; sx++) {
      const x = (i + (sx + 0.5) / N) * 256 / S, y = (j + (sy + 0.5) / N) * 256 / S;
      let c = null; for (const s of SHAPES) if (inside(x, y, s)) c = s[4];
      if (c) { r += c[0]; g += c[1]; b += c[2]; a++; }
    }
    const k = (j * S + i) * 4;
    if (a) { px[k] = r / a; px[k + 1] = g / a; px[k + 2] = b / a; px[k + 3] = Math.round(a / (N * N) * 255); }
  }
  return px;
}
const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc32 = buf => { let c = -1; for (const v of buf) c = CRC[(c ^ v) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(S) {
  const px = render(S), raw = Buffer.alloc((S * 4 + 1) * S);
  for (let j = 0; j < S; j++) { raw[j * (S * 4 + 1)] = 0; px.copy(raw, j * (S * 4 + 1) + 1, j * S * 4, (j + 1) * S * 4); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(S, 0); ihdr.writeUInt32BE(S, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
const sizes = [16, 24, 32, 48, 64, 128, 256], imgs = sizes.map(png);
const head = Buffer.alloc(6 + 16 * sizes.length); head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4);
let off = head.length;
sizes.forEach((s, i) => {
  const e = 6 + i * 16; head[e] = s >= 256 ? 0 : s; head[e + 1] = s >= 256 ? 0 : s;
  head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6); head.writeUInt32LE(imgs[i].length, e + 8); head.writeUInt32LE(off, e + 12); off += imgs[i].length;
});
const dir = path.join(__dirname, '..', 'build');
fs.writeFileSync(path.join(dir, 'icon.ico'), Buffer.concat([head, ...imgs]));
fs.writeFileSync(path.join(dir, 'icon.png'), imgs[sizes.length - 1]);
console.log('icône générée');
