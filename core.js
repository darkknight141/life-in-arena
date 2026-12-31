'use strict';

/* =====================================================================
   Ядро: утилиты, ввод, камера, звук
   ===================================================================== */

const TAU = Math.PI * 2;

function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function lerp(a, b, t) { return a + (b - a) * t; }
function dist2(ax, ay, bx, by) { const dx = bx - ax, dy = by - ay; return dx * dx + dy * dy; }
function dist(ax, ay, bx, by) { return Math.sqrt(dist2(ax, ay, bx, by)); }
function angleTo(ax, ay, bx, by) { return Math.atan2(by - ay, bx - ax); }
function rand(a, b) { if (b === undefined) { b = a; a = 0; } return a + Math.random() * (b - a); }
function randInt(a, b) { return Math.floor(rand(a, b + 1)); }
function choice(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function fmtTime(sec) {
  sec = Math.max(0, Math.floor(sec));
  const m = Math.floor(sec / 60), s = sec % 60;
  return m + ':' + (s < 10 ? '0' : '') + s;
}
function fmtNum(v) { return Math.round(v).toLocaleString('ru-RU'); }

/* Нормализация угла в (-PI, PI] */
function angDiff(a, b) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

/* =====================================================================
   Ввод: клавиатура + мышь в логических координатах сцены 1280x720
   ===================================================================== */
class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.mx = 640; this.my = 360;      // позиция курсора в координатах сцены
    this.worldX = 0; this.worldY = 0;  // курсор в мировых координатах
    this.leftDown = false;
    this.rightDown = false;
    this.overCanvas = true;            // курсор над игровым полем (не над HUD/DOM-панелями)
    this.onKey = null;
    this.onMouseDown = null;
    this.onMouseUp = null;

    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.keys.add(e.code);
      if (this.onKey) this.onKey(e.code, e);
    });
    window.addEventListener('keyup', (e) => { this.keys.delete(e.code); });
    window.addEventListener('blur', () => { this.keys.clear(); this.leftDown = false; this.rightDown = false; });

    canvas.addEventListener('mousemove', (e) => this._move(e));
    canvas.addEventListener('mousedown', (e) => {
      this._move(e);
      if (e.button === 0) this.leftDown = true;
      if (e.button === 2) this.rightDown = true;
      if (this.onMouseDown) this.onMouseDown(e.button);
      e.preventDefault();
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.leftDown = false;
      if (e.button === 2) this.rightDown = false;
      if (this.onMouseUp) this.onMouseUp(e.button);
    });
    canvas.addEventListener('mouseenter', () => { this.overCanvas = true; });
    canvas.addEventListener('mouseleave', () => { this.overCanvas = false; });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  _move(e) {
    this.overCanvas = true;
    const r = this.canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    this.mx = clamp((e.clientX - r.left) / r.width * CONFIG.VIEW_W, 0, CONFIG.VIEW_W);
    this.my = clamp((e.clientY - r.top) / r.height * CONFIG.VIEW_H, 0, CONFIG.VIEW_H);
  }

  /* Обновить мировые координаты курсора по камере (вызывать каждый кадр).
     Учитывает зум: cam.w = VIEW_W / zoom, на экране видно больше мира. */
  syncWorld(cam) {
    const z = cam.zoom || 1;
    this.worldX = cam.x + this.mx / z;
    this.worldY = cam.y + this.my / z;
  }

  isDown(...codes) { return codes.some((c) => this.keys.has(c)); }
}

/* =====================================================================
   Камера
   ===================================================================== */
class Camera {
  constructor() {
    this.x = 0; this.y = 0;
    this.zoom = CONFIG.ZOOM || 1;
    this.w = CONFIG.VIEW_W / this.zoom; this.h = CONFIG.VIEW_H / this.zoom;
    this.shake = 0;
    this.sx = 0; this.sy = 0;
    // границы текущей локации
    this.worldW = CONFIG.WORLD_W; this.worldH = CONFIG.WORLD_H;
  }
  /* world: { w, h, zoom } — размеры и зум текущей локации */
  setWorld(world) {
    this.worldW = world.w; this.worldH = world.h;
    this.zoom = world.zoom || 1;
    this.w = CONFIG.VIEW_W / this.zoom;
    this.h = CONFIG.VIEW_H / this.zoom;
    this.clampPos();
  }
  clampPos() {
    this.x = clamp(this.x, 0, Math.max(0, this.worldW - this.w));
    this.y = clamp(this.y, 0, Math.max(0, this.worldH - this.h));
  }
  snapTo(tx, ty) {
    this.x = tx - this.w / 2;
    this.y = ty - this.h / 2;
    this.clampPos();
  }
  /* Скролл у краёв экрана, как в WC3 */
  edgeScroll(dt, input, enabled, speed) {
    if (!enabled || !input.overCanvas) return false;
    const E = CONFIG.EDGE_SIZE;
    let dx = 0, dy = 0;
    if (input.mx <= E) dx = -1; else if (input.mx >= CONFIG.VIEW_W - E) dx = 1;
    if (input.my <= E) dy = -1; else if (input.my >= CONFIG.VIEW_H - E) dy = 1;
    if (!dx && !dy) return false;
    const s = (speed || CONFIG.EDGE_SCROLL) * dt;
    this.x += dx * s; this.y += dy * s;
    this.clampPos();
    return true;
  }
  /* Фокус на герое (клавиша C / после телепорта) */
  update(dt) { this.updateShake(dt); }
  addShake(v) { this.shake = Math.min(22, Math.max(this.shake, v)); }
  updateShake(dt) {
    this.shake = Math.max(0, this.shake - dt * 22);
    const s = this.shake;
    this.sx = s > 0 ? rand(-s, s) : 0;
    this.sy = s > 0 ? rand(-s, s) : 0;
  }
}

