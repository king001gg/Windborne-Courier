// F takes a photo of the moment: the HUD blinks out, a white shutter flash runs, and the frame is
// saved as a PNG through a download link.
//
// The capture has to happen in the same task as the WebGL draw (the drawing buffer is cleared once
// the browser composites, since the canvas is created without preserveDrawingBuffer), so take()
// only raises a flag and main.frame calls afterFrame() right after render().
//
// The HUD is DOM, not part of the canvas: it would never appear in the file anyway. It steps out
// for the shutter moment only, as a viewfinder cue.
const pad = (n, w = 2) => String(n).padStart(w, '0');

/** Local time in the name, so a folder of shots sorts by when they were taken. */
function fileName(now = new Date()) {
  return `petalwake-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`
    + `-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}${pad(now.getMilliseconds(), 3)}.png`;
}

export class Photo {
  constructor(game) {
    this.game = game;
    this.pending = false;
    this.busy = false;
    this._hudTimer = 0;
    this._flashTimer = 0;
  }

  /** F was tapped: take the next rendered frame, unless a menu owns the screen or a shot is in flight. */
  take() {
    const g = this.game;
    if (this.pending || this.busy) return false;
    if (g.state !== 'play' || g.paused || g.mapOpen || g.campaign?.uiOpen) return false;
    this.pending = true;
    this._shutter();
    return true;
  }

  /** Called right after render(), while the canvas still holds the frame that was just drawn. */
  afterFrame() {
    if (!this.pending) return;
    this.pending = false;
    this.busy = true;
    const g = this.game, canvas = g.renderer.domElement, name = fileName();
    try {
      canvas.toBlob((blob) => {
        this.busy = false;
        if (!blob) {
          g.toast?.('拍照失败：无法保存画面');
          return;
        }
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        setTimeout(() => g.toast?.('照片已保存'), 380);
      }, 'image/png');
    } catch {
      this.busy = false;
      g.toast?.('拍照失败：浏览器无法保存画面');
    }
  }

  _shutter() {
    const hud = document.getElementById('hud');
    if (hud) {
      hud.classList.add('shutter');
      clearTimeout(this._hudTimer);
      this._hudTimer = setTimeout(() => hud.classList.remove('shutter'), 240);
    }
    const flash = document.getElementById('photoFlash');
    if (flash) {
      flash.classList.remove('on');
      void flash.offsetWidth;              // restart the animation if a shot is taken again
      flash.classList.add('on');
      clearTimeout(this._flashTimer);
      this._flashTimer = setTimeout(() => flash.classList.remove('on'), 460);
    }
  }
}
