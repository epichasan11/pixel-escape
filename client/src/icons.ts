// Procedural 16×16 pixel icons for every item (scaled to 32×32 for the UI).
import type { ItemDef } from './types';
import { drawExtraIcon, EXTRA_ICON_NAMES } from './icons-extra';
export { EXTRA_ICON_NAMES };

// Icon palette is loaded centrally from /assets/palettes.json (top-level "icons").
let C: Record<string, string> = {};
export function setIconPalette(palette: Record<string, string>): void { C = { ...palette }; }

type Px = (x: number, y: number, w: number, h: number, c: string) => void;

function draw(ctx: CanvasRenderingContext2D, name: string, item: ItemDef): void {
  const p: Px = (x, y, w, h, c) => { ctx.fillStyle = C[c] || c; ctx.fillRect(x, y, w, h); };
  switch (name) {
    case 'sheet': p(2, 3, 12, 10, 'white'); p(2, 7, 12, 1, 'cyan'); p(2, 10, 12, 1, 'gray'); p(1, 5, 1, 3, 'white'); p(14, 8, 1, 3, 'white'); break;
    case 'tape': p(2, 5, 12, 6, 'gray'); p(4, 6, 8, 4, 'white'); p(6, 7, 4, 2, 'dark'); p(1, 6, 1, 4, 'metalD'); p(14, 6, 1, 4, 'metalD'); break;
    case 'paper': p(3, 2, 10, 12, 'white'); p(5, 4, 6, 1, 'gray'); p(5, 7, 6, 1, 'gray'); p(5, 10, 4, 1, 'gray'); break;
    case 'pen': p(11, 2, 2, 6, 'blue'); p(10, 7, 4, 2, 'metal'); p(11, 9, 2, 5, 'blueD'); p(11, 14, 2, 1, 'dark'); break;
    case 'bar': p(2, 4, 12, 4, 'metal'); p(2, 8, 12, 2, 'metalD'); p(3, 5, 10, 1, 'metalL'); break;
    case 'plank': p(1, 4, 14, 4, 'wood'); p(1, 8, 14, 4, 'woodD'); p(3, 5, 2, 1, 'woodL'); p(9, 9, 3, 2, 'wood'); break;
    case 'rope': case 'escape_rope': p(3, 3, 10, 3, 'woodL'); p(10, 4, 3, 5, 'woodL'); p(3, 8, 10, 3, 'wood'); ctx.clearRect(6, 5, 5, 4); if (name === 'escape_rope') { p(4, 11, 3, 4, 'wood'); p(10, 12, 3, 2, 'red'); } break;
    case 'wire': p(2, 8, 12, 1, 'cyan'); p(2, 10, 10, 1, 'blue'); p(4, 6, 2, 2, 'metal'); p(10, 10, 2, 2, 'metal'); break;
    case 'glue': p(5, 4, 6, 10, 'white'); p(5, 2, 6, 2, 'orange'); p(7, 1, 2, 1, 'orange'); p(6, 7, 4, 2, 'cyan'); break;
    case 'bolt': p(7, 1, 4, 2, 'metal'); p(3, 4, 10, 3, 'metal'); p(3, 6, 10, 1, 'metalD'); p(7, 8, 2, 7, 'metalD'); break;
    case 'spring': for (let i = 0; i < 4; i++) { p(4, 2 + i * 3, 8, 2, 'metal'); p(5, 4 + i * 3, 6, 1, 'metalD'); } break;
    case 'plastic': p(3, 4, 10, 10, 'cyan'); p(5, 6, 6, 4, 'white'); p(6, 7, 4, 2, 'cyan'); break;
    case 'cloth': p(3, 3, 10, 10, 'red'); p(5, 5, 2, 2, 'redD'); p(9, 9, 2, 2, 'redD'); p(9, 5, 2, 2, 'white'); break;
    case 'thread': p(4, 4, 8, 8, 'purple'); p(6, 6, 4, 4, 'pink'); p(12, 10, 3, 1, 'pink'); p(13, 11, 1, 3, 'pink'); break;
    case 'dye': p(5, 3, 6, 3, 'dark'); p(4, 6, 8, 8, 'purple'); p(6, 8, 2, 2, 'pink'); p(9, 11, 2, 2, 'blue'); break;
    case 'sand': p(3, 9, 10, 4, 'yellow'); p(5, 6, 6, 3, 'gold'); p(7, 4, 2, 2, 'yellow'); break;
    case 'coal': p(4, 6, 4, 4, 'dark'); p(8, 5, 4, 5, 'black'); p(6, 9, 6, 3, 'dark'); p(7, 7, 1, 1, 'gray'); break;
    case 'battery': p(4, 4, 8, 10, 'metalD'); p(5, 6, 6, 6, 'green'); p(6, 2, 4, 2, 'metal'); p(7, 8, 2, 3, 'yellow'); break;
    case 'scrap': p(3, 7, 5, 4, 'gray'); p(8, 5, 5, 5, 'metalD'); p(6, 10, 5, 2, 'metal'); p(10, 4, 2, 2, 'metalD'); break;
    case 'fuel': p(4, 5, 8, 9, 'red'); p(4, 2, 2, 3, 'metalD'); p(10, 2, 2, 3, 'metalD'); p(6, 8, 4, 3, 'yellow'); break;
    case 'chemicals': p(6, 2, 4, 3, 'white'); p(4, 5, 8, 8, 'green'); p(5, 7, 3, 4, 'yellow'); p(9, 8, 2, 2, 'white'); break;
    case 'soap': p(3, 6, 10, 6, 'pink'); p(5, 4, 6, 2, 'white'); p(4, 11, 8, 1, 'gray'); p(11, 3, 2, 2, 'cyan'); break;
    case 'glass': p(4, 3, 8, 10, 'cyan'); p(5, 4, 2, 3, 'white'); p(6, 12, 4, 2, 'gray'); break;
    case 'nail': p(3, 4, 10, 2, 'metal'); p(7, 6, 2, 8, 'metalD'); p(9, 9, 4, 1, 'metal'); break;
    case 'tin': p(4, 4, 8, 9, 'metal'); p(4, 4, 8, 2, 'metalD'); p(5, 7, 6, 4, 'red'); p(7, 8, 2, 2, 'yellow'); break;
    case 'chalk': p(5, 6, 7, 3, 'white'); p(9, 8, 4, 3, 'white'); p(4, 9, 2, 1, 'gray'); break;
    case 'seed': p(5, 7, 6, 5, 'brown'); p(7, 5, 3, 2, 'green'); p(8, 9, 2, 2, 'greenD'); break;
    case 'cheese': p(3, 6, 10, 6, 'yellow'); p(6, 7, 2, 2, 'orange'); p(10, 9, 1, 1, 'orange'); p(5, 5, 4, 1, 'gold'); break;
    case 'milk': p(4, 4, 8, 10, 'white'); p(4, 2, 8, 3, 'blue'); p(5, 8, 6, 4, 'cyan'); break;
    case 'bread': p(2, 6, 12, 6, 'woodL'); p(3, 5, 10, 2, 'brown'); p(5, 8, 2, 2, 'wood'); p(10, 8, 2, 2, 'wood'); break;
    case 'apple': p(4, 5, 8, 8, 'red'); p(5, 4, 6, 2, 'red'); p(7, 2, 2, 2, 'brown'); p(9, 3, 2, 2, 'green'); p(5, 6, 2, 2, 'pink'); break;
    case 'water': p(5, 3, 6, 2, 'blueD'); p(4, 5, 8, 8, 'cyan'); p(5, 7, 2, 4, 'white'); p(5, 2, 6, 1, 'blue'); break;
    case 'choco': p(4, 3, 8, 10, 'brown'); p(4, 6, 8, 1, 'woodD'); p(11, 3, 2, 10, 'red'); break;
    case 'cigs': p(4, 5, 8, 7, 'white'); p(4, 5, 8, 2, 'red'); p(6, 8, 4, 2, 'gold'); p(6, 2, 2, 4, 'white'); p(6, 1, 2, 1, 'orange'); break;
    case 'shovel': p(7, 2, 2, 8, 'wood'); p(5, 1, 6, 2, 'wood'); p(5, 10, 6, 4, 'metal'); p(6, 10, 4, 2, 'metalL'); break;
    case 'pickaxe': p(7, 3, 2, 11, 'wood'); p(3, 3, 10, 2, 'metal'); p(2, 4, 2, 3, 'metalD'); p(12, 4, 2, 3, 'metalD'); break;
    case 'cutters': p(5, 7, 6, 2, 'red'); p(4, 9, 3, 5, 'red'); p(9, 9, 3, 5, 'redD'); p(6, 2, 2, 5, 'metal'); p(8, 2, 2, 5, 'metalD'); break;
    case 'saw': p(2, 9, 11, 3, 'metal'); p(5, 9, 1, 2, 'metalD'); p(8, 9, 1, 2, 'metalD'); p(11, 8, 2, 1, 'metalD'); p(12, 6, 3, 2, 'wood'); break;
    case 'file': p(4, 10, 8, 3, 'gray'); p(9, 2, 2, 8, 'metal'); p(10, 1, 2, 2, 'metalL'); break;
    case 'screwdriver': p(7, 2, 2, 6, 'red'); p(7, 8, 2, 6, 'metal'); p(6, 13, 4, 2, 'metalL'); break;
    case 'hammer': p(7, 3, 2, 11, 'wood'); p(4, 2, 8, 4, 'metal'); p(4, 5, 3, 2, 'metalD'); break;
    case 'wrench': p(3, 10, 8, 2, 'metal'); p(2, 8, 3, 5, 'metal'); p(10, 3, 3, 5, 'metal'); p(9, 6, 5, 3, 'metalD'); p(4, 9, 2, 2, 'cyan'); break;
    case 'lighter': p(5, 5, 6, 9, 'red'); p(5, 4, 6, 2, 'metal'); p(7, 1, 2, 3, 'orange'); p(8, 0, 1, 2, 'yellow'); break;
    case 'matches': p(4, 5, 8, 8, 'wood'); p(4, 12, 8, 1, 'red'); p(6, 3, 1, 2, 'wood'); p(6, 2, 1, 1, 'red'); break;
    case 'lockpick': p(3, 8, 8, 1, 'metal'); p(3, 6, 2, 3, 'metalD'); p(9, 9, 2, 3, 'cyan'); p(11, 10, 3, 1, 'cyan'); break;
    case 'shiv': p(6, 2, 2, 8, 'metalL'); p(7, 10, 2, 4, 'wood'); p(8, 13, 2, 2, 'brown'); p(5, 5, 1, 2, 'metal'); break;
    case 'slingshot': p(5, 2, 2, 5, 'wood'); p(9, 2, 2, 5, 'wood'); p(7, 7, 2, 8, 'woodD'); p(6, 2, 4, 1, 'red'); break;
    case 'idcard': p(2, 4, 12, 8, 'white'); p(3, 5, 10, 2, 'blue'); p(4, 8, 3, 3, 'skin'); p(8, 8, 4, 1, 'gray'); p(8, 10, 3, 1, 'gray'); break;
    case 'keycard': p(2, 4, 12, 8, 'cyan'); p(3, 5, 10, 2, 'blueD'); p(4, 8, 4, 3, 'metal'); p(9, 8, 3, 2, 'yellow'); break;
    case 'uniform': p(4, 2, 8, 12, 'blue'); p(6, 2, 4, 2, 'blueD'); p(7, 4, 2, 5, 'white'); p(4, 9, 8, 1, 'blueD'); p(5, 4, 1, 3, 'blueD'); p(10, 4, 1, 3, 'blueD'); p(9, 5, 2, 1, 'yellow'); break;
    case 'fakegun': p(3, 5, 9, 4, 'dark'); p(10, 6, 4, 2, 'dark'); p(5, 9, 3, 4, 'brown'); p(4, 6, 3, 1, 'gray'); break;
    case 'hook': p(8, 2, 2, 8, 'metal'); p(8, 2, 5, 2, 'metal'); p(5, 4, 2, 2, 'wood'); p(4, 9, 5, 2, 'metal'); p(3, 7, 2, 4, 'metalD'); p(6, 11, 3, 2, 'metal'); break;
    case 'smoke': p(5, 7, 6, 6, 'gray'); p(6, 5, 4, 2, 'metalD'); p(7, 2, 2, 3, 'orange'); p(8, 1, 1, 2, 'yellow'); break;
    case 'stink': p(5, 7, 6, 6, 'green'); p(6, 5, 4, 2, 'greenD'); p(4, 4, 2, 2, 'green'); p(10, 3, 2, 2, 'green'); p(7, 9, 2, 2, 'yellow'); break;
    case 'firecracker': p(7, 4, 2, 9, 'red'); p(6, 3, 4, 2, 'yellow'); p(8, 1, 2, 2, 'orange'); p(5, 7, 6, 1, 'white'); break;
    case 'flare': p(6, 5, 4, 9, 'red'); p(6, 4, 4, 2, 'metal'); p(7, 1, 2, 3, 'orange'); p(8, 0, 1, 2, 'yellow'); p(5, 8, 1, 3, 'pink'); break;
    case 'accelerant': p(5, 5, 6, 9, 'orange'); p(6, 2, 4, 3, 'red'); p(7, 0, 2, 2, 'yellow'); p(6, 8, 2, 3, 'yellow'); break;
    case 'plan': p(2, 3, 12, 10, 'white'); p(3, 4, 10, 1, 'blue'); p(4, 6, 3, 2, 'red'); p(8, 6, 4, 1, 'gray'); p(8, 8, 3, 1, 'gray'); p(4, 9, 10, 1, 'cyan'); p(4, 11, 6, 1, 'gray'); break;
    case 'hotwire': p(3, 8, 4, 5, 'blue'); p(4, 6, 2, 2, 'red'); p(9, 8, 4, 5, 'gray'); p(10, 6, 2, 2, 'yellow'); p(6, 5, 4, 1, 'cyan'); break;
    case 'chip': p(4, 4, 8, 8, 'greenD'); p(6, 6, 4, 4, 'cyan'); for (const i of [5, 7, 10]) { p(i, 2, 1, 2, 'gold'); p(i, 12, 1, 2, 'gold'); p(2, i, 2, 1, 'gold'); p(12, i, 2, 1, 'gold'); } break;
    case 'toolbox': p(2, 5, 12, 8, 'red'); p(6, 3, 4, 2, 'metalD'); p(2, 8, 12, 1, 'redD'); p(7, 8, 2, 2, 'yellow'); break;
    case 'boatkit': p(3, 7, 10, 5, 'wood'); p(2, 7, 2, 2, 'woodD'); p(12, 7, 2, 2, 'woodD'); p(7, 2, 2, 6, 'white'); p(9, 2, 4, 4, 'cyan'); break;
    case 'oars': p(2, 3, 2, 10, 'wood'); p(5, 4, 2, 8, 'wood'); p(1, 2, 4, 2, 'woodL'); p(4, 3, 4, 2, 'woodL'); p(7, 9, 5, 2, 'wood'); break;
    case 'snowshoes': p(3, 3, 5, 10, 'wood'); p(8, 3, 5, 10, 'wood'); p(4, 5, 3, 1, 'woodD'); p(9, 5, 3, 1, 'woodD'); p(4, 9, 3, 1, 'woodD'); p(9, 9, 3, 1, 'woodD'); break;
    case 'iceaxe': p(7, 3, 2, 11, 'wood'); p(4, 2, 8, 2, 'cyan'); p(3, 4, 2, 3, 'metal'); p(11, 4, 2, 2, 'metalL'); break;
    case 'goggles': p(2, 5, 12, 4, 'dark'); p(3, 6, 4, 3, 'cyan'); p(9, 6, 4, 3, 'cyan'); p(7, 6, 2, 1, 'white'); p(2, 5, 12, 1, 'gray'); break;
    case 'cloak': p(4, 2, 8, 12, 'brown'); p(6, 2, 4, 2, 'woodD'); p(7, 4, 2, 8, 'wood'); p(3, 8, 2, 5, 'woodD'); p(11, 8, 2, 5, 'woodD'); break;
    case 'coat': p(4, 2, 8, 12, 'blue'); p(5, 2, 6, 3, 'metal'); p(7, 4, 2, 9, 'blueD'); p(4, 10, 8, 1, 'white'); break;
    case 'charge': p(4, 5, 8, 6, 'dark'); p(5, 6, 6, 4, 'red'); p(8, 2, 2, 3, 'orange'); p(9, 1, 1, 2, 'yellow'); p(6, 7, 4, 2, 'yellow'); break;
    case 'ladder': p(3, 2, 2, 12, 'wood'); p(11, 2, 2, 12, 'wood'); for (const y of [4, 7, 10]) p(5, y, 6, 2, 'woodL'); break;
    case 'support': p(3, 3, 2, 10, 'wood'); p(11, 3, 2, 10, 'wood'); p(3, 2, 10, 2, 'woodL'); p(5, 7, 6, 2, 'woodD'); break;
    case 'engine': p(3, 5, 10, 7, 'metal'); p(4, 3, 5, 3, 'metalD'); p(5, 6, 3, 3, 'dark'); p(9, 7, 3, 2, 'orange'); p(2, 9, 2, 2, 'metalD'); break;
    case 'cablekey': p(2, 7, 7, 2, 'gold'); p(2, 6, 2, 4, 'gold'); p(4, 9, 1, 2, 'gold'); p(8, 5, 3, 6, 'gold'); p(10, 7, 1, 2, 'dark'); p(11, 7, 3, 2, 'gold'); p(13, 9, 1, 2, 'gold'); break;
    case 'ticket': p(2, 5, 12, 6, 'white'); p(3, 5, 10, 2, 'red'); p(4, 8, 5, 1, 'gray'); p(10, 8, 3, 2, 'gold'); p(2, 7, 1, 2, 'brown'); break;
    case 'pass': p(2, 4, 12, 8, 'yellow'); p(3, 5, 10, 2, 'brown'); p(4, 8, 3, 3, 'skin'); p(8, 8, 4, 1, 'brown'); p(8, 10, 3, 1, 'brown'); break;
    case 'rod': p(2, 12, 10, 1, 'wood'); p(11, 4, 2, 9, 'woodD'); p(8, 3, 4, 1, 'metal'); p(4, 3, 2, 3, 'cyan'); p(4, 6, 2, 1, 'white'); p(2, 10, 4, 2, 'metal'); break;
    case 'filter': p(4, 5, 8, 8, 'cyan'); p(5, 7, 6, 3, 'white'); p(5, 3, 6, 2, 'metal'); p(7, 11, 2, 3, 'blue'); break;
    case 'drink': p(5, 3, 6, 10, 'cyan'); p(5, 2, 6, 2, 'yellow'); p(7, 5, 3, 4, 'white'); p(8, 6, 2, 2, 'red'); break;
    case 'pruno': p(5, 4, 6, 9, 'gray'); p(5, 7, 6, 4, 'gold'); p(6, 2, 4, 2, 'brown'); p(8, 1, 2, 1, 'wood'); break;
    case 'sandwich': p(2, 6, 12, 3, 'woodL'); p(2, 9, 12, 2, 'green'); p(2, 11, 12, 2, 'woodL'); p(4, 8, 3, 1, 'red'); break;
    case 'soup': p(4, 4, 8, 9, 'metal'); p(4, 6, 8, 4, 'orange'); p(6, 7, 2, 2, 'yellow'); p(5, 3, 6, 1, 'metalD'); break;
    case 'cake': p(3, 7, 10, 6, 'brown'); p(3, 5, 10, 3, 'pink'); p(7, 2, 2, 3, 'red'); p(5, 8, 2, 2, 'white'); break;
    case 'coffee': p(4, 6, 7, 7, 'white'); p(4, 5, 7, 2, 'brown'); p(11, 7, 3, 3, 'white'); p(9, 7, 2, 1, 'white'); p(12, 8, 1, 1, 'white'); p(6, 3, 1, 2, 'gray'); p(8, 2, 1, 3, 'gray'); break;
    case 'cookie': p(4, 4, 8, 8, 'woodL'); p(6, 6, 2, 2, 'brown'); p(9, 8, 2, 2, 'brown'); p(5, 9, 1, 1, 'brown'); break;
    case 'pizza': p(3, 11, 10, 2, 'yellow'); p(4, 9, 8, 2, 'orange'); p(5, 7, 6, 2, 'yellow'); p(6, 5, 4, 2, 'gold'); p(6, 8, 2, 1, 'red'); p(9, 6, 1, 2, 'red'); break;
    case 'energybar': p(3, 6, 10, 5, 'brown'); p(3, 7, 10, 1, 'yellow'); p(8, 8, 3, 2, 'orange'); break;
    case 'stew': p(3, 6, 10, 7, 'metalD'); p(4, 8, 8, 4, 'orange'); p(6, 9, 2, 2, 'yellow'); p(4, 5, 8, 1, 'metal'); p(5, 3, 2, 2, 'gray'); p(9, 3, 2, 2, 'gray'); break;
    case 'muffin': p(4, 9, 8, 4, 'wood'); p(4, 5, 8, 5, 'brown'); p(5, 6, 3, 2, 'woodL'); break;
    case 'bandage': p(2, 6, 12, 5, 'white'); p(6, 8, 4, 2, 'pink'); p(7, 7, 2, 4, 'pink'); p(2, 6, 12, 1, 'gray'); break;
    case 'pills': p(4, 6, 8, 8, 'white'); p(4, 4, 8, 2, 'red'); p(6, 8, 2, 2, 'cyan'); p(9, 10, 2, 2, 'blue'); break;
    case 'syringe': p(3, 8, 8, 3, 'white'); p(4, 9, 5, 1, 'cyan'); p(11, 9, 3, 1, 'metal'); p(14, 9, 1, 1, 'gray'); p(2, 7, 2, 5, 'metalD'); break;
    case 'poster': p(3, 2, 10, 12, 'white'); p(4, 3, 8, 6, 'orange'); p(5, 4, 6, 2, 'yellow'); p(4, 10, 8, 1, 'blue'); p(4, 12, 5, 1, 'gray'); break;
    case 'rug': p(2, 5, 12, 7, 'red'); p(3, 6, 10, 1, 'gold'); p(3, 10, 10, 1, 'gold'); p(6, 7, 4, 3, 'orange'); break;
    case 'plant': p(6, 9, 4, 5, 'orange'); p(5, 8, 6, 2, 'red'); p(7, 3, 2, 6, 'green'); p(5, 5, 2, 3, 'green'); p(9, 4, 3, 4, 'greenD'); break;
    case 'radio': p(3, 6, 10, 7, 'brown'); p(4, 7, 5, 3, 'dark'); p(4, 7, 1, 3, 'metal'); p(10, 7, 2, 2, 'yellow'); p(11, 3, 1, 3, 'metal'); break;
    case 'lamp': p(6, 2, 4, 3, 'yellow'); p(5, 5, 6, 2, 'metal'); p(7, 7, 2, 5, 'metalD'); p(4, 12, 8, 2, 'metal'); p(6, 9, 4, 2, 'orange'); break;
    case 'photo': p(3, 2, 10, 10, 'wood'); p(4, 3, 8, 6, 'cyan'); p(6, 5, 3, 3, 'skin'); p(4, 9, 8, 1, 'white'); p(6, 12, 4, 2, 'woodD'); break;
    case 'flag': p(7, 2, 2, 12, 'metalD'); p(9, 2, 6, 4, 'yellow'); p(9, 6, 6, 2, 'red'); break;
    case 'toy': p(4, 5, 8, 8, 'brown'); p(5, 2, 2, 3, 'brown'); p(9, 2, 2, 3, 'brown'); p(5, 7, 2, 2, 'white'); p(9, 7, 2, 2, 'white'); p(7, 9, 2, 2, 'white'); break;
    case 'bracelet': p(3, 6, 10, 5, 'gold'); p(5, 7, 6, 3, 'orange'); p(7, 8, 2, 1, 'gold'); p(4, 5, 8, 1, 'yellow'); break;
    case 'ring': p(5, 6, 6, 6, 'gold'); p(6, 7, 4, 4, 'orange'); p(7, 6, 2, 2, 'cyan'); p(4, 8, 1, 2, 'yellow'); break;
    case 'dumbbell': p(2, 7, 3, 4, 'metal'); p(11, 7, 3, 4, 'metal'); p(5, 8, 6, 2, 'metalD'); p(4, 6, 1, 6, 'metalL'); p(11, 6, 1, 6, 'metalL'); break;
    case 'chess': p(4, 3, 3, 4, 'white'); p(5, 7, 1, 6, 'white'); p(9, 5, 3, 3, 'dark'); p(10, 8, 1, 5, 'dark'); p(3, 12, 4, 2, 'white'); p(8, 12, 4, 2, 'dark'); break;
    case 'dummy_puppet': p(5, 2, 6, 5, 'white'); p(6, 3, 1, 1, 'dark'); p(9, 3, 1, 1, 'dark'); p(4, 7, 8, 7, 'woodL'); p(5, 8, 6, 2, 'wood'); p(3, 9, 1, 4, 'wood'); p(12, 9, 1, 4, 'wood'); break;
    case 'soap_sock': p(4, 3, 5, 10, 'white'); p(4, 3, 5, 2, 'gray'); p(8, 8, 4, 5, 'pink'); p(9, 9, 2, 3, 'white'); p(3, 12, 6, 2, 'white'); break;
    case 'toothbrush_shiv': p(3, 11, 8, 2, 'cyan'); p(10, 9, 2, 2, 'cyan'); p(11, 4, 2, 6, 'metalL'); p(12, 2, 1, 3, 'metal'); p(4, 12, 2, 2, 'white'); break;
    case 'baton': p(3, 11, 10, 3, 'dark'); p(4, 10, 8, 1, 'gray'); p(11, 6, 2, 5, 'dark'); p(10, 4, 4, 2, 'metalD'); p(3, 12, 2, 1, 'metal'); break;
    case 'rolling_pin': p(2, 7, 12, 4, 'woodL'); p(2, 8, 12, 1, 'wood'); p(1, 6, 2, 6, 'woodD'); p(13, 6, 2, 6, 'woodD'); p(5, 8, 6, 1, 'white'); break;
    case 'broom_lance': p(7, 2, 2, 12, 'wood'); p(8, 1, 1, 3, 'metalL'); p(5, 11, 6, 3, 'yellow'); p(4, 13, 8, 2, 'woodL'); p(6, 10, 4, 1, 'woodD'); break;
    case 'belt_whip': p(3, 4, 10, 3, 'brown'); p(3, 4, 2, 6, 'brown'); p(11, 5, 3, 3, 'gold'); p(12, 8, 2, 5, 'brown'); p(10, 12, 4, 2, 'brown'); p(5, 5, 2, 1, 'woodL'); break;
    case 'padlock_flail': p(4, 3, 6, 5, 'metal'); p(5, 2, 4, 2, 'metalD'); p(6, 5, 2, 2, 'dark'); p(6, 8, 2, 5, 'gray'); p(5, 12, 4, 3, 'metalD'); p(10, 10, 3, 3, 'metal'); break;
    case 'pan_basher': p(3, 6, 9, 7, 'dark'); p(4, 7, 7, 5, 'gray'); p(12, 8, 3, 2, 'dark'); p(5, 8, 3, 2, 'metalL'); p(6, 11, 4, 1, 'metalD'); break;
    case 'wig': p(4, 3, 8, 5, 'brown'); p(3, 5, 2, 6, 'brown'); p(11, 5, 2, 6, 'brown'); p(5, 8, 2, 5, 'woodD'); p(9, 8, 2, 5, 'woodD'); p(6, 4, 4, 1, 'woodL'); break;
    case 'fake_beard': p(4, 4, 8, 3, 'brown'); p(5, 7, 6, 5, 'woodD'); p(6, 11, 4, 2, 'brown'); p(7, 6, 2, 2, 'woodL'); break;
    case 'guard_cap': p(3, 6, 10, 4, 'blueD'); p(4, 4, 8, 3, 'blue'); p(3, 10, 10, 2, 'dark'); p(7, 5, 2, 2, 'gold'); p(5, 4, 6, 1, 'blueD'); break;
    case 'staff_vest': p(4, 3, 8, 11, 'gray'); p(6, 3, 4, 4, 'white'); p(5, 8, 2, 4, 'metalD'); p(9, 8, 2, 4, 'metalD'); p(7, 9, 2, 1, 'yellow'); break;
    case 'kitchen_apron': p(5, 2, 6, 3, 'white'); p(4, 5, 8, 9, 'white'); p(5, 8, 6, 4, 'gray'); p(6, 9, 2, 2, 'red'); p(9, 11, 1, 1, 'red'); break;
    case 'nurse_scrubs': p(4, 3, 8, 11, 'white'); p(6, 3, 4, 3, 'cyan'); p(7, 7, 2, 4, 'red'); p(5, 7, 6, 1, 'red'); p(5, 11, 6, 1, 'gray'); break;
    case 'visitor_badge': p(3, 3, 10, 10, 'white'); p(4, 4, 10, 2, 'blue'); p(5, 7, 3, 3, 'skin'); p(9, 7, 3, 1, 'gray'); p(9, 9, 2, 1, 'gray'); p(7, 1, 2, 2, 'metal'); break;
    case 'director_tie': p(7, 2, 2, 2, 'redD'); p(6, 4, 4, 3, 'red'); p(7, 7, 2, 6, 'red'); p(8, 13, 1, 2, 'redD'); p(5, 4, 1, 2, 'redD'); p(10, 4, 1, 2, 'redD'); break;
    default: {
      if (drawExtraIcon(p, name)) break;
      const col = item.category === 'key' ? 'gold' : item.category === 'tool' ? 'metal' : item.category === 'med' ? 'white' : item.category === 'decor' ? 'purple' : item.category === 'gift' ? 'pink' : item.category === 'food' ? 'orange' : item.category === 'weapon' ? 'red' : 'gray';
      p(3, 4, 10, 9, col); p(5, 6, 6, 5, 'white'); p(4, 3, 8, 1, 'dark');
    }
  }
}

