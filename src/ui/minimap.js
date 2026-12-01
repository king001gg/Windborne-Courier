// The minimap: a north-up chart of the whole island in the bottom-right of the HUD.
//
// The background is baked once from the terrain heightfield (a stylised chart, not a render).
// Every tick it draws the player's arrow, the towns, and either the active campaign's route
// (start -> objectives, current leg highlighted) or, in free flight, the parcel's destination
// and the nearest wind seed. It is pointer-events:none and lives inside #hud, so P hides it.
const SIZE = 640;
const ACC = 0.06;              // seconds between redraws

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;

function mix(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }

export class Minimap {
  constructor(game) {
    this.game = game;
    this.meta = game.terrain.meta;
    this.world = this.meta.world;
    this.half = this.world / 2;
    this.acc = 0;
    this.big = false;
    this.game.mapOpen = false;

    this.el = document.createElement('div');
    this.el.className = 'hud-map';
    this.el.innerHTML = '<canvas></canvas><span class="map-n">N</span><span class="map-hint">M / Esc 收起</span>';
    this.home = document.querySelector('.hud-right') || document.getElementById('hud') || document.body;
    this.home.appendChild(this.el);

    this.shade = document.createElement('div');
    this.shade.className = 'map-shade';
    this.shade.hidden = true;
    document.body.appendChild(this.shade);

    this.canvas = this.el.querySelector('canvas');
    this.canvas.width = this.canvas.height = SIZE;
    this.ctx = this.canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = true;
    this.bg = this._background();
    this._bindKeys();
  }

  /** M toggles a large, paused map; Escape closes it. */
  _bindKeys() {
    window.addEventListener('keydown', (e) => {
      if (e.repeat || this.game.state !== 'play') return;
      if (e.code === 'KeyM') {
        if (this.big) this.close();
        else if (!this.game.paused) this.open();
      } else if (e.code === 'Escape' && this.big) {
        this.close();
      }
    });
  }

  open() {
    if (this.big || this.game.paused || this.game.state !== 'play') return;
    this.big = true;
    this.home = this.el.parentNode || this.home;
    document.body.appendChild(this.el);
    this.el.classList.add('big');
    this.shade.hidden = false;
    this.game.mapOpen = true;
    this.game.paused = true;
    document.exitPointerLock?.();
    if (this.game.input) {
      this.game.input.pressed?.clear();
      this.game.input.mouseDX = 0;
      this.game.input.mouseDY = 0;
      this.game.input.freeDX = 0;
      this.game.input.freeDY = 0;
    }
    this._draw();
  }

  close() {
    if (!this.big) return;
    this.big = false;
    this.el.classList.remove('big');
    this.shade.hidden = true;
    this.game.mapOpen = false;
    this.game.paused = false;
    this.home?.appendChild(this.el);
    if (this.game.input) {
      this.game.input.pressed?.clear();
      this.game.input.mouseDX = 0;
      this.game.input.mouseDY = 0;
      this.game.input.freeDX = 0;
      this.game.input.freeDY = 0;
    }
    this.game.renderer.domElement.requestPointerLock?.()?.catch?.(() => {});
  }

