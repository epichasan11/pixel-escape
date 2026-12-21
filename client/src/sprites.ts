// Procedural pixel art: tiles, props, route objects and characters. No external images.
import type { Dir, NpcLook } from './types';

export const TILE = 32;

// Semantische Sprite-Farben werden vollständig aus der Kartenpalette (/assets/palettes.json) abgeleitet.
type SpritePal = Record<string, string>;
function spritePal(pal: Record<string, string>): SpritePal {
  return {
    wood: pal.wood, woodD: pal.wood2, woodL: pal.wood3,
    metal: pal.metal, metalD: pal.metalD, metalL: pal.highlight,
    dark: pal.dark, darker: pal.darker, white: pal.highlight, matt: pal.snow2, sheet: pal.snow, pillow: pal.highlight,
    red: pal.accent2, redD: pal.brick2, orange: pal.accent, yellow: pal.accent, gold: pal.accent,
    green: pal.grass, greenD: pal.grass3, blue: pal.water, blueD: pal.waterDeep, cyan: pal.water3,
    pink: pal.accent2, brown: pal.dirt, stone: pal.stone, gray: pal.concrete, leaf: pal.grass4, leafD: pal.grass3,
    trunk: pal.wood2, skin: pal.sand || pal.highlight, black: pal.darker,
  };
}

const px = (ctx: CanvasRenderingContext2D, c: string, x: number, y: number, w = 1, h = 1) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ------------------------------------------------------------------ TILES
type TileDrawer = (ctx: CanvasRenderingContext2D, pal: Record<string, string>, r: () => number) => void;

function scatter(ctx: CanvasRenderingContext2D, r: () => number, colors: string[], count: number, size = 1): void {
  for (let i = 0; i < count; i++) {
    const x = Math.floor(r() * 16), y = Math.floor(r() * 16);
    px(ctx, colors[Math.floor(r() * colors.length)], x, y, size, size);
  }
}

const TILE_DRAWERS: Record<string, TileDrawer> = {
  '.': (c, pal) => px(c, pal.void || pal.darker, 0, 0, 16, 16),
  g: (c, pal, r) => { px(c, pal.grass, 0, 0, 16, 16); scatter(c, r, [pal.grass2, pal.grass3, pal.grass4], 20); for (let i = 0; i < 4; i++) { const x = Math.floor(r() * 15), y = 4 + Math.floor(r() * 10); px(c, r() > 0.5 ? pal.grass4 : pal.grass3, x, y, 1, 2); } },
  r: (c, pal, r) => { px(c, pal.road, 0, 0, 16, 16); scatter(c, r, [pal.road2, pal.road3], 18); if (r() > 0.5) px(c, pal.roadLine || pal.accent, 7, 2, 2, 4); },
  c: (c, pal, r) => { px(c, pal.concrete, 0, 0, 16, 16); scatter(c, r, [pal.concrete2, pal.concrete3, pal.concrete4], 14); if (r() > 0.6) { px(c, pal.concrete3, 3 + Math.floor(r() * 6), 4 + Math.floor(r() * 5), 4, 1); px(c, pal.concrete3, 6 + Math.floor(r() * 5), 5 + Math.floor(r() * 5), 1, 3); } },
  t: (c, pal, r) => { px(c, pal.tarmac, 0, 0, 16, 16); scatter(c, r, [pal.tarmac2, pal.tarmac3], 22); scatter(c, r, [pal.tarmac3], 4, 2); },
  d: (c, pal, r) => { px(c, pal.dirt, 0, 0, 16, 16); scatter(c, r, [pal.dirt2, pal.dirt3], 20); if (r() > 0.55) px(c, pal.stone2 || pal.stone, Math.floor(r() * 14), Math.floor(r() * 14), 2, 1); },
  s: (c, pal, r) => { px(c, pal.sand, 0, 0, 16, 16); scatter(c, r, [pal.sand2, pal.sand3], 16); for (let y = 2; y < 16; y += 5) { px(c, pal.sand2, 2 + Math.floor(r() * 4), y, 5, 1); px(c, pal.sand3, 8 + Math.floor(r() * 3), y + 2, 4, 1); } },
  n: (c, pal, r) => { px(c, pal.snow, 0, 0, 16, 16); scatter(c, r, [pal.snow2, pal.snow3], 16); scatter(c, r, [pal.highlight], 4); px(c, pal.snow3, 3, 4 + Math.floor(r() * 6), 5, 1); },
  i: (c, pal, r) => { px(c, pal.ice, 0, 0, 16, 16); scatter(c, r, [pal.ice2, pal.ice3], 10); px(c, pal.ice3, 2, 3, 6, 1); px(c, pal.ice3, 5, 4, 4, 1); px(c, pal.highlight, 11, 9, 3, 1); px(c, pal.ice2, 3, 11, 7, 1); },
  w: (c, pal, r) => { px(c, pal.wood, 0, 0, 16, 16); for (const y of [0, 5, 10, 15]) px(c, pal.wood3, 0, y, 16, 1); px(c, pal.wood2, 1, 2, 6, 1); px(c, pal.wood2, 8, 12, 5, 1); px(c, pal.wood3, 12 + Math.floor(r() * 2), 2, 1, 1); px(c, pal.wood3, 3, 7, 1, 1); },
  W: (c, pal, r) => { px(c, pal.waterDeep || pal.water, 0, 0, 16, 16); px(c, pal.water, 0, 0, 16, 16); for (let i = 0; i < 3; i++) { const y = 2 + i * 5 + Math.floor(r() * 2); px(c, pal.water2, 1 + Math.floor(r() * 3), y, 6, 1); px(c, pal.water3, 8 + Math.floor(r() * 3), y + 1, 4, 1); } },
  b: (c, pal) => { px(c, pal.mortar, 0, 0, 16, 16); for (let row = 0; row < 5; row++) { const off = row % 2 ? 2 : -2; for (let col = -1; col < 4; col++) { const x = col * 5 + off + 1, y = row * 3 + 1; px(c, (row + col) % 3 === 0 ? pal.brick2 : (row + col) % 3 === 1 ? pal.brick : pal.brick3, Math.max(0, x), y, Math.min(4, 16 - Math.max(0, x)), 2); } } },
  x: (c, pal) => { px(c, pal.wall, 0, 0, 16, 16); px(c, pal.wall2, 0, 0, 16, 2); px(c, pal.wall3, 0, 14, 16, 2); px(c, pal.wall2, 0, 5, 16, 1); px(c, pal.wall3, 0, 10, 16, 1); px(c, pal.wall3, 7, 2, 1, 3); px(c, pal.wall3, 11, 6, 1, 4); px(c, pal.wall2, 3, 11, 1, 3); px(c, pal.wall2, 14, 11, 1, 3); },
  f: (c, pal) => { px(c, pal.fence2 || pal.metalD, 0, 0, 16, 16); px(c, pal.fence || pal.metal, 0, 0, 16, 2); px(c, pal.fence || pal.metal, 0, 14, 16, 2); for (let i = 0; i < 16; i += 4) { px(c, pal.fence || pal.metal, i, 0, 1, 16); px(c, pal.fence || pal.metal, 0, i, 16, 1); } },
  B: (c, pal) => { px(c, pal.darker || pal.dark, 0, 0, 16, 16); px(c, pal.dark, 0, 0, 16, 16); for (const x of [1, 5, 9, 13]) { px(c, pal.metalD || pal.metal, x, 0, 2, 16); px(c, pal.metal || pal.highlight, x, 0, 1, 16); } px(c, pal.metal || pal.highlight, 0, 7, 16, 1); },
  D: (c, pal) => { px(c, pal.concrete, 0, 0, 16, 16); px(c, pal.door || pal.wood, 1, 0, 14, 16); px(c, pal.door2 || pal.wood3, 2, 1, 12, 14); px(c, pal.door || pal.wood, 7, 1, 2, 14); px(c, pal.wood3 || pal.wood2, 2, 14, 12, 2); px(c, pal.accent, 5, 7, 1, 2); px(c, pal.accent, 10, 7, 1, 2); },
  k: (c, pal) => { px(c, pal.weak || pal.concrete, 0, 0, 16, 16); px(c, pal.wall3 || pal.dark, 0, 0, 16, 1); const cols = pal.weak2 || pal.dark; px(c, cols, 4, 3, 1, 4); px(c, cols, 5, 6, 3, 1); px(c, cols, 8, 7, 1, 4); px(c, cols, 9, 10, 4, 1); px(c, cols, 10, 4, 3, 1); px(c, pal.concrete4 || pal.concrete2, 2, 2, 2, 1); px(c, pal.concrete4 || pal.concrete2, 12, 12, 2, 2); },
  C: (c, pal) => { px(c, pal.cliff || pal.concrete, 0, 0, 16, 16); px(c, pal.cliff2 || pal.concrete2, 0, 0, 16, 3); px(c, pal.cliff3 || pal.dark, 2, 4, 5, 2); px(c, pal.cliff2 || pal.concrete2, 8, 6, 6, 3); px(c, pal.cliff3 || pal.dark, 3, 11, 7, 2); px(c, pal.cliff2 || pal.concrete2, 11, 12, 3, 2); },
  S: (c, pal) => { px(c, pal.stone, 0, 0, 16, 16); px(c, pal.stone3, 0, 0, 16, 1); px(c, pal.stone3, 0, 5, 16, 1); px(c, pal.stone3, 0, 10, 16, 1); px(c, pal.stone2, 4, 1, 1, 4); px(c, pal.stone2, 10, 6, 1, 4); px(c, pal.stone2, 7, 11, 1, 5); px(c, pal.stone2, 1, 12, 3, 1); },
  M: (c, pal) => { px(c, pal.metal, 0, 0, 16, 16); px(c, pal.metal2 || pal.metal, 0, 0, 16, 2); px(c, pal.metal3 || pal.metalD, 0, 14, 16, 2); px(c, pal.metal3 || pal.metalD, 0, 7, 16, 1); px(c, pal.metal3 || pal.metalD, 7, 0, 1, 16); px(c, pal.metal2 || pal.metal, 2, 3, 2, 2); px(c, pal.metal2 || pal.metal, 12, 10, 2, 2); px(c, pal.metal3 || pal.metalD, 12, 3, 2, 2); px(c, pal.metal2 || pal.metal, 2, 10, 2, 2); },
  F: (c, pal, r) => {
    // Fliesen: 2×2 Kacheln mit Fugen, Glanzkante und Dithering
    px(c, pal.concrete3 || pal.concrete2, 0, 0, 16, 16);
    for (let gy = 0; gy < 2; gy++) for (let gx = 0; gx < 2; gx++) {
      const base = (gx + gy) % 2 === 0 ? (pal.concrete2 || pal.concrete) : (pal.concrete4 || pal.concrete);
      px(c, base, gx * 8 + 1, gy * 8 + 1, 7, 7);
      px(c, pal.highlight, gx * 8 + 1, gy * 8 + 1, 5, 1);
      px(c, pal.concrete3 || pal.concrete2, gx * 8 + 1, gy * 8 + 7, 7, 1);
      if (r() > 0.55) px(c, pal.concrete3 || pal.concrete2, gx * 8 + 2 + Math.floor(r() * 4), gy * 8 + 3 + Math.floor(r() * 3), 2, 1);
    }
    scatter(c, r, [pal.concrete3 || pal.concrete2, pal.highlight], 4);
  },
  G: (c, pal, r) => {
    // Kies / Schotter
    px(c, pal.dirt2 || pal.dirt, 0, 0, 16, 16);
    scatter(c, r, [pal.stone, pal.stone2 || pal.stone, pal.stone3 || pal.stone, pal.dirt3 || pal.dirt], 34);
    for (let i = 0; i < 5; i++) px(c, pal.stone2 || pal.stone, Math.floor(r() * 15), Math.floor(r() * 15), 2, 1);
  },
};

