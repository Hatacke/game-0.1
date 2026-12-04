import {
  EnemyType,
  FieldObjectKind,
  MissionConfig,
  MissionObjectiveType,
  SectorConfig,
  SectorId,
  WaveConfig,
  WaveSpawnEntry,
} from '../types/game';

export const EXPANSION_SECTORS: SectorConfig[] = [
  {
    id: 9,
    roman: 'IX',
    name: 'Магмовый Разлом',
    subtitle: 'Раскалённый тектонический жёлоб',
    modifierType: 'lava_eruptions',
    modifierName: 'Лавовые выбросы',
    modifierDescription:
      'Каждые 12 сек. раскалённая волна обжигает одну из линий, нанося урон и врагам, и вражеским щитам.',
    lore: 'На глубине под Пепельным Периметром тектонические плиты разорвались под тяжестью фабрик Роя. Здесь потоки расплавленного базальта рвутся наружу прямо во время сражения, а ядром сектора командует Вулкан-Титан.',
    palette: {
      bgTop: '#1A0805',
      bgBottom: '#2F1008',
      laneFill: 'rgba(38, 13, 8, 0.6)',
      laneActiveFill: 'rgba(249, 115, 22, 0.14)',
      laneBorder: 'rgba(249, 115, 22, 0.24)',
      gridLine: 'rgba(251, 146, 60, 0.09)',
      allyPrimary: '#FB923C',
      allySecondary: '#FED7AA',
      enemyPrimary: '#EF4444',
      enemyAccent: '#F97316',
      accentHex: '#F97316',
      surfaceTint: 'rgba(249, 115, 22, 0.1)',
    },
  },
  {
    id: 10,
    roman: 'X',
    name: 'Облачный Шпиль',
    subtitle: 'Высотные ветровые коридоры',
    modifierType: 'tailwind_storm',
    modifierName: 'Попутный шторм',
    modifierDescription:
      'Скорость снарядов и темп стрельбы Героя повышены на 20%, но враги также наступают на 15% быстрее.',
    lore: 'Верхние стратосферные платформы над Шпилем охвачены постоянными ионными ураганами. Ускоренные воздушные потоки несут и ваши снаряды, и боевые крылья Буревестника.',
    palette: {
      bgTop: '#071525',
      bgBottom: '#0F2740',
      laneFill: 'rgba(11, 28, 48, 0.6)',
      laneActiveFill: 'rgba(56, 189, 248, 0.14)',
      laneBorder: 'rgba(56, 189, 248, 0.24)',
      gridLine: 'rgba(125, 211, 252, 0.09)',
      allyPrimary: '#38BDF8',
      allySecondary: '#E0F2FE',
      enemyPrimary: '#F472B6',
      enemyAccent: '#60A5FA',
      accentHex: '#38BDF8',
      surfaceTint: 'rgba(56, 189, 248, 0.1)',
    },
  },
  {
    id: 11,
    roman: 'XI',
    name: 'Нейросеть Призрака',
    subtitle: 'Голографический узел шифрования',
    modifierType: 'digital_fog',
    modifierName: 'Цифровой туман',
    modifierDescription:
      'Враги в верхней трети поля скрыты помехами: они полупрозрачны и получают на 25% меньше урона, пока не спустятся ниже.',
    lore: 'Сектор, полностью затянутый шифровальной завесой Призрачного Матриарха. Обычные сенсоры теряют цели на дальней дистанции, а в строю впервые массово идут Фантомы.',
    palette: {
      bgTop: '#110922',
      bgBottom: '#1D1038',
      laneFill: 'rgba(20, 12, 42, 0.62)',
      laneActiveFill: 'rgba(168, 85, 247, 0.14)',
      laneBorder: 'rgba(168, 85, 247, 0.24)',
      gridLine: 'rgba(192, 132, 252, 0.09)',
      allyPrimary: '#C084FC',
      allySecondary: '#F3E8FF',
      enemyPrimary: '#94A3B8',
      enemyAccent: '#A855F7',
      accentHex: '#A855F7',
      surfaceTint: 'rgba(168, 85, 247, 0.1)',
    },
  },
  {
    id: 12,
    roman: 'XII',
    name: 'Токсичные Отстойники',
    subtitle: 'Химические коллекторы охлаждения',
    modifierType: 'corrosion',
    modifierName: 'Коррозия',
    modifierDescription:
      'Едкие испарения ослабляют броню и энергощиты на 30%, а критические удары дополнительно отравляют врагов.',
    lore: 'Заброшенные отстойники реакторных хладагентов стали колыбелью Гидры Коррозии. Броня машин здесь разъедается на глазах, но каждый меткий крит превращается в смертельный яд.',
    palette: {
      bgTop: '#0B1707',
      bgBottom: '#152B0D',
      laneFill: 'rgba(15, 32, 11, 0.62)',
      laneActiveFill: 'rgba(132, 204, 22, 0.14)',
      laneBorder: 'rgba(132, 204, 22, 0.24)',
      gridLine: 'rgba(163, 230, 53, 0.09)',
      allyPrimary: '#84CC16',
      allySecondary: '#ECFCCB',
      enemyPrimary: '#4ADE80',
      enemyAccent: '#F97316',
      accentHex: '#84CC16',
      surfaceTint: 'rgba(132, 204, 22, 0.1)',
    },
  },
  {
    id: 13,
    roman: 'XIII',
    name: 'Магнитный Коллайдер',
    subtitle: 'Ускорительное кольцо полюсов',
    modifierType: 'polarity_shift',
    modifierName: 'Смена полярности',
    modifierDescription:
      'Каждые 12 сек. мощное магнитное поле стягивает врагов к центральной линии и усиливает темп огня на 4 сек.',
    lore: 'Гигантское кольцо электромагнитов, способное сбивать вражеские отряды в один коридор. Здесь правят Магнитный Колосс и проекторы силовых полей.',
    palette: {
      bgTop: '#06171C',
      bgBottom: '#0B2A33',
      laneFill: 'rgba(8, 32, 40, 0.62)',
      laneActiveFill: 'rgba(34, 211, 238, 0.14)',
      laneBorder: 'rgba(34, 211, 238, 0.24)',
      gridLine: 'rgba(34, 211, 238, 0.09)',
      allyPrimary: '#22D3EE',
      allySecondary: '#CFFAFE',
      enemyPrimary: '#60A5FA',
      enemyAccent: '#22D3EE',
      accentHex: '#22D3EE',
      surfaceTint: 'rgba(34, 211, 238, 0.1)',
    },
  },
  {
    id: 14,
    roman: 'XIV',
    name: 'Забытый Полигон',
    subtitle: 'Склады устаревших вооружений',
    modifierType: 'minefield',
    modifierName: 'Минное поле',
    modifierDescription:
      'На тактических линиях в 2 раза чаще появляются интерактивные ЭМИ-мины и взрывные плазменные бочки.',
    lore: 'Полигон испытаний первых оборонных систем до начала Обвала Сети. Поле усеяно взрывоопасными зарядами, а за арсеналом надзирает боевая платформа Арсенал-0.',
    palette: {
      bgTop: '#171206',
      bgBottom: '#29200A',
      laneFill: 'rgba(34, 26, 9, 0.62)',
      laneActiveFill: 'rgba(245, 158, 11, 0.14)',
      laneBorder: 'rgba(245, 158, 11, 0.24)',
      gridLine: 'rgba(251, 191, 36, 0.09)',
      allyPrimary: '#F59E0B',
      allySecondary: '#FEF3C7',
      enemyPrimary: '#FB923C',
      enemyAccent: '#EF4444',
      accentHex: '#F59E0B',
      surfaceTint: 'rgba(245, 158, 11, 0.1)',
    },
  },
  {
    id: 15,
    roman: 'XV',
    name: 'Квантовый Лабиринт',
    subtitle: 'Узел пространственной петли',
    modifierType: 'duplication',
    modifierName: 'Дубликация',
    modifierDescription:
      'Каждый 10-й выстрел Героя дублируется дополнительным зарядом, но элитные враги могут фазово смещаться.',
    lore: 'Внутри квантовых зеркал время расщепляется на параллельные ветви. Хронос манипулирует ходом боя, а каждое десятое попадание вашего орудия находит эхо-дубликат.',
    palette: {
      bgTop: '#0C0B22',
      bgBottom: '#16143C',
      laneFill: 'rgba(18, 16, 48, 0.62)',
      laneActiveFill: 'rgba(129, 140, 248, 0.14)',
      laneBorder: 'rgba(129, 140, 248, 0.24)',
      gridLine: 'rgba(165, 180, 252, 0.09)',
      allyPrimary: '#818CF8',
      allySecondary: '#E0E7FF',
      enemyPrimary: '#C084FC',
      enemyAccent: '#6366F1',
      accentHex: '#818CF8',
      surfaceTint: 'rgba(129, 140, 248, 0.1)',
    },
  },
  {
    id: 16,
    roman: 'XVI',
    name: 'Багровый Завод',
    subtitle: 'Главный сборочный конвейер Роя',
    modifierType: 'conveyor',
    modifierName: 'Конвейер',
    modifierDescription:
      'Ускоренный выход подкреплений Роя, но +35% к добываемому боевому золоту и скорости заряда Овердрайва.',
    lore: 'Непрерывно грохочущие сборочные линии, питающие армии Роя. Мега-Конвейер выпускает Делителей и Сапёров волна за волной, но трофейного ресурса здесь в избытке.',
    palette: {
      bgTop: '#1B060D',
      bgBottom: '#2E0B16',
      laneFill: 'rgba(38, 9, 20, 0.62)',
      laneActiveFill: 'rgba(244, 63, 94, 0.14)',
      laneBorder: 'rgba(244, 63, 94, 0.25)',
      gridLine: 'rgba(251, 113, 133, 0.09)',
      allyPrimary: '#F43F5E',
      allySecondary: '#FFE4E6',
      enemyPrimary: '#FB7185',
      enemyAccent: '#F59E0B',
      accentHex: '#F43F5E',
      surfaceTint: 'rgba(244, 63, 94, 0.1)',
    },
  },
  {
    id: 17,
    roman: 'XVII',
    name: 'Орбитальные Руины',
    subtitle: 'Пояс разрушенных станций',
    modifierType: 'meteor_shower',
    modifierName: 'Метеоритный дождь',
    modifierDescription:
      'Периодически сверху падают огненные обломки — сбейте их в воздухе ради золота и Овердрайва, прежде чем они заденут Бастион.',
    lore: 'Внешнее кольцо обломков, притянутых Звёздным Пожирателем. Горящие болиды прорезают атмосферу прямо над позициями Цитадели.',
    palette: {
      bgTop: '#160B18',
      bgBottom: '#29122B',
      laneFill: 'rgba(32, 14, 36, 0.62)',
      laneActiveFill: 'rgba(251, 146, 60, 0.14)',
      laneBorder: 'rgba(251, 146, 60, 0.24)',
      gridLine: 'rgba(249, 115, 22, 0.09)',
      allyPrimary: '#FB923C',
      allySecondary: '#FFEDD5',
      enemyPrimary: '#F472B6',
      enemyAccent: '#FB923C',
      accentHex: '#FB923C',
      surfaceTint: 'rgba(251, 146, 60, 0.1)',
    },
  },
  {
    id: 18,
    roman: 'XVIII',
    name: 'Сердце Нексуса',
    subtitle: 'Первичный престол Машинного Роя',
    modifierType: 'singularity_flux',
    modifierName: 'Сингулярность',
    modifierDescription:
      'Каждые 15 сек. перестраивает реальность, поочерёдно включая эффекты разгона, криошторма и квантового резонанса.',
    lore: 'Абсолютный центр всех восемнадцати секторов энергосети. Здесь восседает Абсолютный Нексус — трёхфазный сверхразум, победа над которым навсегда освободит Эпоху Цитадели.',
    palette: {
      bgTop: '#0E0A16',
      bgBottom: '#1D1429',
      laneFill: 'rgba(24, 16, 36, 0.64)',
      laneActiveFill: 'rgba(250, 204, 21, 0.15)',
      laneBorder: 'rgba(250, 204, 21, 0.26)',
      gridLine: 'rgba(253, 224, 71, 0.1)',
      allyPrimary: '#FDE047',
      allySecondary: '#FEF9C3',
      enemyPrimary: '#F43F5E',
      enemyAccent: '#FACC15',
      accentHex: '#FDE047',
      surfaceTint: 'rgba(250, 204, 21, 0.1)',
    },
  },
];

