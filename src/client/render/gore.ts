import * as THREE from 'three';
import type { World } from '../../shared/world';
import type { Effects } from './effects';
import type { Materials } from './materials';
import type { PartLayout } from './rig';

/**
 * Persistent gore attached to animated bodies:
 * - BoneDecals: wounds that follow the skeleton (one instanced draw call for every wound in the level)
 * - stumps / exposed flesh: real geometry added to joints
 * - LimbPieces: severed limbs as independent rigid bodies that tumble, hit the floor and walls, and fade away
 */

export const W_HOLE = 0, W_WOUND = 1, W_GASH = 2, W_SOAK = 3;

interface DecalEntry {
  obj: THREE.Object3D;
  local: THREE.Matrix4;
  variant: number;
  owner: number;
  slot: number;
}

const tmpM = new THREE.Matrix4();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

export class BoneDecals {
  readonly mesh: THREE.InstancedMesh;
  private entries: (DecalEntry | null)[];
  private byOwner = new Map<number, DecalEntry[]>();
  private next = 0;
  private uvOff: THREE.InstancedBufferAttribute;

  constructor(mat: THREE.Material, private max = 700) {
    const geo = new THREE.PlaneGeometry(1, 1);
    this.uvOff = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2);
    geo.setAttribute('aUvOff', this.uvOff);
    const m = mat as THREE.MeshStandardMaterial;
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 aUvOff;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv = uv * 0.5 + aUvOff;\n#endif');
    };
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    this.mesh.castShadow = false;
    this.entries = new Array(max).fill(null);
    for (let i = 0; i < max; i++) this.mesh.setMatrixAt(i, ZERO);
  }

  /** Sticks a wound to `obj` at a local position / normal. */
  add(owner: number, obj: THREE.Object3D, pos: THREE.Vector3, normal: THREE.Vector3, size: number, variant: number, spin = Math.random() * Math.PI * 2) {
    const slot = this.next;
    this.next = (this.next + 1) % this.max;
    const old = this.entries[slot];
    if (old) this.detach(old);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
    q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), spin));
    const local = new THREE.Matrix4().compose(pos.clone().addScaledVector(normal, 0.004), q, new THREE.Vector3(size, size, size));
    const e: DecalEntry = { obj, local, variant, owner, slot };
    this.entries[slot] = e;
    let l = this.byOwner.get(owner);
    if (!l) this.byOwner.set(owner, (l = []));
    l.push(e);
    this.uvOff.setXY(slot, (variant % 2) * 0.5, (1 - Math.floor(variant / 2)) * 0.5);
    this.uvOff.needsUpdate = true;
    // keep at most ~26 marks per body
    if (l.length > 26) this.remove(l[0]);
    return e;
  }

  private detach(e: DecalEntry) {
    const l = this.byOwner.get(e.owner);
    if (l) {
      const i = l.indexOf(e);
      if (i >= 0) l.splice(i, 1);
      if (!l.length) this.byOwner.delete(e.owner);
    }
  }

  private remove(e: DecalEntry) {
    this.detach(e);
    if (this.entries[e.slot] === e) {
      this.entries[e.slot] = null;
      this.mesh.setMatrixAt(e.slot, ZERO);
    }
  }

  removeOwner(owner: number) {
    const l = this.byOwner.get(owner);
    if (!l) return;
    for (const e of [...l]) this.remove(e);
    this.byOwner.delete(owner);
  }

  /** Re-targets marks that sit on a subtree that got cloned (severed limb keeps its wounds). */
  transfer(owner: number, map: Map<THREE.Object3D, THREE.Object3D>, newOwner: number) {
    const l = this.byOwner.get(owner);
    if (!l) return;
    for (const e of [...l]) {
      const to = map.get(e.obj);
      if (!to) continue;
      this.add(newOwner, to, new THREE.Vector3().setFromMatrixPosition(e.local), new THREE.Vector3(0, 0, 1).transformDirection(e.local), new THREE.Vector3().setFromMatrixScale(e.local).x, e.variant);
    }
  }

  count(owner: number) { return this.byOwner.get(owner)?.length ?? 0; }

  /** Must run after the bodies' world matrices are current. */
  update() {
    for (let i = 0; i < this.max; i++) {
      const e = this.entries[i];
      if (!e) continue;
      this.mesh.setMatrixAt(i, tmpM.multiplyMatrices(e.obj.matrixWorld, e.local));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ------------------------------------------------------------------ wound placement

const inv = new THREE.Matrix4();
/**
 * Projects a world-space impact onto the surface box of a body part (the authoritative hit point comes from
 * the server's capsules, the visible pose comes from local animation, so we snap to the nearest visible surface
 * facing the shot). Returns local entry (and exit) points with normals.
 */
export function projectWound(obj: THREE.Object3D, lay: PartLayout, wx: number, wy: number, wz: number, dx: number, dy: number, dz: number) {
  obj.updateWorldMatrix(true, false);
  inv.copy(obj.matrixWorld).invert();
  const p = new THREE.Vector3(wx, wy, wz).applyMatrix4(inv);
  const d = new THREE.Vector3(dx, dy, dz).transformDirection(inv);
  const c = lay.center, h = lay.half;
  const rel = [p.x - c[0], p.y - c[1], p.z - c[2]];
  const dir = [d.x, d.y, d.z];
  // entry face: the axis the shot travels along most (relative to the box proportions), facing the shooter
  let ax = 0, best = -1;
  for (let k = 0; k < 3; k++) {
    const score = Math.abs(dir[k]) / Math.max(0.05, h[k]) * h[(k + 1) % 3] * h[(k + 2) % 3];
    if (score > best) { best = score; ax = k; }
  }
  const sgn = dir[ax] > 0 ? -1 : 1;
  const inset = (k: number) => Math.max(-h[k] * 0.8, Math.min(h[k] * 0.8, rel[k]));
  const entry = [inset(0), inset(1), inset(2)];
  entry[ax] = sgn * h[ax];
  const exit = entry.slice();
  // the exit follows the shot through the part
  const t = (2 * h[ax]) / Math.max(0.2, Math.abs(dir[ax]));
  for (let k = 0; k < 3; k++) if (k !== ax) exit[k] = Math.max(-h[k] * 0.85, Math.min(h[k] * 0.85, entry[k] + dir[k] * t));
  exit[ax] = -sgn * h[ax];
  const n = new THREE.Vector3(); n.setComponent(ax, sgn);
  const toV = (a: number[]) => new THREE.Vector3(a[0] + c[0], a[1] + c[1], a[2] + c[2]);
  return { pos: toV(entry), normal: n, exitPos: toV(exit), exitNormal: n.clone().negate(), maxSize: Math.min(h[(ax + 1) % 3], h[(ax + 2) % 3]) * 2 };
}

// ------------------------------------------------------------------ stumps / exposed flesh

export class GoreMeshes {
  private stumpGeo = new THREE.CylinderGeometry(1, 0.85, 1, 10, 1);
  private capGeo = new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  private boneGeo = new THREE.CylinderGeometry(0.22, 0.3, 1, 7);
  private chunkGeo = new THREE.DodecahedronGeometry(1, 0);
  readonly flesh: THREE.MeshStandardMaterial;
  readonly bone: THREE.MeshStandardMaterial;
  constructor(M: Materials) {
    this.flesh = M.flesh;
    this.bone = M.bone;
  }

  /** Torn stump: ragged flesh cap with a bone sticking out. `down` = the limb hung below the attachment. */
  stump(parent: THREE.Object3D, pos: [number, number, number], r: number, down: boolean) {
    const g = new THREE.Group();
    g.position.set(pos[0], pos[1], pos[2]);
    g.userData.gore = true;
    g.userData.down = down;
    if (!down) g.rotation.z = pos[0] > 0 ? -Math.PI / 2 : Math.PI / 2; // shoulder stumps face sideways (outwards)
    const flip = down ? -1 : 1;
    const ring = new THREE.Mesh(this.stumpGeo, this.flesh);
    ring.scale.set(r * 1.05, r * 0.5, r * 1.05);
    ring.position.y = flip * r * 0.15;
    const cap = new THREE.Mesh(this.capGeo, this.flesh);
    cap.scale.set(r * 0.95, r * 0.55, r * 0.95);
    cap.position.y = flip * r * 0.35;
    if (down) cap.rotation.x = Math.PI;
    const bone = new THREE.Mesh(this.boneGeo, this.bone);
    bone.scale.set(r * 0.9, r * 1.3, r * 0.9);
    bone.position.set(r * 0.12, flip * r * 0.85, -r * 0.05);
    bone.rotation.z = 0.15;
    for (const m of [ring, cap, bone]) { m.castShadow = true; g.add(m); }
    // a few hanging shreds
    for (let k = 0; k < 3; k++) {
      const c = new THREE.Mesh(this.chunkGeo, this.flesh);
      const a = (k / 3) * Math.PI * 2 + Math.random();
      c.scale.set(r * 0.28, r * 0.5, r * 0.2);
      c.position.set(Math.cos(a) * r * 0.8, flip * r * (0.4 + Math.random() * 0.3), Math.sin(a) * r * 0.8);
      c.rotation.set(Math.random(), Math.random(), Math.random());
      g.add(c);
    }
    parent.add(g);
    return g;
  }

  /** Mangled flesh bulging out of a severe wound (deformation of the part). */
  chunk(parent: THREE.Object3D, pos: THREE.Vector3, normal: THREE.Vector3, size: number, withBone: boolean) {
    const g = new THREE.Group();
    g.userData.gore = true;
    g.position.copy(pos);
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
    for (let k = 0; k < 3; k++) {
      const c = new THREE.Mesh(this.chunkGeo, this.flesh);
      c.scale.set(size * (0.35 + Math.random() * 0.2), size * 0.25, size * (0.3 + Math.random() * 0.2));
      c.position.set((Math.random() - 0.5) * size * 0.5, size * 0.04, (Math.random() - 0.5) * size * 0.5);
      c.rotation.set(Math.random() * 0.5, Math.random() * 3, Math.random() * 0.5);
      g.add(c);
    }
    if (withBone) {
      const b = new THREE.Mesh(this.boneGeo, this.bone);
      b.scale.set(size * 0.35, size * 0.9, size * 0.35);
      b.position.y = size * 0.2;
      b.rotation.z = (Math.random() - 0.5) * 1.2;
      g.add(b);
    }
    parent.add(g);
    return g;
  }
}

// ------------------------------------------------------------------ severed limbs

interface Piece {
  obj: THREE.Object3D;
  vel: THREE.Vector3;
  ang: THREE.Vector3;
  corners: THREE.Vector3[];
  life: number;
  rest: boolean;
  landed: boolean;
  owner: number;
  bleed: number;
}

const tv = new THREE.Vector3(), tq = new THREE.Quaternion();

export class LimbPieces {
  readonly group = new THREE.Group();
  private pieces: Piece[] = [];
  private nextOwner = -1000;
  constructor(private world: World, private fx: Effects, private decals: BoneDecals, private max = 22) {}

  /**
   * Detaches a copy of `src` (a joint subtree) as an independent rigid body launched along `impulse`.
   * Wounds on the subtree are transferred to the copy. The original subtree should be hidden by the caller.
   */
  spawn(src: THREE.Object3D, srcOwner: number, impulse: THREE.Vector3, spin = 9): THREE.Object3D {
    src.updateWorldMatrix(true, true);
    const copy = src.clone(true);
    copy.scale.setScalar(1);
    const map = new Map<THREE.Object3D, THREE.Object3D>();
    const a: THREE.Object3D[] = [], b: THREE.Object3D[] = [];
    src.traverse((o) => a.push(o));
    copy.traverse((o) => b.push(o));
    a.forEach((o, i) => map.set(o, b[i]));
    src.matrixWorld.decompose(copy.position, copy.quaternion, tv);
    this.group.add(copy);
    copy.updateMatrixWorld(true);
    const owner = this.nextOwner--;
    this.decals.transfer(srcOwner, map, owner);
    // collision hull: bounding box corners in the piece's local frame
    const box = new THREE.Box3();
    const invM = new THREE.Matrix4().copy(copy.matrixWorld).invert();
    copy.traverse((o) => {
      if (o instanceof THREE.Mesh && o.visible) {
        o.geometry.computeBoundingBox();
        const bb = o.geometry.boundingBox!.clone().applyMatrix4(o.matrixWorld).applyMatrix4(invM);
        box.union(bb);
      }
    });
    if (box.isEmpty()) box.set(new THREE.Vector3(-0.05, -0.3, -0.05), new THREE.Vector3(0.05, 0, 0.05));
    const corners: THREE.Vector3[] = [];
    for (let k = 0; k < 8; k++) corners.push(new THREE.Vector3(k & 1 ? box.max.x : box.min.x, k & 2 ? box.max.y : box.min.y, k & 4 ? box.max.z : box.min.z));
    this.pieces.push({
      obj: copy, vel: impulse.clone(), ang: new THREE.Vector3((Math.random() - 0.5) * spin, (Math.random() - 0.5) * spin, (Math.random() - 0.5) * spin),
      corners, life: 0, rest: false, landed: false, owner, bleed: 2.5,
    });
    while (this.pieces.length > this.max) this.removeAt(0);
    return copy;
  }

  private removeAt(i: number) {
    const p = this.pieces[i];
    p.obj.removeFromParent();
    this.decals.removeOwner(p.owner);
    this.pieces.splice(i, 1);
  }

  update(dt: number) {
    const h = Math.min(dt, 1 / 30);
    for (let i = this.pieces.length - 1; i >= 0; i--) {
      const p = this.pieces[i];
      p.life += dt;
      if (p.life > 20) { this.removeAt(i); continue; }
      if (p.life > 17) p.obj.position.y -= dt * 0.08; // sink into the floor before disappearing
      // bleeding from the torn end while it flies and shortly after landing
      if (p.bleed > 0) {
        p.bleed -= dt;
        if (Math.random() < dt * 30) {
          this.fx.alpha.spawn({ x: p.obj.position.x, y: p.obj.position.y, z: p.obj.position.z, vx: p.vel.x * 0.3 + (Math.random() - 0.5), vy: p.vel.y * 0.3, vz: p.vel.z * 0.3 + (Math.random() - 0.5), max: 0.5, size: 0.05, grow: 0.4, r: 0.33, g: 0.02, b: 0.02, a: 0.9, grav: 9, drag: 1 });
        }
      }
      if (p.rest) continue;
      p.vel.y -= 20 * h;
      p.obj.position.addScaledVector(p.vel, h);
      const al = p.ang.length();
      if (al > 1e-4) {
        tq.setFromAxisAngle(tv.copy(p.ang).divideScalar(al), al * h);
        p.obj.quaternion.premultiply(tq);
      }
      p.obj.updateMatrixWorld(true);
      // lowest corner vs floor
      let low = Infinity, lx = 0, lz = 0;
      for (const c of p.corners) {
        tv.copy(c).applyMatrix4(p.obj.matrixWorld);
        if (tv.y < low) { low = tv.y; lx = tv.x; lz = tv.z; }
      }
      const fl = this.world.floorAt(lx, lz);
      if (low < fl) {
        p.obj.position.y += fl - low;
        if (!p.landed) {
          p.landed = true;
          this.fx.splat(p.obj.position.x, p.obj.position.z, 0.35 + Math.random() * 0.4);
        }
        if (p.vel.y < 0) p.vel.y *= -0.25;
        p.vel.x *= 0.55; p.vel.z *= 0.55;
        // torque from the impact makes it roll / settle flat
        p.ang.multiplyScalar(0.55);
        p.ang.x += p.vel.z * 2; p.ang.z -= p.vel.x * 2;
        if (p.vel.lengthSq() < 0.05 && p.ang.lengthSq() < 0.6) { p.rest = true; p.vel.set(0, 0, 0); }
      }
      const body = { x: p.obj.position.x, y: p.obj.position.y, z: p.obj.position.z };
      if (this.world.collide(body, 0.12, 0.2, 0.2)) {
        p.vel.x *= -0.35; p.vel.z *= -0.35;
        p.obj.position.x = body.x; p.obj.position.z = body.z;
        if (Math.random() < 0.5) {
          const hit = this.world.raycast(body.x, body.y, body.z, -p.vel.x, 0, -p.vel.z, 1);
          if (hit.kind >= 0 && hit.kind !== 1) this.fx.blood.add(new THREE.Vector3(hit.x, hit.y, hit.z), new THREE.Vector3(hit.nx, hit.ny, hit.nz), 0.4 + Math.random() * 0.3, Math.floor(Math.random() * 4));
        }
      }
      p.obj.updateMatrixWorld(true);
    }
  }

  count() { return this.pieces.length; }
}
