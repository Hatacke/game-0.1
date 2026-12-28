export interface DeepRaidRewardBreakdown {
  crystals: number;
  alloy: number;
  techData: number;
  plasma: number;
  swarmCores: number;
}

/**
 * Single source of truth for Deep Raid victory rewards.
 * Used identically in DeepRaidView UI preview, createDeepRaidMissionConfig, and CombatEngine payout.
 */
export function computeDeepRaidRewards(
  depth: number,
  rewardMult: number,
  mutatorCount: number
): DeepRaidRewardBreakdown {
  const d = Math.max(1, Math.min(10, Math.floor(depth)));
  const mult = Math.max(1, rewardMult);
  const muts = Math.max(0, Math.floor(mutatorCount));

  return {
    crystals: Math.round((65 + d * 22) * mult),
    alloy: Math.round((45 + d * 15) * mult),
    techData: Math.round((18 + d * 8) * mult),
    plasma: Math.round((12 + d * 5) * mult),
    swarmCores: Math.max(1, Math.floor((d + muts) / 2)),
  };
}
