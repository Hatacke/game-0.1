import { BaseState, GridStructureDef, HeroSkinDef, WeaponDef } from '../types/game';

/**
 * Одноразовая награда Алмазов за первую победу над каждым Боссом кампании (Секторы 1–60):
 * - Акт I (Боссы 1–10): 10–14 Алмазов (суммарно 120 Алмазов — хватает на постройку Шахты алмазов за 100!)
 * - Акт II (Боссы 11–20): 20–25 Алмазов
 * - Акт III (Боссы 21–30): 30–40 Алмазов
 * - Акт IV (Боссы 31–40): 45–60 Алмазов
 * - Акты V–VI (Боссы 41–60): 60–75 Алмазов
 */
const ACT1_BOSS_DIAMONDS = [10, 10, 11, 11, 12, 12, 13, 13, 14, 14]; // sum = 120
const ACT2_BOSS_DIAMONDS = [20, 20, 21, 21, 22, 22, 23, 24, 24, 25]; // sum = 222
const ACT3_BOSS_DIAMONDS = [30, 31, 32, 33, 34, 35, 36, 37, 38, 40]; // sum = 346
const ACT4_BOSS_DIAMONDS = [45, 46, 48, 50, 51, 53, 55, 56, 58, 60]; // sum = 522

export function getBossDiamondReward(sectorId: number): number {
  const s = Math.max(1, Math.floor(sectorId));
  if (s <= 10) return ACT1_BOSS_DIAMONDS[s - 1];
  if (s <= 20) return ACT2_BOSS_DIAMONDS[s - 11];
  if (s <= 30) return ACT3_BOSS_DIAMONDS[s - 21];
  if (s <= 40) return ACT4_BOSS_DIAMONDS[s - 31];
  if (s <= 50) return 60 + Math.floor(((s - 41) / 9) * 8);
  if (s <= 60) return 68 + Math.min(7, Math.floor(((s - 51) / 9) * 7));
  // Acts 7–10 diamond rewards: Act 7: 50–60, Act 8: 60–70, Act 9: 70–80, Act 10: 80–100
  if (s <= 70) return 50 + Math.round(((s - 61) / 9) * 10);
  if (s <= 80) return 60 + Math.round(((s - 71) / 9) * 10);
  if (s <= 90) return 70 + Math.round(((s - 81) / 9) * 10);
  return 80 + Math.min(20, Math.round(((s - 91) / 9) * 20));
}

export function getBossDiamondKey(sectorId: number): string {
  return `boss_s${sectorId}`;
}

// ==================== ШАХТА АЛМАЗОВ (2×2, УР. 1–5) ====================

export interface DiamondMineLevelDef {
  level: 1 | 2 | 3 | 4 | 5;
  diamondCost: number; // Постройка (Ур. 1) или улучшение до этого уровня
  dailyGainAdd: number; // Прирост добычи на этом уровне
  dailyRate: number; // Итоговая добыча алмазов в сутки (24ч)
}

export const DIAMOND_MINE_LEVELS: readonly DiamondMineLevelDef[] = [
  { level: 1, diamondCost: 100, dailyGainAdd: 1, dailyRate: 1 },
  { level: 2, diamondCost: 200, dailyGainAdd: 2, dailyRate: 3 },
  { level: 3, diamondCost: 300, dailyGainAdd: 3, dailyRate: 6 },
  { level: 4, diamondCost: 500, dailyGainAdd: 5, dailyRate: 11 },
  { level: 5, diamondCost: 1000, dailyGainAdd: 10, dailyRate: 21 },
];

export const DIAMOND_MINE_CAP_DAYS = 100;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function getDiamondMineLevelDef(level: number): DiamondMineLevelDef {
  const idx = Math.max(0, Math.min(DIAMOND_MINE_LEVELS.length - 1, Math.floor(level) - 1));
  return DIAMOND_MINE_LEVELS[idx];
}

