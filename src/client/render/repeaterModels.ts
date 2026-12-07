import * as THREE from 'three';
import type { GunOut } from './weaponModels';
import { frontPost, paintMat, rearNotch, triggerGroup } from './weaponModels';
import { screw } from './revolverModels';
import { V, band, barrel, body, box, buttPlate, darkMat, lathe, octBarrel, pin, profile, rod, stock, swivel, type K, type P } from './longGunKit';

/**
 * Repeaters of the arsenal expansion: Frontier Carbine (lever, side loading gate), Pilgrim Slide
 * (slide action, octagonal barrel) and Goldcrest (lever, engraved brass frame, front-loaded tube).
 * Bore axis on y = 0; receiver from z = 0.05 (rear) to z = -0.112 (front).
 */

const RZ0 = 0.05, RZ1 = -0.112, TOP = 0.02, BOT = -0.042, RW = 0.034;

/** Receiver side outline shared by the two lever guns: rounded rear meeting the tang, square front. */
const LEVER_RECV: P[] = [[RZ0, 0.008, 0.008], [0.034, TOP, 0.006], [RZ1 + 0.004, TOP, 0.003], [RZ1, TOP - 0.006, 0.003], [RZ1, BOT, 0.004], [0.032, BOT], [RZ0, -0.028, 0.008]];

interface ActionParts { lever: THREE.Object3D; bolt: THREE.Object3D; hammer: THREE.Object3D; trigger: THREE.Object3D }

/**
 * Lever-action mechanism: bolt on top of the receiver (slides back when the lever drops), the
 * hammer it cocks, the lever with trigger window and finger loop, and the trigger.
 */
function leverAction(k: K, f: { recv: string; bolt: string; lever: string; trig: string }): ActionParts {
  k.add(f.recv, profile(LEVER_RECV, RW, { bevel: 0.0026, curve: 4 }));
  // top opening (dark) the bolt closes; the bolt rides back over the tang when cycled
  k.mesh(new THREE.PlaneGeometry(0.016, 0.1).rotateX(-Math.PI / 2).translate(0, TOP + 0.0004, -0.015), darkMat());
  const bolt = k.part('bolt', { x: 0, y: TOP, z: -0.015 });
  k.add(f.bolt, profile([[0.035, TOP - 0.004], [-0.065, TOP - 0.004], [-0.065, TOP + 0.0035, 0.002], [0.035, TOP + 0.0035, 0.002]], 0.015, { bevel: 0.0012 }), bolt);
  k.add(f.bolt, box(0.006, 0.0012, 0.012, 0, TOP + 0.004, 0.02, 0.0004), bolt); // firing-pin bar
  k.in(k.root);
  // tang on top of the wrist with its screw
  k.add(f.recv, profile([[RZ0 - 0.004, 0.012], [0.135, 0.004, 0.004], [0.138, -0.0005, 0.003], [RZ0 - 0.004, 0.004]], 0.014, { bevel: 0.0014 }));
  k.add('blued', lathe([[0, 0], [0.0028, 0], [0.0028, 0.0008], [0, 0.0014]], 0, 0, 12).rotateX(-Math.PI / 2).translate(0, 0.0105, 0.11));
  // hammer with a checkered spur, cocked by the bolt
  const hammer = k.part('hammer', { x: 0, y: 0.002, z: 0.046 });
  k.add(f.bolt, profile([[0.04, -0.002], [0.04, 0.014, 0.004], [0.05, 0.024, 0.004], [0.066, 0.027, 0.003], [0.068, 0.022, 0.002], [0.058, 0.018, 0.004], [0.054, 0.006, 0.004], [0.052, -0.002]], 0.0075, { bevel: 0.0012 }), hammer);
  k.in(k.root);
  // lever: bar under the receiver, trigger window, finger loop under the wrist; pivots at the front
  const lp = { y: BOT - 0.003, z: RZ1 + 0.014 };
  const lever = k.part('lever', { x: 0, ...lp });
  k.add(f.lever, profile([
    [RZ1 + 0.008, BOT + 0.006], [RZ1 + 0.006, BOT - 0.008, 0.006], [-0.04, -0.054, 0.004], [-0.012, -0.058, 0.006], [0.008, -0.074, 0.01], [0.04, -0.078, 0.01],
    [0.056, -0.088, 0.01], [0.1, -0.09, 0.01], [0.104, -0.078, 0.008], [0.082, -0.064, 0.007], [0.05, -0.056, 0.006], [0.03, -0.046, 0.004], [0.03, BOT], [RZ1 + 0.026, BOT],
  ], 0.0095, {
    holes: [
      [[-0.004, -0.046, 0.002], [0.022, -0.046, 0.002], [0.032, -0.068, 0.006], [0.008, -0.067, 0.006], [-0.006, -0.055, 0.003]],
      [[0.058, -0.07, 0.004], [0.064, -0.081, 0.005], [0.092, -0.083, 0.005], [0.094, -0.078, 0.003], [0.078, -0.07, 0.004]],
    ],
    bevel: 0.0016,
  }), lever);
  k.in(k.root);
  k.add('blued', pin(0.0042, RW + 0.002, 0, lp.y, lp.z, 14));
  const trigger = k.part('trigger', { x: 0, y: BOT, z: 0.008 });
  k.add(f.trig, profile([[0.012, BOT], [0.008, BOT - 0.008], [0.0, BOT - 0.019, 0.004], [0.004, BOT - 0.022], [0.016, BOT - 0.008, 0.003], [0.018, BOT]], 0.005, { bevel: 0.0008 }), trigger);
  k.in(k.root);
  return { lever, bolt, hammer, trigger };
}

