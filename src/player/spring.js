// A tiny critically-ish damped spring for secondary motion (backpack, broom, camera bits).
// Pure math, no animation library: x'' = (target - x) * k - x' * c.
export class Spring {
  constructor(k = 60, c = 11) {
    this.k = k;
    this.c = c;
    this.x = 0;
    this.v = 0;
  }

  update(target, dt) {
    const step = Math.min(Math.max(dt, 0), 0.05);
    this.v += ((target - this.x) * this.k - this.v * this.c) * step;
    this.x += this.v * step;
    return this.x;
  }

  reset(x = 0) {
    this.x = x;
    this.v = 0;
  }
}
