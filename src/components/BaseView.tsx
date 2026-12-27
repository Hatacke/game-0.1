import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Clock,
  Cpu,
  FlaskConical,
  LayoutGrid,
  Lock,
  Play,
  Radar,
  Shield,
  Sparkles,
  Swords,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { ResourceIcon } from './ResourceIcon';
import {
  UNLOCK_BADGES,
  UNLOCK_MESSAGES,
  getFeatureUnlocks,
} from '../data/tutorialConfig';
import {
  BaseHeaderResourceId,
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
import { LabTechTreeView } from './LabTechTreeView';
import { UltIcon, UltLabSelector } from './UltLabSelector';
import {
  BaseDefenseUltId,
  getBaseDefenseUltById,
  getUltLabOmegaBonuses,
  resolveSelectedBaseDefenseUlt,
} from '../data/baseDefenseUlts';
import { AdminPreBattleBuilder } from './AdminPreBattleBuilder';
import { AdminBattleBuildConfig } from '../state/adminSandbox';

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
  onUnlockBuildingMastery?: (buildingId: GridStructureId, tier: MasteryTier, buildingUid?: string) => void;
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
  onSelectBaseDefenseUlt?: (ultId: BaseDefenseUltId) => void;
  onSynthesizeSkill: (skillId: SkillId) => void;
  onUpgradeSkill: (skillId: SkillId) => void;
  onEquipSkill: (skillId: SkillId, targetSlotIndex?: number) => void;
  onSelectSupportHero: (kind: SupportHeroKind | null) => void;
  onConvertSurplus?: (recipeId: SurplusRecipeId, times: 1 | 5) => void;
  onUpgradeTechProtocol?: (protocolId: TechProtocolId) => void;
  onUpgradeGarrison?: (branch: GarrisonBranch) => void;
  onStartBaseSiege: () => void;
  onSubTabChange?: (tab: 'grid' | 'lab' | 'ops' | 'siege') => void;
  onLockedNotice?: (message: string) => void;
  adminMode?: boolean;
  adminFreeBuild?: boolean;
  adminUnlockAll?: boolean;
  adminBattleBuild?: AdminBattleBuildConfig;
  onChangeAdminBattleBuild?: (next: AdminBattleBuildConfig) => void;
  onApplyAdminBattleBuildToProfile?: (build: AdminBattleBuildConfig) => void;
  onAdminSetStructureLevel?: (uid: string, level: number) => void;
  onAdminFinishStructure?: (uid: string) => void;
  onAdminToggleMastery?: (buildingId: GridStructureId, tier: MasteryTier) => void;
  storyForceUnlockSiege?: boolean;
  onBuildModeChange?: (open: boolean) => void;
  storyBuildTarget?: GridStructureId | null;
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
  onCraftConsumable: _onCraftConsumable,
  onSelectBaseDefenseUlt,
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
  adminMode = false,
  adminFreeBuild = false,
  adminUnlockAll = false,
  adminBattleBuild,
  onChangeAdminBattleBuild,
  onApplyAdminBattleBuildToProfile,
  onAdminSetStructureLevel,
  onAdminFinishStructure,
  onAdminToggleMastery,
  storyForceUnlockSiege = false,
  onBuildModeChange,
  storyBuildTarget = null,
}) => {
  const [subTab, setSubTab] = useState<'grid' | 'lab' | 'ops' | 'siege'>('grid');
  const [labSection, setLabSection] = useState<'convert' | 'protocols' | 'garrison' | 'skills'>('convert');
  const [activeHintId, setActiveHintId] = useState<BaseHeaderResourceId | 'builders' | null>(null);
  const [masteryModalOpen, setMasteryModalOpen] = useState(false);
  const [siegeUltPickerOpen, setSiegeUltPickerOpen] = useState(false);
  const [now, setNow] = useState<number>(() => Date.now());
  const baseUnlocks = useMemo(() => getFeatureUnlocks(progress), [progress]);
  const unlocks = useMemo(
    () =>
      adminUnlockAll
        ? {
            ...baseUnlocks,
            baseUnlocked: true,
            arsenalUnlocked: true,
            citadelDefenseUnlocked: true,
            labCraftExpeditionsUnlocked: true,
            specialModesUnlocked: true,
          }
        : storyForceUnlockSiege
          ? {
              ...baseUnlocks,
              baseUnlocked: true,
              citadelDefenseUnlocked: true,
            }
          : baseUnlocks,
    [baseUnlocks, adminUnlockAll, storyForceUnlockSiege]
  );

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
      <div className="relative z-20 shrink-0 border-b border-white/10 bg-slate-900/85 px-2.5 pb-2 pt-2 shadow-[0_6px_24px_rgba(2,6,23,0.45)] backdrop-blur-md">
        {/* Row 1: HQ Level on left; Builders & Bonuses pills on right (zero overlap on 360px+) */}
        <div className="flex items-center justify-between gap-2">
          <span className="font-display shrink-0 text-xs font-semibold tracking-tight text-slate-100 whitespace-nowrap">
            Штаб Ур. {ccLv}
          </span>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => {
                soundEngine.uiClick();
                setActiveHintId((v) => (v === 'builders' ? null : 'builders'));
              }}
              className={`flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 font-mono-num text-[10.5px] font-semibold tabular-nums whitespace-nowrap transition-transform active:scale-[0.97] ${
                activeHintId === 'builders'
                  ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-200 shadow-[0_0_12px_rgba(34,211,238,0.2)]'
                  : freeBuilders === 0
                    ? 'border-amber-400/50 bg-amber-500/15 text-amber-300'
                    : 'border-white/10 bg-slate-950/75 text-cyan-300 hover:bg-slate-800/80'
              }`}
              title="Свободные дроны-строители"
            >
              <Wrench className="h-3 w-3 shrink-0" />
              <span className="hidden min-[390px]:inline font-sans font-medium text-slate-300">
                Строители
              </span>
              <span>
                {freeBuilders}/{maxBuilders}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.uiClick();
                setActiveHintId(null);
                setMasteryModalOpen(true);
              }}
              className={`flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono-num text-[10.5px] font-semibold tabular-nums whitespace-nowrap transition-transform active:scale-[0.97] ${
                masteryBonuses.unlockedCount > 0
                  ? 'border-amber-400/55 bg-gradient-to-r from-amber-500/25 via-yellow-500/15 to-amber-500/20 text-amber-200 shadow-[0_0_14px_rgba(251,191,36,0.18)] hover:brightness-110'
                  : 'border-amber-400/30 bg-amber-500/10 text-amber-200/90 hover:bg-amber-500/20'
              }`}
              title="Сводка постоянных бонусов мастерства зданий"
            >
              <Sparkles className="h-3 w-3 shrink-0 text-amber-300" />
              <span className="font-sans">Бонусы</span>
              <span className="text-amber-300/95">({masteryBonuses.unlockedCount})</span>
            </button>
          </div>
        </div>

        {/* Row 2: 4-Column Main Resources (Alloy, Plasma, Nanites, Energy MW) with thin storage fill bars */}
        <div className="mt-2 grid grid-cols-4 gap-1.5">
          {/* Alloy */}
          <button
            type="button"
            onClick={() => {
              soundEngine.uiClick();
              setActiveHintId((v) => (v === 'alloy' ? null : 'alloy'));
            }}
            className={`rounded-xl border px-2 py-1.5 text-left transition-all active:scale-[0.97] ${
              activeHintId === 'alloy'
                ? 'border-amber-400/60 bg-amber-500/15 shadow-[0_0_12px_rgba(245,158,11,0.18)]'
                : 'border-white/10 bg-slate-950/70 hover:bg-slate-800/70'
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <ResourceIcon type="alloy" size={12} />
              <span className="font-mono-num truncate text-[11px] font-bold tabular-nums text-slate-100">
                {progress.alloy}
              </span>
            </div>
            <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-slate-800/90">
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
            className={`rounded-xl border px-2 py-1.5 text-left transition-all active:scale-[0.97] ${
              activeHintId === 'plasma'
                ? 'border-purple-400/60 bg-purple-500/15 shadow-[0_0_12px_rgba(192,132,252,0.18)]'
                : 'border-white/10 bg-slate-950/70 hover:bg-slate-800/70'
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <ResourceIcon type="plasma" size={12} />
              <span className="font-mono-num truncate text-[11px] font-bold tabular-nums text-slate-100">
                {progress.plasma || 0}
              </span>
            </div>
            <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-slate-800/90">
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
            className={`rounded-xl border px-2 py-1.5 text-left transition-all active:scale-[0.97] ${
              activeHintId === 'nanites'
                ? 'border-emerald-400/60 bg-emerald-500/15 shadow-[0_0_12px_rgba(52,211,153,0.18)]'
                : 'border-white/10 bg-slate-950/70 hover:bg-slate-800/70'
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <ResourceIcon type="nanites" size={12} />
              <span className="font-mono-num truncate text-[11px] font-bold tabular-nums text-slate-100">
                {progress.nanites || 0}
              </span>
            </div>
            <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-slate-800/90">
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
            className={`rounded-xl border px-2 py-1.5 text-left transition-all active:scale-[0.97] ${
              activeHintId === 'energy'
                ? 'border-cyan-400/60 bg-cyan-500/15 shadow-[0_0_12px_rgba(34,211,238,0.18)]'
                : energyState === 'deficit'
                  ? 'border-rose-500/50 bg-rose-950/40'
                  : 'border-white/10 bg-slate-950/70 hover:bg-slate-800/70'
            }`}
          >
            <div className="flex items-center justify-between gap-0.5">
              <span className="text-[9px] font-bold uppercase text-slate-400">МВт</span>
              <span className={`font-mono-num truncate text-[10.5px] font-bold tabular-nums ${energyTextClass}`}>
                {energyStats.used}/{energyStats.produced}
              </span>
            </div>
            <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-slate-800/90">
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

        {/* Rare Resources Mini-Bar (Tech Data & Swarm Cores) — cleanly separated from Row 1 */}
        <div className="mt-1.5 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              soundEngine.uiClick();
              setActiveHintId((v) => (v === 'techData' ? null : 'techData'));
            }}
            className={`flex flex-1 items-center justify-between gap-1.5 rounded-lg border px-2 py-1 font-mono-num text-[10.5px] font-semibold tabular-nums transition-all active:scale-[0.98] ${
              activeHintId === 'techData'
                ? 'border-violet-400/60 bg-violet-500/20 text-violet-200'
                : 'border-white/10 bg-slate-950/60 text-violet-300 hover:bg-slate-800/75'
            }`}
            title="Техноданные"
          >
            <span className="flex items-center gap-1 text-[10px] font-sans font-medium text-slate-400">
              <ResourceIcon type="techData" size={12} />
              <span>Техноданные</span>
            </span>
            <span className="text-violet-200">{progress.techData.toLocaleString('ru-RU')}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.uiClick();
              setActiveHintId((v) => (v === 'swarmCores' ? null : 'swarmCores'));
            }}
            className={`flex flex-1 items-center justify-between gap-1.5 rounded-lg border px-2 py-1 font-mono-num text-[10.5px] font-semibold tabular-nums transition-all active:scale-[0.98] ${
              activeHintId === 'swarmCores'
                ? 'border-rose-400/60 bg-rose-500/20 text-rose-200'
                : 'border-white/10 bg-slate-950/60 text-rose-300 hover:bg-slate-800/75'
            }`}
            title="Ядра Роя"
          >
            <span className="flex items-center gap-1 text-[10px] font-sans font-medium text-slate-400">
              <ResourceIcon type="swarmCores" size={12} />
              <span>Ядра Роя</span>
            </span>
            <span className="text-rose-200">{(progress.swarmCores || 0).toLocaleString('ru-RU')}</span>
          </button>
        </div>

        {/* Row 3: Modern Segmented Control (Сетка | Синтез | Дроны | Оборона) */}
        <div className="mt-2 grid grid-cols-4 gap-1 rounded-xl border border-white/10 bg-slate-950/85 p-1 shadow-inner">
          <button
            type="button"
            onClick={() => {
              soundEngine.uiClick();
              setSubTab('grid');
            }}
            data-tutorial-target="base-tab-grid"
            className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold whitespace-nowrap transition-all active:scale-[0.97] ${
              subTab === 'grid'
                ? 'bg-gradient-to-r from-cyan-500/25 via-sky-500/20 to-teal-500/25 text-cyan-100 ring-1 ring-cyan-400/45 shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <LayoutGrid className="h-3 w-3 shrink-0" />
            <span>Сетка</span>
          </button>

          <button
            type="button"
            data-story-target="base-tab-lab"
            onClick={() => {
              soundEngine.uiClick();
              if (!unlocks.labCraftExpeditionsUnlocked) {
                onLockedNotice?.(UNLOCK_MESSAGES.labCraftExpeditions);
                return;
              }
              setSubTab('lab');
            }}
            className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold whitespace-nowrap transition-all active:scale-[0.97] ${
              !unlocks.labCraftExpeditionsUnlocked
                ? 'text-slate-500 opacity-75'
                : subTab === 'lab'
                  ? 'bg-gradient-to-r from-cyan-500/25 via-sky-500/20 to-teal-500/25 text-cyan-100 ring-1 ring-cyan-400/45 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
            }`}
            title={!unlocks.labCraftExpeditionsUnlocked ? UNLOCK_BADGES.labCraftExpeditions : undefined}
          >
            {!unlocks.labCraftExpeditionsUnlocked ? (
              <Lock className="h-3 w-3 shrink-0" />
            ) : (
              <FlaskConical className="h-3 w-3 shrink-0" />
            )}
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
            className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold whitespace-nowrap transition-all active:scale-[0.97] ${
              !unlocks.labCraftExpeditionsUnlocked
                ? 'text-slate-500 opacity-75'
                : subTab === 'ops'
                  ? 'bg-gradient-to-r from-cyan-500/25 via-sky-500/20 to-teal-500/25 text-cyan-100 ring-1 ring-cyan-400/45 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
            }`}
            title={!unlocks.labCraftExpeditionsUnlocked ? UNLOCK_BADGES.labCraftExpeditions : undefined}
          >
            {!unlocks.labCraftExpeditionsUnlocked ? (
              <Lock className="h-3 w-3 shrink-0" />
            ) : (
              <Radar className="h-3 w-3 shrink-0" />
            )}
            <span>Дроны</span>
            {unlocks.labCraftExpeditionsUnlocked && readyExpeditionsCount > 0 && (
              <span className="rounded-full bg-amber-400 px-1 font-mono-num text-[9px] font-extrabold tabular-nums text-slate-950">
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
            className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold whitespace-nowrap transition-all active:scale-[0.97] ${
              !unlocks.citadelDefenseUnlocked
                ? 'text-slate-500 opacity-75'
                : subTab === 'siege'
                  ? 'bg-gradient-to-r from-cyan-500/25 via-sky-500/20 to-teal-500/25 text-cyan-100 ring-1 ring-cyan-400/45 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
            }`}
            title={!unlocks.citadelDefenseUnlocked ? UNLOCK_BADGES.citadelDefense : undefined}
          >
            {!unlocks.citadelDefenseUnlocked ? (
              <Lock className="h-3 w-3 shrink-0" />
            ) : (
              <Shield className="h-3 w-3 shrink-0" />
            )}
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
            onSelectBaseDefenseUlt={onSelectBaseDefenseUlt}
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
            adminMode={adminMode}
            adminFreeBuild={adminFreeBuild}
            onAdminSetStructureLevel={onAdminSetStructureLevel}
            onAdminFinishStructure={onAdminFinishStructure}
            onAdminToggleMastery={onAdminToggleMastery}
            onBuildModeChange={onBuildModeChange}
            storyBuildTarget={storyBuildTarget}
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
                {/* Compact Resource Strip + Pill Sub-Tabs */}
                <div className="rounded-2xl border border-white/10 bg-slate-900/80 p-3 shadow-lg backdrop-blur-md">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                    <span className="flex items-center gap-1.5 font-display text-xs font-semibold tracking-tight text-slate-100">
                      <FlaskConical className="h-3.5 w-3.5 text-cyan-300" />
                      <span>Центр Синтеза</span>
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5 font-mono-num text-[10.5px] font-semibold tabular-nums">
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2 py-0.5 text-emerald-300" title="Наниты">
                        <ResourceIcon type="nanites" size={12} />
                        {(progress.nanites || 0).toLocaleString('ru-RU')}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full border border-violet-400/30 bg-violet-500/15 px-2 py-0.5 text-violet-300" title="Техноданные">
                        <ResourceIcon type="techData" size={12} />
                        {progress.techData.toLocaleString('ru-RU')}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full border border-rose-400/25 bg-rose-500/15 px-2 py-0.5 text-rose-300" title="Ядра Роя">
                        <ResourceIcon type="swarmCores" size={12} />
                        {(progress.swarmCores || 0).toLocaleString('ru-RU')}
                      </span>
                    </div>
                  </div>

                  <div className="mt-2.5 grid grid-cols-4 gap-1 rounded-xl border border-white/10 bg-slate-950/85 p-1">
                    {(
                      [
                        { id: 'convert', label: 'Обмен', fullLabel: 'Переработка', activeClass: 'bg-gradient-to-r from-sky-500/25 to-cyan-500/20 text-sky-100 border-sky-400/45 shadow-sm' },
                        { id: 'protocols', label: 'Протоколы', fullLabel: 'Протоколы', activeClass: 'bg-gradient-to-r from-sky-500/25 to-emerald-500/20 text-cyan-100 border-cyan-400/45 shadow-sm' },
                        { id: 'garrison', label: 'Гарнизон', fullLabel: 'Гарнизон', activeClass: 'bg-gradient-to-r from-amber-500/25 to-orange-500/20 text-amber-100 border-amber-400/45 shadow-sm' },
                        { id: 'skills', label: 'Навыки', fullLabel: 'Навыки', activeClass: 'bg-gradient-to-r from-teal-500/25 to-emerald-500/20 text-teal-100 border-teal-400/45 shadow-sm' },
                      ] as const
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        data-story-target={t.id === 'skills' ? 'lab-section-skills' : undefined}
                        onClick={() => {
                          soundEngine.uiClick();
                          setLabSection(t.id);
                        }}
                        className={`rounded-lg border px-1 py-1.5 text-[10.5px] font-semibold transition-all whitespace-nowrap active:scale-[0.97] ${
                          labSection === t.id
                            ? t.activeClass
                            : 'border-transparent text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <span className="min-[390px]:hidden">{t.label}</span>
                        <span className="hidden min-[390px]:inline">{t.fullLabel}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* SUBTAB 1: ПЕРЕРАБОТКА ИЗБЫТКОВ */}
                {labSection === 'convert' && onConvertSurplus && (
                  <section className="rounded-2xl border border-white/10 bg-slate-900/80 p-3.5 shadow-lg backdrop-blur-md">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3 className="font-display text-sm font-semibold tracking-tight text-slate-100">
                          Переработка избытков
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-400">
                          Мгновенный обмен ресурсов без строителей
                        </p>
                      </div>
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-sky-400/30 bg-sky-500/15 text-sky-300">
                        <Zap className="h-4 w-4" />
                      </div>
                    </div>

                    <div className="mt-3 space-y-2.5">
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
                            className={`flex items-center justify-between gap-2 rounded-xl border p-3 shadow-inner transition-colors ${
                              isNaniteRecipe
                                ? 'border-emerald-400/30 bg-gradient-to-r from-emerald-950/35 via-slate-950/75 to-slate-950/75'
                                : 'border-white/10 bg-slate-950/75'
                            }`}
                          >
                            {/* Clean 1-line visual exchange flow: [Cost] -> [Reward] */}
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5 font-mono-num text-[11px] tabular-nums">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {rec.costAlloy > 0 && (
                                    <span
                                      className={`inline-flex items-center gap-1 rounded-md bg-slate-900/90 px-1.5 py-0.5 font-semibold ${
                                        progress.alloy >= rec.costAlloy
                                          ? 'text-amber-300'
                                          : 'text-rose-400 ring-1 ring-rose-500/40'
                                      }`}
                                    >
                                      <ResourceIcon type="alloy" size={12} />
                                      {rec.costAlloy.toLocaleString('ru-RU')}
                                    </span>
                                  )}
                                  {rec.costPlasma > 0 && (
                                    <span
                                      className={`inline-flex items-center gap-1 rounded-md bg-slate-900/90 px-1.5 py-0.5 font-semibold ${
                                        (progress.plasma || 0) >= rec.costPlasma
                                          ? 'text-purple-300'
                                          : 'text-rose-400 ring-1 ring-rose-500/40'
                                      }`}
                                    >
                                      <ResourceIcon type="plasma" size={12} />
                                      {rec.costPlasma.toLocaleString('ru-RU')}
                                    </span>
                                  )}
                                  {rec.costTechData > 0 && (
                                    <span
                                      className={`inline-flex items-center gap-1 rounded-md bg-slate-900/90 px-1.5 py-0.5 font-semibold ${
                                        progress.techData >= rec.costTechData
                                          ? 'text-violet-300'
                                          : 'text-rose-400 ring-1 ring-rose-500/40'
                                      }`}
                                    >
                                      <ResourceIcon type="techData" size={12} />
                                      {rec.costTechData.toLocaleString('ru-RU')}
                                    </span>
                                  )}
                                  {rec.costNanites > 0 && (
                                    <span
                                      className={`inline-flex items-center gap-1 rounded-md bg-slate-900/90 px-1.5 py-0.5 font-semibold ${
                                        nanitesBal >= rec.costNanites
                                          ? 'text-emerald-300'
                                          : 'text-rose-400 ring-1 ring-rose-500/40'
                                      }`}
                                    >
                                      <ResourceIcon type="nanites" size={12} />
                                      {rec.costNanites.toLocaleString('ru-RU')}
                                    </span>
                                  )}
                                </div>

                                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-500" />

                                <span
                                  className="rounded-md bg-slate-900/90 px-2 py-0.5 text-xs font-bold"
                                  style={{ color: rec.accent }}
                                >
                                  {rec.rewardLabel}
                                </span>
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
                                className={`h-8 rounded-lg px-2.5 font-mono-num text-xs font-bold tabular-nums transition-transform ${
                                  can1
                                    ? isNaniteRecipe
                                      ? 'bg-gradient-to-r from-emerald-400 to-teal-300 text-slate-950 shadow-sm active:scale-[0.97]'
                                      : 'bg-gradient-to-r from-teal-400 to-cyan-300 text-slate-950 shadow-sm active:scale-[0.97]'
                                    : 'cursor-not-allowed border border-white/5 bg-slate-800/80 text-slate-500'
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
                                className={`h-8 rounded-lg px-2.5 font-mono-num text-xs font-bold tabular-nums transition-transform ${
                                  can5
                                    ? 'bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 shadow-sm active:scale-[0.97]'
                                    : 'cursor-not-allowed border border-white/5 bg-slate-800/80 text-slate-500'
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
                        className={`rounded-xl border border-l-[3px] p-3 shadow-inner ${
                          isNano
                            ? 'border-white/10 border-l-emerald-400 bg-gradient-to-r from-emerald-950/35 via-slate-950/80 to-slate-950/80'
                            : 'border-white/10 border-l-sky-400 bg-gradient-to-r from-sky-950/35 via-slate-950/80 to-slate-950/80'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="flex min-w-0 flex-1 items-start gap-2.5">
                            <div
                              className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                                isNano
                                  ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300'
                                  : 'border-sky-400/35 bg-sky-500/15 text-sky-300'
                              }`}
                            >
                              {isNano ? <Shield className="h-4 w-4" /> : <Cpu className="h-4 w-4" />}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className="text-xs font-semibold tracking-tight"
                                  style={{ color: proto.accent }}
                                >
                                  {proto.title}
                                </span>
                                <span className="rounded-md border border-white/10 bg-slate-900 px-1.5 py-0.5 font-mono-num text-[10px] font-bold tabular-nums text-slate-200">
                                  Ур. {lv}/{proto.maxLevel}
                                </span>
                              </div>
                              <p className="mt-0.5 text-[11px] leading-snug text-slate-400">
                                {proto.description}
                              </p>
                              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 font-mono-num text-[10.5px] tabular-nums">
                                <span className="rounded-md bg-slate-900/90 px-1.5 py-0.5 font-semibold text-emerald-300">
                                  {proto.formatEffect(lv)}
                                  {!isMax && (
                                    <span className="text-slate-400">
                                      {' '}→ <span className="text-cyan-300">{proto.formatEffect(lv + 1)}</span>
                                    </span>
                                  )}
                                </span>
                                {!isMax && (
                                  <span
                                    className={`inline-flex items-center gap-1 ${
                                      canAfford
                                        ? isNano
                                          ? 'font-semibold text-emerald-300'
                                          : 'font-semibold text-violet-300'
                                        : 'font-bold text-rose-400'
                                    }`}
                                  >
                                    {isNano ? (
                                      <ResourceIcon type="nanites" size={12} />
                                    ) : (
                                      <ResourceIcon type="techData" size={12} />
                                    )}
                                    {cost.toLocaleString('ru-RU')}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={!canAfford}
                            onClick={() => {
                              soundEngine.upgradePick();
                              onUpgradeTechProtocol(proto.id);
                            }}
                            className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-transform ${
                              isMax
                                ? 'cursor-default border border-white/10 bg-slate-800/80 text-slate-500'
                                : canAfford
                                  ? isNano
                                    ? 'bg-gradient-to-r from-emerald-400 to-teal-300 text-slate-950 shadow-sm active:scale-[0.97]'
                                    : 'bg-gradient-to-r from-sky-400 to-cyan-300 text-slate-950 shadow-sm active:scale-[0.97]'
                                  : 'cursor-not-allowed border border-white/5 bg-slate-800/80 text-slate-500'
                            }`}
                          >
                            {isMax ? 'Макс.' : 'Улучшить'}
                          </button>
                        </div>

                        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800/90">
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
                      <section className="rounded-2xl border border-emerald-400/25 bg-slate-900/80 p-3.5 shadow-lg backdrop-blur-md">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="font-display text-sm font-semibold tracking-tight text-emerald-200">
                              Нано-протоколы выживаемости
                            </h3>
                            <p className="mt-0.5 text-xs text-slate-400">
                              Постоянные улучшения за Наниты
                            </p>
                          </div>
                          <Shield className="h-4 w-4 shrink-0 text-emerald-300" />
                        </div>
                        <div className="mt-3 space-y-2.5">
                          {naniteProtos.map(renderProtoCard)}
                        </div>
                      </section>

                      <section className="rounded-2xl border border-sky-400/25 bg-slate-900/80 p-3.5 shadow-lg backdrop-blur-md">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="font-display text-sm font-semibold tracking-tight text-sky-200">
                              Технологические протоколы
                            </h3>
                            <p className="mt-0.5 text-xs text-slate-400">
                              Глобальные улучшения за Техноданные
                            </p>
                          </div>
                          <Cpu className="h-4 w-4 shrink-0 text-sky-300" />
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
                  <section className="rounded-2xl border border-amber-400/25 bg-slate-900/80 p-3.5 shadow-lg backdrop-blur-md">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-display text-sm font-semibold tracking-tight text-slate-100">
                          Усиление Гарнизона
                        </h3>
                        <p className="mt-0.5 font-mono-num text-[11px] font-semibold tabular-nums text-amber-300">
                          Урон +{gb.defenseDamagePct}% · Броня +{gb.fortificationHpPct}% · ИИ +{gb.defenseAttackSpeedPct}%
                        </p>
                        <p className="mt-0.5 font-mono-num text-[11px] font-semibold tabular-nums text-emerald-300">
                          HP Героев +{gb.defenseHeroHpPct}% · Снижение урона -{gb.damageReductionPct}%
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
                        const pct = Math.min(100, (lv / GARRISON_MAX_LEVEL) * 100);
                        const activeBonusText =
                          branch === 'firepower'
                            ? `+${gb.defenseDamagePct}% урона`
                            : branch === 'armor'
                              ? `+${gb.fortificationHpPct}% брони`
                              : branch === 'tactical_ai'
                                ? `+${gb.defenseAttackSpeedPct}% скорости`
                                : `+${gb.defenseHeroHpPct}% HP · -${gb.damageReductionPct}% урона`;
                        const canAfford =
                          !isMax &&
                          progress.alloy >= cost.alloy &&
                          (progress.plasma || 0) >= cost.plasma &&
                          progress.techData >= cost.techData &&
                          (progress.nanites || 0) >= cost.nanites;

                        return (
                          <div
                            key={branch}
                            className={`rounded-xl border p-3 shadow-inner ${
                              branch === 'nano_armor'
                                ? 'border-emerald-400/30 bg-gradient-to-r from-emerald-950/35 via-slate-950/80 to-slate-950/80'
                                : 'border-white/10 bg-slate-950/75'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2.5">
                              <div className="flex min-w-0 items-center gap-2.5">
                                <div
                                  className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-xl border border-white/10 bg-slate-900 font-mono-num tabular-nums"
                                  style={{ borderColor: `${meta.accent}55` }}
                                >
                                  <span className="text-[8.5px] uppercase text-slate-400">Ур</span>
                                  <span className="text-xs font-extrabold leading-none" style={{ color: meta.accent }}>
                                    {lv}
                                  </span>
                                </div>
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span
                                      className="text-xs font-semibold tracking-tight"
                                      style={{ color: meta.accent }}
                                    >
                                      {meta.title}
                                    </span>
                                    <span className="rounded-md bg-slate-900 px-1.5 py-0.5 font-mono-num text-[10px] font-semibold tabular-nums text-emerald-300">
                                      {activeBonusText}
                                    </span>
                                  </div>
                                  <p className="mt-0.5 text-[10.5px] text-slate-400">
                                    {meta.perLevelLabel}
                                  </p>
                                </div>
                              </div>
                              <button
                                type="button"
                                disabled={!canAfford}
                                onClick={() => {
                                  soundEngine.upgradePick();
                                  onUpgradeGarrison(branch);
                                }}
                                className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-transform ${
                                  isMax
                                    ? 'cursor-default border border-white/10 bg-slate-800/80 text-slate-500'
                                    : canAfford
                                      ? branch === 'nano_armor'
                                        ? 'bg-gradient-to-r from-emerald-400 to-teal-300 text-slate-950 shadow-sm active:scale-[0.97]'
                                        : branch === 'tactical_ai'
                                          ? 'bg-gradient-to-r from-violet-400 to-fuchsia-300 text-slate-950 shadow-sm active:scale-[0.97]'
                                          : 'bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 shadow-sm active:scale-[0.97]'
                                      : 'cursor-not-allowed border border-white/5 bg-slate-800/80 text-slate-500'
                                }`}
                              >
                                {isMax ? 'Макс.' : 'Инвестировать'}
                              </button>
                            </div>

                            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800/90">
                              <div
                                className="h-full rounded-full transition-all duration-300"
                                style={{ width: `${pct}%`, backgroundColor: meta.accent }}
                              />
                            </div>

                            {!isMax && (
                              <div className="mt-2 flex flex-wrap items-center gap-2 font-mono-num text-[10.5px] tabular-nums">
                                {cost.alloy > 0 && (
                                  <span
                                    className={`inline-flex items-center gap-1 ${
                                      progress.alloy >= cost.alloy
                                        ? 'text-amber-300'
                                        : 'font-bold text-rose-400'
                                    }`}
                                  >
                                    <ResourceIcon type="alloy" size={12} />
                                    {cost.alloy.toLocaleString('ru-RU')} Сплава
                                  </span>
                                )}
                                {cost.plasma > 0 && (
                                  <span
                                    className={`inline-flex items-center gap-1 ${
                                      (progress.plasma || 0) >= cost.plasma
                                        ? 'text-purple-300'
                                        : 'font-bold text-rose-400'
                                    }`}
                                  >
                                    <ResourceIcon type="plasma" size={12} />
                                    {cost.plasma.toLocaleString('ru-RU')} Плазмы
                                  </span>
                                )}
                                {cost.techData > 0 && (
                                  <span
                                    className={`inline-flex items-center gap-1 ${
                                      progress.techData >= cost.techData
                                        ? 'text-violet-300'
                                        : 'font-bold text-rose-400'
                                    }`}
                                  >
                                    <ResourceIcon type="techData" size={12} />
                                    {cost.techData.toLocaleString('ru-RU')} Техноданных
                                  </span>
                                )}
                                {cost.nanites > 0 && (
                                  <span
                                    className={`inline-flex items-center gap-1 ${
                                      (progress.nanites || 0) >= cost.nanites
                                        ? 'text-emerald-300'
                                        : 'font-bold text-rose-400'
                                    }`}
                                  >
                                    <ResourceIcon type="nanites" size={12} />
                                    {cost.nanites.toLocaleString('ru-RU')} Нанитов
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
            <section className="rounded-2xl border border-white/10 bg-slate-900/80 p-3.5 shadow-lg backdrop-blur-md">
              {/* Header */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-emerald-400/35 bg-emerald-500/15 text-emerald-300">
                      <Radar className="h-4 w-4" />
                    </div>
                    <h3 className="font-display text-sm font-semibold tracking-tight text-slate-100">
                      Ангар Экспедиций
                    </h3>
                    {hangarLv > 0 && (
                      <span className="rounded-md border border-emerald-400/30 bg-emerald-500/15 px-1.5 py-0.5 font-mono-num text-[10px] font-semibold tabular-nums text-emerald-300">
                        Ур. {hangarLv}/{EXPEDITION_HANGAR_MAX_LEVEL}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    {hangarLv > 0 ? (
                      <>
                        <span className="font-semibold text-slate-200 tabular-nums">
                          Активные дроны: {activeExpeditions.length} / {expeditionSlots}
                        </span>
                        {hangarRewardMult > 1.01 && (
                          <span className="ml-2 text-emerald-300 tabular-nums">
                            · Добыча +{Math.round((hangarRewardMult - 1) * 100)}%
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
                    className="shrink-0 rounded-xl bg-gradient-to-r from-emerald-400 via-teal-300 to-emerald-400 px-3 py-1.5 text-xs font-bold text-slate-950 shadow-[0_4px_14px_rgba(52,211,153,0.3)] transition-transform active:scale-[0.97]"
                  >
                    Забрать всё ({readyExpeditionsCount})
                  </button>
                )}
              </div>

              {hangarLv <= 0 ? (
                <button
                  type="button"
                  onClick={() => setSubTab('grid')}
                  className="mt-3 w-full rounded-xl border border-emerald-400/40 bg-emerald-500/15 py-2.5 text-xs font-semibold text-emerald-200 transition-transform active:scale-[0.97]"
                >
                  Перейти к постройке на сетке
                </button>
              ) : (
                <div className="mt-3.5 space-y-4">
                  {/* Top Block: 4 Drone Slots */}
                  <div>
                    <div className="mb-2 flex items-center justify-between text-[10.5px] font-semibold uppercase tracking-wide text-slate-400">
                      <span>Слоты дронов</span>
                      <span className="font-mono-num tabular-nums text-slate-300">
                        Открыто {expeditionSlots} / {EXPEDITION_SLOT_UNLOCK_LEVELS.length}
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
                              className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-950/50 px-3 py-2.5 opacity-65"
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-slate-500">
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
                              className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-cyan-400/30 bg-slate-950/45 px-3 py-2.5"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-slate-200">
                                  Свободный дрон #{idx + 1}
                                </div>
                                <div className="text-[10.5px] text-slate-400">
                                  Выберите маршрут ниже
                                </div>
                              </div>
                              <span className="shrink-0 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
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
                            className={`rounded-xl border p-3 shadow-inner transition-colors ${
                              isDiamond
                                ? 'border-amber-300/55 bg-gradient-to-br from-sky-950/55 via-slate-950/90 to-amber-950/35 shadow-[0_0_18px_rgba(56,189,248,0.18)]'
                                : done
                                  ? 'border-emerald-400/55 bg-gradient-to-br from-emerald-950/35 to-slate-950/85'
                                  : 'border-white/10 bg-slate-950/80'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="rounded-md bg-slate-800/90 px-1.5 py-0.5 font-mono-num text-[9.5px] font-semibold tabular-nums text-slate-400">
                                    #{idx + 1}
                                  </span>
                                  <span className="inline-flex min-w-0 items-center gap-1 truncate text-xs font-semibold text-slate-100">
                                    {isDiamond && <ResourceIcon type="diamonds" size={12} />}
                                    <span className="truncate">{def.name}</span>
                                  </span>
                                </div>
                                <div className="mt-1 flex flex-wrap items-center gap-1.5 font-mono-num text-[11px] tabular-nums">
                                  <Clock
                                    className={`h-3 w-3 shrink-0 ${
                                      done
                                        ? 'text-emerald-300'
                                        : isDiamond
                                          ? 'text-amber-300'
                                          : 'text-slate-400'
                                    }`}
                                  />
                                  <span
                                    className={
                                      done
                                        ? 'font-semibold text-emerald-300'
                                        : isDiamond
                                          ? 'text-sky-200'
                                          : 'text-slate-300'
                                    }
                                  >
                                    {done ? 'Дрон вернулся!' : formatDurationShort(remSec)}
                                  </span>
                                  {slotCrystals > 0 && (
                                    <span className="inline-flex items-center gap-1 rounded-md bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-300">
                                      <ResourceIcon type="crystals" size={10} />+{slotCrystals}
                                    </span>
                                  )}
                                  {(def.rewards.diamonds || 0) > 0 && (
                                    <span className="inline-flex items-center gap-1 rounded-md border border-amber-300/40 bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-bold text-sky-200">
                                      <ResourceIcon type="diamonds" size={10} />+{def.rewards.diamonds}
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
                                className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-transform ${
                                  done
                                    ? isDiamond
                                      ? 'bg-gradient-to-r from-sky-400 via-cyan-300 to-amber-300 text-slate-950 shadow-sm active:scale-[0.97]'
                                      : 'bg-gradient-to-r from-emerald-400 to-teal-300 text-slate-950 shadow-sm active:scale-[0.97]'
                                    : 'cursor-not-allowed border border-white/5 bg-slate-800/80 text-slate-500'
                                }`}
                              >
                                {done ? 'Забрать' : 'В пути'}
                              </button>
                            </div>

                            {/* Progress Bar */}
                            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800/90">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${
                                  done
                                    ? 'bg-emerald-400'
                                    : isDiamond
                                      ? 'bg-gradient-to-r from-sky-400 via-cyan-300 to-amber-300'
                                      : 'bg-gradient-to-r from-cyan-400 to-emerald-400'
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
                    <div className="mb-2 flex items-center justify-between text-[10.5px] font-semibold uppercase tracking-wide text-slate-400">
                      <span>Маршруты экспедиций</span>
                      <span className="text-[10.5px] normal-case text-slate-500">
                        Дальше полёт — ценнее добыча
                      </span>
                    </div>
                    <div className="space-y-2.5">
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
                            className={`rounded-xl border p-3 shadow-inner transition-colors ${
                              isDiamond
                                ? 'border-amber-300/55 bg-gradient-to-br from-sky-950/55 via-slate-900/90 to-amber-950/35 shadow-[0_0_20px_rgba(56,189,248,0.16)]'
                                : 'border-white/10 bg-slate-950/70'
                            }`}
                          >
                            {/* Clean Route Header: Title + Duration Pill + Send Button */}
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {isDiamond && <ResourceIcon type="diamonds" size={13} />}
                                  <span
                                    className={`text-xs font-semibold tracking-tight ${
                                      isDiamond ? 'text-amber-100' : 'text-slate-100'
                                    }`}
                                  >
                                    {ex.name}
                                  </span>
                                  <span
                                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono-num text-[10px] font-semibold tabular-nums ${
                                      isDiamond
                                        ? 'border border-amber-300/40 bg-sky-500/20 text-amber-200'
                                        : 'border border-white/10 bg-slate-900 text-slate-300'
                                    }`}
                                  >
                                    <Clock className="h-2.5 w-2.5" />
                                    {ex.durationLabel}
                                  </span>
                                  {isDiamond && (
                                    <span className="rounded-full border border-sky-400/35 bg-sky-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-sky-200">
                                      Макс. 1
                                    </span>
                                  )}
                                </div>
                                <p className="mt-1 text-[11px] leading-snug text-slate-400">
                                  {ex.description}
                                </p>
                              </div>

                              <button
                                type="button"
                                disabled={!canStart}
                                onClick={() => {
                                  soundEngine.uiClick();
                                  onStartExpedition(ex.id);
                                }}
                                className={`inline-flex shrink-0 items-center justify-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-transform ${
                                  canStart
                                    ? isDiamond
                                      ? 'bg-gradient-to-r from-sky-400 via-cyan-300 to-amber-300 text-slate-950 shadow-sm active:scale-[0.97]'
                                      : 'bg-gradient-to-r from-teal-400 to-cyan-300 text-slate-950 shadow-sm active:scale-[0.97]'
                                    : 'cursor-not-allowed border border-white/5 bg-slate-800/80 text-slate-400'
                                }`}
                              >
                                {locked && <Lock className="h-3 w-3 shrink-0" />}
                                {locked
                                  ? `Ур. ${ex.hangarLevelReq}`
                                  : maxConcurrentReached
                                    ? 'В пути'
                                    : slotsFull
                                      ? 'Занято'
                                      : 'Отправить'}
                              </button>
                            </div>

                            {/* Rewards Mini-Chips */}
                            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 font-mono-num text-[10.5px] tabular-nums">
                              {previewDiamonds > 0 && (
                                <span className="inline-flex items-center gap-1 rounded-full border border-sky-400/45 bg-gradient-to-r from-sky-500/20 to-amber-500/20 px-2 py-0.5 font-bold text-sky-100">
                                  <ResourceIcon type="diamonds" size={11} />+{previewDiamonds} Алмаз
                                </span>
                              )}
                              {previewCrystals > 0 && (
                                <span className="inline-flex items-center gap-1 rounded-full border border-cyan-400/30 bg-cyan-500/15 px-2 py-0.5 font-semibold text-cyan-300">
                                  <ResourceIcon type="crystals" size={10} />+{previewCrystals}
                                </span>
                              )}
                              {previewAlloy > 0 && (
                                <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/20 bg-amber-500/10 px-2 py-0.5 text-amber-300">
                                  <ResourceIcon type="alloy" size={10} />+{previewAlloy}
                                </span>
                              )}
                              {previewPlasma > 0 && (
                                <span className="inline-flex items-center gap-1 rounded-full border border-purple-400/20 bg-purple-500/10 px-2 py-0.5 text-purple-300">
                                  <ResourceIcon type="plasma" size={10} />+{previewPlasma}
                                </span>
                              )}
                              {previewNanites > 0 && (
                                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/20 bg-emerald-500/10 px-2 py-0.5 text-emerald-300">
                                  <ResourceIcon type="nanites" size={10} />+{previewNanites}
                                </span>
                              )}
                              {previewTech > 0 && (
                                <span className="inline-flex items-center gap-1 rounded-full border border-violet-400/20 bg-violet-500/10 px-2 py-0.5 text-violet-300">
                                  <ResourceIcon type="techData" size={10} />+{previewTech}
                                </span>
                              )}
                              {previewCores > 0 && (
                                <span className="inline-flex items-center gap-1 rounded-full border border-rose-400/25 bg-rose-500/15 px-2 py-0.5 font-semibold text-rose-300">
                                  <ResourceIcon type="swarmCores" size={10} />+{previewCores}
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </section>

          {/* Ult Lab Section (replaces old Consumables Workshop) */}
          <section className="rounded-xl border border-purple-500/30 bg-slate-900/70 p-3.5">
            {workshopLv <= 0 ? (
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-bold text-purple-100">
                      Лаборатория Ульт
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Постройте «Лабораторию Ульт» на сетке Цитадели (вкладка «Технологии и Герои») — каждый уровень открывает новую Ульту для Обороны базы.
                    </p>
                  </div>
                  <Sparkles className="h-4 w-4 text-purple-300 shrink-0" />
                </div>
                <button
                  type="button"
                  onClick={() => setSubTab('grid')}
                  className="mt-3 w-full rounded-lg border border-purple-400/45 bg-purple-500/15 py-2 text-xs font-semibold text-purple-200 hover:bg-purple-500/25"
                >
                  Перейти к постройке на сетке
                </button>
              </div>
            ) : (
              <UltLabSelector
                labLevel={workshopLv}
                selectedUltId={base.selectedBaseDefenseUlt}
                onSelectUlt={(ultId) => {
                  soundEngine.uiClick();
                  onSelectBaseDefenseUlt?.(ultId);
                }}
              />
            )}
          </section>
        </div>
        );
      })()}

      {/* TAB 4: BASE DEFENSE 4.0 TACTICAL BRIEFING */}
      {subTab === 'siege' && (() => {
        const basePowerRating =
          defenseStats.turrets * 125 +
          defenseStats.walls * 18 +
          defenseStats.traps * 35 +
          Math.round(defenseStats.totalHp * 0.12);
        const recommendedRating = 340 + base.siegeLevel * 210;
        const readinessRatio = Math.min(1.5, basePowerRating / Math.max(1, recommendedRating));
        const readinessLabel =
          readinessRatio >= 1.0
            ? 'Готовность: Высокая'
            : readinessRatio >= 0.72
              ? 'Готовность: Средняя'
              : 'Готовность: Риск прорыва';
        const readinessClass =
          readinessRatio >= 1.0
            ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
            : readinessRatio >= 0.72
              ? 'border-amber-400/40 bg-amber-500/15 text-amber-300'
              : 'border-rose-400/40 bg-rose-500/15 text-rose-300';

        return (
          <div className="space-y-3">
            <div className="rounded-2xl border border-rose-400/30 bg-gradient-to-br from-rose-950/35 via-slate-900/85 to-slate-900/90 p-3.5 shadow-xl backdrop-blur-md">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/35 bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-rose-200">
                    <span>Осада {base.siegeLevel}</span>
                    <span>·</span>
                    <span>{perimeterLabel}</span>
                  </div>
                  <h3 className="font-display mt-1.5 text-base font-semibold tracking-tight text-slate-100">
                    Оборона Цитадели
                  </h3>
                </div>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-400/35 bg-rose-500/15 text-rose-300 shadow-inner">
                  <Shield className="h-5 w-5" />
                </div>
              </div>

              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                Рой штурмует вашу планировку периметра со всех четырёх сторон. Удержите Командный Центр и получите гарантированные трофеи.
              </p>

              {/* Base Rating vs Recommended Rating */}
              <div className="mt-3 rounded-xl border border-white/10 bg-slate-950/75 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-slate-400">Оценка обороны</span>
                  <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${readinessClass}`}>
                    {readinessLabel}
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2 font-mono-num tabular-nums">
                  <div className="rounded-lg border border-white/10 bg-slate-900/80 px-2.5 py-1.5">
                    <div className="text-[9.5px] text-slate-400">Рейтинг вашей Базы</div>
                    <div className="mt-0.5 text-sm font-bold text-cyan-300">
                      {basePowerRating.toLocaleString('ru-RU')}
                    </div>
                  </div>
                  <div className="rounded-lg border border-white/10 bg-slate-900/80 px-2.5 py-1.5">
                    <div className="text-[9.5px] text-slate-400">Рекомендуемый</div>
                    <div className="mt-0.5 text-sm font-bold text-amber-300">
                      {recommendedRating.toLocaleString('ru-RU')}
                    </div>
                  </div>
                </div>

                {/* Real Grid Defense Metrics */}
                <div className="mt-2.5 grid grid-cols-3 divide-x divide-white/10 border-t border-white/10 pt-2 text-center font-mono-num tabular-nums">
                  <div>
                    <div className="text-xs font-bold text-rose-300">{defenseStats.turrets}</div>
                    <div className="text-[9.5px] text-slate-400">Башен</div>
                  </div>
                  <div>
                    <div className="text-xs font-bold text-cyan-300">
                      {defenseStats.walls} / {defenseStats.traps}
                    </div>
                    <div className="text-[9.5px] text-slate-400">Стен / Ловушек</div>
                  </div>
                  <div>
                    <div className="text-xs font-bold text-amber-300">
                      {defenseStats.totalHp.toLocaleString('ru-RU')}
                    </div>
                    <div className="text-[9.5px] text-slate-400">ОЗ базы</div>
                  </div>
                </div>
              </div>

              {expectedCores > 0 && (
                <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-200">
                  <ResourceIcon type="swarmCores" size={16} />
                  <span>Босс осады: победа принесёт +{expectedCores} Ядро Роя!</span>
                </div>
              )}

              {/* Guaranteed Rewards Chips */}
              <div className="mt-3">
                <div className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wide text-slate-400">
                  Гарантированные награды
                </div>
                <div className="flex flex-wrap items-center gap-1.5 font-mono-num text-[11px] font-semibold tabular-nums">
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/25 bg-amber-500/15 px-2 py-0.5 text-amber-300">
                    <ResourceIcon type="alloy" size={12} />+{expectedAlloy} Сплав
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-violet-400/25 bg-violet-500/15 px-2 py-0.5 text-violet-300">
                    <ResourceIcon type="techData" size={12} />+{expectedTech} Данные
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/25 bg-emerald-500/15 px-2 py-0.5 text-emerald-300">
                    <ResourceIcon type="nanites" size={12} />+{expectedNanites} Наниты
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-cyan-400/25 bg-cyan-500/15 px-2 py-0.5 text-cyan-300">
                    <ResourceIcon type="crystals" size={12} />+{expectedCrystals} Кр.
                  </span>
                </div>
              </div>

              {/* Active Hero Ult selector directly on Citadel Defense prep screen */}
              {(() => {
                const activeUltId = resolveSelectedBaseDefenseUlt(base.selectedBaseDefenseUlt, workshopLv);
                const activeUlt = getBaseDefenseUltById(activeUltId);
                const omega = getUltLabOmegaBonuses(workshopLv);
                const unlockedCount = Math.min(10, Math.max(1, workshopLv));
                const effectivePower = Math.round(activeUlt.powerIndexPct * omega.powerMult);

                return (
                  <div className="mt-3 rounded-xl border border-purple-400/35 bg-purple-950/25 p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <div
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border"
                          style={{
                            backgroundColor: `${activeUlt.color}22`,
                            borderColor: `${activeUlt.color}66`,
                            color: activeUlt.color,
                          }}
                        >
                          <UltIcon icon={activeUlt.icon} className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-bold uppercase tracking-wide text-purple-300">
                              Ульта Героя
                            </span>
                            <span className="rounded bg-slate-900 px-1.5 py-0.5 font-mono-num text-[9.5px] font-bold text-slate-300">
                              Индекс {effectivePower}%
                            </span>
                          </div>
                          <div className="truncate text-xs font-extrabold text-slate-100">
                            {activeUlt.name}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.uiClick();
                          setSiegeUltPickerOpen((v) => !v);
                        }}
                        className="shrink-0 rounded-lg border border-purple-400/50 bg-purple-500/20 px-2.5 py-1.5 text-[11px] font-bold text-purple-100 hover:bg-purple-500/30 active:scale-95"
                      >
                        {siegeUltPickerOpen ? 'Скрыть' : `Сменить (${unlockedCount}/10)`}
                      </button>
                    </div>
                    <p className="mt-1 text-[10.5px] leading-snug text-slate-300">
                      {activeUlt.summary}
                    </p>
                    {siegeUltPickerOpen && (
                      <div className="mt-2.5 border-t border-purple-400/20 pt-2.5">
                        <UltLabSelector
                          labLevel={workshopLv}
                          selectedUltId={base.selectedBaseDefenseUlt}
                          compact
                          onSelectUlt={(ultId) => {
                            soundEngine.uiClick();
                            onSelectBaseDefenseUlt?.(ultId);
                            setSiegeUltPickerOpen(false);
                          }}
                        />
                      </div>
                    )}
                  </div>
                );
              })()}

              {adminMode && adminBattleBuild && onChangeAdminBattleBuild && (
                <div className="mt-3">
                  <AdminPreBattleBuilder
                    mode="base_defense"
                    progress={progress}
                    build={adminBattleBuild}
                    onChange={onChangeAdminBattleBuild}
                    onApplyToProfile={onApplyAdminBattleBuildToProfile}
                  />
                </div>
              )}

              <button
                type="button"
                data-tutorial-target="base-start-siege"
                data-story-target="base-siege-start"
                onClick={() => {
                  soundEngine.uiClick();
                  onStartBaseSiege();
                }}
                className="mt-3.5 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-500 via-rose-500 to-orange-500 px-4 text-sm font-bold text-white whitespace-nowrap shadow-[0_6px_22px_rgba(244,63,94,0.4)] transition-transform hover:brightness-105 active:scale-[0.97]"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Начать Оборону (Осада {base.siegeLevel})</span>
              </button>
            </div>
          </div>
        );
      })()}
        </div>
      )}

      {/* SUMMARY MODAL: Бонусы базы (Mastery Lv.10 & Lv.15) */}
      {masteryModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/80 p-2.5 backdrop-blur-sm sm:items-center sm:p-3"
          onClick={() => setMasteryModalOpen(false)}
        >
          <div
            className="flex max-h-[84dvh] w-full max-w-[430px] flex-col overflow-hidden rounded-2xl border border-amber-400/35 bg-slate-900/92 shadow-[0_20px_50px_rgba(2,6,23,0.9)] backdrop-blur-md"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drag handle */}
            <div className="flex justify-center pt-2 pb-0.5 bg-slate-950/75">
              <div className="h-1 w-10 rounded-full bg-white/20" />
            </div>
            <div className="flex items-center justify-between border-b border-white/10 bg-slate-950/75 px-4 pb-3 pt-1.5">
              <div>
                <div className="flex items-center gap-2 font-display text-sm font-semibold tracking-tight text-amber-200">
                  <Sparkles className="h-4 w-4 text-amber-300" />
                  <span>Бонусы базы</span>
                </div>
                <div className="mt-0.5 font-mono-num text-[10.5px] tabular-nums text-slate-400">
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
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-slate-900/80 text-slate-400 transition-transform hover:text-slate-100 active:scale-[0.95]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-2.5 overflow-y-auto custom-scroll p-3.5 text-xs">
              {masteryBonuses.unlockedCount === 0 ? (
                <div className="rounded-xl border border-white/10 bg-slate-950/70 p-4 text-center">
                  <div className="font-display text-sm font-semibold text-slate-200">
                    Модули Мастерства пока не активированы
                  </div>
                  <p className="mt-1.5 text-[11.5px] leading-relaxed text-slate-400">
                    Прокачайте любое здание до <span className="font-semibold text-violet-300">Ур. 10</span> или{' '}
                    <span className="font-semibold text-amber-300">Ур. 15</span> и откройте его панель на карте
                    базы, чтобы активировать постоянные двойные баффы за{' '}
                    <span className="font-semibold text-rose-300">Ядра Роя</span> (10 и 30 Ядер).
                  </p>
                  <p className="mt-1.5 text-[10.5px] text-slate-500">
                    1 покупка навсегда усиливает все постройки этого типа на Базе и одновременно даёт бонус в
                    Кампании, Боссах, Рейде и Бездне.
                  </p>
                </div>
              ) : (
                <>
                  {/* Base & Citadel Defense section (Teal accent) */}
                  <div className="rounded-xl border border-teal-400/35 bg-gradient-to-br from-teal-950/35 via-slate-950/80 to-slate-950/80 p-3 shadow-inner">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="font-display text-xs font-semibold tracking-tight text-teal-200">
                        🏰 Бонусы Базы и Обороны
                      </span>
                      <span className="rounded-md bg-teal-500/15 px-1.5 py-0.5 font-mono-num text-[10px] font-semibold tabular-nums text-teal-300">
                        {masterySummary.baseLines.length} эфф.
                      </span>
                    </div>
                    {masterySummary.baseLines.length === 0 ? (
                      <div className="text-[11px] text-slate-500">Нет активных бонусов</div>
                    ) : (
                      <ul className="space-y-1.5 text-[11.5px] text-slate-200">
                        {masterySummary.baseLines.map((line) => (
                          <li
                            key={line.label}
                            className="flex items-center justify-between gap-2 rounded-lg bg-slate-900/55 px-2 py-1"
                          >
                            <span className="flex items-start gap-1.5 text-slate-300">
                              <span className="text-teal-400">•</span>
                              <span>{line.label}</span>
                            </span>
                            <span className="shrink-0 font-mono-num font-bold tabular-nums text-teal-300">
                              {line.value}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {/* Campaign & Battles section (Amber-Violet accent) */}
                  <div className="rounded-xl border border-amber-400/35 bg-gradient-to-br from-purple-950/30 via-slate-950/80 to-amber-950/25 p-3 shadow-inner">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 font-display text-xs font-semibold tracking-tight text-amber-200">
                        <Swords className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                        <span>Бонусы Кампании и Боёв</span>
                      </span>
                      <span className="rounded-md bg-amber-500/15 px-1.5 py-0.5 font-mono-num text-[10px] font-semibold tabular-nums text-amber-300">
                        {masterySummary.campaignLines.length} эфф.
                      </span>
                    </div>
                    {masterySummary.campaignLines.length === 0 ? (
                      <div className="text-[11px] text-slate-500">Нет активных бонусов</div>
                    ) : (
                      <ul className="space-y-1.5 text-[11.5px] text-slate-200">
                        {masterySummary.campaignLines.map((line) => (
                          <li
                            key={line.label}
                            className="flex items-center justify-between gap-2 rounded-lg bg-slate-900/55 px-2 py-1"
                          >
                            <span className="flex items-start gap-1.5 text-slate-300">
                              <span className="text-amber-400">•</span>
                              <span>{line.label}</span>
                            </span>
                            <span className="flex shrink-0 items-center gap-1 font-mono-num font-bold tabular-nums text-amber-300">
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
                    <span className="font-mono-num font-bold tabular-nums text-slate-200">
                      -{Math.round(MASTERY_MAX_DAMAGE_REDUCTION * 100)}%
                    </span>
                    , ускорение перезарядки навыков до{' '}
                    <span className="font-mono-num font-bold tabular-nums text-slate-200">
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
