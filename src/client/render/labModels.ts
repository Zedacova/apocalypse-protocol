import * as THREE from 'three';
import type { GunOut, ScrapCtx, ScrapPose, ScrapScript } from './weaponModels';
import { frontPost, glowMat, paintMat, rearNotch } from './weaponModels';
import { boreDisc, screw } from './revolverModels';
import { hollow } from './gunKit';
import { SCRAP_MARKS } from '../scrapMarks';
import {
  TV, ball, bell, coil, ease, finishes, gauge, hexNut, hold, hoseClamp, inspectSway, loopPhase, present, rest, seg, setL, setR, tapeWrap, upright, vis, weld, weldRing,
} from './scrapModels';
import { V, body, box, darkMat, lathe, pin, pistolGrip, profile, rod, type K } from './longGunKit';

/**
 * The experimental line: eight uncommon wall weapons built in workshops from industrial parts. Each is
 * its own machine with working mechanisms the choreography drives: a chemical tank whose level falls
 * and bubbles, a rotary driver cluster that spins up, a pilot flame and a nozzle that heats, coils that
 * light in sequence as the capacitors charge, an indexing canister drum, counter-rotating flywheels, a
 * pumping diaphragm, a spinning blade on its deck. Lights on energy parts are separate meshes switched
 * per copy (materials are shared between the copies of a model).
 */

// ------------------------------------------------------------------------------------- shared
function labFinishes(k: K) {
  finishes(k);
  k.define('hazard', 'lab:hazard', { color: 0xd8a214, metalness: 0.15, roughness: 0.5, wearColor: 0x4a3a1c, wear: 0.55, grime: 0.6, scratches: 0.45, grain: 1, scale: 16 });
  k.define('cast', 'lab:cast', { color: 0x6c7074, metalness: 0.8, roughness: 0.55, wearColor: 0xb8bcc0, wear: 0.45, grime: 0.65, scratches: 0.45, grain: 1, scale: 12 });
  k.define('darkCast', 'lab:darkCast', { color: 0x2a2c2e, metalness: 0.7, roughness: 0.5, wearColor: 0x8a8e92, wear: 0.4, grime: 0.6, scratches: 0.4, grain: 1, scale: 14 });
  k.define('stainless', 'lab:stainless', { color: 0xa8acb0, metalness: 0.92, roughness: 0.32, wearColor: 0xd8dadc, wear: 0.25, grime: 0.35, scratches: 0.5, grain: 0.6, scale: 14 });
  k.define('soot', 'lab:soot', { color: 0x3a332e, metalness: 0.5, roughness: 0.85, wearColor: 0x5a4a3c, wear: 0.4, grime: 0.9, scratches: 0.2, grain: 1, scale: 10 });
  k.define('hose', 'lab:hose', { color: 0x161616, metalness: 0, roughness: 0.75, wearColor: 0x3a3a3a, wear: 0.3, grime: 0.5, scratches: 0.05, grain: 1, scale: 40 });
  k.define('braid', 'lab:braid', { color: 0x8a8e90, metalness: 0.8, roughness: 0.45, wearColor: 0xb8bcbe, wear: 0.3, grime: 0.6, scratches: 0.1, grain: 1, scale: 120, checker: 0.6 });
  k.define('ptfe', 'lab:ptfe', { color: 0x9c968a, metalness: 0, roughness: 0.4, wearColor: 0x9a9488, wear: 0.4, grime: 0.55, scratches: 0.2, grain: 0.6, scale: 20 });
  k.define('insul', 'lab:insul', { color: 0x7a1a14, metalness: 0.1, roughness: 0.5, wearColor: 0xc0a080, wear: 0.4, grime: 0.5, scratches: 0.2, grain: 0.6, scale: 20 });
}

/** A hose / cable along a smooth path. */
function tube(k: K, fin: string, pts: THREE.Vector3[], r: number, seg = 24, into?: THREE.Object3D) {
  k.add(fin, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), seg, r, 8, false), into);
}
/** Black / yellow warning band round a tube along Z. */
function hazardBand(k: K, r: number, z0: number, z1: number, y: number, x = 0, n = 8) {
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2;
    k.mesh(new THREE.CylinderGeometry(r, r, Math.abs(z1 - z0), 6, 1, true, a0, Math.PI / n).rotateX(Math.PI / 2).translate(x, y, (z0 + z1) / 2), paintMat(0x121212));
  }
}
/** Iron sights on risers: notch at zr, post at zf. */
function irons(k: K, fin: string, ys: number, zr: number, baseR: number, zf: number, baseF: number) {
  k.add(fin, box(0.016, ys - 0.007 - baseR, 0.008, 0, (ys - 0.007 + baseR) / 2, zr, 0.001));
  rearNotch(k, zr, ys, ys - 0.008, 'steel', 0.0044, 0.007, 0.005, 0.006);
  k.add(fin, box(0.007, ys - 0.008 - baseF, 0.008, 0, (ys - 0.008 + baseF) / 2, zf, 0.001));
  frontPost(k, zf, ys, ys - 0.009, 'steel', 0.0026);
}
/** A glowing light (separate mesh so each copy switches its own). */
function lamp(k: K, name: string, geo: THREE.BufferGeometry, color: number, power = 2.2) {
  geo.computeBoundingBox();
  const p = k.part(name, geo.boundingBox!.getCenter(new THREE.Vector3()));
  k.mesh(geo, glowMat(color, power), p);
  k.in(k.root);
  return p;
}
/** Holds a part where it rests unless a hand carries it. */
function settle(o: ScrapPose, p: THREE.Object3D, r: THREE.Vector3) {
  if (o.held !== p && o.heldR !== p) { p.position.copy(r); p.rotation.set(0, 0, 0); }
}
const shake = (t: number, f: number) => Math.sin(t * f) * 0.6 + Math.sin(t * f * 1.73 + 1.1) * 0.4;

// =========================================================================== PULVERIZADOR DE ÁCIDO
/**
 * Acid sprayer: an agrochemical spray lance rebuilt for something worse. A cast pump body painted in
 * warning yellow, a hand-primed piston pump on top, a translucent HDPE canister on the left flank with
 * the green acid inside (its level falls, bubbles rise while it works), a reinforced hose to the
 * valve block, a stainless lance with PTFE stand-off rings and a brass flat-fan nozzle that drips,
 * a pressure gauge facing the eye, a squeeze-valve trigger and a vertical fore handle.
 */
