import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PAINT_COLORS, PROJ_KINDS } from '../../shared/protocol';
import type { World } from '../../shared/world';
import type { Effects } from './effects';

/**
 * Visual effects of the scrap line, each weapon its own (no generic muzzle flash on an air gun, no bullet hole
 * from a coconut), kept light: they reuse the shared particle / debris pools and add a few instanced meshes.
 *
 *   muzzle      — per weapon: the junk cannon's dust and flecks, the nailer's exhaust, the coconut's husk fibres,
 *                 the pipe cannon's black-powder cloud and embers, the rocket's spark shower, cold CO2, the
 *                 shocker's blue crackle, the sawed-off's double flame and burning wads, the scrap revolver's gap
 *                 sparks
 *   projectiles — a scrap piece / pebble / coconut / bottle rocket / harpoon / paint ball in flight, each modelled
 *   impacts     — scrap clatter, stone chips, husk and milk, a spear that stays in the wall, paint splashes that
 *                 stay on the wall, nails and darts left sticking out of the surfaces they hit
 *   clouds      — the paint clouds of the snapshot, coloured
 *   fireworks   — the bottle rocket's burst: coloured stars, glitter, a little smoke
 */

// ----------------------------------------------------------------------------------------------- shared materials
let mats: Record<string, THREE.Material> | null = null;
function M(): Record<string, THREE.Material> {
  if (mats) return mats;
  const std = (color: number, roughness: number, metalness: number, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  mats = {
    steel: std(0x8a8f94, 0.4, 0.85),
    rust: std(0x6a3d26, 0.85, 0.45),
    rustDark: std(0x3b2a22, 0.8, 0.5),
    brass: std(0xb08a3c, 0.35, 0.9),
    glass: std(0x6e9a6a, 0.1, 0.1, { transparent: true, opacity: 0.75 }),
    stone: std(0x77736c, 0.95, 0),
    stone2: std(0x5d5a55, 0.95, 0),
    husk: std(0x5b3b22, 0.95, 0),
    huskDark: std(0x2a1a10, 0.9, 0),
    card: std(0xb02a22, 0.85, 0),
    card2: std(0x2a5cb0, 0.85, 0),
    stick: std(0xc8a26a, 0.9, 0),
    fin: std(0xd8d2c0, 0.9, 0),
    galv: std(0x8d9296, 0.5, 0.8),
    spark: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.3, 0.5), toneMapped: false }),
  };
  PAINT_COLORS.forEach((c, i) => { mats!['paint' + i] = std(c, 0.25, 0, { emissive: new THREE.Color(c).multiplyScalar(0.15) }); });
  return mats;
}

