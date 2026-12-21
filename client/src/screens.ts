// Auth & main-menu screens (DOM + animated canvas backdrops).
import type { AuthUser, GameData, SaveData } from './types';
import { drawPrisonThumb } from './sprites';
import { themeForMap, mapMeta } from './data';
import { fmtClock } from './game';
import { paintNamedIcon } from './icons';
import { isOfflineMode } from './api';

type AuthMode = 'login' | 'register';
export interface AuthCallbacks {
  onSubmit: (mode: AuthMode, username: string, password: string) => Promise<void>;
}
export interface AuthScreenHandle { setMode(mode: AuthMode): void; setError(msg: string): void; }

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, html?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (html !== undefined) e.innerHTML = html;
  return e;
}

export function renderAuthScreen(container: HTMLElement, cbs: AuthCallbacks): AuthScreenHandle {
  container.innerHTML = '';
  const offline = isOfflineMode();
  const canvas = el('canvas'); canvas.id = 'auth-canvas';
  container.appendChild(canvas);
  const wrap = el('div', 'auth-wrap');
  wrap.innerHTML = `
    <div class="auth-panel">
      <div class="auth-hero">
        <h1 class="auth-logo">PIXEL <span>ESCAPE</span></h1>
        <p class="auth-tag">Fünf Gefängnisse. Acht Wege hinaus. Ein Konto für alle.</p>
        <p class="auth-blurb">Arbeite tagsüber, schmuggle nachts, bastle Werkzeug, tausche, stehle, bestich – und finde deinen eigenen Weg in die Freiheit. Dein Fortschritt wird automatisch mit deinem Konto gespeichert. Du kannst so lange bleiben, wie du willst: nach jeder Flucht geht es endlos weiter.</p>
        <div class="auth-chips">
          <span class="chip">5 Gefängnisse</span>
          <span class="chip">40 Fluchtwege</span>
          <span class="chip">103 Rezepte</span>
          <span class="chip">100 NPCs</span>
          <span class="chip">155 Quests</span>
          <span class="chip">74 Achievements</span>
          <span class="chip">Autosave</span>
        </div>
      </div>
      <div class="auth-card" id="auth-card">
        <div class="auth-tabs" role="tablist">
          <button type="button" class="auth-tab active" id="tab-login" role="tab">Anmelden</button>
          <button type="button" class="auth-tab" id="tab-register" role="tab">Registrieren</button>
        </div>
        <form id="auth-form" autocomplete="on" novalidate>
          <div class="field">
            <label for="auth-username">Benutzername</label>
            <input id="auth-username" name="username" type="text" maxlength="16" autocomplete="username" autocapitalize="off" spellcheck="false" placeholder="z. B. Graustein12" />
          </div>
          <div class="field">
            <label for="auth-password">Passwort</label>
            <input id="auth-password" name="password" type="password" maxlength="64" autocomplete="current-password" placeholder="••••••••" />
            <div class="hint" id="auth-hint">Nur Benutzername und Passwort – keine E-Mail, keine Verifizierung.</div>
          </div>
          <div class="form-error" id="auth-error" role="alert"></div>
          <button type="submit" class="btn primary wide" id="auth-submit">Anmelden</button>
        </form>
        <div class="auth-note">${offline ? 'Offline auf diesem Gerät: Dein Konto und dein Spielstand bleiben lokal gespeichert – ohne Internet und ohne Server.' : 'Sessions bleiben ein Jahr gültig, dein Spielstand wird automatisch gespeichert.'}</div>
      </div>
    </div>`;
  container.appendChild(wrap);

  let mode: AuthMode = 'login';
  let busy = false;
  const form = wrap.querySelector<HTMLFormElement>('#auth-form')!;
  const userIn = wrap.querySelector<HTMLInputElement>('#auth-username')!;
  const passIn = wrap.querySelector<HTMLInputElement>('#auth-password')!;
  const errEl = wrap.querySelector<HTMLDivElement>('#auth-error')!;
  const submitBtn = wrap.querySelector<HTMLButtonElement>('#auth-submit')!;
  const hint = wrap.querySelector<HTMLDivElement>('#auth-hint')!;
  const tabLogin = wrap.querySelector<HTMLButtonElement>('#tab-login')!;
  const tabReg = wrap.querySelector<HTMLButtonElement>('#tab-register')!;

  const setError = (msg: string) => {
    errEl.textContent = msg;
    errEl.classList.remove('ok');
    if (msg) {
      wrap.classList.remove('shake');
      void wrap.offsetWidth;
      wrap.classList.add('shake');
    }
  };
  const setMode = (m: AuthMode) => {
    mode = m;
    tabLogin.classList.toggle('active', m === 'login');
    tabReg.classList.toggle('active', m === 'register');
    submitBtn.textContent = m === 'login' ? 'Anmelden' : 'Konto erstellen';
    passIn.autocomplete = m === 'login' ? 'current-password' : 'new-password';
    hint.textContent = m === 'login'
      ? 'Nur Benutzername und Passwort – keine E-Mail, keine Verifizierung.'
      : 'Wähle einen Namen (3–16 Zeichen) und ein Passwort mit 6–64 Zeichen.';
    setError('');
  };
  tabLogin.addEventListener('click', () => { setMode('login'); userIn.focus(); });
  tabReg.addEventListener('click', () => { setMode('register'); userIn.focus(); });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy) return;
    const username = userIn.value.trim();
    const password = passIn.value;
    if (!username || !password) { setError('Bitte fülle Benutzername und Passwort aus.'); (username ? passIn : userIn).focus(); return; }
    if (mode === 'register') {
      if (username.length < 3 || username.length > 16) { setError('Benutzername: 3–16 Zeichen, nur Buchstaben, Zahlen, _ oder -.'); userIn.focus(); return; }
      if (password.length < 6 || password.length > 64) { setError('Das Passwort muss 6 bis 64 Zeichen lang sein.'); passIn.focus(); return; }
    }
    busy = true; submitBtn.disabled = true;
    const oldLabel = submitBtn.textContent;
    submitBtn.textContent = mode === 'login' ? 'Melde an …' : 'Erstelle Konto …';
    try {
      await cbs.onSubmit(mode, username, password);
    } catch (err: any) {
      setError(err?.message || 'Etwas ist schiefgelaufen. Bitte versuche es erneut.');
      busy = false; submitBtn.disabled = false; submitBtn.textContent = oldLabel;
    }
  });

  setMode('login');
  setTimeout(() => userIn.focus(), 60);
  return { setMode: (m) => setMode(m), setError };
}

