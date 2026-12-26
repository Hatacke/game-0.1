import React, { useState } from 'react';
import { Check, Lock } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { ResourceIcon } from './ResourceIcon';
import { getBuildingById } from '../data/baseConfig';
import {
  computeSkillPowerRating,
  getSkillById,
  getSkillCooldownForLevel,
  getSkillSynthesisStatus,
  getSkillTierBadgeMeta,
  getSkillUpgradeAlloyCost,
  getSkillUpgradeCost,
  SKILLS_CATALOG,
} from '../data/campaign';
import { SKILL_BRANCHES } from '../data/skillsExpansion';
import { PlayerProgress, SkillBranch, SkillDef, SkillId } from '../types/game';
import { HorizontalScrollStrip } from './HorizontalScrollStrip';

const SLOT_KEYS = ['Q', 'W', 'E'] as const;

interface SkillSelectorProps {
  progress: PlayerProgress;
  onEquipSkill: (skillId: SkillId, targetSlotIndex?: number) => void;
  onUpgradeSkill?: (skillId: SkillId) => void;
  onSynthesizeSkill?: (skillId: SkillId) => void;
  mode?: 'full' | 'compact';
}

export const SkillEmblem: React.FC<{
  skill: SkillDef;
  size?: number;
  level?: number;
  locked?: boolean;
}> = ({ skill, size = 32, level, locked = false }) => {
  const c = locked ? '#64748B' : skill.accent;

  const renderInner = () => {
    switch (skill.id) {
      case 'pulse_wave':
        return (
          <g>
            <path d="M7 22 Q18 11 29 22" stroke={c} strokeWidth="1.9" strokeLinecap="round" />
            <path d="M10.5 26 Q18 18 25.5 26" stroke={c} strokeOpacity="0.65" strokeWidth="1.5" strokeLinecap="round" />
            <path d="M12 13.5 Q18 8 24 13.5" stroke="#CCFBF1" strokeWidth="1.6" strokeLinecap="round" />
          </g>
        );
      case 'orbital_beam':
        return (
          <g>
            <rect x="15" y="5" width="6" height="23" rx="1.5" fill={c} fillOpacity="0.38" />
            <line x1="18" y1="5" x2="18" y2="28" stroke="#FEF3C7" strokeWidth="2.3" />
            <ellipse cx="18" cy="27.5" rx="8.5" ry="2.6" stroke={c} strokeWidth="1.4" />
          </g>
        );
      case 'stasis_storm':
        return (
          <g>
            <circle cx="18" cy="18" r="8.5" stroke={c} strokeWidth="1.6" strokeDasharray="3 2.5" />
            <circle cx="18" cy="18" r="4.2" fill={c} fillOpacity="0.5" stroke="#EDE9FE" strokeWidth="1.3" />
            <line x1="18" y1="7" x2="18" y2="11" stroke={c} strokeWidth="1.6" />
            <line x1="18" y1="25" x2="18" y2="29" stroke={c} strokeWidth="1.6" />
          </g>
        );
      case 'gravity_well':
        return (
          <g>
            <circle cx="18" cy="18" r="9" stroke={c} strokeWidth="1.5" strokeOpacity="0.7" />
            <path d="M18 9 A9 9 0 0 1 26 21" stroke="#FBCFE8" strokeWidth="1.7" strokeLinecap="round" />
            <path d="M18 27 A9 9 0 0 1 10 15" stroke={c} strokeWidth="1.7" strokeLinecap="round" />
            <circle cx="18" cy="18" r="3.4" fill="#0F172A" stroke={c} strokeWidth="1.6" />
          </g>
        );
      case 'interceptor_drone':
        return (
          <g>
            <polygon points="18,7 26,18 21,26 15,26 10,18" fill="#0F172A" stroke={c} strokeWidth="1.7" />
            <polygon points="18,11 21.5,18 18,22 14.5,18" fill={c} />
            <line x1="8" y1="15" x2="11" y2="18" stroke="#E0F2FE" strokeWidth="1.6" />
            <line x1="28" y1="15" x2="25" y2="18" stroke="#E0F2FE" strokeWidth="1.6" />
          </g>
        );
      case 'core_overcharge':
        return (
          <g>
            <polygon points="19.5,6 11.5,19 17.5,19 16,30 25,16.5 19,16.5" fill={c} fillOpacity="0.35" stroke={c} strokeWidth="1.5" strokeLinejoin="round" />
            <polygon points="19,8.5 13.5,18 18,18 17,26.5 23,17.5 18.5,17.5" fill="#FEF08A" />
          </g>
        );
      default: {
        if (skill.branch === 'assault') {
          return (
            <g>
              <polygon points="18,6 27,20 22,27 14,27 9,20" fill={c} fillOpacity="0.25" stroke={c} strokeWidth="1.6" />
              {skill.tier % 2 === 1 ? (
                <polygon points="18,9 22,20 18,24 14,20" fill="#FFE4E6" />
              ) : (
                <circle cx="18" cy="18" r="4.5" fill="#FEF08A" stroke={c} strokeWidth="1.3" />
              )}
            </g>
          );
        }
        if (skill.branch === 'control') {
          return (
            <g>
              <circle cx="18" cy="18" r="9" stroke={c} strokeWidth="1.6" strokeDasharray={skill.tier >= 3 ? '4 2' : undefined} />
              <polygon points="18,11 24,18 18,25 12,18" fill={c} fillOpacity="0.48" stroke="#E0F2FE" strokeWidth="1.3" />
            </g>
          );
        }
        if (skill.branch === 'automation') {
          return (
            <g>
              <rect x="10" y="10" width="16" height="16" rx="4" fill="#0F172A" stroke={c} strokeWidth="1.6" />
              <circle cx="18" cy="18" r="4.2" fill={c} />
              <line x1="18" y1="6.5" x2="18" y2="10" stroke="#CFFAFE" strokeWidth="1.6" />
              <line x1="18" y1="26" x2="18" y2="29.5" stroke="#CFFAFE" strokeWidth="1.6" />
            </g>
          );
        }
        if (skill.branch === 'defense') {
          return (
            <g>
              <path d="M18 7 L27 11 V19 C27 24.5 22.5 28 18 29.5 C13.5 28 9 24.5 9 19 V11 Z" fill={c} fillOpacity="0.25" stroke={c} strokeWidth="1.6" />
              <path d="M14.5 18.5 L17.3 21.2 L22.2 15.5" stroke="#D1FAE5" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
            </g>
          );
        }
        if (skill.branch === 'overclock') {
          return (
            <g>
              <polygon points="18,7 27.5,25 8.5,25" fill={c} fillOpacity="0.28" stroke={c} strokeWidth="1.6" strokeLinejoin="round" />
              <circle cx="18" cy="19" r="3.6" fill="#FEF08A" />
            </g>
          );
        }
        if (skill.branch === 'quantum') {
          return (
            <g>
              <ellipse cx="18" cy="18" rx="10" ry="4.5" transform="rotate(-35 18 18)" stroke={c} strokeWidth="1.4" />
              <ellipse cx="18" cy="18" rx="10" ry="4.5" transform="rotate(35 18 18)" stroke="#F0ABFC" strokeWidth="1.3" />
              <circle cx="18" cy="18" r="3.4" fill="#FFFFFF" stroke={c} strokeWidth="1.3" />
            </g>
          );
        }
        return (
          <g>
            <polygon points="18,7 26.5,13 24,25 12,25 9.5,13" fill={c} fillOpacity="0.26" stroke={c} strokeWidth="1.6" />
            <circle cx="18" cy="17.5" r="3.9" fill="#F3E8FF" stroke={c} strokeWidth="1.3" />
          </g>
        );
      }
    }
  };

  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" className="shrink-0">
      <polygon
        points="18,1.5 32.5,9.5 32.5,26.5 18,34.5 3.5,26.5 3.5,9.5"
        fill="#080E1C"
        stroke={c}
        strokeWidth="1.3"
        strokeOpacity={locked ? 0.35 : 0.72}
      />
      <polygon
        points="18,4 30,10.8 30,25.2 18,32 6,25.2 6,10.8"
        fill={c}
        fillOpacity={locked ? 0.03 : 0.09}
      />
      {renderInner()}
      {typeof level === 'number' && !locked && (
        <g>
          {Array.from({ length: Math.min(7, skill.maxLevel || 7) }).map((_, i) => (
            <rect
              key={i}
              x={8.5 + i * 2.8}
              y={30.4}
              width={2}
              height={1.8}
              rx={0.5}
              fill={i < level ? c : '#1E293B'}
            />
          ))}
        </g>
      )}
    </svg>
  );
};