/* =====================================================================
   Звук: простой синтезатор на WebAudio (без внешних файлов)
   ===================================================================== */
class Sfx {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.lastPlay = {};
  }
  ensure() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { this.ctx = new AC(); } catch (e) { return null; }
    }
    if (this.ctx.state === 'suspended') { this.ctx.resume().catch(() => {}); }
    return this.ctx;
  }
  _tone(freq, dur, type, vol, slideTo, delay, dest) {
    const c = this.ctx;
    const t0 = c.currentTime + (delay || 0);
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(dest || c.destination);
    o.start(t0); o.stop(t0 + dur + 0.03);
  }
  _noise(dur, vol, freq, delay, q) {
    const c = this.ctx;
    const t0 = c.currentTime + (delay || 0);
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource(); src.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq || 800; f.Q.value = q || 0.8;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(c.destination);
    src.start(t0);
  }
  play(name) {
    const c = this.ensure();
    if (!c) return;
    const now = performance.now();
    const minGap = { hit: 35, swing: 50, shoot: 60, creepDie: 45, coin: 60, ui: 40 }[name] || 20;
    if (this.lastPlay[name] && now - this.lastPlay[name] < minGap) return;
    this.lastPlay[name] = now;
    try {
      switch (name) {
        case 'swing':   this._tone(260, 0.07, 'triangle', 0.05, 120); break;
        case 'hit':     this._noise(0.08, 0.10, 900, 0, 1.2); this._tone(140, 0.07, 'square', 0.035, 70); break;
        case 'shoot':   this._tone(720, 0.09, 'triangle', 0.06, 300); break;
        case 'creepShot': this._tone(420, 0.08, 'sawtooth', 0.025, 220); break;
        case 'creepDie': this._tone(200, 0.18, 'sawtooth', 0.05, 60); this._noise(0.12, 0.06, 500); break;
        case 'hurt':    this._tone(180, 0.12, 'square', 0.055, 90); break;
        case 'cast':    this._tone(420, 0.14, 'triangle', 0.07, 760); break;
        case 'dash':    this._noise(0.16, 0.07, 1400, 0, 0.5); this._tone(300, 0.14, 'sine', 0.04, 600); break;
        case 'explode': this._noise(0.32, 0.16, 220, 0, 0.6); this._tone(95, 0.3, 'sine', 0.12, 40); break;
        case 'nova':    this._tone(900, 0.28, 'sine', 0.07, 180); this._noise(0.2, 0.06, 2400, 0, 0.6); break;
        case 'heal':    this._tone(520, 0.16, 'sine', 0.07, 780); this._tone(780, 0.2, 'sine', 0.06, 1040, 0.1); break;
        case 'potion':  this._tone(380, 0.12, 'sine', 0.07, 700); this._tone(700, 0.16, 'sine', 0.05, 950, 0.1); break;
        case 'levelup': this._tone(523, 0.14, 'triangle', 0.09); this._tone(659, 0.14, 'triangle', 0.09, null, 0.1); this._tone(784, 0.24, 'triangle', 0.1, null, 0.2); break;
        case 'buy':     this._tone(880, 0.07, 'triangle', 0.06); this._tone(1175, 0.1, 'triangle', 0.06, null, 0.06); break;
        case 'coin':    this._tone(1050, 0.05, 'triangle', 0.035); break;
        case 'error':   this._tone(160, 0.13, 'square', 0.05, 120); break;
        case 'wave':    this._tone(196, 0.22, 'sawtooth', 0.06, 196); this._tone(294, 0.3, 'sawtooth', 0.06, 294, 0.18); break;
        case 'boss':    this._tone(110, 0.5, 'sawtooth', 0.09, 82); this._tone(82, 0.7, 'sawtooth', 0.09, 55, 0.35); this._noise(0.5, 0.07, 150, 0, 0.4); break;
        case 'roar':    this._tone(140, 0.3, 'sawtooth', 0.07, 70); break;
        case 'victory': [523, 659, 784, 1047].forEach((f, i) => this._tone(f, 0.32, 'triangle', 0.09, null, i * 0.14)); break;
        case 'death':   this._tone(300, 0.5, 'sawtooth', 0.08, 60); break;
        case 'ui':      this._tone(600, 0.05, 'triangle', 0.04, 700); break;
      }
    } catch (e) { /* звук не критичен */ }
  }
}
