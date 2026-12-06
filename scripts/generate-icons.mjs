import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  const combined = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(combined), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (width * 4 + 1);
    raw[rowStart] = 0; // filter type 0
    rgba.copy(raw, rowStart + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function blendPixel(buf, size, x, y, r, g, b, a) {
  if (x < 0 || y < 0 || x >= size || y >= size || a <= 0) return;
  const idx = (y * size + x) * 4;
  const srcA = a / 255;
  const dstA = buf[idx + 3] / 255;
  const outA = srcA + dstA * (1 - srcA);
  if (outA <= 0) return;
  buf[idx] = Math.round((r * srcA + buf[idx] * dstA * (1 - srcA)) / outA);
  buf[idx + 1] = Math.round((g * srcA + buf[idx + 1] * dstA * (1 - srcA)) / outA);
  buf[idx + 2] = Math.round((b * srcA + buf[idx + 2] * dstA * (1 - srcA)) / outA);
  buf[idx + 3] = Math.round(outA * 255);
}

function sdRoundedRect(px, py, cx, cy, hw, hh, rad) {
  const dx = Math.abs(px - cx) - hw + rad;
  const dy = Math.abs(py - cy) - hh + rad;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - rad;
}

function drawCrestIcon(size, maskable = false) {
  const rgba = Buffer.alloc(size * size * 4);
  const scale = maskable ? 0.72 : 0.88;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x + 0.5) / size; // 0..1
      const ny = (y + 0.5) / size; // 0..1

      // Background dark navy gradient
      const gradT = (nx * 0.4 + ny * 0.6);
      const bgR = Math.round(19 - gradT * 10);
      const bgG = Math.round(29 - gradT * 16);
      const bgB = Math.round(46 - gradT * 26);

      if (maskable) {
        blendPixel(rgba, size, x, y, bgR, bgG, bgB, 255);
      } else {
        const bgDist = sdRoundedRect(nx, ny, 0.5, 0.5, 0.48, 0.48, 0.19);
        const aa = Math.max(0, Math.min(1, 0.5 - bgDist * size));
        blendPixel(rgba, size, x, y, bgR, bgG, bgB, Math.round(aa * 255));
        // Subtle gold inner border
        const ringDist = Math.abs(sdRoundedRect(nx, ny, 0.5, 0.5, 0.44, 0.44, 0.16)) - 0.008;
        const ringAa = Math.max(0, Math.min(1, 0.5 - ringDist * size));
        blendPixel(rgba, size, x, y, 245, 158, 11, Math.round(ringAa * 110));
      }

      // Normalized crest space
      const cx = (nx - 0.5) / scale + 0.5;
      const cy = (ny - 0.5) / scale + 0.5;

      // Shield silhouette
      const inShieldTop = cy >= 0.16 && cy <= 0.52 && Math.abs(cx - 0.5) <= 0.30;
      let shieldDist = 1;
      if (cy < 0.16) {
        shieldDist = 0.16 - cy + Math.max(0, Math.abs(cx - 0.5) - 0.30);
      } else if (cy <= 0.52) {
        shieldDist = Math.abs(cx - 0.5) - 0.30;
      } else {
        const t = Math.min(1.2, (cy - 0.52) / 0.36);
        const maxW = 0.30 * Math.max(0, 1 - t * t * 0.92);
        shieldDist = Math.max(Math.abs(cx - 0.5) - maxW, cy - 0.88);
      }

      const shieldFillAa = Math.max(0, Math.min(1, 0.5 - shieldDist * size * scale));
      if (shieldFillAa > 0) {
        blendPixel(rgba, size, x, y, 14, 21, 34, Math.round(shieldFillAa * 255));
      }

      const shieldBorder = Math.abs(shieldDist) - 0.022;
      const shieldBorderAa = Math.max(0, Math.min(1, 0.5 - shieldBorder * size * scale));
      if (shieldBorderAa > 0) {
        const gR = 251 - Math.round((cy - 0.15) * 40);
        const gG = 191 - Math.round((cy - 0.15) * 75);
        const gB = 36 - Math.round((cy - 0.15) * 30);
        blendPixel(rgba, size, x, y, gR, gG, gB, Math.round(shieldBorderAa * 255));
      }

      // Football tilted -24 deg at (0.5, 0.41)
      const angle = -0.42;
      const fx = (cx - 0.5) * Math.cos(angle) - (cy - 0.40) * Math.sin(angle);
      const fy = (cx - 0.5) * Math.sin(angle) + (cy - 0.40) * Math.cos(angle);
      const ballVal = (fx / 0.165) ** 2 + (fy / 0.095) ** 2;
      const ballDist = (Math.sqrt(ballVal) - 1) * 0.11;
      const ballAa = Math.max(0, Math.min(1, 0.5 - ballDist * size * scale));
      if (ballAa > 0) {
        blendPixel(rgba, size, x, y, 180, 83, 9, Math.round(ballAa * 255));
      }
      const ballRim = Math.abs(ballDist) - 0.01;
      const ballRimAa = Math.max(0, Math.min(1, 0.5 - ballRim * size * scale));
      if (ballRimAa > 0) {
        blendPixel(rgba, size, x, y, 251, 191, 36, Math.round(ballRimAa * 255));
      }

      // Laces inside football
      if (ballVal < 0.85) {
        const mainLace = Math.abs(fy) < 0.011 && Math.abs(fx) < 0.088;
        const crossLace =
          Math.abs(fy) < 0.032 &&
          (Math.abs(fx + 0.045) < 0.008 || Math.abs(fx) < 0.008 || Math.abs(fx - 0.045) < 0.008);
        if (mainLace || crossLace) {
          blendPixel(rgba, size, x, y, 254, 243, 199, 255);
        }
      }

      // Crisp geometric "27" below football (cx in [0.33..0.67], cy in [0.56..0.75])
      const tx = cx;
      const ty = cy;
      let inGlyph = false;
      // Digit '2' on left (tx 0.34..0.48, ty 0.56..0.74)
      if (tx >= 0.34 && tx <= 0.48 && ty >= 0.56 && ty <= 0.74) {
        const topBar = ty <= 0.595;
        const rightSeg = tx >= 0.44 && ty <= 0.655;
        const midBar = ty >= 0.635 && ty <= 0.67;
        const leftSeg = tx <= 0.38 && ty >= 0.64;
        const botBar = ty >= 0.705;
        inGlyph = topBar || rightSeg || midBar || leftSeg || botBar;
      }
      // Digit '7' on right (tx 0.52..0.66, ty 0.56..0.74)
      if (tx >= 0.52 && tx <= 0.66 && ty >= 0.56 && ty <= 0.74) {
        const topBar = ty <= 0.595;
        const diagCenter = 0.64 - (ty - 0.56) * 0.55;
        const diag = Math.abs(tx - diagCenter) <= 0.022;
        inGlyph = topBar || diag;
      }
      if (inGlyph) {
        blendPixel(rgba, size, x, y, 248, 250, 252, 255);
      }

      void inShieldTop;
    }
  }
  return encodePng(size, size, rgba);
}

