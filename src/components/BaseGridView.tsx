import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  getBuildingSpriteUrl,
  getBuildingVisualTier,
  getBuildingVisualTierMeta,
  hasBuildingSprite,
  onBuildingSpriteLoaded,
  preloadBuildingSprites,
} from '../render/buildingSprites';
import { preloadHeroSprites } from '../render/heroSprites';
import {
  ArrowRightLeft,
  ArrowUpCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Crosshair,
  Expand,
  FastForward,
  Flame,
  Lock,
  Move,
  Plus,
  RotateCcw,
  Shield,
  Sparkles,
  Trash2,
  Wrench,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { pluralizeRu } from '../utils/pluralize';
import { ResourceIcon } from './ResourceIcon';
import {
  ALLOY_TO_PLASMA_COST,
  ALLOY_TO_PLASMA_YIELD,
  BUILD_CATALOG_TABS,
  BuildCatalogTabId,
  EXPANSION_STAGES,
  GRID_SIZE,
  GRID_STRUCTURES,
  HERO_SYNERGIES,
  ONBOARDING_TASKS,
  computeCollectorStates,
  computeGridResourceYields,
  findFreeSpotAroundCenter,
  formatAutonomyHours,
  formatBuildTimeLabel,
  formatCollectorTimeToFull,
  formatDuration,
  formatDurationShort,
  getActiveBuildersCount,
  getBuildTimeSeconds,
  getCancelRefund,
  getCatalogTabForCategory,
  getCollectorAutonomyHours,
  getCollectorBonusesForItem,
  getCollectorHourlyProduction,
  getCollectorStorageCapacity,
  getCommandCenterBaseStorage,
  getGridBuildCost,
  getGridEnergyStats,
  getGridStructureById,
  getGridUpgradeCost,
  getHqUpgradePreview,
  getItemAtCell,
  getItemRemainingConstructionSec,
  getMaxBuilderSlots,
  getMaxCountForHQ,
  getResourceStorageCaps,
  getSpeedupCrystalCost,
  getStorageBuildingCapacity,
  getStructureMaxCount,
  getStructureUnlockHint,
  getUnlockCcLevel,
  getUnlockedBounds,
  isAreaFree,
  isCollectorBuildingId,
  isItemUnderConstruction,
  resetBaseGridWithRefund,
  resolveSelectedSupportHero,
} from '../data/baseGridConfig';
import { getForgeWeapons, getWeaponPowerStats } from '../data/campaign';
import {
  BaseConstructionRenderState,
  drawBaseOutpostTerrain,
  drawBaseStructureCanvas,
  drawCitadelHeroUnit,
  drawCollectorResourceBubble,
  drawConstructionTimerPlate,
} from '../render/baseBuildingsRenderer';
import {
  BaseGridItem,
  GridCategory,
  GridStructureDef,
  GridStructureId,
  PlayerProgress,
  SupportHeroKind,
  TurretFirePriority,
} from '../types/game';
import {
  computePendingDiamondMineYield,
  getDiamondMineLevelDef,
  getDiamondMineUpgradeCost,
  getDiamondSkipCost,
} from '../data/diamondContent';
import {
  PLASMA_DRONE_BOOST_COST,
  PLASMA_DRONE_BOOST_MAX_USES,
} from '../data/resourceSinks';
import {
  BUILDING_MASTERY_CATALOG,
  MasteryTier,
  computeBuildingMasteryBonuses,
  getBuildingMasteryDef,
  getBuildingMasteryState,
} from '../data/buildingMasteryBuffs';
import { DefenseHeroCanvasPreview } from './HeroPortraitSvg';
import { WeaponArtwork } from './WeaponArtwork';
import { UltLabSelector } from './UltLabSelector';
import {
  BaseDefenseUltId,
  getBaseDefenseUltById,
  resolveSelectedBaseDefenseUlt,
} from '../data/baseDefenseUlts';

interface BaseGridViewProps {
  progress: PlayerProgress;
  now: number;
  focusStructureDefId?: GridStructureId | null;
  onConsumeFocusStructure?: () => void;
  onPlaceStructure: (defId: GridStructureId, x: number, y: number) => boolean;
  onMoveStructure: (uid: string, x: number, y: number) => boolean;
  onUpgradeStructure: (uid: string) => void;
  onUpgradeAllWallsOfLevel?: (level: number) => void;
  onSpeedupStructure: (uid: string) => void;
  onPlasmaBoostStructure?: (uid: string) => void;
  onCancelStructure: (uid: string) => void;
  onRemoveStructure: (uid: string) => void;
  onSpecializeStructure: (uid: string, specId: 'a' | 'b') => void;
  onUnlockBuildingMastery?: (buildingId: GridStructureId, tier: MasteryTier, buildingUid?: string) => void;
  onOpenMasterySummary?: () => void;
  onCycleTurretPriority: (uid: string) => void;
  onCollectResource: (kind: 'alloy' | 'plasma' | 'nanites' | 'diamonds', uid?: string) => void;
  onCollectAllResources: () => void;
  onConvertAlloyToPlasma: () => void;
  onExpandPerimeter: () => boolean;
  onResetBaseLayout: () => void;
  onClaimOnboarding: (taskId: string) => void;
  onOpenLabTab: (section?: 'convert' | 'protocols' | 'garrison' | 'skills') => void;
  onOpenWorkshopTab: () => void;
  onSelectBaseDefenseUlt?: (ultId: BaseDefenseUltId) => void;
  onSelectSupportHero?: (kind: SupportHeroKind | null) => void;
  onStartBaseSiege?: () => void;
  citadelDefenseUnlocked?: boolean;
  citadelDefenseLockBadge?: string;
  adminMode?: boolean;
  adminFreeBuild?: boolean;
  onAdminSetStructureLevel?: (uid: string, level: number) => void;
  onAdminFinishStructure?: (uid: string) => void;
  onAdminToggleMastery?: (buildingId: GridStructureId, tier: MasteryTier) => void;
  onBuildModeChange?: (open: boolean) => void;
  storyBuildTarget?: GridStructureId | null;
}

const CELL_PX = 24;
const WORLD_PX = GRID_SIZE * CELL_PX; // 30 * 24 = 720
const DRAG_THRESHOLD_PX = 8;
const HOLD_DRAG_DELAY_MS = 350;
const MIN_ZOOM = 0.8;
const MAX_ZOOM = 3.2;
const PAN_INERTIA_DAMPING = 0.88;
const PAN_INERTIA_STOP_PX = 0.2;
const SEEN_TAB_CC_KEY = 'rubezh_base_seen_tab_cc_v1';

function getAutoZoomForStage(stage: number): number {
  const bounds = getUnlockedBounds(stage);
  const raw = WORLD_PX / ((bounds.size + 0.4) * CELL_PX);
  // Start with a lush Clash-of-Clans close-up (~135% minimum) focused on HQ & nearby buildings
  return Math.max(1.35, Math.min(2.05, Number(raw.toFixed(2))));
}

const PRIORITY_LABELS: Record<TurretFirePriority, string> = {
  nearest: 'Ближайший',
  strongest: 'Жирный',
  fastest: 'Быстрый',
};

const CATEGORY_NAMES: Record<GridCategory, string> = {
  economy: 'Экономика',
  defense: 'Оборона',
  walls: 'Стены и ловушки',
  infrastructure: 'Технологии',
  heroes: 'Герои',
};

type CollectKind = 'alloy' | 'plasma' | 'nanites' | 'diamonds';

interface CollectBubbleHit {
  uid: string;
  kind: CollectKind;
  amount: number;
  accent: string;
  worldX: number;
  worldY: number;
  hitRadius: number;
}

interface FlyingOrbParticle {
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  ctrlX: number;
  ctrlY: number;
  color: string;
  timer: number;
  duration: number;
  size: number;
}

interface FloatingCollectText {
  x: number;
  y: number;
  text: string;
  color: string;
  timer: number;
  duration: number;
}

const StructureThumb: React.FC<{ defId: GridStructureId; size?: number; level?: number }> = ({
  defId,
  size = 42,
  level = 1,
}) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const [imgFailed, setImgFailed] = useState(false);
  const spriteUrl = !imgFailed && hasBuildingSprite(defId, level) ? getBuildingSpriteUrl(defId, level) : null;

  useEffect(() => {
    setImgFailed(false);
  }, [defId, level]);

  useEffect(() => {
    if (spriteUrl) return;
    const canvas = ref.current;
    if (!canvas) return;
    const renderCanvas = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = size * dpr;
      canvas.height = size * dpr;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      const pad = 2;
      drawBaseStructureCanvas(ctx, {
        defId,
        x: pad,
        y: pad,
        w: size - pad * 2,
        h: size - pad * 2,
        level,
        time: 1.2,
        compact: true,
        fillRatio:
          defId === 'alloy_storage' || defId === 'plasma_storage' || defId === 'nanite_bunker'
            ? 0.62
            : undefined,
        wallNeighbors: defId === 'energy_wall' ? { left: true, right: true } : undefined,
      });
      // Unified preview with Inspector: draw mini Hero figure over Hero Post pad in Catalog too
      if (
        defId === 'hero_post_titan' ||
        defId === 'hero_post_valkyrie' ||
        defId === 'hero_post_nova'
      ) {
        const heroKind =
          defId === 'hero_post_titan'
            ? 'titan'
            : defId === 'hero_post_valkyrie'
              ? 'valkyrie'
              : 'nova';
        drawCitadelHeroUnit(ctx, {
          kind: heroKind,
          x: size * 0.5,
          y: size * 0.52,
          r: Math.max(7, size * 0.17),
          angle: -Math.PI / 2,
          time: 1.2,
          shieldHp: heroKind === 'titan' ? 1 : 0,
        });
      }
    };
    renderCanvas();
    return onBuildingSpriteLoaded(renderCanvas);
  }, [defId, size, level, spriteUrl]);

  if (spriteUrl) {
    return (
      <div
        style={{ width: size, height: size }}
        className="flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-700/80 bg-[#070E1C] p-0.5"
      >
        <img
          src={spriteUrl}
          alt=""
          draggable={false}
          onError={() => setImgFailed(true)}
          className="h-full w-full object-contain"
        />
      </div>
    );
  }

  return (
    <canvas
      ref={ref}
      style={{ width: size, height: size }}
      className="shrink-0 rounded-xl border border-slate-700/80 bg-[#070E1C]"
    />
  );
};

