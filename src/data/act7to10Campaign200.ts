import {
  EnemyArchiveEntry,
  EnemyType,
  LocationModifierType,
  MissionConfig,
  MissionObjectiveType,
  SectorConfig,
  SectorId,
  WaveConfig,
  WaveSpawnEntry,
  WeaponDef,
} from '../types/game';
import { getMiniBossForSector } from './miniBosses';

/**
 * ЭНДГЕЙМ-РАСШИРЕНИЕ: АКТЫ 7–10 (Секторы 61–100)
 * - 4 новых Акта, 40 секторов, 200 миссий (все на 4 линиях)
 * - 40 уникальных 3-фазных Боссов
 * - 8 новых видов обычных кораблей-врагов
 * - 10 новых трофейных пушек (2–3 за каждый Акт)
 */

export const ACT7TO10_REGULAR_ENEMIES: readonly EnemyType[] = [
  'grav_drifter',
  'corrosive_bomber',
  'chrono_stalker',
  'aegis_frigate',
  'prism_interceptor',
  'siege_breacher',
  'ew_saboteur',
  'reactor_kamikaze',
] as const;

export const ACT7TO10_ENEMY_ARCHIVE: EnemyArchiveEntry[] = [
  // ==================== 8 НОВЫХ ОБЫЧНЫХ КОРАБЛЕЙ (АКТЫ 7–10) ====================
  {
    type: 'grav_drifter',
    name: 'Грави-Дрифтер',
    role: 'Маневренный дисковый перехватчик',
    threatLevel: 'Критическая',
    description:
      'Плоский дисковый перехватчик с боковыми грави-соплами. После первого попадания плавно смещается на соседнюю линию.',
    tactic: 'Мгновенно переключайтесь на новую линию или бейте оружием со сплешем и стягиванием.',
    accentColor: '#38BDF8',
  },
  {
    type: 'corrosive_bomber',
    name: 'Коррозийный Бомбардир',
    role: 'Тяжёлый кислотный бомбардировщик',
    threatLevel: 'Критическая',
    description:
      'Двухкорпусный бомбардировщик с зелёными реагентными баками. Выпускает кислотные заряды, ослабляющие броню Бастиона.',
    tactic: 'Сбивайте до первого залпа или очищайте дебафф кнопкой «Барьер».',
    accentColor: '#4ADE80',
  },
  {
    type: 'chrono_stalker',
    name: 'Хроно-Сталкер',
    role: 'Фазовый стелс-штурмовик',
    threatLevel: 'Критическая',
    description:
      'Узкий платиновый стелс-корабль. Раз в 4 секунды совершает короткий темпоральный рывок вперёд с визуальным размытием.',
    tactic: 'Замедляйте «Хроно-Винтовкой» или «Стазис-штормом» до рывка.',
    accentColor: '#E2E8F0',
  },
  {
    type: 'aegis_frigate',
    name: 'Эгида-Фрегат',
    role: 'Корабль энергетической поддержки',
    threatLevel: 'Критическая',
    description:
      'Корабль поддержки с парящей спутниковой тарелкой. Проецирует защитный купол на ближайшего впереди идущего союзника.',
    tactic: 'Уничтожайте фрегат первым с помощью пробивного оружия или орбитального удара.',
    accentColor: '#22D3EE',
  },
  {
    type: 'prism_interceptor',
    name: 'Призматический Перехватчик',
    role: 'Кристаллический лазерный истребитель',
    threatLevel: 'Критическая',
    description:
      'Остроугольный кристаллический перехватчик. Заряжает и выпускает тонкий преломляющийся лазерный луч по текущей линии.',
    tactic: 'Сбивайте до окончания зарядки луча или уходите на соседнюю линию.',
    accentColor: '#F472B6',
  },
  {
    type: 'siege_breacher',
    name: 'Осадный Пробойник',
    role: 'Тяжёлый бронированный таран',
    threatLevel: 'Запредельная',
    description:
      'Массивный бронированный клин с плазменным буром в носу. Медленно идёт вперёд, но наносит повышенный урон по щитам.',
    tactic: 'Используйте коррозию, бронебой или «Резонансный Карабин».',
    accentColor: '#FB923C',
  },
  {
    type: 'ew_saboteur',
    name: 'Дрон-Диверсант',
    role: 'Корвет радиоэлектронной борьбы',
    threatLevel: 'Критическая',
    description:
      'Юркий мини-корвет с антеннами РЭБ. Добравшись до середины поля, пускает импульс, замедляющий заряд Овердрайва.',
    tactic: 'Приоритизируйте в верхней половине арены до запуска импульса помех.',
    accentColor: '#FACC15',
  },
  {
    type: 'reactor_kamikaze',
    name: 'Реакторный Камикадзе',
    role: 'Нестабильный корабль-торпеда',
    threatLevel: 'Запредельная',
    description:
      'Модернизированный корабль-торпеда с фиолетовым нестабильным ядром. При уничтожении оставляет опасную плазменную лужу на 2 секунды.',
    tactic: 'Сбивайте как можно дальше от Бастиона, чтобы взрыв не задел периметр.',
    accentColor: '#C084FC',
  },
];