/** Draws a named UI/achievement/mood icon (16×16 grid) onto a canvas. */
export function paintNamedIcon(canvas: HTMLCanvasElement, name: string, size = 24): void {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const px = Math.round(size * dpr);
  if (canvas.width !== px) canvas.width = px;
  if (canvas.height !== px) canvas.height = px;
  canvas.style.width = `${size}px`; canvas.style.height = `${size}px`;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.scale(size / 16, size / 16);
  ctx.imageSmoothingEnabled = false;
  const p: Px = (x, y, w, h, c) => { ctx.fillStyle = C[c] || c; ctx.fillRect(x, y, w, h); };
  if (!drawExtraIcon(p, name)) { p(3, 3, 10, 10, 'gray'); p(5, 5, 6, 6, 'white'); p(4, 2, 8, 1, 'dark'); }
  ctx.restore();
}

export function makeNamedIcon(name: string, size = 24): HTMLCanvasElement {
  const c = document.createElement('canvas');
  paintNamedIcon(c, name, size);
  return c;
}

export function paintItemIcon(canvas: HTMLCanvasElement, item: ItemDef, size = 32): void {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const px = Math.round(size * dpr);
  if (canvas.width !== px) canvas.width = px;
  if (canvas.height !== px) canvas.height = px;
  canvas.style.width = `${size}px`; canvas.style.height = `${size}px`;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.scale(size / 16, size / 16);
  ctx.imageSmoothingEnabled = false;
  const icon = item.icon || item.category;
  draw(ctx, icon, item);
  ctx.restore();
}

export function makeItemIcon(item: ItemDef, size = 32): HTMLCanvasElement {
  const c = document.createElement('canvas');
  paintItemIcon(c, item, size);
  return c;
}

/** Draws an item icon directly into a 2D context (used for dialogue gifts, tooltips etc.). */
export function drawIconAt(ctx: CanvasRenderingContext2D, item: ItemDef, x: number, y: number, size: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 16, size / 16);
  ctx.imageSmoothingEnabled = false;
  draw(ctx, item.icon || item.category, item);
  ctx.restore();
}
