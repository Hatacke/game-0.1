import {
  CombatBoosterId,
  GarrisonBranch,
  GarrisonUpgradesState,
  TechProtocolId,
  TechProtocolsState,
} from '../types/game';

// ==================== 1. КОНВЕРТЕР ИЗБЫТКОВ (ВКЛАДКА «СИНТЕЗ») ====================

export type SurplusRecipeId =
  | 'alloy_to_plasma'
  | 'plasma_to_nanites'
  | 'tech_to_plasma'
  | 'tech_to_swarm_cores'
  | 'complex_to_swarm_cores'
  | 'nanites_to_plasma'
  | 'nanites_to_crystals'
  | 'nanites_to_swarm_cores';

export interface SurplusRecipeDef {
  id: SurplusRecipeId;
  title: string;
  costAlloy: number;
  costPlasma: number;
  costTechData: number;
  costNanites: number;
  rewardKind: 'plasma' | 'nanites' | 'swarmCores' | 'crystals';
  rewardAmount: number;
  rewardLabel: string;
  accent: string;
}

export const SURPLUS_RECIPES: readonly SurplusRecipeDef[] = [
  {
    id: 'alloy_to_plasma',
    title: 'Синтез квантовой плазмы',
    costAlloy: 1200,
    costPlasma: 0,
    costTechData: 0,
    costNanites: 0,
    rewardKind: 'plasma',
    rewardAmount: 250,
    rewardLabel: '250 Квантовой плазмы',
    accent: '#38BDF8',
  },
  {
    id: 'plasma_to_nanites',
    title: 'Сборка нанитов',
    costAlloy: 0,
    costPlasma: 600,
    costTechData: 0,
    costNanites: 0,
    rewardKind: 'nanites',
    rewardAmount: 200,
    rewardLabel: '200 Нанитов',
    accent: '#34D399',
  },
  {
    id: 'tech_to_plasma',
    title: 'Энергоконверсия данных',
    costAlloy: 0,
    costPlasma: 0,
    costTechData: 500,
    costNanites: 0,
    rewardKind: 'plasma',
    rewardAmount: 350,
    rewardLabel: '350 Квантовой плазмы',
    accent: '#60A5FA',
  },
  {
    id: 'tech_to_swarm_cores',
    title: 'Реконструкция Ядер Роя',
    costAlloy: 0,
    costPlasma: 0,
    costTechData: 800,
    costNanites: 0,
    rewardKind: 'swarmCores',
    rewardAmount: 5,
    rewardLabel: '5 Ядер Роя',
    accent: '#FACC15',
  },
  {
    id: 'complex_to_swarm_cores',
    title: 'Комплексный синтез Ядер Роя',
    costAlloy: 1500,
    costPlasma: 400,
    costTechData: 400,
    costNanites: 0,
    rewardKind: 'swarmCores',
    rewardAmount: 10,
    rewardLabel: '10 Ядер Роя',
    accent: '#F43F5E',
  },
  {
    id: 'nanites_to_plasma',
    title: 'Деконструкция нанитов в плазму',
    costAlloy: 0,
    costPlasma: 0,
    costTechData: 0,
    costNanites: 400,
    rewardKind: 'plasma',
    rewardAmount: 250,
    rewardLabel: '250 Квантовой плазмы',
    accent: '#10B981',
  },
  {
    id: 'nanites_to_crystals',
    title: 'Кристаллизация нанитов',
    costAlloy: 0,
    costPlasma: 0,
    costTechData: 0,
    costNanites: 500,
    rewardKind: 'crystals',
    rewardAmount: 60,
    rewardLabel: '60 Кристаллов',
    accent: '#22D3EE',
  },
  {
    id: 'nanites_to_swarm_cores',
    title: 'Биосинтез Ядер Роя',
    costAlloy: 0,
    costPlasma: 0,
    costTechData: 0,
    costNanites: 750,
    rewardKind: 'swarmCores',
    rewardAmount: 5,
    rewardLabel: '5 Ядер Роя',
    accent: '#34D399',
  },
];

// ==================== 2. ТЕХНОЛОГИЧЕСКИЕ И НАНО-ПРОТОКОЛЫ ====================

export type TechProtocolCurrency = 'techData' | 'nanites';

export interface TechProtocolDef {
  id: TechProtocolId;
  title: string;
  description: string;
  maxLevel: number;
  currency: TechProtocolCurrency;
  baseCost: number;
  baseTechDataCost: number;
  costGrowth: number; // +35% за уровень
  accent: string;
  formatEffect: (level: number) => string;
}

