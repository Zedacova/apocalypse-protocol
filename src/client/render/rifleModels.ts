import * as THREE from 'three';
import type { GunOut } from './weaponModels';
import { aperture, flashHider, frontPost, prismSight, rearNotch, triggerGroup } from './weaponModels';
import { rail } from './gunKit';
import { screw } from './revolverModels';
import {
  V, band, barrel, body, port, box, buttPlate, cartridge, curvedMag, lathe, pin, pistolGrip, profile, rivet, rod, stock, swivel,
  type K, type P,
} from './longGunKit';

/**
 * Rifles of the arsenal expansion: the AK-47, the SCAR-H, the Brazilian ParaFAL, the Garrison M1
 * service rifle and the Talon bullpup. Bore axis on y = 0 unless noted.
 */

/** Receiver side skin with real milled recesses: a thin plate (with holes) laid on each side of a core. */
function skins(k: K, fin: string, outline: P[], holes: P[][], xFace: number, t = 0.0018) {
  for (const s of [-1, 1]) k.add(fin, profile(outline, t, { x: s * (xFace - t / 2), holes, bevel: Math.min(0.0006, t * 0.3) }));
}

// ------------------------------------------------------------------------------------- AK-47
export function ak47(k: K): GunOut {
  k.define('akWood', 'ak47:wood', { color: 0x6a2f15, metalness: 0, roughness: 0.5, wearColor: 0x9a5a30, wear: 0.65, grime: 0.6, scratches: 0.35, grain: 1, scale: 7, vein: 0.85, veinAlongZ: true });
  k.define('akSteel', 'ak47:steel', { color: 0x1c1d1f, metalness: 0.88, roughness: 0.4, wearColor: 0x9da1a6, wear: 0.8, grime: 0.45, scratches: 0.5, grain: 0.5, scale: 10 });
  const W = 0.031;
  // ---- milled receiver: core + side skins with the lightening cut above the magazine
  const recv: P[] = [
    [0.124, 0.006], [0.124, -0.024, 0.003], [0.1, -0.03, 0.004], [-0.054, -0.032], [-0.056, -0.046, 0.002], [-0.13, -0.046, 0.002],
    [-0.134, -0.032], [-0.172, -0.03, 0.003], [-0.176, -0.004, 0.003], [-0.172, 0.006, 0.002],
  ];
  k.add('akSteel', profile(recv, W - 0.003, { bevel: 0.0012 }));
  skins(k, 'akSteel', recv, [[[-0.062, -0.017, 0.003], [-0.124, -0.017, 0.003], [-0.124, -0.005, 0.003], [-0.062, -0.005, 0.003]]], W / 2);
  for (const z of [0.09, 0.058, -0.012, -0.148]) for (const s of [-1, 1]) rivet(k, 'akSteel', s * (W / 2 + 0.0002), -0.022, z, 0.0021);
  // ---- stamped dust cover with the recoil-spring button and the ejection port below its edge
  k.add('akSteel', body([
    { z: 0.124, top: 0.022, bot: 0.003, w: W - 0.001, n: 2.2 }, { z: 0.06, top: 0.026, bot: 0.003, w: W, n: 2.2 },
    { z: -0.04, top: 0.027, bot: 0.003, w: W, n: 2.2 }, { z: -0.104, top: 0.025, bot: 0.003, w: W - 0.001, n: 2.2 },
  ], { cap: 0.05 }));
  k.add('bare', lathe([[0, 0.126], [0.0042, 0.126], [0.0042, 0.13], [0.003, 0.132], [0, 0.132]], 0.015, 0, 12));
  port(k, 'akSteel', 1, W / 2, 0.0036, -0.058, 0.054, 0.008, false);
  // ---- bolt carrier and its charging handle (moves when the hand charges the rifle)
  const charge = k.part('charge', { x: 0.022, y: 0.006, z: -0.036 });
  k.add('bare', box(0.003, 0.0075, 0.05, W / 2 - 0.0012, 0.0035, -0.058, 0.0006), charge);
  k.add('akSteel', box(0.012, 0.006, 0.01, W / 2 + 0.006, 0.006, -0.036, 0.0012), charge);
  k.add('akSteel', lathe([[0, 0], [0.0045, 0], [0.0052, 0.004], [0.0045, 0.009], [0, 0.009]], 0, 0, 12).rotateZ(-Math.PI / 2).rotateY(0).translate(W / 2 + 0.011, 0.006, -0.036), charge);
  k.in(k.root);
  // ---- safety / selector lever on the right side
  k.add('akSteel', profile([[0.112, 0.0], [0.118, -0.004, 0.002], [0.116, -0.012, 0.002], [0.104, -0.012], [-0.03, -0.006, 0.002], [-0.034, -0.002, 0.002], [-0.03, 0.001]], 0.0022, { x: W / 2 + 0.0012, bevel: 0.0006 }));
  // ---- rear sight: base on the trunnion, tangent leaf with notch, slider
  const ys = 0.048;
  k.add('akSteel', profile([[-0.154, 0.004], [-0.2, 0.004], [-0.204, 0.03, 0.003], [-0.16, 0.026, 0.004]], 0.026, { bevel: 0.0012 }));
  k.add('akSteel', profile([[-0.162, 0.026], [-0.226, 0.034], [-0.226, 0.037], [-0.166, 0.031]], 0.018, { bevel: 0.0008 }));
  rearNotch(k, -0.175, ys, 0.031, 'blued', 0.0034, 0.0055, 0.004, 0.005);
  k.add('bare', box(0.022, 0.006, 0.01, 0, 0.033, -0.2, 0.0012));
  // ---- barrel, gas tube, gas block, front sight block, muzzle nut, cleaning rod
  barrel(k, 'akSteel', [[0.0125, -0.176], [0.0118, -0.2], [0.0102, -0.25], [0.0096, -0.43], [0.0092, -0.6], [0.0098, -0.602], [0.0098, -0.62]], 0, 0.0039);
  k.add('akSteel', rod(0.0086, -0.198, -0.44, 0.027, 0, 16));
  k.add('akSteel', profile([[-0.428, 0.012], [-0.428, 0.036, 0.004], [-0.452, 0.036, 0.003], [-0.47, 0.012, 0.003], [-0.47, -0.012, 0.003], [-0.43, -0.012, 0.003]], 0.024, { bevel: 0.0014 }));
  k.add('akSteel', pin(0.004, 0.026, 0, 0.026, -0.44, 12));
  k.add('akSteel', profile([[-0.565, -0.012], [-0.565, 0.026, 0.004], [-0.596, 0.026, 0.004], [-0.6, -0.012, 0.003], [-0.598, -0.026, 0.002], [-0.58, -0.026, 0.002]], 0.022, { bevel: 0.0012 }));
  frontPost(k, -0.585, ys, 0.026, 'blued', 0.0026, 0.0072);
  k.add('akSteel', rod(0.0028, -0.44, -0.6, -0.0155, 0, 8));
  k.add('akSteel', lathe([[0, -0.597], [0.0042, -0.597], [0.0042, -0.604], [0, -0.604]], -0.0155, 0, 10));
  k.add('akSteel', box(0.012, 0.008, 0.016, 0, -0.03, -0.585, 0.0015)); // bayonet lug
  // ---- wood: lower handguard with finger swell, upper gas-tube cover, retainers
  k.add('akWood', body([
    { z: -0.188, top: 0.012, bot: -0.03, w: 0.044, n: 2.4 }, { z: -0.24, top: 0.013, bot: -0.034, w: 0.047, n: 2.4 },
    { z: -0.33, top: 0.013, bot: -0.03, w: 0.044, n: 2.4 }, { z: -0.392, top: 0.012, bot: -0.032, w: 0.045, n: 2.4 }, { z: -0.418, top: 0.011, bot: -0.026, w: 0.04, n: 2.4 },
  ], { cap: 0.1 }));
  k.add('akWood', body([
    { z: -0.212, top: 0.039, bot: 0.016, w: 0.03, n: 2.2 }, { z: -0.3, top: 0.04, bot: 0.016, w: 0.031, n: 2.2 }, { z: -0.372, top: 0.038, bot: 0.016, w: 0.028, n: 2.2 },
  ], { cap: 0.2 }));
  band(k, 'akSteel', -0.184, 0.008, 0.016, -0.034, 0.046);
  band(k, 'akSteel', -0.419, 0.008, 0.014, -0.03, 0.044);
  // ---- pistol grip, trigger guard, magazine release paddle
  k.add('akWood', pistolGrip(0.08, -0.03, 0.1, 0.36, 0.0142, 0.017));
  k.add('akSteel', box(0.02, 0.006, 0.03, 0, -0.03, 0.086, 0.0012));
  const trigger = triggerGroup(k, 0.034, -0.032, 'steel', 0.07);
  k.add('akSteel', profile([[-0.044, -0.034], [-0.052, -0.034], [-0.058, -0.05, 0.002], [-0.052, -0.052], [-0.046, -0.042]], 0.012, { bevel: 0.0008 }));
  // ---- stock with steel butt plate and sling loop
  k.add('akWood', stock({ z0: 0.118, z1: 0.43, topWrist: 0.004, topHeel: -0.018, botWrist: -0.028, botToe: -0.118, wWrist: 0.03, wButt: 0.042, wristAt: 0.12 }));
  k.add('akSteel', buttPlate(0.428, -0.016, -0.12, 0.043, 0.006));
  for (const yy of [-0.03, -0.1]) screw(k, 'akSteel', 1, yy, 0.43, 0.0, 0.0024);
  k.add('akSteel', box(0.034, 0.006, 0.03, 0, 0.0, 0.123, 0.001)); // tang
  swivel(k, 0.39, -0.112);
  swivel(k, -0.43, -0.015, -1);
  // ---- magazine: curved steel with pressed ribs, rocks out about its front lug
  const mag = k.part('mag', { x: 0, y: -0.03, z: -0.128 });
  curvedMag(k, { zf: -0.127, zb: -0.086, y: -0.026, len: 0.19, w: 0.026, curve: 0.056, ribs: 'side', fin: 'akSteel', round: { r: 0.0054 } }, mag);
  k.add('akSteel', box(0.012, 0.005, 0.006, 0, -0.03, -0.128, 0.0008), mag); // front lug
  k.in(k.root);
  return {
    kind: 'rifle', trigger, charge, mag,
    sight: { kind: 'iron', y: ys, zRear: -0.175, zFront: -0.585, relief: 0.23 },
    grip: V(0, -0.07, 0.09), fore: V(0, -0.036, -0.3), hip: V(0.15, -0.165, -0.42), length: 1.05,
    muzzle: V(0, 0, -0.624), eject: V(W / 2 + 0.002, 0.004, -0.058), magDrop: V(0, -1, -0.28).normalize(), chargeKnob: V(W / 2 + 0.013, 0.006, -0.036),
    long: { load: 'mag', magRock: 0.42 },
    handling: { kick: 0.24, rise: 0.62, side: 0.24, shake: 0.0024 },
  };
}

