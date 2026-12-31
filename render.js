'use strict';

/* =====================================================================
   Отрисовка мира (Canvas 2D)
   ===================================================================== */

function _hex(h) {
  h = h.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
function shade(hex, k) {
  const [r, g, b] = _hex(hex);
  const f = (v) => Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k));
  return 'rgb(' + f(r) + ',' + f(g) + ',' + f(b) + ')';
}
function rgba(hex, a) { const [r, g, b] = _hex(hex); return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')'; }
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

let _floorCanvas = null;
function getFloorCanvas() {
  if (_floorCanvas) return _floorCanvas;
  const W = CONFIG.WORLD_W, H = CONFIG.WORLD_H, WALL = CONFIG.WALL;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const rnd = mulberry32(20240607);

  g.fillStyle = '#241e18';
  g.fillRect(0, 0, W, H);

  // плитка
  const T = 80;
  for (let y = WALL; y < H - WALL; y += T) {
    for (let x = WALL; x < W - WALL; x += T) {
      const even = ((x / T) + (y / T)) % 2 === 0;
      const dx = Math.min(x + T, W - WALL) - x;
      const dy = Math.min(y + T, H - WALL) - y;
      g.fillStyle = even ? '#3a3128' : '#352c24';
      g.fillRect(x + 1, y + 1, dx - 2, dy - 2);
      // лёгкая выщерблина на плитке
      if (rnd() < 0.35) {
        g.fillStyle = 'rgba(0,0,0,0.10)';
        g.beginPath();
        g.ellipse(x + rnd() * T, y + rnd() * T, 8 + rnd() * 22, 5 + rnd() * 12, rnd() * 3, 0, TAU);
        g.fill();
      }
      if (rnd() < 0.22) {
        g.strokeStyle = 'rgba(0,0,0,0.18)';
        g.lineWidth = 1.5;
        g.beginPath();
        let cx = x + rnd() * T, cy = y + rnd() * T;
        g.moveTo(cx, cy);
        for (let k = 0; k < 3; k++) { cx += (rnd() - 0.5) * 34; cy += (rnd() - 0.5) * 34; g.lineTo(cx, cy); }
        g.stroke();
      }
    }
  }

  // мелкая крошка
  for (let i = 0; i < 1400; i++) {
    const x = WALL + rnd() * (W - 2 * WALL), y = WALL + rnd() * (H - 2 * WALL);
    g.fillStyle = rnd() < 0.5 ? 'rgba(255,240,210,0.045)' : 'rgba(0,0,0,0.12)';
    g.beginPath(); g.arc(x, y, 1 + rnd() * 2.2, 0, TAU); g.fill();
  }

  // центральная арена — круглая эмблема
  const cx = W / 2, cy = H / 2;
  g.save();
  g.translate(cx, cy);
  let rad = g.createRadialGradient(0, 0, 60, 0, 0, 470);
  rad.addColorStop(0, 'rgba(200,170,110,0.11)');
  rad.addColorStop(0.75, 'rgba(200,170,110,0.05)');
  rad.addColorStop(1, 'rgba(200,170,110,0)');
  g.fillStyle = rad; g.beginPath(); g.arc(0, 0, 470, 0, TAU); g.fill();

  g.strokeStyle = 'rgba(150,122,80,0.5)'; g.lineWidth = 7;
  g.beginPath(); g.arc(0, 0, 430, 0, TAU); g.stroke();
  g.strokeStyle = 'rgba(150,122,80,0.32)'; g.lineWidth = 3;
  g.beginPath(); g.arc(0, 0, 385, 0, TAU); g.stroke();
  g.beginPath(); g.arc(0, 0, 150, 0, TAU); g.stroke();
  g.strokeStyle = 'rgba(150,122,80,0.25)'; g.lineWidth = 4;
  for (let i = 0; i < 12; i++) {
    const a = i * TAU / 12;
    g.beginPath(); g.moveTo(Math.cos(a) * 150, Math.sin(a) * 150); g.lineTo(Math.cos(a) * 385, Math.sin(a) * 385); g.stroke();
  }
  // звезда в центре
  g.strokeStyle = 'rgba(190,150,90,0.45)'; g.lineWidth = 5;
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, r = i % 2 === 0 ? 90 : 36;
    const px = Math.cos(a) * r, py = Math.sin(a) * r;
    if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
  }
  g.closePath(); g.stroke();
  g.restore();

  // круг возрождения
  g.strokeStyle = 'rgba(120,170,120,0.42)'; g.lineWidth = 5;
  g.beginPath(); g.arc(CONFIG.HERO_SPAWN.x, CONFIG.HERO_SPAWN.y, 66, 0, TAU); g.stroke();
  g.strokeStyle = 'rgba(120,170,120,0.22)'; g.lineWidth = 3;
  g.beginPath(); g.arc(CONFIG.HERO_SPAWN.x, CONFIG.HERO_SPAWN.y, 48, 0, TAU); g.stroke();

  // тёмная виньетка по краям арены
  const vg = g.createLinearGradient(0, WALL, 0, H - WALL);
  vg.addColorStop(0, 'rgba(0,0,0,0.35)'); vg.addColorStop(0.12, 'rgba(0,0,0,0)');
  vg.addColorStop(0.88, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.35)');
  g.fillStyle = vg; g.fillRect(WALL, WALL, W - 2 * WALL, H - 2 * WALL);
  const hg = g.createLinearGradient(WALL, 0, W - WALL, 0);
  hg.addColorStop(0, 'rgba(0,0,0,0.35)'); hg.addColorStop(0.12, 'rgba(0,0,0,0)');
  hg.addColorStop(0.88, 'rgba(0,0,0,0)'); hg.addColorStop(1, 'rgba(0,0,0,0.35)');
  g.fillStyle = hg; g.fillRect(WALL, WALL, W - 2 * WALL, H - 2 * WALL);

  _floorCanvas = c;
  return c;
}

function renderGame(ctx, game, time) {
  const cam = game.cam;
  const z = cam.zoom || 1;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);

  ctx.save();
  ctx.setTransform(2 * z, 0, 0, 2 * z, 0, 0);
  ctx.translate(-cam.x + cam.sx, -cam.y + cam.sy);

  if (game.location === 'hideout') drawHideoutWorld(ctx, game, time);
  else if (game.location === 'boss') drawBossWorld(ctx, game, time);
  else drawArenaWorld(ctx, game, time);

  if (game.hero && !game.hero.dead) drawHero(ctx, game, game.hero, time);

  for (const p of game.projectiles) drawProjectile(ctx, p);
  for (const s of game.slashes) drawSlash(ctx, s);
  for (const p of game.particles) drawParticle(ctx, p);
  for (const r of game.rings) drawRing(ctx, r);
  for (const f of game.floats) drawFloat(ctx, f);

  drawRangePreview(ctx, game);

  ctx.restore();

  // экранная виньетка (в экранных координатах, не зависит от зума)
  ctx.save();
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  const vg = ctx.createRadialGradient(640, 360, 240, 640, 360, 760);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, CONFIG.VIEW_W, CONFIG.VIEW_H);
  ctx.restore();
}

