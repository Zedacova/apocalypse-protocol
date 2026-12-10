import * as THREE from 'three';

/**
 * Spatial chunking of static scenery, for every graphics level.
 *
 * The map and the Escola's campus are built as a few huge meshes (one per material, over the whole map): cheap in
 * draw calls, but the GPU then transforms every triangle of the map each frame, and the camera's frustum can never
 * cull anything. `splitStatic` cuts such meshes into square chunks (each with its own bounds: the frustum culls
 * what is behind the camera), and `update` hides the chunks past the distance where the fog has already swallowed
 * them. Nothing changes in the world: collisions, navigation and the simulation never read these meshes.
 *
 * `DistanceCull` does the same for groups of separate objects (wall-buy displays, machines, barricades): each one
 * is wrapped in a group that is shown only within the radius, so their own show/hide logic is left untouched.
 */

interface Chunk { mesh: THREE.Mesh; cx: number; cz: number; r: number }

export class StaticChunks {
  readonly chunks: Chunk[] = [];
  /** meshes split / pieces made (diagnostics) */
  split = 0;

  constructor(roots: THREE.Object3D[], private size = 32) {
    const todo: THREE.Mesh[] = [];
    for (const root of roots) root.updateMatrixWorld(true);
    for (const root of roots) root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || (m as THREE.InstancedMesh).isInstancedMesh || (m as THREE.SkinnedMesh).isSkinnedMesh) return;
      if (Array.isArray(m.material) || m.userData.noSplit || !m.parent) return;
      const g = m.geometry;
      if (!g.attributes.position) return;
      if (!g.boundingBox) g.computeBoundingBox();
      const b = g.boundingBox!.clone().applyMatrix4(m.matrixWorld);
      if (b.max.x - b.min.x > size * 1.5 || b.max.z - b.min.z > size * 1.5) todo.push(m);
      else this.chunks.push(this.entry(m));
    });
    for (const m of todo) this.cut(m);
  }

  private entry(mesh: THREE.Mesh): Chunk {
    const g = mesh.geometry;
    if (!g.boundingSphere) g.computeBoundingSphere();
    const s = g.boundingSphere!.clone().applyMatrix4(mesh.matrixWorld);
    return { mesh, cx: s.center.x, cz: s.center.z, r: s.radius };
  }

  /** Splits one mesh by the chunk its triangles' centres fall in (indices and every attribute kept). */
  private cut(mesh: THREE.Mesh) {
    const g = mesh.geometry;
    const pos = g.attributes.position;
    const idx = g.index;
    const triCount = (idx ? idx.count : pos.count) / 3;
    const vi = (t: number, k: number) => (idx ? idx.getX(t * 3 + k) : t * 3 + k);
    const mw = mesh.matrixWorld;
    const v = new THREE.Vector3();
    const buckets = new Map<string, number[]>();
    for (let t = 0; t < triCount; t++) {
      let x = 0, z = 0;
      for (let k = 0; k < 3; k++) { v.fromBufferAttribute(pos, vi(t, k)).applyMatrix4(mw); x += v.x; z += v.z; }
      const key = `${Math.floor(x / 3 / this.size)},${Math.floor(z / 3 / this.size)}`;
      let list = buckets.get(key);
      if (!list) buckets.set(key, (list = []));
      list.push(t);
    }
    if (buckets.size <= 1) { this.chunks.push(this.entry(mesh)); return; }
    const names = Object.keys(g.attributes);
    const remap = new Int32Array(pos.count).fill(-1);
    const parent = mesh.parent!;
    for (const tris of buckets.values()) {
      const used: number[] = [];
      const index: number[] = [];
      for (const t of tris) {
        for (let k = 0; k < 3; k++) {
          const o = vi(t, k);
          if (remap[o] < 0) { remap[o] = used.length; used.push(o); }
          index.push(remap[o]);
        }
      }
      for (const o of used) remap[o] = -1;
      const part = new THREE.BufferGeometry();
      for (const n of names) {
        const a = g.attributes[n] as THREE.BufferAttribute;
        const Arr = a.array.constructor as new (n: number) => THREE.TypedArray;
        const out = new Arr(used.length * a.itemSize);
        for (let i = 0; i < used.length; i++) for (let c = 0; c < a.itemSize; c++) out[i * a.itemSize + c] = a.array[used[i] * a.itemSize + c];
        part.setAttribute(n, new THREE.BufferAttribute(out, a.itemSize, a.normalized));
      }
      part.setIndex(used.length > 65535 ? new THREE.Uint32BufferAttribute(index, 1) : new THREE.Uint16BufferAttribute(index, 1));
      part.computeBoundingBox();
      part.computeBoundingSphere();
      const piece = new THREE.Mesh(part, mesh.material);
      piece.name = mesh.name;
      piece.position.copy(mesh.position); piece.quaternion.copy(mesh.quaternion); piece.scale.copy(mesh.scale);
      piece.castShadow = mesh.castShadow; piece.receiveShadow = mesh.receiveShadow;
      piece.renderOrder = mesh.renderOrder;
      piece.layers.mask = mesh.layers.mask;
      piece.matrixAutoUpdate = mesh.matrixAutoUpdate;
      piece.userData = { ...mesh.userData };
      piece.updateMatrix();
      parent.add(piece);
      piece.updateMatrixWorld(true);
      this.chunks.push(this.entry(piece));
    }
    parent.remove(mesh);
    g.dispose();
    this.split++;
  }

  /** Shows the pieces whose bounds come within `radius` (m) of the camera. */
  update(x: number, z: number, radius: number) {
    for (const c of this.chunks) {
      const d = Math.hypot(c.cx - x, c.cz - z) - c.r;
      c.mesh.visible = d < radius;
    }
  }
}

interface Item { wrap: THREE.Group; obj: THREE.Object3D; cx: number; cz: number; r: number }

const box = new THREE.Box3();
const sphere = new THREE.Sphere();

export class DistanceCull {
  private items: Item[] = [];
  private refresh = 0;

  /** Wraps each child of `groups` (skipping `keep`) so that it can be hidden by distance. */
  constructor(groups: THREE.Object3D[], keep: THREE.Object3D[] = []) {
    for (const g of groups) {
      for (const obj of [...g.children]) {
        if (keep.includes(obj)) continue;
        const wrap = new THREE.Group();
        wrap.name = 'cull';
        g.add(wrap);
        wrap.add(obj);
        const it: Item = { wrap, obj, cx: 0, cz: 0, r: 0 };
        this.bounds(it);
        this.items.push(it);
      }
    }
  }

  private bounds(it: Item) {
    box.setFromObject(it.obj);
    if (box.isEmpty()) { it.r = Infinity; return; }
    box.getBoundingSphere(sphere);
    it.cx = sphere.center.x; it.cz = sphere.center.z; it.r = sphere.radius;
  }

  update(x: number, z: number, radius: number) {
    // a few bounds refreshed per frame: anything that moves (a door sliding open) is followed within a second
    if (this.items.length) for (let k = 0; k < 3; k++) this.bounds(this.items[this.refresh++ % this.items.length]);
    for (const it of this.items) it.wrap.visible = Math.hypot(it.cx - x, it.cz - z) - it.r < radius;
  }
}
