import {
  BaseGridItem,
  BaseState,
  BuildingId,
  BuildingMasteryBuffsMap,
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
import { computeBuildingMasteryBonuses } from './buildingMasteryBuffs';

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
  StorageBuildingId,
  getCatalogTabForCategory,
  getCommandCenterBaseStorage,
  getHqUpgradePreview,
  getMaxCountForHQ,
  getResourceStorageCaps,
  getStorageBuildingCapacity,
  getStructureMaxCount,
  getStructureUnlockHint,
  getTheoreticalMaxStorageCapsForHq,
  getUnlockCcLevel,
  getUnlockedBounds,
  isCellUnlocked,
} from './baseHqProgression';

export {
  BUILD_CATALOG_TABS,
  EXPANSION_STAGES,
  GRID_SIZE,
  getCatalogTabForCategory,
  getCommandCenterBaseStorage,
  getHqUpgradePreview,
  getMaxCountForHQ,
  getResourceStorageCaps,
  getStorageBuildingCapacity,
  getStructureMaxCount,
  getStructureUnlockHint,
  getTheoreticalMaxStorageCapsForHq,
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
  StorageBuildingId,
};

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
    usage: 'Крафт расходников в Цехе, расширение периметра и улучшения зданий высоких уровней.',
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
    baseAlloyCost: 55,
    alloyCostStep: 45,
    baseCrystalCost: 0,
    crystalCostStep: 0,
    plasmaCostFromLevel: 4,
    basePlasmaCost: 220,
    plasmaCostStep: 230,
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
    bonusPerLevelLabel: '+5 Сплава/ч · запас 4–24ч',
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
    bonusPerLevelLabel: '+2 Плазмы/ч · запас 4–24ч',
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
    bonusPerLevelLabel: '+2.6 Нанитов/ч · запас 4–24ч',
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
      'Глубокая буровая шахта, добывающая Алмазы в реальном времени (включая офлайн). Вместимость хранилища — до 100 дней добычи (от 100 до 2100 💎). Лимит: 1 шт. Открывается после прохождения Акта I.',
    bonusPerLevelLabel: 'Ур.1: 1/д (100) · Ур.2: 3/д (300) · Ур.3: 6/д (600) · Ур.4: 11/д (1100) · Ур.5: 21/д (2100)',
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
      'Бронированный грузовой терминал: значительно расширяет лимит хранения Сплава (+1 250 / до +1 250 за ур.).',
    bonusPerLevelLabel: '+1 250 склад · +750–1 250/ур.',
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
      'Крио-цистерны с магнитным полем: значительно расширяют лимит Квантовой плазмы (+500 / +350 за ур.).',
    bonusPerLevelLabel: '+500 склад · +350/ур.',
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
      'Стерильный крио-бункер: значительно повышает максимальный запас Нанитов (+550 / +325 за ур.).',
    bonusPerLevelLabel: '+550 склад · +325/ур.',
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
      'Открывает автономные вылазки дронов за ресурсами. До 4 слотов (ур. 1 / 3 / 6 / 10). На ур. 10 открывается элитная экспедиция за Алмаз, на ур. 15 — Омега-модуль.',
    bonusPerLevelLabel: 'До 4 слотов · ур. 10 — Алмаз',
    accent: '#34D399',
    size: 2,
    maxLevel: 15,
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
    name: 'Лаборатория Ульт',
    shortName: 'Лаб. Ульт',
    role: '10 Ульт Обороны Базы (Ур. 1–10) и Тир «Омега» (Ур. 11–15)',
    description:
      'Разрабатывает и калибрует 10 нарастающих по силе Ульт для Героя в режиме «Оборона базы». Каждый уровень 1–10 открывает новую Ульту; уровни 11–15 (Тир «Омега») дают +5% к силе всех Ульт и −3% к требуемому заряду за уровень.',
    bonusPerLevelLabel: 'Ур.1–10: новая Ульта · Ур.11–15: +5% силы, −3% заряда',
    accent: '#A855F7',
    size: 2,
    maxLevel: 15,
    baseAlloyCost: 45,
    alloyCostStep: 20,
    baseCrystalCost: 0,
    crystalCostStep: 0,
    plasmaCostFromLevel: 1,
    basePlasmaCost: 12,
    plasmaCostStep: 12,
    energyPerLevel: 1,
    hpBase: 240,
    hpPerLevel: 54,
    overclockPlasmaCost: 10,
    specializations: [
      {
        id: 'a',
        name: 'Ускоритель заряда',
        effectSummary: '−12% к требуемому заряду всех Ульт Обороны',
        coreCost: 1,
      },
      {
        id: 'b',
        name: 'Резонатор ядра',
        effectSummary: '+15% к урону и мощности всех Ульт Обороны',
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
    baseAlloyCost: 50,
    alloyCostStep: 35,
    baseCrystalCost: 0,
    crystalCostStep: 0,
    plasmaCostFromLevel: 3,
    basePlasmaCost: 250,
    plasmaCostStep: 250,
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
    description: 'Быстрый вылет лёгких дронов за Кристаллами, Сплавом и Квантовой плазмой.',
    durationSec: 900, // 15 мин
    durationLabel: '15 мин',
    hangarLevelReq: 1,
    accent: '#2DD4BF',
    rewards: { crystals: 12, alloy: 85, techData: 0, plasma: 24, nanites: 0, swarmCores: 0, diamonds: 0 },
  },
  {
    id: 'debris_salvage',
    name: 'Сбор обломков',
    description: 'Средний вылет на поля сражений: Кристаллы, солидный запас Сплава, Плазмы и Нанитов.',
    durationSec: 3600, // 1 час
    durationLabel: '1 ч',
    hangarLevelReq: 2,
    accent: '#F59E0B',
    rewards: { crystals: 40, alloy: 240, techData: 0, plasma: 75, nanites: 30, swarmCores: 0, diamonds: 0 },
  },
  {
    id: 'deep_scan',
    name: 'Глубокое сканирование',
    description: 'Долгий вылет разведывательных дронов: Кристаллы, много Плазмы, Нанитов и Техноданные.',
    durationSec: 10800, // 3 часа
    durationLabel: '3 ч',
    hangarLevelReq: 4,
    accent: '#38BDF8',
    rewards: { crystals: 100, alloy: 0, techData: 45, plasma: 210, nanites: 95, swarmCores: 0, diamonds: 0 },
  },
  {
    id: 'rift_sweep',
    name: 'Зачистка Разлома',
    description: 'Тяжёлый вылет ударных дронов: крупная партия Кристаллов, Нанитов, Техноданных и Ядра Роя.',
    durationSec: 21600, // 6 часов
    durationLabel: '6 ч',
    hangarLevelReq: 7,
    accent: '#F43F5E',
    rewards: { crystals: 200, alloy: 0, techData: 110, plasma: 0, nanites: 220, swarmCores: 3, diamonds: 0 },
  },
  {
    id: 'void_crystal_search',
    name: 'Поиск Кристаллов Пустоты',
    description:
      'Эндгейм-экспедиция в глубины Разлома: гарантированный Алмаз, крупный запас Кристаллов, Наниты и Техноданные.',
    durationSec: 43200, // 12 часов
    durationLabel: '12 ч',
    hangarLevelReq: EXPEDITION_HANGAR_MAX_LEVEL,
    accent: '#A855F7',
    maxConcurrent: 1,
    isDiamondExpedition: true,
    rewards: { crystals: 300, alloy: 0, techData: 90, plasma: 0, nanites: 160, swarmCores: 0, diamonds: 1 },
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

export interface GridStructureCost {
  alloy: number;
  crystals: number;
  plasma: number;
  nanites: number;
  techData: number;
  swarmCores: number;
}

type TieredKeyBuildingCost = {
  alloy: number;
  plasma?: number;
  nanites?: number;
  techData?: number;
  swarmCores?: number;
};

/**
 * Ребаланс стоимости «Командного Центра (Штаба)» по целевым уровням (Ур. 2..15).
 * Только игровые ресурсы Базы (без Алмазов), с проверкой потолка складов <= 85%.
 */
const COMMAND_CENTER_UPGRADE_COSTS: Record<number, TieredKeyBuildingCost> = {
  // Ур. 2–4: Сплав (×1.8+) + Квантовая плазма с 4 ур.
  2: { alloy: 100 },
  3: { alloy: 145 },
  4: { alloy: 195, plasma: 220 },
  // Ур. 5–7: Сплав + Квантовая плазма (450 → 1 100) + Наниты (250 → 700)
  5: { alloy: 420, plasma: 450, nanites: 250 },
  6: { alloy: 720, plasma: 750, nanites: 460 },
  7: { alloy: 1150, plasma: 1100, nanites: 700 },
  // Ур. 8–10: Сплав + Плазма (1 500 → 2 800) + Техноданные (400 → 1 100) + Ядра Роя (5 / 9 / 15)
  8: { alloy: 1750, plasma: 1500, techData: 400, swarmCores: 5 },
  9: { alloy: 2450, plasma: 2100, techData: 720, swarmCores: 9 },
  10: { alloy: 3300, plasma: 2800, techData: 1100, swarmCores: 15 },
  // Ур. 11–15 (Тир «Омега»): эндгейм-вложения + Ядра Роя (22 → 32 → 45 → 60 → 75)
  11: { alloy: 4800, plasma: 3350, nanites: 1400, swarmCores: 22 },
  12: { alloy: 6400, plasma: 3850, techData: 1850, swarmCores: 32 },
  13: { alloy: 8200, plasma: 4350, nanites: 2350, swarmCores: 45 },
  14: { alloy: 10400, plasma: 4850, techData: 2900, swarmCores: 60 },
  15: { alloy: 13000, plasma: 5400, techData: 3500, swarmCores: 75 },
};

/**
 * Ребаланс стоимости «Оружейной Кузницы» по целевым уровням (Ур. 1 постройка .. Ур. 15).
 * Оружейные ресурсы: Сплав + Квантовая плазма + Техноданные + Ядра Роя (без Алмазов).
 */
const WEAPON_FORGE_UPGRADE_COSTS: Record<number, TieredKeyBuildingCost> = {
  // Ур. 1 (постройка) – Ур. 3: Сплав (×1.8+) + Квантовая плазма на 3 ур. (250)
  1: { alloy: 50 },
  2: { alloy: 85 },
  3: { alloy: 130, plasma: 250 },
  // Ур. 4–6: Сплав + Плазма (500 → 1 200) + Техноданные (200 → 650)
  4: { alloy: 280, plasma: 500, techData: 200 },
  5: { alloy: 520, plasma: 820, techData: 400 },
  6: { alloy: 860, plasma: 1200, techData: 650 },
  // Ур. 7–10: Сплав + Плазма (1 600 → 3 200) + Техноданные (900 → 2 200) + Ядра Роя (6 / 10 / 16 / 22)
  7: { alloy: 1350, plasma: 1600, techData: 900, swarmCores: 6 },
  8: { alloy: 1950, plasma: 2100, techData: 1300, swarmCores: 10 },
  9: { alloy: 2700, plasma: 2650, techData: 1750, swarmCores: 16 },
  10: { alloy: 3700, plasma: 3200, techData: 2200, swarmCores: 22 },
  // Ур. 11–15 (Тир «Омега»): Сплав + Плазма + Техноданные (2 600 → 5 500) + Ядра Роя (30 → 90)
  11: { alloy: 5200, plasma: 3650, techData: 2600, swarmCores: 30 },
  12: { alloy: 7000, plasma: 4100, techData: 3250, swarmCores: 42 },
  13: { alloy: 9200, plasma: 4550, techData: 3950, swarmCores: 55 },
  14: { alloy: 11600, plasma: 5000, techData: 4700, swarmCores: 72 },
  15: { alloy: 14400, plasma: 5400, techData: 5500, swarmCores: 90 },
};

/**
 * Сбалансированная таблица стоимости «Лаборатории Ульт» (id: consumables_workshop), Ур. 1 (постройка) .. Ур. 15.
 * Ур. 1–4: Сплав + Квантовая плазма.
 * Ур. 5–7: Сплав + Плазма + Техноданные.
 * Ур. 8–10: Сплав + Плазма + Техноданные + Ядра Роя (5 → 10 → 16), строго <= 70% макс. складов на этом уровне Штаба.
 * Ур. 11–15 (Тир «Омега»): усиление всех Ульт (+5% силы и -3% к заряду за каждый уровень).
 */
const ULT_LAB_UPGRADE_COSTS: Record<number, TieredKeyBuildingCost> = {
  1: { alloy: 45, plasma: 12 },
  2: { alloy: 90, plasma: 35 },
  3: { alloy: 160, plasma: 85 },
  4: { alloy: 270, plasma: 180 },
  5: { alloy: 440, plasma: 340, techData: 120 },
  6: { alloy: 700, plasma: 560, techData: 260 },
  7: { alloy: 1050, plasma: 850, techData: 450 },
  8: { alloy: 1480, plasma: 1200, techData: 700, swarmCores: 5 },
  9: { alloy: 2050, plasma: 1620, techData: 1000, swarmCores: 10 },
  10: { alloy: 2750, plasma: 2100, techData: 1380, swarmCores: 16 },
  11: { alloy: 3700, plasma: 2650, techData: 1850, swarmCores: 22 },
  12: { alloy: 4850, plasma: 3150, techData: 2350, swarmCores: 30 },
  13: { alloy: 6200, plasma: 3650, techData: 2950, swarmCores: 40 },
  14: { alloy: 7800, plasma: 4150, techData: 3600, swarmCores: 52 },
  15: { alloy: 9600, plasma: 4650, techData: 4300, swarmCores: 65 },
};

const STORAGE_CAP_SAFETY_RATIO = 0.85;
const STANDARD_BUILDING_UPGRADE_COST_MULT = 1.25;

/**
 * Железная защита от софтлока по лимиту складов:
 * стоимость Сплава, Плазмы и Нанитов никогда не превышает лимит безопасности от макс. склада
 * на доступном уровне Штаба. Излишек автоматически переносится в Техноданные.
 */
function clampCostToHqStorageCap(
  raw: GridStructureCost,
  requiredHqLevel: number,
  safetyRatio = STORAGE_CAP_SAFETY_RATIO
): GridStructureCost {
  const caps = getTheoreticalMaxStorageCapsForHq(requiredHqLevel);
  const maxAlloy = Math.floor(caps.alloy * safetyRatio);
  const maxPlasma = Math.floor(caps.plasma * safetyRatio);
  const maxNanites = Math.floor(caps.nanites * safetyRatio);

  let alloy = raw.alloy;
  let plasma = raw.plasma;
  let nanites = raw.nanites;
  let extraTechData = 0;

  if (alloy > maxAlloy) {
    extraTechData += Math.ceil(((alloy - maxAlloy) * 0.2) / 5) * 5;
    alloy = maxAlloy;
  }
  if (plasma > maxPlasma) {
    extraTechData += Math.ceil(((plasma - maxPlasma) * 0.45) / 5) * 5;
    plasma = maxPlasma;
  }
  if (nanites > maxNanites) {
    extraTechData += Math.ceil(((nanites - maxNanites) * 0.4) / 5) * 5;
    nanites = maxNanites;
  }

  return {
    alloy,
    crystals: raw.crystals,
    plasma,
    nanites,
    techData: raw.techData + extraTechData,
    swarmCores: raw.swarmCores,
  };
}

export function getGridBuildCost(def: GridStructureDef): GridStructureCost {
  if (def.id === 'weapon_forge') {
    const entry = WEAPON_FORGE_UPGRADE_COSTS[1];
    return clampCostToHqStorageCap(
      {
        alloy: entry.alloy,
        crystals: 0,
        plasma: entry.plasma ?? 0,
        nanites: entry.nanites ?? 0,
        techData: entry.techData ?? 0,
        swarmCores: entry.swarmCores ?? 0,
      },
      1
    );
  }
  if (def.id === 'consumables_workshop') {
    const entry = ULT_LAB_UPGRADE_COSTS[1];
    return clampCostToHqStorageCap(
      {
        alloy: entry.alloy,
        crystals: 0,
        plasma: entry.plasma ?? 0,
        nanites: entry.nanites ?? 0,
        techData: entry.techData ?? 0,
        swarmCores: entry.swarmCores ?? 0,
      },
      1,
      0.7
    );
  }
  return {
    alloy: def.baseAlloyCost,
    crystals: def.baseCrystalCost,
    plasma: 0,
    nanites: 0,
    techData: 0,
    swarmCores: 0,
  };
}

export function getGridUpgradeCost(
  def: GridStructureDef,
  currentLevel: number
): GridStructureCost {
  const nextLv = Math.max(1, Math.min(def.maxLevel, currentLevel + 1));

  if (def.id === 'command_center') {
    const entry = COMMAND_CENTER_UPGRADE_COSTS[nextLv] || COMMAND_CENTER_UPGRADE_COSTS[15];
    // Для улучшения Штаба N -> N+1 доступны склады уровня Штаба N
    const availableHq = Math.max(1, Math.min(15, currentLevel));
    return clampCostToHqStorageCap(
      {
        alloy: entry.alloy,
        crystals: 0,
        plasma: entry.plasma ?? 0,
        nanites: entry.nanites ?? 0,
        techData: entry.techData ?? 0,
        swarmCores: entry.swarmCores ?? 0,
      },
      availableHq
    );
  }

  if (def.id === 'weapon_forge') {
    const entry = WEAPON_FORGE_UPGRADE_COSTS[nextLv] || WEAPON_FORGE_UPGRADE_COSTS[15];
    // Для улучшения Кузницы до уровня nextLv требуется Штаб >= nextLv
    return clampCostToHqStorageCap(
      {
        alloy: entry.alloy,
        crystals: 0,
        plasma: entry.plasma ?? 0,
        nanites: entry.nanites ?? 0,
        techData: entry.techData ?? 0,
        swarmCores: entry.swarmCores ?? 0,
      },
      nextLv
    );
  }

  if (def.id === 'consumables_workshop') {
    const entry = ULT_LAB_UPGRADE_COSTS[nextLv] || ULT_LAB_UPGRADE_COSTS[15];
    const safety = nextLv <= 10 ? 0.7 : 0.8;
    return clampCostToHqStorageCap(
      {
        alloy: entry.alloy,
        crystals: 0,
        plasma: entry.plasma ?? 0,
        nanites: entry.nanites ?? 0,
        techData: entry.techData ?? 0,
        swarmCores: entry.swarmCores ?? 0,
      },
      nextLv,
      safety
    );
  }

  if (def.id === 'diamond_mine') {
    return { alloy: 0, crystals: 0, plasma: 0, nanites: 0, techData: 0, swarmCores: 0 };
  }

  if (def.isWall && nextLv >= 5) {
    // Прогрессивная цена стен на Ур. 5–15 (+25% к обычным зданиям, с защитой от лимита складов)
    const tier = nextLv - 5; // 0..10
    const alloy = Math.round(Math.round(45 * Math.pow(1.25, tier)) * STANDARD_BUILDING_UPGRADE_COST_MULT);
    const plasma = Math.round(Math.round(15 * Math.pow(1.25, tier)) * STANDARD_BUILDING_UPGRADE_COST_MULT);
    return clampCostToHqStorageCap(
      { alloy, crystals: 0, plasma, nanites: 0, techData: 0, swarmCores: 0 },
      nextLv
    );
  }

  const rawAlloy = def.baseAlloyCost + currentLevel * def.alloyCostStep;
  const alloy = Math.round(rawAlloy * STANDARD_BUILDING_UPGRADE_COST_MULT);
  const crystals = def.baseCrystalCost + currentLevel * def.crystalCostStep;
  const plasmaFrom = def.plasmaCostFromLevel ?? 99;
  const rawPlasma =
    nextLv >= plasmaFrom
      ? (def.basePlasmaCost ?? 4) + (nextLv - plasmaFrom) * (def.plasmaCostStep ?? 3)
      : 0;
  const plasma = Math.round(rawPlasma * STANDARD_BUILDING_UPGRADE_COST_MULT);
  return clampCostToHqStorageCap(
    { alloy, crystals, plasma, nanites: 0, techData: 0, swarmCores: 0 },
    nextLv
  );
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

export function getGridEnergyStats(
  gridItems: BaseGridItem[],
  masteryBuffs?: BuildingMasteryBuffsMap
): {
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
  if (masteryBuffs) {
    const m = computeBuildingMasteryBonuses(masteryBuffs);
    if (m.baseEnergyMult !== 1) {
      produced = Math.round(produced * m.baseEnergyMult);
    }
  }
  return {
    produced,
    used,
    free: produced - used,
  };
}

export type CollectorBuildingId = 'alloy_factory' | 'plasma_synthesizer' | 'nano_incubator';
export type CollectorResourceKind = 'alloy' | 'plasma' | 'nanites';

export interface CollectorCapacityBonuses {
  specId?: 'a' | 'b';
  ccLogisticsMult?: number;
  storageYieldMult?: number;
  masteryYieldMult?: number;
  masteryStorageMult?: number;
  energyStorageLevel?: number;
  extraCapacityMult?: number;
}

export interface CollectorItemState {
  uid: string;
  defId: CollectorBuildingId;
  resourceKind: CollectorResourceKind;
  level: number;
  perHour: number;
  autonomyHours: number;
  capacity: number;
  accumulatedExact: number;
  pending: number;
  fillRatio: number;
  isFull: boolean;
  secondsToFull: number;
}

/**
 * Autonomy hours per collector level (Lv 1 -> Lv 15):
 * Lv 1 = 4h, Lv 2 = 5.5h, Lv 5 = 10h, Lv 10 = 17h, Lv 15 = 24h.
 */
const COLLECTOR_AUTONOMY_HOURS_BY_LEVEL: readonly number[] = [
  4, 5.5, 7, 8.5, 10, 11.5, 13, 14, 15.5, 17, 18.5, 20, 21, 22.5, 24,
];

export function isCollectorBuildingId(id: GridStructureId): id is CollectorBuildingId {
  return id === 'alloy_factory' || id === 'plasma_synthesizer' || id === 'nano_incubator';
}

export function getCollectorResourceKind(id: CollectorBuildingId): CollectorResourceKind {
  if (id === 'alloy_factory') return 'alloy';
  if (id === 'plasma_synthesizer') return 'plasma';
  return 'nanites';
}

export function getCollectorAutonomyHours(level: number): number {
  const clamped = Math.max(1, Math.min(15, Math.floor(level || 1)));
  return COLLECTOR_AUTONOMY_HOURS_BY_LEVEL[clamped - 1];
}

export function formatAutonomyHours(hours: number): string {
  return Number.isInteger(hours) ? `${hours}ч` : `${hours.toFixed(1)}ч`;
}

export function formatCollectorTimeToFull(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0м';
  const totalMin = Math.ceil(seconds / 60);
  if (totalMin < 1) return '< 1м';
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h <= 0) return `${m}м`;
  if (m === 0) return `${h}ч`;
  return `${h}ч ${m}м`;
}

export function getCollectorHourlyProduction(
  buildingId: CollectorBuildingId,
  level: number,
  bonuses?: CollectorCapacityBonuses
): number {
  const lv = Math.max(1, Math.min(15, Math.floor(level || 1)));
  const ccMult = bonuses?.ccLogisticsMult ?? 1.0;
  const storageYieldMult = bonuses?.storageYieldMult ?? 1.0;
  const masteryYieldMult = bonuses?.masteryYieldMult ?? 1.0;

  if (buildingId === 'alloy_factory') {
    const specYield = bonuses?.specId === 'a' ? 1.4 : 1.0;
    // -40% (x0.60) от базовой скорости пассивного фарма: Ур.1 = 13/ч -> Ур.15 = 80/ч
    return Math.max(
      1,
      Math.round((14 + lv * 8) * 0.6 * specYield * ccMult * storageYieldMult * masteryYieldMult)
    );
  }
  if (buildingId === 'plasma_synthesizer') {
    const specYield = bonuses?.specId === 'a' ? 1.45 : 1.0;
    // -40% (x0.60) от базовой скорости пассивного фарма: Ур.1 = 4/ч -> Ур.15 = 29/ч
    return Math.max(
      1,
      Math.round((4 + lv * 3) * 0.6 * specYield * ccMult * storageYieldMult * masteryYieldMult)
    );
  }
  const specYield = bonuses?.specId === 'a' ? 1.45 : 1.0;
  // -35% (x0.65) от базовой скорости пассивного фарма: Ур.1 = 7/ч -> Ур.15 = 43/ч
  return Math.max(
    1,
    Math.round((6 + lv * 4) * 0.65 * specYield * ccMult * storageYieldMult * masteryYieldMult)
  );
}

function roundCollectorCap(raw: number, buildingId: CollectorBuildingId): number {
  const step = buildingId === 'alloy_factory' ? 10 : raw >= 100 ? 10 : 5;
  return Math.max(step, Math.round(raw / step) * step);
}

/**
 * Internal bunker capacity for a single resource-collector building (alloy_factory,
 * plasma_synthesizer, nano_incubator). Strictly grows on every level (Lv 1 -> Lv 15)
 * via hourlyProduction * autonomyHours (4h -> 24h) multiplied by Base bonuses
 * (Energy Storage +25%/lv, mastery storage buffs, Titan Bunker spec B).
 * Does NOT apply to diamond_mine (which retains its separate 100-day capacity).
 */
export function getCollectorStorageCapacity(
  buildingId: CollectorBuildingId,
  level: number,
  bonuses?: CollectorCapacityBonuses
): number {
  const lv = Math.max(1, Math.min(15, Math.floor(level || 1)));
  const specCapMult = buildingId === 'alloy_factory' && bonuses?.specId === 'b' ? 1.75 : 1.0;
  const energyStorageLv = Math.max(0, Math.floor(bonuses?.energyStorageLevel ?? 0));
  const energyStorageMult = 1 + energyStorageLv * 0.25;
  const masteryStorageMult = bonuses?.masteryStorageMult ?? 1.0;
  const extraCapMult = bonuses?.extraCapacityMult ?? 1.0;
  const totalCapMult = specCapMult * energyStorageMult * masteryStorageMult * extraCapMult;

  const computeAtLevel = (targetLv: number): number => {
    const hourly = getCollectorHourlyProduction(buildingId, targetLv, bonuses);
    const autonomy = getCollectorAutonomyHours(targetLv);
    const raw = Math.round(hourly * autonomy) * totalCapMult;
    return roundCollectorCap(raw, buildingId);
  };

  let cap = computeAtLevel(lv);
  if (lv > 1) {
    const step = buildingId === 'alloy_factory' ? 10 : 5;
    const prevCap = computeAtLevel(lv - 1);
    if (cap <= prevCap) {
      cap = prevCap + step;
    }
  }
  return cap;
}

export function getBaseCollectorBonusContext(
  base: BaseState | undefined,
  masteryBuffs?: BuildingMasteryBuffsMap
): {
  ccLogisticsMult: number;
  storageYieldMultByKind: Record<CollectorResourceKind, number>;
  masteryYieldMultByKind: Record<CollectorResourceKind, number>;
  masteryStorageMultByKind: Record<CollectorResourceKind, number>;
  energyStorageLevel: number;
} {
  const items = base?.gridItems || [];
  const cc = items.find((i) => i.defId === 'command_center');
  const ccLogisticsMult = cc?.specId === 'b' ? 1.15 : 1.0;

  let alloyYieldMult = 1.0;
  let plasmaYieldMult = 1.0;
  let nanitesYieldMult = 1.0;
  let energyStorageLevel = 0;

  for (const item of items) {
    if (item.level <= 0) continue;
    if (item.defId === 'alloy_storage' && item.specId === 'a') {
      alloyYieldMult += 0.1;
    } else if (item.defId === 'plasma_storage' && item.specId === 'a') {
      plasmaYieldMult += 0.1;
    } else if (item.defId === 'nanite_bunker' && item.specId === 'a') {
      nanitesYieldMult += 0.1;
    } else if ((item.defId as string) === 'energy_storage') {
      energyStorageLevel += item.level;
    }
  }

  const mastery = masteryBuffs ? computeBuildingMasteryBonuses(masteryBuffs) : null;

  return {
    ccLogisticsMult,
    storageYieldMultByKind: {
      alloy: alloyYieldMult,
      plasma: plasmaYieldMult,
      nanites: nanitesYieldMult,
    },
    masteryYieldMultByKind: {
      alloy: mastery ? mastery.baseAlloyYieldMult : 1.0,
      plasma: mastery ? mastery.basePlasmaYieldMult : 1.0,
      nanites: mastery ? mastery.baseNanitesYieldMult : 1.0,
    },
    masteryStorageMultByKind: {
      alloy: mastery ? mastery.baseAlloyStorageMult : 1.0,
      plasma: mastery ? mastery.basePlasmaStorageMult : 1.0,
      nanites: mastery ? mastery.baseNanitesStorageMult : 1.0,
    },
    energyStorageLevel,
  };
}

export function getCollectorBonusesForItem(
  item: BaseGridItem,
  base: BaseState | undefined,
  masteryBuffs?: BuildingMasteryBuffsMap
): CollectorCapacityBonuses {
  if (!isCollectorBuildingId(item.defId)) return {};
  const ctx = getBaseCollectorBonusContext(base, masteryBuffs);
  const kind = getCollectorResourceKind(item.defId);
  return {
    specId: item.specId,
    ccLogisticsMult: ctx.ccLogisticsMult,
    storageYieldMult: ctx.storageYieldMultByKind[kind],
    masteryYieldMult: ctx.masteryYieldMultByKind[kind],
    masteryStorageMult: ctx.masteryStorageMultByKind[kind],
    energyStorageLevel: ctx.energyStorageLevel,
  };
}

function getFallbackCollectTimestamp(
  base: BaseState,
  kind: CollectorResourceKind,
  now: number
): number {
  if (kind === 'alloy') return base.lastAlloyCollectAt || now;
  if (kind === 'plasma') return base.lastPlasmaCollectAt || now;
  return base.lastNanitesCollectAt || now;
}

export function computeSingleCollectorState(
  item: BaseGridItem,
  base: BaseState,
  now = Date.now(),
  masteryBuffs?: BuildingMasteryBuffsMap,
  levelOverride?: number
): CollectorItemState | null {
  if (!isCollectorBuildingId(item.defId)) return null;
  const lv = levelOverride ?? item.level;
  if (lv <= 0) return null;

  const kind = getCollectorResourceKind(item.defId);
  const bonuses = getCollectorBonusesForItem(item, base, masteryBuffs);
  const perHour = getCollectorHourlyProduction(item.defId, lv, bonuses);
  const autonomyHours = getCollectorAutonomyHours(lv);
  const capacity = getCollectorStorageCapacity(item.defId, lv, bonuses);

  const lastAt =
    typeof item.lastCollectedAt === 'number' &&
    Number.isFinite(item.lastCollectedAt) &&
    item.lastCollectedAt > 0
      ? item.lastCollectedAt
      : getFallbackCollectTimestamp(base, kind, now);
  const baseStored =
    typeof item.storedAmount === 'number' && Number.isFinite(item.storedAmount) && item.storedAmount > 0
      ? Math.min(capacity, item.storedAmount)
      : 0;

  const elapsedHours = Math.max(0, (now - lastAt) / 3600000);
  const produced = elapsedHours * perHour;
  const accumulatedExact = Math.min(capacity, baseStored + produced);
  const pending = Math.min(capacity, Math.floor(accumulatedExact));
  const fillRatio = capacity > 0 ? Math.min(1, accumulatedExact / capacity) : 0;
  const isFull = pending >= capacity || accumulatedExact >= capacity - 1e-6;
  const remaining = Math.max(0, capacity - accumulatedExact);
  const secondsToFull = isFull || perHour <= 0 ? 0 : (remaining / perHour) * 3600;

  return {
    uid: item.uid,
    defId: item.defId,
    resourceKind: kind,
    level: lv,
    perHour,
    autonomyHours,
    capacity,
    accumulatedExact,
    pending,
    fillRatio,
    isFull,
    secondsToFull,
  };
}

export function computeCollectorStates(
  base: BaseState,
  now = Date.now(),
  masteryBuffs?: BuildingMasteryBuffsMap
): Record<string, CollectorItemState> {
  const result: Record<string, CollectorItemState> = {};
  for (const item of base.gridItems || []) {
    if (item.level <= 0 || !isCollectorBuildingId(item.defId)) continue;
    const state = computeSingleCollectorState(item, base, now, masteryBuffs);
    if (state) {
      result[item.uid] = state;
    }
  }
  return result;
}

/**
 * Snapshots a collector building's stored resource right before its level increases so that:
 * 1) Already-produced resources up to the previous capacity are preserved without loss.
 * 2) Its `lastCollectedAt` resets to `transitionTime`, so if it was paused at 100%,
 *    production automatically resumes immediately toward the new higher level capacity.
 */
export function snapshotCollectorOnLevelUp(
  item: BaseGridItem,
  base: BaseState,
  transitionTime: number,
  masteryBuffs?: BuildingMasteryBuffsMap
): { storedAmount: number; lastCollectedAt: number } | null {
  if (!isCollectorBuildingId(item.defId)) return null;
  if (item.level <= 0) {
    return { storedAmount: 0, lastCollectedAt: transitionTime };
  }
  const prevState = computeSingleCollectorState(item, base, transitionTime, masteryBuffs, item.level);
  return {
    storedAmount: prevState ? prevState.accumulatedExact : 0,
    lastCollectedAt: transitionTime,
  };
}

export function computeGridResourceYields(
  base: BaseState,
  now = Date.now(),
  masteryBuffs?: BuildingMasteryBuffsMap
): {
  alloy: { pending: number; cap: number; perHour: number; anyFull: boolean };
  plasma: { pending: number; cap: number; perHour: number; anyFull: boolean };
  nanites: { pending: number; cap: number; perHour: number; anyFull: boolean };
} {
  const states = computeCollectorStates(base, now, masteryBuffs);
  const totals = {
    alloy: { pending: 0, cap: 0, perHour: 0, anyFull: false },
    plasma: { pending: 0, cap: 0, perHour: 0, anyFull: false },
    nanites: { pending: 0, cap: 0, perHour: 0, anyFull: false },
  };

  for (const st of Object.values(states)) {
    const bucket = totals[st.resourceKind];
    bucket.pending += st.pending;
    bucket.cap += st.capacity;
    bucket.perHour += st.perHour;
    if (st.isFull) bucket.anyFull = true;
  }

  return totals;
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
  refundNanites: number;
  refundTechData: number;
  refundCores: number;
} {
  let refundAlloy = 0;
  let refundCrystals = 0;
  let refundPlasma = 0;
  let refundNanites = 0;
  let refundTechData = 0;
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
        refundNanites += item.constructionSpent.nanites || 0;
        refundTechData += item.constructionSpent.techData || 0;
        refundCores += item.constructionSpent.swarmCores || 0;
      }
      continue;
    }

    const isStarterFactory = starterFactoryOld && item.uid === starterFactoryOld.uid;
    if (item.level === 0 && item.constructionSpent) {
      refundAlloy += item.constructionSpent.alloy;
      refundCrystals += item.constructionSpent.crystals;
      refundPlasma += item.constructionSpent.plasma;
      refundNanites += item.constructionSpent.nanites || 0;
      refundTechData += item.constructionSpent.techData || 0;
      refundCores += item.constructionSpent.swarmCores || 0;
      continue;
    }
    if (!isStarterFactory) {
      const buildCost = getGridBuildCost(def);
      refundAlloy += buildCost.alloy;
      refundCrystals += buildCost.crystals;
      refundPlasma += buildCost.plasma;
      refundNanites += buildCost.nanites;
      refundTechData += buildCost.techData;
      refundCores += buildCost.swarmCores;
    }
    for (let lv = 1; lv < item.level; lv++) {
      const step = getGridUpgradeCost(def, lv);
      refundAlloy += step.alloy;
      refundCrystals += step.crystals;
      refundPlasma += step.plasma;
      refundNanites += step.nanites;
      refundTechData += step.techData;
      refundCores += step.swarmCores;
    }
    if (item.constructionEndTime && item.constructionSpent) {
      refundAlloy += item.constructionSpent.alloy;
      refundCrystals += item.constructionSpent.crystals;
      refundPlasma += item.constructionSpent.plasma;
      refundNanites += item.constructionSpent.nanites || 0;
      refundTechData += item.constructionSpent.techData || 0;
      refundCores += item.constructionSpent.swarmCores || 0;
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
    refundNanites,
    refundTechData,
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

export function getCancelRefund(item: BaseGridItem): GridStructureCost {
  if (item.constructionSpent) {
    return {
      alloy: Math.floor(item.constructionSpent.alloy * 0.8),
      crystals: Math.floor(item.constructionSpent.crystals * 0.8),
      plasma: Math.floor(item.constructionSpent.plasma * 0.8),
      nanites: Math.floor((item.constructionSpent.nanites || 0) * 0.8),
      techData: Math.floor((item.constructionSpent.techData || 0) * 0.8),
      swarmCores: Math.floor((item.constructionSpent.swarmCores || 0) * 0.8),
    };
  }
  const def = getGridStructureById(item.defId);
  if (item.level <= 0) {
    const buildCost = getGridBuildCost(def);
    return {
      alloy: Math.floor(buildCost.alloy * 0.8),
      crystals: Math.floor(buildCost.crystals * 0.8),
      plasma: Math.floor(buildCost.plasma * 0.8),
      nanites: Math.floor(buildCost.nanites * 0.8),
      techData: Math.floor(buildCost.techData * 0.8),
      swarmCores: Math.floor(buildCost.swarmCores * 0.8),
    };
  }
  const step = getGridUpgradeCost(def, item.level);
  return {
    alloy: Math.floor(step.alloy * 0.8),
    crystals: Math.floor(step.crystals * 0.8),
    plasma: Math.floor(step.plasma * 0.8),
    nanites: Math.floor(step.nanites * 0.8),
    techData: Math.floor(step.techData * 0.8),
    swarmCores: Math.floor(step.swarmCores * 0.8),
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
  now = Date.now(),
  baseContext?: BaseState,
  masteryBuffs?: BuildingMasteryBuffsMap
): {
  nextItems: BaseGridItem[];
  completed: CompletedConstructionEvent[];
} {
  const completed: CompletedConstructionEvent[] = [];
  let changed = false;

  const syntheticBase: BaseState = baseContext || {
    buildings: syncBuildingsSummary(gridItems),
    lastAlloyCollectAt: now,
    lastPlasmaCollectAt: now,
    lastNanitesCollectAt: now,
    siegeLevel: 1,
    gridItems,
    expansionStage: 0,
    expeditions: [],
    consumables: { nano_repair: 0, emp_strike: 0, plasma_overcharge: 0, citadel_shield: 0 },
    onboardingClaimed: [],
  };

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
      const completionTime = Math.min(now, item.constructionEndTime);
      const collectorSnap = snapshotCollectorOnLevelUp(
        item,
        syntheticBase,
        completionTime,
        masteryBuffs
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
        ...(collectorSnap ? collectorSnap : {}),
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

