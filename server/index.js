// PIXEL ESCAPE – Express 5 API + static hosting for the built client (dist/).
import express from 'express';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { db, dbFileForLog } from './db.js';
import {
  validateUsername, validatePassword, hashPassword, verifyPassword, createSession, getSession,
  destroySession, sessionCookie, clearCookie, isSecureRequest, originAllowed, COOKIE_NAME,
} from './auth.js';

const PORT = Number(process.env.PORT) || 3000;
const DIST = join(process.cwd(), 'dist');
const MAP_IDS = new Set(['stadt', 'hochsicherheit', 'insel', 'wueste', 'schnee']);
const MAX_SAVE_BYTES = 220 * 1024;
const USER_AGENT_NOTE = 'PIXEL ESCAPE server';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '320kb' }));

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'same-origin');
  if (req.path.startsWith('/api/')) res.setHeader('Cache-Control', 'private, no-store');
  next();
});

// ---------- API helpers
const fail = (res, status, code, message) => res.status(status).json({ error: code, message });
const publicUser = (u) => ({ id: u.id, username: u.username });
const authUser = (req) => getSession(req);
const mapRow = (r) => ({ id: Number(r.id), username: r.username });

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: USER_AGENT_NOTE, time: new Date().toISOString() });
});

// ---------- Auth (username + password only)
app.post('/api/auth/register', async (req, res) => {
  if (!originAllowed(req)) return fail(res, 403, 'forbidden_origin', 'Unerlaubte Herkunft der Anfrage.');
  const { username, password } = req.body || {};
  const u = validateUsername(username);
  if (u.error) return fail(res, 400, u.error, u.message);
  const p = validatePassword(password, true);
  if (p.error) return fail(res, 400, p.error, p.message);
  const lower = u.username.toLowerCase();
  const existing = db.prepare('SELECT id FROM pe_users WHERE username_lower = ?').get(lower);
  if (existing) return fail(res, 409, 'name_taken', 'Dieser Benutzername ist bereits vergeben.');
  let hash;
  try { hash = await hashPassword(p.password); } catch { return fail(res, 500, 'server_error', 'Registrierung fehlgeschlagen. Bitte versuche es erneut.'); }
  let info;
  try {
    info = db.prepare('INSERT INTO pe_users (username, username_lower, password_hash, created_at) VALUES (?, ?, ?, ?)').run(u.username, lower, hash, Date.now());
  } catch {
    return fail(res, 409, 'name_taken', 'Dieser Benutzername ist bereits vergeben.');
  }
  const userId = Number(info.lastInsertRowid);
  const token = createSession(userId);
  res.setHeader('Set-Cookie', sessionCookie(token, isSecureRequest(req)));
  res.status(201).json({ user: { id: userId, username: u.username } });
});

app.post('/api/auth/login', async (req, res) => {
  if (!originAllowed(req)) return fail(res, 403, 'forbidden_origin', 'Unerlaubte Herkunft der Anfrage.');
  const { username, password } = req.body || {};
  const name = typeof username === 'string' ? username.trim() : '';
  const pw = typeof password === 'string' ? password : '';
  if (!name || !pw) return fail(res, 400, 'empty_fields', 'Bitte fülle Benutzername und Passwort aus.');
  const row = db.prepare('SELECT id, username, password_hash FROM pe_users WHERE username_lower = ?').get(name.toLowerCase());
  if (!row) return fail(res, 404, 'user_not_found', 'Kein Konto mit diesem Benutzernamen.');
  const ok = await verifyPassword(pw, row.password_hash);
  if (!ok) return fail(res, 401, 'wrong_password', 'Falsches Passwort.');
  const token = createSession(Number(row.id));
  res.setHeader('Set-Cookie', sessionCookie(token, isSecureRequest(req)));
  res.json({ user: mapRow(row) });
});

app.post('/api/auth/logout', (req, res) => {
  if (!originAllowed(req)) return fail(res, 403, 'forbidden_origin', 'Unerlaubte Herkunft der Anfrage.');
  const s = authUser(req);
  if (s) destroySession(s.tokenHash);
  res.setHeader('Set-Cookie', clearCookie(isSecureRequest(req)));
  res.json({ ok: true });
});

app.get('/api/auth/me', (req, res) => {
  const s = authUser(req);
  res.json({ user: s ? publicUser(s.user) : null });
});

// ---------- Save game (account-bound autosave)
app.get('/api/save', (req, res) => {
  const s = authUser(req);
  if (!s) return fail(res, 401, 'unauthorized', 'Bitte melde dich an.');
  const row = db.prepare('SELECT data, updated_at FROM pe_saves WHERE user_id = ?').get(s.user.id);
  if (!row) return res.json({ save: null, updatedAt: null });
  try {
    res.json({ save: JSON.parse(row.data), updatedAt: Number(row.updated_at) });
  } catch {
    res.json({ save: null, updatedAt: null });
  }
});

