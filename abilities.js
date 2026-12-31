'use strict';

/* =====================================================================
   Способности героев (каст на Q/W/E/R в сторону курсора)
   ===================================================================== */

function castAbility(game, hero, slot) {
  if (hero.dead || hero.stun > 0 || hero.dash) { game.sfx.play('error'); return false; }
  const id = hero.def.abilities[slot];
  const meta = ABILITIES[id];
  if (!meta) return false;

  if (hero.cooldowns[slot] > 0) { game.sfx.play('error'); return false; }
  if (hero.mp < meta.cost) { game.sfx.play('error'); game.toast('Не хватает маны!', 'bad', 900); return false; }

  const ax = game.input.worldX - hero.x, ay = game.input.worldY - hero.y;
  const al = Math.hypot(ax, ay);
  let dx = Math.cos(hero.facing), dy = Math.sin(hero.facing);
  if (al > 8) { dx = ax / al; dy = ay / al; }

  const fn = ABILITY_FNS[id];
  if (!fn) return false;
  const ok = fn(game, hero, dx, dy);
  if (ok) {
    hero.mp = Math.max(0, hero.mp - meta.cost);
    hero.cooldowns[slot] = meta.cd;
    hero.castAnim = 0.35;
    if (id !== 'arc_e') hero.facing = Math.atan2(dy, dx);
  }
  return ok;
}

function aimDistance(game, hero) {
  return Math.hypot(game.input.worldX - hero.x, game.input.worldY - hero.y);
}

/* Точка прицеливания, ограниченная дальностью */
function aimPoint(game, hero, maxRange) {
  let ax = game.input.worldX - hero.x, ay = game.input.worldY - hero.y;
  const d = Math.hypot(ax, ay);
  if (d < 1) { ax = Math.cos(hero.facing); ay = Math.sin(hero.facing); }
  const k = d > maxRange ? maxRange / d : 1;
  return { x: hero.x + ax * k, y: hero.y + ay * k, dx: ax / (d || 1), dy: ay / (d || 1) };
}

