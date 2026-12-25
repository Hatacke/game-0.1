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
        'Впереди пульсирует Сердце Разлома — новые десять секторов, где уже абсолютно все бои и все 40 уровней каждого Акта проходят на расширенном четырёхлинейном поле.',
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
    missionsPerSector: 4,
    missionsPerAct: 40,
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
    missionsPerSector: 4,
    missionsPerAct: 40,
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
    missionsPerSector: 4,
    missionsPerAct: 40,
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
    missionsPerSector: 4,
    missionsPerAct: 40,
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
    missionsPerSector: 4,
    missionsPerAct: 40,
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
    missionsPerSector: 4,
    missionsPerAct: 40,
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
    missionsPerSector: 4,
    missionsPerAct: 40,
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

export function getMissionsPerSector(_sectorId: number): 4 {
  return 4;
}

export function getSectorFirstMissionIndex(sectorId: number): number {
  const s = Math.max(1, Math.floor(sectorId));
  return (s - 1) * 4;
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

export interface CampaignRegularLevelBoost {
  hpMult: number;
  dmgMult: number;
  spawnIntervalMult: number;
  /** Дополнительные элитные враги в финальной волне Ур. 1 (начиная с Сектора 3) */
  finalWaveElites: number;
}

/**
 * Ступенчатое усиление обычных уровней Кампании (Ур. 1 «Обычный» и Ур. 2 «Блиц-прорыв»).
 * НЕ применяется к Мини-боссам (Ур. 3), Боссам (Ур. 4), Бездне, Разлому дня, Глубокому Рейду и Осаде.
 * Приводит все 10 Актов (включая Акт 4) к единой плавной кривой без двойного наложения.
 */
export function getCampaignRegularLevelBoost(
  sectorId: number,
  numberInSector: number,
  isCampaignRegularMission: boolean
): CampaignRegularLevelBoost {
  if (!isCampaignRegularMission || (numberInSector !== 1 && numberInSector !== 2)) {
    return { hpMult: 1, dmgMult: 1, spawnIntervalMult: 1, finalWaveElites: 0 };
  }
  const s = Math.max(1, Math.min(TOTAL_CAMPAIGN_SECTORS, Math.floor(sectorId)));
  // Акт 1 — Секторы 1–2 (вход в игру): HP +6%..+8%, урон и спавн не трогаем
  if (s <= 2) {
    return {
      hpMult: s === 1 ? 1.06 : 1.08,
      dmgMult: 1.0,
      spawnIntervalMult: 1.0,
      finalWaveElites: 0,
    };
  }
  // Акт 1 — Секторы 3–10: HP +12%..+16%, урон +10%, интервал спавна -6%..-8%
  if (s <= 10) {
    const t = (s - 3) / 7;
    return {
      hpMult: Number((1.12 + t * 0.04).toFixed(3)),
      dmgMult: 1.1,
      spawnIntervalMult: Number((0.94 - t * 0.02).toFixed(3)),
      finalWaveElites: numberInSector === 1 ? 1 : 0,
    };
  }
  // Акты 2–3 — Секторы 11–30: HP +18%..+22%, урон +12%..+15%, интервал спавна -8%..-10%
  if (s <= 30) {
    const t = (s - 11) / 19;
    return {
      hpMult: Number((1.18 + t * 0.04).toFixed(3)),
      dmgMult: Number((1.12 + t * 0.03).toFixed(3)),
      spawnIntervalMult: Number((0.92 - t * 0.02).toFixed(3)),
      finalWaveElites: numberInSector === 1 ? (s >= 21 ? 2 : 1) : 0,
    };
  }
  // Акт 4 — Секторы 31–40: HP +22%..+26%, урон +15%, интервал спавна -10%..-12%
  if (s <= 40) {
    const t = (s - 31) / 9;
    return {
      hpMult: Number((1.22 + t * 0.04).toFixed(3)),
      dmgMult: 1.15,
      spawnIntervalMult: Number((0.90 - t * 0.02).toFixed(3)),
      finalWaveElites: numberInSector === 1 ? 2 : 0,
    };
  }
  // Акты 5–10 — Секторы 41–100: HP +24%..+30%, урон +15%..+18%, интервал спавна -10%..-12%
  const t = (s - 41) / 59;
  return {
    hpMult: Number((1.24 + t * 0.06).toFixed(3)),
    dmgMult: Number((1.15 + t * 0.03).toFixed(3)),
    spawnIntervalMult: Number((0.90 - t * 0.02).toFixed(3)),
    finalWaveElites: numberInSector === 1 ? 2 : 0,
  };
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
  minWarmUpWaves: 2,
  maxWarmUpWaves: 3,
  minWarmUpEnemies: 42,
  maxWarmUpEnemies: 55,
  preBossSpawnIntervalMult: 0.85,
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
 * Конфигурация режима «Блиц-прорыв» для каждого 2-го уровня каждого сектора:
 * 1 непрерывная быстрая волна на 70–150 мобов со 100% стандартного HP,
 * БЕЗ пауз и БЕЗ всплывающего выбора Roguelite-карт.
 */
export const BLITZ_BREAKTHROUGH_CONFIG = {
  minEnemies: 70,
  maxEnemies: 150,
  /** Мягкий лимит одновременно живых врагов (защита от перегруза экрана и просадок FPS) */
  maxConcurrent3Lane: 10,
  maxConcurrent4Lane: 12,
  /** Минимальная пауза спавна, если поле заполнено до лимита (без «пустых окон») */
  overflowPauseSec: 0.25,
  /** Дозировка тяжёлых врагов и сапёров: не чаще 1 на 8–10 мобов */
  heavyMinGap: 8,
  heavyMaxGap: 10,
  maxSimultaneousHeavies3Lane: 2,
  maxSimultaneousHeavies4Lane: 2,
  /** Скрытые фазы темпа внутри одной непрерывной волны */
  phase2Ratio: 0.3,
  phase3Ratio: 0.75,
  /** Отключённые отметки карточек (сохранены поля для совместимости типов/импортов) */
  card1Ratio: 1,
  card2Ratio: 1,
} as const;

/**
 * Плавное масштабирование числа врагов в «Блиц-прорыве» (70–150):
 * - Ранний Акт 1 (Секторы 1–4, 3 линии): 70–85 врагов;
 * - Середина и конец Акта 1 (Секторы 5–10, 3 линии): 90–110 врагов;
 * - Акты 2–5 (Секторы 11–50, 4 линии): 115–135 врагов;
 * - Акты 6–10 (Секторы 51–100, 4 линии): 135–150 врагов.
 */
export function getBlitzEnemyCountForSector(sectorId: number): number {
  const s = Math.max(1, Math.min(TOTAL_CAMPAIGN_SECTORS, Math.floor(sectorId)));
  if (s <= 4) {
    return 70 + (s - 1) * 5;
  }
  if (s <= 10) {
    const t = (s - 5) / 5;
    return Math.round(90 + t * 20);
  }
  if (s <= 50) {
    const t = (s - 11) / 39;
    return Math.round(115 + t * 20);
  }
  const t = Math.min(1, (s - 51) / 49);
  return Math.min(150, Math.max(135, Math.round(135 + t * 15)));
}

/**
 * Канонические описания дебаффов секторов (персональные баффы полностью удалены).
 */
export const SECTOR_DEBUFF_DESCRIPTIONS: Record<string, string> = {
  none: 'Стабильный сектор без аномальных помех.',
  ion_storm: 'Каждые 15 сек. на 5 сек. ионный импульс ускоряет всех врагов на 25%.',
  overheat: 'Одна из линий периодически раскаляется: враги на ней наносят +45% урона по Бастиону.',
  cryo_storm: 'Одна из линий периодически покрывается льдом: темп стрельбы Героя на ней снижен на 20%.',
  gravity_shift: 'Каждые 14 сек. гравитационная волна смещает врагов на соседние линии.',
  time_anomaly: 'Каждые 18 сек. на 6 сек. искажение времени ускоряет всех врагов на 20%.',
  solar_flare: 'Каждые 16 сек. на 5 сек. вспышка глушит авто-турели и вдвое замедляет набор Овердрайва.',
  quantum_resonance: 'Каждые 15 сек. на 6 сек. квантовая пульсация ускоряет врагов на 15%.',
  prism_overclock: 'Каждые 14 сек. на 6 сек. призматический импульс ускоряет врагов на 20%.',
  singularity_surge: 'Каждые 15 сек. на 6 сек. выброс сингулярности ускоряет врагов на 15%.',
  magnetic_pulse: 'Каждые 14 сек. на 6 сек. магнитные помехи замедляют перезарядку навыков на 20%.',
  nanite_swarm: 'Каждые 15 сек. на 6 сек. рой нанитов восстанавливает прочность врагов на поле.',
  crimson_overdrive: 'Каждые 14 сек. на 6 сек. враги ускоряются на 22% и наносят на 15% больше урона.',
  chrono_rift: 'Каждые 15 сек. на 6 сек. хроно-разлом ускоряет движение врагов на 25%.',
  eternity_collapse: 'Каждые 15 сек. на 6 сек. коллапс ускоряет всех врагов на 20%.',
  lava_eruptions: 'Каждые 8.5 сек. лавовый выброс обжигает выделенную линию и наносит урон Бастиону, если Герой остался на ней.',
  tailwind_storm: 'Попутный шторм ускоряет наступление всех врагов на 15%.',
  digital_fog: 'Враги в верхней трети поля скрыты помехами и получают на 25% меньше урона, пока не спустятся ниже.',
  corrosion: 'Едкие испарения постепенно разъедают энергощит и корпус Бастиона.',
  polarity_shift: 'Каждые 9 сек. магнитная инверсия смещает опасную линию и ускоряет врагов на ней.',
  minefield: 'ЭМИ-помехи полигона периодически перегружают авто-турели на 2.5 сек.',
  duplication: 'Часть лёгких дронов при выходе на поле клонируется на соседнюю линию.',
  conveyor: 'Сборочный конвейер на выделенной линии ускоряет движение врагов на 25%.',
  meteor_shower: 'Периодические падения обломков угрожают Бастиону на случайной линии.',
  singularity_flux: 'Каждые 14 сек. всплеск сингулярности смещает строй врагов между линиями.',
  act2_cryo_corona: 'Периодически одна из линий покрывается изморозью: темп огня Героя на ней снижен на 15%.',
  act2_fleet_wreckage: 'Враги действуют в обломках быстрее и получают +12% скорости движения.',
  act2_plasma_storm: 'Каждые 13 сек. плазменная перегрузка на 3.5 сек. замедляет набор Овердрайва на 35%.',
  act2_mirror_prism: 'При выходе на поле враги получают 1.5 сек. отражающего щита (−45% входящего урона).',
  act2_monolith_shadow: 'Тяжёлая обсидиановая броня увеличивает прочность всех врагов на 15%.',
  act2_acid_belt: 'Каждые 15 сек. кислотные облака выпускают дополнительных Паразитов или Нестабильных.',
  act2_resonance_tunnel: 'Каждые 13 сек. на 5 сек. помехи туннеля ускоряют врагов на 15%.',
  act2_sun_shard: 'Солнечный жар ускоряет Нестабильных и Сапёров на 18%.',
  act2_cyber_necropolis: 'Некро-сеть ускоряет врагов на 12% и уплотняет их натиск.',
  act2_gravity_pit: 'Каждые 13 сек. гравитационная воронка стягивает врагов к центральным линиям.',
  act2_titan_forge: 'Усиленная ковка повышает прочность тяжёлых врагов на 15%.',
  act2_echo_nebula: 'Враги в верхней трети поля прикрыты фазовым эхом и получают на 20% меньше урона.',
  act2_inquisition: 'Периодически на одной из линий активируется барьерный щит врагов (−25% входящего урона).',
  act2_quantum_seam: 'Каждые 13 сек. на 5 сек. квантовый сдвиг ускоряет всех врагов на 15%.',
  act2_supernova: 'Каждые 14.5 сек. вспышка сверхновой временно перегружает авто-турели.',
  act2_swarm_bastion: 'Укреплённый строй Роя повышает запас прочности всех врагов на 15%.',
  act2_shadow_labyrinth: 'Периодически одна из линий уходит в теневой мороз: темп огня Героя на ней снижен на 15%.',
  act2_entropy_limit: 'Энтропия ускоряет врагов на 15% и повышает их урон на 12%.',
  act2_architect_gate: 'Каждые 13 сек. на 5 сек. помехи врат замедляют перезарядку навыков на 20%.',
  act2_singularity_source: 'Искажение Первоистока ускоряет врагов на 15% и повышает их урон на 10%.',
  act3_quantum_drift: 'Каждые 14 сек. на 5.5 сек. квантовый дрейф ускоряет врагов на 16%.',
  act3_void_tides: 'Каждые 14 сек. на 5.5 сек. прилив Пустоты ускоряет врагов на 18%.',
  act3_tachyon_surge: 'Тахионные потоки постоянно ускоряют движение врагов на 14%.',
  act3_null_field: 'Нулевое поле ускоряет врагов на 18% и замедляет откат навыков на 15%.',
  act3_astral_mirror: 'Каждые 14 сек. на 5.5 сек. астральные помехи снижают урон по врагам вверху поля на 20%.',
  act3_entropy_cascade: 'Каскад энтропии повышает прочность врагов на 15% и их урон на 12%.',
  act3_eclipse_corona: 'Каждые 8 сек. линия затмения ускоряет врагов на ней на 20%.',
  act3_omega_nexus: 'Каждые 14 сек. на 5.5 сек. Омега-импульс ускоряет врагов на 18%.',
  act3_reality_fracture: 'Каждые 14 сек. излом реальности смещает врагов на соседние линии.',
  act3_beyond_horizon: 'Аномалия Предела повышает скорость врагов на 15% и их прочность на 12%.',
  act4_abyss_rift: 'Каждые 8 сек. аномальная линия разрыва ускоряет врагов на ней на 20%.',
  act4_astral_storm: 'Каждые 13 сек. на 5.5 сек. астральный шторм ускоряет врагов на 18%.',
  act4_collapse_field: 'Каждые 13 сек. поле коллапса смещает строй врагов между линиями.',
  act4_dark_forge: 'Жар Тёмной Кузни укрепляет броню врагов (+18% прочности).',
  act4_prism_horizon: 'Каждые 13 сек. на 5.5 сек. призматические помехи глушат набор Овердрайва на 35%.',
  act4_pulsar_ring: 'Каждые 13 сек. на 5.5 сек. пульсар замедляет перезарядку навыков на 20%.',
  act4_eternity_edge: 'Каждые 8 сек. выделенная линия грани снижает темп стрельбы Героя на 15%.',
  act4_crimson_nebula: 'Каждые 13 сек. на 5.5 сек. туманность ускоряет врагов на 18% и усиливает их урон на 12%.',
  act4_supernova_throne: 'Каждые 13 сек. импульс сверхновой временно перегружает авто-турели.',
  act4_eternal_nexus: 'Постоянная перегрузка повышает урон врагов на 12% и их скорость на 15%.',
  act4_astral_monolith: 'Монолит укрепляет прочность врагов на 18% и периодически снижает темп огня на линии.',
  act4_rift_heart: 'Сердце Разлома повышает урон врагов на 12%, прочность на 12% и ускоряет их на 15%.',
};

export function getSectorDebuffDescription(modifierType: string, fallback = ''): string {
  return SECTOR_DEBUFF_DESCRIPTIONS[modifierType] || fallback || 'Аномалия сектора усиливает натиск Роя.';
}

export function formatSectorDebuffHud(
  modifierType: string,
  active: boolean,
  countdown: number,
  specialLane: number | null
): string {
  const laneNum = (specialLane ?? 0) + 1;
  switch (modifierType) {
    case 'ion_storm':
      return active ? `Враги +25% · ${countdown}с` : `Шторм через ${countdown}с`;
    case 'overheat':
      return `Урон врагов +45% · Линия ${laneNum} (${countdown}с)`;
    case 'cryo_storm':
      return `Темп −20% · Линия ${laneNum} (${countdown}с)`;
    case 'gravity_shift':
      return active ? `Сдвиг линий · ${countdown}с` : `Сдвиг через ${countdown}с`;
    case 'time_anomaly':
      return active ? `Враги +20% · ${countdown}с` : `Аномалия через ${countdown}с`;
    case 'solar_flare':
      return active ? `Турели/Овердрайв −50% · ${countdown}с` : `Вспышка через ${countdown}с`;
    case 'quantum_resonance':
      return active ? `Враги +15% · ${countdown}с` : `Импульс через ${countdown}с`;
    case 'prism_overclock':
      return active ? `Враги +20% · ${countdown}с` : `Импульс через ${countdown}с`;
    case 'singularity_surge':
      return active ? `Враги +15% · ${countdown}с` : `Выброс через ${countdown}с`;
    case 'magnetic_pulse':
      return active ? `Откат навыков −20% · ${countdown}с` : `Помехи через ${countdown}с`;
    case 'nanite_swarm':
      return active ? `Регенерация врагов · ${countdown}с` : `Рой через ${countdown}с`;
    case 'crimson_overdrive':
      return active ? `Враги +22% скор. / +15% урон · ${countdown}с` : `Натиск через ${countdown}с`;
    case 'chrono_rift':
      return active ? `Враги +25% · ${countdown}с` : `Разлом через ${countdown}с`;
    case 'eternity_collapse':
      return active ? `Враги +20% · ${countdown}с` : `Коллапс через ${countdown}с`;
    case 'lava_eruptions':
      return `Выброс · Линия ${laneNum} (${countdown}с)`;
    case 'tailwind_storm':
      return 'Враги +15% к скорости';
    case 'digital_fog':
      return 'Туман вверху · −25% урона';
    case 'corrosion':
      return 'Коррозия щита и корпуса';
    case 'polarity_shift':
      return `Ускорение врагов · Линия ${laneNum} (${countdown}с)`;
    case 'minefield':
      return `ЭМИ-помехи турелей · ${countdown}с`;
    case 'duplication':
      return 'Клонирование лёгких врагов';
    case 'conveyor':
      return `Враги +25% · Линия ${laneNum}`;
    case 'meteor_shower':
      return `Удар обломков через ${countdown}с`;
    case 'singularity_flux':
      return active ? `Сдвиг строя · ${countdown}с` : `Сдвиг через ${countdown}с`;
    case 'act2_cryo_corona':
      return active ? `Иней (темп −15%) · Линия ${laneNum} (${countdown}с)` : `Крио через ${countdown}с`;
    case 'act2_fleet_wreckage':
      return 'Враги +12% к скорости';
    case 'act2_plasma_storm':
      return active ? `Овердрайв −35% · ${countdown}с` : `Буря через ${countdown}с`;
    case 'act2_mirror_prism':
      return 'Щит при выходе врагов (−45%)';
    case 'act2_monolith_shadow':
      return 'Броня врагов +15% ОЗ';
    case 'act2_acid_belt':
      return `Выводок кислотников · ${countdown}с`;
    case 'act2_resonance_tunnel':
      return active ? `Враги +15% · ${countdown}с` : `Помехи через ${countdown}с`;
    case 'act2_sun_shard':
      return 'Сапёры и Нестабильные +18%';
    case 'act2_cyber_necropolis':
      return 'Ускоренный рой (+12%)';
    case 'act2_gravity_pit':
      return active ? `Стяжка врагов · ${countdown}с` : `Воронка через ${countdown}с`;
    case 'act2_titan_forge':
      return 'Тяжёлые враги +15% ОЗ';
    case 'act2_echo_nebula':
      return 'Эхо вверху · −20% урона';
    case 'act2_inquisition':
      return `Барьер врагов −25% · Линия ${laneNum} (${countdown}с)`;
    case 'act2_quantum_seam':
      return active ? `Враги +15% · ${countdown}с` : `Сдвиг через ${countdown}с`;
    case 'act2_supernova':
      return `Сбой турелей через ${countdown}с`;
    case 'act2_swarm_bastion':
      return 'Живучий рой (+15% ОЗ)';
    case 'act2_shadow_labyrinth':
      return `Тень (темп −15%) · Линия ${laneNum} (${countdown}с)`;
    case 'act2_entropy_limit':
      return 'Враги +15% скор. / +12% урон';
    case 'act2_architect_gate':
      return active ? `Откат навыков −20% · ${countdown}с` : `Помехи через ${countdown}с`;
    case 'act2_singularity_source':
      return 'Враги +15% скор. / +10% урон';
    case 'act3_quantum_drift':
      return active ? `Враги +16% · ${countdown}с` : `Дрейф через ${countdown}с`;
    case 'act3_void_tides':
      return active ? `Враги +18% · ${countdown}с` : `Прилив через ${countdown}с`;
    case 'act3_tachyon_surge':
      return 'Враги +14% к скорости';
    case 'act3_null_field':
      return 'Враги +18% · Откат −15%';
    case 'act3_astral_mirror':
      return active ? `Помехи вверху −20% · ${countdown}с` : `Зеркало через ${countdown}с`;
    case 'act3_entropy_cascade':
      return 'Враги +15% ОЗ / +12% урон';
    case 'act3_eclipse_corona':
      return `Враги +20% · Линия ${laneNum} (${countdown}с)`;
    case 'act3_omega_nexus':
      return active ? `Враги +18% · ${countdown}с` : `Импульс через ${countdown}с`;
    case 'act3_reality_fracture':
      return active ? `Сдвиг линий · ${countdown}с` : `Излом через ${countdown}с`;
    case 'act3_beyond_horizon':
      return 'Враги +15% скор. / +12% ОЗ';
    case 'act4_abyss_rift':
      return `Враги +20% · Линия ${laneNum} (${countdown}с)`;
    case 'act4_astral_storm':
      return active ? `Враги +18% · ${countdown}с` : `Шторм через ${countdown}с`;
    case 'act4_collapse_field':
      return active ? `Сдвиг строя · ${countdown}с` : `Коллапс через ${countdown}с`;
    case 'act4_dark_forge':
      return 'Броня врагов +18% ОЗ';
    case 'act4_prism_horizon':
      return active ? `Овердрайв −35% · ${countdown}с` : `Помехи через ${countdown}с`;
    case 'act4_pulsar_ring':
      return active ? `Откат навыков −20% · ${countdown}с` : `Пульсар через ${countdown}с`;
    case 'act4_eternity_edge':
      return `Темп −15% · Линия ${laneNum} (${countdown}с)`;
    case 'act4_crimson_nebula':
      return active ? `Враги +18% скор. / +12% урон · ${countdown}с` : `Туманность через ${countdown}с`;
    case 'act4_supernova_throne':
      return `Сбой турелей через ${countdown}с`;
    case 'act4_eternal_nexus':
      return 'Враги +15% скор. / +12% урон';
    case 'act4_astral_monolith':
      return `Броня +18% · Темп −15% Л.${laneNum}`;
    case 'act4_rift_heart':
      return 'Враги +15% скор. / +12% ОЗ и урон';
    default:
      return `Опасная линия ${laneNum} (${countdown}с)`;
  }
}

/**
 * Плавный множитель ОЗ Боссов по всем 60 секторам (от ×1.65 до ×2.24),
 * откалиброванный под бой 35–50 сек со средним оружием Кузницы на каждом этапе.
 */
export function getCampaignBossHpMult(sectorId: number): number {
  const s = Math.max(1, Math.min(TOTAL_CAMPAIGN_SECTORS, sectorId));
  // Smooth calibrated curve:
  // - Act 1 (S1–S10): ~35–50s BaseTTK with honest Act 1 weapons & 25–45% meta
  // - Acts 2–5 (S11–S50): smooth ramp from ~45s to ~65–80s as meta approaches 100%
  // - Acts 6–10 (S51–S100): ~90–140s BaseTTK with 100% MAX meta & Act 6–10 weapons
  if (s <= 10) {
    return Number((0.98 + (s - 1) * 0.098).toFixed(3)); // 0.98 -> 1.862
  }
  if (s <= 50) {
    const t = (s - 10) / 40;
    return Number((1.865 + Math.pow(t, 1.15) * 3.05).toFixed(3)); // 1.865 -> 4.915
  }
  if (s <= 70) {
    const t = (s - 50) / 20;
    return Number((4.915 + t * 2.45).toFixed(3)); // 4.915 -> 7.365
  }
  const t = (s - 70) / 30;
  return Number((7.365 + t * 4.15).toFixed(3)); // 7.365 -> 11.515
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
