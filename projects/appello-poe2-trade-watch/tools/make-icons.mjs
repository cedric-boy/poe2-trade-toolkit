// Generates the extension icons (16/48/128 px PNG) — dark rounded square with
// an amber lightning bolt. Pure node (zlib + hand-rolled PNG encoder).
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const crcTable = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function encodePng(size, rgba) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0; // filter: none
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;  // bit depth
  ihdr[9] = 6;  // colour type RGBA
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// --- shapes in normalised [0,1] coords ---
const inRoundRect = (x, y, r) => {
  const r0 = r;
  if (x < r0 && y < r0) return (r0 - x) ** 2 + (r0 - y) ** 2 <= r0 * r0;
  if (x > 1 - r0 && y < r0) return (x - (1 - r0)) ** 2 + (r0 - y) ** 2 <= r0 * r0;
  if (x < r0 && y > 1 - r0) return (r0 - x) ** 2 + (y - (1 - r0)) ** 2 <= r0 * r0;
  if (x > 1 - r0 && y > 1 - r0) return (x - (1 - r0)) ** 2 + (y - (1 - r0)) ** 2 <= r0 * r0;
  return true;
};

const BOLT = [
  [0.60, 0.10], [0.30, 0.55], [0.47, 0.55], [0.38, 0.92],
  [0.72, 0.44], [0.52, 0.44], [0.66, 0.10],
];
const inBolt = (px, py) => {
  let inside = false;
  for (let i = 0, j = BOLT.length - 1; i < BOLT.length; j = i++) {
    const [xi, yi] = BOLT[i], [xj, yj] = BOLT[j];
    if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};

const COL = {
  bg: [20, 22, 26],
  ring: [45, 108, 223],
  bolt: [240, 198, 116],
};

function render(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const SS = 4; // supersampling
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const nx = (x + (sx + 0.5) / SS) / size;
          const ny = (y + (sy + 0.5) / SS) / size;
          if (!inRoundRect(nx, ny, 0.2)) continue;
          const dx = nx - 0.5, dy = ny - 0.5;
          const dist = Math.sqrt(dx * dx + dy * dy);
          let c = COL.bg;
          if (dist > 0.36 && dist < 0.44) c = COL.ring;
          if (inBolt(nx, ny)) c = COL.bolt;
          r += c[0]; g += c[1]; b += c[2]; a += 255;
        }
      }
      const n = SS * SS;
      const o = (y * size + x) * 4;
      rgba[o] = Math.round(r / n);
      rgba[o + 1] = Math.round(g / n);
      rgba[o + 2] = Math.round(b / n);
      rgba[o + 3] = Math.round(a / n);
    }
  }
  return encodePng(size, rgba);
}

const outDir = path.resolve("extension/icons");
fs.mkdirSync(outDir, { recursive: true });
for (const size of [16, 48, 128]) {
  const file = path.join(outDir, `icon${size}.png`);
  fs.writeFileSync(file, render(size));
  console.log("wrote", file, fs.statSync(file).size, "bytes");
}
