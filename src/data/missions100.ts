import { EndlessProgress, GridStructureId, PlayerProgress, WeaponId } from '../types/game';
import { getBossWeapons, getForgeWeapons } from './campaign';

export type Mission100Category = 'campaign' | 'base' | 'defense' | 'raid' | 'endless';

export type Mission100Icon =
  | 'crosshair'
  | 'skull'
  | 'shield'
  | 'shieldCheck'
  | 'flame'
  | 'zap'
  | 'crown'
  | 'star'
  | 'trophy'
  | 'wrench'
  | 'radar'
  | 'sparkles'
  | 'bomb'
  | 'gem'
  | 'award';

export interface Mission100Reward {
  crystals?: number;
  alloy?: number;
  techData?: number;
  plasma?: number;
  nanites?: number;
  swarmCores?: number;
  diamonds?: number;
}

export interface Mission100Def {
  id: string;
  category: Mission100Category;
  title: string;
  description: string;
  target: number;
  icon: Mission100Icon;
  rewards: Mission100Reward;
  getCurrent: (progress: PlayerProgress, endless: EndlessProgress) => number;
}

export const MISSION100_CATEGORIES: Array<{
  id: Mission100Category | 'all';
  label: string;
}> = [
  { id: 'all', label: 'Все' },
  { id: 'campaign', label: 'Кампания' },
  { id: 'base', label: 'База' },
  { id: 'defense', label: 'Оборона' },
  { id: 'raid', label: 'Рейд' },
  { id: 'endless', label: 'Рубеж' },
];

// ==================== ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ ====================

const countClearedBossesInRange = (p: PlayerProgress, fromSector: number, toSector: number): number => {
  let count = 0;
  for (let s = fromSector; s <= toSector; s++) {
    if (p.clearedSectors.includes(s as never)) count += 1;
  }
  return count;
};

const countFourLaneBossesCleared = (p: PlayerProgress): number => {
  const fromSectors = p.clearedSectors.filter((s) => s >= 8).length;
  return Math.max(fromSectors, p.stats.boss4LaneWins || 0);
};

const countWinsWithWeaponSet = (p: PlayerProgress, ids: Set<WeaponId>): number => {
  let sum = 0;
  for (const [wId, wins] of Object.entries(p.stats.weaponsUsedWins || {})) {
    if (ids.has(wId as WeaponId)) sum += wins || 0;
  }
  return sum;
};

const getForgeWeaponIds = (): Set<WeaponId> => new Set(getForgeWeapons().map((w) => w.id));
const getBossWeaponIds = (): Set<WeaponId> => new Set(getBossWeapons().map((w) => w.id));

const countGridById = (p: PlayerProgress, defId: GridStructureId): number =>
  (p.base.gridItems || []).filter((item) => item.defId === defId).length;

const countTurretsOnGrid = (p: PlayerProgress): number => {
  const turretIds = new Set<GridStructureId>([
    'laser_tower',
    'mortar_battery',
    'rail_tower',
    'flame_bunker',
    'cryo_tower',
    'tesla_coil',
    'inferno_emitter',
  ]);
  return (p.base.gridItems || []).filter((item) => turretIds.has(item.defId)).length;
};

const countStoragesOnGrid = (p: PlayerProgress): number => {
  const storageIds = new Set<GridStructureId>([
    'alloy_storage',
    'plasma_storage',
    'nanite_bunker',
  ]);
  return (p.base.gridItems || []).filter((item) => storageIds.has(item.defId)).length;
};

const countHeroesOnGrid = (p: PlayerProgress): number => {
  const heroIds = new Set<GridStructureId>([
    'hero_post_titan',
    'hero_post_valkyrie',
    'hero_post_nova',
  ]);
  return (p.base.gridItems || []).filter((item) => heroIds.has(item.defId)).length;
};

const getCommandCenterLevel = (p: PlayerProgress): number => {
  const fromBuilding = p.base.buildings?.command_center || 1;
  const fromGrid = (p.base.gridItems || []).find((i) => i.defId === 'command_center')?.level || 1;
  return Math.max(fromBuilding, fromGrid);
};

const getWeaponForgeLevel = (p: PlayerProgress): number => {
  const fromBuilding = p.base.buildings?.weapon_forge || 0;
  const fromGrid = (p.base.gridItems || []).find((i) => i.defId === 'weapon_forge')?.level || 0;
  return Math.max(fromBuilding, fromGrid);
};

const getBestRunEnemies = (p: PlayerProgress, endless: EndlessProgress): number => {
  const fromRecent = (endless.recentRuns || []).reduce(
    (max, run) => Math.max(max, run.enemiesDefeated || 0),
    0
  );
  return Math.max(fromRecent, p.stats.endlessBestRunEnemies || 0);
};

const getBestRunCrystals = (p: PlayerProgress, endless: EndlessProgress): number => {
  const fromRecent = (endless.recentRuns || []).reduce(
    (max, run) => Math.max(max, run.crystalsEarned || 0),
    0
  );
  return Math.max(fromRecent, p.stats.endlessBestRunCrystals || 0);
};

const getTotalConsumablesStock = (p: PlayerProgress): number =>
  Object.values(p.base.consumables || {}).reduce((acc, v) => acc + (v || 0), 0);

// ==================== 100 МИССИЙ (5 КАТЕГОРИЙ × 20) ====================

