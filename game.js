'use strict';

/* =====================================================================
   Игровой контроллер: состояние, локации (Hideout / арена), волны, бой
   ===================================================================== */

class Game {
  constructor(canvas, input, sfx) {
    this.canvas = canvas;
    this.input = input;
    this.sfx = sfx;
    this.ui = null;
    this.cam = new Camera();
    this.state = 'menu';         // menu | playing | victory
    this.location = 'hideout';   // hideout | arena | boss
    this.time = 0;               // игровое время для анимаций (стоит на паузе)
    this.paused = false;
    this.bossClearTimer = 0;     // задержка после смерти босса перед возвратом в Hideout

    this.hero = null;
    this.creeps = [];
    this.barrels = [];
    this.projectiles = [];
    this.zones = [];
    this.floats = [];
    this.particles = [];
    this.rings = [];
    this.slashes = [];
    this.boss = null;

    this.wave = 0;
    this.waveState = 'hideout';  // hideout | wave
    this.nextWaveTimer = null;   // отсчёт в Hideout до старта волны (null — ждём кнопку/клавишу)
    this.waveDef = null;
    this.waveSpawns = [];
    this.spawnIdx = 0;
    this.waveTime = 0;
    this.victoryTimer = 0;
    this.elapsed = 0;
    this.totalKills = 0;
    this.holdTimer = 0;
    this.hoverEnemy = null;
    this.previewSlot = null;     // слот способности, наведённой в панели (для показа радиуса)
    this._lastHurtSfx = 0;

    input.onKey = (code) => this.handleKey(code);
    input.onMouseDown = (btn) => this.handleMouseDown(btn);
  }

  getBounds() { return WORLDS[this.location] || WORLDS.arena; }

  /* ------------------------- Запуск / сброс ------------------------- */
  start(heroId) {
    const def = HEROES[heroId];
    if (!def) return;
    this.hero = createHero(def, CONFIG.HIDEOUT_SPAWN.x, CONFIG.HIDEOUT_SPAWN.y);
    this.creeps = [];
    this.projectiles = [];
    this.zones = [];
    this.floats = [];
    this.particles = [];
    this.rings = [];
    this.slashes = [];
    this.boss = null;
    this.barrels = [];
    this.buildBarrels();

    this.wave = 0;
    this.waveState = 'hideout';
    this.nextWaveTimer = null;
    this.waveDef = null;
    this.waveSpawns = [];
    this.spawnIdx = 0;
    this.waveTime = 0;
    this.victoryTimer = 0;
    this.elapsed = 0;
    this.totalKills = 0;
    this.holdTimer = 0;
    this.previewSlot = null;
    this.location = 'hideout';
    this.paused = false;
    this.time = 0;
    this.bossClearTimer = 0;

    this.hero.stats = computeStats(this.hero);
    this.cam.setWorld(WORLDS.hideout);
    this.cam.snapTo(this.hero.x, this.hero.y);
    this.state = 'playing';
    if (this.ui) this.ui.onGameStart();
    this.toast('Ты в Hideout. У тебя ' + CONFIG.START_GOLD + ' золота — загляни в лавку, выбери способности («+») и жми «В бой»!', 'big', 3600);
  }