/** Right-side loading gate: spring cover set into the receiver with the slot it closes. */
function loadingGate(k: K, fin: string, xFace: number, z: number) {
  const o: P[] = [[z + 0.022, -0.012, 0.004], [z - 0.022, -0.014, 0.006], [z - 0.024, -0.03, 0.006], [z + 0.02, -0.032, 0.004]];
  k.add(fin, profile(o, 0.0012, { x: xFace + 0.0004, bevel: 0.0003 }));
  k.mesh(new THREE.PlaneGeometry(0.03, 0.0016).rotateY(Math.PI / 2).translate(xFace + 0.0011, -0.0122, z - 0.002), darkMat());
  screw(k, fin, 1, -0.022, z + 0.016, xFace + 0.001, 0.0018);
}

/** Folding ladder rear sight on the barrel: base, leaf with notch. */
function ladder(k: K, fin: string, z: number, baseY: number, ys: number) {
  k.add(fin, profile([[z + 0.012, baseY - 0.002], [z - 0.022, baseY - 0.002], [z - 0.022, baseY + 0.003, 0.002], [z + 0.012, baseY + 0.003, 0.002]], 0.014, { bevel: 0.0008 }));
  k.add(fin, profile([[z + 0.004, baseY + 0.002], [z - 0.03, baseY + 0.005], [z - 0.03, baseY + 0.008, 0.001], [z + 0.004, baseY + 0.005]], 0.011, {
    holes: [[[z - 0.002, baseY + 0.0038], [z - 0.026, baseY + 0.0058], [z - 0.026, baseY + 0.0068], [z - 0.002, baseY + 0.0048]]], bevel: 0.0004,
  }));
  rearNotch(k, z, ys, baseY + 0.002, fin, 0.003, 0.005, 0.004, 0.004);
}

/** Saddle ring on the left of the receiver. */
function saddleRing(k: K, z: number, y: number) {
  k.add('blued', lathe([[0, 0], [0.004, 0], [0.004, 0.003], [0.0025, 0.005], [0, 0.005]], 0, 0, 12).rotateZ(Math.PI / 2).translate(-RW / 2, y, z));
  k.add('blued', new THREE.TorusGeometry(0.014, 0.0019, 8, 24).rotateY(Math.PI / 2).translate(-RW / 2 - 0.0058, y - 0.012, z));
}

