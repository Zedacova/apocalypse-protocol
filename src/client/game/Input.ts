/** Keyboard + mouse state with pointer lock. Edge-triggered presses are consumed per frame. */
export class Input {
  readonly down = new Set<string>();
  private pressed = new Set<string>();
  /** when each key went down, and how long its last press lasted (ms, from the events themselves) */
  private downAt = new Map<string, number>();
  private lastHold = new Map<string, number>();
  mouseDX = 0;
  mouseDY = 0;
  lmb = false;
  rmb = false;
  private lmbPressed = false;
  private rmbPressed = false;
  wheel = 0;
  locked = false;
  onLockChange: ((locked: boolean) => void) | null = null;

  constructor(private el: HTMLElement) {
    window.addEventListener('keydown', this.kd);
    window.addEventListener('keyup', this.ku);
    window.addEventListener('mousedown', this.md);
    window.addEventListener('mouseup', this.mu);
    window.addEventListener('mousemove', this.mm);
    window.addEventListener('wheel', this.wh, { passive: true });
    window.addEventListener('blur', this.blur);
    document.addEventListener('pointerlockchange', this.plc);
    window.addEventListener('contextmenu', this.cm);
  }

  private kd = (e: KeyboardEvent) => {
    if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
    if (!e.repeat) { this.pressed.add(e.code); this.downAt.set(e.code, e.timeStamp || performance.now()); }
    this.down.add(e.code);
    if (this.locked && (e.code === 'Space' || e.code.startsWith('Control') || e.code === 'Tab' || e.code.startsWith('Alt'))) e.preventDefault();
  };
  private ku = (e: KeyboardEvent) => {
    const t = this.downAt.get(e.code);
    if (t !== undefined) this.lastHold.set(e.code, (e.timeStamp || performance.now()) - t);
    this.downAt.delete(e.code);
    this.down.delete(e.code);
  };
  private md = (e: MouseEvent) => {
    if (!this.locked) return;
    if (e.button === 0) { this.lmb = true; this.lmbPressed = true; }
    if (e.button === 2) { this.rmb = true; this.rmbPressed = true; }
  };
  private mu = (e: MouseEvent) => {
    if (e.button === 0) this.lmb = false;
    if (e.button === 2) this.rmb = false;
  };
  private mm = (e: MouseEvent) => {
    if (!this.locked) return;
    // guard against browser pointer-lock spikes
    if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;
    this.mouseDX += e.movementX;
    this.mouseDY += e.movementY;
  };
  private wh = (e: WheelEvent) => { if (this.locked) this.wheel += Math.sign(e.deltaY); };
  private blur = () => { this.down.clear(); this.lmb = this.rmb = false; };
  private cm = (e: Event) => { if (this.locked) e.preventDefault(); };
  private plc = () => {
    this.locked = document.pointerLockElement === this.el;
    if (!this.locked) { this.lmb = this.rmb = false; this.down.clear(); }
    this.onLockChange?.(this.locked);
  };

  lock() {
    const p = this.el.requestPointerLock?.() as unknown as Promise<void> | undefined;
    if (p && typeof p.catch === 'function') p.catch(() => { /* user gesture required */ });
  }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }

  wasPressed(code: string) { return this.pressed.has(code); }
  /** How long (ms) the key has been held, or how long its last press lasted once released. */
  heldFor(code: string): number {
    const t = this.downAt.get(code);
    return t !== undefined ? performance.now() - t : this.lastHold.get(code) ?? 0;
  }
  get firePressed() { return this.lmbPressed; }

  /**
   * Automation (benchmark, browser checks): acts as if the pointer were locked and the trigger held / a key tapped.
   * Same path as the real devices: the game reads it exactly as it reads the mouse and keyboard.
   */
  automate(locked: boolean, fire: boolean) {
    this.locked = locked;
    if (fire && !this.lmb) this.lmbPressed = true;
    this.lmb = fire;
  }
  tap(code: string) { this.pressed.add(code); }
  get adsPressed() { return this.rmbPressed; }

  /** Clear edge-triggered state; call at end of frame. */
  endFrame() {
    this.pressed.clear();
    this.lmbPressed = this.rmbPressed = false;
    this.mouseDX = this.mouseDY = 0;
    this.wheel = 0;
  }

  dispose() {
    window.removeEventListener('keydown', this.kd);
    window.removeEventListener('keyup', this.ku);
    window.removeEventListener('mousedown', this.md);
    window.removeEventListener('mouseup', this.mu);
    window.removeEventListener('mousemove', this.mm);
    window.removeEventListener('wheel', this.wh);
    window.removeEventListener('blur', this.blur);
    document.removeEventListener('pointerlockchange', this.plc);
    window.removeEventListener('contextmenu', this.cm);
  }
}
