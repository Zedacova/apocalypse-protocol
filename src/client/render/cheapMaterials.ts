import * as THREE from 'three';
import { VM_LAYER } from './Viewmodel';

/**
 * Ultra Desempenho: the world is drawn with Lambert materials instead of PBR (MeshStandard): diffuse light only,
 * no specular term, no normal / roughness / metalness maps. Several times cheaper per pixel on integrated GPUs.
 *
 * Each PBR material gets one Lambert twin (shared by every mesh that shared the original) built from its colour,
 * textures, emissive and transparency. Materials with custom shader code (onBeforeCompile: wounds, decal atlases,
 * camouflage...) and the weapons in hand keep their own material, so nothing looks broken. The twins follow the
 * originals' animated values (colour, emissive, opacity, visibility) every frame, and switching back restores the
 * originals on every mesh.
 */

const BASE_HOOK = THREE.Material.prototype.onBeforeCompile;

interface Pair { src: THREE.MeshStandardMaterial; dst: THREE.MeshLambertMaterial; k: number; gen: number }

/** scans a twin may go unused (creature gone, effect over) before it is released: ~10 s */
const UNUSED_SCANS = 25;

export class CheapMaterials {
  private twins = new WeakMap<THREE.Material, Pair>();
  /** twin -> original, kept for as long as the twin exists anywhere (a pooled mesh can come back later) */
  private srcOf = new WeakMap<THREE.Material, THREE.Material>();
  private pairs: Pair[] = [];
  active = false;
  private everActive = false;
  private scanT = 0;
  private gen = 0;

  constructor(private root: THREE.Object3D) {}

  setActive(on: boolean) {
    if (on === this.active) return;
    this.active = on;
    this.scanT = 0;
    if (on) { this.everActive = true; this.scan(); return; }
    this.restore();
    for (const p of this.pairs) { p.dst.dispose(); this.twins.delete(p.src); }
    this.pairs.length = 0;
  }

  /** Per frame: twins follow their originals; new objects (creatures, effects) are picked up a few times a second. */
  update(dt: number) {
    this.scanT -= dt;
    if (!this.active) {
      // after a switch back, meshes that were out of the scene at that moment (pools) get their own material back
      if (this.everActive && this.scanT <= 0) { this.scanT = 1; this.restore(); }
      return;
    }
    if (this.scanT <= 0) { this.scanT = 0.4; this.scan(); }
    for (const { src, dst, k } of this.pairs) {
      dst.color.copy(src.color).multiplyScalar(k);
      dst.emissive.copy(src.emissive);
      dst.emissiveIntensity = src.emissiveIntensity;
      dst.opacity = src.opacity;
      dst.transparent = src.transparent;
      dst.depthWrite = src.depthWrite;
      dst.visible = src.visible;
      if (dst.map !== src.map) { dst.map = src.map; dst.needsUpdate = true; }
    }
  }

  private scan() {
    const gen = ++this.gen;
    this.root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || !mesh.material) return;
      // the weapon and hands in first person stay as they are
      if (mesh.layers.isEnabled(VM_LAYER) && !mesh.layers.isEnabled(0)) return;
      const m = mesh.material;
      if (Array.isArray(m)) {
        let changed = false;
        const out = m.map((x) => { const t = this.twin(x, gen); if (t !== x) changed = true; return t; });
        if (changed) mesh.material = out;
      } else {
        const t = this.twin(m, gen);
        if (t !== m) mesh.material = t;
      }
    });
    // twins nobody has used for a while are released (no growth over a long match)
    for (let i = this.pairs.length - 1; i >= 0; i--) {
      const p = this.pairs[i];
      if (gen - p.gen > UNUSED_SCANS) { p.dst.dispose(); this.twins.delete(p.src); this.pairs.splice(i, 1); }
    }
  }

  private restore() {
    this.root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || !mesh.material) return;
      const m = mesh.material;
      if (Array.isArray(m)) {
        if (m.some((x) => this.srcOf.has(x))) mesh.material = m.map((x) => this.srcOf.get(x) ?? x);
      } else {
        const src = this.srcOf.get(m);
        if (src) mesh.material = src;
      }
    });
  }

  private twin(m: THREE.Material, gen: number): THREE.Material {
    // already a twin (picked up on an earlier scan)
    const back = this.srcOf.get(m);
    if (back) {
      const q = this.twins.get(back);
      if (q && q.dst === m) { q.gen = gen; return m; }
      // a released twin still on a mesh: take the original again, it gets a fresh twin below
      m = back;
    }
    const s = m as THREE.MeshStandardMaterial;
    if (!s.isMeshStandardMaterial) return m;
    if (s.onBeforeCompile !== BASE_HOOK || s.userData.keepMaterial) return m;
    let p = this.twins.get(s);
    if (!p) {
      const d = new THREE.MeshLambertMaterial({
        color: s.color.clone(),
        map: s.map,
        emissive: s.emissive.clone(),
        emissiveMap: s.emissiveMap,
        emissiveIntensity: s.emissiveIntensity,
        alphaMap: s.alphaMap,
        transparent: s.transparent,
        opacity: s.opacity,
        alphaTest: s.alphaTest,
        side: s.side,
        vertexColors: s.vertexColors,
        flatShading: s.flatShading,
        depthWrite: s.depthWrite,
        depthTest: s.depthTest,
        blending: s.blending,
        fog: s.fog,
        toneMapped: s.toneMapped,
        polygonOffset: s.polygonOffset,
        polygonOffsetFactor: s.polygonOffsetFactor,
        polygonOffsetUnits: s.polygonOffsetUnits,
        visible: s.visible,
      });
      d.name = s.name + ':lambert';
      // metal lit by nothing but lamps reads dark under PBR; keep that look roughly instead of a flat bright grey
      const k = s.metalness > 0.4 ? 1 - 0.45 * s.metalness : 1;
      d.color.multiplyScalar(k);
      p = { src: s, dst: d, k, gen };
      this.twins.set(s, p);
      this.srcOf.set(d, s);
      this.pairs.push(p);
    }
    p.gen = gen;
    return p.dst;
  }

  /** Lambert twins made so far (diagnostics). */
  get count() { return this.pairs.length; }
}
