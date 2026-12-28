import {
  EnemyArchiveEntry,
  EnemyType,
  FieldObjectKind,
  LocationModifierType,
  MissionConfig,
  MissionObjectiveType,
  SectorConfig,
  SectorId,
  WaveConfig,
  WaveSpawnEntry,
  WeaponDef,
} from '../types/game';

/**
 * АКТ IV: «ЗВЁЗДНАЯ БЕЗДНА» (Секторы XLIX–LVIII — 10 секторов, 50 миссий,
 * 5 новых врагов, 10 уникальных боссов, 5 экзотических орудий и финальный эпилог).
 */

export const ACT4_ENEMY_ARCHIVE: EnemyArchiveEntry[] = [
  // ==================== 5 НОВЫХ ВРАГОВ АКТА IV ====================
  {
    type: 'astral_lancer',
    name: 'Астральный копьеносец',
    role: 'Гиперзвуковой сместитель',
    threatLevel: 'Критическая',
    description:
      'Хищный перехватчик Звёздной Бездны. Совершает резкие фазовые броски между линиями и ускоряется на подлёте к «Бастиону».',
    tactic: 'Замедляйте «Стазис-штормом» или «Клинком Затмения», сбивайте точным «Перехватом».',
    accentColor: '#38BDF8',
  },
  {
    type: 'singularity_orb',
    name: 'Сфера Сингулярности',
    role: 'Гравитационный подавитель',
    threatLevel: 'Критическая',
    description:
      'Автономный сферический реактор, вытягивающий заряд щитов «Бастиона» и Овердрайва с дальней дистанции.',
    tactic: 'Уничтожайте в первую очередь пробивным оружием или орбитальным ударом.',
    accentColor: '#A855F7',
  },
  {
    type: 'entropy_sentinel',
    name: 'Часовой Энтропии',
    role: 'Тяжёлый фазовый щитоносец',
    threatLevel: 'Критическая',
    description:
      'Тяжелобронированный хранитель Бездны с циклическим отражающим экраном, снижающим входящий огонь с фронта.',
    tactic: 'Пробивайте экран «Перехватом», навыками или орудиями с высоким бронебоем.',
    accentColor: '#22D3EE',
  },
  {
    type: 'abyssal_leecher',
    name: 'Пиявка Бездны',
    role: 'Дистанционный энергопаразит',
    threatLevel: 'Критическая',
    description:
      'Закрепляется в глубине поля боя, перекачивает энергию щита «Бастиона» и ускоряет соседних бойцов Бездны.',
    tactic: 'Выцеливайте на дальних линиях дальнобойными или цепными орудиями.',
    accentColor: '#FB7185',
  },
  {
    type: 'cosmic_juggernaut',
    name: 'Космический Джаггернаут',
    role: 'Сверхтяжёлый штурмовой титан',
    threatLevel: 'Запредельная',
    description:
      'Колоссальная осадная платформа из тёмного сплава, ведущая непрерывный плазменный обстрел по своей линии.',
    tactic: 'Накладывайте уязвимость, комбинируйте «Омега-резонанс» и концентрированный огонь.',
    accentColor: '#FDE047',
  },

  // ==================== 10 НОВЫХ БОССОВ АКТА IV ====================
  {
    type: 'boss_abyss_warden',
    name: 'Страж Бездны',
    role: 'Босс Сектора XLIX',
    threatLevel: 'Абсолютная',
    description:
      'Хранитель внешнего порога Звёздной Бездны. Перекрывает линии фазовыми барьерами и призывает Астральных копьеносцев.',
    tactic: 'Сносите правую Эгиду, меняйте линии и бейте усиленным «Перехватом» в открытый сектор.',
    accentColor: '#38BDF8',
  },
  {
    type: 'boss_astral_seraph',
    name: 'Астральный Серафим',
    role: 'Босс Сектора L',
    threatLevel: 'Абсолютная',
    description:
      'Крылатый конструкт с парными орбитальными разломами, непрерывно подпитывающими его корпус и свиту.',
    tactic: 'Разрушьте оба боковых разлома на флангах, чтобы остановить ремонт и призыв.',
    accentColor: '#22D3EE',
  },
  {
    type: 'boss_gravity_archon',
    name: 'Архонт Гравитации',
    role: 'Босс Сектора LI',
    threatLevel: 'Абсолютная',
    description:
      'Владыка грави-аномалий, сковывающий одну из линий ледяным полем и заряжающий сокрушительный луч.',
    tactic: 'Сбивайте зарядку луча по центральной линии и не задерживайтесь в зоне заморозки.',
    accentColor: '#A855F7',
  },
  {
    type: 'boss_dark_forge_titan',
    name: 'Титан Тёмной Кузни',
    role: 'Босс Сектора LII',
    threatLevel: 'Абсолютная',
    description:
      'Гигантский осадный титан, сбрасывающий броню во второй фазе ради шквала из всех орудийных башен.',
    tactic: 'Уничтожьте правый щит и левый силовой пилон, затем разрядите Овердрайв.',
    accentColor: '#F97316',
  },
  {
    type: 'boss_prism_sovereign',
    name: 'Владыка Призмы',
    role: 'Босс Сектора LIII',
    threatLevel: 'Абсолютная',
    description:
      'Мастер преломления реальности, вращающий зеркальные щиты и призывающий Часовых Энтропии.',
    tactic: 'Отслеживайте золотую уязвимую линию и снимайте фланговые узлы.',
    accentColor: '#60A5FA',
  },
  {
    type: 'boss_pulsar_leviathan',
    name: 'Пульсарный Левиафан',
    role: 'Босс Сектора LIV · Омега',
    threatLevel: 'Запредельная',
    description:
      'Сверхмассивный звёздный левиафан класса Омега с пульсирующим полем заморозки и шквалом осколков.',
    tactic: 'Сбивайте осколки на подлёте и держите навыки на вторую фазу боя.',
    accentColor: '#2DD4BF',
  },
  {
    type: 'boss_chrono_nemesis',
    name: 'Хроно-Немезида',
    role: 'Босс Сектора LV',
    threatLevel: 'Запредельная',
    description:
      'Безжалостная охотница вне времени, способная откатывать свою прочность и ускорять эскорт.',
    tactic: 'Срывайте «Откат времени» массированным огнём по центру и выбивайте фланговые турели.',
    accentColor: '#C084FC',
  },
  {
    type: 'boss_crimson_behemoth',
    name: 'Багровый Бегемот',
    role: 'Босс Сектора LVI · Омега',
    threatLevel: 'Запредельная',
    description:
      'Багровый дредноут класса Омега, несущий на борту тяжёлые орудия затмения и рой Космических Джаггернаутов.',
    tactic: 'Ловите уязвимую линию «Перехватом» и не подпускайте эскорт к щитам «Бастиона».',
    accentColor: '#FB7185',
  },
  {
    type: 'boss_supernova_avatar',
    name: 'Аватар Сверхновой',
    role: 'Босс Сектора LVII',
    threatLevel: 'Запредельная',
    description:
      'Пылающее воплощение коллапсирующей звезды. В критической фазе сбрасывает броню и бьёт по всем линиям.',
    tactic: 'Сбивайте каст перегрева по центру и используйте защитные навыки при вспышках.',
    accentColor: '#FBBF24',
  },
  {
    type: 'boss_eternal_horizon',
    name: 'Вечный Горизонт',
    role: 'Босс Сектора LVIII · Омега',
    threatLevel: 'Запредельная',
    description:
      'Первородный страж горизонта событий. Три яростные фазы, фланговые ядра и непрерывный штурм элиты.',
    tactic: 'Задействуйте лучшее экзотическое оружие, все четыре линии и полную мощь «Бастиона»!',
    accentColor: '#FDE047',
  },
  {
    type: 'boss_astral_colossus',
    name: 'Астральный Колосс',
    role: 'Босс Сектора LIX · Омега',
    threatLevel: 'Запредельная',
    description:
      'Монолитный страж врат Сердца Бездны. Блокирует центральные линии силовыми щитами, призывает Космических Джаггернаутов и накрывает поле гравитационными штормами.',
    tactic: 'Сносите боковые силовые модули, следите за открытой линией и копите «Овердрайв» к третьей фазе.',
    accentColor: '#60A5FA',
  },
  {
    type: 'boss_rift_overlord',
    name: 'Владыка Сердца Разлома',
    role: 'Финальный Босс Кампании (Сектор LX · Омега)',
    threatLevel: 'Запредельная',
    description:
      'Верховный перворазум Машинного Роя и источник всех шести актов вторжения. Комбинирует перегрев линий, откат прочности, крио-блокировки и призыв элитной гвардии Бездны.',
    tactic: 'Срывайте центральный каст, разрушайте оба фланговых ядра и используйте весь Арсенал «Бастиона»!',
    accentColor: '#FDE047',
  },
];