export function acid(k: K): GunOut {
  labFinishes(k);
  k.define('hdpe', 'acid:hdpe', { color: 0xd8d4a0, metalness: 0, roughness: 0.25, wear: 0.1, grime: 0.5, scratches: 0.2, grain: 0.4, scale: 16, transparent: true, opacity: 0.42 });
  const ys = 0.072, TX = -0.07, TY = -0.012, TR = 0.034, TZ0 = 0.07, TZ1 = -0.15;
  // ---- pump body
  k.add('hazard', body([
    { z: 0.12, top: 0.022, bot: -0.032, w: 0.036, n: 3.2 }, { z: 0.1, top: 0.03, bot: -0.038, w: 0.044, n: 3.4 },
    { z: -0.05, top: 0.03, bot: -0.038, w: 0.044, n: 3.4 }, { z: -0.08, top: 0.018, bot: -0.024, w: 0.032, n: 3 },
  ], { per: 2, cap: 0.2 }));
  for (const s2 of [-1, 1]) for (let i = 0; i < 3; i++) k.add('darkCast', box(0.002, 0.03, 0.026, s2 * 0.0222, -0.004, 0.07 - i * 0.045, 0.002)); // cast pockets
  for (const [y, z] of [[0.022, 0.09], [-0.03, 0.09], [0.022, -0.04], [-0.03, -0.04]]) screw(k, 'steel', 1, y, z, 0.0225, 0.0019);
  // stencilled hazard diamonds on the right flank
  k.mesh(box(0.0006, 0.018, 0.018, 0.0226, 0.0, 0.02, 0).rotateX(Math.PI / 4), paintMat(0x101010));
  k.mesh(box(0.0006, 0.013, 0.013, 0.0229, 0.0, 0.02, 0).rotateX(Math.PI / 4), paintMat(0xe8e8e0));
  // ---- piston pump on top: cylinder, gland nut, the rod and its T-handle (pumped to prime / while spraying)
  k.add('stainless', rod(0.014, 0.1, -0.02, 0.046, 0, 20));
  k.add('cast', lathe([[0.011, -0.02], [0.017, -0.02], [0.017, -0.03], [0.011, -0.03]], 0.046, 0, 18));
  hexNut(k, 'cast', 0, 0.046, 0.104, 0.016, 0.008, 'z');
  for (const z of [0.07, 0.0]) k.add('darkCast', box(0.03, 0.012, 0.01, 0, 0.034, z, 0.002)); // saddle clamps
  const piston = k.part('piston', V(0, 0.046, 0.11));
  k.add('stainless', rod(0.004, 0.11, 0.15, 0.046, 0, 10), piston);
  k.add('hose', rod(0.007, 0.15, 0.162, 0.046, 0, 14), piston);
  k.add('hose', rod(0.006, -0.022, 0.022, 0, 0, 12).rotateY(Math.PI / 2).translate(0, 0.046, 0.156), piston);
  k.in(k.root);
  // ---- the canister: translucent shell, the acid inside, rising bubbles, cap and latch strap
  const tank = k.part('tank', V(TX, TY, (TZ0 + TZ1) / 2));
  k.add('hdpe', lathe([[0, TZ0 + 0.006], [TR * 0.7, TZ0 + 0.004], [TR, TZ0 - 0.01], [TR, TZ1 + 0.012], [TR * 0.8, TZ1], [0, TZ1 - 0.002]], TY, TX, 26), tank);
  for (let i = 0; i < 5; i++) k.add('hdpe', hollow(TR + 0.0016, TR - 0.0005, TZ0 - 0.03 - i * 0.04, TZ0 - 0.036 - i * 0.04, TY, TX, 26), tank); // moulded hoops
  const liquid = k.part('liquid', V(TX, TY - TR * 0.92, (TZ0 + TZ1) / 2), tank);
  k.mesh(new THREE.CylinderGeometry(TR * 0.9, TR * 0.9, TZ0 - TZ1 - 0.02, 20).rotateX(Math.PI / 2).scale(1, 1, 1).translate(TX, TY, (TZ0 + TZ1) / 2), paintMat(0x3cc828, 0.22), liquid);
  const bubbles: THREE.Object3D[] = [];
  for (let i = 0; i < 7; i++) {
    const b = k.part('bub' + i, V(TX + ((i * 37) % 9 - 4) * 0.005, TY - TR * 0.7, TZ0 - 0.02 - i * 0.028), tank);
    k.mesh(new THREE.SphereGeometry(0.0028 + (i % 3) * 0.0012, 8, 6).translate(b.position.x, b.position.y, b.position.z), glowMat(0xb8ff8a, 1.2), b);
    bubbles.push(b);
  }
  k.in(tank);
  k.add('darkCast', lathe([[0, 0.0], [0.014, 0.0], [0.015, 0.012], [0.013, 0.016], [0, 0.016]], 0, 0, 18).rotateX(-Math.PI / 2).translate(TX, TY + TR - 0.004, TZ0 - 0.03), tank); // fill cap
  k.add('hose', box(0.008, 0.006, 0.02, TX - TR - 0.002, TY, (TZ0 + TZ1) / 2, 0.002), tank); // grip pad
  k.mesh(box(0.0006, 0.024, 0.05, TX - TR - 0.0002, TY + 0.004, (TZ0 + TZ1) / 2 - 0.04, 0), paintMat(0xe8c020), tank); // label
  k.mesh(box(0.0007, 0.012, 0.012, TX - TR - 0.0006, TY + 0.004, (TZ0 + TZ1) / 2 - 0.04, 0).rotateX(Math.PI / 4), paintMat(0x101010), tank);
  k.in(k.root);
  // cradle and latch strap
  for (const z of [0.04, -0.12]) {
    k.add('steel', box(0.03, 0.006, 0.012, TX * 0.55, TY - TR - 0.002, z, 0.001));
    k.add('blackTape', hollow(TR + 0.0035, TR + 0.0012, z - 0.006, z + 0.006, TY, TX, 26));
  }
  const latch = k.part('latch', V(TX + TR + 0.004, TY + 0.012, -0.04));
  k.add('steel', box(0.006, 0.018, 0.012, TX + TR + 0.004, TY + 0.012, -0.04, 0.0015), latch);
  k.in(k.root);
  // ---- hose from the canister nose to the valve block, with clamps
  tube(k, 'braid', [V(TX, TY, TZ1 - 0.004), V(TX + 0.01, TY - 0.02, TZ1 - 0.03), V(-0.02, -0.04, -0.1), V(0, -0.026, -0.075)], 0.0052, 24);
  hoseClamp(k, 0.006, -0.026, -0.072, 0, 0.55);
  // ---- valve block, lance, stand-offs, nozzle
  k.add('cast', box(0.03, 0.036, 0.04, 0, -0.006, -0.095, 0.004));
  k.add('steel', pin(0.008, 0.01, 0.019, 0.004, -0.1, 14)); // pressure-relief knob
  k.add('stainless', rod(0.0085, -0.115, -0.52, 0, 0, 18));
  for (let i = 0; i < 6; i++) k.add('ptfe', lathe([[0.0085, 0], [0.012, 0.0], [0.013, 0.004], [0.012, 0.008], [0.0085, 0.008]], 0, 0, 16).translate(0, 0, -0.16 - i * 0.06));
  hazardBand(k, 0.0089, -0.44, -0.47, 0, 0, 10);
  k.add('brass', lathe([[0.0085, -0.52], [0.011, -0.52], [0.011, -0.535], [0.008, -0.55], [0.006, -0.56], [0.0045, -0.562]], 0, 0, 16));
  k.add('brass', box(0.016, 0.004, 0.008, 0, 0, -0.562, 0.0012)); // flat-fan tip
  k.mesh(box(0.009, 0.0012, 0.002, 0, 0, -0.5665, 0), darkMat()); // the slot
  const drip = lamp(k, 'drip', new THREE.SphereGeometry(0.0026, 8, 6).scale(1, 1.5, 1).translate(0, -0.006, -0.556), 0x6aff40, 1.32);
  // ---- grip, squeeze valve, fore handle, shoulder strut
  k.add('rubber', pistolGrip(0.082, -0.034, 0.1, 0.3, 0.0148, 0.0185, 0.003));
  const trigger = k.part('trigger', V(0, -0.038, 0.05));
  k.add('steel', profile([[0.054, -0.038], [0.044, -0.05, 0.004], [0.036, -0.086, 0.006], [0.042, -0.092], [0.058, -0.06, 0.004], [0.062, -0.038]], 0.012, { bevel: 0.0014 }), trigger);
  k.in(k.root);
  k.add('steel', profile([[0.03, -0.036], [0.026, -0.098, 0.01], [0.06, -0.112, 0.008], [0.072, -0.104], [0.068, -0.098], [0.05, -0.1, 0.006], [0.036, -0.09, 0.008], [0.038, -0.036]], 0.006, { bevel: 0.0008 }));
  k.add('cast', box(0.026, 0.014, 0.03, 0, -0.016, -0.2, 0.003));
  k.add('rubber', upright(0.0135, 0.07, 0, -0.058, -0.2, 0.1, 16));
  for (let i = 0; i < 4; i++) k.add('rubber', new THREE.TorusGeometry(0.014, 0.0018, 5, 16).rotateX(Math.PI / 2).rotateX(-0.1).translate(0, -0.036 - i * 0.015, -0.2 - i * 0.0015));
  for (const x of [-0.012, 0.012]) k.add('stainless', rod(0.005, 0.12, 0.31, -0.004 + (x > 0 ? -0.01 : 0.004), x, 12));
  k.add('rubber', body([{ z: 0.3, top: 0.034, bot: -0.05, w: 0.04, n: 2.6 }, { z: 0.33, top: 0.036, bot: -0.054, w: 0.044, n: 2.6 }], { per: 1, cap: 0.4 }));
  // ---- gauge facing the eye, sights
  const needle = gauge(k, -0.024, 0.042, 0.122, 0.011, 'needle');
  irons(k, 'cast', ys, 0.09, 0.03, -0.43, 0.009);
  const script: ScrapScript = {
    style: 'long',
    reloadMarks: SCRAP_MARKS.acid.reload,
    bind(find) {
      const tankP = find('tank')!, liqP = find('liquid')!, pistonP = find('piston')!, needleP = find('needle')!, dripP = find('drip')!, latchP = find('latch')!;
      const bubs = [0, 1, 2, 3, 4, 5, 6].map((i) => find('bub' + i)!);
      const bubR = bubs.map((b) => rest(b).clone());
      const tr = rest(tankP).clone(), pr = rest(pistonP).clone();
      const tankGrab = V(TX - TR - 0.004, TY, (TZ0 + TZ1) / 2), latchG = V(TX + TR + 0.006, TY + 0.02, -0.04), pumpG = V(0, 0.05, 0.158), foreG = V(0, -0.07, -0.2);
      let level = 1, boil = 0, dripT = 9, pump = 0;
      return (c: ScrapCtx, o: ScrapPose) => {
        const target = Math.max(0.06, c.ammo / 60);
        level += (target - level) * Math.min(1, c.dt * 6);
        boil = Math.max(0, boil + (c.stream ? c.dt * 3 : -c.dt * 0.8));
        boil = Math.min(1, boil);
        if (c.stream) { dripT = 0; pump += c.dt * 7; o.p[1] += shake(c.time, 43) * 0.0012; o.r[2] += shake(c.time, 31) * 0.004; }
        dripT += c.dt;
        let pumpZ = (Math.sin(pump) * 0.5 + 0.5) * 0.03 * (c.stream ? 1 : 0);
        let latchA = 0;
        vis(tankP, true);
        settle(o, tankP, tr);
        if (c.reload >= 0) {
          const t = c.reload;
          present(o, t, 0.03, 0.0, -0.03, 0.06, -0.16, 0.3);
          if (t < 0.12) { setL(o, latchG, hold(t, 0.02, 0.07, 0.1, 0.14), latchP); o.lPose = 'pinch'; latchA = ease(seg(t, 0.06, 0.1)); }
          else if (t < 0.62) {
            latchA = 1;
            const out = t < 0.36;
            setL(o, out ? tankGrab : 'pocket', 1, out ? tankP : null, null);
            if (out) {
              setL(o, tankGrab, ease(seg(t, 0.12, 0.2)), tankP); o.lPose = 'grab';
              if (t > 0.18) { o.held = tankP; tankP.position.copy(tr).add(TV.set(-ease(seg(t, 0.18, 0.3)) * 0.06, -ease(seg(t, 0.18, 0.3)) * 0.05, 0)); }
              if (t > 0.3) { setL(o, 'pocket', ease(seg(t, 0.3, 0.36))); o.held = tankP; vis(tankP, t < 0.34); }
            } else {
              // a full canister comes up from the belt and slides into the cradle
              setL(o, tankGrab, ease(seg(t, 0.38, 0.48)), tankP, 'pocket'); o.lPose = 'grab';
              o.held = t < 0.5 ? tankP : null;
              vis(tankP, t > 0.4);
              level = 1;
              if (t >= 0.5) tankP.position.copy(tr).add(TV.set(-(1 - ease(seg(t, 0.5, 0.58))) * 0.05, -(1 - ease(seg(t, 0.5, 0.58))) * 0.04, 0));
            }
          } else if (t < 0.72) { setL(o, latchG, hold(t, 0.6, 0.64, 0.68, 0.72), latchP); o.lPose = 'pinch'; latchA = 1 - ease(seg(t, 0.64, 0.68)); }
          else {
            // two strokes of the pump to bring the line up to pressure
            setL(o, pumpG, hold(t, 0.72, 0.76, 0.94, 0.98), pistonP); o.lPose = 'grab';
            const ph = seg(t, 0.76, 0.94) * 2;
            pumpZ = Math.sin(ph * Math.PI) ** 2 * 0.04;
          }
        }
        if (c.inspect >= 0) {
          inspectSway(o, c.inspect, 1);
          // a tap on the canister: the acid sloshes and fizzes
          if (c.inspect > 0.3 && c.inspect < 0.5) boil = Math.max(boil, bell(c.inspect, 0.3, 0.5));
        }
        latchP.rotation.x = -latchA * 1.1;
        liqP.scale.set(1, Math.max(0.05, level), 1);
        // bubbles rise from the bottom through the acid, faster and more of them while it works
        for (let i = 0; i < bubs.length; i++) {
          const sp = 0.4 + boil * 1.6 + (i % 3) * 0.2;
          const u = ((c.time * sp + i * 0.37) % 1);
          const on = i < 2 + Math.round(boil * 5);
          bubs[i].visible = on && u < level;
          bubs[i].position.set(bubR[i].x + Math.sin(c.time * 3 + i) * 0.002, bubR[i].y + u * TR * 1.5 * level, bubR[i].z);
        }
        pistonP.position.set(pr.x, pr.y, pr.z + pumpZ);
        needleP.rotation.z = 1.2 - (c.ammo > 0 ? 0.5 + level * 0.5 : 0.2) * 2.2 + (c.stream ? Math.sin(c.time * 31) * 0.06 : 0);
        dripP.visible = dripT < 1.2 && ((c.time * 1.6) % 1) < 0.5;
        dripP.position.y = -0.006 - ((c.time * 1.6) % 1) * 0.02;
        if (o.leftAmt === 0) setL(o, foreG, 1);
      };
    },
  };
  return {
    kind: 'scrap', trigger, script,
    sight: { kind: 'iron', y: ys, zRear: 0.09, zFront: -0.43, relief: 0.26 },
    grip: V(0, -0.068, 0.094), fore: V(0, -0.07, -0.2), hip: V(0.14, -0.14, -0.42), length: 0.9,
    muzzle: V(0, 0, -0.566), eject: V(0, 0.02, 0),
    handling: { kick: 0.04, rise: 0.08, roll: 0.03, side: 0.04, spring: 320, damp: 26, flash: 0.0 },
  };
}

// ======================================================================== METRALHADORA DE PREGOS
/**
 * Nail machine gun: four nail drivers in a rotating cluster (front and rear spider plates, guide
 * sleeves, a work-contact ring), driven by an air motor in a finned housing; a coil-nail drum on the
 * left flank with a window over the coil, a feed chute into the breech, a compressed-air bottle under
 * the stock with its regulator, a carry handle on top carrying the sights.
 */
