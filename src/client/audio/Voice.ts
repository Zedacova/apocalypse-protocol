/**
 * Survivors' shouted lines: one central director decides who speaks, when and what; the game only reports
 * what happened (`request`), once per occurrence, and calls `flush` once per frame.
 *
 * Rules (per speaker):
 *  - one line at a time; a line only interrupts one of LOWER priority (downed > legendary > epic > grenade >
 *    reload), so nothing cuts an emergency;
 *  - events of the same frame: only the most important one speaks;
 *  - a short breath after a line before another of equal or lower priority, and a cool-down per category
 *    (grenade, reload) so repeated actions do not spam;
 *  - random line, never the same one twice in a row; random take of it.
 * Across speakers: at most MAX_SPEAKERS shouting at once (the local player always gets through).
 *
 * Playback: the local player's lines straight into the ears (the music dips under them), other players'
 * at their position, following them, attenuated by distance and walls (Audio.voice). Every take is loudness-
 * normalised when it is decoded, so recordings at different levels sit together in the mix.
 */
import type { CharacterId } from '../../shared/constants';
import { audio } from './Audio';
import {
  CATEGORY_RULES, CHARACTER_VOICE, DEFAULT_VOICE, VOICES, VoiceLibrary, parseVoiceFile, pickTake, speechGain,
  type VoiceCategory, type VoiceTake,
} from './voiceLines';

export interface Speaker { key: string; character: CharacterId; local: boolean }
export interface VoiceHandle { end: number; stop(): void }
export interface VoicePlayer {
  /** decoded and ready to start now */
  ready(t: VoiceTake): boolean;
  /** start fetching / decoding (no-op if done or under way) */
  load(t: VoiceTake): void;
  play(t: VoiceTake, sp: Speaker, gainDb: number): VoiceHandle | null;
}
export type VoiceResult = 'played' | 'busy' | 'gap' | 'cooldown' | 'crowd' | 'missing' | 'loading' | 'off' | 'superseded' | 'audio';
export interface VoiceLogEntry { t: number; key: string; category: VoiceCategory; result: VoiceResult; line?: string; voice?: string; interrupted?: VoiceCategory }

/** seconds of silence after a line before one of equal or lower priority */
export const MIN_GAP = 0.6;
/** a line whose recording is still being decoded is tried again for this long, then given up (never late) */
export const LOAD_GRACE = 0.35;
export const MAX_SPEAKERS = 3;

interface SpeakerState {
  cur: { category: VoiceCategory; handle: VoiceHandle } | null;
  lastEnd: number;
  lastPriority: number;
  lastLine: Map<VoiceCategory, string>;
  lastAt: Map<VoiceCategory, number>;
}

export class VoiceDirector {
  enabled = true;
  /** last decisions, newest last (diagnostics and tests) */
  readonly log: VoiceLogEntry[] = [];
  private pending = new Map<string, { sp: Speaker; category: VoiceCategory; until?: number }>();
  /** requests waiting for their recording to finish decoding, until `until` */
  private waiting = new Map<string, { sp: Speaker; category: VoiceCategory; until: number }>();
  private state = new Map<string, SpeakerState>();

  constructor(readonly library: VoiceLibrary, private player: VoicePlayer, private now: () => number, private random: () => number = Math.random) {}

  /** Something happened to `sp` that deserves a line (spoken at the next flush). */
  request(sp: Speaker, category: VoiceCategory) {
    const p = this.pending.get(sp.key);
    if (p && CATEGORY_RULES[p.category].priority >= CATEGORY_RULES[category].priority) { this.note(sp.key, category, 'superseded'); return; }
    if (p) this.note(sp.key, p.category, 'superseded');
    this.pending.set(sp.key, { sp, category });
  }

  /** Decide and play this frame's requests. */
  flush() {
    if (this.waiting.size) {
      const now = this.now();
      for (const [k, w] of this.waiting) {
        this.waiting.delete(k);
        // a newer request of the same speaker replaces it; past the grace the line is dropped, never late
        if (!this.pending.has(k) && now <= w.until) this.pending.set(k, w);
      }
    }
    if (!this.pending.size) return;
    // the local player first: they are never refused for lack of room
    const reqs = [...this.pending.values()].sort((a, b) => Number(b.sp.local) - Number(a.sp.local));
    this.pending.clear();
    for (const r of reqs) this.decide(r.sp, r.category, r.until);
  }

  /** Is `key` speaking right now, and what. */
  speaking(key: string): VoiceCategory | null {
    const c = this.state.get(key)?.cur;
    return c && c.handle.end > this.now() ? c.category : null;
  }

  /** Cut a speaker (left the match, died, match over). */
  silence(key?: string) {
    for (const [k, st] of this.state) if (key === undefined || k === key) { st.cur?.handle.stop(); st.cur = null; }
    if (key === undefined) { this.pending.clear(); this.waiting.clear(); } else { this.pending.delete(key); this.waiting.delete(key); }
  }

  /** Start decoding the takes these survivors will use, so the first shout is not late. */
  prepare(characters: CharacterId[]) {
    const voices = new Set<string>([DEFAULT_VOICE, ...characters.map((c) => CHARACTER_VOICE[c] ?? DEFAULT_VOICE)]);
    for (const v of voices) for (const t of this.library.ofVoice(v)) this.player.load(t);
  }