export const DEFAULT_TECH_PROTOCOLS: TechProtocolsState = {
  build_optimization: 0,
  drone_logistics: 0,
  skill_sync: 0,
  crit_calibration: 0,
  bastion_nano_regen: 0,
  perimeter_self_repair: 0,
  hero_nano_revive: 0,
  consumable_trap_amp: 0,
};

export const TECH_PROTOCOLS: readonly TechProtocolDef[] = [
  {
    id: 'build_optimization',
    title: 'Оптимизация стройки',
    description: 'Сокращает время строительства и улучшения всех зданий на -2% за уровень (до -20%).',
    maxLevel: 10,
    currency: 'techData',
    baseCost: 250,
    baseTechDataCost: 250,
    costGrowth: 1.35,
    accent: '#38BDF8',
    formatEffect: (lv) => `-${lv * 2}% времени стройки`,
  },
  {
    id: 'drone_logistics',
    title: 'Логистика дронов',
    description:
      'Ускоряет все экспедиции на -2% времени за уровень (до -20%) и даёт +3% к добыче ресурсов в обычных экспедициях (до +30%).',
    maxLevel: 10,
    currency: 'techData',
    baseCost: 250,
    baseTechDataCost: 250,
    costGrowth: 1.35,
    accent: '#60A5FA',
    formatEffect: (lv) => `-${lv * 2}% времени · +${lv * 3}% добычи`,
  },
  {
    id: 'skill_sync',
    title: 'Синхронизация навыков',
    description:
      'Ускоряет перезарядку активных навыков Героев в Кампании и «Обороне Цитадели» на -1.5% за уровень (до -15%).',
    maxLevel: 10,
    currency: 'techData',
    baseCost: 250,
    baseTechDataCost: 250,
    costGrowth: 1.35,
    accent: '#A78BFA',
    formatEffect: (lv) => `-${Number((lv * 1.5).toFixed(1))}% КД навыков`,
  },
  {
    id: 'crit_calibration',
    title: 'Критическая калибровка',
    description:
      'Даёт +1% к шансу критического удара (×1.75 урона) для Главного Героя и всех турелей базы (до +15%).',
    maxLevel: 15,
    currency: 'techData',
    baseCost: 250,
    baseTechDataCost: 250,
    costGrowth: 1.35,
    accent: '#F59E0B',
    formatEffect: (lv) => `+${lv}% шанс крита (×1.75)`,
  },
  // --- Нано-протоколы выживаемости (строго за Наниты) ---
  {
    id: 'bastion_nano_regen',
    title: 'Нано-регенерация Бастиона',
    description:
      'Восстанавливает +0.5% от макс. HP Бастиона каждые 5 сек. в Кампании, Глубоком Рейде и Бездне (до +5% за 5 сек.).',
    maxLevel: 10,
    currency: 'nanites',
    baseCost: 200,
    baseTechDataCost: 0,
    costGrowth: 1.35,
    accent: '#10B981',
    formatEffect: (lv) => `+${Number((lv * 0.5).toFixed(1))}% макс. HP / 5 сек.`,
  },
  {
    id: 'perimeter_self_repair',
    title: 'Самовосстановление периметра',
    description:
      'Усиливает пассивный ремонт всех стен и турелей в «Обороне Цитадели» на +0.8% HP каждые 5 сек. за уровень (до +8%).',
    maxLevel: 10,
    currency: 'nanites',
    baseCost: 200,
    baseTechDataCost: 0,
    costGrowth: 1.35,
    accent: '#34D399',
    formatEffect: (lv) => `+${Number((lv * 0.8).toFixed(1))}% HP стен и турелей / 5 сек.`,
  },
  {
    id: 'hero_nano_revive',
    title: 'Нано-реанимация Героев',
    description:
      'Сокращает время восстановления павших Героев в «Обороне Цитадели» на -3% (до -30%) и даёт +2% к их макс. HP за уровень (до +20%).',
    maxLevel: 10,
    currency: 'nanites',
    baseCost: 200,
    baseTechDataCost: 0,
    costGrowth: 1.35,
    accent: '#10B981',
    formatEffect: (lv) => `-${lv * 3}% возрождение · +${lv * 2}% HP Героев`,
  },
  {
    id: 'consumable_trap_amp',
    title: 'Усиление расходников и ловушек',
    description:
      'Повышает эффективность боевых расходников из Цеха и урон всех мин/ловушек базы на +5% за уровень (до +50%).',
    maxLevel: 10,
    currency: 'nanites',
    baseCost: 200,
    baseTechDataCost: 0,
    costGrowth: 1.35,
    accent: '#059669',
    formatEffect: (lv) => `+${lv * 5}% эффект расходников и мин`,
  },
];

