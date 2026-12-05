import {
  ADS_SPEED_MULT, CROUCH_EYE_HEIGHT, CROUCH_SPEED, DOWNED_EYE_HEIGHT, DOWNED_SPEED, EYE_HEIGHT, GRAVITY, JUMP_SPEED,
  PLAYER_CROUCH_HEIGHT, PLAYER_HEIGHT, PLAYER_RADIUS, SPRINT_SPEED, STEP_HEIGHT, WALK_SPEED,
} from '../../shared/constants';
import type { World } from '../../shared/world';

export interface MoveInput {
  fwd: number; right: number; // -1..1
  jump: boolean;
  crouch: boolean;
  sprint: boolean;
  ads: boolean;
  downed: boolean;
  speedMult: number;
  weaponMoveMult: number;
  frozen: boolean;
}

/**
 * Client-side predicted first-person movement. Uses the shared World collision so prediction
 * matches what the authoritative server will accept.
 */
export class PlayerController {
  x = 0; y = 0; z = 0;
  vx = 0; vz = 0; vy = 0;
  yaw = 0; pitch = 0;
  grounded = true;
  crouching = false;
  sprinting = false;
  eye = EYE_HEIGHT;
  /** smoothed vertical offset applied to the camera when stepping up stairs/props */
  stepSmooth = 0;
  bobPhase = 0;
  bobAmount = 0;
  private stepDist = 0;
  onFootstep: ((run: boolean) => void) | null = null;
  onLand: ((speed: number) => void) | null = null;

  constructor(private world: World) {}

  teleport(x: number, y: number, z: number) {
    this.x = x; this.y = y; this.z = z;
    this.vx = this.vz = this.vy = 0;
    this.stepSmooth = 0;
  }

  get speed() { return Math.hypot(this.vx, this.vz); }

  update(dt: number, inp: MoveInput) {
    const w = this.world;
    // crouch / stand (stand only if there's headroom)
    if (inp.crouch || inp.downed) this.crouching = true;
    else if (this.crouching) {
      const ceil = w.ceilAt(this.x, this.z);
      if (ceil <= 0 || ceil - this.y > PLAYER_HEIGHT + 0.05) this.crouching = false;
    }
    const moving = Math.abs(inp.fwd) + Math.abs(inp.right) > 0.01;
    this.sprinting = inp.sprint && moving && inp.fwd > 0.2 && !this.crouching && !inp.ads && !inp.downed && !inp.frozen;
    let speed = inp.downed ? DOWNED_SPEED : this.crouching ? CROUCH_SPEED : this.sprinting ? SPRINT_SPEED : WALK_SPEED;
    if (inp.ads && !inp.downed) speed *= ADS_SPEED_MULT;
    speed *= inp.speedMult * inp.weaponMoveMult;
    if (inp.frozen) speed = 0;

    // desired velocity in world space (camera looks down -Z at yaw 0)
    let fx = inp.fwd, rx = inp.right;
    const len = Math.hypot(fx, rx);
    if (len > 1) { fx /= len; rx /= len; }
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    const wx = (-sy * fx + cy * rx) * speed;
    const wz = (-cy * fx - sy * rx) * speed;
    const accel = this.grounded ? 14 : 2.5;
    const k = Math.min(1, accel * dt);
    this.vx += (wx - this.vx) * k;
    this.vz += (wz - this.vz) * k;

    if (inp.jump && this.grounded && !this.crouching && !inp.downed && !inp.frozen) {
      this.vy = JUMP_SPEED;
      this.grounded = false;
    }
    this.vy -= GRAVITY * dt;

    const height = this.crouching ? PLAYER_CROUCH_HEIGHT : PLAYER_HEIGHT;
    const prevY = this.y;
    // integrate horizontally in sub-steps to avoid tunnelling
    const steps = Math.max(1, Math.ceil((Math.hypot(this.vx, this.vz) * dt) / 0.25));
    const body = { x: this.x, y: this.y, z: this.z };
    for (let s = 0; s < steps; s++) {
      body.x += (this.vx * dt) / steps;
      body.z += (this.vz * dt) / steps;
      w.collide(body, PLAYER_RADIUS, height, STEP_HEIGHT);
    }
    // vertical
    body.y += this.vy * dt;
    const ground = w.groundAt(body.x, body.z, prevY, PLAYER_RADIUS, STEP_HEIGHT);
    const wasGrounded = this.grounded;
    if (body.y <= ground) {
      if (!wasGrounded && this.vy < -4) this.onLand?.(-this.vy);
      // stepping up: smooth the camera
      if (wasGrounded && ground > prevY + 0.02) this.stepSmooth -= ground - prevY;
      body.y = ground;
      this.vy = 0;
      this.grounded = true;
    } else if (wasGrounded && this.vy <= 0 && body.y - ground < STEP_HEIGHT && body.y - ground > 0.001) {
      // stick to the ground when walking down stairs
      this.stepSmooth += body.y - ground;
      body.y = ground;
      this.vy = 0;
      this.grounded = true;
    } else {
      this.grounded = false;
    }
    const ceil = w.ceilAt(body.x, body.z);
    if (ceil > 0 && body.y + height > ceil) {
      body.y = Math.max(ground, ceil - height);
      if (this.vy > 0) this.vy = 0;
    }
    // actual velocity after collision
    if (dt > 0) {
      this.vx = (body.x - this.x) / dt;
      this.vz = (body.z - this.z) / dt;
    }
    this.x = body.x; this.y = body.y; this.z = body.z;
    this.stepSmooth *= Math.max(0, 1 - dt * 12);

    const targetEye = inp.downed ? DOWNED_EYE_HEIGHT : this.crouching ? CROUCH_EYE_HEIGHT : EYE_HEIGHT;
    this.eye += (targetEye - this.eye) * Math.min(1, dt * 10);

    // head bob & footsteps
    const sp = this.speed;
    if (this.grounded && sp > 0.5) {
      this.bobPhase += dt * (this.sprinting ? 11.5 : 8.4) * Math.min(1, sp / 3);
      this.stepDist += sp * dt;
      const stride = this.sprinting ? 2.3 : this.crouching ? 1.2 : 1.8;
      if (this.stepDist > stride) { this.stepDist = 0; this.onFootstep?.(this.sprinting); }
    }
    const targetBob = this.grounded ? Math.min(1, sp / WALK_SPEED) * (inp.ads ? 0.25 : 1) : 0;
    this.bobAmount += (targetBob - this.bobAmount) * Math.min(1, dt * 8);
  }

  /** camera offsets from head bob (x sideways, y vertical) */
  bob(): { x: number; y: number; roll: number } {
    const a = this.bobAmount * (this.sprinting ? 1.4 : 1);
    return {
      x: Math.sin(this.bobPhase) * 0.035 * a,
      y: -Math.abs(Math.cos(this.bobPhase)) * 0.05 * a + 0.025 * a,
      roll: Math.sin(this.bobPhase) * 0.006 * a,
    };
  }
}
