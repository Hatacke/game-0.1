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
} from '../types/game';

/**
 * АКТ III: «ЗА ПРЕДЕЛОМ» (Секторы XXXIX–XLVIII — 10 секторов, 50 миссий,
 * 5 новых врагов, 10 уникальных боссов и финальный эпилог).
 */

export const ACT3_ENEMY_ARCHIVE: EnemyArchiveEntry[] = [
  // ==================== 5 НОВЫХ ВРАГОВ АКТА III ====================
  {
    type: 'quantum_wraith',
    name: 'Квантовый фантом',
    role: 'Сверхбыстрый сместитель',
    threatLevel: 'Очень высокая',
    description:
      'Мерцающая сущность За Пределом. Периодически перескакивает между линиями, сбрасывая наведение и ускоряясь после каждого скачка.',
    tactic: 'Ловите «Сингулярностью Разлома», «Хроно-инверсией» или оружием с рикошетом и пробитием.',
    accentColor: '#38BDF8',
  },
  {
    type: 'void_weaver',
    name: 'Ткач Пустоты',
    role: 'Усилитель и целитель',
    threatLevel: 'Очень высокая',
    description:
      'Подпитывает соседние отряды энергией Разлома, восстанавливая им броню и ускоряя подход к Бастиону.',
    tactic: 'Уничтожайте в первую очередь пробивным «Тахионным копьём» или «Фотонным катаклизмом».',
    accentColor: '#C084FC',
  },
  {
    type: 'null_paladin',
    name: 'Нуль-паладин',
    role: 'Анти-энергетический танк',
    threatLevel: 'Критическая',
    description:
      'Тяжёлый штурмовик с многослойным нуль-щитом, поглощающим обычные выстрелы и выдерживающим мощные взрывы.',
    tactic: 'Используйте «Перехват», оружие с высоким бронебоем или квантовые навыки.',
    accentColor: '#FDE047',
  },
  {
    type: 'rift_colossus',
    name: 'Колосс Разлома',
    role: 'Осадный дредноут',
    threatLevel: 'Критическая',
    description:
      'Исполинская боевая машина, неустойчивая к замедлению, но наносящая сокрушительный урон щитам и ядру Бастиона.',
    tactic: 'Комбинируйте «Жнец Времени», «Метку уязвимости» и «Резонанс Омеги» для быстрого сноса.',
    accentColor: '#FB7185',
  },
  {
    type: 'chrono_archon',
    name: 'Хроно-архонт',
    role: 'Координатор темпа',
    threatLevel: 'Критическая',
    description:
      'Ускоряет движение ближайших дронов и ведёт прицельный дальнобойный огонь по контуру Бастиона.',
    tactic: 'Сбивайте его до завершения залпа или глушите «ЭМИ-вспышкой» и «Хроно-инверсией».',
    accentColor: '#2DD4BF',
  },

  // ==================== 10 НОВЫХ БОССОВ АКТА III ====================
  {
    type: 'boss_rift_sentinel',
    name: 'Страж Предела',
    role: 'Босс Сектора XXXIX',
    threatLevel: 'Абсолютная',
    description:
      'Первый страж внешнего разлома За Пределом. Перекрывает две линии квантовыми щитами и вызывает Квантовых фантомов.',
    tactic: 'Смещайтесь на открытую золотую линию и бейте усиленным «Перехватом».',
    accentColor: '#38BDF8',
  },
  {
    type: 'boss_quantum_hydra',
    name: 'Квантовая Гидра',
    role: 'Босс Сектора XL',
    threatLevel: 'Абсолютная',
    description:
      'Трёхглавый регенерирующий конструкт, выпускающий параллельные залпы с фланговых голов.',
    tactic: 'Уничтожьте обе боковые головы на 1-й и 3-й линиях, чтобы остановить её регенерацию.',
    accentColor: '#34D399',
  },
  {
    type: 'boss_void_empress',
    name: 'Императрица Пустоты',
    role: 'Босс Сектора XLI',
    threatLevel: 'Абсолютная',
    description:
      'Повелительница Ткачей Пустоты. На 50% прочности уходит в фазовую неуязвимость, пока активны фланговые анкеры.',
    tactic: 'Сносите оба пустотных узла по краям «Фотонным катаклизмом» и добивайте ядро.',
    accentColor: '#C084FC',
  },
  {
    type: 'boss_tachyon_titan',
    name: 'Тахион-Титан',
    role: 'Босс Сектора XLII',
    threatLevel: 'Абсолютная',
    description:
      'Сверхскоростной осадный титан, заряжающий разрушительный двойной тахионный луч.',
    tactic: 'Во время зарядки луча сбивайте каст плотным огнём по центральной линии!',
    accentColor: '#22D3EE',
  },
  {
    type: 'boss_astral_weaver',
    name: 'Астральный Ткач',
    role: 'Босс Сектора XLIII',
    threatLevel: 'Абсолютная',
    description:
      'Вращает зеркальные щиты между тремя линиями каждые 5 секунд и усиливает свиту Нуль-паладинов.',
    tactic: 'Ловите смену золотой линии «Перехватом» и используйте «Астральную спираль».',
    accentColor: '#A78BFA',
  },
  {
    type: 'boss_entropy_engine',
    name: 'Двигатель Энтропии',
    role: 'Босс Сектора XLIV',
    threatLevel: 'Абсолютная',
    description:
      'Гигантский генератор распада с двумя реакторными цехами, безостановочно штампующими Колоссов.',
    tactic: 'Перекройте фланговые реакторы на 1-й и 3-й линиях и берегите «Протокол Эгида».',
    accentColor: '#F97316',
  },
  {
    type: 'boss_eclipse_monarch',
    name: 'Монарх Затмения',
    role: 'Босс Сектора XLV',
    threatLevel: 'Абсолютная',
    description:
      'Погружает линии в солнечное затмение и обрушивает корональные удары слева направо.',
    tactic: 'Отслеживайте волну затмения, смещайтесь между линиями и бейте в открытое ядро.',
    accentColor: '#FB923C',
  },
  {
    type: 'boss_omega_prime',
    name: 'Омега-Прайм',
    role: 'Босс Сектора XLVI',
    threatLevel: 'Абсолютная',
    description:
      'Усовершенствованный архи-конструкт со снайперской турелью, генератором нуль-щита и тройным залпом.',
    tactic: 'Снимите правый генератор щита и левую турель, затем разрядите «Резонанс Омеги».',
    accentColor: '#F472B6',
  },
  {
    type: 'boss_reality_eater',
    name: 'Пожиратель Реальности',
    role: 'Босс Сектора XLVII',
    threatLevel: 'Абсолютная',
    description:
      'Искажает пространство, пытается откатывать собственную прочность и призывает элитных Хроно-архонтов.',
    tactic: 'Срывайте каст восстановления по центру и сдерживайте эскорт «Сингулярностью Разлома».',
    accentColor: '#E879F9',
  },
  {
    type: 'boss_beyond_absolute',
    name: 'Абсолют За Пределом',
    role: 'Финальный Босс Акта III (Сектор XLVIII)',
    threatLevel: 'Запредельная',
    description:
      'Истинная сингулярность за границей известного космоса. Три боевые фазы, фланговые квантовые ядра и шквал из всех элитных сил.',
    tactic: 'Используйте все 3 линии, квантовые навыки и экзотическое оружие, чтобы закрыть Разлом навсегда!',
    accentColor: '#FDE047',
  },
];

