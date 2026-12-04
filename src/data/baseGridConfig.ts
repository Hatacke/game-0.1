import {
  BaseGridItem,
  BaseState,
  BuildingId,
  ConsumableDef,
  ConsumableId,
  ExpeditionDef,
  ExpeditionId,
  GridCategory,
  GridStructureDef,
  GridStructureId,
  HeroPerkDef,
  HeroPostInfo,
  PlayerProgress,
  SupportHeroKind,
} from '../types/game';

import {
  BUILD_CATALOG_TABS,
  BuildCatalogTabDef,
  BuildCatalogTabId,
  EXPANSION_STAGES,
  ExpansionStageDef,
  GRID_SIZE,
  HqLimitDeltaItem,
  HqUpgradePreview,
  ResourceStorageCaps,
  getCatalogTabForCategory,
  getHqUpgradePreview,
  getMaxCountForHQ,
  getResourceStorageCaps,
  getStructureMaxCount,
  getStructureUnlockHint,
  getUnlockCcLevel,
  getUnlockedBounds,
  isCellUnlocked,
} from './baseHqProgression';

export {
  BUILD_CATALOG_TABS,
  EXPANSION_STAGES,
  GRID_SIZE,
  getCatalogTabForCategory,
  getHqUpgradePreview,
  getMaxCountForHQ,
  getResourceStorageCaps,
  getStructureMaxCount,
  getStructureUnlockHint,
  getUnlockCcLevel,
  getUnlockedBounds,
  isCellUnlocked,
};
export type {
  BuildCatalogTabDef,
  BuildCatalogTabId,
  ExpansionStageDef,
  HqLimitDeltaItem,
  HqUpgradePreview,
  ResourceStorageCaps,
};

export const OVERCLOCK_DURATION_MS = 60 * 60 * 1000; // 1 hour real-time overclock
export const ALLOY_TO_PLASMA_COST = 35;
export const ALLOY_TO_PLASMA_YIELD = 10;

export interface OnboardingTaskDef {
  id: string;
  step: number;
  title: string;
  hint: string;
  alloyReward: number;
  structureToPlace?: GridStructureId;
  isComplete: (gridItems: BaseGridItem[]) => boolean;
}

export const ONBOARDING_TASKS: OnboardingTaskDef[] = [
  {
    id: 'build_reactor',
    step: 1,
    title: 'Построй Энергореактор',
    hint: 'Даст +6 МВт энергии для защитных башен и лабораторий.',
    alloyReward: 25,
    structureToPlace: 'energy_reactor',
    isComplete: (items) => items.some((i) => i.defId === 'energy_reactor'),
  },
  {
    id: 'build_turret',
    step: 2,
    title: 'Поставь Турельный Периметр',
    hint: 'Защищает базу с дистанции и помогает в Осадах.',
    alloyReward: 25,
    structureToPlace: 'turret_perimeter',
    isComplete: (items) => items.some((i) => i.defId === 'turret_perimeter'),
  },
  {
    id: 'build_walls',
    step: 3,
    title: 'Возведи 4 Энергостены',
    hint: 'Направляй волны Роя в сектор обстрела турелей.',
    alloyReward: 30,
    structureToPlace: 'energy_wall',
    isComplete: (items) => items.filter((i) => i.defId === 'energy_wall').length >= 4,
  },
  {
    id: 'build_lab',
    step: 4,
    title: 'Открой Лабораторию Синтеза',
    hint: 'Разблокирует дерево технологий и синтез новых навыков.',
    alloyReward: 35,
    structureToPlace: 'synthesis_lab',
    isComplete: (items) => items.some((i) => i.defId === 'synthesis_lab'),
  },
];

export const GRID_CATEGORIES: Array<{ id: GridCategory; label: string }> = [
  { id: 'economy', label: 'Экономика' },
  { id: 'defense', label: 'Оборона' },
  { id: 'walls', label: 'Стены и ловушки' },
  { id: 'infrastructure', label: 'Инфраструктура' },
  { id: 'heroes', label: 'Герои' },
];

export type BaseHeaderResourceId =
  | 'alloy'
  | 'techData'
  | 'plasma'
  | 'nanites'
  | 'swarmCores'
  | 'energy';

export const RESOURCE_HINTS: Array<{
  id: BaseHeaderResourceId;
  name: string;
  source: string;
  usage: string;
  accent: string;
}> = [
  {
    id: 'alloy',
    name: 'Сплав',
    source: 'Заводы Сплавов (пассивно и офлайн), миссии, экспедиции и Оборона Базы.',
    usage: 'Постройка и улучшение всех зданий, стен и турелей.',
    accent: '#F59E0B',
  },
  {
    id: 'techData',
    name: 'Техноданные',
    source: 'Оборона Базы, экспедиции дронов и капсулы данных.',
    usage: 'Синтез активных навыков в Лаборатории и ковка орудий.',
    accent: '#A78BFA',
  },
  {
    id: 'plasma',
    name: 'Квантовая плазма',
    source: 'Синтезатор Плазмы, переработка Сплава и экспедиции.',
    usage: 'Разгон зданий (+50% добычи), крафт расходников и высокие уровни.',
    accent: '#38BDF8',
  },
  {
    id: 'nanites',
    name: 'Наниты',
    source: 'Нано-инкубатор, Оборона Базы и экспедиции дронов.',
    usage: 'Крафт тактических расходников в Цехе и ремонт укреплений.',
    accent: '#34D399',
  },
  {
    id: 'swarmCores',
    name: 'Ядра Роя',
    source: 'Боссы каждых 3-х уровней Обороны Базы и глубокие экспедиции.',
    usage: 'Выбор уникальной Специализации зданий на 5-м уровне.',
    accent: '#F43F5E',
  },
  {
    id: 'energy',
    name: 'Энергия (МВт)',
    source: 'Базовая сеть (16 МВт), Штаб (+10 МВт/ур.) и Энергореакторы (+25 МВт/ур.).',
    usage: 'Питание заводов, складов, лабораторий и оборонительных башен.',
    accent: '#22D3EE',
  },
];