  // ---------------------------------------------------------------- the chart
  _background() {
    const c = document.createElement('canvas');
    c.width = c.height = SIZE;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(SIZE, SIZE);
    const data = img.data;
    const T = this.game.terrain;

    for (let py = 0; py < SIZE; py++) {
      const z = -this.half + ((py + 0.5) / SIZE) * this.world;
      for (let px = 0; px < SIZE; px++) {
        const x = -this.half + ((px + 0.5) / SIZE) * this.world;
        const h = T.heightAt(x, z);
        let rgb;
        if (h < 0) {
          // sea: deep blue offshore, paler over the shallows
          const d = clamp(-h / 90, 0, 1);
          rgb = mix([82, 142, 170], [30, 68, 96], d);
        } else {
          // land: sand at the waterline, meadow, upland, rock
          if (h < 2.5) rgb = [214, 198, 160];
          else if (h < 32) rgb = [168, 194, 126];
          else if (h < 120) rgb = [124, 156, 94];
          else if (h < 240) rgb = [154, 149, 118];
          else rgb = [188, 181, 162];
          // a little relief, as if the chart were lit from the north-west
          const hx = T.heightAt(x + 12, z), hz = T.heightAt(x, z + 12);
          const shade = clamp(1 + (h - (hx + hz) * 0.5) * 0.012, 0.82, 1.18);
          rgb = [rgb[0] * shade, rgb[1] * shade, rgb[2] * shade];
        }
        const i = (py * SIZE + px) * 4;
        data[i] = rgb[0]; data[i + 1] = rgb[1]; data[i + 2] = rgb[2]; data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    // a soft vignette so the round frame sits in the HUD rather than on top of it
    const g = ctx.createRadialGradient(SIZE / 2, SIZE / 2, SIZE * 0.28, SIZE / 2, SIZE / 2, SIZE * 0.54);
    g.addColorStop(0, 'rgba(5,12,24,0)');
    g.addColorStop(1, 'rgba(5,12,24,0.34)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, SIZE, SIZE);
    return c;
  }

  _xy(x, z) {
    return [((x + this.half) / this.world) * SIZE, ((z + this.half) / this.world) * SIZE];
  }

  _dot(x, y, r, fill, ring = 'rgba(5,12,24,0.75)') {
    const c = this.ctx;
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2);
    c.fillStyle = fill; c.fill();
    if (ring) { c.lineWidth = 3; c.strokeStyle = ring; c.stroke(); }
  }

  _routeLine(points, style, width) {
    if (points.length < 2) return;
    const c = this.ctx;
    c.beginPath();
    points.forEach((p, i) => {
      const [x, y] = this._xy(p.x, p.z);
      if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
    });
    c.lineWidth = width; c.strokeStyle = style; c.lineCap = 'round'; c.lineJoin = 'round';
    c.stroke();
  }

  _drawTarget(x, y, time) {
    const c = this.ctx;
    const pulse = 0.65 + 0.35 * Math.sin(time * 4.2);
    c.beginPath(); c.arc(x, y, 13 + pulse * 8.4, 0, Math.PI * 2);
    c.strokeStyle = `rgba(255,211,107,${0.18 + pulse * 0.42})`;
    c.lineWidth = 3.2; c.stroke();
    this._dot(x, y, 8.2, '#ffd36b');
  }

  _draw() {
    const c = this.ctx, g = this.game, f = g.flight, t = g.time || 0;
    c.clearRect(0, 0, SIZE, SIZE);
    c.drawImage(this.bg, 0, 0, SIZE, SIZE);

    // towns: small pale marks to hold the eye
    for (const town of this.meta.towns || []) {
      if (town.id === 'fields') continue;
      const [x, y] = this._xy(town.x, town.z);
      this._dot(x, y, 6.4, 'rgba(255,248,236,0.88)', 'rgba(5,12,24,0.85)');
    }

    const [px, py] = this._xy(f.pos.x, f.pos.z);
    const route = g.campaign?.mapRoute?.();
    if (route && route.points.length) {
      // the whole route, and the current leg from the player to the next objective
      this._routeLine(route.points, 'rgba(5,12,24,0.7)', 10.8);
      this._routeLine(route.points, 'rgba(255,211,107,0.8)', 5);
      for (const p of route.points) {
        const [x, y] = this._xy(p.x, p.z);
        if (p.done) this._dot(x, y, 5.6, 'rgba(255,248,236,0.38)', null);
        else this._dot(x, y, 6.6, 'rgba(255,248,236,0.85)');
      }
      if (route.current) {
        const [tx, ty] = this._xy(route.current.x, route.current.z);
        c.setLineDash([10, 12]);
        c.beginPath(); c.moveTo(px, py); c.lineTo(tx, ty);
        c.lineWidth = 3.4; c.strokeStyle = 'rgba(255,211,107,0.65)'; c.stroke();
        c.setLineDash([]);
        this._drawTarget(tx, ty, t);
      }
    } else {
      // free flight / between missions: the parcel and the nearest seed
      const target = g.gameplay?.courier?.target;
      if (target) {
        const [tx, ty] = this._xy(target.pos.x, target.pos.z);
        c.setLineDash([10, 12]);
        c.beginPath(); c.moveTo(px, py); c.lineTo(tx, ty);
        c.lineWidth = 3.4; c.strokeStyle = 'rgba(255,211,107,0.62)'; c.stroke();
        c.setLineDash([]);
        this._drawTarget(tx, ty, t);
      }
      const near = g.seeds?.nearest(f.pos);
      if (near) {
        const [sx, sy] = this._xy(near.seed.x, near.seed.z);
        this._dot(sx, sy, 5.2, 'rgba(255,236,160,0.95)', 'rgba(5,12,24,0.6)');
      }
    }

    // the player's arrow, north-up
    const a = Math.atan2(f.fwd.x, -f.fwd.z);
    c.save();
    c.translate(px, py);
    c.rotate(a);
    c.beginPath();
    c.moveTo(0, -26); c.lineTo(13, 16); c.lineTo(0, 8); c.lineTo(-13, 16); c.closePath();
    c.fillStyle = '#fff8ec'; c.fill();
    c.lineWidth = 3.6; c.strokeStyle = 'rgba(5,12,24,0.9)'; c.stroke();
    c.restore();
  }

  update(dt) {
    this.acc += dt;
    if (this.acc < ACC) return;
    this.acc = 0;
    this._draw();
  }
}
