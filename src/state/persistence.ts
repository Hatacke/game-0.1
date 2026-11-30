import {
  BUILDINGS,
  DEFAULT_BASE_BUILDINGS,
  DEFAULT_CONSUMABLES,
  computePendingAlloy,
  createDefaultBaseState,
} from '../data/baseConfig';
import {
  CONSUMABLES,
  EXPEDITIONS,
  GRID_SIZE,
  GRID_STRUCTURES,
  computeGridResourceYields,
  getGridStructureById,
  migrateBuildingsToGrid,
  syncBuildingsSummary,
} from '../data/baseGridConfig';
import { MISSIONS, SKILLS_CATALOG, WEAPONS } from '../data/campaign';
import { generateDailyQuestsForDate, getTodayDateKey, syncDailyQuests } from '../data/dailyQuests';
import { evaluateUnlockedSkins, HERO_SKINS } from '../data/exoticWeaponsAndSkins';
import {
  AchievementId,
  ActiveExpedition,
  BaseGridItem,
  BaseState,
  BuildingId,
  ConsumableId,
  DeepRaidProgress,
  DeepRaidRecord,
  DiscoveryId,
  EnemyType,
  ExpeditionId,
  FieldObjectKind,
  GridStructureId,
  HeroSkinId,
  MusicThemeId,
  PlayerProgress,
  PlayerStats,
  SectorId,
  SkillId,
  WeaponId,
} from '../types/game';

const STORAGE_KEY = 'rubezh_chronicles_save_v1';

const BOSS_WEAPON_SECTOR_MAP: Array<{ sector: SectorId; missionId: string; weaponId: WeaponId }> = [
  { sector: 1, missionId: '1-4', weaponId: 'plasma_scatter' },
  { sector: 2, missionId: '2-4', weaponId: 'rail_lance' },
  { sector: 3, missionId: '3-4', weaponId: 'arc_projector' },
  { sector: 4, missionId: '4-4', weaponId: 'void_resonator' },
  { sector: 9, missionId: '9-5', weaponId: 'twin_gatling' },
  { sector: 10, missionId: '10-5', weaponId: 'cryo_blizzard' },
  { sector: 11, missionId: '11-5', weaponId: 'ricochet_disc' },
  { sector: 12, missionId: '12-5', weaponId: 'acid_launcher' },
  { sector: 13, missionId: '13-5', weaponId: 'wasp_missiles' },
  { sector: 14, missionId: '14-5', weaponId: 'prism_laser' },
  { sector: 15, missionId: '15-5', weaponId: 'grav_mortar' },
  { sector: 16, missionId: '16-5', weaponId: 'shadow_sniper' },
  { sector: 17, missionId: '17-5', weaponId: 'nova_rifle' },
  { sector: 18, missionId: '18-5', weaponId: 'quantum_splitter' },
  // Act III Exotic boss weapons (5.0)
  { sector: 39, missionId: '39-5', weaponId: 'singularity_cannon' },
  { sector: 42, missionId: '42-5', weaponId: 'tachyon_lance' },
  { sector: 43, missionId: '43-5', weaponId: 'astral_helix' },
  { sector: 45, missionId: '45-5', weaponId: 'chrono_reaver' },
  { sector: 48, missionId: '48-5', weaponId: 'beyond_catalyst' },
];

export const BASE_EQUIPPED_SKILLS: SkillId[] = ['pulse_wave', 'orbital_beam', 'stasis_storm'];

export const DEFAULT_SKILL_LEVELS: Record<SkillId, number> = Object.fromEntries(
  SKILLS_CATALOG.map((s) => [s.id, 1])
) as Record<SkillId, number>;

