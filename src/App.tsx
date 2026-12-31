import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import { IS_STORE_BUILD } from './config/appVersion';
import {
  Activity,
  AlertTriangle,
  Building2,
  CheckCircle2,
  ChevronDown,
  Lock,
  Map as MapIcon,
  RotateCcw,
  Settings,
  Shield,
  Trophy,
  Volume2,
  VolumeX,
  Wrench,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import { ResourceIcon, StreakIcon } from './components/ResourceIcon';
import { CorewardSplashScreen } from './components/CorewardSplashScreen';
import {
  DiagnosticCheckResult,
  runBalanceDiagnostics,
} from './data/balanceDiagnostics';
import { musicEngine } from './audio/musicEngine';
import { soundEngine } from './audio/soundEngine';
import { AudioSettingsPanel } from './components/AudioSettingsPanel';
import { BriefingModal } from './components/BriefingModal';
import { CampaignMap } from './components/CampaignMap';
import { CloudAccountPanel, CloudSyncStatus } from './components/CloudAccountPanel';
import { CloudConflictModal } from './components/CloudConflictModal';
import { DailyRiftBriefingModal } from './components/DailyRiftBriefingModal';
import {
  createDeepRaidMissionConfig,
  createDeepRaidTutorialMissionConfig,
  DEEP_RAID_RATING_MILESTONES,
  DeepRaidView,
} from './components/DeepRaidView';
import { APP_VERSION } from './config/appVersion';
import {
  getLocalDateKey,
  resolveDailyRiftStreakStatus,
} from './config/dailyRift';
import {
  LoginStreakDailyGift,
  claimDailyLoginGift,
  claimLoginStreakMilestone,
  getLoginStreakStatus,
} from './config/loginStreak';
import { LoginStreakModal } from './components/LoginStreakModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { TutorialOverlay } from './components/TutorialOverlay';
import { StoryOnboardingOverlay } from './components/StoryOnboardingOverlay';
import {
  STORY_BUILDING_INTROS,
  STORY_MODE_INTROS,
  StoryOnboardingState,
  StoryPostEventId,
  StoryUnlockBanner,
  createCompletedStoryOnboardingState,
  createFreshStoryOnboardingState,
  isBottomNavVisibleInOnboarding,
  isCurrencyVisibleInOnboarding,
  isTabVisibleInOnboarding,
  resolveInitialStoryOnboarding,
  resolveStoryMenuSpotlight,
  saveStoryOnboardingToLocal,
} from './systems/storyOnboarding';
import { OnboardingTipModal } from './components/OnboardingTipModal';
import {
  OnboardingGuideId,
  resetAllOnboardingGuides,
  shouldShowOnboardingGuide,
} from './data/onboardingGuides';
import {
  BASE_DEFENSE_ULTS,
  isUltLabTutorialSeen,
  markUltLabTutorialSeen,
} from './data/baseDefenseUlts';
import { AdminPanel, AdminPanelHandlers } from './components/AdminPanel';
import {
  ADMIN_SECRET_CODE,
  AdminBattleBuildConfig,
  AdminMetaPresetId,
  AdminSandboxConfig,
  applyAdminBattleBuildToProgress,
  createAdminBattleBuildFromProgress,
  getAdminBackupTimestamp,
  getMetaPresetValues,
  loadAdminBackup,
  loadAdminSandboxConfig,
  saveAdminBackup,
  saveAdminSandboxConfig,
} from './state/adminSandbox';
import { buildDailyRiftMissionConfig } from './utils/dailyRiftScaling';

import { BaseDefenseView } from './components/BaseDefenseView';
import { BaseView } from './components/BaseView';
import { CombatScreen } from './components/CombatScreen';
import { DiamondShopModal } from './components/DiamondShopModal';
import { EndlessView } from './components/EndlessView';
import { HeroUpgrades } from './components/HeroUpgrades';
import { QuestsView } from './components/QuestsView';
import { ReflexCombatScreen, ReflexVictoryResult } from './components/ReflexCombatScreen';
import { ReflexPolygonView } from './components/ReflexPolygonView';
import {
  applyDailyReflexResult,
  applyExpert8LResult,
  applyReflexLevelVictory,
  getReflexLevelConfig,
  getTodayDateStr,
  ReflexLevelConfig,
  sanitizeReflexMode,
} from './config/reflexMode';
import { ReflexRunOutcome } from './engine/reflexEngine';
import { UpdateCheckerPanel } from './components/UpdateCheckerPanel';
import { WeaponUnlockModal } from './components/WeaponUnlockModal';
import {
  ACHIEVEMENTS_100,
  getUnclaimedAchievements100Count,
} from './data/achievements100';
import {
  MISSIONS_100,
  getUnclaimedMissions100Count,
} from './data/missions100';
import {
  DIAMOND_SKINS,
  DIAMOND_WEAPONS,
  getBossDiamondKey,
  getBossDiamondReward,
  getDiamondMineUpgradeCost,
  getDiamondSkipCost,
} from './data/diamondContent';
import {
  DIAMOND_WEAPON_LV5_PERKS,
  DIAMOND_WEAPON_MAX_LEVEL,
  getDiamondWeaponLevel,
  getDiamondWeaponUpgradeCost,
  isDiamondWeaponId,
} from './data/diamondWeaponUpgrades';
import {
  DEFAULT_TECH_PROTOCOLS,
  GARRISON_MAX_LEVEL,
  PLASMA_DRONE_BOOST_COST,
  PLASMA_DRONE_BOOST_MAX_USES,
  PLASMA_DRONE_BOOST_REDUCE_SEC,
  SURPLUS_RECIPES,
  SurplusRecipeId,
  getGarrisonUpgradeCost,
  getTechProtocolBonuses,
  getTechProtocolDef,
  getTechProtocolUpgradeCost,
} from './data/resourceSinks';
import {
  ALLOY_TO_PLASMA_COST,
  ALLOY_TO_PLASMA_YIELD,
  EXPANSION_STAGES,
  GRID_SIZE,
  ONBOARDING_TASKS,
  computeGridResourceYields,
  finalizeCompletedConstructions,
  findFreeSpotAroundCenter,
  getActiveBuildersCount,
  getBuildTimeSeconds,
  getCancelRefund,
  getConsumableById,
  getExpeditionById,
  getExpeditionSlots,
  getGridBuildCost,
  getGridEnergyStats,
  getGridStructureById,
  getGridUpgradeCost,
  getItemRemainingConstructionSec,
  getMaxBuilderSlots,
  getUnlockedBounds,
  getSpeedupCrystalCost,
  getStructureMaxCount,
  isAreaFree,
  isCollectorBuildingId,
  isItemUnderConstruction,
  resetBaseGridWithRefund,
  resolveSelectedSupportHero,
  snapshotCollectorOnLevelUp,
  syncBuildingsSummary,
} from './data/baseGridConfig';
import {
  BUILDING_MASTERY_CATALOG,
  MASTERY_LV10_CORE_COST,
  MASTERY_LV15_CORE_COST,
  MasteryTier,
  computeBuildingMasteryBonuses,
  getBuildingMasteryDef,
  getMaxLevelOfBuildingType,
} from './data/buildingMasteryBuffs';
import {
  ActiveTutorialHint,
  UNLOCK_BADGES,
  UNLOCK_MESSAGES,
  getFeatureUnlocks,
  isTutorialNaturallyFinished,
  resolveMenuTutorialHint,
} from './data/tutorialConfig';
import {
  getMetaUpgradeCost,
  getSkillById,
  getSkillSynthesisStatus,
  getSkillUpgradeAlloyCost,
  getSkillUpgradeCost,
  getWeaponForMission,
  getWeaponsUnlockedByForgeLevel,
  META_UPGRADES,
  MISSIONS,
  SECTORS,
  SKILLS_CATALOG,
  WEAPONS,
} from './data/campaign';
import {
  applyOutcomeToDailyQuests,
  DAILY_ALL_CLEAR_BONUS,
  DAILY_ALL_CLEAR_DIAMONDS,
  getDailyQuestDef,
  getDailyQuestsSummary,
  syncDailyQuests,
} from './data/dailyQuests';
import { createEndlessMissionConfig, ENDLESS_MILESTONES } from './data/endlessGenerator';
import { evaluateUnlockedSkins, HERO_SKINS } from './data/exoticWeaponsAndSkins';
import {
  getUnclaimedEndlessMilestoneCount,
  loadEndlessProgress,
  recordEndlessRun,
  resetEndlessProgress,
  saveEndlessProgress,
} from './state/endlessPersistence';
import {
  applyCloudPayloadToLocal,
  buildSaveSummary,
  checkCloudSaveOnStartup,
  CloudSaveRecord,
  CloudSaveSummary,
  getLocalUpdatedAt,
  isCloudNetworkError,
  loadFromCloud,
  saveToCloud,
  setLocalUpdatedAt,
  subscribeToAuth,
} from './services/cloudSave';
import { isFirebaseConfigured, translateFirebaseError } from './services/firebase';
import {
  checkForUpdates,
  loadCachedUpdateResult,
  shouldRunAutoUpdateCheck,
  UpdateCheckResult,
} from './services/updateChecker';
import {
  collectAllBaseResources,
  collectSingleBaseResource,
  exportProgressJson,
  consumePendingRetroDiamondsReward,
  importProgressJson,
  loadProgress,
  resetProgress,
  saveProgress,
} from './state/persistence';
import {
  AchievementId,
  BaseDefenseOutcome,
  BaseGridItem,
  ConsumableId,
  DailyQuestId,
  DeepRaidMutatorId,
  DeepRaidRecord,
  DiscoveryEvent,
  EndlessProgress,
  EnemyType,
  ExpeditionId,
  FieldObjectKind,
  GarrisonBranch,
  GridStructureId,
  CommanderTitleId,
  HeroSkinId,
  MetaUpgradeKey,
  MissionConfig,
  MissionOutcome,
  MusicThemeId,
  PlayerProgress,
  PlayerStats,
  SectorId,
  SkillId,
  SupportHeroKind,
  TechProtocolId,
  TurretFirePriority,
  TutorialFlags,
  TutorialStepId,
  WeaponId,
} from './types/game';

type MenuTab = 'map' | 'base' | 'hero' | 'quests';

function mergeCounts<K extends string>(
  prev: Partial<Record<K, number>>,
  delta: Partial<Record<K, number>> | undefined
): Partial<Record<K, number>> {
  if (!delta) return prev;
  const next: Partial<Record<K, number>> = { ...prev };
  for (const [k, v] of Object.entries(delta) as Array<[K, number | undefined]>) {
    if (typeof v === 'number' && v > 0) {
      next[k] = (next[k] || 0) + v;
    }
  }
  return next;
}

function accumulateOutcomeStats(
  prevStats: PlayerStats,
  mission: MissionConfig,
  outcome: MissionOutcome
): PlayerStats {
  const isEndless = Boolean(mission.isEndless || outcome.isEndless);
  const isSiege = Boolean(mission.isBaseSiege || outcome.isBaseSiege);

  let nextStreak = prevStats.streakFlawlessMissions || 0;
  if (!isEndless) {
    if (outcome.victory && outcome.flawlessBastion) {
      nextStreak += 1;
    } else if (!outcome.flawlessBastion) {
      nextStreak = 0;
    }
  }

  const nextWeaponsUsedWins: Partial<Record<WeaponId, number>> = {
    ...(prevStats.weaponsUsedWins || {}),
  };
  if (outcome.victory && outcome.weaponId) {
    nextWeaponsUsedWins[outcome.weaponId] = (nextWeaponsUsedWins[outcome.weaponId] || 0) + 1;
  }

  const bossesThisRun = outcome.bossesDefeatedCount ?? (outcome.bossDefeated ? 1 : 0);
  const nextSiegeLevel =
    isSiege && outcome.victory
      ? Math.max(
          prevStats.highestSiegeLevel || 0,
          outcome.siegeLevel ?? mission.siegeLevel ?? 1
        )
      : prevStats.highestSiegeLevel || 0;

  return {
    ...prevStats,
    totalEnemiesDefeated: prevStats.totalEnemiesDefeated + outcome.enemiesDefeated,
    flawlessWinsCount: prevStats.flawlessWinsCount + (outcome.flawlessBastion ? 1 : 0),
    totalCrystalsDestroyed: prevStats.totalCrystalsDestroyed + outcome.crystalsDestroyed,
    totalSappersDefused: prevStats.totalSappersDefused + outcome.sappersDefused,
    totalOverdrivesUsed: prevStats.totalOverdrivesUsed + outcome.overdrivesUsed,
    totalBossesDefeated: prevStats.totalBossesDefeated + bossesThisRun,
    totalInterceptKills: (prevStats.totalInterceptKills || 0) + (outcome.interceptKills || 0),
    maxBarrierShieldReached: prevStats.maxBarrierShieldReached || outcome.reachedMaxShield,
    totalEliteDefeated: (prevStats.totalEliteDefeated || 0) + (outcome.eliteDefeated || 0),
    enemiesByType: mergeCounts<EnemyType>(
      prevStats.enemiesByType || {},
      outcome.enemiesKilledByType
    ),
    fieldObjectsByKind: mergeCounts<FieldObjectKind>(
      prevStats.fieldObjectsByKind || {},
      outcome.fieldObjectsByKind
    ),
    bossModulesDestroyed:
      (prevStats.bossModulesDestroyed || 0) + (outcome.bossModulesDestroyed || 0),
    siegesWon: (prevStats.siegesWon || 0) + (isSiege && outcome.victory ? 1 : 0),
    flawlessSieges:
      (prevStats.flawlessSieges || 0) +
      (isSiege && outcome.victory && outcome.flawlessBastion ? 1 : 0),
    highestSiegeLevel: nextSiegeLevel,
    weaponsUsedWins: nextWeaponsUsedWins,
    skillsUsedTotal: (prevStats.skillsUsedTotal || 0) + (outcome.skillsUsed || 0),
    tacticalUpgradesBought:
      (prevStats.tacticalUpgradesBought || 0) + (outcome.tacticalUpgradesBought || 0),
    goldSpentInCombat: (prevStats.goldSpentInCombat || 0) + (outcome.goldSpent || 0),
    goldEarnedTotal: (prevStats.goldEarnedTotal || 0) + (outcome.goldEarned || 0),
    streakFlawlessMissions: nextStreak,
    bestFlawlessStreak: Math.max(prevStats.bestFlawlessStreak || 0, nextStreak),
    alloyCollectedTotal: (prevStats.alloyCollectedTotal || 0) + (outcome.alloyEarned || 0),
    techDataCollectedTotal:
      (prevStats.techDataCollectedTotal || 0) + (outcome.techDataEarned || 0),
    boss4LaneWins:
      (prevStats.boss4LaneWins || 0) +
      (outcome.victory &&
      !isEndless &&
      !isSiege &&
      !mission.isDeepRaid &&
      mission.objectiveType === 'defeat_boss' &&
      (mission.laneCount === 4 || mission.sectorId >= 8)
        ? 1
        : 0),
    perfectDodges:
      (prevStats.perfectDodges || 0) +
      (outcome.victory && mission.objectiveType === 'defeat_boss'
        ? Math.max(1, Math.floor((outcome.interceptKills || 0) / 2))
        : Math.floor((outcome.interceptKills || 0) / 3)),
    debuffsCleared:
      (prevStats.debuffsCleared || 0) +
      (outcome.skillsUsed && outcome.skillsUsed >= 3 ? Math.floor(outcome.skillsUsed / 3) : 0),
    comboResonances:
      (prevStats.comboResonances || 0) +
      (outcome.overdrivesUsed > 0 && (outcome.skillsUsed || 0) >= 2
        ? Math.min(outcome.overdrivesUsed, Math.floor((outcome.skillsUsed || 0) / 2))
        : 0),
    plasmaCollectedTotal: (prevStats.plasmaCollectedTotal || 0) + (outcome.plasmaEarned || 0),
    raidArtifactsCollected:
      (prevStats.raidArtifactsCollected || 0) +
      (mission.isDeepRaid || outcome.isDeepRaid ? outcome.tacticalUpgradesBought || 0 : 0),
    raidNoHealWins:
      (prevStats.raidNoHealWins || 0) +
      ((mission.isDeepRaid || outcome.isDeepRaid) && outcome.victory && outcome.hpPercent >= 95
        ? 1
        : 0),
    raidWinStreak:
      mission.isDeepRaid || outcome.isDeepRaid
        ? outcome.victory
          ? (prevStats.raidWinStreak || 0) + 1
          : 0
        : prevStats.raidWinStreak || 0,
    endlessBestRunEnemies: isEndless
      ? Math.max(prevStats.endlessBestRunEnemies || 0, outcome.enemiesDefeated || 0)
      : prevStats.endlessBestRunEnemies || 0,
    endlessBestRunCrystals: isEndless
      ? Math.max(prevStats.endlessBestRunCrystals || 0, outcome.crystalsEarned || 0)
      : prevStats.endlessBestRunCrystals || 0,
    seenFatalities: outcome.fatalitySeen
      ? Array.from(new Set([...(prevStats.seenFatalities || []), outcome.fatalitySeen]))
      : prevStats.seenFatalities || [],
    miniBossesDefeated:
      (prevStats.miniBossesDefeated || 0) + (outcome.miniBossDefeated ? 1 : 0),
    act7to10EnemiesDefeated:
      (prevStats.act7to10EnemiesDefeated || 0) +
      (
        (outcome.enemiesKilledByType.grav_drifter || 0) +
        (outcome.enemiesKilledByType.corrosive_bomber || 0) +
        (outcome.enemiesKilledByType.chrono_stalker || 0) +
        (outcome.enemiesKilledByType.aegis_frigate || 0) +
        (outcome.enemiesKilledByType.prism_interceptor || 0) +
        (outcome.enemiesKilledByType.siege_breacher || 0) +
        (outcome.enemiesKilledByType.ew_saboteur || 0) +
        (outcome.enemiesKilledByType.reactor_kamikaze || 0)
      ),
  };
}

export default function App() {
  const [progress, setProgress] = useState<PlayerProgress>(() => loadProgress());
  const [endlessProgress, setEndlessProgress] = useState<EndlessProgress>(() =>
    loadEndlessProgress()
  );
  const [activeTab, setActiveTab] = useState<MenuTab>('map');
  const [mapSubMode, setMapSubMode] = useState<'campaign' | 'endless' | 'reflex' | 'deep_raid'>('campaign');
  const [activeReflexLevel, setActiveReflexLevel] = useState<number | null>(null);
  const [activeReflexConfigOverride, setActiveReflexConfigOverride] =
    useState<ReflexLevelConfig | null>(null);
  const [lastReflexLevel, setLastReflexLevel] = useState<number | null>(null);
  const [showSplashScreen, setShowSplashScreen] = useState<boolean>(true);
  const [briefingMission, setBriefingMission] = useState<MissionConfig | null>(null);
  const [showDailyRiftBriefing, setShowDailyRiftBriefing] = useState(false);
  const [activeMission, setActiveMission] = useState<MissionConfig | null>(null);
  const [activeBaseDefense, setActiveBaseDefense] = useState(false);
  const [activeSiegeLevelOverride, setActiveSiegeLevelOverride] = useState<number | null>(null);
  const [baseDefenseRunKey, setBaseDefenseRunKey] = useState(0);
  const [showSettings, setShowSettings] = useState(false);
  const [settingsResetStep, setSettingsResetStep] = useState<0 | 1 | 2>(0);
  const [settingsResetConfirmed, setSettingsResetConfirmed] = useState(false);
  const [showResourceVault, setShowResourceVault] = useState(false);
  const [activeMenuGuide, setActiveMenuGuide] = useState<OnboardingGuideId | null>(null);
  const [guidesResetNotice, setGuidesResetNotice] = useState(false);
  const [showDiamondShop, setShowDiamondShop] = useState(false);
  const [showLoginStreakModal, setShowLoginStreakModal] = useState(false);
  const autoOpenedStreakDateRef = useRef<string | null>(null);
  const [retroDiamondsPopup, setRetroDiamondsPopup] = useState<number>(() =>
    consumePendingRetroDiamondsReward()
  );
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [diagnosticResults, setDiagnosticResults] = useState<DiagnosticCheckResult[] | null>(null);
  const [focusMissionId, setFocusMissionId] = useState<string | null>(null);
  const [baseFocusStructure, setBaseFocusStructure] = useState<GridStructureId | null>(null);
  const [weaponUnlockPopup, setWeaponUnlockPopup] = useState<{
    weaponId: WeaponId;
    sourceSubtitle?: string;
  } | null>(null);
  const [baseSubTab, setBaseSubTab] = useState<'grid' | 'lab' | 'ops' | 'siege'>('grid');
  const [heroSubTab, setHeroSubTab] = useState<
    'arsenal' | 'skills' | 'squad' | 'modules' | 'codex' | 'profile'
  >('arsenal');
  const [lockedNotice, setLockedNotice] = useState<string | null>(null);
  const lockedNoticeTimerRef = useRef<number | null>(null);
  const mapScrollTopRef = useRef<number | null>(null);

  // Cloud Account & Cross-Device Sync State (Firebase Auth + Firestore)
  const [cloudUser, setCloudUser] = useState<{ uid: string; email: string | null } | null>(null);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<CloudSyncStatus>('idle');
  const [lastCloudSyncAt, setLastCloudSyncAt] = useState<number | null>(null);
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);
  const [cloudConflict, setCloudConflict] = useState<{
    uid: string;
    cloudRecord: CloudSaveRecord;
    localSummary: CloudSaveSummary;
  } | null>(null);
  const [cloudConflictBusy, setCloudConflictBusy] = useState(false);
  const [initialCloudCheckDone, setInitialCloudCheckDone] = useState(!isFirebaseConfigured);

  // GitHub Releases Update Checker State (disabled in RuStore / store builds)
  const [updateChecking, setUpdateChecking] = useState(false);
  const [updateResult, setUpdateResult] = useState<UpdateCheckResult | null>(() =>
    IS_STORE_BUILD ? null : loadCachedUpdateResult()
  );

  const handleCheckForUpdates = useCallback(async () => {
    if (IS_STORE_BUILD) return;
    setUpdateChecking(true);
    try {
      const res = await checkForUpdates();
      setUpdateResult(res);
    } finally {
      setUpdateChecking(false);
    }
  }, []);

  useEffect(() => {
    if (IS_STORE_BUILD || !shouldRunAutoUpdateCheck()) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void checkForUpdates().then((res) => {
        if (!cancelled && res.status !== 'error') {
          setUpdateResult(res);
        }
      });
    }, 1500);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  // Android hardware Back button handler (pause combat, close modals/modes, return to map, double-tap to exit)
  const lastBackPressRef = useRef<number>(0);
  const backStateRef = useRef({
    activeMission,
    activeBaseDefense,
    activeReflexLevel,
    showDailyRiftBriefing,
    briefingMission,
    showSettings,
    activeTab,
    mapSubMode,
  });
  backStateRef.current = {
    activeMission,
    activeBaseDefense,
    activeReflexLevel,
    showDailyRiftBriefing,
    briefingMission,
    showSettings,
    activeTab,
    mapSubMode,
  };

  useEffect(() => {
    let listenerHandle: { remove: () => Promise<void> } | null = null;
    let mounted = true;
    void CapacitorApp.addListener('backButton', () => {
      const {
        activeMission: curMission,
        activeBaseDefense: curBaseDefense,
        activeReflexLevel: curReflex,
        showDailyRiftBriefing: curDailyBriefing,
        briefingMission: curBriefing,
        showSettings: curSettings,
        activeTab: curTab,
        mapSubMode: curMapSubMode,
      } = backStateRef.current;
      if (curMission) {
        window.dispatchEvent(new CustomEvent('rubezh:android-back'));
        return;
      }
      if (curBaseDefense) {
        setActiveBaseDefense(false);
        setActiveSiegeLevelOverride(null);
        return;
      }
      if (curReflex !== null) {
        setActiveReflexConfigOverride(null);
        setActiveReflexLevel(null);
        return;
      }
      if (curDailyBriefing) {
        setShowDailyRiftBriefing(false);
        return;
      }
      if (curBriefing) {
        setBriefingMission(null);
        return;
      }
      if (curSettings) {
        setShowSettings(false);
        return;
      }
      if (curTab === 'map' && curMapSubMode !== 'campaign') {
        setMapSubMode('campaign');
        return;
      }
      if (curTab !== 'map') {
        setActiveTab('map');
        return;
      }
      const nowMs = Date.now();
      if (nowMs - lastBackPressRef.current < 2000) {
        void CapacitorApp.exitApp();
      } else {
        lastBackPressRef.current = nowMs;
      }
    })
      .then((h) => {
        if (mounted) {
          listenerHandle = h;
        } else {
          void h.remove();
        }
      })
      .catch(() => {
        // Web browser environment without Capacitor native bridge
      });
    return () => {
      mounted = false;
      if (listenerHandle) {
        void listenerHandle.remove();
      }
    };
  }, []);

  const progressRef = useRef(progress);
  const endlessProgressRef = useRef(endlessProgress);
  const cloudUserRef = useRef(cloudUser);
  const cloudConflictRef = useRef(cloudConflict);
  const initialLocalUpdatedAtRef = useRef<number>(getLocalUpdatedAt());
  const initialCloudCheckDoneRef = useRef(!isFirebaseConfigured);
  const startupCheckInFlightRef = useRef(false);
  const uploadInFlightRef = useRef(false);
  const downloadInFlightRef = useRef(false);
  const lastCloudUploadMsRef = useRef(0);
  const autoSaveTimerRef = useRef<number | null>(null);
  const didMountProgressRef = useRef(false);
  const skipNextLocalTimestampRef = useRef(false);
  const skipNextCloudAutoSaveRef = useRef(false);
  const hasUnsavedCloudChangesRef = useRef(false);

  const [adminConfig, setAdminConfig] = useState<AdminSandboxConfig>(() =>
    loadAdminSandboxConfig()
  );
  const [storyState, setStoryState] = useState<StoryOnboardingState>(() =>
    resolveInitialStoryOnboarding(progress)
  );
  const [storyUnlockBanner, setStoryUnlockBanner] = useState<StoryUnlockBanner | null>(null);
  const [baseBuildModeOpen, setBaseBuildModeOpen] = useState(false);
  const [cascadeRevealAct, setCascadeRevealAct] = useState<import('./data/campaignActs').CampaignActId | null>(null);
  const [showDeepRaidUnlockAnim, setShowDeepRaidUnlockAnim] = useState(false);
  const [raidPreviewMode, setRaidPreviewMode] = useState(false);
  const [raidPreviewSpotlightActive, setRaidPreviewSpotlightActive] = useState(false);
  const [previewPostEventId, setPreviewPostEventId] = useState<StoryPostEventId | null>(null);
  const storyStateRef = useRef(storyState);
  storyStateRef.current = storyState;

  const updateStoryState = useCallback(
    (updater: (prev: StoryOnboardingState) => StoryOnboardingState) => {
      setStoryState((prev) => {
        const next = updater(prev);
        if (next === prev) return prev;
        saveStoryOnboardingToLocal(next);
        setProgress((p) => ({
          ...p,
          storyOnboarding: next,
        }));
        return next;
      });
    },
    []
  );

  const triggerPostEvent = useCallback(
    (evId: StoryPostEventId, banner?: StoryUnlockBanner) => {
      const cur = storyStateRef.current;
      if ((cur.completedPostEvents || []).includes(evId)) return;
      updateStoryState((prev) => ({
        ...prev,
        activePostEvent: evId,
      }));
      if (banner) {
        setStoryUnlockBanner(banner);
      }
    },
    [updateStoryState]
  );

  const completePostEvent = useCallback(
    (evId: StoryPostEventId, nextEvId?: StoryPostEventId | null, nextBanner?: StoryUnlockBanner) => {
      updateStoryState((prev) => {
        const done = prev.completedPostEvents || [];
        return {
          ...prev,
          activePostEvent: nextEvId ?? null,
          completedPostEvents: done.includes(evId) ? done : [...done, evId],
        };
      });
      if (nextBanner) {
        setStoryUnlockBanner(nextBanner);
      }
    },
    [updateStoryState]
  );

  const activeStoryBuildTarget: GridStructureId | null = useMemo(() => {
    if (storyState.step === 'base_build_alloy') return 'alloy_factory';
    if (storyState.step === 'base_build_turret') return 'turret_perimeter';
    switch (storyState.activePostEvent) {
      case 'post_2_1_reactor':
        return 'energy_reactor';
      case 'post_2_2_forge':
        return 'weapon_forge';
      case 'post_3_1_ult_lab':
        return 'consumables_workshop';
      case 'post_3_2_drones':
        return 'expedition_hangar';
      case 'post_3_4_lab_build':
        return 'synthesis_lab';
      default:
        return null;
    }
  }, [storyState.step, storyState.activePostEvent]);
  const [adminPanelOpen, setAdminPanelOpen] = useState(false);
  const [adminBackupSavedAt, setAdminBackupSavedAt] = useState<number | null>(() =>
    getAdminBackupTimestamp()
  );
  const [adminBattleBuild, setAdminBattleBuild] = useState<AdminBattleBuildConfig>(() =>
    createAdminBattleBuildFromProgress(progress)
  );
  const [showAdminCodeInput, setShowAdminCodeInput] = useState(false);
  const [adminCodeInput, setAdminCodeInput] = useState('');
  const adminTapCountRef = useRef(0);
  const adminLastTapMsRef = useRef(0);
  const adminConfigRef = useRef(adminConfig);
  adminConfigRef.current = adminConfig;

  useEffect(() => {
    saveAdminSandboxConfig(adminConfig);
  }, [adminConfig]);

  progressRef.current = progress;
  endlessProgressRef.current = endlessProgress;
  cloudUserRef.current = cloudUser;
  cloudConflictRef.current = cloudConflict;

  const adminUnlockAll = adminConfig.enabled && adminConfig.unlockAllContent;
  const baseUnlocks = useMemo(() => getFeatureUnlocks(progress), [progress]);
  const storyForceUnlockSiege =
    !storyState.completed &&
    (storyState.step === 'base_siege_alarm' ||
      storyState.step === 'base_siege_combat' ||
      storyState.step === 'return_map_level_3' ||
      storyState.step === 'after_1_3_quests_unlock' ||
      storyState.step === 'before_1_4_boss_intro');
  const unlocks = useMemo(
    () =>
      adminUnlockAll
        ? {
            ...baseUnlocks,
            baseUnlocked: true,
            citadelDefenseUnlocked: true,
            labCraftExpeditionsUnlocked: true,
            endlessAndDeepRaidUnlocked: true,
            deepRaidUnlocked: true,
          }
        : {
            ...baseUnlocks,
            baseUnlocked:
              baseUnlocks.baseUnlocked || storyState.unlockedTabs.includes('base'),
            citadelDefenseUnlocked:
              baseUnlocks.citadelDefenseUnlocked || storyForceUnlockSiege,
          },
    [baseUnlocks, adminUnlockAll, storyState.unlockedTabs, storyForceUnlockSiege]
  );

  const showLockedNotice = useCallback((message: string) => {
    soundEngine.uiLocked();
    setLockedNotice(message);
    if (lockedNoticeTimerRef.current !== null) {
      window.clearTimeout(lockedNoticeTimerRef.current);
    }
    lockedNoticeTimerRef.current = window.setTimeout(() => {
      setLockedNotice(null);
      lockedNoticeTimerRef.current = null;
    }, 2800);
  }, []);

  const applyCloudRecordToState = useCallback(
    (record: CloudSaveRecord, toastMessage?: string): boolean => {
      const applied = applyCloudPayloadToLocal(record.payload, record.updatedAt);
      if (!applied) return false;
      skipNextLocalTimestampRef.current = true;
      skipNextCloudAutoSaveRef.current = true;
      hasUnsavedCloudChangesRef.current = false;
      setProgress(applied.progress);
      if (applied.endlessProgress) {
        setEndlessProgress(applied.endlessProgress);
      }
      setLastCloudSyncAt(record.updatedAt);
      lastCloudUploadMsRef.current = Date.now();
      setCloudSyncStatus('synced');
      setCloudSyncError(null);
      if (toastMessage) {
        showLockedNotice(toastMessage);
      }
      return true;
    },
    [showLockedNotice]
  );

  const performCloudUpload = useCallback(
    async (uid: string, opts?: { force?: boolean; showToast?: boolean }) => {
      if (!isFirebaseConfigured) return;
      // Защита реального облачного аккаунта в Режиме Админа
      if (adminConfigRef.current.enabled && adminConfigRef.current.cloudPaused) {
        if (opts?.showToast) {
          showLockedNotice('Облако на паузе (Режим Админа)');
        }
        return;
      }
      // Overwrite protection: block automatic cloud upload until initial startup check finishes
      if (!opts?.force && !initialCloudCheckDoneRef.current) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setCloudSyncStatus('offline');
        return;
      }
      if (uploadInFlightRef.current) return;
      const now = Date.now();
      const minCooldown = opts?.force ? 0 : 4000;
      if (now - lastCloudUploadMsRef.current < minCooldown) return;

      uploadInFlightRef.current = true;
      setCloudSyncStatus('syncing');
      setCloudSyncError(null);
      try {
        const summary = await saveToCloud(uid, progressRef.current, endlessProgressRef.current);
        lastCloudUploadMsRef.current = Date.now();
        hasUnsavedCloudChangesRef.current = false;
        setLastCloudSyncAt(summary.updatedAt);
        setCloudSyncStatus('synced');
        if (opts?.force && !initialCloudCheckDoneRef.current) {
          initialCloudCheckDoneRef.current = true;
          setInitialCloudCheckDone(true);
        }
        if (opts?.showToast) {
          showLockedNotice('Прогресс сохранён в облако');
        }
      } catch (err) {
        setCloudSyncStatus(isCloudNetworkError(err) ? 'offline' : 'error');
        setCloudSyncError(translateFirebaseError(err));
      } finally {
        uploadInFlightRef.current = false;
      }
    },
    [showLockedNotice]
  );

  const performCloudDownload = useCallback(
    async (uid: string, opts?: { showToast?: boolean }) => {
      if (!isFirebaseConfigured) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setCloudSyncStatus('offline');
        if (opts?.showToast) {
          showLockedNotice('Нет подключения к интернету');
        }
        return;
      }
      if (downloadInFlightRef.current) return;

      downloadInFlightRef.current = true;
      setCloudSyncStatus('syncing');
      setCloudSyncError(null);
      try {
        const record = await loadFromCloud(uid);
        initialCloudCheckDoneRef.current = true;
        setInitialCloudCheckDone(true);
        if (!record) {
          setCloudSyncStatus('idle');
          if (opts?.showToast) {
            showLockedNotice('В облаке пока нет сохранения');
          }
          return;
        }
        const ok = applyCloudRecordToState(
          record,
          opts?.showToast ? 'Прогресс загружен из облака' : undefined
        );
        if (!ok) {
          setCloudSyncStatus('error');
          setCloudSyncError('Не удалось прочитать облачное сохранение');
          if (opts?.showToast) {
            showLockedNotice('Не удалось прочитать облачное сохранение');
          }
        }
      } catch (err) {
        setCloudSyncStatus(isCloudNetworkError(err) ? 'offline' : 'error');
        setCloudSyncError(translateFirebaseError(err));
      } finally {
        downloadInFlightRef.current = false;
      }
    },
    [applyCloudRecordToState, showLockedNotice]
  );

  const runStartupCloudCheck = useCallback(
    async (uid: string) => {
      if (!isFirebaseConfigured || startupCheckInFlightRef.current) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setCloudSyncStatus('offline');
        return;
      }

      startupCheckInFlightRef.current = true;
      setCloudSyncStatus('syncing');
      setCloudSyncError(null);
      try {
        const result = await checkCloudSaveOnStartup(uid, initialLocalUpdatedAtRef.current);
        // Abort if user signed out while check was in flight
        if (cloudUserRef.current?.uid !== uid) return;

        if (result.action === 'apply_cloud') {
          const ok = applyCloudRecordToState(result.record, 'Прогресс загружен из облака');
          if (!ok) {
            setCloudSyncStatus('error');
            setCloudSyncError('Не удалось прочитать облачное сохранение');
          }
        } else if (result.action === 'keep_local') {
          setLastCloudSyncAt(result.record.updatedAt);
          setCloudSyncStatus('synced');
          if (result.localIsNewer) {
            hasUnsavedCloudChangesRef.current = true;
          }
        } else {
          setCloudSyncStatus('idle');
          hasUnsavedCloudChangesRef.current = true;
        }

        initialCloudCheckDoneRef.current = true;
        setInitialCloudCheckDone(true);
      } catch (err) {
        // Keep initialCloudCheckDoneRef false on network/read failure so stale local data cannot overwrite cloud
        setCloudSyncStatus(isCloudNetworkError(err) ? 'offline' : 'error');
        setCloudSyncError(translateFirebaseError(err));
      } finally {
        startupCheckInFlightRef.current = false;
      }
    },
    [applyCloudRecordToState]
  );

  const triggerImportantCloudSync = useCallback(() => {
    const u = cloudUserRef.current;
    if (!u || cloudConflictRef.current || !initialCloudCheckDoneRef.current) return;
    // Slight defer so React state & refs reflect the updated progress first
    window.setTimeout(() => {
      if (
        cloudUserRef.current &&
        !cloudConflictRef.current &&
        initialCloudCheckDoneRef.current
      ) {
        void performCloudUpload(cloudUserRef.current.uid);
      }
    }, 350);
  }, [performCloudUpload]);

  // Subscribe to Firebase Auth state, startup cloud check, online/offline & visibilitychange auto-save
  useEffect(() => {
    let isFirstAuthEvent = true;

    const unsub = subscribeToAuth((user) => {
      const firstEvent = isFirstAuthEvent;
      isFirstAuthEvent = false;

      if (user) {
        const nextUser = { uid: user.uid, email: user.email };
        cloudUserRef.current = nextUser;
        setCloudUser(nextUser);

        if (firstEvent) {
          // User is already logged in on app startup -> check saves/{uid} before enabling auto-save
          initialCloudCheckDoneRef.current = false;
          setInitialCloudCheckDone(false);
          void runStartupCloudCheck(user.uid);
        }
      } else {
        cloudUserRef.current = null;
        setCloudUser(null);
        setCloudSyncStatus('idle');
        setCloudSyncError(null);
        setCloudConflict(null);
        initialCloudCheckDoneRef.current = true;
        setInitialCloudCheckDone(true);
      }
    });

    const onOffline = () => setCloudSyncStatus('offline');
    const onOnline = () => {
      const u = cloudUserRef.current;
      if (!u) return;
      if (!initialCloudCheckDoneRef.current) {
        void runStartupCloudCheck(u.uid);
      } else {
        setCloudSyncStatus('idle');
        if (hasUnsavedCloudChangesRef.current && !cloudConflictRef.current) {
          void performCloudUpload(u.uid);
        }
      }
    };

    const flushOnHide = () => {
      const u = cloudUserRef.current;
      if (
        !u ||
        !initialCloudCheckDoneRef.current ||
        cloudConflictRef.current ||
        !hasUnsavedCloudChangesRef.current
      ) {
        return;
      }
      if (autoSaveTimerRef.current !== null) {
        window.clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
      void performCloudUpload(u.uid, { force: true });
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushOnHide();
      }
    };

    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      unsub();
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [performCloudUpload, runStartupCloudCheck]);

  // Debounced auto-save to Firestore (12 seconds after changes, strictly gated by initialCloudCheckDone)
  useEffect(() => {
    if (!isFirebaseConfigured || !cloudUser || !initialCloudCheckDone || cloudConflict) return;
    if (skipNextCloudAutoSaveRef.current) {
      skipNextCloudAutoSaveRef.current = false;
      return;
    }
    if (!hasUnsavedCloudChangesRef.current) return;

    if (autoSaveTimerRef.current !== null) {
      window.clearTimeout(autoSaveTimerRef.current);
    }
    const elapsedSinceLast = Date.now() - lastCloudUploadMsRef.current;
    const delayMs = Math.max(12000, 12000 - elapsedSinceLast);
    autoSaveTimerRef.current = window.setTimeout(() => {
      autoSaveTimerRef.current = null;
      if (
        cloudUserRef.current &&
        initialCloudCheckDoneRef.current &&
        !cloudConflictRef.current &&
        hasUnsavedCloudChangesRef.current
      ) {
        void performCloudUpload(cloudUserRef.current.uid);
      }
    }, delayMs);

    return () => {
      if (autoSaveTimerRef.current !== null) {
        window.clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
    };
  }, [progress, endlessProgress, cloudUser, initialCloudCheckDone, cloudConflict, performCloudUpload]);

  const handleCloudPostRegister = useCallback(
    async (uid: string) => {
      initialCloudCheckDoneRef.current = true;
      setInitialCloudCheckDone(true);
      await performCloudUpload(uid, { force: true });
      showLockedNotice('Аккаунт создан! Локальный прогресс сохранён в облако');
    },
    [performCloudUpload, showLockedNotice]
  );

  const handleCloudPostLogin = useCallback(
    async (uid: string) => {
      setCloudSyncStatus('syncing');
      setCloudSyncError(null);
      try {
        const cloudRecord = await loadFromCloud(uid);
        initialCloudCheckDoneRef.current = true;
        setInitialCloudCheckDone(true);
        if (cloudRecord) {
          setCloudConflict({
            uid,
            cloudRecord,
            localSummary: buildSaveSummary(progressRef.current, getLocalUpdatedAt() || Date.now()),
          });
          setCloudSyncStatus('idle');
        } else {
          // No cloud save yet for this account -> upload current local save
          await performCloudUpload(uid, { force: true });
          showLockedNotice('Вход выполнен! Локальный прогресс выгружен в облако');
        }
      } catch (err) {
        setCloudSyncStatus('error');
        setCloudSyncError(translateFirebaseError(err));
      }
    },
    [performCloudUpload, showLockedNotice]
  );

  const handleResolveUseCloud = useCallback(() => {
    if (!cloudConflict) return;
    setCloudConflictBusy(true);
    try {
      const ok = applyCloudRecordToState(
        cloudConflict.cloudRecord,
        'Прогресс загружен из облака'
      );
      if (!ok) {
        showLockedNotice('Не удалось прочитать облачное сохранение');
      }
    } finally {
      setCloudConflictBusy(false);
      setCloudConflict(null);
    }
  }, [applyCloudRecordToState, cloudConflict, showLockedNotice]);

  const handleResolveUseLocal = useCallback(async () => {
    if (!cloudConflict) return;
    setCloudConflictBusy(true);
    try {
      await performCloudUpload(cloudConflict.uid, { force: true });
      showLockedNotice('Локальный прогресс сохранён в облако');
    } finally {
      setCloudConflictBusy(false);
      setCloudConflict(null);
    }
  }, [cloudConflict, performCloudUpload, showLockedNotice]);

  useEffect(() => {
    return () => {
      if (lockedNoticeTimerRef.current !== null) {
        window.clearTimeout(lockedNoticeTimerRef.current);
      }
    };
  }, []);

  // Guard active tab / map mode if player resets save while inside a locked view
  useEffect(() => {
    if (activeTab === 'base' && !unlocks.baseUnlocked) {
      setActiveTab('map');
    }
    if (activeTab === 'map' && mapSubMode === 'endless' && !unlocks.endlessAndDeepRaidUnlocked) {
      setMapSubMode('campaign');
    }
    if (
      activeTab === 'map' &&
      mapSubMode === 'deep_raid' &&
      !unlocks.deepRaidUnlocked &&
      !raidPreviewMode &&
      !showDeepRaidUnlockAnim &&
      storyState.activePostEvent !== 'post_30_deep_raid'
    ) {
      setMapSubMode('campaign');
    }
  }, [
    activeTab,
    mapSubMode,
    unlocks.baseUnlocked,
    unlocks.endlessAndDeepRaidUnlocked,
    unlocks.deepRaidUnlocked,
    raidPreviewMode,
    showDeepRaidUnlockAnim,
    storyState.activePostEvent,
  ]);

  // Live real-time construction completion ticker
  const hasActiveConstructions = useMemo(
    () =>
      (progress.base.gridItems || []).some(
        (item) => typeof item.constructionEndTime === 'number' && item.constructionEndTime > 0
      ),
    [progress.base.gridItems]
  );

  useEffect(() => {
    if (!hasActiveConstructions) return;

    const checkCompletions = () => {
      const now = Date.now();
      let unlockedPopupCandidate: { weaponId: WeaponId; sourceSubtitle: string } | null = null;
      let anyCompleted = false;

      setProgress((prev) => {
        const { nextItems, completed } = finalizeCompletedConstructions(
          prev.base.gridItems,
          now,
          prev.base,
          prev.buildingMasteryBuffs
        );
        if (completed.length === 0) return prev;
        anyCompleted = true;

        const nextBuildings = syncBuildingsSummary(nextItems, prev.base.buildings);
        let nextUnlockedWeapons = prev.unlockedWeapons;

        const completedForge = completed.find((c) => c.defId === 'weapon_forge');
        if (completedForge) {
          const forgeLv = nextBuildings.weapon_forge || completedForge.newLevel;
          const newlyUnlocked = getWeaponsUnlockedByForgeLevel(forgeLv).filter(
            (w) => !prev.unlockedWeapons.includes(w.id)
          );
          if (newlyUnlocked.length > 0) {
            nextUnlockedWeapons = [
              ...prev.unlockedWeapons,
              ...newlyUnlocked.map((w) => w.id),
            ];
            const featured = newlyUnlocked[newlyUnlocked.length - 1];
            unlockedPopupCandidate = {
              weaponId: featured.id,
              sourceSubtitle: `Оружейная Кузница • Ур. ${featured.forgeUnlockLevel ?? forgeLv}`,
            };
          }
        }

        const completedHeroPost = completed.find((c) => getGridStructureById(c.defId).isHeroPost);
        const completedHeroKind = completedHeroPost
          ? getGridStructureById(completedHeroPost.defId).heroInfo?.heroKind
          : undefined;

        const completedForgeOrFactory = completed.some(
          (c) => c.defId === 'weapon_forge' || c.defId === 'alloy_factory'
        );

        const nextDraft: PlayerProgress = {
          ...prev,
          unlockedWeapons: nextUnlockedWeapons,
          tutorialFlags: completedForgeOrFactory
            ? { ...(prev.tutorialFlags || {}), baseForgeSeen: true }
            : prev.tutorialFlags,
          selectedSupportHero:
            prev.selectedSupportHero ?? (completedHeroKind || prev.selectedSupportHero),
          base: {
            ...prev.base,
            gridItems: nextItems,
            buildings: nextBuildings,
          },
        };
        return {
          ...nextDraft,
          unlockedSkins: evaluateUnlockedSkins(nextDraft),
        };
      });

      if (anyCompleted) {
        soundEngine.buildComplete();
      }
      if (unlockedPopupCandidate) {
        setWeaponUnlockPopup(unlockedPopupCandidate);
      }
    };

    checkCompletions();
    const id = window.setInterval(checkCompletions, 500);
    return () => window.clearInterval(id);
  }, [hasActiveConstructions]);

  const handleMarkTutorialFlag = useCallback(
    (flag: keyof TutorialFlags, nextStep?: TutorialStepId) => {
      setProgress((prev) => {
        if (prev.tutorialCompleted) return prev;
        const nextFlags: TutorialFlags = {
          ...(prev.tutorialFlags || {}),
          [flag]: true,
        };
        const draft: PlayerProgress = {
          ...prev,
          tutorialFlags: nextFlags,
          tutorialStep: nextStep ?? prev.tutorialStep,
        };
        if (isTutorialNaturallyFinished(draft)) {
          return {
            ...draft,
            tutorialCompleted: true,
            tutorialStep: 'done',
          };
        }
        return draft;
      });
    },
    []
  );

  const handleSkipTutorial = useCallback(() => {
    setProgress((prev) => ({
      ...prev,
      tutorialCompleted: true,
      tutorialStep: 'done',
    }));
  }, []);

  const handleAcknowledgeTutorialHint = useCallback(
    (hint: ActiveTutorialHint) => {
      if (hint.ackFlag) {
        handleMarkTutorialFlag(hint.ackFlag);
      }
    },
    [handleMarkTutorialFlag]
  );

  const handleReplayTutorial = () => {
    soundEngine.uiClick();
    setProgress((prev) => ({
      ...prev,
      tutorialCompleted: false,
      tutorialStep: 'combat_controls',
      tutorialFlags: {},
    }));
    setShowSettings(false);
    setMapSubMode('campaign');
    setActiveTab('map');
    setFocusMissionId(MISSIONS[0].id);
    mapScrollTopRef.current = 0;
    showLockedNotice('Обучение сброшено! Запусти 1-й уровень или следуй подсказкам Искры.');
  };

  useEffect(() => {
    soundEngine.installUnlockListeners();
  }, []);

  useEffect(() => {
    soundEngine.setMuted(progress.muted);
    soundEngine.setSfxVolume(progress.sfxVolume);
    musicEngine.setVolume(progress.musicVolume);
    musicEngine.setTheme(progress.musicTheme || 'adaptive');
    if (!didMountProgressRef.current) {
      didMountProgressRef.current = true;
      saveProgress(progress, { skipTimestamp: true });
      return;
    }
    if (skipNextLocalTimestampRef.current) {
      skipNextLocalTimestampRef.current = false;
      saveProgress(progress, { skipTimestamp: true });
      return;
    }
    saveProgress(progress);
    hasUnsavedCloudChangesRef.current = true;
  }, [progress]);

  const handleToggleMute = () => {
    setProgress((prev) => {
      const nextMuted = !prev.muted;
      soundEngine.setMuted(nextMuted);
      if (!nextMuted) soundEngine.uiClick();
      return { ...prev, muted: nextMuted };
    });
  };

  const handleChangeMusicVolume = (volume: number) => {
    const clamped = Math.max(0, Math.min(1, volume));
    setProgress((prev) => {
      const nextMuted = clamped > 0 && prev.muted ? false : prev.muted;
      if (nextMuted !== prev.muted) soundEngine.setMuted(nextMuted);
      musicEngine.setVolume(clamped);
      return { ...prev, muted: nextMuted, musicVolume: clamped };
    });
  };

  const handleChangeSfxVolume = (volume: number) => {
    const clamped = Math.max(0, Math.min(1, volume));
    setProgress((prev) => {
      const nextMuted = clamped > 0 && prev.muted ? false : prev.muted;
      if (nextMuted !== prev.muted) soundEngine.setMuted(nextMuted);
      soundEngine.setSfxVolume(clamped);
      return { ...prev, muted: nextMuted, sfxVolume: clamped };
    });
  };

  const handleChangeMusicTheme = (theme: MusicThemeId) => {
    musicEngine.setTheme(theme);
    setProgress((prev) => ({ ...prev, musicTheme: theme }));
  };

  const inAnyBattle =
    activeMission !== null || activeBaseDefense || activeReflexLevel !== null;
  const anyMenuModalOpen =
    showSettings ||
    showDiamondShop ||
    showLoginStreakModal ||
    briefingMission !== null ||
    showDailyRiftBriefing;

  useEffect(() => {
    if (inAnyBattle) return;
    if (!musicEngine.isRunning() || musicEngine.getMode() !== 'base') {
      musicEngine.start(1, false, 'base');
    }
    musicEngine.update({ modalOpen: anyMenuModalOpen });
  }, [inAnyBattle, anyMenuModalOpen]);

  const handleToggleHaptics = () => {
    setProgress((prev) => ({
      ...prev,
      hapticsEnabled: !prev.hapticsEnabled,
    }));
  };

  const handleTogglePerformanceMode = () => {
    setProgress((prev) => ({
      ...prev,
      performanceMode: prev.performanceMode === 'high_fps' ? 'auto' : 'high_fps',
    }));
  };

  const handleChangeCommanderName = (name: string) => {
    setProgress((prev) => ({
      ...prev,
      commanderName: name.trim().slice(0, 18) || 'Командир',
    }));
  };

  const handleSelectSkin = (skinId: HeroSkinId) => {
    setProgress((prev) => {
      const unlocked = evaluateUnlockedSkins(prev, endlessProgress.bestWave);
      if (!unlocked.includes(skinId)) return prev;
      return {
        ...prev,
        unlockedSkins: unlocked,
        selectedSkin: skinId,
      };
    });
  };

  const handleSelectTitle = (titleId: CommanderTitleId) => {
    setProgress((prev) => ({
      ...prev,
      selectedTitle: titleId,
    }));
  };

  const handleSelectSupportHero = (kind: SupportHeroKind | null) => {
    setProgress((prev) => ({
      ...prev,
      selectedSupportHero: kind,
    }));
  };

  const handleExportSave = (): string => exportProgressJson(progress);

  const handleImportSave = (rawJson: string): boolean => {
    const loaded = importProgressJson(rawJson);
    if (!loaded) return false;
    setProgress(loaded);
    return true;
  };

  const handleBuyMetaUpgrade = (key: MetaUpgradeKey) => {
    const def = META_UPGRADES.find((u) => u.key === key);
    if (!def) return;
    let upgraded = false;
    setProgress((prev) => {
      const currentLv = prev.metaUpgrades[key] || 0;
      if (currentLv >= def.maxLevel) return prev;
      const cost = getMetaUpgradeCost(def, currentLv);
      if (prev.crystals < cost) return prev;
      upgraded = true;
      soundEngine.upgradePick();
      return {
        ...prev,
        crystals: prev.crystals - cost,
        metaUpgrades: {
          ...prev.metaUpgrades,
          [key]: currentLv + 1,
        },
      };
    });
    if (
      upgraded &&
      key === 'attack' &&
      storyStateRef.current.step === 'hero_upgrade_attack'
    ) {
      updateStoryState((prev) => ({
        ...prev,
        step: 'return_map_level_2',
        lastRevealedMissionIndex: Math.max(prev.lastRevealedMissionIndex, 1),
      }));
    }
  };

  const handleSelectWeapon = (weaponId: WeaponId) => {
    setProgress((prev) => {
      if (!prev.unlockedWeapons.includes(weaponId) || prev.selectedWeapon === weaponId) {
        return prev;
      }
      const nextFlags: TutorialFlags =
        weaponId !== 'pulse_rifle'
          ? { ...(prev.tutorialFlags || {}), weaponEquipSeen: true }
          : prev.tutorialFlags || {};
      const next: PlayerProgress = {
        ...prev,
        selectedWeapon: weaponId,
        tutorialFlags: nextFlags,
      };
      if (!prev.tutorialCompleted && isTutorialNaturallyFinished(next)) {
        return { ...next, tutorialCompleted: true, tutorialStep: 'done' };
      }
      return next;
    });
  };

  const handleGoToForge = () => {
    if (!unlocks.baseUnlocked) {
      showLockedNotice(UNLOCK_MESSAGES.base);
      return;
    }
    setBaseFocusStructure('weapon_forge');
    setActiveTab('base');
  };

  const handleGoToBossSector = (sectorId: SectorId, missionId?: string) => {
    const target =
      (missionId ? MISSIONS.find((m) => m.id === missionId) : undefined) ||
      MISSIONS.find((m) => m.sectorId === sectorId && m.objectiveType === 'defeat_boss') ||
      MISSIONS.find((m) => m.sectorId === sectorId);
    mapScrollTopRef.current = null;
    if (target) {
      setFocusMissionId(target.id);
    }
    setMapSubMode('campaign');
    setActiveTab('map');
  };

  const handleEquipSkill = (skillId: SkillId, targetSlotIndex?: number) => {
    setProgress((prev) => {
      if (!prev.unlockedSkills.includes(skillId)) return prev;
      const next = [...prev.equippedSkills];
      if (targetSlotIndex !== undefined && targetSlotIndex >= 0 && targetSlotIndex < 3) {
        const existingIdx = next.indexOf(skillId);
        if (existingIdx === targetSlotIndex) return prev;
        if (existingIdx !== -1) {
          const displaced = next[targetSlotIndex];
          next[targetSlotIndex] = skillId;
          next[existingIdx] = displaced;
        } else {
          next[targetSlotIndex] = skillId;
        }
      } else {
        if (next.includes(skillId)) return prev;
        next[2] = skillId;
      }
      return {
        ...prev,
        equippedSkills: next,
      };
    });
  };

  const handleSynthesizeSkill = (skillId: SkillId) => {
    const def = getSkillById(skillId);
    if (!def.synthesis) return;
    setProgress((prev) => {
      const st = getSkillSynthesisStatus(prev, def);
      if (!st.canSynthesize || !def.synthesis) return prev;
      soundEngine.upgradePick();
      const next: PlayerProgress = {
        ...prev,
        alloy: prev.alloy - def.synthesis.alloyCost,
        techData: prev.techData - def.synthesis.techDataCost,
        swarmCores: Math.max(0, (prev.swarmCores || 0) - (def.synthesis.swarmCoreCost || 0)),
        unlockedSkills: [...prev.unlockedSkills, skillId],
      };
      return {
        ...next,
        unlockedSkins: evaluateUnlockedSkins(next),
      };
    });
    if (storyStateRef.current.activePostEvent === 'post_3_4_skill_synth') {
      completePostEvent('post_3_4_skill_synth', 'post_3_4_skill_upgrade', {
        id: 'story_post_skill_upgrade',
        tag: 'СИСТЕМА РАЗБЛОКИРОВАНА',
        title: 'Навык создан — пора усилить!',
        subtitle: 'Улучшение навыков во вкладке «Герой»',
        speaker: 'iskra',
        accent: 'amber',
        dialogue:
          'Новый навык синтезирован! Переходи во вкладку «Герой → Навыки», чтобы экипировать его и повысить уровень навыков.',
      });
    }
  };

  const handleUpgradeSkill = (skillId: SkillId) => {
    const def = getSkillById(skillId);
    let upgraded = false;
    setProgress((prev) => {
      if (!prev.unlockedSkills.includes(skillId)) return prev;
      const currentLv = prev.skillLevels[skillId] || 1;
      if (currentLv >= def.maxLevel) return prev;
      const crystalCost = getSkillUpgradeCost(def, currentLv);
      const alloyCost = getSkillUpgradeAlloyCost(def, currentLv);
      if (prev.crystals < crystalCost || prev.alloy < alloyCost) return prev;
      upgraded = true;
      soundEngine.upgradePick();
      return {
        ...prev,
        crystals: prev.crystals - crystalCost,
        alloy: prev.alloy - alloyCost,
        skillLevels: {
          ...prev.skillLevels,
          [skillId]: currentLv + 1,
        },
      };
    });
    if (upgraded && storyStateRef.current.activePostEvent === 'post_3_4_skill_upgrade') {
      completePostEvent('post_3_4_skill_upgrade');
      showLockedNotice('Навык усилен! Обучение навыкам завершено.');
    }
  };

  // ==================== CITADEL 3.0 / 4.0 GRID & BASE HANDLERS ====================
  const handlePlaceStructure = (defId: GridStructureId, x: number, y: number): boolean => {
    const now = Date.now();
    const def = getGridStructureById(defId);
    if (def.id === 'command_center') return false;

    const freeBuild = adminConfigRef.current.enabled && adminConfigRef.current.freeBuild;
    const isStoryInstantAlloy =
      storyStateRef.current.step === 'base_build_alloy' && defId === 'alloy_factory';
    const isStoryInstantTurret =
      storyStateRef.current.step === 'base_build_turret' && def.category === 'defense';
    const postEv = storyStateRef.current.activePostEvent;
    const isPostEventGuidedBuild =
      (postEv === 'post_2_1_reactor' && defId === 'energy_reactor') ||
      (postEv === 'post_2_2_forge' && defId === 'weapon_forge') ||
      (postEv === 'post_3_1_ult_lab' && defId === 'consumables_workshop') ||
      (postEv === 'post_3_2_drones' && defId === 'expedition_hangar') ||
      (postEv === 'post_3_4_lab_build' && defId === 'synthesis_lab');
    const isStoryInstant = isStoryInstantAlloy || isStoryInstantTurret || isPostEventGuidedBuild;
    const ccLv = progress.base.buildings.command_center || 1;
    const expStage = progress.base.expansionStage ?? 0;
    const count = progress.base.gridItems.filter((i) => i.defId === defId).length;
    if (!freeBuild && count >= getStructureMaxCount(defId, ccLv, expStage)) return false;

    const rawBuildSec = freeBuild || isStoryInstant ? 0 : getBuildTimeSeconds(defId, 1);
    const buildTimeMult = getTechProtocolBonuses(progress.techProtocols).buildTimeMult;
    const buildSec = rawBuildSec > 0 ? Math.max(1, Math.round(rawBuildSec * buildTimeMult)) : 0;
    if (!freeBuild && buildSec > 0) {
      const maxBuilders = getMaxBuilderSlots(ccLv);
      const activeBuilders = getActiveBuildersCount(progress.base.gridItems, now);
      if (activeBuilders >= maxBuilders) {
        showLockedNotice(`Все строители заняты (0/${maxBuilders})`);
        return false;
      }
    }

    if (
      x < 0 ||
      y < 0 ||
      x + def.size > GRID_SIZE ||
      y + def.size > GRID_SIZE ||
      !isAreaFree(progress.base.gridItems, x, y, def.size, def.size, undefined, expStage)
    ) {
      return false;
    }

    if (!freeBuild && def.energyPerLevel > 0) {
      const energy = getGridEnergyStats(progress.base.gridItems, progress.buildingMasteryBuffs);
      if (energy.free < def.energyPerLevel) return false;
    }

    const isDiamondMine = defId === 'diamond_mine';
    const buildCost = getGridBuildCost(def);
    if (!freeBuild) {
      if (isDiamondMine) {
        if (!progress.clearedSectors.includes(10)) return false;
        if ((progress.diamonds || 0) < 100) return false;
      } else if (
        progress.alloy < buildCost.alloy ||
        progress.crystals < buildCost.crystals ||
        (progress.plasma || 0) < buildCost.plasma ||
        (progress.nanites || 0) < buildCost.nanites ||
        progress.techData < buildCost.techData ||
        (progress.swarmCores || 0) < buildCost.swarmCores
      ) {
        return false;
      }
    }

    if (buildSec === 0 && defId === 'weapon_forge') {
      const nextForgeLv = Math.max(progress.base.buildings.weapon_forge || 0, 1);
      const newlyUnlocked = getWeaponsUnlockedByForgeLevel(nextForgeLv).filter(
        (w) => !progress.unlockedWeapons.includes(w.id)
      );
      if (newlyUnlocked.length > 0) {
        const featured = newlyUnlocked[newlyUnlocked.length - 1];
        soundEngine.victory();
        setWeaponUnlockPopup({
          weaponId: featured.id,
          sourceSubtitle: `Оружейная Кузница • Ур. ${featured.forgeUnlockLevel ?? nextForgeLv}`,
        });
      }
    }

    setProgress((prev) => {
      const prevCcLv = prev.base.buildings.command_center || 1;
      const prevExpStage = prev.base.expansionStage ?? 0;
      const prevCount = prev.base.gridItems.filter((i) => i.defId === defId).length;
      if (!freeBuild && prevCount >= getStructureMaxCount(defId, prevCcLv, prevExpStage)) return prev;
      if (!freeBuild && buildSec > 0) {
        const prevMaxBuilders = getMaxBuilderSlots(prevCcLv);
        if (getActiveBuildersCount(prev.base.gridItems, now) >= prevMaxBuilders) return prev;
      }
      if (!isAreaFree(prev.base.gridItems, x, y, def.size, def.size, undefined, prevExpStage)) {
        return prev;
      }
      if (
        !freeBuild &&
        def.energyPerLevel > 0 &&
        getGridEnergyStats(prev.base.gridItems, prev.buildingMasteryBuffs).free < def.energyPerLevel
      ) {
        return prev;
      }
      if (!freeBuild) {
        if (isDiamondMine) {
          if (!prev.clearedSectors.includes(10) || (prev.diamonds || 0) < 100) return prev;
        } else if (
          prev.alloy < buildCost.alloy ||
          prev.crystals < buildCost.crystals ||
          (prev.plasma || 0) < buildCost.plasma ||
          (prev.nanites || 0) < buildCost.nanites ||
          prev.techData < buildCost.techData ||
          (prev.swarmCores || 0) < buildCost.swarmCores
        ) {
          return prev;
        }
      }

      const isTimed = buildSec > 0;
      const collectorInit = isCollectorBuildingId(defId)
        ? { storedAmount: isStoryInstantAlloy ? 25 : 0, lastCollectedAt: now }
        : {};
      const newItem: BaseGridItem = isTimed
        ? {
            uid: `${defId}_${now}_${Math.floor(Math.random() * 1000)}`,
            defId,
            x,
            y,
            width: def.size,
            height: def.size,
            level: 0,
            constructionEndTime: now + buildSec * 1000,
            constructionDuration: buildSec,
            constructionTargetLevel: 1,
            constructionSpent: {
              alloy: buildCost.alloy,
              crystals: buildCost.crystals,
              plasma: buildCost.plasma,
              nanites: buildCost.nanites,
              techData: buildCost.techData,
              swarmCores: buildCost.swarmCores,
            },
            ...collectorInit,
          }
        : {
            uid: `${defId}_${now}_${Math.floor(Math.random() * 1000)}`,
            defId,
            x,
            y,
            width: def.size,
            height: def.size,
            level: 1,
            constructionEndTime: null,
            ...collectorInit,
          };

      const nextItems = [...prev.base.gridItems, newItem];
      const nextBuildings = syncBuildingsSummary(nextItems, prev.base.buildings);
      const placedHeroKind = !isTimed ? def.heroInfo?.heroKind : undefined;

      let nextUnlockedWeapons = prev.unlockedWeapons;
      if (!isTimed && defId === 'weapon_forge') {
        const forgeLv = nextBuildings.weapon_forge || 1;
        const newlyUnlocked = getWeaponsUnlockedByForgeLevel(forgeLv).filter(
          (w) => !prev.unlockedWeapons.includes(w.id)
        );
        if (newlyUnlocked.length > 0) {
          nextUnlockedWeapons = [
            ...prev.unlockedWeapons,
            ...newlyUnlocked.map((w) => w.id),
          ];
        }
      }

      const nextDraft: PlayerProgress = {
        ...prev,
        alloy: freeBuild || isDiamondMine ? prev.alloy : prev.alloy - buildCost.alloy,
        crystals: freeBuild || isDiamondMine ? prev.crystals : prev.crystals - buildCost.crystals,
        plasma:
          freeBuild || isDiamondMine ? prev.plasma || 0 : (prev.plasma || 0) - buildCost.plasma,
        nanites:
          freeBuild || isDiamondMine ? prev.nanites || 0 : (prev.nanites || 0) - buildCost.nanites,
        techData: freeBuild || isDiamondMine ? prev.techData : prev.techData - buildCost.techData,
        swarmCores:
          freeBuild || isDiamondMine
            ? prev.swarmCores || 0
            : (prev.swarmCores || 0) - buildCost.swarmCores,
        diamonds:
          !freeBuild && isDiamondMine ? (prev.diamonds || 0) - 100 : prev.diamonds || 0,
        unlockedWeapons: nextUnlockedWeapons,
        tutorialFlags:
          defId === 'weapon_forge' || defId === 'alloy_factory'
            ? { ...(prev.tutorialFlags || {}), baseForgeSeen: true }
            : prev.tutorialFlags,
        selectedSupportHero:
          prev.selectedSupportHero ?? (placedHeroKind || prev.selectedSupportHero),
        base: {
          ...prev.base,
          lastDiamondsCollectAt: isDiamondMine ? now : prev.base.lastDiamondsCollectAt,
          gridItems: nextItems,
          buildings: nextBuildings,
        },
      };
      return {
        ...nextDraft,
        unlockedSkins: evaluateUnlockedSkins(nextDraft),
      };
    });
    if (isStoryInstantAlloy) {
      updateStoryState((prev) => ({
        ...prev,
        step: 'base_collect_alloy',
        unlockedCurrencies: prev.unlockedCurrencies.includes('alloy')
          ? prev.unlockedCurrencies
          : [...prev.unlockedCurrencies, 'alloy'],
      }));
    } else if (isStoryInstantTurret) {
      updateStoryState((prev) => ({
        ...prev,
        step: 'base_siege_alarm',
      }));
      setStoryUnlockBanner({
        id: 'story_swarm_siege_alarm',
        tag: 'ПЕРЕХВАТ РОЯ',
        title: 'Тревога: Штурм аванпоста!',
        subtitle: 'Режим «Оборона базы» активирован',
        speaker: 'swarm',
        accent: 'crimson',
        dialogue:
          '«Обнаружен источник энергии на поверхности. Высылаю штурмовой отряд на аванпост!»',
        secondaryDialogue:
          'Искра: Первая турель готова! Переходи во вкладку «Оборона» — выводим боевой экзокостюм на защиту аванпоста!',
      });
    } else if (isPostEventGuidedBuild && postEv) {
      if (postEv === 'post_3_4_lab_build') {
        setProgress((prev) => ({
          ...prev,
          alloy: Math.max(prev.alloy, 80),
          techData: Math.max(prev.techData, 40),
          crystals: Math.max(prev.crystals, 120),
        }));
        completePostEvent('post_3_4_lab_build', 'post_3_4_skill_synth', {
          id: 'story_post_lab_built',
          tag: 'СИСТЕМА РАЗБЛОКИРОВАНА',
          title: 'Лаборатория Синтеза готова!',
          subtitle: 'Создание и улучшение активных навыков',
          speaker: 'iskra',
          accent: 'violet',
          dialogue:
            'Лаборатория запущена! Открой вкладку «Синтез → Навыки», чтобы создать новый боевой навык за Сплав и Техноданные.',
          resourceIcon: 'techData',
        });
      } else {
        completePostEvent(postEv);
        showLockedNotice(`Постройка «${def.name}» завершена мгновенно!`);
      }
    } else if (storyStateRef.current.completed) {
      const bKey =
        defId === 'weapon_forge'
          ? 'weapon_forge'
          : defId === 'consumables_workshop'
            ? 'ult_lab'
            : defId === 'diamond_mine'
              ? 'diamond_mine'
              : null;
      if (
        bKey &&
        STORY_BUILDING_INTROS[bKey] &&
        !storyStateRef.current.seenBuildingIntros.includes(bKey)
      ) {
        updateStoryState((prev) => ({
          ...prev,
          seenBuildingIntros: [...prev.seenBuildingIntros, bKey],
        }));
        setStoryUnlockBanner(STORY_BUILDING_INTROS[bKey]);
      }
    }
    return true;
  };

  const handleMoveStructure = (uid: string, x: number, y: number): boolean => {
    const item = progress.base.gridItems.find((i) => i.uid === uid);
    if (!item) return false;
    const expStage = progress.base.expansionStage ?? 0;
    if (!isAreaFree(progress.base.gridItems, x, y, item.width, item.height, uid, expStage)) {
      return false;
    }

    setProgress((prev) => {
      const target = prev.base.gridItems.find((i) => i.uid === uid);
      if (!target) return prev;
      const prevExpStage = prev.base.expansionStage ?? 0;
      if (!isAreaFree(prev.base.gridItems, x, y, target.width, target.height, uid, prevExpStage)) {
        return prev;
      }
      const nextItems = prev.base.gridItems.map((i) => (i.uid === uid ? { ...i, x, y } : i));
      return {
        ...prev,
        base: {
          ...prev.base,
          gridItems: nextItems,
        },
      };
    });
    return true;
  };

  const handleUpgradeStructure = (uid: string) => {
    const now = Date.now();
    const freeBuild = adminConfigRef.current.enabled && adminConfigRef.current.freeBuild;
    const curItem = progress.base.gridItems.find((i) => i.uid === uid);
    if (!curItem || curItem.level <= 0 || isItemUnderConstruction(curItem, now)) return;

    const curDef = getGridStructureById(curItem.defId);
    const curCcLv = progress.base.gridItems.find((i) => i.defId === 'command_center')?.level || 1;
    const targetLv = curItem.level + 1;
    const buildSec = freeBuild ? 0 : getBuildTimeSeconds(curItem.defId, targetLv);

    if (!freeBuild && buildSec > 0) {
      const maxBuilders = getMaxBuilderSlots(curCcLv);
      if (getActiveBuildersCount(progress.base.gridItems, now) >= maxBuilders) {
        showLockedNotice(`Все строители заняты (0/${maxBuilders})`);
        return;
      }
    }

    if (buildSec === 0 && curItem.defId === 'weapon_forge') {
      const curCost = getGridUpgradeCost(curDef, curItem.level);
      const canUp =
        curItem.level < curDef.maxLevel &&
        (freeBuild ||
          (curItem.level < curCcLv &&
            (curDef.energyPerLevel <= 0 ||
              getGridEnergyStats(progress.base.gridItems, progress.buildingMasteryBuffs).free >=
                curDef.energyPerLevel) &&
            progress.alloy >= curCost.alloy &&
            progress.crystals >= curCost.crystals &&
            (progress.plasma || 0) >= curCost.plasma &&
            (progress.nanites || 0) >= curCost.nanites &&
            progress.techData >= curCost.techData &&
            (progress.swarmCores || 0) >= curCost.swarmCores));
      if (canUp) {
        const newlyUnlocked = getWeaponsUnlockedByForgeLevel(targetLv).filter(
          (w) => !progress.unlockedWeapons.includes(w.id)
        );
        if (newlyUnlocked.length > 0) {
          const featured = newlyUnlocked[newlyUnlocked.length - 1];
          soundEngine.victory();
          setWeaponUnlockPopup({
            weaponId: featured.id,
            sourceSubtitle: `Оружейная Кузница • Ур. ${featured.forgeUnlockLevel ?? targetLv}`,
          });
        }
      }
    }

    setProgress((prev) => {
      const item = prev.base.gridItems.find((i) => i.uid === uid);
      if (!item || item.level <= 0 || isItemUnderConstruction(item, now)) return prev;
      const def = getGridStructureById(item.defId);
      if (item.level >= def.maxLevel) return prev;

      const isDiamondMine = def.id === 'diamond_mine';
      const ccItem = prev.base.gridItems.find((i) => i.defId === 'command_center');
      const ccLv = ccItem?.level || 1;
      if (!freeBuild && !isDiamondMine && def.id !== 'command_center' && item.level >= ccLv) {
        return prev;
      }

      const nextLv = item.level + 1;
      const rawSec = freeBuild ? 0 : getBuildTimeSeconds(item.defId, nextLv);
      const buildTimeMult = getTechProtocolBonuses(prev.techProtocols).buildTimeMult;
      const sec = rawSec > 0 ? Math.max(1, Math.round(rawSec * buildTimeMult)) : 0;
      if (!freeBuild && sec > 0) {
        const maxBuilders = getMaxBuilderSlots(ccLv);
        if (getActiveBuildersCount(prev.base.gridItems, now) >= maxBuilders) return prev;
      }

      if (
        !freeBuild &&
        def.energyPerLevel > 0 &&
        getGridEnergyStats(prev.base.gridItems, prev.buildingMasteryBuffs).free < def.energyPerLevel
      ) {
        return prev;
      }

      const diamondCost = isDiamondMine ? getDiamondMineUpgradeCost(nextLv) : null;
      const cost = getGridUpgradeCost(def, item.level);
      if (!freeBuild) {
        if (isDiamondMine) {
          if (diamondCost === null || (prev.diamonds || 0) < diamondCost) return prev;
        } else if (
          prev.alloy < cost.alloy ||
          prev.crystals < cost.crystals ||
          (prev.plasma || 0) < cost.plasma ||
          (prev.nanites || 0) < cost.nanites ||
          prev.techData < cost.techData ||
          (prev.swarmCores || 0) < cost.swarmCores
        ) {
          return prev;
        }
      }

      const isTimed = sec > 0;
      const nextItems = prev.base.gridItems.map((i) => {
        if (i.uid !== uid) return i;
        if (!isTimed) {
          const snap = snapshotCollectorOnLevelUp(i, prev.base, now, prev.buildingMasteryBuffs);
          return { ...i, level: nextLv, constructionEndTime: null, ...(snap || {}) };
        }
        return {
          ...i,
          constructionEndTime: now + sec * 1000,
          constructionDuration: sec,
          constructionTargetLevel: nextLv,
          constructionSpent: {
            alloy: cost.alloy,
            crystals: cost.crystals,
            plasma: cost.plasma,
            nanites: cost.nanites,
            techData: cost.techData,
            swarmCores: cost.swarmCores,
          },
        };
      });
      const nextBuildings = syncBuildingsSummary(nextItems, prev.base.buildings);

      let nextUnlockedWeapons = prev.unlockedWeapons;
      if (!isTimed && item.defId === 'weapon_forge') {
        const newForgeLv = nextBuildings.weapon_forge || nextLv;
        const newlyUnlocked = getWeaponsUnlockedByForgeLevel(newForgeLv).filter(
          (w) => !prev.unlockedWeapons.includes(w.id)
        );
        if (newlyUnlocked.length > 0) {
          nextUnlockedWeapons = [
            ...prev.unlockedWeapons,
            ...newlyUnlocked.map((w) => w.id),
          ];
        }
      }

      const nextDraft: PlayerProgress = {
        ...prev,
        alloy: freeBuild || isDiamondMine ? prev.alloy : prev.alloy - cost.alloy,
        crystals: freeBuild || isDiamondMine ? prev.crystals : prev.crystals - cost.crystals,
        plasma: freeBuild || isDiamondMine ? prev.plasma || 0 : (prev.plasma || 0) - cost.plasma,
        nanites:
          freeBuild || isDiamondMine ? prev.nanites || 0 : (prev.nanites || 0) - cost.nanites,
        techData: freeBuild || isDiamondMine ? prev.techData : prev.techData - cost.techData,
        swarmCores:
          freeBuild || isDiamondMine
            ? prev.swarmCores || 0
            : (prev.swarmCores || 0) - cost.swarmCores,
        diamonds:
          !freeBuild && isDiamondMine && diamondCost !== null
            ? (prev.diamonds || 0) - diamondCost
            : prev.diamonds || 0,
        unlockedWeapons: nextUnlockedWeapons,
        base: {
          ...prev.base,
          gridItems: nextItems,
          buildings: nextBuildings,
        },
      };
      return {
        ...nextDraft,
        unlockedSkins: evaluateUnlockedSkins(nextDraft),
      };
    });
  };

  const handleSpeedupStructure = (uid: string) => {
    const now = Date.now();
    const curItem = progress.base.gridItems.find((i) => i.uid === uid);
    if (!curItem || !isItemUnderConstruction(curItem, now)) return;

    const remSec = getItemRemainingConstructionSec(curItem, now);
    const diamondCost = getDiamondSkipCost(remSec * 1000);
    if ((progress.diamonds || 0) < diamondCost) {
      showLockedNotice(`Недостаточно Алмазов (нужно ${diamondCost})`);
      return;
    }

    let unlockedPopupCandidate: { weaponId: WeaponId; sourceSubtitle: string } | null = null;
    soundEngine.victory();

    setProgress((prev) => {
      const target = prev.base.gridItems.find((i) => i.uid === uid);
      if (!target || !isItemUnderConstruction(target, now)) return prev;
      const currentRem = getItemRemainingConstructionSec(target, now);
      const cost = getDiamondSkipCost(currentRem * 1000);
      if ((prev.diamonds || 0) < cost) return prev;

      const def = getGridStructureById(target.defId);
      const targetLv = Math.max(
        1,
        Math.min(def.maxLevel, target.constructionTargetLevel ?? target.level + 1)
      );

      const nextItems = prev.base.gridItems.map((i) => {
        if (i.uid !== uid) return i;
        const snap = snapshotCollectorOnLevelUp(i, prev.base, now, prev.buildingMasteryBuffs);
        const {
          constructionEndTime: _end,
          constructionDuration: _dur,
          constructionTargetLevel: _tgt,
          constructionSpent: _spent,
          ...clean
        } = i;
        return {
          ...clean,
          level: targetLv,
          constructionEndTime: null,
          ...(snap || {}),
        };
      });

      const nextBuildings = syncBuildingsSummary(nextItems, prev.base.buildings);
      let nextUnlockedWeapons = prev.unlockedWeapons;

      if (target.defId === 'weapon_forge') {
        const forgeLv = nextBuildings.weapon_forge || targetLv;
        const newlyUnlocked = getWeaponsUnlockedByForgeLevel(forgeLv).filter(
          (w) => !prev.unlockedWeapons.includes(w.id)
        );
        if (newlyUnlocked.length > 0) {
          nextUnlockedWeapons = [
            ...prev.unlockedWeapons,
            ...newlyUnlocked.map((w) => w.id),
          ];
          const featured = newlyUnlocked[newlyUnlocked.length - 1];
          unlockedPopupCandidate = {
            weaponId: featured.id,
            sourceSubtitle: `Оружейная Кузница • Ур. ${featured.forgeUnlockLevel ?? forgeLv}`,
          };
        }
      }

      const heroKind = def.heroInfo?.heroKind;
      const nextDraft: PlayerProgress = {
        ...prev,
        diamonds: (prev.diamonds || 0) - cost,
        unlockedWeapons: nextUnlockedWeapons,
        tutorialFlags:
          target.defId === 'weapon_forge' || target.defId === 'alloy_factory'
            ? { ...(prev.tutorialFlags || {}), baseForgeSeen: true }
            : prev.tutorialFlags,
        selectedSupportHero:
          prev.selectedSupportHero ?? (heroKind || prev.selectedSupportHero),
        base: {
          ...prev.base,
          gridItems: nextItems,
          buildings: nextBuildings,
        },
      };
      return {
        ...nextDraft,
        unlockedSkins: evaluateUnlockedSkins(nextDraft),
      };
    });

    if (unlockedPopupCandidate) {
      setWeaponUnlockPopup(unlockedPopupCandidate);
    }
  };

  const handleCancelStructure = (uid: string) => {
    const now = Date.now();
    soundEngine.uiClick();
    setProgress((prev) => {
      const target = prev.base.gridItems.find((i) => i.uid === uid);
      if (!target || !isItemUnderConstruction(target, now)) return prev;

      const refund = getCancelRefund(target);
      const isNewBuild = target.level <= 0;

      const nextItems = isNewBuild
        ? prev.base.gridItems.filter((i) => i.uid !== uid)
        : prev.base.gridItems.map((i) => {
            if (i.uid !== uid) return i;
            const {
              constructionEndTime: _end,
              constructionDuration: _dur,
              constructionTargetLevel: _tgt,
              constructionSpent: _spent,
              ...clean
            } = i;
            return {
              ...clean,
              constructionEndTime: null,
            };
          });

      const nextBase = {
        ...prev.base,
        gridItems: nextItems,
        buildings: syncBuildingsSummary(nextItems, prev.base.buildings),
      };
      const nextDraft: PlayerProgress = {
        ...prev,
        alloy: prev.alloy + refund.alloy,
        crystals: prev.crystals + refund.crystals,
        plasma: (prev.plasma || 0) + refund.plasma,
        nanites: (prev.nanites || 0) + refund.nanites,
        techData: prev.techData + refund.techData,
        swarmCores: (prev.swarmCores || 0) + refund.swarmCores,
        base: nextBase,
      };
      return {
        ...nextDraft,
        selectedSupportHero: resolveSelectedSupportHero(nextDraft)?.kind ?? null,
      };
    });
  };

  const handleRemoveStructure = (uid: string) => {
    const now = Date.now();
    setProgress((prev) => {
      const target = prev.base.gridItems.find((i) => i.uid === uid);
      if (!target || target.defId === 'command_center') return prev;
      if (isItemUnderConstruction(target, now)) return prev;
      const def = getGridStructureById(target.defId);
      const refund = Math.floor(def.baseAlloyCost * 0.5);
      const nextItems = prev.base.gridItems.filter((i) => i.uid !== uid);
      const nextBase = {
        ...prev.base,
        gridItems: nextItems,
        buildings: syncBuildingsSummary(nextItems, prev.base.buildings),
      };
      const nextDraft: PlayerProgress = {
        ...prev,
        alloy: prev.alloy + refund,
        base: nextBase,
      };
      return {
        ...nextDraft,
        selectedSupportHero: resolveSelectedSupportHero(nextDraft)?.kind ?? null,
      };
    });
  };

  const handleSpecializeStructure = (uid: string, specId: 'a' | 'b') => {
    setProgress((prev) => {
      const target = prev.base.gridItems.find((i) => i.uid === uid);
      if (!target || target.level < 5 || target.specId) return prev;
      const def = getGridStructureById(target.defId);
      const opt = def.specializations.find((s) => s.id === specId);
      if (!opt || (prev.swarmCores || 0) < opt.coreCost) return prev;

      const nextItems = prev.base.gridItems.map((i) =>
        i.uid === uid ? { ...i, specId } : i
      );
      return {
        ...prev,
        swarmCores: (prev.swarmCores || 0) - opt.coreCost,
        base: {
          ...prev.base,
          gridItems: nextItems,
        },
      };
    });
  };

  const handleUnlockBuildingMastery = (
    buildingId: GridStructureId,
    tier: MasteryTier,
    buildingUid?: string
  ) => {
    const def = getBuildingMasteryDef(buildingId);
    if (!def) return;
    const reqLevel = tier === 'lv15' ? 15 : 10;
    const cost = tier === 'lv15' ? MASTERY_LV15_CORE_COST : MASTERY_LV10_CORE_COST;

    // Строго проверяем завершённый уровень самого выбранного здания (building.level),
    // а НЕ уровень Штаба, НЕ целевой уровень стройки и НЕ уровень другого здания того же типа.
    const checkedLevel = buildingUid
      ? (progress.base.gridItems.find((i) => i.uid === buildingUid && i.defId === buildingId)?.level ?? 0)
      : getMaxLevelOfBuildingType(progress.base.gridItems, buildingId);
    if (checkedLevel < reqLevel) {
      showLockedNotice(`Откроется на Ур. ${reqLevel} здания`);
      return;
    }
    const existing = progress.buildingMasteryBuffs?.[buildingId];
    if (tier === 'lv10' ? existing?.lv10 : existing?.lv15) {
      return;
    }
    if ((progress.swarmCores || 0) < cost) {
      showLockedNotice(`Недостаточно Ядер Роя (нужно ${cost})`);
      return;
    }

    setProgress((prev) => {
      const prevCheckedLevel = buildingUid
        ? (prev.base.gridItems.find((i) => i.uid === buildingUid && i.defId === buildingId)?.level ?? 0)
        : getMaxLevelOfBuildingType(prev.base.gridItems, buildingId);
      if (prevCheckedLevel < reqLevel) return prev;
      const prevMap = prev.buildingMasteryBuffs || {};
      const prevEntry = prevMap[buildingId] || {};
      if (tier === 'lv10' ? prevEntry.lv10 : prevEntry.lv15) return prev;
      if ((prev.swarmCores || 0) < cost) return prev;
      const nextProgress: PlayerProgress = {
        ...prev,
        swarmCores: (prev.swarmCores || 0) - cost,
        buildingMasteryBuffs: {
          ...prevMap,
          [buildingId]: {
            ...prevEntry,
            [tier]: true,
          },
        },
      };
      saveProgress(nextProgress);
      return nextProgress;
    });

    soundEngine.victory();
    const tierDef = tier === 'lv15' ? def.lv15 : def.lv10;
    showLockedNotice(`Активирован модуль: ${tierDef.title}`);
    triggerImportantCloudSync();
  };

  const handleCollectAllResources = () => {
    let blockedNotice: string | null = null;
    const resNames: Record<'alloy' | 'plasma' | 'nanites', string> = {
      alloy: 'Сплава',
      plasma: 'Плазмы',
      nanites: 'Нанитов',
    };
    setProgress((prev) => {
      const { nextProgress, alloyGain, plasmaGain, nanitesGain, diamondsGain, blockedKinds } =
        collectAllBaseResources(prev);
      const totalCollected = alloyGain + plasmaGain + nanitesGain + diamondsGain;
      if (blockedKinds.length > 0 && totalCollected <= 0) {
        const firstLabel = resNames[blockedKinds[0]];
        blockedNotice = `Склад ${firstLabel} заполнен — улучшите Склад или потратьте ресурсы`;
        return prev;
      }
      if (blockedKinds.length > 0 && totalCollected > 0) {
        const firstLabel = resNames[blockedKinds[0]];
        blockedNotice = `Склад ${firstLabel} заполнен — остаток сохранён в здании`;
      }
      if (totalCollected <= 0) return prev;
      return {
        ...nextProgress,
        tutorialFlags: {
          ...(nextProgress.tutorialFlags || {}),
          baseCollectSeen: true,
        },
      };
    });
    if (blockedNotice) {
      showLockedNotice(blockedNotice);
    }
    if (storyStateRef.current.step === 'base_collect_alloy') {
      updateStoryState((prev) => ({
        ...prev,
        step: 'base_build_turret',
      }));
    }
  };

  const handleCollectResource = (
    kind: 'alloy' | 'plasma' | 'nanites' | 'diamonds',
    uid?: string
  ) => {
    let blockedNotice: string | null = null;
    const resNames: Record<'alloy' | 'plasma' | 'nanites', string> = {
      alloy: 'Сплава',
      plasma: 'Плазмы',
      nanites: 'Нанитов',
    };
    setProgress((prev) => {
      const { nextProgress, collected, warehouseFull } = collectSingleBaseResource(
        prev,
        kind,
        Date.now(),
        uid
      );
      if (kind !== 'diamonds' && warehouseFull && collected <= 0) {
        blockedNotice = `Склад ${resNames[kind]} заполнен — улучшите Склад или потратьте ресурсы`;
        return prev;
      }
      if (kind !== 'diamonds' && warehouseFull && collected > 0) {
        blockedNotice = `Склад ${resNames[kind]} заполнен — остаток сохранён в здании`;
      }
      if (collected <= 0) return prev;
      return {
        ...nextProgress,
        tutorialFlags: {
          ...(nextProgress.tutorialFlags || {}),
          baseCollectSeen: true,
        },
      };
    });
    if (blockedNotice) {
      showLockedNotice(blockedNotice);
    }
    if (kind === 'alloy' && storyStateRef.current.step === 'base_collect_alloy') {
      updateStoryState((prev) => ({
        ...prev,
        step: 'base_build_turret',
      }));
    }
  };

  const handleCycleTurretPriority = (uid: string) => {
    const order: TurretFirePriority[] = ['nearest', 'strongest', 'fastest'];
    setProgress((prev) => {
      const target = prev.base.gridItems.find((i) => i.uid === uid);
      if (!target) return prev;
      const cur = target.priority || 'nearest';
      const nextPriority = order[(order.indexOf(cur) + 1) % order.length];
      const nextItems = prev.base.gridItems.map((i) =>
        i.uid === uid ? { ...i, priority: nextPriority } : i
      );
      return {
        ...prev,
        base: {
          ...prev.base,
          gridItems: nextItems,
        },
      };
    });
  };

  const handleConvertAlloyToPlasma = () => {
    setProgress((prev) => {
      const builtSynths = prev.base.gridItems.filter(
        (i) => i.defId === 'plasma_synthesizer' && i.level >= 1
      );
      if (builtSynths.length === 0 || prev.alloy < ALLOY_TO_PLASMA_COST) return prev;
      const hasSpecB = builtSynths.some((i) => i.specId === 'b');
      const gain = hasSpecB ? Math.round(ALLOY_TO_PLASMA_YIELD * 1.5) : ALLOY_TO_PLASMA_YIELD;
      return {
        ...prev,
        alloy: prev.alloy - ALLOY_TO_PLASMA_COST,
        plasma: (prev.plasma || 0) + gain,
        stats: {
          ...prev.stats,
          plasmaCollectedTotal: (prev.stats.plasmaCollectedTotal || 0) + gain,
        },
      };
    });
  };

  const handleExpandPerimeter = (): boolean => {
    const freeBuild = adminConfigRef.current.enabled && adminConfigRef.current.freeBuild;
    const currentStage = progress.base.expansionStage ?? 0;
    const nextDef = EXPANSION_STAGES[currentStage + 1];
    if (!nextDef) return false;
    const ccLv = progress.base.buildings.command_center || 1;
    if (
      !freeBuild &&
      (ccLv < nextDef.ccLevelReq ||
        progress.alloy < nextDef.alloyCost ||
        (progress.plasma || 0) < nextDef.plasmaCost)
    ) {
      return false;
    }

    soundEngine.upgradePick();
    setProgress((prev) => {
      const st = prev.base.expansionStage ?? 0;
      const def = EXPANSION_STAGES[st + 1];
      if (!def) return prev;
      const prevCcLv = prev.base.buildings.command_center || 1;
      if (
        !freeBuild &&
        (prevCcLv < def.ccLevelReq ||
          prev.alloy < def.alloyCost ||
          (prev.plasma || 0) < def.plasmaCost)
      ) {
        return prev;
      }
      return {
        ...prev,
        alloy: freeBuild ? prev.alloy : prev.alloy - def.alloyCost,
        plasma: freeBuild ? prev.plasma || 0 : (prev.plasma || 0) - def.plasmaCost,
        base: {
          ...prev.base,
          expansionStage: def.stage,
        },
      };
    });
    return true;
  };

  // ==================== РЕЖИМ АДМИНА (DEV SANDBOX) ====================
  const handleAdminLogoTap = () => {
    const now = Date.now();
    if (now - adminLastTapMsRef.current > 2500) {
      adminTapCountRef.current = 0;
    }
    adminLastTapMsRef.current = now;
    adminTapCountRef.current += 1;
    if (adminTapCountRef.current >= 3 && !showAdminCodeInput) {
      setShowAdminCodeInput(true);
    }
    if (adminTapCountRef.current >= 7) {
      adminTapCountRef.current = 0;
      soundEngine.victory();
      setAdminConfig((prev) => {
        const nextEnabled = !prev.enabled;
        showLockedNotice(
          nextEnabled
            ? 'Режим Админа активирован (Облако на паузе)'
            : 'Режим Админа выключен'
        );
        return {
          ...prev,
          enabled: nextEnabled,
          cloudPaused: nextEnabled ? true : prev.cloudPaused,
        };
      });
    }
  };

  const handleAdminCodeSubmit = () => {
    if (adminCodeInput.trim() === ADMIN_SECRET_CODE) {
      soundEngine.victory();
      setAdminCodeInput('');
      setShowAdminCodeInput(false);
      setAdminConfig((prev) => ({
        ...prev,
        enabled: true,
        cloudPaused: true,
      }));
      setAdminPanelOpen(true);
      setShowSettings(false);
      showLockedNotice('Режим Админа открыт (Облако на паузе)');
    } else {
      showLockedNotice('Неверный код доступа');
    }
  };

  const handleAdminSetStructureLevel = (uid: string, level: number) => {
    setProgress((prev) => {
      const nextItems = prev.base.gridItems.map((item) => {
        if (item.uid !== uid) return item;
        const def = getGridStructureById(item.defId);
        const clamped = Math.max(1, Math.min(def.maxLevel, Math.round(level)));
        return {
          ...item,
          level: clamped,
          constructionEndTime: null,
          constructionDuration: undefined,
          constructionTargetLevel: undefined,
          constructionSpent: undefined,
        };
      });
      return {
        ...prev,
        base: {
          ...prev.base,
          gridItems: nextItems,
          buildings: syncBuildingsSummary(nextItems, prev.base.buildings),
        },
      };
    });
  };

  const handleAdminFinishStructure = (uid: string) => {
    setProgress((prev) => {
      const nextItems = prev.base.gridItems.map((item) => {
        if (item.uid !== uid) return item;
        const def = getGridStructureById(item.defId);
        const target = Math.max(
          1,
          Math.min(def.maxLevel, item.constructionTargetLevel ?? Math.max(1, item.level + 1))
        );
        return {
          ...item,
          level: target,
          constructionEndTime: null,
          constructionDuration: undefined,
          constructionTargetLevel: undefined,
          constructionSpent: undefined,
        };
      });
      return {
        ...prev,
        base: {
          ...prev.base,
          gridItems: nextItems,
          buildings: syncBuildingsSummary(nextItems, prev.base.buildings),
        },
      };
    });
  };

  const handleAdminToggleMastery = (buildingId: GridStructureId, tier: MasteryTier) => {
    setProgress((prev) => {
      const cur = prev.buildingMasteryBuffs?.[buildingId] || { lv10: false, lv15: false };
      return {
        ...prev,
        buildingMasteryBuffs: {
          ...(prev.buildingMasteryBuffs || {}),
          [buildingId]: {
            ...cur,
            [tier]: !cur[tier],
          },
        },
      };
    });
  };

  const handleApplyAdminBattleBuildToProfile = (build: AdminBattleBuildConfig) => {
    setProgress((prev) => applyAdminBattleBuildToProgress(prev, build));
    showLockedNotice('Билд применён к профилю');
  };

  const adminPanelHandlers: AdminPanelHandlers = {
    onUpdateConfig: (partial) => {
      setAdminConfig((prev) => {
        const next = { ...prev, ...partial };
        adminConfigRef.current = next;
        return next;
      });
    },
    onLaunchCampaignMission: (mission) => {
      setAdminPanelOpen(false);
      setActiveReflexLevel(null);
      setActiveBaseDefense(false);
      setBriefingMission(null);
      setShowDailyRiftBriefing(false);
      setFocusMissionId(mission.id);
      setActiveMission(mission);
    },
    onLaunchBaseSiegeLevel: (siegeLevel) => {
      const lv = Math.max(1, Math.min(999, Math.round(siegeLevel)));
      setProgress((prev) => ({
        ...prev,
        base: { ...prev.base, siegeLevel: lv },
      }));
      setAdminPanelOpen(false);
      setActiveReflexLevel(null);
      setActiveMission(null);
      setBriefingMission(null);
      setBaseDefenseRunKey((k) => k + 1);
      setActiveBaseDefense(true);
    },
    onLaunchReflexLevel: (level) => {
      const lv = Math.max(1, Math.min(100, Math.round(level)));
      setAdminPanelOpen(false);
      setActiveBaseDefense(false);
      setActiveMission(null);
      setBriefingMission(null);
      setLastReflexLevel(lv);
      setActiveReflexLevel(lv);
    },
    onLaunchEndlessWave: (startWave) => {
      const w = Math.max(1, Math.min(500, Math.round(startWave)));
      setAdminPanelOpen(false);
      setActiveReflexLevel(null);
      setActiveBaseDefense(false);
      setBriefingMission(null);
      setActiveMission(createEndlessMissionConfig(w));
    },
    onLaunchDeepRaidRoom: (depth, startRoom) => {
      const d = Math.max(1, Math.min(10, Math.round(depth)));
      const r = Math.max(1, Math.min(5, Math.round(startRoom)));
      const raidMission = createDeepRaidMissionConfig(d, [], Date.now());
      raidMission.adminStartWave = r;
      setAdminPanelOpen(false);
      setActiveReflexLevel(null);
      setActiveBaseDefense(false);
      setBriefingMission(null);
      setActiveMission(raidMission);
    },
    onLaunchCustomDailyRift: (primaryId, tacticalId) => {
      const dateKey = getLocalDateKey(new Date());
      const { mission } = buildDailyRiftMissionConfig(progressRef.current, dateKey, {
        primaryId,
        tacticalId,
      });
      setAdminPanelOpen(false);
      setActiveReflexLevel(null);
      setActiveBaseDefense(false);
      setBriefingMission(null);
      setShowDailyRiftBriefing(false);
      setActiveMission(mission);
    },
    onResetDailyRiftStatus: () => {
      setProgress((prev) => ({
        ...prev,
        dailyRift: {
          ...(prev.dailyRift || {
            lastCompletedDate: null,
            streak: 0,
            bestStreak: 0,
            totalCompleted: 0,
          }),
          lastCompletedDate: null,
        },
      }));
      showLockedNotice('Статус «Разлома дня» сброшен — можно проходить снова');
    },
    onFinishAllBuildsAndExpeditions: () => {
      const past = Date.now() - 1000;
      setProgress((prev) => {
        const nextItems = prev.base.gridItems.map((item) => {
          if (!item.constructionEndTime) return item;
          const def = getGridStructureById(item.defId);
          const target = Math.max(
            1,
            Math.min(def.maxLevel, item.constructionTargetLevel ?? Math.max(1, item.level + 1))
          );
          return {
            ...item,
            level: target,
            constructionEndTime: null,
            constructionDuration: undefined,
            constructionTargetLevel: undefined,
            constructionSpent: undefined,
          };
        });
        const nextExpeditions = (prev.base.expeditions || []).map((e) => ({
          ...e,
          endsAt: Math.min(e.endsAt, past),
        }));
        return {
          ...prev,
          base: {
            ...prev.base,
            gridItems: nextItems,
            buildings: syncBuildingsSummary(nextItems, prev.base.buildings),
            expeditions: nextExpeditions,
          },
        };
      });
      showLockedNotice('Все стройки и экспедиции мгновенно завершены');
    },
    onExpandBaseToMax: () => {
      setProgress((prev) => ({
        ...prev,
        base: { ...prev.base, expansionStage: 4 },
      }));
      showLockedNotice('Сетка базы расширена до 30×30');
    },
    onUpgradeAllBuiltToLevel: (level) => {
      setProgress((prev) => {
        const nextItems = prev.base.gridItems.map((item) => {
          const def = getGridStructureById(item.defId);
          const clamped = Math.max(1, Math.min(def.maxLevel, Math.round(level)));
          return {
            ...item,
            level: clamped,
            constructionEndTime: null,
            constructionDuration: undefined,
            constructionTargetLevel: undefined,
            constructionSpent: undefined,
          };
        });
        return {
          ...prev,
          base: {
            ...prev.base,
            gridItems: nextItems,
            buildings: syncBuildingsSummary(nextItems, prev.base.buildings),
          },
        };
      });
      showLockedNotice(`Все построенные здания установлены на Ур. ${level}`);
    },
    onActivateAllMasteryBuffs: () => {
      setProgress((prev) => {
        const nextBuffs: Record<string, { lv10?: boolean; lv15?: boolean }> = {
          ...(prev.buildingMasteryBuffs || {}),
        };
        for (const def of BUILDING_MASTERY_CATALOG) {
          nextBuffs[def.buildingId] = { lv10: true, lv15: true };
        }
        return {
          ...prev,
          buildingMasteryBuffs: nextBuffs,
        };
      });
      showLockedNotice('Все модули мастерства (Ур.10 и Ур.15) активированы');
    },
    onUnlockAllWeaponsAndSkins: () => {
      setProgress((prev) => {
        const allWeaponIds = WEAPONS.map((w) => w.id);
        const allSkinIds = HERO_SKINS.map((s) => s.id);
        const allDiamondSkinIds = DIAMOND_SKINS.map((s) => s.id);
        return {
          ...prev,
          unlockedWeapons: Array.from(new Set([...prev.unlockedWeapons, ...allWeaponIds])),
          unlockedSkins: Array.from(
            new Set([...prev.unlockedSkins, ...allSkinIds, ...allDiamondSkinIds])
          ),
        };
      });
      showLockedNotice('Всё оружие и все скины открыты');
    },
    onEquipWeaponAdmin: (weaponId) => {
      setProgress((prev) => ({
        ...prev,
        unlockedWeapons: prev.unlockedWeapons.includes(weaponId)
          ? prev.unlockedWeapons
          : [...prev.unlockedWeapons, weaponId],
        selectedWeapon: weaponId,
      }));
    },
    onSetDiamondWeaponLevel: (weaponId, level) => {
      setProgress((prev) => ({
        ...prev,
        unlockedWeapons: prev.unlockedWeapons.includes(weaponId)
          ? prev.unlockedWeapons
          : [...prev.unlockedWeapons, weaponId],
        diamondWeaponLevels: {
          ...(prev.diamondWeaponLevels || {}),
          [weaponId]: level,
        },
      }));
    },
    onUnlockAllSkillsAdmin: () => {
      setProgress((prev) => {
        const allIds = SKILLS_CATALOG.map((s) => s.id);
        const nextLevels: Record<SkillId, number> = { ...prev.skillLevels };
        for (const id of allIds) {
          nextLevels[id] = 5;
        }
        return {
          ...prev,
          unlockedSkills: allIds,
          skillLevels: nextLevels,
        };
      });
      showLockedNotice('Все навыки (Тир 0–VI) открыты на Ур. 5');
    },
    onSetSkillLevelAdmin: (skillId, level) => {
      const lv = Math.max(1, Math.min(5, Math.round(level)));
      setProgress((prev) => ({
        ...prev,
        unlockedSkills: prev.unlockedSkills.includes(skillId)
          ? prev.unlockedSkills
          : [...prev.unlockedSkills, skillId],
        skillLevels: {
          ...(prev.skillLevels || {}),
          [skillId]: lv,
        },
      }));
    },
    onEquipSkillSlotAdmin: (skillId, slotIndex) => {
      setProgress((prev) => {
        const fallbackSlots: SkillId[] = SKILLS_CATALOG.slice(0, 3).map((s) => s.id);
        const slots: SkillId[] = [...(prev.equippedSkills || fallbackSlots)];
        while (slots.length < 3) slots.push(fallbackSlots[slots.length] || SKILLS_CATALOG[0].id);
        const existingIdx = slots.indexOf(skillId);
        if (existingIdx >= 0 && existingIdx !== slotIndex) {
          slots[existingIdx] = slots[slotIndex];
        }
        slots[slotIndex] = skillId;
        return {
          ...prev,
          unlockedSkills: prev.unlockedSkills.includes(skillId)
            ? prev.unlockedSkills
            : [...prev.unlockedSkills, skillId],
          equippedSkills: slots.slice(0, 3),
        };
      });
    },
    onUnlockAllDefenseUlts: () => {
      setProgress((prev) => {
        let items = [...prev.base.gridItems];
        const idx = items.findIndex((i) => i.defId === 'consumables_workshop');
        if (idx >= 0) {
          items[idx] = { ...items[idx], level: 15, constructionEndTime: null };
        } else {
          const def = getGridStructureById('consumables_workshop');
          const spot = findFreeSpotAroundCenter(
            items,
            def.size,
            def.size,
            14,
            14,
            prev.base.expansionStage ?? 0
          );
          if (spot) {
            items.push({
              uid: `consumables_workshop_admin_${Date.now()}`,
              defId: 'consumables_workshop',
              x: spot.x,
              y: spot.y,
              width: def.size,
              height: def.size,
              level: 15,
              constructionEndTime: null,
            });
          }
        }
        return {
          ...prev,
          base: {
            ...prev.base,
            gridItems: items,
            buildings: {
              ...syncBuildingsSummary(items, prev.base.buildings),
              consumables_workshop: 15,
            },
            selectedBaseDefenseUlt:
              prev.base.selectedBaseDefenseUlt || BASE_DEFENSE_ULTS[BASE_DEFENSE_ULTS.length - 1].id,
          },
        };
      });
      showLockedNotice('Все 10 Ульт открыты (Лаборатория Ульт Ур. 15)');
    },
    onSelectDefenseUltAdmin: (ultId) => {
      setProgress((prev) => ({
        ...prev,
        base: { ...prev.base, selectedBaseDefenseUlt: ultId },
      }));
    },
    onSetUltLabLevelAdmin: (level) => {
      const lv = Math.max(1, Math.min(15, Math.round(level)));
      setProgress((prev) => {
        let items = [...prev.base.gridItems];
        const idx = items.findIndex((i) => i.defId === 'consumables_workshop');
        if (idx >= 0) {
          items[idx] = { ...items[idx], level: lv, constructionEndTime: null };
        } else {
          const def = getGridStructureById('consumables_workshop');
          const spot = findFreeSpotAroundCenter(
            items,
            def.size,
            def.size,
            14,
            14,
            prev.base.expansionStage ?? 0
          );
          if (spot) {
            items.push({
              uid: `consumables_workshop_admin_${Date.now()}`,
              defId: 'consumables_workshop',
              x: spot.x,
              y: spot.y,
              width: def.size,
              height: def.size,
              level: lv,
              constructionEndTime: null,
            });
          }
        }
        return {
          ...prev,
          base: {
            ...prev.base,
            gridItems: items,
            buildings: {
              ...syncBuildingsSummary(items, prev.base.buildings),
              consumables_workshop: lv,
            },
          },
        };
      });
    },
    onSetResource: (key, value) => {
      const safe = Math.max(0, Math.round(value));
      setProgress((prev) => ({ ...prev, [key]: safe }));
    },
    onAddResource: (key, delta) => {
      setProgress((prev) => ({
        ...prev,
        [key]: Math.max(0, Math.round((prev[key] || 0) + delta)),
      }));
    },
    onSetLoginStreak: (streak, resetClaimedToday) => {
      const clamped = Math.max(0, Math.min(365, Math.round(streak)));
      setProgress((prev) => ({
        ...prev,
        loginStreak: {
          currentStreak: clamped,
          maxStreak: Math.max(prev.loginStreak?.maxStreak || 0, clamped),
          lastClaimDate: resetClaimedToday ? null : prev.loginStreak?.lastClaimDate ?? null,
          claimedMilestones: prev.loginStreak?.claimedMilestones || [],
        },
      }));
    },
    onApplyMetaPreset: (preset: AdminMetaPresetId) => {
      const vals = getMetaPresetValues(preset);
      setProgress((prev) => ({
        ...prev,
        metaUpgrades: { ...vals.metaUpgrades },
        garrison: { ...vals.garrison },
        techProtocols: { ...vals.techProtocols },
      }));
      showLockedNotice(`Применён пресет прокачки: ${preset.toUpperCase()}`);
    },
    onSetMetaUpgrade: (key, level) => {
      const def = META_UPGRADES.find((m) => m.key === key);
      const maxLv = def?.maxLevel ?? 40;
      const clamped = Math.max(0, Math.min(maxLv, Math.round(level)));
      setProgress((prev) => ({
        ...prev,
        metaUpgrades: { ...prev.metaUpgrades, [key]: clamped },
      }));
    },
    onSetGarrisonLevel: (key, level) => {
      const clamped = Math.max(0, Math.min(GARRISON_MAX_LEVEL, Math.round(level)));
      setProgress((prev) => ({
        ...prev,
        garrison: {
          firepowerLevel: prev.garrison?.firepowerLevel || 0,
          armorLevel: prev.garrison?.armorLevel || 0,
          tacticalAiLevel: prev.garrison?.tacticalAiLevel || 0,
          nanoArmorLevel: prev.garrison?.nanoArmorLevel || 0,
          [key]: clamped,
        },
      }));
    },
    onSetTechProtocolLevel: (id, level) => {
      const def = getTechProtocolDef(id);
      const maxLv = def?.maxLevel ?? 20;
      const clamped = Math.max(0, Math.min(maxLv, Math.round(level)));
      setProgress((prev) => ({
        ...prev,
        techProtocols: {
          ...DEFAULT_TECH_PROTOCOLS,
          ...(prev.techProtocols || {}),
          [id]: clamped,
        },
      }));
    },
    onSaveBackup: () => {
      const rec = saveAdminBackup(progressRef.current, endlessProgressRef.current);
      if (rec) {
        setAdminBackupSavedAt(rec.savedAt);
        showLockedNotice('Бэкап реального сейва сохранён локально');
      }
    },
    onRestoreBackup: () => {
      const rec = loadAdminBackup();
      if (!rec) {
        showLockedNotice('Локальный бэкап не найден');
        return;
      }
      setProgress(rec.progress);
      setEndlessProgress(rec.endlessProgress);
      const restoredStory = resolveInitialStoryOnboarding(rec.progress);
      setStoryState(restoredStory);
      saveStoryOnboardingToLocal(restoredStory);
      setStoryUnlockBanner(null);
      showLockedNotice('Сейв восстановлен из локального бэкапа');
    },
    onRestartStoryOnboarding: () => {
      const rec = saveAdminBackup(progressRef.current, endlessProgressRef.current);
      if (rec) {
        setAdminBackupSavedAt(rec.savedAt);
      }
      const freshStory = createFreshStoryOnboardingState();
      saveStoryOnboardingToLocal(freshStory);
      const rawFresh = resetProgress();
      const freshGridItems = rawFresh.base.gridItems.filter((i) => i.defId !== 'alloy_factory');
      const freshProgress: PlayerProgress = {
        ...rawFresh,
        tutorialCompleted: false,
        storyOnboarding: freshStory,
        base: {
          ...rawFresh.base,
          gridItems: freshGridItems,
          buildings: syncBuildingsSummary(freshGridItems, {
            ...rawFresh.base.buildings,
            alloy_factory: 0,
          }),
        },
      };
      saveProgress(freshProgress);
      setProgress(freshProgress);
      setStoryState(freshStory);
      setStoryUnlockBanner(null);
      setBaseBuildModeOpen(false);
      setActiveMission(null);
      setActiveBaseDefense(false);
      setActiveReflexLevel(null);
      setBriefingMission(null);
      setShowDailyRiftBriefing(false);
      setShowLoginStreakModal(false);
      setActiveMenuGuide(null);
      setShowSplashScreen(false);
      setActiveTab('map');
      setMapSubMode('campaign');
      setFocusMissionId(MISSIONS[0].id);
      setAdminPanelOpen(false);
      setAdminConfig((prev) => ({
        ...prev,
        unlockAllContent: false,
      }));
      showLockedNotice('Сюжетное обучение запущено с нуля (бэкап сейва сохранён)');
    },
    onPreviewActReveal: (actId) => {
      setAdminPanelOpen(false);
      setActiveMission(null);
      setActiveBaseDefense(false);
      setActiveReflexLevel(null);
      setBriefingMission(null);
      setShowDailyRiftBriefing(false);
      setStoryUnlockBanner(null);
      setShowDeepRaidUnlockAnim(false);
      setShowSplashScreen(false);
      setActiveTab('map');
      setMapSubMode('campaign');
      setCascadeRevealAct(null);
      window.setTimeout(() => {
        setCascadeRevealAct(actId);
      }, 45);
    },
    onPreviewDeepRaidUnlock: () => {
      setAdminPanelOpen(false);
      setActiveMission(null);
      setActiveBaseDefense(false);
      setActiveReflexLevel(null);
      setBriefingMission(null);
      setShowDailyRiftBriefing(false);
      setStoryUnlockBanner(null);
      setCascadeRevealAct(null);
      setPreviewPostEventId(null);
      setShowSplashScreen(false);
      setActiveTab('map');
      setMapSubMode('campaign');
      setRaidPreviewMode(true);
      setRaidPreviewSpotlightActive(false);
      setShowDeepRaidUnlockAnim(true);
    },
    onPreviewSplashScreen: () => {
      setAdminPanelOpen(false);
      setActiveMission(null);
      setActiveBaseDefense(false);
      setActiveReflexLevel(null);
      setBriefingMission(null);
      setShowDailyRiftBriefing(false);
      setStoryUnlockBanner(null);
      setCascadeRevealAct(null);
      setPreviewPostEventId(null);
      setShowDeepRaidUnlockAnim(false);
      setShowSplashScreen(true);
    },
    onPreviewUnlockBanner: () => {
      setAdminPanelOpen(false);
      setActiveMission(null);
      setActiveBaseDefense(false);
      setActiveReflexLevel(null);
      setBriefingMission(null);
      setShowDailyRiftBriefing(false);
      setCascadeRevealAct(null);
      setPreviewPostEventId(null);
      setShowDeepRaidUnlockAnim(false);
      setShowSplashScreen(false);
      setStoryUnlockBanner({
        id: 'admin_preview_unlock_banner',
        tag: 'СИСТЕМА РАЗБЛОКИРОВАНА',
        title: 'Оружейная Кузница и Центр Синтеза',
        subtitle: 'Предпросмотр голографического баннера · Coreward',
        speaker: 'iskra',
        accent: 'teal',
        dialogue:
          'Командир, новые модули Бастиона выведены в боевой режим. Все системы работают штатно!',
        secondaryDialogue:
          'Перейдите на вкладку «База» или «Герой», чтобы оценить новые возможности.',
        resourceIcon: 'diamonds',
      });
    },
    onPreviewPostEvent: (evId) => {
      setAdminPanelOpen(false);
      setActiveMission(null);
      setActiveBaseDefense(false);
      setActiveReflexLevel(null);
      setBriefingMission(null);
      setShowDailyRiftBriefing(false);
      setStoryUnlockBanner(null);
      setCascadeRevealAct(null);
      setShowDeepRaidUnlockAnim(false);
      setRaidPreviewSpotlightActive(false);
      setShowSplashScreen(false);
      if (evId === 'post_2_4_daily_rift') {
        setActiveTab('map');
        setMapSubMode('campaign');
      } else if (evId === 'post_1_4_reflex') {
        setActiveTab('map');
      }
      setPreviewPostEventId(evId);
    },
    onDisableAdminMode: () => {
      setAdminPanelOpen(false);
      setAdminConfig((prev) => ({ ...prev, enabled: false }));
      showLockedNotice('Режим Админа выключен');
    },
  };

  const handleResetBaseLayout = () => {
    soundEngine.uiClick();
    setProgress((prev) => {
      const res = resetBaseGridWithRefund(prev.base.gridItems);
      return {
        ...prev,
        alloy: prev.alloy + res.refundAlloy,
        crystals: prev.crystals + res.refundCrystals,
        plasma: (prev.plasma || 0) + res.refundPlasma,
        nanites: (prev.nanites || 0) + res.refundNanites,
        techData: prev.techData + res.refundTechData,
        swarmCores: (prev.swarmCores || 0) + res.refundCores,
        base: {
          ...prev.base,
          gridItems: res.nextItems,
          buildings: syncBuildingsSummary(res.nextItems, prev.base.buildings),
        },
        stats: {
          ...prev.stats,
          alloyCollectedTotal: prev.stats.alloyCollectedTotal + res.refundAlloy,
        },
      };
    });
  };

  const handleClaimOnboarding = (taskId: string) => {
    const task = ONBOARDING_TASKS.find((t) => t.id === taskId);
    if (!task) return;
    setProgress((prev) => {
      const claimed = prev.base.onboardingClaimed || [];
      if (claimed.includes(taskId)) return prev;
      if (!task.isComplete(prev.base.gridItems)) return prev;
      soundEngine.upgradePick();
      return {
        ...prev,
        alloy: prev.alloy + task.alloyReward,
        base: {
          ...prev.base,
          onboardingClaimed: [...claimed, taskId],
        },
        stats: {
          ...prev.stats,
          alloyCollectedTotal: prev.stats.alloyCollectedTotal + task.alloyReward,
        },
      };
    });
  };

  const handleStartExpedition = (expeditionId: ExpeditionId) => {
    const def = getExpeditionById(expeditionId);
    const now = Date.now();
    setProgress((prev) => {
      const hangar = prev.base.gridItems.find((i) => i.defId === 'expedition_hangar');
      if (!hangar || hangar.level < def.hangarLevelReq) return prev;
      const slots = getExpeditionSlots(hangar.level);
      const current = prev.base.expeditions || [];
      if (current.length >= slots) return prev;

      if (def.maxConcurrent) {
        const sameRunning = current.filter((e) => e.expeditionId === expeditionId).length;
        if (sameRunning >= def.maxConcurrent) return prev;
      }

      const usedSlots = new Set<number>();
      current.forEach((e, idx) => {
        const s = typeof e.slotIndex === 'number' && e.slotIndex >= 0 && e.slotIndex < slots ? e.slotIndex : idx;
        usedSlots.add(s);
      });
      let freeSlot = 0;
      for (let s = 0; s < slots; s++) {
        if (!usedSlots.has(s)) {
          freeSlot = s;
          break;
        }
      }

      const techBonuses = getTechProtocolBonuses(prev.techProtocols);
      const masteryBonuses = computeBuildingMasteryBonuses(prev.buildingMasteryBuffs);
      const hangarSpeedMult = def.isDiamondExpedition ? 1.0 : hangar.specId === 'b' ? 0.75 : 1.0;
      const masteryExpTimeMult = def.isDiamondExpedition ? 1.0 : masteryBonuses.baseExpeditionTimeMult;
      const speedMult = hangarSpeedMult * techBonuses.expeditionTimeMult * masteryExpTimeMult;
      const durationMs = Math.max(15000, Math.round(def.durationSec * 1000 * speedMult));

      return {
        ...prev,
        base: {
          ...prev.base,
          expeditions: [
            ...current,
            {
              uid: `exp_${now}_${Math.floor(Math.random() * 10000)}`,
              expeditionId,
              slotIndex: freeSlot,
              startedAt: now,
              endsAt: now + durationMs,
            },
          ],
        },
        stats: {
          ...prev.stats,
          expeditionsLaunchedTotal: (prev.stats.expeditionsLaunchedTotal || 0) + 1,
        },
      };
    });
  };

  const formatExpeditionRewardToast = (
    prefix: string,
    r: {
      crystals: number;
      alloy: number;
      plasma: number;
      nanites: number;
      techData: number;
      swarmCores: number;
      diamonds: number;
    }
  ): string => {
    const parts: string[] = [];
    if (r.diamonds > 0) parts.push(`+${r.diamonds} Алмаз`);
    if (r.crystals > 0) parts.push(`+${r.crystals} Кристаллов`);
    if (r.alloy > 0) parts.push(`+${r.alloy} Сплава`);
    if (r.plasma > 0) parts.push(`+${r.plasma} Плазмы`);
    if (r.nanites > 0) parts.push(`+${r.nanites} Нанитов`);
    if (r.techData > 0) parts.push(`+${r.techData} Техноданных`);
    if (r.swarmCores > 0) parts.push(`+${r.swarmCores} Ядер Роя`);
    return `${prefix}: ${parts.join(' · ')}`;
  };

  const handleClaimExpedition = (uid: string) => {
    const now = Date.now();
    const act = (progress.base.expeditions || []).find((e) => e.uid === uid);
    if (!act || act.endsAt > now) return;
    const def = getExpeditionById(act.expeditionId);
    const hangar = progress.base.gridItems.find((i) => i.defId === 'expedition_hangar');
    const techBonuses = getTechProtocolBonuses(progress.techProtocols);
    const masteryBonuses = computeBuildingMasteryBonuses(progress.buildingMasteryBuffs);
    const hangarRewardMult = hangar?.specId === 'a' ? 1.3 : 1.0;
    const masteryRewardMult = def.isDiamondExpedition ? 1.0 : masteryBonuses.baseExpeditionRewardMult;
    const crystalMult = hangarRewardMult * techBonuses.expeditionYieldMult * masteryRewardMult;
    const resourceMult =
      hangarRewardMult *
      (def.isDiamondExpedition ? 1.0 : techBonuses.expeditionYieldMult * masteryRewardMult);

    const crystalsAdd = Math.round(def.rewards.crystals * crystalMult);
    const alloyAdd = Math.round(def.rewards.alloy * resourceMult);
    const techAdd = Math.round(def.rewards.techData * resourceMult);
    const plasmaAdd = Math.round(def.rewards.plasma * resourceMult);
    const nanitesAdd = Math.round(def.rewards.nanites * resourceMult);
    const coresAdd = def.rewards.swarmCores;
    const diamondsAdd = def.rewards.diamonds || 0;

    setProgress((prev) => {
      const prevAct = (prev.base.expeditions || []).find((e) => e.uid === uid);
      if (!prevAct || prevAct.endsAt > now) return prev;
      return {
        ...prev,
        crystals: prev.crystals + crystalsAdd,
        alloy: prev.alloy + alloyAdd,
        techData: prev.techData + techAdd,
        plasma: (prev.plasma || 0) + plasmaAdd,
        nanites: (prev.nanites || 0) + nanitesAdd,
        swarmCores: (prev.swarmCores || 0) + coresAdd,
        diamonds: (prev.diamonds || 0) + diamondsAdd,
        base: {
          ...prev.base,
          expeditions: (prev.base.expeditions || []).filter((e) => e.uid !== uid),
        },
        stats: {
          ...prev.stats,
          alloyCollectedTotal: prev.stats.alloyCollectedTotal + alloyAdd,
          techDataCollectedTotal: prev.stats.techDataCollectedTotal + techAdd,
          plasmaCollectedTotal: (prev.stats.plasmaCollectedTotal || 0) + plasmaAdd,
          nanitesCollectedTotal: (prev.stats.nanitesCollectedTotal || 0) + nanitesAdd,
        },
      };
    });
    showLockedNotice(
      formatExpeditionRewardToast('Добыча экспедиции', {
        crystals: crystalsAdd,
        alloy: alloyAdd,
        plasma: plasmaAdd,
        nanites: nanitesAdd,
        techData: techAdd,
        swarmCores: coresAdd,
        diamonds: diamondsAdd,
      })
    );
    triggerImportantCloudSync();
  };

  const handleClaimAllExpeditions = () => {
    const now = Date.now();
    const all = progress.base.expeditions || [];
    const ready = all.filter((e) => e.endsAt <= now);
    if (ready.length === 0) return;

    const hangar = progress.base.gridItems.find((i) => i.defId === 'expedition_hangar');
    const hangarRewardMult = hangar?.specId === 'a' ? 1.3 : 1.0;
    const techBonuses = getTechProtocolBonuses(progress.techProtocols);
    const masteryBonuses = computeBuildingMasteryBonuses(progress.buildingMasteryBuffs);

    let crystalsAdd = 0;
    let alloyAdd = 0;
    let techAdd = 0;
    let plasmaAdd = 0;
    let nanitesAdd = 0;
    let coresAdd = 0;
    let diamondsAdd = 0;

    for (const act of ready) {
      const def = getExpeditionById(act.expeditionId);
      const masteryRewardMult = def.isDiamondExpedition ? 1.0 : masteryBonuses.baseExpeditionRewardMult;
      const crystalMult = hangarRewardMult * techBonuses.expeditionYieldMult * masteryRewardMult;
      const mult =
        hangarRewardMult *
        (def.isDiamondExpedition ? 1.0 : techBonuses.expeditionYieldMult * masteryRewardMult);
      crystalsAdd += Math.round(def.rewards.crystals * crystalMult);
      alloyAdd += Math.round(def.rewards.alloy * mult);
      techAdd += Math.round(def.rewards.techData * mult);
      plasmaAdd += Math.round(def.rewards.plasma * mult);
      nanitesAdd += Math.round(def.rewards.nanites * mult);
      coresAdd += def.rewards.swarmCores;
      diamondsAdd += def.rewards.diamonds || 0;
    }

    const readyUids = new Set(ready.map((e) => e.uid));
    setProgress((prev) => {
      const prevAll = prev.base.expeditions || [];
      if (!prevAll.some((e) => readyUids.has(e.uid))) return prev;
      return {
        ...prev,
        crystals: prev.crystals + crystalsAdd,
        alloy: prev.alloy + alloyAdd,
        techData: prev.techData + techAdd,
        plasma: (prev.plasma || 0) + plasmaAdd,
        nanites: (prev.nanites || 0) + nanitesAdd,
        swarmCores: (prev.swarmCores || 0) + coresAdd,
        diamonds: (prev.diamonds || 0) + diamondsAdd,
        base: {
          ...prev.base,
          expeditions: prevAll.filter((e) => !readyUids.has(e.uid)),
        },
        stats: {
          ...prev.stats,
          alloyCollectedTotal: prev.stats.alloyCollectedTotal + alloyAdd,
          techDataCollectedTotal: prev.stats.techDataCollectedTotal + techAdd,
          plasmaCollectedTotal: (prev.stats.plasmaCollectedTotal || 0) + plasmaAdd,
          nanitesCollectedTotal: (prev.stats.nanitesCollectedTotal || 0) + nanitesAdd,
        },
      };
    });
    showLockedNotice(
      formatExpeditionRewardToast(`Собрано (${ready.length})`, {
        crystals: crystalsAdd,
        alloy: alloyAdd,
        plasma: plasmaAdd,
        nanites: nanitesAdd,
        techData: techAdd,
        swarmCores: coresAdd,
        diamonds: diamondsAdd,
      })
    );
    triggerImportantCloudSync();
  };

  const handleCraftConsumable = (consumableId: ConsumableId) => {
    const def = getConsumableById(consumableId);
    setProgress((prev) => {
      const workshop = prev.base.gridItems.find((i) => i.defId === 'consumables_workshop');
      if (!workshop || workshop.level < def.workshopLevelReq) return prev;
      const stock = prev.base.consumables[consumableId] || 0;
      if (stock >= def.maxStack) return prev;

      const masteryBonuses = computeBuildingMasteryBonuses(prev.buildingMasteryBuffs);
      const discount =
        (workshop.specId === 'a' ? 0.75 : 1.0) * (1 - masteryBonuses.baseConsumableCraftDiscount);
      const naniteCost = Math.max(1, Math.round(def.naniteCost * discount));
      const plasmaCost = Math.max(1, Math.round(def.plasmaCost * discount));
      if ((prev.nanites || 0) < naniteCost || (prev.plasma || 0) < plasmaCost) return prev;

      return {
        ...prev,
        nanites: (prev.nanites || 0) - naniteCost,
        plasma: (prev.plasma || 0) - plasmaCost,
        base: {
          ...prev.base,
          consumables: {
            ...prev.base.consumables,
            [consumableId]: stock + 1,
          },
        },
        stats: {
          ...prev.stats,
          consumablesCraftedTotal: (prev.stats.consumablesCraftedTotal || 0) + 1,
        },
      };
    });
  };

  const handleSelectBaseDefenseUlt = (ultId: import('./types/game').BaseDefenseUltId) => {
    setProgress((prev) => ({
      ...prev,
      base: {
        ...prev.base,
        selectedBaseDefenseUlt: ultId,
      },
    }));
    triggerImportantCloudSync();
  };

  const handleUpgradeAllWallsOfLevel = (wallLevel: number) => {
    setProgress((prev) => {
      const ccItem = prev.base.gridItems.find((i) => i.defId === 'command_center');
      const ccLv = ccItem?.level || 1;
      const wallDef = getGridStructureById('energy_wall');
      if (wallLevel >= wallDef.maxLevel || wallLevel >= ccLv) return prev;

      const targets = prev.base.gridItems.filter(
        (i) => i.defId === 'energy_wall' && i.level === wallLevel
      );
      if (targets.length === 0) return prev;

      const freeBuild = adminConfigRef.current.enabled && adminConfigRef.current.freeBuild;
      const single = getGridUpgradeCost(wallDef, wallLevel);
      const totalAlloy = freeBuild ? 0 : single.alloy * targets.length;
      const totalCrystals = freeBuild ? 0 : single.crystals * targets.length;
      const totalPlasma = freeBuild ? 0 : single.plasma * targets.length;
      if (
        !freeBuild &&
        (prev.alloy < totalAlloy ||
          prev.crystals < totalCrystals ||
          (prev.plasma || 0) < totalPlasma)
      ) {
        return prev;
      }

      const nextItems = prev.base.gridItems.map((i) =>
        i.defId === 'energy_wall' && i.level === wallLevel
          ? { ...i, level: i.level + 1, constructionEndTime: null }
          : i
      );
      return {
        ...prev,
        alloy: prev.alloy - totalAlloy,
        crystals: prev.crystals - totalCrystals,
        plasma: (prev.plasma || 0) - totalPlasma,
        base: {
          ...prev.base,
          gridItems: nextItems,
          buildings: syncBuildingsSummary(nextItems, prev.base.buildings),
        },
      };
    });
  };

  const handlePlasmaBoostStructure = (uid: string) => {
    const now = Date.now();
    setProgress((prev) => {
      const target = prev.base.gridItems.find((i) => i.uid === uid);
      if (!target || !isItemUnderConstruction(target, now)) return prev;
      const used = target.plasmaBoostsUsed || 0;
      if (used >= PLASMA_DRONE_BOOST_MAX_USES) return prev;
      if ((prev.plasma || 0) < PLASMA_DRONE_BOOST_COST) return prev;

      const def = getGridStructureById(target.defId);
      const newEnd = (target.constructionEndTime || now) - PLASMA_DRONE_BOOST_REDUCE_SEC * 1000;
      const finishedNow = newEnd <= now;
      const targetLv = Math.max(
        1,
        Math.min(def.maxLevel, target.constructionTargetLevel ?? target.level + 1)
      );

      const nextItems = prev.base.gridItems.map((i) => {
        if (i.uid !== uid) return i;
        if (finishedNow) {
          const snap = snapshotCollectorOnLevelUp(i, prev.base, now, prev.buildingMasteryBuffs);
          const {
            constructionEndTime: _end,
            constructionDuration: _dur,
            constructionTargetLevel: _tgt,
            constructionSpent: _spent,
            plasmaBoostsUsed: _used,
            ...clean
          } = i;
          return { ...clean, level: targetLv, constructionEndTime: null, ...(snap || {}) };
        }
        return {
          ...i,
          constructionEndTime: newEnd,
          plasmaBoostsUsed: used + 1,
        };
      });

      return {
        ...prev,
        plasma: (prev.plasma || 0) - PLASMA_DRONE_BOOST_COST,
        base: {
          ...prev.base,
          gridItems: nextItems,
          buildings: syncBuildingsSummary(nextItems, prev.base.buildings),
        },
      };
    });
  };

  const handleConvertSurplus = (recipeId: SurplusRecipeId, times: 1 | 5) => {
    const rec = SURPLUS_RECIPES.find((r) => r.id === recipeId);
    if (!rec) return;
    const costAlloy = rec.costAlloy * times;
    const costPlasma = rec.costPlasma * times;
    const costTechData = rec.costTechData * times;
    const costNanites = rec.costNanites * times;
    const gain = rec.rewardAmount * times;

    setProgress((prev) => {
      if (
        prev.alloy < costAlloy ||
        (prev.plasma || 0) < costPlasma ||
        prev.techData < costTechData ||
        (prev.nanites || 0) < costNanites
      ) {
        return prev;
      }
      return {
        ...prev,
        alloy: prev.alloy - costAlloy,
        plasma:
          (prev.plasma || 0) - costPlasma + (rec.rewardKind === 'plasma' ? gain : 0),
        nanites:
          (prev.nanites || 0) - costNanites + (rec.rewardKind === 'nanites' ? gain : 0),
        techData: prev.techData - costTechData,
        crystals: prev.crystals + (rec.rewardKind === 'crystals' ? gain : 0),
        swarmCores: (prev.swarmCores || 0) + (rec.rewardKind === 'swarmCores' ? gain : 0),
        stats: {
          ...prev.stats,
          plasmaCollectedTotal:
            (prev.stats.plasmaCollectedTotal || 0) + (rec.rewardKind === 'plasma' ? gain : 0),
          nanitesCollectedTotal:
            (prev.stats.nanitesCollectedTotal || 0) + (rec.rewardKind === 'nanites' ? gain : 0),
        },
      };
    });
  };

  const handleUpgradeTechProtocol = (protocolId: TechProtocolId) => {
    const def = getTechProtocolDef(protocolId);
    setProgress((prev) => {
      const currentProtocols = { ...DEFAULT_TECH_PROTOCOLS, ...(prev.techProtocols || {}) };
      const curLv = currentProtocols[protocolId] || 0;
      if (curLv >= def.maxLevel) return prev;
      const cost = getTechProtocolUpgradeCost(protocolId, curLv);
      if (def.currency === 'nanites') {
        if ((prev.nanites || 0) < cost) return prev;
        return {
          ...prev,
          nanites: (prev.nanites || 0) - cost,
          techProtocols: {
            ...currentProtocols,
            [protocolId]: curLv + 1,
          },
        };
      }
      if (prev.techData < cost) return prev;
      return {
        ...prev,
        techData: prev.techData - cost,
        techProtocols: {
          ...currentProtocols,
          [protocolId]: curLv + 1,
        },
      };
    });
  };

  const handleUpgradeGarrison = (branch: GarrisonBranch) => {
    setProgress((prev) => {
      const curGarrison = {
        firepowerLevel: prev.garrison?.firepowerLevel || 0,
        armorLevel: prev.garrison?.armorLevel || 0,
        tacticalAiLevel: prev.garrison?.tacticalAiLevel || 0,
        nanoArmorLevel: prev.garrison?.nanoArmorLevel || 0,
      };
      const curLv =
        branch === 'firepower'
          ? curGarrison.firepowerLevel
          : branch === 'armor'
            ? curGarrison.armorLevel
            : branch === 'tactical_ai'
              ? curGarrison.tacticalAiLevel
              : curGarrison.nanoArmorLevel;
      if (curLv >= GARRISON_MAX_LEVEL) return prev;
      const cost = getGarrisonUpgradeCost(curLv, branch);
      if (
        prev.alloy < cost.alloy ||
        (prev.plasma || 0) < cost.plasma ||
        prev.techData < cost.techData ||
        (prev.nanites || 0) < cost.nanites
      ) {
        return prev;
      }
      return {
        ...prev,
        alloy: prev.alloy - cost.alloy,
        plasma: (prev.plasma || 0) - cost.plasma,
        techData: prev.techData - cost.techData,
        nanites: (prev.nanites || 0) - cost.nanites,
        garrison: {
          firepowerLevel:
            branch === 'firepower' ? curGarrison.firepowerLevel + 1 : curGarrison.firepowerLevel,
          armorLevel: branch === 'armor' ? curGarrison.armorLevel + 1 : curGarrison.armorLevel,
          tacticalAiLevel:
            branch === 'tactical_ai'
              ? curGarrison.tacticalAiLevel + 1
              : curGarrison.tacticalAiLevel,
          nanoArmorLevel:
            branch === 'nano_armor'
              ? curGarrison.nanoArmorLevel + 1
              : curGarrison.nanoArmorLevel,
        },
      };
    });
  };

  const handleApplyBaseLayoutPreset = (
    positions: Array<{ uid: string; defId: GridStructureId; x: number; y: number }>
  ): boolean => {
    let applied = false;
    setProgress((prev) => {
      const items = prev.base.gridItems || [];
      if (items.length === 0 || positions.length === 0) return prev;
      const stage = prev.base.expansionStage ?? 0;
      const bounds = getUnlockedBounds(stage);
      const posByUid = new Map(positions.map((p) => [p.uid, p]));
      const occupied = new Set<string>();
      const nextItems = items.map((item) => {
        const target = posByUid.get(item.uid);
        if (!target || target.defId !== item.defId) return item;
        const def = getGridStructureById(item.defId);
        if (
          target.x < bounds.min ||
          target.y < bounds.min ||
          target.x + def.size - 1 > bounds.max ||
          target.y + def.size - 1 > bounds.max
        ) {
          return item;
        }
        return { ...item, x: target.x, y: target.y };
      });
      // Validate zero overlaps across all items before committing
      for (const item of nextItems) {
        const def = getGridStructureById(item.defId);
        for (let dx = 0; dx < def.size; dx++) {
          for (let dy = 0; dy < def.size; dy++) {
            const key = `${item.x + dx},${item.y + dy}`;
            if (occupied.has(key)) return prev;
            occupied.add(key);
          }
        }
      }
      applied = true;
      return {
        ...prev,
        base: {
          ...prev.base,
          gridItems: nextItems,
        },
      };
    });
    return applied;
  };

  const handleStartBaseSiege = (siegeLevelOverride?: number) => {
    if (!unlocks.citadelDefenseUnlocked) {
      showLockedNotice(UNLOCK_MESSAGES.citadelDefense);
      return;
    }
    soundEngine.uiClick();
    handleMarkTutorialFlag('citadelDefenseSeen');
    if (storyStateRef.current.step === 'base_siege_alarm') {
      updateStoryState((prev) => ({
        ...prev,
        step: 'base_siege_combat',
      }));
    }
    setActiveSiegeLevelOverride(
      typeof siegeLevelOverride === 'number' && siegeLevelOverride >= 1
        ? Math.min(siegeLevelOverride, Math.max(1, progress.base.siegeLevel))
        : null
    );
    setBaseDefenseRunKey((k) => k + 1);
    setActiveBaseDefense(true);
  };

  const handleBaseDefenseComplete = (outcome: BaseDefenseOutcome) => {
    setProgress((prev) => {
      const nextConsumables = { ...prev.base.consumables };
      for (const [k, used] of Object.entries(outcome.consumedItems || {}) as Array<
        [ConsumableId, number | undefined]
      >) {
        if (typeof used === 'number' && used > 0) {
          nextConsumables[k] = Math.max(0, (nextConsumables[k] || 0) - used);
        }
      }

      return {
        ...prev,
        alloy: prev.alloy + outcome.alloyEarned,
        techData: prev.techData + outcome.techDataEarned,
        nanites: (prev.nanites || 0) + outcome.nanitesEarned,
        crystals: prev.crystals + outcome.crystalsEarned,
        swarmCores: (prev.swarmCores || 0) + outcome.swarmCoresEarned,
        base: {
          ...prev.base,
          siegeLevel:
            outcome.victory && outcome.siegeLevel >= prev.base.siegeLevel
              ? prev.base.siegeLevel + 1
              : prev.base.siegeLevel,
          consumables: nextConsumables,
        },
        stats: {
          ...prev.stats,
          totalEnemiesDefeated: prev.stats.totalEnemiesDefeated + outcome.enemiesDefeated,
          totalBossesDefeated: prev.stats.totalBossesDefeated + (outcome.bossDefeated ? 1 : 0),
          siegesWon: (prev.stats.siegesWon || 0) + (outcome.victory ? 1 : 0),
          flawlessSieges:
            (prev.stats.flawlessSieges || 0) +
            (outcome.victory && (outcome.wallsIntact || outcome.ccHpPercent >= 100) ? 1 : 0),
          highestSiegeLevel: outcome.victory
            ? Math.max(prev.stats.highestSiegeLevel || 0, outcome.siegeLevel)
            : prev.stats.highestSiegeLevel || 0,
          alloyCollectedTotal: prev.stats.alloyCollectedTotal + outcome.alloyEarned,
          techDataCollectedTotal: prev.stats.techDataCollectedTotal + outcome.techDataEarned,
          nanitesCollectedTotal: (prev.stats.nanitesCollectedTotal || 0) + outcome.nanitesEarned,
          siegeBossesDefeated:
            (prev.stats.siegeBossesDefeated || 0) + (outcome.bossDefeated ? 1 : 0),
          siegeSynergiesActivated:
            (prev.stats.siegeSynergiesActivated || 0) +
            (outcome.victory &&
            (prev.base.gridItems || []).filter(
              (i) =>
                i.defId === 'hero_post_titan' ||
                i.defId === 'hero_post_valkyrie' ||
                i.defId === 'hero_post_nova'
            ).length >= 2
              ? 1
              : 0),
        },
      };
    });
    if (
      storyStateRef.current.step === 'base_siege_combat' ||
      storyStateRef.current.step === 'base_siege_alarm'
    ) {
      if (outcome.victory) {
        updateStoryState((prev) => ({
          ...prev,
          step: 'return_map_level_3',
          lastRevealedMissionIndex: Math.max(prev.lastRevealedMissionIndex, 2),
        }));
      } else {
        updateStoryState((prev) => ({
          ...prev,
          step: 'base_siege_alarm',
        }));
      }
    }
    triggerImportantCloudSync();
  };

  const handleMissionComplete = (mission: MissionConfig, outcome: MissionOutcome) => {
    try {
      if (mission.isEndless || outcome.isEndless) {
        setEndlessProgress((prev) => recordEndlessRun(prev, outcome).next);

        setProgress((prev) => {
          const discovered = Array.from(
            new Set([...prev.discoveredEnemies, ...outcome.newlyDiscoveredEnemies])
          );
          const next: PlayerProgress = {
            ...prev,
            crystals: prev.crystals + outcome.crystalsEarned,
            alloy: prev.alloy + (outcome.alloyEarned || 0),
            techData: prev.techData + (outcome.techDataEarned || 0),
            plasma: (prev.plasma || 0) + (outcome.plasmaEarned || 0),
            swarmCores: (prev.swarmCores || 0) + (outcome.swarmCoresEarned || 0),
            discoveredEnemies: discovered,
            stats: accumulateOutcomeStats(prev.stats, mission, outcome),
            dailyQuests: applyOutcomeToDailyQuests(prev.dailyQuests, outcome),
          };
          return {
            ...next,
            unlockedSkins: evaluateUnlockedSkins(next),
          };
        });
        return;
      }

      if (mission.isDeepRaid || outcome.isDeepRaid) {
        setProgress((prev) => {
          const discovered = Array.from(
            new Set([...prev.discoveredEnemies, ...outcome.newlyDiscoveredEnemies])
          );
          const depth = outcome.deepRaidDepth ?? mission.deepRaidDepth ?? 1;
          const score = outcome.victory ? (outcome.deepRaidScore ?? 0) : 0;
          const record: DeepRaidRecord = {
            id: `raid_${Date.now()}`,
            dateIso: new Date().toISOString(),
            depth,
            mutatorCount: outcome.deepRaidMutatorCount ?? (mission.deepRaidMutators?.length || 0),
            score,
            wavesCleared: outcome.wavesCleared ?? (outcome.victory ? 5 : 0),
            victory: outcome.victory,
            sectorName: outcome.deepRaidSectorName || mission.deepRaidSectorName || 'Аномалия',
          };
          const prevRaid = prev.deepRaid;
          const nextRaid = {
            ...prevRaid,
            bestDepth: outcome.victory ? Math.max(prevRaid.bestDepth, depth) : prevRaid.bestDepth,
            bestScore: Math.max(prevRaid.bestScore, score),
            totalRating: prevRaid.totalRating + score,
            totalRuns: prevRaid.totalRuns + 1,
            victories: prevRaid.victories + (outcome.victory ? 1 : 0),
            recentRuns: [record, ...(prevRaid.recentRuns || [])].slice(0, 12),
          };
          const next: PlayerProgress = {
            ...prev,
            crystals: prev.crystals + outcome.crystalsEarned,
            alloy: prev.alloy + (outcome.alloyEarned || 0),
            techData: prev.techData + (outcome.techDataEarned || 0),
            plasma: (prev.plasma || 0) + (outcome.plasmaEarned || 0),
            swarmCores: (prev.swarmCores || 0) + (outcome.swarmCoresEarned || 0),
            discoveredEnemies: discovered,
            deepRaid: nextRaid,
            stats: accumulateOutcomeStats(prev.stats, mission, outcome),
            dailyQuests: applyOutcomeToDailyQuests(prev.dailyQuests, outcome),
          };
          return {
            ...next,
            unlockedSkins: evaluateUnlockedSkins(next),
          };
        });
        return;
      }

      if (mission.isDailyRift || outcome.isDailyRift) {
        const dateKey =
          outcome.dailyRiftDateKey || mission.dailyRift?.dateKey || getLocalDateKey();
        setProgress((prev) => {
          const discovered = Array.from(
            new Set([...prev.discoveredEnemies, ...outcome.newlyDiscoveredEnemies])
          );
          const streakInfo = resolveDailyRiftStreakStatus(prev.dailyRift, dateKey);
          const canGrantDailyReward = outcome.victory && !streakInfo.completedToday;

          const nextDailyRift = canGrantDailyReward
            ? {
                lastCompletedDate: dateKey,
                streak: streakInfo.streakOnWinToday,
                totalCompleted: streakInfo.totalCompleted + 1,
              }
            : prev.dailyRift || {
                lastCompletedDate: null,
                streak: 0,
                totalCompleted: 0,
              };

          const next: PlayerProgress = {
            ...prev,
            diamonds: canGrantDailyReward
              ? (prev.diamonds || 0) + (outcome.diamondsEarned || 0)
              : prev.diamonds || 0,
            crystals: canGrantDailyReward
              ? prev.crystals + (outcome.crystalsEarned || 0)
              : prev.crystals,
            swarmCores: canGrantDailyReward
              ? (prev.swarmCores || 0) + (outcome.swarmCoresEarned || 0)
              : prev.swarmCores || 0,
            dailyRift: nextDailyRift,
            discoveredEnemies: discovered,
            stats: accumulateOutcomeStats(prev.stats, mission, outcome),
            dailyQuests: applyOutcomeToDailyQuests(prev.dailyQuests, outcome),
          };
          return {
            ...next,
            unlockedSkins: evaluateUnlockedSkins(next),
          };
        });
        if (outcome.victory) {
          try {
            triggerImportantCloudSync();
          } catch (syncErr) {
            console.error('[App] Daily Rift cloud sync error:', syncErr);
          }
        }
        return;
      }

      if (mission.isBaseSiege || outcome.isBaseSiege) {
        setProgress((prev) => {
          const discovered = Array.from(
            new Set([...prev.discoveredEnemies, ...outcome.newlyDiscoveredEnemies])
          );
          const next: PlayerProgress = {
            ...prev,
            crystals: prev.crystals + outcome.crystalsEarned,
            alloy: prev.alloy + (outcome.alloyEarned || 0),
            techData: prev.techData + (outcome.techDataEarned || 0),
            plasma: (prev.plasma || 0) + (outcome.plasmaEarned || 0),
            swarmCores: (prev.swarmCores || 0) + (outcome.swarmCoresEarned || 0),
            discoveredEnemies: discovered,
            base: {
              ...prev.base,
              siegeLevel: outcome.victory ? prev.base.siegeLevel + 1 : prev.base.siegeLevel,
            },
            stats: accumulateOutcomeStats(prev.stats, mission, outcome),
            dailyQuests: applyOutcomeToDailyQuests(prev.dailyQuests, outcome),
          };
          return {
            ...next,
            unlockedSkins: evaluateUnlockedSkins(next),
          };
        });
        return;
      }

      const nextIdx = outcome.victory
        ? Math.min(MISSIONS.length - 1, mission.index + 1)
        : mission.index;
      setFocusMissionId(MISSIONS[nextIdx]?.id ?? mission.id);
      mapScrollTopRef.current = null;

      setProgress((prev) => {
        const prevStars = prev.missionStars[mission.id] || 0;
        const nextStars = outcome.victory ? Math.max(prevStars, outcome.stars) : prevStars;
        const nextUnlocked = outcome.victory
          ? Math.min(MISSIONS.length - 1, Math.max(prev.unlockedMissionIndex, mission.index + 1))
          : prev.unlockedMissionIndex;

        const discovered = Array.from(
          new Set([...prev.discoveredEnemies, ...outcome.newlyDiscoveredEnemies])
        );

        const clearedSectors =
          outcome.victory && mission.objectiveType === 'defeat_boss'
            ? Array.from(new Set([...prev.clearedSectors, mission.sectorId]))
            : prev.clearedSectors;

        const bossWeapon = outcome.victory ? getWeaponForMission(mission) : undefined;
        const unlockedWeapons =
          bossWeapon && !prev.unlockedWeapons.includes(bossWeapon.id)
            ? [...prev.unlockedWeapons, bossWeapon.id]
            : prev.unlockedWeapons;

        const bossKey =
          outcome.victory && mission.objectiveType === 'defeat_boss'
            ? getBossDiamondKey(mission.sectorId)
            : null;
        const prevClaimedBossDiamonds = prev.claimedBossDiamondIds || [];
        const shouldAwardBossDiamonds =
          Boolean(bossKey) && !prevClaimedBossDiamonds.includes(bossKey!);
        const awardedBossDiamonds = shouldAwardBossDiamonds
          ? getBossDiamondReward(mission.sectorId)
          : 0;
        const nextClaimedBossDiamonds = shouldAwardBossDiamonds
          ? [...prevClaimedBossDiamonds, bossKey!]
          : prevClaimedBossDiamonds;

        const next: PlayerProgress = {
          ...prev,
          unlockedMissionIndex: nextUnlocked,
          missionStars:
            nextStars > 0
              ? { ...prev.missionStars, [mission.id]: nextStars }
              : prev.missionStars,
          crystals: prev.crystals + outcome.crystalsEarned,
          alloy: prev.alloy + (outcome.alloyEarned || 0),
          techData: prev.techData + (outcome.techDataEarned || 0),
          plasma: (prev.plasma || 0) + (outcome.plasmaEarned || 0),
          swarmCores: (prev.swarmCores || 0) + (outcome.swarmCoresEarned || 0),
          diamonds: (prev.diamonds || 0) + awardedBossDiamonds,
          claimedBossDiamondIds: nextClaimedBossDiamonds,
          discoveredEnemies: discovered,
          clearedSectors,
          unlockedWeapons,
          campaignCompleted: prev.campaignCompleted || outcome.isFinalCampaignVictory,
          stats: {
            ...accumulateOutcomeStats(prev.stats, mission, outcome),
            supportHeroCalls:
              (prev.stats.supportHeroCalls || 0) + (prev.selectedSupportHero ? 1 : 0),
          },
          dailyQuests: applyOutcomeToDailyQuests(prev.dailyQuests, outcome),
        };
        return {
          ...next,
          unlockedSkins: evaluateUnlockedSkins(next),
        };
      });
      if (outcome.victory) {
        const curStep = storyStateRef.current.step;
        if (mission.id === '1-1' && curStep === 'combat_1_1') {
          setProgress((prev) => ({
            ...prev,
            crystals: Math.max(prev.crystals, 40),
          }));
          updateStoryState((prev) => ({
            ...prev,
            step: 'after_1_1_hero_unlock',
            unlockedTabs: prev.unlockedTabs.includes('hero')
              ? prev.unlockedTabs
              : [...prev.unlockedTabs, 'hero'],
            lastRevealedMissionIndex: Math.max(prev.lastRevealedMissionIndex, 1),
          }));
          setStoryUnlockBanner({
            id: 'story_unlock_hero',
            tag: 'СИСТЕМА РАЗБЛОКИРОВАНА',
            title: 'Отсек «Герой» открыт',
            subtitle: 'Модули усиления Бастиона и орудий',
            speaker: 'iskra',
            accent: 'teal',
            dialogue:
              'Первая волна разбита! Собраны Кристаллы — открой вкладку «Герой» и усиль модуль «Урон» перед следующим боем.',
            resourceIcon: 'crystals',
          });
        } else if (
          mission.id === '1-2' &&
          (curStep === 'return_map_level_2' || curStep === 'combat_1_2_blitz')
        ) {
          setProgress((prev) => ({
            ...prev,
            alloy: Math.max(prev.alloy, 120),
          }));
          updateStoryState((prev) => ({
            ...prev,
            step: 'after_1_2_base_unlock',
            unlockedTabs: prev.unlockedTabs.includes('base')
              ? prev.unlockedTabs
              : [...prev.unlockedTabs, 'base'],
            unlockedCurrencies: prev.unlockedCurrencies.includes('alloy')
              ? prev.unlockedCurrencies
              : [...prev.unlockedCurrencies, 'alloy'],
            lastRevealedMissionIndex: Math.max(prev.lastRevealedMissionIndex, 2),
          }));
          setStoryUnlockBanner({
            id: 'story_unlock_base',
            tag: 'СИСТЕМА РАЗБЛОКИРОВАНА',
            title: 'Аванпост «База» и Сплав',
            subtitle: 'Добыча ресурсов и фортификации',
            speaker: 'iskra',
            accent: 'amber',
            dialogue:
              'Блиц-прорыв выдержан! Мы получили стартовый запас Сплава. Переходи на «Базу», чтобы построить Завод Сплавов и первую турель.',
            resourceIcon: 'alloy',
          });
        } else if (mission.id === '1-3' && curStep === 'return_map_level_3') {
          updateStoryState((prev) => ({
            ...prev,
            step: 'after_1_3_quests_unlock',
            unlockedTabs: prev.unlockedTabs.includes('quests')
              ? prev.unlockedTabs
              : [...prev.unlockedTabs, 'quests'],
            unlockedCurrencies: prev.unlockedCurrencies.includes('streak')
              ? prev.unlockedCurrencies
              : [...prev.unlockedCurrencies, 'streak'],
            lastRevealedMissionIndex: Math.max(prev.lastRevealedMissionIndex, 3),
          }));
          setStoryUnlockBanner({
            id: 'story_unlock_quests',
            tag: 'СИСТЕМА РАЗБЛОКИРОВАНА',
            title: 'Журнал «Задания» и Серия входов',
            subtitle: 'Боевые контракты, достижения и ежедневные награды',
            speaker: 'iskra',
            accent: 'teal',
            dialogue:
              'Мини-босс ликвидирован! Открыт журнал «Задания» — забери награды перед выходом на Командира Сектора 1.',
            resourceIcon: 'crystals',
          });
        } else if (mission.id === '1-4' && (!storyStateRef.current.completed || !progressRef.current.clearedSectors.includes(1))) {
          setCascadeRevealAct(1);
          if (!storyStateRef.current.completed) {
            updateStoryState(() => createCompletedStoryOnboardingState(progressRef.current));
            setStoryUnlockBanner({
              id: 'story_complete_sector_1',
              tag: 'ДОСТУП ОТКРЫТ',
              title: 'Сектор 1 освобождён!',
              subtitle: 'Весь Акт 1 развёрнут — Секторы 2–10 открыты!',
              speaker: 'iskra',
              accent: 'teal',
              dialogue:
                'Командир Сектора пал! Все секторы Акта 1 открыты на Карте, а базовые системы аванпоста полностью активны. Вперёд к победе над Роем!',
            });
          }
        } else if (mission.id === '2-1') {
          if (!progressRef.current.base.gridItems.some((i) => i.defId === 'energy_reactor')) {
            setProgress((prev) => ({ ...prev, alloy: Math.max(prev.alloy, 40) }));
            triggerPostEvent('post_2_1_reactor', {
              id: 'story_post_2_1_reactor',
              tag: 'ДОСТУП ОТКРЫТ',
              title: 'Энергия базы (МВт)',
              subtitle: 'Постройка Энергореактора',
              speaker: 'iskra',
              accent: 'teal',
              dialogue:
                'Чтобы ставить больше турелей и цехов, аванпосту нужна энергия! Загляни на Базу и построй Энергореактор (соберётся мгновенно).',
              resourceIcon: 'alloy',
            });
          }
        } else if (mission.id === '2-2') {
          if (!progressRef.current.base.gridItems.some((i) => i.defId === 'weapon_forge')) {
            setProgress((prev) => ({ ...prev, alloy: Math.max(prev.alloy, 65) }));
            triggerPostEvent('post_2_2_forge', {
              id: 'story_post_2_2_forge',
              tag: 'СИСТЕМА РАЗБЛОКИРОВАНА',
              title: 'Оружейная Кузница',
              subtitle: 'Новое оружие и шанс крита',
              speaker: 'iskra',
              accent: 'amber',
              dialogue:
                'Враги в Секторе 2 крепче! Построй на Базе Оружейную Кузницу — она сразу откроет новое оружие в Арсенале Героя.',
              resourceIcon: 'alloy',
            });
          }
        } else if (mission.id === '2-4') {
          triggerPostEvent('post_2_4_daily_rift', {
            id: 'story_post_2_4_rift',
            tag: 'ДОСТУП ОТКРЫТ',
            title: 'Разлом дня открыт!',
            subtitle: 'Ежедневный особый бой с модификаторами',
            speaker: 'iskra',
            accent: 'amber',
            dialogue:
              'Второй Босс повержен! На Карте открылся «Разлом дня» — особый ежедневный бой с наградой в Алмазах, Кристаллах и Ядрах Роя.',
            resourceIcon: 'diamonds',
          });
        } else if (mission.id === '3-1') {
          if (!progressRef.current.base.gridItems.some((i) => i.defId === 'consumables_workshop')) {
            setProgress((prev) => ({ ...prev, alloy: Math.max(prev.alloy, 60) }));
            triggerPostEvent('post_3_1_ult_lab', {
              id: 'story_post_3_1_ult',
              tag: 'СИСТЕМА РАЗБЛОКИРОВАНА',
              title: 'Лаборатория Ульт',
              subtitle: '10 боевых Ульт для Обороны базы',
              speaker: 'iskra',
              accent: 'violet',
              dialogue:
                'Построй на Базе Лабораторию Ульт — каждый её уровень открывает новую разрушительную Ульту для Обороны базы!',
              resourceIcon: 'alloy',
            });
          }
        } else if (mission.id === '3-2') {
          if (!progressRef.current.base.gridItems.some((i) => i.defId === 'expedition_hangar')) {
            setProgress((prev) => ({ ...prev, alloy: Math.max(prev.alloy, 45) }));
            triggerPostEvent('post_3_2_drones', {
              id: 'story_post_3_2_drones',
              tag: 'СИСТЕМА РАЗБЛОКИРОВАНА',
              title: 'Ангар Экспедиций (Дроны)',
              subtitle: 'Пассивная добыча ресурсов',
              speaker: 'iskra',
              accent: 'teal',
              dialogue:
                'Построй на Базе Ангар Экспедиций и отправляй дронов в автономные вылазки за Кристаллами, Сплавом и Техноданными!',
              resourceIcon: 'alloy',
            });
          }
        } else if (mission.id === '3-4') {
          const hasLab = progressRef.current.base.gridItems.some(
            (i) => i.defId === 'synthesis_lab'
          );
          if (!hasLab) {
            setProgress((prev) => ({
              ...prev,
              alloy: Math.max(prev.alloy, 60),
              techData: Math.max(prev.techData, 35),
            }));
            triggerPostEvent('post_3_4_lab_build', {
              id: 'story_post_3_4_lab',
              tag: 'СИСТЕМА РАЗБЛОКИРОВАНА',
              title: 'Лаборатория Синтеза и Навыки',
              subtitle: 'Древо 33 активных навыков',
              speaker: 'iskra',
              accent: 'violet',
              dialogue:
                'Третий Босс пал! Построй на Базе Лабораторию Синтеза — научимся создавать новые боевые навыки и улучшать их.',
              resourceIcon: 'techData',
            });
          } else {
            triggerPostEvent('post_3_4_skill_synth', {
              id: 'story_post_3_4_synth_direct',
              tag: 'ДОСТУП ОТКРЫТ',
              title: 'Создание и улучшение навыков',
              subtitle: 'Центр Синтеза активен',
              speaker: 'iskra',
              accent: 'violet',
              dialogue:
                'Открой на Базе вкладку «Синтез → Навыки», чтобы создать новый навык, а затем усилить его у Героя!',
              resourceIcon: 'techData',
            });
          }
        } else if (
          mission.objectiveType === 'defeat_boss' &&
          mission.sectorId % 10 === 0 &&
          mission.sectorId < 100 &&
          !progressRef.current.clearedSectors.includes(mission.sectorId)
        ) {
          const nextAct = (Math.floor(mission.sectorId / 10) + 1) as import('./data/campaignActs').CampaignActId;
          setCascadeRevealAct(nextAct);
        }

        try {
          triggerImportantCloudSync();
        } catch (cloudErr) {
          console.error('[App] Cloud sync after victory error:', cloudErr);
        }
      }
    } catch (err) {
      console.error('[App] handleMissionComplete error:', err);
    }
  };

  const handleStartEndless = () => {
    setActiveMission(createEndlessMissionConfig());
  };

  const handleStartDeepRaid = (
    depth: number,
    mutators: DeepRaidMutatorId[]
  ) => {
    if (storyStateRef.current.activePostEvent === 'post_30_deep_raid') {
      completePostEvent('post_30_deep_raid');
    }
    setRaidPreviewSpotlightActive(false);
    setActiveMission(createDeepRaidMissionConfig(depth, mutators));
  };

  const handleStartTutorialDeepRaid = () => {
    if (storyStateRef.current.activePostEvent === 'post_30_deep_raid') {
      completePostEvent('post_30_deep_raid');
    }
    setRaidPreviewSpotlightActive(false);
    setActiveMission(createDeepRaidTutorialMissionConfig());
  };

  const handleClaimDeepRaidMilestone = (rating: number) => {
    const ms = DEEP_RAID_RATING_MILESTONES.find((m) => m.rating === rating);
    if (!ms) return;
    setProgress((prev) => {
      if ((prev.deepRaid?.totalRating || 0) < ms.rating) return prev;
      if ((prev.deepRaid?.claimedRatingMilestones || []).includes(rating)) return prev;
      soundEngine.upgradePick();
      return {
        ...prev,
        crystals: prev.crystals + ms.crystals,
        plasma: (prev.plasma || 0) + ms.plasma,
        swarmCores: (prev.swarmCores || 0) + ms.swarmCores,
        deepRaid: {
          ...prev.deepRaid,
          claimedRatingMilestones: [...(prev.deepRaid.claimedRatingMilestones || []), rating],
        },
      };
    });
  };

  const handleClaimEndlessMilestone = (wave: number) => {
    const def = ENDLESS_MILESTONES.find((m) => m.wave === wave);
    if (!def) return;
    if (endlessProgress.bestWave < def.wave || endlessProgress.claimedMilestones.includes(wave)) {
      return;
    }
    soundEngine.upgradePick();
    setEndlessProgress((prev) => {
      if (prev.bestWave < def.wave || prev.claimedMilestones.includes(wave)) return prev;
      const next: EndlessProgress = {
        ...prev,
        claimedMilestones: [...prev.claimedMilestones, wave],
      };
      saveEndlessProgress(next);
      setLocalUpdatedAt(Date.now());
      hasUnsavedCloudChangesRef.current = true;
      return next;
    });
    setProgress((prev) => ({
      ...prev,
      crystals: prev.crystals + def.crystalReward,
    }));
  };

  const handleResetEndlessProgress = () => {
    const fresh = resetEndlessProgress();
    setEndlessProgress(fresh);
  };

  const handleClaimAchievement = (id: AchievementId) => {
    const def = ACHIEVEMENTS_100.find((a) => a.id === id);
    if (!def) return;
    setProgress((prev) => {
      if (prev.claimedAchievements.includes(id)) return prev;
      if (def.getCurrent(prev) < def.target) return prev;
      soundEngine.upgradePick();
      return {
        ...prev,
        crystals: prev.crystals + def.rewards.crystals,
        alloy: prev.alloy + def.rewards.alloy,
        techData: prev.techData + def.rewards.techData,
        claimedAchievements: [...prev.claimedAchievements, id],
        stats: {
          ...prev.stats,
          alloyCollectedTotal: prev.stats.alloyCollectedTotal + def.rewards.alloy,
          techDataCollectedTotal: prev.stats.techDataCollectedTotal + def.rewards.techData,
        },
      };
    });
    if (storyStateRef.current.step === 'after_1_3_quests_unlock') {
      updateStoryState((prev) => ({
        ...prev,
        step: 'before_1_4_boss_intro',
        lastRevealedMissionIndex: Math.max(prev.lastRevealedMissionIndex, 3),
      }));
      setStoryUnlockBanner({
        id: 'story_boss_1_4_intro',
        tag: 'ПЕРЕХВАТ РОЯ',
        title: 'Командир Сектора 1 на подходе!',
        subtitle: 'Финал Сектора 1 · Уровень 4 (Босс)',
        speaker: 'swarm',
        accent: 'crimson',
        dialogue:
          '«Назойливый страж... Я лично сотру твой аванпост в пыль. Приготовься к полному штурму!»',
        secondaryDialogue:
          'Искра: Возвращайся на «Карту» и запускай Уровень 4 — пора сломать командный узел Роя в этом секторе!',
      });
    }
  };

  const handleClaimAllAchievements = () => {
    setProgress((prev) => {
      let crystals = 0;
      let alloy = 0;
      let techData = 0;
      const newlyClaimed: AchievementId[] = [];
      for (const def of ACHIEVEMENTS_100) {
        if (!prev.claimedAchievements.includes(def.id) && def.getCurrent(prev) >= def.target) {
          crystals += def.rewards.crystals;
          alloy += def.rewards.alloy;
          techData += def.rewards.techData;
          newlyClaimed.push(def.id);
        }
      }
      if (newlyClaimed.length === 0) return prev;
      soundEngine.victory();
      return {
        ...prev,
        crystals: prev.crystals + crystals,
        alloy: prev.alloy + alloy,
        techData: prev.techData + techData,
        claimedAchievements: [...prev.claimedAchievements, ...newlyClaimed],
        stats: {
          ...prev.stats,
          alloyCollectedTotal: prev.stats.alloyCollectedTotal + alloy,
          techDataCollectedTotal: prev.stats.techDataCollectedTotal + techData,
        },
      };
    });
  };

  const handleMarkIntelSeen = (event: DiscoveryEvent) => {
    setProgress((prev) => {
      const alreadySeen = prev.seenIntelIds.includes(event.id);
      const needsEnemyDiscover =
        event.enemyType !== undefined && !prev.discoveredEnemies.includes(event.enemyType);
      if (alreadySeen && !needsEnemyDiscover) return prev;
      return {
        ...prev,
        seenIntelIds: alreadySeen ? prev.seenIntelIds : [...prev.seenIntelIds, event.id],
        discoveredEnemies:
          needsEnemyDiscover && event.enemyType
            ? [...prev.discoveredEnemies, event.enemyType]
            : prev.discoveredEnemies,
      };
    });
  };

  const handleClaimDailyQuest = (questId: DailyQuestId) => {
    const def = getDailyQuestDef(questId);
    if (!def) return;
    setProgress((prev) => {
      const synced = syncDailyQuests(prev.dailyQuests);
      const target = synced.quests.find((q) => q.questId === questId);
      if (!target || target.claimed || target.progress < def.target) return prev;
      soundEngine.upgradePick();
      return {
        ...prev,
        crystals: prev.crystals + def.crystalReward,
        dailyQuests: {
          ...synced,
          quests: synced.quests.map((q) =>
            q.questId === questId ? { ...q, claimed: true } : q
          ),
        },
      };
    });
  };

  const handleClaimDailyBonus = () => {
    setProgress((prev) => {
      const synced = syncDailyQuests(prev.dailyQuests);
      const summary = getDailyQuestsSummary(synced);
      if (!summary.bonusReady) return prev;
      soundEngine.rewardClaim();
      return {
        ...prev,
        crystals: prev.crystals + DAILY_ALL_CLEAR_BONUS,
        alloy: prev.alloy + 150,
        diamonds: (prev.diamonds || 0) + DAILY_ALL_CLEAR_DIAMONDS,
        dailyQuests: {
          ...synced,
          bonusClaimed: true,
        },
        stats: {
          ...prev.stats,
          dailyContractsCompleted: (prev.stats.dailyContractsCompleted || 0) + 1,
          alloyCollectedTotal: prev.stats.alloyCollectedTotal + 150,
        },
      };
    });
  };

  const handleClaimMission100 = (id: string) => {
    const def = MISSIONS_100.find((m) => m.id === id);
    if (!def) return;
    setProgress((prev) => {
      const claimed = prev.claimedMissions100 || [];
      if (claimed.includes(id)) return prev;
      if (def.getCurrent(prev, endlessProgress) < def.target) return prev;
      soundEngine.upgradePick();
      const r = def.rewards;
      return {
        ...prev,
        crystals: prev.crystals + (r.crystals || 0),
        alloy: prev.alloy + (r.alloy || 0),
        techData: prev.techData + (r.techData || 0),
        plasma: (prev.plasma || 0) + (r.plasma || 0),
        nanites: (prev.nanites || 0) + (r.nanites || 0),
        swarmCores: (prev.swarmCores || 0) + (r.swarmCores || 0),
        diamonds: (prev.diamonds || 0) + (r.diamonds || 0),
        claimedMissions100: [...claimed, id],
        stats: {
          ...prev.stats,
          alloyCollectedTotal: prev.stats.alloyCollectedTotal + (r.alloy || 0),
          techDataCollectedTotal: prev.stats.techDataCollectedTotal + (r.techData || 0),
          plasmaCollectedTotal: (prev.stats.plasmaCollectedTotal || 0) + (r.plasma || 0),
          nanitesCollectedTotal: (prev.stats.nanitesCollectedTotal || 0) + (r.nanites || 0),
        },
      };
    });
    if (storyStateRef.current.step === 'after_1_3_quests_unlock') {
      updateStoryState((prev) => ({
        ...prev,
        step: 'before_1_4_boss_intro',
        lastRevealedMissionIndex: Math.max(prev.lastRevealedMissionIndex, 3),
      }));
      setStoryUnlockBanner({
        id: 'story_boss_1_4_intro',
        tag: 'ПЕРЕХВАТ РОЯ',
        title: 'Командир Сектора 1 на подходе!',
        subtitle: 'Финал Сектора 1 · Уровень 4 (Босс)',
        speaker: 'swarm',
        accent: 'crimson',
        dialogue:
          '«Назойливый страж... Я лично сотру твой аванпост в пыль. Приготовься к полному штурму!»',
        secondaryDialogue:
          'Искра: Возвращайся на «Карту» и запускай Уровень 4 — пора сломать командный узел Роя в этом секторе!',
      });
    }
  };

  const handleClaimAllMissions100 = () => {
    setProgress((prev) => {
      const claimed = prev.claimedMissions100 || [];
      let crystals = 0;
      let alloy = 0;
      let techData = 0;
      let plasma = 0;
      let nanites = 0;
      let swarmCores = 0;
      let diamonds = 0;
      const newlyClaimed: string[] = [];
      for (const def of MISSIONS_100) {
        if (!claimed.includes(def.id) && def.getCurrent(prev, endlessProgress) >= def.target) {
          crystals += def.rewards.crystals || 0;
          alloy += def.rewards.alloy || 0;
          techData += def.rewards.techData || 0;
          plasma += def.rewards.plasma || 0;
          nanites += def.rewards.nanites || 0;
          swarmCores += def.rewards.swarmCores || 0;
          diamonds += def.rewards.diamonds || 0;
          newlyClaimed.push(def.id);
        }
      }
      if (newlyClaimed.length === 0) return prev;
      soundEngine.victory();
      return {
        ...prev,
        crystals: prev.crystals + crystals,
        alloy: prev.alloy + alloy,
        techData: prev.techData + techData,
        plasma: (prev.plasma || 0) + plasma,
        nanites: (prev.nanites || 0) + nanites,
        swarmCores: (prev.swarmCores || 0) + swarmCores,
        diamonds: (prev.diamonds || 0) + diamonds,
        claimedMissions100: [...claimed, ...newlyClaimed],
        stats: {
          ...prev.stats,
          alloyCollectedTotal: prev.stats.alloyCollectedTotal + alloy,
          techDataCollectedTotal: prev.stats.techDataCollectedTotal + techData,
          plasmaCollectedTotal: (prev.stats.plasmaCollectedTotal || 0) + plasma,
          nanitesCollectedTotal: (prev.stats.nanitesCollectedTotal || 0) + nanites,
        },
      };
    });
  };

  const unclaimedAchievements = getUnclaimedAchievements100Count(progress);
  const unclaimedMissions100 = getUnclaimedMissions100Count(progress, endlessProgress);
  const unclaimedEndlessMilestones = getUnclaimedEndlessMilestoneCount(endlessProgress);
  const unclaimedDeepRaidMilestones = DEEP_RAID_RATING_MILESTONES.filter(
    (m) =>
      (progress.deepRaid?.totalRating || 0) >= m.rating &&
      !(progress.deepRaid?.claimedRatingMilestones || []).includes(m.rating)
  ).length;
  const dailySummary = getDailyQuestsSummary(progress.dailyQuests);
  const totalQuestsBadge =
    unclaimedMissions100 + unclaimedAchievements + dailySummary.unclaimedCount;
  const readyExpeditionsCount = (progress.base.expeditions || []).filter(
    (e) => e.endsAt <= Date.now()
  ).length;

  const hasPendingBaseResources = useMemo(() => {
    const yields = computeGridResourceYields(
      progress.base,
      Date.now(),
      progress.buildingMasteryBuffs
    );
    return yields.alloy.pending + yields.plasma.pending + yields.nanites.pending > 0;
  }, [progress.base, progress.buildingMasteryBuffs, activeTab, baseSubTab]);

  const loginStreakStatus = useMemo(
    () => getLoginStreakStatus(progress.loginStreak),
    [progress.loginStreak]
  );

  // Auto-open Login Streak modal on main Map/Base screens if today's gift is not claimed yet
  useEffect(() => {
    if (
      !storyState.completed ||
      activeMission ||
      activeBaseDefense ||
      activeReflexLevel !== null ||
      (activeTab !== 'map' && activeTab !== 'base') ||
      briefingMission ||
      showDailyRiftBriefing ||
      showSettings ||
      showDiamondShop ||
      showDiagnostics ||
      retroDiamondsPopup > 0 ||
      weaponUnlockPopup ||
      cloudConflict ||
      showLoginStreakModal
    ) {
      return;
    }
    if (loginStreakStatus.claimedToday) return;
    if (autoOpenedStreakDateRef.current === loginStreakStatus.todayKey) return;

    const timer = window.setTimeout(() => {
      autoOpenedStreakDateRef.current = loginStreakStatus.todayKey;
      setShowLoginStreakModal(true);
    }, 450);

    return () => window.clearTimeout(timer);
  }, [
    activeMission,
    activeBaseDefense,
    activeReflexLevel,
    activeTab,
    briefingMission,
    showDailyRiftBriefing,
    showSettings,
    showDiamondShop,
    showDiagnostics,
    retroDiamondsPopup,
    weaponUnlockPopup,
    cloudConflict,
    showLoginStreakModal,
    loginStreakStatus.claimedToday,
    loginStreakStatus.todayKey,
  ]);

  const handleClaimDailyLoginGift = useCallback((): LoginStreakDailyGift | null => {
    const res = claimDailyLoginGift(progressRef.current, new Date());
    if (!res.changed || !res.gift) return null;
    progressRef.current = res.nextProgress;
    saveProgress(res.nextProgress);
    setProgress(res.nextProgress);
    hasUnsavedCloudChangesRef.current = true;
    if (
      isFirebaseConfigured &&
      cloudUserRef.current &&
      initialCloudCheckDoneRef.current &&
      !cloudConflictRef.current
    ) {
      void performCloudUpload(cloudUserRef.current.uid, { force: true });
    }
    return res.gift;
  }, [performCloudUpload]);

  const handleClaimLoginStreakMilestone = useCallback(
    (milestoneDays: number): number => {
      const res = claimLoginStreakMilestone(progressRef.current, milestoneDays);
      if (!res.changed || !res.milestone) return 0;
      progressRef.current = res.nextProgress;
      saveProgress(res.nextProgress);
      setProgress(res.nextProgress);
      hasUnsavedCloudChangesRef.current = true;
      if (
        isFirebaseConfigured &&
        cloudUserRef.current &&
        initialCloudCheckDoneRef.current &&
        !cloudConflictRef.current
      ) {
        void performCloudUpload(cloudUserRef.current.uid, { force: true });
      }
      return res.milestone.diamonds;
    },
    [performCloudUpload]
  );

  const reflexNextPreview = useMemo(() => {
    const state = sanitizeReflexMode(progress.reflexMode);
    const nextLevel = state.highestCompletedLevel + 1;
    return getReflexLevelConfig(nextLevel);
  }, [progress.reflexMode]);

  const handleReflexVictory = useCallback(
    (level: number, outcome: ReflexRunOutcome, config: ReflexLevelConfig): ReflexVictoryResult => {
      const outcomeInput = {
        score: outcome.score,
        accuracy: outcome.accuracy,
        maxCombo: outcome.maxCombo,
        livesRemaining: outcome.livesRemaining,
        maxLives: outcome.maxLives,
        elapsedSec: outcome.elapsedTime,
        perfectDodges: outcome.perfectDodges,
        parriesCount: outcome.parriesCount,
      };

      if (config.trialFormat === 'daily_sprint') {
        const res = applyDailyReflexResult(
          progressRef.current,
          getTodayDateStr(),
          outcomeInput
        );
        progressRef.current = res.nextProgress;
        saveProgress(res.nextProgress);
        setProgress(res.nextProgress);
        hasUnsavedCloudChangesRef.current = true;
        if (
          isFirebaseConfigured &&
          cloudUserRef.current &&
          initialCloudCheckDoneRef.current &&
          !cloudConflictRef.current
        ) {
          void performCloudUpload(cloudUserRef.current.uid, { force: true });
        }
        return {
          isFirstClear: res.rewardGranted,
          grantedReward: res.reward,
          diamondsGranted: res.reward.diamonds,
          dailyRank: res.rank,
        };
      }

      if (config.trialFormat === 'expert_8l') {
        const res = applyExpert8LResult(progressRef.current, {
          ...outcomeInput,
          victory: outcome.victory,
        });
        progressRef.current = res.nextProgress;
        saveProgress(res.nextProgress);
        setProgress(res.nextProgress);
        hasUnsavedCloudChangesRef.current = true;
        if (
          isFirebaseConfigured &&
          cloudUserRef.current &&
          initialCloudCheckDoneRef.current &&
          !cloudConflictRef.current
        ) {
          void performCloudUpload(cloudUserRef.current.uid, { force: true });
        }
        return {
          isFirstClear: res.isFirstClear,
          grantedReward: res.reward,
          diamondsGranted: res.reward.diamonds,
        };
      }

      const res = applyReflexLevelVictory(progressRef.current, level, outcomeInput);
      progressRef.current = res.nextProgress;
      saveProgress(res.nextProgress);
      setProgress(res.nextProgress);
      hasUnsavedCloudChangesRef.current = true;
      if (
        isFirebaseConfigured &&
        cloudUserRef.current &&
        initialCloudCheckDoneRef.current &&
        !cloudConflictRef.current
      ) {
        void performCloudUpload(cloudUserRef.current.uid, { force: true });
      }
      return {
        isFirstClear: res.isFirstClear,
        grantedReward: res.grantedReward,
        diamondsGranted: res.diamondsGranted,
        starsEarned: res.starsEarned,
        isNewRecord: res.isNewRecord,
      };
    },
    [performCloudUpload]
  );

  const activeMenuTutorialHint = useMemo(() => {
    if (
      activeMission ||
      activeBaseDefense ||
      activeReflexLevel !== null ||
      briefingMission ||
      showSettings ||
      showDiagnostics ||
      showLoginStreakModal ||
      weaponUnlockPopup
    ) {
      return null;
    }
    return resolveMenuTutorialHint({
      progress,
      activeTab,
      baseSubTab,
      heroSubTab,
      hasPendingBaseResources,
    });
  }, [
    activeMission,
    activeBaseDefense,
    activeReflexLevel,
    briefingMission,
    showSettings,
    showDiagnostics,
    showLoginStreakModal,
    weaponUnlockPopup,
    progress,
    activeTab,
    baseSubTab,
    heroSubTab,
    hasPendingBaseResources,
  ]);

  const handleBuyDiamondWeapon = (weaponId: WeaponId) => {
    const def = DIAMOND_WEAPONS.find((w) => w.id === weaponId);
    if (!def || !def.diamondPrice) return;
    setProgress((prev) => {
      if (prev.unlockedWeapons.includes(weaponId)) return prev;
      if ((prev.diamonds || 0) < def.diamondPrice!) return prev;
      const nextProgress: PlayerProgress = {
        ...prev,
        diamonds: (prev.diamonds || 0) - def.diamondPrice!,
        unlockedWeapons: [...prev.unlockedWeapons, weaponId],
        selectedWeapon: weaponId,
        diamondWeaponLevels: {
          ...(prev.diamondWeaponLevels || {}),
          [weaponId]: 1,
        },
      };
      saveProgress(nextProgress);
      return nextProgress;
    });
    triggerImportantCloudSync();
  };

  const handleUpgradeDiamondWeapon = (weaponId: WeaponId) => {
    if (!isDiamondWeaponId(weaponId)) return;
    if (!progress.unlockedWeapons.includes(weaponId)) return;
    const def = DIAMOND_WEAPONS.find((w) => w.id === weaponId);
    if (!def) return;

    const currentLevel = getDiamondWeaponLevel(progress.diamondWeaponLevels, weaponId);
    if (currentLevel >= DIAMOND_WEAPON_MAX_LEVEL) return;

    const cost = getDiamondWeaponUpgradeCost(weaponId, currentLevel);
    if (!cost) return;

    if (progress.alloy < cost.alloy) {
      showLockedNotice(`Недостаточно Сплава (нужно ${cost.alloy.toLocaleString('ru-RU')})`);
      return;
    }
    if ((progress.swarmCores || 0) < cost.swarmCores) {
      showLockedNotice(`Недостаточно Ядер Роя (нужно ${cost.swarmCores.toLocaleString('ru-RU')})`);
      return;
    }

    setProgress((prev) => {
      if (!prev.unlockedWeapons.includes(weaponId)) return prev;
      const prevLevel = getDiamondWeaponLevel(prev.diamondWeaponLevels, weaponId);
      if (prevLevel >= DIAMOND_WEAPON_MAX_LEVEL) return prev;
      const prevCost = getDiamondWeaponUpgradeCost(weaponId, prevLevel);
      if (!prevCost) return prev;
      if (prev.alloy < prevCost.alloy || (prev.swarmCores || 0) < prevCost.swarmCores) {
        return prev;
      }
      const nextProgress: PlayerProgress = {
        ...prev,
        alloy: prev.alloy - prevCost.alloy,
        swarmCores: (prev.swarmCores || 0) - prevCost.swarmCores,
        diamondWeaponLevels: {
          ...(prev.diamondWeaponLevels || {}),
          [weaponId]: prevCost.targetLevel,
        },
      };
      saveProgress(nextProgress);
      return nextProgress;
    });

    soundEngine.victory();
    if (cost.targetLevel >= DIAMOND_WEAPON_MAX_LEVEL) {
      const perk = DIAMOND_WEAPON_LV5_PERKS[weaponId];
      showLockedNotice(`«${def.name}» Ур. 5 МАКС. — открыт перк «${perk.title}»!`);
    } else {
      showLockedNotice(`«${def.name}» улучшено до Ур. ${cost.targetLevel}!`);
    }
    triggerImportantCloudSync();
  };

  const handleBuyDiamondSkin = (skinId: HeroSkinId) => {
    const def = DIAMOND_SKINS.find((s) => s.id === skinId);
    if (!def || !def.diamondPrice) return;
    setProgress((prev) => {
      if (prev.unlockedSkins.includes(skinId)) return prev;
      if ((prev.diamonds || 0) < def.diamondPrice!) return prev;
      return {
        ...prev,
        diamonds: (prev.diamonds || 0) - def.diamondPrice!,
        unlockedSkins: [...prev.unlockedSkins, skinId],
        selectedSkin: skinId,
      };
    });
    triggerImportantCloudSync();
  };

  const handleResetProgress = () => {
    soundEngine.uiClick();
    const fresh = resetProgress();
    setProgress(fresh);
    const freshEndless = resetEndlessProgress();
    setEndlessProgress(freshEndless);
    resetAllOnboardingGuides();
    const freshStory = createFreshStoryOnboardingState();
    saveStoryOnboardingToLocal(freshStory);
    setStoryState(freshStory);
    setActiveTab('map');
    setMapSubMode('campaign');
    setFocusMissionId(MISSIONS[0].id);
    mapScrollTopRef.current = 0;
  };

  // Story Onboarding automatic tab transitions & contextual one-time mode intros
  useEffect(() => {
    if (storyState.step === 'after_1_1_hero_unlock' && activeTab === 'hero') {
      updateStoryState((prev) => ({
        ...prev,
        step: 'hero_upgrade_attack',
      }));
    } else if (storyState.step === 'after_1_2_base_unlock' && activeTab === 'base') {
      // Ensure starter pre-placed alloy_factory_1 doesn't block building the first Alloy Factory during onboarding
      setProgress((prev) => {
        const hasStarter = prev.base.gridItems.some((i) => i.uid === 'alloy_factory_1');
        if (!hasStarter) return prev;
        const cleaned = prev.base.gridItems.filter((i) => i.uid !== 'alloy_factory_1');
        return {
          ...prev,
          alloy: Math.max(prev.alloy, 120),
          base: {
            ...prev.base,
            gridItems: cleaned,
            buildings: syncBuildingsSummary(cleaned, {
              ...prev.base.buildings,
              alloy_factory: 0,
            }),
          },
        };
      });
      updateStoryState((prev) => ({
        ...prev,
        step: 'base_build_alloy',
      }));
    } else if (storyState.step === 'base_build_alloy' && activeTab === 'base') {
      setProgress((prev) => {
        const hasStarter = prev.base.gridItems.some((i) => i.uid === 'alloy_factory_1');
        if (!hasStarter) return prev;
        const cleaned = prev.base.gridItems.filter((i) => i.uid !== 'alloy_factory_1');
        return {
          ...prev,
          alloy: Math.max(prev.alloy, 120),
          base: {
            ...prev.base,
            gridItems: cleaned,
            buildings: syncBuildingsSummary(cleaned, {
              ...prev.base.buildings,
              alloy_factory: 0,
            }),
          },
        };
      });
    }
  }, [storyState.step, activeTab, updateStoryState]);

  useEffect(() => {
    if (!storyState.completed || activeMission || activeBaseDefense || activeReflexLevel !== null) {
      return;
    }
    let modeKey: string | null = null;
    if (showDailyRiftBriefing) {
      modeKey = 'daily_rift';
    } else if (activeTab === 'map') {
      if (mapSubMode === 'reflex') modeKey = 'reflex';
      else if (mapSubMode === 'deep_raid') modeKey = 'deep_raid';
      else if (mapSubMode === 'endless') modeKey = 'endless';
    } else if (activeTab === 'base') {
      if (baseSubTab === 'lab') modeKey = 'synthesis';
      else if (baseSubTab === 'ops') modeKey = 'drones';
    }
    if (!modeKey) return;
    const banner = STORY_MODE_INTROS[modeKey] || STORY_BUILDING_INTROS[modeKey];
    if (!banner) return;
    if (
      storyState.seenModeIntros.includes(modeKey) ||
      storyState.seenBuildingIntros.includes(modeKey)
    ) {
      return;
    }
    updateStoryState((prev) => ({
      ...prev,
      seenModeIntros: STORY_MODE_INTROS[modeKey!]
        ? [...prev.seenModeIntros, modeKey!]
        : prev.seenModeIntros,
      seenBuildingIntros: STORY_BUILDING_INTROS[modeKey!]
        ? [...prev.seenBuildingIntros, modeKey!]
        : prev.seenBuildingIntros,
    }));
    setStoryUnlockBanner(banner);
  }, [
    storyState.completed,
    storyState.seenModeIntros,
    storyState.seenBuildingIntros,
    activeMission,
    activeBaseDefense,
    activeReflexLevel,
    activeTab,
    mapSubMode,
    baseSubTab,
    showDailyRiftBriefing,
    updateStoryState,
  ]);

  const storyMenuSpotlight = useMemo(
    () =>
      resolveStoryMenuSpotlight({
        state: raidPreviewSpotlightActive
          ? {
              ...storyState,
              completed: true,
              activePostEvent: 'post_30_deep_raid',
            }
          : previewPostEventId
            ? {
                ...storyState,
                completed: true,
                activePostEvent: previewPostEventId,
              }
            : storyState,
        progress,
        activeTab,
        mapSubMode,
        baseSubTab,
        heroSubTab,
        hasPendingAlloyCollect: hasPendingBaseResources,
        adminUnlockAll,
        forcePostEventSpotlight: raidPreviewSpotlightActive || Boolean(previewPostEventId),
        inCombat: Boolean(activeMission || activeBaseDefense || activeReflexLevel !== null),
        hasModalOpen: Boolean(
          showSplashScreen ||
            storyUnlockBanner ||
            showDeepRaidUnlockAnim ||
            briefingMission ||
            showDailyRiftBriefing ||
            showSettings ||
            showDiagnostics ||
            showDiamondShop ||
            showLoginStreakModal ||
            weaponUnlockPopup ||
            adminPanelOpen ||
            baseBuildModeOpen ||
            cascadeRevealAct !== null
        ),
      }),
    [
      storyState,
      raidPreviewSpotlightActive,
      previewPostEventId,
      showDeepRaidUnlockAnim,
      progress,
      activeTab,
      mapSubMode,
      baseSubTab,
      heroSubTab,
      hasPendingBaseResources,
      adminUnlockAll,
      activeMission,
      activeBaseDefense,
      activeReflexLevel,
      showSplashScreen,
      storyUnlockBanner,
      briefingMission,
      showDailyRiftBriefing,
      showSettings,
      showDiagnostics,
      showDiamondShop,
      showLoginStreakModal,
      weaponUnlockPopup,
      adminPanelOpen,
      baseBuildModeOpen,
      cascadeRevealAct,
    ]
  );

  // Trigger contextual first-time onboarding guides when player opens a new mode or tab
  useEffect(() => {
    if (!storyState.completed || activeMission || activeBaseDefense || activeReflexLevel !== null) return;
    let candidate: OnboardingGuideId | null = null;
    if (showDailyRiftBriefing) {
      candidate = 'daily_rift';
    } else if (activeTab === 'base') {
      if (baseSubTab === 'grid') {
        if (shouldShowOnboardingGuide('base_grid')) {
          candidate = 'base_grid';
        } else if (!isUltLabTutorialSeen() && shouldShowOnboardingGuide('base_ult_lab')) {
          candidate = 'base_ult_lab';
        }
      } else if (baseSubTab === 'lab') candidate = 'base_synthesis';
      else if (baseSubTab === 'ops') candidate = 'base_drones';
    } else if (activeTab === 'hero') {
      candidate = 'hero_arsenal';
    } else if (activeTab === 'quests') {
      candidate = 'quests_tab';
    } else if (activeTab === 'map') {
      if (mapSubMode === 'endless') candidate = 'endless_mode';
      else if (mapSubMode === 'deep_raid') candidate = 'deep_raid';
      else if (mapSubMode === 'reflex') candidate = 'reflex_polygon';
    }
    if (candidate && shouldShowOnboardingGuide(candidate)) {
      setActiveMenuGuide(candidate);
    }
  }, [
    activeMission,
    activeBaseDefense,
    activeReflexLevel,
    activeTab,
    baseSubTab,
    mapSubMode,
    showDailyRiftBriefing,
  ]);

  // Escape key handler for Settings modal and Resource Vault popover
  useEffect(() => {
    if (!showSettings && !showResourceVault) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showSettings) setShowSettings(false);
        else if (showResourceVault) setShowResourceVault(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showSettings, showResourceVault]);

  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[#050810]">
      {showSplashScreen && (
        <CorewardSplashScreen onDone={() => setShowSplashScreen(false)} />
      )}
      <div
        className="pointer-events-none fixed inset-0 opacity-45"
        style={{
          backgroundImage:
            'radial-gradient(circle at 50% 18%, rgba(45, 212, 191, 0.14), transparent 52%), radial-gradient(circle at 20% 85%, rgba(232, 121, 249, 0.08), transparent 45%)',
        }}
      />

      <main className="obs-bg relative flex h-full w-full min-w-0 max-w-[min(430px,100vw)] flex-col overflow-hidden shadow-[0_0_60px_rgba(4,10,24,0.8)] sm:border-x sm:border-[#E2EEFF]/15">
        {activeReflexLevel !== null ? (
          <ReflexCombatScreen
            key={`reflex_${activeReflexConfigOverride?.trialFormat ?? 'std'}_${activeReflexLevel}`}
            level={activeReflexLevel}
            configOverride={activeReflexConfigOverride}
            skinId={progress.selectedSkin}
            prevRecord={progress.reflexMode?.levelRecords?.[activeReflexLevel]}
            muted={progress.muted}
            musicVolume={progress.musicVolume}
            sfxVolume={progress.sfxVolume}
            musicTheme={progress.musicTheme}
            onToggleMute={handleToggleMute}
            onChangeMusicVolume={handleChangeMusicVolume}
            onChangeSfxVolume={handleChangeSfxVolume}
            onChangeMusicTheme={handleChangeMusicTheme}
            onVictory={handleReflexVictory}
            onLaunchLevel={(nextLv) => {
              setActiveReflexConfigOverride(null);
              setLastReflexLevel(nextLv);
              setActiveReflexLevel(nextLv);
            }}
            onExitToMap={() => {
              setActiveReflexConfigOverride(null);
              setActiveReflexLevel(null);
              setActiveTab('map');
              setMapSubMode('reflex');
            }}
            adminMode={adminConfig.enabled}
            adminBattleBuild={adminBattleBuild}
          />
        ) : activeBaseDefense ? (
          <BaseDefenseView
            key={`bd_${baseDefenseRunKey}`}
            progress={
              activeSiegeLevelOverride !== null
                ? {
                    ...progress,
                    base: { ...progress.base, siegeLevel: activeSiegeLevelOverride },
                  }
                : progress
            }
            muted={progress.muted}
            musicVolume={progress.musicVolume}
            sfxVolume={progress.sfxVolume}
            musicTheme={progress.musicTheme}
            onToggleMute={handleToggleMute}
            onChangeMusicVolume={handleChangeMusicVolume}
            onChangeSfxVolume={handleChangeSfxVolume}
            onChangeMusicTheme={handleChangeMusicTheme}
            onComplete={handleBaseDefenseComplete}
            onExit={() => {
              setActiveBaseDefense(false);
              setActiveSiegeLevelOverride(null);
            }}
            onNextSiege={() => {
              setActiveSiegeLevelOverride((prev) =>
                prev !== null ? Math.min(prev + 1, Math.max(1, progress.base.siegeLevel)) : null
              );
              setBaseDefenseRunKey((k) => k + 1);
            }}
            adminMode={adminConfig.enabled}
            adminBattleBuild={adminBattleBuild}
            storySiegeTutorial={!storyState.completed}
          />
        ) : activeMission ? (
          <CombatScreen
            key={activeMission.id}
            mission={activeMission}
            progress={progress}
            endlessBestWave={endlessProgress.bestWave}
            endlessBestScore={endlessProgress.bestScore}
            muted={progress.muted}
            musicVolume={progress.musicVolume}
            sfxVolume={progress.sfxVolume}
            musicTheme={progress.musicTheme}
            hapticsEnabled={progress.hapticsEnabled}
            performanceMode={progress.performanceMode}
            onToggleMute={handleToggleMute}
            onChangeMusicVolume={handleChangeMusicVolume}
            onChangeSfxVolume={handleChangeSfxVolume}
            onChangeMusicTheme={handleChangeMusicTheme}
            onToggleHaptics={handleToggleHaptics}
            onTogglePerformanceMode={handleTogglePerformanceMode}
            onMarkIntelSeen={handleMarkIntelSeen}
            onMissionComplete={handleMissionComplete}
            onEquipWeapon={handleSelectWeapon}
            onExitToMap={() => {
              if (activeMission?.id === 'deep_raid_tutorial' && raidPreviewMode) {
                setRaidPreviewMode(false);
                setRaidPreviewSpotlightActive(false);
              }
              setActiveMission(null);
            }}
            onLaunchMission={(next) => {
              if (next.isBaseSiege) {
                setActiveMission(next);
              } else {
                setActiveMission(null);
                setBriefingMission(next);
              }
            }}
            onMarkTutorialFlag={handleMarkTutorialFlag}
            onSkipTutorial={handleSkipTutorial}
            adminMode={adminConfig.enabled}
            adminBattleBuild={adminBattleBuild}
            storyOnboardingStep={storyState.step}
          />
        ) : (
          <>
            {/* Main Menu Top Bar */}
            <header className="obs-chrome-top relative z-30 flex shrink-0 items-center justify-between gap-1.5 overflow-x-clip px-2 py-1.5">
              {/* Left: Crisp Commander Avatar */}
              <div className="flex shrink-0 items-center">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.uiClick();
                    setActiveTab('hero');
                  }}
                  title="Рубеж · Профиль Героя"
                  aria-label="Аватар игры: открыть экран Героя"
                  className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-transform active:scale-95"
                >
                  <span className="relative h-9 w-9 overflow-hidden rounded-xl border border-[#FAE897]/45 bg-[#0B1326] shadow-[0_4px_12px_rgba(4,10,24,0.6)] transition-all hover:border-[#38ECC8]/70">
                    <img
                      src={`${import.meta.env.BASE_URL}app-icon.png`}
                      alt="Аватар игры Рубеж: Хроники Разлома"
                      className="h-full w-full object-cover"
                    />
                    {adminConfig.enabled && (
                      <span
                        aria-hidden="true"
                        className="absolute bottom-0 right-0 rounded-tl-md bg-fuchsia-600/95 px-1 text-[8px] font-extrabold leading-tight text-white"
                      >
                        ADM
                      </span>
                    )}
                  </span>
                </button>
              </div>

              {/* Center: Compact frosted sapphire resource capsules (zero overlap on 360px even with 6-digit numbers) */}
              {(() => {
                const fmtHud = (n: number) =>
                  n >= 1_000_000
                    ? `${(n / 1_000_000).toFixed(1)}M`
                    : n >= 10_000
                      ? `${Math.floor(n / 1000)}k`
                      : n >= 1000
                        ? `${(n / 1000).toFixed(1)}k`
                        : String(n);
                return (
              <div className="relative flex min-w-0 flex-1 items-center justify-end gap-1">
                <div className="flex min-w-0 items-center gap-1 font-mono-num text-[11.5px] font-semibold tabular-nums">
                  {isCurrencyVisibleInOnboarding('alloy', storyState, progress, adminUnlockAll) && (
                    <span
                      className="story-tab-slide hidden min-[410px]:flex h-8 items-center gap-1 whitespace-nowrap rounded-lg border border-[#E2EEFF]/18 bg-[#E2EEFF]/[0.09] px-1.5 text-amber-200"
                      title={`Сплав: ${progress.alloy}`}
                    >
                      <ResourceIcon type="alloy" size={12} />
                      <span>{fmtHud(progress.alloy)}</span>
                    </span>
                  )}
                  <span
                    className="flex h-8 items-center gap-1 whitespace-nowrap rounded-lg border border-[#E2EEFF]/18 bg-[#E2EEFF]/[0.09] px-1.5 text-cyan-200"
                    title={`Кристаллы: ${progress.crystals}`}
                  >
                    <ResourceIcon type="crystals" size={12} />
                    <span>{fmtHud(progress.crystals)}</span>
                  </span>
                  {isCurrencyVisibleInOnboarding('diamonds', storyState, progress, adminUnlockAll) && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.uiClick();
                        setShowDiamondShop(true);
                      }}
                      title="Алмазы · Открыть Алмазный магазин"
                      className="story-tab-slide flex h-10 shrink-0 items-center justify-center whitespace-nowrap transition-transform active:scale-95"
                    >
                      <span className="flex h-8 items-center gap-1 rounded-lg border border-sky-300/35 bg-sky-400/[0.16] px-1.5 text-sky-100 transition-colors hover:bg-sky-400/[0.24]">
                        <ResourceIcon type="diamonds" size={12} />
                        <span className="tabular-nums">{fmtHud(progress.diamonds || 0)}</span>
                      </span>
                    </button>
                  )}
                  {(isCurrencyVisibleInOnboarding('alloy', storyState, progress, adminUnlockAll) ||
                    isCurrencyVisibleInOnboarding('techData', storyState, progress, adminUnlockAll) ||
                    isCurrencyVisibleInOnboarding('plasma', storyState, progress, adminUnlockAll) ||
                    isCurrencyVisibleInOnboarding('nanites', storyState, progress, adminUnlockAll) ||
                    isCurrencyVisibleInOnboarding('swarmCores', storyState, progress, adminUnlockAll)) && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.uiClick();
                        setShowResourceVault((v) => !v);
                      }}
                      title="Склад ресурсов"
                      aria-label="Открыть склад ресурсов"
                      className="story-tab-slide relative flex h-10 w-9 shrink-0 items-center justify-center transition-transform active:scale-95"
                    >
                      <span
                        className={`flex h-8 items-center gap-0.5 rounded-lg border px-1.5 text-micro font-bold transition-colors ${
                          showResourceVault
                            ? 'border-[#38ECC8]/55 bg-[#38ECC8]/22 text-[#9FFAE6]'
                            : 'border-[#E2EEFF]/18 bg-[#E2EEFF]/[0.09] text-[#C5D6EE] hover:bg-[#E2EEFF]/[0.16]'
                        }`}
                      >
                        <ResourceIcon type="techData" size={12} />
                        <ChevronDown className="h-3 w-3 shrink-0 opacity-80" />
                      </span>
                      {loginStreakStatus.hasAnyUnclaimed && (
                        <span
                          aria-hidden="true"
                          className="min-[410px]:hidden absolute right-0.5 top-1 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-[#0F1930]"
                        />
                      )}
                    </button>
                  )}
                  {isCurrencyVisibleInOnboarding('streak', storyState, progress, adminUnlockAll) && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.uiClick();
                        setShowLoginStreakModal(true);
                      }}
                      aria-label="Серия входов"
                      title={
                        loginStreakStatus.hasAnyUnclaimed
                          ? 'Серия входов · Доступна награда!'
                          : `Серия входов: ${loginStreakStatus.effectiveDisplayStreak} дн.`
                      }
                      className="story-tab-slide relative hidden min-[410px]:flex h-10 shrink-0 items-center justify-center whitespace-nowrap transition-transform active:scale-95"
                    >
                      <span
                        className={`flex h-8 items-center gap-1 rounded-lg border px-1.5 transition-colors ${
                          loginStreakStatus.hasAnyUnclaimed
                            ? 'border-[#FAE897]/55 bg-[#FAE897]/20 text-[#FAE897]'
                            : 'border-[#E2EEFF]/18 bg-[#E2EEFF]/[0.09] text-amber-200 hover:bg-[#E2EEFF]/[0.16]'
                        }`}
                      >
                        <StreakIcon size={12} />
                        <span className="tabular-nums">{loginStreakStatus.effectiveDisplayStreak}</span>
                      </span>
                      {loginStreakStatus.hasAnyUnclaimed && (
                        <span
                          aria-hidden="true"
                          className="absolute right-0 top-1 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-[#0F1930]"
                        />
                      )}
                    </button>
                  )}
                </div>

                {/* Collapsible Resource Vault Popover */}
                {showResourceVault && (
                  <div
                    role="dialog"
                    aria-label="Склад ресурсов"
                    className="obs-chrome-nav absolute right-0 top-12 z-50 w-60 rounded-2xl p-3"
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-label font-semibold text-[#F8FBFF]">
                        Склад ресурсов
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowResourceVault(false)}
                        aria-label="Закрыть склад ресурсов"
                        className="obs-btn-secondary !min-h-[40px] flex h-10 w-10 items-center justify-center rounded-xl"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2 font-mono-num text-label">
                      <div className="obs-pedestal flex items-center gap-2 rounded-xl px-2.5 py-2">
                        <ResourceIcon type="alloy" size={15} />
                        <div className="min-w-0">
                          <div className="truncate font-sans text-micro text-[#C5D6EE]">Сплав</div>
                          <div className="font-bold text-amber-300 tabular-nums">{progress.alloy.toLocaleString('ru-RU')}</div>
                        </div>
                      </div>
                      <div className="obs-pedestal flex items-center gap-2 rounded-xl px-2.5 py-2">
                        <ResourceIcon type="techData" size={15} />
                        <div className="min-w-0">
                          <div className="truncate font-sans text-micro text-[#C5D6EE]">Техно</div>
                          <div className="font-bold text-violet-300 tabular-nums">{progress.techData.toLocaleString('ru-RU')}</div>
                        </div>
                      </div>
                      <div className="obs-pedestal flex items-center gap-2 rounded-xl px-2.5 py-2">
                        <ResourceIcon type="plasma" size={15} />
                        <div className="min-w-0">
                          <div className="truncate font-sans text-micro text-[#C5D6EE]">Плазма</div>
                          <div className="font-bold text-purple-300 tabular-nums">{(progress.plasma ?? 0).toLocaleString('ru-RU')}</div>
                        </div>
                      </div>
                      <div className="obs-pedestal flex items-center gap-2 rounded-xl px-2.5 py-2">
                        <ResourceIcon type="nanites" size={15} />
                        <div className="min-w-0">
                          <div className="truncate font-sans text-micro text-[#C5D6EE]">Наниты</div>
                          <div className="font-bold text-emerald-300 tabular-nums">{(progress.nanites ?? 0).toLocaleString('ru-RU')}</div>
                        </div>
                      </div>
                      <div className="obs-pedestal col-span-2 flex items-center justify-between gap-2 rounded-xl px-2.5 py-2">
                        <div className="flex items-center gap-2">
                          <ResourceIcon type="swarmCores" size={15} />
                          <span className="font-sans text-micro text-[#C5D6EE]">Ядра Роя</span>
                        </div>
                        <div className="font-bold text-rose-300 tabular-nums">{(progress.swarmCores ?? 0).toLocaleString('ru-RU')}</div>
                      </div>
                    </div>
                    {isCurrencyVisibleInOnboarding('streak', storyState, progress, adminUnlockAll) && (
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.uiClick();
                          setShowResourceVault(false);
                          setShowLoginStreakModal(true);
                        }}
                        className="obs-btn-secondary !min-h-[40px] mt-2 flex w-full items-center justify-between rounded-xl px-3 py-1.5 text-xs font-semibold"
                      >
                        <span className="inline-flex items-center gap-1.5 text-[#FAE897]">
                          <StreakIcon size={13} />
                          <span>Серия входов: {loginStreakStatus.effectiveDisplayStreak} дн.</span>
                        </span>
                        {loginStreakStatus.hasAnyUnclaimed && (
                          <span className="rounded-full bg-[#FAE897] px-1.5 py-0.5 text-[10px] font-bold text-[#1A1003]">
                            Подарок
                          </span>
                        )}
                      </button>
                    )}
                  </div>
                )}

                {/* Right Utility Icons (40px touch targets, strictly Settings + Sound — zero collision at 360px) */}
                <div className="flex shrink-0 items-center">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.uiClick();
                      setShowSettings(true);
                    }}
                    aria-label="Настройки"
                    title={
                      updateResult?.status === 'available'
                        ? `Доступно обновление v${updateResult.latestVersion}`
                        : 'Настройки'
                    }
                    className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#C5D6EE] transition-colors hover:bg-[#E2EEFF]/[0.1] hover:text-white active:scale-95"
                  >
                    <Settings className="h-[18px] w-[18px]" />
                    {updateResult?.status === 'available' && (
                      <span
                        aria-hidden="true"
                        className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#38ECC8] ring-2 ring-[#0F1930]"
                      />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleMute}
                    aria-label={progress.muted ? 'Включить звук' : 'Выключить звук'}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#C5D6EE] transition-colors hover:bg-[#E2EEFF]/[0.1] hover:text-white active:scale-95"
                  >
                    {progress.muted ? (
                      <VolumeX className="h-[18px] w-[18px] text-[#8399BF]" />
                    ) : (
                      <Volume2 className="h-[18px] w-[18px]" />
                    )}
                  </button>
                </div>
              </div>
                );
              })()}
            </header>

            {/* Map Tab: Clean Segmented Mode Switcher (Кампания / Рубеж / Полигон / Рейд) */}
            {activeTab === 'map' && (storyState.completed || adminUnlockAll) && (
              <div className="shrink-0 px-3 pb-1.5 pt-2">
                <div className="obs-rail grid grid-cols-4 gap-1 rounded-2xl p-1">
                  <button
                    type="button"
                    data-story-target="map-mode-campaign"
                    onClick={() => {
                      soundEngine.uiClick();
                      setMapSubMode('campaign');
                    }}
                    className={`flex min-h-[44px] flex-col items-center justify-center rounded-xl px-1 py-1.5 leading-tight whitespace-nowrap transition-all active:translate-y-[1px] ${
                      mapSubMode === 'campaign'
                        ? 'bg-[#E2EEFF]/[0.18] text-[#F5F8FF] ring-1 ring-[#FAE897]/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]'
                        : 'text-[#B6C9E8] hover:text-white'
                    }`}
                  >
                    <span className="text-[11.5px] font-semibold">Кампания</span>
                    <span
                      className={`mt-0.5 font-mono-num text-[10px] tabular-nums ${
                        mapSubMode === 'campaign' ? 'text-[#FAE897]' : 'text-[#8CA4CC]'
                      }`}
                    >
                      {progress.clearedSectors.length}/{SECTORS.length}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.uiClick();
                      if (!unlocks.endlessAndDeepRaidUnlocked) {
                        showLockedNotice(UNLOCK_MESSAGES.endlessAndDeepRaid);
                        return;
                      }
                      setMapSubMode('endless');
                    }}
                    className={`relative flex min-h-[44px] flex-col items-center justify-center rounded-xl px-1 py-1.5 leading-tight whitespace-nowrap transition-all active:translate-y-[1px] ${
                      !unlocks.endlessAndDeepRaidUnlocked
                        ? 'text-[#7C92B8]'
                        : mapSubMode === 'endless'
                          ? 'bg-[#E2EEFF]/[0.18] text-[#F5F8FF] ring-1 ring-[#FAE897]/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]'
                          : 'text-[#B6C9E8] hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-0.5 text-[11.5px] font-semibold">
                      {!unlocks.endlessAndDeepRaidUnlocked && <Lock className="h-3 w-3 shrink-0" />}
                      <span>Рубеж</span>
                    </span>
                    {!unlocks.endlessAndDeepRaidUnlocked ? (
                      <span className="mt-0.5 font-mono-num text-[10px] text-[#7C92B8]">
                        {UNLOCK_BADGES.endlessAndDeepRaid}
                      </span>
                    ) : unclaimedEndlessMilestones > 0 ? (
                      <span className="mt-0.5 font-mono-num text-[10px] font-bold text-[#FAE897]">
                        +{unclaimedEndlessMilestones}
                      </span>
                    ) : endlessProgress.bestWave > 0 ? (
                      <span
                        className={`mt-0.5 font-mono-num text-[10px] tabular-nums ${
                          mapSubMode === 'endless' ? 'text-[#38ECC8]' : 'text-[#8CA4CC]'
                        }`}
                      >
                        В.{endlessProgress.bestWave}
                      </span>
                    ) : null}
                  </button>

                  {/* Strictly between Рубеж and Рейд: Полигон Реакции */}
                  <button
                    type="button"
                    data-story-target="map-mode-reflex"
                    onClick={() => {
                      soundEngine.uiClick();
                      setMapSubMode('reflex');
                    }}
                    className={`flex min-h-[44px] flex-col items-center justify-center rounded-xl px-1 py-1.5 leading-tight whitespace-nowrap transition-all active:translate-y-[1px] ${
                      mapSubMode === 'reflex'
                        ? 'bg-[#E2EEFF]/[0.18] text-[#F5F8FF] ring-1 ring-[#38ECC8]/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]'
                        : 'text-[#B6C9E8] hover:text-white'
                    }`}
                    title={`Полигон Реакции · Испытание ${reflexNextPreview.level}`}
                  >
                    <span className="text-[11.5px] font-semibold">Полигон</span>
                    {reflexNextPreview.isDiamondMilestone ? (
                      <span className="mt-0.5 inline-flex items-center gap-0.5 font-mono-num text-[10px] font-bold text-sky-300 tabular-nums">
                        <ResourceIcon type="diamonds" size={10} />+{reflexNextPreview.reward.diamonds}
                      </span>
                    ) : (
                      <span
                        className={`mt-0.5 font-mono-num text-[10px] tabular-nums ${
                          mapSubMode === 'reflex' ? 'text-[#38ECC8]' : 'text-[#8CA4CC]'
                        }`}
                      >
                        #{reflexNextPreview.level}
                      </span>
                    )}
                  </button>

                  {(() => {
                    const raidTabUnlocked =
                      unlocks.deepRaidUnlocked ||
                      raidPreviewMode ||
                      showDeepRaidUnlockAnim ||
                      storyState.activePostEvent === 'post_30_deep_raid';
                    const raidHighlight =
                      storyState.activePostEvent === 'post_30_deep_raid' ||
                      raidPreviewSpotlightActive;
                    return (
                      <button
                        type="button"
                        data-story-target="map-mode-deep-raid"
                        onClick={() => {
                          soundEngine.uiClick();
                          if (!raidTabUnlocked) {
                            showLockedNotice(UNLOCK_MESSAGES.deepRaid);
                            return;
                          }
                          setMapSubMode('deep_raid');
                        }}
                        className={`flex min-h-[44px] flex-col items-center justify-center rounded-xl px-1 py-1.5 leading-tight whitespace-nowrap transition-all active:translate-y-[1px] ${
                          raidHighlight ? 'story-unlock-materialize' : ''
                        } ${
                          !raidTabUnlocked
                            ? 'text-[#7C92B8]'
                            : mapSubMode === 'deep_raid'
                              ? 'bg-[#E2EEFF]/[0.18] text-[#F5F8FF] ring-1 ring-violet-300/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]'
                              : 'text-[#B6C9E8] hover:text-white'
                        }`}
                      >
                        <span className="flex items-center gap-0.5 text-[11.5px] font-semibold">
                          {!raidTabUnlocked && <Lock className="h-3 w-3 shrink-0" />}
                          <span>Рейд</span>
                        </span>
                        {!raidTabUnlocked ? (
                          <span className="mt-0.5 font-mono-num text-[10px] text-[#7C92B8]">
                            {UNLOCK_BADGES.deepRaid}
                          </span>
                        ) : unclaimedDeepRaidMilestones > 0 ? (
                          <span className="mt-0.5 font-mono-num text-[10px] font-bold text-[#FAE897]">
                            +{unclaimedDeepRaidMilestones}
                          </span>
                        ) : null}
                      </button>
                    );
                  })()}
                </div>
              </div>
            )}

            {/* Active Tab Content */}
            {activeTab === 'map' && mapSubMode === 'campaign' && (
              <CampaignMap
                progress={progress}
                focusMissionId={focusMissionId}
                savedScrollTop={mapScrollTopRef.current}
                onSaveScrollTop={(top) => {
                  mapScrollTopRef.current = top;
                }}
                onSelectMission={(mission) => {
                  soundEngine.uiClick();
                  setFocusMissionId(mission.id);
                  setBriefingMission(mission);
                }}
                onOpenDailyRift={() => {
                  soundEngine.uiClick();
                  if (storyStateRef.current.activePostEvent === 'post_2_4_daily_rift') {
                    completePostEvent('post_2_4_daily_rift');
                  }
                  setShowDailyRiftBriefing(true);
                }}
                adminUnlockAll={adminUnlockAll}
                forceShowDailyRift={previewPostEventId === 'post_2_4_daily_rift'}
                storyOnboardingActive={!storyState.completed}
                cascadeRevealAct={
                  !activeMission && !storyUnlockBanner && !showSplashScreen && activeTab === 'map'
                    ? cascadeRevealAct
                    : null
                }
                onConsumeCascadeReveal={() => {
                  const finishedAct = cascadeRevealAct;
                  setCascadeRevealAct(null);
                  if (finishedAct === 1 && progressRef.current.clearedSectors.includes(1)) {
                    triggerPostEvent('post_1_4_reflex', {
                      id: 'story_post_1_4_reflex',
                      tag: 'ДОСТУП ОТКРЫТ',
                      title: 'Полигон Реакции открыт!',
                      subtitle: 'Тренировка переключения линий · Награды в Алмазах',
                      speaker: 'iskra',
                      accent: 'teal',
                      dialogue:
                        'Весь Акт 1 открыт, а вместе с ним заработал «Полигон Реакции»! Попробуй пройти 1-е испытание — за рекорды выдают Алмазы.',
                      resourceIcon: 'diamonds',
                    });
                  } else if (
                    finishedAct === 4 &&
                    progressRef.current.clearedSectors.includes(30) &&
                    !(storyStateRef.current.completedPostEvents || []).includes('post_30_deep_raid')
                  ) {
                    setRaidPreviewMode(false);
                    setShowDeepRaidUnlockAnim(true);
                  }
                }}
              />
            )}
            {activeTab === 'map' && mapSubMode === 'endless' && (
              <EndlessView
                endlessProgress={endlessProgress}
                progress={progress}
                onSelectWeapon={handleSelectWeapon}
                onEquipSkill={handleEquipSkill}
                onSelectSupportHero={handleSelectSupportHero}
                onStartEndless={handleStartEndless}
                onClaimMilestone={handleClaimEndlessMilestone}
                onResetEndless={handleResetEndlessProgress}
                adminMode={adminConfig.enabled}
                adminBattleBuild={adminBattleBuild}
                onChangeAdminBattleBuild={setAdminBattleBuild}
                onApplyAdminBattleBuildToProfile={handleApplyAdminBattleBuildToProfile}
              />
            )}
            {activeTab === 'map' && mapSubMode === 'reflex' && (
              <ReflexPolygonView
                progress={progress}
                initialSelectedLevel={lastReflexLevel}
                onStartTrial={(level) => {
                  if (storyStateRef.current.activePostEvent === 'post_1_4_reflex') {
                    completePostEvent('post_1_4_reflex');
                  }
                  setActiveReflexConfigOverride(null);
                  setLastReflexLevel(level);
                  setActiveReflexLevel(level);
                }}
                onStartSpecialTrial={(cfg) => {
                  setActiveReflexConfigOverride(cfg);
                  setActiveReflexLevel(cfg.level);
                }}
                adminMode={adminConfig.enabled}
                adminUnlockAll={adminConfig.enabled && adminConfig.unlockAllContent}
                adminBattleBuild={adminBattleBuild}
                onChangeAdminBattleBuild={setAdminBattleBuild}
                onApplyAdminBattleBuildToProfile={handleApplyAdminBattleBuildToProfile}
              />
            )}
            {activeTab === 'map' && mapSubMode === 'deep_raid' && (
              <DeepRaidView
                progress={progress}
                onSelectWeapon={handleSelectWeapon}
                onEquipSkill={handleEquipSkill}
                onSelectSupportHero={handleSelectSupportHero}
                onStartDeepRaid={handleStartDeepRaid}
                onStartTutorialRaid={handleStartTutorialDeepRaid}
                storyRaidTutorial={
                  storyState.activePostEvent === 'post_30_deep_raid' ||
                  raidPreviewSpotlightActive
                }
                onClaimRatingMilestone={handleClaimDeepRaidMilestone}
                adminMode={adminConfig.enabled}
                adminUnlockAll={adminConfig.enabled && adminConfig.unlockAllContent}
                adminBattleBuild={adminBattleBuild}
                onChangeAdminBattleBuild={setAdminBattleBuild}
                onApplyAdminBattleBuildToProfile={handleApplyAdminBattleBuildToProfile}
              />
            )}
            {activeTab === 'base' && (
              <BaseView
                progress={progress}
                focusStructureDefId={baseFocusStructure}
                onConsumeFocusStructure={() => setBaseFocusStructure(null)}
                onPlaceStructure={handlePlaceStructure}
                onMoveStructure={handleMoveStructure}
                onUpgradeStructure={handleUpgradeStructure}
                onUpgradeAllWallsOfLevel={handleUpgradeAllWallsOfLevel}
                onSpeedupStructure={handleSpeedupStructure}
                onPlasmaBoostStructure={handlePlasmaBoostStructure}
                onCancelStructure={handleCancelStructure}
                onRemoveStructure={handleRemoveStructure}
                onSpecializeStructure={handleSpecializeStructure}
                onUnlockBuildingMastery={handleUnlockBuildingMastery}
                onCycleTurretPriority={handleCycleTurretPriority}
                onCollectResource={handleCollectResource}
                onCollectAllResources={handleCollectAllResources}
                onConvertAlloyToPlasma={handleConvertAlloyToPlasma}
                onExpandPerimeter={handleExpandPerimeter}
                onResetBaseLayout={handleResetBaseLayout}
                onClaimOnboarding={handleClaimOnboarding}
                onStartExpedition={handleStartExpedition}
                onClaimExpedition={handleClaimExpedition}
                onClaimAllExpeditions={handleClaimAllExpeditions}
                onCraftConsumable={handleCraftConsumable}
                onSelectBaseDefenseUlt={handleSelectBaseDefenseUlt}
                onSynthesizeSkill={handleSynthesizeSkill}
                onUpgradeSkill={handleUpgradeSkill}
                onEquipSkill={handleEquipSkill}
                onSelectSupportHero={handleSelectSupportHero}
                onConvertSurplus={handleConvertSurplus}
                onUpgradeTechProtocol={handleUpgradeTechProtocol}
                onUpgradeGarrison={handleUpgradeGarrison}
                onStartBaseSiege={handleStartBaseSiege}
                onApplyBaseLayout={handleApplyBaseLayoutPreset}
                onSubTabChange={setBaseSubTab}
                onLockedNotice={showLockedNotice}
                adminMode={adminConfig.enabled}
                adminFreeBuild={adminConfig.enabled && adminConfig.freeBuild}
                adminUnlockAll={adminConfig.enabled && adminConfig.unlockAllContent}
                adminBattleBuild={adminBattleBuild}
                onChangeAdminBattleBuild={setAdminBattleBuild}
                onApplyAdminBattleBuildToProfile={handleApplyAdminBattleBuildToProfile}
                onAdminSetStructureLevel={handleAdminSetStructureLevel}
                onAdminFinishStructure={handleAdminFinishStructure}
                onAdminToggleMastery={handleAdminToggleMastery}
                storyForceUnlockSiege={storyForceUnlockSiege}
                onBuildModeChange={setBaseBuildModeOpen}
                storyBuildTarget={activeStoryBuildTarget}
              />
            )}
            {activeTab === 'hero' && (
              <HeroUpgrades
                progress={progress}
                endlessBestWave={endlessProgress.bestWave}
                onBuyUpgrade={handleBuyMetaUpgrade}
                onSelectWeapon={handleSelectWeapon}
                onUpgradeDiamondWeapon={handleUpgradeDiamondWeapon}
                onGoToForge={handleGoToForge}
                onGoToBossSector={handleGoToBossSector}
                onEquipSkill={handleEquipSkill}
                onUpgradeSkill={handleUpgradeSkill}
                onSynthesizeSkill={handleSynthesizeSkill}
                onChangeCommanderName={handleChangeCommanderName}
                onSelectSkin={handleSelectSkin}
                onSelectTitle={handleSelectTitle}
                onSelectSupportHero={handleSelectSupportHero}
                onExportSave={handleExportSave}
                onImportSave={handleImportSave}
                onSubTabChange={setHeroSubTab}
                onLockedNotice={showLockedNotice}
                adminUnlockAll={adminUnlockAll}
                onOpenDiamondShop={() => setShowDiamondShop(true)}
              />
            )}
            {activeTab === 'quests' && (
              <QuestsView
                progress={progress}
                endlessProgress={endlessProgress}
                onClaimMission100={handleClaimMission100}
                onClaimAllMissions100={handleClaimAllMissions100}
                onClaimAchievement={handleClaimAchievement}
                onClaimAllAchievements={handleClaimAllAchievements}
                onClaimDailyQuest={handleClaimDailyQuest}
                onClaimDailyBonus={handleClaimDailyBonus}
                onOpenLoginStreak={() => setShowLoginStreakModal(true)}
                onSelectSkin={handleSelectSkin}
                onSelectTitle={handleSelectTitle}
              />
            )}

            {/* Bottom Navigation Bar (progressively revealed during Story Onboarding) */}
            {isBottomNavVisibleInOnboarding(storyState, adminUnlockAll) && (() => {
              const showMap = isTabVisibleInOnboarding('map', storyState, adminUnlockAll);
              const showBase = isTabVisibleInOnboarding('base', storyState, adminUnlockAll);
              const showHero = isTabVisibleInOnboarding('hero', storyState, adminUnlockAll);
              const showQuests = isTabVisibleInOnboarding('quests', storyState, adminUnlockAll);
              const visibleCount = [showMap, showBase, showHero, showQuests].filter(Boolean).length;
              const gridColsClass =
                visibleCount <= 1
                  ? 'grid-cols-1'
                  : visibleCount === 2
                    ? 'grid-cols-2'
                    : visibleCount === 3
                      ? 'grid-cols-3'
                      : 'grid-cols-4';
              return (
            <div className="shrink-0 px-2.5 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
            <nav
              aria-label="Основная навигация"
              className={`obs-chrome-nav grid ${gridColsClass} gap-1 rounded-[20px] p-1`}
            >
              {showMap && (
              <button
                type="button"
                data-story-target="nav-map"
                onClick={() => {
                  soundEngine.uiClick();
                  setActiveTab('map');
                }}
                className={`story-tab-slide relative flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-2xl transition-all whitespace-nowrap active:translate-y-[1px] ${
                  activeTab === 'map'
                    ? 'bg-[#FAE897]/[0.16] text-[#FAE897] ring-1 ring-[#FAE897]/40'
                    : 'text-[#B6C9E8] hover:text-white'
                }`}
              >
                <div className="relative inline-flex items-center justify-center overflow-visible px-2.5">
                  <MapIcon className="h-[18px] w-[18px]" />
                  {unlocks.endlessAndDeepRaidUnlocked &&
                    (unclaimedEndlessMilestones > 0 || unclaimedDeepRaidMilestones > 0) && (
                      <span
                        className="absolute right-1 -top-1 h-2 w-2 rounded-full bg-amber-400 ring-2 ring-[#0F1930]"
                        aria-label="Доступна награда рубежа или рейда"
                      />
                    )}
                </div>
                <span className="text-[11px] font-semibold tracking-tight">Карта</span>
              </button>
              )}

              {showBase && (
              <button
                type="button"
                data-tutorial-target="nav-base"
                onClick={() => {
                  soundEngine.uiClick();
                  if (!unlocks.baseUnlocked) {
                    showLockedNotice(UNLOCK_MESSAGES.base);
                    return;
                  }
                  setActiveTab('base');
                }}
                title={unlocks.baseUnlocked ? 'База' : `База · ${UNLOCK_BADGES.base}`}
                className={`story-tab-slide relative flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-2xl transition-all whitespace-nowrap active:translate-y-[1px] ${
                  !unlocks.baseUnlocked
                    ? 'text-[#7C92B8]'
                    : activeTab === 'base'
                      ? 'bg-[#FAE897]/[0.16] text-[#FAE897] ring-1 ring-[#FAE897]/40'
                      : 'text-[#B6C9E8] hover:text-white'
                }`}
              >
                <div className="relative inline-flex items-center justify-center overflow-visible px-2.5">
                  {unlocks.baseUnlocked ? (
                    <Building2 className="h-[18px] w-[18px]" />
                  ) : (
                    <Lock className="h-[17px] w-[17px]" />
                  )}
                  {unlocks.baseUnlocked &&
                    unlocks.labCraftExpeditionsUnlocked &&
                    readyExpeditionsCount > 0 && (
                      <span
                        className="absolute right-0 -top-1 rounded-full bg-emerald-400 px-1.5 font-mono-num text-[10px] font-extrabold leading-tight text-slate-950 ring-2 ring-[#0F1930]"
                        aria-label="Готовы экспедиции"
                      >
                        {readyExpeditionsCount}
                      </span>
                    )}
                </div>
                <span className="text-[11px] font-semibold tracking-tight">
                  {unlocks.baseUnlocked ? 'База' : UNLOCK_BADGES.base}
                </span>
              </button>
              )}

              {showHero && (
              <button
                type="button"
                data-tutorial-target="nav-hero"
                onClick={() => {
                  soundEngine.uiClick();
                  setActiveTab('hero');
                }}
                className={`story-tab-slide relative flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-2xl transition-all whitespace-nowrap active:translate-y-[1px] ${
                  activeTab === 'hero'
                    ? 'bg-[#FAE897]/[0.16] text-[#FAE897] ring-1 ring-[#FAE897]/40'
                    : 'text-[#B6C9E8] hover:text-white'
                }`}
              >
                <Shield className="h-[18px] w-[18px]" />
                <span className="text-[11px] font-semibold tracking-tight">Герой</span>
              </button>
              )}

              {showQuests && (
              <button
                type="button"
                data-story-target="nav-quests"
                onClick={() => {
                  soundEngine.uiClick();
                  setProgress((prev) => {
                    const synced = syncDailyQuests(prev.dailyQuests);
                    if (synced.dateKey === prev.dailyQuests.dateKey) return prev;
                    return { ...prev, dailyQuests: synced };
                  });
                  setActiveTab('quests');
                }}
                className={`story-tab-slide relative flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-2xl transition-all whitespace-nowrap active:translate-y-[1px] ${
                  activeTab === 'quests'
                    ? 'bg-[#FAE897]/[0.16] text-[#FAE897] ring-1 ring-[#FAE897]/40'
                    : 'text-[#B6C9E8] hover:text-white'
                }`}
              >
                <div className="relative inline-flex items-center justify-center overflow-visible px-3">
                  <Trophy className="h-[18px] w-[18px]" />
                  {totalQuestsBadge > 0 && (
                    <span
                      className="absolute right-0 -top-1 rounded-full bg-amber-400 px-1.5 font-mono-num text-[10px] font-extrabold leading-tight text-slate-950 ring-2 ring-[#0F1930]"
                      aria-label="Доступны награды"
                    >
                      {totalQuestsBadge}
                    </span>
                  )}
                </div>
                <span className="text-[11px] font-semibold tracking-tight">Задания</span>
              </button>
              )}
            </nav>
            </div>
              );
            })()}

            {/* Offline Mode Indicator */}
            <OfflineIndicator />

            {/* Locked Feature Notice Toast */}
            {lockedNotice && (
              <div className="pointer-events-none absolute inset-x-3 bottom-[68px] z-40 flex justify-center">
                <div className="flex items-center gap-2 rounded-xl border border-amber-400/50 bg-[#10182B]/95 px-3 py-2 text-xs font-medium text-amber-100 shadow-xl backdrop-blur-md">
                  <Lock className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                  <span>{lockedNotice}</span>
                </div>
              </div>
            )}

            {/* Interactive Iskra Spotlight Onboarding Overlay (legacy, active only after Story Onboarding) */}
            <TutorialOverlay
              hint={storyState.completed ? activeMenuTutorialHint : null}
              onSkip={handleSkipTutorial}
              onAcknowledge={handleAcknowledgeTutorialHint}
            />

            {/* Scripted Story Onboarding Overlay (Phase 0 Cinematic, Holo Banners, Hard Spotlight) */}
            <StoryOnboardingOverlay
              showIntroCinematic={
                !showSplashScreen &&
                !adminUnlockAll &&
                storyState.step === 'intro_cinematic' &&
                !activeMission &&
                !activeBaseDefense &&
                activeReflexLevel === null
              }
              onFinishIntroCinematic={() => {
                soundEngine.uiClick();
                updateStoryState((prev) => ({
                  ...prev,
                  step: 'combat_1_1',
                }));
                setFocusMissionId(MISSIONS[0].id);
                setActiveMission(MISSIONS[0]);
              }}
              showDeepRaidUnlockAnim={
                !showSplashScreen &&
                !activeMission &&
                !activeBaseDefense &&
                activeReflexLevel === null &&
                showDeepRaidUnlockAnim
              }
              onFinishDeepRaidUnlockAnim={() => {
                setShowDeepRaidUnlockAnim(false);
                setActiveTab('map');
                setMapSubMode('campaign');
                if (raidPreviewMode) {
                  setRaidPreviewSpotlightActive(true);
                } else {
                  triggerPostEvent('post_30_deep_raid');
                }
              }}
              unlockBanner={!showSplashScreen && !activeMission && !activeBaseDefense ? storyUnlockBanner : null}
              onDismissUnlockBanner={() => {
                soundEngine.uiClick();
                setStoryUnlockBanner(null);
              }}
              spotlight={storyMenuSpotlight}
              onSpotlightAction={() => {
                soundEngine.uiClick();
                const step = storyStateRef.current.step;
                const postEv = storyStateRef.current.activePostEvent;
                if (step === 'base_collect_alloy') {
                  updateStoryState((prev) => ({ ...prev, step: 'base_build_turret' }));
                } else if (step === 'after_1_3_quests_unlock') {
                  updateStoryState((prev) => ({
                    ...prev,
                    step: 'before_1_4_boss_intro',
                    lastRevealedMissionIndex: Math.max(prev.lastRevealedMissionIndex, 3),
                  }));
                  setStoryUnlockBanner({
                    id: 'story_boss_1_4_intro',
                    tag: 'ПЕРЕХВАТ РОЯ',
                    title: 'Командир Сектора 1 на подходе!',
                    subtitle: 'Финал Сектора 1 · Уровень 4 (Босс)',
                    speaker: 'swarm',
                    accent: 'crimson',
                    dialogue:
                      '«Назойливый страж... Я лично сотру твой аванпост в пыль. Приготовься к полному штурму!»',
                    secondaryDialogue:
                      'Искра: Возвращайся на «Карту» и запускай Уровень 4 — пора сломать командный узел Роя в этом секторе!',
                  });
                } else if (postEv === 'post_3_4_skill_synth') {
                  completePostEvent('post_3_4_skill_synth', 'post_3_4_skill_upgrade');
                } else if (postEv === 'post_3_4_skill_upgrade') {
                  completePostEvent('post_3_4_skill_upgrade');
                }
              }}
              onDismissSpotlightLater={() => {
                if (raidPreviewSpotlightActive) {
                  setRaidPreviewSpotlightActive(false);
                  setRaidPreviewMode(false);
                  return;
                }
                if (previewPostEventId) {
                  setPreviewPostEventId(null);
                  return;
                }
                const postEv = storyStateRef.current.activePostEvent;
                if (postEv) {
                  completePostEvent(postEv);
                }
              }}
            />

            {/* Pre-Mission Briefing Modal */}
            {briefingMission && (
              <BriefingModal
                mission={briefingMission}
                previousStars={progress.missionStars[briefingMission.id] || 0}
                progress={progress}
                onSelectWeapon={handleSelectWeapon}
                onEquipSkill={handleEquipSkill}
                onSelectSupportHero={handleSelectSupportHero}
                onClose={() => {
                  soundEngine.uiClick();
                  setBriefingMission(null);
                }}
                onStart={() => {
                  soundEngine.uiClick();
                  const target: MissionConfig = briefingMission;
                  setFocusMissionId(target.id);
                  mapScrollTopRef.current = null;
                  setBriefingMission(null);
                  if (
                    target.id === '1-2' &&
                    storyStateRef.current.step === 'return_map_level_2'
                  ) {
                    updateStoryState((prev) => ({
                      ...prev,
                      step: 'combat_1_2_blitz',
                    }));
                  }
                  setActiveMission(target);
                }}
                adminMode={adminConfig.enabled}
                adminBattleBuild={adminBattleBuild}
                onChangeAdminBattleBuild={setAdminBattleBuild}
                onApplyAdminBattleBuildToProfile={handleApplyAdminBattleBuildToProfile}
              />
            )}

            {/* Daily Rift Briefing Modal */}
            {showDailyRiftBriefing && (
              <DailyRiftBriefingModal
                progress={progress}
                onClose={() => {
                  soundEngine.uiClick();
                  setShowDailyRiftBriefing(false);
                }}
                onLaunchDailyRift={(riftMission) => {
                  soundEngine.uiClick();
                  setShowDailyRiftBriefing(false);
                  setActiveMission(riftMission);
                }}
                adminMode={adminConfig.enabled}
                adminPrimaryOverride={adminConfig.customDailyRiftPrimary}
                adminTacticalOverride={adminConfig.customDailyRiftTactical}
                adminBattleBuild={adminBattleBuild}
                onChangeAdminBattleBuild={setAdminBattleBuild}
                onApplyAdminBattleBuildToProfile={handleApplyAdminBattleBuildToProfile}
              />
            )}

            {/* Newly Unlocked Weapon Reward Modal (Weapon Forge Lv. 1–10) */}
            {weaponUnlockPopup && (
              <WeaponUnlockModal
                weaponId={weaponUnlockPopup.weaponId}
                sourceSubtitle={weaponUnlockPopup.sourceSubtitle}
                isEquipped={progress.selectedWeapon === weaponUnlockPopup.weaponId}
                baseAttackDamage={Math.round(18 * (1 + progress.metaUpgrades.attack * 0.14))}
                onEquipNow={handleSelectWeapon}
                onClose={() => setWeaponUnlockPopup(null)}
              />
            )}

            {/* Audio & Game Settings Modal */}
            {showSettings && (
              <div
                className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/82 p-4 backdrop-blur-xs"
                onClick={() => {
                  soundEngine.uiClick();
                  setShowSettings(false);
                }}
              >
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-label="Настройки"
                  className="obs-chrome-nav max-h-[90dvh] w-full max-w-[360px] overflow-y-auto custom-scroll rounded-2xl border border-[#E2EEFF]/20 p-4 shadow-2xl"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="mb-3.5 flex items-center justify-between">
                    <div>
                      <h3 className="font-display text-sm font-semibold text-[#F4F8FF]">
                        Настройки
                      </h3>
                      <p className="mt-0.5 text-[11px] text-[#9BB0D4]">
                        Звук, графика и облачная синхронизация
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.uiClick();
                        setShowSettings(false);
                      }}
                      aria-label="Закрыть настройки"
                      className="obs-btn-secondary !min-h-[40px] flex h-10 w-10 shrink-0 items-center justify-center rounded-lg"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Карточка «Об игре» с официальной аватаркой (7 быстрых тапов — Режим Админа) */}
                  <div
                    onClick={handleAdminLogoTap}
                    className="obs-card mb-3.5 cursor-pointer select-none rounded-2xl border-[#38BDF8]/30 p-3"
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl border border-cyan-400/40 bg-[#050810] shadow-[0_0_18px_rgba(34,211,238,0.24)]">
                        <img
                          src={`${import.meta.env.BASE_URL}app-icon.png`}
                          alt="Обложка игры Рубеж: Хроники Разлома"
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-micro font-semibold uppercase tracking-wider text-cyan-300">
                            Об игре
                          </span>
                          <span className="rounded border border-cyan-400/35 bg-cyan-500/10 px-1.5 py-px font-mono-num text-micro font-semibold text-cyan-200">
                            v{APP_VERSION}
                          </span>
                          {adminConfig.enabled && (
                            <span className="rounded border border-fuchsia-400/50 bg-fuchsia-500/20 px-1.5 py-px text-micro font-extrabold text-fuchsia-200">
                              АДМИН
                            </span>
                          )}
                        </div>
                        <div className="font-display mt-0.5 text-label font-bold tracking-wide text-slate-100">
                          Рубеж: Хроники Разлома
                        </div>
                        <p className="mt-0.5 text-micro leading-snug text-slate-400">
                          Тактическая научно-фантастическая оборона мобильного ядра «Бастион» и штурм Разлома.
                        </p>
                      </div>
                    </div>
                    {showAdminCodeInput && !adminConfig.enabled && (
                      <div
                        className="mt-2.5 flex items-center gap-1.5 border-t border-white/10 pt-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="password"
                          inputMode="numeric"
                          placeholder="Код разработчика..."
                          value={adminCodeInput}
                          onChange={(e) => setAdminCodeInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleAdminCodeSubmit();
                          }}
                          className="flex-1 rounded-lg border border-fuchsia-400/35 bg-slate-950/90 px-2 py-1 font-mono-num text-xs text-fuchsia-100 outline-none focus:border-fuchsia-400"
                        />
                        <button
                          type="button"
                          onClick={handleAdminCodeSubmit}
                          className="min-h-[40px] rounded-lg bg-fuchsia-500 px-3 py-1 text-label font-bold text-slate-950 active:scale-95"
                        >
                          ОК
                        </button>
                      </div>
                    )}
                    {adminConfig.enabled && (
                      <div
                        className="mt-2.5 flex items-center gap-1.5 border-t border-fuchsia-500/25 pt-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.uiClick();
                            setShowSettings(false);
                            setAdminPanelOpen(true);
                          }}
                          className="flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-fuchsia-400/50 bg-fuchsia-500/20 py-1.5 text-label font-bold text-fuchsia-100 active:scale-95"
                        >
                          <Wrench className="h-3.5 w-3.5 text-fuchsia-300" />
                          <span>Открыть Панель Админа</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Кнопка повторного показа обучающих подсказок */}
                  <div className="obs-card mb-3.5 rounded-2xl border-[#38ECC8]/25 p-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.uiClick();
                        resetAllOnboardingGuides();
                        setGuidesResetNotice(true);
                        window.setTimeout(() => setGuidesResetNotice(false), 3000);
                      }}
                      className="obs-btn-secondary !min-h-[40px] flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold !text-[#9FFAE6]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>
                        {guidesResetNotice
                          ? 'Подсказки сброшены — появятся при входе в режимы!'
                          : 'Показать обучающие подсказки заново'}
                      </span>
                    </button>
                  </div>

                  <AudioSettingsPanel
                    muted={progress.muted}
                    musicVolume={progress.musicVolume}
                    sfxVolume={progress.sfxVolume}
                    musicTheme={progress.musicTheme}
                    hapticsEnabled={progress.hapticsEnabled}
                    performanceMode={progress.performanceMode}
                    onToggleMute={handleToggleMute}
                    onChangeMusicVolume={handleChangeMusicVolume}
                    onChangeSfxVolume={handleChangeSfxVolume}
                    onChangeMusicTheme={handleChangeMusicTheme}
                    onToggleHaptics={handleToggleHaptics}
                    onTogglePerformanceMode={handleTogglePerformanceMode}
                  />

                  <CloudAccountPanel
                    userEmail={cloudUser?.email ?? null}
                    syncStatus={cloudSyncStatus}
                    lastSyncedAt={lastCloudSyncAt}
                    syncError={cloudSyncError}
                    onManualUpload={async () => {
                      if (cloudUser) {
                        await performCloudUpload(cloudUser.uid, { force: true, showToast: true });
                      }
                    }}
                    onManualDownload={async () => {
                      if (cloudUser) {
                        await performCloudDownload(cloudUser.uid, { showToast: true });
                      }
                    }}
                    onPostRegister={handleCloudPostRegister}
                    onPostLogin={handleCloudPostLogin}
                  />

                  <UpdateCheckerPanel
                    checking={updateChecking}
                    result={updateResult}
                    onCheckNow={handleCheckForUpdates}
                  />

                  <div className="mt-4 flex flex-col gap-2">
                    <PWAInstallButton variant="full" />

                    <button
                      type="button"
                      onClick={handleReplayTutorial}
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/90 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-amber-400/50 hover:text-amber-300 active:scale-[0.98]"
                    >
                      <RotateCcw className="h-3.5 w-3.5 text-amber-400" />
                      Повторить обучение
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.uiClick();
                        setDiagnosticResults(runBalanceDiagnostics());
                        setShowDiagnostics(true);
                      }}
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/90 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-teal-400/50 hover:text-teal-300 active:scale-[0.98]"
                    >
                      <Activity className="h-3.5 w-3.5 text-teal-400" />
                      Диагностика баланса
                    </button>

                    {/* Сброс прогресса — только в Настройках с двухэтапным подтверждением */}
                    <div className="mt-1 rounded-xl border border-rose-500/25 bg-rose-950/15 p-2.5">
                      {settingsResetStep === 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.uiClick();
                            setSettingsResetConfirmed(false);
                            setSettingsResetStep(1);
                          }}
                          className="flex w-full items-center justify-center gap-2 rounded-lg border border-rose-500/35 bg-rose-950/35 py-2 text-xs font-semibold text-rose-300 transition-colors hover:border-rose-400/60 hover:text-rose-200 active:scale-[0.98]"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>Сбросить прогресс</span>
                        </button>
                      )}

                      {settingsResetStep === 1 && (
                        <div className="space-y-2">
                          <div className="text-xs font-bold text-rose-200">
                            Подтверждение 1 из 2: Сбросить весь прогресс?
                          </div>
                          <p className="text-[11px] leading-snug text-slate-300">
                            Будут безвозвратно удалены все пройденные уровни Кампании, постройки Базы,
                            оружие, навыки, ресурсы и рекорды.
                          </p>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.uiClick();
                                setSettingsResetStep(0);
                                setSettingsResetConfirmed(false);
                              }}
                              className="rounded-lg border border-slate-700 bg-slate-900 py-1.5 text-xs font-semibold text-slate-200"
                            >
                              Отмена
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.uiClick();
                                setSettingsResetConfirmed(false);
                                setSettingsResetStep(2);
                              }}
                              className="rounded-lg border border-rose-400/60 bg-rose-500/25 py-1.5 text-xs font-bold text-rose-100 active:scale-[0.98]"
                            >
                              Продолжить
                            </button>
                          </div>
                        </div>
                      )}

                      {settingsResetStep === 2 && (
                        <div className="space-y-2.5">
                          <div className="text-xs font-extrabold text-rose-300">
                            Подтверждение 2 из 2: Финальное предупреждение
                          </div>
                          <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-rose-500/30 bg-slate-950/75 p-2 text-[11px] leading-snug text-slate-200">
                            <input
                              type="checkbox"
                              checked={settingsResetConfirmed}
                              onChange={(e) => setSettingsResetConfirmed(e.target.checked)}
                              className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-rose-500"
                            />
                            <span>
                              Я понимаю, что восстановить удалённый прогресс будет невозможно.
                            </span>
                          </label>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.uiClick();
                                setSettingsResetStep(0);
                                setSettingsResetConfirmed(false);
                              }}
                              className="rounded-lg border border-slate-700 bg-slate-900 py-1.5 text-xs font-semibold text-slate-200"
                            >
                              Отмена
                            </button>
                            <button
                              type="button"
                              disabled={!settingsResetConfirmed}
                              onClick={() => {
                                handleResetProgress();
                                setSettingsResetStep(0);
                                setSettingsResetConfirmed(false);
                                setShowSettings(false);
                              }}
                              className={`rounded-lg py-1.5 text-xs font-bold transition-all ${
                                settingsResetConfirmed
                                  ? 'bg-rose-500 text-white active:scale-[0.98]'
                                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                              }`}
                            >
                              Удалить всё
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.uiClick();
                        setSettingsResetStep(0);
                        setSettingsResetConfirmed(false);
                        setShowSettings(false);
                      }}
                      className="w-full rounded-xl bg-teal-400 py-2.5 text-sm font-semibold text-slate-950 transition-transform active:scale-[0.98]"
                    >
                      Готово
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Cloud Save Conflict Modal (Cross-Device Sync) */}
            {cloudConflict && (
              <CloudConflictModal
                cloudSummary={cloudConflict.cloudRecord.summary}
                localSummary={cloudConflict.localSummary}
                busy={cloudConflictBusy}
                onUseCloud={handleResolveUseCloud}
                onUseLocal={handleResolveUseLocal}
              />
            )}

            {/* Balance Diagnostics Modal */}
            {showDiagnostics && (
              <div
                className="absolute inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-xs"
                onClick={() => {
                  soundEngine.uiClick();
                  setShowDiagnostics(false);
                }}
              >
                <div
                  className="flex max-h-[86vh] w-full max-w-[380px] flex-col rounded-2xl border border-slate-700/80 bg-[#0C1322] p-4 shadow-2xl"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <div>
                      <h3 className="flex items-center gap-1.5 font-display text-sm font-semibold text-slate-100">
                        <Activity className="h-4 w-4 text-teal-400" />
                        Диагностика баланса
                      </h3>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        Математическая проверка кривых ДПС, КД, кампании, МВт и осады
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.uiClick();
                        setShowDiagnostics(false);
                      }}
                      aria-label="Закрыть диагностику"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-100"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="flex-1 space-y-2.5 overflow-y-auto custom-scroll pr-0.5">
                    {(diagnosticResults ?? runBalanceDiagnostics()).map((item) => {
                      const isOk = item.status === 'ok';
                      const isWarn = item.status === 'warn';
                      const badgeCls = isOk
                        ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                        : isWarn
                          ? 'border-amber-500/35 bg-amber-500/10 text-amber-300'
                          : 'border-rose-500/35 bg-rose-500/10 text-rose-300';
                      const StatusIcon = isOk ? CheckCircle2 : isWarn ? AlertTriangle : XCircle;
                      const statusText = isOk ? 'НОРМА' : isWarn ? 'ВНИМАНИЕ' : 'СБОЙ';

                      return (
                        <div
                          key={item.id}
                          className="rounded-xl border border-slate-800/90 bg-slate-900/70 p-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-100">
                              {item.title}
                            </span>
                            <span
                              className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-bold tracking-wide ${badgeCls}`}
                            >
                              <StatusIcon className="h-3 w-3" />
                              {statusText}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] leading-snug text-slate-300">
                            {item.summary}
                          </p>
                          <ul className="mt-1.5 space-y-0.5 border-t border-slate-800/80 pt-1.5">
                            {item.metrics.map((m, idx) => (
                              <li
                                key={idx}
                                className="text-[11px] leading-tight text-slate-400"
                              >
                                • {m}
                              </li>
                            ))}
                          </ul>
                        </div>
                      );
                    })}
                  </div>

                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.uiClick();
                        setDiagnosticResults(runBalanceDiagnostics());
                      }}
                      className="flex-1 rounded-xl border border-slate-700 bg-slate-900 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-teal-400/50 active:scale-[0.98]"
                    >
                      Обновить
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.uiClick();
                        setShowDiagnostics(false);
                      }}
                      className="flex-1 rounded-xl bg-teal-400 py-2 text-xs font-semibold text-slate-950 transition-transform active:scale-[0.98]"
                    >
                      Закрыть
                    </button>
                  </div>
                </div>
              </div>
            )}

            {showDiamondShop && (
              <DiamondShopModal
                progress={progress}
                onBuyWeapon={handleBuyDiamondWeapon}
                onEquipWeapon={handleSelectWeapon}
                onUpgradeWeapon={handleUpgradeDiamondWeapon}
                onBuySkin={handleBuyDiamondSkin}
                onEquipSkin={handleSelectSkin}
                onClose={() => setShowDiamondShop(false)}
              />
            )}

            {showLoginStreakModal && (
              <LoginStreakModal
                progress={progress}
                onClaimDailyGift={handleClaimDailyLoginGift}
                onClaimMilestone={handleClaimLoginStreakMilestone}
                onClose={() => setShowLoginStreakModal(false)}
              />
            )}

            {retroDiamondsPopup > 0 && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-sm">
                <div className="w-full max-w-[360px] rounded-2xl border border-sky-400/50 bg-gradient-to-b from-[#0E1830] to-[#0A1020] p-5 text-center shadow-[0_0_40px_rgba(56,189,248,0.22)]">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-sky-400/50 bg-sky-500/15">
                    <ResourceIcon type="diamonds" size={30} />
                  </div>
                  <h3 className="font-display mt-3 text-base font-bold text-slate-50">
                    Награда за пройденных Боссов!
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-300">
                    Начислена награда за пройденных Боссов:{' '}
                    <strong className="inline-flex items-center gap-1 align-middle font-mono-num text-sm text-sky-300 tabular-nums">
                      <ResourceIcon type="diamonds" size={14} />+{retroDiamondsPopup} Алмазов
                    </strong>
                    !
                  </p>
                  <p className="mt-1.5 text-[11px] text-slate-400">
                    Постройте Шахту алмазов на Базе или загляните в Алмазный магазин за элитным оружием и скинами.
                  </p>
                  <div className="mt-4 flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.uiClick();
                        setRetroDiamondsPopup(0);
                        setShowDiamondShop(true);
                      }}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-sky-400/45 bg-sky-500/15 py-2.5 text-xs font-bold text-sky-200 active:scale-95"
                    >
                      <ResourceIcon type="diamonds" size={13} />
                      <span>В магазин</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.victory();
                        setRetroDiamondsPopup(0);
                      }}
                      className="flex-1 rounded-xl bg-gradient-to-r from-sky-400 to-violet-400 py-2.5 text-xs font-bold text-slate-950 active:scale-95"
                    >
                      Отлично!
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
        <OnboardingTipModal
          guideId={activeMenuGuide}
          onClose={() => {
            if (activeMenuGuide === 'base_ult_lab') {
              markUltLabTutorialSeen();
            }
            setActiveMenuGuide(null);
          }}
        />
        {adminConfig.enabled && adminPanelOpen && (
          <AdminPanel
            config={adminConfig}
            progress={progress}
            backupSavedAt={adminBackupSavedAt}
            onClose={() => setAdminPanelOpen(false)}
            handlers={adminPanelHandlers}
          />
        )}
      </main>
    </div>
  );
}