// ------------------------------------------------------------ animated backdrops
export function drawAuthBackdrop(canvas: HTMLCanvasElement, t: number): void {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = window.innerWidth, H = window.innerHeight;
  const pw = Math.round(W * dpr), ph = Math.round(H * dpr);
  if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // night sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#0a1226'); sky.addColorStop(0.55, '#101b36'); sky.addColorStop(1, '#060a14');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  // stars
  for (let i = 0; i < 70; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453 % 1 + 1) % 1 * W;
    const y = ((Math.sin(i * 78.233) * 43758.5453) % 1 + 1) % 1 * H * 0.42;
    const tw = 0.35 + 0.35 * Math.sin(t * (0.8 + (i % 5) * 0.23) + i);
    ctx.fillStyle = `rgba(210, 225, 255, ${tw})`;
    ctx.fillRect(x, y, i % 7 === 0 ? 2 : 1, i % 7 === 0 ? 2 : 1);
  }
  // moon
  const mx = W * 0.82, my = H * 0.16;
  const halo = ctx.createRadialGradient(mx, my, 0, mx, my, 140);
  halo.addColorStop(0, 'rgba(200, 220, 255, 0.28)'); halo.addColorStop(1, 'rgba(200, 220, 255, 0)');
  ctx.fillStyle = halo; ctx.fillRect(mx - 140, my - 140, 280, 280);
  ctx.fillStyle = '#dbe6ff'; ctx.beginPath(); ctx.arc(mx, my, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#b9c8ea'; ctx.beginPath(); ctx.arc(mx - 10, my - 6, 7, 0, Math.PI * 2); ctx.arc(mx + 12, my + 9, 5, 0, Math.PI * 2); ctx.arc(mx + 4, my - 14, 3.5, 0, Math.PI * 2); ctx.fill();

  // distant prison skyline
  ctx.fillStyle = '#0b1428';
  const baseY = H * 0.66;
  ctx.fillRect(0, baseY, W, H - baseY);
  const towers = [0.07, 0.27, 0.52, 0.74, 0.93];
  ctx.fillStyle = '#0e1a33';
  for (const tx of towers) {
    const x = W * tx;
    ctx.fillRect(x - 26, baseY - 190, 52, 190);
    ctx.fillRect(x - 36, baseY - 206, 72, 18);
    ctx.fillStyle = '#16264a'; ctx.fillRect(x - 18, baseY - 176, 14, 22); ctx.fillRect(x + 4, baseY - 176, 14, 22); ctx.fillStyle = '#0e1a33';
  }
  ctx.fillStyle = '#0c1730'; ctx.fillRect(0, baseY - 70, W, 70);

  // sweeping searchlight
  const sweep = Math.sin(t * 0.55) * 0.55 + Math.sin(t * 0.21 + 1) * 0.25;
  const sx = W * 0.5 + Math.sin(t * 0.31) * W * 0.28;
  const sy = baseY + 8;
  const ang = -Math.PI / 2 + sweep;
  const len = Math.max(W, H) * 0.95;
  const beam = ctx.createRadialGradient(sx, sy, 8, sx, sy, len);
  beam.addColorStop(0, 'rgba(255, 236, 170, 0.38)');
  beam.addColorStop(0.4, 'rgba(255, 236, 170, 0.13)');
  beam.addColorStop(1, 'rgba(255, 236, 170, 0)');
  ctx.save();
  ctx.fillStyle = beam;
  ctx.beginPath(); ctx.moveTo(sx, sy);
  ctx.lineTo(sx + Math.cos(ang - 0.2) * len, sy + Math.sin(ang - 0.2) * len);
  ctx.lineTo(sx + Math.cos(ang + 0.2) * len, sy + Math.sin(ang + 0.2) * len);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  // lamp fixture
  ctx.fillStyle = '#22345c'; ctx.fillRect(sx - 12, sy - 6, 24, 12); ctx.fillStyle = '#ffe9a8'; ctx.fillRect(sx - 7, sy - 3, 14, 6);

  // floating dust motes in the beam
  for (let i = 0; i < 26; i++) {
    const px = sx + Math.cos(ang) * (60 + (i * 53) % 320) + Math.sin(t * 0.7 + i) * 26;
    const py = sy + Math.sin(ang) * (60 + (i * 53) % 320) + Math.cos(t * 0.5 + i * 2) * 18;
    ctx.fillStyle = `rgba(255, 240, 190, ${0.25 + 0.25 * Math.sin(t * 1.3 + i)})`;
    ctx.fillRect(px, py, 2, 2);
  }

  // foreground bars (animated subtle swing)
  const barW = 22, gap = 46, off = ((t * 6) % gap);
  ctx.fillStyle = 'rgba(3, 6, 12, 0.92)';
  for (let x = -gap + off; x < W + gap; x += gap) ctx.fillRect(x, 0, barW, H);
  ctx.fillStyle = 'rgba(4, 8, 16, 0.95)';
  ctx.fillRect(0, H * 0.14, W, 16); ctx.fillRect(0, H * 0.52, W, 12);
  // bar highlights
  ctx.fillStyle = 'rgba(140, 170, 230, 0.12)';
  for (let x = -gap + off; x < W + gap; x += gap) ctx.fillRect(x + 4, 0, 3, H);
  // vignette
  const vig = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.25, W / 2, H / 2, Math.max(W, H) * 0.75);
  vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.62)');
  ctx.fillStyle = vig; ctx.fillRect(0, 0, W, H);
}

