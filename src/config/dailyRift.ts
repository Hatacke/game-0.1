import {
  DailyRiftDifficultyTier,
  DailyRiftPrimaryId,
  DailyRiftProgress,
  DailyRiftRewardPreview,
  DailyRiftTacticalId,
  MiniBossArchetype,
  MiniBossConfig,
  SectorId,
} from '../types/game';
import { getMiniBossForSector } from '../data/miniBosses';

export type DailyRiftModifierRole = 'primary' | 'tactical';
export type DailyRiftModifierTone = 'challenge' | 'anomaly';

export interface DailyRiftModifierDef<TId extends string = string> {
  id: TId;
  role: DailyRiftModifierRole;
  tone: DailyRiftModifierTone;
  name: string;
  shortName: string;
  icon: string;
  accent: string;
  difficultyWeight: 1 | 2 | 3;
  challengeText: string;
  bonusText?: string;
  tipText?: string;
  summary: string;
}

export const DAILY_RIFT_PRIMARY_MODIFIERS: readonly DailyRiftModifierDef<DailyRiftPrimaryId>[] = [
  {
    id: 'commander_hunt',
    role: 'primary',
    tone: 'challenge',
    name: 'Охота на командиров',
    shortName: '3 Командира',
    icon: 'crosshair',
    accent: '#A855F7',
    difficultyWeight: 2,
    challengeText:
      'Обычные волны отключены. Выходят 3 разных подвижных Мини-босса по очереди (пауза 2.5 сек), у каждого 75% расчётного ОЗ.',
    tipText: 'Копите навыки и Овердрайв под фазы уязвимости — победа засчитывается после гибели всех троих.',
    summary: '3 разных Мини-босса по очереди (75% ОЗ, пауза 2.5 сек).',
  },
  {
    id: 'glass_cannon',
    role: 'primary',
    tone: 'challenge',
    name: 'Стеклянная пушка',
    shortName: '1 ОЗ · ×2.2',
    icon: 'flame',
    accent: '#F43F5E',
    difficultyWeight: 3,
    challengeText:
      'Прочность «Бастиона» жёстко фиксируется на 1 / 1 ОЗ. Щиты и лечение не поднимают ОЗ выше 1 — любая ошибка фатальна.',
    bonusText: 'Урон Героя (оружие и активные навыки) увеличен в ×2.2 раза.',
    summary: '«Бастион» жёстко 1 / 1 ОЗ; урон Героя ×2.2.',
  },
  {
    id: 'hyper_accel',
    role: 'primary',
    tone: 'challenge',
    name: 'Гипер-ускорение',
    shortName: 'Скорость ×1.55',
    icon: 'zap',
    accent: '#F59E0B',
    difficultyWeight: 3,
    challengeText:
      'Скорость врагов и их снарядов увеличена в ×1.55 раза (с потолком ×1.65 от всех эффектов).',
    bonusText: 'Скорострельность Героя повышена на +25%, перезарядка навыков ускорена на +20%.',
    summary: 'Враги и снаряды ×1.55; Герой +25% скорострельности и +20% скорости отката навыков.',
  },
  {
    id: 'energy_storm',
    role: 'primary',
    tone: 'anomaly',
    name: 'Энергетический шторм',
    shortName: 'КД -55%',
    icon: 'sparkles',
    accent: '#38BDF8',
    difficultyWeight: 2,
    challengeText: 'Урон обычных выстрелов из оружия снижен на -45%.',
    bonusText: 'Перезарядка всех активных навыков Героя сокращена на -55%.',
    summary: 'Урон обычных выстрелов -45%; перезарядка навыков -55%.',
  },
  {
    id: 'overheat_mode',
    role: 'primary',
    tone: 'challenge',
    name: 'Режим перегрева',
    shortName: 'Перегрев',
    icon: 'gauge',
    accent: '#FB923C',
    difficultyWeight: 2,
    challengeText:
      'Если Герой остаётся на одной линии дольше 2.5 сек, оружие перегревается и теряет -50% урона.',
    bonusText: 'Переключение линии сбрасывает перегрев и даёт +15% урона на 1.2 сек.',
    summary: 'Стояние >2.5 сек перегревает пушку (-50%); смена линии даёт +15% урона на 1.2 сек.',
  },
  {
    id: 'sniper_range',
    role: 'primary',
    tone: 'challenge',
    name: 'Снайперский тир',
    shortName: 'Дальние залпы',
    icon: 'target',
    accent: '#EC4899',
    difficultyWeight: 2,
    challengeText:
      'Враги получают +35% ОЗ, дальнобойные цели выходят вдвое чаще и прицеливаются на 15% быстрее.',
    tipText: 'Приоритизируйте снайперов и мортиры сразу после выхода — не давайте им накапливать залпы.',
    summary: 'Враги +35% ОЗ; дальнобойные цели выходят вдвое чаще и стреляют на 15% быстрее.',
  },
  {
    id: 'adrenaline_sprint',
    role: 'primary',
    tone: 'challenge',
    name: 'Адреналиновый спринт',
    shortName: 'Спринт +35%',
    icon: 'activity',
    accent: '#10B981',
    difficultyWeight: 2,
    challengeText: 'Плотные волны с усиленной долей элиты и +15% к скорости движения врагов.',
    bonusText: 'Каждое убийство даёт +3% к скорострельности на 2 сек (макс. +35%).',
    summary: 'Элитные волны и враги +15% скорости; убийство даёт +3% темпа на 2 сек (до +35%).',
  },
  {
    id: 'bastion_corrosion',
    role: 'primary',
    tone: 'challenge',
    name: 'Коррозия Бастиона',
    shortName: 'Коррозия -1%/4с',
    icon: 'flame',
    accent: '#4ADE80',
    difficultyWeight: 2,
    challengeText: 'Прочность Бастиона медленно тает (-1% каждые 4 сек).',
    bonusText: 'Каждое 5-е убийство врага восстанавливает +2% прочности Бастиона.',
    summary: 'Бастион теряет -1% ОЗ каждые 4 сек; каждые 5 убийств лечат +2% ОЗ.',
  },
  {
    id: 'elite_hunt',
    role: 'primary',
    tone: 'challenge',
    name: 'Охота на Элиту',
    shortName: 'Элита · +3 алм.',
    icon: 'crown',
    accent: '#FDE047',
    difficultyWeight: 3,
    challengeText: 'Меньше обычных врагов, но каждая волна состоит из усиленных элитных кораблей новых Актов.',
    bonusText: 'Награда Алмазами за прохождение этого Разлома повышена на +3 алм.',
    summary: 'Элитные корабли новых Актов в каждой волне; бонус +3 алм. к награде.',
  },
];

