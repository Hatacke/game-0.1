import { ENDLESS_MILESTONES } from '../data/endlessGenerator';
import { EndlessProgress, EndlessRunRecord, MissionOutcome } from '../types/game';

const ENDLESS_STORAGE_KEY = 'rubezh_endless_progress_v1';

export const DEFAULT_ENDLESS_PROGRESS: EndlessProgress = {
  bestWave: 0,
  bestScore: 0,
  totalRuns: 0,
  totalWavesCleared: 0,
  totalEnemiesDefeated: 0,
  totalBossesDefeated: 0,
  bestRunDurationSec: 0,
  highestCycleReached: 1,
  claimedMilestones: [],
  recentRuns: [],
};

export function loadEndlessProgress(): EndlessProgress {
  try {
    const raw = localStorage.getItem(ENDLESS_STORAGE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_ENDLESS_PROGRESS,
        claimedMilestones: [],
        recentRuns: [],
      };
    }
    const parsed = JSON.parse(raw) as Partial<EndlessProgress>;
    return {
      bestWave: typeof parsed.bestWave === 'number' ? Math.max(0, parsed.bestWave) : 0,
      bestScore: typeof parsed.bestScore === 'number' ? Math.max(0, parsed.bestScore) : 0,
      totalRuns: typeof parsed.totalRuns === 'number' ? Math.max(0, parsed.totalRuns) : 0,
      totalWavesCleared:
        typeof parsed.totalWavesCleared === 'number' ? Math.max(0, parsed.totalWavesCleared) : 0,
      totalEnemiesDefeated:
        typeof parsed.totalEnemiesDefeated === 'number'
          ? Math.max(0, parsed.totalEnemiesDefeated)
          : 0,
      totalBossesDefeated:
        typeof parsed.totalBossesDefeated === 'number'
          ? Math.max(0, parsed.totalBossesDefeated)
          : 0,
      bestRunDurationSec:
        typeof parsed.bestRunDurationSec === 'number'
          ? Math.max(0, parsed.bestRunDurationSec)
          : 0,
      highestCycleReached:
        typeof parsed.highestCycleReached === 'number'
          ? Math.max(1, parsed.highestCycleReached)
          : 1,
      claimedMilestones: Array.isArray(parsed.claimedMilestones)
        ? Array.from(
            new Set(parsed.claimedMilestones.filter((v): v is number => typeof v === 'number'))
          )
        : [],
      recentRuns: Array.isArray(parsed.recentRuns)
        ? parsed.recentRuns.slice(0, 6)
        : [],
    };
  } catch {
    return {
      ...DEFAULT_ENDLESS_PROGRESS,
      claimedMilestones: [],
      recentRuns: [],
    };
  }
}

export function saveEndlessProgress(progress: EndlessProgress): void {
  try {
    localStorage.setItem(ENDLESS_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetEndlessProgress(): EndlessProgress {
  const fresh: EndlessProgress = {
    ...DEFAULT_ENDLESS_PROGRESS,
    claimedMilestones: [],
    recentRuns: [],
  };
  saveEndlessProgress(fresh);
  return fresh;
}

export function recordEndlessRun(
  prev: EndlessProgress,
  outcome: MissionOutcome
): { next: EndlessProgress; isNewWaveRecord: boolean; isNewScoreRecord: boolean } {
  const waveReached = Math.max(1, outcome.waveReached ?? 1);
  const wavesCleared = Math.max(0, outcome.wavesCleared ?? 0);
  const score = Math.max(0, outcome.endlessScore ?? 0);
  const bosses = Math.max(0, outcome.bossesDefeatedCount ?? 0);
  const durationSec = Math.max(1, Math.round(outcome.durationSec ?? 0));
  const highestCycle = Math.max(1, outcome.highestSectorTier ?? 1);

  const isNewWaveRecord = wavesCleared > prev.bestWave;
  const isNewScoreRecord = score > prev.bestScore && score > 0;

  const entry: EndlessRunRecord = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    dateIso: new Date().toISOString(),
    waveReached,
    wavesCleared,
    score,
    enemiesDefeated: outcome.enemiesDefeated,
    bossesDefeated: bosses,
    durationSec,
    crystalsEarned: outcome.crystalsEarned,
  };

  const next: EndlessProgress = {
    ...prev,
    bestWave: Math.max(prev.bestWave, wavesCleared),
    bestScore: Math.max(prev.bestScore, score),
    totalRuns: prev.totalRuns + 1,
    totalWavesCleared: prev.totalWavesCleared + wavesCleared,
    totalEnemiesDefeated: prev.totalEnemiesDefeated + outcome.enemiesDefeated,
    totalBossesDefeated: prev.totalBossesDefeated + bosses,
    bestRunDurationSec: Math.max(prev.bestRunDurationSec, durationSec),
    highestCycleReached: Math.max(prev.highestCycleReached, highestCycle),
    recentRuns: [entry, ...prev.recentRuns].slice(0, 6),
  };

  saveEndlessProgress(next);
  return { next, isNewWaveRecord, isNewScoreRecord };
}

export function getUnclaimedEndlessMilestoneCount(progress: EndlessProgress): number {
  return ENDLESS_MILESTONES.filter(
    (m) => progress.bestWave >= m.wave && !progress.claimedMilestones.includes(m.wave)
  ).length;
}
