import * as THREE from 'three';
import type { GunOut } from './weaponModels';
import { aperture, frontPost, rearNotch, triggerGroup } from './weaponModels';
import { post, ring } from './gunKit';
import { screw } from './revolverModels';
import {
  V, barrel, body, box, buttPlate, curvedMag, darkMat, finnedSleeve, lathe, ngon, pin, pistolGrip, port, profile, rivet, rod, section, stock, swivel,
  type K, type P,
} from './longGunKit';

/** Submachine guns of the arsenal expansion: Viper 9, Hush SD9, Tempest 71 and the Thompson M1928. */

// ------------------------------------------------------------------------------- Viper 9
export function viper(k: K): GunOut {
  k.define('vipSteel', 'viper:steel', { color: 0x202224, metalness: 0.8, roughness: 0.5, wearColor: 0x9a9da2, wear: 0.75, grime: 0.5, scratches: 0.45, grain: 0.6, scale: 11 });
  k.define('vipGrip', 'viper:grip', { color: 0x1b1a19, metalness: 0.02, roughness: 0.84, wearColor: 0x3b3936, wear: 0.4, grime: 0.6, scratches: 0.15, grain: 1, scale: 22, checker: 0.9, pitch: 0.8 });
  const W = 0.05, top = 0.026, bot = -0.026;
  // ---- stamped receiver: box with pressed ribs along both sides, rolled top cover
  k.add('vipSteel', profile([[0.11, bot, 0.004], [0.11, top - 0.006, 0.006], [0.1, top, 0.004], [-0.168, top, 0.004], [-0.172, top - 0.012, 0.004], [-0.172, bot, 0.004]], W - 0.004, { bevel: 0.0026 }));
  for (const s of [-1, 1]) for (const yy of [0.012, -0.012]) k.add('vipSteel', body([{ z: 0.096, top: yy + 0.0045, bot: yy - 0.0045, w: 0.005, n: 2, x: s * (W / 2 - 0.0012) }, { z: -0.158, top: yy + 0.0045, bot: yy - 0.0045, w: 0.005, n: 2, x: s * (W / 2 - 0.0012) }], { per: 1, cap: 0.6 }));
  k.add('vipSteel', body([{ z: 0.104, top: top + 0.006, bot: top - 0.004, w: W - 0.004, n: 3 }, { z: -0.166, top: top + 0.006, bot: top - 0.004, w: W - 0.004, n: 3 }], { per: 1, cap: 0.05 })); // top cover
  port(k, 'vipSteel', 1, W / 2, 0.005, -0.03, 0.05, 0.016);
  // ---- cocking knob riding in the top cover slot
  k.mesh(new THREE.PlaneGeometry(0.008, 0.11).rotateX(-Math.PI / 2).translate(0, top + 0.0062, -0.06), darkMat());
  const charge = k.part('charge', { x: 0, y: top + 0.008, z: -0.1 });
  k.add('vipSteel', lathe([[0, 0], [0.009, 0], [0.009, 0.007], [0.0075, 0.009], [0, 0.009]], 0, 0, 18).rotateX(-Math.PI / 2).translate(0, top + 0.004, -0.1), charge);
  for (let i = 0; i < 4; i++) k.add('vipSteel', box(0.0026, 0.006, 0.019, (i - 1.5) * 0.0042, top + 0.011, -0.1, 0.0006), charge);
  k.in(k.root);
  // ---- sights: protected front post at the front of the cover, flip aperture at the rear
  const ys = top + 0.026;
  k.add('vipSteel', profile([[-0.15, top], [-0.168, top], [-0.168, ys + 0.002, 0.003], [-0.15, ys - 0.006, 0.003]], 0.008, { bevel: 0.001 }));
  frontPost(k, -0.16, ys, top + 0.006, 'blued', 0.0024, 0.0085);
  k.add('vipSteel', profile([[0.098, top + 0.006], [0.072, top + 0.006], [0.078, ys - 0.008, 0.003], [0.094, ys - 0.008, 0.003]], 0.024, { bevel: 0.001 }));
  aperture(k, 0.086, ys, ys - 0.008, 0.0024, 0.0072, 'blued', true);
  // ---- barrel nut and short barrel
  k.add('vipSteel', lathe([[0.008, -0.172], [0.018, -0.172], [0.019, -0.178], [0.019, -0.19], [0.014, -0.196], [0.008, -0.196]], 0.002, 0, 20));
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; k.add('vipSteel', box(0.002, 0.002, 0.016, Math.cos(a) * 0.019, 0.002 + Math.sin(a) * 0.019, -0.184, 0.0003)); }
  barrel(k, 'blued', [[0.0082, -0.19], [0.0078, -0.23], [0.0084, -0.232], [0.0084, -0.24]], 0.002, 0.0046);
  // ---- polymer lower with the handguard and full trigger guard
  k.add('vipGrip', profile([[-0.03, bot], [-0.166, bot], [-0.168, bot - 0.018, 0.006], [-0.156, bot - 0.026, 0.008], [-0.05, bot - 0.022, 0.006]], W - 0.002, { bevel: 0.003, curve: 5 }));
  k.add('vipSteel', profile([[0.11, bot], [-0.03, bot], [-0.042, bot - 0.008, 0.004], [-0.06, bot - 0.042, 0.008], [-0.044, bot - 0.05, 0.004], [0.044, bot - 0.052, 0.004], [0.11, bot - 0.012, 0.006]], 0.034, {
    holes: [[[-0.046, bot - 0.012, 0.004], [-0.052, bot - 0.038, 0.006], [-0.04, bot - 0.044, 0.003], [-0.012, bot - 0.044, 0.003], [-0.012, bot - 0.012, 0.003]]], bevel: 0.002,
  }));
  const trigger = k.part('trigger', { x: 0, y: bot - 0.008, z: -0.022 });
  k.add('blued', profile([[-0.018, bot - 0.006], [-0.02, bot - 0.018], [-0.028, bot - 0.03, 0.004], [-0.024, bot - 0.033], [-0.014, bot - 0.02, 0.003], [-0.012, bot - 0.006]], 0.0055, { bevel: 0.0008 }), trigger);
  k.in(k.root);
  // ---- grip with the magazine inside, grip safety at the back, selector over the grip
  const rake = 0.12, gz = 0.004, gy = bot - 0.01;
  k.add('vipGrip', pistolGrip(gz + 0.008, gy, 0.1, rake, 0.016, 0.022, 0.002));
  k.add('vipSteel', profile([[gz + 0.032, gy - 0.004], [gz + 0.036, gy - 0.008], [gz + 0.04, gy - 0.06, 0.004], [gz + 0.036, gy - 0.064], [gz + 0.031, gy - 0.02]], 0.018, { bevel: 0.0012 }));
  for (const s of [-1, 1]) k.add('blued', profile([[0.03, bot - 0.004], [0.024, bot - 0.012, 0.002], [0.018, bot - 0.004]], 0.003, { x: s * 0.02, bevel: 0.0006 }));
  k.add('blued', pin(0.0032, 0.04, 0, gy - 0.086, gz + 0.024, 10)); // heel magazine catch
  const mag = k.part('mag', { x: 0, y: gy - 0.1, z: gz + 0.012 });
  const mz0 = gz - 0.006, mz1 = gz + 0.026, my0 = gy + 0.008, my1 = gy - 0.155;
  k.add('blued', profile([[mz0, my0], [mz1, my0], [mz1 + Math.sin(rake) * 0.163, my1], [mz0 + Math.sin(rake) * 0.163, my1]], 0.022, { bevel: 0.0009 }), mag);
  for (let i = 0; i < 3; i++) k.add('blued', box(0.0232, 0.003, 0.03, 0, my1 + 0.02 + i * 0.012, (mz0 + mz1) / 2 + Math.sin(rake) * 0.145 - i * 0.0014, 0.0008), mag);
  k.add('polymer', box(0.026, 0.008, 0.038, 0, my1 - 0.002, (mz0 + mz1) / 2 + Math.sin(rake) * 0.163, 0.002).rotateX(0), mag);
  k.in(k.root);
  // ---- folding steel stock, folded under the receiver: struts, hinge, butt plate under the handguard
  k.add('blued', pin(0.008, W + 0.004, 0, bot + 0.004, 0.104, 14));
  for (const s of [-1, 1]) k.add('vipSteel', profile([[0.11, bot + 0.008], [0.098, bot - 0.004, 0.003], [-0.12, bot - 0.004], [-0.12, bot - 0.012, 0.002], [0.108, bot - 0.012, 0.004]], 0.004, { x: s * (W / 2 + 0.002), bevel: 0.0008 }));
  k.add('vipSteel', profile([[-0.116, bot - 0.002], [-0.136, bot - 0.002], [-0.136, bot - 0.03, 0.004], [-0.116, bot - 0.03, 0.004]], W + 0.006, { holes: [], bevel: 0.002 }));
  swivel(k, 0.1, bot, 1);
  return {
    kind: 'smg', trigger, charge, mag,
    sight: { kind: 'aperture', y: ys, zRear: 0.086, zFront: -0.16, relief: 0.14 },
    grip: V(0, gy - 0.04, gz + 0.022), fore: V(0, bot - 0.02, -0.11), hip: V(0.13, -0.11, -0.4), length: 0.36,
    muzzle: V(0, 0.002, -0.242), eject: V(W / 2 + 0.002, 0.006, -0.03), magDrop: V(0, -1, Math.sin(rake)).normalize(), chargeKnob: V(0, top + 0.01, -0.1),
    long: { load: 'mag' },
    handling: { kick: 0.13, rise: 0.4, shake: 0.0026 },
  };
}

