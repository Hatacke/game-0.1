import {
  BUILDINGS,
  DEFAULT_BASE_BUILDINGS,
  DEFAULT_CONSUMABLES,
  computePendingAlloy,
  createDefaultBaseState,
} from '../data/baseConfig';
import {
  CONSUMABLES,
  CollectorResourceKind,
  EXPEDITIONS,
  GRID_SIZE,
  GRID_STRUCTURES,
  computeCollectorStates,
  computeSingleCollectorState,
  finalizeCompletedConstructions,
  findFreeSpotAroundCenter,
  getCollectorResourceKind,
  getGridStructureById,
  getResourceStorageCaps,
  getUnlockedBounds,
  isCollectorBuildingId,
  migrateBuildingsToGrid,
  syncBuildingsSummary,
} from '../data/baseGridConfig';
import {
  getBossWeapons,
  getWeaponsUnlockedByForgeLevel,
  MISSIONS,
  SKILLS_CATALOG,
  WEAPONS,
} from '../data/campaign';
import { getSectorBossMissionId, getSectorFirstMissionIndex } from '../data/campaignActs';
import {
  computePendingDiamondMineYield,
  getBossDiamondKey,
  getBossDiamondReward,
} from '../data/diamondContent';
import { generateDailyQuestsForDate, getTodayDateKey, syncDailyQuests } from '../data/dailyQuests';
import { DEFAULT_DAILY_RIFT_PROGRESS } from '../config/dailyRift';
import { DEFAULT_LOGIN_STREAK, sanitizeLoginStreak } from '../config/loginStreak';
import { DEFAULT_REFLEX_MODE, sanitizeReflexMode } from '../config/reflexMode';
import { evaluateUnlockedSkins, HERO_SKINS } from '../data/exoticWeaponsAndSkins';
import { isBuildingEligibleForMastery } from '../data/buildingMasteryBuffs';
import { clampDiamondWeaponLevel, isDiamondWeaponId } from '../data/diamondWeaponUpgrades';
import { isValidBaseDefenseUltId } from '../data/baseDefenseUlts';
import {
  AchievementId,
  ActiveExpedition,
  BaseGridItem,
  BaseState,
  BuildingId,
  BuildingMasteryBuffsMap,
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
  SupportHeroKind,
  TurretFirePriority,
  TutorialFlags,
  TutorialStepId,
  WeaponId,
} from '../types/game';