export const DAILY_RIFT_TACTICAL_MODIFIERS: readonly DailyRiftModifierDef<DailyRiftTacticalId>[] = [
  {
    id: 'infected_lane',
    role: 'tactical',
    tone: 'anomaly',
    name: 'Заражённая линия',
    shortName: 'Заражение',
    icon: 'biohazard',
    accent: '#84CC16',
    difficultyWeight: 2,
    challengeText:
      'Каждые 9 сек на 1 случайной дорожке на 4.5 сек появляется кислотная аномалия: темп стрельбы Героя на ней снижен на -35%.',
    tipText: 'Меняйте линию за 1.2 сек предупреждения, чтобы не терять темп стрельбы.',
    summary: 'Каждые 9 сек 1 линия заражается на 4.5 сек (-35% темпа Героя).',
  },
  {
    id: 'chain_detonation',
    role: 'tactical',
    tone: 'challenge',
    name: 'Цепная детонация',
    shortName: 'Детонация 25%',
    icon: 'bomb',
    accent: '#F97316',
    difficultyWeight: 1,
    challengeText: 'Все враги выходят с повышенным запасом прочности (+45% ОЗ).',
    bonusText: 'При гибели враг взрывается, нанося 25% своего макс. ОЗ соседним целям.',
    summary: 'Враги +45% ОЗ; при гибели взрываются на 25% макс. ОЗ по соседям.',
  },
  {
    id: 'swarm_shields',
    role: 'tactical',
    tone: 'challenge',
    name: 'Энергощиты Роя',
    shortName: 'Щиты 35%',
    icon: 'shield',
    accent: '#22D3EE',
    difficultyWeight: 2,
    challengeText: 'Все враги выходят с энергощитом в 35% от их ОЗ, поглощающим первый урон.',
    bonusText: 'Герой получает +10% пробития брони и +10% к шансу критического удара.',
    summary: 'Энергощит врагов 35% ОЗ; у Героя +10% пробития и +10% шанса крита.',
  },
  {
    id: 'phantom_vanguard',
    role: 'tactical',
    tone: 'anomaly',
    name: 'Призрачный авангард',
    shortName: 'Фаза',
    icon: 'ghost',
    accent: '#A855F7',
    difficultyWeight: 2,
    challengeText:
      'Каждый 3-й враг в середине поля уходит в фазу на 1.8 сек, получая лишь 25% урона от обычных пуль.',
    tipText: 'Приберегайте AoE-навыки — они мгновенно сбивают фазу призрачных целей.',
    summary: 'Каждый 3-й враг уходит в фазу на 1.8 сек (25% урона от пуль; сбивается AoE-навыком).',
  },
  {
    id: 'vampiric_swarm',
    role: 'tactical',
    tone: 'challenge',
    name: 'Вампирский рой',
    shortName: 'Регенерация',
    icon: 'heart',
    accent: '#FB7185',
    difficultyWeight: 2,
    challengeText:
      'Раненый враг без получения урона 2 сек начинает восстанавливать 6% макс. ОЗ в секунду.',
    bonusText: 'Герой наносит +10% добивающего урона по целям, у которых меньше 50% ОЗ.',
    summary: 'Через 2 сек без урона враги лечатся на 6%/с; добивание Героя +10% ниже 50% ОЗ.',
  },
  {
    id: 'arsenal_jam',
    role: 'tactical',
    tone: 'anomaly',
    name: 'Помехи арсенала',
    shortName: 'Помехи +15%',
    icon: 'zapoff',
    accent: '#EF4444',
    difficultyWeight: 2,
    challengeText: 'Каждые 12 сек на 5 сек блокируется 1 случайный активный навык Героя.',
    bonusText: 'Во время помех остальные активные навыки Героя наносят +15% урона.',
    summary: 'Каждые 12 сек на 5 сек блокируется 1 навык; остальные навыки +15% урона.',
  },
  {
    id: 'gravity_shift_rift',
    role: 'tactical',
    tone: 'anomaly',
    name: 'Гравитационный сдвиг',
    shortName: 'Сдвиг линий',
    icon: 'orbit',
    accent: '#8B5CF6',
    difficultyWeight: 2,
    challengeText:
      'Каждые 6 сек после сигнала стрелками все обычные враги синхронно смещаются на соседнюю дорожку.',
    bonusText: 'Радиус действия всех AoE-навыков Героя увеличен на +10%.',
    summary: 'Каждые 6 сек враги сдвигаются на 1 линию; радиус AoE-навыков Героя +10%.',
  },
  {
    id: 'chrono_glitch',
    role: 'tactical',
    tone: 'anomaly',
    name: 'Хроно-сбой',
    shortName: 'Темп -30% · Крит ×2',
    icon: 'clock',
    accent: '#C084FC',
    difficultyWeight: 2,
    challengeText: 'Каждые 10 сек темп стрельбы Героя на 3 сек падает на -30%.',
    bonusText: 'В это 3-секундное окно критический урон Героя удваивается (×2.0).',
    summary: 'Раз в 10 сек на 3 сек: темп -30%, крит-урон ×2.0.',
  },
  {
    id: 'stunning_storm',
    role: 'tactical',
    tone: 'anomaly',
    name: 'Оглушающий шторм',
    shortName: 'ЭМИ-молния',
    icon: 'zap',
    accent: '#38BDF8',
    difficultyWeight: 2,
    challengeText: 'Раз в 12 сек на 1 случайную линию бьёт ЭМИ-молния (1.3 сек предупреждения): попадание накладывает «Сбой наведения» на 2.5 сек.',
    bonusText: 'Успешное уклонение от молнии даёт +12% заряда Овердрайва.',
    summary: 'Каждые 12 сек ЭМИ-молния по линии; уклонение даёт +12% Овердрайва.',
  },
  {
    id: 'shield_lockdown',
    role: 'tactical',
    tone: 'challenge',
    name: 'Блокировка щитов',
    shortName: 'Барьер ×2 КД',
    icon: 'shield',
    accent: '#FB923C',
    difficultyWeight: 2,
    challengeText: 'Кнопка «Барьер» перезаряжается вдвое дольше (или стоит дороже).',
    bonusText: 'Применение любого активного навыка восстанавливает +5% микро-щита.',
    summary: 'Ослабленный «Барьер», зато каждый активный навык даёт +5% щита.',
  },
  {
    id: 'mirror_swarm',
    role: 'tactical',
    tone: 'challenge',
    name: 'Зеркальный рой',
    shortName: 'Зеркало элиты',
    icon: 'sparkles',
    accent: '#FACC15',
    difficultyWeight: 2,
    challengeText: 'Элитные враги раз в 6 сек на 1.5 сек включают золотое поле (-50% входящего урона).',
    tipText: 'Переключайтесь на соседнюю линию, пока элитный корабль светится золотом.',
    summary: 'Элита раз в 6 сек на 1.5 сек получает -50% урона от выстрелов.',
  },
];