// ------------------------------------------------------------------------------- Hush SD9
export function hush(k: K): GunOut {
  k.define('hushSteel', 'hush:steel', { color: 0x18191b, metalness: 0.75, roughness: 0.55, wearColor: 0x8c9096, wear: 0.65, grime: 0.45, scratches: 0.4, grain: 0.6, scale: 11 });
  k.define('hushPoly', 'hush:poly', { color: 0x171717, metalness: 0.02, roughness: 0.8, wearColor: 0x383735, wear: 0.4, grime: 0.55, scratches: 0.2, grain: 1, scale: 20 });
  const W = 0.04, top = 0.022;
  // ---- stamped upper: tall section, side ribs, claw-mount grooves on top
  k.add('hushSteel', body([
    { z: 0.12, top, bot: -0.02, w: W, n: 3.2 }, { z: 0.0, top, bot: -0.022, w: W + 0.001, n: 3.2 }, { z: -0.1, top: top - 0.002, bot: -0.022, w: W, n: 3.2 },
  ], { per: 2, cap: 0.04 }));
  for (const s of [-1, 1]) k.add('hushSteel', body([{ z: 0.1, top: 0.008, bot: 0.0, w: 0.004, n: 2, x: s * (W / 2 + 0.0002) }, { z: -0.09, top: 0.008, bot: 0.0, w: 0.004, n: 2, x: s * (W / 2 + 0.0002) }], { per: 1, cap: 0.6 }));
  for (const z of [0.07, -0.04]) for (const s of [-1, 1]) k.add('hushSteel', box(0.004, 0.003, 0.03, s * 0.012, top + 0.001, z, 0.0008));
  port(k, 'hushSteel', 1, W / 2, 0.006, 0.02, 0.046, 0.014);
  // ---- cocking tube over the suppressor, charging handle on the left (slapped down to release)
  k.add('hushSteel', rod(0.011, -0.1, -0.27, 0.013, 0, 18));
  k.add('hushSteel', lathe([[0.006, -0.27], [0.0118, -0.27], [0.0118, -0.276], [0.008, -0.28], [0, -0.28]], 0.013, 0, 18));
  k.mesh(new THREE.PlaneGeometry(0.08, 0.005).rotateY(-Math.PI / 2).translate(-0.0108, 0.013, -0.2), darkMat());
  const charge = k.part('charge', { x: -0.012, y: 0.013, z: -0.24 });
  k.add('hushSteel', box(0.012, 0.005, 0.008, -0.016, 0.013, -0.24, 0.001), charge);
  k.add('hushPoly', profile([[-0.234, 0.016], [-0.246, 0.016], [-0.248, 0.006, 0.003], [-0.232, 0.006, 0.003]], 0.012, { x: -0.026, bevel: 0.0024 }), charge);
  k.in(k.root);
  // ---- integral suppressor: long tube with end cap, ports' collar near the receiver
  const sy = -0.008;
  k.add('hushSteel', lathe([[0.008, -0.1], [0.0175, -0.1], [0.0185, -0.11], [0.0185, -0.385], [0.017, -0.392], [0.009, -0.394], [0.0048, -0.394], [0.0048, -0.385], [0.008, -0.385]], sy, 0, 26));
  for (const z of [-0.37, -0.376]) k.add('hushSteel', lathe([[0.0185, z], [0.0192, z - 0.001], [0.0192, z - 0.003], [0.0185, z - 0.004]], sy, 0, 26));
  k.mesh(new THREE.CircleGeometry(0.0045, 14).translate(0, sy, -0.375), darkMat());
  // ---- slim polymer handguard over the back of the suppressor
  k.add('hushPoly', body([
    { z: -0.104, top: 0.006, bot: -0.036, w: 0.046, n: 2.8 }, { z: -0.16, top: 0.004, bot: -0.038, w: 0.048, n: 2.8 }, { z: -0.22, top: 0.004, bot: -0.036, w: 0.047, n: 2.8 }, { z: -0.236, top: 0.004, bot: -0.032, w: 0.044, n: 2.6 },
  ], { per: 2, cap: 0.08 }));
  for (let i = 0; i < 6; i++) k.add('hushPoly', box(0.049, 0.0025, 0.007, 0, -0.03 + i * 0.0035, -0.13 - i * 0.016, 0.0008));
  // ---- front hooded post on the cocking tube, rotary diopter drum at the rear
  const ys = 0.048;
  k.add('hushSteel', profile([[-0.252, 0.022], [-0.268, 0.022], [-0.266, 0.036, 0.003], [-0.254, 0.036, 0.003]], 0.014, { bevel: 0.0012 }));
  frontPost(k, -0.26, ys, 0.036, 'blued', 0.0024);
  k.add('hushSteel', ring(0.0112, 0.0022, ys, -0.26, 0, Math.PI * 2, 24));
  k.add('hushSteel', profile([[0.112, top - 0.001], [0.076, top - 0.001], [0.084, ys - 0.008, 0.003], [0.104, ys - 0.008, 0.003]], 0.016, { bevel: 0.0012 }));
  aperture(k, 0.094, ys, ys - 0.008, 0.0024, 0.0072, 'blued', true);
  // ---- polymer lower (trigger group), selector, pistol grip
  k.add('hushPoly', profile([[0.11, -0.022], [-0.06, -0.022], [-0.064, -0.034, 0.004], [-0.02, -0.034], [0.0, -0.064, 0.004], [0.08, -0.064, 0.004], [0.11, -0.036, 0.004]], W - 0.004, { holes: [[[-0.004, -0.04, 0.004], [-0.004, -0.058, 0.004], [0.04, -0.058, 0.004], [0.04, -0.04, 0.004]]], bevel: 0.0024 }));
  const trigger = k.part('trigger', { x: 0, y: -0.038, z: 0.022 });
  k.add('blued', profile([[0.026, -0.038], [0.024, -0.046], [0.016, -0.054, 0.003], [0.02, -0.057], [0.03, -0.046, 0.003], [0.032, -0.038]], 0.0055, { bevel: 0.0008 }), trigger);
  k.in(k.root);
  for (const s of [-1, 1]) k.add('blued', profile([[0.09, -0.024], [0.098, -0.03, 0.002], [0.09, -0.036, 0.002], [0.082, -0.03, 0.002]], 0.0026, { x: s * (W / 2 + 0.0008), bevel: 0.0006 }));
  k.add('hushPoly', pistolGrip(0.07, -0.05, 0.096, 0.3, 0.0146, 0.0178));
  // ---- retractable stock (collapsed): two rails along the receiver and a rubber-faced butt
  for (const s of [-1, 1]) k.add('hushSteel', rod(0.0036, 0.12, 0.2, 0.006, s * 0.016, 10));
  k.add('hushSteel', profile([[0.2, 0.024, 0.004], [0.214, 0.024, 0.004], [0.214, -0.062, 0.006], [0.2, -0.062, 0.004]], 0.044, { bevel: 0.003 }));
  k.add('rubber', profile([[0.213, 0.022, 0.004], [0.224, 0.022, 0.004], [0.224, -0.06, 0.005], [0.213, -0.06, 0.004]], 0.046, { bevel: 0.0025 }));
  // ---- curved 30-round magazine
  const mag = k.part('mag', { x: 0, y: -0.03, z: -0.07 });
  curvedMag(k, { zf: -0.088, zb: -0.058, y: -0.024, len: 0.17, w: 0.022, curve: 0.046, ribs: 'side', fin: 'hushSteel', round: { r: 0.0046 } }, mag);
  k.in(k.root);
  k.add('hushSteel', profile([[-0.054, -0.022], [-0.092, -0.022], [-0.094, -0.036, 0.003], [-0.052, -0.036, 0.003]], 0.028, { bevel: 0.0015 })); // magwell
  swivel(k, 0.205, -0.06, 1);
  return {
    kind: 'smg', trigger, charge, mag,
    sight: { kind: 'aperture', y: ys, zRear: 0.094, zFront: -0.26, relief: 0.13 },
    grip: V(0, -0.082, 0.08), fore: V(0, -0.04, -0.17), hip: V(0.13, -0.13, -0.42), length: 0.62,
    muzzle: V(0, sy, -0.396), eject: V(W / 2 + 0.002, 0.006, 0.02), magDrop: V(0, -1, -0.28).normalize(), chargeKnob: V(-0.028, 0.012, -0.24),
    long: { load: 'mag' },
    handling: { flash: 0.022, kick: 0.12, rise: 0.32 },
  };
}

