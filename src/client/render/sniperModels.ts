import * as THREE from 'three';
import type { GunOut } from './weaponModels';
import { frontPost, lensMat, rearNotch, rifleGrip, riflescope, triggerGroup } from './weaponModels';
import { flutedOutline, hollow, rail } from './gunKit';
import { screw } from './revolverModels';
import {
  V, barrel, bipod, body, box, buttPlate, cartridge, darkMat, lathe, ngon, pin, pistolGrip, port, profile, rod, section, stock, swivel,
  type K, type P,
} from './longGunKit';

/**
 * Precision rifles of the arsenal expansion: Huntsman (classic turn-bolt, scout scope, stripper
 * clips), Bastion (.50 semi-automatic anti-materiel) and Requiem (straight-pull, engraved).
 * Bore axis on y = 0.
 */

/** Slim one-inch hunting scope: bells, turret saddle with capped turrets, rings on bases. */
function huntingScope(k: K, fin: string, z0: number, z1: number, ys: number, baseY: number, rings: number[], ringFin = fin) {
  k.add(fin, lathe([[0.011, z0], [0.0172, z0], [0.0178, z0 - 0.006], [0.0172, z0 - 0.048], [0.0128, z0 - 0.072], [0.0128, z1 + 0.07], [0.0186, z1 + 0.034], [0.0196, z1 + 0.004], [0.0176, z1], [0.0152, z1]], ys, 0, 28));
  const zs = (z0 + z1) / 2 + 0.01;
  k.add(fin, lathe([[0.0128, zs + 0.018], [0.0152, zs + 0.013], [0.0152, zs - 0.013], [0.0128, zs - 0.018]], ys, 0, 24));
  k.add(fin, lathe([[0, 0], [0.0082, 0], [0.0082, 0.011], [0.0068, 0.013], [0, 0.013]], 0, 0, 20).rotateX(-Math.PI / 2).translate(0, ys + 0.0135, zs));
  k.add(fin, lathe([[0, 0], [0.0078, 0], [0.0078, 0.01], [0.0064, 0.012], [0, 0.012]], 0, 0, 20).rotateX(-Math.PI / 2).rotateZ(-Math.PI / 2).translate(0.0135, ys, zs));
  for (const zr of rings) {
    k.add(ringFin, hollow(0.0158, 0.0128, zr + 0.0075, zr - 0.0075, ys, 0, 24));
    k.add(ringFin, profile([[zr + 0.0085, baseY], [zr - 0.0085, baseY], [zr - 0.0075, ys - 0.012, 0.002], [zr + 0.0075, ys - 0.012, 0.002]], 0.016, { bevel: 0.0012 }));
    for (const s of [-1, 1]) k.add('blued', pin(0.0022, 0.004, s * 0.0168, ys - 0.004, zr, 10));
  }
  k.mesh(new THREE.CircleGeometry(0.0166, 26).translate(0, ys, z1 + 0.004), lensMat());
  k.mesh(new THREE.CircleGeometry(0.0108, 20).translate(0, ys, z0 - 0.002), lensMat());
}

