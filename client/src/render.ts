// World renderer, lighting, weather, particles, minimap and full-screen map.
import { TILE, drawProp, drawRouteSprite, drawCharacter } from './sprites';
import type { Game, MapViewState, NpcEntity } from './game';
import type { Dir, ItemDef, MapDef } from './types';

type Item = ItemDef;

function hash01(n: number): number { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
function fract(n: number): number { return n - Math.floor(n); }

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function softShadow(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, alpha: number, color: string): void {
  ctx.save();
  ctx.globalAlpha = alpha; ctx.fillStyle = color;
  ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = w; }
    else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

export function drawSpeechBubble(ctx: CanvasRenderingContext2D, text: string, cx: number, bottomY: number, maxWidth = 190, pal: Record<string, string> = {}): void {
  ctx.save();
  ctx.font = 'bold 11px "Cascadia Mono", ui-monospace, monospace';
  const lines = wrapText(ctx, text, maxWidth).slice(0, 4);
  const w = Math.min(maxWidth, Math.max(...lines.map((l) => ctx.measureText(l).width))) + 16;
  const h = lines.length * 14 + 10;
  const x = cx - w / 2, y = bottomY - h - 6;
  ctx.fillStyle = hexToRgba(pal.void, 0.95);
  ctx.strokeStyle = hexToRgba(pal.accent2, 0.85);
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 6); ctx.fill(); ctx.stroke();
  // tail
  ctx.beginPath(); ctx.moveTo(cx - 5, y + h - 0.5); ctx.lineTo(cx + 5, y + h - 0.5); ctx.lineTo(cx, y + h + 6); ctx.closePath();
  ctx.fillStyle = hexToRgba(pal.void, 0.95); ctx.fill();
  ctx.strokeStyle = hexToRgba(pal.accent2, 0.85); ctx.beginPath(); ctx.moveTo(cx - 5, y + h); ctx.lineTo(cx, y + h + 6); ctx.lineTo(cx + 5, y + h); ctx.stroke();
  ctx.fillStyle = pal.highlight;
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  lines.forEach((l, i) => ctx.fillText(l, cx, y + 6 + i * 14));
  ctx.restore();
}

function drawDecorSprite(ctx: CanvasRenderingContext2D, sprite: string, t: number, accent: string, pal: Record<string, string>): void {
  // drawn in 16×16 logical space at a decor spot; all colors come from the map palette
  switch (sprite) {
    case 'poster':
      ctx.fillStyle = pal.highlight; ctx.fillRect(3, 2, 10, 12);
      ctx.fillStyle = accent; ctx.fillRect(4, 3, 8, 6);
      ctx.fillStyle = pal.lamp; ctx.fillRect(5, 4, 6, 2);
      ctx.fillStyle = pal.waterDeep; ctx.fillRect(4, 10, 8, 1); ctx.fillRect(4, 12, 5, 1);
      break;
    case 'flag': {
      ctx.fillStyle = pal.metalD; ctx.fillRect(7, 2, 2, 11);
      ctx.fillStyle = accent; ctx.fillRect(9, 2, 5 + Math.round(Math.sin(t * 4)), 5);
      ctx.fillStyle = pal.highlight; ctx.fillRect(9, 2, 4, 1);
      ctx.fillStyle = pal.darker; ctx.fillRect(7, 13, 4, 1);
      break;
    }
    case 'plant':
      ctx.fillStyle = pal.dirt; ctx.fillRect(5, 10, 6, 5);
      ctx.fillStyle = pal.accent2; ctx.fillRect(4, 9, 8, 2);
      ctx.fillStyle = pal.grass3; ctx.fillRect(7, 3, 2, 7);
      ctx.fillStyle = pal.grass4; ctx.fillRect(4, 5, 3, 4); ctx.fillRect(9, 4, 3, 5); ctx.fillRect(6, 2, 2, 3);
      break;
    case 'radio':
      ctx.fillStyle = pal.wood2; ctx.fillRect(3, 6, 10, 8);
      ctx.fillStyle = pal.dirt; ctx.fillRect(4, 7, 8, 6);
      ctx.fillStyle = pal.dark; ctx.fillRect(5, 8, 4, 3);
      ctx.fillStyle = pal.accent; ctx.fillRect(10, 8, 1, 2);
      ctx.fillStyle = pal.metal; ctx.fillRect(11, 2, 1, 4);
      break;
    case 'lamp':
      ctx.fillStyle = pal.accent; ctx.fillRect(6, 2, 4, 3);
      ctx.fillStyle = pal.metalD; ctx.fillRect(5, 5, 6, 2); ctx.fillRect(7, 7, 2, 5); ctx.fillRect(4, 12, 8, 2);
      ctx.fillStyle = pal.lampGlow; ctx.fillRect(6, 9, 4, 2);
      break;
    case 'photo':
      ctx.fillStyle = pal.wood2; ctx.fillRect(3, 2, 10, 10);
      ctx.fillStyle = pal.water3; ctx.fillRect(4, 3, 8, 6);
      ctx.fillStyle = pal.sand || pal.highlight; ctx.fillRect(6, 5, 3, 3);
      ctx.fillStyle = pal.highlight; ctx.fillRect(4, 9, 8, 1);
      break;
    default:
      ctx.fillStyle = pal.accent; ctx.fillRect(4, 4, 8, 8);
  }
}

function drawDowned(ctx: CanvasRenderingContext2D, sx: number, sy: number, unit: number, look: { top: string; skin: string; bottom: string; hair: string }, t: number, pal: Record<string, string>): void {
  ctx.save();
  ctx.translate(Math.round(sx), Math.round(sy));
  ctx.scale(unit, unit);
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(-9, -1, 18, 2);
  ctx.fillStyle = look.bottom; ctx.fillRect(-9, -5, 5, 4);
  ctx.fillStyle = look.top; ctx.fillRect(-4, -6, 9, 5);
  ctx.fillStyle = look.skin; ctx.fillRect(5, -7, 5, 5);
  ctx.fillStyle = look.hair; ctx.fillRect(5, -8, 5, 2);
  ctx.fillStyle = pal.darker; ctx.fillRect(7, -5, 1, 1); ctx.fillRect(9, -5, 1, 1);
  ctx.restore();
  // little stars
  ctx.save();
  ctx.font = 'bold 12px monospace'; ctx.textAlign = 'center'; ctx.fillStyle = pal.accent;
  const bob = Math.sin(t * 5) * 2;
  ctx.fillText('✦ ✧ ✦', sx, sy - 22 + bob);
  ctx.restore();
}

