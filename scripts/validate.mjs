// Content validator: run with `npm run validate` after editing anything in /data.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
const errors = [];
const warnings = [];
const err = (m) => errors.push(m);
const warn = (m) => warnings.push(m);
const readJson = (rel) => {
  const p = join(ROOT, rel);
  if (!existsSync(p)) { err(`missing file ${rel}`); return null; }
  try { return JSON.parse(readFileSync(p, 'utf8')); } catch (e) { err(`invalid JSON ${rel}: ${e.message}`); return null; }
};

const LEGEND = { '.': 'void', g: 'grass', r: 'road', c: 'concrete', t: 'tarmac', d: 'dirt', s: 'sand', n: 'snow', i: 'ice', w: 'wood', W: 'water', b: 'brick', x: 'wall', f: 'fence', B: 'bars', D: 'door', k: 'weak', C: 'cliff', S: 'stone', M: 'metal', F: 'fliesen', G: 'gravel' };
const SOLID_TILES = new Set(['.', 'b', 'x', 'f', 'B', 'k', 'C', 'W']);
const SOLID_PROPS = new Set(['bed', 'desk', 'locker', 'work', 'shop', 'table', 'weights', 'treadmill', 'bookshelf', 'medbay', 'sink', 'shower', 'crate', 'barrel']);
const INTERACTIVE_PROPS = new Set([...SOLID_PROPS, 'appell', 'radio', 'newspaper', 'note']);
const PROP_KINDS = new Set([...INTERACTIVE_PROPS,
  'tree', 'pine', 'palm', 'cactus', 'bush', 'rock', 'lamp', 'watchtower', 'camera', 'laser', 'hoop', 'flag', 'puddle', 'clothesline', 'graffiti', 'snowman', 'route']);