// ------------------------------------------------------------------------------- Huntsman .30-06
export function huntsman(k: K): GunOut {
  k.define('hnBlue', 'huntsman:blued', { color: 0x1b1d21, metalness: 0.88, roughness: 0.4, wearColor: 0x9a9da3, wear: 0.75, grime: 0.5, scratches: 0.5, grain: 0.5, scale: 10 });
  k.define('hnWal', 'huntsman:walnut', { color: 0x4a2716, metalness: 0, roughness: 0.48, wearColor: 0x7a5034, wear: 0.65, grime: 0.6, scratches: 0.35, grain: 1, scale: 7, vein: 0.85, veinAlongZ: true });
  k.define('hnGrip', 'huntsman:grip', { color: 0x40210f, metalness: 0, roughness: 0.58, wearColor: 0x6e4a2e, wear: 0.5, grime: 0.6, scratches: 0.15, grain: 0.7, scale: 8, vein: 0.5, checker: 1, pitch: 1.1 });
  // ---- round receiver: rear bridge with the stripper-clip guide, front ring, top loading opening
  k.add('hnBlue', lathe([[0, 0.106], [0.0145, 0.106], [0.0158, 0.099], [0.0158, 0.082], [0.0168, 0.078], [0.0168, 0.06], [0.0158, 0.056], [0.0158, -0.08], [0.0174, -0.084], [0.0174, -0.122], [0, -0.122]], 0, 0, 26));
  k.mesh(new THREE.PlaneGeometry(0.0128, 0.112).rotateX(-Math.PI / 2).translate(0, 0.0162, -0.0005), darkMat());
  port(k, 'hnBlue', 1, 0.0158, 0.004, -0.0, 0.07, 0.012, false);
  for (const s of [-1, 1]) k.add('hnBlue', box(0.004, 0.006, 0.012, s * 0.0078, 0.0186, 0.069, 0.0008)); // clip guide lips
  // ---- bolt: body seen through the opening, shroud with safety flag, bent handle with a pear knob
  const bolt = k.part('bolt', { x: 0, y: 0, z: 0 });
  k.add('bare', rod(0.0098, 0.104, -0.054, 0, 0, 18), bolt);
  k.add('hnBlue', lathe([[0, 0.104], [0.0118, 0.104], [0.0122, 0.112], [0.0108, 0.128], [0.006, 0.134], [0, 0.134]], 0, 0, 20), bolt);
  k.add('hnBlue', box(0.0024, 0.012, 0.008, 0, 0.016, 0.118, 0.0008), bolt); // safety flag
  const HA = -0.62; // handle swept down along the stock
  k.add('bare', rod(0.0034, 0, 0.034, 0, 0, 12).rotateY(Math.PI / 2).rotateZ(HA).translate(0.008, 0, 0.088), bolt);
  k.add('bare', new THREE.SphereGeometry(0.0075, 16, 12).scale(1, 1.15, 1.1).translate(0.008 + Math.cos(HA) * 0.036, Math.sin(HA) * 0.036, 0.088), bolt);
  k.in(k.root);
  // ---- barrel, barrel-band swivel, hooded front sight, rear leaf
  barrel(k, 'hnBlue', [[0.0146, -0.122], [0.0142, -0.15], [0.012, -0.26], [0.0098, -0.66]], 0, 0.0039, 0, 24);
  k.add('hnBlue', lathe([[0.0098, -0.646], [0.0112, -0.646], [0.0112, -0.656], [0.0098, -0.656]], 0, 0, 18));
  k.add('hnBlue', profile([[-0.634, 0.008], [-0.656, 0.008], [-0.656, 0.014, 0.002], [-0.634, 0.012, 0.002]], 0.01, { bevel: 0.0008 }));
  frontPost(k, -0.648, 0.022, 0.013, 'hnBlue', 0.0022, 0);
  rearNotch(k, -0.4, 0.022, 0.0108, 'hnBlue', 0.0032, 0.005, 0.004, 0.005);
  // ---- forward (scout) scope on a barrel base: leaves the action open for stripper clips
  const ys = 0.036;
  k.add('hnBlue', profile([[-0.15, 0.0138], [-0.33, 0.0118], [-0.33, 0.016, 0.002], [-0.15, 0.018, 0.002]], 0.012, { bevel: 0.0008 }));
  huntingScope(k, 'hnBlue', -0.128, -0.37, ys, 0.016, [-0.18, -0.3]);
  // ---- walnut sporter: forend with a schnabel tip, action area, pistol-grip stock with Monte Carlo comb
  k.add('hnWal', body([
    { z: 0.108, top: -0.002, bot: -0.038, w: 0.042, n: 2.6 }, { z: -0.122, top: -0.002, bot: -0.038, w: 0.042, n: 2.6 }, { z: -0.25, top: 0.0, bot: -0.032, w: 0.04, n: 2.6 },
    { z: -0.4, top: 0.0, bot: -0.03, w: 0.037, n: 2.6 }, { z: -0.43, top: 0.0, bot: -0.034, w: 0.034, n: 2.4 }, { z: -0.442, top: 0.0, bot: -0.02, w: 0.03, n: 2.4 },
  ], { cap: 0.1 }));
  k.add('hnWal', stock({ z0: 0.1, z1: 0.46, topWrist: 0.006, topHeel: 0.004, botWrist: -0.034, botToe: -0.122, wWrist: 0.034, wButt: 0.044, wristAt: 0.2, nose: 0.002 }));
  k.add('hnGrip', pistolGrip(0.118, -0.03, 0.06, 0.78, 0.0158, 0.02));
  k.add('hnBlue', lathe([[0, 0], [0.0148, 0], [0.0148, 0.003], [0, 0.004]], 0, 0, 20).rotateX(Math.PI / 2).rotateX(-0.78).translate(0, -0.074, 0.17));
  k.add('rubber', buttPlate(0.458, 0.006, -0.124, 0.045, 0.014));
  // ---- bottom metal: hinged floor plate, trigger guard, trigger
  k.add('hnBlue', profile([[0.03, -0.036], [-0.07, -0.036], [-0.074, -0.04, 0.003], [0.03, -0.04, 0.003]], 0.026, { bevel: 0.0008 }));
  const trigger = triggerGroup(k, 0.07, -0.036, 'hnBlue', 0.05);
  swivel(k, 0.4, -0.114);
  swivel(k, -0.36, -0.031);
  // ---- stripper clip (five rounds) shown at the guide while reloading
  const mag = k.part('mag', { x: 0, y: 0.022, z: 0.069 });
  k.add('steel', profile([[0.074, 0.016], [0.066, 0.016], [0.066, 0.078, 0.001], [0.074, 0.078, 0.001]], 0.0126, { holes: [[[0.072, 0.02], [0.068, 0.02], [0.068, 0.074], [0.072, 0.074]]], bevel: 0.0004 }), mag);
  for (let i = 0; i < 5; i++) cartridge(k, 0.071, 0.084, 0.0059, 0.0215 + i * 0.0118, 0, mag, 'copper', 0.6);
  mag.visible = false; // only brought in by the left hand while reloading
  k.in(k.root);
  return {
    kind: 'bolt', trigger, bolt, mag,
    sight: { kind: 'scope', y: ys, zRear: -0.128, zFront: -0.37, relief: 0.24 },
    grip: V(0, -0.062, 0.15), fore: V(0, -0.044, -0.3), hip: V(0.155, -0.17, -0.45), length: 1.12,
    muzzle: V(0, 0, -0.66), eject: V(0.017, 0.008, 0.0), magDrop: V(0, 1, 0), boltKnob: V(0.008 + Math.cos(HA) * 0.036, Math.sin(HA) * 0.036, 0.088),
    loadPoint: V(0, 0.03, 0.069),
    long: { load: 'stripper', boltTravel: 0.085, round: 'rifle' },
  };
}