export function nailgun(k: K): GunOut {
  labFinishes(k);
  k.define('safety', 'nailgun:body', { color: 0x2a5a8a, metalness: 0.1, roughness: 0.5, wearColor: 0x8ab0d0, wear: 0.45, grime: 0.6, scratches: 0.4, grain: 1, scale: 18 });
  k.define('drumWin', 'nailgun:win', { color: 0x3a4248, metalness: 0, roughness: 0.1, wear: 0, grime: 0.3, scratches: 0.25, grain: 0.2, scale: 20, transparent: true, opacity: 0.35 });
  const ys = 0.094, DX = -0.064, DY = -0.03, DZ = 0.0, DR = 0.056;
  // ---- receiver / motor housing
  k.add('safety', body([
    { z: 0.16, top: 0.03, bot: -0.03, w: 0.04, n: 3 }, { z: 0.14, top: 0.036, bot: -0.04, w: 0.05, n: 3.2 },
    { z: -0.06, top: 0.036, bot: -0.04, w: 0.05, n: 3.2 }, { z: -0.08, top: 0.03, bot: -0.03, w: 0.044, n: 3 },
  ], { per: 2, cap: 0.22 }));
  for (let i = 0; i < 9; i++) k.add('darkCast', hollow(0.036, 0.026, 0.1 - i * 0.012, 0.106 - i * 0.012, 0.012, 0, 22).scale(1.05, 1, 1)); // cooling fins round the air motor
  k.add('darkCast', lathe([[0, 0.17], [0.026, 0.17], [0.028, 0.16], [0, 0.158]], 0.0, 0, 20)); // motor end cap
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; screw(k, 'steel', 1, Math.sin(a) * 0.02, 0.172, Math.cos(a) * 0.02 * 0 + 0, 0.0016); }
  // exhaust deflector on the right
  k.add('darkCast', box(0.012, 0.02, 0.05, 0.03, 0.01, 0.04, 0.003));
  for (let i = 0; i < 4; i++) k.mesh(box(0.0006, 0.014, 0.003, 0.0362, 0.01, 0.024 + i * 0.011, 0), darkMat());
  // ---- rotor: four drivers between spider plates
  const rotor = k.part('rotor', V(0, 0.0, -0.1));
  const R = 0.016;
  k.add('cast', lathe([[0.004, -0.08], [0.03, -0.08], [0.03, -0.094], [0.004, -0.094]], 0, 0, 24), rotor);
  k.add('cast', lathe([[0.004, -0.27], [0.027, -0.27], [0.027, -0.282], [0.004, -0.282]], 0, 0, 24), rotor);
  k.add('steel', rod(0.006, -0.08, -0.3, 0, 0, 12), rotor); // axle
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4, x = Math.cos(a) * R, y = Math.sin(a) * R;
    k.add('stainless', rod(0.0064, -0.094, -0.33, y, x, 14), rotor);
    k.add('steel', lathe([[0.003, -0.33], [0.0072, -0.33], [0.0058, -0.345], [0.003, -0.345]], y, x, 12), rotor);
    boreDisc(k, x, y, -0.344, 0.0026, rotor);
    for (let j = 0; j < 3; j++) k.add('darkCast', hollow(0.0074, 0.0062, -0.12 - j * 0.05, -0.128 - j * 0.05, y, x, 12), rotor);
  }
  k.in(k.root);
  // work-contact ring and shroud
  k.add('darkCast', hollow(0.034, 0.03, -0.28, -0.32, 0, 0, 28));
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; k.mesh(new THREE.CircleGeometry(0.003, 8).rotateY(Math.PI / 2).translate(0.0342, 0, 0).rotateZ(a).translate(0, 0, -0.3), darkMat()); }
  k.add('darkCast', hollow(0.034, 0.028, -0.08, -0.1, 0, 0, 28));
  for (const s2 of [-1, 1]) k.add('steel', rod(0.0035, -0.08, -0.3, 0.03 * s2, 0.0, 8)); // tie rods above / below
  // ---- coil drum (left), window, lid on a hinge, feed chute
  k.add('safety', lathe([[0, -0.012], [DR, -0.012], [DR + 0.003, -0.006], [DR + 0.003, 0.03], [0, 0.03]], 0, 0, 32).rotateY(Math.PI / 2).translate(DX - 0.018, DY, DZ));
  const lid = k.part('lid', V(DX - 0.032, DY + DR, DZ));
  k.add('safety', lathe([[0, 0], [DR + 0.003, 0], [DR + 0.003, 0.006], [0, 0.008]], 0, 0, 32).rotateY(-Math.PI / 2).translate(DX - 0.03, DY, DZ), lid);
  k.add('drumWin', new THREE.CircleGeometry(DR * 0.7, 28).rotateY(-Math.PI / 2).translate(DX - 0.0395, DY, DZ), lid);
  k.add('steel', box(0.006, 0.012, 0.02, DX - 0.04, DY - DR * 0.85, DZ, 0.002), lid); // lid catch
  k.in(k.root);
  const nails = k.part('coilNails', V(DX - 0.01, DY, DZ));
  for (let r = 0; r < 4; r++) {
    const rr = DR * (0.35 + r * 0.17);
    const n = Math.round(rr * 220);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + r * 0.3;
      k.add('bare', new THREE.CylinderGeometry(0.0028, 0.0028, 0.0012, 8).rotateZ(Math.PI / 2).translate(DX - 0.036, DY + Math.sin(a) * rr, DZ + Math.cos(a) * rr), nails);
    }
  }
  k.add('rope', hollow(DR * 0.95, DR * 0.3, -0.005, 0.005, 0, 0, 28).rotateY(Math.PI / 2).translate(DX - 0.016, DY, DZ), nails); // the welded wire collation
  k.in(k.root);
  k.add('darkCast', profile([[0.02, -0.004], [-0.07, 0.002, 0.004], [-0.08, -0.016], [0.01, -0.03]], 0.02, { x: -0.03, bevel: 0.002 })); // chute
  // ---- air bottle under the stock, regulator and hose
  k.add('steel', lathe([[0, 0.12], [0.012, 0.122], [0.022, 0.135], [0.024, 0.15], [0.024, 0.3], [0.018, 0.318], [0, 0.32]], -0.07, 0, 22));
  hazardBand(k, 0.0244, 0.22, 0.24, -0.07, 0, 8);
  k.add('brass', lathe([[0, 0.1], [0.009, 0.1], [0.009, 0.12], [0, 0.12]], -0.07, 0, 14));
  const air = gauge(k, 0.018, -0.07, 0.1, 0.009, 'needle');
  tube(k, 'hose', [V(0, -0.07, 0.1), V(0.012, -0.07, 0.07), V(0.02, -0.036, 0.1), V(0.016, -0.02, 0.13)], 0.004, 18);
  // stock: skeleton tube to a butt pad
  k.add('darkCast', profile([[0.16, 0.026], [0.36, 0.022], [0.37, -0.09, 0.01], [0.34, -0.1], [0.33, -0.046], [0.3, -0.036], [0.16, -0.026]], 0.024, { bevel: 0.003, holes: [[[0.2, 0.012], [0.32, 0.01], [0.32, -0.028], [0.2, -0.012]]] }));
  k.add('rubber', box(0.03, 0.13, 0.014, 0, -0.034, 0.374, 0.005));
  // ---- grip, trigger, fore grip, carry handle with sights
  k.add('rubber', pistolGrip(0.09, -0.036, 0.1, 0.32, 0.0152, 0.019, 0.003));
  const trigger = k.part('trigger', V(0, -0.04, 0.058));
  k.add('insul', profile([[0.062, -0.04], [0.054, -0.054, 0.004], [0.052, -0.072, 0.004], [0.058, -0.074], [0.066, -0.054, 0.004], [0.07, -0.04]], 0.009, { bevel: 0.0012 }), trigger);
  k.in(k.root);
  k.add('darkCast', profile([[0.036, -0.038], [0.032, -0.08, 0.008], [0.07, -0.088, 0.008], [0.08, -0.082], [0.078, -0.078], [0.044, -0.078, 0.006], [0.044, -0.038]], 0.007, { bevel: 0.0008 }));
  k.add('darkCast', box(0.02, 0.012, 0.04, 0, -0.04, -0.04, 0.003));
  k.add('rubber', upright(0.014, 0.07, 0, -0.08, -0.04, 0.1, 16));
  k.add('darkCast', profile([[0.12, 0.034], [0.11, 0.07, 0.01], [-0.04, 0.07, 0.01], [-0.05, 0.034], [-0.03, 0.034], [-0.025, 0.06], [0.095, 0.06], [0.1, 0.034]], 0.014, { bevel: 0.002 }));
  irons(k, 'darkCast', ys, 0.1, 0.07, -0.035, 0.07);
  const script: ScrapScript = {
    style: 'long',
    reloadMarks: SCRAP_MARKS.nailgun.reload,
    bind(find) {
      const rotorP = find('rotor')!, lidP = find('lid')!, nailsP = find('coilNails')!, needleP = find('needle')!;
      const nr = rest(nailsP).clone();
      const lidG = V(DX - 0.04, DY - DR * 0.85, DZ), coilG = V(DX - 0.05, DY, DZ), foreG = V(0, -0.08, -0.04);
      let ang = 0, feed = 0;
      void air;
      return (c: ScrapCtx, o: ScrapPose) => {
        // the cluster turns with the motor (idle drift once spun down), each nail indexes the coil a step
        const rate = c.spin * 42 + (c.fire < 0.1 ? 10 : 0);
        ang += rate * c.dt;
        if (c.fire < 0.03) feed += c.dt * 6;
        if (c.spin > 0.05) { o.p[1] += shake(c.time, 70) * 0.0006 * c.spin; o.r[2] += shake(c.time, 53) * 0.003 * c.spin; }
        let lidA = 0;
        nailsP.visible = c.ammo > 0 || c.reload >= 0;
        settle(o, nailsP, nr);
        if (c.reload >= 0) {
          const t = c.reload;
          present(o, t, 0.03, 0.0, -0.04, 0.06, -0.18, 0.34);
          lidA = hold(t, 0.08, 0.16, 0.74, 0.82);
          if (t < 0.16) { setL(o, lidG, hold(t, 0.02, 0.08, 0.14, 0.2), lidP); o.lPose = 'pinch'; }
          else if (t < 0.74) {
            const out = t < 0.42;
            if (out) {
              setL(o, coilG, ease(seg(t, 0.16, 0.24)), nailsP); o.lPose = 'grab';
              if (t > 0.24) { o.held = nailsP; setL(o, 'pocket', ease(seg(t, 0.28, 0.4))); nailsP.visible = c.empty ? t < 0.38 : t < 0.38; }
            } else {
              setL(o, coilG, ease(seg(t, 0.44, 0.58)), nailsP, 'pocket'); o.lPose = 'grab';
              o.held = t < 0.6 ? nailsP : null; nailsP.visible = t > 0.44;
              if (t > 0.6) setL(o, coilG, 1 - ease(seg(t, 0.64, 0.74)) * 0.6, nailsP);
            }
          } else if (t < 0.86) { setL(o, lidG, hold(t, 0.74, 0.78, 0.82, 0.86), lidP); o.lPose = 'pinch'; }
          else ang += c.dt * 30 * bell(t, 0.86, 1); // the drive is blipped to seat the first nail
        }
        if (c.inspect >= 0) { inspectSway(o, c.inspect, 1); if (c.inspect > 0.55 && c.inspect < 0.75) ang += c.dt * 12; }
        rotorP.rotation.z = ang;
        nailsP.rotation.x = -feed * 0.05;
        lidP.rotation.z = -lidA * 1.7;
        needleP.rotation.z = 1.2 - 1.6 - (c.spin > 0 ? Math.sin(c.time * 40) * 0.08 : 0);
        if (o.leftAmt === 0) setL(o, foreG, 1);
      };
    },
  };
  return {
    kind: 'scrap', trigger, script,
    sight: { kind: 'iron', y: ys, zRear: 0.1, zFront: -0.035, relief: 0.24 },
    grip: V(0, -0.072, 0.1), fore: V(0, -0.08, -0.04), hip: V(0.15, -0.15, -0.4), length: 0.86,
    muzzle: V(0, 0, -0.345), eject: V(0.03, 0.01, 0.04),
    handling: { kick: 0.08, rise: 0.18, roll: 0.06, side: 0.1, spring: 300, damp: 24, flash: 0.0 },
  };
}

// ========================================================================= INCINERADOR PORTÁTIL
/**
 * Portable incinerator: a fuel cylinder strapped along the left flank with its own valve wheel and a
 * regulator, a braided line to a brass valve block, a long nozzle inside a perforated heat shield,
 * a pilot burner under the nozzle that stays lit (blue), a spark electrode, the nozzle crown that
 * heats up while it burns, a rear ignition box with a toggle, heat-proof cloth on the fore handle.
 */
