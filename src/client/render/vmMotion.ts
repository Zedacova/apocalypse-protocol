/**
 * Body layer of the first-person weapon: everything the arms do to the gun that is not the gun's own
 * mechanics. Breathing (heavier after a sprint), hand tremor, posture shifts and the odd re-grip at rest;
 * the gait, phase-locked to the camera's own footfalls with a little lag and step-to-step variation;
 * the inertia of the gun against strafing, accelerating and stopping; the lag and bank of the gun behind
 * the mouse; the sprint carry with its own heavier gait; crouching; jumping and landing. All of it is
 * driven by damped springs, scaled by the weapon's mass and reduced while aiming down the sights.
 *
 * Pure maths (no Three.js): the viewmodel adds the result to its pivot pose.
 */

/** Second-order spring (mass 1) integrated in sub-steps: `freq` in Hz, `zeta` the damping ratio. */
export class Spring {
  x = 0;
  v = 0;
  constructor(x = 0) { this.x = x; }
  step(target: number, dt: number, freq: number, zeta: number) {
    const w = 2 * Math.PI * freq;
    const n = Math.max(1, Math.ceil(dt / (1 / 240)));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      this.v += (w * w * (target - this.x) - 2 * zeta * w * this.v) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
  /** a sudden push (landing, re-grip) */
  kick(dv: number) { this.v += dv; }
  reset(x = 0) { this.x = x; this.v = 0; }
}

/**
 * Teleport guard: passes a value through while it moves like a hand can, and when it jumps (a choreography
 * switching targets, a model swapped in, an action cut short) glides from what was last shown to the new,
 * still moving, target over `dur` seconds on a smootherstep, so nothing on screen ever snaps.
 * `maxSpeed` is the speed (units/s) above which a step counts as a jump; `minJump` keeps slow frames
 * (a long dt) from being taken for one.
 */
export class Glide {
  private raw: number[] = [];
  private shown: number[] = [];
  private from: number[] = [];
  private t = 1;
  constructor(private maxSpeed: number, private dur = 0.14, private minJump = 0.02) {}
  /** filters `v` in place */
  step(v: number[], dt: number) {
    if (this.raw.length !== v.length) { this.raw = v.slice(); this.shown = v.slice(); this.t = 1; return v; }
    let d = 0;
    for (let i = 0; i < v.length; i++) d = Math.max(d, Math.abs(v[i] - this.raw[i]));
    if (d > Math.max(this.minJump, this.maxSpeed * dt)) { this.from = this.shown.slice(); this.t = 0; }
    for (let i = 0; i < v.length; i++) this.raw[i] = v[i];
    if (this.t < 1) {
      this.t = Math.min(1, this.t + dt / this.dur);
      const k = this.t * this.t * this.t * (this.t * (this.t * 6 - 15) + 10);
      for (let i = 0; i < v.length; i++) v[i] = this.from[i] + (v[i] - this.from[i]) * k;
    }
    for (let i = 0; i < v.length; i++) this.shown[i] = v[i];
    return v;
  }
  reset() { this.raw = []; this.t = 1; }
}

export interface MotionInput {
  dt: number;
  /** eased 0..1 */
  ads: number;
  sprint: boolean;
  /** horizontal speed and its camera-local components (m/s, x right, z forward) */
  speed: number;
  velX: number;
  velZ: number;
  vy: number;
  grounded: boolean;
  crouch: boolean;
  downed: boolean;
  /** mouse movement this frame (px) */
  lookDX: number;
  lookDY: number;
  /** the camera's footstep phase (footfalls at 0, π, 2π...) */
  gaitPhase: number;
  /** a reload / inspect / switch is playing: no idle fidgets, no sprint carry */
  busy: boolean;
}

/** The gun's mass class: heavier guns lag more, swing slower, tremble less. */
export const WEAPON_MASS: Record<string, number> = {
  pistol: 1.0, revolver: 1.3, smg: 3.0, rifle: 3.9, bullpup: 3.7, pump: 3.6, autoShotgun: 4.1, bolt: 4.8,
  lmg: 9.5, launcher: 5.2, energy: 5.0, lever: 3.5, break: 3.3, tubeAuto: 3.9, rocket: 7.0,
};

/** Sprint carry: position xyz, rotation xyz (from the family's handling). */
export type Carry = [number, number, number, number, number, number];

export interface MotionOut {
  p: [number, number, number];
  r: [number, number, number];
  /** 0..1 (springy: may overshoot a little) */
  sprint: number;
  crouch: number;
  /** 0..1, breath after running */
  exertion: number;
}

const hash = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);

export class VmMotion {
  private t = 0;
  private breathPh = 0;
  private exert = 0;
  // springs
  private sprintS = new Spring();
  private crouchS = new Spring();
  private moveS = new Spring();
  private velXS = new Spring();
  private velZS = new Spring();
  private lookX = new Spring();
  private lookY = new Spring();
  private airS = new Spring();
  private landS = new Spring();
  private fidgetS = new Spring();
  private nextFidget = 6;
  private fidgetN = 0;
  /** kg of the current gun */
  mass = 3.9;
  carry: Carry = [-0.07, -0.04, 0.03, -0.35, 0.75, 0.25];
  /** pistols swing their sprint carry differently (one arm pumping) */
  oneHand = false;
  readonly out: MotionOut = { p: [0, 0, 0], r: [0, 0, 0], sprint: 0, crouch: 0, exertion: 0 };

