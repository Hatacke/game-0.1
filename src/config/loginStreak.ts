import { LoginStreakState, PlayerProgress } from '../types/game';

export interface LoginStreakMilestoneDef {
  days: number;
  diamonds: number;
  title: string;
}

export interface LoginStreakDailyGift {
  dayNumber: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  title: string;
  alloy?: number;
  plasma?: number;
  crystals?: number;
  nanites?: number;
  techData?: number;
  swarmCores?: number;
}

export interface LoginStreakStatus {
  todayKey: string;
  yesterdayKey: string;
  claimedToday: boolean;
  isContinuingYesterday: boolean;
  streakBroken: boolean;
  effectiveDisplayStreak: number;
  nextStreakOnClaim: number;
  maxStreak: number;
  /** 0..6 index of today's card in the 7-day gift cycle */
  activeCycleDayIndex: number;
  /** Number of days already completed in the current 7-day cycle (0..7) */
  completedCycleDays: number;
  readyMilestones: LoginStreakMilestoneDef[];
  nextMilestone: LoginStreakMilestoneDef | null;
  daysUntilNextMilestone: number;
  nextMilestoneProgressRatio: number;
  hasAnyUnclaimed: boolean;
}

export const DEFAULT_LOGIN_STREAK: LoginStreakState = {
  currentStreak: 0,
  maxStreak: 0,
  lastClaimDate: null,
  claimedMilestones: [],
};

/**
 * Юбилейные вехи серии входов с единоразовыми наградами в Алмазах 💎.
 */
export const LOGIN_STREAK_MILESTONES: readonly LoginStreakMilestoneDef[] = [
  { days: 10, diamonds: 5, title: 'Декада дозора' },
  { days: 30, diamonds: 15, title: 'Месяц на рубеже' },
  { days: 50, diamonds: 25, title: 'Закалённый командир' },
  { days: 100, diamonds: 50, title: 'Центурион Разлома' },
  { days: 150, diamonds: 75, title: 'Ветеран сектора' },
  { days: 200, diamonds: 100, title: 'Оплот Цитадели' },
  { days: 250, diamonds: 125, title: 'Несокрушимый щит' },
  { days: 300, diamonds: 150, title: 'Страж горизонта' },
  { days: 500, diamonds: 250, title: 'Легенда Рубежа' },
] as const;

const VALID_MILESTONE_DAYS = new Set<number>(LOGIN_STREAK_MILESTONES.map((m) => m.days));
const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Локальная календарная дата в формате YYYY-MM-DD.
 */
export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Локальная календарная дата вчерашнего дня в формате YYYY-MM-DD.
 */
export function getYesterdayDateKey(date = new Date()): string {
  const prev = new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1);
  return getLocalDateKey(prev);
}

/**
 * Миллисекунды до наступления следующих локальных календарных суток (00:00:00).
 */
export function getMsUntilNextLocalDay(now = new Date()): number {
  const nextMidnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    0,
    0
  );
  return Math.max(0, nextMidnight.getTime() - now.getTime());
}

/**
 * Форматирование обратного отсчёта до нового дня: ЧЧ:ММ:СС.
 */
export function formatCountdownHMS(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * Склонение слова «день» на русском языке.
 */
export function formatDaysRussian(count: number): string {
  const n = Math.abs(Math.floor(count));
  const mod100 = n % 100;
  const mod10 = n % 10;
  if (mod100 >= 11 && mod100 <= 14) return 'дней';
  if (mod10 === 1) return 'день';
  if (mod10 >= 2 && mod10 <= 4) return 'дня';
  return 'дней';
}

/**
 * Безопасная санитизация поля loginStreak из localStorage / облака Firebase.
 */
export function sanitizeLoginStreak(raw: unknown): LoginStreakState {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_LOGIN_STREAK, claimedMilestones: [] };
  }
  const obj = raw as Record<string, unknown>;
  const currentStreak =
    typeof obj.currentStreak === 'number' && Number.isFinite(obj.currentStreak)
      ? Math.max(0, Math.floor(obj.currentStreak))
      : 0;
  const rawMax =
    typeof obj.maxStreak === 'number' && Number.isFinite(obj.maxStreak)
      ? Math.max(0, Math.floor(obj.maxStreak))
      : 0;
  const maxStreak = Math.max(currentStreak, rawMax);
  const lastClaimDate =
    typeof obj.lastClaimDate === 'string' && DATE_KEY_RE.test(obj.lastClaimDate)
      ? obj.lastClaimDate
      : null;
  const claimedMilestones = Array.isArray(obj.claimedMilestones)
    ? Array.from(
        new Set(
          obj.claimedMilestones
            .filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
            .map((v) => Math.floor(v))
            .filter((v) => VALID_MILESTONE_DAYS.has(v))
        )
      ).sort((a, b) => a - b)
    : [];

  return {
    currentStreak,
    maxStreak,
    lastClaimDate,
    claimedMilestones,
  };
}

