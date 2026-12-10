import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Merges a static model (a weapon on display, a sign) into one mesh per material: same look, a fraction of the
 * draw calls (a wall-buy dart gun went from ~100 draws to a handful). Transforms are baked relative to the root,
 * so the result can still be placed, rotated and scaled as a whole.
 *
 * Models holding anything else than plain meshes (lines, sprites, instanced or skinned meshes), several materials
 * on one mesh, mirrored or hidden parts are returned unchanged: only what can be merged without a visible change is.
 */
export function bakeStatic(root: THREE.Object3D): THREE.Object3D {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const groups = new Map<string, { mat: THREE.Material; geos: THREE.BufferGeometry[]; cast: boolean; recv: boolean; order: number; layers: number }>();
  let ok = true;
  let meshes = 0;
  root.traverse((o) => {
    if (!ok || o === root) return;
    const m = o as THREE.Mesh;
    if (!m.isMesh) {
      if ((o as THREE.Line).isLine || (o as THREE.Points).isPoints || (o as THREE.Sprite).isSprite) ok = false;
      return;
    }
    if ((m as THREE.InstancedMesh).isInstancedMesh || (m as THREE.SkinnedMesh).isSkinnedMesh || Array.isArray(m.material) || !m.visible) { ok = false; return; }
    const rel = new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld);
    // a mirrored part is drawn with its faces flipped by the renderer: merged, it would turn inside out
    if (rel.determinant() < 0) { ok = false; return; }
    const g0 = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    g0.applyMatrix4(rel);
    const attrs = Object.keys(g0.attributes).sort().join(',');
    const key = `${m.material.uuid}|${attrs}|${m.castShadow ? 1 : 0}${m.receiveShadow ? 1 : 0}|${m.renderOrder}|${m.layers.mask}`;
    let e = groups.get(key);
    if (!e) groups.set(key, (e = { mat: m.material, geos: [], cast: m.castShadow, recv: m.receiveShadow, order: m.renderOrder, layers: m.layers.mask }));
    e.geos.push(g0);
    meshes++;
  });
  if (!ok || meshes <= groups.size) {
    for (const e of groups.values()) for (const g of e.geos) g.dispose();
    return root;
  }
  const out = new THREE.Group();
  out.name = root.name;
  out.position.copy(root.position); out.quaternion.copy(root.quaternion); out.scale.copy(root.scale);
  out.userData = { ...root.userData, baked: true };
  for (const e of groups.values()) {
    const merged = mergeGeometries(e.geos, false);
    for (const g of e.geos) g.dispose();
    if (!merged) return root;
    const mesh = new THREE.Mesh(merged, e.mat);
    mesh.castShadow = e.cast; mesh.receiveShadow = e.recv; mesh.renderOrder = e.order; mesh.layers.mask = e.layers;
    out.add(mesh);
  }
  return out;
}