// ---------------------------------------------------------------------------------- Bastion .50
export function bastion(k: K): GunOut {
  k.define('bsPark', 'bastion:parkerized', { color: 0x2c2d2b, metalness: 0.5, roughness: 0.68, wearColor: 0x8e9088, wear: 0.55, grime: 0.6, scratches: 0.45, grain: 0.8, scale: 14 });
  k.define('bsBbl', 'bastion:barrel', { color: 0x1a1b1c, metalness: 0.8, roughness: 0.45, wearColor: 0x7c7f84, wear: 0.4, grime: 0.55, scratches: 0.35, grain: 0.5, scale: 12 });
  const W = 0.05, top = 0.03;
  // ---- upper receiver and barrel jacket in one stamped body: cooling holes, ejection port, top rail
  const holes: P[][] = [];
  for (let i = 0; i < 6; i++) holes.push(ngon(-0.25 - i * 0.042, 0.009, 0.0085, 14));
  k.add('bsPark', profile([[0.15, -0.016, 0.003], [0.15, top - 0.004, 0.004], [0.142, top, 0.003], [-0.5, top, 0.004], [-0.51, top - 0.01, 0.004], [-0.51, -0.012, 0.004], [-0.2, -0.016]], W, { holes, bevel: 0.0026 }));
  for (let i = 0; i < 6; i++) k.mesh(new THREE.PlaneGeometry(0.017, 0.017).rotateY(Math.PI / 2).translate(0, 0.009, -0.25 - i * 0.042), darkMat()); // dark core behind the holes
  port(k, 'bsPark', 1, W / 2, 0.004, 0.02, 0.09, 0.022);
  const railY = top + 0.006;
  k.add('bsPark', box(0.026, 0.006, 0.5, 0, top + 0.002, -0.14, 0.0012));
  k.add('bsPark', rail(0.13, -0.44, railY, 0.022));
  // ---- lower receiver: magwell, pistol grip, trigger; monopod-style stock with cheek piece and pad
  k.add('bsPark', profile([[0.15, -0.016], [-0.14, -0.016], [-0.14, -0.04, 0.004], [-0.115, -0.048, 0.004], [0.04, -0.048, 0.004], [0.06, -0.042], [0.15, -0.042, 0.004]], W - 0.004, { bevel: 0.0024 }));
  k.add('bsPark', profile([[-0.004, -0.042], [-0.124, -0.042], [-0.124, -0.062, 0.003], [-0.004, -0.062, 0.003]], W, {
    holes: [[[-0.008, -0.05], [-0.12, -0.05], [-0.12, -0.066], [-0.008, -0.066]]], bevel: 0.0014,
  }));
  const trigger = triggerGroup(k, 0.074, -0.042, 'bsPark', 0.05);
  rifleGrip(k, 0.11, -0.046, 'polymer', 0.32, 0.1, 0.034);
  k.add('bsPark', profile([[0.15, top - 0.002], [0.43, 0.014, 0.006], [0.44, 0.008, 0.004], [0.44, -0.1, 0.008], [0.42, -0.104, 0.006], [0.34, -0.06, 0.014], [0.24, -0.05, 0.014], [0.2, -0.06, 0.012], [0.16, -0.052], [0.15, -0.042]], W - 0.006, {
    holes: [[[0.29, -0.006, 0.008], [0.4, -0.01, 0.008], [0.4, -0.07, 0.01], [0.33, -0.044, 0.01], [0.29, -0.036, 0.008]]], bevel: 0.004,
  }));
  k.add('bsPark', body([{ z: 0.2, top: top + 0.012, bot: top - 0.006, w: 0.034, n: 3 }, { z: 0.38, top: top + 0.008, bot: 0.006, w: 0.036, n: 3 }], { per: 1, cap: 0.15 }));
  k.add('rubber', profile([[0.438, 0.012, 0.006], [0.462, 0.012, 0.006], [0.462, -0.106, 0.008], [0.438, -0.106, 0.006]], W - 0.002, { bevel: 0.004 }));
  for (let i = 0; i < 6; i++) k.add('rubber', box(W, 0.003, 0.02, 0, 0.0 - i * 0.018, 0.452, 0.001));
  for (const z of [0.12, -0.08, -0.46]) for (const s of [-1, 1]) screw(k, 'bsPark', s, -0.006, z, s * (W / 2 + 0.0002), 0.003);
  // ---- charging handle on the right
  const charge = k.part('charge', { x: W / 2, y: 0.012, z: -0.06 });
  k.add('steel', box(0.016, 0.012, 0.02, W / 2 + 0.008, 0.012, -0.06, 0.003), charge);
  k.add('polymer', lathe([[0, 0], [0.007, 0], [0.008, 0.008], [0.006, 0.016], [0, 0.016]], 0, 0, 14).rotateZ(-Math.PI / 2).translate(W / 2 + 0.014, 0.012, -0.06), charge);
  k.in(k.root);
  // ---- heavy fluted barrel and the double-chamber arrowhead brake
  barrel(k, 'bsBbl', [[0.019, -0.51], [0.0175, -0.54], [0.0165, -0.84]], 0, 0.0066, 0, 26);
  const fl = flutedOutline(0, 0.0185, 6, 0.006, 0.022, 0, 96).map(([x, y]) => [x, y] as P);
  k.add('bsBbl', section(fl, -0.56, -0.8, { holes: [ngon(0, 0, 0.0066, 18)], bevel: 0.0004, curve: 2 }));
  const bz = -0.84, bl = 0.11;
  k.add('bsPark', profile([[bz, 0.022, 0.004], [bz - bl + 0.02, 0.024, 0.004], [bz - bl, 0.014, 0.006], [bz - bl, -0.014, 0.006], [bz - bl + 0.02, -0.024, 0.004], [bz, -0.022, 0.004]], 0.05, {
    holes: [[[bz - 0.016, 0.014, 0.003], [bz - 0.044, 0.014, 0.003], [bz - 0.044, -0.014, 0.003], [bz - 0.016, -0.014, 0.003]], [[bz - 0.058, 0.015, 0.003], [bz - 0.088, 0.015, 0.003], [bz - 0.088, -0.015, 0.003], [bz - 0.058, -0.015, 0.003]]],
    bevel: 0.003, curve: 4,
  }));
  k.mesh(new THREE.CircleGeometry(0.0068, 16).translate(0, 0, bz - bl - 0.0002), darkMat());
  // ---- folding bipod on the jacket, carry handle
  bipod(k, 'bsPark', -0.46, -0.016, 0.22, 0.016);
  k.add('bsPark', profile([[-0.06, top + 0.016], [-0.16, top + 0.016], [-0.17, railY + 0.004, 0.004], [-0.15, railY + 0.004], [-0.145, top + 0.01, 0.004], [-0.075, top + 0.01, 0.004], [-0.07, railY + 0.004], [-0.05, railY + 0.004, 0.004]], 0.012, { bevel: 0.0014, x: -0.016 }));
  // ---- 10-round box magazine
  const mag = k.part('mag', { x: 0, y: -0.05, z: -0.064 });
  k.add('bsPark', profile([[-0.006, -0.046], [-0.122, -0.046], [-0.122, -0.12, 0.004], [-0.004, -0.12, 0.004]], W - 0.008, { bevel: 0.002 }), mag);
  for (let i = 0; i < 5; i++) k.add('bsPark', box(0.0012, 0.05, 0.004, (W - 0.008) / 2 + 0.0004, -0.084, -0.02 - i * 0.022, 0.0003), mag);
  k.add('steel', profile([[-0.002, -0.118], [-0.126, -0.118], [-0.126, -0.126, 0.003], [-0.002, -0.126, 0.003]], W - 0.004, { bevel: 0.0012 }), mag);
  cartridge(k, -0.008, 0.136, 0.0105, -0.034, 0, mag, 'copper', 0.62);
  k.in(k.root);
  const ys = railY + 0.0085 + 0.03;
  riflescope(k, 0.13, -0.29, ys, railY + 0.0085);
  return {
    kind: 'rifle', trigger, charge, mag,
    sight: { kind: 'scope', y: ys, zRear: 0.13, zFront: -0.29, relief: 0.08 },
    grip: V(0, -0.078, 0.122), fore: V(0, -0.06, -0.3), hip: V(0.16, -0.18, -0.46), length: 1.4,
    muzzle: V(0, 0, bz - bl - 0.002), eject: V(W / 2 + 0.002, 0.004, 0.02), magDrop: V(0, -1, 0.06).normalize(), chargeKnob: V(W / 2 + 0.02, 0.012, -0.06),
    handling: { flash: 0.5 },
  };
}

