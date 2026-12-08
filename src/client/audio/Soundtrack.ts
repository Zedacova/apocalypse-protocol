/**
 * Player for one music track (see Music.ts for which track plays when).
 *
 * - One instance, one decoded buffer, at most one playing iteration plus the ring-out of the previous one:
 *   calling play twice never doubles the music.
 * - Seamless loop: the track ends on a long reverb tail, so the next iteration is scheduled on the
 *   AudioContext clock to begin where that tail starts and plays over it (no gap, no hard cut).
 *   Both points are found in the decoded audio, not hard-coded, so a re-encode keeps looping cleanly.
 * - Moods drive a fade gain (fade in / fade out on the audio clock, so a blocked main thread — e.g. while
 *   the map is generated — never stutters the fade). Volume and mute live on a separate gain.
 * - Handoff: with a `handoff` hook, reaching the ring-out can start another track there instead of looping
 *   (the next piece begins over this one's tail, which then plays out and goes quiet).
 * - The track is not processed: no EQ, reverb or effects, only gain.
 */
export type MusicMood = 'menu' | 'round' | 'calm' | 'silent';

/**
 * Relative level of each mood (1 = the player's chosen soundtrack volume): full in the menu, under the
 * action during a round so shots, zombies and interface stay clear, a little higher in the calm between rounds.
 */
export const MOOD_LEVEL: Record<MusicMood, number> = { menu: 1, round: 0.5, calm: 0.6, silent: 0 };
/** Every track is levelled to this loudness at 100% volume, under interface and world sounds. */
const TARGET_LUFS = -20.8;

export interface TrackOptions {
  /** integrated loudness of the master (ffmpeg ebur128), used to level tracks against each other */
  lufs: number;
  /**
   * how far (dB) below the track's average level its closing decay must fall before the next loop
   * iteration starts over it: small for a reverb tail after a hard stop, larger for a quiet coda
   * that is part of the music and must be heard
   */
  tailDb: number;
}
const FADE_IN = 3.5;
const FADE_OUT = 2.5;
const RESTART_FADE = 0.8;
/** seconds ahead the next loop iteration is scheduled on the audio clock */
const LOOKAHEAD = 12;

interface Voice { src: AudioBufferSourceNode; gain: GainNode; start: number; offset: number }

export interface MoodOptions {
  /** start the piece from the beginning instead of where it last stopped */
  restart?: boolean;
  /** seconds to wait before fading in (lets a stinger finish first) */
  delay?: number;
}

export class Soundtrack {
  readonly title: string;
  private ctx: AudioContext | null = null;
  private fade: GainNode | null = null;
  private vol: GainNode | null = null;
  private buffer: AudioBuffer | null = null;
  private loading: Promise<void> | null = null;
  private failed = false;
  /** first audible sample and the point where the next iteration starts (seconds into the buffer) */
  private head = 0;
  private loopAt = 0;
  private voices: Voice[] = [];
  private nextLoop = 0; // audio-clock time of the next iteration's start, 0 = none pending
  private timer: ReturnType<typeof setInterval> | null = null;
  private stopTimer: ReturnType<typeof setTimeout> | null = null;
  private resumeAt = 0;
  private mood: MusicMood = 'silent';
  private pending: MoodOptions = {};
  /** a handoff happened: the closing ring-out is still playing out under the next track */
  private releasing = false;
  volume = 0.7;
  muted = false;
  /**
   * Called when the piece is about to reach its closing ring-out: return true if another track was started
   * at audio time `when` (this one then plays out its tail and goes quiet), false to loop as usual.
   */
  handoff: ((when: number) => boolean) | null = null;

  private trim: number;
  constructor(private url: string, title: string, private opts: TrackOptions) {
    this.title = title;
    this.trim = Math.pow(10, (TARGET_LUFS - opts.lufs) / 20);
  }

  /** Called once the AudioContext exists (after the first user gesture). */
  attach(ctx: AudioContext, dest: AudioNode) {
    if (this.ctx) return;
    this.ctx = ctx;
    this.vol = ctx.createGain();
    this.vol.gain.value = this.userGain();
    this.fade = ctx.createGain();
    this.fade.gain.value = 0;
    this.fade.connect(this.vol).connect(dest);
    // apply the mood requested before audio was available
    const m = this.mood;
    this.mood = 'silent';
    this.setMood(m, this.pending);
  }

  get currentMood() { return this.mood; }
  /** final output node (after volume); lets tools record or analyse exactly what the player hears */
  get output(): AudioNode | null { return this.vol; }
  get isPlaying() { return this.voices.length > 0; }
  /** voices currently scheduled or sounding (the previous loop's ring-out counts until it ends) */
  get voiceCount() { return this.voices.length; }
  get loaded() { return !!this.buffer; }
  get loopPoints() { return { head: this.head, loopAt: this.loopAt, duration: this.buffer?.duration ?? 0 }; }
  /** current level of the fade stage (0..1 of the mood scale) */
  get fadeLevel() { return this.fade ? this.fade.gain.value : 0; }
  /** position in the piece, in seconds */
  get position() { return this.positionAt(this.ctx?.currentTime ?? 0); }

