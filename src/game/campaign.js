// 信使生涯: chapter/mission flow layered over the free-flight game.
//
// The campaign owns the mission state (brief, timer, objectives, checkpoints, stars and results),
// the route book and the soft region gate. It uses the existing Gameplay for pads, landing and the
// HUD, and reuses Journal/treasures, the kickflip unlock and the whole world. Free exploration
// never constructs a campaign flow; it keeps the current endless courier.
import { CHAPTERS, CHAPTER_BY_ID, MISSIONS, regionCircles } from '../missions/index.js';

const SAVE_KEY = 'petalwake.campaign.v1';
const FREE_KEY = 'petalwake.free.v1';
const CAMPAIGN_AIRSPACE = regionCircles(new Set(CHAPTERS.filter(c => c.ready).map(c => c.id)));
const emptyProgress = () => ({ version: 1, unlocked: ['prologue'], missions: {}, challenges: {}, completed: false });
const LOW_LAND = 6;          // m: "low" over land
const LOW_WATER = 3;         // m: "low" over water
const HARD_TOUCH = 0.1;      // m/s: a touchdown counts as a hard landing above this
const WIND_WARN = 4;         // s between warnings

const el = (tag, cls, html) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
};
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const fmt = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
const starsText = (n) => '★'.repeat(clamp(n | 0, 0, 3)) + '☆'.repeat(3 - clamp(n | 0, 0, 3));

export class Campaign {
  constructor(game) {
    this.game = game;
    this.debug = new URLSearchParams(location.search).has('debug');
    this.active = false;
    this.mission = null;
    this.run = null;
    this.uiOpen = false;
    this.targetPad = null;
    this.targetPlace = null;
    this._targetKey = null;
    this.checkpoint = null;
    this.finishT = 0;
    this.windWarn = 0;
    this._hudAcc = 0;
    this._routeChapter = null;
    this._briefMission = null;
    this.results = null;
    this._resetDialogState = null;

    this.progress = this._load();
    this.unlocked = new Set(this.progress.unlocked.filter((id) => CHAPTER_BY_ID[id]));
    this.unlocked.add('prologue');

    this._buildUI();
    this._bindKeys();
    this._refreshTitleInfo();
  }

  // ------------------------------------------------------------------ progress and mode entry
  _load() {
    const fallback = emptyProgress();
    try {
      const raw = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
      if (!raw || typeof raw !== 'object') return fallback;
      return {
        version: 1,
        unlocked: Array.isArray(raw.unlocked) ? raw.unlocked : ['prologue'],
        missions: raw.missions && typeof raw.missions === 'object' ? raw.missions : {},
        challenges: raw.challenges && typeof raw.challenges === 'object' ? raw.challenges : {},
        completed: !!raw.completed,
      };
    } catch { return fallback; }
  }

