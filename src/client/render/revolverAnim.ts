import * as THREE from 'three';
import type { PartPoint, RevolverRig, WeaponModel } from './weaponModels';

/** A reload the server reports finished while the animation is at most this far behind (s) is played out... */
export const FINISH_MAX_BEHIND = 0.6;
/** ...in this long (s), so the last mechanical sounds (seat, bolt, close) are never cut by frame-rate lag. */
export const FINISH_CATCH_UP = 0.18;

/**
 * Revolver choreography for the first-person view. Every revolver shares the timing helpers but
 * plays its own mechanism:
 *  - swing (Drifter: speedloader, Sovereign: moon clip, opened and closed with a wrist flick),
 *  - gate  (Undertaker: half-cock, gate open, rod out one case, one round in, index, repeat),
 *  - break (Lodestar: latch, barrel tips down, extractor throws the cases, strip, snap shut).
 * Single actions thumb the hammer back after each shot; double actions show the hammer falling.
 * The animator drives the gun's own parts and returns a pose offset + where the support hand goes.
 */

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const seg = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
const ease = (x: number) => x * x * (3 - 2 * x);
const bell = (t: number, a: number, b: number) => (t <= a || t >= b ? 0 : Math.sin(((t - a) / (b - a)) * Math.PI));
const hold = (t: number, a: number, b: number, c: number, d: number) => ease(seg(t, a, b)) * (1 - ease(seg(t, c, d)));
const crossed = (prev: number, t: number, at: number) => prev < at && t >= at;
const TAU = Math.PI * 2;

export type PropKind = 'loader' | 'clip' | 'round' | 'strip';
export interface RevPose {
  p: [number, number, number];
  r: [number, number, number];
  /** support hand: target point (on a moving part), the pocket, or none (keeps its grip) */
  left: PartPoint | 'pocket' | null;
  leftAmt: number;
  /** prop in the support hand / being seated */
  prop: PropKind | null;
  propAt: 'hand' | 'cyl';
  propCount: number; // rounds left on a strip
  propSpin: number;
  /** spent cases thrown this frame, and their direction (gun-local: +x right, +y up, +z back) */
  ejects: number;
  ejectDir: THREE.Vector3;
  /** forward twirl of the whole gun around the trigger finger (radians) */
  twirl: number;
  /** sounds the view should cue this frame */
  cues: string[];
}

export class RevolverAnim {
  readonly rig: RevolverRig;
  private m: WeaponModel;
  private step: number;
  private dir: number;
  private cyl = 0;
  private cylT = 0;
  private cylVel = 0; // free spin (inspect)
  private hamT = 9; // time since the last shot
  private dry = false;
  private cockedAfter = true;
  private reloadT = -1;
  private reloadDur = 1;
  /** >1 while catching up with a reload the server already finished */
  private reloadRate = 1;
  private reloadN = 6;
  private inspectT = -1;
  private drawT = -1;
  private drawDur = 0.6;
  private prevT = 0;
  private visible: boolean[];
  private gateCyl0 = 0;
  private ejZ = 0;
  private rodZ = 0;
  readonly pose: RevPose = { p: [0, 0, 0], r: [0, 0, 0], left: null, leftAmt: 0, prop: null, propAt: 'hand', propCount: 0, propSpin: 0, ejects: 0, ejectDir: new THREE.Vector3(), twirl: 0, cues: [] };

  constructor(m: WeaponModel) {
    this.m = m;
    this.rig = m.revolver!;
    this.step = TAU / this.rig.chambers;
    this.dir = this.rig.action === 'gate' ? -1 : 1; // Colt-pattern single actions turn the other way
    this.visible = this.rig.rounds.map(() => true);
    this.ejZ = this.rig.ejector?.position.z ?? 0;
    this.rodZ = this.rig.ejRod?.position.z ?? 0;
  }

  get reloading() { return this.reloadT >= 0; }
  get busy() { return this.drawT >= 0 && this.rig.draw === 'twirl' && this.drawT < 0.8; }

