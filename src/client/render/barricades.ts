import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BARRICADE } from '../../shared/balance';
import { ENTRY_HALF_W, ENTRY_H, type EntryDef, type MapData } from '../../shared/mapgen';
import type { Effects } from './effects';
import type { Materials } from './materials';

/**
 * Boarded entries: a support frame nailed into each opening and six weathered planks across it.
 *
 * Every plank of every entry is one instance of a single InstancedMesh (nails too), so the whole map's
 * barricades cost two draw calls. The state comes from the server (planks left and the health of the one
 * in front); this class only animates the changes: a plank torn off flies into the passage or is left
 * hanging from one nail, a cracked plank sags and shakes, a rebuilt plank swings into place and gets
 * nailed. Matrices are only rewritten for entries that are moving.
 */

const N = BARRICADE.boards;
/** plank modes */
const REST = 0, FLY = 1, DANGLE = 2, GONE = 3, PLACE = 4;
const POST_LAT = ENTRY_HALF_W - 0.07;

interface Plank {
  lat: number; y: number; z: number; tilt: number; len: number; tint: number;
  mode: number; t: number;
  /** side of the nail it hangs from when dangling (-1 left, 1 right) */
  hang: number;
}

interface EntryView {
  def: EntryDef;
  base: THREE.Matrix4;
  planks: Plank[];
  /** build order: planks present are order[0..count) */
  order: number[];
  count: number;
  /** health fraction of the front plank (1 = sound, lower = cracked) */
  crack: number;
  shake: number;
  moving: boolean;
  rnd: () => number;
}

