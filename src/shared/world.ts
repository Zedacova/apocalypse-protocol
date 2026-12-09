import { CELL } from './constants';
import { CELL_DOOR, CELL_ENTRY, CELL_SECRET, CELL_SOLID, edgeHeight, type MapData, type PropDef } from './mapgen';

export const HIT_WALL = 0, HIT_FLOOR = 1, HIT_CEIL = 2, HIT_PROP = 3, HIT_DOOR = 4, HIT_SECRET = 5, HIT_NONE = -1;

export interface RayHit {
  t: number;
  x: number; y: number; z: number;
  nx: number; ny: number; nz: number;
  kind: number;
  id: number; // prop / door / secret id
}

export interface Body { x: number; y: number; z: number }

/**
 * Dynamic world state shared by server simulation and client prediction:
 * door / secret-wall state, solid prop lookup, collision and ray casting against the grid.
 */
/**
 * A floor edge with a drop deeper than this behind it (a gallery over a sunken floor, a raised
 * platform) has a railing: the renderer draws it and collide() stops bodies at it.
 */
export const RAIL_DROP = 0.5;

export class World {
  readonly map: MapData;
  readonly W: number;
  readonly H: number;
  readonly blocked: Uint8Array; // movement-blocking cells
  readonly doorOpen: Uint8Array;
  readonly secretOpen: Uint8Array;
  readonly propsByCell: PropDef[][];
  readonly propAlive: Uint8Array;
  version = 0; // bumps when topology changes (nav invalidation)

  constructor(map: MapData) {
    this.map = map;
    this.W = map.w;
    this.H = map.h;
    const N = map.cells.length;
    this.blocked = new Uint8Array(N);
    for (let i = 0; i < N; i++) {
      const c = map.cells[i];
      this.blocked[i] = c === CELL_SOLID || c === CELL_DOOR || c === CELL_SECRET || c === CELL_ENTRY ? 1 : 0;
    }
    this.doorOpen = new Uint8Array(map.doors.length);
    this.secretOpen = new Uint8Array(map.secrets.length);
    this.propsByCell = Array.from({ length: N }, () => []);
    this.propAlive = new Uint8Array(map.props.length).fill(1);
    for (const p of map.props) if (p.solid) this.propsByCell[p.cell].push(p);
  }

  cellAt(x: number, z: number): number {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    if (cx < 0 || cz < 0 || cx >= this.W || cz >= this.H) return -1;
    return cz * this.W + cx;
  }

  openDoor(id: number) {
    if (this.doorOpen[id]) return;
    this.doorOpen[id] = 1;
    for (const c of this.map.doors[id].cells) this.blocked[c] = 0;
    this.version++;
  }

  breakSecret(id: number) {
    if (this.secretOpen[id]) return;
    this.secretOpen[id] = 1;
    this.blocked[this.map.secrets[id].cell] = 0;
    this.version++;
  }

  destroyProp(id: number) {
    if (!this.propAlive[id]) return;
    this.propAlive[id] = 0;
    const p = this.map.props[id];
    const list = this.propsByCell[p.cell];
    const k = list.indexOf(p);
    if (k >= 0) list.splice(k, 1);
  }

  /** Continuous floor height (stairs are ramps). */
  floorAt(x: number, z: number): number {
    const c = this.cellAt(x, z);
    if (c < 0) return 0;
    const m = this.map;
    const sd = m.stairDir[c];
    if (sd < 0) return m.floorH[c];
    const fx = x / CELL - Math.floor(x / CELL), fz = z / CELL - Math.floor(z / CELL);
    const t = sd === 0 ? fx : sd === 1 ? fz : sd === 2 ? 1 - fx : 1 - fz;
    return m.stairH0[c] + (m.stairH1[c] - m.stairH0[c]) * t;
  }