/** A projectile of the scrap line, modelled (nose along -Z where it has one). */
export function buildScrapProj(kind: string, variant: number, id: number): { g: THREE.Object3D; aligned: boolean; light: { color: number; intensity: number; range: number } | null } | null {
  const m = M();
  const g = new THREE.Group();
  switch (kind) {
    case 'junk': {
      // a nut, a bolt, a glass shard or a twisted bit of can
      const v = (variant + id) % 4;
      if (v === 0) { const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.012, 6), m.rust); nut.add(new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.013, 8), m.rustDark)); g.add(nut); }
      else if (v === 1) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.06, 6), m.steel); const h = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.007, 6), m.steel); h.position.y = 0.03; g.add(b, h); }
      else if (v === 2) g.add(new THREE.Mesh(new THREE.TetrahedronGeometry(0.022), m.glass));
      else { const c = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.004, 0.025), m.galv); c.rotation.z = 0.5; g.add(c); }
      return { g, aligned: false, light: null };
    }
    case 'stone': {
      const s = new THREE.Mesh(new THREE.DodecahedronGeometry(variant ? 0.017 : 0.014, 0), variant ? m.stone2 : m.stone);
      s.scale.set(1, 0.8, 1.1);
      g.add(s);
      return { g, aligned: false, light: null };
    }
    case 'coconut': {
      const nut = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 9), m.husk);
      nut.scale.set(1, 1.12, 1);
      for (let i = 0; i < 3; i++) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 4), m.huskDark);
        const a = (i / 3) * Math.PI * 2;
        eye.position.set(Math.cos(a) * 0.018, 0.068, Math.sin(a) * 0.018);
        nut.add(eye);
      }
      // a few loose fibres
      for (let i = 0; i < 6; i++) {
        const f = new THREE.Mesh(new THREE.BoxGeometry(0.002, 0.03, 0.002), m.husk);
        f.position.setFromSphericalCoords(0.068, Math.random() * Math.PI, Math.random() * Math.PI * 2);
        f.lookAt(0, 0, 0);
        nut.add(f);
      }
      g.add(nut);
      return { g, aligned: false, light: null };
    }
    case 'bottle': {
      // cardboard tube, paper nose, the guide stick trailing behind
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.1, 10), variant % 2 ? m.card2 : m.card);
      tube.rotation.x = Math.PI / 2;
      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.03, 10), m.fin);
      nose.rotation.x = -Math.PI / 2; nose.position.z = -0.065;
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.32, 5), m.stick);
      stick.rotation.x = Math.PI / 2; stick.position.set(0.014, 0, 0.18);
      const fire = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 4), m.spark);
      fire.position.z = 0.055;
      g.add(tube, nose, stick, fire);
      g.userData.fire = fire;
      return { g, aligned: true, light: { color: 0xffa040, intensity: 2.5, range: 3.5 } };
    }
    case 'harpoon': {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.9, 6), m.steel);
      shaft.rotation.x = Math.PI / 2;
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.07, 6), m.steel);
      head.rotation.x = -Math.PI / 2; head.position.z = -0.48;
      for (const s of [-1, 1]) {
        const barb = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.004, 0.035), m.steel);
        barb.position.set(0.008 * s, 0, -0.43); barb.rotation.y = 0.5 * s;
        g.add(barb);
      }
      g.add(shaft, head);
      return { g, aligned: true, light: null };
    }
    case 'paint': {
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 10, 8), m['paint' + (variant & 3)]);
      g.add(ball);
      return { g, aligned: false, light: null };
    }
  }
  return null;
}

/** Flight trail of a scrap projectile (called every frame with its position and heading). */
export function scrapTrail(fx: Effects, kind: string, x: number, y: number, z: number, bx: number, by: number, bz: number, dt: number, variant: number) {
  if (kind === 'bottle') {
    // sparks spat from the motor and a thin grey smoke line
    for (let i = 0; i < 2; i++) fx.add.spawn({ x: x + bx * 0.06, y: y + by * 0.06, z: z + bz * 0.06, vx: bx * 2 + (Math.random() - 0.5) * 1.5, vy: by * 2 + (Math.random() - 0.5) * 1.5, vz: bz * 2 + (Math.random() - 0.5) * 1.5, max: 0.25 + Math.random() * 0.2, size: 0.02, r: 2.2, g: 1.2, b: 0.4, grav: 6, stretch: 1, drag: 2 });
    if (Math.random() < 0.7) fx.alpha.spawn({ x: x + bx * 0.08, y: y + by * 0.08, z: z + bz * 0.08, vy: 0.2, max: 0.9, size: 0.05, grow: 0.35, r: 0.62, g: 0.6, b: 0.58, a: 0.35, drag: 1.5 });
  } else if (kind === 'paint' && Math.random() < dt * 20) {
    const c = new THREE.Color(PAINT_COLORS[variant & 3]);
    fx.alpha.spawn({ x, y, z, max: 0.18, size: 0.012, grow: 0.04, r: c.r, g: c.g, b: c.b, a: 0.35 });
  } else if (kind === 'harpoon' && Math.random() < dt * 30) {
    // the line paying out behind the spear (a faint dotted streak)
    fx.alpha.spawn({ x: x + bx * 0.5, y: y + by * 0.5, z: z + bz * 0.5, max: 0.3, size: 0.006, r: 0.75, g: 0.72, b: 0.6, a: 0.6 });
  }
}