app.put('/api/save', (req, res) => {
  if (!originAllowed(req)) return fail(res, 403, 'forbidden_origin', 'Unerlaubte Herkunft der Anfrage.');
  const s = authUser(req);
  if (!s) return fail(res, 401, 'unauthorized', 'Bitte melde dich an.');
  const save = req.body?.save;
  if (!save || typeof save !== 'object' || Array.isArray(save)) return fail(res, 400, 'bad_save', 'Ungültiger Spielstand.');
  if (save.version !== 1) return fail(res, 400, 'bad_save', 'Unbekannte Spielstand-Version.');
  let json;
  try { json = JSON.stringify(save); } catch { return fail(res, 400, 'bad_save', 'Spielstand nicht speicherbar.'); }
  if (json.length > MAX_SAVE_BYTES) return fail(res, 413, 'save_too_large', 'Spielstand ist zu groß.');
  const now = Date.now();
  db.prepare(`
    INSERT INTO pe_saves (user_id, data, updated_at) VALUES (?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at
  `).run(s.user.id, json, now);
  res.json({ ok: true, updatedAt: now });
});

// ---------- Escape leaderboard
app.post('/api/escapes', (req, res) => {
  if (!originAllowed(req)) return fail(res, 403, 'forbidden_origin', 'Unerlaubte Herkunft der Anfrage.');
  const s = authUser(req);
  if (!s) return fail(res, 401, 'unauthorized', 'Bitte melde dich an.');
  const { mapId, routeId, seconds } = req.body || {};
  if (!MAP_IDS.has(mapId)) return fail(res, 400, 'bad_escape', 'Unbekannte Karte.');
  if (typeof routeId !== 'string' || !routeId || routeId.length > 48) return fail(res, 400, 'bad_escape', 'Unbekannte Fluchtroute.');
  const secs = Math.max(1, Math.round(Number(seconds)));
  if (!Number.isFinite(secs) || secs > 5_000_000) return fail(res, 400, 'bad_escape', 'Ungültige Zeit.');
  db.prepare('INSERT INTO pe_escapes (user_id, map_id, route_id, seconds, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(s.user.id, mapId, routeId, secs, Date.now());
  res.status(201).json({ ok: true });
});

app.get('/api/escapes', (req, res) => {
  const mapId = typeof req.query.map === 'string' && MAP_IDS.has(req.query.map) ? req.query.map : null;
  const rows = mapId
    ? db.prepare(`
        SELECT u.username AS name, e.map_id AS mapId, e.route_id AS routeId, e.seconds, e.created_at AS createdAt
        FROM pe_escapes e JOIN pe_users u ON u.id = e.user_id
        WHERE e.map_id = ? ORDER BY e.seconds ASC, e.created_at ASC LIMIT 20`).all(mapId)
    : db.prepare(`
        SELECT u.username AS name, e.map_id AS mapId, e.route_id AS routeId, e.seconds, e.created_at AS createdAt
        FROM pe_escapes e JOIN pe_users u ON u.id = e.user_id
        ORDER BY e.created_at DESC LIMIT 20`).all();
  res.json({ entries: rows.map((r) => ({ name: r.name, mapId: r.mapId, routeId: r.routeId, seconds: Number(r.seconds), createdAt: Number(r.createdAt) })) });
});

app.use('/api', (_req, res) => fail(res, 404, 'not_found', 'Unbekannter API-Endpunkt.'));

// ---------- Static client (built with `npm run build`)
if (existsSync(DIST)) {
  app.use(express.static(DIST, {
    index: 'index.html',
    setHeaders(res, filePath) {
      if (filePath.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache');
      else if (filePath.includes(`${join(DIST, 'assets')}`)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      else res.setHeader('Cache-Control', 'no-cache');
    },
  }));
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(join(DIST, 'index.html'));
  });
} else {
  app.get('/', (_req, res) => {
    res.status(503).type('text/plain; charset=utf-8').send('PIXEL ESCAPE: Der Client ist noch nicht gebaut. Bitte zuerst „npm run build“ ausführen (oder „npm start“, das baut automatisch).');
  });
}

// JSON error handler (bad JSON, payload too large, unexpected errors)
app.use((err, req, res, _next) => {
  if (res.headersSent) return;
  if (err?.type === 'entity.too.large') return fail(res, 413, 'save_too_large', 'Anfrage ist zu groß.');
  if (err?.type === 'entity.parse.failed' || err instanceof SyntaxError) return fail(res, 400, 'bad_request', 'Ungültige Anfrage.');
  console.error('[server] error', err?.message || err);
  fail(res, 500, 'server_error', 'Interner Serverfehler.');
});

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`PIXEL ESCAPE server läuft auf http://localhost:${PORT}`);
  console.log(`SQLite-Datei: ${dbFileForLog}`);
});
server.on('error', (e) => {
  console.error('[server] listen error', e.message);
  process.exit(1);
});

process.on('SIGINT', () => { try { db.close(); } catch {} server.close(() => process.exit(0)); });
process.on('SIGTERM', () => { try { db.close(); } catch {} server.close(() => process.exit(0)); });