export function getTechProtocolDef(id: TechProtocolId): TechProtocolDef {
  return TECH_PROTOCOLS.find((p) => p.id === id) || TECH_PROTOCOLS[0];
}

export function getTechProtocolUpgradeCost(id: TechProtocolId, currentLevel: number): number {
  const def = getTechProtocolDef(id);
  const lv = Math.max(0, Math.min(def.maxLevel, Math.floor(currentLevel)));
  return Math.round(def.baseCost * Math.pow(def.costGrowth, lv));
}

export function getTechProtocolBonuses(protocols?: Partial<TechProtocolsState>): {
  levels: TechProtocolsState;
  buildTimeMult: number; // 1.0 -> 0.80 (-2%/lv)
  expeditionTimeMult: number; // 1.0 -> 0.80 (-2%/lv)
  expeditionYieldMult: number; // 1.0 -> 1.30 (+3%/lv, normal expeditions only)
  skillCooldownMult: number; // 1.0 -> 0.85 (-1.5%/lv)
  critChance: number; // 0.00 -> 0.15 (+1%/lv, x1.75 dmg)
  critDamageMult: number; // 1.75
  bastionRegenPctPer5s: number; // 0.00 -> 0.05 (+0.5%/lv per 5s)
  perimeterRepairPctPer5s: number; // 0.00 -> 0.08 (+0.8%/lv per 5s)
  heroReviveTimeMult: number; // 1.0 -> 0.70 (-3%/lv)
  heroMaxHpMult: number; // 1.0 -> 1.20 (+2%/lv)
  consumableAndTrapMult: number; // 1.0 -> 1.50 (+5%/lv)
} {
  const clamp = (id: TechProtocolId) => {
    const def = getTechProtocolDef(id);
    const raw = protocols?.[id];
    if (typeof raw !== 'number' || !Number.isFinite(raw)) return 0;
    return Math.max(0, Math.min(def.maxLevel, Math.floor(raw)));
  };
  const levels: TechProtocolsState = {
    build_optimization: clamp('build_optimization'),
    drone_logistics: clamp('drone_logistics'),
    skill_sync: clamp('skill_sync'),
    crit_calibration: clamp('crit_calibration'),
    bastion_nano_regen: clamp('bastion_nano_regen'),
    perimeter_self_repair: clamp('perimeter_self_repair'),
    hero_nano_revive: clamp('hero_nano_revive'),
    consumable_trap_amp: clamp('consumable_trap_amp'),
  };
  return {
    levels,
    buildTimeMult: Math.max(0.8, 1 - levels.build_optimization * 0.02),
    expeditionTimeMult: Math.max(0.8, 1 - levels.drone_logistics * 0.02),
    expeditionYieldMult: 1 + levels.drone_logistics * 0.03,
    skillCooldownMult: Math.max(0.85, 1 - levels.skill_sync * 0.015),
    critChance: levels.crit_calibration * 0.01,
    critDamageMult: 1.75,
    bastionRegenPctPer5s: levels.bastion_nano_regen * 0.005,
    perimeterRepairPctPer5s: levels.perimeter_self_repair * 0.008,
    heroReviveTimeMult: Math.max(0.7, 1 - levels.hero_nano_revive * 0.03),
    heroMaxHpMult: 1 + levels.hero_nano_revive * 0.02,
    consumableAndTrapMult: 1 + levels.consumable_trap_amp * 0.05,
  };
}

// ==================== 3. БОЕВЫЕ БУСТЕРЫ НА 1 БОЙ ====================

export interface CombatBoosterDef {
  id: CombatBoosterId;
  name: string;
  shortLabel: string;
  description: string;
  costAlloy: number;
  costPlasma: number;
  costTechData: number;
  costNanites: number;
  accent: string;
}