export function incinerator(k: K): GunOut {
  labFinishes(k);
  k.define('fuelRed', 'incin:fuel', { color: 0x8a1810, metalness: 0.3, roughness: 0.55, wearColor: 0x3a2a24, wear: 0.6, grime: 0.7, scratches: 0.5, grain: 1, scale: 12 });
  k.define('cloth', 'incin:cloth', { color: 0x6a6050, metalness: 0, roughness: 0.95, wearColor: 0x3a342a, wear: 0.4, grime: 0.8, scratches: 0, grain: 1, scale: 70, vein: 0.5 });
  const ys = 0.082, CX = -0.066, CY = 0.0, CR = 0.03;
  // ---- receiver: welded box section, ignition box on the back
  k.add('soot', body([
    { z: 0.13, top: 0.026, bot: -0.032, w: 0.038, n: 4 }, { z: 0.11, top: 0.03, bot: -0.036, w: 0.042, n: 4.4 },
    { z: -0.07, top: 0.03, bot: -0.036, w: 0.042, n: 4.4 }, { z: -0.09, top: 0.024, bot: -0.03, w: 0.038, n: 4 },
  ], { per: 2, cap: 0.12 }));
  weld(k, V(0.0215, 0.03, 0.1), V(0.0215, 0.03, -0.06), 0.0022);
  weld(k, V(-0.0215, 0.03, 0.1), V(-0.0215, 0.03, -0.06), 0.0022);
  k.add('darkCast', box(0.03, 0.028, 0.036, 0.0, 0.044, 0.1, 0.003)); // ignition box
  const toggle = k.part('toggle', V(0.0, 0.058, 0.1));
  k.add('steel', rod(0.0018, 0.0, 0.014, 0.058, 0.0, 8).rotateX(-Math.PI / 2 + 0.4).translate(0, 0, 0.1).translate(0, 0, -0.1), toggle);
  k.in(k.root);
  lamp(k, 'ignLed', new THREE.SphereGeometry(0.0022, 8, 6).translate(0.01, 0.052, 0.119), 0xff3010, 2.2);
  // ---- fuel cylinder on the left, valve wheel at its nose, straps
  k.add('fuelRed', lathe([[0, 0.17], [0.012, 0.168], [0.026, 0.155], [CR, 0.14], [CR, -0.1], [0.024, -0.118], [0.012, -0.124], [0, -0.126]], CY, CX, 26));
  for (let i = 0; i < 2; i++) k.mesh(new THREE.CylinderGeometry(CR + 0.0004, CR + 0.0004, 0.012, 26, 1, true).rotateX(Math.PI / 2).translate(CX, CY, 0.06 - i * 0.12), paintMat(0x9a9284));
  k.add('brass', lathe([[0, -0.124], [0.007, -0.124], [0.007, -0.142], [0, -0.142]], CY, CX, 14));
  const valve = k.part('valve', V(CX, CY + 0.018, -0.136));
  k.add('steel', new THREE.TorusGeometry(0.011, 0.0018, 6, 18).rotateX(Math.PI / 2).translate(CX, CY + 0.018, -0.136), valve);
  for (let i = 0; i < 3; i++) k.add('steel', box(0.02, 0.0016, 0.002, 0, 0, 0, 0.0004).rotateY((i / 3) * Math.PI).translate(CX, CY + 0.018, -0.136), valve);
  k.add('steel', rod(0.002, -0.136, -0.136, CY + 0.004, CX, 6).rotateX(0), valve);
  k.add('steel', new THREE.CylinderGeometry(0.0018, 0.0018, 0.016, 6).translate(CX, CY + 0.01, -0.136), valve);
  k.in(k.root);
  for (const z of [0.1, -0.05]) { k.add('blackTape', hollow(CR + 0.003, CR + 0.0008, z - 0.007, z + 0.007, CY, CX, 26)); k.add('steel', box(0.03, 0.006, 0.014, CX * 0.5, CY + 0.012, z, 0.001)); }
  const pressure = gauge(k, CX + 0.004, CY + 0.034, 0.16, 0.009, 'needle', 'back');
  tube(k, 'braid', [V(CX, CY, -0.142), V(CX + 0.01, CY - 0.012, -0.16), V(-0.02, -0.02, -0.14), V(-0.006, -0.012, -0.11)], 0.0045, 20);
  // ---- valve block, nozzle, heat shield (perforated), pilot burner, electrode
  k.add('brass', box(0.028, 0.03, 0.04, 0, 0.0, -0.11, 0.003));
  k.add('stainless', rod(0.007, -0.13, -0.52, 0.0, 0, 16));
  k.add('stainless', lathe([[0.0, -0.52], [0.0095, -0.52], [0.0095, -0.54], [0.006, -0.56], [0.0, -0.56]], 0, 0, 16));
  boreDisc(k, 0, 0, -0.561, 0.0028);
  // perforated shield: thin shell with rows of holes, front bell
  k.add('soot', hollow(0.026, 0.0245, -0.16, -0.5, 0, 0, 30));
  for (let r = 0; r < 9; r++) for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + (r % 2) * 0.31, z = -0.18 - r * 0.034;
    k.mesh(new THREE.CircleGeometry(0.0042, 8).rotateY(Math.PI / 2).translate(0.0262, 0, 0).rotateZ(a).translate(0, 0, z), darkMat());
  }
  k.add('soot', lathe([[0.0245, -0.5], [0.026, -0.5], [0.032, -0.55], [0.03, -0.556], [0.0245, -0.51]], 0, 0, 30));
  weldRing(k, 0.026, 0, -0.16, 0, 0.0024);
  k.add('steel', rod(0.0028, -0.13, -0.54, -0.016, 0, 8)); // pilot gas line
  k.add('stainless', lathe([[0, -0.54], [0.0036, -0.54], [0.0036, -0.55], [0, -0.55]], -0.016, 0, 10));
  k.add('ptfe', rod(0.0026, -0.4, -0.54, -0.014, 0.01, 8)); // electrode insulator
  k.add('steel', new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0.01, -0.014, -0.54), V(0.008, -0.016, -0.552), V(0.003, -0.016, -0.556)]), 6, 0.0009, 5, false));
  const pilot = k.part('pilot', V(0, -0.016, -0.552));
  k.mesh(new THREE.ConeGeometry(0.0035, 0.016, 10).rotateX(-Math.PI / 2).translate(0, -0.016, -0.562), new THREE.MeshBasicMaterial({ color: 0x4a8aff, transparent: true, opacity: 0.75, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }), pilot);
  k.mesh(new THREE.ConeGeometry(0.0018, 0.008, 8).rotateX(-Math.PI / 2).translate(0, -0.016, -0.558), new THREE.MeshBasicMaterial({ color: 0xc0e0ff, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }), pilot);
  k.in(k.root);
  const heat = lamp(k, 'heat', hollow(0.0098, 0.0058, -0.54, -0.562, 0, 0, 16), 0xff5a10, 1.93);
  // ---- grip, trigger lever, fore handle wrapped in cloth, shoulder plate
  k.add('rubber', pistolGrip(0.07, -0.032, 0.1, 0.3, 0.0152, 0.019, 0.003));
  const trigger = k.part('trigger', V(0, -0.036, 0.036));
  k.add('steel', profile([[0.04, -0.036], [0.03, -0.05, 0.004], [0.024, -0.086, 0.006], [0.03, -0.09], [0.046, -0.06, 0.004], [0.05, -0.036]], 0.011, { bevel: 0.0014 }), trigger);
  k.in(k.root);
  k.add('steel', profile([[0.014, -0.034], [0.01, -0.096, 0.01], [0.05, -0.108, 0.008], [0.062, -0.1], [0.058, -0.096], [0.04, -0.098, 0.006], [0.022, -0.088, 0.008], [0.024, -0.034]], 0.006, { bevel: 0.0008 }));
  k.add('soot', box(0.016, 0.03, 0.02, 0, -0.04, -0.26, 0.003));
  k.add('cloth', upright(0.0145, 0.072, 0, -0.088, -0.26, 0.15, 16));
  tapeWrap(k, 'blackTape', 0.0145, -0.26, -0.26, -0.12);
  k.add('soot', profile([[0.13, 0.024], [0.3, 0.012], [0.31, -0.08, 0.008], [0.29, -0.09], [0.13, -0.03]], 0.012, { bevel: 0.002, holes: [[[0.16, 0.008], [0.27, 0.002], [0.27, -0.06], [0.16, -0.02]]] }));
  k.add('rubber', box(0.034, 0.11, 0.014, 0, -0.035, 0.306, 0.005));
  irons(k, 'soot', ys, 0.08, 0.03, -0.49, 0.026);
  const script: ScrapScript = {
    style: 'long',
    reloadMarks: SCRAP_MARKS.incinerator.reload,
    bind(find) {
      const pilotP = find('pilot')!, heatP = find('heat')!, valveP = find('valve')!, needleP = find('needle')!, toggleP = find('toggle')!, ledP = find('ignLed')!;
      const valveG = V(CX, CY + 0.022, -0.136), cylG = V(CX - CR - 0.004, CY, 0.02), toggleG = V(0, 0.062, 0.1), foreG = V(0, -0.1, -0.26);
      let temp = 0, lit = 1, wheel = 0;
      void pressure;
      return (c: ScrapCtx, o: ScrapPose) => {
        temp = Math.max(0, Math.min(1, temp + (c.stream ? c.dt * 0.6 : -c.dt * 0.25)));
        if (c.stream) { o.p[1] += shake(c.time, 37) * 0.001; o.r[1] += shake(c.time, 23) * 0.003; }
        let tog = 0, fuel = c.ammo > 0 ? 1 : 0;
        if (c.reload >= 0) {
          const t = c.reload;
          present(o, t, 0.03, 0.0, -0.03, 0.06, -0.16, 0.32);
          // valve shut, cylinder released and swapped, valve reopened, the pilot relit
          if (t < 0.18) { setL(o, valveG, hold(t, 0.02, 0.06, 0.15, 0.2), valveP); o.lPose = 'pinch'; if (t > 0.06 && t < 0.15) wheel -= c.dt * 14; lit = 1 - ease(seg(t, 0.1, 0.15)); }
          else if (t < 0.6) {
            lit = 0; fuel = 0;
            const out = t < 0.38;
            setL(o, out ? cylG : cylG, out ? hold(t, 0.18, 0.24, 0.3, 0.38) : hold(t, 0.4, 0.48, 0.54, 0.6), null, out ? null : 'pocket');
            o.lPose = 'grab';
            o.r[2] += bell(t, 0.24, 0.32) * 0.08 - bell(t, 0.48, 0.56) * 0.08; // the cylinder is tugged free / pushed home in its straps
            o.p[1] -= bell(t, 0.24, 0.32) * 0.01 + bell(t, 0.48, 0.56) * 0.008;
          } else if (t < 0.78) { setL(o, valveG, hold(t, 0.6, 0.64, 0.74, 0.78), valveP); o.lPose = 'pinch'; if (t > 0.64 && t < 0.74) wheel += c.dt * 14; lit = 0; }
          else { setR(o, toggleG, hold(t, 0.8, 0.84, 0.9, 0.94), toggleP); o.rPose = 'grab'; tog = hold(t, 0.84, 0.86, 0.88, 0.9); lit = t > 0.88 ? ease(seg(t, 0.88, 0.94)) : 0; }
        }
        if (c.inspect >= 0) {
          inspectSway(o, c.inspect, 1);
          if (c.inspect > 0.5 && c.inspect < 0.62) lit = 1 + bell(c.inspect, 0.5, 0.62) * 1.5; // the pilot is blipped
        }
        valveP.rotation.y = wheel;
        toggleP.rotation.x = tog * 0.8;
        ledP.visible = fuel > 0 && lit > 0.5;
        const fl = (c.stream ? 1.8 : 1) * Math.max(0, lit) * (0.85 + Math.sin(c.time * 47) * 0.1 + Math.sin(c.time * 83) * 0.08);
        pilotP.visible = fl > 0.05 && (fuel > 0 || c.reload >= 0);
        pilotP.scale.set(0.8 + fl * 0.3, 0.8 + fl * 0.3, Math.max(0.05, fl));
        heatP.visible = temp > 0.08;
        heatP.scale.setScalar(0.9 + temp * 0.15);
        needleP.rotation.z = 1.2 - (fuel ? 0.35 + Math.min(1, c.ammo / 100) * 0.6 : 0.1) * 2.2 + (c.stream ? Math.sin(c.time * 19) * 0.05 : 0);
        if (o.leftAmt === 0) setL(o, foreG, 1);
      };
    },
  };
  return {
    kind: 'scrap', trigger, script,
    sight: { kind: 'iron', y: ys, zRear: 0.08, zFront: -0.49, relief: 0.26 },
    grip: V(0, -0.066, 0.082), fore: V(0, -0.1, -0.26), hip: V(0.14, -0.14, -0.42), length: 0.9,
    muzzle: V(0, 0, -0.565), eject: V(0, 0.02, 0),
    handling: { kick: 0.03, rise: 0.05, roll: 0.02, side: 0.03, spring: 320, damp: 26, flash: 0.0 },
  };
}

// ============================================================================ CANHÃO MAGNÉTICO
/**
 * Magnetic cannon: two copper-faced rails held apart by insulating spacers and boxed in by six
 * accelerator coils (each wound turn by turn, with a light ring that comes on as the charge sweeps
 * forward), a caged capacitor bank behind with charge bars, high-voltage leads, a breaker lever, a slug
 * magazine standing in the top of the breech and a battery-pack stock.
 */
