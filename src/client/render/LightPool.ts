import * as THREE from 'three';
import type { LightFixture } from './MapBuilder';

interface Flash { x: number; y: number; z: number; color: THREE.Color; intensity: number; range: number; life: number; max: number }
export interface DynLight { x: number; y: number; z: number; color: THREE.Color; intensity: number; range: number }

/**
 * A fixed set of point lights reassigned every frame to the most relevant fixtures / flashes around
 * the camera. Keeping the light count constant avoids shader recompiles while the map can have
 * hundreds of fixtures.
 */
export class LightPool {
  readonly lights: THREE.PointLight[] = [];
  private flashes: Flash[] = [];
  private time = 0;
  dynamic: DynLight[] = [];
  fixtureBrightness: Float32Array;

  constructor(private scene: THREE.Scene, count: number, private fixtures: LightFixture[], private fixtureMesh: THREE.InstancedMesh) {
    this.setCount(count);
    this.fixtureBrightness = new Float32Array(fixtures.length).fill(1);
  }

  /**
   * Number of real lights (graphics level). Every lit material pays for each one per pixel, so a weak GPU keeps only
   * the few nearest; the fixtures' glow is drawn either way. A change recompiles the lit shaders once.
   */
  setCount(count: number) {
    while (this.lights.length < count) {
      const l = new THREE.PointLight(0xffffff, 0, 12, 2);
      l.layers.enableAll();
      this.scene.add(l);
      this.lights.push(l);
    }
    while (this.lights.length > count) {
      const l = this.lights.pop()!;
      this.scene.remove(l);
      l.dispose();
    }
  }

  flash(x: number, y: number, z: number, color: THREE.Color | number, intensity: number, range: number, life: number) {
    this.flashes.push({ x, y, z, color: new THREE.Color(color), intensity, range, life: 0, max: life });
    if (this.flashes.length > 12) this.flashes.shift();
  }

  update(dt: number, cam: THREE.Camera) {
    this.time += dt;
    const cp = cam.position;
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
    type Cand = { score: number; x: number; y: number; z: number; color: THREE.Color; intensity: number; range: number };
    const cands: Cand[] = [];
    // flashes have priority
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      f.life += dt;
      if (f.life >= f.max) { this.flashes.splice(i, 1); continue; }
      const k = 1 - f.life / f.max;
      cands.push({ score: -1000 + i, x: f.x, y: f.y, z: f.z, color: f.color, intensity: f.intensity * k * k, range: f.range });
    }
    for (const d of this.dynamic) {
      const dist = Math.hypot(d.x - cp.x, d.y - cp.y, d.z - cp.z);
      if (dist < 30) cands.push({ score: dist * 0.5 - 500, ...d });
    }
    // flicker + fixtures
    let colorDirty = false;
    const col = new THREE.Color();
    for (const f of this.fixtures) {
      let b = f.intensity;
      if (f.flicker > 0 && b > 0) {
        const n = Math.sin(this.time * 23 + f.index * 7.1) + Math.sin(this.time * 37.3 + f.index) * 0.6 + Math.sin(this.time * 3.1 + f.index * 2.3) * 1.4;
        b = n > 1.1 * f.flicker + 0.3 ? 0.05 : 1;
      }
      if (Math.abs(b - this.fixtureBrightness[f.index]) > 0.01) {
        this.fixtureBrightness[f.index] = b;
        col.copy(f.color).multiplyScalar(b > 0.1 ? 4 * b : 0.03);
        this.fixtureMesh.setColorAt(f.index, col);
        colorDirty = true;
      }
      if (b < 0.1) continue;
      const dx = f.x - cp.x, dy = f.y - cp.y, dz = f.z - cp.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > 32) continue;
      const facing = (dx * fwd.x + dy * fwd.y + dz * fwd.z) / (dist || 1);
      const score = dist * (facing < -0.3 && dist > 8 ? 1.8 : 1);
      // a lamp hung high over the floor (a great hall's nave, a warehouse) throws its light further
      const tall = Math.max(1, f.reach / 4.5);
      const range = (f.kind === 'lamp' ? 16 : f.kind === 'emergency' ? 11 : 12) * tall;
      const inten = (f.kind === 'emergency' ? 14 : f.kind === 'lamp' ? 30 : 22) * b * Math.min(4, tall * tall);
      cands.push({ score, x: f.x, y: f.y, z: f.z, color: f.color, intensity: inten, range });
    }
    if (colorDirty && this.fixtureMesh.instanceColor) this.fixtureMesh.instanceColor.needsUpdate = true;
    cands.sort((a, b) => a.score - b.score);
    for (let i = 0; i < this.lights.length; i++) {
      const l = this.lights[i];
      const c = cands[i];
      if (!c) { l.intensity = 0; continue; }
      l.position.set(c.x, c.y, c.z);
      l.color.copy(c.color);
      // fade out lights near the cut-off distance to avoid popping
      const dist = Math.hypot(c.x - cp.x, c.y - cp.y, c.z - cp.z);
      const fade = c.score < -100 ? 1 : 1 - Math.max(0, (dist - 22) / 10);
      l.intensity = c.intensity * fade;
      l.distance = c.range;
    }
  }
}