// ---------------------------------------------------------------------------- Frontier Carbine
export function frontier(k: K): GunOut {
  k.define('frBlue', 'frontier:blued', { color: 0x1e2024, metalness: 0.86, roughness: 0.42, wearColor: 0x9a9da3, wear: 0.85, grime: 0.55, scratches: 0.55, grain: 0.5, scale: 10 });
  k.define('frCase', 'frontier:case', { color: 0x46464a, metalness: 0.9, roughness: 0.4, wearColor: 0x8a8c90, wear: 0.4, grime: 0.5, scratches: 0.4, grain: 0.4, scale: 9, mottle: 0.35 });
  k.define('frWal', 'frontier:walnut', { color: 0x4a2a17, metalness: 0, roughness: 0.55, wearColor: 0x7a5236, wear: 0.75, grime: 0.65, scratches: 0.4, grain: 1, scale: 7, vein: 0.8, veinAlongZ: true });
  const { lever, bolt, hammer, trigger } = leverAction(k, { recv: 'frBlue', bolt: 'frCase', lever: 'frBlue', trig: 'frBlue' });
  loadingGate(k, 'frBlue', RW / 2, -0.07);
  for (const s of [-1, 1]) screw(k, 'frBlue', s, 0.004, -0.02, s * (RW / 2 + 0.0002), 0.0024);
  screw(k, 'frBlue', -1, -0.028, -0.07, -(RW / 2 + 0.0002), 0.0024);
  saddleRing(k, 0.024, -0.012);
  // ---- round carbine barrel, magazine tube, forend with its cap, barrel band, sights
  barrel(k, 'frBlue', [[0.0128, RZ1], [0.0124, -0.15], [0.0112, -0.52]], 0, 0.0055, 0, 24);
  k.add('frBlue', rod(0.0086, RZ1, -0.49, -0.0245, 0, 18));
  k.add('frBlue', lathe([[0, -0.49], [0.0092, -0.49], [0.0094, -0.496], [0.0072, -0.502], [0, -0.502]], -0.0245, 0, 16));
  k.add('frWal', body([
    { z: RZ1 - 0.002, top: 0.006, bot: -0.035, w: 0.036, n: 2.6 }, { z: -0.2, top: 0.007, bot: -0.036, w: 0.037, n: 2.6 }, { z: -0.262, top: 0.006, bot: -0.034, w: 0.035, n: 2.6 },
  ], { cap: 0.05 }));
  k.add('frBlue', body([{ z: -0.26, top: 0.0135, bot: -0.037, w: 0.038, n: 2.4 }, { z: -0.272, top: 0.0125, bot: -0.035, w: 0.034, n: 2.4 }], { per: 1, cap: 0.1 }));
  band(k, 'frBlue', -0.455, 0.01, 0.0122, -0.036, 0.03);
  swivel(k, -0.46, -0.036);
  const ys = 0.03;
  ladder(k, 'frBlue', -0.165, 0.0122, ys);
  k.add('frBlue', profile([[-0.494, 0.009], [-0.512, 0.009], [-0.512, 0.0125, 0.002], [-0.494, 0.0125, 0.002]], 0.01, { bevel: 0.0008 }));
  frontPost(k, -0.503, ys, 0.012, 'frBlue', 0.002, 0);
  // ---- straight-grip carbine stock with a steel crescent butt plate
  k.add('frWal', stock({ z0: RZ0 - 0.002, z1: 0.41, topWrist: 0.012, topHeel: -0.018, botWrist: -0.034, botToe: -0.126, wWrist: 0.031, wButt: 0.042, wristAt: 0.26, nose: 0.004 }));
  k.add('frBlue', buttPlate(0.408, -0.016, -0.13, 0.043, 0.006));
  return {
    kind: 'lever', trigger, lever, bolt, hammer,
    sight: { kind: 'iron', y: ys, zRear: -0.165, zFront: -0.503, relief: 0.3 },
    grip: V(0, -0.062, 0.08), fore: V(0, -0.032, -0.2), hip: V(0.15, -0.16, -0.42), length: 0.96,
    muzzle: V(0, 0, -0.524), eject: V(0, TOP + 0.006, -0.045), loadPoint: V(RW / 2 + 0.004, -0.022, -0.07), boltKnob: V(0, -0.078, 0.078),
    long: { load: 'gate', leverOpen: 0.8, boltTravel: 0.05, round: 'rifle' },
  };
}

