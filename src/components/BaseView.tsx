import React, { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  Cpu,
  Database,
  Flame,
  Gem,
  Lock,
  Play,
  Radar,
  Shield,
  Sparkles,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import {
  UNLOCK_BADGES,
  UNLOCK_MESSAGES,
  getFeatureUnlocks,
} from '../data/tutorialConfig';
import {
  BaseHeaderResourceId,
  CONSUMABLES,
  EXPANSION_STAGES,
  EXPEDITIONS,
  EXPEDITION_HANGAR_MAX_LEVEL,
  EXPEDITION_SLOT_UNLOCK_LEVELS,
  RESOURCE_HINTS,
  computeGridResourceYields,
  formatDurationShort,
  getActiveBuildersCount,
  getExpeditionById,
  getExpeditionSlots,
  getGridEnergyStats,
  getGridStructureById,
  getMaxBuilderSlots,
  getResourceStorageCaps,
} from '../data/baseGridConfig';
import {
  CombatBoosterId,
  ConsumableId,
  ExpeditionId,
  GarrisonBranch,
  GridStructureId,
  PlayerProgress,
  SkillId,
  SupportHeroKind,
  TechProtocolId,
} from '../types/game';
import {
  GARRISON_MAX_LEVEL,
  SURPLUS_RECIPES,
  SurplusRecipeId,
  TECH_PROTOCOLS,
  getGarrisonBonuses,
  getGarrisonBranchMeta,
  getGarrisonUpgradeCost,
  getTechProtocolBonuses,
  getTechProtocolUpgradeCost,
} from '../data/resourceSinks';
import {
  BUILDING_MASTERY_CATALOG,
  MASTERY_MAX_DAMAGE_REDUCTION,
  MASTERY_MAX_SKILL_CD_REDUCTION,
  MasteryTier,
  buildMasterySummaryLists,
  computeBuildingMasteryBonuses,
} from '../data/buildingMasteryBuffs';
import { BaseGridView } from './BaseGridView';
import { CombatBoostersPanel } from './CombatBoostersPanel';
import { LabTechTreeView } from './LabTechTreeView';

interface BaseViewProps {
  progress: PlayerProgress;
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
  onUnlockBuildingMastery?: (buildingId: GridStructureId, tier: MasteryTier) => void;
  onCycleTurretPriority: (uid: string) => void;
  onCollectResource: (kind: 'alloy' | 'plasma' | 'nanites' | 'diamonds', uid?: string) => void;
  onCollectAllResources: () => void;
  onConvertAlloyToPlasma: () => void;
  onExpandPerimeter: () => boolean;
  onResetBaseLayout: () => void;
  onClaimOnboarding: (taskId: string) => void;
  onStartExpedition: (expeditionId: ExpeditionId) => void;
  onClaimExpedition: (uid: string) => void;
  onClaimAllExpeditions: () => void;
  onCraftConsumable: (consumableId: ConsumableId) => void;
  onSynthesizeSkill: (skillId: SkillId) => void;
  onUpgradeSkill: (skillId: SkillId) => void;
  onEquipSkill: (skillId: SkillId, targetSlotIndex?: number) => void;
  onSelectSupportHero: (kind: SupportHeroKind | null) => void;
  onConvertSurplus?: (recipeId: SurplusRecipeId, times: 1 | 5) => void;
  onUpgradeTechProtocol?: (protocolId: TechProtocolId) => void;
  onUpgradeGarrison?: (branch: GarrisonBranch) => void;
  onStartBaseSiege: (boosters?: CombatBoosterId[]) => void;
  onSubTabChange?: (tab: 'grid' | 'lab' | 'ops' | 'siege') => void;
  onLockedNotice?: (message: string) => void;
}

export const BaseView: React.FC<BaseViewProps> = ({
  progress,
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
  onCycleTurretPriority,
  onCollectResource,
  onCollectAllResources,
  onConvertAlloyToPlasma,
  onExpandPerimeter,
  onResetBaseLayout,
  onClaimOnboarding,
  onStartExpedition,
  onClaimExpedition,
  onClaimAllExpeditions,
  onCraftConsumable,
  onSynthesizeSkill,
  onUpgradeSkill,
  onEquipSkill,
  onSelectSupportHero,
  onConvertSurplus,
  onUpgradeTechProtocol,
  onUpgradeGarrison,
  onStartBaseSiege,
  onSubTabChange,
  onLockedNotice,
}) => {
  const [subTab, setSubTab] = useState<'grid' | 'lab' | 'ops' | 'siege'>('grid');
  const [labSection, setLabSection] = useState<'convert' | 'protocols' | 'garrison' | 'skills'>('convert');
  const [siegeBoosters, setSiegeBoosters] = useState<CombatBoosterId[]>([]);
  const [activeHintId, setActiveHintId] = useState<BaseHeaderResourceId | 'builders' | null>(null);
  const [masteryModalOpen, setMasteryModalOpen] = useState(false);
  const [now, setNow] = useState<number>(() => Date.now());
  const unlocks = useMemo(() => getFeatureUnlocks(progress), [progress]);

  useEffect(() => {
    onSubTabChange?.(subTab);
  }, [subTab, onSubTabChange]);

  // Guard if player resets progress or replays tutorial while on a locked sub-tab
  useEffect(() => {
    if (subTab === 'siege' && !unlocks.citadelDefenseUnlocked) {
      setSubTab('grid');
    } else if ((subTab === 'lab' || subTab === 'ops') && !unlocks.labCraftExpeditionsUnlocked) {
      setSubTab('grid');
    }
  }, [subTab, unlocks.citadelDefenseUnlocked, unlocks.labCraftExpeditionsUnlocked]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (focusStructureDefId) {
      setSubTab('grid');
    }
  }, [focusStructureDefId]);

  const base = progress.base;
  const gridItems = base.gridItems || [];
  const ccItem = gridItems.find((i) => i.defId === 'command_center');
  const ccLv = ccItem?.level || base.buildings.command_center || 1;
  const expansionStage = Math.max(0, Math.min(4, base.expansionStage ?? 0));
  const perimeterLabel = EXPANSION_STAGES[expansionStage]?.label || '16×16';

  const masteryBonuses = useMemo(
    () => computeBuildingMasteryBonuses(progress.buildingMasteryBuffs),
    [progress.buildingMasteryBuffs]
  );
  const masterySummary = useMemo(
    () => buildMasterySummaryLists(masteryBonuses),
    [masteryBonuses]
  );

  const energyStats = useMemo(
    () => getGridEnergyStats(gridItems, progress.buildingMasteryBuffs),
    [gridItems, progress.buildingMasteryBuffs]
  );
  const yields = useMemo(
    () => computeGridResourceYields(base, now, progress.buildingMasteryBuffs),
    [base, progress.buildingMasteryBuffs, now]
  );
  const storageCaps = useMemo(
    () => getResourceStorageCaps(base, progress.buildingMasteryBuffs),
    [base, progress.buildingMasteryBuffs]
  );

  const maxBuilders = getMaxBuilderSlots(ccLv);
  const activeBuilders = getActiveBuildersCount(gridItems, now);
  const freeBuilders = Math.max(0, maxBuilders - activeBuilders);

  const hangarItem = gridItems.find((i) => i.defId === 'expedition_hangar' && i.level >= 1);
  const hangarLv = hangarItem?.level || 0;
  const expeditionSlots = getExpeditionSlots(hangarLv);

  const workshopItem = gridItems.find((i) => i.defId === 'consumables_workshop' && i.level >= 1);
  const workshopLv = workshopItem?.level || 0;
  const workshopDiscount =
    (workshopItem?.specId === 'a' ? 0.75 : 1.0) * (1 - masteryBonuses.baseConsumableCraftDiscount);

  const readyExpeditionsCount = (base.expeditions || []).filter((e) => e.endsAt <= now).length;

  const defenseStats = useMemo(() => {
    let turrets = 0;
    let walls = 0;
    let traps = 0;
    let totalHp = 0;
    for (const item of gridItems) {
      if (item.level <= 0) continue;
      const def = getGridStructureById(item.defId);
      const hp = def.hpBase + (item.level - 1) * def.hpPerLevel;
      totalHp += hp;
      if (def.isTurret) turrets += 1;
      if (def.isWall) walls += 1;
      if (def.isTrap) traps += 1;
    }
    return { turrets, walls, traps, totalHp };
  }, [gridItems]);

  const activeHint =
    activeHintId && activeHintId !== 'builders'
      ? RESOURCE_HINTS.find((h) => h.id === activeHintId)
      : undefined;

  const earlyRadarLvSum = gridItems
    .filter((i) => i.defId === 'early_warning_radar')
    .reduce((sum, i) => sum + i.level, 0);
  const radarLv = base.buildings.radar_array || 0;
  const radarMult = 1 + radarLv * 0.1 + earlyRadarLvSum * 0.08;
  const expectedAlloy = 32 + base.siegeLevel * 12;
  const expectedTech = Math.round((16 + base.siegeLevel * 7) * radarMult);
  const expectedNanites = 10 + base.siegeLevel * 4;
  const expectedCrystals = 20 + Math.min(60, base.siegeLevel * 5);
  const expectedCores = base.siegeLevel % 3 === 0 ? (base.siegeLevel >= 9 ? 2 : 1) : 0;

  const renderHintMetrics = () => {
    if (!activeHint) return null;
    if (activeHint.id === 'alloy' || activeHint.id === 'plasma' || activeHint.id === 'nanites') {
      const y = yields[activeHint.id];
      const pct = y.cap > 0 ? Math.min(100, Math.round((y.pending / y.cap) * 100)) : 0;
      const inWarehouse =
        activeHint.id === 'alloy'
          ? progress.alloy
          : activeHint.id === 'plasma'
            ? progress.plasma || 0
            : progress.nanites || 0;
      const maxStorage = storageCaps[activeHint.id];
      return (
        <div className="mt-2 space-y-1 border-t border-slate-800/80 pt-1.5 font-mono-num text-[10.5px]">
          <div className="flex items-center justify-between text-slate-300">
            <span>
              На складе: {inWarehouse} / {maxStorage}
            </span>
            <span style={{ color: activeHint.accent }}>
              Добыча: +{y.perHour}/ч
            </span>
          </div>
          <div className="flex items-center justify-between text-slate-400">
            <span>Буфер зданий: {y.pending} / {y.cap}</span>
            <span>{pct}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full transition-all"
              style={{ width: `${pct}%`, backgroundColor: activeHint.accent }}
            />
          </div>
        </div>
      );
    }
    if (activeHint.id === 'energy') {
      const pct = energyStats.produced > 0 ? Math.min(100, Math.round((energyStats.used / energyStats.produced) * 100)) : 100;
      return (
        <div className="mt-2 space-y-1 border-t border-slate-800/80 pt-1.5 font-mono-num text-[10.5px]">
          <div className="flex items-center justify-between text-slate-300">
            <span>Нагрузка: {energyStats.used} / {energyStats.produced} МВт</span>
            <span className={energyStats.free <= 1 ? 'text-rose-300' : 'text-cyan-300'}>
              Свободно: {energyStats.free} МВт
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${pct}%`,
                backgroundColor: energyStats.free <= 1 ? '#FB7185' : '#22D3EE',
              }}
            />
          </div>
        </div>
      );
    }
    const val = activeHint.id === 'techData' ? progress.techData : progress.swarmCores || 0;
    const totalRadarPct = radarLv * 10 + earlyRadarLvSum * 8;
    return (
      <div className="mt-2 flex items-center justify-between border-t border-slate-800/80 pt-1.5 font-mono-num text-[10.5px] text-slate-300">
        <span>Текущий запас на складе: {val}</span>
        {activeHint.id === 'techData' && totalRadarPct > 0 && (
          <span className="text-violet-300">Бонус РЛС: +{totalRadarPct}%</span>
        )}
      </div>
    );
  };

  const alloyRatio = Math.min(1, progress.alloy / Math.max(1, storageCaps.alloy));
  const plasmaRatio = Math.min(1, (progress.plasma || 0) / Math.max(1, storageCaps.plasma));
  const naniteRatio = Math.min(1, (progress.nanites || 0) / Math.max(1, storageCaps.nanites));
  const energyRatio = energyStats.produced > 0 ? Math.min(1, energyStats.used / energyStats.produced) : 1;
  const energyState: 'ok' | 'warn' | 'deficit' =
    energyStats.free <= 0 ? 'deficit' : energyStats.free <= 4 || energyRatio >= 0.8 ? 'warn' : 'ok';
  const energyTextClass =
    energyState === 'deficit'
      ? 'text-rose-400'
      : energyState === 'warn'
        ? 'text-amber-300'
        : 'text-emerald-300';
  const energyBarColor =
    energyState === 'deficit' ? '#FB7185' : energyState === 'warn' ? '#FBBF24' : '#34D399';

  return (
    <div className="relative flex flex-1 min-h-0 flex-col overflow-hidden bg-[#060A13]">
      {/* Compact Glassmorphic Tactical Top HUD */}
      <div className="relative z-20 shrink-0 border-b border-white/10 bg-slate-900/80 px-2.5 pb-1.5 pt-2 backdrop-blur-md">
        {/* Row 1: HQ Level + Builders Indicator + Secondary Currencies (Tech Data / Swarm Cores) */}
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-display text-xs font-bold tracking-tight text-slate-100 whitespace-nowrap">
              Штаб Ур.{ccLv}
            </span>
            <span className="font-mono-num text-[10px] text-slate-400 whitespace-nowrap hidden sm:inline">
              {perimeterLabel}
            </span>
            <button
              type="button"
              onClick={() => {
                soundEngine.uiClick();
                setActiveHintId((v) => (v === 'builders' ? null : 'builders'));
              }}
              className={`flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono-num text-[10px] font-bold transition-colors whitespace-nowrap ${
                activeHintId === 'builders'
                  ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-200'
                  : freeBuilders === 0
                    ? 'border-amber-400/50 bg-amber-500/15 text-amber-300'
                    : 'border-white/10 bg-slate-950/60 text-cyan-300 hover:bg-slate-800/80'
              }`}
              title="Свободные дроны-строители"
            >
              <Wrench className="h-2.5 w-2.5 shrink-0" />
              <span>
                Строители: {freeBuilders}/{maxBuilders}
              </span>
            </button>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                soundEngine.uiClick();
                setActiveHintId(null);
                setMasteryModalOpen(true);
              }}
              className={`flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono-num text-[10px] font-semibold transition-colors whitespace-nowrap ${
                masteryBonuses.unlockedCount > 0
                  ? 'border-amber-400/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                  : 'border-white/10 bg-slate-950/60 text-slate-300 hover:bg-slate-800/80'
              }`}
              title="Сводка постоянных бонусов мастерства зданий"
            >
              <Sparkles className="h-2.5 w-2.5 shrink-0 text-amber-300" />
              <span>Бонусы</span>
              {masteryBonuses.unlockedCount > 0 && (
                <span className="rounded bg-amber-400/20 px-1 text-[9.5px] font-bold text-amber-200">
                  {masteryBonuses.unlockedCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.uiClick();
                setActiveHintId((v) => (v === 'techData' ? null : 'techData'));
              }}
              className={`flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono-num text-[10px] font-semibold transition-colors ${
                activeHintId === 'techData'
                  ? 'border-violet-400/60 bg-violet-500/20 text-violet-200'
                  : 'border-white/10 bg-slate-950/60 text-violet-300 hover:bg-slate-800/80'
              }`}
              title="Техданные"
            >
              <Database className="h-2.5 w-2.5 shrink-0" />
              <span>{progress.techData}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.uiClick();
                setActiveHintId((v) => (v === 'swarmCores' ? null : 'swarmCores'));
              }}
              className={`flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono-num text-[10px] font-semibold transition-colors ${
                activeHintId === 'swarmCores'
                  ? 'border-rose-400/60 bg-rose-500/20 text-rose-200'
                  : 'border-white/10 bg-slate-950/60 text-rose-300 hover:bg-slate-800/80'
              }`}
              title="Ядра Роя"
            >
              <Flame className="h-2.5 w-2.5 shrink-0" />
              <span>{progress.swarmCores || 0}</span>
            </button>
          </div>
        </div>

        {/* Row 2: Compact 4-Column Main Resources with Storage Fill Bars & Color-Coded Energy */}
        <div className="mt-1.5 grid grid-cols-4 gap-1.5">
          {/* Alloy */}
          <button
            type="button"
            onClick={() => {
              soundEngine.uiClick();
              setActiveHintId((v) => (v === 'alloy' ? null : 'alloy'));
            }}
            className={`rounded-lg border px-1.5 py-1 text-left transition-colors ${
              activeHintId === 'alloy'
                ? 'border-amber-400/60 bg-amber-500/15'
                : 'border-white/10 bg-slate-950/65 hover:bg-slate-800/60'
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <Wrench className="h-3 w-3 shrink-0 text-amber-400" />
              <span className="font-mono-num text-[11px] font-bold text-slate-100 truncate">
                {progress.alloy}
              </span>
            </div>
            <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${Math.max(4, Math.round(alloyRatio * 100))}%`,
                  backgroundColor: alloyRatio >= 0.92 ? '#FB7185' : '#F59E0B',
                }}
              />
            </div>
          </button>

          {/* Plasma */}
          <button
            type="button"
            onClick={() => {
              soundEngine.uiClick();
              setActiveHintId((v) => (v === 'plasma' ? null : 'plasma'));
            }}
            className={`rounded-lg border px-1.5 py-1 text-left transition-colors ${
              activeHintId === 'plasma'
                ? 'border-purple-400/60 bg-purple-500/15'
                : 'border-white/10 bg-slate-950/65 hover:bg-slate-800/60'
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <Zap className="h-3 w-3 shrink-0 text-purple-400" />
              <span className="font-mono-num text-[11px] font-bold text-slate-100 truncate">
                {progress.plasma || 0}
              </span>
            </div>
            <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${Math.max(4, Math.round(plasmaRatio * 100))}%`,
                  backgroundColor: plasmaRatio >= 0.92 ? '#FB7185' : '#C084FC',
                }}
              />
            </div>
          </button>

          {/* Nanites */}
          <button
            type="button"
            onClick={() => {
              soundEngine.uiClick();
              setActiveHintId((v) => (v === 'nanites' ? null : 'nanites'));
            }}
            className={`rounded-lg border px-1.5 py-1 text-left transition-colors ${
              activeHintId === 'nanites'
                ? 'border-emerald-400/60 bg-emerald-500/15'
                : 'border-white/10 bg-slate-950/65 hover:bg-slate-800/60'
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <Cpu className="h-3 w-3 shrink-0 text-emerald-400" />
              <span className="font-mono-num text-[11px] font-bold text-slate-100 truncate">
                {progress.nanites || 0}
              </span>
            </div>
            <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${Math.max(4, Math.round(naniteRatio * 100))}%`,
                  backgroundColor: naniteRatio >= 0.92 ? '#FB7185' : '#34D399',
                }}
              />
            </div>
          </button>

          {/* Color-Coded Energy (MW) */}
          <button
            type="button"
            onClick={() => {
              soundEngine.uiClick();
              setActiveHintId((v) => (v === 'energy' ? null : 'energy'));
            }}
            className={`rounded-lg border px-1.5 py-1 text-left transition-colors ${
              activeHintId === 'energy'
                ? 'border-cyan-400/60 bg-cyan-500/15'
                : energyState === 'deficit'
                  ? 'border-rose-500/50 bg-rose-950/40'
                  : 'border-white/10 bg-slate-950/65 hover:bg-slate-800/60'
            }`}
          >
            <div className="flex items-center justify-between gap-0.5">
              <span className="text-[9px] font-bold text-slate-400">МВт</span>
              <span className={`font-mono-num text-[10.5px] font-bold truncate ${energyTextClass}`}>
                {energyStats.used}/{energyStats.produced}
              </span>
            </div>
            <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${Math.max(4, Math.round(energyRatio * 100))}%`,
                  backgroundColor: energyBarColor,
                }}
              />
            </div>
          </button>
        </div>

        {/* Row 3: Slim 4-Tab Sub-Navigation */}
        <div className="mt-1.5 grid grid-cols-4 gap-1 rounded-lg border border-white/10 bg-slate-950/70 p-0.5">
          <button
            type="button"
            onClick={() => {
              soundEngine.uiClick();
              setSubTab('grid');
            }}
            data-tutorial-target="base-tab-grid"
            className={`flex items-center justify-center gap-1 rounded-md py-1.5 text-[11px] font-semibold whitespace-nowrap transition-colors ${
              subTab === 'grid'
                ? 'bg-slate-800 text-cyan-300 shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <span>Сетка</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.uiClick();
              if (!unlocks.labCraftExpeditionsUnlocked) {
                onLockedNotice?.(UNLOCK_MESSAGES.labCraftExpeditions);
                return;
              }
              setSubTab('lab');
            }}
            className={`flex items-center justify-center gap-1 rounded-md py-1.5 text-[11px] font-semibold whitespace-nowrap transition-colors ${
              !unlocks.labCraftExpeditionsUnlocked
                ? 'text-slate-500 opacity-75'
                : subTab === 'lab'
                  ? 'bg-slate-800 text-violet-300 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
            }`}
            title={!unlocks.labCraftExpeditionsUnlocked ? UNLOCK_BADGES.labCraftExpeditions : undefined}
          >
            {!unlocks.labCraftExpeditionsUnlocked && <Lock className="h-3 w-3 shrink-0" />}
            <span>Синтез</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.uiClick();
              if (!unlocks.labCraftExpeditionsUnlocked) {
                onLockedNotice?.(UNLOCK_MESSAGES.labCraftExpeditions);
                return;
              }
              setSubTab('ops');
            }}
            className={`flex items-center justify-center gap-1 rounded-md py-1.5 text-[11px] font-semibold whitespace-nowrap transition-colors ${
              !unlocks.labCraftExpeditionsUnlocked
                ? 'text-slate-500 opacity-75'
                : subTab === 'ops'
                  ? 'bg-slate-800 text-amber-300 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
            }`}
            title={!unlocks.labCraftExpeditionsUnlocked ? UNLOCK_BADGES.labCraftExpeditions : undefined}
          >
            {!unlocks.labCraftExpeditionsUnlocked && <Lock className="h-3 w-3 shrink-0" />}
            <span>Дроны</span>
            {unlocks.labCraftExpeditionsUnlocked && readyExpeditionsCount > 0 && (
              <span className="rounded bg-amber-400 px-1 font-mono-num text-[9px] font-bold text-slate-950">
                {readyExpeditionsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            data-tutorial-target="base-tab-siege"
            onClick={() => {
              soundEngine.uiClick();
              if (!unlocks.citadelDefenseUnlocked) {
                onLockedNotice?.(UNLOCK_MESSAGES.citadelDefense);
                return;
              }
              setSubTab('siege');
            }}
            className={`flex items-center justify-center gap-1 rounded-md py-1.5 text-[11px] font-semibold whitespace-nowrap transition-colors ${
              !unlocks.citadelDefenseUnlocked
                ? 'text-slate-500 opacity-75'
                : subTab === 'siege'
                  ? 'bg-slate-800 text-rose-300 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
            }`}
            title={!unlocks.citadelDefenseUnlocked ? UNLOCK_BADGES.citadelDefense : undefined}
          >
            {!unlocks.citadelDefenseUnlocked && <Lock className="h-3 w-3 shrink-0" />}
            <span>Оборона</span>
          </button>
        </div>

        {/* Floating Interactive Builders Tooltip */}
        {activeHintId === 'builders' && (
          <div className="absolute left-2.5 right-2.5 top-full z-30 mt-1.5 rounded-xl border border-cyan-400/45 bg-slate-900/95 px-3 py-2.5 text-[11px] shadow-2xl backdrop-blur-md">
            <div className="flex items-center justify-between">
              <span className="font-display text-xs font-bold text-cyan-300">
                Дроны-строители ({freeBuilders}/{maxBuilders})
              </span>
              <button
                type="button"
                onClick={() => setActiveHintId(null)}
                className="text-[10.5px] font-semibold text-slate-400 hover:text-slate-100"
              >
                Закрыть
              </button>
            </div>
            <div className="mt-1 text-slate-300">
              Свободно: <span className="font-mono-num font-bold text-cyan-200">{freeBuilders}</span> • В работе:{' '}
              <span className="font-mono-num font-bold text-amber-300">{activeBuilders}</span>. Стены и ловушки возводятся мгновенно без строителей.
            </div>
            <div className="mt-1 text-slate-400">
              {maxBuilders < 3
                ? 'Улучшите Командный Центр до Ур. 5, чтобы открыть 3-го строителя (4-й на Ур. 10).'
                : maxBuilders < 4
                  ? 'Улучшите Командный Центр до Ур. 10, чтобы открыть 4-го строителя.'
                  : 'Максимальное число дронов-строителей активно (4/4).'}
            </div>
          </div>
        )}

        {/* Floating Interactive Resource Tooltip Overlay (never shrinks canvas) */}
        {activeHint && (
          <div
            className="absolute left-2.5 right-2.5 top-full z-30 mt-1.5 rounded-xl border bg-slate-900/95 px-3 py-2.5 text-[11px] shadow-2xl backdrop-blur-md"
            style={{ borderColor: `${activeHint.accent}66` }}
          >
            <div className="flex items-center justify-between">
              <span className="font-display text-xs font-bold" style={{ color: activeHint.accent }}>
                {activeHint.name}
              </span>
              <button
                type="button"
                onClick={() => setActiveHintId(null)}
                className="text-[10.5px] font-semibold text-slate-400 hover:text-slate-100"
              >
                Закрыть
              </button>
            </div>
            <div className="mt-1 text-slate-300">
              <span className="text-slate-400">Где добыть:</span> {activeHint.source}
            </div>
            <div className="mt-0.5 text-slate-300">
              <span className="text-slate-400">Зачем нужен:</span> {activeHint.usage}
            </div>
            {renderHintMetrics()}
          </div>
        )}
      </div>

      {/* TAB 1: FULL-VIEWPORT 2.5D BASE GRID */}
      {subTab === 'grid' && (
        <div className="relative flex flex-1 min-h-0 flex-col overflow-hidden">
          <BaseGridView
            progress={progress}
            now={now}
            focusStructureDefId={focusStructureDefId}
            onConsumeFocusStructure={onConsumeFocusStructure}
            onPlaceStructure={onPlaceStructure}
            onMoveStructure={onMoveStructure}
            onUpgradeStructure={onUpgradeStructure}
            onUpgradeAllWallsOfLevel={onUpgradeAllWallsOfLevel}
            onSpeedupStructure={onSpeedupStructure}
            onPlasmaBoostStructure={onPlasmaBoostStructure}
            onCancelStructure={onCancelStructure}
            onRemoveStructure={onRemoveStructure}
            onSpecializeStructure={onSpecializeStructure}
            onUnlockBuildingMastery={onUnlockBuildingMastery}
            onOpenMasterySummary={() => setMasteryModalOpen(true)}
            onCycleTurretPriority={onCycleTurretPriority}
            onCollectResource={onCollectResource}
            onCollectAllResources={onCollectAllResources}
            onConvertAlloyToPlasma={onConvertAlloyToPlasma}
            onExpandPerimeter={onExpandPerimeter}
            onResetBaseLayout={onResetBaseLayout}
            onClaimOnboarding={onClaimOnboarding}
            onOpenLabTab={() => {
              if (!unlocks.labCraftExpeditionsUnlocked) {
                onLockedNotice?.(UNLOCK_MESSAGES.labCraftExpeditions);
                return;
              }
              setSubTab('lab');
            }}
            onOpenWorkshopTab={() => {
              if (!unlocks.labCraftExpeditionsUnlocked) {
                onLockedNotice?.(UNLOCK_MESSAGES.labCraftExpeditions);
                return;
              }
              setSubTab('ops');
            }}
            onSelectSupportHero={onSelectSupportHero}
            onStartBaseSiege={() => {
              if (!unlocks.citadelDefenseUnlocked) {
                onLockedNotice?.(UNLOCK_MESSAGES.citadelDefense);
                return;
              }
              onStartBaseSiege();
            }}
            citadelDefenseUnlocked={unlocks.citadelDefenseUnlocked}
            citadelDefenseLockBadge={UNLOCK_BADGES.citadelDefense}
          />
        </div>
      )}

      {/* TABS 2-4: SCROLLABLE PANEL CONTENT */}
      {subTab !== 'grid' && (
        <div className="flex-1 min-h-0 overflow-y-auto custom-scroll px-3.5 pb-6 pt-3">
          {/* TAB 2: COMPACT SYNTHESIS HUB (Переработка | Протоколы | Гарнизон | Навыки) */}
          {subTab === 'lab' && (() => {
            const techBonuses = getTechProtocolBonuses(progress.techProtocols);
            const gb = getGarrisonBonuses(progress.garrison);
            return (
              <div className="space-y-3">
                {/* Compact Resource Strip + Sub-Tabs */}
                <div className="rounded-xl border border-slate-800/90 bg-slate-900/80 p-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800/80">
                    <span className="font-display text-xs font-bold text-slate-200">
                      Центр Синтеза
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5 font-mono-num text-[11px] font-semibold">
                      <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-emerald-300 border border-emerald-400/30">
                        🧬 {(progress.nanites || 0).toLocaleString('ru-RU')} Нанитов
                      </span>
                      <span className="rounded bg-violet-500/15 px-1.5 py-0.5 text-violet-300 border border-violet-400/25">
                        🔷 {progress.techData.toLocaleString('ru-RU')} Техноданных
                      </span>
                      <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-rose-300">
                        🔥 {(progress.swarmCores || 0).toLocaleString('ru-RU')} Ядер
                      </span>
                    </div>
                  </div>

                  <div className="mt-2 grid grid-cols-4 gap-1 rounded-lg bg-slate-950/90 p-1">
                    {(
                      [
                        { id: 'convert', label: 'Переработка', activeClass: 'bg-sky-500/20 text-sky-200 border-sky-400/40' },
                        { id: 'protocols', label: 'Протоколы', activeClass: 'bg-violet-500/20 text-violet-200 border-violet-400/40' },
                        { id: 'garrison', label: 'Гарнизон', activeClass: 'bg-amber-500/20 text-amber-200 border-amber-400/40' },
                        { id: 'skills', label: 'Навыки', activeClass: 'bg-teal-500/20 text-teal-200 border-teal-400/40' },
                      ] as const
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          soundEngine.uiClick();
                          setLabSection(t.id);
                        }}
                        className={`rounded-md border px-1.5 py-1.5 text-[11px] font-bold transition-colors whitespace-nowrap ${
                          labSection === t.id
                            ? t.activeClass
                            : 'border-transparent text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* SUBTAB 1: ПЕРЕРАБОТКА ИЗБЫТКОВ */}
                {labSection === 'convert' && onConvertSurplus && (
                  <section className="rounded-xl border border-sky-500/30 bg-slate-900/70 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3 className="font-display text-sm font-bold text-slate-100">
                          Переработка избытков
                        </h3>
                        <p className="text-[11px] text-slate-400">
                          Мгновенный обмен Сплава, Плазмы, Техноданных и Нанитов без строителей
                        </p>
                      </div>
                      <Zap className="h-4 w-4 shrink-0 text-sky-300" />
                    </div>

                    <div className="mt-3 space-y-2">
                      {SURPLUS_RECIPES.map((rec) => {
                        const nanitesBal = progress.nanites || 0;
                        const can1 =
                          progress.alloy >= rec.costAlloy &&
                          (progress.plasma || 0) >= rec.costPlasma &&
                          progress.techData >= rec.costTechData &&
                          nanitesBal >= rec.costNanites;
                        const can5 =
                          progress.alloy >= rec.costAlloy * 5 &&
                          (progress.plasma || 0) >= rec.costPlasma * 5 &&
                          progress.techData >= rec.costTechData * 5 &&
                          nanitesBal >= rec.costNanites * 5;
                        const isNaniteRecipe = rec.costNanites > 0;
                        return (
                          <div
                            key={rec.id}
                            className={`flex flex-col gap-2 rounded-lg border p-2.5 sm:flex-row sm:items-center sm:justify-between ${
                              isNaniteRecipe
                                ? 'border-emerald-500/35 bg-emerald-950/20'
                                : 'border-slate-800/90 bg-slate-950/70'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-xs font-bold" style={{ color: rec.accent }}>
                                  → {rec.rewardLabel}
                                </span>
                                {isNaniteRecipe && (
                                  <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9.5px] font-bold text-emerald-300 border border-emerald-400/25">
                                    Нано-слив
                                  </span>
                                )}
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-2 font-mono-num text-[11px]">
                                {rec.costAlloy > 0 && (
                                  <span
                                    className={
                                      progress.alloy >= rec.costAlloy
                                        ? 'text-amber-300'
                                        : 'font-bold text-rose-400'
                                    }
                                  >
                                    ⚙ {rec.costAlloy.toLocaleString('ru-RU')} Сплава
                                  </span>
                                )}
                                {rec.costPlasma > 0 && (
                                  <span
                                    className={
                                      (progress.plasma || 0) >= rec.costPlasma
                                        ? 'text-sky-300'
                                        : 'font-bold text-rose-400'
                                    }
                                  >
                                    ⚡ {rec.costPlasma.toLocaleString('ru-RU')} Плазмы
                                  </span>
                                )}
                                {rec.costTechData > 0 && (
                                  <span
                                    className={
                                      progress.techData >= rec.costTechData
                                        ? 'text-violet-300'
                                        : 'font-bold text-rose-400'
                                    }
                                  >
                                    🔷 {rec.costTechData.toLocaleString('ru-RU')} Техноданных
                                  </span>
                                )}
                                {rec.costNanites > 0 && (
                                  <span
                                    className={
                                      nanitesBal >= rec.costNanites
                                        ? 'text-emerald-300'
                                        : 'font-bold text-rose-400'
                                    }
                                  >
                                    🧬 {rec.costNanites.toLocaleString('ru-RU')} Нанитов
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="flex shrink-0 items-center gap-1.5">
                              <button
                                type="button"
                                disabled={!can1}
                                onClick={() => {
                                  soundEngine.upgradePick();
                                  onConvertSurplus(rec.id, 1);
                                }}
                                className={`rounded-lg px-2.5 py-1.5 font-mono-num text-xs font-bold transition-transform ${
                                  can1
                                    ? isNaniteRecipe
                                      ? 'bg-emerald-400 text-slate-950 active:scale-95'
                                      : 'bg-teal-400 text-slate-950 active:scale-95'
                                    : 'cursor-not-allowed bg-slate-800 text-slate-500'
                                }`}
                              >
                                ×1
                              </button>
                              <button
                                type="button"
                                disabled={!can5}
                                onClick={() => {
                                  soundEngine.victory();
                                  onConvertSurplus(rec.id, 5);
                                }}
                                className={`rounded-lg px-2.5 py-1.5 font-mono-num text-xs font-bold transition-transform ${
                                  can5
                                    ? 'bg-amber-400 text-slate-950 active:scale-95'
                                    : 'cursor-not-allowed bg-slate-800 text-slate-500'
                                }`}
                              >
                                ×5
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}

                {/* SUBTAB 2: ТЕХНОЛОГИЧЕСКИЕ И НАНО-ПРОТОКОЛЫ */}
                {labSection === 'protocols' && onUpgradeTechProtocol && (() => {
                  const techDataProtos = TECH_PROTOCOLS.filter((p) => p.currency === 'techData');
                  const naniteProtos = TECH_PROTOCOLS.filter((p) => p.currency === 'nanites');
                  const renderProtoCard = (proto: (typeof TECH_PROTOCOLS)[number]) => {
                    const isNano = proto.currency === 'nanites';
                    const lv = techBonuses.levels[proto.id] || 0;
                    const isMax = lv >= proto.maxLevel;
                    const cost = getTechProtocolUpgradeCost(proto.id, lv);
                    const balance = isNano ? (progress.nanites || 0) : progress.techData;
                    const canAfford = !isMax && balance >= cost;
                    const pct = Math.min(100, (lv / proto.maxLevel) * 100);

                    return (
                      <div
                        key={proto.id}
                        className={`rounded-lg border p-2.5 ${
                          isNano
                            ? 'border-emerald-500/35 bg-emerald-950/20'
                            : 'border-slate-800/90 bg-slate-950/75'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className="text-xs font-bold"
                                style={{ color: proto.accent }}
                              >
                                {proto.title}
                              </span>
                              <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-slate-200">
                                Ур. {lv}/{proto.maxLevel}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[10.5px] leading-snug text-slate-400">
                              {proto.description}
                            </p>
                            <div className="mt-1.5 flex flex-wrap items-center gap-2 font-mono-num text-[10.5px]">
                              <span className="rounded bg-slate-900 px-1.5 py-0.5 font-semibold text-emerald-300">
                                Текущий бонус: {proto.formatEffect(lv)}
                              </span>
                              {!isMax && (
                                <span
                                  className={
                                    canAfford
                                      ? isNano
                                        ? 'text-emerald-300 font-semibold'
                                        : 'text-violet-300 font-semibold'
                                      : 'font-bold text-rose-400'
                                  }
                                >
                                  {isNano
                                    ? `🧬 ${cost.toLocaleString('ru-RU')} Нанитов`
                                    : `🔷 ${cost.toLocaleString('ru-RU')} Техноданных`}
                                </span>
                              )}
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={!canAfford}
                            onClick={() => {
                              soundEngine.upgradePick();
                              onUpgradeTechProtocol(proto.id);
                            }}
                            className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-transform ${
                              isMax
                                ? 'cursor-default bg-slate-800 text-slate-500'
                                : canAfford
                                  ? isNano
                                    ? 'bg-emerald-400 text-slate-950 active:scale-95'
                                    : 'bg-violet-400 text-slate-950 active:scale-95'
                                  : 'cursor-not-allowed bg-slate-800 text-slate-500'
                            }`}
                          >
                            {isMax ? 'Макс.' : 'Исследовать'}
                          </button>
                        </div>

                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800/90">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{ width: `${pct}%`, backgroundColor: proto.accent }}
                          />
                        </div>
                      </div>
                    );
                  };

                  return (
                    <div className="space-y-3">
                      <section className="rounded-xl border border-emerald-500/40 bg-slate-900/75 p-3.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="font-display text-sm font-bold text-emerald-200">
                              Нано-протоколы выживаемости
                            </h3>
                            <p className="mt-0.5 text-[11px] text-slate-400">
                              Постоянные улучшения строго за Наниты (мгновенно, без строителей)
                            </p>
                          </div>
                          <Shield className="h-4 w-4 shrink-0 text-emerald-300" />
                        </div>
                        <div className="mt-3 space-y-2.5">
                          {naniteProtos.map(renderProtoCard)}
                        </div>
                      </section>

                      <section className="rounded-xl border border-violet-500/35 bg-slate-900/70 p-3.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="font-display text-sm font-bold text-slate-100">
                              Технологические протоколы
                            </h3>
                            <p className="mt-0.5 text-[11px] text-slate-400">
                              Постоянные глобальные улучшения строго за Техноданные (мгновенно, без строителей)
                            </p>
                          </div>
                          <Cpu className="h-4 w-4 shrink-0 text-violet-300" />
                        </div>
                        <div className="mt-3 space-y-2.5">
                          {techDataProtos.map(renderProtoCard)}
                        </div>
                      </section>
                    </div>
                  );
                })()}

                {/* SUBTAB 3: УСИЛЕНИЕ ГАРНИЗОНА (4 ВЕТКИ ДО 50 УР.) */}
                {labSection === 'garrison' && onUpgradeGarrison && (
                  <section className="rounded-xl border border-amber-500/30 bg-slate-900/70 p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-display text-sm font-bold text-slate-100">
                          Усиление Гарнизона
                        </h3>
                        <p className="mt-0.5 font-mono-num text-[11px] font-semibold text-amber-300">
                          Урон +{gb.defenseDamagePct}% · Броня +{gb.fortificationHpPct}% · Скорость ИИ +{gb.defenseAttackSpeedPct}%
                        </p>
                        <p className="mt-0.5 font-mono-num text-[11px] font-semibold text-emerald-300">
                          Нано-броня: HP Героев +{gb.defenseHeroHpPct}% · Снижение урона -{gb.damageReductionPct}%
                        </p>
                      </div>
                      <Shield className="h-4 w-4 shrink-0 text-amber-300" />
                    </div>

                    <div className="mt-3 space-y-2.5">
                      {(['firepower', 'armor', 'tactical_ai', 'nano_armor'] as const).map((branch) => {
                        const meta = getGarrisonBranchMeta(branch);
                        const lv =
                          branch === 'firepower'
                            ? gb.firepowerLevel
                            : branch === 'armor'
                              ? gb.armorLevel
                              : branch === 'tactical_ai'
                                ? gb.tacticalAiLevel
                                : gb.nanoArmorLevel;
                        const isMax = lv >= GARRISON_MAX_LEVEL;
                        const cost = getGarrisonUpgradeCost(lv, branch);
                        const canAfford =
                          !isMax &&
                          progress.alloy >= cost.alloy &&
                          (progress.plasma || 0) >= cost.plasma &&
                          progress.techData >= cost.techData &&
                          (progress.nanites || 0) >= cost.nanites;

                        return (
                          <div
                            key={branch}
                            className={`rounded-lg border p-2.5 ${
                              branch === 'nano_armor'
                                ? 'border-emerald-500/35 bg-emerald-950/20'
                                : 'border-slate-800/90 bg-slate-950/75'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span
                                    className="text-xs font-bold"
                                    style={{ color: meta.accent }}
                                  >
                                    {meta.title}
                                  </span>
                                  <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-slate-200">
                                    Ур. {lv}/{GARRISON_MAX_LEVEL}
                                  </span>
                                </div>
                                <p className="mt-0.5 text-[10.5px] text-slate-400">
                                  {meta.perLevelLabel}
                                </p>
                              </div>
                              <button
                                type="button"
                                disabled={!canAfford}
                                onClick={() => {
                                  soundEngine.upgradePick();
                                  onUpgradeGarrison(branch);
                                }}
                                className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-transform ${
                                  isMax
                                    ? 'cursor-default bg-slate-800 text-slate-500'
                                    : canAfford
                                      ? branch === 'nano_armor'
                                        ? 'bg-emerald-400 text-slate-950 active:scale-95'
                                        : branch === 'tactical_ai'
                                          ? 'bg-violet-400 text-slate-950 active:scale-95'
                                          : 'bg-amber-400 text-slate-950 active:scale-95'
                                      : 'cursor-not-allowed bg-slate-800 text-slate-500'
                                }`}
                              >
                                {isMax ? 'Макс.' : 'Инвестировать'}
                              </button>
                            </div>
                            {!isMax && (
                              <div className="mt-1.5 flex flex-wrap items-center gap-3 font-mono-num text-[11px]">
                                {cost.alloy > 0 && (
                                  <span
                                    className={
                                      progress.alloy >= cost.alloy
                                        ? 'text-amber-300'
                                        : 'font-bold text-rose-400'
                                    }
                                  >
                                    ⚙ {cost.alloy.toLocaleString('ru-RU')} Сплава
                                  </span>
                                )}
                                {cost.plasma > 0 && (
                                  <span
                                    className={
                                      (progress.plasma || 0) >= cost.plasma
                                        ? 'text-sky-300'
                                        : 'font-bold text-rose-400'
                                    }
                                  >
                                    ⚡ {cost.plasma.toLocaleString('ru-RU')} Плазмы
                                  </span>
                                )}
                                {cost.techData > 0 && (
                                  <span
                                    className={
                                      progress.techData >= cost.techData
                                        ? 'text-violet-300'
                                        : 'font-bold text-rose-400'
                                    }
                                  >
                                    🔷 {cost.techData.toLocaleString('ru-RU')} Техноданных
                                  </span>
                                )}
                                {cost.nanites > 0 && (
                                  <span
                                    className={
                                      (progress.nanites || 0) >= cost.nanites
                                        ? 'text-emerald-300'
                                        : 'font-bold text-rose-400'
                                    }
                                  >
                                    🧬 {cost.nanites.toLocaleString('ru-RU')} Нанитов
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}

                {/* SUBTAB 4: ДРЕВО НАВЫКОВ ЛАБОРАТОРИИ */}
                {labSection === 'skills' && (
                  <LabTechTreeView
                    progress={progress}
                    onSynthesizeSkill={onSynthesizeSkill}
                    onUpgradeSkill={onUpgradeSkill}
                    onEquipSkill={onEquipSkill}
                  />
                )}
              </div>
            );
          })()}

      {/* TAB 3: EXPEDITIONS HANGAR & CONSUMABLES WORKSHOP */}
      {subTab === 'ops' && (() => {
        const activeExpeditions = base.expeditions || [];
        const techBonuses = getTechProtocolBonuses(progress.techProtocols);
        const hangarRewardMult = hangarItem?.specId === 'a' ? 1.3 : 1.0;
        const normalExpRewardMult = hangarRewardMult * techBonuses.expeditionYieldMult;

        // Map active expeditions to explicit 0..3 slots
        const slotMap = new Map<number, (typeof activeExpeditions)[number]>();
        const unslotted: (typeof activeExpeditions)[number][] = [];
        for (const act of activeExpeditions) {
          if (
            typeof act.slotIndex === 'number' &&
            act.slotIndex >= 0 &&
            act.slotIndex < EXPEDITION_SLOT_UNLOCK_LEVELS.length &&
            !slotMap.has(act.slotIndex)
          ) {
            slotMap.set(act.slotIndex, act);
          } else {
            unslotted.push(act);
          }
        }
        for (const act of unslotted) {
          for (let s = 0; s < EXPEDITION_SLOT_UNLOCK_LEVELS.length; s++) {
            if (!slotMap.has(s)) {
              slotMap.set(s, act);
              break;
            }
          }
        }

        return (
          <div className="space-y-4">
            {/* Expedition Hangar Section */}
            <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5">
              {/* Header */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Radar className="h-4 w-4 shrink-0 text-emerald-300" />
                    <h3 className="font-display text-sm font-bold text-slate-100">
                      Ангар Экспедиций
                    </h3>
                    {hangarLv > 0 && (
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono-num text-[10px] font-semibold text-emerald-300">
                        Ур. {hangarLv}/{EXPEDITION_HANGAR_MAX_LEVEL}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {hangarLv > 0 ? (
                      <>
                        <span className="font-semibold text-slate-200">
                          Активные дроны: {activeExpeditions.length} / {expeditionSlots}
                        </span>
                        {hangarRewardMult > 1.01 && (
                          <span className="ml-2 text-emerald-300">
                            · Бонус добычи +{Math.round((hangarRewardMult - 1) * 100)}%
                          </span>
                        )}
                      </>
                    ) : (
                      'Постройте «Ангар Экспедиций» на сетке Цитадели (вкладка Технологии и Герои)'
                    )}
                  </p>
                </div>

                {hangarLv > 0 && readyExpeditionsCount >= 2 && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.victory();
                      onClaimAllExpeditions();
                    }}
                    className="shrink-0 rounded-lg bg-gradient-to-r from-emerald-400 to-teal-300 px-3 py-1.5 text-xs font-bold text-slate-950 shadow-sm active:scale-95"
                  >
                    Забрать всё ({readyExpeditionsCount})
                  </button>
                )}
              </div>

              {hangarLv <= 0 ? (
                <button
                  type="button"
                  onClick={() => setSubTab('grid')}
                  className="mt-3 w-full rounded-lg border border-emerald-500/40 bg-emerald-500/10 py-2 text-xs font-semibold text-emerald-300"
                >
                  Перейти к постройке на сетке
                </button>
              ) : (
                <div className="mt-3 space-y-4">
                  {/* Top Block: 4 Drone Slots */}
                  <div>
                    <div className="mb-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      <span>Слоты экспедиций</span>
                      <span className="font-mono-num text-slate-300">
                        Открыто {expeditionSlots} из {EXPEDITION_SLOT_UNLOCK_LEVELS.length}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {EXPEDITION_SLOT_UNLOCK_LEVELS.map((unlockLv, idx) => {
                        const isSlotUnlocked = hangarLv >= unlockLv;
                        const act = slotMap.get(idx);

                        if (!isSlotUnlocked) {
                          return (
                            <div
                              key={idx}
                              className="flex items-center justify-between gap-2 rounded-lg border border-slate-800/80 bg-slate-950/45 px-3 py-2.5 opacity-70"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-slate-900 text-slate-500">
                                  <Lock className="h-3.5 w-3.5" />
                                </div>
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-slate-400">
                                    Слот {idx + 1} · Закрыт
                                  </div>
                                  <div className="text-[10.5px] text-slate-500">
                                    Откроется на Ур. {unlockLv} Ангара
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        }

                        if (!act) {
                          return (
                            <div
                              key={idx}
                              className="flex items-center justify-between gap-2 rounded-lg border border-dashed border-slate-700/80 bg-slate-950/40 px-3 py-2.5"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-slate-300">
                                  Слот {idx + 1} · Свободен
                                </div>
                                <div className="text-[10.5px] text-slate-500">
                                  Выберите маршрут ниже для запуска дрона
                                </div>
                              </div>
                              <span className="shrink-0 rounded bg-slate-800/90 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                                Готов
                              </span>
                            </div>
                          );
                        }

                        const def = getExpeditionById(act.expeditionId);
                        const remSec = Math.max(0, Math.ceil((act.endsAt - now) / 1000));
                        const totalMs = Math.max(1000, act.endsAt - act.startedAt);
                        const done = remSec <= 0;
                        const progressPct = done
                          ? 100
                          : Math.min(100, Math.max(2, ((now - act.startedAt) / totalMs) * 100));
                        const isDiamond = Boolean(def.isDiamondExpedition);
                        const slotCrystals = Math.round(def.rewards.crystals * normalExpRewardMult);

                        return (
                          <div
                            key={act.uid}
                            className={`rounded-lg border p-2.5 transition-colors ${
                              isDiamond
                                ? 'border-violet-400/55 bg-gradient-to-br from-cyan-950/40 via-slate-950/90 to-violet-950/50 shadow-[0_0_14px_rgba(139,92,246,0.16)]'
                                : done
                                  ? 'border-emerald-400/50 bg-emerald-950/20'
                                  : 'border-slate-700/85 bg-slate-950/80'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="rounded bg-slate-800/90 px-1.5 py-0.5 font-mono-num text-[9.5px] font-semibold text-slate-400">
                                    #{idx + 1}
                                  </span>
                                  <span className="truncate text-xs font-semibold text-slate-100">
                                    {isDiamond ? '💎 ' : ''}
                                    {def.name}
                                  </span>
                                </div>
                                <div className="mt-1 flex items-center gap-1.5 font-mono-num text-[11px]">
                                  <Clock
                                    className={`h-3 w-3 shrink-0 ${
                                      done
                                        ? 'text-emerald-300'
                                        : isDiamond
                                          ? 'text-violet-300'
                                          : 'text-slate-400'
                                    }`}
                                  />
                                  <span
                                    className={
                                      done
                                        ? 'font-semibold text-emerald-300'
                                        : isDiamond
                                          ? 'text-cyan-200'
                                          : 'text-slate-300'
                                    }
                                  >
                                    {done ? 'Дрон вернулся!' : formatDurationShort(remSec)}
                                  </span>
                                  {slotCrystals > 0 && (
                                    <span className="inline-flex items-center gap-0.5 rounded bg-teal-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-teal-300">
                                      <Gem className="h-2.5 w-2.5" />+{slotCrystals}
                                    </span>
                                  )}
                                  {(def.rewards.diamonds || 0) > 0 && (
                                    <span className="rounded bg-violet-500/20 px-1 py-0.5 text-[10px] font-bold text-cyan-200">
                                      💎+{def.rewards.diamonds}
                                    </span>
                                  )}
                                </div>
                              </div>

                              <button
                                type="button"
                                disabled={!done}
                                onClick={() => {
                                  soundEngine.victory();
                                  onClaimExpedition(act.uid);
                                }}
                                className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-transform ${
                                  done
                                    ? isDiamond
                                      ? 'bg-gradient-to-r from-cyan-300 via-sky-300 to-violet-300 text-slate-950 active:scale-95'
                                      : 'bg-emerald-400 text-slate-950 active:scale-95'
                                    : 'bg-slate-800/90 text-slate-500 cursor-not-allowed'
                                }`}
                              >
                                {done ? 'Забрать' : 'В пути'}
                              </button>
                            </div>

                            {/* Progress Bar */}
                            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800/90">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${
                                  done
                                    ? 'bg-emerald-400'
                                    : isDiamond
                                      ? 'bg-gradient-to-r from-cyan-400 via-sky-400 to-violet-400'
                                      : 'bg-gradient-to-r from-teal-400 to-emerald-400'
                                }`}
                                style={{ width: `${progressPct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Bottom Block: Routes Catalog */}
                  <div>
                    <div className="mb-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      <span>Каталог маршрутов</span>
                      <span className="text-[10.5px] normal-case text-slate-500">
                        Чем дольше полёт — тем ценнее награда
                      </span>
                    </div>
                    <div className="space-y-2">
                      {EXPEDITIONS.map((ex) => {
                        const isDiamond = Boolean(ex.isDiamondExpedition);
                        const locked = hangarLv < ex.hangarLevelReq;
                        const slotsFull = activeExpeditions.length >= expeditionSlots;
                        const sameRunningCount = activeExpeditions.filter(
                          (e) => e.expeditionId === ex.id
                        ).length;
                        const maxConcurrentReached =
                          typeof ex.maxConcurrent === 'number' &&
                          sameRunningCount >= ex.maxConcurrent;
                        const canStart = !locked && !slotsFull && !maxConcurrentReached;

                        const routeMult = isDiamond ? hangarRewardMult : normalExpRewardMult;
                        const previewCrystals = Math.round(ex.rewards.crystals * normalExpRewardMult);
                        const previewAlloy = Math.round(ex.rewards.alloy * routeMult);
                        const previewPlasma = Math.round(ex.rewards.plasma * routeMult);
                        const previewNanites = Math.round(ex.rewards.nanites * routeMult);
                        const previewTech = Math.round(ex.rewards.techData * routeMult);
                        const previewCores = ex.rewards.swarmCores;
                        const previewDiamonds = ex.rewards.diamonds || 0;

                        return (
                          <div
                            key={ex.id}
                            className={`rounded-lg border p-3 transition-colors ${
                              isDiamond
                                ? 'border-violet-400/55 bg-gradient-to-r from-cyan-950/35 via-slate-950/85 to-violet-950/45 shadow-[0_0_16px_rgba(139,92,246,0.14)]'
                                : 'border-slate-800/90 bg-slate-950/55'
                            }`}
                          >
                            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {isDiamond && <span className="text-sm leading-none">💎</span>}
                                  <span
                                    className={`text-xs font-bold ${
                                      isDiamond ? 'text-cyan-100' : 'text-slate-100'
                                    }`}
                                  >
                                    {ex.name}
                                  </span>
                                  <span
                                    className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono-num text-[10px] font-semibold ${
                                      isDiamond
                                        ? 'bg-violet-500/20 text-violet-200 border border-violet-400/30'
                                        : 'bg-slate-800/90 text-slate-300'
                                    }`}
                                  >
                                    <Clock className="h-2.5 w-2.5" />
                                    {ex.durationLabel}
                                  </span>
                                  {isDiamond && (
                                    <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wide text-cyan-200 border border-cyan-400/25">
                                      Макс. 1 одновременно
                                    </span>
                                  )}
                                </div>

                                <p className="mt-1 text-[11px] leading-snug text-slate-400">
                                  {ex.description}
                                </p>

                                {/* Rewards Row */}
                                <div className="mt-2 flex flex-wrap items-center gap-1.5 font-mono-num text-[10.5px]">
                                  {previewDiamonds > 0 && (
                                    <span className="inline-flex items-center gap-1 rounded-md border border-violet-400/40 bg-violet-500/20 px-2 py-0.5 font-bold text-cyan-100">
                                      💎 +{previewDiamonds} Алмаз
                                    </span>
                                  )}
                                  {previewCrystals > 0 && (
                                    <span className="inline-flex items-center gap-1 rounded-md border border-teal-400/30 bg-teal-500/15 px-1.5 py-0.5 font-semibold text-teal-300">
                                      <Gem className="h-3 w-3" />+{previewCrystals} Кристаллов
                                    </span>
                                  )}
                                  {previewAlloy > 0 && (
                                    <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/10 px-1.5 py-0.5 text-amber-300">
                                      <Database className="h-3 w-3" />+{previewAlloy} Сплава
                                    </span>
                                  )}
                                  {previewPlasma > 0 && (
                                    <span className="inline-flex items-center gap-1 rounded-md bg-sky-500/10 px-1.5 py-0.5 text-sky-300">
                                      <Zap className="h-3 w-3" />+{previewPlasma} Плазмы
                                    </span>
                                  )}
                                  {previewNanites > 0 && (
                                    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-1.5 py-0.5 text-emerald-300">
                                      <Cpu className="h-3 w-3" />+{previewNanites} Нанитов
                                    </span>
                                  )}
                                  {previewTech > 0 && (
                                    <span className="inline-flex items-center gap-1 rounded-md bg-violet-500/10 px-1.5 py-0.5 text-violet-300">
                                      <Sparkles className="h-3 w-3" />+{previewTech} Техноданных
                                    </span>
                                  )}
                                  {previewCores > 0 && (
                                    <span className="inline-flex items-center gap-1 rounded-md bg-rose-500/15 px-1.5 py-0.5 font-semibold text-rose-300">
                                      <Flame className="h-3 w-3" />+{previewCores} Ядра Роя
                                    </span>
                                  )}
                                </div>
                              </div>

                              <button
                                type="button"
                                disabled={!canStart}
                                onClick={() => {
                                  soundEngine.uiClick();
                                  onStartExpedition(ex.id);
                                }}
                                className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold whitespace-nowrap transition-transform ${
                                  canStart
                                    ? isDiamond
                                      ? 'bg-gradient-to-r from-cyan-400 via-sky-400 to-violet-400 text-slate-950 shadow-sm active:scale-95'
                                      : 'bg-teal-400 text-slate-950 active:scale-95'
                                    : 'bg-slate-800/90 text-slate-400 cursor-not-allowed'
                                }`}
                              >
                                {locked && <Lock className="h-3.5 w-3.5 shrink-0" />}
                                {locked
                                  ? ex.hangarLevelReq >= EXPEDITION_HANGAR_MAX_LEVEL
                                    ? `Ангар ур. ${ex.hangarLevelReq} (макс.)`
                                    : `Ангар ур. ${ex.hangarLevelReq}`
                                  : maxConcurrentReached
                                    ? 'Уже в пути (макс. 1)'
                                    : slotsFull
                                      ? 'Нет свободных слотов'
                                      : 'Отправить'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </section>

          {/* Consumables Workshop Section */}
          <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-bold text-slate-100">
                  Цех Расходников
                </h3>
                <p className="text-[11px] text-slate-400">
                  {workshopLv > 0
                    ? `Ур. ${workshopLv} · Тактические заряды для Обороны Базы`
                    : 'Постройте «Цех Расходников» на сетке Цитадели (вкладка Технологии и Герои)'}
                </p>
              </div>
              <Sparkles className="h-4 w-4 text-amber-300" />
            </div>

            {workshopLv <= 0 ? (
              <button
                type="button"
                onClick={() => setSubTab('grid')}
                className="mt-3 w-full rounded-lg border border-amber-500/40 bg-amber-500/10 py-2 text-xs font-semibold text-amber-300"
              >
                Перейти к постройке на сетке
              </button>
            ) : (
              <div className="mt-3 space-y-2">
                {CONSUMABLES.map((c) => {
                  const stock = base.consumables[c.id] || 0;
                  const locked = workshopLv < c.workshopLevelReq;
                  const full = stock >= c.maxStack;
                  const naniteCost = Math.max(1, Math.round(c.naniteCost * workshopDiscount));
                  const plasmaCost = Math.max(1, Math.round(c.plasmaCost * workshopDiscount));
                  const canCraft =
                    !locked &&
                    !full &&
                    (progress.nanites || 0) >= naniteCost &&
                    (progress.plasma || 0) >= plasmaCost;

                  return (
                    <div
                      key={c.id}
                      className="flex items-start justify-between gap-2 rounded-lg border border-slate-800/90 bg-slate-950/60 p-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold" style={{ color: c.accent }}>
                            {c.name}
                          </span>
                          <span className="font-mono-num text-[10.5px] text-slate-400">
                            {stock}/{c.maxStack}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-400">{c.description}</p>
                        <div className="mt-1 flex items-center gap-2.5 font-mono-num text-[10.5px]">
                          <span
                            className={
                              (progress.nanites || 0) >= naniteCost ? 'text-emerald-300' : 'text-rose-400'
                            }
                          >
                            Наниты {naniteCost}
                          </span>
                          <span
                            className={
                              (progress.plasma || 0) >= plasmaCost ? 'text-sky-300' : 'text-rose-400'
                            }
                          >
                            Плазма {plasmaCost}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!canCraft}
                        onClick={() => {
                          soundEngine.upgradePick();
                          onCraftConsumable(c.id);
                        }}
                        className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap ${
                          canCraft
                            ? 'bg-amber-400 text-slate-950 active:scale-95'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {locked
                          ? `Цех ур.${c.workshopLevelReq}`
                          : full
                            ? 'Макс.'
                            : 'Собрать'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
        );
      })()}

      {/* TAB 4: BASE DEFENSE 4.0 LAUNCHER */}
      {subTab === 'siege' && (
        <div className="space-y-3.5">
          <div className="rounded-2xl border border-rose-500/35 bg-[#120D1A] p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-rose-300">
                  Штурм периметра · Осада {base.siegeLevel}
                </div>
                <h3 className="font-display mt-1 text-base font-bold text-slate-100">
                  Оборона Цитадели ({perimeterLabel})
                </h3>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-400/35 bg-rose-500/10 text-rose-300">
                <Shield className="h-5 w-5" />
              </div>
            </div>

            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              Рой штурмует вашу реальную планировку периметра {perimeterLabel} со всех четырёх
              сторон. Расставляйте стены-лабиринты, ловушки и башни — если враги уничтожат Командный
              Центр, оборона будет прорвана.
            </p>

            {/* Real Grid Defense Readiness Metrics */}
            <div className="mt-3.5 grid grid-cols-3 divide-x divide-slate-800 border-y border-slate-800/90 py-2.5 text-center">
              <div>
                <div className="font-mono-num text-sm font-bold text-rose-300">
                  {defenseStats.turrets}
                </div>
                <div className="mt-0.5 text-[10px] text-slate-400">Боевых башен</div>
              </div>
              <div>
                <div className="font-mono-num text-sm font-bold text-cyan-300">
                  {defenseStats.walls} / {defenseStats.traps}
                </div>
                <div className="mt-0.5 text-[10px] text-slate-400">Стен / Ловушек</div>
              </div>
              <div>
                <div className="font-mono-num text-sm font-bold text-amber-300">
                  {defenseStats.totalHp}
                </div>
                <div className="mt-0.5 text-[10px] text-slate-400">Сумм. ОЗ базы</div>
              </div>
            </div>

            {expectedCores > 0 && (
              <div className="mt-3 rounded-lg border border-rose-500/40 bg-rose-500/12 px-3 py-2 text-xs font-semibold text-rose-200">
                Босс осады: победа принесёт +{expectedCores} Ядро Роя для специализаций 5+ ур.!
              </div>
            )}

            <div className="mt-3 flex items-center justify-between text-xs">
              <span className="text-slate-400">Награда за победу:</span>
              <div className="flex flex-wrap justify-end gap-2.5 font-mono-num font-semibold">
                <span className="text-amber-300">+{expectedAlloy} Сплав</span>
                <span className="text-violet-300">+{expectedTech} Данные</span>
                <span className="text-emerald-300">+{expectedNanites} Наниты</span>
                <span className="text-cyan-300">+{expectedCrystals} крист.</span>
              </div>
            </div>

            <CombatBoostersPanel
              progress={progress}
              selected={siegeBoosters}
              onChange={setSiegeBoosters}
            />

            <button
              type="button"
              data-tutorial-target="base-start-siege"
              onClick={() => {
                soundEngine.uiClick();
                const chosen = [...siegeBoosters];
                setSiegeBoosters([]);
                onStartBaseSiege(chosen);
              }}
              className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-rose-500 px-4 py-3 text-sm font-semibold text-white whitespace-nowrap transition-transform hover:bg-rose-400 active:scale-[0.98]"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Начать оборону Цитадели (Осада {base.siegeLevel})</span>
            </button>
          </div>
        </div>
      )}
        </div>
      )}

      {/* SUMMARY MODAL: Бонусы базы (Mastery Lv.10 & Lv.15) */}
      {masteryModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3 backdrop-blur-sm"
          onClick={() => setMasteryModalOpen(false)}
        >
          <div
            className="flex max-h-[82dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-amber-400/40 bg-slate-900 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 bg-slate-950/75 px-4 py-3">
              <div>
                <div className="flex items-center gap-2 font-display text-sm font-bold text-amber-200">
                  <Sparkles className="h-4 w-4 text-amber-300" />
                  <span>Бонусы базы</span>
                </div>
                <div className="mt-0.5 font-mono-num text-[10.5px] text-slate-400">
                  Активировано модулей: {masteryBonuses.unlockedCount} /{' '}
                  {BUILDING_MASTERY_CATALOG.length * 2} (Ур.10: {masteryBonuses.lv10Count} · Ур.15:{' '}
                  {masteryBonuses.lv15Count})
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.uiClick();
                  setMasteryModalOpen(false);
                }}
                aria-label="Закрыть сводку бонусов"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-slate-900 text-slate-400 hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto custom-scroll p-3.5 text-xs">
              {masteryBonuses.unlockedCount === 0 ? (
                <div className="rounded-xl border border-white/10 bg-slate-950/70 p-4 text-center">
                  <div className="font-display text-sm font-bold text-slate-200">
                    Модули Мастерства пока не активированы
                  </div>
                  <p className="mt-1.5 text-[11.5px] leading-relaxed text-slate-400">
                    Прокачайте любое здание до <span className="font-semibold text-violet-300">Ур. 10</span> или{' '}
                    <span className="font-semibold text-amber-300">Ур. 15</span> и откройте его панель на карте
                    базы, чтобы активировать постоянные двойные баффы за{' '}
                    <span className="font-semibold text-rose-300">Ядра Роя</span> (10 и 50 Ядер).
                  </p>
                  <p className="mt-1.5 text-[10.5px] text-slate-500">
                    1 покупка навсегда усиливает все постройки этого типа на Базе и одновременно даёт бонус в
                    Кампании, Боссах, Рейде и Бездне.
                  </p>
                </div>
              ) : (
                <>
                  {/* Base & Citadel Defense section */}
                  <div className="rounded-xl border border-cyan-500/30 bg-slate-950/70 p-3">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="font-display text-xs font-bold text-cyan-300">
                        🏰 База и Оборона Цитадели
                      </span>
                      <span className="font-mono-num text-[10px] text-slate-400">
                        {masterySummary.baseLines.length} эфф.
                      </span>
                    </div>
                    {masterySummary.baseLines.length === 0 ? (
                      <div className="text-[11px] text-slate-500">Нет активных бонусов</div>
                    ) : (
                      <ul className="space-y-1 text-[11.5px] text-slate-200">
                        {masterySummary.baseLines.map((line) => (
                          <li key={line.label} className="flex items-center justify-between gap-2">
                            <span className="flex items-start gap-1.5 text-slate-300">
                              <span className="mt-0.5 text-cyan-400">•</span>
                              <span>{line.label}</span>
                            </span>
                            <span className="shrink-0 font-mono-num font-bold text-cyan-300">
                              {line.value}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {/* Campaign / Bosses / Raid / Abyss / Daily Rift section */}
                  <div className="rounded-xl border border-amber-500/30 bg-slate-950/70 p-3">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="font-display text-xs font-bold text-amber-300">
                        ⚔ Кампания, Боссы, Рейд и Бездна
                      </span>
                      <span className="font-mono-num text-[10px] text-slate-400">
                        {masterySummary.campaignLines.length} эфф.
                      </span>
                    </div>
                    {masterySummary.campaignLines.length === 0 ? (
                      <div className="text-[11px] text-slate-500">Нет активных бонусов</div>
                    ) : (
                      <ul className="space-y-1 text-[11.5px] text-slate-200">
                        {masterySummary.campaignLines.map((line) => (
                          <li key={line.label} className="flex items-center justify-between gap-2">
                            <span className="flex items-start gap-1.5 text-slate-300">
                              <span className="mt-0.5 text-amber-400">•</span>
                              <span>{line.label}</span>
                            </span>
                            <span className="flex shrink-0 items-center gap-1 font-mono-num font-bold text-amber-300">
                              <span>{line.value}</span>
                              {line.capped && (
                                <span className="rounded bg-amber-500/20 px-1 py-0.5 text-[9px] text-amber-200">
                                  МАКС
                                </span>
                              )}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {/* Balance caps note */}
                  <div className="rounded-lg border border-white/10 bg-slate-950/55 px-3 py-2 text-[10.5px] text-slate-400">
                    Лимиты баланса мастерства: снижение входящего урона до{' '}
                    <span className="font-mono-num font-bold text-slate-200">
                      -{Math.round(MASTERY_MAX_DAMAGE_REDUCTION * 100)}%
                    </span>
                    , ускорение перезарядки навыков до{' '}
                    <span className="font-mono-num font-bold text-slate-200">
                      -{Math.round(MASTERY_MAX_SKILL_CD_REDUCTION * 100)}%
                    </span>
                    .
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
