// Keyboard + touch helpers with configurable key bindings.
import { getSettings } from './settings';

export class Input {
  private down = new Set<string>();
  private pressed = new Set<string>();
  private stickX = 0;
  private stickY = 0;
  private virtualRun = false;

  constructor() {
    window.addEventListener('keydown', (e) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      const code = e.code;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(code);
      this.down.add(code);
    });
    window.addEventListener('keyup', (e) => { this.down.delete(e.code); });
    window.addEventListener('blur', () => { this.down.clear(); });
  }

  private resolve(code: string): string {
    const kb = getSettings().keybinds;
    if (code === 'KeyE') return kb.interact || 'KeyE';
    if (code === 'Space') return kb.attack || 'Space';
    if (code === 'ShiftLeft') return kb.run || 'ShiftLeft';
    return code;
  }
  isDown(code: string): boolean {
    if (code === 'ShiftLeft' && this.virtualRun) return true;
    const mapped = this.resolve(code);
    return this.down.has(mapped) || (code === 'ShiftLeft' && this.down.has('ShiftRight'));
  }
  wasPressed(code: string): boolean { return this.pressed.has(this.resolve(code)); }
  takePressed(code: string): boolean {
    const mapped = this.resolve(code);
    if (!this.pressed.has(mapped)) return false;
    this.pressed.delete(mapped);
    return true;
  }
  axis(): { x: number; y: number } {
    // Analog input from the on-screen touch stick has priority while it is deflected.
    if (Math.abs(this.stickX) > 0.01 || Math.abs(this.stickY) > 0.01) return { x: this.stickX, y: this.stickY };
    let x = 0, y = 0;
    if (this.isDown('KeyA') || this.isDown('ArrowLeft')) x -= 1;
    if (this.isDown('KeyD') || this.isDown('ArrowRight')) x += 1;
    if (this.isDown('KeyW') || this.isDown('ArrowUp')) y -= 1;
    if (this.isDown('KeyS') || this.isDown('ArrowDown')) y += 1;
    return { x, y };
  }

  // ------------------------------------------------------------ touch controls
  pressVirtual(code: string): void {
    if (!this.down.has(code)) this.pressed.add(code);
    this.down.add(code);
  }
  releaseVirtual(code: string): void {
    this.down.delete(code);
  }
  setStick(x: number, y: number): void {
    this.stickX = Math.max(-1, Math.min(1, x));
    this.stickY = Math.max(-1, Math.min(1, y));
  }
  setVirtualRun(on: boolean): void { this.virtualRun = on; }
  get runningVirtual(): boolean { return this.virtualRun; }

  endFrame(): void { this.pressed.clear(); }
  clear(): void {
    this.pressed.clear();
    this.down.clear();
    this.stickX = 0;
    this.stickY = 0;
    this.virtualRun = false;
  }
}