export function railgun(k: K): GunOut {
  labFinishes(k);
  k.define('carbon', 'rail:carbon', { color: 0x24272c, metalness: 0.3, roughness: 0.4, wearColor: 0x5a5e66, wear: 0.25, grime: 0.35, scratches: 0.3, grain: 0.5, scale: 16 });
  k.define('capSleeve', 'rail:cap', { color: 0x16324a, metalness: 0.2, roughness: 0.4, wearColor: 0x6a8aa0, wear: 0.25, grime: 0.35, scratches: 0.25, grain: 0.5, scale: 20 });
  const ys = 0.098, NC = 6;
  // ---- breech block and rails
  k.add('carbon', body([
    { z: 0.12, top: 0.032, bot: -0.034, w: 0.046, n: 4 }, { z: 0.1, top: 0.036, bot: -0.038, w: 0.052, n: 4.4 },
    { z: -0.08, top: 0.036, bot: -0.038, w: 0.052, n: 4.4 }, { z: -0.1, top: 0.03, bot: -0.032, w: 0.046, n: 4 },
  ], { per: 2, cap: 0.12 }));
  for (const s2 of [-1, 1]) {
    k.add('copper', box(0.008, 0.006, 0.56, 0, s2 * 0.011, -0.37, 0.0008));
    k.add('insul', box(0.022, 0.006, 0.56, 0, s2 * 0.017, -0.37, 0.001));
  }
  k.mesh(box(0.004, 0.016, 0.56, 0, 0, -0.37, 0), darkMat()); // the bore slot between the rails
  for (let i = 0; i < 8; i++) k.add('insul', box(0.03, 0.03, 0.008, 0, 0, -0.12 - i * 0.07, 0.002));
  // ---- coils with their light rings
  for (let i = 0; i < NC; i++) {
    const z = -0.14 - i * 0.075;
    k.add('darkCast', lathe([[0.022, z + 0.02], [0.036, z + 0.02], [0.036, z + 0.016], [0.026, z + 0.014], [0.026, z - 0.014], [0.036, z - 0.016], [0.036, z - 0.02], [0.022, z - 0.02]], 0, 0, 28));
    for (let j = 0; j < 8; j++) k.add('copper', new THREE.TorusGeometry(0.0285, 0.0016, 5, 26).translate(0, 0, z + 0.0115 - j * 0.0033));
    lamp(k, 'coil' + i, new THREE.TorusGeometry(0.0365, 0.0011, 5, 30).translate(0, 0, z + 0.021), 0x5ad8ff, 2.75);
  }
  for (const a of [0.6, Math.PI - 0.6, Math.PI + 0.6, -0.6]) k.add('steel', rod(0.0028, -0.1, -0.56, Math.sin(a) * 0.04, Math.cos(a) * 0.04, 8)); // tie rods
  k.add('carbon', lathe([[0.022, -0.56], [0.04, -0.56], [0.042, -0.6], [0.03, -0.62], [0.022, -0.62]], 0, 0, 30)); // muzzle collar
  const arc = k.part('arc', V(0, 0, -0.62));
  k.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, 0.011, -0.62), V(0.003, 0.004, -0.623), V(-0.003, -0.002, -0.619), V(0.002, -0.011, -0.621)]), 12, 0.0008, 5, false), glowMat(0xb0f0ff, 8), arc);
  k.mesh(new THREE.SphereGeometry(0.008, 10, 8).scale(1, 1.4, 0.6).translate(0, 0, -0.621), new THREE.MeshBasicMaterial({ color: 0x4ac0ff, transparent: true, opacity: 0.35, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }), arc);
  k.in(k.root);
  // ---- capacitor bank in a cage on top-rear, charge bars facing the eye
  for (let i = 0; i < 4; i++) {
    const x = -0.018 + (i % 2) * 0.036, z = 0.06 - Math.floor(i / 2) * 0.07;
    k.add('capSleeve', rod(0.0135, z + 0.03, z - 0.03, 0.05, x, 18));
    k.add('alu', lathe([[0, z + 0.03], [0.012, z + 0.03], [0.012, z + 0.034], [0, z + 0.036]], 0.05, x, 16));
  }
  for (const z of [0.1, -0.05]) k.add('steel', profile([[z + 0.004, 0.034], [z + 0.004, 0.072, 0.006], [z - 0.004, 0.072, 0.006], [z - 0.004, 0.034]], 0.07, { bevel: 0.001 }));
  for (const x of [-0.034, 0.034]) k.add('steel', rod(0.0022, 0.1, -0.05, 0.07, x, 8));
  for (let i = 0; i < 4; i++) {
    k.add('darkCast', box(0.006, 0.026, 0.002, 0.024 - i * 0.016 + 0.0, 0.06, 0.108, 0.0006));
    lamp(k, 'bar' + i, box(0.004, 0.022, 0.0012, 0.024 - i * 0.016, 0.06, 0.1095, 0), i < 3 ? 0x5ad8ff : 0xff5a3a, 2.2);
  }
  // high-voltage leads
  for (const s2 of [-1, 1]) tube(k, 'insul', [V(s2 * 0.03, 0.05, -0.05), V(s2 * 0.04, 0.03, -0.08), V(s2 * 0.03, 0.012, -0.12)], 0.0035, 14);
  // breaker lever on the right
  const breaker = k.part('breaker', V(0.028, 0.012, 0.03));
  k.add('steel', box(0.004, 0.006, 0.03, 0.03, 0.012, 0.018, 0.001), breaker);
  k.add('insul', box(0.008, 0.01, 0.01, 0.032, 0.012, 0.004, 0.002), breaker);
  k.in(k.root);
  // ---- slug magazine standing in the breech top (left of the capacitor cage)
  const mag = k.part('mag', V(-0.0, 0.04, -0.075));
  k.add('steel', box(0.018, 0.06, 0.03, 0, 0.066, -0.075, 0.002), mag);
  const slugs: THREE.Object3D[] = [];
  for (let i = 0; i < 5; i++) {
    const s = k.part('slug' + i, V(0, 0.044 + i * 0.011, -0.075), mag);
    k.add('stainless', rod(0.0042, -0.06, -0.09, 0.044 + i * 0.011, 0, 10), s);
    slugs.push(s);
  }
  k.in(mag);
  k.mesh(box(0.0006, 0.05, 0.004, 0.0092, 0.068, -0.075, 0), darkMat(), mag); // witness slot
  k.in(k.root);
  // ---- battery stock, grip, trigger, fore grip
  k.add('carbon', body([{ z: 0.12, top: 0.03, bot: -0.03, w: 0.044, n: 3.6 }, { z: 0.24, top: 0.02, bot: -0.07, w: 0.046, n: 3.4 }, { z: 0.34, top: 0.022, bot: -0.1, w: 0.046, n: 3.2 }], { per: 2, cap: 0.3 }));
  k.mesh(box(0.0006, 0.02, 0.06, 0.0232, -0.02, 0.24, 0), paintMat(0xd8a214));
  for (let i = 0; i < 4; i++) lamp(k, 'cell' + i, box(0.002, 0.004, 0.008, 0.0236, -0.02, 0.22 + i * 0.012, 0), 0x5aff7a, 1.65);
  k.add('rubber', box(0.044, 0.13, 0.014, 0, -0.04, 0.344, 0.005));
  k.add('rubber', pistolGrip(0.09, -0.036, 0.1, 0.3, 0.0152, 0.019, 0.003));
  const trigger = k.part('trigger', V(0, -0.04, 0.058));
  k.add('steel', profile([[0.062, -0.04], [0.054, -0.054, 0.004], [0.052, -0.072, 0.004], [0.058, -0.074], [0.066, -0.054, 0.004], [0.07, -0.04]], 0.008, { bevel: 0.001 }), trigger);
  k.in(k.root);
  k.add('steel', profile([[0.036, -0.038], [0.032, -0.08, 0.008], [0.07, -0.088, 0.008], [0.08, -0.082], [0.078, -0.078], [0.044, -0.078, 0.006], [0.044, -0.038]], 0.007, { bevel: 0.0008 }));
  k.add('carbon', box(0.02, 0.014, 0.05, 0, -0.04, -0.06, 0.003));
  k.add('rubber', upright(0.013, 0.066, 0, -0.078, -0.06, 0.08, 16));
  // sights on the cage
  irons(k, 'steel', ys, 0.1, 0.072, -0.6, 0.042);
  const script: ScrapScript = {
    style: 'long',
    reloadMarks: SCRAP_MARKS.railgun.reload,
    bind(find) {
      const coils = Array.from({ length: NC }, (_, i) => find('coil' + i)!);
      const bars = [0, 1, 2, 3].map((i) => find('bar' + i)!);
      const cells = [0, 1, 2, 3].map((i) => find('cell' + i)!);
      const arcP = find('arc')!, magP = find('mag')!, brP = find('breaker')!;
      const sl = [0, 1, 2, 3, 4].map((i) => find('slug' + i)!);
      const mr = rest(magP).clone();
      const magG = V(0, 0.1, -0.075), brG = V(0.034, 0.014, 0.004), foreG = V(0, -0.078, -0.06);
      let after = 0;
      return (c: ScrapCtx, o: ScrapPose) => {
        let q = c.charge;
        // the charge sweeps back to front through the coils, trembling harder as it fills; the shot dumps it
        if (c.fire < 0.12) after = 1 - c.fire / 0.12;
        else after = 0;
        if (q > 0) { o.p[2] += q * 0.008; o.p[1] += shake(c.time, 90) * 0.0012 * q * q; o.r[2] += shake(c.time, 61) * 0.005 * q * q; o.glow = q * 1.5; }
        let br = 0;
        settle(o, magP, mr);
        magP.visible = true;
        if (c.reload >= 0) {
          const t = c.reload;
          q = 0;
          present(o, t, 0.02, -0.04, -0.02, -0.2, -0.25, 0.3);
          if (t < 0.4) {
            setL(o, magG, ease(seg(t, 0.04, 0.12)), magP); o.lPose = 'grab';
            if (t > 0.12) { o.held = magP; magP.position.copy(mr).add(TV.set(0, ease(seg(t, 0.12, 0.2)) * 0.05, 0)); }
            if (t > 0.22) { setL(o, 'pocket', ease(seg(t, 0.24, 0.36)), null); o.held = magP; magP.visible = t < 0.34; }
          } else if (t < 0.7) {
            setL(o, magG, ease(seg(t, 0.42, 0.54)), magP, 'pocket'); o.lPose = 'grab';
            o.held = t < 0.56 ? magP : null;
            magP.visible = t > 0.42;
            if (t >= 0.56) magP.position.copy(mr).add(TV.set(0, (1 - ease(seg(t, 0.56, 0.62))) * 0.05, 0));
            o.p[1] -= bell(t, 0.6, 0.66) * 0.008;
          } else { setL(o, brG, hold(t, 0.7, 0.76, 0.88, 0.94), brP); o.lPose = 'pinch'; br = hold(t, 0.78, 0.8, 0.84, 0.86); }
        }
        if (c.inspect >= 0) { inspectSway(o, c.inspect, 1.1); if (c.inspect > 0.5 && c.inspect < 0.7) q = Math.max(q, bell(c.inspect, 0.5, 0.7) * 0.5); }
        for (let i = 0; i < NC; i++) coils[i].visible = q > (i + 0.5) / NC * 0.95 || (after > 0 && after > i / NC * 0.6);
        const level = c.reload >= 0 && c.reload < 0.9 ? 0 : 1;
        for (let i = 0; i < 4; i++) bars[i].visible = level > 0 && (q > (i + 1) * 0.22 || (q === 0 && i === 0 && c.ammo > 0 && Math.sin(c.time * 3) > -0.6));
        for (let i = 0; i < 4; i++) cells[i].visible = i < 3 || Math.sin(c.time * 2) > 0;
        arcP.visible = (q > 0.75 && Math.sin(c.time * 57) > 0.2) || after > 0.4;
        arcP.rotation.z = c.time * 37;
        arcP.scale.setScalar(0.7 + q * 0.6 + after);
        brP.rotation.x = br * 0.9;
        for (let i = 0; i < 5; i++) sl[i].visible = i < (c.reload >= 0.4 ? 5 : c.ammo);
        if (o.leftAmt === 0) setL(o, foreG, 1);
      };
    },
  };
  return {
    kind: 'scrap', trigger, script,
    sight: { kind: 'iron', y: ys, zRear: 0.1, zFront: -0.6, relief: 0.26 },
    grip: V(0, -0.072, 0.1), fore: V(0, -0.078, -0.06), hip: V(0.15, -0.15, -0.42), length: 0.98,
    muzzle: V(0, 0, -0.625), eject: V(0, 0.04, -0.075),
    handling: { kick: 0.32, rise: 0.75, roll: 0.12, side: 0.08, spring: 220, damp: 20, flash: 0.0 },
  };
}

// ================================================================================== LANÇA-GÁS
/**
 * Gas launcher: a stubby wide-bore barrel with vented brake slots, a four-chamber revolving drum whose
 * canister bases (yellow, with green valve caps) show at the back and index a quarter turn after every
 * shot, a loading gate on the right, a spherical air reservoir under the barrel with its regulator and
 * a filter-canister butt.
 */
export function gaslauncher(k: K): GunOut {
  labFinishes(k);
  k.define('capGreen', 'gas:cap', { color: 0x2a8a3a, metalness: 0.2, roughness: 0.5, wearColor: 0x8ad08a, wear: 0.3, grime: 0.4, scratches: 0.3, grain: 0.5, scale: 20 });
  k.define('olivePaint', 'gas:olive', { color: 0x4a5230, metalness: 0.2, roughness: 0.6, wearColor: 0x8a8a6a, wear: 0.55, grime: 0.65, scratches: 0.45, grain: 1, scale: 14 });
  const ys = 0.104, DZ0 = 0.06, DZ1 = -0.06, DRR = 0.046, CHR = 0.022, CHO = 0.028;
  // ---- frame (top strap over the drum, bottom strap, recoil shield)
  k.add('olivePaint', body([
    { z: 0.16, top: 0.03, bot: -0.03, w: 0.044, n: 3.6 }, { z: 0.14, top: 0.036, bot: -0.034, w: 0.05, n: 3.8 }, { z: 0.065, top: 0.04, bot: -0.034, w: 0.052, n: 3.8 },
  ], { per: 2, cap: 0.2 }));
  k.add('olivePaint', box(0.036, 0.012, 0.15, 0, 0.065, 0.0, 0.003)); // top strap
  k.add('olivePaint', box(0.03, 0.012, 0.15, 0, -0.064, 0.0, 0.003)); // bottom strap
  k.add('olivePaint', box(0.11, 0.12, 0.012, 0, 0.0, -0.068, 0.004)); // front plate
  // ---- drum (part): four chambers with canister bases
  const drum = k.part('drum', V(0, 0, 0));
  k.add('darkCast', lathe([[0.01, DZ0], [DRR, DZ0], [DRR + 0.002, DZ0 - 0.006], [DRR + 0.002, DZ1 + 0.006], [DRR, DZ1], [0.01, DZ1]], 0, 0, 36), drum);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2, x = Math.cos(a) * CHO, y = Math.sin(a) * CHO;
    k.mesh(new THREE.CircleGeometry(CHR, 18).translate(x, y, DZ0 + 0.0005), darkMat(), drum);
    for (let r = 0; r < 4; r++) k.add('darkCast', box(0.004, 0.004, DZ0 - DZ1 - 0.01, Math.cos(a + 0.785) * (DRR + 0.0005), Math.sin(a + 0.785) * (DRR + 0.0005), 0, 0.001).rotateZ(0), drum); // flutes
    const can = k.part('can' + i, V(x, y, DZ0), drum);
    k.add('hazard', lathe([[0, DZ0 + 0.002], [CHR - 0.002, DZ0 + 0.002], [CHR - 0.002, DZ0 - 0.004], [0, DZ0 - 0.004]], y, x, 18), can);
    k.add('brass', hollow(CHR - 0.0015, CHR - 0.004, DZ0 + 0.0025, DZ0 - 0.002, y, x, 18), can);
    k.add('capGreen', lathe([[0, DZ0 + 0.008], [0.007, DZ0 + 0.008], [0.007, DZ0 + 0.002], [0, DZ0 + 0.002]], y, x, 12), can);
    k.in(drum);
  }
  k.in(k.root);
  k.add('steel', rod(0.006, 0.08, -0.08, 0, 0, 12)); // arbor
  // loading gate (right rear), hinged at its front edge
  const gate = k.part('gate', V(0.03, 0.0, DZ0 + 0.008));
  k.add('olivePaint', box(0.028, 0.06, 0.008, 0.044, 0.0, DZ0 + 0.012, 0.002), gate);
  k.in(k.root);
  // ---- barrel with brake, reservoir sphere and regulator below
  k.add('olivePaint', lathe([[0.024, -0.074], [0.032, -0.074], [0.032, -0.3], [0.024, -0.3]], CHO, 0, 30));
  k.add('darkCast', lathe([[0.024, -0.3], [0.036, -0.3], [0.036, -0.36], [0.03, -0.37], [0.024, -0.37]], CHO, 0, 30));
  hazardBand(k, 0.0322, -0.26, -0.29, CHO, 0, 10);
  for (let i = 0; i < 3; i++) k.add('darkCast', hollow(0.0335, 0.031, -0.1 - i * 0.05, -0.108 - i * 0.05, CHO, 0, 30));
  // (barrel sits on the top chamber axis)
  for (let i = 0; i < 4; i++) for (const s2 of [-1, 1]) k.mesh(box(0.003, 0.016, 0.01, s2 * 0.035, CHO, -0.31 - i * 0.014, 0), darkMat());
  boreDisc(k, 0, CHO, -0.37, 0.0232);
  k.add('steel', lathe([[0, -0.08], [0.02, -0.09], [0.034, -0.12], [0.038, -0.15], [0.034, -0.18], [0.02, -0.21], [0, -0.22]], -0.04, 0, 26));
  hazardBand(k, 0.0382, -0.145, -0.155, -0.04, 0, 10);
  k.add('brass', box(0.014, 0.016, 0.02, 0, -0.012, -0.09, 0.002));
  const needle = gauge(k, 0.022, -0.03, -0.085, 0.008, 'needle', 'back');
  const pump = k.part('pump', V(0, -0.04, -0.23));
  k.add('steel', rod(0.0035, -0.22, -0.26, -0.04, 0, 8), pump);
  k.add('hose', rod(0.008, -0.26, -0.274, -0.04, 0, 14), pump);
  k.in(k.root);
  // ---- grip, trigger, butt (filter canister)
  k.add('rubber', pistolGrip(0.1, -0.03, 0.1, 0.32, 0.0152, 0.019, 0.003));
  const trigger = k.part('trigger', V(0, -0.034, 0.07));
  k.add('steel', profile([[0.074, -0.034], [0.066, -0.048, 0.004], [0.064, -0.066, 0.004], [0.07, -0.068], [0.078, -0.048, 0.004], [0.082, -0.034]], 0.008, { bevel: 0.001 }), trigger);
  k.in(k.root);
  k.add('olivePaint', profile([[0.046, -0.032], [0.042, -0.074, 0.008], [0.08, -0.082, 0.008], [0.09, -0.076], [0.088, -0.072], [0.054, -0.072, 0.006], [0.054, -0.032]], 0.007, { bevel: 0.0008 }));
  k.add('olivePaint', rod(0.012, 0.16, 0.24, 0.0, 0, 16));
  k.add('darkCast', lathe([[0, 0.24], [0.03, 0.24], [0.036, 0.26], [0.036, 0.33], [0.032, 0.34], [0, 0.34]], -0.01, 0, 28));
  for (let i = 0; i < 6; i++) k.add('darkCast', hollow(0.0372, 0.034, 0.262 + i * 0.012, 0.266 + i * 0.012, -0.01, 0, 28));
  k.add('rubber', lathe([[0, 0.34], [0.034, 0.34], [0.036, 0.35], [0, 0.352]], -0.01, 0, 28));
  irons(k, 'olivePaint', ys, 0.1, 0.03, -0.34, CHO + 0.032);
  const script: ScrapScript = {
    style: 'heavy',
    cycle: SCRAP_MARKS.gaslauncher.cycle, cycleMarks: SCRAP_MARKS.gaslauncher.cycleMarks,
    reloadMarks: SCRAP_MARKS.gaslauncher.reload,
    bind(find) {
      const drumP = find('drum')!, gateP = find('gate')!, pumpP = find('pump')!, needleP = find('needle')!;
      const cans = [0, 1, 2, 3].map((i) => find('can' + i)!);
      const pr = rest(pumpP).clone();
      const gateG = V(0.05, 0.0, DZ0 + 0.016), loadG = V(0.03, CHO * 0.3, DZ0 + 0.03), pumpG = V(0, -0.04, -0.27), foreG = V(0, -0.05, -0.16);
      let idx = 0, turn = 0;
      return (c: ScrapCtx, o: ScrapPose) => {
        // after each shot the drum indexes a quarter turn (the spent chamber goes round to the bottom)
        if (c.cycle >= 0) turn = ease(seg(c.cycle, 0.15, 0.7));
        else turn = 0;
        let gateA = 0, pz = 0;
        let shown = Math.max(0, Math.min(4, c.ammo));
        if (c.reload >= 0) {
          const t = c.reload;
          present(o, t, 0.03, 0.0, -0.03, 0.06, -0.2, 0.34);
          gateA = hold(t, 0.06, 0.12, 0.74, 0.8);
          const n = Math.max(1, Math.min(4, c.empty ? 4 : 4 - c.ammo));
          if (t < 0.12) { setL(o, gateG, hold(t, 0.02, 0.06, 0.1, 0.14), gateP); o.lPose = 'pinch'; }
          else if (t < 0.74) {
            const L = loopPhase(t, 0.14, 0.72, n);
            setL(o, L.ph < 0.4 ? 'pocket' : loadG, L.ph < 0.4 ? ease(seg(L.ph, 0.05, 0.3)) : ease(seg(L.ph, 0.45, 0.75)), null, L.ph < 0.4 ? null : 'pocket');
            o.lPose = 'grab';
            shown = Math.min(4, (c.empty ? 0 : c.ammo) + L.i + (L.ph > 0.8 ? 1 : 0));
            turn = L.i + ease(seg(L.ph, 0.82, 1));
            idx = 0;
          } else if (t < 0.82) { setL(o, gateG, hold(t, 0.74, 0.77, 0.8, 0.83), gateP); o.lPose = 'pinch'; shown = 4; }
          else { setL(o, pumpG, hold(t, 0.82, 0.86, 0.95, 0.99), pumpP); o.lPose = 'grab'; pz = Math.sin(seg(t, 0.86, 0.95) * Math.PI * 2) ** 2 * 0.03; shown = 4; }
        }
        if (c.inspect >= 0) { inspectSway(o, c.inspect, 1.2); gateA = Math.max(gateA, hold(c.inspect, 0.5, 0.56, 0.7, 0.76)); }
        if (c.fire < 0.02 && c.cycle < 0.05) idx = (idx + 1) % 4;
        drumP.rotation.z = -(idx + turn) * (Math.PI / 2) * (c.reload >= 0 ? 0 : 1) - (c.reload >= 0 ? turn * Math.PI / 2 : 0);
        // canisters: the top chamber (in line with the barrel) is the one fired next
        for (let i = 0; i < 4; i++) cans[i].visible = ((i - idx + 4) % 4) < shown || c.reload >= 0 && i < shown;
        gateP.rotation.y = gateA * 1.4;
        pumpP.position.set(pr.x, pr.y, pr.z - pz);
        needleP.rotation.z = 1.2 - (c.ammo > 0 ? 1.4 : 0.5) - (c.fire < 0.1 ? 0.4 : 0);
        if (o.leftAmt === 0) setL(o, foreG, 1);
      };
    },
  };
  return {
    kind: 'scrap', trigger, script,
    sight: { kind: 'iron', y: ys, zRear: 0.1, zFront: -0.34, relief: 0.28 },
    grip: V(0, -0.066, 0.112), fore: V(0, -0.05, -0.16), hip: V(0.15, -0.16, -0.4), length: 0.72,
    muzzle: V(0, CHO, -0.37), eject: V(0.04, 0, DZ0),
    handling: { kick: 0.36, rise: 0.8, roll: 0.14, side: 0.1, spring: 210, damp: 20, flash: 0.0 },
  };
}