function drawArenaWorld(ctx, game, time) {
  // пол
  ctx.drawImage(getFloorCanvas(), 0, 0);

  drawWalls(ctx, time);
  drawGates(ctx, time);

  // зоны (под юнитами)
  for (const z of game.zones) drawZone(ctx, z, time);

  // маркер выбранной цели
  if (game.hero && game.hero.selectedTarget && !game.hero.selectedTarget.dead) {
    const t = game.hero.selectedTarget;
    const selColor = t.kind === 'barrel' ? '231,196,138' : '255,90,70';
    ctx.save();
    ctx.strokeStyle = 'rgba(' + selColor + ',' + (0.65 + 0.25 * Math.sin(time * 7)) + ')';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(t.x, t.y + 6, t.radius + 9, 0, TAU); ctx.stroke();
    ctx.restore();
  }

  // бочки и крипы
  for (const b of game.barrels) drawBarrel(ctx, b, time);
  for (const c of game.creeps) drawCreep(ctx, game, c, time);
}

/* =====================================================================
   Арена босса — отдельная локация для боссовых волн
   ===================================================================== */
let _bossCanvas = null;
function getBossCanvas() {
  if (_bossCanvas) return _bossCanvas;
  const w = WORLDS.boss.w, h = WORLDS.boss.h, T = WORLDS.boss.wall;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const rnd = mulberry32(5150001);

  g.fillStyle = '#1a1310';
  g.fillRect(0, 0, w, h);

  // плитка пола
  const TS = 80;
  for (let y = T; y < h - T; y += TS) {
    for (let x = T; x < w - T; x += TS) {
      const even = ((x / TS) + (y / TS)) % 2 === 0;
      const dx = Math.min(x + TS, w - T) - x, dy = Math.min(y + TS, h - T) - y;
      g.fillStyle = even ? '#2f2520' : '#2a201c';
      g.fillRect(x + 1, y + 1, dx - 2, dy - 2);
    }
  }

  // круглая боевая яма в центре
  const cx = w / 2, cy = h / 2;
  g.save();
  g.translate(cx, cy);
  const pit = g.createRadialGradient(0, 0, 60, 0, 0, 440);
  pit.addColorStop(0, '#45302a');
  pit.addColorStop(0.65, '#34231f');
  pit.addColorStop(1, '#241816');
  g.fillStyle = pit;
  g.beginPath(); g.arc(0, 0, 430, 0, TAU); g.fill();

  // кольца
  g.strokeStyle = '#7a5236'; g.lineWidth = 9;
  g.beginPath(); g.arc(0, 0, 430, 0, TAU); g.stroke();
  g.strokeStyle = 'rgba(201,154,90,0.35)'; g.lineWidth = 4;
  g.beginPath(); g.arc(0, 0, 400, 0, TAU); g.stroke();
  g.strokeStyle = 'rgba(201,154,90,0.22)'; g.lineWidth = 3;
  g.beginPath(); g.arc(0, 0, 240, 0, TAU); g.stroke();
  g.beginPath(); g.arc(0, 0, 110, 0, TAU); g.stroke();

  // руны по кругу
  g.fillStyle = 'rgba(255,150,90,0.35)';
  for (let i = 0; i < 16; i++) {
    const a = i * TAU / 16;
    g.save();
    g.translate(Math.cos(a) * 352, Math.sin(a) * 352);
    g.rotate(a + Math.PI / 2);
    g.fillRect(-3, -14, 6, 28);
    g.fillRect(-11, -4, 22, 6);
    g.restore();
  }
  // трещины с «лавой»
  for (let i = 0; i < 14; i++) {
    const a = rnd() * TAU, r0 = 110 + rnd() * 150, r1 = r0 + 50 + rnd() * 130;
    g.strokeStyle = 'rgba(255,110,50,' + (0.10 + rnd() * 0.14) + ')';
    g.lineWidth = 2 + rnd() * 3;
    g.beginPath();
    let px = Math.cos(a) * r0, py = Math.sin(a) * r0;
    g.moveTo(px, py);
    for (let k = 0; k < 4; k++) {
      const t = (k + 1) / 4;
      px = Math.cos(a + (rnd() - 0.5) * 0.25) * (r0 + (r1 - r0) * t);
      py = Math.sin(a + (rnd() - 0.5) * 0.25) * (r0 + (r1 - r0) * t);
      g.lineTo(px, py);
    }
    g.stroke();
  }
  g.restore();

  // стены-кладка
  g.fillStyle = '#140f0c';
  g.fillRect(0, 0, w, T); g.fillRect(0, h - T, w, T);
  g.fillRect(0, T, T, h - 2 * T); g.fillRect(w - T, T, T, h - 2 * T);
  g.fillStyle = 'rgba(84,62,46,0.55)';
  for (let x = 0; x < w; x += 110) { g.fillRect(x + 4, 10, 102, 26); g.fillRect(x + 4, h - 36, 102, 26); }
  for (let y = T; y < h - T; y += 110) { g.fillRect(10, y + 4, 26, 102); g.fillRect(w - 36, y + 4, 26, 102); }
  g.strokeStyle = '#5e3a2a'; g.lineWidth = 5;
  g.strokeRect(T, T, w - 2 * T, h - 2 * T);

  // вход внизу по центру
  g.fillStyle = '#0d0906';
  g.fillRect(w / 2 - 70, h - T, 140, T);
  g.strokeStyle = '#b58a4a'; g.lineWidth = 5;
  g.strokeRect(w / 2 - 70, h - T + 4, 140, T - 4);

  // пентаграмма/знак в центре
  g.save();
  g.translate(cx, cy);
  g.strokeStyle = 'rgba(201,154,90,0.28)'; g.lineWidth = 4;
  g.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + i * TAU * 2 / 5;
    const px = Math.cos(a) * 104, py = Math.sin(a) * 104;
    if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
  }
  g.closePath(); g.stroke();
  g.restore();

  _bossCanvas = c;
  return c;
}

