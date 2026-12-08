/**
 * Converts Mixamo dance animations (FBX) into compact clips for the game's own skeleton.
 *
 *   npx tsx scripts/convert-dances.mts [folder with the .fbx files]   (default: dances-src/)
 *
 * The FBX files are not part of the repository (they carry Mixamo's sample character); only the converted
 * clips in src/client/assets/dances/*.bin are. Each FBX is matched to a dance of DANCES (src/shared/dances.ts)
 * by its file name.
 *
 * Retargeting. The game's humanoid (render/rig.ts) has 16 joints whose rest rotation is identity: arms and legs
 * hang straight down, spine and neck point up, the body faces +Z with its left side on +X. Mixamo rigs face +Z
 * too, in a T-pose. For every joint we take the world rotation of the matching Mixamo bone relative to its rest
 * (delta = world(t) x world(rest)^-1) and apply it on top of an alignment A that turns our rest segment into the
 * Mixamo rest segment (arms: hanging -> horizontal). Each of our limb segments then points exactly where the
 * Mixamo segment points, whatever the proportions. Local joint rotations follow from the world ones.
 * The hips offset is stored in leg lengths, so short and tall bodies (survivors, zombies, the brute) all fit.
 *
 * Binary layout (little-endian Int16): [version, frames, fps, joints], then per frame
 * hips offset x, y, z (1/10000 leg length) and one quaternion per joint (x, y, z, w scaled by 32767).
 */
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { DANCES, DANCE_JOINTS, DANCE_FPS } from '../src/shared/dances';

const SRC = process.argv[2] ?? 'dances-src';
const OUT = 'src/client/assets/dances';

/** Mixamo bone driving each joint, the bone its segment points to, and whether the segment needs aligning. */
const MAP: Record<(typeof DANCE_JOINTS)[number], { bone: string; tip?: string; aim?: [string, string] }> = {
  hips: { bone: 'Hips' },
  // one torso joint for Mixamo's three spine bones: the chest's turn, aimed along the whole spine
  spine: { bone: 'Spine2', aim: ['Spine', 'Neck'] },
  neck: { bone: 'Head', aim: ['Neck', 'HeadTop_End'] },
  shoulderL: { bone: 'LeftArm', tip: 'LeftForeArm' },
  elbowL: { bone: 'LeftForeArm', tip: 'LeftHand' },
  wristL: { bone: 'LeftHand', tip: 'LeftHandMiddle1' },
  shoulderR: { bone: 'RightArm', tip: 'RightForeArm' },
  elbowR: { bone: 'RightForeArm', tip: 'RightHand' },
  wristR: { bone: 'RightHand', tip: 'RightHandMiddle1' },
  thighL: { bone: 'LeftUpLeg', tip: 'LeftLeg' },
  kneeL: { bone: 'LeftLeg', tip: 'LeftFoot' },
  ankleL: { bone: 'LeftFoot' },
  thighR: { bone: 'RightUpLeg', tip: 'RightLeg' },
  kneeR: { bone: 'RightLeg', tip: 'RightFoot' },
  ankleR: { bone: 'RightFoot' },
};
const PARENT: Record<string, string | null> = {
  hips: null, spine: 'hips', neck: 'spine',
  shoulderL: 'spine', elbowL: 'shoulderL', wristL: 'elbowL', shoulderR: 'spine', elbowR: 'shoulderR', wristR: 'elbowR',
  thighL: 'hips', kneeL: 'thighL', ankleL: 'kneeL', thighR: 'hips', kneeR: 'thighR', ankleR: 'kneeR',
};
/** rest direction of our segments (arms and legs hang down) */
const DOWN = new THREE.Vector3(0, -1, 0);

interface Frame { pos: THREE.Vector3; q: THREE.Quaternion[] }

