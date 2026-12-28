import React, { useMemo, useState } from 'react';
import {
  ArrowUpCircle,
  Check,
  Lock,
  Sparkles,
  X,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { ResourceIcon } from './ResourceIcon';
import { getBuildingById } from '../data/baseConfig';
import {
  computeSkillPowerRating,
  getPreviousBranchSkill,
  getSkillById,
  getSkillCombatProfile,
  getSkillCooldownForLevel,
  getSkillInspectorNumbers,
  getSkillSynthesisStatus,
  getSkillTierBadgeMeta,
  getSkillUpgradeAlloyCost,
  getSkillUpgradeCost,
  SKILLS_CATALOG,
} from '../data/campaign';
import { SKILL_BRANCHES } from '../data/skillsExpansion';
import { PlayerProgress, SkillBranch, SkillDef, SkillId } from '../types/game';
import { HorizontalScrollStrip } from './HorizontalScrollStrip';
import { SkillEmblem } from './SkillSelector';

const SLOT_NUMS = ['1', '2', '3'] as const;

interface LabTechTreeViewProps {
  progress: PlayerProgress;
  onSynthesizeSkill: (skillId: SkillId) => void;
  onUpgradeSkill: (skillId: SkillId) => void;
  onEquipSkill: (skillId: SkillId, targetSlotIndex?: number) => void;
}

export const LabTechTreeView: React.FC<LabTechTreeViewProps> = ({
  progress,
  onSynthesizeSkill,
  onUpgradeSkill,
  onEquipSkill,
}) => {
  const [selectedBranch, setSelectedBranch] = useState<SkillBranch>('assault');
  const [activeSlotIndex, setActiveSlotIndex] = useState<0 | 1 | 2>(0);
  const [inspectedSkillId, setInspectedSkillId] = useState<SkillId | null>(null);

  const labLv = progress.base?.buildings.synthesis_lab || 0;
  const labTier = labLv <= 0 ? 0 : labLv >= 8 ? 6 : Math.min(5, Math.ceil(labLv / 2));

  const branchMeta = useMemo(
    () => SKILL_BRANCHES.find((b) => b.id === selectedBranch) || SKILL_BRANCHES[0],
    [selectedBranch]
  );

  const weakestEquippedPower = useMemo(() => {
    const equipped = progress.equippedSkills || [];
    if (equipped.length === 0) return 100;
    return Math.min(
      ...equipped.map(
        (id) => computeSkillPowerRating(id, progress.skillLevels[id] || 1).powerPct
      )
    );
  }, [progress.equippedSkills, progress.skillLevels]);

  // Group branch skills by tier (1..6), supporting Tier 6 Quantum synthesis
  const tierGroups = useMemo(() => {
    const branchSkills = SKILLS_CATALOG.filter((s) => s.branch === selectedBranch);
    const tiers: Array<{ tier: 1 | 2 | 3 | 4 | 5 | 6; skills: SkillDef[] }> = [];
    for (const t of [1, 2, 3, 4, 5, 6] as const) {
      const list = branchSkills.filter((s) => s.tier === t);
      if (list.length > 0) {
        tiers.push({ tier: t, skills: list });
      }
    }
    return tiers;
  }, [selectedBranch]);

  const inspectedSkill = inspectedSkillId ? getSkillById(inspectedSkillId) : null;
  const inspectedSynth = inspectedSkill ? getSkillSynthesisStatus(progress, inspectedSkill) : null;
  const inspectedLv = inspectedSkill
    ? inspectedSynth?.unlocked
      ? progress.skillLevels[inspectedSkill.id] || 1
      : 1
    : 1;
  const inspectedIsMax = inspectedSkill ? inspectedLv >= inspectedSkill.maxLevel : false;
  const inspectedNextLv = inspectedSkill
    ? Math.min(inspectedSkill.maxLevel, inspectedLv + 1)
    : 1;
  const inspectedCdNow = inspectedSkill ? getSkillCooldownForLevel(inspectedSkill, inspectedLv) : 0;
  const inspectedCdNext = inspectedSkill
    ? getSkillCooldownForLevel(inspectedSkill, inspectedNextLv)
    : 0;
  const inspectedRatingNow = inspectedSkill
    ? computeSkillPowerRating(inspectedSkill.id, inspectedLv)
    : null;
  const inspectedRatingNext = inspectedSkill
    ? computeSkillPowerRating(inspectedSkill.id, inspectedNextLv)
    : null;
  const inspectedProfile = inspectedSkill ? getSkillCombatProfile(inspectedSkill.id) : null;
  const inspectedTierMeta = inspectedSkill ? getSkillTierBadgeMeta(inspectedSkill.tier) : null;
  const inspectedPrevSkill = inspectedSkill
    ? getPreviousBranchSkill(SKILLS_CATALOG, inspectedSkill)
    : null;
  const inspectedPrevPct =
    inspectedPrevSkill && inspectedRatingNow
      ? Math.round(
          ((inspectedRatingNow.powerPct -
            computeSkillPowerRating(inspectedPrevSkill.id, 1).powerPct) /
            Math.max(1, computeSkillPowerRating(inspectedPrevSkill.id, 1).powerPct)) *
            100
        )
      : null;
  const inspectedNumbers = inspectedSkill
    ? getSkillInspectorNumbers(inspectedSkill, inspectedLv)
    : [];

  const inspectedCrystalCost = inspectedSkill ? getSkillUpgradeCost(inspectedSkill, inspectedLv) : 0;
  const inspectedAlloyCost = inspectedSkill
    ? getSkillUpgradeAlloyCost(inspectedSkill, inspectedLv)
    : 0;
  const inspectedCanUpgrade = Boolean(
    inspectedSkill &&
      inspectedSynth?.unlocked &&
      !inspectedIsMax &&
      progress.crystals >= inspectedCrystalCost &&
      progress.alloy >= inspectedAlloyCost
  );

  const inspectedSlotIdx = inspectedSkill ? progress.equippedSkills.indexOf(inspectedSkill.id) : -1;

  return (
    <div className="space-y-3">
      {/* Lab Header & Active Q/W/E Combat Loadout */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="font-semibold text-violet-300">
            {labLv > 0
              ? `Лаборатория ур.${labLv} · Доступен Тир ${labTier}`
              : 'Лаборатория не построена · Построй её на сетке'}
          </span>
          <span className="font-mono-num text-[11px] text-slate-400">
            Слот {SLOT_NUMS[activeSlotIndex]}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {[0, 1, 2].map((slotIdx) => {
            const sId = progress.equippedSkills[slotIdx] ?? SKILLS_CATALOG[slotIdx].id;
            const sDef = getSkillById(sId);
            const lv = progress.skillLevels[sId] || 1;
            const rating = computeSkillPowerRating(sDef.id, lv);
            const isSelected = activeSlotIndex === slotIdx;
            return (
              <button
                key={slotIdx}
                type="button"
                onClick={() => {
                  soundEngine.uiTab();
                  setActiveSlotIndex(slotIdx as 0 | 1 | 2);
                }}
                className={`flex min-h-[54px] flex-col justify-between gap-1 rounded-lg border px-2 py-1.5 text-left transition-all ${
                  isSelected ? 'bg-slate-800' : 'border-slate-800 bg-slate-950/75'
                }`}
                style={isSelected ? { borderColor: sDef.accent } : undefined}
              >
                <div className="flex w-full items-center justify-between gap-1 font-mono-num text-[11px]">
                  <span className="flex items-center gap-1 font-bold" style={{ color: sDef.accent }}>
                    <SkillEmblem skill={sDef} size={18} level={lv} />
                    <span>#{SLOT_NUMS[slotIdx]}</span>
                  </span>
                  <span className="text-teal-300">{rating.powerPct}%</span>
                </div>
                <div className="line-clamp-2 text-[11px] font-medium leading-tight text-slate-200">
                  {sDef.name}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 7 Branch Selector Tabs */}
      <HorizontalScrollStrip className="flex gap-1.5 pb-1 pr-3">
        {SKILL_BRANCHES.map((branch) => {
          const active = selectedBranch === branch.id;
          const branchList = SKILLS_CATALOG.filter((s) => s.branch === branch.id);
          const unlockedCount = branchList.filter((s) => progress.unlockedSkills.includes(s.id)).length;
          return (
            <button
              key={branch.id}
              type="button"
              onClick={() => {
                soundEngine.uiClick();
                setSelectedBranch(branch.id);
                setInspectedSkillId(null);
              }}
              className={`min-h-[40px] shrink-0 rounded-lg border px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                active
                  ? 'bg-slate-800 text-slate-100'
                  : 'border-slate-800 bg-slate-950/70 text-slate-400 hover:text-slate-200'
              }`}
              style={active ? { borderColor: branch.accent, color: branch.accent } : undefined}
            >
              {branch.name}{' '}
              <span className="font-mono-num text-[11px] opacity-75">
                {unlockedCount}/{branchList.length}
              </span>
            </button>
          );
        })}
      </HorizontalScrollStrip>

      {/* Interactive Branch Tree Canvas Card */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-800 bg-[#070B14] p-3.5">
        <div className="mb-3 flex items-center justify-between gap-2 border-b border-slate-800/80 pb-2 text-xs">
          <div className="min-w-0">
            <span className="font-semibold" style={{ color: branchMeta.accent }}>
              Ветка «{branchMeta.name}»
            </span>
            <span className="ml-2 text-slate-400">· {branchMeta.subtitle}</span>
          </div>
          <span className="shrink-0 font-mono-num text-[11px] text-slate-500">
            Нажмите на узел
          </span>
        </div>

        <div className="relative space-y-2">
          {tierGroups.map((group, gIdx) => {
            const prevGroup = gIdx > 0 ? tierGroups[gIdx - 1] : null;
            const anyPrevUnlocked = prevGroup
              ? prevGroup.skills.some((s) => progress.unlockedSkills.includes(s.id))
              : true;
            const anyCurrUnlocked = group.skills.some((s) => progress.unlockedSkills.includes(s.id));
            const conduitActive = anyPrevUnlocked && anyCurrUnlocked;

            return (
              <React.Fragment key={group.tier}>
                {/* Animated SVG Energy Conduit between Tiers */}
                {gIdx > 0 && (
                  <div className="flex justify-center">
                    <svg width="160" height="22" viewBox="0 0 160 22" fill="none">
                      {prevGroup && prevGroup.skills.length === 1 && group.skills.length === 1 && (
                        <line
                          x1="80"
                          y1="0"
                          x2="80"
                          y2="22"
                          stroke={conduitActive ? branchMeta.accent : '#334155'}
                          strokeWidth={conduitActive ? 2.4 : 1.5}
                          strokeDasharray={conduitActive ? undefined : '4 3'}
                          strokeOpacity={conduitActive ? 0.9 : 0.65}
                        />
                      )}
                      {prevGroup && prevGroup.skills.length === 2 && group.skills.length === 1 && (
                        <>
                          <path
                            d="M42 0 V10 H80 V22"
                            stroke={conduitActive ? branchMeta.accent : '#334155'}
                            strokeWidth={conduitActive ? 2.2 : 1.5}
                            strokeDasharray={conduitActive ? undefined : '4 3'}
                          />
                          <path
                            d="M118 0 V10 H80 V22"
                            stroke={conduitActive ? branchMeta.accent : '#334155'}
                            strokeWidth={conduitActive ? 2.2 : 1.5}
                            strokeDasharray={conduitActive ? undefined : '4 3'}
                          />
                        </>
                      )}
                      {prevGroup && prevGroup.skills.length === 1 && group.skills.length === 2 && (
                        <>
                          <path
                            d="M80 0 V10 H42 V22"
                            stroke={conduitActive ? branchMeta.accent : '#334155'}
                            strokeWidth={conduitActive ? 2.2 : 1.5}
                            strokeDasharray={conduitActive ? undefined : '4 3'}
                          />
                          <path
                            d="M80 0 V10 H118 V22"
                            stroke={conduitActive ? branchMeta.accent : '#334155'}
                            strokeWidth={conduitActive ? 2.2 : 1.5}
                            strokeDasharray={conduitActive ? undefined : '4 3'}
                          />
                        </>
                      )}
                      {prevGroup && prevGroup.skills.length === 2 && group.skills.length === 2 && (
                        <>
                          <line
                            x1="42"
                            y1="0"
                            x2="42"
                            y2="22"
                            stroke={conduitActive ? branchMeta.accent : '#334155'}
                            strokeWidth={2}
                          />
                          <line
                            x1="118"
                            y1="0"
                            x2="118"
                            y2="22"
                            stroke={conduitActive ? branchMeta.accent : '#334155'}
                            strokeWidth={2}
                          />
                        </>
                      )}
                      {conduitActive && (
                        <circle cx="80" cy="11" r="2.8" fill={branchMeta.accent} />
                      )}
                    </svg>
                  </div>
                )}

                {/* Tier Node Row */}
                <div className="flex items-stretch gap-2">
                  <div className="flex w-7 shrink-0 flex-col items-center justify-center rounded-lg border border-slate-800/70 bg-slate-900/50 font-mono-num text-[11px] font-bold text-slate-400">
                    Т{group.tier}
                  </div>
                  <div
                    className={`grid flex-1 gap-2 ${
                      group.skills.length > 1 ? 'grid-cols-1 min-[400px]:grid-cols-2' : 'grid-cols-1'
                    }`}
                  >
                    {group.skills.map((def) => {
                      const synth = getSkillSynthesisStatus(progress, def);
                      const unlocked = synth.unlocked;
                      const lv = unlocked ? progress.skillLevels[def.id] || 1 : 1;
                      const rating = computeSkillPowerRating(def.id, lv);
                      const tierMeta = getSkillTierBadgeMeta(def.tier);
                      const prevSkill = getPreviousBranchSkill(SKILLS_CATALOG, def);
                      const prevRating = prevSkill
                        ? computeSkillPowerRating(prevSkill.id, 1).powerPct
                        : null;
                      const vsPrevPct =
                        prevRating && prevRating > 0
                          ? Math.round(((rating.lv1PowerPct - prevRating) / prevRating) * 100)
                          : null;
                      const equippedIdx = progress.equippedSkills.indexOf(def.id);
                      const isInspected = inspectedSkillId === def.id;

                      return (
                        <button
                          key={def.id}
                          type="button"
                          onClick={() => {
                            soundEngine.uiClick();
                            setInspectedSkillId(def.id);
                          }}
                          className={`relative flex items-center gap-2 rounded-xl border p-2 text-left transition-all active:scale-[0.98] ${
                            isInspected
                              ? 'bg-slate-800/95'
                              : unlocked
                                ? 'bg-slate-900/80 hover:bg-slate-800/70'
                                : synth.canSynthesize
                                  ? 'border-violet-400/60 bg-violet-950/25'
                                  : 'border-slate-800/70 bg-slate-950/75 opacity-80'
                          }`}
                          style={
                            isInspected
                              ? {
                                  borderColor: def.accent,
                                  boxShadow: `0 0 14px -5px ${def.accent}`,
                                }
                              : unlocked
                                ? { borderColor: `${def.accent}55` }
                                : undefined
                          }
                        >
                          <SkillEmblem
                            skill={def}
                            size={34}
                            level={unlocked ? lv : undefined}
                            locked={!unlocked}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1">
                              <span
                                className={`shrink-0 rounded border px-1 font-mono-num text-[11px] font-bold ${tierMeta.bgClass} ${tierMeta.borderClass} ${tierMeta.textClass}`}
                              >
                                {tierMeta.shortLabel}
                              </span>
                              <span className="truncate text-[11px] font-semibold text-slate-100">
                                {def.name}
                              </span>
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-mono-num text-[11px]">
                              <span className="font-bold text-teal-300">
                                Мощь {rating.powerPct}%
                              </span>
                              {vsPrevPct !== null && vsPrevPct > 0 && (
                                <span className="text-emerald-400">+{vsPrevPct}% к пред.</span>
                              )}
                            </div>
                            <div className="mt-0.5 flex items-center gap-1.5 text-[11px]">
                              {unlocked ? (
                                <span className="font-mono-num font-bold" style={{ color: def.accent }}>
                                  Ур.{lv}/{def.maxLevel}
                                </span>
                              ) : synth.canSynthesize ? (
                                <span className="font-semibold text-violet-300">Готов к синтезу</span>
                              ) : (
                                <span className="flex items-center gap-0.5 text-slate-500">
                                  <Lock className="h-3 w-3" />
                                  Лаб.{def.synthesis?.labLevel ?? 1}
                                </span>
                              )}
                            </div>
                          </div>

                          {equippedIdx !== -1 && (
                            <span
                              className="shrink-0 rounded bg-slate-950 px-1.5 py-0.5 font-mono-num text-[11px] font-bold"
                              style={{ color: def.accent }}
                            >
                              #{SLOT_NUMS[equippedIdx]}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Bottom Inspector Drawer for Selected Tech Node */}
      {inspectedSkill && inspectedSynth && inspectedRatingNow && inspectedRatingNext && inspectedTierMeta && (
        <div
          className="rounded-2xl border bg-[#0C1322] p-3.5 shadow-xl"
          style={{ borderColor: `${inspectedSkill.accent}66` }}
        >
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex min-w-0 items-start gap-2.5">
              <SkillEmblem
                skill={inspectedSkill}
                size={44}
                level={inspectedSynth.unlocked ? inspectedLv : undefined}
                locked={!inspectedSynth.unlocked}
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`rounded border px-1.5 py-0.5 font-mono-num text-[11px] font-bold ${inspectedTierMeta.bgClass} ${inspectedTierMeta.borderClass} ${inspectedTierMeta.textClass}`}
                  >
                    {inspectedTierMeta.label}
                  </span>
                  <h4 className="text-sm font-bold text-slate-100">{inspectedSkill.name}</h4>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-1.5 font-mono-num text-[11px]">
                  <span className="rounded border border-teal-500/35 bg-teal-950/50 px-1.5 py-0.5 font-bold text-teal-300">
                    Мощь: {inspectedRatingNow.powerPct}%
                    {inspectedSynth.unlocked && !inspectedIsMax && (
                      <> → {inspectedRatingNext.powerPct}%</>
                    )}
                  </span>
                  {inspectedPrevPct !== null && inspectedPrevPct > 0 && (
                    <span className="rounded border border-emerald-500/35 bg-emerald-950/40 px-1.5 py-0.5 font-bold text-emerald-300">
                      +{inspectedPrevPct}% к предыдущему
                    </span>
                  )}
                  {inspectedSlotIdx === -1 && (
                    <span
                      className={`rounded border px-1.5 py-0.5 font-bold ${
                        inspectedRatingNow.powerPct >= weakestEquippedPower
                          ? 'border-emerald-500/35 bg-emerald-950/40 text-emerald-300'
                          : 'border-rose-500/35 bg-rose-950/40 text-rose-300'
                      }`}
                    >
                      {inspectedRatingNow.powerPct >= weakestEquippedPower
                        ? `+${inspectedRatingNow.powerPct - weakestEquippedPower}% к слабому слоту`
                        : `${inspectedRatingNow.powerPct - weakestEquippedPower}% к слабому слоту`}
                    </span>
                  )}
                </div>
                <div className="mt-1 text-[11px] font-semibold" style={{ color: inspectedSkill.accent }}>
                  {inspectedSkill.shortHint}
                </div>
              </div>
            </div>
            <button
              type="button"
              aria-label="Закрыть детали навыка"
              onClick={() => setInspectedSkillId(null)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-slate-950/70 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* 1. Base Effect */}
          <div className="mt-2.5 rounded-lg border border-slate-800/80 bg-slate-950/60 p-2.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Основной эффект
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-200">
              {inspectedSkill.description}
            </p>
          </div>

          {/* 2. Tier Bonus (Tier III–VI) */}
          {inspectedSkill.tier >= 3 && (inspectedSkill.tierBonusLabel || inspectedProfile?.tierBonusSummary) && (
            <div className="mt-2 rounded-lg border border-emerald-500/30 bg-emerald-950/25 p-2.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                Бонус {inspectedTierMeta.label}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-emerald-200">
                {inspectedSkill.tierBonusLabel || inspectedProfile?.tierBonusSummary}
              </p>
            </div>
          )}

          {/* 3. Concrete Params at Lv X -> Lv X+1 */}
          <div className="mt-2 rounded-lg border border-slate-800/90 bg-slate-950/75 p-2.5">
            <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-400">
              <span>
                Параметры на Ур.{inspectedLv}
                {inspectedSynth.unlocked && !inspectedIsMax ? ` → Ур.${inspectedNextLv}` : ''}
              </span>
              <span className="font-mono-num text-teal-300">
                {inspectedSkill.upgradeBonusLabel}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-[11px]">
              {inspectedNumbers.map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between gap-1 rounded border border-slate-800/80 bg-slate-900/60 px-2 py-1"
                >
                  <span className="truncate text-slate-400">{row.label}</span>
                  <span className="font-mono-num shrink-0 font-bold text-slate-100">
                    {row.current}
                    {inspectedSynth.unlocked && row.next && (
                      <span className="ml-1 text-teal-300">→ {row.next}</span>
                    )}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {inspectedSynth.unlocked ? (
            <div className="mt-3 space-y-2.5 border-t border-slate-800/90 pt-2.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-400">Уровень и перезарядка</span>
                <span className="font-mono-num font-bold text-slate-100">
                  Ур.{inspectedLv}/{inspectedSkill.maxLevel} · {inspectedCdNow}с
                  {!inspectedIsMax && (
                    <span className="ml-1 text-teal-300">→ {inspectedCdNext}с</span>
                  )}
                </span>
              </div>

              {/* Level progress segments */}
              <div className="flex gap-1">
                {Array.from({ length: inspectedSkill.maxLevel }).map((_, i) => (
                  <div
                    key={i}
                    className="h-1.5 flex-1 rounded-xs transition-colors"
                    style={{
                      backgroundColor:
                        i < inspectedLv ? inspectedSkill.accent : '#1E293B',
                    }}
                  />
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {[0, 1, 2].map((sIdx) => {
                    const isHere = inspectedSlotIdx === sIdx;
                    return (
                      <button
                        key={sIdx}
                        type="button"
                        onClick={() => {
                          soundEngine.uiClick();
                          setActiveSlotIndex(sIdx as 0 | 1 | 2);
                          onEquipSkill(inspectedSkill.id, sIdx);
                        }}
                        className={`flex min-h-[42px] items-center gap-1 rounded-lg border px-2.5 py-1 font-mono-num text-xs font-bold whitespace-nowrap transition-all ${
                          isHere
                            ? 'border-teal-400/70 bg-teal-400/15 text-teal-200'
                            : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-500'
                        }`}
                      >
                        {isHere && <Check className="h-3 w-3" />}
                        <span>Слот {SLOT_NUMS[sIdx]}</span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  disabled={!inspectedCanUpgrade}
                  onClick={() => {
                    soundEngine.upgradePick();
                    onUpgradeSkill(inspectedSkill.id);
                  }}
                  className={`flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-all ${
                    inspectedIsMax
                      ? 'bg-slate-800 text-slate-500 cursor-default'
                      : inspectedCanUpgrade
                        ? 'bg-teal-400 text-slate-950 hover:bg-teal-300 active:scale-95'
                        : 'bg-slate-800/80 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {inspectedIsMax ? (
                    <span>Макс. ур.</span>
                  ) : (
                    <>
                      <ArrowUpCircle className="h-3.5 w-3.5" />
                      <span className="flex items-center gap-1 font-mono-num tabular-nums">
                        <ResourceIcon type="crystals" size={12} />
                        {inspectedCrystalCost}
                        <ResourceIcon type="alloy" size={12} className="ml-1" />
                        {inspectedAlloyCost}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : (
            inspectedSkill.synthesis && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/90 pt-2.5">
                <div className="space-y-0.5 text-[11px]">
                  <div className="text-slate-300">
                    <span className={inspectedSynth.labMet ? 'text-teal-300' : 'text-rose-400'}>
                      Лаборатория ур.{inspectedSkill.synthesis.labLevel}
                    </span>
                    {' · '}
                    <span className={inspectedSynth.buildingMet ? 'text-teal-300' : 'text-rose-400'}>
                      {getBuildingById(inspectedSkill.synthesis.buildingId).shortName} ур.
                      {inspectedSkill.synthesis.buildingLevel}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5 font-mono-num tabular-nums">
                    <span
                      className={`flex items-center gap-1 ${
                        inspectedSynth.alloyMet ? 'text-amber-300' : 'text-rose-400'
                      }`}
                    >
                      <ResourceIcon type="alloy" size={12} />
                      {inspectedSkill.synthesis.alloyCost} Сплава
                    </span>
                    <span
                      className={`flex items-center gap-1 ${
                        inspectedSynth.techMet ? 'text-violet-300' : 'text-rose-400'
                      }`}
                    >
                      <ResourceIcon type="techData" size={12} />
                      {inspectedSkill.synthesis.techDataCost} Техноданных
                    </span>
                    {(inspectedSkill.synthesis.swarmCoreCost ?? 0) > 0 && (
                      <span
                        className={`flex items-center gap-1 ${
                          inspectedSynth.coreMet ? 'text-rose-300' : 'text-rose-400'
                        }`}
                      >
                        <ResourceIcon type="swarmCores" size={12} />
                        Ядра ×{inspectedSkill.synthesis.swarmCoreCost}
                      </span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!inspectedSynth.canSynthesize}
                  onClick={() => {
                    soundEngine.upgradePick();
                    soundEngine.synthUnlock();
                  onSynthesizeSkill(inspectedSkill.id);
                  }}
                  className={`flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold whitespace-nowrap transition-all ${
                    inspectedSynth.canSynthesize
                      ? 'bg-violet-400 text-slate-950 hover:bg-violet-300 active:scale-95'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Синтезировать</span>
                </button>
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
};
