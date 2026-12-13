import {
  DailyQuestId,
  DailyQuestProgressItem,
  DailyQuestsState,
  MissionOutcome,
} from '../types/game';

export type DailyQuestIcon =
  | 'crosshair'
  | 'shieldCheck'
  | 'trophy'
  | 'star'
  | 'gem'
  | 'bomb'
  | 'zap'
  | 'sparkles'
  | 'crown';

export interface DailyQuestDef {
  id: DailyQuestId;
  category: string;
  title: string;
  description: string;
  target: number;
  crystalReward: number;
  accentColor: string;
  icon: DailyQuestIcon;
  getOutcomeDelta: (outcome: MissionOutcome) => number;
}

export const DAILY_ALL_CLEAR_BONUS = 15;
export const DAILY_ALL_CLEAR_DIAMONDS = 5;

export const DAILY_QUEST_POOL: DailyQuestDef[] = [
  {
    id: 'kill_50',
    category: 'kills',
    title: 'Уничтожить 50 врагов',
    description: 'Сбейте 50 машин Роя в любых миссиях за сегодня.',
    target: 50,
    crystalReward: 12,
    accentColor: '#2DD4BF',
    icon: 'crosshair',
    getOutcomeDelta: (o) => o.enemiesDefeated,
  },
  {
    id: 'kill_120',
    category: 'kills',
    title: 'Уничтожить 120 врагов',
    description: 'Сбейте 120 машин Роя в сумме за сегодняшние бои.',
    target: 120,
    crystalReward: 20,
    accentColor: '#FB7185',
    icon: 'crosshair',
    getOutcomeDelta: (o) => o.enemiesDefeated,
  },
  {
    id: 'flawless_win',
    category: 'flawless',
    title: 'Пройти миссию без потерь',
    description: 'Победите в любой миссии, не получив урона по ОЗ «Бастиона».',
    target: 1,
    crystalReward: 20,
    accentColor: '#34D399',
    icon: 'shieldCheck',
    getOutcomeDelta: (o) => (o.flawlessBastion ? 1 : 0),
  },
  {
    id: 'win_2_missions',
    category: 'wins',
    title: 'Победить в 2 миссиях',
    description: 'Успешно завершите 2 любые миссии кампании.',
    target: 2,
    crystalReward: 15,
    accentColor: '#38BDF8',
    icon: 'trophy',
    getOutcomeDelta: (o) => (o.victory ? 1 : 0),
  },
  {
    id: 'three_stars',
    category: 'stars',
    title: 'Оборона на 3 звезды',
    description: 'Завершите любую миссию с рейтингом 3 звезды (80%+ ОЗ ядра).',
    target: 1,
    crystalReward: 18,
    accentColor: '#FBBF24',
    icon: 'star',
    getOutcomeDelta: (o) => (o.victory && o.stars >= 3 ? 1 : 0),
  },
  {
    id: 'break_crystals_5',
    category: 'crystals',
    title: 'Разбить 5 энергокристаллов',
    description: 'Уничтожьте 5 энергокристаллов на поле боя.',
    target: 5,
    crystalReward: 12,
    accentColor: '#22D3EE',
    icon: 'gem',
    getOutcomeDelta: (o) => o.crystalsDestroyed,
  },
  {
    id: 'defuse_sappers_6',
    category: 'sappers',
    title: 'Обезвредить 6 сапёров',
    description: 'Уничтожьте 6 дронов-сапёров до их подрыва у «Бастиона».',
    target: 6,
    crystalReward: 15,
    accentColor: '#F43F5E',
    icon: 'bomb',
    getOutcomeDelta: (o) => o.sappersDefused,
  },
  {
    id: 'use_overdrive_2',
    category: 'overdrive',
    title: 'Активировать Овердрайв 2 раза',
    description: 'Запустите «Овердрайв ядра» на 100% заряда дважды.',
    target: 2,
    crystalReward: 15,
    accentColor: '#FDE047',
    icon: 'zap',
    getOutcomeDelta: (o) => o.overdrivesUsed,
  },
  {
    id: 'use_skills_6',
    category: 'skills',
    title: 'Применить навыки 6 раз',
    description: 'Используйте активные навыки героя 6 раз в бою.',
    target: 6,
    crystalReward: 12,
    accentColor: '#A78BFA',
    icon: 'sparkles',
    getOutcomeDelta: (o) => o.skillsUsed,
  },
  {
    id: 'defeat_boss_1',
    category: 'boss',
    title: 'Победить босса сектора',
    description: 'Сокрушите любого финального босса в 4-й миссии сектора.',
    target: 1,
    crystalReward: 22,
    accentColor: '#E879F9',
    icon: 'crown',
    getOutcomeDelta: (o) => (o.bossDefeated ? 1 : 0),
  },
];