export function getDiamondMineUpgradeCost(nextLevel: number): number | null {
  const def = DIAMOND_MINE_LEVELS.find((l) => l.level === nextLevel);
  return def ? def.diamondCost : null;
}

export function computePendingDiamondMineYield(
  base: BaseState,
  now = Date.now()
): {
  built: boolean;
  level: number;
  dailyRate: number;
  cap: number;
  pending: number;
  fractionalProgress: number; // 0..1 до следующего целого алмаза
  nextDiamondInMs: number;
} {
  const mine = (base.gridItems || []).find((i) => i.defId === 'diamond_mine');
  if (!mine || mine.level <= 0 || (mine.constructionEndTime && mine.constructionEndTime > now)) {
    return {
      built: Boolean(mine),
      level: mine?.level || 0,
      dailyRate: 0,
      cap: 0,
      pending: 0,
      fractionalProgress: 0,
      nextDiamondInMs: 0,
    };
  }
  const def = getDiamondMineLevelDef(mine.level);
  const dailyRate = def.dailyRate;
  const cap = dailyRate * DIAMOND_MINE_CAP_DAYS;
  const lastAt = base.lastDiamondsCollectAt ?? now;
  const elapsedMs = Math.max(0, now - lastAt);
  const exactProduced = Math.min(cap, (elapsedMs / MS_PER_DAY) * dailyRate);
  const pending = Math.floor(exactProduced);
  const fractionalProgress = pending >= cap ? 1 : exactProduced - pending;
  const msPerDiamond = MS_PER_DAY / dailyRate;
  const nextDiamondInMs =
    pending >= cap ? 0 : Math.max(0, Math.round((1 - fractionalProgress) * msPerDiamond));

  return {
    built: true,
    level: mine.level,
    dailyRate,
    cap,
    pending,
    fractionalProgress,
    nextDiamondInMs,
  };
}

// ==================== ПРОПУСК ТАЙМЕРА СТРОЙКИ ЗА АЛМАЗЫ ====================

/**
 * Длительность постройки / улучшения здания в мс (Ур. 1 короткий — < 30с можно завершить бесплатно!).
 */
export function getStructureBuildDurationMs(
  def: Pick<GridStructureDef, 'isWall' | 'isTrap' | 'id'>,
  targetLevel: number
): number {
  if (def.isWall || def.isTrap) return 0; // Стены и ловушки ставятся мгновенно
  if (targetLevel <= 1) return 25_000; // 25 сек (можно пропустить бесплатно!)
  const minutesByLevel: Record<number, number> = {
    2: 3,
    3: 10,
    4: 25,
    5: 50,
    6: 90,
    7: 150,
    8: 240,
    9: 360,
    10: 540,
  };
  const mins = minutesByLevel[targetLevel] ?? Math.min(720, 540 + (targetLevel - 10) * 90);
  return mins * 60 * 1000;
}

/**
 * Цена мгновенного завершения строительства за Алмазы:
 * - < 30 секунд: 0 (Бесплатно)
 * - до 5 мин: 1 💎
 * - до 15 мин: 2 💎
 * - до 30 мин: 3 💎
 * - до 60 мин: 5 💎
 * - до 12 часов: плавно до 28 💎
 */
export function getDiamondSkipCost(remainingMs: number): number {
  if (remainingMs < 30_000) return 0;
  const mins = remainingMs / 60_000;
  if (mins <= 5) return 1;
  if (mins <= 15) return 2;
  if (mins <= 30) return 3;
  if (mins <= 60) return 5;
  if (mins <= 180) return 6 + Math.ceil(((mins - 60) / 120) * 6); // 7..12
  if (mins <= 720) return 12 + Math.ceil(((mins - 180) / 540) * 16); // 13..28
  return 30;
}

// ==================== 5 ЭЛИТНЫХ ПУШЕК ЗА АЛМАЗЫ ====================

