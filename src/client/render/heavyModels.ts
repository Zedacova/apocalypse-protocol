import * as THREE from 'three';
import type { GunOut } from './weaponModels';
import { frontPost, lensMat, paintMat, rearNotch, rifleGrip, triggerGroup } from './weaponModels';
import { hollow } from './gunKit';
import { screw } from './revolverModels';
import {
  V, barrel, bipod, body, box, cartridge, darkMat, lathe, ngon, pin, pistolGrip, port, profile, rod, swivel,
  type K, type P,
} from './longGunKit';

/**
 * Heavy weapons of the arsenal expansion: RK-84 recoilless launcher (breech swings open to load),
 * Bulwark P-47 (pan magazine on top) and Ravager GPMG (belt-fed, hinged feed cover).
 * Bore axis on y = 0.
 */

/** Perforated jacket made of flat panels around the bore (n sides, radius to the flats). */
function panelJacket(k: K, fin: string, z0: number, z1: number, r: number, n: number, holeR: number, pitch: number, into?: THREE.Object3D) {
  const half = r * Math.tan(Math.PI / n) + 0.0004;
  for (let s = 0; s < n; s++) {
    const holes: P[][] = [];
    if (s % 2 === 0) for (let z = z0 - pitch * 0.7; z > z1 + pitch * 0.5; z -= pitch) holes.push(ngon(z, 0, holeR, 14));
    const g = profile([[z0, -half], [z1, -half], [z1, half], [z0, half]], 0.0018, { x: r, holes, bevel: 0.0004 });
    g.rotateZ((s / n) * Math.PI * 2);
    k.add(fin, g, into);
  }
}

