import {
  createDefaultGridItems,
  getGridStructureById,
  getGridUpgradeCost,
} from './baseGridConfig';
import { isSiegeBossLevel } from './siegeBosses';
import {
  BaseState,
  BuildingDef,
  BuildingId,
  ConsumableId,
  EnemyType,
  MissionConfig,
  PlayerProgress,
  WaveConfig,
} from '../types/game';

export const BUILDINGS: BuildingDef[] = [
  {
    id: 'command_center',
    name: 'Командный Центр',
    shortName: 'Штаб',
    role: 'Ядро управления Цитаделью',
    description:
      'Определяет максимальный уровень всех остальных сооружений и укрепляет корпус «Бастиона» в каждом бою.',
    bonusPerLevelLabel: '+5% ОЗ Бастиона · +10 МВт · лимит зданий',
    accent: '#2DD4BF',
    maxLevel: 15,
    baseAlloyCost: 55,
    alloyCostStep: 45,
    baseCrystalCost: 0,
    crystalCostStep: 0,
    energyPerLevel: -10,
    padCoords: { x: 180, y: 146 },
  },
  {
    id: 'alloy_factory',
    name: 'Завод Сплавов',
    shortName: 'Завод',
    role: 'Пассивная добыча Сплава',
    description:
      'Непрерывно переплавляет обломки Роя в Сплав (включая время офлайн). Уровень повышает скорость добычи и ёмкость склада.',
    bonusPerLevelLabel: '+5 Сплава/ч · запас 4–24ч',
    accent: '#F59E0B',
    maxLevel: 15,
    baseAlloyCost: 18,
    alloyCostStep: 14,
    baseCrystalCost: 10,
    crystalCostStep: 10,
    energyPerLevel: 1,
    padCoords: { x: 74, y: 84 },
  },
  {
    id: 'energy_reactor',
    name: 'Энергореактор',
    shortName: 'Реактор',
    role: 'Питание базы и Овердрайв',
    description:
      'Снабжает энергией все сооружения Цитадели и ускоряет накопление Овердрайва ядра в бою.',
    bonusPerLevelLabel: '+25 Энергии · +3% заряд Овердрайва',
    accent: '#2DD4BF',
    maxLevel: 15,
    baseAlloyCost: 20,
    alloyCostStep: 15,
    baseCrystalCost: 12,
    crystalCostStep: 10,
    energyPerLevel: -25,
    padCoords: { x: 286, y: 84 },
  },
  {
    id: 'synthesis_lab',
    name: 'Лаборатория Синтеза',
    shortName: 'Лаборатория',
    role: 'Открытие 35 новых навыков',
    description:
      'Расшифровывает Техноданные и открывает тиры технологий (Тир 1–6) для синтеза способностей.',
    bonusPerLevelLabel: 'Новые тиры навыков (1–6)',
    accent: '#A78BFA',
    maxLevel: 15,
    baseAlloyCost: 22,
    alloyCostStep: 18,
    baseCrystalCost: 15,
    crystalCostStep: 12,
    energyPerLevel: 2,
    padCoords: { x: 180, y: 44 },
  },
  {
    id: 'turret_perimeter',
    name: 'Турельный Периметр',
    shortName: 'Турели',
    role: 'Автоматическая огневая поддержка',
    description:
      'Размещает физические фланговые турели в режиме «Оборона Базы». Рост уровня добавляет стволы и урон.',
    bonusPerLevelLabel: 'До 4 турелей · +8 урона/ур.',
    accent: '#FB7185',
    maxLevel: 15,
    baseAlloyCost: 22,
    alloyCostStep: 16,
    baseCrystalCost: 12,
    crystalCostStep: 11,
    energyPerLevel: 2,
    padCoords: { x: 64, y: 180 },
  },
  {
    id: 'dome_generator',
    name: 'Генератор Купола',
    shortName: 'Купол',
    role: 'Энергостены и щиты Бастиона',
    description:
      'Укрепляет энергостены в «Обороне Базы», даёт стартовый щит и усиливает кнопку «Барьер» в кампании.',
    bonusPerLevelLabel: '+8% мощь Барьера · +25 ОЗ стен',
    accent: '#22D3EE',
    maxLevel: 15,
    baseAlloyCost: 24,
    alloyCostStep: 16,
    baseCrystalCost: 14,
    crystalCostStep: 11,
    energyPerLevel: 2,
    padCoords: { x: 296, y: 180 },
  },
  {
    id: 'weapon_forge',
    name: 'Оружейная Кузница',
    shortName: 'Кузница',
    role: 'Чертежи орудий (Ур. 1–10) и крит-калибровка',
    description:
      'Уровни 1–10 автоматически открывают новое оружие в Арсенале, а уровни 11–15 продолжают усиливать крит-калибровку Героя.',
    bonusPerLevelLabel: '+2% крит-шанса · 1 пушка (Ур. 1–10)',
    accent: '#FB923C',
    maxLevel: 15,
    baseAlloyCost: 50,
    alloyCostStep: 35,
    baseCrystalCost: 0,
    crystalCostStep: 0,
    energyPerLevel: 2,
    padCoords: { x: 94, y: 248 },
  },
  {
    id: 'radar_array',
    name: 'Радарный Массив',
    shortName: 'Радар',
    role: 'Поиск объектов и Техноданных',
    description:
      'Увеличивает шанс появления редких тактических объектов на линиях и бонус Техноданных за Оборону Базы.',
    bonusPerLevelLabel: '+4% редких объектов · +10% Техноданных',
    accent: '#14B8A6',
    maxLevel: 15,
    baseAlloyCost: 20,
    alloyCostStep: 15,
    baseCrystalCost: 12,
    crystalCostStep: 10,
    energyPerLevel: 1,
    padCoords: { x: 266, y: 248 },
  },
];

