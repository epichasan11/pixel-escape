// App shell: auth/menu routing, game lifecycle, HUD, modal stack, input & save handling.
import { api, ApiError, isOfflineMode } from './api';
import { audio } from './audio';
import { Input } from './input';
import { Game, createNewSave, transferSaveToMap, fmtClock } from './game';
import type { GameHooks, ToastKind } from './game';
import { Renderer } from './render';
import { renderAuthScreen, renderMenuScreen, drawAuthBackdrop, drawMenuBackdrop } from './screens';
import * as M from './modals';
import { paintNamedIcon, paintItemIcon } from './icons';
import { applySettings, getSettings, keyLabel } from './settings';
import type { AuthUser, GameData, SaveData } from './types';
import type { AchievementDef } from './types';

export interface ModalCtx {
  root: HTMLElement;
  body: HTMLElement;
  foot: HTMLElement;
  setTitle(title: string, subtitle?: string): void;
  setBody(content: HTMLElement | string | null): void;
  setFooter(content: HTMLElement | null): void;
  close(): void;
}
export interface ModalOptions {
  title: string;
  subtitle?: string;
  size?: 'narrow' | 'normal' | 'wide';
  closable?: boolean;
  kind?: string;
  onClose?: () => void;
  build: (ctx: ModalCtx) => void;
}
interface ModalEntry {
  el: HTMLElement; ctx: ModalCtx; closable: boolean; kind?: string; onClose?: () => void;
}

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

export class App {
  data: GameData;
  user: AuthUser | null = null;
  save: SaveData | null = null;
  saveAt: number | null = null;
  game: Game | null = null;
  renderer!: Renderer;
  input = new Input();
  screen: 'boot' | 'auth' | 'menu' | 'game' = 'boot';
  modals: ModalEntry[] = [];
  saving = false;

  private authEl = $<HTMLElement>('screen-auth');
  private menuEl = $<HTMLElement>('screen-menu');
  private gameEl = $<HTMLElement>('screen-game');
  private globalModal = $<HTMLElement>('global-modal');
  private canvas = $<HTMLCanvasElement>('game-canvas');
  private minimap = $<HTMLCanvasElement>('minimap');
  private toastRoot = $<HTMLElement>('toast-root');
  private screenFlash = $<HTMLElement>('screen-flash');
  private fadeEl = $<HTMLElement>('fade');
  private fadeText = $<HTMLElement>('fade-text');
  private els = {
    day: $<HTMLElement>('hud-day'), clock: $<HTMLElement>('hud-clock'), period: $<HTMLElement>('hud-period'),
    weather: $<HTMLElement>('hud-weather'), location: $<HTMLElement>('hud-location'), money: $<HTMLElement>('hud-money'),
    hpFill: $<HTMLElement>('hud-hp-fill'), hpNum: $<HTMLElement>('hud-hp-num'), stFill: $<HTMLElement>('hud-st-fill'),
    stNum: $<HTMLElement>('hud-st-num'), heatFill: $<HTMLElement>('hud-heat-fill'), heatNum: $<HTMLElement>('hud-heat-num'),
    stats: $<HTMLElement>('hud-stats'), zoneWarn: $<HTMLElement>('hud-zone-warning'), saveInd: $<HTMLElement>('hud-save'),
    routeTitle: $<HTMLElement>('route-title'), routeSteps: $<HTMLElement>('route-steps'),
    tipText: $<HTMLElement>('tip-text'), radioText: $<HTMLElement>('radio-text'),
    actionBar: $<HTMLElement>('action-bar'), actionLabel: $<HTMLElement>('action-label'), actionFill: $<HTMLElement>('action-fill'),
    soundBtn: $<HTMLButtonElement>('btn-toggle-sound'),
    phaseIcon: $<HTMLCanvasElement>('hud-phase-icon'), moneyIcon: $<HTMLCanvasElement>('hud-money-icon'),
    hpIcon: $<HTMLCanvasElement>('hud-hp-icon'), stIcon: $<HTMLCanvasElement>('hud-st-icon'), heatIcon: $<HTMLCanvasElement>('hud-heat-icon'),
    questBody: $<HTMLElement>('quest-tracker-body'), hotbar: $<HTMLElement>('hotbar'), achRoot: $<HTMLElement>('achievement-root'),
  };
  private lastPhase = '';
  private hotbarSig = '';
  private lastHoverBtn: HTMLElement | null = null;
  private lastFrame = 0;
  private menuMusicArmed = false;
  private hudAcc = 0;
  private saveHideTimer = 0;
  private flashTimer = 0;
  private tipBannerTimer = 0;
  private touchStick: HTMLElement | null = null;
  private touchKnob: HTMLElement | null = null;
  private touchStickPointer: number | null = null;

  constructor(data: GameData) {
    this.data = data;
  }