export const DEFAULT_STATS: PlayerStats = {
  totalEnemiesDefeated: 0,
  flawlessWinsCount: 0,
  totalCrystalsDestroyed: 0,
  totalSappersDefused: 0,
  totalOverdrivesUsed: 0,
  totalBossesDefeated: 0,
  totalInterceptKills: 0,
  maxBarrierShieldReached: false,
  totalEliteDefeated: 0,
  enemiesByType: {},
  fieldObjectsByKind: {},
  bossModulesDestroyed: 0,
  siegesWon: 0,
  flawlessSieges: 0,
  highestSiegeLevel: 0,
  weaponsUsedWins: {},
  skillsUsedTotal: 0,
  tacticalUpgradesBought: 0,
  goldSpentInCombat: 0,
  goldEarnedTotal: 0,
  streakFlawlessMissions: 0,
  bestFlawlessStreak: 0,
  alloyCollectedTotal: 0,
  techDataCollectedTotal: 0,
};

function createFreshStats(): PlayerStats {
  return {
    ...DEFAULT_STATS,
    enemiesByType: {},
    fieldObjectsByKind: {},
    weaponsUsedWins: {},
  };
}

export const DEFAULT_DEEP_RAID: DeepRaidProgress = {
  bestDepth: 0,
  bestScore: 0,
  totalRating: 0,
  totalRuns: 0,
  victories: 0,
  claimedRatingMilestones: [],
  recentRuns: [],
};

function createFreshDeepRaid(): DeepRaidProgress {
  return {
    ...DEFAULT_DEEP_RAID,
    claimedRatingMilestones: [],
    recentRuns: [],
  };
}

export const DEFAULT_PROGRESS: PlayerProgress = {
  unlockedMissionIndex: 0,
  missionStars: {},
  crystals: 30,
  alloy: 75,
  techData: 20,
  plasma: 12,
  nanites: 18,
  swarmCores: 0,
  base: createDefaultBaseState(),
  metaUpgrades: {
    attack: 0,
    bastionHp: 0,
    goldIncome: 0,
    skillPower: 0,
  },
  discoveredEnemies: ['scout'],
  clearedSectors: [],
  campaignCompleted: false,
  muted: false,
  musicVolume: 0.75,
  sfxVolume: 0.85,
  stats: createFreshStats(),
  claimedAchievements: [],
  seenIntelIds: [],
  dailyQuests: generateDailyQuestsForDate(getTodayDateKey()),
  selectedWeapon: 'pulse_rifle',
  unlockedWeapons: ['pulse_rifle'],
  equippedSkills: [...BASE_EQUIPPED_SKILLS],
  unlockedSkills: [...BASE_EQUIPPED_SKILLS],
  skillLevels: { ...DEFAULT_SKILL_LEVELS },
  commanderName: 'Командир',
  selectedSkin: 'vanguard_default',
  unlockedSkins: ['vanguard_default'],
  hapticsEnabled: true,
  performanceMode: 'auto',
  musicTheme: 'adaptive',
  deepRaid: createFreshDeepRaid(),
};

function sanitizeCountRecord<K extends string>(
  raw: unknown
): Partial<Record<K, number>> {
  const result: Partial<Record<K, number>> = {};
  if (raw && typeof raw === 'object') {
    for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
      if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
        result[key as K] = Math.floor(val);
      }
    }
  }
  return result;
}

