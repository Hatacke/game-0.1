import { MissionConfig, PlayerProgress, SectorId } from '../types/game';

export type CampaignActId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

export interface ActEpilogueStory {
  title: string;
  subtitle: string;
  paragraphs: string[];
  footer: string;
  buttonLabel: string;
}

export interface CampaignActDef {
  id: CampaignActId;
  roman: 'I' | 'II' | 'III' | 'IV' | 'V' | 'VI' | '7' | '8' | '9' | '10';
  shortLabel: string;
  title: string;
  sectorStart: SectorId;
  sectorEnd: SectorId;
  romanRange: string;
  accentColor: string;
  accentBgClass: string;
  accentTextClass: string;
  accentBorderClass: string;
  bossStartNumber: number;
  bossCount: 10;
  missionsPerSector: 4 | 5;
  missionsPerAct: 40 | 50;
  unlockSectorRequired: SectorId | null;
  unlockRequirementLabel: string;
  epilogue: ActEpilogueStory;
}

export const CAMPAIGN_ACTS: CampaignActDef[] = [
  {
    id: 1,
    roman: 'I',
    shortLabel: 'Акт 1',
    title: 'Оборона Периметра',
    sectorStart: 1,
    sectorEnd: 10,
    romanRange: '1–10',
    accentColor: '#2DD4BF',
    accentBgClass: 'bg-teal-500/15',
    accentTextClass: 'text-teal-300',
    accentBorderClass: 'border-teal-500/40',
    bossStartNumber: 1,
    bossCount: 10,
    missionsPerSector: 4,
    missionsPerAct: 40,
    unlockSectorRequired: null,
    unlockRequirementLabel: 'Доступен со старта кампании',
    epilogue: {
      title: 'Акт I завершён: Периметр Удержан',
      subtitle: 'Хроники Разлома · Десять секторов освобождены',
      paragraphs: [
        'Буревестник Разлома повержен на границе десятого сектора. Кольцо обороны «Бастиона» выстояло, а первые десять глав кампании принесли Цитадели ключевые чертежи и боевой опыт.',
        'Впереди лежит Внешний Рубеж — зона ускоренных прорывов, где каждый Босс разворачивает расширенную четырёхлинейную арену и применяет экспериментальные модули.',
      ],
      footer: 'Акт I «Оборона Периметра» завершён · Открыт Акт II «Внешний Рубеж»',
      buttonLabel: 'Открыть Внешний Рубеж',
    },
  },
  {
    id: 2,
    roman: 'II',
    shortLabel: 'Акт 2',
    title: 'Внешний Рубеж',
    sectorStart: 11,
    sectorEnd: 20,
    romanRange: '11–20',
    accentColor: '#F59E0B',
    accentBgClass: 'bg-amber-500/15',
    accentTextClass: 'text-amber-300',
    accentBorderClass: 'border-amber-500/40',
    bossStartNumber: 11,
    bossCount: 10,
    missionsPerSector: 4,
    missionsPerAct: 40,
    unlockSectorRequired: 10,
    unlockRequirementLabel: 'Пройдите 10-го Босса Акта 1 (Сектор 10)',
    epilogue: {
      title: 'Акт II завершён: Внешний Рубеж Прорван',
      subtitle: 'Хроники Разлома · Двадцать секторов позади',
      paragraphs: [
        'Фантомный Дредноут уничтожен на двадцатом рубеже. Вся промышленная дуга Внешнего Рубежа вновь под контролем Цитадели, а четырёхлинейная тактика против боссов отточена до совершенства.',
        'Сканеры Искры фиксируют исполинскую тень за орбитальным горизонтом — цитадель Роя под названием Монолит. Приготовьтесь к штурму Акта III.',
      ],
      footer: 'Акт II «Внешний Рубеж» завершён · Открыт Акт III «Осада Монолита»',
      buttonLabel: 'Начать Осаду Монолита',
    },
  },
  {
    id: 3,
    roman: 'III',
    shortLabel: 'Акт 3',
    title: 'Осада Монолита',
    sectorStart: 21,
    sectorEnd: 30,
    romanRange: '21–30',
    accentColor: '#FB7185',
    accentBgClass: 'bg-rose-500/15',
    accentTextClass: 'text-rose-300',
    accentBorderClass: 'border-rose-500/40',
    bossStartNumber: 21,
    bossCount: 10,
    missionsPerSector: 4,
    missionsPerAct: 40,
    unlockSectorRequired: 20,
    unlockRequirementLabel: 'Пройдите 10-го Босса Акта 2 (Сектор 20)',
    epilogue: {
      title: 'Акт III завершён: Стены Монолита Пали',
      subtitle: 'Хроники Разлома · Тридцать секторов освобождены',
      paragraphs: [
        'Внешний бастион Монолита сокрушён! Омега-флагман тридцатого сектора обращён в прах, открывая прямой коридор в глубинную аномалию.',
        'Впереди пульсирует Сердце Разлома — новые десять секторов, где уже абсолютно все бои и все 50 уровней каждого Акта проходят на расширенном четырёхлинейном поле.',
      ],
      footer: 'Акт III «Осада Монолита» завершён · Открыт Акт IV «Сердце Разлома»',
      buttonLabel: 'Войти в Сердце Разлома',
    },
  },
  {
    id: 4,
    roman: 'IV',
    shortLabel: 'Акт 4',
    title: 'Сердце Разлома',
    sectorStart: 31,
    sectorEnd: 40,
    romanRange: '31–40',
    accentColor: '#A855F7',
    accentBgClass: 'bg-purple-500/15',
    accentTextClass: 'text-purple-300',
    accentBorderClass: 'border-purple-500/40',
    bossStartNumber: 31,
    bossCount: 10,
    missionsPerSector: 5,
    missionsPerAct: 50,
    unlockSectorRequired: 30,
    unlockRequirementLabel: 'Пройдите 10-го Босса Акта 3 (Сектор 30)',
    epilogue: {
      title: 'Акт IV завершён: Сердце Разлома Пробито',
      subtitle: 'Хроники Разлома · Сорок секторов покорены',
      paragraphs: [
        'Квантовая Гидра сорокового сектора пала под шквальным огнём «Бастиона». Внутренние кольца Сердца Разлома стабилизированы, а трофейные технологии укрепили Арсенал.',
        'За разрушенным ядром открылся проход в пространство За Пределом — десяток запредельных секторов под властью древних архитекторов.',
      ],
      footer: 'Акт IV «Сердце Разлома» завершён · Открыт Акт V «За Пределом»',
      buttonLabel: 'Шагнуть За Предел',
    },
  },
  {
    id: 5,
    roman: 'V',
    shortLabel: 'Акт 5',
    title: 'За Пределом',
    sectorStart: 41,
    sectorEnd: 50,
    romanRange: '41–50',
    accentColor: '#E879F9',
    accentBgClass: 'bg-fuchsia-500/15',
    accentTextClass: 'text-fuchsia-300',
    accentBorderClass: 'border-fuchsia-500/40',
    bossStartNumber: 41,
    bossCount: 10,
    missionsPerSector: 5,
    missionsPerAct: 50,
    unlockSectorRequired: 40,
    unlockRequirementLabel: 'Пройдите 10-го Босса Акта 4 (Сектор 40)',
    epilogue: {
      title: 'Акт V завершён: Предел Преодолён',
      subtitle: 'Хроники Разлома · Пятьдесят секторов позади',
      paragraphs: [
        'Астральный Серафим пятидесятого сектора повержен! Энергетический барьер За Пределом разрушен, и перед «Бастионом» открылись глубины Звёздной Бездны.',
        'Впереди финальные десять глав кампании. Соберите лучшие экзотические пушки, закалите героев Цитадели и поставьте точку в Хрониках Разлома.',
      ],
      footer: 'Акт V «За Пределом» завершён · Открыт Акт VI «Звёздная Бездна»',
      buttonLabel: 'Войти в Звёздную Бездну',
    },
  },
  {
    id: 6,
    roman: 'VI',
    shortLabel: 'Акт 6',
    title: 'Звёздная Бездна',
    sectorStart: 51,
    sectorEnd: 60,
    romanRange: '51–60',
    accentColor: '#38BDF8',
    accentBgClass: 'bg-sky-500/15',
    accentTextClass: 'text-sky-300',
    accentBorderClass: 'border-sky-500/40',
    bossStartNumber: 51,
    bossCount: 10,
    missionsPerSector: 5,
    missionsPerAct: 50,
    unlockSectorRequired: 50,
    unlockRequirementLabel: 'Пройдите 10-го Босса Акта 5 (Сектор 50)',
    epilogue: {
      title: 'Финал кампании: Владыка Сердца Разлома Повержен',
      subtitle: 'Все 6 Актов и 60 Секторов Хроник Разлома завершены',
      paragraphs: [
        'Владыка Сердца Разлома пал на шестидесятом рубеже! Первородный центр Звёздной Бездны окончательно запечатан, а все шестьдесят секторов и шесть актов кампании полностью освобождены от Машинного Роя.',
        'Артефакты Вечности и легендарное оружие всех шести актов теперь на страже Цитадели. Оборонительная сеть человечества обрела абсолютную несокрушимость.',
        'Искра фиксирует чистый звёздный горизонт. Кампания «Рубеж: Хроники Разлома» пройдена с честью — впереди лишь испытания Глубокого Рейда и Бесконечного Рубежа, Командир!',
      ],
      footer: 'Акт VI «Звёздная Бездна» завершён · Открыт Акт 7 «Осколки Горизонта»',
      buttonLabel: 'Войти в Осколки Горизонта',
    },
  },
  {
    id: 7,
    roman: '7',
    shortLabel: 'Акт 7',
    title: 'Осколки Горизонта',
    sectorStart: 61,
    sectorEnd: 70,
    romanRange: '61–70',
    accentColor: '#38BDF8',
    accentBgClass: 'bg-cyan-500/15',
    accentTextClass: 'text-cyan-300',
    accentBorderClass: 'border-cyan-500/40',
    bossStartNumber: 61,
    bossCount: 10,
    missionsPerSector: 5,
    missionsPerAct: 50,
    unlockSectorRequired: 60,
    unlockRequirementLabel: 'Пройдите Босса Сектора 60 (Акт 6)',
    epilogue: {
      title: 'Акт 7 завершён: Горизонт Стабилизирован',
      subtitle: 'Хроники Разлома · Секторы 61–70 очищены',
      paragraphs: [
        'Владыка Горизонта повержен среди дрейфующих обломков орбитальных станций! Гравитационные аномалии седьмого рубежа подавлены.',
        'Сканеры фиксируют гигантский тепловой след впереди — индустриальную «Кузницу Роя», где строятся бронированные флотилии. Открыт Акт 8!',
      ],
      footer: 'Акт 7 «Осколки Горизонта» завершён · Открыт Акт 8 «Кузница Роя»',
      buttonLabel: 'Штурмовать Кузницу Роя',
    },
  },
  {
    id: 8,
    roman: '8',
    shortLabel: 'Акт 8',
    title: 'Кузница Роя',
    sectorStart: 71,
    sectorEnd: 80,
    romanRange: '71–80',
    accentColor: '#F97316',
    accentBgClass: 'bg-orange-500/15',
    accentTextClass: 'text-orange-300',
    accentBorderClass: 'border-orange-500/40',
    bossStartNumber: 71,
    bossCount: 10,
    missionsPerSector: 5,
    missionsPerAct: 50,
    unlockSectorRequired: 70,
    unlockRequirementLabel: 'Пройдите Босса Сектора 70 (Акт 7)',
    epilogue: {
      title: 'Акт 8 завершён: Верфи Роя Сокрушены',
      subtitle: 'Хроники Разлома · Секторы 71–80 освобождены',
      paragraphs: [
        'Главная Кузница Роя на 80-м секторе остановлена! Кислотные реакторы и конвейеры тяжёлых дредноутов больше не угрожают Цитадели.',
        'За разрушенными доками открылся временной разрыв — «Хроно-Сингулярность», где время течёт рывками. Открыт Акт 9!',
      ],
      footer: 'Акт 8 «Кузница Роя» завершён · Открыт Акт 9 «Хроно-Сингулярность»',
      buttonLabel: 'Войти в Хроно-Сингулярность',
    },
  },
  {
    id: 9,
    roman: '9',
    shortLabel: 'Акт 9',
    title: 'Хроно-Сингулярность',
    sectorStart: 81,
    sectorEnd: 90,
    romanRange: '81–90',
    accentColor: '#C084FC',
    accentBgClass: 'bg-purple-500/15',
    accentTextClass: 'text-purple-300',
    accentBorderClass: 'border-purple-500/40',
    bossStartNumber: 81,
    bossCount: 10,
    missionsPerSector: 5,
    missionsPerAct: 50,
    unlockSectorRequired: 80,
    unlockRequirementLabel: 'Пройдите Босса Сектора 80 (Акт 8)',
    epilogue: {
      title: 'Акт 9 завершён: Временной Разрыв Запечатан',
      subtitle: 'Хроники Разлома · Секторы 81–90 покорены',
      paragraphs: [
        'Сингулярность Прайм уничтожена! Временные петли и фазовые эхо девятого акта рассеялись под натиском «Бастиона».',
        'Впереди последний рубеж всей кампании — Акт 10 «Предел Вечности» (секторы 91–100) и финальный трофей «Клинок Вечности».',
      ],
      footer: 'Акт 9 «Хроно-Сингулярность» завершён · Открыт Акт 10 «Предел Вечности»',
      buttonLabel: 'Шагнуть к Пределу Вечности',
    },
  },
  {
    id: 10,
    roman: '10',
    shortLabel: 'Акт 10',
    title: 'Предел Вечности',
    sectorStart: 91,
    sectorEnd: 100,
    romanRange: '91–100',
    accentColor: '#FDE047',
    accentBgClass: 'bg-amber-500/15',
    accentTextClass: 'text-amber-200',
    accentBorderClass: 'border-amber-400/50',
    bossStartNumber: 91,
    bossCount: 10,
    missionsPerSector: 5,
    missionsPerAct: 50,
    unlockSectorRequired: 90,
    unlockRequirementLabel: 'Пройдите Босса Сектора 90 (Акт 9)',
    epilogue: {
      title: 'Абсолютный Финал: Предел Вечности Покорён!',
      subtitle: 'Все 10 Актов и 100 Секторов Хроник Разлома завершены',
      paragraphs: [
        'Апекс Вечности пал на сотом секторе! Все сто рубежей, десять актов и сто легендарных флагманов Машинного Роя полностью повержены.',
        'Трофейный «Клинок Вечности» и слава величайшего защитника Цитадели навеки вписаны в Хроники Разлома!',
      ],
      footer: 'Акт 10 «Предел Вечности» завершён · Все 100 секторов покорены',
      buttonLabel: 'Завершить Хроники Разлома',
    },
  },
];

