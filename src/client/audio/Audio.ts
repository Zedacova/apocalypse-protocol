/**
 * Fully synthesized audio (WebAudio): weapons, creatures, machines, music stingers and ambience.
 * Every effect is built from oscillators, filtered noise and envelopes, spatialised with HRTF panners and
 * sent through a generated concrete-room reverb. The only recorded audio is the music (see Music.ts).
 */
import { WEAPONS, actionCycle } from '../../shared/weapons';
import { music } from './Music';


type Vec = { x: number; y: number; z: number };

const WEAPON_SOUND: Record<string, { body: number; crack: number; len: number; noise: number; gain: number }> = {
  warden: { body: 180, crack: 2600, len: 0.18, noise: 0.7, gain: 0.7 },
  revenant: { body: 110, crack: 1800, len: 0.4, noise: 1, gain: 1 },
  wasp: { body: 220, crack: 3200, len: 0.12, noise: 0.6, gain: 0.55 },
  stinger: { body: 200, crack: 2800, len: 0.14, noise: 0.65, gain: 0.6 },
  deacon: { body: 120, crack: 2200, len: 0.35, noise: 0.9, gain: 0.9 },
  ranger: { body: 140, crack: 2400, len: 0.22, noise: 0.8, gain: 0.75 },
  kestrel: { body: 130, crack: 2300, len: 0.2, noise: 0.8, gain: 0.7 },
  breacher: { body: 80, crack: 1200, len: 0.5, noise: 1.2, gain: 1 },
  hellhound: { body: 90, crack: 1400, len: 0.35, noise: 1.1, gain: 0.95 },
  longshot: { body: 70, crack: 1600, len: 0.8, noise: 1.2, gain: 1.1 },
  grinder: { body: 120, crack: 2000, len: 0.25, noise: 0.9, gain: 0.8 },
  thumper: { body: 60, crack: 400, len: 0.3, noise: 0.5, gain: 0.8 },
  // revolvers: open cylinder gap = more blast and a longer, rounder boom than the autoloaders
  drifter: { body: 150, crack: 2900, len: 0.3, noise: 0.95, gain: 0.85 },
  undertaker: { body: 95, crack: 1700, len: 0.45, noise: 1.15, gain: 1 },
  sovereign: { body: 115, crack: 2300, len: 0.42, noise: 1.05, gain: 0.95 },
  lodestar: { body: 125, crack: 2000, len: 0.34, noise: 0.95, gain: 0.85 },
  // pistols: the Marshal's heavy .45 thump, the Wraith's suppressed cough, the Lancet's short sharp 9 mm
  // snap (kept short so 15 rounds a second stay distinct) with the compensator's side blast
  marshal: { body: 140, crack: 2250, len: 0.26, noise: 0.85, gain: 0.8 },
  wraith: { body: 165, crack: 1300, len: 0.12, noise: 0.3, gain: 0.34 },
  lancet: { body: 205, crack: 3100, len: 0.11, noise: 0.8, gain: 0.55 },
  // arsenal expansion. Heavy: the recoilless tube's back-blast roar, the 7.62R pan gun's slower thud,
  // the GPMG's tearing high-rate crack
  bazooka: { body: 45, crack: 700, len: 1.1, noise: 1.5, gain: 1.25 },
  bulwark: { body: 110, crack: 1900, len: 0.3, noise: 0.95, gain: 0.85 },
  ravager: { body: 125, crack: 2300, len: 0.22, noise: 0.95, gain: 0.82 },
  // precision rifles: long rolling reports; the .50 is a concussion
  huntsman: { body: 85, crack: 1800, len: 0.7, noise: 1.1, gain: 1.0 },
  bastion: { body: 50, crack: 1300, len: 1.0, noise: 1.4, gain: 1.2 },
  requiem: { body: 75, crack: 2000, len: 0.75, noise: 1.15, gain: 1.05 },
  // shotguns: wide low booms; the 10-gauge lever gun the deepest
  trench: { body: 78, crack: 1150, len: 0.5, noise: 1.2, gain: 1.0 },
  ferryman: { body: 72, crack: 1100, len: 0.55, noise: 1.25, gain: 1.05 },
  vanguard: { body: 85, crack: 1300, len: 0.45, noise: 1.15, gain: 0.95 },
  deadwood: { body: 62, crack: 1000, len: 0.6, noise: 1.3, gain: 1.1 },
  // rifles
  garrison: { body: 100, crack: 2100, len: 0.42, noise: 1.0, gain: 0.95 },
  talon: { body: 135, crack: 2500, len: 0.22, noise: 0.8, gain: 0.75 },
  ak47: { body: 120, crack: 2150, len: 0.28, noise: 0.9, gain: 0.82 },
  parafal: { body: 105, crack: 2050, len: 0.32, noise: 0.95, gain: 0.88 },
  scar: { body: 110, crack: 2200, len: 0.3, noise: 0.92, gain: 0.86 },
  // lever and slide-action repeaters: black-powder-era cartridges, rounder and shorter
  frontier: { body: 130, crack: 1900, len: 0.36, noise: 0.95, gain: 0.85 },
  pilgrim: { body: 125, crack: 1850, len: 0.38, noise: 0.95, gain: 0.87 },
  goldcrest: { body: 140, crack: 2000, len: 0.34, noise: 0.9, gain: 0.85 },
  // submachine guns
  viper: { body: 210, crack: 3000, len: 0.13, noise: 0.65, gain: 0.58 },
  hush: { body: 170, crack: 1250, len: 0.12, noise: 0.3, gain: 0.34 },
  tempest: { body: 175, crack: 2600, len: 0.15, noise: 0.7, gain: 0.6 },
  thompson: { body: 150, crack: 2200, len: 0.2, noise: 0.8, gain: 0.7 },
};