export const GRID_STRUCTURES: GridStructureDef[] = [
  // ==================== А. ЦЕНТР И ЭКОНОМИКА ====================
  {
    id: 'command_center',
    category: 'economy',
    name: 'Командный Центр',
    shortName: 'Штаб',
    role: 'Главное ядро Цитадели (3×3)',
    description:
      'Определяет лимит зданий, стен и их макс. уровень (до 15). Даёт +5% ОЗ «Бастиону» и +10 МВт энергии за уровень. Если разрушен в Обороне Базы — поражение.',
    bonusPerLevelLabel: '+5% ОЗ Бастиона · +10 МВт/ур.',
    accent: '#2DD4BF',
    size: 3,
    maxLevel: 15,
    baseAlloyCost: 30,
    alloyCostStep: 25,
    baseCrystalCost: 18,
    crystalCostStep: 14,
    plasmaCostFromLevel: 5,
    basePlasmaCost: 8,
    plasmaCostStep: 6,
    energyPerLevel: -10,
    hpBase: 520,
    hpPerLevel: 130,
    overclockPlasmaCost: 12,
    syncsBuildingId: 'command_center',
    specializations: [
      {
        id: 'a',
        name: 'Цитадель-Форт',
        effectSummary: '+40% ОЗ штаба и встроенная импульсная турель',
        coreCost: 1,
      },
      {
        id: 'b',
        name: 'Штаб Логистики',
        effectSummary: '+15% выработки Сплава, Плазмы и Нанитов всей базы',
        coreCost: 1,
      },
    ],
  },
  {
    id: 'alloy_factory',
    category: 'economy',
    name: 'Завод Сплавов',
    shortName: 'Завод',
    role: 'Пассивная добыча Сплава',
    description:
      'Переплавляет обломки Роя в Сплав в реальном времени (включая офлайн). Лимит растёт со Штабом до 5 заводов.',
    bonusPerLevelLabel: '+8 Сплава/ч · +48 буфер (6ч)',
    accent: '#F59E0B',
    size: 2,
    maxLevel: 15,
    baseAlloyCost: 18,
    alloyCostStep: 14,
    baseCrystalCost: 10,
    crystalCostStep: 10,
    plasmaCostFromLevel: 6,
    basePlasmaCost: 6,
    plasmaCostStep: 4,
    energyPerLevel: 1,
    hpBase: 190,
    hpPerLevel: 45,
    overclockPlasmaCost: 8,
    syncsBuildingId: 'alloy_factory',
    specializations: [
      {
        id: 'a',
        name: 'Гиперпечь',
        effectSummary: '+40% к скорости добычи Сплава',
        coreCost: 1,
      },
      {
        id: 'b',
        name: 'Титановый бункер',
        effectSummary: '+75% к ёмкости буфера и +45% к ОЗ завода',
        coreCost: 1,
      },
    ],
  },
  {
    id: 'energy_reactor',
    category: 'economy',
    name: 'Энергореактор',
    shortName: 'Реактор',
    role: 'Питание МВт и Овердрайв',
    description:
      'Обеспечивает базу энергией (+25 МВт/ур.) для всех турелей и цехов, ускоряет заряд Овердрайва в бою. До 6 шт. на 15 ур. Штаба.',
    bonusPerLevelLabel: '+25 МВт · +3% заряд Овердрайва',
    accent: '#38BDF8',
    size: 2,
    maxLevel: 15,
    baseAlloyCost: 20,
    alloyCostStep: 15,
    baseCrystalCost: 12,
    crystalCostStep: 10,
    plasmaCostFromLevel: 6,
    basePlasmaCost: 6,
    plasmaCostStep: 4,
    energyPerLevel: -25,
    hpBase: 200,
    hpPerLevel: 45,
    overclockPlasmaCost: 9,
    syncsBuildingId: 'energy_reactor',
    specializations: [
      {
        id: 'a',
        name: 'Магнитный контур',
        effectSummary: '+20 дополнительных МВт энергии базы',
        coreCost: 1,
      },
      {
        id: 'b',
        name: 'Боевой конденсатор',
        effectSummary: '+6% к скорости набора Овердрайва в бою',
        coreCost: 1,
      },
    ],
  },
  {
    id: 'plasma_synthesizer',
    category: 'economy',
    name: 'Синтезатор Плазмы',
    shortName: 'Плазма',
    role: 'Добыча Квантовой плазмы',
    description:
      'Пассивно генерирует Квантовую плазму и позволяет вручную перерабатывать излишки Сплава в Плазму. До 4 шт.',
    bonusPerLevelLabel: '+3 Плазмы/ч · +18 буфер (6ч)',
    accent: '#0EA5E9',
    size: 2,
    maxLevel: 15,
    baseAlloyCost: 26,
    alloyCostStep: 18,
    baseCrystalCost: 14,
    crystalCostStep: 11,
    plasmaCostFromLevel: 6,
    basePlasmaCost: 6,
    plasmaCostStep: 5,
    energyPerLevel: 2,
    hpBase: 185,
    hpPerLevel: 42,
    overclockPlasmaCost: 8,
    specializations: [
      {
        id: 'a',
        name: 'Квантовый каскад',
        effectSummary: '+45% к пассивной добыче Плазмы',
        coreCost: 1,
      },
      {
        id: 'b',
        name: 'Плотный крекинг',
        effectSummary: '+50% Плазмы при переработке Сплава',
        coreCost: 1,
      },
    ],
  },
  {
    id: 'nano_incubator',
    category: 'economy',
    name: 'Нано-инкубатор',
    shortName: 'Наниты',
    role: 'Добыча Нанитов и регенерация',
    description:
      'Выращивает Наниты (офлайн) и во время Обороны Базы периодически чинит постройки и стены Цитадели. До 3 шт.',
    bonusPerLevelLabel: '+4 Нанитов/ч · +24 буфер (6ч)',
    accent: '#10B981',
    size: 2,
    maxLevel: 15,
    baseAlloyCost: 24,
    alloyCostStep: 17,
    baseCrystalCost: 14,
    crystalCostStep: 11,
    plasmaCostFromLevel: 5,
    basePlasmaCost: 5,
    plasmaCostStep: 4,
    energyPerLevel: 2,
    hpBase: 195,
    hpPerLevel: 45,
    overclockPlasmaCost: 8,
    specializations: [
      {
        id: 'a',
        name: 'Био-реактор',
        effectSummary: '+45% к выработке Нанитов',
        coreCost: 1,
      },
      {
        id: 'b',
        name: 'Ремонтный купол',
        effectSummary: 'Удвоенное восстановление ОЗ зданий в Обороне',
        coreCost: 1,
      },
    ],
  },
  {
    id: 'diamond_mine',
    category: 'economy',
    name: 'Шахта алмазов',
    shortName: 'Алмазы',
    role: 'Добыча Алмазов (офлайн)',
    description:
      'Глубокая буровая шахта, добывающая Алмазы в реальном времени (включая офлайн). Вместимость — до 3 дней добычи. Лимит: 1 шт. Открывается после прохождения Акта I.',
    bonusPerLevelLabel: 'Ур.1: 1/д · Ур.2: 3/д · Ур.3: 6/д · Ур.4: 11/д · Ур.5: 21/д',
    accent: '#38BDF8',
    size: 2,
    maxLevel: 5,
    baseAlloyCost: 0,
    alloyCostStep: 0,
    baseCrystalCost: 0,
    crystalCostStep: 0,
    energyPerLevel: 0,
    hpBase: 320,
    hpPerLevel: 90,
    overclockPlasmaCost: 15,
    specializations: [
      {
        id: 'a',
        name: 'Квантовый бур',
        effectSummary: 'Укрепляет корпус шахты (+35% ОЗ в Обороне)',
        coreCost: 1,
      },
      {
        id: 'b',
        name: 'Крио-хранилище',
        effectSummary: 'Дополнительная защита бурового ствола',
        coreCost: 1,
      },
    ],
  },
  {
    id: 'alloy_storage',
    category: 'economy',
    name: 'Склад Сплавов',
    shortName: 'Склад Спл.',
    role: 'Расширение хранилища и буфера Сплава',
    description:
      'Бронированный грузовой терминал: увеличивает макс. запас Сплава (+650/+380 за ур.) и офлайн-буфер заводов.',
    bonusPerLevelLabel: '+650 склад · +80 офлайн-буфер/ур.',
    accent: '#FBBF24',
    size: 2,
    maxLevel: 15,
    baseAlloyCost: 20,
    alloyCostStep: 14,
    baseCrystalCost: 10,
    crystalCostStep: 8,
    plasmaCostFromLevel: 7,
    basePlasmaCost: 4,
    plasmaCostStep: 3,
    energyPerLevel: 1,
    hpBase: 250,
    hpPerLevel: 55,
    overclockPlasmaCost: 6,
    specializations: [
      {
        id: 'a',
        name: 'Авто-сортировщик',
        effectSummary: '+10% к общей добыче Сплава на базе',
        coreCost: 1,
      },
      {
        id: 'b',
        name: 'Усиленный отсек',
        effectSummary: '+40% к вместимости склада и +35% к ОЗ',
        coreCost: 1,
      },
    ],
  },
  {
    id: 'plasma_storage',
    category: 'economy',
    name: 'Хранилище Плазмы',
    shortName: 'Бак Плазмы',
    role: 'Магнитные резервуары Квантовой плазмы',
    description:
      'Крио-цистерны с магнитным полем: расширяют лимит Квантовой плазмы (+200/+125 за ур.) и офлайн-буфер синтезаторов.',
    bonusPerLevelLabel: '+200 склад · +30 офлайн-буфер/ур.',
    accent: '#38BDF8',
    size: 2,
    maxLevel: 15,
    baseAlloyCost: 22,
    alloyCostStep: 15,
    baseCrystalCost: 12,
    crystalCostStep: 9,
    plasmaCostFromLevel: 7,
    basePlasmaCost: 5,
    plasmaCostStep: 3,
    energyPerLevel: 1,
    hpBase: 220,
    hpPerLevel: 48,
    overclockPlasmaCost: 6,
    specializations: [
      {
        id: 'a',
        name: 'Крио-конденсат',
        effectSummary: '+10% к выработке Квантовой плазмы',
        coreCost: 1,
      },
      {
        id: 'b',
        name: 'Сверхсжатие',
        effectSummary: '+40% к объёму хранилища Плазмы',
        coreCost: 1,
      },
    ],
  },
  {
    id: 'nanite_bunker',
    category: 'economy',
    name: 'Бункер Нанитов',
    shortName: 'Бункер Нан.',
    role: 'Герметичное хранилище Нанитов',
    description:
      'Стерильный крио-бункер: повышает максимальный запас Нанитов (+240/+145 за ур.) и офлайн-буфер инкубаторов.',
    bonusPerLevelLabel: '+240 склад · +40 офлайн-буфер/ур.',
    accent: '#34D399',
    size: 2,
    maxLevel: 15,
    baseAlloyCost: 22,
    alloyCostStep: 15,
    baseCrystalCost: 12,
    crystalCostStep: 9,
    plasmaCostFromLevel: 7,
    basePlasmaCost: 5,
    plasmaCostStep: 3,
    energyPerLevel: 1,
    hpBase: 235,
    hpPerLevel: 52,
    overclockPlasmaCost: 6,
    specializations: [
      {
        id: 'a',
        name: 'Активная матрица',
        effectSummary: '+10% к выработке Нанитов на базе',
        coreCost: 1,
      },
      {
        id: 'b',
        name: 'Глубокий стазис',
        effectSummary: '+40% к вместимости бункера Нанитов',
        coreCost: 1,
      },
    ],
  },

  // ==================== Б. ИНФРАСТРУКТУРА ====================
  {
    id: 'synthesis_lab',
    category: 'infrastructure',
    name: 'Лаборатория Синтеза',
    shortName: 'Лаборатория',
    role: 'Древо 33 технологий навыков',
    description:
      'Открывает тиры способностей (Тир 1–5) для синтеза за Техноданные и Сплав.',
    bonusPerLevelLabel: 'Тиры навыков (1–5)',
    accent: '#A78BFA',
    size: 2,
    maxLevel: 15,
    baseAlloyCost: 22,
    alloyCostStep: 18,
    baseCrystalCost: 15,
    crystalCostStep: 12,
    plasmaCostFromLevel: 6,
    basePlasmaCost: 6,
    plasmaCostStep: 5,
    energyPerLevel: 2,
    hpBase: 210,
    hpPerLevel: 48,
    overclockPlasmaCost: 9,
    syncsBuildingId: 'synthesis_lab',
    specializations: [
      {
        id: 'a',
        name: 'Нейро-оптимизация',
        effectSummary: '+15% к урону и темпу Героя в Обороне',
        coreCost: 1,
      },
      {
        id: 'b',
        name: 'Архивный декодер',
        effectSummary: '+20% Техноданных за Оборону Базы',
        coreCost: 1,
      },
    ],
  },
  {
    id: 'expedition_hangar',
    category: 'infrastructure',
    name: 'Ангар Экспедиций',
    shortName: 'Ангар',
    role: 'Автономные вылазки дронов',
    description:
      'Открывает автономные вылазки дронов за ресурсами. До 4 слотов (ур. 1 / 3 / 6 / 10). На макс. ур. 10 открывается элитная экспедиция за Алмаз.',
    bonusPerLevelLabel: 'До 4 слотов · ур. 10 — Алмаз',
    accent: '#34D399',
    size: 2,
    maxLevel: 10,
    baseAlloyCost: 24,
    alloyCostStep: 18,
    baseCrystalCost: 14,
    crystalCostStep: 11,
    plasmaCostFromLevel: 6,
    basePlasmaCost: 6,
    plasmaCostStep: 5,
    energyPerLevel: 1,
    hpBase: 210,
    hpPerLevel: 48,
    overclockPlasmaCost: 10,
    specializations: [
      {
        id: 'a',
        name: 'Грузовые трюмы',
        effectSummary: '+30% ко всем наградам экспедиций',
        coreCost: 1,
      },
      {
        id: 'b',
        name: 'Форсажные крылья',
        effectSummary: 'Сокращает длительность экспедиций на 25%',
        coreCost: 1,
      },
    ],
  },
  {
    id: 'consumables_workshop',
    category: 'infrastructure',
    name: 'Цех Расходников',
    shortName: 'Цех',
    role: 'Крафт тактических зарядов',
    description:
      'Позволяет собирать одноразовые боевые предметы за Наниты и Плазму для применения в Обороне Базы.',
    bonusPerLevelLabel: '4 типа расходников · скидка крафта',
    accent: '#FBBF24',
    size: 2,
    maxLevel: 15,
    baseAlloyCost: 22,
    alloyCostStep: 16,
    baseCrystalCost: 14,
    crystalCostStep: 10,
    plasmaCostFromLevel: 6,
    basePlasmaCost: 5,
    plasmaCostStep: 4,
    energyPerLevel: 1,
    hpBase: 200,
    hpPerLevel: 44,
    overclockPlasmaCost: 8,
    specializations: [
      {
        id: 'a',
        name: 'Эконом-линия',
        effectSummary: '-25% стоимости крафта расходников',
        coreCost: 1,
      },
      {
        id: 'b',
        name: 'Боевой катализатор',
        effectSummary: '+35% к длительности и мощи расходников',
        coreCost: 1,
      },
    ],
  },
  {
    id: 'weapon_forge',
    category: 'infrastructure',
    name: 'Оружейная Кузница',
    shortName: 'Кузница',
    role: 'Чертежи орудий (Ур. 1–10) и крит-калибровка',
    description:
      'Каждый уровень Кузницы (с 1-го по 10-й) автоматически открывает новое оружие в Арсенале и повышает базовый шанс крита Героя (+2% за уровень).',
    bonusPerLevelLabel: '+2% крит-шанса · 1 пушка за уровень',
    accent: '#FB923C',
    size: 2,
    maxLevel: 15,
    baseAlloyCost: 26,
    alloyCostStep: 18,
    baseCrystalCost: 16,
    crystalCostStep: 12,
    plasmaCostFromLevel: 6,
    basePlasmaCost: 7,
    plasmaCostStep: 5,
    energyPerLevel: 2,
    hpBase: 215,
    hpPerLevel: 50,
    overclockPlasmaCost: 9,
    syncsBuildingId: 'weapon_forge',
    specializations: [
      {
        id: 'a',
        name: 'Калибровка стволов',
        effectSummary: '+20% к урону всех турелей базы',
        coreCost: 1,
      },
      {
        id: 'b',
        name: 'Пробойная матрица',
        effectSummary: '+25% к крит-урону Героя и башен',
        coreCost: 1,
      },
    ],
  },
  {
    id: 'radar_array',
    category: 'infrastructure',
    name: 'Радарный Массив',
    shortName: 'Радар',
    role: 'Наведение турелей и Техноданные',
    description:
      'Увеличивает шанс редких объектов в кампании (+4%), приток Техноданных (+10%) и дальность турелей базы.',
    bonusPerLevelLabel: '+4% объектов · +10% Техноданных',
    accent: '#14B8A6',
    size: 1,
    maxLevel: 15,
    baseAlloyCost: 20,
    alloyCostStep: 15,
    baseCrystalCost: 12,
    crystalCostStep: 10,
    plasmaCostFromLevel: 6,
    basePlasmaCost: 5,
    plasmaCostStep: 4,
    energyPerLevel: 1,
    hpBase: 190,
    hpPerLevel: 44,
    overclockPlasmaCost: 8,
    syncsBuildingId: 'radar_array',
    specializations: [
      {
        id: 'a',
        name: 'Дальний луч',
        effectSummary: '+20% дальности всех оборонительных башен',
        coreCost: 1,
      },
      {
        id: 'b',
        name: 'Целеуказатель',
        effectSummary: 'Враги на сетке получают +15% входящего урона',
        coreCost: 1,
      },
    ],
  },

  // ==================== В. ОБОРОНА ====================
  {
    id: 'turret_perimeter',
    category: 'defense',
    name: 'Турельный Периметр',
    shortName: 'Турель',
    role: 'Скорострельная башня сдвоенного калибра',
    description:
      'Ведёт плотный автоматический огонь по наступающему Рою в среднем радиусе. Укрепляет турели в кампании. До 6 шт.',
    bonusPerLevelLabel: 'Дальность 4.0 кл. · высокий темп',
    accent: '#FB7185',
    size: 2,
    maxLevel: 15,
    baseAlloyCost: 22,
    alloyCostStep: 16,
    baseCrystalCost: 12,
    crystalCostStep: 10,
    plasmaCostFromLevel: 6,
    basePlasmaCost: 6,
    plasmaCostStep: 4,
    energyPerLevel: 2,
    hpBase: 265,
    hpPerLevel: 60,
    isTurret: true,
    attackRange: 4.0,
    attackDamage: 18,
    attackRate: 2.35,
    overclockPlasmaCost: 9,
    syncsBuildingId: 'turret_perimeter',
    specializations: [
      {
        id: 'a',
        name: 'Сдвоенный Вулкан',
        effectSummary: '+45% к скорострельности турели',
        coreCost: 1,
      },
      {
        id: 'b',
        name: 'Бронебойные иглы',
        effectSummary: '+50% урона и игнорирование 60% брони',
        coreCost: 1,
      },
    ],
  },
  {
    id: 'mortar_battery',
    category: 'defense',
    name: 'Осадная Мортира',
    shortName: 'Мортира',
    role: 'Тяжёлый AoE-обстрел плотных групп',
    description:
      'Выпускает плазменные снаряды по навесной дуге, накрывающие скопления Роя мощной взрывной волной. До 3 шт.',
    bonusPerLevelLabel: 'Дальность 5.8 кл. · взрыв по площади',
    accent: '#F97316',
    size: 2,
    maxLevel: 15,
    baseAlloyCost: 28,
    alloyCostStep: 21,
    baseCrystalCost: 16,
    crystalCostStep: 12,
    plasmaCostFromLevel: 4,
    basePlasmaCost: 7,
    plasmaCostStep: 5,
    energyPerLevel: 2,
    hpBase: 270,
    hpPerLevel: 62,
    isTurret: true,
    attackRange: 5.8,
    attackDamage: 56,
    attackRate: 0.56,
    splashRadius: 1.55,
    overclockPlasmaCost: 11,
    specializations: [
      {
        id: 'a',
        name: 'Кластерный залп',
        effectSummary: '+45% радиуса взрыва и отбрасывание врагов',
        coreCost: 2,
      },
      {
        id: 'b',
        name: 'Термитные снаряды',
        effectSummary: 'Замедляет поражённых врагов и наносит +35% урона',
        coreCost: 2,
      },
    ],
  },
  {
    id: 'laser_tower',
    category: 'defense',
    name: 'Лучевая Башня',
    shortName: 'Лазер',
    role: 'Прицельный пробивной луч с разгоном',
    description:
      'Сфокусированный эмиттер с высокой дальностью и нарастающим уроном по одиночной бронированной цели. До 3 шт.',
    bonusPerLevelLabel: 'Дальность 5.0 кл. · мощный луч',
    accent: '#E879F9',
    size: 2,
    maxLevel: 15,
    unlockCcLevel: 2,
    baseAlloyCost: 28,
    alloyCostStep: 20,
    baseCrystalCost: 16,
    crystalCostStep: 12,
    plasmaCostFromLevel: 4,
    basePlasmaCost: 6,
    plasmaCostStep: 5,
    energyPerLevel: 3,
    hpBase: 255,
    hpPerLevel: 58,
    isTurret: true,
    attackRange: 5.0,
    attackDamage: 40,
    attackRate: 0.98,
    overclockPlasmaCost: 10,
    specializations: [
      {
        id: 'a',
        name: 'Призменный сплит',
        effectSummary: 'Луч поражает дополнительно до 2 целей рядом',
        coreCost: 2,
      },
      {
        id: 'b',
        name: 'Испепелитель',
        effectSummary: '+60% урона по Элите и Боссам',
        coreCost: 2,
      },
    ],
  },
  {
    id: 'cryo_tower',
    category: 'defense',
    name: 'Крио-башня',
    shortName: 'Крио',
    role: 'Массовое замораживание и контроль волн',
    description:
      'Излучает импульс абсолютного холода, замедляя все отряды Роя в радиусе 4.0 кл. на 48%. Открывается на Штабе Ур. 3.',
    bonusPerLevelLabel: 'Дальность 4.0 кл. · замедление -48%',
    accent: '#38BDF8',
    size: 2,
    maxLevel: 15,
    unlockCcLevel: 3,
    baseAlloyCost: 30,
    alloyCostStep: 20,
    baseCrystalCost: 18,
    crystalCostStep: 12,
    plasmaCostFromLevel: 4,
    basePlasmaCost: 6,
    plasmaCostStep: 5,
    energyPerLevel: 2,
    hpBase: 265,
    hpPerLevel: 60,
    isTurret: true,
    attackRange: 4.0,
    attackDamage: 24,
    attackRate: 0.9,
    splashRadius: 1.65,
    overclockPlasmaCost: 10,
    specializations: [
      {
        id: 'a',
        name: 'Вечная мерзлота',
        effectSummary: 'Замедляет врагов до 65% на 4.5 сек.',
        coreCost: 2,
      },
      {
        id: 'b',
        name: 'Ледяной хруст',
        effectSummary: 'Замороженные враги получают +20% входящего урона',
        coreCost: 2,
      },
    ],
  },
  {
    id: 'flame_bunker',
    category: 'defense',
    name: 'Огнемётный ДОТ',
    shortName: 'Огнемёт',
    role: 'Конусное пламя против роев (ближний бой)',
    description:
      'Тяжёлый дот с топливными баками: сжигает все цели в широком конусе 2.9 кл. и накладывает ожог. Штаб Ур. 4.',
    bonusPerLevelLabel: 'Дальность 2.9 кл. · конус пламени + ожог',
    accent: '#FB923C',
    size: 2,
    maxLevel: 15,
    unlockCcLevel: 4,
    baseAlloyCost: 32,
    alloyCostStep: 22,
    baseCrystalCost: 18,
    crystalCostStep: 13,
    plasmaCostFromLevel: 4,
    basePlasmaCost: 7,
    plasmaCostStep: 5,
    energyPerLevel: 2,
    hpBase: 340,
    hpPerLevel: 76,
    isTurret: true,
    attackRange: 2.9,
    attackDamage: 22,
    attackRate: 2.8,
    overclockPlasmaCost: 10,
    specializations: [
      {
        id: 'a',
        name: 'Напалмовая струя',
        effectSummary: '+30% дальности конуса и усиленный ожог',
        coreCost: 2,
      },
      {
        id: 'b',
        name: 'Броневой купол',
        effectSummary: '+50% ОЗ ДОТа и замедление в огне',
        coreCost: 2,
      },
    ],
  },
  {
    id: 'rail_tower',
    category: 'defense',
    name: 'Рельсовая башня',
    shortName: 'Рельсотрон',
    role: 'Сверхдальний снайпер-пробойник по Боссам',
    description:
      'Двухрельсовая электромагнитная пушка: бьёт на 7.2 кл., пронзает до 3 врагов и наносит +35% урона по щитам и Боссам. Штаб Ур. 5.',
    bonusPerLevelLabel: 'Дальность 7.2 кл. · пробив щитов и Боссов',
    accent: '#60A5FA',
    size: 2,
    maxLevel: 15,
    unlockCcLevel: 5,
    baseAlloyCost: 42,
    alloyCostStep: 26,
    baseCrystalCost: 22,
    crystalCostStep: 15,
    plasmaCostFromLevel: 5,
    basePlasmaCost: 8,
    plasmaCostStep: 6,
    energyPerLevel: 3,
    hpBase: 260,
    hpPerLevel: 58,
    isTurret: true,
    attackRange: 7.2,
    attackDamage: 92,
    attackRate: 0.52,
    overclockPlasmaCost: 11,
    specializations: [
      {
        id: 'a',
        name: 'Магнитный гиперразгон',
        effectSummary: '+25% скорострельности и пробив до 5 целей',
        coreCost: 2,
      },
      {
        id: 'b',
        name: 'Титан-киллер',
        effectSummary: '+55% урона по Джаггернаутам и Боссам',
        coreCost: 2,
      },
    ],
  },
  {
    id: 'tesla_coil',
    category: 'defense',
    name: 'Тесла-катушка',
    shortName: 'Тесла',
    role: 'Цепная молния по нескольким врагам',
    description:
      'Высоковольтная башня с медными обмотками: бьёт разрядом, перескакивающим по цепочке до 4 врагов, сбивая щиты. Штаб Ур. 5.',
    bonusPerLevelLabel: 'Дальность 4.2 кл. · цепь до 4 целей',
    accent: '#22D3EE',
    size: 2,
    maxLevel: 15,
    unlockCcLevel: 5,
    baseAlloyCost: 38,
    alloyCostStep: 24,
    baseCrystalCost: 20,
    crystalCostStep: 14,
    plasmaCostFromLevel: 5,
    basePlasmaCost: 8,
    plasmaCostStep: 5,
    energyPerLevel: 3,
    hpBase: 265,
    hpPerLevel: 60,
    isTurret: true,
    attackRange: 4.2,
    attackDamage: 38,
    attackRate: 1.15,
    overclockPlasmaCost: 11,
    specializations: [
      {
        id: 'a',
        name: 'Дуговой каскад',
        effectSummary: 'Молния поражает до 6 целей с меньшим падением урона',
        coreCost: 2,
      },
      {
        id: 'b',
        name: 'Шоковый разряд',
        effectSummary: 'Оглушает каждую 3-ю поражённую цель на 0.7с',
        coreCost: 2,
      },
    ],
  },
  {
    id: 'early_warning_radar',
    category: 'defense',
    name: 'Радар Раннего Оповещения',
    shortName: 'Такт. радар',
    role: '+10% дальности всех башен и ранний прорыв',
    description:
      'Тактическая РЛС: увеличивает дальность всех турелей базы на +10% и заранее подсвечивает точки прорыва Роя. Штаб Ур. 6.',
    bonusPerLevelLabel: '+10% дальности турелей · +1.2с телеграф',
    accent: '#2DD4BF',
    size: 2,
    maxLevel: 15,
    unlockCcLevel: 6,
    baseAlloyCost: 36,
    alloyCostStep: 22,
    baseCrystalCost: 18,
    crystalCostStep: 12,
    plasmaCostFromLevel: 6,
    basePlasmaCost: 7,
    plasmaCostStep: 5,
    energyPerLevel: 2,
    hpBase: 250,
    hpPerLevel: 56,
    overclockPlasmaCost: 9,
    specializations: [
      {
        id: 'a',
        name: 'Спутниковый захват',
        effectSummary: 'Удваивает бонус дальности турелей (+20%)',
        coreCost: 2,
      },
      {
        id: 'b',
        name: 'Анализатор уязвимостей',
        effectSummary: '+12% к шансу крита всех башен на сетке',
        coreCost: 2,
      },
    ],
  },
  {
    id: 'overclock_tower',
    category: 'defense',
    name: 'Генератор Разгона',
    shortName: 'Разгон',
    role: '+15% темпа стрельбы башням в радиусе 4 кл.',
    description:
      'Тактический резонатор: ускоряет перезарядку всех турелей в радиусе 4 клеток на +15% (+1.5% за уровень). Штаб Ур. 7.',
    bonusPerLevelLabel: 'Аура 4.0 кл. · +15% темп огня',
    accent: '#FACC15',
    size: 2,
    maxLevel: 15,
    unlockCcLevel: 7,
    baseAlloyCost: 44,
    alloyCostStep: 25,
    baseCrystalCost: 22,
    crystalCostStep: 14,
    plasmaCostFromLevel: 7,
    basePlasmaCost: 9,
    plasmaCostStep: 6,
    energyPerLevel: 2,
    hpBase: 260,
    hpPerLevel: 58,
    overclockPlasmaCost: 10,
    specializations: [
      {
        id: 'a',
        name: 'Широкий импульс',
        effectSummary: 'Радиус ауры увеличен до 5.2 клеток',
        coreCost: 2,
      },
      {
        id: 'b',
        name: 'Форсажный контур',
        effectSummary: 'Бонус темпа стрельбы увеличен до +28%',
        coreCost: 2,
      },
    ],
  },
  {
    id: 'inferno_emitter',
    category: 'defense',
    name: 'Излучатель «Инферно»',
    shortName: 'Инферно',
    role: 'Непрерывный луч с ростом урона до 340%',
    description:
      'Эндгейм-башня с фокусирующей линзой: удерживает тепловой луч на одной цели, каждую секунду многократно усиливая ДПС. Штаб Ур. 9.',
    bonusPerLevelLabel: 'Дальность 5.2 кл. · разгон луча до ×3.4',
    accent: '#EF4444',
    size: 2,
    maxLevel: 15,
    unlockCcLevel: 9,
    baseAlloyCost: 58,
    alloyCostStep: 32,
    baseCrystalCost: 28,
    crystalCostStep: 18,
    plasmaCostFromLevel: 9,
    basePlasmaCost: 12,
    plasmaCostStep: 7,
    energyPerLevel: 3,
    hpBase: 310,
    hpPerLevel: 68,
    isTurret: true,
    attackRange: 5.2,
    attackDamage: 34,
    attackRate: 3.2,
    overclockPlasmaCost: 13,
    specializations: [
      {
        id: 'a',
        name: 'Гиперлинза',
        effectSummary: 'Максимальный разгон луча повышен до ×4.8',
        coreCost: 2,
      },
      {
        id: 'b',
        name: 'Термический взрыв',
        effectSummary: 'При гибели разогретой цели происходит взрыв по площади',
        coreCost: 2,
      },
    ],
  },
  {
    id: 'dome_generator',
    category: 'defense',
    name: 'Генератор Купола',
    shortName: 'Купол',
    role: 'Энергощит построек (до 2 шт.)',
    description:
      'Накладывает защитное поле в радиусе 2.6 клеток на сетке, дающее постройкам поглощающий щит. Усиливает «Барьер» в кампании.',
    bonusPerLevelLabel: 'Щит построек (2.6 кл.) · +8% Барьера',
    accent: '#22D3EE',
    size: 2,
    maxLevel: 15,
    baseAlloyCost: 24,
    alloyCostStep: 16,
    baseCrystalCost: 14,
    crystalCostStep: 11,
    plasmaCostFromLevel: 5,
    basePlasmaCost: 6,
    plasmaCostStep: 4,
    energyPerLevel: 2,
    hpBase: 260,
    hpPerLevel: 60,
    overclockPlasmaCost: 9,
    syncsBuildingId: 'dome_generator',
    specializations: [
      {
        id: 'a',
        name: 'Отражающий контур',
        effectSummary: 'Возвращает 30% урона атакующим защищённые объекты',
        coreCost: 1,
      },
      {
        id: 'b',
        name: 'Сверхёмкий щит',
        effectSummary: '+60% прочности щита и радиус 3.3 клетки',
        coreCost: 1,
      },
    ],
  },

  // ==================== Г. СТЕНЫ И ЛОВУШКИ ====================
  {
    id: 'energy_wall',
    category: 'walls',
    name: 'Энергостена',
    shortName: 'Стена',
    role: 'Оборонительный барьер периметра',
    description:
      'Преграждает путь отрядам Роя и перенаправляет их в коридоры огня турелей. Постройка и апгрейд всегда мгновенны (0с) и не занимают строителей.',
    bonusPerLevelLabel: '+145 ОЗ стены за уровень',
    accent: '#06B6D4',
    size: 1,
    maxLevel: 15,
    baseAlloyCost: 6,
    alloyCostStep: 6,
    baseCrystalCost: 2,
    crystalCostStep: 2,
    plasmaCostFromLevel: 5,
    basePlasmaCost: 15,
    plasmaCostStep: 12,
    energyPerLevel: 0,
    hpBase: 220,
    hpPerLevel: 145,
    isWall: true,
    overclockPlasmaCost: 4,
    specializations: [
      {
        id: 'a',
        name: 'Тесла-обшивка',
        effectSummary: 'Бьёт током врагов, атакующих стену в упор',
        coreCost: 1,
      },
      {
        id: 'b',
        name: 'Композит-броня',
        effectSummary: '+65% прочности стены',
        coreCost: 1,
      },
    ],
  },
  {
    id: 'emp_mine',
    category: 'walls',
    name: 'ЭМИ-ловушка',
    shortName: 'ЭМИ-мина',
    role: 'Скрытая оглушающая мина',
    description:
      'Детонирует при сближении врагов (радиус 1.6 кл.), нанося высокий урон и оглушая на 2.4 сек. Перезаряжается каждую волну.',
    bonusPerLevelLabel: 'Оглушение 2.4с · перезарядка по волнам',
    accent: '#F59E0B',
    size: 1,
    maxLevel: 15,
    baseAlloyCost: 12,
    alloyCostStep: 9,
    baseCrystalCost: 6,
    crystalCostStep: 5,
    energyPerLevel: 0,
    hpBase: 90,
    hpPerLevel: 20,
    isTrap: true,
    attackDamage: 65,
    splashRadius: 1.7,
    overclockPlasmaCost: 5,
    specializations: [
      {
        id: 'a',
        name: 'Парализующий импульс',
        effectSummary: '+1.4с оглушения и срыв атаки босса',
        coreCost: 1,
      },
      {
        id: 'b',
        name: 'Осколочный заряд',
        effectSummary: '+55% урона и +40% радиуса подрыва',
        coreCost: 1,
      },
    ],
  },
  {
    id: 'cryo_trap',
    category: 'walls',
    name: 'Стазис-ловушка',
    shortName: 'Стазис',
    role: 'Поле замедления прохода',
    description:
      'Активируется при проходе врагов, замедляя весь отряд в радиусе 1.8 клетки на 45% на 4.5 сек.',
    bonusPerLevelLabel: 'Замедление 45% · контроль проходов',
    accent: '#60A5FA',
    size: 1,
    maxLevel: 15,
    baseAlloyCost: 12,
    alloyCostStep: 9,
    baseCrystalCost: 6,
    crystalCostStep: 5,
    energyPerLevel: 0,
    hpBase: 90,
    hpPerLevel: 20,
    isTrap: true,
    attackDamage: 24,
    splashRadius: 1.85,
    overclockPlasmaCost: 5,
    specializations: [
      {
        id: 'a',
        name: 'Абсолютный ноль',
        effectSummary: 'Замедление до 70% на 6 сек.',
        coreCost: 1,
      },
      {
        id: 'b',
        name: 'Крио-хрупкость',
        effectSummary: 'Замороженные враги получают +25% урона',
        coreCost: 1,
      },
    ],
  },

  // ==================== Д. ПОСТЫ ГЕРОЕВ (2×2) ====================
  {
    id: 'hero_post_titan',
    category: 'heroes',
    name: 'Пост Авангарда',
    shortName: 'Титан',
    role: 'Герой «Титан» · Танк (2×2)',
    description:
      'Развёртывает на базе героя «Титан» — тяжелого танка, который перетягивает агро ближайших врагов на себя и бьёт мощным плазменным разрядом.',
    bonusPerLevelLabel: 'ОЗ и урон Титана · навык (18с)',
    accent: '#F59E0B',
    size: 2,
    maxLevel: 15,
    baseAlloyCost: 42,
    alloyCostStep: 24,
    baseCrystalCost: 12,
    crystalCostStep: 9,
    plasmaCostFromLevel: 2,
    basePlasmaCost: 4,
    plasmaCostStep: 3,
    energyPerLevel: 1,
    hpBase: 270,
    hpPerLevel: 58,
    isHeroPost: true,
    heroInfo: {
      heroKind: 'titan',
      heroName: 'Титан',
      roleTitle: 'Танк-авангард',
      skillName: 'Энергощит и Ударная волна',
      skillCooldown: 18,
      skillSummary: 'Накладывает прочный энергощит и оглушает врагов рядом на 2.2с.',
      campaignSupportSummary:
        'Выходит перед Стражем на 7с (1/1 за бой), блокирует вражеские снаряды щитом и бьёт ударной волной.',
      perks: [
        {
          level: 3,
          name: 'Титановая броня',
          description: '+15% к макс. ОЗ и прочности энергощита.',
        },
        {
          level: 6,
          name: 'Шипастый щит',
          description: 'Отражает 20% полученного урона атакующим врагам.',
        },
        {
          level: 10,
          name: 'Громовой натиск',
          description: 'КД «Ударной волны» -20%, атаки замедляют врагов на 25% на 1.5с.',
        },
      ],
      hpBase: 560,
      hpPerLevel: 140,
      attackRange: 2.3,
      attackDamage: 34,
      attackRate: 1.25,
    },
    overclockPlasmaCost: 10,
    specializations: [
      {
        id: 'a',
        name: 'Бастион Авангарда',
        effectSummary: '+45% ОЗ и энергощита Титана',
        coreCost: 1,
      },
      {
        id: 'b',
        name: 'Сейсмо-молот',
        effectSummary: '+35% урона и радиуса Ударной волны',
        coreCost: 1,
      },
    ],
  },
  {
    id: 'hero_post_valkyrie',
    category: 'heroes',
    name: 'Штаб Снайпера',
    shortName: 'Валькирия',
    role: 'Герой «Валькирия» · Стрелок (2×2)',
    description:
      'Выпускает героя «Валькирия» с дальнобойной рельсовой пушкой. Приоритетно поражает Боссов и Джаггернаутов с высоким шансом крита.',
    bonusPerLevelLabel: 'Дальность и крит Валькирии · навык (20с)',
    accent: '#E879F9',
    size: 2,
    maxLevel: 15,
    baseAlloyCost: 48,
    alloyCostStep: 26,
    baseCrystalCost: 14,
    crystalCostStep: 10,
    plasmaCostFromLevel: 2,
    basePlasmaCost: 5,
    plasmaCostStep: 3,
    energyPerLevel: 2,
    hpBase: 235,
    hpPerLevel: 50,
    isHeroPost: true,
    heroInfo: {
      heroKind: 'valkyrie',
      heroName: 'Валькирия',
      roleTitle: 'Элитный снайпер',
      skillName: 'Прицельный залп',
      skillCooldown: 20,
      skillSummary: '3 сверхмощных пробивных выстрела с гарантированным критом по опасной цели.',
      campaignSupportSummary:
        'Прикрывает с воздуха 7с (1/1 за бой): делает 4 гарантированных крит-выстрела по Боссу или сильнейшим врагам.',
      perks: [
        {
          level: 3,
          name: 'Калибровка оптики',
          description: '+12% к шансу крит-удара и +1 кл. к дальности стрельбы.',
        },
        {
          level: 6,
          name: 'Рельсовый пробив',
          description: 'Снаряды пробивают цель насквозь, поражая врагов на линии полёта.',
        },
        {
          level: 10,
          name: 'Приговор снайпера',
          description: '+25% урона по Боссам и Элите, КД «Прицельного залпа» -20%.',
        },
      ],
      hpBase: 340,
      hpPerLevel: 80,
      attackRange: 7.2,
      attackDamage: 58,
      attackRate: 0.94,
    },
    overclockPlasmaCost: 10,
    specializations: [
      {
        id: 'a',
        name: 'Бронебойный калибр',
        effectSummary: '+40% урона по Боссам и Джаггернаутам',
        coreCost: 1,
      },
      {
        id: 'b',
        name: 'Оптический ускоритель',
        effectSummary: '+20% скорострельности и +15% крит-шанса',
        coreCost: 1,
      },
    ],
  },
  {
    id: 'hero_post_nova',
    category: 'heroes',
    name: 'Док Техноманта',
    shortName: 'Нова',
    role: 'Герой «Нова» · Поддержка (2×2)',
    description:
      'Призывает героя «Нова»: бьёт замедляющими стазис-импульсами по площади и пассивно ремонтирует повреждённые турели, стены и героев.',
    bonusPerLevelLabel: 'Ремонт базы и замедление · навык (22с)',
    accent: '#34D399',
    size: 2,
    maxLevel: 15,
    baseAlloyCost: 45,
    alloyCostStep: 25,
    baseCrystalCost: 14,
    crystalCostStep: 10,
    plasmaCostFromLevel: 2,
    basePlasmaCost: 5,
    plasmaCostStep: 3,
    energyPerLevel: 2,
    hpBase: 250,
    hpPerLevel: 54,
    isHeroPost: true,
    heroInfo: {
      heroKind: 'nova',
      heroName: 'Нова',
      roleTitle: 'Техномант поддержки',
      skillName: 'Поле восстановления',
      skillCooldown: 22,
      skillSummary: 'На 4с лечит здания и героев в радиусе 3 кл. и ускоряет турели на +30%.',
      campaignSupportSummary:
        'Мгновенно чинит Бастион (+7% макс. ОЗ), снимает все дебаффы и замедляет всех врагов на 40% (7с, 1/1 за бой).',
      perks: [
        {
          level: 3,
          name: 'Нано-катализатор',
          description: '+25% к эффективности пассивного и активного ремонта.',
        },
        {
          level: 6,
          name: 'Ускоряющее поле',
          description: 'Турели в радиусе 3 кл. постоянно стреляют на +18% быстрее.',
        },
        {
          level: 10,
          name: 'Стазис-резонатор',
          description: 'Радиус стазис-импульса +30%, аура восстанавливает энергощит союзных героев.',
        },
      ],
      hpBase: 400,
      hpPerLevel: 92,
      attackRange: 4.5,
      attackDamage: 26,
      attackRate: 1.12,
    },
    overclockPlasmaCost: 10,
    specializations: [
      {
        id: 'a',
        name: 'Крио-матрица',
        effectSummary: 'Стазис-импульс сильнее замедляет врагов (65%)',
        coreCost: 1,
      },
      {
        id: 'b',
        name: 'Нано-резонатор',
        effectSummary: '+45% к пассивному и активному лечению построек',
        coreCost: 1,
      },
    ],
  },
];

