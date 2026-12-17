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

export interface ReflexBossConfig {
  level: number;
  name: string;
  title: string;
  accentColor: string;
  maxHp: number;
  attackInterval: number;
  dodgeInterval: number;
}

export const MAX_REFLEX_LEVEL = 100;

export const REFLEX_BOSSES: Record<number, ReflexBossConfig> = {
  10: { level: 10, name: 'Вектор-Перехватчик', title: 'Босс Испытания 10', accentColor: '#38BDF8', maxHp: 210, attackInterval: 2.3, dodgeInterval: 2.8 },
  20: { level: 20, name: 'Призма-Снайпер', title: 'Босс Испытания 20', accentColor: '#22D3EE', maxHp: 245, attackInterval: 2.15, dodgeInterval: 2.6 },
  30: { level: 30, name: 'Грозовой Минёр', title: 'Босс Испытания 30', accentColor: '#F59E0B', maxHp: 275, attackInterval: 2.0, dodgeInterval: 2.45 },
  40: { level: 40, name: 'Зеркальный Фантом', title: 'Босс Испытания 40', accentColor: '#FACC15', maxHp: 305, attackInterval: 1.9, dodgeInterval: 2.3 },
  50: { level: 50, name: 'Шквальный Архонт', title: 'Босс Испытания 50', accentColor: '#FB7185', maxHp: 340, attackInterval: 1.8, dodgeInterval: 2.2 },
  60: { level: 60, name: 'Крио-Импульс', title: 'Босс Испытания 60', accentColor: '#67E8F9', maxHp: 375, attackInterval: 1.72, dodgeInterval: 2.1 },
  70: { level: 70, name: 'Инферно-Крейсер', title: 'Босс Испытания 70', accentColor: '#F97316', maxHp: 410, attackInterval: 1.65, dodgeInterval: 2.0 },
  80: { level: 80, name: 'Хроно-Хищник', title: 'Босс Испытания 80', accentColor: '#C084FC', maxHp: 445, attackInterval: 1.58, dodgeInterval: 1.9 },
  90: { level: 90, name: 'Омега-Дисруптор', title: 'Босс Испытания 90', accentColor: '#E879F9', maxHp: 485, attackInterval: 1.52, dodgeInterval: 1.8 },
  100: { level: 100, name: 'Абсолют Полигона', title: 'Финальный Босс · 100', accentColor: '#FDE047', maxHp: 540, attackInterval: 1.45, dodgeInterval: 1.7 },
};

export interface ReflexLevelConfig {
  level: number;
  laneCount: 6 | 7 | 8;
  sectorLabel: string;
  /** Number of waves in this trial (5–8, or 1 dedicated Boss encounter on every 10th level) */
  totalWaves: number;
  /** Total planned hostile enemies across all waves (95–300+) */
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
  bonusDroneChance: number;
  /** Boss encounter on every 10th level (10, 20, ..., 100) */
  isBossLevel: boolean;
  bossConfig: ReflexBossConfig | null;
  maxLives: number;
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
  const L = Math.max(1, Math.min(MAX_REFLEX_LEVEL, Math.floor(level)));
  const laneCount = getReflexLaneCount(L);
  const bossConfig = REFLEX_BOSSES[L] || null;
  const isBossLevel = Boolean(bossConfig);

  const sectorLabel =
    laneCount === 6
      ? 'Сектор 1 · 6 линий'
      : laneCount === 7
        ? 'Сектор 2 · 7 линий'
        : L <= 50
          ? 'Сектор 3 · 8 линий'
          : L <= 80
            ? 'Сектор 4 · 8 линий'
            : 'Сектор 5 · 8 линий';

  // Wave structure: Lv 1–5 -> 5 waves, Lv 6–15 -> 6 waves, Lv 16–25 -> 7 waves, Lv 26+ -> 8 waves
  const totalWaves = isBossLevel ? 1 : L <= 5 ? 5 : L <= 15 ? 6 : L <= 25 ? 7 : 8;

  // High-volume swarm: 95–140 enemies on early levels, climbing smoothly to 300+ on Lv 100
  const targetKills = isBossLevel ? 1 : Math.min(340, Math.round(95 + (L - 1) * 3.2));

  // Speed in logical units/sec (arena vertical range 0..920)
  const baseSpeed = Math.min(
    495,
    Math.round(205 + (L - 1) * 4.2 + Math.min(60, Math.floor((L - 1) / 10) * 8))
  );

  // Spawn interval cut by ~50% so 7–14 enemies are constantly on screen
  const spawnInterval = Math.max(
    0.16,
    Number((0.46 - Math.min(0.24, (L - 1) * 0.0065) - (L > 40 ? Math.min(0.06, (L - 40) * 0.001) : 0)).toFixed(3))
  );

  const maxSimultaneous = Math.min(14, 7 + Math.floor((L - 1) / 4));

  // Mob mix probabilities (NO decoys — replaced by counter-firing enemies!)
  const sprinterChance = Math.min(0.24, 0.09 + (L - 1) * 0.004);
  const zigzagChance = L === 1 ? 0 : Math.min(0.16, 0.06 + (L - 2) * 0.003);
  const armoredChance = L <= 2 ? 0 : Math.min(0.14, 0.05 + (L - 3) * 0.0025);
  const shooterChance = Math.min(0.22, 0.1 + (L - 1) * 0.003);
  const fanTrooperChance = L >= 3 ? Math.min(0.14, 0.05 + (L - 3) * 0.002) : 0;
  const laserSniperChance = L >= 4 ? Math.min(0.13, 0.04 + (L - 4) * 0.002) : 0;
  const minerChance = L >= 6 ? Math.min(0.11, 0.04 + (L - 6) * 0.0018) : 0;
  const reflectorChance = L >= 8 ? Math.min(0.1, 0.035 + (L - 8) * 0.0015) : 0;
  const twinGunnerChance = L >= 12 ? Math.min(0.11, 0.04 + (L - 12) * 0.0015) : 0;
  const bonusDroneChance = isBossLevel ? 0 : 0.075;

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
    shooterChance,
    fanTrooperChance,
    laserSniperChance,
    minerChance,
    reflectorChance,
    twinGunnerChance,
    bonusDroneChance,
    isBossLevel,
    bossConfig,
    maxLives: isBossLevel ? 5 : 3,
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
