// Client-side user settings: UI scale, font size, colour-blind mode and key bindings.
import type { UserSettings } from './types';

export const DEFAULT_KEYBINDS: Record<string, string> = {
  interact: 'KeyE', attack: 'Space', run: 'ShiftLeft', inventory: 'KeyI', craft: 'KeyC', map: 'KeyM',
  quests: 'KeyQ', achievements: 'KeyK', hide: 'KeyH', settings: 'F1',
};
export const KEYBIND_LABELS: Record<string, string> = {
  interact: 'Benutzen / Reden', attack: 'Angreifen', run: 'Rennen', inventory: 'Inventar', craft: 'Crafting',
  map: 'Karte', quests: 'Quest-Log', achievements: 'Achievements', hide: 'Verstecke', settings: 'Einstellungen',
};
export const DEFAULT_SETTINGS: UserSettings = {
  uiScale: 1, fontSize: 15, colorblind: 'none', keybinds: { ...DEFAULT_KEYBINDS },
};

let current: UserSettings = loadSettings();

export function loadSettings(): UserSettings {
  try {
    const raw = localStorage.getItem('pe_settings');
    if (!raw) return { ...DEFAULT_SETTINGS, keybinds: { ...DEFAULT_KEYBINDS } };
    const parsed = JSON.parse(raw) as Partial<UserSettings>;
    return {
      uiScale: clamp(Number(parsed.uiScale) || 1, 0.8, 1.35),
      fontSize: clamp(Number(parsed.fontSize) || 15, 12, 22),
      colorblind: ['none', 'deuteranopia', 'protanopia', 'tritanopia'].includes(String(parsed.colorblind)) ? String(parsed.colorblind) : 'none',
      keybinds: { ...DEFAULT_KEYBINDS, ...(parsed.keybinds || {}) },
    };
  } catch {
    return { ...DEFAULT_SETTINGS, keybinds: { ...DEFAULT_KEYBINDS } };
  }
}
function clamp(v: number, min: number, max: number): number { return Math.max(min, Math.min(max, v)); }

export function getSettings(): UserSettings { return current; }

export function saveSettings(next: Partial<UserSettings>): UserSettings {
  current = {
    ...current,
    ...next,
    keybinds: { ...current.keybinds, ...(next.keybinds || {}) },
  };
  try { localStorage.setItem('pe_settings', JSON.stringify(current)); } catch { /* ignore */ }
  applySettings();
  return current;
}

export function applySettings(): void {
  const root = document.documentElement;
  root.style.setProperty('--ui-scale', String(current.uiScale));
  root.style.setProperty('--font-size', `${current.fontSize}px`);
  document.body.classList.remove('cb-deuteranopia', 'cb-protanopia', 'cb-tritanopia');
  if (current.colorblind !== 'none') document.body.classList.add(`cb-${current.colorblind}`);
  document.body.dataset.colorblind = current.colorblind;
}

export function keyLabel(code: string): string {
  if (!code) return '—';
  if (code === 'Space') return 'Leertaste';
  if (code === 'ShiftLeft') return 'Shift';
  if (code === 'Escape') return 'ESC';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Arrow')) return code.replace('Arrow', 'Pfeil ');
  return code;
}