// --------------------------------------------------------------------------------- SCAR-H
export function scar(k: K): GunOut {
  k.define('fde', 'scar:fde', { color: 0x9c8155, metalness: 0.22, roughness: 0.6, wearColor: 0x3b3a37, wear: 0.55, grime: 0.45, scratches: 0.4, grain: 0.6, scale: 10 });
  k.define('fdePoly', 'scar:poly', { color: 0x8d7650, metalness: 0.02, roughness: 0.78, wearColor: 0x5d4f38, wear: 0.4, grime: 0.55, scratches: 0.2, grain: 1, scale: 20 });
  k.define('fdeGrip', 'scar:grip', { color: 0x8d7650, metalness: 0.02, roughness: 0.82, wearColor: 0x5d4f38, wear: 0.4, grime: 0.6, scratches: 0.15, grain: 1, scale: 22, checker: 0.7, pitch: 0.8 });
  const top = 0.034, W = 0.046;
  // ---- monolithic upper: rounded section, long charging slot and lightening cuts as real recesses
  const upper: P[] = [[0.118, top, 0.004], [-0.326, top, 0.004], [-0.33, -0.012, 0.004], [0.118, -0.012, 0.004]];
  k.add('fde', profile(upper, W - 0.004, { bevel: 0.003 }));
  skins(k, 'fde', upper, [
    [[-0.03, 0.018, 0.0035], [-0.17, 0.018, 0.0035], [-0.17, 0.008, 0.0035], [-0.03, 0.008, 0.0035]],
    [[-0.19, 0.018, 0.0035], [-0.215, 0.018, 0.0035], [-0.215, 0.008, 0.0035], [-0.19, 0.008, 0.0035]],
    [[-0.232, 0.018, 0.0035], [-0.257, 0.018, 0.0035], [-0.257, 0.008, 0.0035], [-0.232, 0.008, 0.0035]],
    [[-0.274, 0.018, 0.0035], [-0.299, 0.018, 0.0035], [-0.299, 0.008, 0.0035], [-0.274, 0.008, 0.0035]],
  ], W / 2, 0.002);
  k.add('fde', rail(0.116, -0.326, top, 0.021));
  for (const s of [-1, 1]) k.add('fde', rail(-0.205, -0.322, -0.002, 0.016, s * (W / 2 + 0.002), true));
  k.add('fde', rail(-0.2, -0.322, -0.012, 0.021).map((g) => g.rotateZ(Math.PI).translate(0, -0.024, 0)));
  // ejection port with the bolt face, forward assist cover
  port(k, 'fde', 1, W / 2, 0.009, 0.02, 0.042, 0.01);
  // ---- reciprocating charging handle on the left
  const charge = k.part('charge', { x: -W / 2, y: 0.013, z: -0.155 });
  k.add('blued', box(0.008, 0.006, 0.012, -W / 2 - 0.003, 0.013, -0.155, 0.0012), charge);
  k.add('blued', lathe([[0, 0], [0.004, 0], [0.0048, 0.006], [0.0042, 0.013], [0, 0.014]], 0, 0, 12).rotateZ(Math.PI / 2).translate(-W / 2 - 0.006, 0.013, -0.155), charge);
  k.in(k.root);
  // ---- lower: polymer with integral guard, flared magazine well, ambi selector
  k.add('fdePoly', profile([[0.118, -0.012], [-0.112, -0.012], [-0.112, -0.03, 0.004], [-0.1, -0.058, 0.004], [-0.014, -0.054, 0.004], [0.004, -0.044], [0.112, -0.044, 0.006], [0.118, -0.03, 0.003]], W - 0.006, { bevel: 0.0026 }));
  for (const s of [-1, 1]) { k.add('blued', pin(0.0058, 0.004, s * (W / 2 - 0.001), -0.026, 0.09, 14)); k.add('blued', box(0.0024, 0.003, 0.016, s * (W / 2 + 0.0006), -0.026, 0.084, 0.0006)); }
  k.add('blued', pin(0.004, W - 0.002, 0, -0.03, -0.006, 10)); // mag release
  for (const z of [0.1, -0.09]) k.add('bare', pin(0.0022, W - 0.004, 0, -0.008, z, 8)); // takedown pins
  const trigger = triggerGroup(k, 0.04, -0.044, 'polymer', 0.052);
  k.add('fdeGrip', pistolGrip(0.078, -0.044, 0.098, 0.3, 0.0146, 0.0175));
  // ---- barrel and three-prong flash hider, gas regulator
  barrel(k, 'blued', [[0.011, -0.33], [0.0105, -0.36], [0.0095, -0.5]], 0, 0.0039);
  k.add('blued', lathe([[0.012, -0.336], [0.0135, -0.336], [0.0135, -0.356], [0.012, -0.356]], 0.002, 0, 16));
  k.add('blued', pin(0.004, 0.012, -0.012, 0.016, -0.346, 12)); // regulator knob
  flashHider(k, -0.5, 0.052, 0, 0.0108, 3);
  // ---- folding irons (deployed): front post on a tall folding base, rear aperture with drum
  const ys = top + 0.008 + 0.026;
  k.add('blued', profile([[-0.302, top + 0.008], [-0.324, top + 0.008], [-0.322, ys - 0.012, 0.003], [-0.306, ys - 0.012, 0.003]], 0.016, { bevel: 0.0012 }));
  frontPost(k, -0.314, ys, ys - 0.013, 'blued', 0.0026, 0.0068);
  k.add('blued', profile([[0.1, top + 0.008], [0.078, top + 0.008], [0.082, ys - 0.012, 0.003], [0.098, ys - 0.012, 0.003]], 0.02, { bevel: 0.0012 }));
  aperture(k, 0.09, ys, ys - 0.012, 0.0024, 0.0072, 'blued');
  k.add('blued', pin(0.006, 0.008, 0.016, ys - 0.016, 0.09, 14));
  // ---- side-folding stock (open): hinge, polymer body with cheek riser and ribbed spine, pad
  k.add('fdePoly', profile([[0.118, 0.026, 0.004], [0.142, 0.026, 0.004], [0.142, -0.036, 0.004], [0.118, -0.036, 0.004]], W - 0.004, { bevel: 0.003 }));
  k.add('blued', pin(0.007, 0.006, -W / 2 - 0.001, 0.0, 0.13, 14));
  k.add('fdePoly', profile([
    [0.142, 0.022], [0.36, 0.024, 0.004], [0.372, 0.018, 0.004], [0.372, -0.112, 0.008], [0.35, -0.116, 0.006], [0.32, -0.084, 0.01], [0.2, -0.05, 0.012], [0.142, -0.036],
  ], 0.032, { holes: [[[0.18, -0.006, 0.006], [0.33, -0.004, 0.006], [0.33, -0.072, 0.008], [0.21, -0.036, 0.008]]], bevel: 0.0035, curve: 5 }));
  for (let i = 0; i < 8; i++) k.add('fdePoly', box(0.034, 0.004, 0.006, 0, -0.04 - i * 0.0042, 0.214 + i * 0.016, 0.0012).rotateX(0));
  k.add('fdePoly', body([{ z: 0.2, top: 0.044, bot: 0.022, w: 0.03, n: 3.2 }, { z: 0.27, top: 0.046, bot: 0.022, w: 0.031, n: 3.2 }, { z: 0.35, top: 0.044, bot: 0.022, w: 0.03, n: 3.2 }], { cap: 0.2 }));
  k.add('rubber', profile([[0.37, 0.024, 0.006], [0.386, 0.024, 0.006], [0.386, -0.116, 0.008], [0.37, -0.116, 0.006]], 0.036, { bevel: 0.003 }));
  for (let i = 0; i < 6; i++) k.add('rubber', box(0.037, 0.003, 0.012, 0, 0.008 - i * 0.02, 0.38, 0.0008));
  // ---- 20-round steel magazine with polymer floor plate
  const mag = k.part('mag', { x: 0, y: -0.05, z: -0.06 });
  curvedMag(k, { zf: -0.1, zb: -0.022, y: -0.044, len: 0.13, w: 0.026, curve: 0.012, ribs: 'waffle', fin: 'blued', plateFin: 'polymer', round: { r: 0.0058 }, holes: 3 }, mag);
  k.in(k.root);
  swivel(k, 0.33, -0.112);
  return {
    kind: 'rifle', trigger, charge, mag,
    sight: { kind: 'aperture', y: ys, zRear: 0.09, zFront: -0.314, relief: 0.12 },
    grip: V(0, -0.082, 0.088), fore: V(0, -0.03, -0.27), hip: V(0.15, -0.17, -0.42), length: 0.93,
    muzzle: V(0, 0, -0.554), eject: V(W / 2 + 0.002, 0.008, 0.02), magDrop: V(0, -1, -0.1).normalize(), chargeKnob: V(-W / 2 - 0.008, 0.013, -0.155),
    long: { load: 'mag' },
    handling: { kick: 0.23, rise: 0.58 },
  };
}

