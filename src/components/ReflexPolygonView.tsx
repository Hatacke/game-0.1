import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Crosshair,
  Flame,
  Heart,
  Lock,
  Play,
  Shield,
  Sparkles,
  Star,
  Zap,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { ResourceIcon } from './ResourceIcon';
import { pluralize } from '../utils/pluralize';
import {
  getDailyReflexSprintConfig,
  getExpert8LReflexConfig,
  getNextDiamondMilestone,
  getReflexLevelConfig,
  getTodayDateStr,
  MAX_REFLEX_LEVEL,
  ReflexLevelConfig,
  ReflexLevelReward,
  sanitizeReflexMode,
} from '../config/reflexMode';
import { PlayerProgress } from '../types/game';
import { AdminPreBattleBuilder } from './AdminPreBattleBuilder';
import { AdminBattleBuildConfig } from '../state/adminSandbox';

interface ReflexPolygonViewProps {
  progress: PlayerProgress;
  onStartTrial: (level: number) => void;
  onStartSpecialTrial?: (config: ReflexLevelConfig) => void;
  initialSelectedLevel?: number | null;
  adminMode?: boolean;
  adminUnlockAll?: boolean;
  adminBattleBuild?: AdminBattleBuildConfig;
  onChangeAdminBattleBuild?: (next: AdminBattleBuildConfig) => void;
  onApplyAdminBattleBuildToProfile?: (build: AdminBattleBuildConfig) => void;
}

function RewardChips({ reward, compact = false }: { reward: ReflexLevelReward; compact?: boolean }) {
  const pad = compact ? 'px-1.5 py-0.5 text-[11px]' : 'px-2 py-1 text-[11px]';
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
          <ResourceIcon type="swarmCores" size={12} />+{reward.swarmCores}{' '}
          {pluralize(reward.swarmCores, ['Ядро', 'Ядра', 'Ядер'])}
        </span>
      )}
    </div>
  );
}

type PreviewKind =
  | 'standard'
  | 'sprinter'
  | 'zigzag'
  | 'armored'
  | 'shooter'
  | 'twin_gunner'
  | 'fan_trooper'
  | 'laser_sniper'
  | 'miner'
  | 'reflector'
  | 'decoy'
  | 'chrono'
  | 'repair';

const INTEL_ITEMS: Array<{
  kind: PreviewKind;
  name: string;
  desc: string;
  accent: string;
}> = [
  { kind: 'standard', name: 'Дрон', desc: '1 выстрел, базовый перехватчик', accent: 'text-rose-300' },
  { kind: 'sprinter', name: 'Спринтер', desc: 'Ускоренный клин, +145 очков', accent: 'text-amber-300' },
  { kind: 'zigzag', name: 'Прыгун', desc: 'Мигает стрелкой 0.4с и прыгает на соседнюю полосу', accent: 'text-purple-300' },
  { kind: 'armored', name: 'Щитоносец', desc: '2 выстрела: сбейте щит, затем корпус', accent: 'text-cyan-300' },
  { kind: 'shooter', name: 'Стрелок', desc: 'Зарядка 0.45с, затем ответный болт', accent: 'text-rose-300' },
  { kind: 'twin_gunner', name: 'Двойной стрелок', desc: 'Широкий корпус, парный залп болтов', accent: 'text-orange-300' },
  { kind: 'fan_trooper', name: 'Веерный', desc: '3 ствола: веер по 3 полосам, заряд 0.6с', accent: 'text-fuchsia-300' },
  { kind: 'laser_sniper', name: 'Лазер-снайпер', desc: 'Наводка и прожиг всей полосы', accent: 'text-pink-300' },
  { kind: 'miner', name: 'Минёр', desc: 'Ставит мину на полосе — уйдите до взрыва', accent: 'text-emerald-300' },
  { kind: 'reflector', name: 'Зеркало', desc: 'Мигает кольцом 0.35с, затем отражает выстрел', accent: 'text-yellow-300' },
  { kind: 'decoy', name: 'Ложная цель (ЭМИ)', desc: 'Не стреляйте! Пропустите мимо, иначе −1 жизнь', accent: 'text-lime-300' },
  { kind: 'chrono', name: 'Хроно-дрон', desc: 'Сбейте: замедление врагов на 45% на 3.5с', accent: 'text-sky-300' },
  { kind: 'repair', name: 'Рем-дрон', desc: 'Сбейте: восстанавливает +1 жизнь', accent: 'text-emerald-300' },
];