function sanitizeBaseState(rawBase: Partial<BaseState> | undefined, now = Date.now()): BaseState {
  const buildings: Record<BuildingId, number> = { ...DEFAULT_BASE_BUILDINGS };
  for (const def of BUILDINGS) {
    const rawLv = rawBase?.buildings?.[def.id];
    if (typeof rawLv === 'number' && Number.isFinite(rawLv)) {
      buildings[def.id] = Math.max(0, Math.min(def.maxLevel, Math.floor(rawLv)));
    }
  }
  buildings.command_center = Math.max(1, buildings.command_center);

  const clampTs = (val: unknown) =>
    typeof val === 'number' && Number.isFinite(val) ? Math.min(now, Math.max(0, val)) : now;

  const lastAlloyCollectAt = clampTs(rawBase?.lastAlloyCollectAt);
  const lastPlasmaCollectAt = clampTs(rawBase?.lastPlasmaCollectAt);
  const lastNanitesCollectAt = clampTs(rawBase?.lastNanitesCollectAt);
  const siegeLevel =
    typeof rawBase?.siegeLevel === 'number' && Number.isFinite(rawBase.siegeLevel)
      ? Math.max(1, Math.floor(rawBase.siegeLevel))
      : 1;

  const hadLegacyBase = Boolean(rawBase);
  const alreadyMigrated16 = Boolean(rawBase?.migratedTo16);
  const coordOffset = hadLegacyBase && !alreadyMigrated16 ? 2 : 0;

  let expansionStage: number = hadLegacyBase && !alreadyMigrated16 ? 2 : 0;
  if (typeof rawBase?.expansionStage === 'number' && Number.isFinite(rawBase.expansionStage)) {
    expansionStage = Math.max(0, Math.min(4, Math.floor(rawBase.expansionStage)));
    if (hadLegacyBase && !alreadyMigrated16) {
      expansionStage = Math.max(2, expansionStage);
    }
  }

  const validStructIds = new Set<GridStructureId>(GRID_STRUCTURES.map((s) => s.id));
  let gridItems: BaseGridItem[] = [];

  if (Array.isArray(rawBase?.gridItems) && rawBase.gridItems.length > 0) {
    const seenUids = new Set<string>();
    for (const rawItem of rawBase.gridItems) {
      if (!rawItem || typeof rawItem !== 'object') continue;
      if (!validStructIds.has(rawItem.defId)) continue;
      const def = getGridStructureById(rawItem.defId);
      const size = def.size;
      const x =
        typeof rawItem.x === 'number'
          ? Math.max(0, Math.min(GRID_SIZE - size, Math.floor(rawItem.x) + coordOffset))
          : 7;
      const y =
        typeof rawItem.y === 'number'
          ? Math.max(0, Math.min(GRID_SIZE - size, Math.floor(rawItem.y) + coordOffset))
          : 7;
      const level =
        typeof rawItem.level === 'number' && Number.isFinite(rawItem.level)
          ? Math.max(1, Math.min(def.maxLevel, Math.floor(rawItem.level)))
          : 1;
      let uid = typeof rawItem.uid === 'string' && rawItem.uid.trim() ? rawItem.uid : `${def.id}_${gridItems.length}`;
      while (seenUids.has(uid)) uid = `${uid}_d`;
      seenUids.add(uid);

      const overlaps = gridItems.some(
        (ex) => x < ex.x + ex.width && x + size > ex.x && y < ex.y + ex.height && y + size > ex.y
      );
      if (overlaps) continue;

      gridItems.push({
        uid,
        defId: def.id,
        x,
        y,
        width: size,
        height: size,
        level,
        specId: rawItem.specId === 'a' || rawItem.specId === 'b' ? rawItem.specId : undefined,
        overclockUntil:
          typeof rawItem.overclockUntil === 'number' && Number.isFinite(rawItem.overclockUntil)
            ? rawItem.overclockUntil
            : undefined,
      });
    }
  }

  if (gridItems.length === 0 || !gridItems.some((i) => i.defId === 'command_center')) {
    gridItems = migrateBuildingsToGrid(buildings);
    if (hadLegacyBase && !alreadyMigrated16) {
      expansionStage = Math.max(2, expansionStage);
    }
  }

  const syncedBuildings = syncBuildingsSummary(gridItems, buildings);

  const validExpIds = new Set<ExpeditionId>(EXPEDITIONS.map((e) => e.id));
  const expeditions: ActiveExpedition[] = [];
  if (Array.isArray(rawBase?.expeditions)) {
    for (const ex of rawBase.expeditions) {
      if (!ex || !validExpIds.has(ex.expeditionId)) continue;
      if (typeof ex.startedAt !== 'number' || typeof ex.endsAt !== 'number') continue;
      expeditions.push({
        uid: typeof ex.uid === 'string' ? ex.uid : `exp_${expeditions.length}`,
        expeditionId: ex.expeditionId,
        startedAt: ex.startedAt,
        endsAt: ex.endsAt,
      });
    }
  }

  const consumables: Record<ConsumableId, number> = { ...DEFAULT_CONSUMABLES };
  if (rawBase?.consumables && typeof rawBase.consumables === 'object') {
    for (const cDef of CONSUMABLES) {
      const val = rawBase.consumables[cDef.id];
      if (typeof val === 'number' && Number.isFinite(val)) {
        consumables[cDef.id] = Math.max(0, Math.min(cDef.maxStack, Math.floor(val)));
      }
    }
  }

  const onboardingClaimed = Array.isArray(rawBase?.onboardingClaimed)
    ? Array.from(
        new Set(rawBase.onboardingClaimed.filter((id): id is string => typeof id === 'string'))
      )
    : [];

  return {
    buildings: syncedBuildings,
    lastAlloyCollectAt,
    lastPlasmaCollectAt,
    lastNanitesCollectAt,
    siegeLevel,
    gridItems,
    expeditions,
    consumables,
    expansionStage: Math.max(0, Math.min(4, expansionStage)) as 0 | 1 | 2 | 3 | 4,
    onboardingClaimed,
    migratedTo16: true,
  };
}

