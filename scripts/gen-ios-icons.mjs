// Generates the PIXEL ESCAPE app icon + launch logo as crisp pixel-art PNGs (no image tools needed).
// Outputs: ios/App/Assets.xcassets/AppIcon.appiconset, LaunchLogo.imageset and assets/apple-touch-icon.png.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

const ROOT = process.cwd();
const GRID = 64;
const C = {
  bg: '#0d1220', panel: '#111a30', scene: '#1a2646', outline: '#2a1512', brick: '#733c31', brickLight: '#82463a',
  floor: '#6e717b', floorLight: '#8d9099', metal: '#b8c1d1', metalLight: '#eef2f8', metalDark: '#6a7489',
  frame: '#f0a638', frameLight: '#ffd27a', gold: '#ffd257', goldShine: '#fff3b0', keyOutline: '#2a1a08',
  hole: '#1a2646',
};

const rgbCache = new Map();
function rgb(hex) {
  const key = hex.replace('#', '');
  if (!rgbCache.has(key)) {
    rgbCache.set(key, [parseInt(key.slice(0, 2), 16), parseInt(key.slice(2, 4), 16), parseInt(key.slice(4, 6), 16)]);
  }
  return rgbCache.get(key);
}

function inRounded(x, y, left, top, size, radius) {
  if (x < left || y < top || x >= left + size || y >= top + size) return false;
  const cx = Math.min(Math.max(x, left + radius), left + size - radius);
  const cy = Math.min(Math.max(y, top + radius), top + size - radius);
  const dx = x - cx, dy = y - cy;
  return dx * dx + dy * dy <= radius * radius;
}

function drawIcon(transparent) {
  const px = new Uint8Array(GRID * GRID * 4);
  const set = (x, y, hex, a = 255) => {
    if (x < 0 || y < 0 || x >= GRID || y >= GRID) return;
    const [r, g, b] = rgb(hex);
    const i = (y * GRID + x) * 4;
    px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = a;
  };
  const rect = (x, y, w, h, hex) => {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) set(xx, yy, hex);
  };
  const mixed = (x, y, hex, alpha) => {
    if (x < 0 || y < 0 || x >= GRID || y >= GRID) return;
    const [r, g, b] = rgb(hex);
    const i = (y * GRID + x) * 4;
    px[i] = Math.round(px[i] * (1 - alpha) + r * alpha);
    px[i + 1] = Math.round(px[i + 1] * (1 - alpha) + g * alpha);
    px[i + 2] = Math.round(px[i + 2] * (1 - alpha) + b * alpha);
    if (px[i + 3] === 0) px[i + 3] = 255;
  };

  // Full-bleed opaque background for the app icon; transparent corners for the launch logo.
  if (!transparent) rect(0, 0, GRID, GRID, C.bg);

  // Rounded orange frame + dark inner bezel.
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      const pxX = x + 0.5, pxY = y + 0.5;
      if (inRounded(pxX, pxY, 4, 4, 56, 13)) set(x, y, C.frame);
      if (inRounded(pxX, pxY, 7, 7, 50, 10)) set(x, y, C.panel);
    }
  }
  // Frame highlight on the top-left edge.
  for (let y = 4; y < 60; y++) for (let x = 4; x < 60; x++) {
    const pxX = x + 0.5, pxY = y + 0.5;
    if (inRounded(pxX, pxY, 4, 4, 56, 13) && !inRounded(pxX, pxY, 6.2, 6.2, 51.6, 11.5)) {
      if (x < 34 && y < 22) set(x, y, C.frameLight);
    }
  }

  // Inner scene: brick wall + concrete floor.
  rect(10, 10, 44, 27, C.brick);
  rect(10, 37, 44, 17, C.floor);
  rect(10, 37, 44, 2, C.floorLight);
  for (const y of [17, 24, 31]) rect(10, y, 44, 1, C.outline);
  for (const x of [25, 40]) rect(x, 10, 1, 7, C.outline);
  for (const x of [17, 32, 47]) rect(x, 18, 1, 6, C.outline);
  for (const x of [25, 40]) rect(x, 25, 1, 6, C.outline);
  for (const x of [17, 32, 47]) rect(x, 32, 1, 5, C.outline);
  // Sun-bleached brick accents.
  rect(12, 12, 6, 2, C.brickLight); rect(33, 12, 5, 2, C.brickLight);
  rect(19, 19, 5, 2, C.brickLight); rect(43, 19, 4, 2, C.brickLight);
  rect(12, 26, 5, 2, C.brickLight); rect(35, 26, 6, 2, C.brickLight);
  rect(20, 33, 5, 2, C.brickLight); rect(41, 33, 5, 2, C.brickLight);
  // Floor tile seams.
  rect(21, 40, 1, 14, '#5b5f69'); rect(37, 40, 1, 14, '#5b5f69'); rect(10, 45, 44, 1, '#5b5f69');

  // Searchlight beam (subtle warm wash from the top-left corner).
  for (let y = 10; y < 54; y++) {
    const t = (y - 10) / 43;
    const start = 10 + Math.round(t * 8);
    const end = 22 + Math.round(t * 22);
    for (let x = start; x < end; x++) mixed(x, y, '#ffe08a', 0.10);
  }

  // Gate bars.
  rect(13, 13, 38, 3, C.metal);
  rect(13, 13, 38, 1, C.metalLight);
  rect(13, 15, 38, 1, '#8e9ab0');
  rect(13, 13, 3, 39, C.metal);
  rect(13, 13, 1, 39, C.metalLight);
  rect(48, 13, 3, 39, C.metal);
  rect(48, 13, 1, 39, C.metalLight);
  rect(13, 50, 38, 2, C.metal);
  rect(13, 50, 38, 1, C.metalLight);
  for (const x of [19, 25, 36, 42]) {
    rect(x, 16, 2, 34, C.metal);
    rect(x, 16, 1, 34, C.metalLight);
  }
  // Broken center bars – the way out.
  rect(30, 16, 2, 9, C.metalDark);
  rect(31, 25, 2, 2, C.metalDark);
  rect(32, 29, 2, 21, C.metalDark);
  rect(30, 27, 4, 2, C.frame);

  // Golden key.
  rect(35, 40, 10, 10, C.keyOutline);
  rect(44, 43, 11, 5, C.keyOutline);
  rect(50, 48, 4, 3, C.keyOutline);
  rect(47, 48, 3, 2, C.keyOutline);
  rect(36, 41, 8, 8, C.gold);
  rect(38, 43, 3, 3, C.hole);
  rect(44, 44, 10, 3, C.gold);
  rect(50, 48, 3, 2, C.gold);
  rect(47, 48, 2, 2, C.gold);
  rect(37, 42, 2, 1, C.goldShine);
  rect(45, 44, 4, 1, C.goldShine);

  return px;
}