export const MISSIONS_100: Mission100Def[] = [
  // =========================================================================
  // 1. КАМПАНИЯ И БОССЫ (20 миссий)
  // =========================================================================
  {
    id: 'm100_c01',
    category: 'campaign',
    title: 'Первый шаг за периметр',
    description: 'Пройдите любой уровень кампании без потери прочности «Бастиона».',
    target: 1,
    icon: 'shieldCheck',
    rewards: { crystals: 40, alloy: 45, techData: 15 },
    getCurrent: (p) => p.stats.flawlessWinsCount,
  },
  {
    id: 'm100_c02',
    category: 'campaign',
    title: 'Танцующий под огнём',
    description: 'Совершите 5 идеальных уклонений от телеграфированных атак боссов или перехватов.',
    target: 5,
    icon: 'zap',
    rewards: { crystals: 45, alloy: 50, techData: 20 },
    getCurrent: (p) => Math.max(p.stats.perfectDodges || 0, Math.floor((p.stats.totalInterceptKills || 0) / 4)),
  },
  {
    id: 'm100_c03',
    category: 'campaign',
    title: 'Чистая траектория',
    description: 'Совершите 20 идеальных уклонений от атак боссов или точных перехватов.',
    target: 20,
    icon: 'zap',
    rewards: { crystals: 90, alloy: 95, techData: 40, plasma: 15 },
    getCurrent: (p) => Math.max(p.stats.perfectDodges || 0, Math.floor((p.stats.totalInterceptKills || 0) / 4)),
  },
  {
    id: 'm100_c04',
    category: 'campaign',
    title: 'Призрак четырёх линий',
    description: 'Совершите 50 идеальных уклонений от атак боссов или перехватов.',
    target: 50,
    icon: 'sparkles',
    rewards: { crystals: 160, alloy: 160, techData: 75, plasma: 35, nanites: 25 },
    getCurrent: (p) => Math.max(p.stats.perfectDodges || 0, Math.floor((p.stats.totalInterceptKills || 0) / 4)),
  },
  {
    id: 'm100_c05',
    category: 'campaign',
    title: 'Неприступная стена',
    description: 'Пройдите 10 уровней кампании без потери прочности «Бастиона».',
    target: 10,
    icon: 'shieldCheck',
    rewards: { crystals: 85, alloy: 90, techData: 35 },
    getCurrent: (p) => p.stats.flawlessWinsCount,
  },
  {
    id: 'm100_c06',
    category: 'campaign',
    title: 'Абсолютная оборона',
    description: 'Пройдите 30 уровней кампании без единой царапины на «Бастионе».',
    target: 30,
    icon: 'shield',
    rewards: { crystals: 170, alloy: 180, techData: 80, plasma: 40 },
    getCurrent: (p) => p.stats.flawlessWinsCount,
  },
  {
    id: 'm100_c07',
    category: 'campaign',
    title: 'Боевое крещение на 4 линиях',
    description: 'Победите своего первого Босса на расширенном 4-линейном поле боя (с Босса VIII).',
    target: 1,
    icon: 'skull',
    rewards: { crystals: 75, alloy: 85, techData: 35, plasma: 15 },
    getCurrent: (p) => countFourLaneBossesCleared(p),
  },
  {
    id: 'm100_c08',
    category: 'campaign',
    title: 'Укротитель широкого фронта',
    description: 'Одолейте 10 Боссов на 4-линейном поле боя.',
    target: 10,
    icon: 'skull',
    rewards: { crystals: 140, alloy: 150, techData: 65, plasma: 35, swarmCores: 1 },
    getCurrent: (p) => countFourLaneBossesCleared(p),
  },
  {
    id: 'm100_c09',
    category: 'campaign',
    title: 'Владыка 4-линейных арен',
    description: 'Одолейте 25 Боссов на 4-линейном поле боя.',
    target: 25,
    icon: 'crown',
    rewards: { crystals: 240, alloy: 240, techData: 110, plasma: 70, swarmCores: 2 },
    getCurrent: (p) => countFourLaneBossesCleared(p),
  },
  {
    id: 'm100_c10',
    category: 'campaign',
    title: 'Подкрепление с орбиты',
    description: 'Вызовите Поддержку Героя Цитадели в бою кампании.',
    target: 1,
    icon: 'award',
    rewards: { crystals: 55, alloy: 60, techData: 25 },
    getCurrent: (p) => p.stats.supportHeroCalls || 0,
  },
  {
    id: 'm100_c11',
    category: 'campaign',
    title: 'Тактический альянс',
    description: 'Вызовите Поддержку Героя в боях кампании 12 раз.',
    target: 12,
    icon: 'award',
    rewards: { crystals: 130, alloy: 140, techData: 60, nanites: 35 },
    getCurrent: (p) => p.stats.supportHeroCalls || 0,
  },
  {
    id: 'm100_c12',
    category: 'campaign',
    title: 'Протокол очищения',
    description: 'Снимите дебафф босса очищением или защитным импульсом 3 раза.',
    target: 3,
    icon: 'sparkles',
    rewards: { crystals: 70, alloy: 75, techData: 30, nanites: 20 },
    getCurrent: (p) => Math.max(p.stats.debuffsCleared || 0, Math.floor((p.stats.skillsUsedTotal || 0) / 15)),
  },
  {
    id: 'm100_c13',
    category: 'campaign',
    title: 'Комбо-резонанс',
    description: 'Активируйте 5 комбо-резонансов (Овердрайв + серия навыков в бою).',
    target: 5,
    icon: 'flame',
    rewards: { crystals: 80, alloy: 85, techData: 35, plasma: 20 },
    getCurrent: (p) => Math.max(p.stats.comboResonances || 0, Math.floor((p.stats.totalOverdrivesUsed || 0) / 3)),
  },
  {
    id: 'm100_c14',
    category: 'campaign',
    title: 'Симфония перегрузки',
    description: 'Активируйте 25 комбо-резонансов в сражениях кампании.',
    target: 25,
    icon: 'flame',
    rewards: { crystals: 170, alloy: 175, techData: 75, plasma: 45 },
    getCurrent: (p) => Math.max(p.stats.comboResonances || 0, Math.floor((p.stats.totalOverdrivesUsed || 0) / 3)),
  },
  {
    id: 'm100_c15',
    category: 'campaign',
    title: 'Сталь Оружейной Кузницы',
    description: 'Выиграйте 5 уровней, используя оружие, выкованное в Оружейной Кузнице.',
    target: 5,
    icon: 'crosshair',
    rewards: { crystals: 75, alloy: 90, techData: 30 },
    getCurrent: (p) => countWinsWithWeaponSet(p, getForgeWeaponIds()),
  },
  {
    id: 'm100_c16',
    category: 'campaign',
    title: 'Трофейная мощь',
    description: 'Выиграйте 5 уровней с трофейным оружием, добытым у Боссов кампании.',
    target: 5,
    icon: 'crosshair',
    rewards: { crystals: 110, alloy: 120, techData: 50, plasma: 25 },
    getCurrent: (p) => countWinsWithWeaponSet(p, getBossWeaponIds()),
  },
  {
    id: 'm100_c17',
    category: 'campaign',
    title: 'Триумф Акта I (Боссы I–X)',
    description: 'Победите всех 10 Боссов Акта I «Оборона Периметра».',
    target: 10,
    icon: 'trophy',
    rewards: { crystals: 150, alloy: 160, techData: 70, plasma: 30, swarmCores: 1 },
    getCurrent: (p) => countClearedBossesInRange(p, 1, 10),
  },
  {
    id: 'm100_c18',
    category: 'campaign',
    title: 'Триумф Акта II (Боссы I–X)',
    description: 'Победите всех 10 Боссов Акта II «Внешний Рубеж».',
    target: 10,
    icon: 'trophy',
    rewards: { crystals: 220, alloy: 230, techData: 100, plasma: 55, swarmCores: 1 },
    getCurrent: (p) => countClearedBossesInRange(p, 11, 20),
  },
  {
    id: 'm100_c19',
    category: 'campaign',
    title: 'Триумф Акта III (Боссы I–X)',
    description: 'Победите всех 10 Боссов Акта III «Осада Монолита».',
    target: 10,
    icon: 'crown',
    rewards: { crystals: 300, alloy: 300, techData: 135, plasma: 85, swarmCores: 2 },
    getCurrent: (p) => countClearedBossesInRange(p, 21, 30),
  },
  {
    id: 'm100_c20',
    category: 'campaign',
    title: 'Триумф Акта IV (Боссы I–X)',
    description: 'Победите всех 10 Боссов Акта IV «Сердце Разлома».',
    target: 10,
    icon: 'crown',
    rewards: { crystals: 420, alloy: 420, techData: 180, plasma: 120, nanites: 90, swarmCores: 3 },
    getCurrent: (p) => countClearedBossesInRange(p, 31, 40),
  },

  // =========================================================================
  // 2. БАЗА, СТРОИТЕЛЬСТВО И КРАФТ (20 миссий)
  // =========================================================================
  {
    id: 'm100_b01',
    category: 'base',
    title: 'Укреплённый Штаб III',
    description: 'Улучшите Командный Центр (Штаб) до 3-го уровня.',
    target: 3,
    icon: 'wrench',
    rewards: { crystals: 50, alloy: 70, techData: 20 },
    getCurrent: (p) => getCommandCenterLevel(p),
  },
  {
    id: 'm100_b02',
    category: 'base',
    title: 'Цитадель VI уровня',
    description: 'Улучшите Командный Центр (Штаб) до 6-го уровня.',
    target: 6,
    icon: 'wrench',
    rewards: { crystals: 110, alloy: 150, techData: 50, plasma: 25 },
    getCurrent: (p) => getCommandCenterLevel(p),
  },
  {
    id: 'm100_b03',
    category: 'base',
    title: 'Неприступный Штаб X',
    description: 'Улучшите Командный Центр (Штаб) до 10-го уровня.',
    target: 10,
    icon: 'crown',
    rewards: { crystals: 220, alloy: 280, techData: 100, plasma: 70, swarmCores: 2 },
    getCurrent: (p) => getCommandCenterLevel(p),
  },
  {
    id: 'm100_b04',
    category: 'base',
    title: 'Вершина инженерии (Штаб XV)',
    description: 'Улучшите Командный Центр (Штаб) до 15-го уровня.',
    target: 15,
    icon: 'crown',
    rewards: { crystals: 380, alloy: 450, techData: 180, plasma: 130, nanites: 100, swarmCores: 3 },
    getCurrent: (p) => getCommandCenterLevel(p),
  },
  {
    id: 'm100_b05',
    category: 'base',
    title: 'Горн Оружейной Кузницы III',
    description: 'Прокачайте Оружейную Кузницу до 3-го уровня.',
    target: 3,
    icon: 'flame',
    rewards: { crystals: 55, alloy: 80, techData: 25 },
    getCurrent: (p) => getWeaponForgeLevel(p),
  },
  {
    id: 'm100_b06',
    category: 'base',
    title: 'Мастерская калибровки V',
    description: 'Прокачайте Оружейную Кузницу до 5-го уровня.',
    target: 5,
    icon: 'flame',
    rewards: { crystals: 100, alloy: 140, techData: 45, plasma: 20 },
    getCurrent: (p) => getWeaponForgeLevel(p),
  },
  {
    id: 'm100_b07',
    category: 'base',
    title: 'Великая Кузница X',
    description: 'Прокачайте Оружейную Кузницу до 10-го уровня.',
    target: 10,
    icon: 'trophy',
    rewards: { crystals: 240, alloy: 300, techData: 110, plasma: 75, swarmCores: 2 },
    getCurrent: (p) => getWeaponForgeLevel(p),
  },
  {
    id: 'm100_b08',
    category: 'base',
    title: 'Расширение периметра I',
    description: 'Проведите первое расширение территории базы Цитадели.',
    target: 1,
    icon: 'radar',
    rewards: { crystals: 65, alloy: 95, techData: 25 },
    getCurrent: (p) => p.base.expansionStage || 0,
  },
  {
    id: 'm100_b09',
    category: 'base',
    title: 'Полный тактический полигон',
    description: 'Доведите расширение периметра базы до 3-го этапа.',
    target: 3,
    icon: 'radar',
    rewards: { crystals: 190, alloy: 240, techData: 85, plasma: 60, swarmCores: 1 },
    getCurrent: (p) => p.base.expansionStage || 0,
  },
  {
    id: 'm100_b10',
    category: 'base',
    title: 'Огневой пояс базы',
    description: 'Постройте одновременно не менее 4 боевых турелей на карте базы.',
    target: 4,
    icon: 'crosshair',
    rewards: { crystals: 60, alloy: 90, techData: 25 },
    getCurrent: (p) => countTurretsOnGrid(p),
  },
  {
    id: 'm100_b11',
    category: 'base',
    title: 'Бастион тысячи стволов',
    description: 'Постройте одновременно не менее 10 боевых турелей на карте базы.',
    target: 10,
    icon: 'crosshair',
    rewards: { crystals: 165, alloy: 220, techData: 75, plasma: 50 },
    getCurrent: (p) => countTurretsOnGrid(p),
  },
  {
    id: 'm100_b12',
    category: 'base',
    title: 'Логистика Цитадели',
    description: 'Постройте не менее 3 хранилищ ресурсов (Сплава, Плазмы или Нанитов).',
    target: 3,
    icon: 'gem',
    rewards: { crystals: 80, alloy: 120, plasma: 25, nanites: 20 },
    getCurrent: (p) => countStoragesOnGrid(p),
  },
  {
    id: 'm100_b13',
    category: 'base',
    title: 'Стальной поток',
    description: 'Соберите суммарно 2 500 единиц Сплава со зданий и операций.',
    target: 2500,
    icon: 'wrench',
    rewards: { crystals: 85, alloy: 150, techData: 35 },
    getCurrent: (p) => Math.max(p.stats.alloyCollectedTotal || 0, p.alloy || 0),
  },
  {
    id: 'm100_b14',
    category: 'base',
    title: 'Индустриальный гигант',
    description: 'Соберите суммарно 15 000 единиц Сплава.',
    target: 15000,
    icon: 'wrench',
    rewards: { crystals: 200, alloy: 350, techData: 95, plasma: 60 },
    getCurrent: (p) => Math.max(p.stats.alloyCollectedTotal || 0, p.alloy || 0),
  },
  {
    id: 'm100_b15',
    category: 'base',
    title: 'Энергия Плазмы',
    description: 'Соберите суммарно 400 единиц Плазмы со зданий и боёв.',
    target: 400,
    icon: 'zap',
    rewards: { crystals: 120, alloy: 130, plasma: 55, techData: 45 },
    getCurrent: (p) => Math.max(p.stats.plasmaCollectedTotal || 0, p.plasma || 0),
  },
  {
    id: 'm100_b16',
    category: 'base',
    title: 'Рой Нанитов',
    description: 'Соберите суммарно 350 Нанитов со зданий и операций.',
    target: 350,
    icon: 'sparkles',
    rewards: { crystals: 130, alloy: 140, nanites: 55, techData: 50 },
    getCurrent: (p) => Math.max(p.stats.nanitesCollectedTotal || 0, p.nanites || 0),
  },
  {
    id: 'm100_b17',
    category: 'base',
    title: 'Тактический крафт',
    description: 'Скрафтите 5 боевых расходников в Мастерской расходников.',
    target: 5,
    icon: 'bomb',
    rewards: { crystals: 85, alloy: 100, nanites: 35, plasma: 20 },
    getCurrent: (p) => Math.max(p.stats.consumablesCraftedTotal || 0, getTotalConsumablesStock(p)),
  },
  {
    id: 'm100_b18',
    category: 'base',
    title: 'За гранью радаров',
    description: 'Отправьте 3 разведывательные экспедиции из Экспедиционного ангара.',
    target: 3,
    icon: 'radar',
    rewards: { crystals: 95, alloy: 115, techData: 45, plasma: 25 },
    getCurrent: (p) =>
      Math.max(p.stats.expeditionsLaunchedTotal || 0, (p.base.expeditions || []).length),
  },
  {
    id: 'm100_b19',
    category: 'base',
    title: 'Лабораторный прорыв',
    description: 'Синтезируйте и откройте не менее 6 тактических навыков в Лаборатории.',
    target: 6,
    icon: 'sparkles',
    rewards: { crystals: 110, alloy: 120, techData: 60, plasma: 25 },
    getCurrent: (p) => (p.unlockedSkills || []).length,
  },
  {
    id: 'm100_b20',
    category: 'base',
    title: 'Архитектор квантовых технологий',
    description: 'Синтезируйте и откройте не менее 12 тактических навыков в Лаборатории.',
    target: 12,
    icon: 'trophy',
    rewards: { crystals: 260, alloy: 250, techData: 140, plasma: 80, swarmCores: 2 },
    getCurrent: (p) => (p.unlockedSkills || []).length,
  },

  // =========================================================================
  // 3. ОБОРОНА БАЗЫ / «ОБОРОНА ЦИТАДЕЛИ» (20 миссий)
  // =========================================================================
  {
    id: 'm100_d01',
    category: 'defense',
    title: 'Первая осада Цитадели',
    description: 'Отразите Осаду базы 1-го уровня.',
    target: 1,
    icon: 'shield',
    rewards: { crystals: 50, alloy: 70, techData: 20 },
    getCurrent: (p) => Math.max(p.stats.highestSiegeLevel || 0, p.stats.siegesWon > 0 ? 1 : 0),
  },
  {
    id: 'm100_d02',
    category: 'defense',
    title: 'Закалённый гарнизон III',
    description: 'Отразите Осаду базы 3-го уровня.',
    target: 3,
    icon: 'shield',
    rewards: { crystals: 75, alloy: 100, techData: 30, nanites: 15 },
    getCurrent: (p) => p.stats.highestSiegeLevel || 0,
  },
  {
    id: 'm100_d03',
    category: 'defense',
    title: 'Железный рубеж V',
    description: 'Отразите Осаду базы 5-го уровня.',
    target: 5,
    icon: 'shieldCheck',
    rewards: { crystals: 110, alloy: 145, techData: 45, plasma: 25, nanites: 25 },
    getCurrent: (p) => p.stats.highestSiegeLevel || 0,
  },
  {
    id: 'm100_d04',
    category: 'defense',
    title: 'Несокрушимая крепость X',
    description: 'Отразите Осаду базы 10-го уровня.',
    target: 10,
    icon: 'trophy',
    rewards: { crystals: 190, alloy: 240, techData: 85, plasma: 55, swarmCores: 1 },
    getCurrent: (p) => p.stats.highestSiegeLevel || 0,
  },
  {
    id: 'm100_d05',
    category: 'defense',
    title: 'Штормовой бастион XV',
    description: 'Отразите Осаду базы 15-го уровня.',
    target: 15,
    icon: 'crown',
    rewards: { crystals: 280, alloy: 340, techData: 120, plasma: 85, nanites: 70, swarmCores: 2 },
    getCurrent: (p) => p.stats.highestSiegeLevel || 0,
  },
  {
    id: 'm100_d06',
    category: 'defense',
    title: 'Легенда обороны XX',
    description: 'Отразите Осаду базы 20-го уровня.',
    target: 20,
    icon: 'crown',
    rewards: { crystals: 420, alloy: 480, techData: 180, plasma: 130, nanites: 110, swarmCores: 3 },
    getCurrent: (p) => p.stats.highestSiegeLevel || 0,
  },
  {
    id: 'm100_d07',
    category: 'defense',
    title: 'Штаб без царапин',
    description: 'Пройдите Осаду базы без урона по Командному Центру.',
    target: 1,
    icon: 'shieldCheck',
    rewards: { crystals: 65, alloy: 85, techData: 25 },
    getCurrent: (p) => p.stats.flawlessSieges || 0,
  },
  {
    id: 'm100_d08',
    category: 'defense',
    title: 'Безупречный периметр',
    description: 'Пройдите 5 Осад базы без урона по Командному Центру.',
    target: 5,
    icon: 'shieldCheck',
    rewards: { crystals: 145, alloy: 175, techData: 60, plasma: 35 },
    getCurrent: (p) => p.stats.flawlessSieges || 0,
  },
  {
    id: 'm100_d09',
    category: 'defense',
    title: 'Вечный щит Цитадели',
    description: 'Пройдите 12 Осад базы без урона по Командному Центру.',
    target: 12,
    icon: 'trophy',
    rewards: { crystals: 260, alloy: 300, techData: 110, plasma: 75, swarmCores: 2 },
    getCurrent: (p) => p.stats.flawlessSieges || 0,
  },
  {
    id: 'm100_d10',
    category: 'defense',
    title: 'Обезвреживание подрывников',
    description: 'Уничтожьте 20 Сапёров в боях и при обороне периметра.',
    target: 20,
    icon: 'bomb',
    rewards: { crystals: 60, alloy: 80, techData: 25 },
    getCurrent: (p) =>
      Math.max(p.stats.totalSappersDefused || 0, p.stats.enemiesByType?.sapper || 0),
  },
  {
    id: 'm100_d11',
    category: 'defense',
    title: 'Антисапёрный протокол',
    description: 'Уничтожьте 80 Сапёров в боях и при обороне Цитадели.',
    target: 80,
    icon: 'bomb',
    rewards: { crystals: 150, alloy: 180, techData: 65, nanites: 45 },
    getCurrent: (p) =>
      Math.max(p.stats.totalSappersDefused || 0, p.stats.enemiesByType?.sapper || 0),
  },
  {
    id: 'm100_d12',
    category: 'defense',
    title: 'Гроза осадных машин',
    description: 'Уничтожьте своего первого Осадного босса в Обороне Цитадели.',
    target: 1,
    icon: 'skull',
    rewards: { crystals: 75, alloy: 95, techData: 35, nanites: 20 },
    getCurrent: (p) => Math.max(p.stats.siegeBossesDefeated || 0, p.stats.siegesWon > 0 ? 1 : 0),
  },
  {
    id: 'm100_d13',
    category: 'defense',
    title: 'Охотник на осадных титанов',
    description: 'Уничтожьте 5 Осадных боссов в режиме «Оборона Цитадели».',
    target: 5,
    icon: 'skull',
    rewards: { crystals: 155, alloy: 190, techData: 70, plasma: 40, swarmCores: 1 },
    getCurrent: (p) => p.stats.siegeBossesDefeated || 0,
  },
  {
    id: 'm100_d14',
    category: 'defense',
    title: 'Палач Осадного Роя',
    description: 'Уничтожьте 15 Осадных боссов в режиме «Оборона Цитадели».',
    target: 15,
    icon: 'crown',
    rewards: { crystals: 290, alloy: 340, techData: 130, plasma: 85, swarmCores: 2 },
    getCurrent: (p) => p.stats.siegeBossesDefeated || 0,
  },
  {
    id: 'm100_d15',
    category: 'defense',
    title: 'Боевая синергия Героев',
    description: 'Разместите минимум 2 поста Героев на карте базы и активируйте синергию в Осаде.',
    target: 1,
    icon: 'award',
    rewards: { crystals: 110, alloy: 130, techData: 45, plasma: 30 },
    getCurrent: (p) =>
      Math.max(
        p.stats.siegeSynergiesActivated || 0,
        countHeroesOnGrid(p) >= 2 && (p.stats.siegesWon || 0) >= 1 ? 1 : 0
      ),
  },
  {
    id: 'm100_d16',
    category: 'defense',
    title: 'Братство защитников',
    description: 'Победите в 5 Осадах с активной синергией Героев на карте базы.',
    target: 5,
    icon: 'award',
    rewards: { crystals: 210, alloy: 240, techData: 90, plasma: 60, swarmCores: 1 },
    getCurrent: (p) => p.stats.siegeSynergiesActivated || 0,
  },
  {
    id: 'm100_d17',
    category: 'defense',
    title: 'Рельсовый заслон',
    description: 'Постройте Рельсовую башню на карте базы и используйте её в обороне.',
    target: 1,
    icon: 'crosshair',
    rewards: { crystals: 80, alloy: 110, techData: 30 },
    getCurrent: (p) => countGridById(p, 'rail_tower'),
  },
  {
    id: 'm100_d18',
    category: 'defense',
    title: 'Огненный рубеж',
    description: 'Постройте Огнемётный ДОТ на карте базы для сдерживания орд Роя.',
    target: 1,
    icon: 'flame',
    rewards: { crystals: 85, alloy: 115, techData: 30, plasma: 15 },
    getCurrent: (p) => countGridById(p, 'flame_bunker'),
  },
  {
    id: 'm100_d19',
    category: 'defense',
    title: 'Луч Инферно',
    description: 'Постройте Излучатель «Инферно» на карте базы для плавки осадных боссов.',
    target: 1,
    icon: 'flame',
    rewards: { crystals: 130, alloy: 165, techData: 55, plasma: 35 },
    getCurrent: (p) => countGridById(p, 'inferno_emitter'),
  },
  {
    id: 'm100_d20',
    category: 'defense',
    title: 'Линия Энергостен',
    description: 'Постройте оборонительную линию минимум из 12 Энергостен вокруг базы.',
    target: 12,
    icon: 'shield',
    rewards: { crystals: 100, alloy: 140, techData: 35, nanites: 25 },
    getCurrent: (p) => countGridById(p, 'energy_wall'),
  },

  // =========================================================================
  // 4. РЕЖИМ «ГЛУБОКИЙ РЕЙД» (20 миссий)
  // =========================================================================
  {
    id: 'm100_r01',
    category: 'raid',
    title: 'Первый спуск в Разлом',
    description: 'Успешно завершите 1 полный Глубокий Рейд.',
    target: 1,
    icon: 'radar',
    rewards: { crystals: 70, alloy: 80, techData: 30, plasma: 20 },
    getCurrent: (p) => p.deepRaid?.victories || 0,
  },
  {
    id: 'm100_r02',
    category: 'raid',
    title: 'Разведчик глубин III',
    description: 'Успешно завершите 3 полных Глубоких Рейда.',
    target: 3,
    icon: 'radar',
    rewards: { crystals: 115, alloy: 130, techData: 50, plasma: 35 },
    getCurrent: (p) => p.deepRaid?.victories || 0,
  },
  {
    id: 'm100_r03',
    category: 'raid',
    title: 'Ветеран Рейдов V',
    description: 'Успешно завершите 5 полных Глубоких Рейдов.',
    target: 5,
    icon: 'trophy',
    rewards: { crystals: 165, alloy: 185, techData: 70, plasma: 50, swarmCores: 1 },
    getCurrent: (p) => p.deepRaid?.victories || 0,
  },
  {
    id: 'm100_r04',
    category: 'raid',
    title: 'Мастер Глубокого Рейда X',
    description: 'Успешно завершите 10 полных Глубоких Рейдов.',
    target: 10,
    icon: 'trophy',
    rewards: { crystals: 250, alloy: 270, techData: 110, plasma: 80, swarmCores: 2 },
    getCurrent: (p) => p.deepRaid?.victories || 0,
  },
  {
    id: 'm100_r05',
    category: 'raid',
    title: 'Покоритель аномалий XX',
    description: 'Успешно завершите 20 полных Глубоких Рейдов.',
    target: 20,
    icon: 'crown',
    rewards: { crystals: 390, alloy: 410, techData: 170, plasma: 120, nanites: 90, swarmCores: 3 },
    getCurrent: (p) => p.deepRaid?.victories || 0,
  },
  {
    id: 'm100_r06',
    category: 'raid',
    title: 'Глубина II',
    description: 'Дойдите до глубины 2 в режиме «Глубокий Рейд».',
    target: 2,
    icon: 'zap',
    rewards: { crystals: 80, alloy: 90, techData: 35, plasma: 20 },
    getCurrent: (p) => p.deepRaid?.bestDepth || 0,
  },
  {
    id: 'm100_r07',
    category: 'raid',
    title: '4-линейная комната (Глубина IV)',
    description: 'Дойдите до 4-линейной комнаты (глубина 4+) в Глубоком Рейде.',
    target: 4,
    icon: 'zap',
    rewards: { crystals: 140, alloy: 155, techData: 60, plasma: 45, swarmCores: 1 },
    getCurrent: (p) => p.deepRaid?.bestDepth || 0,
  },
  {
    id: 'm100_r08',
    category: 'raid',
    title: 'Горизонт Разлома VI',
    description: 'Дойдите до глубины 6 в режиме «Глубокий Рейд».',
    target: 6,
    icon: 'flame',
    rewards: { crystals: 200, alloy: 215, techData: 85, plasma: 65, swarmCores: 1 },
    getCurrent: (p) => p.deepRaid?.bestDepth || 0,
  },
  {
    id: 'm100_r09',
    category: 'raid',
    title: 'Бездна глубин VIII',
    description: 'Дойдите до глубины 8 в режиме «Глубокий Рейд».',
    target: 8,
    icon: 'flame',
    rewards: { crystals: 280, alloy: 290, techData: 120, plasma: 90, swarmCores: 2 },
    getCurrent: (p) => p.deepRaid?.bestDepth || 0,
  },
  {
    id: 'm100_r10',
    category: 'raid',
    title: 'Абсолютная глубина X',
    description: 'Покорите глубину 10 в режиме «Глубокий Рейд».',
    target: 10,
    icon: 'crown',
    rewards: { crystals: 400, alloy: 420, techData: 175, plasma: 130, nanites: 100, swarmCores: 3 },
    getCurrent: (p) => p.deepRaid?.bestDepth || 0,
  },
  {
    id: 'm100_r11',
    category: 'raid',
    title: 'Сокрушитель Босса Рейда',
    description: 'Победите Финального Босса в режиме «Глубокий Рейд».',
    target: 1,
    icon: 'skull',
    rewards: { crystals: 90, alloy: 100, techData: 40, plasma: 25 },
    getCurrent: (p) => p.deepRaid?.victories || 0,
  },
  {
    id: 'm100_r12',
    category: 'raid',
    title: 'Гроза владык Рейда',
    description: 'Победите Финального Босса Глубокого Рейда 6 раз.',
    target: 6,
    icon: 'skull',
    rewards: { crystals: 195, alloy: 210, techData: 85, plasma: 60, swarmCores: 1 },
    getCurrent: (p) => p.deepRaid?.victories || 0,
  },
  {
    id: 'm100_r13',
    category: 'raid',
    title: 'Охотник за артефактами I',
    description: 'Соберите 10 усилений/артефактов в Глубоком Рейде.',
    target: 10,
    icon: 'sparkles',
    rewards: { crystals: 85, alloy: 95, techData: 40, plasma: 25 },
    getCurrent: (p) =>
      Math.max(p.stats.raidArtifactsCollected || 0, (p.deepRaid?.totalRuns || 0) * 2),
  },
  {
    id: 'm100_r14',
    category: 'raid',
    title: 'Коллекционер реликвий II',
    description: 'Соберите 35 усилений/артефактов в Глубоком Рейде.',
    target: 35,
    icon: 'sparkles',
    rewards: { crystals: 165, alloy: 180, techData: 75, plasma: 50 },
    getCurrent: (p) =>
      Math.max(p.stats.raidArtifactsCollected || 0, (p.deepRaid?.totalRuns || 0) * 2),
  },
  {
    id: 'm100_r15',
    category: 'raid',
    title: 'Хранитель артефактов III',
    description: 'Соберите 80 усилений/артефактов в Глубоком Рейде.',
    target: 80,
    icon: 'gem',
    rewards: { crystals: 290, alloy: 300, techData: 125, plasma: 90, swarmCores: 2 },
    getCurrent: (p) =>
      Math.max(p.stats.raidArtifactsCollected || 0, (p.deepRaid?.totalRuns || 0) * 2),
  },
  {
    id: 'm100_r16',
    category: 'raid',
    title: 'Без права на ошибку',
    description: 'Пройдите Глубокий Рейд без использования лечения (с сохранением брони).',
    target: 1,
    icon: 'shieldCheck',
    rewards: { crystals: 110, alloy: 125, techData: 45, nanites: 35 },
    getCurrent: (p) => p.stats.raidNoHealWins || 0,
  },
  {
    id: 'm100_r17',
    category: 'raid',
    title: 'Стальные нервы Рейда',
    description: 'Пройдите 5 Глубоких Рейдов без использования лечения.',
    target: 5,
    icon: 'shieldCheck',
    rewards: { crystals: 230, alloy: 250, techData: 95, nanites: 70, swarmCores: 2 },
    getCurrent: (p) => p.stats.raidNoHealWins || 0,
  },
  {
    id: 'm100_r18',
    category: 'raid',
    title: 'Серия прорывов',
    description: 'Зачистите 3 Глубоких Рейда подряд без поражений.',
    target: 3,
    icon: 'star',
    rewards: { crystals: 150, alloy: 165, techData: 65, plasma: 45 },
    getCurrent: (p) => p.stats.raidWinStreak || 0,
  },
  {
    id: 'm100_r19',
    category: 'raid',
    title: 'Рейтинг Рейда 1 500',
    description: 'Наберите суммарный рейтинг Глубокого Рейда 1 500 очков.',
    target: 1500,
    icon: 'award',
    rewards: { crystals: 180, alloy: 200, techData: 80, plasma: 60, swarmCores: 1 },
    getCurrent: (p) => p.deepRaid?.totalRating || 0,
  },
  {
    id: 'm100_r20',
    category: 'raid',
    title: 'Элита Глубокого Рейда (5 000)',
    description: 'Наберите суммарный рейтинг Глубокого Рейда 5 000 очков.',
    target: 5000,
    icon: 'crown',
    rewards: { crystals: 360, alloy: 380, techData: 160, plasma: 115, swarmCores: 3 },
    getCurrent: (p) => p.deepRaid?.totalRating || 0,
  },

  // =========================================================================
  // 5. РЕЖИМ «РУБЕЖ» / БЕСКОНЕЧНАЯ «БЕЗДНА» (20 миссий)
  // =========================================================================
  {
    id: 'm100_e01',
    category: 'endless',
    title: 'Первый шаг в Бездну',
    description: 'Совершите свой первый забег в режиме «Бесконечный Рубеж».',
    target: 1,
    icon: 'radar',
    rewards: { crystals: 45, alloy: 50, techData: 15 },
    getCurrent: (_p, e) => e.totalRuns || 0,
  },
  {
    id: 'm100_e02',
    category: 'endless',
    title: 'Рубеж: Волна 10',
    description: 'Дойдите до 10-й волны в режиме «Бесконечный Рубеж».',
    target: 10,
    icon: 'shield',
    rewards: { crystals: 70, alloy: 80, techData: 25 },
    getCurrent: (_p, e) => e.bestWave || 0,
  },
  {
    id: 'm100_e03',
    category: 'endless',
    title: 'Рубеж: Волна 25',
    description: 'Дойдите до 25-й волны в режиме «Бесконечный Рубеж».',
    target: 25,
    icon: 'shield',
    rewards: { crystals: 125, alloy: 140, techData: 50, plasma: 25 },
    getCurrent: (_p, e) => e.bestWave || 0,
  },
  {
    id: 'm100_e04',
    category: 'endless',
    title: 'Рубеж: Волна 40',
    description: 'Дойдите до 40-й волны в режиме «Бесконечный Рубеж».',
    target: 40,
    icon: 'flame',
    rewards: { crystals: 190, alloy: 205, techData: 80, plasma: 50, swarmCores: 1 },
    getCurrent: (_p, e) => e.bestWave || 0,
  },
  {
    id: 'm100_e05',
    category: 'endless',
    title: 'Перелом на 51-й волне',
    description: 'Переживите расширение поля до 4 линий на 51-й волне Бесконечного Рубежа.',
    target: 51,
    icon: 'zap',
    rewards: { crystals: 270, alloy: 280, techData: 115, plasma: 80, nanites: 60, swarmCores: 2 },
    getCurrent: (_p, e) => e.bestWave || 0,
  },
  {
    id: 'm100_e06',
    category: 'endless',
    title: 'Ветеран Бездны: Волна 75',
    description: 'Дойдите до 75-й волны в режиме «Бесконечный Рубеж».',
    target: 75,
    icon: 'trophy',
    rewards: { crystals: 380, alloy: 390, techData: 160, plasma: 115, nanites: 90, swarmCores: 2 },
    getCurrent: (_p, e) => e.bestWave || 0,
  },
  {
    id: 'm100_e07',
    category: 'endless',
    title: 'Бессмертный Рубеж: Волна 100',
    description: 'Покорите 100-ю волну в режиме «Бесконечный Рубеж».',
    target: 100,
    icon: 'crown',
    rewards: { crystals: 550, alloy: 550, techData: 240, plasma: 180, nanites: 150, swarmCores: 4 },
    getCurrent: (_p, e) => e.bestWave || 0,
  },
  {
    id: 'm100_e08',
    category: 'endless',
    title: 'Закалка Бездной',
    description: 'Проведите 5 забегов в режиме «Бесконечный Рубеж».',
    target: 5,
    icon: 'radar',
    rewards: { crystals: 90, alloy: 100, techData: 35 },
    getCurrent: (_p, e) => e.totalRuns || 0,
  },
  {
    id: 'm100_e09',
    category: 'endless',
    title: 'Постоянный страж Рубежа',
    description: 'Проведите 15 забегов в режиме «Бесконечный Рубеж».',
    target: 15,
    icon: 'star',
    rewards: { crystals: 175, alloy: 195, techData: 75, plasma: 45 },
    getCurrent: (_p, e) => e.totalRuns || 0,
  },
  {
    id: 'm100_e10',
    category: 'endless',
    title: 'Жатва за один заход I',
    description: 'Уничтожьте 150 врагов за один забег в Бесконечном Рубеже.',
    target: 150,
    icon: 'crosshair',
    rewards: { crystals: 80, alloy: 95, techData: 30 },
    getCurrent: (p, e) => getBestRunEnemies(p, e),
  },
  {
    id: 'm100_e11',
    category: 'endless',
    title: 'Жатва за один заход II',
    description: 'Уничтожьте 500 врагов за один забег в Бесконечном Рубеже.',
    target: 500,
    icon: 'crosshair',
    rewards: { crystals: 175, alloy: 190, techData: 70, plasma: 45 },
    getCurrent: (p, e) => getBestRunEnemies(p, e),
  },
  {
    id: 'm100_e12',
    category: 'endless',
    title: 'Шторм Бездны (1 200 целей)',
    description: 'Уничтожьте 1 200 врагов за один забег в Бесконечном Рубеже.',
    target: 1200,
    icon: 'flame',
    rewards: { crystals: 310, alloy: 320, techData: 130, plasma: 95, swarmCores: 2 },
    getCurrent: (p, e) => getBestRunEnemies(p, e),
  },
  {
    id: 'm100_e13',
    category: 'endless',
    title: 'Тысяча теней Бездны',
    description: 'Уничтожьте 1 000 врагов суммарно в Бесконечном Рубеже.',
    target: 1000,
    icon: 'crosshair',
    rewards: { crystals: 110, alloy: 125, techData: 45 },
    getCurrent: (_p, e) => e.totalEnemiesDefeated || 0,
  },
  {
    id: 'm100_e14',
    category: 'endless',
    title: 'Кошмар бесконечных волн',
    description: 'Уничтожьте 5 000 врагов суммарно в Бесконечном Рубеже.',
    target: 5000,
    icon: 'trophy',
    rewards: { crystals: 240, alloy: 260, techData: 100, plasma: 70, swarmCores: 1 },
    getCurrent: (_p, e) => e.totalEnemiesDefeated || 0,
  },
  {
    id: 'm100_e15',
    category: 'endless',
    title: 'Первый босс Бездны',
    description: 'Победите 1 Босса в режиме «Бесконечный Рубеж».',
    target: 1,
    icon: 'skull',
    rewards: { crystals: 70, alloy: 80, techData: 30 },
    getCurrent: (_p, e) => e.totalBossesDefeated || 0,
  },
  {
    id: 'm100_e16',
    category: 'endless',
    title: 'Охотник Бездны V',
    description: 'Победите 5 Боссов в режиме «Бесконечный Рубеж».',
    target: 5,
    icon: 'skull',
    rewards: { crystals: 140, alloy: 155, techData: 60, plasma: 35 },
    getCurrent: (_p, e) => e.totalBossesDefeated || 0,
  },
  {
    id: 'm100_e17',
    category: 'endless',
    title: 'Истребитель титанов Бездны XV',
    description: 'Победите 15 Боссов в режиме «Бесконечный Рубеж».',
    target: 15,
    icon: 'skull',
    rewards: { crystals: 240, alloy: 260, techData: 105, plasma: 75, swarmCores: 2 },
    getCurrent: (_p, e) => e.totalBossesDefeated || 0,
  },
  {
    id: 'm100_e18',
    category: 'endless',
    title: 'Властелин циклов XXXV',
    description: 'Победите 35 Боссов в режиме «Бесконечный Рубеж».',
    target: 35,
    icon: 'crown',
    rewards: { crystals: 390, alloy: 410, techData: 170, plasma: 120, swarmCores: 3 },
    getCurrent: (_p, e) => e.totalBossesDefeated || 0,
  },
  {
    id: 'm100_e19',
    category: 'endless',
    title: 'Рекордный счёт (25 000)',
    description: 'Наберите не менее 25 000 очков за один забег в Бесконечном Рубеже.',
    target: 25000,
    icon: 'award',
    rewards: { crystals: 200, alloy: 215, techData: 85, plasma: 60, swarmCores: 1 },
    getCurrent: (_p, e) => e.bestScore || 0,
  },
  {
    id: 'm100_e20',
    category: 'endless',
    title: 'Золотая жила Бездны',
    description: 'Добудьте не менее 120 кристаллов за один забег в Бесконечном Рубеже.',
    target: 120,
    icon: 'gem',
    rewards: { crystals: 230, alloy: 240, techData: 95, plasma: 70, nanites: 55, swarmCores: 1 },
    getCurrent: (p, e) => getBestRunCrystals(p, e),
  },

  // =========================================================================
  // 6. КАМПАНИЯ АКТОВ 7–10 (+20 новых миссий, итого 150)
  // =========================================================================
  ...[
    { id: 'm150_c01', title: 'Прорыв в Осколки Горизонта', desc: 'Пройдите Сектор 61 (Акт 7).', target: 61, rew: { crystals: 160, swarmCores: 1, diamonds: 5 } },
    { id: 'm150_c02', title: 'Середина Акта 7', desc: 'Победите Приливного Дредноута в Секторе 65.', target: 65, rew: { crystals: 190, swarmCores: 1, diamonds: 8 } },
    { id: 'm150_c03', title: 'Покоритель Акта 7', desc: 'Пройдите Акт 7 «Осколки Горизонта» (Сектор 70).', target: 70, rew: { crystals: 280, swarmCores: 2, diamonds: 20 } },
    { id: 'm150_c04', title: 'Штурм Кузницы Роя', desc: 'Пройдите Сектор 71 (Акт 8).', target: 71, rew: { crystals: 190, swarmCores: 1, diamonds: 6 } },
    { id: 'm150_c05', title: 'Наковальня пробита', desc: 'Победите Титана Наковальни в Секторе 75.', target: 75, rew: { crystals: 220, swarmCores: 2, diamonds: 10 } },
    { id: 'm150_c06', title: 'Покоритель Акта 8', desc: 'Пройдите Акт 8 «Кузница Роя» (Сектор 80).', target: 80, rew: { crystals: 320, swarmCores: 3, diamonds: 25 } },
    { id: 'm150_c07', title: 'Порог Хроно-Сингулярности', desc: 'Пройдите Сектор 81 (Акт 9).', target: 81, rew: { crystals: 220, swarmCores: 2, diamonds: 8 } },
    { id: 'm150_c08', title: 'Властелин Замедления', desc: 'Победите Титана Замедления в Секторе 85.', target: 85, rew: { crystals: 260, swarmCores: 2, diamonds: 12 } },
    { id: 'm150_c09', title: 'Покоритель Акта 9', desc: 'Пройдите Акт 9 «Хроно-Сингулярность» (Сектор 90).', target: 90, rew: { crystals: 380, swarmCores: 3, diamonds: 30 } },
    { id: 'm150_c10', title: 'Авангард Вечности', desc: 'Пройдите Сектор 91 (Акт 10).', target: 91, rew: { crystals: 260, swarmCores: 2, diamonds: 10 } },
    { id: 'm150_c11', title: 'Сквозь Звездопад', desc: 'Победите Владыку Звездопада в Секторе 93.', target: 93, rew: { crystals: 290, swarmCores: 2, diamonds: 12 } },
    { id: 'm150_c12', title: 'Штурм Цитадели Омега', desc: 'Победите Цитадель Омега в Секторе 96.', target: 96, rew: { crystals: 340, swarmCores: 3, diamonds: 15 } },
    { id: 'm150_c13', title: 'Преддверие Апекса', desc: 'Пройдите Сектор 99 (Акт 10).', target: 99, rew: { crystals: 380, swarmCores: 3, diamonds: 20 } },
    { id: 'm150_c14', title: 'Легенда Предела Вечности', desc: 'Победите Апекса Вечности и завершите Сектор 100!', target: 100, rew: { crystals: 600, swarmCores: 6, diamonds: 50 } },
  ].map((x): Mission100Def => ({
    id: x.id,
    category: 'campaign',
    title: x.title,
    description: x.desc,
    target: x.target,
    icon: x.target % 10 === 0 ? 'crown' : 'trophy',
    rewards: x.rew,
    getCurrent: (p) => (p.clearedSectors || []).reduce((m, s) => Math.max(m, s), 0),
  })),
  ...[
    { id: 'm150_c15', title: 'Трофейный Арсенал 7–10 (2)', desc: 'Откройте 2 новые пушки за победу над Боссами Актов 7–10.', target: 2, diamonds: 8 },
    { id: 'm150_c16', title: 'Трофейный Арсенал 7–10 (5)', desc: 'Откройте 5 новых пушек за победу над Боссами Актов 7–10.', target: 5, diamonds: 15 },
    { id: 'm150_c17', title: 'Полная коллекция 7–10 (10)', desc: 'Соберите все 10 трофейных пушек Актов 7–10.', target: 10, diamonds: 35 },
  ].map((x): Mission100Def => ({
    id: x.id,
    category: 'campaign',
    title: x.title,
    description: x.desc,
    target: x.target,
    icon: 'sparkles',
    rewards: { crystals: 180 + x.target * 25, swarmCores: Math.ceil(x.target / 3), diamonds: x.diamonds },
    getCurrent: (p) => {
      const endgameIds: WeaponId[] = [
        'grav_impulsor', 'resonance_carbine', 'acid_sprayer', 'plasma_trident', 'inferno_rail',
        'chrono_rifle', 'phase_shotgun', 'void_annihilator', 'omega_star_gatling', 'eternity_blade',
      ];
      return endgameIds.filter((id) => (p.unlockedWeapons || []).includes(id)).length;
    },
  })),
  ...[
    { id: 'm150_c18', title: 'Гроза 70 Боссов', desc: 'Пройдите 70 уникальных секторов кампании.', target: 70, diamonds: 10 },
    { id: 'm150_c19', title: 'Гроза 85 Боссов', desc: 'Пройдите 85 уникальных секторов кампании.', target: 85, diamonds: 15 },
    { id: 'm150_c20', title: 'Повелитель 100 Секторов', desc: 'Зачистите все 100 секторов кампании.', target: 100, diamonds: 30 },
  ].map((x): Mission100Def => ({
    id: x.id,
    category: 'campaign',
    title: x.title,
    description: x.desc,
    target: x.target,
    icon: 'star',
    rewards: { crystals: 240, swarmCores: 2, diamonds: x.diamonds },
    getCurrent: (p) => (p.clearedSectors || []).length,
  })),

  // =========================================================================
  // 7. МАСТЕРСТВО, ФАТАЛИТИ И НОВЫЕ ВРАГИ (+15 миссий)
  // =========================================================================
  ...[
    { id: 'm150_m01', title: 'Коллекционер Фаталити (5)', desc: 'Увидьте 5 разных анимаций фаталити Боссов.', target: 5, diamonds: 6 },
    { id: 'm150_m02', title: 'Мастер Фаталити (10)', desc: 'Увидьте 10 разных анимаций фаталити Боссов.', target: 10, diamonds: 14 },
    { id: 'm150_m03', title: 'Легенда Фаталити (14)', desc: 'Увидьте 14 разных анимаций фаталити Боссов.', target: 14, diamonds: 25 },
  ].map((x): Mission100Def => ({
    id: x.id,
    category: 'campaign',
    title: x.title,
    description: x.desc,
    target: x.target,
    icon: 'flame',
    rewards: { crystals: 150 + x.target * 15, swarmCores: 2, diamonds: x.diamonds },
    getCurrent: (p) => (p.stats.seenFatalities || []).length,
  })),
  ...[
    { id: 'm150_m04', title: 'Охотник на Новую Угрозу (50)', desc: 'Уничтожьте 50 новых кораблей-врагов Актов 7–10.', target: 50, diamonds: 5 },
    { id: 'm150_m05', title: 'Истребитель Флотилии (250)', desc: 'Уничтожьте 250 новых кораблей-врагов Актов 7–10.', target: 250, diamonds: 10 },
    { id: 'm150_m06', title: 'Бич Горизонта (1 000)', desc: 'Уничтожьте 1 000 новых кораблей-врагов Актов 7–10.', target: 1000, diamonds: 18 },
    { id: 'm150_m07', title: 'Гроза Эндгейма (3 000)', desc: 'Уничтожьте 3 000 новых кораблей-врагов Актов 7–10.', target: 3000, diamonds: 25 },
  ].map((x): Mission100Def => ({
    id: x.id,
    category: 'campaign',
    title: x.title,
    description: x.desc,
    target: x.target,
    icon: 'crosshair',
    rewards: { crystals: 140, alloy: 160, swarmCores: 1, diamonds: x.diamonds },
    getCurrent: (p) => p.stats.act7to10EnemiesDefeated || 0,
  })),
  ...[
    { id: 'm150_m08', title: 'Охотник на Командиров (5)', desc: 'Уничтожьте 5 подвижных Мини-боссов.', target: 5, diamonds: 5 },
    { id: 'm150_m09', title: 'Гроза Командиров (20)', desc: 'Уничтожьте 20 подвижных Мини-боссов.', target: 20, diamonds: 12 },
    { id: 'm150_m10', title: 'Палач Мини-боссов (50)', desc: 'Уничтожьте 50 подвижных Мини-боссов.', target: 50, diamonds: 22 },
  ].map((x): Mission100Def => ({
    id: x.id,
    category: 'campaign',
    title: x.title,
    description: x.desc,
    target: x.target,
    icon: 'skull',
    rewards: { crystals: 180, techData: 90, swarmCores: 2, diamonds: x.diamonds },
    getCurrent: (p) => p.stats.miniBossesDefeated || 0,
  })),
  ...[
    { id: 'm150_m11', title: 'Мастер 4 линий (50 побед)', desc: 'Победите в 50 боях с безупречной обороной или 3 звёздами.', target: 50, diamonds: 10 },
    { id: 'm150_m12', title: 'Железный Периметр (150)', desc: 'Победите в 150 миссиях на 3 звезды.', target: 150, diamonds: 18 },
    { id: 'm150_m13', title: 'Совершенство 250 звёзд', desc: 'Наберите 250 звёзд в кампании.', target: 250, diamonds: 12 },
    { id: 'm150_m14', title: 'Совершенство 500 звёзд', desc: 'Наберите 500 звёзд в кампании.', target: 500, diamonds: 20 },
    { id: 'm150_m15', title: 'Абсолют 900 звёзд', desc: 'Наберите 900 звёзд в кампании (Акты 1–10).', target: 900, diamonds: 35 },
  ].map((x): Mission100Def => ({
    id: x.id,
    category: 'campaign',
    title: x.title,
    description: x.desc,
    target: x.target,
    icon: 'award',
    rewards: { crystals: 220, swarmCores: 2, diamonds: x.diamonds },
    getCurrent: (p) =>
      x.id === 'm150_m11' || x.id === 'm150_m12'
        ? Object.values(p.missionStars || {}).filter((s) => s >= 3).length
        : Object.values(p.missionStars || {}).reduce((acc, s) => acc + s, 0),
  })),

  // =========================================================================
  // 8. РАЗЛОМ ДНЯ, АЛМАЗНЫЕ КОНТРАКТЫ И ЭНДГЕЙМ (+15 миссий)
  // =========================================================================
  ...[
    { id: 'm150_d01', title: 'Первый Разлом дня', desc: 'Пройдите свой первый ежедневный «Разлом дня».', target: 1, diamonds: 5 },
    { id: 'm150_d02', title: 'Ветеран Разлома (5)', desc: 'Пройдите 5 ежедневных «Разломов дня».', target: 5, diamonds: 10 },
    { id: 'm150_d03', title: 'Покоритель Разлома (15)', desc: 'Пройдите 15 ежедневных «Разломов дня».', target: 15, diamonds: 20 },
    { id: 'm150_d04', title: 'Хранитель Разлома (30)', desc: 'Пройдите 30 ежедневных «Разломов дня».', target: 30, diamonds: 35 },
  ].map((x): Mission100Def => ({
    id: x.id,
    category: 'endless',
    title: x.title,
    description: x.desc,
    target: x.target,
    icon: 'zap',
    rewards: { crystals: 160 + x.target * 8, swarmCores: Math.min(4, Math.ceil(x.target / 5)), diamonds: x.diamonds },
    getCurrent: (p) => p.dailyRift?.totalCompleted || 0,
  })),
  ...[
    { id: 'm150_d05', title: 'Серия Разлома: 3 дня', desc: 'Выдержите серию из 3 дней подряд в «Разломе дня».', target: 3, diamonds: 8 },
    { id: 'm150_d06', title: 'Серия Разлома: 7 дней', desc: 'Выдержите серию из 7 дней подряд в «Разломе дня».', target: 7, diamonds: 18 },
    { id: 'm150_d07', title: 'Серия Разлома: 14 дней', desc: 'Выдержите серию из 14 дней подряд в «Разломе дня».', target: 14, diamonds: 35 },
  ].map((x): Mission100Def => ({
    id: x.id,
    category: 'endless',
    title: x.title,
    description: x.desc,
    target: x.target,
    icon: 'flame',
    rewards: { crystals: 200, swarmCores: 2, diamonds: x.diamonds },
    getCurrent: (p) => p.dailyRift?.streak || 0,
  })),
  ...[
    { id: 'm150_d08', title: 'Ежедневные контракты (3)', desc: 'Соберите 3 полных сундука Ежедневных контрактов (3/3).', target: 3, diamonds: 8 },
    { id: 'm150_d09', title: 'Ежедневные контракты (10)', desc: 'Соберите 10 полных сундуков Ежедневных контрактов (3/3).', target: 10, diamonds: 18 },
    { id: 'm150_d10', title: 'Ежедневные контракты (30)', desc: 'Соберите 30 полных сундуков Ежедневных контрактов (3/3).', target: 30, diamonds: 35 },
  ].map((x): Mission100Def => ({
    id: x.id,
    category: 'base',
    title: x.title,
    description: x.desc,
    target: x.target,
    icon: 'gem',
    rewards: { crystals: 150, alloy: 150, swarmCores: 1, diamonds: x.diamonds },
    getCurrent: (p) => p.stats.dailyContractsCompleted || 0,
  })),
  ...[
    { id: 'm150_d11', title: 'Алмазный запас (100 Алмазов)', desc: 'Накопите 100 Алмазов на балансе.', target: 100, diamonds: 10 },
    { id: 'm150_d12', title: 'Алмазная казна (300 Алмазов)', desc: 'Накопите 300 Алмазов на балансе.', target: 300, diamonds: 20 },
    { id: 'm150_d13', title: 'Сборщик Ядер Роя (25)', desc: 'Соберите 25 Ядер Роя на складе.', target: 25, diamonds: 10 },
    { id: 'm150_d14', title: 'Ветеран Осад (15)', desc: 'Отбейте 15 Осад Цитадели в экшн-режиме Обороны базы.', target: 15, diamonds: 15 },
    { id: 'm150_d15', title: 'Герой Цитадели (30 Осад)', desc: 'Отбейте 30 Осад Цитадели в экшн-режиме Обороны базы.', target: 30, diamonds: 30 },
  ].map((x): Mission100Def => ({
    id: x.id,
    category: x.id.endsWith('14') || x.id.endsWith('15') ? 'defense' : 'base',
    title: x.title,
    description: x.desc,
    target: x.target,
    icon: 'crown',
    rewards: { crystals: 220, swarmCores: 2, diamonds: x.diamonds },
    getCurrent: (p) =>
      x.id === 'm150_d11' || x.id === 'm150_d12'
        ? p.diamonds || 0
        : x.id === 'm150_d13'
          ? p.swarmCores || 0
          : p.stats.siegesWon || 0,
  })),
  {
    id: 'm150_reflex_daily',
    category: 'endless',
    title: 'Контракт Полигона: Реакция дня',
    description: 'Завершите Ежедневный спринт «Реакция дня» в Полигоне Реакции.',
    target: 1,
    icon: 'zap',
    rewards: { crystals: 45, alloy: 120, techData: 15 },
    getCurrent: (p) => (p.reflexMode?.dailySprint?.claimedDates?.length || 0),
  },
  {
    id: 'm150_reflex_stars10',
    category: 'endless',
    title: 'Контракт Полигона: Безупречность',
    description: 'Соберите 10 звёзд в испытаниях Полигона Реакции.',
    target: 10,
    icon: 'star',
    rewards: { crystals: 65, alloy: 160, techData: 22 },
    getCurrent: (p) =>
      Object.values(p.reflexMode?.levelRecords || {}).reduce((acc, r) => acc + (r?.bestStars || 0), 0),
  },
];

export interface Mission100Status {
  def: Mission100Def;
  current: number;
  completed: boolean;
  claimed: boolean;
  pct: number;
}

export function getMissions100Statuses(
  progress: PlayerProgress,
  endless: EndlessProgress
): Mission100Status[] {
  const claimedSet = new Set(progress.claimedMissions100 || []);
  return MISSIONS_100.map((def) => {
    const raw = Math.max(0, Math.floor(def.getCurrent(progress, endless)));
    const current = Math.min(def.target, raw);
    const completed = raw >= def.target;
    const claimed = claimedSet.has(def.id);
    const pct = Math.min(100, Math.round((current / Math.max(1, def.target)) * 100));
    return { def, current, completed, claimed, pct };
  });
}

export function getUnclaimedMissions100Count(
  progress: PlayerProgress,
  endless: EndlessProgress
): number {
  const claimedSet = new Set(progress.claimedMissions100 || []);
  let count = 0;
  for (const def of MISSIONS_100) {
    if (!claimedSet.has(def.id) && def.getCurrent(progress, endless) >= def.target) {
      count += 1;
    }
  }
  return count;
}