export function collectBaseAlloy(
  progress: PlayerProgress,
  now = Date.now()
): { nextProgress: PlayerProgress; collected: number } {
  const yields = computeGridResourceYields(progress.base, now);
  const pending = yields.alloy.pending > 0 ? yields.alloy.pending : computePendingAlloy(progress.base, now).pending;
  if (pending <= 0) {
    return { nextProgress: progress, collected: 0 };
  }
  return {
    collected: pending,
    nextProgress: {
      ...progress,
      alloy: progress.alloy + pending,
      base: {
        ...progress.base,
        lastAlloyCollectAt: now,
      },
      stats: {
        ...progress.stats,
        alloyCollectedTotal: progress.stats.alloyCollectedTotal + pending,
      },
    },
  };
}

export function collectAllBaseResources(
  progress: PlayerProgress,
  now = Date.now()
): {
  nextProgress: PlayerProgress;
  alloyGain: number;
  plasmaGain: number;
  nanitesGain: number;
} {
  const yields = computeGridResourceYields(progress.base, now);
  const alloyGain = yields.alloy.pending;
  const plasmaGain = yields.plasma.pending;
  const nanitesGain = yields.nanites.pending;
  if (alloyGain <= 0 && plasmaGain <= 0 && nanitesGain <= 0) {
    return { nextProgress: progress, alloyGain: 0, plasmaGain: 0, nanitesGain: 0 };
  }
  return {
    alloyGain,
    plasmaGain,
    nanitesGain,
    nextProgress: {
      ...progress,
      alloy: progress.alloy + alloyGain,
      plasma: (progress.plasma || 0) + plasmaGain,
      nanites: (progress.nanites || 0) + nanitesGain,
      base: {
        ...progress.base,
        lastAlloyCollectAt: alloyGain > 0 ? now : progress.base.lastAlloyCollectAt,
        lastPlasmaCollectAt: plasmaGain > 0 ? now : progress.base.lastPlasmaCollectAt,
        lastNanitesCollectAt: nanitesGain > 0 ? now : progress.base.lastNanitesCollectAt,
      },
      stats: {
        ...progress.stats,
        alloyCollectedTotal: progress.stats.alloyCollectedTotal + alloyGain,
      },
    },
  };
}