export const COMBAT_BOOSTERS: readonly CombatBoosterDef[] = [
  {
    id: 'ammo',
    name: 'Усиленные боеприпасы',
    shortLabel: '+15% урон',
    description: '+15% к урону Героя (и всех турелей в Обороне Цитадели) на 1 бой.',
    costAlloy: 0,
    costPlasma: 300,
    costTechData: 0,
    costNanites: 0,
    accent: '#F97316',
  },
  {
    id: 'armor',
    name: 'Титановая обшивка',
    shortLabel: '+25% прочность',
    description: '+25% к макс. прочности Бастиона (или Штаба в Обороне Цитадели) на 1 бой.',
    costAlloy: 600,
    costPlasma: 0,
    costTechData: 0,
    costNanites: 0,
    accent: '#38BDF8',
  },
  {
    id: 'beacon',
    name: 'Орбитальный маяк',
    shortLabel: '-20% КД / +1 удар',
    description: '+1 заряд поддержки и -20% к перезарядке навыков на 1 бой.',
    costAlloy: 500,
    costPlasma: 250,
    costTechData: 0,
    costNanites: 0,
    accent: '#E879F9',
  },
  {
    id: 'weakpoint',
    name: 'Анализ уязвимостей',
    shortLabel: '+20% урон по Боссам и элите',
    description: '+20% к урону по Боссам и элитным врагам на 1 бой.',
    costAlloy: 0,
    costPlasma: 0,
    costTechData: 350,
    costNanites: 0,
    accent: '#F43F5E',
  },
  {
    id: 'loot_scanner',
    name: 'Сканер трофеев',
    shortLabel: '+35% ресурсов за бой',
    description:
      '+35% к получаемым ресурсам (Сплав, Плазма, Наниты, Ядра Роя) за этот забег/уровень (на Алмазы не влияет).',
    costAlloy: 0,
    costPlasma: 0,
    costTechData: 400,
    costNanites: 0,
    accent: '#A78BFA',
  },
  {
    id: 'phoenix',
    name: 'Протокол «Феникс»',
    shortLabel: 'Спасение при <25% HP',
    description:
      'Срабатывает автоматически 1 раз за бой: при падении прочности Бастиона (или Штаба в Обороне Цитадели) ниже 25% мгновенно восстанавливает 35% макс. HP и даёт защитный щит на 3 сек.',
    costAlloy: 0,
    costPlasma: 0,
    costTechData: 0,
    costNanites: 250,
    accent: '#10B981',
  },
  {
    id: 'nano_field',
    name: 'Нано-усиление ловушек / поля',
    shortLabel: '2 заряда мин · +15% вампиризм',
    description:
      'В Обороне Цитадели: все мины и ловушки получают 2-й заряд и +30% урона. В Кампании, Рейде и Бездне: +15% к восстановлению щита/HP Бастиона за убийство элиты или разрушение объектов поля.',
    costAlloy: 0,
    costPlasma: 0,
    costTechData: 0,
    costNanites: 200,
    accent: '#34D399',
  },
];

export function getCombatBoostersTotalCost(selected: CombatBoosterId[]): {
  alloy: number;
  plasma: number;
  techData: number;
  nanites: number;
} {
  let alloy = 0;
  let plasma = 0;
  let techData = 0;
  let nanites = 0;
  const uniq = new Set(selected);
  for (const def of COMBAT_BOOSTERS) {
    if (uniq.has(def.id)) {
      alloy += def.costAlloy;
      plasma += def.costPlasma;
      techData += def.costTechData;
      nanites += def.costNanites;
    }
  }
  return { alloy, plasma, techData, nanites };
}

// ==================== 4. ЧАСТИЧНЫЙ РАЗГОН ДРОНОВ ЗА ПЛАЗМУ ====================

export const PLASMA_DRONE_BOOST_COST = 500;
export const PLASMA_DRONE_BOOST_REDUCE_SEC = 15 * 60; // -15 минут
export const PLASMA_DRONE_BOOST_MAX_USES = 2;

// ==================== 5. УРОВЕНЬ ГАРНИЗОНА (ДО 50 УР. КАЖДАЯ ВЕТКА) ====================

export const GARRISON_MAX_LEVEL = 50;

export const DEFAULT_GARRISON_STATE: GarrisonUpgradesState = {
  firepowerLevel: 0,
  armorLevel: 0,
  tacticalAiLevel: 0,
  nanoArmorLevel: 0,
};

/**
 * Цена инвестиции в Гарнизон:
 * - firepower / armor: Ур. 1 = 1000 Сплава + 300 Плазмы (+25% за уровень)
 * - tactical_ai: Ур. 1 = 400 Техноданных + 100 Нанитов (+25% за уровень)
 * - nano_armor: Ур. 1 = 300 Нанитов + 500 Сплава (+25% за уровень)
 */
export function getGarrisonUpgradeCost(
  currentLevel: number,
  branch: GarrisonBranch = 'firepower'
): {
  alloy: number;
  plasma: number;
  techData: number;
  nanites: number;
} {
  const lv = Math.max(0, Math.min(GARRISON_MAX_LEVEL, Math.floor(currentLevel)));
  const mult = Math.pow(1.25, lv);
  if (branch === 'tactical_ai') {
    return {
      alloy: 0,
      plasma: 0,
      techData: Math.round(400 * mult),
      nanites: Math.round(100 * mult),
    };
  }
  if (branch === 'nano_armor') {
    return {
      alloy: Math.round(500 * mult),
      plasma: 0,
      techData: 0,
      nanites: Math.round(300 * mult),
    };
  }
  return {
    alloy: Math.round(1000 * mult),
    plasma: Math.round(300 * mult),
    techData: 0,
    nanites: 0,
  };
}