  setWeapon(kind: string, carry: Carry) {
    this.mass = WEAPON_MASS[kind] ?? 3.9;
    this.carry = carry;
    this.oneHand = kind === 'pistol' || kind === 'revolver';
  }

  /** landing impact (vertical speed, m/s) */
  land(v: number) { this.landS.kick(-Math.min(1.6, v * 0.16) * (0.8 + this.mass * 0.04)); }

  update(I: MotionInput): MotionOut {
    const dt = Math.max(0, I.dt);
    this.t += dt;
    const o = this.out;
    const p = o.p, r = o.r;
    p[0] = p[1] = p[2] = r[0] = r[1] = r[2] = 0;
    const ads = clamp(I.ads, 0, 1);
    const free = 1 - ads * 0.88; // what survives of the body motion while aiming
    const heavy = clamp(this.mass / 4, 0.25, 2.4); // 1 = a rifle
    const inert = Math.pow(heavy, 0.35); // slower springs for heavier guns
    // ------------------------------------------------------------------ stances
    const wantSprint = I.sprint && ads < 0.1 && !I.busy && I.grounded ? 1 : 0;
    // springy in and out: the gun swings into the carry and settles, a touch of overshoot
    const sp = this.sprintS.step(wantSprint, dt, wantSprint ? 3.2 / inert : 4.2 / inert, 0.72);
    const cr = this.crouchS.step(I.crouch || I.downed ? 1 : 0, dt, 3.4, 0.8);
    o.sprint = sp; o.crouch = cr;
    this.exert = clamp(this.exert + (I.sprint && I.speed > 3 ? 0.22 : -0.09) * dt, 0, 1);
    o.exertion = this.exert;
    // ------------------------------------------------------------------ breathing, tremor, posture
    const bf = 0.24 + this.exert * 0.32; // breaths per second
    this.breathPh += dt * bf * Math.PI * 2;
    const b = Math.sin(this.breathPh), b2 = Math.sin(this.breathPh * 0.5 + 1.3);
    const bA = (1 + this.exert * 2.2) * (1 - ads * 0.85) * (1 - cr * 0.25);
    p[1] += (0.0016 * b + 0.0005 * b2) * bA;
    p[2] += 0.0007 * b * bA;
    r[0] += (0.0032 * b + 0.001 * b2) * bA;
    r[2] += 0.0015 * Math.sin(this.breathPh + 0.7) * bA;
    // tremor of the hands: a few incommensurate sines, steadier with a heavier gun and while aiming
    const tr = (0.6 + 0.4 / heavy) * (1 - ads * 0.65) * (1 + this.exert * 0.8);
    const t = this.t;
    p[0] += (Math.sin(t * 10.7) * 0.6 + Math.sin(t * 17.3 + 1.1) * 0.4) * 0.00022 * tr;
    p[1] += (Math.sin(t * 13.1 + 2.3) * 0.6 + Math.sin(t * 23.9) * 0.4) * 0.0002 * tr;
    r[1] += (Math.sin(t * 9.3 + 0.4) * 0.6 + Math.sin(t * 19.7 + 2.9) * 0.4) * 0.0007 * tr;
    r[0] += (Math.sin(t * 11.9 + 1.7) * 0.6 + Math.sin(t * 27.1 + 0.6) * 0.4) * 0.0006 * tr;
    // slow posture drift: the weight settles from one foot to the other, the gun follows
    const still = 1 - clamp(I.speed / 2, 0, 1);
    const pd = (1 - ads * 0.9) * still;
    p[0] += (Math.sin(t * 0.43) * 0.6 + Math.sin(t * 0.71 + 2) * 0.4) * 0.0028 * pd;
    r[2] += (Math.sin(t * 0.37 + 1) * 0.6 + Math.sin(t * 0.61) * 0.4) * 0.009 * pd;
    r[1] += Math.sin(t * 0.29 + 0.5) * 0.004 * pd;
    // now and then, standing still, the hands re-settle on the gun: a little lift and roll that settles
    if (still > 0.9 && ads < 0.05 && !I.busy && this.t > this.nextFidget) {
      this.fidgetN++;
      this.fidgetS.kick(1.6 + hash(this.fidgetN) * 0.8);
      this.nextFidget = this.t + 6 + hash(this.fidgetN + 7) * 7;
    } else if (still <= 0.9 || I.busy) this.nextFidget = Math.max(this.nextFidget, this.t + 3);
    const fg = this.fidgetS.step(0, dt, 1.6, 0.55);
    p[1] += fg * 0.006; r[2] -= fg * 0.03; r[0] += fg * 0.012;
    // ------------------------------------------------------------------ gait
    const walkRef = 4.6;
    const move = this.moveS.step(I.grounded ? clamp(I.speed / walkRef, 0, 1.6) : 0, dt, 2.4, 0.9);
    const m = Math.max(0, move);
    if (m > 0.001) {
      const ph = I.gaitPhase;
      // per-step variation: each footfall a little different, blended across the step
      const k = ph / Math.PI, step = Math.floor(k), fr = k - step;
      const vary = 0.88 + 0.24 * (hash(step) * (1 - fr) + hash(step + 1) * fr);
      const lag = 0.35 + 0.1 * inert; // the gun lands a moment after the body
      const run = clamp((I.speed - walkRef) / (7 - walkRef), 0, 1) * (1 - cr);
      const fall = Math.abs(Math.cos(ph - lag));
      // a walk rolls over the foot; a run lands on it (sharper)
      const impact = run > 0 ? Math.pow(fall, 1 - run * 0.55) : fall;
      const crouchK = 1 - cr * 0.45;
      const base = m * free * crouchK * vary * (0.85 + heavy * 0.15);
      const amp = base * (1 + run * 0.9);
      p[1] += (0.55 - impact) * 0.011 * amp;
      p[0] += Math.sin(ph - lag) * 0.009 * amp;
      r[2] += Math.sin(ph - lag - 0.2) * 0.026 * amp;
      r[1] += Math.sin(ph - lag * 0.6) * 0.012 * amp;
      r[0] += (impact - 0.6) * 0.016 * amp;
      // sprint: the arms pump, the carried gun bounces and swings with every stride
      if (sp > 0.01) {
        const s = clamp(sp, 0, 1.2) * m * vary;
        const a = this.oneHand ? 1.25 : 1;
        p[1] += (0.5 - Math.pow(fall, 0.5)) * 0.022 * s * a;
        p[0] += Math.sin(ph - lag) * 0.016 * s;
        r[2] += Math.sin(ph - lag) * 0.07 * s * a;
        r[1] += Math.sin(ph - lag + 0.4) * 0.05 * s;
        r[0] += (Math.pow(fall, 0.5) - 0.6) * 0.05 * s;
      }
    }
    // ------------------------------------------------------------------ inertia of the body's motion
    // the gun trails the body: strafing slides it the other way and banks it, starting and stopping
    // swing it back / forward, overshooting a little as it settles
    const vx = this.velXS.step(I.velX, dt, 2.6 / inert, 0.62);
    const vz = this.velZS.step(I.velZ, dt, 2.6 / inert, 0.62);
    const lagX = clamp(I.velX - vx, -6, 6), lagZ = clamp(I.velZ - vz, -6, 6);
    const ik = free * (0.8 + heavy * 0.2);
    p[0] -= (vx * 0.0028 + lagX * 0.0022) * ik;
    r[2] -= (vx * 0.009 + lagX * 0.006) * ik;
    r[1] += lagX * 0.004 * ik;
    p[2] += lagZ * 0.0035 * ik;
    r[0] -= lagZ * 0.006 * ik;
    // ------------------------------------------------------------------ aim inertia
    // the gun lags behind the view and banks into the turn, then catches up (a little overshoot)
    const ratX = dt > 0 ? I.lookDX / dt : 0, ratY = dt > 0 ? I.lookDY / dt : 0;
    const lim = 0.075;
    const tx = clamp(-ratX * 0.000045, -lim, lim), ty = clamp(-ratY * 0.000045, -lim, lim);
    const lf = 4.6 / inert;
    const lx = this.lookX.step(tx, dt, lf, 0.58), ly = this.lookY.step(ty, dt, lf, 0.58);
    const lk = 1 - ads * 0.72;
    r[1] += lx * 0.9 * lk;
    r[0] -= ly * 0.8 * lk;
    r[2] += lx * 0.7 * lk;
    p[0] += lx * 0.05 * lk;
    p[1] -= ly * 0.04 * lk;
    // ------------------------------------------------------------------ jumping and landing
    const air = this.airS.step(I.grounded ? 0 : clamp(-I.vy * 0.0035, -0.018, 0.018), dt, 3.5, 0.7);
    const land = this.landS.step(0, dt, 2.8 / inert, 0.5);
    p[1] += (air + land * 0.03) * (1 - ads * 0.6);
    r[0] += (air * 1.4 + land * 0.06) * (1 - ads * 0.6);
    // ------------------------------------------------------------------ crouch and sprint poses
    const ck = cr;
    p[0] -= 0.012 * ck; p[1] -= 0.008 * ck * (1 - ads); p[2] += 0.01 * ck * (1 - ads);
    r[2] += 0.07 * ck * (1 - ads); r[0] += 0.012 * ck * (1 - ads);
    // entering / leaving the crouch the gun dips and recovers with the body
    p[1] -= this.crouchS.v * 0.0045 * (1 - ads * 0.7);
    const c = this.carry;
    p[0] += c[0] * sp; p[1] += c[1] * sp; p[2] += c[2] * sp;
    r[0] += c[3] * sp; r[1] += c[4] * sp; r[2] += c[5] * sp;
    return o;
  }
}
