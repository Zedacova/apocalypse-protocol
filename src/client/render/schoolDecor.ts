import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CELL } from '../../shared/constants';
import { CELL_DOOR, CELL_ENTRY, CELL_SOLID, type MapData } from '../../shared/mapgen';
import { FENCE, type SchoolLayout, type SchoolMark } from '../../shared/school';
import type { Materials } from './materials';
import { labelTex } from './textures';

/**
 * The Escola map's campus scenery, built once from the map (all static, merged into one mesh per material):
 * the fences, hedges and walls between the parts of the campus, the blocks' roofs (parapets, air-conditioning units,
 * the solar panels of the east block), the façade details (plinth, boarded-up windows, the school's name over the
 * entrance), the painted courts, track, pitch, car park and road, and the houses across the streets.
 *
 * Everything here is scenery on top of the real map: what blocks the way is the map's solid cells (the curb of a fence,
 * a hedge, a wall), drawn here exactly over them, so there is no invisible wall.
 */
export function buildSchoolDecor(map: MapData, M: Materials): THREE.Group {
  const s = map.school!;
  const W = map.w;
  const group = new THREE.Group();
  group.name = 'school-decor';
  const parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const put = (m: THREE.Material, g: THREE.BufferGeometry) => {
    const q = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k);
    if (!q.attributes.uv) q.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(q.attributes.position.count * 2), 2));
    if (!parts.has(m)) parts.set(m, []);
    parts.get(m)!.push(q);
  };
  const box = (m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, ry = 0, rx = 0) => {
    const g = new THREE.BoxGeometry(w, h, d);
    if (rx) g.rotateX(rx);
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    put(m, g);
  };
  const SM = M.school;
  let seed = (map.seed % 99991) + 7;
  const rnd = () => { seed = (seed * 48271) % 2147483647; return (seed % 100000) / 100000; };
  const isFence = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < map.h && s.fence[y * W + x] > 0 && s.building[y * W + x] < 0;
  const DIRS: [number, number][] = [[1, 0], [0, 1], [-1, 0], [0, -1]];

  // ---- fences, hedges, walls
  const railing = railingTex();
  const railMat = new THREE.MeshStandardMaterial({ map: railing, alphaTest: 0.4, side: THREE.DoubleSide, color: 0x2a2c2e, metalness: 0.6, roughness: 0.5 });
  for (let y = 0; y < map.h; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    const t = s.fence[i];
    if (!t || s.building[i] >= 0) continue;
    const gate = map.cells[i] === CELL_DOOR;
    const cx = (x + 0.5) * CELL, cz = (y + 0.5) * CELL;
    // the segments of the line through this cell (towards the fence cells next to it)
    const segs = DIRS.filter(([dx, dy]) => isFence(x + dx, y + dy));
    if (gate) {
      // gate posts either side (the gate itself is a door: machines.ts); the curb runs under it
      if (t !== FENCE.HEDGE) box(M.concreteProp, CELL, 0.12, CELL, cx, 0.06, cz);
      continue;
    }
    if (map.cells[i] !== CELL_SOLID) continue;
    switch (t) {
      case FENCE.CHAIN: {
        box(M.concreteProp, CELL, 0.4, CELL, cx, 0.2, cz);
        box(M.darkMetal, 0.08, 3.1, 0.08, cx, 1.95, cz);
        for (const [dx, dy] of segs) {
          const g = new THREE.PlaneGeometry(CELL / 2, 2.7, 1, 1);
          const uv = g.attributes.uv as THREE.BufferAttribute;
          for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 1, uv.getY(k) * 2.7);
          g.rotateY(dx !== 0 ? 0 : Math.PI / 2);
          g.translate(cx + dx * CELL / 4, 0.4 + 1.35, cz + dy * CELL / 4);
          put(SM.chain, g);
          box(M.darkMetal, dx !== 0 ? CELL / 2 : 0.05, 0.05, dy !== 0 ? CELL / 2 : 0.05, cx + dx * CELL / 4, 3.1, cz + dy * CELL / 4);
        }
        if (!segs.length) box(M.darkMetal, 0.06, 0.06, 0.06, cx, 3.1, cz);
        break;
      }
      case FENCE.WALL: {
        // the campus wall along the streets: brick, a concrete coping, iron railings on top
        box(M.world.get('wall_facade'), CELL, 1.1, CELL * 0.9, cx, 0.55, cz);
        box(M.concreteProp, CELL + 0.04, 0.1, CELL * 0.95, cx, 1.15, cz);
        for (const [dx, dy] of segs) {
          const g = new THREE.PlaneGeometry(CELL / 2, 1.1);
          g.rotateY(dx !== 0 ? 0 : Math.PI / 2);
          g.translate(cx + dx * CELL / 4, 1.2 + 0.55, cz + dy * CELL / 4);
          put(railMat, g);
        }
        if ((x + y) % 3 === 0) box(M.world.get('wall_facade'), 0.5, 2.1, 0.5, cx, 1.05, cz);
        break;
      }
      case FENCE.HEDGE: {
        const h = 1.6 + rnd() * 0.45;
        box(SM.hedge, CELL * 0.98, h, CELL * 0.98, cx, h / 2, cz);
        box(SM.hedge, CELL * 0.8, 0.3, CELL * 0.8, cx + (rnd() - 0.5) * 0.3, h + 0.1, cz + (rnd() - 0.5) * 0.3);
        break;
      }
      case FENCE.EDGE: {
        // the edge of the map: a thick hedge, the front gardens of the houses beyond it
        const h = 1.7 + rnd() * 0.5;
        box(SM.hedge, CELL, h, CELL, cx, h / 2, cz);
        break;
      }
    }
  }

  // ---- the blocks: roofs, parapets, plinth, air conditioning, solar panels, boarded-up windows
  for (const b of s.buildings) {
    const x0 = b.x * CELL, z0 = b.y * CELL, w = b.w * CELL, d = b.h * CELL;
    box(SM.roof, w, 0.3, d, x0 + w / 2, b.roof - 0.15, z0 + d / 2);
    for (const [px, pz, pw, pd] of [[x0 + w / 2, z0 + 0.15, w, 0.3], [x0 + w / 2, z0 + d - 0.15, w, 0.3], [x0 + 0.15, z0 + d / 2, 0.3, d], [x0 + w - 0.15, z0 + d / 2, 0.3, d]]) {
      box(M.world.get('wall_facade'), pw, 0.6, pd, px, b.roof + 0.3, pz);
      box(M.concreteProp, pw + 0.12, 0.12, pd + 0.12, px, b.roof + 0.66, pz);
    }
    if (b.solar) {
      for (let zz = z0 + 3; zz < z0 + d - 3; zz += 3) for (let xx = x0 + 3; xx < x0 + w - 3; xx += 4.2) {
        box(SM.solar, 3.8, 0.06, 2, xx + 1.9, b.roof + 0.7, zz + 1, 0, -0.42);
        box(M.darkMetal, 0.06, 0.6, 0.06, xx + 0.2, b.roof + 0.3, zz + 1.6);
        box(M.darkMetal, 0.06, 0.6, 0.06, xx + 3.6, b.roof + 0.3, zz + 1.6);
      }
    }
    const units = Math.max(1, Math.round((w * d) / 260));
    for (let k = 0; k < units; k++) {
      const ux = x0 + 3 + rnd() * (w - 6), uz = z0 + 3 + rnd() * (d - 6);
      box(M.metal, 2.2, 1.4, 1.6, ux, b.roof + 0.7, uz);
      box(M.darkMetal, 2.3, 0.08, 1.7, ux, b.roof + 1.44, uz);
      const fan = new THREE.CylinderGeometry(0.55, 0.55, 0.1, 14);
      fan.translate(ux + 0.4, b.roof + 1.5, uz);
      put(M.darkMetal, fan);
      box(M.metal, 0.3, 0.3, 1.5 + rnd() * 2, ux - 0.9, b.roof + 0.25, uz + 1.4);
    }
  }
  // along every outer wall: a concrete plinth, and every few metres of blank wall a boarded-up window behind broken glass
  {
    const inB = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < map.h && s.building[y * W + x] >= 0;
    const out = (i: number) => map.cells[i] !== CELL_SOLID && map.room[i] >= 0 && map.rooms[map.room[i]].ceil === 0 && map.ceilH[i] === 0;
    for (let y = 1; y < map.h - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      if (s.building[i] < 0 || map.cells[i] !== CELL_SOLID) continue;
      for (const [dx, dy] of DIRS) {
        const n = (y + dy) * W + x + dx;
        if (!out(n)) continue;
        const ex = (x + 0.5) * CELL + dx * CELL / 2, ez = (y + 0.5) * CELL + dy * CELL / 2;
        const along = dx !== 0;
        box(M.concreteProp, along ? 0.1 : CELL, 0.45, along ? CELL : 0.1, ex + dx * 0.05, 0.225, ez + dy * 0.05);
        // blank wall both sides (no window or door next to it): every third cell carries a boarded window
        const lx = dy !== 0 ? 1 : 0, ly = dx !== 0 ? 1 : 0;
        const plain = [-1, 1].every((k) => {
          const q = (y + ly * k) * W + x + lx * k;
          return inB(x + lx * k, y + ly * k) && map.cells[q] === CELL_SOLID;
        });
        if (!plain || ((x * 7 + y * 3) % 3) !== 0) continue;
        const rot = Math.atan2(dx, dy);
        const b = s.buildings[s.building[i]];
        const wy = 1.15, wh = Math.min(1.5, b.roof - 2.4);
        if (wh < 0.6) continue;
        const ox = ex + dx * 0.03, oz = ez + dy * 0.03;
        box(M.wood, along ? 0.04 : 1.3, wh, along ? 1.3 : 0.04, ox - dx * 0.02, wy + wh / 2, oz - dy * 0.02);
        const pane = new THREE.PlaneGeometry(1.3, wh);
        pane.rotateY(rot);
        pane.translate(ox + dx * 0.03, wy + wh / 2, oz + dy * 0.03);
        put(SM.glassDark, pane);
        for (const [fw, fh, fy, fl] of [[1.45, 0.08, wy, 0], [1.45, 0.08, wy + wh, 0], [0.08, wh, wy + wh / 2, -0.69], [0.08, wh, wy + wh / 2, 0.69]] as const) {
          box(M.metal, along ? 0.1 : fw, fh, along ? fw : 0.1, ox + lx * fl + dx * 0.02, fy, oz + ly * fl + dy * 0.02);
        }
        box(M.concreteProp, along ? 0.25 : 1.6, 0.08, along ? 1.6 : 0.25, ox + dx * 0.08, wy - 0.06, oz + dy * 0.08);
      }
    }
  }
  // the entrance canopy and the school's name over the reception's doors
  {
    const front = map.doors.find((d) => map.rooms[d.a].type === 'start' && map.rooms[d.b].ceil === 0);
    if (front) {
      const c = front.cells[0], W2 = map.w;
      const outCell = [c + 1, c - 1, c + W2, c - W2].find((q) => map.cells[q] !== CELL_SOLID && map.rooms[map.room[q]]?.ceil === 0);
      if (outCell !== undefined) {
        const ox = ((outCell % W2) + 0.5) * CELL - front.x, oz = (Math.floor(outCell / W2) + 0.5) * CELL - front.z;
        const nx = Math.sign(Math.round(ox)), nz = Math.sign(Math.round(oz));
        const cxp = front.x + nx * 2.6, czp = front.z + nz * 2.6;
        const along = nx !== 0;
        box(M.concreteProp, along ? 3.6 : front.width + 3, 0.35, along ? front.width + 3 : 3.6, cxp, 3.6, czp);
        for (const s2 of [-1, 1]) box(M.metal, 0.18, 3.5, 0.18, cxp + nx * 1.5 + (along ? 0 : s2 * (front.width / 2 + 1.2)), 1.75, czp + nz * 1.5 + (along ? s2 * (front.width / 2 + 1.2) : 0));
        const sign = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.1), new THREE.MeshStandardMaterial({
          map: labelTex(['ESCOLA ESTADUAL VALE VERDE'], '#d8d2c0', 'rgba(20,24,28,0.9)', 1024, 128), roughness: 0.7, emissive: 0x404040, emissiveIntensity: 0.25,
        }));
        sign.position.set(front.x + nx * 1.04, 4.75, front.z + nz * 1.04);
        sign.rotation.y = Math.atan2(nx, nz);
        group.add(sign);
      }
    }
  }

  // ---- painted ground: courts, track and pitch, stalls, road lines, crossing, hopscotch
  for (const mk of s.marks) group.add(markMesh(mk));

  // ---- beyond the edge: ground, the far side of the streets, the houses
  {
    const g = new THREE.PlaneGeometry(520, 520);
    g.rotateX(-Math.PI / 2);
    g.translate(W * CELL / 2, -0.03, map.h * CELL / 2);
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 130, uv.getY(k) * 130);
    const far = new THREE.Mesh(g, M.world.get('floor_grass'));
    far.receiveShadow = true;
    group.add(far);
    const tints = [0x8a7f6c, 0x6f7a80, 0x7d6656, 0x5f6b5a, 0x9a9283, 0x6a5f73].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95 }));
    for (const h of s.houses) {
      const body = new THREE.BoxGeometry(h.w, h.h, h.d);
      body.translate(0, h.h / 2, 0);
      body.rotateY(h.rot); body.translate(h.x, 0, h.z);
      put(tints[h.tint % tints.length], body);
      const roof = new THREE.CylinderGeometry(0.01, h.d * 0.62, h.w + 0.8, 4, 1);
      roof.rotateZ(Math.PI / 2); roof.rotateX(Math.PI / 4);
      roof.scale(1, 0.55, 1);
      roof.translate(0, h.h + h.d * 0.15, 0);
      roof.rotateY(h.rot); roof.translate(h.x, 0, h.z);
      put(SM.roof, roof);
      // dark windows and a door on the side facing the campus
      const fx = Math.sin(h.rot), fz = Math.cos(h.rot);
      for (const k of [-0.3, 0.3]) {
        const win = new THREE.PlaneGeometry(1.4, 1.2);
        win.rotateY(h.rot);
        win.translate(h.x + fx * (h.d / 2 + 0.02) + fz * k * h.w, h.h * 0.55, h.z + fz * (h.d / 2 + 0.02) - fx * k * h.w);
        put(SM.glassDark, win);
      }
      const door = new THREE.PlaneGeometry(1, 2.1);
      door.rotateY(h.rot);
      door.translate(h.x + fx * (h.d / 2 + 0.02), 1.05, h.z + fz * (h.d / 2 + 0.02));
      put(M.wood, door);
    }
  }

  for (const [m, gs] of parts) {
    if (!gs.length) continue;
    const mesh = new THREE.Mesh(mergeGeometries(gs), m);
    mesh.matrixAutoUpdate = false;
    mesh.receiveShadow = true;
    mesh.castShadow = m !== SM.chain && m !== railMat;
    group.add(mesh);
  }
  return group;
}