// ================================================================================ RICOCHETEADOR
/**
 * Ricochet launcher: two counter-rotating flywheels with rubber rims in an open cage at the front
 * (motor pods on each side), a launch rail between them, a clear tube magazine on top holding the
 * steel spheres with their glowing cores, a follower spring, a filler cap at the back, a battery
 * box and a skeleton stock.
 */
export function ricochet(k: K): GunOut {
  labFinishes(k);
  k.define('teal', 'rico:teal', { color: 0x1e6a6a, metalness: 0.4, roughness: 0.4, wearColor: 0xa0c8c8, wear: 0.45, grime: 0.5, scratches: 0.4, grain: 0.8, scale: 16 });
  k.define('clear', 'rico:clear', { color: 0xb8d8e0, metalness: 0, roughness: 0.08, wear: 0, grime: 0.25, scratches: 0.3, grain: 0.2, scale: 20, transparent: true, opacity: 0.28 });
  const ys = 0.11, MY = 0.056, MZ0 = 0.1, MZ1 = -0.18, WZ = -0.25, WX = 0.034, WR = 0.03;
  k.add('teal', body([
    { z: 0.15, top: 0.03, bot: -0.03, w: 0.042, n: 3.6 }, { z: 0.13, top: 0.036, bot: -0.036, w: 0.048, n: 3.8 },
    { z: -0.16, top: 0.03, bot: -0.03, w: 0.048, n: 3.8 }, { z: -0.18, top: 0.026, bot: -0.026, w: 0.042, n: 3.6 },
  ], { per: 2, cap: 0.2 }));
  for (const s2 of [-1, 1]) for (let i = 0; i < 6; i++) k.mesh(box(0.0006, 0.026, 0.008, s2 * 0.0242, 0, 0.08 - i * 0.04, 0), darkMat());
  // ---- flywheel cage: plates top/bottom, two wheels, motor pods
  for (const y of [0.034, -0.034]) k.add('darkCast', box(0.12, 0.006, 0.1, 0, y, WZ, 0.002));
  for (const x of [-0.058, 0.058]) for (const z of [WZ - 0.042, WZ + 0.042]) k.add('steel', new THREE.CylinderGeometry(0.003, 0.003, 0.068, 8).translate(x, 0, z));
  for (const s2 of [-1, 1]) {
    const w = k.part(s2 < 0 ? 'wheelL' : 'wheelR', V(s2 * WX, 0, WZ));
    k.add('cast', new THREE.CylinderGeometry(WR - 0.004, WR - 0.004, 0.018, 28).translate(s2 * WX, 0, WZ), w);
    k.add('rubber', new THREE.CylinderGeometry(WR, WR, 0.014, 32, 1, true).translate(s2 * WX, 0, WZ), w);
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; k.mesh(new THREE.CircleGeometry(0.004, 8).rotateX(-Math.PI / 2).translate(s2 * WX + Math.cos(a) * 0.015, 0.0092, WZ + Math.sin(a) * 0.015), darkMat(), w); }
    k.add('insul', box(0.005, 0.002, 0.02, s2 * WX, 0.0094, WZ, 0.0004), w); // balance mark
    k.in(k.root);
    k.add('teal', new THREE.CylinderGeometry(0.018, 0.018, 0.036, 20).translate(s2 * WX, 0.054, WZ));
    for (let i = 0; i < 5; i++) k.add('darkCast', new THREE.CylinderGeometry(0.0195, 0.0195, 0.003, 20).translate(s2 * WX, 0.042 + i * 0.006, WZ));
    tube(k, 'insul', [V(s2 * WX, 0.072, WZ), V(s2 * 0.03, 0.08, WZ + 0.06), V(s2 * 0.022, 0.04, -0.14)], 0.0025, 12);
  }
  // launch rail and the muzzle guide
  k.add('stainless', box(0.012, 0.006, 0.12, 0, -0.018, WZ + 0.02, 0.001));
  k.add('teal', hollow(0.022, 0.017, -0.3, -0.33, 0, 0, 26));
  // ---- tube magazine on top, spheres, follower spring, filler cap
  k.add('clear', hollow(0.0125, 0.0112, MZ0, MZ1, MY, 0, 20));
  for (const z of [0.06, -0.06, -0.15]) k.add('darkCast', box(0.03, 0.03, 0.008, 0, MY - 0.012, z, 0.002));
  k.add('darkCast', profile([[MZ1 + 0.006, MY - 0.004], [MZ1 - 0.02, MY - 0.02, 0.006], [MZ1 - 0.03, 0.0], [MZ1 + 0.01, 0.0]], 0.022, { bevel: 0.002 })); // feed ramp down to the wheels
  const spheres: THREE.Object3D[] = [];
  for (let i = 0; i < 6; i++) {
    const z = MZ1 + 0.014 + i * 0.024;
    const s = k.part('sp' + i, V(0, MY, z));
    k.add('stainless', ball(0.0105, 0, MY, z, 14, 10), s);
    k.mesh(new THREE.TorusGeometry(0.0106, 0.0011, 5, 20).rotateY(Math.PI / 2).translate(0, MY, z), glowMat(0x40ffd8, 4), s);
    k.in(k.root);
    spheres.push(s);
  }
  const follower = k.part('follower', V(0, MY, MZ0 - 0.01));
  k.add('steel', coil(0.008, 0.0009, MZ0 - 0.004, MZ1 + 0.16, 9, MY), follower);
  k.in(k.root);
  const cap = k.part('cap', V(0, MY + 0.012, MZ0));
  k.add('teal', lathe([[0, MZ0 - 0.004], [0.0145, MZ0 - 0.004], [0.0145, MZ0 + 0.014], [0, MZ0 + 0.016]], MY, 0, 20), cap);
  for (let i = 0; i < 10; i++) k.add('darkCast', box(0.0018, 0.0018, 0.016, Math.cos(i * 0.628) * 0.0148, MY + Math.sin(i * 0.628) * 0.0148, MZ0 + 0.005, 0.0004), cap);
  k.in(k.root);
  // ---- battery box, grip, trigger, stock
  k.add('darkCast', box(0.036, 0.05, 0.08, 0, -0.06, -0.08, 0.004));
  for (let i = 0; i < 3; i++) lamp(k, 'bat' + i, box(0.0012, 0.004, 0.008, 0.0186, -0.05, -0.1 + i * 0.014, 0), 0x5aff7a, 1.65);
  k.add('rubber', pistolGrip(0.1, -0.032, 0.1, 0.32, 0.0152, 0.019, 0.003));
  const trigger = k.part('trigger', V(0, -0.036, 0.07));
  k.add('steel', profile([[0.074, -0.036], [0.066, -0.05, 0.004], [0.064, -0.068, 0.004], [0.07, -0.07], [0.078, -0.05, 0.004], [0.082, -0.036]], 0.008, { bevel: 0.001 }), trigger);
  k.in(k.root);
  k.add('teal', profile([[0.046, -0.034], [0.042, -0.076, 0.008], [0.08, -0.084, 0.008], [0.09, -0.078], [0.088, -0.074], [0.054, -0.074, 0.006], [0.054, -0.034]], 0.007, { bevel: 0.0008 }));
  k.add('teal', profile([[0.15, 0.026], [0.35, 0.02], [0.36, -0.09, 0.01], [0.34, -0.1], [0.33, -0.05], [0.15, -0.026]], 0.016, { bevel: 0.002, holes: [[[0.19, 0.012], [0.31, 0.008], [0.31, -0.034], [0.19, -0.014]]] }));
  k.add('rubber', box(0.032, 0.12, 0.014, 0, -0.04, 0.364, 0.005));
  irons(k, 'darkCast', ys, 0.12, MY + 0.012, -0.32, 0.022);
  const script: ScrapScript = {
    style: 'long',
    reloadMarks: SCRAP_MARKS.ricochet.reload,
    bind(find) {
      const wL = find('wheelL')!, wR = find('wheelR')!, capP = find('cap')!, folP = find('follower')!;
      const sps = [0, 1, 2, 3, 4, 5].map((i) => find('sp' + i)!);
      const spR = sps.map((s) => rest(s).clone());
      const fr = rest(folP).clone();
      const capG = V(0, MY + 0.024, MZ0 + 0.01), pourG = V(-0.004, MY + 0.03, MZ0 + 0.04), foreG = V(0, -0.086, -0.08);
      let ang = 0, rpm = 0.2;
      return (c: ScrapCtx, o: ScrapPose) => {
        // the wheels idle, scream up on the shot and wind down
        const target = c.fire < 0.25 ? 1 : c.held ? 0.7 : 0.2;
        rpm += (target - rpm) * Math.min(1, c.dt * (target > rpm ? 12 : 1.5));
        ang += rpm * c.dt * 60;
        if (rpm > 0.5) o.p[1] += shake(c.time, 110) * 0.0004 * rpm;
        let capA = 0, shown = Math.max(0, Math.min(6, c.ammo));
        if (c.reload >= 0) {
          const t = c.reload;
          present(o, t, 0.02, -0.03, 0.0, -0.32, -0.2, 0.25);
          capA = hold(t, 0.06, 0.14, 0.72, 0.8);
          rpm = Math.min(rpm, 0.1 + ease(seg(t, 0.84, 1)) * 0.9);
          if (t < 0.14) { setL(o, capG, hold(t, 0.02, 0.07, 0.12, 0.16), capP); o.lPose = 'pinch'; }
          else if (t < 0.72) {
            const L = loopPhase(t, 0.16, 0.7, 2);
            setL(o, L.ph < 0.4 ? 'pocket' : pourG, L.ph < 0.4 ? ease(seg(L.ph, 0.05, 0.3)) : ease(seg(L.ph, 0.45, 0.7)), null, L.ph < 0.4 ? null : 'pocket');
            o.lPose = 'grab';
            shown = Math.min(6, (c.empty ? 0 : c.ammo) + Math.round((L.i + seg(L.ph, 0.7, 1)) * 3));
          } else if (t < 0.82) { setL(o, capG, hold(t, 0.72, 0.76, 0.8, 0.84), capP); o.lPose = 'pinch'; shown = 6; }
          else shown = 6;
        }
        if (c.inspect >= 0) { inspectSway(o, c.inspect, 1); if (c.inspect > 0.45 && c.inspect < 0.7) rpm = Math.max(rpm, 0.8); }
        wL.rotation.y = ang; wR.rotation.y = -ang;
        // the column of spheres shifts forward as one leaves (a short roll on the shot)
        const roll = c.fire < 0.15 ? (1 - c.fire / 0.15) * 0.024 : 0;
        for (let i = 0; i < 6; i++) {
          sps[i].visible = i < shown;
          sps[i].position.set(spR[i].x, spR[i].y, spR[i].z + roll);
          sps[i].rotation.x = -c.time * (i < shown ? 0.2 : 0) - roll * 40;
        }
        folP.position.set(fr.x, fr.y, fr.z);
        folP.scale.set(1, 1, 0.4 + (6 - shown) * 0.1);
        capP.rotation.x = -capA * 1.8;
        if (o.leftAmt === 0) setL(o, foreG, 1);
      };
    },
  };
  return {
    kind: 'scrap', trigger, script,
    sight: { kind: 'iron', y: ys, zRear: 0.12, zFront: -0.32, relief: 0.26 },
    grip: V(0, -0.068, 0.112), fore: V(0, -0.086, -0.08), hip: V(0.15, -0.15, -0.4), length: 0.8,
    muzzle: V(0, 0, -0.33), eject: V(0, 0.02, 0),
    handling: { kick: 0.16, rise: 0.35, roll: 0.1, side: 0.08, spring: 270, damp: 22, flash: 0.0 },
  };
}

