'use strict';

/* =====================================================================
   Интерфейс: меню, HUD, магазин, тосты, миникарта, победа + главный цикл
   ===================================================================== */
(function () {
  const $ = (id) => document.getElementById(id);
  const stage = $('stage');
  const canvas = $('game-canvas');
  const ctx = canvas.getContext('2d');

  const input = new Input(canvas);
  const sfx = new Sfx();
  const game = new Game(canvas, input, sfx);

  // ПКМ нигде внутри игры не должна открывать контекстное меню браузера (в т.ч. по панелям HUD)
  stage.addEventListener('contextmenu', (e) => e.preventDefault());

  const els = {
    menu: $('menu-overlay'), heroCards: $('hero-cards'), startBtn: $('start-btn'),
    hud: $('hud'),
    heroAvatar: $('hero-avatar'), heroName: $('hero-name'), heroLevel: $('hero-level'), skillPoints: $('skill-points'),
    hpFill: $('hp-fill'), hpText: $('hp-text'), mpFill: $('mp-fill'), mpText: $('mp-text'), xpFill: $('xp-fill'),
    heroStats: $('hero-stats'),
    wavePanel: $('wave-panel'), waveTitle: $('wave-title'), waveSub: $('wave-sub'), bossBar: $('boss-bar'), bossName: $('boss-name'), bossFill: $('boss-fill'), bossText: $('boss-text'),
    readyBtn: $('ready-btn'),
    gold: $('gold-text'), kills: $('kills-text'), time: $('time-text'),
    toasts: $('toasts'),
    abilityBtns: Array.from(document.querySelectorAll('.ability[data-slot]')),
    potionBtn: $('potion-btn'), potionCount: $('potion-count'),
    shopPanel: $('shop-panel'), shopItems: $('shop-items'), shopBtn: $('shop-btn'), shopClose: $('shop-close'),
    hintBar: $('hint-bar'),
    muteBtn: $('mute-btn'),
    minimap: $('minimap'),
    pause: $('pause-overlay'), pauseResume: $('pause-resume'), pauseMenu: $('pause-menu'),
    death: $('death-overlay'), deathSub: $('death-sub'),
    victory: $('victory-overlay'), victoryStats: $('victory-stats'), restartBtn: $('restart-btn'),
  };
  const mctx = els.minimap.getContext('2d');

  /* ------------------------- Масштабирование сцены ------------------------- */
  function fitStage() {
    const s = Math.min(window.innerWidth / CONFIG.VIEW_W, window.innerHeight / CONFIG.VIEW_H);
    stage.style.transform = 'scale(' + s + ')';
  }
  window.addEventListener('resize', fitStage);
  fitStage();

  /* ------------------------- Меню выбора героя ------------------------- */
  let selectedHero = 'warrior';

  function buildHeroCards() {
    els.heroCards.innerHTML = '';
    for (const id in HEROES) {
      const h = HEROES[id];
      const card = document.createElement('div');
      card.className = 'hero-card' + (id === selectedHero ? ' selected' : '');
      card.dataset.id = id;

      const abilitiesHtml = h.abilities.map((aid, i) => {
        const a = ABILITIES[aid];
        const lock = a.ult ? ' <b style="color:#ffb066;font-weight:600">(ульта, с 6 ур.)</b>' : '';
        return '<div class="hc-ab"><span class="k">' + 'QWER'[i] + '</span><div><span class="an">' + a.name + '</span>' + lock + ' <span class="ad">— ' + a.desc + '</span></div></div>';
      }).join('');

      const statsHtml = ['❤ ' + h.hp, '⚔ ' + h.dmg, '🛡 ' + h.armor, '👟 ' + h.moveSpeed]
        .map((s) => '<span class="hc-stat">' + s + '</span>').join('');

      card.innerHTML =
        '<div class="hc-top">' +
          '<div class="hc-avatar" style="background:radial-gradient(circle at 35% 30%, ' + shade(h.color, 0.4) + ', ' + shade(h.color, -0.35) + ')">' + h.avatar + '</div>' +
          '<div><div class="hc-name">' + h.name + '</div><div class="hc-role">' + h.role + '</div></div>' +
        '</div>' +
        '<div class="hc-desc">' + h.desc + '</div>' +
        '<div class="hc-stats">' + statsHtml + '</div>' +
        '<div class="hc-abilities">' + abilitiesHtml + '</div>';

      card.addEventListener('click', () => {
        selectedHero = id;
        sfx.play('ui');
        for (const c of els.heroCards.children) c.classList.toggle('selected', c.dataset.id === id);
      });
      card.addEventListener('dblclick', () => { selectedHero = id; startGame(); });

      els.heroCards.appendChild(card);
    }
  }

  function startGame() {
    sfx.ensure();
    sfx.play('ui');
    els.menu.classList.add('hidden');
    els.victory.classList.add('hidden');
    game.start(selectedHero);
  }

  els.startBtn.addEventListener('click', startGame);
  els.restartBtn.addEventListener('click', () => { sfx.play('ui'); els.victory.classList.add('hidden'); game.start(selectedHero); });
  els.shopBtn.addEventListener('click', () => ui.toggleShop());
  els.shopClose.addEventListener('click', () => ui.closeShop());
  els.readyBtn.addEventListener('click', () => ui.tryStartWave());
  els.potionBtn.addEventListener('click', () => { if (game.state === 'playing' && !game.paused) usePotion(game); });
  els.pauseResume.addEventListener('click', () => { sfx.play('ui'); game.setPaused(false); });
  els.pauseMenu.addEventListener('click', () => { sfx.play('ui'); ui.returnToMenu(); });

  els.abilityBtns.forEach((btn, i) => {
    btn.addEventListener('click', (e) => {
      if (e.target.closest('.lvlup')) return;
      if (game.state !== 'playing' || game.paused || !game.hero || game.hero.dead) return;
      castAbility(game, game.hero, i);
    });
    const plus = btn.querySelector('.lvlup');
    plus.addEventListener('click', (e) => {
      e.stopPropagation();
      if (game.state !== 'playing' || game.paused || !game.hero) return;
      if (learnAbility(game, game.hero, i)) { ui.updateHud(performance.now()); }
    });
    btn.addEventListener('mouseenter', () => { if (game.state === 'playing') game.previewSlot = i; });
    btn.addEventListener('mouseleave', () => { if (game.previewSlot === i) game.previewSlot = null; });
  });

  els.muteBtn.addEventListener('click', () => {
    sfx.enabled = !sfx.enabled;
    els.muteBtn.textContent = sfx.enabled ? '🔊' : '🔇';
    if (sfx.enabled) sfx.play('ui');
  });
  els.shopItems.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-buy]');
    if (!btn) return;
    game.buyGear(btn.dataset.buy);
  });

  /* ------------------------- Миникарта ------------------------- */
  els.minimap.addEventListener('mousedown', (e) => {
    if (game.state !== 'playing') return;
    const r = els.minimap.getBoundingClientRect();
    const ux = clamp((e.clientX - r.left) / r.width, 0, 1);
    const uy = clamp((e.clientY - r.top) / r.height, 0, 1);
    const b = game.getBounds();
    game.cam.snapTo(ux * b.w, uy * b.h);
    e.preventDefault();
  });
  els.minimap.addEventListener('contextmenu', (e) => e.preventDefault());

  function drawMinimap() {
    const cw = els.minimap.width, ch = els.minimap.height;
    const b = game.getBounds();
    const scale = Math.min(cw / b.w, ch / b.h);
    const ox = (cw - b.w * scale) / 2, oy = (ch - b.h * scale) / 2;
    const X = (wx) => ox + wx * scale, Y = (wy) => oy + wy * scale;

    mctx.clearRect(0, 0, cw, ch);
    mctx.fillStyle = '#0b0907';
    mctx.fillRect(0, 0, cw, ch);

    // поле
    const bgCol = game.location === 'arena' ? '#3a3128' : (game.location === 'boss' ? '#33261f' : '#4a3726');
    const innerW = (b.w - 2 * b.wall) * scale, innerH = (b.h - 2 * b.wall) * scale;
    mctx.fillStyle = bgCol;
    mctx.fillRect(X(b.wall), Y(b.wall), innerW, innerH);
    // стены
    mctx.strokeStyle = '#17120e';
    mctx.lineWidth = Math.max(2, b.wall * scale);
    mctx.strokeRect(X(b.wall / 2), Y(b.wall / 2), (b.w - b.wall) * scale, (b.h - b.wall) * scale);

    if (game.location === 'arena') {
      // точки спавна: активные на следующей волне — яркие, остальные приглушены
      const active = activeGateCount(Math.min(CONFIG.TOTAL_WAVES, game.wave + 1));
      CONFIG.GATES.forEach((g, i) => {
        mctx.fillStyle = i < active ? '#ff8a3c' : 'rgba(160,120,90,0.35)';
        if (g.dir === Math.PI / 2) mctx.fillRect(X(g.x - g.spread), Y(b.wall) - 2, g.spread * 2 * scale, 4);
        else mctx.fillRect(X(b.wall) - 2, Y(g.y - g.spread), 4, g.spread * 2 * scale);
      });
      // центр арены
      mctx.strokeStyle = 'rgba(200,170,110,0.4)'; mctx.lineWidth = 1;
      mctx.beginPath(); mctx.arc(X(b.w / 2), Y(b.h / 2), 90 * scale, 0, TAU); mctx.stroke();
      // бочки
      mctx.fillStyle = '#b98544';
      for (const br of game.barrels) { if (!br.dead) mctx.fillRect(X(br.x) - 1, Y(br.y) - 1, 2.4, 2.4); }
    } else if (game.location === 'boss') {
      const col = game.boss ? game.boss.color : '#b23a2a';
      mctx.strokeStyle = rgba(col, 0.7); mctx.lineWidth = 1.5;
      mctx.beginPath(); mctx.arc(X(b.w / 2), Y(b.h / 2), 430 * scale, 0, TAU); mctx.stroke();
    } else {
      // Hideout: костёр, лавка, портал
      mctx.fillStyle = '#ff9a3c'; mctx.beginPath(); mctx.arc(X(700), Y(232), 4, 0, TAU); mctx.fill();
      mctx.fillStyle = '#ffd86b'; mctx.fillRect(X(1050) - 5, Y(250) - 3, 10, 6);
      mctx.fillStyle = '#ffb066'; mctx.beginPath(); mctx.arc(X(700), Y(692), 4, 0, TAU); mctx.fill();
    }

    if (game.location !== 'hideout') {
      // крипы
      for (const c of game.creeps) {
        if (c.dead) continue;
        const r = c.isBoss ? 5 : 2.4;
        mctx.fillStyle = c.isBoss ? '#ffd86b' : '#ff5a44';
        mctx.beginPath(); mctx.arc(X(c.x), Y(c.y), r, 0, TAU); mctx.fill();
        if (c.isBoss) { mctx.strokeStyle = '#ff3a20'; mctx.lineWidth = 1.5; mctx.beginPath(); mctx.arc(X(c.x), Y(c.y), r + 2.5, 0, TAU); mctx.stroke(); }
      }
    }

    // герой
    const hero = game.hero;
    if (hero && !hero.dead) {
      mctx.fillStyle = '#8ff09a';
      mctx.strokeStyle = '#ffffff'; mctx.lineWidth = 1.2;
      mctx.beginPath(); mctx.arc(X(hero.x), Y(hero.y), 3.4, 0, TAU); mctx.fill(); mctx.stroke();
    }

    // прямоугольник камеры
    const cam = game.cam;
    mctx.strokeStyle = 'rgba(255,255,255,0.85)'; mctx.lineWidth = 1.4;
    mctx.strokeRect(X(cam.x), Y(cam.y), cam.w * scale, cam.h * scale);
  }

  /* ------------------------- Тосты ------------------------- */
  const ui = {
    toast(text, cls, ms) {
      const div = document.createElement('div');
      div.className = 'toast' + (cls ? ' ' + cls : '');
      div.textContent = text;
      els.toasts.appendChild(div);
      while (els.toasts.children.length > 4) els.toasts.removeChild(els.toasts.firstChild);
      setTimeout(() => { if (div.parentNode) div.parentNode.removeChild(div); }, ms || 3200);
    },

    tryStartWave() {
      if (game.state !== 'playing' || game.location !== 'hideout') return;
      game.nextWaveTimer = null;
      game.startWave(game.wave + 1);
    },

    onGameStart() {
      els.hud.classList.remove('hidden');
      els.menu.classList.add('hidden');
      els.victory.classList.add('hidden');
      els.death.classList.add('hidden');
      els.pause.classList.add('hidden');
      els.toasts.innerHTML = '';
      els.bossBar.classList.add('hidden');
      ui.closeShop();

      const hero = game.hero, def = hero.def;
      els.heroAvatar.textContent = def.avatar;
      els.heroAvatar.style.background = 'radial-gradient(circle at 35% 30%, ' + shade(def.color, 0.4) + ', ' + shade(def.color, -0.4) + ')';
      els.heroName.textContent = def.name;

      els.abilityBtns.forEach((btn, i) => {
        const a = ABILITIES[def.abilities[i]];
        btn.querySelector('.glyph').textContent = a.glyph;
        btn.querySelector('.cost').textContent = a.cost;
        btn.querySelector('.lvl').textContent = '';
        btn.querySelector('.lock').classList.remove('hidden');
        btn.querySelector('.lvlup').classList.add('hidden');
        const cd = btn.querySelector('.cd');
        cd.classList.add('hidden');
        btn.classList.remove('no-mana', 'active-buff', 'unlearned');
      });
      buildShop();
      ui._last = { ab: [] };
      ui.onEnterHideout();
      ui.updateHud(performance.now());
    },

    /* Вошли в Hideout: показать магазин и кнопку «В бой» */
    onEnterHideout() {
      ui.closeShop();
      buildShop();
      els.shopPanel.classList.remove('hidden');
      els.shopBtn.classList.remove('hidden');
      els.hintBar.classList.add('hidden');
      els.readyBtn.classList.remove('hidden');
      updateShopButtons();
    },

    /* Вышли на арену: спрятать магазин и кнопку «В бой» */
    onEnterArena() {
      ui.closeShop();
      els.shopBtn.classList.add('hidden');
      els.readyBtn.classList.add('hidden');
    },

    updateHud(now) {
      const hero = game.hero;
      if (!hero || !hero.stats) return;
      const s = hero.stats;

      // полосы
      els.hpFill.style.width = clamp(hero.hp / hero.maxHp * 100, 0, 100) + '%';
      els.hpText.textContent = Math.ceil(hero.hp) + ' / ' + Math.round(hero.maxHp);
      els.mpFill.style.width = clamp(hero.mp / hero.maxMp * 100, 0, 100) + '%';
      els.mpText.textContent = Math.floor(hero.mp) + ' / ' + Math.round(hero.maxMp);
      els.xpFill.style.width = clamp(hero.xp / hero.xpNext * 100, 0, 100) + '%';
      const lvlTxt = 'Уровень ' + hero.level + (hero.deaths > 0 ? ' · смертей: ' + hero.deaths : '');
      if (ui._last.lvlTxt !== lvlTxt) { ui._last.lvlTxt = lvlTxt; els.heroLevel.textContent = lvlTxt; }

      // очки умений
      const spTxt = 'Очки умений: ' + hero.skillPoints;
      const showSp = hero.skillPoints > 0;
      if (ui._last.showSp !== showSp) { ui._last.showSp = showSp; els.skillPoints.classList.toggle('hidden', !showSp); }
      if (showSp && ui._last.spTxt !== spTxt) { ui._last.spTxt = spTxt; els.skillPoints.textContent = spTxt; }

      // характеристики
      let statsHtml = '<span>Урон <b>' + Math.round(s.dmg) + '</b></span><span>Броня <b>' + s.armor.toFixed(1) + '</b></span>';
      if (s.lifesteal > 0) statsHtml += '<span>Вампиризм <b>' + Math.round(s.lifesteal * 100) + '%</b></span>';
      if (hero.buffs.warcry > 0) statsHtml += '<span class="buff">Клич ' + Math.ceil(hero.buffs.warcry) + 'с</span>';
      if (hero.buffs.fury > 0) statsHtml += '<span class="buff">Неистовство ' + Math.ceil(hero.buffs.fury) + 'с</span>';
      if (hero.buffs.arcSpeed > 0) statsHtml += '<span class="buff">Ускорение ' + Math.ceil(hero.buffs.arcSpeed) + 'с</span>';
      if (ui._last.stats !== statsHtml) { ui._last.stats = statsHtml; els.heroStats.innerHTML = statsHtml; }

      // ресурсы
      if (ui._last.gold !== hero.gold) { ui._last.gold = hero.gold; els.gold.textContent = fmtNum(hero.gold); }
      if (ui._last.kills !== hero.kills) { ui._last.kills = hero.kills; els.kills.textContent = hero.kills; }
      const tStr = fmtTime(game.elapsed);
      if (ui._last.time !== tStr) { ui._last.time = tStr; els.time.textContent = tStr; }

      // волна / Hideout
      let wTitle, sub;
      if (game.location === 'hideout') {
        wTitle = game.wave === 0 ? 'ХИДОУТ' : 'ХИДОУТ — ВОЛНА ' + (game.wave + 1) + ' / ' + CONFIG.TOTAL_WAVES;
        sub = game.nextWaveTimer !== null
          ? 'Следующая волна через ' + Math.max(0, game.nextWaveTimer).toFixed(1) + ' с · Пробел — в бой досрочно'
          : 'Передышка: закупись в лавке и жми «В бой»';
      } else {
        const waveNum = game.wave || 1;
        wTitle = 'ВОЛНА ' + waveNum + ' / ' + CONFIG.TOTAL_WAVES + (game.location === 'boss' ? ' · БОСС' : '');
        if (game.state === 'victory') sub = 'Арена покорена!';
        else if (game.bossClearTimer > 0) sub = 'Босс повержен! Возвращение в Hideout...';
        else {
          const left = (game.waveSpawns.length - game.spawnIdx) + game.creeps.length;
          sub = 'Осталось врагов: ' + left;
        }
      }
      if (ui._last.waveTitle !== wTitle) { ui._last.waveTitle = wTitle; els.waveTitle.textContent = wTitle; }
      if (ui._last.sub !== sub) { ui._last.sub = sub; els.waveSub.textContent = sub; }

      // босс
      const hasBoss = !!(game.boss && !game.boss.dead && game.location !== 'hideout');
      if (els.wavePanel) els.wavePanel.classList.toggle('has-boss', hasBoss);
      if (hasBoss) {
        if (els.bossBar.classList.contains('hidden')) els.bossBar.classList.remove('hidden');
        const name = game.boss.name + ' — ' + (game.boss.enraged ? 'ЯРОСТЬ' : 'босс');
        if (ui._last.bossName !== name) { ui._last.bossName = name; els.bossName.textContent = name; }
        els.bossFill.style.width = clamp(game.boss.hp / game.boss.maxHp * 100, 0, 100) + '%';
        els.bossText.textContent = fmtNum(Math.max(0, game.boss.hp)) + ' / ' + fmtNum(game.boss.maxHp);
      } else if (!els.bossBar.classList.contains('hidden')) {
        els.bossBar.classList.add('hidden');
        ui._last.bossName = '';
      }

      // способности
      const def = hero.def;
      for (let i = 0; i < 4; i++) {
        const btn = els.abilityBtns[i];
        const meta = ABILITIES[def.abilities[i]];
        const lv = hero.abilityLevels[i];
        const cd = hero.cooldowns[i];
        const learnable = canLearnAbility(hero, i);

        const lvlEl = btn.querySelector('.lvl');
        const maxRank = abilityMaxRank(meta);
        const lvlTxt = lv > 0 ? 'р.' + lv : '';
        if (lvlEl.textContent !== lvlTxt) lvlEl.textContent = lvlTxt;

        btn.classList.toggle('unlearned', lv <= 0);
        btn.classList.toggle('no-mana', lv > 0 && hero.mp < meta.cost);
        const buffSlot = lv > 0 && (
          (def.id === 'warrior' && i === 1 && hero.buffs.warcry > 0) ||
          (def.id === 'warrior' && i === 3 && hero.buffs.fury > 0) ||
          (def.id === 'archer' && i === 2 && hero.buffs.arcSpeed > 0));
        btn.classList.toggle('active-buff', !!buffSlot);

        // замок / «не изучено» (пока способность не изучена)
        const lockEl = btn.querySelector('.lock');
        const req1 = abilityRankReq(meta, 1);
        let lockTxt = '';
        if (lv <= 0) lockTxt = hero.level < req1 ? '🔒 ' + req1 + ' ур.' : 'не изучено';
        if (ui._last['lock' + i] !== lockTxt) {
          ui._last['lock' + i] = lockTxt;
          lockEl.textContent = lockTxt;
          lockEl.classList.toggle('hidden', lockTxt === '');
        }

        // кнопка «+»
        const plus = btn.querySelector('.lvlup');
        if (ui._last['learn' + i] !== learnable) { ui._last['learn' + i] = learnable; plus.classList.toggle('hidden', !learnable); }

        // кулдаун
        const cdEl = btn.querySelector('.cd');
        if (lv > 0 && cd > 0.02) {
          const txt = cd >= 3 ? String(Math.ceil(cd)) : cd.toFixed(1);
          if (cdEl.classList.contains('hidden')) cdEl.classList.remove('hidden');
          if (cdEl.textContent !== txt) cdEl.textContent = txt;
        } else if (!cdEl.classList.contains('hidden')) {
          cdEl.classList.add('hidden');
        }

        // подсказка (Dota 2-стиль: ранг и когда откроется следующий)
        const nextTxt = lv < maxRank ? ' · след. ранг на ' + abilityRankReq(meta, lv + 1) + ' ур. героя' : ' · макс. ранг';
        const title = meta.name + ' [' + 'QWER'[i] + '] — ранг ' + lv + '/' + maxRank + nextTxt +
          ' · мана ' + meta.cost + ' · КД ' + meta.cd + ' с' + (meta.range > 0 ? ' · дальность ' + meta.range : '') + '. ' + meta.desc;
        if (ui._last['title' + i] !== title) { ui._last['title' + i] = title; btn.title = title; }
      }
      if (ui._last.potions !== hero.potions) { ui._last.potions = hero.potions; els.potionCount.textContent = hero.potions; }

      // смерть
      if (hero.dead) {
        if (els.death.classList.contains('hidden')) els.death.classList.remove('hidden');
        const txt = 'Возрождение через ' + Math.max(0, hero.respawn).toFixed(1) + ' с';
        if (ui._last.deathSub !== txt) { ui._last.deathSub = txt; els.deathSub.textContent = txt; }
      } else if (!els.death.classList.contains('hidden')) {
        els.death.classList.add('hidden');
      }

      // магазин
      if (!els.shopPanel.classList.contains('hidden')) updateShopButtons();

      // миникарта
      drawMinimap();
    },

    onWaveChange() {},
    onBossChange() {},
    onHeroDeath() { ui.updateHud(performance.now()); },
    onHeroRespawn() { ui.updateHud(performance.now()); },
    onTargetChange() {},
    onShopChange() { updateShopButtons(); },

    isShopOpen() { return !els.shopPanel.classList.contains('hidden'); },

    onPauseChange(paused) {
      els.pause.classList.toggle('hidden', !paused);
    },

    returnToMenu() {
      game.setPaused(false);
      game.state = 'menu';
      els.pause.classList.add('hidden');
      els.hud.classList.add('hidden');
      els.death.classList.add('hidden');
      els.victory.classList.add('hidden');
      els.menu.classList.remove('hidden');
      els.toasts.innerHTML = '';
      ui.closeShop();
    },

    toggleShop() {
      if (game.state !== 'playing') return;
      if (game.paused) return;
      if (game.location !== 'hideout') {
        sfx.play('error');
        ui.toast('Лавка работает только в Hideout!', 'bad', 1400);
        return;
      }
      els.shopPanel.classList.toggle('hidden');
      els.hintBar.classList.toggle('hidden', !els.shopPanel.classList.contains('hidden'));
      sfx.play('ui');
      if (!els.shopPanel.classList.contains('hidden')) updateShopButtons();
    },
    closeShop() { els.shopPanel.classList.add('hidden'); els.hintBar.classList.remove('hidden'); },

    showVictory() {
      ui.closeShop();
      const hero = game.hero;
      const rows = [
        ['Волн пройдено', game.wave + ' / ' + CONFIG.TOTAL_WAVES],
        ['Время', fmtTime(game.elapsed)],
        ['Уровень героя', hero.level],
        ['Убито врагов', game.totalKills],
        ['Смертей', hero.deaths],
        ['Золота на руках', fmtNum(hero.gold)],
      ];
      els.victoryStats.innerHTML = rows.map(([k, v]) => '<div><span>' + k + '</span><b>' + v + '</b></div>').join('');
      els.victory.classList.remove('hidden');
    },
  };
  game.ui = ui;

  /* ------------------------- Магазин ------------------------- */
  const shopBtns = {};

  function buildShop() {
    els.shopItems.innerHTML = '';
    for (const g of GEAR) {
      const row = document.createElement('div');
      row.className = 'shop-item';
      row.innerHTML =
        '<div class="ico">' + g.icon + '</div>' +
        '<div class="info">' +
          '<div class="nm"><span>' + g.name + '</span><span class="owned" data-owned="' + g.id + '"></span></div>' +
          '<div class="ds">' + g.desc + '</div>' +
        '</div>' +
        '<button class="btn small" data-buy="' + g.id + '">' + g.price + ' 🪙</button>';
      els.shopItems.appendChild(row);
    }
    for (const b of els.shopItems.querySelectorAll('button[data-buy]')) shopBtns[b.dataset.buy] = b;
    updateShopButtons();
  }

  function updateShopButtons() {
    const hero = game.hero;
    if (!hero) return;
    for (const g of GEAR) {
      const btn = shopBtns[g.id];
      if (!btn) continue;
      let disabled = hero.gold < g.price || hero.dead || game.location !== 'hideout';
      if (g.id === 'potion' && hero.potions >= g.stack) disabled = true;
      btn.disabled = disabled;
      const own = els.shopItems.querySelector('[data-owned="' + g.id + '"]');
      if (own) {
        const n = g.id === 'potion' ? hero.potions : hero.gear[g.id];
        const txt = g.id === 'potion' ? n + ' / ' + g.stack : (n > 0 ? 'x' + n : '');
        if (own.textContent !== txt) own.textContent = txt;
      }
    }
  }

  /* ------------------------- Главный цикл ------------------------- */
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    game.update(dt);
    if (game.state !== 'menu') {
      renderGame(ctx, game, game.time);
      ui.updateHud(now);
    }
    requestAnimationFrame(frame);
  }

  buildHeroCards();
  requestAnimationFrame(frame);

  // для отладки из консоли/браузера
  window.__game = game;
})();
