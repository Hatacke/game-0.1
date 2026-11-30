import {
  ACHIEVEMENTS_100,
  Achievement100Def,
  Achievement100Icon,
  Achievement100Status,
  getAchievements100Statuses,
  getUnclaimedAchievements100Count,
} from './achievements100';
import { AchievementId, PlayerProgress } from '../types/game';

export type AchievementIcon = Achievement100Icon;

export interface AchievementDef extends Achievement100Def {
  crystalReward: number;
}

export const ACHIEVEMENTS: AchievementDef[] = ACHIEVEMENTS_100.map((a) => ({
  ...a,
  crystalReward: a.rewards.crystals,
}));

export interface AchievementStatus {
  def: AchievementDef;
  current: number;
  target: number;
  ratio: number;
  unlocked: boolean;
  claimed: boolean;
}

export function getAchievementStatuses(progress: PlayerProgress): AchievementStatus[] {
  const mapById = new Map<AchievementId, AchievementDef>(ACHIEVEMENTS.map((a) => [a.id, a]));
  return getAchievements100Statuses(progress).map((st: Achievement100Status) => ({
    def: mapById.get(st.def.id) || { ...st.def, crystalReward: st.def.rewards.crystals },
    current: st.current,
    target: st.target,
    ratio: st.ratio,
    unlocked: st.unlocked,
    claimed: st.claimed,
  }));
}

export function getUnclaimedAchievementCount(progress: PlayerProgress): number {
  return getUnclaimedAchievements100Count(progress);
}

export {
  ACHIEVEMENTS_100,
  getAchievements100Statuses,
  getUnclaimedAchievements100Count,
};