export const CONSUMABLES: ConsumableDef[] = [
  {
    id: 'nano_repair',
    name: 'Нано-ремкомплект',
    shortName: 'Нано-рем',
    description: 'Мгновенно восстанавливает 30% ОЗ Командному Центру, постройкам и стенам в Обороне.',
    accent: '#34D399',
    naniteCost: 12,
    plasmaCost: 4,
    maxStack: 5,
    workshopLevelReq: 1,
  },
  {
    id: 'emp_strike',
    name: 'Орбитальный ЭМИ',
    shortName: 'ЭМИ-удар',
    description: 'Оглушает всех врагов на сетке базы на 4 сек. и наносит урон по площади.',
    accent: '#F59E0B',
    naniteCost: 14,
    plasmaCost: 6,
    maxStack: 5,
    workshopLevelReq: 1,
  },
  {
    id: 'plasma_overcharge',
    name: 'Плазменный импульс',
    shortName: 'Разгон',
    description: 'Ускоряет темп стрельбы всех турелей базы на +65% на 10 сек.',
    accent: '#38BDF8',
    naniteCost: 10,
    plasmaCost: 8,
    maxStack: 5,
    workshopLevelReq: 2,
  },
  {
    id: 'citadel_shield',
    name: 'Щит Цитадели',
    shortName: 'Щит',
    description: 'Даёт Командному Центру и соседним зданиям непробиваемый щит на 7 сек.',
    accent: '#A78BFA',
    naniteCost: 16,
    plasmaCost: 8,
    maxStack: 5,
    workshopLevelReq: 3,
  },
];