  /* Бочки-укрытия на большой арене: группы между точками спавна и центром */
  buildBarrels() {
    const add = (x, y) => this.barrels.push(createBarrel(this, x, y));
    const groups = [
      [700, 760, 4, 3],      // большая группа между верхними/левыми спавнами и центром
      [1160, 520, 3, 2],
      [520, 1240, 2, 2],
      [1350, 980, 2, 2],
      [2200, 1000, 3, 2],
      [2600, 1650, 2, 2],
      [900, 1760, 2, 2],
      [2900, 650, 2, 2],
      [1840, 1880, 1, 3],
      [3180, 1300, 1, 3],
    ];
    for (const [gx, gy, cols, rows] of groups) {
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) add(gx + c * 58, gy + r * 58);
    }
  }

  /* ------------------------- Ввод ------------------------- */
  setPaused(v) {
    if (this.state !== 'playing') return;
    if (this.paused === v) return;
    this.paused = v;
    if (this.paused) this.input.rightDown = false;
    if (this.ui) this.ui.onPauseChange(this.paused);
  }

  handleKey(code) {
    if (this.state !== 'playing') return;
    // Esc: пауза / снять паузу; если открыта лавка — сначала закрыть её
    if (code === 'Escape') {
      if (this.paused) { this.setPaused(false); return; }
      if (this.ui.isShopOpen()) { this.ui.closeShop(); return; }
      this.setPaused(true);
      return;
    }
    if (this.paused) return;
    const hero = this.hero;
    const map = { KeyQ: 0, KeyW: 1, KeyE: 2, KeyR: 3 };
    if (code in map) {
      if (hero && !hero.dead) castAbility(this, hero, map[code]);
    } else if (code === 'KeyF') {
      if (hero) usePotion(this);
    } else if (code === 'KeyB') {
      this.ui.toggleShop();
    } else if (code === 'Enter' || code === 'NumpadEnter') {
      if (this.location === 'hideout') this.ui.tryStartWave();
    } else if (code === 'Space') {
      if (this.location === 'hideout') this.ui.tryStartWave();
      else this.focusHero();
    } else if (code === 'KeyC') {
      this.focusHero();
    }
  }

  focusHero() {
    if (!this.hero) return;
    this.cam.snapTo(this.hero.x, this.hero.y);
  }

  handleMouseDown(btn) {
    if (this.state !== 'playing' || this.paused) return;
    this.input.syncWorld(this.cam);
    if (btn === 0) {
      const c = this.enemyAt(this.input.worldX, this.input.worldY);
      this.hero.selectedTarget = c;
      this.ui.onTargetChange();
    } else if (btn === 2) {
      this.issueOrder(this.input.worldX, this.input.worldY);
      this.holdTimer = 0.14;
    }
  }

  /* Ближайшая цель под курсором: крип, босс или бочка */
  enemyAt(wx, wy) {
    if (this.location === 'hideout') return null;
    let best = null, bestD = Infinity;
    for (const c of this.creeps) {
      if (c.dead) continue;
      const d = dist(wx, wy, c.x, c.y);
      if (d <= c.radius + 10 && d < bestD) { best = c; bestD = d; }
    }
    for (const b of this.barrels) {
      if (b.dead) continue;
      const d = dist(wx, wy, b.x, b.y);
      if (d <= b.radius + 8 && d < bestD) { best = b; bestD = d; }
    }
    return best;
  }

  issueOrder(wx, wy) {
    const hero = this.hero;
    if (!hero || hero.dead) return;
    const target = this.enemyAt(wx, wy);
    if (target) {
      hero.attackTarget = target;
      hero.moveTarget = null;
      hero.selectedTarget = target;
      if (target.kind === 'barrel') this.addRing(target.x, target.y, target.radius + 6, target.radius + 2, 0.25, '#e7c48a');
      else this.addRing(target.x, target.y, target.radius + 6, target.radius + 2, 0.25, '#ff6a55');
      this.ui.onTargetChange();
    } else {
      hero.attackTarget = null;
      const bd = this.getBounds();
      hero.moveTarget = {
        x: clamp(wx, bd.wall + hero.radius, bd.w - bd.wall - hero.radius),
        y: clamp(wy, bd.wall + hero.radius, bd.h - bd.wall - hero.radius),
      };
      this.addRing(hero.moveTarget.x, hero.moveTarget.y, 3, 15, 0.3, '#9fe08a');
    }
  }

  /* ------------------------- Главный цикл ------------------------- */
  update(dt) {
    if (this.state === 'menu' || this.paused) return;
    dt = Math.min(dt, 0.05);
    this.time += dt;
    this.input.syncWorld(this.cam);

    if (this.state === 'playing') {
      this.elapsed += dt;
      const hero = this.hero;

      // скролл камеры у краёв экрана (как в WC3); камера больше не привязана к герою
      this.cam.edgeScroll(dt, this.input, true);

      // удержание ПКМ — герой продолжает идти/атаковать за курсором
      if (this.input.rightDown) {
        this.holdTimer -= dt;
        if (this.holdTimer <= 0) {
          this.holdTimer = 0.14;
          this.issueOrder(this.input.worldX, this.input.worldY);
        }
      }
      this.hoverEnemy = this.enemyAt(this.input.worldX, this.input.worldY);

      updateHero(this, hero, dt);
      if (hero.dead) {
        hero.respawn -= dt;
        if (hero.respawn <= 0) this.respawnHero();
      }

      if (this.location !== 'hideout') {
        // бой: основная арена или арена босса
        for (const c of this.creeps) updateCreep(this, c, dt);
        separateUnits(this);
        for (const b of this.barrels) updateBarrel(b, dt);

        for (let i = this.projectiles.length - 1; i >= 0; i--) {
          const p = this.projectiles[i];
          if (!updateProjectile(this, p, dt)) this.projectiles.splice(i, 1);
        }
        for (let i = this.zones.length - 1; i >= 0; i--) {
          const z = this.zones[i];
          if (!updateZone(this, z, dt)) this.zones.splice(i, 1);
        }

        this.updateWaves(dt);

        // босс повержен — короткая пауза, призывы исчезают, волна засчитана
        if (this.bossClearTimer > 0) {
          this.bossClearTimer -= dt;
          if (this.bossClearTimer <= 0) {
            this.bossClearTimer = 0;
            this.clearSummons();
            this.completeWave();
          }
        }

        if (this.creeps.some((c) => c.dead)) this.creeps = this.creeps.filter((c) => !c.dead);
        if (this.barrels.some((b) => b.dead)) this.barrels = this.barrels.filter((b) => !b.dead);
        if (hero.selectedTarget && hero.selectedTarget.dead) { hero.selectedTarget = null; this.ui.onTargetChange(); }

        if (this.victoryTimer > 0) {
          this.victoryTimer -= dt;
          if (this.victoryTimer <= 0) this.victory();
        }
      } else {
        // Hideout: передышка, обратный отсчёт до следующей волны
        if (this.nextWaveTimer !== null) {
          this.nextWaveTimer -= dt;
          if (this.nextWaveTimer <= 0) {
            this.nextWaveTimer = null;
            this.startWave(this.wave + 1);
          }
        }
      }
    }

    updateFloats(this, dt);
    updateParticles(this, dt);
    updateRings(this, dt);
    updateSlashes(this, dt);

    this.cam.update(dt);
  }

  /* Уничтожить оставшихся призывов босса (без награды) */
  clearSummons() {
    for (const c of this.creeps) {
      if (c.dead) continue;
      c.dead = true;
      for (let i = 0; i < 8; i++) {
        const a = rand(0, TAU), sp = rand(30, 130);
        this.particles.push({ x: c.x, y: c.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(0.3, 0.6), maxLife: 0.6, size: rand(3, 6), color: c.color, glow: true });
      }
      this.addRing(c.x, c.y, 6, c.radius * 2.4, 0.35, c.color);
    }
    this.creeps = [];
    this.projectiles = [];
    this.boss = null;
  }

  /* ------------------------- Волны ------------------------- */
  updateWaves(dt) {
    if (this.victoryTimer > 0 || this.bossClearTimer > 0) return;
    if (this.waveState !== 'wave') return;

    this.waveTime += dt;
    while (this.spawnIdx < this.waveSpawns.length && this.waveTime >= this.waveSpawns[this.spawnIdx].t) {
      this.spawnFromWave(this.waveSpawns[this.spawnIdx]);
      this.spawnIdx++;
    }
    const allSpawned = this.spawnIdx >= this.waveSpawns.length;
    if (allSpawned && this.creeps.length === 0) this.completeWave();
  }

  startWave(n) {
    const hero = this.hero;
    if (!hero || this.state !== 'playing') return;
    if (n > CONFIG.TOTAL_WAVES) return;

    this.wave = n;
    this.waveDef = getWaveDef(n);
    this.waveSpawns = this.waveDef.spawns;
    this.spawnIdx = 0;
    this.waveTime = 0;
    this.waveState = 'wave';
    this.nextWaveTimer = null;
    this.bossClearTimer = 0;
    this.boss = null;

    // обычная волна — на основной арене, босс — на отдельной локации
    const isBossWave = !!this.waveDef.boss;
    this.location = isBossWave ? 'boss' : 'arena';
    const bd = this.getBounds();
    this.cam.setWorld(bd);

    // герой появляется на стартовой точке локации (на основной арене — в центре)
    const sp = isBossWave ? CONFIG.BOSS_SPAWN : CONFIG.HERO_SPAWN;
    hero.x = sp.x;
    hero.y = sp.y;
    hero.facing = -Math.PI / 2;
    hero.moveTarget = null;
    hero.attackTarget = null;
    hero.selectedTarget = null;
    hero.dash = null;
    this.cam.snapTo(hero.x, hero.y);
    this.addRing(hero.x, hero.y, 160, 16, 0.6, '#9fe08a');
    this.addRing(hero.x, hero.y, 120, 12, 0.45, '#fff3c4');
    this.spawnMuzzle(hero.x, hero.y, '#bff0a8');

    if (this.ui) this.ui.onEnterArena();

    if (this.waveDef.boss) {
      this.toast('Волна ' + n + ' — БОСС: ' + this.waveDef.name + '!', 'boss', 2600);
      this.sfx.play('boss');
    } else {
      this.toast('Волна ' + n + ': ' + this.waveDef.name, 'big', 1800);
      this.sfx.play('wave');
    }
    if (this.ui) this.ui.onWaveChange();
  }

  spawnFromWave(entry) {
    const isBoss = !!BOSSES[entry.type];
    const W = CONFIG.WALL;
    let x, y;
    if (this.location === 'boss') {
      // арена босса: босс появляется сверху по центру
      x = CONFIG.BOSS_BOSS_SPAWN.x;
      y = CONFIG.BOSS_BOSS_SPAWN.y;
    } else {
      const gate = CONFIG.GATES[entry.gate % CONFIG.GATES.length];
      if (gate.dir === Math.PI / 2) {
        // верхние ворота: спавн сверху
        x = isBoss ? gate.x : gate.x + rand(-gate.spread, gate.spread);
        y = W + 44 + rand(0, 26);
      } else {
        // левые ворота: спавн слева
        x = W + 44 + rand(0, 26);
        y = isBoss ? gate.y : gate.y + rand(-gate.spread, gate.spread);
      }
    }
    const c = createCreep(this, entry.type, x, y, this.wave, entry.gate);
    this.creeps.push(c);
    this.addRing(x, y, 8, 54, 0.45, isBoss ? '#ff5a3c' : '#d9b06a');

    if (isBoss) {
      this.boss = c;
      this.sfx.play('boss');
      this.cam.addShake(10);
      this.toast('Босс: ' + c.name, 'boss', 2400);
      this.ui.onBossChange();
    }
    this.ui.onWaveChange();
  }

  completeWave() {
    if (this.waveState !== 'wave') return;
    this.waveState = 'done';
    this.bossClearTimer = 0;
    const bonus = 25 + this.wave * 12;
    this.hero.gold += bonus;
    this.sfx.play('coin');
    this.toast('Волна ' + this.wave + ' зачищена! +' + bonus + ' золота', 'good', 2000);
    this.addFloat(this.hero.x, this.hero.y - 52, '+' + bonus + ' 🪙', '#ffd86b', 17);

    if (this.wave >= CONFIG.TOTAL_WAVES) {
      if (this.victoryTimer <= 0) this.victoryTimer = 0.1;
      return;
    }
    this.enterHideout();
  }

  /* Переход в Hideout после зачистки волны */
  enterHideout() {
    const hero = this.hero;
    this.location = 'hideout';
    this.waveState = 'hideout';
    this.projectiles = [];
    this.zones = [];
    this.creeps = [];
    this.boss = null;
    hero.attackTarget = null;
    hero.moveTarget = null;
    hero.selectedTarget = null;
    hero.dash = null;
    hero.x = CONFIG.HIDEOUT_SPAWN.x;
    hero.y = CONFIG.HIDEOUT_SPAWN.y;
    hero.facing = -Math.PI / 2;
    // передышка: небольшое восстановление + ускоренная регенерация в Hideout
    hero.hp = Math.min(hero.maxHp, hero.hp + hero.maxHp * 0.15);
    hero.mp = Math.min(hero.maxMp, hero.mp + hero.maxMp * 0.15);
    this.cam.setWorld(WORLDS.hideout);
    this.cam.snapTo(hero.x, hero.y);
    this.nextWaveTimer = CONFIG.HIDEOUT_TIME;
    this.addRing(hero.x, hero.y, 140, 18, 0.55, '#9fe08a');
    this.sfx.play('heal');
    this.toast('Hideout — передышка! Закупись в лавке и отдохни', 'big', 2600);
    if (this.ui) this.ui.onEnterHideout();
  }

  /* ------------------------- Бой и урон ------------------------- */
  nearestEnemy(x, y, range) {
    let best = null, bestD = Infinity;
    for (const c of this.creeps) {
      if (c.dead) continue;
      const d = dist(x, y, c.x, c.y) - c.radius;
      if (d <= range && d < bestD) { bestD = d; best = c; }
    }
    return best;
  }

  damageCreep(c, amount, opts) {
    opts = opts || {};
    if (c.dead || amount <= 0) return;
    c.hp -= amount;
    c.hitFlash = 0.12;
    if (!opts.noText) this.addFloat(c.x + rand(-10, 10), c.y - c.radius - 10, String(Math.round(amount)), opts.fromHero ? '#ffe08a' : '#ffffff', c.isBoss ? 16 : 14);
    if (opts.lifesteal && this.hero && !this.hero.dead && this.hero.stats && this.hero.stats.lifesteal > 0) {
      const heal = amount * this.hero.stats.lifesteal;
      this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + heal);
    }
    this.spawnHitSpark(c.x, c.y, opts.fromHero ? '#ffd98a' : '#ffffff');
    if (c.hp <= 0) this.killCreep(c);
  }

  killCreep(c) {
    if (c.dead) return;
    c.dead = true;
    c.hp = 0;
    const hero = this.hero;
    let gold = 0;
    if (!c.isImage) {
      gold = c.gold;
      hero.gold += gold;
      hero.kills++;
      this.totalKills++;
      this.addXp(c.xp);
      this.addFloat(c.x + rand(-6, 6), c.y - c.radius - 24, '+' + gold + ' 🪙', '#ffd86b', 13);
    }
    for (let i = 0; i < (c.isBoss ? 26 : 9); i++) {
      const a = rand(0, TAU), sp = rand(40, c.isBoss ? 260 : 150);
      this.particles.push({ x: c.x, y: c.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(0.3, 0.7), maxLife: 0.7, size: rand(3, c.isBoss ? 9 : 6), color: c.color, glow: true });
    }
    this.addRing(c.x, c.y, c.radius * 0.4, c.radius * (c.isBoss ? 4.2 : 2.2), c.isBoss ? 0.7 : 0.35, c.color);
    this.sfx.play('creepDie');
    if (gold > 0) this.sfx.play('coin');

    if (c.isBoss) {
      this.cam.addShake(14);
      this.sfx.play('explode');
      if (this.boss === c) {
        this.boss = null;
        this.toast(c.name + ' повержен!', 'big', 2600);
        this.ui.onBossChange();
        if (c.type === 'boss3') this.victoryTimer = 1.7;
        else this.bossClearTimer = 1.3;   // призывы исчезнут, волна засчитается
      }
    }
    this.ui.onWaveChange();
  }

  damageBarrel(br, amount) {
    if (br.dead) return;
    br.hp -= amount;
    br.hitFlash = 0.1;
    br.wobble = 1;
    if (br.hp <= 0) {
      br.dead = true;
      for (let i = 0; i < 12; i++) {
        const a = rand(0, TAU), sp = rand(40, 190);
        this.particles.push({ x: br.x, y: br.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(0.3, 0.6), maxLife: 0.6, size: rand(3, 7), color: i % 3 === 0 ? '#3a2a18' : '#a8793f' });
      }
      this.addRing(br.x, br.y, 8, 46, 0.3, '#c99a5a');
      this.sfx.play('hit');
    }
  }

  damageHero(amount, source, opts) {
    opts = opts || {};
    const hero = this.hero;
    if (!hero || hero.dead || hero.invuln > 0 || this.location === 'hideout') return;

    const armor = hero.stats ? hero.stats.armor : 0;
    const red = armor * 0.06 / (1 + armor * 0.06);
    const dmg = Math.max(1, amount * (1 - red) * (hero.stats ? hero.stats.dmgTaken : 1));
    hero.hp -= dmg;
    hero.hitFlash = 0.14;

    if (!opts.silent) {
      this.addFloat(hero.x + rand(-10, 10), hero.y - hero.radius - 12, '-' + Math.round(dmg), opts.heavy ? '#ff6a55' : '#ff9a8a', opts.heavy ? 19 : 14);
    }
    if (opts.heavy) this.cam.addShake(11);
    else if (!opts.quiet) this.cam.addShake(1.5);

    const now = performance.now();
    if (now - this._lastHurtSfx > 110) { this._lastHurtSfx = now; this.sfx.play('hurt'); }

    if (hero.hp <= 0) {
      hero.hp = 0;
      this.heroDies();
    }
  }

  heroDies() {
    const hero = this.hero;
    hero.dead = true;
    hero.deaths++;
    hero.respawn = CONFIG.RESPAWN_TIME;
    hero.attackTarget = null;
    hero.moveTarget = null;
    hero.dash = null;
    hero.selectedTarget = null;
    hero.buffs.warcry = 0; hero.buffs.fury = 0; hero.buffs.arcSpeed = 0;
    const lost = Math.floor(hero.gold * CONFIG.RESPAWN_GOLD_LOSS);
    hero.gold -= lost;
    this.cam.addShake(12);
    this.sfx.play('death');
    for (let i = 0; i < 20; i++) {
      const a = rand(0, TAU), sp = rand(40, 200);
      this.particles.push({ x: hero.x, y: hero.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(0.4, 0.9), maxLife: 0.9, size: rand(4, 9), color: hero.color, glow: true });
    }
    this.addRing(hero.x, hero.y, 10, 120, 0.6, '#ff6b55');
    if (lost > 0) this.toast('Потеряно ' + lost + ' золота', 'bad', 1800);
    this.ui.onHeroDeath();
  }

  respawnHero() {
    const hero = this.hero;
    if (this.location === 'hideout') { hero.dead = false; hero.hp = hero.maxHp; return; }
    hero.dead = false;
    hero.hp = hero.maxHp;
    hero.mp = hero.maxMp;
    hero.invuln = 2.5;
    const sp = this.location === 'boss' ? CONFIG.BOSS_SPAWN : CONFIG.HERO_SPAWN;
    hero.x = sp.x;
    hero.y = sp.y;
    hero.facing = -Math.PI / 2;
    this.addRing(hero.x, hero.y, 150, 12, 0.5, '#8ff09a');
    this.sfx.play('heal');
    this.toast('Герой возрождён!', 'good', 1600);
    this.cam.snapTo(hero.x, hero.y);
    this.ui.onHeroRespawn();
  }

  /* ------------------------- Прогресс и магазин ------------------------- */
  addXp(amount) {
    const hero = this.hero;
    if (!hero) return;
    hero.xp += amount;
    while (hero.xp >= hero.xpNext) this.levelUp();
  }

  levelUp() {
    const hero = this.hero;
    hero.xp -= hero.xpNext;
    hero.level++;
    hero.xpNext = xpForLevel(hero.level);
    hero.skillPoints++;                       // +1 очко умений за уровень
    const st = computeStats(hero);
    hero.hp = Math.min(st.maxHp, hero.hp + st.maxHp * 0.3);
    hero.mp = Math.min(st.maxMp, hero.mp + st.maxMp * 0.3);
    this.addRing(hero.x, hero.y, 12, 130, 0.65, '#ffd86b');
    this.addFloat(hero.x, hero.y - 56, 'УРОВЕНЬ ' + hero.level + '!', '#ffd86b', 20);
    for (let i = 0; i < 20; i++) {
      const a = rand(0, TAU), r = rand(10, 40);
      this.particles.push({ x: hero.x + Math.cos(a) * r, y: hero.y + Math.sin(a) * r, vx: Math.cos(a) * rand(30, 90), vy: -rand(60, 160), life: rand(0.5, 0.9), maxLife: 0.9, size: rand(4, 8), color: '#ffe08a', glow: true });
    }
    this.sfx.play('levelup');
    let msg = 'Уровень ' + hero.level + '! +1 очко умений';
    if (hero.level === 6) msg += ' — открыта ульта (R)!';
    else if (hero.level === 12 || hero.level === 18) msg += ' — новый ранг ульты (R)!';
    else if (hero.level === 3 || hero.level === 5 || hero.level === 7) msg += ' — доступен новый ранг способностей';
    this.toast(msg, 'good', 2400);
  }

  gearCount(id) { return id === 'potion' ? this.hero.potions : this.hero.gear[id]; }

  buyGear(id) {
    const hero = this.hero;
    const item = GEAR.find((g) => g.id === id);
    if (!hero || !item || hero.dead) return false;
    // Покупки — только в Hideout
    if (this.location !== 'hideout') {
      this.sfx.play('error');
      this.toast('Лавка работает только в Hideout!', 'bad', 1400);
      return false;
    }
    if (hero.gold < item.price) { this.sfx.play('error'); this.toast('Не хватает золота!', 'bad', 1000); return false; }
    if (id === 'potion') {
      if (hero.potions >= item.stack) { this.sfx.play('error'); this.toast('Максимум зелий (5)', 'bad', 1100); return false; }
      hero.potions++;
    } else {
      hero.gear[id]++;
      if (id === 'crystal') {
        const before = computeStats(hero);
        hero.maxMp = before.maxMp; hero.mp = Math.min(hero.maxMp, hero.mp + 45);
      }
    }
    hero.gold -= item.price;
    this.sfx.play('buy');
    this.ui.onShopChange();
    return true;
  }

  victory() {
    if (this.state === 'victory') return;
    this.state = 'victory';
    this.sfx.play('victory');
    this.hero.attackTarget = null;
    this.hero.moveTarget = null;
    this.ui.showVictory();
  }

  /* ------------------------- Эффекты ------------------------- */
  addZone(z) {
    z.time = z.time || 0;
    z.tick = z.tick === undefined ? 0 : z.tick;
    this.zones.push(z);
    return z;
  }

  addFloat(x, y, text, color, size) {
    if (this.floats.length > 80) this.floats.shift();
    this.floats.push({ x, y, text, color: color || '#fff', size: size || 14, vy: -34, life: 0.85, maxLife: 0.85 });
  }

  addRing(x, y, r0, r1, life, color) {
    this.rings.push({ x, y, r0, r1, life, maxLife: life, color: color || '#ffd27a' });
  }

  addSlash(x, y, angle, r, color, arc) {
    this.slashes.push({ x, y, angle, r, color: color || '#ffd27a', arc: arc || 1.15, life: 0.22, maxLife: 0.22 });
  }

  spawnHitSpark(x, y, color) {
    for (let i = 0; i < 4; i++) {
      const a = rand(0, TAU), sp = rand(50, 170);
      this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(0.15, 0.3), maxLife: 0.3, size: rand(2, 4), color, glow: true });
    }
  }

  spawnMuzzle(x, y, color) {
    for (let i = 0; i < 5; i++) {
      const a = rand(0, TAU), sp = rand(30, 110);
      this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(0.12, 0.24), maxLife: 0.24, size: rand(3, 6), color, glow: true });
    }
  }

  explodeVisual(x, y, radius, color) {
    this.addRing(x, y, radius * 0.25, radius * 1.05, 0.4, color);
    this.addRing(x, y, radius * 0.1, radius * 0.7, 0.55, '#ffe6b0');
    for (let i = 0; i < 26; i++) {
      const a = rand(0, TAU), r = Math.sqrt(Math.random()) * radius * 0.8;
      const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
      this.particles.push({ x: px, y: py, vx: Math.cos(a) * rand(30, 180), vy: Math.sin(a) * rand(30, 180), life: rand(0.3, 0.7), maxLife: 0.7, size: rand(4, 10), color: i % 3 === 0 ? '#fff0d0' : color, glow: true });
    }
  }

  /* Взрыв по области (урон + визуал). opts: {team, color, lifesteal, slowTime, slowFactor, stun, noText} */
  explode(x, y, radius, dmg, opts) {
    opts = opts || {};
    const color = opts.color || '#ff8a3c';
    this.explodeVisual(x, y, radius, color);
    this.cam.addShake(7);
    this.sfx.play('explode');
    if ((opts.team || 'hero') === 'hero') {
      for (const c of this.creeps) {
        if (c.dead) continue;
        if (dist(c.x, c.y, x, y) <= radius + c.radius * 0.4) {
          this.damageCreep(c, dmg, { fromHero: true, lifesteal: opts.lifesteal, noText: opts.noText, source: 'ability' });
          if (opts.slowTime > 0) { c.slowTime = Math.max(c.slowTime, opts.slowTime); c.slowFactor = Math.max(c.slowFactor, opts.slowFactor); }
          if (opts.stun > 0) c.stun = Math.max(c.stun, opts.stun);
        }
      }
    } else {
      if (!this.hero.dead && dist(this.hero.x, this.hero.y, x, y) <= radius + this.hero.radius * 0.3) {
        this.damageHero(dmg, null, { heavy: true });
      }
    }
  }

  toast(text, cls, ms) { if (this.ui) this.ui.toast(text, cls, ms); }
}