export function loadProgress(): PlayerProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_PROGRESS,
        base: createDefaultBaseState(),
        metaUpgrades: { ...DEFAULT_PROGRESS.metaUpgrades },
        stats: createFreshStats(),
        claimedAchievements: [],
        seenIntelIds: [],
        dailyQuests: generateDailyQuestsForDate(getTodayDateKey()),
        selectedWeapon: 'pulse_rifle',
        unlockedWeapons: ['pulse_rifle'],
        equippedSkills: [...BASE_EQUIPPED_SKILLS],
        unlockedSkills: [...BASE_EQUIPPED_SKILLS],
        skillLevels: { ...DEFAULT_SKILL_LEVELS },
        unlockedSkins: ['vanguard_default'],
        deepRaid: createFreshDeepRaid(),
      };
    }
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    const maxIdx = MISSIONS.length - 1;
    const clearedSectors = Array.isArray(parsed.clearedSectors)
      ? (Array.from(new Set(parsed.clearedSectors)) as SectorId[])
      : [];
    const parsedStats = parsed.stats;

    const missionStars =
      parsed.missionStars && typeof parsed.missionStars === 'object' ? parsed.missionStars : {};
    const baseUnlocked =
      typeof parsed.unlockedMissionIndex === 'number'
        ? Math.max(0, Math.min(maxIdx, parsed.unlockedMissionIndex))
        : 0;
    const migratedUnlocked =
      (missionStars['8-4'] || 0) > 0 && baseUnlocked < 32
        ? Math.min(maxIdx, 32)
        : baseUnlocked;

    const validWeaponIds = new Set<WeaponId>(WEAPONS.map((w) => w.id));
    const unlockedSet = new Set<WeaponId>(['pulse_rifle']);
    if (Array.isArray(parsed.unlockedWeapons)) {
      for (const wId of parsed.unlockedWeapons) {
        if (validWeaponIds.has(wId)) unlockedSet.add(wId);
      }
    }
    for (const mapping of BOSS_WEAPON_SECTOR_MAP) {
      if (clearedSectors.includes(mapping.sector) || (missionStars[mapping.missionId] || 0) > 0) {
        unlockedSet.add(mapping.weaponId);
      }
    }
    const unlockedWeapons = Array.from(unlockedSet);
    const selectedWeapon: WeaponId =
      parsed.selectedWeapon && unlockedSet.has(parsed.selectedWeapon)
        ? parsed.selectedWeapon
        : 'pulse_rifle';

    const stats: PlayerStats = {
      totalEnemiesDefeated:
        typeof parsedStats?.totalEnemiesDefeated === 'number'
          ? Math.max(0, parsedStats.totalEnemiesDefeated)
          : 0,
      flawlessWinsCount:
        typeof parsedStats?.flawlessWinsCount === 'number'
          ? Math.max(0, parsedStats.flawlessWinsCount)
          : 0,
      totalCrystalsDestroyed:
        typeof parsedStats?.totalCrystalsDestroyed === 'number'
          ? Math.max(0, parsedStats.totalCrystalsDestroyed)
          : 0,
      totalSappersDefused:
        typeof parsedStats?.totalSappersDefused === 'number'
          ? Math.max(0, parsedStats.totalSappersDefused)
          : 0,
      totalOverdrivesUsed:
        typeof parsedStats?.totalOverdrivesUsed === 'number'
          ? Math.max(0, parsedStats.totalOverdrivesUsed)
          : 0,
      totalBossesDefeated:
        typeof parsedStats?.totalBossesDefeated === 'number'
          ? Math.max(clearedSectors.length, parsedStats.totalBossesDefeated)
          : clearedSectors.length,
      totalInterceptKills:
        typeof parsedStats?.totalInterceptKills === 'number'
          ? Math.max(0, parsedStats.totalInterceptKills)
          : 0,
      maxBarrierShieldReached: Boolean(parsedStats?.maxBarrierShieldReached),
      totalEliteDefeated:
        typeof parsedStats?.totalEliteDefeated === 'number'
          ? Math.max(0, parsedStats.totalEliteDefeated)
          : 0,
      enemiesByType: sanitizeCountRecord<EnemyType>(parsedStats?.enemiesByType),
      fieldObjectsByKind: sanitizeCountRecord<FieldObjectKind>(parsedStats?.fieldObjectsByKind),
      bossModulesDestroyed:
        typeof parsedStats?.bossModulesDestroyed === 'number'
          ? Math.max(0, parsedStats.bossModulesDestroyed)
          : 0,
      siegesWon:
        typeof parsedStats?.siegesWon === 'number' ? Math.max(0, parsedStats.siegesWon) : 0,
      flawlessSieges:
        typeof parsedStats?.flawlessSieges === 'number'
          ? Math.max(0, parsedStats.flawlessSieges)
          : 0,
      highestSiegeLevel:
        typeof parsedStats?.highestSiegeLevel === 'number'
          ? Math.max(0, parsedStats.highestSiegeLevel)
          : 0,
      weaponsUsedWins: sanitizeCountRecord<WeaponId>(parsedStats?.weaponsUsedWins),
      skillsUsedTotal:
        typeof parsedStats?.skillsUsedTotal === 'number'
          ? Math.max(0, parsedStats.skillsUsedTotal)
          : 0,
      tacticalUpgradesBought:
        typeof parsedStats?.tacticalUpgradesBought === 'number'
          ? Math.max(0, parsedStats.tacticalUpgradesBought)
          : 0,
      goldSpentInCombat:
        typeof parsedStats?.goldSpentInCombat === 'number'
          ? Math.max(0, parsedStats.goldSpentInCombat)
          : 0,
      goldEarnedTotal:
        typeof parsedStats?.goldEarnedTotal === 'number'
          ? Math.max(0, parsedStats.goldEarnedTotal)
          : 0,
      streakFlawlessMissions:
        typeof parsedStats?.streakFlawlessMissions === 'number'
          ? Math.max(0, parsedStats.streakFlawlessMissions)
          : 0,
      bestFlawlessStreak:
        typeof parsedStats?.bestFlawlessStreak === 'number'
          ? Math.max(0, parsedStats.bestFlawlessStreak)
          : 0,
      alloyCollectedTotal:
        typeof parsedStats?.alloyCollectedTotal === 'number'
          ? Math.max(0, parsedStats.alloyCollectedTotal)
          : 0,
      techDataCollectedTotal:
        typeof parsedStats?.techDataCollectedTotal === 'number'
          ? Math.max(0, parsedStats.techDataCollectedTotal)
          : 0,
    };

    const validSkillIds = new Set<SkillId>(SKILLS_CATALOG.map((s) => s.id));
    const unlockedSkillSet = new Set<SkillId>(BASE_EQUIPPED_SKILLS);
    if (Array.isArray(parsed.unlockedSkills)) {
      for (const sId of parsed.unlockedSkills) {
        if (validSkillIds.has(sId)) unlockedSkillSet.add(sId);
      }
    }
    // Preserve legacy 1.x contract unlocks if already earned
    if (stats.totalInterceptKills >= 25) unlockedSkillSet.add('gravity_well');
    if (stats.totalCrystalsDestroyed >= 30) unlockedSkillSet.add('interceptor_drone');
    if (stats.flawlessWinsCount >= 5) unlockedSkillSet.add('core_overcharge');
    for (const def of SKILLS_CATALOG) {
      if (!def.synthesis) unlockedSkillSet.add(def.id);
    }

    const unlockedSkills = Array.from(unlockedSkillSet);

    const skillLevels: Record<SkillId, number> = { ...DEFAULT_SKILL_LEVELS };
    for (const def of SKILLS_CATALOG) {
      const rawLv = parsed.skillLevels?.[def.id];
      if (typeof rawLv === 'number' && Number.isFinite(rawLv)) {
        skillLevels[def.id] = Math.max(1, Math.min(def.maxLevel, Math.floor(rawLv)));
      }
    }

    const equippedList: SkillId[] = [];
    if (Array.isArray(parsed.equippedSkills)) {
      for (const sId of parsed.equippedSkills) {
        if (unlockedSkillSet.has(sId) && !equippedList.includes(sId)) {
          equippedList.push(sId);
        }
        if (equippedList.length === 3) break;
      }
    }
    for (const fallback of unlockedSkills) {
      if (equippedList.length >= 3) break;
      if (!equippedList.includes(fallback)) equippedList.push(fallback);
    }

    const base = sanitizeBaseState(parsed.base);
    const campaignCompleted =
      Boolean(parsed.campaignCompleted) && clearedSectors.includes(18);

    const rawRaid = parsed.deepRaid;
    const recentRuns: DeepRaidRecord[] = Array.isArray(rawRaid?.recentRuns)
      ? rawRaid.recentRuns
          .filter((r) => r && typeof r.id === 'string' && typeof r.depth === 'number')
          .slice(0, 12)
      : [];
    const deepRaid: DeepRaidProgress = {
      bestDepth:
        typeof rawRaid?.bestDepth === 'number'
          ? Math.max(0, Math.min(10, Math.floor(rawRaid.bestDepth)))
          : 0,
      bestScore: typeof rawRaid?.bestScore === 'number' ? Math.max(0, Math.floor(rawRaid.bestScore)) : 0,
      totalRating:
        typeof rawRaid?.totalRating === 'number' ? Math.max(0, Math.floor(rawRaid.totalRating)) : 0,
      totalRuns: typeof rawRaid?.totalRuns === 'number' ? Math.max(0, Math.floor(rawRaid.totalRuns)) : 0,
      victories: typeof rawRaid?.victories === 'number' ? Math.max(0, Math.floor(rawRaid.victories)) : 0,
      claimedRatingMilestones: Array.isArray(rawRaid?.claimedRatingMilestones)
        ? Array.from(
            new Set(rawRaid.claimedRatingMilestones.filter((n): n is number => typeof n === 'number'))
          )
        : [],
      recentRuns,
    };

    const validSkinIds = new Set<HeroSkinId>(HERO_SKINS.map((s) => s.id));
    const parsedSkins: HeroSkinId[] = Array.isArray(parsed.unlockedSkins)
      ? parsed.unlockedSkins.filter((id): id is HeroSkinId => validSkinIds.has(id as HeroSkinId))
      : ['vanguard_default'];

    const commanderName =
      typeof parsed.commanderName === 'string' && parsed.commanderName.trim().length > 0
        ? parsed.commanderName.trim().slice(0, 18)
        : 'Командир';
    const hapticsEnabled =
      typeof parsed.hapticsEnabled === 'boolean' ? parsed.hapticsEnabled : true;
    const performanceMode: 'auto' | 'high_fps' =
      parsed.performanceMode === 'high_fps' ? 'high_fps' : 'auto';
    const musicTheme: MusicThemeId =
      parsed.musicTheme === 'synthwave' || parsed.musicTheme === 'ambient'
        ? parsed.musicTheme
        : 'adaptive';

    const assembled: PlayerProgress = {
      unlockedMissionIndex: migratedUnlocked,
      missionStars,
      crystals:
        typeof parsed.crystals === 'number'
          ? Math.max(0, parsed.crystals)
          : DEFAULT_PROGRESS.crystals,
      alloy:
        typeof parsed.alloy === 'number' ? Math.max(0, parsed.alloy) : DEFAULT_PROGRESS.alloy,
      techData:
        typeof parsed.techData === 'number'
          ? Math.max(0, parsed.techData)
          : DEFAULT_PROGRESS.techData,
      plasma:
        typeof parsed.plasma === 'number'
          ? Math.max(0, parsed.plasma)
          : DEFAULT_PROGRESS.plasma,
      nanites:
        typeof parsed.nanites === 'number'
          ? Math.max(0, parsed.nanites)
          : DEFAULT_PROGRESS.nanites,
      swarmCores:
        typeof parsed.swarmCores === 'number'
          ? Math.max(0, parsed.swarmCores)
          : DEFAULT_PROGRESS.swarmCores,
      base,
      metaUpgrades: {
        attack: Math.max(0, Math.min(40, Math.floor(parsed.metaUpgrades?.attack ?? 0))),
        bastionHp: Math.max(0, Math.min(40, Math.floor(parsed.metaUpgrades?.bastionHp ?? 0))),
        goldIncome: Math.max(0, Math.min(40, Math.floor(parsed.metaUpgrades?.goldIncome ?? 0))),
        skillPower: Math.max(0, Math.min(40, Math.floor(parsed.metaUpgrades?.skillPower ?? 0))),
      },
      discoveredEnemies: Array.isArray(parsed.discoveredEnemies)
        ? (Array.from(new Set(['scout', ...parsed.discoveredEnemies])) as EnemyType[])
        : ['scout'],
      clearedSectors,
      campaignCompleted,
      muted: Boolean(parsed.muted),
      musicVolume:
        typeof parsed.musicVolume === 'number'
          ? Math.max(0, Math.min(1, parsed.musicVolume))
          : DEFAULT_PROGRESS.musicVolume,
      sfxVolume:
        typeof parsed.sfxVolume === 'number'
          ? Math.max(0, Math.min(1, parsed.sfxVolume))
          : DEFAULT_PROGRESS.sfxVolume,
      stats,
      claimedAchievements: Array.isArray(parsed.claimedAchievements)
        ? (Array.from(new Set(parsed.claimedAchievements)) as AchievementId[])
        : [],
      seenIntelIds: Array.isArray(parsed.seenIntelIds)
        ? (Array.from(new Set(parsed.seenIntelIds)) as DiscoveryId[])
        : [],
      dailyQuests: syncDailyQuests(parsed.dailyQuests),
      selectedWeapon,
      unlockedWeapons,
      equippedSkills: equippedList,
      unlockedSkills,
      skillLevels,
      commanderName,
      selectedSkin: 'vanguard_default',
      unlockedSkins: parsedSkins,
      hapticsEnabled,
      performanceMode,
      musicTheme,
      deepRaid,
    };

    const evaluatedSkins = evaluateUnlockedSkins(assembled);
    assembled.unlockedSkins = evaluatedSkins;
    assembled.selectedSkin =
      parsed.selectedSkin && evaluatedSkins.includes(parsed.selectedSkin)
        ? parsed.selectedSkin
        : 'vanguard_default';

    return assembled;
  } catch {
    return {
      ...DEFAULT_PROGRESS,
      base: createDefaultBaseState(),
      metaUpgrades: { ...DEFAULT_PROGRESS.metaUpgrades },
      stats: createFreshStats(),
      claimedAchievements: [],
      seenIntelIds: [],
      dailyQuests: generateDailyQuestsForDate(getTodayDateKey()),
      selectedWeapon: 'pulse_rifle',
      unlockedWeapons: ['pulse_rifle'],
      equippedSkills: [...BASE_EQUIPPED_SKILLS],
      unlockedSkills: [...BASE_EQUIPPED_SKILLS],
      skillLevels: { ...DEFAULT_SKILL_LEVELS },
      unlockedSkins: ['vanguard_default'],
      deepRaid: createFreshDeepRaid(),
    };
  }
}

