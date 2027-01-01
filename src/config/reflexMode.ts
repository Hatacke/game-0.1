import { PlayerProgress, ReflexDailySprintState, ReflexLevelRecord, ReflexModeState } from '../types/game';

export const MAX_REFLEX_LEVEL = 100;

export const DEFAULT_REFLEX_MODE: ReflexModeState = {
  highestCompletedLevel: 0,
  claimedDiamondMilestones: [],
  levelRecords: {},
  dailySprint: {
    lastDate: '',
    streak: 0,
    bestRank: null,
    bestScore: 0,
    claimedDates: [],
  },
  expert8LBestScore: 0,
  expert8LClears: 0,
  totalPerfectDodges: 0,
  totalParries: 0,
  flawlessBossClears: 0,
};

export type ReflexTrialFormat =
  | 'standard'
  | 'sprinter_hunt'
  | 'sniper_range'
  | 'mini_assault'
  | 'boss'
  | 'daily_sprint'
  | 'expert_8l';

export interface ReflexArenaTheme {
  id: string;
  name: string;
  bgTop: string;
  bgBottom: string;
  gridTint: string;
  accent: string;
  starColor: string;
}

export const REFLEX_ARENA_THEMES: ReflexArenaTheme[] = [
  { id: 'orbital_dock', name: 'Орбитальный док', bgTop: '#060c1a', bgBottom: '#0a1628', gridTint: 'rgba(56,189,248,0.032)', accent: '#38bdf8', starColor: 'rgba(186,230,253,0.45)' },
  { id: 'solar_lens', name: 'Солнечная линза', bgTop: '#14081d', bgBottom: '#1c0c29', gridTint: 'rgba(217,70,239,0.032)', accent: '#d946ef', starColor: 'rgba(245,208,254,0.42)' },
  { id: 'corsair_deck', name: 'Корсарский док', bgTop: '#160d06', bgBottom: '#231308', gridTint: 'rgba(249,115,22,0.034)', accent: '#f97316', starColor: 'rgba(254,215,170,0.42)' },
  { id: 'zenith_rift', name: 'Разлом Зенита', bgTop: '#180710', bgBottom: '#101528', gridTint: 'rgba(225,29,72,0.032)', accent: '#e11d48', starColor: 'rgba(186,230,253,0.45)' },
  { id: 'spectral_bastion', name: 'Спектральный бастион', bgTop: '#100820', bgBottom: '#180e2f', gridTint: 'rgba(168,85,247,0.034)', accent: '#a855f7', starColor: 'rgba(233,213,255,0.42)' },
  { id: 'crimson_eclipse', name: 'Контур Затмения', bgTop: '#1b0714', bgBottom: '#10050e', gridTint: 'rgba(236,72,153,0.034)', accent: '#ec4899', starColor: 'rgba(251,207,232,0.42)' },
  { id: 'vulcan_core', name: 'Лавовый контур', bgTop: '#1c0806', bgBottom: '#281108', gridTint: 'rgba(239,68,68,0.036)', accent: '#ef4444', starColor: 'rgba(253,224,71,0.42)' },
  { id: 'pulsar_prism', name: 'Неоновая призма', bgTop: '#04141d', bgBottom: '#072230', gridTint: 'rgba(6,182,212,0.036)', accent: '#06b6d4', starColor: 'rgba(165,243,252,0.46)' },
  { id: 'quantum_void', name: 'Квантовый разлом', bgTop: '#0b0822', bgBottom: '#071426', gridTint: 'rgba(139,92,246,0.036)', accent: '#8b5cf6', starColor: 'rgba(196,181,253,0.45)' },
  { id: 'omega_hall', name: 'Золотой Омега-зал', bgTop: '#180912', bgBottom: '#1f1506', gridTint: 'rgba(250,204,21,0.04)', accent: '#fde047', starColor: 'rgba(254,240,138,0.52)' },
];

export interface ReflexLevelReward {
  alloy: number;
  crystals: number;
  plasma: number;
  nanites: number;
  techData: number;
  swarmCores: number;
  diamonds: number;
}

export interface ReflexBossConfig {
  bossIndex: number; // 0..9 for 10 unique silhouettes
  name: string;
  subtitle: string;
  maxHp: number;
  accentColor: string;
  coreColor: string;
  /** Seconds between boss lane dodges (lower = faster at higher levels) */
  dodgeInterval: number;
  /** Seconds between boss attack patterns (lower = faster at higher levels) */
  attackInterval: number;
}

