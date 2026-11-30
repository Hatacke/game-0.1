import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRightLeft,
  ArrowUpCircle,
  CheckCircle2,
  Compass,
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
  EXPANSION_STAGES,
  GRID_CATEGORIES,
  GRID_SIZE,
  GRID_STRUCTURES,
  ONBOARDING_TASKS,
  computeGridResourceYields,
  formatDurationShort,
  getGridEnergyStats,
  getGridStructureById,
  getGridUpgradeCost,
  getItemAtCell,
  getStructureMaxCount,
  getStructureUnlockHint,
  getUnlockedBounds,
  isAreaFree,
  isCellUnlocked,
  isItemOverclocked,
  resetBaseGridWithRefund,
} from '../data/baseGridConfig';
import { drawBaseStructureCanvas } from '../render/baseBuildingsRenderer';
import {
  BaseGridItem,
  GridCategory,
  GridStructureDef,
  GridStructureId,
  PlayerProgress,
} from '../types/game';

interface BaseGridViewProps {
  progress: PlayerProgress;
  now: number;
  onPlaceStructure: (defId: GridStructureId, x: number, y: number) => boolean;
  onMoveStructure: (uid: string, x: number, y: number) => boolean;
  onUpgradeStructure: (uid: string) => void;
  onRemoveStructure: (uid: string) => void;
  onOverclockStructure: (uid: string) => void;
  onSpecializeStructure: (uid: string, specId: 'a' | 'b') => void;
  onCollectAllResources: () => void;
  onConvertAlloyToPlasma: () => void;
  onExpandPerimeter: () => boolean;
  onResetBaseLayout: () => void;
  onClaimOnboarding: (taskId: string) => void;
  onOpenLabTab: () => void;
  onOpenWorkshopTab: () => void;
}

const WORLD_PX = 448; // 16 * 28
const CELL_PX = WORLD_PX / GRID_SIZE; // 28

const StructureThumb: React.FC<{ defId: GridStructureId; size?: number; level?: number }> = ({
  defId,
  size = 38,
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
      wallNeighbors: defId === 'energy_wall' ? { left: true, right: true } : undefined,
    });
  }, [defId, size, level]);

  return (
    <canvas
      ref={ref}
      style={{ width: size, height: size }}
      className="shrink-0 rounded-lg border border-slate-800 bg-[#070E1C]"
    />
  );
};