export const TOTAL_CAMPAIGN_SECTORS = 100;
export const SECTORS_PER_ACT = 10;

export function getMissionsPerSector(sectorId: number): 4 | 5 {
  return sectorId <= 30 ? 4 : 5;
}

export function getSectorFirstMissionIndex(sectorId: number): number {
  const s = Math.max(1, Math.floor(sectorId));
  if (s <= 31) return (s - 1) * 4;
  return 30 * 4 + (s - 31) * 5;
}

export function getSectorBossMissionId(sectorId: number): string {
  const s = Math.max(1, Math.min(TOTAL_CAMPAIGN_SECTORS, Math.floor(sectorId)));
  return `${s}-${getMissionsPerSector(s)}`;
}

export function getActForSector(sectorId: number): CampaignActDef {
  const clamped = Math.max(1, Math.min(TOTAL_CAMPAIGN_SECTORS, Math.floor(sectorId)));
  const actIdx = Math.floor((clamped - 1) / SECTORS_PER_ACT);
  return CAMPAIGN_ACTS[actIdx] || CAMPAIGN_ACTS[0];
}

export function getLocalSectorNumber(sectorId: number): number {
  return ((Math.max(1, Math.floor(sectorId)) - 1) % SECTORS_PER_ACT) + 1;
}

