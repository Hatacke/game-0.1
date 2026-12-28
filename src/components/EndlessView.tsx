import React, { useState } from 'react';
import {
  Check,
  Infinity as InfinityIcon,
  Play,
  RotateCcw,
  Trophy,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { ResourceIcon } from './ResourceIcon';
import { ENDLESS_MILESTONES } from '../data/endlessGenerator';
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

  return (
    <div className="custom-scroll flex-1 overflow-y-auto px-4 pb-6 pt-4">
      {/* Hero Launch Card */}
      <section className="rounded-2xl border border-slate-800 bg-[#0D1628] p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-teal-300">
              Процедурный режим · Отдельный прогресс
            </div>
            <h2 className="font-display mt-1 text-lg font-bold tracking-tight text-slate-50">
              Бесконечный рубеж
            </h2>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-teal-400/30 bg-teal-400/10 text-teal-300">
            <InfinityIcon className="h-5 w-5" />
          </div>
        </div>

        <p className="mt-2 text-xs leading-relaxed text-slate-300">
          Бесконечные процедурные волны с растущей силой Роя, сменой секторов и аномалий
          каждые 5 волн и регулярными боссами. Рекорды и рубежи сохраняются отдельно от
          кампании.
        </p>

        {/* Personal Best KPI Strip */}
        <div className="mt-3.5 grid grid-cols-3 divide-x divide-slate-800 border-y border-slate-800/90 py-2.5">
          <div className="pr-2">
            <div className="text-[11px] text-slate-400 whitespace-nowrap">Волна</div>
            <div className="font-mono-num mt-0.5 text-base font-bold text-slate-100">
              {endlessProgress.bestWave}
            </div>
          </div>
          <div className="px-2.5">
            <div className="text-[11px] text-slate-400 whitespace-nowrap">Рекорд</div>
            <div className="font-mono-num mt-0.5 text-base font-bold text-amber-300">
              {endlessProgress.bestScore.toLocaleString('ru-RU')}
            </div>
          </div>
          <div className="pl-2.5">
            <div className="text-[11px] text-slate-400 whitespace-nowrap">Боссы</div>
            <div className="font-mono-num mt-0.5 text-base font-bold text-rose-300">
              {endlessProgress.totalBossesDefeated}
            </div>
          </div>
        </div>

        {/* 3 Clean Chips (rules + honest 3 resources: Crystals, Alloy, TechData) */}
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-300">
          <span className="rounded-md border border-slate-700/80 bg-slate-900/80 px-2 py-1">
            Босс каждые 5 волн
          </span>
          <span className="rounded-md border border-slate-700/80 bg-slate-900/80 px-2 py-1">
            Карты после волны
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-md border border-cyan-500/30 bg-cyan-950/25 px-2 py-1 text-cyan-200">
            <ResourceIcon type="crystals" size={12} />
            <ResourceIcon type="alloy" size={12} />
            <ResourceIcon type="techData" size={12} />
            <span>Награда ресурсами</span>
          </span>
        </div>

        {/* Primary CTA ABOVE the fold (right below KPI!) */}
        <button
          type="button"
          onClick={() => {
            soundEngine.uiClick();
            onStartEndless();
          }}
          className="mt-3 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-teal-400 px-4 py-3 text-sm font-semibold text-slate-950 whitespace-nowrap transition-transform active:scale-[0.98]"
        >
          <Play className="h-4 w-4 fill-current" />
          <span>Начать забег</span>
        </button>

        <div className="mt-3 space-y-2.5">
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
          <h3 className="font-display text-sm font-semibold text-slate-100">
            Рубежи выживания
          </h3>
          <span className="font-mono-num text-[11px] text-slate-400">
            {endlessProgress.claimedMilestones.length}/{ENDLESS_MILESTONES.length} получено
          </span>
        </div>

        <div className="divide-y divide-slate-800/80 rounded-2xl border border-slate-800/90 bg-[#0C1322]">
          {ENDLESS_MILESTONES.map((milestone) => {
            const reached = endlessProgress.bestWave >= milestone.wave;
            const claimed = endlessProgress.claimedMilestones.includes(milestone.wave);
            const pct = Math.min(100, (endlessProgress.bestWave / milestone.wave) * 100);

            return (
              <div key={milestone.wave} className="flex items-center justify-between gap-3 px-3.5 py-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-xs">
                    <span className="font-semibold text-slate-100">{milestone.title}</span>
                    <span className="text-slate-600" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono-num text-[11px] text-slate-400">
                      Волна {milestone.wave}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full transition-all ${
                          claimed
                            ? 'bg-emerald-400/70'
                            : reached
                              ? 'bg-amber-400'
                              : 'bg-teal-400/80'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="font-mono-num shrink-0 text-[11px] text-slate-400">
                      {Math.min(endlessProgress.bestWave, milestone.wave)}/{milestone.wave}
                    </span>
                  </div>
                </div>

                {claimed ? (
                  <span className="flex shrink-0 items-center gap-1 text-[11px] font-medium text-emerald-400 whitespace-nowrap">
                    <Check className="h-3.5 w-3.5" />
                    Получено
                  </span>
                ) : reached ? (
                  <button
                    type="button"
                    onClick={() => onClaimMilestone(milestone.wave)}
                    className="flex min-h-[44px] shrink-0 items-center gap-1 rounded-lg bg-amber-400 px-3 py-2 font-mono-num text-xs font-bold text-slate-950 whitespace-nowrap transition-transform active:scale-95"
                  >
                    <ResourceIcon type="crystals" size={14} className="text-slate-950" />+{milestone.crystalReward}
                  </button>
                ) : (
                  <span className="flex shrink-0 items-center gap-1 font-mono-num text-xs font-medium text-cyan-300/80 whitespace-nowrap tabular-nums">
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
        <div className="mb-2.5 flex items-baseline justify-between gap-2">
          <h3 className="font-display text-sm font-semibold text-slate-100">
            История забегов
          </h3>
          {endlessProgress.totalRuns > 0 && (
            <span className="font-mono-num text-[11px] text-slate-400">
              Забегов: {endlessProgress.totalRuns}
            </span>
          )}
        </div>

        {endlessProgress.totalRuns > 0 && (
          <div className="mb-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-400 font-mono-num">
            <span>Волн: {endlessProgress.totalWavesCleared}</span>
            <span aria-hidden="true">·</span>
            <span>Целей: {endlessProgress.totalEnemiesDefeated}</span>
            <span aria-hidden="true">·</span>
            <span>Рекорд времени: {formatDuration(endlessProgress.bestRunDurationSec)}</span>
          </div>
        )}

        <div className="rounded-2xl border border-slate-800/90 bg-[#0C1322]">
          {endlessProgress.recentRuns.length === 0 ? (
            <div className="flex flex-col items-center px-4 py-7 text-center">
              <Trophy className="h-5 w-5 text-slate-600" />
              <p className="mt-2 text-xs font-medium text-slate-300">
                Забегов пока нет
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Запустите «Бесконечный рубеж», чтобы установить первый рекорд.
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
                      <span className="font-mono-num text-amber-300">
                        {run.score.toLocaleString('ru-RU')} очк.
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 font-mono-num text-[11px] text-slate-400">
                      <span>Целей: {run.enemiesDefeated}</span>
                      {run.bossesDefeated > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-rose-300">Боссов: {run.bossesDefeated}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>{formatDuration(run.durationSec)}</span>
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
