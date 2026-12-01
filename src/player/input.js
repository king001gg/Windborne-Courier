// Input: keyboard, pointer-lock mouse (sprung virtual stick) and gamepad, merged into one state.
// The brake doubles as the landing key: held it is the brake as ever, tapped twice inside
// DOUBLE_TAP ms it also posts 'Space2' to `pressed` (come in to land; see game/index.js).
const DOUBLE_TAP = 300;

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.stickX = 0;   // mouse stick
    this.stickY = 0;
    this.turn = 0;     // -1 left .. +1 right
    this.pitch = 0;    // -1 dive .. +1 climb
    this.boost = false;
    this.brake = false;
    this.invert = false;
    this.locked = false;
    this.enabled = false;
    this.pressed = new Set(); // edge-triggered keys, consumed by the game
    this.sens = 0.0021;
    this._tap = -1e9;         // when the brake was last tapped (ms)
    this._padBrake = false;   // gamepad buttons last step, for their edges
    this._padTrick = false;
    this._padE = false;
    // walking: movement without the mouse stick, plus raw look deltas for the foot camera
    this.walkX = 0; this.walkY = 0;
    this.mouseDX = 0; this.mouseDY = 0;
    this.lookPadX = 0; this.lookPadY = 0;
    // holding Alt detaches the mouse from steering and feeds a free-look orbit instead
    this.freeLook = false;
    this.freeDX = 0; this.freeDY = 0;

    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.keys.add(e.code);
      this.pressed.add(e.code);
      if (e.code === 'Space') this._tapBrake(e.timeStamp);
      if (this.enabled && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'AltLeft', 'AltRight'].includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === canvas; });
    canvas.addEventListener('click', () => { if (this.enabled && !this.locked) canvas.requestPointerLock?.()?.catch?.(() => {}); });
    window.addEventListener('mousemove', (e) => {
      if (!this.locked || !this.enabled) return;
      if (this.keys.has('AltLeft') || this.keys.has('AltRight')) {
        this.freeDX += e.movementX;
        this.freeDY += e.movementY;
        return;
      }
      this.stickX = Math.max(-1, Math.min(1, this.stickX + e.movementX * this.sens));
      this.stickY = Math.max(-1, Math.min(1, this.stickY + e.movementY * this.sens));
      this.mouseDX += e.movementX;
      this.mouseDY += e.movementY;
    });
    window.addEventListener('mousedown', (e) => { if (this.locked) { if (e.button === 0) this.mouseBoost = true; if (e.button === 2) { this.mouseBrake = true; this.pressed.add('Space'); this._tapBrake(e.timeStamp); } } });
    window.addEventListener('mouseup', (e) => { if (e.button === 0) this.mouseBoost = false; if (e.button === 2) this.mouseBrake = false; });
    window.addEventListener('contextmenu', (e) => { if (this.enabled) e.preventDefault(); });
  }

  /** A tap of the brake at time t (ms): the second of two close together is a double tap. */
  _tapBrake(t) {
    if (t - this._tap < DOUBLE_TAP) { this.pressed.add('Space2'); this._tap = -1e9; } else this._tap = t;
  }

  take(code) {
    if (this.pressed.has(code)) { this.pressed.delete(code); return true; }
    return false;
  }

  update(dt) {
    const k = this.keys;
    let x = 0, y = 0;          // flight: keyboard, mouse stick and gamepad, merged
    let kx = 0, ky = 0;        // walking: keys and the gamepad stick only
    if (k.has('KeyA') || k.has('ArrowLeft')) { x -= 1; kx -= 1; }
    if (k.has('KeyD') || k.has('ArrowRight')) { x += 1; kx += 1; }
    if (k.has('KeyW') || k.has('ArrowUp')) { y -= 1; ky -= 1; }
    if (k.has('KeyS') || k.has('ArrowDown')) { y += 1; ky += 1; }
    // the mouse stick springs back to centre like a self-centring joystick
    const relax = Math.exp(-dt * 2.6);
    this.stickX *= relax; this.stickY *= relax;
    x += this.stickX * 1.6;
    y += -this.stickY * 1.6;
    let boost = k.has('ShiftLeft') || k.has('ShiftRight') || !!this.mouseBoost;
    let brake = k.has('Space') || !!this.mouseBrake;
    this.lookPadX = 0; this.lookPadY = 0;
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) {
      if (!p || !p.connected) continue;
      const dz = (v) => (Math.abs(v) < 0.12 ? 0 : (v - Math.sign(v) * 0.12) / 0.88);
      const px = dz(p.axes[0] || 0), py = -dz(p.axes[1] || 0);
      x += px; y += py; kx += px; ky += py;
      this.lookPadX = dz(p.axes[2] || 0);
      this.lookPadY = dz(p.axes[3] || 0);
      if (p.buttons[7]?.value > 0.3 || p.buttons[0]?.pressed) boost = true;
      const padBrake = p.buttons[6]?.value > 0.3 || !!p.buttons[1]?.pressed;
      if (padBrake) brake = true;
      // the same taps on a pad: brake twice to land (once to take off again), X for the trick
      if (padBrake && !this._padBrake) { this.pressed.add('Space'); this._tapBrake(performance.now()); }
      this._padBrake = padBrake;
      const padTrick = !!p.buttons[2]?.pressed;
      if (padTrick && !this._padTrick) this.pressed.add('KeyQ');
      this._padTrick = padTrick;
      // Y dismounts / mounts on foot
      const padE = !!p.buttons[3]?.pressed;
      if (padE && !this._padE) this.pressed.add('KeyE');
      this._padE = padE;
      break;
    }
    if (this.invert) y = -y;
    this.turn = Math.max(-1, Math.min(1, x));
    this.pitch = Math.max(-1, Math.min(1, y));
    this.walkX = Math.max(-1, Math.min(1, kx));
    this.walkY = Math.max(-1, Math.min(1, ky));
    this.boost = boost;
    this.brake = brake;
    this.freeLook = this.enabled && (k.has('AltLeft') || k.has('AltRight'));
    if (!this.enabled) {
      this.turn = 0; this.pitch = 0; this.boost = false; this.brake = false;
      this.walkX = 0; this.walkY = 0; this.lookPadX = 0; this.lookPadY = 0;
      this.freeLook = false;
    }
  }
}
