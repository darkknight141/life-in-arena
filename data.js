'use strict';

/* =====================================================================
   Жизнь на Арене — данные: герои, способности, предметы, враги, волны
   ===================================================================== */

const WORLDS = {
  arena:   { w: 2400, h: 1600, wall: 100 },
  hideout: { w: 1400, h: 780,  wall: 70 },
};

const CONFIG = {
  VIEW_W: 1280,
  VIEW_H: 720,
  WORLD_W: WORLDS.arena.w,
  WORLD_H: WORLDS.arena.h,
  WALL: WORLDS.arena.wall,
  TOTAL_WAVES: 10,
  HIDEOUT_TIME: 15,          // передышка в Hideout перед следующей волной, сек
  RESPAWN_TIME: 5.0,
  RESPAWN_GOLD_LOSS: 0.15,
  HERO_SPAWN: { x: 1200, y: 800 },          // герой выходит в центр арены на старте волны
  HIDEOUT_SPAWN: { x: 700, y: 440 },        // точка появления в Hideout
  EDGE_SCROLL: 900,          // скорость скролла камеры у края экрана, px/с
  EDGE_SIZE: 22,             // ширина «горячей зоны» у края, px
  // Ворота: мобы лезут сверху и слева (не по центру)
  GATES: [
    { x: 560,  y: 100, dir: Math.PI / 2, spread: 160 },  // верхние ворота (левее центра)
    { x: 100,  y: 430, dir: 0,           spread: 150 },  // левые ворота (выше центра)
  ],
  XP_BASE: 90,
  XP_PER_LEVEL: 70,
  ABILITY_MAX_LEVEL: 5,      // обычные способности
  ULT_MAX_LEVEL: 3,          // ультимейт
  ULT_MIN_HERO_LEVEL: 6,     // ульта открывается с 6 уровня героя
};

/* ------------------------- Способности ------------------------- */
/* cd — перезарядка (сек), cost — мана, range — дальность применения/полёта (px; 0 — вокруг себя),
   maxLevel — максимальный уровень способности, minHeroLevel — с какого уровня героя доступна.
   Логика и скейлинг по уровню способности — в abilities.js */
const ABILITIES = {
  // Воин
  war_q: { name: 'Удар щитом', glyph: '🛡', cd: 6,  cost: 25, range: 0,   maxLevel: 5, minHeroLevel: 1, desc: 'Сокрушительный удар по дуге перед героем: урон и оглушение врагов.' },
  war_w: { name: 'Боевой клич', glyph: '📢', cd: 14, cost: 30, range: 0,   maxLevel: 5, minHeroLevel: 1, desc: 'Клич на несколько секунд: +урон и +броня.' },
  war_e: { name: 'Рывок', glyph: '💨', cd: 9,  cost: 30, range: 310, maxLevel: 5, minHeroLevel: 1, desc: 'Рывок к курсору сквозь врагов, нанося урон всем на пути.' },
  war_r: { name: 'Неистовство', glyph: '🔥', cd: 50, cost: 60, range: 0,   maxLevel: 3, minHeroLevel: 6, desc: 'На несколько секунд: +скорость атаки и бега, вампиризм, меньше получаемого урона.' },
  // Лучник
  arc_q: { name: 'Пронзающий выстрел', glyph: '🎯', cd: 5,  cost: 22, range: 720, maxLevel: 5, minHeroLevel: 1, desc: 'Мощная стрела, пробивающая всех врагов на линии огня.' },
  arc_w: { name: 'Залп стрел', glyph: '🏹', cd: 9,  cost: 35, range: 520, maxLevel: 5, minHeroLevel: 1, desc: 'Веер из пяти стрел в сторону курсора.' },
  arc_e: { name: 'Отскок', glyph: '🌀', cd: 10, cost: 20, range: 250, maxLevel: 5, minHeroLevel: 1, desc: 'Прыжок в сторону, противоположную курсору, и ускорение на пару секунд.' },
  arc_r: { name: 'Дождь стрел', glyph: '🌧', cd: 45, cost: 70, range: 520, maxLevel: 3, minHeroLevel: 6, desc: 'Обстрел области: сильный урон всем врагам в зоне.' },
  // Маг
  mag_q: { name: 'Огненный шар', glyph: '🔥', cd: 3,  cost: 25, range: 600, maxLevel: 5, minHeroLevel: 1, desc: 'Сгусток огня, взрывающийся по области при попадании.' },
  mag_w: { name: 'Ледяная нова', glyph: '❄', cd: 9,  cost: 35, range: 0,   maxLevel: 5, minHeroLevel: 1, desc: 'Волна холода вокруг героя: урон и замедление врагов.' },
  mag_e: { name: 'Исцеление', glyph: '💚', cd: 14, cost: 45, range: 0,   maxLevel: 5, minHeroLevel: 1, desc: 'Восстанавливает часть здоровья и немного маны.' },
  mag_r: { name: 'Метеор', glyph: '🌠', cd: 45, cost: 80, range: 560, maxLevel: 3, minHeroLevel: 6, desc: 'Через секунду в точку курсора падает метеор: большой урон и оглушение в области.' },
};

