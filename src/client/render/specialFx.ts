import * as THREE from 'three';
import type { Effects } from './effects';
import type { Materials } from './materials';

/**
 * Visual effects of the special infected's abilities. Particle counts are small and capped (Chromebooks):
 * a toxic cloud is a handful of big soft sprites, each burst a few dozen pooled particles.
 */

const PUFFS = 7;

interface Cloud { id: number; puffs: THREE.Sprite[]; mat: THREE.SpriteMaterial; seen: boolean; seed: number; bubble: number }

/** The Inchado's lingering toxic clouds, synced from the snapshot (`gas`: id, x, y, z, r, ttl ...). */
export class GasClouds {
  readonly group = new THREE.Group();
  private clouds = new Map<number, Cloud>();
  private time = 0;

  constructor(private M: Materials, private fx: Effects) {}

  sync(gas: number[] | undefined, dt: number) {
    this.time += dt;
    for (const c of this.clouds.values()) c.seen = false;
    const list = gas ?? [];
    for (let i = 0; i + 5 < list.length; i += 6) {
      const id = list[i], x = list[i + 1], y = list[i + 2], z = list[i + 3], r = list[i + 4], ttl = list[i + 5];
      let c = this.clouds.get(id);
      if (!c) c = this.create(id);
      c.seen = true;
      // grows in over the first second, thins out over the last two (as the server's damage radius does)
      const age = 8 - ttl;
      const k = Math.min(1, age + 0.4) * (ttl < 2 ? 0.75 + ttl * 0.125 : 1);
      c.mat.opacity = 0.34 * Math.min(1, age * 2) * Math.min(1, ttl / 2);
      for (let p = 0; p < PUFFS; p++) {
        const s = c.puffs[p];
        const a = c.seed + p * 2.4 + this.time * (0.08 + (p % 3) * 0.03);
        const rr = r * k * (p === 0 ? 0 : 0.35 + ((p * 37) % 10) / 22);
        s.position.set(x + Math.cos(a) * rr, y + 0.45 + (p % 3) * 0.35 + Math.sin(this.time * 0.7 + p) * 0.08, z + Math.sin(a) * rr);
        const sc = r * k * (1.05 + (p % 2) * 0.35);
        s.scale.set(sc, sc * 0.72, 1);
      }
      // the odd bubble of bile on the floor
      c.bubble -= dt;
      if (c.bubble <= 0 && ttl > 1) {
        c.bubble = 0.35 + Math.random() * 0.3;
        const a = Math.random() * Math.PI * 2, d = Math.random() * r * k * 0.8;
        this.fx.alpha.spawn({ x: x + Math.cos(a) * d, y: y + 0.1, z: z + Math.sin(a) * d, vx: 0, vy: 0.5, vz: 0, max: 1.4, size: 0.35, grow: 1.2, r: 0.32, g: 0.42, b: 0.08, a: 0.35, drag: 1 });
      }
    }
    for (const [id, c] of this.clouds) {
      if (c.seen) continue;
      for (const s of c.puffs) s.removeFromParent();
      c.mat.dispose();
      this.clouds.delete(id);
    }
  }

  /** How deep the point stands in a cloud (0 outside .. 1 at its heart), for the screen tint. */
  inside(gas: number[] | undefined, x: number, z: number): number {
    let best = 0;
    const list = gas ?? [];
    for (let i = 0; i + 5 < list.length; i += 6) {
      const d = Math.hypot(list[i + 1] - x, list[i + 3] - z), r = list[i + 4];
      if (d < r) best = Math.max(best, 1 - d / r);
    }
    return best;
  }

  private create(id: number): Cloud {
    const mat = new THREE.SpriteMaterial({ map: this.M.sprites.smoke, color: new THREE.Color(0.55, 0.72, 0.2), transparent: true, opacity: 0, depthWrite: false });
    const puffs: THREE.Sprite[] = [];
    for (let p = 0; p < PUFFS; p++) {
      // one material per cloud (its fade); the puffs differ by position and size
      const s = new THREE.Sprite(mat);
      s.renderOrder = 3;
      this.group.add(s);
      puffs.push(s);
    }
    const c: Cloud = { id, puffs, mat, seen: true, seed: (id * 1.7) % 6.28, bubble: 0 };
    this.clouds.set(id, c);
    return c;
  }

  count() { return this.clouds.size; }
}

/** The Inchado bursts: a wet blast of bile and gore, a green ring, puddles. */
export function burstFx(fx: Effects, x: number, y: number, z: number, r: number) {
  const bile = new THREE.Color();
  for (let i = 0; i < 16; i++) {
    bile.setRGB(0.25 + Math.random() * 0.15, 0.3 + Math.random() * 0.15, 0.05);
    fx.gore.spawn(x, y + 1, z, (Math.random() - 0.5) * 9, 2 + Math.random() * 6, (Math.random() - 0.5) * 9, 0.05 + Math.random() * 0.12, i % 3 ? bile : new THREE.Color(0.35, 0.03, 0.03), 7);
  }
  for (let i = 0; i < 22; i++) {
    const a = Math.random() * Math.PI * 2, sp = 2 + Math.random() * 5;
    fx.alpha.spawn({ x, y: y + 0.9, z, vx: Math.cos(a) * sp, vy: Math.random() * 3, vz: Math.sin(a) * sp, max: 0.8 + Math.random() * 0.8, size: 0.4, grow: 2.4, r: 0.36, g: 0.45, b: 0.1, a: 0.75, drag: 2.5 });
  }
  fx.shockwave(x, z, r, [0.35, 0.6, 0.1]);
  for (let i = 0; i < 4; i++) fx.splat(x + (Math.random() - 0.5) * r, z + (Math.random() - 0.5) * r, 0.8 + Math.random());
}

/** The Hospedeiro's body tears open and the parasites spill out. */
export function ruptureFx(fx: Effects, x: number, y: number, z: number) {
  fx.gibs(x, y, z, 10, 4);
  for (let i = 0; i < 10; i++) {
    const a = Math.random() * Math.PI * 2;
    fx.alpha.spawn({ x, y, z, vx: Math.cos(a) * 2, vy: 1 + Math.random() * 2, vz: Math.sin(a) * 2, max: 0.7, size: 0.18, grow: 1.4, r: 0.3, g: 0.05, b: 0.18, a: 0.85, grav: 5, drag: 1.5 });
  }
}

/** The Gritador's scream: spittle and a visible pressure ring rolling out from its mouth. */
export function screamFx(fx: Effects, x: number, y: number, z: number) {
  fx.shockwave(x, z, 6, [0.5, 0.42, 0.42]);
  for (let i = 0; i < 12; i++) {
    const a = Math.random() * Math.PI * 2;
    fx.alpha.spawn({ x, y, z, vx: Math.cos(a) * 3, vy: (Math.random() - 0.3) * 2, vz: Math.sin(a) * 3, max: 0.5, size: 0.05, grow: 0.5, r: 0.55, g: 0.5, b: 0.4, a: 0.6, grav: 6, drag: 1.5 });
  }
}

/** Dust and grit where the Aracnídeo lands. */
export function landFx(fx: Effects, x: number, z: number) {
  fx.shockwave(x, z, 1.6, [0.45, 0.4, 0.35]);
}