export interface ReflexLevelConfig {
  level: number;
  laneCount: 5 | 6 | 7 | 8;
  sectorLabel: string;
  trialFormat: ReflexTrialFormat;
  trialFormatLabel: string;
  theme: ReflexArenaTheme;
  timeLimitSec?: number;
  dailyModifierLabel?: string;
  dailyDate?: string;
  totalWaves: number;
  maxLives: number;
  targetKills: number;
  /** Logical vertical units per second (arena height = 1000) */
  baseSpeed: number;
  /** Seconds between spawns */
  spawnInterval: number;
  maxSimultaneous: number;
  sprinterChance: number;
  zigzagChance: number;
  armoredChance: number;
  shooterChance: number;
  fanTrooperChance: number;
  laserSniperChance: number;
  minerChance: number;
  reflectorChance: number;
  twinGunnerChance: number;
  decoyChance: number;
  bonusDroneChance: number;
  /** Deterministic PRNG seed for this trial */
  seed: number;
  isDiamondMilestone: boolean;
  isBossLevel: boolean;
  bossConfig: ReflexBossConfig | null;
  reward: ReflexLevelReward;
}

const REFLEX_BOSS_ROSTER: Array<{
  name: string;
  subtitle: string;
  accentColor: string;
  coreColor: string;
}> = [
  {
    name: 'Крейсер «Авангард-Х»',
    subtitle: 'Перехватчик Полигона',
    accentColor: '#f43f5e',
    coreColor: '#fb923c',
  },
  {
    name: 'Дредноут «Гелиос»',
    subtitle: 'Осадный излучатель',
    accentColor: '#d946ef',
    coreColor: '#f472b6',
  },
  {
    name: 'Титан «Корсар»',
    subtitle: 'Кассетный носитель',
    accentColor: '#f97316',
    coreColor: '#facc15',
  },
  {
    name: 'Архонт «Зенит»',
    subtitle: 'Флагман Разлома',
    accentColor: '#e11d48',
    coreColor: '#38bdf8',
  },
  {
    name: 'Страж «Гиперион»',
    subtitle: 'Спектральный бастион',
    accentColor: '#a855f7',
    coreColor: '#c084fc',
  },
  {
    name: 'Фантом «Затмение»',
    subtitle: 'Теневой охотник',
    accentColor: '#ec4899',
    coreColor: '#fda4af',
  },
  {
    name: 'Колосс «Вулкан»',
    subtitle: 'Термоядерный таран',
    accentColor: '#ef4444',
    coreColor: '#fbbf24',
  },
  {
    name: 'Левиафан «Пульсар»',
    subtitle: 'Импульсный разрушитель',
    accentColor: '#06b6d4',
    coreColor: '#67e8f9',
  },
  {
    name: 'Серафим «Квантум»',
    subtitle: 'Лучевой координатор',
    accentColor: '#8b5cf6',
    coreColor: '#38bdf8',
  },
  {
    name: 'Владыка «Омега-Ноль»',
    subtitle: 'Абсолютный флагман Полигона',
    accentColor: '#f43f5e',
    coreColor: '#fde047',
  },
];