export const ACT4_WEAPONS: WeaponDef[] = [
  {
    id: 'abyss_disruptor',
    name: 'Дезинтегратор Бездны',
    tagline: 'Экзотика · Пробой и уязвимость',
    description:
      'Орудие Сектора XLVIII: пронзает 3 цели, игнорирует 70% брони, накладывает +22% уязвимости на 3 сек. и бьёт дугой каждый 3-й выстрел.',
    isExotic: true,
    unlockSource: 'boss',
    unlockBossId: 'boss_beyond_absolute',
    unlockBossName: 'Абсолют За Пределом · Омега',
    unlockSectorId: 48,
    unlockMissionId: '48-5',
    unlockLabel: 'Босс: Абсолют За Пределом · Омега (Акт V, Сектор XLVIII)',
    damageMult: 1.12,
    fireRateMult: 1.24,
    armorPierce: 0.7,
    pierceCount: 3,
    splashRadius: 0,
    splashMult: 0,
    chainEveryNShots: 3,
    rampPerHit: 0,
    rampMaxBonus: 0,
    baseCritBonus: 0.12,
    critDamageMult: 2.15,
    vulnerabilizeOnHit: 0.22,
    projectileColor: '#38BDF8',
  },
  {
    id: 'dark_star_cannon',
    name: 'Пушка Тёмной Звезды',
    tagline: 'Экзотика · Сверхтяжёлый коллапс',
    description:
      'Трофей финала Акта 5: сокрушительные заряды стягивают врагов (взрыв по области, 48% урона), отбрасывают цель и игнорируют 75% брони.',
    isExotic: true,
    unlockSource: 'boss',
    unlockBossId: 'boss_astral_seraph',
    unlockBossName: 'Астральный Серафим',
    unlockSectorId: 50,
    unlockMissionId: '50-5',
    unlockLabel: 'Босс: Астральный Серафим (Акт V, Сектор L)',
    damageMult: 2.15,
    fireRateMult: 0.66,
    armorPierce: 0.75,
    pierceCount: 2,
    splashRadius: 96,
    splashMult: 0.48,
    chainEveryNShots: 0,
    rampPerHit: 0,
    rampMaxBonus: 0,
    baseCritBonus: 0.14,
    critDamageMult: 2.25,
    singularityPull: true,
    knockbackPower: 18,
    projectileColor: '#A855F7',
  },
  {
    id: 'pulsar_storm_gun',
    name: 'Штурмовик «Пульсар»',
    tagline: 'Экзотика · Двойной шторм и рикошет',
    description:
      'Награда за Пульсарного Левиафана: двойной наводящийся залп, разгон темпа до +32%, рикошет 50% и дуга каждый 3-й залп.',
    isExotic: true,
    unlockSource: 'boss',
    unlockBossId: 'boss_pulsar_leviathan',
    unlockBossName: 'Пульсарный Левиафан · Омега',
    unlockSectorId: 54,
    unlockMissionId: '54-5',
    unlockLabel: 'Босс: Пульсарный Левиафан · Омега (Акт VI, Сектор LIV)',
    damageMult: 0.49,
    fireRateMult: 1.48,
    armorPierce: 0.55,
    pierceCount: 2,
    splashRadius: 0,
    splashMult: 0,
    chainEveryNShots: 3,
    rampPerHit: 0,
    rampMaxBonus: 0,
    homingSalvoCount: 2,
    gatlingRampPerShot: 0.02,
    gatlingMaxBonus: 0.32,
    guaranteedRicochetMult: 0.5,
    baseCritBonus: 0.15,
    critDamageMult: 2.2,
    projectileColor: '#22D3EE',
  },
  {
    id: 'crimson_eclipse_blade',
    name: 'Клинок Багрового Затмения',
    tagline: 'Экзотика · Замедление, казнь и откат',
    description:
      'Трофей Трона Сверхновой: замедляет цели (+28% по замедленным), казнит врагов ниже 24% ОЗ и сокращает откат навыков на 0.45с за убийство.',
    isExotic: true,
    unlockSource: 'boss',
    unlockBossId: 'boss_supernova_avatar',
    unlockBossName: 'Аватар Сверхновой',
    unlockSectorId: 57,
    unlockMissionId: '57-5',
    unlockLabel: 'Босс: Аватар Сверхновой (Акт VI, Сектор LVII)',
    damageMult: 0.87,
    fireRateMult: 1.15,
    armorPierce: 0.75,
    pierceCount: 3,
    splashRadius: 42,
    splashMult: 0.25,
    chainEveryNShots: 0,
    rampPerHit: 0.05,
    rampMaxBonus: 0.22,
    baseCritBonus: 0.16,
    critDamageMult: 2.25,
    cryoSlowDuration: 2.2,
    cryoBonusVsSlowed: 0.28,
    executeThreshold: 0.24,
    cooldownRefundOnKill: 0.45,
    projectileColor: '#FB7185',
  },
  {
    id: 'eternity_sovereign',
    name: 'Владыка Вечности',
    tagline: 'Экзотика · Артефакт Звёздной Бездны',
    description:
      'Трофей Акта 6: пробивает 3 цели, накладывает +20% уязвимости, каждый 4-й выстрел вызывает всеобщую нову и расщепляет цели.',
    isExotic: true,
    unlockSource: 'boss',
    unlockBossId: 'boss_rift_overlord',
    unlockBossName: 'Владыка Сердца Разлома · Омега',
    unlockSectorId: 60,
    unlockMissionId: '60-5',
    unlockLabel: 'Босс: Владыка Сердца Разлома · Омега (Акт 6 · Сектор 60)',
    damageMult: 0.85,
    fireRateMult: 1.28,
    armorPierce: 0.85,
    pierceCount: 3,
    splashRadius: 56,
    splashMult: 0.3,
    chainEveryNShots: 3,
    rampPerHit: 0.05,
    rampMaxBonus: 0.24,
    baseCritBonus: 0.18,
    critDamageMult: 2.35,
    novaEveryNShots: 4,
    splitOnKillCount: 2,
    vulnerabilizeOnHit: 0.2,
    guaranteedRicochetMult: 0.4,
    projectileColor: '#FDE047',
  },
];