// ==================== 10 НОВЫХ ТРОФЕЙНЫХ ПУШЕК (АКТЫ 7–10) ====================
export const ACT7TO10_WEAPONS: WeaponDef[] = [
  // Акт 7 (2 пушки)
  {
    id: 'grav_impulsor',
    name: 'Грави-Импульсар',
    tagline: 'Грави-стягивание и сплеш',
    description:
      'Мощные гравитационные снаряды стягивают врагов на линии в плотную группу и наносят 52% сплеш-урона.',
    isExotic: true,
    unlockSource: 'boss',
    unlockBossId: 'boss_tidal_dreadnought',
    unlockBossName: 'Приливный Дредноут',
    unlockSectorId: 65,
    unlockMissionId: '65-5',
    unlockLabel: 'Босс: Приливный Дредноут (Акт 7 · Сектор 65)',
    damageMult: 2.15,
    fireRateMult: 1.02,
    armorPierce: 0.36,
    pierceCount: 2,
    splashRadius: 68,
    splashMult: 0.52,
    chainEveryNShots: 0,
    rampPerHit: 0,
    rampMaxBonus: 0,
    singularityPull: true,
    projectileColor: '#38BDF8',
  },
  {
    id: 'resonance_carbine',
    name: 'Резонансный Карабин',
    tagline: 'Звуковая волна по щитам',
    description:
      'Каждый 4-й выстрел выпускает пробивную звуковую волну (3 цели) с повышенным уроном и пробитием щитов.',
    isExotic: true,
    unlockSource: 'boss',
    unlockBossId: 'boss_horizon_sovereign',
    unlockBossName: 'Владыка Горизонта',
    unlockSectorId: 70,
    unlockMissionId: '70-5',
    unlockLabel: 'Босс: Владыка Горизонта (Акт 7 · Сектор 70)',
    damageMult: 2.09,
    fireRateMult: 1.14,
    armorPierce: 0.52,
    pierceCount: 3,
    splashRadius: 0,
    splashMult: 0,
    chainEveryNShots: 4,
    chainTargetsCount: 2,
    chainArcDamageMult: 0.62,
    rampPerHit: 0,
    rampMaxBonus: 0,
    novaEveryNShots: 4,
    projectileColor: '#22D3EE',
  },

  // Акт 8 (3 пушки)
  {
    id: 'acid_sprayer',
    name: 'Кислотный Распылитель',
    tagline: 'Стакающаяся коррозия',
    description:
      'Накладывает едкую коррозию (-броня и периодический урон) и оставляет кислотную лужу на линии.',
    isExotic: true,
    unlockSource: 'boss',
    unlockBossId: 'boss_acid_behemoth',
    unlockBossName: 'Кислотный Бегемот',
    unlockSectorId: 72,
    unlockMissionId: '72-5',
    unlockLabel: 'Босс: Кислотный Бегемот (Акт 8 · Сектор 72)',
    damageMult: 1.61,
    fireRateMult: 1.24,
    armorPierce: 0.45,
    pierceCount: 1,
    splashRadius: 56,
    splashMult: 0.36,
    chainEveryNShots: 0,
    rampPerHit: 0,
    rampMaxBonus: 0,
    acidPoolDuration: 3.2,
    vulnerabilizeOnHit: 0.16,
    projectileColor: '#4ADE80',
  },
  {
    id: 'plasma_trident',
    name: 'Плазменный Тридент',
    tagline: 'Тройной сходящийся залп',
    description:
      'Выпускает 3 сходящихся плазменных болта с высоким шансом и силой критического удара.',
    isExotic: true,
    unlockSource: 'boss',
    unlockBossId: 'boss_smelter_queen',
    unlockBossName: 'Королева Плавильни',
    unlockSectorId: 76,
    unlockMissionId: '76-5',
    unlockLabel: 'Босс: Королева Плавильни (Акт 8 · Сектор 76)',
    damageMult: 0.88,
    fireRateMult: 1.14,
    homingSalvoCount: 3,
    baseCritBonus: 0.16,
    critDamageMult: 2.35,
    armorPierce: 0.35,
    pierceCount: 1,
    splashRadius: 0,
    splashMult: 0,
    chainEveryNShots: 0,
    rampPerHit: 0,
    rampMaxBonus: 0,
    projectileColor: '#F97316',
  },
  {
    id: 'inferno_rail',
    name: 'Инферно-Рельса',
    tagline: 'Пробивной огненный луч',
    description:
      'Прошивает до 4 врагов на линии огненным лучом, оставляя горящий след на 2 сек.',
    isExotic: true,
    unlockSource: 'boss',
    unlockBossId: 'boss_swarm_foundry',
    unlockBossName: 'Великая Кузница Роя',
    unlockSectorId: 80,
    unlockMissionId: '80-5',
    unlockLabel: 'Босс: Великая Кузница Роя (Акт 8 · Сектор 80)',
    damageMult: 2.70,
    fireRateMult: 0.82,
    armorPierce: 0.62,
    pierceCount: 4,
    splashRadius: 44,
    splashMult: 0.34,
    chainEveryNShots: 0,
    rampPerHit: 0,
    rampMaxBonus: 0,
    burnPoolDuration: 2.0,
    projectileColor: '#FB7185',
  },

  // Акт 9 (2 пушки)
  {
    id: 'chrono_rifle',
    name: 'Хроно-Винтовка',
    tagline: 'Замедление и откат навыков',
    description:
      'Выстрелы замедляют врагов, а критические попадания и убийства ускоряют откат активных навыков Героя.',
    isExotic: true,
    unlockSource: 'boss',
    unlockBossId: 'boss_dilation_titan',
    unlockBossName: 'Титан Замедления',
    unlockSectorId: 85,
    unlockMissionId: '85-5',
    unlockLabel: 'Босс: Титан Замедления (Акт 9 · Сектор 85)',
    damageMult: 2.02,
    fireRateMult: 1.18,
    baseCritBonus: 0.14,
    critDamageMult: 2.25,
    armorPierce: 0.42,
    pierceCount: 2,
    splashRadius: 0,
    splashMult: 0,
    chainEveryNShots: 0,
    rampPerHit: 0,
    rampMaxBonus: 0,
    cryoSlowDuration: 2.2,
    cryoBonusVsSlowed: 0.16,
    cooldownRefundOnKill: 0.3,
    projectileColor: '#C084FC',
  },
  {
    id: 'phase_shotgun',
    name: 'Фазовый Дробовик',
    tagline: 'Анти-фаза и пробой щитов',
    description:
      'Игнорирует фазовые щиты и броню (85% бронебой), нанося сокрушительный урон по защищённым целям.',
    isExotic: true,
    unlockSource: 'boss',
    unlockBossId: 'boss_singularity_prime',
    unlockBossName: 'Сингулярность Прайм',
    unlockSectorId: 90,
    unlockMissionId: '90-5',
    unlockLabel: 'Босс: Сингулярность Прайм (Акт 9 · Сектор 90)',
    damageMult: 2.30,
    fireRateMult: 1.02,
    baseCritBonus: 0.12,
    armorPierce: 0.85,
    pierceCount: 2,
    splashRadius: 62,
    splashMult: 0.46,
    chainEveryNShots: 0,
    rampPerHit: 0,
    rampMaxBonus: 0,
    vulnerabilizeOnHit: 0.14,
    projectileColor: '#E879F9',
  },

  // Акт 10 (3 пушки)
  {
    id: 'void_annihilator',
    name: 'Аннигилятор Пустоты',
    tagline: 'Двойная детонация тьмы',
    description:
      'Стреляет сферами тёмной материи с повторным сплеш-взрывом и высоким уроном по группам.',
    isExotic: true,
    unlockSource: 'boss',
    unlockBossId: 'boss_starfall_sovereign',
    unlockBossName: 'Владыка Звездопада',
    unlockSectorId: 93,
    unlockMissionId: '93-5',
    unlockLabel: 'Босс: Владыка Звездопада (Акт 10 · Сектор 93)',
    damageMult: 2.68,
    fireRateMult: 1.04,
    armorPierce: 0.55,
    pierceCount: 2,
    splashRadius: 74,
    splashMult: 0.58,
    chainEveryNShots: 0,
    rampPerHit: 0,
    rampMaxBonus: 0,
    novaEveryNShots: 4,
    projectileColor: '#A855F7',
  },
  {
    id: 'omega_star_gatling',
    name: 'Звёздный Гатлинг «Омега»',
    tagline: '6-ствольный разгон и пробитие',
    description:
      'Раскручивающийся 6-ствольный пулемёт с нарастающим темпом огня до +65% и пробитием целей.',
    isExotic: true,
    unlockSource: 'boss',
    unlockBossId: 'boss_omega_citadel',
    unlockBossName: 'Цитадель Омега',
    unlockSectorId: 96,
    unlockMissionId: '96-5',
    unlockLabel: 'Босс: Цитадель Омега (Акт 10 · Сектор 96)',
    damageMult: 1.20,
    fireRateMult: 2.2,
    armorPierce: 0.48,
    pierceCount: 2,
    splashRadius: 0,
    splashMult: 0,
    chainEveryNShots: 0,
    rampPerHit: 0,
    rampMaxBonus: 0,
    gatlingRampPerShot: 0.055,
    gatlingMaxBonus: 0.65,
    projectileColor: '#FBBF24',
  },
  {
    id: 'eternity_blade',
    name: 'Рассекатель Апекса',
    tagline: 'Финальный трофей 100-го Босса',
    description:
      'Выпускает широкие энерго-дуги, прошивающие всю линию (4 цели) и запускающие цепной импульс на соседнюю дорожку.',
    isExotic: true,
    unlockSource: 'boss',
    unlockBossId: 'boss_eternity_apex',
    unlockBossName: 'Апекс Вечности',
    unlockSectorId: 100,
    unlockMissionId: '100-5',
    unlockLabel: 'Босс: Апекс Вечности (Акт 10 · Сектор 100)',
    damageMult: 1.83,
    fireRateMult: 1.15,
    baseCritBonus: 0.16,
    critDamageMult: 2.4,
    armorPierce: 0.72,
    pierceCount: 4,
    splashRadius: 58,
    splashMult: 0.44,
    chainEveryNShots: 2,
    chainTargetsCount: 2,
    chainArcDamageMult: 0.68,
    rampPerHit: 0,
    rampMaxBonus: 0,
    executeThreshold: 0.12,
    projectileColor: '#FDE047',
  },
];