  fire() {
    this.hamT = 0; this.dry = false;
    this.drawT = -1; this.inspectT = -1;
    // double action: the trigger stroke turned the cylinder; single action turns it when re-cocked
    if (!this.rig.singleAction) this.cylT += this.dir * this.step;
    this.cockedAfter = false;
  }
  dryFire() { this.fire(); this.dry = true; }
  startReload(duration: number, rounds: number) {
    this.reloadT = 0; this.prevT = 0; this.reloadRate = 1;
    this.reloadDur = Math.max(0.3, duration);
    this.reloadN = Math.max(1, Math.min(this.rig.chambers, Math.round(rounds) || this.rig.chambers));
    this.inspectT = -1; this.drawT = -1;
    if (this.rig.action === 'gate') {
      // half-cock frees the cylinder: line the nearest chamber up behind the gate
      this.gateCyl0 = this.alignTo(this.rig.gateChamber, this.cylT);
      this.cylT = this.gateCyl0;
    }
  }
  /** The server finished the reload: play the last few frames quickly (keeping their foley) or stop if far behind. */
  finishReload() {
    if (this.reloadT < 0) return;
    const left = (1 - this.reloadT) * this.reloadDur;
    if (left > FINISH_MAX_BEHIND) { this.cancelReload(); return; }
    this.reloadRate = Math.max(1, left / FINISH_CATCH_UP);
  }
  cancelReload() {
    if (this.reloadT < 0) return;
    this.reloadT = -1;
    this.visible.fill(true);
    this.cylT = this.alignTo(Math.PI / 2, this.cylT);
  }
  stopInspect() { if (this.inspectT >= 0) { this.inspectT = -1; this.cylVel = 0; this.cylT = this.alignTo(Math.PI / 2, this.cyl); } }
  inspect() { if (this.reloadT < 0) { this.inspectT = 0; this.prevT = 0; this.drawT = -1; } }
  draw() {
    this.drawT = 0; this.prevT = 0;
    this.drawDur = { roll: 0.62, cock: 0.55, present: 1.05, twirl: 0.78 }[this.rig.draw];
    // single actions come out with the hammer down; the flourish itself cocks it (see update: draw)
    this.cockedAfter = true; this.hamT = 9;
  }

  /** Cylinder angle that puts some chamber at `angle` (around the cylinder axis), turning in `dir`. */
  private alignTo(angle: number, from: number) {
    let best = from, bestD = Infinity;
    for (let i = 0; i < this.rig.chambers; i++) {
      const base = Math.PI / 2 + i * this.step;
      let d = (angle - base - from) * this.dir;
      d = ((d % TAU) + TAU) % TAU;
      if (d < bestD) { bestD = d; best = from + d * this.dir; }
    }
    return best;
  }
  /** index of the round currently behind the loading gate */
  private atGate() {
    let best = 0, bd = Infinity;
    for (let i = 0; i < this.rig.chambers; i++) {
      let d = Math.PI / 2 + i * this.step + this.cyl - this.rig.gateChamber;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      if (Math.abs(d) < bd) { bd = Math.abs(d); best = i; }
    }
    return best;
  }