export const DEFAULT_BASE_BUILDINGS: Record<BuildingId, number> = {
  command_center: 1,
  alloy_factory: 1,
  energy_reactor: 0,
  synthesis_lab: 0,
  turret_perimeter: 0,
  dome_generator: 0,
  weapon_forge: 0,
  radar_array: 0,
};

export const DEFAULT_CONSUMABLES: Record<ConsumableId, number> = {
  nano_repair: 1,
  emp_strike: 1,
  plasma_overcharge: 0,
  citadel_shield: 0,
};

export function createDefaultBaseState(now = Date.now()): BaseState {
  const buildings = { ...DEFAULT_BASE_BUILDINGS };
  return {
    buildings,
    lastAlloyCollectAt: now,
    lastPlasmaCollectAt: now,
    lastNanitesCollectAt: now,
    siegeLevel: 1,
    gridItems: createDefaultGridItems(buildings),
    expeditions: [],
    consumables: { ...DEFAULT_CONSUMABLES },
    expansionStage: 0,
    onboardingClaimed: [],
    migratedTo16: true,
    migratedTo24: true,
    migratedTo30: true,
    migratedTurrets2x2: true,
  };
}

export function getBuildingById(id: BuildingId): BuildingDef {
  return BUILDINGS.find((b) => b.id === id) || BUILDINGS[0];
}

export function getBuildingUpgradeCost(
  def: BuildingDef,
  currentLevel: number
): {
  alloy: number;
  crystals: number;
  plasma: number;
  nanites: number;
  techData: number;
  swarmCores: number;
} {
  if (def.id === 'command_center' || def.id === 'weapon_forge') {
    const gridDef = getGridStructureById(def.id);
    return getGridUpgradeCost(gridDef, currentLevel);
  }
  return {
    alloy: Math.round((def.baseAlloyCost + currentLevel * def.alloyCostStep) * 1.25),
    crystals: def.baseCrystalCost + currentLevel * def.crystalCostStep,
    plasma: 0,
    nanites: 0,
    techData: 0,
    swarmCores: 0,
  };
}

