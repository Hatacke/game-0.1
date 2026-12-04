import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRightLeft,
  ArrowUpCircle,
  CheckCircle2,
  Compass,
  Crosshair,
  Expand,
  Flame,
  Gem,
  Lock,
  Move,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Wrench,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import {
  ALLOY_TO_PLASMA_COST,
  ALLOY_TO_PLASMA_YIELD,
  BUILD_CATALOG_TABS,
  BuildCatalogTabId,
  EXPANSION_STAGES,
  GRID_SIZE,
  GRID_STRUCTURES,
  ONBOARDING_TASKS,
  computeGridResourceYields,
  findFreeSpotAroundCenter,
  formatDurationShort,
  getCatalogTabForCategory,
  getGridEnergyStats,
  getGridStructureById,
  getGridUpgradeCost,
  getHqUpgradePreview,
  getItemAtCell,
  getMaxCountForHQ,
  getResourceStorageCaps,
  getStructureMaxCount,
  getStructureUnlockHint,
  getUnlockCcLevel,
  getUnlockedBounds,
  isAreaFree,
  isItemOverclocked,
  resetBaseGridWithRefund,
  resolveSelectedSupportHero,
} from '../data/baseGridConfig';
import { getForgeWeapons, getWeaponPowerStats } from '../data/campaign';
import {
  drawBaseOutpostTerrain,
  drawBaseStructureCanvas,
  drawCitadelHeroUnit,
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
import { DefenseHeroCanvasPreview } from './HeroPortraitSvg';
import { WeaponArtwork } from './WeaponArtwork';

interface BaseGridViewProps {
  progress: PlayerProgress;
  now: number;
  focusStructureDefId?: GridStructureId | null;
  onConsumeFocusStructure?: () => void;
  onPlaceStructure: (defId: GridStructureId, x: number, y: number) => boolean;
  onMoveStructure: (uid: string, x: number, y: number) => boolean;
  onUpgradeStructure: (uid: string) => void;
  onSpeedUpStructure?: (uid: string) => void;
  onRemoveStructure: (uid: string) => void;
  onOverclockStructure: (uid: string) => void;
  onSpecializeStructure: (uid: string, specId: 'a' | 'b') => void;
  onCycleTurretPriority: (uid: string) => void;
  onCollectResource: (kind: 'alloy' | 'plasma' | 'nanites' | 'diamonds') => void;
  onCollectAllResources: () => void;
  onConvertAlloyToPlasma: () => void;
  onExpandPerimeter: () => boolean;
  onResetBaseLayout: () => void;
  onClaimOnboarding: (taskId: string) => void;
  onOpenLabTab: () => void;
  onOpenWorkshopTab: () => void;
  onSelectSupportHero?: (kind: SupportHeroKind | null) => void;
}

const CELL_PX = 24;
const WORLD_PX = GRID_SIZE * CELL_PX; // 30 * 24 = 720
const HOLD_DRAG_DELAY_MS = 250;
const SEEN_TAB_CC_KEY = 'rubezh_base_seen_tab_cc_v1';

function getAutoZoomForStage(stage: number): number {
  const bounds = getUnlockedBounds(stage);
  const raw = WORLD_PX / ((bounds.size + 1.2) * CELL_PX);
  return Math.max(0.88, Math.min(1.75, Number(raw.toFixed(2))));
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

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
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
  }, [defId, size, level]);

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
  onSpeedUpStructure,
  onRemoveStructure,
  onOverclockStructure,
  onSpecializeStructure,
  onCycleTurretPriority,
  onCollectResource,
  onCollectAllResources,
  onConvertAlloyToPlasma,
  onExpandPerimeter,
  onResetBaseLayout,
  onClaimOnboarding,
  onOpenLabTab,
  onOpenWorkshopTab,
  onSelectSupportHero,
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

  // Camera zoom strictly locked to base center (no panning)
  const [zoom, setZoom] = useState<number>(() => getAutoZoomForStage(expansionStage));
  const zoomRef = useRef<number>(zoom);
  zoomRef.current = zoom;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scanWaveStartRef = useRef<number>(0);

  // Floating resource bubbles, orb particles & floating +N text on canvas
  const collectBubbleHitsRef = useRef<CollectBubbleHit[]>([]);
  const flyingOrbsRef = useRef<FlyingOrbParticle[]>([]);
  const collectTextsRef = useRef<FloatingCollectText[]>([]);

  // Multi-touch pinch-to-zoom tracking
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<{ active: boolean; startDist: number; startZoom: number }>({
    active: false,
    startDist: 0,
    startZoom: 1,
  });

  // Pointer gesture / 250ms long-press drag state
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
    moved: boolean;
    paintingWalls: boolean;
    lastPaintedCell: string | null;
  }>({
    active: false,
    pointerId: -1,
    startClientX: 0,
    startClientY: 0,
    moved: false,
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
  const energyStats = useMemo(() => getGridEnergyStats(gridItems), [gridItems]);
  const yields = useMemo(() => computeGridResourceYields(progress.base, now), [progress.base, now]);
  const diamondYield = useMemo(
    () => computePendingDiamondMineYield(progress.base, now),
    [progress.base, now]
  );
  const storageCaps = useMemo(() => getResourceStorageCaps(progress.base), [progress.base]);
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

  const applyZoom = (nextZoom: number) => {
    const clamped = Math.max(0.8, Math.min(2.8, Number(nextZoom.toFixed(2))));
    setZoom(clamped);
  };

  const resetCamera = () => {
    soundEngine.uiClick();
    setZoom(getAutoZoomForStage(expansionStage));
  };

  const clientToWorld = (clientX: number, clientY: number): { wx: number; wy: number } | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const viewX = ((clientX - rect.left) / rect.width) * WORLD_PX;
    const viewY = ((clientY - rect.top) / rect.height) * WORLD_PX;
    const wx = (viewX - WORLD_PX / 2) / zoom + WORLD_PX / 2;
    const wy = (viewY - WORLD_PX / 2) / zoom + WORLD_PX / 2;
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

  const triggerResourceCollectFx = (
    kind: CollectKind,
    amount: number,
    worldX: number,
    worldY: number,
    accent: string
  ) => {
    soundEngine.upgradePick();
    onCollectResource(kind);

    const viewX = (worldX - WORLD_PX / 2) * zoom + WORLD_PX / 2;
    const viewY = (worldY - WORLD_PX / 2) * zoom + WORLD_PX / 2;
    const targetHeaderX =
      kind === 'alloy'
        ? WORLD_PX * 0.1
        : kind === 'plasma'
          ? WORLD_PX * 0.42
          : WORLD_PX * 0.58;

    for (let i = 0; i < 6; i++) {
      const spreadX = (Math.random() - 0.5) * 42;
      const spreadY = (Math.random() - 0.5) * 26;
      flyingOrbsRef.current.push({
        x: viewX + spreadX * 0.35,
        y: viewY + spreadY * 0.35,
        ctrlX: viewX + spreadX * 1.4,
        ctrlY: viewY - 70 - Math.random() * 60,
        targetX: targetHeaderX,
        targetY: -18,
        color: accent,
        timer: -i * 0.035,
        duration: 0.56 + Math.random() * 0.16,
        size: 4.5 + Math.random() * 2.5,
      });
    }

    const resLabel =
      kind === 'alloy'
        ? 'Сплава'
        : kind === 'plasma'
          ? 'Плазмы'
          : kind === 'diamonds'
            ? '💎 Алмазов'
            : 'Нанитов';
    collectTextsRef.current.push({
      x: viewX,
      y: viewY - 12,
      text: `+${amount} ${resLabel}`,
      color: accent,
      timer: 0,
      duration: 1.05,
    });
  };

  const moveGhostToWorld = (wx: number, wy: number) => {
    setGhostPlace((prev) => {
      if (!prev) return prev;
      const def = getGridStructureById(prev.defId);
      const half = (def.size - 1) / 2;
      const rawX = Math.round(wx / CELL_PX - 0.5 - half);
      const rawY = Math.round(wy / CELL_PX - 0.5 - half);
      const nx = Math.max(
        unlockedBounds.min,
        Math.min(unlockedBounds.max - (def.size - 1), rawX)
      );
      const ny = Math.max(
        unlockedBounds.min,
        Math.min(unlockedBounds.max - (def.size - 1), rawY)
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
      soundEngine.upgradePick();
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
        soundEngine.upgradePick();
        const nextCount = (countsByDef.energy_wall || 0) + 1;
        if (nextCount >= getStructureMaxCount('energy_wall', ccLevel, expansionStage)) {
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
          bubbleHit.accent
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
          matchingBubble.accent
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
    yields,
    diamondYield,
    storageFillRatios,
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
    yields,
    diamondYield,
    storageFillRatios,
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

      const scaleX = targetW / WORLD_PX;
      const scaleY = targetH / WORLD_PX;
      ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);

      // Deep background
      ctx.fillStyle = '#060B15';
      ctx.fillRect(0, 0, WORLD_PX, WORLD_PX);

      ctx.save();
      ctx.translate(WORLD_PX / 2, WORLD_PX / 2);
      ctx.scale(d.zoom, d.zoom);
      ctx.translate(-WORLD_PX / 2, -WORLD_PX / 2);

      const bMinX = d.unlockedBounds.min * CELL_PX;
      const bMinY = d.unlockedBounds.min * CELL_PX;
      const bSpan = d.unlockedBounds.size * CELL_PX;
      const hd = holdDragRef.current;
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
        d.hoverCell &&
        ((d.mode === 'place' && d.placingDefId === 'energy_wall') || d.mode === 'move')
      ) {
        const size = d.mode === 'place' ? 1 : d.selectedItem?.width ?? 1;
        const tx = Math.max(
          d.unlockedBounds.min,
          Math.min(d.unlockedBounds.max - (size - 1), d.hoverCell.cx)
        );
        const ty = Math.max(
          d.unlockedBounds.min,
          Math.min(unlockedBounds.max - (size - 1), d.hoverCell.cy)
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

      for (const item of orderedItems) {
        const isBeingDragged = hd.active && hd.uid === item.uid;
        const drawGridX = isBeingDragged ? hd.targetX : item.x;
        const drawGridY = isBeingDragged ? hd.targetY : item.y;
        const px = drawGridX * CELL_PX;
        const py = drawGridY * CELL_PX;
        const pw = item.width * CELL_PX;
        const ph = item.height * CELL_PX;
        const isWall = item.defId === 'energy_wall';
        const oc = isItemOverclocked(item, d.now);
        const isSel = d.selectedUid === item.uid;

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
          fillRatio: itemFillRatio,
          aimAngle: -Math.PI / 2 + Math.sin(tSec * 0.9 + item.x * 0.7) * 0.45,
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

        // Floating Collectable Resource Bubble over producer buildings (>= 10% cap, min 1)
        if (!isBeingDragged) {
          let resKind: CollectKind | null = null;
          let accent = '#F59E0B';
          let glyph = 'А';
          if (item.defId === 'alloy_factory') {
            resKind = 'alloy';
            accent = '#F59E0B';
            glyph = '⚙';
          } else if (item.defId === 'plasma_synthesizer') {
            resKind = 'plasma';
            accent = '#38BDF8';
            glyph = '⚡';
          } else if (item.defId === 'nano_incubator') {
            resKind = 'nanites';
            accent = '#34D399';
            glyph = '✦';
          } else if (item.defId === 'diamond_mine') {
            resKind = 'diamonds';
            accent = '#38BDF8';
            glyph = '💎';
          }

          if (resKind) {
            const yInfo =
              resKind === 'diamonds'
                ? { pending: d.diamondYield.pending, cap: d.diamondYield.cap }
                : d.yields[resKind];
            if (yInfo.pending >= 1) {
              const isFull = yInfo.pending >= yInfo.cap;
              const bob = Math.sin(tSec * 3.8 + item.x * 0.8) * 2.8;
              const bx = px + pw * 0.5;
              const by = py + ph * 0.1 + bob;
              const r = 13.5;

              ctx.save();
              // Soft outer glow when ready (bright gold glow at 100% full!)
              const glowCol = isFull ? '#FACC15' : accent;
              ctx.fillStyle = isFull ? 'rgba(250, 204, 21, 0.28)' : `${accent}26`;
              ctx.beginPath();
              ctx.arc(bx, by, r + 4.5, 0, Math.PI * 2);
              ctx.fill();

              // Crisp dark-tech circular badge
              ctx.fillStyle = isFull ? '#251D07' : '#0B1120';
              ctx.strokeStyle = glowCol;
              ctx.lineWidth = isFull ? 2.1 : 1.5;
              ctx.beginPath();
              ctx.arc(bx, by, r, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();

              // Resource glyph
              ctx.fillStyle = isFull ? '#FEF08A' : accent;
              ctx.font = '700 12px system-ui, sans-serif';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(glyph, bx, by - 2.2);

              // Pending amount micro label
              ctx.fillStyle = '#F8FAFC';
              ctx.font = '700 7.5px "JetBrains Mono", monospace';
              ctx.fillText(`+${yInfo.pending}`, bx, by + 7.5);
              ctx.restore();

              nextBubbleHits.push({
                uid: item.uid,
                kind: resKind,
                amount: yInfo.pending,
                accent: glowCol,
                worldX: bx,
                worldY: by,
                hitRadius: r + 10,
              });
            }
          }
        }
      }

      // Render Heroes patrolling around their Hero Posts on Base
      for (const item of orderedItems) {
        const def = getGridStructureById(item.defId);
        if (!def.isHeroPost || !def.heroInfo) continue;
        const isBeingDragged = hd.active && hd.uid === item.uid;
        if (isBeingDragged) continue;
        const px = item.x * CELL_PX;
        const py = item.y * CELL_PX;
        const pw = item.width * CELL_PX;
        const ph = item.height * CELL_PX;
        const orbitAng = tSec * 0.65 + item.x * 0.5;
        const hx = px + pw * 0.5 + Math.cos(orbitAng) * (pw * 0.44);
        const hy = py + ph * 0.5 + Math.sin(orbitAng) * (ph * 0.44);
        drawCitadelHeroUnit(ctx, {
          kind: def.heroInfo.heroKind,
          x: hx,
          y: hy,
          r: 8.5,
          angle: orbitAng + Math.PI / 2,
          time: tSec,
        });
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

        // Range circle for turrets / dome / overclock aura
        if (
          gDef.attackRange ||
          gDef.id === 'dome_generator' ||
          gDef.id === 'overclock_tower'
        ) {
          const radCells =
            gDef.id === 'dome_generator'
              ? 2.6
              : gDef.id === 'overclock_tower'
                ? 4.0
                : gDef.attackRange ?? 3.5;
          ctx.save();
          ctx.fillStyle = gValid ? `${gDef.accent}14` : 'rgba(244, 63, 94, 0.12)';
          ctx.strokeStyle = gValid ? `${gDef.accent}99` : 'rgba(251, 113, 133, 0.8)';
          ctx.lineWidth = 1.4;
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
          fillRatio: 0.5,
          aimAngle: -Math.PI / 2,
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

      // Subtle top-left perimeter indicator
      if (d.expansionStage < 4) {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.6)';
        ctx.font = '600 10.5px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(`Сектор ${currentStageDef.label} · Зажмите здание для переноса`, 10, 9);
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [currentStageDef.label]);

  const handleExpandClick = () => {
    const ok = onExpandPerimeter();
    if (ok) {
      soundEngine.victory();
      scanWaveStartRef.current = performance.now();
    }
  };

  // Compute detailed current -> next-level stats for the Bottom Sheet
  const buildStatRows = (item: BaseGridItem, def: GridStructureDef) => {
    const lv = item.level;
    const isMax = lv >= def.maxLevel;
    const rows: Array<{ label: string; current: string; next?: string }> = [];

    const curHp = def.hpBase + (lv - 1) * def.hpPerLevel;
    const nextHp = def.hpBase + lv * def.hpPerLevel;
    rows.push({
      label: 'Прочность',
      current: `${curHp} ОЗ`,
      next: !isMax ? `${nextHp}` : undefined,
    });

    if (def.id === 'alloy_factory') {
      const specY = item.specId === 'a' ? 1.4 : 1.0;
      const specC = item.specId === 'b' ? 1.75 : 1.0;
      const curRate = Math.round((14 + lv * 8) * specY);
      const nextRate = Math.round((14 + (lv + 1) * 8) * specY);
      const curCap = Math.round((50 + lv * 25) * specC);
      const nextCap = Math.round((50 + (lv + 1) * 25) * specC);
      rows.push({ label: 'Добыча', current: `${curRate}/ч`, next: !isMax ? `${nextRate}/ч` : undefined });
      rows.push({ label: 'Склад', current: `${curCap}`, next: !isMax ? `${nextCap}` : undefined });
    } else if (def.id === 'plasma_synthesizer') {
      const specY = item.specId === 'a' ? 1.45 : 1.0;
      const curRate = Math.round((4 + lv * 3) * specY);
      const nextRate = Math.round((4 + (lv + 1) * 3) * specY);
      rows.push({ label: 'Добыча', current: `${curRate}/ч`, next: !isMax ? `${nextRate}/ч` : undefined });
      rows.push({ label: 'Склад', current: `${16 + lv * 8}`, next: !isMax ? `${16 + (lv + 1) * 8}` : undefined });
    } else if (def.id === 'nano_incubator') {
      const specY = item.specId === 'a' ? 1.45 : 1.0;
      const curRate = Math.round((6 + lv * 4) * specY);
      const nextRate = Math.round((6 + (lv + 1) * 4) * specY);
      rows.push({ label: 'Добыча', current: `${curRate}/ч`, next: !isMax ? `${nextRate}/ч` : undefined });
      rows.push({ label: 'Склад', current: `${24 + lv * 12}`, next: !isMax ? `${24 + (lv + 1) * 12}` : undefined });
    } else if (def.id === 'alloy_storage') {
      const mult = item.specId === 'b' ? 1.4 : 1.0;
      const curBonus = Math.round((650 + (lv - 1) * 380) * mult);
      const nextBonus = Math.round((650 + lv * 380) * mult);
      rows.push({
        label: 'Ёмкость Сплава',
        current: `+${curBonus}`,
        next: !isMax ? `+${nextBonus}` : undefined,
      });
      rows.push({
        label: 'На складе',
        current: `${progress.alloy}/${storageCaps.alloy}`,
      });
    } else if (def.id === 'plasma_storage') {
      const mult = item.specId === 'b' ? 1.4 : 1.0;
      const curBonus = Math.round((200 + (lv - 1) * 125) * mult);
      const nextBonus = Math.round((200 + lv * 125) * mult);
      rows.push({
        label: 'Ёмкость Плазмы',
        current: `+${curBonus}`,
        next: !isMax ? `+${nextBonus}` : undefined,
      });
      rows.push({
        label: 'На складе',
        current: `${progress.plasma || 0}/${storageCaps.plasma}`,
      });
    } else if (def.id === 'nanite_bunker') {
      const mult = item.specId === 'b' ? 1.4 : 1.0;
      const curBonus = Math.round((240 + (lv - 1) * 145) * mult);
      const nextBonus = Math.round((240 + lv * 145) * mult);
      rows.push({
        label: 'Ёмкость Нанитов',
        current: `+${curBonus}`,
        next: !isMax ? `+${nextBonus}` : undefined,
      });
      rows.push({
        label: 'На складе',
        current: `${progress.nanites || 0}/${storageCaps.nanites}`,
      });
    } else if (def.id === 'energy_reactor') {
      const curMw = lv * 25 + (item.specId === 'a' ? 20 : 0);
      const nextMw = (lv + 1) * 25 + (item.specId === 'a' ? 20 : 0);
      rows.push({ label: 'Выработка', current: `+${curMw} МВт`, next: !isMax ? `+${nextMw} МВт` : undefined });
    } else if (def.id === 'early_warning_radar') {
      rows.push({
        label: 'Дальность башен',
        current: item.specId === 'a' ? '+20%' : '+10%',
      });
      rows.push({
        label: 'Бонус Данных',
        current: `+${lv * 8}%`,
        next: !isMax ? `+${(lv + 1) * 8}%` : undefined,
      });
    } else if (def.id === 'overclock_tower') {
      const baseHaste = item.specId === 'b' ? 28 : 15;
      const curPct = Math.round(baseHaste + (lv - 1) * 1.5);
      const nextPct = Math.round(baseHaste + lv * 1.5);
      rows.push({
        label: 'Аура темпа',
        current: `+${curPct}%`,
        next: !isMax ? `+${nextPct}%` : undefined,
      });
      rows.push({
        label: 'Радиус ауры',
        current: `${item.specId === 'a' ? '5.2' : '4.0'} кл.`,
      });
    } else if (def.isTurret && def.attackDamage) {
      const curDmg = Math.round(def.attackDamage * (1 + (lv - 1) * 0.28));
      const nextDmg = Math.round(def.attackDamage * (1 + lv * 0.28));
      rows.push({ label: 'Урон', current: `${curDmg}`, next: !isMax ? `${nextDmg}` : undefined });
      if (def.attackRange) {
        rows.push({ label: 'Дальность', current: `${def.attackRange} кл.` });
      }
    } else if (def.id === 'dome_generator') {
      const curShield = 240 + lv * 120;
      const nextShield = 240 + (lv + 1) * 120;
      rows.push({ label: 'Щит', current: `${curShield}`, next: !isMax ? `${nextShield}` : undefined });
    } else if (def.isHeroPost && def.heroInfo) {
      const hi = def.heroInfo;
      const curHeroHp = hi.hpBase + (lv - 1) * hi.hpPerLevel;
      const nextHeroHp = hi.hpBase + lv * hi.hpPerLevel;
      const curDmg = Math.round(hi.attackDamage * (1 + (lv - 1) * 0.25));
      const nextDmg = Math.round(hi.attackDamage * (1 + lv * 0.25));
      rows.push({ label: 'Герой', current: hi.heroName });
      rows.push({ label: 'ОЗ героя', current: `${curHeroHp}`, next: !isMax ? `${nextHeroHp}` : undefined });
      rows.push({ label: 'Урон героя', current: `${curDmg}`, next: !isMax ? `${nextDmg}` : undefined });
      rows.push({ label: 'Навык', current: `${hi.skillCooldown}с КД` });
    } else if (def.id === 'command_center') {
      rows.push({ label: 'Бонус ОЗ', current: `+${lv * 5}%`, next: !isMax ? `+${(lv + 1) * 5}%` : undefined });
      rows.push({ label: 'Выработка', current: `+${lv * 10} МВт`, next: !isMax ? `+${(lv + 1) * 10} МВт` : undefined });
    } else if (def.id === 'weapon_forge') {
      rows.push({ label: 'Крит-шанс', current: `+${lv * 2}%`, next: !isMax ? `+${(lv + 1) * 2}%` : undefined });
      rows.push({
        label: 'Чертежи',
        current: `${Math.min(10, lv)}/10`,
        next: lv < 10 ? `${lv + 1}/10` : undefined,
      });
    }

    if (def.energyPerLevel > 0) {
      rows.push({
        label: 'Питание',
        current: `${lv * def.energyPerLevel} МВт`,
        next: !isMax ? `${(lv + 1) * def.energyPerLevel} МВт` : undefined,
      });
    }

    return rows;
  };

  // Bottom Sheet Inspector for Short-Tapped Building
  const renderBottomSheet = () => {
    if (mode !== 'inspect' || !selectedItem || !selectedDef || buildModalOpen || resetModalOpen || specModalUid) {
      return null;
    }

    const isMax = selectedItem.level >= selectedDef.maxLevel;
    const isDiamondMine = selectedDef.id === 'diamond_mine';
    const isBuilding = Boolean(selectedItem.buildEndsAt && selectedItem.buildEndsAt > now);
    const buildRemMs = isBuilding ? Math.max(0, (selectedItem.buildEndsAt || 0) - now) : 0;
    const buildRemSec = Math.ceil(buildRemMs / 1000);
    const skipDiamondCost = getDiamondSkipCost(buildRemMs);
    const canAffordSkip = skipDiamondCost === 0 || (progress.diamonds || 0) >= skipDiamondCost;

    const upCost = getGridUpgradeCost(selectedDef, selectedItem.level);
    const diamondUpgradeCost = isDiamondMine
      ? getDiamondMineUpgradeCost(selectedItem.level + 1)
      : null;
    const needsCc =
      !isDiamondMine && selectedDef.id !== 'command_center' && selectedItem.level >= ccLevel;
    const needsEnergy =
      selectedDef.energyPerLevel > 0 && energyStats.free < selectedDef.energyPerLevel;
    const canAffordUpgrade = isDiamondMine
      ? diamondUpgradeCost !== null && (progress.diamonds || 0) >= diamondUpgradeCost
      : progress.alloy >= upCost.alloy &&
        progress.crystals >= upCost.crystals &&
        (progress.plasma || 0) >= upCost.plasma;
    const canUpgrade = !isMax && !isBuilding && !needsCc && !needsEnergy && canAffordUpgrade;

    const overclocked = isItemOverclocked(selectedItem, now);
    const ocRemSec = overclocked
      ? Math.max(0, Math.floor(((selectedItem.overclockUntil || 0) - now) / 1000))
      : 0;
    const canOverclock =
      !overclocked && (progress.plasma || 0) >= selectedDef.overclockPlasmaCost;

    const canDemolish =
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
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-2 pb-2">
        <div
          className="pointer-events-auto max-h-[82dvh] w-full max-w-[420px] overflow-y-auto custom-scroll rounded-2xl border bg-[#0B1120]/96 p-3.5 shadow-[0_-12px_36px_rgba(2,6,23,0.92)] backdrop-blur-md"
          style={{ borderColor: `${selectedDef.accent}55` }}
        >
          {/* Sheet Header */}
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex min-w-0 items-start gap-2.5">
              {selectedDef.isHeroPost && selectedDef.heroInfo ? (
                <DefenseHeroCanvasPreview kind={selectedDef.heroInfo.heroKind} size={50} />
              ) : (
                <StructureThumb defId={selectedDef.id} size={46} level={selectedItem.level} />
              )}
              <div className="min-w-0">
                <h3 className="font-display truncate text-sm font-bold text-slate-100">
                  {selectedDef.name}
                </h3>
                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                  <span style={{ color: selectedDef.accent }}>
                    {CATEGORY_NAMES[selectedDef.category]}
                  </span>
                  <span>·</span>
                  <span>
                    {selectedDef.size}×{selectedDef.size}
                  </span>
                  <span>·</span>
                  <span className="font-mono-num font-semibold text-slate-200">
                    Ур. {selectedItem.level}/{selectedDef.maxLevel}
                  </span>
                  {overclocked && (
                    <>
                      <span>·</span>
                      <span className="font-mono-num text-amber-300">
                        Разгон {formatDurationShort(ocRemSec)}
                      </span>
                    </>
                  )}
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
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <p className="mt-2 text-[11.5px] leading-snug text-slate-300">
            {selectedDef.description}
          </p>

          {/* Compact Stats + Green Next-Level Delta */}
          <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 border-y border-slate-800/80 py-2 font-mono-num text-[11px]">
            {statRows.map((row) => (
              <div key={row.label} className="flex items-center justify-between gap-1">
                <span className="text-slate-400">{row.label}:</span>
                <span className="font-semibold text-slate-100">
                  {row.current}
                  {row.next && <span className="text-emerald-400"> → {row.next}</span>}
                </span>
              </div>
            ))}
          </div>

          {activeSpec && (
            <div className="mt-2 text-[11px] text-slate-300">
              <span className="font-semibold text-rose-300">Спец.: {activeSpec.name}</span> —{' '}
              {activeSpec.effectSummary}
            </div>
          )}

          {selectedDef.isHeroPost && selectedDef.heroInfo && (
            <div className="mt-2 space-y-1.5 rounded-lg border border-slate-800 bg-slate-950/75 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11px] font-bold" style={{ color: selectedDef.accent }}>
                    {selectedDef.heroInfo.heroName} · Напарник в кампании
                  </div>
                  <div className="text-[10.5px] leading-snug text-slate-400">
                    {selectedDef.heroInfo.campaignSupportSummary}
                  </div>
                </div>
                {onSelectSupportHero && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.uiClick();
                      onSelectSupportHero(selectedDef.heroInfo!.heroKind);
                    }}
                    className={`shrink-0 rounded-md px-2.5 py-1 text-[10.5px] font-bold whitespace-nowrap transition-all ${
                      resolveSelectedSupportHero(progress)?.kind === selectedDef.heroInfo.heroKind
                        ? 'border border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                        : 'bg-teal-400 text-slate-950 active:scale-95'
                    }`}
                  >
                    {resolveSelectedSupportHero(progress)?.kind === selectedDef.heroInfo.heroKind
                      ? 'Выбран'
                      : 'Напарником'}
                  </button>
                )}
              </div>
              {selectedDef.heroInfo.perks && (
                <div className="grid grid-cols-1 gap-1 border-t border-slate-800/80 pt-1.5 text-[10px]">
                  {selectedDef.heroInfo.perks.map((p) => {
                    const unlocked = selectedItem.level >= p.level;
                    return (
                      <div
                        key={p.level}
                        className={`flex items-center gap-1.5 ${
                          unlocked ? 'text-slate-200' : 'text-slate-500'
                        }`}
                      >
                        <span
                          className="font-mono-num shrink-0 font-bold"
                          style={{ color: unlocked ? selectedDef.accent : undefined }}
                        >
                          Ур.{p.level}
                        </span>
                        <span className="truncate">
                          <strong>{p.name}:</strong> {p.description}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Contextual Actions (Turret Priority / Plasma Craft / Open Menu) */}
          {selectedDef.isTurret && (
            <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-1.5">
              <span className="text-[11px] text-slate-400">Приоритет огня башни:</span>
              <button
                type="button"
                onClick={() => {
                  soundEngine.uiClick();
                  onCycleTurretPriority(selectedItem.uid);
                }}
                className="flex items-center gap-1 rounded-md border border-cyan-500/40 bg-cyan-500/12 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 active:scale-95"
              >
                <Crosshair className="h-3 w-3" />
                <span>{PRIORITY_LABELS[priorityMode]}</span>
              </button>
            </div>
          )}

          {selectedDef.id === 'plasma_synthesizer' && (
            <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-sky-500/30 bg-sky-500/10 px-2.5 py-1.5">
              <div className="text-[11px] text-sky-200">
                Переработка:{' '}
                <span className="font-mono-num font-bold">{ALLOY_TO_PLASMA_COST} Сплава</span> →{' '}
                <span className="font-mono-num font-bold">
                  +
                  {selectedItem.specId === 'b'
                    ? Math.round(ALLOY_TO_PLASMA_YIELD * 1.5)
                    : ALLOY_TO_PLASMA_YIELD}{' '}
                  Плазмы
                </span>
              </div>
              <button
                type="button"
                disabled={progress.alloy < ALLOY_TO_PLASMA_COST}
                onClick={() => {
                  soundEngine.upgradePick();
                  onConvertAlloyToPlasma();
                }}
                className={`flex shrink-0 items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold whitespace-nowrap ${
                  progress.alloy >= ALLOY_TO_PLASMA_COST
                    ? 'bg-sky-400 text-slate-950 active:scale-95'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                <ArrowRightLeft className="h-3 w-3" />
                <span>Создать</span>
              </button>
            </div>
          )}

          {(selectedDef.id === 'synthesis_lab' ||
            selectedDef.id === 'expedition_hangar' ||
            selectedDef.id === 'consumables_workshop') && (
            <button
              type="button"
              onClick={() => {
                soundEngine.uiClick();
                if (selectedDef.id === 'synthesis_lab') onOpenLabTab();
                else onOpenWorkshopTab();
              }}
              className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950/90 py-1.5 text-xs font-semibold text-teal-300 hover:border-teal-400/60"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>
                {selectedDef.id === 'synthesis_lab'
                  ? 'Открыть Древо синтеза'
                  : selectedDef.id === 'expedition_hangar'
                    ? 'Управление дронами'
                    : 'Открыть Цех расходников'}
              </span>
            </button>
          )}

          {selectedDef.id === 'weapon_forge' && (
            <div className="mt-2.5 rounded-xl border border-orange-500/30 bg-slate-950/80 p-2.5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-orange-300">
                  Чертежи Кузницы (Ур. 1–10)
                </span>
                <span className="font-mono-num text-[10px] text-slate-400">
                  Открыто {Math.min(10, selectedItem.level)}/10
                </span>
              </div>
              <div className="max-h-[168px] space-y-1.5 overflow-y-auto custom-scroll pr-0.5">
                {getForgeWeapons().map((w) => {
                  const reqLv = w.forgeUnlockLevel || 1;
                  const isUnlocked =
                    selectedItem.level >= reqLv || progress.unlockedWeapons.includes(w.id);
                  const isNextGoal = !isUnlocked && reqLv === selectedItem.level + 1;
                  const pStats = getWeaponPowerStats(w);
                  return (
                    <div
                      key={w.id}
                      className={`flex items-center gap-2 rounded-lg border px-2 py-1.5 transition-colors ${
                        isNextGoal
                          ? 'border-orange-400/75 bg-orange-500/14 shadow-[0_0_12px_-4px_rgba(251,146,60,0.65)]'
                          : isUnlocked
                            ? 'border-emerald-500/30 bg-emerald-950/20'
                            : 'border-slate-800/80 bg-slate-900/50 opacity-70'
                      }`}
                    >
                      <span
                        className={`w-10 shrink-0 rounded px-1 py-0.5 text-center font-mono-num text-[9.5px] font-bold ${
                          isUnlocked
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : isNextGoal
                              ? 'bg-orange-400 text-slate-950'
                              : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        Ур.{reqLv}
                      </span>
                      <div className="h-[24px] w-[58px] shrink-0 overflow-hidden rounded border border-slate-800/80 bg-[#060B16] px-0.5">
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
                        <div className="flex items-center gap-1.5 text-[9.5px] text-slate-400">
                          <span className="truncate">{w.tagline}</span>
                          <span className="font-mono-num shrink-0 text-teal-300">
                            {pStats.powerPct}%
                          </span>
                        </div>
                      </div>
                      {isUnlocked ? (
                        <CheckCircle2
                          className="h-4 w-4 shrink-0 text-emerald-400"
                          aria-label="Открыто"
                        />
                      ) : isNextGoal ? (
                        <span className="shrink-0 rounded bg-orange-400/20 px-1.5 py-0.5 text-[9px] font-bold text-orange-300 whitespace-nowrap">
                          След. цель
                        </span>
                      ) : (
                        <Lock className="h-3.5 w-3.5 shrink-0 text-slate-600" />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {hqPreview &&
            (hqPreview.unlockedExpansion ||
              hqPreview.newlyUnlocked.length > 0 ||
              hqPreview.limitIncreases.length > 0) && (
              <div className="mt-2.5 rounded-xl border border-teal-500/30 bg-slate-950/80 p-2.5">
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-teal-300">
                    Откроется на Ур. {hqPreview.nextHqLevel}
                  </span>
                  {hqPreview.unlockedExpansion && (
                    <span className="font-mono-num text-[10.5px] font-semibold text-emerald-300">
                      Сектор {hqPreview.unlockedExpansion.label}
                    </span>
                  )}
                </div>

                {hqPreview.newlyUnlocked.length > 0 && (
                  <div className="mb-1.5 space-y-1">
                    {hqPreview.newlyUnlocked.map((uDef) => (
                      <div
                        key={uDef.id}
                        className="flex items-center gap-2 rounded-lg border border-emerald-500/25 bg-emerald-950/20 px-2 py-1"
                      >
                        <StructureThumb defId={uDef.id} size={26} />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[11px] font-semibold text-emerald-200">
                            Новое: {uDef.name}
                          </div>
                          <div className="truncate text-[9.5px] text-slate-400">{uDef.role}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {hqPreview.limitIncreases.length > 0 && (
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10.5px]">
                    {hqPreview.limitIncreases.map((inc) => (
                      <span key={inc.def.id} className="text-slate-300">
                        {inc.def.shortName}:{' '}
                        <span className="font-mono-num font-bold text-emerald-400">
                          +{inc.delta}
                        </span>{' '}
                        <span className="font-mono-num text-slate-500">(до {inc.nextMax})</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

          {/* Diamond Mine Yield Info */}
          {isDiamondMine && (
            <div className="mt-2 rounded-lg border border-sky-500/35 bg-sky-950/30 px-2.5 py-2 text-[11px]">
              <div className="flex items-center justify-between text-sky-200">
                <span>Добыча шахты:</span>
                <span className="font-mono-num font-bold text-sky-300">
                  💎 {getDiamondMineLevelDef(selectedItem.level).dailyRate} / день
                </span>
              </div>
              <div className="mt-1 flex items-center justify-between text-slate-300">
                <span>Накоплено (вместимость 3 дня):</span>
                <span className="font-mono-num font-bold text-violet-200">
                  💎 {diamondYield.pending} / {diamondYield.cap}
                </span>
              </div>
              {diamondYield.pending >= 1 && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.upgradePick();
                    onCollectResource('diamonds');
                  }}
                  className="mt-2 w-full rounded-lg bg-gradient-to-r from-sky-400 to-violet-400 py-1.5 text-xs font-bold text-slate-950 active:scale-95"
                >
                  Собрать +{diamondYield.pending} 💎 Алмазов
                </button>
              )}
            </div>
          )}

          {/* Active Construction / Upgrade Timer + Speed Up with Diamonds */}
          {isBuilding && (
            <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-violet-400/40 bg-violet-950/30 px-2.5 py-2">
              <div className="text-[11px]">
                <div className="font-semibold text-violet-200">Идёт строительство</div>
                <div className="font-mono-num text-xs font-bold text-sky-300">
                  Осталось: {formatDurationShort(buildRemSec)}
                </div>
              </div>
              {onSpeedUpStructure && (
                <button
                  type="button"
                  disabled={!canAffordSkip}
                  onClick={() => {
                    soundEngine.upgradePick();
                    onSpeedUpStructure(selectedItem.uid);
                  }}
                  className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-transform ${
                    skipDiamondCost === 0
                      ? 'bg-emerald-400 text-slate-950 active:scale-95'
                      : canAffordSkip
                        ? 'bg-gradient-to-r from-sky-400 to-violet-400 text-slate-950 active:scale-95'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {skipDiamondCost === 0 ? 'Бесплатно' : `Ускорить · 💎 ${skipDiamondCost}`}
                </button>
              )}
            </div>
          )}

          {/* Upgrade Cost Line */}
          {!isMax && (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="flex flex-wrap items-center gap-2.5 font-mono-num">
                {isDiamondMine && diamondUpgradeCost !== null ? (
                  <span
                    className={
                      (progress.diamonds || 0) >= diamondUpgradeCost
                        ? 'font-bold text-sky-300'
                        : 'text-rose-400'
                    }
                  >
                    💎 Алмазы {diamondUpgradeCost} (→ {getDiamondMineLevelDef(selectedItem.level + 1).dailyRate}/день)
                  </span>
                ) : (
                  <>
                    <span className={progress.alloy >= upCost.alloy ? 'text-amber-300' : 'text-rose-400'}>
                      Сплав {upCost.alloy}
                    </span>
                    <span
                      className={
                        progress.crystals >= upCost.crystals ? 'text-cyan-300' : 'text-rose-400'
                      }
                    >
                      Крист. {upCost.crystals}
                    </span>
                    {upCost.plasma > 0 && (
                      <span
                        className={
                          (progress.plasma || 0) >= upCost.plasma ? 'text-sky-300' : 'text-rose-400'
                        }
                      >
                        Плазма {upCost.plasma}
                      </span>
                    )}
                  </>
                )}
              </div>
              {(needsCc || needsEnergy) && (
                <span className="text-[10.5px] font-medium text-rose-300">
                  {needsCc
                    ? `Нужен Штаб ур.${selectedItem.level + 1}`
                    : `Нужно ${selectedDef.energyPerLevel} МВт`}
                </span>
              )}
            </div>
          )}

          {/* Primary + Secondary Action Buttons */}
          <div className="mt-2.5 grid grid-cols-4 gap-1.5">
            <button
              type="button"
              disabled={!canUpgrade}
              onClick={() => {
                soundEngine.upgradePick();
                onUpgradeStructure(selectedItem.uid);
              }}
              className={`col-span-2 flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-all ${
                isMax
                  ? 'bg-slate-800/70 text-slate-500 cursor-default'
                  : canUpgrade
                    ? 'bg-teal-400 text-slate-950 active:scale-95'
                    : 'bg-slate-800 text-slate-400 cursor-not-allowed'
              }`}
            >
              <ArrowUpCircle className="h-4 w-4 shrink-0" />
              <span>{isMax ? 'Макс. уровень' : 'Улучшить'}</span>
            </button>

            <button
              type="button"
              disabled={!canOverclock}
              onClick={() => {
                soundEngine.skillCoreOvercharge();
                onOverclockStructure(selectedItem.uid);
              }}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-xl border py-1.5 text-[10px] font-semibold transition-all ${
                overclocked
                  ? 'border-amber-400/50 bg-amber-400/15 text-amber-200 cursor-default'
                  : canOverclock
                    ? 'border-sky-500/50 bg-sky-500/15 text-sky-200 active:scale-95'
                    : 'border-slate-800 bg-slate-950 text-slate-500 cursor-not-allowed'
              }`}
            >
              <Zap className="h-3.5 w-3.5" />
              <span>{overclocked ? 'Активен' : `Разгон (${selectedDef.overclockPlasmaCost})`}</span>
            </button>

            {selectedItem.level >= 5 && !selectedItem.specId ? (
              <button
                type="button"
                onClick={() => {
                  soundEngine.uiClick();
                  setSpecModalUid(selectedItem.uid);
                }}
                className="flex flex-col items-center justify-center gap-0.5 rounded-xl border border-rose-500/60 bg-rose-500/15 py-1.5 text-[10px] font-semibold text-rose-200 active:scale-95"
              >
                <Flame className="h-3.5 w-3.5" />
                <span>Спец. (5+)</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  soundEngine.uiClick();
                  setMode('move');
                }}
                className="flex flex-col items-center justify-center gap-0.5 rounded-xl border border-slate-700 bg-slate-950 py-1.5 text-[10px] font-semibold text-slate-200 hover:border-sky-400/50 active:scale-95"
              >
                <Move className="h-3.5 w-3.5 text-sky-300" />
                <span>Перенос</span>
              </button>
            )}
          </div>

          {canDemolish && (
            <div className="mt-1.5 flex items-center justify-between text-[10.5px] text-slate-500">
              <span>Зажмите здание на карте (0.25с) для переноса</span>
              <button
                type="button"
                onClick={() => {
                  soundEngine.uiClick();
                  onRemoveStructure(selectedItem.uid);
                  setSelectedUid(null);
                }}
                className="flex items-center gap-1 font-semibold text-rose-400 hover:text-rose-300"
              >
                <Trash2 className="h-3 w-3" />
                <span>Снести</span>
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  const specItem = specModalUid ? gridItems.find((i) => i.uid === specModalUid) : undefined;
  const specDef = specItem ? getGridStructureById(specItem.defId) : undefined;

  const canAffordExpand = nextStageDef
    ? ccLevel >= nextStageDef.ccLevelReq &&
      progress.alloy >= nextStageDef.alloyCost &&
      (progress.plasma || 0) >= nextStageDef.plasmaCost
    : false;

  return (
    <div className="space-y-3 pb-24">
      {/* 4-Step Guided Onboarding Banner */}
      {activeOnboarding && (
        <div className="rounded-xl border border-teal-500/35 bg-[#0A1826] p-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="font-mono-num text-[10px] font-bold text-teal-300">
                Инструктаж · Шаг {activeOnboarding.task.step}/4 ({claimedOnboardingCount}/4)
              </div>
              <div className="mt-0.5 text-xs font-bold text-slate-100">
                {activeOnboarding.task.title}
              </div>
              <p className="mt-0.5 text-[11px] text-slate-400">{activeOnboarding.task.hint}</p>
            </div>
            {activeOnboarding.completed ? (
              <button
                type="button"
                onClick={() => {
                  soundEngine.victory();
                  onClaimOnboarding(activeOnboarding.task.id);
                }}
                className="flex shrink-0 items-center gap-1 rounded-lg bg-emerald-400 px-3 py-1.5 font-mono-num text-xs font-bold text-slate-950 whitespace-nowrap active:scale-95"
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
                className="shrink-0 rounded-lg border border-teal-400/50 bg-teal-400/15 px-2.5 py-1.5 text-xs font-semibold text-teal-200 whitespace-nowrap"
              >
                Построить
              </button>
            )}
          </div>
        </div>
      )}

      {/* Top Toolbar */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 font-mono-num text-xs text-slate-400">
          <span className="font-semibold text-teal-300">{currentStageDef.label}</span>
          <span>·</span>
          <span>
            Стены {countsByDef.energy_wall || 0}/
            {getStructureMaxCount('energy_wall', ccLevel, expansionStage)}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {totalPending > 0 && (
            <button
              type="button"
              onClick={() => {
                soundEngine.upgradePick();
                onCollectAllResources();
              }}
              className="flex items-center gap-1 rounded-lg bg-amber-400 px-2.5 py-1.5 font-mono-num text-xs font-bold text-slate-950 whitespace-nowrap active:scale-95"
            >
              <span>Собрать +{totalPending}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              soundEngine.uiClick();
              cancelPlacementMode();
              setBuildModalOpen(true);
            }}
            className="flex items-center gap-1 rounded-lg bg-teal-400 px-3 py-1.5 text-xs font-bold text-slate-950 whitespace-nowrap active:scale-95"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Построить</span>
            {totalUnlockBadges > 0 && (
              <span className="ml-0.5 rounded bg-emerald-950/85 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-emerald-300">
                +{totalUnlockBadges}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Mode Banner for Wall Line / Ghost Placement / Manual Move / Long-Press Drag */}
      {mode === 'place' && placingDefId === 'energy_wall' && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-teal-400/50 bg-[#0D1628] px-3 py-2.5">
          <div className="min-w-0">
            <div className="text-xs font-bold text-teal-300">
              Линия стен — тапайте или ведите по клеткам
            </div>
            <div className="mt-0.5 font-mono-num text-[11px] text-slate-400">
              Построено {countsByDef.energy_wall || 0}/
              {getStructureMaxCount('energy_wall', ccLevel, expansionStage)}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.uiClick();
              cancelPlacementMode();
            }}
            className="shrink-0 rounded-lg bg-teal-400 px-3 py-1.5 text-xs font-bold text-slate-950 whitespace-nowrap"
          >
            Готово
          </button>
        </div>
      )}

      {mode === 'place' && ghostPlace && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-400/50 bg-[#0D1628] px-3 py-2">
          <div className="min-w-0">
            <div className="truncate text-xs font-bold text-emerald-300">
              Размещение: {getGridStructureById(ghostPlace.defId).name}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-400">
              Перетащите призрак на карте и нажмите «Построить»
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.uiClick();
              cancelPlacementMode();
            }}
            className="shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-200 whitespace-nowrap"
          >
            Отмена
          </button>
        </div>
      )}

      {mode === 'move' && selectedDef && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-sky-400/50 bg-[#0D1628] px-3 py-2.5">
          <div className="min-w-0">
            <div className="text-xs font-bold text-sky-300">
              Перемещение: {selectedDef.name}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-400">
              Тапните по свободной подсвеченной зоне ({currentStageDef.label})
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.uiClick();
              setMode('inspect');
              setHoverCell(null);
            }}
            className="shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200"
          >
            Отмена
          </button>
        </div>
      )}

      {draggingUid && (
        <div className="rounded-xl border border-emerald-400/50 bg-emerald-950/40 px-3 py-2 text-center text-xs font-semibold text-emerald-200">
          Перетаскивание здания — отпустите на зелёной зоне для установки
        </div>
      )}

      {/* Interactive 30x30 Canvas Base Grid + Camera Controls */}
      <div className="rounded-2xl border border-slate-800 bg-[#060B15] p-2">
        <div className="mb-1.5 flex items-center justify-between gap-1.5 px-0.5">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                soundEngine.uiClick();
                applyZoom(zoom - 0.25);
              }}
              aria-label="Отдалить камеру"
              className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-[38px] text-center font-mono-num text-[10.5px] text-slate-400">
              {zoom.toFixed(2)}×
            </span>
            <button
              type="button"
              onClick={() => {
                soundEngine.uiClick();
                applyZoom(zoom + 0.25);
              }}
              aria-label="Приблизить камеру"
              className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={resetCamera}
              className="flex h-7 items-center gap-1 rounded-md border border-slate-800 bg-slate-900 px-2 text-[10.5px] font-medium text-slate-300 hover:border-teal-500/40 whitespace-nowrap"
            >
              <Compass className="h-3 w-3 text-teal-300" />
              <span>Центр</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.uiClick();
              setResetModalOpen(true);
            }}
            className="flex h-7 items-center gap-1 rounded-md border border-slate-800 bg-slate-900 px-2 text-[10.5px] font-medium text-rose-300 hover:border-rose-500/40 whitespace-nowrap"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Сброс базы</span>
          </button>
        </div>

        <div className="relative">
          <canvas
            ref={canvasRef}
            onWheel={(e) => {
              e.preventDefault();
              applyZoom(zoom + (e.deltaY < 0 ? 0.15 : -0.15));
            }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

              // 2-finger pinch-to-zoom -> strictly lock out drag & bottom sheet!
              if (activePointersRef.current.size >= 2) {
                if (holdTimerRef.current !== null) {
                  window.clearTimeout(holdTimerRef.current);
                  holdTimerRef.current = null;
                }
                holdDragRef.current.active = false;
                holdDragRef.current.uid = null;
                setDraggingUid(null);
                dragStateRef.current.active = false;
                wasDraggingRef.current = false;

                const pts = Array.from(activePointersRef.current.values());
                const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
                pinchRef.current = {
                  active: true,
                  startDist: Math.max(10, dist),
                  startZoom: zoomRef.current,
                };
                return;
              }

              const pt = clientToWorld(e.clientX, e.clientY);
              const cell = getCellFromClient(e.clientX, e.clientY);
              setHoverCell(cell);

              if (holdTimerRef.current !== null) {
                window.clearTimeout(holdTimerRef.current);
                holdTimerRef.current = null;
              }
              wasDraggingRef.current = false;

              const isWallPaint = mode === 'place' && placingDefId === 'energy_wall';
              dragStateRef.current = {
                active: true,
                pointerId: e.pointerId,
                startClientX: e.clientX,
                startClientY: e.clientY,
                moved: false,
                paintingWalls: isWallPaint,
                lastPaintedCell: isWallPaint && cell ? `${cell.cx},${cell.cy}` : null,
              };

              if (mode === 'place' && ghostPlace && pt) {
                moveGhostToWorld(pt.wx, pt.wy);
                return;
              }

              if (isWallPaint && cell) {
                handleCellAction(cell.cx, cell.cy, pt || undefined);
                return;
              }

              // Setup clean 250ms Hold-to-Drag in inspect mode (never opens bottom sheet!)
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
                    if (!ds.active || ds.moved || pinchRef.current.active) return;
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

              // Pinch-to-zoom strictly toward base center
              if (pinchRef.current.active && activePointersRef.current.size >= 2) {
                const pts = Array.from(activePointersRef.current.values());
                const curDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
                if (curDist > 5) {
                  applyZoom(pinchRef.current.startZoom * (curDist / pinchRef.current.startDist));
                }
                return;
              }

              const pt = clientToWorld(e.clientX, e.clientY);
              const cell = getCellFromClient(e.clientX, e.clientY);
              setHoverCell(cell);
              const ds = dragStateRef.current;
              if (!ds.active || ds.pointerId !== e.pointerId) return;

              if (mode === 'place' && ghostPlace && pt) {
                moveGhostToWorld(pt.wx, pt.wy);
                ds.moved = true;
                return;
              }

              if (ds.paintingWalls && mode === 'place' && placingDefId === 'energy_wall') {
                if (!cell) return;
                const key = `${cell.cx},${cell.cy}`;
                if (ds.lastPaintedCell !== key) {
                  ds.lastPaintedCell = key;
                  handleCellAction(cell.cx, cell.cy, pt || undefined);
                }
                return;
              }

              // If 250ms Hold-to-Drag is active, move footprint smoothly without panning!
              const hd = holdDragRef.current;
              if (hd.active && hd.uid && pt) {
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
                return;
              }

              // Camera panning is disabled; movement > 7px cancels pending hold timer
              const dx = e.clientX - ds.startClientX;
              const dy = e.clientY - ds.startClientY;
              if (Math.hypot(dx, dy) > 7) {
                ds.moved = true;
                if (holdTimerRef.current !== null) {
                  window.clearTimeout(holdTimerRef.current);
                  holdTimerRef.current = null;
                }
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
              } else if (!didDrag && !ds.moved && !ds.paintingWalls) {
                // Short tap (< 250ms, no drag): collect resource bubble or open bottom sheet
                const pt = clientToWorld(e.clientX, e.clientY);
                const cell = getCellFromClient(e.clientX, e.clientY);
                if (cell) handleCellAction(cell.cx, cell.cy, pt || undefined);
              }

              wasDraggingRef.current = false;
              ds.active = false;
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
              dragStateRef.current.paintingWalls = false;
              dragStateRef.current.lastPaintedCell = null;
            }}
            onPointerLeave={() => {
              setHoverCell(null);
            }}
            className="aspect-square w-full cursor-pointer select-none touch-none rounded-xl border border-slate-800/80 bg-[#050A14]"
          />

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
              const viewCenterX =
                ((ghostPlace.x + gDef.size / 2) * CELL_PX - WORLD_PX / 2) * zoom + WORLD_PX / 2;
              const viewTopY = (ghostPlace.y * CELL_PX - WORLD_PX / 2) * zoom + WORLD_PX / 2;
              const viewBottomY =
                ((ghostPlace.y + gDef.size) * CELL_PX - WORLD_PX / 2) * zoom + WORLD_PX / 2;
              const leftPct = Math.max(22, Math.min(78, (viewCenterX / WORLD_PX) * 100));
              const placeBelow = viewTopY < 54;
              const topPct = placeBelow
                ? Math.min(88, ((viewBottomY + 8) / WORLD_PX) * 100)
                : Math.max(5, ((viewTopY - 40) / WORLD_PX) * 100);

              return (
                <div
                  style={{
                    left: `${leftPct}%`,
                    top: `${topPct}%`,
                    transform: 'translateX(-50%)',
                  }}
                  className="pointer-events-auto absolute z-20 flex items-center gap-1.5 rounded-xl border border-slate-700/90 bg-[#070D19]/95 p-1 shadow-[0_8px_24px_rgba(2,6,23,0.9)] backdrop-blur-sm"
                >
                  <button
                    type="button"
                    disabled={!gValid}
                    onClick={() => confirmGhostPlacement()}
                    className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold whitespace-nowrap ${
                      gValid
                        ? 'bg-emerald-400 text-slate-950 active:scale-95'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    ✓ Построить
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.uiClick();
                      cancelPlacementMode();
                    }}
                    className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 whitespace-nowrap"
                  >
                    ✕ Отмена
                  </button>
                </div>
              );
            })()}
        </div>
      </div>

      {/* Expand Perimeter Strip (16x16 -> 20x20 -> 24x24 -> 28x28 -> 30x30) */}
      {nextStageDef && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#0B1120] px-3 py-2.5">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-100">
              <Expand className="h-3.5 w-3.5 text-teal-300" />
              <span>Расширить сектор до {nextStageDef.label}</span>
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-2.5 font-mono-num text-[10.5px]">
              <span className={ccLevel >= nextStageDef.ccLevelReq ? 'text-teal-300' : 'text-rose-400'}>
                Штаб ур.{nextStageDef.ccLevelReq}
              </span>
              <span
                className={
                  progress.alloy >= nextStageDef.alloyCost ? 'text-amber-300' : 'text-rose-400'
                }
              >
                Сплав {nextStageDef.alloyCost}
              </span>
              <span
                className={
                  (progress.plasma || 0) >= nextStageDef.plasmaCost
                    ? 'text-sky-300'
                    : 'text-rose-400'
                }
              >
                Плазма {nextStageDef.plasmaCost}
              </span>
            </div>
          </div>
          <button
            type="button"
            disabled={!canAffordExpand}
            onClick={handleExpandClick}
            className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap ${
              canAffordExpand
                ? 'bg-teal-400 text-slate-950 active:scale-95'
                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
            }`}
          >
            Расширить
          </button>
        </div>
      )}

      {/* Sleek Bottom Sheet Interaction Card (on short tap) */}
      {renderBottomSheet()}

      {/* Polished 4-Tab Build Catalog Modal */}
      {buildModalOpen && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-slate-950/80 backdrop-blur-xs"
          onClick={() => {
            markTabSeen(buildTab, ccLevel);
            setBuildModalOpen(false);
          }}
        >
          <div
            className="flex max-h-[82vh] w-full max-w-[430px] flex-col rounded-t-2xl border-t border-slate-700 bg-[#0B1120] p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="font-display text-sm font-bold text-slate-100">
                  Постройка сооружений
                </h3>
                <p className="text-[11px] text-slate-400">
                  Сектор {currentStageDef.label} · выберите объект и разместите на карте
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  markTabSeen(buildTab, ccLevel);
                  setBuildModalOpen(false);
                }}
                aria-label="Закрыть каталог"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 bg-slate-900 text-slate-400"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* 4 Clean Category Tabs with Green Unlock Badges */}
            <div className="mb-3 grid grid-cols-2 gap-1 rounded-xl border border-slate-800 bg-[#070C17] p-1">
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
                    className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-teal-400/18 text-teal-300'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span className="truncate">{tab.label}</span>
                    {badge > 0 && (
                      <span className="inline-flex h-4 min-w-[16px] shrink-0 items-center justify-center rounded bg-emerald-400 px-1 font-mono-num text-[10px] font-bold text-slate-950">
                        +{badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto custom-scroll pr-0.5">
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
                      ? 'Пройдите Акт I'
                      : null
                    : maxCount === 0
                      ? getStructureUnlockHint(def.id)
                      : null;
                  const atLimit = built >= maxCount;
                  const needsEnergy =
                    def.energyPerLevel > 0 && energyStats.free < def.energyPerLevel;
                  const canAfford = isDiamondMineDef
                    ? act1Cleared && (progress.diamonds || 0) >= 100
                    : progress.alloy >= def.baseAlloyCost &&
                      progress.crystals >= def.baseCrystalCost;
                  const canPlace =
                    (!isDiamondMineDef || act1Cleared) && !atLimit && !needsEnergy && canAfford;

                  return (
                    <div
                      key={def.id}
                      className="rounded-xl border border-slate-800 bg-slate-900/60 p-3"
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex min-w-0 items-start gap-2.5">
                          <StructureThumb defId={def.id} size={42} />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-sm font-semibold text-slate-100">
                                {def.name}
                              </span>
                              <span className="font-mono-num text-[11px] text-slate-400">
                                · {def.size}×{def.size} · Построено: {built}/{maxCount}
                              </span>
                            </div>
                            <p className="mt-0.5 truncate text-xs text-slate-400">{def.role}</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!canPlace}
                          onClick={() => {
                            soundEngine.uiClick();
                            markTabSeen(buildTab, ccLevel);
                            startPlacementMode(def.id);
                          }}
                          className={`shrink-0 rounded-lg px-3 py-2 text-xs font-bold whitespace-nowrap ${
                            canPlace
                              ? 'bg-teal-400 text-slate-950 active:scale-95'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          {isDiamondMineDef && !act1Cleared
                            ? 'Пройдите Акт I'
                            : unlockHint
                              ? `Штаб ${unlockReq}`
                              : atLimit
                                ? 'Лимит'
                                : def.id === 'energy_wall'
                                  ? 'Линия'
                                  : 'Выбрать'}
                        </button>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-3 font-mono-num text-[11px]">
                        {isDiamondMineDef ? (
                          <span
                            className={
                              (progress.diamonds || 0) >= 100
                                ? 'font-bold text-sky-300'
                                : 'text-rose-400'
                            }
                          >
                            💎 100 Алмазов · 1 алмаз/день (до 21/день на Ур.5)
                          </span>
                        ) : (
                          <span
                            className={
                              progress.alloy >= def.baseAlloyCost ? 'text-amber-300' : 'text-rose-400'
                            }
                          >
                            <Wrench className="mr-1 inline h-3 w-3" />
                            {def.baseAlloyCost}
                          </span>
                        )}
                        <span
                          className={
                            progress.crystals >= def.baseCrystalCost
                              ? 'text-cyan-300'
                              : 'text-rose-400'
                          }
                        >
                          <Gem className="mr-1 inline h-3 w-3" />
                          {def.baseCrystalCost}
                        </span>
                        {def.energyPerLevel !== 0 && (
                          <span className={needsEnergy ? 'text-rose-400' : 'text-sky-300'}>
                            {def.energyPerLevel < 0
                              ? `+${Math.abs(def.energyPerLevel)} МВт`
                              : `${def.energyPerLevel} МВт`}
                          </span>
                        )}
                        {unlockHint && <span className="text-rose-300">{unlockHint}</span>}
                        {!unlockHint && needsEnergy && (
                          <span className="text-rose-300">Недостаточно энергии</span>
                        )}
                      </div>
                    </div>
                  );
                });
              })()}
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
            className="w-full max-w-[350px] rounded-2xl border border-rose-500/40 bg-[#0B1120] p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-slate-100">
                Сбросить планировку базы?
              </h3>
              <button
                type="button"
                onClick={() => setResetModalOpen(false)}
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-800 bg-slate-900 text-slate-400"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              Все турели, стены, ловушки и вспомогательные здания будут разобраны, а Командный Центр
              (3×3) и Завод Сплавов (2×2) останутся в центре. Вложенные ресурсы вернутся полностью:
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2.5 rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-2 font-mono-num text-xs">
              <span className="text-amber-300">+{refundPreview.refundAlloy} Сплав</span>
              <span className="text-cyan-300">+{refundPreview.refundCrystals} крист.</span>
              {refundPreview.refundPlasma > 0 && (
                <span className="text-sky-300">+{refundPreview.refundPlasma} Плазмы</span>
              )}
              {refundPreview.refundCores > 0 && (
                <span className="text-rose-300">+{refundPreview.refundCores} Ядер</span>
              )}
            </div>
            <div className="mt-3.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setResetModalOpen(false)}
                className="rounded-lg border border-slate-700 bg-slate-900 py-2 text-xs font-semibold text-slate-200"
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
                className="rounded-lg bg-rose-500 py-2 text-xs font-bold text-white active:scale-95"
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
            className="w-full max-w-[350px] rounded-2xl border border-rose-500/40 bg-[#0B1120] p-4 shadow-2xl"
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
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-800 bg-slate-900 text-slate-400"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1.5 text-xs text-slate-400">
              Доступно Ядер Роя:{' '}
              <span className="font-mono-num font-bold text-rose-300">
                {progress.swarmCores || 0}
              </span>
            </p>

            <div className="mt-3 space-y-2.5">
              {specDef.specializations.map((opt) => {
                const canAfford = (progress.swarmCores || 0) >= opt.coreCost;
                return (
                  <div
                    key={opt.id}
                    className="rounded-xl border border-slate-800 bg-slate-900/70 p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-slate-100">{opt.name}</div>
                        <div className="mt-0.5 text-xs text-slate-400">{opt.effectSummary}</div>
                      </div>
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => {
                          soundEngine.victory();
                          onSpecializeStructure(specItem.uid, opt.id);
                          setSpecModalUid(null);
                        }}
                        className={`shrink-0 rounded-lg px-3 py-1.5 font-mono-num text-xs font-bold whitespace-nowrap ${
                          canAfford
                            ? 'bg-rose-500 text-white active:scale-95'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {opt.coreCost} Ядро
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
