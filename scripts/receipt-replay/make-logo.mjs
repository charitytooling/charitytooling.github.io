// Draws a made-up logo as a PNG: a sun rising over two hills. No real
// organization's mark; drawn here from circles and curves.
//   node make-logo.mjs out.png
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';

const W = 600;
const H = 240;
const SS = 3; // supersampling, for smooth edges

const WHITE = [255, 255, 255];
const SUN = [232, 163, 23];
const HILL_FAR = [38, 110, 105];
const HILL_NEAR = [22, 66, 78];

function colourAt(x, y) {
  // Hills: two sines along the bottom.
  const near = 178 + 26 * Math.sin((x - 60) / 95);
  const far = 150 + 30 * Math.sin((x + 140) / 120);
  const inPanel = x >= 12 && x <= W - 12 && y <= H - 12;
  if (!inPanel) return WHITE;
  if (y >= near) return HILL_NEAR;
  if (y >= far) return HILL_FAR;
  // The sun, and its rays.
  const dx = x - 300;
  const dy = y - 150;
  const r = Math.hypot(dx, dy);
  if (r <= 62) return SUN;
  if (r >= 78 && r <= 128 && dy < 0) {
    const angle = Math.atan2(-dy, dx); // 0..pi
    const slot = (angle / Math.PI) * 9;
    if (Math.abs(slot - Math.round(slot)) < 0.16 && Math.round(slot) >= 1 && Math.round(slot) <= 8) return SUN;
  }
  return WHITE;
}

const raw = Buffer.alloc((W * 3 + 1) * H);
for (let y = 0; y < H; y += 1) {
  raw[y * (W * 3 + 1)] = 0;
  for (let x = 0; x < W; x += 1) {
    const sum = [0, 0, 0];
    for (let sy = 0; sy < SS; sy += 1) {
      for (let sx = 0; sx < SS; sx += 1) {
        const c = colourAt(x + (sx + 0.5) / SS, y + (sy + 0.5) / SS);
        sum[0] += c[0]; sum[1] += c[1]; sum[2] += c[2];
      }
    }
    const at = y * (W * 3 + 1) + 1 + x * 3;
    raw[at] = Math.round(sum[0] / (SS * SS));
    raw[at + 1] = Math.round(sum[1] / (SS * SS));
    raw[at + 2] = Math.round(sum[2] / (SS * SS));
  }
}

const table = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = table[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const sum = Buffer.alloc(4);
  sum.writeUInt32BE(crc(body));
  return Buffer.concat([len, body, sum]);
};
const head = Buffer.alloc(13);
head.writeUInt32BE(W, 0);
head.writeUInt32BE(H, 4);
head[8] = 8; head[9] = 2; // 8 bits, RGB
writeFileSync(process.argv[2], Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', head),
  chunk('IDAT', deflateSync(raw, { level: 9 })),
  chunk('IEND', Buffer.alloc(0)),
]));