function drawBrazier(ctx, x, y, time, color) {
  const f = 0.85 + 0.15 * Math.sin(time * 8 + x * 0.13);
  // чаша
  ctx.fillStyle = '#231812';
  ctx.beginPath(); ctx.ellipse(x, y + 6, 34, 16, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#4a3626'; ctx.strokeStyle = '#c99a5a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(x, y, 30, 12, 0, 0, TAU); ctx.fill(); ctx.stroke();
  // пламя (цвет темы босса)
  const g = ctx.createRadialGradient(x, y - 22, 2, x, y - 22, 72 * f);
  g.addColorStop(0, 'rgba(255,240,200,0.95)');
  g.addColorStop(0.3, rgba(color, 0.75));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(x, y - 22, 44 * f, 62 * f, 0, 0, TAU); ctx.fill();
  // искры
  for (let i = 0; i < 3; i++) {
    const t = (time * (0.7 + i * 0.17) + i * 0.41) % 1;
    ctx.fillStyle = rgba(color, (1 - t) * 0.8);
    ctx.beginPath(); ctx.arc(x + Math.sin(time * 2.3 + i * 2) * 18 * t, y - 28 - t * 70, 2.2, 0, TAU); ctx.fill();
  }
}

function drawBossWorld(ctx, game, time) {
  ctx.drawImage(getBossCanvas(), 0, 0);
  const col = game.boss ? game.boss.color : '#b23a2a';
  const pulse = 0.5 + 0.3 * Math.sin(time * 2.4);
  // свечение рун в центре в цвет босса
  const cx = WORLDS.boss.w / 2, cy = WORLDS.boss.h / 2;
  const g = ctx.createRadialGradient(cx, cy, 30, cx, cy, 400);
  g.addColorStop(0, rgba(col, 0.10 + 0.07 * pulse));
  g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, 400, 0, TAU); ctx.fill();
  ctx.save();
  ctx.strokeStyle = rgba(col, 0.35 + 0.3 * pulse); ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(cx, cy, 352, 0, TAU); ctx.stroke();
  ctx.restore();

  // чаши с огнём по углам ямы
  drawBrazier(ctx, cx - 330, cy - 250, time, col);
  drawBrazier(ctx, cx + 330, cy - 250, time, col);
  drawBrazier(ctx, cx - 330, cy + 250, time, col);
  drawBrazier(ctx, cx + 330, cy + 250, time, col);

  // вход
  const gateGlow = 0.4 + 0.2 * Math.sin(time * 3);
  const gg = ctx.createLinearGradient(0, WORLDS.boss.h - WORLDS.boss.wall - 30, 0, WORLDS.boss.h - 20);
  gg.addColorStop(0, 'rgba(255,140,60,0)'); gg.addColorStop(1, 'rgba(255,140,60,' + gateGlow + ')');
  ctx.fillStyle = gg;
  ctx.fillRect(cx - 66, WORLDS.boss.h - WORLDS.boss.wall - 30, 132, WORLDS.boss.wall + 10);

  // подпись
  ctx.save();
  ctx.font = 'bold 13px "Segoe UI", Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.8)';
  ctx.fillStyle = 'rgba(255,180,120,0.75)';
  const label = 'АРЕНА БОССА';
  ctx.strokeText(label, cx, WORLDS.boss.wall - 34 + 80);
  ctx.fillText(label, cx, WORLDS.boss.wall - 34 + 80);
  ctx.restore();

  // зоны
  for (const z of game.zones) drawZone(ctx, z, time);

  // выбранная цель
  if (game.hero && game.hero.selectedTarget && !game.hero.selectedTarget.dead) {
    const t = game.hero.selectedTarget;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,90,70,' + (0.65 + 0.25 * Math.sin(time * 7)) + ')';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(t.x, t.y + 6, t.radius + 9, 0, TAU); ctx.stroke();
    ctx.restore();
  }

  // крипы и босс
  for (const c of game.creeps) drawCreep(ctx, game, c, time);
}

/* Показ радиуса/зоны способности при наведении на её кнопку */
const PREVIEW_RADIUS = { war_q: 130, mag_w: 195 };
function drawRangePreview(ctx, game) {
  const hero = game.hero;
  if (!hero || hero.dead || game.previewSlot === null) return;
  const meta = ABILITIES[hero.def.abilities[game.previewSlot]];
  if (!meta) return;
  const r = meta.range > 0 ? meta.range : (PREVIEW_RADIUS[hero.def.abilities[game.previewSlot]] || 0);
  if (r <= 0) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,216,107,0.75)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([12, 10]);
  ctx.lineDashOffset = -performance.now() / 40;
  ctx.beginPath(); ctx.arc(hero.x, hero.y, r, 0, TAU); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(255,216,107,0.06)';
  ctx.beginPath(); ctx.arc(hero.x, hero.y, r, 0, TAU); ctx.fill();
  ctx.restore();
}

/* ------------------------- Стены и ворота ------------------------- */
function drawWalls(ctx, time) {
  const W = CONFIG.WORLD_W, H = CONFIG.WORLD_H, T = CONFIG.WALL;
  ctx.fillStyle = '#17120e';
  ctx.fillRect(0, 0, W, T); ctx.fillRect(0, H - T, W, T);
  ctx.fillRect(0, T, T, H - 2 * T); ctx.fillRect(W - T, T, T, H - 2 * T);

  // кладка
  ctx.fillStyle = 'rgba(70,56,40,0.55)';
  for (let x = 0; x < W; x += 110) {
    ctx.fillRect(x + 4, 12, 102, 34);
    ctx.fillRect(x + 4, H - 46, 102, 34);
  }
  for (let y = T; y < H - T; y += 110) {
    ctx.fillRect(12, y + 4, 34, 102);
    ctx.fillRect(W - 46, y + 4, 34, 102);
  }
  ctx.fillStyle = 'rgba(255,225,170,0.06)';
  for (let x = 0; x < W; x += 110) { ctx.fillRect(x + 4, 12, 102, 4); ctx.fillRect(x + 4, H - 46, 102, 4); }
  for (let y = T; y < H - T; y += 110) { ctx.fillRect(12, y + 4, 4, 102); ctx.fillRect(W - 46, y + 4, 4, 102); }

  // внутренняя кромка
  ctx.strokeStyle = '#6e5b3e'; ctx.lineWidth = 5;
  ctx.strokeRect(T, T, W - 2 * T, H - 2 * T);
  ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 10;
  ctx.strokeRect(T - 7, T - 7, W - 2 * T + 14, H - 2 * T + 14);
}

function drawGates(ctx, time) {
  const T = CONFIG.WALL;
  const glow = 0.55 + 0.25 * Math.sin(time * 3);
  for (const g of CONFIG.GATES) {
    const spread = g.spread || 140;
    ctx.save();
    ctx.fillStyle = '#0d0906';
    ctx.strokeStyle = '#b58a4a'; ctx.lineWidth = 5;
    if (g.dir === Math.PI / 2) {
      // ворота в верхней стене: проём [g.x - spread, g.x + spread]
      const x0 = g.x - spread, w = spread * 2;
      ctx.fillRect(x0, 0, w, T + 16);
      ctx.strokeRect(x0, 0, w, T + 16);
      // колонны
      ctx.fillStyle = '#3d2f1f';
      ctx.fillRect(x0 - 16, 0, 16, T + 34); ctx.fillRect(x0 + w, 0, 16, T + 34);
      ctx.fillStyle = '#c99a5a';
      ctx.fillRect(x0 - 16, T + 26, 16, 8); ctx.fillRect(x0 + w, T + 26, 16, 8);
      const grad = ctx.createLinearGradient(0, 0, 0, T + 40);
      grad.addColorStop(0, 'rgba(255,120,50,0)'); grad.addColorStop(1, 'rgba(255,120,50,' + glow * 0.4 + ')');
      ctx.fillStyle = grad; ctx.fillRect(x0 + 2, 2, w - 4, T + 30);
      torch(ctx, x0 + 30, T + 20, time); torch(ctx, x0 + w - 30, T + 20, time);
    } else {
      // ворота в левой стене: проём [g.y - spread, g.y + spread]
      const y0 = g.y - spread, h = spread * 2;
      ctx.fillRect(0, y0, T + 16, h);
      ctx.strokeRect(0, y0, T + 16, h);
      ctx.fillStyle = '#3d2f1f';
      ctx.fillRect(0, y0 - 16, T + 34, 16); ctx.fillRect(0, y0 + h, T + 34, 16);
      ctx.fillStyle = '#c99a5a';
      ctx.fillRect(T + 26, y0 - 16, 8, 16); ctx.fillRect(T + 26, y0 + h, 8, 16);
      const grad = ctx.createLinearGradient(0, 0, T + 40, 0);
      grad.addColorStop(0, 'rgba(255,120,50,0)'); grad.addColorStop(1, 'rgba(255,120,50,' + glow * 0.4 + ')');
      ctx.fillStyle = grad; ctx.fillRect(2, y0 + 2, T + 30, h - 4);
      torch(ctx, T + 20, y0 + 30, time); torch(ctx, T + 20, y0 + h - 30, time);
    }
    ctx.restore();
  }

  // подпись зон спавна
  ctx.save();
  ctx.font = 'bold 13px "Segoe UI", Arial';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,170,110,0.75)';
  ctx.fillText('СПАВН', CONFIG.GATES[0].x, T + 56);
  ctx.save();
  ctx.translate(T + 56, CONFIG.GATES[1].y);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('СПАВН', 0, 0);
  ctx.restore();
  ctx.restore();
}

