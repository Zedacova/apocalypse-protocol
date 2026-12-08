/**
 * Sound bank: the baked buffers of every weapon layer, foley event, explosion and room impulse, rendered
 * on demand by synth.ts — in a worker when the browser allows it (no frame hitches), on the main thread as a
 * fallback. Nothing is downloaded: the whole arsenal's audio is generated on the player's machine, so the
 * network carries only the game events. Buffers not used for a while are evicted (LRU) above a memory budget.
 */
import { render } from './synth';

interface Entry { buf: AudioBuffer; used: number; bytes: number; pin: boolean }

export class SoundBank {
  private map = new Map<string, Entry>();
  private pending = new Set<string>();
  private worker: Worker | null = null;
  private idleQueue: string[] = [];
  private idleBusy = false;
  bytes = 0;
  /** stats for tests / diagnostics */
  renderedSync = 0;
  renderedAsync = 0;
  /** keys that had to be rendered on the spot (not prewarmed in time) */
  syncKeys: string[] = [];

  constructor(private ctx: BaseAudioContext, private budget = 72 * 1024 * 1024) {
    try {
      this.worker = new Worker(new URL('./bankWorker.ts', import.meta.url), { type: 'module' });
      this.worker.onmessage = (e: MessageEvent<{ items?: { key: string; sr: number; ch: Float32Array[] }[] }>) => {
        for (const it of e.data.items ?? []) { this.store(it.key, it.sr, it.ch); this.renderedAsync++; }
      };
      this.worker.onerror = () => { this.worker = null; this.flushToIdle(); };
    } catch { this.worker = null; }
  }

  has(key: string) { return this.map.has(key); }

  /** Ready buffer or null (and queue it). */
  get(key: string): AudioBuffer | null {
    const e = this.map.get(key);
    if (e) { e.used = this.ctx.currentTime; return e.buf; }
    this.request([key]);
    return null;
  }

  /** Ready buffer, rendered right now if it is not (first use before the prewarm finished). */
  need(key: string): AudioBuffer {
    const e = this.map.get(key);
    if (e) { e.used = this.ctx.currentTime; return e.buf; }
    const r = render(key, this.ctx.sampleRate);
    this.renderedSync++;
    if (this.syncKeys.length < 40) this.syncKeys.push(key);
    return this.store(key, r.sr, r.ch);
  }

  /** Render in the background (worker, or idle slices of the main thread). */
  request(keys: string[], pin = false) {
    const todo = keys.filter((k) => !this.map.has(k) && !this.pending.has(k));
    if (pin) for (const k of keys) { const e = this.map.get(k); if (e) e.pin = true; else this.pinned.add(k); }
    if (todo.length === 0) return;
    for (const k of todo) this.pending.add(k);
    if (this.worker) this.worker.postMessage({ id: 0, keys: todo, sr: this.ctx.sampleRate });
    else { this.idleQueue.push(...todo); this.pumpIdle(); }
  }
  private pinned = new Set<string>();

  private flushToIdle() {
    this.idleQueue.push(...[...this.pending].filter((k) => !this.map.has(k)));
    this.pumpIdle();
  }
  private pumpIdle() {
    if (this.idleBusy) return;
    this.idleBusy = true;
    const step = () => {
      const key = this.idleQueue.shift();
      if (!key) { this.idleBusy = false; return; }
      if (!this.map.has(key)) { const r = render(key, this.ctx.sampleRate); this.store(key, r.sr, r.ch); this.renderedAsync++; }
      const ric = (globalThis as unknown as { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => void }).requestIdleCallback;
      if (ric) ric(step, { timeout: 400 }); else setTimeout(step, 16);
    };
    setTimeout(step, 0);
  }

  private store(key: string, sr: number, ch: Float32Array[]): AudioBuffer {
    this.pending.delete(key);
    const old = this.map.get(key);
    if (old) return old.buf;
    const buf = this.ctx.createBuffer(ch.length, Math.max(1, ch[0].length), sr);
    for (let i = 0; i < ch.length; i++) buf.copyToChannel(ch[i] as Float32Array<ArrayBuffer>, i);
    const bytes = ch.length * ch[0].length * 4;
    this.map.set(key, { buf, used: this.ctx.currentTime, bytes, pin: this.pinned.has(key) || key.startsWith('ir/') });
    this.bytes += bytes;
    if (this.bytes > this.budget) this.evict();
    return buf;
  }

  /** Drop the least recently used buffers (never the pinned ones or anything used in the last 20 s). */
  private evict() {
    const now = this.ctx.currentTime;
    const list = [...this.map.entries()].filter(([, e]) => !e.pin && now - e.used > 20).sort((a, b) => a[1].used - b[1].used);
    for (const [k, e] of list) {
      if (this.bytes <= this.budget * 0.8) break;
      this.map.delete(k);
      this.bytes -= e.bytes;
    }
  }

  get size() { return this.map.size; }
}
