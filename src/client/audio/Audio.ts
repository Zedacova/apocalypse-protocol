/**
 * Game audio (WebAudio). Weapons, their mechanisms and explosions are physically modelled layers baked per gun
 * into a sample bank (synth.ts / bank.ts, rendered on the player's machine — nothing is downloaded) and played
 * through a small mixing engine:
 *
 *  - first person: the shooter hears a stereo, close-up "fp" layer with the gun's action, its own burst tail on
 *    release, foley cued frame-exactly by the viewmodel choreography, a short duck of the world around them;
 *  - third person: other players' shots are positioned at the muzzle, with a near / distant layer crossfade by
 *    distance, muzzle directivity (duller behind the gun), the bullet's crack only in front of it, air
 *    absorption, a speed-of-sound delay far away, and occlusion through walls (low-passed, more reverb);
 *  - space: the listener's room type selects the reverb (small room, room, corridor, tunnel, hall, open air
 *    with slap-back echo), cross-faded as they walk between spaces;
 *  - budget: a hard voice cap with priority stealing, per-shooter choke for automatic fire, short buffers,
 *    equal-power panning on weak machines, a glue compressor and a limiter on the master.
 *
 * Creatures, machines, stingers and ambience stay synthesised live (oscillators and filtered noise).
 *
 * Survivors' shouted lines (recordings, chosen by Voice.ts) go through their own voice bus: rumble cut, a
 * presence lift so words stay clear over gunfire, gentle compression. The local player's lines are heard dry
 * and close while the music dips under them; other players' lines sound from where they stand.
 */
import { WEAPONS, actionCycle, fireInterval } from '../../shared/weapons';
import { music } from './Music';
import { SoundBank } from './bank';
import { VARIANTS, isAutoWeapon } from './synth';
import { SCRAP_FLOOR, SCRAP_IMPACTS } from './scrapSynth';
import { LAB_FLOOR, LAB_IMPACTS, LAB_LOOPS } from './labSynth';
import { SCRAP_MARKS } from '../scrapMarks';
import { handling, shotProfile } from './weaponProfiles';
import { cueEvents, cycleScript, dryEvent, foleySize, reloadScript, weaponFoley } from './foleyMap';

type Vec = { x: number; y: number; z: number };
/** foley events that land on the floor: baked per surface */
const FLOOR_EVENTS = new Set(['magDropP', 'magDropS', 'casesFall', 'casePistol', 'caseHull', ...SCRAP_FLOOR, ...LAB_FLOOR]);
/** impacts with per-surface variants */
const IMPACT_FLOOR = new Set([...SCRAP_FLOOR, ...LAB_FLOOR]);

export type EnvKind = 'small' | 'room' | 'corridor' | 'tunnel' | 'hall' | 'outdoor';
/** What the audio needs to know about the world (provided by the game once the map is built). */
export interface AudioProbe {
  env(x: number, y: number, z: number): EnvKind;
  los(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean;
  surface(x: number, z: number): string;
}

/** Per space: reverb return, send of the shooter's own gun, send of world sources, open-air echo. */
const ENV_MIX: Record<EnvKind, { ret: number; fp: number; world: number; echo: number }> = {
  small: { ret: 0.85, fp: 0.3, world: 0.5, echo: 0 },
  room: { ret: 0.95, fp: 0.36, world: 0.58, echo: 0 },
  corridor: { ret: 1, fp: 0.44, world: 0.68, echo: 0 },
  tunnel: { ret: 1.1, fp: 0.52, world: 0.78, echo: 0 },
  hall: { ret: 1.1, fp: 0.52, world: 0.78, echo: 0 },
  outdoor: { ret: 0.6, fp: 0.18, world: 0.3, echo: 0.3 },
};
const ENVS = Object.keys(ENV_MIX) as EnvKind[];

interface Voice {
  srcs: AudioBufferSourceNode[];
  out: GainNode;
  nodes: AudioNode[];
  start: number;
  end: number;
  prio: number;
  owner: string;
  kind: 'shot' | 'tail' | 'foley' | 'boom' | 'case';
  /** fading out after a steal / choke: no longer counts against the budget */
  stopping?: boolean;
  /** current gain target of `out` (masking lowers it) */
  g: number;
}
interface Layer { buf: AudioBuffer; gain: number; delay?: number }
interface PlayOpts {
  layers: Layer[];
  pos?: Vec | null;
  gain: number;
  rate?: number;
  lp?: number;
  send: number;
  pan?: number;
  owner: string;
  prio: number;
  kind: Voice['kind'];
  bus: AudioNode;
  when?: number;
}
interface Pending { t: number; owner: string; weapon: string; cue: string; pos: Vec | null }
/**
 * A held loop (flame, spray, motor, rotor, coil charge): kept alive by being asked for again before `until`, faded
 * out once it lapses. World loops (other players) follow their owner and the propagation like any source.
 */
interface LoopVoice {
  src: AudioBufferSourceNode; g: GainNode; nodes: AudioNode[]; lp: BiquadFilterNode | null; pan: PannerNode | null;
  owner: string; until: number; level: number; rate: number; pos: Vec | null;
  /** a rising pitch (the coils charging): rate goes `rise[0]` → `rise[1]` over `rise[3]` s from `rise[2]` */
  rise: [number, number, number, number] | null;
}

/** another player's line being heard: its panner and propagation stages */
interface SpeechVoice { owner: string; pan: PannerNode; lp: BiquadFilterNode; occ: GainNode; rv: GainNode; next: number; pos: Vec | null }
/** voice bus level at 100% (takes are normalised to -14 dBFS speech level before it) */
const VOICE_LEVEL = 0.9;
/** music and ambience level under the local player's own line */
const MUSIC_DIP = 0.55;

const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

export class Audio {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private deafLp!: BiquadFilterNode;
  private ringOsc: OscillatorNode | null = null;
  private ringGain: GainNode | null = null;
  private deafLevel = 0;
  private sfx!: GainNode;
  private music!: GainNode;
  private fpBus!: GainNode;
  private worldBus!: GainNode;
  private foleyBus!: GainNode;
  private revIn!: GainNode;
  private revOut!: GainNode;
  private conv: ConvolverNode[] = [];
  private convGain: GainNode[] = [];
  private convEnv: (EnvKind | null)[] = [null, null];
  private convActive = 0;
  private echoGain!: GainNode;
  private noise!: AudioBuffer;
  private ambientStarted = false;
  private heart: { t: number } = { t: 0 };
  private voices = 0;
  volume = 0.8;
  musicVolume = 0.6;
  /** survivors' lines (0 = off) */
  voiceVolume = 1;
  private voiceBus!: GainNode;
  /** music and ambience, dipped under the local player's own lines */
  private voiceDip!: GainNode;
  private duckUntil = 0;
  private speech: SpeechVoice[] = [];