function torch(ctx, x, y, time) {
  const f = 0.8 + 0.2 * Math.sin(time * 11 + x);
  ctx.fillStyle = '#3a2a18'; ctx.fillRect(x - 3, y - 2, 6, 14);
  const g = ctx.createRadialGradient(x, y - 4, 1, x, y - 4, 34 * f);
  g.addColorStop(0, 'rgba(255,210,120,0.9)'); g.addColorStop(0.35, 'rgba(255,130,40,0.55)'); g.addColorStop(1, 'rgba(255,90,20,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - 4, 34 * f, 0, TAU); ctx.fill();
}

/* =====================================================================
   Hideout — безопасная локация для передышки
   ===================================================================== */
let _hideoutCanvas = null;
function getHideoutCanvas() {
  if (_hideoutCanvas) return _hideoutCanvas;
  const w = WORLDS.hideout.w, h = WORLDS.hideout.h, T = WORLDS.hideout.wall;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const rnd = mulberry32(777001);

  // пол — деревянные доски
  g.fillStyle = '#2a2018';
  g.fillRect(0, 0, w, h);
  const plankH = 46;
  for (let y = T; y < h - T; y += plankH) {
    const row = Math.floor((y - T) / plankH);
    for (let x = T - ((row % 2) * 90); x < w - T; x += 180) {
      g.fillStyle = row % 2 === 0 ? '#4a3726' : '#43311f';
      g.fillRect(x + 1, y + 1, 178, plankH - 2);
      g.fillStyle = 'rgba(0,0,0,0.16)';
      g.fillRect(x, y, 2, plankH);
      if (rnd() < 0.5) {
        g.strokeStyle = 'rgba(255,220,170,0.05)'; g.lineWidth = 2;
        g.beginPath(); g.moveTo(x + 12, y + 8 + rnd() * (plankH - 16)); g.lineTo(x + 168, y + 8 + rnd() * (plankH - 16)); g.stroke();
      }
    }
  }
  // тёплый круг у костра
  const cg = g.createRadialGradient(700, 240, 20, 700, 240, 340);
  cg.addColorStop(0, 'rgba(255,170,80,0.16)'); cg.addColorStop(1, 'rgba(255,170,80,0)');
  g.fillStyle = cg; g.beginPath(); g.arc(700, 240, 340, 0, TAU); g.fill();

  // ковёр
  g.save();
  g.translate(700, 470);
  g.fillStyle = 'rgba(90,35,30,0.75)';
  g.fillRect(-190, -95, 380, 190);
  g.strokeStyle = '#c99a5a'; g.lineWidth = 6;
  g.strokeRect(-190, -95, 380, 190);
  g.strokeStyle = 'rgba(201,154,90,0.5)'; g.lineWidth = 3;
  g.strokeRect(-168, -73, 336, 146);
  g.restore();

  // стены-кладка
  g.fillStyle = '#17120e';
  g.fillRect(0, 0, w, T); g.fillRect(0, h - T, w, T);
  g.fillRect(0, T, T, h - 2 * T); g.fillRect(w - T, T, T, h - 2 * T);
  g.fillStyle = 'rgba(70,56,40,0.6)';
  for (let x = 0; x < w; x += 110) { g.fillRect(x + 4, 10, 102, 26); g.fillRect(x + 4, h - 36, 102, 26); }
  for (let y = T; y < h - T; y += 110) { g.fillRect(10, y + 4, 26, 102); g.fillRect(w - 36, y + 4, 26, 102); }
  g.strokeStyle = '#6e5b3e'; g.lineWidth = 5;
  g.strokeRect(T, T, w - 2 * T, h - 2 * T);

  // сундук слева
  g.save();
  g.translate(280, 250);
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(4, 26, 62, 18, 0, 0, TAU); g.fill();
  g.fillStyle = '#6b4424'; g.strokeStyle = '#c99a5a'; g.lineWidth = 4;
  g.beginPath(); g.rect(-56, -22, 112, 48); g.fill(); g.stroke();
  g.fillStyle = '#54331a'; g.beginPath(); g.rect(-56, -22, 112, 18); g.fill();
  g.fillStyle = '#ffd86b'; g.fillRect(-8, -8, 16, 16);
  g.restore();

  // основание сцены лавки (справа сверху)
  // (сама лавка рисуется динамически)
  // портал выхода (снизу по центру) — основание
  g.fillStyle = '#0d0906';
  g.fillRect(700 - 70, h - T, 140, T);
  g.strokeStyle = '#c99a5a'; g.lineWidth = 4;
  g.strokeRect(700 - 70, h - T + 4, 140, T - 4);

  _hideoutCanvas = c;
  return c;
}

function drawHideoutWorld(ctx, game, time) {
  ctx.drawImage(getHideoutCanvas(), 0, 0);
  // факелы
  torch(ctx, 190, 78, time); torch(ctx, 1210, 78, time);
  torch(ctx, 78, 300, time); torch(ctx, 1322, 300, time);
  torch(ctx, 78, 560, time); torch(ctx, 1322, 560, time);

  // костёр
  drawBonfire(ctx, 700, 232, time);

  // лавка
  drawShopStall(ctx, 1050, 250, time);

  // портал «На арену»
  drawPortal(ctx, 700, 692, time, game);
}

function drawBonfire(ctx, x, y, time) {
  ctx.save();
  // камни
  for (let i = 0; i < 10; i++) {
    const a = i * TAU / 10;
    ctx.fillStyle = i % 2 ? '#5a5148' : '#6b6157';
    ctx.strokeStyle = '#241c14'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * 40, y + Math.sin(a) * 24, 11, 8, a, 0, TAU); ctx.fill(); ctx.stroke();
  }
  // угли
  ctx.fillStyle = '#2a160c';
  ctx.beginPath(); ctx.ellipse(x, y, 34, 19, 0, 0, TAU); ctx.fill();
  // поленья
  ctx.strokeStyle = '#4a2d17'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - 26, y + 6); ctx.lineTo(x + 22, y - 6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 20, y - 8); ctx.lineTo(x + 26, y + 8); ctx.stroke();
  // пламя
  for (let i = 0; i < 3; i++) {
    const f = 0.8 + 0.2 * Math.sin(time * 9 + i * 2.1);
    const fh = (46 - i * 10) * f, fw = 18 - i * 4;
    const fx = x + Math.sin(time * 3 + i) * 4;
    const g = ctx.createRadialGradient(fx, y - fh * 0.35, 2, fx, y - fh * 0.35, fh);
    g.addColorStop(0, i === 0 ? 'rgba(255,245,200,0.95)' : 'rgba(255,220,140,0.9)');
    g.addColorStop(0.45, 'rgba(255,150,50,0.85)');
    g.addColorStop(1, 'rgba(255,90,20,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(fx, y - fh * 0.35, fw, fh * 0.72, 0, 0, TAU); ctx.fill();
  }
  // искры
  for (let i = 0; i < 5; i++) {
    const t = (time * (0.6 + i * 0.13) + i * 0.37) % 1;
    const sx = x + Math.sin(time * 2 + i * 2.2) * 26 * t;
    const sy = y - 20 - t * 90;
    ctx.fillStyle = 'rgba(255,190,90,' + (1 - t) * 0.8 + ')';
    ctx.beginPath(); ctx.arc(sx, sy, 2.2, 0, TAU); ctx.fill();
  }
  // свет
  const lg = ctx.createRadialGradient(x, y - 10, 30, x, y - 10, 260);
  lg.addColorStop(0, 'rgba(255,160,70,0.20)'); lg.addColorStop(1, 'rgba(255,160,70,0)');
  ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(x, y - 10, 260, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawShopStall(ctx, x, y, time) {
  ctx.save();
  ctx.translate(x, y);
  // тень
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 30, 112, 30, 0, 0, TAU); ctx.fill();
  // навес
  ctx.fillStyle = '#5a2f28'; ctx.strokeStyle = '#c99a5a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.rect(-92, -56, 184, 66); ctx.fill(); ctx.stroke();
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#7a3f33' : '#d9b27a';
    ctx.fillRect(-88 + i * 25.2, -52, 25.2, 22);
  }
  ctx.fillStyle = '#3a2414'; ctx.fillRect(-84, 4, 168, 18);
  ctx.fillStyle = '#6b4424'; ctx.fillRect(-84, 20, 168, 6);
  // товары
  ctx.font = '20px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('🧪', -52, 8); ctx.fillText('⚔', -18, 8); ctx.fillText('🛡', 22, 8); ctx.fillText('🔮', 56, 8);
  ctx.font = 'bold 14px "Segoe UI", Arial'; ctx.fillStyle = '#ffe3a1';
  ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.lineWidth = 4;
  ctx.strokeText('ЛАВКА', 0, -76); ctx.fillText('ЛАВКА', 0, -76);
  ctx.font = '11px "Segoe UI", Arial'; ctx.fillStyle = '#e6d2a8';
  ctx.lineWidth = 3;
  ctx.strokeText('B — купить', 0, 66); ctx.fillText('B — купить', 0, 66);
  // тёплый свет + блик
  const g = ctx.createRadialGradient(0, 0, 20, 0, 0, 190);
  g.addColorStop(0, 'rgba(255,190,90,0.12)'); g.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 190, 0, TAU); ctx.fill();
  ctx.restore();
  // факел у лавки
  torch(ctx, x - 130, y - 20, time);
}

