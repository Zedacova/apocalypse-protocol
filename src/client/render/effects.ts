import * as THREE from 'three';
import type { World } from '../../shared/world';
import type { Materials } from './materials';
import type { GfxProfile } from './gfx';

/**
 * Pooled visual effects: billboard particles (additive and alpha), physical debris chunks,
 * decals (blood, bullet holes, scorch marks), tracers and lightning arcs.
 */

const MAX_PARTICLES = 2400;

interface Particle {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  life: number; max: number;
  size: number; grow: number;
  r: number; g: number; b: number; a: number;
  grav: number; drag: number;
  rot: number; spin: number;
  stretch: number;
  collide: boolean;
}

class ParticleSystem {
  readonly mesh: THREE.InstancedMesh;
  private parts: Particle[] = [];
  private aPos: THREE.InstancedBufferAttribute;
  private aCol: THREE.InstancedBufferAttribute;
  private aVel: THREE.InstancedBufferAttribute;
  constructor(tex: THREE.Texture, additive: boolean, private world: World, max = MAX_PARTICLES) {
    const geo = new THREE.InstancedBufferGeometry();
    const base = new THREE.PlaneGeometry(1, 1);
    geo.index = base.index;
    geo.setAttribute('position', base.getAttribute('position'));
    geo.setAttribute('uv', base.getAttribute('uv'));
    this.aPos = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); // xyz size
    this.aCol = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.aVel = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); // vel xyz, rot
    this.aPos.setUsage(THREE.DynamicDrawUsage); this.aCol.setUsage(THREE.DynamicDrawUsage); this.aVel.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aPos', this.aPos);
    geo.setAttribute('aCol', this.aCol);
    geo.setAttribute('aVel', this.aVel);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { map: { value: tex }, fogColor: { value: new THREE.Color() }, fogDensity: { value: 0.04 } },
      vertexShader: /* glsl */ `
        attribute vec4 aPos; attribute vec4 aCol; attribute vec4 aVel;
        varying vec2 vUv; varying vec4 vCol; varying float vFog;
        uniform float fogDensity;
        void main() {
          vUv = uv; vCol = aCol;
          vec4 mv = viewMatrix * vec4(aPos.xyz, 1.0);
          vec2 p = position.xy * aPos.w;
          float c = cos(aVel.w), s = sin(aVel.w);
          // velocity stretch (sparks): align to screen-space velocity
          vec3 vv = (viewMatrix * vec4(aVel.xyz, 0.0)).xyz;
          float sp = length(vv.xy);
          if (sp > 0.01) {
            vec2 dir = vv.xy / sp;
            vec2 nrm = vec2(-dir.y, dir.x);
            p = dir * position.y * (aPos.w + sp * 0.03) + nrm * position.x * aPos.w * 0.35;
          } else {
            p = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
          }
          mv.xy += p;
          vFog = 1.0 - exp(-fogDensity * fogDensity * mv.z * mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D map; uniform vec3 fogColor;
        varying vec2 vUv; varying vec4 vCol; varying float vFog;
        void main() {
          vec4 t = texture2D(map, vUv);
          vec4 c = t * vCol;
          ${additive ? 'c.rgb *= c.a * (1.0 - vFog); gl_FragColor = vec4(c.rgb, 1.0);' : 'c.rgb = mix(c.rgb, fogColor, vFog); gl_FragColor = c;'}
        }`,
    });
    this.mesh = new THREE.InstancedMesh(geo as unknown as THREE.BufferGeometry, mat, max);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.renderOrder = additive ? 20 : 15;
  }
  get material() { return this.mesh.material as THREE.ShaderMaterial; }
  /** graphics budget: share of the secondary particles kept, their life scale and the live cap */
  keep = 1;
  lifeK = 1;
  cap = Infinity;
  private keepAcc = 0;
  spawn(p: Partial<Particle> & { x: number; y: number; z: number }) {
    // the secondary particles (smoke, sparks, mist: anything that lingers) are thinned evenly and live shorter;
    // the brief ones that carry information (muzzle flashes, hit flashes) are always drawn
    if (this.keep < 1 && (p.max ?? 1) > 0.15) {
      this.keepAcc += this.keep;
      if (this.keepAcc < 1) return;
      this.keepAcc -= 1;
      if (this.lifeK < 1) p.max = Math.max(0.15, (p.max ?? 1) * this.lifeK);
    }
    if (this.parts.length >= Math.min(this.cap, this.aPos.count)) this.parts.shift();
    this.parts.push({
      vx: 0, vy: 0, vz: 0, life: 0, max: 1, size: 0.2, grow: 0, r: 1, g: 1, b: 1, a: 1, grav: 0, drag: 0, rot: Math.random() * 6.28, spin: 0, stretch: 0, collide: false,
      ...p,
    });
  }
  update(dt: number) {
    const ps = this.parts;
    let w = 0;
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      p.life += dt;
      if (p.life >= p.max) continue;
      p.vy -= p.grav * dt;
      const dr = Math.exp(-p.drag * dt);
      p.vx *= dr; p.vy *= dr; p.vz *= dr;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.collide) {
        const f = this.world.floorAt(p.x, p.z);
        if (p.y < f + 0.02) { p.y = f + 0.02; p.vy *= -0.3; p.vx *= 0.5; p.vz *= 0.5; }
      }
      p.size += p.grow * dt;
      p.rot += p.spin * dt;
      ps[w++] = p;
    }
    ps.length = w;
    const pos = this.aPos.array as Float32Array, col = this.aCol.array as Float32Array, vel = this.aVel.array as Float32Array;
    for (let i = 0; i < w; i++) {
      const p = ps[i];
      const t = p.life / p.max;
      const fade = t < 0.1 ? t / 0.1 : 1 - (t - 0.1) / 0.9;
      pos[i * 4] = p.x; pos[i * 4 + 1] = p.y; pos[i * 4 + 2] = p.z; pos[i * 4 + 3] = Math.max(0.001, p.size);
      col[i * 4] = p.r; col[i * 4 + 1] = p.g; col[i * 4 + 2] = p.b; col[i * 4 + 3] = p.a * Math.max(0, fade);
      vel[i * 4] = p.vx * p.stretch; vel[i * 4 + 1] = p.vy * p.stretch; vel[i * 4 + 2] = p.vz * p.stretch; vel[i * 4 + 3] = p.rot;
    }
    this.mesh.count = w;
    this.aPos.needsUpdate = true; this.aCol.needsUpdate = true; this.aVel.needsUpdate = true;
  }
}