export const DIAMOND_WEAPONS: WeaponDef[] = [
  {
    id: 'star_annihilator',
    name: 'Звёздный Аннигилятор',
    tagline: 'Алмазная элита · Поджигающий фотонный сгусток',
    description:
      'Тяжёлая фотонная пушка: выпускает взрывной энергосгусток по области и поджигает линию плазменным следом. Высокий урон по группам без акцента на бронебой.',
    isExotic: true,
    unlockSource: 'diamond_shop',
    diamondPrice: 80,
    unlockBossId: null,
    unlockLabel: 'Алмазный магазин · 80 Алмазов',
    damageMult: 1.98,
    fireRateMult: 0.68,
    armorPierce: 0.15,
    pierceCount: 1,
    splashRadius: 78,
    splashMult: 0.5,
    chainEveryNShots: 0,
    rampPerHit: 0,
    rampMaxBonus: 0,
    burnPoolDuration: 3.4,
    baseCritBonus: 0.08,
    critDamageMult: 2.05,
    projectileColor: '#FB923C',
  },
  {
    id: 'tesla_storm_mk4',
    name: 'Тесла-Шторм Мк.IV',
    tagline: 'Алмазная элита · Тройная цепная молния',
    description:
      'Дуговой электро-карабин: каждый выстрел бьёт высокочастотной молнией, перескакивающей до 3 ближайших врагов (35% урона отскока, 25% бронебой).',
    isExotic: true,
    unlockSource: 'diamond_shop',
    diamondPrice: 140,
    unlockBossId: null,
    unlockLabel: 'Алмазный магазин · 140 Алмазов',
    damageMult: 1.08,
    fireRateMult: 1.56,
    armorPierce: 0.25,
    pierceCount: 1,
    splashRadius: 0,
    splashMult: 0,
    chainEveryNShots: 1,
    chainTargetsCount: 3,
    chainArcDamageMult: 0.35,
    rampPerHit: 0,
    rampMaxBonus: 0,
    baseCritBonus: 0.1,
    critDamageMult: 2.05,
    projectileColor: '#38BDF8',
  },
  {
    id: 'eclipse_prism',
    name: 'Призма Затмения',
    tagline: 'Алмазная элита · Сфокусированный луч',
    description:
      'Сфокусированный лазерный излучатель против одиночных целей и боссов: плавный разгон луча до +42%, метка уязвимости +15% и 45% пробивания брони.',
    isExotic: true,
    unlockSource: 'diamond_shop',
    diamondPrice: 220,
    unlockBossId: null,
    unlockLabel: 'Алмазный магазин · 220 Алмазов',
    damageMult: 0.94,
    fireRateMult: 1.64,
    armorPierce: 0.45,
    pierceCount: 1,
    splashRadius: 0,
    splashMult: 0,
    chainEveryNShots: 0,
    rampPerHit: 0.05,
    rampMaxBonus: 0.42,
    continuousBeamRamp: 0.16,
    vulnerabilizeOnHit: 0.15,
    baseCritBonus: 0.1,
    critDamageMult: 2.1,
    projectileColor: '#E879F9',
  },
  {
    id: 'cryo_reaper',
    name: 'Крио-Жнец',
    tagline: 'Алмазная элита · Ледяная шрапнель',
    description:
      'Скорострельный крио-пулемёт: шквал ледяных игл замедляет врагов (+20% урона по замедленным) и при убийстве выпускает 2 осколка ледяной шрапнели.',
    isExotic: true,
    unlockSource: 'diamond_shop',
    diamondPrice: 320,
    unlockBossId: null,
    unlockLabel: 'Алмазный магазин · 320 Алмазов',
    damageMult: 0.77,
    fireRateMult: 1.72,
    armorPierce: 0.35,
    pierceCount: 1,
    splashRadius: 36,
    splashMult: 0.26,
    chainEveryNShots: 0,
    rampPerHit: 0,
    rampMaxBonus: 0,
    gatlingRampPerShot: 0.025,
    gatlingMaxBonus: 0.32,
    cryoSlowDuration: 2.6,
    cryoBonusVsSlowed: 0.2,
    splitOnKillCount: 2,
    baseCritBonus: 0.12,
    critDamageMult: 2.15,
    projectileColor: '#67E8F9',
  },
  {
    id: 'quantum_devastator',
    name: 'Квантовый Опустошитель',
    tagline: 'Алмазная элита · Тяжёлый двойной залп',
    description:
      'Тяжёлый эндгейм-рельсотрон с размеренной перезарядкой: выпускает двойной залп тёмной материи (65% бронебой, пробитие 2) и стягивает врагов мини-сингулярностью.',
    isExotic: true,
    unlockSource: 'diamond_shop',
    diamondPrice: 450,
    unlockBossId: null,
    unlockLabel: 'Алмазный магазин · 450 Алмазов',
    damageMult: 1.62,
    fireRateMult: 0.56,
    armorPierce: 0.65,
    pierceCount: 2,
    splashRadius: 78,
    splashMult: 0.38,
    chainEveryNShots: 4,
    chainTargetsCount: 2,
    chainArcDamageMult: 0.35,
    rampPerHit: 0.04,
    rampMaxBonus: 0.18,
    homingSalvoCount: 2,
    singularityPull: true,
    baseCritBonus: 0.14,
    critDamageMult: 2.2,
    projectileColor: '#C084FC',
  },
];