function drawPortal(ctx, x, y, time, game) {
  const pulse = 0.85 + 0.15 * Math.sin(time * 4);
  ctx.save();
  const g = ctx.createRadialGradient(x, y, 6, x, y, 86 * pulse);
  g.addColorStop(0, 'rgba(255,240,200,0.85)');
  g.addColorStop(0.35, 'rgba(255,180,80,0.55)');
  g.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, 70 * pulse, 46 * pulse, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,220,150,0.9)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(x, y, 52, 30, 0, 0, TAU); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,170,90,0.7)'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.ellipse(x, y, 40, 22, 0, time * 3, time * 3 + 4.4); ctx.stroke();
  for (let i = 0; i < 6; i++) {
    const t = (time * 0.7 + i / 6) % 1;
    const px = x + Math.sin(time * 2 + i * 1.7) * 34 * (1 - t);
    const py = y + 10 - t * 70;
    ctx.fillStyle = 'rgba(255,210,130,' + (1 - t) * 0.8 + ')';
    ctx.beginPath(); ctx.arc(px, py, 2.4, 0, TAU); ctx.fill();
  }
  ctx.restore();
  // подпись
  ctx.save();
  ctx.font = 'bold 15px "Segoe UI", Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  let label = 'НА АРЕНУ';
  if (game && game.nextWaveTimer !== null) label = 'ВОЛНА ' + (game.wave + 1) + ' ЧЕРЕЗ ' + Math.max(0, Math.ceil(game.nextWaveTimer)) + ' с';
  ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  ctx.strokeText(label, x, y - 86);
  ctx.fillStyle = '#ffe3a1'; ctx.fillText(label, x, y - 86);
  ctx.font = '12px "Segoe UI", Arial';
  ctx.lineWidth = 3;
  const hint = 'Пробел / Enter — в бой досрочно';
  ctx.strokeText(hint, x, y + 50);
  ctx.fillStyle = '#d9c8a4'; ctx.fillText(hint, x, y + 50);
  ctx.restore();
}

/* ------------------------- Бочки ------------------------- */
function drawBarrel(ctx, b, time) {
  const wob = b.wobble > 0 ? Math.sin(b.wobble * 22) * 3 * b.wobble : 0;
  ctx.save();
  ctx.translate(b.x + wob, b.y);
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.beginPath(); ctx.ellipse(3, 9, 24, 15, 0, 0, TAU); ctx.fill();
  const g = ctx.createRadialGradient(-8, -8, 3, 0, 0, 26);
  g.addColorStop(0, '#c08a4a'); g.addColorStop(0.55, '#8a5a2c'); g.addColorStop(1, '#4a2c14');
  ctx.fillStyle = b.hitFlash > 0 ? '#ffe0b0' : g;
  ctx.beginPath(); ctx.arc(0, 0, 23, 0, TAU); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#3a2412';
  ctx.beginPath(); ctx.arc(0, 0, 23, 0, TAU); ctx.stroke();
  ctx.strokeStyle = '#2f1d0e'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(0, 0, 16, 0, TAU); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-15, -5); ctx.lineTo(15, 5); ctx.moveTo(-15, 5); ctx.lineTo(15, -5); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,220,160,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, 20, Math.PI * 1.05, Math.PI * 1.6); ctx.stroke();
  ctx.restore();
  if (b.hp < b.maxHp) {
    const w = 40, x = b.x - w / 2, y = b.y - 36;
    ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(x, y, w, 5);
    ctx.fillStyle = '#caa46a'; ctx.fillRect(x + 1, y + 1, (w - 2) * (b.hp / b.maxHp), 3);
  }
}