interface Chunk { idx: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; rx: number; ry: number; rz: number; sx: number; life: number; max: number; rest: boolean; hits: number }

class DebrisSystem {
  readonly mesh: THREE.InstancedMesh;
  private chunks: Chunk[] = [];
  private next = 0;
  private m4 = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private v = new THREE.Vector3();
  private s = new THREE.Vector3();
  /** called when a piece hits the floor hard enough to be heard (`size`: its scale, `first`: first impact) */
  onBounce: ((x: number, y: number, z: number, speed: number, size: number, first: boolean) => void) | null = null;
  /** graphics budget: share of the pieces kept and the slots in use (the rest are neither simulated nor drawn) */
  private keep = 1;
  private keepAcc = 0;
  private lim: number;
  private lifeK = 1;
  constructor(mat: THREE.Material, private world: World, private max = 300, geo: THREE.BufferGeometry = new THREE.DodecahedronGeometry(0.5, 0)) {
    this.lim = max;
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.castShadow = false;
    this.mesh.frustumCulled = false;
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < max; i++) { this.mesh.setMatrixAt(i, zero); this.mesh.setColorAt(i, new THREE.Color(1, 1, 1)); }
  }
  setBudget(keep: number, cap: number, lifeK: number) {
    this.keep = keep;
    this.lifeK = lifeK;
    this.lim = Math.max(8, Math.min(this.max, Math.round(cap)));
    if (this.next >= this.lim) this.next = 0;
    // pieces past the new limit go away now
    for (let i = this.chunks.length - 1; i >= 0; i--) {
      const c = this.chunks[i];
      if (c.idx >= this.lim) { this.mesh.setMatrixAt(c.idx, this.m4.makeScale(0, 0, 0)); this.chunks.splice(i, 1); }
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.count = this.lim;
  }
  spawn(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, color: THREE.Color, life = 6) {
    if (this.keep < 1) {
      this.keepAcc += this.keep;
      if (this.keepAcc < 1) return;
      this.keepAcc -= 1;
      life = Math.max(1.5, life * this.lifeK);
    }
    const idx = this.next;
    this.next = (this.next + 1) % this.lim;
    const existing = this.chunks.findIndex((c) => c.idx === idx);
    if (existing >= 0) this.chunks.splice(existing, 1);
    this.chunks.push({ idx, x, y, z, vx, vy, vz, rx: Math.random() * 6, ry: Math.random() * 6, rz: 0, sx: size, life: 0, max: life, rest: false, hits: 0 });
    this.mesh.setColorAt(idx, color);
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  update(dt: number) {
    let dirty = false;
    for (let i = this.chunks.length - 1; i >= 0; i--) {
      const c = this.chunks[i];
      c.life += dt;
      if (c.life > c.max) {
        this.mesh.setMatrixAt(c.idx, this.m4.makeScale(0, 0, 0));
        this.chunks.splice(i, 1);
        dirty = true;
        continue;
      }
      if (!c.rest) {
        c.vy -= 20 * dt;
        c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
        const f = this.world.floorAt(c.x, c.z) + c.sx * 0.35;
        if (c.y < f) {
          if (this.onBounce && c.vy < -1.2) this.onBounce(c.x, c.y, c.z, -c.vy, c.sx, c.hits === 0);
          c.hits++;
          c.y = f; c.vy *= -0.35; c.vx *= 0.6; c.vz *= 0.6;
          if (Math.abs(c.vy) < 0.5) { c.vy = 0; if (Math.hypot(c.vx, c.vz) < 0.2) c.rest = true; }
        }
        const b = { x: c.x, y: c.y, z: c.z };
        if (this.world.collide(b, 0.05, 0.1, 0.1)) { c.vx *= -0.4; c.vz *= -0.4; c.x = b.x; c.z = b.z; }
        c.rx += c.vx * dt * 3; c.rz += c.vz * dt * 3;
      }
      const sink = c.life > c.max - 1 ? (c.life - (c.max - 1)) : 0;
      this.q.setFromEuler(this.e.set(c.rx, c.ry, c.rz));
      this.s.setScalar(c.sx * (1 - sink));
      this.mesh.setMatrixAt(c.idx, this.m4.compose(this.v.set(c.x, c.y, c.z), this.q, this.s));
      dirty = true;
    }
    if (dirty) this.mesh.instanceMatrix.needsUpdate = true;
  }
}

class DecalPool {
  readonly mesh: THREE.InstancedMesh;
  private next = 0;
  private uvOff: THREE.InstancedBufferAttribute | null = null;
  private m4 = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  constructor(mat: THREE.Material, private max: number, atlas: boolean) {
    const geo = new THREE.PlaneGeometry(1, 1);
    if (atlas) {
      this.uvOff = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2);
      geo.setAttribute('aUvOff', this.uvOff);
      const m = mat as THREE.MeshStandardMaterial;
      m.onBeforeCompile = (sh) => {
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nattribute vec2 aUvOff;')
          .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv = uv * 0.5 + aUvOff;\n#endif');
      };
    }
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < max; i++) this.mesh.setMatrixAt(i, zero);
  }
  /** graphics budget: how many of the slots are in use (older marks are overwritten sooner, fewer instances drawn) */
  setBudget(share: number) {
    const lim = Math.max(16, Math.min(this.max, Math.round(this.max * share)));
    this.lim = lim;
    if (this.next >= lim) this.next = 0;
    this.mesh.count = lim;
  }
  private lim = Infinity;
  add(pos: THREE.Vector3, normal: THREE.Vector3, size: number, variant = 0) {
    const i = this.next;
    this.next = (this.next + 1) % Math.min(this.max, this.lim);
    this.q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
    const spin = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.random() * Math.PI * 2);
    this.q.multiply(spin);
    this.m4.compose(pos.clone().addScaledVector(normal, 0.012), this.q, new THREE.Vector3(size, size, size));
    this.mesh.setMatrixAt(i, this.m4);
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.uvOff) {
      this.uvOff.setXY(i, (variant % 2) * 0.5, Math.floor(variant / 2) % 2 * 0.5);
      this.uvOff.needsUpdate = true;
    }
  }
}