/** Handling family of each weapon, used to pick its mechanical (reload / cycling) sounds. */
const WEAPON_KIND: Record<string, 'pistol' | 'revolver' | 'smg' | 'rifle' | 'pump' | 'bolt' | 'lmg' | 'launcher' | 'energy' | 'lever' | 'break' | 'tubeAuto' | 'rocket'> = {
  drifter: 'revolver', undertaker: 'revolver', sovereign: 'revolver', lodestar: 'revolver',
  warden: 'pistol', revenant: 'pistol', marshal: 'pistol', wraith: 'pistol', lancet: 'pistol', wasp: 'smg', stinger: 'smg', deacon: 'rifle', ranger: 'rifle', kestrel: 'rifle',
  breacher: 'pump', hellhound: 'rifle', longshot: 'bolt', grinder: 'lmg', thumper: 'launcher', plasma: 'energy', arc: 'energy',
  bazooka: 'rocket', bulwark: 'lmg', ravager: 'lmg', huntsman: 'bolt', bastion: 'rifle', requiem: 'bolt',
  trench: 'pump', ferryman: 'break', vanguard: 'tubeAuto', deadwood: 'lever',
  garrison: 'rifle', talon: 'rifle', ak47: 'rifle', parafal: 'rifle', scar: 'rifle',
  frontier: 'lever', pilgrim: 'pump', goldcrest: 'lever',
  viper: 'smg', hush: 'smg', tempest: 'smg', thompson: 'smg',
};
/** Cycle of the hand-worked actions after a shot, matching Viewmodel (same base lengths). */
const CYCLE_BASE: Partial<Record<string, number>> = { pump: 0.5, bolt: 0.82, lever: 0.56 };

export class Audio {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private sfx!: GainNode;
  private music!: GainNode;
  private reverb!: ConvolverNode;
  private reverbSend!: GainNode;
  private noise!: AudioBuffer;
  private ambientStarted = false;
  private heart: { t: number } = { t: 0 };
  private voices = 0;
  volume = 0.8;
  musicVolume = 0.6;

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.volume;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    this.master.connect(comp).connect(ctx.destination);
    this.sfx = ctx.createGain(); this.sfx.connect(this.master);
    this.music = ctx.createGain(); this.music.gain.value = this.musicVolume; this.music.connect(this.master);
    // the soundtrack has its own volume; it goes straight to the master, bypassing stingers/ambience
    music.attach(ctx, this.master);
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this.makeImpulse(2.6, 2.2);
    this.reverbSend = ctx.createGain(); this.reverbSend.gain.value = 0.35;
    this.reverbSend.connect(this.reverb).connect(this.master);
    const len = ctx.sampleRate * 2;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  setVolume(v: number, m: number) {
    this.volume = v; this.musicVolume = m;
    if (this.ctx) { this.master.gain.value = v; this.music.gain.value = m; }
  }