// ----------------------------------------------------------------------------------------------- stuck items, paint decals, clouds
interface Stuck { i: number; life: number; max: number; m: THREE.Matrix4 }
export class StuckPool {
  readonly mesh: THREE.InstancedMesh;
  private items: Stuck[] = [];
  private next = 0;
  private zero = new THREE.Matrix4().makeScale(0, 0, 0);
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, private max: number) {
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.frustumCulled = false;
    for (let i = 0; i < max; i++) this.mesh.setMatrixAt(i, this.zero);
  }
  /** `geo` lies along -Z: the tip goes `depth` into the surface along the flight direction */
  add(x: number, y: number, z: number, dx: number, dy: number, dz: number, depth: number, life: number, roll = Math.random() * 6) {
    const i = this.next; this.next = (this.next + 1) % this.max;
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), new THREE.Vector3(dx, dy, dz).normalize());
    q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), roll));
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x + dx * depth, y + dy * depth, z + dz * depth), q, new THREE.Vector3(1, 1, 1));
    this.items = this.items.filter((s) => s.i !== i);
    this.items.push({ i, life: 0, max: life, m });
    this.mesh.setMatrixAt(i, m);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  update(dt: number) {
    let dirty = false;
    for (let k = this.items.length - 1; k >= 0; k--) {
      const s = this.items[k];
      s.life += dt;
      if (s.life >= s.max) { this.mesh.setMatrixAt(s.i, this.zero); this.items.splice(k, 1); dirty = true; }
    }
    if (dirty) this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** a white splat with ragged arms and droplets (tinted per decal through instanceColor) */
function splatTexture(): THREE.Texture {
  const S = 128;
  if (typeof document === 'undefined') return new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  const cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#fff';
  const blob = (x: number, y: number, r: number) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
  blob(S / 2, S / 2, S * 0.2);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + Math.random() * 0.4, L = S * (0.22 + Math.random() * 0.2);
    for (let t = 0; t < 1; t += 0.08) blob(S / 2 + Math.cos(a) * L * t, S / 2 + Math.sin(a) * L * t, S * 0.06 * (1 - t * 0.7));
    blob(S / 2 + Math.cos(a) * L * 1.15, S / 2 + Math.sin(a) * L * 1.15, S * 0.025);
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class ScrapFx {
  readonly group = new THREE.Group();
  private nails: StuckPool;
  private darts: StuckPool;
  private dartFins: StuckPool;
  private spears: StuckPool;
  private paint: THREE.InstancedMesh;
  private paintNext = 0;
  private clouds = new Map<number, { x: number; y: number; z: number; r: number; ttl: number; c: THREE.Color; seen: boolean }>();
  /** new paint clouds appear here (Game plays their sound) */
  onCloud: ((x: number, y: number, z: number) => void) | null = null;

  constructor(private fx: Effects, private world: World) {
    const m = M();
    // shank (tip at the origin, pointing -Z into the wall) and its flat head
    const nail = mergeGeometries([
      new THREE.CylinderGeometry(0.0018, 0.0012, 0.05, 5).rotateX(Math.PI / 2).translate(0, 0, 0.025),
      new THREE.CylinderGeometry(0.004, 0.004, 0.0015, 8).rotateX(Math.PI / 2).translate(0, 0, 0.05),
    ])!;
    this.nails = new StuckPool(nail, m.steel, 80);
    this.darts = new StuckPool(new THREE.CylinderGeometry(0.0016, 0.0016, 0.07, 5).rotateX(Math.PI / 2).translate(0, 0, 0.035), m.brass, 60);
    this.dartFins = new StuckPool(new THREE.ConeGeometry(0.008, 0.022, 6).rotateX(Math.PI / 2).translate(0, 0, 0.075), m.fin, 60);
    const spear = new THREE.CylinderGeometry(0.0045, 0.0045, 0.9, 6).rotateX(Math.PI / 2).translate(0, 0, 0.45);
    this.spears = new StuckPool(spear, m.steel, 8);
    const pm = new THREE.MeshStandardMaterial({ map: splatTexture(), transparent: true, depthWrite: false, roughness: 0.3, polygonOffset: true, polygonOffsetFactor: -2 });
    this.paint = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), pm, 90);
    this.paint.frustumCulled = false;
    this.paint.renderOrder = 6;
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < 90; i++) { this.paint.setMatrixAt(i, zero); this.paint.setColorAt(i, new THREE.Color(1, 1, 1)); }
    this.group.add(this.nails.mesh, this.darts.mesh, this.dartFins.mesh, this.spears.mesh, this.paint);
  }

  // ------------------------------------------------------------------------------------------- muzzle
  /** The weapon's own muzzle effect (x,y,z the muzzle, d the aim). `fp`: the shooter's own (kept smaller). */
  muzzle(id: string, x: number, y: number, z: number, dx: number, dy: number, dz: number, fp: boolean) {
    const fx = this.fx, k = fp ? 0.6 : 1, R = Math.random;
    const puff = (n: number, sp: number, size: number, grow: number, col: number[], a: number, life: number, drag = 2.5, up = 0.2) => {
      for (let i = 0; i < n; i++) {
        const s = sp * (0.4 + R() * 0.8);
        fx.alpha.spawn({ x, y, z, vx: dx * s + (R() - 0.5) * sp * 0.5, vy: dy * s + up + (R() - 0.5) * sp * 0.4, vz: dz * s + (R() - 0.5) * sp * 0.5, max: life * (0.7 + R() * 0.6), size: size * k, grow: grow * k, r: col[0], g: col[1], b: col[2], a, drag, spin: (R() - 0.5) * 2 });
      }
    };
    const sparks = (n: number, sp: number, col: number[], cone = 0.6, size = 0.02, life = 0.3) => {
      for (let i = 0; i < n; i++) {
        const s = sp * (0.5 + R() * 0.7);
        fx.add.spawn({ x, y, z, vx: dx * s + (R() - 0.5) * sp * cone, vy: dy * s + (R() - 0.5) * sp * cone, vz: dz * s + (R() - 0.5) * sp * cone, max: life * (0.6 + R() * 0.8), size, r: col[0], g: col[1], b: col[2], grav: 9, stretch: 1, drag: 1.5, collide: true });
      }
    };
    const flame = (size: number, col: number[]) => fx.add.spawn({ x: x + dx * 0.05, y: y + dy * 0.05, z: z + dz * 0.05, max: 0.05, size: size * k, r: col[0], g: col[1], b: col[2] });
    switch (id) {
      case 'junk': // the tank dumps grit and rust flakes out of the wide pipe
        puff(7, 5, 0.09, 0.9, [0.48, 0.42, 0.36], 0.35, 0.7);
        for (let i = 0; i < 4; i++) fx.debris.spawn(x, y, z, dx * 6 + (R() - 0.5) * 3, dy * 6 + 1 + R() * 2, dz * 6 + (R() - 0.5) * 3, 0.012 + R() * 0.01, new THREE.Color(0.4, 0.22, 0.12), 2);
        break;
      case 'sling': // a little dust off the pouch
        puff(2, 1.5, 0.03, 0.2, [0.55, 0.5, 0.42], 0.18, 0.35);
        break;
      case 'nailer': // exhaust out of the cap (upwards), a pinch of grit at the nose
        for (let i = 0; i < 3; i++) fx.alpha.spawn({ x, y: y + 0.03, z, vx: (R() - 0.5) * 0.6, vy: 1 + R() * 0.8, vz: (R() - 0.5) * 0.6, max: 0.35, size: 0.03 * k, grow: 0.35 * k, r: 0.85, g: 0.86, b: 0.9, a: 0.3, drag: 4 });
        if (R() < 0.4) sparks(1, 3, [1, 0.7, 0.4], 0.5, 0.012, 0.15);
        break;
      case 'coconut': // husk fibres and a ring of dust shaken off the bell
        for (let i = 0; i < 6; i++) fx.alpha.spawn({ x, y, z, vx: dx * 3 + (R() - 0.5) * 2, vy: dy * 3 + R(), vz: dz * 3 + (R() - 0.5) * 2, max: 0.9, size: 0.018 * k, r: 0.36, g: 0.24, b: 0.13, a: 0.9, grav: 5, drag: 2, spin: 6 });
        puff(5, 2.5, 0.07, 0.8, [0.55, 0.5, 0.42], 0.25, 0.8, 3);
        break;
      case 'pipecannon': // a slab of black-powder smoke, the flame and burning grains
        flame(0.55, [1.8, 0.85, 0.3]);
        puff(14, 6, 0.14, 1.5, [0.72, 0.7, 0.68], 0.42, 2.2, 1.4, 0.35);
        sparks(14, 9, [1.8, 0.8, 0.25], 0.7, 0.018, 0.8);
        break;
      case 'bottlerocket': // the motor lights in the tube: a spray of sparks backwards and forwards
        sparks(12, 5, [2, 1.2, 0.4], 1.4, 0.018, 0.4);
        puff(4, 1.2, 0.05, 0.6, [0.62, 0.6, 0.58], 0.3, 1.1);
        break;
      case 'dartgun': // cold air, barely there
        puff(2, 2, 0.02, 0.3, [0.86, 0.88, 0.92], 0.18, 0.25, 5);
        break;
      case 'shock': { // a crackle between the electrodes and blue sparks
        const ax = -dz, az = dx;
        fx.arc([x + ax * 0.02, y, z + az * 0.02, x + dx * 0.05 - ax * 0.02, y + dy * 0.05, z + dz * 0.05 - az * 0.02], [0.5, 0.8, 1.8], 0.08);
        sparks(5, 3, [0.5, 0.75, 1.6], 1.2, 0.012, 0.25);
        break;
      }
      case 'harpoon': // the bands throw a mist off the rubber
        puff(2, 1, 0.03, 0.2, [0.6, 0.6, 0.6], 0.15, 0.3);
        break;
      case 'paint': // CO2 burst, cold and white, a hint of the capsule's colour
        puff(3, 2.5, 0.025, 0.35, [0.9, 0.92, 0.95], 0.25, 0.3, 5);
        break;
      case 'doublebarrel': // short barrels: a big flame, heavy smoke, burning wads
        flame(0.6, [1.8, 0.95, 0.4]);
        puff(9, 4, 0.1, 1.1, [0.6, 0.6, 0.6], 0.32, 1.4, 2);
        sparks(6, 7, [1.8, 0.7, 0.2], 0.5, 0.022, 0.6);
        break;
      case 'scraprevolver': { // the flame, smoke, and the gap's sideways jet of sparks
        flame(0.35, [1.7, 1, 0.45]);
        puff(4, 2, 0.06, 0.6, [0.62, 0.62, 0.62], 0.25, 0.8);
        const bx = x - dx * 0.12, by = y - dy * 0.12, bz = z - dz * 0.12;
        for (const s of [-1, 1]) for (let i = 0; i < 3; i++) fx.add.spawn({ x: bx, y: by, z: bz, vx: -dz * s * (3 + R() * 2), vy: R() * 1.5, vz: dx * s * (3 + R() * 2), max: 0.15, size: 0.012, r: 2, g: 1.2, b: 0.5, grav: 6, stretch: 1, drag: 2 });
        break;
      }
    }
  }

  // ------------------------------------------------------------------------------------------- hitscan rounds
  /** Hitscan scrap guns: nails / darts stay where they struck, the shocker's charge jumps along the shot. */
  hitscan(id: string, ox: number, oy: number, oz: number, ends: number[]) {
    for (let k = 0; k + 3 < ends.length; k += 4) {
      const x = ends[k], y = ends[k + 1], z = ends[k + 2], kind = ends[k + 3];
      const dx = x - ox, dy = y - oy, dz = z - oz, L = Math.hypot(dx, dy, dz) || 1;
      const ux = dx / L, uy = dy / L, uz = dz / L;
      if (id === 'shock') {
        // a jagged arc from the gun to whatever it reached (short range: it fizzles in the air)
        const pts: number[] = [ox, oy, oz];
        const seg = Math.max(2, Math.min(6, Math.round(L / 1.5)));
        for (let i = 1; i <= seg; i++) { const t = i / seg, j = i === seg ? 0 : 0.18; pts.push(ox + dx * t + (Math.random() - 0.5) * j, oy + dy * t + (Math.random() - 0.5) * j, oz + dz * t + (Math.random() - 0.5) * j); }
        this.fx.arc(pts, [0.45, 0.75, 1.7], 0.1);
        continue;
      }
      if (kind !== 0) continue; // a creature or the open air: nothing left in a wall
      if (id === 'nailer') this.nails.add(x, y, z, ux, uy, uz, 0.02, 25);
      else if (id === 'dartgun') {
        const r = Math.random() * 6;
        this.darts.add(x, y, z, ux, uy, uz, 0.025, 18, r);
        this.dartFins.add(x, y, z, ux, uy, uz, 0.025, 18, r);
      }
    }
  }

  // ------------------------------------------------------------------------------------------- projectile impacts
  /** A kinetic scrap projectile struck something (hit 0 wall / 1 creature / 2 floor). */
  impact(k: number, x: number, y: number, z: number, nx: number, ny: number, nz: number, hit: number, v: number, dx: number, dy: number, dz: number) {
    const fx = this.fx, R = Math.random, kind = PROJ_KINDS[k];
    const dust = (n: number, col: number[], size = 0.06, a = 0.35) => {
      for (let i = 0; i < n; i++) fx.alpha.spawn({ x: x + nx * 0.04, y: y + ny * 0.04, z: z + nz * 0.04, vx: nx * 1.2 + (R() - 0.5), vy: ny * 1.2 + R() * 0.5, vz: nz * 1.2 + (R() - 0.5), max: 0.6 + R() * 0.5, size, grow: 0.6, r: col[0], g: col[1], b: col[2], a, drag: 3, spin: (R() - 0.5) * 2 });
    };
    switch (kind) {
      case 'junk':
        if (hit !== 1) { fx.sparks(x, y, z, 3, [1, 0.7, 0.35], 4); dust(2, [0.5, 0.48, 0.45]); }
        break;
      case 'stone':
        dust(hit === 1 ? 1 : 3, [0.55, 0.53, 0.5], 0.05);
        if (hit !== 1) for (let i = 0; i < 3; i++) fx.debris.spawn(x, y, z, nx * 2 + (R() - 0.5) * 2, 1 + R() * 2, nz * 2 + (R() - 0.5) * 2, 0.006 + R() * 0.006, new THREE.Color(0.5, 0.48, 0.45), 3);
        break;
      case 'coconut':
        dust(4, [0.5, 0.45, 0.38], 0.09, 0.3);
        for (let i = 0; i < 8; i++) fx.alpha.spawn({ x, y, z, vx: nx * 2 + (R() - 0.5) * 3, vy: 1 + R() * 2, vz: nz * 2 + (R() - 0.5) * 3, max: 1, size: 0.016, r: 0.36, g: 0.24, b: 0.13, a: 0.9, grav: 7, drag: 1.5, spin: 8, collide: true });
        if (hit === 1) for (let i = 0; i < 6; i++) fx.alpha.spawn({ x, y, z, vx: (R() - 0.5) * 2.5, vy: 1 + R() * 2, vz: (R() - 0.5) * 2.5, max: 0.6, size: 0.02, grow: 0.05, r: 0.95, g: 0.94, b: 0.88, a: 0.85, grav: 9, collide: true }); // milk
        break;
      case 'harpoon':
        dust(hit === 1 ? 1 : 4, [0.55, 0.52, 0.48], 0.07);
        if (hit === 0) { fx.sparks(x, y, z, 6, [1, 0.75, 0.4], 5); const L = Math.hypot(dx, dy, dz) || 1; this.spears.add(x - nx * 0.06, y - ny * 0.06, z - nz * 0.06, dx / L, dy / L, dz / L, 0.12, 12, 0); }
        break;
      case 'paint': {
        const c = new THREE.Color(PAINT_COLORS[v & 3]);
        for (let i = 0; i < 9; i++) fx.alpha.spawn({ x, y, z, vx: nx * 2 + (R() - 0.5) * 2.5, vy: ny * 2 + R() * 1.5, vz: nz * 2 + (R() - 0.5) * 2.5, max: 0.5, size: 0.025, grow: 0.08, r: c.r, g: c.g, b: c.b, a: 0.95, grav: 9, collide: true });
        if (hit !== 1) this.splat(x, y, z, nx, ny, nz, 0.35 + R() * 0.25, c);
        break;
      }
    }
  }

  private splat(x: number, y: number, z: number, nx: number, ny: number, nz: number, size: number, c: THREE.Color) {
    const i = this.paintNext; this.paintNext = (this.paintNext + 1) % this.paint.count;
    const n = new THREE.Vector3(nx, ny, nz).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.random() * 6.28));
    this.paint.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z).addScaledVector(n, 0.014), q, new THREE.Vector3(size, size, size)));
    this.paint.setColorAt(i, c);
    this.paint.instanceMatrix.needsUpdate = true;
    if (this.paint.instanceColor) this.paint.instanceColor.needsUpdate = true;
  }

  /** The stun gun took hold of a creature. */
  zap(x: number, y: number, z: number) {
    this.fx.sparks(x, y, z, 8, [0.5, 0.75, 1.6], 5);
    const pts: number[] = [x, y, z];
    for (let i = 0; i < 3; i++) pts.push(x + (Math.random() - 0.5) * 0.7, y + (Math.random() - 0.4) * 0.8, z + (Math.random() - 0.5) * 0.7);
    this.fx.arc(pts, [0.45, 0.7, 1.6], 0.12);
  }

  /** The bottle rocket's burst: coloured stars, crackling glitter, a little smoke and a scorch. */
  fireworks(x: number, y: number, z: number, r: number) {
    const fx = this.fx, R = Math.random;
    const cols = [[2.2, 0.5, 0.4], [0.5, 1.6, 2.2], [2.2, 1.8, 0.5], [1.4, 0.6, 2.2]];
    const base = Math.floor(R() * cols.length);
    for (let i = 0; i < 34; i++) {
      const c = cols[(base + (i % 2)) % cols.length];
      const a = R() * Math.PI * 2, e = (R() - 0.3) * Math.PI * 0.8, sp = (3 + R() * 4) * Math.min(1.4, r / 2.5);
      fx.add.spawn({ x, y, z, vx: Math.cos(a) * Math.cos(e) * sp, vy: Math.sin(e) * sp + 1, vz: Math.sin(a) * Math.cos(e) * sp, max: 0.5 + R() * 0.5, size: 0.04, r: c[0], g: c[1], b: c[2], grav: 4, drag: 2.2, stretch: 1 });
    }
    // glitter: tiny white sparks that blink out a moment later
    for (let i = 0; i < 18; i++) fx.add.spawn({ x: x + (R() - 0.5) * r, y: y + R() * r * 0.6, z: z + (R() - 0.5) * r, vy: -0.4, max: 0.2 + R() * 0.6, size: 0.025, r: 2.4, g: 2.3, b: 2, grav: 1 });
    fx.add.spawn({ x, y, z, max: 0.08, size: 0.9, r: 2, g: 1.6, b: 1.1 });
    for (let i = 0; i < 6; i++) fx.alpha.spawn({ x: x + (R() - 0.5) * 0.4, y: y + R() * 0.3, z: z + (R() - 0.5) * 0.4, vx: (R() - 0.5) * 1.5, vy: 0.5 + R(), vz: (R() - 0.5) * 1.5, max: 1.6, size: 0.25, grow: 0.9, r: 0.5, g: 0.48, b: 0.46, a: 0.4, drag: 1.5 });
    fx.scorch.add(new THREE.Vector3(x, this.world.floorAt(x, z), z), new THREE.Vector3(0, 1, 0), r * 0.4);
  }

  // ------------------------------------------------------------------------------------------- paint clouds
  /** The snapshot's paint clouds: [id, x, y, z, radius, ttl, colour, kind] (kind 0 only). */
  syncClouds(list: number[][] | undefined) {
    for (const c of this.clouds.values()) c.seen = false;
    for (const [id, x, y, z, r, ttl, col, kind] of list ?? []) {
      if (kind) continue; // gas clouds and acid puddles are the experimental line's (labFx)
      let c = this.clouds.get(id);
      // pigment dust, not light: the sprites are unlit, so the colour is kept dim enough to read as matter in the dark
      if (!c) { c = { x, y, z, r, ttl, c: new THREE.Color(PAINT_COLORS[col & 3]).multiplyScalar(0.55), seen: true }; this.clouds.set(id, c); this.onCloud?.(x, y, z); this.burst(c); }
      c.x = x; c.y = y; c.z = z; c.r = r; c.ttl = ttl; c.seen = true;
    }
    for (const [id, c] of this.clouds) if (!c.seen) this.clouds.delete(id);
  }
  private burst(c: { x: number; y: number; z: number; r: number; c: THREE.Color }) {
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * Math.PI * 2;
      this.fx.alpha.spawn({ x: c.x, y: c.y, z: c.z, vx: Math.cos(a) * c.r * 1.6, vy: (Math.random() - 0.3) * c.r, vz: Math.sin(a) * c.r * 1.6, max: 1.4, size: c.r * 0.35, grow: c.r * 0.5, r: c.c.r, g: c.c.g, b: c.c.b, a: 0.45, drag: 2.5, spin: (Math.random() - 0.5) });
    }
  }

  update(dt: number) {
    this.nails.update(dt); this.darts.update(dt); this.dartFins.update(dt); this.spears.update(dt);
    // the clouds keep billowing: a few big soft puffs each, thinning as they run out
    for (const c of this.clouds.values()) {
      const rate = (2 + c.r * 1.5) * Math.min(1, c.ttl / 1.5); // ~13 live puffs a cloud: overdraw stays cheap on weak GPUs
      if (Math.random() < dt * rate) {
        const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * c.r * 0.75;
        this.fx.alpha.spawn({ x: c.x + Math.cos(a) * d, y: c.y + (Math.random() - 0.5) * c.r * 0.6, z: c.z + Math.sin(a) * d, vx: (Math.random() - 0.5) * 0.3, vy: 0.05, vz: (Math.random() - 0.5) * 0.3, max: 2.2, size: c.r * 0.6, grow: c.r * 0.4, r: c.c.r, g: c.c.g, b: c.c.b, a: 0.32, drag: 1, spin: (Math.random() - 0.5) * 0.4 });
      }
    }
  }
}
