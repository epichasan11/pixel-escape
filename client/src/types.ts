// Shared data + save types for PIXEL ESCAPE.

export type Dir = 'down' | 'up' | 'left' | 'right';

export type ItemStatus = 'legal' | 'geduldet' | 'illegal';
export interface ItemDef {
  id: string; name: string; desc: string; category: string; icon?: string;
  price: number; sell?: number; contraband?: boolean; uses?: number;
  use?: { stamina?: number; health?: number };
  decorSlot?: string; decorSprite?: string; damage?: number;
  status: ItemStatus; strafe: string; versteckbar: boolean;
}

export interface RecipeDef { id: string; out: string; needs: string[]; category: string; hint?: string; }
export interface LootDoc { tables: Record<string, string[]>; trash: string[]; }

export interface NpcLook { skin: string; hair: string; top: string; topLight: string; topDark: string; bottom: string; hat?: string; tattoos?: string[]; scars?: string[]; }
export interface NpcBarter { give: string; count: number; get: string; text: string; }
export interface NpcQuest {
  id: string; title: string; desc: string; offer: string; progress: string; done: string;
  need: { item: string; count: number };
  reward: { money?: number; rep?: { faction: string; value: number }; item?: string };
}
export interface NpcDef {
  id: string; name: string; role: string; type: string; faction: string; map: string; char: string;
  gang?: string; rank?: string; mood?: string; story?: string; guard?: boolean;
  look: NpcLook; greeting: string;
  schedule: { from: string; to: string; activity: string; place: string }[];
  relations: { npc: string; text: string; kind?: string }[];
  lines: string[]; barks: string[];
  topics: { smalltalk: string[]; schedule: string[]; relations: string[]; rumor: string[] };
  bribeCost?: number; trader?: boolean; barters?: NpcBarter[];
  pocket: { money: [number, number]; items: string[] };
  quest: NpcQuest;
}

export interface GangDef { id: string; name: string; color: string; territory: string; leader: string; desc: string; }
export interface QuestStepDef { id: string; text: string; type: 'have' | 'talk' | 'visit' | 'action' | 'money' | 'escape'; target: string; count: number; }
export interface QuestRewardDef { money?: number; items?: { id: string; count: number }[]; rep?: { faction: string; value: number }[]; recipe?: string; shortcut?: string; }
export interface QuestFailDef { text: string; rep?: { faction: string; value: number }[]; heat?: number; consequence: string; }
export interface QuestChoiceDef { id: string; label: string; outcome: string; rep?: { faction: string; value: number }[]; ending?: string; }
export interface QuestDef {
  id: string; title: string; type: string; giver: string; map: string; desc: string; goal: string;
  steps: QuestStepDef[]; timeLimit: number | null; reward: QuestRewardDef; fail: QuestFailDef;
  tips: string[]; choices?: QuestChoiceDef[]; gives?: { id: string; count: number }[]; chain?: string;
}
export interface AchievementDef { id: string; title: string; desc: string; icon: string; category: string; rarity: string; metric: string; goal: number; secret?: boolean; }

export interface TilePoint { x: number; y: number; }
export interface RoomDef { id: string; name: string; x: number; y: number; w: number; h: number; type?: string; secret?: boolean; }
export interface ZoneDef { x: number; y: number; w: number; h: number; label: string; from: number; to: number; }
export interface PropDef { id: string; x: number; y: number; kind: string; loot?: string; label?: string; job?: string; lore?: string; }
export interface RouteObjDef { id: string; routeId: string; step: string; x: number; y: number; sprite: string; label: string; }
export interface RouteStep {
  id: string; type: 'have' | 'money' | 'use' | 'exit'; text: string;
  item?: string; amount?: number; obj?: string; duration?: number; tool?: string;
  noise?: number; setFlag?: string; flagTtl?: number; flag?: string;
}
export interface RouteDef { id: string; title: string; tag: string; desc: string; ending: string; steps: RouteStep[]; }
export interface ScheduleWindow { start: number; end: number; label: string; type: string; time: string; }
export interface MapDef {
  version: number; id: string; name: string; short: string; difficulty: number; theme: string;
  blurb: string; insight: string; w: number; h: number; tileLegend: Record<string, string>;
  tiles: string[]; rooms: RoomDef[]; zones: ZoneDef[]; props: PropDef[]; routeObjs: RouteObjDef[];
  routes: RouteDef[]; npcs: { npc: string; x: number; y: number; guard?: boolean }[];
  guards: { npc: string; route: TilePoint[] }[];
  spawn: TilePoint; appell: TilePoint; playerBed: TilePoint; playerDesk: TilePoint;
  cell: { x: number; y: number; w: number; h: number };
  decorSpots: Record<string, TilePoint>;
  schedule: ScheduleWindow[]; maxGuards?: number;
}