const STORAGE_KEY = 'rubezh_chronicles_save_v1';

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
  diamonds: 0,
  claimedBossDiamondIds: [],
  garrison: { firepowerLevel: 0, armorLevel: 0, tacticalAiLevel: 0, nanoArmorLevel: 0 },
  techProtocols: {
    build_optimization: 0,
    drone_logistics: 0,
    skill_sync: 0,
    crit_calibration: 0,
    combo_resonator: 0,
    module_breaker: 0,
    bastion_nano_regen: 0,
    perimeter_self_repair: 0,
    hero_nano_revive: 0,
    consumable_trap_amp: 0,
    quantum_collector: 0,
  },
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
  claimedMissions100: [],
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
  selectedSupportHero: undefined,
  campaignGridV2: true,
  campaignGridV3: true,
  tutorialStep: 'combat_controls',
  tutorialCompleted: false,
  tutorialFlags: {},
  dailyRift: { ...DEFAULT_DAILY_RIFT_PROGRESS },
  buildingMasteryBuffs: {},
  diamondWeaponLevels: {},
  loginStreak: { ...DEFAULT_LOGIN_STREAK, claimedMilestones: [] },
  reflexMode: { ...DEFAULT_REFLEX_MODE, claimedDiamondMilestones: [] },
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
  const alreadyMigrated24 = Boolean(rawBase?.migratedTo24);
  const alreadyMigrated30 = Boolean(rawBase?.migratedTo30);
  const alreadyMigratedTurrets2x2 = Boolean(rawBase?.migratedTurrets2x2);
  const coordOffset = alreadyMigrated30
    ? 0
    : alreadyMigrated24
      ? 3
      : hadLegacyBase && !alreadyMigrated16
        ? 8
        : 6;

  let expansionStage = 0;
  if (typeof rawBase?.expansionStage === 'number' && Number.isFinite(rawBase.expansionStage)) {
    const rawStage = Math.max(0, Math.floor(rawBase.expansionStage));
    if (alreadyMigrated30 || alreadyMigrated24) {
      expansionStage = Math.min(4, rawStage);
    } else {
      // Map legacy 0..4 (8x8..16x16) cleanly to 0..3
      expansionStage = rawStage >= 4 ? 3 : rawStage === 3 ? 2 : rawStage === 2 ? 1 : 0;
    }
  }

  const validStructIds = new Set<GridStructureId>(GRID_STRUCTURES.map((s) => s.id));
  let gridItems: BaseGridItem[] = [];

  if (Array.isArray(rawBase?.gridItems) && rawBase.gridItems.length > 0) {
    const seenUids = new Set<string>();
    const validPriority = (p: unknown): TurretFirePriority | undefined =>
      p === 'nearest' || p === 'strongest' || p === 'fastest' ? p : undefined;

    // Place Command Center first, then 2x2 buildings/turrets/heroes, then 1x1 radar, then walls/traps
    const sortedRaw = [...rawBase.gridItems].sort((a, b) => {
      const rank = (item: Partial<BaseGridItem> | undefined) => {
        if (!item?.defId || !validStructIds.has(item.defId)) return 99;
        if (item.defId === 'command_center') return 0;
        const d = getGridStructureById(item.defId);
        if (d.size === 2) return 1;
        if (!d.isWall && !d.isTrap) return 2;
        return 3;
      };
      return rank(a) - rank(b);
    });

    for (const rawItem of sortedRaw) {
      if (!rawItem || typeof rawItem !== 'object') continue;
      if (!validStructIds.has(rawItem.defId)) continue;
      const def = getGridStructureById(rawItem.defId);
      const size = def.size;
      const rawX =
        typeof rawItem.x === 'number'
          ? Math.max(0, Math.min(GRID_SIZE - size, Math.floor(rawItem.x) + coordOffset))
          : 13;
      const rawY =
        typeof rawItem.y === 'number'
          ? Math.max(0, Math.min(GRID_SIZE - size, Math.floor(rawItem.y) + coordOffset))
          : 13;
      const prefX = !alreadyMigrated30 && !alreadyMigrated24 && def.id === 'command_center' ? 13 : rawX;
      const prefY = !alreadyMigrated30 && !alreadyMigrated24 && def.id === 'command_center' ? 13 : rawY;

      const rawConstructionEnd =
        typeof rawItem.constructionEndTime === 'number' &&
        Number.isFinite(rawItem.constructionEndTime) &&
        rawItem.constructionEndTime > 0
          ? rawItem.constructionEndTime
          : null;
      const rawConstructionDuration =
        typeof rawItem.constructionDuration === 'number' &&
        Number.isFinite(rawItem.constructionDuration) &&
        rawItem.constructionDuration > 0
          ? rawItem.constructionDuration
          : undefined;
      const rawTargetLevel =
        typeof rawItem.constructionTargetLevel === 'number' &&
        Number.isFinite(rawItem.constructionTargetLevel)
          ? Math.max(1, Math.min(def.maxLevel, Math.floor(rawItem.constructionTargetLevel)))
          : undefined;

      // Backward compatibility: older saves without constructionEndTime always have level >= 1.
      // Allow level = 0 only when actively under Lv 0->1 construction.
      const allowZeroLevel = rawConstructionEnd !== null && (rawTargetLevel ?? 1) === 1;
      const level =
        typeof rawItem.level === 'number' && Number.isFinite(rawItem.level)
          ? Math.max(allowZeroLevel ? 0 : 1, Math.min(def.maxLevel, Math.floor(rawItem.level)))
          : 1;

      const rawSpent =
        rawItem.constructionSpent && typeof rawItem.constructionSpent === 'object'
          ? {
              alloy: Math.max(0, Math.floor(Number(rawItem.constructionSpent.alloy) || 0)),
              crystals: Math.max(0, Math.floor(Number(rawItem.constructionSpent.crystals) || 0)),
              plasma: Math.max(0, Math.floor(Number(rawItem.constructionSpent.plasma) || 0)),
              nanites: Math.max(0, Math.floor(Number(rawItem.constructionSpent.nanites) || 0)),
              techData: Math.max(0, Math.floor(Number(rawItem.constructionSpent.techData) || 0)),
              swarmCores: Math.max(0, Math.floor(Number(rawItem.constructionSpent.swarmCores) || 0)),
            }
          : undefined;

      let uid =
        typeof rawItem.uid === 'string' && rawItem.uid.trim()
          ? rawItem.uid
          : `${def.id}_${gridItems.length}`;
      while (seenUids.has(uid)) uid = `${uid}_d`;
      seenUids.add(uid);

      let finalX = prefX;
      let finalY = prefY;
      const bounds = getUnlockedBounds(expansionStage);
      const outOfBounds =
        finalX < bounds.min ||
        finalY < bounds.min ||
        finalX + size - 1 > bounds.max ||
        finalY + size - 1 > bounds.max;
      const overlaps =
        outOfBounds ||
        gridItems.some(
          (ex) =>
            finalX < ex.x + ex.width &&
            finalX + size > ex.x &&
            finalY < ex.y + ex.height &&
            finalY + size > ex.y
        );

      if (overlaps || !alreadyMigrated24 || (!alreadyMigratedTurrets2x2 && def.isTurret && overlaps)) {
        const spot = findFreeSpotAroundCenter(
          gridItems,
          size,
          size,
          prefX,
          prefY,
          expansionStage
        );
        if (!spot) continue;
        finalX = spot.x;
        finalY = spot.y;
      }

      const rawStoredAmount =
        typeof rawItem.storedAmount === 'number' &&
        Number.isFinite(rawItem.storedAmount) &&
        rawItem.storedAmount >= 0
          ? rawItem.storedAmount
          : undefined;
      const rawLastCollectedAt =
        typeof rawItem.lastCollectedAt === 'number' &&
        Number.isFinite(rawItem.lastCollectedAt) &&
        rawItem.lastCollectedAt > 0
          ? rawItem.lastCollectedAt
          : undefined;

      gridItems.push({
        uid,
        defId: def.id,
        x: finalX,
        y: finalY,
        width: size,
        height: size,
        level,
        specId: rawItem.specId === 'a' || rawItem.specId === 'b' ? rawItem.specId : undefined,
        buildEndsAt:
          typeof rawItem.buildEndsAt === 'number' && Number.isFinite(rawItem.buildEndsAt)
            ? rawItem.buildEndsAt
            : undefined,
        plasmaBoostsUsed:
          typeof rawItem.plasmaBoostsUsed === 'number' && Number.isFinite(rawItem.plasmaBoostsUsed)
            ? Math.max(0, Math.min(2, Math.floor(rawItem.plasmaBoostsUsed)))
            : undefined,
        priority: validPriority(rawItem.priority),
        constructionEndTime: rawConstructionEnd,
        ...(rawConstructionEnd !== null
          ? {
              constructionDuration: rawConstructionDuration,
              constructionTargetLevel: rawTargetLevel ?? Math.min(def.maxLevel, level + 1),
              constructionSpent: rawSpent,
            }
          : {}),
        ...(rawStoredAmount !== undefined ? { storedAmount: rawStoredAmount } : {}),
        ...(rawLastCollectedAt !== undefined ? { lastCollectedAt: rawLastCollectedAt } : {}),
      });
    }
  }

  if (gridItems.length === 0 || !gridItems.some((i) => i.defId === 'command_center')) {
    gridItems = migrateBuildingsToGrid(buildings);
  }

  // Offline auto-completion: finalize any construction whose timer elapsed while closed
  const preFinalizeBase: BaseState = {
    buildings,
    lastAlloyCollectAt:
      typeof rawBase?.lastAlloyCollectAt === 'number' && Number.isFinite(rawBase.lastAlloyCollectAt)
        ? rawBase.lastAlloyCollectAt
        : now,
    lastPlasmaCollectAt:
      typeof rawBase?.lastPlasmaCollectAt === 'number' && Number.isFinite(rawBase.lastPlasmaCollectAt)
        ? rawBase.lastPlasmaCollectAt
        : now,
    lastNanitesCollectAt:
      typeof rawBase?.lastNanitesCollectAt === 'number' && Number.isFinite(rawBase.lastNanitesCollectAt)
        ? rawBase.lastNanitesCollectAt
        : now,
    siegeLevel: 1,
    gridItems,
    expansionStage: Math.max(0, Math.min(4, expansionStage)) as 0 | 1 | 2 | 3 | 4,
    expeditions: [],
    consumables: { ...DEFAULT_CONSUMABLES },
    onboardingClaimed: [],
  };
  const finalized = finalizeCompletedConstructions(gridItems, now, preFinalizeBase);
  gridItems = finalized.nextItems;

  const syncedBuildings = syncBuildingsSummary(gridItems, buildings);

  const validExpIds = new Set<ExpeditionId>(EXPEDITIONS.map((e) => e.id));
  const legacyExpIdMap: Record<string, ExpeditionId> = {
    perimeter_scout: 'perimeter_scout',
    alloy_convoy: 'debris_salvage',
    plasma_rift: 'deep_scan',
    core_expedition: 'rift_sweep',
  };
  const rawExpeditionsList: any[] = [];
  const legacySingleExp = (rawBase as Record<string, unknown> | undefined)?.expedition;
  if (Array.isArray(rawBase?.expeditions)) {
    rawExpeditionsList.push(...rawBase.expeditions);
  } else if (legacySingleExp && typeof legacySingleExp === 'object') {
    // Legacy single-expedition format -> migrate cleanly to slot 0
    rawExpeditionsList.push(legacySingleExp);
  }

  const expeditions: ActiveExpedition[] = [];
  const usedSlots = new Set<number>();
  const concurrentCounts = new Map<ExpeditionId, number>();

  for (const ex of rawExpeditionsList) {
    if (!ex || typeof ex !== 'object') continue;
    if (expeditions.length >= 4) break;

    const rawId = typeof ex.expeditionId === 'string' ? ex.expeditionId : '';
    const mappedId: ExpeditionId | undefined = validExpIds.has(rawId as ExpeditionId)
      ? (rawId as ExpeditionId)
      : legacyExpIdMap[rawId];
    if (!mappedId) continue;

    const def = EXPEDITIONS.find((e) => e.id === mappedId);
    if (def?.maxConcurrent) {
      const currentCount = concurrentCounts.get(mappedId) || 0;
      if (currentCount >= def.maxConcurrent) continue;
    }

    const endsAt =
      typeof ex.endsAt === 'number' && Number.isFinite(ex.endsAt)
        ? ex.endsAt
        : typeof ex.endTime === 'number' && Number.isFinite(ex.endTime)
          ? ex.endTime
          : null;
    if (endsAt === null) continue;

    const startedAt =
      typeof ex.startedAt === 'number' && Number.isFinite(ex.startedAt)
        ? ex.startedAt
        : Math.max(0, endsAt - (def ? def.durationSec * 1000 : 900_000));

    let slotIndex =
      typeof ex.slotIndex === 'number' &&
      Number.isInteger(ex.slotIndex) &&
      ex.slotIndex >= 0 &&
      ex.slotIndex < 4 &&
      !usedSlots.has(ex.slotIndex)
        ? ex.slotIndex
        : -1;
    if (slotIndex < 0) {
      for (let s = 0; s < 4; s++) {
        if (!usedSlots.has(s)) {
          slotIndex = s;
          break;
        }
      }
    }
    if (slotIndex < 0) continue;

    usedSlots.add(slotIndex);
    concurrentCounts.set(mappedId, (concurrentCounts.get(mappedId) || 0) + 1);
    expeditions.push({
      uid: typeof ex.uid === 'string' && ex.uid ? ex.uid : `exp_${expeditions.length}_${endsAt}`,
      expeditionId: mappedId,
      slotIndex,
      startedAt,
      endsAt,
    });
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

  const lastDiamondsCollectAt =
    typeof rawBase?.lastDiamondsCollectAt === 'number' && Number.isFinite(rawBase.lastDiamondsCollectAt)
      ? rawBase.lastDiamondsCollectAt
      : Date.now();

  const selectedBaseDefenseUlt = isValidBaseDefenseUltId(rawBase?.selectedBaseDefenseUlt)
    ? rawBase.selectedBaseDefenseUlt
    : undefined;

  return {
    buildings: syncedBuildings,
    lastAlloyCollectAt,
    lastPlasmaCollectAt,
    lastNanitesCollectAt,
    lastDiamondsCollectAt,
    siegeLevel,
    gridItems,
    expeditions,
    consumables,
    ...(selectedBaseDefenseUlt ? { selectedBaseDefenseUlt } : {}),
    expansionStage: Math.max(0, Math.min(4, expansionStage)) as 0 | 1 | 2 | 3 | 4,
    onboardingClaimed,
    migratedTo16: true,
    migratedTo24: true,
    migratedTo30: true,
    migratedTurrets2x2: true,
  };
}

