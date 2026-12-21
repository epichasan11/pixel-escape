// Core game simulation: movement, schedule, NPC AI, heat, inventory, crafting, routes, cell, escape.
import { audio } from './audio';
import type { SfxName } from './audio';
import { TILE, buildTiles } from './sprites';
import type { TileSet } from './sprites';
import { themeForMap } from './data';
import type {
  GameData, SaveData, MapDef, ThemeDef, Dir, InvSlot, ItemDef, NpcDef, RouteDef, RouteStep, RouteObjDef,
  ScheduleWindow, PropDef, LoreEntry, WeatherDef, ZoneDef, RoomDef, MapSave, NpcLook, TilePoint, Marker, Drawing,
  QuestDef, QuestStepDef, QuestMeta, AchievementDef, ItemStatus, GangDef,
} from './types';

export type ToastKind = 'info' | 'good' | 'bad' | 'heat';
export const INV_SIZE = 12;
export const STASH_SIZE = 12;
export const STACK = 10;

export interface HideDef { id: string; name: string; risk: number; slots: number; desc: string; }
export const HIDE_DEFS: HideDef[] = [
  { id: 'matratze', name: 'Unter der Matratze', risk: 0.12, slots: 4, desc: 'Weiches Versteck im Zellenbett. Wird bei Kontrollen oft zuerst angehoben.' },
  { id: 'lueftung', name: 'Im Lüftungsschacht', risk: 0.08, slots: 3, desc: 'Hinter dem Gitter über der Zellentür. Schwer zu finden, aber eng.' },
  { id: 'poster', name: 'Hinter dem Poster', risk: 0.15, slots: 3, desc: 'Ein loses Stück Wand hinter dem Poster. Fällt bei Kontrollen leicht auf.' },
  { id: 'toilette', name: 'In der Toilette', risk: 0.18, slots: 2, desc: 'Wasserdicht verpackt im Spülkasten. Unangenehm, aber selten durchsucht.' },
  { id: 'hof', name: 'Im Hof vergraben', risk: 0.22, slots: 4, desc: 'Unter einem Stein im Hof. Sicher vor Zellenkontrollen, aber Witterung und Spaziergänge sind ein Risiko.' },
  { id: 'kumpel', name: 'Bei einem Kumpel', risk: 0.25, slots: 4, desc: 'Ein vertrauter Häftling bewahrt es auf – solange eure Freundschaft hält.' },
];
export const STATUS_LABEL: Record<ItemStatus, string> = { legal: 'Legal', geduldet: 'Geduldet', illegal: 'Illegal' };
export const RANK_LEVEL: Record<string, number> = { 'Rekrut': 1, 'Wärter': 2, 'Oberwärter': 3, 'Hauptwächter': 4, 'Direktor': 5 };
export type PenaltySeverity = 'warning' | 'confiscate' | 'fine' | 'solitary' | 'transfer';
export interface PenaltyResult { severity: PenaltySeverity; lost: string[]; moneyLost: number; text: string; }
export interface QuestProgressInfo { quest: QuestDef; meta: QuestMeta; steps: { step: QuestStepDef; done: boolean; current: number; need: number }[]; done: boolean; awaitingChoice: boolean; }
export interface QuestMarker { x: number; y: number; label: string; kind: 'talk' | 'visit' | 'escape'; }