export interface WeatherDef { type: string; label: string; vision: number; weight: number; }
export interface ThemeDef {
  name: string; palette: Record<string, string>;
  playerColors: { top: string; topLight: string; topDark: string; bottom: string; skin: string; hair: string };
  guardColors: { top: string; topLight: string; topDark: string; hat: string };
  directorColors: { top: string; topLight: string; topDark: string; hat?: string };
  outline: string;
  highlight: string;
  nightAlpha: number;
  skinTones: string[];
  weather: WeatherDef[];
  audio: { tempo: number; wave: string; root: number; mood: string };
  preview: { bg: string; accent: string };
}

export interface MusicTrack { title: string; bpm: number; wave: OscillatorType; bassWave: OscillatorType; lead: string[]; bass: string[]; drums: string; }

export interface LoreEntry { id: string; map: string; text: string; station?: string; title?: string; issue?: string; headline?: string; }
export interface LoreDoc { intro: { title: string; text: string }; radio: LoreEntry[]; newspapers: LoreEntry[]; notes: LoreEntry[]; tips: string[]; }

export interface MapMeta { id: string; name: string; short: string; difficulty: number; blurb: string; insight: string; routes: number; }
export interface MapsIndex { version: number; order: string[]; maps: MapMeta[]; }

export interface GameData {
  items: ItemDef[]; itemById: Map<string, ItemDef>;
  recipes: RecipeDef[];
  themes: ThemeDef[];
  loot: LootDoc;
  npcs: NpcDef[]; npcById: Map<string, NpcDef>;
  factions: Record<string, string>;
  gangs: GangDef[];
  quests: QuestDef[]; questById: Map<string, QuestDef>;
  achievements: AchievementDef[]; achievementById: Map<string, AchievementDef>;
  lore: LoreDoc;
  mapsIndex: MapsIndex;
  maps: Map<string, MapDef>;
  music: Record<string, MusicTrack>;
}

// ---------- Save data ----------
export interface StatBlock { strength: number; speed: number; smarts: number; health: number; stamina: number; }
export interface InvSlot { id: string; count: number; uses?: number; }
export interface Marker { x: number; y: number; kind: string; color: string; }
export interface Drawing { color: string; pts: number[][] }

export interface MapSave {
  x: number; y: number; dir: Dir; hp: number; stamina: number; heat: number;
  looted: Record<string, number>; robbed: Record<string, number>;
  appellDay: number; rollDay: number; rollMissedDay: number; searchDay: number; medbayDay: number;
  workDay: number; workCountDay: number; mealDay: number; showerDay: number; askedDay: Record<string, number>;
  activeRoute: string | null;
  progress: Record<string, string[]>;
  flags: Record<string, number>;
  discovered: string[];
  visitedTiles: number[];
  escapedRoutes: string[];
  decor: Record<string, string>;
  cycles: Record<string, number>;
  hides: Record<string, (InvSlot | null)[]>;
}
export interface QuestMeta { talked?: string[]; visited?: string[]; actions?: Record<string, number>; deadline?: number; startedDay?: number; choice?: string; dayDone?: number; awaitingChoice?: boolean; }
export interface UserSettings { uiScale: number; fontSize: number; colorblind: string; keybinds: Record<string, string>; }

export interface SaveData {
  version: 1;
  mapId: string;
  stats: StatBlock;
  money: number;
  inventory: (InvSlot | null)[];
  stash: (InvSlot | null)[];
  rep: Record<string, number>;
  quests: Record<string, 'active' | 'done' | 'failed'>;
  questMeta: Record<string, QuestMeta>;
  achievements: Record<string, { unlockedAt: number }>;
  craftedRecipes: string[];
  counters: Record<string, number>;
  metNpcs: string[];
  storyChoices: Record<string, string>;
  shortcuts: string[];
  seenItems: string[];
  settings?: UserSettings;
  day: number;
  minutes: number;
  weather: string;
  weatherLeft: number;
  playSeconds: number;
  totalEscapes: number;
  escapedByMap: Record<string, string[]>;
  visitedMaps: string[];
  musicOn: boolean;
  radioIdx: number;
  radioTicker: number;
  tipIdx: number;
  tipTimer: number;
  introSeen: boolean;
  notesRead: string[];
  markers: Marker[];
  drawings: Drawing[];
  map: MapSave;
}

export interface AuthUser { id: number; username: string; }
export interface EscapeEntry { name: string; mapId: string; routeId: string; seconds: number; createdAt: number; }
