// Auth helpers: validation, bcrypt hashing, opaque session cookies, origin guard.
import bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'node:crypto';
import { db } from './db.js';

export const COOKIE_NAME = 'pe_session';
export const SESSION_TTL_MS = 365 * 24 * 60 * 60 * 1000; // one year, sliding
const BCRYPT_ROUNDS = 10;
const USERNAME_RE = /^[A-Za-z0-9_ÄÖÜäöüß-]{3,16}$/;

export function validateUsername(raw) {
  const username = typeof raw === 'string' ? raw.trim() : '';
  if (!username) return { error: 'empty_fields', message: 'Bitte fülle Benutzername und Passwort aus.' };
  if (!USERNAME_RE.test(username)) return { error: 'username_invalid', message: 'Benutzername: 3–16 Zeichen, nur Buchstaben, Zahlen, _ oder -.', username };
  return { username };
}

export function validatePassword(raw, forRegister) {
  const password = typeof raw === 'string' ? raw : '';
  if (!password) return { error: 'empty_fields', message: 'Bitte fülle Benutzername und Passwort aus.' };
  if (forRegister && (password.length < 6 || password.length > 64)) return { error: 'password_short', message: 'Das Passwort muss 6 bis 64 Zeichen lang sein.' };
  if (!forRegister && password.length > 64) return { error: 'wrong_password', message: 'Falsches Passwort.' };
  return { password };
}

export const hashPassword = (password) => bcrypt.hash(password, BCRYPT_ROUNDS);
export const verifyPassword = (password, hash) => bcrypt.compare(password, hash);

export const sha256 = (value) => createHash('sha256').update(value).digest('hex');

export function parseCookies(header) {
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

export function sessionCookie(token, secure) {
  const parts = [
    `${COOKIE_NAME}=${token}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
  ];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

export function clearCookie(secure) {
  const parts = [`${COOKIE_NAME}=`, 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0'];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

export function createSession(userId) {
  const token = randomBytes(32).toString('base64url');
  const now = Date.now();
  db.prepare('INSERT INTO pe_sessions (token_hash, user_id, created_at, last_seen, expires_at) VALUES (?, ?, ?, ?, ?)')
    .run(sha256(token), userId, now, now, now + SESSION_TTL_MS);
  return token;
}

/** Returns {user, tokenHash} or null. Slides expiry when the session was last used > 1 day ago. */
export function getSession(req) {
  const cookies = parseCookies(req.headers?.cookie);
  const token = cookies[COOKIE_NAME];
  if (!token || token.length < 20) return null;
  const tokenHash = sha256(token);
  const row = db.prepare(`
    SELECT s.token_hash, s.last_seen, s.expires_at, u.id, u.username
    FROM pe_sessions s JOIN pe_users u ON u.id = s.user_id WHERE s.token_hash = ?
  `).get(tokenHash);
  if (!row) return null;
  const now = Date.now();
  if (now > Number(row.expires_at)) {
    db.prepare('DELETE FROM pe_sessions WHERE token_hash = ?').run(tokenHash);
    return null;
  }
  if (now - Number(row.last_seen) > 24 * 60 * 60 * 1000) {
    db.prepare('UPDATE pe_sessions SET last_seen = ?, expires_at = ? WHERE token_hash = ?').run(now, now + SESSION_TTL_MS, tokenHash);
  }
  return { user: { id: Number(row.id), username: row.username }, tokenHash };
}

export function destroySession(tokenHash) {
  db.prepare('DELETE FROM pe_sessions WHERE token_hash = ?').run(tokenHash);
  db.prepare('DELETE FROM pe_sessions WHERE expires_at < ?').run(Date.now());
}

export function isSecureRequest(req) {
  return req.secure || String(req.headers?.['x-forwarded-proto'] || '').split(',')[0].trim() === 'https';
}

/** Blocks cross-site writes (CSRF hardening) while allowing curl/tests without an Origin header. */
export function originAllowed(req) {
  const method = (req.method || 'GET').toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;
  const origin = req.headers?.origin;
  if (!origin) return true;
  // Reverse proxies / preview tunnels may rewrite the Host header, but browsers still mark same-origin requests.
  const fetchSite = String(req.headers?.['sec-fetch-site'] || '').toLowerCase();
  if (fetchSite === 'same-origin') return true;
  try {
    const host = new URL(origin).host;
    const allowed = new Set([req.headers?.host, req.headers?.['x-forwarded-host']].filter(Boolean));
    return allowed.has(host);
  } catch { return false; }
}