const SPRITES = new Set(['hole', 'tunnel', 'fence', 'bars', 'vent', 'locker', 'truck', 'boat', 'ship', 'heli', 'gate', 'alarm', 'panel', 'guard', 'manhole', 'pipe', 'cablecar', 'anchor', 'cart', 'bell', 'valve', 'moto', 'pickup', 'snowmobile', 'console', 'cliff', 'hide']);
const SCHEDULE_TYPES = ['wake', 'meal', 'rollcall', 'work', 'yard', 'free', 'shower', 'search', 'night'];
const NOTE_RE = /^[A-G][#b]?[0-8]$/;

const itemsDoc = readJson('data/items.json');
const recipesDoc = readJson('data/recipes.json');
const themesDoc = readJson('data/themes.json');
const palettesDoc = readJson('assets/palettes.json');
const lootDoc = readJson('data/loot.json');
const npcsDoc = readJson('data/npcs.json');
const loreDoc = readJson('data/lore.json');
const mapsIndex = readJson('data/maps/index.json');
const questsDoc = readJson('data/quests.json');
const achievementsDoc = readJson('data/achievements.json');

const items = itemsDoc?.items || [];
const recipes = recipesDoc?.recipes || [];
const npcs = npcsDoc?.npcs || [];
const itemById = new Map();
for (const it of items) {
  if (!it.id || !it.name || !it.category) err(`item malformed: ${JSON.stringify(it).slice(0, 80)}`);
  if (!it.icon) err(`item ${it.id} has no icon`);
  if (itemById.has(it.id)) err(`duplicate item id ${it.id}`);
  itemById.set(it.id, it);
}
const npcById = new Map();
for (const n of npcs) { if (npcById.has(n.id)) err(`duplicate npc id ${n.id}`); npcById.set(n.id, n); }

// ---- items & recipes
if (items.length < 60) err(`too few items: ${items.length}`);
if (recipes.length < 60) err(`too few recipes: ${recipes.length} (need >= 60)`);
const recipeOut = new Set();
const RECIPE_CATEGORIES = {
  werkzeug: 10, fluchtmittel: 10, waffen: 10, verkleidung: 10, medizin_essen: 10, deko: 10, elektronik: 10,
};
const REQUIRED_RECIPE_OUTPUTS = {
  werkzeug: ['file', 'shovel', 'cutters', 'lockpick', 'crowbar'],
  fluchtmittel: ['rope', 'dummy_puppet', 'key_imprint', 'tunnel_support', 'keycard'],
  waffen: ['soap_sock', 'toothbrush_shiv', 'baton'],
  verkleidung: ['uniform', 'wig', 'idcard'],
  medizin_essen: ['bandage', 'energy_bar', 'painkillers'],
  deko: ['poster', 'rug', 'desk_lamp', 'plant'],
  elektronik: ['desk_radio', 'jammer', 'camera_blocker'],
};
const recipeCatCounts = {};
const recipeIds = new Set();
for (const r of recipes) {
  if (!r.id || !r.out || !Array.isArray(r.needs) || !r.needs.length) { err(`recipe malformed ${JSON.stringify(r).slice(0, 80)}`); continue; }
  if (recipeIds.has(r.id)) err(`duplicate recipe id ${r.id}`);
  recipeIds.add(r.id);
  if (!itemById.has(r.out)) err(`recipe ${r.id} output unknown item ${r.out}`);
  if (recipeOut.has(r.out)) warn(`recipe output ${r.out} duplicated`);
  recipeOut.add(r.out);
  for (const need of r.needs) if (!itemById.has(need)) err(`recipe ${r.id} needs unknown item ${need}`);
  if (!(r.category in RECIPE_CATEGORIES)) err(`recipe ${r.id} has unknown category '${r.category}'`);
  else recipeCatCounts[r.category] = (recipeCatCounts[r.category] || 0) + 1;
}
for (const [cat, min] of Object.entries(RECIPE_CATEGORIES)) {
  if ((recipeCatCounts[cat] || 0) < min) err(`recipe category '${cat}' has ${recipeCatCounts[cat] || 0} recipes (need >= ${min})`);
  for (const out of REQUIRED_RECIPE_OUTPUTS[cat]) {
    if (!recipes.some((r) => r.out === out && r.category === cat)) err(`recipe category '${cat}' is missing required recipe output '${out}'`);
  }
}
const itemStatusCounts = { legal: 0, geduldet: 0, illegal: 0 };
for (const it of items) {
  if (it.use) for (const k of Object.keys(it.use)) if (!['stamina', 'health'].includes(k)) err(`item ${it.id} unknown use key ${k}`);
  if (it.use && typeof it.use.stamina === 'number' && it.use.stamina < 0) err(`item ${it.id} bad stamina`);
  if (it.price < 0) err(`item ${it.id} negative price`);
  if (!['legal', 'geduldet', 'illegal'].includes(it.status)) err(`item ${it.id} bad status '${it.status}'`);
  else itemStatusCounts[it.status]++;
  if (typeof it.strafe !== 'string' || !it.strafe.length) err(`item ${it.id} missing strafe`);
  if (typeof it.versteckbar !== 'boolean') err(`item ${it.id} missing versteckbar`);
  if (it.contraband && it.status !== 'illegal') err(`item ${it.id} contraband but status ${it.status}`);
  if (it.status === 'illegal' && !it.contraband) err(`item ${it.id} illegal but not contraband`);
}
if (itemStatusCounts.legal < 40 || itemStatusCounts.geduldet < 5 || itemStatusCounts.illegal < 30) err(`item status distribution too small: ${JSON.stringify(itemStatusCounts)}`);
// ---- loot
const lootTables = lootDoc?.tables || {};
const trashDoc = lootDoc?.trash || {};
const trashTables = Array.isArray(trashDoc) ? [trashDoc] : Object.values(trashDoc);
for (const [name, arr] of [...Object.entries(lootTables), ...trashTables.map((a, i) => ['trash' + i, a])]) {
  if (!Array.isArray(arr)) { err(`loot table ${name} not array`); continue; }
  for (const id of arr) if (!itemById.has(id)) err(`loot table ${name} has unknown item ${id}`);
  if (arr.length === 0) warn(`loot table ${name} empty`);
}
if (!trashTables.length) err('loot.trash has no day tables');
// ---- themes (weather/audio metadata) + central palettes in /assets/palettes.json
const themeIds = Object.keys(themesDoc?.themes || {});
if (themeIds.length !== 5) err(`expected 5 themes, got ${themeIds.length}`);
for (const t of themeIds) {
  const th = themesDoc.themes[t];
  if (!th.name || !th.audio || !Array.isArray(th.weather) || !th.weather.length) err(`theme ${t} incomplete`);
  for (const colorKey of ['palette', 'playerColors', 'guardColors', 'directorColors', 'preview', 'outline', 'highlight', 'nightOverlay', 'base']) {
    if (colorKey in th) err(`theme ${t}: '${colorKey}' muss zentral in assets/palettes.json liegen`);
  }
}
const REQUIRED_MAP_COLORS = {
  stadt: ['#6B7280', '#A3A9B5', '#C2A25B', '#4B6B4F'],
  hochsicherheit: ['#2B3A55', '#5CC8FF', '#FF3B5C'],
  insel: ['#2F7FB5', '#8FD3F4', '#D9C48A', '#3F7D4E'],
  wueste: ['#D9A55B', '#B5652F', '#F2D08A', '#5B3A29'],
  schnee: ['#E8F1F8', '#9CC3DB', '#4A5C73', '#FFB347'],
};
if (palettesDoc) {
  const hexRe = /^#[0-9a-fA-F]{6}$/;
  const up = (s) => String(s).toUpperCase();
  if (up(palettesDoc.outline) !== '#1B1B2F') err(`palettes.json: outline must be #1B1B2F`);
  if (up(palettesDoc.highlight) !== '#F2E9D8') err(`palettes.json: highlight must be #F2E9D8`);
  const night = palettesDoc.nightOverlay || {};
  if (up(night.color) !== '#1A2250' || night.alpha !== 0.6) err(`palettes.json: nightOverlay must be #1A2250 at 0.6`);
  const chars = palettesDoc.characters || {};
  if (up(chars.prisoner?.top) !== '#E8772E') err(`palettes.json: prisoner top must be #E8772E`);
  if (up(chars.guard?.top) !== '#2E4A7D') err(`palettes.json: guard top must be #2E4A7D`);
  if (up(chars.director?.top) !== '#8C2F39') err(`palettes.json: director top must be #8C2F39`);
  for (const [role, keys] of [['prisoner', ['top', 'topLight', 'topDark', 'bottom', 'skin', 'hair']], ['guard', ['top', 'topLight', 'topDark', 'hat']], ['director', ['top', 'topLight', 'topDark', 'hat']]]) {
    for (const k of keys) if (!hexRe.test(String(chars[role]?.[k] || ''))) err(`palettes.json: characters.${role}.${k} missing or invalid`);
  }
  if (!Array.isArray(chars.skinTones) || chars.skinTones.length < 5 || chars.skinTones.some((c) => !hexRe.test(String(c)))) err('palettes.json: characters.skinTones must contain >= 5 hex colors');
  if (!palettesDoc.icons || typeof palettesDoc.icons !== 'object' || !Object.keys(palettesDoc.icons).length) err('palettes.json: icons palette missing');
  else for (const [k, v] of Object.entries(palettesDoc.icons)) if (!hexRe.test(String(v))) err(`palettes.json: icons.${k} invalid color '${v}'`);
  const paletteThemeIds = Object.keys(palettesDoc.themes || {});
  if (paletteThemeIds.length !== 5) err(`palettes.json: expected 5 themes, got ${paletteThemeIds.length}`);
  for (const t of themeIds) {
    const pt = palettesDoc.themes?.[t];
    if (!pt) { err(`palettes.json: theme ${t} missing`); continue; }
    if (!Array.isArray(pt.palette) || pt.palette.length < 16 || pt.palette.length > 24) {
      err(`palette ${t}: palette must contain 16-24 colors, got ${pt.palette?.length}`);
    } else {
      const sw = pt.palette.map(up);
      if (new Set(sw).size !== sw.length) err(`palette ${t}: duplicate colors in palette`);
      for (const c of sw) {
        if (!hexRe.test(c)) err(`palette ${t}: invalid color '${c}'`);
        if (c === '#000000' || c === '#FFFFFF') err(`palette ${t}: pure black/white is forbidden (${c})`);
      }
      for (const c of [palettesDoc.outline, palettesDoc.highlight, night.color, ...REQUIRED_MAP_COLORS[t]].map(up)) {
        if (!sw.includes(c)) err(`palette ${t}: required color ${c} missing in palette`);
      }
      if (pt.preview?.bg && !sw.includes(up(pt.preview.bg))) err(`palette ${t}: preview.bg not in palette`);
      if (pt.preview?.accent && !sw.includes(up(pt.preview.accent))) err(`palette ${t}: preview.accent not in palette`);
    }
    if (!pt.render || typeof pt.render !== 'object') { err(`palette ${t}: render mapping missing`); continue; }
    if (!pt.preview?.bg || !pt.preview?.accent) err(`palette ${t}: preview colors missing`);
    const merged = { ...(palettesDoc.base || {}), ...pt.render, outline: palettesDoc.outline, highlight: palettesDoc.highlight, nightTint: night.color, nightAlpha: night.alpha };
    for (const k of ['grass', 'concrete', 'metal', 'accent', 'lampGlow', 'nightTint', 'nightAlpha']) if (merged[k] === undefined) err(`palette ${t}: missing render key '${k}'`);
    const hexes = new Set(Object.values(merged).filter((v) => typeof v === 'string' && hexRe.test(v)).map(up));
    if (hexes.size < 16 || hexes.size > 24) err(`palette ${t}: render palette uses ${hexes.size} colors (need 16-24)`);
    for (const c of [palettesDoc.outline, palettesDoc.highlight, night.color, ...REQUIRED_MAP_COLORS[t]].map(up)) {
      if (!hexes.has(c)) err(`palette ${t}: required color ${c} missing in render palette`);
    }
    if (Array.isArray(pt.palette)) {
      const swSet = new Set(pt.palette.map(up));
      for (const c of hexes) if (!swSet.has(c)) err(`palette ${t}: render color ${c} is not part of the map palette`);
    }
    if (up(merged.nightTint) !== '#1A2250' || Number(merged.nightAlpha) !== 0.6) err(`palette ${t}: night overlay must use #1A2250 at 0.6`);
    if (Number(pt.render.nightAlpha) !== night.alpha) err(`palette ${t}: render.nightAlpha must match nightOverlay.alpha`);
    if (up(merged.lampGlow) !== '#FFB347' && up(merged.lampGlow) !== '#F2B53A') err(`palette ${t}: lampGlow must stay warm`);
  }
}
// ---- npcs
if (npcs.length < 80) err(`too few npcs: ${npcs.length} (need >= 80)`);
const npcTypes = new Set();
const npcGangs = new Set((npcsDoc.gangs || []).map((g) => g.id));
const RANKS = ['Rekrut', 'Wärter', 'Oberwärter', 'Hauptwächter', 'Direktor'];
for (const n of npcs) {
  npcTypes.add(n.type);
  if (!n.story || n.story.length < 30) err(`npc ${n.id} missing mini story`);
  if (!Array.isArray(n.look?.tattoos) || !Array.isArray(n.look?.scars)) err(`npc ${n.id} look missing tattoos/scars arrays`);
  if (n.gang && !npcGangs.has(n.gang)) err(`npc ${n.id} unknown gang ${n.gang}`);
  if (n.faction === 'wachen' && !RANKS.includes(n.rank)) err(`npc ${n.id} guard has invalid rank '${n.rank}'`);
  for (const k of ['id', 'name', 'role', 'type', 'faction', 'map', 'char', 'look', 'greeting', 'quest', 'pocket']) if (n[k] === undefined) err(`npc ${n.id} missing ${k}`);
  if (typeof n.look?.skin === 'number' && !(n.look.skin >= 0 && n.look.skin < 5)) err(`npc ${n.id} skin index out of range`);
  if (!npcsDoc.factions[n.faction]) err(`npc ${n.id} bad faction ${n.faction}`);
  if (!Array.isArray(n.lines) || n.lines.length < 20) err(`npc ${n.id} has ${n.lines?.length} lines (need 20)`);
  if (new Set(n.lines || []).size !== (n.lines || []).length) err(`npc ${n.id} duplicate lines`);
  if (!Array.isArray(n.barks) || n.barks.length < 5) err(`npc ${n.id} needs >= 5 barks`);
  if (!Array.isArray(n.schedule) || n.schedule.length < 8) err(`npc ${n.id} schedule too short`);
  for (const rel of n.relations || []) if (!npcById.has(rel.npc)) err(`npc ${n.id} relation unknown npc ${rel.npc}`);
  for (const k of ['smalltalk', 'schedule', 'relations', 'rumor']) if (!Array.isArray(n.topics?.[k]) || n.topics[k].length < 3) err(`npc ${n.id} topic ${k} needs >= 3 lines`);
  for (const b of n.barters || []) {
    if (!itemById.has(b.give)) err(`npc ${n.id} barter give unknown ${b.give}`);
    if (!itemById.has(b.get)) err(`npc ${n.id} barter get unknown ${b.get}`);
    if (!(b.count >= 1)) err(`npc ${n.id} barter bad count`);
  }
  if (n.pocket) {
    for (const id of n.pocket.items || []) if (!itemById.has(id)) err(`npc ${n.id} pocket unknown item ${id}`);
    if (!Array.isArray(n.pocket.money) || n.pocket.money.length !== 2) err(`npc ${n.id} pocket money malformed`);
  }
  const q = n.quest;
  if (!q || !q.id || !q.title || !q.desc || !q.offer || !q.progress || !q.done) err(`npc ${n.id} quest incomplete`);
  else {
    if (!itemById.has(q.need?.item)) err(`npc ${n.id} quest needs unknown item ${q.need?.item}`);
    if (!(q.need?.count >= 1)) err(`npc ${n.id} quest bad count`);
    if (q.reward?.item && !itemById.has(q.reward.item)) err(`npc ${n.id} quest reward unknown item ${q.reward.item}`);
    if (q.reward?.rep && !npcsDoc.factions[q.reward.rep.faction]) err(`npc ${n.id} quest reward bad faction`);
  }
  if (n.bribeCost !== undefined && !(n.bribeCost > 0)) err(`npc ${n.id} bad bribeCost`);
}
if (npcTypes.size < 30) err(`too few npc types: ${npcTypes.size} (need >= 30)`);
const prisonerCount = npcs.filter((n) => n.faction === 'haeftlinge' || n.faction === 'banden').length;
const guardCount = npcs.filter((n) => n.faction === 'wachen').length;
if (prisonerCount < 45) err(`too few prisoners: ${prisonerCount} (need >= 45)`);
if (guardCount < 25) err(`too few guards: ${guardCount} (need >= 25)`);
for (const mapId of ['stadt', 'hochsicherheit', 'insel', 'wueste', 'schnee']) {
  const c = npcs.filter((n) => n.map === mapId).length;
  if (c < 20 || c > 25) err(`map ${mapId} has ${c} named npcs (need 20-25)`);
}
if ((npcsDoc.gangs || []).length < 3) err('need 3 gangs');
for (const g of npcsDoc.gangs || []) {
  if (!g.id || !g.name || !g.color || !g.territory || !g.leader) err(`gang malformed ${JSON.stringify(g).slice(0, 60)}`);
  if (!npcById.has(g.leader)) err(`gang ${g.id} leader ${g.leader} unknown`);
}
for (const rank of RANKS) if (!npcs.some((n) => n.rank === rank)) err(`no npc with rank ${rank}`);

// ---- quests
const quests = questsDoc?.quests || [];
if (quests.length < 150) err(`too few quests: ${quests.length} (need >= 150)`);
const QUEST_TYPES = ['hauptquest', 'nebenquest', 'bandenauftrag', 'wachenauftrag', 'tagesauftrag', 'versteckt', 'kette'];
const STEP_TYPES = ['have', 'talk', 'visit', 'action', 'money', 'escape'];
const ACTIONS = ['work', 'train', 'craft', 'meal', 'shower', 'appell', 'search', 'barter', 'radio_distraction', 'ko_ede_unseen'];
const questIds = new Set();
const questTypeCounts = {};
const mapRooms = new Map();
const mapRoutes = new Map();
for (const entry of mapsIndex?.maps || []) {
  const m = readJson(`data/maps/${entry.id}.json`);
  if (m) { mapRooms.set(m.id, new Set(m.rooms.map((r) => r.id))); mapRoutes.set(m.id, new Set(m.routes.map((r) => r.id))); }
}
for (const q of quests) {
  if (!q.id || questIds.has(q.id)) err(`quest bad/duplicate id ${q.id}`);
  questIds.add(q.id);
  if (!QUEST_TYPES.includes(q.type)) err(`quest ${q.id} bad type ${q.type}`);
  else questTypeCounts[q.type] = (questTypeCounts[q.type] || 0) + 1;
  for (const k of ['title', 'giver', 'map', 'desc', 'goal']) if (!q[k]) err(`quest ${q.id} missing ${k}`);
  const giver = npcById.get(q.giver);
  if (!giver) err(`quest ${q.id} unknown giver ${q.giver}`);
  else if (giver.map !== q.map) err(`quest ${q.id} giver ${q.giver} belongs to ${giver.map}, not ${q.map}`);
  if (!mapRooms.has(q.map)) err(`quest ${q.id} unknown map ${q.map}`);
  if (!Array.isArray(q.steps) || !q.steps.length) err(`quest ${q.id} has no steps`);
  for (const s of q.steps || []) {
    if (!s.id || !s.text) err(`quest ${q.id} step malformed`);
    if (!STEP_TYPES.includes(s.type)) err(`quest ${q.id} step ${s.id} bad type ${s.type}`);
    if (!(s.count >= 1)) err(`quest ${q.id} step ${s.id} bad count`);
    if (s.type === 'have' && !itemById.has(s.target)) err(`quest ${q.id} step ${s.id} unknown item ${s.target}`);
    if (s.type === 'talk' && !npcById.has(s.target)) err(`quest ${q.id} step ${s.id} unknown npc ${s.target}`);
    if (s.type === 'visit' && !mapRooms.get(q.map)?.has(s.target)) err(`quest ${q.id} step ${s.id} unknown room ${s.target} on ${q.map}`);
    if (s.type === 'escape' && !mapRoutes.get(q.map)?.has(s.target)) err(`quest ${q.id} step ${s.id} unknown route ${s.target} on ${q.map}`);
    if (s.type === 'action' && !ACTIONS.includes(s.target)) err(`quest ${q.id} step ${s.id} unknown action ${s.target}`);
  }
  if (!q.reward || typeof q.reward !== 'object') err(`quest ${q.id} missing reward`);
  else {
    for (const it of q.reward.items || []) if (!itemById.has(it.id)) err(`quest ${q.id} reward unknown item ${it.id}`);
    for (const r of q.reward.rep || []) if (!npcsDoc.factions[r.faction] && !npcGangs.has(r.faction)) err(`quest ${q.id} reward unknown faction ${r.faction}`);
    if (q.reward.recipe && !recipeIds.has(q.reward.recipe)) err(`quest ${q.id} reward unknown recipe ${q.reward.recipe}`);
  }
  if (!q.fail || !q.fail.text || !q.fail.consequence) err(`quest ${q.id} missing fail consequences`);
  else {
    for (const r of q.fail.rep || []) if (!npcsDoc.factions[r.faction] && !npcGangs.has(r.faction)) err(`quest ${q.id} fail unknown faction ${r.faction}`);
  }
  if (!Array.isArray(q.tips) || !q.tips.length) err(`quest ${q.id} missing tips`);
  if (q.timeLimit !== null && q.timeLimit !== undefined && !(q.timeLimit > 0)) err(`quest ${q.id} bad timeLimit`);
  for (const g of q.gives || []) if (!itemById.has(g.id)) err(`quest ${q.id} gives unknown item ${g.id}`);
  for (const c of q.choices || []) {
    if (!c.id || !c.label || !c.outcome) err(`quest ${q.id} choice malformed`);
    for (const r of c.rep || []) if (!npcsDoc.factions[r.faction] && !npcGangs.has(r.faction)) err(`quest ${q.id} choice unknown faction ${r.faction}`);
  }
}
for (const t of QUEST_TYPES) if (!questTypeCounts[t]) err(`no quests of type ${t}`);
for (const id of ['special_zigaretten_kurt', 'special_spitzel_ede', 'special_paket_nadel', 'special_radio_moe', 'special_otto_schluessel', 'special_sven_muetze', 'special_aufstand', 'special_korruption']) {
  if (!questIds.has(id)) err(`required example quest ${id} missing`);
}
if (quests.filter((q) => q.choices?.length).length < 10) err('need >= 10 quests with choices');

// ---- achievements
const achievements = achievementsDoc?.achievements || [];
if (achievements.length < 60) err(`too few achievements: ${achievements.length} (need >= 60)`);
const achIds = new Set();
const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
for (const a of achievements) {
  if (!a.id || achIds.has(a.id)) err(`achievement bad/duplicate id ${a.id}`);
  achIds.add(a.id);
  for (const k of ['title', 'desc', 'icon', 'category', 'rarity', 'metric']) if (!a[k]) err(`achievement ${a.id} missing ${k}`);
  if (!(a.goal >= 1)) err(`achievement ${a.id} bad goal`);
  if (!RARITIES.includes(a.rarity)) err(`achievement ${a.id} bad rarity ${a.rarity}`);
}
for (const cat of ['Flucht', 'Gefängnisalltag', 'Crafting', 'Soziales', 'Humor & Geheim']) if (!achievements.some((a) => a.category === cat)) err(`no achievements in category ${cat}`);
const totalRooms = (mapsIndex?.maps || []).reduce((sum, e) => {
  const m = readJson(`data/maps/${e.id}.json`);
  return sum + (m?.rooms?.length || 0);
}, 0);
const metricCaps = {
  uniqueRecipes: recipes.length,
  metNpcs: npcs.length,
  roomsDiscovered: totalRooms,
  'counters.craftedFood': recipes.filter((r) => r.category === 'medizin_essen').length,
  'counters.craftedElectronics': recipes.filter((r) => r.category === 'elektronik').length,
  uniqueEscapeSeen: recipes.filter((r) => r.category === 'fluchtmittel').length,
};
for (const a of achievements) {
  const cap = metricCaps[a.metric];
  if (cap !== undefined && a.goal > cap) err(`achievement ${a.id} goal ${a.goal} exceeds obtainable maximum ${cap} for ${a.metric}`);
}
if (!npcs.some((n) => n.faction === 'wachen' && (n.pocket?.items || []).includes('guard_cap'))) err('no guard carries guard_cap in pocket (Mützendieb achievement unobtainable)');

// ---- icons (>= 200 own pixel icons)
const iconsSrc = readFileSync(join(ROOT, 'client/src/icons.ts'), 'utf8');
const iconsExtraSrc = readFileSync(join(ROOT, 'client/src/icons-extra.ts'), 'utf8');
const iconNames = new Set();
for (const m of iconsSrc.matchAll(/case '([a-z0-9_]+)':/g)) iconNames.add(m[1]);
for (const m of iconsExtraSrc.matchAll(/case '([a-z0-9_]+)':/g)) iconNames.add(m[1]);
if (iconNames.size < 200) err(`too few pixel icons: ${iconNames.size} (need >= 200)`);
for (const a of achievements) if (!iconNames.has(a.icon)) err(`achievement ${a.id} icon '${a.icon}' not drawn`);
for (const it of items) if (it.icon && !iconNames.has(it.icon) && !['material', 'food', 'gift', 'tool', 'weapon', 'key', 'med', 'decor'].includes(it.icon)) warn(`item ${it.id} icon '${it.icon}' uses fallback`);

// ---- lore
const lore = loreDoc || {};
for (const key of ['radio', 'newspapers', 'notes', 'tips']) {
  if (!Array.isArray(lore[key])) err(`lore.${key} missing`);
}
if ((lore.radio || []).length < 20) err(`need >= 20 radio lines, got ${lore.radio?.length}`);
if ((lore.newspapers || []).length < 5) err(`need >= 5 newspapers`);
if ((lore.notes || []).length < 15) err(`need >= 15 notes`);
if ((lore.tips || []).length < 20) err(`need >= 20 tips`);
for (const key of ['radio', 'newspapers', 'notes']) {
  const ids = new Set();
  for (const e of lore[key] || []) {
    if (!e.id || !e.text || !e.map) err(`lore.${key} entry malformed ${JSON.stringify(e).slice(0, 60)}`);
    if (ids.has(e.id)) err(`lore.${key} duplicate id ${e.id}`);
    ids.add(e.id);
    if (!['stadt', 'hochsicherheit', 'insel', 'wueste', 'schnee'].includes(e.map)) err(`lore.${key} ${e.id} bad map ${e.map}`);
  }
}
const noteIds = new Set((lore.notes || []).map((x) => x.id));
const newspaperIds = new Set((lore.newspapers || []).map((x) => x.id));
// ---- chiptune tracks (one per map)
const musicDoc = readJson('data/music.json');
const tracks = musicDoc?.tracks || {};
for (const t of themeIds) {
  const tr = tracks[t];
  if (!tr) { err(`music.json: no track for ${t}`); continue; }
  for (const k of ['lead', 'bass']) {
    if (!Array.isArray(tr[k]) || tr[k].length !== 32) err(`music ${t}: ${k} needs 32 steps`);
    else for (const n of tr[k]) if (n !== '.' && !NOTE_RE.test(n)) err(`music ${t}: bad note '${n}' in ${k}`);
  }
  if (typeof tr.drums !== 'string' || tr.drums.length !== 32 || /[^ksh.]/.test(tr.drums)) err(`music ${t}: drums must be 32 chars of k/s/h/.`);
  if (!(tr.bpm >= 50 && tr.bpm <= 200)) err(`music ${t}: bad bpm`);
  if (!tr.title) err(`music ${t}: missing title`);
}

// ---- maps
const maps = [];
if (!mapsIndex || !Array.isArray(mapsIndex.maps)) err('data/maps/index.json malformed');
else {
  if (mapsIndex.maps.length < 5) err(`need 5 maps, index has ${mapsIndex.maps.length}`);
  for (const entry of mapsIndex.maps) {
    const m = readJson(`data/maps/${entry.id}.json`);
    if (m) maps.push(m);
  }
}
const obtainableBase = new Set();
for (const it of items) if (it.price > 0) obtainableBase.add(it.id);
for (const arr of [...Object.values(lootTables), ...trashTables]) for (const id of arr || []) obtainableBase.add(id);
for (const n of npcs) {
  for (const id of n.pocket?.items || []) obtainableBase.add(id);
  if (n.quest?.reward?.item) obtainableBase.add(n.quest.reward.item);
}
const obtainable = new Set(obtainableBase);
let changed = true;
while (changed) {
  changed = false;
  for (const r of recipes) {
    if (!obtainable.has(r.out) && r.needs.every((n) => obtainable.has(n))) { obtainable.add(r.out); changed = true; }
  }
  for (const n of npcs) for (const b of n.barters || []) {
    if (!obtainable.has(b.get) && obtainable.has(b.give)) { obtainable.add(b.get); changed = true; }
  }
}
for (const it of items) if (!obtainable.has(it.id)) err(`item ${it.id} is not obtainable (no shop, loot, quest, barter or recipe)`);

// Room coverage hints for minimap discovery
for (const m of maps) {
  const id = m.id;
  const W = m.w, H = m.h;
  if (!themeIds.includes(m.theme)) err(`${id}: unknown theme ${m.theme}`);
  if (!Array.isArray(m.tiles) || m.tiles.length !== H || m.tiles.some((r) => r.length !== W)) { err(`${id}: tile grid must be ${W}x${H}`); continue; }
  const chAt = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? '.' : m.tiles[y][x]);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!(m.tiles[y][x] in LEGEND)) err(`${id}: bad tile char '${m.tiles[y][x]}' at ${x},${y}`);
  const propAt = (x, y) => m.props.find((p) => p.x === x && p.y === y);
  const robjAt = (x, y) => m.routeObjs.find((o) => o.x === x && o.y === y);
  const npcAt = (x, y) => m.npcs.find((n) => n.x === x && n.y === y);
  const blocked = (x, y) => SOLID_TILES.has(chAt(x, y)) || !!propAt(x, y) && SOLID_PROPS.has(propAt(x, y).kind);
  const reach = new Set();
  if (blocked(m.spawn.x, m.spawn.y)) err(`${id}: spawn blocked`);
  const q = [[m.spawn.x, m.spawn.y]];
  reach.add(`${m.spawn.x},${m.spawn.y}`);
  while (q.length) {
    const [x, y] = q.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k = `${nx},${ny}`;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || reach.has(k) || blocked(nx, ny)) continue;
      reach.add(k); q.push([nx, ny]);
    }
  }
  const R = (x, y) => reach.has(`${x},${y}`);
  const near = (x, y) => R(x, y) || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => R(x + dx, y + dy));
  // spawn/rooms
  if (!m.rooms.some((r) => m.spawn.x >= r.x && m.spawn.x < r.x + r.w && m.spawn.y >= r.y && m.spawn.y < r.y + r.h)) err(`${id}: spawn not inside any room`);
  for (const r of m.rooms) {
    if (r.x < 0 || r.y < 0 || r.x + r.w > W || r.y + r.h > H) err(`${id}: room ${r.id} out of bounds`);
    if (!r.id || !r.name) err(`${id}: room missing id/name`);
  }
  // props
  const propIds = new Set(); const propKinds = {};
  for (const p of m.props) {
    propKinds[p.kind] = (propKinds[p.kind] || 0) + 1;
    if (!PROP_KINDS.has(p.kind)) err(`${id}: prop ${p.id} unknown kind ${p.kind}`);
    if (!p.id) err(`${id}: prop without id at ${p.x},${p.y}`);
    if (propIds.has(p.id)) err(`${id}: duplicate prop id ${p.id}`);
    propIds.add(p.id);
    if (p.x < 0 || p.y < 0 || p.x >= W || p.y >= H) { err(`${id}: prop ${p.id} out of bounds`); continue; }
    const ch = chAt(p.x, p.y);
    if (ch === '.' || ch === 'W') err(`${id}: prop ${p.kind} ${p.id} on water/void at ${p.x},${p.y}`);
    if (ch === 'D') err(`${id}: prop ${p.kind} ${p.id} on a door tile at ${p.x},${p.y}`);
    if (SOLID_PROPS.has(p.kind)) { if (!near(p.x, p.y)) err(`${id}: solid prop ${p.kind} ${p.id} at ${p.x},${p.y} unreachable`); if (R(p.x, p.y)) err(`${id}: solid prop ${p.kind} ${p.id} sits on a reachable tile`); }
    else if (INTERACTIVE_PROPS.has(p.kind)) { if (!R(p.x, p.y)) err(`${id}: prop ${p.kind} ${p.id} at ${p.x},${p.y} not reachable`); }
    if (propAt(p.x, p.y) !== p) { /* overlap handled below */ }
    if (p.lore) {
      const list = p.kind === 'note' ? noteIds : p.kind === 'newspaper' ? newspaperIds : new Set();
      if (!list.has(p.lore)) err(`${id}: prop ${p.id} lore '${p.lore}' not found for kind ${p.kind}`);
    }
    if (p.kind === 'work' && !p.job) warn(`${id}: work prop ${p.id} has no job label`);
  }
  const seen = new Set();
  for (const p of m.props) { const k = p.x + ',' + p.y; if (seen.has(k)) err(`${id}: two props overlap at ${k}`); seen.add(k); }
  // npc & guard
  for (const g of m.guards) {
    for (const w of g.route) {
      if (blocked(w.x, w.y)) err(`${id}: guard ${g.npc} waypoint blocked at ${w.x},${w.y}`);
      else if (!R(w.x, w.y)) err(`${id}: guard ${g.npc} waypoint unreachable at ${w.x},${w.y}`);
    }
  }
  for (const e of m.npcs) {
    const np = npcById.get(e.npc);
    if (!np) { err(`${id}: placed npc ${e.npc} unknown`); continue; }
    if (np.map !== id) err(`${id}: npc ${e.npc} belongs to ${np.map}`);
    if (blocked(e.x, e.y)) err(`${id}: npc ${e.npc} blocked at ${e.x},${e.y}`);
    if (!R(e.x, e.y)) err(`${id}: npc ${e.npc} unreachable at ${e.x},${e.y}`);
    if (robjAt(e.x, e.y)) err(`${id}: npc ${e.npc} overlaps route object`);
    if (npcAt(e.x, e.y) !== e) err(`${id}: two npcs at ${e.x},${e.y}`);
  }
  for (const g of m.guards) {
    const np = npcById.get(g.npc);
    if (!np) err(`${id}: guard npc ${g.npc} unknown`);
    else if (np.map !== id) err(`${id}: guard ${g.npc} belongs to ${np.map}`);
    if (!g.route || g.route.length < 2) err(`${id}: guard ${g.npc} needs >= 2 waypoints`);
  }
  const placedNpcIds = new Set(m.npcs.map((e) => e.npc));
  const guardIds = new Set(m.guards.map((g) => g.npc));
  for (const np of npcs.filter((n) => n.map === id)) {
    if (!placedNpcIds.has(np.id) && !guardIds.has(np.id)) err(`${id}: npc ${np.id} from npcs.json is not placed on the map`);
  }
  // schedule
  const cover = new Array(1440).fill(false);
  for (const w of m.schedule) {
    if (!(w.start >= 0 && w.start < 1440 && w.end >= 0 && w.end < 1440)) err(`${id}: bad schedule window ${w.start}-${w.end}`);
    if (w.start < w.end) for (let i = w.start; i < w.end; i++) cover[i] = true;
    else { for (let i = w.start; i < 1440; i++) cover[i] = true; for (let i = 0; i < w.end; i++) cover[i] = true; }
    if (!w.label || !SCHEDULE_TYPES.includes(w.type)) err(`${id}: schedule type ${w.type} invalid`);
  }
  if (cover.some((v) => !v)) err(`${id}: schedule does not cover the whole day`);
  for (const t of SCHEDULE_TYPES) if (!m.schedule.some((w) => w.type === t)) err(`${id}: schedule has no '${t}' window`);
  for (const [k, p] of Object.entries(m.decorSpots || {})) {
    if (chAt(p.x, p.y) === '.' || chAt(p.x, p.y) === 'W') err(`${id}: decor spot ${k} on void/water`);
    if (Math.abs(p.x - m.spawn.x) > 8 || Math.abs(p.y - m.spawn.y) > 8) err(`${id}: decor spot ${k} not near cell`);
  }
  for (const k of ['poster', 'flag', 'rug', 'plant', 'desk']) if (!m.decorSpots?.[k]) err(`${id}: decorSpots.${k} missing`);
  for (const k of ['spawn', 'appell', 'playerBed', 'playerDesk', 'cell']) if (!m[k]) err(`${id}: missing ${k}`);
  if (m.appell && (blocked(m.appell.x, m.appell.y) || !R(m.appell.x, m.appell.y))) err(`${id}: appell tile invalid`);
  if (m.props.filter((p) => p.kind === 'appell').length !== 1) err(`${id}: needs exactly one appell prop`);
  // route objects & routes
  const objIds = new Set();
  for (const o of m.routeObjs) {
    if (objIds.has(o.id)) err(`${id}: duplicate routeObj id ${o.id}`);
    objIds.add(o.id);
    if (!SPRITES.has(o.sprite)) err(`${id}: routeObj ${o.id} unknown sprite ${o.sprite}`);
    if (o.x < 0 || o.y < 0 || o.x >= W || o.y >= H) { err(`${id}: routeObj ${o.id} out of bounds`); continue; }
    if (blocked(o.x, o.y)) err(`${id}: routeObj ${o.id} blocked at ${o.x},${o.y}`);
    if (!R(o.x, o.y)) err(`${id}: routeObj ${o.id} at ${o.x},${o.y} not reachable`);
    if (propAt(o.x, o.y)) err(`${id}: routeObj ${o.id} overlaps prop ${propAt(o.x, o.y).id} at ${o.x},${o.y}`);
    if (chAt(o.x, o.y) === 'W' || chAt(o.x, o.y) === '.') err(`${id}: routeObj ${o.id} on water/void`);
  }
  const seenObj = new Set();
  for (const o of m.routeObjs) { const k = o.x + ',' + o.y; if (seenObj.has(k)) err(`${id}: two route objects at ${k}`); seenObj.add(k); }
  if (m.routes.length < 8) err(`${id}: only ${m.routes.length} escape routes (need >= 8)`);
  const routeIds = new Set();
  const toolUse = { have: 0, money: 0, use: 0, exit: 0 };
  for (const r of m.routes) {
    if (routeIds.has(r.id)) err(`${id}: duplicate route id ${r.id}`);
    routeIds.add(r.id);
    if (!r.title || !r.desc || !r.ending || !r.tag) err(`${id}: route ${r.id} missing title/desc/ending/tag`);
    if (!Array.isArray(r.steps) || r.steps.length < 3) { err(`${id}: route ${r.id} needs >= 3 steps`); continue; }
    const stepIds = new Set(); let exits = 0; const flagsSet = new Set(); const flagsUsed = [];
    m.routeObjs.filter((o) => o.routeId === r.id).forEach((o) => { if (!r.steps.some((s) => s.id === o.step)) err(`${id}: routeObj ${o.id} step ${o.step} not in route ${r.id}`); });
    for (const s of r.steps) {
      if (!s.id || stepIds.has(s.id)) err(`${id}: route ${r.id} bad/duplicate step id ${s.id}`);
      stepIds.add(s.id);
      if (!s.text) err(`${id}: route ${r.id} step ${s.id} missing text`);
      if (!['have', 'money', 'use', 'exit'].includes(s.type)) { err(`${id}: route ${r.id} step ${s.id} bad type ${s.type}`); continue; }
      toolUse[s.type]++;
      if (s.type === 'have') {
        if (!itemById.has(s.item)) err(`${id}: route ${r.id} step ${s.id} unknown item ${s.item}`);
        if (!obtainable.has(s.item)) err(`${id}: route ${r.id} step ${s.id} item ${s.item} is unobtainable`);
      }
      if (s.type === 'money' && !(s.amount > 0)) err(`${id}: route ${r.id} step ${s.id} bad money`);
      if (s.type === 'use' || s.type === 'exit') {
        const o = m.routeObjs.find((x) => x.id === s.obj);
        if (!o) err(`${id}: route ${r.id} step ${s.id} references missing routeObj ${s.obj}`);
        else if (o.routeId !== r.id || o.step !== s.id) err(`${id}: route ${r.id} step ${s.id} obj ${o.id} has routeId=${o.routeId} step=${o.step}`);
        if (!(s.duration > 0)) err(`${id}: route ${r.id} step ${s.id} needs positive duration`);
        if (s.type === 'exit' && o && !R(o.x, o.y)) err(`${id}: route ${r.id} exit obj not reachable`);
      }
      if (s.type === 'exit') exits++;
      if (s.tool) {
        if (!itemById.has(s.tool)) err(`${id}: route ${r.id} step ${s.id} unknown tool ${s.tool}`);
        if (!r.steps.some((x) => x.type === 'have' && x.item === s.tool)) err(`${id}: route ${r.id} tool ${s.tool} is not a have-step`);
      }
      if (s.setFlag) flagsSet.add(s.setFlag);
      if (s.flag) flagsUsed.push({ flag: s.flag, step: s.id });
    }
    if (exits !== 1) err(`${id}: route ${r.id} must have exactly one exit step`);
    const last = r.steps[r.steps.length - 1];
    if (last.type !== 'exit') err(`${id}: route ${r.id} last step is not an exit`);
    // Inventory feasibility: tool-like items occupy one slot each, other have-items stack.
    const haveCounts = {};
    for (const s of r.steps) if (s.type === 'have') haveCounts[s.item] = (haveCounts[s.item] || 0) + 1;
    const slotsNeeded = Object.entries(haveCounts).reduce((a, [it, c]) => a + (itemById.get(it)?.uses !== undefined ? c : 1), 0);
    if (slotsNeeded > 12) err(`${id}: route ${r.id} needs ${slotsNeeded} inventory slots (max 12)`);
    // Tool durability: total uses per tool must fit into the item's uses.
    const toolUses = {};
    for (const s of r.steps) if (s.tool) toolUses[s.tool] = (toolUses[s.tool] || 0) + 1;
    for (const [tool, uses] of Object.entries(toolUses)) {
      const def = itemById.get(tool);
      if (def?.uses !== undefined && uses > def.uses) err(`${id}: route ${r.id} uses ${tool} ${uses}x but it only has ${def.uses} uses`);
    }
    // Distraction windows must outlast all remaining action steps (1 real second = 4 game minutes).
    for (const s of r.steps) {
      if (!s.setFlag) continue;
      if (!(s.flagTtl > 0)) err(`${id}: route ${r.id} step ${s.id} setFlag needs flagTtl`);
      const setIdx = r.steps.indexOf(s);
      const remainingGameMinutes = r.steps.slice(setIdx + 1).reduce((a, x) => a + (x.duration || 0) * 4, 0);
      if (s.flagTtl <= remainingGameMinutes + 4) err(`${id}: route ${r.id} flag ${s.setFlag} TTL ${s.flagTtl} too short for ${remainingGameMinutes} game minutes of remaining actions`);
    }
    for (const f of flagsUsed) {
      if (!flagsSet.has(f.flag)) err(`${id}: route ${r.id} step ${f.step} uses flag ${f.flag} never set`);
      const setStep = r.steps.find((x) => x.setFlag === f.flag);
      if (r.steps.indexOf(setStep) > r.steps.findIndex((x) => x.id === f.step)) err(`${id}: route ${r.id} step ${f.step} uses flag before it is set`);
    }
    if (r.steps.some((s) => s.type === 'have' || s.type === 'money') && r.steps.filter((s) => ['use', 'exit'].includes(s.type)).length < 1) err(`${id}: route ${r.id} has prep steps but no action`);
    // prep steps after first action are suspicious
    const firstAction = r.steps.findIndex((s) => s.type === 'use' || s.type === 'exit');
    for (let i = firstAction + 1; i < r.steps.length; i++) {
      if (r.steps[i].type === 'have' || r.steps[i].type === 'money') warn(`${id}: route ${r.id} step ${r.steps[i].id} (${r.steps[i].type}) comes after an action step`);
    }
  }
  for (const o of m.routeObjs) {
    const r = m.routes.find((x) => x.id === o.routeId);
    if (!r || !r.steps.some((s) => s.id === o.step)) err(`${id}: routeObj ${o.id} is not used by any route step`);
  }
  // required systems per map
  if (!m.props.some((p) => p.kind === 'work')) err(`${id}: no work prop`);
  if (m.props.filter((p) => p.kind === 'table').length < 2) warn(`${id}: few tables`);
  if (!m.props.some((p) => p.kind === 'bed' && (p.x !== m.playerBed.x || p.y !== m.playerBed.y))) err(`${id}: no second bed for sleeping`);
  if (!m.props.some((p) => p.kind === 'shower')) err(`${id}: no shower`);
  if (!m.props.some((p) => p.kind === 'radio')) err(`${id}: no radio`);
  if (!m.props.some((p) => p.kind === 'shop')) err(`${id}: no shop`);
  if (!m.props.some((p) => p.kind === 'weights')) err(`${id}: no weights`);
  const placedNames = new Set(m.npcs.map((e) => e.npc));
  const totalPlaced = placedNames.size + m.guards.length;
  if (totalPlaced < 20 || totalPlaced > 25) err(`${id}: expected 20-25 npcs+guards placed, got ${totalPlaced}`);
  const stationaryGuards = m.npcs.filter((e) => e.guard);
  if (stationaryGuards.length < 4) err(`${id}: expected >= 4 stationary guards in map.npcs, got ${stationaryGuards.length}`);
  for (const e of stationaryGuards) {
    const np = npcById.get(e.npc);
    if (!np || np.faction !== 'wachen') err(`${id}: stationary guard ${e.npc} is not a guard npc`);
  }
  if (!m.tileLegend?.F) err(`${id}: tileLegend.F missing`);
  const notesOnMap = m.props.filter((p) => p.kind === 'note').map((p) => p.lore);
  for (const nid of noteIds) if (lore.notes.find((n) => n.id === nid).map === id && !notesOnMap.includes(nid)) err(`${id}: note ${nid} is not placed as a prop`);
  console.log(`✓ ${id}: ${W}x${H}, ${m.props.length} props, ${m.routes.length} routes, ${m.routeObjs.length} route objs, ${m.npcs.length + m.guards.length} NPCs/Wachen, ${reach.size} reachable tiles`);
}

