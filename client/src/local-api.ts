// Device-local account + save store for the standalone iOS app (app:// scheme).
// It mirrors the HTTP API contract one-to-one so the rest of the client stays unchanged.
import { ApiError } from './api-error';
import type { AuthUser, EscapeEntry, SaveData } from './types';

interface LocalUser {
  id: number;
  username: string;
  usernameLower: string;
  salt: string;
  hash: string;
  createdAt: number;
}
interface LocalSave {
  save: SaveData;
  updatedAt: number;
}
interface LocalEscape extends EscapeEntry {}

const KEYS = {
  users: 'pe_local_users_v1',
  session: 'pe_local_session_v1',
  saves: 'pe_local_saves_v1',
  escapes: 'pe_local_escapes_v1',
};
const MAP_IDS = new Set(['stadt', 'hochsicherheit', 'insel', 'wueste', 'schnee']);
const MAX_SAVE_BYTES = 220 * 1024;
const USERNAME_RE = /^[A-Za-z0-9_ÄÖÜäöüß-]{3,16}$/;

/** True when the client runs inside the bundled iOS shell (custom app:// scheme) or opts in with ?local. */
export function isOfflineMode(): boolean {
  try {
    if (location.protocol === 'app:' || location.protocol === 'capacitor:') return true;
    if (import.meta.env.VITE_LOCAL_API === '1') return true;
    return new URLSearchParams(location.search).has('local');
  } catch {
    return false;
  }
}

function readStore<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStore(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    throw new ApiError('storage_full', 'Der Speicher auf diesem Gerät ist voll. Bitte schließe andere Apps oder lösche alte Spielstände.', 507);
  }
}

function randomSalt(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}-${Math.random().toString(36).slice(2, 10)}`;
}

// Local device-only password digest (salted FNV-1a mix). It keeps the password out of plain text
// in localStorage; real server accounts still use bcrypt on the backend.
function hashPassword(password: string, salt: string): string {
  const input = `${salt}:${password}:${salt}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ code, 0x01000193) >>> 0;
    h2 = (Math.imul(h2 + code, 0x85ebca6b) ^ (h2 >>> 13)) >>> 0;
  }
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}

function publicUser(u: LocalUser): AuthUser {
  return { id: u.id, username: u.username };
}

function currentUser(): LocalUser | null {
  const session = readStore<number | null>(KEYS.session, null);
  if (session === null) return null;
  const users = readStore<LocalUser[]>(KEYS.users, []);
  return users.find((u) => u.id === session) || null;
}

function requireUser(): LocalUser {
  const user = currentUser();
  if (!user) throw new ApiError('unauthorized', 'Bitte melde dich an.', 401);
  return user;
}

function delay<T>(value: T): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), 20));
}