function roundRewardAmount(raw: number): number {
  if (raw >= 100) return Math.round(raw / 10) * 10;
  if (raw >= 20) return Math.round(raw / 5) * 5;
  return Math.max(1, Math.round(raw));
}

function getDailyGiftScaleMultiplier(progress: PlayerProgress): {
  resourceScale: number;
  hqLevel: number;
} {
  const ccItem = (progress.base?.gridItems || []).find((i) => i.defId === 'command_center');
  const hqLevel = Math.max(
    1,
    Math.min(15, ccItem?.level || progress.base?.buildings?.command_center || 1)
  );
  // Акты кампании: каждые ~10 миссий открывается следующий Акт (0..9)
  const actTier = Math.max(0, Math.min(9, Math.floor((progress.unlockedMissionIndex || 0) / 10)));
  // Плавное масштабирование от Штаба и Акта: на старте (Штаб 1, Акт 1) = 1.00x, в эндгейме до 2.40x
  const resourceScale = Number(
    Math.min(2.4, 1 + (hqLevel - 1) * 0.06 + actTier * 0.06).toFixed(3)
  );
  return { resourceScale, hqLevel };
}

/**
 * Возвращает подарок для конкретного дня 7-дневного цикла (dayIndex = 0..6).
 * Масштабируется от уровня Штаба и прогресса по Актам, без Алмазов в обычные дни.
 */
export function getDailyLoginGift(
  dayIndex: number,
  progress: PlayerProgress
): LoginStreakDailyGift {
  const idx = ((Math.floor(dayIndex) % 7) + 7) % 7;
  const { resourceScale, hqLevel } = getDailyGiftScaleMultiplier(progress);

  switch (idx) {
    case 0:
      return {
        dayNumber: 1,
        title: 'Сплав',
        alloy: roundRewardAmount(250 * resourceScale),
      };
    case 1:
      return {
        dayNumber: 2,
        title: 'Плазма',
        plasma: roundRewardAmount(100 * resourceScale),
      };
    case 2:
      return {
        dayNumber: 3,
        title: 'Кристаллы',
        crystals: roundRewardAmount(50 * resourceScale),
      };
    case 3:
      return {
        dayNumber: 4,
        title: 'Наниты',
        nanites: roundRewardAmount(100 * resourceScale),
      };
    case 4:
      return {
        dayNumber: 5,
        title: 'Техноданные',
        techData: roundRewardAmount(120 * resourceScale),
      };
    case 5:
      return {
        dayNumber: 6,
        title: 'Сплав + Плазма',
        alloy: roundRewardAmount(400 * resourceScale),
        plasma: roundRewardAmount(150 * resourceScale),
      };
    default:
      return {
        dayNumber: 7,
        title: 'Ядра Роя + Кристаллы',
        swarmCores: 3 + Math.floor((hqLevel - 1) / 5),
        crystals: roundRewardAmount(100 * resourceScale),
      };
  }
}

/**
 * Все 7 карточек цикла подарков с учётом текущего масштаба игрока.
 */
export function getDailyLoginGiftCycle(progress: PlayerProgress): LoginStreakDailyGift[] {
  return [0, 1, 2, 3, 4, 5, 6].map((idx) => getDailyLoginGift(idx, progress));
}

/**
 * Полный вычисляемый статус серии входов на текущий момент локального времени.
 */