// ------------------------------------------------------------------------------- Pilgrim Slide
export function pilgrim(k: K): GunOut {
  k.define('plNickel', 'pilgrim:nickel', { color: 0x6f6d68, metalness: 1, roughness: 0.42, wearColor: 0x45423e, wear: 0.6, grime: 0.65, scratches: 0.5, grain: 0.45, scale: 11 });
  k.define('plBlue', 'pilgrim:blued', { color: 0x181a1e, metalness: 0.9, roughness: 0.36, wearColor: 0x8e949c, wear: 0.6, grime: 0.4, scratches: 0.45, grain: 0.45, scale: 11 });
  k.define('plWal', 'pilgrim:walnut', { color: 0x40210f, metalness: 0, roughness: 0.46, wearColor: 0x744a2c, wear: 0.55, grime: 0.5, scratches: 0.3, grain: 0.9, scale: 7, vein: 0.85, veinAlongZ: true });
  // ---- rounded nickel receiver with the slide's action slot, side plate and loading gate
  const recv: P[] = [[RZ0, 0.006, 0.012], [0.026, TOP, 0.012], [RZ1 + 0.006, TOP, 0.004], [RZ1, TOP - 0.008, 0.004], [RZ1, BOT + 0.006, 0.004], [-0.07, BOT, 0.01], [0.02, BOT, 0.004], [RZ0, -0.03, 0.01]];
  k.add('plNickel', profile(recv, RW, { bevel: 0.003, curve: 5 }));
  k.add('plNickel', profile([[0.03, 0.012, 0.006], [-0.09, 0.012, 0.004], [-0.09, -0.034, 0.004], [0.03, -0.034, 0.006]], 0.0008, { x: -(RW / 2 + 0.0002), bevel: 0.0002 }));
  loadingGate(k, 'plNickel', RW / 2, -0.07);
  k.mesh(new THREE.PlaneGeometry(0.014, 0.08).rotateX(-Math.PI / 2).translate(0, TOP + 0.0004, -0.04), darkMat());
  for (const s of [-1, 1]) screw(k, 'plNickel', s, 0.0, -0.01, s * (RW / 2 + 0.0004), 0.0024);
  k.add('plNickel', profile([[RZ0 - 0.004, 0.01], [0.135, 0.003, 0.004], [0.138, -0.001, 0.003], [RZ0 - 0.004, 0.002]], 0.014, { bevel: 0.0014 }));
  const hammer = k.part('hammer', { x: 0, y: 0.0, z: 0.046 });
  k.add('plBlue', profile([[0.04, -0.004], [0.04, 0.012, 0.004], [0.05, 0.022, 0.004], [0.064, 0.025, 0.003], [0.066, 0.02, 0.002], [0.056, 0.016, 0.004], [0.052, 0.004, 0.004], [0.05, -0.004]], 0.0075, { bevel: 0.0012 }), hammer);
  k.in(k.root);
  const trigger = triggerGroup(k, 0.03, BOT, 'plBlue', 0.046);
  // ---- octagonal barrel, full-length magazine tube, the grooved slide and its action bar
  octBarrel(k, 'plBlue', 0.0118, RZ1, -0.6, 0, 0.0055);
  k.add('plBlue', rod(0.0084, RZ1, -0.56, -0.0235, 0, 18));
  k.add('plBlue', lathe([[0, -0.56], [0.009, -0.56], [0.0094, -0.566], [0.0094, -0.574], [0.007, -0.578], [0, -0.578]], -0.0235, 0, 16));
  band(k, 'plBlue', -0.548, 0.008, 0.012, -0.034, 0.028);
  const pump = k.part('pump', { x: 0, y: -0.022, z: -0.21 });
  const pr: [number, number][] = [[0.0088, -0.122], [0.0186, -0.126], [0.0196, -0.134]];
  for (let i = 0; i < 15; i++) { const z = -0.138 - i * 0.0118; pr.push([0.0196, z], [0.0196, z - 0.007], [0.0176, z - 0.0086], [0.0176, z - 0.0118]); }
  pr.push([0.0196, -0.322], [0.0186, -0.33], [0.0088, -0.334]);
  k.add('plWal', lathe(pr, -0.0235, 0, 22).scale(1.1, 1, 1), pump);
  k.add('plBlue', box(0.003, 0.004, 0.12, -0.0115, -0.012, -0.11, 0.0006), pump); // action bar
  k.in(k.root);
  const ys = 0.029;
  ladder(k, 'plBlue', -0.2, 0.0118, ys);
  k.add('plBlue', profile([[-0.586, 0.009], [-0.598, 0.009], [-0.598, 0.0122, 0.002], [-0.586, 0.0122, 0.002]], 0.01, { bevel: 0.0008 }));
  frontPost(k, -0.592, ys, 0.0118, 'plBlue', 0.002, 0);
  k.mesh(new THREE.SphereGeometry(0.0013, 10, 8).translate(0, ys - 0.0006, -0.5945), paintMat(0xc9a24e, 0.1));
  // ---- straight-grip stock, nickel crescent butt plate
  k.add('plWal', stock({ z0: RZ0 - 0.002, z1: 0.42, topWrist: 0.01, topHeel: -0.018, botWrist: -0.036, botToe: -0.128, wWrist: 0.031, wButt: 0.043, wristAt: 0.26, nose: 0.004 }));
  k.add('plNickel', buttPlate(0.418, -0.016, -0.132, 0.044, 0.006));
  swivel(k, 0.36, -0.115);
  return {
    kind: 'pump', trigger, pump, hammer,
    sight: { kind: 'iron', y: ys, zRear: -0.2, zFront: -0.592, relief: 0.3 },
    grip: V(0, -0.062, 0.084), fore: V(0, -0.044, -0.23), hip: V(0.15, -0.16, -0.42), length: 1.03,
    muzzle: V(0, 0, -0.604), eject: V(0, TOP + 0.006, -0.04), loadPoint: V(RW / 2 + 0.004, -0.022, -0.07),
    long: { load: 'gate', round: 'rifle' },
  };
}