export const BaseGridView: React.FC<BaseGridViewProps> = ({
  progress,
  now,
  focusStructureDefId,
  onConsumeFocusStructure,
  onPlaceStructure,
  onMoveStructure,
  onUpgradeStructure,
  onUpgradeAllWallsOfLevel,
  onSpeedupStructure,
  onPlasmaBoostStructure,
  onCancelStructure,
  onRemoveStructure,
  onSpecializeStructure,
  onUnlockBuildingMastery,
  onOpenMasterySummary,
  onCycleTurretPriority,
  onCollectResource,
  onCollectAllResources,
  onConvertAlloyToPlasma,
  onExpandPerimeter,
  onResetBaseLayout,
  onClaimOnboarding,
  onOpenLabTab,
  onOpenWorkshopTab,
  onSelectBaseDefenseUlt,
  onSelectSupportHero,
  onStartBaseSiege,
  citadelDefenseUnlocked = true,
  citadelDefenseLockBadge,
  adminMode = false,
  adminFreeBuild = false,
  onAdminSetStructureLevel,
  onAdminFinishStructure,
  onAdminToggleMastery,
  onBuildModeChange,
  storyBuildTarget = null,
}) => {
  const gridItems = progress.base.gridItems;
  const expansionStage = Math.max(0, Math.min(4, progress.base.expansionStage ?? 0));
  const unlockedBounds = useMemo(() => getUnlockedBounds(expansionStage), [expansionStage]);
  const currentStageDef = EXPANSION_STAGES[expansionStage] || EXPANSION_STAGES[0];
  const nextStageDef = expansionStage < 4 ? EXPANSION_STAGES[expansionStage + 1] : null;

  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [mode, setMode] = useState<'inspect' | 'place' | 'move'>('inspect');
  const [buildModalOpen, setBuildModalOpen] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);

  const heroWalkersRef = useRef<
    Map<
      string,
      {
        x: number;
        y: number;
        path: Array<{ x: number; y: number }>;
        pauseTimer: number;
        angle: number;
        facingLeft: boolean;
        walkPhase: number;
        moveBlend: number;
        dustPuffs: Array<{ x: number; y: number; life: number; maxLife: number }>;
        lastTSec: number;
      }
    >
  >(new Map());

  useEffect(() => {
    preloadBuildingSprites();
    preloadHeroSprites();
  }, []);

  useEffect(() => {
    onBuildModeChange?.(buildModalOpen || mode === 'place');
    return () => {
      onBuildModeChange?.(false);
    };
  }, [buildModalOpen, mode, onBuildModeChange]);

  // Auto-select the required catalog tab when opening Build menu during Story Onboarding
  useEffect(() => {
    if (!buildModalOpen || !storyBuildTarget) return;
    const def = getGridStructureById(storyBuildTarget);
    if (def) {
      setBuildTab(getCatalogTabForCategory(def.category));
    }
  }, [buildModalOpen, storyBuildTarget]);
  const [expandModalOpen, setExpandModalOpen] = useState(false);
  const [forgeBlueprintsOpen, setForgeBlueprintsOpen] = useState(false);
  const [ultLabModalOpen, setUltLabModalOpen] = useState(false);
  const [masteryAccordionOpen, setMasteryAccordionOpen] = useState(false);
  const [heroPerksOpen, setHeroPerksOpen] = useState(false);
  const [buildTab, setBuildTab] = useState<BuildCatalogTabId>('resources');
  const [placingDefId, setPlacingDefId] = useState<GridStructureId | null>(null);
  const [ghostPlace, setGhostPlace] = useState<{
    defId: GridStructureId;
    x: number;
    y: number;
  } | null>(null);
  const [specModalUid, setSpecModalUid] = useState<string | null>(null);
  const [hoverCell, setHoverCell] = useState<{ cx: number; cy: number } | null>(null);
  const [draggingUid, setDraggingUid] = useState<string | null>(null);

  useEffect(() => {
    setForgeBlueprintsOpen(false);
    setMasteryAccordionOpen(false);
    setUltLabModalOpen(false);
  }, [selectedUid]);

  const [seenTabCc, setSeenTabCc] = useState<Record<BuildCatalogTabId, number>>(() => {
    try {
      const raw = localStorage.getItem(SEEN_TAB_CC_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<Record<BuildCatalogTabId, number>>;
        return {
          resources: parsed.resources ?? 1,
          defense: parsed.defense ?? 1,
          walls: parsed.walls ?? 1,
          tech_heroes: parsed.tech_heroes ?? 1,
        };
      }
    } catch {
      // ignore storage errors
    }
    return { resources: 1, defense: 1, walls: 1, tech_heroes: 1 };
  });

  // Единый контроллер камеры (zoom / panX / panY / инерция в ref без React-ререндеров на каждый пиксель)
  // Сохраняем пользовательский зум между переключениями подвкладок Базы (Сетка ↔ Дроны / Оборона)
  const initialZoom = (() => {
    try {
      const saved = typeof sessionStorage !== 'undefined' ? Number(sessionStorage.getItem('rubezh_base_zoom_v1')) : NaN;
      if (Number.isFinite(saved) && saved >= 0.75 && saved <= 2.4) return saved;
    } catch {
      // ignore
    }
    return getAutoZoomForStage(expansionStage);
  })();
  const [zoom, setZoom] = useState<number>(initialZoom);
  useEffect(() => {
    try {
      sessionStorage.setItem('rubezh_base_zoom_v1', String(zoom));
    } catch {
      // ignore
    }
  }, [zoom]);
  const cameraRef = useRef<{
    zoom: number;
    panX: number;
    panY: number;
    vx: number;
    vy: number;
    targetAnim: {
      active: boolean;
      targetZoom: number;
      targetPanX: number;
      targetPanY: number;
    };
  }>({
    zoom: initialZoom,
    panX: 0,
    panY: -36,
    vx: 0,
    vy: 0,
    targetAnim: {
      active: false,
      targetZoom: initialZoom,
      targetPanX: 0,
      targetPanY: -36,
    },
  });
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ghostBarRef = useRef<HTMLDivElement | null>(null);
  const hoverCellRef = useRef<{ cx: number; cy: number } | null>(null);
  const scanWaveStartRef = useRef<number>(0);

  // Floating resource bubbles, orb particles & floating +N text on canvas
  const collectBubbleHitsRef = useRef<CollectBubbleHit[]>([]);
  const flyingOrbsRef = useRef<FlyingOrbParticle[]>([]);
  const collectTextsRef = useRef<FloatingCollectText[]>([]);
  const completionFlashesRef = useRef<Map<string, number>>(new Map());
  const prevConstructingRef = useRef<Map<string, number>>(new Map());
  const prevLevelsRef = useRef<Map<string, number>>(new Map());
  const evolutionBurstsRef = useRef<
    Array<{ wx: number; wy: number; radius: number; timer: number; duration: number }>
  >([]);

  // Multi-touch pinch-to-zoom + 2-finger pan tracking
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<{
    active: boolean;
    prevDist: number;
    prevMidX: number;
    prevMidY: number;
  }>({
    active: false,
    prevDist: 0,
    prevMidX: 0,
    prevMidY: 0,
  });

  // Pointer gesture / 350ms long-press drag state
  const holdTimerRef = useRef<number | null>(null);
  const wasDraggingRef = useRef<boolean>(false);
  const holdDragRef = useRef<{
    active: boolean;
    uid: string | null;
    width: 1 | 2 | 3;
    height: 1 | 2 | 3;
    origX: number;
    origY: number;
    targetX: number;
    targetY: number;
    grabOffsetCellsX: number;
    grabOffsetCellsY: number;
    valid: boolean;
  }>({
    active: false,
    uid: null,
    width: 1,
    height: 1,
    origX: 0,
    origY: 0,
    targetX: 0,
    targetY: 0,
    grabOffsetCellsX: 0,
    grabOffsetCellsY: 0,
    valid: true,
  });

  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number;
    startClientX: number;
    startClientY: number;
    lastClientX: number;
    lastClientY: number;
    lastMoveTime: number;
    moved: boolean;
    isPanning: boolean;
    hadPinch: boolean;
    draggingGhost: boolean;
    paintingWalls: boolean;
    lastPaintedCell: string | null;
  }>({
    active: false,
    pointerId: -1,
    startClientX: 0,
    startClientY: 0,
    lastClientX: 0,
    lastClientY: 0,
    lastMoveTime: 0,
    moved: false,
    isPanning: false,
    hadPinch: false,
    draggingGhost: false,
    paintingWalls: false,
    lastPaintedCell: null,
  });

  useEffect(() => {
    return () => {
      if (holdTimerRef.current !== null) {
        window.clearTimeout(holdTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!focusStructureDefId) return;
    const existing = gridItems.find((i) => i.defId === focusStructureDefId);
    if (existing) {
      setBuildModalOpen(false);
      setGhostPlace(null);
      setPlacingDefId(null);
      setMode('inspect');
      setSelectedUid(existing.uid);
    } else {
      const def = getGridStructureById(focusStructureDefId);
      setSelectedUid(null);
      setGhostPlace(null);
      setPlacingDefId(null);
      setBuildTab(getCatalogTabForCategory(def.category));
      setBuildModalOpen(true);
    }
    onConsumeFocusStructure?.();
  }, [focusStructureDefId, gridItems, onConsumeFocusStructure]);

  const ccItem = gridItems.find((i) => i.defId === 'command_center');
  const ccLevel = ccItem?.level || 1;
  const maxBuilders = getMaxBuilderSlots(ccLevel);
  const activeBuilders = getActiveBuildersCount(gridItems, now);
  const freeBuilders = Math.max(0, maxBuilders - activeBuilders);

  // Detect construction completions & tier evolutions (Lv. 5 / 10 / 15) to trigger golden burst + floating text
  useEffect(() => {
    const prevMap = prevConstructingRef.current;
    const prevLvMap = prevLevelsRef.current;
    const nextMap = new Map<string, number>();
    const nextLvMap = new Map<string, number>();
    const initialized = prevLvMap.size > 0;

    for (const item of gridItems) {
      nextLvMap.set(item.uid, item.level);
      const prevLv = prevLvMap.get(item.uid);
      const evolvedTier =
        initialized &&
        typeof prevLv === 'number' &&
        item.level > prevLv &&
        getBuildingVisualTier(item.level) > getBuildingVisualTier(prevLv);

      if (typeof item.constructionEndTime === 'number' && item.constructionEndTime > 0) {
        nextMap.set(item.uid, item.constructionTargetLevel ?? item.level + 1);
      } else if (prevMap.has(item.uid) || evolvedTier) {
        const expectedLv = prevMap.get(item.uid) || item.level;
        if (item.level >= expectedLv && item.level >= 1) {
          completionFlashesRef.current.set(item.uid, 1.0);
          const wx = (item.x + item.width / 2) * CELL_PX;
          const wy = (item.y + item.height / 2) * CELL_PX;
          const tierMeta = getBuildingVisualTierMeta(item.level);

          if (evolvedTier && tierMeta.evolutionBanner) {
            if (evolutionBurstsRef.current.length < 6) {
              evolutionBurstsRef.current.push({
                wx,
                wy,
                radius: Math.max(item.width, item.height) * CELL_PX * 0.72,
                timer: 0,
                duration: 1.35,
              });
            }
          }

          const canvas = canvasRef.current;
          if (canvas) {
            const rect = canvas.getBoundingClientRect();
            const displayW = Math.max(240, rect.width || WORLD_PX);
            const displayH = Math.max(240, rect.height || WORLD_PX);
            const baseScale = Math.min(displayW, displayH) / WORLD_PX;
            const cam = cameraRef.current;
            const rawSx = displayW / 2 + cam.panX + (wx - WORLD_PX / 2) * (baseScale * cam.zoom);
            const rawSy =
              displayH / 2 + cam.panY + (item.y * CELL_PX - WORLD_PX / 2) * (baseScale * cam.zoom) - 10;
            const sx = Math.max(88, Math.min(displayW - 88, rawSx));
            const sy = Math.max(28, Math.min(displayH - 96, rawSy));
            // Replace any previous nearby evolution/upgrade banner so fast upgrades never stack overlapping text
            collectTextsRef.current = collectTextsRef.current.filter(
              (ft) => Math.hypot(ft.x - sx, ft.y - sy) > 56
            );
            collectTextsRef.current.push({
              x: sx,
              y: sy,
              text: evolvedTier && tierMeta.evolutionBanner
                ? tierMeta.evolutionBanner
                : `УР. ${item.level} ГОТОВО!`,
              color: evolvedTier ? '#FDE047' : '#FDE047',
              timer: 0,
              duration: evolvedTier ? 2.0 : 1.55,
            });
          }
        }
      }
    }

    prevConstructingRef.current = nextMap;
    prevLevelsRef.current = nextLvMap;
  }, [gridItems]);

  const energyStats = useMemo(
    () => getGridEnergyStats(gridItems, progress.buildingMasteryBuffs),
    [gridItems, progress.buildingMasteryBuffs]
  );
  const collectorStates = useMemo(
    () => computeCollectorStates(progress.base, now, progress.buildingMasteryBuffs),
    [progress.base, progress.buildingMasteryBuffs, now]
  );
  const yields = useMemo(
    () => computeGridResourceYields(progress.base, now, progress.buildingMasteryBuffs),
    [progress.base, progress.buildingMasteryBuffs, now]
  );
  const diamondYield = useMemo(
    () => computePendingDiamondMineYield(progress.base, now),
    [progress.base, now]
  );
  const storageCaps = useMemo(
    () => getResourceStorageCaps(progress.base, progress.buildingMasteryBuffs),
    [progress.base, progress.buildingMasteryBuffs]
  );
  const masterySummaryCount = useMemo(
    () => computeBuildingMasteryBonuses(progress.buildingMasteryBuffs).unlockedCount,
    [progress.buildingMasteryBuffs]
  );
  const storageFillRatios = useMemo(
    () => ({
      alloy: Math.min(1, progress.alloy / Math.max(1, storageCaps.alloy)),
      plasma: Math.min(1, (progress.plasma || 0) / Math.max(1, storageCaps.plasma)),
      nanites: Math.min(1, (progress.nanites || 0) / Math.max(1, storageCaps.nanites)),
    }),
    [progress.alloy, progress.plasma, progress.nanites, storageCaps]
  );
  const totalPending =
    yields.alloy.pending + yields.plasma.pending + yields.nanites.pending + diamondYield.pending;
  const hasAnyFullCollector =
    yields.alloy.anyFull ||
    yields.plasma.anyFull ||
    yields.nanites.anyFull ||
    (diamondYield.cap > 0 && diamondYield.pending >= diamondYield.cap);

  const selectedItem: BaseGridItem | undefined = useMemo(
    () => gridItems.find((i) => i.uid === selectedUid),
    [gridItems, selectedUid]
  );
  const selectedDef = selectedItem ? getGridStructureById(selectedItem.defId) : null;

  const countsByDef = useMemo(() => {
    const map: Partial<Record<GridStructureId, number>> = {};
    for (const item of gridItems) {
      map[item.defId] = (map[item.defId] || 0) + 1;
    }
    return map;
  }, [gridItems]);

  const markTabSeen = (tabId: BuildCatalogTabId, hqLv: number) => {
    setSeenTabCc((prev) => {
      if ((prev[tabId] || 1) >= hqLv) return prev;
      const next = { ...prev, [tabId]: hqLv };
      try {
        localStorage.setItem(SEEN_TAB_CC_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const badgeCountByTab = useMemo(() => {
    const counts: Record<BuildCatalogTabId, number> = {
      resources: 0,
      defense: 0,
      walls: 0,
      tech_heroes: 0,
    };
    for (const tab of BUILD_CATALOG_TABS) {
      const seenCc = seenTabCc[tab.id] ?? 1;
      let n = 0;
      for (const def of GRID_STRUCTURES) {
        if (def.id === 'command_center') continue;
        if (!tab.categories.includes(def.category)) continue;
        const curMax = getMaxCountForHQ(def.id, ccLevel);
        const prevMax = getMaxCountForHQ(def.id, seenCc);
        const built = countsByDef[def.id] || 0;
        if (curMax > prevMax && built < curMax) {
          n += 1;
        }
      }
      counts[tab.id] = n;
    }
    return counts;
  }, [ccLevel, seenTabCc, countsByDef]);

  const totalUnlockBadges =
    badgeCountByTab.resources +
    badgeCountByTab.defense +
    badgeCountByTab.walls +
    badgeCountByTab.tech_heroes;

  const startPlacementMode = (defId: GridStructureId) => {
    const def = getGridStructureById(defId);
    setSelectedUid(null);
    setBuildModalOpen(false);
    setMode('place');
    setPlacingDefId(defId);
    if (defId === 'energy_wall') {
      setGhostPlace(null);
    } else {
      const spot = findFreeSpotAroundCenter(
        gridItems,
        def.size,
        def.size,
        13,
        13,
        expansionStage
      );
      const fallbackX = Math.max(
        unlockedBounds.min,
        Math.min(unlockedBounds.max - (def.size - 1), 13)
      );
      const fallbackY = Math.max(
        unlockedBounds.min,
        Math.min(unlockedBounds.max - (def.size - 1), 13)
      );
      setGhostPlace({
        defId,
        x: spot ? spot.x : fallbackX,
        y: spot ? spot.y : fallbackY,
      });
    }
  };

  const wallSet = useMemo(() => {
    const set = new Set<string>();
    for (const item of gridItems) {
      if (item.defId === 'energy_wall') set.add(`${item.x},${item.y}`);
    }
    return set;
  }, [gridItems]);

  const claimedSet = useMemo(
    () => new Set(progress.base.onboardingClaimed || []),
    [progress.base.onboardingClaimed]
  );
  const activeOnboarding = useMemo(() => {
    for (const task of ONBOARDING_TASKS) {
      if (!claimedSet.has(task.id)) {
        return { task, completed: task.isComplete(gridItems) };
      }
    }
    return null;
  }, [claimedSet, gridItems]);
  const claimedOnboardingCount = ONBOARDING_TASKS.filter((t) => claimedSet.has(t.id)).length;

  const refundPreview = useMemo(() => resetBaseGridWithRefund(gridItems), [gridItems]);

  /** Жёсткое ограничение сдвига камеры с комфортным запасом по краям (база не улетает в пустоту). */
  const clampPan = (
    panX: number,
    panY: number,
    z: number,
    displayW?: number,
    displayH?: number,
    boundsSize = unlockedBounds.size
  ): { panX: number; panY: number } => {
    const rect = canvasRef.current?.getBoundingClientRect();
    const w = Math.max(240, displayW ?? (rect && rect.width > 0 ? rect.width : 360));
    const h = Math.max(240, displayH ?? (rect && rect.height > 0 ? rect.height : 460));
    const baseScale = Math.min(w, h) / WORLD_PX;
    const scale = baseScale * z;
    const unlockedHalfPx = boundsSize * CELL_PX * 0.5 * scale;

    // При базовом масштабе (zoom <= 1 и вся открытая зона базы помещается на экран) центрируем базу
    if (z <= 1.0 && unlockedHalfPx * 2 <= w + 2 && unlockedHalfPx * 2 <= h + 2) {
      return { panX: 0, panY: 0 };
    }

    // Запас по краям (справа — под капсулу зума, снизу — под панель кнопок Базы)
    const padLeft = 72;
    const padRight = 84;
    const padTop = 76;
    const padBottom = 112;

    const maxPanRight = Math.max(0, unlockedHalfPx - w / 2 + padLeft);
    const maxPanLeft = Math.max(0, unlockedHalfPx - w / 2 + padRight);
    const maxPanDown = Math.max(0, unlockedHalfPx - h / 2 + padTop);
    const maxPanUp = Math.max(0, unlockedHalfPx - h / 2 + padBottom);

    // Предохранитель, чтобы база никогда не уходила полностью за пределы экрана
    const safeLimitX = Math.max(0, unlockedHalfPx + w * 0.25);
    const safeLimitY = Math.max(0, unlockedHalfPx + h * 0.25);

    return {
      panX: Math.max(-Math.min(maxPanLeft, safeLimitX), Math.min(Math.min(maxPanRight, safeLimitX), panX)),
      panY: Math.max(-Math.min(maxPanUp, safeLimitY), Math.min(Math.min(maxPanDown, safeLimitY), panY)),
    };
  };

  const syncZoomState = (z: number) => {
    const rounded = Number(z.toFixed(2));
    setZoom((prev) => (Math.abs(prev - rounded) >= 0.01 ? rounded : prev));
  };

  /** Масштабирование относительно опорной точки (курсор, центр пальцев или центр экрана). */
  const zoomAroundScreenPoint = (
    nextZoom: number,
    anchorX: number,
    anchorY: number,
    newAnchorX = anchorX,
    newAnchorY = anchorY
  ) => {
    const cam = cameraRef.current;
    cam.targetAnim.active = false;
    cam.vx = 0;
    cam.vy = 0;

    const rect = canvasRef.current?.getBoundingClientRect();
    const displayW = rect && rect.width > 0 ? rect.width : 360;
    const displayH = rect && rect.height > 0 ? rect.height : 460;

    const clampedZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, nextZoom));
    const ratio = clampedZoom / Math.max(0.01, cam.zoom);

    const rawPanX = newAnchorX - displayW / 2 - (anchorX - displayW / 2 - cam.panX) * ratio;
    const rawPanY = newAnchorY - displayH / 2 - (anchorY - displayH / 2 - cam.panY) * ratio;
    const clamped = clampPan(rawPanX, rawPanY, clampedZoom, displayW, displayH);

    cam.zoom = clampedZoom;
    cam.panX = clamped.panX;
    cam.panY = clamped.panY;
    syncZoomState(clampedZoom);
  };

  const applyZoom = (nextZoom: number) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    const displayW = rect && rect.width > 0 ? rect.width : 360;
    const displayH = rect && rect.height > 0 ? rect.height : 460;
    zoomAroundScreenPoint(nextZoom, displayW / 2, displayH / 2);
  };

  const initialHqCenteredRef = useRef(false);

  const getHqFocusPan = (targetZoom: number): { panX: number; panY: number } => {
    const canvas = canvasRef.current;
    const hq = gridItems.find((it) => it.defId === 'command_center');
    if (!canvas || !hq) return { panX: 0, panY: -24 };
    const displayW = canvas.clientWidth || 380;
    const displayH = canvas.clientHeight || 520;
    const baseScale = Math.min(displayW, displayH) / WORLD_PX;
    const activeScale = baseScale * targetZoom;
    const hqWx = (hq.x + hq.width / 2) * CELL_PX;
    const hqWy = (hq.y + hq.height / 2) * CELL_PX;
    return {
      panX: (WORLD_PX / 2 - hqWx) * activeScale,
      panY: (WORLD_PX / 2 - hqWy) * activeScale - 24,
    };
  };

  useEffect(() => {
    if (initialHqCenteredRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas || !canvas.clientWidth) return;
    initialHqCenteredRef.current = true;
    const cam = cameraRef.current;
    const { panX, panY } = getHqFocusPan(cam.zoom);
    cam.panX = panX;
    cam.panY = panY;
  }, [gridItems]);

  const resetCamera = () => {
    soundEngine.uiClick();
    const targetZoom = getAutoZoomForStage(expansionStage);
    const { panX, panY } = getHqFocusPan(targetZoom);
    const cam = cameraRef.current;
    cam.vx = 0;
    cam.vy = 0;
    cam.targetAnim = {
      active: true,
      targetZoom,
      targetPanX: panX,
      targetPanY: panY,
    };
  };

  const clientToWorld = (clientX: number, clientY: number): { wx: number; wy: number } | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const cam = cameraRef.current;
    const baseScale = Math.min(rect.width, rect.height) / WORLD_PX;
    const scale = baseScale * cam.zoom;
    const dx = clientX - rect.left - rect.width / 2 - cam.panX;
    const dy = clientY - rect.top - rect.height / 2 - cam.panY;
    const wx = dx / scale + WORLD_PX / 2;
    const wy = dy / scale + WORLD_PX / 2;
    return { wx, wy };
  };

  const getCellFromClient = (clientX: number, clientY: number): { cx: number; cy: number } | null => {
    const pt = clientToWorld(clientX, clientY);
    if (!pt) return null;
    const cx = Math.floor(pt.wx / CELL_PX);
    const cy = Math.floor(pt.wy / CELL_PX);
    if (cx < 0 || cy < 0 || cx >= GRID_SIZE || cy >= GRID_SIZE) return null;
    return { cx, cy };
  };

  // Непассивный обработчик колёсика мыши: приближение/отдаление точно в позицию курсора
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onNativeWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const localX = e.clientX - rect.left;
      const localY = e.clientY - rect.top;
      const step = e.deltaY < 0 ? 0.18 : -0.18;
      zoomAroundScreenPoint(cameraRef.current.zoom + step, localX, localY);
    };
    canvas.addEventListener('wheel', onNativeWheel, { passive: false });
    return () => {
      canvas.removeEventListener('wheel', onNativeWheel);
    };
  }, [unlockedBounds.size]);

  const triggerResourceCollectFx = (
    kind: CollectKind,
    amount: number,
    worldX: number,
    worldY: number,
    accent: string,
    uid?: string
  ) => {
    const freeSpace =
      kind === 'alloy'
        ? Math.max(0, storageCaps.alloy - progress.alloy)
        : kind === 'plasma'
          ? Math.max(0, storageCaps.plasma - (progress.plasma || 0))
          : kind === 'nanites'
            ? Math.max(0, storageCaps.nanites - (progress.nanites || 0))
            : Infinity;

    const actualCollected = Math.min(amount, freeSpace);
    onCollectResource(kind, uid);

    if (actualCollected <= 0) {
      soundEngine.uiError();
      return;
    }

    soundEngine.resourceCollect(kind);

    const rect = canvasRef.current?.getBoundingClientRect();
    const displayW = rect && rect.width > 0 ? rect.width : 360;
    const displayH = rect && rect.height > 0 ? rect.height : 460;
    const cam = cameraRef.current;
    const baseScale = Math.min(displayW, displayH) / WORLD_PX;
    const viewX = displayW / 2 + cam.panX + (worldX - WORLD_PX / 2) * (baseScale * cam.zoom);
    const viewY = displayH / 2 + cam.panY + (worldY - WORLD_PX / 2) * (baseScale * cam.zoom);
    const targetHeaderX =
      kind === 'alloy'
        ? displayW * 0.14
        : kind === 'plasma'
          ? displayW * 0.38
          : displayW * 0.62;

    for (let i = 0; i < 6; i++) {
      const spreadX = (Math.random() - 0.5) * 34;
      const spreadY = (Math.random() - 0.5) * 20;
      flyingOrbsRef.current.push({
        x: viewX + spreadX * 0.35,
        y: viewY + spreadY * 0.35,
        ctrlX: viewX + spreadX * 1.4,
        ctrlY: viewY - 56 - Math.random() * 48,
        targetX: targetHeaderX,
        targetY: -12,
        color: accent,
        timer: -i * 0.035,
        duration: 0.54 + Math.random() * 0.16,
        size: 3.6 + Math.random() * 2,
      });
    }

    const resLabel =
      kind === 'alloy'
        ? 'Сплава'
        : kind === 'plasma'
          ? 'Плазмы'
          : kind === 'diamonds'
            ? 'Алмазов'
            : 'Нанитов';
    collectTextsRef.current.push({
      x: viewX,
      y: viewY - 10,
      text: `+${actualCollected} ${resLabel}`,
      color: accent,
      timer: 0,
      duration: 1.05,
    });
  };

  const moveGhostToWorld = (wx: number, wy: number, bounds = unlockedBounds) => {
    setGhostPlace((prev) => {
      if (!prev) return prev;
      const def = getGridStructureById(prev.defId);
      const half = (def.size - 1) / 2;
      const rawX = Math.round(wx / CELL_PX - 0.5 - half);
      const rawY = Math.round(wy / CELL_PX - 0.5 - half);
      const nx = Math.max(
        bounds.min,
        Math.min(bounds.max - (def.size - 1), rawX)
      );
      const ny = Math.max(
        bounds.min,
        Math.min(bounds.max - (def.size - 1), rawY)
      );
      if (nx === prev.x && ny === prev.y) return prev;
      return { ...prev, x: nx, y: ny };
    });
  };

  const confirmGhostPlacement = () => {
    if (!ghostPlace) return;
    const def = getGridStructureById(ghostPlace.defId);
    if (
      !isAreaFree(
        gridItems,
        ghostPlace.x,
        ghostPlace.y,
        def.size,
        def.size,
        undefined,
        expansionStage
      )
    ) {
      return;
    }
    const built = onPlaceStructure(ghostPlace.defId, ghostPlace.x, ghostPlace.y);
    if (built) {
      soundEngine.buildStart();
      setGhostPlace(null);
      setPlacingDefId(null);
      setHoverCell(null);
      setMode('inspect');
    }
  };

  const cancelPlacementMode = () => {
    setGhostPlace(null);
    setPlacingDefId(null);
    setHoverCell(null);
    setMode('inspect');
  };

  const handleCellAction = (cx: number, cy: number, worldPt?: { wx: number; wy: number }) => {
    if (mode === 'place' && placingDefId === 'energy_wall') {
      const tx = Math.max(unlockedBounds.min, Math.min(unlockedBounds.max, cx));
      const ty = Math.max(unlockedBounds.min, Math.min(unlockedBounds.max, cy));
      if (!isAreaFree(gridItems, tx, ty, 1, 1, undefined, expansionStage)) return;

      const built = onPlaceStructure('energy_wall', tx, ty);
      if (built) {
        soundEngine.buildStart();
        const nextCount = (countsByDef.energy_wall || 0) + 1;
        if (!adminFreeBuild && nextCount >= getStructureMaxCount('energy_wall', ccLevel, expansionStage)) {
          setMode('inspect');
          setPlacingDefId(null);
        }
      }
      return;
    }

    if (mode === 'place' && ghostPlace) {
      if (worldPt) {
        moveGhostToWorld(worldPt.wx, worldPt.wy);
      }
      return;
    }

    if (mode === 'move' && selectedItem) {
      const tx = Math.max(
        unlockedBounds.min,
        Math.min(unlockedBounds.max - (selectedItem.width - 1), cx)
      );
      const ty = Math.max(
        unlockedBounds.min,
        Math.min(unlockedBounds.max - (selectedItem.height - 1), cy)
      );
      if (
        !isAreaFree(
          gridItems,
          tx,
          ty,
          selectedItem.width,
          selectedItem.height,
          selectedItem.uid,
          expansionStage
        )
      ) {
        return;
      }
      if (onMoveStructure(selectedItem.uid, tx, ty)) {
        soundEngine.uiClick();
        setMode('inspect');
      }
      return;
    }

    // 1. Check direct tap on floating resource collect bubble
    if (worldPt) {
      const bubbleHit = collectBubbleHitsRef.current.find(
        (b) => Math.hypot(worldPt.wx - b.worldX, worldPt.wy - b.worldY) <= b.hitRadius
      );
      if (bubbleHit) {
        triggerResourceCollectFx(
          bubbleHit.kind,
          bubbleHit.amount,
          bubbleHit.worldX,
          bubbleHit.worldY,
          bubbleHit.accent,
          bubbleHit.uid
        );
        return;
      }
    }

    // 2. Inspect mode: check hit structure
    const hit = getItemAtCell(gridItems, cx, cy);
    if (hit) {
      // If tapping a resource building that has a collectable bubble ready, collect immediately first!
      const matchingBubble = collectBubbleHitsRef.current.find((b) => b.uid === hit.uid);
      if (matchingBubble) {
        triggerResourceCollectFx(
          matchingBubble.kind,
          matchingBubble.amount,
          matchingBubble.worldX,
          matchingBubble.worldY,
          matchingBubble.accent,
          matchingBubble.uid
        );
        return;
      }
      soundEngine.uiClick();
      setSelectedUid(hit.uid);
    } else {
      setSelectedUid(null);
    }
  };

  // Animated 2.5D Canvas Renderer Loop
  const renderDataRef = useRef({
    gridItems,
    expansionStage,
    unlockedBounds,
    mode,
    placingDefId,
    ghostPlace,
    selectedItem,
    selectedDef,
    selectedUid,
    wallSet,
    hoverCell,
    zoom,
    now,
    collectorStates,
    yields,
    diamondYield,
    storageFillRatios,
    masteryBuffs: progress.buildingMasteryBuffs,
    activeExpeditionsCount: (progress.base?.expeditions || []).length,
  });

  renderDataRef.current = {
    gridItems,
    expansionStage,
    unlockedBounds,
    mode,
    placingDefId,
    ghostPlace,
    selectedItem,
    selectedDef,
    selectedUid,
    wallSet,
    hoverCell,
    zoom,
    now,
    collectorStates,
    yields,
    diamondYield,
    storageFillRatios,
    masteryBuffs: progress.buildingMasteryBuffs,
    activeExpeditionsCount: (progress.base?.expeditions || []).length,
  };

  useEffect(() => {
    let rafId = 0;
    let lastFrameTime = performance.now();

    const render = (nowPerf: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (nowPerf - lastFrameTime) / 1000));
      lastFrameTime = nowPerf;

      const canvas = canvasRef.current;
      if (!canvas) {
        rafId = requestAnimationFrame(render);
        return;
      }

      const dpr = Math.min(3, window.devicePixelRatio || 1);
      const rect = canvas.getBoundingClientRect();
      const displayW = Math.max(240, rect.width || WORLD_PX);
      const displayH = Math.max(240, rect.height || WORLD_PX);
      const targetW = Math.round(displayW * dpr);
      const targetH = Math.round(displayH * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafId = requestAnimationFrame(render);
        return;
      }

      const d = renderDataRef.current;
      const tSec = nowPerf / 1000;
      const baseScale = Math.min(displayW, displayH) / WORLD_PX;
      const cam = cameraRef.current;
      const ds = dragStateRef.current;
      const hd = holdDragRef.current;

      // 1. Плавный возврат камеры в центр («Центр»)
      if (cam.targetAnim.active) {
        const ease = 1 - Math.exp(-13 * dt);
        cam.zoom += (cam.targetAnim.targetZoom - cam.zoom) * ease;
        cam.panX += (cam.targetAnim.targetPanX - cam.panX) * ease;
        cam.panY += (cam.targetAnim.targetPanY - cam.panY) * ease;
        if (
          Math.abs(cam.targetAnim.targetZoom - cam.zoom) < 0.008 &&
          Math.abs(cam.targetAnim.targetPanX - cam.panX) < 0.4 &&
          Math.abs(cam.targetAnim.targetPanY - cam.panY) < 0.4
        ) {
          cam.zoom = cam.targetAnim.targetZoom;
          cam.panX = cam.targetAnim.targetPanX;
          cam.panY = cam.targetAnim.targetPanY;
          cam.targetAnim.active = false;
        }
        syncZoomState(cam.zoom);
      } else if (!ds.isPanning && !pinchRef.current.active && (Math.abs(cam.vx) > 0.001 || Math.abs(cam.vy) > 0.001)) {
        // 2. Инерция после отпускания пальца (velocity *= 0.88 за кадр до < 0.2px)
        const frameFactor = dt * 60;
        const nextPan = clampPan(
          cam.panX + cam.vx * frameFactor,
          cam.panY + cam.vy * frameFactor,
          cam.zoom,
          displayW,
          displayH,
          d.unlockedBounds.size
        );
        // Если упёрлись в край — гасим скорость по этой оси
        if (Math.abs(nextPan.panX - (cam.panX + cam.vx * frameFactor)) > 0.5) cam.vx = 0;
        if (Math.abs(nextPan.panY - (cam.panY + cam.vy * frameFactor)) > 0.5) cam.vy = 0;
        cam.panX = nextPan.panX;
        cam.panY = nextPan.panY;

        const damp = Math.pow(PAN_INERTIA_DAMPING, frameFactor);
        cam.vx *= damp;
        cam.vy *= damp;
        if (Math.hypot(cam.vx, cam.vy) < PAN_INERTIA_STOP_PX) {
          cam.vx = 0;
          cam.vy = 0;
        }
      } else if (
        ds.active &&
        !pinchRef.current.active &&
        (hd.active || ds.draggingGhost) &&
        cam.zoom > 1.0
      ) {
        // 3. Мягкий авто-скролл камеры у самого края экрана при переносе здания/призрака
        const localX = ds.lastClientX - rect.left;
        const localY = ds.lastClientY - rect.top;
        const edgeZone = 42;
        let autoX = 0;
        let autoY = 0;
        if (localX < edgeZone) autoX = (edgeZone - localX) / edgeZone;
        else if (localX > displayW - edgeZone) autoX = -((localX - (displayW - edgeZone)) / edgeZone);
        if (localY < edgeZone) autoY = (edgeZone - localY) / edgeZone;
        else if (localY > displayH - edgeZone) autoY = -((localY - (displayH - edgeZone)) / edgeZone);

        if (autoX !== 0 || autoY !== 0) {
          const speed = 190 * dt;
          const nextPan = clampPan(
            cam.panX + autoX * speed,
            cam.panY + autoY * speed,
            cam.zoom,
            displayW,
            displayH,
            d.unlockedBounds.size
          );
          if (nextPan.panX !== cam.panX || nextPan.panY !== cam.panY) {
            cam.panX = nextPan.panX;
            cam.panY = nextPan.panY;
            const liveScale = baseScale * cam.zoom;
            const wx = (localX - displayW / 2 - cam.panX) / liveScale + WORLD_PX / 2;
            const wy = (localY - displayH / 2 - cam.panY) / liveScale + WORLD_PX / 2;
            if (hd.active && hd.uid) {
              const rawX = Math.floor(wx / CELL_PX - hd.grabOffsetCellsX);
              const rawY = Math.floor(wy / CELL_PX - hd.grabOffsetCellsY);
              hd.targetX = Math.max(0, Math.min(GRID_SIZE - hd.width, rawX));
              hd.targetY = Math.max(0, Math.min(GRID_SIZE - hd.height, rawY));
              hd.valid = isAreaFree(
                d.gridItems,
                hd.targetX,
                hd.targetY,
                hd.width,
                hd.height,
                hd.uid,
                d.expansionStage
              );
            } else if (ds.draggingGhost && d.ghostPlace) {
              moveGhostToWorld(wx, wy, d.unlockedBounds);
            }
          }
        }
      } else {
        // Гарантируем соблюдение границ при ресайзе или расширении сектора
        const clamped = clampPan(cam.panX, cam.panY, cam.zoom, displayW, displayH, d.unlockedBounds.size);
        cam.panX = clamped.panX;
        cam.panY = clamped.panY;
      }

      const activeScale = baseScale * cam.zoom;

      // Синхронизируем позицию панели подтверждения «Призрака» напрямую в DOM при 60 FPS (без setState)
      if (d.mode === 'place' && d.ghostPlace && ghostBarRef.current) {
        const gDefBar = getGridStructureById(d.ghostPlace.defId);
        const sx =
          displayW / 2 +
          cam.panX +
          ((d.ghostPlace.x + gDefBar.size / 2) * CELL_PX - WORLD_PX / 2) * activeScale;
        const syTop =
          displayH / 2 + cam.panY + (d.ghostPlace.y * CELL_PX - WORLD_PX / 2) * activeScale;
        const syBot =
          displayH / 2 +
          cam.panY +
          ((d.ghostPlace.y + gDefBar.size) * CELL_PX - WORLD_PX / 2) * activeScale;
        const halfBar = Math.min(132, Math.floor((displayW - 16) / 2));
        const leftPx = Math.max(halfBar + 8, Math.min(displayW - halfBar - 8, sx));
        const placeBelow = syTop < 92;
        const topPx = placeBelow ? Math.min(displayH - 96, syBot + 10) : Math.max(66, syTop - 48);
        ghostBarRef.current.style.left = `${leftPx}px`;
        ghostBarRef.current.style.top = `${topPx}px`;
      }

      // Render in crisp CSS pixel space scaled by DPR
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Outer locked outpost backdrop matching drawBaseOutpostTerrain
      ctx.fillStyle = '#131E34';
      ctx.fillRect(0, 0, displayW, displayH);

      ctx.save();
      ctx.translate(displayW / 2 + cam.panX, displayH / 2 + cam.panY);
      ctx.scale(activeScale, activeScale);
      ctx.translate(-WORLD_PX / 2, -WORLD_PX / 2);

      const bSpan = d.unlockedBounds.size * CELL_PX;
      const liveHoverCell = hoverCellRef.current ?? d.hoverCell;
      const showSharpGrid =
        d.mode === 'place' ||
        d.mode === 'move' ||
        Boolean(hd.active) ||
        Boolean(d.ghostPlace);

      drawBaseOutpostTerrain(ctx, {
        gridSize: GRID_SIZE,
        cellPx: CELL_PX,
        bounds: d.unlockedBounds,
        time: tSec,
        showSharpGrid,
        isCombat: false,
      });

      // Subtle valid cell hints in move or continuous wall paint mode
      if (
        (d.mode === 'place' && d.placingDefId === 'energy_wall') ||
        (d.mode === 'move' && d.selectedItem)
      ) {
        for (let gy = d.unlockedBounds.min; gy <= d.unlockedBounds.max; gy++) {
          for (let gx = d.unlockedBounds.min; gx <= d.unlockedBounds.max; gx++) {
            const px = gx * CELL_PX;
            const py = gy * CELL_PX;
            if (d.mode === 'place' && d.placingDefId === 'energy_wall') {
              if (isAreaFree(d.gridItems, gx, gy, 1, 1, undefined, d.expansionStage)) {
                ctx.fillStyle = 'rgba(45, 212, 191, 0.09)';
                ctx.fillRect(px + 0.5, py + 0.5, CELL_PX - 1, CELL_PX - 1);
              }
            } else if (d.mode === 'move' && d.selectedItem) {
              if (
                isAreaFree(
                  d.gridItems,
                  gx,
                  gy,
                  d.selectedItem.width,
                  d.selectedItem.height,
                  d.selectedItem.uid,
                  d.expansionStage
                )
              ) {
                ctx.fillStyle = 'rgba(56, 189, 248, 0.1)';
                ctx.fillRect(px + 0.5, py + 0.5, CELL_PX - 1, CELL_PX - 1);
              }
            }
          }
        }
      }

      // Hover footprint preview for move / wall paint modes
      if (
        liveHoverCell &&
        ((d.mode === 'place' && d.placingDefId === 'energy_wall') || d.mode === 'move')
      ) {
        const size = d.mode === 'place' ? 1 : d.selectedItem?.width ?? 1;
        const tx = Math.max(
          d.unlockedBounds.min,
          Math.min(d.unlockedBounds.max - (size - 1), liveHoverCell.cx)
        );
        const ty = Math.max(
          d.unlockedBounds.min,
          Math.min(d.unlockedBounds.max - (size - 1), liveHoverCell.cy)
        );
        const valid = isAreaFree(
          d.gridItems,
          tx,
          ty,
          size as 1 | 2 | 3,
          size as 1 | 2 | 3,
          d.mode === 'move' ? d.selectedItem?.uid : undefined,
          d.expansionStage
        );
        ctx.fillStyle = valid ? 'rgba(45, 212, 191, 0.25)' : 'rgba(244, 63, 94, 0.25)';
        ctx.strokeStyle = valid ? '#2DD4BF' : '#FB7185';
        ctx.lineWidth = 1.6;
        ctx.fillRect(tx * CELL_PX + 1, ty * CELL_PX + 1, size * CELL_PX - 2, size * CELL_PX - 2);
        ctx.strokeRect(tx * CELL_PX + 1, ty * CELL_PX + 1, size * CELL_PX - 2, size * CELL_PX - 2);
      }

      // Hold-to-Drag green/red target footprint preview
      if (hd.active && hd.uid) {
        const fx = hd.targetX * CELL_PX;
        const fy = hd.targetY * CELL_PX;
        const fw = hd.width * CELL_PX;
        const fh = hd.height * CELL_PX;
        ctx.fillStyle = hd.valid ? 'rgba(52, 211, 153, 0.30)' : 'rgba(244, 63, 94, 0.32)';
        ctx.strokeStyle = hd.valid ? '#34D399' : '#FB7185';
        ctx.lineWidth = 2;
        ctx.fillRect(fx + 1, fy + 1, fw - 2, fh - 2);
        ctx.strokeRect(fx + 1, fy + 1, fw - 2, fh - 2);
      }

      // Perimeter expansion scan wave
      if (scanWaveStartRef.current > 0) {
        const elapsed = (nowPerf - scanWaveStartRef.current) / 950;
        if (elapsed >= 1) {
          scanWaveStartRef.current = 0;
        } else if (elapsed > 0) {
          const r = Math.max(0.5, elapsed * (bSpan * 0.78));
          ctx.save();
          ctx.strokeStyle = `rgba(45, 212, 191, ${0.85 * (1 - elapsed)})`;
          ctx.lineWidth = 2.8;
          ctx.beginPath();
          ctx.arc(WORLD_PX / 2, WORLD_PX / 2, r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Selected turret / dome / overclock aura range circle
      if (
        d.selectedItem &&
        d.selectedDef &&
        (d.selectedDef.attackRange ||
          d.selectedDef.id === 'dome_generator' ||
          d.selectedDef.id === 'overclock_tower')
      ) {
        const radCells =
          d.selectedDef.id === 'dome_generator'
            ? d.selectedItem.specId === 'b'
              ? 3.3
              : 2.6
            : d.selectedDef.id === 'overclock_tower'
              ? d.selectedItem.specId === 'a'
                ? 5.2
                : 4.0
              : d.selectedDef.attackRange ?? 3.5;
        const rPx = radCells * CELL_PX;
        const rcx = (d.selectedItem.x + d.selectedItem.width / 2) * CELL_PX;
        const rcy = (d.selectedItem.y + d.selectedItem.height / 2) * CELL_PX;
        ctx.save();
        ctx.fillStyle = `${d.selectedDef.accent}14`;
        ctx.strokeStyle = `${d.selectedDef.accent}88`;
        ctx.lineWidth = 1.4;
        ctx.setLineDash([5, 3]);
        ctx.beginPath();
        ctx.arc(rcx, rcy, rPx, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Sort items cleanly: traps -> walls -> buildings -> currently dragged building last!
      const orderedItems = [...d.gridItems].sort((a, b) => {
        if (hd.active && a.uid === hd.uid) return 1;
        if (hd.active && b.uid === hd.uid) return -1;
        const rank = (id: GridStructureId) =>
          id === 'emp_mine' || id === 'cryo_trap' ? 0 : id === 'energy_wall' ? 1 : 2;
        const diff = rank(a.defId) - rank(b.defId);
        if (diff !== 0) return diff;
        if (a.uid === d.selectedUid) return 1;
        if (b.uid === d.selectedUid) return -1;
        return 0;
      });

      const nextBubbleHits: CollectBubbleHit[] = [];
      const liveNowMs = Date.now();
      const timerPlatesToDraw: Array<{
        x: number;
        y: number;
        w: number;
        construction: BaseConstructionRenderState;
      }> = [];

      for (const item of orderedItems) {
        const isBeingDragged = hd.active && hd.uid === item.uid;
        const drawGridX = isBeingDragged ? hd.targetX : item.x;
        const drawGridY = isBeingDragged ? hd.targetY : item.y;
        const px = drawGridX * CELL_PX;
        const py = drawGridY * CELL_PX;
        const pw = item.width * CELL_PX;
        const ph = item.height * CELL_PX;
        const isWall = item.defId === 'energy_wall';
        const oc = false;
        const isSel = d.selectedUid === item.uid;

        let constructionRender: BaseConstructionRenderState | null = null;
        if (
          typeof item.constructionEndTime === 'number' &&
          item.constructionEndTime > liveNowMs
        ) {
          const remainingSec = Math.max(0, (item.constructionEndTime - liveNowMs) / 1000);
          const targetLevel = item.constructionTargetLevel ?? item.level + 1;
          const totalDur = Math.max(
            1,
            item.constructionDuration || getBuildTimeSeconds(item.defId, targetLevel)
          );
          const progressFrac = Math.max(0, Math.min(1, 1 - remainingSec / totalDur));
          constructionRender = {
            progress: progressFrac,
            remainingSec,
            isNewBuild: item.level <= 0,
            targetLevel,
          };
        }

        let compFlash = completionFlashesRef.current.get(item.uid) || 0;
        if (compFlash > 0) {
          compFlash = Math.max(0, compFlash - dt / 0.9);
          if (compFlash <= 0.01) {
            completionFlashesRef.current.delete(item.uid);
            compFlash = 0;
          } else {
            completionFlashesRef.current.set(item.uid, compFlash);
          }
        }

        if (isBeingDragged) {
          // Elevated drop shadow under lifted building
          ctx.save();
          ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
          ctx.beginPath();
          ctx.ellipse(px + pw / 2, py + ph * 0.92, pw * 0.44, ph * 0.18, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.translate(px + pw / 2, py + ph / 2 - 4);
          ctx.scale(1.08, 1.08);
          ctx.translate(-(px + pw / 2), -(py + ph / 2));
        }

        const itemFillRatio =
          item.defId === 'alloy_storage'
            ? d.storageFillRatios.alloy
            : item.defId === 'plasma_storage'
              ? d.storageFillRatios.plasma
              : item.defId === 'nanite_bunker'
                ? d.storageFillRatios.nanites
                : undefined;

        // Only show level badge for the actively selected/dragged building (zero clutter over 2.5D sprites)
        const showLevelBadgeNow = isSel || isBeingDragged;

        // Category-based color-coded footprint frame & soft glow (0 ctx.shadowBlur for 60 FPS)
        const itemDef = getGridStructureById(item.defId);
        const isHq = item.defId === 'command_center';
        const catTheme = isHq
          ? { fill: 'rgba(255, 247, 214, 0.22)', stroke: 'rgba(255, 247, 214, 0.90)', corner: '#FAE897' }
          : itemDef.category === 'economy'
            ? { fill: 'rgba(245, 158, 11, 0.16)', stroke: 'rgba(245, 158, 11, 0.72)', corner: '#FBBF24' }
            : itemDef.category === 'defense' || itemDef.category === 'walls'
              ? { fill: 'rgba(251, 113, 133, 0.15)', stroke: 'rgba(251, 113, 133, 0.72)', corner: '#FB7185' }
              : { fill: 'rgba(56, 236, 200, 0.14)', stroke: 'rgba(56, 236, 200, 0.70)', corner: '#38BDF8' };

        if (!isBeingDragged && !hasBuildingSprite(item.defId, item.level)) {
          const pad = isWall ? 0.5 : 1;
          const overviewBoost = cam.zoom <= 1.25 ? 1 : 0.72;
          ctx.save();
          ctx.globalAlpha = overviewBoost;
          ctx.fillStyle = catTheme.fill;
          ctx.fillRect(px + pad, py + pad, pw - pad * 2, ph - pad * 2);
          ctx.strokeStyle = catTheme.stroke;
          ctx.lineWidth = isHq ? 2.1 : isWall ? 1.15 : 1.5;
          ctx.strokeRect(px + pad, py + pad, pw - pad * 2, ph - pad * 2);

          // Crisp corner ticks on Headquarters and multi-cell buildings for instant overview readability
          if (!isWall && (isHq || item.width >= 2)) {
            const tick = Math.min(7, pw * 0.22);
            ctx.strokeStyle = catTheme.corner;
            ctx.lineWidth = isHq ? 2.2 : 1.6;
            ctx.beginPath();
            // Top-left
            ctx.moveTo(px + pad, py + pad + tick);
            ctx.lineTo(px + pad, py + pad);
            ctx.lineTo(px + pad + tick, py + pad);
            // Top-right
            ctx.moveTo(px + pw - pad - tick, py + pad);
            ctx.lineTo(px + pw - pad, py + pad);
            ctx.lineTo(px + pw - pad, py + pad + tick);
            // Bottom-left
            ctx.moveTo(px + pad, py + ph - pad - tick);
            ctx.lineTo(px + pad, py + ph - pad);
            ctx.lineTo(px + pad + tick, py + ph - pad);
            // Bottom-right
            ctx.moveTo(px + pw - pad - tick, py + ph - pad);
            ctx.lineTo(px + pw - pad, py + ph - pad);
            ctx.lineTo(px + pw - pad, py + ph - pad - tick);
            ctx.stroke();
          }
          ctx.restore();
        }

        drawBaseStructureCanvas(ctx, {
          defId: item.defId,
          x: px,
          y: py,
          w: pw,
          h: ph,
          level: item.level,
          time: tSec,
          specId: item.specId,
          overclocked: oc,
          selected: isSel || isBeingDragged,
          showLevelBadge: showLevelBadgeNow,
          fillRatio: itemFillRatio,
          construction: constructionRender,
          completionFlash: compFlash,
          mastery: d.masteryBuffs?.[item.defId],
          expeditionActive:
            item.defId === 'expedition_hangar'
              ? (d.activeExpeditionsCount || 0) > 0
              : undefined,
          aimAngle:
            item.defId === 'cryo_tower'
              ? 0
              : -Math.PI / 2 + Math.sin(tSec * 0.9 + item.x * 0.7) * 0.45,
          wallNeighbors: isWall
            ? {
                up: d.wallSet.has(`${item.x},${item.y - 1}`),
                down: d.wallSet.has(`${item.x},${item.y + 1}`),
                left: d.wallSet.has(`${item.x - 1},${item.y}`),
                right: d.wallSet.has(`${item.x + 1},${item.y}`),
              }
            : undefined,
        });

        if (isBeingDragged) {
          ctx.restore();
        }

        if (constructionRender && !isBeingDragged) {
          timerPlatesToDraw.push({
            x: px,
            y: py,
            w: pw,
            construction: constructionRender,
          });
        }

        // Floating Collectable Resource Bubble over completed producer buildings (skip if constructing)
        if (!isBeingDragged && item.level >= 1 && !constructionRender) {
          let resKind: CollectKind | null = null;
          let accent = '#F59E0B';
          if (item.defId === 'alloy_factory') {
            resKind = 'alloy';
            accent = '#F59E0B';
          } else if (item.defId === 'plasma_synthesizer') {
            resKind = 'plasma';
            accent = '#C084FC';
          } else if (item.defId === 'nano_incubator') {
            resKind = 'nanites';
            accent = '#34D399';
          } else if (item.defId === 'diamond_mine') {
            resKind = 'diamonds';
            accent = '#38BDF8';
          }

          if (resKind) {
            let pending = 0;
            let fillRatio = 0;
            let isFull = false;

            if (resKind === 'diamonds') {
              pending = d.diamondYield.pending;
              fillRatio =
                d.diamondYield.cap > 0
                  ? Math.min(1, d.diamondYield.pending / d.diamondYield.cap)
                  : 0;
              isFull = d.diamondYield.cap > 0 && d.diamondYield.pending >= d.diamondYield.cap;
            } else {
              const cState = d.collectorStates[item.uid];
              if (cState) {
                pending = cState.pending;
                fillRatio = cState.fillRatio;
                isFull = cState.isFull;
              }
            }

            if (pending >= 1) {
              const bob = Math.sin(tSec * 3.4 + item.x * 0.8) * 1.6;
              const bx = px + pw * 0.5;
              const by = py - 2 + bob;
              const r = 10.5;

              drawCollectorResourceBubble(ctx, {
                x: bx,
                y: by,
                radius: r,
                accent,
                resourceKind: resKind,
                pending,
                fillRatio,
                isFull,
                time: tSec,
              });

              nextBubbleHits.push({
                uid: item.uid,
                kind: resKind,
                amount: pending,
                accent: isFull ? '#FACC15' : accent,
                worldX: bx,
                worldY: by,
                hitRadius: r + 11,
              });
            }
          }
        }
      }

      // Render Heroes walking around the Base along open corridors between buildings
      const activeHeroPosts = orderedItems.filter((item) => {
        if (item.level <= 0) return false;
        const def = getGridStructureById(item.defId);
        if (!def.isHeroPost || !def.heroInfo) return false;
        if (hd.active && hd.uid === item.uid) return false;
        return true;
      });

      if (activeHeroPosts.length > 0) {
        const bMin = d.unlockedBounds.min;
        const bMax = d.unlockedBounds.max;
        const blockedCells = new Uint8Array(GRID_SIZE * GRID_SIZE);
        for (const it of orderedItems) {
          if (it.defId === 'emp_mine' || it.defId === 'cryo_trap') continue;
          for (let gy = it.y; gy < it.y + it.height; gy++) {
            for (let gx = it.x; gx < it.x + it.width; gx++) {
              if (gx >= 0 && gx < GRID_SIZE && gy >= 0 && gy < GRID_SIZE) {
                blockedCells[gy * GRID_SIZE + gx] = 1;
              }
            }
          }
        }

        const isWalkable = (cx: number, cy: number) =>
          cx >= bMin &&
          cx <= bMax &&
          cy >= bMin &&
          cy <= bMax &&
          blockedCells[cy * GRID_SIZE + cx] === 0;

        const findFreeCellNear = (px: number, py: number, pw: number, ph: number) => {
          const sx = Math.max(bMin, Math.min(bMax, Math.floor(px / CELL_PX)));
          const sy = Math.max(bMin, Math.min(bMax, Math.floor(py / CELL_PX)));
          if (isWalkable(sx, sy)) return { cx: sx, cy: sy };
          const gx0 = Math.floor(px / CELL_PX);
          const gy0 = Math.floor(py / CELL_PX);
          const gw = Math.max(1, Math.round(pw / CELL_PX));
          const gh = Math.max(1, Math.round(ph / CELL_PX));
          for (let r = 1; r <= 3; r++) {
            for (let cy = gy0 - r; cy <= gy0 + gh - 1 + r; cy++) {
              for (let cx = gx0 - r; cx <= gx0 + gw - 1 + r; cx++) {
                if (isWalkable(cx, cy)) return { cx, cy };
              }
            }
          }
          return null;
        };

        const computePatrolPath = (startCx: number, startCy: number): Array<{ x: number; y: number }> => {
          const total = GRID_SIZE * GRID_SIZE;
          const parent = new Int16Array(total).fill(-1);
          const dist = new Int16Array(total).fill(-1);
          const queue = new Int16Array(total);
          let head = 0;
          let tail = 0;
          const startIdx = startCy * GRID_SIZE + startCx;
          dist[startIdx] = 0;
          queue[tail++] = startIdx;

          const candidates: number[] = [];
          const dirs = [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ];

          while (head < tail) {
            const cur = queue[head++];
            const curDist = dist[cur];
            if (curDist >= 3 && curDist <= 14) {
              candidates.push(cur);
            }
            if (curDist >= 14) continue;
            const cx = cur % GRID_SIZE;
            const cy = (cur - cx) / GRID_SIZE;
            for (let k = 0; k < 4; k++) {
              const nx = cx + dirs[k][0];
              const ny = cy + dirs[k][1];
              if (!isWalkable(nx, ny)) continue;
              const nIdx = ny * GRID_SIZE + nx;
              if (dist[nIdx] !== -1) continue;
              dist[nIdx] = curDist + 1;
              parent[nIdx] = cur;
              queue[tail++] = nIdx;
            }
          }

          if (candidates.length === 0) return [];
          const targetIdx = candidates[Math.floor(Math.random() * candidates.length)];
          const rev: Array<{ x: number; y: number }> = [];
          let trace = targetIdx;
          while (trace !== -1 && trace !== startIdx) {
            const tx = trace % GRID_SIZE;
            const ty = (trace - tx) / GRID_SIZE;
            rev.push({ x: (tx + 0.5) * CELL_PX, y: (ty + 0.5) * CELL_PX });
            trace = parent[trace];
          }
          rev.reverse();
          return rev;
        };

        const walkers = heroWalkersRef.current;
        const activeUids = new Set(activeHeroPosts.map((it) => it.uid));
        for (const uid of walkers.keys()) {
          if (!activeUids.has(uid)) walkers.delete(uid);
        }

        // Depth-sort heroes by Y so lower heroes naturally overlap upper ones
        const heroesToDraw: Array<{
          kind: SupportHeroKind;
          x: number;
          y: number;
          angle: number;
          facingLeft: boolean;
          isMoving: boolean;
          walkPhase: number;
          dustPuffs: Array<{ x: number; y: number; life: number; maxLife: number }>;
        }> = [];

        const seenPatrolKinds = new Set<SupportHeroKind>();
        for (const item of activeHeroPosts) {
          const def = getGridStructureById(item.defId);
          if (!def.heroInfo) continue;
          const kind = def.heroInfo.heroKind;
          if (seenPatrolKinds.has(kind)) continue;
          seenPatrolKinds.add(kind);
          const px = item.x * CELL_PX;
          const py = item.y * CELL_PX;
          const pw = item.width * CELL_PX;
          const ph = item.height * CELL_PX;

          let w = walkers.get(item.uid);
          if (!w) {
            const spawn = findFreeCellNear(px, py, pw, ph);
            const sx = spawn ? (spawn.cx + 0.5) * CELL_PX : px + pw * 0.5;
            const sy = spawn ? (spawn.cy + 0.5) * CELL_PX : py + ph + CELL_PX * 0.35;
            w = {
              x: sx,
              y: sy,
              path: [],
              pauseTimer: 0.4 + Math.random() * 1.0,
              angle: 0,
              facingLeft: false,
              walkPhase: 0,
              moveBlend: 0,
              dustPuffs: [],
              lastTSec: tSec,
            };
            walkers.set(item.uid, w);
          }

          const dt = Math.max(0, Math.min(0.08, tSec - w.lastTSec));
          w.lastTSec = tSec;

          // If player built something on top of the hero's current cell, nudge to nearest free cell
          const curCx = Math.max(bMin, Math.min(bMax, Math.floor(w.x / CELL_PX)));
          const curCy = Math.max(bMin, Math.min(bMax, Math.floor(w.y / CELL_PX)));
          if (!isWalkable(curCx, curCy)) {
            const escape = findFreeCellNear(w.x, w.y, CELL_PX, CELL_PX) ?? findFreeCellNear(px, py, pw, ph);
            if (escape) {
              w.x = (escape.cx + 0.5) * CELL_PX;
              w.y = (escape.cy + 0.5) * CELL_PX;
              w.path = [];
            }
          }

          let isMoving = false;
          const speedPx = kind === 'valkyrie' ? 44 : kind === 'nova' ? 38 : 30;
          // Calibrated frame-stride factor: Titan ~6.5 fps, Nova ~8.0 fps, Valkyrie ~9.5 fps
          const strideFactor = kind === 'titan' ? 0.215 : kind === 'valkyrie' ? 0.215 : 0.21;
          const prevFrame = Math.floor(w.walkPhase);

          if (w.path.length > 0) {
            const nextPt = w.path[0];
            const dx = nextPt.x - w.x;
            const dy = nextPt.y - w.y;
            const distToPt = Math.hypot(dx, dy);
            if (distToPt > 1.0) {
              const step = Math.min(distToPt, speedPx * dt);
              const vx = (dx / distToPt) * speedPx;
              w.x += (dx / distToPt) * step;
              w.y += (dy / distToPt) * step;
              w.angle = Math.atan2(dy, dx);
              if (vx < -0.5) {
                w.facingLeft = true;
              } else if (vx > 0.5) {
                w.facingLeft = false;
              }
              w.walkPhase = (w.walkPhase + step * strideFactor) % 6;
              isMoving = true;
            }
            if (distToPt <= speedPx * dt + 1.4) {
              w.x = nextPt.x;
              w.y = nextPt.y;
              w.path.shift();
              if (w.path.length === 0) {
                w.pauseTimer = 1.6 + Math.random() * 2.2;
              }
            }
          } else {
            w.pauseTimer -= dt;
            if (w.pauseTimer <= 0) {
              const startCell = isWalkable(curCx, curCy)
                ? { cx: curCx, cy: curCy }
                : findFreeCellNear(px, py, pw, ph);
              if (startCell) {
                const nextPath = computePatrolPath(startCell.cx, startCell.cy);
                if (nextPath.length > 0) {
                  w.path = nextPath;
                } else {
                  w.pauseTimer = 1.5;
                }
              } else {
                w.pauseTimer = 1.5;
              }
            }
          }

          if (isMoving) {
            const curFrame = Math.floor(w.walkPhase);
            // Spawn subtle dust puff on foot-contact frames (0 and 3)
            if (curFrame !== prevFrame && (curFrame === 0 || curFrame === 3)) {
              if (w.dustPuffs.length < 6) {
                w.dustPuffs.push({
                  x: w.x + (Math.random() - 0.5) * 4,
                  y: w.y + 8,
                  life: 0.34,
                  maxLife: 0.34,
                });
              }
            }
          }

          for (let di = w.dustPuffs.length - 1; di >= 0; di--) {
            w.dustPuffs[di].life -= dt;
            if (w.dustPuffs[di].life <= 0) {
              w.dustPuffs.splice(di, 1);
            }
          }

          heroesToDraw.push({
            kind,
            x: w.x,
            y: w.y,
            angle: w.angle,
            facingLeft: w.facingLeft,
            isMoving,
            walkPhase: w.walkPhase,
            dustPuffs: w.dustPuffs,
          });
        }

        heroesToDraw.sort((a, b) => a.y - b.y);
        for (const h of heroesToDraw) {
          if (h.dustPuffs.length > 0) {
            for (const dp of h.dustPuffs) {
              const frac = Math.max(0, dp.life / dp.maxLife);
              ctx.fillStyle = `rgba(214, 232, 255, ${(frac * 0.32).toFixed(2)})`;
              ctx.beginPath();
              ctx.arc(dp.x, dp.y - (1 - frac) * 2.5, 1.6 + (1 - frac) * 2.2, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          drawCitadelHeroUnit(ctx, {
            kind: h.kind,
            x: h.x,
            y: h.y,
            r: 12.5,
            angle: h.angle,
            time: tSec,
            isMoving: h.isMoving,
            walkPhase: h.walkPhase,
            facingLeft: h.facingLeft,
            showBadge: false,
          });
        }
      }

      // Top-layer floating construction progress & timer plates (never clipped by adjacent roofs)
      for (const tp of timerPlatesToDraw) {
        drawConstructionTimerPlate(ctx, tp.x, tp.y, tp.w, tp.construction, tSec);
      }

      // Golden Tier Evolution Shockwaves (2 expanding rings + 12 deterministic golden sparks, 0 shadowBlur)
      const evoBursts = evolutionBurstsRef.current;
      for (let ei = evoBursts.length - 1; ei >= 0; ei--) {
        const eb = evoBursts[ei];
        eb.timer += dt;
        const p = eb.timer / eb.duration;
        if (p >= 1) {
          evoBursts.splice(ei, 1);
          continue;
        }
        const fade = 1 - p;
        const r1 = eb.radius * (0.45 + p * 1.45);
        const r2 = eb.radius * (0.25 + Math.max(0, p - 0.12) * 1.25);

        ctx.save();
        ctx.strokeStyle = `rgba(254, 240, 138, ${(fade * 0.92).toFixed(2)})`;
        ctx.lineWidth = Math.max(1.2, 3.2 * fade);
        ctx.beginPath();
        ctx.arc(eb.wx, eb.wy, r1, 0, Math.PI * 2);
        ctx.stroke();

        if (p > 0.12) {
          ctx.strokeStyle = `rgba(245, 158, 11, ${(fade * 0.72).toFixed(2)})`;
          ctx.lineWidth = Math.max(1, 2.2 * fade);
          ctx.beginPath();
          ctx.arc(eb.wx, eb.wy, r2, 0, Math.PI * 2);
          ctx.stroke();
        }

        // 12 deterministic golden sparks radiating outward
        const sparkCount = 12;
        for (let si = 0; si < sparkCount; si++) {
          const ang = (si / sparkCount) * Math.PI * 2 + p * 0.45;
          const dist = eb.radius * (0.3 + p * (1.1 + (si % 3) * 0.22));
          const sx = eb.wx + Math.cos(ang) * dist;
          const sy = eb.wy + Math.sin(ang) * dist - p * 14;
          ctx.fillStyle = si % 2 === 0 ? `rgba(254, 240, 138, ${(fade * 0.95).toFixed(2)})` : `rgba(56, 189, 248, ${(fade * 0.85).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(sx, sy, Math.max(1.1, 2.8 * fade), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Interactive Ghost Placement Preview («Призрак»)
      if (d.ghostPlace) {
        const gDef = getGridStructureById(d.ghostPlace.defId);
        const gx = d.ghostPlace.x;
        const gy = d.ghostPlace.y;
        const gpx = gx * CELL_PX;
        const gpy = gy * CELL_PX;
        const gpw = gDef.size * CELL_PX;
        const gph = gDef.size * CELL_PX;
        const gValid = isAreaFree(
          d.gridItems,
          gx,
          gy,
          gDef.size,
          gDef.size,
          undefined,
          d.expansionStage
        );

        // Soft translucent range circle for turrets / dome / overclock / radar
        if (
          gDef.attackRange ||
          gDef.id === 'dome_generator' ||
          gDef.id === 'overclock_tower' ||
          gDef.id === 'early_warning_radar'
        ) {
          const radCells =
            gDef.id === 'dome_generator'
              ? 2.6
              : gDef.id === 'overclock_tower'
                ? 4.0
                : gDef.id === 'early_warning_radar'
                  ? 5.0
                  : gDef.attackRange ?? 3.5;
          ctx.save();
          ctx.fillStyle = gValid ? `${gDef.accent}18` : 'rgba(244, 63, 94, 0.14)';
          ctx.strokeStyle = gValid ? `${gDef.accent}AA` : 'rgba(251, 113, 133, 0.85)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([5, 3]);
          ctx.beginPath();
          ctx.arc(gpx + gpw / 2, gpy + gph / 2, radCells * CELL_PX, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        // Footprint validity box
        ctx.save();
        ctx.fillStyle = gValid ? 'rgba(52, 211, 153, 0.24)' : 'rgba(244, 63, 94, 0.28)';
        ctx.strokeStyle = gValid ? '#34D399' : '#FB7185';
        ctx.lineWidth = 2;
        ctx.fillRect(gpx + 1, gpy + 1, gpw - 2, gph - 2);
        ctx.strokeRect(gpx + 1, gpy + 1, gpw - 2, gph - 2);
        ctx.globalAlpha = gValid ? 0.82 : 0.56;
        drawBaseStructureCanvas(ctx, {
          defId: d.ghostPlace.defId,
          x: gpx,
          y: gpy,
          w: gpw,
          h: gph,
          level: 1,
          time: tSec,
          selected: true,
          isGhost: true,
          showLevelBadge: false,
          fillRatio: 0.5,
          aimAngle: -Math.PI / 2,
          wallNeighbors:
            d.ghostPlace.defId === 'energy_wall'
              ? {
                  up: d.wallSet.has(`${d.ghostPlace.x},${d.ghostPlace.y - 1}`),
                  down: d.wallSet.has(`${d.ghostPlace.x},${d.ghostPlace.y + 1}`),
                  left: d.wallSet.has(`${d.ghostPlace.x - 1},${d.ghostPlace.y}`),
                  right: d.wallSet.has(`${d.ghostPlace.x + 1},${d.ghostPlace.y}`),
                }
              : undefined,
        });
        ctx.restore();
      }

      collectBubbleHitsRef.current = nextBubbleHits;

      ctx.restore();

      // Screen-space flying resource orbs (bezier arc to header counters)
      for (let i = flyingOrbsRef.current.length - 1; i >= 0; i--) {
        const orb = flyingOrbsRef.current[i];
        orb.timer += dt;
        if (orb.timer < 0) continue;
        const p = Math.min(1, orb.timer / orb.duration);
        const inv = 1 - p;
        const ox = inv * inv * orb.x + 2 * inv * p * orb.ctrlX + p * p * orb.targetX;
        const oy = inv * inv * orb.y + 2 * inv * p * orb.ctrlY + p * p * orb.targetY;

        ctx.save();
        ctx.globalAlpha = 1 - p * 0.25;
        ctx.fillStyle = orb.color;
        ctx.beginPath();
        ctx.arc(ox, oy, Math.max(0.5, orb.size * (1 - p * 0.35)), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(ox, oy, Math.max(0.5, orb.size * 0.4), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        if (p >= 1) flyingOrbsRef.current.splice(i, 1);
      }

      // Screen-space rising floating collection texts
      for (let i = collectTextsRef.current.length - 1; i >= 0; i--) {
        const ft = collectTextsRef.current[i];
        ft.timer += dt;
        const p = Math.min(1, ft.timer / ft.duration);
        const fy = ft.y - p * 34;

        ctx.save();
        ctx.globalAlpha = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
        ctx.font = '700 13px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#020617';
        ctx.fillText(ft.text, ft.x + 1, fy + 1);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, fy);
        ctx.restore();

        if (p >= 1) collectTextsRef.current.splice(i, 1);
      }

      // Clean map without noisy overlay text
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [currentStageDef.label]);

  const handleExpandClick = () => {
    const ok = onExpandPerimeter();
    if (ok) {
      soundEngine.buildComplete();
      scanWaveStartRef.current = performance.now();
    }
  };

  // Compute detailed current + green (+delta) upgrade stats for the compact Bottom Sheet
  const buildStatRows = (item: BaseGridItem, def: GridStructureDef) => {
    const lv = Math.max(1, item.level);
    const isMax = lv >= def.maxLevel;
    const rows: Array<{
      label: string;
      current: string;
      delta?: string;
      fullWidth?: boolean;
      subtext?: string;
    }> = [];

    const curHp = def.hpBase + (lv - 1) * def.hpPerLevel;
    const nextHp = def.hpBase + lv * def.hpPerLevel;
    rows.push({
      label: 'Прочность',
      current: `${curHp}`,
      delta: !isMax && nextHp > curHp ? `+${nextHp - curHp}` : undefined,
    });

    if (isCollectorBuildingId(def.id)) {
      const bonuses = getCollectorBonusesForItem(
        item,
        progress.base,
        progress.buildingMasteryBuffs
      );
      const curRate = Math.round(getCollectorHourlyProduction(def.id, lv, bonuses));
      const nextRate = Math.round(getCollectorHourlyProduction(def.id, lv + 1, bonuses));
      const curCap = getCollectorStorageCapacity(def.id, lv, bonuses);
      const nextCap = getCollectorStorageCapacity(def.id, lv + 1, bonuses);
      const curAuto = formatAutonomyHours(getCollectorAutonomyHours(lv));
      const nextAuto = formatAutonomyHours(getCollectorAutonomyHours(lv + 1));

      rows.push({
        label: 'Добыча',
        current: `${curRate}/ч`,
        delta: !isMax && nextRate > curRate ? `+${nextRate - curRate}/ч` : undefined,
      });
      rows.push({
        label: 'Лимит запаса',
        current: !isMax
          ? `${curCap.toLocaleString('ru-RU')} → ${nextCap.toLocaleString('ru-RU')}`
          : curCap.toLocaleString('ru-RU'),
        delta: !isMax && nextCap > curCap ? `+${(nextCap - curCap).toLocaleString('ru-RU')}` : undefined,
        subtext: !isMax ? `(${curAuto} → ${nextAuto})` : `(${curAuto})`,
        fullWidth: true,
      });
    } else if (def.id === 'diamond_mine') {
      const curDef = getDiamondMineLevelDef(lv);
      const nextDef = !isMax ? getDiamondMineLevelDef(lv + 1) : null;
      rows.push({
        label: 'Добыча',
        current: `${curDef.dailyRate}/день`,
        delta: nextDef && nextDef.dailyRate > curDef.dailyRate ? `+${nextDef.dailyRate - curDef.dailyRate}/день` : undefined,
      });
      rows.push({
        label: 'Ёмкость (100 дн.)',
        current: `${curDef.dailyRate * 100}`,
        delta: nextDef && nextDef.dailyRate > curDef.dailyRate ? `+${(nextDef.dailyRate - curDef.dailyRate) * 100}` : undefined,
      });
    } else if (def.id === 'alloy_storage') {
      const curBonus = getStorageBuildingCapacity('alloy_storage', lv, item.specId);
      const nextBonus = getStorageBuildingCapacity('alloy_storage', lv + 1, item.specId);
      const rate = yields.alloy.perHour;
      rows.push({
        label: 'Склад Сплава',
        current: `+${curBonus.toLocaleString('ru-RU')}`,
        delta: !isMax ? `+${(nextBonus - curBonus).toLocaleString('ru-RU')}` : undefined,
      });
      rows.push({
        label: 'Занято',
        current: `${progress.alloy.toLocaleString('ru-RU')}/${storageCaps.alloy.toLocaleString('ru-RU')}`,
      });
      if (rate > 0) {
        rows.push({
          label: 'Автономность базы',
          current: formatAutonomyHours(storageCaps.alloy / rate),
          fullWidth: true,
        });
      }
    } else if (def.id === 'plasma_storage') {
      const curBonus = getStorageBuildingCapacity('plasma_storage', lv, item.specId);
      const nextBonus = getStorageBuildingCapacity('plasma_storage', lv + 1, item.specId);
      const rate = yields.plasma.perHour;
      rows.push({
        label: 'Склад Плазмы',
        current: `+${curBonus.toLocaleString('ru-RU')}`,
        delta: !isMax ? `+${(nextBonus - curBonus).toLocaleString('ru-RU')}` : undefined,
      });
      rows.push({
        label: 'Занято',
        current: `${(progress.plasma || 0).toLocaleString('ru-RU')}/${storageCaps.plasma.toLocaleString('ru-RU')}`,
      });
      if (rate > 0) {
        rows.push({
          label: 'Автономность базы',
          current: formatAutonomyHours(storageCaps.plasma / rate),
          fullWidth: true,
        });
      }
    } else if (def.id === 'nanite_bunker') {
      const curBonus = getStorageBuildingCapacity('nanite_bunker', lv, item.specId);
      const nextBonus = getStorageBuildingCapacity('nanite_bunker', lv + 1, item.specId);
      const rate = yields.nanites.perHour;
      rows.push({
        label: 'Склад Нанитов',
        current: `+${curBonus.toLocaleString('ru-RU')}`,
        delta: !isMax ? `+${(nextBonus - curBonus).toLocaleString('ru-RU')}` : undefined,
      });
      rows.push({
        label: 'Занято',
        current: `${(progress.nanites || 0).toLocaleString('ru-RU')}/${storageCaps.nanites.toLocaleString('ru-RU')}`,
      });
      if (rate > 0) {
        rows.push({
          label: 'Автономность базы',
          current: formatAutonomyHours(storageCaps.nanites / rate),
          fullWidth: true,
        });
      }
    } else if (def.id === 'energy_reactor') {
      const curMw = lv * 25 + (item.specId === 'a' ? 20 : 0);
      rows.push({ label: 'Выработка', current: `+${curMw} МВт`, delta: !isMax ? `+25 МВт` : undefined });
    } else if (def.id === 'early_warning_radar') {
      rows.push({
        label: 'Дальность башен',
        current: item.specId === 'a' ? '+20% (Ветка А)' : '+10%',
      });
      rows.push({
        label: 'Техноданные',
        current: `+${lv * 8}%${item.specId === 'b' ? ' · +25% (Б)' : ''}`,
        delta: !isMax ? `+8%` : undefined,
      });
    } else if (def.id === 'overclock_tower') {
      const baseHaste = item.specId === 'b' ? 28 : 15;
      const curPct = Math.round(baseHaste + (lv - 1) * 1.5);
      const nextPct = Math.round(baseHaste + lv * 1.5);
      rows.push({
        label: 'Аура темпа',
        current: `+${curPct}%`,
        delta: !isMax && nextPct > curPct ? `+${nextPct - curPct}%` : undefined,
      });
      rows.push({ label: 'Радиус', current: `${item.specId === 'a' ? '5.2' : '4.0'} кл.` });
    } else if (def.isTurret && def.attackDamage) {
      const curDmg = Math.round(def.attackDamage * (1 + (lv - 1) * 0.28));
      const nextDmg = Math.round(def.attackDamage * (1 + lv * 0.28));
      rows.push({ label: 'Урон', current: `${curDmg}`, delta: !isMax ? `+${nextDmg - curDmg}` : undefined });
      if (def.attackRate) {
        const curDps = Math.round(curDmg * def.attackRate);
        const nextDps = Math.round(nextDmg * def.attackRate);
        rows.push({
          label: 'Темп / Урон/с',
          current: `${def.attackRate}/с · ${curDps}/с`,
          delta: !isMax ? `+${nextDps - curDps}/с` : undefined,
        });
      }
      if (def.attackRange) {
        rows.push({ label: 'Дальность', current: `${def.attackRange} кл.` });
      }
      if (def.splashRadius) {
        rows.push({ label: 'По области', current: `${def.splashRadius} кл.` });
      }
      if (def.id === 'tesla_coil') {
        rows.push({ label: 'Цепь молний', current: item.specId === 'a' ? '5 целей' : '3 цели' });
      } else if (def.id === 'rail_tower') {
        rows.push({ label: 'Пробитие', current: item.specId === 'a' ? '4 цели' : '2 цели' });
      } else if (def.id === 'cryo_tower') {
        rows.push({ label: 'Замедление', current: item.specId === 'a' ? '55%' : '40%' });
      } else if (def.id === 'inferno_emitter') {
        rows.push({ label: 'Разгон луча', current: item.specId === 'a' ? 'до ×4.0' : 'до ×3.4' });
      }
    } else if (def.id === 'dome_generator') {
      const curShield = 240 + lv * 120;
      rows.push({ label: 'Щит', current: `${curShield}`, delta: !isMax ? `+120` : undefined });
      rows.push({ label: 'Радиус щита', current: item.specId === 'a' ? '3.3 кл.' : '2.6 кл.' });
    } else if (def.isTrap) {
      const trapDmg = def.attackDamage ? Math.round(def.attackDamage * (1 + (lv - 1) * 0.28)) : 0;
      const nextTrapDmg = def.attackDamage ? Math.round(def.attackDamage * (1 + lv * 0.28)) : 0;
      if (trapDmg > 0) {
        rows.push({
          label: 'Урон срабатывания',
          current: `${trapDmg}`,
          delta: !isMax ? `+${nextTrapDmg - trapDmg}` : undefined,
        });
      }
      rows.push({
        label: 'Радиус',
        current: `${def.splashRadius || 1.8} кл.`,
      });
      rows.push({
        label: 'Эффект',
        current: def.id === 'emp_mine' ? 'Оглушение 2.4с' : 'Замедление 45% (4с)',
        fullWidth: true,
      });
    } else if (def.isHeroPost && def.heroInfo) {
      const hi = def.heroInfo;
      const curHeroHp = hi.hpBase + (lv - 1) * hi.hpPerLevel;
      const curDmg = Math.round(hi.attackDamage * (1 + (lv - 1) * 0.25));
      const nextDmg = Math.round(hi.attackDamage * (1 + lv * 0.25));
      rows.push({ label: 'Герой', current: hi.heroName });
      rows.push({ label: 'ОЗ героя', current: `${curHeroHp}`, delta: !isMax ? `+${hi.hpPerLevel}` : undefined });
      rows.push({ label: 'Урон героя', current: `${curDmg}`, delta: !isMax ? `+${nextDmg - curDmg}` : undefined });
      rows.push({ label: 'Перезарядка', current: `${hi.skillCooldown}с` });
    } else if (def.id === 'command_center') {
      const curBaseCap = getCommandCenterBaseStorage(lv);
      const nextBaseCap = getCommandCenterBaseStorage(lv + 1);
      rows.push({ label: 'Бонус ОЗ', current: `+${lv * 5}%`, delta: !isMax ? `+5%` : undefined });
      rows.push({ label: 'Выработка', current: `+${lv * 10} МВт`, delta: !isMax ? `+10 МВт` : undefined });
      if (!isMax && (lv === 4 || lv === 9)) {
        rows.push({
          label: 'Дроны-строители',
          current: `${getMaxBuilderSlots(lv)}`,
          delta: '+1 строитель',
          fullWidth: true,
        });
      }
      rows.push({
        label: 'Базовый склад',
        current: `Сплав ${curBaseCap.alloy.toLocaleString('ru-RU')} · Плазма ${curBaseCap.plasma.toLocaleString('ru-RU')} · Наниты ${curBaseCap.nanites.toLocaleString('ru-RU')}`,
        delta: !isMax
          ? `+${(nextBaseCap.alloy - curBaseCap.alloy).toLocaleString('ru-RU')} Спл · +${(nextBaseCap.plasma - curBaseCap.plasma).toLocaleString('ru-RU')} Пл · +${(nextBaseCap.nanites - curBaseCap.nanites).toLocaleString('ru-RU')} Нан`
          : undefined,
        fullWidth: true,
      });
    } else if (def.id === 'weapon_forge') {
      rows.push({ label: 'Крит-шанс', current: `+${lv * 2}%`, delta: !isMax ? `+2%` : undefined });
      rows.push({
        label: 'Чертежи',
        current: `${Math.min(10, lv)}/10`,
        delta: lv < 10 ? `+1` : undefined,
      });
    }

    if (def.energyPerLevel > 0) {
      rows.push({
        label: 'Питание',
        current: `${lv * def.energyPerLevel} МВт`,
        delta: !isMax ? `+${def.energyPerLevel}` : undefined,
      });
    }

    return rows;
  };

  // Compact Glassmorphic Bottom Sheet Inspector for Selected Building
  const renderBottomSheet = () => {
    if (
      mode !== 'inspect' ||
      !selectedItem ||
      !selectedDef ||
      buildModalOpen ||
      resetModalOpen ||
      expandModalOpen ||
      specModalUid
    ) {
      return null;
    }

    const underConstruction = isItemUnderConstruction(selectedItem, now);
    const constructionTargetLv =
      selectedItem.constructionTargetLevel ?? Math.min(selectedDef.maxLevel, selectedItem.level + 1);
    const constructionRemSec = underConstruction
      ? getItemRemainingConstructionSec(selectedItem, now)
      : 0;
    const constructionTotalSec = Math.max(
      1,
      selectedItem.constructionDuration || getBuildTimeSeconds(selectedDef.id, constructionTargetLv)
    );
    const constructionProgressPct = underConstruction
      ? Math.max(2, Math.min(100, Math.round((1 - constructionRemSec / constructionTotalSec) * 100)))
      : 0;
    const speedupCost = underConstruction ? getDiamondSkipCost(constructionRemSec * 1000) : 0;
    const isFreeSpeedup = underConstruction && speedupCost === 0;
    const canAffordSpeedup = isFreeSpeedup || (progress.diamonds || 0) >= speedupCost;
    const cancelRefund = underConstruction ? getCancelRefund(selectedItem) : null;

    const isMax = selectedItem.level >= selectedDef.maxLevel;
    const isDiamondMine = selectedDef.id === 'diamond_mine';
    const upCost = getGridUpgradeCost(selectedDef, Math.max(1, selectedItem.level));
    const diamondUpgradeCost = isDiamondMine
      ? getDiamondMineUpgradeCost(Math.max(1, selectedItem.level) + 1)
      : null;
    const upgradeTimeSec = !isMax
      ? getBuildTimeSeconds(selectedDef.id, Math.max(1, selectedItem.level) + 1)
      : 0;
    const needsCc =
      !adminFreeBuild &&
      !isDiamondMine &&
      selectedDef.id !== 'command_center' &&
      selectedItem.level >= ccLevel;
    const needsEnergy =
      !adminFreeBuild &&
      selectedDef.energyPerLevel > 0 &&
      energyStats.free < selectedDef.energyPerLevel;
    const needsBuilder = !adminFreeBuild && upgradeTimeSec > 0 && freeBuilders <= 0;
    const canAffordUpgrade = adminFreeBuild
      ? true
      : isDiamondMine
        ? diamondUpgradeCost !== null && (progress.diamonds || 0) >= diamondUpgradeCost
        : progress.alloy >= upCost.alloy &&
          progress.crystals >= upCost.crystals &&
          (progress.plasma || 0) >= upCost.plasma &&
          (progress.nanites || 0) >= upCost.nanites &&
          progress.techData >= upCost.techData &&
          (progress.swarmCores || 0) >= upCost.swarmCores;
    const canUpgrade =
      !underConstruction &&
      !isMax &&
      !needsCc &&
      !needsEnergy &&
      !needsBuilder &&
      canAffordUpgrade;

    const canDemolish =
      !underConstruction &&
      selectedItem.defId !== 'command_center' &&
      (selectedDef.isWall ||
        selectedDef.isTrap ||
        (countsByDef[selectedItem.defId] || 0) > 1 ||
        selectedDef.isTurret ||
        selectedItem.defId !== 'alloy_factory');

    const activeSpec = selectedItem.specId
      ? selectedDef.specializations.find((s) => s.id === selectedItem.specId)
      : null;

    const statRows = buildStatRows(selectedItem, selectedDef);
    const priorityMode: TurretFirePriority = selectedItem.priority || 'nearest';
    const hqPreview =
      selectedDef.id === 'command_center' && selectedItem.level < 15
        ? getHqUpgradePreview(selectedItem.level, GRID_STRUCTURES)
        : null;

    return (
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex justify-center px-2 pb-2">
        <div
          className="obs-chrome-nav pointer-events-auto flex max-h-[60dvh] w-full flex-col overflow-hidden rounded-2xl border shadow-[0_-14px_40px_rgba(4,10,24,0.92)]"
          style={{
            borderColor: underConstruction
              ? 'rgba(250, 232, 151, 0.6)'
              : `${selectedDef.accent}66`,
          }}
        >
          {/* Compact Sticky Header: Icon + Name + Level + Category/Size + Close */}
          <div className="sticky top-0 z-10 shrink-0 border-b border-[#E2EEFF]/14 bg-[#0D1830]/96 px-3 pb-2 pt-2">
            <div className="mb-1.5 flex justify-center">
              <div className="h-1 w-8 rounded-full bg-white/20" />
            </div>
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                {selectedDef.isHeroPost && selectedDef.heroInfo ? (
                  <DefenseHeroCanvasPreview kind={selectedDef.heroInfo.heroKind} size={36} />
                ) : (
                  <StructureThumb
                    defId={selectedDef.id}
                    size={36}
                    level={Math.max(1, selectedItem.level)}
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                    <h3 className="font-display text-[13px] font-bold leading-snug text-slate-100">
                      {selectedDef.name}
                    </h3>
                    {underConstruction ? (
                      <span className="shrink-0 rounded bg-amber-400/20 px-1.5 py-0.5 font-mono-num text-[11px] font-bold text-amber-300 ring-1 ring-amber-400/40 whitespace-nowrap">
                        {selectedItem.level <= 0
                          ? 'Стройка'
                          : `Ур. ${selectedItem.level}→${constructionTargetLv}`}
                      </span>
                    ) : (
                      <span className="shrink-0 font-mono-num text-[11px] font-bold text-cyan-300 whitespace-nowrap">
                        Ур. {selectedItem.level}/{selectedDef.maxLevel}
                      </span>
                    )}
                    {selectedItem.level >= 1 && (() => {
                      const tMeta = getBuildingVisualTierMeta(selectedItem.level);
                      const badgeCls =
                        tMeta.tier === 4
                          ? 'border-amber-300/70 bg-amber-400/20 text-amber-200'
                          : tMeta.tier === 3
                            ? 'border-violet-400/50 bg-violet-500/20 text-violet-200'
                            : tMeta.tier === 2
                              ? 'border-sky-400/45 bg-sky-500/15 text-sky-200'
                              : 'border-white/15 bg-slate-900/75 text-slate-300';
                      return (
                        <span
                          className={`shrink-0 rounded border px-1.5 py-px text-[10px] font-extrabold whitespace-nowrap ${badgeCls}`}
                        >
                          {tMeta.shortLabel}
                        </span>
                      );
                    })()}
                    <span className="shrink-0 rounded border border-white/10 bg-slate-950/75 px-1 py-px font-mono-num text-[11px] text-slate-400 whitespace-nowrap">
                      {selectedDef.size}×{selectedDef.size}
                    </span>
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-slate-400">
                    {selectedDef.role}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  soundEngine.uiClick();
                  setSelectedUid(null);
                }}
                aria-label="Закрыть панель здания"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-slate-950/80 text-slate-400 transition-colors hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Scrollable Compact Middle Body */}
          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto overflow-x-hidden custom-scroll px-3 py-2">
            {/* Панель Админа для выбранного здания */}
            {adminMode && (() => {
              const masteryDef = getBuildingMasteryDef(selectedDef.id);
              const masteryState = getBuildingMasteryState(
                progress.buildingMasteryBuffs,
                selectedDef.id
              );
              const curLv = Math.max(1, selectedItem.level);
              return (
                <div className="rounded-xl border border-fuchsia-400/55 bg-gradient-to-r from-fuchsia-950/65 via-purple-950/60 to-indigo-950/60 p-2 shadow-[0_0_16px_rgba(217,70,239,0.2)]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-micro font-extrabold text-fuchsia-200">
                      <Wrench className="h-3.5 w-3.5 shrink-0 text-fuchsia-300" />
                      <span>Админ: Ур. {curLv}/{selectedDef.maxLevel}</span>
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.uiClick();
                          onAdminSetStructureLevel?.(selectedItem.uid, Math.max(1, curLv - 1));
                        }}
                        className="flex h-9 w-9 items-center justify-center rounded-md border border-fuchsia-400/45 bg-slate-950/85 font-mono-num text-xs font-bold text-fuchsia-100 active:scale-95"
                      >
                        −
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.uiClick();
                          onAdminSetStructureLevel?.(
                            selectedItem.uid,
                            Math.min(selectedDef.maxLevel, curLv + 1)
                          );
                        }}
                        className="flex h-9 w-9 items-center justify-center rounded-md border border-fuchsia-400/45 bg-slate-950/85 font-mono-num text-xs font-bold text-fuchsia-100 active:scale-95"
                      >
                        +
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.uiClick();
                          onAdminSetStructureLevel?.(selectedItem.uid, selectedDef.maxLevel);
                        }}
                        className="rounded-md bg-fuchsia-500 px-2 py-1 text-[11px] font-extrabold text-slate-950 active:scale-95"
                      >
                        MAX
                      </button>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={selectedDef.maxLevel}
                    value={curLv}
                    onChange={(e) =>
                      onAdminSetStructureLevel?.(selectedItem.uid, Number(e.target.value))
                    }
                    className="mt-1.5 w-full accent-fuchsia-400"
                  />
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {underConstruction && (
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.upgradePick();
                          onAdminFinishStructure?.(selectedItem.uid);
                        }}
                        className="rounded-lg border border-amber-400/55 bg-amber-500/20 px-2 py-1 text-[11px] font-bold text-amber-200 active:scale-95"
                      >
                        Завершить стройку сейчас
                      </button>
                    )}
                    {masteryDef && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.uiClick();
                            onAdminToggleMastery?.(selectedDef.id, 'lv10');
                          }}
                          className={`rounded-lg border px-2 py-1 text-[11px] font-bold active:scale-95 ${
                            masteryState.lv10
                              ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                              : 'border-fuchsia-400/35 bg-slate-950/80 text-fuchsia-200'
                          }`}
                        >
                          Модуль Ур.10: {masteryState.lv10 ? 'ВКЛ' : 'ВЫКЛ'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.uiClick();
                            onAdminToggleMastery?.(selectedDef.id, 'lv15');
                          }}
                          className={`rounded-lg border px-2 py-1 text-[11px] font-bold active:scale-95 ${
                            masteryState.lv15
                              ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                              : 'border-fuchsia-400/35 bg-slate-950/80 text-fuchsia-200'
                          }`}
                        >
                          Модуль Ур.15: {masteryState.lv15 ? 'ВКЛ' : 'ВЫКЛ'}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Compact 2-Column Stats Grid */}
            <div className="grid grid-cols-2 gap-x-3 gap-y-1 font-mono-num text-[11px] tabular-nums">
              {statRows.map((row) => (
                <div
                  key={row.label}
                  className={`flex items-center justify-between gap-1 ${row.fullWidth ? 'col-span-2' : ''}`}
                >
                  <span className="truncate text-slate-400">{row.label}</span>
                  <span className="shrink-0 font-semibold text-slate-100">
                    {row.current}
                    {row.delta && (
                      <span className="ml-1 text-emerald-400">({row.delta})</span>
                    )}
                    {row.subtext && (
                      <span className="ml-1 text-[11px] font-normal text-slate-400">
                        {row.subtext}
                      </span>
                    )}
                  </span>
                </div>
              ))}
            </div>

            {/* Active Specialization or Lv. 5 Lock Hint */}
            {activeSpec ? (
              <div className="flex items-center gap-1.5 rounded-lg border border-rose-400/30 bg-rose-950/25 px-2 py-1 text-[11px]">
                <Flame className="h-3 w-3 shrink-0 text-rose-300" />
                <span className="truncate text-slate-200">
                  <strong className="text-rose-200">Спец.: {activeSpec.name}</strong> —{' '}
                  {activeSpec.effectSummary}
                </span>
              </div>
            ) : selectedDef.specializations.length > 0 && selectedItem.level < 5 ? (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-800/80 bg-slate-900/55 px-2 py-1 text-[11px] text-slate-400">
                <span className="inline-flex items-center gap-1 font-semibold text-slate-300">
                  <Flame className="h-3 w-3 shrink-0 text-rose-400/70" />
                  <span>Специализация</span>
                </span>
                <span className="inline-flex shrink-0 items-center gap-1 font-mono-num text-[11px] text-slate-400 whitespace-nowrap">
                  <Lock className="h-2.5 w-2.5 shrink-0" />
                  <span>Откроется на Ур. 5 здания</span>
                </span>
              </div>
            ) : null}

            {/* Collector Internal Storage Bar & Quick Collect */}
            {!underConstruction &&
              isCollectorBuildingId(selectedDef.id) &&
              selectedItem.level >= 1 &&
              (() => {
                const st = collectorStates[selectedItem.uid];
                if (!st) return null;
                const pct = Math.min(100, Math.round(st.fillRatio * 100));
                const resTheme =
                  st.resourceKind === 'alloy'
                    ? {
                        border: 'border-amber-400/35 bg-amber-950/25',
                        text: 'text-amber-300',
                        bar: 'from-amber-500 to-amber-300',
                        btn: 'from-amber-400 to-yellow-300 text-slate-950',
                        unit: 'Сплава',
                      }
                    : st.resourceKind === 'plasma'
                      ? {
                          border: 'border-purple-400/35 bg-purple-950/25',
                          text: 'text-purple-300',
                          bar: 'from-purple-500 to-fuchsia-300',
                          btn: 'from-purple-400 to-fuchsia-300 text-slate-950',
                          unit: 'Плазмы',
                        }
                      : {
                          border: 'border-emerald-400/35 bg-emerald-950/25',
                          text: 'text-emerald-300',
                          bar: 'from-emerald-500 to-teal-300',
                          btn: 'from-emerald-400 to-teal-300 text-slate-950',
                          unit: 'Нанитов',
                        };

                return (
                  <div
                    className={`rounded-lg border px-2.5 py-1.5 text-[11px] ${
                      st.isFull
                        ? 'border-amber-400/65 bg-amber-950/40'
                        : resTheme.border
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-200">
                        {st.isFull ? 'Запас заполнен' : 'Запас в здании'}
                      </span>
                      <span
                        className={`font-mono-num font-bold ${
                          st.isFull ? 'text-amber-300' : resTheme.text
                        }`}
                      >
                        {st.pending.toLocaleString('ru-RU')} / {st.capacity.toLocaleString('ru-RU')} ({pct}%)
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-950/90">
                      <div
                        className={`h-full rounded-full bg-gradient-to-r transition-all duration-300 ${
                          st.isFull
                            ? 'from-amber-400 via-yellow-300 to-amber-500'
                            : resTheme.bar
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-slate-400">
                      <span>
                        {st.isFull
                          ? 'Добыча на паузе'
                          : `До лимита: ~${formatCollectorTimeToFull(st.secondsToFull)}`}
                      </span>
                      <span className="font-mono-num">
                        Автономность: {formatAutonomyHours(st.autonomyHours)}
                      </span>
                    </div>
                    {st.pending >= 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.upgradePick();
                          onCollectResource(st.resourceKind, selectedItem.uid);
                        }}
                        className={`mt-1.5 w-full rounded-lg bg-gradient-to-r py-1.5 font-mono-num text-[11px] font-bold transition-transform active:scale-95 ${
                          st.isFull
                            ? 'from-amber-400 via-yellow-300 to-amber-400 text-slate-950'
                            : resTheme.btn
                        }`}
                      >
                        Собрать (+{st.pending.toLocaleString('ru-RU')} {resTheme.unit})
                      </button>
                    )}
                  </div>
                );
              })()}

            {/* Diamond Mine Yield Bar & Quick Collect */}
            {!underConstruction && isDiamondMine && selectedItem.level >= 1 && (
              <div className="rounded-lg border border-sky-400/40 bg-sky-950/35 px-2.5 py-1.5 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-sky-200">
                    <ResourceIcon type="diamonds" size={12} />
                    <span>{getDiamondMineLevelDef(selectedItem.level).dailyRate}/день · до 100 дн.</span>
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono-num font-bold tabular-nums text-cyan-200">
                    <span>
                      {diamondYield.pending.toLocaleString('ru-RU')} /{' '}
                      {diamondYield.cap.toLocaleString('ru-RU')}
                    </span>
                    <ResourceIcon type="diamonds" size={11} />
                  </span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-900/90">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-sky-400 to-cyan-300 transition-all duration-300"
                    style={{
                      width: `${Math.min(
                        100,
                        diamondYield.cap > 0 ? (diamondYield.pending / diamondYield.cap) * 100 : 0
                      )}%`,
                    }}
                  />
                </div>
                {diamondYield.pending >= 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.upgradePick();
                      onCollectResource('diamonds');
                    }}
                    className="mt-1.5 inline-flex w-full items-center justify-center gap-1 rounded-lg bg-gradient-to-r from-sky-400 to-cyan-300 py-1.5 font-mono-num text-[11px] font-bold tabular-nums text-slate-950 active:scale-95"
                  >
                    <span>Собрать +{diamondYield.pending.toLocaleString('ru-RU')}</span>
                    <ResourceIcon type="diamonds" size={12} />
                  </button>
                )}
              </div>
            )}

            {/* Storage Fill Bar & Near-Full Warning */}
            {!underConstruction &&
              (selectedDef.id === 'alloy_storage' ||
                selectedDef.id === 'plasma_storage' ||
                selectedDef.id === 'nanite_bunker') &&
              (() => {
                const kind =
                  selectedDef.id === 'alloy_storage'
                    ? 'alloy'
                    : selectedDef.id === 'plasma_storage'
                      ? 'plasma'
                      : 'nanites';
                const have =
                  kind === 'alloy'
                    ? progress.alloy
                    : kind === 'plasma'
                      ? progress.plasma || 0
                      : progress.nanites || 0;
                const cap = storageCaps[kind];
                const pct = cap > 0 ? Math.min(100, Math.round((have / cap) * 100)) : 0;
                const isNearFull = pct >= 92;
                const barCls = isNearFull
                  ? 'from-amber-400 to-rose-400'
                  : kind === 'alloy'
                    ? 'from-amber-500 to-yellow-300'
                    : kind === 'plasma'
                      ? 'from-purple-500 to-fuchsia-400'
                      : 'from-emerald-500 to-teal-300';
                return (
                  <div
                    className={`rounded-lg border px-2.5 py-1.5 text-[11px] ${
                      isNearFull
                        ? 'border-amber-400/50 bg-amber-950/30'
                        : 'border-white/10 bg-slate-950/75'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-300">Заполненность склада</span>
                      <span className="font-mono-num font-bold tabular-nums text-slate-100">
                        {have.toLocaleString('ru-RU')} / {cap.toLocaleString('ru-RU')} ({pct}%)
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-900">
                      <div
                        className={`h-full rounded-full bg-gradient-to-r transition-all ${barCls}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    {isNearFull && (
                      <div className="mt-1 text-[11px] font-semibold text-amber-300">
                        Склад почти полон — добыча скоро остановится
                      </div>
                    )}
                  </div>
                );
              })()}

            {/* Hero Companion Selector & Perks/Synergies Accordion */}
            {selectedDef.isHeroPost && selectedDef.heroInfo && (() => {
              const hi = selectedDef.heroInfo;
              const relatedSynergies = HERO_SYNERGIES.filter(
                (syn) => syn.a === hi.heroKind || syn.b === hi.heroKind
              );
              const isSelectedHero = resolveSelectedSupportHero(progress)?.kind === hi.heroKind;
              return (
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2 rounded-lg border border-white/10 bg-slate-950/75 px-2.5 py-2">
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold" style={{ color: selectedDef.accent }}>
                        {hi.heroName} · Напарник
                      </div>
                      <div className="mt-0.5 text-[11px] leading-snug text-slate-300">
                        {hi.campaignSupportSummary}
                      </div>
                    </div>
                    {onSelectSupportHero && (
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.uiClick();
                          onSelectSupportHero(hi.heroKind);
                        }}
                        className={`min-h-[40px] shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-bold whitespace-nowrap transition-all ${
                          isSelectedHero
                            ? 'border border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                            : 'bg-teal-400 text-slate-950 active:scale-95'
                        }`}
                      >
                        {isSelectedHero ? 'Выбран' : 'Напарником'}
                      </button>
                    )}
                  </div>

                  <div className="rounded-lg border border-white/10 bg-slate-950/75">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.uiClick();
                        setHeroPerksOpen((v) => !v);
                      }}
                      className="flex min-h-[40px] w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left text-[11px] font-bold text-slate-200"
                    >
                      <span>Перки Ур. 3 / 6 / 10 и Синергии</span>
                      {heroPerksOpen ? (
                        <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                      )}
                    </button>
                    {heroPerksOpen && (
                      <div className="space-y-1.5 border-t border-white/10 px-2.5 py-2 text-[11px]">
                        {(hi.perks || []).map((perk) => {
                          const unlocked = selectedItem.level >= perk.level;
                          return (
                            <div
                              key={perk.level}
                              className={`rounded-md border px-2 py-1 ${
                                unlocked
                                  ? 'border-emerald-500/35 bg-emerald-950/20 text-slate-200'
                                  : 'border-slate-800 bg-slate-900/50 text-slate-400'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold">
                                  Ур. {perk.level} · {perk.name}
                                </span>
                                {unlocked ? (
                                  <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-400" />
                                ) : (
                                  <Lock className="h-3 w-3 shrink-0 text-slate-500" />
                                )}
                              </div>
                              <div className="mt-0.5 leading-snug text-slate-300">
                                {perk.description}
                              </div>
                            </div>
                          );
                        })}
                        {relatedSynergies.length > 0 && (
                          <div className="space-y-1 pt-1">
                            <div className="text-[11px] font-bold text-cyan-300">Синергии отряда:</div>
                            {relatedSynergies.map((syn) => (
                              <div
                                key={syn.id}
                                className="rounded-md border border-cyan-500/25 bg-cyan-950/20 px-2 py-1 text-slate-200"
                              >
                                <div className="font-bold text-cyan-200">{syn.title}</div>
                                <div className="mt-0.5 leading-snug text-slate-300">{syn.effectText}</div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Contextual Compact Controls */}
            {selectedDef.isTurret && (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-slate-950/70 px-2.5 py-1">
                <span className="text-[11px] text-slate-400">Приоритет цели</span>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.uiClick();
                    onCycleTurretPriority(selectedItem.uid);
                  }}
                  className="flex items-center gap-1 rounded-md border border-cyan-500/40 bg-cyan-500/12 px-2 py-0.5 text-[11px] font-semibold text-cyan-200 active:scale-95"
                >
                  <Crosshair className="h-3 w-3" />
                  <span>{PRIORITY_LABELS[priorityMode]}</span>
                </button>
              </div>
            )}

            {selectedDef.id === 'plasma_synthesizer' && (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-purple-500/30 bg-purple-500/10 px-2.5 py-1.5">
                <div className="flex items-center gap-1.5 text-micro text-purple-200">
                  <span
                    className="inline-flex items-center gap-1 font-mono-num font-bold whitespace-nowrap text-amber-300"
                    title={`Сплав: ${ALLOY_TO_PLASMA_COST}`}
                  >
                    <ResourceIcon type="alloy" size={12} />
                    {ALLOY_TO_PLASMA_COST}
                  </span>
                  <span className="text-slate-400">→</span>
                  <span
                    className="inline-flex items-center gap-1 font-mono-num font-bold whitespace-nowrap text-purple-200"
                    title={`Плазма: +${selectedItem.specId === 'b' ? Math.round(ALLOY_TO_PLASMA_YIELD * 1.5) : ALLOY_TO_PLASMA_YIELD}`}
                  >
                    <ResourceIcon type="plasma" size={12} />+
                    {selectedItem.specId === 'b'
                      ? Math.round(ALLOY_TO_PLASMA_YIELD * 1.5)
                      : ALLOY_TO_PLASMA_YIELD}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={progress.alloy < ALLOY_TO_PLASMA_COST}
                  onClick={() => {
                    soundEngine.upgradePick();
                    onConvertAlloyToPlasma();
                  }}
                  className={`flex min-h-[40px] shrink-0 items-center gap-1 rounded-lg px-3 py-1 text-micro font-bold whitespace-nowrap ${
                    progress.alloy >= ALLOY_TO_PLASMA_COST
                      ? 'bg-purple-400 text-slate-950 active:scale-95'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <ArrowRightLeft className="h-3.5 w-3.5" />
                  <span>Создать</span>
                </button>
              </div>
            )}

            {selectedDef.id === 'command_center' && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.uiClick();
                  setResetModalOpen(true);
                }}
                className="flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-lg border border-rose-500/35 bg-rose-950/25 px-3 py-1.5 text-label font-semibold text-rose-200 transition-colors hover:bg-rose-500/20 active:scale-[0.98]"
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0 text-rose-300" />
                <span>Сбросить планировку базы</span>
              </button>
            )}

            {(selectedDef.id === 'synthesis_lab' ||
              selectedDef.id === 'expedition_hangar') && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.uiClick();
                  if (selectedDef.id === 'synthesis_lab') onOpenLabTab('skills');
                  else onOpenWorkshopTab();
                }}
                className="flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-lg border border-cyan-500/35 bg-cyan-500/12 py-1.5 text-label font-semibold text-cyan-200 hover:bg-cyan-500/20"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>
                  {selectedDef.id === 'synthesis_lab'
                    ? 'Навыки — Древо синтеза'
                    : 'Дроны — Экспедиции'}
                </span>
              </button>
            )}

            {selectedDef.id === 'consumables_workshop' && (() => {
              const activeUlt = getBaseDefenseUltById(
                resolveSelectedBaseDefenseUlt(progress.base.selectedBaseDefenseUlt, selectedItem.level)
              );
              const unlockedCount = Math.min(10, Math.max(1, selectedItem.level));
              return (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.uiClick();
                    setUltLabModalOpen(true);
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-lg border border-purple-400/50 bg-purple-500/18 px-2.5 py-2 text-[11px] font-bold text-purple-100 hover:bg-purple-500/28 active:scale-[0.99]"
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    <Sparkles className="h-3.5 w-3.5 text-purple-300 shrink-0" />
                    <span className="truncate">Выбор Ульты ({unlockedCount}/10)</span>
                  </span>
                  <span
                    className="shrink-0 rounded-md bg-slate-950/70 px-2 py-0.5 text-[11px] font-mono-num"
                    style={{ color: activeUlt.color }}
                  >
                    {activeUlt.shortName}
                  </span>
                </button>
              );
            })()}

            {/* Weapon Forge: Collapsible Blueprints */}
            {selectedDef.id === 'weapon_forge' && (
              <div>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.uiClick();
                    setForgeBlueprintsOpen((v) => !v);
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-lg border border-orange-500/40 bg-orange-500/12 px-2.5 py-1.5 text-[11px] font-semibold text-orange-200 hover:bg-orange-500/20"
                >
                  <span className="flex items-center gap-1.5">
                    <Flame className="h-3.5 w-3.5 text-orange-400" />
                    <span>Чертежи оружия ({Math.min(10, selectedItem.level)}/10)</span>
                  </span>
                  {forgeBlueprintsOpen ? (
                    <ChevronUp className="h-3.5 w-3.5 text-orange-300" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5 text-orange-300" />
                  )}
                </button>

                {selectedItem.level >= 10 && (
                  <div className="mt-1 rounded-lg border border-amber-400/35 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-200">
                    Ур. 11–15: все чертежи открыты, усиливается крит-калибровка (+2%/ур.)
                  </div>
                )}

                {forgeBlueprintsOpen && (
                  <div className="mt-1 space-y-1 rounded-lg border border-orange-500/25 bg-slate-950/85 p-1.5">
                    {getForgeWeapons().map((w) => {
                      const reqLv = w.forgeUnlockLevel || 1;
                      const isUnlocked =
                        selectedItem.level >= reqLv || progress.unlockedWeapons.includes(w.id);
                      const isNextGoal = !isUnlocked && reqLv === selectedItem.level + 1;
                      const pStats = getWeaponPowerStats(w);
                      return (
                        <div
                          key={w.id}
                          className={`flex items-center gap-2 rounded-md border px-2 py-1 ${
                            isNextGoal
                              ? 'border-orange-400/75 bg-orange-500/14'
                              : isUnlocked
                                ? 'border-emerald-500/30 bg-emerald-950/20'
                                : 'border-slate-800/80 bg-slate-900/50 opacity-70'
                          }`}
                        >
                          <span
                            className={`w-8 shrink-0 rounded px-1 py-0.5 text-center font-mono-num text-[11px] font-bold ${
                              isUnlocked
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : isNextGoal
                                  ? 'bg-orange-400 text-slate-950'
                                  : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            Ур.{reqLv}
                          </span>
                          <div className="h-[20px] w-[46px] shrink-0 overflow-hidden rounded border border-slate-800 bg-[#060B16] px-0.5">
                            <WeaponArtwork
                              weaponId={w.id}
                              accentColor={w.projectileColor}
                              showBackdrop={false}
                              className="h-full w-full"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-[11px] font-semibold text-slate-100">
                              {w.name}
                            </div>
                            <div className="font-mono-num text-[11px] text-teal-300">
                              Мощь {pStats.powerPct}%
                            </div>
                          </div>
                          {isUnlocked ? (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                          ) : (
                            <Lock className="h-3.5 w-3.5 shrink-0 text-slate-600" />
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Compact HQ Unlock Preview */}
            {hqPreview &&
              (hqPreview.unlockedExpansion ||
                hqPreview.newlyUnlocked.length > 0 ||
                hqPreview.limitIncreases.length > 0) && (
                <div className="rounded-lg border border-teal-500/30 bg-slate-950/80 px-2.5 py-1.5 text-[11px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-teal-300">На Ур. {hqPreview.nextHqLevel}:</span>
                    {hqPreview.unlockedExpansion && (
                      <span className="font-mono-num font-semibold text-emerald-300">
                        Сектор {hqPreview.unlockedExpansion.label}
                      </span>
                    )}
                  </div>
                  {hqPreview.newlyUnlocked.length > 0 && (
                    <div className="mt-0.5 flex flex-wrap gap-1 text-emerald-200">
                      {hqPreview.newlyUnlocked.map((uDef) => (
                        <span key={uDef.id} className="rounded bg-emerald-500/15 px-1.5 py-px font-medium">
                          + {uDef.name}
                        </span>
                      ))}
                    </div>
                  )}
                  {hqPreview.limitIncreases.length > 0 && (
                    <div className="mt-0.5 flex flex-wrap gap-x-2 gap-y-0.5 text-slate-300">
                      {hqPreview.limitIncreases.map((inc) => (
                        <span key={inc.def.id}>
                          {inc.def.shortName}{' '}
                          <span className="font-mono-num font-bold text-emerald-400">+{inc.delta}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

            {/* Command Center shortcut to Base Mastery Bonuses Summary */}
            {selectedDef.id === 'command_center' && onOpenMasterySummary && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.uiClick();
                  onOpenMasterySummary();
                }}
                className="flex w-full items-center justify-between gap-2 rounded-lg border border-amber-400/35 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-amber-100 hover:border-amber-300/60"
              >
                <span className="flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                  <span>Бонусы базы и кампании</span>
                </span>
                <span className="font-mono-num text-[11px] font-bold text-amber-300">
                  {masterySummaryCount}/{BUILDING_MASTERY_CATALOG.length * 2}
                </span>
              </button>
            )}

            {/* Collapsible Mastery Modules Accordion (Lv. 10 & Lv. 15) */}
            {(() => {
              const masteryDef = getBuildingMasteryDef(selectedDef.id);
              if (!masteryDef) return null;
              // Строго завершённый уровень выбранного здания (НЕ уровень Штаба, НЕ цель стройки, НЕ другое здание этого типа)
              const selectedBuildingLevel = selectedItem.level;
              const mState = getBuildingMasteryState(progress.buildingMasteryBuffs, selectedDef.id);
              const cores = progress.swarmCores || 0;
              const unlockedCount = (mState.lv10 ? 1 : 0) + (mState.lv15 ? 1 : 0);

              const tiers: Array<{
                key: MasteryTier;
                reqLv: 10 | 15;
                unlocked: boolean;
                def: typeof masteryDef.lv10;
              }> = [
                { key: 'lv10', reqLv: 10, unlocked: mState.lv10, def: masteryDef.lv10 },
                { key: 'lv15', reqLv: 15, unlocked: mState.lv15, def: masteryDef.lv15 },
              ];

              const hasBuyableNow = tiers.some(
                (t) => !t.unlocked && selectedBuildingLevel >= t.reqLv && cores >= t.def.cost
              );

              return (
                <div className="rounded-lg border border-violet-400/30 bg-slate-950/75">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.uiClick();
                      setMasteryAccordionOpen((v) => !v);
                    }}
                    className="flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left"
                  >
                    <span className="flex min-w-0 items-center gap-1.5 text-micro font-bold text-violet-200">
                      <Sparkles className="h-3.5 w-3.5 shrink-0 text-violet-300" />
                      <span className="truncate">Модули Мастерства: {unlockedCount}/2</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      {hasBuyableNow && (
                        <span className="rounded bg-amber-400 px-1.5 py-px text-[11px] font-extrabold text-slate-950 whitespace-nowrap">
                          Доступно!
                        </span>
                      )}
                      {masteryAccordionOpen ? (
                        <ChevronUp className="h-3.5 w-3.5 text-violet-300" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5 text-violet-300" />
                      )}
                    </span>
                  </button>

                  {masteryAccordionOpen && (
                    <div className="space-y-1.5 border-t border-violet-400/20 px-2 py-1.5">
                      {tiers.map((t) => {
                        const levelMet = selectedBuildingLevel >= t.reqLv;
                        const canAfford = cores >= t.def.cost;
                        const isOmega = t.key === 'lv15';

                        return (
                          <div
                            key={t.key}
                            className={`rounded-md border px-2 py-1.5 ${
                              t.unlocked
                                ? isOmega
                                  ? 'border-amber-400/50 bg-amber-500/10'
                                  : 'border-violet-400/45 bg-violet-500/10'
                                : levelMet
                                  ? 'border-white/15 bg-slate-900/90'
                                  : 'border-slate-800/80 bg-slate-900/45 opacity-80'
                            }`}
                          >
                            {/* Line 1: Level + Title + Inline Status / Buy CTA */}
                            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                              <div className="min-w-0 truncate text-[11px]">
                                <span
                                  className={`font-mono-num font-bold ${
                                    isOmega ? 'text-amber-300' : 'text-violet-300'
                                  }`}
                                >
                                  Ур.{t.reqLv}
                                </span>
                                <span className="mx-1 text-slate-600">·</span>
                                <span className="font-bold text-slate-100">{t.def.title}</span>
                              </div>

                              {t.unlocked ? (
                                levelMet ? (
                                  <span
                                    className={`inline-flex shrink-0 items-center gap-0.5 text-[11px] font-bold whitespace-nowrap ${
                                      isOmega ? 'text-amber-300' : 'text-cyan-300'
                                    }`}
                                  >
                                    <CheckCircle2 className="h-3 w-3" />
                                    <span>Активно</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-semibold text-slate-400 whitespace-nowrap">
                                    <CheckCircle2 className="h-2.5 w-2.5 text-slate-400" />
                                    <span>Активно (общий бонус типа)</span>
                                  </span>
                                )
                              ) : !levelMet ? (
                                <span className="inline-flex shrink-0 items-center gap-1 rounded border border-slate-700/70 bg-slate-950/75 px-1.5 py-0.5 font-mono-num text-[11px] font-semibold text-slate-400 whitespace-nowrap">
                                  <Lock className="h-2.5 w-2.5 shrink-0" />
                                  <span>Откроется на Ур. {t.reqLv} здания</span>
                                </span>
                              ) : onUnlockBuildingMastery ? (
                                <button
                                  type="button"
                                  disabled={!canAfford}
                                  onClick={() =>
                                    onUnlockBuildingMastery(selectedDef.id, t.key, selectedItem.uid)
                                  }
                                  className={`inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-md px-2.5 py-1 font-mono-num text-[11px] font-extrabold whitespace-nowrap transition-all ${
                                    canAfford
                                      ? isOmega
                                        ? 'bg-amber-400 text-slate-950 active:scale-95'
                                        : 'bg-violet-400 text-slate-950 active:scale-95'
                                      : 'border border-rose-500/35 bg-slate-950 text-rose-400 cursor-not-allowed'
                                  }`}
                                >
                                  <ResourceIcon type="swarmCores" size={12} />
                                  <span>{t.def.cost} Ядер</span>
                                </button>
                              ) : null}
                            </div>

                            {/* Line 2: Compact Base + Campaign effect */}
                            <div className="mt-1 text-[11px] leading-snug text-slate-300">
                              <span className="text-cyan-300">База:</span> {t.def.baseSummary}
                              <span className="mx-1 text-slate-600">·</span>
                              <span className="text-amber-300">Бой:</span> {t.def.campaignSummary}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })()}
          </div>

          {/* Pinned Bottom Action Footer */}
          <div className="shrink-0 border-t border-white/10 bg-slate-950/85 px-3 py-2">
            {underConstruction ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="flex items-center gap-1 font-bold text-amber-300">
                    <Clock className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {selectedItem.level <= 0
                        ? 'Строительство (Ур. 1)'
                        : `Улучшение до Ур. ${constructionTargetLv}`}
                    </span>
                  </span>
                  <span className="font-mono-num font-extrabold text-slate-100">
                    {formatDuration(constructionRemSec)}
                  </span>
                </div>

                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800/95">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      isFreeSpeedup
                        ? 'bg-gradient-to-r from-emerald-500 to-emerald-300'
                        : 'bg-gradient-to-r from-cyan-400 via-sky-400 to-amber-400'
                    }`}
                    style={{ width: `${constructionProgressPct}%` }}
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={!canAffordSpeedup}
                    onClick={() => onSpeedupStructure(selectedItem.uid)}
                    className={`flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-extrabold transition-all ${
                      isFreeSpeedup
                        ? 'bg-emerald-400 text-slate-950 active:scale-95'
                        : canAffordSpeedup
                          ? 'bg-cyan-400 text-slate-950 active:scale-95'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <FastForward className="h-3.5 w-3.5 shrink-0" />
                    {isFreeSpeedup ? (
                      <span>Бесплатно!</span>
                    ) : (
                      <>
                        <span>Ускорить</span>
                        <span className="inline-flex items-center gap-0.5 font-mono-num text-[11px] tabular-nums">
                          <ResourceIcon type="diamonds" size={11} />
                          <span>{speedupCost}</span>
                        </span>
                      </>
                    )}
                  </button>

                  {onPlasmaBoostStructure &&
                    !isFreeSpeedup &&
                    (() => {
                      const usedBoosts = selectedItem.plasmaBoostsUsed || 0;
                      const remBoosts = Math.max(0, PLASMA_DRONE_BOOST_MAX_USES - usedBoosts);
                      const boostLimitReached = remBoosts <= 0;
                      const canAffordBoost =
                        !boostLimitReached && (progress.plasma || 0) >= PLASMA_DRONE_BOOST_COST;
                      return (
                        <button
                          type="button"
                          disabled={!canAffordBoost}
                          title="Разгон дронов (-15 мин)"
                          onClick={() => {
                            soundEngine.skillCoreOvercharge();
                            onPlasmaBoostStructure(selectedItem.uid);
                          }}
                          className={`flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl border px-2.5 font-mono-num text-[11px] font-bold whitespace-nowrap transition-all ${
                            canAffordBoost
                              ? 'border-fuchsia-400/50 bg-fuchsia-950/40 text-fuchsia-200 active:scale-95'
                              : 'border-slate-800 bg-slate-900/70 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          <ResourceIcon type="plasma" size={13} />
                          <span>
                            {PLASMA_DRONE_BOOST_COST} · −15м ({remBoosts}/{PLASMA_DRONE_BOOST_MAX_USES})
                          </span>
                        </button>
                      );
                    })()}

                  <button
                    type="button"
                    onClick={() => {
                      const isNew = selectedItem.level <= 0;
                      onCancelStructure(selectedItem.uid);
                      if (isNew) setSelectedUid(null);
                    }}
                    title={cancelRefund ? 'Отменить (возврат 80%)' : 'Отменить'}
                    className="flex min-h-[44px] shrink-0 flex-col items-center justify-center rounded-xl border border-rose-500/40 bg-rose-950/35 px-2.5 text-rose-200 transition-all hover:bg-rose-950/55 active:scale-95"
                  >
                    <span className="text-[11px] font-bold leading-tight">Отмена</span>
                    {cancelRefund && (
                      <span className="font-mono-num text-[11px] text-rose-300/90 leading-tight">
                        80%
                      </span>
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-1.5">
                {/* Compact 1-row Upgrade Cost Chips */}
                {!isMax && (
                  <div className="flex flex-wrap items-center gap-1 font-mono-num text-[11px] font-semibold">
                    {isDiamondMine && diamondUpgradeCost !== null ? (() => {
                      const nextDef = getDiamondMineLevelDef(Math.max(1, selectedItem.level) + 1);
                      return (
                        <span
                          className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 ${
                            (progress.diamonds || 0) >= diamondUpgradeCost
                              ? 'border-sky-400/35 bg-sky-500/12 text-sky-200'
                              : 'border-rose-500/45 bg-rose-950/45 text-rose-400'
                          }`}
                        >
                          <ResourceIcon type="diamonds" size={11} />
                          <span>
                            {diamondUpgradeCost} (→ {nextDef.dailyRate}/день)
                          </span>
                        </span>
                      );
                    })() : (
                      <>
                        {upCost.alloy > 0 && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 leading-tight whitespace-nowrap ${
                              progress.alloy >= upCost.alloy
                                ? 'border-amber-500/25 bg-amber-500/10 text-amber-300'
                                : 'border-rose-500/45 bg-rose-950/45 text-rose-400'
                            }`}
                          >
                            <ResourceIcon type="alloy" size={11} />
                            <span>
                              {progress.alloy >= upCost.alloy
                                ? upCost.alloy.toLocaleString('ru-RU')
                                : `${progress.alloy.toLocaleString('ru-RU')}/${upCost.alloy.toLocaleString('ru-RU')}`}
                            </span>
                          </span>
                        )}
                        {upCost.crystals > 0 && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 leading-tight whitespace-nowrap ${
                              progress.crystals >= upCost.crystals
                                ? 'border-cyan-500/25 bg-cyan-500/10 text-cyan-300'
                                : 'border-rose-500/45 bg-rose-950/45 text-rose-400'
                            }`}
                          >
                            <ResourceIcon type="crystals" size={11} />
                            <span>
                              {progress.crystals >= upCost.crystals
                                ? upCost.crystals.toLocaleString('ru-RU')
                                : `${progress.crystals.toLocaleString('ru-RU')}/${upCost.crystals.toLocaleString('ru-RU')}`}
                            </span>
                          </span>
                        )}
                        {upCost.plasma > 0 && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 leading-tight whitespace-nowrap ${
                              (progress.plasma || 0) >= upCost.plasma
                                ? 'border-purple-500/25 bg-purple-500/10 text-purple-300'
                                : 'border-rose-500/45 bg-rose-950/45 text-rose-400'
                            }`}
                          >
                            <ResourceIcon type="plasma" size={11} />
                            <span>
                              {(progress.plasma || 0) >= upCost.plasma
                                ? upCost.plasma.toLocaleString('ru-RU')
                                : `${(progress.plasma || 0).toLocaleString('ru-RU')}/${upCost.plasma.toLocaleString('ru-RU')}`}
                            </span>
                          </span>
                        )}
                        {upCost.nanites > 0 && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 leading-tight whitespace-nowrap ${
                              (progress.nanites || 0) >= upCost.nanites
                                ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300'
                                : 'border-rose-500/45 bg-rose-950/45 text-rose-400'
                            }`}
                          >
                            <ResourceIcon type="nanites" size={11} />
                            <span>
                              {(progress.nanites || 0) >= upCost.nanites
                                ? upCost.nanites.toLocaleString('ru-RU')
                                : `${(progress.nanites || 0).toLocaleString('ru-RU')}/${upCost.nanites.toLocaleString('ru-RU')}`}
                            </span>
                          </span>
                        )}
                        {upCost.techData > 0 && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 leading-tight whitespace-nowrap ${
                              progress.techData >= upCost.techData
                                ? 'border-violet-500/25 bg-violet-500/10 text-violet-300'
                                : 'border-rose-500/45 bg-rose-950/45 text-rose-400'
                            }`}
                          >
                            <ResourceIcon type="techData" size={11} />
                            <span>
                              {progress.techData >= upCost.techData
                                ? upCost.techData.toLocaleString('ru-RU')
                                : `${progress.techData.toLocaleString('ru-RU')}/${upCost.techData.toLocaleString('ru-RU')}`}
                            </span>
                          </span>
                        )}
                        {upCost.swarmCores > 0 && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 leading-tight whitespace-nowrap ${
                              (progress.swarmCores || 0) >= upCost.swarmCores
                                ? 'border-rose-400/35 bg-rose-500/12 text-rose-200'
                                : 'border-rose-500/50 bg-rose-950/50 text-rose-400'
                            }`}
                          >
                            <ResourceIcon type="swarmCores" size={11} />
                            <span>
                              {(progress.swarmCores || 0) >= upCost.swarmCores
                                ? upCost.swarmCores.toLocaleString('ru-RU')
                                : `${(progress.swarmCores || 0).toLocaleString('ru-RU')}/${upCost.swarmCores.toLocaleString('ru-RU')}`}
                            </span>
                          </span>
                        )}
                      </>
                    )}
                    {(needsCc || needsEnergy || needsBuilder) && (
                      <span className="ml-auto text-[11px] font-semibold text-rose-400 whitespace-nowrap">
                        {needsCc
                          ? `Нужен Штаб Ур.${selectedItem.level + 1}`
                          : needsEnergy
                            ? `Нужно +${selectedDef.energyPerLevel} МВт`
                            : `0/${maxBuilders} строит.`}
                      </span>
                    )}
                  </div>
                )}

                {/* Primary Full-Width Upgrade + Secondary Action Row (zero truncation on 360px) */}
                <div className="space-y-1.5">
                  {!isMax &&
                    (selectedItem.level === 4 ||
                      selectedItem.level === 9 ||
                      selectedItem.level === 14) && (
                      <div className="flex items-center justify-center gap-1.5 rounded-lg border border-amber-400/35 bg-amber-400/10 px-2.5 py-1 text-[11px] font-semibold text-amber-200">
                        <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                        <span>Следующий уровень обновит внешний вид здания</span>
                      </div>
                    )}
                  <button
                    type="button"
                    disabled={!canUpgrade}
                    onClick={() => {
                      soundEngine.upgradePick();
                      onUpgradeStructure(selectedItem.uid);
                    }}
                    className={`flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold whitespace-nowrap transition-all ${
                      isMax
                        ? 'bg-slate-800/70 text-slate-500 cursor-default'
                        : canUpgrade
                          ? 'bg-emerald-400 text-slate-950 shadow-md shadow-emerald-950/50 active:scale-[0.98]'
                          : 'bg-slate-800 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    <ArrowUpCircle className="h-4 w-4 shrink-0" />
                    <span>
                      {isMax
                        ? 'Максимальный уровень'
                        : needsBuilder
                          ? 'Нет свободных строителей'
                          : upgradeTimeSec > 0
                            ? `Улучшить (${formatDuration(upgradeTimeSec)})`
                            : 'Улучшить'}
                    </span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.uiClick();
                        setMode('move');
                      }}
                      className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-slate-900 px-2.5 text-[11px] font-semibold text-slate-200 whitespace-nowrap hover:border-sky-400/50 active:scale-95"
                    >
                      <Move className="h-3.5 w-3.5 text-sky-300" />
                      <span>Переместить</span>
                    </button>

                    {selectedDef.specializations.length > 0 &&
                      selectedItem.level >= 5 && (
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.uiClick();
                          setSpecModalUid(selectedItem.uid);
                        }}
                        className={`flex min-h-[42px] flex-1 items-center justify-center gap-1 rounded-xl border px-2.5 text-[11px] font-semibold whitespace-nowrap active:scale-95 ${
                          selectedItem.specId
                            ? 'border-emerald-500/45 bg-emerald-950/30 text-emerald-200'
                            : 'border-rose-500/60 bg-rose-500/15 text-rose-200'
                        }`}
                      >
                        <Flame className="h-3.5 w-3.5" />
                        <span>{selectedItem.specId ? `Ветка ${selectedItem.specId.toUpperCase()}` : 'Спец. Ур.5'}</span>
                      </button>
                    )}

                    {canDemolish && (
                      <button
                        type="button"
                        aria-label="Снести здание"
                        title="Снести здание"
                        onClick={() => {
                          soundEngine.uiClick();
                          onRemoveStructure(selectedItem.uid);
                          setSelectedUid(null);
                        }}
                        className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl border border-rose-500/35 bg-rose-950/35 text-rose-400 transition-colors hover:border-rose-400/60 hover:text-rose-300 active:scale-95"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Mass instant upgrade for walls of same level */}
                {selectedDef.isWall && !isMax && onUpgradeAllWallsOfLevel && (() => {
                  const sameLevelWalls = gridItems.filter(
                    (i) => i.defId === selectedItem.defId && i.level === selectedItem.level
                  );
                  if (sameLevelWalls.length <= 1) return null;
                  const totalAlloy = adminFreeBuild ? 0 : upCost.alloy * sameLevelWalls.length;
                  const totalCrystals = adminFreeBuild ? 0 : upCost.crystals * sameLevelWalls.length;
                  const totalPlasma = adminFreeBuild ? 0 : upCost.plasma * sameLevelWalls.length;
                  const totalEnergyNeed =
                    selectedDef.energyPerLevel > 0
                      ? selectedDef.energyPerLevel * sameLevelWalls.length
                      : 0;
                  const wallNeedsEnergy = !adminFreeBuild && totalEnergyNeed > energyStats.free;
                  const hasResources =
                    adminFreeBuild ||
                    (progress.alloy >= totalAlloy &&
                      progress.crystals >= totalCrystals &&
                      (progress.plasma || 0) >= totalPlasma);
                  const canAffordAll = !needsCc && !wallNeedsEnergy && hasResources;
                  return (
                    <button
                      type="button"
                      disabled={!canAffordAll}
                      onClick={() => {
                        soundEngine.victory();
                        onUpgradeAllWallsOfLevel(selectedItem.level);
                      }}
                      className={`flex min-h-[42px] w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition-all ${
                        canAffordAll
                          ? 'border-cyan-400/50 bg-cyan-950/35 text-cyan-200 hover:border-cyan-300 active:scale-[0.99]'
                          : 'border-slate-800 bg-slate-900/70 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      <span className="truncate">
                        Все стены Ур.{selectedItem.level} ({sameLevelWalls.length} шт.)
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1.5 font-mono-num text-[11px] tabular-nums">
                        {needsCc ? (
                          <span className="text-rose-400">Штаб Ур.{selectedItem.level + 1}</span>
                        ) : wallNeedsEnergy ? (
                          <span className="text-rose-400">Мало МВт</span>
                        ) : adminFreeBuild ? (
                          <span className="text-emerald-300">Бесплатно</span>
                        ) : (
                          <>
                            {totalAlloy > 0 && (
                              <span className={`inline-flex items-center gap-0.5 ${progress.alloy >= totalAlloy ? 'text-amber-300' : 'text-rose-400'}`}>
                                <ResourceIcon type="alloy" size={10} />
                                {totalAlloy}
                              </span>
                            )}
                            {totalPlasma > 0 && (
                              <span className={`inline-flex items-center gap-0.5 ${(progress.plasma || 0) >= totalPlasma ? 'text-purple-300' : 'text-rose-400'}`}>
                                <ResourceIcon type="plasma" size={10} />
                                {totalPlasma}
                              </span>
                            )}
                            {totalCrystals > 0 && (
                              <span className={`inline-flex items-center gap-0.5 ${progress.crystals >= totalCrystals ? 'text-cyan-300' : 'text-rose-400'}`}>
                                <ResourceIcon type="crystals" size={10} />
                                {totalCrystals}
                              </span>
                            )}
                          </>
                        )}
                      </span>
                    </button>
                  );
                })()}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  const specItem = specModalUid ? gridItems.find((i) => i.uid === specModalUid) : undefined;
  const specDef = specItem ? getGridStructureById(specItem.defId) : undefined;

  const canAffordExpand = nextStageDef
    ? adminFreeBuild ||
      (ccLevel >= nextStageDef.ccLevelReq &&
        progress.alloy >= nextStageDef.alloyCost &&
        (progress.plasma || 0) >= nextStageDef.plasmaCost)
    : false;

  const bottomSheetVisible =
    mode === 'inspect' &&
    Boolean(selectedItem && selectedDef) &&
    !buildModalOpen &&
    !resetModalOpen &&
    !expandModalOpen &&
    !specModalUid;

  return (
    <div className="relative flex flex-1 min-h-0 flex-col overflow-hidden bg-[#060A13]">
      {/* FULL-VIEWPORT INTERACTIVE 2.5D BASE CANVAS */}
      <div className="relative flex-1 min-h-0 w-full overflow-hidden select-none touch-none">
        <canvas
          ref={canvasRef}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

            const cam = cameraRef.current;
            cam.targetAnim.active = false;
            cam.vx = 0;
            cam.vy = 0;

            if (activePointersRef.current.size >= 2) {
              if (holdTimerRef.current !== null) {
                window.clearTimeout(holdTimerRef.current);
                holdTimerRef.current = null;
              }
              holdDragRef.current.active = false;
              holdDragRef.current.uid = null;
              setDraggingUid(null);
              dragStateRef.current.active = false;
              dragStateRef.current.isPanning = false;
              dragStateRef.current.draggingGhost = false;
              dragStateRef.current.hadPinch = true;
              wasDraggingRef.current = false;

              const pts = Array.from(activePointersRef.current.values());
              const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
              pinchRef.current = {
                active: true,
                prevDist: Math.max(10, dist),
                prevMidX: (pts[0].x + pts[1].x) * 0.5,
                prevMidY: (pts[0].y + pts[1].y) * 0.5,
              };
              return;
            }

            const pt = clientToWorld(e.clientX, e.clientY);
            const cell = getCellFromClient(e.clientX, e.clientY);
            hoverCellRef.current = cell;

            if (holdTimerRef.current !== null) {
              window.clearTimeout(holdTimerRef.current);
              holdTimerRef.current = null;
            }
            wasDraggingRef.current = false;

            const isWallPaint = mode === 'place' && placingDefId === 'energy_wall';
            let touchingGhost = false;
            if (mode === 'place' && ghostPlace && pt) {
              const gDef = getGridStructureById(ghostPlace.defId);
              const hitMargin = 10;
              const gx0 = ghostPlace.x * CELL_PX - hitMargin;
              const gy0 = ghostPlace.y * CELL_PX - hitMargin;
              const gx1 = (ghostPlace.x + gDef.size) * CELL_PX + hitMargin;
              const gy1 = (ghostPlace.y + gDef.size) * CELL_PX + hitMargin;
              touchingGhost = pt.wx >= gx0 && pt.wx <= gx1 && pt.wy >= gy0 && pt.wy <= gy1;
            }

            dragStateRef.current = {
              active: true,
              pointerId: e.pointerId,
              startClientX: e.clientX,
              startClientY: e.clientY,
              lastClientX: e.clientX,
              lastClientY: e.clientY,
              lastMoveTime: performance.now(),
              moved: false,
              isPanning: false,
              hadPinch: false,
              draggingGhost: touchingGhost,
              paintingWalls: isWallPaint,
              lastPaintedCell: isWallPaint && cell ? `${cell.cx},${cell.cy}` : null,
            };

            if (touchingGhost && pt) {
              moveGhostToWorld(pt.wx, pt.wy);
              return;
            }

            if (isWallPaint && cell) {
              handleCellAction(cell.cx, cell.cy, pt || undefined);
              return;
            }

            if (mode === 'inspect' && cell && pt) {
              const tappedBubble = collectBubbleHitsRef.current.some(
                (b) => Math.hypot(pt.wx - b.worldX, pt.wy - b.worldY) <= b.hitRadius
              );
              const hit = !tappedBubble ? getItemAtCell(gridItems, cell.cx, cell.cy) : undefined;
              if (hit) {
                const grabOffsetCellsX = Math.max(0, Math.min(hit.width - 1, cell.cx - hit.x));
                const grabOffsetCellsY = Math.max(0, Math.min(hit.height - 1, cell.cy - hit.y));
                holdTimerRef.current = window.setTimeout(() => {
                  holdTimerRef.current = null;
                  const ds = dragStateRef.current;
                  if (!ds.active || ds.moved || ds.isPanning || pinchRef.current.active) return;
                  soundEngine.uiClick();
                  wasDraggingRef.current = true;
                  holdDragRef.current = {
                    active: true,
                    uid: hit.uid,
                    width: hit.width,
                    height: hit.height,
                    origX: hit.x,
                    origY: hit.y,
                    targetX: hit.x,
                    targetY: hit.y,
                    grabOffsetCellsX,
                    grabOffsetCellsY,
                    valid: true,
                  };
                  setSelectedUid(null);
                  setDraggingUid(hit.uid);
                }, HOLD_DRAG_DELAY_MS);
              }
            }
          }}
          onPointerMove={(e) => {
            if (activePointersRef.current.has(e.pointerId)) {
              activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
            }

            // 1. Pinch-to-zoom двумя пальцами с сохранением точки касания + сдвиг двумя пальцами
            if (pinchRef.current.active && activePointersRef.current.size >= 2) {
              const pts = Array.from(activePointersRef.current.values());
              const curDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
              const curMidX = (pts[0].x + pts[1].x) * 0.5;
              const curMidY = (pts[0].y + pts[1].y) * 0.5;
              const rect = canvasRef.current?.getBoundingClientRect();
              if (curDist > 5 && rect && rect.width > 0 && rect.height > 0) {
                const scaleDelta = curDist / Math.max(5, pinchRef.current.prevDist);
                zoomAroundScreenPoint(
                  cameraRef.current.zoom * scaleDelta,
                  pinchRef.current.prevMidX - rect.left,
                  pinchRef.current.prevMidY - rect.top,
                  curMidX - rect.left,
                  curMidY - rect.top
                );
                pinchRef.current.prevDist = curDist;
                pinchRef.current.prevMidX = curMidX;
                pinchRef.current.prevMidY = curMidY;
              }
              return;
            }

            const ds = dragStateRef.current;
            const hd = holdDragRef.current;

            // Обновляем подсветку клетки в ref (без React setState на каждый пиксель!)
            if (!ds.isPanning) {
              hoverCellRef.current = getCellFromClient(e.clientX, e.clientY);
            }

            if (!ds.active || ds.pointerId !== e.pointerId) return;

            const prevX = ds.lastClientX;
            const prevY = ds.lastClientY;
            ds.lastClientX = e.clientX;
            ds.lastClientY = e.clientY;

            // 2. Перетаскивание «Призрака» (когда палец изначально лёг на сам призрак)
            if (mode === 'place' && ghostPlace && ds.draggingGhost) {
              const pt = clientToWorld(e.clientX, e.clientY);
              if (pt) {
                moveGhostToWorld(pt.wx, pt.wy);
                ds.moved = true;
              }
              return;
            }

            // 3. Рисование линии стен
            if (ds.paintingWalls && mode === 'place' && placingDefId === 'energy_wall') {
              const pt = clientToWorld(e.clientX, e.clientY);
              const cell = getCellFromClient(e.clientX, e.clientY);
              if (!cell) return;
              const key = `${cell.cx},${cell.cy}`;
              if (ds.lastPaintedCell !== key) {
                ds.lastPaintedCell = key;
                handleCellAction(cell.cx, cell.cy, pt || undefined);
              }
              return;
            }

            // 4. Перенос поднятого здания (Hold-to-Drag 350 мс) — камера не двигается обычным свайпом
            if (hd.active && hd.uid) {
              const pt = clientToWorld(e.clientX, e.clientY);
              if (pt) {
                const rawX = Math.floor(pt.wx / CELL_PX - hd.grabOffsetCellsX);
                const rawY = Math.floor(pt.wy / CELL_PX - hd.grabOffsetCellsY);
                const tx = Math.max(0, Math.min(GRID_SIZE - hd.width, rawX));
                const ty = Math.max(0, Math.min(GRID_SIZE - hd.height, rawY));
                hd.targetX = tx;
                hd.targetY = ty;
                hd.valid = isAreaFree(
                  gridItems,
                  tx,
                  ty,
                  hd.width,
                  hd.height,
                  hd.uid,
                  expansionStage
                );
                ds.moved = true;
                wasDraggingRef.current = true;
              }
              return;
            }

            // 5. Переключение в панорамирование камеры после порога DRAG_THRESHOLD_PX (8px)
            const totalDx = e.clientX - ds.startClientX;
            const totalDy = e.clientY - ds.startClientY;
            if (!ds.isPanning && Math.hypot(totalDx, totalDy) >= DRAG_THRESHOLD_PX) {
              ds.isPanning = true;
              ds.moved = true;
              if (holdTimerRef.current !== null) {
                window.clearTimeout(holdTimerRef.current);
                holdTimerRef.current = null;
              }
              hoverCellRef.current = null;
            }

            if (ds.isPanning) {
              const stepDx = e.clientX - prevX;
              const stepDy = e.clientY - prevY;
              const nowMs = performance.now();
              const dtMs = Math.max(4, nowMs - ds.lastMoveTime);
              ds.lastMoveTime = nowMs;

              const cam = cameraRef.current;
              const clamped = clampPan(cam.panX + stepDx, cam.panY + stepDy, cam.zoom);
              const appliedDx = clamped.panX - cam.panX;
              const appliedDy = clamped.panY - cam.panY;
              cam.panX = clamped.panX;
              cam.panY = clamped.panY;

              // Сглаженная скорость для инерции (в пикселях за кадр 60 FPS)
              const norm = 16.67 / dtMs;
              const instVx = Math.max(-42, Math.min(42, appliedDx * norm));
              const instVy = Math.max(-42, Math.min(42, appliedDy * norm));
              cam.vx = cam.vx * 0.5 + instVx * 0.5;
              cam.vy = cam.vy * 0.5 + instVy * 0.5;
            }
          }}
          onPointerUp={(e) => {
            activePointersRef.current.delete(e.pointerId);
            if (activePointersRef.current.size < 2) {
              pinchRef.current.active = false;
            }

            if (holdTimerRef.current !== null) {
              window.clearTimeout(holdTimerRef.current);
              holdTimerRef.current = null;
            }
            const ds = dragStateRef.current;
            if (!ds.active || ds.pointerId !== e.pointerId) return;

            const hd = holdDragRef.current;
            const didDrag = hd.active || wasDraggingRef.current;
            if (hd.active && hd.uid) {
              if (hd.valid && (hd.targetX !== hd.origX || hd.targetY !== hd.origY)) {
                if (onMoveStructure(hd.uid, hd.targetX, hd.targetY)) {
                  soundEngine.upgradePick();
                }
              } else {
                soundEngine.uiClick();
              }
              holdDragRef.current.active = false;
              holdDragRef.current.uid = null;
              setDraggingUid(null);
            } else if (ds.isPanning) {
              // Если палец остановился перед отпусканием (> 90 мс) — гасим инерцию
              if (performance.now() - ds.lastMoveTime > 90) {
                cameraRef.current.vx = 0;
                cameraRef.current.vy = 0;
              }
            } else if (!didDrag && !ds.moved && !ds.hadPinch && !ds.paintingWalls && !ds.draggingGhost) {
              // Короткий тап (< 8px): сбор ресурса, выбор здания или перемещение «Призрака» в клетку тапа
              const pt = clientToWorld(e.clientX, e.clientY);
              const cell = getCellFromClient(e.clientX, e.clientY);
              if (cell) handleCellAction(cell.cx, cell.cy, pt || undefined);
            }

            wasDraggingRef.current = false;
            ds.active = false;
            ds.isPanning = false;
            ds.draggingGhost = false;
            ds.hadPinch = false;
            ds.paintingWalls = false;
            ds.lastPaintedCell = null;
          }}
          onPointerCancel={(e) => {
            activePointersRef.current.delete(e.pointerId);
            if (activePointersRef.current.size < 2) {
              pinchRef.current.active = false;
            }
            if (holdTimerRef.current !== null) {
              window.clearTimeout(holdTimerRef.current);
              holdTimerRef.current = null;
            }
            holdDragRef.current.active = false;
            holdDragRef.current.uid = null;
            wasDraggingRef.current = false;
            setDraggingUid(null);
            dragStateRef.current.active = false;
            dragStateRef.current.isPanning = false;
            dragStateRef.current.draggingGhost = false;
            dragStateRef.current.hadPinch = false;
            dragStateRef.current.paintingWalls = false;
            dragStateRef.current.lastPaintedCell = null;
            cameraRef.current.vx = 0;
            cameraRef.current.vy = 0;
          }}
          onPointerLeave={() => {
            hoverCellRef.current = null;
            setHoverCell(null);
          }}
          className="block h-full w-full cursor-grab active:cursor-grabbing select-none touch-none bg-[#131E34]"
        />

        {/* FLOATING TOP STRIP: Active Mode or Guided Onboarding */}
        <div className="pointer-events-none absolute inset-x-2.5 top-2 z-10 flex flex-col gap-1.5">
          {mode === 'place' && placingDefId && placingDefId !== 'energy_wall' && storyBuildTarget && (
            <div className="story-holo-pop pointer-events-none flex items-center justify-center gap-2 rounded-xl border border-amber-300/80 bg-[#0A1324]/95 px-3 py-2 text-center text-xs font-bold text-amber-200 shadow-xl">
              <span>Нажми на свободную клетку рядом со Штабом, чтобы поставить здание!</span>
            </div>
          )}
          {mode === 'place' && placingDefId === 'energy_wall' && (
            <div className="pointer-events-auto flex items-center justify-between gap-2 rounded-xl border border-cyan-400/50 bg-[#0F1930]/92 px-3 py-2 shadow-xl">
              <div className="min-w-0">
                <div className="text-xs font-bold text-cyan-300">
                  Линия стен ({countsByDef.energy_wall || 0}/
                  {getStructureMaxCount('energy_wall', ccLevel, expansionStage)})
                </div>
                <div className="text-[11px] text-[#C5D6EE]">
                  Тапайте или проведите по свободным клеткам
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.uiClick();
                  cancelPlacementMode();
                }}
                className="obs-btn-jade !min-h-[40px] shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap"
              >
                Готово
              </button>
            </div>
          )}

          {mode === 'place' && ghostPlace && (
            <div className="pointer-events-auto flex items-center justify-between gap-2 rounded-xl border border-[#38ECC8]/50 bg-[#0F1930]/92 px-3 py-2 shadow-xl">
              <div className="min-w-0">
                <div className="truncate text-xs font-bold text-[#38ECC8]">
                  {getGridStructureById(ghostPlace.defId).name}
                </div>
                <div className="text-[11px] text-[#C5D6EE]">
                  Тяните призрак или двигайте карту вокруг него
                </div>
              </div>
            </div>
          )}

          {mode === 'move' && selectedDef && (
            <div className="pointer-events-auto flex items-center justify-between gap-2 rounded-xl border border-sky-400/50 bg-[#0F1930]/92 px-3 py-2 shadow-xl">
              <div className="min-w-0">
                <div className="text-xs font-bold text-sky-300">
                  Перемещение: {selectedDef.name}
                </div>
                <div className="text-[11px] text-[#C5D6EE]">
                  Тапните по свободной клетке сектора {currentStageDef.label}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.uiClick();
                  setMode('inspect');
                  setHoverCell(null);
                }}
                className="obs-btn-secondary !min-h-[40px] shrink-0 rounded-xl px-2.5 py-1 text-[11px] font-semibold"
              >
                Отмена
              </button>
            </div>
          )}

          {draggingUid && (
            <div className="pointer-events-auto rounded-xl border border-[#38ECC8]/50 bg-[#0F1930]/92 px-3 py-1.5 text-center text-[11px] font-semibold text-[#9FFAE6]">
              Отпустите здание на зелёной зоне для установки
            </div>
          )}

          {mode === 'inspect' && !draggingUid && !bottomSheetVisible && activeOnboarding && !storyBuildTarget && (
            <div className="pointer-events-auto flex items-center justify-between gap-2 rounded-xl border border-[#38ECC8]/45 bg-[#0F1930]/92 px-2.5 py-2 shadow-lg">
              <div className="min-w-0 flex-1">
                <div className="text-micro font-bold leading-snug text-[#38ECC8]">
                  <span className="font-mono-num tabular-nums whitespace-nowrap">
                    Задача {activeOnboarding.task.step}/4 ({claimedOnboardingCount}/4)
                  </span>
                  <span className="mx-1 text-[#8399BF]">·</span>
                  <span className="text-[#F8FBFF]">{activeOnboarding.task.title}</span>
                </div>
                <p className="mt-0.5 line-clamp-2 text-micro leading-snug text-[#C5D6EE]">
                  {activeOnboarding.task.hint}
                </p>
              </div>
              {activeOnboarding.completed ? (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.victory();
                    onClaimOnboarding(activeOnboarding.task.id);
                  }}
                  className="obs-btn-jade !min-h-[40px] flex shrink-0 items-center gap-1 rounded-xl px-3 py-1.5 font-mono-num text-micro font-bold whitespace-nowrap"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>+{activeOnboarding.task.alloyReward}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.uiClick();
                    const sid = activeOnboarding.task.structureToPlace;
                    if (sid) {
                      const def = getGridStructureById(sid);
                      const built = countsByDef[sid] || 0;
                      const max = getStructureMaxCount(sid, ccLevel, expansionStage);
                      if (
                        built < max &&
                        progress.alloy >= def.baseAlloyCost &&
                        progress.crystals >= def.baseCrystalCost
                      ) {
                        startPlacementMode(sid);
                        return;
                      }
                      setBuildTab(getCatalogTabForCategory(def.category));
                    }
                    setBuildModalOpen(true);
                  }}
                  className="obs-btn-secondary !min-h-[40px] flex shrink-0 items-center justify-center rounded-xl px-3 py-1.5 text-micro font-semibold whitespace-nowrap"
                >
                  К цели
                </button>
              )}
            </div>
          )}
        </div>

        {/* FLOATING RIGHT-EDGE COMPACT VERTICAL CAMERA & UTILITY CAPSULE */}
        {!bottomSheetVisible && (
          <div className="absolute right-2 top-1/2 z-10 -translate-y-1/2">
            <div className="flex flex-col items-center gap-1.5 rounded-2xl border border-[#E2EEFF]/18 bg-[#0F1930]/92 p-1.5 shadow-[0_8px_24px_rgba(4,10,24,0.75)]">
              <button
                type="button"
                onClick={() => {
                  soundEngine.uiClick();
                  applyZoom(cameraRef.current.zoom + 0.25);
                }}
                aria-label="Приблизить камеру"
                title="Приблизить"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-200 transition-all hover:bg-white/10 active:scale-[0.95]"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              <span className="font-mono-num text-[10px] font-semibold tabular-nums text-slate-400">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => {
                  soundEngine.uiClick();
                  applyZoom(cameraRef.current.zoom - 0.25);
                }}
                aria-label="Отдалить камеру"
                title="Отдалить"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-200 transition-all hover:bg-white/10 active:scale-[0.95]"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={resetCamera}
                aria-label="Центрировать камеру"
                title="Центр"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-cyan-300 transition-all hover:bg-white/10 active:scale-[0.95]"
              >
                <Compass className="h-4 w-4" />
              </button>

              {nextStageDef && (
                <>
                  <div className="my-0.5 h-px w-6 bg-white/10" />
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.uiClick();
                      setExpandModalOpen(true);
                    }}
                    aria-label="Расширить сектор"
                    title={`Расширить до ${nextStageDef.label}`}
                    className={`relative flex h-10 w-10 items-center justify-center rounded-xl transition-all active:scale-[0.95] ${
                      canAffordExpand
                        ? 'bg-emerald-400/20 text-emerald-300 hover:bg-emerald-400/30'
                        : 'text-slate-300 hover:bg-white/10 hover:text-slate-100'
                    }`}
                  >
                    <Expand className="h-4 w-4" />
                    {canAffordExpand && (
                      <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-emerald-400 ring-2 ring-slate-900" />
                    )}
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {/* FLOATING GHOST CONFIRMATION BAR (✓ Построить / ✕ Отмена) */}
        {mode === 'place' &&
          ghostPlace &&
          (() => {
            const gDef = getGridStructureById(ghostPlace.defId);
            const gValid = isAreaFree(
              gridItems,
              ghostPlace.x,
              ghostPlace.y,
              gDef.size,
              gDef.size,
              undefined,
              expansionStage
            );
            const rect = canvasRef.current?.getBoundingClientRect();
            const displayW = rect && rect.width > 0 ? rect.width : 360;
            const displayH = rect && rect.height > 0 ? rect.height : 460;
            const cam = cameraRef.current;
            const baseScale = Math.min(displayW, displayH) / WORLD_PX;
            const activeScale = baseScale * cam.zoom;
            const sx =
              displayW / 2 +
              cam.panX +
              ((ghostPlace.x + gDef.size / 2) * CELL_PX - WORLD_PX / 2) * activeScale;
            const syTop =
              displayH / 2 + cam.panY + (ghostPlace.y * CELL_PX - WORLD_PX / 2) * activeScale;
            const syBot =
              displayH / 2 +
              cam.panY +
              ((ghostPlace.y + gDef.size) * CELL_PX - WORLD_PX / 2) * activeScale;
            const halfBar = Math.min(132, Math.floor((displayW - 16) / 2));
            const leftPx = Math.max(halfBar + 8, Math.min(displayW - halfBar - 8, sx));
            const placeBelow = syTop < 92;
            const topPx = placeBelow
              ? Math.min(displayH - 96, syBot + 10)
              : Math.max(66, syTop - 48);

            return (
              <div
                ref={ghostBarRef}
                style={{
                  left: `${leftPx}px`,
                  top: `${topPx}px`,
                  transform: 'translateX(-50%)',
                }}
                className="pointer-events-auto absolute z-20 flex max-w-[calc(100%-16px)] items-center gap-1.5 rounded-xl border border-[#D6E8FF]/20 bg-[#0F1930]/94 p-1 shadow-[0_10px_28px_rgba(4,10,24,0.92)]"
              >
                <button
                  type="button"
                  disabled={!gValid}
                  onClick={() => confirmGhostPlacement()}
                  className={`flex !min-h-[40px] items-center gap-1 rounded-lg px-3 py-1.5 text-label font-bold whitespace-nowrap ${
                    gValid ? 'obs-btn-jade' : 'obs-btn-disabled'
                  }`}
                >
                  <Check className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {(() => {
                      const sec = adminFreeBuild ? 0 : getBuildTimeSeconds(gDef.id, 1);
                      return sec > 0 ? `Построить · ${formatDuration(sec)}` : 'Построить';
                    })()}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.uiClick();
                    cancelPlacementMode();
                  }}
                  className="flex min-h-[40px] items-center gap-1 rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1.5 text-label font-semibold text-slate-200 whitespace-nowrap"
                >
                  <X className="h-3.5 w-3.5 shrink-0" />
                  <span>Отмена</span>
                </button>
              </div>
            );
          })()}

        {/* FLOATING BOTTOM ACTION DOCK («Собрать всё», «Строить», «Оборона Цитадели») */}
        {!bottomSheetVisible && mode === 'inspect' && !draggingUid && (
          <div className="pointer-events-none absolute inset-x-3 bottom-3 z-20 flex flex-col items-center gap-2">
            {totalPending > 0 && (
              <button
                type="button"
                data-tutorial-target="base-collect-all"
                onClick={() => {
                  soundEngine.upgradePick();
                  onCollectAllResources();
                }}
                className={`obs-btn-gold pointer-events-auto flex !min-h-[42px] items-center gap-1.5 rounded-full px-4 py-1.5 font-mono-num text-label font-bold ${
                  hasAnyFullCollector ? 'ring-2 ring-[#FCEAA8]/70' : ''
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Собрать всё (+{totalPending.toLocaleString('ru-RU')})</span>
                {hasAnyFullCollector && (
                  <span className="rounded bg-rose-600 px-1.5 py-0.5 text-micro font-extrabold tracking-wide text-amber-50">
                    МАКС.
                  </span>
                )}
              </button>
            )}

            <div className="obs-chrome-nav pointer-events-auto grid w-full grid-cols-2 gap-2 rounded-2xl p-1.5 shadow-[0_10px_30px_rgba(4,10,24,0.85)]">
              <button
                type="button"
                data-tutorial-target="base-build-btn"
                data-story-target="base-build-open"
                onClick={() => {
                  soundEngine.uiClick();
                  cancelPlacementMode();
                  setBuildModalOpen(true);
                }}
                className="obs-btn-jade relative flex !min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold whitespace-nowrap"
              >
                <Plus className="h-4 w-4 shrink-0" />
                <span>Строить</span>
                {totalUnlockBadges > 0 && (
                  <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#062825] px-1.5 font-mono-num text-[11px] font-extrabold tabular-nums text-[#38ECC8] ring-1 ring-[#38ECC8]/60">
                    +{totalUnlockBadges}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.uiClick();
                  onStartBaseSiege?.();
                }}
                className={`flex !min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold whitespace-nowrap transition-transform active:translate-y-[1px] ${
                  citadelDefenseUnlocked
                    ? 'obs-boss-card text-[#FFE4E8] hover:brightness-110'
                    : 'obs-btn-disabled'
                }`}
                title={!citadelDefenseUnlocked ? citadelDefenseLockBadge : 'Запустить Оборону базы'}
              >
                {citadelDefenseUnlocked ? (
                  <Shield className="h-4 w-4 shrink-0 text-rose-300" />
                ) : (
                  <Lock className="h-3.5 w-3.5 shrink-0" />
                )}
                <span>Оборона Цитадели</span>
              </button>
            </div>
          </div>
        )}

        {/* COMPACT SELECTED BUILDING BOTTOM SHEET */}
        {renderBottomSheet()}
      </div>

      {/* EXPAND SECTOR MODAL (from right-side utility dock) */}
      {expandModalOpen && nextStageDef && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-xs"
          onClick={() => setExpandModalOpen(false)}
        >
          <div
            className="w-full max-w-[350px] rounded-2xl border border-teal-500/40 bg-slate-900/95 p-4 shadow-2xl backdrop-blur-md"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Expand className="h-4 w-4 text-teal-300" />
                <h3 className="font-display text-sm font-bold text-slate-100">
                  Расширить до {nextStageDef.label}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setExpandModalOpen(false)}
                aria-label="Закрыть окно расширения"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-slate-950 text-slate-400 hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              Открывает дополнительную территорию вокруг аванпоста и увеличивает лимит защитных стен.
            </p>
            {(() => {
              const curSpan = currentStageDef.max - currentStageDef.min + 1;
              const nextSpan = nextStageDef.max - nextStageDef.min + 1;
              const addedCells = Math.max(0, nextSpan * nextSpan - curSpan * curSpan);
              const curWallsMax = getStructureMaxCount('energy_wall', ccLevel, expansionStage);
              const nextWallsMax = getStructureMaxCount('energy_wall', ccLevel, expansionStage + 1);
              const wallDelta = Math.max(0, nextWallsMax - curWallsMax);
              return (
                <div className="mt-2 flex flex-wrap items-center gap-2 font-mono-num text-[11px] font-semibold">
                  <span className="rounded-md border border-teal-500/35 bg-teal-500/12 px-2 py-0.5 text-teal-200">
                    +{addedCells} {pluralizeRu(addedCells, ['клетка', 'клетки', 'клеток'])}
                  </span>
                  {wallDelta > 0 && (
                    <span className="rounded-md border border-cyan-500/35 bg-cyan-500/12 px-2 py-0.5 text-cyan-200">
                      +{wallDelta} к лимиту стен
                    </span>
                  )}
                </div>
              );
            })()}
            <div className="mt-3 flex flex-wrap gap-3 rounded-xl border border-white/10 bg-slate-950/80 px-3 py-2 font-mono-num text-xs font-semibold">
              <span className={`whitespace-nowrap ${ccLevel >= nextStageDef.ccLevelReq ? 'text-teal-300' : 'text-rose-400'}`}>
                Штаб Ур. {nextStageDef.ccLevelReq}
              </span>
              <span className={`inline-flex items-center gap-1 whitespace-nowrap ${progress.alloy >= nextStageDef.alloyCost ? 'text-amber-300' : 'text-rose-400'}`} title={`Сплав: ${nextStageDef.alloyCost}`}>
                <ResourceIcon type="alloy" size={12} />
                {nextStageDef.alloyCost}
              </span>
              <span className={`inline-flex items-center gap-1 whitespace-nowrap ${(progress.plasma || 0) >= nextStageDef.plasmaCost ? 'text-purple-300' : 'text-rose-400'}`} title={`Плазма: ${nextStageDef.plasmaCost}`}>
                <ResourceIcon type="plasma" size={12} />
                {nextStageDef.plasmaCost}
              </span>
            </div>
            <div className="mt-3.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setExpandModalOpen(false)}
                className="min-h-[44px] rounded-xl border border-white/15 bg-slate-950 py-2 text-xs font-semibold text-slate-200"
              >
                Отмена
              </button>
              <button
                type="button"
                disabled={!canAffordExpand}
                onClick={() => {
                  handleExpandClick();
                  setExpandModalOpen(false);
                }}
                className={`min-h-[44px] rounded-xl py-2 text-xs font-bold ${
                  canAffordExpand
                    ? 'bg-emerald-400 text-slate-950 active:scale-95'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                Расширить
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2-COLUMN 4-TAB BUILD CATALOG MODAL («Строить») */}
      {buildModalOpen && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-[#060C1A]/80 backdrop-blur-xs"
          onClick={() => {
            markTabSeen(buildTab, ccLevel);
            setBuildModalOpen(false);
          }}
        >
          <div
            className="obs-chrome-nav flex max-h-[84dvh] w-full max-w-[430px] flex-col rounded-t-2xl border-t border-[#E2EEFF]/20 px-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] pt-2 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drag handle */}
            <div className="mb-2 flex justify-center">
              <div className="h-1 w-10 rounded-full bg-[#E2EEFF]/25" />
            </div>
            <div className="mb-2.5 flex items-center justify-between">
              <div>
                <h3 className="font-display text-sm font-bold text-[#F4F8FF]">
                  Строительство базы
                </h3>
                <p className="text-micro text-[#9BB0D4]">
                  Сектор {currentStageDef.label} · выберите объект для размещения
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  markTabSeen(buildTab, ccLevel);
                  setBuildModalOpen(false);
                }}
                aria-label="Закрыть каталог"
                className="obs-btn-secondary !min-h-[40px] flex h-10 w-10 shrink-0 items-center justify-center rounded-lg"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* 4 Clean Category Tabs with Green Unlock Badges */}
            <div className="obs-rail mb-3 grid grid-cols-2 gap-1 rounded-xl p-1">
              {BUILD_CATALOG_TABS.map((tab) => {
                const badge = badgeCountByTab[tab.id] || 0;
                const active = buildTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      soundEngine.uiClick();
                      markTabSeen(buildTab, ccLevel);
                      markTabSeen(tab.id, ccLevel);
                      setBuildTab(tab.id);
                    }}
                    className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-micro font-semibold whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-[#E6F0FC] text-[#0E1B36] font-bold shadow-sm'
                        : 'text-[#A8BCE0] hover:text-[#F4F8FF]'
                    }`}
                  >
                    <span className="truncate">{tab.label}</span>
                    {badge > 0 && (
                      <span className="inline-flex h-4 min-w-[16px] shrink-0 items-center justify-center rounded-full bg-[#2CE6C0] px-1 font-mono-num text-[11px] font-extrabold text-[#062825]">
                        +{badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* 2-Column 2.5D Card Grid */}
            <div className="flex-1 overflow-y-auto custom-scroll pr-0.5">
              <div className="grid grid-cols-2 gap-2.5 pb-2">
                {(() => {
                  const activeTabDef =
                    BUILD_CATALOG_TABS.find((t) => t.id === buildTab) || BUILD_CATALOG_TABS[0];
                  return GRID_STRUCTURES.filter(
                    (d) =>
                      activeTabDef.categories.includes(d.category) && d.id !== 'command_center'
                  ).map((def) => {
                    const isDiamondMineDef = def.id === 'diamond_mine';
                    const act1Cleared = progress.clearedSectors.includes(10);
                    const built = countsByDef[def.id] || 0;
                    const maxCount = getStructureMaxCount(def.id, ccLevel, expansionStage);
                    const unlockReq = getUnlockCcLevel(def.id);
                    const unlockHint = isDiamondMineDef
                      ? !act1Cleared
                        ? 'Пройдите Акт 1'
                        : null
                      : maxCount === 0
                        ? getStructureUnlockHint(def.id)
                        : null;
                    const isLocked = !adminFreeBuild && Boolean(unlockHint);
                    const atLimit = !adminFreeBuild && !isLocked && built >= maxCount;
                    const buildSec = adminFreeBuild ? 0 : getBuildTimeSeconds(def.id, 1);
                    const needsBuilder = !adminFreeBuild && buildSec > 0 && freeBuilders <= 0;
                    const needsEnergy =
                      !adminFreeBuild &&
                      def.energyPerLevel > 0 &&
                      energyStats.free < def.energyPerLevel;
                    const buildCost = getGridBuildCost(def);
                    const canAfford = adminFreeBuild
                      ? true
                      : isDiamondMineDef
                        ? (progress.diamonds || 0) >= 100
                        : progress.alloy >= buildCost.alloy &&
                          progress.crystals >= buildCost.crystals &&
                          (progress.plasma || 0) >= buildCost.plasma &&
                          (progress.nanites || 0) >= buildCost.nanites &&
                          progress.techData >= buildCost.techData &&
                          (progress.swarmCores || 0) >= buildCost.swarmCores;
                    const canPlace =
                      !isLocked && !atLimit && !needsEnergy && !needsBuilder && canAfford;
                    const isStoryHighlighted = Boolean(
                      storyBuildTarget && def.id === storyBuildTarget
                    );

                    return (
                      <div
                        key={def.id}
                        className={`relative flex flex-col justify-between rounded-xl border p-2.5 transition-colors ${
                          isStoryHighlighted
                            ? 'border-amber-300 bg-amber-950/35 ring-2 ring-amber-300 shadow-[0_0_20px_rgba(251,191,36,0.35)]'
                            : isLocked
                              ? 'border-slate-800/80 bg-slate-950/60 opacity-75'
                              : canPlace
                                ? 'border-white/12 bg-slate-950/85 hover:border-teal-400/45'
                                : 'border-slate-800 bg-slate-950/75'
                        }`}
                      >
                        {isStoryHighlighted && (
                          <div className="pointer-events-none absolute -top-2.5 left-1/2 z-10 -translate-x-1/2 animate-bounce rounded-full border border-amber-100 bg-amber-400 px-2 py-0.5 font-mono-num text-[11px] font-extrabold tracking-wider text-slate-950 uppercase shadow-lg whitespace-nowrap">
                            ПОСТРОЙ ▼
                          </div>
                        )}
                        {/* Top Meta Row: Size + Build Time + Built Counter */}
                        <div className="flex items-center justify-between gap-1 font-mono-num text-[11px]">
                          <span className="rounded bg-slate-800/90 px-1.5 py-0.5 text-slate-300">
                            {def.size}×{def.size}
                          </span>
                          <span
                            className={`inline-flex items-center gap-0.5 font-semibold ${
                              buildSec === 0 ? 'text-emerald-300' : 'text-cyan-300'
                            }`}
                          >
                            <Clock className="h-2.5 w-2.5 shrink-0" />
                            <span>{formatBuildTimeLabel(buildSec)}</span>
                          </span>
                          <span className={atLimit ? 'text-amber-300 font-bold' : 'text-slate-400'}>
                            {built}/{maxCount}
                          </span>
                        </div>

                        {/* Live 2.5D Preview */}
                        <div className="my-2 flex justify-center">
                          <div className="relative">
                            <StructureThumb defId={def.id} size={56} />
                            {isLocked && (
                              <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-slate-950/70">
                                <Lock className="h-5 w-5 text-slate-300" />
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Title + 2-line role (no ellipsis truncation on 360px) */}
                        <div className="min-w-0 text-center">
                          <div className="break-words text-xs font-bold leading-tight text-slate-100">
                            {def.name}
                          </div>
                          <div className="mt-0.5 line-clamp-2 break-words text-[11px] leading-snug text-slate-400">
                            {def.role}
                          </div>
                        </div>

                        {/* Cost Strip */}
                        <div className="mt-2 flex flex-wrap items-center justify-center gap-2 font-mono-num text-[11px] font-semibold tabular-nums">
                          {isDiamondMineDef ? (
                            <span
                              className={`inline-flex items-center gap-1 ${
                                (progress.diamonds || 0) >= 100 ? 'text-sky-300' : 'text-rose-400'
                              }`}
                            >
                              <ResourceIcon type="diamonds" size={11} />
                              <span>100 Алмазов</span>
                            </span>
                          ) : (
                            <span
                              className={`inline-flex items-center gap-0.5 ${
                                progress.alloy >= buildCost.alloy ? 'text-amber-300' : 'text-rose-400'
                              }`}
                            >
                              <ResourceIcon type="alloy" size={10} />
                              <span>{buildCost.alloy}</span>
                            </span>
                          )}
                          {buildCost.crystals > 0 && (
                            <span
                              className={`inline-flex items-center gap-0.5 ${
                                progress.crystals >= buildCost.crystals
                                  ? 'text-cyan-300'
                                  : 'text-rose-400'
                              }`}
                            >
                              <ResourceIcon type="crystals" size={10} />
                              <span>{buildCost.crystals}</span>
                            </span>
                          )}
                          {buildCost.plasma > 0 && (
                            <span
                              className={`inline-flex items-center gap-0.5 ${
                                (progress.plasma || 0) >= buildCost.plasma
                                  ? 'text-purple-300'
                                  : 'text-rose-400'
                              }`}
                            >
                              <ResourceIcon type="plasma" size={10} />
                              <span>{buildCost.plasma}</span>
                            </span>
                          )}
                          {buildCost.techData > 0 && (
                            <span
                              className={`inline-flex items-center gap-0.5 ${
                                progress.techData >= buildCost.techData
                                  ? 'text-violet-300'
                                  : 'text-rose-400'
                              }`}
                            >
                              <ResourceIcon type="techData" size={10} />
                              <span>{buildCost.techData}</span>
                            </span>
                          )}
                          {def.energyPerLevel !== 0 && (
                            <span className={needsEnergy ? 'text-rose-400' : 'text-emerald-300'}>
                              {def.energyPerLevel < 0
                                ? `+${Math.abs(def.energyPerLevel)}МВт`
                                : `${def.energyPerLevel}МВт`}
                            </span>
                          )}
                        </div>

                        {/* Action Button */}
                        <button
                          type="button"
                          disabled={!canPlace}
                          onClick={() => {
                            soundEngine.uiClick();
                            markTabSeen(buildTab, ccLevel);
                            startPlacementMode(def.id);
                          }}
                          className={`mt-2 flex min-h-[42px] w-full items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-micro font-bold whitespace-nowrap transition-transform ${
                            canPlace
                              ? 'bg-teal-400 text-slate-950 active:scale-95'
                              : 'bg-slate-800/90 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          {isLocked ? (
                            <>
                              <Lock className="h-3 w-3 shrink-0" />
                              <span>{isDiamondMineDef ? 'Пройдите Акт 1' : `Штаб Ур. ${unlockReq}`}</span>
                            </>
                          ) : atLimit ? (
                            <span>Лимит ({maxCount})</span>
                          ) : needsBuilder ? (
                            <span>Нужен строитель</span>
                          ) : needsEnergy ? (
                            <span>Нужна энергия</span>
                          ) : !canAfford ? (
                            <span>
                              {isDiamondMineDef
                                ? 'Мало Алмазов'
                                : progress.alloy < buildCost.alloy
                                  ? 'Мало Сплава'
                                  : progress.crystals < buildCost.crystals
                                    ? 'Мало Кристаллов'
                                    : (progress.plasma || 0) < buildCost.plasma
                                      ? 'Мало Плазмы'
                                      : progress.techData < buildCost.techData
                                        ? 'Мало Данных'
                                        : 'Мало ресурсов'}
                            </span>
                          ) : def.id === 'energy_wall' ? (
                            <span>Линия стен</span>
                          ) : (
                            <span>Построить</span>
                          )}
                        </button>
                      </div>
                    );
                  });
                })()}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Layout Reset Confirmation Modal */}
      {resetModalOpen && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-xs"
          onClick={() => setResetModalOpen(false)}
        >
          <div
            className="w-full max-w-[350px] rounded-2xl border border-rose-500/40 bg-slate-900/95 p-4 shadow-2xl backdrop-blur-md"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-slate-100">
                Сбросить планировку базы?
              </h3>
              <button
                type="button"
                onClick={() => setResetModalOpen(false)}
                aria-label="Закрыть окно сброса планировки"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-slate-950 text-slate-400 hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              Командный Центр (3×3) останется нетронутым на текущем уровне. Все турели, стены,
              ловушки и прочие здания будут разобраны, а стартовый Завод Сплавов сбросится до Ур. 1
              с полным возвратом стоимости улучшений:
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2.5 rounded-lg border border-white/10 bg-slate-950/80 px-3 py-2 font-mono-num text-xs tabular-nums">
              <span
                title={`Сплав: +${refundPreview.refundAlloy.toLocaleString('ru-RU')}`}
                className="inline-flex items-center gap-1 whitespace-nowrap text-amber-300"
              >
                <ResourceIcon type="alloy" size={12} />+{refundPreview.refundAlloy.toLocaleString('ru-RU')}
              </span>
              {refundPreview.refundCrystals > 0 && (
                <span
                  title={`Кристаллы: +${refundPreview.refundCrystals.toLocaleString('ru-RU')}`}
                  className="inline-flex items-center gap-1 whitespace-nowrap text-cyan-300"
                >
                  <ResourceIcon type="crystals" size={12} />+{refundPreview.refundCrystals.toLocaleString('ru-RU')}
                </span>
              )}
              {refundPreview.refundPlasma > 0 && (
                <span
                  title={`Плазма: +${refundPreview.refundPlasma.toLocaleString('ru-RU')}`}
                  className="inline-flex items-center gap-1 whitespace-nowrap text-purple-300"
                >
                  <ResourceIcon type="plasma" size={12} />+{refundPreview.refundPlasma.toLocaleString('ru-RU')}
                </span>
              )}
              {refundPreview.refundNanites > 0 && (
                <span
                  title={`Наниты: +${refundPreview.refundNanites.toLocaleString('ru-RU')}`}
                  className="inline-flex items-center gap-1 whitespace-nowrap text-emerald-300"
                >
                  <ResourceIcon type="nanites" size={12} />+{refundPreview.refundNanites.toLocaleString('ru-RU')}
                </span>
              )}
              {refundPreview.refundTechData > 0 && (
                <span
                  title={`Техноданные: +${refundPreview.refundTechData.toLocaleString('ru-RU')}`}
                  className="inline-flex items-center gap-1 whitespace-nowrap text-violet-300"
                >
                  <ResourceIcon type="techData" size={12} />+{refundPreview.refundTechData.toLocaleString('ru-RU')}
                </span>
              )}
              {refundPreview.refundCores > 0 && (
                <span
                  title={`Ядра Роя: +${refundPreview.refundCores.toLocaleString('ru-RU')}`}
                  className="inline-flex items-center gap-1 whitespace-nowrap text-rose-300"
                >
                  <ResourceIcon type="swarmCores" size={12} />+{refundPreview.refundCores.toLocaleString('ru-RU')}
                </span>
              )}
            </div>
            <div className="mt-3.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setResetModalOpen(false)}
                className="min-h-[44px] rounded-xl border border-white/15 bg-slate-950 py-2 text-xs font-semibold text-slate-200"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.uiClick();
                  onResetBaseLayout();
                  setSelectedUid(null);
                  setMode('inspect');
                  setPlacingDefId(null);
                  setResetModalOpen(false);
                }}
                className="min-h-[44px] rounded-xl bg-rose-500 py-2 text-xs font-bold text-white active:scale-95"
              >
                Сбросить
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Level 5 Specialization Modal */}
      {specItem && specDef && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-xs"
          onClick={() => setSpecModalUid(null)}
        >
          <div
            className="w-full max-w-[350px] rounded-2xl border border-rose-500/40 bg-slate-900/95 p-4 shadow-2xl backdrop-blur-md"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-rose-300">
                  Специализация 5+ уровня
                </div>
                <h3 className="font-display text-sm font-bold text-slate-100">{specDef.name}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSpecModalUid(null)}
                aria-label="Закрыть окно специализации"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-slate-950 text-slate-400 hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1.5 flex items-center gap-1 text-xs text-slate-400">
              <span>Доступно Ядер Роя:</span>
              <ResourceIcon type="swarmCores" size={12} />
              <span className="font-mono-num font-bold text-rose-300">
                {progress.swarmCores || 0}
              </span>
            </p>

            <div className="mt-3 space-y-2.5">
              {specDef.specializations.map((opt) => {
                const levelMet = specItem.level >= 5;
                const isSelectedSpec = specItem.specId === opt.id;
                const canAfford = levelMet && !isSelectedSpec && (progress.swarmCores || 0) >= opt.coreCost;
                return (
                  <div
                    key={opt.id}
                    className={`rounded-xl border p-3 ${
                      isSelectedSpec
                        ? 'border-emerald-400/60 bg-emerald-950/25'
                        : 'border-white/10 bg-slate-950/75'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono-num text-[11px] font-bold text-cyan-300">
                            Ветка {opt.id === 'a' ? 'А' : 'Б'}
                          </span>
                          <span className="text-sm font-semibold text-slate-100">{opt.name}</span>
                        </div>
                        <div className="mt-1 text-xs text-slate-300">{opt.effectSummary}</div>
                      </div>
                      {isSelectedSpec ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-emerald-400/50 bg-emerald-500/20 px-2.5 py-1.5 text-[11px] font-bold text-emerald-200 whitespace-nowrap">
                          <Check className="h-3.5 w-3.5" />
                          <span>Активна</span>
                        </span>
                      ) : !levelMet ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-700/70 bg-slate-950/75 px-2 py-1 font-mono-num text-[11px] font-semibold text-slate-400 whitespace-nowrap">
                          <Lock className="h-3 w-3 shrink-0" />
                          <span>Ур. 5 здания</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => {
                            soundEngine.victory();
                            onSpecializeStructure(specItem.uid, opt.id);
                            setSpecModalUid(null);
                          }}
                          className={`inline-flex min-h-[42px] shrink-0 items-center gap-1 rounded-lg px-3 py-1.5 font-mono-num text-xs font-bold whitespace-nowrap ${
                            canAfford
                              ? 'bg-rose-500 text-white active:scale-95'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          <ResourceIcon type="swarmCores" size={12} />
                          <span>
                            {opt.coreCost} {pluralizeRu(opt.coreCost, ['Ядро', 'Ядра', 'Ядер'])}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Ult Lab Modal (10 Hero-coupled Base Defense Ults) */}
      {ultLabModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/80 p-2.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] backdrop-blur-sm sm:items-center sm:p-3"
          onClick={() => setUltLabModalOpen(false)}
        >
          <div
            className="flex max-h-[86dvh] w-full max-w-[440px] flex-col overflow-hidden rounded-2xl border border-purple-400/45 bg-slate-900/95 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 bg-slate-950/80 px-4 py-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-purple-300" />
                <span className="font-display text-sm font-bold text-purple-100">
                  Лаборатория Ульт
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.uiClick();
                  setUltLabModalOpen(false);
                }}
                aria-label="Закрыть Лабораторию Ульт"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-slate-900 text-slate-400 hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3.5">
              <UltLabSelector
                labLevel={
                  gridItems.find((i) => i.defId === 'consumables_workshop')?.level ?? 0
                }
                selectedUltId={progress.base.selectedBaseDefenseUlt}
                onSelectUlt={(ultId) => {
                  soundEngine.uiClick();
                  onSelectBaseDefenseUlt?.(ultId);
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