export function drawMenuBackdrop(canvas: HTMLCanvasElement, t: number): void {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = window.innerWidth, H = window.innerHeight;
  const pw = Math.round(W * dpr), ph = Math.round(H * dpr);
  if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0c1529'); g.addColorStop(0.6, '#101c36'); g.addColorStop(1, '#070c18');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // blueprint grid
  ctx.strokeStyle = 'rgba(98, 132, 200, 0.07)'; ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x < W; x += 44) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, H); }
  for (let y = 0; y < H; y += 44) { ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); }
  ctx.stroke();
  // giant faint blueprint plan
  ctx.save();
  ctx.translate(W * 0.5, H * 0.5);
  ctx.rotate(Math.sin(t * 0.08) * 0.03);
  ctx.strokeStyle = `rgba(79, 209, 197, ${0.13 + 0.04 * Math.sin(t * 0.5)})`;
  ctx.lineWidth = 2;
  const scale = Math.min(W, H) / 36;
  const rects: [number, number, number, number][] = [[-14, -9, 12, 6], [-14, -2, 12, 6], [-14, 5, 12, 6], [1, -9, 10, 5], [1, -3, 10, 5], [1, 3, 8, 8], [12, -9, 8, 9], [12, 1, 8, 10], [-14, 12, 34, 1.5], [-2, -12, 1.5, 28], [10, -12, 1.5, 28]];
  for (const [x, y, w, h] of rects) ctx.strokeRect(x * scale, y * scale, w * scale, h * scale);
  // dashed escape route
  ctx.setLineDash([9, 7]); ctx.lineDashOffset = -t * 26;
  ctx.strokeStyle = `rgba(240, 166, 56, ${0.5 + 0.2 * Math.sin(t * 1.2)})`; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(-10 * scale, 7 * scale); ctx.lineTo(-10 * scale, 15 * scale); ctx.lineTo(8 * scale, 15 * scale); ctx.lineTo(8 * scale, 4 * scale); ctx.lineTo(17 * scale, 4 * scale); ctx.lineTo(17 * scale, -11 * scale); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(240, 166, 56, 0.7)';
  ctx.beginPath(); ctx.arc(17 * scale, -11 * scale, 2 * scale, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // floating pixel dust
  for (let i = 0; i < 40; i++) {
    const x = ((Math.sin(i * 91.7) * 43758.5 % 1 + 1) % 1) * W;
    const y = ((Math.sin(i * 23.3 + t * 0.12) * 0.5 + 0.5) * H);
    ctx.fillStyle = `rgba(160, 200, 255, ${0.08 + 0.1 * Math.sin(t + i)})`;
    ctx.fillRect(x, y, 2, 2);
  }
  const vig = ctx.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.2, W / 2, H * 0.45, Math.max(W, H) * 0.7);
  vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = vig; ctx.fillRect(0, 0, W, H);
}