/**
 * Арабский номер сектора (сохранён под прежним именем для обратной совместимости импортов).
 */
export function getLocalSectorRoman(sectorId: number): string {
  return String(Math.max(1, Math.floor(sectorId)));
}

export function getBossNumberInAct(sectorId: number): number {
  return getLocalSectorNumber(sectorId);
}

export function getGlobalBossNumber(sectorId: number): number {
  return Math.max(1, Math.min(TOTAL_CAMPAIGN_SECTORS, Math.floor(sectorId)));
}

/**
 * Порядковый номер уровня внутри его Акта (начинается с 1 в каждом Акте: 1..40 в Актах 1–3, 1..50 в Актах 4–6).
 */
export function getLevelNumberInAct(mission: Pick<MissionConfig, 'sectorId' | 'numberInSector'>): number {
  const act = getActForSector(mission.sectorId);
  const sectorOffset = Math.max(0, mission.sectorId - act.sectorStart);
  return sectorOffset * act.missionsPerSector + mission.numberInSector;
}

/**
 * Арабский номер уровня внутри Акта (сохранён под прежним именем для обратной совместимости импортов).
 */
export function getRomanLevelInAct(mission: Pick<MissionConfig, 'sectorId' | 'numberInSector'>): string {
  return String(getLevelNumberInAct(mission));
}