// ==================== 40 НОВЫХ СЕКТОРОВ И БОССОВ (АКТЫ 7–10, 61–100) ====================
interface EndgameSectorBlueprint {
  sectorId: SectorId;
  act: 7 | 8 | 9 | 10;
  name: string;
  subtitle: string;
  bossType: EnemyType;
  bossName: string;
  modifierType: LocationModifierType;
  modifierName: string;
  modifierDescription: string;
  accentHex: string;
  bgTop: string;
  bgBottom: string;
}

const ENDGAME_BLUEPRINTS: EndgameSectorBlueprint[] = [
  // Акт 7: Осколки Горизонта (61–70)
  { sectorId: 61, act: 7, name: 'Дрейф Обломков', subtitle: 'Акт 7 · Сектор 61', bossType: 'boss_grav_horizon', bossName: 'Грави-Горизонт', modifierType: 'act4_abyss_rift', modifierName: 'Грави-аномалия', modifierDescription: 'Нестабильная гравитация смещает уязвимую линию каждые 8 сек.', accentHex: '#38BDF8', bgTop: '#061322', bgBottom: '#0B1D33' },
  { sectorId: 62, act: 7, name: 'Пояс Станций', subtitle: 'Акт 7 · Сектор 62', bossType: 'boss_debris_matriarch', bossName: 'Матриарх Обломков', modifierType: 'act4_astral_storm', modifierName: 'Шторм осколков', modifierDescription: 'Циклический разгон темпа огня (+35%) и рикошет снарядов.', accentHex: '#22D3EE', bgTop: '#071724', bgBottom: '#0D2436' },
  { sectorId: 63, act: 7, name: 'Расколотый Шлюз', subtitle: 'Акт 7 · Сектор 63', bossType: 'boss_orbital_shatter', bossName: 'Орбитальный Раскол', modifierType: 'act4_collapse_field', modifierName: 'Поле разлома', modifierDescription: 'Усиление навыков (+45%) и замедление врагов во время импульса.', accentHex: '#0EA5E9', bgTop: '#081224', bgBottom: '#101F3A' },
  { sectorId: 64, act: 7, name: 'Векторный Узел', subtitle: 'Акт 7 · Сектор 64', bossType: 'boss_vector_colossus', bossName: 'Векторный Колосс', modifierType: 'act4_prism_horizon', modifierName: 'Векторная призма', modifierDescription: 'Крит +35% и пробитие +1 при резонансе узла.', accentHex: '#38BDF8', bgTop: '#061529', bgBottom: '#0C223D' },
  { sectorId: 65, act: 7, name: 'Приливная Дуга', subtitle: 'Акт 7 · Сектор 65', bossType: 'boss_tidal_dreadnought', bossName: 'Приливный Дредноут', modifierType: 'act4_pulsar_ring', modifierName: 'Грави-прилив', modifierDescription: 'Ускоренный откат навыков (×1.65) и темп +25% в волнах прилива.', accentHex: '#06B6D4', bgTop: '#051824', bgBottom: '#0A2838' },
  { sectorId: 66, act: 7, name: 'Бастион Осколков', subtitle: 'Акт 7 · Сектор 66', bossType: 'boss_rift_bastion', bossName: 'Бастион Разлома', modifierType: 'act4_dark_forge', modifierName: 'Усиленный контур', modifierDescription: 'Плотная броня врагов, ускоренный заряд Овердрайва (+45%).', accentHex: '#60A5FA', bgTop: '#091126', bgBottom: '#121E3D' },
  { sectorId: 67, act: 7, name: 'Точка Апогея', subtitle: 'Акт 7 · Сектор 67', bossType: 'boss_apogee_warden', bossName: 'Страж Апогея', modifierType: 'act4_eternity_edge', modifierName: 'Линия апогея', modifierDescription: 'Выделенная линия усиливает критический урон Героя.', accentHex: '#38BDF8', bgTop: '#061326', bgBottom: '#0E203C' },
  { sectorId: 68, act: 7, name: 'Пульсарный Док', subtitle: 'Акт 7 · Сектор 68', bossType: 'boss_pulsar_cruiser', bossName: 'Пульсарный Крейсер', modifierType: 'act4_pulsar_ring', modifierName: 'Пульсарный резонанс', modifierDescription: 'Импульсы дока ускоряют перезарядку навыков Героя.', accentHex: '#22D3EE', bgTop: '#071829', bgBottom: '#0F2740' },
  { sectorId: 69, act: 7, name: 'Зона Невесомости', subtitle: 'Акт 7 · Сектор 69', bossType: 'boss_zero_g_archon', bossName: 'Архонт Невесомости', modifierType: 'act4_abyss_rift', modifierName: 'Нулевая гравитация', modifierDescription: 'Аномальные потоки ускоряют манёвры и смену приоритетных линий.', accentHex: '#7DD3FC', bgTop: '#081529', bgBottom: '#112540' },
  { sectorId: 70, act: 7, name: 'Трон Горизонта', subtitle: 'Акт 7 · Сектор 70', bossType: 'boss_horizon_sovereign', bossName: 'Владыка Горизонта', modifierType: 'act4_eternal_nexus', modifierName: 'Пик Горизонта', modifierDescription: 'Финал Акта 7: усиленный урон, темп и ускоренный откат навыков.', accentHex: '#38BDF8', bgTop: '#041226', bgBottom: '#0D2645' },

  // Акт 8: Кузница Роя (71–80)
  { sectorId: 71, act: 8, name: 'Внешние Верфи', subtitle: 'Акт 8 · Сектор 71', bossType: 'boss_forge_warden', bossName: 'Страж Верфей', modifierType: 'act4_dark_forge', modifierName: 'Броня верфей', modifierDescription: 'Усиленная броня врагов и +45% заряда Овердрайва.', accentHex: '#F97316', bgTop: '#1C0D08', bgBottom: '#2B140C' },
  { sectorId: 72, act: 8, name: 'Кислотные Доки', subtitle: 'Акт 8 · Сектор 72', bossType: 'boss_acid_behemoth', bossName: 'Кислотный Бегемот', modifierType: 'act4_crimson_nebula', modifierName: 'Кислотный пар', modifierDescription: 'Урон +32% и повышенная добыча боевого золота (+35%).', accentHex: '#4ADE80', bgTop: '#091B10', bgBottom: '#112B1B' },
  { sectorId: 73, act: 8, name: 'Шлаковый Канал', subtitle: 'Акт 8 · Сектор 73', bossType: 'boss_slag_carrier', bossName: 'Шлаковый Авианосец', modifierType: 'act4_supernova_throne', modifierName: 'Выброс шлака', modifierDescription: 'Периодические тепловые вспышки обжигают врагов на поле.', accentHex: '#FB923C', bgTop: '#1D1008', bgBottom: '#2E1A0D' },
  { sectorId: 74, act: 8, name: 'Доменный Контур', subtitle: 'Акт 8 · Сектор 74', bossType: 'boss_furnace_hydra', bossName: 'Доменная Гидра', modifierType: 'act4_dark_forge', modifierName: 'Переплавка', modifierDescription: 'Тяжёлые бронированные волны с высоким зарядом Овердрайва.', accentHex: '#F97316', bgTop: '#200D09', bgBottom: '#33150E' },
  { sectorId: 75, act: 8, name: 'Наковальня Роя', subtitle: 'Акт 8 · Сектор 75', bossType: 'boss_anvil_juggernaut', bossName: 'Титан Наковальни', modifierType: 'act4_astral_monolith', modifierName: 'Молот Кузни', modifierDescription: 'Усиление активных навыков (+45%) и критических ударов.', accentHex: '#F59E0B', bgTop: '#1C1206', bgBottom: '#2E1D0A' },
  { sectorId: 76, act: 8, name: 'Плавильный Цех', subtitle: 'Акт 8 · Сектор 76', bossType: 'boss_smelter_queen', bossName: 'Королева Плавильни', modifierType: 'act4_supernova_throne', modifierName: 'Раскалённый цех', modifierDescription: 'Огненные выбросы усиливают пробой и сжигают эскорт.', accentHex: '#FB7185', bgTop: '#210A10', bgBottom: '#36101B' },
  { sectorId: 77, act: 8, name: 'Литейный Мост', subtitle: 'Акт 8 · Сектор 77', bossType: 'boss_molten_seraph', bossName: 'Расплавленный Серафим', modifierType: 'act4_crimson_nebula', modifierName: 'Жар литейной', modifierDescription: 'Урон Героя +32%, усиленный натиск штурмовиков Роя.', accentHex: '#F97316', bgTop: '#1E0E07', bgBottom: '#31170C' },
  { sectorId: 78, act: 8, name: 'Стальной Хребет', subtitle: 'Акт 8 · Сектор 78', bossType: 'boss_iron_leviathan', bossName: 'Стальной Левиафан', modifierType: 'act4_dark_forge', modifierName: 'Титановая обшивка', modifierDescription: 'Прочная броня элитных целей и быстрый набор Овердрайва.', accentHex: '#FBBF24', bgTop: '#191309', bgBottom: '#29200F' },
  { sectorId: 79, act: 8, name: 'Реактор Коррозии', subtitle: 'Акт 8 · Сектор 79', bossType: 'boss_corrosive_overlord', bossName: 'Повелитель Коррозии', modifierType: 'act4_collapse_field', modifierName: 'Кислотный шторм', modifierDescription: 'Импульсы реактора усиливают навыки (+45%) и ослабляют врагов.', accentHex: '#22C55E', bgTop: '#081B12', bgBottom: '#102C1E' },
  { sectorId: 80, act: 8, name: 'Сердце Кузницы', subtitle: 'Акт 8 · Сектор 80', bossType: 'boss_swarm_foundry', bossName: 'Великая Кузница Роя', modifierType: 'act4_rift_heart', modifierName: 'Ядро Кузницы', modifierDescription: 'Финал Акта 8: максимальный темп, урон и ускорение навыков.', accentHex: '#F97316', bgTop: '#240B06', bgBottom: '#3B140C' },

  // Акт 9: Хроно-Сингулярность (81–90)
  { sectorId: 81, act: 9, name: 'Порог Времени', subtitle: 'Акт 9 · Сектор 81', bossType: 'boss_chrono_sentinel', bossName: 'Хроно-Страж', modifierType: 'act4_pulsar_ring', modifierName: 'Темпоральный пульс', modifierDescription: 'Циклический разгон перезарядки навыков (×1.65) и темпа (+25%).', accentHex: '#C084FC', bgTop: '#130A24', bgBottom: '#20113B' },
  { sectorId: 82, act: 9, name: 'Петля Парадокса', subtitle: 'Акт 9 · Сектор 82', bossType: 'boss_paradox_weaver', bossName: 'Ткач Парадоксов', modifierType: 'act4_prism_horizon', modifierName: 'Отражение времени', modifierDescription: 'Резонанс даёт +35% крита и +1 пробитие снарядам.', accentHex: '#A855F7', bgTop: '#140B26', bgBottom: '#221340' },
  { sectorId: 83, act: 9, name: 'Кладбище Эпох', subtitle: 'Акт 9 · Сектор 83', bossType: 'boss_epoch_reaper', bossName: 'Жнец Эпох', modifierType: 'act4_collapse_field', modifierName: 'Сжатие секунд', modifierDescription: 'Временные поля замедляют Рой и усиливают навыки на +45%.', accentHex: '#D8B4FE', bgTop: '#110D24', bgBottom: '#1C163B' },
  { sectorId: 84, act: 9, name: 'Тахионный Поток', subtitle: 'Акт 9 · Сектор 84', bossType: 'boss_tachyon_monarch', bossName: 'Тахионный Монарх', modifierType: 'act4_astral_storm', modifierName: 'Тахионный шторм', modifierDescription: 'Темп стрельбы +35% и рикошет в активную фазу.', accentHex: '#E879F9', bgTop: '#1A0A24', bgBottom: '#2C123D' },
  { sectorId: 85, act: 9, name: 'Зона Замедления', subtitle: 'Акт 9 · Сектор 85', bossType: 'boss_dilation_titan', bossName: 'Титан Замедления', modifierType: 'act4_eternity_edge', modifierName: 'Разлом времени', modifierDescription: 'Смещающаяся линия ускоряет темп и крит Героя.', accentHex: '#818CF8', bgTop: '#0C0F29', bgBottom: '#161B42' },
  { sectorId: 86, act: 9, name: 'Зеркало Эха', subtitle: 'Акт 9 · Сектор 86', bossType: 'boss_echo_empress', bossName: 'Императрица Эха', modifierType: 'act4_prism_horizon', modifierName: 'Хроно-эхо', modifierDescription: 'Бонусное пробитие и крит при активации временного эха.', accentHex: '#C084FC', bgTop: '#150B29', bgBottom: '#241445' },
  { sectorId: 87, act: 9, name: 'Темпоральный Узел', subtitle: 'Акт 9 · Сектор 87', bossType: 'boss_temporal_hydra', bossName: 'Темпоральная Гидра', modifierType: 'act4_pulsar_ring', modifierName: 'Синхронизация', modifierDescription: 'Ускорение перезарядки навыков ×1.65 во время фаз.', accentHex: '#A855F7', bgTop: '#120A26', bgBottom: '#1F1140' },
  { sectorId: 88, act: 9, name: 'Песочные Врата', subtitle: 'Акт 9 · Сектор 88', bossType: 'boss_hourglass_colossus', bossName: 'Колосс Песков Времени', modifierType: 'act4_astral_monolith', modifierName: 'Остановка мига', modifierDescription: 'Усиление навыков (+45%) и критических попаданий.', accentHex: '#F472B6', bgTop: '#1D0A1E', bgBottom: '#301233' },
  { sectorId: 89, act: 9, name: 'Предел Энтропии', subtitle: 'Акт 9 · Сектор 89', bossType: 'boss_entropy_chronos', bossName: 'Хронос Энтропии', modifierType: 'act4_eternal_nexus', modifierName: 'Вихрь энтропии', modifierDescription: 'Повышенный урон, темп и ускоренный откат всех систем.', accentHex: '#C084FC', bgTop: '#160929', bgBottom: '#271147' },
  { sectorId: 90, act: 9, name: 'Ядро Сингулярности', subtitle: 'Акт 9 · Сектор 90', bossType: 'boss_singularity_prime', bossName: 'Сингулярность Прайм', modifierType: 'act4_rift_heart', modifierName: 'Абсолют времени', modifierDescription: 'Финал Акта 9: экстремальный темп, урон и ускорение КД.', accentHex: '#E879F9', bgTop: '#1C082B', bgBottom: '#320F4A' },

  // Акт 10: Предел Вечности (91–100)
  { sectorId: 91, act: 10, name: 'Авангард Вечности', subtitle: 'Акт 10 · Сектор 91', bossType: 'boss_eternal_vanguard', bossName: 'Авангард Вечности', modifierType: 'act4_eternal_nexus', modifierName: 'Порог Вечности', modifierDescription: 'Урон +25%, темп +35%, перезарядка навыков ×1.5.', accentHex: '#FDE047', bgTop: '#171206', bgBottom: '#29200B' },
  { sectorId: 92, act: 10, name: 'Край Пустоты', subtitle: 'Акт 10 · Сектор 92', bossType: 'boss_void_harbinger', bossName: 'Вестник Пустоты', modifierType: 'act4_astral_storm', modifierName: 'Буря Вечности', modifierDescription: 'Темп +35% и дополнительный рикошет снарядов.', accentHex: '#FBBF24', bgTop: '#151009', bgBottom: '#261D10' },
  { sectorId: 93, act: 10, name: 'Долина Звездопада', subtitle: 'Акт 10 · Сектор 93', bossType: 'boss_starfall_sovereign', bossName: 'Владыка Звездопада', modifierType: 'act4_supernova_throne', modifierName: 'Звездопад', modifierDescription: 'Вспышки звёздного огня поджигают врагов по всей арене.', accentHex: '#F59E0B', bgTop: '#1A1107', bgBottom: '#2E1E0C' },
  { sectorId: 94, act: 10, name: 'Зал Арбитра', subtitle: 'Акт 10 · Сектор 94', bossType: 'boss_astral_arbiter', bossName: 'Астральный Арбитр', modifierType: 'act4_prism_horizon', modifierName: 'Суд Призмы', modifierDescription: 'Крит +35% и пробитие +1 в фазах резонанса.', accentHex: '#38BDF8', bgTop: '#071426', bgBottom: '#0F2442' },
  { sectorId: 95, act: 10, name: 'Корона Туманности', subtitle: 'Акт 10 · Сектор 95', bossType: 'boss_nebula_emperor', bossName: 'Император Туманности', modifierType: 'act4_crimson_nebula', modifierName: 'Имперская туманность', modifierDescription: 'Урон +32% и повышенный приток боевого золота.', accentHex: '#FB7185', bgTop: '#210912', bgBottom: '#381020' },
  { sectorId: 96, act: 10, name: 'Цитадель Омега', subtitle: 'Акт 10 · Сектор 96', bossType: 'boss_omega_citadel', bossName: 'Цитадель Омега', modifierType: 'act4_dark_forge', modifierName: 'Омега-броня', modifierDescription: 'Сверхпрочные флагманы и ускорение Овердрайва +45%.', accentHex: '#F97316', bgTop: '#1F0E08', bgBottom: '#36190E' },
  { sectorId: 97, act: 10, name: 'Крылья Затмения', subtitle: 'Акт 10 · Сектор 97', bossType: 'boss_eclipse_seraphim', bossName: 'Серафим Затмения', modifierType: 'act4_pulsar_ring', modifierName: 'Корона Затмения', modifierDescription: 'Ускорение перезарядки навыков ×1.65 и темпа +25%.', accentHex: '#E879F9', bgTop: '#1A0A26', bgBottom: '#2E1142' },
  { sectorId: 98, act: 10, name: 'Чертёж Мироздания', subtitle: 'Акт 10 · Сектор 98', bossType: 'boss_cosmic_architect', bossName: 'Космический Архитектор', modifierType: 'act4_astral_monolith', modifierName: 'Резонанс Архитектора', modifierDescription: 'Навыки +45% и крит +25% во время импульса.', accentHex: '#22D3EE', bgTop: '#061726', bgBottom: '#0D2942' },
  { sectorId: 99, act: 10, name: 'Преддверие Апекса', subtitle: 'Акт 10 · Сектор 99', bossType: 'boss_primal_absolute', bossName: 'Первородный Абсолют', modifierType: 'act4_eternal_nexus', modifierName: 'Энергия Абсолюта', modifierDescription: 'Урон +25%, темп +35% и ускоренный откат навыков.', accentHex: '#FACC15', bgTop: '#1C1506', bgBottom: '#30240A' },
  { sectorId: 100, act: 10, name: 'Предел Вечности', subtitle: 'Акт 10 · Сектор 100', bossType: 'boss_eternity_apex', bossName: 'Апекс Вечности', modifierType: 'act4_rift_heart', modifierName: 'Апекс Вечности', modifierDescription: 'Кульминация кампании: урон +40%, темп +48%, откат ×1.5.', accentHex: '#FDE047', bgTop: '#1F1604', bgBottom: '#382807' },
];

