'use strict';

/* =====================================================================
   Жизнь на Арене — данные: герои, способности, предметы, враги, волны
   ===================================================================== */

const WORLDS = {
  arena:   { w: 3600, h: 2400, wall: 100, zoom: 0.82 },  // камера отдалена (видно ~1560×878)
  hideout: { w: 1400, h: 780,  wall: 70,  zoom: 1 },
  boss:    { w: 1800, h: 1200, wall: 80,  zoom: 0.86 },
};

const CONFIG = {
  ZOOM: 0.82,
  START_GOLD: 120,           // стартовое золото героя на первые предметы в лавке Hideout
  VIEW_W: 1280,
  VIEW_H: 720,
  WORLD_W: WORLDS.arena.w,
  WORLD_H: WORLDS.arena.h,
  WALL: WORLDS.arena.wall,
  TOTAL_WAVES: 10,
  BOSS_WAVES: [5, 8, 10],
  HIDEOUT_TIME: 15,          // передышка в Hideout перед следующей волной, сек
  RESPAWN_TIME: 5.0,
  RESPAWN_GOLD_LOSS: 0.15,
  HERO_SPAWN: { x: 1800, y: 1200 },          // герой выходит в центр арены на старте волны
  HIDEOUT_SPAWN: { x: 700, y: 440 },         // точка появления в Hideout
  BOSS_SPAWN: { x: 900, y: 960 },            // герой на арене босса
  BOSS_BOSS_SPAWN: { x: 900, y: 230 },       // появление босса
  EDGE_SCROLL: 900,          // скорость скролла камеры у края экрана, px/с
  EDGE_SIZE: 22,             // ширина «горячей зоны» у края, px
  // Точки спавна: сверху и слева (не по центру). Чем дальше волна — тем больше точек открывается.
  GATES: [
    { x: 420,  y: 100, dir: Math.PI / 2, spread: 150 },  // верх 1
    { x: 100,  y: 430, dir: 0,           spread: 150 },  // лево 1
    { x: 1000, y: 100, dir: Math.PI / 2, spread: 140 },  // верх 2
    { x: 100,  y: 900, dir: 0,           spread: 140 },  // лево 2
    { x: 1580, y: 100, dir: Math.PI / 2, spread: 130 },  // верх 3
    { x: 100,  y: 1370, dir: 0,          spread: 130 },  // лево 3
  ],
  XP_BASE: 80,
  XP_PER_LEVEL: 50,
  ABILITY_MAX_LEVEL: 4,      // базовые способности (ранги на уровнях героя 1/3/5/7)
  ULT_MAX_LEVEL: 3,          // ульта (ранги на уровнях героя 6/12/18)
  ULT_MIN_HERO_LEVEL: 6,
};

/* ------------------------- Способности ------------------------- */
/* cd — перезарядка (сек), cost — мана, range — дальность применения/полёта (px; 0 — вокруг себя),
   ult — ультимейт (3 ранга на уровнях героя 6/12/18; базовые — 4 ранга на 1/3/5/7).
   Логика и скейлинг по рангу — в abilities.js */
const ABILITIES = {
  // Воин
  war_q: { name: 'Удар щитом', glyph: '🛡', cd: 6,  cost: 25, range: 0,   desc: 'Сокрушительный удар по дуге перед героем: урон и оглушение врагов.' },
  war_w: { name: 'Боевой клич', glyph: '📢', cd: 14, cost: 30, range: 0,   desc: 'Клич на несколько секунд: +урон и +броня.' },
  war_e: { name: 'Рывок', glyph: '💨', cd: 9,  cost: 30, range: 310, desc: 'Рывок к курсору сквозь врагов, нанося урон всем на пути.' },
  war_r: { name: 'Неистовство', glyph: '🔥', cd: 50, cost: 60, range: 0,   ult: true, desc: 'На несколько секунд: +скорость атаки и бега, вампиризм, меньше получаемого урона.' },
  // Лучник
  arc_q: { name: 'Пронзающий выстрел', glyph: '🎯', cd: 5,  cost: 22, range: 720, desc: 'Мощная стрела, пробивающая всех врагов на линии огня.' },
  arc_w: { name: 'Залп стрел', glyph: '🏹', cd: 9,  cost: 35, range: 520, desc: 'Веер из пяти стрел в сторону курсора.' },
  arc_e: { name: 'Отскок', glyph: '🌀', cd: 10, cost: 20, range: 250, desc: 'Прыжок в сторону, противоположную курсору, и ускорение на пару секунд.' },
  arc_r: { name: 'Дождь стрел', glyph: '🌧', cd: 45, cost: 70, range: 520, ult: true, desc: 'Обстрел области: сильный урон всем врагам в зоне.' },
  // Маг
  mag_q: { name: 'Огненный шар', glyph: '🔥', cd: 3,  cost: 25, range: 600, desc: 'Сгусток огня, взрывающийся по области при попадании.' },
  mag_w: { name: 'Ледяная нова', glyph: '❄', cd: 9,  cost: 35, range: 0,   desc: 'Волна холода вокруг героя: урон и замедление врагов.' },
  mag_e: { name: 'Исцеление', glyph: '💚', cd: 14, cost: 45, range: 0,   desc: 'Восстанавливает часть здоровья и немного маны.' },
  mag_r: { name: 'Метеор', glyph: '🌠', cd: 45, cost: 80, range: 560, ult: true, desc: 'Через секунду в точку курсора падает метеор: большой урон и оглушение в области.' },
};