const VARIANT_COUNT: Record<string, number> = { g: 4, c: 4, t: 4, d: 4, s: 4, n: 4, i: 3, W: 4, b: 3, x: 3, S: 3, M: 4, w: 4, C: 3, f: 4, F: 4, G: 4 };

export type TileSet = Record<string, HTMLCanvasElement[]>;

export function buildTiles(pal: Record<string, string>): TileSet {
  const out: TileSet = {};
  for (const [ch, drawFn] of Object.entries(TILE_DRAWERS)) {
    const n = VARIANT_COUNT[ch] || 1;
    const arr: HTMLCanvasElement[] = [];
    for (let v = 0; v < n; v++) {
      const cv = document.createElement('canvas');
      cv.width = 32; cv.height = 32;
      const ctx = cv.getContext('2d')!;
      ctx.imageSmoothingEnabled = false;
      ctx.scale(2, 2);
      drawFn(ctx, pal, rng(ch.charCodeAt(0) * 977 + v * 131 + 7));
      arr.push(cv);
    }
    out[ch] = arr;
  }
  return out;
}

// ------------------------------------------------------------------ PROPS
function drawBars(ctx: CanvasRenderingContext2D, P: SpritePal, x0: number, y0: number, w: number, h: number, step = 4): void {
  for (let x = x0; x < x0 + w; x += step) { px(ctx, P.metalD, x, y0, 2, h); px(ctx, P.metal, x, y0, 1, h); }
}

/**
 * Draws a prop with its top-left tile corner at the current origin (logical 16×16 units, scaled by caller).
 * Some tall props extend into negative y (canopy, tower, lamp posts).
 */