// ---------------------------------------------------------------------------------- RK-84 Bazuca
export function bazooka(k: K): GunOut {
  k.define('bzTube', 'bazooka:tube', { color: 0x3a3f2e, metalness: 0.25, roughness: 0.7, wearColor: 0x84877e, wear: 0.55, grime: 0.7, scratches: 0.55, grain: 0.9, scale: 16 });
  k.define('bzSteel', 'bazooka:steel', { color: 0x232426, metalness: 0.8, roughness: 0.45, wearColor: 0x9a9da3, wear: 0.6, grime: 0.55, scratches: 0.45, grain: 0.5, scale: 11 });
  k.define('bzWar', 'bazooka:warhead', { color: 0x4a4f3a, metalness: 0.2, roughness: 0.6, wearColor: 0x8a8c80, wear: 0.3, grime: 0.5, scratches: 0.3, grain: 0.6, scale: 14 });
  const R = 0.046, zb = 0.3, zm = -0.62;
  // ---- the launch tube with its rifled liner, clamp bands, front heat guard
  barrel(k, 'bzTube', [[R, zb], [R, zm + 0.016], [R + 0.0026, zm + 0.01], [R + 0.0026, zm]], 0, 0.0415, 0, 36);
  for (const z of [0.22, -0.04, -0.3]) k.add('bzSteel', hollow(R + 0.004, R - 0.001, z + 0.009, z - 0.009, 0, 0, 36));
  k.add('rubber', hollow(R + 0.007, R - 0.001, -0.5, -0.585, 0, 0, 36));
  for (let i = 0; i < 6; i++) k.add('rubber', hollow(R + 0.0085, R + 0.006, -0.508 - i * 0.0135, -0.514 - i * 0.0135, 0, 0, 36));
  // ---- venturi breech: hinged on the left, swings out to load from behind
  const breech = k.part('breech', { x: -R - 0.008, y: 0, z: zb + 0.012 });
  k.add('bzSteel', lathe([[0.0415, zb], [R + 0.003, zb], [R + 0.003, zb + 0.034], [0.05, zb + 0.05], [0.06, zb + 0.13], [0.063, zb + 0.142], [0.056, zb + 0.142], [0.04, zb + 0.06], [0.034, zb + 0.04], [0.0415, zb + 0.02]], 0, 0, 36), breech);
  k.mesh(new THREE.CircleGeometry(0.0345, 28).translate(0, 0, zb + 0.04), darkMat(), breech);
  k.add('bzSteel', box(0.022, 0.016, 0.03, R + 0.006, 0, zb + 0.02, 0.003), breech);
  k.add('bzSteel', rod(0.005, zb + 0.02, zb + 0.07, 0, R + 0.018, 12), breech); // latch handle
  k.add('rubber', new THREE.SphereGeometry(0.009, 14, 10).scale(1, 1, 1.4).translate(R + 0.018, 0, zb + 0.074), breech);
  k.in(k.root);
  k.add('bzSteel', profile([[zb + 0.03, 0.018], [zb - 0.02, 0.018], [zb - 0.02, -0.018, 0.004], [zb + 0.03, -0.018, 0.004]], 0.014, { x: -R - 0.006, bevel: 0.0016 }));
  k.add('bzSteel', new THREE.CylinderGeometry(0.0045, 0.0045, 0.05, 14).translate(-R - 0.008, 0, zb + 0.012)); // hinge pin
  // ---- shoulder rest, pistol grip with trigger housing, forward grip
  k.add('rubber', profile([[0.28, -R + 0.006], [0.1, -R + 0.006], [0.1, -R - 0.02, 0.008], [0.14, -R - 0.05, 0.012], [0.27, -R - 0.05, 0.012], [0.29, -R - 0.03, 0.008]], 0.052, { bevel: 0.006, curve: 5 }));
  k.add('bzSteel', profile([[0.06, -R + 0.004], [-0.07, -R + 0.004], [-0.07, -R - 0.014, 0.004], [-0.04, -R - 0.02, 0.004], [0.06, -R - 0.02, 0.004]], 0.03, { bevel: 0.0018 }));
  const trigger = triggerGroup(k, -0.002, -R - 0.02, 'bzSteel', 0.05);
  rifleGrip(k, 0.04, -R - 0.022, 'polymer', 0.24, 0.11, 0.034);
  k.add('bzSteel', profile([[-0.21, -R + 0.004], [-0.27, -R + 0.004], [-0.27, -R - 0.012, 0.004], [-0.21, -R - 0.012, 0.004]], 0.026, { bevel: 0.0016 }));
  k.add('polymer', pistolGrip(-0.24, -R - 0.01, 0.1, -0.06, 0.015, 0.018));
  swivel(k, 0.2, -R - 0.002, -1);
  swivel(k, -0.45, -R - 0.002, -1);
  // ---- 3x telescope on a bracket over the tube, folding battle sights
  const ys = R + 0.04;
  k.add('bzSteel', profile([[0.11, R - 0.004], [0.0, R - 0.004], [0.0, ys - 0.013, 0.004], [0.11, ys - 0.013, 0.004]], 0.02, { holes: [[[0.09, R + 0.006, 0.004], [0.02, R + 0.006, 0.004], [0.02, ys - 0.02, 0.004], [0.09, ys - 0.02, 0.004]]], bevel: 0.0016 }));
  k.add('bzSteel', lathe([[0.009, 0.16], [0.0145, 0.16], [0.0155, 0.15], [0.013, 0.13], [0.013, -0.02], [0.0175, -0.04], [0.0175, -0.06], [0.0155, -0.06]], ys, 0, 26));
  k.add('rubber', lathe([[0.0145, 0.16], [0.0175, 0.16], [0.0195, 0.19], [0.0165, 0.19]], ys, 0, 24));
  k.add('bzSteel', lathe([[0, 0], [0.007, 0], [0.007, 0.01], [0, 0.011]], 0, 0, 16).rotateX(-Math.PI / 2).translate(0, ys + 0.012, 0.06));
  k.mesh(new THREE.CircleGeometry(0.0155, 22).translate(0, ys, -0.058), lensMat());
  k.mesh(new THREE.CircleGeometry(0.0095, 18).translate(0, ys, 0.158), lensMat());
  k.add('bzSteel', profile([[-0.42, R - 0.004], [-0.44, R - 0.004], [-0.44, R + 0.012, 0.003], [-0.42, R + 0.012, 0.003]], 0.012, { bevel: 0.001 }));
  frontPost(k, -0.43, R + 0.022, R + 0.011, 'bzSteel', 0.003, 0.009);
  // ---- the HE round sitting in the tube (warhead nose visible down the muzzle), slides out the breech
  const mag = k.part('mag', { x: 0, y: 0, z: 0 });
  k.add('bzWar', lathe([[0, -0.5], [0.012, -0.495], [0.03, -0.46], [0.039, -0.42], [0.04, -0.3], [0.036, -0.29], [0, -0.29]], 0, 0, 28), mag);
  k.mesh(new THREE.CylinderGeometry(0.0402, 0.0402, 0.012, 28).rotateX(Math.PI / 2).translate(0, 0, -0.33), paintMat(0xb08a2a), mag);
  k.add('bzSteel', lathe([[0, -0.29], [0.03, -0.29], [0.03, 0.18], [0.036, 0.2], [0.036, 0.26], [0, 0.26]], 0, 0, 22), mag);
  for (let f = 0; f < 6; f++) k.add('bzSteel', box(0.002, 0.016, 0.05, 0, 0.038, 0.225, 0.0004).rotateZ((f / 6) * Math.PI * 2), mag);
  k.in(k.root);
  return {
    kind: 'rocket', trigger, mag, breech,
    sight: { kind: 'scope', y: ys, zRear: 0.19, zFront: -0.06, relief: 0.06 },
    grip: V(0, -R - 0.08, 0.05), fore: V(0, -R - 0.07, -0.23), hip: V(0.17, -0.2, -0.44), length: 1.08,
    muzzle: V(0, 0, zm - 0.002), eject: V(0, 0, zb + 0.16), magDrop: V(0, 0, 1), loadPoint: V(0, 0, zb + 0.2),
    long: { load: 'breech', breechOpen: 1.35, breechAxis: 'y', round: 'magnum' },
    handling: { flash: 0.9 },
  };
}