/* Требуемый уровень героя для ранга способности (как в Dota 2):
   базовые — 1/3/5/7, ульта — 6/12/18 */
function abilityRankReq(meta, rank) { return meta.ult ? rank * 6 : 2 * rank - 1; }
function abilityMaxRank(meta) { return meta.ult ? CONFIG.ULT_MAX_LEVEL : CONFIG.ABILITY_MAX_LEVEL; }

/* ------------------------- Герои ------------------------- */
const HEROES = {
  warrior: {
    id: 'warrior', name: 'Воин', role: 'Танк · Ближний бой', avatar: 'В', color: '#c9483a',
    desc: 'Крепкий боец передовой. Держит удар, оглушает врагов и врывается в самую гущу.',
    // Ослабленный старт: первые волны должны ощущаться опаснее; скорость ниже, чтобы сапоги были полезны
    hp: 600, mp: 150, hpRegen: 2.2, mpRegen: 1.1, dmg: 27, attackRange: 80,
    attackInterval: 0.95, moveSpeed: 170, armor: 3.2, radius: 22, melee: true,
    growth: { hp: 52, mp: 12, hpRegen: 0.30, mpRegen: 0.07, dmg: 4.4, armor: 0.42 },
    abilities: ['war_q', 'war_w', 'war_e', 'war_r'],
    statsText: ['Ближний бой', 'Много HP', 'Оглушение и рывок'],
  },
  archer: {
    id: 'archer', name: 'Лучник', role: 'Стрелок · Дальний бой', avatar: 'Л', color: '#4e9b5f',
    desc: 'Мастер дальнего боя. Хрупкий, но наносит огромный урон с расстояния и уходит от угрозы.',
    hp: 400, mp: 190, hpRegen: 1.6, mpRegen: 1.3, dmg: 25, attackRange: 370,
    attackInterval: 0.8, moveSpeed: 182, armor: 1.4, radius: 20, melee: false,
    growth: { hp: 32, mp: 16, hpRegen: 0.18, mpRegen: 0.08, dmg: 4.2, armor: 0.22 },
    abilities: ['arc_q', 'arc_w', 'arc_e', 'arc_r'],
    statsText: ['Дальний бой', 'Высокий урон', 'Отскок и ливень стрел'],
  },
  mage: {
    id: 'mage', name: 'Маг', role: 'Заклинатель · Поддержка', avatar: 'М', color: '#5a7fd6',
    desc: 'Повелитель стихий. Сжигает толпы заклинаниями и лечится прямо в бою.',
    hp: 360, mp: 260, hpRegen: 1.4, mpRegen: 1.9, dmg: 21, attackRange: 320,
    attackInterval: 1.0, moveSpeed: 176, armor: 1.2, radius: 20, melee: false,
    growth: { hp: 28, mp: 24, hpRegen: 0.16, mpRegen: 0.12, dmg: 3.4, armor: 0.20 },
    abilities: ['mag_q', 'mag_w', 'mag_e', 'mag_r'],
    statsText: ['Дальний бой', 'Мощные AoE', 'Лечение'],
  },
};

/* ------------------------- Предметы лавки ------------------------- */
const GEAR = [
  { id: 'potion',  icon: '🧪', name: 'Зелье здоровья', price: 45,  desc: 'Восстанавливает 45% HP. Максимум 5 шт. (F)', stack: 5 },
  { id: 'sword',   icon: '⚔', name: 'Меч силы',        price: 120, desc: '+9 к урону атак' },
  { id: 'ring',    icon: '💍', name: 'Кольцо регенерации', price: 100, desc: '+2.5 к восстановлению HP в секунду' },
  { id: 'armor',   icon: '🛡', name: 'Щит арены',      price: 110, desc: '+3 к броне' },
  { id: 'boots',   icon: '👢', name: 'Сапоги скорости', price: 90,  desc: '+12% к скорости передвижения' },
  { id: 'gloves',  icon: '🥊', name: 'Перчатки ярости', price: 110, desc: '+12% к скорости атаки' },
  { id: 'crystal', icon: '🔮', name: 'Кристалл маны',  price: 90,  desc: '+45 к мане, +1.4 к регенерации маны' },
  { id: 'fang',    icon: '🦷', name: 'Клык вампира',   price: 140, desc: '+10% вампиризма (лечение от урона)' },
];

