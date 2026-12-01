// On foot: a simple third-person character controller used after landing a pad or hovering low.
//
// The seated broom/rider is the `rider.tilt` group; the standing model (which holds its own broom)
// is a sibling shown by rider.off.on. A walker drives the flight state as a player proxy so the
// HUD, minimap, journal, courier and campaign all follow the same position, while the walk camera
// takes over from the chase camera. The flight model itself is skipped in main.advance while
// walking; E mounts again and puts the broom back under her at the current spot.
import * as THREE from 'three';
import { Spring } from './spring.js';
import { U } from '../core/ctx.js';

const RADIUS = 0.36;       // m: body radius for prop collision
const STEP = 0.45;         // m: the tallest step she can walk up
const DROP = 0.75;         // m: walk down this much without becoming airborne
const GRAV = 24;
const JUMP = 6.4;
const WALK = 4.2;
const RUN = 7.4;
const SLOPE = 0.55;        // min terrain normal.y she can climb
const COYOTE = 0.12;

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export class Walk {
  constructor(game) {
    this.game = game;
    this.active = false;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.grounded = false;
    this.coyote = 0;
    this.moving = false;
    this.phase = 0;
    this._n = new THREE.Vector3();
    // secondary motion: the heavy pack lags on acceleration/turns, the broom swings in the hand
    this.packX = new Spring(55, 11);
    this.packY = new Spring(70, 12);
    this.broomX = new Spring(42, 10);
    this.broomY = new Spring(58, 11);
    this.slope = new THREE.Vector2();
    this._lastVX = 0;
    this._lastVZ = 0;
    this._lastYaw = 0;
  }

  /** Can she get off the broom here? Landed pad, or a low, slow hover over solid ground. */
  canStart() {
    const g = this.game, L = g.gameplay?.landing, f = g.flight;
    if (!L || !f || !g.rider?.standing) return false;
    if (g.state !== 'play' || g.paused || g.mapOpen || g.campaign?.uiOpen) return false;
    if (g.mode === 'campaign' && g.campaign?.active) return false;
    if (L.state === 'landed' && L.pad) return true;
    if (L.state !== 'fly') return false;
    return f.agl < 6 && f.speed < 20 && this._standable(f.pos.x, f.pos.z) && this._slopeOk(f.pos.x, f.pos.z);
  }

  start() {
    if (!this.canStart()) return false;
    const g = this.game, L = g.gameplay.landing, f = g.flight;
    let x, z, y, yaw;
    if (L.state === 'landed' && L.pad) {
      const pad = L.pad;
      x = pad.pos.x; z = pad.pos.z; y = pad.pos.y; yaw = pad.yaw || f.yaw;
      L.abort();                          // let go of the pad, auto and seated pose
    } else {
      x = f.pos.x; z = f.pos.z; y = this._groundAt(x, z); yaw = f.yaw;
    }

    this.active = true;
    U.uWalk.value = 1;
    this.pos.set(x, y, z);
    this.vel.set(0, 0, 0);
    this.yaw = yaw;
    this.grounded = true;
    this.coyote = 0;
    this.moving = false;
    this.phase = 0;
    this._lastVX = 0; this._lastVZ = 0; this._lastYaw = yaw;
    this.packX.reset(); this.packY.reset(); this.broomX.reset(); this.broomY.reset();
    this.slope.set(0, 0);
    this._snapFlight();

    const r = g.rider;
    r.off.on = true;
    r.off.y = 0;
    r.off.sy = 1;
    r.off.walk = 0;
    r.off.phase = 0;
    if (r.standing) {
      const u = r.standing.uniforms;
      u.uWalkPhase.value = 0;
      u.uWalkAmp.value = 0;
      u.uWalkPack.value.set(0, 0);
      u.uWalkBroom.value.set(0, 0);
      u.uWalkSlope.value.set(0, 0);
    }
    g.chase?.release?.(0.5);
    g.walkCamera?.reset(f.yaw);
    if (g.input) {
      g.input.mouseDX = 0; g.input.mouseDY = 0;
      g.input.freeDX = 0; g.input.freeDY = 0;
      g.input.pressed?.clear();
    }
    g.hud?.trick?.('');
    g.toast?.('下地走路 · E 骑上扫帚');
    return true;
  }

  /** Back on the broom at the current spot. */
  stop() {
    if (!this.active) return;
    const g = this.game, f = g.flight, r = g.rider;
    this.active = false;
    U.uWalk.value = 0;
    r.off.on = false;
    r.off.walk = 0;
    r.off.phase = 0;
    r.off.y = 0;
    r.off.sy = 1;
    this.packX.reset(); this.packY.reset(); this.broomX.reset(); this.broomY.reset();
    if (r.standing) {
      const u = r.standing.uniforms;
      u.uWalkAmp.value = 0;
      u.uWalkPhase.value = 0;
      u.uWalkPack.value.set(0, 0);
      u.uWalkBroom.value.set(0, 0);
      u.uWalkSlope.value.set(0, 0);
    }
    f.place(this.pos.x, this.pos.z, 2.0, (this.yaw * 180) / Math.PI);
    // flight.place uses the terrain only; lift the broom over a roof/terrace as well
    const cover = f.coverAt(this.pos.x, this.pos.z, g.time);
    if (f.pos.y < cover + 2) {
      f.pos.y = cover + 2;
      f.surfaceY = cover;
      f.agl = 2;
    }
    f.speed = 28;
    f.vel.copy(f.fwd).multiplyScalar(f.speed);
    g.chase.mode = 0;
    g.chase.snap?.();
    g.fov = 64;
    g.input?.pressed?.clear();
    g.hud?.prompt(null);
    g.toast?.('骑上扫帚 · Shift 加速');
  }

  /** Called when something else takes the player (mission start, debug fly). */
  cancel() {
    if (!this.active) return;
    this.active = false;
    U.uWalk.value = 0;
    const r = this.game.rider;
    r.off.on = false;
    r.off.walk = 0;
    r.off.phase = 0;
    r.off.y = 0;
    r.off.sy = 1;
    this.packX.reset(); this.packY.reset(); this.broomX.reset(); this.broomY.reset();
    if (r.standing) {
      const u = r.standing.uniforms;
      u.uWalkAmp.value = 0;
      u.uWalkPhase.value = 0;
      u.uWalkPack.value.set(0, 0);
      u.uWalkBroom.value.set(0, 0);
      u.uWalkSlope.value.set(0, 0);
    }
  }

  update(dt, input, camYaw) {
    if (!this.active) return;
    if (input.take?.('KeyE')) { this.stop(); return; }

    let mx = input.walkX || 0;
    let mz = -(input.walkY || 0);
    const mag = Math.hypot(mx, mz);
    if (mag > 1) { mx /= mag; mz /= mag; }
    const run = !!input.boost;
    const speed = run ? RUN : WALK;
    const sy = Math.sin(camYaw), cy = Math.cos(camYaw);
    const wx = sy * mz + cy * mx;
    const wz = -cy * mz + sy * mx;
    const target = mag > 0.05 ? speed : 0;
    const k = Math.min(1, dt * (this.grounded ? 17 : 4));
    this.vel.x += (wx * target - this.vel.x) * k;
    this.vel.z += (wz * target - this.vel.z) * k;
    if (mag > 0.05) this.yaw = Math.atan2(wx, -wz);   // (camYaw is frozen during Alt free-look)

    if (input.take?.('Space') && (this.grounded || this.coyote > 0)) {
      this.vel.y = JUMP;
      this.grounded = false;
      this.coyote = 0;
    }
    if (this.coyote > 0) this.coyote -= dt;

    const nx = this.pos.x + this.vel.x * dt;
    const nz = this.pos.z + this.vel.z * dt;
    if (this._step(nx, nz)) { /* moved */ }
    else if (this._step(nx, this.pos.z)) this.vel.z = 0;
    else if (this._step(this.pos.x, nz)) this.vel.x = 0;
    else { this.vel.x = 0; this.vel.z = 0; }

    // trees, boulders, the lighthouse: slide out of anything she has walked into
    const f = this.game.flight;
    if (f.props && f.props.collide(this.pos, RADIUS, this._n)) {
      const d = this.vel.x * this._n.x + this.vel.z * this._n.z;
      if (d < 0) { this.vel.x -= this._n.x * d; this.vel.z -= this._n.z * d; }
    }

    this._vertical(dt);
    this.moving = this.grounded && Math.hypot(this.vel.x, this.vel.z) > 0.35;
    this._snapFlight();

    const r = this.game.rider;
    r.off.on = true;
    r.off.y = 0;
    r.off.sy = 1;
    let amp = 0;
    if (r.standing) {
      const u = r.standing.uniforms;
      const target = this.moving ? 1 : 0;
      u.uWalkAmp.value += (target - u.uWalkAmp.value) * Math.min(1, dt * 9);
      amp = u.uWalkAmp.value;
      // stride length is in metres per full two-step cycle: phase speed follows ground speed
      const stride = run ? 2.3 : 1.7;
      const hs = Math.hypot(this.vel.x, this.vel.z);
      this.phase += dt * (hs / stride) * Math.PI * 2 * Math.max(0.15, amp);
      u.uWalkPhase.value = this.phase;
    } else {
      const stride = run ? 2.3 : 1.7;
      const hs = Math.hypot(this.vel.x, this.vel.z);
      this.phase += dt * (hs / stride) * Math.PI * 2 * (this.moving ? 1 : 0);
      amp = this.moving ? 1 : 0;
    }
    r.off.phase = this.phase;
    r.off.walk = amp;

    // secondary springs: local acceleration and turn rate drive the pack and broom lag
    const tc = Math.min(dt, 0.05);
    const ax = (this.vel.x - this._lastVX) / Math.max(tc, 1e-4);
    const az = (this.vel.z - this._lastVZ) / Math.max(tc, 1e-4);
    this._lastVX = this.vel.x; this._lastVZ = this.vel.z;
    const fx = Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    const rx = Math.cos(this.yaw), rz = Math.sin(this.yaw);
    const af = ax * fx + az * fz;         // forward acceleration
    const al = ax * rx + az * rz;         // lateral acceleration
    const turn = clamp(Math.atan2(Math.sin(this.yaw - this._lastYaw), Math.cos(this.yaw - this._lastYaw)) / Math.max(tc, 1e-4), -4, 4);
    this._lastYaw = this.yaw;
    const pX = this.packX.update(-al * 0.006 - turn * 0.004, tc);
    const pY = this.packY.update(af * 0.004, tc);
    const bX = this.broomX.update(-al * 0.010 - turn * 0.008, tc);
    const bY = this.broomY.update(af * 0.008, tc);

    // the local cross-slope of the ground under her, for a cheap ankle fit
    const T = this.game.terrain;
    T.normalAt(this.pos.x, this.pos.z, this._n, 1.5);
    const gradR = clamp(-(this._n.x * rx + this._n.z * rz) / Math.max(this._n.y, 0.4), -1.5, 1.5);
    this.slope.set(gradR, 0);

    if (r.standing) {
      const u = r.standing.uniforms;
      u.uWalkPack.value.set(pX, pY);
      u.uWalkBroom.value.set(bX, bY);
      u.uWalkSlope.value.set(gradR, 0);
    }
  }

  _step(nx, nz) {
    if (this._water(nx, nz) || !this._slopeOk(nx, nz)) return false;
    const surf = this._groundAt(nx, nz);
    if (this.grounded) {
      const rise = surf - this.pos.y;
      if (rise > STEP) return false;
      this.pos.x = nx;
      this.pos.z = nz;
      if (surf < this.pos.y - DROP) {
        this.grounded = false;
        this.coyote = COYOTE;
      } else {
        this.pos.y = surf;
        this.vel.y = 0;
      }
    } else {
      // in the air: a wall or roof above the feet is still solid; a low wall can be jumped over
      if (surf > this.pos.y + 0.05) return false;
      this.pos.x = nx;
      this.pos.z = nz;
    }
    return true;
  }

  _vertical(dt) {
    const surf = this._groundAt(this.pos.x, this.pos.z);
    if (this.grounded) {
      this.pos.y = surf;
      this.vel.y = 0;
      return;
    }
    this.vel.y -= GRAV * dt;
    this.pos.y += this.vel.y * dt;
    if (this.pos.y <= surf) {
      if (!this._standable(this.pos.x, this.pos.z)) {
        // no swimming: a splash and the broom back under her, no fail
        this.game.toast?.('落水了——回到扫帚');
        this.stop();
        return;
      }
      this.pos.y = surf;
      this.vel.y = 0;
      this.grounded = true;
      this.coyote = 0;
    }
  }

  _groundAt(x, z) {
    return this.game.flight.coverAt(x, z, this.game.time);
  }

  _standable(x, z) {
    const g = this.game, f = g.flight, T = g.terrain;
    const h = T.heightAt(x, z);
    const s = f.solid ? f.solid.heightAt(x, z) : -1e9;
    if (s > h + 0.3) return true;                 // a pier, quay or roof above the sea
    const r = f.river ? f.river.levelAt(x, z) : -1e9;
    return h >= 0.05 && !(r > h + 0.1);           // not the open sea or a full river
  }

  _water(x, z) { return !this._standable(x, z); }

  _slopeOk(x, z) {
    const f = this.game.flight, T = this.game.terrain;
    const h = T.heightAt(x, z);
    const s = f.solid ? f.solid.heightAt(x, z) : -1e9;
    if (s > h + 0.4) return true;                 // a built floor/roof
    T.normalAt(x, z, this._n, 1.5);
    return this._n.y >= SLOPE;
  }

  /** The flight state is the shared player position for the HUD, map, journal and campaign. */
  _snapFlight() {
    const f = this.game.flight;
    f.pos.copy(this.pos);
    f.yaw = this.yaw;
    // a slight forward lean and side sway while moving; the legs/arms do the rest
    f.pitch = this.moving ? -0.035 : 0;
    f.roll = this.moving ? Math.sin(this.phase) * 0.012 : 0;
    f.speed = Math.hypot(this.vel.x, this.vel.z);
    f.boosting = 0;
    f.vel.set(this.vel.x, 0, this.vel.z);
    f.fwd.set(Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    f.agl = 0;
    f.surfaceY = this.pos.y;
    f.overWater = false;
    f.turnRate = 0;
    f.pitchRate = 0;
    f.accel.set(0, 0, 0);
    f.bob = 0;
    f.bobV = 0;
    f.touchdown = 0;
  }
}