/**
 * Компактная строка для UI с арабским номером уровня внутри Акта (римские цифры — только для Актов и Секторов):
 * например, «Акт II • Уровень 18» или «Акт II · Ур. 4 (Босс)».
 */
export function formatActLevelLabel(
  mission: Pick<MissionConfig, 'sectorId' | 'numberInSector' | 'objectiveType'>,
  compact = false
): string {
  const act = getActForSector(mission.sectorId);
  const levelNum = getLevelNumberInAct(mission);
  const isBoss = mission.objectiveType === 'defeat_boss';
  if (compact) {
    return `${act.shortLabel} · Ур. ${levelNum}${isBoss ? ' (Босс)' : ''}`;
  }
  return `${act.shortLabel} • Уровень ${levelNum}${isBoss ? ' (Босс)' : ''}`;
}

export function isActFinaleMission(missionId: string): CampaignActDef | undefined {
  return CAMPAIGN_ACTS.find((act) => getSectorBossMissionId(act.sectorEnd) === missionId);
}

export function isActUnlocked(actId: CampaignActId, progress: PlayerProgress): boolean {
  const act = CAMPAIGN_ACTS.find((a) => a.id === actId);
  if (!act || act.unlockSectorRequired === null) return true;
  const firstMissionIndex = getSectorFirstMissionIndex(act.sectorStart);
  return (
    progress.unlockedMissionIndex >= firstMissionIndex ||
    progress.clearedSectors.includes(act.unlockSectorRequired)
  );
}

