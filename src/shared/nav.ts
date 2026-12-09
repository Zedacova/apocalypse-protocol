import { CELL } from './constants';
import { edgeHeight } from './mapgen';
import type { World } from './world';

const N8: [number, number, number][] = [
  [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
  [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2],
];

/** Min-heap keyed by float priorities, storing cell indices. */
class Heap {
  private idx: Int32Array;
  private pri: Float32Array;
  size = 0;
  constructor(cap: number) {
    this.idx = new Int32Array(cap);
    this.pri = new Float32Array(cap);
  }
  push(i: number, p: number) {
    if (this.size >= this.idx.length) {
      const ni = new Int32Array(this.idx.length * 2); ni.set(this.idx); this.idx = ni;
      const np = new Float32Array(this.pri.length * 2); np.set(this.pri); this.pri = np;
    }
    let k = this.size++;
    while (k > 0) {
      const parent = (k - 1) >> 1;
      if (this.pri[parent] <= p) break;
      this.idx[k] = this.idx[parent]; this.pri[k] = this.pri[parent];
      k = parent;
    }
    this.idx[k] = i; this.pri[k] = p;
  }
  pop(): number {
    const top = this.idx[0];
    const li = this.idx[--this.size], lp = this.pri[this.size];
    let k = 0;
    for (;;) {
      let c = 2 * k + 1;
      if (c >= this.size) break;
      if (c + 1 < this.size && this.pri[c + 1] < this.pri[c]) c++;
      if (this.pri[c] >= lp) break;
      this.idx[k] = this.idx[c]; this.pri[k] = this.pri[c];
      k = c;
    }
    this.idx[k] = li; this.pri[k] = lp;
    return top;
  }
  topPri(): number { return this.pri[0]; }
}

function heightOk(world: World, a: number, b: number, dx: number, dz: number): boolean {
  return Math.abs(edgeHeight(world.map, a, dx, dz) - edgeHeight(world.map, b, -dx, -dz)) <= 0.6;
}

/** Can a walker step from cell a to neighbour b (orthogonal move dx,dz)? */
export function canStep(world: World, a: number, b: number, dx: number, dz: number): boolean {
  if (world.blocked[b] || world.map.navBlock[b]) return false;
  return Math.abs(edgeHeight(world.map, a, dx, dz) - edgeHeight(world.map, b, -dx, -dz)) <= 0.6;
}

/**
 * Dijkstra flow field toward a goal cell. Every enemy hunting a given player reads the same field,
 * which keeps hordes cheap: O(cells) per player per refresh instead of A* per enemy.
 */
export class FlowField {
  readonly dist: Float32Array;
  private heap: Heap;
  goal = -1;
  version = -1;
  constructor(private world: World) {
    this.dist = new Float32Array(world.W * world.H);
    this.heap = new Heap(1024);
  }

  compute(goal: number) {
    const w = this.world, W = w.W, H = w.H;
    const dist = this.dist;
    dist.fill(Infinity);
    this.goal = goal;
    this.version = w.version;
    if (goal < 0) return;
    // hot loop: typed arrays read directly, and the stair geometry looked up only on stair cells
    // (same rules as canStep / heightOk; the expanded maps make this run over far more cells)
    const m = w.map, blocked = w.blocked, navBlock = m.navBlock, stairDir = m.stairDir, floorH = m.floorH;
    const eh = (c: number, dx: number, dz: number) => (stairDir[c] < 0 ? floorH[c] : edgeHeight(m, c, dx, dz));
    const free = (c: number) => !blocked[c] && !navBlock[c];
    const heap = this.heap;
    heap.size = 0;
    dist[goal] = 0;
    heap.push(goal, 0);
    while (heap.size) {
      const d0 = heap.topPri();
      const c = heap.pop();
      if (d0 > dist[c]) continue;
      const cx = c % W, cz = (c / W) | 0;
      for (const [dx, dz, cost] of N8) {
        const nx = cx + dx, nz = cz + dz;
        if (nx < 0 || nz < 0 || nx >= W || nz >= H) continue;
        const n = nz * W + nx;
        if (!free(n)) continue;
        if (dx !== 0 && dz !== 0) {
          // diagonal: both orthogonal cells must be walkable (no corner cutting)
          const a = cz * W + nx, b = nz * W + cx;
          if (!free(a) || Math.abs(eh(n, 0, -dz) - eh(a, 0, dz)) > 0.6) continue;
          if (!free(b) || Math.abs(eh(n, -dx, 0) - eh(b, dx, 0)) > 0.6) continue;
          if (Math.abs(eh(a, -dx, 0) - eh(c, dx, 0)) > 0.6 || Math.abs(eh(b, 0, -dz) - eh(c, 0, dz)) > 0.6) continue;
        } else if (Math.abs(eh(n, -dx, -dz) - eh(c, dx, dz)) > 0.6) {
          continue;
        }
        const nd = d0 + cost;
        if (nd < dist[n]) {
          dist[n] = nd;
          heap.push(n, nd);
        }
      }
    }
  }

  /**
   * World-space waypoint (next cell center) to move toward from (x,z), or null if unreachable. Only
   * a neighbour the walker can actually step to counts (the rules compute() spreads the field by):
   * at the foot of a gallery's wall the cell above has the smaller distance, but the way to it is
   * round by the stairs.
   */
  next(x: number, z: number): [number, number] | null {
    const w = this.world, W = w.W;
    const c = w.cellAt(x, z);
    if (c < 0) return null;
    const m = w.map, blocked = w.blocked, navBlock = m.navBlock, stairDir = m.stairDir, floorH = m.floorH;
    const eh = (q: number, dx: number, dz: number) => (stairDir[q] < 0 ? floorH[q] : edgeHeight(m, q, dx, dz));
    const free = (q: number) => !blocked[q] && !navBlock[q];
    const cx = c % W, cz = (c / W) | 0;
    let best = this.dist[c], bn = -1;
    for (const [dx, dz, cost] of N8) {
      const nx = cx + dx, nz = cz + dz;
      if (nx < 0 || nz < 0 || nx >= W || nz >= w.H) continue;
      const n = nz * W + nx;
      const v = this.dist[n] + (cost - 1) * 0.01;
      if (!(v < best)) continue;
      if (dx !== 0 && dz !== 0) {
        const a = cz * W + nx, b = nz * W + cx;
        if (!free(a) || Math.abs(eh(n, 0, -dz) - eh(a, 0, dz)) > 0.6) continue;
        if (!free(b) || Math.abs(eh(n, -dx, 0) - eh(b, dx, 0)) > 0.6) continue;
        if (Math.abs(eh(a, -dx, 0) - eh(c, dx, 0)) > 0.6 || Math.abs(eh(b, 0, -dz) - eh(c, 0, dz)) > 0.6) continue;
      } else if (Math.abs(eh(n, -dx, -dz) - eh(c, dx, dz)) > 0.6) continue;
      best = v; bn = n;
    }
    if (bn < 0) {
      if (!isFinite(this.dist[c])) return null;
      return [(cx + 0.5) * CELL, (cz + 0.5) * CELL];
    }
    return [((bn % W) + 0.5) * CELL, (((bn / W) | 0) + 0.5) * CELL];
  }

  at(x: number, z: number): number {
    const c = this.world.cellAt(x, z);
    return c < 0 ? Infinity : this.dist[c];
  }
}
