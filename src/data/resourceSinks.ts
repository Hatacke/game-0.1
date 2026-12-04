import { CombatBoosterId, GarrisonBranch, GarrisonUpgradesState } from '../types/game';

// ==================== 1. КОНВЕРТЕР ИЗБЫТКОВ (ВКЛАДКА «СИНТЕЗ») ====================

export type SurplusRecipeId =
  | 'alloy_to_plasma'
  | 'plasma_to_nanites'
  | 'to_tech_data'
  | 'to_swarm_cores';

export interface SurplusRecipeDef {
  id: SurplusRecipeId;
  title: string;
  costAlloy: number;
  costPlasma: number;
  rewardKind: 'plasma' | 'nanites' | 'techData' | 'swarmCores';
  rewardAmount: number;
  rewardLabel: string;
  accent: string;
}

export const SURPLUS_RECIPES: readonly SurplusRecipeDef[] = [
  {
    id: 'alloy_to_plasma',
    title: 'Синтез квантовой плазмы',
    costAlloy: 1000,
    costPlasma: 0,
    rewardKind: 'plasma',
    rewardAmount: 150,
    rewardLabel: '150 Квантовой плазмы',
    accent: '#38BDF8',
  },
  {
    id: 'plasma_to_nanites',
    title: 'Сборка нанитов',
    costAlloy: 0,
    costPlasma: 500,
    rewardKind: 'nanites',
    rewardAmount: 100,
    rewardLabel: '100 Нанитов',
    accent: '#34D399',
  },
  {
    id: 'to_tech_data',
    title: 'Дешифровка техноданных',
    costAlloy: 2000,
    costPlasma: 500,
    rewardKind: 'techData',
    rewardAmount: 50,
    rewardLabel: '50 Техноданных',
    accent: '#A78BFA',
  },
  {
    id: 'to_swarm_cores',
    title: 'Конденсация Ядер Роя',
    costAlloy: 2500,
    costPlasma: 800,
    rewardKind: 'swarmCores',
    rewardAmount: 5,
    rewardLabel: '5 Ядер Роя',
    accent: '#FACC15',
  },
];

// ==================== 2. БОЕВЫЕ БУСТЕРЫ НА 1 БОЙ ====================

export interface CombatBoosterDef {
  id: CombatBoosterId;
  name: string;
  shortLabel: string;
  description: string;
  costAlloy: number;
  costPlasma: number;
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
    accent: '#F97316',
  },
  {
    id: 'armor',
    name: 'Титановая обшивка',
    shortLabel: '+25% прочность',
    description: '+25% к макс. прочности Бастиона (или Штаба в Обороне Цитадели) на 1 бой.',
    costAlloy: 600,
    costPlasma: 0,
    accent: '#38BDF8',
  },
  {
    id: 'beacon',
    name: 'Орбитальный маяк',
    shortLabel: '-20% КД / +1 удар',
    description: '+1 заряд поддержки и -20% к перезарядке навыков на 1 бой.',
    costAlloy: 500,
    costPlasma: 250,
    accent: '#E879F9',
  },
];

export function getCombatBoostersTotalCost(selected: CombatBoosterId[]): {
  alloy: number;
  plasma: number;
} {
  let alloy = 0;
  let plasma = 0;
  const uniq = new Set(selected);
  for (const def of COMBAT_BOOSTERS) {
    if (uniq.has(def.id)) {
      alloy += def.costAlloy;
      plasma += def.costPlasma;
    }
  }
  return { alloy, plasma };
}

// ==================== 3. ЧАСТИЧНЫЙ РАЗГОН ДРОНОВ ЗА ПЛАЗМУ ====================

export const PLASMA_DRONE_BOOST_COST = 500;
export const PLASMA_DRONE_BOOST_REDUCE_SEC = 15 * 60; // -15 минут
export const PLASMA_DRONE_BOOST_MAX_USES = 2;

// ==================== 4. УРОВЕНЬ ГАРНИЗОНА (ДО 50 УР. КАЖДАЯ ВЕТКА) ====================

export const GARRISON_MAX_LEVEL = 50;

export const DEFAULT_GARRISON_STATE: GarrisonUpgradesState = {
  firepowerLevel: 0,
  armorLevel: 0,
};

/**
 * Цена инвестиции в Гарнизон:
 * - Ур. 1: 1000 Сплава + 300 Плазмы
 * - Каждый следующий уровень: +25% к цене
 */
export function getGarrisonUpgradeCost(currentLevel: number): {
  alloy: number;
  plasma: number;
} {
  const lv = Math.max(0, Math.min(GARRISON_MAX_LEVEL, Math.floor(currentLevel)));
  const mult = Math.pow(1.25, lv);
  return {
    alloy: Math.round(1000 * mult),
    plasma: Math.round(300 * mult),
  };
}

export function getGarrisonBonuses(garrison?: GarrisonUpgradesState): {
  firepowerLevel: number;
  armorLevel: number;
  defenseDamageMult: number; // +1%/ур. к урону турелей и Героев в Обороне
  campaignDamageMult: number; // +0.5%/ур. к урону Главного Героя в Кампании
  fortificationHpMult: number; // +1.5%/ур. к прочности зданий, стен и Бастиона
  defenseDamagePct: number;
  campaignDamagePct: number;
  fortificationHpPct: number;
} {
  const firepowerLevel = Math.max(
    0,
    Math.min(GARRISON_MAX_LEVEL, Math.floor(garrison?.firepowerLevel || 0))
  );
  const armorLevel = Math.max(
    0,
    Math.min(GARRISON_MAX_LEVEL, Math.floor(garrison?.armorLevel || 0))
  );
  const defenseDamagePct = firepowerLevel * 1;
  const campaignDamagePct = Number((firepowerLevel * 0.5).toFixed(1));
  const fortificationHpPct = Number((armorLevel * 1.5).toFixed(1));
  return {
    firepowerLevel,
    armorLevel,
    defenseDamageMult: 1 + firepowerLevel * 0.01,
    campaignDamageMult: 1 + firepowerLevel * 0.005,
    fortificationHpMult: 1 + armorLevel * 0.015,
    defenseDamagePct,
    campaignDamagePct,
    fortificationHpPct,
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
  return {
    title: 'Броня укреплений',
    perLevelLabel: '+1.5% прочности зданий, стен и «Бастиона»',
    accent: '#38BDF8',
  };
}