  private makeImpulse(seconds: number, decay: number) {
    const ctx = this.ctx!;
    const n = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < n; i++) {
        const t = i / n;
        // early reflections + diffuse tail
        const early = i < ctx.sampleRate * 0.08 && Math.random() < 0.004 ? 0.8 : 0;
        d[i] = ((Math.random() * 2 - 1) * Math.pow(1 - t, decay) + early) * 0.6;
      }
    }
    return buf;
  }

  setListener(pos: Vec, fx: number, fy: number, fz: number) {
    if (!this.ctx) return;
    const l = this.ctx.listener;
    const t = this.ctx.currentTime;
    if (l.positionX) {
      l.positionX.setValueAtTime(pos.x, t); l.positionY.setValueAtTime(pos.y, t); l.positionZ.setValueAtTime(pos.z, t);
      l.forwardX.setValueAtTime(fx, t); l.forwardY.setValueAtTime(fy, t); l.forwardZ.setValueAtTime(fz, t);
      l.upX.setValueAtTime(0, t); l.upY.setValueAtTime(1, t); l.upZ.setValueAtTime(0, t);
    } else {
      l.setPosition(pos.x, pos.y, pos.z);
      l.setOrientation(fx, fy, fz, 0, 1, 0);
    }
  }

  /** Output node: spatial panner if pos given, otherwise direct. */
  private out(pos: Vec | null, gain = 1, reverb = 0.4, dest?: AudioNode): GainNode {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    g.gain.value = gain;
    let node: AudioNode = g;
    if (pos) {
      const p = ctx.createPanner();
      p.panningModel = 'HRTF';
      p.distanceModel = 'inverse';
      p.refDistance = 2.5;
      p.maxDistance = 60;
      p.rolloffFactor = 1.3;
      p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z;
      g.connect(p);
      node = p;
    }
    node.connect(dest ?? this.sfx);
    if (reverb > 0) {
      const s = ctx.createGain();
      s.gain.value = reverb;
      node.connect(s).connect(this.reverbSend);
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

  // ---------------------------------------------------------------- weapons
  shot(weapon: string, tier: number, pos: Vec | null) {
    if (!this.ctx) return;
    if (weapon === 'plasma') return this.plasma(pos, tier);
    if (weapon === 'arc') return this.zap(pos, 1);
    const s = WEAPON_SOUND[weapon] ?? WEAPON_SOUND.ranger;
    const o = this.out(pos, pos ? 0.9 : 0.55, 0.55);
    const t = this.ctx.currentTime;
    const pitch = 1 + (Math.random() - 0.5) * 0.08 + tier * 0.05;
    if (WEAPONS[weapon]?.suppressed) {
      // muffled 'thup' of gas leaving the can, the slide clacking, the bullet's own crack downrange
      this.noiseBurst('lowpass', 620 * pitch, 1.2, s.len, s.gain, o, t);
      this.tone('sine', s.body * pitch, s.body * 0.45, s.len * 0.9, s.gain * 0.8, o, t);
      this.noiseBurst('bandpass', s.crack * pitch, 2.5, 0.03, s.gain * 0.35, o, t + 0.004);
      const m = this.out(pos, pos ? 0.3 : 0.4, 0.05);
      this.noiseBurst('bandpass', 2900, 4, 0.03, 0.42, m, t + 0.01);
      this.noiseBurst('highpass', 4600, 2, 0.025, 0.28, m, t + 0.032);
      if (tier > 0) this.tone('sawtooth', 1200 * pitch, 300, 0.15, 0.05 * tier, o, t);
      return;
    }
    this.noiseBurst('bandpass', s.crack * pitch, 0.8, s.len * 0.35, s.gain * 0.9 * s.noise, o, t);
    this.noiseBurst('lowpass', 900, 0.7, s.len, s.gain * 0.8, o, t);
    this.tone('sine', s.body * 1.8 * pitch, s.body * 0.4, s.len * 0.8, s.gain * 0.9, o, t);
    if (tier > 0) this.tone('sawtooth', 1200 * pitch, 300, 0.15, 0.08 * tier, o, t);
    // action noise of the gun itself: a slide / bolt carrier slamming, close to the shooter only
    const kind = WEAPON_KIND[weapon] ?? 'rifle';
    if (kind === 'revolver') {
      // gas jetting from the cylinder gap: a short hiss on top of the report, no slide
      this.noiseBurst('highpass', 5200, 0.7, 0.05, s.gain * 0.35, o, t + 0.003);
    } else if (weapon === 'lancet') {
      // compensator: gas thrown up and sideways, then the light slide slamming home
      this.noiseBurst('highpass', 3600, 1.4, 0.035, s.gain * 0.5, o, t + 0.002);
      if (!pos) this.noiseBurst('bandpass', 3000, 5, 0.022, 0.3, this.out(null, 0.35, 0.05), t + 0.03);
    } else if (kind === 'rocket') {
      // recoilless: the back-blast roars out of the venturi behind the shooter, the round whooshes away
      const back = this.out(pos, pos ? 0.8 : 0.6, 0.7);
      this.noiseBurst('lowpass', 420, 0.8, 0.9, s.gain * 0.9, back, t + 0.005);
      this.noiseBurst('bandpass', 1400, 1.5, 0.6, s.gain * 0.35, back, t + 0.05, 0.3);
      this.tone('sawtooth', 260, 90, 0.5, 0.12, back, t + 0.04);
    } else if (!pos && kind !== 'pump' && kind !== 'bolt' && kind !== 'lever' && kind !== 'break') {
      const m = this.out(null, 0.35, 0.05);
      this.noiseBurst('bandpass', kind === 'pistol' ? 2600 : kind === 'lmg' ? 1500 : 2000, 4, 0.03, 0.35, m, t + 0.012);
      this.noiseBurst('highpass', 4200, 2, 0.02, 0.22, m, t + 0.035);
    }
    // low tail rolling off the walls for the heavy guns
    if (s.gain >= 0.9) this.tone('sine', 55, 38, s.len * 1.6, s.gain * 0.35, this.out(pos, pos ? 0.6 : 0.4, 0.9), t + 0.02, 0.02);
    // cycling matches the viewmodel's cycle (Viewmodel.update): pump back at 0.3-0.55 of it, forward 0.6-0.85;
    // bolt up 0.2, back 0.37, forward 0.61, down 0.83; lever thrown at 0.1-0.42, closed 0.5-0.84
    const base = CYCLE_BASE[kind];
    const def = WEAPONS[weapon];
    const c = base ? (def ? actionCycle(def, tier, base) : base) : 0;
    if (kind === 'pump') { this.slideSound(t + c * 0.32, pos, 1300, 0.08); this.slideSound(t + c * 0.66, pos, 1700, 0.07, true); }
    if (kind === 'bolt') {
      if (def?.id !== 'requiem') this.click(t + c * 0.21, pos, 2400, 0.3); // straight-pull: no lift
      this.slideSound(t + c * 0.37, pos, 1500, 0.1);
      this.slideSound(t + c * 0.61, pos, 1900, 0.09, true);
      if (def?.id !== 'requiem') this.click(t + c * 0.83, pos, 2800, 0.35);
    }
    if (kind === 'lever') {
      this.click(t + c * 0.12, pos, 2100, 0.32); this.slideSound(t + c * 0.16, pos, 1250, c * 0.22);
      this.slideSound(t + c * 0.55, pos, 1600, c * 0.22, true); this.click(t + c * 0.84, pos, 3000, 0.3);
    }
  }

  /** Short metallic click (catch, detent, latch). */
  private click(t: number, pos: Vec | null, f = 3000, peak = 0.4) {
    const o = this.out(pos, 0.45, 0.08);
    this.noiseBurst('highpass', f, 3, 0.025, peak, o, t);
    this.tone('square', f * 0.6, f * 0.45, 0.015, peak * 0.15, o, t);
  }
  /** Metal sliding over metal, optionally ending in a solid stop. */
  private slideSound(t: number, pos: Vec | null, f: number, dur: number, slam = false) {
    const o = this.out(pos, 0.45, 0.08);
    this.noiseBurst('bandpass', f, 2.5, dur, 0.35, o, t, dur * 0.4);
    if (slam) { this.noiseBurst('bandpass', f * 0.6, 3, 0.05, 0.55, o, t + dur); this.tone('sine', 260, 140, 0.06, 0.3, o, t + dur); }
  }

  mech(delay: number, pos: Vec | null) {
    if (!this.ctx) return;
    const o = this.out(pos, 0.5, 0.1);
    const t = this.ctx.currentTime + delay;
    this.noiseBurst('highpass', 2500, 2, 0.05, 0.4, o, t);
    this.noiseBurst('bandpass', 1200, 3, 0.07, 0.35, o, t + 0.12);
  }

  plasma(pos: Vec | null, tier: number) {
    if (!this.ctx) return;
    const o = this.out(pos, pos ? 0.7 : 0.45, 0.5);
    this.tone('sawtooth', 1400 + tier * 200, 180, 0.25, 0.35, o);
    this.tone('sine', 600, 80, 0.3, 0.6, o);
    this.noiseBurst('bandpass', 4000, 1, 0.12, 0.2, o);
  }

  zap(pos: Vec | null, amt: number) {
    if (!this.ctx) return;
    const o = this.out(pos, 0.6 * amt, 0.4);
    const t = this.ctx.currentTime;
    for (let k = 0; k < 5; k++) this.noiseBurst('bandpass', 1500 + Math.random() * 4000, 4, 0.04, 0.5, o, t + k * 0.03 + Math.random() * 0.02);
    this.tone('square', 90, 60, 0.3, 0.25, o, t);
  }

  /** Dry fire: the hammer / striker falling on an empty chamber; heavier guns click lower. */
  empty(weapon = '') {
    if (!this.ctx) return;
    const kind = WEAPON_KIND[weapon] ?? 'rifle';
    const t = this.ctx.currentTime;
    if (kind === 'energy') { this.tone('sine', 900, 300, 0.12, 0.18, this.out(null, 0.5, 0)); return; }
    if (kind === 'revolver') {
      // hammer falling on a spent primer: a sharp click with a dull body
      this.click(t, null, 2600, 0.45); this.tone('sine', 420, 260, 0.04, 0.18, this.out(null, 0.4, 0.05), t);
      return;
    }
    const f = kind === 'pistol' ? 3400 : kind === 'smg' ? 3000 : kind === 'pump' || kind === 'launcher' ? 1900 : 2400;
    this.click(t, null, f, 0.42);
  }

  /**
   * Reload foley timed to the viewmodel choreography (fractions of the reload duration match
   * Viewmodel.reloadPose): mag out, mag in, then a slide / charging handle / bolt when empty.
   */
  reloadSound(weapon: string, duration: number, shell: boolean, empty = false) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const d = duration;
    const kind = WEAPON_KIND[weapon] ?? (shell ? 'pump' : 'rifle');
    const magOut = (at: number, low = false) => { this.click(t + at, null, low ? 2000 : 2700, 0.4); this.slideSound(t + at + 0.03, null, low ? 800 : 1100, 0.09); };
    const magIn = (at: number) => { this.slideSound(t + at - 0.06, null, 1300, 0.06); this.noiseBurst('bandpass', 1500, 3, 0.05, 0.6, this.out(null, 0.5, 0.1), t + at); this.click(t + at + 0.02, null, 3200, 0.45); };
    const charge = (at: number, len: number) => { this.slideSound(t + at, null, 1600, len * 0.45); this.slideSound(t + at + len * 0.5, null, 2000, 0.05, true); };
    const shellIn = (at: number) => { this.slideSound(t + at - 0.04, null, 2200, 0.04); this.tone('triangle', 520, 380, 0.04, 0.2, this.out(null, 0.45, 0.08), t + at); this.click(t + at + 0.02, null, 2000, 0.3); };
    switch (kind) {
      case 'pistol': {
        // timings follow Viewmodel.reloadPose ('pistol'): rack(t0, t1) pulls the slide over u 0.30-0.56, lets go at u 0.62
        const rackAt = (t0: number, t1: number) => { this.click(t + d * (t0 + (t1 - t0) * 0.28), null, 2400, 0.25); this.slideSound(t + d * (t0 + (t1 - t0) * 0.3), null, 1500, d * (t1 - t0) * 0.26); this.slideSound(t + d * (t0 + (t1 - t0) * 0.62), null, 2100, 0.03, true); };
        if (weapon === 'lancet') {
          // long magazine stripped by hand (magSwap 0.06-0.64 / 0.86), palm slap, overhand rack (0.67-0.95)
          const a = 0.06, b = empty ? 0.64 : 0.86;
          magOut(d * (a + (b - a) * 0.2), true);
          magIn(d * (a + (b - a) * 0.82));
          this.noiseBurst('lowpass', 500, 1, 0.05, 0.5, this.out(null, 0.5, 0.1), t + d * (a + (b - a) * 0.84)); // palm on the base pad
          if (empty) rackAt(0.67, 0.95);
          break;
        }
        // magSwap(0.10, 0.68, drop): release ~u0.05, seat ~u0.85; slide release at 0.78 (or a rack at 0.70-0.92)
        const a = 0.1, b = 0.68;
        if (weapon === 'marshal' || weapon === 'wraith') {
          magOut(d * (a + (b - a) * 0.06));
          magIn(d * (a + (b - a) * 0.84));
          if (empty) rackAt(0.7, 0.92);
          break;
        }
        magOut(d * (a + (b - a) * 0.06));
        magIn(d * (a + (b - a) * 0.84));
        if (empty) this.slideSound(t + d * 0.78, null, 2300, 0.03, true);
        break;
      }
      case 'smg': case 'rifle': {
        const a = 0.1, b = empty ? 0.62 : 0.8;
        magOut(d * (a + (b - a) * 0.2));
        magIn(d * (a + (b - a) * 0.8));
        if (empty) charge(d * (0.64 + 0.22 * 0.3), d * 0.22 * 0.35);
        break;
      }
      case 'lmg': {
        this.click(t + d * 0.13, null, 2200, 0.4); this.slideSound(t + d * 0.15, null, 900, 0.08); // cover up
        magOut(d * (0.2 + 0.44 * 0.2), true);
        magIn(d * (0.2 + 0.44 * 0.8));
        this.slideSound(t + d * 0.68, null, 2400, 0.05); // belt laid on the tray
        this.noiseBurst('bandpass', 900, 3, 0.07, 0.6, this.out(null, 0.5, 0.1), t + d * 0.77); this.click(t + d * 0.78, null, 2600, 0.45); // cover slammed
        if (empty) charge(d * (0.8 + 0.15 * 0.3), d * 0.15 * 0.35);
        break;
      }
      case 'pump': {
        const n = Math.max(1, Math.round(d / 0.45));
        const end = empty ? 0.8 : 0.95;
        for (let k = 0; k < n; k++) shellIn(d * (0.08 + ((k + 0.55) / n) * (end - 0.08)));
        if (empty) { this.slideSound(t + d * 0.84, null, 1300, 0.07); this.slideSound(t + d * 0.92, null, 1700, 0.06, true); }
        break;
      }
      case 'bolt': {
        const a = 0.08, b = empty ? 0.6 : 0.82;
        magOut(d * (a + (b - a) * 0.2));
        magIn(d * (a + (b - a) * 0.8));
        if (empty) {
          const at = (u: number) => d * (0.64 + 0.28 * u);
          this.click(t + at(0.1), null, 2400, 0.3); this.slideSound(t + at(0.3), null, 1500, 0.08);
          this.slideSound(t + at(0.6), null, 1900, 0.07, true); this.click(t + at(0.86), null, 2800, 0.35);
        }
        break;
      }
      case 'launcher': {
        this.click(t + d * 0.08, null, 1800, 0.45); // crane open
        for (let k = 0; k < 6; k++) { const at = d * (0.16 + ((k + 0.55) / 6) * 0.7); shellIn(at); this.click(t + at + 0.08, null, 2600, 0.25); }
        this.noiseBurst('bandpass', 800, 3, 0.07, 0.55, this.out(null, 0.5, 0.1), t + d * 0.9);
        break;
      }
      case 'energy': {
        const o = this.out(null, 0.45, 0.15);
        this.tone('sine', 700, 180, 0.25, 0.25, o, t + d * 0.12); // power-down as the cell leaves
        this.click(t + d * 0.14, null, 2200, 0.35);
        magIn(d * (0.1 + 0.62 * 0.72));
        this.tone('sawtooth', 160, 1400, d * 0.25, 0.08, o, t + d * 0.7, d * 0.2); // charge-up whine
        this.tone('sine', 1400, 1500, 0.12, 0.12, o, t + d * 0.95);
        break;
      }
    }
  }

  /**
   * Revolver mechanics, cued frame-exactly by the viewmodel choreography (RevolverAnim):
   * hammer cocking, crane / gate / barrel opening and closing, cases dropping, rounds going in.
   * Each gun has its own voice: the big Undertaker is lower and heavier, the Sovereign tighter and brighter.
   */
  revolverCue(weapon: string, cue: string) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const v = ({ drifter: 1, undertaker: 0.8, sovereign: 1.15, lodestar: 0.92 } as Record<string, number>)[weapon] ?? 1;
    const o = () => this.out(null, 0.45, 0.08);
    switch (cue) {
      case 'cock': // two-stage ratchet: sear clicks, then the cylinder bolt drops in
        this.click(t, null, 2900 * v, 0.38); this.click(t + 0.045, null, 3600 * v, 0.32); this.click(t + 0.075, null, 2300 * v, 0.2);
        break;
      case 'open':
        if (weapon === 'lodestar') { this.click(t, null, 2600, 0.35); this.slideSound(t + 0.04, null, 1100, 0.12); }
        else if (weapon === 'undertaker') { this.click(t, null, 2200, 0.3); this.click(t + 0.05, null, 3100, 0.22); }
        else { this.click(t, null, 2800 * v, 0.32); this.slideSound(t + 0.03, null, 1500 * v, 0.06); }
        break;
      case 'close':
        if (weapon === 'undertaker') this.click(t, null, 2500, 0.3);
        else { this.noiseBurst('bandpass', 1300 * v, 3, 0.05, 0.55, o(), t); this.click(t + 0.01, null, 3300 * v, 0.42); }
        break;
      case 'extract': // top-break extractor throws every case at once
        this.slideSound(t, null, 1800, 0.05);
        for (let i = 0; i < 6; i++) this.brassTink(t + 0.25 + i * 0.045 + Math.random() * 0.03);
        break;
      case 'eject': // ejector rod slapped: the whole cylinder's cases rain onto the floor
        this.slideSound(t, null, 1700 * v, 0.05);
        for (let i = 0; i < 6; i++) this.brassTink(t + 0.3 + i * 0.04 + Math.random() * 0.04);
        break;
      case 'case': // one case punched out through the gate
        this.slideSound(t, null, 2600, 0.03); this.brassTink(t + 0.28);
        break;
      case 'round':
        this.slideSound(t, null, 2400 * v, 0.035); this.tone('triangle', 760 * v, 600 * v, 0.03, 0.12, o(), t + 0.03);
        break;
      case 'seat': // speedloader / moon clip: all cases drop home together
        this.slideSound(t - 0.03, null, 2000 * v, 0.04); this.noiseBurst('bandpass', 2200 * v, 2, 0.05, 0.5, o(), t);
        for (let i = 0; i < 3; i++) this.tone('triangle', (700 + i * 90) * v, 560 * v, 0.03, 0.07, o(), t + i * 0.012);
        break;
      case 'index':
        this.click(t, null, 3800 * v, 0.18);
        break;
      case 'spin': // free-spinning cylinder ratchet
        for (let i = 0; i < 14; i++) this.click(t + i * 0.035 * (1 + i * 0.06), null, 4200 * v, 0.12 * (1 - i / 16));
        break;
    }
  }
  /**
   * Long-gun reload foley of the arsenal expansion, cued frame-exactly by the viewmodel choreography
   * (Viewmodel.reloadPose marks): lever and slide actions, break-open barrels, loading gates, tube
   * followers, stripper and en-bloc clips, the rocket tube's venturi.
   */
  mechCue(weapon: string, cue: string) {
    if (!this.ctx) return;
    // the 10-gauge, the double and the rocket tube are bigger, heavier mechanisms
    const low = weapon === 'deadwood' || weapon === 'ferryman' || weapon === 'bazooka' ? 0.8 : 1;
    const t = this.ctx.currentTime;
    const o = () => this.out(null, 0.45, 0.08);
    switch (cue) {
      case 'leverOpen': this.click(t, null, 2100 * low, 0.32); this.slideSound(t + 0.03, null, 1250 * low, 0.08); break;
      case 'leverClose': this.slideSound(t - 0.06, null, 1600 * low, 0.06, true); this.click(t + 0.01, null, 3000 * low, 0.3); break;
      case 'shellIn': // a shell thumbed past the gate / dropped in the chamber
        this.slideSound(t - 0.04, null, 2200, 0.04); this.tone('triangle', 520, 380, 0.04, 0.2, o(), t); this.click(t + 0.02, null, 2000, 0.3); break;
      case 'roundIn': // a rifle cartridge clicked through the loading gate
        this.slideSound(t - 0.03, null, 2600, 0.03); this.tone('triangle', 820, 640, 0.03, 0.14, o(), t); this.click(t + 0.015, null, 3200, 0.28); break;
      case 'follower': this.slideSound(t - 0.08, null, 1900, 0.08); this.click(t, null, 2800, 0.25); break;
      case 'followerHome': this.slideSound(t - 0.05, null, 2100, 0.05, true); break;
      case 'collar': this.click(t, null, 3400, 0.25); this.click(t + 0.04, null, 2600, 0.18); break;
      case 'breakOpen': this.click(t, null, 1900, 0.4); this.slideSound(t + 0.02, null, 900, 0.1); break;
      case 'extract': this.slideSound(t, null, 1500, 0.05); this.brassTink(t + 0.35); this.brassTink(t + 0.42); break;
      case 'breakClose': this.noiseBurst('bandpass', 900 * low, 3, 0.06, 0.7, o(), t); this.click(t + 0.01, null, 2600 * low, 0.45); this.tone('sine', 200 * low, 120, 0.07, 0.3, o(), t); break;
      case 'boltOpen': this.click(t, null, 2400, 0.3); this.slideSound(t + 0.04, null, 1500, 0.09); break;
      case 'boltClose': this.slideSound(t - 0.06, null, 1900, 0.06, true); this.click(t + 0.02, null, 2800, 0.32); break;
      case 'slideBack': this.slideSound(t, null, 1300, 0.08); break;
      case 'slideFwd': this.slideSound(t, null, 1700, 0.07, true); break;
      case 'clipIn': this.slideSound(t - 0.05, null, 2300, 0.05); this.click(t, null, 3300, 0.4); break;
      case 'strip': // five rounds thumbed off the clip into the magazine
        for (let i = 0; i < 5; i++) this.click(t + i * 0.035, null, 2500 + i * 120, 0.18);
        this.slideSound(t, null, 2000, 0.16); break;
      case 'ping': // the empty en-bloc clip ringing out of the receiver
        this.tone('sine', 2650, 2600, 0.5, 0.22, o(), t); this.tone('sine', 5300, 5250, 0.3, 0.08, o(), t);
        this.tone('sine', 3700, 3650, 0.35, 0.06, o(), t); break;
      case 'boltFwd': this.noiseBurst('bandpass', 1300, 3, 0.05, 0.65, o(), t); this.click(t + 0.01, null, 3000, 0.4); break;
      case 'breechOpen': this.click(t, null, 1500, 0.45); this.slideSound(t + 0.03, null, 700, 0.14); break;
      case 'breechClose': this.noiseBurst('bandpass', 700, 3, 0.08, 0.8, o(), t); this.click(t + 0.01, null, 1900, 0.5); this.tone('sine', 150, 90, 0.1, 0.35, o(), t); break;
      case 'rocketIn': this.slideSound(t - 0.2, null, 600, 0.2); this.noiseBurst('lowpass', 500, 1, 0.08, 0.6, o(), t); break;
    }
  }
  private brassTink(t: number) {
    const o = this.out(null, 0.25, 0.2);
    const f = 3800 + Math.random() * 1600;
    this.tone('sine', f, f * 0.96, 0.08, 0.1, o, t);
    this.tone('sine', f * 1.52, f * 1.5, 0.05, 0.05, o, t);
  }

  switchWeapon() { if (!this.ctx) return; const o = this.out(null, 0.4, 0.1); this.noiseBurst('bandpass', 1600, 3, 0.06, 0.4, o); this.noiseBurst('bandpass', 900, 3, 0.08, 0.3, o, this.ctx.currentTime + 0.15); }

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

  explosion(pos: Vec, size: number) {
    if (!this.ctx) return;
    const o = this.out(pos, 1.4 * Math.min(1.5, size / 3), 0.8);
    const t = this.ctx.currentTime;
    this.noiseBurst('lowpass', 1800, 0.7, 0.25, 1, o, t);
    this.noiseBurst('lowpass', 300, 0.7, 1.6, 1, o, t);
    this.tone('sine', 90, 25, 1.0, 1, o, t);
  }

  slam(pos: Vec) {
    if (!this.ctx) return;
    const o = this.out(pos, 1.3, 0.6);
    this.tone('sine', 60, 25, 0.6, 1, o);
    this.noiseBurst('lowpass', 400, 1, 0.5, 0.9, o);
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
    if (kind === 'nuke' && this.ctx) this.explosion({ x: 0, y: 0, z: 0 } as Vec, 6);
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