// ----------------------------------------------------------------------------- Goldcrest Repeater
export function goldcrest(k: K): GunOut {
  k.define('gcBrass', 'goldcrest:brass', { color: 0xb08a3e, metalness: 1, roughness: 0.3, wearColor: 0x6a5124, wear: 0.35, grime: 0.55, scratches: 0.35, grain: 0.4, scale: 12, engrave: 0.9, pitch: 1.1 });
  k.define('gcPlain', 'goldcrest:brassPlain', { color: 0xa88540, metalness: 1, roughness: 0.34, wearColor: 0x6a5124, wear: 0.35, grime: 0.6, scratches: 0.35, grain: 0.4, scale: 12 });
  k.define('gcBlue', 'goldcrest:blued', { color: 0x14161a, metalness: 0.92, roughness: 0.32, wearColor: 0x8e949c, wear: 0.5, grime: 0.35, scratches: 0.4, grain: 0.4, scale: 11 });
  k.define('gcWal', 'goldcrest:walnut', { color: 0x2f170b, metalness: 0, roughness: 0.38, wearColor: 0x6a4026, wear: 0.45, grime: 0.45, scratches: 0.2, grain: 0.9, scale: 7, vein: 1, veinAlongZ: true });
  const { lever, bolt, hammer, trigger } = leverAction(k, { recv: 'gcBrass', bolt: 'gcBlue', lever: 'gcBlue', trig: 'gold' });
  for (const s of [-1, 1]) screw(k, 'gcPlain', s, 0.004, -0.02, s * (RW / 2 + 0.0002), 0.0024);
  // ---- octagonal barrel with the integral magazine under it: slot, follower, rotating front collar
  octBarrel(k, 'gcBlue', 0.0132, RZ1, -0.6, 0, 0.0056);
  k.add('gcBlue', body([{ z: RZ1, top: -0.008, bot: -0.0345, w: 0.022, n: 2.1 }, { z: -0.556, top: -0.008, bot: -0.0345, w: 0.022, n: 2.1 }], { per: 1, cap: 0.02 }));
  k.mesh(new THREE.PlaneGeometry(0.42, 0.0028).rotateY(Math.PI / 2).translate(0.0112, -0.024, -0.335), darkMat());
  const mag = k.part('mag', { x: 0, y: -0.0235, z: -0.12 });
  k.add('gcPlain', box(0.004, 0.006, 0.012, 0.0118, -0.024, -0.12, 0.0012), mag); // follower thumb-piece
  k.in(k.root);
  const collar = k.part('charge', { x: 0, y: -0.0235, z: -0.565 });
  k.add('gcPlain', lathe([[0, -0.556], [0.0118, -0.556], [0.0122, -0.56], [0.0122, -0.572], [0.0108, -0.576], [0, -0.576]], -0.0235, 0, 20), collar);
  k.add('gcPlain', box(0.006, 0.004, 0.01, 0, -0.0365, -0.566, 0.001), collar);
  k.in(k.root);
  const ys = 0.03;
  ladder(k, 'gcBlue', -0.19, 0.0132, ys);
  frontPost(k, -0.592, ys, 0.0132, 'gold', 0.0022, 0);
  k.add('gcBlue', box(0.006, 0.008, 0.012, 0, -0.036, -0.48, 0.0012));
  swivel(k, -0.48, -0.04);
  // ---- straight-grip stock with brass crescent butt plate and toe plate
  k.add('gcWal', stock({ z0: RZ0 - 0.002, z1: 0.42, topWrist: 0.012, topHeel: -0.018, botWrist: -0.034, botToe: -0.128, wWrist: 0.031, wButt: 0.043, wristAt: 0.26, nose: 0.004 }));
  k.add('gcPlain', buttPlate(0.418, -0.016, -0.132, 0.044, 0.007));
  swivel(k, 0.37, -0.116);
  return {
    kind: 'lever', trigger, lever, bolt, hammer, mag, charge: collar,
    sight: { kind: 'iron', y: ys, zRear: -0.19, zFront: -0.592, relief: 0.3 },
    grip: V(0, -0.062, 0.08), fore: V(0, -0.024, -0.24), hip: V(0.15, -0.16, -0.42), length: 1.03,
    muzzle: V(0, 0, -0.604), eject: V(0, TOP + 0.006, -0.045), loadPoint: V(0, -0.0235, -0.58), boltKnob: V(0, -0.078, 0.078),
    magDrop: V(0, 0, -1),
    long: { load: 'tube', leverOpen: 0.8, boltTravel: 0.05, round: 'rifle' },
  };
}