export function saveProgress(progress: PlayerProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
}

export function exportProgressJson(progress: PlayerProgress): string {
  return JSON.stringify(progress);
}

export function importProgressJson(rawJson: string): PlayerProgress | null {
  try {
    const parsed = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== 'object') return null;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
    return loadProgress();
  } catch {
    return null;
  }
}

export function resetProgress(): PlayerProgress {
  const fresh: PlayerProgress = {
    ...DEFAULT_PROGRESS,
    base: createDefaultBaseState(),
    metaUpgrades: { ...DEFAULT_PROGRESS.metaUpgrades },
    discoveredEnemies: ['scout'],
    clearedSectors: [],
    missionStars: {},
    stats: createFreshStats(),
    claimedAchievements: [],
    seenIntelIds: [],
    dailyQuests: generateDailyQuestsForDate(getTodayDateKey()),
    selectedWeapon: 'pulse_rifle',
    unlockedWeapons: ['pulse_rifle'],
    equippedSkills: [...BASE_EQUIPPED_SKILLS],
    unlockedSkills: [...BASE_EQUIPPED_SKILLS],
    skillLevels: { ...DEFAULT_SKILL_LEVELS },
    unlockedSkins: ['vanguard_default'],
    deepRaid: createFreshDeepRaid(),
  };
  saveProgress(fresh);
  return fresh;
}
