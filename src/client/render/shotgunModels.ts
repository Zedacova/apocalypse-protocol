import * as THREE from 'three';
import type { GunOut } from './weaponModels';
import { aperture, frontPost, paintMat, triggerGroup } from './weaponModels';
import { rail } from './gunKit';
import { screw } from './revolverModels';
import {
  V, band, barrel, body, box, buttPlate, darkMat, lathe, ngon, pin, pistolGrip, port, profile, rod, shell, stock, swivel,
  type K, type P,
} from './longGunKit';

/** Shotguns of the arsenal expansion: Trench 12 (pump), Ferryman (side-by-side), Vanguard (semi), Deadwood (lever). */

function bead(k: K, z: number, ys: number, base: number, fin = 'brass', r = 0.0021) {
  k.add('steel', new THREE.CylinderGeometry(0.0014, 0.0016, ys - base - r, 8).translate(0, base + (ys - base - r) / 2, z));
  k.mesh(new THREE.SphereGeometry(r, 14, 10).translate(0, ys - r, z), paintMat(fin === 'ivory' ? 0xe6dcc0 : 0xc9a24e, 0.15));
}

// ------------------------------------------------------------------------------ Trench 12
export function trench(k: K): GunOut {
  k.define('trWal', 'trench:walnut', { color: 0x47281a, metalness: 0, roughness: 0.55, wearColor: 0x7a5034, wear: 0.7, grime: 0.65, scratches: 0.35, grain: 1, scale: 7, vein: 0.75, veinAlongZ: true });
  k.define('trBlue', 'trench:blued', { color: 0x1d1f23, metalness: 0.85, roughness: 0.42, wearColor: 0x9a9da3, wear: 0.8, grime: 0.5, scratches: 0.5, grain: 0.5, scale: 10 });
  const W = 0.036, top = 0.018;
  // ---- receiver: slab sides, rounded belly, loading port under, ejection port right
  k.add('trBlue', body([
    { z: 0.058, top: top - 0.004, bot: -0.038, w: W - 0.002, n: 3.2 }, { z: 0.02, top, bot: -0.044, w: W, n: 3.4 },
    { z: -0.08, top, bot: -0.046, w: W, n: 3.4 }, { z: -0.122, top: top - 0.002, bot: -0.038, w: W - 0.002, n: 3.2 },
  ], { per: 2, cap: 0.05 }));
  port(k, 'trBlue', 1, W / 2, 0.0, -0.05, 0.06, 0.016);
  k.mesh(new THREE.PlaneGeometry(0.022, 0.06).rotateX(Math.PI / 2).translate(0, -0.0462, -0.04), darkMat());
  for (const z of [0.03, -0.1]) for (const s of [-1, 1]) screw(k, 'trBlue', s, -0.02, z, s * (W / 2 + 0.0002), 0.0024);
  // ---- exposed hammer at the back of the receiver (cocked by the slide)
  const hammer = k.part('hammer', { x: 0, y: top - 0.006, z: 0.05 });
  k.add('trBlue', profile([[0.05, top - 0.006], [0.054, top + 0.006], [0.064, top + 0.011, 0.004], [0.072, top + 0.009], [0.062, top + 0.003, 0.003], [0.058, top - 0.008]], 0.008, { bevel: 0.001 }), hammer);
  k.in(k.root);
  // ---- barrel, magazine tube, heat shield with three rows of real holes, bayonet adapter
  barrel(k, 'trBlue', [[0.0122, -0.122], [0.0118, -0.16], [0.0112, -0.6]], 0, 0.0092, 0, 24);
  k.add('trBlue', rod(0.0104, -0.12, -0.49, -0.025, 0, 18));
  k.add('trBlue', lathe([[0, -0.49], [0.0108, -0.49], [0.0112, -0.497], [0.0092, -0.505], [0, -0.505]], -0.025, 0, 16));
  const hz0 = -0.15, hz1 = -0.5, hTop = 0.022, hBot = -0.006;
  const holes: P[][] = [];
  for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) holes.push(ngon(hz0 - 0.022 - i * 0.037 - r * 0.0185, r ? 0.002 : 0.013, 0.0044, 12));
  for (const s of [-1, 1]) k.add('trBlue', profile([[hz0, hTop], [hz1, hTop], [hz1, hBot, 0.003], [hz0, hBot, 0.003]], 0.0016, { x: s * 0.0148, holes, bevel: 0.0005 }));
  k.add('trBlue', body([{ z: hz0, top: hTop + 0.005, bot: hTop - 0.002, w: 0.031, n: 2 }, { z: hz1, top: hTop + 0.005, bot: hTop - 0.002, w: 0.031, n: 2 }], { per: 1, cap: 0.02 }));
  for (let i = 0; i < 8; i++) k.mesh(new THREE.CircleGeometry(0.0038, 12).rotateX(-Math.PI / 2).translate(0, hTop + 0.0052, hz0 - 0.04 - i * 0.04), darkMat());
  for (const z of [hz0 + 0.004, hz1 - 0.004]) band(k, 'trBlue', z, 0.01, hTop + 0.006, -0.012, 0.034);
  k.add('trBlue', profile([[-0.565, -0.012], [-0.6, -0.012], [-0.6, -0.034, 0.003], [-0.57, -0.034, 0.003]], 0.022, { bevel: 0.0014 }));
  k.add('trBlue', box(0.008, 0.012, 0.018, 0, -0.04, -0.585, 0.0015)); // bayonet lug
  const ys = 0.03;
  bead(k, -0.59, ys, 0.0115);
  k.add('trBlue', profile([[0.04, top], [-0.12, top], [-0.12, top + 0.004], [0.04, top + 0.004]], 0.012, { bevel: 0.001 })); // sighting groove rails
  // ---- grooved wood slide handle on the magazine tube, action bars
  const pump = k.part('pump', { x: 0, y: -0.025, z: -0.25 });
  const pr: [number, number][] = [[0.0108, -0.17], [0.022, -0.174]];
  for (let i = 0; i < 12; i++) { const z = -0.18 - i * 0.012; pr.push([0.0232, z], [0.0232, z - 0.0075], [0.0205, z - 0.009], [0.0205, z - 0.012]); }
  pr.push([0.0232, -0.33], [0.019, -0.338], [0.0108, -0.338]);
  k.add('trWal', lathe(pr, -0.025, 0, 20).scale(1, 0.88, 1).translate(0, -0.003, 0), pump);
  for (const s of [-1, 1]) k.add('steel', box(0.002, 0.005, 0.16, s * 0.013, -0.015, -0.1, 0.0006), pump);
  k.in(k.root);
  // ---- straight-grip stock, steel butt plate, trigger guard
  const trigger = triggerGroup(k, 0.046, -0.038, 'trBlue', 0.05);
  k.add('trWal', stock({ z0: 0.056, z1: 0.42, topWrist: 0.008, topHeel: -0.022, botWrist: -0.036, botToe: -0.13, wWrist: 0.032, wButt: 0.044, wristAt: 0.22, nose: 0.006 }));
  k.add('trBlue', buttPlate(0.418, -0.02, -0.134, 0.045, 0.006));
  k.add('trBlue', profile([[0.056, top - 0.006], [0.15, -0.006], [0.15, -0.012], [0.056, -0.002]], 0.012, { bevel: 0.001 })); // tang
  swivel(k, 0.36, -0.12);
  swivel(k, -0.46, -0.036);
  return {
    kind: 'pump', trigger, pump, hammer,
    sight: { kind: 'iron', y: ys, zRear: 0.0, zFront: -0.59, relief: 0.25 },
    grip: V(0, -0.058, 0.11), fore: V(0, -0.046, -0.25), hip: V(0.15, -0.16, -0.42), length: 1.02,
    muzzle: V(0, 0, -0.604), eject: V(W / 2 + 0.002, 0.0, -0.05), loadPoint: V(0, -0.05, -0.05),
    long: { load: 'port', round: 'shell' },
  };
}