// ----------------------------------------------------------------------------- Tempest 71
export function tempest(k: K): GunOut {
  k.define('tWood', 'tempest:wood', { color: 0x3c1e10, metalness: 0, roughness: 0.4, wearColor: 0x6e4428, wear: 0.5, grime: 0.45, scratches: 0.22, grain: 0.9, scale: 7, vein: 0.85, veinAlongZ: true });
  k.define('tCheck', 'tempest:check', { color: 0x321a0d, metalness: 0, roughness: 0.6, wearColor: 0x5e3e24, wear: 0.4, grime: 0.55, scratches: 0.1, grain: 0.6, scale: 8, checker: 1, pitch: 1 });
  k.define('tSteel', 'tempest:steel', { color: 0x15171b, metalness: 0.92, roughness: 0.3, wearColor: 0x8e949c, wear: 0.55, grime: 0.25, scratches: 0.4, grain: 0.4, scale: 11 });
  k.define('tPlate', 'tempest:plate', { color: 0x4c4d50, metalness: 1, roughness: 0.3, wearColor: 0x9a9690, wear: 0.4, grime: 0.35, scratches: 0.3, grain: 0.35, scale: 12, engrave: 0.85, pitch: 1.15 });
  const W = 0.038;
  // ---- receiver: hinged upper with rounded back, side plates engraved by hand
  k.add('tSteel', body([
    { z: 0.07, top: 0.012, bot: -0.022, w: W - 0.002, n: 2.2 }, { z: 0.04, top: 0.026, bot: -0.022, w: W, n: 2.6 },
    { z: -0.08, top: 0.028, bot: -0.022, w: W, n: 2.8 }, { z: -0.12, top: 0.026, bot: -0.022, w: W, n: 2.8 },
  ], { per: 2, cap: 0.1 }));
  for (const s of [-1, 1]) k.add('tPlate', profile([[0.03, 0.02, 0.004], [-0.07, 0.022, 0.004], [-0.07, -0.016, 0.004], [0.03, -0.016, 0.004]], 0.0012, { x: s * (W / 2 + 0.0002), bevel: 0.0003 }));
  for (const z of [0.024, -0.064]) for (const s of [-1, 1]) rivet(k, 'gold', s * (W / 2 + 0.0008), 0.002, z, 0.0022);
  port(k, 'tSteel', 1, W / 2 + 0.0012, 0.006, -0.03, 0.05, 0.012);
  // bolt handle in its slot (right)
  const charge = k.part('charge', { x: W / 2, y: 0.002, z: -0.004 });
  k.add('tSteel', box(0.012, 0.006, 0.008, W / 2 + 0.006, 0.002, -0.004, 0.0012), charge);
  k.add('tSteel', lathe([[0, 0], [0.0045, 0], [0.005, 0.005], [0.0042, 0.009], [0, 0.0095]], 0, 0, 12).rotateZ(-Math.PI / 2).translate(W / 2 + 0.011, 0.002, -0.004), charge);
  k.in(k.root);
  k.add('tSteel', box(0.004, 0.006, 0.07, W / 2 + 0.0008, 0.002, -0.03, 0.0008)); // slot rim
  // ---- perforated barrel jacket with the slanted muzzle-brake face, barrel inside
  const jz0 = -0.12, jz1 = -0.36;
  const holes: P[][] = [];
  for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) holes.push(ngon(jz0 - 0.03 - i * 0.034 - r * 0.017, r ? 0.008 : -0.008, 0.0052, 12));
  const jacket: P[] = [[jz0, 0.024, 0.004], [jz1 + 0.018, 0.024, 0.004], [jz1 - 0.012, -0.024, 0.002], [jz0, -0.024, 0.004]];
  for (const s of [-1, 1]) k.add('tSteel', profile(jacket, 0.0018, { x: s * 0.0225, holes, bevel: 0.0005 }));
  k.add('tSteel', body([{ z: jz0, top: 0.0262, bot: 0.022, w: 0.046, n: 2 }, { z: jz1 + 0.018, top: 0.0262, bot: 0.022, w: 0.046, n: 2 }], { per: 1, cap: 0.02 }));
  k.add('tSteel', body([{ z: jz0, top: -0.022, bot: -0.0262, w: 0.046, n: 2 }, { z: jz1 - 0.012, top: -0.022, bot: -0.0262, w: 0.046, n: 2 }], { per: 1, cap: 0.02 }));
  // slanted front face: the jacket nose doubles as a muzzle brake / compensator
  k.add('tSteel', section([[-0.024, -0.024, 0.004], [0.024, -0.024, 0.004], [0.024, 0.024, 0.006], [-0.024, 0.024, 0.006]], 0.002, -0.002, { holes: [ngon(0, 0, 0.0055, 16)], bevel: 0.0008 })
    .applyMatrix4(new THREE.Matrix4().makeShear(0, 0, 0, 0, 0, 0.62)).translate(0, 0, jz1 + 0.003));
  barrel(k, 'tSteel', [[0.009, jz0], [0.0082, jz0 - 0.04], [0.0076, jz1 + 0.02]], 0, 0.0039);
  // ---- sights: hooded front post at the jacket front, flip L rear on the receiver
  const ys = 0.046;
  k.add('tSteel', profile([[jz1 + 0.034, 0.024], [jz1 + 0.018, 0.024], [jz1 + 0.02, ys - 0.006, 0.003], [jz1 + 0.032, ys - 0.006, 0.003]], 0.012, { bevel: 0.001 }));
  frontPost(k, jz1 + 0.026, ys, ys - 0.007, 'blued', 0.0024);
  k.add('tSteel', ring(0.0104, 0.002, ys, jz1 + 0.026, 0, Math.PI, 20));
  k.add('tSteel', box(0.022, 0.006, 0.026, 0, 0.03, 0.022, 0.0012));
  rearNotch(k, 0.016, ys, 0.032, 'tSteel', 0.0034, 0.006, 0.004, 0.004);
  // ---- one-piece wood stock: forend under the receiver, wrist with checkered panels, butt
  k.add('tWood', body([
    { z: -0.124, top: -0.012, bot: -0.03, w: 0.042, n: 2.6 }, { z: -0.04, top: -0.012, bot: -0.036, w: 0.046, n: 2.6 }, { z: 0.04, top: -0.008, bot: -0.04, w: 0.046, n: 2.6 },
    { z: 0.07, top: 0.006, bot: -0.048, w: 0.044, n: 2.6 },
  ], { cap: 0.2 }));
  k.add('tWood', stock({ z0: 0.06, z1: 0.39, topWrist: 0.008, topHeel: -0.006, botWrist: -0.048, botToe: -0.13, wWrist: 0.034, wButt: 0.046, wristAt: 0.26, nose: 0.004 }));
  for (const s of [-1, 1]) k.add('tCheck', profile([[0.16, -0.012, 0.006], [0.1, -0.008, 0.006], [0.1, -0.04, 0.006], [0.16, -0.046, 0.006]], 0.0016, { x: s * 0.0168, bevel: 0.0004 }));
  k.add('tSteel', buttPlate(0.388, -0.004, -0.132, 0.047, 0.006));
  k.add('tSteel', box(0.03, 0.03, 0.002, 0, -0.06, 0.392, 0.0005)); // trap door
  // ---- trigger guard with the selector in front of the trigger; gold-washed trigger
  const trigger = triggerGroup(k, 0.07, -0.044, 'tSteel', 0.05);
  k.add('tSteel', box(0.008, 0.006, 0.01, 0, -0.04, 0.03, 0.0012));
  // ---- 71-round drum: body, front face with concentric rings, winding key, rear feed tower
  const mag = k.part('mag', { x: 0, y: -0.06, z: -0.06 });
  const dy = -0.105, dz = -0.07, R = 0.068;
  k.add('tSteel', lathe([[0, -0.024], [R - 0.004, -0.024], [R, -0.019], [R, 0.019], [R - 0.004, 0.024], [0, 0.024]], 0, 0, 40).rotateY(Math.PI / 2).translate(0, dy, dz), mag);
  for (const s of [-1, 1]) for (const rr of [0.03, 0.05]) k.add('tSteel', ring(rr, 0.0018, 0, 0, 0, Math.PI * 2, 36).rotateY(Math.PI / 2).translate(s * 0.0242, dy, dz), mag);
  k.add('gold', lathe([[0, 0], [0.012, 0], [0.012, 0.004], [0.006, 0.006], [0, 0.006]], 0, 0, 20).rotateZ(-Math.PI / 2).translate(0.024, dy, dz), mag);
  k.add('tSteel', box(0.003, 0.02, 0.004, 0.032, dy, dz, 0.0008), mag);
  k.add('tSteel', profile([[dz + 0.022, -0.034], [dz - 0.016, -0.034], [dz - 0.02, dy + R - 0.01, 0.004], [dz + 0.026, dy + R - 0.01, 0.004]], 0.026, { bevel: 0.0014 }), mag);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; k.add('tSteel', box(0.044, 0.0026, 0.0026, 0, dy + Math.sin(a) * (R - 0.0008), dz + Math.cos(a) * (R - 0.0008), 0.0005).rotateX(0)); }
  for (const s of [-1, 1]) screw(k, 'tSteel', s, dy, dz, s * 0.024, 0.0045);
  k.in(k.root);
  swivel(k, -0.1, -0.03, -1);
  swivel(k, 0.3, -0.11);
  return {
    kind: 'smg', trigger, charge, mag,
    sight: { kind: 'iron', y: ys, zRear: 0.016, zFront: jz1 + 0.026, relief: 0.2 },
    grip: V(0, -0.068, 0.096), fore: V(0, -0.038, -0.07), hip: V(0.14, -0.15, -0.42), length: 0.84,
    muzzle: V(0, 0, jz1 - 0.008), eject: V(W / 2 + 0.002, 0.006, -0.03), magDrop: V(0, -1, -0.12).normalize(), chargeKnob: V(W / 2 + 0.012, 0.002, -0.004),
    long: { load: 'mag' },
    handling: { kick: 0.13, rise: 0.36, shake: 0.003 },
  };
}