export function drawProp(ctx: CanvasRenderingContext2D, kind: string, t: number, accent: string, accent2: string, snowy: boolean, pal: Record<string, string>): void {
  const P = spritePal(pal);
  switch (kind) {
    case 'bed':
      px(ctx, P.woodD, 1, 3, 14, 12); px(ctx, P.wood, 2, 4, 12, 10);
      px(ctx, P.sheet, 2, 5, 12, 6); px(ctx, P.pillow, 3, 5, 4, 3); px(ctx, accent, 2, 10, 12, 4); px(ctx, accent2, 2, 13, 12, 1);
      px(ctx, P.woodD, 1, 1, 2, 14); px(ctx, P.woodL, 1, 1, 1, 3); break;
    case 'desk':
      px(ctx, P.woodD, 1, 4, 14, 7); px(ctx, P.wood, 2, 5, 12, 4); px(ctx, P.woodL, 2, 4, 12, 1);
      px(ctx, P.woodD, 2, 11, 2, 4); px(ctx, P.woodD, 12, 11, 2, 4); px(ctx, P.white, 9, 5, 4, 3); px(ctx, P.gray, 10, 6, 2, 1); px(ctx, P.dark, 4, 9, 4, 1); break;
    case 'locker':
      px(ctx, P.metalD, 3, 1, 10, 14); px(ctx, P.metal, 4, 2, 8, 12); px(ctx, P.metalL, 4, 2, 1, 12); px(ctx, P.metalD, 7, 2, 1, 12);
      px(ctx, P.dark, 5, 4, 2, 1); px(ctx, P.dark, 9, 4, 2, 1); px(ctx, P.yellow, 6, 8, 1, 2); px(ctx, P.yellow, 9, 8, 1, 2); px(ctx, P.metalD, 2, 14, 12, 2); break;
    case 'crate':
      px(ctx, P.woodD, 2, 3, 12, 12); px(ctx, P.wood, 3, 4, 10, 10); px(ctx, P.woodL, 3, 4, 10, 1); px(ctx, P.woodL, 3, 13, 10, 1);
      px(ctx, P.wood, 4, 5, 8, 2); ctx.save(); ctx.translate(8, 9); ctx.rotate(0.78); px(ctx, P.woodD, -4, -1, 8, 1); ctx.restore(); px(ctx, P.woodD, 2, 3, 1, 12); px(ctx, P.woodD, 13, 3, 1, 12); break;
    case 'barrel':
      px(ctx, P.metalD, 4, 2, 8, 13); px(ctx, P.metal, 5, 3, 6, 11); px(ctx, P.metalL, 5, 3, 1, 11); px(ctx, P.dark, 4, 5, 8, 1); px(ctx, P.dark, 4, 11, 8, 1); px(ctx, accent, 6, 7, 4, 2); px(ctx, P.metalD, 4, 14, 8, 2); break;
    case 'table':
      px(ctx, P.woodD, 0, 4, 16, 8); px(ctx, P.wood, 1, 5, 14, 5); px(ctx, P.woodL, 1, 4, 14, 1); px(ctx, P.woodD, 2, 12, 2, 4); px(ctx, P.woodD, 12, 12, 2, 4);
      px(ctx, P.white, 3, 6, 5, 3); px(ctx, P.metal, 10, 5, 3, 4); px(ctx, P.orange, 4, 7, 2, 1); px(ctx, P.metalL, 11, 6, 1, 2); break;
    case 'sink':
      px(ctx, P.metalD, 3, 6, 10, 7); px(ctx, P.metal, 4, 7, 8, 5); px(ctx, P.white, 5, 8, 5, 2); px(ctx, P.metalL, 3, 6, 10, 1);
      px(ctx, P.metalD, 8, 2, 2, 5); px(ctx, P.metal, 8, 2, 5, 2); px(ctx, P.cyan, 11, 4, 1, 2); px(ctx, P.metalD, 5, 13, 2, 3); px(ctx, P.metalD, 9, 13, 2, 3); break;
    case 'shower':
      px(ctx, P.metalD, 7, 1, 2, 14); px(ctx, P.metal, 3, 2, 9, 2); px(ctx, P.metalL, 4, 4, 7, 1); px(ctx, P.metalD, 2, 12, 12, 3); px(ctx, P.metal, 3, 11, 10, 1);
      { const drop = (Math.floor(t * 5) % 3); for (let i = 0; i < 4; i++) px(ctx, P.cyan, 4 + i * 2, 6 + ((drop + i * 2) % 6), 1, 2); px(ctx, P.metalD, 6, 12, 4, 2); } break;
    case 'weights':
      px(ctx, P.metalD, 1, 10, 14, 3); px(ctx, P.metal, 2, 9, 12, 2); px(ctx, P.metalD, 2, 13, 2, 3); px(ctx, P.metalD, 12, 13, 2, 3);
      px(ctx, P.metal, 6, 3, 4, 2); px(ctx, P.dark, 2, 2, 3, 4); px(ctx, P.dark, 11, 2, 3, 4); px(ctx, P.metalL, 6, 2, 4, 1); px(ctx, P.metalD, 4, 3, 8, 1); break;
    case 'treadmill':
      px(ctx, P.metalD, 1, 8, 13, 5); px(ctx, P.dark, 2, 7, 11, 3); px(ctx, P.metal, 1, 7, 13, 1); px(ctx, P.metalD, 2, 13, 2, 3); px(ctx, P.metalD, 11, 13, 2, 3);
      px(ctx, P.metalD, 12, 2, 2, 8); px(ctx, P.metal, 10, 2, 5, 2); px(ctx, P.cyan, 12, 3, 1, 1); px(ctx, P.gray, 5, 8, 3, 1); break;
    case 'bookshelf':
      px(ctx, P.woodD, 1, 1, 14, 14); px(ctx, P.wood, 2, 2, 12, 3); px(ctx, P.wood, 2, 6, 12, 3); px(ctx, P.wood, 2, 10, 12, 3);
      px(ctx, P.red, 3, 2, 1, 3); px(ctx, P.cyan, 5, 2, 1, 3); px(ctx, P.yellow, 7, 2, 2, 3); px(ctx, P.green, 10, 2, 1, 3);
      px(ctx, P.blue, 4, 6, 1, 3); px(ctx, P.pink, 6, 6, 2, 3); px(ctx, P.orange, 9, 6, 1, 3); px(ctx, P.white, 11, 6, 2, 3);
      px(ctx, P.gold, 3, 10, 1, 3); px(ctx, P.green, 5, 10, 2, 3); px(ctx, P.red, 8, 10, 1, 3); px(ctx, P.cyan, 10, 10, 2, 3); px(ctx, P.woodD, 1, 14, 14, 2); break;
    case 'medbay':
      px(ctx, P.white, 1, 3, 14, 11); px(ctx, P.sheet, 2, 4, 12, 9); px(ctx, P.metalD, 1, 14, 14, 2); px(ctx, P.metalD, 1, 1, 2, 14);
      px(ctx, P.red, 7, 5, 2, 6); px(ctx, P.red, 5, 7, 6, 2); px(ctx, P.pillow, 3, 4, 3, 3); px(ctx, P.cyan, 10, 4, 2, 2); break;
    case 'shop':
      px(ctx, P.woodD, 0, 6, 16, 9); px(ctx, P.wood, 1, 7, 14, 6); px(ctx, accent, 1, 2, 14, 4); px(ctx, P.white, 1, 2, 3, 3); px(ctx, P.white, 7, 2, 3, 3); px(ctx, P.white, 13, 2, 2, 3);
      px(ctx, P.dark, 2, 3, 14, 1); px(ctx, P.metal, 10, 9, 4, 3); px(ctx, P.yellow, 11, 10, 2, 1); px(ctx, P.gold, 4, 9, 3, 1); px(ctx, P.cyan, 5, 10, 2, 1); px(ctx, P.woodD, 2, 15, 2, 1); px(ctx, P.woodD, 12, 15, 2, 1); break;
    case 'work':
      px(ctx, P.woodD, 0, 6, 16, 4); px(ctx, P.wood, 1, 7, 14, 2); px(ctx, P.woodD, 2, 10, 2, 6); px(ctx, P.woodD, 12, 10, 2, 6);
      px(ctx, P.metal, 3, 3, 5, 3); px(ctx, P.metalL, 3, 3, 5, 1); px(ctx, P.metalD, 10, 4, 4, 1); px(ctx, P.orange, 11, 5, 2, 2); px(ctx, accent, 5, 5, 3, 1); px(ctx, P.metalL, 3, 11, 2, 2); break;
    case 'radio':
      px(ctx, P.woodD, 3, 6, 10, 8); px(ctx, P.brown, 4, 7, 8, 6); px(ctx, P.dark, 5, 8, 4, 3); px(ctx, P.metal, 5, 8, 1, 3); px(ctx, P.metalD, 6, 9, 2, 1); px(ctx, P.yellow, 10, 8, 1, 2); px(ctx, P.metalD, 11, 2, 1, 4); px(ctx, P.gray, 2, 14, 12, 1); px(ctx, P.metal, 12, 10, 1, 2); break;
    case 'newspaper':
      px(ctx, P.white, 2, 4, 12, 10); px(ctx, P.metal, 2, 4, 12, 1); px(ctx, P.gray, 4, 6, 8, 2); px(ctx, P.gray, 4, 9, 3, 3); px(ctx, P.gray, 8, 9, 4, 1); px(ctx, P.gray, 8, 11, 4, 1); px(ctx, P.metal, 2, 13, 12, 1); break;
    case 'note':
      px(ctx, P.white, 4, 4, 9, 10); px(ctx, P.metal, 4, 3, 9, 1); px(ctx, P.gray, 5, 6, 7, 1); px(ctx, P.gray, 5, 8, 5, 1); px(ctx, P.gray, 5, 10, 6, 1); px(ctx, P.red, 8, 3, 2, 2); px(ctx, P.yellow, 12, 12, 1, 1); break;
    case 'appell':
      px(ctx, P.metalD, 7, 1, 2, 14); px(ctx, P.metal, 7, 1, 1, 14); px(ctx, P.woodD, 3, 14, 10, 2); px(ctx, P.white, 2, 3, 12, 7); px(ctx, accent, 2, 3, 12, 2);
      px(ctx, P.metalD, 4, 6, 8, 1); px(ctx, P.metalD, 5, 8, 6, 1); px(ctx, accent2, 9, 0, 6, 4); px(ctx, accent, 9, 1, 5, 2); break;
    case 'tree':
      px(ctx, P.trunk, 7, 11, 3, 5); px(ctx, P.woodD, 7, 14, 3, 2);
      px(ctx, P.leafD, 2, 2, 12, 10); px(ctx, P.leaf, 3, 1, 10, 9); px(ctx, P.leaf, 4, 2, 4, 3); px(ctx, P.leaf, 1, 5, 3, 4); px(ctx, P.leaf, 12, 4, 3, 4); px(ctx, P.leafD, 9, 7, 3, 2); px(ctx, P.leafD, 4, 8, 2, 2); break;
    case 'pine':
      px(ctx, P.trunk, 7, 12, 3, 4);
      for (let i = 0; i < 4; i++) { const w = 12 - i * 3, x = 2 + Math.floor(i * 1.5), y = 1 + i * 3; px(ctx, P.leafD, x, y, w, 4); px(ctx, P.leaf, x + 1, y, Math.max(1, w - 2), 2); if (snowy) px(ctx, P.white, x + 1, y, Math.max(1, w - 4), 1); }
      px(ctx, P.leafD, 7, 0, 2, 2); break;
    case 'palm':
      px(ctx, P.trunk, 7, 6, 3, 10); px(ctx, P.woodD, 7, 9, 3, 1); px(ctx, P.woodD, 8, 12, 2, 1);
      px(ctx, P.leafD, 1, 3, 6, 3); px(ctx, P.leafD, 9, 3, 6, 3); px(ctx, P.leaf, 0, 5, 5, 2); px(ctx, P.leaf, 11, 5, 5, 2); px(ctx, P.leaf, 6, 0, 4, 5); px(ctx, P.leafD, 3, 1, 3, 2); px(ctx, P.leafD, 10, 1, 3, 2); px(ctx, P.gold, 7, 7, 2, 2); break;
    case 'cactus':
      px(ctx, P.leafD, 6, 4, 4, 11); px(ctx, P.leaf, 7, 4, 2, 10); px(ctx, P.leafD, 3, 6, 3, 2); px(ctx, P.leafD, 3, 6, 2, 5); px(ctx, P.leafD, 10, 8, 3, 2); px(ctx, P.leafD, 11, 5, 2, 5); px(ctx, P.leaf, 4, 7, 1, 3); px(ctx, P.gold, 8, 3, 1, 2); px(ctx, P.dark, 6, 8, 1, 1); px(ctx, P.dark, 8, 11, 1, 1); break;
    case 'bush':
      px(ctx, P.leafD, 2, 7, 12, 7); px(ctx, P.leaf, 3, 6, 10, 6); px(ctx, P.leaf, 1, 9, 3, 4); px(ctx, P.leaf, 12, 9, 3, 4); px(ctx, P.leaf, 4, 7, 4, 2); px(ctx, P.leafD, 9, 9, 3, 2); px(ctx, P.pink, 6, 8, 1, 1); px(ctx, P.yellow, 11, 10, 1, 1); break;
    case 'rock':
      px(ctx, P.stone, 3, 6, 10, 8); px(ctx, P.gray, 2, 9, 12, 5); px(ctx, P.metalL, 4, 6, 4, 2); px(ctx, P.metalD, 9, 8, 3, 2); px(ctx, P.metalD, 4, 12, 5, 1); px(ctx, snowPatch(snowy, P), 2, 6, 0, 0); break;
    case 'lamp': {
      const flick = 0.75 + 0.25 * Math.sin(t * 13.7) * Math.sin(t * 3.1 + 1);
      px(ctx, P.metalD, 7, 1, 2, 15); px(ctx, P.metal, 7, 1, 1, 15); px(ctx, P.metalD, 4, 14, 8, 2); px(ctx, P.metalD, 4, 1, 8, 2); px(ctx, pal.lamp || P.yellow, 5, 3, 6, 2);
      ctx.globalAlpha = 0.28 * flick; px(ctx, pal.lampGlow || P.orange, 3, 5, 10, 3); ctx.globalAlpha = 1; px(ctx, P.white, 6, 3, 4, 1); px(ctx, P.metalD, 4, 0, 2, 2); px(ctx, P.metalD, 10, 0, 2, 2); break;
    }
    case 'flag':
      px(ctx, P.metalD, 3, 1, 2, 15); px(ctx, P.metal, 3, 1, 1, 15); px(ctx, P.gold, 2, 0, 4, 2);
      { const w = 10 + Math.round(Math.sin(t * 4) * 1); const off = Math.round(Math.sin(t * 5) * 1); px(ctx, accent, 5, 2, w, 7); px(ctx, accent2, 5, 5 + off, w, 2); px(ctx, P.white, 5, 2, w, 1); px(ctx, P.dark, 7, 4, 2, 2); } break;
    case 'puddle':
      ctx.globalAlpha = 0.75; px(ctx, pal.water, 2, 7, 12, 5); px(ctx, pal.water2, 3, 6, 9, 5); px(ctx, pal.water3, 4, 7, 4, 1); px(ctx, pal.water2, 11, 11, 2, 1); ctx.globalAlpha = 1; break;
    case 'clothesline':
      px(ctx, P.metalD, 1, 2, 1, 14); px(ctx, P.metalD, 14, 2, 1, 14); px(ctx, P.gray, 2, 3, 12, 1);
      px(ctx, P.white, 3, 4, 4, 5); px(ctx, accent, 8, 4, 3, 4); px(ctx, P.cyan, 11, 4, 2, 6); px(ctx, P.gray, 4, 4, 1, 5); px(ctx, P.gray, 9, 4, 1, 4); px(ctx, P.gray, 12, 4, 1, 6); break;
    case 'hoop':
      px(ctx, P.metalD, 7, 6, 2, 10); px(ctx, P.metalD, 2, 1, 9, 6); px(ctx, P.white, 3, 2, 7, 4); px(ctx, P.red, 5, 3, 3, 2); px(ctx, P.orange, 11, 5, 4, 1); px(ctx, P.orange, 10, 6, 1, 2); px(ctx, P.orange, 14, 6, 1, 2); px(ctx, P.metalD, 3, 15, 4, 1); px(ctx, P.metalD, 10, 15, 4, 1); break;
    case 'graffiti':
      ctx.globalAlpha = 0.85; px(ctx, accent, 2, 9, 4, 2); px(ctx, accent, 7, 7, 2, 5); px(ctx, accent, 10, 9, 4, 2); px(ctx, accent2, 4, 6, 2, 4); px(ctx, P.white, 12, 6, 2, 2); px(ctx, accent2, 2, 12, 6, 1); px(ctx, accent, 9, 12, 5, 1); ctx.globalAlpha = 1; break;
    case 'snowman':
      px(ctx, P.white, 4, 9, 8, 6); px(ctx, pal.snow3 || P.matt, 5, 10, 2, 2); px(ctx, P.white, 5, 4, 6, 6); px(ctx, pal.snow3 || P.matt, 6, 9, 4, 1); px(ctx, P.dark, 6, 6, 1, 1); px(ctx, P.dark, 9, 6, 1, 1); px(ctx, P.orange, 7, 7, 2, 1); px(ctx, P.dark, 5, 2, 6, 2); px(ctx, P.dark, 5, 4, 6, 1); px(ctx, P.red, 7, 0, 2, 2); px(ctx, accent, 8, 3, 6, 1); px(ctx, accent2, 8, 4, 5, 1); px(ctx, P.dark, 5, 11, 1, 1); px(ctx, P.dark, 10, 11, 1, 1); px(ctx, P.dark, 6, 13, 1, 1); px(ctx, P.dark, 9, 13, 1, 1); break;
    case 'camera':
      px(ctx, P.metalD, 4, 2, 8, 5); px(ctx, P.dark, 5, 3, 5, 3); px(ctx, P.metal, 4, 2, 8, 1); px(ctx, (Math.floor(t * 2) % 2) ? pal.accent2 : pal.brick2, 10, 3, 1, 1); px(ctx, P.metal, 11, 4, 3, 2); px(ctx, P.metalD, 3, 7, 10, 1); px(ctx, P.gray, 11, 5, 1, 1); break;
    case 'laser':
      px(ctx, P.metalD, 5, 3, 6, 11); px(ctx, P.dark, 6, 4, 4, 5); px(ctx, pal.accent2, 7, 6, 2, 2); px(ctx, P.metal, 5, 3, 6, 1); px(ctx, P.metalD, 4, 13, 8, 2);
      ctx.globalAlpha = 0.55 + 0.35 * Math.sin(t * 6); px(ctx, pal.accent2, 0, 9, 16, 1); ctx.globalAlpha = 1; break;
    case 'watchtower':
      px(ctx, P.woodD, 4, 12, 2, 20); px(ctx, P.woodD, 10, 12, 2, 20); px(ctx, P.wood, 4, 14, 8, 1); px(ctx, P.wood, 4, 18, 8, 1); px(ctx, P.woodD, 6, 15, 1, 3); px(ctx, P.woodD, 9, 15, 1, 3);
      px(ctx, P.woodD, 2, 6, 12, 7); px(ctx, P.wood, 3, 7, 10, 5); px(ctx, P.dark, 4, 8, 8, 2); px(ctx, accent, 1, 3, 14, 3); px(ctx, accent2, 1, 5, 14, 1); px(ctx, P.metalD, 1, 2, 1, 6); px(ctx, P.metalD, 14, 2, 1, 6); px(ctx, pal.lamp, 7, 7, 2, 2); break;
    case 'route':
    default:
      px(ctx, P.woodD, 3, 5, 10, 9); px(ctx, P.wood, 4, 6, 8, 7); px(ctx, P.yellow, 7, 8, 2, 2);
  }
}
function snowPatch(snowy: boolean, P: SpritePal): string { return snowy ? P.white : P.stone; }