export const EXPEDITION_SLOT_UNLOCK_LEVELS = [1, 3, 6, 10] as const;
export const EXPEDITION_HANGAR_MAX_LEVEL = 10;

export const EXPEDITIONS: ExpeditionDef[] = [
  {
    id: 'perimeter_scout',
    name: 'Разведка периметра',
    description: 'Быстрый вылет лёгких дронов за ближайшими залежами Сплава и Квантовой плазмы.',
    durationSec: 900, // 15 мин
    durationLabel: '15 мин',
    hangarLevelReq: 1,
    accent: '#2DD4BF',
    rewards: { alloy: 85, techData: 0, plasma: 24, nanites: 0, swarmCores: 0, diamonds: 0 },
  },
  {
    id: 'debris_salvage',
    name: 'Сбор обломков',
    description: 'Средний вылет на поля сражений: солидный запас Сплава, Плазмы и немного Нанитов.',
    durationSec: 3600, // 1 час
    durationLabel: '1 ч',
    hangarLevelReq: 2,
    accent: '#F59E0B',
    rewards: { alloy: 240, techData: 0, plasma: 75, nanites: 30, swarmCores: 0, diamonds: 0 },
  },
  {
    id: 'deep_scan',
    name: 'Глубокое сканирование',
    description: 'Долгий вылет разведывательных дронов: много Плазмы, Нанитов и ценные Техноданные.',
    durationSec: 10800, // 3 часа
    durationLabel: '3 ч',
    hangarLevelReq: 4,
    accent: '#38BDF8',
    rewards: { alloy: 0, techData: 45, plasma: 210, nanites: 95, swarmCores: 0, diamonds: 0 },
  },
  {
    id: 'rift_sweep',
    name: 'Зачистка Разлома',
    description: 'Тяжёлый вылет ударных дронов: крупная партия Нанитов, Техноданных и Ядра Роя.',
    durationSec: 21600, // 6 часов
    durationLabel: '6 ч',
    hangarLevelReq: 7,
    accent: '#F43F5E',
    rewards: { alloy: 0, techData: 110, plasma: 0, nanites: 220, swarmCores: 3, diamonds: 0 },
  },
  {
    id: 'void_crystal_search',
    name: 'Поиск Кристаллов Пустоты',
    description:
      'Эндгейм-экспедиция в глубины Разлома: гарантированный Алмаз, а также бонус Нанитами и Техноданными.',
    durationSec: 43200, // 12 часов
    durationLabel: '12 ч',
    hangarLevelReq: EXPEDITION_HANGAR_MAX_LEVEL,
    accent: '#A855F7',
    maxConcurrent: 1,
    isDiamondExpedition: true,
    rewards: { alloy: 0, techData: 90, plasma: 0, nanites: 160, swarmCores: 0, diamonds: 1 },
  },
];