// ---------------------------------------------------------------------------------- Bulwark P-47
export function bulwark(k: K): GunOut {
  k.define('buSteel', 'bulwark:steel', { color: 0x222326, metalness: 0.82, roughness: 0.46, wearColor: 0x9a9da3, wear: 0.75, grime: 0.6, scratches: 0.55, grain: 0.6, scale: 11 });
  k.define('buWood', 'bulwark:wood', { color: 0x48250f, metalness: 0, roughness: 0.55, wearColor: 0x8e5c38, wear: 0.75, grime: 0.7, scratches: 0.45, grain: 1, scale: 7, vein: 0.75, veinAlongZ: true });
  k.define('buPan', 'bulwark:pan', { color: 0x2c302a, metalness: 0.6, roughness: 0.55, wearColor: 0x8a8c84, wear: 0.6, grime: 0.6, scratches: 0.5, grain: 0.7, scale: 13 });
  const W = 0.046;
  // ---- cylindrical receiver with its trunnion, charging slot, perforated jacket, cone flash hider
  k.add('buSteel', lathe([[0, 0.13], [0.024, 0.13], [0.0275, 0.122], [0.0275, -0.1], [0.032, -0.104], [0.032, -0.128], [0, -0.128]], 0, 0, 30));
  k.add('buSteel', profile([[0.1, -0.012], [-0.1, -0.012], [-0.1, -0.04, 0.004], [0.08, -0.04, 0.004], [0.1, -0.03]], W - 0.008, { bevel: 0.002 }));
  port(k, 'buSteel', 1, 0.0275, -0.004, 0.02, 0.07, 0.012);
  barrel(k, 'buSteel', [[0.0125, -0.128], [0.012, -0.2], [0.0108, -0.5]], 0, 0.0039, 0, 20);
  panelJacket(k, 'buSteel', -0.128, -0.45, 0.026, 8, 0.0055, 0.03);
  k.add('buSteel', lathe([[0.0115, -0.45], [0.0285, -0.45], [0.0285, -0.462], [0.0115, -0.462]], 0, 0, 30));
  k.add('buSteel', lathe([[0.008, -0.462], [0.0125, -0.462], [0.0245, -0.56], [0.0215, -0.562], [0.0095, -0.47], [0.008, -0.468]], 0, 0, 26));
  // ---- tall sights clearing the pan: rear tower on the receiver, front post with ears on the jacket ring
  const ys = 0.078;
  k.add('buSteel', profile([[0.128, 0.018], [0.1, 0.018], [0.104, ys - 0.012, 0.004], [0.124, ys - 0.012, 0.004]], 0.022, { bevel: 0.0014 }));
  rearNotch(k, 0.114, ys, ys - 0.013, 'buSteel', 0.0034, 0.0065, 0.0045, 0.008);
  k.add('buSteel', profile([[-0.446, 0.024], [-0.466, 0.024], [-0.462, ys - 0.012, 0.004], [-0.45, ys - 0.012, 0.004]], 0.014, { bevel: 0.0012 }));
  frontPost(k, -0.456, ys, ys - 0.013, 'buSteel', 0.0026, 0.009);
  // ---- charging handle (right), trigger, wooden stock with an integral grip
  const charge = k.part('charge', { x: 0.03, y: -0.004, z: -0.02 });
  k.add('steel', lathe([[0, 0], [0.006, 0], [0.007, 0.006], [0.006, 0.02], [0, 0.022]], 0, 0, 14).rotateZ(-Math.PI / 2).translate(0.026, -0.004, -0.02), charge);
  k.in(k.root);
  const trigger = triggerGroup(k, 0.1, -0.04, 'buSteel', 0.05);
  k.add('buWood', profile([
    [0.128, 0.016], [0.2, 0.012, 0.01], [0.44, 0.0, 0.008], [0.452, -0.004, 0.004], [0.452, -0.124, 0.008], [0.43, -0.128, 0.006], [0.3, -0.076, 0.02], [0.226, -0.074, 0.012], [0.2, -0.12, 0.008], [0.166, -0.124, 0.008], [0.148, -0.06, 0.01], [0.128, -0.04],
  ], 0.042, { bevel: 0.006, curve: 6 }));
  k.add('buSteel', profile([[0.452, 0.0], [0.462, 0.0], [0.462, -0.128, 0.004], [0.452, -0.128]], 0.044, { bevel: 0.002 }));
  for (const s of [-1, 1]) screw(k, 'buSteel', s, -0.024, 0.06, s * ((W - 0.008) / 2 + 0.0002), 0.0028);
  bipod(k, 'buSteel', -0.43, -0.026, 0.22, 0.014);
  // ---- 47-round pan magazine on top: dished disc, ribs, centre latch, feed neck into the receiver
  const pz = -0.016, py = 0.03;
  const mag = k.part('mag', { x: 0, y: py, z: pz });
  const pan: [number, number][] = [[0, 0], [0.108, 0], [0.114, 0.004], [0.114, 0.018], [0.106, 0.024], [0.034, 0.03], [0.022, 0.036], [0, 0.036]];
  k.add('buPan', lathe(pan, 0, 0, 48).rotateX(-Math.PI / 2).translate(0, py, pz), mag);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    k.add('buPan', box(0.004, 0.003, 0.066, 0, 0, 0, 0.0008).translate(0, py + 0.0275, -0.066).applyMatrix4(new THREE.Matrix4().makeRotationY(a)).translate(0, 0, pz), mag);
  }
  k.add('buPan', new THREE.TorusGeometry(0.1, 0.0022, 6, 48).rotateX(Math.PI / 2).translate(0, py + 0.022, pz), mag);
  k.add('steel', lathe([[0, 0], [0.012, 0], [0.012, 0.006], [0.004, 0.01], [0, 0.01]], 0, 0, 18).rotateX(-Math.PI / 2).translate(0, py + 0.035, pz), mag);
  k.add('steel', box(0.006, 0.004, 0.03, 0, py + 0.046, pz, 0.001), mag);
  k.add('buPan', box(0.024, py - 0.014, 0.05, 0, (py + 0.014) / 2 + 0.004, pz, 0.002), mag);
  k.in(k.root);
  return {
    kind: 'lmg', trigger, charge, mag,
    sight: { kind: 'iron', y: ys, zRear: 0.114, zFront: -0.456, relief: 0.2 },
    grip: V(0, -0.086, 0.19), fore: V(0, -0.02, -0.22), hip: V(0.16, -0.19, -0.44), length: 1.08,
    muzzle: V(0, 0, -0.564), eject: V(0, -0.044, 0.01), magDrop: V(0, 1, 0), chargeKnob: V(0.046, -0.004, -0.02),
  };
}

