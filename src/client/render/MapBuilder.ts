import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CELL } from '../../shared/constants';
import { RAIL_DROP } from '../../shared/world';
import { buildStructure } from './structure';
import { CELL_ENTRY, CELL_SOLID, ENTRY_DEPTH, ENTRY_H, ENTRY_HALF_W, type EntryDef, type MapData, type Room, type Theme } from '../../shared/mapgen';
import { WINDOW_SILL_OUT } from '../../shared/sim/barricades';
import type { MatKey, Materials } from './materials';
import { gfxProfile } from './gfx';

const DIRS: [number, number][] = [[1, 0], [0, 1], [-1, 0], [0, -1]];
export const YARD_WALL = 7.5;

class Acc {
  pos: number[] = [];
  nor: number[] = [];
  uv: number[] = [];
  col: number[] = [];
  idx: number[] = [];
  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, c: number) {
    this.pos.push(x, y, z); this.nor.push(nx, ny, nz); this.uv.push(u, v); this.col.push(c, c, c);
    return this.pos.length / 3 - 1;
  }
  tri(a: number, b: number, c: number) { this.idx.push(a, b, c); }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}

/** Escola map: the floor material of each campus surface (shared/school.ts GROUND). */
const GROUND_MAT: MatKey[] = [
  'floor_concrete', 'floor_grass', 'floor_road', 'floor_paving', 'floor_road', 'floor_grass', 'floor_grass', 'floor_rubber', 'floor_sand',
  'floor_gym', 'floor_lab', 'floor_vinyl', 'floor_terrazzo', 'floor_carpet', 'floor_concrete', 'floor_wood',
];

function themeMats(theme: Theme, type: Room['type'], kind?: string): { wall: MatKey; floor: MatKey; ceil: MatKey; scale: number; pit?: MatKey; pitScale?: number } {
  switch (theme) {
    case 'school': {
      const wall: MatKey = kind === 'gym' || kind === 'storage' ? 'wall_block'
        : kind === 'restroom' || kind === 'kitchen' || kind === 'lockers' || kind === 'infirmary' ? 'wall_tile'
          : kind === 'lobby' || kind === 'auditorium' || kind === 'hall' ? 'wall_school_red' : 'wall_school';
      return { wall, floor: 'floor_vinyl', ceil: 'ceil', scale: 4 };
    }
    case 'campus': return { wall: 'wall_facade', floor: 'floor_grass', ceil: 'ceil', scale: 4 };
    case 'grand': return { wall: 'wall_ornate', floor: 'floor_marble', ceil: 'ceil_coffer', scale: 6, pit: 'wall_ornate', pitScale: 6 };
    case 'hospital': return { wall: 'wall_hospital', floor: 'floor_vinyl', ceil: 'ceil', scale: 6, pit: 'wall_tile', pitScale: 3 };
    case 'industrial': return { wall: 'wall_corrugated', floor: 'floor_concrete', ceil: 'ceil_metal', scale: 4 };
    case 'ruin': return { wall: 'wall_scorched', floor: 'floor_scorched', ceil: 'ceil', scale: 3.6 };
    case 'underground': return { wall: 'wall_tile', floor: 'floor_quarry', ceil: 'ceil', scale: 3 };
    case 'lab': return { wall: 'wall_lab', floor: 'floor_lab', ceil: 'ceil', scale: 2 };
    case 'garage': return { wall: 'wall_brick', floor: 'floor_concrete', ceil: 'ceil_metal', scale: 3 };
    case 'yard': return { wall: 'wall_concrete', floor: 'floor_dirt', ceil: 'ceil', scale: 3.6 };
    case 'tunnel': return { wall: 'wall_metal', floor: 'floor_asphalt', ceil: 'ceil_metal', scale: 3 };
    case 'depot': return { wall: 'wall_depot', floor: 'floor_concrete', ceil: 'ceil_metal', scale: 3.6 };
    default:
      return { wall: 'wall_concrete', floor: type === 'garage' ? 'floor_concrete' : 'floor_terrazzo', ceil: 'ceil', scale: 3.6 };
  }
}

export interface LightFixture {
  index: number;
  x: number; y: number; z: number;
  color: THREE.Color;
  intensity: number;
  flicker: number;
  room: number;
  kind: string;
  /** height of the lamp over the floor under it: lamps high over a sunken floor light further */
  reach: number;
}

export interface BuiltMap {
  group: THREE.Group;
  fixtures: LightFixture[];
  fixtureMesh: THREE.InstancedMesh;
  coneMesh: THREE.InstancedMesh | null;
  roomFog: { color: THREE.Color; density: number }[];
}