export function sanitizeReflexMode(raw: unknown): ReflexModeState {
  if (!raw || typeof raw !== 'object') {
    return {
      highestCompletedLevel: 0,
      claimedDiamondMilestones: [],
      levelRecords: {},
      dailySprint: { lastDate: '', streak: 0, bestRank: null, bestScore: 0, claimedDates: [] },
      expert8LBestScore: 0,
      expert8LClears: 0,
      totalPerfectDodges: 0,
      totalParries: 0,
      flawlessBossClears: 0,
    };
  }
  const obj = raw as Record<string, unknown>;
  const highestCompletedLevel =
    typeof obj.highestCompletedLevel === 'number' && Number.isFinite(obj.highestCompletedLevel)
      ? Math.max(0, Math.floor(obj.highestCompletedLevel))
      : 0;

  const rawMilestones = Array.isArray(obj.claimedDiamondMilestones)
    ? obj.claimedDiamondMilestones
    : [];
  const milestoneSet = new Set<number>();
  for (const item of rawMilestones) {
    if (typeof item === 'number' && Number.isFinite(item)) {
      const m = Math.floor(item);
      if (m >= 10 && m % 10 === 0) {
        milestoneSet.add(m);
      }
    }
  }
  const claimedDiamondMilestones = Array.from(milestoneSet).sort((a, b) => a - b);

  const levelRecords: Record<number, ReflexLevelRecord> = {};
  if (obj.levelRecords && typeof obj.levelRecords === 'object') {
    for (const [k, v] of Object.entries(obj.levelRecords as Record<string, unknown>)) {
      const lv = Math.floor(Number(k));
      if (!Number.isFinite(lv) || lv < 1 || lv > MAX_REFLEX_LEVEL || !v || typeof v !== 'object') continue;
      const rec = v as Record<string, unknown>;
      levelRecords[lv] = {
        bestStars: typeof rec.bestStars === 'number' ? Math.max(0, Math.min(3, Math.floor(rec.bestStars))) : 0,
        bestScore: typeof rec.bestScore === 'number' ? Math.max(0, Math.floor(rec.bestScore)) : 0,
        bestTime: typeof rec.bestTime === 'number' ? Math.max(0, Number(rec.bestTime)) : 0,
        bestCombo: typeof rec.bestCombo === 'number' ? Math.max(0, Math.floor(rec.bestCombo)) : 0,
        claimed3StarBonus: Boolean(rec.claimed3StarBonus),
      };
    }
  }

  const rawDaily = obj.dailySprint && typeof obj.dailySprint === 'object'
    ? (obj.dailySprint as Record<string, unknown>)
    : {};
  const validRanks = new Set(['S', 'A', 'B', 'C']);
  const dailySprint: ReflexDailySprintState = {
    lastDate: typeof rawDaily.lastDate === 'string' ? rawDaily.lastDate : '',
    streak: typeof rawDaily.streak === 'number' && Number.isFinite(rawDaily.streak) ? Math.max(0, Math.floor(rawDaily.streak)) : 0,
    bestRank: typeof rawDaily.bestRank === 'string' && validRanks.has(rawDaily.bestRank)
      ? (rawDaily.bestRank as 'S' | 'A' | 'B' | 'C')
      : null,
    bestScore: typeof rawDaily.bestScore === 'number' && Number.isFinite(rawDaily.bestScore) ? Math.max(0, Math.floor(rawDaily.bestScore)) : 0,
    claimedDates: Array.isArray(rawDaily.claimedDates)
      ? rawDaily.claimedDates.filter((d): d is string => typeof d === 'string').slice(-30)
      : [],
  };

  return {
    highestCompletedLevel,
    claimedDiamondMilestones,
    levelRecords,
    dailySprint,
    expert8LBestScore: typeof obj.expert8LBestScore === 'number' ? Math.max(0, Math.floor(obj.expert8LBestScore)) : 0,
    expert8LClears: typeof obj.expert8LClears === 'number' ? Math.max(0, Math.floor(obj.expert8LClears)) : 0,
    totalPerfectDodges: typeof obj.totalPerfectDodges === 'number' ? Math.max(0, Math.floor(obj.totalPerfectDodges)) : 0,
    totalParries: typeof obj.totalParries === 'number' ? Math.max(0, Math.floor(obj.totalParries)) : 0,
    flawlessBossClears: typeof obj.flawlessBossClears === 'number' ? Math.max(0, Math.floor(obj.flawlessBossClears)) : 0,
  };
}

export function getReflexLaneCount(level: number): 5 | 6 | 7 {
  const safeLevel = Math.max(1, Math.min(MAX_REFLEX_LEVEL, Math.floor(level)));
  if (safeLevel <= 10) return 5;
  if (safeLevel <= 20) return 6;
  return 7;
}

export function getReflexMilestoneDiamonds(level: number): number {
  const safeLevel = Math.max(1, Math.min(MAX_REFLEX_LEVEL, Math.floor(level)));
  if (safeLevel % 10 !== 0) return 0;
  return 4 + Math.floor(safeLevel / 10);
}

export function getNextDiamondMilestone(currentUnlockedLevel: number): {
  level: number;
  diamonds: number;
} {
  const safe = Math.max(1, Math.min(MAX_REFLEX_LEVEL, Math.floor(currentUnlockedLevel)));
  const nextMilestone = Math.min(MAX_REFLEX_LEVEL, Math.ceil(safe / 10) * 10);
  return {
    level: nextMilestone,
    diamonds: getReflexMilestoneDiamonds(nextMilestone),
  };
}