function convert(file: string) {
  const buf = readFileSync(file);
  const obj = new FBXLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer, '');
  const clip = obj.animations.find((c) => c.tracks.length > 0);
  if (!clip) throw new Error(`${file}: no animation`);
  const bone = (n: string) => {
    const b = obj.getObjectByName('mixamorig' + n) ?? obj.getObjectByName('mixamorig:' + n);
    if (!b) throw new Error(`${file}: bone ${n} missing`);
    return b;
  };
  // rest pose (the skeleton as loaded, before the clip plays)
  obj.updateMatrixWorld(true);
  const restQ = new Map<string, THREE.Quaternion>();
  const restAim = new Map<string, THREE.Vector3>();
  const aimDir = (m: { aim?: [string, string] }) => bone(m.aim![1]).getWorldPosition(new THREE.Vector3()).sub(bone(m.aim![0]).getWorldPosition(new THREE.Vector3())).normalize();
  const align = new Map<string, THREE.Quaternion>();
  for (const j of DANCE_JOINTS) {
    const m = MAP[j];
    restQ.set(j, bone(m.bone).getWorldQuaternion(new THREE.Quaternion()));
    if (m.aim) restAim.set(j, aimDir(m));
    if (m.tip) {
      const dir = bone(m.tip).getWorldPosition(new THREE.Vector3()).sub(bone(m.bone).getWorldPosition(new THREE.Vector3())).normalize();
      align.set(j, new THREE.Quaternion().setFromUnitVectors(DOWN, dir));
    } else align.set(j, new THREE.Quaternion());
  }
  const hipsRest = bone('Hips').getWorldPosition(new THREE.Vector3());
  const footY = Math.min(bone('LeftToeBase').getWorldPosition(new THREE.Vector3()).y, bone('LeftFoot').getWorldPosition(new THREE.Vector3()).y);
  const leg = hipsRest.y - footY;

  const mixer = new THREE.AnimationMixer(obj);
  // play once and hold the end: a looping action wraps setTime(duration) back to the first frame
  const action = mixer.clipAction(clip);
  action.setLoop(THREE.LoopOnce, 1);
  action.clampWhenFinished = true;
  action.play();
  const n = Math.max(2, Math.round(clip.duration * DANCE_FPS) + 1);
  const frames: Frame[] = [];
  const world = new Map<string, THREE.Quaternion>();
  for (let f = 0; f < n; f++) {
    mixer.setTime(Math.min(clip.duration, f / DANCE_FPS));
    obj.updateMatrixWorld(true);
    world.clear();
    for (const j of DANCE_JOINTS) {
      const cur = bone(MAP[j].bone).getWorldQuaternion(new THREE.Quaternion());
      const delta = cur.multiply(restQ.get(j)!.clone().invert());
      const m = MAP[j];
      if (m.aim) {
        // swing the turned rest direction onto the real one, keeping the turn around it
        const turned = restAim.get(j)!.clone().applyQuaternion(delta);
        delta.premultiply(new THREE.Quaternion().setFromUnitVectors(turned, aimDir(m)));
      }
      world.set(j, delta.multiply(align.get(j)!));
    }
    const q = DANCE_JOINTS.map((j) => {
      const p = PARENT[j];
      return p ? world.get(p)!.clone().invert().multiply(world.get(j)!) : world.get(j)!.clone();
    });
    const pos = bone('Hips').getWorldPosition(new THREE.Vector3()).sub(hipsRest).divideScalar(leg);
    frames.push({ pos, q });
  }
  return { frames, leg, duration: clip.duration };
}

/** Turn of a rotation around the vertical axis (swing-twist decomposition), in radians. */
function twistY(q: THREE.Quaternion): number {
  const t = new THREE.Quaternion(0, q.y, 0, q.w);
  if (t.lengthSq() < 1e-9) return 0;
  t.normalize();
  return 2 * Math.atan2(t.y, t.w);
}

/**
 * Makes the clip loop in place: removes the turn and the travel accumulated over the clip (spread evenly, so
 * the dancer keeps facing and standing where the player is), then blends the last frames into the first.
 */