export class Renderer {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  minimap: HTMLCanvasElement;
  mctx: CanvasRenderingContext2D;
  dpr = 1;
  width = 1280;
  height = 720;

  constructor(canvas: HTMLCanvasElement, minimap: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.minimap = minimap;
    this.mctx = minimap.getContext('2d')!;
    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => { window.setTimeout(() => this.resize(), 120); window.setTimeout(() => this.resize(), 450); });
    window.visualViewport?.addEventListener('resize', () => this.resize());
  }

  resize(): void {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(320, window.innerWidth);
    const h = Math.max(240, window.innerHeight);
    this.dpr = dpr; this.width = w; this.height = h;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
  }

  // ------------------------------------------------------------ main frame
  render(game: Game): void {
    const ctx = this.ctx, dpr = this.dpr, W = this.width, H = this.height;
    const pal = game.theme.palette;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = pal.void || pal.darker;
    ctx.fillRect(0, 0, W, H);

    let z = Math.max(1, Math.min(2.2, Math.min(W / (21 * TILE), H / (12.8 * TILE))));
    // Keep the pixel world readable on narrow phone screens.
    if (document.body.classList.contains('touch-ui') && W < 700) z = Math.max(z, 1.35);
    game.zoom = z;
    const vw = W / z, vh = H / z;
    const map = game.map, t = game.visualTime;
    const worldW = map.w * TILE, worldH = map.h * TILE;
    const shake = game.shake > 0 ? game.shake * 9 : 0;
    let camX = game.px * TILE - vw / 2 + (shake ? (Math.random() - 0.5) * shake : 0);
    let camY = game.py * TILE - vh / 2 - 10 / z + (shake ? (Math.random() - 0.5) * shake : 0);
    camX = worldW <= vw ? (worldW - vw) / 2 : Math.max(0, Math.min(worldW - vw, camX));
    camY = worldH <= vh ? (worldH - vh) / 2 : Math.max(0, Math.min(worldH - vh, camY));
    const sx = (wx: number) => (wx - camX) * z;
    const sy = (wy: number) => (wy - camY) * z;
    const unit = 2 * z; // screen px per logical art pixel

    // ---- tiles
    const tx0 = Math.max(0, Math.floor(camX / TILE) - 1), ty0 = Math.max(0, Math.floor(camY / TILE) - 1);
    const tx1 = Math.min(map.w - 1, Math.ceil((camX + vw) / TILE) + 1), ty1 = Math.min(map.h - 1, Math.ceil((camY + vh) / TILE) + 1);
    const tilePx = Math.ceil(TILE * z) + 1;
    for (let ty = ty0; ty <= ty1; ty++) {
      const row = map.tiles[ty];
      for (let tx = tx0; tx <= tx1; tx++) {
        const ch = row[tx];
        const variants = game.tileset[ch];
        if (!variants) continue;
        const variant = variants[(tx * 7 + ty * 13 + (tx * ty) % 3) % variants.length];
        ctx.drawImage(variant, Math.floor(sx(tx * TILE)), Math.floor(sy(ty * TILE)), tilePx, tilePx);
        if (ch === 'W') {
          // animated water shimmer
          const ph = t * 1.6 + tx * 0.7 + ty * 1.3;
          ctx.fillStyle = hexToRgba(pal.water3, 0.32);
          const wx = sx(tx * TILE), wy = sy(ty * TILE);
          ctx.fillRect(wx + ((Math.sin(ph) * 0.5 + 0.5) * 0.5) * TILE * z, wy + ((ty * 5 + Math.sin(ph * 1.3) * 3 + 8) % 16) / 16 * TILE * z, 5 * z, Math.max(1, z));
          ctx.fillRect(wx + ((Math.cos(ph * 0.8) * 0.5 + 0.5) * 0.55) * TILE * z, wy + ((tx * 7 + ph * 2) % 16) / 16 * TILE * z, 3.5 * z, Math.max(1, z));
        }
      }
    }

    // ---- dithering + ambient occlusion (dark edges where walls meet floors)
    const WALL_CH = 'xbkCfB';
    for (let ty = ty0; ty <= ty1; ty++) {
      const row = map.tiles[ty];
      for (let tx = tx0; tx <= tx1; tx++) {
        const ch = row[tx];
        const wx = sx(tx * TILE), wy = sy(ty * TILE);
        if ('gcsndGFw'.includes(ch)) {
          ctx.fillStyle = hexToRgba(pal.darker, 0.075);
          const step = 4 * z;
          for (let dy = ((tx + ty) % 2) * 2; dy < 16; dy += 4) {
            for (let dx = ((tx * 3 + ty) % 2) * 2; dx < 16; dx += 4) {
              ctx.fillRect(Math.floor(wx + dx / 16 * TILE * z), Math.floor(wy + dy / 16 * TILE * z), Math.max(1, Math.floor(z * 0.6)), Math.max(1, Math.floor(z * 0.6)));
            }
          }
        }
        if (WALL_CH.includes(ch)) {
          const th = Math.max(2, 0.24 * TILE * z);
          ctx.fillStyle = 'rgba(0,0,0,0.20)';
          if (tx + 1 <= tx1 && !WALL_CH.includes(row[tx + 1])) ctx.fillRect(wx + tilePx, wy, th, tilePx);
          if (tx - 1 >= tx0 && !WALL_CH.includes(row[tx - 1])) ctx.fillRect(wx - th, wy, th, tilePx);
          if (ty + 1 <= ty1 && !WALL_CH.includes(map.tiles[ty + 1][tx])) ctx.fillRect(wx, wy + tilePx, tilePx, th);
          if (ty - 1 >= ty0 && !WALL_CH.includes(map.tiles[ty - 1][tx])) ctx.fillRect(wx, wy - th, tilePx, th);
        }
      }
    }

    // ---- ground decals (no y-sort needed)
    for (const p of map.props) {
      if (p.kind === 'puddle' || p.kind === 'graffiti') {
        ctx.save(); ctx.translate(sx(p.x * TILE), sy(p.y * TILE)); ctx.scale(unit, unit); drawProp(ctx, p.kind, t, pal.accent, pal.accent2, false, pal); ctx.restore();
      }
    }
    // cell rug (decor)
    if (game.save.map.decor.rug) {
      const rugDef = game.itemDef(game.save.map.decor.rug);
      const spot = map.decorSpots.rug;
      if (rugDef && spot) {
        ctx.save(); ctx.translate(sx(spot.x * TILE), sy(spot.y * TILE)); ctx.scale(unit, unit);
        ctx.fillStyle = pal.accent2; ctx.fillRect(1, 3, 14, 10);
        ctx.fillStyle = pal.accent; ctx.fillRect(2, 4, 12, 1); ctx.fillRect(2, 11, 12, 1);
        ctx.fillStyle = pal.accent; ctx.fillRect(4, 6, 8, 4); ctx.fillStyle = pal.highlight; ctx.fillRect(6, 7, 4, 2);
        ctx.restore();
      }
    }

    // ---- y-sorted drawables
    type Drawable = { y: number; draw: () => void };
    const drawables: Drawable[] = [];

    for (const p of map.props) {
      if (p.kind === 'puddle' || p.kind === 'graffiti') continue;
      drawables.push({ y: (p.y + 0.92) * TILE, draw: () => {
        ctx.save(); ctx.translate(sx(p.x * TILE), sy(p.y * TILE)); ctx.scale(unit, unit);
        // soft contact shadow under the prop
        ctx.globalAlpha = 0.22; ctx.fillStyle = pal.darker;
        ctx.beginPath(); ctx.ellipse(8, 14.2, 7.2, 2.4, 0, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        drawProp(ctx, p.kind, t, pal.accent, pal.accent2, game.themeKey === 'schnee', pal);
        ctx.restore();
      } });
    }
    // cell decorations (poster, flag, plant, desk items)
    for (const slotKey of ['poster', 'flag', 'plant', 'desk'] as const) {
      const id = game.save.map.decor[slotKey];
      const spot = map.decorSpots[slotKey];
      if (!id || !spot) continue;
      const def = game.itemDef(id);
      if (!def?.decorSprite) continue;
      const sprite = def.decorSprite;
      const depth = slotKey === 'plant' ? (spot.y + 0.55) * TILE : (spot.y + 0.95) * TILE;
      drawables.push({ y: depth, draw: () => {
        ctx.save(); ctx.translate(sx(spot.x * TILE), sy(spot.y * TILE)); ctx.scale(unit, unit);
        drawDecorSprite(ctx, sprite, t, pal.accent, pal);
        ctx.restore();
      } });
    }
    // route objects
    const activeRoute = game.getActiveRoute();
    const nextObj = game.nextObjId();
    for (const o of map.routeObjs) {
      const done = !!activeRoute && game.isStepDone(activeRoute.id, o.step);
      const isActive = !!activeRoute && o.routeId === activeRoute.id;
      const isNext = isActive && o.id === nextObj;
      const st = { active: isActive, next: isNext, done };
      drawables.push({ y: (o.y + 0.86) * TILE, draw: () => {
        ctx.save(); ctx.translate(sx(o.x * TILE), sy(o.y * TILE)); ctx.scale(unit, unit);
        // soft contact shadow + ground ring
        ctx.globalAlpha = 0.2; ctx.fillStyle = pal.darker;
        ctx.beginPath(); ctx.ellipse(8, 14, 7, 2.3, 0, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = isNext ? 0.35 + 0.2 * Math.sin(t * 5) : isActive ? 0.22 : 0.1;
        ctx.fillStyle = isNext ? pal.accent : isActive ? pal.water3 : pal.highlight;
        ctx.beginPath(); ctx.ellipse(8, 13, 7, 3, 0, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        drawRouteSprite(ctx, o.sprite, t, pal.accent, st, pal);
        ctx.restore();
      } });
    }
    // NPCs & guards
    for (const n of game.npcs) {
      if (!this.isVisible(n.x, n.y, camX, camY, vw, vh, 3)) continue;
      drawables.push({ y: n.y * TILE + 6, draw: () => this.drawNpc(ctx, game, n, sx, sy, unit, t) });
    }
    // player
    drawables.push({ y: game.py * TILE + 6, draw: () => {
      const look = game.playerLook();
      const dir = game.save.map.dir;
      const state = game.playerState;
      softShadow(ctx, sx(game.px * TILE), sy(game.py * TILE), 11 * unit, 4 * unit, 0.26, pal.darker);
      drawCharacter(ctx, sx(game.px * TILE), sy(game.py * TILE), look, {
        dir, frame: game.walkPhase, state: state === 'use' ? 'use' : state, t, isPlayer: true, scale: unit,
      }, pal);
      // carried tool sparkle when idle? skip
        } });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.draw();

    // ---- laser beams between adjacent laser props
    const lasers = map.props.filter((p) => p.kind === 'laser');
    ctx.save();
    ctx.strokeStyle = pal.accent2; ctx.lineWidth = Math.max(2, 2.2 * z); ctx.globalAlpha = 0.55 + 0.3 * Math.sin(t * 6);
    for (let i = 0; i < lasers.length; i++) for (let j = i + 1; j < lasers.length; j++) {
      const a = lasers[i], b = lasers[j];
      if ((a.x === b.x && Math.abs(a.y - b.y) === 1) || (a.y === b.y && Math.abs(a.x - b.x) === 1)) {
        ctx.beginPath();
        ctx.moveTo(sx((a.x + 0.5) * TILE), sy((a.y + 0.5) * TILE));
        ctx.lineTo(sx((b.x + 0.5) * TILE), sy((b.y + 0.5) * TILE));
        ctx.stroke();
      }
    }
    ctx.restore();

    // ---- particles (world space, screen px)
    for (const p of game.particles) {
      const lifeT = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = Math.min(1, lifeT * 1.4);
      ctx.fillStyle = p.color;
      const s = Math.max(1.5, p.size * z * 0.55);
      ctx.fillRect(Math.round(sx(p.x * TILE) - s / 2), Math.round(sy(p.y * TILE) - s / 2), Math.ceil(s), Math.ceil(s));
    }
    ctx.globalAlpha = 1;

    // ---- night & lighting
    const night = game.nightFactor();
    const nightAlpha = game.theme.nightAlpha;
    const darkness = night * nightAlpha;
    if (darkness > 0.02) {
      ctx.fillStyle = pal.nightTint;
      ctx.globalAlpha = darkness;
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
      // additive light pools
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const addLight = (cx: number, cy: number, radiusPx: number, color: string, alpha: number) => {
        if (cx < -radiusPx || cy < -radiusPx || cx > W + radiusPx || cy > H + radiusPx) return;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, radiusPx);
        g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = alpha; ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(cx, cy, radiusPx, 0, Math.PI * 2); ctx.fill();
      };
      const glow = pal.lampGlow;
      for (const p of map.props) {
        if (p.kind !== 'lamp') continue;
        const flick = 0.72 + 0.28 * Math.sin(t * 11 + p.x * 2.1) * Math.sin(t * 2.7 + p.y);
        addLight(sx((p.x + 0.5) * TILE), sy((p.y + 0.3) * TILE), 5.2 * TILE * z * (0.9 + 0.1 * flick), hexToRgba(glow, 0.55), 0.28 * flick * night);
      }
      // light cones under lamps (downward pools) and rotating watchtower searchlights
      for (const p of map.props) {
        if (p.kind === 'lamp') {
          const lx = sx((p.x + 0.5) * TILE), ly = sy((p.y + 0.35) * TILE);
          const len = 5.4 * TILE * z;
          const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, len);
          g.addColorStop(0, hexToRgba(glow, 0.55)); g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.save(); ctx.globalAlpha = 0.2 * night; ctx.fillStyle = g;
          ctx.beginPath(); ctx.moveTo(lx, ly); ctx.arc(lx, ly, len, Math.PI * 0.12, Math.PI * 0.88); ctx.closePath(); ctx.fill();
          ctx.restore();
        } else if (p.kind === 'watchtower') {
          const lx = sx((p.x + 0.5) * TILE), ly = sy((p.y + 0.25) * TILE);
          const ang = t * 0.55 + p.x * 1.7 + p.y;
          const len = 9 * TILE * z;
          const ex = lx + Math.cos(ang) * len, ey = ly + Math.sin(ang) * len;
          const g = ctx.createLinearGradient(lx, ly, ex, ey);
          g.addColorStop(0, hexToRgba(pal.highlight, 0.5)); g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.save(); ctx.globalAlpha = 0.22 * night; ctx.fillStyle = g;
          ctx.beginPath(); ctx.moveTo(lx, ly);
          ctx.lineTo(lx + Math.cos(ang - 0.2) * len, ly + Math.sin(ang - 0.2) * len);
          ctx.lineTo(lx + Math.cos(ang + 0.2) * len, ly + Math.sin(ang + 0.2) * len);
          ctx.closePath(); ctx.fill(); ctx.restore();
        }
      }
      // window-ish warm light in worked rooms: skip; player glow
      addLight(sx(game.px * TILE), sy(game.py * TILE), 3.2 * TILE * z, hexToRgba(pal.lamp, 0.5), 0.22 * night);
      if (nextObj) {
        const o = map.routeObjs.find((x) => x.id === nextObj);
        if (o) addLight(sx((o.x + 0.5) * TILE), sy((o.y + 0.5) * TILE), 2.2 * TILE * z, hexToRgba(pal.accent, 0.6), 0.22 * night);
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    }

    // ---- weather overlay
    this.drawWeather(ctx, game, W, H, t);

    // ---- floating texts
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = 'bold 14px "Cascadia Mono", ui-monospace, monospace';
    for (const f of game.floats) {
      const a = Math.min(1, (f.life / f.maxLife) * 1.6);
      const x = sx(f.x * TILE), y = sy(f.y * TILE);
      ctx.globalAlpha = Math.max(0, a);
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(5, 8, 16, 0.85)';
      ctx.strokeText(f.text, x, y);
      ctx.fillStyle = f.color; ctx.fillText(f.text, x, y);
    }
    ctx.restore();

    // ---- NPC bubbles & alert marks
    for (const n of game.npcs) {
      const nx = sx(n.x * TILE), ny = sy(n.y * TILE);
      if (n.guard && n.state !== 'down' && n.state !== 'chase' && n.alert > 0.45) {
        ctx.save(); ctx.font = 'bold 18px monospace'; ctx.textAlign = 'center';
        ctx.fillStyle = n.alert > 0.8 ? pal.accent2 : pal.accent;
        ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.lineWidth = 4;
        const mark = n.alert > 0.8 ? '!' : '?';
        ctx.strokeText(mark, nx, ny - 52); ctx.fillText(mark, nx, ny - 52);
        ctx.restore();
      }
      if (n.guard && n.state === 'chase') {
        ctx.save(); ctx.font = 'bold 18px monospace'; ctx.textAlign = 'center';
        ctx.fillStyle = pal.accent2; ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.lineWidth = 4;
        ctx.strokeText('‼', nx, ny - 52); ctx.fillText('‼', nx, ny - 52);
        ctx.restore();
      }
      if (n.bubble && n.state !== 'down') {
        drawSpeechBubble(ctx, n.bubble.text, Math.min(W - 110, Math.max(110, nx)), ny - 34, 190, pal);
      }
    }
    for (const f of game.floats) {
      if (f.text === 'Z') {
        // Zzz are already drawn as floating text; add charm
        ctx.save(); ctx.font = 'bold 16px monospace'; ctx.fillStyle = 'rgba(230, 238, 255, 0.9)';
        ctx.fillText('z', sx(f.x * TILE) + 10, sy(f.y * TILE) - 12); ctx.restore();
      }
    }

    // ---- quest markers above NPCs, rooms and escape objects
    for (const mk of game.questMarkers()) {
      const mx = sx(mk.x * TILE), my = sy(mk.y * TILE) - 44 * Math.min(1.6, z);
      if (mx < -40 || mx > W + 40 || my < -40 || my > H + 40) continue;
      const bob = Math.sin(t * 4 + mk.x * 1.3) * 3;
      const col = mk.kind === 'talk' ? pal.accent : mk.kind === 'visit' ? pal.water3 : pal.accent2;
      ctx.save();
      ctx.translate(mx, my + bob);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = col; ctx.strokeStyle = pal.highlight; ctx.lineWidth = 2;
      ctx.fillRect(-7, -7, 14, 14); ctx.strokeRect(-7, -7, 14, 14);
      ctx.restore();
      ctx.save();
      ctx.font = 'bold 12px "Cascadia Mono", ui-monospace, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = pal.darker;
      ctx.fillText(mk.kind === 'talk' ? '!' : mk.kind === 'visit' ? '?' : '→', mx, my + bob + 1);
      ctx.restore();
    }

    // ---- interaction prompt
    if (game.focus && !game.uiBlocked && !game.action) {
      const f = game.focus;
      const px = sx((f.x + 0.5) * TILE), py = sy((f.y + 0.5) * TILE) - 26 * Math.min(1.6, z);
      const isRoute = f.kind === 'routeobj';
      ctx.save();
      ctx.font = 'bold 12px "Cascadia Mono", ui-monospace, monospace';
      const label = f.label;
      const tw = ctx.measureText(label).width;
      const bw = tw + 38, bh = 24;
      const bx = Math.max(6, Math.min(W - bw - 6, px - bw / 2)), by = Math.max(64, Math.min(H - 70, py - bh));
      ctx.fillStyle = hexToRgba(pal.void, 0.92);
      ctx.strokeStyle = isRoute ? pal.accent : hexToRgba(pal.accent2, 0.95);
      ctx.lineWidth = 1.5;
      roundRect(ctx, bx, by, bw, bh, 7); ctx.fill(); ctx.stroke();
      // key badge
      ctx.fillStyle = isRoute ? pal.accent : pal.accent2;
      roundRect(ctx, bx + 5, by + 4, 18, 16, 4); ctx.fill();
      ctx.fillStyle = pal.darker; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('E', bx + 14, by + 12.5);
      ctx.fillStyle = pal.highlight; ctx.textAlign = 'left';
      ctx.fillText(label, bx + 29, by + 12.5);
      ctx.restore();
    }

    // ---- minimap
    this.drawMinimap(game);
  }

  private isVisible(x: number, y: number, camX: number, camY: number, vw: number, vh: number, margin: number): boolean {
    const wx = x * TILE, wy = y * TILE;
    return wx >= camX - margin * TILE && wy >= camY - margin * TILE && wx <= camX + vw + margin * TILE && wy <= camY + vh + margin * TILE;
  }

  private drawNpc(ctx: CanvasRenderingContext2D, game: Game, n: NpcEntity, sx: (v: number) => number, sy: (v: number) => number, unit: number, t: number): void {
    const look = game.npcLook(n);
    const screenX = sx(n.x * TILE), screenY = sy(n.y * TILE);
    if (n.state === 'down') { drawDowned(ctx, screenX, screenY, unit, { top: look.top, skin: look.skin, bottom: look.bottom, hair: look.hair }, t, game.theme.palette); return; }
    const moving = n.state === 'patrol' || n.state === 'chase' || n.state === 'return' || (n.state === 'investigate' && !!n.investigate && Math.hypot(n.investigate.x - n.x, n.investigate.y - n.y) > 0.4);
    softShadow(ctx, screenX, screenY, 11 * unit, 4 * unit, 0.24, game.theme.palette.darker);
    drawCharacter(ctx, screenX, screenY, look, {
      dir: n.dir as Dir, frame: moving ? n.frame : 0, state: moving ? 'walk' : 'idle', t, guard: n.guard, scale: unit,
    }, game.theme.palette);
    // guard vision cone hint
    if (n.guard && n.state !== 'chase') {
      const fx = n.dir === 'left' ? -1 : n.dir === 'right' ? 1 : 0, fy = n.dir === 'up' ? -1 : n.dir === 'down' ? 1 : 0;
      ctx.save();
      ctx.globalAlpha = 0.07 + (n.alert > 0.4 ? 0.08 : 0);
      ctx.fillStyle = n.alert > 0.6 ? game.theme.palette.accent : game.theme.palette.water3;
      ctx.beginPath();
      ctx.moveTo(screenX, screenY);
      const R = 6.2 * TILE * game.zoom * 0.82;
      const base = Math.atan2(fy, fx);
      ctx.arc(screenX, screenY, R, base - 0.95, base + 0.95);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }

  private drawWeather(ctx: CanvasRenderingContext2D, game: Game, W: number, H: number, t: number): void {
    const type = game.save.weather;
    const pal = game.theme.palette;
    ctx.save();
    if (type === 'rain' || type === 'storm') {
      const heavy = type === 'storm';
      ctx.strokeStyle = hexToRgba(pal.water3, 0.45); ctx.lineWidth = 1.2;
      const count = heavy ? 190 : 130;
      ctx.beginPath();
      for (let i = 0; i < count; i++) {
        const sp = 0.75 + hash01(i * 3.1) * 0.6;
        const x = (hash01(i) * (W + 200) + t * 130 * sp) % (W + 200) - 100;
        const y = (hash01(i * 7.7) * H + t * 720 * sp) % H;
        ctx.moveTo(x, y); ctx.lineTo(x - 7, y + 17);
      }
      ctx.stroke();
      if (heavy && hash01(Math.floor(t * 2.3)) > 0.86) {
        ctx.fillStyle = hexToRgba(pal.snow, 0.10 + 0.16 * hash01(Math.floor(t * 17)));
        ctx.fillRect(0, 0, W, H);
      }
    } else if (type === 'snow') {
      const count = 150;
      for (let i = 0; i < count; i++) {
        const sp = 0.5 + hash01(i * 2.3);
        const x = (hash01(i) * (W + 80) + Math.sin(t * 0.9 + i) * 26 + t * 26 * sp) % (W + 80) - 40;
        const y = (hash01(i * 5.1) * H + t * 70 * sp) % H;
        const r = 1 + hash01(i * 9.7) * 2;
        ctx.fillStyle = hexToRgba(pal.snow, 0.45 + 0.45 * hash01(i * 4.3));
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = hexToRgba(pal.snow3, 0.08); ctx.fillRect(0, 0, W, H);
    } else if (type === 'sandstorm') {
      ctx.fillStyle = hexToRgba(pal.sand, 0.16); ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = hexToRgba(pal.sand2, 0.5); ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 140; i++) {
        const sp = 0.8 + hash01(i * 1.7) * 1.3;
        const x = (hash01(i) * (W + 300) + t * 520 * sp) % (W + 300) - 150;
        const y = (hash01(i * 6.3) * H + Math.sin(t * 1.2 + i) * 12) % H;
        const len = 10 + hash01(i * 2.1) * 22;
        ctx.moveTo(x, y); ctx.lineTo(x + len, y + 3);
      }
      ctx.stroke();
    } else if (type === 'fog') {
      ctx.fillStyle = hexToRgba(pal.snow3, 0.12); ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 7; i++) {
        const cx = ((hash01(i) * (W + 400) + t * (8 + i * 2)) % (W + 400)) - 200;
        const cy = hash01(i * 5.5) * H;
        const r = 150 + hash01(i * 9.1) * 170;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, hexToRgba(pal.snow, 0.13)); g.addColorStop(1, hexToRgba(pal.snow, 0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
      }
    } else if (type === 'clear') {
      // faint warm sun/cold tint
      ctx.fillStyle = hexToRgba(pal.lamp, 0.035); ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  }

  // ------------------------------------------------------------ minimap
  drawMinimap(game: Game): void {
    const ctx = this.mctx, cv = this.minimap;
    const W = cv.width, H = cv.height;
    const map = game.map, pal = game.theme.palette;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = pal.void; ctx.fillRect(0, 0, W, H);
    const s = Math.min(W / map.w, H / map.h);
    const ox = (W - map.w * s) / 2, oy = (H - map.h * s) / 2;
    for (let ty = 0; ty < map.h; ty++) {
      for (let tx = 0; tx < map.w; tx++) {
        const idx = ty * map.w + tx;
        if (!game.explored[idx]) continue;
        ctx.fillStyle = miniColor(map.tiles[ty][tx], pal);
        ctx.fillRect(ox + tx * s, oy + ty * s, Math.ceil(s), Math.ceil(s));
      }
    }
    // room outlines for discovered rooms
    for (const r of map.rooms) {
      if (!game.discoveredSet.has(r.id)) continue;
      ctx.strokeStyle = hexToRgba(pal.highlight, 0.22); ctx.lineWidth = 1;
      ctx.strokeRect(ox + r.x * s + 0.5, oy + r.y * s + 0.5, r.w * s - 1, r.h * s - 1);
    }
    // route objectives blue
    const nextObj = game.nextObjId();
    const t = game.visualTime;
    for (const o of map.routeObjs) {
      const px = ox + (o.x + 0.5) * s, py = oy + (o.y + 0.5) * s;
      const active = o.routeId === game.save.map.activeRoute;
      ctx.fillStyle = active ? pal.accent : hexToRgba(pal.accent, 0.55);
      const r = active ? 2.6 : 1.8;
      ctx.fillRect(px - r, py - r, r * 2, r * 2);
      if (o.id === nextObj) {
        ctx.strokeStyle = hexToRgba(pal.water3, 0.6 + 0.4 * Math.sin(t * 5)); ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(px, py, 4.2 + Math.sin(t * 5), 0, Math.PI * 2); ctx.stroke();
      }
    }
    // quest markers
    for (const mk of game.questMarkers()) {
      const px = ox + mk.x * s, py = oy + mk.y * s;
      ctx.save(); ctx.translate(px, py); ctx.rotate(Math.PI / 4);
      ctx.fillStyle = mk.kind === 'talk' ? pal.accent : mk.kind === 'visit' ? pal.water3 : pal.accent2;
      ctx.fillRect(-2.6, -2.6, 5.2, 5.2);
      ctx.strokeStyle = pal.highlight; ctx.lineWidth = 1; ctx.strokeRect(-2.6, -2.6, 5.2, 5.2);
      ctx.restore();
    }
    // NPCs yellow, guards red
    for (const n of game.npcs) {
      if (n.state === 'down') continue;
      const px = ox + n.x * s, py = oy + n.y * s;
      ctx.fillStyle = n.guard ? pal.accent2 : pal.accent;
      ctx.beginPath(); ctx.arc(px, py, n.guard ? 2.2 : 1.9, 0, Math.PI * 2); ctx.fill();
      if (n.guard && n.state === 'chase') {
        ctx.strokeStyle = pal.accent2; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(px, py, 4 + Math.sin(t * 9) * 1, 0, Math.PI * 2); ctx.stroke();
      }
    }
    // player
    const ppx = ox + game.px * s, ppy = oy + game.py * s;
    ctx.fillStyle = pal.grass4 || pal.accent;
    ctx.beginPath(); ctx.arc(ppx, ppy, 3.1, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = pal.highlight; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(ppx, ppy, 3.1, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = hexToRgba(pal.grass4, 0.5 + 0.35 * Math.sin(t * 4));
    ctx.beginPath(); ctx.arc(ppx, ppy, 5.5 + Math.sin(t * 4) * 1.2, 0, Math.PI * 2); ctx.stroke();
    // frame
    ctx.strokeStyle = hexToRgba(pal.highlight, 0.08); ctx.lineWidth = 1; ctx.strokeRect(0.5, 0.5, W - 1, H - 1);
  }

  // ------------------------------------------------------------ full map
  drawFullMap(canvas: HTMLCanvasElement, game: Game): void {
    const CW = 896, CH = 576;
    if (canvas.width !== CW) canvas.width = CW;
    if (canvas.height !== CH) canvas.height = CH;
    const ctx = canvas.getContext('2d')!;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    const map = game.map, pal = game.theme.palette, view = game.view, t = game.visualTime;
    ctx.fillStyle = pal.void; ctx.fillRect(0, 0, CW, CH);
    const cs = 16 * view.zoom;
    const ox = (CW - map.w * cs) / 2 + view.panX;
    const oy = (CH - map.h * cs) / 2 + view.panY;
    const tx0 = Math.max(0, Math.floor(-ox / cs)), ty0 = Math.max(0, Math.floor(-oy / cs));
    const tx1 = Math.min(map.w - 1, Math.ceil((CW - ox) / cs)), ty1 = Math.min(map.h - 1, Math.ceil((CH - oy) / cs));
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        const idx = ty * map.w + tx;
        const seen = game.explored[idx];
        ctx.fillStyle = seen ? miniColor(map.tiles[ty][tx], pal) : pal.darker;
        ctx.fillRect(Math.floor(ox + tx * cs), Math.floor(oy + ty * cs), Math.ceil(cs) + 1, Math.ceil(cs) + 1);
      }
    }
    if (view.zoom > 1.35) {
      ctx.strokeStyle = hexToRgba(pal.highlight, 0.06); ctx.lineWidth = 1;
      ctx.beginPath();
      for (let tx = tx0; tx <= tx1 + 1; tx++) { ctx.moveTo(Math.floor(ox + tx * cs) + 0.5, 0); ctx.lineTo(Math.floor(ox + tx * cs) + 0.5, CH); }
      for (let ty = ty0; ty <= ty1 + 1; ty++) { ctx.moveTo(0, Math.floor(oy + ty * cs) + 0.5); ctx.lineTo(CW, Math.floor(oy + ty * cs) + 0.5); }
      ctx.stroke();
    }
    const cx = (tx: number) => ox + (tx + 0.5) * cs;
    const cy = (ty: number) => oy + (ty + 0.5) * cs;

    // room names (only discovered)
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const r of map.rooms) {
      if (!game.discoveredSet.has(r.id)) continue;
      ctx.font = `bold ${Math.max(9, Math.min(13, cs * 0.62))}px "Cascadia Mono", ui-monospace, monospace`;
      const label = r.name;
      const x = cx(r.x + r.w / 2 - 0.5), y = cy(r.y + r.h / 2 - 0.5);
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(5, 9, 18, 0.85)';
      ctx.strokeText(label, x, y);
      ctx.fillStyle = pal.highlight;
      ctx.fillText(label, x, y);
      ctx.strokeStyle = hexToRgba(pal.highlight, 0.18); ctx.lineWidth = 1;
      ctx.strokeRect(ox + r.x * cs + 0.5, oy + r.y * cs + 0.5, r.w * cs - 1, r.h * cs - 1);
    }

    // route drawing of active route
    const route = game.getActiveRoute();
    if (route) {
      const pts: { x: number; y: number; done: boolean; objId: string }[] = [];
      for (const step of route.steps) {
        if (step.type !== 'use' && step.type !== 'exit') continue;
        const o = map.routeObjs.find((r) => r.id === step.obj);
        if (o) pts.push({ x: o.x + 0.5, y: o.y + 0.5, done: game.isStepDone(route.id, step.id), objId: o.id });
      }
      ctx.save();
      ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.setLineDash([7, 5]);
      for (let i = 0; i < pts.length - 1; i++) {
        ctx.strokeStyle = pts[i].done ? hexToRgba(pal.grass4, 0.85) : hexToRgba(pal.accent, 0.9);
        ctx.beginPath(); ctx.moveTo(ox + pts[i].x * cs, oy + pts[i].y * cs); ctx.lineTo(ox + pts[i + 1].x * cs, oy + pts[i + 1].y * cs); ctx.stroke();
      }
      ctx.restore();
    }

    // freehand drawings
    ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const d of game.save.drawings) {
      if (d.pts.length < 2) continue;
      ctx.strokeStyle = d.color;
      ctx.beginPath();
      ctx.moveTo(ox + d.pts[0][0] * cs, oy + d.pts[0][1] * cs);
      for (let i = 1; i < d.pts.length; i++) ctx.lineTo(ox + d.pts[i][0] * cs, oy + d.pts[i][1] * cs);
      ctx.stroke();
    }
    if (view.penStrokes.length) {
      for (const d of view.penStrokes) {
        if (d.pts.length < 2) continue;
        ctx.strokeStyle = d.color; ctx.beginPath();
        ctx.moveTo(ox + d.pts[0][0] * cs, oy + d.pts[0][1] * cs);
        for (let i = 1; i < d.pts.length; i++) ctx.lineTo(ox + d.pts[i][0] * cs, oy + d.pts[i][1] * cs);
        ctx.stroke();
      }
    }

    // route objectives
    const nextObj = game.nextObjId();
    for (const o of map.routeObjs) {
      const x = cx(o.x), y = cy(o.y);
      const active = route && o.routeId === route.id;
      const done = active && game.isStepDone(route.id, o.step);
      ctx.save();
      ctx.translate(x, y); ctx.rotate(Math.PI / 4);
      const r = active ? 5.5 : 4;
      ctx.fillStyle = done ? pal.grass4 : active ? pal.accent : hexToRgba(pal.accent, 0.62);
      ctx.fillRect(-r / 2, -r / 2, r, r);
      ctx.strokeStyle = hexToRgba(pal.highlight, 0.85); ctx.lineWidth = 1; ctx.strokeRect(-r / 2, -r / 2, r, r);
      ctx.restore();
      if (o.id === nextObj) {
        ctx.strokeStyle = hexToRgba(pal.water3, 0.65 + 0.35 * Math.sin(t * 5)); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x, y, 11 + Math.sin(t * 5) * 2, 0, Math.PI * 2); ctx.stroke();
        ctx.font = 'bold 10px "Cascadia Mono", ui-monospace, monospace'; ctx.textAlign = 'center';
        const label = o.label;
        const tw = ctx.measureText(label).width + 10;
        const lx = Math.max(tw / 2 + 2, Math.min(CW - tw / 2 - 2, x)), ly = Math.max(12, y - 16);
        const idx2 = map.routeObjs.indexOf(o);
        void idx2;
        ctx.fillStyle = 'rgba(7, 12, 24, 0.88)';
        roundRect(ctx, lx - tw / 2, ly - 9, tw, 16, 4); ctx.fill();
        ctx.fillStyle = pal.water3; ctx.fillText(label, lx, ly);
      }
    }

    // quest markers
    for (const mk of game.questMarkers()) {
      const x = ox + mk.x * cs, y = oy + mk.y * cs;
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4);
      ctx.fillStyle = mk.kind === 'talk' ? pal.accent : mk.kind === 'visit' ? pal.water3 : pal.accent2;
      ctx.fillRect(-5, -5, 10, 10);
      ctx.strokeStyle = pal.highlight; ctx.lineWidth = 1.5; ctx.strokeRect(-5, -5, 10, 10);
      ctx.restore();
    }

    // custom markers
    for (const m of game.save.markers) {
      const x = cx(m.x), y = cy(m.y);
      ctx.save();
      ctx.translate(x, y);
      ctx.font = 'bold 14px "Cascadia Mono", ui-monospace, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(5, 8, 16, 0.9)';
      ctx.strokeText(m.kind, 0, 0);
      ctx.fillStyle = m.color; ctx.fillText(m.kind, 0, 0);
      ctx.restore();
    }
    if (view.pendingStamp) {
      const ps = view.pendingStamp;
      ctx.save();
      ctx.font = 'bold 15px "Cascadia Mono", ui-monospace, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(5, 8, 16, 0.9)';
      ctx.strokeText(ps.kind, cx(ps.x - 0.5), cy(ps.y - 0.5));
      ctx.fillStyle = ps.color; ctx.fillText(ps.kind, cx(ps.x - 0.5), cy(ps.y - 0.5));
      ctx.restore();
    }

    // NPCs, guards, player
    for (const n of game.npcs) {
      if (n.state === 'down') continue;
      const x = ox + n.x * cs, y = oy + n.y * cs;
      ctx.fillStyle = n.guard ? pal.accent2 : pal.accent;
      ctx.beginPath(); ctx.arc(x, y, n.guard ? 4.2 : 3.4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 1; ctx.stroke();
    }
    const px = ox + game.px * cs, py = oy + game.py * cs;
    ctx.fillStyle = pal.grass4 || pal.accent;
    ctx.beginPath(); ctx.arc(px, py, 6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = pal.highlight; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = hexToRgba(pal.grass4, 0.5 + 0.35 * Math.sin(t * 4)); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(px, py, 10 + Math.sin(t * 4) * 2, 0, Math.PI * 2); ctx.stroke();

    // border frame
    ctx.strokeStyle = hexToRgba(pal.highlight, 0.08); ctx.lineWidth = 1; ctx.strokeRect(0.5, 0.5, CW - 1, CH - 1);
  }
}

/** Map transform helpers shared with UI pointer handlers. Canvas is 896×576. */
export const FULLMAP_W = 896;
export const FULLMAP_H = 576;
export function fullMapTileToCanvas(game: Game, tx: number, ty: number): { x: number; y: number } {
  const view = game.view, cs = 16 * view.zoom;
  return { x: (FULLMAP_W - game.map.w * cs) / 2 + view.panX + tx * cs, y: (FULLMAP_H - game.map.h * cs) / 2 + view.panY + ty * cs };
}
export function fullMapCanvasToTile(game: Game, x: number, y: number): { x: number; y: number } {
  const view = game.view, cs = 16 * view.zoom;
  return { x: (x - (FULLMAP_W - game.map.w * cs) / 2 - view.panX) / cs, y: (y - (FULLMAP_H - game.map.h * cs) / 2 - view.panY) / cs };
}

function hexToRgba(hex: string, alpha: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return `rgba(255, 220, 150, ${alpha})`;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/** Color used for tiles on minimap & full map. */
export function miniColor(ch: string, pal: Record<string, string>): string {
  switch (ch) {
    case '.': return pal.void || pal.darker;
    case 'g': return pal.grass;
    case 'r': return pal.road;
    case 'c': return pal.concrete;
    case 't': return pal.tarmac;
    case 'd': return pal.dirt;
    case 's': return pal.sand;
    case 'n': return pal.snow;
    case 'i': return pal.ice;
    case 'w': return pal.wood;
    case 'W': return pal.waterDeep || pal.water;
    case 'b': return pal.brick2;
    case 'x': return pal.wall || pal.dark;
    case 'f': return pal.fence || pal.metal;
    case 'B': return pal.dark || pal.void;
    case 'D': return pal.door || pal.wood;
    case 'k': return pal.weak || pal.concrete;
    case 'C': return pal.cliff2 || pal.concrete;
    case 'S': return pal.stone;
    case 'M': return pal.metal2 || pal.metal;
    case 'F': return pal.concrete4 || pal.concrete2;
    case 'G': return pal.dirt2 || pal.dirt;
    default: return pal.dark || pal.void;
  }
}

// Keeps the type import used when TS strips types.
export type { Item };