  bank: SoundBank | null = null;
  private probe: AudioProbe | null = null;
  /** current position of a sound's owner ('p<id>'), for sequences that follow a moving player */
  sourcePos: ((owner: string) => Vec | null) | null = null;
  private live: Voice[] = [];
  private sched: Pending[] = [];
  private L: Vec = { x: 0, y: 0, z: 0 };
  private envNow: EnvKind = 'room';
  private envStale = false;
  private envCheck = 0;
  private lastVar = new Map<string, number>();
  private lastCase = 0;
  private fpTail: AudioBufferSourceNode | null = null;
  /** weak machine: fewer voices, equal-power panning */
  lowPower = false;
  maxVoices = 40;
  /** diagnostics (tests): voices started / stolen / dropped */
  stats = { started: 0, stolen: 0, dropped: 0, choked: 0 };
  /** final output (after the limiter) and the last third-person shot's propagation, for diagnostics */
  outNode: AudioNode | null = null;
  last3p: { d: number; blocked: boolean; near: number; far: number; crack: number; lp: number; env: EnvKind } | null = null;

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)({ latencyHint: 'interactive' });
    this.ctx = ctx;
    const nav = typeof navigator !== 'undefined' ? navigator : null;
    this.lowPower = !!nav && ((nav.hardwareConcurrency ?? 8) <= 4 || /CrOS/.test(nav.userAgent));
    this.maxVoices = this.lowPower ? 26 : 40;
    // master: glue compression, then a limiter: loud moments get denser, never clip
    this.master = ctx.createGain();
    this.master.gain.value = this.volume;
    const glue = ctx.createDynamicsCompressor();
    glue.threshold.value = -16; glue.knee.value = 8; glue.ratio.value = 3; glue.attack.value = 0.004; glue.release.value = 0.22;
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -2.5; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.08;
    this.master.connect(glue).connect(lim).connect(ctx.destination);
    this.outNode = lim;
    // the game's sounds go through a low-pass a Gritador's scream closes (deafened survivor), with a ringing whine
    this.deafLp = ctx.createBiquadFilter(); this.deafLp.type = 'lowpass'; this.deafLp.frequency.value = 22000; this.deafLp.Q.value = 0.7;
    this.deafLp.connect(this.master);
    this.sfx = ctx.createGain(); this.sfx.connect(this.deafLp);
    this.voiceDip = ctx.createGain(); this.voiceDip.connect(this.master);
    this.music = ctx.createGain(); this.music.gain.value = this.musicVolume; this.music.connect(this.voiceDip);
    // the soundtrack has its own volume; it goes straight to the master (through the voice dip), bypassing stingers/ambience
    music.attach(ctx, this.voiceDip);
    // voice bus: cut rumble and handling noise, lift the consonants' presence band, compress the shouts
    this.voiceBus = ctx.createGain(); this.voiceBus.gain.value = this.voiceVolume * VOICE_LEVEL;
    const vhp = ctx.createBiquadFilter(); vhp.type = 'highpass'; vhp.frequency.value = 110; vhp.Q.value = 0.7;
    const vpres = ctx.createBiquadFilter(); vpres.type = 'peaking'; vpres.frequency.value = 3200; vpres.Q.value = 0.9; vpres.gain.value = 3;
    const vcomp = ctx.createDynamicsCompressor();
    vcomp.threshold.value = -20; vcomp.knee.value = 6; vcomp.ratio.value = 3.5; vcomp.attack.value = 0.003; vcomp.release.value = 0.15;
    this.voiceBus.connect(vhp).connect(vpres).connect(vcomp).connect(this.sfx);
    this.fpBus = ctx.createGain(); this.fpBus.gain.value = 0.8; this.fpBus.connect(this.sfx);
    // world bus glue: many guns at once get denser, not louder (keeps the master limiter out of the way)
    const wglue = ctx.createDynamicsCompressor();
    wglue.threshold.value = -20; wglue.knee.value = 10; wglue.ratio.value = 4; wglue.attack.value = 0.003; wglue.release.value = 0.18;
    this.worldBus = ctx.createGain(); this.worldBus.connect(wglue).connect(this.sfx);
    this.foleyBus = ctx.createGain(); this.foleyBus.gain.value = 0.62; this.foleyBus.connect(this.sfx);
    // reverb: two convolvers cross-faded when the listener changes space, plus an open-air slap-back echo
    this.revIn = ctx.createGain();
    this.revOut = ctx.createGain(); this.revOut.connect(this.sfx);
    for (let i = 0; i < 2; i++) {
      const c = ctx.createConvolver(); c.normalize = false;
      const g = ctx.createGain(); g.gain.value = 0;
      this.revIn.connect(c).connect(g).connect(this.revOut);
      this.conv.push(c); this.convGain.push(g);
    }
    const dl = ctx.createDelay(1); dl.delayTime.value = 0.23;
    const fb = ctx.createGain(); fb.gain.value = 0.28;
    const dlp = ctx.createBiquadFilter(); dlp.type = 'lowpass'; dlp.frequency.value = 1600;
    this.echoGain = ctx.createGain(); this.echoGain.gain.value = 0;
    this.revIn.connect(dl).connect(dlp).connect(fb).connect(dl);
    dlp.connect(this.echoGain).connect(this.sfx);
    const len = ctx.sampleRate * 2;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.bank = new SoundBank(ctx);
    // rooms and the always-needed foley first; then explosions
    this.bank.request(ENVS.map((e) => 'ir/' + e), true);
    this.setEnv('room', true);
    const floor: string[] = [];
    for (const ev of ['casePistol', 'caseRifle', 'caseHull']) for (let v = 0; v < VARIANTS.foley; v++) floor.push(this.foleyKey(ev, 'medium', v, true));
    const booms: string[] = [];
    for (const s of ['gren', 'rocket', 'big']) for (let v = 0; v < VARIANTS.boom; v++) booms.push(`boom/${s}/near/${v}`, `boom/${s}/dist/${v}`);
    this.bank.request([...floor, ...booms]);
  }

  setVolume(v: number, m: number) {
    this.volume = v; this.musicVolume = m;
    if (this.ctx) { this.master.gain.value = v; this.music.gain.value = m; }
  }

  setVoiceVolume(v: number) {
    this.voiceVolume = Math.max(0, Math.min(1, v));
    if (this.ctx) this.voiceBus.gain.setTargetAtTime(this.voiceVolume * VOICE_LEVEL, this.ctx.currentTime, 0.03);
  }

  /** World queries (room type, line of sight, floor surface). */
  setProbe(p: AudioProbe | null) { this.probe = p; this.envCheck = 0; }

  setListener(pos: Vec, fx: number, fy: number, fz: number) {
    if (!this.ctx) return;
    const l = this.ctx.listener;
    const t = this.ctx.currentTime;
    this.L.x = pos.x; this.L.y = pos.y; this.L.z = pos.z;
    if (l.positionX) {
      l.positionX.setValueAtTime(pos.x, t); l.positionY.setValueAtTime(pos.y, t); l.positionZ.setValueAtTime(pos.z, t);
      l.forwardX.setValueAtTime(fx, t); l.forwardY.setValueAtTime(fy, t); l.forwardZ.setValueAtTime(fz, t);
      l.upX.setValueAtTime(0, t); l.upY.setValueAtTime(1, t); l.upZ.setValueAtTime(0, t);
    } else {
      l.setPosition(pos.x, pos.y, pos.z);
      l.setOrientation(fx, fy, fz, 0, 1, 0);
    }
    this.tick();
  }

  /** Per frame: fire due third-person foley, follow the listener's space. */
  tick() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.sched.length) {
      const due = this.sched.filter((p) => p.t <= now + 0.05);
      if (due.length) {
        this.sched = this.sched.filter((p) => p.t > now + 0.05);
        for (const p of due) {
          const pos = this.sourcePos?.(p.owner) ?? p.pos;
          if (pos) this.foley(p.weapon, p.cue, pos, p.owner, Math.max(now, p.t));
        }
      }
    }
    if (now >= this.envCheck) {
      this.envCheck = now + 0.25;
      const e = this.probe ? this.probe.env(this.L.x, this.L.y, this.L.z) : this.envNow;
      if (e !== this.envNow || this.envStale) this.setEnv(e);
    }
    if (this.live.length > 64) this.reap(now);
    if (this.loops.size) this.tickLoops(now);
    // other players' lines follow them while they shout
    for (const v of this.speech) this.placeSpeech(v, now);
  }

  /** Cross-fade the reverb to another space's impulse. */
  private setEnv(e: EnvKind, instant = false) {
    const ctx = this.ctx!;
    // the impulses are rendered by the worker right after start-up: until this one is ready the previous
    // space keeps ringing (or the dry mix, at start) instead of blocking the main thread on a synchronous render
    const ir = this.bank!.get('ir/' + e);
    this.envNow = e;
    this.envStale = !ir;
    if (!ir) return;
    if (!this.conv[this.convActive].buffer) instant = true;
    const now = ctx.currentTime;
    const next = this.convEnv[this.convActive] === e ? this.convActive : 1 - this.convActive;
    if (next !== this.convActive || !this.conv[next].buffer) {
      if (this.conv[next].buffer !== ir) this.conv[next].buffer = ir;
      this.convEnv[next] = e;
    }
    const m = ENV_MIX[e];
    const tc = instant ? 0.001 : 0.25;
    this.convGain[next].gain.setTargetAtTime(1, now, tc);
    if (next !== this.convActive) this.convGain[this.convActive].gain.setTargetAtTime(0, now, tc);
    this.convActive = next;
    this.revOut.gain.setTargetAtTime(m.ret, now, tc);
    this.echoGain.gain.setTargetAtTime(m.echo, now, tc);
  }

  // ---------------------------------------------------------------- voice engine
  private reap(now: number) { this.live = this.live.filter((v) => v.end > now); }

  private stopVoice(v: Voice, fade = 0.02) {
    const now = this.ctx!.currentTime;
    v.out.gain.cancelScheduledValues(now);
    v.out.gain.setTargetAtTime(0, now, fade / 3);
    for (const s of v.srcs) { try { s.stop(now + fade * 2); } catch { /* not started */ } }
    v.end = Math.min(v.end, now + fade * 2);
    v.stopping = true;
  }

  /** Start a voice (one or more layers through one gain / filter / panner chain). Null when it lost the budget. */
  private play(o: PlayOpts): Voice | null {
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const when = Math.max(now, o.when ?? now);
    this.reap(now);
    // per-owner choke: automatic fire keeps only the last few reports ringing
    if (o.kind === 'shot') {
      const mine = this.live.filter((v) => v.owner === o.owner && v.kind === 'shot' && !v.stopping);
      const cap = o.owner === 'me' ? 4 : 3;
      for (let i = 0; i <= mine.length - cap; i++) { this.stopVoice(mine[i], 0.03); this.stats.choked++; }
      // masking: a new blast buries the field of the previous ones (each round stays distinct over a steady
      // wash instead of the washes piling up into a roar)
      for (let i = Math.max(0, mine.length - cap + 1); i < mine.length; i++) {
        const v = mine[i];
        if (now - v.start < 0.012) continue;
        v.g *= 0.6;
        v.out.gain.cancelScheduledValues(now);
        v.out.gain.setTargetAtTime(v.g, now, 0.012);
      }
    }
    if (o.kind === 'case' && this.live.filter((v) => v.kind === 'case' && v.end > now).length >= 6) { this.stats.dropped++; return null; }
    const active = this.live.filter((v) => v.end > now && !v.stopping);
    if (active.length >= this.maxVoices) {
      let low: Voice | null = null;
      for (const v of active) if (!low || v.prio < low.prio) low = v;
      if (!low || low.prio >= o.prio) { this.stats.dropped++; return null; }
      this.stopVoice(low, 0.015);
      this.stats.stolen++;
    }
    const out = ctx.createGain();
    out.gain.value = o.gain;
    const nodes: AudioNode[] = [out];
    let tail: AudioNode = out;
    if (o.lp !== undefined && o.lp < 16000) {
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.max(200, o.lp); f.Q.value = 0.5;
      tail.connect(f); tail = f; nodes.push(f);
    }
    if (o.send > 0.001) {
      const s = ctx.createGain(); s.gain.value = o.send;
      tail.connect(s).connect(this.revIn); nodes.push(s);
    }
    if (o.pos) {
      const p = ctx.createPanner();
      p.panningModel = !this.lowPower && dist(o.pos, this.L) < 14 ? 'HRTF' : 'equalpower';
      p.distanceModel = 'linear'; p.rolloffFactor = 0; p.refDistance = 1; p.maxDistance = 10000;
      p.positionX.value = o.pos.x; p.positionY.value = o.pos.y; p.positionZ.value = o.pos.z;
      tail.connect(p); tail = p; nodes.push(p);
    } else if (o.pan) {
      const p = ctx.createStereoPanner(); p.pan.value = o.pan;
      tail.connect(p); tail = p; nodes.push(p);
    }
    tail.connect(o.bus);
    const srcs: AudioBufferSourceNode[] = [];
    let end = when;
    let longest: AudioBufferSourceNode | null = null;
    const rate = o.rate ?? 1;
    for (const l of o.layers) {
      if (l.gain <= 0.0005) continue;
      const s = ctx.createBufferSource();
      s.buffer = l.buf; s.playbackRate.value = rate;
      if (l.gain !== 1) { const g = ctx.createGain(); g.gain.value = l.gain; s.connect(g).connect(out); nodes.push(g); } else s.connect(out);
      const t0 = when + (l.delay ?? 0);
      s.start(t0);
      const e = t0 + l.buf.duration / rate;
      if (e > end) { end = e; longest = s; }
      srcs.push(s);
    }
    if (!longest) { for (const n of nodes) n.disconnect(); return null; }
    longest.onended = () => { for (const s of srcs) s.disconnect(); for (const n of nodes) n.disconnect(); };
    const v: Voice = { srcs, out, nodes, start: when, end: end + 0.05, prio: o.prio, owner: o.owner, kind: o.kind, g: o.gain };
    this.live.push(v);
    this.stats.started++;
    return v;
  }

  /** Random variant, never the same one twice in a row. */
  private variant(key: string, n: number) {
    if (n <= 1) return 0;
    const last = this.lastVar.get(key) ?? -1;
    let v = Math.floor(Math.random() * (n - 1));
    if (v >= last && last >= 0) v++;
    this.lastVar.set(key, v);
    return v;
  }
  private jit(amt: number) { return 1 + (Math.random() * 2 - 1) * amt; }

  /** Propagation from a world source to the listener: distance, line of sight, air, the source's space. */
  private path(pos: Vec, lift = 0, minD = 1.2) {
    const d = dist(pos, this.L);
    // (sources lying on the floor are tested from a little above it, or the floor itself would occlude them)
    const blocked = !!this.probe && d > minD && !this.probe.los(this.L.x, this.L.y, this.L.z, pos.x, pos.y + lift, pos.z);
    const srcEnv = this.probe ? this.probe.env(pos.x, pos.y, pos.z) : this.envNow;
    let lp = 900 + 17000 * Math.exp(-d / 38);
    if (blocked) lp = Math.min(lp, 700);
    return { d, blocked, lp, srcEnv };
  }

  // ---------------------------------------------------------------- weapons
  /** Bake a weapon's layers in the background (the shooter's own: fp / tail / foley; anyone's: tp / crack / dist). */
  prepareWeapon(id: string, local: boolean) {
    if (!this.bank || !id) return;
    const keys: string[] = [];
    if (local) {
      for (let v = 0; v < VARIANTS.fp; v++) keys.push(`shot/${id}/fp/${v}`);
      if (isAutoWeapon(id)) for (let v = 0; v < VARIANTS.tail; v++) keys.push(`shot/${id}/tail/${v}`);
    }
    {
      // handling foley (other players' reloads and cycling are heard too)
      const size = foleySize(id);
      for (const ev of weaponFoley(id)) for (let v = 0; v < VARIANTS.foley; v++) {
        // events landing on the floor are baked per surface
        if (FLOOR_EVENTS.has(ev)) for (const surf of ['concrete', 'metal', 'dirt']) keys.push(this.foleyKey(ev, size, v, true, surf));
        else keys.push(this.foleyKey(ev, size, v, false));
      }
    }
    // the scrap line's impacts (per surface where it matters) and the bottle rocket's burst
    for (const ev of [...SCRAP_IMPACTS[id] ?? [], ...LAB_IMPACTS[id] ?? []]) for (let v = 0; v < VARIANTS.foley; v++) {
      if (IMPACT_FLOOR.has(ev)) for (const surf of ['concrete', 'metal', 'dirt']) keys.push(this.foleyKey(ev, 'medium', v, true, surf));
      else keys.push(this.foleyKey(ev, 'medium', v, false));
    }
    if (id === 'bottlerocket') for (let v = 0; v < VARIANTS.boom; v++) keys.push(`boom/bottle/near/${v}`, `boom/bottle/dist/${v}`);
    if (id === 'ricochet') for (let v = 0; v < VARIANTS.boom; v++) keys.push(`boom/ricochet/near/${v}`, `boom/ricochet/dist/${v}`);
    // the experimental line's held loops (flame, spray, rotor, coil charge, saw motor)
    for (const l of LAB_LOOPS[id] ?? []) keys.push(`loop/${l}`);
    for (let v = 0; v < VARIANTS.tp; v++) keys.push(`shot/${id}/tp/${v}`);
    if (shotProfile(id).crack > 0.3) for (let v = 0; v < VARIANTS.crack; v++) keys.push(`shot/${id}/crack/${v}`);
    for (let v = 0; v < VARIANTS.dist; v++) keys.push(`shot/${id}/dist/${v}`);
    this.bank.request(keys);
  }
  private foleyKey(ev: string, size: string, v: number, floor: boolean, surf = 'concrete') {
    return `foley/${ev}/${size}/${v}` + (floor ? '/' + surf : '');
  }

  /**
   * One report. `pos` null = the local player's own gun (first person); otherwise another player's muzzle, with
   * `dir` their aim, so the blast is shaped by where the gun points relative to the listener.
   */
  shot(weapon: string, tier: number, pos: Vec | null, dir?: Vec | null, owner = 'me') {
    if (!this.ctx || !this.bank) return;
    const P = shotProfile(weapon);
    const def = WEAPONS[weapon];
    const now = this.ctx.currentTime;
    const rate = this.jit(0.012) * (1 + tier * 0.012);
    if (!pos) {
      // ----------------------------------------------- first person
      const v = this.variant(weapon + '/fp', VARIANTS.fp);
      const buf = this.bank.need(`shot/${weapon}/fp/${v}`);
      const m = ENV_MIX[this.envNow];
      const layers: Layer[] = [{ buf, gain: 1 }];
      if (tier > 0) layers.push({ buf: this.bank.need(`foley/tierZap/medium/${this.variant('tier', VARIANTS.foley)}`), gain: 0.25 + 0.12 * tier, delay: 0.004 });
      // a stream's spurts ride on its held loop: each one is a pulse in it, not a report of its own
      const pulse = def?.stream ? 0.5 : 1;
      this.play({ layers, gain: 0.95 * pulse * this.jit(0.07), rate, send: m.fp * (0.7 + 0.35 * P.power), owner: 'me', prio: 100, kind: 'shot', bus: this.fpBus });
      // the burst tail rings out only once the trigger is released (next shot cancels it)
      if (isAutoWeapon(weapon) && def) {
        if (this.fpTail) { try { this.fpTail.stop(); } catch { /* ended */ } this.fpTail = null; }
        const iv = fireInterval(def, tier);
        const tb = this.bank.get(`shot/${weapon}/tail/${this.variant(weapon + '/tail', VARIANTS.tail)}`);
        if (tb) {
          const s = this.ctx.createBufferSource(); s.buffer = tb;
          const g = this.ctx.createGain(); g.gain.value = 0.9;
          const sg = this.ctx.createGain(); sg.gain.value = m.fp * 0.8;
          s.connect(g).connect(this.fpBus); g.connect(sg).connect(this.revIn);
          s.start(now + iv * 1.35);
          s.onended = () => { s.disconnect(); g.disconnect(); sg.disconnect(); };
          this.fpTail = s;
        }
      }
      // the shooter's own report masks the world for an instant (keeps their gun clear and punchy)
      this.duck((0.18 + 0.12 * Math.min(1.5, P.power)) * (def?.stream ? 0.35 : 1), 0.09);
      return;
    }
    // ----------------------------------------------- third person
    const { d, blocked, lp: air, srcEnv } = this.path(pos);
    if (d > 170) return;
    let front = 0.75;
    if (dir) {
      const ux = (this.L.x - pos.x) / (d || 1), uy = (this.L.y - pos.y) / (d || 1), uz = (this.L.z - pos.z) / (d || 1);
      front = (1 + dir.x * ux + dir.y * uy + dir.z * uz) / 2;
    }
    const att = 4 / Math.max(4, d);
    let near = att * clamp01(1 - (d - 12) / 40) * (0.55 + 0.45 * front);
    let far = clamp01((d - 5) / 25) * Math.pow(10 / Math.max(10, d), 0.75) * 0.9;
    // the bullet cracks past only if the listener is near its path, in front of the shooter
    let crack = 0, crackDelay = 0;
    if (dir && P.crack > 0.3 && !blocked) {
      const rx = this.L.x - pos.x, ry = this.L.y - pos.y, rz = this.L.z - pos.z;
      const proj = rx * dir.x + ry * dir.y + rz * dir.z;
      if (proj > 3) {
        const miss = Math.hypot(rx - dir.x * proj, ry - dir.y * proj, rz - dir.z * proj);
        if (miss < 9) { crack = P.crack * (1 - miss / 9) * 0.8; crackDelay = proj / 800 + miss / 343; }
      }
    }
    let lp = air * (0.45 + 0.55 * front);
    let send = ENV_MIX[srcEnv].world * (1 + d / 25) * (srcEnv === 'outdoor' && this.envNow !== 'outdoor' ? 0.6 : 1);
    if (blocked) { near *= 0.32; far *= 0.75; crack = 0; send *= 1.35; lp = Math.min(lp, 700); }
    // speed of sound: the report trails the crack far away (kept modest so it never reads as lag)
    const delay = d > 25 ? Math.min(0.35, (d - 25) / 343) : 0;
    const layers: Layer[] = [];
    const tp = this.bank.get(`shot/${weapon}/tp/${this.variant(weapon + '/tp', VARIANTS.tp)}`) ?? (near > 0.05 ? this.bank.need(`shot/${weapon}/tp/0`) : null);
    if (tp && near > 0.002) layers.push({ buf: tp, gain: near, delay: Math.max(0, delay - crackDelay) });
    const ds = this.bank.get(`shot/${weapon}/dist/${this.variant(weapon + '/dist', VARIANTS.dist)}`) ?? (far > 0.05 ? this.bank.need(`shot/${weapon}/dist/0`) : null);
    if (ds && far > 0.002) layers.push({ buf: ds, gain: far, delay: Math.max(0, delay - crackDelay) });
    if (crack > 0.02) {
      const cb = this.bank.get(`shot/${weapon}/crack/${this.variant(weapon + '/crack', VARIANTS.crack)}`);
      if (cb) layers.push({ buf: cb, gain: crack, delay: 0 });
    }
    this.last3p = { d, blocked, near, far, crack, lp, env: srcEnv };
    // the experimental machines that keep sounding between shots: their loop follows the shooter
    if (def?.family === 'lab' && d < 45) {
      if (weapon === 'incinerator') this.loop(owner, 'flame', 0.8, 1, pos, 0.22);
      else if (weapon === 'acid') this.loop(owner, 'acid', 0.6, 1, pos, 0.22);
      else if (weapon === 'nailgun') this.loop(owner, 'rotor', 0.5, 1.15, pos, 0.2);
      else if (weapon === 'railgun') this.loop(owner, 'charge', 0, 1, pos); // the shot ends the charge
    }
    if (!layers.length) return;
    // density: with many reports already ringing each new one comes in a little lower (sum stays controlled)
    const ringing = this.live.filter((v) => v.kind === 'shot' && v.owner !== 'me' && v.end > now).length;
    const dens = Math.sqrt(5 / Math.max(5, ringing));
    this.play({ layers, pos, gain: 0.85 * dens * this.jit(0.06), rate, lp, send: send * 0.55, owner, prio: 40 * (near + far + crack) * (0.5 + P.power), kind: 'shot', bus: this.worldBus });
    // hand-cycled actions are heard close by
    const steps = cycleScript(weapon);
    if (steps.length && def && d < 18) {
      const base = SCRAP_MARKS[weapon] ? SCRAP_MARKS[weapon].cycle ?? 0.5 : handling(weapon) === 'pump' ? 0.5 : handling(weapon) === 'bolt' ? 0.82 : 0.56;
      const c = actionCycle(def, tier, base);
      for (const [f, cue] of steps) this.sched.push({ t: now + f * c, owner, weapon, cue, pos });
    }
  }

  /** Momentary dip of the world and the music under the shooter's own report. */
  private duck(amount: number, release: number) {
    const now = this.ctx!.currentTime;
    for (const g of [this.worldBus.gain, this.music.gain]) {
      const base = g === this.music.gain ? this.musicVolume : 1;
      g.cancelScheduledValues(now);
      g.setTargetAtTime(base * (1 - amount), now, 0.004);
      g.setTargetAtTime(base, now + 0.03, release);
    }
  }

  /**
   * Mechanical foley cue (reload / cycling / handling). First person (pos null) when cued by the local
   * viewmodel; positional for other players.
   */
  cue(weapon: string, cue: string) { this.foley(weapon, cue, null, 'me'); }

  private foley(weapon: string, cue: string, pos: Vec | null, owner: string, when?: number) {
    if (!this.ctx || !this.bank) return;
    const calls = cueEvents(weapon, cue);
    if (!calls.length) return;
    const size = foleySize(weapon);
    let path: ReturnType<Audio['path']> | null = null;
    if (pos) { path = this.path(pos); if (path.d > 26) return; }
    const now = this.ctx.currentTime;
    for (const c of calls) {
      const surf = c.floor && this.probe ? this.probe.surface(pos ? pos.x : this.L.x, pos ? pos.z : this.L.z) : 'concrete';
      const key = this.foleyKey(c.ev, size, this.variant(c.ev + size, VARIANTS.foley), !!c.floor, surf);
      const buf = this.bank.need(key);
      const t = Math.max(now, (when ?? now) + c.delay);
      if (!pos) {
        this.play({ layers: [{ buf, gain: 1 }], gain: c.gain * this.jit(0.08), rate: this.jit(0.02), pan: c.pan, send: ENV_MIX[this.envNow].fp * 0.22, owner: 'me', prio: 30, kind: 'foley', bus: this.foleyBus, when: t });
      } else {
        const p = path!;
        const g = Math.pow(1.5 / Math.max(1.5, p.d), 1.1) * (p.blocked ? 0.35 : 1);
        if (g < 0.02) continue;
        this.play({ layers: [{ buf, gain: 1 }], pos, gain: c.gain * g * 1.1, rate: this.jit(0.02), lp: p.lp, send: ENV_MIX[p.srcEnv].world * 0.25, owner, prio: 8 * g, kind: 'foley', bus: this.worldBus, when: t });
      }
    }
  }

  /** Another player started reloading: their positional sequence, cancelled if the reload is interrupted. */
  remoteReload(owner: string, weapon: string, duration: number, empty: boolean, rounds: number) {
    if (!this.ctx) return;
    this.cancelOwner(owner);
    const now = this.ctx.currentTime;
    const pos = this.sourcePos?.(owner) ?? null;
    if (pos && dist(pos, this.L) > 26) return;
    for (const [f, cue] of reloadScript(weapon, empty, rounds)) this.sched.push({ t: now + f * duration, owner, weapon, cue, pos });
  }
  /** Another player switched weapons. */
  remoteSwitch(owner: string, from: string, to: string) {
    if (!this.ctx) return;
    this.cancelOwner(owner);
    const now = this.ctx.currentTime;
    if (from) this.sched.push({ t: now, owner, weapon: from, cue: 'holster', pos: null });
    if (to) this.sched.push({ t: now + 0.25, owner, weapon: to, cue: 'draw', pos: null });
  }
  /** Drop the scheduled foley of an owner (reload interrupted, player gone). */
  cancelOwner(owner: string) { this.sched = this.sched.filter((p) => p.owner !== owner); }

  /** Dry fire: hammer, striker or bolt on an empty chamber. */
  /** Experimental line, called every frame while one is held: trigger, coil charge, drum spin, stream (loops). */
  labHold(weapon: string, held: boolean, charge: number, spin: number, stream: boolean) {
    if (!this.ctx || !this.bank) return;
    const now = this.ctx.currentTime;
    const dt = Math.min(0.1, Math.max(0, now - this.labT));
    this.labT = now;
    switch (weapon) {
      case 'acid':
        this.loop('me', 'acid', stream ? 0.5 : 0, 1, null);
        this.loop('me', 'bubbling', stream ? 0.06 : 0.11, 1, null, 0.3); // the tank, always bubbling a little
        break;
      case 'incinerator': {
        // the regulator never holds the pressure quite still: a slow random walk of the flame's pitch and level
        this.press = Math.max(-1, Math.min(1, this.press + (Math.random() - 0.5) * dt * 6));
        this.loop('me', 'flame', stream ? 0.7 * (1 + 0.15 * this.press) : 0, 1 + 0.06 * this.press, null);
        this.loop('me', 'pilot', stream ? 0.04 : 0.13, 1, null, 0.3);
        break;
      }
      case 'nailgun': this.loop('me', 'rotor', spin > 0.02 ? 0.12 + 0.36 * spin : 0, 0.45 + 0.75 * spin, null); break;
      case 'railgun': this.loop('me', 'charge', charge > 0 ? 0.14 + 0.36 * charge : 0, 0.5 + 1.1 * charge, null); break;
      case 'sawlauncher': {
        // the motor idles while the machine is up and screams up on the trigger
        this.rev += ((held ? 1 : 0) - this.rev) * Math.min(1, dt * (held ? 5 : 2.5));
        this.loop('me', 'saw', 0.09 + 0.3 * this.rev, 0.62 + 0.62 * this.rev, null);
        break;
      }
    }
  }
  private labT = 0;
  private press = 0;
  private rev = 0;

  /** Another player's coils charging (positional whine rising with the charge) or let go. */
  labCharge(owner: string, on: boolean, time: number) {
    if (!this.ctx || !this.bank) return;
    const pos = this.sourcePos?.(owner) ?? null;
    if (!pos) return;
    if (!on) { this.loop(owner, 'charge', 0, 1, pos); return; }
    this.loop(owner, 'charge', 0.45, 0.5, pos, time + 0.6);
    const v = this.loops.get(owner + '|charge');
    if (v) v.rise = [0.5, 1.6, this.ctx.currentTime, time];
  }

  private loops = new Map<string, LoopVoice>();
  /**
   * Hold a loop at `level` / `rate` for `hold` s more (call again to keep it); level 0 lets it go. `pos` null: the
   * local player's own machine (first person); otherwise a positioned, occluded world source.
   */
  private loop(owner: string, name: string, level: number, rate: number, pos: Vec | null, hold = 0.15) {
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const key = owner + '|' + name;
    let v = this.loops.get(key);
    if (level <= 0.001) { if (v) v.until = 0; return; }
    if (!v) {
      // the budget: a handful of loops at most; another player's never displaces the local one
      if (this.loops.size >= (this.lowPower ? 4 : 7) && owner !== 'me') return;
      const buf = this.bank!.get(`loop/${name}`);
      if (!buf) return; // prewarmed with the weapon; skip the instant it is still baking
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      const g = ctx.createGain(); g.gain.value = 0;
      src.connect(g);
      const nodes: AudioNode[] = [g];
      let tail: AudioNode = g, lp: BiquadFilterNode | null = null, pan: PannerNode | null = null;
      if (pos) {
        lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.5; lp.frequency.value = 16000;
        pan = ctx.createPanner();
        pan.panningModel = this.lowPower ? 'equalpower' : 'HRTF';
        pan.distanceModel = 'linear'; pan.rolloffFactor = 0; pan.refDistance = 1; pan.maxDistance = 10000;
        tail.connect(lp).connect(pan); tail = pan; nodes.push(lp, pan);
      }
      tail.connect(pos ? this.worldBus : this.fpBus);
      const send = ctx.createGain(); send.gain.value = (pos ? 0.3 : 0.2) * ENV_MIX[this.envNow][pos ? 'world' : 'fp'];
      tail.connect(send).connect(this.revIn); nodes.push(send);
      src.start(now, Math.random() * buf.duration);
      v = { src, g, nodes, lp, pan, owner, until: 0, level, rate, pos, rise: null };
      this.loops.set(key, v);
    }
    v.until = now + hold; v.level = level; v.rate = rate; v.pos = pos;
    this.steerLoop(v, now);
  }
  private steerLoop(v: LoopVoice, now: number) {
    let gain = v.level, rate = v.rate;
    if (v.rise) rate = v.rise[0] + (v.rise[1] - v.rise[0]) * clamp01((now - v.rise[2]) / v.rise[3]);
    if (v.pos && v.pan && v.lp) {
      const p = this.path(v.pos, 0, 2);
      gain *= Math.pow(2 / Math.max(2, p.d), 1.05) * (p.blocked ? 0.35 : 1);
      v.lp.frequency.setTargetAtTime(p.lp, now, 0.05);
      v.pan.positionX.setTargetAtTime(v.pos.x, now, 0.03); v.pan.positionY.setTargetAtTime(v.pos.y, now, 0.03); v.pan.positionZ.setTargetAtTime(v.pos.z, now, 0.03);
    }
    v.g.gain.setTargetAtTime(gain, now, 0.035);
    v.src.playbackRate.setTargetAtTime(rate, now, 0.06);
  }
  /** Per tick: lapsed loops fade out and are freed; world loops follow their owner. */
  private tickLoops(now: number) {
    for (const [key, v] of this.loops) {
      if (now > v.until) {
        v.g.gain.cancelScheduledValues(now);
        v.g.gain.setTargetAtTime(0, now, 0.05);
        try { v.src.stop(now + 0.35); } catch { /* stopped */ }
        const nodes = v.nodes, src = v.src;
        src.onended = () => { src.disconnect(); for (const n of nodes) n.disconnect(); };
        this.loops.delete(key);
      } else if (v.owner !== 'me') {
        v.pos = this.sourcePos?.(v.owner) ?? v.pos;
        this.steerLoop(v, now);
      } else if (v.rise) this.steerLoop(v, now);
    }
  }
  /** Loops playing right now (diagnostics / tests). */
  get activeLoops() { return [...this.loops.keys()]; }

  empty(weapon = '') {
    if (!this.ctx || !this.bank) return;
    const ev = dryEvent(weapon);
    const buf = this.bank.need(this.foleyKey(ev, foleySize(weapon), this.variant(ev, VARIANTS.foley), false));
    this.play({ layers: [{ buf, gain: 1 }], gain: 0.9, rate: this.jit(0.02), pan: 0.1, send: 0.05, owner: 'me', prio: 30, kind: 'foley', bus: this.foleyBus });
  }

  /** Spent case / hull landing (first impact only; the baked event has its bounces). `size`: casing radius. */
  casing(x: number, y: number, z: number, speed: number, size: number) {
    if (!this.ctx || !this.bank) return;
    const now = this.ctx.currentTime;
    if (now - this.lastCase < 0.022) return;
    this.lastCase = now;
    const pos = { x, y, z };
    const { d, blocked, lp } = this.path(pos, 0.35, 3);
    if (d > 14) return;
    const ev = size >= 0.018 ? 'caseHull' : size >= 0.0105 ? 'caseRifle' : 'casePistol';
    const surf = this.probe ? this.probe.surface(x, z) : 'concrete';
    const buf = this.bank.need(this.foleyKey(ev, 'medium', this.variant(ev, VARIANTS.foley), true, surf));
    const g = Math.min(1, speed / 4) * Math.pow(1.5 / Math.max(1.5, d), 1.1) * (blocked ? 0.3 : 1);
    this.play({ layers: [{ buf, gain: 1 }], pos, gain: 0.75 * g, rate: this.jit(0.05), lp, send: 0.08, owner: 'case', prio: 2, kind: 'case', bus: this.foleyBus });
  }

  /**
   * A scrap projectile / nail / dart landing, the stun gun taking hold, a paint cloud bursting: a baked foley event
   * at a world position (`floor`: the event has per-surface variants and takes the surface under it).
   */
  impact(ev: string, pos: Vec, floor: boolean) {
    if (!this.ctx || !this.bank) return;
    floor = floor && IMPACT_FLOOR.has(ev);
    const now = this.ctx.currentTime;
    const { d, blocked, lp, srcEnv } = this.path(pos, 0.3, 2);
    if (d > 32) return;
    // a burst of nails / pellets: one voice per short window is enough
    const last = this.lastImpact.get(ev) ?? 0;
    if (now - last < 0.03) return;
    this.lastImpact.set(ev, now);
    const surf = floor && this.probe ? this.probe.surface(pos.x, pos.z) : 'concrete';
    const buf = this.bank.need(this.foleyKey(ev, 'medium', this.variant(ev, VARIANTS.foley), floor, surf));
    const g = Math.pow(2 / Math.max(2, d), 1.05) * (blocked ? 0.35 : 1);
    if (g < 0.02) return;
    this.play({ layers: [{ buf, gain: 1 }], pos, gain: 1.1 * g, rate: this.jit(0.04), lp, send: ENV_MIX[srcEnv].world * 0.4, owner: 'impact', prio: 6 * g, kind: 'foley', bus: this.worldBus });
  }
  private lastImpact = new Map<string, number>();

  /** Weapon switch (local): the old gun goes away, the new one comes up (the viewmodel cues 'holster' / 'draw'). */
  switchWeapon() { /* cued by the viewmodel (holster / draw), kept for API compatibility */ }

  /** Explosion: near blast / distant rumble crossfade, occluded and reverberated like a shot. */
  explosion(pos: Vec | null, size: number, kind = '') {
    if (!this.ctx || !this.bank) return;
    const s = kind === 'rocket' ? 'rocket' : kind === 'bottle' ? 'bottle' : kind === 'ricochet' ? 'ricochet' : size >= 7 ? 'big' : 'gren';
    const plasma = kind === 'plasma';
    const rate = (plasma ? 1.45 : 1) * this.jit(0.03);
    const v = this.variant('boom' + s, VARIANTS.boom);
    if (!pos) {
      this.play({ layers: [{ buf: this.bank.need(`boom/${s}/near/${v}`), gain: 1 }], gain: 1, rate, send: ENV_MIX[this.envNow].world, owner: 'boom', prio: 90, kind: 'boom', bus: this.worldBus });
      return;
    }
    const { d, blocked, lp, srcEnv } = this.path(pos);
    const att = 6 / Math.max(6, d);
    let near = att * clamp01(1 - (d - 15) / 45) * (plasma ? 0.5 : 1);
    let far = clamp01((d - 6) / 30) * Math.pow(12 / Math.max(12, d), 0.7) * (plasma ? 0.3 : 1);
    if (blocked) { near *= 0.4; far *= 0.8; }
    const layers: Layer[] = [];
    if (near > 0.003) layers.push({ buf: this.bank.need(`boom/${s}/near/${v}`), gain: near });
    if (far > 0.003) layers.push({ buf: this.bank.need(`boom/${s}/dist/${Math.min(v, VARIANTS.boom - 1)}`), gain: far });
    if (!layers.length) return;
    const delay = d > 25 ? Math.min(0.35, (d - 25) / 343) : 0;
    for (const l of layers) l.delay = delay;
    this.play({ layers, pos, gain: 1.3, rate, lp: blocked ? Math.min(lp, 600) : lp, send: ENV_MIX[srcEnv].world * (blocked ? 1.4 : 1) * 0.8, owner: 'boom', prio: 80 * (near + far), kind: 'boom', bus: this.worldBus });
    if (plasma) this.zap(pos, 0.5);
  }

  /** Voices playing right now (diagnostics / tests). */
  get activeVoices() { return this.ctx ? this.live.filter((v) => v.end > this.ctx!.currentTime && !v.stopping).length : 0; }

  // ---------------------------------------------------------------- survivors' voices
  /**
   * A shouted line. Local (`local`): no panner, a touch of the room around the listener, the music and
   * ambience dip under it. Another player (`owner` 'p<id>'): positioned at their head and moved with them,
   * distance roll-off, air absorption with distance, muffled behind walls, reverberated by their space.
   * `gain` is linear (normalisation and category trim). Returns when it ends and how to cut it.
   */
  voice(buf: AudioBuffer, o: { owner: string; local: boolean; gain: number }): { end: number; stop: () => void } | null {
    if (!this.ctx) return null;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + 0.005;
    const src = ctx.createBufferSource(); src.buffer = buf;
    const g = ctx.createGain(); g.gain.value = o.gain;
    src.connect(g);
    const nodes: AudioNode[] = [src, g];
    let sv: SpeechVoice | null = null;
    if (o.local) {
      g.connect(this.voiceBus);
      const rv = ctx.createGain(); rv.gain.value = ENV_MIX[this.envNow].fp * 0.5;
      g.connect(rv).connect(this.revIn);
      nodes.push(rv);
      this.dipMusic(t0, buf.duration);
    } else {
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 18000;
      const occ = ctx.createGain();
      const pan = ctx.createPanner();
      pan.panningModel = this.lowPower ? 'equalpower' : 'HRTF';
      pan.distanceModel = 'inverse'; pan.refDistance = 3; pan.rolloffFactor = 1; pan.maxDistance = 80;
      const rv = ctx.createGain();
      g.connect(lp).connect(occ).connect(pan).connect(this.voiceBus);
      pan.connect(rv).connect(this.revIn);
      nodes.push(lp, occ, pan, rv);
      sv = { owner: o.owner, pan, lp, occ, rv, next: 0, pos: null };
      this.speech.push(sv);
      this.placeSpeech(sv, ctx.currentTime, true);
    }
    src.start(t0);
    let done = false;
    const end = () => {
      if (done) return;
      done = true;
      for (const n of nodes) n.disconnect();
      if (sv) this.speech = this.speech.filter((x) => x !== sv);
    };
    src.onended = end;
    return {
      end: t0 + buf.duration,
      stop: () => {
        if (done) return;
        const t = ctx.currentTime;
        g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + 0.06);
        try { src.stop(t + 0.08); } catch { /* already stopped */ }
        if (o.local) this.dipMusic(t, 0);
      },
    };
  }

  /** where the listener hears another player's line from, and through what (every frame / 0.1 s) */
  private placeSpeech(v: SpeechVoice, now: number, instant = false) {
    const p = this.sourcePos?.(v.owner);
    if (p) v.pos = { x: p.x, y: p.y + 0.5, z: p.z };
    if (!v.pos) return;
    const pos = v.pos;
    if (instant) { v.pan.positionX.value = pos.x; v.pan.positionY.value = pos.y; v.pan.positionZ.value = pos.z; }
    else { v.pan.positionX.setTargetAtTime(pos.x, now, 0.03); v.pan.positionY.setTargetAtTime(pos.y, now, 0.03); v.pan.positionZ.setTargetAtTime(pos.z, now, 0.03); }
    if (!instant && now < v.next) return;
    v.next = now + 0.1;
    const path = this.path(pos, 0, 1.5);
    const m = ENV_MIX[path.srcEnv];
    // speech keeps more of its top end than a gunshot's air path; through a wall it is a muffled shout
    const lp = path.blocked ? 1100 : Math.min(18000, path.lp * 1.4);
    const occ = path.blocked ? 0.5 : 1;
    const rv = m.world * (path.blocked ? 1.25 : 0.8);
    if (instant) { v.lp.frequency.value = lp; v.occ.gain.value = occ; v.rv.gain.value = rv; }
    else { v.lp.frequency.setTargetAtTime(lp, now, 0.06); v.occ.gain.setTargetAtTime(occ, now, 0.06); v.rv.gain.setTargetAtTime(rv, now, 0.06); }
  }

  /** dip music and ambience by MUSIC_DIP for `dur` seconds from `t0` (0 = come back now) */
  private dipMusic(t0: number, dur: number) {
    const g = this.voiceDip.gain;
    const now = this.ctx!.currentTime;
    const until = dur > 0 ? t0 + dur : now;
    if (dur > 0 && until < this.duckUntil) return;
    this.duckUntil = until;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    if (dur > 0) { g.linearRampToValueAtTime(MUSIC_DIP, t0 + 0.08); g.setValueAtTime(MUSIC_DIP, until); }
    g.linearRampToValueAtTime(1, until + 0.45);
  }

  // ---------------------------------------------------------------- live synthesis (creatures, machines, UI)
  /** Output node for the live-synthesised sounds: spatial panner (and occlusion) if pos given, otherwise direct. */
  private out(pos: Vec | null, gain = 1, reverb = 0.4, dest?: AudioNode): GainNode {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    g.gain.value = gain;
    let node: AudioNode = g;
    let wet = reverb;
    if (pos) {
      if (this.probe && !this.probe.los(this.L.x, this.L.y, this.L.z, pos.x, pos.y, pos.z)) {
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 800;
        g.gain.value = gain * 0.55; g.connect(f); node = f; wet *= 1.3;
      }
      const p = ctx.createPanner();
      p.panningModel = this.lowPower ? 'equalpower' : 'HRTF';
      p.distanceModel = 'inverse';
      p.refDistance = 2.5;
      p.maxDistance = 60;
      p.rolloffFactor = 1.3;
      p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z;
      node.connect(p);
      node = p;
    }
    node.connect(dest ?? this.sfx);
    if (wet > 0) {
      const s = ctx.createGain();
      s.gain.value = wet * 0.8;
      node.connect(s).connect(this.revIn);
    }
    return g;
  }

  private noiseSrc(dur: number) {
    const s = this.ctx!.createBufferSource();
    s.buffer = this.noise;
    s.loop = true;
    s.loopStart = Math.random();
    s.start(this.ctx!.currentTime, Math.random() * 1.5, dur + 0.1);
    return s;
  }

  private env(g: GainNode, a: number, peak: number, dec: number, t0 = this.ctx!.currentTime) {
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + dec);
  }

  private tone(type: OscillatorType, f0: number, f1: number, dur: number, peak: number, out: AudioNode, t0 = this.ctx!.currentTime, attack = 0.005) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t0);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t0 + dur);
    const g = ctx.createGain();
    this.env(g, attack, peak, dur, t0);
    o.connect(g).connect(out);
    o.start(t0);
    o.stop(t0 + dur + attack + 0.05);
  }

  private noiseBurst(filter: BiquadFilterType, freq: number, q: number, dur: number, peak: number, out: AudioNode, t0 = this.ctx!.currentTime, attack = 0.002) {
    const ctx = this.ctx!;
    const s = this.noiseSrc(dur + attack);
    const f = ctx.createBiquadFilter();
    f.type = filter; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    this.env(g, attack, peak, dur, t0);
    s.connect(f).connect(g).connect(out);
  }

  /** Machine / flashlight clunk. */
  mech(delay: number, pos: Vec | null) {
    if (!this.ctx) return;
    const o = this.out(pos, 0.5, 0.1);
    const t = this.ctx.currentTime + delay;
    this.noiseBurst('highpass', 2500, 2, 0.05, 0.4, o, t);
    this.noiseBurst('bandpass', 1200, 3, 0.07, 0.35, o, t + 0.12);
  }

  /** Chain-lightning arcs between targets. */
  zap(pos: Vec | null, amt: number) {
    if (!this.ctx) return;
    const o = this.out(pos, 0.6 * amt, 0.4);
    const t = this.ctx.currentTime;
    for (let k = 0; k < 5; k++) this.noiseBurst('bandpass', 1500 + Math.random() * 4000, 4, 0.04, 0.5, o, t + k * 0.03 + Math.random() * 0.02);
    this.tone('square', 90, 60, 0.3, 0.25, o, t);
  }

  melee(hit: boolean) {
    if (!this.ctx) return;
    const o = this.out(null, 0.6, 0.2);
    this.noiseBurst('bandpass', 2500, 1, 0.12, 0.35, o);
    if (hit) { this.noiseBurst('lowpass', 500, 1, 0.12, 0.8, o, this.ctx.currentTime + 0.08); this.tone('sine', 120, 50, 0.12, 0.5, o, this.ctx.currentTime + 0.08); }
  }

  footstep(run: boolean, surface: string) {
    if (!this.ctx) return;
    const o = this.out(null, run ? 0.22 : 0.14, 0.15);
    const f = surface === 'dirt' ? 500 : surface === 'metal' ? 1800 : 900;
    this.noiseBurst('bandpass', f * (0.9 + Math.random() * 0.2), 1.2, 0.06, 0.6, o);
    this.tone('sine', 90, 50, 0.05, 0.4, o);
    if (surface === 'metal') this.tone('triangle', 420 + Math.random() * 40, 400, 0.12, 0.12, o);
  }

  land(v: number) { if (!this.ctx) return; const o = this.out(null, Math.min(0.5, v * 0.05), 0.2); this.noiseBurst('lowpass', 600, 1, 0.1, 0.8, o); this.tone('sine', 80, 40, 0.1, 0.6, o); }

  // ---------------------------------------------------------------- feedback
  hitmarker(head: boolean, kill: boolean) {
    if (!this.ctx) return;
    const o = this.out(null, 0.35, 0);
    this.tone('square', head ? 2400 : 1800, head ? 2200 : 1700, 0.04, 0.25, o);
    if (kill) this.tone('sine', 900, 500, 0.12, 0.3, o, this.ctx.currentTime + 0.02);
  }

  flesh(pos: Vec, heavy: boolean) {
    if (!this.ctx || this.voices > 12) return;
    this.voices++;
    setTimeout(() => this.voices--, 150);
    const o = this.out(pos, heavy ? 0.7 : 0.45, 0.2);
    this.noiseBurst('lowpass', heavy ? 700 : 1100, 1, heavy ? 0.18 : 0.08, 0.8, o);
    if (heavy) this.tone('sine', 140, 60, 0.15, 0.5, o);
  }

  hurt() {
    if (!this.ctx) return;
    const o = this.out(null, 0.5, 0.1);
    this.noiseBurst('lowpass', 400, 1, 0.15, 0.9, o);
    this.tone('sawtooth', 220, 140, 0.18, 0.18, o);
  }

  heartbeat(dt: number, intensity: number) {
    if (!this.ctx || intensity <= 0) return;
    this.heart.t -= dt;
    if (this.heart.t > 0) return;
    this.heart.t = 0.9 - intensity * 0.35;
    const o = this.out(null, 0.5 * intensity, 0);
    this.tone('sine', 70, 40, 0.12, 0.9, o);
    this.tone('sine', 65, 38, 0.12, 0.6, o, this.ctx.currentTime + 0.18);
  }

  // ---------------------------------------------------------------- creatures
  growl(type: number, pos: Vec) {
    if (!this.ctx || this.voices > 10) return;
    this.voices++;
    const dur = 0.6 + Math.random() * 0.8;
    setTimeout(() => this.voices--, dur * 1000);
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const big = type === 1 || type === 5;
    const base = big ? 45 + Math.random() * 15 : type === 2 || type === 3 ? 140 + Math.random() * 60 : 85 + Math.random() * 40;
    const o = this.out(pos, big ? 1.0 : 0.55, 0.45);
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.linearRampToValueAtTime(base * (0.7 + Math.random() * 0.6), t + dur);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 8 + Math.random() * 18;
    const lg = ctx.createGain(); lg.gain.value = base * 0.15;
    lfo.connect(lg).connect(osc.frequency);
    // vocal formants
    const f1 = ctx.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = big ? 300 : 600 + Math.random() * 300; f1.Q.value = 3;
    const f2 = ctx.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = big ? 800 : 1300 + Math.random() * 600; f2.Q.value = 4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.7, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(f1); osc.connect(f2); f1.connect(g); f2.connect(g); g.connect(o);
    const breath = this.noiseSrc(dur);
    const bf = ctx.createBiquadFilter(); bf.type = 'bandpass'; bf.frequency.value = 900; bf.Q.value = 1;
    const bg = ctx.createGain(); bg.gain.value = 0.15;
    breath.connect(bf).connect(bg).connect(g);
    osc.start(t); lfo.start(t); osc.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
  }

  screech(pos: Vec) {
    if (!this.ctx) return;
    const o = this.out(pos, 0.6, 0.4);
    this.tone('sawtooth', 900, 1600, 0.25, 0.3, o);
    this.noiseBurst('bandpass', 2500, 2, 0.3, 0.3, o);
  }

  roar(pos: Vec, huge: boolean) {
    if (!this.ctx) return;
    const o = this.out(pos, huge ? 1.6 : 1.1, 0.7);
    const t = this.ctx.currentTime;
    this.tone('sawtooth', huge ? 70 : 110, huge ? 35 : 60, huge ? 2.2 : 1.3, 0.6, o, t, 0.15);
    this.tone('square', huge ? 52 : 80, huge ? 30 : 50, huge ? 2 : 1.2, 0.35, o, t, 0.2);
    this.noiseBurst('lowpass', huge ? 500 : 900, 1, huge ? 2 : 1.2, 0.6, o, t, 0.2);
  }

  slam(pos: Vec) {
    if (!this.ctx) return;
    const o = this.out(pos, 1.3, 0.6);
    this.tone('sine', 60, 25, 0.6, 1, o);
    this.noiseBurst('lowpass', 400, 1, 0.5, 0.9, o);
  }

  // ---------------------------------------------------------------- special infected
  /**
   * A synthesised voice: a buzzing source (sawtooth / square) bent from f0 to f1, roughened by an LFO, shaped by
   * vocal formants, with breath noise. Every call draws its own variation.
   */
  private vox(o: AudioNode, t: number, f0: number, f1: number, dur: number, formants: [number, number][], peak: number, lfoRate = 12, lfoDepth = 0.12, wave: OscillatorType = 'sawtooth', breath = 0.15, attack = 0.06) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = wave;
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = lfoRate * (0.8 + Math.random() * 0.4);
    const lg = ctx.createGain(); lg.gain.value = f0 * lfoDepth;
    lfo.connect(lg).connect(osc.frequency);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.setValueAtTime(peak, t + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    for (const [f, q] of formants) {
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f * (0.9 + Math.random() * 0.2); bp.Q.value = q;
      osc.connect(bp).connect(g);
    }
    if (breath > 0) {
      const n = this.noiseSrc(dur);
      const bf = ctx.createBiquadFilter(); bf.type = 'bandpass'; bf.frequency.value = formants[0]?.[0] ?? 900; bf.Q.value = 0.8;
      const bg = ctx.createGain(); bg.gain.value = breath;
      n.connect(bf).connect(bg).connect(g);
    }
    g.connect(o);
    osc.start(t); lfo.start(t); osc.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
  }

  /** Wet, bubbling gurgle (bile, blood in the throat). */
  private gurgle(o: AudioNode, t: number, dur: number, freq: number, peak: number) {
    const n = Math.max(3, Math.floor(dur * 14));
    for (let k = 0; k < n; k++) {
      const at = t + (k / n) * dur + Math.random() * 0.03;
      this.tone('sine', freq * (0.8 + Math.random() * 0.8), freq * (1.4 + Math.random()), 0.04 + Math.random() * 0.04, peak * (0.4 + Math.random() * 0.6), o, at, 0.004);
    }
    this.noiseBurst('lowpass', freq * 2, 2, dur, peak * 0.4, o, t, dur * 0.3);
  }

  /** Joints and bones cracking: a few sharp dry clicks. */
  private cracks(o: AudioNode, t: number, n: number, peak: number) {
    for (let k = 0; k < n; k++) {
      const at = t + k * (0.04 + Math.random() * 0.09);
      this.noiseBurst('highpass', 1800 + Math.random() * 2500, 1.5, 0.012 + Math.random() * 0.015, peak * (0.6 + Math.random() * 0.4), o, at);
      this.tone('square', 300 + Math.random() * 400, 120, 0.02, peak * 0.25, o, at);
    }
  }

  private busy(limit: number, dur: number) {
    if (!this.ctx || this.voices > limit) return true;
    this.voices++;
    setTimeout(() => this.voices--, dur * 1000);
    return false;
  }

  /** Ambient sounds of the special infected, one library per creature (types 6..13). */
  specialIdle(type: number, pos: Vec, dist: number) {
    if (this.busy(10, 1.2)) return;
    const t = this.ctx!.currentTime, r = Math.random();
    switch (type) {
      case 6: { // Inchado: bubbling belly, wet belches, laboured breath
        const o = this.out(pos, 0.7, 0.4);
        this.gurgle(o, t, 0.6 + r * 0.6, 70 + r * 40, 0.5);
        if (r < 0.5) this.vox(o, t + 0.2, 75, 55, 0.7, [[300, 3], [700, 4]], 0.35, 6, 0.2, 'sawtooth', 0.3);
        break;
      }
      case 7: { // Gritador: raspy wheezing through the huge jaw, clicks of the throat
        const o = this.out(pos, 0.55, 0.45);
        this.vox(o, t, 380 + r * 160, 300 + r * 80, 0.5 + r * 0.5, [[1400, 4], [2600, 5]], 0.22, 22, 0.08, 'sawtooth', 0.6);
        this.cracks(o, t + 0.1, 2, 0.15);
        break;
      }
      case 8: { // Aberração: a deep, slow groan and the creak of overstretched bone
        const o = this.out(pos, 0.95, 0.6);
        this.vox(o, t, 55 + r * 15, 42, 1.1 + r * 0.5, [[220, 3], [520, 5]], 0.55, 4, 0.18, 'sawtooth', 0.2, 0.2);
        this.creak(o, t + 0.3, 0.4 + r * 0.3, 90);
        break;
      }
      case 9: { // Espectro: almost nothing: a thin breath, only up close
        if (dist > 7) return;
        const o = this.out(pos, 0.25, 0.2);
        this.noiseBurst('bandpass', 2200 + r * 800, 3, 0.7, 0.25, o, t, 0.3);
        break;
      }
      case 10: { // Hospedeiro: gurgling and the chittering of what is inside it
        const o = this.out(pos, 0.7, 0.4);
        this.gurgle(o, t, 0.5, 120, 0.35);
        for (let k = 0; k < 6; k++) this.tone('square', 2400 + Math.random() * 1500, 1800, 0.02, 0.07, o, t + 0.1 + k * 0.05);
        this.vox(o, t, 95 + r * 30, 70, 0.8, [[450, 3], [1100, 4]], 0.3, 9, 0.15);
        break;
      }
      case 11: { // Aracnídeo: rapid clicking chitter and a hiss
        const o = this.out(pos, 0.6, 0.3);
        const n = 8 + Math.floor(r * 8);
        for (let k = 0; k < n; k++) this.noiseBurst('bandpass', 3200 + Math.random() * 1500, 6, 0.012, 0.35, o, t + k * 0.035);
        this.noiseBurst('highpass', 4000, 0.7, 0.4, 0.12, o, t + n * 0.035, 0.05);
        break;
      }
      case 12: { // Desmembrado: joints cracking, its body dragged, wet breathing, a guttural moan
        const o = this.out(pos, 0.85, 0.45);
        this.cracks(o, t, 3 + Math.floor(r * 4), 0.4);
        this.noiseBurst('lowpass', 500, 0.7, 0.5, 0.35, o, t + 0.1, 0.15); // dragging
        this.vox(o, t + 0.25, 95 + r * 25, 60, 0.9 + r * 0.4, [[350, 3], [800, 6]], 0.4, 7, 0.25, 'sawtooth', 0.45);
        break;
      }
      default: { // parasite: squeaks and skittering
        const o = this.out(pos, 0.35, 0.2);
        this.tone('sawtooth', 1800 + r * 900, 2600, 0.08, 0.12, o, t);
        for (let k = 0; k < 5; k++) this.noiseBurst('bandpass', 4200, 5, 0.01, 0.2, o, t + 0.08 + k * 0.03);
      }
    }
  }

  /** Abilities and deaths of the special infected. */
  special(kind: 'swell' | 'burst' | 'inhale' | 'scream' | 'creak' | 'lash' | 'lashHit' | 'grabTell' | 'grab' | 'dash' | 'drop' | 'land' | 'rupture' | 'effort' | 'release', pos: Vec | null) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, r = Math.random();
    switch (kind) {
      case 'swell': { // skin stretching, a rising gurgle: about to pop
        const o = this.out(pos, 1.0, 0.4);
        this.gurgle(o, t, 0.8, 90, 0.6);
        this.creak(o, t, 0.75, 70);
        this.vox(o, t, 60, 140, 0.8, [[400, 3]], 0.35, 16, 0.1, 'square', 0.3, 0.2);
        break;
      }
      case 'burst': { // a wet explosion: low thump, splash, splatter raining down
        const o = this.out(pos, 1.7, 0.7);
        this.tone('sine', 90, 30, 0.5, 1, o, t);
        this.noiseBurst('lowpass', 900, 0.8, 0.45, 1, o, t);
        this.noiseBurst('bandpass', 1500, 1.2, 0.25, 0.7, o, t + 0.02);
        for (let k = 0; k < 10; k++) this.noiseBurst('bandpass', 700 + Math.random() * 1600, 3, 0.04 + Math.random() * 0.04, 0.35, o, t + 0.15 + Math.random() * 0.7);
        break;
      }
      case 'inhale': { // the Gritador fills its lungs: a long rising, rattling draw of breath
        const o = this.out(pos, 1.0, 0.4);
        this.noiseBurst('bandpass', 900, 2, 0.95, 0.55, o, t, 0.8);
        this.vox(o, t, 140, 260, 0.95, [[900, 5]], 0.18, 30, 0.1, 'sawtooth', 0.4, 0.7);
        break;
      }
      case 'scream': { // piercing, distorted, long: you hear it through walls
        const o = this.out(pos, 2.4, 0.8);
        const f = 520 + r * 120;
        this.vox(o, t, f, f * 0.8, 1.35, [[1100, 3], [2500, 4], [3800, 6]], 0.9, 34, 0.06, 'sawtooth', 0.5, 0.03);
        this.vox(o, t + 0.02, f * 1.51, f * 1.2, 1.25, [[2900, 5]], 0.4, 41, 0.05, 'square', 0, 0.05);
        this.noiseBurst('highpass', 2500, 0.7, 1.3, 0.45, o, t, 0.05);
        break;
      }
      case 'creak': { // the Aberração's arm drawn back: bone grinding, sinew pulled taut
        const o = this.out(pos, 1.1, 0.5);
        this.creak(o, t, 0.7, 70);
        this.cracks(o, t + 0.1, 3, 0.35);
        this.vox(o, t, 70, 50, 0.8, [[260, 3]], 0.35, 5, 0.2);
        break;
      }
      case 'lash': case 'lashHit': { // the arm shooting out: a whip crack, then a wet slap if it lands
        const o = this.out(pos, 1.3, 0.4);
        this.noiseBurst('highpass', 1800, 0.8, 0.06, 0.9, o, t);
        this.tone('sawtooth', 300, 1200, 0.12, 0.25, o, t);
        if (kind === 'lashHit') { this.noiseBurst('lowpass', 800, 1, 0.15, 0.9, o, t + 0.3); this.tone('sine', 120, 50, 0.15, 0.6, o, t + 0.3); }
        break;
      }
      case 'grabTell': { // the Desmembrado rears up: a guttural shriek and bones snapping into place
        const o = this.out(pos, 1.4, 0.5);
        this.cracks(o, t, 4, 0.5);
        this.vox(o, t + 0.05, 180 + r * 60, 320, 0.45, [[700, 3], [1600, 5]], 0.7, 26, 0.15, 'sawtooth', 0.4, 0.04);
        break;
      }
      case 'grab': { // caught: a crunch, ragged snarling
        const o = this.out(pos, 1.3, 0.4);
        this.noiseBurst('lowpass', 700, 1, 0.12, 0.9, o, t);
        this.cracks(o, t + 0.05, 2, 0.4);
        this.vox(o, t + 0.1, 120, 90, 0.9, [[500, 3], [1200, 5]], 0.55, 18, 0.25, 'sawtooth', 0.5);
        break;
      }
      case 'release': { const o = this.out(pos, 0.7, 0.3); this.noiseBurst('lowpass', 600, 1, 0.1, 0.6, o, t); break; }
      case 'dash': { // the Espectro's only warning: a sharp hiss drawn through its teeth
        const o = this.out(pos, 0.75, 0.2);
        this.noiseBurst('bandpass', 3800, 2.5, 0.35, 0.6, o, t, 0.12);
        break;
      }
      case 'drop': { // let go of the ceiling: a screech from above
        const o = this.out(pos, 1.1, 0.35);
        this.vox(o, t, 900, 600, 0.35, [[2400, 4], [3600, 6]], 0.45, 30, 0.08, 'sawtooth', 0.3, 0.02);
        break;
      }
      case 'land': { // hits the floor: thud, claws scrabbling
        const o = this.out(pos, 1.1, 0.4);
        this.tone('sine', 110, 40, 0.18, 0.9, o, t);
        this.noiseBurst('lowpass', 600, 1, 0.14, 0.8, o, t);
        for (let k = 0; k < 6; k++) this.noiseBurst('bandpass', 3000, 5, 0.015, 0.3, o, t + 0.12 + k * 0.04);
        break;
      }
      case 'rupture': { // the Hospedeiro tears open, the things inside squealing
        const o = this.out(pos, 1.4, 0.5);
        this.noiseBurst('lowpass', 1200, 0.7, 0.35, 0.9, o, t);
        this.gurgle(o, t, 0.5, 140, 0.6);
        for (let k = 0; k < 4; k++) this.tone('sawtooth', 1600 + Math.random() * 900, 2800, 0.15, 0.18, o, t + 0.15 + k * 0.08);
        break;
      }
      case 'effort': { // straining to rip a plank: a strangled grunt and joints popping
        if (this.busy(14, 0.6)) return;
        const o = this.out(pos, 1.0, 0.4);
        this.vox(o, t, 110 + r * 30, 80, 0.5, [[400, 3], [900, 5]], 0.5, 15, 0.2, 'sawtooth', 0.5, 0.03);
        this.cracks(o, t + 0.2, 2, 0.35);
        break;
      }
    }
  }

  /** Ringing ears after a scream: everything muffled, a thin whine (0 = normal hearing). */
  setDeaf(level: number) {
    if (!this.ctx) return;
    const l = Math.max(0, Math.min(1, level));
    if (Math.abs(l - this.deafLevel) < 0.01 && !(l === 0 && this.deafLevel > 0)) return;
    this.deafLevel = l;
    const t = this.ctx.currentTime;
    this.deafLp.frequency.setTargetAtTime(l > 0.01 ? 18000 * Math.pow(1 - l, 2.2) + 380 : 22000, t, 0.08);
    if (l > 0.01 && !this.ringOsc) {
      this.ringOsc = this.ctx.createOscillator();
      this.ringOsc.frequency.value = 3700;
      this.ringGain = this.ctx.createGain(); this.ringGain.gain.value = 0;
      this.ringOsc.connect(this.ringGain).connect(this.master);
      this.ringOsc.start();
    }
    if (this.ringGain) this.ringGain.gain.setTargetAtTime(l * l * 0.05, t, 0.1);
    if (l <= 0.01 && this.ringOsc) {
      const o = this.ringOsc;
      this.ringOsc = null;
      o.stop(t + 0.5);
      this.ringGain = null;
    }
  }

  // ---------------------------------------------------------------- barricades
  /** Wood creaking under load: a rough, slightly wavering tone through a narrow resonance. */
  private creak(o: AudioNode, t: number, dur: number, f = 150) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(f * (0.9 + Math.random() * 0.2), t);
    osc.frequency.linearRampToValueAtTime(f * (0.7 + Math.random() * 0.2), t + dur);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 25 + Math.random() * 20;
    const lg = ctx.createGain(); lg.gain.value = f * 0.12;
    lfo.connect(lg).connect(osc.frequency);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 700 + Math.random() * 500; bp.Q.value = 9;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.3, t + dur * 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(bp).connect(g).connect(o);
    osc.start(t); lfo.start(t); osc.stop(t + dur + 0.02); lfo.stop(t + dur + 0.02);
  }

  /** A zombie's blow on the planks: a dull knock on wood, planks rattling on their nails, sometimes a creak. */
  woodHit(pos: Vec, crack: boolean) {
    if (!this.ctx || this.voices > 14) return;
    this.voices++;
    setTimeout(() => this.voices--, 300);
    const o = this.out(pos, 0.9, 0.35);
    const t = this.ctx.currentTime;
    this.tone('sine', 150 + Math.random() * 30, 70, 0.13, 0.9, o, t);
    this.noiseBurst('bandpass', 380 + Math.random() * 120, 2.5, 0.09, 0.9, o, t);
    this.noiseBurst('bandpass', 1100 + Math.random() * 300, 5, 0.05, 0.35, o, t + 0.004);
    for (let k = 0; k < 3; k++) this.noiseBurst('bandpass', 1800 + Math.random() * 1400, 9, 0.02, 0.16, o, t + 0.05 + k * (0.03 + Math.random() * 0.03));
    if (crack) {
      this.noiseBurst('highpass', 2600, 0.8, 0.035, 0.45, o, t + 0.02);
      this.creak(o, t + 0.04, 0.22 + Math.random() * 0.15);
    }
  }

  /** A plank torn off: fibres snapping, a sharp crack, the board clattering down. */
  woodBreak(pos: Vec) {
    if (!this.ctx) return;
    const o = this.out(pos, 1.15, 0.45);
    const t = this.ctx.currentTime;
    this.tone('sine', 120, 45, 0.2, 0.9, o, t);
    this.noiseBurst('highpass', 3000, 0.7, 0.05, 0.9, o, t);
    this.noiseBurst('bandpass', 520, 2, 0.12, 0.8, o, t + 0.005);
    for (let k = 0; k < 9; k++) {
      this.noiseBurst('bandpass', 1500 + Math.random() * 3000, 4, 0.02 + Math.random() * 0.03, 0.55 * (1 - k / 11), o, t + 0.01 + k * 0.018 + Math.random() * 0.01);
    }
    this.creak(o, t + 0.02, 0.18, 240);
    // the plank hits the floor
    const land = t + 0.32 + Math.random() * 0.15;
    this.noiseBurst('bandpass', 600 + Math.random() * 150, 3, 0.06, 0.55, o, land);
    this.tone('sine', 220, 170, 0.05, 0.4, o, land);
    this.noiseBurst('bandpass', 700, 3, 0.04, 0.25, o, land + 0.09);
  }

  /** Picking a plank up and fitting it (starting to rebuild). */
  woodHandle(pos: Vec) {
    if (!this.ctx) return;
    const o = this.out(pos, 0.5, 0.2);
    const t = this.ctx.currentTime;
    this.noiseBurst('bandpass', 1200, 1.2, 0.22, 0.25, o, t, 0.07);
    this.noiseBurst('bandpass', 450, 2, 0.06, 0.35, o, t + 0.18);
  }

  /** One hammer blow on a nail: the steel ring, the strike and the wood taking it. */
  private nail(o: AudioNode, t: number, last: boolean) {
    this.tone('triangle', 2600 + Math.random() * 200, 2450, last ? 0.12 : 0.06, 0.22, o, t);
    this.noiseBurst('bandpass', 3800, 6, 0.02, 0.4, o, t);
    this.tone('sine', 240, 120, 0.05, 0.5, o, t);
    this.noiseBurst('lowpass', 700, 1, 0.04, 0.45, o, t);
  }

  /** A plank slapped against the posts and nailed (`done`: the barricade is whole again). */
  boardFixed(pos: Vec, local: boolean, done: boolean) {
    if (!this.ctx) return;
    const o = this.out(pos, local ? 0.95 : 0.8, 0.3);
    const t = this.ctx.currentTime;
    this.noiseBurst('lowpass', 900, 1, 0.07, 0.75, o, t);
    this.noiseBurst('bandpass', 420, 3, 0.1, 0.6, o, t);
    this.tone('sine', 160, 90, 0.08, 0.6, o, t);
    const n = done ? 3 : 2;
    for (let k = 0; k < n; k++) this.nail(o, t + 0.12 + k * 0.11, k === n - 1);
    if (done && local) {
      // a short wooden "that's it": two dry knocks rising
      const u = this.out(null, 0.18, 0.1);
      this.tone('triangle', 660, 655, 0.07, 0.5, u, t + 0.5);
      this.tone('triangle', 990, 985, 0.12, 0.5, u, t + 0.59);
    }
  }

  // ---------------------------------------------------------------- machines & music
  buy() {
    if (!this.ctx) return;
    const o = this.out(null, 0.4, 0.2);
    const t = this.ctx.currentTime;
    this.tone('triangle', 1318, 1318, 0.12, 0.5, o, t);
    this.tone('triangle', 1760, 1760, 0.2, 0.5, o, t + 0.08);
    this.noiseBurst('highpass', 5000, 1, 0.1, 0.2, o, t);
  }

  deny() { if (!this.ctx) return; const o = this.out(null, 0.35, 0); this.tone('square', 180, 160, 0.15, 0.3, o); this.tone('square', 140, 120, 0.2, 0.3, o, this.ctx.currentTime + 0.12); }

  door(pos: Vec) {
    if (!this.ctx) return;
    const o = this.out(pos, 1, 0.6);
    const t = this.ctx.currentTime;
    this.noiseBurst('lowpass', 250, 1, 1.5, 0.8, o, t, 0.1);
    for (let k = 0; k < 8; k++) this.noiseBurst('bandpass', 1200 + Math.random() * 800, 6, 0.05, 0.35, o, t + k * 0.13);
    this.tone('sawtooth', 55, 45, 1.2, 0.2, o, t);
  }

  private melody(notes: [number, number][], type: OscillatorType, gain: number, pos: Vec | null, step = 0.14) {
    if (!this.ctx) return;
    const o = this.out(pos, gain, 0.6, pos ? undefined : this.music);
    const t = this.ctx.currentTime;
    notes.forEach(([n, len], i) => {
      if (n <= 0) return;
      const f = 440 * Math.pow(2, (n - 69) / 12);
      this.tone(type, f, f * 0.999, step * len, 0.35, o, t + i * step, 0.01);
    });
  }

  boxJingle(pos: Vec) {
    // music-box arpeggio (minor)
    const seq: [number, number][] = [[76, 1], [79, 1], [83, 1], [84, 1], [83, 1], [79, 1], [76, 1], [72, 1], [74, 1], [77, 1], [81, 1], [83, 1], [81, 1], [77, 1], [74, 1], [71, 2], [76, 1], [79, 1], [83, 1], [88, 3]];
    this.melody(seq, 'triangle', 0.5, pos, 0.2);
    this.melody(seq.map(([n, l]) => [n - 12, l]), 'sine', 0.25, pos, 0.2);
  }

  papSound(pos: Vec) {
    if (!this.ctx) return;
    const o = this.out(pos, 1, 0.7);
    const t = this.ctx.currentTime;
    for (let k = 0; k < 6; k++) { this.noiseBurst('lowpass', 300, 1, 0.3, 0.8, o, t + k * 0.6); this.tone('square', 70, 50, 0.3, 0.3, o, t + k * 0.6); }
    this.zap(pos, 1);
    this.melody([[60, 1], [63, 1], [67, 1], [72, 3]], 'sawtooth', 0.35, pos, 0.25);
  }

  perkJingle(perk: string) {
    const themes: Record<string, [number, number][]> = {
      vitality: [[57, 1], [60, 1], [64, 1], [69, 2], [64, 1], [69, 3]],
      swift: [[72, 1], [74, 1], [76, 1], [79, 1], [81, 1], [84, 3]],
      quick: [[67, 1], [67, 1], [71, 1], [74, 2], [71, 1], [79, 3]],
      steady: [[60, 2], [67, 2], [65, 1], [64, 1], [60, 3]],
      regen: [[69, 1], [72, 1], [76, 2], [74, 1], [72, 1], [69, 3]],
      overkill: [[48, 1], [51, 1], [55, 1], [58, 2], [55, 1], [60, 3]],
    };
    this.melody(themes[perk] ?? themes.vitality, 'square', 0.25, null, 0.13);
    this.melody((themes[perk] ?? themes.vitality).map(([n, l]) => [n - 12, l]), 'triangle', 0.3, null, 0.13);
  }

  powerup(kind: string) {
    const seqs: Record<string, [number, number][]> = {
      ammo: [[60, 1], [64, 1], [67, 1], [72, 2]], double: [[67, 1], [72, 1], [67, 1], [72, 2]], insta: [[50, 1], [62, 1], [50, 1], [62, 2]],
      nuke: [[40, 2], [35, 4]], cash: [[76, 1], [79, 1], [84, 2]],
    };
    this.melody(seqs[kind] ?? seqs.ammo, 'sawtooth', 0.35, null, 0.11);
    if (kind === 'nuke' && this.ctx) this.explosion(null, 8);
  }

  roundStart(boss: boolean) {
    if (!this.ctx) return;
    const o = this.out(null, 0.7, 0.8, this.music);
    const t = this.ctx.currentTime;
    const root = boss ? 33 : 38;
    for (const [n, d] of [[root, 0], [root + 7, 0.05], [root + 12, 0.1], [root + 15, 0.15]] as [number, number][]) {
      const f = 440 * Math.pow(2, (n - 69) / 12);
      this.tone('sawtooth', f, f, 2.8, 0.25, o, t + d, 0.4);
    }
    // timpani hits
    for (let k = 0; k < (boss ? 6 : 3); k++) this.tone('sine', 70, 40, 0.5, 0.9, o, t + k * 0.45);
    this.noiseBurst('lowpass', 200, 1, 2.5, 0.4, o, t, 0.5);
  }

  roundEnd() {
    if (!this.ctx) return;
    this.melody([[62, 2], [65, 2], [69, 2], [74, 4], [72, 2], [69, 6]], 'triangle', 0.45, null, 0.22);
  }

  downed() { if (!this.ctx) return; const o = this.out(null, 0.6, 0.6, this.music); this.tone('sawtooth', 220, 55, 2.5, 0.35, o); this.noiseBurst('lowpass', 300, 1, 2, 0.4, o); }
  revived() { this.melody([[64, 1], [67, 1], [71, 1], [76, 3]], 'triangle', 0.4, null, 0.12); }
  pick() { this.melody([[72, 1], [76, 1], [79, 1], [84, 1], [88, 3]], 'square', 0.25, null, 0.08); }
  gameOver() {
    if (!this.ctx) return;
    const o = this.out(null, 0.8, 0.9, this.music);
    const t = this.ctx.currentTime;
    for (const [n, d] of [[38, 0], [41, 0.6], [45, 1.2], [44, 2.0], [38, 2.8]] as [number, number][]) {
      const f = 440 * Math.pow(2, (n - 69) / 12);
      this.tone('sawtooth', f, f * 0.98, 1.6, 0.3, o, t + d, 0.2);
      this.tone('sine', f / 2, f / 2, 1.8, 0.4, o, t + d, 0.2);
    }
  }

  /** Low drone, distant metal clanks and wind; runs for the whole match. */
  startAmbient() {
    if (!this.ctx || this.ambientStarted) return;
    this.ambientStarted = true;
    const ctx = this.ctx;
    const g = ctx.createGain(); g.gain.value = 0.12; g.connect(this.music);
    const n = ctx.createBufferSource(); n.buffer = this.noise; n.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 180;
    n.connect(f).connect(g); n.start();
    for (const fr of [41.2, 55, 61.7]) {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = fr;
      const og = ctx.createGain(); og.gain.value = 0.25;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.05 + Math.random() * 0.1;
      const lg = ctx.createGain(); lg.gain.value = 0.2;
      lfo.connect(lg).connect(og.gain);
      o.connect(og).connect(g); o.start(); lfo.start();
    }
    const clank = () => {
      if (!this.ctx) return;
      const pos = { x: (Math.random() - 0.5) * 80, y: 3, z: (Math.random() - 0.5) * 80 };
      const o = this.out(pos, 0.25, 0.9);
      const t = this.ctx.currentTime;
      const fr = 200 + Math.random() * 600;
      this.tone('triangle', fr, fr * 0.97, 1.2, 0.3, o, t);
      this.tone('triangle', fr * 2.76, fr * 2.7, 0.8, 0.15, o, t);
      this.noiseBurst('bandpass', 2000, 2, 0.05, 0.4, o, t);
      setTimeout(clank, 4000 + Math.random() * 9000);
    };
    setTimeout(clank, 3000);
  }
}

export const audio = new Audio();

// diagnostics hook (like window.__app): read-only inspection from the browser console / e2e tests
if (typeof window !== 'undefined') (window as unknown as { __audio: Audio }).__audio = audio;
