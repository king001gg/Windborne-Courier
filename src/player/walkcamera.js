// Third-person camera for walking: mouse/right-stick orbit, a short boom, and a ground/roof
// collision that keeps the view from sinking into the hillside or a building.
import * as THREE from 'three';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export class WalkCamera {
  constructor(game) {
    this.game = game;
    this.camera = game.camera;
    this.yaw = 0;
    this.pitch = -0.14;          // negative looks down, so the camera sits above her
    this.moveYaw = 0;            // movement basis; frozen while Alt free-looking
    this.free = false;
    this.fovOut = 60;
    this._dir = new THREE.Vector3();
  }

  reset(yaw) {
    this.yaw = yaw;
    this.pitch = -0.14;
    this.moveYaw = yaw;
    this.free = false;
    this.fovOut = 60;
    const i = this.game.input;
    if (i) { i.mouseDX = 0; i.mouseDY = 0; i.freeDX = 0; i.freeDY = 0; }
  }

  /** Consume mouse/right-stick look before the walker decides where to go. */
  look(dt, input) {
    const sens = input.sens || 0.0021;
    if (input.freeLook) {
      if (!this.free) { this.free = true; this.moveYaw = this.yaw; }
      this.yaw += (input.freeDX || 0) * sens + (input.lookPadX || 0) * 2.4 * dt;
      this.pitch = clamp(
        this.pitch - (input.freeDY || 0) * sens - (input.lookPadY || 0) * 1.8 * dt,
        -1.05, 0.45,
      );
      input.freeDX = 0;
      input.freeDY = 0;
      input.mouseDX = 0;         // drop anything that arrived before Alt went down
      input.mouseDY = 0;
      return;
    }
    this.free = false;
    this.yaw += input.mouseDX * sens + (input.lookPadX || 0) * 2.4 * dt;
    this.pitch = clamp(
      this.pitch - input.mouseDY * sens - (input.lookPadY || 0) * 1.8 * dt,
      -1.05, 0.45,
    );
    input.mouseDX = 0;
    input.mouseDY = 0;
    this.moveYaw = this.yaw;
  }

  follow(dt, walk) {
    const g = this.game;
    const tx = walk.pos.x, ty = walk.pos.y + 1.5, tz = walk.pos.z;
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const dx = Math.sin(this.yaw) * cp, dy = sp, dz = -Math.cos(this.yaw) * cp;
    let dist = 4.8;

    // keep the boom out of the ground, roofs and buildings
    for (let i = 1; i <= 10; i++) {
      const d = 4.8 * (i / 10);
      const x = tx - dx * d, y = ty - dy * d, z = tz - dz * d;
      const floor = g.flight.coverAt(x, z, g.time) + 0.35;
      if (y < floor) { dist = Math.max(0.9, d - 0.5); break; }
    }
    let cx = tx - dx * dist, cy = ty - dy * dist, cz = tz - dz * dist;
    const floor = g.flight.coverAt(cx, cz, g.time) + 0.3;
    if (cy < floor) cy = floor;

    this.camera.position.set(cx, cy, cz);
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(tx, ty, tz);
    this.fovOut = 60;
  }
}
