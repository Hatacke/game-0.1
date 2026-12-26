import { PlayerProgress, ReflexModeState } from '../types/game';

export const MAX_REFLEX_LEVEL = 100;

export const DEFAULT_REFLEX_MODE: ReflexModeState = {
  highestCompletedLevel: 0,
  claimedDiamondMilestones: [],
};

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
  laneCount: 5 | 6 | 7;
  sectorLabel: string;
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

  return {
    highestCompletedLevel,
    claimedDiamondMilestones,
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
      ? 'Сектор I · 5 линий'
      : laneCount === 6
        ? 'Сектор II · 6 линий'
        : 'Сектор III · 7 линий';

  const isBossLevel = L % 10 === 0;
  const totalWaves = isBossLevel ? 1 : L <= 4 ? 4 : 5;
  const maxLives = isBossLevel ? 5 : 3;

  const targetKills = isBossLevel
    ? 1
    : Math.min(180, Math.round(totalWaves * 15 + (L - 1) * 1.15));

  // Calibrated for fair human reaction across all 100 trials (arena vertical range 0..920)
  const baseSpeed = Math.min(
    335,
    Math.round(195 + (L - 1) * 2.1 + Math.min(28, Math.floor((L - 1) / 10) * 3.5))
  );

  // Spawn interval shrinks deterministically down to a human-playable 0.54s floor
  const spawnInterval = Math.max(
    0.54,
    Number((1.0 - Math.min(0.36, (L - 1) * 0.009) - (L > 40 ? Math.min(0.10, (L - 40) * 0.0018) : 0)).toFixed(3))
  );

  // Always keep at least 1–2 breathing lanes open for dodging
  const maxSimultaneous = Math.min(
    Math.max(3, Math.min(5, laneCount - 1)),
    3 + Math.floor((L - 1) / 12)
  );

  // Progressive mob & counter-fire mix probabilities (combined sum stays < 0.9 even on final wave)
  const shooterChance = L < 2 ? 0 : Math.min(0.11, 0.04 + (L - 2) * 0.0012);
  const twinGunnerChance = L < 4 ? 0 : Math.min(0.08, 0.03 + (L - 4) * 0.001);
  const fanTrooperChance = L < 6 ? 0 : Math.min(0.08, 0.03 + (L - 6) * 0.001);
  const laserSniperChance = L < 8 ? 0 : Math.min(0.07, 0.025 + (L - 8) * 0.0009);
  const minerChance = L < 11 ? 0 : Math.min(0.06, 0.025 + (L - 11) * 0.0008);
  const reflectorChance = L < 14 ? 0 : Math.min(0.06, 0.025 + (L - 14) * 0.0008);
  const armoredChance = L < 3 ? 0 : Math.min(0.1, 0.04 + (L - 3) * 0.0012);
  const zigzagChance = L < 2 ? 0 : Math.min(0.1, 0.04 + (L - 2) * 0.0012);
  const sprinterChance = Math.min(0.12, 0.05 + (L - 1) * 0.0014);
  const decoyChance = Math.min(0.16, 0.07 + (L - 1) * 0.002);
  const bonusDroneChance = 0.075;

  // Deterministic seed per level
  const seed = ((L * 2654435761) ^ 0x5f3759df) >>> 0;

  let bossConfig: ReflexBossConfig | null = null;
  if (isBossLevel) {
    const bossTier = Math.floor(L / 10); // 1..10
    const rosterEntry = REFLEX_BOSS_ROSTER[(bossTier - 1) % REFLEX_BOSS_ROSTER.length];
    const maxHp = Math.min(260, 60 + (bossTier - 1) * 20);
    const dodgeInterval = Math.max(1.75, Number((2.65 - (bossTier - 1) * 0.1).toFixed(2)));
    const attackInterval = Math.max(1.75, Number((2.5 - (bossTier - 1) * 0.085).toFixed(2)));

    bossConfig = {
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

export interface ReflexVictoryResult {
  nextProgress: PlayerProgress;
  isFirstClear: boolean;
  grantedReward: ReflexLevelReward;
  diamondsGranted: number;
}

export function applyReflexLevelVictory(
  progress: PlayerProgress,
  level: number
): ReflexVictoryResult {
  const L = Math.max(1, Math.min(MAX_REFLEX_LEVEL, Math.floor(level)));
  const current = sanitizeReflexMode(progress.reflexMode);
  const reward = getReflexLevelReward(L);

  const isFirstClear = L > current.highestCompletedLevel;
  const shouldGrantMilestoneDiamonds =
    reward.diamonds > 0 && !current.claimedDiamondMilestones.includes(L);

  const grantedReward: ReflexLevelReward = isFirstClear
    ? {
        alloy: reward.alloy,
        crystals: reward.crystals,
        plasma: reward.plasma,
        nanites: reward.nanites,
        techData: reward.techData,
        swarmCores: reward.swarmCores,
        diamonds: shouldGrantMilestoneDiamonds ? reward.diamonds : 0,
      }
    : {
        alloy: 0,
        crystals: 0,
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
      highestCompletedLevel: nextHighest,
      claimedDiamondMilestones: nextClaimedMilestones,
    },
  };

  return {
    nextProgress,
    isFirstClear,
    grantedReward,
    diamondsGranted: grantedReward.diamonds,
  };
}