export const ACT4_EPILOGUE_STORY = {
  title: 'Финал кампании: Владыка Сердца Разлома Повержен',
  subtitle: 'Финал Хроник Разлома · Все 60 Секторов Освобождены',
  paragraphs: [
    'Мощь «Бастиона» и объединённый залп героев обороны сокрушили Владыку Сердца Разлома. Древнее ядро Звёздной Бездны рассыпалось потоком чистого света, освобождая все шестьдесят секторов и шесть актов кампании.',
    'Из глубин Разлома больше не поступают сигналы вторжения. Артефакты Вечности и технологии всех шести актов перешли под контроль нашей Цитадели, навсегда укрепив щит человечества.',
    'Искра фиксирует чистый звёздный горизонт. Все шесть актов Хроник Разлома пройдены с честью — впереди лишь испытания Глубокого Рейда и Бесконечного рубежа, Командир.',
  ],
};

interface Act4SectorBlueprint {
  sectorId: SectorId;
  roman: string;
  name: string;
  subtitle: string;
  modifierType: LocationModifierType;
  modifierName: string;
  modifierDescription: string;
  lore: string;
  palette: SectorConfig['palette'];
  missionNames: [string, string, string, string, string];
  objectives: [
    MissionObjectiveType,
    MissionObjectiveType,
    MissionObjectiveType,
    MissionObjectiveType,
    'defeat_boss',
  ];
  roster: [EnemyType, EnemyType, EnemyType, EnemyType];
  bossType: EnemyType;
  bossName: string;
  bossIntro: string;
  bossPhase2: string;
  signatureObjects: FieldObjectKind[];
}

