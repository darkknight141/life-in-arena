'use strict';

/* =====================================================================
   Способности героев: изучение за скилл-поинты, уровни, дальность (range)
   ===================================================================== */

/* Можно ли вложить очко в способность (Dota 2-стиль: базовые ранги на 1/3/5/7, ульта на 6/12/18) */
function canLearnAbility(hero, slot) {
  const meta = ABILITIES[hero.def.abilities[slot]];
  if (!meta) return false;
  const rank = hero.abilityLevels[slot];
  if (hero.skillPoints <= 0) return false;
  if (rank >= abilityMaxRank(meta)) return false;
  return hero.level >= abilityRankReq(meta, rank + 1);
}

/* Изучить / улучшить способность за скилл-поинт */
function learnAbility(game, hero, slot) {
  if (!hero || hero.dead) return false;
  const meta = ABILITIES[hero.def.abilities[slot]];
  if (!meta) return false;
  const rank = hero.abilityLevels[slot];
  const maxRank = abilityMaxRank(meta);

  if (rank >= maxRank) { game.sfx.play('error'); game.toast('Способность уже максимального ранга', 'bad', 1200); return false; }
  const need = abilityRankReq(meta, rank + 1);
  if (hero.level < need) {
    game.sfx.play('error');
    game.toast('«' + meta.name + '» (ранг ' + (rank + 1) + ') откроется на ' + need + ' уровне героя', 'bad', 1700);
    return false;
  }
  if (hero.skillPoints <= 0) { game.sfx.play('error'); game.toast('Нет очков умений — получи их за новые уровни', 'bad', 1400); return false; }

  hero.abilityLevels[slot] = rank + 1;
  hero.skillPoints--;
  game.sfx.play('cast');
  game.sfx.play('buy');
  game.addRing(hero.x, hero.y, 10, 90, 0.45, '#ffd86b');
  for (let i = 0; i < 14; i++) {
    const a = rand(0, TAU), r = rand(8, 36);
    game.particles.push({ x: hero.x + Math.cos(a) * r, y: hero.y + Math.sin(a) * r, vx: Math.cos(a) * rand(30, 90), vy: -rand(50, 130), life: rand(0.4, 0.7), maxLife: 0.7, size: rand(4, 7), color: '#ffe08a', glow: true });
  }
  game.addFloat(hero.x, hero.y - 46, meta.name + ' ' + (rank + 1) + '/' + maxRank, '#ffe08a', 15);
  game.toast('Изучено: ' + meta.name + ' (ранг ' + (rank + 1) + '/' + maxRank + ')', 'good', 1600);
  return true;
}