export function buildMap(map: MapData, mats: Materials, quality: number): BuiltMap {
  const W = map.w;
  const accs = new Map<MatKey, Acc>();
  const acc = (k: MatKey) => {
    let a = accs.get(k);
    if (!a) accs.set(k, (a = new Acc()));
    return a;
  };
  const roomOf = (c: number) => (map.room[c] >= 0 ? map.rooms[map.room[c]] : map.rooms[0]);
  const solid = (x: number, z: number) => x < 0 || z < 0 || x >= W || z >= map.h || map.cells[z * W + x] === CELL_SOLID;
  // a hole in a roof (the ruins) shows the broken slab edge round it, not a yard wall
  const wallTop = (c: number) => {
    if (map.ceilH[c] > 0) return map.ceilH[c];
    const r = map.room[c] >= 0 ? map.rooms[map.room[c]] : null;
    return r && r.ceil > 0 ? r.ceil + 0.7 : YARD_WALL;
  };
  const isStair = (c: number) => map.stairDir[c] >= 0;

  /** vertical wall quad on cell edge: (ex,ez) edge center, normal (nx,nz), height y0..y1 */
  const wallQuad = (a: Acc, ex: number, ez: number, nx: number, nz: number, y0: number, y1: number, scale: number, ao = true) => {
    const rx = nz, rz = -nx; // right vector (up x n)
    const h = CELL / 2;
    const x0 = ex - rx * h, z0 = ez - rz * h, x1 = ex + rx * h, z1 = ez + rz * h;
    const u0 = (x0 * rx + z0 * rz) / scale, u1 = (x1 * rx + z1 * rz) / scale;
    const tall = y1 - y0 > 1.6 && ao;
    const ys = tall ? [y0, y0 + 0.55, y1 - 0.7, y1] : [y0, y1];
    const cs = tall ? [0.42, 0.95, 1, 0.62] : [ao ? 0.6 : 1, 1];
    let prev: [number, number] | null = null;
    for (let k = 0; k < ys.length; k++) {
      const l = a.vert(x0, ys[k], z0, nx, 0, nz, u0, ys[k] / scale, cs[k]);
      const r = a.vert(x1, ys[k], z1, nx, 0, nz, u1, ys[k] / scale, cs[k]);
      if (prev) { a.tri(prev[0], prev[1], r); a.tri(prev[0], r, l); }
      prev = [l, r];
    }
  };

  const occl = (x: number, z: number, h: number) => {
    if (solid(x, z)) return true;
    const c = z * W + x;
    return map.floorH[c] > h + 0.3;
  };

  /** horizontal quad for a cell (floor or ceiling) with 2x2 subdivision + corner AO */
  const flatQuad = (a: Acc, cx: number, cz: number, y: number, up: boolean, scale: number, aoH: number) => {
    const ao = (gx: number, gz: number) => {
      // gx,gz in {0,1,2} half-cell grid within the cell
      if (gx === 1 && gz === 1) return 1;
      const dx = gx - 1, dz = gz - 1;
      if (dx === 0 || dz === 0) return occl(cx + dx, cz + dz, aoH) ? 0.62 : 1;
      const n = (occl(cx + dx, cz, aoH) ? 1 : 0) + (occl(cx, cz + dz, aoH) ? 1 : 0) + (occl(cx + dx, cz + dz, aoH) ? 1 : 0);
      return [1, 0.74, 0.55, 0.45][n];
    };
    // nothing around to darken (the middle of a large room): one plain quad, same shading, 2 triangles
    // instead of 8 (keeps the expanded maps' far larger floors and ceilings cheap)
    let open = true;
    for (let dz = -1; dz <= 1 && open; dz++) for (let dx = -1; dx <= 1 && open; dx++) if ((dx || dz) && occl(cx + dx, cz + dz, aoH)) open = false;
    if (open) {
      const sh = up ? 1 : 0.9, ny = up ? 1 : -1;
      const c4 = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([gx, gz]) => {
        const x = (cx + gx) * CELL, z = (cz + gz) * CELL;
        return a.vert(x, y, z, 0, ny, 0, x / scale, z / scale, sh);
      });
      if (up) { a.tri(c4[0], c4[2], c4[1]); a.tri(c4[0], c4[3], c4[2]); } else { a.tri(c4[0], c4[1], c4[2]); a.tri(c4[0], c4[2], c4[3]); }
      return;
    }
    const ids: number[] = [];
    for (let gz = 0; gz <= 2; gz++) for (let gx = 0; gx <= 2; gx++) {
      const x = (cx + gx / 2) * CELL, z = (cz + gz / 2) * CELL;
      ids.push(a.vert(x, y, z, 0, up ? 1 : -1, 0, x / scale, z / scale, ao(gx, gz) * (up ? 1 : 0.9)));
    }
    for (let gz = 0; gz < 2; gz++) for (let gx = 0; gx < 2; gx++) {
      const i0 = ids[gz * 3 + gx], i1 = ids[gz * 3 + gx + 1], i2 = ids[(gz + 1) * 3 + gx + 1], i3 = ids[(gz + 1) * 3 + gx];
      if (up) { a.tri(i0, i2, i1); a.tri(i0, i3, i2); } else { a.tri(i0, i1, i2); a.tri(i0, i2, i3); }
    }
  };

  const school = map.school;
  const boxGeoms: THREE.BufferGeometry[] = [];
  for (let cz = 0; cz < map.h; cz++) for (let cx = 0; cx < W; cx++) {
    const c = cz * W + cx;
    if (map.cells[c] === CELL_SOLID || map.cells[c] === CELL_ENTRY) continue;
    const room = roomOf(c);
    const tm = themeMats(room.theme, room.type, room.kind);
    const fh = map.floorH[c];
    const floorMat: MatKey = school ? GROUND_MAT[school.ground[c]] ?? tm.floor : tm.floor;
    // floor
    if (!isStair(c)) flatQuad(acc(floorMat), cx, cz, fh, true, floorMat === 'floor_dirt' || school ? 4 : 2, fh);
    else {
      // steps
      const d = map.stairDir[c];
      const [ax, az] = DIRS[d];
      // steps stand on the lowest floor next to them (a stair down into a sunken floor starts below 0)
      let base = Math.min(0, map.stairH0[c], map.stairH1[c]);
      for (const [qx, qz] of DIRS) {
        const n = (cz + qz) * W + cx + qx;
        if (map.cells[n] !== CELL_SOLID && !isStair(n)) base = Math.min(base, map.floorH[n]);
      }
      for (let k = 0; k < 4; k++) {
        const h = map.stairH0[c] + ((map.stairH1[c] - map.stairH0[c]) * (k + 1)) / 4;
        const along0 = k * 0.5, along1 = (k + 1) * 0.5;
        // position along dir within the cell (from entry edge)
        const mid = (along0 + along1) / 2;
        const ccx = (cx + 0.5) * CELL + ax * (mid - CELL / 2), ccz = (cz + 0.5) * CELL + az * (mid - CELL / 2);
        const sx = ax !== 0 ? 0.5 : CELL, sz = az !== 0 ? 0.5 : CELL;
        const g = new THREE.BoxGeometry(sx, h - base, sz);
        g.translate(ccx, (h + base) / 2, ccz);
        boxGeoms.push(g);
      }
    }
    // ceiling
    if (map.ceilH[c] > 0) flatQuad(acc(tm.ceil), cx, cz, map.ceilH[c], false, 2, 99);
    // walls / lintels / raised sides
    for (let d = 0; d < 4; d++) {
      const [dx, dz] = DIRS[d];
      const nx = cx + dx, nz = cz + dz;
      const ex = (cx + 0.5) * CELL + dx * CELL / 2, ez = (cz + 0.5) * CELL + dz * CELL / 2;
      if (school) {
        // the campus: fences and hedges are built on their own (schoolDecor); a block seen from outside is its brick
        // façade up to the roof, also over its doors and windows
        const n = nz * W + nx;
        const inBounds = nx >= 0 && nz >= 0 && nx < W && nz < map.h;
        if (!inBounds || (school.fence[n] && school.building[n] < 0)) continue;
        if (map.ceilH[c] === 0 && room.ceil === 0) {
          const base = map.cells[n] === CELL_SOLID ? 0 : map.ceilH[n];
          if (school.roof[n] > base) wallQuad(acc('wall_facade'), ex, ez, -dx, -dz, base, school.roof[n], 4);
          continue;
        }
      }
      if (solid(nx, nz)) {
        wallQuad(acc(tm.wall), ex, ez, -dx, -dz, isStair(c) ? 0 : fh, wallTop(c), tm.scale);
        continue;
      }
      const n = nz * W + nx;
      // a door or window through a block's outer wall: its outside face is the façade's business
      if (school && map.ceilH[n] === 0 && map.rooms[map.room[n]]?.ceil === 0) continue;
      const topC = wallTop(c), topN = wallTop(n);
      if (topN < topC - 0.01) wallQuad(acc(tm.wall), ex, ez, -dx, -dz, topN, topC, tm.scale, false);
      if (!isStair(c) && !isStair(n) && map.floorH[n] > fh + 0.01) {
        // face of the higher neighbour, seen from this cell
        const nr = roomOf(n);
        const nm = themeMats(nr.theme, nr.type);
        wallQuad(acc(nm.pit ?? nm.wall), ex, ez, -dx, -dz, fh, map.floorH[n], nm.pitScale ?? 3.6, false);
      }
    }
  }

  // zombie entry passages: jambs narrowing the opening, then a short corridor fading into black
  const backs: THREE.BufferGeometry[] = [];
  const windowBays: EntryDef[] = [];
  {
    const quad = (a: Acc, p: number[][], n: number[], uv: number[][], col: number[]) => {
      const ids = p.map((q, i) => a.vert(q[0], q[1], q[2], n[0], n[1], n[2], uv[i][0], uv[i][1], col[i]));
      // wind the triangles to face the normal
      const ux = p[1][0] - p[0][0], uy = p[1][1] - p[0][1], uz = p[1][2] - p[0][2];
      const vx = p[2][0] - p[0][0], vy = p[2][1] - p[0][1], vz = p[2][2] - p[0][2];
      const face = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2];
      if (face >= 0) { a.tri(ids[0], ids[1], ids[2]); a.tri(ids[0], ids[2], ids[3]); }
      else { a.tri(ids[0], ids[2], ids[1]); a.tri(ids[0], ids[3], ids[2]); }
    };
    const HW = ENTRY_HALF_W, D = ENTRY_DEPTH, H = ENTRY_H;
    const fade = (d: number) => 0.62 * Math.pow(1 - d / D, 1.6) + 0.035;
    for (const en of map.entries) {
      const room = map.rooms[en.room];
      const tm = themeMats(room.theme, room.type, room.kind);
      const fh = map.floorH[en.cell];
      const rx = en.nz, rz = -en.nx; // lateral axis
      const P = (lat: number, y: number, d: number) => [en.x + rx * lat - en.nx * d, fh + y, en.z + rz * lat - en.nz * d];
      const wuv = (q: number[]) => [(q[0] * rx + q[2] * rz) / tm.scale, q[1] / tm.scale];
      if (en.sill) {
        // a window through the outer wall (Escola): inner sill, a bay as deep as the wall open to the campus, a low outer
        // sill; the zombies step into the bay from outside, tear the boards off the inner face and climb over the sill
        const S = en.sill, SO = WINDOW_SILL_OUT, D2 = CELL;
        const fa = acc('wall_facade'), rv = acc('floor_concrete');
        const face = (a: Acc, l0: number, l1: number, y0: number, y1: number, d: number, out: boolean, uvs = tm.scale) => {
          const pts = [P(l0, y0, d), P(l1, y0, d), P(l1, y1, d), P(l0, y1, d)];
          quad(a, pts, out ? [-en.nx, 0, -en.nz] : [en.nx, 0, en.nz], pts.map((q) => [(q[0] * rx + q[2] * rz) / uvs, q[1] / uvs]), [0.6, 0.6, 1, 1]);
        };
        // inner face: jambs, and the wall under the sill
        for (const [l0, l1] of [[-CELL / 2, -HW], [HW, CELL / 2]]) face(acc(tm.wall), l0, l1, 0, H, 0, false);
        face(acc(tm.wall), -HW, HW, 0, S, 0, false);
        // outer face: jambs and the low wall under the outer sill
        for (const [l0, l1] of [[-CELL / 2, -HW], [HW, CELL / 2]]) face(fa, l0, l1, 0, H, D2, true, 4);
        face(fa, -HW, HW, 0, SO, D2, true, 4);
        // the reveals and the head of the bay (bare concrete), its floor
        for (const side of [-1, 1]) {
          const pts = [P(side * HW, 0, 0), P(side * HW, 0, D2), P(side * HW, H, D2), P(side * HW, H, 0)];
          quad(rv, pts, [-side * rx, 0, -side * rz], pts.map((q, i) => [(i === 1 || i === 2 ? D2 : 0) / 2, q[1] / 2]), [0.7, 0.55, 0.55, 0.7]);
        }
        const head = [P(-HW, H, 0), P(HW, H, 0), P(HW, H, D2), P(-HW, H, D2)];
        quad(rv, head, [0, -1, 0], head.map((q) => [q[0] / 2, q[2] / 2]), [0.6, 0.6, 0.6, 0.6]);
        const fl = [P(-HW, 0, 0.3), P(HW, 0, 0.3), P(HW, 0, D2 - 0.3), P(-HW, 0, D2 - 0.3)];
        quad(rv, fl, [0, 1, 0], fl.map((q) => [q[0] / 2, q[2] / 2]), [0.5, 0.5, 0.6, 0.6]);
        // sill blocks: tops and the faces turned into the bay
        const sills: [number, number, number][] = [[0, 0.3, S], [D2 - 0.3, D2, SO]];
        for (const [d0, d1, y] of sills) {
          const top = [P(-HW, y, d0), P(HW, y, d0), P(HW, y, d1), P(-HW, y, d1)];
          quad(rv, top, [0, 1, 0], top.map((q) => [q[0] / 2, q[2] / 2]), [0.9, 0.9, 0.9, 0.9]);
          const dIn = d0 === 0 ? d1 : d0;
          const pts = [P(-HW, 0, dIn), P(HW, 0, dIn), P(HW, y, dIn), P(-HW, y, dIn)];
          quad(rv, pts, d0 === 0 ? [-en.nx, 0, -en.nz] : [en.nx, 0, en.nz], pts.map((q) => [(q[0] * rx + q[2] * rz) / 2, q[1] / 2]), [0.5, 0.5, 0.7, 0.7]);
        }
        windowBays.push(en);
        continue;
      }
      // jambs on the wall face
      for (const [l0, l1] of [[-CELL / 2, -HW], [HW, CELL / 2]]) {
        const pts = [P(l0, 0, 0), P(l1, 0, 0), P(l1, H, 0), P(l0, H, 0)];
        quad(acc(tm.wall), pts, [en.nx, 0, en.nz], pts.map(wuv), [0.5, 0.5, 0.95, 0.95]);
      }
      // side walls of the passage
      for (const side of [-1, 1]) {
        const pts = [P(side * HW, 0, 0), P(side * HW, 0, D), P(side * HW, H, D), P(side * HW, H, 0)];
        const uv = pts.map((q, i) => [(i === 1 || i === 2 ? D : 0) / tm.scale, q[1] / tm.scale]);
        quad(acc(tm.wall), pts, [-side * rx, 0, -side * rz], uv, [fade(0) * 0.7, fade(D), fade(D), fade(0)]);
      }
      // floor and ceiling
      {
        const fl = [P(-HW, 0, 0), P(HW, 0, 0), P(HW, 0, D), P(-HW, 0, D)];
        quad(acc(tm.floor), fl, [0, 1, 0], fl.map((q) => [q[0] / 2, q[2] / 2]), [fade(0) * 0.8, fade(0) * 0.8, fade(D), fade(D)]);
        const ce = [P(-HW, H, 0), P(HW, H, 0), P(HW, H, D), P(-HW, H, D)];
        quad(acc(tm.wall), ce, [0, -1, 0], ce.map((q) => [q[0] / tm.scale, q[2] / tm.scale]), [fade(0) * 0.6, fade(0) * 0.6, fade(D), fade(D)]);
      }
      // the dark end
      const back = new THREE.PlaneGeometry(HW * 2, H);
      back.rotateY(Math.atan2(en.nx, en.nz));
      const bp = P(0, H / 2, D);
      back.translate(bp[0], bp[1], bp[2]);
      backs.push(back);
    }
  }

  const group = new THREE.Group();
  group.name = 'map';
  if (backs.length) group.add(new THREE.Mesh(mergeGeometries(backs), mats.black));
  if (windowBays.length) group.add(buildWindowFrames(windowBays, map, mats));
  for (const [k, a] of accs) {
    const mesh = new THREE.Mesh(a.geometry(), mats.world.get(k)!);
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
  }
  if (boxGeoms.length) {
    const g = mergeGeometries(boxGeoms.map((b) => b.toNonIndexed()));
    const stairs = new THREE.Mesh(g, mats.concreteProp);
    stairs.receiveShadow = true; stairs.castShadow = true;
    group.add(stairs);
  }

  // railings on every edge with a drop behind it (World.collide stops bodies at the same edges)
  {
    const byMat = new Map<THREE.Material, THREE.BufferGeometry[]>();
    const put = (m: THREE.Material, g: THREE.BufferGeometry) => { if (!byMat.has(m)) byMat.set(m, []); byMat.get(m)!.push(g.index ? g.toNonIndexed() : g); };
    for (let cz = 0; cz < map.h; cz++) for (let cx = 0; cx < W; cx++) {
      const c = cz * W + cx;
      if (map.cells[c] === CELL_SOLID || isStair(c)) continue;
      const fh = map.floorH[c];
      const theme = roomOf(c).theme;
      for (let d = 0; d < 4; d++) {
        const [dx, dz] = DIRS[d];
        const n = (cz + dz) * W + cx + dx;
        if (map.cells[n] === CELL_SOLID || isStair(n) || map.floorH[n] >= fh - RAIL_DROP) continue;
        const ex = (cx + 0.5) * CELL + dx * (CELL / 2 - 0.1), ez = (cz + 0.5) * CELL + dz * (CELL / 2 - 0.1);
        const bx = (w: number, h: number, t: number, y: number, o = 0) => {
          const g = new THREE.BoxGeometry(dx ? t : w, h, dz ? t : w);
          g.translate(ex + (dz ? o : 0), fh + y, ez + (dx ? o : 0));
          return g;
        };
        if (theme === 'grand') {
          // stone balustrade: plinth, balusters, a brass-capped coping
          put(mats.concreteProp, bx(CELL, 0.16, 0.34, 0.08));
          put(mats.concreteProp, bx(CELL, 0.14, 0.38, 0.93));
          put(mats.brass, bx(CELL, 0.05, 0.12, 1.03));
          for (let k = 0; k < 6; k++) {
            const g = new THREE.CylinderGeometry(0.055, 0.075, 0.7, 6);
            g.translate(ex + (dz ? -0.83 + k * 0.33 : 0), fh + 0.51, ez + (dx ? -0.83 + k * 0.33 : 0));
            put(mats.concreteProp, g);
          }
          continue;
        }
        const m = fh >= 1 ? mats.hazard : theme === 'hospital' ? mats.enamel : mats.darkMetal;
        put(m, bx(CELL, 0.06, 0.06, 1.05));
        put(m, bx(CELL, 0.04, 0.04, 0.55));
        if (fh < 1) put(m, bx(CELL, 0.12, 0.03, 0.06)); // kick plate
        for (const o of [-0.95, 0]) put(m, bx(0.07, 1.05, 0.07, 0.525, o));
      }
    }
    for (const [m, gs] of byMat) group.add(new THREE.Mesh(mergeGeometries(gs), m));
  }

  // pipes along long walls
  {
    const pipes: THREE.BufferGeometry[] = [];
    const count: Partial<Record<Room['type'], number>> = {
      corridor: 2, tunnel: 3, depot: 2, hall: 2, garage: 2, atrium: 2,
      undercroft: 4, morgue: 3, warehouse: 2, ruins: 1, pavilion: 2,
    };
    for (const r of map.rooms) {
      const nPipes = r.theme === 'school' || r.theme === 'campus' ? 0 : count[r.type] ?? 0;
      if (!nPipes) continue;
      const alongX = r.w >= r.h;
      const len = (alongX ? r.w : r.h) * CELL;
      const side = (r.id % 2) ? 0 : 1;
      for (let k = 0; k < nPipes; k++) {
        const rad = 0.09 + 0.05 * ((k + r.id) % 2);
        const g = new THREE.CylinderGeometry(rad, rad, len, 10, 1, true);
        g.rotateZ(Math.PI / 2);
        if (!alongX) g.rotateY(Math.PI / 2);
        // the underground runs its pipes along both walls
        const sd = r.type === 'undercroft' && k >= 2 ? 1 - side : side;
        const kk = r.type === 'undercroft' ? k % 2 : k;
        const y = r.ceil - 0.35 - kk * 0.32;
        const off = 0.25 + kk * 0.05;
        if (alongX) g.translate((r.x + r.w / 2) * CELL, y, sd ? r.y * CELL + off : (r.y + r.h) * CELL - off);
        else g.translate(sd ? r.x * CELL + off : (r.x + r.w) * CELL - off, y, (r.y + r.h / 2) * CELL);
        pipes.push(g);
      }
    }
    if (pipes.length) {
      const m = new THREE.Mesh(mergeGeometries(pipes), mats.rust);
      group.add(m);
    }
  }

  group.add(buildStructure(map, mats));

  // light fixtures (instanced emissive panels)
  const fixtures: LightFixture[] = [];
  const panelGeo = new THREE.BoxGeometry(1.3, 0.05, 0.32);
  const fixtureMesh = new THREE.InstancedMesh(panelGeo, mats.lightPanel, Math.max(1, map.lights.length));
  const housingMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1.42, 0.1, 0.44), mats.darkMetal, Math.max(1, map.lights.length));
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const pp = new THREE.Vector3();
  map.lights.forEach((l, i) => {
    const color = new THREE.Color(l.color);
    const rot = (Math.floor(l.x + l.z) % 2) * Math.PI / 2;
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot);
    if (l.kind === 'tube') s.set(1.4, 1, 0.35); else if (l.kind === 'emergency') s.set(0.35, 2.5, 0.8); else if (l.kind === 'lamp') s.set(0.5, 2, 1.2); else s.set(1, 1, 1);
    pp.set(l.x, l.y - (l.kind === 'emergency' ? 0.06 : 0), l.z);
    m4.compose(pp, q, s);
    fixtureMesh.setMatrixAt(i, m4);
    pp.y += 0.06;
    m4.compose(pp, q, s);
    housingMesh.setMatrixAt(i, m4);
    const under = map.floorH[Math.floor(l.z / CELL) * W + Math.floor(l.x / CELL)] ?? 0;
    const f: LightFixture = { index: i, x: l.x, y: l.y - 0.25, z: l.z, color, intensity: l.intensity, flicker: l.flicker, room: l.room, kind: l.kind, reach: l.y - under };
    fixtures.push(f);
    fixtureMesh.setColorAt(i, color.clone().multiplyScalar(l.intensity > 0 ? 4 : 0.03));
  });
  fixtureMesh.instanceMatrix.needsUpdate = true;
  if (fixtureMesh.instanceColor) fixtureMesh.instanceColor.needsUpdate = true;
  group.add(fixtureMesh, housingMesh);

  // lamps hung below a high ceiling: two thin cables each, one instanced mesh
  {
    const hung = map.lights.filter((l) => {
      const c = Math.floor(l.z / CELL) * W + Math.floor(l.x / CELL);
      return map.ceilH[c] > l.y + 0.6;
    });
    if (hung.length) {
      const cable = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 4, 1, true), mats.darkMetal, hung.length * 2);
      let k = 0;
      for (const l of hung) {
        const top = map.ceilH[Math.floor(l.z / CELL) * W + Math.floor(l.x / CELL)];
        const len = top - l.y;
        const rot = (Math.floor(l.x + l.z) % 2) * Math.PI / 2;
        for (const side of [-0.55, 0.55]) {
          const ox = Math.cos(rot) * side, oz = -Math.sin(rot) * side;
          m4.compose(new THREE.Vector3(l.x + ox, l.y + len / 2 + 0.05, l.z + oz), q.identity(), new THREE.Vector3(1, len, 1));
          cable.setMatrixAt(k++, m4);
        }
      }
      cable.instanceMatrix.needsUpdate = true;
      cable.matrixAutoUpdate = false;
      group.add(cable);
    }
  }

  // volumetric light cones
  // (built at every level: a mode switch in the middle of a match only shows or hides them)
  let coneMesh: THREE.InstancedMesh | null = null;
  {
    const lit = map.lights.filter((l) => l.intensity > 0 && l.kind !== 'lamp');
    const geo = new THREE.CylinderGeometry(0.45, 2.6, 1, 20, 1, true);
    geo.translate(0, -0.5, 0);
    coneMesh = new THREE.InstancedMesh(geo, coneMaterial(), Math.max(1, lit.length));
    lit.forEach((l, i) => {
      const fl = map.floorH[Math.floor(l.z / CELL) * W + Math.floor(l.x / CELL)] ?? 0;
      const h = l.y - fl;
      m4.compose(new THREE.Vector3(l.x, l.y, l.z), new THREE.Quaternion(), new THREE.Vector3(1 + h * 0.06, h, 1 + h * 0.06));
      coneMesh!.setMatrixAt(i, m4);
      coneMesh!.setColorAt(i, new THREE.Color(l.color).multiplyScalar(l.kind === 'emergency' ? 0.11 : 0.055));
    });
    coneMesh.instanceMatrix.needsUpdate = true;
    if (coneMesh.instanceColor) coneMesh.instanceColor.needsUpdate = true;
    coneMesh.frustumCulled = false;
    coneMesh.renderOrder = 10;
    coneMesh.visible = gfxProfile(quality).cones;
    group.add(coneMesh);
  }

  // spawner openings
  // (static: merged into one mesh per material, not a handful of meshes per opening)
  {
    const spawnerGroup = new THREE.Group();
    for (const sp of map.spawners) spawnerGroup.add(buildSpawner(sp.kind, mats, sp.x, sp.z, sp.nx, sp.nz, map.floorH[sp.cell]));
    spawnerGroup.updateMatrixWorld(true);
    const byMat = new Map<THREE.Material, THREE.BufferGeometry[]>();
    spawnerGroup.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld);
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      const m = o.material as THREE.Material;
      if (!byMat.has(m)) byMat.set(m, []);
      byMat.get(m)!.push(g);
    });
    for (const [m, gs] of byMat) {
      const mesh = new THREE.Mesh(mergeGeometries(gs), m);
      mesh.matrixAutoUpdate = false;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
  }

  // per-room fog
  const roomFog = map.rooms.map((r) => {
    switch (r.theme) {
      case 'emergency': return { color: new THREE.Color(0x2a0707), density: 0.05 };
      case 'lab': return { color: new THREE.Color(0x0e1a1a), density: 0.042 };
      case 'garage': return { color: new THREE.Color(0x1a130c), density: 0.045 };
      case 'yard': return { color: new THREE.Color(0x101722), density: 0.06 };
      case 'tunnel': return { color: new THREE.Color(0x14110c), density: 0.055 };
      case 'grand': return { color: new THREE.Color(0x15110d), density: 0.032 };
      case 'industrial': return { color: new THREE.Color(0x12141a), density: 0.036 };
      case 'hospital': return { color: new THREE.Color(0x0f1714), density: 0.045 };
      case 'ruin': return { color: new THREE.Color(0x14131a), density: 0.05 };
      case 'underground': return { color: new THREE.Color(0x0b1210), density: 0.065 };
      // the school: dusty classrooms; the campus far more open (a cold night haze, the floodlit field beyond)
      case 'school': return { color: new THREE.Color(0x10141a), density: r.kind === 'gym' ? 0.03 : 0.04 };
      case 'campus': return { color: new THREE.Color(0x1a2436), density: 0.019 };
      default: return { color: new THREE.Color(0x111821), density: 0.045 };
    }
  });

  return { group, fixtures, fixtureMesh, coneMesh, roomFog };
}

function coneMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { time: { value: 0 } },
    vertexShader: /* glsl */ `
      varying float vY;
      varying vec3 vColor;
      varying float vFres;
      varying float vDepth;
      void main() {
        vY = -position.y;
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(0.05);
        #endif
        vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vec3 wn = normalize(mat3(modelMatrix * instanceMatrix) * normal);
        vec3 vd = normalize(cameraPosition - wp.xyz);
        vFres = abs(dot(wn, vd));
        vec4 mv = viewMatrix * wp;
        vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying float vY;
      varying vec3 vColor;
      varying float vFres;
      varying float vDepth;
      void main() {
        float fall = pow(1.0 - clamp(vY, 0.0, 1.0), 1.6);
        float edge = pow(vFres, 2.2);
        float near = smoothstep(0.6, 3.0, vDepth);
        float far = 1.0 - smoothstep(18.0, 34.0, vDepth);
        gl_FragColor = vec4(vColor * fall * edge * near * far, 1.0);
      }`,
  });
}

function buildSpawner(kind: string, mats: Materials, x: number, z: number, nx: number, nz: number, fh: number): THREE.Object3D {
  const g = new THREE.Group();
  if (kind === 'edge') return g; // a spot on the campus: nothing marks it
  g.position.set(x + nx * 0.01, fh, z + nz * 0.01);
  g.rotation.y = Math.atan2(nx, nz);
  if (kind === 'window') {
    const hole = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.5), mats.black);
    hole.position.set(0, 1.45, 0.005);
    const frameMat = mats.darkMetal;
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 0.14), frameMat); top.position.set(0, 2.25, 0.05);
    const bot = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 0.2), frameMat); bot.position.set(0, 0.65, 0.07);
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.6, 0.14), frameMat); l.position.set(-0.7, 1.45, 0.05);
    const r = l.clone(); r.position.x = 0.7;
    g.add(hole, top, bot, l, r);
    // broken boards
    for (let k = 0; k < 3; k++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(1.5 - k * 0.3, 0.16, 0.04), mats.wood);
      b.position.set((k - 1) * 0.1, 1.0 + k * 0.42, 0.1);
      b.rotation.z = (k % 2 ? 0.25 : -0.18) + k * 0.05;
      g.add(b);
    }
  } else if (kind === 'vent') {
    const hole = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.7), mats.black);
    hole.position.set(0, 0.42, 0.005);
    g.add(hole);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.85, 0.06), mats.metal);
    frame.position.set(0, 0.42, -0.02);
    g.add(frame);
    for (let k = 0; k < 5; k++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.05, 0.05), mats.metal);
      slat.position.set(0, 0.18 + k * 0.12, 0.06);
      slat.rotation.x = 0.6;
      if (k === 2) { slat.rotation.z = 0.5; slat.position.y -= 0.08; }
      g.add(slat);
    }
  } else {
    const mound = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), mats.world.get('floor_dirt')!);
    mound.scale.set(1.1, 0.25, 0.8);
    mound.position.set(0, 0, 0.9);
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.55, 14), mats.black);
    hole.rotation.x = -Math.PI / 2;
    hole.position.set(0, 0.26, 0.9);
    g.add(mound, hole);
  }
  return g;
}