  /** `clock`: real time elapsed (the reload follows the server's clock even through slow frames) */
  update(dt: number, clock = dt) {
    const P = this.pose, r = this.rig, m = this.m;
    P.p = [0, 0, 0]; P.r = [0, 0, 0]; P.left = null; P.leftAmt = 0; P.prop = null; P.propAt = 'hand'; P.propCount = 0; P.propSpin = 0;
    P.ejects = 0; P.twirl = 0; P.cues = [];
    const cylP: PartPoint = r.points.cylRear;
    let crane = 0, gate = 0, brk = 0, latch = 0, ejector = 0, ejRod = 0;
    // ------------------------------------------------------------------ hammer after a shot / draw
    this.hamT += dt;
    let hammer = r.singleAction ? 0 : 0; // rest: SA modelled cocked (0), DA modelled down (0)
    if (r.singleAction) {
      if (!this.cockedAfter) {
        const t = this.hamT;
        const back = ease(seg(t, 0.07, 0.2));
        hammer = -r.hammerCock * (1 - back);
        if (t > 0.07 && t < 0.2) { P.r[2] -= bell(t, 0.07, 0.22) * 0.05; P.p[1] -= bell(t, 0.07, 0.22) * 0.004; } // thumb rolls the gun a little
        if (crossed(t - dt, t, 0.19)) { P.cues.push('cock'); this.cylT += this.dir * this.step; }
        if (t >= 0.2) this.cockedAfter = true;
      }
    } else hammer = r.hammerCock * (1 - ease(seg(this.hamT, 0, this.dry ? 0.09 : 0.045))) * (this.hamT < 0.09 ? 1 : 0);
    // ------------------------------------------------------------------ reload
    if (this.reloadT >= 0) {
      this.reloadT += clock * this.reloadRate / this.reloadDur;
      const t = Math.min(1, this.reloadT), pt = this.prevT;
      this.prevT = t;
      const tilt = (k: number, rz: number, rx: number, px: number, py: number) => { const a = hold(t, 0, 0.1, 0.86, 1) * k; P.r[2] += rz * a; P.r[0] += rx * a; P.p[0] -= px * a; P.p[1] -= py * a; };
      if (r.action === 'swing' && r.load === 'speedloader') {
        tilt(1, -0.38, 0.12, 0.05, 0.02);
        crane = ease(seg(t, 0.1, 0.22)) * (1 - ease(seg(t, 0.72, 0.8)));
        const up = hold(t, 0.2, 0.28, 0.34, 0.4), down = hold(t, 0.38, 0.46, 0.62, 0.72);
        P.r[0] += up * 0.72; P.p[1] -= up * 0.035; P.p[2] -= up * 0.03; // muzzle up to eject, held out in front
        P.r[0] -= down * 0.5; P.p[1] += down * 0.05; P.p[2] -= down * 0.015; // muzzle down to load, raised into view
        ejector = hold(t, 0.27, 0.31, 0.33, 0.37);
        if (t < 0.24) { P.left = cylP; P.leftAmt = hold(t, 0.06, 0.12, 0.2, 0.26); }
        else if (t < 0.4) { P.left = cylP; P.leftAmt = hold(t, 0.24, 0.28, 0.34, 0.4); }
        else if (t < 0.52) { P.left = 'pocket'; P.leftAmt = hold(t, 0.38, 0.45, 0.47, 0.54); P.prop = t > 0.46 ? 'loader' : null; }
        else if (t < 0.74) { P.left = cylP; P.leftAmt = ease(seg(t, 0.5, 0.58)) * (1 - ease(seg(t, 0.68, 0.74))); P.prop = t < 0.71 ? 'loader' : null; P.propAt = t > 0.57 ? 'cyl' : 'hand'; P.propSpin = ease(seg(t, 0.63, 0.67)) * 0.5; }
        else { P.left = cylP; P.leftAmt = hold(t, 0.72, 0.76, 0.8, 0.86); }
        P.r[2] += bell(t, 0.76, 0.84) * 0.18; // wrist snaps the crane home
        if (crossed(pt, t, 0.31)) { this.eject(r.chambers, 0, -1, 0.35); P.cues.push('eject'); }
        if (crossed(pt, t, 0.62)) { this.visible.fill(true); P.cues.push('seat'); }
        if (crossed(pt, t, 0.12)) P.cues.push('open');
        if (crossed(pt, t, 0.79)) P.cues.push('close');
      } else if (r.action === 'swing') {
        // moon clip: flicked open, palm-slapped ejector, one clip in, flicked shut
        tilt(1, -0.3, 0.1, 0.04, 0.015);
        crane = ease(seg(t, 0.07, 0.13)) * (1 - ease(seg(t, 0.74, 0.79)));
        P.r[2] -= bell(t, 0.05, 0.16) * 0.45; // flick
        const up = hold(t, 0.16, 0.24, 0.32, 0.38), down = hold(t, 0.38, 0.46, 0.62, 0.7);
        P.r[0] += up * 0.8; P.p[1] -= up * 0.035; P.p[2] -= up * 0.03;
        P.r[0] -= down * 0.45; P.p[1] += down * 0.05; P.p[2] -= down * 0.015;
        ejector = hold(t, 0.26, 0.28, 0.3, 0.34);
        if (t < 0.36) { P.left = cylP; P.leftAmt = hold(t, 0.17, 0.24, 0.3, 0.36); P.p[2] += bell(t, 0.26, 0.3) * 0.01; }
        else if (t < 0.5) { P.left = 'pocket'; P.leftAmt = hold(t, 0.36, 0.42, 0.45, 0.52); P.prop = t > 0.44 ? 'clip' : null; }
        else if (t < 0.7) { P.left = cylP; P.leftAmt = ease(seg(t, 0.48, 0.55)) * (1 - ease(seg(t, 0.62, 0.68))); P.prop = t < 0.6 ? 'clip' : null; P.propAt = t > 0.54 ? 'cyl' : 'hand'; }
        P.r[2] += bell(t, 0.72, 0.8) * 0.5; // flick shut
        if (crossed(pt, t, 0.28)) { this.eject(r.chambers, -0.2, -1, 0.5); P.cues.push('eject'); }
        if (crossed(pt, t, 0.59)) { this.visible.fill(true); P.cues.push('seat'); }
        if (crossed(pt, t, 0.1)) P.cues.push('open');
        if (crossed(pt, t, 0.77)) P.cues.push('close');
      } else if (r.action === 'gate') {
        const D = this.reloadDur, pre = Math.min(0.35, 0.18 / D), post = Math.min(0.3, 0.17 / D);
        tilt(1, 0.8, 0.22, 0.03, 0.02);
        hammer = -r.hammerCock * 0.5 * hold(t, 0, pre * 0.6, 1 - post * 0.5, 1);
        gate = ease(seg(t, pre * 0.3, pre)) * (1 - ease(seg(t, 1 - post, 1 - post * 0.4)));
        const n = this.reloadN, u = seg(t, pre, 1 - post) * n, k = Math.min(n - 1, Math.floor(u)), ph = u - k;
        if (t > pre && t < 1 - post) {
          const gi = this.atGate();
          if (ph < 0.32) { P.left = { part: 'ejRod', p: new THREE.Vector3(0.0042, 0, 0.007) }; P.leftAmt = ease(seg(ph, 0, 0.12)); ejRod = hold(ph, 0.1, 0.22, 0.26, 0.34); }
          else if (ph < 0.62) { P.left = 'pocket'; P.leftAmt = hold(ph, 0.3, 0.42, 0.5, 0.62); P.prop = ph > 0.45 ? 'round' : null; }
          else { P.left = cylP; P.leftAmt = hold(ph, 0.6, 0.7, 0.84, 0.98); P.prop = ph < 0.8 ? 'round' : null; P.propAt = ph > 0.72 ? 'cyl' : 'hand'; }
          if (ph > 0.24 && ph < 0.8) this.visible[gi] = false;
        }
        // every round mark crossed since the last frame, in order: a slow frame (or the catch-up after the server
        // finished the reload) can span several rounds, and none of their sounds may be skipped
        const pu = seg(pt, pre, 1 - post) * n;
        for (let j = Math.max(0, Math.floor(pu)); j <= k; j++) {
          const hit = (f: number) => pu < j + f && u >= j + f;
          if (hit(0.24)) { this.eject(1, 1, -0.3, 0.4); P.cues.push('case'); }
          if (hit(0.8)) { this.visible[this.atGate()] = true; P.cues.push('round'); }
          if (hit(0.88)) { this.cylT = this.gateCyl0 + this.dir * this.step * (j + 1); P.cues.push('index'); }
        }
        if (crossed(pt, t, pre)) P.cues.push('open');
        if (crossed(pt, t, 1 - post * 0.5)) { P.cues.push('close'); this.cylT = this.alignTo(Math.PI / 2, this.cylT); }
      } else {
        // top-break
        tilt(1, -0.22, 0.25, 0.02, -0.04); // raised into view: the barrel drops below the frame
        latch = ease(seg(t, 0.02, 0.09)) * (1 - ease(seg(t, 0.78, 0.83)));
        brk = ease(seg(t, 0.08, 0.22)) * (1 - ease(seg(t, 0.72, 0.8)));
        P.r[0] -= hold(t, 0.08, 0.2, 0.7, 0.8) * 0.45; // frame tips back as the barrel drops
        ejector = hold(t, 0.18, 0.23, 0.26, 0.31);
        P.r[0] += bell(t, 0.21, 0.29) * 0.25; // shake the cases clear
        if (t < 0.3) { P.left = cylP; P.leftAmt = hold(t, 0.06, 0.12, 0.16, 0.24); }
        else if (t < 0.44) { P.left = 'pocket'; P.leftAmt = hold(t, 0.28, 0.35, 0.39, 0.46); P.prop = t > 0.38 ? 'strip' : null; P.propCount = 6; }
        else if (t < 0.72) {
          P.left = cylP; P.leftAmt = ease(seg(t, 0.44, 0.5)) * (1 - ease(seg(t, 0.66, 0.72)));
          const loaded = t < 0.52 ? 0 : t < 0.58 ? 2 : t < 0.64 ? 4 : 6;
          P.prop = loaded < 6 ? 'strip' : null; P.propCount = 6 - loaded; P.propAt = t > 0.49 ? 'cyl' : 'hand';
          for (let i = 0; i < this.visible.length; i++) this.visible[i] = i < loaded;
        }
        P.r[0] += bell(t, 0.71, 0.8) * 0.4; // flick up to snap it shut
        if (crossed(pt, t, 0.235)) { this.eject(r.chambers, 0.2, 1, 1.0); P.cues.push('extract'); }
        if (crossed(pt, t, 0.52) || crossed(pt, t, 0.58) || crossed(pt, t, 0.64)) P.cues.push('round');
        if (crossed(pt, t, 0.08)) P.cues.push('open');
        if (crossed(pt, t, 0.79)) P.cues.push('close');
      }
      if (this.reloadT >= 1) { this.reloadT = -1; this.visible.fill(true); this.cylT = this.alignTo(Math.PI / 2, this.cylT); }
    }
    // ------------------------------------------------------------------ inspect
    if (this.inspectT >= 0) {
      this.inspectT += dt / 3.0;
      const t = Math.min(1, this.inspectT), pt = this.prevT;
      this.prevT = t;
      const show = hold(t, 0, 0.14, 0.86, 1);
      P.p[0] -= 0.06 * show; P.p[1] += 0.045 * show; P.p[2] += 0.05 * show;
      if (r.action === 'swing') {
        P.r[2] -= 0.95 * show; P.r[1] += 0.25 * show;
        crane = ease(seg(t, 0.18, 0.26)) * (1 - ease(seg(t, 0.72, 0.77)));
        if (crossed(pt, t, 0.3)) { this.cylVel = 26; P.cues.push('spin'); }
        P.left = cylP; P.leftAmt = hold(t, 0.16, 0.22, 0.32, 0.38) + hold(t, 0.7, 0.74, 0.78, 0.84);
        P.r[2] += bell(t, 0.74, 0.8) * 0.3;
        if (crossed(pt, t, 0.2)) P.cues.push('open');
        if (crossed(pt, t, 0.76)) { P.cues.push('close'); this.cylVel = 0; this.cylT = this.alignTo(Math.PI / 2, this.cyl); }
      } else if (r.action === 'gate') {
        P.r[2] += 0.95 * show; P.r[0] += 0.15 * show;
        hammer = -r.hammerCock * 0.5 * hold(t, 0.1, 0.16, 0.84, 0.9);
        gate = hold(t, 0.16, 0.22, 0.78, 0.84);
        for (let i = 0; i < r.chambers; i++) {
          const at = 0.26 + i * 0.08;
          if (crossed(pt, t, at)) { this.cylT += this.dir * this.step; P.cues.push('index'); }
        }
        P.left = cylP; P.leftAmt = hold(t, 0.24, 0.3, 0.7, 0.76) * 0.7;
        if (crossed(pt, t, 0.2)) P.cues.push('open');
        if (crossed(pt, t, 0.82)) P.cues.push('close');
        if (crossed(pt, t, 0.89)) P.cues.push('cock');
      } else {
        P.r[2] += 0.7 * show; P.r[0] -= 0.12 * show;
        latch = hold(t, 0.16, 0.2, 0.68, 0.72);
        brk = hold(t, 0.2, 0.3, 0.64, 0.7) * 0.42;
        P.r[0] += bell(t, 0.64, 0.74) * 0.25;
        P.left = cylP; P.leftAmt = hold(t, 0.22, 0.3, 0.56, 0.64) * 0.6;
        if (crossed(pt, t, 0.2)) P.cues.push('open');
        if (crossed(pt, t, 0.69)) P.cues.push('close');
      }
      if (this.inspectT >= 1) this.inspectT = -1;
    }
    // ------------------------------------------------------------------ draw flourish
    if (this.drawT >= 0) {
      this.drawT += dt / this.drawDur;
      const t = Math.min(1, this.drawT), pt = this.prevT;
      this.prevT = t;
      switch (r.draw) {
        case 'roll': // tips it over to glance at the cylinder, rolls back
          P.r[2] -= bell(t, 0, 1) * 0.6; P.r[1] += bell(t, 0, 0.8) * 0.15; P.p[1] += bell(t, 0, 1) * 0.015;
          break;
        case 'cock': // thumbs the hammer back with the gun canted
          P.r[2] -= hold(t, 0, 0.3, 0.65, 1) * 0.35; P.r[0] += hold(t, 0, 0.3, 0.65, 1) * 0.12;
          hammer = -r.hammerCock * (1 - ease(seg(t, 0.35, 0.58)));
          if (crossed(pt, t, 0.56)) { P.cues.push('cock'); this.cockedAfter = true; }
          break;
        case 'present': // shows the engraved right side, then the left
          P.r[2] += Math.sin(seg(t, 0, 1) * Math.PI * 2) * 0.55 * bell(t, 0, 1);
          P.r[1] -= bell(t, 0, 1) * 0.22; P.p[1] += bell(t, 0, 1) * 0.03; P.p[0] -= bell(t, 0, 1) * 0.03;
          break;
        case 'twirl': // forward spin around the trigger finger, caught with the hammer coming back
          P.twirl = -TAU * ease(seg(t, 0.02, 0.72));
          P.p[1] += bell(t, 0, 0.8) * 0.02;
          P.left = 'pocket'; P.leftAmt = hold(t, 0, 0.1, 0.75, 0.95) * 0.4;
          hammer = t < 0.78 ? -r.hammerCock : -r.hammerCock * (1 - ease(seg(t, 0.78, 0.92)));
          if (crossed(pt, t, 0.9)) { P.cues.push('cock'); this.cockedAfter = true; }
          break;
      }
      if (this.drawT >= 1) { this.drawT = -1; if (r.singleAction) this.cockedAfter = true; }
    }
    // ------------------------------------------------------------------ drive the parts
    if (this.cylVel > 0) { this.cylT += this.cylVel * dt * this.dir; this.cylVel = Math.max(0, this.cylVel - dt * 22); }
    this.cyl += (this.cylT - this.cyl) * Math.min(1, dt * (this.cylVel > 0 ? 60 : 18));
    if (m.cylinder) m.cylinder.rotation.z = this.cyl;
    if (m.hammer) m.hammer.rotation.x = hammer;
    if (r.crane) r.crane.rotation.z = crane * r.craneOpen;
    if (r.gate) r.gate.rotation.z = -gate * r.craneOpen;
    if (r.breakTop) r.breakTop.rotation.x = -brk * r.craneOpen;
    if (r.latch) r.latch.rotation.x = latch * 0.45;
    if (r.ejector) r.ejector.position.z = this.ejZ + ejector * r.ejectorTravel;
    if (r.ejRod) r.ejRod.position.z = this.rodZ + ejRod * 0.03;
    for (let i = 0; i < r.rounds.length; i++) r.rounds[i].visible = this.visible[i];
    if (r.clip) r.clip.visible = this.visible.some((v) => v);
    return P;
  }

  private eject(n: number, dx: number, dy: number, dz: number) {
    this.pose.ejects += n;
    this.pose.ejectDir.set(dx, dy, dz);
    if (this.rig.action !== 'gate') this.visible.fill(false);
  }
}

/** Weapon-space position of a point fixed to a (possibly nested) moving part. */
export function partPoint(m: WeaponModel, pp: PartPoint, out: THREE.Vector3) {
  out.copy(pp.p);
  if (!pp.part) return out;
  let o: THREE.Object3D | null | undefined = m.group.getObjectByName(pp.part);
  while (o && o !== m.group) { o.updateMatrix(); out.applyMatrix4(o.matrix); o = o.parent; }
  return out;
}