// ------------------------------------------------------------------------------- ParaFAL
export function parafal(k: K): GunOut {
  k.define('park', 'parafal:steel', { color: 0x24262a, metalness: 0.75, roughness: 0.5, wearColor: 0x8e9196, wear: 0.7, grime: 0.5, scratches: 0.4, grain: 0.6, scale: 10 });
  const W = 0.036;
  // ---- upper receiver: high rear, sloped front; dust cover and the bolt carrier behind the port
  const upper: P[] = [[0.112, 0.004], [0.112, 0.024, 0.004], [0.06, 0.026, 0.004], [-0.06, 0.026, 0.004], [-0.1, 0.02, 0.006], [-0.146, 0.016, 0.004], [-0.15, -0.012, 0.003], [0.112, -0.012]];
  k.add('park', profile(upper, W - 0.004, { bevel: 0.0016 }));
  skins(k, 'park', upper, [[[-0.03, 0.018, 0.003], [-0.12, 0.014, 0.003], [-0.124, 0.002, 0.003], [-0.03, 0.002, 0.003]]], W / 2);
  port(k, 'park', 1, W / 2, 0.012, -0.004, 0.048, 0.011);
  // ---- lower receiver (trigger group) with the magazine well, hinged at the front
  k.add('park', profile([[0.112, -0.012], [-0.15, -0.012], [-0.148, -0.03, 0.004], [-0.124, -0.056, 0.003], [-0.02, -0.056, 0.003], [0.004, -0.04], [0.112, -0.036, 0.004]], W - 0.002, { bevel: 0.0014 }));
  k.add('blued', pin(0.0045, W + 0.002, 0, -0.03, -0.136, 12)); // pivot pin
  for (const s of [-1, 1]) k.add('blued', profile([[0.098, -0.022], [0.088, -0.014, 0.002], [0.076, -0.024, 0.002], [0.084, -0.03]], 0.0025, { x: s * (W / 2 + 0.0012), bevel: 0.0006 })); // selector
  k.add('blued', box(0.008, 0.006, 0.018, 0, -0.054, 0.052, 0.0015)); // takedown latch
  const trigger = triggerGroup(k, 0.034, -0.04, 'steel', 0.05);
  k.add('polymer', pistolGrip(0.07, -0.038, 0.1, 0.32, 0.0148, 0.018));
  // ---- non-reciprocating charging handle (left, folding knob)
  const charge = k.part('charge', { x: -W / 2, y: 0.012, z: -0.128 });
  k.add('blued', box(0.008, 0.006, 0.014, -W / 2 - 0.003, 0.012, -0.128, 0.0012), charge);
  k.add('blued', profile([[-0.124, 0.014], [-0.132, 0.014], [-0.136, 0.0, 0.002], [-0.128, -0.004, 0.002]], 0.006, { x: -W / 2 - 0.009, bevel: 0.001 }), charge);
  k.in(k.root);
  // ---- carry handle folded down along the left side of the receiver
  k.add('park', profile([[-0.03, 0.026], [-0.14, 0.022], [-0.14, 0.008, 0.003], [-0.03, 0.012, 0.003]], 0.005, { x: -W / 2 - 0.004, holes: [[[-0.046, 0.021, 0.002], [-0.126, 0.018, 0.002], [-0.126, 0.013, 0.002], [-0.046, 0.016, 0.002]]], bevel: 0.0008 }));
  k.add('polymer', rod(0.0055, -0.05, -0.122, 0.018, -W / 2 - 0.007, 12));
  // ---- rear aperture sight (flip, on the receiver cover) and front post on the gas block tower
  const ys = 0.054;
  k.add('park', profile([[0.104, 0.024], [0.084, 0.024], [0.086, ys - 0.01, 0.003], [0.1, ys - 0.01, 0.003]], 0.024, { bevel: 0.0012 }));
  aperture(k, 0.094, ys, ys - 0.01, 0.0024, 0.007, 'blued', true);
  // ---- handguard: lower polymer halves with vents, upper ventilated metal cover
  const vents: P[][] = [];
  for (let i = 0; i < 6; i++) vents.push([[-0.172 - i * 0.03, 0.0, 0.003], [-0.188 - i * 0.03, 0.0, 0.003], [-0.188 - i * 0.03, -0.014, 0.003], [-0.172 - i * 0.03, -0.014, 0.003]]);
  k.add('polymer', profile([[-0.15, 0.012], [-0.37, 0.012], [-0.376, -0.008, 0.006], [-0.368, -0.034, 0.01], [-0.15, -0.034, 0.008]], 0.05, { holes: vents, bevel: 0.009, curve: 6 }));
  k.add('park', body([{ z: -0.152, top: 0.03, bot: 0.012, w: 0.036, n: 2.2 }, { z: -0.36, top: 0.026, bot: 0.012, w: 0.034, n: 2.2 }], { cap: 0.02, per: 1 }));
  for (let i = 0; i < 5; i++) k.mesh(new THREE.CircleGeometry(0.0032, 12).rotateX(-Math.PI / 2).translate(0, 0.0296 - i * 0.0008, -0.18 - i * 0.04), new THREE.MeshBasicMaterial({ color: 0x050505 }));
  // ---- barrel, gas block with regulator and tall front sight tower, long flash hider
  barrel(k, 'park', [[0.011, -0.15], [0.0098, -0.2], [0.0092, -0.47]], 0, 0.0039);
  k.add('park', profile([[-0.376, 0.016], [-0.376, 0.022, 0.003], [-0.41, ys - 0.012, 0.004], [-0.418, ys - 0.012, 0.003], [-0.42, -0.012, 0.004], [-0.376, -0.012, 0.004]], 0.026, { bevel: 0.0015 }));
  frontPost(k, -0.412, ys, ys - 0.013, 'blued', 0.0026, 0.0068);
  k.add('blued', pin(0.005, 0.03, 0, 0.012, -0.394, 12));
  flashHider(k, -0.468, 0.07, 0, 0.0112, 4);
  // ---- folding skeleton stock (open): two tubes, a cross brace, the butt plate
  for (const s of [-1, 1]) {
    k.add('alu', rod(0.0062, 0.112, 0.37, 0.018, s * 0.012, 14));
    k.add('alu', rod(0.0062, 0.112, 0.37, -0.03, s * 0.016, 14).rotateX(0));
  }
  k.add('alu', profile([[0.112, 0.026], [0.13, 0.026], [0.13, -0.04, 0.004], [0.112, -0.04]], W, { bevel: 0.003 }));
  k.add('alu', box(0.036, 0.06, 0.008, 0, -0.006, 0.24, 0.002));
  k.add('rubber', body([{ z: 0.24, top: 0.026, bot: 0.012, w: 0.03, n: 2.4 }, { z: 0.36, top: 0.028, bot: 0.012, w: 0.03, n: 2.4 }], { per: 1, cap: 0.3 }));
  k.add('alu', profile([[0.366, 0.03, 0.004], [0.382, 0.03, 0.004], [0.382, -0.1, 0.008], [0.366, -0.1, 0.004]], 0.044, { bevel: 0.003 }));
  k.add('alu', profile([[0.37, -0.03], [0.37, -0.096, 0.004], [0.34, -0.06, 0.006]], 0.03, { bevel: 0.003 }));
  k.add('blued', pin(0.0075, W + 0.004, 0, -0.006, 0.122, 14)); // hinge
  // ---- 20-round magazine (FAL pattern: straight, ribbed, pinned floor plate)
  const mag = k.part('mag', { x: 0, y: -0.05, z: -0.07 });
  curvedMag(k, { zf: -0.108, zb: -0.03, y: -0.046, len: 0.14, w: 0.028, curve: 0.018, ribs: 'side', fin: 'blued', round: { r: 0.0058 } }, mag);
  k.in(k.root);
  swivel(k, -0.36, -0.034);
  return {
    kind: 'rifle', trigger, charge, mag,
    sight: { kind: 'aperture', y: ys, zRear: 0.094, zFront: -0.412, relief: 0.12 },
    grip: V(0, -0.076, 0.08), fore: V(0, -0.036, -0.28), hip: V(0.15, -0.168, -0.42), length: 0.92,
    muzzle: V(0, 0, -0.54), eject: V(W / 2 + 0.002, 0.012, -0.004), magDrop: V(0, -1, -0.16).normalize(), chargeKnob: V(-W / 2 - 0.011, 0.008, -0.13),
    long: { load: 'mag', magRock: 0.25 },
    handling: { kick: 0.26, rise: 0.66 },
  };
}