// ------------------------------------------------------------------ ROUTE OBJECT SPRITES
export interface RouteVisState { active: boolean; next: boolean; done: boolean; }

export function drawRouteSprite(ctx: CanvasRenderingContext2D, sprite: string, t: number, accent: string, st: RouteVisState, pal: Record<string, string>): void {
  const P = spritePal(pal);
  const accent2 = pal.accent;
  const open = st.done && ['vent', 'hole', 'tunnel', 'bars', 'fence', 'manhole', 'gate', 'panel', 'locker'].includes(sprite);
  switch (sprite) {
    case 'hole':
      px(ctx, P.woodD, 2, 6, 12, 8); px(ctx, P.brown, 3, 7, 10, 6); px(ctx, P.black, 4, 8, 8, 4); px(ctx, P.woodD, 5, 9, 2, 2); px(ctx, P.wood, 10, 11, 3, 2); px(ctx, P.wood, 1, 12, 3, 2); break;
    case 'tunnel':
      px(ctx, P.brown, 3, 3, 10, 11); px(ctx, P.black, 5, 6, 6, 8); px(ctx, P.wood, 3, 3, 2, 11); px(ctx, P.wood, 11, 3, 2, 11); px(ctx, P.woodL, 4, 2, 8, 2); px(ctx, P.woodD, 6, 12, 4, 1); break;
    case 'fence':
      px(ctx, P.metalD, 2, 3, 2, 12); px(ctx, P.metalD, 12, 3, 2, 12); px(ctx, P.metal, 4, 4, 8, 9);
      if (open) { px(ctx, P.woodD, 5, 5, 6, 7); px(ctx, P.black, 6, 6, 4, 5); } else { for (let i = 0; i < 4; i++) { px(ctx, P.metalD, 4 + i * 2, 4, 1, 9); px(ctx, P.metalD, 4, 4 + i2(i), 8, 1); } px(ctx, P.red, 7, 7, 2, 2); }
      px(ctx, P.metal, 4, 13, 8, 1); break;
    case 'bars':
      px(ctx, P.dark, 2, 2, 12, 12); px(ctx, P.metalD, 2, 2, 12, 1); px(ctx, P.metalD, 2, 13, 12, 1);
      if (open) { px(ctx, P.black, 4, 3, 8, 10); px(ctx, P.metalD, 3, 3, 1, 10); px(ctx, P.metalD, 12, 3, 1, 10); } else drawBars(ctx, P, 3, 3, 11, 10, 3);
      px(ctx, P.metal, 2, 2, 1, 12); px(ctx, P.metal, 13, 2, 1, 12); break;
    case 'vent':
      px(ctx, P.metalD, 2, 3, 12, 11); px(ctx, P.metal, 3, 4, 10, 9);
      if (open) { px(ctx, P.black, 4, 5, 8, 7); px(ctx, P.gray, 3, 4, 10, 1); }
      else { for (let i = 0; i < 4; i++) px(ctx, P.dark, 4, 5 + i * 2, 8, 1); px(ctx, P.metalL, 3, 4, 1, 9); px(ctx, P.metalD, 4, 4, 1, 1); px(ctx, P.metalD, 11, 4, 1, 1); px(ctx, P.metalD, 4, 11, 1, 1); px(ctx, P.metalD, 11, 11, 1, 1); } break;
    case 'locker':
      px(ctx, P.metalD, 3, 1, 10, 14); px(ctx, P.blueD, 4, 2, 8, 12); px(ctx, P.blue, 4, 2, 7, 11); px(ctx, P.blueD, 7, 2, 1, 12); px(ctx, P.gold, 6, 8, 1, 2); px(ctx, P.gold, 9, 8, 1, 2); px(ctx, P.metalL, 5, 4, 2, 1); px(ctx, P.metalL, 9, 4, 2, 1); px(ctx, P.metalD, 2, 14, 12, 2); break;
    case 'truck':
      px(ctx, P.sheet, 1, 3, 9, 9); px(ctx, P.matt, 2, 4, 7, 7); px(ctx, accent, 1, 8, 9, 2); px(ctx, P.metalD, 10, 5, 5, 7); px(ctx, P.blue, 11, 6, 3, 4); px(ctx, P.dark, 3, 12, 3, 3); px(ctx, P.dark, 11, 12, 3, 3); px(ctx, P.metal, 4, 13, 1, 1); px(ctx, P.metal, 12, 13, 1, 1); px(ctx, pal.lamp, 14, 9, 1, 1); break;
    case 'boat':
      px(ctx, P.metalD, 1, 4, 14, 3); px(ctx, P.wood, 1, 8, 14, 4); px(ctx, P.woodL, 2, 9, 12, 1); px(ctx, P.woodD, 3, 12, 10, 2); px(ctx, accent, 4, 7, 8, 2); px(ctx, P.metal, 12, 2, 1, 3); px(ctx, P.white, 8, 2, 4, 4); px(ctx, accent2, 9, 3, 2, 2); px(ctx, P.cyan, 1, 14, 14, 1); break;
    case 'ship':
      px(ctx, P.metalD, 0, 5, 16, 5); px(ctx, P.blueD, 1, 6, 14, 3); px(ctx, P.red, 1, 10, 14, 2); px(ctx, P.white, 4, 2, 8, 5); px(ctx, P.metal, 5, 1, 6, 2); px(ctx, accent, 3, 4, 2, 2); px(ctx, accent2, 7, 4, 2, 2); px(ctx, accent, 11, 4, 2, 2); px(ctx, P.dark, 7, 2, 1, 1); px(ctx, P.cyan, 0, 14, 16, 1); break;
    case 'heli':
      px(ctx, P.metalD, 3, 6, 10, 6); px(ctx, accent, 4, 7, 8, 3); px(ctx, P.blue, 11, 7, 3, 3); px(ctx, P.dark, 13, 8, 3, 1); px(ctx, P.metal, 8, 4, 1, 3);
      { const rw = 5 + Math.round(Math.sin(t * 18) * 2); px(ctx, P.metal, 8 - rw, 3, rw * 2, 1); } px(ctx, P.metalD, 4, 12, 8, 1); px(ctx, P.dark, 5, 13, 1, 2); px(ctx, P.dark, 10, 13, 1, 2); px(ctx, P.yellow, 2, 9, 2, 1); px(ctx, P.cyan, 11, 8, 1, 1); break;
    case 'gate':
      px(ctx, P.stone, 1, 2, 2, 12); px(ctx, P.stone, 13, 2, 2, 12); px(ctx, P.metalD, 3, 3, 10, 1);
      if (open) { px(ctx, P.metalD, 3, 4, 2, 9); px(ctx, P.metalD, 8, 3, 5, 2); px(ctx, P.metal, 4, 4, 1, 8); px(ctx, P.gold, 9, 4, 1, 1); }
      else { px(ctx, P.metalD, 3, 4, 10, 9); drawBars(ctx, P, 4, 4, 9, 9, 3); px(ctx, P.metal, 3, 8, 10, 1); px(ctx, P.gold, 8, 8, 2, 2); }
      px(ctx, P.metalD, 1, 13, 14, 1); break;
    case 'alarm':
      px(ctx, P.metalD, 4, 2, 8, 9); px(ctx, P.red, 5, 3, 6, 6); px(ctx, P.white, 6, 4, 4, 1); px(ctx, pal.highlight, 6, 6, 4, 2); px(ctx, P.gold, 4, 9, 8, 1);
      { const bl = Math.sin(t * 7) > 0; ctx.globalAlpha = bl ? 0.7 : 0.2; px(ctx, pal.accent2, 1, 0, 3, 3); px(ctx, pal.accent2, 12, 0, 3, 3); ctx.globalAlpha = 1; } px(ctx, P.red, 7, 11, 2, 4); px(ctx, P.metalD, 5, 14, 6, 1); break;
    case 'panel':
      px(ctx, P.metalD, 2, 3, 12, 11); px(ctx, P.dark, 3, 4, 10, 6);
      { for (let i = 0; i < 4; i++) px(ctx, (Math.floor(t * 3 + i) % 2) ? accent : pal.dark, 4 + i * 2, 5, 1, 1); } px(ctx, P.cyan, 4, 7, 3, 1); px(ctx, P.gold, 9, 7, 3, 1);
      px(ctx, P.metal, 4, 11, 3, 2); px(ctx, P.red, 8, 11, 2, 2); px(ctx, P.metal, 11, 11, 1, 2); px(ctx, P.metalD, 1, 13, 14, 1); px(ctx, P.metalL, 2, 3, 12, 1); break;
    case 'guard':
      px(ctx, P.dark, 6, 1, 4, 2); px(ctx, P.skin, 5, 3, 6, 5); px(ctx, P.blueD, 5, 1, 6, 2); px(ctx, P.dark, 6, 5, 1, 1); px(ctx, P.dark, 9, 5, 1, 1); px(ctx, P.blue, 4, 8, 8, 6); px(ctx, P.blueD, 4, 11, 8, 1); px(ctx, P.gold, 10, 9, 1, 1); px(ctx, P.dark, 5, 14, 2, 2); px(ctx, P.dark, 9, 14, 2, 2); px(ctx, P.blueD, 3, 9, 1, 4); px(ctx, P.blueD, 12, 9, 1, 4); break;
    case 'manhole':
      px(ctx, P.dark, 2, 5, 12, 9); px(ctx, P.metalD, 3, 6, 10, 7); px(ctx, open ? P.black : P.gray, 4, 7, 8, 5);
      if (!open) { px(ctx, P.metalD, 5, 8, 6, 1); px(ctx, P.metalD, 5, 10, 6, 1); px(ctx, P.metalL, 4, 7, 2, 1); } px(ctx, P.metalD, 3, 12, 10, 1); break;
    case 'pipe':
      px(ctx, P.metalD, 2, 3, 12, 11); px(ctx, P.metal, 3, 4, 10, 9); px(ctx, P.dark, 5, 6, 6, 6); px(ctx, open ? P.cyan : P.blue, 6, 9, 4, 2); px(ctx, P.metalD, 4, 5, 8, 1); px(ctx, P.metalD, 3, 12, 10, 1); break;
    case 'cablecar':
      px(ctx, P.metalD, 7, 0, 2, 4); px(ctx, P.metal, 7, 0, 1, 4); px(ctx, P.metalD, 2, 4, 12, 2); px(ctx, P.metalD, 3, 6, 10, 8); px(ctx, accent, 4, 7, 8, 6); px(ctx, P.cyan, 5, 8, 2, 3); px(ctx, P.cyan, 9, 8, 2, 3); px(ctx, P.dark, 4, 11, 8, 1); px(ctx, P.metalL, 4, 7, 8, 1); px(ctx, P.dark, 6, 14, 4, 1); break;
    case 'anchor':
      px(ctx, P.metalD, 7, 2, 2, 11); px(ctx, P.metal, 4, 4, 8, 2); px(ctx, P.metal, 2, 9, 2, 4); px(ctx, P.metal, 12, 9, 2, 4); px(ctx, P.metalD, 4, 12, 8, 2); px(ctx, P.woodL, 7, 0, 2, 2); px(ctx, P.woodL, 5, 1, 6, 1); px(ctx, P.metalD, 8, 5, 1, 6); break;
    case 'cart':
      px(ctx, P.metalD, 2, 6, 12, 7); px(ctx, P.metal, 3, 7, 10, 5); px(ctx, P.sheet, 3, 3, 10, 5); px(ctx, P.white, 4, 2, 7, 4); px(ctx, P.matt, 5, 5, 3, 2); px(ctx, accent, 8, 4, 4, 3); px(ctx, P.dark, 4, 13, 2, 2); px(ctx, P.dark, 10, 13, 2, 2); px(ctx, P.metalD, 7, 12, 2, 1); break;
    case 'bell':
      px(ctx, P.woodD, 2, 2, 2, 13); px(ctx, P.woodD, 12, 2, 2, 13); px(ctx, P.wood, 2, 2, 12, 2); px(ctx, P.gold, 5, 4, 6, 7); px(ctx, P.yellow, 6, 5, 4, 5); px(ctx, P.metal, 7, 11, 2, 2); px(ctx, P.dark, 4, 11, 8, 1); px(ctx, P.woodL, 3, 13, 10, 1); px(ctx, P.gold, 7, 3, 2, 1); break;
    case 'valve':
      px(ctx, P.metalD, 4, 6, 8, 7); px(ctx, P.red, 3, 3, 10, 5); px(ctx, P.dark, 7, 4, 2, 3); px(ctx, P.redD, 5, 2, 2, 7); px(ctx, P.redD, 10, 2, 2, 7); px(ctx, P.metal, 7, 12, 2, 3); px(ctx, P.metalD, 5, 14, 6, 1); px(ctx, P.red, 4, 4, 8, 1); break;
    case 'moto':
      px(ctx, P.dark, 2, 9, 4, 4); px(ctx, P.dark, 10, 9, 4, 4); px(ctx, P.metalD, 5, 8, 6, 3); px(ctx, accent, 6, 6, 5, 2); px(ctx, P.dark, 4, 7, 3, 2); px(ctx, P.metal, 11, 5, 1, 4); px(ctx, P.metal, 10, 5, 3, 1); px(ctx, P.gold, 12, 8, 1, 1); px(ctx, P.metal, 4, 11, 8, 1); px(ctx, P.metalD, 6, 4, 3, 2); break;
    case 'pickup':
      px(ctx, P.woodD, 1, 5, 9, 6); px(ctx, accent, 2, 6, 7, 3); px(ctx, P.dark, 2, 7, 7, 1); px(ctx, P.blue, 10, 6, 5, 5); px(ctx, P.cyan, 11, 7, 3, 2); px(ctx, P.dark, 3, 11, 3, 3); px(ctx, P.dark, 11, 11, 3, 3); px(ctx, P.metal, 4, 12, 1, 1); px(ctx, P.metal, 12, 12, 1, 1); px(ctx, P.metal, 14, 5, 1, 1); px(ctx, pal.lamp, 15, 8, 1, 1); px(ctx, P.metalD, 1, 9, 9, 1); break;
    case 'snowmobile':
      px(ctx, P.dark, 2, 8, 12, 5); px(ctx, accent, 4, 6, 6, 4); px(ctx, P.metal, 10, 4, 1, 4); px(ctx, P.metal, 9, 4, 3, 1); px(ctx, P.cyan, 5, 7, 3, 2); px(ctx, P.metalD, 2, 12, 3, 2); px(ctx, P.dark, 11, 11, 3, 3); px(ctx, P.metal, 3, 10, 9, 1); px(ctx, P.gold, 11, 9, 1, 1); px(ctx, P.white, 4, 5, 6, 1); break;
    case 'console':
      px(ctx, P.metalD, 1, 4, 14, 10); px(ctx, P.dark, 2, 5, 12, 5); px(ctx, P.cyan, 3, 6, 4, 1); px(ctx, P.gold, 3, 8, 2, 1); px(ctx, accent, 7, 6, 5, 1); px(ctx, P.metal, 3, 11, 3, 2); px(ctx, P.red, 7, 11, 2, 2); px(ctx, P.metal, 10, 11, 3, 2); px(ctx, P.metalD, 13, 2, 1, 3); px(ctx, P.red, 12, 1, 2, 2); break;
    case 'cliff':
      px(ctx, P.gray, 1, 5, 14, 9); px(ctx, P.stone, 2, 6, 12, 6); px(ctx, P.dark, 4, 8, 8, 4); px(ctx, P.metal, 2, 2, 1, 11); px(ctx, P.woodL, 1, 2, 4, 2); px(ctx, P.woodL, 3, 4, 3, 1); px(ctx, P.metalL, 2, 7, 1, 1); px(ctx, P.gray, 11, 11, 3, 3); break;
    case 'hide':
      px(ctx, P.woodD, 1, 6, 14, 8); px(ctx, P.wood, 2, 4, 12, 7); px(ctx, P.sheet, 3, 2, 10, 6); px(ctx, P.white, 4, 1, 7, 4); px(ctx, P.matt, 5, 4, 3, 2); px(ctx, accent, 8, 3, 4, 3); px(ctx, P.woodD, 2, 11, 12, 1); px(ctx, P.metal, 1, 13, 14, 1); break;
    default:
      px(ctx, P.metalD, 3, 3, 10, 10); px(ctx, accent, 4, 4, 8, 8); px(ctx, P.dark, 7, 6, 2, 4); px(ctx, P.dark, 7, 11, 2, 1);
  }
  // highlight ring for the next active objective
  if (st.next && (sprite !== 'hole')) {
    const pulse = 0.55 + 0.45 * Math.sin(t * 5);
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.strokeStyle = pal.accent; ctx.lineWidth = 1; ctx.setLineDash([2, 2]);
    ctx.strokeRect(0.5, -0.5, 15, 16);
    ctx.restore();
    px(ctx, pal.accent, 7, -3, 2, 2);
  }
}
function i2(i: number): number { return (i * 2) % 8; }

