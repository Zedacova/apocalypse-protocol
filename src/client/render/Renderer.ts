import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { Pass } from 'three/examples/jsm/postprocessing/Pass.js';
import { VM_LAYER } from './Viewmodel';

/** Renders the first-person viewmodel on top of the world with a cleared depth buffer. */
class ViewmodelPass extends Pass {
  constructor(private scene: THREE.Scene, private camera: THREE.PerspectiveCamera) {
    super();
    this.needsSwap = false;
  }
  override render(renderer: THREE.WebGLRenderer, _w: THREE.WebGLRenderTarget, read: THREE.WebGLRenderTarget) {
    const fog = this.scene.fog;
    const bg = this.scene.background;
    this.scene.fog = null;
    this.scene.background = null;
    const auto = renderer.autoClear;
    renderer.autoClear = false;
    renderer.setRenderTarget(this.renderToScreen ? null : read);
    renderer.clearDepth();
    renderer.render(this.scene, this.camera);
    renderer.autoClear = auto;
    this.scene.fog = fog;
    this.scene.background = bg;
  }
}

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    time: { value: 0 },
    damage: { value: 0 },
    downed: { value: 0 },
    flash: { value: 0 },
    daze: { value: 0 },
    gas: { value: 0 },
    tint: { value: new THREE.Color(1, 1, 1) },
    vignette: { value: 0.9 },
    grain: { value: 0.05 },
    aberration: { value: 0.0015 },
  },
  vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float time, damage, downed, flash, daze, gas, vignette, grain, aberration; uniform vec3 tint;
    varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*7.31) * 43758.5453); }
    void main(){
      vec2 c = vUv - 0.5;
      float r2 = dot(c,c);
      // a scream's concussion: the image wavers and splits (fades with the hearing)
      vec2 uv = vUv + vec2(sin(vUv.y * 13.0 + time * 3.1), cos(vUv.x * 11.0 + time * 2.6)) * 0.005 * daze;
      float ab = aberration * (1.0 + damage * 4.0 + downed * 3.0 + daze * 6.0);
      vec3 col;
      col.r = texture2D(tDiffuse, uv + c * ab * 4.0).r;
      col.g = texture2D(tDiffuse, uv).g;
      col.b = texture2D(tDiffuse, uv - c * ab * 4.0).b;
      if (daze > 0.01) col = mix(col, texture2D(tDiffuse, uv + vec2(0.014 * sin(time * 1.7), 0.006) * daze).rgb, 0.35 * daze);
      // gentle filmic contrast + cool shadows / warm highlights split toning
      float l = dot(col, vec3(0.2126,0.7152,0.0722));
      col = mix(col, col * vec3(0.92,1.0,1.1), smoothstep(0.25,0.0,l) * 0.5);
      col *= tint;
      // desaturate when downed
      col = mix(col, vec3(l) * vec3(1.0,0.75,0.7), downed * 0.75);
      // damage: red pulsing vignette
      float edge = smoothstep(0.15, 0.55, r2 * 2.0);
      col = mix(col, col * vec3(1.4,0.25,0.2) + vec3(0.12,0.0,0.0), edge * damage);
      col *= 1.0 - vignette * smoothstep(0.1, 0.65, r2 * 1.6) * 0.75;
      // toxic cloud: sickly green, closing in from the edges
      col = mix(col, col * vec3(0.72, 1.05, 0.5) + vec3(0.02, 0.05, 0.0), gas * (0.35 + edge * 0.5));
      col += flash;
      col += (hash(vUv * 913.0) - 0.5) * grain * (0.6 + l);
      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }`,
};

export interface Prefs { quality: number; fov: number }

export class Renderer {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly vmCamera: THREE.PerspectiveCamera;
  readonly fog: THREE.FogExp2;
  readonly flashlight: THREE.SpotLight;
  readonly ambient: THREE.HemisphereLight;
  private composer: EffectComposer;
  private bloom: UnrealBloomPass;
  readonly grade: ShaderPass;
  private dust: THREE.Points;
  private dustPos: Float32Array;
  private fogTarget = { color: new THREE.Color(0x10141a), density: 0.04 };
  private sky: THREE.Mesh | null = null;
  baseFov = 80;
  quality: number;

  constructor(canvas: HTMLCanvasElement, prefs: Prefs) {
    this.quality = prefs.quality;
    const r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.15;
    r.shadowMap.enabled = prefs.quality >= 2;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.shadowMap.autoUpdate = false;
    this.renderer = r;
    this.baseFov = prefs.fov;
    this.camera = new THREE.PerspectiveCamera(prefs.fov, 1, 0.05, 220);
    this.camera.layers.set(0);
    this.vmCamera = new THREE.PerspectiveCamera(58, 1, 0.01, 10);
    this.vmCamera.layers.set(VM_LAYER);
    this.scene.add(this.camera, this.vmCamera);
    this.fog = new THREE.FogExp2(0x10141a, 0.04);
    this.scene.fog = this.fog;
    this.scene.background = new THREE.Color(0x0a0c10);

    this.ambient = new THREE.HemisphereLight(0x7a8696, 0x2e2824, 0.85);
    this.ambient.layers.enableAll();
    this.scene.add(this.ambient);

    // flashlight (follows camera)
    const fl = new THREE.SpotLight(0xfff1dc, 0, 32, 0.62, 0.6, 1.5);
    fl.layers.set(0); // never light the viewmodel (it sits right next to the lamp)
    fl.castShadow = prefs.quality >= 2;
    fl.shadow.mapSize.set(1024, 1024);
    fl.shadow.camera.near = 0.3;
    fl.shadow.camera.far = 30;
    fl.shadow.bias = -0.0005;
    fl.shadow.normalBias = 0.03;
    this.scene.add(fl, fl.target);
    this.flashlight = fl;

    // floating dust motes around the camera
    const N = prefs.quality === 0 ? 250 : 700;
    this.dustPos = new Float32Array(N * 3);
    for (let i = 0; i < N * 3; i++) this.dustPos[i] = (Math.random() - 0.5) * 16;
    const dg = new THREE.BufferGeometry();
    dg.setAttribute('position', new THREE.BufferAttribute(this.dustPos, 3).setUsage(THREE.DynamicDrawUsage));
    const glow = document.createElement('canvas');
    glow.width = glow.height = 32;
    const g = glow.getContext('2d')!;
    const grd = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 32, 32);
    this.dust = new THREE.Points(dg, new THREE.PointsMaterial({
      size: 0.035, map: new THREE.CanvasTexture(glow), transparent: true, opacity: 0.45, depthWrite: false,
      blending: THREE.AdditiveBlending, color: 0xd8cdb8, sizeAttenuation: true,
    }));
    this.dust.frustumCulled = false;
    this.scene.add(this.dust);

    // post-processing
    const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: prefs.quality >= 2 ? 4 : 0 });
    this.composer = new EffectComposer(r, rt);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.composer.addPass(new ViewmodelPass(this.scene, this.vmCamera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.6, 0.55, 0.82);
    this.bloom.enabled = prefs.quality >= 1;
    this.composer.addPass(this.bloom);
    this.grade = new ShaderPass(GradeShader);
    this.composer.addPass(this.grade);
    this.composer.addPass(new OutputPass());
    this.resize();
    window.addEventListener('resize', this.resize);
  }

  resize = () => {
    const w = window.innerWidth, h = window.innerHeight;
    const dpr = window.devicePixelRatio || 1;
    const pr = this.quality === 0 ? Math.min(dpr, 1) * 0.7 : this.quality === 1 ? Math.min(dpr, 1.25) : Math.min(dpr, 1.75);
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(pr);
    this.composer.setSize(w, h);
    this.camera.aspect = this.vmCamera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.vmCamera.updateProjectionMatrix();
    this.bloom.resolution.set(w / 2, h / 2);
  };

  addSky(tex: THREE.Texture, center: THREE.Vector3) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(160, 32, 16), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false }));
    m.position.copy(center);
    m.renderOrder = -10;
    this.scene.add(m);
    this.sky = m;
  }

  setFogTarget(color: THREE.Color, density: number) {
    this.fogTarget.color.copy(color);
    this.fogTarget.density = density;
  }

  /** Smoothly blend fog; returns current fog for particle shaders. */
  updateAtmosphere(dt: number, time: number) {
    const k = Math.min(1, dt * 1.5);
    this.fog.color.lerp(this.fogTarget.color, k);
    this.fog.density += (this.fogTarget.density - this.fog.density) * k;
    (this.scene.background as THREE.Color).copy(this.fog.color);
    // dust wraps around the camera
    const cp = this.camera.position;
    const p = this.dustPos;
    for (let i = 0; i < p.length; i += 3) {
      p[i] += Math.sin(time * 0.3 + i) * 0.002;
      p[i + 1] -= 0.004 + (i % 7) * 0.0004;
      p[i + 2] += Math.cos(time * 0.25 + i * 0.7) * 0.002;
      for (let a = 0; a < 3; a++) {
        const c = a === 0 ? cp.x : a === 1 ? cp.y : cp.z;
        let d = p[i + a] - c;
        if (d > 8) d -= 16; else if (d < -8) d += 16;
        p[i + a] = c + d;
      }
    }
    (this.dust.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    if (this.sky) this.sky.position.set(cp.x, 0, cp.z);
  }

  setFov(f: number) {
    this.baseFov = f;
  }

  /** Align the viewmodel camera with the world camera (call before updating the viewmodel). */
  syncViewmodelCamera() {
    this.vmCamera.position.copy(this.camera.position);
    this.vmCamera.quaternion.copy(this.camera.quaternion);
    this.vmCamera.updateMatrixWorld();
  }

  render(time: number) {
    this.syncViewmodelCamera();
    // flashlight from slightly below/right of the eye
    const fl = this.flashlight;
    fl.position.copy(this.camera.position).add(new THREE.Vector3(0.25, -0.2, 0).applyQuaternion(this.camera.quaternion));
    fl.target.position.copy(this.camera.position).add(new THREE.Vector3(0, 0, -10).applyQuaternion(this.camera.quaternion));
    fl.target.updateMatrixWorld();
    if (this.renderer.shadowMap.enabled) this.renderer.shadowMap.needsUpdate = true;
    this.grade.uniforms.time.value = time % 100;
    this.composer.render();
  }

  dispose() {
    window.removeEventListener('resize', this.resize);
    this.composer.dispose();
    this.renderer.dispose();
  }
}