/**
 * Единое правило количества линий (`laneCount`) для всей кампании:
 * - Акты I–III (Секторы 1–30, по 40 уровней): обычные уровни — 3 линии; 4 линии только на боссах
 *   (в Акте I — Боссы №8, №9, №10; в Актах II–III — все Боссы №11–30).
 * - Акты IV–VI (Секторы 31–60, по 50 уровней): абсолютно все уровни и все боссы — 4 линии.
 */
export function getCampaignMissionLaneCount(
  sectorId: number,
  isBoss: boolean
): 3 | 4 {
  if (sectorId >= 31) return 4;
  if (!isBoss) return 3;
  return sectorId >= 8 ? 4 : 3;
}

/**
 * Плавная, строго монотонная кривая роста ОЗ врагов по 60 секторам (270 уровням)
 * без скачков и «обрывов» на стыках между Актами.
 */
export function getCampaignEnemyHpScale(
  sectorId: number,
  numberInSector = 1
): number {
  const s = Math.max(1, Math.min(TOTAL_CAMPAIGN_SECTORS, sectorId));
  const maxStep = getMissionsPerSector(s) - 1; // 3 for Acts I-III, 4 for Acts IV-X
  const step = Math.max(0, Math.min(maxStep, numberInSector - 1)) / maxStep; // 0..1
  const u = s - 1 + step * 0.8;
  if (u <= 59.8) {
    return Number((1 + 0.36 * u + 0.0085 * u * u).toFixed(3));
  }
  // Smooth endgame ramp for Acts 7–10 (sectors 61–100) without impossible wall
  const base60 = 1 + 0.36 * 59.8 + 0.0085 * 59.8 * 59.8; // ~52.92
  const extra = u - 59.8; // 0..40
  return Number((base60 + extra * 1.15 + extra * extra * 0.004).toFixed(3));
}

/**
 * Плавная кривая роста урона врагов по 60 секторам без обрывов между Актами.
 */
export function getCampaignEnemyDmgScale(
  sectorId: number,
  numberInSector = 1
): number {
  const s = Math.max(1, Math.min(TOTAL_CAMPAIGN_SECTORS, sectorId));
  const maxStep = getMissionsPerSector(s) - 1;
  const step = Math.max(0, Math.min(maxStep, numberInSector - 1)) / maxStep;
  const u = s - 1 + step * 0.8;
  return Number((1 + 0.145 * u + 0.0005 * u * u).toFixed(3));
}

/**
 * Калибровка 4-линейных карт под пошаговое перемещение (1 свайп = 1 линия)
 * и правила предбоссовой подготовки / призыва миньонов Боссом.
 */