// ------------------------------------------------------------------ PNG encoder
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  typeBuf.copy(out, 4);
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 8 + data.length);
  return out;
}

function encodePng(grid, size, withAlpha) {
  const bpp = withAlpha ? 4 : 3;
  const raw = Buffer.alloc((size * bpp + 1) * size);
  for (let y = 0; y < size; y++) {
    const sy = Math.min(GRID - 1, Math.floor((y * GRID) / size));
    const rowStart = y * (size * bpp + 1);
    raw[rowStart] = 0;
    for (let x = 0; x < size; x++) {
      const sx = Math.min(GRID - 1, Math.floor((x * GRID) / size));
      const si = (sy * GRID + sx) * 4;
      const di = rowStart + 1 + x * bpp;
      raw[di] = grid[si];
      raw[di + 1] = grid[si + 1];
      raw[di + 2] = grid[si + 2];
      if (withAlpha) raw[di + 3] = grid[si + 3];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = withAlpha ? 6 : 2; // RGBA or RGB
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ------------------------------------------------------------------ write outputs
const opaqueIcon = drawIcon(false);
const transparentLogo = drawIcon(true);

const appIconDir = join(ROOT, 'ios', 'App', 'Assets.xcassets', 'AppIcon.appiconset');
rmSync(appIconDir, { recursive: true, force: true });
mkdirSync(appIconDir, { recursive: true });

const iconFiles = [];
const entries = [];
const addEntry = (idiom, sizePt, scale, pixels) => {
  const filename = `AppIcon-${idiom}-${pixels}.png`;
  iconFiles.push({ pixels, filename });
  entries.push({ idiom, scale, size: sizePt, filename });
};
const scales = { '1x': 1, '2x': 2, '3x': 3 };
for (const [sizePt, pixelsByScale] of Object.entries({ '20x20': { '1x': 20, '2x': 40, '3x': 60 }, '29x29': { '1x': 29, '2x': 58, '3x': 87 }, '40x40': { '1x': 40, '2x': 80, '3x': 120 }, '60x60': { '2x': 120, '3x': 180 } })) {
  for (const [scale, pixels] of Object.entries(pixelsByScale)) addEntry('iphone', sizePt, scale, pixels);
}
for (const [sizePt, pixelsByScale] of Object.entries({ '20x20': { '1x': 20, '2x': 40 }, '29x29': { '1x': 29, '2x': 58 }, '40x40': { '1x': 40, '2x': 80 }, '76x76': { '1x': 76, '2x': 152 }, '83.5x83.5': { '2x': 167 } })) {
  for (const [scale, pixels] of Object.entries(pixelsByScale)) addEntry('ipad', sizePt, scale, pixels);
}
addEntry('ios-marketing', '1024x1024', '1x', 1024);

for (const { pixels, filename } of iconFiles) {
  writeFileSync(join(appIconDir, filename), encodePng(opaqueIcon, pixels, false));
}
writeFileSync(join(appIconDir, 'Contents.json'), `${JSON.stringify({ images: entries, info: { author: 'xcode', version: 1 } }, null, 2)}\n`);

const launchDir = join(ROOT, 'ios', 'App', 'Assets.xcassets', 'LaunchLogo.imageset');
mkdirSync(launchDir, { recursive: true });
writeFileSync(join(launchDir, 'LaunchLogo.png'), encodePng(transparentLogo, 140, true));
writeFileSync(join(launchDir, 'LaunchLogo@2x.png'), encodePng(transparentLogo, 280, true));
writeFileSync(join(launchDir, 'LaunchLogo@3x.png'), encodePng(transparentLogo, 420, true));

const assetsDir = join(ROOT, 'assets');
mkdirSync(assetsDir, { recursive: true });
writeFileSync(join(assetsDir, 'apple-touch-icon.png'), encodePng(opaqueIcon, 180, false));
writeFileSync(join(assetsDir, 'app-icon-1024.png'), encodePng(opaqueIcon, 1024, false));

console.log(`iOS icons generated: ${iconFiles.size} app icon sizes, launch logo (140/280/420), apple-touch-icon.png, app-icon-1024.png`);