export function getGarrisonBonuses(garrison?: GarrisonUpgradesState): {
  firepowerLevel: number;
  armorLevel: number;
  tacticalAiLevel: number;
  nanoArmorLevel: number;
  defenseDamageMult: number; // +1%/ур. к урону турелей и Героев в Обороне
  campaignDamageMult: number; // +0.5%/ур. к урону Главного Героя в Кампании
  fortificationHpMult: number; // +1.5%/ур. к прочности зданий, стен и Бастиона
  defenseAttackSpeedMult: number; // +1%/ур. к скорости атаки турелей и Героев в Обороне
  campaignFireRateMult: number; // +0.5%/ур. к скорострельности в Кампании
  defenseHeroHpMult: number; // +1.5%/ур. к макс. HP Героев в Обороне
  damageReduction: number; // -0.5%/ур. входящего урона Бастиону и Штабу (кап 35%)
  defenseDamagePct: number;
  campaignDamagePct: number;
  fortificationHpPct: number;
  defenseAttackSpeedPct: number;
  campaignFireRatePct: number;
  defenseHeroHpPct: number;
  damageReductionPct: number;
} {
  const firepowerLevel = Math.max(
    0,
    Math.min(GARRISON_MAX_LEVEL, Math.floor(garrison?.firepowerLevel || 0))
  );
  const armorLevel = Math.max(
    0,
    Math.min(GARRISON_MAX_LEVEL, Math.floor(garrison?.armorLevel || 0))
  );
  const tacticalAiLevel = Math.max(
    0,
    Math.min(GARRISON_MAX_LEVEL, Math.floor(garrison?.tacticalAiLevel || 0))
  );
  const nanoArmorLevel = Math.max(
    0,
    Math.min(GARRISON_MAX_LEVEL, Math.floor(garrison?.nanoArmorLevel || 0))
  );
  const defenseDamagePct = firepowerLevel * 1;
  const campaignDamagePct = Number((firepowerLevel * 0.5).toFixed(1));
  const fortificationHpPct = Number((armorLevel * 1.5).toFixed(1));
  const defenseAttackSpeedPct = tacticalAiLevel * 1;
  const campaignFireRatePct = Number((tacticalAiLevel * 0.5).toFixed(1));
  const defenseHeroHpPct = Number((nanoArmorLevel * 1.5).toFixed(1));
  const damageReduction = Math.min(0.35, nanoArmorLevel * 0.005);
  const damageReductionPct = Number((damageReduction * 100).toFixed(1));
  return {
    firepowerLevel,
    armorLevel,
    tacticalAiLevel,
    nanoArmorLevel,
    defenseDamageMult: 1 + firepowerLevel * 0.01,
    campaignDamageMult: 1 + firepowerLevel * 0.005,
    fortificationHpMult: 1 + armorLevel * 0.015,
    defenseAttackSpeedMult: 1 + tacticalAiLevel * 0.01,
    campaignFireRateMult: 1 + tacticalAiLevel * 0.005,
    defenseHeroHpMult: 1 + nanoArmorLevel * 0.015,
    damageReduction,
    defenseDamagePct,
    campaignDamagePct,
    fortificationHpPct,
    defenseAttackSpeedPct,
    campaignFireRatePct,
    defenseHeroHpPct,
    damageReductionPct,
  };
}

export function getGarrisonBranchMeta(branch: GarrisonBranch): {
  title: string;
  perLevelLabel: string;
  accent: string;
} {
  if (branch === 'firepower') {
    return {
      title: 'Огневая мощь гарнизона',
      perLevelLabel: '+1% урона в Обороне · +0.5% урона Героя в Кампании',
      accent: '#F97316',
    };
  }
  if (branch === 'tactical_ai') {
    return {
      title: 'Тактический ИИ гарнизона',
      perLevelLabel: '+1% скорости атаки турелей и Героев в Обороне · +0.5% скорострельности в Кампании',
      accent: '#A78BFA',
    };
  }
  if (branch === 'nano_armor') {
    return {
      title: 'Нано-броня и живучесть',
      perLevelLabel: '+1.5% HP Героев в Обороне · -0.5% входящего урона Бастиону и Штабу (кап 35%)',
      accent: '#10B981',
    };
  }
  return {
    title: 'Броня укреплений',
    perLevelLabel: '+1.5% прочности зданий, стен и «Бастиона»',
    accent: '#38BDF8',
  };
}