/* ------------------------- Крипы и боссы ------------------------- */
function drawCreep(ctx, game, c, time) {
  const r = c.radius;
  // телеграф/вихрь
  ctx.save();
  if (c.isBoss) {
    const pulse = 0.5 + 0.3 * Math.sin(time * 4 + c.x);
    const g = ctx.createRadialGradient(c.x, c.y, r * 0.5, c.x, c.y, r * 2.1);
    g.addColorStop(0, rgba(c.color, 0.28)); g.addColorStop(1, rgba(c.color, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c.x, c.y, r * 2.1, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(c.color, 0.35 + pulse * 0.25); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(c.x, c.y, r * 1.45, time * 1.6, time * 1.6 + 4.6); ctx.stroke();
  }
  if (c.whirlTime > 0) {
    ctx.strokeStyle = 'rgba(255,170,80,0.75)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(c.x, c.y, 105, 0, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,220,150,0.45)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(c.x, c.y, 99, 0, TAU); ctx.stroke();
    for (let i = 0; i < 3; i++) {
      const a = time * 14 + i * TAU / 3;
      ctx.strokeStyle = 'rgba(255,210,130,0.8)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(c.x, c.y, 62 + i * 16, a, a + 1.2); ctx.stroke();
    }
  }
  ctx.restore();

  // тень
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.beginPath(); ctx.ellipse(c.x + 3, c.y + r * 0.55, r * 0.95, r * 0.5, 0, 0, TAU); ctx.fill();

  // замах
  let ox = 0, oy = 0;
  if (c.attackAnimT > 0) {
    const k = Math.sin((1 - c.attackAnimT / 0.26) * Math.PI);
    ox = Math.cos(c.facing) * k * 7; oy = Math.sin(c.facing) * k * 7;
  }
  const x = c.x + ox, y = c.y + oy;

  // замедление — ледяной ореол
  if (c.slowTime > 0) {
    ctx.strokeStyle = 'rgba(140,210,255,0.75)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(c.x, c.y, r + 6, 0, TAU); ctx.stroke();
    ctx.fillStyle = 'rgba(140,210,255,0.16)';
    ctx.beginPath(); ctx.arc(c.x, c.y, r + 5, 0, TAU); ctx.fill();
  }

  ctx.save();
  if (c.isImage) ctx.globalAlpha = 0.72;

  // тело
  const grad = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.15, x, y, r * 1.05);
  grad.addColorStop(0, shade(c.color, 0.35));
  grad.addColorStop(0.6, c.color);
  grad.addColorStop(1, shade(c.color, -0.45));
  ctx.fillStyle = c.hitFlash > 0 ? '#fff3e0' : grad;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.lineWidth = c.isBoss ? 4 : 2.5;
  ctx.strokeStyle = c.isBoss ? '#f0c27a' : 'rgba(15,10,8,0.85)';
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();

  // «лицо» / направление
  const fx = Math.cos(c.facing), fy = Math.sin(c.facing);
  ctx.fillStyle = 'rgba(255,245,220,0.92)';
  const px = -fy, py = fx;
  ctx.beginPath(); ctx.arc(x + fx * r * 0.45 + px * r * 0.28, y + fy * r * 0.45 + py * r * 0.28, Math.max(2, r * 0.13), 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(x + fx * r * 0.45 - px * r * 0.28, y + fy * r * 0.45 - py * r * 0.28, Math.max(2, r * 0.13), 0, TAU); ctx.fill();
  ctx.fillStyle = '#1a120c';
  ctx.beginPath(); ctx.arc(x + fx * r * 0.68 + px * r * 0.28, y + fy * r * 0.68 + py * r * 0.28, Math.max(1.2, r * 0.07), 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(x + fx * r * 0.68 - px * r * 0.28, y + fy * r * 0.68 - py * r * 0.28, Math.max(1.2, r * 0.07), 0, TAU); ctx.fill();

  // оружие
  ctx.lineCap = 'round';
  if (c.ranged) {
    ctx.strokeStyle = c.isBoss ? '#d8ffb0' : '#e7c68a'; ctx.lineWidth = c.isBoss ? 4 : 2.5;
    ctx.beginPath();
    ctx.arc(x + fx * r * 1.05, y + fy * r * 1.05, r * 0.6, c.facing - 1.0, c.facing + 1.0, false);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x + fx * r * 1.05 + Math.cos(c.facing - 1.0) * r * 0.6, y + fy * r * 1.05 + Math.sin(c.facing - 1.0) * r * 0.6);
    ctx.lineTo(x + fx * r * 1.05 + Math.cos(c.facing + 1.0) * r * 0.6, y + fy * r * 1.05 + Math.sin(c.facing + 1.0) * r * 0.6);
    ctx.stroke();
  } else {
    // меч / дубина
    const len = c.isBoss ? r * 1.35 : r * 0.95;
    const sx = x + fx * r * 0.9 + px * r * 0.55, sy = y + fy * r * 0.9 + py * r * 0.55;
    const ang = c.facing + (c.attackAnimT > 0 ? -0.9 * (c.attackAnimT / 0.26) : -0.35);
    const ex = sx + Math.cos(ang) * len, ey = sy + Math.sin(ang) * len;
    ctx.strokeStyle = c.isBoss ? '#ffe2a8' : '#cfd3d8'; ctx.lineWidth = c.isBoss ? 6 : 3.5;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.strokeStyle = '#5a3a1c'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(ang) * len * 0.3, sy + Math.sin(ang) * len * 0.3); ctx.stroke();
  }

  // корона босса
  if (c.isBoss) {
    ctx.fillStyle = '#ffd86b'; ctx.strokeStyle = '#5a3a0c'; ctx.lineWidth = 2;
    ctx.beginPath();
    const cy = y - r - 8;
    ctx.moveTo(x - 14, cy + 10); ctx.lineTo(x - 16, cy - 4); ctx.lineTo(x - 7, cy + 3); ctx.lineTo(x, cy - 8);
    ctx.lineTo(x + 7, cy + 3); ctx.lineTo(x + 16, cy - 4); ctx.lineTo(x + 14, cy + 10); ctx.closePath();
    ctx.fill(); ctx.stroke();
  }
  ctx.restore();

  // оглушение — звёздочки
  if (c.stun > 0) {
    ctx.save();
    ctx.font = 'bold 15px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let i = 0; i < 3; i++) {
      const a = time * 6 + i * TAU / 3;
      ctx.fillStyle = '#ffe27a';
      ctx.fillText('✦', c.x + Math.cos(a) * (r * 0.7), c.y - r - 12 + Math.sin(a) * 4);
    }
    ctx.restore();
  }

  // полоска здоровья
  if (!c.isBoss) drawHealthBar(ctx, c.x, c.y - r - (c.isImage ? 14 : 14), Math.max(34, r * 2), 6, c.hp / c.maxHp, c.isImage ? '#e6a85a' : '#e0503c');
}

function drawHealthBar(ctx, cx, topY, w, h, frac, color) {
  const x = cx - w / 2, y = topY - h;
  ctx.fillStyle = 'rgba(8,6,4,0.82)'; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = '#2a1d15'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color; ctx.fillRect(x, y, w * clamp(frac, 0, 1), h);
  ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(x, y, w * clamp(frac, 0, 1), Math.max(1, h * 0.4));
}