// -------------------------------------------------------------------------- Thompson M1928
export function thompson(k: K): GunOut {
  k.define('tWal', 'thompson:walnut', { color: 0x4d2a14, metalness: 0, roughness: 0.46, wearColor: 0x7e5232, wear: 0.6, grime: 0.55, scratches: 0.28, grain: 0.9, scale: 7, vein: 0.8, veinAlongZ: true });
  k.define('tGrip', 'thompson:grip', { color: 0x4a2813, metalness: 0, roughness: 0.48, wearColor: 0x7e5232, wear: 0.6, grime: 0.55, scratches: 0.25, grain: 0.9, scale: 7, vein: 0.7 });
  k.define('tBlue', 'thompson:blued', { color: 0x16181c, metalness: 0.92, roughness: 0.32, wearColor: 0x8f949b, wear: 0.65, grime: 0.3, scratches: 0.45, grain: 0.4, scale: 11 });
  const W = 0.034, top = 0.024, bot = -0.02;
  // ---- milled receiver block with the cocking-knob slot on top, frame (lower) under it
  k.add('tBlue', profile([[0.105, bot], [0.105, top - 0.004, 0.003], [0.1, top, 0.003], [-0.132, top, 0.003], [-0.136, top - 0.008, 0.003], [-0.136, bot]], W, { bevel: 0.0018 }));
  for (const s of [-1, 1]) k.add('tBlue', box(0.0016, 0.003, 0.2, s * (W / 2 + 0.0002), top - 0.008, -0.02, 0.0005));
  k.mesh(new THREE.PlaneGeometry(0.006, 0.13).rotateX(-Math.PI / 2).translate(0, top + 0.0003, -0.05), darkMat());
  const charge = k.part('charge', { x: 0, y: top + 0.006, z: -0.1 });
  k.add('tBlue', post(0.0016, 0.006, 0, top - 0.002, -0.1), charge);
  k.add('tBlue', lathe([[0, 0], [0.0065, 0], [0.0072, 0.004], [0.0065, 0.008], [0, 0.0085]], 0, 0, 16).rotateX(-Math.PI / 2).translate(0, top + 0.004, -0.1), charge);
  k.in(k.root);
  port(k, 'tBlue', 1, W / 2, 0.006, -0.06, 0.05, 0.014);
  k.add('tBlue', profile([[0.105, bot], [-0.03, bot], [-0.03, bot - 0.022, 0.003], [0.06, bot - 0.022], [0.105, bot - 0.014, 0.004]], W - 0.004, { bevel: 0.0016 }));
  k.add('tBlue', profile([[-0.03, bot], [-0.136, bot], [-0.136, bot - 0.012, 0.004], [-0.03, bot - 0.012]], W - 0.004, { bevel: 0.0016 }));
  // fire-selector and safety levers (left)
  for (const [z, a] of [[0.07, 0.4], [0.03, -0.3]] as [number, number][]) {
    k.add('tBlue', lathe([[0, 0], [0.0052, 0], [0.0052, 0.002], [0, 0.002]], 0, 0, 14).rotateZ(Math.PI / 2).translate(-W / 2 - 0.0012, bot - 0.008, z));
    k.add('tBlue', box(0.002, 0.004, 0.024, -W / 2 - 0.002, 0, 0, 0.0006).rotateX(a).translate(0, bot - 0.008, z - 0.008));
  }
  // ---- rear sight (protected aperture leaf) and blade front sight on the compensator
  const ys = 0.044;
  k.add('tBlue', profile([[0.098, top], [0.074, top], [0.078, ys - 0.008, 0.002], [0.094, ys - 0.008, 0.002]], 0.022, { bevel: 0.0012 }));
  aperture(k, 0.086, ys, ys - 0.008, 0.0022, 0.0062, 'blued', true);
  // ---- finned barrel, plain muzzle section, Cutts compensator with its slots
  finnedSleeve(k, 'tBlue', -0.136, -0.27, 0, 0.0115, 0.016, 0.0072);
  barrel(k, 'tBlue', [[0.0116, -0.136], [0.0108, -0.27], [0.0098, -0.3], [0.0098, -0.33]], 0, 0.0057);
  const cz0 = -0.33, cz1 = -0.388;
  k.add('tBlue', section(ngon(0, 0, 0.0145, 24), cz0, cz1, { holes: [ngon(0, 0, 0.0075, 18)], bevel: 0.0008 }));
  for (let i = 0; i < 4; i++) k.mesh(new THREE.PlaneGeometry(0.014, 0.003).rotateX(-Math.PI / 2).translate(0, 0.0146, cz0 - 0.016 - i * 0.009), darkMat());
  k.add('tBlue', profile([[cz0 - 0.03, 0.014], [cz0 - 0.046, 0.014], [cz0 - 0.044, ys - 0.0005, 0.001], [cz0 - 0.034, ys - 0.0005, 0.001]], 0.0024, { bevel: 0.0004 }));
  // ---- wood: vertical foregrip with finger grooves, pistol grip with finger grooves, butt stock
  const fz = -0.2;
  k.add('tBlue', box(0.022, 0.008, 0.032, 0, -0.016, fz, 0.0015));
  k.add('tGrip', pistolGrip(fz + 0.004, -0.02, 0.098, -0.05, 0.0142, 0.016, 0));
  k.add('tGrip', pistolGrip(0.06, bot - 0.016, 0.098, 0.3, 0.0146, 0.018));
  const trigger = triggerGroup(k, 0.034, bot - 0.022, 'tBlue', 0.048);
  k.add('tWal', stock({ z0: 0.104, z1: 0.43, topWrist: 0.012, topHeel: -0.016, botWrist: -0.034, botToe: -0.13, wWrist: 0.034, wButt: 0.044, wristAt: 0.16 }));
  k.add('tBlue', buttPlate(0.428, -0.014, -0.132, 0.045, 0.006));
  k.add('tBlue', box(0.03, 0.02, 0.012, 0, -0.004, 0.11, 0.0015)); // stock slide plate
  swivel(k, 0.36, -0.118);
  swivel(k, -0.24, -0.014);
  // ---- 30-round stick magazine straight down in front of the guard
  const mag = k.part('mag', { x: 0, y: bot - 0.01, z: -0.075 });
  curvedMag(k, { zf: -0.098, zb: -0.052, y: bot - 0.004, len: 0.2, w: 0.024, curve: 0, ribs: 'side', fin: 'tBlue', round: { r: 0.0058 }, holes: 3 }, mag);
  k.in(k.root);
  return {
    kind: 'smg', trigger, charge, mag,
    sight: { kind: 'aperture', y: ys, zRear: 0.086, zFront: cz0 - 0.038, relief: 0.13 },
    grip: V(0, -0.074, 0.074), fore: V(0, -0.052, fz), hip: V(0.14, -0.15, -0.42), length: 0.83,
    muzzle: V(0, 0, cz1 - 0.002), eject: V(W / 2 + 0.002, 0.006, -0.06), magDrop: V(0, -1, 0), chargeKnob: V(0, top + 0.008, -0.1),
    long: { load: 'mag' },
    handling: { kick: 0.16, rise: 0.44, shake: 0.003 },
  };
}