const ABILITY_FNS = {

  /* ============================ ВОИН ============================ */
  war_q(game, hero, dx, dy) {
    const s = hero.stats, ang = Math.atan2(dy, dx);
    const R = 130, half = 1.05;
    const dmg = 25 + s.dmg * 0.8 + hero.level * 4;
    for (const c of game.creeps) {
      if (c.dead) continue;
      const d = dist(hero.x, hero.y, c.x, c.y);
      if (d > R + c.radius) continue;
      const a = angleTo(hero.x, hero.y, c.x, c.y);
      if (Math.abs(angDiff(ang, a)) > half + (c.radius / Math.max(d, 1)) * 0.6) continue;
      game.damageCreep(c, dmg, { fromHero: true, lifesteal: true, source: 'ability' });
      c.stun = Math.max(c.stun, 1.2);
      game.spawnHitSpark(c.x, c.y, '#ffd98a');
    }
    game.addSlash(hero.x + Math.cos(ang) * 42, hero.y + Math.sin(ang) * 42, ang, 88, '#ffd27a', 1.9);
    game.addRing(hero.x, hero.y, 20, R, 0.28, '#ffd27a');
    game.sfx.play('hit');
    game.cam.addShake(4);
    return true;
  },

  war_w(game, hero, dx, dy) {
    hero.buffs.warcry = 8;
    game.addRing(hero.x, hero.y, 12, 130, 0.5, '#ff9a5a');
    for (let i = 0; i < 16; i++) {
      const a = rand(0, TAU);
      game.particles.push({ x: hero.x + Math.cos(a) * 26, y: hero.y + Math.sin(a) * 26, vx: Math.cos(a) * rand(60, 140), vy: Math.sin(a) * rand(60, 140), life: 0.45, maxLife: 0.45, size: rand(4, 8), color: '#ffb066', glow: true });
    }
    game.sfx.play('cast');
    game.toast('Боевой клич: +30% урона, +3 брони', 'good', 1400);
    return true;
  },

  war_e(game, hero, dx, dy) {
    const s = hero.stats;
    const len = clamp(aimDistance(game, hero), 140, 310);
    startDash(game, hero, dx, dy, {
      maxDist: len, speed: 980,
      dmg: 20 + s.dmg * 0.5 + hero.level * 2, hitRadius: 64,
    });
    game.cam.addShake(3);
    return true;
  },

  war_r(game, hero, dx, dy) {
    hero.buffs.fury = 8;
    game.addRing(hero.x, hero.y, 14, 150, 0.55, '#ff5a3c');
    for (let i = 0; i < 22; i++) {
      const a = rand(0, TAU);
      game.particles.push({ x: hero.x + Math.cos(a) * 24, y: hero.y + Math.sin(a) * 24, vx: Math.cos(a) * rand(80, 200), vy: Math.sin(a) * rand(80, 200), life: 0.6, maxLife: 0.6, size: rand(5, 10), color: i % 2 ? '#ff5a3c' : '#ffd05a', glow: true });
    }
    game.sfx.play('roar');
    game.cam.addShake(8);
    game.toast('Неистовство! +40% скорости атаки, вампиризм, -30% урона', 'good', 1600);
    return true;
  },

  /* ============================ ЛУЧНИК ============================ */
  arc_q(game, hero, dx, dy) {
    const s = hero.stats;
    const sp = 1080;
    game.projectiles.push(createProjectile(game, {
      x: hero.x + dx * hero.radius, y: hero.y + dy * hero.radius,
      vx: dx * sp, vy: dy * sp, team: 'hero',
      dmg: 28 + s.dmg * 0.95 + hero.level * 3,
      radius: 12, life: 0.74, pierce: true, ptype: 'pierce', color: '#ffe08a', lifesteal: true, trailLen: 10,
    }));
    game.spawnMuzzle(hero.x + dx * 30, hero.y + dy * 30, '#ffe08a');
    game.sfx.play('shoot');
    game.cam.addShake(3);
    return true;
  },

  arc_w(game, hero, dx, dy) {
    const s = hero.stats;
    const base = Math.atan2(dy, dx);
    const sp = 880;
    for (let i = -2; i <= 2; i++) {
      const a = base + i * 0.2;
      game.projectiles.push(createProjectile(game, {
        x: hero.x + Math.cos(a) * hero.radius, y: hero.y + Math.sin(a) * hero.radius,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, team: 'hero',
        dmg: 15 + s.dmg * 0.42 + hero.level * 1.6,
        radius: 7, life: 0.7, ptype: 'arrow', color: '#b8e986', lifesteal: true,
      }));
    }
    game.spawnMuzzle(hero.x + dx * 30, hero.y + dy * 30, '#b8e986');
    game.sfx.play('shoot');
    return true;
  },

  arc_e(game, hero, dx, dy) {
    game.addRing(hero.x, hero.y, 8, 70, 0.3, '#9fe08a');
    startDash(game, hero, -dx, -dy, { maxDist: 250, speed: 1050, dmg: 0 });
    hero.buffs.arcSpeed = 1.5;
    return true;
  },

  arc_r(game, hero, dx, dy) {
    const s = hero.stats;
    const pt = aimPoint(game, hero, 520);
    game.addZone({
      kind: 'rain', x: pt.x, y: pt.y, r: 168, time: 0, duration: 4.2,
      tick: 0.05, tickEvery: 0.36, dmg: 12 + s.dmg * 0.22 + hero.level * 1.5,
      color: '#ffd27a',
    });
    game.addRing(pt.x, pt.y, 168, 172, 0.35, '#ffd27a');
    game.sfx.play('cast');
    game.cam.addShake(4);
    return true;
  },

  /* ============================ МАГ ============================ */
  mag_q(game, hero, dx, dy) {
    const s = hero.stats;
    const sp = 660;
    const range = clamp(aimDistance(game, hero), 140, 640);
    game.projectiles.push(createProjectile(game, {
      x: hero.x + dx * hero.radius, y: hero.y + dy * hero.radius,
      vx: dx * sp, vy: dy * sp, team: 'hero',
      dmg: 30 + s.dmg * 0.9 + hero.level * 3,
      radius: 12, life: range / sp, ptype: 'fireball', color: '#ff8a3c', lifesteal: true,
      explodeRadius: 100,
    }));
    game.spawnMuzzle(hero.x + dx * 30, hero.y + dy * 30, '#ffb066');
    game.sfx.play('cast');
    return true;
  },

  mag_w(game, hero, dx, dy) {
    const s = hero.stats;
    const R = 195;
    const dmg = 18 + s.dmg * 0.5 + hero.level * 2;
    for (const c of game.creeps) {
      if (c.dead) continue;
      if (dist(hero.x, hero.y, c.x, c.y) <= R + c.radius) {
        game.damageCreep(c, dmg, { fromHero: true, source: 'ability' });
        c.slowTime = Math.max(c.slowTime, 2.5);
        c.slowFactor = Math.max(c.slowFactor, 0.45);
      }
    }
    game.addRing(hero.x, hero.y, 16, R, 0.45, '#8fd8ff');
    game.addRing(hero.x, hero.y, 8, R * 0.7, 0.55, '#d6f2ff');
    for (let i = 0; i < 18; i++) {
      const a = rand(0, TAU), r = rand(30, R);
      game.particles.push({ x: hero.x + Math.cos(a) * r, y: hero.y + Math.sin(a) * r, vx: rand(-20, 20), vy: rand(-70, -20), life: rand(0.35, 0.7), maxLife: 0.7, size: rand(3, 7), color: i % 2 ? '#bfe9ff' : '#7fc8ff', glow: true });
    }
    game.sfx.play('nova');
    game.cam.addShake(4);
    return true;
  },

  mag_e(game, hero, dx, dy) {
    const heal = hero.maxHp * 0.28 + 25;
    hero.hp = Math.min(hero.maxHp, hero.hp + heal);
    hero.mp = Math.min(hero.maxMp, hero.mp + hero.maxMp * 0.12);
    game.addFloat(hero.x, hero.y - 40, '+' + Math.round(heal), '#8ff09a', 18);
    game.addRing(hero.x, hero.y, 10, 90, 0.5, '#8ff09a');
    for (let i = 0; i < 14; i++) {
      const a = rand(0, TAU), r = rand(10, 40);
      game.particles.push({ x: hero.x + Math.cos(a) * r, y: hero.y + Math.sin(a) * r, vx: rand(-15, 15), vy: rand(-110, -50), life: rand(0.5, 0.9), maxLife: 0.9, size: rand(4, 8), color: '#9ff0a4', glow: true });
    }
    game.sfx.play('heal');
    return true;
  },

  mag_r(game, hero, dx, dy) {
    const s = hero.stats;
    const pt = aimPoint(game, hero, 560);
    const dmg = 90 + s.dmg * 1.8 + hero.level * 8;
    const zx = pt.x, zy = pt.y;
    game.addZone({
      kind: 'telegraph', x: zx, y: zy, r: 170, duration: 1.05, time: 0, tick: 0, color: '#ff7a3c',
      onExpire: (g) => {
        g.sfx.play('explode');
        g.cam.addShake(15);
        g.explodeVisual(zx, zy, 170, '#ff8a3c');
        for (const c of g.creeps) {
          if (c.dead) continue;
          if (dist(c.x, c.y, zx, zy) <= 170 + c.radius * 0.4) {
            g.damageCreep(c, dmg, { fromHero: true, lifesteal: true, source: 'ability' });
            c.stun = Math.max(c.stun, 1.0);
          }
        }
        g.addZone({
          kind: 'burn', x: zx, y: zy, r: 150, time: 0, duration: 3.2, tick: 0.2, tickEvery: 0.5,
          dmg: 10 + s.dmg * 0.2 + hero.level * 1.2, color: '#ff8a3c',
        });
      },
    });
    game.sfx.play('cast');
    game.toast('Метеор летит!', 'big', 900);
    return true;
  },
};

/* Зелье (F) */
function usePotion(game) {
  const hero = game.hero;
  if (!hero || hero.dead) return;
  if (hero.potions <= 0) { game.sfx.play('error'); game.toast('Нет зелий — купи в лавке (B)', 'bad', 1300); return; }
  if (hero.hp >= hero.maxHp * 0.97) { game.sfx.play('error'); game.toast('Здоровье уже полное', 'bad', 1000); return; }
  hero.potions--;
  const heal = hero.maxHp * 0.45;
  hero.hp = Math.min(hero.maxHp, hero.hp + heal);
  game.addFloat(hero.x, hero.y - 42, '+' + Math.round(heal), '#8ff09a', 18);
  game.addRing(hero.x, hero.y, 8, 80, 0.45, '#8ff09a');
  game.sfx.play('potion');
}
