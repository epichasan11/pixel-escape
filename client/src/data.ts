// Loads all canonical content from /data and /assets (never hard-coded in the client).
import type {
  GameData, ItemDef, RecipeDef, ThemeDef, LootDoc, NpcDef, LoreDoc, MapsIndex, MapDef, MusicTrack,
  QuestDef, AchievementDef, GangDef,
} from './types';
import { setIconPalette } from './icons';

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`Konnte ${url} nicht laden (${res.status})`);
  return (await res.json()) as T;
}

interface CharacterPalette {
  top: string; topLight: string; topDark: string; bottom?: string; hat?: string; skin?: string; hair?: string;
}
interface PaletteThemeDoc {
  name: string;
  palette: string[];
  render: Record<string, string | number>;
  preview: { bg: string; accent: string };
}
interface PalettesDoc {
  outline: string;
  highlight: string;
  nightOverlay: { color: string; alpha: number };
  characters: { prisoner: CharacterPalette; guard: CharacterPalette; director: CharacterPalette; skinTones: string[] };
  icons: Record<string, string>;
  base: Record<string, string | number>;
  themes: Record<string, PaletteThemeDoc>;
}

function stringEntries(obj: Record<string, string | number> | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(obj || {})) if (typeof v === 'string') out[k] = v;
  return out;
}

export async function loadData(): Promise<GameData> {
  const [itemsDoc, recipesDoc, themesDoc, palettesDoc, lootDoc, npcsDoc, loreDoc, musicDoc, index, questsDoc, achievementsDoc] = await Promise.all([
    fetchJson<{ items: ItemDef[] }>('/data/items.json'),
    fetchJson<{ recipes: RecipeDef[] }>('/data/recipes.json'),
    fetchJson<{ themes: Record<string, { name: string; weather: ThemeDef['weather']; audio: ThemeDef['audio'] }> }>('/data/themes.json'),
    fetchJson<PalettesDoc>('/assets/palettes.json'),
    fetchJson<LootDoc>('/data/loot.json'),
    fetchJson<{ factions: Record<string, string>; npcs: NpcDef[]; gangs?: GangDef[] }>('/data/npcs.json'),
    fetchJson<LoreDoc>('/data/lore.json'),
    fetchJson<{ tracks: Record<string, MusicTrack> }>('/data/music.json'),
    fetchJson<MapsIndex>('/data/maps/index.json'),
    fetchJson<{ quests: QuestDef[] }>('/data/quests.json'),
    fetchJson<{ achievements: AchievementDef[] }>('/data/achievements.json'),
  ]);
  setIconPalette(palettesDoc.icons);
  const mapEntries = await Promise.all(index.order.map((id) => fetchJson<MapDef>(`/data/maps/${id}.json`)));
  const maps = new Map<string, MapDef>();
  for (const m of mapEntries) maps.set(m.id, m);
  const themes: ThemeDef[] = index.order.map((id) => {
    const meta = themesDoc.themes[id];
    const pal = palettesDoc.themes[id];
    if (!meta || !pal) throw new Error(`Theme-Daten fehlen für ${id}`);
    const chars = palettesDoc.characters;
    const night = palettesDoc.nightOverlay;
    return {
      name: meta.name,
      palette: {
        ...stringEntries(palettesDoc.base),
        ...stringEntries(pal.render),
        outline: palettesDoc.outline,
        highlight: palettesDoc.highlight,
        nightTint: night.color,
      },
      playerColors: {
        top: chars.prisoner.top, topLight: chars.prisoner.topLight, topDark: chars.prisoner.topDark,
        bottom: chars.prisoner.bottom!, skin: chars.prisoner.skin!, hair: chars.prisoner.hair!,
      },
      guardColors: { top: chars.guard.top, topLight: chars.guard.topLight, topDark: chars.guard.topDark, hat: chars.guard.hat! },
      directorColors: { top: chars.director.top, topLight: chars.director.topLight, topDark: chars.director.topDark, hat: chars.director.hat },
      outline: palettesDoc.outline,
      highlight: palettesDoc.highlight,
      nightAlpha: night.alpha,
      skinTones: chars.skinTones,
      weather: meta.weather,
      audio: meta.audio,
      preview: pal.preview,
    };
  });
  return {
    items: itemsDoc.items,
    itemById: new Map(itemsDoc.items.map((i) => [i.id, i])),
    recipes: recipesDoc.recipes,
    themes,
    loot: lootDoc,
    npcs: npcsDoc.npcs,
    npcById: new Map(npcsDoc.npcs.map((n) => [n.id, n])),
    factions: npcsDoc.factions,
    gangs: npcsDoc.gangs || [],
    quests: questsDoc.quests,
    questById: new Map(questsDoc.quests.map((q) => [q.id, q])),
    achievements: achievementsDoc.achievements,
    achievementById: new Map(achievementsDoc.achievements.map((a) => [a.id, a])),
    lore: loreDoc,
    mapsIndex: index,
    maps,
    music: musicDoc.tracks,
  };
}

/** Theme for a map id: index order matches maps index (both use the 5 map ids). */
export function themeForMap(data: GameData, mapId: string): ThemeDef {
  const idx = data.mapsIndex.order.indexOf(mapId);
  if (idx < 0) throw new Error(`Unbekannte Karte: ${mapId}`);
  return data.themes[idx];
}
export function mapMeta(data: GameData, mapId: string) {
  return data.mapsIndex.maps.find((m) => m.id === mapId);
}