// -------------------------------------------------------------------------------- Requiem 7mm
export function requiem(k: K): GunOut {
  k.define('rqEng', 'requiem:engraved', { color: 0x55575b, metalness: 1, roughness: 0.3, wearColor: 0x8a8682, wear: 0.25, grime: 0.35, scratches: 0.25, grain: 0.35, scale: 12, engrave: 0.95, pitch: 1.05 });
  k.define('rqBlue', 'requiem:blued', { color: 0x121416, metalness: 0.92, roughness: 0.3, wearColor: 0x8e949c, wear: 0.4, grime: 0.3, scratches: 0.35, grain: 0.4, scale: 11 });
  const lam = { color: 0x3b2c22, metalness: 0, roughness: 0.42, wearColor: 0x6a5240, wear: 0.4, grime: 0.45, scratches: 0.25, grain: 1, scale: 6, vein: 1, veinAlongZ: true };
  k.define('rqLam', 'requiem:laminate', lam);
  k.define('rqStock', 'requiem:stock', { ...lam, checker: 1, pitch: 1.2, panel: [0.148, -0.094, 0.02, 0.028, 0.3] });
  // ---- engraved receiver with gold inlay lines; straight-pull bolt
  k.add('rqEng', lathe([[0, 0.1], [0.0148, 0.1], [0.0162, 0.092], [0.0162, -0.098], [0.0174, -0.102], [0.0174, -0.118], [0, -0.118]], 0, 0, 28));
  for (const s of [-1, 1]) for (const y of [0.0105, -0.0105]) k.add('gold', box(0.0008, 0.0012, 0.17, s * 0.0124, y, -0.005, 0.0002));
  k.mesh(new THREE.PlaneGeometry(0.064, 0.012).rotateY(Math.PI / 2).translate(0.0163, 0.003, 0.02), darkMat());
  const bolt = k.part('bolt', { x: 0, y: 0, z: 0 });
  k.add('rqBlue', lathe([[0, 0.1], [0.012, 0.1], [0.0125, 0.12], [0.011, 0.132], [0.006, 0.137], [0, 0.137]], 0, 0, 22), bolt);
  k.add('bare', box(0.003, 0.009, 0.058, 0.0154, 0.003, 0.02, 0.0008), bolt);
  k.add('rqBlue', profile([[0.12, 0.004], [0.112, 0.004], [0.11, -0.016, 0.004], [0.118, -0.03, 0.004], [0.124, -0.03], [0.12, -0.014, 0.004]], 0.006, { x: 0.016, bevel: 0.0012 }), bolt);
  k.add('rqBlue', new THREE.SphereGeometry(0.0078, 18, 14).translate(0.016, -0.034, 0.12), bolt);
  k.add('gold', lathe([[0, 0], [0.0042, 0], [0.0042, 0.001], [0, 0.0016]], 0, 0, 14).rotateX(Math.PI).translate(0.016, -0.034, 0.1279), bolt);
  k.in(k.root);
  // ---- fluted barrel, recessed crown, no iron sights
  barrel(k, 'rqBlue', [[0.0152, -0.118], [0.0145, -0.16], [0.0126, -0.24], [0.0116, -0.68], [0.0112, -0.7]], 0, 0.0036, 0, 26);
  const fl = flutedOutline(0, 0.0122, 6, 0.0034, 0.0148, 0, 96).map(([x, y]) => [x, y] as P);
  k.add('rqBlue', section(fl, -0.27, -0.62, { holes: [ngon(0, 0, 0.0036, 16)], bevel: 0.0003, curve: 2 }));
  k.add('gold', lathe([[0.0113, -0.694], [0.0118, -0.694], [0.0118, -0.697], [0.0113, -0.697]], 0, 0, 22));
  // ---- long scope with engraved rings
  const ys = 0.044;
  huntingScope(k, 'rqBlue', 0.13, -0.26, ys, 0.0162, [0.07, -0.08], 'rqEng');
  // ---- laminated thumbhole stock with a long forend, checkered grip, black pad with a gold spacer
  k.add('rqStock', profile([
    [0.1, 0.0], [0.17, 0.014, 0.01], [0.42, 0.02, 0.008], [0.436, 0.016, 0.004], [0.436, -0.116, 0.008], [0.416, -0.122, 0.006], [0.32, -0.074, 0.02], [0.23, -0.07, 0.014], [0.2, -0.084, 0.01],
    [0.178, -0.122, 0.008], [0.14, -0.13, 0.01], [0.112, -0.112, 0.01], [0.09, -0.042, 0.008], [-0.118, -0.04], [-0.118, -0.004],
  ], 0.042, { holes: [[[0.142, -0.004, 0.006], [0.215, -0.002, 0.01], [0.22, -0.042, 0.012], [0.19, -0.056, 0.01], [0.15, -0.052, 0.008]]], bevel: 0.0065, curve: 6 }));
  k.add('rqLam', body([
    { z: -0.116, top: 0.002, bot: -0.04, w: 0.044, n: 2.6 }, { z: -0.26, top: 0.002, bot: -0.036, w: 0.046, n: 2.8 }, { z: -0.43, top: 0.002, bot: -0.032, w: 0.044, n: 2.8 }, { z: -0.47, top: 0.0, bot: -0.026, w: 0.038, n: 2.6 },
  ], { cap: 0.2 }));
  k.add('gold', buttPlate(0.436, 0.016, -0.118, 0.043, 0.002));
  k.add('rubber', buttPlate(0.438, 0.016, -0.118, 0.043, 0.016));
  // ---- gold trigger in an engraved guard, detachable five-round magazine flush with the stock
  const trigger = k.part('trigger', { x: 0, y: -0.04, z: 0.074 });
  k.add('gold', profile([[0.078, -0.04], [0.076, -0.048], [0.068, -0.058, 0.004], [0.072, -0.061], [0.082, -0.048, 0.003], [0.084, -0.04]], 0.005, { bevel: 0.0008 }), trigger);
  k.in(k.root);
  k.add('rqEng', profile([[0.11, -0.04], [0.04, -0.042], [0.036, -0.05, 0.004], [0.04, -0.068, 0.008], [0.05, -0.072, 0.004], [0.1, -0.072, 0.004], [0.114, -0.06]], 0.012, {
    holes: [[[0.104, -0.045, 0.003], [0.044, -0.046, 0.003], [0.042, -0.064, 0.006], [0.05, -0.068, 0.003], [0.098, -0.068, 0.003], [0.108, -0.058]]], bevel: 0.0012,
  }));
  const mag = k.part('mag', { x: 0, y: -0.04, z: -0.03 });
  k.add('rqEng', profile([[0.022, -0.026], [-0.072, -0.026], [-0.072, -0.044, 0.003], [0.022, -0.044, 0.003]], 0.03, { bevel: 0.0012 }), mag);
  k.add('gold', box(0.008, 0.003, 0.012, 0, -0.045, 0.012, 0.0008), mag);
  cartridge(k, 0.01, 0.084, 0.0064, -0.016, 0, mag, 'copper', 0.6);
  k.in(k.root);
  swivel(k, 0.4, -0.108, 0);
  swivel(k, -0.42, -0.034, 0);
  return {
    kind: 'bolt', trigger, bolt, mag,
    sight: { kind: 'scope', y: ys, zRear: 0.13, zFront: -0.26, relief: 0.08 },
    grip: V(0, -0.072, 0.15), fore: V(0, -0.05, -0.32), hip: V(0.155, -0.17, -0.45), length: 1.18,
    muzzle: V(0, 0, -0.702), eject: V(0.017, 0.006, 0.02), magDrop: V(0, -1, 0), boltKnob: V(0.016, -0.034, 0.12),
    long: { load: 'mag', straightPull: true, boltTravel: 0.09, round: 'rifle' },
  };
}