  /** Forget per-speaker memory (new match). */
  reset() { this.silence(); this.state.clear(); }

  private st(key: string): SpeakerState {
    let s = this.state.get(key);
    if (!s) { s = { cur: null, lastEnd: -Infinity, lastPriority: 0, lastLine: new Map(), lastAt: new Map() }; this.state.set(key, s); }
    return s;
  }

  private note(key: string, category: VoiceCategory, result: VoiceResult, extra: Partial<VoiceLogEntry> = {}) {
    this.log.push({ t: this.now(), key, category, result, ...extra });
    if (this.log.length > 200) this.log.splice(0, this.log.length - 200);
  }

  private decide(sp: Speaker, category: VoiceCategory, until?: number) {
    const now = this.now();
    const rule = CATEGORY_RULES[category];
    const st = this.st(sp.key);
    if (!this.enabled) return this.note(sp.key, category, 'off');
    const cur = st.cur && st.cur.handle.end > now ? st.cur : null;
    if (!cur) st.cur = null;
    if (cur && rule.priority <= CATEGORY_RULES[cur.category].priority) return this.note(sp.key, category, 'busy');
    if (!cur && rule.priority <= st.lastPriority && now < st.lastEnd + MIN_GAP) return this.note(sp.key, category, 'gap');
    if (rule.cooldown > 0 && now < (st.lastAt.get(category) ?? -Infinity) + rule.cooldown) return this.note(sp.key, category, 'cooldown');
    if (!sp.local && !cur) {
      let others = 0;
      for (const [k, s] of this.state) if (k !== sp.key && s.cur && s.cur.handle.end > now) others++;
      if (others >= MAX_SPEAKERS) return this.note(sp.key, category, 'crowd');
    }
    const voice = CHARACTER_VOICE[sp.character] ?? DEFAULT_VOICE;
    const takes = this.library.resolve(voice, category);
    if (!takes.length) return this.note(sp.key, category, 'missing');
    const ready = takes.filter((t) => this.player.ready(t));
    if (!ready.length) {
      for (const t of takes) this.player.load(t);
      this.waiting.set(sp.key, { sp, category, until: until ?? now + LOAD_GRACE });
      return this.note(sp.key, category, 'loading');
    }
    const take = pickTake(ready, st.lastLine.get(category) ?? null, this.random)!;
    const gainDb = rule.gainDb + (VOICES[take.voice]?.gainDb ?? 0);
    const interrupted = cur?.category;
    const handle = this.player.play(take, sp, gainDb);
    if (!handle) return this.note(sp.key, category, 'audio');
    if (cur) cur.handle.stop();
    st.cur = { category, handle };
    st.lastEnd = handle.end;
    st.lastPriority = rule.priority;
    st.lastLine.set(category, take.line);
    st.lastAt.set(category, now);
    this.note(sp.key, category, 'played', { line: take.line, voice: take.voice, ...(interrupted ? { interrupted } : {}) });
  }
}

/** Fetches, decodes and normalises the takes, and plays them through the game's audio engine. */
class WebVoicePlayer implements VoicePlayer {
  private buffers = new Map<string, { buf: AudioBuffer; gain: number }>();
  private loading = new Set<string>();
  private failed = new Set<string>();

  ready(t: VoiceTake) {
    if (this.buffers.has(t.url)) return true;
    this.load(t);
    return false;
  }

  load(t: VoiceTake) {
    const ctx = audio.ctx;
    if (!ctx || this.buffers.has(t.url) || this.loading.has(t.url) || this.failed.has(t.url)) return;
    this.loading.add(t.url);
    fetch(t.url)
      .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
      .then((data) => new Promise<AudioBuffer>((res, rej) => { const p = ctx.decodeAudioData(data, res, rej); if (p) p.catch(rej); }))
      .then((buf) => {
        // loudness from the louder channel's speech level (mono recordings are the norm)
        let gain = Infinity;
        for (let c = 0; c < buf.numberOfChannels; c++) gain = Math.min(gain, speechGain(buf.getChannelData(c), buf.sampleRate));
        this.buffers.set(t.url, { buf, gain: Number.isFinite(gain) ? gain : 1 });
      })
      .catch((err) => { this.failed.add(t.url); console.warn('Fala indisponível:', t.url, err); })
      .finally(() => this.loading.delete(t.url));
  }

  play(t: VoiceTake, sp: Speaker, gainDb: number): VoiceHandle | null {
    const b = this.buffers.get(t.url);
    if (!b) return null;
    return audio.voice(b.buf, { owner: sp.key, local: sp.local, gain: b.gain * Math.pow(10, gainDb / 20) });
  }
}

/** Every recording found under assets/voice at build time. */
export function bundledLibrary(): VoiceLibrary {
  const files = import.meta.glob('../assets/voice/**/*.{mp3,ogg,wav,m4a,opus}', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
  const lib = new VoiceLibrary();
  for (const [path, url] of Object.entries(files)) { const t = parseVoiceFile(path, url); if (t) lib.add(t); }
  return lib;
}

export const voice = new VoiceDirector(bundledLibrary(), new WebVoicePlayer(), () => audio.ctx?.currentTime ?? 0);