// --------------------------------------------------------------------------- Garrison M1
export function garrison(k: K): GunOut {
  k.define('walnut', 'garrison:walnut', { color: 0x4a2a16, metalness: 0, roughness: 0.52, wearColor: 0x7a5232, wear: 0.65, grime: 0.6, scratches: 0.35, grain: 1, scale: 7, vein: 0.9, veinAlongZ: true });
  k.define('parker', 'garrison:park', { color: 0x2b2d2a, metalness: 0.6, roughness: 0.62, wearColor: 0x8a8d86, wear: 0.6, grime: 0.5, scratches: 0.35, grain: 0.8, scale: 12 });
  // ---- receiver: round-topped body, heel with the rear sight, the clip opening in the top
  k.add('parker', body([
    { z: 0.07, top: 0.02, bot: -0.022, w: 0.032, n: 3 }, { z: 0.02, top: 0.024, bot: -0.022, w: 0.034, n: 3 },
    { z: -0.09, top: 0.024, bot: -0.022, w: 0.034, n: 3 }, { z: -0.135, top: 0.02, bot: -0.02, w: 0.032, n: 2.6 },
  ], { cap: 0.05, per: 2 }));
  k.mesh(new THREE.PlaneGeometry(0.03, 0.074).rotateX(-Math.PI / 2).translate(0, 0.0243, -0.04), new THREE.MeshBasicMaterial({ color: 0x050505 }));
  // ---- operating rod with its handle on the right (the bolt rides with it)
  const charge = k.part('charge', { x: 0.022, y: 0.004, z: -0.06 });
  k.add('parker', rod(0.004, -0.02, -0.44, -0.006, 0.019, 10), charge);
  k.add('parker', profile([[-0.05, 0.008], [-0.072, 0.008], [-0.074, -0.004, 0.003], [-0.048, -0.004, 0.003]], 0.008, { x: 0.025, bevel: 0.0012 }), charge);
  k.add('parker', lathe([[0, 0], [0.004, 0], [0.0046, 0.004], [0.004, 0.007], [0, 0.008]], 0, 0, 12).rotateZ(-Math.PI / 2).translate(0.029, 0.002, -0.061), charge);
  k.add('bare', box(0.02, 0.012, 0.03, 0, 0.012, -0.012, 0.002), charge); // bolt face behind the clip
  k.in(k.root);
  // ---- rear aperture sight on the receiver heel: protective ears, windage and elevation knobs
  const ys = 0.044;
  k.add('parker', profile([[0.07, 0.018], [0.042, 0.022], [0.044, ys - 0.01, 0.003], [0.064, ys - 0.012, 0.003]], 0.028, { bevel: 0.0012 }));
  aperture(k, 0.055, ys, ys - 0.01, 0.0022, 0.0068, 'blued', true);
  for (const s of [-1, 1]) k.add('parker', lathe([[0, 0], [0.0075, 0], [0.0075, 0.005], [0.006, 0.0062], [0, 0.0064]], 0, 0, 16).rotateZ(-s * Math.PI / 2).translate(s * 0.017, 0.024, 0.056));
  // ---- barrel, gas cylinder with front sight ears and lock screw, bayonet lug
  barrel(k, 'parker', [[0.012, -0.135], [0.0115, -0.2], [0.0094, -0.4], [0.0088, -0.63]], 0, 0.0039);
  k.add('parker', lathe([[0.0098, -0.57], [0.0118, -0.57], [0.0118, -0.64], [0.0098, -0.64]], 0, 0, 18));
  k.add('parker', lathe([[0.006, -0.638], [0.0112, -0.638], [0.0112, -0.646], [0.0045, -0.646]], -0.008, 0, 16)); // gas cylinder lock screw
  k.add('parker', rod(0.0062, -0.565, -0.64, -0.012, 0, 12));
  k.add('parker', profile([[-0.6, 0.008], [-0.6, 0.02, 0.003], [-0.622, 0.02, 0.003], [-0.626, 0.008]], 0.014, { bevel: 0.001 }));
  frontPost(k, -0.613, ys, 0.02, 'blued', 0.0026, 0.0068);
  k.add('parker', box(0.01, 0.008, 0.016, 0, -0.022, -0.6, 0.0015));
  // ---- one-piece walnut stock: forend, wrist with the receiver bedded in it, butt
  k.add('walnut', body([
    { z: 0.05, top: -0.006, bot: -0.032, w: 0.044, n: 2.6 }, { z: -0.12, top: -0.006, bot: -0.034, w: 0.046, n: 2.6 },
    { z: -0.3, top: 0.0, bot: -0.03, w: 0.042, n: 2.6 }, { z: -0.47, top: 0.0, bot: -0.024, w: 0.036, n: 2.6 }, { z: -0.548, top: 0.0, bot: -0.02, w: 0.032, n: 2.4 },
  ], { cap: 0.12 }));
  k.add('walnut', body([
    { z: -0.152, top: 0.024, bot: 0.004, w: 0.03, n: 2.2 }, { z: -0.26, top: 0.023, bot: 0.004, w: 0.029, n: 2.2 },
  ], { cap: 0.25, per: 1 }));
  k.add('walnut', body([
    { z: -0.3, top: 0.022, bot: 0.004, w: 0.028, n: 2.2 }, { z: -0.53, top: 0.02, bot: 0.004, w: 0.026, n: 2.2 },
  ], { cap: 0.25, per: 1 }));
  band(k, 'parker', -0.285, 0.014, 0.026, -0.032, 0.046);
  k.add('walnut', stock({ z0: 0.04, z1: 0.44, topWrist: -0.004, topHeel: -0.012, botWrist: -0.04, botToe: -0.13, wWrist: 0.036, wButt: 0.046, wristAt: 0.22, nose: 0.004 }));
  k.add('parker', buttPlate(0.438, -0.01, -0.132, 0.046, 0.006));
  // ---- trigger guard (the famous lever that drops the trigger group), safety in the guard
  const trigger = triggerGroup(k, 0.066, -0.032, 'parker', 0.052);
  k.add('parker', box(0.008, 0.008, 0.012, 0, -0.038, 0.02, 0.0015));
  swivel(k, 0.33, -0.112);
  swivel(k, -0.3, -0.03);
  // ---- en-bloc clip with eight rounds, pressed down through the open top
  const mag = k.part('mag', { x: 0, y: 0.0, z: -0.04 });
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
    if (i === 1 && j === 1) continue;
    cartridge(k, 0.0, 0.082, 0.0059, 0.016 - i * 0.012, (j - 0.5) * 0.012 * (i === 0 ? 1 : 0), mag, 'copper', 0.6);
  }
  for (const s of [-1, 1]) k.add('bare', profile([[0.0, 0.022], [-0.072, 0.022], [-0.072, -0.004], [0.0, -0.004]], 0.0012, { x: s * 0.0148, holes: [[[-0.012, 0.014, 0.002], [-0.06, 0.014, 0.002], [-0.06, 0.004, 0.002], [-0.012, 0.004, 0.002]]], bevel: 0.0004 }), mag);
  k.in(k.root);
  return {
    kind: 'rifle', trigger, charge, mag,
    sight: { kind: 'aperture', y: ys, zRear: 0.055, zFront: -0.613, relief: 0.12 },
    grip: V(0, -0.066, 0.1), fore: V(0, -0.036, -0.3), hip: V(0.15, -0.165, -0.44), length: 1.11,
    muzzle: V(0, 0, -0.646), eject: V(0.012, 0.024, -0.03), magDrop: V(0, 1, 0), chargeKnob: V(0.03, 0.002, -0.061),
    long: { load: 'enbloc', round: 'rifle' },
    handling: { kick: 0.32, rise: 0.9, roll: 0.24 },
  };
}

