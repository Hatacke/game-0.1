import React, { useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Flame,
  Infinity as InfinityIcon,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { ResourceIcon } from './ResourceIcon';
import { ENDLESS_MILESTONES } from '../data/endlessGenerator';
import { getSkillById, getWeaponById } from '../data/campaign';
import { resolveSelectedSupportHero } from '../data/baseGridConfig';
import {
  EndlessProgress,
  PlayerProgress,
  SkillId,
  SupportHeroKind,
  WeaponId,
} from '../types/game';
import { SupportHeroSelector } from './HeroPortraitSvg';
import { SkillSelector } from './SkillSelector';
import { WeaponSelector } from './WeaponSelector';
import { AdminPreBattleBuilder } from './AdminPreBattleBuilder';
import { AdminBattleBuildConfig } from '../state/adminSandbox';
import { formatCompactScore } from '../utils/numberFormat';

interface EndlessViewProps {
  endlessProgress: EndlessProgress;
  progress: PlayerProgress;
  onSelectWeapon: (weaponId: WeaponId) => void;
  onEquipSkill: (skillId: SkillId, targetSlotIndex?: number) => void;
  onSelectSupportHero?: (kind: SupportHeroKind | null) => void;
  onStartEndless: () => void;
  onClaimMilestone: (wave: number) => void;
  onResetEndless: () => void;
  adminMode?: boolean;
  adminBattleBuild?: AdminBattleBuildConfig;
  onChangeAdminBattleBuild?: (next: AdminBattleBuildConfig) => void;
  onApplyAdminBattleBuildToProfile?: (build: AdminBattleBuildConfig) => void;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function formatRunDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' });
  } catch {
    return '';
  }
}