export function getLoginStreakStatus(
  rawState: LoginStreakState | undefined,
  now = new Date()
): LoginStreakStatus {
  const state = sanitizeLoginStreak(rawState);
  const todayKey = getLocalDateKey(now);
  const yesterdayKey = getYesterdayDateKey(now);

  const claimedToday = state.lastClaimDate === todayKey;
  const isContinuingYesterday = state.lastClaimDate === yesterdayKey;
  const streakBroken =
    !claimedToday && !isContinuingYesterday && state.lastClaimDate !== null && state.currentStreak > 0;

  const effectiveDisplayStreak =
    claimedToday || isContinuingYesterday ? state.currentStreak : 0;
  const nextStreakOnClaim = claimedToday
    ? state.currentStreak
    : isContinuingYesterday
      ? state.currentStreak + 1
      : 1;

  const activeCycleDayIndex = claimedToday
    ? Math.max(0, (state.currentStreak - 1) % 7)
    : Math.max(0, (nextStreakOnClaim - 1) % 7);

  const completedCycleDays = claimedToday
    ? ((state.currentStreak - 1) % 7) + 1
    : isContinuingYesterday
      ? state.currentStreak % 7
      : 0;

  // Вехи доступны к получению, если активная серия (или уже достигнутая серия) покрывает порог и веха ещё не забрана
  const milestoneCheckStreak = Math.max(effectiveDisplayStreak, state.maxStreak);
  const readyMilestones = LOGIN_STREAK_MILESTONES.filter(
    (m) => milestoneCheckStreak >= m.days && !state.claimedMilestones.includes(m.days)
  );

  // Ближайшая ещё не забранная будущая веха
  const nextMilestone =
    LOGIN_STREAK_MILESTONES.find(
      (m) => !state.claimedMilestones.includes(m.days) && m.days > effectiveDisplayStreak
    ) || null;

  const prevMilestoneDays = nextMilestone
    ? LOGIN_STREAK_MILESTONES.filter((m) => m.days < nextMilestone.days).reduce(
        (max, m) => Math.max(max, m.days),
        0
      )
    : 500;

  const daysUntilNextMilestone = nextMilestone
    ? Math.max(0, nextMilestone.days - effectiveDisplayStreak)
    : 0;

  const span = nextMilestone ? Math.max(1, nextMilestone.days - prevMilestoneDays) : 1;
  const nextMilestoneProgressRatio = nextMilestone
    ? Math.max(0, Math.min(1, (effectiveDisplayStreak - prevMilestoneDays) / span))
    : 1;

  return {
    todayKey,
    yesterdayKey,
    claimedToday,
    isContinuingYesterday,
    streakBroken,
    effectiveDisplayStreak,
    nextStreakOnClaim,
    maxStreak: state.maxStreak,
    activeCycleDayIndex,
    completedCycleDays,
    readyMilestones,
    nextMilestone,
    daysUntilNextMilestone,
    nextMilestoneProgressRatio,
    hasAnyUnclaimed: !claimedToday || readyMilestones.length > 0,
  };
}

/**
 * Забирает ежедневный подарок за сегодняшний день, обновляя currentStreak, maxStreak и lastClaimDate.
 */