  /** Jump to a point of the piece (keeps the current mood and level). */
  seek(seconds: number) {
    this.resumeAt = Math.max(this.head, Math.min(seconds, this.loopAt - 0.6));
    if (this.ctx && this.buffer && this.isPlaying) this.start(this.resumeAt, 0);
  }

  /** RMS level in dBFS of what the soundtrack is sending out right now (after volume and fades). */
  meter(): number {
    if (!this.ctx || !this.vol) return -Infinity;
    if (!this.analyser) { this.analyser = this.ctx.createAnalyser(); this.analyser.fftSize = 2048; this.vol.connect(this.analyser); }
    const d = new Float32Array(this.analyser.fftSize);
    this.analyser.getFloatTimeDomainData(d);
    let acc = 0; for (const v of d) acc += v * v;
    return 10 * Math.log10(acc / d.length + 1e-20);
  }
  private analyser: AnalyserNode | null = null;

  setVolume(volume: number, muted: boolean) {
    this.volume = Math.max(0, Math.min(1, volume));
    this.muted = muted;
    if (!this.ctx || !this.vol) return;
    const t = this.ctx.currentTime;
    const g = this.vol.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(this.userGain(), t + 0.15);
  }

  setMood(mood: MusicMood, opts: MoodOptions = {}) {
    if (mood === this.mood && !opts.restart) return;
    this.mood = mood;
    this.pending = opts;
    const ctx = this.ctx;
    if (!ctx || !this.fade) return; // applied on attach
    if (this.stopTimer) { clearTimeout(this.stopTimer); this.stopTimer = null; }
    const target = MOOD_LEVEL[mood];
    if (target <= 0) { this.fadeOut(); return; }
    const wasReleasing = this.releasing;
    this.releasing = false;
    if (!this.buffer) {
      if (!this.failed) void this.load().then(() => { if (this.buffer && MOOD_LEVEL[this.mood] > 0) { const m = this.mood; this.mood = 'silent'; this.setMood(m, this.pending); } });
      return;
    }
    const delay = Math.max(0, opts.delay ?? 0);
    if (opts.restart && this.isPlaying) {
      // quick fade, then the piece starts over
      this.ramp(0, RESTART_FADE, 0);
      this.stopTimer = setTimeout(() => {
        this.stopTimer = null;
        this.stop();
        this.resumeAt = this.head;
        if (MOOD_LEVEL[this.mood] > 0) { this.start(this.head, 0.02 + Math.max(0, delay - RESTART_FADE)); this.ramp(MOOD_LEVEL[this.mood], FADE_IN, Math.max(0, delay - RESTART_FADE)); }
      }, RESTART_FADE * 1000);
      return;
    }
    if (!this.isPlaying || wasReleasing) this.start(opts.restart || wasReleasing ? this.head : this.resumeAt, delay);
    this.ramp(target, FADE_IN, delay);
  }

  /** Silence, including a ring-out still playing after a handoff. */
  hush() {
    if (this.releasing) { this.releasing = false; if (this.ctx && this.fade) this.fadeOut(); return; }
    this.setMood('silent');
  }

  /**
   * Start the piece from its beginning at audio time `when`, already at the mood's level (it takes over
   * from another track's ring-out). False if the track is not ready (not attached or not loaded).
   */
  startAt(when: number, mood: MusicMood): boolean {
    const ctx = this.ctx;
    if (!ctx || !this.fade || !this.buffer || MOOD_LEVEL[mood] <= 0) return false;
    if (this.stopTimer) { clearTimeout(this.stopTimer); this.stopTimer = null; }
    this.releasing = false;
    this.stop();
    this.mood = mood;
    this.pending = {};
    const g = this.fade.gain, t = ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.setValueAtTime(MOOD_LEVEL[mood], Math.max(t, when));
    this.schedule(Math.max(when, t + 0.02), this.head);
    this.timer = setInterval(() => this.tick(), 500);
    return true;
  }

  /** Fetch and decode the track (once). */
  load(): Promise<void> {
    if (this.buffer || !this.ctx || this.failed) return Promise.resolve();
    if (this.loading) return this.loading;
    const ctx = this.ctx;
    this.loading = fetch(this.url)
      .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
      .then((data) => new Promise<AudioBuffer>((res, rej) => { const p = ctx.decodeAudioData(data, res, rej); if (p) p.catch(rej); }))
      .then((buf) => { this.buffer = buf; this.findLoopPoints(buf); this.resumeAt = this.head; })
      .catch((err) => { this.failed = true; console.warn('Trilha sonora indisponível:', err); })
      .finally(() => { this.loading = null; });
    return this.loading;
  }

  private userGain() { return this.muted ? 0 : this.volume * this.trim; }