  // ------------------------------------------------------------ boot
  async init(): Promise<void> {
    this.renderer = new Renderer(this.canvas, this.minimap);
    audio.setMuted(audio.muted, false);
    applySettings();
    this.initTouchUi();
    this.paintHudIcons();
    this.bindKeys();
    this.bindHud();
    this.bindGlobalButtonFx();
    requestAnimationFrame(this.loop);
    this.authEl.classList.add('hidden');
    this.menuEl.classList.add('hidden');
    this.gameEl.classList.add('hidden');
    try {
      const me = await api.me();
      if (me.user) { this.user = me.user; await this.loadSave(); this.showMenu(); }
      else this.showAuth();
    } catch {
      this.showAuth('Server nicht erreichbar. Bitte prüfe deine Verbindung und lade die Seite neu.');
    }
  }

  private async loadSave(): Promise<void> {
    try {
      const res = await api.getSave();
      if (res.save && res.save.version === 1 && this.data.maps.has(res.save.mapId)) {
        this.save = res.save; this.saveAt = res.updatedAt;
      } else { this.save = null; this.saveAt = null; }
    } catch { this.save = null; this.saveAt = null; }
  }

  // ------------------------------------------------------------ screens
  showAuth(message?: string): void {
    this.screen = 'auth';
    this.closeAllModals();
    this.game = null; this.save = null; this.saveAt = null;
    this.input.clear();
    audio.stopMusic();
    this.menuEl.classList.add('hidden'); this.gameEl.classList.add('hidden'); this.authEl.classList.remove('hidden');
    const handle = renderAuthScreen(this.authEl, {
      onSubmit: async (mode, username, password) => {
        audio.unlock();
        const res = mode === 'login' ? await api.login(username, password) : await api.register(username, password);
        this.user = res.user;
        await this.loadSave();
        audio.sfx('success');
        this.showMenu();
      },
    });
    if (message) handle.setError(message);
  }

  showMenu(): void {
    if (!this.user) { this.showAuth(); return; }
    this.screen = 'menu';
    this.game = null; this.input.clear();
    this.authEl.classList.add('hidden'); this.gameEl.classList.add('hidden'); this.menuEl.classList.remove('hidden');
    // Menu music starts on the first user gesture (browsers block audio before that).
    this.armMenuMusic();
    const render = () => {
      if (!this.user) return;
      renderMenuScreen(this.menuEl, this.data, this.user, this.save, this.saveAt, audio.muted, {
        onPlay: () => { audio.unlock(); if (this.save) this.startGame(this.save); else this.showMenu(); },
        onPrison: (mapId) => this.handlePrisonSelect(mapId),
        onNewGame: (mapId) => this.handleNewGame(mapId),
        onLeaderboard: () => M.openLeaderboardModal(this, 'alle'),
        onHelp: () => M.openHelpModal(this),
        onLogout: () => { void this.logout(); },
        onToggleSound: () => { this.toggleSound(); render(); },
      });
    };
    render();
  }

  private armMenuMusic(): void {
    if (this.menuMusicArmed) return;
    this.menuMusicArmed = true;
    const start = () => {
      window.removeEventListener('pointerdown', start, true);
      window.removeEventListener('keydown', start, true);
      this.menuMusicArmed = false;
      if (this.screen !== 'menu' || audio.muted) return;
      audio.unlock();
      audio.startMusic('menu', this.data.music.stadt);
    };
    window.addEventListener('pointerdown', start, true);
    window.addEventListener('keydown', start, true);
  }

  private handlePrisonSelect(mapId: string): void {
    const target = this.data.mapsIndex.maps.find((m) => m.id === mapId);
    if (!target) return;
    if (!this.save) { this.startNewGame(mapId); return; }
    if (this.save.mapId === mapId) { this.startGame(this.save); return; }
    const cur = this.data.maps.get(this.save.mapId);
    M.openConfirmModal(this, {
      title: 'Verlegung beantragen?',
      text: `Du wirst von „${cur?.name || this.save.mapId}“ nach „${target.name}“ verlegt.\n\nDeine Werte, dein Geld, dein Inventar, Ruf und offene Aufträge kommen mit. Zellversteck, Zelleinrichtung, entdeckte Räume und der Fortschritt der neuen Karte starten frisch. Deine bisherigen Fluchten bleiben erhalten.`,
      confirmLabel: 'Verlegen',
      onConfirm: () => {
        if (!this.save) return;
        const next = transferSaveToMap(this.data, this.save, mapId);
        this.save = next;
        this.startGame(next);
      },
    });
  }
  private handleNewGame(mapId: string): void {
    if (!this.save) { this.startNewGame(mapId); return; }
    const cur = this.data.maps.get(this.save.mapId);
    M.openConfirmModal(this, {
      title: 'Neues Spiel starten?',
      text: `Ein neues Spiel setzt dein Konto komplett zurück: Werte, Geld, Inventar, Ruf, Aufträge, Zellendeko und alle Fluchtfortschritte gehen verloren. Dein aktueller Spielstand in „${cur?.name || this.save.mapId}“ wird überschrieben.`,
      confirmLabel: 'Alles zurücksetzen & neu starten',
      danger: true,
      onConfirm: () => { this.save = null; this.startNewGame(mapId); },
    });
  }
  private startNewGame(mapId: string): void {
    const save = createNewSave(this.data, mapId);
    this.save = save;
    this.startGame(save);
  }