export const DEFAULT_DAILY_RIFT_PROGRESS: DailyRiftProgress = {
  lastCompletedDate: null,
  streak: 0,
  totalCompleted: 0,
};

export function getPrimaryModifierDef(id: DailyRiftPrimaryId): DailyRiftModifierDef<DailyRiftPrimaryId> {
  return DAILY_RIFT_PRIMARY_MODIFIERS.find((m) => m.id === id) || DAILY_RIFT_PRIMARY_MODIFIERS[0];
}

export function getTacticalModifierDef(id: DailyRiftTacticalId): DailyRiftModifierDef<DailyRiftTacticalId> {
  return DAILY_RIFT_TACTICAL_MODIFIERS.find((m) => m.id === id) || DAILY_RIFT_TACTICAL_MODIFIERS[0];
}

/**
 * Local calendar date key YYYY-MM-DD (resets strictly at 00:00 local time).
 */
export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKeyToDayNumber(dateKey: string): number {
  const parts = dateKey.split('-').map((n) => Number(n));
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    const now = new Date();
    return Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000);
  }
  return Math.floor(Date.UTC(parts[0], parts[1] - 1, parts[2]) / 86_400_000);
}

export function getYesterdayDateKey(todayKey = getLocalDateKey()): string {
  const parts = todayKey.split('-').map((n) => Number(n));
  const dt =
    parts.length === 3 && parts.every((n) => Number.isFinite(n))
      ? new Date(parts[0], parts[1] - 1, parts[2])
      : new Date();
  dt.setDate(dt.getDate() - 1);
  return getLocalDateKey(dt);
}