// ---------------------------------------------------------------------------- Ferryman SxS
export function ferryman(k: K): GunOut {
  k.define('fWal', 'ferryman:walnut', { color: 0x3b2012, metalness: 0, roughness: 0.42, wearColor: 0x6e4a2e, wear: 0.55, grime: 0.5, scratches: 0.25, grain: 0.9, scale: 8, vein: 0.85, veinAlongZ: true });
  k.define('fStock', 'ferryman:stock', { color: 0x3b2012, metalness: 0, roughness: 0.42, wearColor: 0x6e4a2e, wear: 0.55, grime: 0.5, scratches: 0.25, grain: 0.9, scale: 8, vein: 0.85, veinAlongZ: true, checker: 1, pitch: 1, panel: [0.112, -0.018, 0.04, 0.017, -0.12] });
  k.define('fBbl', 'ferryman:barrels', { color: 0x1a1c20, metalness: 0.9, roughness: 0.34, wearColor: 0x8e949c, wear: 0.6, grime: 0.3, scratches: 0.45, grain: 0.4, scale: 11 });
  k.define('fCase', 'ferryman:case', { color: 0x4a4a4c, metalness: 0.9, roughness: 0.38, wearColor: 0x8a8c90, wear: 0.3, grime: 0.45, scratches: 0.35, grain: 0.4, scale: 9, mottle: 0.4 });
  k.define('fHorn', 'ferryman:horn', { color: 0x1c140e, metalness: 0, roughness: 0.35, wearColor: 0x4a3626, wear: 0.4, grime: 0.4, scratches: 0.2, grain: 0.8, scale: 10, vein: 0.4 });
  const W = 0.046, hz = -0.072, hy = -0.024;
  // ---- action body: case-hardened boxlock with fences, top lever on the tang, safety
  k.add('fCase', profile([[0.05, 0.012], [hz + 0.006, 0.012, 0.004], [hz, 0.004, 0.003], [hz, hy - 0.006, 0.006], [hz + 0.012, hy - 0.016, 0.006], [0.02, -0.044, 0.006], [0.05, -0.036, 0.004]], W, { bevel: 0.0028, curve: 5 }));
  for (const s of [-1, 1]) k.add('fCase', lathe([[0, 0], [0.0125, 0], [0.0125, 0.006], [0.0, 0.012]], 0, 0, 22).rotateX(Math.PI).translate(s * 0.0115, 0.0, hz + 0.006)); // fences
  k.add('fCase', profile([[0.05, 0.012], [0.14, 0.0], [0.14, -0.006], [0.05, 0.004]], 0.014, { bevel: 0.0012 })); // top tang
  k.add('blued', profile([[0.03, 0.013], [0.068, 0.018, 0.004], [0.072, 0.014, 0.002], [0.04, 0.012]], 0.009, { bevel: 0.0012 })); // top lever
  k.add('blued', box(0.008, 0.004, 0.012, 0, 0.004, 0.092, 0.0012)); // tang safety
  k.add('blued', pin(0.006, W + 0.002, 0, hy, hz + 0.006, 18)); // hinge pin
  const trigger = k.part('trigger', { x: 0, y: -0.042, z: 0.01 });
  for (const dz of [0, 0.014]) k.add('steel', profile([[0.006 + dz, -0.04], [0.004 + dz, -0.05], [-0.004 + dz, -0.06, 0.004], [0.0 + dz, -0.063], [0.01 + dz, -0.05, 0.003], [0.012 + dz, -0.04]], 0.005, { bevel: 0.0008 }), trigger);
  k.in(k.root);
  k.add('fCase', profile([[0.048, -0.04], [-0.024, -0.042], [-0.032, -0.05, 0.004], [-0.03, -0.068, 0.008], [-0.02, -0.074, 0.004], [0.056, -0.07, 0.006], [0.066, -0.06]], 0.012, {
    holes: [[[0.042, -0.046, 0.003], [-0.022, -0.048, 0.003], [-0.024, -0.064, 0.006], [-0.016, -0.068, 0.003], [0.052, -0.066, 0.004], [0.058, -0.06]]], bevel: 0.0012,
  }));
  // ---- semi-pistol-grip stock with checkered wrist panels and a horn-coloured butt plate
  k.add('fStock', stock({ z0: 0.05, z1: 0.43, topWrist: 0.01, topHeel: -0.018, botWrist: -0.04, botToe: -0.13, wWrist: 0.034, wButt: 0.044, wristAt: 0.24, nose: 0.004 }));
  k.add('fHorn', buttPlate(0.428, -0.016, -0.134, 0.045, 0.008));
  swivel(k, 0.36, -0.12);
  // ---- the barrels: hinge on the action, drop open; shells ride in the chambers with the barrels
  const breech = k.part('breech', { x: 0, y: hy, z: hz + 0.006 });
  const bz0 = hz, bz1 = -0.6, br = 0.0118;
  for (const s of [-1, 1]) barrel(k, 'fBbl', [[br + 0.0012, bz0], [br + 0.0012, bz0 - 0.03], [br, bz0 - 0.08], [br - 0.0016, bz1]], 0, 0.0094, s * 0.0118, 24, breech);
  k.add('fBbl', body([{ z: bz0 - 0.004, top: 0.0135, bot: 0.006, w: 0.012, n: 2 }, { z: bz1 + 0.002, top: 0.0118, bot: 0.006, w: 0.01, n: 2 }], { per: 1, cap: 0.02 }), breech); // top rib
  k.add('fBbl', body([{ z: bz0 - 0.05, top: -0.006, bot: -0.0125, w: 0.01, n: 2 }, { z: bz1 + 0.002, top: -0.006, bot: -0.011, w: 0.008, n: 2 }], { per: 1, cap: 0.02 }), breech); // bottom rib
  k.add('fBbl', profile([[bz0, hy + 0.01], [bz0 - 0.03, hy + 0.012], [bz0 - 0.03, hy - 0.006, 0.003], [bz0 - 0.006, hy - 0.008, 0.004]], 0.02, { bevel: 0.0015 }), breech); // lug
  const ys = 0.0175;
  k.in(breech);
  bead(k, bz1 + 0.01, ys, 0.012, 'ivory', 0.0018);
  k.in(k.root);
  // splinter forend under the barrels with its latch
  k.add('fWal', body([
    { z: bz0 - 0.008, top: -0.004, bot: -0.042, w: 0.05, n: 2.8 }, { z: bz0 - 0.08, top: -0.004, bot: -0.038, w: 0.05, n: 2.8 }, { z: bz0 - 0.19, top: -0.004, bot: -0.03, w: 0.046, n: 2.6 }, { z: bz0 - 0.205, top: -0.006, bot: -0.024, w: 0.04, n: 2.4 },
  ], { cap: 0.25 }), breech);
  k.add('fCase', box(0.016, 0.006, 0.05, 0, -0.0425, bz0 - 0.05, 0.0015), breech);
  // two shells in the chambers (extracted backwards when the gun opens)
  const mag = k.part('mag', { x: 0, y: 0, z: bz0 }, breech);
  for (const s of [-1, 1]) shell(k, bz0 + 0.001, 0.07, 0.0092, 0, s * 0.0118, mag, 'oxblood');
  k.in(k.root);
  return {
    kind: 'break', trigger, breech, mag,
    sight: { kind: 'iron', y: ys, zRear: 0.0, zFront: bz1 + 0.01, relief: 0.27 },
    grip: V(0, -0.062, 0.096), fore: V(0, -0.034, -0.17), hip: V(0.15, -0.16, -0.42), length: 1.03,
    muzzle: V(0, 0, bz1 - 0.002), eject: V(0, 0.0, hz + 0.004), magDrop: V(0, 0.12, 1).normalize(), loadPoint: V(0, 0.004, hz + 0.03),
    long: { load: 'breech', breechOpen: 0.55, breechAxis: 'x', round: 'shell' },
  };
}