  startGame(save: SaveData): void {
    this.closeAllModals();
    this.save = save;
    this.game = new Game(this.data, save, this.makeHooks());
    this.screen = 'game';
    this.input.clear();
    this.syncTouchRun();
    this.authEl.classList.add('hidden'); this.menuEl.classList.add('hidden'); this.gameEl.classList.remove('hidden');
    this.renderer.resize();
    audio.unlock();
    if (!audio.muted) audio.startMusic(this.game.map.id, this.data.music[this.game.map.id]); else audio.stopMusic();
    this.setSoundIcon();
    this.lastFrame = performance.now();
    this.refreshHud();
    if (!save.introSeen && this.game.map.id === save.mapId) M.openIntroModal(this);
    void this.saveNow(false);
  }

  runAfterEscape(): void {
    this.refreshHud();
    void this.saveNow(false);
  }

  private makeHooks(): GameHooks {
    return {
      toast: (text, kind) => this.toast(text, kind),
      refresh: () => this.refreshHud(),
      openDialog: (npcId) => M.openDialogModal(this, npcId),
      openShop: () => M.openShopModal(this),
      openLore: (kind, entry) => M.openLoreModal(this, kind, entry),
      openCell: () => M.openCellModal(this),
      openPlan: () => M.openPlanModal(this),
      openJail: (info) => M.openJailModal(this, info),
      openEscape: (info) => M.openEscapeModal(this, info),
      autosave: () => { void this.saveNow(false); },
      shake: (n) => { if (this.game) this.game.shake = Math.max(this.game.shake, n); },
      flash: (color, ms) => this.flash(color, ms),
      openTransfer: (mapId) => {
        if (!this.save) return;
        const next = transferSaveToMap(this.data, this.save, mapId);
        this.save = next;
        this.startGame(next);
        this.toast('Verlegung in die Hochsicherheitsanstalt! Dein Ruf und Inventar kommen mit.', 'bad');
      },
    };
  }