// ---- summary
console.log('\n=== PIXEL ESCAPE content summary ===');
console.log(`items: ${items.length} (legal=${itemStatusCounts.legal}, geduldet=${itemStatusCounts.geduldet}, illegal=${itemStatusCounts.illegal}), recipes: ${recipes.length}, npcs: ${npcs.length}, maps: ${maps.length}`);
console.log(`quests: ${quests.length} (${Object.entries(questTypeCounts).map(([t, n]) => `${t}=${n}`).join(', ')}), achievements: ${achievements.length}, pixel icons: ${iconNames.size}`);
console.log(`recipe categories: ${Object.entries(recipeCatCounts).map(([c, n]) => `${c}=${n}`).join(', ')}`);
console.log(`palettes: assets/palettes.json (${Object.keys(palettesDoc?.themes || {}).length} themes, night #1A2250 @ 60 %)`);
console.log(`npcs per map: ${['stadt', 'hochsicherheit', 'insel', 'wueste', 'schnee'].map((m) => `${m}=${npcs.filter((n) => n.map === m).length}`).join(', ')}`);
console.log(`npc lines total: ${npcs.reduce((a, n) => a + n.lines.length, 0)}`);
console.log(`routes total: ${maps.reduce((a, m) => a + m.routes.length, 0)}`);
console.log(`prop kinds: ${[...new Set(maps.flatMap((m) => m.props.map((p) => p.kind)))].sort().join(', ')}`);
console.log(`route sprites: ${[...new Set(maps.flatMap((m) => m.routeObjs.map((p) => p.sprite)))].sort().join(', ')}`);
if (warnings.length) { console.log(`\n${warnings.length} warning(s):`); for (const w of warnings) console.log('  ! ' + w); }
if (errors.length) {
  console.error(`\n✗ ${errors.length} error(s):`);
  for (const e of errors) console.error('  - ' + e);
  process.exit(1);
}
console.log('\nAll content checks passed.');