// ================================================================================ EMISSOR SÔNICO
/**
 * Sonic emitter: a flared exponential horn with a phase plug and a ring of lights at its mouth, a
 * compression driver whose diaphragm pumps out on each pulse, a finned amplifier block on top with a
 * level meter facing the eye, a gain dial, signal leads, a battery pack in the grip well and a padded
 * brace.
 */
export function sonic(k: K): GunOut {
  labFinishes(k);
  k.define('horn', 'sonic:horn', { color: 0x2c2f36, metalness: 0.55, roughness: 0.4, wearColor: 0x9aa0aa, wear: 0.4, grime: 0.45, scratches: 0.4, grain: 0.8, scale: 14 });
  k.define('amp', 'sonic:amp', { color: 0x6a2a8a, metalness: 0.3, roughness: 0.45, wearColor: 0xc0a0d0, wear: 0.45, grime: 0.5, scratches: 0.4, grain: 0.8, scale: 16 });
  const ys = 0.118;
  // ---- driver housing and horn
  k.add('horn', lathe([[0, 0.1], [0.03, 0.1], [0.036, 0.09], [0.038, -0.02], [0.032, -0.05], [0.026, -0.06], [0, -0.06]], 0, 0, 30));
  for (let i = 0; i < 10; i++) k.add('darkCast', hollow(0.042, 0.035, 0.08 - i * 0.01, 0.084 - i * 0.01, 0, 0, 30)); // fins round the magnet
  const hornPts: [number, number][] = [];
  for (let i = 0; i <= 14; i++) { const u = i / 14, z = -0.06 - u * 0.2, r = 0.022 * Math.exp(u * 1.0); hornPts.push([r, z]); }
  const outer: [number, number][] = [...hornPts.map(([r, z]) => [r + 0.003, z] as [number, number]).reverse()];
  k.add('horn', lathe([...hornPts, [hornPts[14][0] + 0.006, hornPts[14][1]], ...outer], 0, 0, 36));
  k.add('horn', new THREE.TorusGeometry(hornPts[14][0] + 0.004, 0.0045, 8, 40).translate(0, 0, hornPts[14][1]));
  const mouthR = hornPts[14][0], mouthZ = hornPts[14][1];
  // phase plug (bullet) and its spider
  k.add('cast', lathe([[0, -0.06], [0.014, -0.065], [0.016, -0.09], [0.01, -0.13], [0, -0.15]], 0, 0, 22));
  for (let i = 0; i < 3; i++) k.add('cast', box(0.002, 0.022, 0.04, 0, 0, 0, 0.0004).rotateZ((i / 3) * Math.PI * 2).translate(0, 0, -0.085).translate(Math.cos((i / 3) * Math.PI * 2 + Math.PI / 2) * 0.0, 0, 0));
  // diaphragm (visible through the throat) — pumps on each pulse
  const dia = k.part('diaphragm', V(0, 0, -0.058));
  k.add('alu', new THREE.SphereGeometry(0.022, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2.6).rotateX(-Math.PI / 2).scale(1, 1, 0.5).translate(0, 0, -0.056), dia);
  k.in(k.root);
  // ring lights round the mouth
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    lamp(k, 'ring' + i, new THREE.SphereGeometry(0.0034, 8, 6).translate(Math.cos(a) * (mouthR + 0.004), Math.sin(a) * (mouthR + 0.004), mouthZ - 0.004), 0xc070ff, 2.75);
  }
  // ---- amplifier block on top with heat sink, meter facing the eye, gain dial
  k.add('amp', box(0.05, 0.036, 0.12, 0, 0.056, 0.03, 0.004));
  for (let i = 0; i < 9; i++) k.add('darkCast', box(0.002, 0.016, 0.1, -0.02 + i * 0.005, 0.082, 0.03, 0.0004));
  for (let i = 0; i < 6; i++) {
    k.add('darkCast', box(0.006, 0.004, 0.002, -0.015 + i * 0.006, 0.05, 0.0905, 0.0004));
    lamp(k, 'vu' + i, box(0.0048, 0.003, 0.0012, -0.015 + i * 0.006, 0.05, 0.0915, 0), i < 4 ? 0x60ff70 : i < 5 ? 0xffd040 : 0xff3030, 2.2);
  }
  const dial = k.part('dial', V(0.027, 0.056, 0.05));
  k.add('darkCast', pin(0.009, 0.008, 0.027, 0.056, 0.05, 18), dial);
  k.mesh(box(0.0008, 0.007, 0.002, 0.0312, 0.06, 0.05, 0), paintMat(0xf0f0f0), dial);
  k.in(k.root);
  for (const s2 of [-1, 1]) tube(k, 'insul', [V(s2 * 0.018, 0.04, -0.02), V(s2 * 0.03, 0.028, -0.04), V(s2 * 0.034, 0.012, -0.04)], 0.0026, 12);
  // ---- receiver below, grip, battery pack, trigger, fore handle, brace
  k.add('horn', body([{ z: 0.16, top: 0.0, bot: -0.04, w: 0.036, n: 3.6 }, { z: 0.06, top: 0.0, bot: -0.046, w: 0.042, n: 3.6 }, { z: -0.05, top: -0.01, bot: -0.04, w: 0.036, n: 3.4 }], { per: 2, cap: 0.2 }));
  k.add('rubber', pistolGrip(0.11, -0.04, 0.1, 0.3, 0.0152, 0.019, 0.003));
  const trigger = k.part('trigger', V(0, -0.044, 0.08));
  k.add('steel', profile([[0.084, -0.044], [0.076, -0.058, 0.004], [0.074, -0.076, 0.004], [0.08, -0.078], [0.088, -0.058, 0.004], [0.092, -0.044]], 0.008, { bevel: 0.001 }), trigger);
  k.in(k.root);
  k.add('horn', profile([[0.056, -0.042], [0.052, -0.084, 0.008], [0.09, -0.092, 0.008], [0.1, -0.086], [0.098, -0.082], [0.064, -0.082, 0.006], [0.064, -0.042]], 0.007, { bevel: 0.0008 }));
  const mag = k.part('mag', V(0, -0.06, 0.0));
  k.add('darkCast', box(0.03, 0.06, 0.05, 0, -0.07, 0.0, 0.004), mag);
  k.add('amp', box(0.032, 0.008, 0.052, 0, -0.1, 0.0, 0.002), mag);
  for (let i = 0; i < 3; i++) k.mesh(box(0.0006, 0.004, 0.01, 0.0156, -0.06, -0.012 + i * 0.012, 0), glowMat(0x5aff7a, 2), mag);
  k.in(k.root);
  k.add('rubber', upright(0.013, 0.06, 0, -0.07, -0.07, 0.15, 16));
  k.add('horn', profile([[0.16, -0.004], [0.3, -0.004], [0.31, -0.1, 0.01], [0.29, -0.11], [0.28, -0.04], [0.16, -0.036]], 0.016, { bevel: 0.002, holes: [[[0.19, -0.012], [0.27, -0.012], [0.27, -0.03], [0.19, -0.028]]] }));
  k.add('rubber', box(0.032, 0.11, 0.014, 0, -0.055, 0.312, 0.005));
  irons(k, 'amp', ys, 0.08, 0.074, -0.02, 0.04);
  const script: ScrapScript = {
    style: 'heavy',
    reloadMarks: SCRAP_MARKS.sonic.reload,
    bind(find) {
      const diaP = find('diaphragm')!, dialP = find('dial')!, magP = find('mag')!;
      const ring = Array.from({ length: 12 }, (_, i) => find('ring' + i)!);
      const vu = [0, 1, 2, 3, 4, 5].map((i) => find('vu' + i)!);
      const dr = rest(diaP).clone(), mr = rest(magP).clone();
      const magG = V(0, -0.1, 0.0), dialG = V(0.034, 0.056, 0.05), foreG = V(0, -0.08, -0.07);
      let lvl = 0, spin = 0;
      return (c: ScrapCtx, o: ScrapPose) => {
        // the diaphragm throws out on the pulse and rings back; lights race round the mouth
        const pulse = c.fire < 0.25 ? Math.exp(-c.fire * 14) * Math.cos(c.fire * 70) : 0;
        diaP.position.set(dr.x, dr.y, dr.z - pulse * 0.01);
        diaP.scale.set(1, 1, 1 + pulse * 0.6);
        const noise = Math.abs(Math.sin(c.time * 13.1) * Math.sin(c.time * 7.7));
        lvl += ((c.fire < 0.2 ? 1 : 0.18 + noise * 0.22) - lvl) * Math.min(1, c.dt * 18);
        settle(o, magP, mr);
        let charged = c.ammo > 0 ? 1 : 0;
        if (c.reload >= 0) {
          const t = c.reload;
          charged = 0;
          present(o, t, 0.0, 0.03, -0.04, 0.25, -0.2, 0.3);
          if (t < 0.4) {
            setL(o, magG, ease(seg(t, 0.04, 0.12)), magP); o.lPose = 'grab';
            if (t > 0.12) { o.held = magP; magP.position.copy(mr).add(TV.set(0, -ease(seg(t, 0.12, 0.2)) * 0.05, 0)); }
            if (t > 0.22) { setL(o, 'pocket', ease(seg(t, 0.24, 0.36)), null); o.held = magP; magP.visible = t < 0.34; }
          } else if (t < 0.7) {
            setL(o, magG, ease(seg(t, 0.42, 0.54)), magP, 'pocket'); o.lPose = 'grab';
            o.held = t < 0.56 ? magP : null;
            magP.visible = t > 0.42;
            if (t >= 0.56) magP.position.copy(mr).add(TV.set(0, -(1 - ease(seg(t, 0.56, 0.62))) * 0.05, 0));
            o.p[1] += bell(t, 0.6, 0.66) * 0.008;
          } else {
            // gain wound up: the amp hums back to life
            setL(o, dialG, hold(t, 0.7, 0.75, 0.9, 0.95), dialP); o.lPose = 'pinch';
            if (t > 0.75 && t < 0.9) spin += c.dt * 6;
            charged = ease(seg(t, 0.8, 0.95));
            lvl = charged * (0.4 + noise * 0.4);
          }
        } else magP.visible = true;
        if (c.inspect >= 0) { inspectSway(o, c.inspect, 1.1); if (c.inspect > 0.5 && c.inspect < 0.6) { diaP.scale.z = 1 + bell(c.inspect, 0.5, 0.6) * 0.4; lvl = 0.7; } }
        for (let i = 0; i < 6; i++) vu[i].visible = charged > 0 && lvl * 6 > i;
        const race = c.fire < 0.3 ? (c.fire / 0.3) * 12 : -1;
        for (let i = 0; i < 12; i++) ring[i].visible = charged > 0 && (race >= 0 ? Math.abs(i - race) < 3 || c.fire < 0.06 : i % 3 === Math.floor(c.time * 2) % 3);
        dialP.rotation.x = -spin;
        if (o.leftAmt === 0) setL(o, foreG, 1);
      };
    },
  };
  return {
    kind: 'scrap', trigger, script,
    sight: { kind: 'iron', y: ys, zRear: 0.08, zFront: -0.02, relief: 0.3 },
    grip: V(0, -0.074, 0.122), fore: V(0, -0.08, -0.07), hip: V(0.15, -0.16, -0.4), length: 0.68,
    muzzle: V(0, 0, mouthZ), eject: V(0, 0.02, 0),
    handling: { kick: 0.42, rise: 0.4, roll: 0.06, side: 0.06, spring: 200, damp: 19, flash: 0.0 },
  };
}

