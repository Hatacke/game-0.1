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
} from '../types/game';

export const GRID_SIZE = 16;
export const OVERCLOCK_DURATION_MS = 60 * 60 * 1000; // 1 hour real-time overclock
export const ALLOY_TO_PLASMA_COST = 35;
export const ALLOY_TO_PLASMA_YIELD = 10;

export interface ExpansionStageDef {
  stage: 0 | 1 | 2 | 3 | 4;
  size: number;
  min: number;
  max: number;
  ccLevelReq: number;
  alloyCost: number;
  plasmaCost: number;
  label: string;
}

export const EXPANSION_STAGES: ExpansionStageDef[] = [
  { stage: 0, size: 8, min: 4, max: 11, ccLevelReq: 1, alloyCost: 0, plasmaCost: 0, label: '8×8' },
  { stage: 1, size: 10, min: 3, max: 12, ccLevelReq: 3, alloyCost: 45, plasmaCost: 8, label: '10×10' },
  { stage: 2, size: 12, min: 2, max: 13, ccLevelReq: 5, alloyCost: 90, plasmaCost: 18, label: '12×12' },
  { stage: 3, size: 14, min: 1, max: 14, ccLevelReq: 7, alloyCost: 150, plasmaCost: 34, label: '14×14' },
  { stage: 4, size: 16, min: 0, max: 15, ccLevelReq: 9, alloyCost: 230, plasmaCost: 58, label: '16×16' },
];

export function getUnlockedBounds(expansionStage = 0): { min: number; max: number; size: number } {
  const clamped = Math.max(0, Math.min(4, Math.floor(expansionStage))) as 0 | 1 | 2 | 3 | 4;
  const def = EXPANSION_STAGES[clamped] || EXPANSION_STAGES[0];
  return { min: def.min, max: def.max, size: def.size };
}

export function isCellUnlocked(cx: number, cy: number, expansionStage = 4): boolean {
  const { min, max } = getUnlockedBounds(expansionStage);
  return cx >= min && cx <= max && cy >= min && cy <= max;
}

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
];

export const RESOURCE_HINTS: Array<{
  id: 'alloy' | 'techData' | 'plasma' | 'nanites' | 'swarmCores';
  name: string;
  source: string;
  usage: string;
  accent: string;
}> = [
  {
    id: 'alloy',
    name: 'Сплав',
    source: 'Заводы Сплавов (офлайн), миссии, экспедиции и Оборона Базы.',
    usage: 'Постройка и улучшение всех зданий, стен и турелей.',
    accent: '#F59E0B',
  },
  {
    id: 'techData',
    name: 'Техноданные',
    source: 'Оборона Базы, экспедиции дронов и капсулы данных.',
    usage: 'Синтез 33 активных навыков в Лаборатории и ковка орудий.',
    accent: '#A78BFA',
  },
  {
    id: 'plasma',
    name: 'Квантовая плазма',
    source: 'Синтезатор Плазмы, переработка Сплава и экспедиции.',
    usage: 'Разгон зданий (Overclock), крафт расходников и высокие уровни.',
    accent: '#38BDF8',
  },
  {
    id: 'nanites',
    name: 'Наниты',
    source: 'Нано-инкубатор, Оборона Базы и экспедиции.',
    usage: 'Крафт боевых расходников в Цехе и усиление ремонта.',
    accent: '#34D399',
  },
  {
    id: 'swarmCores',
    name: 'Ядра Роя',
    source: 'Боссы каждых 3-х уровней Обороны Базы и глубокие экспедиции.',
    usage: 'Выбор уникальной Специализации зданий на 5-м уровне.',
    accent: '#F43F5E',
  },
];