export function getGridStructureById(id: GridStructureId): GridStructureDef {
  return GRID_STRUCTURES.find((s) => s.id === id) || GRID_STRUCTURES[0];
}

export function getConsumableById(id: ConsumableId): ConsumableDef {
  return CONSUMABLES.find((c) => c.id === id) || CONSUMABLES[0];
}

export function getExpeditionById(id: ExpeditionId): ExpeditionDef {
  return EXPEDITIONS.find((e) => e.id === id) || EXPEDITIONS[0];
}

export function getExpeditionSlots(hangarLevel: number): number {
  if (hangarLevel <= 0) return 0;
  let slots = 0;
  for (const reqLv of EXPEDITION_SLOT_UNLOCK_LEVELS) {
    if (hangarLevel >= reqLv) slots++;
  }
  return slots;
}

// HQ limits & unlock hints are re-exported from ./baseHqProgression

export function getGridUpgradeCost(
  def: GridStructureDef,
  currentLevel: number
): { alloy: number; crystals: number; plasma: number } {
  const nextLv = currentLevel + 1;
  if (def.isWall && nextLv >= 5) {
    // Прогрессивная цена стен на Ур. 5–15: главный слив Сплава и Квантовой плазмы без траты кристаллов
    const tier = nextLv - 5; // 0..10
    const alloy = Math.round(45 * Math.pow(1.25, tier));
    const plasma = Math.round(15 * Math.pow(1.25, tier));
    return { alloy, crystals: 0, plasma };
  }
  const alloy = def.baseAlloyCost + currentLevel * def.alloyCostStep;
  const crystals = def.baseCrystalCost + currentLevel * def.crystalCostStep;
  const plasmaFrom = def.plasmaCostFromLevel ?? 99;
  const plasma =
    nextLv >= plasmaFrom
      ? (def.basePlasmaCost ?? 4) + (nextLv - plasmaFrom) * (def.plasmaCostStep ?? 3)
      : 0;
  return { alloy, crystals, plasma };
}