// ================================================================================ LANÇA-SERRAS
/**
 * Saw launcher: a launch deck where the next toothed blade sits flat on its spindle and spins up,
 * belt-driven from an electric motor on the right flank (finned, with its own cooling fan), a slotted
 * blade cartridge standing behind the deck, a curved guard over the blade, a kicker arm that throws it,
 * heavy two-hand grips.
 */
export function sawlauncher(k: K): GunOut {
  labFinishes(k);
  k.define('saw', 'saw:blade', { color: 0xb8bcc0, metalness: 0.95, roughness: 0.28, wearColor: 0xe0e2e4, wear: 0.2, grime: 0.3, scratches: 0.7, grain: 0.6, scale: 24 });
  k.define('orangeHi', 'saw:body', { color: 0xd86a14, metalness: 0.15, roughness: 0.5, wearColor: 0x5a3a24, wear: 0.55, grime: 0.6, scratches: 0.45, grain: 1, scale: 16 });
  const ys = 0.11, DY = 0.018, DZ = -0.2, BR = 0.05, CZ = -0.08;
  // toothed disc
  const blade = (y: number, z: number, into?: THREE.Object3D, x = 0) => {
    const s = new THREE.Shape();
    const n = 24;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 0.65) / n) * Math.PI * 2, a2 = ((i + 1) / n) * Math.PI * 2;
      const p0: [number, number] = [Math.cos(a0) * BR * 0.9, Math.sin(a0) * BR * 0.9];
      if (i === 0) s.moveTo(p0[0], p0[1]); else s.lineTo(p0[0], p0[1]);
      s.lineTo(Math.cos(a1) * BR, Math.sin(a1) * BR);
      s.lineTo(Math.cos(a2) * BR * 0.9, Math.sin(a2) * BR * 0.9);
    }
    const h = new THREE.Path(); h.absarc(0, 0, 0.008, 0, Math.PI * 2, false); s.holes.push(h);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.4; const p = new THREE.Path(); p.absarc(Math.cos(a) * BR * 0.55, Math.sin(a) * BR * 0.55, 0.004, 0, Math.PI * 2, false); s.holes.push(p); } // expansion holes
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.002, bevelEnabled: false, curveSegments: 6 }).rotateX(Math.PI / 2).translate(x, y + 0.001, z);
    k.add('saw', g, into);
  };
  // ---- receiver and deck
  k.add('orangeHi', body([
    { z: 0.15, top: 0.0, bot: -0.04, w: 0.044, n: 3.6 }, { z: 0.13, top: 0.004, bot: -0.046, w: 0.05, n: 3.8 },
    { z: -0.14, top: 0.004, bot: -0.046, w: 0.05, n: 3.8 }, { z: -0.16, top: 0.0, bot: -0.04, w: 0.044, n: 3.6 },
  ], { per: 2, cap: 0.18 }));
  k.add('darkCast', box(0.12, 0.008, 0.14, 0, 0.008, DZ + 0.01, 0.003)); // deck plate
  for (let i = 0; i < 5; i++) k.mesh(box(0.08 - i * 0.008, 0.0006, 0.003, 0, 0.0122, DZ - 0.04 + i * 0.02, 0), darkMat()); // tread grooves
  k.add('steel', rod(0.007, 0.0, 0.014, 0.0, 0, 14).rotateX(-Math.PI / 2).translate(0, 0.012, DZ)); // spindle boss
  // guard (an arc of plate over the back half of the blade)
  k.add('darkCast', new THREE.CylinderGeometry(BR + 0.008, BR + 0.008, 0.028, 30, 1, true, Math.PI * 0.15, Math.PI * 0.7).translate(0, DY + 0.006, DZ));
  k.add('darkCast', new THREE.RingGeometry(BR * 0.4, BR + 0.008, 30, 1, Math.PI * 0.15, Math.PI * 0.7).rotateX(-Math.PI / 2).translate(0, DY + 0.02, DZ).rotateY(0));
  // the live blade on its spindle
  const live = k.part('blade', V(0, DY, DZ));
  blade(DY, DZ, live);
  k.add('steel', lathe([[0, 0], [0.012, 0], [0.012, 0.006], [0, 0.006]], 0, 0, 16).rotateX(-Math.PI / 2).translate(0, DY + 0.003, DZ), live);
  hexNut(k, 'steel', 0, DY + 0.01, DZ, 0.006, 0.004, 'y');
  k.in(k.root);
  // kicker arm
  const kicker = k.part('kicker', V(0, DY + 0.004, DZ + BR + 0.012));
  k.add('steel', box(0.03, 0.006, 0.012, 0, DY + 0.004, DZ + BR + 0.012, 0.001), kicker);
  k.in(k.root);
  // ---- blade cartridge behind the deck (stack seen through its slots)
  const cart = k.part('cart', V(0, DY + 0.03, CZ));
  k.add('darkCast', box(0.11, 0.07, 0.012, 0, DY + 0.034, CZ + 0.006, 0.003), cart);
  k.add('darkCast', box(0.11, 0.006, 0.1, 0, DY + 0.07, CZ - 0.04, 0.002), cart);
  for (const s2 of [-1, 1]) k.add('darkCast', box(0.006, 0.07, 0.1, s2 * 0.054, DY + 0.034, CZ - 0.04, 0.002), cart);
  const stack: THREE.Object3D[] = [];
  for (let i = 0; i < 5; i++) {
    const s = k.part('disc' + i, V(0, DY + 0.016 + i * 0.01, CZ - 0.045), cart);
    blade(DY + 0.016 + i * 0.01, CZ - 0.045, s);
    k.in(cart);
    stack.push(s);
  }
  for (const s2 of [-1, 1]) for (let i = 0; i < 4; i++) k.mesh(box(0.0006, 0.004, 0.06, s2 * 0.0574, DY + 0.02 + i * 0.012, CZ - 0.045, 0), darkMat(), cart);
  k.add('hazard', box(0.03, 0.01, 0.012, 0, DY + 0.08, CZ + 0.004, 0.002), cart); // pull handle
  k.in(k.root);
  // ---- motor (right), fan, belt to the spindle
  k.add('orangeHi', rod(0.024, 0.1, -0.02, 0.0, 0.05, 22));
  for (let i = 0; i < 8; i++) k.add('darkCast', hollow(0.027, 0.023, 0.08 - i * 0.012, 0.084 - i * 0.012, 0.0, 0.05, 22));
  const fan = k.part('fan', V(0.05, 0, 0.104));
  for (let i = 0; i < 5; i++) k.add('darkCast', box(0.004, 0.018, 0.002, 0, 0.009, 0, 0.0004).rotateZ((i / 5) * Math.PI * 2).translate(0.05, 0, 0.104), fan);
  k.in(k.root);
  k.add('darkCast', hollow(0.025, 0.023, 0.1, 0.11, 0, 0.05, 22));
  for (let i = 0; i < 6; i++) k.add('steel', box(0.0012, 0.05, 0.0012, 0, 0, 0, 0).rotateZ((i / 6) * Math.PI).translate(0.05, 0, 0.111));
  const pulley = k.part('pulley', V(0.05, 0, -0.03));
  k.add('steel', rod(0.012, -0.022, -0.036, 0, 0.05, 16), pulley);
  k.add('darkCast', box(0.002, 0.024, 0.016, 0.05, 0, -0.029, 0), pulley);
  k.in(k.root);
  k.add('hose', new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0.05, 0.013, -0.03), V(0.03, 0.016, -0.12), V(0.008, DY - 0.006, DZ + 0.006), V(0.0, DY - 0.006, DZ - 0.006), V(0.03, 0.004, -0.12), V(0.05, -0.013, -0.03)], true), 40, 0.0022, 5, true));
  // ---- grips, trigger, top handle, stock
  k.add('rubber', pistolGrip(0.1, -0.04, 0.1, 0.3, 0.0152, 0.019, 0.003));
  const trigger = k.part('trigger', V(0, -0.044, 0.07));
  k.add('insul', profile([[0.074, -0.044], [0.066, -0.058, 0.004], [0.064, -0.076, 0.004], [0.07, -0.078], [0.078, -0.058, 0.004], [0.082, -0.044]], 0.009, { bevel: 0.001 }), trigger);
  k.in(k.root);
  k.add('orangeHi', profile([[0.046, -0.042], [0.042, -0.084, 0.008], [0.08, -0.092, 0.008], [0.09, -0.086], [0.088, -0.082], [0.054, -0.082, 0.006], [0.054, -0.042]], 0.007, { bevel: 0.0008 }));
  k.add('darkCast', box(0.02, 0.014, 0.04, 0, -0.05, -0.1, 0.003));
  k.add('rubber', upright(0.0145, 0.07, 0, -0.09, -0.1, 0.12, 16));
  k.add('darkCast', profile([[0.14, -0.004], [0.32, -0.006], [0.33, -0.1, 0.01], [0.31, -0.11], [0.3, -0.05], [0.14, -0.036]], 0.02, { bevel: 0.002, holes: [[[0.18, -0.012], [0.29, -0.014], [0.29, -0.034], [0.18, -0.03]]] }));
  k.add('rubber', box(0.034, 0.11, 0.014, 0, -0.056, 0.336, 0.005));
  // sights on the cartridge housing rails
  irons(k, 'darkCast', ys, 0.12, 0.004, -0.11, DY + 0.074);
  const script: ScrapScript = {
    style: 'long',
    reloadMarks: SCRAP_MARKS.sawlauncher.reload,
    bind(find) {
      const liveP = find('blade')!, kickP = find('kicker')!, cartP = find('cart')!, fanP = find('fan')!, pulP = find('pulley')!;
      const discs = [0, 1, 2, 3, 4].map((i) => find('disc' + i)!);
      const cr = rest(cartP).clone(), kr = rest(kickP).clone();
      const cartG = V(0, DY + 0.09, CZ + 0.004), foreG = V(0, -0.1, -0.1);
      let ang = 0, rev = 0.3;
      return (c: ScrapCtx, o: ScrapPose) => {
        // the motor idles, revs while the trigger is held, and a fresh blade drops on the deck after a throw
        const want = c.held ? 1 : c.ammo > 0 ? 0.35 : 0;
        rev += (want - rev) * Math.min(1, c.dt * (want > rev ? 5 : 1.2));
        ang += rev * c.dt * 70;
        if (rev > 0.5) { o.p[1] += shake(c.time, 95) * 0.0005 * rev; o.r[1] += shake(c.time, 57) * 0.002 * rev; }
        const thrown = c.fire < 0.14;
        let shown = Math.max(0, c.ammo - 1);
        let liveOn = c.ammo > 0 && !(thrown && c.fire < 0.08);
        let drop = thrown ? (1 - ease(seg(c.fire, 0.06, 0.14))) * 0.02 : 0;
        settle(o, cartP, cr);
        cartP.visible = true;
        if (c.reload >= 0) {
          const t = c.reload;
          present(o, t, 0.02, -0.03, -0.02, -0.28, -0.22, 0.3);
          rev = Math.min(rev, t < 0.85 ? 0.1 : rev);
          if (t < 0.4) {
            setL(o, cartG, ease(seg(t, 0.04, 0.12)), cartP); o.lPose = 'grab';
            if (t > 0.12) { o.held = cartP; cartP.position.copy(cr).add(TV.set(0, ease(seg(t, 0.12, 0.2)) * 0.06, 0)); }
            if (t > 0.22) { setL(o, 'pocket', ease(seg(t, 0.24, 0.36)), null); o.held = cartP; cartP.visible = t < 0.34; }
          } else if (t < 0.72) {
            setL(o, cartG, ease(seg(t, 0.42, 0.54)), cartP, 'pocket'); o.lPose = 'grab';
            o.held = t < 0.56 ? cartP : null;
            cartP.visible = t > 0.42;
            shown = 5;
            if (t >= 0.56) cartP.position.copy(cr).add(TV.set(0, (1 - ease(seg(t, 0.56, 0.64))) * 0.06, 0));
            o.p[1] -= bell(t, 0.62, 0.68) * 0.008;
          } else {
            shown = 5;
            if (c.empty) { liveOn = t > 0.8; drop = t > 0.8 ? (1 - ease(seg(t, 0.8, 0.86))) * 0.02 : 0; if (t > 0.8) shown = 4; }
            if (t > 0.85) rev = Math.max(rev, ease(seg(t, 0.85, 0.95)));
          }
          if (t < 0.72) liveOn = c.ammo > 0;
        }
        if (c.inspect >= 0) { inspectSway(o, c.inspect, 1.1); if (c.inspect > 0.5 && c.inspect < 0.72) rev = Math.max(rev, 1); }
        liveP.visible = liveOn;
        liveP.rotation.y = -ang;
        liveP.position.y = DY + drop;
        for (let i = 0; i < 5; i++) discs[i].visible = i < Math.min(5, shown);
        kickP.position.set(kr.x, kr.y, kr.z - (thrown ? bell(c.fire, 0, 0.1) * 0.03 : 0));
        fanP.rotation.z = ang * 1.3;
        pulP.rotation.z = ang * 2.2;
        if (o.leftAmt === 0) setL(o, foreG, 1);
      };
    },
  };
  return {
    kind: 'scrap', trigger, script,
    sight: { kind: 'iron', y: ys, zRear: 0.12, zFront: -0.11, relief: 0.26 },
    grip: V(0, -0.076, 0.112), fore: V(0, -0.1, -0.1), hip: V(0.15, -0.16, -0.4), length: 0.78,
    muzzle: V(0, DY, DZ - BR), eject: V(0, DY + 0.04, CZ),
    handling: { kick: 0.24, rise: 0.36, roll: 0.1, side: 0.08, spring: 240, damp: 21, flash: 0.0 },
  };
}
