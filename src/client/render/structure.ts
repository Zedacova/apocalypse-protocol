import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CELL } from '../../shared/constants';
import { CELL_SOLID, type MapData, type Room } from '../../shared/mapgen';
import type { Materials } from './materials';

const DIRS: [number, number][] = [[1, 0], [0, 1], [-1, 0], [0, -1]];

/**
 * The architecture of the expanded map's rooms that is not walls and floors: roof trusses and a gantry
 * crane in the warehouses, windows (clerestories, barred ward windows, the great hall's tall arched
 * ones), sealed steel doors in the underground, mouldings on the piers and the broken slab edges and
 * rebar round the holes in a ruined roof. Everything is static, merged into one mesh per material.
 */
export function buildStructure(map: MapData, M: Materials): THREE.Group {
  const W = map.w;
  const out = new THREE.Group();
  out.name = 'structure';
  const parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const put = (m: THREE.Material, g: THREE.BufferGeometry) => {
    if (!parts.has(m)) parts.set(m, []);
    const ng = g.index ? g.toNonIndexed() : g;
    if (!ng.attributes.uv) ng.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(ng.attributes.position.count * 2), 2));
    parts.get(m)!.push(ng);
  };
  const box = (m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0) => {
    const g = new THREE.BoxGeometry(w, h, d);
    if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
    g.translate(x, y, z);
    put(m, g);
  };
  const solid = (x: number, z: number) => x < 0 || z < 0 || x >= W || z >= map.h || map.cells[z * W + x] === CELL_SOLID;

  // cells next to anything on a wall (entries, machines, wall weapons, spawners) get no window or door
  const busy = new Uint8Array(map.cells.length);
  const mark = (c: number) => { for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const q = c + dx + dz * W; if (q >= 0 && q < busy.length) busy[q] = 1; } };
  for (const e of map.entries) mark(e.cell);
  for (const w of map.wallbuys) mark(w.cell);
  for (const p of map.perks) mark(p.cell);
  for (const b of map.boxSpots) mark(b.cell);
  if (map.pap) mark(map.pap.cell);
  for (const s of map.spawners) mark(s.cell);

  /** Floor cells of a room against its outer wall: [cell, x, z, dir to the wall]. */
  const wallFaces = (r: Room) => {
    const f: [number, number, number, number][] = [];
    for (let z = r.y; z < r.y + r.h; z++) for (let x = r.x; x < r.x + r.w; x++) {
      const c = z * W + x;
      if (map.cells[c] === CELL_SOLID) continue;
      for (let d = 0; d < 4; d++) {
        const nx = x + DIRS[d][0], nz = z + DIRS[d][1];
        if (nx >= r.x && nz >= r.y && nx < r.x + r.w && nz < r.y + r.h) continue;
        if (solid(nx, nz)) f.push([c, x, z, d]);
      }
    }
    return f;
  };
  /** A flat element on the wall face of cell (x,z) toward d: centre height y, size w x h, standing off `off`. */
  const onWall = (m: THREE.Material, x: number, z: number, d: number, w: number, h: number, t: number, y: number, off: number, lat = 0) => {
    const [dx, dz] = DIRS[d];
    const cx = (x + 0.5) * CELL + dx * (CELL / 2 - off - t / 2) + (dz ? lat : 0);
    const cz = (z + 0.5) * CELL + dz * (CELL / 2 - off - t / 2) + (dx ? lat : 0);
    box(m, dx ? t : w, h, dz ? t : w, cx, y, cz);
  };
  /** A window on a wall: dark pane, frame, mullions; bars across it when `barred`. */
  const windowAt = (x: number, z: number, d: number, y0: number, y1: number, w: number, barred: boolean, broken = false) => {
    const h = y1 - y0, yc = (y0 + y1) / 2;
    if (!broken) onWall(M.pane, x, z, d, w, h, 0.02, yc, 0.005);
    else onWall(M.black, x, z, d, w, h, 0.02, yc, 0.005);
    const fm = M.darkMetal;
    onWall(fm, x, z, d, w + 0.16, 0.1, 0.12, y1 + 0.03, 0);
    onWall(fm, x, z, d, w + 0.2, 0.12, 0.2, y0 - 0.04, 0); // sill
    onWall(fm, x, z, d, 0.08, h, 0.12, yc, 0, -w / 2 - 0.04);
    onWall(fm, x, z, d, 0.08, h, 0.12, yc, 0, w / 2 + 0.04);
    if (!broken) {
      onWall(fm, x, z, d, 0.05, h, 0.06, yc, 0.02);
      onWall(fm, x, z, d, w, 0.05, 0.06, y0 + h * 0.55, 0.02);
    }
    if (barred) for (let k = 1; k < 6; k++) onWall(M.rust, x, z, d, 0.03, h + 0.1, 0.03, yc, 0.09, -w / 2 + (w * k) / 6);
  };

  for (const r of map.rooms) {
    const faces = r.type === 'start' || r.type === 'secret' ? [] : wallFaces(r);
    const along = r.w >= r.h;
    switch (r.type) {
      case 'warehouse': {
        // roof trusses across the short span every 10 m, purlins along it, a crane runway on both long
        // walls with a gantry bridge parked somewhere along it, its hook block hanging on a chain
        const top = r.ceil;
        const span = (along ? r.h : r.w) * CELL;
        const lenA = (along ? r.w : r.h) * CELL;
        const s0 = (along ? r.y : r.x) * CELL, a0 = (along ? r.x : r.y) * CELL;
        const P = (a: number, s: number, y: number): [number, number, number] => (along ? [a, y, s] : [s, y, a]);
        const beam = (m: THREE.Material, a: number, s: number, y: number, la: number, ls: number, h: number, rot = 0) => {
          const [x, yy, z] = P(a, s, y);
          if (along) box(m, la, h, ls, x, yy, z, 0, rot, 0);
          else box(m, ls, h, la, x, yy, z, 0, 0, rot);
        };
        for (let a = a0 + 5; a < a0 + lenA - 2; a += 10) {
          beam(M.steel, a, s0 + span / 2, top - 0.15, 0.18, span, 0.2);
          beam(M.steel, a, s0 + span / 2, top - 1.45, 0.16, span, 0.16);
          const nDiag = Math.max(4, Math.round(span / 2.2));
          for (let k = 0; k < nDiag; k++) {
            const sa = s0 + (span * k) / nDiag, sb = s0 + (span * (k + 1)) / nDiag;
            const seg = Math.hypot(sb - sa, 1.3);
            const ang = Math.atan2(1.3, sb - sa) * (k % 2 ? 1 : -1);
            // diagonals lean in the span direction
            const g = new THREE.BoxGeometry(0.08, 0.08, seg);
            g.rotateX(ang);
            if (!along) g.rotateY(Math.PI / 2);
            const [x, y, z] = P(a, (sa + sb) / 2, top - 0.8);
            g.translate(x, y, z);
            put(M.steel, g);
          }
        }
        for (let s = s0 + 3; s < s0 + span - 1; s += 4) beam(M.darkMetal, a0 + lenA / 2, s, top - 0.05, lenA, 0.12, 0.1);
        // crane runway and gantry
        const ry = top - 2.4;
        for (const s of [s0 + 0.6, s0 + span - 0.6]) {
          beam(M.steel, a0 + lenA / 2, s, ry, lenA, 0.3, 0.45);
        }
        const ga = a0 + lenA * (0.25 + ((r.id * 37) % 50) / 100);
        beam(M.hazard, ga - 0.35, s0 + span / 2, ry + 0.45, 0.35, span - 1, 0.7);
        beam(M.hazard, ga + 0.35, s0 + span / 2, ry + 0.45, 0.35, span - 1, 0.7);
        const hs = s0 + span * (0.3 + ((r.id * 13) % 40) / 100);
        beam(M.darkMetal, ga, hs, ry + 0.05, 1.2, 1.0, 0.6); // trolley
        const chain = Math.max(1.5, ry - 3.4);
        const [cxp, , czp] = P(ga, hs, 0);
        const ch = new THREE.CylinderGeometry(0.035, 0.035, chain, 4);
        ch.translate(cxp, ry - 0.25 - chain / 2, czp);
        put(M.darkMetal, ch);
        box(M.hazard, 0.5, 0.55, 0.32, cxp, ry - 0.25 - chain - 0.25, czp);
        const hook = new THREE.TorusGeometry(0.2, 0.05, 6, 12, Math.PI * 1.4);
        hook.translate(cxp, ry - 0.25 - chain - 0.72, czp);
        put(M.darkMetal, hook);
        // clerestory: a band of windows high on the long walls
        for (const [c, x, z, d] of faces) {
          void c;
          if ((d === 0 || d === 2) === along) continue; // long walls only
          if ((x + z) % 2) continue;
          windowAt(x, z, d, top - 3.6, top - 1.4, 1.5, false, (x * 7 + z) % 5 === 0);
        }
        break;
      }
      case 'ward':
      case 'pavilion': {
        // barred windows on the outer walls; in the pavilion on the upper floor too
        for (const [c, x, z, d] of faces) {
          if (busy[c] || map.floorH[c] !== 0 || (x + z) % 3) continue;
          windowAt(x, z, d, 1.15, 2.75, 1.2, true, (x * 5 + z * 3) % 7 === 0);
          if (r.type === 'pavilion') windowAt(x, z, d, 5.2, 7.2, 1.2, false);
        }
        break;
      }
      case 'grandhall': {
        // tall round-headed windows high up, every 8 m, and a cornice under the coffered ceiling
        for (const [, x, z, d] of faces) {
          if ((d === 0 || d === 2 ? z : x) % 4 !== 1) continue;
          windowAt(x, z, d, 6.4, 9.6, 1.4, false);
          const arch = new THREE.CircleGeometry(0.7, 14, 0, Math.PI);
          const [dx, dz] = DIRS[d];
          arch.rotateY(Math.atan2(-dx, -dz));
          arch.translate((x + 0.5) * CELL + dx * (CELL / 2 - 0.02), 9.6, (z + 0.5) * CELL + dz * (CELL / 2 - 0.02));
          put(M.pane, arch);
        }
        for (const [, x, z, d] of faces) onWall(M.concreteProp, x, z, d, CELL, 0.45, 0.3, r.ceil - 0.25, 0);
        break;
      }
      case 'ruins': {
        // empty window holes high up, glass long gone
        for (const [c, x, z, d] of faces) {
          void c;
          if ((x + z) % 3) continue;
          windowAt(x, z, d, 3.6, 5.6, 1.4, false, true);
        }
        // broken slab edges round the holes in the roof: hanging chunks and bent rebar
        for (let z = r.y; z < r.y + r.h; z++) for (let x = r.x; x < r.x + r.w; x++) {
          const c = z * W + x;
          if (map.ceilH[c] !== 0 || map.cells[c] === CELL_SOLID) continue;
          for (let d = 0; d < 4; d++) {
            const n = c + DIRS[d][0] + DIRS[d][1] * W;
            if (map.ceilH[n] <= 0 || map.cells[n] === CELL_SOLID) continue;
            const [dx, dz] = DIRS[d];
            const ex = (x + 0.5) * CELL + dx * CELL / 2, ez = (z + 0.5) * CELL + dz * CELL / 2;
            const y = map.ceilH[n];
            const h = (k: number) => ((x * 31 + z * 17 + d * 7 + k * 13) % 10) / 10;
            for (let k = 0; k < 3; k++) {
              const lat = (k - 1) * 0.65;
              const len = 0.4 + h(k) * 1.1;
              const g = new THREE.CylinderGeometry(0.014, 0.014, len, 4);
              g.translate(0, -len / 2, 0);
              g.rotateX((h(k + 3) - 0.5) * 0.9);
              g.rotateZ((h(k + 5) - 0.5) * 0.9);
              g.translate(ex + (dz ? lat : 0) - dx * 0.1, y + 0.1, ez + (dx ? lat : 0) - dz * 0.1);
              put(M.rust, g);
            }
            box(M.concreteProp, dx ? 0.5 : 1.1, 0.35, dz ? 0.5 : 1.1, ex - dx * 0.2 + (dz ? (h(9) - 0.5) : 0), y - 0.1, ez - dz * 0.2 + (dx ? (h(8) - 0.5) : 0), 0, (h(1) - 0.5) * 0.6, (h(2) - 0.5) * 0.6);
          }
        }
        break;
      }
      case 'undercroft':
      case 'morgue': {
        // sealed steel doors with a porthole, to rooms that are no longer there
        for (const [c, x, z, d] of faces) {
          if (busy[c] || (x * 3 + z * 5) % 7) continue;
          onWall(M.darkMetal, x, z, d, 1.5, 2.45, 0.1, 1.22, 0);
          onWall(M.rust, x, z, d, 1.2, 2.2, 0.06, 1.1, 0.08);
          onWall(M.pane, x, z, d, 0.32, 0.32, 0.02, 1.65, 0.14);
          onWall(M.darkMetal, x, z, d, 0.14, 0.05, 0.06, 1.05, 0.14, 0.42); // handle
          onWall(M.hazard, x, z, d, 1.2, 0.12, 0.02, 0.06, 0.12);
        }
        // cable trays and conduit under the low ceiling
        if (r.type === 'undercroft') {
          const alongX = r.w >= r.h;
          const len = (alongX ? r.w : r.h) * CELL;
          const cxm = (r.x + r.w / 2) * CELL, czm = (r.y + r.h / 2) * CELL;
          box(M.darkMetal, alongX ? len : 0.5, 0.06, alongX ? 0.5 : len, cxm, r.ceil - 0.55, czm);
          box(M.rubber, alongX ? len : 0.3, 0.07, alongX ? 0.3 : len, cxm, r.ceil - 0.49, czm);
        }
        break;
      }
    }
  }

  // piers standing free in a room (no solid cell beside them): a base and a capital in the great hall,
  // a plain plinth elsewhere in the expanded map's hospital
  for (let z = 1; z < map.h - 1; z++) for (let x = 1; x < W - 1; x++) {
    const c = z * W + x;
    if (map.cells[c] !== CELL_SOLID) continue;
    if (DIRS.some(([dx, dz]) => solid(x + dx, z + dz))) continue;
    const n = c + 1;
    const room = map.room[n] >= 0 ? map.rooms[map.room[n]] : null;
    if (!room) continue;
    let low = Infinity;
    for (const [dx, dz] of DIRS) low = Math.min(low, map.floorH[(z + dz) * W + x + dx]);
    const cx = (x + 0.5) * CELL, cz = (z + 0.5) * CELL;
    const top = room.ceil > 0 ? room.ceil : 6;
    if (room.theme === 'grand') {
      box(M.concreteProp, 2.5, 0.35, 2.5, cx, low + 0.175, cz);
      box(M.concreteProp, 2.3, 0.3, 2.3, cx, low + 0.5, cz);
      box(M.concreteProp, 2.2, 0.12, 2.2, cx, 1.06, cz); // the gallery's dado line carried round it
      box(M.concreteProp, 2.35, 0.4, 2.35, cx, top - 0.6, cz);
      box(M.concreteProp, 2.6, 0.3, 2.6, cx, top - 0.25, cz);
    } else if (room.theme === 'hospital') {
      box(M.enamel, 2.12, 0.25, 2.12, cx, low + 0.125, cz);
    }
  }

  for (const [m, gs] of parts) {
    const mesh = new THREE.Mesh(mergeGeometries(gs.map((g) => {
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      return g;
    })), m);
    mesh.matrixAutoUpdate = false;
    mesh.receiveShadow = true;
    out.add(mesh);
  }
  return out;
}