export function claimDailyLoginGift(
  progress: PlayerProgress,
  now = new Date()
): {
  changed: boolean;
  nextProgress: PlayerProgress;
  gift: LoginStreakDailyGift | null;
  newStreak: number;
  unlockedMilestones: LoginStreakMilestoneDef[];
} {
  const prevState = sanitizeLoginStreak(progress.loginStreak);
  const todayKey = getLocalDateKey(now);
  const yesterdayKey = getYesterdayDateKey(now);

  if (prevState.lastClaimDate === todayKey) {
    return {
      changed: false,
      nextProgress: progress,
      gift: null,
      newStreak: prevState.currentStreak,
      unlockedMilestones: [],
    };
  }

  const newStreak = prevState.lastClaimDate === yesterdayKey ? prevState.currentStreak + 1 : 1;
  const newMaxStreak = Math.max(prevState.maxStreak, newStreak);
  const dayIndex = (newStreak - 1) % 7;
  const gift = getDailyLoginGift(dayIndex, progress);

  const unlockedMilestones = LOGIN_STREAK_MILESTONES.filter(
    (m) => newStreak >= m.days && !prevState.claimedMilestones.includes(m.days)
  );

  const nextLoginStreak: LoginStreakState = {
    currentStreak: newStreak,
    maxStreak: newMaxStreak,
    lastClaimDate: todayKey,
    claimedMilestones: [...prevState.claimedMilestones],
  };

  const alloyGain = gift.alloy || 0;
  const plasmaGain = gift.plasma || 0;
  const crystalsGain = gift.crystals || 0;
  const nanitesGain = gift.nanites || 0;
  const techDataGain = gift.techData || 0;
  const swarmCoresGain = gift.swarmCores || 0;

  const nextProgress: PlayerProgress = {
    ...progress,
    alloy: progress.alloy + alloyGain,
    plasma: (progress.plasma || 0) + plasmaGain,
    crystals: progress.crystals + crystalsGain,
    nanites: (progress.nanites || 0) + nanitesGain,
    techData: progress.techData + techDataGain,
    swarmCores: (progress.swarmCores || 0) + swarmCoresGain,
    loginStreak: nextLoginStreak,
    stats: {
      ...progress.stats,
      alloyCollectedTotal: progress.stats.alloyCollectedTotal + alloyGain,
      plasmaCollectedTotal: (progress.stats.plasmaCollectedTotal || 0) + plasmaGain,
      nanitesCollectedTotal: (progress.stats.nanitesCollectedTotal || 0) + nanitesGain,
      techDataCollectedTotal: progress.stats.techDataCollectedTotal + techDataGain,
    },
  };

  return {
    changed: true,
    nextProgress,
    gift,
    newStreak,
    unlockedMilestones,
  };
}

/**
 * Выдаёт юбилейную награду Алмазами за веху винстрика (строго один раз на аккаунт).
 */
export function claimLoginStreakMilestone(
  progress: PlayerProgress,
  milestoneDays: number
): {
  changed: boolean;
  nextProgress: PlayerProgress;
  milestone: LoginStreakMilestoneDef | null;
} {
  const milestone = LOGIN_STREAK_MILESTONES.find((m) => m.days === milestoneDays) || null;
  if (!milestone) {
    return { changed: false, nextProgress: progress, milestone: null };
  }

  const prevState = sanitizeLoginStreak(progress.loginStreak);
  if (prevState.claimedMilestones.includes(milestone.days)) {
    return { changed: false, nextProgress: progress, milestone: null };
  }

  const bestReached = Math.max(prevState.currentStreak, prevState.maxStreak);
  if (bestReached < milestone.days) {
    return { changed: false, nextProgress: progress, milestone: null };
  }

  const nextClaimed = [...prevState.claimedMilestones, milestone.days].sort((a, b) => a - b);

  const nextProgress: PlayerProgress = {
    ...progress,
    diamonds: (progress.diamonds || 0) + milestone.diamonds,
    loginStreak: {
      ...prevState,
      claimedMilestones: nextClaimed,
    },
  };

  return {
    changed: true,
    nextProgress,
    milestone,
  };
}

/**
 * Короткая читаемая сводка подарка дня для тостов и уведомлений.
 */
export function formatDailyGiftSummary(gift: LoginStreakDailyGift): string {
  const parts: string[] = [];
  if (gift.alloy) parts.push(`+${gift.alloy.toLocaleString('ru-RU')} Сплава`);
  if (gift.plasma) parts.push(`+${gift.plasma.toLocaleString('ru-RU')} Плазмы`);
  if (gift.crystals) parts.push(`+${gift.crystals.toLocaleString('ru-RU')} Кристаллов`);
  if (gift.nanites) parts.push(`+${gift.nanites.toLocaleString('ru-RU')} Нанитов`);
  if (gift.techData) parts.push(`+${gift.techData.toLocaleString('ru-RU')} Техноданных`);
  if (gift.swarmCores) parts.push(`+${gift.swarmCores} Ядер Роя`);
  return parts.join(' · ');
}