// --------------------------------------------------------------------------------- Ravager GPMG
export function ravager(k: K): GunOut {
  k.define('rvSteel', 'ravager:stamped', { color: 0x262729, metalness: 0.75, roughness: 0.52, wearColor: 0x9a9da3, wear: 0.65, grime: 0.6, scratches: 0.55, grain: 0.7, scale: 12 });
  k.define('rvBake', 'ravager:bakelite', { color: 0x1f1812, metalness: 0.02, roughness: 0.5, wearColor: 0x4a3626, wear: 0.5, grime: 0.55, scratches: 0.35, grain: 0.8, scale: 10 });
  k.define('rvBox', 'ravager:box', { color: 0x3c4130, metalness: 0.35, roughness: 0.66, wearColor: 0x84877e, wear: 0.55, grime: 0.6, scratches: 0.5, grain: 0.8, scale: 14 });
  const top = 0.03, bot = -0.036, W = 0.05;
  // ---- stamped receiver with rivets and the barrel-change latch
  k.add('rvSteel', profile([[0.15, bot + 0.006, 0.004], [0.15, top - 0.004, 0.004], [0.142, top, 0.003], [-0.13, top, 0.003], [-0.13, bot, 0.003], [0.12, bot, 0.004]], W, { bevel: 0.0026 }));
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) k.add('rvSteel', lathe([[0, 0], [0.0022, 0], [0.0018, 0.0008], [0, 0.0011]], 0, 0, 10).rotateY(s * Math.PI / 2).translate(s * (W / 2), -0.024, 0.12 - i * 0.045));
  port(k, 'rvSteel', 1, W / 2, 0.0, 0.0, 0.08, 0.016);
  k.add('rvSteel', profile([[-0.11, 0.012], [-0.14, 0.012], [-0.14, -0.012, 0.004], [-0.11, -0.012, 0.004]], 0.008, { x: W / 2 + 0.004, bevel: 0.0014 }));
  // ---- hinged feed cover over the feed tray (opens upward from the front)
  const cover = k.part('cover', { x: 0, y: top, z: 0.13 });
  k.add('rvSteel', profile([[0.13, top - 0.001], [-0.11, top - 0.001], [-0.112, top + 0.012, 0.004], [-0.04, top + 0.016, 0.006], [0.1, top + 0.016, 0.006], [0.13, top + 0.008, 0.004]], W + 0.002, { bevel: 0.0024 }), cover);
  for (let i = 0; i < 5; i++) k.add('rvSteel', box(W + 0.003, 0.002, 0.008, 0, top + 0.012, 0.08 - i * 0.035, 0.0005), cover);
  k.add('steel', box(0.012, 0.006, 0.014, 0, top + 0.018, 0.116, 0.002), cover); // latch
  k.in(k.root);
  k.add('rvSteel', pin(0.004, W + 0.004, 0, top, 0.13, 14));
  // ---- the left feed tray mouth where the belt enters
  k.add('rvSteel', profile([[0.02, 0.022], [-0.06, 0.022], [-0.06, -0.004, 0.003], [0.02, -0.004, 0.003]], 0.012, { x: -W / 2 - 0.006, bevel: 0.0016 }));
  // ---- barrel jacket: side plates with long oval cuts, top and bottom skins, muzzle booster
  const jz0 = -0.13, jz1 = -0.52, jt = 0.022, jb = -0.026;
  const ovals: P[][] = [];
  for (let i = 0; i < 6; i++) { const z = jz0 - 0.03 - i * 0.06; ovals.push([[z, 0.008, 0.006], [z - 0.042, 0.008, 0.006], [z - 0.042, -0.012, 0.006], [z, -0.012, 0.006]]); }
  for (const s of [-1, 1]) k.add('rvSteel', profile([[jz0, jt], [jz1, jt - 0.004], [jz1, jb + 0.004], [jz0, jb]], 0.002, { x: s * 0.021, holes: ovals, bevel: 0.0005 }));
  k.add('rvSteel', body([{ z: jz0, top: jt + 0.002, bot: jt - 0.004, w: 0.044, n: 3 }, { z: jz1, top: jt - 0.002, bot: jt - 0.008, w: 0.042, n: 3 }], { per: 1, cap: 0.02 }));
  k.add('rvSteel', body([{ z: jz0, top: jb + 0.004, bot: jb - 0.002, w: 0.044, n: 3 }, { z: jz1, top: jb + 0.008, bot: jb + 0.002, w: 0.042, n: 3 }], { per: 1, cap: 0.02 }));
  barrel(k, 'steel', [[0.0125, jz0], [0.012, -0.2], [0.0108, -0.6]], 0, 0.004, 0, 20);
  k.add('rvSteel', lathe([[0.011, jz1], [0.022, jz1], [0.024, jz1 - 0.012], [0.019, jz1 - 0.07], [0.0145, jz1 - 0.082], [0.011, jz1 - 0.082]], 0, 0, 28));
  // ---- sights: folding front post on the jacket, rear leaf on the receiver
  const ys = 0.058;
  k.add('rvSteel', profile([[-0.49, jt], [-0.51, jt - 0.002], [-0.508, ys - 0.012, 0.003], [-0.494, ys - 0.012, 0.003]], 0.012, { bevel: 0.0012 }));
  frontPost(k, -0.501, ys, ys - 0.013, 'rvSteel', 0.0026, 0.008);
  k.add('rvSteel', profile([[-0.106, top], [-0.13, top], [-0.128, ys - 0.01, 0.003], [-0.11, ys - 0.01, 0.003]], 0.026, { bevel: 0.0012 }));
  rearNotch(k, -0.118, ys, ys - 0.011, 'rvSteel', 0.0036, 0.007, 0.0045, 0.008);
  // ---- charging handle, bakelite grip and stock with a steel butt cap, trigger
  const charge = k.part('charge', { x: W / 2, y: 0.002, z: -0.04 });
  k.add('steel', box(0.016, 0.01, 0.016, W / 2 + 0.006, 0.002, -0.04, 0.003), charge);
  k.add('rvBake', lathe([[0, 0], [0.006, 0], [0.0068, 0.012], [0.005, 0.018], [0, 0.018]], 0, 0, 14).rotateZ(-Math.PI / 2).translate(W / 2 + 0.012, 0.002, -0.04), charge);
  k.in(k.root);
  const trigger = triggerGroup(k, 0.07, bot, 'rvSteel', 0.05);
  rifleGrip(k, 0.11, bot - 0.002, 'polymer', 0.3, 0.1, 0.034);
  k.add('rvBake', profile([[0.15, top - 0.004], [0.43, 0.016, 0.006], [0.442, 0.012, 0.004], [0.442, -0.108, 0.008], [0.42, -0.112, 0.006], [0.3, -0.07, 0.016], [0.2, -0.04, 0.01], [0.15, bot]], 0.044, { bevel: 0.006, curve: 6 }));
  k.add('rvSteel', profile([[0.44, 0.014], [0.452, 0.014], [0.452, -0.112, 0.004], [0.44, -0.112]], 0.046, { bevel: 0.002 }));
  bipod(k, 'rvSteel', -0.48, jb - 0.002, 0.22, 0.016);
  // ---- ammunition box hung on the left with the belt rising into the feed tray
  const mag = k.part('mag', { x: -0.06, y: -0.07, z: -0.02 });
  k.add('rvBox', box(0.06, 0.11, 0.13, -0.06, -0.1, -0.02, 0.004), mag);
  k.add('rvBox', box(0.064, 0.01, 0.134, -0.06, -0.044, -0.02, 0.002), mag);
  for (const z of [-0.05, 0.01]) k.add('rvBox', box(0.062, 0.1, 0.004, -0.06, -0.1, z, 0.001), mag);
  k.add('steel', new THREE.TorusGeometry(0.018, 0.0028, 8, 20, Math.PI).rotateY(Math.PI / 2).translate(-0.06, -0.04, -0.02), mag);
  for (let i = 0; i < 8; i++) {
    const t = i / 7, a = -0.3 + t * 1.1;
    const x = -0.034 + Math.sin(a) * 0.008, y = -0.046 + t * 0.06;
    cartridge(k, 0.026, 0.074, 0.0055, y, x - 0.004 * t, mag, 'copper', 0.62);
    k.add('blued', box(0.008, 0.004, 0.012, x - 0.004 * t, y + 0.006, 0.008, 0.0008), mag);
  }
  k.in(k.root);
  return {
    kind: 'lmg', trigger, charge, cover, mag,
    sight: { kind: 'iron', y: ys, zRear: -0.118, zFront: -0.501, relief: 0.28 },
    grip: V(0, -0.076, 0.124), fore: V(0, -0.03, -0.3), hip: V(0.16, -0.19, -0.44), length: 1.14,
    muzzle: V(0, 0, jz1 - 0.084), eject: V(0, bot - 0.002, -0.01), magDrop: V(-0.25, -1, 0).normalize(), chargeKnob: V(W / 2 + 0.024, 0.002, -0.04),
  };
}
