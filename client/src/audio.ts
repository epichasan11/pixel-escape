// WebAudio chiptune sequencer + synthesized sound effects.
import type { MusicTrack } from './types';

const NOTE_IDX: Record<string, number> = {
  C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11,
};
export function noteFreq(name: string): number | null {
  const m = /^([A-G][#b]?)(\d)$/.exec(name);
  if (!m) return null;
  const semi = NOTE_IDX[m[1]];
  if (semi === undefined) return null;
  const midi = 12 * (Number(m[2]) + 1) + semi;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export type SfxName =
  | 'click' | 'hover' | 'open' | 'close' | 'pickup' | 'coin' | 'craft' | 'eat' | 'drink' | 'hit' | 'hurt'
  | 'punch' | 'alarm' | 'siren' | 'success' | 'fail' | 'dig' | 'saw' | 'screw' | 'whistle' | 'door'
  | 'shower' | 'arrest' | 'saved' | 'escape' | 'work' | 'pray' | 'step';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private timer: number | null = null;
  private track: MusicTrack | null = null;
  private themeKey = '';
  private step = 0;
  private nextTime = 0;
  private pausedMusic = false;
  muted = false;

  constructor() {
    try { this.muted = localStorage.getItem('pe_muted') === '1'; } catch { /* ignore */ }
  }

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const Ctor = window.AudioContext || (window as any).webkitAudioContext;
    if (!Ctor) return null;
    try {
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.9;
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.52;
      this.musicGain.connect(this.master);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.85;
      this.sfxGain.connect(this.master);
      const len = Math.floor(this.ctx.sampleRate * 0.6);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
    } catch { this.ctx = null; }
    return this.ctx;
  }

  /** Must be called from a user gesture at least once. */
  unlock(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    if (this.track && this.timer === null && !this.pausedMusic) this.beginLoop();
  }

  setMuted(m: boolean, persist = true): void {
    this.muted = m;
    if (persist) { try { localStorage.setItem('pe_muted', m ? '1' : '0'); } catch { /* ignore */ } }
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.02);
  }

  startMusic(themeKey: string, track: MusicTrack | undefined): void {
    this.ensure();
    if (!track) return;
    if (this.themeKey === themeKey && this.track === track && this.timer !== null) return;
    this.stopLoop();
    this.themeKey = themeKey;
    this.track = track;
    this.step = 0;
    this.pausedMusic = false;
    const ctx = this.ctx;
    if (!ctx) return;
    this.nextTime = Math.max(ctx.currentTime + 0.06, this.nextTime || 0);
    this.beginLoop();
  }

  stopMusic(): void {
    this.stopLoop();
    this.track = null;
    this.themeKey = '';
  }

  /** Lowers the music while a modal is open (keeps the loop running). */
  setPaused(p: boolean): void {
    this.pausedMusic = p;
    if (this.musicGain && this.ctx) this.musicGain.gain.setTargetAtTime(p ? 0.3 : 0.52, this.ctx.currentTime, 0.08);
  }

  private beginLoop(): void {
    this.stopLoop();
    const ctx = this.ctx;
    if (!ctx || !this.track) return;
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    this.nextTime = ctx.currentTime + 0.06;
    this.timer = window.setInterval(() => this.schedule(), 45);
  }
  private stopLoop(): void {
    if (this.timer !== null) { window.clearInterval(this.timer); this.timer = null; }
  }

  private schedule(): void {
    const ctx = this.ctx, tr = this.track;
    if (!ctx || !tr || !this.musicGain || this.pausedMusic) return;
    const stepDur = 60 / tr.bpm / 2;
    if (this.nextTime < ctx.currentTime - 0.5) this.nextTime = ctx.currentTime + 0.05;
    while (this.nextTime < ctx.currentTime + 0.14) {
      this.playStep(tr, this.step, this.nextTime, stepDur);
      this.step = (this.step + 1) % 32;
      this.nextTime += stepDur;
    }
  }

  private playStep(tr: MusicTrack, step: number, t: number, stepDur: number): void {
    const ctx = this.ctx!, dest = this.musicGain!;
    const ln = tr.lead[step % tr.lead.length];
    if (ln && ln !== '.') {
      const f = noteFreq(ln);
      if (f) this.tone(f, t, stepDur * 0.92, tr.wave, 0.055, dest, f * 1.01);
    }
    const bn = tr.bass[step % tr.bass.length];
    if (bn && bn !== '.') {
      const f = noteFreq(bn);
      if (f) this.tone(f, t, stepDur * 1.5, tr.bassWave, 0.09, dest);
    }
    const d = tr.drums[step % tr.drums.length];
    if (d === 'k') this.kick(t, dest, 0.34);
    else if (d === 's') this.snare(t, dest, 0.16);
    else if (d === 'h') this.hat(t, dest, 0.07);
    void ctx;
  }

  private tone(freq: number, t: number, dur: number, type: OscillatorType, vol: number, dest: AudioNode, slideTo?: number): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(dest);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  private noise(t: number, dur: number, vol: number, dest: AudioNode, filterType: BiquadFilterType = 'highpass', freq = 4000, q = 0.8): void {
    const ctx = this.ctx!;
    if (!this.noiseBuf) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filt = ctx.createBiquadFilter();
    filt.type = filterType; filt.frequency.setValueAtTime(freq, t); filt.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filt); filt.connect(g); g.connect(dest);
    src.start(t); src.stop(t + dur + 0.02);
  }

  private kick(t: number, dest: AudioNode, vol: number): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator(); const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.11);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    osc.connect(g); g.connect(dest);
    osc.start(t); osc.stop(t + 0.16);
  }
  private snare(t: number, dest: AudioNode, vol: number): void {
    this.noise(t, 0.12, vol, dest, 'bandpass', 1900, 0.9);
    this.tone(190, t, 0.07, 'triangle', vol * 0.6, dest, 120);
  }
  private hat(t: number, dest: AudioNode, vol: number): void { this.noise(t, 0.035, vol, dest, 'highpass', 6500, 0.7); }

  /** Play a short synthesized sound effect. */
  sfx(name: SfxName): void {
    const ctx = this.ensure();
    if (!ctx || !this.sfxGain) return;
    if (ctx.state === 'suspended') { void ctx.resume().catch(() => {}); }
    if (this.muted) return;
    const t = ctx.currentTime + 0.005;
    const d = this.sfxGain;
    const tone = (f: number, dur: number, type: OscillatorType, vol: number, slideTo?: number, delay = 0) =>
      this.tone(f, t + delay, dur, type, vol, d, slideTo);
    const noise = (dur: number, vol: number, type: BiquadFilterType, freq: number, delay = 0) =>
      this.noise(t + delay, dur, vol, d, type, freq);
    switch (name) {
      case 'click': tone(520, 0.05, 'square', 0.08, 700); break;
      case 'hover': tone(380, 0.03, 'square', 0.035, 460); break;
      case 'open': tone(330, 0.07, 'triangle', 0.1, 520); tone(520, 0.08, 'triangle', 0.08, 660, 0.05); break;
      case 'close': tone(520, 0.07, 'triangle', 0.08, 320); break;
      case 'pickup': tone(660, 0.06, 'square', 0.09, 990); tone(990, 0.07, 'square', 0.07, 1320, 0.05); break;
      case 'coin': tone(1180, 0.06, 'square', 0.07); tone(1560, 0.14, 'square', 0.07, undefined, 0.06); break;
      case 'craft': noise(0.05, 0.18, 'bandpass', 900); tone(440, 0.06, 'square', 0.08, 520, 0.06); tone(660, 0.09, 'square', 0.08, 880, 0.12); tone(990, 0.14, 'triangle', 0.1, undefined, 0.2); break;
      case 'eat': noise(0.06, 0.12, 'bandpass', 700); noise(0.06, 0.1, 'bandpass', 600, 0.1); tone(300, 0.08, 'triangle', 0.06, 240, 0.2); break;
      case 'drink': tone(420, 0.08, 'sine', 0.09, 700); tone(560, 0.09, 'sine', 0.08, 900, 0.1); break;
      case 'hit': noise(0.09, 0.24, 'lowpass', 1200); tone(160, 0.1, 'square', 0.16, 70); break;
      case 'hurt': tone(300, 0.12, 'sawtooth', 0.13, 120); noise(0.07, 0.1, 'bandpass', 500); break;
      case 'punch': tone(140, 0.08, 'square', 0.14, 80); noise(0.05, 0.14, 'lowpass', 900); break;
      case 'alarm': for (let i = 0; i < 4; i++) { tone(880, 0.14, 'square', 0.1, 660, i * 0.18); tone(660, 0.12, 'square', 0.07, 880, i * 0.18 + 0.09); } break;
      case 'siren': tone(700, 0.5, 'sawtooth', 0.07, 1300); tone(1300, 0.5, 'sawtooth', 0.06, 700, 0.5); break;
      case 'success': [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.14, 'square', 0.09, undefined, i * 0.09)); break;
      case 'fail': tone(330, 0.12, 'sawtooth', 0.1, 240); tone(240, 0.2, 'sawtooth', 0.1, 150, 0.12); break;
      case 'dig': noise(0.12, 0.22, 'lowpass', 420); tone(110, 0.1, 'triangle', 0.12, 70, 0.02); break;
      case 'saw': noise(0.16, 0.16, 'bandpass', 2600, 0); noise(0.16, 0.14, 'bandpass', 2100, 0.17); break;
      case 'screw': tone(900, 0.06, 'square', 0.05, 1100); tone(1000, 0.06, 'square', 0.05, 800, 0.07); break;
      case 'whistle': tone(1700, 0.12, 'square', 0.07, 2100); tone(2100, 0.2, 'square', 0.06, 1900, 0.12); break;
      case 'door': noise(0.12, 0.2, 'lowpass', 500); tone(120, 0.18, 'sawtooth', 0.1, 80, 0.03); break;
      case 'shower': noise(0.5, 0.12, 'highpass', 3200); noise(0.5, 0.08, 'bandpass', 1500, 0.1); break;
      case 'arrest': noise(0.2, 0.22, 'lowpass', 700); tone(220, 0.3, 'sawtooth', 0.12, 110); tone(110, 0.45, 'square', 0.1, 82, 0.25); break;
      case 'saved': tone(880, 0.05, 'triangle', 0.05, 1100); break;
      case 'escape': [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.22, 'square', 0.08, undefined, i * 0.13)); break;
      case 'work': noise(0.07, 0.16, 'bandpass', 1100); noise(0.07, 0.14, 'bandpass', 900, 0.12); tone(260, 0.06, 'square', 0.06, 200, 0.02); break;
      case 'pray': tone(440, 0.2, 'triangle', 0.06, 520); break;
      case 'step': noise(0.03, 0.05, 'lowpass', 600); break;
    }
  }
}

export const audio = new AudioEngine();