export function collectBaseAlloy(
  progress: PlayerProgress,
  now = Date.now()
): { nextProgress: PlayerProgress; collected: number } {
  const res = collectSingleBaseResource(progress, 'alloy', now);
  return { nextProgress: res.nextProgress, collected: res.collected };
}

export function collectSingleBaseResource(
  progress: PlayerProgress,
  kind: 'alloy' | 'plasma' | 'nanites' | 'diamonds',
  now = Date.now(),
  targetUid?: string
): {
  nextProgress: PlayerProgress;
  collected: number;
  warehouseFull: boolean;
  remainderInBuildings: number;
} {
  if (kind === 'diamonds') {
    const dYield = computePendingDiamondMineYield(progress.base, now);
    if (dYield.pending <= 0) {
      return { nextProgress: progress, collected: 0, warehouseFull: false, remainderInBuildings: 0 };
    }
    const msPerDiamond = (24 * 60 * 60 * 1000) / Math.max(1, dYield.dailyRate);
    const prevAt = progress.base.lastDiamondsCollectAt ?? now;
    const nextCollectAt =
      dYield.pending >= dYield.cap
        ? now
        : Math.min(now, prevAt + Math.floor(dYield.pending * msPerDiamond));
    return {
      collected: dYield.pending,
      warehouseFull: false,
      remainderInBuildings: 0,
      nextProgress: {
        ...progress,
        diamonds: (progress.diamonds || 0) + dYield.pending,
        base: {
          ...progress.base,
          lastDiamondsCollectAt: nextCollectAt,
        },
      },
    };
  }

  const storageCaps = getResourceStorageCaps(progress.base, progress.buildingMasteryBuffs);
  const currentStock =
    kind === 'alloy'
      ? progress.alloy
      : kind === 'plasma'
        ? progress.plasma || 0
        : progress.nanites || 0;
  let remainingWarehouseSpace = Math.max(0, storageCaps[kind] - currentStock);

  let totalCollected = 0;
  let totalPendingBefore = 0;
  let totalRemainderAfter = 0;
  let itemsChanged = false;

  const nextGridItems = progress.base.gridItems.map((item) => {
    if (item.level <= 0 || !isCollectorBuildingId(item.defId)) return item;
    if (getCollectorResourceKind(item.defId) !== kind) return item;
    if (targetUid && item.uid !== targetUid) return item;

    const st = computeSingleCollectorState(item, progress.base, now, progress.buildingMasteryBuffs);
    if (!st) return item;

    totalPendingBefore += st.pending;
    if (st.pending <= 0) {
      // Clamp any legacy storedAmount if needed without losing valid progress
      if (typeof item.storedAmount === 'number' && item.storedAmount > st.capacity) {
        itemsChanged = true;
        return { ...item, storedAmount: st.capacity, lastCollectedAt: now };
      }
      return item;
    }

    const take = Math.min(st.pending, remainingWarehouseSpace);
    if (take <= 0) {
      totalRemainderAfter += st.pending;
      return item;
    }

    remainingWarehouseSpace -= take;
    totalCollected += take;
    const nextStored = Math.max(0, st.accumulatedExact - take);
    totalRemainderAfter += Math.floor(nextStored);
    itemsChanged = true;

    return {
      ...item,
      storedAmount: nextStored,
      lastCollectedAt: now,
    };
  });

  if (totalPendingBefore <= 0) {
    return {
      nextProgress: itemsChanged
        ? { ...progress, base: { ...progress.base, gridItems: nextGridItems } }
        : progress,
      collected: 0,
      warehouseFull: false,
      remainderInBuildings: 0,
    };
  }

  if (totalCollected <= 0) {
    return {
      nextProgress: progress,
      collected: 0,
      warehouseFull: true,
      remainderInBuildings: totalRemainderAfter,
    };
  }

  return {
    collected: totalCollected,
    warehouseFull: remainingWarehouseSpace <= 0 && totalRemainderAfter > 0,
    remainderInBuildings: totalRemainderAfter,
    nextProgress: {
      ...progress,
      alloy: kind === 'alloy' ? progress.alloy + totalCollected : progress.alloy,
      plasma: kind === 'plasma' ? (progress.plasma || 0) + totalCollected : progress.plasma || 0,
      nanites: kind === 'nanites' ? (progress.nanites || 0) + totalCollected : progress.nanites || 0,
      base: {
        ...progress.base,
        gridItems: nextGridItems,
      },
      stats: {
        ...progress.stats,
        alloyCollectedTotal:
          kind === 'alloy'
            ? progress.stats.alloyCollectedTotal + totalCollected
            : progress.stats.alloyCollectedTotal,
        plasmaCollectedTotal:
          kind === 'plasma'
            ? (progress.stats.plasmaCollectedTotal || 0) + totalCollected
            : progress.stats.plasmaCollectedTotal || 0,
        nanitesCollectedTotal:
          kind === 'nanites'
            ? (progress.stats.nanitesCollectedTotal || 0) + totalCollected
            : progress.stats.nanitesCollectedTotal || 0,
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
  diamondsGain: number;
  blockedKinds: CollectorResourceKind[];
} {
  const storageCaps = getResourceStorageCaps(progress.base, progress.buildingMasteryBuffs);
  const freeSpace: Record<CollectorResourceKind, number> = {
    alloy: Math.max(0, storageCaps.alloy - progress.alloy),
    plasma: Math.max(0, storageCaps.plasma - (progress.plasma || 0)),
    nanites: Math.max(0, storageCaps.nanites - (progress.nanites || 0)),
  };

  const states = computeCollectorStates(progress.base, now, progress.buildingMasteryBuffs);
  const dYield = computePendingDiamondMineYield(progress.base, now);
  const diamondsGain = dYield.pending;

  const gains: Record<CollectorResourceKind, number> = {
    alloy: 0,
    plasma: 0,
    nanites: 0,
  };
  const blockedSet = new Set<CollectorResourceKind>();
  let itemsChanged = false;

  const nextGridItems = progress.base.gridItems.map((item) => {
    const st = states[item.uid];
    if (!st) return item;

    if (st.pending <= 0) {
      if (typeof item.storedAmount === 'number' && item.storedAmount > st.capacity) {
        itemsChanged = true;
        return { ...item, storedAmount: st.capacity, lastCollectedAt: now };
      }
      return item;
    }

    const kind = st.resourceKind;
    const take = Math.min(st.pending, freeSpace[kind]);
    if (take <= 0) {
      blockedSet.add(kind);
      return item;
    }

    freeSpace[kind] -= take;
    gains[kind] += take;
    const nextStored = Math.max(0, st.accumulatedExact - take);
    if (Math.floor(nextStored) > 0 && freeSpace[kind] <= 0) {
      blockedSet.add(kind);
    }
    itemsChanged = true;
    return {
      ...item,
      storedAmount: nextStored,
      lastCollectedAt: now,
    };
  });

  const alloyGain = gains.alloy;
  const plasmaGain = gains.plasma;
  const nanitesGain = gains.nanites;
  const blockedKinds = Array.from(blockedSet);

  if (alloyGain <= 0 && plasmaGain <= 0 && nanitesGain <= 0 && diamondsGain <= 0) {
    return {
      nextProgress: itemsChanged
        ? { ...progress, base: { ...progress.base, gridItems: nextGridItems } }
        : progress,
      alloyGain: 0,
      plasmaGain: 0,
      nanitesGain: 0,
      diamondsGain: 0,
      blockedKinds,
    };
  }

  let nextDiamondsCollectAt = progress.base.lastDiamondsCollectAt ?? now;
  if (diamondsGain > 0 && dYield.dailyRate > 0) {
    const msPerDiamond = (24 * 60 * 60 * 1000) / dYield.dailyRate;
    nextDiamondsCollectAt =
      diamondsGain >= dYield.cap
        ? now
        : Math.min(now, nextDiamondsCollectAt + Math.floor(diamondsGain * msPerDiamond));
  }

  return {
    alloyGain,
    plasmaGain,
    nanitesGain,
    diamondsGain,
    blockedKinds,
    nextProgress: {
      ...progress,
      alloy: progress.alloy + alloyGain,
      plasma: (progress.plasma || 0) + plasmaGain,
      nanites: (progress.nanites || 0) + nanitesGain,
      diamonds: (progress.diamonds || 0) + diamondsGain,
      base: {
        ...progress.base,
        gridItems: nextGridItems,
        lastDiamondsCollectAt: nextDiamondsCollectAt,
      },
      stats: {
        ...progress.stats,
        alloyCollectedTotal: progress.stats.alloyCollectedTotal + alloyGain,
        plasmaCollectedTotal: (progress.stats.plasmaCollectedTotal || 0) + plasmaGain,
        nanitesCollectedTotal: (progress.stats.nanitesCollectedTotal || 0) + nanitesGain,
      },
    },
  };
}

let pendingRetroDiamondsReward = 0;

export function consumePendingRetroDiamondsReward(): number {
  const amount = pendingRetroDiamondsReward;
  pendingRetroDiamondsReward = 0;
  return amount;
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
        dailyRift: { ...DEFAULT_DAILY_RIFT_PROGRESS },
        buildingMasteryBuffs: {},
        diamondWeaponLevels: {},
        loginStreak: { ...DEFAULT_LOGIN_STREAK, claimedMilestones: [] },
        reflexMode: { ...DEFAULT_REFLEX_MODE, claimedDiamondMilestones: [] },
      };
    }
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    const maxIdx = MISSIONS.length - 1;
    const clearedSectors = Array.isArray(parsed.clearedSectors)
      ? (Array.from(new Set(parsed.clearedSectors)) as SectorId[])
      : [];
    const parsedStats = parsed.stats;

    const rawMissionStars =
      parsed.missionStars && typeof parsed.missionStars === 'object' ? parsed.missionStars : {};
    const missionStars: Record<string, number> = { ...rawMissionStars };
    const alreadyMigratedCampaignV2 = Boolean(parsed.campaignGridV2);
    const alreadyMigratedCampaignV3 = Boolean(parsed.campaignGridV3);

    const rawUnlocked =
      typeof parsed.unlockedMissionIndex === 'number' && Number.isFinite(parsed.unlockedMissionIndex)
        ? Math.max(0, Math.floor(parsed.unlockedMissionIndex))
        : 0;

    let migratedUnlocked = Math.min(maxIdx, rawUnlocked);

    if (!alreadyMigratedCampaignV3) {
      // Target layout (V3): Acts I–III (sectors 1..30) have 4 missions/sector (indices 0..119),
      // Acts IV–VI (sectors 31..60) have 5 missions/sector (indices 120..269).
      // 1) Remap boss stars in sectors 1..30 from `${s}-5` -> `${s}-4` and drop stale `${s}-5` keys.
      for (let s = 1; s <= 30; s++) {
        const old5 = missionStars[`${s}-5`] || 0;
        const old4 = missionStars[`${s}-4`] || 0;
        const sectorWasCleared = clearedSectors.includes(s as SectorId);
        if (old5 > 0 || sectorWasCleared) {
          missionStars[`${s}-4`] = Math.max(1, old4, old5);
        }
        if (`${s}-5` in missionStars) {
          delete missionStars[`${s}-5`];
        }
      }

      // 2) Map unlockedMissionIndex cleanly to V3 grid from either V2 (60×5) or V1 (8×4 + 50×5).
      if (alreadyMigratedCampaignV2) {
        const oldSector = Math.floor(rawUnlocked / 5) + 1; // 1..60
        const oldPos = rawUnlocked % 5; // 0..4
        const newPos = Math.min(3, oldPos);
        migratedUnlocked = Math.min(maxIdx, getSectorFirstMissionIndex(oldSector) + newPos);
      } else if (rawUnlocked < 32) {
        // V1 sectors 1..8 already had 4 missions each — 1:1 mapping
        migratedUnlocked = Math.min(maxIdx, rawUnlocked);
      } else {
        // V1 sectors 9+ had 5 missions each starting at index 32
        const oldSector = 9 + Math.floor((rawUnlocked - 32) / 5);
        const oldPos = (rawUnlocked - 32) % 5;
        const newPos = Math.min(3, oldPos);
        migratedUnlocked = Math.min(maxIdx, getSectorFirstMissionIndex(oldSector) + newPos);
      }
    }

    // V4: Unified 4-level format across ALL 100 sectors (sectors 31..100 compressed 5 -> 4).
    // Remap any legacy `${s}-5` (boss) -> `${s}-4` and `${s}-4` -> `${s}-3` without losing stars.
    let hadLegacy5thLevel = false;
    for (let s = 31; s <= 100; s++) {
      const old5 = missionStars[`${s}-5`] || 0;
      const old4 = missionStars[`${s}-4`] || 0;
      const old3 = missionStars[`${s}-3`] || 0;
      const sectorWasCleared = clearedSectors.includes(s as SectorId);
      if (`${s}-5` in missionStars) {
        hadLegacy5thLevel = true;
        if (old4 > 0) missionStars[`${s}-3`] = Math.max(old3, old4);
        if (old5 > 0 || sectorWasCleared) missionStars[`${s}-4`] = Math.max(1, old5);
        delete missionStars[`${s}-5`];
      } else if (sectorWasCleared && old4 === 0) {
        missionStars[`${s}-4`] = 1;
      }
    }
    if (alreadyMigratedCampaignV3 && rawUnlocked >= 120 && (hadLegacy5thLevel || rawUnlocked > maxIdx)) {
      const oldSector = 31 + Math.floor((rawUnlocked - 120) / 5);
      const oldPos = (rawUnlocked - 120) % 5;
      const newPos = Math.min(3, oldPos);
      migratedUnlocked = Math.min(maxIdx, getSectorFirstMissionIndex(oldSector) + newPos);
    }

    // 3) Guarantee every cleared sector unlocks at least the first mission of the next sector.
    for (const s of clearedSectors) {
      const nextSectorStart = Math.min(maxIdx, getSectorFirstMissionIndex(s + 1));
      if (migratedUnlocked < nextSectorStart) {
        migratedUnlocked = nextSectorStart;
      }
    }
    if ((missionStars['8-4'] || 0) > 0 && migratedUnlocked < getSectorFirstMissionIndex(9)) {
      migratedUnlocked = Math.min(maxIdx, getSectorFirstMissionIndex(9));
    }

    const base = sanitizeBaseState(parsed.base);

    const validWeaponIds = new Set<WeaponId>(WEAPONS.map((w) => w.id));
    const unlockedSet = new Set<WeaponId>(['pulse_rifle']);
    // 1. Preserve ALL previously unlocked weapons from older saves (never revoke progress)
    if (Array.isArray(parsed.unlockedWeapons)) {
      for (const wId of parsed.unlockedWeapons) {
        if (validWeaponIds.has(wId)) unlockedSet.add(wId);
      }
    }
    // 2. Auto-unlock all Weapon Forge blueprints up to the player's current weapon_forge level
    const currentForgeLv = base.buildings.weapon_forge || 0;
    for (const forgeWeapon of getWeaponsUnlockedByForgeLevel(currentForgeLv)) {
      unlockedSet.add(forgeWeapon.id);
    }
    // 3. Auto-unlock all Boss Trophy weapons whose Campaign Boss has already been defeated
    for (const bossWeapon of getBossWeapons()) {
      const sectorCleared =
        bossWeapon.unlockSectorId !== undefined && clearedSectors.includes(bossWeapon.unlockSectorId);
      const missionCleared =
        bossWeapon.unlockMissionId !== undefined && (missionStars[bossWeapon.unlockMissionId] || 0) > 0;
      if (sectorCleared || missionCleared) {
        unlockedSet.add(bossWeapon.id);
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
      boss4LaneWins:
        typeof parsedStats?.boss4LaneWins === 'number'
          ? Math.max(0, parsedStats.boss4LaneWins)
          : 0,
      supportHeroCalls:
        typeof parsedStats?.supportHeroCalls === 'number'
          ? Math.max(0, parsedStats.supportHeroCalls)
          : 0,
      perfectDodges:
        typeof parsedStats?.perfectDodges === 'number'
          ? Math.max(0, parsedStats.perfectDodges)
          : 0,
      debuffsCleared:
        typeof parsedStats?.debuffsCleared === 'number'
          ? Math.max(0, parsedStats.debuffsCleared)
          : 0,
      comboResonances:
        typeof parsedStats?.comboResonances === 'number'
          ? Math.max(0, parsedStats.comboResonances)
          : 0,
      plasmaCollectedTotal:
        typeof parsedStats?.plasmaCollectedTotal === 'number'
          ? Math.max(0, parsedStats.plasmaCollectedTotal)
          : 0,
      nanitesCollectedTotal:
        typeof parsedStats?.nanitesCollectedTotal === 'number'
          ? Math.max(0, parsedStats.nanitesCollectedTotal)
          : 0,
      consumablesCraftedTotal:
        typeof parsedStats?.consumablesCraftedTotal === 'number'
          ? Math.max(0, parsedStats.consumablesCraftedTotal)
          : 0,
      expeditionsLaunchedTotal:
        typeof parsedStats?.expeditionsLaunchedTotal === 'number'
          ? Math.max(0, parsedStats.expeditionsLaunchedTotal)
          : 0,
      siegeBossesDefeated:
        typeof parsedStats?.siegeBossesDefeated === 'number'
          ? Math.max(0, parsedStats.siegeBossesDefeated)
          : 0,
      siegeSynergiesActivated:
        typeof parsedStats?.siegeSynergiesActivated === 'number'
          ? Math.max(0, parsedStats.siegeSynergiesActivated)
          : 0,
      raidArtifactsCollected:
        typeof parsedStats?.raidArtifactsCollected === 'number'
          ? Math.max(0, parsedStats.raidArtifactsCollected)
          : 0,
      raidNoHealWins:
        typeof parsedStats?.raidNoHealWins === 'number'
          ? Math.max(0, parsedStats.raidNoHealWins)
          : 0,
      raidWinStreak:
        typeof parsedStats?.raidWinStreak === 'number'
          ? Math.max(0, parsedStats.raidWinStreak)
          : 0,
      endlessBestRunEnemies:
        typeof parsedStats?.endlessBestRunEnemies === 'number'
          ? Math.max(0, parsedStats.endlessBestRunEnemies)
          : 0,
      endlessBestRunCrystals:
        typeof parsedStats?.endlessBestRunCrystals === 'number'
          ? Math.max(0, parsedStats.endlessBestRunCrystals)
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

    const campaignCompleted =
      Boolean(parsed.campaignCompleted) ||
      clearedSectors.includes(60) ||
      clearedSectors.includes(10);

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

    const claimedBossDiamondSet = new Set<string>(
      Array.isArray(parsed.claimedBossDiamondIds)
        ? parsed.claimedBossDiamondIds.filter((id): id is string => typeof id === 'string')
        : []
    );
    let diamondsBalance =
      typeof parsed.diamonds === 'number' && Number.isFinite(parsed.diamonds)
        ? Math.max(0, Math.floor(parsed.diamonds))
        : 0;
    let retroDiamondsAward = 0;

    // Автоначисление Алмазов старым игрокам за всех уже пройденных Боссов (одноразово)
    for (let s = 1; s <= 60; s++) {
      const bossKey = getBossDiamondKey(s);
      if (claimedBossDiamondSet.has(bossKey)) continue;
      const bossMissionId = getSectorBossMissionId(s);
      const bossCleared =
        clearedSectors.includes(s as SectorId) || (missionStars[bossMissionId] || 0) > 0;
      if (bossCleared) {
        claimedBossDiamondSet.add(bossKey);
        retroDiamondsAward += getBossDiamondReward(s);
      }
    }
    if (retroDiamondsAward > 0) {
      diamondsBalance += retroDiamondsAward;
      pendingRetroDiamondsReward += retroDiamondsAward;
    }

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
      diamonds: diamondsBalance,
      claimedBossDiamondIds: Array.from(claimedBossDiamondSet),
      garrison: {
        firepowerLevel:
          typeof parsed.garrison?.firepowerLevel === 'number' &&
          Number.isFinite(parsed.garrison.firepowerLevel)
            ? Math.max(0, Math.min(50, Math.floor(parsed.garrison.firepowerLevel)))
            : 0,
        armorLevel:
          typeof parsed.garrison?.armorLevel === 'number' &&
          Number.isFinite(parsed.garrison.armorLevel)
            ? Math.max(0, Math.min(50, Math.floor(parsed.garrison.armorLevel)))
            : 0,
        tacticalAiLevel:
          typeof parsed.garrison?.tacticalAiLevel === 'number' &&
          Number.isFinite(parsed.garrison.tacticalAiLevel)
            ? Math.max(0, Math.min(50, Math.floor(parsed.garrison.tacticalAiLevel)))
            : 0,
        nanoArmorLevel:
          typeof parsed.garrison?.nanoArmorLevel === 'number' &&
          Number.isFinite(parsed.garrison.nanoArmorLevel)
            ? Math.max(0, Math.min(50, Math.floor(parsed.garrison.nanoArmorLevel)))
            : 0,
      },
      techProtocols: {
        build_optimization:
          typeof parsed.techProtocols?.build_optimization === 'number' &&
          Number.isFinite(parsed.techProtocols.build_optimization)
            ? Math.max(0, Math.min(10, Math.floor(parsed.techProtocols.build_optimization)))
            : 0,
        drone_logistics:
          typeof parsed.techProtocols?.drone_logistics === 'number' &&
          Number.isFinite(parsed.techProtocols.drone_logistics)
            ? Math.max(0, Math.min(10, Math.floor(parsed.techProtocols.drone_logistics)))
            : 0,
        skill_sync:
          typeof parsed.techProtocols?.skill_sync === 'number' &&
          Number.isFinite(parsed.techProtocols.skill_sync)
            ? Math.max(0, Math.min(10, Math.floor(parsed.techProtocols.skill_sync)))
            : 0,
        crit_calibration:
          typeof parsed.techProtocols?.crit_calibration === 'number' &&
          Number.isFinite(parsed.techProtocols.crit_calibration)
            ? Math.max(0, Math.min(15, Math.floor(parsed.techProtocols.crit_calibration)))
            : 0,
        combo_resonator:
          typeof parsed.techProtocols?.combo_resonator === 'number' &&
          Number.isFinite(parsed.techProtocols.combo_resonator)
            ? Math.max(0, Math.min(10, Math.floor(parsed.techProtocols.combo_resonator)))
            : 0,
        module_breaker:
          typeof parsed.techProtocols?.module_breaker === 'number' &&
          Number.isFinite(parsed.techProtocols.module_breaker)
            ? Math.max(0, Math.min(10, Math.floor(parsed.techProtocols.module_breaker)))
            : 0,
        quantum_collector:
          typeof parsed.techProtocols?.quantum_collector === 'number' &&
          Number.isFinite(parsed.techProtocols.quantum_collector)
            ? Math.max(0, Math.min(10, Math.floor(parsed.techProtocols.quantum_collector)))
            : 0,
        bastion_nano_regen:
          typeof parsed.techProtocols?.bastion_nano_regen === 'number' &&
          Number.isFinite(parsed.techProtocols.bastion_nano_regen)
            ? Math.max(0, Math.min(10, Math.floor(parsed.techProtocols.bastion_nano_regen)))
            : 0,
        perimeter_self_repair:
          typeof parsed.techProtocols?.perimeter_self_repair === 'number' &&
          Number.isFinite(parsed.techProtocols.perimeter_self_repair)
            ? Math.max(0, Math.min(10, Math.floor(parsed.techProtocols.perimeter_self_repair)))
            : 0,
        hero_nano_revive:
          typeof parsed.techProtocols?.hero_nano_revive === 'number' &&
          Number.isFinite(parsed.techProtocols.hero_nano_revive)
            ? Math.max(0, Math.min(10, Math.floor(parsed.techProtocols.hero_nano_revive)))
            : 0,
        consumable_trap_amp:
          typeof parsed.techProtocols?.consumable_trap_amp === 'number' &&
          Number.isFinite(parsed.techProtocols.consumable_trap_amp)
            ? Math.max(0, Math.min(10, Math.floor(parsed.techProtocols.consumable_trap_amp)))
            : 0,
      },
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
      claimedMissions100: Array.isArray(parsed.claimedMissions100)
        ? Array.from(
            new Set(parsed.claimedMissions100.filter((id): id is string => typeof id === 'string'))
          )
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
      selectedSupportHero: (() => {
        const builtKinds = new Set<SupportHeroKind>();
        for (const item of base.gridItems || []) {
          if (item.defId === 'hero_post_titan') builtKinds.add('titan');
          else if (item.defId === 'hero_post_valkyrie') builtKinds.add('valkyrie');
          else if (item.defId === 'hero_post_nova') builtKinds.add('nova');
        }
        if (parsed.selectedSupportHero === null) return null;
        if (
          parsed.selectedSupportHero === 'titan' ||
          parsed.selectedSupportHero === 'valkyrie' ||
          parsed.selectedSupportHero === 'nova'
        ) {
          return builtKinds.has(parsed.selectedSupportHero)
            ? parsed.selectedSupportHero
            : Array.from(builtKinds)[0] ?? null;
        }
        return Array.from(builtKinds)[0] ?? undefined;
      })(),
      campaignGridV2: true,
      campaignGridV3: true,
      ...(() => {
        const clearedMissionsCount = Object.values(missionStars).filter((s) => s > 0).length;
        const isLegacyVeteran =
          parsed.tutorialCompleted === undefined &&
          (migratedUnlocked > 1 || clearedMissionsCount > 1 || clearedSectors.length > 0);
        const tutorialCompleted = isLegacyVeteran ? true : Boolean(parsed.tutorialCompleted);
        const tutorialStep: TutorialStepId = tutorialCompleted
          ? 'done'
          : (parsed.tutorialStep as TutorialStepId | undefined) || 'combat_controls';
        const tutorialFlags: TutorialFlags =
          parsed.tutorialFlags && typeof parsed.tutorialFlags === 'object'
            ? { ...parsed.tutorialFlags }
            : {};
        return {
          tutorialStep,
          tutorialCompleted,
          tutorialFlags,
        };
      })(),
      dailyRift: (() => {
        const rawDr = parsed.dailyRift;
        if (!rawDr || typeof rawDr !== 'object') {
          return { ...DEFAULT_DAILY_RIFT_PROGRESS };
        }
        const lastCompletedDate =
          typeof rawDr.lastCompletedDate === 'string' &&
          /^\d{4}-\d{2}-\d{2}$/.test(rawDr.lastCompletedDate)
            ? rawDr.lastCompletedDate
            : null;
        const streak =
          typeof rawDr.streak === 'number' && Number.isFinite(rawDr.streak)
            ? Math.max(0, Math.floor(rawDr.streak))
            : 0;
        const totalCompleted =
          typeof rawDr.totalCompleted === 'number' && Number.isFinite(rawDr.totalCompleted)
            ? Math.max(0, Math.floor(rawDr.totalCompleted))
            : 0;
        return { lastCompletedDate, streak, totalCompleted };
      })(),
      buildingMasteryBuffs: (() => {
        const rawMb = parsed.buildingMasteryBuffs;
        const clean: BuildingMasteryBuffsMap = {};
        if (rawMb && typeof rawMb === 'object') {
          for (const [bId, entry] of Object.entries(rawMb)) {
            if (!isBuildingEligibleForMastery(bId)) continue;
            if (!entry || typeof entry !== 'object') continue;
            const lv10 = Boolean((entry as { lv10?: unknown }).lv10);
            const lv15 = Boolean((entry as { lv15?: unknown }).lv15);
            if (lv10 || lv15) {
              clean[bId] = {
                ...(lv10 ? { lv10: true } : {}),
                ...(lv15 ? { lv15: true } : {}),
              };
            }
          }
        }
        return clean;
      })(),
      diamondWeaponLevels: (() => {
        const rawDwl = parsed.diamondWeaponLevels;
        const clean: Record<string, number> = {};
        if (rawDwl && typeof rawDwl === 'object') {
          for (const [wId, lv] of Object.entries(rawDwl)) {
            if (!isDiamondWeaponId(wId)) continue;
            clean[wId] = clampDiamondWeaponLevel(lv);
          }
        }
        return clean;
      })(),
      loginStreak: sanitizeLoginStreak(parsed.loginStreak),
      reflexMode: sanitizeReflexMode(parsed.reflexMode),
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
      tutorialStep: 'combat_controls',
      tutorialCompleted: false,
      tutorialFlags: {},
      dailyRift: { ...DEFAULT_DAILY_RIFT_PROGRESS },
      buildingMasteryBuffs: {},
      diamondWeaponLevels: {},
      loginStreak: { ...DEFAULT_LOGIN_STREAK, claimedMilestones: [] },
      reflexMode: { ...DEFAULT_REFLEX_MODE, claimedDiamondMilestones: [] },
    };
  }
}

export const LOCAL_UPDATED_AT_KEY = 'rubezh_local_updated_at_v1';

export function getLocalUpdatedAt(): number {
  try {
    const raw = localStorage.getItem(LOCAL_UPDATED_AT_KEY);
    if (!raw) return 0;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export function setLocalUpdatedAt(timestamp = Date.now()): void {
  try {
    if (Number.isFinite(timestamp) && timestamp > 0) {
      localStorage.setItem(LOCAL_UPDATED_AT_KEY, String(Math.floor(timestamp)));
    }
  } catch (err) {
    console.error('[persistence] Failed to save localUpdatedAt:', err);
  }
}

export function saveProgress(
  progress: PlayerProgress,
  options?: { skipTimestamp?: boolean }
): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    if (!options?.skipTimestamp) {
      setLocalUpdatedAt(Date.now());
    }
  } catch (err) {
    console.error('[persistence] Failed to save progress to localStorage:', err);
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
    tutorialStep: 'combat_controls',
    tutorialCompleted: false,
    tutorialFlags: {},
    dailyRift: { ...DEFAULT_DAILY_RIFT_PROGRESS },
    buildingMasteryBuffs: {},
    diamondWeaponLevels: {},
    loginStreak: { ...DEFAULT_LOGIN_STREAK, claimedMilestones: [] },
    reflexMode: { ...DEFAULT_REFLEX_MODE, claimedDiamondMilestones: [] },
  };
  saveProgress(fresh);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem('coreward_story_onboarding_v1');
    }
  } catch {
    // ignore storage errors
  }
  return fresh;
}