export class Effects {
  readonly group = new THREE.Group();
  readonly add: ParticleSystem;
  readonly alpha: ParticleSystem;
  readonly debris: DebrisSystem;
  readonly gore: DebrisSystem;
  /** spent casings and shotgun hulls */
  readonly casings: DebrisSystem;
  /** wood chips and splinters (barricades) */
  readonly splinters: DebrisSystem;
  readonly blood: DecalPool;
  readonly holes: DecalPool;
  readonly scorch: DecalPool;
  private lines: THREE.LineSegments;
  private linePos: Float32Array;
  private lineCol: Float32Array;
  private lineItems: { pts: number[]; life: number; max: number; r: number; g: number; b: number }[] = [];
  private rings: { mesh: THREE.Mesh; life: number; max: number; r: number }[] = [];
  private ringGeo = new THREE.RingGeometry(0.85, 1, 48);
  readonly world: World;

  constructor(M: Materials, world: World) {
    this.world = world;
    this.add = new ParticleSystem(M.sprites.glow, true, world);
    this.alpha = new ParticleSystem(M.sprites.smoke, false, world, 1200);
    const debrisMat = new THREE.MeshStandardMaterial({ map: M.sets.concrete.map, roughness: 0.9 });
    this.debris = new DebrisSystem(debrisMat, world, 300);
    this.gore = new DebrisSystem(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, flatShading: true }), world, 200);
    // casing: unit-diameter cylinder 2.4 long, lying along X (scaled to the cartridge's diameter)
    this.casings = new DebrisSystem(new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.85, roughness: 0.32 }), world, 120, new THREE.CylinderGeometry(0.5, 0.5, 2.4, 8).rotateZ(Math.PI / 2));
    this.splinters = new DebrisSystem(new THREE.MeshStandardMaterial({ color: 0x9a7650, roughness: 0.92 }), world, 160, new THREE.BoxGeometry(1, 0.14, 0.3));
    this.blood = new DecalPool(M.blood.clone(), 300, true);
    this.holes = new DecalPool(M.bulletHole, 220, false);
    const scorchMat = M.bulletHole.clone();
    scorchMat.opacity = 0.85;
    this.scorch = new DecalPool(scorchMat, 40, false);
    const maxL = 4000;
    this.linePos = new Float32Array(maxL * 3);
    this.lineCol = new Float32Array(maxL * 3);
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.BufferAttribute(this.linePos, 3).setUsage(THREE.DynamicDrawUsage));
    lg.setAttribute('color', new THREE.BufferAttribute(this.lineCol, 3).setUsage(THREE.DynamicDrawUsage));
    this.lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false }));
    this.lines.frustumCulled = false;
    this.group.add(this.splinters.mesh, this.casings.mesh, this.add.mesh, this.alpha.mesh, this.debris.mesh, this.gore.mesh, this.blood.mesh, this.holes.mesh, this.scorch.mesh, this.lines);
  }

  /** The graphics profile's effect budget (live: a mode switch mid-match applies at once). */
  setBudget(P: GfxProfile) {
    for (const [ps, full] of [[this.add, MAX_PARTICLES], [this.alpha, 1200]] as const) {
      ps.keep = P.particleKeep;
      ps.lifeK = P.particleLife;
      ps.cap = Math.min(full, P.particleCap);
    }
    const share = P.debrisCap / 300;
    this.debris.setBudget(P.debrisKeep, 300 * share, P.particleLife);
    this.gore.setBudget(P.debrisKeep, 200 * share, P.particleLife);
    this.casings.setBudget(P.debrisKeep, 120 * share, P.particleLife);
    this.splinters.setBudget(P.debrisKeep, 160 * share, P.particleLife);
    this.blood.setBudget(P.decals);
    this.holes.setBudget(P.decals);
    this.scorch.setBudget(Math.max(0.5, P.decals));
  }

  setFog(color: THREE.Color, density: number) {
    for (const ps of [this.add, this.alpha]) {
      ps.material.uniforms.fogColor.value.copy(color);
      ps.material.uniforms.fogDensity.value = density;
    }
  }

  update(dt: number) {
    this.add.update(dt);
    this.alpha.update(dt);
    this.debris.update(dt);
    this.gore.update(dt);
    this.casings.update(dt);
    this.splinters.update(dt);
    // lines
    let n = 0;
    const pos = this.linePos, col = this.lineCol;
    for (let i = this.lineItems.length - 1; i >= 0; i--) {
      const it = this.lineItems[i];
      it.life += dt;
      if (it.life >= it.max) { this.lineItems.splice(i, 1); continue; }
      const f = 1 - it.life / it.max;
      for (let k = 0; k + 5 < it.pts.length + 0 && n < pos.length / 3 - 2; k += 3) {
        if (k + 5 >= it.pts.length) break;
        pos.set([it.pts[k], it.pts[k + 1], it.pts[k + 2], it.pts[k + 3], it.pts[k + 4], it.pts[k + 5]], n * 3);
        col.set([it.r * f, it.g * f, it.b * f, it.r * f, it.g * f, it.b * f], n * 3);
        n += 2;
      }
    }
    this.lines.geometry.setDrawRange(0, n);
    (this.lines.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.lines.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life += dt;
      const t = r.life / r.max;
      if (t >= 1) { r.mesh.removeFromParent(); this.rings.splice(i, 1); continue; }
      r.mesh.scale.setScalar(0.3 + t * r.r);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.8;
    }
  }

  // ---------------------------------------------------------------- composite effects

  tracer(ox: number, oy: number, oz: number, x: number, y: number, z: number, color = [1, 0.8, 0.5], life = 0.06) {
    // short streak segment near the end + faint full line
    const dx = x - ox, dy = y - oy, dz = z - oz;
    const d = Math.hypot(dx, dy, dz);
    if (d < 0.5) return;
    const s = Math.max(0, 1 - 6 / d);
    this.lineItems.push({ pts: [ox + dx * s * 0.4, oy + dy * s * 0.4, oz + dz * s * 0.4, x, y, z], life: 0, max: life, r: color[0] * 1.5, g: color[1] * 1.5, b: color[2] * 1.5 });
  }

  arc(pts: number[], color = [0.5, 0.75, 1.6], life = 0.22) {
    // jagged lightning between points
    for (let pass = 0; pass < 2; pass++) {
      const out: number[] = [];
      for (let k = 0; k + 5 < pts.length + 0; k += 3) {
        if (k + 5 >= pts.length) break;
        const ax = pts[k], ay = pts[k + 1], az = pts[k + 2], bx = pts[k + 3], by = pts[k + 4], bz = pts[k + 5];
        const segs = 8;
        let px = ax, py = ay, pz = az;
        for (let i = 1; i <= segs; i++) {
          const t = i / segs;
          const j = i === segs ? 0 : 0.35;
          const nx = ax + (bx - ax) * t + (Math.random() - 0.5) * j, ny = ay + (by - ay) * t + (Math.random() - 0.5) * j, nz = az + (bz - az) * t + (Math.random() - 0.5) * j;
          out.push(px, py, pz, nx, ny, nz);
          px = nx; py = ny; pz = nz;
        }
        this.sparks(bx, by, bz, 6, color);
      }
      // convert pairs to item (pairs list)
      for (let i = 0; i < out.length; i += 6) this.lineItems.push({ pts: out.slice(i, i + 6), life: pass * 0.05, max: life, r: color[0] * 2, g: color[1] * 2, b: color[2] * 2 });
    }
  }

  /** Splinters and dust off a plank, thrown towards (nx, nz); `big` when a whole plank breaks off. */
  woodBurst(x: number, y: number, z: number, nx: number, nz: number, n: number, big: boolean) {
    const col = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const k = 0.55 + Math.random() * 0.5;
      col.setRGB(k, k * 0.8, k * 0.58);
      const sp = big ? 3.5 : 2.2;
      this.splinters.spawn(
        x + (Math.random() - 0.5) * 0.9, y + (Math.random() - 0.5) * 0.3, z + (Math.random() - 0.5) * 0.9,
        nx * sp * (0.4 + Math.random()) + (Math.random() - 0.5) * 2.4, 1 + Math.random() * (big ? 3.5 : 2), nz * sp * (0.4 + Math.random()) + (Math.random() - 0.5) * 2.4,
        (big ? 0.12 : 0.07) + Math.random() * (big ? 0.2 : 0.09), col, 4 + Math.random() * 3,
      );
    }
    for (let i = 0; i < (big ? 6 : 2); i++) {
      this.alpha.spawn({
        x: x + (Math.random() - 0.5) * 0.8, y: y + (Math.random() - 0.5) * 0.4, z: z + (Math.random() - 0.5) * 0.8,
        vx: nx * 0.8 + (Math.random() - 0.5) * 0.6, vy: 0.2 + Math.random() * 0.4, vz: nz * 0.8 + (Math.random() - 0.5) * 0.6,
        max: 0.8 + Math.random() * 0.6, size: big ? 0.25 : 0.15, grow: 0.8, r: 0.42, g: 0.36, b: 0.28, a: 0.35, drag: 2.5, spin: (Math.random() - 0.5) * 2,
      });
    }
  }

  sparks(x: number, y: number, z: number, n: number, color = [1, 0.7, 0.3], speed = 6) {
    for (let i = 0; i < n; i++) {
      this.add.spawn({
        x, y, z, vx: (Math.random() - 0.5) * speed, vy: Math.random() * speed * 0.8, vz: (Math.random() - 0.5) * speed,
        max: 0.25 + Math.random() * 0.35, size: 0.03, r: color[0] * 3, g: color[1] * 3, b: color[2] * 3, grav: 14, drag: 2, stretch: 1, collide: true,
      });
    }
  }

  impact(p: THREE.Vector3, n: THREE.Vector3, kind: number) {
    // dust puff + sparks + bullet hole
    for (let i = 0; i < 4; i++) {
      this.alpha.spawn({
        x: p.x + n.x * 0.05, y: p.y + n.y * 0.05, z: p.z + n.z * 0.05,
        vx: n.x * 1.2 + (Math.random() - 0.5) * 0.8, vy: n.y * 1.2 + Math.random() * 0.5, vz: n.z * 1.2 + (Math.random() - 0.5) * 0.8,
        max: 0.6 + Math.random() * 0.5, size: 0.12, grow: 0.7, r: 0.55, g: 0.55, b: 0.55, a: 0.45, drag: 3, spin: (Math.random() - 0.5) * 2,
      });
    }
    if (kind === 3 || kind === 4 || Math.random() < 0.5) this.sparks(p.x, p.y, p.z, 3 + Math.floor(Math.random() * 3), [1, 0.75, 0.4], 5);
    this.debris.spawn(p.x + n.x * 0.05, p.y + n.y * 0.05, p.z + n.z * 0.05, n.x * 2 + (Math.random() - 0.5) * 2, 1.5 + Math.random() * 2, n.z * 2 + (Math.random() - 0.5) * 2, 0.04 + Math.random() * 0.04, new THREE.Color(0.6, 0.6, 0.62), 3);
    this.holes.add(p, n, 0.09 + Math.random() * 0.04);
  }

  bloodHit(x: number, y: number, z: number, dx: number, dy: number, dz: number, amount: number) {
    const n = Math.min(14, 3 + Math.floor(amount));
    for (let i = 0; i < n; i++) {
      this.alpha.spawn({
        x, y, z, vx: dx * 2 + (Math.random() - 0.5) * 2.5, vy: dy * 2 + Math.random() * 2, vz: dz * 2 + (Math.random() - 0.5) * 2.5,
        max: 0.4 + Math.random() * 0.5, size: 0.08 + Math.random() * 0.1, grow: 0.5, r: 0.35, g: 0.02, b: 0.02, a: 0.9, grav: 6, drag: 2,
      });
    }
    for (let i = 0; i < n / 2; i++) {
      this.add.spawn({ x, y, z, vx: dx * 4 + (Math.random() - 0.5) * 4, vy: Math.random() * 3, vz: dz * 4 + (Math.random() - 0.5) * 4, max: 0.5, size: 0.025, r: 0.3, g: 0.0, b: 0.0, grav: 18, stretch: 1, collide: true });
    }
    // drip decal on the floor
    if (Math.random() < 0.6) this.splat(x + dx * 0.8, z + dz * 0.8, 0.5 + Math.random() * 0.6);
    // wall splat behind
    const h = this.world.raycast(x, y, z, dx, dy * 0.3, dz, 2.5);
    if (h.kind >= 0 && h.kind !== 1 && h.kind !== 2) this.blood.add(new THREE.Vector3(h.x, h.y, h.z), new THREE.Vector3(h.nx, h.ny, h.nz), 0.6 + Math.random() * 0.8, Math.floor(Math.random() * 4));
  }

  splat(x: number, z: number, size: number) {
    const y = this.world.floorAt(x, z);
    this.blood.add(new THREE.Vector3(x, y, z), new THREE.Vector3(0, 1, 0), size, Math.floor(Math.random() * 4));
  }

  gibs(x: number, y: number, z: number, n: number, force: number, dirX = 0, dirZ = 0) {
    const col = new THREE.Color();
    for (let i = 0; i < n; i++) {
      col.setRGB(0.25 + Math.random() * 0.2, 0.02, 0.02 + Math.random() * 0.03);
      this.gore.spawn(x, y, z, dirX * force + (Math.random() - 0.5) * force, Math.random() * force, dirZ * force + (Math.random() - 0.5) * force, 0.06 + Math.random() * 0.1, col, 8);
    }
    this.bloodHit(x, y, z, dirX, 0.3, dirZ, 10);
    for (let i = 0; i < 3; i++) this.splat(x + (Math.random() - 0.5) * 2, z + (Math.random() - 0.5) * 2, 0.8 + Math.random() * 0.8);
  }

  explosion(x: number, y: number, z: number, r: number, kind: string) {
    const plasma = kind === 'plasma';
    const fire = plasma ? [0.3, 0.9, 1.5] : kind === 'boss' || kind === 'rock' ? [0.8, 0.55, 0.35] : [1.6, 0.75, 0.25];
    for (let i = 0; i < 28; i++) {
      const a = Math.random() * Math.PI * 2, e = Math.random() * Math.PI - 0.3;
      const sp = (2 + Math.random() * 5) * Math.min(1.5, r / 3);
      this.add.spawn({ x, y, z, vx: Math.cos(a) * Math.cos(e) * sp, vy: Math.sin(e) * sp, vz: Math.sin(a) * Math.cos(e) * sp, max: 0.35 + Math.random() * 0.4, size: 0.5 + Math.random() * 0.6, grow: 2, r: fire[0], g: fire[1], b: fire[2], drag: 3.5 });
    }
    for (let i = 0; i < 16; i++) {
      this.alpha.spawn({
        x: x + (Math.random() - 0.5), y: y + Math.random() * 0.5, z: z + (Math.random() - 0.5),
        vx: (Math.random() - 0.5) * 3, vy: 0.8 + Math.random() * 1.5, vz: (Math.random() - 0.5) * 3,
        max: 1.6 + Math.random() * 1.6, size: 0.8, grow: 1.6, r: 0.12, g: 0.11, b: 0.1, a: 0.7, drag: 1.2, spin: (Math.random() - 0.5),
      });
    }
    this.sparks(x, y, z, 24, fire, 12);
    const col = new THREE.Color(0.35, 0.35, 0.36);
    for (let i = 0; i < 10; i++) this.debris.spawn(x, y, z, (Math.random() - 0.5) * 10, 3 + Math.random() * 6, (Math.random() - 0.5) * 10, 0.06 + Math.random() * 0.1, col, 5);
    this.scorch.add(new THREE.Vector3(x, this.world.floorAt(x, z), z), new THREE.Vector3(0, 1, 0), r * 0.9);
    const ring = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(fire[0], fire[1], fire[2]).multiplyScalar(0.5), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, this.world.floorAt(x, z) + 0.08, z);
    this.group.add(ring);
    this.rings.push({ mesh: ring, life: 0, max: 0.45, r });
  }

  shockwave(x: number, z: number, r: number, color = [0.7, 0.55, 0.4]) {
    const ring = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(color[0], color[1], color[2]), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, this.world.floorAt(x, z) + 0.06, z);
    this.group.add(ring);
    this.rings.push({ mesh: ring, life: 0, max: 0.5, r });
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      this.alpha.spawn({ x: x + Math.cos(a) * 0.5, y: this.world.floorAt(x, z) + 0.2, z: z + Math.sin(a) * 0.5, vx: Math.cos(a) * r * 1.5, vy: 0.5, vz: Math.sin(a) * r * 1.5, max: 0.9, size: 0.6, grow: 1.5, r: 0.3, g: 0.28, b: 0.25, a: 0.5, drag: 3 });
    }
  }

  /** Spent casing (kind 0 pistol, 1 rifle, 2 shotgun hull). */
  casing(p: THREE.Vector3, v: THREE.Vector3, kind: number) {
    const d = kind === 2 ? 0.021 : kind === 1 ? 0.011 : 0.0095;
    const c = kind === 2 ? new THREE.Color(0.55, 0.08, 0.06) : new THREE.Color(0.78, 0.56, 0.24);
    this.casings.spawn(p.x, p.y, p.z, v.x, v.y, v.z, d, c, 7);
  }
  /** Puff of gun smoke at the muzzle right after a shot. */
  muzzleSmoke(x: number, y: number, z: number, amt = 1) {
    for (let i = 0; i < 2 + Math.round(amt); i++) {
      this.alpha.spawn({ x, y, z, vx: (Math.random() - 0.5) * 0.5, vy: 0.3 + Math.random() * 0.3, vz: (Math.random() - 0.5) * 0.5, max: 0.5 + Math.random() * 0.4, size: 0.05 * amt, grow: 0.5 * amt, r: 0.62, g: 0.62, b: 0.62, a: 0.16, drag: 2.5 });
    }
  }
  /** Recoilless back-blast: a cone of flame and a big dust / propellant cloud thrown out behind the tube (d = backward). */
  backBlast(x: number, y: number, z: number, dx: number, dy: number, dz: number) {
    for (let i = 0; i < 10; i++) {
      const sp = 4 + Math.random() * 6;
      this.add.spawn({ x, y, z, vx: dx * sp + (Math.random() - 0.5) * 2, vy: dy * sp + (Math.random() - 0.5) * 2, vz: dz * sp + (Math.random() - 0.5) * 2, max: 0.08 + Math.random() * 0.08, size: 0.35 + Math.random() * 0.3, grow: 3, r: 1.7, g: 0.85, b: 0.35, drag: 6 });
    }
    for (let i = 0; i < 22; i++) {
      const sp = 1.5 + Math.random() * 5;
      this.alpha.spawn({
        x: x + dx * 0.3, y: y + dy * 0.3, z: z + dz * 0.3,
        vx: dx * sp + (Math.random() - 0.5) * 2.4, vy: dy * sp + Math.random() * 0.9, vz: dz * sp + (Math.random() - 0.5) * 2.4,
        max: 1.4 + Math.random() * 1.6, size: 0.3, grow: 1.8, r: 0.46, g: 0.42, b: 0.36, a: 0.42, drag: 2.6, spin: (Math.random() - 0.5),
      });
    }
  }
  /** Thin wisp curling off a hot barrel. */
  wisp(x: number, y: number, z: number, a = 0.1) {
    this.alpha.spawn({ x, y, z, vx: (Math.random() - 0.5) * 0.08, vy: 0.22 + Math.random() * 0.12, vz: (Math.random() - 0.5) * 0.08, max: 1.2 + Math.random() * 0.5, size: 0.015, grow: 0.16, r: 0.7, g: 0.7, b: 0.72, a, drag: 0.8 });
  }

  muzzle(x: number, y: number, z: number, color = [1.6, 1.0, 0.45], size = 0.35) {
    this.add.spawn({ x, y, z, max: 0.05, size, r: color[0], g: color[1], b: color[2] });
    this.alpha.spawn({ x, y, z, vy: 0.5, max: 0.5, size: 0.1, grow: 0.6, r: 0.6, g: 0.6, b: 0.6, a: 0.25, drag: 2 });
  }

  /** Energy trail used by plasma bolts and tier-3 weapons. */
  energy(x: number, y: number, z: number, color: number[], size = 0.18, life = 0.25) {
    this.add.spawn({ x, y, z, vx: (Math.random() - 0.5) * 0.4, vy: (Math.random() - 0.5) * 0.4, vz: (Math.random() - 0.5) * 0.4, max: life, size, grow: -size / life * 0.8, r: color[0], g: color[1], b: color[2] });
  }
}