const ACT4_BLUEPRINTS: Act4SectorBlueprint[] = [
  {
    sectorId: 49,
    roman: 'XLIX',
    name: 'Врата Бездны',
    subtitle: 'Внешний контур за горизонтом',
    modifierType: 'act4_abyss_rift',
    modifierName: 'Разрыв Бездны',
    modifierDescription:
      'Каждые 13 сек. на 5.5 сек. раскрывается разрыв: +1 пробитие, +32% крит-шанса и усиленный приток золота.',
    lore: 'За гранью сорока восьми секторов простирается Звёздная Бездна, охраняемая Стражем Бездны.',
    palette: {
      bgTop: '#031124',
      bgBottom: '#082040',
      laneFill: 'rgba(6, 24, 52, 0.64)',
      laneActiveFill: 'rgba(56, 189, 248, 0.16)',
      laneBorder: 'rgba(56, 189, 248, 0.28)',
      gridLine: 'rgba(56, 189, 248, 0.1)',
      allyPrimary: '#38BDF8',
      allySecondary: '#E0F2FE',
      enemyPrimary: '#818CF8',
      enemyAccent: '#38BDF8',
      accentHex: '#38BDF8',
      surfaceTint: 'rgba(56, 189, 248, 0.11)',
    },
    missionNames: ['За гранью карты', 'Астральный прорыв', 'Щиты пустоты', 'Патруль Бездны', 'Страж Бездны'],
    objectives: ['survive_waves', 'collect_crystals', 'timed_elimination', 'survive_waves', 'defeat_boss'],
    roster: ['astral_lancer', 'entropy_sentinel', 'singularity_orb', 'abyssal_leecher'],
    bossType: 'boss_abyss_warden',
    bossName: 'Страж Бездны',
    bossIntro: 'Страж Бездны перекрывает вход в Акт IV! Ловите уязвимую линию и сбивайте правую Эгиду!',
    bossPhase2: 'Страж Бездны ускоряет ротацию щитов и бросает в бой Астральных копьеносцев!',
    signatureObjects: ['overclock_beacon', 'cooldown_reset', 'crystal'],
  },
  {
    sectorId: 50,
    roman: 'L',
    name: 'Астральный Вихрь',
    subtitle: 'Поток звёздной плазмы',
    modifierType: 'act4_astral_storm',
    modifierName: 'Астральный шторм',
    modifierDescription:
      'Каждые 12 сек. темп огня вырастает на +40% и Овердрайв заряжается в 1.6 раза быстрее на 5.5 сек.',
    lore: 'Сквозь вихри звёздного света парит Астральный Серафим, чей трофей усилит наш Арсенал.',
    palette: {
      bgTop: '#041A24',
      bgBottom: '#092F3F',
      laneFill: 'rgba(7, 35, 48, 0.64)',
      laneActiveFill: 'rgba(34, 211, 238, 0.16)',
      laneBorder: 'rgba(34, 211, 238, 0.28)',
      gridLine: 'rgba(34, 211, 238, 0.1)',
      allyPrimary: '#22D3EE',
      allySecondary: '#CFFAFE',
      enemyPrimary: '#38BDF8',
      enemyAccent: '#06B6D4',
      accentHex: '#22D3EE',
      surfaceTint: 'rgba(34, 211, 238, 0.11)',
    },
    missionNames: ['Штормовой коридор', 'Вихревые узлы', 'Поток Серафима', 'Клинки света', 'Астральный Серафим'],
    objectives: ['survive_waves', 'timed_elimination', 'collect_crystals', 'survive_waves', 'defeat_boss'],
    roster: ['astral_lancer', 'abyssal_leecher', 'entropy_sentinel', 'cosmic_juggernaut'],
    bossType: 'boss_astral_seraph',
    bossName: 'Астральный Серафим',
    bossIntro: 'Астральный Серафим раскрыл орбитальные врата! Закройте оба разлома на флангах!',
    bossPhase2: 'Серафим переходит в астральный форсаж — приготовьте «Перехват» и квантовые навыки!',
    signatureObjects: ['plasma_barrel', 'repair_container', 'data_capsule'],
  },
  {
    sectorId: 51,
    roman: 'LI',
    name: 'Поле Коллапса',
    subtitle: 'Гравитационная аномалия',
    modifierType: 'act4_collapse_field',
    modifierName: 'Поле коллапса',
    modifierDescription:
      'Каждые 13 сек. гравитация сдвигает врагов, а откат навыков и урон умений повышаются на +45%.',
    lore: 'Искажённые орбиты сжимают пространство вокруг трона Архонта Гравитации.',
    palette: {
      bgTop: '#140928',
      bgBottom: '#231047',
      laneFill: 'rgba(22, 10, 46, 0.64)',
      laneActiveFill: 'rgba(168, 85, 247, 0.16)',
      laneBorder: 'rgba(168, 85, 247, 0.28)',
      gridLine: 'rgba(168, 85, 247, 0.1)',
      allyPrimary: '#C084FC',
      allySecondary: '#F3E8FF',
      enemyPrimary: '#A855F7',
      enemyAccent: '#9333EA',
      accentHex: '#A855F7',
      surfaceTint: 'rgba(168, 85, 247, 0.11)',
    },
    missionNames: ['Сжатие орбит', 'Тяжесть бездны', 'Осколки масс', 'Вектор срыва', 'Архонт Гравитации'],
    objectives: ['survive_waves', 'collect_crystals', 'survive_waves', 'timed_elimination', 'defeat_boss'],
    roster: ['singularity_orb', 'abyssal_leecher', 'entropy_sentinel', 'astral_lancer'],
    bossType: 'boss_gravity_archon',
    bossName: 'Архонт Гравитации',
    bossIntro: 'Архонт Гравитации сжимает поле! Сбивайте зарядку его луча по центру и выходите с замороженной линии!',
    bossPhase2: 'Сингулярность Архонта в критической фазе — темп его атак вырос!',
    signatureObjects: ['grav_anchor', 'emp_cell', 'overclock_beacon'],
  },
  {
    sectorId: 52,
    roman: 'LII',
    name: 'Тёмная Кузня',
    subtitle: 'Плавильня мёртвых звёзд',
    modifierType: 'act4_dark_forge',
    modifierName: 'Жар Тёмной Кузни',
    modifierDescription:
      'Постоянно: урон Героя +32%, крит-урон +25% и +35% боевого золота, но враги плотнее на 18%.',
    lore: 'В недрах Тёмной Кузни отливают броню Космических Джаггернаутов под надзором Титана.',
    palette: {
      bgTop: '#210A07',
      bgBottom: '#3A120C',
      laneFill: 'rgba(46, 15, 10, 0.64)',
      laneActiveFill: 'rgba(249, 115, 22, 0.16)',
      laneBorder: 'rgba(249, 115, 22, 0.28)',
      gridLine: 'rgba(249, 115, 22, 0.1)',
      allyPrimary: '#FB923C',
      allySecondary: '#FFEDD5',
      enemyPrimary: '#F97316',
      enemyAccent: '#EA580C',
      accentHex: '#F97316',
      surfaceTint: 'rgba(249, 115, 22, 0.11)',
    },
    missionNames: ['Шлаковый поток', 'Молот кузницы', 'Пылающий бастион', 'Раскалённый марш', 'Титан Тёмной Кузни'],
    objectives: ['timed_elimination', 'survive_waves', 'collect_crystals', 'survive_waves', 'defeat_boss'],
    roster: ['cosmic_juggernaut', 'entropy_sentinel', 'singularity_orb', 'astral_lancer'],
    bossType: 'boss_dark_forge_titan',
    bossName: 'Титан Тёмной Кузни',
    bossIntro: 'Титан Тёмной Кузни выходит из плавильни! Снесите его фланговый щит и силовой пилон!',
    bossPhase2: 'Титан сбрасывает бронеплиты и переходит в шквальный режим!',
    signatureObjects: ['plasma_barrel', 'gold_safe', 'repair_container'],
  },
  {
    sectorId: 53,
    roman: 'LIII',
    name: 'Призменный Горизонт',
    subtitle: 'Осколки световых сфер',
    modifierType: 'act4_prism_horizon',
    modifierName: 'Призма горизонта',
    modifierDescription:
      'Каждые 12 сек. на 5.5 сек. активируется преломление: +1 рикошет, +35% к крит-урону и +40% к урону навыков.',
    lore: 'Бесчисленные кристаллы отражают каждый выстрел в чертогах Владыки Призмы.',
    palette: {
      bgTop: '#08132B',
      bgBottom: '#10224A',
      laneFill: 'rgba(12, 26, 62, 0.64)',
      laneActiveFill: 'rgba(96, 165, 250, 0.16)',
      laneBorder: 'rgba(96, 165, 250, 0.28)',
      gridLine: 'rgba(96, 165, 250, 0.1)',
      allyPrimary: '#60A5FA',
      allySecondary: '#DBEAFE',
      enemyPrimary: '#818CF8',
      enemyAccent: '#3B82F6',
      accentHex: '#60A5FA',
      surfaceTint: 'rgba(96, 165, 250, 0.11)',
    },
    missionNames: ['Грань света', 'Зеркальный рубеж', 'Спектр атаки', 'Трон преломления', 'Владыка Призмы'],
    objectives: ['collect_crystals', 'survive_waves', 'timed_elimination', 'survive_waves', 'defeat_boss'],
    roster: ['entropy_sentinel', 'astral_lancer', 'abyssal_leecher', 'singularity_orb'],
    bossType: 'boss_prism_sovereign',
    bossName: 'Владыка Призмы',
    bossIntro: 'Владыка Призмы меняет уязвимые грани! Сбивайте боковые кристаллы и бейте в золотую линию!',
    bossPhase2: 'Спектр Владыки перестраивается — держите темп и используйте рикошеты!',
    signatureObjects: ['crystal', 'overclock_beacon', 'repair_pod'],
  },
  {
    sectorId: 54,
    roman: 'LIV',
    name: 'Кольцо Пульсара',
    subtitle: 'Нейтронная орбита',
    modifierType: 'act4_pulsar_ring',
    modifierName: 'Пульсарное кольцо',
    modifierDescription:
      'Постоянно: темп стрельбы +30%, а каждые 12 сек. разряд кольца ускоряет откат навыков на ×1.7 на 5.5 сек.',
    lore: 'Вспышки нейтронной звезды питают Пульсарного Левиафана — стража внешнего Омега-кольца.',
    palette: {
      bgTop: '#041C1B',
      bgBottom: '#083230',
      laneFill: 'rgba(7, 38, 36, 0.64)',
      laneActiveFill: 'rgba(45, 212, 191, 0.16)',
      laneBorder: 'rgba(45, 212, 191, 0.28)',
      gridLine: 'rgba(45, 212, 191, 0.1)',
      allyPrimary: '#2DD4BF',
      allySecondary: '#CCFBF1',
      enemyPrimary: '#22D3EE',
      enemyAccent: '#14B8A6',
      accentHex: '#2DD4BF',
      surfaceTint: 'rgba(45, 212, 191, 0.11)',
    },
    missionNames: ['Импульс звезды', 'Нейтронный вал', 'Орбита шквала', 'Кольцо Омеги', 'Пульсарный Левиафан'],
    objectives: ['survive_waves', 'timed_elimination', 'survive_waves', 'collect_crystals', 'defeat_boss'],
    roster: ['astral_lancer', 'singularity_orb', 'cosmic_juggernaut', 'entropy_sentinel'],
    bossType: 'boss_pulsar_leviathan',
    bossName: 'Пульсарный Левиафан',
    bossIntro: 'УГРОЗА ОМЕГА! Пульсарный Левиафан замораживает линию и обрушивает нейтронные осколки!',
    bossPhase2: 'Левиафан входит в пульсарную ярость — сбивайте осколки на подлёте!',
    signatureObjects: ['cooldown_reset', 'overclock_beacon', 'repair_container'],
  },
  {
    sectorId: 55,
    roman: 'LV',
    name: 'Кромка Вечности',
    subtitle: 'Временной разлом Бездны',
    modifierType: 'act4_eternity_edge',
    modifierName: 'Кромка времени',
    modifierDescription:
      'Каждые 13 сек. выделяется аномальная линия: враги на ней получают +50% урона, а ваши навыки откатываются на ×1.4 быстрее.',
    lore: 'Здесь секунды застывают, а Хроно-Немезида охотится на каждый корабль, рискнувший пересечь черту.',
    palette: {
      bgTop: '#130B29',
      bgBottom: '#211245',
      laneFill: 'rgba(24, 14, 52, 0.64)',
      laneActiveFill: 'rgba(192, 132, 252, 0.16)',
      laneBorder: 'rgba(192, 132, 252, 0.28)',
      gridLine: 'rgba(192, 132, 252, 0.1)',
      allyPrimary: '#C084FC',
      allySecondary: '#FAE8FF',
      enemyPrimary: '#818CF8',
      enemyAccent: '#A855F7',
      accentHex: '#C084FC',
      surfaceTint: 'rgba(192, 132, 252, 0.11)',
    },
    missionNames: ['Сбой часов', 'Эхо прошлого', 'Петля вторжения', 'Слом темпа', 'Хроно-Немезида'],
    objectives: ['survive_waves', 'collect_crystals', 'timed_elimination', 'survive_waves', 'defeat_boss'],
    roster: ['abyssal_leecher', 'astral_lancer', 'entropy_sentinel', 'cosmic_juggernaut'],
    bossType: 'boss_chrono_nemesis',
    bossName: 'Хроно-Немезида',
    bossIntro: 'Хроно-Немезида вступает в бой! Срывайте её «Откат времени» массированным огнём по центру!',
    bossPhase2: 'Хроно-Немезида ускоряет все темпы атак — используйте золотую линию!',
    signatureObjects: ['emp_cell', 'cooldown_reset', 'data_capsule'],
  },
  {
    sectorId: 56,
    roman: 'LVI',
    name: 'Багровая Туманность',
    subtitle: 'Сердце алого шторма',
    modifierType: 'act4_crimson_nebula',
    modifierName: 'Багровый форсаж',
    modifierDescription:
      'Каждые 12 сек. на 5.5 сек. срабатывает алый форсаж: +40% урона, +25% темпа и Овердрайв заряжается ×1.6.',
    lore: 'Пылающие облака скрывают боевую армаду Багрового Бегемота класса Омега.',
    palette: {
      bgTop: '#240712',
      bgBottom: '#3D0D1F',
      laneFill: 'rgba(48, 10, 26, 0.64)',
      laneActiveFill: 'rgba(251, 113, 133, 0.16)',
      laneBorder: 'rgba(251, 113, 133, 0.28)',
      gridLine: 'rgba(251, 113, 133, 0.1)',
      allyPrimary: '#FB7185',
      allySecondary: '#FFE4E6',
      enemyPrimary: '#F43F5E',
      enemyAccent: '#E11D48',
      accentHex: '#FB7185',
      surfaceTint: 'rgba(251, 113, 133, 0.11)',
    },
    missionNames: ['Алый рубеж', 'Кровавый залп', 'Тяжёлый пролом', 'Багровая гвардия', 'Багровый Бегемот'],
    objectives: ['timed_elimination', 'survive_waves', 'collect_crystals', 'survive_waves', 'defeat_boss'],
    roster: ['cosmic_juggernaut', 'abyssal_leecher', 'singularity_orb', 'astral_lancer'],
    bossType: 'boss_crimson_behemoth',
    bossName: 'Багровый Бегемот',
    bossIntro: 'УГРОЗА ОМЕГА! Багровый Бегемот перекрыл сектор — сносите его фланговый щит и орудия!',
    bossPhase2: 'Бегемот переходит в ярость Омега — берегите щит и используйте «Перехват»!',
    signatureObjects: ['plasma_barrel', 'overclock_beacon', 'repair_container'],
  },
  {
    sectorId: 57,
    roman: 'LVII',
    name: 'Трон Сверхновой',
    subtitle: 'Преддверие Вечного Горизонта',
    modifierType: 'act4_supernova_throne',
    modifierName: 'Импульс сверхновой',
    modifierDescription:
      'Постоянно: урон навыков +40%, каждые 12 сек. ударная волна прожигает всех врагов и усиливает «Перехват» на +55%.',
    lore: 'Пылающая корона предвещает скорое появление последнего владыки Звёздной Бездны.',
    palette: {
      bgTop: '#211304',
      bgBottom: '#362008',
      laneFill: 'rgba(44, 25, 6, 0.64)',
      laneActiveFill: 'rgba(251, 191, 36, 0.17)',
      laneBorder: 'rgba(251, 191, 36, 0.3)',
      gridLine: 'rgba(251, 191, 36, 0.11)',
      allyPrimary: '#FBBF24',
      allySecondary: '#FEF3C7',
      enemyPrimary: '#F97316',
      enemyAccent: '#F59E0B',
      accentHex: '#FBBF24',
      surfaceTint: 'rgba(251, 191, 36, 0.12)',
    },
    missionNames: ['Корона огня', 'Вспышка ядра', 'Звёздный щит', 'Порог престола', 'Аватар Сверхновой'],
    objectives: ['survive_waves', 'collect_crystals', 'survive_waves', 'timed_elimination', 'defeat_boss'],
    roster: ['cosmic_juggernaut', 'entropy_sentinel', 'singularity_orb', 'abyssal_leecher'],
    bossType: 'boss_supernova_avatar',
    bossName: 'Аватар Сверхновой',
    bossIntro: 'Аватар Сверхновой воспламеняет линии! Сбивайте перегрев по центру и бейте фланговые турели!',
    bossPhase2: 'Аватар сбрасывает защитную оболочку — впереди шквал сверхновой!',
    signatureObjects: ['overclock_beacon', 'emp_cell', 'gold_safe'],
  },
  {
    sectorId: 58,
    roman: 'LVIII',
    name: 'Вечный Нексус',
    subtitle: 'Финал Звёздной Бездны',
    modifierType: 'act4_eternal_nexus',
    modifierName: 'Абсолют Вечности',
    modifierDescription:
      'Высший контур Акта IV: урон +35%, темп +45%, Овердрайв ×1.7, откат навыков ×1.4 — сокрушите Вечный Горизонт!',
    lore: 'Точка схождения всех разломов. Здесь решается окончательная судьба Хроник Разлома.',
    palette: {
      bgTop: '#0B0A22',
      bgBottom: '#1B143D',
      laneFill: 'rgba(18, 16, 48, 0.66)',
      laneActiveFill: 'rgba(253, 224, 71, 0.18)',
      laneBorder: 'rgba(253, 224, 71, 0.32)',
      gridLine: 'rgba(56, 189, 248, 0.12)',
      allyPrimary: '#FDE047',
      allySecondary: '#38BDF8',
      enemyPrimary: '#FB7185',
      enemyAccent: '#FDE047',
      accentHex: '#FDE047',
      surfaceTint: 'rgba(253, 224, 71, 0.13)',
    },
    missionNames: ['Горизонт событий', 'Легион Вечности', 'Триумвират Бездны', 'Последний штурм', 'Вечный Горизонт'],
    objectives: ['survive_waves', 'timed_elimination', 'survive_waves', 'survive_waves', 'defeat_boss'],
    roster: ['entropy_sentinel', 'cosmic_juggernaut', 'astral_lancer', 'singularity_orb'],
    bossType: 'boss_eternal_horizon',
    bossName: 'Вечный Горизонт',
    bossIntro: 'УГРОЗА ОМЕГА! Вечный Горизонт раскрыл ядро — задействуйте все четыре линии и мощь Арсенала!',
    bossPhase2: 'Вечный Горизонт перестраивает пространство! Разбейте фланговые ядра и выдержите натиск!',
    signatureObjects: ['overclock_beacon', 'cooldown_reset', 'repair_container'],
  },
  {
    sectorId: 59,
    roman: 'LIX',
    name: 'Астральный Монолит',
    subtitle: 'Врата Первоистока Бездны',
    modifierType: 'act4_astral_monolith',
    modifierName: 'Резонанс Монолита',
    modifierDescription:
      'Постоянно: урон +28%, крит +25%; каждые 12 сек. фазовый импульс усиливает «Перехват» на +50% и добавляет +1 пробитие на 5 сек.',
    lore: 'Предпоследний оплот перед Сердцем Звёздной Бездны. Гигантские астральные пилоны питают щиты Астрального Колосса.',
    palette: {
      bgTop: '#071329',
      bgBottom: '#102247',
      laneFill: 'rgba(12, 27, 58, 0.65)',
      laneActiveFill: 'rgba(96, 165, 250, 0.17)',
      laneBorder: 'rgba(96, 165, 250, 0.3)',
      gridLine: 'rgba(96, 165, 250, 0.11)',
      allyPrimary: '#60A5FA',
      allySecondary: '#DBEAFE',
      enemyPrimary: '#38BDF8',
      enemyAccent: '#818CF8',
      accentHex: '#60A5FA',
      surfaceTint: 'rgba(96, 165, 250, 0.12)',
    },
    missionNames: ['Врата Монолита', 'Астральный заслон', 'Тяжёлый фазовый вал', 'Оплот Колосса', 'Астральный Колосс'],
    objectives: ['survive_waves', 'collect_crystals', 'timed_elimination', 'survive_waves', 'defeat_boss'],
    roster: ['cosmic_juggernaut', 'entropy_sentinel', 'astral_lancer', 'abyssal_leecher'],
    bossType: 'boss_astral_colossus',
    bossName: 'Астральный Колосс',
    bossIntro: 'УГРОЗА ОМЕГА! Астральный Колосс перекрыл проход к Сердцу Бездны — бейте по фланговым пилонам!',
    bossPhase2: 'Астральный Колосс активирует грави-щит и двойной шквал! Используйте все четыре линии!',
    signatureObjects: ['overclock_beacon', 'emp_cell', 'repair_container'],
  },
  {
    sectorId: 60,
    roman: 'LX',
    name: 'Вечное Сердце Разлома',
    subtitle: 'Финал Хроник Разлома',
    modifierType: 'act4_rift_heart',
    modifierName: 'Абсолют Сердца Разлома',
    modifierDescription:
      'Финальный контур кампании: урон +35%, темп +45%, Овердрайв ×1.75, откат навыков ×1.5 — сокрушите Владыку Сердца Разлома!',
    lore: 'Истинное сердце всех разломов. Здесь скрывается Верховный Владыка Роя, и здесь решится судьба всех шестидесяти секторов.',
    palette: {
      bgTop: '#120826',
      bgBottom: '#231040',
      laneFill: 'rgba(24, 12, 50, 0.68)',
      laneActiveFill: 'rgba(253, 224, 71, 0.19)',
      laneBorder: 'rgba(253, 224, 71, 0.35)',
      gridLine: 'rgba(232, 121, 249, 0.13)',
      allyPrimary: '#FDE047',
      allySecondary: '#7DD3FC',
      enemyPrimary: '#F43F5E',
      enemyAccent: '#FDE047',
      accentHex: '#FDE047',
      surfaceTint: 'rgba(253, 224, 71, 0.14)',
    },
    missionNames: ['Порог Сердца', 'Гвардия Перворазума', 'Шторм Вечности', 'Последний бастион', 'Владыка Сердца Разлома'],
    objectives: ['survive_waves', 'timed_elimination', 'collect_crystals', 'survive_waves', 'defeat_boss'],
    roster: ['cosmic_juggernaut', 'entropy_sentinel', 'singularity_orb', 'abyssal_leecher'],
    bossType: 'boss_rift_overlord',
    bossName: 'Владыка Сердца Разлома',
    bossIntro: 'ФИНАЛ КАМПАНИИ! Владыка Сердца Разлома вступает в бой — задействуйте всю мощь «Бастиона» и Арсенала!',
    bossPhase2: 'Владыка перестраивает реальность! Срывайте центральный каст и уничтожайте фланговые ядра!',
    signatureObjects: ['overclock_beacon', 'cooldown_reset', 'repair_container'],
  },
];