function createIco(pngBuffers, sizes) {
  const count = pngBuffers.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type = icon
  header.writeUInt16LE(count, 4);

  const dirEntries = [];
  let offset = 6 + count * 16;
  for (let i = 0; i < count; i++) {
    const s = sizes[i];
    const buf = pngBuffers[i];
    const entry = Buffer.alloc(16);
    entry[0] = s >= 256 ? 0 : s;
    entry[1] = s >= 256 ? 0 : s;
    entry[2] = 0;
    entry[3] = 0;
    entry.writeUInt16LE(1, 4); // planes
    entry.writeUInt16LE(32, 6); // bpp
    entry.writeUInt32LE(buf.length, 8);
    entry.writeUInt32LE(offset, 12);
    dirEntries.push(entry);
    offset += buf.length;
  }
  return Buffer.concat([header, ...dirEntries, ...pngBuffers]);
}

const publicDir = path.resolve('public');
const buildDir = path.resolve('build');
fs.mkdirSync(publicDir, { recursive: true });
fs.mkdirSync(buildDir, { recursive: true });

fs.writeFileSync(path.join(publicDir, 'pwa-192x192.png'), drawCrestIcon(192, false));
fs.writeFileSync(path.join(publicDir, 'pwa-512x512.png'), drawCrestIcon(512, false));
fs.writeFileSync(path.join(publicDir, 'pwa-maskable-512x512.png'), drawCrestIcon(512, true));
fs.writeFileSync(path.join(publicDir, 'apple-touch-icon.png'), drawCrestIcon(180, false));

const icoSizes = [16, 32, 48, 256];
const icoPngs = icoSizes.map((s) => drawCrestIcon(s, false));
const icoData = createIco(icoPngs, icoSizes);
fs.writeFileSync(path.join(buildDir, 'icon.ico'), icoData);
fs.writeFileSync(path.join(publicDir, 'favicon.ico'), icoData);
console.log('Generated PWA PNGs and Windows .ico assets.');