export const localApi = {
  me(): Promise<{ user: AuthUser | null }> {
    const user = currentUser();
    return delay({ user: user ? publicUser(user) : null });
  },

  register(usernameRaw: string, passwordRaw: string): Promise<{ user: AuthUser }> {
    const username = typeof usernameRaw === 'string' ? usernameRaw.trim() : '';
    const password = typeof passwordRaw === 'string' ? passwordRaw : '';
    if (!username || !password) return Promise.reject(new ApiError('empty_fields', 'Bitte fülle Benutzername und Passwort aus.', 400));
    if (!USERNAME_RE.test(username)) return Promise.reject(new ApiError('username_invalid', 'Benutzername: 3–16 Zeichen, nur Buchstaben, Zahlen, _ oder -.', 400));
    if (password.length < 6 || password.length > 64) return Promise.reject(new ApiError('password_short', 'Das Passwort muss 6 bis 64 Zeichen lang sein.', 400));
    const users = readStore<LocalUser[]>(KEYS.users, []);
    const lower = username.toLowerCase();
    if (users.some((u) => u.usernameLower === lower)) return Promise.reject(new ApiError('name_taken', 'Dieser Benutzername ist bereits vergeben.', 409));
    const salt = randomSalt();
    const nextId = users.reduce((max, u) => Math.max(max, u.id), 0) + 1;
    const user: LocalUser = { id: nextId, username, usernameLower: lower, salt, hash: hashPassword(password, salt), createdAt: Date.now() };
    users.push(user);
    writeStore(KEYS.users, users);
    writeStore(KEYS.session, user.id);
    return delay({ user: publicUser(user) });
  },

  login(usernameRaw: string, passwordRaw: string): Promise<{ user: AuthUser }> {
    const username = typeof usernameRaw === 'string' ? usernameRaw.trim() : '';
    const password = typeof passwordRaw === 'string' ? passwordRaw : '';
    if (!username || !password) return Promise.reject(new ApiError('empty_fields', 'Bitte fülle Benutzername und Passwort aus.', 400));
    const users = readStore<LocalUser[]>(KEYS.users, []);
    const user = users.find((u) => u.usernameLower === username.toLowerCase());
    if (!user) return Promise.reject(new ApiError('user_not_found', 'Kein Konto mit diesem Benutzernamen.', 404));
    if (hashPassword(password, user.salt) !== user.hash) return Promise.reject(new ApiError('wrong_password', 'Falsches Passwort.', 401));
    writeStore(KEYS.session, user.id);
    return delay({ user: publicUser(user) });
  },

  logout(): Promise<{ ok: true }> {
    try { localStorage.removeItem(KEYS.session); } catch { /* ignore */ }
    return delay({ ok: true as const });
  },

  getSave(): Promise<{ save: SaveData | null; updatedAt: number | null }> {
    let user: LocalUser;
    try { user = requireUser(); } catch (err) { return Promise.reject(err); }
    const saves = readStore<Record<string, LocalSave>>(KEYS.saves, {});
    const entry = saves[String(user.id)];
    if (!entry || !entry.save) return delay({ save: null, updatedAt: null });
    return delay({ save: entry.save, updatedAt: entry.updatedAt });
  },

  putSave(save: SaveData): Promise<{ ok: true; updatedAt: number }> {
    let user: LocalUser;
    try { user = requireUser(); } catch (err) { return Promise.reject(err); }
    if (!save || typeof save !== 'object' || Array.isArray(save) || save.version !== 1) {
      return Promise.reject(new ApiError('bad_save', 'Ungültiger Spielstand.', 400));
    }
    let json: string;
    try { json = JSON.stringify(save); } catch { return Promise.reject(new ApiError('bad_save', 'Spielstand nicht speicherbar.', 400)); }
    if (json.length > MAX_SAVE_BYTES) return Promise.reject(new ApiError('save_too_large', 'Spielstand ist zu groß.', 413));
    const saves = readStore<Record<string, LocalSave>>(KEYS.saves, {});
    const updatedAt = Date.now();
    saves[String(user.id)] = { save, updatedAt };
    try { writeStore(KEYS.saves, saves); } catch (err) { return Promise.reject(err); }
    return delay({ ok: true as const, updatedAt });
  },

  postEscape(mapId: string, routeId: string, seconds: number): Promise<{ ok: true }> {
    let user: LocalUser;
    try { user = requireUser(); } catch (err) { return Promise.reject(err); }
    if (!MAP_IDS.has(mapId)) return Promise.reject(new ApiError('bad_escape', 'Unbekannte Karte.', 400));
    if (typeof routeId !== 'string' || !routeId || routeId.length > 48) return Promise.reject(new ApiError('bad_escape', 'Unbekannte Fluchtroute.', 400));
    const secs = Math.max(1, Math.round(Number(seconds)));
    if (!Number.isFinite(secs) || secs > 5_000_000) return Promise.reject(new ApiError('bad_escape', 'Ungültige Zeit.', 400));
    const escapes = readStore<LocalEscape[]>(KEYS.escapes, []);
    escapes.push({ name: user.username, mapId, routeId, seconds: secs, createdAt: Date.now() });
    if (escapes.length > 500) escapes.splice(0, escapes.length - 500);
    writeStore(KEYS.escapes, escapes);
    return delay({ ok: true as const });
  },

  getEscapes(mapId?: string): Promise<{ entries: EscapeEntry[] }> {
    const all = readStore<LocalEscape[]>(KEYS.escapes, []);
    let entries: EscapeEntry[];
    if (mapId) {
      entries = all.filter((e) => e.mapId === mapId).sort((a, b) => a.seconds - b.seconds || a.createdAt - b.createdAt).slice(0, 20);
    } else {
      entries = [...all].sort((a, b) => b.createdAt - a.createdAt).slice(0, 20);
    }
    return delay({ entries });
  },
};