/* ------------------------- Герои ------------------------- */
const HEROES = {
  warrior: {
    id: 'warrior', name: 'Воин', role: 'Танк · Ближний бой', avatar: 'В', color: '#c9483a',
    desc: 'Крепкий боец передовой. Держит удар, оглушает врагов и врывается в самую гущу.',
    hp: 760, mp: 170, hpRegen: 3.5, mpRegen: 2.2, dmg: 34, attackRange: 80,
    attackInterval: 0.95, moveSpeed: 235, armor: 4.5, radius: 22, melee: true,
    growth: { hp: 58, mp: 12, hpRegen: 0.35, mpRegen: 0.12, dmg: 4.6, armor: 0.45 },
    abilities: ['war_q', 'war_w', 'war_e', 'war_r'],
    statsText: ['Ближний бой', 'Много HP', 'Оглушение и рывок'],
  },
  archer: {
    id: 'archer', name: 'Лучник', role: 'Стрелок · Дальний бой', avatar: 'Л', color: '#4e9b5f',
    desc: 'Мастер дальнего боя. Хрупкий, но наносит огромный урон с расстояния и уходит от угрозы.',
    hp: 500, mp: 220, hpRegen: 2.3, mpRegen: 2.8, dmg: 31, attackRange: 370,
    attackInterval: 0.8, moveSpeed: 255, armor: 2, radius: 20, melee: false,
    growth: { hp: 36, mp: 16, hpRegen: 0.22, mpRegen: 0.16, dmg: 4.4, armor: 0.25 },
    abilities: ['arc_q', 'arc_w', 'arc_e', 'arc_r'],
    statsText: ['Дальний бой', 'Высокий урон', 'Отскок и ливень стрел'],
  },
  mage: {
    id: 'mage', name: 'Маг', role: 'Заклинатель · Поддержка', avatar: 'М', color: '#5a7fd6',
    desc: 'Повелитель стихий. Сжигает толпы заклинаниями и лечится прямо в бою.',
    hp: 450, mp: 330, hpRegen: 2.0, mpRegen: 4.6, dmg: 26, attackRange: 320,
    attackInterval: 1.0, moveSpeed: 242, armor: 1.8, radius: 20, melee: false,
    growth: { hp: 32, mp: 26, hpRegen: 0.2, mpRegen: 0.28, dmg: 3.6, armor: 0.22 },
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
  { id: 'boots',   icon: '👢', name: 'Сапоги скорости', price: 90,  desc: '+10% к скорости передвижения' },
  { id: 'gloves',  icon: '🥊', name: 'Перчатки ярости', price: 110, desc: '+12% к скорости атаки' },
  { id: 'crystal', icon: '🔮', name: 'Кристалл маны',  price: 90,  desc: '+40 к мане, +1.2 к регенерации маны' },
  { id: 'fang',    icon: '🦷', name: 'Клык вампира',   price: 140, desc: '+10% вампиризма (лечение от урона)' },
];

/* ------------------------- Обычные враги ------------------------- */
const CREEPS = {
  melee:  { name: 'Пехотинец', color: '#9c453a', hp: 55,  dmg: 9,  interval: 1.15, range: 50,  speed: 118, radius: 17, gold: 6,  xp: 12, ranged: false },
  ranged: { name: 'Лучник',    color: '#8b7a35', hp: 40,  dmg: 11, interval: 1.35, range: 245, speed: 112, radius: 15, gold: 7,  xp: 14, ranged: true, projSpeed: 430 },
  fast:   { name: 'Бешеный',   color: '#8a4b8f', hp: 44,  dmg: 7,  interval: 0.7,  range: 46,  speed: 178, radius: 14, gold: 8,  xp: 14, ranged: false },
  brute:  { name: 'Громила',   color: '#7a5632', hp: 150, dmg: 18, interval: 1.5,  range: 58,  speed: 92,  radius: 24, gold: 13, xp: 26, ranged: false },
};

/* ------------------------- Боссы ------------------------- */
const BOSSES = {
  boss1: { id: 'boss1', name: 'Кровавый громила', color: '#b23a2a', hp: 1500, dmg: 28, interval: 1.3, range: 74, speed: 108, radius: 38, gold: 90, xp: 170, ranged: false },
  boss2: { id: 'boss2', name: 'Королева змей',    color: '#35916f', hp: 2100, dmg: 25, interval: 1.2, range: 310, speed: 104, radius: 32, gold: 120, xp: 260, ranged: true, projSpeed: 420 },
  boss3: { id: 'boss3', name: 'Блейдмастер',      color: '#d07a2a', hp: 4200, dmg: 42, interval: 0.75, range: 78, speed: 165, radius: 32, gold: 250, xp: 520, ranged: false },
};

/* ------------------------- Волны ------------------------- */
function waveHpMul(n)   { const k = n - 1; return 1 + 0.24 * k + 0.038 * k * k; }
function waveDmgMul(n)  { return 1 + 0.17 * (n - 1); }
function waveGoldMul(n) { return 1 + 0.10 * (n - 1); }
function waveXpMul(n)   { return 1 + 0.14 * (n - 1); }

/* Возвращает { name, boss: id|null, spawns: [{type, t, gate}] } */
function getWaveDef(n) {
  const spawns = [];
  const gateFor = (i) => (i % 3);

  if (n === 5) {
    return {
      name: 'Кровавый громила', boss: 'boss1',
      spawns: [
        { type: 'boss1', t: 0.2, gate: 0 },
        { type: 'melee', t: 1.0, gate: 0 }, { type: 'melee', t: 1.5, gate: 1 },
        { type: 'ranged', t: 2.0, gate: 2 }, { type: 'fast', t: 2.5, gate: 1 },
      ],
    };
  }
  if (n === 8) {
    return {
      name: 'Королева змей', boss: 'boss2',
      spawns: [
        { type: 'boss2', t: 0.2, gate: 2 },
        { type: 'melee', t: 1.2, gate: 0 }, { type: 'melee', t: 1.7, gate: 1 },
        { type: 'ranged', t: 2.2, gate: 0 }, { type: 'ranged', t: 2.7, gate: 2 },
        { type: 'fast', t: 3.2, gate: 1 }, { type: 'fast', t: 3.7, gate: 0 },
      ],
    };
  }
  if (n === 10) {
    return {
      name: 'Блейдмастер', boss: 'boss3',
      spawns: [
        { type: 'boss3', t: 0.2, gate: 0 },
        { type: 'melee', t: 1.5, gate: 1 }, { type: 'melee', t: 2.0, gate: 2 },
        { type: 'ranged', t: 2.5, gate: 1 }, { type: 'ranged', t: 3.0, gate: 2 },
      ],
    };
  }

  const total = 5 + n;
  const pool = [{ type: 'melee', w: 10 }];
  if (n >= 2) pool.push({ type: 'ranged', w: 4 + n * 0.4 });
  if (n >= 3) pool.push({ type: 'fast', w: 3 + n * 0.35 });
  if (n >= 4) pool.push({ type: 'brute', w: 2 + n * 0.35 });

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
    t += Math.max(0.34, 0.6 - n * 0.02);
  }
  return { name: ['', 'Разминка', 'Первый натиск', 'Давление', 'Тяжёлая пехота', '', '', 'Смешанные силы', '', 'Всё или ничего'][n] || 'Натиск', boss: null, spawns };
}
