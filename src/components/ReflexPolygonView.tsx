import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Crosshair,
  Flame,
  Heart,
  Lock,
  Play,
  Shield,
  Zap,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { ResourceIcon } from './ResourceIcon';
import { pluralize } from '../utils/pluralize';
import {
  getNextDiamondMilestone,
  getReflexLevelConfig,
  MAX_REFLEX_LEVEL,
  ReflexLevelReward,
  sanitizeReflexMode,
} from '../config/reflexMode';
import { PlayerProgress } from '../types/game';
import { AdminPreBattleBuilder } from './AdminPreBattleBuilder';
import { AdminBattleBuildConfig } from '../state/adminSandbox';

interface ReflexPolygonViewProps {
  progress: PlayerProgress;
  onStartTrial: (level: number) => void;
  initialSelectedLevel?: number | null;
  adminMode?: boolean;
  adminUnlockAll?: boolean;
  adminBattleBuild?: AdminBattleBuildConfig;
  onChangeAdminBattleBuild?: (next: AdminBattleBuildConfig) => void;
  onApplyAdminBattleBuildToProfile?: (build: AdminBattleBuildConfig) => void;
}

function RewardChips({ reward, compact = false }: { reward: ReflexLevelReward; compact?: boolean }) {
  const pad = compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-1 text-[11px]';
  return (
    <div className="flex flex-wrap items-center gap-1.5 tabular-nums">
      {reward.diamonds > 0 && (
        <span
          className={`inline-flex items-center gap-1 rounded-lg border border-sky-300/60 bg-sky-500/20 font-mono-num font-bold text-sky-200 ${pad}`}
        >
          <ResourceIcon type="diamonds" size={12} />+{reward.diamonds}
        </span>
      )}
      {reward.alloy > 0 && (
        <span
          className={`inline-flex items-center gap-1 rounded-lg border border-amber-400/30 bg-amber-500/10 font-mono-num font-semibold text-amber-300 ${pad}`}
        >
          <ResourceIcon type="alloy" size={12} />+{reward.alloy}
        </span>
      )}
      {reward.crystals > 0 && (
        <span
          className={`inline-flex items-center gap-1 rounded-lg border border-cyan-400/30 bg-cyan-500/10 font-mono-num font-semibold text-cyan-300 ${pad}`}
        >
          <ResourceIcon type="crystals" size={12} />+{reward.crystals}
        </span>
      )}
      {reward.plasma > 0 && (
        <span
          className={`inline-flex items-center gap-1 rounded-lg border border-purple-400/30 bg-purple-500/10 font-mono-num font-semibold text-purple-300 ${pad}`}
        >
          <ResourceIcon type="plasma" size={12} />+{reward.plasma}
        </span>
      )}
      {reward.nanites > 0 && (
        <span
          className={`inline-flex items-center gap-1 rounded-lg border border-emerald-400/30 bg-emerald-500/10 font-mono-num font-semibold text-emerald-300 ${pad}`}
        >
          <ResourceIcon type="nanites" size={12} />+{reward.nanites}
        </span>
      )}
      {reward.techData > 0 && (
        <span
          className={`inline-flex items-center gap-1 rounded-lg border border-violet-400/30 bg-violet-500/10 font-mono-num font-semibold text-violet-300 ${pad}`}
        >
          <ResourceIcon type="techData" size={12} />+{reward.techData}
        </span>
      )}
      {reward.swarmCores > 0 && (
        <span
          className={`inline-flex items-center gap-1 rounded-lg border border-rose-400/35 bg-rose-500/15 font-mono-num font-semibold text-rose-200 ${pad}`}
        >
          <ResourceIcon type="swarmCores" size={12} />+{reward.swarmCores} Ядер
        </span>
      )}
    </div>
  );
}