export function getMaxEnergy(buildings: Record<BuildingId, number>): number {
  const ccLv = buildings.command_center || 1;
  const reactorLv = buildings.energy_reactor || 0;
  return 16 + ccLv * 10 + reactorLv * 25;
}

export function getUsedEnergy(buildings: Record<BuildingId, number>): number {
  let used = 0;
  for (const def of BUILDINGS) {
    if (def.energyPerLevel > 0) {
      used += (buildings[def.id] || 0) * def.energyPerLevel;
    }
  }
  return used;
}

export function getLabTierUnlocked(labLevel: number): 1 | 2 | 3 | 4 | 5 {
  if (labLevel <= 0) return 1;
  return Math.min(5, Math.ceil(labLevel / 2)) as 1 | 2 | 3 | 4 | 5;
}

export function getAlloyProductionPerHour(factoryLevel: number): number {
  if (factoryLevel <= 0) return 0;
  return Math.max(1, Math.round((14 + factoryLevel * 8) * 0.6));
}

export function getAlloyStorageCap(factoryLevel: number): number {
  if (factoryLevel <= 0) return 75;
  return Math.round((80 + factoryLevel * 48) * 2.5);
}

export function computePendingAlloy(base: BaseState, now = Date.now()): {
  pending: number;
  cap: number;
  perHour: number;
} {
  const factoryLv = base.buildings.alloy_factory || 0;
  const perHour = getAlloyProductionPerHour(factoryLv);
  const cap = getAlloyStorageCap(factoryLv);
  const elapsedHours = Math.max(0, (now - base.lastAlloyCollectAt) / 3600000);
  const raw = Math.floor(elapsedHours * perHour);
  return {
    pending: Math.min(cap, raw),
    cap,
    perHour,
  };
}

export function getBaseWallMaxHp(progress: PlayerProgress): number {
  const cc = progress.base?.buildings.command_center || 1;
  const dome = progress.base?.buildings.dome_generator || 0;
  return 80 + cc * 22 + dome * 28;
}

export function getBaseTurretStats(progress: PlayerProgress): {
  count: number;
  damage: number;
  fireRate: number;
} {
  const lv = progress.base?.buildings.turret_perimeter || 0;
  if (lv <= 0) {
    return { count: 1, damage: 10, fireRate: 1.05 };
  }
  const count = Math.min(4, Math.ceil(lv / 2.5));
  const damage = 14 + lv * 8;
  const fireRate = 1.2 + lv * 0.08;
  return { count, damage, fireRate };
}

export function getBaseSiegeRewards(
  siegeLevel: number,
  radarLevel: number,
  opts?: {
    earlyRadarLvSum?: number;
    masteryTechDataMult?: number;
    labSpecB?: boolean;
  }
): {
  crystals: number;
  alloy: number;
  techData: number;
  nanites: number;
  swarmCores: number;
  isBossStage: boolean;
} {
  const s = Math.max(1, siegeLevel);
  const earlyRadarLvSum = Math.max(0, opts?.earlyRadarLvSum ?? 0);
  const masteryTechDataMult = Math.max(1, opts?.masteryTechDataMult ?? 1);
  const labSpecMult = opts?.labSpecB ? 1.15 : 1;
  const radarMult = (1 + radarLevel * 0.1 + earlyRadarLvSum * 0.08) * masteryTechDataMult * labSpecMult;
  const isBossStage = isSiegeBossLevel(s);
  const bossBonusTechMult = isBossStage ? 1.35 : 1.0;
  const bossBonusCrystMult = isBossStage ? 1.25 : 1.0;
  return {
    crystals: Math.round((18 + Math.min(60, s * 4)) * bossBonusCrystMult),
    alloy: 26 + s * 10,
    techData: Math.round((14 + s * 6) * radarMult * bossBonusTechMult),
    nanites: 12 + s * 5,
    swarmCores: isBossStage ? Math.max(2, Math.floor(s / 5) * 2) : 0,
    isBossStage,
  };
}