// ------------------------------------------------------------------ CHARACTERS
export type CharState = 'idle' | 'walk' | 'fight' | 'dig' | 'saw' | 'work' | 'eat' | 'sleep' | 'shower' | 'arrested' | 'use' | 'rest';

export interface CharRenderOpts {
  dir: Dir; frame: number; state: CharState; t: number; isPlayer?: boolean; guard?: boolean; name?: string; showName?: boolean; scale: number;
}

export function drawCharacter(ctx: CanvasRenderingContext2D, screenX: number, screenY: number, look: NpcLook, o: CharRenderOpts, pal: Record<string, string>): void {
  const P = spritePal(pal);
  const u = o.scale;
  ctx.save();
  ctx.translate(Math.round(screenX), Math.round(screenY));
  ctx.imageSmoothingEnabled = false;
  // pixel shadow
  ctx.globalAlpha = 0.32; ctx.fillStyle = P.darker;
  ctx.fillRect(-6 * u, -1 * u, 12 * u, 1 * u);
  ctx.fillRect(-4 * u, 0, 8 * u, 1 * u);
  ctx.globalAlpha = 1;
  ctx.scale(u, u);
  const t = o.t;
  const dir = o.dir;
  const walking = o.state === 'walk';
  const phase = o.frame % 4;
  const swing = walking ? [0, 1, 0, -1][phase] : 0;
  const bob = walking && (phase === 1 || phase === 3) ? 1 : 0;
  const skin = look.skin || P.skin, hair = look.hair || P.dark;
  const top = look.top, topL = look.topLight || look.top, topD = look.topDark || look.top;
  const bottom = look.bottom || P.dark;

  const side = dir === 'left' || dir === 'right';
  const flip = dir === 'left' ? -1 : 1;

  // legs
  const legY = -6;
  if (o.state === 'sleep' || o.state === 'rest') {
    // sitting / lying handled by caller mostly
  }
  px(ctx, bottom, -4 + (side ? swing : 0), legY - (walking ? (phase === 1 ? 1 : 0) : 0), 3, 6 - (walking && phase === 1 ? 1 : 0));
  px(ctx, bottom, 1 - (side ? swing : 0), legY - (walking ? (phase === 3 ? 1 : 0) : 0), 3, 6 - (walking && phase === 3 ? 1 : 0));
  if (!side) { px(ctx, P.darker, -4 + swing, -1, 3, 1); px(ctx, P.darker, 1 - swing, -1, 3, 1); }
  else { px(ctx, P.darker, flip > 0 ? -2 + swing : -5 + swing, -1, 5, 1); px(ctx, P.dark, flip > 0 ? 5 : -7, -2, 2, 2); }

  // arms behind torso (side view)
  const armSwing = walking ? swing : 0;
  const armUp = o.state === 'arrested';
  // torso
  px(ctx, top, -5, -14 - bob, 10, 8);
  px(ctx, topL, -5, -14 - bob, 10, 2);
  px(ctx, topD, -5, -8 - bob, 10, 2);
  px(ctx, P.dark, -5, -8 - bob, 10, 1);
  if (o.guard) {
    px(ctx, topL, -4, -13 - bob, 2, 2); px(ctx, P.gold, 3, -12 - bob, 1, 1); px(ctx, P.gold, 3 + (o.isPlayer ? 0 : 0), -12 - bob, 1, 1);
    px(ctx, topD, -5, -10 - bob, 10, 1);
  } else if (o.isPlayer) {
    px(ctx, topD, -1, -13 - bob, 1, 5); px(ctx, P.white, -4, -11 - bob, 1, 1);
  }
  // arms
  if (armUp) {
    px(ctx, topL, -8, -20 - bob, 2, 8); px(ctx, topD, -8, -14 - bob, 2, 2); px(ctx, skin, -8, -22 - bob, 2, 2);
    px(ctx, topL, 6, -20 - bob, 2, 8); px(ctx, topD, 6, -14 - bob, 2, 2); px(ctx, skin, 6, -22 - bob, 2, 2);
  } else if (o.state === 'fight') {
    const ex = Math.sin(t * 16) > 0 ? 1 : 0;
    if (side) { px(ctx, topL, flip * (5 + ex), -13 - bob, 4, 2); px(ctx, skin, flip * (9 + ex), -13 - bob, 2, 2); }
    else if (dir === 'down') { px(ctx, topL, -8, -12 - bob + ex, 2, 5); px(ctx, skin, -8, -8 - bob + ex, 2, 2); px(ctx, topL, 6, -13 - bob - ex, 2, 2); px(ctx, skin, 5, -13 - bob - ex, 3, 2); }
    else { px(ctx, topL, -8, -14 - bob - ex, 2, 5); px(ctx, skin, -8, -16 - bob - ex, 2, 2); px(ctx, topL, 6, -14 - bob - ex, 2, 5); px(ctx, skin, 6, -16 - bob - ex, 2, 2); }
  } else if (o.state === 'dig' || o.state === 'saw' || o.state === 'work' || o.state === 'use') {
    const sw = Math.sin(t * 9) > 0 ? 0 : 1;
    if (side) {
      px(ctx, topL, flip * 5, -12 - bob + sw, 4, 2); px(ctx, skin, flip * 9, -12 - bob + sw, 2, 2);
      const toolCol = o.state === 'dig' ? P.wood : o.state === 'saw' ? P.metal : P.metalD;
      px(ctx, toolCol, flip * (10 + sw), -9 - bob, 1, 6); px(ctx, P.metal, flip * (9 + sw), -4 - bob, 3, 1);
      if (o.state === 'saw') { px(ctx, P.metalL, flip * (11 + sw), -11 - bob, 3, 1); px(ctx, P.metalL, flip * (12 + sw), -10 - bob, 2, 1); }
    } else {
      px(ctx, topL, -8, -12 - bob + sw, 2, 4); px(ctx, skin, -8, -8 - bob + sw, 2, 2);
      px(ctx, topL, 6, -12 - bob - sw, 2, 4); px(ctx, skin, 6, -8 - bob - sw, 2, 2);
      const toolCol = o.state === 'dig' ? P.wood : o.state === 'saw' ? P.metal : P.metalD;
      px(ctx, toolCol, -1, -8 - bob + sw, 2, 7); px(ctx, P.metal, -3, -2 - bob + sw, 6, 2);
    }
  } else if (o.state === 'eat') {
    px(ctx, topL, -8, -13 - bob, 2, 5); px(ctx, skin, -8, -9 - bob, 2, 2);
    px(ctx, topL, 6, -14 - bob, 2, 6); px(ctx, skin, 6, -16 - bob, 3, 2); px(ctx, P.orange, 6, -18 - bob, 3, 2);
  } else if (walking || (o.state === 'shower' && false)) {
    if (side) { px(ctx, topL, -flip * 2, -13 - bob, 3, 6); px(ctx, skin, -flip * 2 + (flip > 0 ? 0 : 0), -7 - bob, 3, 2); px(ctx, topL, flip * 1 + swing, -13 - bob, 2, 5); px(ctx, skin, flip * 1 + swing, -8 - bob, 2, 2); }
    else { px(ctx, topL, -7, -13 - bob + armSwing, 2, 5); px(ctx, skin, -7, -8 - bob + armSwing, 2, 2); px(ctx, topD, 5, -13 - bob - armSwing, 2, 5); px(ctx, skin, 5, -8 - bob - armSwing, 2, 2); }
  } else {
    px(ctx, topL, -7, -13 - bob, 2, 6); px(ctx, skin, -7, -7 - bob, 2, 2); px(ctx, topD, 5, -13 - bob, 2, 6); px(ctx, skin, 5, -7 - bob, 2, 2);
  }

  // head
  const hy = -21 - bob;
  px(ctx, skin, -4, hy, 8, 7);
  px(ctx, P.brown, -4, hy + 6, 8, 1);
  if (dir === 'up') {
    px(ctx, hair, -4, hy - 1, 8, 5); px(ctx, hair, -5, hy + 1, 1, 4); px(ctx, hair, 4, hy + 1, 1, 4);
  } else if (dir === 'down') {
    px(ctx, hair, -4, hy - 1, 8, 3); px(ctx, hair, -5, hy, 1, 3); px(ctx, hair, 4, hy, 1, 3);
    px(ctx, P.darker, -2, hy + 3, 1, 2); px(ctx, P.darker, 1, hy + 3, 1, 2);
    if (o.state === 'sleep' || o.state === 'shower' || o.state === 'arrested') { px(ctx, skin, -2, hy + 3, 1, 1); px(ctx, skin, 1, hy + 3, 1, 1); px(ctx, P.darker, -2, hy + 4, 2, 1); px(ctx, P.darker, 1, hy + 4, 2, 1); }
    px(ctx, P.brown, -1, hy + 5, 2, 1);
  } else {
    px(ctx, hair, -4, hy - 1, 8, 3); px(ctx, hair, flip > 0 ? -5 : 2, hy, 3, 5);
    px(ctx, P.darker, flip > 0 ? 1 : -2, hy + 3, 1, 2);
    px(ctx, P.brown, flip > 0 ? 2 : -4, hy + 5, 2, 1);
  }
  // hat / cap
  if (o.guard || look.hat) {
    const hat = look.hat || P.dark;
    px(ctx, hat, -5, hy - 2, 10, 3);
    px(ctx, hat, -5, hy, 10, 1);
    if (o.guard) {
      px(ctx, P.gold, 2, hy - 1, 2, 1);
      if (dir === 'down' || side) px(ctx, P.darker, side ? flip * 2 : 0, hy, side ? 6 : 8, 1);
    }
  }
  ctx.restore();
}