// --------------------------------------------------------------------------- Vanguard SA-12
export function vanguard(k: K): GunOut {
  k.define('vgPoly', 'vanguard:poly', { color: 0x1c1d1c, metalness: 0.02, roughness: 0.78, wearColor: 0x3b3b38, wear: 0.45, grime: 0.5, scratches: 0.22, grain: 1, scale: 20 });
  k.define('vgGrip', 'vanguard:grip', { color: 0x1a1a1a, metalness: 0.02, roughness: 0.84, wearColor: 0x3a3a38, wear: 0.4, grime: 0.6, scratches: 0.15, grain: 1, scale: 22, checker: 0.6, pitch: 1.8 });
  k.define('vgAlu', 'vanguard:anodised', { color: 0x2a2b2d, metalness: 0.55, roughness: 0.5, wearColor: 0xa4a7ab, wear: 0.55, grime: 0.45, scratches: 0.45, grain: 0.6, scale: 14 });
  const W = 0.04, top = 0.026;
  // ---- aluminium receiver with a full-length rail, bolt handle and bolt release
  k.add('vgAlu', profile([[0.06, -0.034, 0.004], [0.06, top - 0.004, 0.004], [0.052, top, 0.003], [-0.16, top, 0.004], [-0.164, -0.012, 0.004], [-0.15, -0.04, 0.006], [0.04, -0.042, 0.006]], W, { bevel: 0.0028 }));
  k.add('vgAlu', rail(0.05, -0.15, top, 0.021));
  port(k, 'vgAlu', 1, W / 2, 0.006, -0.07, 0.06, 0.018);
  k.mesh(new THREE.PlaneGeometry(0.024, 0.07).rotateX(Math.PI / 2).translate(0, -0.0425, -0.08), darkMat());
  const charge = k.part('charge', { x: W / 2, y: 0.006, z: -0.05 });
  k.add('steel', box(0.008, 0.006, 0.012, W / 2 + 0.003, 0.006, -0.05, 0.0012), charge);
  k.add('steel', lathe([[0, 0], [0.0042, 0], [0.0042, 0.012], [0.0052, 0.014], [0, 0.016]], 0, 0, 12).rotateZ(-Math.PI / 2).translate(W / 2 + 0.006, 0.006, -0.05), charge);
  k.in(k.root);
  k.add('steel', box(0.003, 0.008, 0.014, W / 2 + 0.0012, -0.026, -0.03, 0.0008)); // bolt release
  // ---- side saddle on the left with four spare shells
  k.add('vgPoly', profile([[-0.03, 0.022], [-0.15, 0.022], [-0.15, -0.026, 0.004], [-0.03, -0.026, 0.004]], 0.006, { x: -W / 2 - 0.003, bevel: 0.0012 }));
  // shells stand upright in the carrier, brass heads down
  for (let i = 0; i < 4; i++) {
    const z = -0.052 - i * 0.028;
    const g = new THREE.Group();
    shell(k, 0, 0.07, 0.0092, 0, 0, g, 'olive');
    g.rotation.x = Math.PI / 2; g.position.set(-W / 2 - 0.0152, -0.04, z);
    k.root.add(g);
    k.add('vgPoly', box(0.004, 0.044, 0.006, -W / 2 - 0.0152 - 0.0085, -0.002, z, 0.001));
  }
  // ---- barrel with the gas cylinders under it, magazine tube and cap, sling mount
  barrel(k, 'blued', [[0.012, -0.164], [0.0116, -0.2], [0.0112, -0.54]], 0, 0.0092, 0, 24);
  k.add('steel', rod(0.0108, -0.15, -0.46, -0.026, 0, 18));
  k.add('steel', lathe([[0, -0.46], [0.012, -0.46], [0.0125, -0.47], [0.0125, -0.488], [0.011, -0.494], [0, -0.494]], -0.026, 0, 20));
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; k.add('steel', box(0.0018, 0.0018, 0.012, Math.cos(a) * 0.0124, -0.026 + Math.sin(a) * 0.0124, -0.48, 0.0003)); }
  k.add('steel', profile([[-0.44, 0.012], [-0.456, 0.012], [-0.456, -0.036, 0.004], [-0.44, -0.036, 0.004]], 0.03, { holes: [ngon(-0.448, -0.026, 0.0104, 14), ngon(-0.448, 0.0, 0.0108, 14)], bevel: 0.0014 }));
  // ---- ghost-ring rear on the rail, protected front post on the barrel
  const ys = 0.058;
  k.add('steel', profile([[0.04, top + 0.008], [0.014, top + 0.008], [0.02, ys - 0.01, 0.003], [0.036, ys - 0.01, 0.003]], 0.026, { bevel: 0.0012 }));
  aperture(k, 0.028, ys, ys - 0.01, 0.0042, 0.0085, 'steel', true);
  k.add('steel', profile([[-0.5, 0.01], [-0.52, 0.01], [-0.52, ys - 0.012, 0.003], [-0.5, ys - 0.012, 0.003]], 0.012, { bevel: 0.0012 }));
  frontPost(k, -0.51, ys, ys - 0.013, 'blued', 0.0026, 0.0072);
  k.mesh(new THREE.CircleGeometry(0.0009, 10).translate(0, ys - 0.002, -0.5068), paintMat(0x7dff9a, 1.0));
  // ---- polymer forend with grip texture, pistol-grip stock with adjustable cheek riser
  k.add('vgPoly', body([
    { z: -0.168, top: 0.004, bot: -0.046, w: 0.05, n: 2.8 }, { z: -0.24, top: 0.006, bot: -0.048, w: 0.052, n: 2.8 },
    { z: -0.38, top: 0.006, bot: -0.046, w: 0.05, n: 2.8 }, { z: -0.43, top: 0.004, bot: -0.04, w: 0.046, n: 2.6 },
  ], { cap: 0.1 }));
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) k.add('vgPoly', box(0.002, 0.03, 0.006, s * 0.0262, -0.02, -0.22 - i * 0.017, 0.0008));
  const trigger = triggerGroup(k, 0.036, -0.04, 'vgPoly', 0.05);
  k.add('vgGrip', pistolGrip(0.07, -0.038, 0.098, 0.28, 0.0148, 0.018));
  k.add('vgPoly', profile([[0.06, 0.016], [0.36, 0.012, 0.006], [0.37, 0.006, 0.004], [0.37, -0.118, 0.008], [0.35, -0.12, 0.006], [0.2, -0.064, 0.01], [0.13, -0.06, 0.012], [0.1, -0.08, 0.01], [0.075, -0.04]], 0.04, {
    holes: [[[0.2, -0.004, 0.008], [0.34, -0.004, 0.008], [0.34, -0.084, 0.008], [0.22, -0.04, 0.008]]], bevel: 0.004,
  }));
  k.add('vgPoly', body([{ z: 0.16, top: 0.034, bot: 0.012, w: 0.03, n: 3.4 }, { z: 0.3, top: 0.036, bot: 0.012, w: 0.032, n: 3.4 }], { per: 1, cap: 0.2 }));
  k.add('rubber', profile([[0.368, 0.012, 0.006], [0.384, 0.012, 0.006], [0.384, -0.12, 0.008], [0.368, -0.12, 0.006]], 0.044, { bevel: 0.003 }));
  swivel(k, 0.3, -0.096, -1);
  return {
    kind: 'tubeAuto', trigger, charge,
    sight: { kind: 'aperture', y: ys, zRear: 0.028, zFront: -0.51, relief: 0.13 },
    grip: V(0, -0.078, 0.084), fore: V(0, -0.05, -0.29), hip: V(0.15, -0.16, -0.42), length: 0.93,
    muzzle: V(0, 0, -0.544), eject: V(W / 2 + 0.002, 0.006, -0.07), loadPoint: V(0, -0.046, -0.08), chargeKnob: V(W / 2 + 0.012, 0.006, -0.05),
    long: { load: 'port', round: 'shell' },
  };
}