// Add all 40 new bosses into Enemy Archive with unique thematic descriptions & tactics matching real modules
const ACT_BOSS_PROFILES: Record<number, { theme: string; moduleHint: string; tactic: string }> = {
  7: {
    theme: 'грави-флагман Осколков Горизонта',
    moduleHint: 'грави-пилоны и прицельные узлы на флангах',
    tactic: 'Сначала уничтожьте фланговые грави-пилоны и снайперские узлы, чтобы остановить сдвиги линий и открыть ядро.',
  },
  8: {
    theme: 'осадный флагман Кузницы Роя',
    moduleHint: 'бронированные кузнечные ангары и термальные турели',
    tactic: 'Сбивайте кузнечные ангары и термальные орудия, следя за сбиваемым перегревом ядра и окном уязвимости.',
  },
  9: {
    theme: 'темпоральный флагман Хроно-Сингулярности',
    moduleHint: 'хроно-стабилизаторы, крио-проекторы и щитовые маяки',
    tactic: 'Разбейте хроно-щиты и выходите из замороженной линии; при сбиваемом касте вливайте Овердрайв в центр.',
  },
  10: {
    theme: 'высший флагман Предела Вечности',
    moduleHint: 'тройной контур боевых модулей (турели, ангары и Омега-щиты)',
    tactic: 'Поочерёдно разрушьте 3 модуля на 4-линейной арене, используйте окно уязвимости и берегите навыки под финальную фазу.',
  },
};