export function isItemOverclocked(item: BaseGridItem, now = Date.now()): boolean {
  return typeof item.overclockUntil === 'number' && item.overclockUntil > now;
}

export function isAreaFree(
  gridItems: BaseGridItem[],
  x: number,
  y: number,
  width: 1 | 2 | 3,
  height: 1 | 2 | 3,
  ignoreUid?: string,
  expansionStage = 3
): boolean {
  const bounds = getUnlockedBounds(expansionStage);
  if (
    x < bounds.min ||
    y < bounds.min ||
    x + width - 1 > bounds.max ||
    y + height - 1 > bounds.max
  ) {
    return false;
  }
  for (const item of gridItems) {
    if (ignoreUid && item.uid === ignoreUid) continue;
    const overlapX = x < item.x + item.width && x + width > item.x;
    const overlapY = y < item.y + item.height && y + height > item.y;
    if (overlapX && overlapY) return false;
  }
  return true;
}

export function findFreeSpotAroundCenter(
  gridItems: BaseGridItem[],
  width: 1 | 2 | 3,
  height: 1 | 2 | 3,
  preferredX: number,
  preferredY: number,
  expansionStage = 4,
  ignoreUid?: string
): { x: number; y: number } | null {
  const bounds = getUnlockedBounds(expansionStage);
  const clampedPrefX = Math.max(bounds.min, Math.min(bounds.max - width + 1, preferredX));
  const clampedPrefY = Math.max(bounds.min, Math.min(bounds.max - height + 1, preferredY));
  if (isAreaFree(gridItems, clampedPrefX, clampedPrefY, width, height, ignoreUid, expansionStage)) {
    return { x: clampedPrefX, y: clampedPrefY };
  }

  // Deterministic outward spiral search around preferred spot (and base center)
  const candidates: Array<{ x: number; y: number; dist: number }> = [];
  for (let gy = bounds.min; gy <= bounds.max - height + 1; gy++) {
    for (let gx = bounds.min; gx <= bounds.max - width + 1; gx++) {
      if (isAreaFree(gridItems, gx, gy, width, height, ignoreUid, expansionStage)) {
        const dist = Math.hypot(gx - clampedPrefX, gy - clampedPrefY);
        candidates.push({ x: gx, y: gy, dist });
      }
    }
  }
  if (candidates.length > 0) {
    candidates.sort((a, b) => a.dist - b.dist);
    return { x: candidates[0].x, y: candidates[0].y };
  }

  // Fallback to full 30x30 grid if unlocked area is crowded
  for (let gy = 0; gy <= GRID_SIZE - height; gy++) {
    for (let gx = 0; gx <= GRID_SIZE - width; gx++) {
      if (isAreaFree(gridItems, gx, gy, width, height, ignoreUid, 4)) {
        return { x: gx, y: gy };
      }
    }
  }
  return null;
}

export function getItemAtCell(gridItems: BaseGridItem[], cx: number, cy: number): BaseGridItem | undefined {
  return gridItems.find(
    (item) => cx >= item.x && cx < item.x + item.width && cy >= item.y && cy < item.y + item.height
  );
}

export function getGridEnergyStats(gridItems: BaseGridItem[]): {
  produced: number;
  used: number;
  free: number;
} {
  let produced = 16;
  let used = 0;
  for (const item of gridItems) {
    const def = getGridStructureById(item.defId);
    if (def.energyPerLevel < 0) {
      if (item.level > 0) {
        produced += item.level * Math.abs(def.energyPerLevel);
        if (item.defId === 'energy_reactor' && item.specId === 'a') {
          produced += 20;
        }
      }
    } else if (def.energyPerLevel > 0) {
      // Reserve MW immediately when construction or upgrade starts
      const reservedLevel =
        typeof item.constructionEndTime === 'number' && item.constructionEndTime > 0
          ? Math.max(item.level, item.constructionTargetLevel ?? item.level + 1)
          : item.level;
      used += reservedLevel * def.energyPerLevel;
    }
  }
  return {
    produced,
    used,
    free: produced - used,
  };
}