export const ACT4_SECTORS: SectorConfig[] = ACT4_BLUEPRINTS.map((bp) => ({
  id: bp.sectorId,
  roman: bp.roman,
  name: bp.name,
  subtitle: bp.subtitle,
  modifierType: bp.modifierType,
  modifierName: bp.modifierName,
  modifierDescription: bp.modifierDescription,
  lore: bp.lore,
  palette: bp.palette,
}));

function buildAct4Waves(
  bp: Act4SectorBlueprint,
  numInSector: 1 | 2 | 3 | 4 | 5,
  objective: MissionObjectiveType
): WaveConfig[] {
  const tier = bp.sectorId - 48; // 1..10
  const [e0, e1, e2, e3] = bp.roster;
  const isBossMission = numInSector === 5;
  const waveCount = isBossMission ? 3 : numInSector >= 3 ? 5 : 4;
  const waves: WaveConfig[] = [];

  for (let w = 0; w < waveCount; w++) {
    const isBossFinal = isBossMission && w === waveCount - 1;
    const spawns: WaveSpawnEntry[] = [];

    if (isBossFinal) {
      spawns.push(
        { type: bp.bossType, count: 1, interval: 1.0, delay: 1.6, lanes: [1] },
        { type: e0, count: 2, interval: 6.0, delay: 5.5, elite: tier >= 6 },
        { type: e1, count: 2, interval: 7.0, delay: 10.5, elite: tier >= 8 }
      );
    } else if (isBossMission) {
      spawns.push({
        type: w % 2 === 0 ? e0 : e1,
        count: 8 + w + Math.min(2, Math.floor(tier / 4)),
        interval: Math.max(0.72, Number((1.28 - tier * 0.015).toFixed(2))),
        delay: 0.5,
        elite: w === 1 && tier >= 6,
      });
      spawns.push({
        type: w % 2 === 0 ? e2 : e3,
        count: 5 + w,
        interval: Math.max(0.95, Number((1.88 - w * 0.08).toFixed(2))),
        delay: 2.2,
        elite: w === 1 && tier >= 5,
      });
    } else {
      const isTimed = objective === 'timed_elimination';
      const speedFactor = isTimed ? 0.88 : 1;
      const baseCount = 10 + w * 2 + Math.floor(tier * 0.45);
      spawns.push({
        type: w % 2 === 0 ? e0 : e1,
        count: baseCount,
        interval: Math.max(0.76, Number(((1.48 - w * 0.06 - tier * 0.015) * speedFactor).toFixed(2))),
        delay: 0.5,
        elite: isTimed ? true : w >= 2 && tier >= 6,
      });
      spawns.push({
        type: w % 2 === 0 ? e2 : e3,
        count: Math.max(5, Math.floor(baseCount * 0.55)),
        interval: Math.max(0.95, Number(((1.98 - w * 0.08) * speedFactor).toFixed(2))),
        delay: 2.8,
        elite: isTimed || (w >= 1 && (tier >= 4 || numInSector >= 3)),
      });
      spawns.push({
        type: w % 2 === 0 ? e3 : e2,
        count: 3 + Math.floor((w + 1) * 0.7),
        interval: Number((2.35 * speedFactor).toFixed(2)),
        delay: 5.8,
        elite: isTimed || tier >= 5,
      });
    }

    const sigObj = bp.signatureObjects[w % bp.signatureObjects.length];
    const fieldItems: Partial<Record<FieldObjectKind, number>> = {
      [sigObj]: 1,
    };
    if (objective === 'collect_crystals') {
      fieldItems.crystal = (fieldItems.crystal || 0) + 2;
    }

    waves.push({
      spawns,
      crystals: objective === 'collect_crystals' ? 3 : w % 2 === 0 ? 1 : 0,
      empCells: w === 1 ? 1 : 0,
      repairPods: w === waveCount - 2 ? 1 : 0,
      fieldItems,
      iskraHint:
        w === 0
          ? isBossFinal
            ? bp.bossIntro
            : `Сектор ${bp.roman}: ${bp.modifierName} активен. Будьте готовы к натиску Звёздной Бездны!`
          : undefined,
    });
  }

  return waves;
}