for (const bp of ENDGAME_BLUEPRINTS) {
  const prof = ACT_BOSS_PROFILES[bp.act] || ACT_BOSS_PROFILES[10];
  ACT7TO10_ENEMY_ARCHIVE.push({
    type: bp.bossType,
    name: bp.bossName,
    role: `Босс Сектора ${bp.sectorId} (Акт ${bp.act})`,
    threatLevel: bp.sectorId === 100 ? 'Финал Кампании' : 'Абсолютная',
    description:
      bp.sectorId === 100
        ? 'Верховный трёхфазный флагман финала кампании «Предел Вечности» с золотой короной, 3 разрушаемыми Омега-модулями и полной ротацией 4-линейных паттернов.'
        : `Трёхфазный ${prof.theme} в секторе «${bp.name}» (${bp.modifierName}). Несёт ${prof.moduleHint}.`,
    tactic:
      bp.sectorId === 100
        ? 'Сбейте все 3 Омега-модуля (Апекс I, Центр, Омега-Щит IV), перехватывайте сбиваемые касты и бейте Овердрайвом в открытое ядро.'
        : prof.tactic,
    accentColor: bp.accentHex,
  });
}

// Legacy / Abyss / Deep Raid bosses synced into ENEMY_ARCHIVE (100% EnemyType coverage)
const LEGACY_BOSS_ARCHIVE: EnemyArchiveEntry[] = [
  { type: 'boss_prism', name: 'Призматический Архонт', role: 'Флагман Бездны и Рейда', threatLevel: 'Особая', description: 'Кристаллический флагман преломления, встречающийся в Глубоком Рейде и Бездне.', tactic: 'Сбивайте орбитальные щиты и ловите момент после фазового скачка.', accentColor: '#60A5FA' },
  { type: 'boss_singularity', name: 'Ядро Сингулярности', role: 'Флагман Бездны и Рейда', threatLevel: 'Особая', description: 'Гравитационный флагман с искажением траекторий и перекрёстными лучами.', tactic: 'Держитесь свободной линии при гравитационном толчке.', accentColor: '#F43F5E' },
  { type: 'boss_magnetar', name: 'Магнетар Импульса', role: 'Флагман Бездны и Рейда', threatLevel: 'Особая', description: 'Электромагнитный дредноут, чередующий залпы и импульсы перегрузки.', tactic: 'Прерывайте перегрев ядра концентрированным огнём.', accentColor: '#22D3EE' },
  { type: 'boss_hydra', name: 'Био-Гидра Разлома', role: 'Флагман Бездны и Рейда', threatLevel: 'Особая', description: 'Регенерирующий био-левиафан с кислотными залпами по линиям.', tactic: 'Не затягивайте бой — сбивайте фланги и вливайте Овердрайв.', accentColor: '#4ADE80' },
  { type: 'boss_crimson', name: 'Багровый Палач', role: 'Флагман Бездны и Рейда', threatLevel: 'Особая', description: 'Агрессивный штурмовой флагман с серией веерных залпов.', tactic: 'Уклоняйтесь от веера и контратакуйте в окно отката.', accentColor: '#F43F5E' },
  { type: 'boss_chronos', name: 'Хронос Времени', role: 'Флагман Бездны и Рейда', threatLevel: 'Особая', description: 'Темпоральный архитектор с голограммами и сменой уязвимой линии.', tactic: 'Отличайте голограмму от реального корпуса и бейте по уязвимой линии.', accentColor: '#A78BFA' },
  { type: 'boss_eternity', name: 'Страж Вечности', role: 'Флагман Бездны и Рейда', threatLevel: 'Особая', description: 'Древний титан золотой брони, охраняющий глубинные уровни Бездны.', tactic: 'Разбейте орбитальные щиты и используйте навыки пробития.', accentColor: '#FDE047' },
];
ACT7TO10_ENEMY_ARCHIVE.push(...LEGACY_BOSS_ARCHIVE);

