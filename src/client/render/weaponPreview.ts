import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Materials } from './materials';
import { buildWeapon, type WeaponModel } from './weaponModels';
import { setRevolverEnvironment } from './gunMaterials';

let sharedMaterials: Materials | null = null;

/**
 * Studio turntable for one weapon (the main menu's Arsenal screen): the same model the hands hold,
 * lit by a soft room environment plus a warm key light, slowly turning, draggable with the mouse.
 */
export class WeaponPreview {
  private r: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(24, 1, 0.01, 20);
  private turn = new THREE.Group();
  private model: WeaponModel | null = null;
  private raf = 0;
  private yaw = -0.5;
  private pitch = 0.12;
  private drag: { x: number; y: number } | null = null;
  private idle = 0;
  private last = performance.now();
  private envRT: THREE.WebGLRenderTarget;

  constructor(private canvas: HTMLCanvasElement) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.r.outputColorSpace = THREE.SRGBColorSpace;
    this.r.toneMapping = THREE.ACESFilmicToneMapping;
    this.r.toneMappingExposure = 1.05;
    const pm = new THREE.PMREMGenerator(this.r);
    this.envRT = pm.fromScene(new RoomEnvironment(), 0.04);
    pm.dispose();
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.4;
    setRevolverEnvironment(this.envRT.texture, 0.4);
    const key = new THREE.DirectionalLight(0xffe2c0, 2.4);
    key.position.set(0.6, 1.2, 1.4);
    const rim = new THREE.DirectionalLight(0x9fc4ff, 1.6);
    rim.position.set(-1.2, 0.6, -1.0);
    this.scene.add(key, rim, new THREE.HemisphereLight(0xc8d0d8, 0x2a2420, 0.5), this.turn);
    canvas.addEventListener('pointerdown', this.onDown);
    window.addEventListener('pointermove', this.onMove);
    window.addEventListener('pointerup', this.onUp);
    this.loop();
  }

  show(id: string, tier = 0) {
    if (this.model) { this.turn.remove(this.model.group); this.disposeModel(this.model); }
    sharedMaterials ??= new Materials();
    const m = buildWeapon(id, sharedMaterials, tier);
    this.model = m;
    // centre the gun on the turntable and frame it
    const box = new THREE.Box3().setFromObject(m.group);
    const c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
    m.group.position.sub(c);
    this.turn.add(m.group);
    const radius = Math.max(size.z * 0.5, size.y * 0.75);
    const dist = radius / Math.tan(THREE.MathUtils.degToRad(this.cam.fov / 2)) * 1.12;
    this.cam.position.set(0, 0, dist);
    this.cam.lookAt(0, 0, 0);
    this.yaw = -Math.PI / 2 + 0.35; this.pitch = 0.1; this.idle = 0;
  }

  /** Fixed camera angle (stops the turntable). */
  setView(yaw: number, pitch = 0) { this.yaw = yaw; this.pitch = pitch; this.idle = -1e9; }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.canvas.removeEventListener('pointerdown', this.onDown);
    window.removeEventListener('pointermove', this.onMove);
    window.removeEventListener('pointerup', this.onUp);
    if (this.model) this.disposeModel(this.model);
    setRevolverEnvironment(null);
    this.envRT.dispose();
    this.r.dispose();
  }

  private disposeModel(m: WeaponModel) {
    m.group.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).geometry.dispose(); });
  }

  private onDown = (e: PointerEvent) => { this.drag = { x: e.clientX, y: e.clientY }; this.idle = 0; };
  private onMove = (e: PointerEvent) => {
    if (!this.drag) return;
    this.yaw += (e.clientX - this.drag.x) * 0.01;
    this.pitch = THREE.MathUtils.clamp(this.pitch + (e.clientY - this.drag.y) * 0.006, -0.8, 0.8);
    this.drag = { x: e.clientX, y: e.clientY };
  };
  private onUp = () => { this.drag = null; };

  private loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    const now = performance.now(), dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || !h) return;
    if (this.canvas.width !== Math.round(w * this.r.getPixelRatio())) { this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
    if (!this.drag) { this.idle += dt; if (this.idle > 1.5) this.yaw += dt * 0.35; }
    this.turn.rotation.set(this.pitch, this.yaw, 0, 'XYZ');
    this.r.render(this.scene, this.cam);
  };
}