  private initTouchUi(): void {
    const forceTouch = new URLSearchParams(location.search).has('touch');
    const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(any-pointer: coarse)').matches;
    const native = location.protocol === 'app:' || location.protocol === 'capacitor:';
    const touchCapable = forceTouch || coarse || native;
    document.body.classList.toggle('touch-ui', touchCapable);
    if (!touchCapable) return;

    const stick = document.getElementById('touch-stick');
    const knob = document.getElementById('touch-knob');
    if (stick && knob) {
      this.touchStick = stick; this.touchKnob = knob;
      const update = (e: PointerEvent) => {
        const rect = stick.getBoundingClientRect();
        const max = Math.max(22, rect.width * 0.28);
        const dx = e.clientX - (rect.left + rect.width / 2);
        const dy = e.clientY - (rect.top + rect.height / 2);
        const dist = Math.hypot(dx, dy);
        const k = dist > max ? max / dist : 1;
        const ox = dx * k, oy = dy * k;
        knob.style.transform = `translate(${ox.toFixed(1)}px, ${oy.toFixed(1)}px)`;
        if (dist < 7) { this.input.setStick(0, 0); return; }
        const len = Math.hypot(ox, oy) || 1;
        const strength = Math.min(1, Math.max(0.25, (dist / max - 0.08) / 0.8));
        this.input.setStick((ox / len) * strength, (oy / len) * strength);
      };
      const end = (e: PointerEvent) => {
        if (this.touchStickPointer !== e.pointerId) return;
        this.touchStickPointer = null;
        stick.classList.remove('active');
        knob.style.transform = 'translate(0px, 0px)';
        this.input.setStick(0, 0);
      };
      stick.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.touchStickPointer = e.pointerId;
        try { stick.setPointerCapture(e.pointerId); } catch { /* ignore */ }
        stick.classList.add('active');
        update(e);
      });
      stick.addEventListener('pointermove', (e) => { if (this.touchStickPointer === e.pointerId) { e.preventDefault(); update(e); } });
      stick.addEventListener('pointerup', end);
      stick.addEventListener('pointercancel', end);
      stick.addEventListener('lostpointercapture', end);
      stick.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    for (const btn of document.querySelectorAll<HTMLButtonElement>('.touch-btn[data-touch-key]')) {
      const key = btn.dataset.touchKey;
      if (!key) continue;
      const release = () => { btn.classList.remove('pressed'); this.input.releaseVirtual(key); };
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        try { btn.setPointerCapture(e.pointerId); } catch { /* ignore */ }
        btn.classList.add('pressed');
        this.input.pressVirtual(key);
      });
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('lostpointercapture', release);
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    const runBtn = document.getElementById('touch-run');
    runBtn?.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.input.setVirtualRun(!this.input.runningVirtual);
      this.syncTouchRun();
      audio.sfx('click');
    });
    this.syncTouchRun();
  }

  private syncTouchRun(): void {
    const runBtn = document.getElementById('touch-run');
    if (!runBtn) return;
    const on = this.input.runningVirtual;
    runBtn.classList.toggle('active', on);
    runBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    const label = runBtn.querySelector<HTMLElement>('.touch-btn-label');
    if (label) label.textContent = on ? 'Rennen an' : 'Rennen';
  }

  private paintHudIcons(): void {
    paintNamedIcon(this.els.phaseIcon, 'ui_sun', 24);
    paintNamedIcon(this.els.moneyIcon, 'ui_coin', 18);
    paintNamedIcon(this.els.hpIcon, 'ui_heart', 18);
    paintNamedIcon(this.els.stIcon, 'ui_bolt', 18);
    paintNamedIcon(this.els.heatIcon, 'ui_heat', 18);
    for (const c of document.querySelectorAll<HTMLCanvasElement>('#hud canvas.hud-btn-icon')) {
      const name = c.dataset.icon;
      if (name) paintNamedIcon(c, name, 20);
    }
  }
  private bindGlobalButtonFx(): void {
    document.addEventListener('pointerover', (e) => {
      const b = (e.target as HTMLElement | null)?.closest?.('button') as HTMLButtonElement | null;
      if (!b || b.disabled || b === this.lastHoverBtn || e.pointerType === 'touch') return;
      this.lastHoverBtn = b;
      audio.sfx('hover');
    });
    document.addEventListener('pointerdown', (e) => {
      const b = (e.target as HTMLElement | null)?.closest?.('button') as HTMLButtonElement | null;
      if (b && !b.disabled) audio.sfx('click');
    });
  }

  // ------------------------------------------------------------ modals
  openModal(opts: ModalOptions): { close: () => void } {
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    const modal = document.createElement('div');
    modal.className = 'modal' + (opts.size === 'wide' ? ' wide' : opts.size === 'narrow' ? ' narrow' : '');
    const head = document.createElement('div'); head.className = 'modal-head';
    const ht = document.createElement('div');
    const h2 = document.createElement('h2'); h2.textContent = opts.title;
    const sub = document.createElement('div'); sub.className = 'sub'; sub.textContent = opts.subtitle || '';
    if (!opts.subtitle) sub.style.display = 'none';
    ht.append(h2, sub);
    head.append(ht);
    const body = document.createElement('div'); body.className = 'modal-body';
    const foot = document.createElement('div'); foot.className = 'modal-foot hidden';
    modal.append(head, body, foot);
    backdrop.append(modal);
    let entry: ModalEntry;
    const ctx: ModalCtx = {
      root: modal, body, foot,
      setTitle: (title, subtitle) => { h2.textContent = title; sub.textContent = subtitle || ''; sub.style.display = subtitle ? '' : 'none'; },
      setBody: (content) => {
        body.innerHTML = '';
        if (typeof content === 'string') body.innerHTML = content;
        else if (content) body.append(content);
        body.scrollTop = 0;
      },
      setFooter: (content) => {
        foot.innerHTML = '';
        if (content) { foot.classList.remove('hidden'); foot.append(content); }
        else foot.classList.add('hidden');
      },
      close: () => this.closeModal(entry),
    };
    entry = { el: backdrop, ctx, closable: opts.closable !== false, kind: opts.kind, onClose: opts.onClose };
    if (entry.closable) {
      const x = document.createElement('button');
      x.className = 'modal-close'; x.type = 'button'; x.innerHTML = '✕'; x.title = 'Schließen (ESC)';
      x.addEventListener('click', () => ctx.close());
      head.append(x);
    }
    backdrop.addEventListener('pointerdown', (e) => { if (e.target === backdrop && entry.closable) ctx.close(); });
    this.globalModal.append(backdrop);
    this.modals.push(entry);
    this.syncModalState();
    try {
      opts.build(ctx);
    } catch (err) {
      console.error('[modal build]', err);
      ctx.setBody('<p class="form-error">Dieses Fenster konnte nicht geöffnet werden.</p>');
    }
    return { close: () => this.closeModal(entry) };
  }
  private closeModal(entry: ModalEntry): void {
    const idx = this.modals.indexOf(entry);
    if (idx < 0) return;
    this.modals.splice(idx, 1);
    entry.el.remove();
    try { entry.onClose?.(); } catch (err) { console.error(err); }
    this.syncModalState();
    this.refreshHud();
    audio.sfx('close');
  }
  closeAllModals(): void {
    for (const m of [...this.modals].reverse()) {
      const idx = this.modals.indexOf(m);
      if (idx >= 0) this.modals.splice(idx, 1);
      m.el.remove();
      try { m.onClose?.(); } catch { /* ignore */ }
    }
    this.syncModalState();
  }
  private syncModalState(): void {
    const blocked = this.modals.length > 0;
    if (this.game) this.game.uiBlocked = blocked;
    audio.setPaused(blocked && this.screen === 'game');
  }

  // ------------------------------------------------------------ HUD
  private bindHud(): void {
    const blurThen = (fn: () => void) => (e: Event) => { (e.currentTarget as HTMLElement).blur(); fn(); };
    $<HTMLButtonElement>('btn-open-inv').addEventListener('click', blurThen(() => { audio.sfx('click'); M.openInventoryModal(this); }));
    $<HTMLButtonElement>('btn-open-craft').addEventListener('click', blurThen(() => { audio.sfx('click'); M.openCraftModal(this); }));
    $<HTMLButtonElement>('btn-open-map').addEventListener('click', blurThen(() => { audio.sfx('click'); M.openMapModal(this, 'map'); }));
    $<HTMLButtonElement>('btn-open-quests').addEventListener('click', blurThen(() => { audio.sfx('click'); M.openQuestsModal(this); }));
    $<HTMLButtonElement>('btn-open-achievements').addEventListener('click', blurThen(() => { audio.sfx('click'); M.openAchievementsModal(this); }));
    $<HTMLButtonElement>('btn-open-pause').addEventListener('click', blurThen(() => { audio.sfx('click'); M.openPauseModal(this); }));
    $<HTMLButtonElement>('btn-toggle-sound').addEventListener('click', blurThen(() => this.toggleSound()));
    $<HTMLButtonElement>('route-plan-btn').addEventListener('click', blurThen(() => { audio.sfx('click'); M.openPlanModal(this); }));
    $<HTMLButtonElement>('quest-log-btn').addEventListener('click', blurThen(() => { audio.sfx('click'); M.openQuestsModal(this); }));
    // 12-slot hotbar
    this.els.hotbar.innerHTML = '';
    for (let i = 0; i < 12; i++) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'hotbar-slot empty'; b.dataset.index = String(i);
      b.title = `Hotbar-Slot ${i + 1}`;
      const c = document.createElement('canvas'); c.width = 32; c.height = 32;
      const key = document.createElement('span'); key.className = 'hotbar-key'; key.textContent = i < 9 ? String(i + 1) : i === 9 ? '0' : i === 10 ? '-' : '=';
      const cnt = document.createElement('span'); cnt.className = 'hotbar-cnt';
      b.append(c, key, cnt);
      b.addEventListener('click', () => {
        const g = this.game; if (!g) return;
        const s = g.save.inventory[i];
        if (!s) return;
        const def = g.itemDef(s.id);
        if (!def) return;
        if (def.use) { g.useSlot(i); this.refreshHud(); }
        else { this.toast(`${def.name} (${g.statusLabel(def)}): ${def.desc}`, 'info'); }
      });
      this.els.hotbar.append(b);
    }
    this.minimap.addEventListener('click', () => { if (this.game) { audio.sfx('click'); M.openMapModal(this, 'map'); } });
    this.minimap.style.cursor = 'pointer';
    this.canvas.addEventListener('pointerdown', () => { const a = document.activeElement as HTMLElement | null; if (a && a !== document.body) a.blur(); });
    document.addEventListener('contextmenu', (e) => {
      const t = e.target as HTMLElement | null;
      if (t && t.closest('#hud, #game-canvas')) e.preventDefault();
    });
  }
  setSoundIcon(): void {
    const c = this.els.soundBtn.querySelector<HTMLCanvasElement>('canvas.hud-btn-icon');
    if (c) paintNamedIcon(c, audio.muted ? 'ui_mute' : 'ui_sound', 20);
    else this.els.soundBtn.textContent = audio.muted ? '🔇' : '🔊';
  }
  toggleSound(): void {
    const turnOn = audio.muted;
    audio.unlock();
    audio.setMuted(!turnOn);
    if (turnOn) {
      if (this.game) audio.startMusic(this.game.map.id, this.data.music[this.game.map.id]);
      else if (this.screen === 'menu') audio.startMusic('menu', this.data.music.stadt);
    } else audio.stopMusic();
    this.setSoundIcon();
    if (this.screen === 'game') this.toast(turnOn ? 'Sound an.' : 'Sound aus.', 'info');
  }

  refreshHud(): void {
    const g = this.game;
    if (!g || this.screen !== 'game') return;
    const e = this.els, sm = g.save.map;
    e.day.textContent = `Tag ${g.save.day}`;
    e.clock.textContent = fmtClock(g.save.minutes);
    const m = g.minuteOfDay();
    const phase = m < 300 ? 'Nacht' : m < 480 ? 'Morgen' : m < 720 ? 'Vormittag' : m < 840 ? 'Mittag' : m < 1080 ? 'Nachmittag' : m < 1320 ? 'Abend' : 'Nacht';
    const phaseIcon = m < 300 || m >= 1320 ? 'ui_moon' : m < 480 ? 'ui_sunrise' : m < 1080 ? 'ui_sun' : 'ui_sunset';
    if (this.lastPhase !== phaseIcon) { this.lastPhase = phaseIcon; paintNamedIcon(e.phaseIcon, phaseIcon, 24); }
    e.period.textContent = `${phase} · ${g.currentWindow().label}`;
    e.weather.textContent = g.weatherInfo().label;
    e.location.textContent = g.roomNameAt(g.px, g.py);
    e.money.textContent = `${g.save.money} $`;
    const hp = Math.max(0, Math.round(sm.hp)), st = Math.max(0, Math.round(sm.stamina)), heat = Math.max(0, Math.round(sm.heat));
    e.hpNum.textContent = String(hp); e.hpFill.style.width = `${Math.max(0, Math.min(100, (sm.hp / g.maxHp) * 100))}%`;
    e.stNum.textContent = String(st); e.stFill.style.width = `${Math.max(0, Math.min(100, (sm.stamina / g.maxStamina) * 100))}%`;
    e.heatNum.textContent = String(heat); e.heatFill.style.width = `${Math.max(0, Math.min(100, sm.heat))}%`;
    const s = g.save.stats;
    e.stats.innerHTML = ([['Stärke', s.strength], ['Tempo', s.speed], ['Intelligenz', s.smarts], ['Gesundheit', s.health], ['Ausdauer', s.stamina]] as [string, number][])
      .map(([label, v]) => `<div class="stat-chip" title="${label}: ${v.toFixed(1)} / 100"><span>${label.slice(0, 5)}</span><b>${v.toFixed(1)}</b><div class="bar"><i style="width:${Math.max(2, Math.min(100, v))}%"></i></div></div>`).join('');
    // route panel
    const route = g.getActiveRoute();
    document.querySelector<HTMLElement>('.hud-bottom-left')?.classList.toggle('no-route', !route);
    if (!route) {
      e.routeTitle.textContent = 'Noch keine Route gewählt';
      e.routeSteps.innerHTML = '<div class="route-empty">Öffne mit <kbd>M</kbd> den Ausbruchsplan und wähle einen von 8 Wegen. Jeder Weg ist eine kleine Quest mit mehreren Schritten.</div>';
    } else {
      e.routeTitle.textContent = route.title;
      const statuses = g.evaluateRoute(route);
      e.routeSteps.innerHTML = statuses.map(({ step, state }) => {
        const ico = state === 'done' ? '✓' : state === 'next' ? '▶' : state === 'ready' ? '◆' : '○';
        return `<div class="route-step ${state}"><span class="rs-ico">${ico}</span><span>${escapeTxt(shortStep(g, step, state))}</span></div>`;
      }).join('');
    }
    // quest tracker
    const activeQ = g.activeQuests();
    if (!activeQ.length) {
      const avail = g.questsForMap().filter((q) => g.questAvailable(q)).length;
      e.questBody.innerHTML = `<div class="route-empty">Keine aktiven Aufträge. ${avail} Aufträge auf dieser Karte verfügbar – sprich mit NPCs oder öffne das Quest-Log (Q).</div>`;
    } else {
      e.questBody.innerHTML = activeQ.slice(0, 3).map((p) => {
        const next = p.steps.find((s) => !s.done);
        const label = p.awaitingChoice ? '⚖ Entscheidung im Quest-Log treffen!' : next ? `${next.step.text} (${next.current}/${next.need})` : '✓ Abschluss bereit';
        const deadline = p.meta.deadline ? ` · ⏳ ${Math.max(0, Math.ceil((p.meta.deadline - g.absMinutes) / 60))} h` : '';
        return `<div class="route-step next"><span class="rs-ico">📜</span><span><b>${escapeTxt(p.quest.title)}</b>${deadline}<br><span class="small-text muted">${escapeTxt(label)}</span></span></div>`;
      }).join('') + (activeQ.length > 3 ? `<div class="small-text muted">+${activeQ.length - 3} weitere aktive Aufträge</div>` : '');
    }
    this.updateHotbar(g);
    for (const a of g.drainAchievementPopups()) this.showAchievementPopup(a);
    e.tipText.textContent = g.currentTip();
    const radio = g.currentRadio();
    e.radioText.textContent = radio ? `${radio.station || 'Radio'}: „${radio.text}“` : 'Kein Empfang …';
    // zone / duty warning
    let warn = '';
    const rz = g.restrictedZoneAt(g.px, g.py);
    if (rz) warn = `⛔ Gesperrter Bereich: ${rz.label} – Wachen, die dich hier sehen, jagen dich!`;
    else if (g.currentWindow().type === 'rollcall' && sm.rollDay !== g.save.day) {
      const d = Math.hypot(g.px - (g.map.appell.x + 0.5), g.py - (g.map.appell.y + 0.5));
      if (d > 2.4) warn = `📢 Appell läuft – melde dich am Appellplatz (${fmtClock(g.currentWindow().start)}–${fmtClock(g.currentWindow().end)})!`;
    } else if (g.isNight() && !g.inCell(g.px, g.py)) warn = '🌙 Nachtruhe – bleib in deiner Zelle oder weiche den Wachen aus!';
    if (warn) { e.zoneWarn.textContent = warn; e.zoneWarn.classList.remove('hidden'); } else e.zoneWarn.classList.add('hidden');
    // action bar
    if (g.action && !g.uiBlocked) {
      e.actionBar.classList.remove('hidden');
      e.actionLabel.textContent = `${g.action.label} · ${Math.max(0, Math.ceil(g.action.duration - g.action.elapsed))}s`;
      e.actionFill.style.width = `${Math.min(100, (g.action.elapsed / g.action.duration) * 100)}%`;
    } else e.actionBar.classList.add('hidden');
    this.setSoundIcon();
  }

  private updateHotbar(g: Game): void {
    const sig = g.save.inventory.map((s) => (s ? `${s.id}:${s.count}:${s.uses ?? ''}` : '-')).join('|');
    if (sig === this.hotbarSig) return;
    this.hotbarSig = sig;
    const buttons = this.els.hotbar.querySelectorAll<HTMLButtonElement>('.hotbar-slot');
    buttons.forEach((b, i) => {
      const s = g.save.inventory[i];
      const c = b.querySelector('canvas');
      const cnt = b.querySelector<HTMLElement>('.hotbar-cnt');
      b.classList.toggle('empty', !s);
      b.classList.remove('illegal', 'tolerated');
      if (cnt) cnt.textContent = s && s.count > 1 ? `×${s.count}` : '';
      if (!c) return;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, c.width, c.height);
      if (!s) { b.title = `Hotbar-Slot ${i + 1} (leer)`; return; }
      const def = g.itemDef(s.id);
      if (!def) return;
      const st = g.statusOf(def);
      if (st === 'illegal') b.classList.add('illegal');
      if (st === 'geduldet') b.classList.add('tolerated');
      b.title = `${def.name} · ${g.statusLabel(def)}${def.uses !== undefined ? ` · ${s.uses ?? def.uses}/${def.uses}` : ''}\n${def.desc}`;
      paintItemIcon(c, def, 32);
    });
  }
  private showAchievementPopup(a: AchievementDef): void {
    const el = document.createElement('div');
    el.className = 'ach-popup';
    const icon = document.createElement('canvas'); icon.width = 32; icon.height = 32;
    paintNamedIcon(icon, a.icon, 32);
    const body = document.createElement('div');
    body.innerHTML = `<div class="ach-popup-kicker">🏆 Achievement freigeschaltet · ${escapeTxt(M.rarityLabel(a.rarity))}</div><b>${escapeTxt(a.title)}</b><div class="small-text muted">${escapeTxt(a.desc)}</div>`;
    el.append(icon, body);
    this.els.achRoot.append(el);
    window.setTimeout(() => el.classList.add('out'), 4200);
    window.setTimeout(() => el.remove(), 4700);
  }

  // ------------------------------------------------------------ toasts / flash
  toast(text: string, kind: ToastKind = 'info'): void {
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.textContent = text;
    this.toastRoot.append(el);
    while (this.toastRoot.children.length > 5) this.toastRoot.firstElementChild?.remove();
    window.setTimeout(() => { el.classList.add('out'); window.setTimeout(() => el.remove(), 320); }, 3900);
  }
  flash(color: string, ms = 180): void {
    window.clearTimeout(this.flashTimer);
    this.screenFlash.style.transition = 'none';
    this.screenFlash.style.background = color;
    this.flashTimer = window.setTimeout(() => { this.screenFlash.style.transition = 'background 0.3s'; this.screenFlash.style.background = 'transparent'; }, ms);
  }
  private setSaveStatus(status: 'saving' | 'saved' | 'error'): void {
    const el = this.els.saveInd;
    window.clearTimeout(this.saveHideTimer);
    el.classList.remove('show', 'saving');
    if (status === 'saving') { el.textContent = 'Speichert …'; el.classList.add('show', 'saving'); }
    else if (status === 'saved') {
      el.textContent = '✓ Gespeichert'; el.classList.add('show');
      this.saveHideTimer = window.setTimeout(() => el.classList.remove('show'), 1800);
    } else { el.textContent = '⚠ Speichern fehlgeschlagen'; el.classList.add('show'); }
  }

  // ------------------------------------------------------------ saving
  async saveNow(manual = false): Promise<void> {
    if (!this.user || !this.game) return;
    if (this.saving) { if (manual) this.toast('Speichern läuft bereits …', 'info'); return; }
    this.save = this.game.save;
    this.saving = true;
    this.setSaveStatus('saving');
    try {
      const res = await api.putSave(this.game.save);
      this.saveAt = res.updatedAt;
      this.setSaveStatus('saved');
      if (manual) { this.toast('Spielstand gespeichert.', 'good'); audio.sfx('saved'); }
    } catch (err) {
      this.setSaveStatus('error');
      if (manual) this.toast(err instanceof ApiError ? err.message : 'Speichern fehlgeschlagen.', 'bad');
      if (err instanceof ApiError && err.status === 401) this.toast('Sitzung abgelaufen – bitte melde dich neu an.', 'bad');
    } finally { this.saving = false; }
  }
  private saveOnExit(): void {
    if (!this.user || !this.game || this.screen !== 'game') return;
    if (isOfflineMode()) { void api.putSave(this.game.save).catch(() => {}); return; }
    try {
      const body = JSON.stringify({ save: this.game.save });
      void fetch('/api/save', { method: 'PUT', credentials: 'include', keepalive: true, headers: { 'Content-Type': 'application/json' }, body }).catch(() => {});
    } catch { /* ignore */ }
  }

  async leaveToMenu(): Promise<void> {
    if (this.saving) await new Promise((r) => setTimeout(r, 350));
    await this.saveNow(false);
    this.closeAllModals();
    this.game = null; this.input.clear(); audio.stopMusic();
    await this.loadSave();
    this.showMenu();
  }
  async logout(): Promise<void> {
    await this.saveNow(false);
    this.closeAllModals();
    try { await api.logout(); } catch { /* ignore */ }
    this.user = null; this.save = null; this.saveAt = null; this.game = null;
    audio.stopMusic();
    this.showAuth();
  }

  // ------------------------------------------------------------ input (UI hotkeys)
  private bindKeys(): void {
    window.addEventListener('keydown', (e) => {
      const t = e.target as HTMLElement | null;
      const typing = !!(t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable));
      if (e.repeat) return;
      if (e.code === 'Escape') {
        if (this.modals.length) {
          const top = this.modals[this.modals.length - 1];
          if (top.closable) { e.preventDefault(); this.closeModal(top); }
          return;
        }
        if (typing) { (t as HTMLElement).blur(); return; }
        if (this.screen === 'game' && this.game) { e.preventDefault(); audio.sfx('click'); M.openPauseModal(this); }
        return;
      }
      if (typing) return;
      if (this.screen !== 'game' || !this.game) return;
      const top = this.modals[this.modals.length - 1];
      const kb = getSettings().keybinds;
      const toggle = (action: string, kind: string, open: () => void) => {
        if (e.code !== kb[action]) return false;
        if (!top) { e.preventDefault(); audio.sfx('open'); open(); }
        else if (top.kind === kind && top.closable) { e.preventDefault(); this.closeModal(top); }
        return true;
      };
      if (toggle('inventory', 'inventory', () => M.openInventoryModal(this))) return;
      if (toggle('craft', 'craft', () => M.openCraftModal(this))) return;
      if (toggle('map', 'map', () => M.openMapModal(this, 'map'))) return;
      if (toggle('quests', 'inventory', () => M.openInventoryModal(this, 'quests'))) return;
      if (toggle('achievements', 'inventory', () => M.openInventoryModal(this, 'achievements'))) return;
      if (toggle('hide', 'hide', () => M.openHideModal(this))) return;
      if (toggle('settings', 'settings', () => M.openSettingsModal(this))) return;
    });
    window.addEventListener('pagehide', () => this.saveOnExit());
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') this.saveOnExit(); });
  }

  // ------------------------------------------------------------ main loop
  private loop = (now: number): void => {
    requestAnimationFrame(this.loop);
    const t = now / 1000;
    if (this.screen === 'auth') {
      const c = this.authEl.querySelector<HTMLCanvasElement>('#auth-canvas');
      if (c) drawAuthBackdrop(c, t);
      return;
    }
    if (this.screen === 'menu') {
      const c = this.menuEl.querySelector<HTMLCanvasElement>('#menu-canvas');
      if (c) drawMenuBackdrop(c, t);
      return;
    }
    if (this.screen !== 'game' || !this.game) return;
    const g = this.game;
    const dt = Math.min(0.05, Math.max(0, (now - this.lastFrame) / 1000 || 0.016));
    this.lastFrame = now;
    if (!g.uiBlocked) {
      g.update(dt, this.input);
    } else {
      g.visualTime += dt;
      if (g.shake > 0) g.shake = Math.max(0, g.shake - dt * 4);
    }
    this.renderer.render(g);
    this.hudAcc += dt;
    if (this.hudAcc >= 0.12) { this.hudAcc = 0; this.refreshHud(); }
    this.input.endFrame();
    void this.fadeEl; void this.fadeText; void this.tipBannerTimer; void this.fadeEl;
  };
}

function escapeTxt(s: string): string {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
}
function shortStep(g: Game, step: { type: string; text: string; item?: string; amount?: number; flag?: string; setFlag?: string }, state: string): string {
  if (step.type === 'have') return `${step.text}`;
  if (step.type === 'money') return `${step.text}`;
  if (state === 'next' && step.flag && !g.flagActive(step.flag)) return `${step.text} (Ablenkung abgelaufen!)`;
  return step.text;
}