export const ACT7TO10_SECTORS: SectorConfig[] = ENDGAME_BLUEPRINTS.map((bp) => ({
  id: bp.sectorId,
  roman: String(bp.sectorId),
  name: bp.name,
  subtitle: bp.subtitle,
  lore: bp.modifierDescription,
  modifierType: bp.modifierType,
  modifierName: bp.modifierName,
  modifierDescription: bp.modifierDescription,
  palette: {
    bgTop: bp.bgTop,
    bgBottom: bp.bgBottom,
    laneFill: 'rgba(15, 23, 42, 0.34)',
    laneActiveFill: `${bp.accentHex}18`,
    laneBorder: `${bp.accentHex}33`,
    gridLine: `${bp.accentHex}1A`,
    allyPrimary: '#2DD4BF',
    allySecondary: bp.accentHex,
    enemyPrimary: '#FB7185',
    enemyAccent: bp.accentHex,
    accentHex: bp.accentHex,
    surfaceTint: `${bp.accentHex}14`,
  },
}));

function buildEndgameWaves(bp: EndgameSectorBlueprint, numberInSector: 1 | 2 | 3 | 4 | 5): WaveConfig[] {
  const actOffset = (bp.act - 7) * 2;
  const e0 = ACT7TO10_REGULAR_ENEMIES[(bp.sectorId + actOffset) % ACT7TO10_REGULAR_ENEMIES.length];
  const e1 = ACT7TO10_REGULAR_ENEMIES[(bp.sectorId + actOffset + 2) % ACT7TO10_REGULAR_ENEMIES.length];
  const e2 = ACT7TO10_REGULAR_ENEMIES[(bp.sectorId + actOffset + 4) % ACT7TO10_REGULAR_ENEMIES.length];
  const e3 = ACT7TO10_REGULAR_ENEMIES[(bp.sectorId + actOffset + 6) % ACT7TO10_REGULAR_ENEMIES.length];

  // Boss level (N-5): strictly 2 short warm-up waves + 1 Boss wave with <= 4 escorts
  if (numberInSector === 5) {
    return [
      {
        spawns: [
          { type: e0, count: 9, interval: 0.95 },
          { type: e1, count: 5, interval: 1.4, delay: 1.5, elite: true },
        ],
        crystals: 1,
        empCells: 1,
      },
      {
        spawns: [
          { type: e2, count: 9, interval: 0.9 },
          { type: e3, count: 6, interval: 1.35, delay: 1.2, elite: true },
        ],
        crystals: 1,
        repairPods: 1,
      },
      {
        spawns: [
          { type: bp.bossType, count: 1, interval: 1.0, lanes: [1] },
          { type: e0, count: 2, interval: 4.5, delay: 5.0 },
          { type: e2, count: 2, interval: 5.5, delay: 9.0, elite: true },
        ],
        crystals: 2,
        empCells: 1,
        repairPods: 1,
        fieldItems: { overclock_beacon: 1, cooldown_reset: 1 },
        iskraHint: `Внимание! Выходит флагман Сектора ${bp.sectorId}: ${bp.bossName}!`,
      },
    ];
  }

  // Mini-Boss level (N-4): 3 warm-up waves + guaranteed Mini-Boss finale
  if (numberInSector === 4) {
    const waves: WaveConfig[] = [];
    for (let wi = 0; wi < 3; wi++) {
      const spawns: WaveSpawnEntry[] = [
        { type: wi % 2 === 0 ? e0 : e1, count: 10 + wi, interval: 1.05 },
        { type: wi % 2 === 0 ? e2 : e3, count: 8, interval: 1.25, delay: 1.4, elite: wi >= 1 },
      ];
      waves.push({
        spawns,
        crystals: 1,
        empCells: wi === 1 ? 1 : 0,
        repairPods: wi === 2 ? 1 : 0,
      });
    }
    return waves;
  }

  // Regular levels (N-1, N-2, N-3): 4 waves, 19–25 enemies/wave on 4 lanes
  const waves: WaveConfig[] = [];
  for (let wi = 0; wi < 4; wi++) {
    const spawns: WaveSpawnEntry[] = [
      { type: wi % 2 === 0 ? e0 : e1, count: 11 + (wi % 2), interval: 1.0 },
      { type: wi % 2 === 0 ? e2 : e3, count: 9 + Math.floor(wi / 2), interval: 1.2, delay: 1.3, elite: wi >= 2 },
    ];
    waves.push({
      spawns,
      crystals: 1,
      empCells: wi === 2 ? 1 : 0,
      repairPods: wi === 3 ? 1 : 0,
    });
  }
  return waves;
}