export const SkillSelector: React.FC<SkillSelectorProps> = ({
  progress,
  onEquipSkill,
  onUpgradeSkill,
  onSynthesizeSkill,
  mode = 'full',
}) => {
  const [activeSlotIndex, setActiveSlotIndex] = useState<0 | 1 | 2>(0);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [branchFilter, setBranchFilter] = useState<SkillBranch | 'all'>('all');
  const [sortMode, setSortMode] = useState<'branch' | 'power'>('branch');
  const [lockedPreviewId, setLockedPreviewId] = useState<SkillId | null>(null);

  const equipped = progress.equippedSkills;
  const activeSlotSkillId = equipped[activeSlotIndex] ?? equipped[0];
  const previewSkill = getSkillById(lockedPreviewId ?? activeSlotSkillId);
  const previewLv = progress.skillLevels[previewSkill.id] || 1;
  const previewPower = computeSkillPowerRating(previewSkill.id, previewLv);
  const previewTierMeta = getSkillTierBadgeMeta(previewSkill.tier);

  const equippedPowers = equipped.map((id) =>
    computeSkillPowerRating(id, progress.skillLevels[id] || 1).powerPct
  );
  const weakestEquippedPower =
    equippedPowers.length > 0 ? Math.min(...equippedPowers) : 100;

  const unlockedList = SKILLS_CATALOG.filter((s) => progress.unlockedSkills.includes(s.id));
  const baseFiltered = SKILLS_CATALOG.filter(
    (s) => branchFilter === 'all' || s.branch === branchFilter
  );
  const filteredCatalog =
    sortMode === 'power'
      ? [...baseFiltered].sort((a, b) => {
          const pA = computeSkillPowerRating(a.id, progress.skillLevels[a.id] || 1).powerPct;
          const pB = computeSkillPowerRating(b.id, progress.skillLevels[b.id] || 1).powerPct;
          if (pB !== pA) return pB - pA;
          return b.tier - a.tier;
        })
      : baseFiltered;

  if (mode === 'compact') {
    const sortedCompact = [...unlockedList].sort((a, b) => {
      const pA = computeSkillPowerRating(a.id, progress.skillLevels[a.id] || 1).powerPct;
      const pB = computeSkillPowerRating(b.id, progress.skillLevels[b.id] || 1).powerPct;
      return pB - pA;
    });

    return (
      <div className="rounded-xl border border-slate-800 bg-slate-900/65 p-2.5">
        <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px]">
          <span className="font-semibold text-slate-200">
            Активные навыки
            {pickerOpen && (
              <span className="ml-1.5 font-mono-num text-[10px] font-normal text-slate-400">
                ({unlockedList.length}/{SKILLS_CATALOG.length}) · Слот {SLOT_KEYS[activeSlotIndex]}
              </span>
            )}
          </span>
          <button
            type="button"
            onClick={() => {
              soundEngine.uiClick();
              setPickerOpen((v) => !v);
            }}
            className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold transition-colors ${
              pickerOpen
                ? 'border-teal-400/50 bg-teal-500/15 text-teal-200'
                : 'border-slate-700 bg-slate-800/80 text-slate-300 hover:border-slate-500 hover:text-slate-100'
            }`}
          >
            {pickerOpen ? 'Готово' : 'Изменить'}
          </button>
        </div>

        {/* 3 Active Slots Row (Q / W / E) */}
        <div className="grid grid-cols-3 gap-1.5">
          {[0, 1, 2].map((slotIdx) => {
            const sId = equipped[slotIdx] ?? SKILLS_CATALOG[slotIdx].id;
            const def = getSkillById(sId);
            const lv = progress.skillLevels[sId] || 1;
            const rating = computeSkillPowerRating(def.id, lv);
            const isSlotSelected = pickerOpen && activeSlotIndex === slotIdx;
            return (
              <button
                key={slotIdx}
                type="button"
                onClick={() => {
                  soundEngine.uiClick();
                  setLockedPreviewId(null);
                  setActiveSlotIndex(slotIdx as 0 | 1 | 2);
                  setPickerOpen(true);
                }}
                className={`flex items-center gap-1.5 rounded-lg border px-1.5 py-1.5 text-left transition-all ${
                  isSlotSelected
                    ? 'bg-slate-800/95'
                    : 'border-slate-800 bg-slate-950/80 hover:border-slate-600'
                }`}
                style={
                  isSlotSelected
                    ? {
                        borderColor: def.accent,
                        boxShadow: `0 0 10px -4px ${def.accent}`,
                      }
                    : undefined
                }
              >
                <SkillEmblem skill={def} size={22} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1 font-mono-num text-[9px] leading-tight">
                    <span className="desktop-hotkey font-bold" style={{ color: def.accent }}>
                      {SLOT_KEYS[slotIdx]}
                    </span>
                    <span className="text-teal-300">{rating.powerPct}%</span>
                  </div>
                  <div className="truncate text-[9.5px] font-medium leading-tight text-slate-200">
                    {def.name}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Collapsible Unlocked Skills Drawer */}
        {pickerOpen && (
          <div className="mt-2 border-t border-slate-800/80 pt-2">
            <div className="grid max-h-[154px] grid-cols-3 gap-1.5 overflow-y-auto custom-scroll pr-0.5">
              {sortedCompact.map((def) => {
                const slotIdx = equipped.indexOf(def.id);
                const isEquipped = slotIdx !== -1;
                const lv = progress.skillLevels[def.id] || 1;
                const rating = computeSkillPowerRating(def.id, lv);
                const tierMeta = getSkillTierBadgeMeta(def.tier);
                const deltaWeakest = rating.powerPct - weakestEquippedPower;
                return (
                  <button
                    key={def.id}
                    type="button"
                    onClick={() => {
                      soundEngine.uiClick();
                      setLockedPreviewId(null);
                      onEquipSkill(def.id, activeSlotIndex);
                    }}
                    className={`relative flex flex-col items-center justify-center rounded-lg border p-1.5 transition-all ${
                      isEquipped
                        ? 'bg-slate-800/90'
                        : 'border-slate-800 bg-slate-950/75 hover:border-slate-600 active:scale-95'
                    }`}
                    style={isEquipped ? { borderColor: def.accent } : undefined}
                  >
                    <span
                      className={`absolute left-1 top-1 rounded border px-1 font-mono-num text-[7.5px] font-bold ${tierMeta.bgClass} ${tierMeta.borderClass} ${tierMeta.textClass}`}
                    >
                      {tierMeta.shortLabel}
                    </span>
                    <SkillEmblem skill={def} size={22} />
                    <span className="mt-1 w-full truncate text-center text-[9px] font-medium text-slate-200">
                      {def.name}
                    </span>
                    <div className="flex items-center gap-1 font-mono-num text-[8.5px]">
                      <span className="text-slate-300">Ур.{lv}</span>
                      <span className="text-teal-300">{rating.powerPct}%</span>
                      {!isEquipped && deltaWeakest !== 0 && (
                        <span className={deltaWeakest > 0 ? 'text-emerald-400' : 'text-rose-400'}>
                          {deltaWeakest > 0 ? `+${deltaWeakest}%` : `${deltaWeakest}%`}
                        </span>
                      )}
                    </div>
                    {isEquipped && (
                      <span
                        className="absolute right-1 top-1 flex h-3.5 min-w-[14px] items-center justify-center rounded bg-slate-950/90 px-0.5 font-mono-num text-[8px] font-bold"
                        style={{ color: def.accent }}
                      >
                        {SLOT_KEYS[slotIdx]}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-2 text-[10px] leading-snug text-slate-400">
              <span>
                <strong style={{ color: previewSkill.accent }}>
                  {previewSkill.name} ({previewTierMeta.shortLabel} · Мощь {previewPower.powerPct}%):
                </strong>{' '}
                {previewSkill.description}
              </span>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Active 3-slot loadout selector */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/65 p-3">
        <div className="mb-2 flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-slate-200">Боевой набор (3 слота)</span>
          <span className="font-mono-num text-[11px] text-teal-300">
            Выбран слот {SLOT_KEYS[activeSlotIndex]}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {[0, 1, 2].map((slotIdx) => {
            const sId = equipped[slotIdx] ?? SKILLS_CATALOG[slotIdx].id;
            const def = getSkillById(sId);
            const lv = progress.skillLevels[sId] || 1;
            const cd = getSkillCooldownForLevel(def, lv);
            const rating = computeSkillPowerRating(def.id, lv);
            const tierMeta = getSkillTierBadgeMeta(def.tier);
            const isSlotSelected = activeSlotIndex === slotIdx;

            return (
              <button
                key={slotIdx}
                type="button"
                onClick={() => {
                  soundEngine.uiClick();
                  setActiveSlotIndex(slotIdx as 0 | 1 | 2);
                }}
                className={`flex min-w-0 flex-col items-start overflow-hidden rounded-lg border p-1.5 text-left transition-all ${
                  isSlotSelected
                    ? 'bg-slate-800/95'
                    : 'border-slate-800 bg-slate-950/75 hover:border-slate-600'
                }`}
                style={
                  isSlotSelected
                    ? {
                        borderColor: def.accent,
                        boxShadow: `0 0 12px -5px ${def.accent}`,
                      }
                    : undefined
                }
              >
                <div className="flex w-full items-center justify-between gap-0.5">
                  <SkillEmblem skill={def} size={22} />
                  <span
                    className={`rounded border px-1 py-0.5 font-mono-num text-[8.5px] font-bold ${tierMeta.bgClass} ${tierMeta.borderClass} ${tierMeta.textClass}`}
                  >
                    {tierMeta.shortLabel}
                  </span>
                  <span
                    className="font-mono-num text-[9.5px] font-bold"
                    style={{ color: def.accent }}
                  >
                    {SLOT_KEYS[slotIdx]}
                  </span>
                </div>
                <div className="mt-1 line-clamp-2 w-full text-[10px] font-semibold leading-tight text-slate-100">
                  {def.name}
                </div>
                <div className="mt-0.5 flex w-full items-center justify-between gap-0.5 font-mono-num text-[8px] leading-none tracking-tighter text-slate-400">
                  <span className="whitespace-nowrap">У{lv}·{cd}с</span>
                  <span className="shrink-0 font-bold text-teal-300">{rating.powerPct}%</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Branch Filter Row */}
      <HorizontalScrollStrip className="flex gap-1.5 pb-1 pr-3">
        <button
          type="button"
          onClick={() => setBranchFilter('all')}
          className={`shrink-0 rounded-lg border px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap ${
            branchFilter === 'all'
              ? 'border-teal-400/70 bg-slate-800 text-teal-300'
              : 'border-slate-800 bg-slate-950/70 text-slate-400 hover:text-slate-200'
          }`}
        >
          Все ({SKILLS_CATALOG.length})
        </button>
        {SKILL_BRANCHES.map((b) => (
          <button
            key={b.id}
            type="button"
            onClick={() => setBranchFilter(b.id)}
            className={`shrink-0 rounded-lg border px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap ${
              branchFilter === b.id
                ? 'bg-slate-800 text-slate-100'
                : 'border-slate-800 bg-slate-950/70 text-slate-400 hover:text-slate-200'
            }`}
            style={
              branchFilter === b.id ? { borderColor: b.accent, color: b.accent } : undefined
            }
          >
            {b.name}
          </button>
        ))}
      </HorizontalScrollStrip>

      {/* Sort Toggle Row */}
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="text-slate-400">Сортировка списка:</span>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setSortMode('branch')}
            className={`rounded-lg border px-2.5 py-1 font-semibold transition-colors ${
              sortMode === 'branch'
                ? 'border-teal-400/70 bg-slate-800 text-teal-300'
                : 'border-slate-800 bg-slate-950/70 text-slate-400 hover:text-slate-200'
            }`}
          >
            По веткам
          </button>
          <button
            type="button"
            onClick={() => setSortMode('power')}
            className={`rounded-lg border px-2.5 py-1 font-semibold transition-colors ${
              sortMode === 'power'
                ? 'border-amber-400/70 bg-slate-800 text-amber-300'
                : 'border-slate-800 bg-slate-950/70 text-slate-400 hover:text-slate-200'
            }`}
          >
            По мощи (сначала сильные)
          </button>
        </div>
      </div>

      {/* Filtered Skills */}
      <div className="space-y-2.5">
        {filteredCatalog.map((def) => {
          const synth = getSkillSynthesisStatus(progress, def);
          const unlocked = synth.unlocked;
          const equippedSlotIdx = equipped.indexOf(def.id);
          const isEquipped = equippedSlotIdx !== -1;
          const isInActiveSlot = equippedSlotIdx === activeSlotIndex;
          const level = progress.skillLevels[def.id] || 1;
          const isMax = level >= def.maxLevel;
          const cooldownSec = getSkillCooldownForLevel(def, level);
          const rating = computeSkillPowerRating(def.id, unlocked ? level : 1);
          const tierMeta = getSkillTierBadgeMeta(def.tier);
          const deltaWeakest = rating.powerPct - weakestEquippedPower;
          const crystalCost = getSkillUpgradeCost(def, level);
          const alloyCost = getSkillUpgradeAlloyCost(def, level);
          const canUpgrade =
            unlocked &&
            !isMax &&
            progress.crystals >= crystalCost &&
            progress.alloy >= alloyCost;
          const reqBuilding = def.synthesis ? getBuildingById(def.synthesis.buildingId) : null;

          return (
            <div
              key={def.id}
              className={`rounded-xl border p-3.5 transition-all ${
                isEquipped
                  ? 'bg-slate-900/90'
                  : unlocked
                    ? 'border-slate-800/90 bg-slate-900/50'
                    : 'border-slate-800/60 bg-slate-950/55'
              }`}
              style={
                isEquipped
                  ? {
                      borderColor: def.accent,
                      boxShadow: `0 0 14px -7px ${def.accent}`,
                    }
                  : undefined
              }
            >
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex min-w-0 items-start gap-2.5">
                  <div className={!unlocked ? 'opacity-60' : undefined}>
                    <SkillEmblem skill={def} size={38} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded border px-1.5 py-0.5 font-mono-num text-[10px] font-bold ${tierMeta.bgClass} ${tierMeta.borderClass} ${tierMeta.textClass}`}
                      >
                        {tierMeta.label}
                      </span>
                      <h3 className="text-sm font-semibold text-slate-100">{def.name}</h3>
                      <span className="rounded border border-teal-500/35 bg-teal-950/50 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-teal-300">
                        Мощь: {rating.powerPct}%
                      </span>
                      {!isEquipped && deltaWeakest !== 0 && (
                        <span
                          className={`rounded border px-1.5 py-0.5 font-mono-num text-[10px] font-bold ${
                            deltaWeakest > 0
                              ? 'border-emerald-500/40 bg-emerald-950/45 text-emerald-300'
                              : 'border-rose-500/40 bg-rose-950/45 text-rose-300'
                          }`}
                        >
                          {deltaWeakest > 0
                            ? `+${deltaWeakest}% к слабому слоту`
                            : `${deltaWeakest}% к слабому слоту`}
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[11px] font-medium" style={{ color: def.accent }}>
                      {def.shortHint}
                    </div>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                      {def.description}
                    </p>
                    {def.tier >= 3 && def.tierBonusLabel && (
                      <div className="mt-1 rounded border border-emerald-500/25 bg-emerald-950/25 px-2 py-1 text-[11px] text-emerald-300">
                        Бонус Тира: {def.tierBonusLabel}
                      </div>
                    )}
                  </div>
                </div>

                {unlocked ? (
                  <span className="font-mono-num shrink-0 text-xs font-semibold text-slate-300">
                    Ур. {level}/{def.maxLevel}
                  </span>
                ) : (
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                )}
              </div>

              {unlocked ? (
                <>
                  <div className="mt-2.5 border-t border-slate-800/80 pt-2">
                    <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-teal-300">{def.upgradeBonusLabel}</span>
                      <span className="font-mono-num text-slate-300">Перезарядка: {cooldownSec}с</span>
                    </div>
                    <div className="flex gap-1">
                      {Array.from({ length: def.maxLevel }).map((_, i) => (
                        <div
                          key={i}
                          className="h-1.5 flex-1 rounded-xs transition-colors"
                          style={{
                            backgroundColor: i < level ? def.accent : '#1E293B',
                          }}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      disabled={isInActiveSlot}
                      onClick={() => {
                        soundEngine.uiClick();
                        onEquipSkill(def.id, activeSlotIndex);
                      }}
                      className={`flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-all ${
                        isInActiveSlot
                          ? 'border-slate-700 bg-slate-800 text-teal-300 cursor-default'
                          : isEquipped
                            ? 'border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-500 active:scale-95'
                            : 'border-slate-700 bg-slate-900 text-slate-100 hover:border-teal-400/70 active:scale-95'
                      }`}
                    >
                      {isInActiveSlot ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>В слоте {SLOT_KEYS[activeSlotIndex]}</span>
                        </>
                      ) : isEquipped ? (
                        <span>
                          В слоте {SLOT_KEYS[equippedSlotIdx]} → {SLOT_KEYS[activeSlotIndex]}
                        </span>
                      ) : (
                        <span>В слот {SLOT_KEYS[activeSlotIndex]}</span>
                      )}
                    </button>

                    {onUpgradeSkill && (
                      <button
                        type="button"
                        disabled={!canUpgrade}
                        onClick={() => onUpgradeSkill(def.id)}
                        className={`flex min-h-[36px] shrink-0 items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-all ${
                          isMax
                            ? 'bg-slate-800/80 text-slate-500 cursor-default'
                            : canUpgrade
                              ? 'bg-teal-400 text-slate-950 hover:bg-teal-300 active:scale-95'
                              : 'bg-slate-800/70 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {isMax ? (
                          <span>Максимум</span>
                        ) : (
                          <>
                            <span>Улучшить</span>
                            <span className="flex items-center gap-1.5 font-mono-num tabular-nums">
                              <span className="flex items-center gap-0.5">
                                <ResourceIcon type="crystals" size={12} />
                                {crystalCost}
                              </span>
                              <span className="flex items-center gap-0.5">
                                <ResourceIcon type="alloy" size={12} />
                                {alloyCost}
                              </span>
                            </span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </>
              ) : (
                def.synthesis && (
                  <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg border border-slate-800/90 bg-slate-950/75 p-2.5">
                    <div className="min-w-0 space-y-0.5 text-[11px]">
                      <div className="font-semibold text-violet-300">
                        Синтез в Лаборатории ({tierMeta.label} · КД {cooldownSec}с)
                      </div>
                      <div className="text-slate-400">
                        <span className={synth.labMet ? 'text-teal-300' : 'text-rose-300'}>
                          Лаб. ур.{def.synthesis.labLevel}
                        </span>
                        {reqBuilding && (
                          <>
                            {' · '}
                            <span className={synth.buildingMet ? 'text-teal-300' : 'text-rose-300'}>
                              {reqBuilding.shortName} ур.{def.synthesis.buildingLevel}
                            </span>
                          </>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5 font-mono-num tabular-nums">
                        <span className={`flex items-center gap-1 ${synth.alloyMet ? 'text-amber-300' : 'text-rose-400'}`}>
                          <ResourceIcon type="alloy" size={12} />
                          {def.synthesis.alloyCost}
                        </span>
                        <span className={`flex items-center gap-1 ${synth.techMet ? 'text-violet-300' : 'text-rose-400'}`}>
                          <ResourceIcon type="techData" size={12} />
                          {def.synthesis.techDataCost}
                        </span>
                        {(def.synthesis.swarmCoreCost ?? 0) > 0 && (
                          <span className={`flex items-center gap-1 ${synth.coreMet ? 'text-rose-300' : 'text-rose-400'}`}>
                            <ResourceIcon type="swarmCores" size={12} />
                            Ядра ×{def.synthesis.swarmCoreCost}
                          </span>
                        )}
                      </div>
                    </div>

                    {onSynthesizeSkill && (
                      <button
                        type="button"
                        disabled={!synth.canSynthesize}
                        onClick={() => {
                          soundEngine.upgradePick();
                          onSynthesizeSkill(def.id);
                        }}
                        className={`shrink-0 rounded-lg px-3 py-2 text-xs font-semibold whitespace-nowrap transition-all ${
                          synth.canSynthesize
                            ? 'bg-violet-400 text-slate-950 hover:bg-violet-300 active:scale-95'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        Синтез
                      </button>
                    )}
                  </div>
                )
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