  _save() {
    this.progress.unlocked = [...this.unlocked];
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.progress)); } catch { /* session only */ }
  }

  /** The first unlocked, ready chapter that is not complete; the last ready chapter otherwise. */
  get currentChapter() {
    const ready = CHAPTERS.filter((c) => c.ready);
    return ready.find((c) => this.unlocked.has(c.id) && !this.chapterComplete(c)) || ready[ready.length - 1] || CHAPTERS[0];
  }

  titleInfo() {
    if (!Object.keys(this.progress.missions).length) return '新的旅程';
    if (this.progress.completed) return '重游任务';
    return `继续 · ${this.currentChapter.title}`;
  }

  _refreshTitleInfo() {
    const e = document.getElementById('campaignInfo');
    if (e) e.textContent = this.titleInfo();
  }

  /** Enter campaign mode from the title screen. */
  enter(chooseLevel = false) {
    this.game.mode = 'campaign';
    this.active = false;
    this.mission = null;
    this.run = null;
    this._placeAtChapterStart();
    this._resumeCourier();
    this._refreshTitleInfo();
    if (!chooseLevel && !Object.keys(this.progress.missions).length) this.openBrief('0-1');
    else this.openRouteBook(false);
  }

  // ------------------------------------------------------------------ references
  get hud() { return this.game.gameplay?.hud; }
  pads() { return this.game.gameplay?.pads || []; }
  findPad(ref) {
    if (!ref) return null;
    return this.pads().find((p) => p.townId === ref.town && p.building === ref.building) || null;
  }
  placeById(id) { return this.game.places?.byId?.get(id) || null; }
  padName(ref) { const p = this.findPad(ref); return p ? p.name : `${ref?.town || '?'}/${ref?.building || '?'}`; }
  placeName(id) { const p = this.placeById(id); return p ? p.def.name : id; }
  missionById(id) { return MISSIONS[id] || null; }

  _placeAtChapterStart() {
    const ch = this.currentChapter;
    const first = ch.missions && ch.missions[0];
    const m = first && MISSIONS[first];
    const pad = m && this.findPad(m.start);
    if (pad) {
      if (this.game.chase) this.game.chase.mode = 2;    // a wide, scenic view behind the menu
      this._placeAbove(pad, 80);
    }
  }

  _placeAbove(pad, agl = 12) {
    if (!pad) return;
    const yaw = ((pad.yaw || 0) * 180) / Math.PI;
    this.game.fly(pad.pos.x, pad.pos.z, agl, yaw, 28);
    this.game.flight.gust = 1;
    // the game may pause on the next line (route book / brief): settle the chase camera now
    const g = this.game;
    if (g.chase && g.flight) {
      const surf = (x, z) => g.flight.surfaceAt(x, z, g.time);
      for (let i = 0; i < 8; i++) g.chase.update(1 / 60, g.time, surf);
      g.fov = g.chase.fovOut;
      g.camera.fov = g.fov;
      g.camera.updateProjectionMatrix();
    }
  }

  /** All ready chapters are playable; completed records still track genuine progress. */
  courierPads(pads) {
    if (this.game.mode !== 'campaign') return pads;
    const circles = CAMPAIGN_AIRSPACE;
    return pads.filter((p) => circles.some((c) => Math.hypot(p.pos.x - c.x, p.pos.z - c.z) <= c.r));
  }

  _resetWorld() {
    const g = this.game;
    if (g.gameplay?.landing?.busy) g.gameplay.landing.abort();
    if (g.gameplay) g.gameplay.hush = 0;
    g.seeds?.reset?.();
    g.strip?.clear?.();
  }

  restartMission() {
    const id = this.results?.mission?.id || this.mission?.id;
    return id ? this.startMission(id) : false;
  }

  requestProgressReset() {
    if (this.resetDialog.open) return false;
    this._resetDialogState = { paused: this.game.paused, uiOpen: this.uiOpen, focus: document.activeElement };
    this.uiOpen = true;
    this._pause(true);
    this.resetDialog.showModal();
    this.resetCancel.focus();
    return true;
  }

  cancelProgressReset() {
    if (!this.resetDialog.open) return false;
    this.resetDialog.close();
    const previous = this._resetDialogState;
    this._resetDialogState = null;
    if (previous) {
      this.uiOpen = previous.uiOpen;
      this._pause(previous.paused);
      previous.focus?.focus?.();
    }
    return true;
  }

  confirmProgressReset() {
    if (!this.resetDialog.open || !this._resetDialogState) return false;
    this.resetDialog.close();
    this._resetDialogState = null;
    this._rememberFreeSpot();
    this.game.mode = 'campaign';
    this.progress = emptyProgress();
    this.unlocked = new Set(this.progress.unlocked);
    this.active = false;
    this.mission = null;
    this.run = null;
    this.results = null;
    this.checkpoint = null;
    this.finishT = 0;
    this.windWarn = 0;
    this._hudAcc = 0;
    this._targetKey = null;
    this.targetPad = null;
    this.targetPlace = null;
    this._briefMission = null;
    this._save();
    this.hud?.job(null);
    this._resetWorld();
    this._updateStrip(false);
    this._resumeCourier();
    this._refreshTitleInfo();
    this._placeAtChapterStart();
    this.openBrief('0-1');
    this.game.toast?.('全部关卡进度已重置');
    return true;
  }

  _rememberFreeSpot() {
    if (this.game.mode !== 'free' || !this.game.flight) return;
    const f = this.game.flight;
    try { localStorage.setItem(FREE_KEY, JSON.stringify({ x: f.pos.x, z: f.pos.z, agl: f.agl, yaw: (f.yaw * 180) / Math.PI })); } catch { /* session only */ }
  }

  // ------------------------------------------------------------------ route book
  openRouteBook(fromPause = false, chapterId = null) {
    if (!fromPause) this._placeAtChapterStart();
    this._routeChapter = CHAPTER_BY_ID[chapterId]?.ready ? chapterId : (this.active ? this.mission.chapter : this.currentChapter.id);
    this._hideOverlays();
    this.routeBook.hidden = false;
    this._dimHud(true);
    this.uiOpen = true;
    this._pause(true);
    this._renderRouteBook();
    if (this.rbFree) this.rbFree.textContent = this.active ? '返回当前关卡' : (this.game.mode === 'free' ? '返回自由探索' : '自由飞');
  }

  _renderRouteBook() {
    const ch = CHAPTER_BY_ID[this._routeChapter] || this.currentChapter;
    this.rbTabs.innerHTML = CHAPTERS.map((c) => {
      const locked = !c.ready;
      const tag = locked ? '待开放' : '';
      return `<button class="rb-tab${c.id === ch.id ? ' on' : ''}${locked ? ' locked' : ''}" data-chapter="${c.id}" ${locked ? 'disabled' : ''}>${esc(c.title)}${tag ? ` · ${tag}` : ''}</button>`;
    }).join('');

    this.rbTitle.textContent = ch.title;
    this.rbSub.textContent = ch.subtitle || '';
    this.rbList.innerHTML = '';

    if (!ch.ready || !ch.missions.length) {
      this.rbList.innerHTML = '<p class="rb-empty">这一章的航线还在绘制中。先去自由探索，或者回到已开放的章节。</p>';
      return;
    }

    const cards = ch.missions.map((id) => this._missionCard(MISSIONS[id], false)).join('');
    const challenge = ch.challenge ? this._missionCard(MISSIONS[ch.challenge], true) : '';
    this.rbList.innerHTML = cards + challenge;
  }

  _missionCard(m, isChallenge) {
    if (!m) return '';
    const rec = isChallenge ? this.progress.challenges[m.id] : this.progress.missions[m.id];
    const stars = rec?.stars || 0;
    const locked = !this.missionUnlocked(m.id);
    const route = this._routeLine(m);
    const best = rec?.bestTime ? `最佳 ${fmt(rec.bestTime)}` : (locked ? '尚未开放' : '尚未出发');
    return `<button class="rb-card${isChallenge ? ' challenge' : ''}${locked ? ' locked' : ''}" data-mission="${m.id}" ${locked ? 'disabled' : ''}>
      <span class="rb-card-kicker">${isChallenge ? '章节挑战' : '委托'}</span>
      <span class="rb-card-title">${esc(m.title)}</span>
      <span class="rb-card-route">${esc(route)}</span>
      <span class="rb-card-meta"><span class="rb-stars">${starsText(stars)}</span><span class="rb-best">${esc(best)}</span></span>
    </button>`;
  }

  _routeLine(m) {
    const names = [this.padName(m.start)];
    for (const o of m.objectives) {
      if (o.type === 'deliver') names.push(this.padName(o.dest));
      else if (o.type === 'reach') names.push(o.at ? (o.label || '航点') : this.placeName(o.place));
      else if (o.type === 'landAll') for (const p of o.pads) names.push(this.padName(p));
    }
    return names.join(' → ');
  }

  // ------------------------------------------------------------------ brief
  openBrief(id) {
    const m = MISSIONS[id];
    if (!m) return;
    this._briefMission = id;
    this._hideOverlays();
    this.brief.hidden = false;
    this._dimHud(true);
    this.uiOpen = true;
    this._pause(true);

    this.briefTitle.textContent = m.title;
    this.briefText.textContent = m.brief;
    this.briefRoute.textContent = this._routeLine(m);
    this.briefTime.textContent = m.timeTarget ? `目标时间 ${fmt(m.timeTarget)}` : '没有时间限制';
    this.briefGoals.innerHTML = m.stars.map((s, i) => `<div class="brief-goal"><span class="bg-star">${'★'.repeat(i + 1)}${'☆'.repeat(2 - i)}</span>${esc(s.label)}</div>`).join('');
    this.brief.querySelector('.brief-go')?.focus();
  }

  // ------------------------------------------------------------------ mission lifecycle
  missionUnlocked(id) {
    const m = MISSIONS[id];
    if (!m) return false;
    const ch = CHAPTER_BY_ID[m.chapter];
    if (!ch) return false;
    return !!ch.ready && (ch.missions.includes(id) || ch.challenge === id);
  }

  startMission(id, force = false) {
    if (this.resetDialog?.open) return false;
    const m = MISSIONS[id];
    if (!m) return false;
    if (!force && !this.missionUnlocked(id)) return false;
    const pad = this.findPad(m.start);
    if (!pad) return false;

    this._rememberFreeSpot();
    this.game.mode = 'campaign';
    this.mission = m;
    this.active = true;
    this.results = null;
    this.finishT = 0;
    this._hudAcc = 0;
    this._targetKey = null;
    this.targetPad = null;
    this.targetPlace = null;
    this.run = {
      time: 0, seeds: 0, low: 0, hard: 0, rest: 0, delivered: 0,
      landings: [], landedPads: new Set(), done: new Set(), reached: new Set(),
    };
    this._hideOverlays();
    this._dimHud(false);
    this.uiOpen = false;
    this._pause(false);
    this._resetWorld();
    if (this.game.chase) this.game.chase.mode = 0;      // back to the chase view for flying
    this._placeAbove(pad, 12);
    this.checkpoint = { x: pad.pos.x, z: pad.pos.z, yaw: pad.yaw };
    this.game.gameplay.playing = true;
    this.game.gameplay.intro = -1;
    this.game.input?.pressed?.clear();
    this._setTarget(true);
    this._updateStrip(true);
    this.game.toast?.(`${m.title} · 起飞`);
    this._requestLock();
    return true;
  }

  update(dt) {
    if (!this.active || !this.mission || !this.run) return;
    const run = this.run;
    run.time += dt;
    run.seeds = this.game.seeds?.count || 0;

    this._checkReach();
    this._setTarget(false);
    this._updateJobAt();
    this._hudAcc += dt;
    if (this._hudAcc >= 0.1) { this._hudAcc = 0; this._updateStrip(false); }

    if (this._allDone() && this.finishT <= 0) this.finishT = 1.15;
    if (this.finishT > 0) {
      this.finishT -= dt;
      if (this.finishT <= 0) this.finish();
    }
  }

  /** After the flight step: low-flight seconds, hard impacts and the soft region gate. */
  afterFlight(dt) {
    if (this.game.mode !== 'campaign' || this.game.state !== 'play') return;
    const f = this.game.flight;
    if (this.active && this.run) {
      const water = this.game.terrain.heightAt(f.pos.x, f.pos.z) < 0.5;
      if (f.agl > 0.3 && f.agl < (water ? LOW_WATER : LOW_LAND)) this.run.low += dt;
      if (f.touchdown > HARD_TOUCH) this.run.hard++;
    }
    this._wind(dt);
  }

  _checkReach() {
    const f = this.game.flight;
    for (const o of this.mission.objectives) {
      if (o.type !== 'reach' || this.run.done.has(o)) continue;
      let px, pz, name;
      if (o.at) {
        px = o.at[0]; pz = o.at[1]; name = o.label || '航点';
      } else {
        const p = this.placeById(o.place);
        if (!p) continue;
        px = p.pos.x; pz = p.pos.z; name = p.def.name;
      }
      const r = o.radius || 70;
      if (Math.hypot(f.pos.x - px, f.pos.z - pz) < r) {
        this.run.done.add(o);
        this.run.reached.add(o.at ? `${o.at[0]},${o.at[1]}` : o.place);
        this.game.toast?.(`抵达 · ${name}`);
        this._setTarget(true);
      }
    }
  }

  _allDone() {
    return !!this.mission && this.mission.objectives.every((o) => this.run.done.has(o));
  }

  /** The next objective's target: a pad, a place, or null. */
  _nextTarget() {
    for (const o of this.mission.objectives) {
      if (this.run.done.has(o)) continue;
      if (o.type === 'reach') {
        if (o.at) return { kind: 'at', obj: o, x: o.at[0], z: o.at[1] };
        const p = this.placeById(o.place);
        if (p) return { kind: 'place', obj: o, place: p };
      } else if (o.type === 'deliver') {
        const p = this.findPad(o.dest);
        if (p) return { kind: 'pad', obj: o, pad: p };
      } else if (o.type === 'landAll') {
        for (const ref of o.pads || []) {
          const p = this.findPad(ref);
          if (p && !this.run.landedPads.has(p)) return { kind: 'pad', obj: o, pad: p };
        }
      }
    }
    return null;
  }

  /** The active mission as a polyline for the minimap: start + objective points, done flagged. */
  mapRoute() {
    if (!this.active || !this.mission || !this.run) return null;
    const points = [];
    const start = this.findPad(this.mission.start);
    if (start) points.push({ x: start.pos.x, z: start.pos.z, label: start.name, kind: 'start', done: true });
    for (const o of this.mission.objectives) {
      let x, z, label;
      if (o.type === 'deliver') {
        const p = this.findPad(o.dest);
        if (!p) continue;
        x = p.pos.x; z = p.pos.z; label = p.name;
      } else if (o.type === 'reach') {
        if (o.at) { x = o.at[0]; z = o.at[1]; label = o.label || '航点'; }
        else {
          const p = this.placeById(o.place);
          if (!p) continue;
          x = p.pos.x; z = p.pos.z; label = p.def.name;
        }
      } else continue;
      points.push({ x, z, label, kind: o.type, done: this.run.done.has(o) });
    }
    const t = this._nextTarget();
    let current = null;
    if (t) {
      if (t.kind === 'pad') current = { x: t.pad.pos.x, z: t.pad.pos.z, label: t.pad.name };
      else if (t.kind === 'place') current = { x: t.place.pos.x, z: t.place.pos.z, label: t.place.def.name };
      else current = { x: t.x, z: t.z, label: t.obj.label || '航点' };
    }
    return { points, current };
  }

  _setTarget(force) {
    if (!this.mission || !this.run) return;
    const t = this._nextTarget();
    this.targetPad = t?.kind === 'pad' ? t.pad : null;
    this.targetPlace = t?.kind === 'place' ? t.place : null;
    const what = !t ? 'none' : t.kind === 'pad' ? t.pad.id : t.kind === 'place' ? t.obj.place : `${t.x},${t.z}`;
    const key = t ? `${t.kind}:${what}:${this.run.delivered}` : null;
    if (!force && key === this._targetKey) return;
    this._targetKey = key;
    const hud = this.hud;
    if (!hud) return;
    if (!t) hud.job(null);
    else if (t.kind === 'pad') hud.job(t.pad.name, t.pad.spot, this.run.delivered);
    else if (t.kind === 'place') hud.job(t.place.def.name, '航点', this.run.delivered);
    else hud.job(t.obj.label || '航点', '航点', this.run.delivered);
    this._updateJobAt();
  }

  _updateJobAt() {
    const t = this._nextTarget();
    if (!t) return;
    const p = t.kind === 'pad' ? t.pad.pos : t.kind === 'place' ? t.place.pos : { x: t.x, z: t.z };
    const f = this.game.flight;
    const dx = p.x - f.pos.x, dz = p.z - f.pos.z;
    this.hud?.jobAt(Math.hypot(dx, dz), Math.atan2(dx, -dz) - f.yaw);
  }

  _condition(s, run) {
    switch (s.type) {
      case 'complete': return true;
      case 'timeMax': return run.time <= s.seconds;
      case 'seeds': return run.seeds >= s.count;
      case 'noHardLanding': return run.hard === 0;
      case 'noRest': return run.rest === 0;
      case 'landingMax': return run.landings.length > 0 && run.landings.every((l) => l.beginDist <= s.meters);
      case 'finalLandingMax': return run.landings.length > 0 && run.landings[run.landings.length - 1].beginDist <= s.meters;
      default: return false;
    }
  }

  _score(m, run) {
    const t = m.timeTarget ? clamp(1 - Math.max(0, run.time - m.timeTarget) / m.timeTarget, 0, 1) : 0.7;
    const seeds = clamp(run.seeds / 8, 0, 1);
    const low = clamp(run.low / 25, 0, 1);
    const land = run.landings.length ? run.landings.reduce((a, l) => a + Math.exp(-l.beginDist / 35), 0) / run.landings.length : 0;
    return Math.round(100 * (0.35 * t + 0.2 * seeds + 0.25 * low + 0.2 * land));
  }

  /** The rider's boots are on a pad. */
  landed(pad) {
    if (!this.active || !this.mission || !this.run) return;
    const L = this.game.gameplay.landing;
    const beginDist = Number.isFinite(L.beginDist) ? L.beginDist : 0;
    const run = this.run;
    run.landings.push({ pad, beginDist });
    this.checkpoint = { x: pad.pos.x, z: pad.pos.z, yaw: pad.yaw };

    let hit = null;
    for (const o of this.mission.objectives) {
      if (run.done.has(o)) continue;
      if (o.type === 'deliver') {
        if (this.findPad(o.dest) === pad) { hit = o; break; }
      } else if (o.type === 'landAll') {
        if ((o.pads || []).some((ref) => this.findPad(ref) === pad)) {
          run.landedPads.add(pad);
          const all = (o.pads || []).every((ref) => run.landedPads.has(this.findPad(ref)));
          if (all) hit = o;
        }
      }
    }

    if (hit) {
      run.done.add(hit);
      run.delivered++;
      this.game.sound?.deliver?.(run.delivered);
      this.game.toast?.(`送达 · ${pad.name}`);
    } else {
      run.rest++;
      this.game.flight.gust = Math.min(1, this.game.flight.gust + 0.35);
      this.game.toast?.(`检查点 · ${pad.name}`);
    }

    this._setTarget(true);
    this._updateStrip(true);
    if (this._allDone() && this.finishT <= 0) this.finishT = 1.15;
  }

  finish() {
    if (!this.active || !this.mission || !this.run) return;
    const m = this.mission, run = this.run;
    this.finishT = 0;
    run.seeds = this.game.seeds?.count || 0;
    const met = m.stars.slice(1).map((s) => this._condition(s, run));
    let stars = 1;
    if (met[0]) stars++;
    if (met[0] && met[1]) stars++;
    const score = this._score(m, run);
    const rank = score >= 85 ? 'S' : score >= 65 ? 'A' : 'B';
    const avgLanding = run.landings.length ? run.landings.reduce((a, l) => a + l.beginDist, 0) / run.landings.length : 0;

    this.results = { mission: m, stars, met, time: run.time, seeds: run.seeds, low: run.low, score, rank, avgLanding, landings: run.landings.length };

    const rec = this.progress.missions[m.id] || {};
    const saved = {
      stars: Math.max(rec.stars || 0, stars),
      bestTime: rec.bestTime ? Math.min(rec.bestTime, run.time) : run.time,
      bestScore: Math.max(rec.bestScore || 0, score),
    };
    this.progress.missions[m.id] = saved;
    if (m.challenge) this.progress.challenges[m.id] = saved;
    this._unlockAfter(m);
    this._refreshCompleted();
    this._save();
    this._refreshTitleInfo();

    this.active = false;
    this.targetPad = null;
    this.targetPlace = null;
    this._targetKey = null;
    this.hud?.job(null);
    this._updateStrip(false);
    this._showResults();
  }

  _unlockAfter(m) {
    const ch = CHAPTER_BY_ID[m.chapter];
    if (!ch || m.challenge) return;
    if (!this.chapterComplete(ch)) return;
    const i = CHAPTERS.indexOf(ch);
    const next = CHAPTERS[i + 1];
    if (next) this.unlocked.add(next.id);
  }

  /** 100% means every chapter's main line and the final C5 challenge are done. */
  _refreshCompleted() {
    const main = CHAPTERS.filter((c) => c.ready).every((c) => this.chapterComplete(c));
    this.progress.completed = main && (this.progress.challenges.C5?.stars || 0) >= 1;
  }

  chapterComplete(ch) {
    return !!ch && ch.missions.length > 0 && ch.missions.every((id) => (this.progress.missions[id]?.stars || 0) >= 1);
  }

  // ------------------------------------------------------------------ soft region gate
  _wind(dt) {
    const circles = CAMPAIGN_AIRSPACE;
    if (!circles.length) return;
    const f = this.game.flight;
    let nearest = null, bd = Infinity;
    for (const c of circles) {
      const d = Math.hypot(f.pos.x - c.x, f.pos.z - c.z);
      if (d <= c.r) return;                       // inside the authorised airspace
      if (d - c.r < bd) { bd = d - c.r; nearest = c; }
    }
    if (!nearest) return;
    const dx = nearest.x - f.pos.x, dz = nearest.z - f.pos.z;
    const d = Math.hypot(dx, dz) || 1;
    // the gust grows with how far out she has strayed: a nudge at the border, a wall far out
    const push = clamp(4 + bd * 0.04, 4, 45);
    f.pos.x += (dx / d) * push * dt;
    f.pos.z += (dz / d) * push * dt;
    f.vel.x += (dx / d) * push * dt * 0.5;
    f.vel.z += (dz / d) * push * dt * 0.5;
    if ((this.windWarn -= dt) <= 0) {
      this.windWarn = WIND_WARN;
      this.game.toast?.('风太强了，先回到岛屿上空');
    }
  }

  // ------------------------------------------------------------------ HUD
  _updateStrip(force) {
    const s = this.stripEl;
    if (!s) return;
    if (!this.active || !this.mission) { s.hidden = true; this.lowEl.hidden = true; return; }
    s.hidden = false;
    const run = this.run;
    const t = this._nextTarget();
    const m = this.mission;
    this.msTitle.textContent = m.title;
    this.msObjective.textContent = t ? t.obj.label : '全部完成';
    this.msTime.textContent = fmt(run.time);
    const met = m.stars.slice(1).map((c) => this._condition(c, run));
    const filled = [this._allDone(), !!met[0], !!(met[0] && met[1])];
    this.msStars.innerHTML = filled.map((on) => `<span class="${on ? 'on' : ''}">★</span>`).join('');
    this.lowEl.hidden = run.low < 1;
    this.lowEl.querySelector('span').textContent = Math.floor(run.low);
  }

  // ------------------------------------------------------------------ UI construction
  _buildUI() {
    this.routeBook = el('div', 'campaign-overlay routebook', `
      <div class="rb-shell">
        <header class="rb-head">
          <p class="rb-kicker">信使生涯 · 自由选关</p>
          <h2 class="rb-title"></h2>
          <p class="rb-sub"></p>
        </header>
        <div class="rb-tabs"></div>
        <div class="rb-list"></div>
        <footer class="rb-foot">
          <span class="rb-hint">全部主线与章节挑战均可直接选择</span>
          <span class="rb-actions">
            <button class="rb-btn danger rb-reset">重置全部进度</button>
            <button class="rb-btn primary rb-free">自由飞</button>
          </span>
        </footer>
      </div>`);
    this.routeBook.hidden = true;
    document.body.appendChild(this.routeBook);
    this.rbTabs = this.routeBook.querySelector('.rb-tabs');
    this.rbList = this.routeBook.querySelector('.rb-list');
    this.rbTitle = this.routeBook.querySelector('.rb-title');
    this.rbSub = this.routeBook.querySelector('.rb-sub');
    this.rbFree = this.routeBook.querySelector('.rb-free');
    this.rbFree.addEventListener('click', () => this.active ? this._resume() : this._leaveToFlight());
    this.routeBook.querySelector('.rb-reset').addEventListener('click', () => this.requestProgressReset());
    this.rbTabs.addEventListener('click', (e) => {
      const b = e.target.closest('[data-chapter]');
      if (!b || b.disabled) return;
      this._routeChapter = b.dataset.chapter;
      this._renderRouteBook();
    });
    this.rbList.addEventListener('click', (e) => {
      const b = e.target.closest('[data-mission]');
      if (!b || b.disabled) return;
      this.openBrief(b.dataset.mission);
    });

    this.brief = el('div', 'campaign-overlay brief', `
      <div class="brief-card">
        <p class="brief-kicker">委托</p>
        <h2 class="brief-title"></h2>
        <p class="brief-text"></p>
        <p class="brief-route"></p>
        <div class="brief-goals"></div>
        <p class="brief-time"></p>
        <div class="brief-actions">
          <button class="brief-btn brief-back">返回任务书</button>
          <button class="brief-btn primary brief-go">起飞</button>
        </div>
      </div>`);
    this.brief.hidden = true;
    document.body.appendChild(this.brief);
    this.briefTitle = this.brief.querySelector('.brief-title');
    this.briefText = this.brief.querySelector('.brief-text');
    this.briefRoute = this.brief.querySelector('.brief-route');
    this.briefGoals = this.brief.querySelector('.brief-goals');
    this.briefTime = this.brief.querySelector('.brief-time');
    this.brief.querySelector('.brief-back').addEventListener('click', () => {
      const m = MISSIONS[this._briefMission];
      this.openRouteBook(true, m?.chapter);
    });
    this.brief.querySelector('.brief-go').addEventListener('click', () => {
      if (this._briefMission) this.startMission(this._briefMission);
    });

    this.resultsEl = el('div', 'campaign-overlay results', `
      <div class="result-card">
        <p class="res-kicker">送达</p>
        <h2 class="res-title"></h2>
        <div class="res-stars"></div>
        <div class="res-grid"></div>
        <div class="res-actions">
          <button class="res-btn res-retry">重玩当前关</button>
          <button class="res-btn primary res-next">下一单</button>
          <button class="res-btn res-free">继续自由飞</button>
          <button class="res-btn res-book">任务书</button>
        </div>
      </div>`);
    this.resultsEl.hidden = true;
    document.body.appendChild(this.resultsEl);
    this.resTitle = this.resultsEl.querySelector('.res-title');
    this.resStars = this.resultsEl.querySelector('.res-stars');
    this.resGrid = this.resultsEl.querySelector('.res-grid');
    this.resultsEl.querySelector('.res-retry').addEventListener('click', () => this.restartMission());
    this.resultsEl.querySelector('.res-next').addEventListener('click', () => {
      const next = this._nextMissionId();
      if (next) this.startMission(next);
      else this.openRouteBook(false);
    });
    this.resultsEl.querySelector('.res-free').addEventListener('click', () => this._leaveResultsToFlight());
    this.resultsEl.querySelector('.res-book').addEventListener('click', () => {
      this.resultsEl.hidden = true;
      this.openRouteBook(true);
    });

    this.pauseEl = el('div', 'campaign-overlay pause', `
      <div class="pause-card">
        <p class="rb-kicker">信使生涯</p>
        <h2 class="pause-title">暂停</h2>
        <div class="pause-actions">
          <button class="pause-btn primary pause-resume">继续</button>
          <button class="pause-btn pause-restart">重玩当前关</button>
          <button class="pause-btn pause-book">自由选关</button>
          <button class="pause-btn pause-abandon">放弃任务</button>
          <button class="pause-btn danger pause-reset">重置全部进度</button>
          <button class="pause-btn pause-title-btn">返回标题</button>
        </div>
      </div>`);
    this.pauseEl.hidden = true;
    document.body.appendChild(this.pauseEl);
    this.pauseEl.querySelector('.pause-resume').addEventListener('click', () => this._resume());
    this.pauseEl.querySelector('.pause-restart').addEventListener('click', () => this.restartMission());
    this.pauseEl.querySelector('.pause-reset').addEventListener('click', () => this.requestProgressReset());
    this.pauseEl.querySelector('.pause-book').addEventListener('click', () => {
      this.pauseEl.hidden = true;
      this.openRouteBook(true);
    });
    this.pauseEl.querySelector('.pause-abandon').addEventListener('click', () => {
      this.pauseEl.hidden = true;
      this.active = false;
      this.mission = null;
      this.run = null;
      this.hud?.job(null);
      this._updateStrip(false);
      this._resumeCourier();
      this.openRouteBook(true);
    });
    this.pauseEl.querySelector('.pause-title-btn').addEventListener('click', () => location.reload());

    this.resetDialog = el('dialog', 'pause-card progress-confirm', `
      <h2 class="reset-title" id="progressResetTitle">重置全部关卡进度？</h2>
      <p id="progressResetHelp">将清空所有主线和挑战的星级、最佳时间与通关记录，回到第一关。此操作无法撤销。</p>
      <p>日志、宝物、踢翻解锁和自由探索位置会保留。</p>
      <div class="pause-actions">
        <button class="pause-btn primary reset-cancel" autofocus>取消</button>
        <button class="pause-btn danger reset-confirm">确认清空全部关卡进度</button>
      </div>`);
    this.resetDialog.setAttribute('aria-labelledby', 'progressResetTitle');
    this.resetDialog.setAttribute('aria-describedby', 'progressResetHelp');
    document.body.appendChild(this.resetDialog);
    this.resetCancel = this.resetDialog.querySelector('.reset-cancel');
    this.resetCancel.addEventListener('click', () => this.cancelProgressReset());
    this.resetDialog.querySelector('.reset-confirm').addEventListener('click', () => this.confirmProgressReset());
    this.resetDialog.addEventListener('cancel', (e) => { e.preventDefault(); this.cancelProgressReset(); });
    this.resetDialog.addEventListener('keydown', (e) => e.stopPropagation());

    this.stripEl = el('div', 'mission-strip', `
      <div class="ms-top"><span class="ms-title"></span><span class="ms-time"></span></div>
      <div class="ms-objective"></div>
      <div class="ms-stars"></div>`);
    this.stripEl.hidden = true;
    document.body.appendChild(this.stripEl);
    this.msTitle = this.stripEl.querySelector('.ms-title');
    this.msObjective = this.stripEl.querySelector('.ms-objective');
    this.msTime = this.stripEl.querySelector('.ms-time');
    this.msStars = this.stripEl.querySelector('.ms-stars');

    this.lowEl = el('div', 'lowfly', '贴地 <span>0</span> 秒');
    this.lowEl.hidden = true;
    document.body.appendChild(this.lowEl);
  }

  _showResults() {
    const r = this.results;
    if (!r) return;
    document.getElementById('toast')?.classList.remove('show');
    this._hideOverlays();
    this._dimHud(true);
    this.resultsEl.hidden = false;
    this.uiOpen = true;
    this._pause(true);
    this.resTitle.textContent = r.mission.title;
    this.resStars.innerHTML = starsText(r.stars).split('').map((c) => `<span class="${c === '★' ? 'on' : ''}">${c}</span>`).join('');
    this.resGrid.innerHTML = [
      ['时间', fmt(r.time)],
      ['风种', `${r.seeds}`],
      ['低空', `${Math.round(r.low)} 秒`],
      ['平均进近', `${Math.round(r.avgLanding)} m`],
      [`航线评分`, `${r.score} · ${r.rank}`],
    ].map(([k, v]) => `<div class="res-item"><span class="res-label">${k}</span><span class="res-value">${v}</span></div>`).join('');
    const next = this._nextMissionId();
    const nb = this.resultsEl.querySelector('.res-next');
    nb.hidden = !next;
    nb.textContent = next ? '下一单' : '任务书';
  }

  _nextMissionId() {
    const m = this.results?.mission;
    if (!m || m.challenge) return null;
    const ch = CHAPTER_BY_ID[m.chapter];
    if (!ch) return null;
    const i = ch.missions.indexOf(m.id);
    return i >= 0 ? ch.missions[i + 1] || null : null;
  }

  _leaveResultsToFlight() {
    this.resultsEl.hidden = true;
    this.active = false;
    this.mission = null;
    this.run = null;
    this.results = null;
    this.hud?.job(null);
    this._updateStrip(false);
    this._resumeCourier();
    this.game.chase && (this.game.chase.mode = 0);
    this._dimHud(false);
    this.uiOpen = false;
    this._pause(false);
  }

  _leaveToFlight() {
    this._hideOverlays();
    this.active = false;
    this.mission = null;
    this.run = null;
    this._targetKey = null;
    this.targetPad = null;
    this.targetPlace = null;
    this.hud?.job(null);
    this._updateStrip(false);
    this._resumeCourier();
    this.game.chase && (this.game.chase.mode = 0);
    this._dimHud(false);
    this.uiOpen = false;
    this._pause(false);
  }

  /** Hand the HUD back to the endless courier after a mission or route book. */
  _resumeCourier() {
    const gp = this.game.gameplay;
    if (gp?.courier && gp.open?.length) gp.courier.setPads(this.courierPads(gp.open));
  }

  // ------------------------------------------------------------------ pause and keys
  _pause(on) {
    this.game.paused = !!on;
    if (this.game.input) {
      this.game.input.mouseDX = 0;
      this.game.input.mouseDY = 0;
      this.game.input.freeDX = 0;
      this.game.input.freeDY = 0;
    }
    if (on) {
      document.exitPointerLock?.();
      this.game.input?.pressed?.clear();
    } else {
      this.game.input?.pressed?.clear();
      this._requestLock();
    }
  }

  _requestLock() {
    this.game.renderer.domElement.requestPointerLock?.()?.catch?.(() => {});
  }

  _hideOverlays() {
    this.routeBook.hidden = true;
    this.brief.hidden = true;
    this.resultsEl.hidden = true;
    this.pauseEl.hidden = true;
  }

  _dimHud(on) {
    document.getElementById('hud')?.classList.toggle('campaign-menu', !!on);
  }

  _resume() {
    this._hideOverlays();
    this._dimHud(false);
    this.uiOpen = false;
    this._pause(false);
  }

  _openPause() {
    if (this.uiOpen) return;
    this._hideOverlays();
    this.pauseEl.hidden = false;
    this._dimHud(true);
    this.uiOpen = true;
    this._pause(true);
    const active = this.active;
    this.pauseEl.querySelector('.pause-restart').hidden = !active;
    this.pauseEl.querySelector('.pause-abandon').hidden = !active;
    this.pauseEl.querySelector('.pause-book').hidden = false;
  }

  _bindKeys() {
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      if (this.resetDialog?.open) {
        if (e.code === 'Escape') { e.preventDefault(); this.cancelProgressReset(); }
        return;
      }
      if (this.game.state !== 'play' || !['campaign', 'free'].includes(this.game.mode)) return;
      if (e.code === 'Escape') {
        if (this.game.paused && !this.uiOpen) return;          // the journal or another overlay owns it
        if (!this.uiOpen) { this._openPause(); return; }
        if (!this.routeBook.hidden) { this.active ? this._resume() : this._leaveToFlight(); return; }
        if (!this.brief.hidden) {
          const m = MISSIONS[this._briefMission];
          this.openRouteBook(true, m?.chapter);
          return;
        }
        if (!this.pauseEl.hidden) { this._resume(); return; }
        return;
      }
      if (e.code === 'KeyR' && this.active && !this.uiOpen && !this.game.paused && !this.game.walk?.active) this._respawn();
    });
  }

  _respawn() {
    if (!this.checkpoint) return;
    this.game.fly(this.checkpoint.x, this.checkpoint.z, 10, ((this.checkpoint.yaw || 0) * 180) / Math.PI, 28);
    this.game.toast?.('返回检查点');
  }

  // ------------------------------------------------------------------ debug hooks
  state() {
    return {
      active: this.active,
      mission: this.mission?.id || null,
      target: this.targetPad?.id || this.targetPlace?.def?.name || this._nextTarget()?.obj?.label || null,
      time: this.run?.time || 0,
      done: this.run ? [...this.run.done].length : 0,
      objectives: this.mission?.objectives?.length || 0,
      progress: this.progress,
      unlocked: [...this.unlocked],
      uiOpen: this.uiOpen,
    };
  }

  unlockAll() {
    for (const c of CHAPTERS) this.unlocked.add(c.id);
    this.progress.unlocked = [...this.unlocked];
    this._save();
  }

  start(id) { return this.startMission(id, true); }
}
