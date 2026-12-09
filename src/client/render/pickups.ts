import * as THREE from 'three';
import { POWERUP_KINDS, PROJ_KINDS } from '../../shared/protocol';
import { buildScrapProj, scrapTrail } from './scrapFx';
import { type ProjTick, buildLabProj, labTrail } from './labFx';

/** tumble rate (rad/s) of the scrap line's loose projectiles */
const SCRAP_SPIN: Record<string, number> = { junk: 14, stone: 10, coconut: 6, paint: 0 };
/** the experimental line's projectiles (own motion and trails, labFx) */
const LAB_TRAIL = new Set(['acid', 'gas', 'ricochet', 'saw']);
import type { Effects } from './effects';
import type { DynLight } from './LightPool';
import type { Materials } from './materials';
import { rbox } from './rig';

const POWER_COLOR: Record<string, number> = { ammo: 0x6cff5a, double: 0xffd23a, insta: 0xff4a3a, nuke: 0xff8a2a, cash: 0x6cff9a };

/** 3D models for power-ups and projectiles, synced from snapshots. */
export class Pickups {
  readonly group = new THREE.Group();
  readonly lights: DynLight[] = [];
  private power = new Map<number, { g: THREE.Group; light: DynLight; kind: string; born: number }>();
  private proj = new Map<number, { g: THREE.Object3D; kind: string; light: DynLight | null; px: number; py: number; pz: number; tx: number; ty: number; tz: number; aligned: boolean; variant: number; dx: number; dz: number }>();
  /** a projectile left the snapshot (where it was, the way it was heading): blades and canisters stay behind */
  onGone: ((kind: string, x: number, y: number, z: number, dx: number, dz: number) => void) | null = null;
  private time = 0;
  private glowMat: (c: number) => THREE.MeshBasicMaterial;
  private aim = new THREE.Vector3();