function ReflexTargetSvg({ kind }: { kind: PreviewKind }) {
  return (
    <svg viewBox="0 0 32 32" className="h-7 w-7 shrink-0" aria-hidden="true">
      {kind === 'standard' && (
        <g>
          <polygon points="16,27 27,12 21,7 16,11 11,7 5,12" fill="#3b0f1e" stroke="#fb7185" strokeWidth="1.8" />
          <circle cx="16" cy="17" r="3" fill="#fda4af" />
        </g>
      )}
      {kind === 'sprinter' && (
        <g>
          <polygon points="16,29 22,14 25,6 16,10 7,6 10,14" fill="#451a03" stroke="#fbbf24" strokeWidth="1.8" />
          <polygon points="16,23 18.5,14 13.5,14" fill="#fef08a" />
        </g>
      )}
      {kind === 'zigzag' && (
        <g>
          <polygon points="16,27 27,16 22,7 16,12 10,7 5,16" fill="#2e1065" stroke="#c084fc" strokeWidth="1.8" />
          <polygon points="16,21 20,16 16,11 12,16" fill="#e9d5ff" />
        </g>
      )}
      {kind === 'armored' && (
        <g>
          <circle cx="16" cy="16" r="13" fill="rgba(34,211,238,0.14)" stroke="#67e8f9" strokeWidth="1.8" strokeDasharray="16 6" />
          <polygon points="16,25 24,19 25,11 20,7 12,7 7,11 8,19" fill="#1e293b" stroke="#94a3b8" strokeWidth="1.6" />
          <circle cx="16" cy="16" r="3.5" fill="#f97316" />
        </g>
      )}
      {kind === 'shooter' && (
        <g>
          <polygon points="16,26 25,13 21,7 11,7 7,13" fill="#4c0519" stroke="#fb7185" strokeWidth="1.7" />
          <rect x="14.2" y="20" width="3.6" height="8" fill="#fb7185" />
          <circle cx="16" cy="15" r="2.8" fill="#fef08a" />
        </g>
      )}
      {kind === 'twin_gunner' && (
        <g>
          <polygon points="16,23 27,19 26,8 6,8 5,19" fill="#431407" stroke="#fb923c" strokeWidth="1.7" />
          <rect x="9" y="18" width="3.4" height="9" fill="#fb923c" />
          <rect x="19.6" y="18" width="3.4" height="9" fill="#fb923c" />
          <circle cx="16" cy="15" r="2.8" fill="#fef08a" />
        </g>
      )}
      {kind === 'fan_trooper' && (
        <g>
          <polygon points="16,24 27,17 23,8 9,8 5,17" fill="#3b0764" stroke="#c084fc" strokeWidth="1.7" />
          <line x1="16" y1="20" x2="16" y2="29" stroke="#e879f9" strokeWidth="2.4" strokeLinecap="round" />
          <line x1="11" y1="19" x2="6" y2="27" stroke="#e879f9" strokeWidth="2.4" strokeLinecap="round" />
          <line x1="21" y1="19" x2="26" y2="27" stroke="#e879f9" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="16" cy="16" r="3" fill="#e879f9" />
        </g>
      )}
      {kind === 'laser_sniper' && (
        <g>
          <polygon points="16,28 22,10 16,6 10,10" fill="#500724" stroke="#ec4899" strokeWidth="1.7" />
          <rect x="14.8" y="19" width="2.4" height="10" fill="#f472b6" />
          <circle cx="16" cy="16" r="2.4" fill="#fbcfe8" />
        </g>
      )}
      {kind === 'miner' && (
        <g>
          <polygon points="26,11 26,21 16,27 6,21 6,11 16,5" fill="#064e3b" stroke="#34d399" strokeWidth="1.8" />
          <rect x="3" y="13" width="3" height="6" fill="#fde047" />
          <rect x="26" y="13" width="3" height="6" fill="#fde047" />
          <circle cx="16" cy="16" r="4" fill="#a7f3d0" />
        </g>
      )}
      {kind === 'reflector' && (
        <g>
          <circle cx="16" cy="16" r="13" fill="rgba(250,204,21,0.16)" stroke="#fde047" strokeWidth="2" />
          <polygon points="16,25 25,16 16,7 7,16" fill="#422006" stroke="#eab308" strokeWidth="1.8" />
        </g>
      )}
      {kind === 'decoy' && (
        <g>
          <circle cx="16" cy="16" r="12" fill="#1a2e05" stroke="#a3e635" strokeWidth="2" />
          <line x1="11" y1="11" x2="21" y2="21" stroke="#d9f99d" strokeWidth="2.8" strokeLinecap="round" />
          <line x1="21" y1="11" x2="11" y2="21" stroke="#d9f99d" strokeWidth="2.8" strokeLinecap="round" />
        </g>
      )}
      {kind === 'chrono' && (
        <g>
          <circle cx="16" cy="16" r="11.5" fill="#082f49" stroke="#38bdf8" strokeWidth="2" />
          <line x1="16" y1="16" x2="16" y2="9.5" stroke="#e0f2fe" strokeWidth="2" strokeLinecap="round" />
          <line x1="16" y1="16" x2="21" y2="18" stroke="#e0f2fe" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}
      {kind === 'repair' && (
        <g>
          <circle cx="16" cy="16" r="11.5" fill="#022c22" stroke="#34d399" strokeWidth="2" />
          <rect x="14.2" y="10" width="3.6" height="12" fill="#a7f3d0" />
          <rect x="10" y="14.2" width="12" height="3.6" fill="#a7f3d0" />
        </g>
      )}
    </svg>
  );
}

const DECADE_TABS = Array.from({ length: 10 }, (_, idx) => ({
  idx,
  start: idx * 10 + 1,
  end: (idx + 1) * 10,
  label: `${idx * 10 + 1}–${(idx + 1) * 10}`,
}));

export const ReflexPolygonView: React.FC<ReflexPolygonViewProps> = ({
  progress,
  onStartTrial,
  onStartSpecialTrial,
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
  const [activeDecadeIdx, setActiveDecadeIdx] = useState<number>(() =>
    Math.min(9, Math.floor((Math.max(1, selectedLevel) - 1) / 10))
  );
  const [intelExpanded, setIntelExpanded] = useState(false);

  const activeLevel =
    selectedLevel > currentUnlockedLevel ? currentUnlockedLevel : Math.max(1, selectedLevel);

  const levelConfig = useMemo(() => getReflexLevelConfig(activeLevel), [activeLevel]);
  const levelRecord = reflexState.levelRecords?.[activeLevel];
  const isCompleted = activeLevel <= reflexState.highestCompletedLevel;
  const nextMilestone = useMemo(
    () => getNextDiamondMilestone(realUnlockedLevel),
    [realUnlockedLevel]
  );

  const todayStr = getTodayDateStr();
  const dailyConfig = useMemo(() => getDailyReflexSprintConfig(todayStr), [todayStr]);
  const expert8LConfig = useMemo(() => getExpert8LReflexConfig(), []);
  const dailyState = reflexState.dailySprint;
  const playedDailyToday = dailyState?.lastDate === todayStr;

  const decadeLevels = useMemo(() => {
    const start = activeDecadeIdx * 10 + 1;
    return Array.from({ length: 10 }, (_, i) => start + i);
  }, [activeDecadeIdx]);

  const totalStars = useMemo(() => {
    const records = reflexState.levelRecords ?? {};
    return Object.values(records).reduce((sum, r) => sum + (r?.bestStars ?? 0), 0);
  }, [reflexState.levelRecords]);

  return (
    <div className="flex-1 overflow-y-auto px-3 py-3 pb-6">
      <div className="mx-auto flex max-w-md flex-col gap-3">
        {/* Hero Card: Reflex Polygon */}
        <section className="relative overflow-hidden rounded-2xl border border-cyan-400/35 bg-gradient-to-br from-[#0d1c33] via-[#0b1528] to-[#111930] p-3.5 shadow-[0_10px_28px_rgba(2,6,23,0.45)]">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-md border border-cyan-400/40 bg-cyan-500/15 px-1.5 py-0.5 text-[11px] font-bold tracking-wide text-cyan-200 uppercase">
                  <Zap className="h-3 w-3 text-cyan-300" />
                  Полигон Реакции
                </span>
                <span className="rounded-md border border-slate-700 bg-slate-900/90 px-1.5 py-0.5 font-mono-num text-[11px] font-semibold text-slate-300">
                  {levelConfig.laneCount} линий
                </span>
                <span className="rounded-md border border-indigo-400/35 bg-indigo-500/15 px-1.5 py-0.5 text-[11px] font-semibold text-indigo-200">
                  {levelConfig.trialFormatLabel}
                </span>
              </div>
              <h2 className="font-display mt-1.5 text-lg font-bold tracking-tight text-white">
                {levelConfig.isBossLevel && levelConfig.bossConfig
                  ? `БОСС ${activeLevel}: ${levelConfig.bossConfig.name}`
                  : `Испытание ${activeLevel}`}
              </h2>
              {levelConfig.isBossLevel && levelConfig.bossConfig && (
                <div className="text-[11px] font-semibold text-amber-200/90">
                  {levelConfig.bossConfig.subtitle}
                </div>
              )}
              <p className="text-[11px] text-slate-400">
                {levelConfig.isBossLevel && levelConfig.bossConfig ? (
                  <>
                    {levelConfig.sectorLabel} ·{' '}
                    <span className="font-semibold text-rose-300">
                      Босс · {levelConfig.bossConfig.maxHp} ОЗ
                    </span>
                  </>
                ) : (
                  <>
                    {levelConfig.sectorLabel} ·{' '}
                    <span className="font-semibold text-slate-200">
                      {levelConfig.totalWaves}{' '}
                      {pluralize(levelConfig.totalWaves, ['волна', 'волны', 'волн'])} (~
                      {levelConfig.targetKills}{' '}
                      {pluralize(levelConfig.targetKills, ['враг', 'врага', 'врагов'])})
                    </span>
                  </>
                )}
              </p>
              {levelRecord && (
                <div className="mt-1 flex items-center gap-2 text-[11px]">
                  <span className="inline-flex items-center gap-0.5 text-amber-300">
                    {[1, 2, 3].map((s) => (
                      <Star
                        key={s}
                        className={`h-3 w-3 ${
                          s <= levelRecord.bestStars
                            ? 'fill-amber-400 text-amber-300'
                            : 'text-slate-700'
                        }`}
                      />
                    ))}
                  </span>
                  <span className="font-mono-num text-slate-300">
                    Рекорд: {levelRecord.bestScore.toLocaleString('ru-RU')} · {levelRecord.bestTime.toFixed(1)}с
                  </span>
                </div>
              )}
            </div>

            {levelConfig.isDiamondMilestone ? (
              <div className="flex shrink-0 flex-col items-end rounded-xl border border-sky-300/60 bg-sky-500/20 px-2.5 py-1.5 text-right">
                <span className="text-[11px] font-bold tracking-wide text-sky-200 uppercase">
                  Юбилейный
                </span>
                <span className="inline-flex items-center gap-1 font-mono-num text-sm font-extrabold text-white tabular-nums">
                  <ResourceIcon type="diamonds" size={14} />+{levelConfig.reward.diamonds}
                </span>
              </div>
            ) : (
              <div className="flex shrink-0 flex-col items-end rounded-xl border border-slate-700/80 bg-slate-900/80 px-2.5 py-1.5 text-right">
                <span className="text-[11px] font-semibold text-slate-400">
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
            <div className="mb-1.5 flex items-center justify-between text-[11px]">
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
          <div className="mt-2.5 grid grid-cols-2 gap-1.5 text-[11px]">
            <div className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/70 px-2 py-1.5 text-slate-300">
              <Crosshair className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
              <span>1 выстрел · Парирование ×3</span>
            </div>
            <div className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/70 px-2 py-1.5 text-slate-300">
              <Heart className="h-3.5 w-3.5 shrink-0 text-rose-400" />
              <span>
                Лимит: {levelConfig.maxLives}{' '}
                {pluralize(levelConfig.maxLives, ['жизнь', 'жизни', 'жизней'])}
              </span>
            </div>
            <div className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/70 px-2 py-1.5 text-slate-300">
              <Flame className="h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span>Поток ×5 · Кувырок (свайп ↓)</span>
            </div>
            <div className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/70 px-2 py-1.5 text-slate-300">
              <Shield className="h-3.5 w-3.5 shrink-0 text-sky-400" />
              <span>Уклонения → Перегрузка ×2</span>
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
            className="mt-3 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-teal-400 px-4 py-3 text-sm font-extrabold text-slate-950 shadow-[0_6px_20px_rgba(34,211,238,0.28)] transition-transform active:scale-[0.98]"
          >
            <Play className="h-4 w-4 fill-slate-950" />
            <span>
              {isCompleted
                ? `Тренировка: Испытание ${activeLevel}`
                : `Начать Испытание ${activeLevel}`}
            </span>
          </button>
        </section>

        {/* Special Modes: Daily Sprint & Expert 8L */}
        {onStartSpecialTrial && (
          <section className="grid grid-cols-2 gap-2">
            {/* Daily Sprint */}
            <div className="flex flex-col justify-between rounded-xl border border-amber-400/35 bg-gradient-to-br from-amber-950/30 to-slate-950/90 p-2.5">
              <div>
                <div className="flex items-center justify-between gap-1">
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold tracking-wide text-amber-300 uppercase">
                    <Calendar className="h-3 w-3" />
                    Реакция дня
                  </span>
                  {playedDailyToday && dailyState?.bestRank && (
                    <span className="rounded bg-amber-400/20 px-1.5 py-0.5 font-mono-num text-[11px] font-extrabold text-amber-200">
                      Ранг {dailyState.bestRank}
                    </span>
                  )}
                </div>
                <div className="mt-1 text-[11px] font-semibold text-white leading-tight">
                  {dailyConfig.dailyModifierLabel}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  60с · 6 линий · Серия: {dailyState?.streak ?? 0} дн.
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.uiClick();
                  onStartSpecialTrial(dailyConfig);
                }}
                className="mt-2 flex min-h-[40px] w-full items-center justify-center gap-1 rounded-lg border border-amber-400/50 bg-amber-500/20 px-2 py-1.5 text-[11px] font-bold text-amber-100 transition-transform active:scale-[0.98]"
              >
                <Play className="h-3 w-3 fill-amber-200" />
                <span>{playedDailyToday ? 'Улучшить счёт' : 'Спринт 60с'}</span>
              </button>
            </div>

            {/* Expert 8L */}
            <div className="flex flex-col justify-between rounded-xl border border-fuchsia-400/35 bg-gradient-to-br from-fuchsia-950/30 to-slate-950/90 p-2.5">
              <div>
                <div className="flex items-center justify-between gap-1">
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold tracking-wide text-fuchsia-300 uppercase">
                    <Sparkles className="h-3 w-3" />
                    Перегрузка 8Л
                  </span>
                  <span className="rounded bg-fuchsia-500/20 px-1.5 py-0.5 font-mono-num text-[11px] font-bold text-fuchsia-200">
                    8 линий
                  </span>
                </div>
                <div className="mt-1 text-[11px] font-semibold text-white leading-tight">
                  Эксперт-испытание
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  Экран ≥390px · Побед: {reflexState.expert8LClears ?? 0}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.uiClick();
                  onStartSpecialTrial(expert8LConfig);
                }}
                className="mt-2 flex min-h-[40px] w-full items-center justify-center gap-1 rounded-lg border border-fuchsia-400/50 bg-fuchsia-500/20 px-2 py-1.5 text-[11px] font-bold text-fuchsia-100 transition-transform active:scale-[0.98]"
              >
                <Play className="h-3 w-3 fill-fuchsia-200" />
                <span>Запуск 8Л</span>
              </button>
            </div>
          </section>
        )}

        {/* Lane Expansion Progression Strip */}
        <section className="rounded-xl border border-slate-800/90 bg-slate-900/60 p-2.5">
          <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold tracking-wide text-slate-400 uppercase">
            <span>Расширение полос</span>
            <span className="inline-flex items-center gap-2 font-mono-num text-cyan-300">
              <span>Пройдено: {reflexState.highestCompletedLevel}/100</span>
              <span className="inline-flex items-center gap-0.5 text-amber-300">
                <Star className="h-3 w-3 fill-amber-400 text-amber-300" />
                {totalStars}
              </span>
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5 text-center text-[11px]">
            <div
              className={`rounded-lg border px-2 py-1.5 ${
                activeLevel <= 10
                  ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200'
                  : 'border-slate-800 bg-slate-950/60 text-slate-400'
              }`}
            >
              <div className="font-bold">5 линий</div>
              <div className="font-mono-num text-[11px] opacity-80">Ур. 1–10</div>
            </div>
            <div
              className={`rounded-lg border px-2 py-1.5 ${
                activeLevel >= 11 && activeLevel <= 20
                  ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200'
                  : 'border-slate-800 bg-slate-950/60 text-slate-400'
              }`}
            >
              <div className="font-bold">6 линий</div>
              <div className="font-mono-num text-[11px] opacity-80">Ур. 11–20</div>
            </div>
            <div
              className={`rounded-lg border px-2 py-1.5 ${
                activeLevel >= 21
                  ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200'
                  : 'border-slate-800 bg-slate-950/60 text-slate-400'
              }`}
            >
              <div className="font-bold">7 линий</div>
              <div className="font-mono-num text-[11px] opacity-80">Ур. 21–100</div>
            </div>
          </div>
        </section>

        {/* Trial Ladder with Decade Tabs (1-10 ... 91-100) */}
        <section className="rounded-xl border border-slate-800/90 bg-slate-900/60 p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold tracking-wide text-slate-200 uppercase">
              Лестница испытаний
            </h3>
            {activeLevel !== realUnlockedLevel && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.uiClick();
                  setSelectedLevel(realUnlockedLevel);
                  setActiveDecadeIdx(Math.min(9, Math.floor((realUnlockedLevel - 1) / 10)));
                }}
                className="flex min-h-[44px] items-center rounded-lg border border-cyan-400/35 bg-cyan-500/10 px-3 text-[11px] font-semibold text-cyan-300 hover:text-cyan-200"
              >
                К текущему (Ур. {realUnlockedLevel})
              </button>
            )}
          </div>

          {/* Decade Selector Tabs */}
          <div className="mb-2.5 flex gap-1 overflow-x-auto pb-1">
            {DECADE_TABS.map((tab) => {
              const isSelectedTab = tab.idx === activeDecadeIdx;
              const unlockedInDecade = currentUnlockedLevel >= tab.start;
              return (
                <button
                  key={tab.idx}
                  type="button"
                  onClick={() => {
                    soundEngine.uiClick();
                    setActiveDecadeIdx(tab.idx);
                  }}
                  className={`shrink-0 rounded-lg border px-2 py-1.5 font-mono-num text-[11px] font-bold transition-colors ${
                    isSelectedTab
                      ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100'
                      : unlockedInDecade
                        ? 'border-slate-700/80 bg-slate-950/70 text-slate-300 hover:border-slate-600'
                        : 'border-slate-800/70 bg-slate-950/40 text-slate-500'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {decadeLevels.map((lv) => {
              const cfg = getReflexLevelConfig(lv);
              const cleared = lv <= reflexState.highestCompletedLevel;
              const isCurrent = lv === currentUnlockedLevel;
              const locked = lv > currentUnlockedLevel;
              const selected = lv === activeLevel;
              const rec = reflexState.levelRecords?.[lv];
              const stars = rec?.bestStars ?? 0;

              return (
                <button
                  key={lv}
                  type="button"
                  disabled={locked}
                  onClick={() => {
                    soundEngine.uiClick();
                    setSelectedLevel(lv);
                  }}
                  className={`relative flex min-h-[48px] flex-col items-center justify-center rounded-xl border py-1.5 transition-all ${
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
                      className={`mt-0.5 inline-flex items-center gap-0.5 font-mono-num text-[11px] font-bold tabular-nums ${
                        cleared ? 'text-emerald-300' : 'text-sky-300'
                      }`}
                    >
                      {cleared ? (
                        <>
                          <Check className="h-2.5 w-2.5" />
                          <ResourceIcon type="diamonds" size={9} />
                        </>
                      ) : (
                        <>
                          <ResourceIcon type="diamonds" size={9} />+{cfg.reward.diamonds}
                        </>
                      )}
                    </span>
                  ) : cleared ? (
                    <span className="mt-0.5 inline-flex items-center gap-0.5 text-amber-300">
                      {stars > 0 ? (
                        [1, 2, 3].map((s) => (
                          <Star
                            key={s}
                            className={`h-2.5 w-2.5 ${
                              s <= stars ? 'fill-amber-400 text-amber-300' : 'text-slate-700'
                            }`}
                          />
                        ))
                      ) : (
                        <Check className="h-3 w-3 text-emerald-400" />
                      )}
                    </span>
                  ) : locked ? (
                    <Lock className="mt-0.5 h-2.5 w-2.5 text-slate-600" />
                  ) : (
                    <span className="mt-0.5 font-mono-num text-[11px] text-cyan-300">
                      {cfg.laneCount}л
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Enemy & Bonus Intel with Real Mini-SVG Previews (all 13 types) */}
        <section className="rounded-xl border border-slate-800/90 bg-slate-900/50 p-3">
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-slate-400 uppercase">
              <Clock className="h-3 w-3 text-cyan-400" />
              <span>Цели и дроны Полигона (13 типов)</span>
            </div>
            <button
              type="button"
              onClick={() => {
                soundEngine.uiClick();
                setIntelExpanded((v) => !v);
              }}
              className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] font-semibold text-cyan-300"
            >
              {intelExpanded ? 'Свернуть' : 'Показать все 13'}
            </button>
          </div>
          <div className="grid grid-cols-1 gap-1.5 text-[11px] leading-snug text-slate-300">
            {(intelExpanded ? INTEL_ITEMS : INTEL_ITEMS.slice(0, 6)).map((item) => (
              <div
                key={item.kind}
                className="flex items-center gap-2.5 rounded-lg border border-slate-800/80 bg-slate-950/60 px-2.5 py-1.5"
              >
                <ReflexTargetSvg kind={item.kind} />
                <div className="min-w-0">
                  <div className={`font-bold ${item.accent}`}>{item.name}</div>
                  <div className="text-slate-400">{item.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