  /** Ground height under a body, including the tops of props it stands on. */
  groundAt(x: number, z: number, footY: number, radius: number, step = 0.6): number {
    let g = this.floorAt(x, z);
    const c = this.cellAt(x, z);
    if (c < 0) return g;
    const cx = c % this.W, cz = (c / this.W) | 0;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const nx = cx + dx, nz = cz + dz;
      if (nx < 0 || nz < 0 || nx >= this.W || nz >= this.H) continue;
      for (const p of this.propsByCell[nz * this.W + nx]) {
        const top = p.y + p.h;
        if (top > footY + step) continue;
        const r = radius * 0.7;
        if (x + r > p.x - p.hx && x - r < p.x + p.hx && z + r > p.z - p.hz && z - r < p.z + p.hz) g = Math.max(g, top);
      }
    }
    return g;
  }

  ceilAt(x: number, z: number): number {
    const c = this.cellAt(x, z);
    if (c < 0) return 0;
    return this.map.ceilH[c];
  }

  /**
   * Pushes a vertical cylinder out of walls, raised floors and solid props.
   * Returns true if it collided with anything.
   */
  collide(b: Body, radius: number, height: number, step = 0.55): boolean {
    let hit = false;
    for (let iter = 0; iter < 3; iter++) {
      const c = this.cellAt(b.x, b.z);
      if (c < 0) { b.x = Math.max(0.5, Math.min(b.x, this.W * CELL - 0.5)); b.z = Math.max(0.5, Math.min(b.z, this.H * CELL - 0.5)); return true; }
      const cx = c % this.W, cz = (c / this.W) | 0;
      let moved = false;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        const nx = cx + dx, nz = cz + dz;
        if (nx < 0 || nz < 0 || nx >= this.W || nz >= this.H) continue;
        const n = nz * this.W + nx;
        let solid = false;
        if (dx !== 0 || dz !== 0) {
          if (this.blocked[n]) solid = true;
          else {
            const m = this.map;
            const eh = dx !== 0 && dz !== 0 ? Math.max(m.floorH[n], m.stairH1[n]) : edgeHeight(m, n, -dx, -dz);
            if (eh > b.y + step) solid = true;
            // railing at the edge of a drop, for a body standing on the upper side
            else if (m.stairDir[c] < 0 && m.stairDir[n] < 0 && m.floorH[n] < m.floorH[c] - RAIL_DROP && b.y > m.floorH[n] + RAIL_DROP) solid = true;
          }
        } else if (this.blocked[n]) solid = true;
        if (solid) {
          if (this.pushOut(b, radius, nx * CELL, nz * CELL, nx * CELL + CELL, nz * CELL + CELL)) moved = hit = true;
        }
        for (const p of this.propsByCell[n]) {
          if (p.y + p.h <= b.y + step || p.y >= b.y + height) continue;
          if (this.pushOut(b, radius, p.x - p.hx, p.z - p.hz, p.x + p.hx, p.z + p.hz)) moved = hit = true;
        }
      }
      if (!moved) break;
    }
    return hit;
  }

  private pushOut(b: Body, r: number, x0: number, z0: number, x1: number, z1: number): boolean {
    const px = Math.max(x0, Math.min(b.x, x1));
    const pz = Math.max(z0, Math.min(b.z, z1));
    let dx = b.x - px, dz = b.z - pz;
    const d2 = dx * dx + dz * dz;
    if (d2 >= r * r) return false;
    if (d2 > 1e-8) {
      const d = Math.sqrt(d2);
      const k = (r - d) / d;
      b.x += dx * k;
      b.z += dz * k;
      return true;
    }
    // center inside box: push along the shallowest axis
    const l = b.x - x0, rr = x1 - b.x, t = b.z - z0, bb = z1 - b.z;
    const m = Math.min(l, rr, t, bb);
    if (m === l) b.x = x0 - r; else if (m === rr) b.x = x1 + r; else if (m === t) b.z = z0 - r; else b.z = z1 + r;
    dx = dz = 0;
    return true;
  }

  /** Grid DDA ray cast against walls, floors, ceilings, doors and solid props. */
  raycast(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, maxDist: number, out?: RayHit): RayHit {
    const hit: RayHit = out ?? { t: maxDist, x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, kind: HIT_NONE, id: -1 };
    hit.t = maxDist; hit.kind = HIT_NONE; hit.id = -1; hit.nx = hit.ny = hit.nz = 0;
    const W = this.W, m = this.map;
    let cx = Math.floor(ox / CELL), cz = Math.floor(oz / CELL);
    const stepX = dx > 0 ? 1 : -1, stepZ = dz > 0 ? 1 : -1;
    const tDeltaX = dx !== 0 ? Math.abs(CELL / dx) : Infinity;
    const tDeltaZ = dz !== 0 ? Math.abs(CELL / dz) : Infinity;
    let tMaxX = dx !== 0 ? ((dx > 0 ? (cx + 1) * CELL - ox : ox - cx * CELL) / Math.abs(dx)) : Infinity;
    let tMaxZ = dz !== 0 ? ((dz > 0 ? (cz + 1) * CELL - oz : oz - cz * CELL) / Math.abs(dz)) : Infinity;
    let tEnter = 0;
    let lastAxis = -1; // 0 x, 1 z
    for (let guard = 0; guard < 400; guard++) {
      if (cx < 0 || cz < 0 || cx >= W || cz >= this.H) break;
      const c = cz * W + cx;
      const tExit = Math.min(tMaxX, tMaxZ, maxDist);
      // entry passages stop bodies, not bullets: zombies at the planks can be shot through the gaps
      if (this.blocked[c] && m.cells[c] !== CELL_ENTRY) {
        const t = m.cells[c];
        hit.kind = t === CELL_DOOR ? HIT_DOOR : t === CELL_SECRET ? HIT_SECRET : HIT_WALL;
        hit.id = t === CELL_DOOR ? m.doorAt[c] : t === CELL_SECRET ? m.secrets.findIndex((s) => s.cell === c) : -1;
        return this.finish(hit, ox, oy, oz, dx, dy, dz, tEnter, lastAxis === 0 ? -stepX : 0, 0, lastAxis === 1 ? -stepZ : 0);
      }
      // floor / raised-side
      const fh = m.stairDir[c] >= 0 ? (m.stairH0[c] + m.stairH1[c]) / 2 : m.floorH[c];
      const yEnter = oy + dy * tEnter;
      if (yEnter < fh - 0.001 && tEnter > 0) {
        hit.kind = HIT_WALL;
        return this.finish(hit, ox, oy, oz, dx, dy, dz, tEnter, lastAxis === 0 ? -stepX : 0, 0, lastAxis === 1 ? -stepZ : 0);
      }
      let best = tExit, bestKind = HIT_NONE, bestId = -1, bnx = 0, bny = 0, bnz = 0;
      if (dy < 0) {
        const tf = (fh - oy) / dy;
        if (tf >= tEnter && tf < best) { best = tf; bestKind = HIT_FLOOR; bny = 1; }
      }
      const ch = m.ceilH[c];
      if (ch > 0 && dy > 0) {
        const tc = (ch - oy) / dy;
        if (tc >= tEnter && tc < best) { best = tc; bestKind = HIT_CEIL; bny = -1; bnx = 0; bnz = 0; }
      }
      // props (check neighbours too since props can overhang slightly)
      for (const p of this.propsByCell[c]) {
        const r = slab(ox, oy, oz, dx, dy, dz, p.x - p.hx, p.y, p.z - p.hz, p.x + p.hx, p.y + p.h, p.z + p.hz);
        if (r && r[0] < best && r[0] >= 0) { best = r[0]; bestKind = HIT_PROP; bestId = p.id; bnx = r[1]; bny = r[2]; bnz = r[3]; }
      }
      if (bestKind !== HIT_NONE && best <= maxDist) {
        hit.kind = bestKind; hit.id = bestId;
        return this.finish(hit, ox, oy, oz, dx, dy, dz, best, bnx, bny, bnz);
      }
      if (tExit >= maxDist) break;
      if (tMaxX < tMaxZ) { cx += stepX; tEnter = tMaxX; tMaxX += tDeltaX; lastAxis = 0; }
      else { cz += stepZ; tEnter = tMaxZ; tMaxZ += tDeltaZ; lastAxis = 1; }
    }
    hit.t = maxDist;
    hit.x = ox + dx * maxDist; hit.y = oy + dy * maxDist; hit.z = oz + dz * maxDist;
    return hit;
  }

  private finish(hit: RayHit, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, t: number, nx: number, ny: number, nz: number): RayHit {
    hit.t = t;
    hit.x = ox + dx * t; hit.y = oy + dy * t; hit.z = oz + dz * t;
    hit.nx = nx; hit.ny = ny; hit.nz = nz;
    return hit;
  }

  lineOfSight(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const d = Math.hypot(dx, dy, dz);
    if (d < 1e-4) return true;
    const h = this.raycast(ax, ay, az, dx / d, dy / d, dz / d, d);
    return h.kind === HIT_NONE;
  }
}

/** Ray vs AABB slab test: returns [t, nx, ny, nz] or null. */
export function slab(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number,
  x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): [number, number, number, number] | null {
  let tmin = -Infinity, tmax = Infinity, nx = 0, ny = 0, nz = 0;
  const axes: [number, number, number, number, number][] = [[ox, dx, x0, x1, 0], [oy, dy, y0, y1, 1], [oz, dz, z0, z1, 2]];
  for (const [o, d, a, b, ax] of axes) {
    if (Math.abs(d) < 1e-9) {
      if (o < a || o > b) return null;
      continue;
    }
    let t1 = (a - o) / d, t2 = (b - o) / d;
    let n = -1;
    if (t1 > t2) { const t = t1; t1 = t2; t2 = t; n = 1; }
    if (t1 > tmin) { tmin = t1; nx = ny = nz = 0; if (ax === 0) nx = n; else if (ax === 1) ny = n; else nz = n; }
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return null;
  }
  if (tmax < 0) return null;
  return [Math.max(0, tmin), nx, ny, nz];
}