/* ------------------------- Обычные враги ------------------------- */
const CREEPS = {
  melee:    { name: 'Пехотинец', color: '#9c453a', hp: 55,  dmg: 9,  interval: 1.15, range: 50,  speed: 124, radius: 17, gold: 6,  xp: 12, ranged: false },
  ranged:   { name: 'Лучник',    color: '#8b7a35', hp: 40,  dmg: 11, interval: 1.35, range: 245, speed: 116, radius: 15, gold: 7,  xp: 14, ranged: true, projSpeed: 430 },
  fast:     { name: 'Бешеный',   color: '#8a4b8f', hp: 44,  dmg: 7,  interval: 0.7,  range: 46,  speed: 188, radius: 14, gold: 8,  xp: 14, ranged: false },
  brute:    { name: 'Громила',   color: '#7a5632', hp: 150, dmg: 18, interval: 1.5,  range: 58,  speed: 98,  radius: 24, gold: 13, xp: 26, ranged: false },
  shaman:   { name: 'Шаман',     color: '#3f74b0', hp: 72,  dmg: 16, interval: 1.65, range: 300, speed: 108, radius: 17, gold: 12, xp: 22, ranged: true, projSpeed: 350 },
  assassin: { name: 'Убийца',    color: '#2f9c8c', hp: 68,  dmg: 15, interval: 0.55, range: 48,  speed: 218, radius: 15, gold: 11, xp: 20, ranged: false },
};

/* ------------------------- Боссы ------------------------- */
const BOSSES = {
  boss1: { id: 'boss1', name: 'Кровавый громила', color: '#b23a2a', hp: 1500, dmg: 28, interval: 1.3, range: 74, speed: 108, radius: 38, gold: 120, xp: 240, ranged: false },
  boss2: { id: 'boss2', name: 'Королева змей',    color: '#35916f', hp: 2100, dmg: 25, interval: 1.2, range: 310, speed: 104, radius: 32, gold: 160, xp: 380, ranged: true, projSpeed: 420 },
  boss3: { id: 'boss3', name: 'Блейдмастер',      color: '#d07a2a', hp: 4200, dmg: 42, interval: 0.75, range: 78, speed: 165, radius: 32, gold: 300, xp: 800, ranged: false },
};

/* ------------------------- Волны ------------------------- */
function waveHpMul(n)   { const k = n - 1; return 1 + 0.26 * k + 0.045 * k * k; }
function waveDmgMul(n)  { return 1 + 0.19 * (n - 1); }
function waveGoldMul(n) { return 1 + 0.10 * (n - 1); }
function waveXpMul(n)   { return 1 + 0.18 * (n - 1); }

/* Сколько точек спавна открыто на волне n (постепенно открываются новые) */
function activeGateCount(n) {
  if (n <= 2) return 2;
  if (n <= 4) return 3;
  if (n <= 6) return 4;
  if (n <= 8) return 5;
  return 6;
}

/* Возвращает { name, boss: id|null, spawns: [{type, t, gate}] } */
function getWaveDef(n) {
  const spawns = [];

  // Боссовые волны: только босс, на отдельной локации; призывы — только его собственные
  const bossOf = { 5: 'boss1', 8: 'boss2', 10: 'boss3' }[n];
  if (bossOf) {
    return { name: BOSSES[bossOf].name, boss: bossOf, spawns: [{ type: bossOf, t: 0.5, gate: 0 }] };
  }

  const total = 6 + n * 2;
  const gates = activeGateCount(n);
  const gateFor = (i) => (i % gates);
  const pool = [{ type: 'melee', w: 10 }];
  if (n >= 2) pool.push({ type: 'ranged', w: 4 + n * 0.3 });
  if (n >= 3) pool.push({ type: 'fast', w: 3 + n * 0.3 });
  if (n >= 4) pool.push({ type: 'brute', w: 2 + n * 0.3 });
  if (n >= 6) pool.push({ type: 'shaman', w: 1.5 + n * 0.3 });
  if (n >= 7) pool.push({ type: 'assassin', w: 1.5 + n * 0.3 });

  let seed = 1234 + n * 977;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  let t = 0.3;
  for (let i = 0; i < total; i++) {
    let pick = 'melee';
    if (i >= 2) {
      const sum = pool.reduce((s, p) => s + p.w, 0);
      let r = rnd() * sum;
      for (const p of pool) { r -= p.w; if (r <= 0) { pick = p.type; break; } }
    }
    spawns.push({ type: pick, t, gate: gateFor(i + n) });
    t += Math.max(0.28, 0.55 - n * 0.02);
  }
  return { name: ['', 'Разминка', 'Первый натиск', 'Давление', 'Тяжёлая пехота', '', '', 'Смешанные силы', '', 'Всё или ничего'][n] || 'Натиск', boss: null, spawns };
}