/**
 * The window frames of the Escola map's windows, at the outer face of each bay: an aluminium frame with a mullion and a
 * transom, the panes smashed out, sharp shards left in the frame (transparent glass, catching the lamps).
 */
function buildWindowFrames(ens: EntryDef[], map: MapData, mats: Materials): THREE.Group {
  const g = new THREE.Group();
  const frame: THREE.BufferGeometry[] = [], shards: THREE.BufferGeometry[] = [];
  const HW = ENTRY_HALF_W, H = ENTRY_H;
  let seed = map.seed % 9973;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed % 10000) / 10000; };
  for (const en of ens) {
    const m4 = new THREE.Matrix4().compose(new THREE.Vector3(en.x - en.nx * (CELL - 0.22), map.floorH[en.cell], en.z - en.nz * (CELL - 0.22)),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(en.nx, en.nz)), new THREE.Vector3(1, 1, 1));
    const y0 = WINDOW_SILL_OUT + 0.05, y1 = H - 0.04, yc = (y0 + y1) / 2, h = y1 - y0;
    const bar = (w: number, hh: number, x: number, y: number) => frame.push(new THREE.BoxGeometry(w, hh, 0.07).translate(x, y, 0).applyMatrix4(m4));
    bar(HW * 2, 0.06, 0, y0); bar(HW * 2, 0.06, 0, y1); bar(0.06, h, -HW + 0.03, yc); bar(0.06, h, HW - 0.03, yc);
    // (the mullion and transom went with the glass: the zombies climb through here)
    // shards still stuck in the frame: thin triangles along the edges
    const n = 2 + Math.floor(rnd() * 4);
    for (let k = 0; k < n; k++) {
      const edge = Math.floor(rnd() * 4);
      const t = rnd() * 2 - 1, len = 0.1 + rnd() * 0.18;
      const geo = new THREE.BufferGeometry();
      let a: number[], b: number[], c: number[];
      if (edge < 2) {
        const y = edge === 0 ? y0 + 0.03 : y1 - 0.03, s = edge === 0 ? 1 : -1;
        a = [t * (HW - 0.1) - 0.1, y, 0]; b = [t * (HW - 0.1) + 0.12, y, 0]; c = [t * (HW - 0.1) + (rnd() - 0.5) * 0.2, y + s * len, 0];
      } else {
        const x = edge === 2 ? -HW + 0.06 : HW - 0.06, s = edge === 2 ? 1 : -1, y = yc + t * h * 0.4;
        a = [x, y - 0.1, 0]; b = [x, y + 0.14, 0]; c = [x + s * len, y + (rnd() - 0.5) * 0.2, 0];
      }
      geo.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c], 3));
      geo.computeVertexNormals();
      shards.push(geo.applyMatrix4(m4));
    }
  }
  if (frame.length) {
    const mesh = new THREE.Mesh(mergeGeometries(frame.map((f) => { const q = f.toNonIndexed(); q.deleteAttribute('uv'); return q; })), mats.metal);
    mesh.castShadow = true;
    g.add(mesh);
  }
  if (shards.length) {
    const glass = mats.glass.clone();
    glass.side = THREE.DoubleSide;
    glass.opacity = 0.42;
    g.add(new THREE.Mesh(mergeGeometries(shards), glass));
  }
  return g;
}