export const GRID_STRUCTURES: GridStructureDef[] = [
  // ==================== А. ЦЕНТР И ЭКОНОМИКА ====================
  {
    id: 'command_center',
    category: 'economy',
    name: 'Командный Центр',
    shortName: 'Штаб',
    role: 'Главное ядро Цитадели (2×2)',
    description:
      'Определяет лимит зданий, стен и их макс. уровень. Даёт +5% ОЗ «Бастиону» за уровень. Если разрушен в Обороне Базы — поражение.',
    bonusPerLevelLabel: '+5% ОЗ Бастиона · лимит базы',
    accent: '#2DD4BF',
    size: 2,
    maxLevel: 10,
    baseAlloyCost: 30,
    alloyCostStep: 25,
    baseCrystalCost: 18,
    crystalCostStep: 14,
    plasmaCostFromLevel: 5,
    basePlasmaCost: 8,
    plasmaCostStep: 6,
    energyPerLevel: 0,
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
      'Переплавляет обломки Роя в Сплав в реальном времени (включая офлайн). Можно построить до 2 заводов.',
    bonusPerLevelLabel: '+8 Сплава/ч · +25 склад',
    accent: '#F59E0B',
    size: 1,
    maxLevel: 10,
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
        effectSummary: '+75% к ёмкости склада и +45% к ОЗ завода',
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
      'Обеспечивает базу энергией (МВт) для всех турелей и цехов, а также ускоряет заряд Овердрайва в бою. До 2 шт.',
    bonusPerLevelLabel: '+7 МВт · +3% заряд Овердрайва',
    accent: '#38BDF8',
    size: 1,
    maxLevel: 10,
    baseAlloyCost: 20,
    alloyCostStep: 15,
    baseCrystalCost: 12,
    crystalCostStep: 10,
    plasmaCostFromLevel: 6,
    basePlasmaCost: 6,
    plasmaCostStep: 4,
    energyPerLevel: -7,
    hpBase: 200,
    hpPerLevel: 45,
    overclockPlasmaCost: 9,
    syncsBuildingId: 'energy_reactor',
    specializations: [
      {
        id: 'a',
        name: 'Магнитный контур',
        effectSummary: '+10 дополнительных МВт энергии базы',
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
      'Пассивно генерирует Квантовую плазму и позволяет вручную перерабатывать излишки Сплава в Плазму.',
    bonusPerLevelLabel: '+4 Плазмы/ч · переработка Сплава',
    accent: '#0EA5E9',
    size: 1,
    maxLevel: 10,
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
      'Выращивает Наниты (офлайн) и во время Обороны Базы периодически чинит все постройки и стены Цитадели.',
    bonusPerLevelLabel: '+6 Нанитов/ч · авторемонт базы',
    accent: '#10B981',
    size: 1,
    maxLevel: 10,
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
    size: 1,
    maxLevel: 10,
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
      'Открывает отправку дронов на разведку за Сплавом, Плазмой, Нанитами и Ядрами Роя. До 3 слотов (ур. 1 / 4 / 8).',
    bonusPerLevelLabel: 'До 3 слотов · богатая добыча',
    accent: '#34D399',
    size: 1,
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
    size: 1,
    maxLevel: 10,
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
    role: 'Синтез орудий и крит-калибровка',
    description:
      'Открывает ковку орудий Арсенала и повышает базовый шанс критического удара Героя (+2% за уровень).',
    bonusPerLevelLabel: '+2% крит-шанса · ковка орудий',
    accent: '#FB923C',
    size: 1,
    maxLevel: 10,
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
    maxLevel: 10,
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
    role: 'Скорострельная башня (до 4 шт.)',
    description:
      'Ведёт плотный автоматический огонь по наступающему Рою в заданном радиусе сетки. Укрепляет турели в кампании.',
    bonusPerLevelLabel: 'Дальность 3.8 кл. · высокий темп',
    accent: '#FB7185',
    size: 1,
    maxLevel: 10,
    baseAlloyCost: 22,
    alloyCostStep: 16,
    baseCrystalCost: 12,
    crystalCostStep: 10,
    plasmaCostFromLevel: 6,
    basePlasmaCost: 6,
    plasmaCostStep: 4,
    energyPerLevel: 2,
    hpBase: 240,
    hpPerLevel: 55,
    isTurret: true,
    attackRange: 3.8,
    attackDamage: 16,
    attackRate: 2.3,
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
    id: 'laser_tower',
    category: 'defense',
    name: 'Лучевая Башня',
    shortName: 'Лазер',
    role: 'Прицельный пробивной луч (до 3 шт.)',
    description:
      'Сфокусированный энергетический эмиттер с огромной дальностью. Эффективен против Щитоносцев, Джаггернаутов и Боссов.',
    bonusPerLevelLabel: 'Дальность 4.8 кл. · мощный луч',
    accent: '#E879F9',
    size: 1,
    maxLevel: 10,
    baseAlloyCost: 28,
    alloyCostStep: 20,
    baseCrystalCost: 16,
    crystalCostStep: 12,
    plasmaCostFromLevel: 4,
    basePlasmaCost: 6,
    plasmaCostStep: 5,
    energyPerLevel: 3,
    hpBase: 230,
    hpPerLevel: 52,
    isTurret: true,
    attackRange: 4.8,
    attackDamage: 38,
    attackRate: 0.95,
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
    id: 'mortar_battery',
    category: 'defense',
    name: 'Осадная Мортира',
    shortName: 'Мортира',
    role: 'Тяжёлый AoE-обстрел (до 2 шт.)',
    description:
      'Выпускает плазменные снаряды по дуге, накрывающие плотные группы врагов взрывной волной на сетке.',
    bonusPerLevelLabel: 'Дальность 5.6 кл. · взрыв по площади',
    accent: '#F97316',
    size: 1,
    maxLevel: 10,
    baseAlloyCost: 30,
    alloyCostStep: 22,
    baseCrystalCost: 18,
    crystalCostStep: 13,
    plasmaCostFromLevel: 4,
    basePlasmaCost: 7,
    plasmaCostStep: 5,
    energyPerLevel: 3,
    hpBase: 245,
    hpPerLevel: 56,
    isTurret: true,
    attackRange: 5.6,
    attackDamage: 54,
    attackRate: 0.52,
    splashRadius: 1.45,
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
    id: 'dome_generator',
    category: 'defense',
    name: 'Генератор Купола',
    shortName: 'Купол',
    role: 'Энергощит построек (до 2 шт.)',
    description:
      'Накладывает защитное поле в радиусе 2.6 клеток на сетке, дающее постройкам поглощающий щит. Усиливает «Барьер» в кампании.',
    bonusPerLevelLabel: 'Щит построек (2.6 кл.) · +8% Барьера',
    accent: '#22D3EE',
    size: 1,
    maxLevel: 10,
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
      'Преграждает путь отрядам Роя и перенаправляет их в коридоры огня турелей. Поддерживает быструю прокладку по клеткам.',
    bonusPerLevelLabel: '+95 ОЗ стены за уровень',
    accent: '#06B6D4',
    size: 1,
    maxLevel: 10,
    baseAlloyCost: 6,
    alloyCostStep: 5,
    baseCrystalCost: 2,
    crystalCostStep: 2,
    plasmaCostFromLevel: 7,
    basePlasmaCost: 2,
    plasmaCostStep: 2,
    energyPerLevel: 0,
    hpBase: 210,
    hpPerLevel: 95,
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
    maxLevel: 10,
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
    maxLevel: 10,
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
];

export const CONSUMABLES: ConsumableDef[] = [
  {
    id: 'nano_repair',
    name: 'Нано-ремкомплект',
    shortName: 'Нано-рем',
    description: 'Мгновенно восстанавливает 35% ОЗ Командному Центру, постройкам и стенам в Обороне.',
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

export const EXPEDITIONS: ExpeditionDef[] = [
  {
    id: 'perimeter_scout',
    name: 'Патруль периметра',
    description: 'Быстрый вылет лёгких дронов за обломками Сплава и Нанитами.',
    durationSec: 90, // 1.5 min so player can complete quickly in-session
    hangarLevelReq: 1,
    accent: '#2DD4BF',
    rewards: { alloy: 28, techData: 8, plasma: 4, nanites: 10, swarmCores: 0 },
  },
  {
    id: 'alloy_convoy',
    name: 'Перехват конвоя',
    description: 'Рейд на склад снабжения Роя: солидный запас Сплава и Техноданных.',
    durationSec: 300, // 5 min
    hangarLevelReq: 2,
    accent: '#F59E0B',
    rewards: { alloy: 58, techData: 20, plasma: 8, nanites: 16, swarmCores: 0 },
  },
  {
    id: 'plasma_rift',
    name: 'Сбор в Кристальном Разломе',
    description: 'Опасная экспедиция за концентрированной Квантовой плазмой и Нанитами.',
    durationSec: 900, // 15 min
    hangarLevelReq: 4,
    accent: '#38BDF8',
    rewards: { alloy: 75, techData: 30, plasma: 24, nanites: 28, swarmCores: 0 },
  },
  {
    id: 'core_expedition',
    name: 'Штурм узла Роя',
    description: 'Глубокая операция за редким Ядром Роя и крупным контейнером ресурсов.',
    durationSec: 1800, // 30 min
    hangarLevelReq: 6,
    accent: '#F43F5E',
    rewards: { alloy: 110, techData: 48, plasma: 32, nanites: 36, swarmCores: 1 },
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
  if (hangarLevel >= 8) return 3;
  if (hangarLevel >= 4) return 2;
  return 1;
}

export function getStructureMaxCount(
  defId: GridStructureId,
  ccLevel: number,
  expansionStage = 4
): number {
  const cc = Math.max(1, ccLevel);
  const expBonus = Math.max(0, Math.min(4, expansionStage));
  switch (defId) {
    case 'command_center':
      return 1;
    case 'alloy_factory':
    case 'energy_reactor':
      return cc >= 6 || expBonus >= 3 ? 3 : cc >= 3 ? 2 : 1;
    case 'turret_perimeter':
      return Math.min(6, 1 + Math.floor(cc / 2) + (expBonus >= 2 ? 1 : 0));
    case 'laser_tower':
      return cc < 2 ? 0 : Math.min(4, Math.floor((cc + 1) / 3) + (expBonus >= 3 ? 1 : 0));
    case 'mortar_battery':
      return cc < 4 ? 0 : Math.min(3, Math.floor(cc / 4) + (expBonus >= 4 ? 1 : 0));
    case 'dome_generator':
      return cc >= 5 ? 2 : 1;
    case 'energy_wall':
      return 14 + cc * 6 + expBonus * 6;
    case 'emp_mine':
    case 'cryo_trap':
      return 2 + cc + expBonus;
    default:
      return 1;
  }
}

export function getStructureUnlockHint(defId: GridStructureId): string | null {
  if (defId === 'laser_tower') return 'Откроется на Штабе ур. 2';
  if (defId === 'mortar_battery') return 'Откроется на Штабе ур. 4';
  return null;
}

export function getGridUpgradeCost(
  def: GridStructureDef,
  currentLevel: number
): { alloy: number; crystals: number; plasma: number } {
  const alloy = def.baseAlloyCost + currentLevel * def.alloyCostStep;
  const crystals = def.baseCrystalCost + currentLevel * def.crystalCostStep;
  const plasmaFrom = def.plasmaCostFromLevel ?? 99;
  const nextLv = currentLevel + 1;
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
  width: 1 | 2,
  height: 1 | 2,
  ignoreUid?: string,
  expansionStage = 4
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
  let produced = 8;
  let used = 0;
  for (const item of gridItems) {
    const def = getGridStructureById(item.defId);
    if (def.energyPerLevel < 0) {
      produced += item.level * Math.abs(def.energyPerLevel);
      if (item.defId === 'energy_reactor' && item.specId === 'a') {
        produced += 10;
      }
    } else if (def.energyPerLevel > 0) {
      used += item.level * def.energyPerLevel;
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

  let alloyPerHour = 0;
  let alloyCap = 0;
  let plasmaPerHour = 0;
  let plasmaCap = 0;
  let nanitesPerHour = 0;
  let nanitesCap = 0;

  for (const item of base.gridItems) {
    const ocMult = isItemOverclocked(item, now) ? 1.5 : 1.0;
    if (item.defId === 'alloy_factory') {
      const specYield = item.specId === 'a' ? 1.4 : 1.0;
      const specCap = item.specId === 'b' ? 1.75 : 1.0;
      alloyPerHour += Math.round((14 + item.level * 8) * specYield * ocMult * ccLogisticsMult);
      alloyCap += Math.round((50 + item.level * 25) * specCap);
    } else if (item.defId === 'plasma_synthesizer') {
      const specYield = item.specId === 'a' ? 1.45 : 1.0;
      plasmaPerHour += Math.round((4 + item.level * 3) * specYield * ocMult * ccLogisticsMult);
      plasmaCap += 16 + item.level * 8;
    } else if (item.defId === 'nano_incubator') {
      const specYield = item.specId === 'a' ? 1.45 : 1.0;
      nanitesPerHour += Math.round((6 + item.level * 4) * specYield * ocMult * ccLogisticsMult);
      nanitesCap += 24 + item.level * 12;
    }
  }

  if (alloyCap <= 0) alloyCap = 30;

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
  { id: 'alloy_factory', x: 5, y: 7 },
  { id: 'energy_reactor', x: 10, y: 7 },
  { id: 'synthesis_lab', x: 7, y: 5 },
  { id: 'turret_perimeter', x: 5, y: 5 },
  { id: 'dome_generator', x: 10, y: 5 },
  { id: 'weapon_forge', x: 5, y: 10 },
  { id: 'radar_array', x: 10, y: 10 },
];

export function migrateBuildingsToGrid(buildings: Record<BuildingId, number>): BaseGridItem[] {
  const items: BaseGridItem[] = [
    {
      uid: 'cc_main',
      defId: 'command_center',
      x: 7,
      y: 7,
      width: 2,
      height: 2,
      level: Math.max(1, buildings.command_center || 1),
    },
  ];

  for (const slot of MIGRATION_SLOTS) {
    const lv = buildings[slot.id] || 0;
    if (lv > 0) {
      items.push({
        uid: `${slot.id}_1`,
        defId: slot.id,
        x: slot.x,
        y: slot.y,
        width: 1,
        height: 1,
        level: lv,
      });
    }
  }

  // Ensure at least 1 Alloy Factory exists on fresh or migrated grids
  if (!items.some((i) => i.defId === 'alloy_factory')) {
    items.push({
      uid: 'alloy_factory_1',
      defId: 'alloy_factory',
      x: 5,
      y: 7,
      width: 1,
      height: 1,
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
      x: 7,
      y: 7,
      width: 2,
      height: 2,
      level: Math.max(1, buildings.command_center || 1),
    },
    {
      uid: 'alloy_factory_1',
      defId: 'alloy_factory',
      x: 5,
      y: 7,
      width: 1,
      height: 1,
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
    if (item.defId === 'command_center') continue;

    const isStarterFactory = starterFactoryOld && item.uid === starterFactoryOld.uid;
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
    if (item.specId) {
      const specOpt = def.specializations.find((s) => s.id === item.specId);
      refundCores += specOpt?.coreCost ?? 1;
    }
  }

  const nextItems: BaseGridItem[] = [
    {
      uid: ccOld?.uid || 'cc_main',
      defId: 'command_center',
      x: 7,
      y: 7,
      width: 2,
      height: 2,
      level: ccOld?.level || 1,
      specId: ccOld?.specId,
    },
    {
      uid: starterFactoryOld?.uid || 'alloy_factory_1',
      defId: 'alloy_factory',
      x: 5,
      y: 7,
      width: 1,
      height: 1,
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