function seeded(seed: number) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export class Barricades {
  readonly group = new THREE.Group();
  private planks: THREE.InstancedMesh;
  private nails: THREE.InstancedMesh;
  private views: EntryView[] = [];
  private m4 = new THREE.Matrix4();
  private m4b = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private v = new THREE.Vector3();
  private s = new THREE.Vector3();
  private col = new THREE.Color();
  private zero = new THREE.Matrix4().makeScale(0, 0, 0);
  private dirty = false;
  private first = true;

  constructor(private map: MapData, M: Materials, private fx: Effects) {
    const count = Math.max(1, map.entries.length * N);
    const plankGeo = new THREE.BoxGeometry(1, 1, 1);
    this.planks = new THREE.InstancedMesh(plankGeo, M.board, count);
    this.planks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.planks.castShadow = true;
    this.planks.receiveShadow = true;
    this.planks.frustumCulled = false;
    this.nails = new THREE.InstancedMesh(new THREE.BoxGeometry(0.028, 0.028, 0.03), M.darkMetal, Math.max(1, count * 2));
    this.nails.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.nails.frustumCulled = false;
    this.group.add(this.planks, this.nails);

    const frame: THREE.BufferGeometry[] = [];
    map.entries.forEach((en, i) => {
      const fh = map.floorH[en.cell];
      const base = new THREE.Matrix4().compose(new THREE.Vector3(en.x, fh, en.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(en.nx, en.nz)), new THREE.Vector3(1, 1, 1));
      const rnd = seeded(i * 977 + map.seed);
      // a window (Escola) is boarded from its sill up; a passage from the floor
      const y0 = en.sill ?? 0;
      const span = ENTRY_H - y0;
      // support: two posts against the jambs and a header, set just inside the opening
      for (const side of [-1, 1]) {
        const post = new THREE.BoxGeometry(0.1, span - 0.05, 0.075);
        post.translate(side * POST_LAT, y0 + (span - 0.05) / 2, -0.045);
        frame.push(post.applyMatrix4(base));
        // a short brace at the foot of each post
        const foot = new THREE.BoxGeometry(0.22, 0.09, 0.12);
        foot.translate(side * (POST_LAT - 0.04), y0 + 0.045, -0.06);
        frame.push(foot.applyMatrix4(base));
      }
      const head = new THREE.BoxGeometry(ENTRY_HALF_W * 2, 0.11, 0.08);
      head.translate(0, ENTRY_H - 0.07, -0.045);
      frame.push(head.applyMatrix4(base));
      // six planks: four across at small angles, two nailed diagonally on top
      const planks: Plank[] = [];
      for (let k = 0; k < N; k++) {
        const diag = k === 1 || k === 4;
        const y = en.sill ? y0 + 0.13 + k * ((span - 0.26) / (N - 1)) + (rnd() - 0.5) * 0.03 : 0.43 + k * 0.285 + (rnd() - 0.5) * 0.05;
        const tilt = diag ? (k === 1 ? 1 : -1) * (0.26 + rnd() * 0.1) * (rnd() < 0.5 ? 1 : -1) : (rnd() - 0.5) * 0.18;
        planks.push({
          lat: (rnd() - 0.5) * 0.1, y, z: diag ? 0.1 : 0.045 + (k % 2) * 0.022, tilt,
          len: diag ? 1.78 + rnd() * 0.08 : 1.6 + rnd() * 0.16, tint: 0.72 + rnd() * 0.38, mode: REST, t: 0,
          hang: rnd() < 0.5 ? -1 : 1,
        });
      }
      // order the planks go up in (and come off in reverse): a mixed order, the same on every client
      const order = [0, 1, 2, 3, 4, 5];
      for (let a = order.length - 1; a > 0; a--) { const b = Math.floor(rnd() * (a + 1)); [order[a], order[b]] = [order[b], order[a]]; }
      this.views.push({ def: en, base, planks, order, count: N, crack: 1, shake: 0, moving: true, rnd });
    });
    if (frame.length) {
      const g = mergeGeometries(frame.map((f) => f.toNonIndexed()));
      const mesh = new THREE.Mesh(g, M.boardFrame);
      mesh.castShadow = true; mesh.receiveShadow = true;
      this.group.add(mesh);
    }
    for (let i = 0; i < this.views.length; i++) this.write(i);
    this.flush();
  }

  /** Server state: `bar` is the snapshot list of damaged barricades ([id, hp, ...]). */
  sync(bar: number[] | undefined) {
    const hp = new Map<number, number>();
    if (bar) for (let i = 0; i + 1 < bar.length; i += 2) hp.set(bar[i], bar[i + 1]);
    for (let i = 0; i < this.views.length; i++) {
      const v = this.views[i];
      const h = hp.get(i) ?? N * BARRICADE.boardHp;
      const count = Math.max(0, Math.min(N, Math.ceil(h / BARRICADE.boardHp - 1e-6)));
      const crack = count > 0 ? Math.min(1, (h - (count - 1) * BARRICADE.boardHp) / BARRICADE.boardHp) : 1;
      if (Math.abs(crack - v.crack) > 1e-3) { v.crack = crack; v.moving = true; }
      if (count === v.count) continue;
      if (this.first) {
        // joining a match in progress: no animation, just the current state
        for (let k = 0; k < N; k++) v.planks[v.order[k]].mode = k < count ? REST : GONE;
      } else if (count < v.count) {
        for (let k = count; k < v.count; k++) this.tear(v, v.planks[v.order[k]]);
      } else {
        for (let k = v.count; k < count; k++) { const p = v.planks[v.order[k]]; p.mode = PLACE; p.t = 0; }
      }
      v.count = count;
      v.moving = true;
    }
    this.first = false;
  }

  /** A swing landed on barricade `id` (the planks jolt; splinters fly when one came off). */
  hit(id: number, torn: boolean) {
    const v = this.views[id];
    if (!v) return;
    v.shake = torn ? 0.35 : 0.25;
    v.moving = true;
    const en = v.def;
    const y = 0.5 + v.rnd() * 1.4;
    this.fx.woodBurst(en.x + en.nx * 0.08, this.map.floorH[en.cell] + y, en.z + en.nz * 0.08, en.nx, en.nz, torn ? 14 : 5, torn);
  }

  /** A plank was nailed on barricade `id`: a puff of dust and wood chips where it landed. */
  fixed(id: number) {
    const v = this.views[id];
    if (!v) return;
    const en = v.def;
    const p = v.planks[v.order[Math.max(0, v.count - 1)]];
    this.fx.woodBurst(en.x + en.nx * 0.1, this.map.floorH[en.cell] + p.y, en.z + en.nz * 0.1, en.nx, en.nz, 3, false);
  }

  /** World position of the planks (for sounds). */
  center(id: number): { x: number; y: number; z: number } | null {
    const en = this.map.entries[id];
    return en ? { x: en.x + en.nx * 0.1, y: this.map.floorH[en.cell] + 1.1, z: en.z + en.nz * 0.1 } : null;
  }

  /** Planks currently up on barricade `id` (as displayed). */
  planksUp(id: number) { return this.views[id]?.count ?? N; }

  private tear(v: EntryView, p: Plank) {
    p.t = 0;
    // upper planks are sometimes left hanging from one nail; the rest are pulled into the passage
    p.mode = p.y > 1.2 && v.rnd() < 0.55 ? DANGLE : FLY;
    p.hang = v.rnd() < 0.5 ? -1 : 1;
  }

  update(dt: number) {
    for (let i = 0; i < this.views.length; i++) {
      const v = this.views[i];
      if (!v.moving) continue;
      let busy = v.shake > 0;
      v.shake = Math.max(0, v.shake - dt);
      for (const p of v.planks) {
        if (p.mode === FLY || p.mode === PLACE || p.mode === DANGLE) {
          p.t += dt;
          if (p.mode === FLY && p.t >= 0.75) p.mode = GONE;
          else if (p.mode === PLACE && p.t >= 0.32) p.mode = REST;
          else if (p.mode === DANGLE && p.t >= 1.2) p.t = 1.2;
          if (p.mode === FLY || p.mode === PLACE || (p.mode === DANGLE && p.t < 1.2)) busy = true;
        }
      }
      this.write(i);
      if (!busy) v.moving = false;
    }
    this.flush();
  }

  private flush() {
    if (!this.dirty) return;
    this.planks.instanceMatrix.needsUpdate = true;
    this.nails.instanceMatrix.needsUpdate = true;
    if (this.planks.instanceColor) this.planks.instanceColor.needsUpdate = true;
    this.dirty = false;
  }

  /** Rewrites the instances of entry `i`. */
  private write(i: number) {
    const v = this.views[i];
    const front = v.count > 0 ? v.order[v.count - 1] : -1;
    for (let k = 0; k < N; k++) {
      const p = v.planks[k];
      const idx = i * N + k;
      if (p.mode === GONE) {
        this.planks.setMatrixAt(idx, this.zero);
        this.nails.setMatrixAt(idx * 2, this.zero);
        this.nails.setMatrixAt(idx * 2 + 1, this.zero);
        continue;
      }
      let lat = p.lat, y = p.y, z = p.z, rot = p.tilt, spin = 0, nailsOn = 2;
      const crack = k === front && p.mode === REST ? 1 - v.crack : 0;
      if (crack > 0) {
        // a cracked plank sags on one side and is pushed towards the room
        rot += crack * 0.16 * p.hang;
        y -= crack * 0.05;
        z += crack * 0.05;
      }
      if (v.shake > 0 && p.mode === REST) {
        const a = v.shake * 0.05;
        lat += Math.sin(v.shake * 90 + k) * a;
        y += Math.cos(v.shake * 70 + k * 2) * a * 0.5;
        z += Math.sin(v.shake * 60 + k) * a;
      }
      let px = 0, py = 0; // rotation pivot (board local, before scaling)
      if (p.mode === FLY) {
        // yanked into the passage: up, back and spinning, then dropped
        const t = p.t / 0.75;
        z -= 0.2 + t * 1.15;
        y += Math.sin(Math.min(1, t * 1.4) * Math.PI) * 0.25 - t * t * (p.y - 0.12);
        y = Math.max(0.05, y);
        spin = t * 2.4 * p.hang;
        rot += t * 1.3 * p.hang;
        nailsOn = 0;
      } else if (p.mode === DANGLE) {
        // hangs from one nail, swinging down and settling
        const t = Math.min(1, p.t / 0.5);
        const settle = p.t > 0.5 ? Math.sin((p.t - 0.5) * 14) * Math.exp(-(p.t - 0.5) * 5) * 0.12 : 0;
        px = p.hang * POST_LAT;
        rot = p.tilt + p.hang * (0.95 * (1 - (1 - t) * (1 - t)) + settle);
        nailsOn = 1;
      } else if (p.mode === PLACE) {
        // swung in from the room side and slapped against the posts
        const t = Math.min(1, p.t / 0.32);
        const e = 1 - Math.pow(1 - t, 3);
        z += (1 - e) * 0.75;
        y -= (1 - e) * 0.35;
        rot += (1 - e) * 0.5 * p.hang;
        z -= t > 0.85 ? Math.sin((t - 0.85) / 0.15 * Math.PI) * 0.02 : 0;
        nailsOn = t > 0.95 ? 2 : 0;
      }
      // local = T(lat, y, z) * T(pivot) * R(z: rot, y: spin) * T(-pivot) * S
      this.q.setFromEuler(this.e.set(0, spin, rot));
      const c = Math.cos(rot), sn = Math.sin(rot);
      // keep the pivot point fixed: offset = pivot - R * pivot
      const ox = px - (px * c - py * sn), oy = py - (px * sn + py * c);
      this.v.set(lat + ox, y + oy, z);
      this.s.set(p.len, 0.185, 0.045);
      this.m4.compose(this.v, this.q, this.s);
      this.m4b.multiplyMatrices(v.base, this.m4);
      this.planks.setMatrixAt(idx, this.m4b);
      const shade = p.tint * (crack > 0 ? 1 - crack * 0.3 : 1) * (p.mode === DANGLE || p.mode === FLY ? 0.85 : 1);
      this.planks.setColorAt(idx, this.col.setRGB(shade, shade * 0.97, shade * 0.93));
      // nails where the plank crosses the posts
      for (let n = 0; n < 2; n++) {
        const side = n === 0 ? -1 : 1;
        const on = nailsOn === 2 || (nailsOn === 1 && side === p.hang);
        if (!on) { this.nails.setMatrixAt(idx * 2 + n, this.zero); continue; }
        const nx = side * POST_LAT;
        const wx = lat + ox + nx * c, wy = y + oy + nx * sn;
        this.m4.compose(this.v.set(wx, wy, z + 0.03), this.q.identity(), this.s.set(1, 1, 1));
        this.m4b.multiplyMatrices(v.base, this.m4);
        this.nails.setMatrixAt(idx * 2 + n, this.m4b);
      }
    }
    this.dirty = true;
  }
}