function loopInPlace(frames: Frame[]) {
  const n = frames.length;
  const a = frames[0], b = frames[n - 1];
  // turning: hips (root) rotation and position are turned back around the vertical through the first frame
  let turn = twistY(b.q[0].clone().multiply(a.q[0].clone().invert()));
  if (turn > Math.PI) turn -= Math.PI * 2;
  if (turn < -Math.PI) turn += Math.PI * 2;
  if (Math.abs(turn) > 0.05) {
    const up = new THREE.Vector3(0, 1, 0), r = new THREE.Quaternion();
    for (let i = 0; i < n; i++) {
      r.setFromAxisAngle(up, -turn * i / (n - 1));
      const f = frames[i];
      f.q[0].premultiply(r);
      const off = new THREE.Vector3(f.pos.x - a.pos.x, 0, f.pos.z - a.pos.z).applyQuaternion(r);
      f.pos.x = a.pos.x + off.x; f.pos.z = a.pos.z + off.z;
    }
  }
  const drift = new THREE.Vector3(b.pos.x - a.pos.x, 0, b.pos.z - a.pos.z);
  if (drift.length() > 0.02) for (let i = 0; i < n; i++) frames[i].pos.addScaledVector(drift, -i / (n - 1));
  // the last frame closing the loop duplicates the first one: drop it if it does
  const same = (x: Frame, y: Frame) => x.pos.distanceTo(y.pos) < 0.01 && x.q.every((q, k) => Math.abs(q.dot(y.q[k])) > 0.9995);
  if (same(frames[0], frames[n - 1])) frames.pop();
  else {
    // the further apart the two ends, the longer the blend (up to half a second)
    let gap = 0;
    frames[0].q.forEach((q, k) => { gap = Math.max(gap, 2 * Math.acos(Math.min(1, Math.abs(q.dot(frames[n - 1].q[k]))))); });
    const K = Math.min(Math.floor(frames.length / 4), gap > 1 ? 15 : 9);
    const m = frames.length;
    // the gap at the seam (what turns the last frame into the first), worked in gradually over the last K
    // frames; one fixed correction keeps every joint on the same path, so nothing flips half-way round
    const last = frames[m - 1], first = frames[0];
    const dPos = first.pos.clone().sub(last.pos);
    const dQ = last.q.map((q, j) => {
      const d = first.q[j].clone().multiply(q.clone().invert());
      return d.w < 0 ? d.set(-d.x, -d.y, -d.z, -d.w) : d;
    });
    const id = new THREE.Quaternion();
    for (let k = 0; k < K; k++) {
      const i = m - K + k, w0 = (k + 1) / (K + 1), w = w0 * w0 * (3 - 2 * w0);
      const f = frames[i];
      f.pos.addScaledVector(dPos, w);
      f.q.forEach((q, j) => q.premultiply(id.clone().slerp(dQ[j], w)));
    }
  }
  // the dance stays centred on the spot the player stands on
  const c = new THREE.Vector3();
  for (const f of frames) c.add(f.pos);
  c.divideScalar(frames.length);
  for (const f of frames) { f.pos.x -= c.x; f.pos.z -= c.z; }
}

function encode(frames: Frame[]): Buffer {
  const J = DANCE_JOINTS.length;
  const data = new Int16Array(4 + frames.length * (3 + J * 4));
  data.set([1, frames.length, DANCE_FPS, J]);
  let o = 4;
  const prev: THREE.Quaternion[] = [];
  for (const f of frames) {
    for (const v of [f.pos.x, f.pos.y, f.pos.z]) data[o++] = Math.max(-32767, Math.min(32767, Math.round(v * 10000)));
    f.q.forEach((q0, j) => {
      const q = q0.clone().normalize();
      // keep consecutive quaternions in the same hemisphere so playback can interpolate them
      if (prev[j] && prev[j].dot(q) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
      prev[j] = q;
      for (const v of [q.x, q.y, q.z, q.w]) data[o++] = Math.round(v * 32767);
    });
  }
  return Buffer.from(data.buffer);
}

mkdirSync(OUT, { recursive: true });
const files = readdirSync(SRC).filter((f) => f.toLowerCase().endsWith('.fbx'));
for (const d of DANCES) {
  const f = files.find((x) => x.toLowerCase().replace(/[^a-z0-9]/g, '').includes(d.source.toLowerCase().replace(/[^a-z0-9]/g, '')));
  if (!f) { console.warn(`! ${d.id}: no FBX matching "${d.source}" in ${SRC}`); continue; }
  const { frames, duration } = convert(join(SRC, f));
  loopInPlace(frames);
  const bin = encode(frames);
  writeFileSync(join(OUT, d.id + '.bin'), bin);
  console.log(`${d.id.padEnd(10)} ${basename(f)}  ${duration.toFixed(2)} s  ${frames.length} quadros  ${(bin.length / 1024).toFixed(0)} KB`);
}