/**
 * Logarithmic-smooth HP multiplier for sectors 9..18 so progression feels challenging yet fair
 * with 25-level Meta Upgrades & Citadel Base bonuses.
 */
export function getExpansionEnemyHpScale(sectorId: number): number {
  if (sectorId <= 8) return 1;
  const s = sectorId - 8; // 1..10
  return Number((4.95 + s * 0.68).toFixed(2));
}

interface SectorBlueprint {
  sectorId: SectorId;
  bossType: EnemyType;
  bossName: string;
  bossIntro: string;
  bossPhase2: string;
  names: [string, string, string, string, string];
  primaryPool: EnemyType[];
  secondaryPool: EnemyType[];
  elitePool: EnemyType[];
  signatureObjects: FieldObjectKind[];
}

const SECTOR_BLUEPRINTS: SectorBlueprint[] = [
  {
    sectorId: 9,
    bossType: 'boss_vulcan',
    bossName: 'Вулкан-Титан',
    bossIntro: 'Магмовые затворы открыты! Вулкан-Титан разогревает линии!',
    bossPhase2: 'Вторая фаза Титана! Приготовьтесь менять линии при выбросах!',
    names: [
      'Раскалённый спуск',
      'Базальтовые шлюзы',
      'Тепловой коллектор',
      'Пепельная печь',
      'Вулкан-Титан',
    ],
    primaryPool: ['scout', 'berserker', 'shieldbearer'],
    secondaryPool: ['stealth', 'sapper', 'splitter'],
    elitePool: ['berserker', 'breaker', 'juggernaut'],
    signatureObjects: ['plasma_barrel', 'crystal', 'data_capsule'],
  },
  {
    sectorId: 10,
    bossType: 'boss_stormbird',
    bossName: 'Буревестник',
    bossIntro: 'Внимание! Буревестник вошёл в воздушный коридор!',
    bossPhase2: 'Буревестник ускорил перелёты! Ловите его «Перехватом»!',
    names: [
      'Ветряной мост',
      'Стратосферный заслон',
      'Грозовой фронт',
      'Аэродинамический рубеж',
      'Буревестник',
    ],
    primaryPool: ['scout', 'phase_jumper', 'splitter'],
    secondaryPool: ['sniper', 'stealth', 'jammer'],
    elitePool: ['phase_jumper', 'chrono', 'sniper'],
    signatureObjects: ['overclock_beacon', 'emp_mine', 'data_capsule'],
  },
  {
    sectorId: 11,
    bossType: 'boss_matriarch',
    bossName: 'Призрачный Матриарх',
    bossIntro: 'Голографические помехи! Призрачный Матриарх создаёт двойников!',
    bossPhase2: 'Матриарх усилил иллюзии — следите за истинным контуром ядра!',
    names: [
      'Завеса шифрования',
      'Слепой сектор',
      'Ложные эхо',
      'Архитектура иллюзий',
      'Призрачный Матриарх',
    ],
    primaryPool: ['stealth', 'phase_jumper', 'scout'],
    secondaryPool: ['jammer', 'leech', 'mirror'],
    elitePool: ['stealth', 'jammer', 'carrier'],
    signatureObjects: ['data_capsule', 'cooldown_reset', 'emp_cell'],
  },
  {
    sectorId: 12,
    bossType: 'boss_corrosion_hydra',
    bossName: 'Гидра Коррозии',
    bossIntro: 'Из кислотных резервуаров поднимается Гидра Коррозии!',
    bossPhase2: 'Гидра регенерирует узлы — сбивайте её боковые головы!',
    names: [
      'Кислотные протоки',
      'Коррозийный шлюз',
      'Хим-реактор',
      'Шламовый бастион',
      'Гидра Коррозии',
    ],
    primaryPool: ['splitter', 'medic', 'shield_proj'],
    secondaryPool: ['breaker', 'berserker', 'incubator'],
    elitePool: ['medic', 'breaker', 'juggernaut'],
    signatureObjects: ['repair_container', 'plasma_barrel', 'data_capsule'],
  },
  {
    sectorId: 13,
    bossType: 'boss_magnet_colossus',
    bossName: 'Магнитный Колосс',
    bossIntro: 'Магнитный Колосс искажает траектории снарядов на линиях!',
    bossPhase2: 'Полярность переключена! Обходите отражающую линию Колосса!',
    names: [
      'Индукционный пояс',
      'Катушки притяжения',
      'Магнитный фокус',
      'Полюсный барьер',
      'Магнитный Колосс',
    ],
    primaryPool: ['shield_proj', 'shieldbearer', 'mirror'],
    secondaryPool: ['mortar', 'breaker', 'sapper'],
    elitePool: ['mirror', 'shield_proj', 'commander'],
    signatureObjects: ['grav_anchor', 'emp_mine', 'gold_safe'],
  },
  {
    sectorId: 14,
    bossType: 'boss_arsenal',
    bossName: 'Арсенал-0',
    bossIntro: 'Древняя платформа Арсенал-0 переходит к ракетному обстрелу!',
    bossPhase2: 'Ракетные люки Арсенала-0 раскрыты — сбивайте снаряды в небе!',
    names: [
      'Минный коридор',
      'Ракетные шахты',
      'Пороховой склад',
      'Батарея прикрытия',
      'Арсенал-0',
    ],
    primaryPool: ['sapper', 'mortar', 'breaker'],
    secondaryPool: ['berserker', 'shieldbearer', 'incubator'],
    elitePool: ['mortar', 'breaker', 'juggernaut'],
    signatureObjects: ['emp_mine', 'plasma_barrel', 'repair_container'],
  },
  {
    sectorId: 15,
    bossType: 'boss_chronos_x',
    bossName: 'Хронос',
    bossIntro: 'Искажение времени! Хронос готовит восстановление прочности!',
    bossPhase2: 'Хронос ускорил темпоральный каст — сбивайте его любым способом!',
    names: [
      'Разлом секунд',
      'Зеркало времени',
      'Петля ускорения',
      'Темпоральный замок',
      'Хронос',
    ],
    primaryPool: ['chrono', 'phase_jumper', 'leech'],
    secondaryPool: ['jammer', 'mirror', 'sniper'],
    elitePool: ['chrono', 'jammer', 'carrier'],
    signatureObjects: ['cooldown_reset', 'grav_anchor', 'overclock_beacon'],
  },
  {
    sectorId: 16,
    bossType: 'boss_megaconveyor',
    bossName: 'Мега-Конвейер',
    bossIntro: 'Заработали сборочные ангары Мега-Конвейера! Уничтожьте фланги!',
    bossPhase2: 'Конвейер на максимуме — остановите выпуск Делителей и Сапёров!',
    names: [
      'Пресс-линия А',
      'Сборочный цех',
      'Поток репликаторов',
      'Топливный мост',
      'Мега-Конвейер',
    ],
    primaryPool: ['splitter', 'sapper', 'scout'],
    secondaryPool: ['carrier', 'incubator', 'breaker'],
    elitePool: ['carrier', 'commander', 'juggernaut'],
    signatureObjects: ['gold_safe', 'plasma_barrel', 'data_capsule'],
  },
  {
    sectorId: 17,
    bossType: 'boss_stardevourer',
    bossName: 'Звёздный Пожиратель',
    bossIntro: 'Звёздный Пожиратель притягивает метеориты прямо на поле боя!',
    bossPhase2: 'Солнечный коллапс Пожирателя — сбивайте падающие обломки!',
    names: [
      'Метеорный след',
      'Обломки орбиты',
      'Звёздная корона',
      'Гравитационный шторм',
      'Звёздный Пожиратель',
    ],
    primaryPool: ['berserker', 'mortar', 'stealth'],
    secondaryPool: ['leech', 'commander', 'mirror'],
    elitePool: ['commander', 'mortar', 'juggernaut'],
    signatureObjects: ['overclock_beacon', 'repair_container', 'emp_mine'],
  },
  {
    sectorId: 18,
    bossType: 'boss_nexus_abs',
    bossName: 'Абсолютный Нексус',
    bossIntro: 'Финальный враг Эпохи Цитадели — Абсолютный Нексус пробудился!',
    bossPhase2: 'Нексус перестраивает ядра и комбинирует все аномалии Разлома!',
    names: [
      'Преддверие Престола',
      'Бастион Сингулярности',
      'Эшелон Абсолюта',
      'Врата Перворазума',
      'Абсолютный Нексус',
    ],
    primaryPool: ['commander', 'chrono', 'mirror'],
    secondaryPool: ['breaker', 'incubator', 'mortar'],
    elitePool: ['commander', 'juggernaut', 'carrier'],
    signatureObjects: ['data_capsule', 'cooldown_reset', 'overclock_beacon'],
  },
];

