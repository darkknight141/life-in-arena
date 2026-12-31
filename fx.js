'use strict';

/* =====================================================================
   Снаряды, зоны, визуальные эффекты
   ===================================================================== */

function createProjectile(game, o) {
  const p = Object.assign({
    kind: 'proj', x: 0, y: 0, vx: 0, vy: 0, radius: 8, team: 'hero', dmg: 0, life: 2.5,
    ptype: 'orb', color: '#ffcf6b', pierce: false, hitSet: null, explodeRadius: 0,
    onHit: null, lifesteal: false, homing: null, trail: [], angle: 0,
    slowTime: 0, slowFactor: 0, stun: 0, noText: false, hasHitSet: false,
  }, o);
  p.fromHero = p.team === 'hero';
  if (p.pierce && !p.hitSet) p.hitSet = new Set();
  p.angle = Math.atan2(p.vy, p.vx);
  return p;
}

function createHomingProjectile(game, x, y, target, o) {
  return createProjectile(game, Object.assign({}, o, { x, y, homing: target }));
}

/* Возвращает false, если снаряд нужно удалить */
function updateProjectile(game, p, dt) {
  p.life -= dt;

  if (p.homing) {
    const t = p.homing;
    if (!t || t.dead || t.hp <= 0) return false;
    const ang = angleTo(p.x, p.y, t.x, t.y);
    const step = p.speed * dt;
    const d = dist(p.x, p.y, t.x, t.y);
    p.angle = ang;
    if (d <= step + (t.radius || 0) * 0.6) {
      hitProjectile(game, p, t);
      return false;
    }
    p.x += Math.cos(ang) * step;
    p.y += Math.sin(ang) * step;
    p.trail.push({ x: p.x, y: p.y });
    if (p.trail.length > 6) p.trail.shift();
    return true;
  }

  // Прямолинейный снаряд (скиллшот)
  const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt;
  p.angle = Math.atan2(p.vy, p.vx);
  p.x = nx; p.y = ny;
  p.trail.push({ x: p.x, y: p.y });
  if (p.trail.length > 8) p.trail.shift();

  const bd = game.getBounds(), W = bd.wall, wallMin = bd.wall, wallMaxX = bd.w - bd.wall, wallMaxY = bd.h - bd.wall;

  if (p.team === 'hero') {
    for (const c of game.creeps) {
      if (c.dead) continue;
      if (p.pierce && p.hitSet.has(c)) continue;
      const rr = p.radius + c.radius;
      const d2 = dist2(p.x, p.y, c.x, c.y);
      if (d2 <= rr * rr) {
        if (p.pierce) {
          p.hitSet.add(c);
          hitProjectile(game, p, c);
        } else {
          hitProjectile(game, p, c);
          if (p.explodeRadius > 0) explodeProjectile(game, p, p.x, p.y);
          return false;
        }
      }
    }
  } else {
    const h = game.hero;
    if (!h.dead) {
      const rr = p.radius + h.radius * 0.75;
      const d2 = dist2(p.x, p.y, h.x, h.y);
      if (d2 <= rr * rr) {
        hitProjectile(game, p, h);
        return false;
      }
    }
  }

  if (p.x < wallMin || p.x > wallMaxX || p.y < wallMin || p.y > wallMaxY) {
    if (p.explodeRadius > 0) explodeProjectile(game, p, clamp(p.x, wallMin + 5, wallMaxX - 5), clamp(p.y, wallMin + 5, wallMaxY - 5));
    return false;
  }
  if (p.life <= 0) {
    if (p.explodeRadius > 0) explodeProjectile(game, p, p.x, p.y);
    return false;
  }
  return true;
}

function hitProjectile(game, p, target) {
  if (p.explodeRadius > 0 && target.kind !== 'barrel') {
    explodeProjectile(game, p, target.x, target.y);
    return;
  }
  if (p.team === 'hero') {
    if (target.kind === 'barrel') {
      game.damageBarrel(target, p.dmg);
    } else {
      game.damageCreep(target, p.dmg, { fromHero: true, lifesteal: p.lifesteal, noText: p.noText, source: 'ability' });
      if (p.slowTime > 0) { target.slowTime = Math.max(target.slowTime, p.slowTime); target.slowFactor = Math.max(target.slowFactor, p.slowFactor); }
      if (p.stun > 0) target.stun = Math.max(target.stun, p.stun);
    }
  } else {
    if (target.kind === 'barrel') game.damageBarrel(target, p.dmg);
    else game.damageHero(p.dmg, p, { ranged: true });
  }
  if (p.onHit) p.onHit(game, p, target);
  game.spawnHitSpark(p.x, p.y, p.color);
}