// ------------------------------------------------------------ menu
export interface MenuCallbacks {
  onPlay: () => void;
  onPrison: (mapId: string) => void;
  onNewGame: (mapId: string) => void;
  onLeaderboard: () => void;
  onHelp: () => void;
  onLogout: () => void;
  onToggleSound: () => void;
}
export function renderMenuScreen(container: HTMLElement, data: GameData, user: AuthUser, save: SaveData | null, saveAt: number | null, muted: boolean, cbs: MenuCallbacks): void {
  container.innerHTML = '';
  const offline = isOfflineMode();
  const canvas = el('canvas'); canvas.id = 'menu-canvas';
  container.appendChild(canvas);
  const wrap = el('div', 'menu-wrap');
  const currentMeta = save ? mapMeta(data, save.mapId) : null;
  const currentName = save ? (data.maps.get(save.mapId)?.name || save.mapId) : '';
  const savedStr = saveAt ? new Date(saveAt).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '–';
  const escapeCount = save ? Object.values(save.escapedByMap || {}).reduce((a, arr) => a + (arr?.length || 0), 0) : 0;

  const left = el('div', 'menu-card');
  left.innerHTML = `
    <div class="menu-user"><span>Angemeldet als <strong>${escapeHtml(user.username)}</strong></span><span class="pill ${offline ? 'warn' : 'ok'}">${offline ? 'Lokal' : 'Online'}</span></div>
    ${save ? `
      <div class="continue-box">
        <b>${escapeHtml(currentName)}</b> · Tag ${save.day} · ${fmtClock(save.minutes)} Uhr<br>
        Geld: ${save.money} $ · Heat: ${Math.round(save.map.heat)} · Fluchten gesamt: ${escapeCount}<br>
        Zuletzt gespeichert: ${savedStr}${currentMeta ? ` · ${escapeCount ? '' : 'noch keine Flucht – der erste Weg wartet.'}` : ''}
      </div>
      <div class="menu-buttons">
        <button class="btn primary wide" id="menu-continue">▶ Weiterspielen</button>
      </div>
      <hr class="hr">
    ` : `<div class="continue-box">Noch kein Spielstand vorhanden. Wähle rechts ein Gefängnis und starte dein erstes Abenteuer – dein Fortschritt wird automatisch gespeichert.</div>`}
    <div class="menu-buttons">
      <button class="btn" id="menu-board"><canvas class="menu-btn-icon" data-icon="ui_trophy" width="18" height="18"></canvas> Bestenliste</button>
      <button class="btn" id="menu-help"><canvas class="menu-btn-icon" data-icon="ui_info" width="18" height="18"></canvas> Hilfe &amp; Steuerung</button>
      <button class="btn" id="menu-sound"><canvas class="menu-btn-icon" data-icon="${muted ? 'ui_mute' : 'ui_sound'}" width="18" height="18"></canvas> Sound: ${muted ? 'Aus' : 'An'}</button>
      <button class="btn danger" id="menu-logout"><canvas class="menu-btn-icon" data-icon="ui_exit" width="18" height="18"></canvas> Abmelden</button>
    </div>
    <p class="small-text muted" style="margin-top:14px">${offline ? 'Dein Konto und dein Spielstand werden lokal auf diesem Gerät gespeichert. Nach einer Flucht kannst du endlos weiterspielen und alle 8 Wege pro Gefängnis ausprobieren.' : 'Dein Konto speichert den Spielstand automatisch. Eine Sitzung bleibt ein Jahr gültig und verlängert sich bei jedem Besuch. Nach einer Flucht kannst du endlos weiterspielen und alle 8 Wege pro Gefängnis ausprobieren.'}</p>
  `;

  const right = el('div', 'menu-card');
  right.innerHTML = `<h2>Gefängnisse</h2><p>Fünf Anstalten, jede mit eigenem Tagesplan, Wetter, Musik und acht Fluchtwegen. Klicke auf ein Gefängnis, um dorthin zu gehen${save ? ' (Verlegung: Werte, Geld, Inventar und Ruf bleiben – Zelle, Versteck und Fortschritt der neuen Karte starten frisch)' : ''}.</p><div class="prison-list" id="prison-list"></div>`;
  const list = right.querySelector<HTMLDivElement>('#prison-list')!;
  for (const meta of data.mapsIndex.maps) {
    const theme = themeForMap(data, meta.id);
    const idx = data.mapsIndex.order.indexOf(meta.id);
    const escaped = save?.escapedByMap?.[meta.id]?.length || 0;
    const isCurrent = !!save && save.mapId === meta.id;
    const card = el('div', `prison-card${isCurrent ? ' current' : ''}`);
    const thumb = document.createElement('canvas'); thumb.className = 'prison-thumb';
    drawPrisonThumb(thumb, meta.id, theme.preview, idx, theme.palette);
    const info = el('div');
    const stars = '★'.repeat(meta.difficulty) + '☆'.repeat(3 - meta.difficulty);
    info.innerHTML = `<div class="prison-name">${escapeHtml(meta.name)}</div>
      <div class="prison-meta"><span class="pill">${stars} ${escapeHtml(meta.short)}</span> · 8 Fluchtwege · ${escaped}/8 geschafft${isCurrent ? ' · <b style="color:#7fe3d6">aktueller Standort</b>' : ''}<br>${escapeHtml(meta.blurb)}</div>`;
    const btns = el('div', 'row');
    btns.style.flexDirection = 'column';
    if (isCurrent) {
      const cont = el('button', 'btn primary tiny', 'Weiterspielen');
      cont.addEventListener('click', () => { cbs.onPlay(); });
      const restart = el('button', 'btn ghost tiny', 'Neu starten');
      restart.title = 'Setzt dein Gefängnis komplett zurück (Werte, Inventar, Fortschritt).';
      restart.addEventListener('click', () => { cbs.onNewGame(meta.id); });
      btns.append(cont, restart);
    } else {
      const b = el('button', 'btn tiny', save ? 'Verlegen' : 'Starten');
      b.addEventListener('click', () => { cbs.onPrison(meta.id); });
      btns.append(b);
      if (save) {
        const n = el('button', 'btn ghost tiny', 'Neu');
        n.title = 'Neues Spiel in diesem Gefängnis (Konto-Fortschritt zurücksetzen).';
        n.addEventListener('click', () => { cbs.onNewGame(meta.id); });
        btns.append(n);
      }
    }
    card.append(thumb, info, btns);
    list.append(card);
  }
  const grid = el('div', 'menu-grid');
  grid.append(left, right);
  wrap.append(grid);
  container.appendChild(wrap);
  for (const c of wrap.querySelectorAll<HTMLCanvasElement>('canvas.menu-btn-icon')) {
    const name = c.dataset.icon;
    if (name) paintNamedIcon(c, name, 18);
  }

  // wire events
  wrap.querySelector('#menu-continue')?.addEventListener('click', () => cbs.onPlay());
  wrap.querySelector('#menu-board')?.addEventListener('click', () => cbs.onLeaderboard());
  wrap.querySelector('#menu-help')?.addEventListener('click', () => cbs.onHelp());
  wrap.querySelector('#menu-sound')?.addEventListener('click', () => cbs.onToggleSound());
  wrap.querySelector('#menu-logout')?.addEventListener('click', () => cbs.onLogout());
}

export function escapeHtml(s: string): string {
  return String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] as string));
}