export function getDailyQuestDef(id: DailyQuestId): DailyQuestDef | undefined {
  return DAILY_QUEST_POOL.find((q) => q.id === id);
}

export function getTodayDateKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTimeUntilNextDayLabel(now: Date = new Date()): string {
  const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0);
  const diffMs = Math.max(0, nextMidnight.getTime() - now.getTime());
  const totalMin = Math.floor(diffMs / 60000);
  const hours = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  return `${String(hours).padStart(2, '0')}ч ${String(mins).padStart(2, '0')}м`;
}

// Deterministic hash + Mulberry32 PRNG keyed by YYYY-MM-DD so all 3 daily quests stay consistent all day
function hashDateKey(dateKey: string): number {
  let h = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    h ^= dateKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateDailyQuestsForDate(dateKey: string): DailyQuestsState {
  const rand = mulberry32(hashDateKey(`rubezh_daily_${dateKey}`));
  const shuffled = [...DAILY_QUEST_POOL];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  const picked: DailyQuestProgressItem[] = [];
  const usedCategories = new Set<string>();
  for (const def of shuffled) {
    if (usedCategories.has(def.category)) continue;
    usedCategories.add(def.category);
    picked.push({
      questId: def.id,
      progress: 0,
      claimed: false,
    });
    if (picked.length === 3) break;
  }

  return {
    dateKey,
    quests: picked,
    bonusClaimed: false,
  };
}

export function syncDailyQuests(
  existing: DailyQuestsState | undefined,
  now: Date = new Date()
): DailyQuestsState {
  const todayKey = getTodayDateKey(now);
  if (
    !existing ||
    existing.dateKey !== todayKey ||
    !Array.isArray(existing.quests) ||
    existing.quests.length !== 3 ||
    existing.quests.some((q) => !getDailyQuestDef(q.questId))
  ) {
    return generateDailyQuestsForDate(todayKey);
  }

  return {
    dateKey: todayKey,
    quests: existing.quests.map((q) => ({
      questId: q.questId,
      progress: typeof q.progress === 'number' ? Math.max(0, q.progress) : 0,
      claimed: Boolean(q.claimed),
    })),
    bonusClaimed: Boolean(existing.bonusClaimed),
  };
}

export function applyOutcomeToDailyQuests(
  state: DailyQuestsState,
  outcome: MissionOutcome
): DailyQuestsState {
  const synced = syncDailyQuests(state);
  return {
    ...synced,
    quests: synced.quests.map((item) => {
      const def = getDailyQuestDef(item.questId);
      if (!def || item.claimed) return item;
      const delta = def.getOutcomeDelta(outcome);
      if (delta <= 0) return item;
      return {
        ...item,
        progress: Math.min(def.target, item.progress + delta),
      };
    }),
  };
}

export interface DailyQuestSummary {
  completedCount: number;
  unclaimedCount: number;
  allCompleted: boolean;
  bonusReady: boolean;
}

export function getDailyQuestsSummary(state: DailyQuestsState): DailyQuestSummary {
  let completedCount = 0;
  let unclaimedCount = 0;

  for (const item of state.quests) {
    const def = getDailyQuestDef(item.questId);
    if (!def) continue;
    const completed = item.progress >= def.target;
    if (completed) {
      completedCount += 1;
      if (!item.claimed) unclaimedCount += 1;
    }
  }

  const allCompleted = completedCount === state.quests.length && state.quests.length > 0;
  const bonusReady = allCompleted && !state.bonusClaimed;
  if (bonusReady) unclaimedCount += 1;

  return {
    completedCount,
    unclaimedCount,
    allCompleted,
    bonusReady,
  };
}