const START_INDEX_SECTOR_61 = 270; // Missions 1..270 cover Sectors 1..60

export const ACT7TO10_MISSIONS: MissionConfig[] = ENDGAME_BLUEPRINTS.flatMap((bp, sIdx) => {
  const levels: Array<1 | 2 | 3 | 4 | 5> = [1, 2, 3, 4, 5];
  return levels.map((numInSec) => {
    const isBoss = numInSec === 5;
    const isMiniBoss = numInSec === 4;
    const miniBoss = isMiniBoss ? getMiniBossForSector(bp.sectorId) : undefined;
    const objectiveType: MissionObjectiveType = isBoss
      ? 'defeat_boss'
      : isMiniBoss
        ? 'defeat_miniboss'
        : 'survive_waves';
    const objectiveLabel = isBoss
      ? `Уничтожить босса «${bp.bossName}»`
      : isMiniBoss
        ? 'Цель: Уничтожить мини-босса'
        : 'Зачистить 4 волны';

    const baseReward = 70 + (bp.sectorId - 60) * 2;
    return {
      id: `${bp.sectorId}-${numInSec}`,
      index: START_INDEX_SECTOR_61 + sIdx * 5 + (numInSec - 1),
      sectorId: bp.sectorId,
      numberInSector: numInSec,
      name: isBoss
        ? bp.bossName
        : isMiniBoss
          ? `Перехват: ${miniBoss?.name ?? 'Командир'}`
          : `${bp.name} · Ур. ${numInSec}`,
      objectiveType,
      objectiveLabel,
      targetCount: isBoss || isMiniBoss ? 1 : 4,
      bossType: isBoss ? bp.bossType : undefined,
      bossIsOmega: isBoss && bp.sectorId % 10 === 0,
      miniBoss,
      crystalRewardFirst: isBoss ? Math.round(baseReward * 1.6) : baseReward,
      crystalRewardReplay: Math.round(baseReward * 0.45),
      alloyReward: Math.round((isBoss ? 140 : 85) + (bp.sectorId - 60) * 3),
      techDataReward: Math.round((isBoss ? 65 : 35) + (bp.sectorId - 60) * 1.5),
      briefing: isBoss
        ? `Сектор ${bp.sectorId} (Акт ${bp.act}): флагман «${bp.bossName}» выходит на 4 линии. Разрушайте модули и следите за телеграфией.`
        : isMiniBoss
          ? `Предбоссовый рубеж Сектора ${bp.sectorId}: уничтожьте подвижного мини-босса «${miniBoss?.name ?? 'Командир'}».`
          : `Зачистите 4-линейный сектор «${bp.name}» от элитных кораблей Акта ${bp.act}.`,
      bossIntroLine: isBoss ? `Внимание: флагман «${bp.bossName}» (Акт ${bp.act}) входит в зону поражения!` : undefined,
      bossPhaseTwoLine: isBoss ? `${bp.bossName} переходит в критическую фазу — уклоняйтесь на свободную линию!` : undefined,
      waves: buildEndgameWaves(bp, numInSec),
      laneCount: 4,
    };
  });
});
