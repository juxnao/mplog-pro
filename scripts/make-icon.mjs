import fs from 'node:fs';
import zlib from 'node:zlib';

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const t = Buffer.from(type);
  const sum = Buffer.alloc(4);
  sum.writeUInt32BE(crc32(Buffer.concat([t, data])));
  return Buffer.concat([len, t, data, sum]);
}
function png(size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    const row = y * (size * 4 + 1);
    raw[row] = 0;
    for (let x = 0; x < size; x++) {
      const i = row + 1 + x * 4;
      const cx = x - size / 2, cy = y - size / 2;
      let r = 9, g = 11, b = 16;
      if (Math.abs(cy) < size * 0.035 && Math.abs(cx) < size * 0.36) { r = 240; g = 180; b = 41; }
      const plate = px => Math.abs(cx - px) < size * 0.055 && Math.abs(cy) < size * 0.16;
      if (plate(-size * 0.3) || plate(size * 0.3)) { r = 229; g = 62; b = 62; }
      if (plate(-size * 0.22) || plate(size * 0.22)) { r = 206; g = 214; b = 224; }
      raw[i] = r; raw[i + 1] = g; raw[i + 2] = b; raw[i + 3] = 255;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0))
  ]);
}
fs.writeFileSync(new URL('../icon-180.png', import.meta.url), png(180));
fs.writeFileSync(new URL('../icon-512.png', import.meta.url), png(512));