export const ReflexPolygonView: React.FC<ReflexPolygonViewProps> = ({
  progress,
  onStartTrial,
  initialSelectedLevel = null,
  adminMode = false,
  adminUnlockAll = false,
  adminBattleBuild,
  onChangeAdminBattleBuild,
  onApplyAdminBattleBuildToProfile,
}) => {
  const reflexState = useMemo(
    () => sanitizeReflexMode(progress.reflexMode),
    [progress.reflexMode]
  );
  const realUnlockedLevel = Math.min(MAX_REFLEX_LEVEL, reflexState.highestCompletedLevel + 1);
  const currentUnlockedLevel = adminUnlockAll ? MAX_REFLEX_LEVEL : realUnlockedLevel;
  const [selectedLevel, setSelectedLevel] = useState<number>(() =>
    typeof initialSelectedLevel === 'number' && initialSelectedLevel >= 1
      ? Math.min(MAX_REFLEX_LEVEL, initialSelectedLevel)
      : realUnlockedLevel
  );

  // Keep selectedLevel valid if player advances
  const activeLevel =
    selectedLevel > currentUnlockedLevel ? currentUnlockedLevel : Math.max(1, selectedLevel);

  const levelConfig = useMemo(() => getReflexLevelConfig(activeLevel), [activeLevel]);
  const isCompleted = activeLevel <= reflexState.highestCompletedLevel;
  const nextMilestone = useMemo(
    () => getNextDiamondMilestone(realUnlockedLevel),
    [realUnlockedLevel]
  );

  // Build visible trial ladder window (shows all 100 levels when adminUnlockAll is active)
  const ladderLevels = useMemo(() => {
    if (adminUnlockAll) {
      return Array.from({ length: MAX_REFLEX_LEVEL }, (_, i) => i + 1);
    }
    const maxVisible = Math.min(MAX_REFLEX_LEVEL, Math.max(nextMilestone.level, currentUnlockedLevel + 4));
    const start = Math.max(1, currentUnlockedLevel - 9);
    const list: number[] = [];
    if (start > 1) {
      list.push(1);
    }
    for (let lv = start; lv <= maxVisible; lv++) {
      if (!list.includes(lv)) list.push(lv);
    }
    return list;
  }, [adminUnlockAll, currentUnlockedLevel, nextMilestone.level]);

  return (
    <div className="flex-1 overflow-y-auto px-3 py-3 pb-6">
      <div className="mx-auto flex max-w-md flex-col gap-3">
        {/* Hero Card: Reflex Polygon */}
        <section className="relative overflow-hidden rounded-2xl border border-cyan-400/35 bg-gradient-to-br from-[#0d1c33] via-[#0b1528] to-[#111930] p-3.5 shadow-[0_10px_28px_rgba(2,6,23,0.45)]">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-md border border-cyan-400/40 bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-cyan-200 uppercase">
                  <Zap className="h-3 w-3 text-cyan-300" />
                  Полигон Реакции
                </span>
                <span className="rounded-md border border-slate-700 bg-slate-900/90 px-1.5 py-0.5 font-mono-num text-[10px] font-semibold text-slate-300">
                  {levelConfig.laneCount} линий
                </span>
              </div>
              <h2 className="font-display mt-1.5 text-lg font-bold tracking-tight text-white">
                {levelConfig.isBossLevel && levelConfig.bossConfig
                  ? `БОСС ${activeLevel}: ${levelConfig.bossConfig.name}`
                  : `Испытание ${activeLevel}`}
              </h2>
              <p className="text-[11px] text-slate-400">
                {levelConfig.isBossLevel && levelConfig.bossConfig ? (
                  <>
                    {levelConfig.sectorLabel} · <span className="font-semibold text-rose-300">Босс-бой · {levelConfig.bossConfig.maxHp} ОЗ</span>
                  </>
                ) : (
                  <>
                    {levelConfig.sectorLabel} · <span className="font-semibold text-slate-200">{levelConfig.totalWaves} {pluralize(levelConfig.totalWaves, ['волна', 'волны', 'волн'])} (~{levelConfig.targetKills} {pluralize(levelConfig.targetKills, ['враг', 'врага', 'врагов'])})</span>
                  </>
                )}
              </p>
            </div>

            {levelConfig.isDiamondMilestone ? (
              <div className="flex shrink-0 flex-col items-end rounded-xl border border-sky-300/60 bg-sky-500/20 px-2.5 py-1.5 text-right">
                <span className="text-[9px] font-bold tracking-wide text-sky-200 uppercase">
                  Юбилейный
                </span>
                <span className="inline-flex items-center gap-1 font-mono-num text-sm font-extrabold text-white tabular-nums">
                  <ResourceIcon type="diamonds" size={14} />+{levelConfig.reward.diamonds}
                </span>
              </div>
            ) : (
              <div className="flex shrink-0 flex-col items-end rounded-xl border border-slate-700/80 bg-slate-900/80 px-2.5 py-1.5 text-right">
                <span className="text-[9px] font-semibold text-slate-400">
                  Исп. {nextMilestone.level}
                </span>
                <span className="inline-flex items-center gap-1 font-mono-num text-xs font-bold text-sky-300 tabular-nums">
                  <ResourceIcon type="diamonds" size={12} />+{nextMilestone.diamonds}
                </span>
              </div>
            )}
          </div>

          {/* Reward Preview */}
          <div className="mt-3 rounded-xl border border-slate-800/90 bg-slate-950/70 p-2.5">
            <div className="mb-1.5 flex items-center justify-between text-[10px]">
              <span className="font-semibold tracking-wide text-slate-400 uppercase">
                {isCompleted ? 'Награда за 1-е прохождение (получена)' : 'Награда за победу'}
              </span>
              {isCompleted && (
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-300">
                  <CheckCircle2 className="h-3 w-3" />
                  Пройдено
                </span>
              )}
            </div>
            <div className={isCompleted ? 'opacity-55' : ''}>
              <RewardChips reward={levelConfig.reward} />
            </div>
          </div>

          {/* Core Rules Strip */}
          <div className="mt-2.5 grid grid-cols-2 gap-1.5 text-[10.5px]">
            <div className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/70 px-2 py-1.5 text-slate-300">
              <Crosshair className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
              <span>1 выстрел · Чистый скилл</span>
            </div>
            <div className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/70 px-2 py-1.5 text-slate-300">
              <Heart className="h-3.5 w-3.5 shrink-0 text-rose-400" />
              <span>Лимит: {levelConfig.maxLives} {pluralize(levelConfig.maxLives, ['жизнь', 'жизни', 'жизней'])}</span>
            </div>
            <div className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/70 px-2 py-1.5 text-slate-300">
              <Flame className="h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span>Свободные уклонения без перегрева</span>
            </div>
            <div className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/70 px-2 py-1.5 text-slate-300">
              <Shield className="h-3.5 w-3.5 shrink-0 text-sky-400" />
              <span>Уклоняйся от пуль → ×2 урон!</span>
            </div>
          </div>

          {adminMode && adminBattleBuild && onChangeAdminBattleBuild && (
            <div className="mt-3">
              <AdminPreBattleBuilder
                mode="reflex"
                progress={progress}
                build={adminBattleBuild}
                onChange={onChangeAdminBattleBuild}
                onApplyToProfile={onApplyAdminBattleBuildToProfile}
              />
            </div>
          )}

          {/* Primary Launch Button */}
          <button
            type="button"
            data-story-target="reflex-start-btn"
            onClick={() => {
              soundEngine.uiClick();
              onStartTrial(activeLevel);
            }}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-teal-400 px-4 py-3 text-sm font-extrabold text-slate-950 shadow-[0_6px_20px_rgba(34,211,238,0.28)] transition-transform active:scale-[0.98]"
          >
            <Play className="h-4 w-4 fill-slate-950" />
            <span>
              {isCompleted
                ? `Тренировка: Испытание ${activeLevel}`
                : `Начать Испытание ${activeLevel}`}
            </span>
          </button>
        </section>

        {/* Lane Expansion Progression Strip */}
        <section className="rounded-xl border border-slate-800/90 bg-slate-900/60 p-2.5">
          <div className="mb-1.5 flex items-center justify-between text-[10px] font-semibold tracking-wide text-slate-400 uppercase">
            <span>Расширение полос</span>
            <span className="font-mono-num text-cyan-300">
              Пройдено: {reflexState.highestCompletedLevel}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5 text-center text-[10.5px]">
            <div
              className={`rounded-lg border px-2 py-1.5 ${
                activeLevel <= 10
                  ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200'
                  : 'border-slate-800 bg-slate-950/60 text-slate-400'
              }`}
            >
              <div className="font-bold">5 линий</div>
              <div className="font-mono-num text-[9.5px] opacity-80">Ур. 1–10</div>
            </div>
            <div
              className={`rounded-lg border px-2 py-1.5 ${
                activeLevel >= 11 && activeLevel <= 20
                  ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200'
                  : 'border-slate-800 bg-slate-950/60 text-slate-400'
              }`}
            >
              <div className="font-bold">6 линий</div>
              <div className="font-mono-num text-[9.5px] opacity-80">Ур. 11–20</div>
            </div>
            <div
              className={`rounded-lg border px-2 py-1.5 ${
                activeLevel >= 21
                  ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200'
                  : 'border-slate-800 bg-slate-950/60 text-slate-400'
              }`}
            >
              <div className="font-bold">7 линий</div>
              <div className="font-mono-num text-[9.5px] opacity-80">Ур. 21+</div>
            </div>
          </div>
        </section>

        {/* Trial Ladder */}
        <section className="rounded-xl border border-slate-800/90 bg-slate-900/60 p-3">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xs font-bold tracking-wide text-slate-200 uppercase">
              Лестница испытаний
            </h3>
            {activeLevel !== currentUnlockedLevel && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.uiClick();
                  setSelectedLevel(currentUnlockedLevel);
                }}
                className="text-[11px] font-semibold text-cyan-300 hover:text-cyan-200"
              >
                К текущему (Исп. {currentUnlockedLevel})
              </button>
            )}
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {ladderLevels.map((lv) => {
              const cfg = getReflexLevelConfig(lv);
              const cleared = lv <= reflexState.highestCompletedLevel;
              const isCurrent = lv === currentUnlockedLevel;
              const locked = lv > currentUnlockedLevel;
              const selected = lv === activeLevel;

              return (
                <button
                  key={lv}
                  type="button"
                  disabled={locked}
                  onClick={() => {
                    soundEngine.uiClick();
                    setSelectedLevel(lv);
                  }}
                  className={`relative flex flex-col items-center justify-center rounded-xl border py-2 transition-all ${
                    locked
                      ? 'cursor-not-allowed border-slate-800/80 bg-slate-950/50 text-slate-600'
                      : selected
                        ? 'border-cyan-300 bg-cyan-500/20 text-white shadow-[0_0_12px_rgba(34,211,238,0.22)]'
                        : isCurrent
                          ? 'border-teal-400/50 bg-teal-500/15 text-teal-200'
                          : 'border-slate-700/80 bg-slate-900/90 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <span className="font-mono-num text-xs font-bold">{lv}</span>
                  {cfg.isDiamondMilestone ? (
                    <span
                      className={`mt-0.5 inline-flex items-center gap-0.5 font-mono-num text-[9px] font-bold tabular-nums ${
                        cleared ? 'text-emerald-300' : 'text-sky-300'
                      }`}
                    >
                      {cleared ? (
                        <>
                          <span>✓</span>
                          <ResourceIcon type="diamonds" size={9} />
                        </>
                      ) : (
                        <>
                          <ResourceIcon type="diamonds" size={9} />+{cfg.reward.diamonds}
                        </>
                      )}
                    </span>
                  ) : cleared ? (
                    <span className="mt-0.5 text-[9px] font-semibold text-emerald-400">✓</span>
                  ) : locked ? (
                    <Lock className="mt-0.5 h-2.5 w-2.5 text-slate-600" />
                  ) : (
                    <span className="mt-0.5 font-mono-num text-[9px] text-cyan-300">
                      {cfg.laneCount}л
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Compact Enemy & Bonus Intel */}
        <section className="rounded-xl border border-slate-800/90 bg-slate-900/50 p-3">
          <div className="mb-2 text-[10px] font-bold tracking-wide text-slate-400 uppercase">
            Цели и дроны Полигона
          </div>
          <div className="grid grid-cols-2 gap-2 text-[10.5px] leading-snug text-slate-300">
            <div className="rounded-lg border border-slate-800/80 bg-slate-950/60 p-2">
              <div className="font-bold text-rose-300">Дрон · Спринтер · Прыгун</div>
              <div className="mt-0.5 text-slate-400">1 выстрел. Прыгун мигает стрелкой за 0.4с до смены полосы.</div>
            </div>
            <div className="rounded-lg border border-slate-800/80 bg-slate-950/60 p-2">
              <div className="font-bold text-cyan-300">Бронированный щит</div>
              <div className="mt-0.5 text-slate-400">2 выстрела: 1-й сбивает энергощит, 2-й уничтожает.</div>
            </div>
            <div className="rounded-lg border border-lime-500/25 bg-lime-950/20 p-2">
              <div className="font-bold text-lime-300">✕ Ложная цель (ЭМИ)</div>
              <div className="mt-0.5 text-slate-400">Не стреляй! Пропусти мимо. Выстрел отнимает 1 жизнь.</div>
            </div>
            <div className="rounded-lg border border-sky-500/25 bg-sky-950/20 p-2">
              <div className="flex items-center gap-1 font-bold text-sky-300">
                <Clock className="h-3 w-3" />
                Хроно и Рем-дроны
              </div>
              <div className="mt-0.5 text-slate-400">Сбивай: замедление врагов -45% (3.5с) или +1 ♥.</div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