export function getReflexLevelReward(level: number): ReflexLevelReward {
  const L = Math.max(1, Math.min(MAX_REFLEX_LEVEL, Math.floor(level)));
  const scale = 1 + (L - 1) * 0.12;

  const alloy = Math.round((250 * scale) / 10) * 10;
  const crystals = Math.round(25 * scale);

  const plasma =
    L >= 3 ? Math.round((120 * (1 + (L - 3) * 0.12)) / 5) * 5 : 0;

  let nanites = 0;
  let techData = 0;
  if (L >= 5) {
    const lateScale = 1 + (L - 5) * 0.12;
    if (L % 5 === 0) {
      nanites = Math.round(14 * lateScale);
      techData = Math.round(14 * lateScale);
    } else if (L % 2 === 1) {
      nanites = Math.round(18 * lateScale);
    } else {
      techData = Math.round(18 * lateScale);
    }
  }

  const swarmCores =
    L % 5 === 0 ? Math.min(8, 2 + Math.floor((L - 5) / 10)) : 0;

  const diamonds = getReflexMilestoneDiamonds(L);

  return {
    alloy,
    crystals,
    plasma,
    nanites,
    techData,
    swarmCores,
    diamonds,
  };
}

export function getReflexLevelConfig(level: number): ReflexLevelConfig {
  const L = Math.max(1, Math.min(MAX_REFLEX_LEVEL, Math.floor(level)));
  const laneCount = getReflexLaneCount(L);

  const sectorLabel =
    laneCount === 5
      ? 'Сектор 1 · 5 линий'
      : laneCount === 6
        ? 'Сектор 2 · 6 линий'
        : 'Сектор 3 · 7 линий';

  const isBossLevel = L % 10 === 0;
  const themeIndex = Math.min(REFLEX_ARENA_THEMES.length - 1, Math.floor((L - 1) / 10));
  const theme = REFLEX_ARENA_THEMES[themeIndex];

  // Variety of trial formats across 100 levels (Sprinter Hunt, Sniper Range, Mini-Assault, Boss)
  let trialFormat: ReflexTrialFormat = 'standard';
  let trialFormatLabel = 'Стандартные волны';
  if (isBossLevel) {
    trialFormat = 'boss';
    trialFormatLabel = 'Бой с Боссом';
  } else if (L >= 6 && L % 10 === 4) {
    trialFormat = 'sprinter_hunt';
    trialFormatLabel = 'Охота на спринтеров';
  } else if (L >= 7 && L % 10 === 7) {
    trialFormat = 'sniper_range';
    trialFormatLabel = 'Снайперский тир';
  } else if (L >= 9 && L % 10 === 9) {
    trialFormat = 'mini_assault';
    trialFormatLabel = 'Мини-штурм';
  }

  const totalWaves = isBossLevel
    ? 1
    : trialFormat === 'mini_assault'
      ? 2
      : trialFormat === 'sprinter_hunt'
        ? 3
        : L <= 4
          ? 4
          : 5;
  const maxLives = isBossLevel ? 5 : trialFormat === 'sniper_range' ? 2 : 3;

  const targetKills = isBossLevel
    ? 1
    : trialFormat === 'sprinter_hunt'
      ? Math.min(125, 48 + Math.floor(L * 0.72))
      : trialFormat === 'sniper_range'
        ? Math.min(100, 38 + Math.floor(L * 0.55))
        : Math.min(200, Math.round(totalWaves * 17 + (L - 1) * 1.15));

  // Brisk continuous pressure across all 100 trials (Lv 1–10: engaging entry; Lv 11–100: sharp escalation)
  const tierBoost = L <= 10 ? (L - 1) * 4.2 : 38 + (L - 10) * 1.25;
  const baseSpeed = Math.min(
    375,
    Math.round(
      (222 + tierBoost + Math.min(26, Math.floor((L - 1) / 10) * 3.0)) *
        (trialFormat === 'sprinter_hunt' ? 1.12 : trialFormat === 'sniper_range' ? 0.94 : 1.0)
    )
  );

  // Conveyor base spawn interval: Lv 1 ~0.62s -> Lv 10 ~0.50s -> Lv 50 ~0.37s -> Lv 100 ~0.30s
  const rawInterval =
    L <= 10
      ? 0.62 - (L - 1) * 0.013
      : 0.50 - Math.min(0.20, (L - 10) * 0.00225);
  const spawnInterval = Math.max(
    0.29,
    Number(
      (
        rawInterval *
        (trialFormat === 'sprinter_hunt' ? 0.88 : trialFormat === 'mini_assault' ? 0.9 : 1.0)
      ).toFixed(3)
    )
  );

  // Allow lively conveyor flow (5..8 simultaneous targets) while Fairness Guard keeps escape lanes open
  const maxSimultaneous = Math.min(
    Math.max(5, Math.min(8, laneCount + 2)),
    5 + Math.floor((L - 1) / 16)
  );

  // Progressive mob probabilities: attackers appear from Lv 1 so pressure ramps smoothly across waves
  let shooterChance = Math.min(0.14, 0.06 + (L - 1) * 0.0009);
  let twinGunnerChance = L < 3 ? 0 : Math.min(0.09, 0.038 + (L - 3) * 0.0007);
  let fanTrooperChance = L < 5 ? 0 : Math.min(0.08, 0.032 + (L - 5) * 0.00065);
  let laserSniperChance = L < 6 ? 0 : Math.min(0.085, 0.032 + (L - 6) * 0.0007);
  let minerChance = L < 9 ? 0 : Math.min(0.075, 0.028 + (L - 9) * 0.0006);
  let reflectorChance = L < 12 ? 0 : Math.min(0.06, 0.024 + (L - 12) * 0.0005);
  let armoredChance = L < 3 ? 0 : Math.min(0.09, 0.04 + (L - 3) * 0.0008);
  let zigzagChance = L < 2 ? 0 : Math.min(0.095, 0.045 + (L - 2) * 0.00075);
  let sprinterChance = Math.min(0.12, 0.06 + (L - 1) * 0.0009);
  const decoyChance = 0;
  const bonusDroneChance = 0.075;

  if (trialFormat === 'sprinter_hunt') {
    sprinterChance = 0.42;
    zigzagChance = 0.14;
    shooterChance *= 0.4;
    fanTrooperChance *= 0.3;
  } else if (trialFormat === 'sniper_range') {
    zigzagChance = 0.22;
    laserSniperChance = Math.max(0.12, laserSniperChance);
    sprinterChance = 0.08;
  } else if (trialFormat === 'mini_assault') {
    armoredChance = Math.max(0.12, armoredChance);
    reflectorChance = Math.max(0.08, reflectorChance);
  }

  // Enforce global cap: sum of hostile special probs <= 0.65
  const specialSum =
    shooterChance +
    twinGunnerChance +
    fanTrooperChance +
    laserSniperChance +
    minerChance +
    reflectorChance +
    armoredChance +
    zigzagChance +
    sprinterChance;
  if (specialSum > 0.65) {
    const k = 0.65 / specialSum;
    shooterChance *= k;
    twinGunnerChance *= k;
    fanTrooperChance *= k;
    laserSniperChance *= k;
    minerChance *= k;
    reflectorChance *= k;
    armoredChance *= k;
    zigzagChance *= k;
    sprinterChance *= k;
  }

  // Deterministic seed per level
  const seed = ((L * 2654435761) ^ 0x5f3759df) >>> 0;

  let bossConfig: ReflexBossConfig | null = null;
  if (isBossLevel) {
    const bossTier = Math.floor(L / 10); // 1..10
    const bossIndex = (bossTier - 1) % REFLEX_BOSS_ROSTER.length;
    const rosterEntry = REFLEX_BOSS_ROSTER[bossIndex];
    // Reaches true 260 HP at Level 100 (60 -> 260 across 10 bosses)
    const maxHp = bossTier === 10 ? 260 : Math.round(60 + (bossTier - 1) * 22.2);
    const dodgeInterval = Math.max(1.75, Number((2.65 - (bossTier - 1) * 0.1).toFixed(2)));
    const attackInterval = Math.max(1.75, Number((2.5 - (bossTier - 1) * 0.085).toFixed(2)));

    bossConfig = {
      bossIndex,
      name: rosterEntry.name,
      subtitle: rosterEntry.subtitle,
      maxHp,
      accentColor: rosterEntry.accentColor,
      coreColor: rosterEntry.coreColor,
      dodgeInterval,
      attackInterval,
    };
  }

  return {
    level: L,
    laneCount,
    sectorLabel,
    trialFormat,
    trialFormatLabel,
    theme,
    totalWaves,
    maxLives,
    targetKills,
    baseSpeed,
    spawnInterval,
    maxSimultaneous,
    sprinterChance,
    zigzagChance,
    armoredChance,
    shooterChance,
    fanTrooperChance,
    laserSniperChance,
    minerChance,
    reflectorChance,
    twinGunnerChance,
    decoyChance,
    bonusDroneChance,
    seed,
    isDiamondMilestone: isBossLevel,
    isBossLevel,
    bossConfig,
    reward: getReflexLevelReward(L),
  };
}