export function computeGridResourceYields(
  base: BaseState,
  now = Date.now()
): {
  alloy: { pending: number; cap: number; perHour: number };
  plasma: { pending: number; cap: number; perHour: number };
  nanites: { pending: number; cap: number; perHour: number };
} {
  const cc = base.gridItems.find((i) => i.defId === 'command_center');
  const ccLogisticsMult = cc?.specId === 'b' ? 1.15 : 1.0;

  let alloyBonusMult = 1.0;
  let plasmaBonusMult = 1.0;
  let nanitesBonusMult = 1.0;
  let alloyStorageBuffer = 0;
  let plasmaStorageBuffer = 0;
  let naniteStorageBuffer = 0;

  for (const item of base.gridItems) {
    if (item.level <= 0) continue;
    if (item.defId === 'alloy_storage') {
      if (item.specId === 'a') alloyBonusMult += 0.1;
      alloyStorageBuffer += Math.round(80 * item.level * (item.specId === 'b' ? 1.4 : 1.0));
    } else if (item.defId === 'plasma_storage') {
      if (item.specId === 'a') plasmaBonusMult += 0.1;
      plasmaStorageBuffer += Math.round(30 * item.level * (item.specId === 'b' ? 1.4 : 1.0));
    } else if (item.defId === 'nanite_bunker') {
      if (item.specId === 'a') nanitesBonusMult += 0.1;
      naniteStorageBuffer += Math.round(40 * item.level * (item.specId === 'b' ? 1.4 : 1.0));
    }
  }

  let alloyPerHour = 0;
  let alloyCap = 0;
  let plasmaPerHour = 0;
  let plasmaCap = 0;
  let nanitesPerHour = 0;
  let nanitesCap = 0;

  for (const item of base.gridItems) {
    if (item.level <= 0) continue;
    const ocMult = isItemOverclocked(item, now) ? 1.5 : 1.0;
    if (item.defId === 'alloy_factory') {
      const specYield = item.specId === 'a' ? 1.4 : 1.0;
      const specCap = item.specId === 'b' ? 1.75 : 1.0;
      alloyPerHour += Math.round(
        (14 + item.level * 8) * specYield * ocMult * ccLogisticsMult * alloyBonusMult
      );
      alloyCap += Math.round((80 + item.level * 48) * specCap);
    } else if (item.defId === 'plasma_synthesizer') {
      const specYield = item.specId === 'a' ? 1.45 : 1.0;
      plasmaPerHour += Math.round(
        (4 + item.level * 3) * specYield * ocMult * ccLogisticsMult * plasmaBonusMult
      );
      plasmaCap += 22 + item.level * 18;
    } else if (item.defId === 'nano_incubator') {
      const specYield = item.specId === 'a' ? 1.45 : 1.0;
      nanitesPerHour += Math.round(
        (6 + item.level * 4) * specYield * ocMult * ccLogisticsMult * nanitesBonusMult
      );
      nanitesCap += 32 + item.level * 24;
    }
  }

  alloyCap = Math.max(30, alloyCap) + alloyStorageBuffer;
  if (plasmaPerHour > 0) plasmaCap += plasmaStorageBuffer;
  if (nanitesPerHour > 0) nanitesCap += naniteStorageBuffer;

  const alloyHours = Math.max(0, (now - (base.lastAlloyCollectAt || now)) / 3600000);
  const plasmaHours = Math.max(0, (now - (base.lastPlasmaCollectAt || now)) / 3600000);
  const nanitesHours = Math.max(0, (now - (base.lastNanitesCollectAt || now)) / 3600000);

  return {
    alloy: {
      pending: Math.min(alloyCap, Math.floor(alloyHours * alloyPerHour)),
      cap: alloyCap,
      perHour: alloyPerHour,
    },
    plasma: {
      pending: Math.min(plasmaCap, Math.floor(plasmaHours * plasmaPerHour)),
      cap: plasmaCap,
      perHour: plasmaPerHour,
    },
    nanites: {
      pending: Math.min(nanitesCap, Math.floor(nanitesHours * nanitesPerHour)),
      cap: nanitesCap,
      perHour: nanitesPerHour,
    },
  };
}

export function syncBuildingsSummary(
  gridItems: BaseGridItem[],
  prevBuildings?: Partial<Record<BuildingId, number>>
): Record<BuildingId, number> {
  const summary: Record<BuildingId, number> = {
    command_center: 1,
    alloy_factory: 0,
    energy_reactor: 0,
    synthesis_lab: 0,
    turret_perimeter: 0,
    dome_generator: 0,
    weapon_forge: 0,
    radar_array: 0,
    ...(prevBuildings || {}),
  };

  const keys: BuildingId[] = [
    'command_center',
    'alloy_factory',
    'energy_reactor',
    'synthesis_lab',
    'turret_perimeter',
    'dome_generator',
    'weapon_forge',
    'radar_array',
  ];
  for (const k of keys) {
    let best = k === 'command_center' ? 1 : 0;
    for (const item of gridItems) {
      if (item.defId === k && item.level > best) {
        best = item.level;
      }
    }
    summary[k] = best;
  }
  return summary;
}

const MIGRATION_SLOTS: Array<{ id: BuildingId; x: number; y: number }> = [
  { id: 'alloy_factory', x: 10, y: 13 },
  { id: 'energy_reactor', x: 17, y: 13 },
  { id: 'synthesis_lab', x: 13, y: 10 },
  { id: 'turret_perimeter', x: 11, y: 11 },
  { id: 'dome_generator', x: 17, y: 16 },
  { id: 'weapon_forge', x: 10, y: 16 },
  { id: 'radar_array', x: 17, y: 11 },
];

export function migrateBuildingsToGrid(buildings: Record<BuildingId, number>): BaseGridItem[] {
  const items: BaseGridItem[] = [
    {
      uid: 'cc_main',
      defId: 'command_center',
      x: 13,
      y: 13,
      width: 3,
      height: 3,
      level: Math.max(1, buildings.command_center || 1),
    },
  ];

  for (const slot of MIGRATION_SLOTS) {
    const lv = buildings[slot.id] || 0;
    if (lv > 0) {
      const def = getGridStructureById(slot.id);
      const spot = findFreeSpotAroundCenter(items, def.size, def.size, slot.x, slot.y, 0);
      if (spot) {
        items.push({
          uid: `${slot.id}_1`,
          defId: slot.id,
          x: spot.x,
          y: spot.y,
          width: def.size,
          height: def.size,
          level: lv,
        });
      }
    }
  }

  // Ensure at least 1 Alloy Factory exists on fresh or migrated grids
  if (!items.some((i) => i.defId === 'alloy_factory')) {
    const spot = findFreeSpotAroundCenter(items, 2, 2, 10, 13, 0) || { x: 10, y: 13 };
    items.push({
      uid: 'alloy_factory_1',
      defId: 'alloy_factory',
      x: spot.x,
      y: spot.y,
      width: 2,
      height: 2,
      level: 1,
    });
  }

  return items;
}

export function createDefaultGridItems(buildings: Record<BuildingId, number>): BaseGridItem[] {
  return [
    {
      uid: 'cc_main',
      defId: 'command_center',
      x: 13,
      y: 13,
      width: 3,
      height: 3,
      level: Math.max(1, buildings.command_center || 1),
    },
    {
      uid: 'alloy_factory_1',
      defId: 'alloy_factory',
      x: 10,
      y: 13,
      width: 2,
      height: 2,
      level: Math.max(1, buildings.alloy_factory || 1),
    },
  ];
}

export function resetBaseGridWithRefund(gridItems: BaseGridItem[]): {
  nextItems: BaseGridItem[];
  refundAlloy: number;
  refundCrystals: number;
  refundPlasma: number;
  refundCores: number;
} {
  let refundAlloy = 0;
  let refundCrystals = 0;
  let refundPlasma = 0;
  let refundCores = 0;

  const ccOld = gridItems.find((i) => i.defId === 'command_center');
  const starterFactoryOld = gridItems.find((i) => i.defId === 'alloy_factory');

  for (const item of gridItems) {
    const def = getGridStructureById(item.defId);
    if (item.defId === 'command_center') {
      // Refund active Command Center upgrade cost if reset happens mid-upgrade
      if (item.constructionEndTime && item.constructionSpent) {
        refundAlloy += item.constructionSpent.alloy;
        refundCrystals += item.constructionSpent.crystals;
        refundPlasma += item.constructionSpent.plasma;
      }
      continue;
    }

    const isStarterFactory = starterFactoryOld && item.uid === starterFactoryOld.uid;
    if (item.level === 0 && item.constructionSpent) {
      refundAlloy += item.constructionSpent.alloy;
      refundCrystals += item.constructionSpent.crystals;
      refundPlasma += item.constructionSpent.plasma;
      continue;
    }
    if (!isStarterFactory) {
      refundAlloy += def.baseAlloyCost;
      refundCrystals += def.baseCrystalCost;
    }
    for (let lv = 1; lv < item.level; lv++) {
      const step = getGridUpgradeCost(def, lv);
      refundAlloy += step.alloy;
      refundCrystals += step.crystals;
      refundPlasma += step.plasma;
    }
    if (item.constructionEndTime && item.constructionSpent) {
      refundAlloy += item.constructionSpent.alloy;
      refundCrystals += item.constructionSpent.crystals;
      refundPlasma += item.constructionSpent.plasma;
    }
    if (item.specId) {
      const specOpt = def.specializations.find((s) => s.id === item.specId);
      refundCores += specOpt?.coreCost ?? 1;
    }
  }

  const nextItems: BaseGridItem[] = [
    {
      uid: ccOld?.uid || 'cc_main',
      defId: 'command_center',
      x: 13,
      y: 13,
      width: 3,
      height: 3,
      level: ccOld?.level || 1,
      specId: ccOld?.specId,
    },
    {
      uid: starterFactoryOld?.uid || 'alloy_factory_1',
      defId: 'alloy_factory',
      x: 10,
      y: 13,
      width: 2,
      height: 2,
      level: 1,
    },
  ];

  return {
    nextItems,
    refundAlloy,
    refundCrystals,
    refundPlasma,
    refundCores,
  };
}

export function formatDurationShort(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) return `${h}ч ${m}м`;
  if (m > 0) return `${m}м ${rem.toString().padStart(2, '0')}с`;
  return `${rem}с`;
}