  private fadeOut() {
    if (this.stopTimer) { clearTimeout(this.stopTimer); this.stopTimer = null; }
    this.ramp(0, FADE_OUT, 0);
    this.stopTimer = setTimeout(() => { this.stopTimer = null; if (MOOD_LEVEL[this.mood] <= 0 && !this.releasing) this.stop(); }, (FADE_OUT + 0.15) * 1000);
  }

  /** after a handoff: no more iterations; the ring-out plays out at the current level, then the track stops */
  private release() {
    const ctx = this.ctx!, buf = this.buffer!;
    this.nextLoop = 0;
    this.mood = 'silent';
    this.pending = {};
    this.releasing = true;
    const last = this.voices[this.voices.length - 1];
    const end = last ? last.start + (buf.duration - last.offset) : ctx.currentTime;
    if (this.stopTimer) clearTimeout(this.stopTimer);
    this.stopTimer = setTimeout(() => {
      this.stopTimer = null;
      if (!this.releasing) return;
      this.releasing = false;
      this.stop();
      this.resumeAt = this.head;
      this.fade!.gain.cancelScheduledValues(ctx.currentTime);
      this.fade!.gain.setValueAtTime(0, ctx.currentTime);
    }, Math.max(0, end - ctx.currentTime + 0.2) * 1000);
  }

  private ramp(to: number, dur: number, delay: number) {
    const ctx = this.ctx!, g = this.fade!.gain;
    const t = ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    if (delay > 0) g.setValueAtTime(g.value, t + delay);
    g.linearRampToValueAtTime(to, t + delay + dur);
  }

  /** first audible sample, and where the final ring-out begins (next iteration starts there) */
  private findLoopPoints(buf: AudioBuffer) {
    const sr = buf.sampleRate, n = buf.length;
    const chans = Array.from({ length: buf.numberOfChannels }, (_, c) => buf.getChannelData(c));
    const amp = (i: number) => { let m = 0; for (const d of chans) m = Math.max(m, Math.abs(d[i])); return m; };
    let first = 0;
    while (first < n && first < sr * 2 && amp(first) < 1e-4) first++;
    this.head = Math.max(0, first - Math.floor(sr * 0.005)) / sr;
    // windowed RMS: overall level, then the last window still within tailDb of it:
    // the closing decay starts right after it, and the next iteration starts there, under the decay
    const win = Math.floor(sr * 0.1);
    const rms = (s: number) => { let acc = 0; for (let i = s; i < s + win; i++) { const v = amp(i); acc += v * v; } return Math.sqrt(acc / win); };
    let total = 0, count = 0;
    for (let s = 0; s + win < n; s += win * 5) { total += rms(s) ** 2; count++; }
    const level = Math.sqrt(total / Math.max(1, count));
    const thr = level * Math.pow(10, -this.opts.tailDb / 20);
    let end = n - win;
    while (end > n / 2 && rms(end) < thr) end -= win;
    this.loopAt = Math.min(buf.duration - 0.05, (end + win) / sr);
  }

  private start(offset: number, delay: number) {
    const ctx = this.ctx!;
    this.stop();
    const off = offset >= this.loopAt - 0.5 || offset < this.head ? this.head : offset;
    this.schedule(ctx.currentTime + 0.03 + delay, off);
    this.timer = setInterval(() => this.tick(), 500);
  }

  private schedule(when: number, offset: number) {
    const ctx = this.ctx!, buf = this.buffer!;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const gain = ctx.createGain();
    // tiny anti-click ramp when starting mid-piece; from the head the piece starts as composed
    if (offset > this.head + 0.01) { gain.gain.setValueAtTime(0, when); gain.gain.linearRampToValueAtTime(1, when + 0.05); }
    src.connect(gain).connect(this.fade!);
    src.start(when, offset);
    const v: Voice = { src, gain, start: when, offset };
    src.onended = () => { this.voices = this.voices.filter((x) => x !== v); gain.disconnect(); };
    this.voices.push(v);
    this.nextLoop = when + (this.loopAt - offset);
  }

  private tick() {
    const ctx = this.ctx;
    if (!ctx || !this.buffer || !this.nextLoop) return;
    if (this.nextLoop - ctx.currentTime >= LOOKAHEAD) return;
    const when = Math.max(this.nextLoop, ctx.currentTime + 0.02);
    if (this.handoff?.(when)) { this.release(); return; }
    this.schedule(when, this.head);
  }

  private positionAt(t: number) {
    let cur: Voice | null = null;
    for (const v of this.voices) if (v.start <= t && (!cur || v.start > cur.start)) cur = v;
    if (!cur) return this.resumeAt;
    return cur.offset + (t - cur.start);
  }

  private stop() {
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    if (this.ctx && this.voices.length) this.resumeAt = this.positionAt(this.ctx.currentTime);
    for (const v of this.voices) { v.src.onended = null; try { v.src.stop(); } catch { /* not started */ } v.src.disconnect(); v.gain.disconnect(); }
    this.voices = [];
    this.nextLoop = 0;
  }
}
