import {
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

interface Act2SectorBlueprint {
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
  bossIsOmega: boolean;
  bossIntro: string;
  bossPhase2: string;
  signatureObjects: FieldObjectKind[];
}

const ACT2_BLUEPRINTS: Act2SectorBlueprint[] = [
  {
    sectorId: 19,
    roman: 'XIX',
    name: 'Ледяная Корона',
    subtitle: 'Дрейфующий крио-архипелаг Рубежа',
    modifierType: 'act2_cryo_corona',
    modifierName: 'Крио-кольцо',
    modifierDescription:
      'Каждые 14 сек. одна из линий покрывается изморозью на 4.5 сек.: враги замедляются на 35%, но темп огня по ней снижен на 15%.',
    lore: 'За границей Абсолютного Нексуса орбиту опоясывают замёрзшие крио-коллекторы Ледяного Левиафана.',
    palette: {
      bgTop: '#041222',
      bgBottom: '#0A223D',
      laneFill: 'rgba(8, 28, 52, 0.62)',
      laneActiveFill: 'rgba(56, 189, 248, 0.14)',
      laneBorder: 'rgba(125, 211, 252, 0.24)',
      gridLine: 'rgba(56, 189, 248, 0.09)',
      allyPrimary: '#38BDF8',
      allySecondary: '#E0F2FE',
      enemyPrimary: '#60A5FA',
      enemyAccent: '#22D3EE',
      accentHex: '#38BDF8',
      surfaceTint: 'rgba(56, 189, 248, 0.1)',
    },
    missionNames: ['Замёрзший шлюз', 'Осколки инея', 'Крио-блокада', 'Дрейф ледников', 'Ледяной Левиафан'],
    objectives: ['survive_waves', 'collect_crystals', 'timed_elimination', 'survive_waves', 'defeat_boss'],
    roster: ['cryo_drone', 'warper', 'shield_proj', 'rammer'],
    bossType: 'boss_ice_leviathan',
    bossName: 'Ледяной Левиафан',
    bossIsOmega: false,
    bossIntro: 'Ледяной Левиафан всплывает из крио-тумана! Меняйте линии при заморозке!',
    bossPhase2: 'Левиафан переходит во вторую фазу: двойной крио-залп и обломки льда!',
    signatureObjects: ['overclock_beacon', 'emp_mine', 'crystal'],
  },
  {
    sectorId: 20,
    roman: 'XX',
    name: 'Обломки Флота',
    subtitle: 'Кладбище старых крейсеров',
    modifierType: 'act2_fleet_wreckage',
    modifierName: 'Абордажные просветы',
    modifierDescription:
      'Враги получают +12% скорости, но чаще появляются капсулы данных и ремонтные контейнеры.',
    lore: 'Разбитые остовы эскадр Первой Обороны стали охотничьими угодьями Фантомного Дредноута.',
    palette: {
      bgTop: '#0E101C',
      bgBottom: '#1C2236',
      laneFill: 'rgba(18, 23, 38, 0.62)',
      laneActiveFill: 'rgba(148, 163, 184, 0.14)',
      laneBorder: 'rgba(148, 163, 184, 0.24)',
      gridLine: 'rgba(148, 163, 184, 0.09)',
      allyPrimary: '#94A3B8',
      allySecondary: '#F1F5F9',
      enemyPrimary: '#C084FC',
      enemyAccent: '#818CF8',
      accentHex: '#A78BFA',
      surfaceTint: 'rgba(167, 139, 250, 0.09)',
    },
    missionNames: ['Дрейф крейсеров', 'Мёртвая палуба', 'Сигнал маяка', 'Оружейный трюм', 'Фантомный Дредноут'],
    objectives: ['survive_waves', 'timed_elimination', 'collect_crystals', 'survive_waves', 'defeat_boss'],
    roster: ['warper', 'stealth', 'siphon', 'linker'],
    bossType: 'boss_phantom_dreadnought',
    bossName: 'Фантомный Дредноут',
    bossIsOmega: false,
    bossIntro: 'Фантомный Дредноут выходит из обломков! Отслеживайте смену его уязвимой точки!',
    bossPhase2: 'Корпус дредноута мерцает — начинается фаза призрачных скачков!',
    signatureObjects: ['data_capsule', 'repair_container', 'emp_cell'],
  },
  {
    sectorId: 21,
    roman: 'XXI',
    name: 'Плазменный Шторм',
    subtitle: 'Высоковольтная ионная завеса',
    modifierType: 'act2_plasma_storm',
    modifierName: 'Плазменные разряды',
    modifierDescription:
      'Каждые 13 сек. шторм бьёт по всем целям, но ускоряет зарядку Овердрайва ядра на +35%.',
    lore: 'Неуправляемые плазменные вихри питают ненасытного Пожирателя Энергии.',
    palette: {
      bgTop: '#1A0716',
      bgBottom: '#2F0D28',
      laneFill: 'rgba(38, 10, 32, 0.62)',
      laneActiveFill: 'rgba(244, 63, 94, 0.15)',
      laneBorder: 'rgba(251, 113, 133, 0.25)',
      gridLine: 'rgba(244, 63, 94, 0.1)',
      allyPrimary: '#FB7185',
      allySecondary: '#FFE4E6',
      enemyPrimary: '#F43F5E',
      enemyAccent: '#F59E0B',
      accentHex: '#FB7185',
      surfaceTint: 'rgba(244, 63, 94, 0.1)',
    },
    missionNames: ['Искра бури', 'Перегрузка катушек', 'Огненная дуга', 'Штормовой фронт', 'Пожиратель Энергии'],
    objectives: ['survive_waves', 'collect_crystals', 'survive_waves', 'timed_elimination', 'defeat_boss'],
    roster: ['siphon', 'volatile', 'rammer', 'berserker'],
    bossType: 'boss_energy_devourer',
    bossName: 'Пожиратель Энергии',
    bossIsOmega: false,
    bossIntro: 'Пожиратель Энергии подключается к буре! Не дайте ему выжечь щит Бастиона!',
    bossPhase2: 'Пожиратель в ярости! Частота откачки энергии удвоена!',
    signatureObjects: ['plasma_barrel', 'overclock_beacon', 'cooldown_reset'],
  },
  {
    sectorId: 22,
    roman: 'XXII',
    name: 'Зеркальный Сектор',
    subtitle: 'Кристаллическая призма отражений',
    modifierType: 'act2_mirror_prism',
    modifierName: 'Отражающий купол',
    modifierDescription:
      'В начале каждой волны часть врагов получает 1.5с призрачного щита, но криты наносят +20% урона.',
    lore: 'Сверкающие плоскости этого сектора преломляют залпы и укрывают войска Зеркального Императора.',
    palette: {
      bgTop: '#0B1322',
      bgBottom: '#16243B',
      laneFill: 'rgba(17, 29, 48, 0.6)',
      laneActiveFill: 'rgba(226, 232, 240, 0.14)',
      laneBorder: 'rgba(226, 232, 240, 0.24)',
      gridLine: 'rgba(226, 232, 240, 0.08)',
      allyPrimary: '#E2E8F0',
      allySecondary: '#FFFFFF',
      enemyPrimary: '#FB923C',
      enemyAccent: '#38BDF8',
      accentHex: '#E2E8F0',
      surfaceTint: 'rgba(226, 232, 240, 0.08)',
    },
    missionNames: ['Призма света', 'Блики брони', 'Иллюзия строя', 'Хрустальный коридор', 'Зеркальный Император'],
    objectives: ['survive_waves', 'timed_elimination', 'collect_crystals', 'survive_waves', 'defeat_boss'],
    roster: ['reflector', 'mirror', 'linker', 'warper'],
    bossType: 'boss_mirror_emperor',
    bossName: 'Зеркальный Император',
    bossIsOmega: false,
    bossIntro: 'Зеркальный Император поднимает призмы! Бейте по открытой линии!',
    bossPhase2: 'Император умножает отражения — переключайте линии при каждом цикле щита!',
    signatureObjects: ['emp_mine', 'crystal', 'grav_anchor'],
  },
  {
    sectorId: 23,
    roman: 'XXIII',
    name: 'Чёрный Монолит',
    subtitle: 'Обсидиановая твердыня',
    modifierType: 'act2_monolith_shadow',
    modifierName: 'Тяжёлая броня',
    modifierDescription:
      'Враги на 15% прочнее, но попадания от «Перехвата» пробивают насквозь с +25% доп. уроном.',
    lore: 'Древний обсидиановый шпиль служит таранным бастионом для тяжёлой бронетехники Роя.',
    palette: {
      bgTop: '#08090D',
      bgBottom: '#171923',
      laneFill: 'rgba(15, 17, 25, 0.68)',
      laneActiveFill: 'rgba(249, 115, 22, 0.14)',
      laneBorder: 'rgba(251, 146, 60, 0.24)',
      gridLine: 'rgba(148, 163, 184, 0.07)',
      allyPrimary: '#FB923C',
      allySecondary: '#FED7AA',
      enemyPrimary: '#F97316',
      enemyAccent: '#EF4444',
      accentHex: '#F97316',
      surfaceTint: 'rgba(249, 115, 22, 0.09)',
    },
    missionNames: ['Обсидиановый вал', 'Пролом ворот', 'Стальной клин', 'Молот титана', 'Титан-Таран'],
    objectives: ['survive_waves', 'survive_waves', 'timed_elimination', 'collect_crystals', 'defeat_boss'],
    roster: ['rammer', 'nexus_guard', 'breaker', 'parasite'],
    bossType: 'boss_titan_rammer',
    bossName: 'Титан-Таран',
    bossIsOmega: false,
    bossIntro: 'Титан-Таран разгоняет реакторы! Сорвите таран «Импульсной волной»!',
    bossPhase2: 'Броня раскалена! Титан ускоряет тараны по всем линиям!',
    signatureObjects: ['plasma_barrel', 'repair_container', 'emp_cell'],
  },
  {
    sectorId: 24,
    roman: 'XXIV',
    name: 'Кислотный Пояс',
    subtitle: 'Коррозийные облака инкубаторов',
    modifierType: 'act2_acid_belt',
    modifierName: 'Едкие пары',
    modifierDescription:
      'Ослабляют вражескую броню на 30%, но порождают частые выводки Паразитов и Нестабильных.',
    lore: 'В этих химических туманах Кузнец Роя выращивает целые армии новых биомеханических штаммов.',
    palette: {
      bgTop: '#071406',
      bgBottom: '#11290D',
      laneFill: 'rgba(12, 30, 9, 0.64)',
      laneActiveFill: 'rgba(132, 204, 22, 0.14)',
      laneBorder: 'rgba(132, 204, 22, 0.24)',
      gridLine: 'rgba(163, 230, 53, 0.08)',
      allyPrimary: '#84CC16',
      allySecondary: '#ECFCCB',
      enemyPrimary: '#4ADE80',
      enemyAccent: '#F97316',
      accentHex: '#84CC16',
      surfaceTint: 'rgba(132, 204, 22, 0.1)',
    },
    missionNames: ['Едкий туман', 'Инкубаторный шлюз', 'Споры выводка', 'Токсичный узел', 'Кузнец Роя'],
    objectives: ['survive_waves', 'collect_crystals', 'timed_elimination', 'survive_waves', 'defeat_boss'],
    roster: ['parasite', 'brood_queen', 'volatile', 'incubator'],
    bossType: 'boss_swarm_smith',
    bossName: 'Кузнец Роя',
    bossIsOmega: false,
    bossIntro: 'Кузнец Роя запускает сборочные цеха! Сносите боковые модули!',
    bossPhase2: 'Аварийная штамповка! Кузнец выбрасывает элитных выводков!',
    signatureObjects: ['gold_safe', 'plasma_barrel', 'data_capsule'],
  },
  {
    sectorId: 25,
    roman: 'XXV',
    name: 'Резонансный Туннель',
    subtitle: 'Трёхканальный квантовый коридор',
    modifierType: 'act2_resonance_tunnel',
    modifierName: 'Трёхлинейный резонанс',
    modifierDescription:
      'Каждые 12 сек. на 5 сек. выстрелы «Перехвата» и навыки получают +25% к мощи.',
    lore: 'Три параллельных энергомоста сходятся в точку, где парит Тройная Сингулярность.',
    palette: {
      bgTop: '#04141B',
      bgBottom: '#082733',
      laneFill: 'rgba(6, 28, 38, 0.62)',
      laneActiveFill: 'rgba(34, 211, 238, 0.15)',
      laneBorder: 'rgba(34, 211, 238, 0.25)',
      gridLine: 'rgba(34, 211, 238, 0.09)',
      allyPrimary: '#22D3EE',
      allySecondary: '#CFFAFE',
      enemyPrimary: '#38BDF8',
      enemyAccent: '#A78BFA',
      accentHex: '#22D3EE',
      surfaceTint: 'rgba(34, 211, 238, 0.1)',
    },
    missionNames: ['Мост резонанса', 'Связная сеть', 'Волновой залп', 'Синхронизация', 'Тройная Сингулярность'],
    objectives: ['survive_waves', 'timed_elimination', 'survive_waves', 'collect_crystals', 'defeat_boss'],
    roster: ['linker', 'warper', 'siphon', 'reflector'],
    bossType: 'boss_triple_singularity',
    bossName: 'Тройная Сингулярность',
    bossIsOmega: false,
    bossIntro: 'Тройная Сингулярность разворачивает три ядра на всех линиях! Работайте по флангам!',
    bossPhase2: 'Резонанс ядер максимальный! Двойные удары и связки!',
    signatureObjects: ['cooldown_reset', 'overclock_beacon', 'grav_anchor'],
  },
  {
    sectorId: 26,
    roman: 'XXVI',
    name: 'Осколок Солнца',
    subtitle: 'Термоядерный фрагмент звезды',
    modifierType: 'act2_sun_shard',
    modifierName: 'Солнечный жар',
    modifierDescription:
      'Периодические вспышки жгут врагов, но делают Нестабильных и Сапёров ещё опаснее.',
    lore: 'Ослепительный обломок звезды, где Повелитель Энтропии сжигает лишние ветви реальности.',
    palette: {
      bgTop: '#1E0D04',
      bgBottom: '#361807',
      laneFill: 'rgba(42, 18, 6, 0.64)',
      laneActiveFill: 'rgba(245, 158, 11, 0.15)',
      laneBorder: 'rgba(251, 191, 36, 0.25)',
      gridLine: 'rgba(245, 158, 11, 0.09)',
      allyPrimary: '#F59E0B',
      allySecondary: '#FEF3C7',
      enemyPrimary: '#FB923C',
      enemyAccent: '#F43F5E',
      accentHex: '#F59E0B',
      surfaceTint: 'rgba(245, 158, 11, 0.1)',
    },
    missionNames: ['Звёздный край', 'Раскалённая ось', 'Цепь взрывов', 'Корона огня', 'Повелитель Энтропии'],
    objectives: ['survive_waves', 'collect_crystals', 'survive_waves', 'timed_elimination', 'defeat_boss'],
    roster: ['volatile', 'rammer', 'reflector', 'mortar'],
    bossType: 'boss_entropy_lord',
    bossName: 'Повелитель Энтропии',
    bossIsOmega: false,
    bossIntro: 'Повелитель Энтропии вступает в бой! Сбивайте Нестабильных на подлёте!',
    bossPhase2: 'Распад ускоряется — Повелитель бьёт по двум линиям!',
    signatureObjects: ['plasma_barrel', 'gold_safe', 'emp_mine'],
  },
  {
    sectorId: 27,
    roman: 'XXVII',
    name: 'Кибер-Некрополь',
    subtitle: 'Цифровая гробница программ',
    modifierType: 'act2_cyber_necropolis',
    modifierName: 'Возрождение кода',
    modifierDescription:
      'Поглотители и Связники действуют плотнее, но капсулы данных приносят +30% золота.',
    lore: 'Сумрачные серверные катакомбы под властью карательного Верховного Инквизитора.',
    palette: {
      bgTop: '#0F0817',
      bgBottom: '#1C0E2B',
      laneFill: 'rgba(20, 10, 32, 0.66)',
      laneActiveFill: 'rgba(244, 114, 182, 0.14)',
      laneBorder: 'rgba(244, 114, 182, 0.24)',
      gridLine: 'rgba(192, 132, 252, 0.08)',
      allyPrimary: '#F472B6',
      allySecondary: '#FCE7F3',
      enemyPrimary: '#FB7185',
      enemyAccent: '#A855F7',
      accentHex: '#F472B6',
      surfaceTint: 'rgba(244, 114, 182, 0.09)',
    },
    missionNames: ['Склеп данных', 'Тень кода', 'Алтарь машин', 'Карательный строй', 'Верховный Инквизитор'],
    objectives: ['survive_waves', 'timed_elimination', 'collect_crystals', 'survive_waves', 'defeat_boss'],
    roster: ['nexus_guard', 'siphon', 'linker', 'leech'],
    bossType: 'boss_high_inquisitor',
    bossName: 'Верховный Инквизитор',
    bossIsOmega: false,
    bossIntro: 'Верховный Инквизитор выносит приговор! Пробивайте его уязвимую линию!',
    bossPhase2: 'Элитный карательный эшелон! Держите «Перехват» наготове!',
    signatureObjects: ['data_capsule', 'cooldown_reset', 'repair_container'],
  },
  {
    sectorId: 28,
    roman: 'XXVIII',
    name: 'Гравитационная Яма',
    subtitle: 'Горизонт первой сердцевины',
    modifierType: 'act2_gravity_pit',
    modifierName: 'Воронка притяжения',
    modifierDescription:
      'Каждые 14 сек. гравитация сдвигает врагов к центру и усиливает навыки на 35%.',
    lore: 'У самой границы глубинного колодца впервые проявляется Первоисток Роя.',
    palette: {
      bgTop: '#090918',
      bgBottom: '#141432',
      laneFill: 'rgba(14, 14, 38, 0.66)',
      laneActiveFill: 'rgba(250, 204, 21, 0.14)',
      laneBorder: 'rgba(250, 204, 21, 0.24)',
      gridLine: 'rgba(129, 140, 248, 0.09)',
      allyPrimary: '#FACC15',
      allySecondary: '#FEF9C3',
      enemyPrimary: '#818CF8',
      enemyAccent: '#F43F5E',
      accentHex: '#FACC15',
      surfaceTint: 'rgba(250, 204, 21, 0.09)',
    },
    missionNames: ['Край бездны', 'Тяжесть орбиты', 'Сжатие линий', 'Воронка ядра', 'Первоисток Роя'],
    objectives: ['survive_waves', 'survive_waves', 'collect_crystals', 'timed_elimination', 'defeat_boss'],
    roster: ['warper', 'nexus_guard', 'brood_queen', 'cryo_drone'],
    bossType: 'boss_primal_source',
    bossName: 'Первоисток Роя',
    bossIsOmega: false,
    bossIntro: 'Первоисток Роя пробуждается в глубине гравитации! Все орудия к бою!',
    bossPhase2: 'Вторая фаза Первоистока! Тройное давление и смена щитов!',
    signatureObjects: ['grav_anchor', 'overclock_beacon', 'crystal'],
  },

  // ==================== СЕКТОРЫ XXIX–XXXVIII (ОМЕГА-ЭШЕЛОН) ====================
  {
    sectorId: 29,
    roman: 'XXIX',
    name: 'Завод Титанов',
    subtitle: 'Мегаверфь осадных колоссов',
    modifierType: 'act2_titan_forge',
    modifierName: 'Конвейер титанов',
    modifierDescription:
      'Усиленный выход тяжёлых юнитов, но каждый сбитый враг даёт повышенный заряд Овердрайва.',
    lore: 'Гигантские сборочные линии штампуют Омега-версии Кузнеца Роя.',
    palette: {
      bgTop: '#160B05',
      bgBottom: '#2A1408',
      laneFill: 'rgba(32, 16, 7, 0.64)',
      laneActiveFill: 'rgba(251, 146, 60, 0.15)',
      laneBorder: 'rgba(251, 146, 60, 0.26)',
      gridLine: 'rgba(251, 146, 60, 0.09)',
      allyPrimary: '#FB923C',
      allySecondary: '#FFEDD5',
      enemyPrimary: '#EA580C',
      enemyAccent: '#FACC15',
      accentHex: '#FB923C',
      surfaceTint: 'rgba(251, 146, 60, 0.1)',
    },
    missionNames: ['Цех титанов', 'Гидравлика войны', 'Плавка брони', 'Главный пресс', 'Кузнец Роя · Омега'],
    objectives: ['survive_waves', 'timed_elimination', 'survive_waves', 'collect_crystals', 'defeat_boss'],
    roster: ['rammer', 'brood_queen', 'parasite', 'nexus_guard'],
    bossType: 'boss_swarm_smith',
    bossName: 'Кузнец Роя · Омега',
    bossIsOmega: true,
    bossIntro: 'Кузнец Роя · Омега выходит с конвейера! Сбивайте усиленные модули!',
    bossPhase2: 'Омега-перегрузка верфи! Поток дронов усилен!',
    signatureObjects: ['plasma_barrel', 'gold_safe', 'overclock_beacon'],
  },
  {
    sectorId: 30,
    roman: 'XXX',
    name: 'Туманность Эха',
    subtitle: 'Фазовая завеса дальнодействия',
    modifierType: 'act2_echo_nebula',
    modifierName: 'Фазовое эхо',
    modifierDescription:
      'Враги на дальней трети поля прикрыты помехами (-20% урона), но вблизи уязвимы к критам.',
    lore: 'Световые волны вязнут в плотном ионизированном облаке, скрывающем Фантомный Дредноут Омега.',
    palette: {
      bgTop: '#0E0720',
      bgBottom: '#1B0E3B',
      laneFill: 'rgba(22, 11, 46, 0.64)',
      laneActiveFill: 'rgba(192, 132, 252, 0.15)',
      laneBorder: 'rgba(192, 132, 252, 0.26)',
      gridLine: 'rgba(192, 132, 252, 0.09)',
      allyPrimary: '#C084FC',
      allySecondary: '#F3E8FF',
      enemyPrimary: '#A855F7',
      enemyAccent: '#38BDF8',
      accentHex: '#C084FC',
      surfaceTint: 'rgba(168, 85, 247, 0.1)',
    },
    missionNames: ['Завеса эха', 'Фантомный след', 'Дальний мираж', 'Сбой радаров', 'Фантомный Дредноут · Омега'],
    objectives: ['survive_waves', 'collect_crystals', 'timed_elimination', 'survive_waves', 'defeat_boss'],
    roster: ['warper', 'stealth', 'cryo_drone', 'siphon'],
    bossType: 'boss_phantom_dreadnought',
    bossName: 'Фантомный Дредноут · Омега',
    bossIsOmega: true,
    bossIntro: 'Фантомный Дредноут · Омега прорывает туманность! Следите за сменой линий!',
    bossPhase2: 'Омега-фазирование! Быстрые телепорты уязвимой точки!',
    signatureObjects: ['data_capsule', 'emp_mine', 'cooldown_reset'],
  },
  {
    sectorId: 31,
    roman: 'XXXI',
    name: 'Сектор Инквизиции',
    subtitle: 'Бастион карательных трибуналов',
    modifierType: 'act2_inquisition',
    modifierName: 'Удар Инквизиции',
    modifierDescription:
      'Периодически на одной из линий активируется барьерный буст — используйте «Перехват» для пробития.',
    lore: 'Орден карательных машин Верховного Инквизитора Омега охраняет внутренний пояс.',
    palette: {
      bgTop: '#19050B',
      bgBottom: '#2E0A15',
      laneFill: 'rgba(36, 8, 17, 0.65)',
      laneActiveFill: 'rgba(244, 63, 94, 0.15)',
      laneBorder: 'rgba(244, 63, 94, 0.26)',
      gridLine: 'rgba(251, 113, 133, 0.09)',
      allyPrimary: '#FB7185',
      allySecondary: '#FFE4E6',
      enemyPrimary: '#F43F5E',
      enemyAccent: '#FACC15',
      accentHex: '#F43F5E',
      surfaceTint: 'rgba(244, 63, 94, 0.1)',
    },
    missionNames: ['Врата суда', 'Багряный устав', 'Эшелон кары', 'Трибунал ядра', 'Верховный Инквизитор · Омега'],
    objectives: ['survive_waves', 'survive_waves', 'timed_elimination', 'collect_crystals', 'defeat_boss'],
    roster: ['nexus_guard', 'reflector', 'rammer', 'siphon'],
    bossType: 'boss_high_inquisitor',
    bossName: 'Верховный Инквизитор · Омега',
    bossIsOmega: true,
    bossIntro: 'Верховный Инквизитор · Омега задействует протокол зачистки!',
    bossPhase2: 'Омега-трибунал! Мощные заградительные удары и Стражи!',
    signatureObjects: ['overclock_beacon', 'repair_container', 'emp_cell'],
  },
  {
    sectorId: 32,
    roman: 'XXXII',
    name: 'Квантовый Шов',
    subtitle: 'Разрыв зеркальной метрики',
    modifierType: 'act2_quantum_seam',
    modifierName: 'Квантовое преломление',
    modifierDescription:
      'Периодически даёт +1 рикошет и +25% крита, но ускоряет врагов на 15%.',
    lore: 'Пространство здесь сшито квантовыми нитями под контролем Омега-Императора.',
    palette: {
      bgTop: '#071422',
      bgBottom: '#0E243D',
      laneFill: 'rgba(11, 27, 48, 0.64)',
      laneActiveFill: 'rgba(96, 165, 250, 0.15)',
      laneBorder: 'rgba(96, 165, 250, 0.26)',
      gridLine: 'rgba(147, 197, 253, 0.09)',
      allyPrimary: '#60A5FA',
      allySecondary: '#EFF6FF',
      enemyPrimary: '#22D3EE',
      enemyAccent: '#F8FAFC',
      accentHex: '#60A5FA',
      surfaceTint: 'rgba(96, 165, 250, 0.1)',
    },
    missionNames: ['Линия разрыва', 'Призменный шов', 'Двойной спектр', 'Связанный свет', 'Зеркальный Император · Омега'],
    objectives: ['survive_waves', 'collect_crystals', 'survive_waves', 'timed_elimination', 'defeat_boss'],
    roster: ['reflector', 'linker', 'warper', 'mirror'],
    bossType: 'boss_mirror_emperor',
    bossName: 'Зеркальный Император · Омега',
    bossIsOmega: true,
    bossIntro: 'Зеркальный Император · Омега перестраивает пространство шва!',
    bossPhase2: 'Абсолютное отражение! Бейте исключительно в открытый сектор!',
    signatureObjects: ['cooldown_reset', 'crystal', 'grav_anchor'],
  },
  {
    sectorId: 33,
    roman: 'XXXIII',
    name: 'Сверхновая',
    subtitle: 'Вспышка умирающей звезды',
    modifierType: 'act2_supernova',
    modifierName: 'Импульс сверхновой',
    modifierDescription:
      'Каждые 15 сек. мощная волна обжигает врагов, но временно перегревает авто-турели.',
    lore: 'Звёздная катастрофа, энергию которой аккумулирует Пожиратель Энергии Омега.',
    palette: {
      bgTop: '#1D0902',
      bgBottom: '#381304',
      laneFill: 'rgba(42, 14, 4, 0.64)',
      laneActiveFill: 'rgba(250, 204, 21, 0.16)',
      laneBorder: 'rgba(250, 204, 21, 0.28)',
      gridLine: 'rgba(253, 224, 71, 0.1)',
      allyPrimary: '#FACC15',
      allySecondary: '#FEF9C3',
      enemyPrimary: '#F97316',
      enemyAccent: '#EF4444',
      accentHex: '#FACC15',
      surfaceTint: 'rgba(250, 204, 21, 0.1)',
    },
    missionNames: ['Горизонт огня', 'Вспышка короны', 'Плазменный шлейф', 'Критическая масса', 'Пожиратель Энергии · Омега'],
    objectives: ['survive_waves', 'timed_elimination', 'collect_crystals', 'survive_waves', 'defeat_boss'],
    roster: ['volatile', 'siphon', 'rammer', 'brood_queen'],
    bossType: 'boss_energy_devourer',
    bossName: 'Пожиратель Энергии · Омега',
    bossIsOmega: true,
    bossIntro: 'Пожиратель Энергии · Омега поглощает свет сверхновой!',
    bossPhase2: 'Омега-коллапс! Берегите щиты и добивайте ядро!',
    signatureObjects: ['plasma_barrel', 'overclock_beacon', 'repair_container'],
  },
  {
    sectorId: 34,
    roman: 'XXXIV',
    name: 'Бастион Роя',
    subtitle: 'Неприступная цитадель машин',
    modifierType: 'act2_swarm_bastion',
    modifierName: 'Синхронный натиск',
    modifierDescription:
      'Усиленный строй тяжёлых юнитов, но чаще появляются тактические мины и ремонтные модули.',
    lore: 'Последний внешний укрепрайон перед самым сердцем Внешнего Рубежа.',
    palette: {
      bgTop: '#0C1119',
      bgBottom: '#162130',
      laneFill: 'rgba(15, 23, 36, 0.66)',
      laneActiveFill: 'rgba(45, 212, 191, 0.15)',
      laneBorder: 'rgba(45, 212, 191, 0.25)',
      gridLine: 'rgba(45, 212, 191, 0.09)',
      allyPrimary: '#2DD4BF',
      allySecondary: '#CCFBF1',
      enemyPrimary: '#FB923C',
      enemyAccent: '#F43F5E',
      accentHex: '#2DD4BF',
      surfaceTint: 'rgba(45, 212, 191, 0.09)',
    },
    missionNames: ['Внешний редут', 'Бастионы стали', 'Осадная линия', 'Цитадель стаи', 'Титан-Таран · Омега'],
    objectives: ['survive_waves', 'survive_waves', 'timed_elimination', 'collect_crystals', 'defeat_boss'],
    roster: ['nexus_guard', 'rammer', 'parasite', 'linker'],
    bossType: 'boss_titan_rammer',
    bossName: 'Титан-Таран · Омега',
    bossIsOmega: true,
    bossIntro: 'Титан-Таран · Омега возглавляет гарнизон Бастиона Роя!',
    bossPhase2: 'Форсажный Омега-таран по центральному и боковым коридорам!',
    signatureObjects: ['emp_mine', 'gold_safe', 'repair_container'],
  },
  {
    sectorId: 35,
    roman: 'XXXV',
    name: 'Лабиринт Теней',
    subtitle: 'Криогенно-теневой лабиринт',
    modifierType: 'act2_shadow_labyrinth',
    modifierName: 'Теневой мороз',
    modifierDescription:
      'Линии попеременно охватывает холод и тени; переключение линии с «Перехватом» снимает штраф.',
    lore: 'Мрачные ледяные коридоры, где Ледяной Левиафан Омега поджидает добычу.',
    palette: {
      bgTop: '#050A14',
      bgBottom: '#0B162B',
      laneFill: 'rgba(8, 16, 32, 0.68)',
      laneActiveFill: 'rgba(56, 189, 248, 0.15)',
      laneBorder: 'rgba(129, 140, 248, 0.25)',
      gridLine: 'rgba(56, 189, 248, 0.08)',
      allyPrimary: '#38BDF8',
      allySecondary: '#E0F2FE',
      enemyPrimary: '#818CF8',
      enemyAccent: '#38BDF8',
      accentHex: '#818CF8',
      surfaceTint: 'rgba(129, 140, 248, 0.09)',
    },
    missionNames: ['Теневой проход', 'Ледяная петля', 'Скрытый удар', 'Лабиринт холода', 'Ледяной Левиафан · Омега'],
    objectives: ['survive_waves', 'collect_crystals', 'survive_waves', 'timed_elimination', 'defeat_boss'],
    roster: ['cryo_drone', 'warper', 'stealth', 'volatile'],
    bossType: 'boss_ice_leviathan',
    bossName: 'Ледяной Левиафан · Омега',
    bossIsOmega: true,
    bossIntro: 'Ледяной Левиафан · Омега сковывает сразу две линии!',
    bossPhase2: 'Омега-заморозка! Вырывайтесь из ледяного плена!',
    signatureObjects: ['overclock_beacon', 'data_capsule', 'emp_cell'],
  },
  {
    sectorId: 36,
    roman: 'XXXVI',
    name: 'Предел Энтропии',
    subtitle: 'Граница распада систем',
    modifierType: 'act2_entropy_limit',
    modifierName: 'Критическая энтропия',
    modifierDescription:
      'Враги быстрее движутся и наносят на 10% больше урона, но приносят +30% золота.',
    lore: 'Энергетическая ткань здесь истончилась до предела под натиском Омега-Повелителя Энтропии.',
    palette: {
      bgTop: '#16070B',
      bgBottom: '#2B0D16',
      laneFill: 'rgba(30, 9, 15, 0.66)',
      laneActiveFill: 'rgba(245, 158, 11, 0.15)',
      laneBorder: 'rgba(244, 63, 94, 0.28)',
      gridLine: 'rgba(245, 158, 11, 0.09)',
      allyPrimary: '#F59E0B',
      allySecondary: '#FEF3C7',
      enemyPrimary: '#F43F5E',
      enemyAccent: '#F97316',
      accentHex: '#F43F5E',
      surfaceTint: 'rgba(244, 63, 94, 0.1)',
    },
    missionNames: ['Порог распада', 'Вихрь хаоса', 'Пепел ядер', 'Точка невозврата', 'Повелитель Энтропии · Омега'],
    objectives: ['survive_waves', 'timed_elimination', 'collect_crystals', 'survive_waves', 'defeat_boss'],
    roster: ['volatile', 'siphon', 'brood_queen', 'nexus_guard'],
    bossType: 'boss_entropy_lord',
    bossName: 'Повелитель Энтропии · Омега',
    bossIsOmega: true,
    bossIntro: 'Повелитель Энтропии · Омега обрушивает шквал распада!',
    bossPhase2: 'Предельная энтропия! Прожимайте Овердрайв и навыки!',
    signatureObjects: ['cooldown_reset', 'plasma_barrel', 'gold_safe'],
  },
  {
    sectorId: 37,
    roman: 'XXXVII',
    name: 'Врата Архитектора',
    subtitle: 'Преддверие Первоистока',
    modifierType: 'act2_architect_gate',
    modifierName: 'Печать Архитектора',
    modifierDescription:
      'Каждые 12 сек. перенастраивает активные потоки, повышая мощь «Перехвата» и навыков на 30%.',
    lore: 'Монументальные врата за пределами времени, которые стережёт Тройная Сингулярность Омега.',
    palette: {
      bgTop: '#06121C',
      bgBottom: '#0C2338',
      laneFill: 'rgba(10, 26, 44, 0.65)',
      laneActiveFill: 'rgba(34, 211, 238, 0.16)',
      laneBorder: 'rgba(45, 212, 191, 0.28)',
      gridLine: 'rgba(34, 211, 238, 0.1)',
      allyPrimary: '#22D3EE',
      allySecondary: '#E0F2FE',
      enemyPrimary: '#38BDF8',
      enemyAccent: '#FACC15',
      accentHex: '#22D3EE',
      surfaceTint: 'rgba(34, 211, 238, 0.1)',
    },
    missionNames: ['Внешний пилон', 'Ключ Архитектора', 'Синхро-барьер', 'Пролом врат', 'Тройная Сингулярность · Омега'],
    objectives: ['survive_waves', 'survive_waves', 'timed_elimination', 'collect_crystals', 'defeat_boss'],
    roster: ['linker', 'reflector', 'nexus_guard', 'warper'],
    bossType: 'boss_triple_singularity',
    bossName: 'Тройная Сингулярность · Омега',
    bossIsOmega: true,
    bossIntro: 'Тройная Сингулярность · Омега запечатывает врата! Бейте по всем трём линиям!',
    bossPhase2: 'Омега-перестройка! Все три ядра синхронизированы!',
    signatureObjects: ['grav_anchor', 'overclock_beacon', 'cooldown_reset'],
  },
  {
    sectorId: 38,
    roman: 'XXXVIII',
    name: 'Исток Сингулярности',
    subtitle: 'Первоначало всего Машинного Роя',
    modifierType: 'act2_singularity_source',
    modifierName: 'Абсолют Первоистока',
    modifierDescription:
      'Ультимативное испытание Акта II: максимальный заряд Овердрайва и +35% к силе навыков против Омега-элиты.',
    lore: 'Конечная точка Акта II. Здесь решается судьба всех тридцати восьми секторов Рубежа.',
    palette: {
      bgTop: '#090612',
      bgBottom: '#190E2E',
      laneFill: 'rgba(18, 12, 34, 0.68)',
      laneActiveFill: 'rgba(250, 204, 21, 0.16)',
      laneBorder: 'rgba(250, 204, 21, 0.3)',
      gridLine: 'rgba(250, 204, 21, 0.1)',
      allyPrimary: '#FDE047',
      allySecondary: '#FFFFFF',
      enemyPrimary: '#F43F5E',
      enemyAccent: '#FACC15',
      accentHex: '#FDE047',
      surfaceTint: 'rgba(250, 204, 21, 0.12)',
    },
    missionNames: ['Первая волна', 'Стражи истока', 'Хроника распада', 'Предпоследний рубеж', 'Первоисток Роя · Омега'],
    objectives: ['survive_waves', 'collect_crystals', 'timed_elimination', 'survive_waves', 'defeat_boss'],
    roster: ['nexus_guard', 'brood_queen', 'warper', 'siphon'],
    bossType: 'boss_primal_source',
    bossName: 'Первоисток Роя · Омега',
    bossIsOmega: true,
    bossIntro: 'Финальное сражение! Первоисток Роя · Омега разворачивает полную мощь!',
    bossPhase2: 'Финальная фаза Сингулярности! Сокрушите Первоисток ради свободы всех секторов!',
    signatureObjects: ['overclock_beacon', 'cooldown_reset', 'repair_container'],
  },
];

export const ACT2_SECTORS: SectorConfig[] = ACT2_BLUEPRINTS.map((bp) => ({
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

function buildAct2Mission(
  bp: Act2SectorBlueprint,
  numberInSector: 1 | 2 | 3 | 4 | 5,
  globalIndex: number,
  missionsInSector: 4 | 5
): MissionConfig {
  const sIdx = bp.sectorId - 18; // 1..20
  const id = `${bp.sectorId}-${numberInSector}`;
  const isBoss = numberInSector === missionsInSector;
  const name = isBoss ? bp.missionNames[4] : bp.missionNames[numberInSector - 1];
  const objectiveType = isBoss ? 'defeat_boss' : bp.objectives[numberInSector - 1];
  const waveCount = isBoss ? 3 : numberInSector >= 3 ? 5 : 4;

  const [uA, uB, uC, uD] = bp.roster;
  const waves: WaveConfig[] = [];

  for (let w = 0; w < waveCount; w++) {
    const isFinalWave = w === waveCount - 1;
    const spawns: WaveSpawnEntry[] = [];

    if (isBoss && isFinalWave) {
      spawns.push({
        type: bp.bossType,
        count: 1,
        interval: 1,
        delay: 1.6,
        lanes: [1],
      });
      spawns.push({
        type: uA,
        count: 2,
        interval: 5.8,
        delay: 5.5,
      });
      spawns.push({
        type: uB,
        count: 2,
        interval: 6.8,
        delay: 10.0,
        elite: sIdx >= 8,
      });
    } else if (isBoss) {
      // Strictly 2 short warm-up waves (~28-34 enemies total combined)
      spawns.push({
        type: uA,
        count: 7 + w + Math.min(2, Math.floor(sIdx / 8)),
        interval: Math.max(0.68, Number((1.18 - sIdx * 0.015).toFixed(2))),
        delay: 0.5,
        elite: false,
      });
      spawns.push({
        type: uB,
        count: 4 + w + Math.min(1, Math.floor(sIdx / 12)),
        interval: Math.max(0.95, Number((1.72 - sIdx * 0.02).toFixed(2))),
        delay: 2.0,
        lanes: w % 2 === 0 ? [0, 2] : [1, 0, 2],
        elite: w === 1 && sIdx >= 6,
      });
      if (w === 1) {
        spawns.push({
          type: uC,
          count: 2,
          interval: 2.6,
          delay: 3.8,
          elite: sIdx >= 10,
        });
      }
    } else {
      // Regular mission wave: +45-50% enemies paced across staggered echelons (~17-26 units/wave)
      const speedFactor = objectiveType === 'timed_elimination' ? 0.88 : 1;
      spawns.push({
        type: uA,
        count: 8 + w + Math.min(5, Math.floor(sIdx / 4)),
        interval: Math.max(0.72, Number(((1.35 - sIdx * 0.015) * speedFactor).toFixed(2))),
        delay: 0.5,
        elite: w >= 2 && sIdx >= 5,
      });
      spawns.push({
        type: uB,
        count: 5 + Math.min(4, w + Math.floor(sIdx / 5)),
        interval: Math.max(0.95, Number(((1.8 - sIdx * 0.02) * speedFactor).toFixed(2))),
        delay: 2.8,
        lanes: w % 2 === 0 ? [0, 2] : [1, 0, 2],
        elite: isFinalWave && sIdx >= 4,
      });
      spawns.push({
        type: w % 2 === 1 ? uC : uD,
        count: isFinalWave ? 3 + Math.floor(sIdx / 6) : 2 + Math.floor((w + sIdx / 6) / 2),
        interval: Number((2.25 * speedFactor).toFixed(2)),
        delay: 5.6,
        elite: isFinalWave && sIdx >= 8,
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
            ? `Босс сектора ${bp.roman}: ${bp.bossName}. Используйте «Перехват» и навыки!`
            : `Сектор ${bp.roman} («${bp.name}»): фиксирую новые угрозы Внешнего Рубежа.`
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
    targetCount = 28 + Math.floor(sIdx * 0.8);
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
    bossIsOmega: isBoss ? bp.bossIsOmega : undefined,
    crystalRewardFirst: 42 + sIdx * 3 + (isBoss ? 28 : 0),
    crystalRewardReplay: 18 + Math.floor(sIdx * 1.4) + (isBoss ? 10 : 0),
    alloyReward: 32 + sIdx * 3 + (isBoss ? 25 : 0),
    techDataReward: 18 + sIdx * 2 + (isBoss ? 16 : 0),
    briefing:
      isBoss
        ? `Решающий штурм сектора ${bp.roman}. Одолейте ${bp.bossName} и закрепите контроль над Внешним Рубежом.`
        : `Вылазка во Внешний Рубеж (Сектор ${bp.roman}, «${name}»). Своевременно меняйте линии ради усиленного «Перехвата».`,
    bossIntroLine: isBoss ? bp.bossIntro : undefined,
    bossPhaseTwoLine: isBoss ? bp.bossPhase2 : undefined,
    waves,
  };
}

// Sectors 19..30 (Acts II–III) have 4 missions each; sectors 31..38 (Act IV) have 5 missions each.
export const ACT2_MISSIONS: MissionConfig[] = (() => {
  const list: MissionConfig[] = [];
  let idx = 72; // Follows Sectors I–XVIII (18 × 4 = 72 missions: indices 0..71)
  for (const bp of ACT2_BLUEPRINTS) {
    const missionsInSector: 4 | 5 = bp.sectorId <= 30 ? 4 : 5;
    const nums =
      missionsInSector === 4
        ? ([1, 2, 3, 4] as const)
        : ([1, 2, 3, 4, 5] as const);
    for (const num of nums) {
      list.push(buildAct2Mission(bp, num, idx, missionsInSector));
      idx += 1;
    }
  }
  return list;
})();