// ----------------------------------------------------------------------------- Talon BPR
export function talon(k: K): GunOut {
  k.define('tal', 'talon:poly', { color: 0x3a3d33, metalness: 0.03, roughness: 0.74, wearColor: 0x5e6152, wear: 0.45, grime: 0.55, scratches: 0.22, grain: 1, scale: 18 });
  k.define('talGrip', 'talon:grip', { color: 0x2b2d26, metalness: 0.02, roughness: 0.84, wearColor: 0x4d4f43, wear: 0.4, grime: 0.6, scratches: 0.15, grain: 1, scale: 22, checker: 0.8, pitch: 0.85 });
  // ---- the shell: one lofted housing from the butt to the front of the grip, ribs and cheek rest
  k.add('tal', body([
    { z: 0.27, top: 0.03, bot: -0.096, w: 0.05, n: 3.4 }, { z: 0.2, top: 0.032, bot: -0.072, w: 0.054, n: 3.2 }, { z: 0.11, top: 0.032, bot: -0.05, w: 0.056, n: 3.0 },
    { z: 0.02, top: 0.03, bot: -0.04, w: 0.056, n: 2.8 }, { z: -0.07, top: 0.028, bot: -0.03, w: 0.052, n: 2.6 }, { z: -0.15, top: 0.026, bot: -0.026, w: 0.048, n: 2.4 },
    { z: -0.21, top: 0.022, bot: -0.022, w: 0.042, n: 2.2 },
  ], { cap: 0.05 }));
  k.add('rubber', buttPlate(0.268, 0.03, -0.098, 0.05, 0.012));
  for (let i = 0; i < 5; i++) k.add('tal', box(0.058, 0.004, 0.006, 0, -0.06 - i * 0.002, 0.2 - i * 0.012, 0.0012)); // grip ribs on the stock
  // ejection port (right), charging handle slot (left) with its handle, bolt release
  port(k, 'tal', 1, 0.0278, 0.006, 0.13, 0.05, 0.014);
  port(k, 'tal', -1, 0.0268, 0.014, -0.075, 0.17, 0.006, false);
  const charge = k.part('charge', { x: -0.03, y: 0.014, z: -0.15 });
  k.add('blued', box(0.008, 0.006, 0.012, -0.031, 0.014, -0.15, 0.0012), charge);
  k.add('tal', lathe([[0, 0], [0.0045, 0], [0.005, 0.008], [0, 0.009]], 0, 0, 12).rotateZ(Math.PI / 2).translate(-0.035, 0.014, -0.15), charge);
  k.in(k.root);
  // ---- pistol grip forward, full-hand trigger guard, push-through selector
  k.add('talGrip', pistolGrip(-0.1, -0.03, 0.1, 0.18, 0.0148, 0.0175));
  k.add('tal', profile([[-0.068, -0.03], [-0.17, -0.03], [-0.17, -0.044, 0.004], [-0.158, -0.13, 0.008], [-0.144, -0.134, 0.004], [-0.15, -0.05, 0.004], [-0.08, -0.044, 0.004]], 0.022, {
    holes: [[[-0.084, -0.036, 0.004], [-0.15, -0.036, 0.004], [-0.142, -0.118, 0.006], [-0.136, -0.12, 0.003], [-0.138, -0.05, 0.004]]], bevel: 0.0022,
  }));
  const trigger = k.part('trigger', { x: 0, y: -0.034, z: -0.122 });
  k.add('blued', profile([[-0.118, -0.034], [-0.12, -0.044], [-0.128, -0.054, 0.004], [-0.124, -0.057], [-0.114, -0.046, 0.003], [-0.112, -0.034]], 0.0055, { bevel: 0.0008 }), trigger);
  k.in(k.root);
  k.add('blued', pin(0.0045, 0.062, 0, -0.012, -0.075, 12));
  // ---- integrated optic: carry-handle arm and a sealed 1.5x tube
  const ys = 0.072;
  k.add('tal', profile([[0.07, 0.028], [-0.02, 0.028], [-0.03, ys - 0.016, 0.006], [0.012, ys - 0.018, 0.006], [0.05, ys - 0.03, 0.01]], 0.024, { bevel: 0.0024 }));
  k.add('tal', profile([[-0.11, 0.024], [-0.14, 0.024], [-0.13, ys - 0.016, 0.006], [-0.104, ys - 0.016, 0.006]], 0.022, { bevel: 0.0022 }));
  const reticle = prismSight(k, 0.02, -0.13, ys, ys - 0.034);
  // ---- barrel through the front, flash hider, folding vertical foregrip
  barrel(k, 'blued', [[0.0118, -0.2], [0.0108, -0.24], [0.0094, -0.38]], 0, 0.0036);
  k.add('blued', lathe([[0.0118, -0.218], [0.0145, -0.218], [0.0145, -0.24], [0.0118, -0.24]], 0, 0, 18)); // barrel nut
  flashHider(k, -0.38, 0.05, 0, 0.0108, 4);
  k.add('tal', profile([[-0.17, -0.022], [-0.215, -0.022], [-0.212, -0.04, 0.004], [-0.176, -0.04, 0.004]], 0.03, { bevel: 0.0024 }));
  k.add('talGrip', body([{ z: -0.186, top: -0.036, bot: -0.112, w: 0.026, n: 2.4 }, { z: -0.204, top: -0.036, bot: -0.11, w: 0.025, n: 2.4 }], { per: 1, cap: 0.3 }));
  // ---- translucent magazine behind the grip (rounds visible) with a polymer floor plate
  const mag = k.part('mag', { x: 0, y: -0.04, z: 0.07 });
  k.define('talMag', 'talon:mag', { color: 0x2d3a33, metalness: 0.05, roughness: 0.4, wearColor: 0x3f4a43, wear: 0.2, grime: 0.4, scratches: 0.1, grain: 0.5, scale: 14, transparent: true, opacity: 0.72 });
  curvedMag(k, { zf: 0.044, zb: 0.098, y: -0.038, len: 0.16, w: 0.024, curve: 0.04, ribs: 'none', fin: 'talMag', plateFin: 'tal', round: { r: 0.0048 } }, mag);
  for (let i = 0; i < 9; i++) {
    const t = 0.08 + i * 0.1, off = 0.04 * t * t;
    cartridge(k, 0.096 - off, 0.05, 0.0047, -0.042 - 0.16 * t, (i % 2 ? 1 : -1) * 0.0045, mag, 'copper', 0.6);
  }
  k.in(k.root);
  swivel(k, 0.25, -0.094);
  return {
    kind: 'bullpup', trigger, charge, mag, reticle,
    sight: { kind: 'prism', y: ys, zRear: 0.02, zFront: -0.13, relief: 0.09 },
    grip: V(0, -0.074, -0.094), fore: V(0, -0.07, -0.2), hip: V(0.15, -0.16, -0.36), length: 0.7,
    muzzle: V(0, 0, -0.432), eject: V(0.03, 0.004, 0.13), magDrop: V(0, -1, -0.2).normalize(), chargeKnob: V(-0.037, 0.014, -0.15),
    long: { load: 'mag' },
  };
}