function explodeProjectile(game, p, x, y) {
  game.explode(x, y, p.explodeRadius, p.dmg, {
    team: p.team, color: p.color, lifesteal: p.lifesteal,
    slowTime: p.slowTime, slowFactor: p.slowFactor, stun: p.stun, noText: p.noText,
  });
}

/* Обновление зоны. Возвращает false, если зону нужно удалить. */
function updateZone(game, z, dt) {
  z.time += dt;

  if (z.kind === 'telegraph') {
    if (z.time >= z.duration) {
      if (z.onExpire) z.onExpire(game, z);
      return false;
    }
    return true;
  }

  // Длительные зоны с периодическим уроном (дождь стрел, горящая земля)
  if (z.kind === 'rain' || z.kind === 'burn') {
    z.tick -= dt;
    if (z.tick <= 0) {
      z.tick += z.tickEvery;
      for (const c of game.creeps) {
        if (c.dead) continue;
        const rr = z.r + c.radius * 0.4;
        if (dist2(c.x, c.y, z.x, z.y) <= rr * rr) {
          game.damageCreep(c, z.dmg, { fromHero: true, noText: true, source: 'ability' });
        }
      }
      if (z.kind === 'rain') {
        for (let i = 0; i < 4; i++) {
          const a = rand(0, TAU), r = Math.sqrt(Math.random()) * z.r;
          const px = z.x + Math.cos(a) * r, py = z.y + Math.sin(a) * r;
          game.particles.push({ x: px, y: py - 110, vx: 0, vy: 620, life: 0.18, maxLife: 0.18, size: 3, color: '#ffe6a0', streak: 18 });
          game.particles.push({ x: px + rand(-10, 10), y: py + rand(-10, 10), vx: rand(-50, 50), vy: rand(-70, -10), life: 0.3, maxLife: 0.3, size: 3, color: '#ffd27a' });
        }
      }
      if (z.kind === 'burn') {
        for (let i = 0; i < 4; i++) {
          const a = rand(0, TAU), r = Math.sqrt(Math.random()) * z.r;
          game.particles.push({ x: z.x + Math.cos(a) * r, y: z.y + Math.sin(a) * r, vx: rand(-20, 20), vy: rand(-90, -30), life: 0.6, maxLife: 0.6, size: rand(5, 11), color: i % 2 ? '#ff8a3c' : '#ffd05a', glow: true });
        }
      }
    }
    return z.time < z.duration;
  }
  return z.time < z.duration;
}

/* ------------------------- Частицы / текст / кольца / взмахи ------------------------- */
function updateFloats(game, dt) {
  for (let i = game.floats.length - 1; i >= 0; i--) {
    const f = game.floats[i];
    f.life -= dt;
    f.y += f.vy * dt;
    f.vy *= Math.max(0, 1 - 2.2 * dt);
    if (f.life <= 0) game.floats.splice(i, 1);
  }
}

function updateParticles(game, dt) {
  for (let i = game.particles.length - 1; i >= 0; i--) {
    const p = game.particles[i];
    p.life -= dt;
    if (p.life <= 0) { game.particles.splice(i, 1); continue; }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    const drag = Math.max(0, 1 - 3.2 * dt);
    p.vx *= drag; p.vy *= drag;
  }
}

function updateRings(game, dt) {
  for (let i = game.rings.length - 1; i >= 0; i--) {
    const r = game.rings[i];
    r.life -= dt;
    if (r.life <= 0) game.rings.splice(i, 1);
  }
}

function updateSlashes(game, dt) {
  for (let i = game.slashes.length - 1; i >= 0; i--) {
    const s = game.slashes[i];
    s.life -= dt;
    if (s.life <= 0) game.slashes.splice(i, 1);
  }
}