  constructor(private M: Materials, private fx: Effects) {
    const cache = new Map<number, THREE.MeshBasicMaterial>();
    this.glowMat = (c) => {
      let m = cache.get(c);
      if (!m) { m = new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(2.2), toneMapped: false }); cache.set(c, m); }
      return m;
    };
  }

  private buildPower(kind: string): THREE.Group {
    const g = new THREE.Group();
    const col = POWER_COLOR[kind] ?? 0xffffff;
    const glow = this.glowMat(col);
    const gold = new THREE.MeshStandardMaterial({ color: 0xd9a830, metalness: 1, roughness: 0.3, emissive: 0x3a2a00 });
    const inner = new THREE.Group();
    switch (kind) {
      case 'ammo': {
        const box = new THREE.Mesh(rbox(0.42, 0.22, 0.26, 0.02), this.M.darkMetal);
        inner.add(box);
        for (let i = 0; i < 5; i++) {
          const b = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.2, 8), gold);
          b.position.set(-0.16 + i * 0.08, 0.2, 0);
          const tip = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.05, 8), gold);
          tip.position.y = 0.125; b.add(tip);
          inner.add(b);
        }
        break;
      }
      case 'double': {
        for (let i = 0; i < 2; i++) {
          const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 24), gold);
          coin.rotation.x = Math.PI / 2;
          coin.position.set(i * 0.16 - 0.08, i * 0.1, i * 0.06);
          const rim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.02, 6, 24), glow);
          rim.position.copy(coin.position);
          inner.add(coin, rim);
        }
        break;
      }
      case 'insta': {
        const bone = new THREE.MeshStandardMaterial({ color: 0xe8e0cc, roughness: 0.6 });
        const skull = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), bone);
        skull.scale.set(1, 0.95, 1.1);
        const jaw = new THREE.Mesh(rbox(0.22, 0.1, 0.2, 0.03), bone);
        jaw.position.set(0, -0.17, 0.04);
        inner.add(skull, jaw);
        for (const s of [-1, 1]) {
          const eye = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), glow);
          eye.position.set(s * 0.08, 0, 0.17);
          inner.add(eye);
        }
        break;
      }
      case 'nuke': {
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), this.M.darkMetal);
        body.scale.set(1, 1, 1.6);
        inner.add(body);
        for (let i = 0; i < 4; i++) {
          const fin = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.22, 0.14), this.M.hazard);
          fin.rotation.z = (i * Math.PI) / 2;
          fin.position.z = -0.28;
          fin.translateY(0.1);
          inner.add(fin);
        }
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.025, 6, 20), glow);
        inner.add(band);
        inner.rotation.x = -0.6;
        break;
      }
      default: { // cash
        const bill = new THREE.MeshStandardMaterial({ color: 0x5f8a52, roughness: 0.8 });
        for (let i = 0; i < 4; i++) {
          const b = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.03, 0.16), bill);
          b.position.y = i * 0.04 - 0.06;
          b.rotation.y = (Math.random() - 0.5) * 0.3;
          inner.add(b);
        }
        const strap = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.17, 0.17), glow);
        inner.add(strap);
      }
    }
    g.add(inner);
    // energy ring under it
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.018, 6, 40), glow);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.45;
    g.add(ring);
    g.userData.inner = inner;
    g.userData.ring = ring;
    return g;
  }

  private buildProj(kind: string, variant = 0, id = 0): { g: THREE.Object3D; light: DynLight | null; aligned?: boolean } {
    const scrap = buildScrapProj(kind, variant, id) ?? buildLabProj(kind, variant, id);
    if (scrap) return { g: scrap.g, aligned: scrap.aligned, light: scrap.light ? { x: 0, y: 0, z: 0, color: new THREE.Color(scrap.light.color), intensity: scrap.light.intensity, range: scrap.light.range } : null };
    if (kind === 'plasma') {
      const g = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), this.glowMat(0x46ff9a));
      return { g, light: { x: 0, y: 0, z: 0, color: new THREE.Color(0x46ff9a), intensity: 6, range: 6 } };
    }
    if (kind === 'rock') {
      const g = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), this.M.concreteProp);
      return { g, light: null };
    }
    if (kind === 'rocket') return { g: this.buildRocket(), light: { x: 0, y: 0, z: 0, color: new THREE.Color(0xff8a3a), intensity: 4, range: 5 } };
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), kind === 'grenade' ? this.M.darkMetal : this.M.rust);
    body.scale.y = 1.25;
    const pin = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.006, 4, 10), this.M.metal);
    pin.position.y = 0.09;
    const blink = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 4), this.glowMat(0xff3020));
    blink.position.set(0, 0.06, 0.05);
    g.add(body, pin, blink);
    return { g, light: { x: 0, y: 0, z: 0, color: new THREE.Color(0xff3020), intensity: 0, range: 3 } };
  }

  /** 84 mm HE round in flight: turned warhead, tail boom, four swept fins and the motor glow; nose along -Z. */
  private rocketGeo: { body: THREE.BufferGeometry; band: THREE.BufferGeometry; fin: THREE.BufferGeometry; nozzle: THREE.BufferGeometry } | null = null;
  private rocketMat: { olive: THREE.Material; band: THREE.Material; steel: THREE.Material; flame: THREE.Material } | null = null;
  private buildRocket(): THREE.Object3D {
    if (!this.rocketGeo) {
      const lathe = (pts: [number, number][], seg = 18) => {
        const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
        g.rotateX(-Math.PI / 2); // lathe axis Y -> nose toward -Z
        return g;
      };
      // radius, length from the tail (the lathe sweeps +Y, which becomes -Z: toward the nose)
      const body = lathe([[0.0001, 0.0], [0.016, 0.0], [0.016, 0.16], [0.03, 0.2], [0.042, 0.25], [0.042, 0.4], [0.04, 0.46], [0.03, 0.52], [0.016, 0.57], [0.006, 0.6], [0.0001, 0.605]]);
      const band = lathe([[0.0425, 0.39], [0.0425, 0.415]]);
      const nozzle = lathe([[0.012, -0.02], [0.017, 0.0], [0.0001, 0.0]], 12);
      const fs = new THREE.Shape(); fs.moveTo(0.016, 0.0); fs.lineTo(0.052, -0.01); fs.lineTo(0.05, 0.05); fs.lineTo(0.016, 0.11); fs.closePath();
      const fin = new THREE.ExtrudeGeometry(fs, { depth: 0.003, bevelEnabled: false });
      fin.translate(0, 0, -0.0015); fin.rotateX(-Math.PI / 2); // in the x / -z plane, swept back toward the tail
      this.rocketGeo = { body, band, fin, nozzle };
      this.rocketMat = {
        olive: new THREE.MeshStandardMaterial({ color: 0x4a4d34, roughness: 0.65, metalness: 0.2 }),
        band: new THREE.MeshStandardMaterial({ color: 0xb8952c, roughness: 0.6, metalness: 0.1 }),
        steel: new THREE.MeshStandardMaterial({ color: 0x3a3a3a, roughness: 0.45, metalness: 0.8 }),
        flame: this.glowMat(0xff9a40),
      };
    }
    const G = this.rocketGeo, Mt = this.rocketMat!;
    const g = new THREE.Group();
    const inner = new THREE.Group();
    inner.position.z = 0.3; // centre of mass at the group origin
    inner.add(new THREE.Mesh(G.body, Mt.olive), new THREE.Mesh(G.band, Mt.band), new THREE.Mesh(G.nozzle, Mt.steel));
    for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(G.fin, Mt.steel); f.rotation.z = (i * Math.PI) / 2 + Math.PI / 4; inner.add(f); }
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.16, 8, 1, true), Mt.flame);
    flame.rotation.x = -Math.PI / 2; flame.position.z = 0.1;
    inner.add(flame);
    g.add(inner);
    g.userData.flame = flame;
    return g;
  }

  /** Apply the latest authoritative lists. */
  sync(powerups: number[][], proj: number[][]) {
    const seenP = new Set<number>();
    for (const [id, k, x, y, z, ttl] of powerups) {
      seenP.add(id);
      let v = this.power.get(id);
      if (!v) {
        const kind = POWERUP_KINDS[k] ?? 'ammo';
        const g = this.buildPower(kind);
        const light: DynLight = { x, y: y + 0.6, z, color: new THREE.Color(POWER_COLOR[kind] ?? 0xffffff), intensity: 8, range: 5 };
        this.group.add(g);
        v = { g, light, kind, born: this.time };
        this.power.set(id, v);
        for (let i = 0; i < 14; i++) this.fx.add.spawn({ x, y: y + 0.6, z, vx: (Math.random() - 0.5) * 3, vy: Math.random() * 3, vz: (Math.random() - 0.5) * 3, max: 0.7, size: 0.12, r: light.color.r * 2, g: light.color.g * 2, b: light.color.b * 2, a: 1, drag: 2 });
      }
      v.g.position.set(x, y + 0.75, z);
      v.g.visible = ttl > 6 || Math.sin(this.time * (ttl > 3 ? 12 : 24)) > -0.2;
      v.light.x = x; v.light.y = y + 0.9; v.light.z = z;
      v.light.intensity = v.g.visible ? 8 : 0;
    }
    for (const [id, v] of this.power) if (!seenP.has(id)) { v.g.removeFromParent(); this.power.delete(id); }

    const seenQ = new Set<number>();
    for (const [id, k, x, y, z, variant] of proj) {
      seenQ.add(id);
      let v = this.proj.get(id);
      if (!v) {
        const kind = PROJ_KINDS[k] ?? 'grenade';
        const b = this.buildProj(kind, variant ?? 0, id);
        b.g.position.set(x, y, z);
        this.group.add(b.g);
        v = { g: b.g, kind, light: b.light, px: x, py: y, pz: z, tx: x, ty: y, tz: z, aligned: !!b.aligned, variant: variant ?? 0, dx: 0, dz: 0 };
        this.proj.set(id, v);
      }
      v.px = v.g.position.x; v.py = v.g.position.y; v.pz = v.g.position.z;
      if (Math.hypot(x - v.tx, z - v.tz) > 1e-3) { v.dx = x - v.tx; v.dz = z - v.tz; }
      v.tx = x; v.ty = y; v.tz = z;
    }
    for (const [id, v] of this.proj) if (!seenQ.has(id)) {
      v.g.removeFromParent(); this.proj.delete(id);
      this.onGone?.(v.kind, v.tx, v.ty, v.tz, v.dx, v.dz);
    }
  }

  update(dt: number) {
    this.time += dt;
    this.lights.length = 0;
    for (const v of this.power.values()) {
      const inner = v.g.userData.inner as THREE.Object3D;
      inner.rotation.y += dt * 2;
      inner.position.y = Math.sin(this.time * 2.5) * 0.08;
      (v.g.userData.ring as THREE.Object3D).scale.setScalar(1 + Math.sin(this.time * 4) * 0.08);
      this.lights.push(v.light);
      if (Math.random() < dt * 8) this.fx.add.spawn({ x: v.g.position.x + (Math.random() - 0.5) * 0.6, y: v.g.position.y - 0.4, z: v.g.position.z + (Math.random() - 0.5) * 0.6, vy: 1.2, max: 0.8, size: 0.05, r: v.light.color.r * 1.5, g: v.light.color.g * 1.5, b: v.light.color.b * 1.5, a: 1 });
    }
    for (const v of this.proj.values()) {
      // chase the latest authoritative position smoothly
      const k = Math.min(1, dt * 18);
      v.g.position.x += (v.tx - v.g.position.x) * k;
      v.g.position.y += (v.ty - v.g.position.y) * k;
      v.g.position.z += (v.tz - v.g.position.z) * k;
      const p = v.g.position;
      if (v.kind === 'rocket') {
        // nose along the flight path, slow roll from the canted fins, flickering motor and a smoke trail
        const dx = v.tx - v.px, dy = v.ty - v.py, dz = v.tz - v.pz;
        if (dx * dx + dy * dy + dz * dz > 1e-6) { this.aim.set(p.x + dx, p.y + dy, p.z + dz); v.g.lookAt(this.aim); v.g.rotateY(Math.PI); }
        const inner = v.g.children[0]; inner.rotation.z += dt * 9;
        const flame = v.g.userData.flame as THREE.Object3D; flame.scale.set(1, 0.7 + Math.random() * 0.6, 1);
        if (v.light) { v.light.x = p.x; v.light.y = p.y; v.light.z = p.z; v.light.intensity = 3 + Math.random() * 2; this.lights.push(v.light); }
        const back = new THREE.Vector3(0, 0, 0.42).applyQuaternion(v.g.quaternion);
        this.fx.alpha.spawn({ x: p.x + back.x, y: p.y + back.y, z: p.z + back.z, vx: (Math.random() - 0.5) * 0.4, vy: 0.3, vz: (Math.random() - 0.5) * 0.4, max: 1.4 + Math.random() * 0.8, size: 0.18, grow: 1.4, r: 0.42, g: 0.4, b: 0.38, a: 0.45, drag: 1.5 });
        if (Math.random() < 0.6) this.fx.add.spawn({ x: p.x + back.x, y: p.y + back.y, z: p.z + back.z, max: 0.12, size: 0.14, grow: -0.5, r: 1.6, g: 0.8, b: 0.3, a: 1 });
        continue;
      }
      const tick = v.g.userData.tick as ProjTick | undefined;
      if (tick || LAB_TRAIL.has(v.kind)) {
        // the experimental line: aligned globs, tumbling canisters, spinning blades, glowing spheres
        const dx = v.tx - v.px, dy = v.ty - v.py, dz = v.tz - v.pz, L = Math.hypot(dx, dy, dz);
        if (v.aligned && L > 1e-3) { this.aim.set(p.x - dx, p.y - dy, p.z - dz); v.g.lookAt(this.aim); }
        tick?.(v.g, dt);
        if (v.light) { v.light.x = p.x; v.light.y = p.y; v.light.z = p.z; v.light.intensity = 2 + Math.random(); this.lights.push(v.light); }
        if (L > 1e-4) labTrail(this.fx, v.kind, p.x, p.y, p.z, -dx / L, -dy / L, -dz / L, dt);
        continue;
      }
      if (v.aligned || SCRAP_SPIN[v.kind] !== undefined) {
        // the scrap line: spears and rockets point along their flight, the rest tumble at their own rate
        const dx = v.tx - v.px, dy = v.ty - v.py, dz = v.tz - v.pz, L = Math.hypot(dx, dy, dz);
        if (v.aligned) { if (L > 1e-3) { this.aim.set(p.x - dx, p.y - dy, p.z - dz); v.g.lookAt(this.aim); } }
        else { const s = SCRAP_SPIN[v.kind]; v.g.rotation.x += dt * s; v.g.rotation.z += dt * s * 0.6; }
        if (v.light) { v.light.x = p.x; v.light.y = p.y; v.light.z = p.z; v.light.intensity = 2 + Math.random() * 1.5; this.lights.push(v.light); }
        const fire = v.g.userData.fire as THREE.Object3D | undefined;
        if (fire) fire.scale.setScalar(0.7 + Math.random() * 0.8);
        if (L > 1e-4) scrapTrail(this.fx, v.kind, p.x, p.y, p.z, -dx / L, -dy / L, -dz / L, dt, v.variant);
        continue;
      }
      v.g.rotation.x += dt * 8; v.g.rotation.z += dt * 5;
      if (v.light) {
        v.light.x = p.x; v.light.y = p.y; v.light.z = p.z;
        if (v.kind !== 'plasma') v.light.intensity = Math.sin(this.time * 18) > 0.3 ? 3 : 0;
        this.lights.push(v.light);
      }
      if (v.kind === 'plasma') {
        this.fx.add.spawn({ x: p.x, y: p.y, z: p.z, max: 0.25, size: 0.2, grow: -0.6, r: 0.3, g: 2, b: 0.9, a: 1 });
      } else if (v.kind === 'rock' && Math.random() < 0.5) {
        this.fx.alpha.spawn({ x: p.x, y: p.y, z: p.z, max: 0.8, size: 0.4, grow: 1, r: 0.35, g: 0.32, b: 0.3, a: 0.4 });
      } else if (Math.random() < 0.3) {
        this.fx.alpha.spawn({ x: p.x, y: p.y, z: p.z, max: 0.5, size: 0.1, grow: 0.5, r: 0.5, g: 0.5, b: 0.5, a: 0.3 });
      }
    }
  }
}