// ============================================================================
// CONSTRUCTION & UPGRADE TIMERS (3 sec -> 12 hours, real-time & offline)
// ============================================================================

const INSTANT_STRUCTURE_IDS: ReadonlySet<GridStructureId> = new Set([
  'energy_wall',
  'emp_mine',
  'cryo_trap',
]);

const KEY_STRUCTURE_IDS: ReadonlySet<GridStructureId> = new Set([
  'command_center',
  'weapon_forge',
  'inferno_emitter',
  'rail_tower',
  'dome_generator',
  'hero_post_titan',
  'hero_post_valkyrie',
  'hero_post_nova',
]);

const FAST_PRODUCER_STRUCTURE_IDS: ReadonlySet<GridStructureId> = new Set([
  'alloy_factory',
  'plasma_synthesizer',
  'nano_incubator',
  'alloy_storage',
  'plasma_storage',
  'nanite_bunker',
  'energy_reactor',
]);

const STARTER_QUICK_LV1_IDS: ReadonlySet<GridStructureId> = new Set([
  'alloy_factory',
  'energy_reactor',
  'alloy_storage',
  'turret_perimeter',
]);

// Base curve (seconds) for Key structures at target levels 1..15 (max 12h = 43200s)
const BUILD_TIME_BASE_TABLE: readonly number[] = [
  10, // Ур. 1  (3–10с)
  45, // Ур. 2  (20–45с)
  180, // Ур. 3  (1–3м)
  600, // Ур. 4  (5–10м)
  1500, // Ур. 5  (15–25м)
  3000, // Ур. 6  (35–50м)
  4500, // Ур. 7  (1–2ч)
  7200, // Ур. 8  (1–2ч)
  12600, // Ур. 9  (3–4.5ч)
  16200, // Ур. 10 (3–4.5ч)
  25200, // Ур. 11 (6–8ч)
  28800, // Ур. 12 (6–8ч)
  34200, // Ур. 13 (9–10.5ч)
  37800, // Ур. 14 (9–10.5ч)
  43200, // Ур. 15 (12ч макс.)
];

export function getBuildTimeSeconds(
  buildingId: GridStructureId,
  targetLevel: number
): number {
  if (INSTANT_STRUCTURE_IDS.has(buildingId)) return 0;

  const lv = Math.max(1, Math.min(15, Math.round(targetLevel)));
  if (lv === 1) {
    if (STARTER_QUICK_LV1_IDS.has(buildingId)) return 3;
    if (FAST_PRODUCER_STRUCTURE_IDS.has(buildingId)) return 5;
    if (KEY_STRUCTURE_IDS.has(buildingId)) return 10;
    return 7;
  }

  const baseSec = BUILD_TIME_BASE_TABLE[lv - 1];
  let mult = 0.9; // standard defensive & tech buildings
  if (KEY_STRUCTURE_IDS.has(buildingId)) {
    mult = 1.0;
  } else if (FAST_PRODUCER_STRUCTURE_IDS.has(buildingId)) {
    mult = 0.82; // 18% faster for producers & storages
  }

  const raw = Math.round(baseSec * mult);
  // Snap cleanly for readable durations while preserving exact 12h cap
  if (raw >= 3600) {
    return Math.min(43200, Math.round(raw / 60) * 60);
  }
  if (raw >= 120) {
    return Math.round(raw / 5) * 5;
  }
  return Math.max(3, raw);
}

export function formatDuration(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  if (s <= 0) return '0с';
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) {
    return `${h}ч ${m.toString().padStart(2, '0')}м`;
  }
  if (m > 0) {
    return rem > 0 ? `${m}м ${rem.toString().padStart(2, '0')}с` : `${m}м`;
  }
  return `${rem}с`;
}

export function formatBuildTimeLabel(sec: number): string {
  if (sec <= 0) return 'Мгновенно';
  return formatDuration(sec);
}

export function isItemUnderConstruction(item: BaseGridItem, now = Date.now()): boolean {
  return typeof item.constructionEndTime === 'number' && item.constructionEndTime > now;
}

export function getItemRemainingConstructionSec(item: BaseGridItem, now = Date.now()): number {
  if (typeof item.constructionEndTime !== 'number') return 0;
  return Math.max(0, (item.constructionEndTime - now) / 1000);
}

export function getMaxBuilderSlots(ccLevel: number): number {
  if (ccLevel >= 10) return 4;
  if (ccLevel >= 5) return 3;
  return 2;
}

export function getActiveBuildersCount(gridItems: BaseGridItem[], now = Date.now()): number {
  let count = 0;
  for (const item of gridItems) {
    if (isItemUnderConstruction(item, now)) {
      count += 1;
    }
  }
  return count;
}

export function getSpeedupCrystalCost(remainingSec: number): number {
  if (remainingSec < 30) return 0;
  return Math.max(1, Math.round(Math.pow(remainingSec / 60, 0.72) * 1.45));
}

export function getCancelRefund(item: BaseGridItem): {
  alloy: number;
  crystals: number;
  plasma: number;
} {
  if (item.constructionSpent) {
    return {
      alloy: Math.floor(item.constructionSpent.alloy * 0.8),
      crystals: Math.floor(item.constructionSpent.crystals * 0.8),
      plasma: Math.floor(item.constructionSpent.plasma * 0.8),
    };
  }
  const def = getGridStructureById(item.defId);
  if (item.level <= 0) {
    return {
      alloy: Math.floor(def.baseAlloyCost * 0.8),
      crystals: Math.floor(def.baseCrystalCost * 0.8),
      plasma: 0,
    };
  }
  const step = getGridUpgradeCost(def, item.level);
  return {
    alloy: Math.floor(step.alloy * 0.8),
    crystals: Math.floor(step.crystals * 0.8),
    plasma: Math.floor(step.plasma * 0.8),
  };
}

export interface CompletedConstructionEvent {
  uid: string;
  defId: GridStructureId;
  x: number;
  y: number;
  width: 1 | 2 | 3;
  height: 1 | 2 | 3;
  newLevel: number;
}

export function finalizeCompletedConstructions(
  gridItems: BaseGridItem[],
  now = Date.now()
): {
  nextItems: BaseGridItem[];
  completed: CompletedConstructionEvent[];
} {
  const completed: CompletedConstructionEvent[] = [];
  let changed = false;

  const nextItems = gridItems.map((item) => {
    if (
      typeof item.constructionEndTime === 'number' &&
      item.constructionEndTime > 0 &&
      item.constructionEndTime <= now
    ) {
      changed = true;
      const def = getGridStructureById(item.defId);
      const targetLv = Math.max(
        1,
        Math.min(def.maxLevel, item.constructionTargetLevel ?? item.level + 1)
      );
      completed.push({
        uid: item.uid,
        defId: item.defId,
        x: item.x,
        y: item.y,
        width: item.width,
        height: item.height,
        newLevel: targetLv,
      });
      const {
        constructionEndTime: _end,
        constructionDuration: _dur,
        constructionTargetLevel: _tgt,
        constructionSpent: _spent,
        ...clean
      } = item;
      return {
        ...clean,
        level: targetLv,
        constructionEndTime: null,
      };
    }
    return item;
  });

  return {
    nextItems: changed ? nextItems : gridItems,
    completed,
  };
}

export interface HeroSynergyDef {
  id: 'titan_valkyrie' | 'titan_nova' | 'valkyrie_nova';
  a: SupportHeroKind;
  b: SupportHeroKind;
  title: string;
  effectText: string;
  radiusCells: number;
  colorA: string;
  colorB: string;
}

export const HERO_SYNERGIES: HeroSynergyDef[] = [
  {
    id: 'titan_valkyrie',
    a: 'titan',
    b: 'valkyrie',
    title: 'Огневой рубеж',
    effectText: 'Валькирия получает +25% к скорости стрельбы рядом с Титаном (3.5 кл.).',
    radiusCells: 3.5,
    colorA: '#F59E0B',
    colorB: '#E879F9',
  },
  {
    id: 'titan_nova',
    a: 'titan',
    b: 'nova',
    title: 'Несокрушимый барьер',
    effectText: 'Энергощит Титана восстанавливается на +3% от макс. ОЗ/с рядом с Новой (3.5 кл.).',
    radiusCells: 3.5,
    colorA: '#F59E0B',
    colorB: '#34D399',
  },
  {
    id: 'valkyrie_nova',
    a: 'valkyrie',
    b: 'nova',
    title: 'Крио-наведение',
    effectText: 'Выстрелы Валькирии дополнительно замедляют врагов на 30% рядом с Новой (3.5 кл.).',
    radiusCells: 3.5,
    colorA: '#E879F9',
    colorB: '#34D399',
  },
];

export const HERO_POST_DEF_IDS: Record<SupportHeroKind, GridStructureId> = {
  titan: 'hero_post_titan',
  valkyrie: 'hero_post_valkyrie',
  nova: 'hero_post_nova',
};

export interface BuiltHeroPostInfo {
  kind: SupportHeroKind;
  def: GridStructureDef;
  heroInfo: HeroPostInfo;
  item: BaseGridItem;
  perks: HeroPerkDef[];
}

export function getBuiltHeroPosts(base: BaseState | undefined): BuiltHeroPostInfo[] {
  const items = base?.gridItems || [];
  const order: SupportHeroKind[] = ['titan', 'valkyrie', 'nova'];
  const result: BuiltHeroPostInfo[] = [];
  for (const kind of order) {
    const defId = HERO_POST_DEF_IDS[kind];
    const item = items.find((i) => i.defId === defId && i.level >= 1);
    if (!item) continue;
    const def = getGridStructureById(defId);
    if (!def.heroInfo) continue;
    result.push({
      kind,
      def,
      heroInfo: def.heroInfo,
      item,
      perks: def.heroInfo.perks || [],
    });
  }
  return result;
}

export function resolveSelectedSupportHero(progress: PlayerProgress): BuiltHeroPostInfo | null {
  const built = getBuiltHeroPosts(progress.base);
  if (built.length === 0) return null;
  if (progress.selectedSupportHero === null) return null;
  if (progress.selectedSupportHero) {
    const found = built.find((b) => b.kind === progress.selectedSupportHero);
    if (found) return found;
  }
  return built[0];
}