export function getTodayDateStr(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getDailyReflexSprintConfig(dateStr = getTodayDateStr()): ReflexLevelConfig {
  let hash = 2166136261;
  for (let i = 0; i < dateStr.length; i++) {
    hash ^= dateStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  const mods = [
    { label: 'Спринтеры и Хроно', sprinter: 0.34, zigzag: 0.12, decoy: 0, bonus: 0.12, shooter: 0.06 },
    { label: 'Двойные прыгуны', sprinter: 0.12, zigzag: 0.34, decoy: 0, bonus: 0.09, shooter: 0.08 },
    { label: 'Снайперская точность', sprinter: 0.16, zigzag: 0.18, decoy: 0, bonus: 0.09, shooter: 0.12 },
    { label: 'Перекрёстный огонь', sprinter: 0.12, zigzag: 0.12, decoy: 0, bonus: 0.1, shooter: 0.14 },
  ];
  const mod = mods[hash % mods.length];
  const theme = REFLEX_ARENA_THEMES[hash % REFLEX_ARENA_THEMES.length];
  return {
    level: 0,
    laneCount: 6,
    sectorLabel: 'Спринт дня · 6 линий · 60 с',
    trialFormat: 'daily_sprint',
    trialFormatLabel: 'Реакция дня',
    theme,
    timeLimitSec: 60,
    dailyModifierLabel: mod.label,
    dailyDate: dateStr,
    totalWaves: 10,
    maxLives: 3,
    targetKills: 999,
    baseSpeed: 275,
    spawnInterval: 0.44,
    maxSimultaneous: 6,
    sprinterChance: mod.sprinter,
    zigzagChance: mod.zigzag,
    armoredChance: 0.08,
    shooterChance: mod.shooter,
    fanTrooperChance: 0.04,
    laserSniperChance: 0.05,
    minerChance: 0.04,
    reflectorChance: 0.05,
    twinGunnerChance: 0.05,
    decoyChance: mod.decoy,
    bonusDroneChance: mod.bonus,
    seed: hash || 1337,
    isDiamondMilestone: false,
    isBossLevel: false,
    bossConfig: null,
    reward: {
      alloy: 450,
      crystals: 65,
      plasma: 180,
      nanites: 24,
      techData: 24,
      swarmCores: 1,
      diamonds: 0,
    },
  };
}

export function getExpert8LReflexConfig(): ReflexLevelConfig {
  return {
    level: 108,
    laneCount: 8,
    sectorLabel: 'Эксперт · 8 линий',
    trialFormat: 'expert_8l',
    trialFormatLabel: 'Перегрузка 8Л',
    theme: REFLEX_ARENA_THEMES[9],
    totalWaves: 5,
    maxLives: 3,
    targetKills: 110,
    baseSpeed: 315,
    spawnInterval: 0.36,
    maxSimultaneous: 7,
    sprinterChance: 0.12,
    zigzagChance: 0.1,
    armoredChance: 0.09,
    shooterChance: 0.09,
    fanTrooperChance: 0.06,
    laserSniperChance: 0.06,
    minerChance: 0.05,
    reflectorChance: 0.06,
    twinGunnerChance: 0.06,
    decoyChance: 0,
    bonusDroneChance: 0.08,
    seed: 0x88e81337,
    isDiamondMilestone: false,
    isBossLevel: false,
    bossConfig: null,
    reward: {
      alloy: 900,
      crystals: 120,
      plasma: 320,
      nanites: 45,
      techData: 45,
      swarmCores: 3,
      diamonds: 3,
    },
  };
}

export function computeDailySprintRank(score: number): 'S' | 'A' | 'B' | 'C' {
  if (score >= 9500) return 'S';
  if (score >= 6000) return 'A';
  if (score >= 3200) return 'B';
  return 'C';
}

export function computeReflexStars(outcome: {
  victory: boolean;
  livesRemaining: number;
  maxLives: number;
  accuracy: number;
}): number {
  if (!outcome.victory) return 0;
  if (outcome.livesRemaining >= outcome.maxLives) return 3;
  if (outcome.accuracy >= 85 || outcome.livesRemaining >= outcome.maxLives - 1) return 2;
  return 1;
}

export interface ReflexVictoryOutcomeInput {
  score: number;
  maxCombo: number;
  accuracy: number;
  livesRemaining: number;
  maxLives: number;
  elapsedSec: number;
  perfectDodges?: number;
  parriesCount?: number;
}

export interface ReflexVictoryResult {
  nextProgress: PlayerProgress;
  isFirstClear: boolean;
  grantedReward: ReflexLevelReward;
  diamondsGranted: number;
  starsEarned: number;
  isNewRecord: boolean;
  granted3StarBonus: boolean;
}

export function applyReflexLevelVictory(
  progress: PlayerProgress,
  level: number,
  outcome?: ReflexVictoryOutcomeInput
): ReflexVictoryResult {
  const L = Math.max(1, Math.min(MAX_REFLEX_LEVEL, Math.floor(level)));
  const current = sanitizeReflexMode(progress.reflexMode);
  const reward = getReflexLevelReward(L);

  const isFirstClear = L > current.highestCompletedLevel;
  const shouldGrantMilestoneDiamonds =
    reward.diamonds > 0 && !current.claimedDiamondMilestones.includes(L);

  const starsEarned = outcome
    ? computeReflexStars({
        victory: true,
        livesRemaining: outcome.livesRemaining,
        maxLives: outcome.maxLives,
        accuracy: outcome.accuracy,
      })
    : 1;

  const prevRec = current.levelRecords?.[L];
  const isNewRecord = Boolean(
    outcome && (!prevRec || outcome.score > prevRec.bestScore || starsEarned > prevRec.bestStars)
  );
  const granted3StarBonus = starsEarned >= 3 && !prevRec?.claimed3StarBonus;

  const bonus3StarCrystals = granted3StarBonus ? 20 : 0;
  const bonus3StarAlloy = granted3StarBonus ? 100 : 0;

  const grantedReward: ReflexLevelReward = isFirstClear
    ? {
        alloy: reward.alloy + bonus3StarAlloy,
        crystals: reward.crystals + bonus3StarCrystals,
        plasma: reward.plasma,
        nanites: reward.nanites,
        techData: reward.techData,
        swarmCores: reward.swarmCores,
        diamonds: shouldGrantMilestoneDiamonds ? reward.diamonds : 0,
      }
    : {
        alloy: bonus3StarAlloy,
        crystals: bonus3StarCrystals,
        plasma: 0,
        nanites: 0,
        techData: 0,
        swarmCores: 0,
        diamonds: shouldGrantMilestoneDiamonds ? reward.diamonds : 0,
      };

  const nextHighest = Math.max(current.highestCompletedLevel, L);
  const nextClaimedMilestones = shouldGrantMilestoneDiamonds
    ? [...current.claimedDiamondMilestones, L].sort((a, b) => a - b)
    : current.claimedDiamondMilestones;

  const nextRecord: ReflexLevelRecord = {
    bestStars: Math.max(prevRec?.bestStars || 0, starsEarned),
    bestScore: Math.max(prevRec?.bestScore || 0, outcome?.score || 0),
    bestTime:
      outcome && outcome.elapsedSec > 0
        ? prevRec?.bestTime
          ? Math.min(prevRec.bestTime, outcome.elapsedSec)
          : outcome.elapsedSec
        : prevRec?.bestTime || 0,
    bestCombo: Math.max(prevRec?.bestCombo || 0, outcome?.maxCombo || 0),
    claimed3StarBonus: Boolean(prevRec?.claimed3StarBonus || granted3StarBonus),
  };

  const isBossFlawless = L % 10 === 0 && outcome && outcome.livesRemaining >= outcome.maxLives;

  const nextProgress: PlayerProgress = {
    ...progress,
    alloy: progress.alloy + grantedReward.alloy,
    crystals: progress.crystals + grantedReward.crystals,
    plasma: progress.plasma + grantedReward.plasma,
    nanites: progress.nanites + grantedReward.nanites,
    techData: progress.techData + grantedReward.techData,
    swarmCores: progress.swarmCores + grantedReward.swarmCores,
    diamonds: progress.diamonds + grantedReward.diamonds,
    reflexMode: {
      ...current,
      highestCompletedLevel: nextHighest,
      claimedDiamondMilestones: nextClaimedMilestones,
      levelRecords: {
        ...(current.levelRecords || {}),
        [L]: nextRecord,
      },
      totalPerfectDodges: (current.totalPerfectDodges || 0) + (outcome?.perfectDodges || 0),
      totalParries: (current.totalParries || 0) + (outcome?.parriesCount || 0),
      flawlessBossClears: (current.flawlessBossClears || 0) + (isBossFlawless ? 1 : 0),
    },
  };

  return {
    nextProgress,
    isFirstClear,
    grantedReward,
    diamondsGranted: grantedReward.diamonds,
    starsEarned,
    isNewRecord,
    granted3StarBonus,
  };
}

export function applyDailyReflexResult(
  progress: PlayerProgress,
  dateStr: string,
  outcome: ReflexVictoryOutcomeInput
): { nextProgress: PlayerProgress; rank: 'S' | 'A' | 'B' | 'C'; rewardGranted: boolean; reward: ReflexLevelReward } {
  const current = sanitizeReflexMode(progress.reflexMode);
  const rank = computeDailySprintRank(outcome.score);
  const daily = current.dailySprint || { lastDate: '', streak: 0, bestRank: null, bestScore: 0, claimedDates: [] };
  const alreadyClaimed = daily.claimedDates.includes(dateStr);
  const rankOrder: Record<'S' | 'A' | 'B' | 'C', number> = { S: 4, A: 3, B: 2, C: 1 };
  const bestRank =
    !daily.bestRank || rankOrder[rank] > rankOrder[daily.bestRank] ? rank : daily.bestRank;

  const mult = rank === 'S' ? 1.4 : rank === 'A' ? 1.15 : rank === 'B' ? 1.0 : 0.75;
  const base = getDailyReflexSprintConfig(dateStr).reward;
  const reward: ReflexLevelReward = alreadyClaimed
    ? { alloy: 0, crystals: 0, plasma: 0, nanites: 0, techData: 0, swarmCores: 0, diamonds: 0 }
    : {
        alloy: Math.round(base.alloy * mult),
        crystals: Math.round(base.crystals * mult),
        plasma: Math.round(base.plasma * mult),
        nanites: Math.round(base.nanites * mult),
        techData: Math.round(base.techData * mult),
        swarmCores: rank === 'S' || rank === 'A' ? 1 : 0,
        diamonds: rank === 'S' ? 2 : 0,
      };

  const nextStreak = daily.lastDate === dateStr ? daily.streak : daily.streak + 1;
  const nextClaimed = alreadyClaimed ? daily.claimedDates : [...daily.claimedDates, dateStr].slice(-30);

  const nextProgress: PlayerProgress = {
    ...progress,
    alloy: progress.alloy + reward.alloy,
    crystals: progress.crystals + reward.crystals,
    plasma: progress.plasma + reward.plasma,
    nanites: progress.nanites + reward.nanites,
    techData: progress.techData + reward.techData,
    swarmCores: progress.swarmCores + reward.swarmCores,
    diamonds: progress.diamonds + reward.diamonds,
    reflexMode: {
      ...current,
      dailySprint: {
        lastDate: dateStr,
        streak: nextStreak,
        bestRank,
        bestScore: Math.max(daily.bestScore, outcome.score),
        claimedDates: nextClaimed,
      },
      totalPerfectDodges: (current.totalPerfectDodges || 0) + (outcome.perfectDodges || 0),
      totalParries: (current.totalParries || 0) + (outcome.parriesCount || 0),
    },
  };

  return { nextProgress, rank, rewardGranted: !alreadyClaimed, reward };
}

export function applyExpert8LResult(
  progress: PlayerProgress,
  outcome: ReflexVictoryOutcomeInput & { victory: boolean }
): { nextProgress: PlayerProgress; isFirstClear: boolean; reward: ReflexLevelReward } {
  const current = sanitizeReflexMode(progress.reflexMode);
  const isFirstClear = outcome.victory && (current.expert8LClears || 0) === 0;
  const base = getExpert8LReflexConfig().reward;
  const reward: ReflexLevelReward = isFirstClear
    ? base
    : { alloy: 0, crystals: 0, plasma: 0, nanites: 0, techData: 0, swarmCores: 0, diamonds: 0 };

  const nextProgress: PlayerProgress = {
    ...progress,
    alloy: progress.alloy + reward.alloy,
    crystals: progress.crystals + reward.crystals,
    plasma: progress.plasma + reward.plasma,
    nanites: progress.nanites + reward.nanites,
    techData: progress.techData + reward.techData,
    swarmCores: progress.swarmCores + reward.swarmCores,
    diamonds: progress.diamonds + reward.diamonds,
    reflexMode: {
      ...current,
      expert8LBestScore: Math.max(current.expert8LBestScore || 0, outcome.score),
      expert8LClears: (current.expert8LClears || 0) + (outcome.victory ? 1 : 0),
      totalPerfectDodges: (current.totalPerfectDodges || 0) + (outcome.perfectDodges || 0),
      totalParries: (current.totalParries || 0) + (outcome.parriesCount || 0),
    },
  };

  return { nextProgress, isFirstClear, reward };
}
