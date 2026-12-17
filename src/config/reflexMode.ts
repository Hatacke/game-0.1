import { PlayerProgress, ReflexModeState } from '../types/game';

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

export interface ReflexLevelConfig {
  level: number;
  laneCount: 6 | 7 | 8;
  sectorLabel: string;
  /** Number of waves in this trial (5–8) */
  totalWaves: number;
  /** Total planned hostile enemies across all waves (90–280+) */
  targetKills: number;
  /** Logical vertical units per second (arena height = 1000) */
  baseSpeed: number;
  /** Seconds between spawns */
  spawnInterval: number;
  maxSimultaneous: number;
  sprinterChance: number;
  zigzagChance: number;
  armoredChance: number;
  decoyChance: number;
  bonusDroneChance: number;
  /** Deterministic PRNG seed for this trial */
  seed: number;
  isDiamondMilestone: boolean;
  reward: ReflexLevelReward;
}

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

export function getReflexLaneCount(level: number): 6 | 7 | 8 {
  const safeLevel = Math.max(1, Math.floor(level));
  if (safeLevel <= 10) return 6;
  if (safeLevel <= 20) return 7;
  return 8;
}

export function getReflexMilestoneDiamonds(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  if (safeLevel % 10 !== 0) return 0;
  return 4 + Math.floor(safeLevel / 10);
}

export function getNextDiamondMilestone(currentUnlockedLevel: number): {
  level: number;
  diamonds: number;
} {
  const safe = Math.max(1, Math.floor(currentUnlockedLevel));
  const nextMilestone = Math.ceil(safe / 10) * 10;
  return {
    level: nextMilestone,
    diamonds: getReflexMilestoneDiamonds(nextMilestone),
  };
}

export function getReflexLevelReward(level: number): ReflexLevelReward {
  const L = Math.max(1, Math.floor(level));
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
  const L = Math.max(1, Math.floor(level));
  const laneCount = getReflexLaneCount(L);

  const sectorLabel =
    laneCount === 6
      ? 'Сектор I · 6 линий'
      : laneCount === 7
        ? 'Сектор II · 7 линий'
        : 'Сектор III · 8 линий';

  // Wave structure: Lv 1–5 -> 5 waves, Lv 6–15 -> 6 waves, Lv 16–25 -> 7 waves, Lv 26+ -> 8 waves
  const totalWaves = L <= 5 ? 5 : L <= 15 ? 6 : L <= 25 ? 7 : 8;

  // High-volume swarm: 95–140 enemies on early levels, climbing to 180–280+ on high trials
  const targetKills = Math.min(300, Math.round(95 + (L - 1) * 7.5));

  // Speed in logical units/sec (arena vertical range 0..920)
  const baseSpeed = Math.min(
    455,
    Math.round(205 + (L - 1) * 6.4 + Math.min(40, Math.floor((L - 1) / 10) * 12))
  );

  // Spawn interval cut by ~45-55% so 6–14 enemies are constantly on screen
  const spawnInterval = Math.max(
    0.18,
    Number((0.48 - Math.min(0.24, (L - 1) * 0.011) - (L > 22 ? Math.min(0.06, (L - 22) * 0.0025) : 0)).toFixed(3))
  );

  const maxSimultaneous = Math.min(14, 7 + Math.floor((L - 1) / 3));

  // Mob mix probabilities
  const sprinterChance = Math.min(0.32, 0.1 + (L - 1) * 0.008);
  const zigzagChance = L === 1 ? 0 : Math.min(0.24, 0.08 + (L - 2) * 0.007);
  const armoredChance = L <= 2 ? 0 : Math.min(0.18, 0.07 + (L - 3) * 0.005);
  const decoyChance = Math.min(0.18, 0.08 + (L - 1) * 0.004);
  const bonusDroneChance = 0.075;

  // Deterministic seed per level
  const seed = ((L * 2654435761) ^ 0x5f3759df) >>> 0;

  return {
    level: L,
    laneCount,
    sectorLabel,
    totalWaves,
    targetKills,
    baseSpeed,
    spawnInterval,
    maxSimultaneous,
    sprinterChance,
    zigzagChance,
    armoredChance,
    decoyChance,
    bonusDroneChance,
    seed,
    isDiamondMilestone: L % 10 === 0,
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
  const L = Math.max(1, Math.floor(level));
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