export const ACT3_EPILOGUE_STORY = {
  title: 'Акт III завершён: Горизонт Закрыт',
  subtitle: 'Финал Хроник Разлома · «За Пределом»',
  paragraphs: [
    'Последний квантовый импульс «Бастиона» пронзил сердце Абсолюта За Пределом. Пространственный шов, десятилетиями питавший Машинный Рой, вспыхнул чистым золотым светом и навсегда сомкнулся.',
    'Над всеми сорока восемью секторами вновь зажглись навигационные маяки. Цитадель устояла, флот обороны вернул контроль над Внешним Рубежом, а технологии квантового синтеза открыли новую эру для человечества.',
    'Искра фиксирует полную тишину на всех частотах Роя. Но в глубинах Глубокого Рейда и Бесконечного рубежа всё ещё блуждают отголоски аномалий — ваш «Бастион» всегда готов к новым вызовам, Командир.',
  ],
};

interface Act3SectorBlueprint {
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

const ACT3_BLUEPRINTS: Act3SectorBlueprint[] = [
  {
    sectorId: 39,
    roman: 'XXXIX',
    name: 'Квантовый Дрейф',
    subtitle: 'Граница за Первоистоком',
    modifierType: 'act3_quantum_drift',
    modifierName: 'Квантовый дрейф',
    modifierDescription:
      'Каждые 12 сек. на 5 сек. вспыхивает дрейф: +1 пробитие и +30% к шансу крита, но фантомы ускоряются.',
    lore: 'За вратами Первоистока реальность расслаивается на квантовые коридоры, охраняемые Стражем Предела.',
    palette: {
      bgTop: '#041326',
      bgBottom: '#0B2344',
      laneFill: 'rgba(8, 28, 56, 0.62)',
      laneActiveFill: 'rgba(56, 189, 248, 0.15)',
      laneBorder: 'rgba(56, 189, 248, 0.25)',
      gridLine: 'rgba(56, 189, 248, 0.1)',
      allyPrimary: '#38BDF8',
      allySecondary: '#E0F2FE',
      enemyPrimary: '#818CF8',
      enemyAccent: '#38BDF8',
      accentHex: '#38BDF8',
      surfaceTint: 'rgba(56, 189, 248, 0.1)',
    },
    missionNames: ['Шов пространства', 'Мерцающие тени', 'Квантовый заслон', 'Дрейф осколков', 'Страж Предела'],
    objectives: ['survive_waves', 'collect_crystals', 'timed_elimination', 'survive_waves', 'defeat_boss'],
    roster: ['quantum_wraith', 'warper', 'null_paladin', 'chrono_archon'],
    bossType: 'boss_rift_sentinel',
    bossName: 'Страж Предела',
    bossIntro: 'Страж Предела блокирует вход в Акт III! Следите за открытой золотой линией!',
    bossPhase2: 'Страж Предела ускоряет ротацию щитов и вызывает Квантовых фантомов!',
    signatureObjects: ['overclock_beacon', 'cooldown_reset', 'crystal'],
  },
  {
    sectorId: 40,
    roman: 'XL',
    name: 'Приливы Пустоты',
    subtitle: 'Био-квантовая бездна',
    modifierType: 'act3_void_tides',
    modifierName: 'Прилив Пустоты',
    modifierDescription:
      'Каждые 14 сек. прилив ускоряет перезарядку навыков в 1.6 раза на 5 сек., но усиливает натиск врагов.',
    lore: 'Тёмные течения пустоты питают регенерирующую Квантовую Гидру и её выводки.',
    palette: {
      bgTop: '#071B18',
      bgBottom: '#0E2E29',
      laneFill: 'rgba(10, 34, 30, 0.62)',
      laneActiveFill: 'rgba(52, 211, 153, 0.14)',
      laneBorder: 'rgba(52, 211, 153, 0.24)',
      gridLine: 'rgba(52, 211, 153, 0.09)',
      allyPrimary: '#34D399',
      allySecondary: '#D1FAE5',
      enemyPrimary: '#2DD4BF',
      enemyAccent: '#10B981',
      accentHex: '#34D399',
      surfaceTint: 'rgba(52, 211, 153, 0.1)',
    },
    missionNames: ['Чёрный прибой', 'Щупальца течения', 'Симбиоз бездны', 'Живая стена', 'Квантовая Гидра'],
    objectives: ['survive_waves', 'timed_elimination', 'collect_crystals', 'survive_waves', 'defeat_boss'],
    roster: ['void_weaver', 'brood_queen', 'quantum_wraith', 'rift_colossus'],
    bossType: 'boss_quantum_hydra',
    bossName: 'Квантовая Гидра',
    bossIntro: 'Квантовая Гидра поднимает три головы! Уничтожайте фланговые пасти!',
    bossPhase2: 'Гидра переходит в яростную регенерацию — сбивайте её боковые модули!',
    signatureObjects: ['plasma_barrel', 'repair_container', 'data_capsule'],
  },
  {
    sectorId: 41,
    roman: 'XLI',
    name: 'Трон Безмолвия',
    subtitle: 'Цитадель Ткачей Пустоты',
    modifierType: 'act3_tachyon_surge',
    modifierName: 'Фазовая симфония',
    modifierDescription:
      'Каждые 13 сек. на 5 сек. темп огня Героя растёт на +40% и Овердрайв заряжается в 1.5 раза быстрее.',
    lore: 'В фиолетовых залах Трона Безмолвия Императрица Пустоты плетёт новые фазовые узлы.',
    palette: {
      bgTop: '#160926',
      bgBottom: '#261142',
      laneFill: 'rgba(24, 11, 44, 0.62)',
      laneActiveFill: 'rgba(192, 132, 252, 0.15)',
      laneBorder: 'rgba(192, 132, 252, 0.25)',
      gridLine: 'rgba(192, 132, 252, 0.1)',
      allyPrimary: '#C084FC',
      allySecondary: '#F3E8FF',
      enemyPrimary: '#E879F9',
      enemyAccent: '#A855F7',
      accentHex: '#C084FC',
      surfaceTint: 'rgba(192, 132, 252, 0.1)',
    },
    missionNames: ['Тишина эфира', 'Нити пустоты', 'Фазовая стража', 'Зал анкеров', 'Императрица Пустоты'],
    objectives: ['survive_waves', 'collect_crystals', 'survive_waves', 'timed_elimination', 'defeat_boss'],
    roster: ['void_weaver', 'quantum_wraith', 'siphon', 'null_paladin'],
    bossType: 'boss_void_empress',
    bossName: 'Императрица Пустоты',
    bossIntro: 'Императрица Пустоты раскрывает фазовые крылья! Готовьтесь сбивать её узлы!',
    bossPhase2: 'Императрица уходит в неуязвимость — разбейте оба фланговых анкера!',
    signatureObjects: ['emp_cell', 'overclock_beacon', 'gold_safe'],
  },
  {
    sectorId: 42,
    roman: 'XLII',
    name: 'Тахионный Разгон',
    subtitle: 'Сверхсветовой тоннель',
    modifierType: 'act3_null_field',
    modifierName: 'Тахионный поток',
    modifierDescription:
      'Темп стрельбы +25% и урон навыков +25%, но враги также ускорены на +18%.',
    lore: 'Сквозь разогнанный ускоритель мчатся тахионные отряды под командованием Тахион-Титана.',
    palette: {
      bgTop: '#041A24',
      bgBottom: '#0A2E3D',
      laneFill: 'rgba(8, 36, 48, 0.62)',
      laneActiveFill: 'rgba(34, 211, 238, 0.15)',
      laneBorder: 'rgba(34, 211, 238, 0.26)',
      gridLine: 'rgba(34, 211, 238, 0.1)',
      allyPrimary: '#22D3EE',
      allySecondary: '#CFFAFE',
      enemyPrimary: '#38BDF8',
      enemyAccent: '#06B6D4',
      accentHex: '#22D3EE',
      surfaceTint: 'rgba(34, 211, 238, 0.1)',
    },
    missionNames: ['Ускоритель альфа', 'Сверхсветовой рывок', 'Линия перегрузки', 'Тахионный шквал', 'Тахион-Титан'],
    objectives: ['timed_elimination', 'survive_waves', 'collect_crystals', 'survive_waves', 'defeat_boss'],
    roster: ['chrono_archon', 'quantum_wraith', 'rammer', 'rift_colossus'],
    bossType: 'boss_tachyon_titan',
    bossName: 'Тахион-Титан',
    bossIntro: 'Тахион-Титан выходит на перехват! Сбивайте зарядку его двойного луча по центру!',
    bossPhase2: 'Реактор Тахион-Титана в перегрузке — скорость атак удвоена!',
    signatureObjects: ['grav_anchor', 'cooldown_reset', 'emp_mine'],
  },
  {
    sectorId: 43,
    roman: 'XLIII',
    name: 'Астральный Лабиринт',
    subtitle: 'Зеркальные сферы Предела',
    modifierType: 'act3_astral_mirror',
    modifierName: 'Астральное зеркало',
    modifierDescription:
      'Каждые 12 сек. вспыхивает астральный резонанс: +1 рикошет и +35% к крит-урону на 5 сек.',
    lore: 'Бесчисленные кристаллы преломляют звёздный свет, скрывая Астрального Ткача и его паладинов.',
    palette: {
      bgTop: '#100C28',
      bgBottom: '#1C1645',
      laneFill: 'rgba(20, 16, 52, 0.62)',
      laneActiveFill: 'rgba(167, 139, 250, 0.15)',
      laneBorder: 'rgba(167, 139, 250, 0.25)',
      gridLine: 'rgba(167, 139, 250, 0.1)',
      allyPrimary: '#A78BFA',
      allySecondary: '#EDE9FE',
      enemyPrimary: '#818CF8',
      enemyAccent: '#6366F1',
      accentHex: '#A78BFA',
      surfaceTint: 'rgba(167, 139, 250, 0.1)',
    },
    missionNames: ['Хрустальный коридор', 'Призма стражей', 'Отражённый удар', 'Узел созвездий', 'Астральный Ткач'],
    objectives: ['collect_crystals', 'survive_waves', 'timed_elimination', 'survive_waves', 'defeat_boss'],
    roster: ['null_paladin', 'reflector', 'void_weaver', 'quantum_wraith'],
    bossType: 'boss_astral_weaver',
    bossName: 'Астральный Ткач',
    bossIntro: 'Астральный Ткач вращает зеркальные щиты! Бейте «Перехватом» в золотой просвет!',
    bossPhase2: 'Астральный Ткач ускоряет смену щитов и призывает Нуль-паладинов!',
    signatureObjects: ['crystal', 'overclock_beacon', 'repair_pod'],
  },
  {
    sectorId: 44,
    roman: 'XLIV',
    name: 'Кузница Распада',
    subtitle: 'Топливный реактор Энтропии',
    modifierType: 'act3_entropy_cascade',
    modifierName: 'Каскад энтропии',
    modifierDescription:
      'Враги на 15% живучее, но ваш урон повышен на +30%, а награды боевым золотом на +35%.',
    lore: 'Огненная кузница Двигателя Энтропии переплавляет обломки звёзд в Колоссов Разлома.',
    palette: {
      bgTop: '#210C06',
      bgBottom: '#38150B',
      laneFill: 'rgba(46, 18, 10, 0.64)',
      laneActiveFill: 'rgba(251, 146, 60, 0.15)',
      laneBorder: 'rgba(251, 146, 60, 0.25)',
      gridLine: 'rgba(251, 146, 60, 0.1)',
      allyPrimary: '#FB923C',
      allySecondary: '#FFEDD5',
      enemyPrimary: '#F97316',
      enemyAccent: '#EA580C',
      accentHex: '#F97316',
      surfaceTint: 'rgba(249, 115, 22, 0.1)',
    },
    missionNames: ['Печь распада', 'Шлаковый вал', 'Конвейер колоссов', 'Перегрузка ядра', 'Двигатель Энтропии'],
    objectives: ['survive_waves', 'timed_elimination', 'survive_waves', 'collect_crystals', 'defeat_boss'],
    roster: ['rift_colossus', 'volatile', 'null_paladin', 'chrono_archon'],
    bossType: 'boss_entropy_engine',
    bossName: 'Двигатель Энтропии',
    bossIntro: 'Двигатель Энтропии запускает цеха! Разрушьте оба боковых реактора!',
    bossPhase2: 'Критическая перегрузка Двигателя — двойной темп производства Колоссов!',
    signatureObjects: ['plasma_barrel', 'gold_safe', 'repair_container'],
  },
  {
    sectorId: 45,
    roman: 'XLV',
    name: 'Корона Затмения',
    subtitle: 'Орбита чёрного солнца',
    modifierType: 'act3_eclipse_corona',
    modifierName: 'Корона Затмения',
    modifierDescription:
      'Каждые 13 сек. выделяется линия затмения: враги на ней получают +45% урона, но ускоряются.',
    lore: 'Вокруг погасшей звезды парит трон Монарха Затмения, повелевающего корональными бурями.',
    palette: {
      bgTop: '#1C0D05',
      bgBottom: '#2E1608',
      laneFill: 'rgba(40, 20, 8, 0.64)',
      laneActiveFill: 'rgba(251, 191, 36, 0.15)',
      laneBorder: 'rgba(251, 191, 36, 0.26)',
      gridLine: 'rgba(251, 191, 36, 0.1)',
      allyPrimary: '#FBBF24',
      allySecondary: '#FEF3C7',
      enemyPrimary: '#FB7185',
      enemyAccent: '#F59E0B',
      accentHex: '#FBBF24',
      surfaceTint: 'rgba(251, 191, 36, 0.1)',
    },
    missionNames: ['Тень короны', 'Вспышка затмения', 'Огненное кольцо', 'Престол пепла', 'Монарх Затмения'],
    objectives: ['survive_waves', 'collect_crystals', 'timed_elimination', 'survive_waves', 'defeat_boss'],
    roster: ['chrono_archon', 'rift_colossus', 'quantum_wraith', 'void_weaver'],
    bossType: 'boss_eclipse_monarch',
    bossName: 'Монарх Затмения',
    bossIntro: 'Монарх Затмения восходит над полем! Уходите из-под волны затмения по линиям!',
    bossPhase2: 'Полное Затмение! Монарх обрушивает каскад корональных разрядов!',
    signatureObjects: ['overclock_beacon', 'emp_cell', 'crystal'],
  },
  {
    sectorId: 46,
    roman: 'XLVI',
    name: 'Нексус Омега-Прайм',
    subtitle: 'Узел абсолютной координации',
    modifierType: 'act3_omega_nexus',
    modifierName: 'Омега-перегрузка',
    modifierDescription:
      'Каждые 12 сек. на 5 сек. включается Омега-перегрузка: +35% урона, +25% темпа и откат навыков ×1.5.',
    lore: 'Последняя крепость машин перед эпицентром реальности — неприступный бастион Омега-Прайма.',
    palette: {
      bgTop: '#1F0817',
      bgBottom: '#350E28',
      laneFill: 'rgba(42, 12, 32, 0.64)',
      laneActiveFill: 'rgba(244, 114, 182, 0.15)',
      laneBorder: 'rgba(244, 114, 182, 0.26)',
      gridLine: 'rgba(244, 114, 182, 0.1)',
      allyPrimary: '#F472B6',
      allySecondary: '#FCE7F3',
      enemyPrimary: '#FB7185',
      enemyAccent: '#EC4899',
      accentHex: '#F472B6',
      surfaceTint: 'rgba(244, 114, 182, 0.1)',
    },
    missionNames: ['Внешний бастион', 'Сеть Прайма', 'Нулевой периметр', 'Гвардия Омеги', 'Омега-Прайм'],
    objectives: ['survive_waves', 'timed_elimination', 'survive_waves', 'collect_crystals', 'defeat_boss'],
    roster: ['null_paladin', 'rift_colossus', 'chrono_archon', 'nexus_guard'],
    bossType: 'boss_omega_prime',
    bossName: 'Омега-Прайм',
    bossIntro: 'Омега-Прайм активирует боевые модули! Уничтожьте генератор щита и снайперскую турель!',
    bossPhase2: 'Омега-Прайм переходит в протокол уничтожения — берегите щит Бастиона!',
    signatureObjects: ['cooldown_reset', 'repair_container', 'data_capsule'],
  },
  {
    sectorId: 47,
    roman: 'XLVII',
    name: 'Излом Реальности',
    subtitle: 'Преддверие Абсолюта',
    modifierType: 'act3_reality_fracture',
    modifierName: 'Излом реальности',
    modifierDescription:
      'Каждые 14 сек. гравитация смещает врагов, но урон навыков и «Перехвата» возрастает на +50%.',
    lore: 'Здесь законы физики распадаются на осколки, а Пожиратель Реальности стирает целые эскадры.',
    palette: {
      bgTop: '#180726',
      bgBottom: '#2B0D42',
      laneFill: 'rgba(34, 10, 52, 0.64)',
      laneActiveFill: 'rgba(232, 121, 249, 0.16)',
      laneBorder: 'rgba(232, 121, 249, 0.28)',
      gridLine: 'rgba(232, 121, 249, 0.1)',
      allyPrimary: '#E879F9',
      allySecondary: '#FAE8FF',
      enemyPrimary: '#C084FC',
      enemyAccent: '#D946EF',
      accentHex: '#E879F9',
      surfaceTint: 'rgba(232, 121, 249, 0.11)',
    },
    missionNames: ['Трещина мира', 'Обратный отсчёт', 'Разрыв линий', 'Последний заслон', 'Пожиратель Реальности'],
    objectives: ['timed_elimination', 'survive_waves', 'collect_crystals', 'survive_waves', 'defeat_boss'],
    roster: ['quantum_wraith', 'void_weaver', 'chrono_archon', 'rift_colossus'],
    bossType: 'boss_reality_eater',
    bossName: 'Пожиратель Реальности',
    bossIntro: 'Пожиратель Реальности рвёт континуум! Сбивайте его откат времени по центру!',
    bossPhase2: 'Реальность рушится — Пожиратель призывает элитных Хроно-архонтов!',
    signatureObjects: ['grav_anchor', 'overclock_beacon', 'emp_cell'],
  },
  {
    sectorId: 48,
    roman: 'XLVIII',
    name: 'Горизонт За Пределом',
    subtitle: 'Финал Хроник Разлома',
    modifierType: 'act3_beyond_horizon',
    modifierName: 'Сияние Предела',
    modifierDescription:
      'Финальный контур: темп +40%, Овердрайв ×1.6, откат навыков ×1.35 — сразитесь с Абсолютом на пике мощи!',
    lore: 'Точка, где начался Разлом и где решится судьба всех сорока восьми секторов.',
    palette: {
      bgTop: '#0A0D24',
      bgBottom: '#191338',
      laneFill: 'rgba(18, 16, 46, 0.65)',
      laneActiveFill: 'rgba(253, 224, 71, 0.16)',
      laneBorder: 'rgba(253, 224, 71, 0.3)',
      gridLine: 'rgba(45, 212, 191, 0.12)',
      allyPrimary: '#FDE047',
      allySecondary: '#2DD4BF',
      enemyPrimary: '#F43F5E',
      enemyAccent: '#FDE047',
      accentHex: '#FDE047',
      surfaceTint: 'rgba(253, 224, 71, 0.12)',
    },
    missionNames: ['Порог Вечности', 'Триумвират Тьмы', 'Авангард Абсолюта', 'Штурм Сингулярности', 'Абсолют За Пределом'],
    objectives: ['survive_waves', 'timed_elimination', 'survive_waves', 'survive_waves', 'defeat_boss'],
    roster: ['null_paladin', 'rift_colossus', 'chrono_archon', 'quantum_wraith'],
    bossType: 'boss_beyond_absolute',
    bossName: 'Абсолют За Пределом',
    bossIntro: 'ФИНАЛ АКТА III! Абсолют За Пределом пробудился — закройте Разлом навсегда!',
    bossPhase2: 'Абсолют перестраивает все три линии! Активируйте квантовые навыки и Овердрайв!',
    signatureObjects: ['overclock_beacon', 'cooldown_reset', 'repair_container'],
  },
];

export const ACT3_SECTORS: SectorConfig[] = ACT3_BLUEPRINTS.map((bp) => ({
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

function buildAct3Waves(
  bp: Act3SectorBlueprint,
  numInSector: 1 | 2 | 3 | 4 | 5,
  objective: MissionObjectiveType
): WaveConfig[] {
  const tier = bp.sectorId - 38; // 1..10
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
        { type: e0, count: 2, interval: 5.8, delay: 5.5 },
        { type: e1, count: 2, interval: 6.8, delay: 10.0, elite: tier >= 6 }
      );
    } else if (isBossMission) {
      spawns.push({
        type: w % 2 === 0 ? e0 : e1,
        count: 8 + w + Math.min(2, Math.floor(tier / 4)),
        interval: Math.max(0.7, Number((1.25 - tier * 0.02).toFixed(2))),
        delay: 0.5,
      });
      spawns.push({
        type: w % 2 === 0 ? e2 : e3,
        count: 5 + w,
        interval: Math.max(0.95, Number((1.85 - w * 0.1).toFixed(2))),
        delay: 2.0,
        elite: w === 1 && tier >= 5,
      });
    } else {
      const speedFactor = objective === 'timed_elimination' ? 0.88 : 1;
      const baseCount = 9 + w * 2 + Math.floor(tier * 0.5);
      spawns.push({
        type: w % 2 === 0 ? e0 : e1,
        count: baseCount,
        interval: Math.max(0.76, Number(((1.45 - w * 0.06 - tier * 0.02) * speedFactor).toFixed(2))),
        delay: 0.5,
      });
      spawns.push({
        type: w % 2 === 0 ? e2 : e3,
        count: Math.max(5, Math.floor(baseCount * 0.55)),
        interval: Math.max(0.95, Number(((1.92 - w * 0.08) * speedFactor).toFixed(2))),
        delay: 2.8,
        elite: w >= 2 && (tier >= 4 || numInSector >= 3),
      });
      spawns.push({
        type: e3,
        count: 3 + Math.floor((w + 1) / 2),
        interval: Number((2.25 * speedFactor).toFixed(2)),
        delay: 5.8,
        elite: tier >= 6 || w >= 3,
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
            : `Сектор ${bp.roman}: ${bp.modifierName} активен. Используйте «Перехват» и квантовые навыки!`
          : undefined,
    });
  }

  return waves;
}

const ACT3_BASE_INDEX = 182; // After 32 (Sectors 1-8) + 50 (Sectors 9-18) + 100 (Sectors 19-38)

export const ACT3_MISSIONS: MissionConfig[] = ACT3_BLUEPRINTS.flatMap((bp, sIdx) => {
  const tier = bp.sectorId - 38; // 1..10
  return ([1, 2, 3, 4, 5] as const).map((num, mIdx) => {
    const objectiveType = bp.objectives[mIdx];
    const isBoss = num === 5;
    const waves = buildAct3Waves(bp, num, objectiveType);
    const targetCount =
      objectiveType === 'collect_crystals'
        ? 8 + Math.floor(tier / 2)
        : objectiveType === 'timed_elimination'
          ? 24 + tier * 2
          : isBoss
            ? 1
            : waves.length;

    const timeLimitSec = objectiveType === 'timed_elimination' ? 175 : undefined;

    const objectiveLabel =
      objectiveType === 'collect_crystals'
        ? `Соберите ${targetCount} энергокристаллов`
        : objectiveType === 'timed_elimination'
          ? `Уничтожьте ${targetCount} врагов за ${timeLimitSec}с`
          : isBoss
            ? `Победите босса: ${bp.bossName}`
            : `Выдержите ${waves.length} волн Акта III`;

    return {
      id: `${bp.sectorId}-${num}`,
      index: ACT3_BASE_INDEX + sIdx * 5 + mIdx,
      sectorId: bp.sectorId,
      numberInSector: num,
      name: bp.missionNames[mIdx],
      objectiveType,
      objectiveLabel,
      targetCount,
      timeLimitSec,
      bossType: isBoss ? bp.bossType : undefined,
      bossIsOmega: isBoss && bp.sectorId >= 45,
      crystalRewardFirst: 95 + tier * 12 + (isBoss ? 55 : 0),
      crystalRewardReplay: 38 + tier * 5 + (isBoss ? 22 : 0),
      alloyReward: 48 + tier * 7 + (isBoss ? 32 : 0),
      techDataReward: 24 + tier * 4 + (isBoss ? 18 : 0),
      briefing: isBoss
        ? `${bp.lore} Босс сектора — ${bp.bossName}. Приготовьте экзотическое оружие и квантовые навыки.`
        : `${bp.lore} Модификатор сектора «${bp.modifierName}» меняет тактику на всех трёх линиях.`,
      bossIntroLine: isBoss ? bp.bossIntro : undefined,
      bossPhaseTwoLine: isBoss ? bp.bossPhase2 : undefined,
      waves,
    };
  });
});