export function createBaseSiegeMissionConfig(siegeLevel: number): MissionConfig {
  const lv = Math.max(1, siegeLevel);
  const waves: WaveConfig[] = [];

  const poolTier1: EnemyType[] = ['scout', 'shieldbearer', 'sapper'];
  const poolTier2: EnemyType[] = ['phase_jumper', 'medic', 'stealth', 'splitter'];
  const poolTier3: EnemyType[] = ['sniper', 'berserker', 'breaker', 'jammer', 'shield_proj'];
  const poolTier4: EnemyType[] = ['juggernaut', 'carrier', 'mortar', 'mirror', 'chrono', 'commander'];

  const activePool: EnemyType[] = [...poolTier1];
  if (lv >= 2) activePool.push(...poolTier2);
  if (lv >= 4) activePool.push(...poolTier3);
  if (lv >= 6) activePool.push(...poolTier4);

  const waveCount = lv >= 4 ? 4 : 3;
  for (let w = 0; w < waveCount; w++) {
    const isFinalWave = w === waveCount - 1;
    const isBossSiege = isFinalWave && lv >= 2 && lv % 2 === 0;
    const spawns: WaveConfig['spawns'] = [];

    const unitTypeA = activePool[(lv + w) % activePool.length];
    const unitTypeB = activePool[(lv * 2 + w + 1) % activePool.length];

    spawns.push({
      type: 'scout',
      count: 5 + Math.min(10, lv + w),
      interval: Math.max(0.5, 1.05 - lv * 0.03),
      delay: 0.5,
      elite: lv >= 6 && w > 0,
    });
    spawns.push({
      type: unitTypeA,
      count: 3 + Math.min(6, Math.floor(lv / 2) + w),
      interval: Math.max(0.95, 1.8 - lv * 0.04),
      delay: 2.2,
      elite: lv >= 5 && isFinalWave,
    });
    if (w >= 1) {
      spawns.push({
        type: unitTypeB,
        count: 2 + Math.min(5, Math.floor(lv / 2)),
        interval: Math.max(1.1, 2.1 - lv * 0.04),
        delay: 4.5,
      });
    }

    if (isBossSiege) {
      const bossPool: EnemyType[] = [
        'boss_perimeter',
        'boss_engineer',
        'boss_core',
        'boss_vulcan',
        'boss_stormbird',
        'boss_arsenal',
      ];
      spawns.push({
        type: bossPool[Math.floor(lv / 2) % bossPool.length],
        count: 1,
        interval: 1,
        delay: 5.5,
        lanes: [1],
      });
    }

    waves.push({
      spawns,
      crystals: w % 2 === 0 ? 1 : 2,
      empCells: w === 1 ? 1 : 0,
      repairPods: isFinalWave ? 1 : 0,
      fieldItems: {
        data_capsule: 1,
        ...(w === 1 ? { emp_mine: 1 } : {}),
        ...(isFinalWave ? { plasma_barrel: 1 } : {}),
      },
      iskraHint:
        w === 0
          ? `Штурм Цитадели (Осада ${lv})! Энергостены и фланговые турели активны. Тратьте золото на ремонт стен и разгон турелей.`
          : isBossSiege
            ? 'К стенам Цитадели приближается осадный флагман Роя!'
            : undefined,
    });
  }

  return {
    id: `base_siege_${lv}`,
    index: 0,
    sectorId: (((lv - 1) % 18) + 1) as MissionConfig['sectorId'],
    numberInSector: 1,
    name: `Оборона Базы · Осада ${lv}`,
    objectiveType: 'base_siege',
    objectiveLabel: `Отразить ${waveCount} волны штурма`,
    targetCount: waveCount,
    crystalRewardFirst: 18 + Math.min(60, lv * 4),
    crystalRewardReplay: 18 + Math.min(60, lv * 4),
    alloyReward: 26 + lv * 10,
    techDataReward: 14 + lv * 6,
    briefing: `Рой атакует периметр Цитадели (Уровень угрозы: Осада ${lv}). Ваши построенные стены и фланговые турели вступают в бой.`,
    waves,
    isBaseSiege: true,
    siegeLevel: lv,
  };
}