// ------------------------------------------------------------------ MAP THUMBNAIL (menu)
export function drawPrisonThumb(canvas: HTMLCanvasElement, mapId: string, preview: { bg: string; accent: string }, themeIdx: number, pal: Record<string, string>): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const s = 44;
  if (canvas.width !== s) canvas.width = s;
  if (canvas.height !== s) canvas.height = s;
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = preview.bg; ctx.fillRect(0, 0, s, s);
  // 8×8 pixel-art vignette per prison – alle Farben stammen aus der Kartenpalette.
  const c = [pal.brick || pal.wood, pal.concrete || pal.wall, pal.dark || pal.void, pal.grass || pal.grass3, pal.lamp || pal.accent];
  // sky/ground bands
  ctx.fillStyle = c[3]; ctx.fillRect(0, 22, s, 22);
  ctx.fillStyle = c[0]; ctx.fillRect(0, 22, s, 4);
  // building block
  ctx.fillStyle = c[0]; ctx.fillRect(4, 8, 22, 18);
  ctx.fillStyle = c[1]; ctx.fillRect(6, 10, 18, 14);
  for (let i = 0; i < 4; i++) { ctx.fillStyle = (i + themeIdx) % 2 ? preview.accent : c[4]; ctx.fillRect(7 + i * 4, 13, 3, 4); ctx.fillRect(7 + i * 4, 19, 3, 3); }
  // tower / mountain / palm silhouettes
  if (mapId === 'schnee') { ctx.fillStyle = pal.highlight; ctx.beginPath(); ctx.moveTo(24, 24); ctx.lineTo(34, 8); ctx.lineTo(44, 24); ctx.fill(); ctx.fillStyle = pal.ice3 || pal.ice; ctx.beginPath(); ctx.moveTo(30, 24); ctx.lineTo(34, 14); ctx.lineTo(38, 24); ctx.fill(); }
  else if (mapId === 'insel') { ctx.fillStyle = pal.grass4 || pal.grass; ctx.fillRect(31, 16, 2, 12); ctx.fillRect(27, 14, 8, 3); ctx.fillRect(26, 18, 5, 2); ctx.fillRect(33, 12, 4, 3); ctx.fillStyle = pal.sand; ctx.fillRect(24, 27, 20, 3); }
  else if (mapId === 'wueste') { ctx.fillStyle = pal.sand3 || pal.sand; ctx.fillRect(30, 10, 12, 16); ctx.fillStyle = pal.accent; ctx.fillRect(32, 14, 3, 6); ctx.fillRect(37, 14, 3, 6); ctx.fillStyle = pal.dirt3 || pal.dirt; ctx.fillRect(30, 26, 12, 2); ctx.fillStyle = pal.accent; ctx.fillRect(34, 6, 2, 4); }
  else if (mapId === 'hochsicherheit') { ctx.fillStyle = pal.concrete2 || pal.concrete; ctx.fillRect(30, 6, 10, 22); ctx.fillStyle = pal.accent2; ctx.fillRect(32, 9, 6, 2); ctx.fillRect(32, 14, 6, 1); ctx.fillStyle = pal.lamp; ctx.fillRect(34, 24, 2, 2); ctx.fillStyle = pal.accent; ctx.fillRect(18, 5, 2, 4); ctx.fillRect(26, 5, 2, 4); }
  else { ctx.fillStyle = pal.concrete2 || pal.concrete; ctx.fillRect(28, 10, 12, 18); ctx.fillStyle = pal.brick || pal.wood; ctx.fillRect(30, 13, 8, 12); ctx.fillStyle = pal.lamp || pal.accent; ctx.fillRect(32, 16, 2, 3); ctx.fillRect(35, 16, 2, 3); ctx.fillStyle = pal.dark; ctx.fillRect(29, 8, 10, 2); ctx.fillRect(33, 4, 2, 4); }
  // searchlight cone
  const grd = ctx.createLinearGradient(36, 0, 20, 26); grd.addColorStop(0, pal.lamp || pal.accent); grd.addColorStop(1, 'transparent');
  ctx.save(); ctx.globalAlpha = 0.45; ctx.fillStyle = grd; ctx.beginPath(); ctx.moveTo(36, 2); ctx.lineTo(12, 30); ctx.lineTo(32, 34); ctx.closePath(); ctx.fill(); ctx.restore();
}