// ------------------------------------------------------------------------------- Deadwood 10
export function deadwood(k: K): GunOut {
  const dwWood = { color: 0x3a1e10, metalness: 0, roughness: 0.4, wearColor: 0x6e4428, wear: 0.5, grime: 0.45, scratches: 0.2, grain: 0.9, scale: 7, vein: 0.95, veinAlongZ: true, checker: 1, pitch: 1.1 };
  k.define('dwStock', 'deadwood:stock', { ...dwWood, panel: [0.114, -0.018, 0.042, 0.018, -0.12] });
  k.define('dwFore', 'deadwood:forend', { ...dwWood, panel: [-0.21, -0.028, 0.06, 0.01, 0] });
  k.define('dwEng', 'deadwood:engraved', { color: 0x6c6d70, metalness: 1, roughness: 0.34, wearColor: 0x5c5853, wear: 0.3, grime: 0.35, scratches: 0.25, grain: 0.35, scale: 12, engrave: 1, pitch: 1.05 });
  k.define('dwBbl', 'deadwood:barrel', { color: 0x15171a, metalness: 0.92, roughness: 0.3, wearColor: 0x8e949c, wear: 0.5, grime: 0.3, scratches: 0.4, grain: 0.4, scale: 11 });
  const W = 0.042, top = 0.02;
  // ---- engraved receiver: round-backed frame, gold-lined panel borders, open top for loading
  k.add('dwEng', profile([[0.054, -0.006, 0.006], [0.046, top, 0.008], [0.02, top + 0.002, 0.004], [-0.104, top, 0.004], [-0.11, top - 0.012, 0.004], [-0.11, -0.04, 0.004], [-0.06, -0.044, 0.006], [0.03, -0.044, 0.008]], W, { bevel: 0.003, curve: 5 }));
  for (const s of [-1, 1]) {
    k.add('gold', profile([[0.03, 0.014, 0.008], [-0.098, 0.014, 0.004], [-0.098, -0.036, 0.004], [0.03, -0.036, 0.008]], 0.0006, { x: s * (W / 2 + 0.0003), holes: [[[0.028, 0.012, 0.007], [-0.096, 0.012, 0.003], [-0.096, -0.034, 0.003], [0.028, -0.034, 0.007]]], bevel: 0.0001 }));
    screw(k, 'dwEng', s, -0.02, -0.092, s * (W / 2 + 0.0002), 0.0028);
  }
  k.mesh(new THREE.PlaneGeometry(0.028, 0.07).rotateX(-Math.PI / 2).translate(0, top + 0.0022, -0.05), darkMat());
  // ---- rolling breech block (rides back when the lever opens) with its hammer spur
  const bolt = k.part('bolt', { x: 0, y: 0.0, z: -0.02 });
  k.add('dwBbl', profile([[0.04, top - 0.002], [-0.1, top - 0.002], [-0.1, top + 0.0045, 0.002], [0.02, top + 0.0045, 0.004], [0.04, top + 0.002, 0.004]], 0.03, { bevel: 0.0014 }), bolt);
  k.add('dwBbl', profile([[0.04, top + 0.002], [0.05, top + 0.0045, 0.002], [0.058, top + 0.0052, 0.002], [0.056, top + 0.002]], 0.007, { bevel: 0.001 }), bolt);
  k.in(k.root);
  // ---- lever with a big loop around the trigger, pivoting at the front of the frame
  const lp = { y: -0.038, z: -0.034 };
  const lever = k.part('lever', { x: 0, ...lp });
  k.add('dwBbl', profile([
    [-0.034, -0.032], [-0.03, -0.048, 0.004], [0.04, -0.05, 0.004], [0.058, -0.056, 0.006], [0.07, -0.076, 0.012], [0.06, -0.094, 0.012], [0.018, -0.094, 0.012], [0.006, -0.08, 0.01], [-0.026, -0.048, 0.004], [-0.04, -0.04],
  ], 0.01, { holes: [[[0.016, -0.06, 0.006], [0.058, -0.066, 0.006], [0.058, -0.084, 0.008], [0.022, -0.086, 0.008], [0.012, -0.074, 0.006]]], bevel: 0.0016 }), lever);
  k.in(k.root);
  k.add('dwBbl', pin(0.0042, W + 0.002, 0, lp.y, lp.z, 14));
  const trigger = k.part('trigger', { x: 0, y: -0.044, z: 0.0 });
  k.add('gold', profile([[0.004, -0.044], [0.002, -0.052], [-0.006, -0.062, 0.004], [-0.002, -0.065], [0.008, -0.052, 0.003], [0.01, -0.044]], 0.005, { bevel: 0.0008 }), trigger);
  k.in(k.root);
  // ---- round barrel with magazine tube and the band, brass bead
  barrel(k, 'dwBbl', [[0.0145, -0.11], [0.014, -0.15], [0.0128, -0.58]], 0.0, 0.0105, 0, 26);
  k.add('dwBbl', rod(0.0115, -0.11, -0.47, -0.028, 0, 18));
  k.add('dwBbl', lathe([[0, -0.47], [0.0118, -0.47], [0.012, -0.478], [0.01, -0.484], [0, -0.484]], -0.028, 0, 16));
  band(k, 'dwBbl', -0.45, 0.012, 0.0148, -0.04, 0.032, { y: 0, r: 0.0128 });
  const ys = 0.0262;
  k.add('dwBbl', profile([[-0.55, 0.0118], [-0.578, 0.0118], [-0.578, ys - 0.0035, 0.002], [-0.565, ys - 0.0035, 0.002]], 0.004, { bevel: 0.0006 })); // front sight ramp
  bead(k, -0.57, ys, ys - 0.0035);
  // ---- walnut forend around the tube, checkered pistol-grip stock with a cap and a recoil pad
  k.add('dwFore', body([
    { z: -0.114, top: -0.008, bot: -0.044, w: 0.046, n: 2.6 }, { z: -0.18, top: -0.01, bot: -0.046, w: 0.048, n: 2.6 }, { z: -0.3, top: -0.012, bot: -0.044, w: 0.044, n: 2.6 }, { z: -0.33, top: -0.012, bot: -0.04, w: 0.04, n: 2.4 },
  ], { cap: 0.2 }));
  k.add('dwStock', stock({ z0: 0.05, z1: 0.43, topWrist: 0.012, topHeel: -0.018, botWrist: -0.042, botToe: -0.132, wWrist: 0.034, wButt: 0.045, wristAt: 0.25, nose: 0.004 }));
  k.add('rubber', buttPlate(0.428, -0.016, -0.136, 0.046, 0.014));
  swivel(k, 0.37, -0.122);
  return {
    kind: 'lever', trigger, lever, bolt,
    sight: { kind: 'iron', y: ys, zRear: 0.0, zFront: -0.57, relief: 0.26 },
    grip: V(0, -0.066, 0.07), fore: V(0, -0.05, -0.22), hip: V(0.15, -0.16, -0.42), length: 1.03,
    muzzle: V(0, 0, -0.584), eject: V(0, top + 0.004, -0.05), loadPoint: V(0, top + 0.01, -0.05), boltKnob: V(0.0, -0.085, 0.04),
    long: { load: 'top', leverOpen: 0.75, boltTravel: 0.045, round: 'shell' },
  };
}