export const EndlessView: React.FC<EndlessViewProps> = ({
  endlessProgress,
  progress,
  onSelectWeapon,
  onEquipSkill,
  onSelectSupportHero,
  onStartEndless,
  onClaimMilestone,
  onResetEndless,
  adminMode = false,
  adminBattleBuild,
  onChangeAdminBattleBuild,
  onApplyAdminBattleBuildToProfile,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);
  const [loadoutOpen, setLoadoutOpen] = useState(false);

  const selectedWeaponDef = getWeaponById(progress.selectedWeapon);
  const equippedSkillCount = progress.equippedSkills?.length ?? 0;
  const firstSkillName =
    equippedSkillCount > 0 ? getSkillById(progress.equippedSkills[0]).name : null;
  const supportHero = resolveSelectedSupportHero(progress);

  const loadoutSummaryParts = [
    selectedWeaponDef.name,
    equippedSkillCount > 1
      ? `${equippedSkillCount} навыка`
      : firstSkillName || 'Без навыков',
    supportHero ? supportHero.heroInfo.heroName : null,
  ].filter(Boolean);

  return (
    <div className="custom-scroll flex-1 overflow-y-auto px-3.5 pb-6 pt-3">
      {/* Hero Launch Card */}
      <section className="obs-card rounded-2xl p-3.5">
        <div className="flex items-center justify-between gap-2.5">
          <div className="min-w-0">
            <h2 className="font-display truncate text-base font-bold tracking-tight text-[#F5F8FF]">
              Бесконечный рубеж
            </h2>
          </div>
          <div className="obs-pedestal flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#38ECC8]">
            <InfinityIcon className="h-4 w-4" />
          </div>
        </div>

        {/* Personal Best KPI Strip */}
        <div className="mt-2.5 grid grid-cols-3 divide-x divide-[#E2EEFF]/12 border-y border-[#E2EEFF]/12 py-2">
          <div className="pr-2">
            <div className="text-[11px] text-[#9CB2D4] whitespace-nowrap">Волна</div>
            <div className="font-mono-num mt-0.5 text-base font-bold text-[#F5F8FF]">
              {endlessProgress.bestWave}
            </div>
          </div>
          <div className="px-2.5">
            <div className="text-[11px] text-[#9CB2D4] whitespace-nowrap">Рекорд</div>
            <div
              title={endlessProgress.bestScore.toLocaleString('ru-RU')}
              className="font-mono-num mt-0.5 whitespace-nowrap text-base font-bold tabular-nums text-[#FAE897]"
            >
              {formatCompactScore(endlessProgress.bestScore)}
            </div>
          </div>
          <div className="pl-2.5">
            <div className="text-[11px] text-[#9CB2D4] whitespace-nowrap">Боссы</div>
            <div className="font-mono-num mt-0.5 text-base font-bold text-rose-300">
              {endlessProgress.totalBossesDefeated}
            </div>
          </div>
        </div>

        {/* 3 Short Icon Chips */}
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#E6F0FC]">
          <span className="obs-pedestal inline-flex items-center gap-1 rounded-lg px-2 py-1">
            <Flame className="h-3 w-3 shrink-0 text-rose-400" />
            <span>Босс каждые 5 волн</span>
          </span>
          <span className="obs-pedestal inline-flex items-center gap-1 rounded-lg px-2 py-1">
            <Sparkles className="h-3 w-3 shrink-0 text-[#FAE897]" />
            <span>Карты усилений</span>
          </span>
          <span className="obs-pedestal inline-flex items-center gap-1 rounded-lg px-2 py-1 text-cyan-200">
            <ResourceIcon type="crystals" size={12} />
            <ResourceIcon type="alloy" size={12} />
            <ResourceIcon type="techData" size={12} />
          </span>
        </div>

        {/* Primary CTA ABOVE the fold (.obs-btn-gold) */}
        <button
          type="button"
          onClick={() => {
            soundEngine.uiClick();
            onStartEndless();
          }}
          className="obs-btn-gold font-display mt-3 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-bold tracking-wide whitespace-nowrap"
        >
          <Play className="h-4 w-4 fill-current" />
          <span>НАЧАТЬ ЗАБЕГ</span>
        </button>

        {/* Collapsed Single-Line Loadout Summary + Toggle */}
        <div className="obs-pedestal mt-2.5 rounded-xl">
          <div className="flex items-center justify-between gap-2 px-3 py-2">
            <div className="flex min-w-0 items-center gap-1.5 text-[11px] text-[#C6D5EE]">
              <Crosshair className="h-3.5 w-3.5 shrink-0 text-[#38ECC8]" />
              <span className="truncate font-medium text-[#F5F8FF]">
                {loadoutSummaryParts.join(' · ')}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                soundEngine.uiClick();
                setLoadoutOpen((v) => !v);
              }}
              className="obs-btn-secondary inline-flex !min-h-[40px] shrink-0 items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-semibold text-[#9FFAE6]"
            >
              <SlidersHorizontal className="h-3 w-3" />
              <span>{loadoutOpen ? 'Готово' : 'Изменить'}</span>
              {loadoutOpen ? (
                <ChevronUp className="h-3 w-3" />
              ) : (
                <ChevronDown className="h-3 w-3" />
              )}
            </button>
          </div>

          {loadoutOpen && (
            <div className="space-y-2.5 border-t border-[#E2EEFF]/12 p-2.5">
              <WeaponSelector
                mode="compact"
                progress={progress}
                selectedWeapon={progress.selectedWeapon}
                unlockedWeapons={progress.unlockedWeapons}
                onSelectWeapon={onSelectWeapon}
              />
              <SkillSelector
                mode="compact"
                progress={progress}
                onEquipSkill={onEquipSkill}
              />
              <SupportHeroSelector
                progress={progress}
                onSelectSupportHero={onSelectSupportHero}
              />
            </div>
          )}
        </div>

        {adminMode && adminBattleBuild && onChangeAdminBattleBuild && (
          <div className="mt-3">
            <AdminPreBattleBuilder
              mode="endless"
              progress={progress}
              build={adminBattleBuild}
              onChange={onChangeAdminBattleBuild}
              onApplyToProfile={onApplyAdminBattleBuildToProfile}
            />
          </div>
        )}
      </section>

      {/* Survival Milestones (Independent Rewards) */}
      <section className="mt-5">
        <div className="mb-2.5 flex items-baseline justify-between gap-2">
          <h3 className="font-display text-sm font-semibold text-[#F5F8FF]">
            Рубежи выживания
          </h3>
          <span className="font-mono-num text-[11px] text-[#9CB2D4]">
            {endlessProgress.claimedMilestones.length}/{ENDLESS_MILESTONES.length} получено
          </span>
        </div>

        <div className="obs-card divide-y divide-[#E2EEFF]/12 rounded-2xl">
          {ENDLESS_MILESTONES.map((milestone) => {
            const reached = endlessProgress.bestWave >= milestone.wave;
            const claimed = endlessProgress.claimedMilestones.includes(milestone.wave);
            const pct = Math.min(100, (endlessProgress.bestWave / milestone.wave) * 100);

            return (
              <div key={milestone.wave} className="flex items-center justify-between gap-3 px-3.5 py-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-xs">
                    <span className="font-semibold text-[#F5F8FF]">{milestone.title}</span>
                    <span className="text-[#7C92B8]" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono-num text-[11px] text-[#9CB2D4]">
                      Волна {milestone.wave}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#081326]/90">
                      <div
                        className={`h-full rounded-full transition-all ${
                          claimed
                            ? 'bg-[#38ECC8]/70'
                            : reached
                              ? 'bg-[#FAE897]'
                              : 'bg-gradient-to-r from-[#05A994] to-[#38ECC8]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="font-mono-num shrink-0 text-[11px] text-[#C6D5EE]">
                      {Math.min(endlessProgress.bestWave, milestone.wave)}/{milestone.wave}
                    </span>
                  </div>
                </div>

                {claimed ? (
                  <span className="flex shrink-0 items-center gap-1 text-[11px] font-medium text-[#38ECC8] whitespace-nowrap">
                    <Check className="h-3.5 w-3.5" />
                    Получено
                  </span>
                ) : reached ? (
                  <button
                    type="button"
                    onClick={() => onClaimMilestone(milestone.wave)}
                    className="obs-btn-jade flex shrink-0 items-center gap-1 rounded-xl px-3 py-2 font-mono-num text-xs font-bold whitespace-nowrap"
                  >
                    <ResourceIcon type="crystals" size={14} />+{milestone.crystalReward}
                  </button>
                ) : (
                  <span className="flex shrink-0 items-center gap-1 font-mono-num text-xs font-medium text-cyan-200 whitespace-nowrap tabular-nums">
                    <ResourceIcon type="crystals" size={12} />+{milestone.crystalReward}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Run History & Overall Endless Stats */}
      <section className="mt-5">
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <h3 className="font-display text-sm font-semibold text-[#F5F8FF]">
            История забегов
          </h3>
          {endlessProgress.totalRuns > 0 && (
            <span className="font-mono-num text-[11px] text-[#9CB2D4]">
              {endlessProgress.totalRuns} забег. · {formatDuration(endlessProgress.bestRunDurationSec)}
            </span>
          )}
        </div>

        <div className="obs-card rounded-2xl">
          {endlessProgress.recentRuns.length === 0 ? (
            <div className="flex flex-col items-center px-4 py-6 text-center">
              <Trophy className="h-5 w-5 text-slate-600" />
              <p className="mt-1.5 text-xs font-medium text-slate-300">
                Забегов пока нет
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-800/80">
              {endlessProgress.recentRuns.map((run) => (
                <div
                  key={run.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono-num font-semibold text-slate-100">
                        Волна {run.wavesCleared}
                      </span>
                      <span className="text-slate-600" aria-hidden="true">
                        ·
                      </span>
                      <span
                        title={run.score.toLocaleString('ru-RU')}
                        className="font-mono-num whitespace-nowrap text-amber-300 tabular-nums"
                      >
                        {formatCompactScore(run.score)}
                      </span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 font-mono-num text-[11px] text-slate-400">
                      <span>{formatDuration(run.durationSec)}</span>
                      {run.bossesDefeated > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-rose-300">Боссов: {run.bossesDefeated}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>{formatRunDate(run.dateIso)}</span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1 font-mono-num text-xs font-semibold text-cyan-300 tabular-nums">
                    <ResourceIcon type="crystals" size={12} />+{run.crystalsEarned}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Independent Endless Progress Reset */}
      {endlessProgress.totalRuns > 0 && (
        <section className="mt-5 border-t border-slate-800/80 pt-4">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => {
                soundEngine.uiClick();
                setConfirmReset(true);
              }}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/60 py-2.5 text-xs font-medium text-slate-400 transition-colors hover:border-rose-500/40 hover:text-rose-300 whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Сбросить прогресс режима</span>
            </button>
          ) : (
            <div className="rounded-xl border border-rose-500/40 bg-rose-950/20 p-3 text-center">
              <p className="text-xs text-slate-200">
                Сбросить рекорды и историю «Бесконечного рубежа»? Прогресс кампании и кристаллы
                останутся нетронутыми.
              </p>
              <div className="mt-2.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.uiClick();
                    setConfirmReset(false);
                  }}
                  className="flex-1 rounded-lg border border-slate-700 bg-slate-900 py-2 text-xs font-medium text-slate-300"
                >
                  Отмена
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.uiClick();
                    setConfirmReset(false);
                    onResetEndless();
                  }}
                  className="flex-1 rounded-lg bg-rose-500 py-2 text-xs font-semibold text-white"
                >
                  Сбросить
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