/* ------------------------- Герой ------------------------- */
function drawHero(ctx, game, h, time) {
  const r = h.radius, x = h.x, y = h.y;
  const fx = Math.cos(h.facing), fy = Math.sin(h.facing);
  const px = -fy, py = fx;

  // ауры способностей
  if (h.buffs.fury > 0) {
    ctx.save();
    const g = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 2.2);
    g.addColorStop(0, 'rgba(255,110,50,0.38)'); g.addColorStop(1, 'rgba(255,80,30,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 2.2, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,150,70,0.85)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, r + 11 + Math.sin(time * 12) * 2, time * 5, time * 5 + 4.4); ctx.stroke();
    ctx.restore();
  }
  if (h.buffs.warcry > 0) {
    ctx.strokeStyle = 'rgba(255,170,90,0.6)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(x, y, r + 15, 0, TAU); ctx.stroke();
  }
  if (h.buffs.arcSpeed > 0) {
    ctx.strokeStyle = 'rgba(150,235,140,0.65)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(x, y, r + 14, 0, TAU); ctx.stroke();
  }
  if (h.invuln > 0) {
    ctx.strokeStyle = 'rgba(255,255,220,' + (0.35 + 0.3 * Math.sin(time * 18)) + ')'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, r + 8, 0, TAU); ctx.stroke();
  }

  // круг выделения
  ctx.save();
  ctx.strokeStyle = 'rgba(120,220,130,0.55)'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.ellipse(x, y + 8, r + 12, (r + 12) * 0.52, 0, 0, TAU); ctx.stroke();
  ctx.restore();

  // тень
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath(); ctx.ellipse(x + 3, y + r * 0.6, r * 1.0, r * 0.5, 0, 0, TAU); ctx.fill();

  // рывок — шлейф
  if (h.dash) {
    for (let i = 1; i <= 4; i++) {
      ctx.fillStyle = rgba(h.color, 0.10 * (5 - i));
      ctx.beginPath(); ctx.arc(x - Math.cos(h.facing) * i * 18, y - Math.sin(h.facing) * i * 18, r * (1 - i * 0.1), 0, TAU); ctx.fill();
    }
  }

  // замах
  let ox = 0, oy = 0;
  if (h.attackAnimT > 0) {
    const k = Math.sin((1 - h.attackAnimT / 0.26) * Math.PI);
    ox = fx * k * 8; oy = fy * k * 8;
  }
  const ax = x + ox, ay = y + oy;

  // тело
  const grad = ctx.createRadialGradient(ax - r * 0.35, ay - r * 0.45, r * 0.15, ax, ay, r * 1.1);
  grad.addColorStop(0, shade(h.color, 0.42));
  grad.addColorStop(0.62, h.color);
  grad.addColorStop(1, shade(h.color, -0.5));
  ctx.fillStyle = h.hitFlash > 0 ? '#ffe9e0' : grad;
  ctx.beginPath(); ctx.arc(ax, ay, r, 0, TAU); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#f0d08a';
  ctx.beginPath(); ctx.arc(ax, ay, r, 0, TAU); ctx.stroke();
  ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(30,20,10,0.8)';
  ctx.beginPath(); ctx.arc(ax, ay, r - 3, 0, TAU); ctx.stroke();

  // буква-аватар
  ctx.save();
  ctx.font = '900 ' + Math.round(r * 1.05) + 'px "Segoe UI", Arial';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillText(h.avatar, ax + 1.5, ay + r * 0.14 + 1.5);
  ctx.fillStyle = '#fff6e0'; ctx.fillText(h.avatar, ax, ay + r * 0.12);
  ctx.restore();

  // оружие в руках
  ctx.lineCap = 'round';
  if (h.def.id === 'warrior') {
    // щит и меч
    const shx = ax + px * r * 0.95 - fx * r * 0.1, shy = ay + py * r * 0.95 - fy * r * 0.1;
    ctx.fillStyle = '#8f959e'; ctx.strokeStyle = '#f0d08a'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(shx, shy, r * 0.52, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#5a6068'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(shx, shy, r * 0.28, 0, TAU); ctx.stroke();
    const ang = h.facing + (h.attackAnimT > 0 ? -1.0 * (h.attackAnimT / 0.26) : 0.45);
    const sx = ax - px * r * 0.9 + fx * r * 0.2, sy = ay - py * r * 0.9 + fy * r * 0.2;
    const len = r * 1.5;
    ctx.strokeStyle = '#e8edf2'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len); ctx.stroke();
    ctx.strokeStyle = '#c99a5a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(ang) * len * 0.22, sy + Math.sin(ang) * len * 0.22); ctx.stroke();
  } else if (h.def.id === 'archer') {
    const bx = ax + fx * r * 0.95, by = ay + fy * r * 0.95;
    ctx.strokeStyle = '#d8b06a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(bx, by, r * 0.78, h.facing - 1.05, h.facing + 1.05); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(bx + Math.cos(h.facing - 1.05) * r * 0.78, by + Math.sin(h.facing - 1.05) * r * 0.78);
    ctx.lineTo(bx + Math.cos(h.facing + 1.05) * r * 0.78, by + Math.sin(h.facing + 1.05) * r * 0.78);
    ctx.stroke();
    // стрела на натяжении при замахе
    if (h.attackAnimT > 0) {
      ctx.strokeStyle = '#ffe6a0'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(bx - fx * r * 0.4, by - fy * r * 0.4); ctx.lineTo(bx + fx * r * 1.0, by + fy * r * 1.0); ctx.stroke();
    }
  } else {
    // посох мага
    const sx = ax + px * r * 1.05 + fx * r * 0.25, sy = ay + py * r * 1.05 + fy * r * 0.25;
    const tx = sx + fx * r * 0.7 + px * r * 0.25, ty = sy + fy * r * 0.7 + py * r * 0.25;
    ctx.strokeStyle = '#8a5a2e'; ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(tx, ty); ctx.stroke();
    const pulse = 0.85 + 0.15 * Math.sin(time * 6);
    const g = ctx.createRadialGradient(tx, ty, 1, tx, ty, r * 0.75 * pulse);
    g.addColorStop(0, '#fff3c8'); g.addColorStop(0.4, '#ffb85a'); g.addColorStop(1, 'rgba(255,140,50,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(tx, ty, r * 0.75 * pulse, 0, TAU); ctx.fill();
  }

  // заклинание — свечение
  if (h.castAnim > 0) {
    const k = h.castAnim / 0.35;
    const g = ctx.createRadialGradient(ax + fx * r, ay + fy * r, 1, ax + fx * r, ay + fy * r, r * 1.9 * k);
    g.addColorStop(0, 'rgba(255,240,190,0.85)'); g.addColorStop(1, 'rgba(255,200,90,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ax + fx * r, ay + fy * r, r * 1.9 * k, 0, TAU); ctx.fill();
  }

  // полоса здоровья над героем не нужна (есть HUD), но индикатор уровня
  ctx.save();
  ctx.font = 'bold 11px "Segoe UI", Arial'; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.beginPath(); ctx.arc(ax, ay - r - 12, 9, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#c9a55e'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#ffe3a1'; ctx.textBaseline = 'middle'; ctx.fillText(String(h.level), ax, ay - r - 11.5);
  ctx.restore();
}

/* ------------------------- Снаряды ------------------------- */
function drawProjectile(ctx, p) {
  const ang = p.angle || 0;
  // шлейф
  if (p.trail && p.trail.length > 1 && p.ptype !== 'arrow') {
    for (let i = 0; i < p.trail.length; i++) {
      const t = p.trail[i];
      const k = (i + 1) / p.trail.length;
      ctx.fillStyle = rgba(p.color, 0.22 * k);
      ctx.beginPath(); ctx.arc(t.x, t.y, p.radius * (0.4 + 0.5 * k), 0, TAU); ctx.fill();
    }
  }
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(ang);
  switch (p.ptype) {
    case 'arrow': {
      ctx.strokeStyle = p.color; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-20, 0); ctx.lineTo(8, 0); ctx.stroke();
      ctx.fillStyle = '#fff0b0';
      ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(4, -4.5); ctx.lineTo(4, 4.5); ctx.closePath(); ctx.fill();
      break;
    }
    case 'pierce': {
      const g = ctx.createLinearGradient(-40, 0, 14, 0);
      g.addColorStop(0, 'rgba(255,224,138,0)'); g.addColorStop(1, '#fff3c4');
      ctx.strokeStyle = g; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-42, 0); ctx.lineTo(10, 0); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(6, -8); ctx.lineTo(9, 0); ctx.lineTo(6, 8); ctx.closePath(); ctx.fill();
      break;
    }
    case 'creepArrow': {
      ctx.strokeStyle = p.color; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(7, 0); ctx.stroke();
      ctx.fillStyle = '#ffe3b0';
      ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(3, -3.5); ctx.lineTo(3, 3.5); ctx.closePath(); ctx.fill();
      break;
    }
    case 'fireball': {
      const r = p.radius;
      const g = ctx.createRadialGradient(0, 0, 1, 0, 0, r * 1.9);
      g.addColorStop(0, '#fff6d8'); g.addColorStop(0.35, '#ffb347'); g.addColorStop(0.7, 'rgba(255,110,40,0.7)'); g.addColorStop(1, 'rgba(255,80,20,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * 1.9, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff1c0'; ctx.beginPath(); ctx.arc(0, 0, r * 0.55, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,170,80,0.5)';
      ctx.beginPath(); ctx.ellipse(-r * 1.4, 0, r * 1.6, r * 0.5, 0, 0, TAU); ctx.fill();
      break;
    }
    case 'poison': {
      const r = p.radius;
      const g = ctx.createRadialGradient(0, 0, 1, 0, 0, r * 2);
      g.addColorStop(0, '#eaffd0'); g.addColorStop(0.4, '#8be07a'); g.addColorStop(1, 'rgba(80,200,90,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * 2, 0, TAU); ctx.fill();
      break;
    }
    default: { // orb
      const r = p.radius;
      const g = ctx.createRadialGradient(0, 0, 1, 0, 0, r * 1.8);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, p.color); g.addColorStop(1, rgba(p.color, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * 1.8, 0, TAU); ctx.fill();
    }
  }
  ctx.restore();
}

/* ------------------------- Зоны ------------------------- */
function drawZone(ctx, z, time) {
  if (z.kind === 'telegraph') {
    const k = clamp(z.time / z.duration, 0, 1);
    ctx.save();
    ctx.fillStyle = rgba(z.color, 0.12);
    ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(z.color, 0.85); ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, TAU); ctx.stroke();
    ctx.fillStyle = rgba(z.color, 0.22);
    ctx.beginPath(); ctx.arc(z.x, z.y, z.r * k, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba('#ffe6d0', 0.8); ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(z.x, z.y, z.r * k, 0, TAU); ctx.stroke();
    ctx.setLineDash([10, 10]); ctx.lineDashOffset = -time * 40;
    ctx.strokeStyle = rgba(z.color, 0.5); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(z.x, z.y, z.r * 0.62, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  } else if (z.kind === 'rain') {
    const fade = Math.min(1, z.time * 6, (z.duration - z.time) * 2.5);
    ctx.save();
    ctx.fillStyle = rgba(z.color, 0.09 * fade);
    ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(z.color, 0.6 * fade); ctx.lineWidth = 3;
    ctx.setLineDash([14, 9]); ctx.lineDashOffset = -time * 60;
    ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  } else if (z.kind === 'burn') {
    const fade = Math.min(1, z.time * 5, (z.duration - z.time) * 2.5);
    ctx.save();
    const g = ctx.createRadialGradient(z.x, z.y, z.r * 0.1, z.x, z.y, z.r);
    g.addColorStop(0, rgba('#ffb347', 0.30 * fade)); g.addColorStop(0.7, rgba('#ff7a2a', 0.20 * fade)); g.addColorStop(1, rgba('#ff5a1a', 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba('#ff8a3c', 0.45 * fade); ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, TAU); ctx.stroke();
    // языки пламени
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4 + time * 0.8, r = (i * 37 % 100) / 100 * z.r * 0.8;
      const fx = z.x + Math.cos(a) * r, fy = z.y + Math.sin(a) * r;
      const h = 12 + 7 * Math.sin(time * 9 + i * 2.1);
      ctx.fillStyle = 'rgba(255,170,70,' + 0.32 * fade + ')';
      ctx.beginPath(); ctx.ellipse(fx, fy - h * 0.3, 6, h * 0.7, 0, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
}

function drawSlash(ctx, s) {
  const k = s.life / s.maxLife;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  ctx.strokeStyle = rgba(s.color, 0.85 * k);
  ctx.lineWidth = s.r * 0.32 * (0.6 + 0.4 * k);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, s.r * 0.72, -s.arc * (1 - k * 0.35), s.arc * (1 - k * 0.35));
  ctx.stroke();
  ctx.strokeStyle = rgba('#fff6d8', 0.7 * k);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, s.r * 0.72, -s.arc * 0.85, s.arc * 0.85);
  ctx.stroke();
  ctx.restore();
}

function drawParticle(ctx, p) {
  const a = clamp(p.life / p.maxLife, 0, 1);
  if (p.streak) {
    ctx.strokeStyle = rgba(p.color, a);
    ctx.lineWidth = p.size;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(p.x, p.y - p.streak); ctx.lineTo(p.x, p.y); ctx.stroke();
    return;
  }
  ctx.fillStyle = rgba(p.color, p.glow ? a : a * 0.9);
  ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.5 + 0.5 * a), 0, TAU); ctx.fill();
  if (p.glow) {
    ctx.fillStyle = rgba(p.color, a * 0.25);
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size * 1.9 * a + 1, 0, TAU); ctx.fill();
  }
}

function drawRing(ctx, r) {
  const k = 1 - r.life / r.maxLife;
  const e = 1 - (1 - k) * (1 - k);
  const rad = lerp(r.r0, r.r1, e);
  const a = clamp(r.life / r.maxLife, 0, 1);
  ctx.save();
  ctx.strokeStyle = rgba(r.color, a * 0.9);
  ctx.lineWidth = Math.max(1.5, 5 * a);
  ctx.beginPath(); ctx.arc(r.x, r.y, Math.max(1, rad), 0, TAU); ctx.stroke();
  ctx.restore();
}

function drawFloat(ctx, f) {
  const a = clamp(f.life / (f.maxLife * 0.35), 0, 1);
  ctx.save();
  ctx.font = '800 ' + f.size + 'px "Segoe UI", Arial';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,' + (0.85 * a) + ')';
  ctx.strokeText(f.text, f.x, f.y);
  ctx.fillStyle = rgba(f.color, a);
  ctx.fillText(f.text, f.x, f.y);
  ctx.restore();
}