function railingTex(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff';
  for (let x = 4; x < 128; x += 16) g.fillRect(x, 0, 4, 128);
  g.fillRect(0, 0, 128, 6); g.fillRect(0, 122, 128, 6);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** A painted marking as one textured quad just above the ground (drawn on a canvas once). */
function markMesh(mk: SchoolMark): THREE.Mesh {
  const ppm = mk.kind === 'field' ? 6 : mk.kind === 'road' ? 2 : 10; // pixels per metre
  const cw = Math.min(2048, Math.max(32, Math.round(mk.w * ppm))), ch = Math.min(2048, Math.max(32, Math.round(mk.h * ppm)));
  const c = document.createElement('canvas');
  c.width = cw; c.height = ch;
  const g = c.getContext('2d')!;
  const sx = cw / mk.w, sz = ch / mk.h;
  const line = (w = 0.1) => { g.lineWidth = Math.max(1.5, w * sx); };
  const opaque = mk.kind === 'basketball' || mk.kind === 'tennis' || mk.kind === 'field';
  const wear = () => {
    // faded, cracked paint
    for (let k = 0; k < (cw * ch) / 900; k++) {
      g.fillStyle = `rgba(${Math.random() < 0.5 ? '20,20,20' : '120,120,110'},${Math.random() * 0.25})`;
      g.fillRect(Math.random() * cw, Math.random() * ch, 2 + Math.random() * 10, 2 + Math.random() * 10);
    }
  };
  switch (mk.kind) {
    case 'basketball': {
      g.fillStyle = '#2f5a44'; g.fillRect(0, 0, cw, ch);
      const m = 1.5 * sx;
      g.fillStyle = '#7a3b2a'; g.fillRect(m, m, cw - 2 * m, ch - 2 * m);
      g.strokeStyle = 'rgba(235,235,225,0.9)'; line();
      g.strokeRect(m, m, cw - 2 * m, ch - 2 * m);
      g.beginPath(); g.moveTo(cw / 2, m); g.lineTo(cw / 2, ch - m); g.stroke();
      g.beginPath(); g.arc(cw / 2, ch / 2, 1.8 * sx, 0, Math.PI * 2); g.stroke();
      for (const side of [0, 1]) {
        const x0 = side ? cw - m : m, dir = side ? -1 : 1;
        g.strokeRect(Math.min(x0, x0 + dir * 5.8 * sx), ch / 2 - 2.45 * sz, 5.8 * sx, 4.9 * sz);
        g.beginPath(); g.arc(x0 + dir * 5.8 * sx, ch / 2, 1.8 * sx, -Math.PI / 2, Math.PI / 2, side === 1); g.stroke();
        g.beginPath(); g.arc(x0 + dir * 1.6 * sx, ch / 2, 6.75 * sx, side ? Math.PI / 2 : -Math.PI / 2, side ? -Math.PI / 2 : Math.PI / 2, side === 1); g.stroke();
      }
      wear();
      break;
    }
    case 'tennis': {
      g.fillStyle = '#2d4f6a'; g.fillRect(0, 0, cw, ch);
      const mx = 2.5 * sx, mz = 3 * sz;
      g.fillStyle = '#3b6b48'; g.fillRect(mx, mz, cw - 2 * mx, ch - 2 * mz);
      g.strokeStyle = 'rgba(235,235,225,0.9)'; line(0.08);
      g.strokeRect(mx, mz, cw - 2 * mx, ch - 2 * mz);
      g.beginPath(); g.moveTo(mx, ch / 2); g.lineTo(cw - mx, ch / 2); g.stroke();
      g.beginPath(); g.moveTo(cw / 2, mz + 5.5 * sz); g.lineTo(cw / 2, ch - mz - 5.5 * sz); g.stroke();
      g.beginPath(); g.moveTo(mx, mz + 5.5 * sz); g.lineTo(cw - mx, mz + 5.5 * sz); g.moveTo(mx, ch - mz - 5.5 * sz); g.lineTo(cw - mx, ch - mz - 5.5 * sz); g.stroke();
      g.fillStyle = 'rgba(20,20,20,0.85)'; g.fillRect(mx - 0.5 * sx, ch / 2 - 1, cw - 2 * mx + sx, 3);
      wear();
      break;
    }
    case 'field': {
      // a stadium track round a football pitch
      g.fillStyle = '#2b4a24'; g.fillRect(0, 0, cw, ch);
      const r = ch / 2 - 1.5 * sz;
      const lanes = 6, lw = 1.2 * sz;
      const oval = (inset: number) => {
        const rr = r - inset;
        g.beginPath();
        g.moveTo(r + 1.5 * sx, ch / 2 - rr);
        g.lineTo(cw - r - 1.5 * sx, ch / 2 - rr);
        g.arc(cw - r - 1.5 * sx, ch / 2, rr, -Math.PI / 2, Math.PI / 2);
        g.lineTo(r + 1.5 * sx, ch / 2 + rr);
        g.arc(r + 1.5 * sx, ch / 2, rr, Math.PI / 2, Math.PI * 1.5);
        g.closePath();
      };
      g.fillStyle = '#8a3426'; oval(0); g.fill();
      g.fillStyle = '#2f5a2a'; oval(lanes * lw); g.fill();
      g.strokeStyle = 'rgba(235,235,225,0.75)'; line(0.06);
      for (let k = 0; k <= lanes; k++) { oval(k * lw); g.stroke(); }
      // mown stripes and the pitch
      const px0 = r + 1.5 * sx - (r - lanes * lw) * 0.55, px1 = cw - px0, pz0 = ch / 2 - (r - lanes * lw) * 0.85, pz1 = ch - pz0;
      for (let x = px0; x < px1; x += 5 * sx) { g.fillStyle = Math.floor((x - px0) / (5 * sx)) % 2 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.03)'; g.fillRect(x, pz0, 5 * sx, pz1 - pz0); }
      g.strokeStyle = 'rgba(235,235,225,0.85)'; line(0.12);
      g.strokeRect(px0, pz0, px1 - px0, pz1 - pz0);
      g.beginPath(); g.moveTo(cw / 2, pz0); g.lineTo(cw / 2, pz1); g.stroke();
      g.beginPath(); g.arc(cw / 2, ch / 2, 6 * sx, 0, Math.PI * 2); g.stroke();
      for (const side of [0, 1]) {
        const x0 = side ? px1 : px0, dir = side ? -1 : 1;
        const bw = 12 * sx, bh = Math.min(pz1 - pz0 - 4, 26 * sz);
        g.strokeRect(Math.min(x0, x0 + dir * bw), ch / 2 - bh / 2, bw, bh);
        g.strokeRect(Math.min(x0, x0 + dir * 4.5 * sx), ch / 2 - bh / 4, 4.5 * sx, bh / 2);
      }
      wear();
      break;
    }
    case 'stalls': {
      g.clearRect(0, 0, cw, ch);
      g.strokeStyle = 'rgba(225,225,210,0.75)'; line(0.1);
      for (let x = 0; x <= mk.w + 0.01; x += CELL) { g.beginPath(); g.moveTo(x * sx, 0.3 * sz); g.lineTo(x * sx, ch - 0.3 * sz); g.stroke(); }
      break;
    }
    case 'road': {
      g.clearRect(0, 0, cw, ch);
      g.fillStyle = 'rgba(210,170,40,0.75)';
      if (mk.rot) for (let z = 0; z < ch; z += 6 * sz) g.fillRect(cw / 2 - 1.5, z, 3, 3 * sz);
      else for (let x = 0; x < cw; x += 6 * sx) g.fillRect(x, ch / 2 - 1.5, 3 * sx, 3);
      break;
    }
    case 'crosswalk': {
      g.clearRect(0, 0, cw, ch);
      g.fillStyle = 'rgba(230,230,220,0.7)';
      for (let x = 0; x < cw; x += 1.2 * sx) g.fillRect(x, 0.5 * sz, 0.6 * sx, ch - 1 * sz);
      break;
    }
    case 'hopscotch': {
      g.clearRect(0, 0, cw, ch);
      const cols = ['#c0392b', '#2e86c1', '#d4ac0d', '#27ae60'];
      for (let k = 0; k < 8; k++) {
        g.fillStyle = cols[k % 4]; g.globalAlpha = 0.6;
        const two = k % 3 === 1;
        const y = ch - (k + 1) * (ch / 9);
        if (two) { g.fillRect(cw * 0.1, y, cw * 0.38, ch / 10); g.fillRect(cw * 0.52, y, cw * 0.38, ch / 10); }
        else g.fillRect(cw * 0.3, y, cw * 0.4, ch / 10);
      }
      g.globalAlpha = 1;
      break;
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const mat = new THREE.MeshStandardMaterial({
    map: tex, roughness: 0.85, transparent: !opaque, depthWrite: opaque,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    emissive: 0x8fa4c8, emissiveMap: tex, emissiveIntensity: 0.14,
  });
  const geo = new THREE.PlaneGeometry(mk.w, mk.h);
  geo.rotateX(-Math.PI / 2);
  geo.translate(mk.x + mk.w / 2, 0.012, mk.z + mk.h / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.renderOrder = -1;
  return mesh;
}

export type { SchoolLayout };
export { CELL_ENTRY };