function buildMissionForSector(
  bp: SectorBlueprint,
  numberInSector: 1 | 2 | 3 | 4,
  globalIndex: number
): MissionConfig {
  const sIdx = bp.sectorId - 8; // 1..10
  const id = `${bp.sectorId}-${numberInSector}`;
  const isBoss = numberInSector === 4;
  const name = isBoss ? bp.names[4] : bp.names[numberInSector - 1];

  const objectiveCycle: MissionObjectiveType[] = [
    'survive_waves',
    'collect_crystals',
    'timed_elimination',
    'defeat_boss',
  ];
  const objectiveType = objectiveCycle[numberInSector - 1];

  const waveCount = isBoss ? 3 : numberInSector >= 3 ? 5 : 4;
  const waves: WaveConfig[] = [];

  for (let w = 0; w < waveCount; w++) {
    const isFinalWave = w === waveCount - 1;
    const spawns: WaveSpawnEntry[] = [];

    const unitA = bp.primaryPool[w % bp.primaryPool.length];
    const unitB = bp.secondaryPool[(w + numberInSector) % bp.secondaryPool.length];
    const unitC = bp.elitePool[(w + numberInSector) % bp.elitePool.length];

    if (isBoss && isFinalWave) {
      // Boss mission final wave: focus on the Boss itself with light escort (<= 4 units)
      spawns.push({
        type: bp.bossType,
        count: 1,
        interval: 1,
        delay: 1.6,
        lanes: [1],
      });
      spawns.push({
        type: unitA,
        count: 2,
        interval: 5.5,
        delay: 5.0,
      });
      spawns.push({
        type: unitB,
        count: 2,
        interval: 6.5,
        delay: 9.5,
        elite: sIdx >= 6,
      });
    } else if (isBoss) {
      // Strictly 2 short warm-up waves (~28-32 enemies total combined)
      spawns.push({
        type: unitA,
        count: 7 + w + Math.min(2, Math.floor(sIdx / 4)),
        interval: Math.max(0.68, Number((1.22 - sIdx * 0.02).toFixed(2))),
        delay: 0.5,
        elite: false,
      });
      spawns.push({
        type: unitB,
        count: 4 + w,
        interval: Math.max(0.95, Number((1.8 - sIdx * 0.03).toFixed(2))),
        delay: 2.0,
        lanes: w % 2 === 0 ? [0, 2] : [1, 0, 2],
        elite: w === 1 && sIdx >= 5,
      });
      if (w === 1) {
        spawns.push({
          type: unitC,
          count: 2,
          interval: 2.6,
          delay: 3.8,
          elite: sIdx >= 6,
        });
      }
    } else {
      // Regular mission wave: +45-50% enemies paced across staggered echelons (~16-24 units/wave)
      const speedFactor = objectiveType === 'timed_elimination' ? 0.88 : 1;
      spawns.push({
        type: unitA,
        count: 8 + w + Math.min(4, Math.floor(sIdx / 2)),
        interval: Math.max(0.72, Number(((1.38 - sIdx * 0.02) * speedFactor).toFixed(2))),
        delay: 0.5,
        elite: w >= 2 && sIdx >= 4,
      });
      spawns.push({
        type: unitB,
        count: 5 + Math.min(4, w + Math.floor(sIdx / 3)),
        interval: Math.max(0.95, Number(((1.85 - sIdx * 0.025) * speedFactor).toFixed(2))),
        delay: 2.8,
        lanes: w % 2 === 0 ? [0, 2] : [1, 0, 2],
        elite: isFinalWave && sIdx >= 3,
      });
      spawns.push({
        type: unitC,
        count: isFinalWave ? 3 + Math.floor(sIdx / 4) : 2 + Math.floor((w + sIdx / 4) / 2),
        interval: Number((2.3 * speedFactor).toFixed(2)),
        delay: 5.8,
        elite: isFinalWave || (w >= 2 && sIdx >= 5),
      });
    }

    const sigObj = bp.signatureObjects[w % bp.signatureObjects.length];
    const fieldItems: Partial<Record<FieldObjectKind, number>> = {
      [sigObj]: 1,
    };
    if (isFinalWave) {
      fieldItems.data_capsule = 1;
    }

    waves.push({
      spawns,
      crystals: objectiveType === 'collect_crystals' ? 2 : w % 2 === 0 ? 1 : 2,
      empCells: w === 1 ? 1 : 0,
      repairPods: isFinalWave ? 1 : 0,
      fieldItems,
      iskraHint:
        w === 0
          ? isBoss
            ? `Финал сектора ${bp.sectorId}: приближается ${bp.bossName}. Используйте навыки Цитадели!`
            : `Сектор ${bp.sectorId}: зафиксированы новые сигнатуры Роя. Меняйте линии и ловите объекты.`
          : undefined,
    });
  }

  let objectiveLabel = waveCount === 5 ? `Удержать ${waveCount} волн` : `Удержать ${waveCount} волны`;
  let targetCount = waveCount;
  let timeLimitSec: number | undefined;

  if (objectiveType === 'collect_crystals') {
    targetCount = 4;
    objectiveLabel = 'Разбить 4 энергокристалла';
  } else if (objectiveType === 'timed_elimination') {
    targetCount = 26 + sIdx;
    timeLimitSec = 165;
    objectiveLabel = `Сбить ${targetCount} целей за ${timeLimitSec}с`;
  } else if (objectiveType === 'defeat_boss') {
    targetCount = 1;
    objectiveLabel = `Победить: ${bp.bossName}`;
  }

  return {
    id,
    index: globalIndex,
    sectorId: bp.sectorId,
    numberInSector,
    name,
    objectiveType,
    objectiveLabel,
    targetCount,
    timeLimitSec,
    bossType: isBoss ? bp.bossType : undefined,
    crystalRewardFirst: 26 + sIdx * 3 + (isBoss ? 20 : 0),
    crystalRewardReplay: 12 + Math.floor(sIdx * 1.5) + (isBoss ? 8 : 0),
    alloyReward: 16 + sIdx * 4 + (isBoss ? 20 : 0),
    techDataReward: 8 + sIdx * 2 + (isBoss ? 12 : 0),
    briefing:
      isBoss
        ? `Решающий штурм сектора ${bp.sectorId}. Уничтожьте ${bp.bossName}, чтобы открыть новое орудие и продвинуться к Сердцу Нексуса.`
        : `Вылазка в сектор ${bp.sectorId} («${name}»). Сбивайте капсулы данных и используйте особенности локации в свою пользу.`,
    bossIntroLine: isBoss ? bp.bossIntro : undefined,
    bossPhaseTwoLine: isBoss ? bp.bossPhase2 : undefined,
    waves,
  };
}

