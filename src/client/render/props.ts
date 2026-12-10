import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { CELL } from '../../shared/constants';
import type { MapData } from '../../shared/mapgen';
import type { Materials } from './materials';

type Part = { g: THREE.BufferGeometry; m: THREE.Material };

const tmpE = new THREE.Euler();
function place(g: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(tmpE.set(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
  g.applyMatrix4(m);
  return g;
}
const box = (w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => place(new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz);
// one segment per bevel: at the props' scale (bevels of 2-12 cm) it reads the same as two, at a third of the triangles
const rbox = (w: number, h: number, d: number, r: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) =>
  place(new RoundedBoxGeometry(w, h, d, 1, r), x, y, z, rx, ry, rz);
const cyl = (rt: number, rb: number, h: number, seg: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) =>
  place(new THREE.CylinderGeometry(rt, rb, h, seg), x, y, z, rx, ry, rz);

/** Returns the parts for a prop kind (local space, y=0 floor, centered). */
function template(kind: string, M: Materials): Part[] {
  const P: Part[] = [];
  const add = (m: THREE.Material, ...gs: THREE.BufferGeometry[]) => gs.forEach((g) => P.push({ g, m }));
  switch (kind) {
    case 'crates':
      add(M.wood, rbox(1.3, 1.0, 1.3, 0.03, 0, 0.5, 0), rbox(0.85, 0.55, 0.85, 0.03, 0.1, 1.275, -0.05, 0, 0.4, 0));
      add(M.darkMetal, box(1.34, 0.08, 1.34, 0, 0.04, 0), box(1.34, 0.08, 1.34, 0, 0.96, 0), box(0.08, 1.0, 1.34, 0.63, 0.5, 0), box(0.08, 1.0, 1.34, -0.63, 0.5, 0));
      break;
    case 'barrels':
      add(M.rust, cyl(0.3, 0.3, 0.92, 16, -0.3, 0.46, -0.2), cyl(0.3, 0.3, 0.92, 16, 0.32, 0.46, 0.05), cyl(0.3, 0.3, 0.92, 16, -0.05, 0.46, 0.42));
      add(M.darkMetal, ...[-0.3, 0.32, -0.05].flatMap((x, i) => [cyl(0.31, 0.31, 0.04, 16, x, 0.3, [-0.2, 0.05, 0.42][i]), cyl(0.31, 0.31, 0.04, 16, x, 0.65, [-0.2, 0.05, 0.42][i])]));
      break;
    case 'table':
      add(M.metal, box(1.7, 0.06, 0.95, 0, 0.78, 0), ...[[-0.78, -0.4], [0.78, -0.4], [-0.78, 0.4], [0.78, 0.4]].map(([x, z]) => box(0.06, 0.78, 0.06, x, 0.39, z)));
      add(M.polymer, box(0.5, 0.36, 0.06, -0.3, 1.0, -0.2, 0, 0.3, 0), box(0.4, 0.03, 0.15, -0.3, 0.82, 0.05));
      add(M.paper, box(0.3, 0.01, 0.42, 0.4, 0.815, 0.1, 0, 0.4, 0));
      break;
    case 'lockers':
      for (let k = -1; k <= 1; k++) {
        add(M.metal, rbox(0.58, 1.95, 0.55, 0.02, k * 0.6, 0.975, 0));
        add(M.darkMetal, box(0.4, 0.03, 0.02, k * 0.6, 1.75, 0.28), box(0.4, 0.03, 0.02, k * 0.6, 1.68, 0.28), box(0.03, 0.12, 0.03, k * 0.6 + 0.2, 1.1, 0.29));
      }
      break;
    case 'cabinet':
      add(M.metal, rbox(0.9, 1.5, 0.62, 0.02, 0, 0.75, 0));
      for (let k = 0; k < 4; k++) add(M.darkMetal, box(0.8, 0.02, 0.02, 0, 0.36 * k + 0.2, 0.32), box(0.2, 0.04, 0.04, 0, 0.36 * k + 0.32, 0.33));
      break;
    case 'barricade':
      for (let k = 0; k < 7; k++) {
        const row = k < 4 ? 0 : 1;
        const x = row === 0 ? -0.72 + k * 0.48 : -0.48 + (k - 4) * 0.48;
        add(M.fabric, rbox(0.5, 0.25, 0.5, 0.1, x, 0.13 + row * 0.24, 0, 0, (k * 0.3) % 0.4, 0));
      }
      add(M.wood, box(1.9, 0.2, 0.05, 0, 0.75, -0.2, 0, 0, 0.12), box(1.7, 0.2, 0.05, 0, 0.95, -0.22, 0, 0, -0.1));
      break;
    case 'rubble_big':
      add(M.concreteProp, box(1.2, 0.6, 0.9, -0.2, 0.3, 0, 0.1, 0.4, 0.15), box(0.8, 0.5, 0.7, 0.45, 0.25, 0.3, -0.2, 0.9, 0.1), box(0.6, 0.35, 0.6, 0.1, 0.75, -0.1, 0.4, 0.2, 0.3));
      add(M.rust, cyl(0.02, 0.02, 1.2, 4, 0.3, 0.8, 0, 0.6, 0, 0.4), cyl(0.02, 0.02, 1.0, 4, -0.4, 0.7, 0.2, -0.5, 0, 0.8));
      break;
    case 'shelf': {
      const posts = [[-0.93, -0.38], [0.93, -0.38], [-0.93, 0.38], [0.93, 0.38]];
      add(M.hazard, ...posts.map(([x, z]) => box(0.07, 2.6, 0.07, x, 1.3, z)));
      for (let k = 0; k < 4; k++) add(M.metal, box(1.95, 0.05, 0.85, 0, 0.15 + k * 0.78, 0));
      for (let k = 0; k < 4; k++) for (let j = 0; j < 3; j++) {
        if ((k * 3 + j) % 4 === 3) continue;
        add(j % 2 ? M.wood : M.paper, rbox(0.5, 0.45, 0.6, 0.02, -0.6 + j * 0.6, 0.4 + k * 0.78, 0, 0, (j - 1) * 0.1, 0));
      }
      break;
    }
    case 'pallet_stack':
      for (let k = 0; k < 3; k++) add(M.wood, box(1.3, 0.12, 1.2, 0, 0.06 + k * 0.14, 0, 0, k * 0.08, 0));
      add(M.glass, rbox(1.2, 0.55, 1.1, 0.05, 0, 0.7, 0));
      add(M.paper, rbox(1.12, 0.5, 1.02, 0.05, 0, 0.7, 0));
      break;
    case 'labtable':
      add(M.metal, box(1.8, 0.08, 0.95, 0, 0.9, 0), box(1.7, 0.75, 0.85, 0, 0.45, 0));
      add(M.glass, cyl(0.07, 0.07, 0.25, 10, -0.5, 1.07, 0.1), cyl(0.1, 0.05, 0.22, 10, -0.2, 1.05, -0.15), cyl(0.06, 0.06, 0.3, 10, 0.55, 1.09, 0.2));
      add(M.greenGlow, cyl(0.065, 0.065, 0.12, 10, -0.5, 1.0, 0.1), cyl(0.055, 0.055, 0.16, 10, 0.55, 1.02, 0.2));
      add(M.polymer, box(0.45, 0.32, 0.05, 0.25, 1.12, -0.3, 0, -0.2, 0));
      break;
    case 'tube':
      add(M.darkMetal, cyl(0.6, 0.65, 0.3, 20, 0, 0.15, 0), cyl(0.6, 0.6, 0.25, 20, 0, 2.3, 0));
      add(M.greenGlow, cyl(0.47, 0.47, 1.6, 20, 0, 1.15, 0));
      add(M.black, rbox(0.3, 1.0, 0.25, 0.12, 0, 1.15, 0, 0.1, 0, 0.05), place(new THREE.SphereGeometry(0.14, 10, 8), 0, 1.78, 0.02));
      add(M.glass, cyl(0.52, 0.52, 1.9, 20, 0, 1.25, 0));
      break;
    case 'gurney':
      add(M.metal, box(1.9, 0.05, 0.7, 0, 0.7, 0), ...[[-0.85, -0.3], [0.85, -0.3], [-0.85, 0.3], [0.85, 0.3]].map(([x, z]) => box(0.04, 0.6, 0.04, x, 0.4, z)));
      add(M.fabric, rbox(1.8, 0.14, 0.66, 0.05, 0, 0.8, 0), rbox(0.4, 0.12, 0.5, 0.05, -0.7, 0.92, 0));
      add(M.rubber, ...[[-0.85, -0.3], [0.85, -0.3], [-0.85, 0.3], [0.85, 0.3]].map(([x, z]) => cyl(0.07, 0.07, 0.04, 10, x, 0.08, z, Math.PI / 2)));
      break;
    case 'car':
    case 'burnedcar': {
      const paint = kind === 'car' ? M.carPaint : M.burnt;
      // compacted car block
      add(paint, rbox(1.9, 1.25, 1.6, 0.08, 0, 0.63, 0, 0.03, 0, 0.02), rbox(1.6, 0.5, 1.3, 0.08, 0.05, 1.45, -0.05, -0.05, 0.1, 0.04));
      add(M.darkMetal, box(1.95, 0.08, 1.65, 0, 0.35, 0, 0.04), box(1.95, 0.08, 1.65, 0, 0.95, 0, -0.03));
      add(M.rubber, cyl(0.32, 0.32, 0.2, 14, -0.6, 0.35, 0.82, Math.PI / 2), cyl(0.32, 0.32, 0.2, 14, 0.65, 0.4, 0.82, Math.PI / 2, 0, 0.3));
      add(M.glass, box(0.9, 0.35, 0.02, 0.1, 1.45, 0.61));
      break;
    }
    case 'tires':
      for (let k = 0; k < 4; k++) add(M.rubber, place(new THREE.TorusGeometry(0.34, 0.14, 8, 16), (k % 2) * 0.04, 0.14 + k * 0.26, 0, Math.PI / 2));
      break;
    case 'toolbench':
      add(M.wood, box(1.9, 0.08, 0.8, 0, 0.92, 0));
      add(M.metal, box(1.85, 0.85, 0.75, 0, 0.45, 0), box(1.9, 1.0, 0.05, 0, 1.45, -0.38));
      add(M.darkMetal, box(0.25, 0.2, 0.2, -0.6, 1.06, 0.15), box(0.5, 0.04, 0.04, 0.3, 1.5, -0.33, 0, 0, 0.3), box(0.04, 0.4, 0.04, 0.1, 1.5, -0.33));
      add(M.hazard, box(1.9, 0.12, 0.06, 0, 0.8, 0.38));
      break;
    case 'deadtree': {
      add(M.bark, cyl(0.12, 0.3, 4.8, 9, 0, 2.4, 0, 0.04, 0, 0.03));
      const br = [[1.8, 0.7, 0.9, 1.6], [2.6, -0.8, 0.3, 1.3], [3.3, 0.5, -1.2, 1.2], [3.9, -0.4, 2.2, 1.0], [2.2, 0.9, -2.4, 1.0]];
      for (const [y, rz, ry, len] of br) {
        const g = new THREE.CylinderGeometry(0.03, 0.08, len, 6);
        g.translate(0, len / 2, 0);
        place(g, 0, y, 0, 0, ry, rz);
        add(M.bark, g);
      }
      break;
    }
    case 'barrier':
      add(M.concreteProp, box(1.9, 0.25, 0.62, 0, 0.125, 0), box(1.9, 0.75, 0.24, 0, 0.62, 0), place(new THREE.CylinderGeometry(0.3, 0.3, 1.9, 4, 1), 0, 0.42, 0, 0, 0, Math.PI / 2));
      add(M.hazard, box(1.92, 0.12, 0.26, 0, 0.9, 0));
      break;
    case 'monument': {
      // the atrium's ruined memorial: a stepped plinth, a cracked pylon broken at the top and a rusted
      // ring frame that once held the facility's emblem, with its fallen pieces around the base
      add(M.concreteProp,
        box(3.7, 0.35, 3.7, 0, 0.175, 0), box(3.0, 0.35, 3.0, 0, 0.525, 0), box(2.2, 0.3, 2.2, 0, 0.85, 0),
        box(0.9, 2.4, 0.9, 0, 2.2, 0), box(0.8, 0.9, 0.8, 0.08, 3.75, 0.05, 0.12, 0.3, -0.18),
        box(0.7, 0.45, 0.55, 1.15, 1.2, 0.95, 0.5, 0.6, 0.3), box(0.55, 0.35, 0.5, -1.25, 1.12, -0.8, -0.3, 1.1, 0.4));
      const ring = new THREE.TorusGeometry(1.45, 0.07, 6, 28, Math.PI * 1.55);
      add(M.rust, place(ring, 0, 2.75, 0, 0, 0, 0.45), cyl(0.05, 0.05, 2.9, 6, 0, 2.75, 0, 0, 0, Math.PI / 2 + 0.35));
      add(M.hazard, box(2.24, 0.08, 2.24, 0, 1.02, 0));
      break;
    }
    // ---- expanded map rooms (front faces +z; pieces placed against a wall have their back at -z)
    case 'pew':
      add(M.wood, box(1.9, 0.07, 0.42, 0, 0.46, 0.05), box(1.9, 0.55, 0.06, 0, 0.8, -0.17, -0.12), box(0.08, 0.95, 0.5, -0.92, 0.47, 0), box(0.08, 0.95, 0.5, 0.92, 0.47, 0));
      add(M.wood, box(1.4, 0.07, 0.42, 0.25, 0.2, 0.05, 0, 0, 0.32)); // broken seat board
      break;
    case 'urn':
      add(M.concreteProp, box(0.9, 0.3, 0.9, 0, 0.15, 0), cyl(0.18, 0.3, 0.35, 10, 0, 0.47, 0), place(new THREE.SphereGeometry(0.45, 12, 8), 0, 1.0, 0).scale(1, 1, 1),
        cyl(0.5, 0.3, 0.3, 12, 0, 1.45, 0));
      add(M.brass, cyl(0.47, 0.47, 0.06, 12, 0, 1.25, 0));
      break;
    case 'chandelier': {
      // a tiered ring of arms with bulbs, hung from a chain (prop y is the bottom of the frame)
      add(M.brass, place(new THREE.TorusGeometry(0.75, 0.03, 6, 24), 0, 0.3, 0, Math.PI / 2), place(new THREE.TorusGeometry(0.42, 0.03, 6, 18), 0, 0.62, 0, Math.PI / 2),
        cyl(0.05, 0.09, 1.1, 8, 0, 0.55, 0), place(new THREE.SphereGeometry(0.13, 8, 6), 0, 0, 0));
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        add(M.brass, cyl(0.02, 0.02, 0.75, 4, Math.cos(a) * 0.37, 0.3, Math.sin(a) * 0.37, 0, -a, Math.PI / 2));
        add(M.bulb, place(new THREE.SphereGeometry(0.06, 6, 5), Math.cos(a) * 0.75, 0.4, Math.sin(a) * 0.75));
        if (k % 2 === 0) add(M.glass, cyl(0.018, 0.005, 0.28, 4, Math.cos(a + 0.3) * 0.7, 0.12, Math.sin(a + 0.3) * 0.7));
      }
      add(M.darkMetal, cyl(0.025, 0.025, 4.6, 4, 0, 3.4, 0));
      break;
    }
    case 'press':
      // a hydraulic press: two columns, crown, ram over a bolster, hydraulic tank on the side
      add(M.steel, box(1.7, 0.4, 1.4, 0, 0.2, 0), box(0.35, 2.4, 0.5, -0.65, 1.4, 0), box(0.35, 2.4, 0.5, 0.65, 1.4, 0), box(1.75, 0.5, 1.2, 0, 2.75, 0));
      add(M.hazard, box(1.0, 0.35, 0.9, 0, 1.85, 0), box(1.1, 0.12, 1.0, 0, 0.47, 0));
      add(M.darkMetal, cyl(0.12, 0.12, 0.6, 10, 0, 2.3, 0), cyl(0.28, 0.28, 0.9, 12, 0.95, 1.0, -0.35), box(0.3, 0.4, 0.12, -0.9, 1.3, 0.3));
      add(M.rust, cyl(0.03, 0.03, 1.4, 4, 0.9, 2.0, -0.2, 0.4, 0, 0.5));
      break;
    case 'lathe':
      add(M.steel, box(1.9, 0.18, 0.5, 0, 0.95, 0), box(0.4, 0.85, 0.45, -0.75, 0.43, 0), box(0.4, 0.85, 0.45, 0.75, 0.43, 0));
      add(M.darkMetal, box(0.5, 0.45, 0.55, -0.7, 1.27, 0), cyl(0.15, 0.15, 0.12, 12, -0.4, 1.27, 0, 0, 0, Math.PI / 2), box(0.25, 0.3, 0.35, 0.6, 1.2, 0), cyl(0.03, 0.03, 1.1, 6, 0, 1.25, 0, 0, 0, Math.PI / 2));
      add(M.hazard, box(0.52, 0.06, 0.57, -0.7, 1.52, 0));
      break;
    case 'cable_reel':
      add(M.wood, cyl(0.68, 0.68, 0.1, 14, 0, 0.68, -0.45, Math.PI / 2), cyl(0.68, 0.68, 0.1, 14, 0, 0.68, 0.45, Math.PI / 2));
      add(M.rubber, cyl(0.45, 0.45, 0.8, 12, 0, 0.68, 0, Math.PI / 2));
      add(M.wood, cyl(0.2, 0.2, 1.0, 8, 0, 0.68, 0, Math.PI / 2));
      break;
    case 'chain_pile':
      for (let k = 0; k < 7; k++) add(M.darkMetal, place(new THREE.TorusGeometry(0.07, 0.018, 4, 8), Math.cos(k * 1.7) * 0.25, 0.03 + (k % 3) * 0.02, Math.sin(k * 2.3) * 0.2, Math.PI / 2 + (k % 2) * 1.2, k));
      break;
    case 'med_cart':
      add(M.enamel, rbox(0.85, 0.85, 0.55, 0.03, 0, 0.55, 0), box(0.9, 0.04, 0.6, 0, 1.0, 0));
      for (let k = 0; k < 3; k++) add(M.darkMetal, box(0.7, 0.02, 0.02, 0, 0.3 + k * 0.25, 0.28));
      add(M.rubber, ...[[-0.35, -0.22], [0.35, -0.22], [-0.35, 0.22], [0.35, 0.22]].map(([x, z]) => cyl(0.05, 0.05, 0.04, 8, x, 0.06, z, Math.PI / 2)));
      add(M.glass, cyl(0.04, 0.04, 0.16, 8, 0.2, 1.1, 0.1), cyl(0.04, 0.04, 0.12, 8, -0.15, 1.08, -0.05));
      break;
    case 'bed':
    case 'bed_free': {
      // hospital bed, head (-z) to the wall: tubular frame, mattress, a sheet thrown back
      add(M.enamel, box(0.95, 0.06, 1.95, 0, 0.55, 0), box(0.95, 0.75, 0.05, 0, 0.8, -0.97), box(0.95, 0.45, 0.05, 0, 0.7, 0.97));
      add(M.enamel, ...[[-0.43, -0.92], [0.43, -0.92], [-0.43, 0.92], [0.43, 0.92]].map(([x, z]) => cyl(0.025, 0.025, 0.55, 6, x, 0.28, z)));
      add(M.fabric, rbox(0.86, 0.16, 1.82, 0.05, 0, 0.66, 0), rbox(0.6, 0.12, 0.35, 0.05, 0, 0.8, -0.72));
      add(M.paper, box(0.9, 0.03, 0.9, 0.05, 0.76, 0.45, 0.05, 0.1, -0.06));
      add(M.rubber, ...[[-0.43, -0.92], [0.43, -0.92], [-0.43, 0.92], [0.43, 0.92]].map(([x, z]) => cyl(0.06, 0.06, 0.04, 8, x, 0.06, z, 0, 0, Math.PI / 2)));
      break;
    }
    case 'op_table':
      add(M.enamel, cyl(0.12, 0.25, 0.75, 10, 0, 0.38, 0), box(0.62, 0.1, 1.9, 0, 0.82, 0));
      add(M.darkMetal, box(0.65, 0.05, 1.95, 0, 0.88, 0));
      // the surgical lamp over it
      add(M.enamel, cyl(0.03, 0.03, 1.6, 6, 0.6, 1.0, -0.6), cyl(0.03, 0.03, 0.9, 6, 0.3, 1.8, -0.3, 0, Math.PI / 4, Math.PI / 2.4), cyl(0.38, 0.22, 0.16, 14, 0, 1.75, 0));
      add(M.bulb, cyl(0.34, 0.34, 0.01, 14, 0, 1.665, 0));
      break;
    case 'tank':
      add(M.rust, cyl(0.75, 0.75, 2.1, 16, 0, 1.25, 0), place(new THREE.SphereGeometry(0.75, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0, 2.3, 0));
      add(M.darkMetal, ...[[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]].map(([x, z]) => box(0.1, 0.4, 0.1, x, 0.2, z)), cyl(0.08, 0.08, 1.0, 8, 0.8, 0.6, 0, 0, 0, Math.PI / 2));
      add(M.hazard, cyl(0.77, 0.77, 0.15, 16, 0, 1.7, 0));
      break;
    case 'burnt_machine':
      add(M.burnt, box(1.6, 1.3, 1.2, 0, 0.65, 0, 0, 0.05, 0.04), box(0.9, 0.5, 0.9, -0.2, 1.55, -0.05, 0.1, 0.2, -0.15));
      add(M.rust, cyl(0.15, 0.15, 1.3, 8, 0.55, 1.6, 0.3, 0.5, 0, 0.3), box(1.62, 0.1, 1.22, 0, 1.0, 0, 0, 0.05, 0.04));
      add(M.darkMetal, cyl(0.35, 0.35, 0.18, 12, 0.85, 0.6, 0, 0, 0, Math.PI / 2));
      break;
    case 'autopsy':
      add(M.metal, cyl(0.14, 0.22, 0.8, 10, 0, 0.4, 0), rbox(0.85, 0.12, 1.95, 0.03, 0, 0.86, 0));
      add(M.metal, box(0.9, 0.08, 0.06, 0, 0.94, 0.97), box(0.9, 0.08, 0.06, 0, 0.94, -0.97), box(0.06, 0.08, 1.95, 0.44, 0.94, 0), box(0.06, 0.08, 1.95, -0.44, 0.94, 0));
      add(M.darkMetal, cyl(0.05, 0.05, 0.02, 8, 0, 0.93, 0.8));
      break;
    case 'morgue_drawers': {
      // a cold-chamber wall: 3 x 3 stainless doors, one hanging open
      add(M.metal, box(1.95, 2.2, 0.95, 0, 1.1, -0.02));
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
        const x = -0.62 + c * 0.62, y = 0.4 + r * 0.7;
        if (r === 1 && c === 2) { add(M.black, box(0.52, 0.56, 0.02, x, y, 0.465)); add(M.metal, box(0.03, 0.56, 0.52, x + 0.28, y, 0.72)); continue; }
        add(M.metal, box(0.55, 0.6, 0.04, x, y, 0.47));
        add(M.darkMetal, box(0.18, 0.05, 0.05, x, y + 0.18, 0.5), box(0.12, 0.08, 0.02, x, y - 0.15, 0.495));
      }
      break;
    }
    case 'gurney_wall':
      add(M.metal, box(1.9, 0.05, 0.7, 0, 0.7, 0), ...[[-0.85, -0.3], [0.85, -0.3], [-0.85, 0.3], [0.85, 0.3]].map(([x, z]) => box(0.04, 0.6, 0.04, x, 0.4, z)));
      add(M.fabric, rbox(1.8, 0.14, 0.66, 0.05, 0, 0.8, 0));
      add(M.paper, rbox(1.7, 0.22, 0.6, 0.1, 0.05, 0.95, 0)); // a covered body
      break;
    case 'iv_stand':
      add(M.enamel, cyl(0.015, 0.015, 1.9, 5, 0, 0.95, 0), box(0.4, 0.02, 0.02, 0, 1.88, 0));
      add(M.darkMetal, ...[0, 1, 2, 3, 4].map((k) => box(0.3, 0.02, 0.03, Math.cos(k * 1.256) * 0.13, 0.04, Math.sin(k * 1.256) * 0.13, 0, -k * 1.256, 0)));
      add(M.glass, box(0.14, 0.22, 0.05, 0.15, 1.72, 0));
      break;
    case 'wheelchair':
      add(M.enamel, place(new THREE.TorusGeometry(0.3, 0.02, 4, 16), -0.26, 0.32, 0, 0, Math.PI / 2), place(new THREE.TorusGeometry(0.3, 0.02, 4, 16), 0.26, 0.32, 0, 0, Math.PI / 2));
      add(M.fabric, box(0.48, 0.05, 0.45, 0, 0.5, 0.05), box(0.48, 0.45, 0.04, 0, 0.78, -0.18, -0.15));
      add(M.darkMetal, box(0.5, 0.03, 0.03, 0, 0.48, 0.28), cyl(0.06, 0.06, 0.03, 6, -0.2, 0.06, 0.35, 0, 0, Math.PI / 2), cyl(0.06, 0.06, 0.03, 6, 0.2, 0.06, 0.35, 0, 0, Math.PI / 2));
      break;
    case 'leaves':
      for (let k = 0; k < 9; k++) add(M.bark, box(0.09, 0.004, 0.06, Math.cos(k * 2.4) * 0.4, 0.004 + k * 0.0005, Math.sin(k * 1.9) * 0.35, 0, k, 0));
      break;
    case 'scorch':
      add(M.puddle, place(new THREE.CircleGeometry(1.1, 14), 0, 0.011, 0, -Math.PI / 2).scale(1, 1, 0.8));
      break;
    case 'drain':
      add(M.darkMetal, place(new THREE.CircleGeometry(0.22, 12), 0, 0.012, 0, -Math.PI / 2));
      add(M.black, ...[-0.1, -0.03, 0.04, 0.11].map((x) => box(0.03, 0.004, 0.3, x, 0.014, 0)));
      break;
    case 'bodybag':
      add(M.rubber, rbox(0.55, 0.28, 1.8, 0.12, 0, 0.14, 0), rbox(0.4, 0.2, 0.4, 0.1, 0, 0.3, -0.6));
      add(M.darkMetal, box(0.02, 0.01, 1.5, 0.12, 0.285, 0));
      break;
    case 'steel_column':
      // a riveted I-section stanchion to the roof, with a base plate and knee braces
      add(M.steel, box(0.5, 9.9, 0.05, 0, 4.95, -0.2), box(0.5, 9.9, 0.05, 0, 4.95, 0.2), box(0.05, 9.9, 0.42, 0, 4.95, 0));
      add(M.darkMetal, box(0.75, 0.06, 0.75, 0, 0.03, 0), ...[[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]].map(([x, z]) => cyl(0.03, 0.03, 0.1, 6, x, 0.08, z)));
      add(M.steel, box(0.08, 1.5, 0.06, 0.55, 8.9, 0, 0, 0, 0.75), box(0.08, 1.5, 0.06, -0.55, 8.9, 0, 0, 0, -0.75));
      add(M.hazard, box(0.52, 0.5, 0.45, 0, 0.6, 0));
      break;
    case 'broken_wall':
    case 'broken_wall_low': {
      // a stub of brick partition wall with a jagged top and rebar sticking out
      const tall = kind === 'broken_wall';
      const cols = 6;
      for (let k = 0; k < cols; k++) {
        const h = (tall ? 2.4 : 1.1) + Math.sin(k * 2.3 + (tall ? 0 : 1)) * (tall ? 0.8 : 0.35) + (k % 2) * 0.25;
        add(M.concreteProp, box(1.95 / cols + 0.01, h, 0.5, -0.975 + (k + 0.5) * (1.95 / cols), h / 2, 0));
      }
      add(M.concreteProp, box(0.5, 0.3, 0.4, 0.4, 0.15, 0.45, 0.2, 0.5, 0.3), box(0.4, 0.25, 0.35, -0.6, 0.12, -0.5, 0.1, 1.2, 0.2));
      add(M.rust, cyl(0.016, 0.016, 1.1, 4, -0.5, tall ? 3.1 : 1.6, 0.1, 0.4, 0, 0.3), cyl(0.016, 0.016, 0.9, 4, 0.4, tall ? 2.9 : 1.5, -0.1, -0.3, 0, -0.5));
      break;
    }
    case 'girder_fallen':
      // a roof girder came down at an angle onto a heap of rubble
      add(M.steel, box(2.6, 0.06, 0.42, 0, 0.55, 0, 0, 0, 0.32), box(2.6, 0.06, 0.42, 0.13, 0.95, 0, 0, 0, 0.32), box(2.6, 0.42, 0.05, 0.06, 0.75, 0, 0, 0, 0.32));
      add(M.concreteProp, box(0.9, 0.5, 0.9, 0.7, 0.25, 0.1, 0.1, 0.4, 0.15), box(0.6, 0.35, 0.6, -0.8, 0.17, -0.2, 0.3, 1.1, 0));
      break;
    case 'lamppost':
      add(M.darkMetal, cyl(0.07, 0.1, 5, 8, 0, 2.5, 0), box(0.06, 0.06, 1.0, 0, 4.9, 0.45), box(0.4, 0.12, 0.25, 0, 4.85, 0.9));
      break;
    // ---- decorative
    case 'debris':
      add(M.concreteProp, box(0.25, 0.12, 0.2, 0, 0.06, 0, 0.2, 0.5, 0), box(0.18, 0.1, 0.15, 0.25, 0.05, 0.12, 0, 1, 0.3), box(0.12, 0.08, 0.1, -0.2, 0.04, 0.2, 0.5, 0.2, 0));
      add(M.paper, box(0.3, 0.005, 0.22, 0.05, 0.005, -0.25, 0, 0.7, 0));
      break;
    case 'papers':
      for (let k = 0; k < 5; k++) add(M.paper, box(0.22, 0.003, 0.3, Math.cos(k * 2.1) * 0.35, 0.003 + k * 0.001, Math.sin(k * 2.1) * 0.3, 0, k * 1.3, 0));
      break;
    case 'puddle':
    case 'oil':
      add(M.puddle, place(new THREE.CircleGeometry(kind === 'oil' ? 0.5 : 0.9, 18), 0, 0.012, 0, -Math.PI / 2).scale(1, 1, 0.7));
      break;
    case 'chair':
      add(M.polymer, box(0.48, 0.06, 0.48, 0, 0.48, 0), box(0.48, 0.5, 0.05, 0, 0.75, -0.22, -0.1));
      add(M.darkMetal, cyl(0.03, 0.03, 0.45, 6, 0, 0.23, 0), box(0.6, 0.03, 0.06, 0, 0.03, 0), box(0.06, 0.03, 0.6, 0, 0.03, 0));
      break;
    case 'box_small':
      add(M.paper, rbox(0.5, 0.38, 0.4, 0.02, 0, 0.19, 0), rbox(0.35, 0.3, 0.3, 0.02, 0.05, 0.53, 0, 0, 0.5, 0));
      break;
    case 'pallet':
      add(M.wood, box(1.2, 0.12, 1.0, 0, 0.06, 0));
      break;
    case 'tire':
      add(M.rubber, place(new THREE.TorusGeometry(0.34, 0.14, 8, 16), 0, 0.14, 0, Math.PI / 2));
      break;
    case 'deadgrass':
      for (let k = 0; k < 6; k++) {
        const g = new THREE.PlaneGeometry(0.06, 0.5 + (k % 3) * 0.15);
        g.translate(0, 0.25, 0);
        place(g, Math.cos(k) * 0.2, 0, Math.sin(k * 1.7) * 0.2, 0.2 * Math.sin(k), k * 0.9, 0.25 * Math.cos(k));
        add(grassMat(), g);
      }
      break;
    // ---- the Escola: classrooms, offices, restrooms, gym, cafeteria, kitchen, campus
    case 'desk':
    case 'computer_desk': {
      // a student's desk facing the board (+z) and its chair behind it
      const S = M.school;
      add(M.wood, rbox(0.7, 0.04, 0.5, 0.01, 0, 0.72, 0.15));
      add(M.darkMetal, ...[[-0.31, -0.05], [0.31, -0.05], [-0.31, 0.35], [0.31, 0.35]].map(([x, z]) => box(0.03, 0.72, 0.03, x, 0.36, z)), box(0.6, 0.02, 0.35, 0, 0.52, 0.17));
      add(S.plastic, rbox(0.42, 0.04, 0.4, 0.02, 0, 0.44, -0.4), rbox(0.42, 0.32, 0.04, 0.02, 0, 0.7, -0.62, -0.1));
      add(M.darkMetal, ...[[-0.18, -0.24], [0.18, -0.24], [-0.18, -0.58], [0.18, -0.58]].map(([x, z]) => box(0.025, 0.44, 0.025, x, 0.22, z)));
      if (kind === 'computer_desk') {
        add(M.polymer, rbox(0.46, 0.32, 0.05, 0.02, 0, 0.96, 0.3, -0.08), box(0.1, 0.12, 0.08, 0, 0.8, 0.32), box(0.4, 0.02, 0.14, 0, 0.75, 0.05));
        add(M.black, box(0.42, 0.27, 0.005, 0, 0.965, 0.273, -0.08));
      } else add(M.paper, box(0.21, 0.005, 0.3, 0.12, 0.745, 0.12, 0, 0.3, 0));
      break;
    }
    case 'teacher_desk':
      add(M.wood, rbox(1.6, 0.05, 0.75, 0.01, 0, 0.76, 0), rbox(0.04, 0.74, 0.7, 0.01, -0.76, 0.37, 0), rbox(0.04, 0.74, 0.7, 0.01, 0.76, 0.37, 0), box(1.5, 0.5, 0.03, 0, 0.5, 0.33));
      add(M.metal, rbox(0.4, 0.62, 0.66, 0.01, 0.52, 0.32, 0));
      add(M.paper, box(0.3, 0.06, 0.22, -0.4, 0.81, 0.05, 0, 0.2, 0), box(0.21, 0.005, 0.3, 0.1, 0.79, -0.1, 0, -0.4, 0));
      add(M.polymer, box(0.48, 0.05, 0.48, 0, 0.48, -0.65), box(0.48, 0.5, 0.05, 0, 0.78, -0.88, 0.1), cyl(0.03, 0.03, 0.45, 6, 0, 0.23, -0.65));
      break;
    case 'chalkboard':
      // one board panel (two side by side make the classroom's board), the chalk tray under it
      add(M.school.chalk, box(1.98, 1.15, 0.03, 0, 1.5, 0.02));
      add(M.wood, box(2.02, 0.06, 0.06, 0, 2.1, 0.03), box(2.02, 0.06, 0.06, 0, 0.9, 0.03), box(2.02, 0.03, 0.12, 0, 0.9, 0.08));
      add(M.paper, box(0.4, 0.002, 0.002, -0.4, 1.7, 0.04, 0, 0, 0.1), box(0.6, 0.002, 0.002, 0.2, 1.55, 0.04, 0, 0, -0.05), box(0.25, 0.002, 0.002, 0.5, 1.3, 0.04));
      break;
    case 'noticeboard':
      add(M.wood, box(1.2, 0.85, 0.03, 0, 0, 0.02));
      add(M.paper, ...[[-0.35, 0.15], [0.05, 0.2], [0.35, -0.1], [-0.2, -0.2], [0.3, 0.25]].map(([x, y], k) => box(0.21, 0.29, 0.005, x, y, 0.04, 0, 0, (k - 2) * 0.08)));
      break;
    case 'cubbies':
      add(M.wood, box(1.6, 1.4, 0.04, 0, 0.7, -0.2), box(1.6, 0.04, 0.42, 0, 0.02, 0), box(1.6, 0.04, 0.42, 0, 1.4, 0));
      for (let k = 0; k < 3; k++) add(M.wood, box(1.6, 0.03, 0.42, 0, 0.35 + k * 0.35, 0));
      for (let k = 0; k <= 4; k++) add(M.wood, box(0.03, 1.4, 0.42, -0.8 + k * 0.4, 0.7, 0));
      add(M.school.plastic, rbox(0.3, 0.22, 0.32, 0.03, -0.6, 0.15, 0.02), rbox(0.3, 0.22, 0.32, 0.03, 0.2, 0.85, 0.02));
      add(M.school.yellow, rbox(0.3, 0.22, 0.32, 0.03, 0.6, 0.5, 0.02));
      break;
    case 'bookshelf': {
      add(M.wood, box(1.9, 2.1, 0.03, 0, 1.05, -0.2), box(0.04, 2.1, 0.42, -0.95, 1.05, 0), box(0.04, 2.1, 0.42, 0.95, 1.05, 0));
      for (let k = 0; k < 5; k++) add(M.wood, box(1.9, 0.03, 0.42, 0, 0.05 + k * 0.5, 0));
      for (let k = 0; k < 4; k++) for (let j = 0; j < 9; j++) {
        if ((k * 9 + j) % 7 === 3) continue;
        const h = 0.26 + ((k * 5 + j * 3) % 5) * 0.03;
        add([M.paper, M.fabric, M.wood, M.school.plastic][(k + j) % 4], box(0.16, h, 0.3, -0.8 + j * 0.2, 0.07 + k * 0.5 + h / 2, 0, 0, 0, (j % 4 === 3 ? 0.25 : 0)));
      }
      break;
    }
    case 'books':
      add(M.paper, box(0.2, 0.04, 0.28, 0, 0.02, 0, 0, 0.3, 0), box(0.18, 0.035, 0.25, 0.05, 0.057, 0.02, 0, -0.2, 0));
      add(M.fabric, box(0.17, 0.03, 0.24, -0.3, 0.015, 0.2, 0, 1.2, 0), box(0.25, 0.02, 0.32, -0.12, 0.08, 0.05, 0.4, 0.8, 0.1));
      break;
    case 'chair_fallen':
      add(M.school.plastic, box(0.42, 0.04, 0.4, 0, 0.22, 0, 0, 0, Math.PI / 2 - 0.1), box(0.42, 0.32, 0.04, -0.25, 0.05, -0.15, Math.PI / 2, 0, 0.1));
      add(M.darkMetal, box(0.44, 0.025, 0.025, 0.2, 0.05, 0.17), box(0.44, 0.025, 0.025, 0.2, 0.05, -0.17), box(0.025, 0.4, 0.025, 0.3, 0.22, 0.17, 0, 0, 1.4));
      break;
    case 'glass_shards':
      for (let k = 0; k < 7; k++) add(M.glass, box(0.08 + (k % 3) * 0.05, 0.004, 0.06 + (k % 2) * 0.07, Math.cos(k * 2.4) * 0.35, 0.004, Math.sin(k * 1.9) * 0.3, 0, k * 0.9, 0));
      break;
    case 'blood':
      add(M.blood, place(new THREE.CircleGeometry(0.55, 12), 0, 0.013, 0, -Math.PI / 2).scale(1.3, 1, 0.8), place(new THREE.CircleGeometry(0.15, 8), 0.7, 0.013, 0.3, -Math.PI / 2), place(new THREE.CircleGeometry(0.1, 8), -0.6, 0.013, -0.4, -Math.PI / 2));
      break;
    case 'counter':
      // the reception counter: a long front panel and a raised top
      add(M.wood, box(2, 1.05, 0.08, 0, 0.525, 0.38), box(2, 0.05, 0.85, 0, 0.78, 0), box(2, 0.05, 0.3, 0, 1.08, 0.33));
      add(M.metal, box(2, 0.08, 0.06, 0, 0.04, 0.4));
      add(M.paper, box(0.3, 0.005, 0.22, 0.4, 0.81, -0.1, 0, 0.5, 0));
      add(M.polymer, rbox(0.42, 0.3, 0.05, 0.02, -0.4, 0.98, -0.05, -0.1));
      break;
    case 'trophy_case':
      add(M.wood, box(1.0, 0.85, 0.55, 0, 0.425, 0), box(1.0, 0.08, 0.55, 0, 1.96, 0), box(0.04, 1.15, 0.55, -0.48, 1.4, 0), box(0.04, 1.15, 0.55, 0.48, 1.4, 0), box(1, 1.15, 0.03, 0, 1.4, -0.26));
      add(M.glass, box(0.94, 1.1, 0.01, 0, 1.4, 0.27), box(0.9, 0.01, 0.5, 0, 1.4, 0));
      add(M.school.yellow, cyl(0.06, 0.03, 0.18, 8, -0.25, 1.0, 0), cyl(0.08, 0.04, 0.1, 8, -0.25, 1.15, 0), cyl(0.05, 0.03, 0.22, 8, 0.2, 1.53, 0.05), box(0.15, 0.2, 0.03, 0.2, 1.05, -0.1));
      break;
    case 'bench':
      add(M.wood, box(1.8, 0.05, 0.38, 0, 0.45, 0), box(1.8, 0.05, 0.12, 0, 0.45, 0.14), box(1.8, 0.25, 0.04, 0, 0.72, -0.2, -0.15));
      add(M.darkMetal, ...[-0.8, 0.8].flatMap((x) => [box(0.05, 0.45, 0.05, x, 0.22, 0.15), box(0.05, 0.75, 0.05, x, 0.37, -0.17), box(0.05, 0.05, 0.4, x, 0.1, 0)]));
      break;
    case 'office_desk':
      add(M.wood, rbox(1.5, 0.05, 0.8, 0.01, 0, 0.75, 0), box(0.04, 0.73, 0.75, -0.73, 0.365, 0), box(1.45, 0.45, 0.02, 0, 0.5, -0.37));
      add(M.metal, rbox(0.42, 0.72, 0.7, 0.01, 0.52, 0.36, 0));
      add(M.polymer, rbox(0.5, 0.33, 0.05, 0.02, -0.15, 0.98, -0.22), box(0.12, 0.15, 0.1, -0.15, 0.82, -0.22), box(0.45, 0.02, 0.15, -0.15, 0.78, 0.08), box(0.2, 0.42, 0.42, -0.55, 0.21, 0.1));
      add(M.paper, box(0.3, 0.07, 0.22, 0.45, 0.81, -0.1, 0, 0.3, 0), box(0.21, 0.005, 0.3, 0.2, 0.78, 0.15, 0, -0.6, 0));
      break;
    case 'locker_door':
      add(M.metal, box(0.4, 0.02, 1.7, 0, 0.012, 0, 0.02, 0, 0.03));
      add(M.darkMetal, box(0.3, 0.025, 0.03, 0, 0.02, -0.7), box(0.3, 0.025, 0.03, 0, 0.02, -0.65));
      break;
    case 'toilet_stall': {
      // one cubicle: partitions either side, the bowl at the back (-z), the door hanging open at the front
      const S = M.school;
      add(S.paint, box(0.03, 1.85, 1.9, -0.94, 1.075, 0), box(0.03, 1.85, 1.9, 0.94, 1.075, 0));
      add(M.metal, ...[-0.94, 0.94].map((x) => box(0.05, 0.15, 0.05, x, 0.075, 0.9)), box(1.9, 0.05, 0.05, 0, 2.0, 0.95));
      add(S.paint, box(0.75, 1.7, 0.03, 0.55, 1.0, 1.2, 0, 1.25, 0));
      add(M.enamel, rbox(0.38, 0.4, 0.55, 0.12, 0, 0.2, -0.55), rbox(0.42, 0.38, 0.17, 0.04, 0, 0.62, -0.85), rbox(0.4, 0.04, 0.5, 0.06, 0, 0.42, -0.5, -0.05));
      add(M.paper, cyl(0.06, 0.06, 0.11, 10, 0.75, 0.75, -0.4, 0, 0, Math.PI / 2));
      break;
    }
    case 'sink':
      add(M.enamel, rbox(0.55, 0.18, 0.45, 0.05, 0, 0.85, 0), cyl(0.08, 0.1, 0.76, 8, 0, 0.38, -0.05));
      add(M.metal, cyl(0.02, 0.02, 0.2, 6, 0, 1.0, -0.17), box(0.02, 0.02, 0.15, 0, 1.08, -0.1));
      add(M.glass, box(0.55, 0.7, 0.02, 0, 1.6, -0.25));
      break;
    case 'towel':
      add(M.paper, box(0.3, 0.01, 0.35, 0, 0.006, 0, 0, 0.4, 0.04), box(0.25, 0.01, 0.2, 0.25, 0.02, 0.1, 0.3, 1.1, 0.2));
      break;
    case 'bleachers':
      // three steps rising towards the back (-z), seat planks along each
      for (let k = 0; k < 3; k++) {
        add(M.school.paint, box(1.98, 0.04, 0.62, 0, 0.45 + k * 0.45, 0.66 - k * 0.66));
        add(M.wood, box(1.98, 0.05, 0.28, 0, 0.5 + k * 0.45, 0.78 - k * 0.66));
      }
      add(M.darkMetal, ...[-0.95, 0.95].flatMap((x) => [box(0.05, 1.35, 0.05, x, 0.675, -0.66), box(0.05, 0.9, 0.05, x, 0.45, 0), box(0.05, 0.45, 0.05, x, 0.225, 0.66), box(0.05, 0.06, 1.95, x, 0.03, 0), box(0.05, 0.05, 1.9, x, 0.75, 0, 0.6)]));
      add(M.darkMetal, box(1.98, 0.04, 0.04, 0, 2.2, -0.95), ...[-0.95, 0, 0.95].map((x) => box(0.04, 0.85, 0.04, x, 1.78, -0.95)));
      break;
    case 'hoop':
      // backboard on the gym's end wall, the rim out from it
      add(M.school.whiteboard, box(1.8, 1.05, 0.04, 0, 3.45, 0.6));
      add(M.darkMetal, box(0.08, 0.08, 0.6, -0.7, 3.2, 0.3), box(0.08, 0.08, 0.6, 0.7, 3.2, 0.3), box(0.08, 0.08, 0.6, -0.7, 3.8, 0.3), box(0.08, 0.08, 0.6, 0.7, 3.8, 0.3));
      add(M.school.yellow, place(new THREE.TorusGeometry(0.23, 0.012, 6, 18), 0, 3.05, 0.88, Math.PI / 2));
      add(M.paper, place(new THREE.CylinderGeometry(0.22, 0.15, 0.4, 10, 1, true), 0, 2.84, 0.88));
      break;
    case 'hoop_pole':
      add(M.school.paint, cyl(0.08, 0.1, 3.3, 8, 0, 1.65, 0), box(0.07, 0.07, 1.1, 0, 3.15, 0.55, 0.25));
      add(M.enamel, box(1.8, 1.05, 0.04, 0, 3.45, 1.15));
      add(M.school.yellow, place(new THREE.TorusGeometry(0.23, 0.012, 6, 18), 0, 3.05, 1.43, Math.PI / 2));
      add(M.paper, place(new THREE.CylinderGeometry(0.22, 0.15, 0.4, 10, 1, true), 0, 2.84, 1.43));
      add(M.concreteProp, box(0.5, 0.1, 0.5, 0, 0.05, 0));
      break;
    case 'ball':
      add(M.rust, place(new THREE.IcosahedronGeometry(0.12, 1), 0, 0.12, 0));
      break;
    case 'mat':
      add(M.school.plastic, rbox(1.9, 0.08, 1.0, 0.03, 0, 0.04, 0));
      break;
    case 'cafe_table':
      // a long table with its benches fixed either side
      add(M.enamel, box(1.95, 0.04, 0.75, 0, 0.74, 0));
      add(M.school.plastic, box(1.95, 0.04, 0.3, 0, 0.45, 0.65), box(1.95, 0.04, 0.3, 0, 0.45, -0.65));
      add(M.darkMetal, ...[-0.8, 0.8].flatMap((x) => [box(0.04, 0.72, 0.04, x, 0.36, 0), box(0.04, 0.04, 1.4, x, 0.25, 0), box(0.04, 0.2, 0.04, x, 0.35, 0.65), box(0.04, 0.2, 0.04, x, 0.35, -0.65)]));
      add(M.metal, box(0.45, 0.02, 0.32, 0.4, 0.77, 0.1, 0, 0.2, 0));
      break;
    case 'tray':
      add(M.metal, box(0.45, 0.02, 0.32, 0, 0.01, 0, 0.05, 0.3, 0));
      add(M.puddle, place(new THREE.CircleGeometry(0.2, 10), 0.2, 0.013, 0.15, -Math.PI / 2));
      break;
    case 'stove':
      add(M.metal, rbox(0.95, 0.9, 0.8, 0.02, 0, 0.45, 0));
      add(M.darkMetal, ...[[-0.22, -0.18], [0.22, -0.18], [-0.22, 0.18], [0.22, 0.18]].map(([x, z]) => cyl(0.12, 0.12, 0.03, 12, x, 0.91, z)), box(0.75, 0.4, 0.02, 0, 0.4, 0.41));
      add(M.metal, box(0.95, 0.5, 0.06, 0, 1.15, -0.37), box(0.6, 0.03, 0.03, 0, 0.66, 0.43));
      break;
    case 'fridge':
      add(M.enamel, rbox(0.9, 1.95, 0.75, 0.03, 0, 0.975, 0));
      add(M.metal, box(0.04, 0.6, 0.05, 0.35, 1.3, 0.4), box(0.04, 0.4, 0.05, 0.35, 0.6, 0.4), box(0.88, 0.01, 0.01, 0, 1.0, 0.38));
      break;
    case 'steel_counter':
      add(M.metal, box(0.98, 0.04, 0.75, 0, 0.9, 0), box(0.94, 0.03, 0.7, 0, 0.2, 0), ...[[-0.45, -0.33], [0.45, -0.33], [-0.45, 0.33], [0.45, 0.33]].map(([x, z]) => box(0.04, 0.9, 0.04, x, 0.45, z)));
      add(M.darkMetal, box(0.5, 0.12, 0.35, -0.15, 0.98, 0), cyl(0.15, 0.15, 0.25, 12, 0.3, 1.04, 0.1));
      add(M.paper, rbox(0.4, 0.25, 0.3, 0.02, 0.2, 0.35, 0));
      break;
    case 'piano':
      add(M.black, rbox(1.5, 1.25, 0.6, 0.03, 0, 0.625, 0), box(1.5, 0.05, 0.3, 0, 0.75, 0.42));
      add(M.enamel, box(1.3, 0.03, 0.15, 0, 0.78, 0.38));
      add(M.wood, box(0.9, 0.05, 0.35, 0, 0.48, 0.85), box(0.05, 0.46, 0.3, -0.4, 0.23, 0.85), box(0.05, 0.46, 0.3, 0.4, 0.23, 0.85));
      break;
    case 'seat_row':
      // two folding auditorium seats facing the stage (-z)
      for (const x of [-0.5, 0.5]) {
        add(M.fabric, rbox(0.48, 0.08, 0.45, 0.03, x, 0.45, -0.05, 0.1), rbox(0.48, 0.55, 0.08, 0.03, x, 0.78, 0.2, -0.12));
        add(M.darkMetal, box(0.05, 0.75, 0.4, x - 0.27, 0.375, 0.05));
      }
      add(M.darkMetal, box(0.05, 0.75, 0.4, 0.97, 0.375, 0.05));
      break;
    case 'goal':
      // football goal on the pitch's goal line, the net behind (-z)
      add(M.enamel, cyl(0.06, 0.06, 2.44, 8, -3.66, 1.22, 0), cyl(0.06, 0.06, 2.44, 8, 3.66, 1.22, 0), cyl(0.06, 0.06, 7.44, 8, 0, 2.44, 0, 0, 0, Math.PI / 2));
      add(M.darkMetal, box(7.3, 0.03, 0.03, 0, 0.02, -1.5), box(0.03, 0.03, 1.5, -3.66, 0.02, -0.75), box(0.03, 0.03, 1.5, 3.66, 0.02, -0.75));
      {
        const net = new THREE.PlaneGeometry(7.32, 2.9);
        place(net, 0, 1.2, -0.75, -1.0);
        add(M.school.chain, net);
      }
      break;
    case 'sedan':
    case 'sedan_burnt': {
      // a family car, long axis along z
      const paint = kind === 'sedan' ? M.carPaint : M.burnt;
      add(paint, rbox(1.75, 0.7, 4.3, 0.12, 0, 0.62, 0), rbox(1.55, 0.55, 2.1, 0.15, 0, 1.18, -0.2));
      add(kind === 'sedan' ? M.school.glassDark : M.black, box(1.5, 0.42, 0.04, 0, 1.2, 0.86, 0.55), box(1.5, 0.4, 0.04, 0, 1.2, -1.24, -0.5), box(0.02, 0.38, 1.7, 0.78, 1.2, -0.2), box(0.02, 0.38, 1.7, -0.78, 1.2, -0.2));
      add(M.rubber, ...[[-0.8, 1.35], [0.8, 1.35], [-0.8, -1.35], [0.8, -1.35]].map(([x, z]) => cyl(0.32, 0.32, 0.22, 12, x, 0.32, z, 0, 0, Math.PI / 2)));
      add(M.darkMetal, box(1.78, 0.15, 0.1, 0, 0.42, 2.15), box(1.78, 0.15, 0.1, 0, 0.42, -2.15));
      if (kind === 'sedan') add(M.glass, box(0.3, 0.12, 0.02, -0.6, 0.72, 2.16), box(0.3, 0.12, 0.02, 0.6, 0.72, 2.16));
      break;
    }
    case 'schoolbus': {
      const S = M.school;
      add(S.yellow, rbox(2.45, 2.2, 10.5, 0.12, 0, 1.6, -0.6), rbox(2.35, 1.1, 1.6, 0.1, 0, 1.05, 5.3));
      add(M.black, box(2.47, 0.08, 10.5, 0, 1.25, -0.6), box(2.47, 0.08, 10.5, 0, 1.6, -0.6));
      add(S.glassDark, box(2.48, 0.7, 9.2, 0, 2.15, -0.9), box(2.2, 0.75, 0.05, 0, 2.2, 4.66, 0.1));
      add(M.darkMetal, box(2.4, 0.3, 0.15, 0, 0.6, 6.1), box(2.4, 0.3, 0.15, 0, 0.6, -5.85));
      add(M.rubber, ...[[-1.1, 4.3], [1.1, 4.3], [-1.1, -3.6], [1.1, -3.6]].map(([x, z]) => cyl(0.5, 0.5, 0.3, 14, x, 0.5, z, 0, 0, Math.PI / 2)));
      break;
    }
    case 'swing':
      add(M.rust, ...[-0.95, 0.95].flatMap((x) => [cyl(0.05, 0.05, 2.6, 6, x, 1.2, -0.45, 0.4), cyl(0.05, 0.05, 2.6, 6, x, 1.2, 0.45, -0.4)]), cyl(0.05, 0.05, 2.0, 6, 0, 2.4, 0, 0, 0, Math.PI / 2));
      for (const x of [-0.45, 0.45]) {
        add(M.darkMetal, box(0.015, 1.9, 0.015, x - 0.2, 1.45, 0), box(0.015, 1.9, 0.015, x + 0.2, 1.45, 0));
        add(M.rubber, box(0.45, 0.04, 0.2, x, 0.5, 0));
      }
      break;
    case 'slide':
      add(M.school.yellow, box(0.5, 0.05, 2.6, 0, 1.0, 0.3, -0.62), box(0.04, 0.2, 2.6, -0.25, 1.1, 0.3, -0.62), box(0.04, 0.2, 2.6, 0.25, 1.1, 0.3, -0.62));
      add(M.rust, ...[[-0.3, -0.75], [0.3, -0.75], [-0.3, -0.35], [0.3, -0.35]].map(([x, z]) => cyl(0.04, 0.04, 1.8, 6, x, 0.9, z)), box(0.65, 0.05, 0.45, 0, 1.75, -0.55));
      for (let k = 0; k < 5; k++) add(M.darkMetal, box(0.55, 0.03, 0.03, 0, 0.3 + k * 0.32, -0.78));
      break;
    case 'climber':
      for (const x of [-0.85, 0, 0.85]) for (const z of [-0.85, 0, 0.85]) add(M.rust, cyl(0.035, 0.035, 2.0, 6, x, 1.0, z));
      for (let k = 1; k <= 3; k++) for (const z of [-0.85, 0, 0.85]) add(M.school.plastic, cyl(0.03, 0.03, 1.7, 6, 0, k * 0.6, z, 0, 0, Math.PI / 2));
      for (let k = 1; k <= 3; k++) add(M.school.yellow, cyl(0.03, 0.03, 1.7, 6, 0.85, k * 0.6 + 0.3, 0, Math.PI / 2), cyl(0.03, 0.03, 1.7, 6, -0.85, k * 0.6 + 0.3, 0, Math.PI / 2));
      break;
    case 'seesaw':
      add(M.rust, box(0.15, 0.45, 0.4, 0, 0.225, 0));
      add(M.school.plastic, box(0.3, 0.06, 3.2, 0, 0.5, 0, 0.18));
      add(M.darkMetal, box(0.4, 0.2, 0.04, 0, 0.85, 1.35, 0.18), box(0.4, 0.2, 0.04, 0, 0.3, -1.35, 0.18));
      break;
    case 'sandbox_edge':
      add(M.wood, box(1.95, 0.3, 0.12, 0, 0.15, 0.92), box(1.95, 0.3, 0.12, 0, 0.15, -0.92), box(0.12, 0.3, 1.95, 0.92, 0.15, 0), box(0.12, 0.3, 1.95, -0.92, 0.15, 0));
      add(M.concreteProp, box(1.75, 0.2, 1.75, 0, 0.1, 0));
      break;
    case 'tree': {
      add(M.bark, cyl(0.14, 0.26, 3.4, 8, 0, 1.7, 0), cyl(0.06, 0.1, 1.6, 6, 0.4, 3.2, 0.1, 0, 0, -0.5), cyl(0.06, 0.1, 1.5, 6, -0.3, 3.3, -0.2, 0.4, 0, 0.5));
      const L = M.school.leaves;
      add(L, place(new THREE.IcosahedronGeometry(1.9, 1), 0, 4.6, 0), place(new THREE.IcosahedronGeometry(1.4, 1), 1.1, 4.1, 0.6), place(new THREE.IcosahedronGeometry(1.3, 1), -1.0, 4.3, -0.5), place(new THREE.IcosahedronGeometry(1.1, 1), 0.2, 5.6, -0.3));
      break;
    }
    case 'pine':
      add(M.bark, cyl(0.1, 0.2, 2.2, 7, 0, 1.1, 0));
      add(M.school.hedge, place(new THREE.ConeGeometry(1.6, 2.6, 8), 0, 2.6, 0), place(new THREE.ConeGeometry(1.25, 2.2, 8), 0, 3.9, 0), place(new THREE.ConeGeometry(0.85, 1.9, 8), 0, 5.1, 0));
      break;
    case 'picnic':
      add(M.wood, box(1.8, 0.05, 0.75, 0, 0.75, 0), box(1.8, 0.05, 0.3, 0, 0.45, 0.62), box(1.8, 0.05, 0.3, 0, 0.45, -0.62));
      add(M.wood, ...[-0.7, 0.7].flatMap((x) => [box(0.06, 0.85, 0.06, x, 0.4, 0.3, 0.45), box(0.06, 0.85, 0.06, x, 0.4, -0.3, -0.45), box(0.06, 0.06, 1.5, x, 0.42, 0)]));
      break;
    case 'flagpole':
      add(M.metal, cyl(0.05, 0.09, 9, 8, 0, 4.5, 0));
      add(M.concreteProp, box(1.2, 0.3, 1.2, 0, 0.15, 0));
      add(M.fabric, place(new THREE.PlaneGeometry(1.6, 1.0, 4, 1), 0.85, 8.2, 0, 0, 0, -0.08));
      break;
    case 'bin':
      add(M.school.paint, cyl(0.28, 0.25, 0.95, 10, 0, 0.475, 0));
      add(M.darkMetal, cyl(0.3, 0.3, 0.06, 10, 0, 0.97, 0));
      add(M.paper, box(0.2, 0.1, 0.15, 0.25, 0.05, 0.3, 0.3, 0.5, 0));
      break;
    case 'bush':
      add(M.school.hedge, place(new THREE.IcosahedronGeometry(0.6, 1), 0, 0.45, 0).scale(1, 0.8, 1), place(new THREE.IcosahedronGeometry(0.45, 1), 0.45, 0.35, 0.2));
      break;
    case 'floodlight':
      add(M.darkMetal, cyl(0.12, 0.2, 13.5, 8, 0, 6.75, 0), box(2.4, 0.1, 0.1, 0, 13.4, 0));
      add(M.metal, ...[-0.9, -0.3, 0.3, 0.9].map((x) => box(0.5, 0.42, 0.22, x, 13.7, 0.12, 0.35)));
      add(M.lightPanel, ...[-0.9, -0.3, 0.3, 0.9].map((x) => box(0.42, 0.34, 0.01, x, 13.66, 0.24, 0.35)));
      add(M.concreteProp, box(0.8, 0.4, 0.8, 0, 0.2, 0));
      break;
    case 'leaves':
      for (let k = 0; k < 9; k++) add(M.school.leaves, place(new THREE.PlaneGeometry(0.09, 0.12), Math.cos(k * 2.7) * 0.45, 0.008 + k * 0.0005, Math.sin(k * 1.9) * 0.4, -Math.PI / 2, 0, k));
      break;
    default:
      return [];
  }
  return P;
}

let _grass: THREE.MeshStandardMaterial | null = null;
function grassMat() {
  return (_grass ??= new THREE.MeshStandardMaterial({ color: 0x4a4228, roughness: 1, side: THREE.DoubleSide }));
}

export interface PropView {
  group: THREE.Group;
  hide(id: number): THREE.Vector3 | null;
  /**
   * Shows only the chunks of props within `radius` (m) of the camera; the decoration without collision within
   * `decor`, the small floor clutter within `litter`.
   */
  update(x: number, z: number, radius: number, litter?: number, decor?: number): void;
}

/** Side of a prop chunk, in cells: props are instanced per chunk so whole chunks can be culled. */
const CHUNK = 16;

/** Small floor clutter (no collision, no gameplay): the first thing a weak machine stops drawing at range. */
const LITTER = new Set(['papers', 'debris', 'leaves', 'deadgrass', 'puddle', 'glass_shards', 'blood', 'books', 'tray', 'towel', 'ball', 'scorch', 'oil', 'box_small', 'chain_pile', 'drain', 'tire', 'cable_reel', 'chair_fallen', 'locker_door']);

/**
 * Builds instanced meshes for all props of the map, grouped by kind and material, and split into
 * square chunks of the map: the camera's frustum culls each chunk on its own bounds, and update()
 * hides the chunks lost in the fog, so the expanded map's thousands of props cost only what is near.
 */
export function buildProps(map: MapData, M: Materials): PropView {
  const group = new THREE.Group();
  group.name = 'props';
  const cw = Math.ceil(map.w / CHUNK), chh = Math.ceil(map.h / CHUNK);
  const chunks: THREE.Group[] = [];
  for (let k = 0; k < cw * chh; k++) {
    const g = new THREE.Group();
    g.name = 'props-chunk';
    chunks.push(g);
    group.add(g);
  }
  const litter: THREE.InstancedMesh[][] = chunks.map(() => []);
  const decor: THREE.InstancedMesh[][] = chunks.map(() => []);
  const byKind = new Map<string, Map<number, number[]>>();
  for (const p of map.props) {
    const ch = Math.min(chh - 1, Math.floor(p.z / CELL / CHUNK)) * cw + Math.min(cw - 1, Math.floor(p.x / CELL / CHUNK));
    let m = byKind.get(p.kind);
    if (!m) byKind.set(p.kind, (m = new Map()));
    if (!m.has(ch)) m.set(ch, []);
    m.get(ch)!.push(p.id);
  }
  const lookup = new Map<number, { meshes: THREE.InstancedMesh[]; index: number }>();
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const tint = new THREE.Color();
  for (const [kind, perChunk] of byKind) {
    const parts = template(kind, M);
    if (!parts.length) continue;
    // merge parts per material, once per kind: every chunk shares the geometry
    const byMat = new Map<THREE.Material, THREE.BufferGeometry[]>();
    for (const pt of parts) {
      if (!byMat.has(pt.m)) byMat.set(pt.m, []);
      byMat.get(pt.m)!.push(pt.g.index ? pt.g.toNonIndexed() : pt.g);
    }
    const geos: [THREE.Material, THREE.BufferGeometry][] = [];
    for (const [mat, gs] of byMat) {
      gs.forEach((g) => { if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((g.attributes.position.count) * 2), 2)); });
      geos.push([mat, mergeGeometries(gs.map((g) => { const c = g.clone(); for (const k of Object.keys(c.attributes)) if (!['position', 'normal', 'uv'].includes(k)) c.deleteAttribute(k); return c; }))]);
    }
    for (const [ch, ids] of perChunk) {
      const meshes: THREE.InstancedMesh[] = [];
      for (const [mat, merged] of geos) {
        const im = new THREE.InstancedMesh(merged, mat, ids.length);
        im.name = kind;
        const solid = map.props[ids[0]].solid;
        im.castShadow = solid;
        im.receiveShadow = true;
        ids.forEach((id, i) => {
          const p = map.props[id];
          q.setFromAxisAngle(up, p.rot);
          const sc = kind === 'deadtree' ? 0.85 + (p.variant % 3) * 0.12 : 1;
          s.set(sc, sc, sc);
          v.set(p.x, p.y, p.z);
          m4.compose(v, q, s);
          im.setMatrixAt(i, m4);
          const k = 0.8 + ((p.variant * 37) % 10) / 25;
          if (kind === 'barrels') tint.setRGB([1, 0.5, 0.35, 0.8][p.variant] * k, [0.4, 0.55, 0.4, 0.2][p.variant] * k, [0.2, 0.6, 0.3, 0.15][p.variant] * k);
          else if (kind === 'car' || kind === 'sedan') tint.setRGB([0.9, 0.3, 0.8, 0.2][p.variant], [0.25, 0.4, 0.7, 0.5][p.variant], [0.2, 0.8, 0.4, 0.3][p.variant]);
          else tint.setRGB(k, k, k);
          im.setColorAt(i, tint);
          lookup.set(id, { meshes, index: i });
        });
        im.instanceMatrix.needsUpdate = true;
        im.computeBoundingSphere();
        meshes.push(im);
        chunks[ch].add(im);
        if (LITTER.has(kind) && !solid) litter[ch].push(im);
        else if (!solid) decor[ch].push(im);
      }
    }
  }
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const half = (CHUNK * CELL) / 2;
  return {
    group,
    hide(id: number) {
      const l = lookup.get(id);
      if (!l) return null;
      for (const m of l.meshes) { m.setMatrixAt(l.index, zero); m.instanceMatrix.needsUpdate = true; }
      const p = map.props[id];
      return new THREE.Vector3(p.x, p.y + p.h / 2, p.z);
    },
    update(x: number, z: number, radius: number, litterR = radius, decorR = radius) {
      for (let k = 0; k < chunks.length; k++) {
        const g = chunks[k];
        if (!g.children.length) continue;
        // distance from the camera to the chunk's square
        const ccx = ((k % cw) * CHUNK) * CELL + half, ccz = (Math.floor(k / cw) * CHUNK) * CELL + half;
        const dx = Math.max(0, Math.abs(x - ccx) - half), dz = Math.max(0, Math.abs(z - ccz) - half);
        const d2 = dx * dx + dz * dz;
        g.visible = d2 < radius * radius;
        if (!g.visible) continue;
        const showLitter = d2 < litterR * litterR, showDecor = d2 < decorR * decorR;
        for (const m of litter[k]) m.visible = showLitter;
        for (const m of decor[k]) m.visible = showDecor;
      }
    },
  };
}