/* Применить способность (Q/W/E/R) */
function castAbility(game, hero, slot) {
  if (hero.dead || hero.stun > 0 || hero.dash) { game.sfx.play('error'); return false; }
  const id = hero.def.abilities[slot];
  const meta = ABILITIES[id];
  if (!meta) return false;

  const lvl = hero.abilityLevels[slot];
  if (lvl <= 0) {
    game.sfx.play('error');
    const need = abilityRankReq(meta, 1);
    if (hero.level < need) game.toast('«' + meta.name + '» откроется на ' + need + ' уровне героя', 'bad', 1400);
    else game.toast('Способность не изучена — нажми «+» на её кнопке', 'bad', 1500);
    return false;
  }
  if (hero.cooldowns[slot] > 0) { game.sfx.play('error'); return false; }
  if (hero.mp < meta.cost) { game.sfx.play('error'); game.toast('Не хватает маны!', 'bad', 900); return false; }

  const ax = game.input.worldX - hero.x, ay = game.input.worldY - hero.y;
  const al = Math.hypot(ax, ay);
  let dx = Math.cos(hero.facing), dy = Math.sin(hero.facing);
  if (al > 8) { dx = ax / al; dy = ay / al; }

  const fn = ABILITY_FNS[id];
  if (!fn) return false;
  const ok = fn(game, hero, dx, dy, lvl);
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

/* Точка прицеливания, ограниченная дальностью range */
function aimPoint(game, hero, range) {
  let ax = game.input.worldX - hero.x, ay = game.input.worldY - hero.y;
  const d = Math.hypot(ax, ay);
  if (d < 1) { ax = Math.cos(hero.facing); ay = Math.sin(hero.facing); }
  const k = d > range ? range / d : 1;
  return { x: hero.x + ax * k, y: hero.y + ay * k, dx: ax / (d || 1), dy: ay / (d || 1) };
}

const ABILITY_FNS = {

  /* ============================ ВОИН ============================ */
  war_q(game, hero, dx, dy, al) {
    const s = hero.stats, ang = Math.atan2(dy, dx);
    const R = 130, half = 1.05;
    const dmg = (25 + s.dmg * 0.8 + hero.level * 4) * (1 + 0.30 * (al - 1));
    const stun = 1.0 + 0.1 * al;
    for (const c of game.creeps) {
      if (c.dead) continue;
      const d = dist(hero.x, hero.y, c.x, c.y);
      if (d > R + c.radius) continue;
      const a = angleTo(hero.x, hero.y, c.x, c.y);
      if (Math.abs(angDiff(ang, a)) > half + (c.radius / Math.max(d, 1)) * 0.6) continue;
      game.damageCreep(c, dmg, { fromHero: true, lifesteal: true, source: 'ability' });
      c.stun = Math.max(c.stun, stun);
      game.spawnHitSpark(c.x, c.y, '#ffd98a');
    }
    game.addSlash(hero.x + Math.cos(ang) * 42, hero.y + Math.sin(ang) * 42, ang, 88, '#ffd27a', 1.9);
    game.addRing(hero.x, hero.y, 20, R, 0.28, '#ffd27a');
    game.sfx.play('hit');
    game.cam.addShake(4);
    return true;
  },

  war_w(game, hero, dx, dy, al) {
    const dur = 5 + 3 * al;
    hero.warcryMul = 1.22 + 0.08 * al;
    hero.warcryArmor = 2 + al;
    hero.buffs.warcry = dur;
    game.addRing(hero.x, hero.y, 12, 130, 0.5, '#ff9a5a');
    for (let i = 0; i < 16; i++) {
      const a = rand(0, TAU);
      game.particles.push({ x: hero.x + Math.cos(a) * 26, y: hero.y + Math.sin(a) * 26, vx: Math.cos(a) * rand(60, 140), vy: Math.sin(a) * rand(60, 140), life: 0.45, maxLife: 0.45, size: rand(4, 8), color: '#ffb066', glow: true });
    }
    game.sfx.play('cast');
    game.toast('Боевой клич: +' + Math.round((hero.warcryMul - 1) * 100) + '% урона, +' + hero.warcryArmor + ' брони на ' + dur + ' с', 'good', 1500);
    return true;
  },

  war_e(game, hero, dx, dy, al) {
    const meta = ABILITIES.war_e;
    const s = hero.stats;
    const len = clamp(aimDistance(game, hero), 140, meta.range);
    startDash(game, hero, dx, dy, {
      maxDist: len, speed: 980,
      dmg: (20 + s.dmg * 0.5 + hero.level * 2) * (1 + 0.30 * (al - 1)), hitRadius: 64,
    });
    game.cam.addShake(3);
    return true;
  },

  war_r(game, hero, dx, dy, al) {
    const dur = 6 + 2 * al;
    hero.furyAtk = 1.3 + 0.1 * al;
    hero.furyTaken = 0.8 - 0.1 * al;
    hero.buffs.fury = dur;
    game.addRing(hero.x, hero.y, 14, 150, 0.55, '#ff5a3c');
    for (let i = 0; i < 22; i++) {
      const a = rand(0, TAU);
      game.particles.push({ x: hero.x + Math.cos(a) * 24, y: hero.y + Math.sin(a) * 24, vx: Math.cos(a) * rand(80, 200), vy: Math.sin(a) * rand(80, 200), life: 0.6, maxLife: 0.6, size: rand(5, 10), color: i % 2 ? '#ff5a3c' : '#ffd05a', glow: true });
    }
    game.sfx.play('roar');
    game.cam.addShake(8);
    game.toast('Неистовство на ' + dur + ' с: +' + Math.round((hero.furyAtk - 1) * 100) + '% скорости атаки, 25% вампиризма, -' + Math.round((1 - hero.furyTaken) * 100) + '% получаемого урона', 'good', 1800);
    return true;
  },

  /* ============================ ЛУЧНИК ============================ */
  arc_q(game, hero, dx, dy, al) {
    const meta = ABILITIES.arc_q;
    const s = hero.stats;
    const sp = 1080;
    game.projectiles.push(createProjectile(game, {
      x: hero.x + dx * hero.radius, y: hero.y + dy * hero.radius,
      vx: dx * sp, vy: dy * sp, team: 'hero',
      dmg: (28 + s.dmg * 0.95 + hero.level * 3) * (1 + 0.30 * (al - 1)),
      radius: 12, life: meta.range / sp, pierce: true, ptype: 'pierce', color: '#ffe08a', lifesteal: true,
    }));
    game.spawnMuzzle(hero.x + dx * 30, hero.y + dy * 30, '#ffe08a');
    game.sfx.play('shoot');
    game.cam.addShake(3);
    return true;
  },

  arc_w(game, hero, dx, dy, al) {
    const meta = ABILITIES.arc_w;
    const s = hero.stats;
    const base = Math.atan2(dy, dx);
    const sp = 880;
    for (let i = -2; i <= 2; i++) {
      const a = base + i * 0.2;
      game.projectiles.push(createProjectile(game, {
        x: hero.x + Math.cos(a) * hero.radius, y: hero.y + Math.sin(a) * hero.radius,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, team: 'hero',
        dmg: (15 + s.dmg * 0.42 + hero.level * 1.6) * (1 + 0.25 * (al - 1)),
        radius: 7, life: meta.range / sp, ptype: 'arrow', color: '#b8e986', lifesteal: true,
      }));
    }
    game.spawnMuzzle(hero.x + dx * 30, hero.y + dy * 30, '#b8e986');
    game.sfx.play('shoot');
    return true;
  },

  arc_e(game, hero, dx, dy, al) {
    const meta = ABILITIES.arc_e;
    game.addRing(hero.x, hero.y, 8, 70, 0.3, '#9fe08a');
    startDash(game, hero, -dx, -dy, { maxDist: meta.range, speed: 1050, dmg: 0 });
    hero.buffs.arcSpeed = 0.9 + 0.4 * al;
    return true;
  },

  arc_r(game, hero, dx, dy, al) {
    const meta = ABILITIES.arc_r;
    const s = hero.stats;
    const pt = aimPoint(game, hero, meta.range);
    game.addZone({
      kind: 'rain', x: pt.x, y: pt.y, r: 168, time: 0, duration: 4.2,
      tick: 0.05, tickEvery: 0.36,
      dmg: (12 + s.dmg * 0.22 + hero.level * 1.5) * (1 + 0.35 * (al - 1)),
      color: '#ffd27a',
    });
    game.addRing(pt.x, pt.y, 168, 172, 0.35, '#ffd27a');
    game.sfx.play('cast');
    game.cam.addShake(4);
    return true;
  },

  /* ============================ МАГ ============================ */
  mag_q(game, hero, dx, dy, al) {
    const meta = ABILITIES.mag_q;
    const s = hero.stats;
    const sp = 660;
    const range = clamp(aimDistance(game, hero), 140, meta.range);
    game.projectiles.push(createProjectile(game, {
      x: hero.x + dx * hero.radius, y: hero.y + dy * hero.radius,
      vx: dx * sp, vy: dy * sp, team: 'hero',
      dmg: (30 + s.dmg * 0.9 + hero.level * 3) * (1 + 0.30 * (al - 1)),
      radius: 12, life: range / sp, ptype: 'fireball', color: '#ff8a3c', lifesteal: true,
      explodeRadius: 100,
    }));
    game.spawnMuzzle(hero.x + dx * 30, hero.y + dy * 30, '#ffb066');
    game.sfx.play('cast');
    return true;
  },

  mag_w(game, hero, dx, dy, al) {
    const s = hero.stats;
    const R = 195;
    const dmg = (18 + s.dmg * 0.5 + hero.level * 2) * (1 + 0.30 * (al - 1));
    const slowFactor = Math.min(0.7, 0.35 + 0.05 * al);
    for (const c of game.creeps) {
      if (c.dead) continue;
      if (dist(hero.x, hero.y, c.x, c.y) <= R + c.radius) {
        game.damageCreep(c, dmg, { fromHero: true, source: 'ability' });
        c.slowTime = Math.max(c.slowTime, 2.5);
        c.slowFactor = Math.max(c.slowFactor, slowFactor);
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

  mag_e(game, hero, dx, dy, al) {
    const heal = hero.maxHp * (0.16 + 0.05 * al) + 25;
    const mana = hero.maxMp * (0.06 + 0.03 * al);
    hero.hp = Math.min(hero.maxHp, hero.hp + heal);
    hero.mp = Math.min(hero.maxMp, hero.mp + mana);
    game.addFloat(hero.x, hero.y - 40, '+' + Math.round(heal), '#8ff09a', 18);
    game.addRing(hero.x, hero.y, 10, 90, 0.5, '#8ff09a');
    for (let i = 0; i < 14; i++) {
      const a = rand(0, TAU), r = rand(10, 40);
      game.particles.push({ x: hero.x + Math.cos(a) * r, y: hero.y + Math.sin(a) * r, vx: rand(-15, 15), vy: rand(-110, -50), life: rand(0.5, 0.9), maxLife: 0.9, size: rand(4, 8), color: '#9ff0a4', glow: true });
    }
    game.sfx.play('heal');
    return true;
  },

  mag_r(game, hero, dx, dy, al) {
    const meta = ABILITIES.mag_r;
    const s = hero.stats;
    const pt = aimPoint(game, hero, meta.range);
    const mult = 1 + 0.35 * (al - 1);
    const dmg = (90 + s.dmg * 1.8 + hero.level * 8) * mult;
    const burnDmg = (10 + s.dmg * 0.2 + hero.level * 1.2) * mult;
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
          dmg: burnDmg, color: '#ff8a3c',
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