// ==================== 10 УНИКАЛЬНЫХ СКИНОВ НА ГЛАВНОГО ГЕРОЯ ====================

export const DIAMOND_SKINS: HeroSkinDef[] = [
  {
    id: 'cyber_ghost',
    name: 'Кибер-Призрак',
    tagline: 'Стелс-броня · Цифровой шлейф',
    description:
      'Матово-чёрная стелс-броня с неоново-бирюзовым визором, скошенными наплечниками и цифровым шлейфом при свайпах.',
    unlockLabel: 'Алмазный магазин · 50 Алмазов',
    diamondPrice: 50,
    primaryColor: '#2DD4BF',
    secondaryColor: '#5EEAD4',
    coreColor: '#CCFBF1',
    hullColor: '#090D16',
    trailColor: '#2DD4BF',
    wingStyle: 'stealth',
  },
  {
    id: 'crimson_centurion',
    name: 'Багровый Центурион',
    tagline: 'Штурмовая броня · Огненный след',
    description:
      'Тяжёлый красно-золотой экзокостюм с командным гребнем на шлеме, массивными наплечниками и огненным реактивным следом.',
    unlockLabel: 'Алмазный магазин · 70 Алмазов',
    diamondPrice: 70,
    primaryColor: '#EF4444',
    secondaryColor: '#FBBF24',
    coreColor: '#FEF08A',
    hullColor: '#2A0A10',
    trailColor: '#F97316',
    wingStyle: 'centurion',
  },
  {
    id: 'arctic_wolf',
    name: 'Арктический Волк',
    tagline: 'Зимний экзокостюм · Морозный шлейф',
    description:
      'Бело-стальная полярная броня с хищным ледяным визором, крио-стабилизаторами и морозным голубым шлейфом.',
    unlockLabel: 'Алмазный магазин · 90 Алмазов',
    diamondPrice: 90,
    primaryColor: '#38BDF8',
    secondaryColor: '#E0F2FE',
    coreColor: '#FFFFFF',
    hullColor: '#CBD5E1',
    trailColor: '#7DD3FC',
    wingStyle: 'wolf',
  },
  {
    id: 'golden_praetorian',
    name: 'Золотой Преторианец',
    tagline: 'Имперская гвардия · Золотое сияние',
    description:
      'Элитная бело-золотая броня с королевскими наплечниками, рифлёным шлемом гвардии и золотым сиянием.',
    unlockLabel: 'Алмазный магазин · 110 Алмазов',
    diamondPrice: 110,
    primaryColor: '#FACC15',
    secondaryColor: '#FEF3C7',
    coreColor: '#FFFFFF',
    hullColor: '#E2E8F0',
    trailColor: '#FDE047',
    wingStyle: 'praetorian',
  },
  {
    id: 'toxic_reaper',
    name: 'Токсичный Жнец',
    tagline: 'Хим-защита · Кислотный след',
    description:
      'Тёмно-графитовый костюм с кислотно-зелёными энерготрубками на ранце, маской-респиратором и ядовитым следом.',
    unlockLabel: 'Алмазный магазин · 130 Алмазов',
    diamondPrice: 130,
    primaryColor: '#84CC16',
    secondaryColor: '#BEF264',
    coreColor: '#ECFCCB',
    hullColor: '#111827',
    trailColor: '#4ADE80',
    wingStyle: 'toxic',
  },
  {
    id: 'void_valkyrie',
    name: 'Валькирия Пустоты',
    tagline: 'Обсидиан · Кристаллические крылья',
    description:
      'Обсидианово-фиолетовый костюм с раскрытыми кристаллическими крыльями-стабилизаторами и пурпурной аурой.',
    unlockLabel: 'Алмазный магазин · 160 Алмазов',
    diamondPrice: 160,
    primaryColor: '#A855F7',
    secondaryColor: '#E879F9',
    coreColor: '#FAE8FF',
    hullColor: '#160B29',
    trailColor: '#C084FC',
    wingStyle: 'valkyrie',
  },
  {
    id: 'solar_titan',
    name: 'Солнечный Титан',
    tagline: 'Осадный экзоскелет · Плазменный ранец',
    description:
      'Оранжево-титановая штурмовая броня с двойным плазменным ранцем, тяжёлыми щитками и снопом искр.',
    unlockLabel: 'Алмазный магазин · 190 Алмазов',
    diamondPrice: 190,
    primaryColor: '#F97316',
    secondaryColor: '#FDE047',
    coreColor: '#FFFBEB',
    hullColor: '#271A12',
    trailColor: '#FB923C',
    wingStyle: 'titan',
  },
  {
    id: 'neon_ronin',
    name: 'Неоновый Ронин',
    tagline: 'Киберпанк · Голографический шарф',
    description:
      'Стильный тёмно-синий киберпанк-костюм с малиновыми лезвиями-наплечниками и развевающимся голографическим шарфом-шлейфом.',
    unlockLabel: 'Алмазный магазин · 220 Алмазов',
    diamondPrice: 220,
    primaryColor: '#EC4899',
    secondaryColor: '#38BDF8',
    coreColor: '#FCE7F3',
    hullColor: '#0F172A',
    trailColor: '#F472B6',
    wingStyle: 'ronin',
  },
  {
    id: 'singularity_suit',
    name: 'Сингулярность',
    tagline: 'Грави-броня · Тёмное ядро и кольца',
    description:
      'Футуристический звёздный экзокостюм с парящим тёмным ядром на спине и вращающимися гравитационными кольцами.',
    unlockLabel: 'Алмазный магазин · 260 Алмазов',
    diamondPrice: 260,
    primaryColor: '#818CF8',
    secondaryColor: '#C084FC',
    coreColor: '#090614',
    hullColor: '#0B0B1E',
    trailColor: '#818CF8',
    wingStyle: 'singularity',
  },
  {
    id: 'chrono_warden',
    name: 'Хроно-Страж',
    tagline: 'Легендарный · Энергокольцо времени',
    description:
      'Самый редкий платиново-бирюзовый экзокостюм с парящим хроно-кольцом за спиной и темпоральным следом при каждом свайпе.',
    unlockLabel: 'Алмазный магазин · 300 Алмазов',
    diamondPrice: 300,
    primaryColor: '#22D3EE',
    secondaryColor: '#FDE047',
    coreColor: '#FFFFFF',
    hullColor: '#E2E8F0',
    trailColor: '#22D3EE',
    wingStyle: 'chrono',
  },
];
