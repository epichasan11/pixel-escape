// Kopiert die kanonischen JSON-Daten und Assets in den Build-Ordner.
// Wichtig: dist/assets enthält auch die von Vite gebündelten JS/CSS-Dateien – daher nie den ganzen Ordner löschen.
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();

// data/ komplett ersetzen
const dataTarget = join(root, 'dist', 'data');
rmSync(dataTarget, { recursive: true, force: true });
mkdirSync(dataTarget, { recursive: true });
cpSync(join(root, 'data'), dataTarget, { recursive: true });
console.log('copied data/ -> dist/data/');

// eigene Assets (icon.svg, logo.svg …) neben die Vite-Bundles legen
const assetsTarget = join(root, 'dist', 'assets');
mkdirSync(assetsTarget, { recursive: true });
cpSync(join(root, 'assets'), assetsTarget, { recursive: true });
console.log('copied assets/ -> dist/assets/');