const SOLID_TILES = new Set(['.', 'b', 'x', 'f', 'B', 'k', 'C', 'W']);
const SOLID_PROPS = new Set(['bed', 'desk', 'locker', 'work', 'shop', 'table', 'weights', 'treadmill', 'bookshelf', 'medbay', 'sink', 'shower', 'crate', 'barrel']);
const SIGHT_BLOCK_TILES = new Set(['x', 'b', 'B', 'k', 'C', 'f']);
const SIGHT_BLOCK_PROPS = new Set(['locker', 'bookshelf', 'crate', 'barrel', 'watchtower']);
const DIRV: Record<Dir, { x: number; y: number }> = { down: { x: 0, y: 1 }, up: { x: 0, y: -1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
const WALKABLE_HINT = ['down', 'left', 'right', 'up'] as Dir[];

export interface Particle {
  x: number; y: number; vx: number; vy: number; life: number; maxLife: number; color: string; size: number; gravity: number;
}
export interface FloatText { x: number; y: number; text: string; color: string; life: number; maxLife: number; }
export interface GameAction {
  label: string; duration: number; elapsed: number;
  kind: 'dig' | 'saw' | 'work' | 'use' | 'eat' | 'shower' | 'sleep' | 'rest' | 'fight' | 'talk';
  particle: 'dust' | 'spark' | 'water' | 'smoke' | 'none';
  particleTimer: number; onDone: () => void;
}
export interface NpcEntity {
  id: string; def: NpcDef; guard: boolean;
  x: number; y: number; dir: Dir; homeX: number; homeY: number;
  waypoints: TilePoint[]; wpIndex: number; waitTimer: number;
  state: 'idle' | 'patrol' | 'chase' | 'return' | 'investigate' | 'down' | 'talk';
  hp: number; maxHp: number; alert: number; lostTimer: number; downTimer: number;
  frame: number; animTimer: number; bubble: { text: string; timer: number } | null; barkTimer: number;
  investigate: { x: number; y: number; timer: number } | null;
  stuck: number; attackTimer: number; chaseBark: number; lockTimer: number; searchCooldown: number;
}
export interface FocusTarget { kind: 'prop' | 'npc' | 'routeobj'; id: string; x: number; y: number; label: string; }
export interface GameHooks {
  toast: (text: string, kind?: ToastKind) => void;
  refresh: () => void;
  openDialog: (npcId: string) => void;
  openShop: () => void;
  openLore: (kind: 'radio' | 'newspaper' | 'note', entry: LoreEntry) => void;
  openCell: () => void;
  openPlan: () => void;
  openJail: (info: JailInfo) => void;
  openEscape: (info: EscapeInfo) => void;
  autosave: () => void;
  shake: (amount: number) => void;
  flash: (color: string, ms?: number) => void;
  openTransfer: (mapId: string) => void;
}
export interface EscapeInfo { route: RouteDef; mapId: string; mapName: string; seconds: number; day: number; firstTime: boolean; }
export interface JailInfo { guardName: string; lostItems: string[]; moneyLost: number; seconds: number; solitary?: boolean; reason?: string; }
export interface RouteReadiness { ok: boolean; reason?: string; auto: RouteStep[]; }
export interface RouteStepStatus { step: RouteStep; state: 'done' | 'next' | 'ready' | 'pending'; }
export type DecoSprite = string;
export interface MapViewState {
  zoom: number; panX: number; panY: number; tool: 'pan' | 'marker' | 'pen' | 'erase' | 'stamp';
  markerKind: string; color: string; pendingStamp: { x: number; y: number; kind: string; color: string } | null;
  penStrokes: Drawing[];
}

export const noopHooks: GameHooks = {
  toast: () => {}, refresh: () => {}, openDialog: () => {}, openShop: () => {}, openLore: () => {}, openCell: () => {},
  openPlan: () => {}, openJail: () => {}, openEscape: () => {}, autosave: () => {}, shake: () => {}, flash: () => {}, openTransfer: () => {},
};

function freshMapSave(map: MapDef, maxHp: number, maxStamina: number): MapSave {
  return {
    x: map.spawn.x + 0.5, y: map.spawn.y + 0.5, dir: 'down', hp: maxHp, stamina: maxStamina, heat: 0,
    looted: {}, robbed: {}, appellDay: 0, rollDay: 0, rollMissedDay: 0, searchDay: 0, medbayDay: 0,
    workDay: 0, workCountDay: 0, mealDay: 0, showerDay: 0, askedDay: {},
    activeRoute: null, progress: {}, flags: {}, discovered: [], visitedTiles: [], escapedRoutes: [], decor: {}, cycles: {}, hides: {},
  };
}

export const maxHpOf = (stats: { health: number }) => Math.round(60 + stats.health * 0.8);
export const maxStaminaOf = (stats: { stamina: number }) => Math.round(100 + stats.stamina * 0.6);

export function createNewSave(data: GameData, mapId: string): SaveData {
  const map = data.maps.get(mapId) || data.maps.get(data.mapsIndex.order[0])!;
  const theme = themeForMap(data, map.id);
  const stats = { strength: 10, speed: 10, smarts: 10, health: 10, stamina: 10 };
  const inv: (InvSlot | null)[] = emptySlots(INV_SIZE);
  inv[0] = { id: 'choco', count: 1 };
  inv[1] = { id: 'paper', count: 1 };
  return {
    version: 1, mapId: map.id, stats, money: 35, inventory: inv, stash: emptySlots(STASH_SIZE),
    rep: { haeftlinge: 0, wachen: 0, personal: 0, banden: 0 }, quests: {}, questMeta: {},
    achievements: {}, craftedRecipes: [], counters: {}, metNpcs: [], storyChoices: {}, shortcuts: [], seenItems: [],
    day: 1, minutes: 360, weather: theme.weather[0].type, weatherLeft: 100,
    playSeconds: 0, totalEscapes: 0, escapedByMap: {}, visitedMaps: [map.id],
    musicOn: true, radioIdx: 0, radioTicker: 12, tipIdx: 0, tipTimer: 10, introSeen: false,
    notesRead: [], markers: [], drawings: [],
    map: freshMapSave(map, maxHpOf(stats), maxStaminaOf(stats)),
  };
}

/** Transfer the same prisoner profile to another prison: stats, money, inventory, rep and quests stay. */
export function transferSaveToMap(data: GameData, save: SaveData, mapId: string): SaveData {
  const map = data.maps.get(mapId)!;
  const theme = themeForMap(data, map.id);
  const visited = save.visitedMaps.includes(mapId) ? save.visitedMaps : [...save.visitedMaps, mapId];
  return {
    ...save,
    mapId, day: 1, minutes: 360,
    weather: pickWeatherFor(theme, theme.weather[0].type), weatherLeft: 100,
    radioIdx: 0, radioTicker: 12, tipIdx: 0, tipTimer: 10,
    inventory: save.inventory.map((s) => (s ? { ...s } : null)),
    stash: emptySlots(STASH_SIZE),
    marker: undefined, markers: [], drawings: [],
    visitedMaps: visited,
    map: freshMapSave(map, maxHpOf(save.stats), maxStaminaOf(save.stats)),
  } as SaveData;
}

export function pickWeatherFor(theme: ThemeDef, exclude?: string): string {
  const list = theme.weather;
  const candidates = list.filter((w) => w.type !== exclude);
  const pool = candidates.length ? candidates : list;
  const total = pool.reduce((a, w) => a + w.weight, 0);
  let r = Math.random() * total;
  for (const w of pool) { r -= w.weight; if (r <= 0) return w.type; }
  return pool[0].type;
}

export function emptySlots(n: number): (InvSlot | null)[] { return Array.from({ length: n }, () => null); }
export function inTimeRange(m: number, from: number, to: number): boolean {
  if (from === 0 && to === 24) return true;
  if (from < to) return m >= from && m < to;
  return m >= from || m < to;
}
export function fmtClock(minutes: number): string {
  const m = ((Math.floor(minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}
export function fmtDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}` : `${m}:${String(r).padStart(2, '0')}`;
}

export class Game {
  data: GameData;
  save: SaveData;
  map: MapDef;
  theme: ThemeDef;
  themeKey: string;
  tileset: TileSet;
  npcs: NpcEntity[] = [];
  particles: Particle[] = [];
  floats: FloatText[] = [];
  action: GameAction | null = null;
  focus: FocusTarget | null = null;
  uiBlocked = false;
  visualTime = 0;
  shake = 0;
  zoom = 2;
  hooks: GameHooks = noopHooks;
  explored: Uint8Array;
  discoveredSet = new Set<string>();
  view: MapViewState = { zoom: 1, panX: 0, panY: 0, tool: 'pan', markerKind: 'X', color: '#f0a638', pendingStamp: null, penStrokes: [] };
  private propSolid = new Map<string, PropDef>();
  private propAt = new Map<string, PropDef>();
  private robjAt = new Map<string, RouteObjDef>();
  private lastWinKey = '';
  private rollcallBadTime = 0;
  private exhausted = false;
  private attackCooldown = 0;
  private arrestCooldown = 0;
  private exploreTimer = 0;
  private autosaveAcc = 0;
  private crimeUntil = -1;
  private visitedSet = new Set<number>();
  private pendingJail = false;
  achievementPopups: AchievementDef[] = [];
  private achTimer = 0;
  private questTimer = 0;
  private randomEventTimer = 40 + Math.random() * 30;
  private violenceThisRun = false;
  private lastRoomId = '';
  private playerRunning = false;

  constructor(data: GameData, save: SaveData, hooks?: Partial<GameHooks>) {
    this.data = data;
    this.save = save;
    // Normalise saves created before the extended systems existed.
    if (!save.questMeta) save.questMeta = {};
    if (!save.achievements) save.achievements = {};
    if (!save.craftedRecipes) save.craftedRecipes = [];
    if (!save.counters) save.counters = {};
    if (!save.metNpcs) save.metNpcs = [];
    if (!save.storyChoices) save.storyChoices = {};
    if (!save.shortcuts) save.shortcuts = [];
    if (!save.seenItems) save.seenItems = [];
    if (!save.map.hides) save.map.hides = {};
    this.hooks = { ...noopHooks, ...(hooks || {}) };
    this.map = data.maps.get(save.mapId) || data.maps.get(data.mapsIndex.order[0])!;
    this.theme = themeForMap(data, this.map.id);
    this.themeKey = this.map.id;
    this.tileset = buildTiles(this.theme.palette);
    this.explored = new Uint8Array(this.map.w * this.map.h);
    this.setupMap();
  }

  // ------------------------------------------------------------ setup
  private setupMap(): void {
    const m = this.map;
    this.propSolid.clear(); this.propAt.clear(); this.robjAt.clear();
    for (const p of m.props) {
      this.propAt.set(`${p.x},${p.y}`, p);
      if (SOLID_PROPS.has(p.kind)) this.propSolid.set(`${p.x},${p.y}`, p);
    }
    for (const o of m.routeObjs) this.robjAt.set(`${o.x},${o.y}`, o);
    this.discoveredSet = new Set(this.save.map.discovered);
    this.visitedSet = new Set(this.save.map.visitedTiles);
    this.explored.fill(0);
    for (const idx of this.save.map.visitedTiles) if (idx >= 0 && idx < this.explored.length) this.explored[idx] = 1;
    for (const r of m.rooms) if (this.discoveredSet.has(r.id)) this.revealRoomTiles(r);

    this.npcs = [];
    for (const e of m.npcs) {
      const def = this.data.npcById.get(e.npc);
      if (!def) continue;
      this.npcs.push(this.makeNpc(def, e.x + 0.5, e.y + 0.5, !!e.guard, []));
    }
    for (const g of m.guards) {
      const def = this.data.npcById.get(g.npc);
      if (!def) continue;
      const wps = g.route.map((p) => ({ x: p.x + 0.5, y: p.y + 0.5 }));
      if (!wps.length) continue;
      const ent = this.makeNpc(def, wps[0].x, wps[0].y, true, wps);
      ent.wpIndex = 1 % wps.length;
      ent.waitTimer = 0.6 + Math.random() * 1.6;
      ent.dir = this.dirTo(ent.x, ent.y, wps[ent.wpIndex].x, wps[ent.wpIndex].y);
      this.npcs.push(ent);
    }
    // ensure weather valid for this theme
    if (!this.theme.weather.some((w) => w.type === this.save.weather)) this.save.weather = this.theme.weather[0].type;
    if (!(this.save.weatherLeft > 0)) this.save.weatherLeft = 100;
    // discover starting room + explore around spawn
    this.updateExploration(true);
    const room = this.roomAt(this.save.map.x, this.save.map.y);
    if (room) this.discoverRoom(room, true);
    this.lastWinKey = this.winKey(this.currentWindow());
    this.action = null;
    this.focus = null;
    this.particles = [];
    this.floats = [];
    this.bumpCounter(`visited_${this.map.id}`);
    if (this.save.weather) this.save.counters[`weather_${this.save.weather}`] = 1;
    const startRoom = this.roomAt(this.save.map.x, this.save.map.y);
    this.lastRoomId = startRoom ? startRoom.id : '';
    this.updateFocus();
  }

  private makeNpc(def: NpcDef, x: number, y: number, guard: boolean, waypoints: TilePoint[]): NpcEntity {
    const diff = this.map.difficulty || 1;
    const maxHp = guard ? 46 + diff * 8 : 34 + diff * 4;
    return {
      id: def.id, def, guard, x, y, dir: 'down', homeX: x, homeY: y, waypoints, wpIndex: 0, waitTimer: 0.8 + Math.random() * 2,
      state: 'idle', hp: maxHp, maxHp, alert: 0, lostTimer: 0, downTimer: 0, frame: 0, animTimer: 0,
      bubble: null, barkTimer: 5 + Math.random() * 9, investigate: null, stuck: 0, attackTimer: 0, chaseBark: 0, lockTimer: 0, searchCooldown: 0,
    };
  }

  private revealRoomTiles(r: RoomDef): void {
    const m = this.map;
    for (let y = Math.max(0, r.y); y < Math.min(m.h, r.y + r.h); y++) {
      for (let x = Math.max(0, r.x); x < Math.min(m.w, r.x + r.w); x++) {
        const idx = y * m.w + x;
        if (!this.explored[idx]) {
          this.explored[idx] = 1;
          if (!this.visitedSet.has(idx)) { this.visitedSet.add(idx); this.save.map.visitedTiles.push(idx); }
        }
      }
    }
  }

  // ------------------------------------------------------------ basic getters
  get maxHp(): number { return maxHpOf(this.save.stats); }
  get maxStamina(): number { return maxStaminaOf(this.save.stats); }
  get px(): number { return this.save.map.x; }
  get py(): number { return this.save.map.y; }
  get absMinutes(): number { return (this.save.day - 1) * 1440 + this.save.minutes; }
  minuteOfDay(): number { const m = ((this.save.minutes % 1440) + 1440) % 1440; return m; }
  itemName(id: string): string { return this.data.itemById.get(id)?.name || id; }
  itemDef(id: string): ItemDef | undefined { return this.data.itemById.get(id); }

  // ------------------------------------------------------------ item status, controls & penalties
  statusOf(idOrDef: string | ItemDef): ItemStatus {
    const def = typeof idOrDef === 'string' ? this.itemDef(idOrDef) : idOrDef;
    if (!def) return 'legal';
    return def.status || (def.contraband ? 'illegal' : 'legal');
  }
  statusLabel(idOrDef: string | ItemDef): string { return STATUS_LABEL[this.statusOf(idOrDef)]; }
  isIllegal(idOrDef: string | ItemDef): boolean { return this.statusOf(idOrDef) === 'illegal'; }
  /** Traders and gangs charge more for illegal and tolerated goods. */
  buyPrice(def: ItemDef): number {
    const st = this.statusOf(def);
    const mult = st === 'illegal' ? 1.75 : st === 'geduldet' ? 1.25 : 1;
    return Math.round(def.price * mult);
  }
  visibleIllegal(): { index: number; slot: InvSlot; def: ItemDef }[] {
    const out: { index: number; slot: InvSlot; def: ItemDef }[] = [];
    for (let i = 0; i < this.save.inventory.length; i++) {
      const s = this.save.inventory[i];
      if (!s) continue;
      const def = this.itemDef(s.id);
      if (def && this.statusOf(def) === 'illegal') out.push({ index: i, slot: s, def });
    }
    return out;
  }
  hasVisibleIllegal(): boolean { return this.visibleIllegal().length > 0; }
  toleratedOutsideCell(): boolean {
    if (this.inCell(this.px, this.py)) return false;
    return this.save.inventory.some((s) => s && this.statusOf(s.id) === 'geduldet');
  }
  private bumpCounter(key: string, amount = 1): void {
    this.save.counters[key] = (this.save.counters[key] || 0) + amount;
  }
  private addMoney(amount: number): void {
    if (amount <= 0) return;
    this.save.money += amount;
    this.bumpCounter('moneyEarned', amount);
  }
  private removeIllegalFromInventory(): string[] {
    const lost: string[] = [];
    for (let i = 0; i < this.save.inventory.length; i++) {
      const s = this.save.inventory[i];
      if (!s) continue;
      const def = this.itemDef(s.id);
      if (def && this.statusOf(def) === 'illegal') {
        lost.push(`${def.name}${s.count > 1 ? ` ×${s.count}` : ''}`);
        this.save.inventory[i] = null;
      }
    }
    return lost;
  }
  /** Applies a penalty by severity: warning, confiscation, fine, solitary confinement or transfer. */
  applyPenalty(severity: PenaltySeverity, reason: string, guardName = 'Wache', lost: string[] = []): PenaltyResult {
    const sm = this.save.map;
    let moneyLost = 0;
    let text = '';
    if (severity === 'warning') {
      sm.heat = Math.min(100, sm.heat + 6);
      text = `Verwarnung (${reason}): +6 Heat. Beim nächsten Mal wird es teurer.`;
      this.toast(`⚠️ ${text}`, 'heat');
    } else if (severity === 'confiscate') {
      sm.heat = Math.min(100, sm.heat + 12);
      this.bumpCounter('confiscations');
      text = `Beschlagnahmt (${reason}): ${lost.join(', ') || 'nichts'}. +12 Heat.`;
      this.toast(`🚨 ${text}`, 'bad');
    } else if (severity === 'fine') {
      moneyLost = Math.min(this.save.money, 25 + lost.length * 5);
      this.save.money -= moneyLost;
      sm.heat = Math.min(100, sm.heat + 16);
      this.bumpCounter('confiscations');
      text = `Geldstrafe (${reason}): ${lost.join(', ') || 'nichts'} weg, -${moneyLost} $, +16 Heat.`;
      this.toast(`💸 ${text}`, 'bad');
    } else if (severity === 'solitary') {
      moneyLost = Math.min(this.save.money, 15);
      this.save.money -= moneyLost;
      this.bumpCounter('confiscations');
      this.bumpCounter('solitary');
      sm.heat = 20;
      this.crimeUntil = -1;
      this.advanceMinutes(180);
      sm.x = this.map.playerBed.x + 0.5; sm.y = this.map.playerBed.y + 1.5; sm.dir = 'down';
      if (!this.canStand(sm.x, sm.y)) { sm.x = this.map.spawn.x + 0.5; sm.y = this.map.spawn.y + 0.5; }
      sm.stamina = this.maxStamina;
      this.action = null;
      for (const n of this.npcs) if (n.guard) { n.state = n.waypoints.length ? 'return' : 'idle'; n.alert = 0; n.investigate = null; n.bubble = null; }
      text = `Einzelhaft (${reason}): ${lost.join(', ') || 'nichts'} weg, -${moneyLost} $, 3 Stunden Arrest.`;
      this.toast(`⛓️ ${text}`, 'bad');
      audio.sfx('arrest');
      this.hooks.flash('rgba(0,0,0,0.55)', 300);
      this.hooks.openJail({ guardName, lostItems: lost, moneyLost, seconds: 6, solitary: true, reason });
    } else {
      this.bumpCounter('confiscations');
      this.bumpCounter('transfers');
      sm.heat = 0;
      text = `Verlegung in die Hochsicherheitsanstalt (${reason}): ${lost.join(', ') || 'nichts'} weg.`;
      this.toast(`🚚 ${text}`, 'bad');
      audio.sfx('arrest');
      if (this.map.id !== 'hochsicherheit') this.hooks.openTransfer('hochsicherheit');
      else { this.bumpCounter('solitary'); this.advanceMinutes(180); }
    }
    this.checkAchievements();
    this.refresh();
    return { severity, lost, moneyLost, text };
  }
  /** Confiscates all visible illegal items and chooses a penalty by severity. */
  handleContraband(reason: string, guardName = 'Wache'): PenaltyResult | null {
    const items = this.visibleIllegal();
    if (!items.length) return null;
    const lost = this.removeIllegalFromInventory();
    const hasWeapon = items.some((x) => x.def.category === 'weapon' || (x.def.damage || 0) > 0);
    const count = items.reduce((a, x) => a + x.slot.count, 0);
    let severity: PenaltySeverity = 'confiscate';
    if (count >= 4 || hasWeapon) severity = 'solitary';
    else if (count >= 2) severity = 'fine';
    if ((this.save.counters.confiscations || 0) >= 3) severity = 'transfer';
    return this.applyPenalty(severity, reason, guardName, lost);
  }
  /** Controls at cell inspection, shower metal detector, room entrances and suspicion. */
  runControl(kind: 'cell' | 'shower' | 'entrance' | 'suspicion', roomName = ''): PenaltyResult | null {
    if (kind === 'cell') { this.runCellSearch(); return null; }
    if (kind === 'shower') {
      const res = this.handleContraband('Metalldetektor beim Duschen', 'Duschkontrolle');
      if (res) { this.bumpCounter('caughtNaked'); return res; }
      this.toast('🚿 Metalldetektor: sauber. Keine verbotenen Gegenstände.', 'good');
      return null;
    }
    if (kind === 'entrance') {
      const res = this.handleContraband(`Eingangskontrolle ${roomName}`.trim(), 'Eingangskontrolle');
      if (res) return res;
      this.toast(`🚪 Eingangskontrolle ${roomName}: sauber.`, 'good');
      return null;
    }
    if (kind === 'suspicion') {
      const res = this.handleContraband('Verdachtskontrolle', 'Wache');
      if (res) return res;
      if (this.toleratedOutsideCell()) {
        return this.applyPenalty('warning', 'Geduldete Gegenstände außerhalb der Zelle', 'Wache');
      }
      return null;
    }
    return null;
  }

  // ------------------------------------------------------------ hiding spots
  hideDefs(): HideDef[] { return HIDE_DEFS; }
  hideDef(id: string): HideDef | undefined { return HIDE_DEFS.find((h) => h.id === id); }
  hideSlots(id: string): (InvSlot | null)[] {
    if (!this.save.map.hides[id]) this.save.map.hides[id] = emptySlots(this.hideDef(id)?.slots || 3);
    return this.save.map.hides[id];
  }
  hideRisk(id: string): number {
    const base = this.hideDef(id)?.risk || 0.15;
    const heatFactor = 1 + this.save.map.heat / 200;
    return Math.min(0.75, base * heatFactor);
  }
  private hideLocationOk(hideId: string): boolean {
    if (hideId === 'kumpel') return true;
    if (hideId === 'hof') {
      const room = this.roomAt(this.px, this.py);
      return !!room && (room.id === 'hof' || room.id === 'oase' || /hof/i.test(room.name));
    }
    return this.inCell(this.px, this.py);
  }
  hidePut(hideId: string, invIndex: number): boolean {
    const def = this.hideDef(hideId);
    const s = this.save.inventory[invIndex];
    if (!def || !s) return false;
    if (!this.hideLocationOk(hideId)) {
      this.toast(hideId === 'hof' ? 'Graben kannst du nur im Hof.' : 'Dieses Versteck ist in deiner Zelle.', 'info');
      audio.sfx('fail'); return false;
    }
    const idef = this.itemDef(s.id);
    if (!idef) return false;
    if (!idef.versteckbar) { this.toast(`${idef.name} lässt sich nicht verstecken – es ist zu sperrig oder zu auffällig.`, 'bad'); audio.sfx('fail'); return false; }
    const slots = this.hideSlots(hideId);
    const added = this.addToSlots(slots, s.id, s.count, s.uses);
    if (added <= 0) { this.toast(`Versteck voll: ${def.name}.`, 'bad'); audio.sfx('fail'); return false; }
    s.count -= added; if (s.count <= 0) this.save.inventory[invIndex] = null;
    if (this.statusOf(idef) === 'illegal') this.bumpCounter('illegalSmuggled', added);
    audio.sfx('pickup');
    this.toast(`${idef.name} versteckt: ${def.name} (Entdeckungsrisiko ${Math.round(this.hideRisk(hideId) * 100)} %).`, 'good');
    this.checkAchievements();
    this.refresh(); return true;
  }
  hideTake(hideId: string, slotIndex: number): boolean {
    const slots = this.hideSlots(hideId);
    const s = slots[slotIndex];
    if (!s) return false;
    if (!this.hideLocationOk(hideId)) {
      this.toast(hideId === 'hof' ? 'Das Versteck liegt im Hof.' : 'Dieses Versteck ist in deiner Zelle.', 'info');
      audio.sfx('fail'); return false;
    }
    const added = this.addItem(s.id, s.count, s.uses);
    if (added <= 0) { this.toast('Dein Inventar ist voll.', 'bad'); return false; }
    s.count -= added; if (s.count <= 0) slots[slotIndex] = null;
    audio.sfx('pickup');
    this.toast(`${this.itemName(s.id)} aus dem Versteck geholt.`, 'info');
    this.refresh(); return true;
  }
  /** Rolls discovery risk for hidden illegal items. Returns names of discovered items. */
  rollHideDiscovery(mult = 1): string[] {
    const found: string[] = [];
    for (const def of HIDE_DEFS) {
      const slots = this.save.map.hides[def.id];
      if (!slots) continue;
      const illegalSlots = slots.map((s, i) => ({ s, i })).filter((x) => x.s && this.statusOf(x.s.id) === 'illegal');
      if (!illegalSlots.length) continue;
      const chance = this.hideRisk(def.id) * mult;
      if (Math.random() >= chance) continue;
      const lost: string[] = [];
      for (const { s, i } of illegalSlots) {
        if (!s) continue;
        lost.push(`${this.itemName(s.id)}${s.count > 1 ? ` ×${s.count}` : ''}`);
        slots[i] = null;
      }
      if (lost.length) {
        found.push(...lost);
        const severity: PenaltySeverity = lost.length >= 3 ? 'solitary' : lost.length >= 2 ? 'fine' : 'confiscate';
        this.applyPenalty(severity, `Versteck entdeckt: ${def.name}`, 'Zellenkontrolle', lost);
      }
    }
    return found;
  }

  // ------------------------------------------------------------ quest engine
  questsForMap(): QuestDef[] { return this.data.quests.filter((q) => q.map === this.map.id); }
  questState(qid: string): 'none' | 'active' | 'done' | 'failed' { return this.save.quests[qid] || 'none'; }
  questMeta(qid: string): QuestMeta {
    if (!this.save.questMeta[qid]) this.save.questMeta[qid] = { talked: [], visited: [], actions: {} };
    const m = this.save.questMeta[qid];
    if (!m.talked) m.talked = [];
    if (!m.visited) m.visited = [];
    if (!m.actions) m.actions = {};
    return m;
  }
  questAvailable(q: QuestDef): boolean {
    if (this.questState(q.id) !== 'none') return false;
    if (q.type === 'versteckt' && !this.save.metNpcs.includes(q.giver)) return false;
    if (q.id.endsWith('_chain_2')) {
      const prev = q.id.replace(/_chain_2$/, '_chain_1');
      if (this.questState(prev) !== 'done') return false;
    }
    return true;
  }
  questsByGiver(npcId: string): QuestDef[] { return this.data.quests.filter((q) => q.giver === npcId); }
  acceptQuestById(qid: string): boolean {
    const q = this.data.questById.get(qid);
    if (!q) return false;
    if (this.questState(qid) !== 'none') return false;
    if (!this.questAvailable(q)) { this.toast('Dieser Auftrag ist noch nicht verfügbar (Vorgängerquest abschließen).', 'info'); return false; }
    this.save.quests[qid] = 'active';
    const meta: QuestMeta = { talked: [], visited: [], actions: {}, startedDay: this.save.day };
    if (q.timeLimit) meta.deadline = this.absMinutes + q.timeLimit;
    this.save.questMeta[qid] = meta;
    for (const g of q.gives || []) {
      const gd = this.itemDef(g.id);
      if (gd) this.addItem(g.id, g.count, gd.uses);
    }
    const here = this.roomAt(this.px, this.py);
    if (here && q.steps.some((s) => s.type === 'visit' && s.target === here.id)) this.notifyVisit(here.id);
    audio.sfx('click');
    this.toast(`Auftrag angenommen: ${q.title}`, 'good');
    this.refresh(); this.hooks.autosave(); return true;
  }
  private stepProgress(q: QuestDef, step: QuestStepDef): { current: number; need: number; done: boolean } {
    const meta = this.questMeta(q.id);
    const need = Math.max(1, step.count || 1);
    let current = 0;
    if (step.type === 'have') current = this.countItem(step.target);
    else if (step.type === 'talk') current = (meta.talked || []).filter((x) => x === step.target).length;
    else if (step.type === 'visit') current = (meta.visited || []).filter((x) => x === step.target).length;
    else if (step.type === 'action') current = (meta.actions || {})[step.target] || 0;
    else if (step.type === 'money') current = this.save.money;
    else if (step.type === 'escape') current = (this.save.escapedByMap[this.map.id] || []).includes(step.target) || this.save.map.escapedRoutes.includes(step.target) ? 1 : 0;
    return { current: Math.min(current, need), need, done: current >= need };
  }
  questProgress(q: QuestDef): QuestProgressInfo {
    const meta = this.questMeta(q.id);
    const steps = q.steps.map((step) => ({ step, ...this.stepProgress(q, step) }));
    const done = steps.every((s) => s.done);
    return { quest: q, meta, steps, done, awaitingChoice: !!(done && q.choices?.length && !meta.choice) };
  }
  activeQuests(): QuestProgressInfo[] {
    return this.questsForMap().filter((q) => this.questState(q.id) === 'active').map((q) => this.questProgress(q));
  }
  notifyTalk(npcId: string): void {
    if (!this.save.metNpcs.includes(npcId)) this.save.metNpcs.push(npcId);
    this.bumpCounter('dialogues');
    for (const q of this.data.quests) {
      if (this.questState(q.id) !== 'active') continue;
      if (q.steps.some((s) => s.type === 'talk' && s.target === npcId)) {
        this.questMeta(q.id).talked!.push(npcId);
      }
    }
    this.checkQuestProgress();
    this.checkAchievements();
  }
  notifyVisit(roomId: string): void {
    for (const q of this.data.quests) {
      if (this.questState(q.id) !== 'active') continue;
      if (q.steps.some((s) => s.type === 'visit' && s.target === roomId)) this.questMeta(q.id).visited!.push(roomId);
    }
    this.checkQuestProgress();
  }
  notifyAction(action: string): void {
    for (const q of this.data.quests) {
      if (this.questState(q.id) !== 'active') continue;
      if (q.steps.some((s) => s.type === 'action' && s.target === action)) {
        const m = this.questMeta(q.id);
        m.actions![action] = (m.actions![action] || 0) + 1;
      }
    }
    this.checkQuestProgress();
  }
  notifyEscape(routeId: string): void {
    for (const q of this.data.quests) {
      if (this.questState(q.id) !== 'active') continue;
      if (q.steps.some((s) => s.type === 'escape' && s.target === routeId)) this.checkQuestProgress();
    }
  }
  checkQuestProgress(): void {
    for (const q of this.data.quests) {
      if (this.questState(q.id) !== 'active') continue;
      const p = this.questProgress(q);
      if (!p.done) continue;
      if (p.awaitingChoice) {
        if (!p.meta.awaitingChoice) { p.meta.awaitingChoice = true; this.toast(`Entscheidung nötig: ${q.title} – öffne das Quest-Log.`, 'info'); this.refresh(); }
        continue;
      }
      this.completeQuestById(q.id);
    }
  }
  chooseQuest(qid: string, choiceId: string): boolean {
    const q = this.data.questById.get(qid);
    if (!q || this.questState(qid) !== 'active') return false;
    const ch = q.choices?.find((c) => c.id === choiceId);
    if (!ch) return false;
    const meta = this.questMeta(qid);
    meta.choice = choiceId;
    for (const r of ch.rep || []) this.addRep(r.faction, r.value);
    if (ch.ending) this.save.storyChoices[qid] = ch.ending;
    this.toast(`Entscheidung: ${ch.outcome}`, 'good');
    return this.completeQuestById(qid);
  }
  completeQuestById(qid: string): boolean {
    const q = this.data.questById.get(qid);
    if (!q || this.questState(qid) !== 'active') return false;
    const p = this.questProgress(q);
    if (!p.done) return false;
    if (q.choices?.length && !p.meta.choice) {
      p.meta.awaitingChoice = true;
      this.toast(`Entscheidung nötig: ${q.title} – öffne das Quest-Log.`, 'info');
      this.refresh(); return false;
    }
    // consume fetch items before granting rewards
    const consume = new Map<string, number>();
    for (const s of q.steps) if (s.type === 'have') consume.set(s.target, (consume.get(s.target) || 0) + Math.max(1, s.count || 1));
    for (const [id, c] of consume) this.removeItem(id, c);
    this.save.quests[qid] = 'done';
    p.meta.dayDone = this.save.day;
    const rw = q.reward;
    if (rw.money) { this.addMoney(rw.money); this.pushFloat(`+${rw.money} $`, '#ffe08a'); }
    for (const it of rw.items || []) {
      const d = this.itemDef(it.id);
      if (d) { const added = this.addItem(it.id, it.count, d.uses); if (added < it.count) this.toast(`Inventar voll – ${it.count - added}× ${d.name} verfallen.`, 'bad'); }
    }
    for (const r of rw.rep || []) this.addRep(r.faction, r.value);
    if (rw.recipe && !this.save.craftedRecipes.includes(rw.recipe)) this.save.craftedRecipes.push(rw.recipe);
    if (rw.shortcut && !this.save.shortcuts.includes(rw.shortcut)) this.save.shortcuts.push(rw.shortcut);
    this.bumpCounter('questsCompleted');
    audio.sfx('success');
    const rewardText = [
      rw.money ? `${rw.money} $` : '',
      ...(rw.items || []).map((it) => `${it.count}× ${this.itemName(it.id)}`),
      ...(rw.rep || []).map((r) => `${r.value >= 0 ? '+' : ''}${r.value} Ruf (${this.data.factions[r.faction] || r.faction})`),
      rw.recipe ? 'Rezept' : '', rw.shortcut ? 'Abkürzung' : '',
    ].filter(Boolean).join(', ');
    this.toast(`Auftrag erfüllt: ${q.title}! Belohnung: ${rewardText || 'Ruhm und Ehre'}`, 'good');
    this.checkAchievements();
    this.refresh(); this.hooks.autosave(); return true;
  }
  failQuest(qid: string, reason = ''): boolean {
    const q = this.data.questById.get(qid);
    if (!q || this.questState(qid) !== 'active') return false;
    this.save.quests[qid] = 'failed';
    const meta = this.questMeta(qid);
    meta.dayDone = this.save.day;
    for (const r of q.fail.rep || []) this.addRep(r.faction, r.value);
    if (q.fail.heat) this.save.map.heat = Math.min(100, this.save.map.heat + q.fail.heat);
    this.toast(`Auftrag gescheitert: ${q.title} – ${reason || q.fail.text} ${q.fail.consequence}`, 'bad');
    audio.sfx('fail');
    this.refresh(); this.hooks.autosave(); return true;
  }
  tickQuests(): void {
    const abs = this.absMinutes;
    for (const q of this.data.quests) {
      if (this.questState(q.id) !== 'active') continue;
      const meta = this.questMeta(q.id);
      if (meta.deadline && abs > meta.deadline) this.failQuest(q.id, 'Zeitlimit abgelaufen.');
    }
    // daily quests become available again on a new day
    for (const q of this.data.quests) {
      if (q.type !== 'tagesauftrag') continue;
      const st = this.questState(q.id);
      if ((st === 'done' || st === 'failed') && this.save.questMeta[q.id]?.dayDone !== this.save.day) {
        delete this.save.quests[q.id]; delete this.save.questMeta[q.id];
      }
    }
  }
  questMarkers(): QuestMarker[] {
    const out: QuestMarker[] = [];
    for (const p of this.activeQuests()) {
      for (const s of p.steps) {
        if (s.done) continue;
        if (s.step.type === 'talk') {
          const n = this.findNpc(s.step.target);
          if (n) out.push({ x: n.x, y: n.y, label: s.step.text, kind: 'talk' });
        } else if (s.step.type === 'visit') {
          const r = this.map.rooms.find((x) => x.id === s.step.target);
          if (r) out.push({ x: r.x + r.w / 2, y: r.y + r.h / 2, label: s.step.text, kind: 'visit' });
        } else if (s.step.type === 'escape') {
          const obj = this.map.routeObjs.find((o) => o.routeId === s.step.target);
          if (obj) out.push({ x: obj.x + 0.5, y: obj.y + 0.5, label: s.step.text, kind: 'escape' });
        }
      }
    }
    return out;
  }

  // ------------------------------------------------------------ achievements
  metricValue(metric: string): number {
    const s = this.save;
    if (metric === 'totalEscapes') return s.totalEscapes || 0;
    if (metric === 'mapsEscaped') return Object.values(s.escapedByMap).filter((a) => a.length > 0).length;
    if (metric === 'maxEscapedInMap') return Math.max(0, ...Object.values(s.escapedByMap).map((a) => a.length));
    if (metric === 'decorCount') return Object.keys(s.map.decor).length;
    if (metric === 'maxDay') return s.day;
    if (metric === 'uniqueRecipes') return s.craftedRecipes.length;
    if (metric === 'metNpcs') return s.metNpcs.length;
    if (metric === 'maxGangRep') return Math.max(0, ...this.data.gangs.map((g) => s.rep[g.id] || 0));
    if (metric === 'repWachen') return s.rep.wachen || 0;
    if (metric === 'visitedMaps') return s.visitedMaps.length;
    if (metric === 'roomsDiscovered') return s.counters.roomsDiscoveredTotal || 0;
    if (metric === 'weatherTypes') return Object.keys(s.counters).filter((k) => k.startsWith('weather_')).length;
    if (metric === 'uniqueItemsSeen') return s.seenItems.length;
    if (metric === 'uniqueIllegalSeen') return s.seenItems.filter((id) => this.statusOf(id) === 'illegal').length;
    if (metric === 'uniqueLegalSeen') return s.seenItems.filter((id) => this.statusOf(id) === 'legal').length;
    if (metric === 'uniqueDecorSeen') return s.seenItems.filter((id) => !!this.itemDef(id)?.decorSlot).length;
    if (metric === 'uniqueWeaponsSeen') return s.seenItems.filter((id) => this.itemDef(id)?.category === 'weapon').length;
    if (metric === 'uniqueEscapeSeen') {
      const escapeItems = new Set(this.data.recipes.filter((r) => r.category === 'fluchtmittel').map((r) => r.out));
      return s.seenItems.filter((id) => escapeItems.has(id)).length;
    }
    if (metric.startsWith('counters.')) return s.counters[metric.slice(9)] || 0;
    return 0;
  }
  achievementProgress(a: AchievementDef): { value: number; goal: number; pct: number; unlocked: boolean } {
    const value = this.metricValue(a.metric);
    const unlocked = !!this.save.achievements[a.id];
    return { value, goal: a.goal, pct: unlocked ? 100 : Math.min(100, Math.round((value / Math.max(1, a.goal)) * 100)), unlocked };
  }
  achievementPercent(): number {
    const total = this.data.achievements.length || 1;
    return Math.round((Object.keys(this.save.achievements).length / total) * 100);
  }
  checkAchievements(): void {
    let changed = false;
    for (const a of this.data.achievements) {
      if (this.save.achievements[a.id]) continue;
      if (this.metricValue(a.metric) >= a.goal) {
        this.save.achievements[a.id] = { unlockedAt: Date.now() };
        this.achievementPopups.push(a);
        changed = true;
      }
    }
    if (changed) { audio.sfx('success'); this.refresh(); }
  }
  drainAchievementPopups(): AchievementDef[] {
    const out = this.achievementPopups.slice();
    this.achievementPopups = [];
    return out;
  }
  recordRumor(): void { this.bumpCounter('rumorsHeard'); this.checkAchievements(); }
  snitchToGuard(npcId: string): void {
    const n = this.findNpc(npcId);
    if (!n || !n.guard) return;
    this.bumpCounter('snitched');
    this.addRep('wachen', 2); this.addRep('haeftlinge', -3);
    this.save.map.heat = Math.max(0, this.save.map.heat - 8);
    this.toast(`${n.def.name} notiert deinen Hinweis. +2 Ruf (Wachen), -3 Ruf (Häftlinge), -8 Heat.`, 'info');
    this.checkAchievements(); this.refresh();
  }
  /** Wandelt den Hut-Stil aus npcs.json in eine Farbe aus /assets/palettes.json um. */
  private hatColor(style: string | undefined, fallback: string): string | undefined {
    if (!style || style === 'none') return undefined;
    const pal = this.theme.palette;
    if (style === 'guard') return this.theme.guardColors.hat;
    if (style === 'director') return this.theme.directorColors.hat || fallback;
    if (style === 'bandana') return pal.accent2 || fallback;
    if (style === 'chef' || style === 'doctor') return pal.highlight || fallback;
    if (style === 'beanie' || style === 'cap') return pal.accent || fallback;
    if (style === 'boss') return pal.dark || fallback;
    return fallback;
  }
  npcLook(n: NpcEntity): NpcLook {
    const rawSkin = n.def.look.skin as unknown;
    const skin = typeof rawSkin === 'number' ? (this.theme.skinTones[rawSkin] || this.theme.skinTones[0]) : n.def.look.skin;
    if (n.guard) {
      const g = this.theme.guardColors;
      return { ...n.def.look, skin, top: g.top, topLight: g.topLight, topDark: g.topDark, hat: g.hat };
    }
    // Einheitliche Farbcodierung aus /assets/palettes.json: Direktion dunkelrot, Gefangene orange.
    if (n.def.type === 'Direktor') {
      const d = this.theme.directorColors;
      return { ...n.def.look, skin, top: d.top, topLight: d.topLight, topDark: d.topDark, hat: d.hat || this.theme.highlight };
    }
    if (n.def.faction === 'haeftlinge' || n.def.faction === 'banden') {
      const p = this.theme.playerColors;
      return { ...n.def.look, skin, top: p.top, topLight: p.topLight, topDark: p.topDark, bottom: p.bottom, hat: this.hatColor(n.def.look.hat, p.topDark) };
    }
    return { ...n.def.look, skin, hat: this.hatColor(n.def.look.hat, this.theme.palette.dark || this.theme.highlight) };
  }
  playerLook(): NpcLook {
    const p = this.theme.playerColors;
    return { skin: p.skin, hair: p.hair, top: p.top, topLight: p.topLight, topDark: p.topDark, bottom: p.bottom };
  }
  findNpc(id: string): NpcEntity | undefined { return this.npcs.find((n) => n.id === id); }
  mapRadio(): LoreEntry[] { return this.data.lore.radio.filter((r) => r.map === this.map.id || r.map === 'all'); }
  currentRadio(): LoreEntry | null { const list = this.mapRadio(); return list.length ? list[((this.save.radioIdx % list.length) + list.length) % list.length] : null; }
  currentTip(): string { const tips = this.data.lore.tips; return tips.length ? tips[((this.save.tipIdx % tips.length) + tips.length) % tips.length] : ''; }

  currentWindow(): ScheduleWindow {
    const m = this.minuteOfDay();
    const sch = this.map.schedule;
    for (const w of sch) {
      if (w.start < w.end) { if (m >= w.start && m < w.end) return w; }
      else if (m >= w.start || m < w.end) return w;
    }
    return sch[0];
  }
  private winKey(w: ScheduleWindow): string { return `${w.start}-${w.type}`; }
  weatherInfo(): WeatherDef {
    return this.theme.weather.find((w) => w.type === this.save.weather) || this.theme.weather[0];
  }
  /** 0 = bright day, 1 = deep night. */
  nightFactor(): number {
    const m = this.minuteOfDay();
    if (m >= 390 && m < 1080) return 0;
    if (m >= 1200 || m < 300) return 1;
    if (m >= 1080) return (m - 1080) / 120;
    return (m - 300) / 90;
  }
  isNight(): boolean { return this.nightFactor() > 0.55; }

  roomAt(x: number, y: number): RoomDef | null {
    const tx = Math.floor(x), ty = Math.floor(y);
    return this.map.rooms.find((r) => tx >= r.x && tx < r.x + r.w && ty >= r.y && ty < r.y + r.h) || null;
  }
  roomNameAt(x: number, y: number): string {
    const r = this.roomAt(x, y);
    if (r) return r.name;
    return 'Gefängnisgelände';
  }
  /** A zone that restricts access at the current time (0–24 = always, 22–6 = at night). */
  restrictedZoneAt(x: number, y: number): ZoneDef | null {
    const tx = Math.floor(x), ty = Math.floor(y), m = this.minuteOfDay() / 60;
    for (const z of this.map.zones) {
      if (tx < z.x || ty < z.y || tx >= z.x + z.w || ty >= z.y + z.h) continue;
      if (inTimeRange(m, z.from, z.to)) return z;
    }
    return null;
  }
  inCell(x: number, y: number): boolean {
    const c = this.map.cell;
    const tx = Math.floor(x), ty = Math.floor(y);
    return tx >= c.x && tx < c.x + c.w && ty >= c.y && ty < c.y + c.h;
  }

  // ------------------------------------------------------------ collision / LOS
  tileAt(tx: number, ty: number): string {
    if (tx < 0 || ty < 0 || tx >= this.map.w || ty >= this.map.h) return '.';
    return this.map.tiles[ty][tx];
  }
  solidTile(tx: number, ty: number): boolean { return SOLID_TILES.has(this.tileAt(tx, ty)); }
  solidPropAt(tx: number, ty: number): boolean { return this.propSolid.has(`${tx},${ty}`); }
  blockedTile(tx: number, ty: number): boolean { return this.solidTile(tx, ty) || this.solidPropAt(tx, ty); }
  canStand(x: number, y: number, r = 0.27): boolean {
    for (const [dx, dy] of [[-r, -r], [r, -r], [-r, r], [r, r], [0, 0]]) {
      const tx = Math.floor(x + dx), ty = Math.floor(y + dy);
      if (this.blockedTile(tx, ty)) return false;
    }
    return true;
  }
  hasLOS(x0: number, y0: number, x1: number, y1: number): boolean {
    const dx = x1 - x0, dy = y1 - y0;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.01) return true;
    const steps = Math.ceil(dist / 0.2);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const x = x0 + dx * t, y = y0 + dy * t;
      const tx = Math.floor(x), ty = Math.floor(y);
      if (SIGHT_BLOCK_TILES.has(this.tileAt(tx, ty))) return false;
      const p = this.propAt.get(`${tx},${ty}`);
      if (p && SIGHT_BLOCK_PROPS.has(p.kind)) return false;
    }
    return true;
  }
  private dirTo(fromX: number, fromY: number, toX: number, toY: number): Dir {
    const dx = toX - fromX, dy = toY - fromY;
    if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
    return dy > 0 ? 'down' : 'up';
  }

  // ------------------------------------------------------------ inventory
  countItem(id: string): number {
    let n = 0;
    for (const s of this.save.inventory) if (s && s.id === id) n += s.count;
    return n;
  }
  hasTool(id: string): boolean {
    const def = this.data.itemById.get(id);
    if (!def) return false;
    if (def.uses !== undefined) return this.save.inventory.some((s) => s && s.id === id && (s.uses ?? def.uses!) > 0);
    return this.countItem(id) > 0;
  }
  private isToolLike(def: ItemDef): boolean { return def.uses !== undefined; }
  canAdd(id: string, count = 1): boolean {
    const def = this.data.itemById.get(id);
    if (!def) return false;
    if (this.isToolLike(def)) return this.save.inventory.filter((s) => !s).length >= count;
    let space = this.save.inventory.filter((s) => !s).length * STACK;
    for (const s of this.save.inventory) if (s && s.id === id) space += Math.max(0, STACK - s.count);
    return space >= count;
  }
  /** Adds up to `count` units and returns how many fit. */
  addItem(id: string, count = 1, uses?: number): number {
    const def = this.data.itemById.get(id);
    if (!def) return 0;
    let added = 0;
    if (this.isToolLike(def)) {
      for (let i = 0; i < count; i++) {
        const idx = this.save.inventory.findIndex((s) => !s);
        if (idx < 0) break;
        this.save.inventory[idx] = { id, count: 1, uses: uses ?? def.uses };
        added++;
      }
    } else {
      let left = count;
      for (const s of this.save.inventory) {
        if (left <= 0) break;
        if (s && s.id === id && s.count < STACK) { const take = Math.min(STACK - s.count, left); s.count += take; left -= take; added += take; }
      }
      while (left > 0) {
        const idx = this.save.inventory.findIndex((s) => !s);
        if (idx < 0) break;
        const take = Math.min(STACK, left);
        this.save.inventory[idx] = { id, count: take };
        left -= take; added += take;
      }
    }
    if (added > 0 && !this.save.seenItems.includes(id)) this.save.seenItems.push(id);
    return added;
  }
  /** Removes up to `count` units of a non-tool-like item (stacks). Returns removed count. */
  removeItem(id: string, count = 1): number {
    let left = count, removed = 0;
    for (let i = 0; i < this.save.inventory.length && left > 0; i++) {
      const s = this.save.inventory[i];
      if (!s || s.id !== id) continue;
      const take = Math.min(s.count, left);
      s.count -= take; left -= take; removed += take;
      if (s.count <= 0) this.save.inventory[i] = null;
    }
    return removed;
  }
  consumeTool(id: string): void {
    const def = this.data.itemById.get(id);
    if (!def || def.uses === undefined) return; // items without uses (e.g. flare) are reusable
    const idx = this.save.inventory.findIndex((s) => s && s.id === id && (s.uses ?? def.uses!) > 0);
    if (idx < 0) return;
    const s = this.save.inventory[idx]!;
    const left = (s.uses ?? def.uses!) - 1;
    if (left <= 0) {
      this.save.inventory[idx] = null;
      this.toast(`${def.name} ist abgenutzt und kaputt.`, 'bad');
    } else {
      s.uses = left;
    }
  }
  bestWeaponDamage(): number {
    let best = 0;
    for (const s of this.save.inventory) {
      if (!s) continue;
      const d = this.itemDef(s.id)?.damage || 0;
      if (d > best) best = d;
    }
    return best;
  }
  consumeSlotOne(index: number): boolean {
    const s = this.save.inventory[index];
    if (!s) return false;
    s.count -= 1;
    if (s.count <= 0) this.save.inventory[index] = null;
    return true;
  }

  // ------------------------------------------------------------ notifications & particles
  toast(text: string, kind: ToastKind = 'info'): void { this.hooks.toast(text, kind); }
  refresh(): void { this.hooks.refresh(); }
  addShake(n: number): void { this.shake = Math.max(this.shake, n); }
  pushFloat(text: string, color = '#ffffff', x = this.px, y = this.py - 0.6): void {
    this.floats.push({ x, y, text, color, life: 1.4, maxLife: 1.4 });
  }
  spawnParticle(x: number, y: number, color: string, opts: Partial<Particle> = {}): void {
    const maxLife = opts.maxLife ?? 0.6;
    this.particles.push({
      x, y, vx: opts.vx ?? (Math.random() - 0.5) * 0.8, vy: opts.vy ?? -Math.random() * 0.8,
      life: maxLife, maxLife, color, size: opts.size ?? 2.5, gravity: opts.gravity ?? 0.6,
    });
  }
  burst(kind: 'dust' | 'spark' | 'water' | 'smoke', x: number, y: number, count = 6): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, sp = 0.4 + Math.random() * 1.2;
      if (kind === 'dust') this.spawnParticle(x, y, Math.random() > 0.5 ? '#c9b48f' : '#9a8a70', { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.4, size: 2 + Math.random() * 2, gravity: 0.9, maxLife: 0.5 + Math.random() * 0.4 });
      else if (kind === 'spark') this.spawnParticle(x, y, Math.random() > 0.5 ? '#ffd257' : '#ff9a3c', { vx: Math.cos(a) * sp * 1.6, vy: Math.sin(a) * sp * 1.6 - 0.6, size: 1.6, gravity: 1.6, maxLife: 0.35 + Math.random() * 0.25 });
      else if (kind === 'water') this.spawnParticle(x, y, Math.random() > 0.4 ? '#8fd8ff' : '#ffffff', { vx: (Math.random() - 0.5) * 0.6, vy: 0.4 + Math.random() * 1.2, size: 1.6, gravity: 1.5, maxLife: 0.55 });
      else this.spawnParticle(x, y, Math.random() > 0.5 ? '#9aa3b5' : '#6c7486', { vx: (Math.random() - 0.5) * 0.5, vy: -0.3 - Math.random() * 0.5, size: 2.5 + Math.random() * 2, gravity: -0.15, maxLife: 0.6 + Math.random() * 0.5 });
    }
  }

  // ------------------------------------------------------------ queries for UI
  getActiveRoute(): RouteDef | null {
    const id = this.save.map.activeRoute;
    return id ? this.map.routes.find((r) => r.id === id) || null : null;
  }
  progressOf(routeId: string): string[] { return this.save.map.progress[routeId] || []; }
  isStepDone(routeId: string, stepId: string): boolean { return this.progressOf(routeId).includes(stepId); }
  private markStepDone(routeId: string, stepId: string): void {
    const arr = this.save.map.progress[routeId] || (this.save.map.progress[routeId] = []);
    if (!arr.includes(stepId)) arr.push(stepId);
  }
  flagActive(flag: string): boolean {
    const exp = this.save.map.flags[flag];
    return typeof exp === 'number' && exp >= this.absMinutes;
  }
  flagRemaining(flag: string): number { return Math.max(0, (this.save.map.flags[flag] || 0) - this.absMinutes); }
  routeEscaped(routeId: string): boolean { return this.save.map.escapedRoutes.includes(routeId); }
  legacyQuestState(npcId: string): 'none' | 'active' | 'done' | 'failed' {
    const def = this.data.npcById.get(npcId);
    if (!def) return 'none';
    return this.save.quests[def.quest.id] || 'none';
  }
  hasRouteItem(itemId: string): boolean {
    const def = this.data.itemById.get(itemId);
    if (!def) return false;
    if (def.uses !== undefined) return this.hasTool(itemId);
    return this.countItem(itemId) >= 1;
  }
  routeReadiness(route: RouteDef, targetIdx: number): RouteReadiness {
    const done = new Set(this.progressOf(route.id));
    const auto: RouteStep[] = [];
    for (let i = 0; i < targetIdx; i++) {
      const s = route.steps[i];
      if (done.has(s.id)) continue;
      if (s.type === 'have') {
        if (!this.hasRouteItem(s.item!)) return { ok: false, reason: `Vorher besorgen: ${this.itemName(s.item!)}`, auto };
        auto.push(s);
      } else if (s.type === 'money') {
        if (this.save.money < (s.amount || 0)) return { ok: false, reason: `Vorher besorgen: ${s.amount} $ (du hast ${this.save.money} $)`, auto };
        auto.push(s);
      } else {
        return { ok: false, reason: `Zuerst erledigen: ${s.text}`, auto };
      }
    }
    const target = route.steps[targetIdx];
    if (target.tool && !this.hasTool(target.tool)) return { ok: false, reason: `Benötigt: ${this.itemName(target.tool)}`, auto };
    if (target.flag && !this.flagActive(target.flag)) return { ok: false, reason: 'Die Ablenkung ist noch nicht aktiv – löse zuerst den Alarm aus.', auto };
    return { ok: true, auto };
  }
  evaluateRoute(route: RouteDef): RouteStepStatus[] {
    const done = new Set(this.progressOf(route.id));
    const out: RouteStepStatus[] = [];
    let blockedByAction = false;
    let missingSeen = false;
    for (const step of route.steps) {
      if (done.has(step.id)) { out.push({ step, state: 'done' }); continue; }
      if (step.type === 'have' || step.type === 'money') {
        const ok = step.type === 'have' ? this.hasRouteItem(step.item!) : this.save.money >= (step.amount || 0);
        if (blockedByAction || missingSeen) out.push({ step, state: 'pending' });
        else if (ok) out.push({ step, state: 'ready' });
        else { out.push({ step, state: 'next' }); missingSeen = true; }
      } else {
        if (!blockedByAction && !missingSeen) { out.push({ step, state: 'next' }); blockedByAction = true; }
        else out.push({ step, state: 'pending' });
      }
    }
    return out;
  }
  nextObjId(): string | null {
    const r = this.getActiveRoute();
    if (!r) return null;
    const done = new Set(this.progressOf(r.id));
    const step = r.steps.find((s) => !done.has(s.id) && (s.type === 'use' || s.type === 'exit'));
    return step?.obj || null;
  }
  activateRoute(routeId: string): void {
    const r = this.map.routes.find((x) => x.id === routeId);
    if (!r) return;
    this.save.map.activeRoute = routeId;
    this.view.pendingStamp = null;
    this.toast(`Ausbruchsplan aktiv: ${r.title}`, 'good');
    audio.sfx('click');
    this.refresh(); this.hooks.autosave();
  }
  resetRoute(routeId: string): void {
    const r = this.map.routes.find((x) => x.id === routeId);
    if (!r) return;
    delete this.save.map.progress[routeId];
    this.save.map.escapedRoutes = this.save.map.escapedRoutes.filter((x) => x !== routeId);
    for (const s of r.steps) if (s.setFlag) delete this.save.map.flags[s.setFlag];
    this.toast(`Route zurückgesetzt: ${r.title}`, 'info');
    this.refresh(); this.hooks.autosave();
  }

  // ------------------------------------------------------------ time / schedule
  private advanceToAbs(abs: number): void {
    this.save.day = Math.floor(abs / 1440) + 1;
    this.save.minutes = abs - (this.save.day - 1) * 1440;
  }
  advanceMinutes(mins: number): void {
    const prevKey = this.winKey(this.currentWindow());
    this.advanceToAbs(this.absMinutes + mins);
    const w = this.currentWindow();
    if (this.winKey(w) !== prevKey) this.onWindowChange(w, false);
  }
  private pickWeather(): void {
    this.save.weather = pickWeatherFor(this.theme, this.save.weather);
    this.save.weatherLeft = 80 + Math.floor(Math.random() * 90);
    this.save.counters[`weather_${this.save.weather}`] = 1;
    const w = this.weatherInfo();
    this.toast(`Wetterumschwung: ${w.label}`, 'info');
    this.checkAchievements();
  }
  private onWindowChange(w: ScheduleWindow, announce = true): void {
    if (announce) {
      const end = fmtClock(w.end === 0 ? 0 : w.end);
      this.toast(`⏰ ${w.label} (${w.time}–${end})`, 'info');
      if (w.type === 'rollcall' || w.type === 'wake') audio.sfx('whistle');
      else if (w.type === 'night') audio.sfx('door');
      else audio.sfx('open');
    }
    this.rollcallBadTime = 0;
    if (w.type === 'search') this.runCellSearch();
  }
  private runCellSearch(): void {
    if (this.save.map.searchDay === this.save.day) return;
    this.save.map.searchDay = this.save.day;
    this.bumpCounter('searches');
    const res = this.handleContraband('Zellenkontrolle', 'Zellenkontrolle');
    const foundHides = this.rollHideDiscovery(1);
    if (!res && !foundHides.length) {
      this.toast('🔍 Zellenkontrolle: Nichts gefunden. Deine Verstecke haben gehalten.', 'good');
      audio.sfx('click');
    } else if (res && !foundHides.length) {
      audio.sfx('fail');
    }
    this.checkAchievements();
    this.refresh();
  }
  private cleanupFlags(): void {
    const abs = this.absMinutes;
    for (const flag of Object.keys(this.save.map.flags)) {
      if (this.save.map.flags[flag] >= abs) continue;
      delete this.save.map.flags[flag];
      for (const r of this.map.routes) {
        const idx = r.steps.findIndex((s) => s.setFlag === flag);
        if (idx < 0) continue;
        const step = r.steps[idx];
        if (!this.isStepDone(r.id, step.id)) continue;
        const keep = new Set(r.steps.slice(0, idx).map((s) => s.id));
        const prev = this.save.map.progress[r.id] || [];
        this.save.map.progress[r.id] = prev.filter((id) => keep.has(id));
        if (this.save.map.activeRoute === r.id) this.toast('Die Ablenkung ist vorbei – sie muss erneut ausgelöst werden.', 'bad');
        this.refresh();
      }
    }
  }

  // ------------------------------------------------------------ exploration
  private updateExploration(force = false): void {
    this.exploreTimer -= 0.05;
    if (!force && this.exploreTimer > 0) return;
    this.exploreTimer = 0.15;
    const m = this.map, ptx = Math.floor(this.px), pty = Math.floor(this.py);
    const R = 5;
    for (let y = pty - R; y <= pty + R; y++) {
      for (let x = ptx - R; x <= ptx + R; x++) {
        if (x < 0 || y < 0 || x >= m.w || y >= m.h) continue;
        if (Math.hypot(x - ptx, y - pty) > R + 0.3) continue;
        const idx = y * m.w + x;
        if (this.explored[idx]) continue;
        const room = this.map.rooms.find((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
        if (room && !this.discoveredSet.has(room.id)) continue;
        this.explored[idx] = 1;
        if (!this.visitedSet.has(idx)) { this.visitedSet.add(idx); this.save.map.visitedTiles.push(idx); }
      }
    }
  }
  private discoverRoom(room: RoomDef, silent = false): void {
    if (this.discoveredSet.has(room.id)) return;
    this.discoveredSet.add(room.id);
    this.save.map.discovered.push(room.id);
    this.bumpCounter('roomsDiscoveredTotal');
    this.revealRoomTiles(room);
    if (!silent) {
      this.toast(`Neuer Raum entdeckt: ${room.name}`, 'info'); audio.sfx('open');
      this.checkAchievements();
    }
  }
  /** Entrance checks at the visitor room (post of the visitor guard) and canteen (once per day per room). */
  private checkEntranceControl(room: RoomDef): void {
    const hasVisitorGuard = this.map.npcs.some((e) => {
      if (!e.guard) return false;
      const nd = this.data.npcById.get(e.npc);
      return !!nd && /Besuch/i.test(`${nd.type} ${nd.role}`) && e.x >= room.x && e.x < room.x + room.w && e.y >= room.y && e.y < room.y + room.h;
    });
    const isVisitorRoom = room.id === 'besuch' || hasVisitorGuard;
    if (room.id !== 'kantine' && !isVisitorRoom) return;
    const key = `ctrl_${isVisitorRoom ? 'besuch' : room.id}_${this.save.day}`;
    if (this.save.map.cycles[key]) return;
    this.save.map.cycles[key] = 1;
    this.runControl('entrance', isVisitorRoom ? 'Besuchsraum' : room.name);
  }

  // ------------------------------------------------------------ update loop
  update(dt: number, input: { axis: () => { x: number; y: number }; isDown: (c: string) => boolean; takePressed: (c: string) => boolean }): void {
    this.visualTime += dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 4);
    this.updateParticles(dt);
    if (this.uiBlocked) return;

    // tickers
    this.save.tipTimer -= dt;
    if (this.save.tipTimer <= 0) { this.save.tipTimer += 26; this.save.tipIdx = (this.save.tipIdx + 1) % Math.max(1, this.data.lore.tips.length); this.refresh(); }
    const radios = this.mapRadio();
    if (radios.length) {
      this.save.radioTicker -= dt;
      if (this.save.radioTicker <= 0) { this.save.radioTicker += 15; this.save.radioIdx = (this.save.radioIdx + 1) % radios.length; this.refresh(); }
    }

    // clock & schedule
    const prevWin = this.currentWindow();
    const beforeAbs = this.absMinutes;
    this.advanceToAbs(beforeAbs + dt * 4);
    this.save.playSeconds += dt;
    const win = this.currentWindow();
    if (this.winKey(win) !== this.lastWinKey) {
      this.lastWinKey = this.winKey(win);
      this.onWindowChange(win, prevWin.type !== win.type || true);
    }
    this.save.weatherLeft -= dt * 4;
    if (this.save.weatherLeft <= 0) this.pickWeather();
    this.cleanupFlags();
    this.questTimer -= dt;
    if (this.questTimer <= 0) { this.questTimer = 0.5; this.tickQuests(); }
    this.achTimer -= dt;
    if (this.achTimer <= 0) { this.achTimer = 0.5; this.checkAchievements(); }
    this.randomEventTimer -= dt;
    if (this.randomEventTimer <= 0) { this.randomEventTimer = 45 + Math.random() * 40; this.triggerRandomEvent(); }

    // rollcall duty
    if (win.type === 'rollcall') {
      const d = Math.hypot(this.px - (this.map.appell.x + 0.5), this.py - (this.map.appell.y + 0.5));
      if (d <= 2.4) {
        if (this.save.map.rollDay !== this.save.day) {
          this.save.map.rollDay = this.save.day;
          this.toast('Appell: Du stehst ordentlich in Reih und Glied.', 'good');
          this.addRep('haeftlinge', 1);
        }
      } else {
        this.rollcallBadTime += dt;
        if (this.rollcallBadTime > 9 && this.save.map.rollMissedDay !== this.save.day) {
          this.save.map.rollMissedDay = this.save.day;
          this.save.map.heat = Math.min(100, this.save.map.heat + 14);
          this.toast('Appell geschwänzt! Die Wachen haben dich vermisst. (+14 Heat)', 'heat');
          audio.sfx('fail');
          this.refresh();
        }
      }
    }

    if (this.attackCooldown > 0) this.attackCooldown -= dt;
    if (this.arrestCooldown > 0) this.arrestCooldown -= dt;

    // channeled action
    if (this.action) {
      const a = this.action;
      a.elapsed += dt;
      a.particleTimer -= dt;
      if (a.particle && a.particle !== 'none' && a.particleTimer <= 0) {
        a.particleTimer = 0.16;
        const fp = { x: this.px + DIRV[this.save.map.dir].x * 0.35, y: this.py + DIRV[this.save.map.dir].y * 0.35 + 0.15 };
        if (a.particle === 'spark') this.burst('spark', fp.x, fp.y, 2);
        else if (a.particle === 'water') { this.spawnParticle(this.px + (Math.random() - 0.5) * 0.6, this.py - 0.5, '#8fd8ff', { vy: 0.9, gravity: 0.6, size: 1.8, maxLife: 0.5 }); }
        else if (a.particle === 'smoke') this.burst('smoke', fp.x, fp.y, 1);
        else this.burst('dust', fp.x, fp.y, 2);
      }
      if (a.kind === 'shower' && Math.random() < dt * 16) this.spawnParticle(this.px + (Math.random() - 0.5) * 0.7, this.py - 0.45, '#bfe6ff', { vx: (Math.random() - 0.5) * 0.3, vy: 1.0, gravity: 0.5, size: 1.6, maxLife: 0.45 });
      if (a.kind === 'sleep' && Math.random() < dt * 3) this.pushFloat('Z', '#dfe8ff', this.px + 0.3 + Math.random() * 0.2, this.py - 0.7);
      if (a.elapsed >= a.duration) {
        const done = a.onDone;
        this.action = null;
        done();
        this.refresh();
      }
      this.updateNPCs(dt);
      this.updateFocus();
      this.updateExploration();
      this.autosaveAcc += dt;
      if (this.autosaveAcc >= 8) { this.autosaveAcc = 0; this.hooks.autosave(); }
      return;
    }

    // movement
    let moving = false;
    const ax = input.axis();
    if (ax.x !== 0 || ax.y !== 0) {
      const len = Math.hypot(ax.x, ax.y);
      const nx = ax.x / len, ny = ax.y / len;
      const sprint = input.isDown('ShiftLeft') || input.isDown('ShiftRight');
      const running = sprint && !this.exhausted && this.save.map.stamina > 1;
      this.playerRunning = running;
      const speed = (1.9 + this.save.stats.speed * 0.008) * (running ? 1.42 : 1);
      let dx = nx * speed * dt, dy = ny * speed * dt;
      if (Math.abs(nx) > Math.abs(ny)) this.save.map.dir = nx > 0 ? 'right' : 'left';
      else if (Math.abs(ny) > 0.01) this.save.map.dir = ny > 0 ? 'down' : 'up';
      if (this.canStand(this.px + dx, this.py)) this.save.map.x += dx; else dx = 0;
      if (this.canStand(this.px, this.py + dy)) this.save.map.y += dy; else dy = 0;
      moving = dx !== 0 || dy !== 0;
      if (moving) {
        this.animWalk += dt * (running ? 11 : 8.5);
        if (running) {
          this.save.map.stamina = Math.max(0, this.save.map.stamina - 6.5 * dt);
          if (this.save.map.stamina <= 1) { this.exhausted = true; this.toast('Du bist außer Atem! Kurz durchatmen, dann geht es weiter.', 'info'); }
          if (Math.random() < dt * 9) this.burst('dust', this.px, this.py + 0.2, 1);
        } else {
          this.save.map.stamina = Math.min(this.maxStamina, this.save.map.stamina + 1.5 * dt);
        }
      }
    }
    if (!moving) {
      this.playerRunning = false;
      this.save.map.stamina = Math.min(this.maxStamina, this.save.map.stamina + (this.exhausted ? 9 : 6.5) * dt);
      this.animWalk = 0;
    }
    if (this.exhausted && this.save.map.stamina >= 20) this.exhausted = false;

    // room discovery + entrance controls
    const room = this.roomAt(this.px, this.py);
    if (room) {
      this.discoverRoom(room);
      if (room.id !== this.lastRoomId) {
        this.lastRoomId = room.id;
        this.checkEntranceControl(room);
        this.notifyVisit(room.id);
      }
    } else this.lastRoomId = '';
    this.updateExploration();

    // interaction focus + E / Space
    this.updateFocus();
    if (input.takePressed('KeyE')) this.interact();
    if (input.takePressed('Space')) this.attack();

    // heat slowly cools while nobody is suspicious
    const anyChasing = this.npcs.some((n) => n.guard && n.state === 'chase');
    if (!anyChasing && this.save.map.heat > 0) {
      const cool = (this.inCell(this.px, this.py) ? 0.06 : 0.025) * dt;
      this.save.map.heat = Math.max(0, this.save.map.heat - cool);
    }
    if (this.save.map.heat > 100) this.save.map.heat = 100;
    const heatNow = Math.round(this.save.map.heat);
    if (heatNow > (this.save.counters.maxHeatReached || 0)) {
      this.save.counters.maxHeatReached = heatNow;
      if (heatNow >= 100) this.checkAchievements();
    }

    this.updateNPCs(dt);

    this.autosaveAcc += dt;
    if (this.autosaveAcc >= 8) { this.autosaveAcc = 0; this.hooks.autosave(); }
  }
  private animWalk = 0;
  get walkPhase(): number { return Math.floor(this.animWalk) % 4; }
  get playerMoving(): boolean { return this.animWalk > 0 && !this.action; }
  get playerState(): 'idle' | 'walk' | 'dig' | 'saw' | 'work' | 'eat' | 'shower' | 'sleep' | 'rest' | 'fight' | 'use' {
    if (this.action) {
      if (this.action.kind === 'talk') return 'idle';
      return this.action.kind;
    }
    if (this.attackAnim > 0) return 'fight';
    return this.playerMoving ? 'walk' : 'idle';
  }
  private attackAnim = 0;

  private updateParticles(dt: number): void {
    const d = Math.min(dt, 0.05);
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= d;
      if (p.life <= 0) { this.particles.splice(i, 1); continue; }
      p.x += p.vx * d; p.y += p.vy * d + p.gravity * d * 0.4; p.vy += p.gravity * d;
    }
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.life -= d; f.y -= d * 0.7;
      if (f.life <= 0) this.floats.splice(i, 1);
    }
    if (this.attackAnim > 0) this.attackAnim = Math.max(0, this.attackAnim - dt);
  }

  // ------------------------------------------------------------ focus & interaction
  private updateFocus(): void {
    const box: { best: (FocusTarget & { dist: number; score: number }) | null } = { best: null };
    const fx = Math.floor(this.px) + DIRV[this.save.map.dir].x, fy = Math.floor(this.py) + DIRV[this.save.map.dir].y;
    const consider = (kind: FocusTarget['kind'], id: string, tx: number, ty: number, label: string, cx: number, cy: number) => {
      const dist = Math.hypot(cx - this.px, cy - this.py);
      if (dist > 1.55) return;
      let score = dist;
      if (tx === fx && ty === fy) score -= 0.6;
      if (tx === Math.floor(this.px) && ty === Math.floor(this.py)) score -= 0.2;
      if (!box.best || score < box.best.score) box.best = { kind, id, x: tx, y: ty, label, dist, score };
    };
    for (const [key, p] of this.propAt) {
      if (!this.propLabel(p)) continue;
      const [tx, ty] = key.split(',').map(Number);
      consider('prop', p.id, tx, ty, this.propLabel(p)!, tx + 0.5, ty + 0.5);
    }
    for (const o of this.map.routeObjs) {
      const active = o.routeId === this.save.map.activeRoute;
      const next = active && o.step === this.nextObjId();
      const label = next ? `${o.label}  ▶ Route` : o.label;
      consider('routeobj', o.id, o.x, o.y, label, o.x + 0.5, o.y + 0.5);
    }
    for (const n of this.npcs) {
      if (n.state === 'down') continue;
      consider('npc', n.id, Math.floor(n.x), Math.floor(n.y), `Reden: ${n.def.name.split(' ')[0]}`, n.x, n.y);
    }
    const best = box.best;
    this.focus = best ? { kind: best.kind, id: best.id, x: best.x, y: best.y, label: best.label } : null;
  }
  private propLabel(p: PropDef): string | null {
    const map = this.map;
    switch (p.kind) {
      case 'bed': return p.x === map.playerBed.x && p.y === map.playerBed.y ? 'Schlafen' : 'Bett durchsuchen';
      case 'desk': return p.x === map.playerDesk.x && p.y === map.playerDesk.y ? 'Zelle & Versteck' : 'Schreibtisch durchsuchen';
      case 'locker': return 'Spind durchsuchen';
      case 'crate': return 'Kiste durchsuchen';
      case 'barrel': return 'Fass durchsuchen';
      case 'table': return 'Essen fassen';
      case 'work': return p.job || 'Arbeiten';
      case 'shop': return 'Kiosk';
      case 'radio': return 'Radio hören';
      case 'newspaper': return 'Zeitung lesen';
      case 'note': return 'Zettel lesen';
      case 'appell': return 'Appell antreten';
      case 'medbay': return 'Behandlung';
      case 'weights': return 'Hanteltraining';
      case 'treadmill': return 'Laufband';
      case 'bookshelf': return 'Bücher lesen';
      case 'sink': return 'Waschen';
      case 'shower': return 'Duschen';
      default: return null;
    }
  }

  private interact(): void {
    const f = this.focus;
    if (!f) return;
    if (f.kind === 'npc') {
      const npc = this.findNpc(f.id);
      if (!npc) return;
      npc.dir = this.dirTo(npc.x, npc.y, this.px, this.py);
      audio.sfx('click');
      this.hooks.openDialog(f.id);
      return;
    }
    if (f.kind === 'prop') {
      const p = this.map.props.find((x) => x.id === f.id);
      if (p) this.interactProp(p);
      return;
    }
    if (f.kind === 'routeobj') {
      const o = this.map.routeObjs.find((x) => x.id === f.id);
      if (o) this.tryRouteObject(o);
    }
  }

  private startAction(label: string, duration: number, kind: GameAction['kind'], opts: { particle?: GameAction['particle']; onDone: () => void }): void {
    this.action = { label, duration, elapsed: 0, kind, particle: opts.particle || 'none', particleTimer: 0, onDone: opts.onDone };
    this.refresh();
  }

  private interactProp(p: PropDef): void {
    const map = this.map, sm = this.save.map;
    const win = this.currentWindow();
    const near = (x: number, y: number, r: number) => this.npcs.some((n) => n.guard && n.state !== 'down' && Math.hypot(n.x - x, n.y - y) <= r && this.hasLOS(n.x, n.y, this.px, this.py));
    const hasContraband = () => this.save.inventory.some((s) => s && this.itemDef(s.id)?.contraband);
    switch (p.kind) {
      case 'bed': {
        if (p.x === map.playerBed.x && p.y === map.playerBed.y) {
          const m = this.minuteOfDay();
          if (!(m >= 1200 || m < 360)) { this.toast('Schlafen kannst du ab 20:00 Uhr (Nachtruhe).', 'info'); audio.sfx('fail'); return; }
          audio.sfx('close');
          this.startAction('Schlafen bis 06:00 …', 1.3, 'sleep', { particle: undefined, onDone: () => this.finishSleep() });
          return;
        }
        this.searchProp(p, 'bed', 2);
        return;
      }
      case 'desk': {
        if (p.x === map.playerDesk.x && p.y === map.playerDesk.y) { audio.sfx('open'); this.hooks.openCell(); return; }
        this.searchProp(p, 'desk', 2);
        return;
      }
      case 'locker': this.searchProp(p, 'locker', 2); return;
      case 'crate': this.searchProp(p, 'crate', 2); return;
      case 'barrel': this.searchProp(p, 'barrel', 2); return;
      case 'table': {
        if (win.type !== 'meal') {
          if (sm.cycles[`refused_${this.save.day}`] !== 1) { sm.cycles[`refused_${this.save.day}`] = 1; this.bumpCounter('mealsRefused'); }
          this.toast('Die Essensausgabe ist geschlossen (nur während der Mahlzeiten).', 'info'); audio.sfx('fail'); return;
        }
        audio.sfx('eat');
        this.startAction('Mahlzeit einnehmen …', 1.4, 'eat', { onDone: () => {
          sm.stamina = Math.min(this.maxStamina, sm.stamina + 32);
          sm.hp = Math.min(this.maxHp, sm.hp + 4);
          sm.mealDay = this.save.day;
          this.bumpCounter('meals');
          this.pushFloat('+32 Ausdauer', '#ffe08a');
          this.toast('Mahlzeit! Das Essen schmeckt besser als sein Ruf. (+32 Ausdauer)', 'good');
          this.notifyAction('meal');
          this.checkAchievements();
        } });
        return;
      }
      case 'work': {
        if (win.type !== 'work') { this.toast('Arbeitszeit ist nur laut Tagesplan – siehe HUD.', 'info'); audio.sfx('fail'); return; }
        if (sm.workDay !== this.save.day) { sm.workDay = this.save.day; sm.workCountDay = 0; }
        if (sm.workCountDay >= 3) { this.toast('Deine Schichten für heute sind erledigt. Morgen gibt es wieder Arbeit.', 'info'); return; }
        audio.sfx('work');
        this.startAction(`${p.job || 'Arbeiten'} …`, 2.2, 'work', { particle: 'spark', onDone: () => {
          const pay = 15 + Math.floor(Math.random() * 4);
          this.addMoney(pay);
          this.save.stats.smarts = Math.min(100, this.save.stats.smarts + 0.4);
          this.save.stats.stamina = Math.min(100, this.save.stats.stamina + 0.15);
          sm.stamina = Math.max(0, sm.stamina - 6);
          sm.workCountDay += 1;
          this.bumpCounter('workShifts');
          this.pushFloat(`+${pay} $`, '#ffe08a');
          this.toast(`Schicht erledigt: +${pay} $ (${sm.workCountDay}/3 heute)`, 'good');
          audio.sfx('coin');
          this.notifyAction('work');
          this.checkAchievements();
        } });
        return;
      }
      case 'shop': {
        if (win.type === 'night') { this.toast('Der Kiosk ist nachts geschlossen.', 'info'); return; }
        audio.sfx('open');
        this.hooks.openShop();
        return;
      }
      case 'radio': {
        const list = this.mapRadio();
        if (!list.length) return;
        const idx = (sm.cycles.radio || 0) % list.length;
        sm.cycles.radio = idx + 1;
        this.bumpCounter('radioHeard');
        this.bumpCounter('hofParties');
        audio.sfx('click');
        this.hooks.openLore('radio', list[idx]);
        this.notifyAction('radio_distraction');
        this.checkAchievements();
        return;
      }
      case 'newspaper': {
        const entry = this.data.lore.newspapers.find((n) => n.id === p.lore) || this.data.lore.newspapers.filter((n) => n.map === map.id)[0] || this.data.lore.newspapers[0];
        this.bumpCounter('newspapersRead');
        audio.sfx('click');
        if (entry) this.hooks.openLore('newspaper', entry);
        this.checkAchievements();
        return;
      }
      case 'note': {
        const entry = this.data.lore.notes.find((n) => n.id === p.lore);
        if (!entry) return;
        if (!this.save.notesRead.includes(entry.id)) this.save.notesRead.push(entry.id);
        this.bumpCounter('notesRead');
        audio.sfx('click');
        this.hooks.openLore('note', entry);
        this.checkAchievements();
        return;
      }
      case 'appell': {
        if (win.type !== 'rollcall') { this.toast('Appell ist nur während der Appellzeit (siehe Tagesplan).', 'info'); return; }
        if (sm.rollDay === this.save.day) { this.toast('Du stehst bereits beim Appell.', 'info'); return; }
        audio.sfx('click');
        this.startAction('Beim Appell antreten …', 1.2, 'use', { onDone: () => {
          sm.rollDay = this.save.day;
          sm.heat = Math.max(0, sm.heat - 6);
          this.addRep('haeftlinge', 1);
          this.bumpCounter('rollcalls');
          const d = Math.hypot(this.px - (map.appell.x + 0.5), this.py - (map.appell.y + 0.5));
          if (d <= 2.6) this.toast('Appell ordnungsgemäß abgehalten. Die Wachen nicken zufrieden.', 'good');
          else this.toast('Du hast beim Appell mitgezählt – die Wachen sind zufrieden.', 'good');
          this.notifyAction('appell');
          this.checkAchievements();
        } });
        return;
      }
      case 'medbay': {
        if (sm.medbayDay === this.save.day) { this.toast('Heute wurdest du schon behandelt – morgen wieder.', 'info'); return; }
        audio.sfx('pray');
        this.startAction('Ärztliche Behandlung …', 1.8, 'rest', { onDone: () => {
          sm.medbayDay = this.save.day;
          sm.hp = Math.min(this.maxHp, sm.hp + 25);
          this.save.stats.health = Math.min(100, this.save.stats.health + 0.6);
          this.pushFloat('+25 HP', '#8fe98a');
          this.toast('Behandlung erhalten: +25 HP und ein bisschen mehr Gesundheit.', 'good');
        } });
        return;
      }
      case 'weights': return this.train('Hanteltraining …', 'strength', 1.0, 7, 'work', 'spark', '+1 Stärke');
      case 'treadmill': return this.train('Laufband …', 'speed', 0.9, 7, 'work', 'dust', '+1 Tempo');
      case 'bookshelf': return this.train('Bücher lesen …', 'smarts', 1.0, 3, 'use', 'none', '+1 Intelligenz');
      case 'shower': {
        audio.sfx('shower');
        this.startAction('Duschen …', 2.0, 'shower', { particle: 'water', onDone: () => {
          this.save.map.showerDay = this.save.day;
          this.save.map.stamina = Math.min(this.maxStamina, this.save.map.stamina + 12);
          this.save.map.heat = Math.max(0, this.save.map.heat - 4);
          this.bumpCounter('showers');
          this.toast('Erfrischt und sauber! (+12 Ausdauer, etwas weniger Heat)', 'good');
          this.runControl('shower');
          this.notifyAction('shower');
          this.checkAchievements();
        } });
        return;
      }
      case 'sink': {
        audio.sfx('shower');
        this.startAction('Hände waschen …', 0.9, 'use', { particle: 'water', onDone: () => {
          this.save.map.stamina = Math.min(this.maxStamina, this.save.map.stamina + 3);
          this.toast('Hände gewaschen. Sauberkeit beruhigt die Wachen.', 'info');
        } });
        return;
      }
    }
    // guard callback: hasContraband/hasNear unused warnings are fine
    void near; void hasContraband;
  }

  private train(label: string, stat: keyof SaveData['stats'], amount: number, cost: number, kind: GameAction['kind'], particle: GameAction['particle'], floatText: string): void {
    if (this.save.map.stamina < cost) { this.toast('Du bist zu erschöpft fürs Training. Iss etwas und ruh dich aus.', 'info'); audio.sfx('fail'); return; }
    audio.sfx('work');
    this.startAction(label, 1.7, kind, { particle, onDone: () => {
      this.save.stats[stat] = Math.min(100, this.save.stats[stat] + amount);
      this.save.map.stamina = Math.max(0, this.save.map.stamina - cost);
      this.pushFloat(floatText, '#8fe98d');
      this.toast(`${stat === 'strength' ? 'Stärke' : stat === 'speed' ? 'Tempo' : 'Intelligenz'} trainiert: ${this.save.stats[stat].toFixed(1)}`, 'good');
      if (stat === 'strength') this.save.stats.stamina = Math.min(100, this.save.stats.stamina + 0.25);
      this.bumpCounter('trainings');
      this.notifyAction('train');
      this.checkAchievements();
    } });
  }

  private searchProp(p: PropDef, tableKind: string, maxItems: number): void {
    const sm = this.save.map;
    if (sm.looted[p.id] === this.save.day) { this.toast('Hier ist heute schon alles durchwühlt.', 'info'); audio.sfx('fail'); return; }
    const table = this.data.loot.tables[tableKind] || this.data.loot.trash;
    const count = 1 + Math.floor(Math.random() * maxItems);
    const found: string[] = [];
    let leftover = 0;
    for (let i = 0; i < count; i++) {
      const id = table[Math.floor(Math.random() * table.length)];
      const def = this.itemDef(id);
      if (!def) continue;
      const added = this.addItem(id, 1, def.uses);
      if (added > 0) found.push(def.name); else leftover++;
    }
    if (!found.length) { this.toast(leftover ? 'Dein Inventar ist voll!' : 'Nichts gefunden.', leftover ? 'bad' : 'info'); return; }
    sm.looted[p.id] = this.save.day;
    this.bumpCounter('searches');
    // stealing from containers while watched is a crime
    const watched = this.npcs.some((n) => n.guard && n.state !== 'down' && Math.hypot(n.x - this.px, n.y - this.py) <= 4.2 && this.hasLOS(n.x, n.y, this.px, this.py));
    if (watched && p.kind !== 'bed') {
      sm.heat = Math.min(100, sm.heat + 9);
      this.crimeUntil = this.absMinutes + 30;
      this.toast(`Beim Durchsuchen beobachtet! +9 Heat`, 'heat');
    }
    audio.sfx('pickup');
    this.toast(`Gefunden: ${found.join(', ')}${leftover ? ' (Inventar voll!)' : ''}`, 'good');
    this.burst('dust', p.x + 0.5, p.y + 0.5, 4);
    this.checkAchievements();
    this.refresh();
  }

  private finishSleep(): void {
    const nextDay = this.minuteOfDay() < 360 ? this.save.day : this.save.day + 1;
    this.save.day = nextDay;
    this.save.minutes = 360;
    this.lastWinKey = '';
    const sm = this.save.map;
    sm.hp = this.maxHp;
    sm.stamina = this.maxStamina;
    const heatBeforeSleep = sm.heat;
    sm.heat = Math.max(0, sm.heat - 10);
    this.exhausted = false;
    this.bumpCounter('sleeps');
    if (heatBeforeSleep < 5) this.bumpCounter('cleanDays');
    else this.save.counters.cleanDays = 0;
    this.tickQuests();
    this.rollHideDiscovery(0.35);
    audio.sfx('success');
    this.toast(`☀️ Tag ${nextDay}, 06:00 – Guten Morgen! Gesundheit und Ausdauer wurden aufgefüllt.`, 'good');
    this.checkAchievements();
    this.hooks.autosave();
  }

  // ------------------------------------------------------------ route objects & escape
  private tryRouteObject(o: RouteObjDef): void {
    const route = this.getActiveRoute();
    const owning = this.map.routes.find((r) => r.id === o.routeId);
    if (!route) {
      this.toast(`„${o.label}“ gehört zur Route „${owning?.title || o.routeId}“. Wähle im Ausbruchsplan eine Route.`, 'info');
      audio.sfx('click');
      this.hooks.openPlan();
      return;
    }
    if (o.routeId !== route.id) {
      this.toast(`Gehört zur Route „${owning?.title}“. Aktiviere sie im Ausbruchsplan (Wechseln).`, 'info');
      audio.sfx('fail');
      return;
    }
    if (this.isStepDone(route.id, o.step)) {
      this.toast('Dieser Schritt ist bereits erledigt.', 'info');
      return;
    }
    const idx = route.steps.findIndex((s) => s.id === o.step);
    if (idx < 0) return;
    const step = route.steps[idx];
    const ready = this.routeReadiness(route, idx);
    if (!ready.ok) { this.toast(ready.reason || 'Voraussetzungen fehlen.', 'bad'); audio.sfx('fail'); return; }
    const info = this.actionInfoFor(step, o);
    this.startAction(step.text, step.duration || 2.5, info.kind, { particle: info.particle, onDone: () => this.finishRouteStep(route, idx) });
    audio.sfx(info.sfx);
  }
  private actionInfoFor(step: RouteStep, o: RouteObjDef): { kind: GameAction['kind']; particle: GameAction['particle']; sfx: SfxName } {
    const s = o.sprite;
    if (s === 'bars' || s === 'fence') return { kind: 'saw', particle: 'spark', sfx: 'saw' };
    if (s === 'hole' || s === 'tunnel' || s === 'manhole' || s === 'pipe' || s === 'anchor' || s === 'cliff') return { kind: 'dig', particle: 'dust', sfx: step.tool === 'wrench' ? 'screw' : 'dig' };
    if (s === 'vent') return { kind: 'work', particle: 'dust', sfx: 'screw' };
    if (s === 'alarm' || s === 'bell') return { kind: 'use', particle: 'smoke', sfx: s === 'bell' ? 'alarm' : 'alarm' };
    if (s === 'panel' || s === 'console' || s === 'valve') return { kind: 'work', particle: 'spark', sfx: 'work' };
    if (s === 'locker') return { kind: 'use', particle: 'none', sfx: 'door' };
    if (s === 'boat' || s === 'ship' || s === 'truck' || s === 'heli' || s === 'cablecar' || s === 'pickup' || s === 'moto' || s === 'snowmobile' || s === 'cart' || s === 'hide') return { kind: 'use', particle: 'smoke', sfx: 'door' };
    if (s === 'guard') return { kind: 'talk', particle: 'none', sfx: 'coin' };
    return { kind: 'use', particle: 'dust', sfx: 'work' };
  }
  private finishRouteStep(route: RouteDef, idx: number): void {
    const step = route.steps[idx];
    const done = new Set(this.progressOf(route.id));
    // settle auto steps before the action
    for (let i = 0; i < idx; i++) {
      const s = route.steps[i];
      if (done.has(s.id)) continue;
      if (s.type === 'have') {
        if (s.item && s.item !== step.tool) {
          const def = this.itemDef(s.item);
          if (def && def.uses === undefined) this.removeItem(s.item, 1);
        }
        this.markStepDone(route.id, s.id); done.add(s.id);
      } else if (s.type === 'money') {
        this.save.money = Math.max(0, this.save.money - (s.amount || 0));
        this.pushFloat(`-${s.amount} $`, '#ffb3b0');
        this.markStepDone(route.id, s.id); done.add(s.id);
      }
    }
    if (step.tool) this.consumeTool(step.tool);
    if (step.setFlag) {
      this.save.map.flags[step.setFlag] = this.absMinutes + (step.flagTtl || 60);
      const obj = this.map.routeObjs.find((o) => o.id === step.obj);
      if (obj) this.burst('smoke', obj.x + 0.5, obj.y + 0.5, 8);
      if (/radio|funk|music|party/i.test(`${step.setFlag} ${step.obj || ''}`)) { this.notifyAction('radio_distraction'); }
    }
    this.markStepDone(route.id, step.id);
    const obj = this.map.routeObjs.find((o) => o.id === step.obj);
    if (step.type === 'use' && step.noise) this.makeNoise(obj?.x ?? this.px, obj?.y ?? this.py, step.noise);
    if (step.type === 'use') {
      audio.sfx('craft');
      this.toast(`Erledigt: ${step.text}${step.setFlag ? ` (Ablenkung aktiv: ${Math.round(step.flagTtl || 60)} Spielminuten)` : ''}`, 'good');
      this.refresh();
      this.hooks.autosave();
      return;
    }
    // exit step
    this.triggerEscape(route);
  }
  private makeNoise(x: number, y: number, radius: number): void {
    for (const n of this.npcs) {
      if (!n.guard || n.state === 'down' || n.state === 'chase') continue;
      if (Math.hypot(n.x - x, n.y - y) <= radius + 2.2) {
        n.state = 'investigate';
        n.investigate = { x: x + 0.5, y: y + 0.5, timer: 5 };
        n.alert = Math.max(n.alert, 0.25);
        if (!n.bubble) n.bubble = { text: 'Was war das für ein Lärm?', timer: 2.5 };
      }
    }
  }
  private triggerEscape(route: RouteDef): void {
    const first = !this.save.map.escapedRoutes.includes(route.id);
    if (!this.save.map.escapedRoutes.includes(route.id)) this.save.map.escapedRoutes.push(route.id);
    const arr = this.save.escapedByMap[this.map.id] || (this.save.escapedByMap[this.map.id] = []);
    if (!arr.includes(route.id)) arr.push(route.id);
    this.save.totalEscapes = (this.save.totalEscapes || 0) + 1;
    if (!this.violenceThisRun) this.bumpCounter('escapesNoViolence');
    if (this.save.day <= 4) this.bumpCounter('escapesFast');
    if (this.countItem('uniform') > 0 || this.countItem('staff_vest') > 0) this.bumpCounter('escapesGuardUniform');
    if (/waesch|wäsche|laundry|waesche/i.test(`${route.id} ${route.title}`)) this.bumpCounter('escapesLaundry');
    if (this.save.map.heat < 20) this.bumpCounter('escapesLowHeat');
    this.violenceThisRun = false;
    this.notifyEscape(route.id);
    this.save.map.heat = 0;
    this.save.map.activeRoute = null;
    this.save.map.flags = {};
    this.action = null;
    audio.sfx('escape');
    this.checkAchievements();
    const info: EscapeInfo = { route, mapId: this.map.id, mapName: this.map.name, seconds: Math.round(this.save.playSeconds), day: this.save.day, firstTime: first };
    this.hooks.openEscape(info);
    this.refresh(); this.hooks.autosave();
  }
  /** After the escape screen: endless play continues in the cell on the next morning. */
  continueAfterEscape(): void {
    const nextDay = this.minuteOfDay() < 360 ? this.save.day : this.save.day + 1;
    this.save.day = nextDay; this.save.minutes = 360;
    this.save.map.x = this.map.playerBed.x + 0.5; this.save.map.y = this.map.playerBed.y + 1.5;
    if (!this.canStand(this.save.map.x, this.save.map.y)) { this.save.map.x = this.map.spawn.x + 0.5; this.save.map.y = this.map.spawn.y + 0.5; }
    this.save.map.dir = 'down';
    this.save.map.hp = this.maxHp; this.save.map.stamina = this.maxStamina; this.save.map.heat = 0;
    this.save.map.flags = {};
    this.save.map.activeRoute = null;
    this.exhausted = false; this.action = null; this.rollcallBadTime = 0;
    this.violenceThisRun = false;
    this.lastWinKey = '';
    for (const n of this.npcs) {
      n.state = n.guard ? 'patrol' : 'idle'; n.alert = 0; n.hp = n.maxHp; n.bubble = null; n.investigate = null;
      if (n.guard && n.waypoints.length) { n.x = n.waypoints[0].x; n.y = n.waypoints[0].y; n.wpIndex = 1 % n.waypoints.length; }
    }
    this.updateExploration(true);
    this.toast(`Zurück in der Zelle – Tag ${nextDay}. Die Anstalt ahnt nichts. Such dir den nächsten Weg!`, 'good');
    this.refresh(); this.hooks.autosave();
  }

  // ------------------------------------------------------------ combat & arrests
  attack(): void {
    if (this.attackCooldown > 0 || this.action) return;
    this.attackCooldown = 0.45; this.attackAnim = 0.25;
    this.violenceThisRun = true;
    const dmgBase = 12 + this.save.stats.strength * 0.25 + this.bestWeaponDamage();
    let target: NpcEntity | null = null, best = 1.35;
    for (const n of this.npcs) {
      if (n.state === 'down') continue;
      const d = Math.hypot(n.x - this.px, n.y - this.py);
      if (d < best) { best = d; target = n; }
    }
    audio.sfx('punch');
    this.save.map.dir = target ? this.dirTo(this.px, this.py, target.x, target.y) : this.save.map.dir;
    this.burst('dust', this.px + DIRV[this.save.map.dir].x * 0.5, this.py + DIRV[this.save.map.dir].y * 0.5, 3);
    if (!target) return;
    const dmg = Math.round(dmgBase * (0.85 + Math.random() * 0.3));
    target.hp -= dmg;
    target.bubble = { text: pickLine(['Aua!', 'Das wirst du bereuen!', 'Hilfe, ein Angriff!', 'Autsch!']), timer: 2.2 };
    this.pushFloat(`-${dmg}`, '#ff9b96', target.x, target.y - 0.7);
    this.burst('spark', target.x, target.y - 0.2, 5);
    this.addShake(0.35);
    audio.sfx('hit');
    const witnessed = this.npcs.some((n) => n.guard && n !== target && n.state !== 'down' && Math.hypot(n.x - this.px, n.y - this.py) <= 5.5 && this.hasLOS(n.x, n.y, this.px, this.py));
    this.crimeUntil = this.absMinutes + 40;
    this.save.map.heat = Math.min(100, this.save.map.heat + (target.guard ? 18 : 10));
    if (witnessed) { this.save.map.heat = Math.min(100, this.save.map.heat + 8); }
    if (target.guard) {
      target.alert = 1;
      this.startChase(target, 'Angriff auf eine Wache!');
    } else if (witnessed) {
      for (const n of this.npcs) if (n.guard && n.state !== 'down' && Math.hypot(n.x - this.px, n.y - this.py) <= 5.5 && this.hasLOS(n.x, n.y, this.px, this.py)) { n.alert = 1; this.startChase(n, 'Schlägerei!'); }
    }
    if (target.hp <= 0) {
      target.hp = 0; target.state = 'down'; target.downTimer = 12; target.alert = 0;
      this.bumpCounter('knockouts');
      if (target.guard && this.countItem('soap_sock') > 0) this.bumpCounter('soapSockWins');
      if (target.id === 'ede' && !witnessed) this.bumpCounter('spyExposed');
      if (target.id === 'ede' && !witnessed) this.notifyAction('ko_ede_unseen');
      if (target.guard) {
        this.bumpCounter('guardKnockouts');
        this.save.map.heat = Math.min(100, this.save.map.heat + 22);
        this.toast(`${target.def.name} ist bewusstlos! Die anderen Wachen werden misstrauisch. (+Heat)`, 'heat');
        for (const n of this.npcs) if (n.guard && n !== target && n.state !== 'down' && n.state !== 'chase') { n.state = 'investigate'; n.investigate = { x: target.x, y: target.y, timer: 6 }; n.alert = Math.max(n.alert, 0.5); }
      } else {
        const lost = 4 + Math.floor(Math.random() * 8);
        this.save.money = Math.max(0, this.save.money - lost);
        this.addRep(target.def.faction, -5);
        this.toast(`${target.def.name.split(' ')[0]} geht zu Boden! Die Wachen murren. (-${lost} $ Strafe)`, 'heat');
      }
      this.refresh();
    }
  }

  private startChase(g: NpcEntity, shout: string): void {
    if (g.state === 'chase' || g.state === 'down') return;
    g.state = 'chase';
    g.alert = 1.1;
    g.lostTimer = 0;
    g.lockTimer = 0;
    g.bubble = { text: `! ${shout}`, timer: 2.6 };
    g.chaseBark = 2.5;
    audio.sfx('whistle');
    this.toast(`${g.def.name}: „${shout}“ – Verfolgung!`, 'heat');
    // radio call: nearby guards join the search
    const lvl = RANK_LEVEL[g.def.rank || ''] || 1;
    const callRange = 6.5 + lvl * 1.1;
    for (const o of this.npcs) {
      if (o === g || !o.guard || o.state === 'down' || o.state === 'chase') continue;
      if (Math.hypot(o.x - g.x, o.y - g.y) > callRange) continue;
      o.state = 'investigate';
      o.investigate = { x: this.px, y: this.py, timer: 6 };
      o.alert = Math.max(o.alert, 0.65);
      if (!o.bubble) o.bubble = { text: 'Funk: Verdächtiger gesichtet!', timer: 2.8 };
    }
    this.hooks.autosave();
  }

  private updateNPCs(dt: number): void {
    const abs = this.absMinutes;
    const night = this.isNight();
    const visMul = (this.weatherInfo().vision || 1) * (night ? 0.74 : 1);
    for (const n of this.npcs) {
      if (n.bubble) { n.bubble.timer -= dt; if (n.bubble.timer <= 0) n.bubble = null; }
      if (n.state === 'down') {
        n.downTimer -= dt;
        if (n.downTimer <= 0) { n.state = n.guard ? 'return' : 'idle'; n.hp = Math.round(n.maxHp * 0.6); n.alert = 0; n.x = n.homeX; n.y = n.homeY; }
        continue;
      }
      if (!n.guard) {
        // idle prisoners & staff: occasional barks, turn towards player when close
        n.animTimer += dt;
        n.barkTimer -= dt;
        const distP = Math.hypot(n.x - this.px, n.y - this.py);
        if (distP < 3 && n.bubble === null) n.dir = this.dirTo(n.x, n.y, this.px, this.py);
        if (n.barkTimer <= 0) {
          n.barkTimer = 7 + Math.random() * 9;
          const mate = this.npcs.find((o) => o !== n && !o.guard && o.state !== 'down' && !o.bubble && Math.hypot(o.x - n.x, o.y - n.y) < 2.6);
          if (mate && distP < 6.5) {
            const l1 = n.def.lines[Math.floor(Math.random() * n.def.lines.length)] || n.def.barks[0];
            const l2 = mate.def.lines[Math.floor(Math.random() * mate.def.lines.length)] || mate.def.barks[0];
            n.bubble = { text: l1, timer: 3.4 }; mate.bubble = { text: l2, timer: 3.4 };
            mate.barkTimer = Math.max(mate.barkTimer, 5);
          } else if (distP < 5.5) n.bubble = { text: n.def.barks[Math.floor(Math.random() * n.def.barks.length)], timer: 3.2 };
        }
        continue;
      }
      // --- guards
      if (n.searchCooldown > 0) n.searchCooldown -= dt;
      const dist = Math.hypot(n.x - this.px, n.y - this.py);
      const see = this.guardSees(n, dist, visMul, night);
      let serious = false;
      let suspicious = false;
      if (see) {
        const zone = this.restrictedZoneAt(this.px, this.py);
        const outsideAtNight = night && !this.inCell(this.px, this.py);
        const crime = abs <= this.crimeUntil;
        if (zone) { serious = true; }
        if (outsideAtNight && n.state !== 'chase') { serious = true; }
        if (crime) { serious = true; }
        if (this.save.map.heat >= 55 && n.state !== 'chase') suspicious = true;
        if (this.hasVisibleIllegal()) {
          serious = true;
          if (!n.bubble) n.bubble = { text: '! Verbotener Gegenstand!', timer: 1.8 };
        }
        if (this.toleratedOutsideCell()) suspicious = true;
        if (this.save.map.heat >= 70 && n.state !== 'chase' && n.searchCooldown <= 0) {
          n.searchCooldown = 14;
          const res = this.runControl('suspicion');
          if (res) { this.startChase(n, 'Verdachtskontrolle! Her damit!'); continue; }
        }
      }
      // hearing radius: running footsteps draw guards even without line of sight
      const hearRadius = 3.2 + (RANK_LEVEL[n.def.rank || ''] || 1) * 0.45;
      if (this.playerRunning && dist <= hearRadius && n.state !== 'chase' && n.state !== 'investigate') {
        n.alert = Math.min(1, n.alert + dt * 0.85);
        if (!n.bubble) n.bubble = { text: '?', timer: 1.2 };
        if (n.alert >= 0.85) {
          n.state = 'investigate'; n.investigate = { x: this.px, y: this.py, timer: 4 }; n.alert = 0.4;
          n.bubble = { text: '? Was war das?', timer: 2.2 };
          continue;
        }
      }
      if (n.state !== 'chase' && n.state !== 'investigate') {
        if (see && serious) {
          n.alert += dt * 2.2;
          this.save.map.heat = Math.min(100, this.save.map.heat + dt * 10);
        } else if (see && suspicious) {
          n.alert += dt * (0.45 + Math.max(0, this.save.map.heat - 55) / 80);
          this.save.map.heat = Math.min(100, this.save.map.heat + dt * 2);
        } else {
          n.alert = Math.max(0, n.alert - dt * 0.55);
        }
        if (n.alert > 0.2 && n.alert < 1 && !n.bubble) n.bubble = { text: '?', timer: 1.1 };
        if (n.alert >= 1) {
          const zone = this.restrictedZoneAt(this.px, this.py);
          const shout = zone ? 'Gesperrter Bereich! Bleib stehen!' : (night && !this.inCell(this.px, this.py) ? 'Nachtruhe! Stehen bleiben!' : (abs <= this.crimeUntil ? 'Du bist erledigt!' : 'Was machst du da? Stehen bleiben!'));
          this.startChase(n, shout);
        }
      }
      if (n.state === 'chase') {
        n.lostTimer = see ? 0 : n.lostTimer + dt;
        n.alert = 1.1;
        n.chaseBark -= dt;
        if (n.chaseBark <= 0) { n.chaseBark = 4 + Math.random() * 3; if (!n.bubble) n.bubble = { text: pickLine(['Bleib stehen!', 'Ich kriege dich!', 'Keine Flucht!', 'Halt!']), timer: 2.4 }; }
        this.moveToward(n, this.px, this.py, (2.2 + (this.map.difficulty || 1) * 0.06) * dt);
        n.dir = this.dirTo(n.x, n.y, this.px, this.py);
        if (this.save.map.heat < 28) this.save.map.heat = Math.min(100, this.save.map.heat + dt * 12);
        if (dist <= 0.82 && this.arrestCooldown <= 0) { this.arrestPlayer(n); continue; }
        if (dist <= 1.25) {
          n.attackTimer -= dt;
          if (n.attackTimer <= 0) {
            n.attackTimer = 1.0;
            const dmg = 5 + (this.map.difficulty || 1) * 1.5;
            this.save.map.hp = Math.max(0, this.save.map.hp - dmg);
            this.pushFloat(`-${Math.round(dmg)} HP`, '#ff8a85', this.px, this.py - 0.7);
            this.addShake(0.5);
            this.hooks.flash('rgba(220,50,50,0.28)', 140);
            audio.sfx('hurt');
            if (this.save.map.hp <= 0) { this.arrestPlayer(n); continue; }
          }
        }
        if (n.lostTimer > 3.4 || dist > 16) {
          n.state = 'return'; n.alert = 0.3; n.lockTimer = 0;
          if (!n.bubble) n.bubble = { text: 'Wo ist er hin?', timer: 2.2 };
          this.bumpCounter('escapedChases');
          this.checkAchievements();
        }
        continue;
      }
      if (n.state === 'investigate') {
        const inv = n.investigate;
        if (!inv) { n.state = 'patrol'; continue; }
        inv.timer -= dt;
        const d = Math.hypot(inv.x - n.x, inv.y - n.y);
        if (d > 0.35) this.moveToward(n, inv.x, inv.y, 1.5 * dt);
        else n.dir = WALKABLE_HINT[Math.floor(this.visualTime * 1.3 + n.homeX) % 4];
        if (inv.timer <= 0) { n.state = 'return'; n.investigate = null; }
        continue;
      }
      if (n.state === 'return') {
        const wp = this.nearestWaypoint(n);
        if (!wp) { n.state = 'patrol'; continue; }
        const d = Math.hypot(wp.x - n.x, wp.y - n.y);
        if (d > 0.2) this.moveToward(n, wp.x, wp.y, 1.45 * dt);
        else { n.state = 'patrol'; n.alert = 0.15; n.lockTimer = 0; n.waitTimer = 0.6 + Math.random(); }
        continue;
      }
      // idle / patrol
      if (!n.waypoints.length) { n.state = 'idle'; continue; }
      n.state = 'patrol';
      if (n.waitTimer > 0) { n.waitTimer -= dt; continue; }
      const wp = n.waypoints[n.wpIndex % n.waypoints.length];
      const d = Math.hypot(wp.x - n.x, wp.y - n.y);
      if (d <= 0.15) {
        n.wpIndex = (n.wpIndex + 1) % n.waypoints.length;
        n.waitTimer = 1.0 + Math.random() * 1.4;
        continue;
      }
      this.moveToward(n, wp.x, wp.y, 1.15 * dt);
      n.dir = this.dirTo(n.x, n.y, wp.x, wp.y);
      n.animTimer += dt * 7.5;
      n.frame = Math.floor(n.animTimer) % 4;
    }
  }
  private guardSees(n: NpcEntity, dist: number, visMul: number, night: boolean): boolean {
    const lvl = RANK_LEVEL[n.def.rank || ''] || 1;
    const range = (6.4 + (lvl - 1) * 0.55) * visMul * (night ? 0.95 : 1);
    if (dist > range) return false;
    if (!this.hasLOS(n.x, n.y, this.px, this.py)) return false;
    if (dist <= 1.5) return true;
    // facing cone ~120° total (wide enough for a top-down tile game)
    const fx = n.dir === 'left' ? -1 : n.dir === 'right' ? 1 : 0;
    const fy = n.dir === 'up' ? -1 : n.dir === 'down' ? 1 : 0;
    const dx = this.px - n.x, dy = this.py - n.y;
    const cos = (dx * fx + dy * fy) / Math.max(0.001, Math.hypot(dx, dy));
    return cos > 0.28;
  }
  private nearestWaypoint(n: NpcEntity): TilePoint | null {
    if (!n.waypoints.length) return null;
    let best = n.waypoints[0], bd = Infinity;
    for (const w of n.waypoints) { const d = Math.hypot(w.x - n.x, w.y - n.y); if (d < bd) { bd = d; best = w; } }
    n.wpIndex = n.waypoints.indexOf(best);
    return best;
  }
  /** Moves an NPC toward a target with simple collision + wall sliding. */
  moveToward(n: NpcEntity, tx: number, ty: number, step: number): void {
    const dx = tx - n.x, dy = ty - n.y;
    const d = Math.hypot(dx, dy);
    if (d < 0.001) return;
    const nx = (dx / d) * step, ny = (dy / d) * step;
    let movedX = false, movedY = false;
    if (this.npcCanStand(n.x + nx, n.y)) { n.x += nx; movedX = true; }
    if (this.npcCanStand(n.x, n.y + ny)) { n.y += ny; movedY = true; }
    if (!movedX && !movedY) {
      // slide perpendicular
      const px = -(dy / d) * step, py = (dx / d) * step;
      if (this.npcCanStand(n.x + px, n.y + py)) { n.x += px; n.y += py; movedX = true; }
      else if (this.npcCanStand(n.x - px, n.y - py)) { n.x -= px; n.y -= py; movedX = true; }
      n.stuck += step;
    } else n.stuck = 0;
  }
  private npcCanStand(x: number, y: number): boolean {
    const r = 0.25;
    for (const [dx, dy] of [[-r, -r], [r, -r], [-r, r], [r, r]]) {
      const tx = Math.floor(x + dx), ty = Math.floor(y + dy);
      if (this.blockedTile(tx, ty)) return false;
    }
    return true;
  }

  npcGang(n: NpcEntity): GangDef | undefined { return n.def.gang ? this.data.gangs.find((g) => g.id === n.def.gang) : undefined; }
  npcMood(n: NpcEntity): string {
    if (n.state === 'chase') return 'angry';
    if (n.state === 'down') return 'sad';
    if (n.guard) {
      if (this.save.map.heat >= 60) return 'angry';
      if (this.save.rep.wachen >= 20) return 'happy';
      if (this.save.rep.wachen <= -20) return 'angry';
    } else {
      const rep = this.save.rep[n.def.faction] || 0;
      if (rep >= 25) return 'happy';
      if (rep <= -25) return 'angry';
      if (this.isNight() && n.def.mood === 'happy') return 'sad';
    }
    return n.def.mood || 'neutral';
  }
  npcGreeting(n: NpcEntity): string {
    const first = n.def.name.split(' ')[0];
    if (n.guard) {
      if (this.save.map.heat >= 60) return `Bleib stehen, ${first === 'Direktor' ? 'Häftling' : 'du'}. Du machst mir Sorgen.`;
      if (this.save.rep.wachen >= 20) return 'Ah, unser Mustergefangener. Was kann ich für dich tun?';
      if (this.save.rep.wachen <= -20) return 'Ich behalte dich im Auge. Ein falscher Schritt und du landest in Einzelhaft.';
      if (this.isNight()) return 'Es ist Nacht. Warum bist du nicht in deiner Zelle?';
      return n.def.greeting;
    }
    const rep = this.save.rep[n.def.faction] || 0;
    if (rep >= 25) return `Hey, ${first === 'Küchen' ? 'Kumpel' : 'Freund'}! Schön, dich zu sehen.`;
    if (rep <= -25) return 'Verschwinde. Mit dir will ich nichts zu tun haben.';
    if (this.isNight()) return 'Psst … die Nachtwache ist unterwegs. Red leise.';
    return n.def.greeting;
  }
  private triggerRandomEvent(): void {
    if (this.uiBlocked || this.action) return;
    const events = ['rumor', 'order', 'drop', 'food', 'quarrel', 'drill'] as const;
    const ev = events[Math.floor(Math.random() * events.length)];
    const sm = this.save.map;
    if (ev === 'rumor') {
      this.toast('🗣️ Gerücht macht die Runde: Angeblich plant jemand einen Ausbruch über den Hof.', 'info');
      this.addRep('haeftlinge', 1);
    } else if (ev === 'order') {
      if (sm.heat > 20) { sm.heat = Math.min(100, sm.heat + 4); this.toast('📢 Eine Wache ruft zur Ordnung: „Weniger reden, mehr arbeiten!“ (+4 Heat)', 'heat'); }
      else this.toast('📢 Eine Wache ruft zur Ordnung. Alles bleibt ruhig.', 'info');
    } else if (ev === 'drop') {
      const id = pickLine(['paper', 'cigs', 'coffee', 'soap', 'choco']);
      const d = this.itemDef(id);
      if (d && this.canAdd(id, 1)) { this.addItem(id, 1, d.uses); this.toast(`🎁 Ein Häftling lässt etwas fallen: ${d.name}.`, 'good'); }
    } else if (ev === 'food') {
      sm.stamina = Math.min(this.maxStamina, sm.stamina + 5);
      this.toast('🍲 Küchenduft zieht durch den Block. Du fühlst dich etwas frischer. (+5 Ausdauer)', 'good');
    } else if (ev === 'quarrel') {
      const two = this.npcs.filter((n) => !n.guard && n.state !== 'down' && !n.bubble).slice(0, 2);
      if (two.length === 2) {
        two[0].bubble = { text: pickLine(['Nimm das zurück!', 'Das ist mein Platz!', 'Halt die Klappe!']), timer: 3.2 };
        two[1].bubble = { text: pickLine(['Mach mich doch!', 'Träum weiter!', 'Warte, bis der Hof leer ist!']), timer: 3.2 };
        this.toast(`👊 Zwei Häftlinge zanken sich: ${two[0].def.name.split(' ')[0]} und ${two[1].def.name.split(' ')[0]}.`, 'info');
      }
    } else {
      sm.heat = Math.min(100, sm.heat + 3);
      for (const n of this.npcs) if (n.guard && n.state !== 'down' && n.state !== 'chase') { n.state = 'investigate'; n.investigate = { x: this.px, y: this.py, timer: 3 }; n.bubble = { text: 'Alarmübung!', timer: 2.4 }; }
      this.toast('🚨 Alarmübung! Die Wachen verteilen sich. (+3 Heat)', 'heat');
    }
    this.checkAchievements();
    this.refresh();
  }

  arrestPlayer(guard: NpcEntity): void {
    if (this.arrestCooldown > 0) return;
    this.arrestCooldown = 6;
    this.action = null;
    const sm = this.save.map;
    const lost = this.removeIllegalFromInventory();
    const moneyLost = Math.floor(this.save.money * 0.15);
    this.save.money -= moneyLost;
    this.save.map.heat = 15;
    this.crimeUntil = -1;
    this.advanceMinutes(120);
    sm.x = this.map.playerBed.x + 0.5; sm.y = this.map.playerBed.y + 1.5; sm.dir = 'down';
    if (!this.canStand(sm.x, sm.y)) { sm.x = this.map.spawn.x + 0.5; sm.y = this.map.spawn.y + 0.5; }
    sm.hp = Math.max(Math.round(this.maxHp * 0.55), Math.min(this.maxHp, sm.hp));
    sm.stamina = this.maxStamina;
    this.exhausted = false;
    this.rollcallBadTime = 0;
    for (const n of this.npcs) {
      if (!n.guard) continue;
      n.state = n.waypoints.length ? 'return' : 'idle'; n.alert = 0; n.investigate = null; n.bubble = null; n.hp = n.maxHp;
    }
    audio.sfx('arrest');
    this.addShake(0.8);
    this.hooks.flash('rgba(0,0,0,0.55)', 300);
    this.hooks.openJail({ guardName: guard.def.name, lostItems: lost, moneyLost, seconds: 4 });
    this.refresh(); this.hooks.autosave();
  }

  // ------------------------------------------------------------ shop / crafting / items
  buyItem(id: string): boolean {
    const def = this.itemDef(id);
    if (!def) return false;
    const price = this.buyPrice(def);
    if (this.save.money < price) { this.toast('Nicht genug Geld.', 'bad'); audio.sfx('fail'); return false; }
    if (!this.canAdd(id, 1)) { this.toast('Dein Inventar ist voll (12 Slots).', 'bad'); audio.sfx('fail'); return false; }
    this.save.money -= price;
    this.addItem(id, 1, def.uses);
    audio.sfx('coin');
    const premium = price > def.price ? ' (Schwarzmarkt-Aufschlag)' : '';
    this.toast(`Gekauft: ${def.name} (-${price} $)${premium}`, 'good');
    this.checkAchievements();
    this.refresh(); return true;
  }
  sellPrice(def: ItemDef): number { return def.sell ?? 0; }
  sellSlot(index: number): boolean {
    const s = this.save.inventory[index];
    if (!s) return false;
    const def = this.itemDef(s.id);
    if (!def) return false;
    const price = this.sellPrice(def);
    if (price <= 0) { this.toast(`${def.name} möchte niemand kaufen.`, 'info'); return false; }
    this.consumeSlotOne(index);
    this.addMoney(price);
    audio.sfx('coin');
    this.toast(`${def.name} verkauft: +${price} $`, 'good');
    this.refresh(); return true;
  }
  useSlot(index: number): boolean {
    const s = this.save.inventory[index];
    if (!s) return false;
    const def = this.itemDef(s.id);
    if (!def) return false;
    if (s.id === 'desk_radio') {
      this.bumpCounter('radioHeard');
      this.bumpCounter('hofParties');
      this.notifyAction('radio_distraction');
      audio.sfx('click');
      this.toast('Das Taschenradio plärrt los – Wachen werden abgelenkt!', 'good');
      this.checkAchievements();
      this.refresh(); return true;
    }
    if (def.use) {
      const est = def.use.stamina ?? 0, ehp = def.use.health ?? 0;
      const drink = ['water', 'milk', 'coffee', 'energydrink', 'pruno', 'vitamin_shot'].includes(s.id);
      this.consumeSlotOne(index);
      this.save.map.stamina = Math.max(0, Math.min(this.maxStamina, this.save.map.stamina + est));
      this.save.map.hp = Math.max(1, Math.min(this.maxHp, this.save.map.hp + ehp));
      audio.sfx(drink ? 'drink' : def.category === 'med' ? 'pray' : 'eat');
      this.pushFloat(`${est >= 0 ? '+' : ''}${est} Ausdauer`, est >= 0 ? '#ffe08a' : '#ffb3b0');
      if (ehp > 0) this.pushFloat(`+${ehp} HP`, '#8fe98a', this.px + 0.3, this.py - 0.9);
      this.toast(`${def.name} verwendet.`, 'good');
      if (s.id === 'desk_radio') this.notifyAction('radio_distraction');
      this.checkAchievements();
      this.refresh(); return true;
    }
    this.toast(def.desc, 'info');
    return false;
  }
  canCraft(recipeId: string): boolean {
    const r = this.data.recipes.find((x) => x.id === recipeId);
    if (!r) return false;
    const need = new Map<string, number>();
    for (const n of r.needs) need.set(n, (need.get(n) || 0) + 1);
    for (const [id, c] of need) if (this.countItem(id) < c) return false;
    return true;
  }
  missingForRecipe(recipeId: string): { id: string; need: number; have: number }[] {
    const r = this.data.recipes.find((x) => x.id === recipeId);
    if (!r) return [];
    const need = new Map<string, number>();
    for (const n of r.needs) need.set(n, (need.get(n) || 0) + 1);
    const out: { id: string; need: number; have: number }[] = [];
    for (const [id, c] of need) { const have = this.countItem(id); if (have < c) out.push({ id, need: c, have }); }
    return out;
  }
  craft(recipeId: string): boolean {
    const r = this.data.recipes.find((x) => x.id === recipeId);
    if (!r) return false;
    const outDef = this.itemDef(r.out);
    if (!outDef) return false;
    const missing = this.missingForRecipe(recipeId);
    if (missing.length) {
      this.toast(`Es fehlt: ${missing.map((m) => `${this.itemName(m.id)} (${m.have}/${m.need})`).join(', ')}`, 'bad');
      audio.sfx('fail'); return false;
    }
    const need = new Map<string, number>();
    for (const n of r.needs) need.set(n, (need.get(n) || 0) + 1);
    // remove ingredients
    for (const [id, c] of need) this.removeItem(id, c);
    const added = this.addItem(r.out, 1, outDef.uses);
    if (added < 1) {
      for (const [id, c] of need) this.addItem(id, c, this.itemDef(id)?.uses);
      this.toast('Dein Inventar ist voll – kein Platz für das Ergebnis.', 'bad');
      audio.sfx('fail'); return false;
    }
    if (!this.save.craftedRecipes.includes(r.id)) this.save.craftedRecipes.push(r.id);
    this.bumpCounter('craftedTotal');
    if (r.category === 'werkzeug' || outDef.category === 'tool') this.bumpCounter('craftedTools');
    if (r.category === 'waffen' || outDef.category === 'weapon') this.bumpCounter('craftedWeapons');
    if (r.category === 'medizin_essen' || outDef.category === 'food' || outDef.category === 'med') this.bumpCounter('craftedFood');
    if (r.category === 'deko' || outDef.category === 'decor') this.bumpCounter('craftedDecor');
    if (r.category === 'elektronik') this.bumpCounter('craftedElectronics');
    audio.sfx('craft');
    this.burst('spark', this.px, this.py - 0.2, 5);
    this.toast(`Hergestellt: ${outDef.name}`, 'good');
    this.notifyAction('craft');
    this.checkAchievements();
    this.refresh(); return true;
  }

  // ------------------------------------------------------------ NPC social actions
  addRep(faction: string, delta: number): void {
    if (!faction) return;
    const cur = this.save.rep[faction] || 0;
    this.save.rep[faction] = Math.max(-100, Math.min(100, cur + delta));
  }
  acceptQuest(npcId: string): boolean {
    const def = this.data.npcById.get(npcId);
    if (!def) return false;
    if (this.legacyQuestState(npcId) !== 'none') return false;
    this.save.quests[def.quest.id] = 'active';
    audio.sfx('click');
    this.toast(`Auftrag angenommen: ${def.quest.title}`, 'good');
    this.checkAchievements();
    this.refresh(); return true;
  }
  completeQuest(npcId: string): boolean {
    const def = this.data.npcById.get(npcId);
    if (!def) return false;
    if (this.legacyQuestState(npcId) !== 'active') return false;
    const q = def.quest;
    if (this.countItem(q.need.item) < q.need.count) {
      this.toast(`Du hast noch nicht genug: ${this.itemName(q.need.item)} (${this.countItem(q.need.item)}/${q.need.count})`, 'bad');
      return false;
    }
    const rw = q.reward;
    if (rw.item) {
      const rdef = this.itemDef(rw.item);
      if (!this.canAdd(rw.item, 1)) { this.toast('Inventar voll – schaffe Platz für die Belohnung.', 'bad'); audio.sfx('fail'); return false; }
      void rdef;
    }
    this.removeItem(q.need.item, q.need.count);
    this.save.quests[q.id] = 'done';
    this.bumpCounter('questsCompleted');
    if (rw.money) { this.addMoney(rw.money); this.pushFloat(`+${rw.money} $`, '#ffe08a'); }
    if (rw.rep) this.addRep(rw.rep.faction, rw.rep.value);
    if (rw.item) { const rd = this.itemDef(rw.item); this.addItem(rw.item, 1, rd?.uses); }
    audio.sfx('success');
    const rewardText = [rw.money ? `${rw.money} $` : '', rw.item ? this.itemName(rw.item) : '', rw.rep ? `+${rw.rep.value} Ruf (${this.data.factions[rw.rep.faction] || rw.rep.faction})` : ''].filter(Boolean).join(', ');
    this.toast(`Auftrag erfüllt: ${q.title}! Belohnung: ${rewardText}`, 'good');
    this.checkAchievements();
    this.refresh(); this.hooks.autosave(); return true;
  }
  bribeNpc(npcId: string): { ok: boolean; message: string } {
    const def = this.data.npcById.get(npcId);
    if (!def) return { ok: false, message: 'Unbekannt.' };
    const cost = def.bribeCost;
    if (!cost) return { ok: false, message: `${def.name.split(' ')[0]} lässt sich nicht bestechen.` };
    if (this.save.money < cost) return { ok: false, message: `Du brauchst ${cost} $ für die Bestechung.` };
    this.save.money -= cost;
    this.save.map.heat = Math.max(0, this.save.map.heat - 28);
    this.addRep('wachen', 2);
    this.bumpCounter('bribes');
    audio.sfx('coin');
    this.toast(`Bestechung geglückt: -28 Heat (-${cost} $)`, 'good');
    this.checkAchievements();
    this.refresh();
    return { ok: true, message: `Nimmt die ${cost} $ und schaut demonstrativ in eine andere Richtung. Dein Heat sinkt um 28.` };
  }
  stealFromNpc(npcId: string): { ok: boolean; message: string; item?: string } {
    const npc = this.findNpc(npcId);
    if (!npc) return { ok: false, message: 'Nicht gefunden.' };
    const def = npc.def;
    if (this.save.map.robbed[npcId] === this.save.day) return { ok: false, message: `${def.name.split(' ')[0]} hat heute nichts mehr bei sich – oder passt jetzt besser auf.` };
    const chance = Math.max(0.15, Math.min(0.9, 0.42 + this.save.stats.smarts * 0.004 + (npc.guard ? -0.16 : 0.06)));
    const watched = this.npcs.some((n) => n.guard && n !== npc && n.state !== 'down' && Math.hypot(n.x - this.px, n.y - this.py) <= 4.5 && this.hasLOS(n.x, n.y, this.px, this.py));
    if (Math.random() < chance) {
      this.save.map.robbed[npcId] = this.save.day;
      const items = def.pocket.items || [];
      let got: string | null = null;
      if (items.length && Math.random() < 0.68) {
        const id = items[Math.floor(Math.random() * items.length)];
        const d = this.itemDef(id);
        if (d && this.canAdd(id, 1)) { this.addItem(id, 1, d.uses); got = d.name; }
      }
      if (!got) {
        const range = def.pocket.money || [5, 15];
        const amount = range[0] + Math.floor(Math.random() * Math.max(1, range[1] - range[0] + 1));
        this.addMoney(amount); got = `${amount} $`;
        this.pushFloat(`+${amount} $`, '#ffe08a');
      }
      this.bumpCounter('steals');
      if (got === this.itemName('guard_cap')) this.bumpCounter('capsStolen');
      this.checkAchievements();
      if (watched) { this.save.map.heat = Math.min(100, this.save.map.heat + 12); this.crimeUntil = this.absMinutes + 30; }
      else this.save.map.heat = Math.min(100, this.save.map.heat + 3);
      // being caught stealing from a guard is risky
      if (npc.guard) { npc.alert = 1; this.startChase(npc, 'Dieb! Mein Portemonnaie!'); }
      audio.sfx('pickup');
      this.toast(`Unbemerkt geklaut: ${got}${watched ? ' (beobachtet! +12 Heat)' : ''}`, watched ? 'heat' : 'good');
      this.refresh();
      return { ok: true, message: `Du lässt ${got} unbemerkt in deiner Tasche verschwinden. ${watched ? 'Eine Wache hat es gesehen!' : 'Niemand hat etwas gemerkt.'}`, item: got };
    }
    this.addRep(def.faction, -4);
    this.save.map.heat = Math.min(100, this.save.map.heat + 10);
    this.crimeUntil = this.absMinutes + 30;
    npc.bubble = { text: 'Dieb! Finger weg!', timer: 3 };
    audio.sfx('fail');
    if (npc.guard) { npc.alert = 1; this.startChase(npc, 'Klauversuch!'); }
    this.toast('Beim Stehlen erwischt! +10 Heat, Ruf sinkt.', 'bad');
    this.refresh();
    return { ok: false, message: `${def.name.split(' ')[0]} hat deine Hand gespürt! „Dieb!“ (+10 Heat, -4 Ruf)` };
  }
  barter(npcId: string, idx: number): { ok: boolean; message: string } {
    const def = this.data.npcById.get(npcId);
    const b = def?.barters?.[idx];
    if (!def || !b) return { ok: false, message: 'Kein Tauschgeschäft.' };
    const gdef = this.itemDef(b.get);
    if (!gdef) return { ok: false, message: 'Unbekannter Gegenstand.' };
    const premium = this.statusOf(gdef) === 'illegal' ? 1 : 0;
    const cost = b.count + premium;
    if (this.countItem(b.give) < cost) return { ok: false, message: `Du brauchst ${cost}× ${this.itemName(b.give)}${premium ? ' (Schwarzmarkt-Aufschlag für illegale Ware)' : ''}.` };
    if (!this.canAdd(b.get, 1)) return { ok: false, message: 'Dein Inventar ist voll.' };
    this.removeItem(b.give, cost);
    this.addItem(b.get, 1, gdef.uses);
    this.bumpCounter('barters');
    audio.sfx('craft');
    this.toast(`Getauscht: ${cost}× ${this.itemName(b.give)} → ${gdef.name}`, 'good');
    this.notifyAction('barter');
    this.checkAchievements();
    this.refresh();
    return { ok: true, message: `${def.name.split(' ')[0]} grinst: „${b.text}“ – Tausch perfekt.` };
  }

  // ------------------------------------------------------------ cell: stash & decor
  private addToSlots(slots: (InvSlot | null)[], id: string, count: number, uses?: number): number {
    const def = this.itemDef(id);
    if (!def) return 0;
    if (def.uses !== undefined && uses === undefined && count > 0) {
      let added = 0;
      for (let i = 0; i < count; i++) {
        const idx = slots.findIndex((s) => !s);
        if (idx < 0) break;
        slots[idx] = { id, count: 1, uses: def.uses };
        added++;
      }
      return added;
    }
    let left = count, added = 0;
    for (const s of slots) { if (left <= 0) break; if (s && s.id === id && s.uses === undefined && s.count < STACK) { const take = Math.min(STACK - s.count, left); s.count += take; left -= take; added += take; } }
    while (left > 0) { const idx = slots.findIndex((s) => !s); if (idx < 0) break; const take = Math.min(STACK, left); slots[idx] = { id, count: take, ...(uses !== undefined ? { uses } : {}) }; left -= take; added += take; }
    return added;
  }
  stashPut(invIndex: number): boolean {
    const s = this.save.inventory[invIndex];
    if (!s) return false;
    const idef = this.itemDef(s.id);
    if (idef && this.statusOf(idef) === 'illegal') {
      this.toast(`${idef.name} ist zu heiß für den Schreibtisch – verstecke es in einem echten Versteck (H).`, 'bad');
      audio.sfx('fail'); return false;
    }
    const added = this.addToSlots(this.save.stash, s.id, s.count, s.uses);
    if (added <= 0) { this.toast('Das Versteck ist voll.', 'bad'); return false; }
    s.count -= added; if (s.count <= 0) this.save.inventory[invIndex] = null;
    audio.sfx('pickup');
    this.toast(`${this.itemName(s.id)} im Schreibtisch verstaut (nur legale/geduldete Ware).`, 'good');
    this.refresh(); return true;
  }
  stashTake(stashIndex: number): boolean {
    const s = this.save.stash[stashIndex];
    if (!s) return false;
    const added = this.addItem(s.id, s.count, s.uses);
    if (added <= 0) { this.toast('Dein Inventar ist voll.', 'bad'); return false; }
    s.count -= added; if (s.count <= 0) this.save.stash[stashIndex] = null;
    audio.sfx('pickup');
    this.refresh(); return true;
  }
  applyDecor(slotKey: string, invIndex: number): boolean {
    const s = this.save.inventory[invIndex];
    if (!s) return false;
    const def = this.itemDef(s.id);
    if (!def || def.decorSlot !== slotKey) { this.toast('Das passt nicht an diesen Platz.', 'info'); return false; }
    const prevId = this.save.map.decor[slotKey];
    this.consumeSlotOne(invIndex);
    if (prevId) { const pd = this.itemDef(prevId); this.addItem(prevId, 1, pd?.uses); }
    this.save.map.decor[slotKey] = s.id;
    audio.sfx('craft');
    this.burst('spark', this.map.decorSpots[slotKey]?.x + 0.5 || this.px, this.map.decorSpots[slotKey]?.y + 0.5 || this.py, 4);
    this.toast(`Zelle verschönert: ${def.name}`, 'good');
    this.refresh(); return true;
  }
  removeDecor(slotKey: string): boolean {
    const id = this.save.map.decor[slotKey];
    if (!id) return false;
    const def = this.itemDef(id);
    if (!def || !this.canAdd(id, 1)) { this.toast('Dein Inventar ist voll.', 'bad'); return false; }
    delete this.save.map.decor[slotKey];
    this.addItem(id, 1, def.uses);
    audio.sfx('pickup');
    this.toast(`${def.name} abgenommen.`, 'info');
    this.refresh(); return true;
  }
}

export function pickLine(lines: string[]): string { return lines[Math.floor(Math.random() * lines.length)]; }
export const DIRVEC = DIRV;
export { TILE };
