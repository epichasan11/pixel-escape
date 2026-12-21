// PIXEL ESCAPE – Cloudflare Worker API (same contract as server/index.js) on D1.
// Tables use the pe_ prefix so they never collide with legacy tables in the shared database.
import bcrypt from 'bcryptjs';

const COOKIE_NAME = 'pe_session';
const SESSION_TTL_MS = 365 * 24 * 60 * 60 * 1000;
const BCRYPT_ROUNDS = 10;
const USERNAME_RE = /^[A-Za-z0-9_ÄÖÜäöüß-]{3,16}$/;
const MAP_IDS = new Set(['stadt', 'hochsicherheit', 'insel', 'wueste', 'schnee']);
const MAX_SAVE_BYTES = 220 * 1024;

let schemaReady = null;
function ensureSchema(env) {
  if (!schemaReady) {
    schemaReady = env.DB.batch([
      env.DB.prepare(`CREATE TABLE IF NOT EXISTS pe_users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT NOT NULL,
        username_lower TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        created_at INTEGER NOT NULL
      )`),
      env.DB.prepare(`CREATE TABLE IF NOT EXISTS pe_sessions (
        token_hash TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL,
        created_at INTEGER NOT NULL,
        last_seen INTEGER NOT NULL,
        expires_at INTEGER NOT NULL
      )`),
      env.DB.prepare(`CREATE TABLE IF NOT EXISTS pe_saves (
        user_id INTEGER PRIMARY KEY,
        data TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      )`),
      env.DB.prepare(`CREATE TABLE IF NOT EXISTS pe_escapes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        map_id TEXT NOT NULL,
        route_id TEXT NOT NULL,
        seconds INTEGER NOT NULL,
        created_at INTEGER NOT NULL
      )`),
      env.DB.prepare('CREATE INDEX IF NOT EXISTS pe_escapes_map_time ON pe_escapes(map_id, seconds)'),
      env.DB.prepare('CREATE INDEX IF NOT EXISTS pe_sessions_user ON pe_sessions(user_id)'),
    ]).catch((e) => { schemaReady = null; throw e; });
  }
  return schemaReady;
}