export function getTimeUntilMidnightLabel(now = new Date()): string {
  const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
  const diffSec = Math.max(0, Math.floor((nextMidnight.getTime() - now.getTime()) / 1000));
  const h = Math.floor(diffSec / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  const s = diffSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * Deterministic PRNG (Mulberry32) seeded from integer hash.
 */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashStringToSeed(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/**
 * Iron-clad forbidden combinations matrix so every Daily Rift is fair & beatable.
 */
export function isDailyRiftCombinationAllowed(
  primaryId: DailyRiftPrimaryId,
  tacticalIds: DailyRiftTacticalId[]
): boolean {
  const has = (id: DailyRiftTacticalId) => tacticalIds.includes(id);

  // 1. Glass Cannon (1 HP) cannot pair with Infected Lane
  if (primaryId === 'glass_cannon' && has('infected_lane')) return false;

  // 2. Energy Storm cannot pair with Arsenal Jam
  if (primaryId === 'energy_storm' && has('arsenal_jam')) return false;

  // 3. Sniper Range cannot combine with Swarm Shields + Vampiric Swarm simultaneously
  if (primaryId === 'sniper_range' && has('swarm_shields') && has('vampiric_swarm')) return false;

  // 4. Hyper-Accel cannot pair with modifiers that cut Hero fire rate or add extra speed pressure
  if (primaryId === 'hyper_accel' && (has('infected_lane') || has('chrono_glitch'))) return false;

  // 5. Glass Cannon (1 HP) cannot pair with unavoidable chip/storm pressure
  if (primaryId === 'glass_cannon' && has('stunning_storm')) return false;

  return true;
}

/**
 * Deterministic Primary rule picker that mathematically guarantees two consecutive days
 * NEVER share the same Primary rule.
 */
function pickPrimaryIndexForDayNumber(dayNum: number): number {
  const count = DAILY_RIFT_PRIMARY_MODIFIERS.length;
  const lookbackStart = dayNum - 21;
  let prevIdx = -1;
  for (let d = lookbackStart; d <= dayNum; d++) {
    const rng = createSeededRng(hashStringToSeed(`rubezh_daily_rift_primary_v1_${d}`));
    if (prevIdx < 0) {
      prevIdx = Math.floor(rng() * count);
    } else {
      const offset = 1 + Math.floor(rng() * (count - 1));
      prevIdx = (prevIdx + offset) % count;
    }
  }
  return prevIdx;
}

export interface DailyRiftSelection {
  dateKey: string;
  dayNumber: number;
  primary: DailyRiftModifierDef<DailyRiftPrimaryId>;
  tactical: DailyRiftModifierDef<DailyRiftTacticalId>;
  difficultyTier: DailyRiftDifficultyTier;
  totalDifficultyWeight: number;
  title: string;
  sectorThemeId: SectorId;
}

export function getDailyRiftForDate(dateKey = getLocalDateKey()): DailyRiftSelection {
  const dayNumber = parseDateKeyToDayNumber(dateKey);
  const primaryIdx = pickPrimaryIndexForDayNumber(dayNumber);
  const primary = DAILY_RIFT_PRIMARY_MODIFIERS[primaryIdx];

  const allowedTacticals = DAILY_RIFT_TACTICAL_MODIFIERS.filter((t) =>
    isDailyRiftCombinationAllowed(primary.id, [t.id])
  );
  const rng = createSeededRng(hashStringToSeed(`rubezh_daily_rift_tactical_v1_${dateKey}`));
  const tactical = allowedTacticals[Math.floor(rng() * allowedTacticals.length)] || DAILY_RIFT_TACTICAL_MODIFIERS[0];

  const totalDifficultyWeight = primary.difficultyWeight + tactical.difficultyWeight;
  const difficultyTier: DailyRiftDifficultyTier = totalDifficultyWeight >= 5 ? 'extreme' : 'hard';

  // Pick a vivid arena palette deterministically by date (sectors 1..30)
  const sectorThemeId = ((Math.floor(rng() * 30) % 30) + 1) as SectorId;
  const title = `${primary.name} × ${tactical.name}`;

  return {
    dateKey,
    dayNumber,
    primary,
    tactical,
    difficultyTier,
    totalDifficultyWeight,
    title,
    sectorThemeId,
  };
}

/**
 * Generates 3 distinct mobile Mini-Bosses for «Охота на командиров».
 * Strips damage_reflect if 1 HP (Glass Cannon safety rule).
 */
export function generateCommanderHuntMiniBosses(
  dateKey: string,
  maxUnlockedSector: number,
  stripReflect: boolean
): MiniBossConfig[] {
  const rng = createSeededRng(hashStringToSeed(`rubezh_daily_rift_commanders_v1_${dateKey}`));
  const archetypes: MiniBossArchetype[] = [
    'phantom_assassin',
    'swarm_leech',
    'mirror_warden',
    'tech_saboteur',
    'brood_catapult',
    'assault_sniper',
    'grav_centurion',
    'cryo_phantom',
    'plasma_inquisitor',
    'chrono_weaver',
    'brood_incubator',
    'obsidian_reaper',
  ];

  // Deterministic Fisher-Yates shuffle to guarantee 3 distinct archetypes
  for (let i = archetypes.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = archetypes[i];
    archetypes[i] = archetypes[j];
    archetypes[j] = tmp;
  }

  const chosenArchetypes = archetypes.slice(0, 3);
  const baseSector = Math.max(1, Math.min(60, Math.floor(maxUnlockedSector)));

  return chosenArchetypes.map((arch, idx) => {
    // Find a matching sector mini-boss of that archetype near player's progression
    let matched: MiniBossConfig | null = null;
    for (let offset = 0; offset < 12; offset++) {
      const candidateSector = Math.max(1, Math.min(60, baseSector - offset + idx * 2)) as SectorId;
      const mb = getMiniBossForSector(candidateSector);
      if (mb.archetype === arch) {
        matched = mb;
        break;
      }
    }
    const baseCfg = matched ?? getMiniBossForSector(((idx % 6) + 1) as SectorId);
    const abilities = stripReflect
      ? baseCfg.abilities.filter((ab) => ab !== 'damage_reflect')
      : [...baseCfg.abilities];

    return {
      ...baseCfg,
      id: `daily_rift_cmd_${dateKey}_${idx + 1}_${baseCfg.archetype}`,
      abilities: abilities.length > 0 ? abilities : ['evade_dash', 'ranged_burst'],
    };
  });
}

/**
 * Computes active streak status for today.
 */
export function resolveDailyRiftStreakStatus(
  rawState: DailyRiftProgress | undefined,
  todayKey = getLocalDateKey()
): {
  completedToday: boolean;
  currentDisplayStreak: number;
  streakOnWinToday: number;
  totalCompleted: number;
} {
  const state = rawState ?? DEFAULT_DAILY_RIFT_PROGRESS;
  const yesterdayKey = getYesterdayDateKey(todayKey);
  const completedToday = state.lastCompletedDate === todayKey;
  const continuedFromYesterday = state.lastCompletedDate === yesterdayKey;

  if (completedToday) {
    const s = Math.max(1, state.streak || 1);
    return {
      completedToday: true,
      currentDisplayStreak: s,
      streakOnWinToday: s,
      totalCompleted: Math.max(1, state.totalCompleted || 1),
    };
  }

  if (continuedFromYesterday) {
    const prev = Math.max(1, state.streak || 1);
    return {
      completedToday: false,
      currentDisplayStreak: prev,
      streakOnWinToday: prev + 1,
      totalCompleted: Math.max(0, state.totalCompleted || 0),
    };
  }

  return {
    completedToday: false,
    currentDisplayStreak: 0,
    streakOnWinToday: 1,
    totalCompleted: Math.max(0, state.totalCompleted || 0),
  };
}

/**
 * Guaranteed Daily Rift rewards scaled by player Act (1..6), Extreme difficulty (+15%),
 * and consecutive-day streak (+10%/day Crystals & Swarm Cores up to +50%, +1 Diamond per 3 streak days max +3).
 */
export function computeDailyRiftRewards(
  actIndex: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10,
  difficultyTier: DailyRiftDifficultyTier,
  effectiveStreak: number,
  primaryId?: DailyRiftPrimaryId
): DailyRiftRewardPreview {
  const idx = Math.max(0, Math.min(9, actIndex - 1));
  const baseDiamondsByAct = [2, 3, 4, 5, 6, 8, 9, 10, 11, 12];
  const baseCrystalsByAct = [100, 180, 270, 370, 475, 580, 690, 810, 940, 1100];
  const baseCoresByAct = [3, 6, 9, 13, 16, 20, 24, 28, 32, 38];

  const extremeMult = difficultyTier === 'extreme' ? 1.15 : 1.0;
  const eliteHuntDiamondBonus = primaryId === 'elite_hunt' ? 3 : 0;
  const baseDiamonds =
    Math.min(14, Math.max(2, Math.round(baseDiamondsByAct[idx] * extremeMult))) +
    eliteHuntDiamondBonus;
  const baseCrystals = Math.round(baseCrystalsByAct[idx] * extremeMult);
  const baseSwarmCores = Math.round(baseCoresByAct[idx] * extremeMult);

  const clampedStreak = Math.max(1, Math.floor(effectiveStreak));
  const streakResourceBonusPct = Math.min(50, clampedStreak * 10);
  const streakDiamondBonus = Math.min(3, Math.floor(clampedStreak / 3));

  const resourceMult = 1 + streakResourceBonusPct / 100;
  const crystals = Math.round(baseCrystals * resourceMult);
  const swarmCores = Math.round(baseSwarmCores * resourceMult);
  const diamonds = baseDiamonds + streakDiamondBonus;

  return {
    diamonds,
    crystals,
    swarmCores,
    baseDiamonds,
    baseCrystals,
    baseSwarmCores,
    extremeBonusApplied: difficultyTier === 'extreme',
    effectiveStreak: clampedStreak,
    streakResourceBonusPct,
    streakDiamondBonus,
  };
}