const ACT4_BASE_INDEX = 232; // After 32 (1-8) + 50 (9-18) + 100 (19-38) + 50 (39-48)

export const ACT4_MISSIONS: MissionConfig[] = ACT4_BLUEPRINTS.flatMap((bp, sIdx) => {
  const tier = bp.sectorId - 48; // 1..10
  return ([1, 2, 3, 4, 5] as const).map((num, mIdx) => {
    const objectiveType = bp.objectives[mIdx];
    const isBoss = num === 5;
    const waves = buildAct4Waves(bp, num, objectiveType);
    const totalElitesInMission = waves.reduce(
      (sum, wave) =>
        sum + wave.spawns.reduce((s, sp) => s + (sp.elite ? sp.count : 0), 0),
      0
    );

    const targetCount =
      objectiveType === 'collect_crystals'
        ? 9 + Math.floor(tier / 2)
        : objectiveType === 'timed_elimination'
          ? Math.max(12, Math.min(totalElitesInMission - 4, 24 + tier * 2))
          : isBoss
            ? 1
            : waves.length;

    const timeLimitSec = objectiveType === 'timed_elimination' ? 185 : undefined;

    const objectiveLabel =
      objectiveType === 'collect_crystals'
        ? `Соберите ${targetCount} энергокристаллов`
        : objectiveType === 'timed_elimination'
          ? `Уничтожьте ${targetCount} элитных врагов за ${timeLimitSec}с`
          : isBoss
            ? `Победите босса: ${bp.bossName}`
            : `Выдержите ${waves.length} волн Акта IV`;

    return {
      id: `${bp.sectorId}-${num}`,
      index: ACT4_BASE_INDEX + sIdx * 5 + mIdx,
      sectorId: bp.sectorId,
      numberInSector: num,
      name: bp.missionNames[mIdx],
      objectiveType,
      objectiveLabel,
      targetCount,
      timeLimitSec,
      bossType: isBoss ? bp.bossType : undefined,
      bossIsOmega:
        isBoss &&
        (bp.sectorId === 54 ||
          bp.sectorId === 56 ||
          bp.sectorId === 58 ||
          bp.sectorId === 59 ||
          bp.sectorId === 60),
      crystalRewardFirst: 155 + tier * 16 + (isBoss ? 75 : 0),
      crystalRewardReplay: 62 + tier * 7 + (isBoss ? 30 : 0),
      alloyReward: 85 + tier * 10 + (isBoss ? 48 : 0),
      techDataReward: 44 + tier * 6 + (isBoss ? 28 : 0),
      briefing: isBoss
        ? `${bp.lore} Босс сектора — ${bp.bossName}. Проверьте арсенал и квантовые навыки перед вылетом.`
        : `${bp.lore} Модификатор «${bp.modifierName}» определяет тактику прорыва.`,
      bossIntroLine: isBoss ? bp.bossIntro : undefined,
      bossPhaseTwoLine: isBoss ? bp.bossPhase2 : undefined,
      waves,
    };
  });
});