const json = (status, body, extraHeaders = {}) => {
  const headers = new Headers({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, no-store', ...extraHeaders });
  return new Response(JSON.stringify(body), { status, headers });
};
const fail = (status, code, message) => json(status, { error: code, message });

function b64url(bytes) {
  let s = '';
  for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function randomToken() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return b64url(bytes);
}
async function sha256Hex(value) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of String(header).split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (!k) continue;
    try { out[k] = decodeURIComponent(v); } catch { out[k] = v; }
  }
  return out;
}
function isSecure(req) {
  return new URL(req.url).protocol === 'https:' || String(req.headers.get('x-forwarded-proto') || '').split(',')[0].trim() === 'https';
}
function sessionCookie(token, secure) {
  return `${COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}${secure ? '; Secure' : ''}`;
}
function clearCookie(secure) {
  return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? '; Secure' : ''}`;
}
function originAllowed(req) {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;
  const origin = req.headers.get('origin');
  if (!origin) return true;
  // Reverse proxies / tunnels may rewrite the Host header, but browsers still mark same-origin requests.
  if (String(req.headers.get('sec-fetch-site') || '').toLowerCase() === 'same-origin') return true;
  try {
    const host = new URL(origin).host;
    return host === req.headers.get('host') || host === req.headers.get('x-forwarded-host');
  } catch { return false; }
}
async function createSession(env, userId) {
  const token = randomToken();
  const now = Date.now();
  await env.DB.prepare('INSERT INTO pe_sessions (token_hash, user_id, created_at, last_seen, expires_at) VALUES (?, ?, ?, ?, ?)')
    .bind(await sha256Hex(token), userId, now, now, now + SESSION_TTL_MS).run();
  return token;
}
async function getSession(env, req) {
  const token = parseCookies(req.headers.get('cookie'))[COOKIE_NAME];
  if (!token || token.length < 20) return null;
  const tokenHash = await sha256Hex(token);
  const row = await env.DB.prepare(`
    SELECT s.token_hash, s.last_seen, s.expires_at, u.id AS uid, u.username
    FROM pe_sessions s JOIN pe_users u ON u.id = s.user_id WHERE s.token_hash = ?`).bind(tokenHash).first();
  if (!row) return null;
  const now = Date.now();
  if (now > Number(row.expires_at)) {
    await env.DB.prepare('DELETE FROM pe_sessions WHERE token_hash = ?').bind(tokenHash).run();
    return null;
  }
  if (now - Number(row.last_seen) > 24 * 60 * 60 * 1000) {
    await env.DB.prepare('UPDATE pe_sessions SET last_seen = ?, expires_at = ? WHERE token_hash = ?').bind(now, now + SESSION_TTL_MS, tokenHash).run();
  }
  return { user: { id: Number(row.uid), username: row.username }, tokenHash };
}
async function readJson(req) {
  try { return await req.json(); } catch { return null; }
}

async function handleApi(req, env) {
  const url = new URL(req.url);
  const path = url.pathname;
  const method = req.method.toUpperCase();
  if (!path.startsWith('/api/')) return null;
  if (!env.DB) return fail(503, 'no_database', 'Datenbank ist nicht konfiguriert.');
  try { await ensureSchema(env); } catch { return fail(500, 'server_error', 'Datenbank nicht erreichbar.'); }

  if (path === '/api/health' && method === 'GET') {
    return json(200, { ok: true, service: 'PIXEL ESCAPE worker', time: new Date().toISOString() });
  }

  if (path === '/api/auth/register' && method === 'POST') {
    if (!originAllowed(req)) return fail(403, 'forbidden_origin', 'Unerlaubte Herkunft der Anfrage.');
    const body = await readJson(req);
    const username = typeof body?.username === 'string' ? body.username.trim() : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    if (!username || !password) return fail(400, 'empty_fields', 'Bitte fülle Benutzername und Passwort aus.');
    if (!USERNAME_RE.test(username)) return fail(400, 'username_invalid', 'Benutzername: 3–16 Zeichen, nur Buchstaben, Zahlen, _ oder -.');
    if (password.length < 6 || password.length > 64) return fail(400, 'password_short', 'Das Passwort muss 6 bis 64 Zeichen lang sein.');
    const lower = username.toLowerCase();
    const existing = await env.DB.prepare('SELECT id FROM pe_users WHERE username_lower = ?').bind(lower).first();
    if (existing) return fail(409, 'name_taken', 'Dieser Benutzername ist bereits vergeben.');
    let hash;
    try { hash = await bcrypt.hash(password, BCRYPT_ROUNDS); } catch { return fail(500, 'server_error', 'Registrierung fehlgeschlagen. Bitte versuche es erneut.'); }
    let info;
    try {
      info = await env.DB.prepare('INSERT INTO pe_users (username, username_lower, password_hash, created_at) VALUES (?, ?, ?, ?)').bind(username, lower, hash, Date.now()).run();
    } catch {
      return fail(409, 'name_taken', 'Dieser Benutzername ist bereits vergeben.');
    }
    const userId = Number(info.meta?.last_row_id);
    const token = await createSession(env, userId);
    return json(201, { user: { id: userId, username } }, { 'Set-Cookie': sessionCookie(token, isSecure(req)) });
  }

  if (path === '/api/auth/login' && method === 'POST') {
    if (!originAllowed(req)) return fail(403, 'forbidden_origin', 'Unerlaubte Herkunft der Anfrage.');
    const body = await readJson(req);
    const name = typeof body?.username === 'string' ? body.username.trim() : '';
    const pw = typeof body?.password === 'string' ? body.password : '';
    if (!name || !pw) return fail(400, 'empty_fields', 'Bitte fülle Benutzername und Passwort aus.');
    const row = await env.DB.prepare('SELECT id, username, password_hash FROM pe_users WHERE username_lower = ?').bind(name.toLowerCase()).first();
    if (!row) return fail(404, 'user_not_found', 'Kein Konto mit diesem Benutzernamen.');
    const ok = await bcrypt.compare(pw, row.password_hash);
    if (!ok) return fail(401, 'wrong_password', 'Falsches Passwort.');
    const token = await createSession(env, Number(row.id));
    return json(200, { user: { id: Number(row.id), username: row.username } }, { 'Set-Cookie': sessionCookie(token, isSecure(req)) });
  }

  if (path === '/api/auth/logout' && method === 'POST') {
    if (!originAllowed(req)) return fail(403, 'forbidden_origin', 'Unerlaubte Herkunft der Anfrage.');
    const s = await getSession(env, req);
    if (s) await env.DB.prepare('DELETE FROM pe_sessions WHERE token_hash = ?').bind(s.tokenHash).run();
    return json(200, { ok: true }, { 'Set-Cookie': clearCookie(isSecure(req)) });
  }

  if (path === '/api/auth/me' && method === 'GET') {
    const s = await getSession(env, req);
    return json(200, { user: s ? s.user : null });
  }

  if (path === '/api/save' && method === 'GET') {
    const s = await getSession(env, req);
    if (!s) return fail(401, 'unauthorized', 'Bitte melde dich an.');
    const row = await env.DB.prepare('SELECT data, updated_at FROM pe_saves WHERE user_id = ?').bind(s.user.id).first();
    if (!row) return json(200, { save: null, updatedAt: null });
    try { return json(200, { save: JSON.parse(row.data), updatedAt: Number(row.updated_at) }); }
    catch { return json(200, { save: null, updatedAt: null }); }
  }

  if (path === '/api/save' && method === 'PUT') {
    if (!originAllowed(req)) return fail(403, 'forbidden_origin', 'Unerlaubte Herkunft der Anfrage.');
    const s = await getSession(env, req);
    if (!s) return fail(401, 'unauthorized', 'Bitte melde dich an.');
    const body = await readJson(req);
    const save = body?.save;
    if (!save || typeof save !== 'object' || Array.isArray(save)) return fail(400, 'bad_save', 'Ungültiger Spielstand.');
    if (save.version !== 1) return fail(400, 'bad_save', 'Unbekannte Spielstand-Version.');
    let raw;
    try { raw = JSON.stringify(save); } catch { return fail(400, 'bad_save', 'Spielstand nicht speicherbar.'); }
    if (raw.length > MAX_SAVE_BYTES) return fail(413, 'save_too_large', 'Spielstand ist zu groß.');
    const now = Date.now();
    await env.DB.prepare(`
      INSERT INTO pe_saves (user_id, data, updated_at) VALUES (?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`).bind(s.user.id, raw, now).run();
    return json(200, { ok: true, updatedAt: now });
  }

  if (path === '/api/escapes' && method === 'POST') {
    if (!originAllowed(req)) return fail(403, 'forbidden_origin', 'Unerlaubte Herkunft der Anfrage.');
    const s = await getSession(env, req);
    if (!s) return fail(401, 'unauthorized', 'Bitte melde dich an.');
    const body = await readJson(req);
    const { mapId, routeId, seconds } = body || {};
    if (!MAP_IDS.has(mapId)) return fail(400, 'bad_escape', 'Unbekannte Karte.');
    if (typeof routeId !== 'string' || !routeId || routeId.length > 48) return fail(400, 'bad_escape', 'Unbekannte Fluchtroute.');
    const secs = Math.max(1, Math.round(Number(seconds)));
    if (!Number.isFinite(secs) || secs > 5_000_000) return fail(400, 'bad_escape', 'Ungültige Zeit.');
    await env.DB.prepare('INSERT INTO pe_escapes (user_id, map_id, route_id, seconds, created_at) VALUES (?, ?, ?, ?, ?)').bind(s.user.id, mapId, routeId, secs, Date.now()).run();
    return json(201, { ok: true });
  }

  if (path === '/api/escapes' && method === 'GET') {
    const mapId = MAP_IDS.has(url.searchParams.get('map')) ? url.searchParams.get('map') : null;
    const stmt = mapId
      ? env.DB.prepare(`SELECT u.username AS name, e.map_id AS mapId, e.route_id AS routeId, e.seconds, e.created_at AS createdAt
          FROM pe_escapes e JOIN pe_users u ON u.id = e.user_id WHERE e.map_id = ? ORDER BY e.seconds ASC, e.created_at ASC LIMIT 20`).bind(mapId)
      : env.DB.prepare(`SELECT u.username AS name, e.map_id AS mapId, e.route_id AS routeId, e.seconds, e.created_at AS createdAt
          FROM pe_escapes e JOIN pe_users u ON u.id = e.user_id ORDER BY e.created_at DESC LIMIT 20`);
    const result = await stmt.all();
    const entries = (result.results || []).map((r) => ({ name: r.name, mapId: r.mapId, routeId: r.routeId, seconds: Number(r.seconds), createdAt: Number(r.createdAt) }));
    return json(200, { entries });
  }

  return fail(404, 'not_found', 'Unbekannter API-Endpunkt.');
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (url.pathname.startsWith('/api/')) {
        const res = await handleApi(request, env);
        return res || fail(404, 'not_found', 'Unbekannter API-Endpunkt.');
      }
      // Serve static client files through the platform assets binding when available.
      if (env && env.ASSETS && typeof env.ASSETS.fetch === 'function') {
        return await env.ASSETS.fetch(request);
      }
      return new Response('PIXEL ESCAPE API', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    } catch (err) {
      console.error('[worker] error', err?.stack || err);
      return fail(500, 'server_error', 'Interner Serverfehler.');
    }
  },
};