export const FOUR_LANE_BALANCE = {
  /** Дополнительные -20% к ОЗ обычных врагов поверх прежних 0.9 (0.9 * 0.8 = 0.72) */
  enemyHpMult: 0.72,
  /** -25% урона обычных врагов по Бастиону на 4 линиях */
  enemyDmgMult: 0.75,
  /** -10% скорости движения обычных врагов на 4 линиях */
  enemySpeedMult: 0.9,
  /** +25% к интервалу между появлением врагов на 4 линиях */
  spawnIntervalMult: 1.25,
  /** Минимальная пауза (сек) между быстрыми врагами / Сапёрами на 1-й и 4-й линиях */
  edgeFastSpawnMinGapSec: 2.0,
  /** -35% ОЗ у миньонов, призванных Боссом во время боя */
  bossMinionHpMult: 0.65,
  /** Максимум миньонов за один призыв Босса и максимум активных миньонов на поле */
  maxBossSummonPerCall: 2,
  maxActiveBossMinions: 3,
  /** Восстановление прочности Бастиона при выходе Босса */
  preBossRegroupHealPct: 0.2,
} as const;

export const PRE_BOSS_WAVE_CONFIG = {
  warmUpWaves: 2,
  minWarmUpEnemies: 25,
  maxWarmUpEnemies: 35,
  maxBossWaveEscort: 4,
} as const;

/**
 * Калибровка темпа и длительности волн на обычных (не боссовых) уровнях кампании:
 * 4–5 волн по 15–22 сек каждая (~1.5–2 мин на уровень), 3–4 эшелона с интервалом 2.8–3.8 сек,
 * мягкий лимит одновременных врагов на поле и пауза 2.0 сек между волнами.
 */
export const REGULAR_WAVE_PACING = {
  minWavesPerMission: 4,
  maxWavesPerMission: 5,
  minEchelons: 3,
  maxEchelons: 4,
  minEchelonGapSec: 2.8,
  maxEchelonGapSec: 3.8,
  minActiveSpawnSpanSec: 12.2,
  maxActiveSpawnSpanSec: 16.0,
  minEnemiesPerWave3Lane: 16,
  maxEnemiesPerWave3Lane: 26,
  minEnemiesPerWave4Lane: 18,
  maxEnemiesPerWave4Lane: 28,
  maxConcurrent3Lane: 6,
  maxConcurrent4Lane: 7,
  interWaveBreatherSec: 2.0,
  timedLimitMultiplier: 1.3,
} as const;

/**
 * Плавный множитель ОЗ Боссов по всем 60 секторам (от ×1.65 до ×2.24),
 * откалиброванный под бой 35–50 сек со средним оружием Кузницы на каждом этапе.
 */
export function getCampaignBossHpMult(sectorId: number): number {
  const s = Math.max(1, Math.min(TOTAL_CAMPAIGN_SECTORS, sectorId));
  const base = 1.65 + (Math.min(60, s) - 1) * 0.01;
  if (s > 60) {
    // Smooth continuation after sector 60 (1.904 -> 2.18 across sectors 61..100)
    const base60 = base * 0.85;
    return Number((base60 + (s - 60) * 0.007).toFixed(3));
  }
  if (s > 30) {
    // Плавно снижаем потолок HP боссов в Актах IV–VI на 10%..15%
    const t = (s - 31) / 29;
    const reduction = 0.1 + t * 0.05;
    return Number((base * (1 - reduction)).toFixed(3));
  }
  return Number(base.toFixed(3));
}

/**
 * Подсчёт прогресса игрока в конкретном Акте (пройденные боссы X/10 и уровни Y/50).
 */
export function getActProgressStats(
  act: CampaignActDef,
  missions: MissionConfig[],
  progress: PlayerProgress
): {
  clearedBosses: number;
  totalBosses: number;
  clearedMissions: number;
  totalMissions: number;
  earnedStars: number;
  maxStars: number;
} {
  const actMissions = missions.filter(
    (m) => m.sectorId >= act.sectorStart && m.sectorId <= act.sectorEnd
  );
  let clearedBosses = 0;
  let totalBosses = 0;
  let clearedMissions = 0;
  let earnedStars = 0;

  for (const m of actMissions) {
    const stars = progress.missionStars[m.id] || 0;
    const isBoss = m.objectiveType === 'defeat_boss';
    const isCleared =
      stars > 0 || (isBoss && progress.clearedSectors.includes(m.sectorId));
    if (isCleared) clearedMissions += 1;
    if (isBoss) {
      totalBosses += 1;
      if (isCleared) clearedBosses += 1;
    }
    earnedStars += stars;
  }

  return {
    clearedBosses,
    totalBosses,
    clearedMissions,
    totalMissions: actMissions.length,
    earnedStars,
    maxStars: actMissions.length * 3,
  };
}
