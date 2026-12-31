'use strict';

/* =====================================================================
   Интерфейс: меню, HUD, магазин, тосты, победа + главный цикл
   ===================================================================== */
(function () {
  const $ = (id) => document.getElementById(id);
  const stage = $('stage');
  const canvas = $('game-canvas');
  const ctx = canvas.getContext('2d');

  const input = new Input(canvas);
  const sfx = new Sfx();
  const game = new Game(canvas, input, sfx);

  const els = {
    menu: $('menu-overlay'), heroCards: $('hero-cards'), startBtn: $('start-btn'),
    hud: $('hud'),
    heroAvatar: $('hero-avatar'), heroName: $('hero-name'), heroLevel: $('hero-level'),
    hpFill: $('hp-fill'), hpText: $('hp-text'), mpFill: $('mp-fill'), mpText: $('mp-text'), xpFill: $('xp-fill'),
    heroStats: $('hero-stats'),
    wavePanel: $('wave-panel'), waveTitle: $('wave-title'), waveSub: $('wave-sub'), bossBar: $('boss-bar'), bossName: $('boss-name'), bossFill: $('boss-fill'), bossText: $('boss-text'),
    gold: $('gold-text'), kills: $('kills-text'), time: $('time-text'),
    toasts: $('toasts'),
    abilityBtns: Array.from(document.querySelectorAll('.ability[data-slot]')),
    potionBtn: $('potion-btn'), potionCount: $('potion-count'),
    shopPanel: $('shop-panel'), shopItems: $('shop-items'), shopBtn: $('shop-btn'), shopClose: $('shop-close'),
    muteBtn: $('mute-btn'),
    death: $('death-overlay'), deathSub: $('death-sub'),
    victory: $('victory-overlay'), victoryStats: $('victory-stats'), restartBtn: $('restart-btn'),
  };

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
        return '<div class="hc-ab"><span class="k">' + 'QWER'[i] + '</span><div><span class="an">' + a.name + '</span> <span class="ad">— ' + a.desc + '</span></div></div>';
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
  els.potionBtn.addEventListener('click', () => { if (game.state === 'playing') usePotion(game); });
  els.abilityBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (game.state !== 'playing' || !game.hero || game.hero.dead) return;
      castAbility(game, game.hero, Number(btn.dataset.slot));
    });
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

    onGameStart() {
      els.hud.classList.remove('hidden');
      els.menu.classList.add('hidden');
      els.victory.classList.add('hidden');
      els.death.classList.add('hidden');
      els.toasts.innerHTML = '';
      ui.closeShop();
      els.bossBar.classList.add('hidden');

      const hero = game.hero, def = hero.def;
      els.heroAvatar.textContent = def.avatar;
      els.heroAvatar.style.background = 'radial-gradient(circle at 35% 30%, ' + shade(def.color, 0.4) + ', ' + shade(def.color, -0.4) + ')';
      els.heroName.textContent = def.name;

      els.abilityBtns.forEach((btn, i) => {
        const a = ABILITIES[def.abilities[i]];
        btn.querySelector('.glyph').textContent = a.glyph;
        btn.querySelector('.cost').textContent = a.cost;
        btn.title = a.name + ' [' + 'QWER'[i] + '] — ' + a.desc + ' (КД ' + a.cd + ' с, мана ' + a.cost + ')';
      });
      buildShop();
      ui._last = {};
      ui.updateHud(performance.now());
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
      els.heroLevel.textContent = 'Уровень ' + hero.level + (hero.deaths > 0 ? ' · смертей: ' + hero.deaths : '');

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

      // волна
      const waveNum = game.wave || 1;
      const wTitle = 'Волна ' + waveNum + ' / ' + CONFIG.TOTAL_WAVES;
      if (ui._last.waveTitle !== wTitle) { ui._last.waveTitle = wTitle; els.waveTitle.textContent = wTitle; }

      let sub = '';
      if (game.state === 'playing') {
        if (game.waveState === 'break') sub = 'Следующая волна через ' + Math.max(0, game.nextWaveTimer).toFixed(1) + ' с';
        else {
          const left = (game.waveSpawns.length - game.spawnIdx) + game.creeps.length;
          sub = 'Осталось врагов: ' + left;
        }
      } else if (game.state === 'victory') sub = 'Арена покорена!';
      if (ui._last.sub !== sub) { ui._last.sub = sub; els.waveSub.textContent = sub; }

      // босс
      const hasBoss = !!(game.boss && !game.boss.dead);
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
        const cd = hero.cooldowns[i];
        const cdEl = btn.querySelector('.cd');
        if (cd > 0.02) {
          const txt = cd >= 3 ? String(Math.ceil(cd)) : cd.toFixed(1);
          if (cdEl.classList.contains('hidden')) cdEl.classList.remove('hidden');
          if (cdEl.textContent !== txt) cdEl.textContent = txt;
        } else if (!cdEl.classList.contains('hidden')) {
          cdEl.classList.add('hidden');
        }
        btn.classList.toggle('no-mana', hero.mp < meta.cost);
        const buffSlot = (def.id === 'warrior' && i === 1 && hero.buffs.warcry > 0) ||
                         (def.id === 'warrior' && i === 3 && hero.buffs.fury > 0) ||
                         (def.id === 'archer' && i === 2 && hero.buffs.arcSpeed > 0);
        btn.classList.toggle('active-buff', !!buffSlot);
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
    },

    onWaveChange() {},
    onBossChange() {},
    onHeroDeath() { ui.updateHud(performance.now()); },
    onHeroRespawn() { ui.updateHud(performance.now()); },
    onTargetChange() {},
    onShopChange() { updateShopButtons(); },

    toggleShop() {
      if (game.state !== 'playing') return;
      els.shopPanel.classList.toggle('hidden');
      sfx.play('ui');
      if (!els.shopPanel.classList.contains('hidden')) updateShopButtons();
    },
    closeShop() { els.shopPanel.classList.add('hidden'); },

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
      let disabled = hero.gold < g.price || hero.dead;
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
      renderGame(ctx, game, now / 1000);
      ui.updateHud(now);
    }
    requestAnimationFrame(frame);
  }

  buildHeroCards();
  requestAnimationFrame(frame);

  // для отладки из консоли/браузера
  window.__game = game;
})();