// Explicitly generate all 40 levels (10 sectors 9..18 × 4 missions = indices 32..71)
export const EXPANSION_MISSIONS: MissionConfig[] = (() => {
  const list: MissionConfig[] = [];
  let idx = 32; // Follows Sectors I–VIII (32 missions: indices 0..31)
  for (const bp of SECTOR_BLUEPRINTS) {
    for (const num of [1, 2, 3, 4] as const) {
      list.push(buildMissionForSector(bp, num, idx));
      idx += 1;
    }
  }
  return list;
})();

export const EXPANSION_EPILOGUE_STORY = {
  title: 'Абсолютный Нексус сокрушён',
  subtitle: 'Все восемнадцать секторов освобождены · Эпоха Цитадели',
  paragraphs: [
    'Тройное ядро Абсолютного Нексуса раскалывается под объединённым огнём Героя, турелей Цитадели и орбитальных разрядов. Весь Машинный Рой от Пепельного Периметра до Сердца Нексуса теряет единый управляющий сигнал.',
    'Над восемнадцатью секторами впервые за десятилетия зажигаются чистые маяки энергосети. Инженеры Базы приступают к восстановлению городов, а Арсенал и Лаборатория Синтеза навсегда закрепляют превосходство человечества.',
    '«Мы прошли весь путь от трёх базовых линий до самого трона Нексуса, командир, — произносит Искра. — Но космос за Разломом велик: Бесконечный рубеж и Оборона Базы всегда будут ждать вашего приказа.»',
  ],
};