export const BaseGridView: React.FC<BaseGridViewProps> = ({
  progress,
  now,
  onPlaceStructure,
  onMoveStructure,
  onUpgradeStructure,
  onRemoveStructure,
  onOverclockStructure,
  onSpecializeStructure,
  onCollectAllResources,
  onConvertAlloyToPlasma,
  onExpandPerimeter,
  onResetBaseLayout,
  onClaimOnboarding,
  onOpenLabTab,
  onOpenWorkshopTab,
}) => {
  const gridItems = progress.base.gridItems;
  const expansionStage = progress.base.expansionStage ?? 0;
  const unlockedBounds = useMemo(() => getUnlockedBounds(expansionStage), [expansionStage]);
  const currentStageDef = EXPANSION_STAGES[Math.max(0, Math.min(4, expansionStage))];
  const nextStageDef =
    expansionStage < 4 ? EXPANSION_STAGES[Math.min(4, expansionStage + 1)] : null;

  const [selectedUid, setSelectedUid] = useState<string | null>(
    () => gridItems.find((i) => i.defId === 'command_center')?.uid ?? null
  );
  const [mode, setMode] = useState<'inspect' | 'place' | 'move'>('inspect');
  const [buildModalOpen, setBuildModalOpen] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [buildCategory, setBuildCategory] = useState<GridCategory>('economy');
  const [placingDefId, setPlacingDefId] = useState<GridStructureId | null>(null);
  const [specModalUid, setSpecModalUid] = useState<string | null>(null);
  const [hoverCell, setHoverCell] = useState<{ cx: number; cy: number } | null>(null);

  // Camera zoom & pan (world-centered)
  const [zoom, setZoom] = useState<number>(() => (expansionStage <= 1 ? 1.28 : 1.0));
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scanWaveStartRef = useRef<number>(0);

  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startPanX: number;
    startPanY: number;
    moved: boolean;
    paintingWalls: boolean;
    lastPaintedCell: string | null;
  }>({
    active: false,
    pointerId: -1,
    startClientX: 0,
    startClientY: 0,
    startPanX: 0,
    startPanY: 0,
    moved: false,
    paintingWalls: false,
    lastPaintedCell: null,
  });

  const ccItem = gridItems.find((i) => i.defId === 'command_center');
  const ccLevel = ccItem?.level || 1;
  const energyStats = useMemo(() => getGridEnergyStats(gridItems), [gridItems]);
  const yields = useMemo(() => computeGridResourceYields(progress.base, now), [progress.base, now]);
  const totalPending = yields.alloy.pending + yields.plasma.pending + yields.nanites.pending;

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

  const wallSet = useMemo(() => {
    const set = new Set<string>();
    for (const item of gridItems) {
      if (item.defId === 'energy_wall') set.add(`${item.x},${item.y}`);
    }
    return set;
  }, [gridItems]);

  // Onboarding checklist status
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

  const clampPan = (nx: number, ny: number, z: number) => {
    const maxOffset = WORLD_PX * Math.max(0.15, (z - 0.6) * 0.55);
    return {
      x: Math.max(-maxOffset, Math.min(maxOffset, nx)),
      y: Math.max(-maxOffset, Math.min(maxOffset, ny)),
    };
  };

  const applyZoom = (nextZoom: number) => {
    const clamped = Math.max(0.75, Math.min(2.2, Number(nextZoom.toFixed(2))));
    setZoom(clamped);
    setPan((prev) => clampPan(prev.x, prev.y, clamped));
  };

  const resetCamera = () => {
    soundEngine.uiClick();
    const targetZ = expansionStage <= 1 ? 1.28 : 1.0;
    setZoom(targetZ);
    setPan({ x: 0, y: 0 });
  };

  const getCellFromClient = (clientX: number, clientY: number): { cx: number; cy: number } | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const viewX = ((clientX - rect.left) / rect.width) * WORLD_PX;
    const viewY = ((clientY - rect.top) / rect.height) * WORLD_PX;
    const worldX = (viewX - WORLD_PX / 2 - pan.x) / zoom + WORLD_PX / 2;
    const worldY = (viewY - WORLD_PX / 2 - pan.y) / zoom + WORLD_PX / 2;
    const cx = Math.floor(worldX / CELL_PX);
    const cy = Math.floor(worldY / CELL_PX);
    if (cx < 0 || cy < 0 || cx >= GRID_SIZE || cy >= GRID_SIZE) return null;
    return { cx, cy };
  };

  const handleCellAction = (cx: number, cy: number) => {
    if (mode === 'place' && placingDefId) {
      const def = getGridStructureById(placingDefId);
      const tx = Math.max(unlockedBounds.min, Math.min(unlockedBounds.max - (def.size - 1), cx));
      const ty = Math.max(unlockedBounds.min, Math.min(unlockedBounds.max - (def.size - 1), cy));
      if (!isAreaFree(gridItems, tx, ty, def.size, def.size, undefined, expansionStage)) return;

      const built = onPlaceStructure(placingDefId, tx, ty);
      if (built) {
        soundEngine.upgradePick();
        if (placingDefId !== 'energy_wall') {
          setMode('inspect');
          setPlacingDefId(null);
        } else {
          const nextCount = (countsByDef.energy_wall || 0) + 1;
          if (nextCount >= getStructureMaxCount('energy_wall', ccLevel, expansionStage)) {
            setMode('inspect');
            setPlacingDefId(null);
          }
        }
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

    // Inspect mode: select item at cell
    const hit = getItemAtCell(gridItems, cx, cy);
    if (hit) {
      soundEngine.uiClick();
      setSelectedUid(hit.uid);
    }
  };

  // Animated 2.5D Canvas Renderer Loop
  const renderDataRef = useRef({
    gridItems,
    expansionStage,
    unlockedBounds,
    mode,
    placingDefId,
    selectedItem,
    selectedDef,
    selectedUid,
    wallSet,
    hoverCell,
    zoom,
    pan,
    now,
  });

  renderDataRef.current = {
    gridItems,
    expansionStage,
    unlockedBounds,
    mode,
    placingDefId,
    selectedItem,
    selectedDef,
    selectedUid,
    wallSet,
    hoverCell,
    zoom,
    pan,
    now,
  };

  useEffect(() => {
    let rafId = 0;
    const render = () => {
      const canvas = canvasRef.current;
      if (!canvas) {
        rafId = requestAnimationFrame(render);
        return;
      }
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const targetW = Math.round(WORLD_PX * dpr);
      if (canvas.width !== targetW || canvas.height !== targetW) {
        canvas.width = targetW;
        canvas.height = targetW;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafId = requestAnimationFrame(render);
        return;
      }

      const d = renderDataRef.current;
      const tSec = performance.now() / 1000;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#060B15';
      ctx.fillRect(0, 0, WORLD_PX, WORLD_PX);

      ctx.save();
      ctx.translate(WORLD_PX / 2 + d.pan.x, WORLD_PX / 2 + d.pan.y);
      ctx.scale(d.zoom, d.zoom);
      ctx.translate(-WORLD_PX / 2, -WORLD_PX / 2);

      // Subtle tactical radial ambience centered on Citadel
      const amb = ctx.createRadialGradient(
        WORLD_PX / 2,
        WORLD_PX / 2,
        10,
        WORLD_PX / 2,
        WORLD_PX / 2,
        WORLD_PX * 0.56
      );
      amb.addColorStop(0, 'rgba(45, 212, 191, 0.14)');
      amb.addColorStop(0.55, 'rgba(15, 23, 42, 0.25)');
      amb.addColorStop(1, 'rgba(6, 11, 21, 0.92)');
      ctx.fillStyle = amb;
      ctx.fillRect(0, 0, WORLD_PX, WORLD_PX);

      // Draw 16x16 Cells (unlocked vs locked perimeter)
      for (let gy = 0; gy < GRID_SIZE; gy++) {
        for (let gx = 0; gx < GRID_SIZE; gx++) {
          const px = gx * CELL_PX;
          const py = gy * CELL_PX;
          const unlocked = isCellUnlocked(gx, gy, d.expansionStage);

          if (!unlocked) {
            ctx.fillStyle = 'rgba(4, 7, 14, 0.92)';
            ctx.fillRect(px, py, CELL_PX, CELL_PX);

            // Diagonal hazard hatch in locked perimeter
            ctx.strokeStyle = 'rgba(51, 65, 85, 0.28)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(px + 3, py + CELL_PX - 3);
            ctx.lineTo(px + CELL_PX - 3, py + 3);
            ctx.stroke();

            ctx.strokeStyle = 'rgba(30, 41, 59, 0.45)';
            ctx.lineWidth = 0.6;
            ctx.strokeRect(px, py, CELL_PX, CELL_PX);
            continue;
          }

          // Unlocked cell base tint & subtle checkerboard
          ctx.fillStyle = (gx + gy) % 2 === 0 ? 'rgba(15, 23, 42, 0.34)' : 'rgba(12, 20, 36, 0.42)';
          ctx.fillRect(px, py, CELL_PX, CELL_PX);

          let strokeColor = 'rgba(148, 163, 184, 0.14)';
          let fillOverlay: string | null = null;

          if (d.mode === 'place' && d.placingDefId) {
            const pDef = getGridStructureById(d.placingDefId);
            const valid = isAreaFree(
              d.gridItems,
              gx,
              gy,
              pDef.size,
              pDef.size,
              undefined,
              d.expansionStage
            );
            if (valid) {
              fillOverlay = 'rgba(45, 212, 191, 0.14)';
              strokeColor = 'rgba(45, 212, 191, 0.48)';
            }
          } else if (d.mode === 'move' && d.selectedItem) {
            const valid = isAreaFree(
              d.gridItems,
              gx,
              gy,
              d.selectedItem.width,
              d.selectedItem.height,
              d.selectedItem.uid,
              d.expansionStage
            );
            if (valid) {
              fillOverlay = 'rgba(56, 189, 248, 0.15)';
              strokeColor = 'rgba(56, 189, 248, 0.50)';
            }
          }

          if (fillOverlay) {
            ctx.fillStyle = fillOverlay;
            ctx.fillRect(px + 0.5, py + 0.5, CELL_PX - 1, CELL_PX - 1);
          }

          ctx.strokeStyle = strokeColor;
          ctx.lineWidth = 0.7;
          ctx.strokeRect(px, py, CELL_PX, CELL_PX);
        }
      }

      // Hover cell preview footprint when placing or moving
      if (d.hoverCell && (d.mode === 'place' || d.mode === 'move')) {
        const size =
          d.mode === 'place' && d.placingDefId
            ? getGridStructureById(d.placingDefId).size
            : d.selectedItem?.width ?? 1;
        const tx = Math.max(
          d.unlockedBounds.min,
          Math.min(d.unlockedBounds.max - (size - 1), d.hoverCell.cx)
        );
        const ty = Math.max(
          d.unlockedBounds.min,
          Math.min(d.unlockedBounds.max - (size - 1), d.hoverCell.cy)
        );
        const valid = isAreaFree(
          d.gridItems,
          tx,
          ty,
          size as 1 | 2,
          size as 1 | 2,
          d.mode === 'move' ? d.selectedItem?.uid : undefined,
          d.expansionStage
        );
        ctx.fillStyle = valid ? 'rgba(45, 212, 191, 0.28)' : 'rgba(244, 63, 94, 0.28)';
        ctx.strokeStyle = valid ? '#2DD4BF' : '#FB7185';
        ctx.lineWidth = 1.6;
        ctx.fillRect(tx * CELL_PX + 1, ty * CELL_PX + 1, size * CELL_PX - 2, size * CELL_PX - 2);
        ctx.strokeRect(tx * CELL_PX + 1, ty * CELL_PX + 1, size * CELL_PX - 2, size * CELL_PX - 2);
      }

      // Glowing Unlocked Perimeter Frame
      const bMinX = d.unlockedBounds.min * CELL_PX;
      const bMinY = d.unlockedBounds.min * CELL_PX;
      const bSpan = d.unlockedBounds.size * CELL_PX;
      ctx.save();
      ctx.strokeStyle = 'rgba(45, 212, 191, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(bMinX, bMinY, bSpan, bSpan);
      ctx.restore();

      // Expansion Scan Wave Animation (when recently expanded)
      if (scanWaveStartRef.current > 0) {
        const elapsed = (performance.now() - scanWaveStartRef.current) / 950;
        if (elapsed >= 1) {
          scanWaveStartRef.current = 0;
        } else {
          const r = elapsed * (bSpan * 0.78);
          ctx.save();
          ctx.strokeStyle = `rgba(45, 212, 191, ${0.85 * (1 - elapsed)})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(WORLD_PX / 2, WORLD_PX / 2, r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Selected Turret / Dome Radius Preview
      if (
        d.selectedItem &&
        d.selectedDef &&
        (d.selectedDef.attackRange || d.selectedDef.id === 'dome_generator')
      ) {
        const radCells =
          d.selectedDef.id === 'dome_generator'
            ? d.selectedItem.specId === 'b'
              ? 3.3
              : 2.6
            : d.selectedDef.attackRange ?? 3.5;
        const rPx = radCells * CELL_PX;
        const rcx = (d.selectedItem.x + d.selectedItem.width / 2) * CELL_PX;
        const rcy = (d.selectedItem.y + d.selectedItem.height / 2) * CELL_PX;
        ctx.save();
        ctx.fillStyle = `${d.selectedDef.accent}14`;
        ctx.strokeStyle = `${d.selectedDef.accent}88`;
        ctx.lineWidth = 1.3;
        ctx.setLineDash([5, 3]);
        ctx.beginPath();
        ctx.arc(rcx, rcy, rPx, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Draw Placed Structures via 2.5D Renderer
      for (const item of d.gridItems) {
        const px = item.x * CELL_PX;
        const py = item.y * CELL_PX;
        const pw = item.width * CELL_PX;
        const ph = item.height * CELL_PX;
        const isWall = item.defId === 'energy_wall';
        const oc = isItemOverclocked(item, d.now);
        const isSel = d.selectedUid === item.uid;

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
          selected: isSel,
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

        // Compact level badge on non-wall buildings
        if (!isWall) {
          const bx = px + pw - 11;
          const by = py + ph - 9.5;
          ctx.fillStyle = 'rgba(4, 8, 16, 0.88)';
          ctx.fillRect(bx, by, 10, 8.5);
          ctx.fillStyle = item.specId ? '#FDA4AF' : '#E2E8F0';
          ctx.font = '700 7px ui-monospace, SFMono-Regular, monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(item.level), bx + 5, by + 4.6);
        }
      }

      ctx.restore();

      // Subtle Locked Perimeter label if not fully expanded
      if (d.expansionStage < 4) {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
        ctx.font = '600 9px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(
          `Закрытый периметр · открыто ${currentStageDef.label}`,
          8,
          7
        );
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

  // Inspector computations for selected item
  const renderInspector = () => {
    if (mode === 'place' && placingDefId) {
      const pDef = getGridStructureById(placingDefId);
      const count = countsByDef[placingDefId] || 0;
      const maxCount = getStructureMaxCount(placingDefId, ccLevel, expansionStage);
      return (
        <div className="rounded-xl border border-teal-400/50 bg-[#0D1628] p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-bold text-teal-300">
                {placingDefId === 'energy_wall'
                  ? 'Быстрая прокладка стен — тапайте или ведите по клеткам'
                  : `Размещение: ${pDef.name}`}
              </div>
              <div className="mt-0.5 font-mono-num text-[11px] text-slate-400">
                Построено {count}/{maxCount} · Цена {pDef.baseAlloyCost} Сплава,{' '}
                {pDef.baseCrystalCost} крист.
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                soundEngine.uiClick();
                setMode('inspect');
                setPlacingDefId(null);
                setHoverCell(null);
              }}
              className="shrink-0 rounded-lg bg-teal-400 px-3 py-1.5 text-xs font-bold text-slate-950 whitespace-nowrap"
            >
              Готово
            </button>
          </div>
        </div>
      );
    }

    if (mode === 'move' && selectedDef) {
      return (
        <div className="rounded-xl border border-sky-400/50 bg-[#0D1628] p-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-sky-300">
                Перемещение: {selectedDef.name}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-400">
                Тапните по любой подсвеченной клетке открытого периметра ({currentStageDef.label}).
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
        </div>
      );
    }

    if (!selectedItem || !selectedDef) {
      return (
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3 text-center text-xs text-slate-400">
          Тапните по любой постройке на сетке {currentStageDef.label}, чтобы улучшить, переместить
          или разогнать её.
        </div>
      );
    }

    const isMax = selectedItem.level >= selectedDef.maxLevel;
    const upCost = getGridUpgradeCost(selectedDef, selectedItem.level);
    const needsCc = selectedDef.id !== 'command_center' && selectedItem.level >= ccLevel;
    const needsEnergy =
      selectedDef.energyPerLevel > 0 && energyStats.free < selectedDef.energyPerLevel;
    const canAffordUpgrade =
      progress.alloy >= upCost.alloy &&
      progress.crystals >= upCost.crystals &&
      (progress.plasma || 0) >= upCost.plasma;
    const canUpgrade = !isMax && !needsCc && !needsEnergy && canAffordUpgrade;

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

    const currentHp = selectedDef.hpBase + (selectedItem.level - 1) * selectedDef.hpPerLevel;

    return (
      <div
        className="rounded-xl border bg-slate-900/80 p-3.5"
        style={{ borderColor: `${selectedDef.accent}44` }}
      >
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex min-w-0 items-start gap-2.5">
            <StructureThumb defId={selectedDef.id} size={40} level={selectedItem.level} />
            <div className="min-w-0">
              <div
                className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium"
                style={{ color: selectedDef.accent }}
              >
                <span>{selectedDef.role}</span>
                {overclocked && (
                  <span className="font-mono-num text-amber-300">
                    · Разгон {formatDurationShort(ocRemSec)}
                  </span>
                )}
              </div>
              <h3 className="font-display mt-0.5 text-sm font-bold text-slate-100">
                {selectedDef.name}
              </h3>
            </div>
          </div>
          <div className="shrink-0 text-right font-mono-num">
            <div className="text-xs font-bold text-slate-100">
              Ур. {selectedItem.level}/{selectedDef.maxLevel}
            </div>
            <div className="text-[10px] text-slate-400">{currentHp} ОЗ</div>
          </div>
        </div>

        <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{selectedDef.description}</p>

        {activeSpec && (
          <div className="mt-2 rounded-lg border border-rose-500/35 bg-rose-500/10 px-2.5 py-1.5 text-[11px]">
            <span className="font-semibold text-rose-300">Спец.: {activeSpec.name}</span>
            <span className="text-slate-300"> — {activeSpec.effectSummary}</span>
          </div>
        )}

        {selectedDef.id === 'plasma_synthesizer' && (
          <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg border border-sky-500/30 bg-sky-500/10 px-2.5 py-2">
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
          <div className="mt-2.5 flex gap-2">
            <button
              type="button"
              onClick={() => {
                soundEngine.uiClick();
                if (selectedDef.id === 'synthesis_lab') onOpenLabTab();
                else onOpenWorkshopTab();
              }}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950/80 py-1.5 text-xs font-semibold text-teal-300 hover:border-teal-400/60"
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
          </div>
        )}

        {!isMax && (
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/90 pt-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-2.5 font-mono-num">
              <span className={progress.alloy >= upCost.alloy ? 'text-amber-300' : 'text-rose-400'}>
                Сплав {upCost.alloy}
              </span>
              <span
                className={progress.crystals >= upCost.crystals ? 'text-cyan-300' : 'text-rose-400'}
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
            </div>
            {(needsCc || needsEnergy) && (
              <span className="text-[10px] text-rose-300">
                {needsCc
                  ? `Нужен Штаб ур.${selectedItem.level + 1}`
                  : `Нужно ${selectedDef.energyPerLevel} МВт`}
              </span>
            )}
          </div>
        )}

        <div className="mt-2.5 grid grid-cols-4 gap-1.5">
          <button
            type="button"
            disabled={!canUpgrade}
            onClick={() => {
              soundEngine.upgradePick();
              onUpgradeStructure(selectedItem.uid);
            }}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-lg py-2 text-[10px] font-semibold transition-all ${
              isMax
                ? 'bg-slate-800/60 text-slate-500 cursor-default'
                : canUpgrade
                  ? 'bg-teal-400 text-slate-950 active:scale-95'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
            }`}
          >
            <ArrowUpCircle className="h-3.5 w-3.5" />
            <span>{isMax ? 'Макс.' : 'Улучшить'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.uiClick();
              setMode('move');
            }}
            className="flex flex-col items-center justify-center gap-0.5 rounded-lg border border-slate-700 bg-slate-950 py-2 text-[10px] font-semibold text-slate-200 hover:border-sky-400/50 active:scale-95"
          >
            <Move className="h-3.5 w-3.5 text-sky-300" />
            <span>Переместить</span>
          </button>

          <button
            type="button"
            disabled={!canOverclock}
            onClick={() => {
              soundEngine.skillCoreOvercharge();
              onOverclockStructure(selectedItem.uid);
            }}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-lg border py-2 text-[10px] font-semibold transition-all ${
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
              className="flex flex-col items-center justify-center gap-0.5 rounded-lg border border-rose-500/60 bg-rose-500/15 py-2 text-[10px] font-semibold text-rose-200 active:scale-95"
            >
              <Flame className="h-3.5 w-3.5" />
              <span>Спец. (5+)</span>
            </button>
          ) : canDemolish ? (
            <button
              type="button"
              onClick={() => {
                soundEngine.uiClick();
                onRemoveStructure(selectedItem.uid);
                setSelectedUid(ccItem?.uid ?? null);
              }}
              className="flex flex-col items-center justify-center gap-0.5 rounded-lg border border-slate-800 bg-slate-950 py-2 text-[10px] font-semibold text-rose-300 hover:border-rose-500/50 active:scale-95"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Снести</span>
            </button>
          ) : (
            <div className="flex flex-col items-center justify-center gap-0.5 rounded-lg border border-slate-800/60 bg-slate-950/50 py-2 text-[10px] text-slate-500">
              <Lock className="h-3.5 w-3.5" />
              <span>{selectedItem.specId ? 'Спец. OK' : 'С 5 ур.'}</span>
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
    <div className="space-y-3">
      {/* 4-Step Guided Onboarding Banner (shows until all 4 steps claimed) */}
      {activeOnboarding && (
        <div className="rounded-xl border border-teal-500/35 bg-[#0A1826] p-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2 font-mono-num text-[10px] font-bold text-teal-300">
                <span>
                  ИНСТРУКТАЖ АРХИТЕКТОРА · ШАГ {activeOnboarding.task.step}/4 ({claimedOnboardingCount}/4)
                </span>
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
                      setPlacingDefId(sid);
                      setMode('place');
                      return;
                    }
                    setBuildCategory(def.category);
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

      {/* Grid Action Toolbar */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 font-mono-num text-xs">
          <span
            className={`flex items-center gap-1 font-semibold ${
              energyStats.free <= 1 ? 'text-rose-300' : 'text-sky-300'
            }`}
          >
            <Zap className="h-3.5 w-3.5" />
            {energyStats.used}/{energyStats.produced} МВт
          </span>
          <span className="text-slate-600">·</span>
          <span className="text-teal-300">{currentStageDef.label}</span>
          <span className="text-slate-600">·</span>
          <span className="text-slate-400">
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
              setMode('inspect');
              setPlacingDefId(null);
              setBuildModalOpen(true);
            }}
            className="flex items-center gap-1 rounded-lg bg-teal-400 px-3 py-1.5 text-xs font-bold text-slate-950 whitespace-nowrap active:scale-95"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Построить</span>
          </button>
        </div>
      </div>

      {/* Offline Pending Production Summary Strip */}
      {(yields.alloy.perHour > 0 || yields.plasma.perHour > 0 || yields.nanites.perHour > 0) && (
        <div className="flex items-center justify-between rounded-lg border border-slate-800/90 bg-slate-900/55 px-3 py-1.5 font-mono-num text-[10.5px]">
          <span className="text-amber-300">
            Сплав: {yields.alloy.pending}/{yields.alloy.cap} (+{yields.alloy.perHour}/ч)
          </span>
          {yields.plasma.perHour > 0 && (
            <span className="text-sky-300">
              Плазма: {yields.plasma.pending}/{yields.plasma.cap}
            </span>
          )}
          {yields.nanites.perHour > 0 && (
            <span className="text-emerald-300">
              Наниты: {yields.nanites.pending}/{yields.nanites.cap}
            </span>
          )}
        </div>
      )}

      {/* Interactive 16x16 Canvas Base Grid + Camera Controls */}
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
              <span>Центрировать</span>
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

        <canvas
          ref={canvasRef}
          onWheel={(e) => {
            e.preventDefault();
            applyZoom(zoom + (e.deltaY < 0 ? 0.15 : -0.15));
          }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            const cell = getCellFromClient(e.clientX, e.clientY);
            setHoverCell(cell);
            const isWallPaint = mode === 'place' && placingDefId === 'energy_wall';
            dragStateRef.current = {
              active: true,
              pointerId: e.pointerId,
              startClientX: e.clientX,
              startClientY: e.clientY,
              startPanX: pan.x,
              startPanY: pan.y,
              moved: false,
              paintingWalls: isWallPaint,
              lastPaintedCell: isWallPaint && cell ? `${cell.cx},${cell.cy}` : null,
            };
            if (isWallPaint && cell) {
              handleCellAction(cell.cx, cell.cy);
            }
          }}
          onPointerMove={(e) => {
            const cell = getCellFromClient(e.clientX, e.clientY);
            setHoverCell(cell);
            const ds = dragStateRef.current;
            if (!ds.active || ds.pointerId !== e.pointerId) return;

            if (ds.paintingWalls && mode === 'place' && placingDefId === 'energy_wall') {
              if (!cell) return;
              const key = `${cell.cx},${cell.cy}`;
              if (ds.lastPaintedCell !== key) {
                ds.lastPaintedCell = key;
                handleCellAction(cell.cx, cell.cy);
              }
              return;
            }

            const dx = e.clientX - ds.startClientX;
            const dy = e.clientY - ds.startClientY;
            if (Math.hypot(dx, dy) > 6) {
              ds.moved = true;
              const rect = e.currentTarget.getBoundingClientRect();
              const scale = rect.width > 0 ? WORLD_PX / rect.width : 1;
              setPan(clampPan(ds.startPanX + dx * scale, ds.startPanY + dy * scale, zoom));
            }
          }}
          onPointerUp={(e) => {
            const ds = dragStateRef.current;
            if (!ds.active || ds.pointerId !== e.pointerId) return;
            if (!ds.moved && !ds.paintingWalls) {
              const cell = getCellFromClient(e.clientX, e.clientY);
              if (cell) handleCellAction(cell.cx, cell.cy);
            }
            ds.active = false;
            ds.paintingWalls = false;
            ds.lastPaintedCell = null;
          }}
          onPointerCancel={() => {
            dragStateRef.current.active = false;
            dragStateRef.current.paintingWalls = false;
            dragStateRef.current.lastPaintedCell = null;
          }}
          onPointerLeave={() => {
            setHoverCell(null);
          }}
          className="aspect-square w-full cursor-crosshair select-none touch-none rounded-xl border border-slate-800/80 bg-[#050A14]"
        />
      </div>

      {/* Expand Perimeter Strip (when stage < 4) */}
      {nextStageDef && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/65 px-3 py-2.5">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-100">
              <Expand className="h-3.5 w-3.5 text-teal-300" />
              <span>Расширить периметр до {nextStageDef.label}</span>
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

      {/* Bottom Selected Building Inspector / Mode Bar */}
      {renderInspector()}

      {/* Build Catalog Modal */}
      {buildModalOpen && (
        <div
          className="absolute inset-0 z-40 flex items-end justify-center bg-slate-950/80 backdrop-blur-xs"
          onClick={() => setBuildModalOpen(false)}
        >
          <div
            className="flex max-h-[82vh] w-full max-w-[430px] flex-col rounded-t-2xl border-t border-slate-700 bg-[#0B1220] p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="font-display text-sm font-bold text-slate-100">
                  Каталог построек Цитадели
                </h3>
                <p className="text-[11px] text-slate-400">
                  Выберите объект и укажите свободную клетку в зоне {currentStageDef.label}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBuildModalOpen(false)}
                aria-label="Закрыть каталог"
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-800 bg-slate-900 text-slate-400"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mb-3 flex gap-1.5 overflow-x-auto pb-1">
              {GRID_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    soundEngine.uiClick();
                    setBuildCategory(cat.id);
                  }}
                  className={`shrink-0 rounded-lg border px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap ${
                    buildCategory === cat.id
                      ? 'border-teal-400/60 bg-teal-400/15 text-teal-300'
                      : 'border-slate-800 bg-slate-950 text-slate-400'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto custom-scroll pr-0.5">
              {GRID_STRUCTURES.filter(
                (d) => d.category === buildCategory && d.id !== 'command_center'
              ).map((def) => {
                const built = countsByDef[def.id] || 0;
                const maxCount = getStructureMaxCount(def.id, ccLevel, expansionStage);
                const unlockHint = maxCount === 0 ? getStructureUnlockHint(def.id) : null;
                const atLimit = built >= maxCount;
                const needsEnergy =
                  def.energyPerLevel > 0 && energyStats.free < def.energyPerLevel;
                const canAfford =
                  progress.alloy >= def.baseAlloyCost &&
                  progress.crystals >= def.baseCrystalCost;
                const canPlace = !atLimit && !needsEnergy && canAfford;

                return (
                  <div
                    key={def.id}
                    className="rounded-xl border border-slate-800 bg-slate-900/65 p-3"
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex min-w-0 items-start gap-2.5">
                        <StructureThumb defId={def.id} size={38} />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-slate-100">{def.name}</span>
                            <span className="font-mono-num text-[11px] text-slate-400">
                              {built}/{maxCount}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-slate-400">{def.description}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!canPlace}
                        onClick={() => {
                          soundEngine.uiClick();
                          setPlacingDefId(def.id);
                          setMode('place');
                          setBuildModalOpen(false);
                        }}
                        className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap ${
                          canPlace
                            ? 'bg-teal-400 text-slate-950 active:scale-95'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {unlockHint
                          ? 'Закрыто'
                          : atLimit
                            ? 'Лимит'
                            : def.id === 'energy_wall'
                              ? 'Проложить'
                              : 'Выбрать'}
                      </button>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-3 font-mono-num text-[11px]">
                      <span
                        className={
                          progress.alloy >= def.baseAlloyCost ? 'text-amber-300' : 'text-rose-400'
                        }
                      >
                        <Wrench className="mr-1 inline h-3 w-3" />
                        {def.baseAlloyCost}
                      </span>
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
                        <span className="text-rose-300">Мало энергии</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Layout Reset Confirmation Modal */}
      {resetModalOpen && (
        <div
          className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-xs"
          onClick={() => setResetModalOpen(false)}
        >
          <div
            className="w-full max-w-[350px] rounded-2xl border border-rose-500/40 bg-[#0C1322] p-4 shadow-2xl"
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
              и Завод Сплавов ур.1 останутся в центре. Вложенные ресурсы вернутся на склад в полном
              объёме:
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
                  setSelectedUid(ccItem?.uid ?? null);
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
          className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-xs"
          onClick={() => setSpecModalUid(null)}
        >
          <div
            className="w-full max-w-[350px] rounded-2xl border border-rose-500/40 bg-[#0C1322] p-4 shadow-2xl"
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
