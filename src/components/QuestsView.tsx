import React, { useState } from 'react';
import {
  Award,
  Bomb,
  BookOpen,
  CalendarCheck,
  Check,
  Crosshair,
  Crown,
  Flame,
  Gem,
  ListChecks,
  Radar,
  Shield,
  ShieldCheck,
  Skull,
  Sparkles,
  Star,
  Trophy,
  Wrench,
  Zap,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { pluralize } from '../utils/pluralize';
import { ResourceIcon, StreakIcon } from './ResourceIcon';
import {
  ACHIEVEMENT_CATEGORIES,
  Achievement100Icon,
  getAchievements100Statuses,
  getUnclaimedAchievements100Count,
} from '../data/achievements100';
import {
  DAILY_ALL_CLEAR_BONUS,
  DAILY_ALL_CLEAR_DIAMONDS,
  DAILY_QUEST_POOL,
  getDailyQuestsSummary,
} from '../data/dailyQuests';
import {
  MISSION100_CATEGORIES,
  Mission100Category,
  getMissions100Statuses,
  getUnclaimedMissions100Count,
} from '../data/missions100';
import {
  AchievementCategory,
  AchievementId,
  CommanderTitleId,
  DailyQuestId,
  EndlessProgress,
  HeroSkinId,
  PlayerProgress,
} from '../types/game';
import {
  formatDaysRussian,
  getLoginStreakStatus,
} from '../config/loginStreak';
import { ArchiveView } from './ArchiveView';
import { HorizontalScrollStrip } from './HorizontalScrollStrip';

interface QuestsViewProps {
  progress: PlayerProgress;
  endlessProgress: EndlessProgress;
  onClaimMission100: (id: string) => void;
  onClaimAllMissions100: () => void;
  onClaimAchievement: (id: AchievementId) => void;
  onClaimAllAchievements: () => void;
  onClaimDailyQuest: (questId: DailyQuestId) => void;
  onClaimDailyBonus: () => void;
  onOpenLoginStreak: () => void;
  onSelectSkin?: (skinId: HeroSkinId) => void;
  onSelectTitle?: (titleId: CommanderTitleId) => void;
}

const renderIcon = (icon: Achievement100Icon, className: string) => {
  switch (icon) {
    case 'crosshair':
      return <Crosshair className={className} />;
    case 'flame':
      return <Flame className={className} />;
    case 'skull':
      return <Skull className={className} />;
    case 'shield':
      return <Shield className={className} />;
    case 'shieldCheck':
      return <ShieldCheck className={className} />;
    case 'trophy':
      return <Trophy className={className} />;
    case 'bomb':
      return <Bomb className={className} />;
    case 'gem':
      return <Gem className={className} />;
    case 'zap':
      return <Zap className={className} />;
    case 'crown':
      return <Crown className={className} />;
    case 'star':
      return <Star className={className} />;
    case 'award':
      return <Award className={className} />;
    case 'sparkles':
      return <Sparkles className={className} />;
    case 'wrench':
      return <Wrench className={className} />;
    case 'radar':
      return <Radar className={className} />;
  }
};

export const QuestsView: React.FC<QuestsViewProps> = ({
  progress,
  endlessProgress,
  onClaimMission100,
  onClaimAllMissions100,
  onClaimAchievement,
  onClaimAllAchievements,
  onClaimDailyQuest,
  onClaimDailyBonus,
  onOpenLoginStreak,
  onSelectSkin,
  onSelectTitle,
}) => {
  const [mainTab, setMainTab] = useState<'missions' | 'achievements' | 'daily' | 'archive'>(
    'missions'
  );
  const [missionFilter, setMissionFilter] = useState<Mission100Category | 'all'>('all');
  const [categoryFilter, setCategoryFilter] = useState<AchievementCategory | 'all'>('all');
  const streakStatus = getLoginStreakStatus(progress.loginStreak);

  const missionStatuses = getMissions100Statuses(progress, endlessProgress);
  const completedMissionsCount = missionStatuses.filter((m) => m.completed).length;
  const claimedMissionsCount = missionStatuses.filter((m) => m.claimed).length;
  const unclaimedMissionsCount = getUnclaimedMissions100Count(progress, endlessProgress);

  const filteredMissions = missionStatuses
    .filter((m) => missionFilter === 'all' || m.def.category === missionFilter)
    .sort((a, b) => {
      const rank = (item: typeof a) =>
        item.completed && !item.claimed ? 0 : !item.completed ? 1 : 2;
      const diff = rank(a) - rank(b);
      if (diff !== 0) return diff;
      if (!a.completed && !b.completed) return b.pct - a.pct;
      return 0;
    });

  const statuses = getAchievements100Statuses(progress);
  const unlockedCount = statuses.filter((s) => s.unlocked).length;
  const claimedCount = statuses.filter((s) => s.claimed).length;
  const unclaimedCount = getUnclaimedAchievements100Count(progress);

  const dailySummary = getDailyQuestsSummary(progress.dailyQuests);

  const filtered = statuses
    .filter((s) => categoryFilter === 'all' || s.def.category === categoryFilter)
    .sort((a, b) => {
      const rank = (item: typeof a) =>
        item.unlocked && !item.claimed ? 0 : !item.unlocked ? 1 : 2;
      return rank(a) - rank(b);
    });

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      {/* Top View Header + Sub-tabs */}
      <div className="shrink-0 border-b border-slate-800/80 px-4 pb-3 pt-3">
        <div className="mb-3 flex items-baseline justify-between gap-2">
          <div>
            <h2 className="font-display text-sm font-semibold tracking-tight text-slate-100">
              Миссии, Задания и Архив
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              {missionStatuses.length}{' '}
              {pluralize(missionStatuses.length, ['миссия', 'миссии', 'миссий'])} всех режимов, достижения, контракты дня
            </p>
          </div>
          <div className="font-mono-num text-xs font-semibold text-teal-300">
            {mainTab === 'missions'
              ? `${completedMissionsCount}/${missionStatuses.length}`
              : `${unlockedCount}/${statuses.length}`}
          </div>
        </div>

        {/* Quick-access Login Streak Bar */}
        <button
          type="button"
          onClick={() => {
            soundEngine.uiClick();
            onOpenLoginStreak();
          }}
          className={`mb-2.5 flex min-h-[42px] w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors active:scale-[0.99] ${
            streakStatus.hasAnyUnclaimed
              ? 'border-amber-400/55 bg-gradient-to-r from-amber-500/15 via-slate-900/90 to-sky-500/15 hover:border-amber-300/75'
              : 'border-slate-800/90 bg-slate-900/70 hover:border-slate-700'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2">
            <span className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-amber-400/35 bg-amber-500/15">
              <StreakIcon size={15} />
              {streakStatus.hasAnyUnclaimed && (
                <span
                  aria-hidden="true"
                  className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border border-slate-950 bg-rose-500"
                />
              )}
            </span>
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-slate-100">
                Серия входов:{' '}
                <span className="font-mono-num tabular-nums text-amber-300">
                  {streakStatus.effectiveDisplayStreak}{' '}
                  {formatDaysRussian(streakStatus.effectiveDisplayStreak)}
                </span>
              </div>
              <div className="flex items-center gap-1 truncate text-[11px] text-slate-400">
                {streakStatus.readyMilestones.length > 0 ? (
                  <span className="inline-flex items-center gap-1 truncate tabular-nums">
                    <span>Готова веха: +{streakStatus.readyMilestones[0].diamonds}</span>
                    <ResourceIcon type="diamonds" size={11} />
                  </span>
                ) : streakStatus.nextMilestone ? (
                  <span className="inline-flex items-center gap-1 truncate tabular-nums">
                    <span>До +{streakStatus.nextMilestone.diamonds}</span>
                    <ResourceIcon type="diamonds" size={11} />
                    <span>осталось {streakStatus.daysUntilNextMilestone} дн.</span>
                  </span>
                ) : (
                  `Рекорд: ${streakStatus.maxStreak} дн.`
                )}
              </div>
            </div>
          </div>
          <span
            className={`shrink-0 text-[11px] font-bold whitespace-nowrap ${
              streakStatus.hasAnyUnclaimed ? 'text-amber-300' : 'text-slate-400'
            }`}
          >
            {streakStatus.hasAnyUnclaimed ? 'Забрать →' : 'Открыть →'}
          </span>
        </button>

        <div className="grid grid-cols-4 gap-0.5 rounded-xl border border-slate-800 bg-slate-950/75 p-1">
          <button
            type="button"
            onClick={() => {
              soundEngine.uiTab();
              setMainTab('missions');
            }}
            className={`flex min-h-[40px] min-w-0 items-center justify-center gap-0.5 rounded-lg px-1 py-2 text-[11px] font-semibold whitespace-nowrap transition-colors ${
              mainTab === 'missions'
                ? 'bg-slate-800 text-emerald-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <ListChecks className="h-3 w-3 shrink-0 hidden min-[375px]:block" />
            <span>Миссии</span>
            {unclaimedMissionsCount > 0 && (
              <span className="font-mono-num text-[11px] text-amber-300">
                {unclaimedMissionsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.uiTab();
              setMainTab('achievements');
            }}
            className={`flex min-h-[40px] min-w-0 items-center justify-center gap-0.5 rounded-lg px-1 py-2 text-[11px] font-semibold whitespace-nowrap transition-colors ${
              mainTab === 'achievements'
                ? 'bg-slate-800 text-teal-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Trophy className="h-3 w-3 shrink-0 hidden min-[375px]:block" />
            <span>Цели</span>
            {unclaimedCount > 0 && (
              <span className="font-mono-num text-[11px] text-amber-300">{unclaimedCount}</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.uiTab();
              setMainTab('daily');
            }}
            className={`flex min-h-[40px] min-w-0 items-center justify-center gap-0.5 rounded-lg px-1 py-2 text-[11px] font-semibold whitespace-nowrap transition-colors ${
              mainTab === 'daily'
                ? 'bg-slate-800 text-amber-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <CalendarCheck className="h-3 w-3 shrink-0 hidden min-[375px]:block" />
            <span>День</span>
            {dailySummary.unclaimedCount > 0 && (
              <span className="font-mono-num text-[11px] text-amber-300">
                {dailySummary.unclaimedCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.uiTab();
              setMainTab('archive');
            }}
            className={`flex min-h-[40px] min-w-0 items-center justify-center gap-0.5 rounded-lg px-1 py-2 text-[11px] font-semibold whitespace-nowrap transition-colors ${
              mainTab === 'archive'
                ? 'bg-slate-800 text-cyan-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <BookOpen className="h-3 w-3 shrink-0 hidden min-[375px]:block" />
            <span>Архив</span>
          </button>
        </div>
      </div>

      {mainTab === 'missions' && (
        <div className="flex-1 overflow-y-auto custom-scroll px-4 pb-6 pt-3">
          {/* Overall Progress Header + Claim All */}
          <div className="mb-3 rounded-xl border border-emerald-500/30 bg-gradient-to-br from-emerald-950/35 via-slate-900/80 to-slate-900/70 p-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <div className="font-semibold text-slate-100">
                  Выполнено:{' '}
                  <span className="font-mono-num text-emerald-300">
                    {completedMissionsCount} / {missionStatuses.length}
                  </span>
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  Забрано наград:{' '}
                  <span className="font-mono-num text-slate-200">
                    {claimedMissionsCount} / {missionStatuses.length}
                  </span>
                </div>
              </div>
              {unclaimedMissionsCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.rewardClaim();
                    onClaimAllMissions100();
                  }}
                  className="min-h-[40px] shrink-0 rounded-lg bg-amber-400 px-3 py-2 text-xs font-bold text-slate-950 shadow-sm shadow-amber-500/20 whitespace-nowrap transition-transform active:scale-95"
                >
                  Забрать все ({unclaimedMissionsCount})
                </button>
              )}
            </div>
            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-950/90">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-400 transition-all duration-300"
                style={{
                  width: `${Math.min(100, (completedMissionsCount / Math.max(1, missionStatuses.length)) * 100)}%`,
                }}
              />
            </div>
          </div>

          {/* Category Filter Tabs */}
          <HorizontalScrollStrip className="mb-3.5 flex gap-1.5 pb-1 pr-3">
            {MISSION100_CATEGORIES.map((cat) => {
              const catUnclaimed =
                cat.id === 'all'
                  ? unclaimedMissionsCount
                  : missionStatuses.filter(
                      (m) => m.def.category === cat.id && m.completed && !m.claimed
                    ).length;
              const isSelected = missionFilter === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    soundEngine.uiTab();
                    setMissionFilter(cat.id);
                  }}
                  className={`min-h-[40px] shrink-0 rounded-lg border px-2.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                    isSelected
                      ? 'border-emerald-400/70 bg-slate-800 text-emerald-300'
                      : 'border-slate-800 bg-slate-950/70 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {cat.label}
                  {catUnclaimed > 0 && (
                    <span className="ml-1 font-mono-num text-[11px] text-amber-300">
                      +{catUnclaimed}
                    </span>
                  )}
                </button>
              );
            })}
          </HorizontalScrollStrip>

          {/* Missions List */}
          <div className="space-y-2.5">
            {filteredMissions.map(({ def, current, completed, claimed, pct }) => {
              const ready = completed && !claimed;
              const r = def.rewards;
              return (
                <div
                  key={def.id}
                  className={`rounded-xl border p-3 transition-colors ${
                    ready
                      ? 'border-amber-400/60 bg-amber-950/20 shadow-[0_0_16px_rgba(251,191,36,0.08)]'
                      : claimed
                        ? 'border-slate-800/60 bg-slate-950/45 opacity-65'
                        : 'border-slate-800/90 bg-slate-900/60'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <div
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                        ready
                          ? 'border-amber-400/60 bg-amber-500/15 text-amber-300'
                          : claimed
                            ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                            : 'border-slate-700/80 bg-slate-950/80 text-slate-400'
                      }`}
                    >
                      {claimed ? (
                        <Check className="h-4 w-4" />
                      ) : (
                        renderIcon(def.icon, 'h-4 w-4')
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-xs font-semibold text-slate-100 leading-snug">
                          {def.title}
                        </h3>
                        {ready ? (
                          <button
                            type="button"
                            data-story-target="quest-claim-first"
                            onClick={() => onClaimMission100(def.id)}
                            className="shrink-0 rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-slate-950 transition-transform active:scale-95"
                          >
                            Забрать
                          </button>
                        ) : claimed ? (
                          <span className="shrink-0 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                            Получено
                          </span>
                        ) : (
                          <span className="shrink-0 font-mono-num text-[11px] font-semibold text-slate-400">
                            {current.toLocaleString('ru-RU')}/{def.target.toLocaleString('ru-RU')}
                          </span>
                        )}
                      </div>

                      <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                        {def.description}
                      </p>

                      {/* Progress bar */}
                      {!claimed && (
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-950">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              ready ? 'bg-amber-400' : 'bg-emerald-400/80'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      )}

                      {/* Rewards row */}
                      <div className="mt-2 flex flex-wrap items-center gap-2 font-mono-num text-[11px] tabular-nums">
                        {(r.diamonds || 0) > 0 && (
                          <span className="inline-flex items-center gap-1 font-bold text-sky-300">
                            <ResourceIcon type="diamonds" size={12} />+{r.diamonds}
                          </span>
                        )}
                        {(r.crystals || 0) > 0 && (
                          <span className="inline-flex items-center gap-1 text-cyan-300">
                            <ResourceIcon type="crystals" size={12} />+{r.crystals}
                          </span>
                        )}
                        {(r.alloy || 0) > 0 && (
                          <span className="inline-flex items-center gap-1 text-amber-300">
                            <ResourceIcon type="alloy" size={12} />+{r.alloy}
                          </span>
                        )}
                        {(r.techData || 0) > 0 && (
                          <span className="inline-flex items-center gap-1 text-violet-300">
                            <ResourceIcon type="techData" size={12} />+{r.techData}
                          </span>
                        )}
                        {(r.plasma || 0) > 0 && (
                          <span className="inline-flex items-center gap-1 text-purple-300">
                            <ResourceIcon type="plasma" size={12} />+{r.plasma}
                          </span>
                        )}
                        {(r.nanites || 0) > 0 && (
                          <span className="inline-flex items-center gap-1 text-emerald-300">
                            <ResourceIcon type="nanites" size={12} />+{r.nanites}
                          </span>
                        )}
                        {(r.swarmCores || 0) > 0 && (
                          <span className="inline-flex items-center gap-1 font-bold text-rose-300">
                            <ResourceIcon type="swarmCores" size={12} />+{r.swarmCores} яд.
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {mainTab === 'achievements' && (
        <div className="flex-1 overflow-y-auto custom-scroll px-4 pb-6 pt-3">
          {/* Progress Bar + Claim All */}
          <div className="mb-3 rounded-xl border border-slate-800 bg-slate-900/65 p-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-300">
                Открыто <strong className="font-mono-num text-slate-100">{unlockedCount}</strong> ·
                Забрано <strong className="font-mono-num text-teal-300">{claimedCount}/100</strong>
              </span>
              {unclaimedCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.rewardClaim();
                    onClaimAllAchievements();
                  }}
                  className="shrink-0 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 whitespace-nowrap transition-transform active:scale-95"
                >
                  Забрать всё ({unclaimedCount})
                </button>
              )}
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-teal-400 transition-all duration-300"
                style={{ width: `${unlockedCount}%` }}
              />
            </div>
          </div>

          {/* 10 Category Filter Tabs */}
          <HorizontalScrollStrip className="mb-3.5 flex gap-1.5 pb-1 pr-3">
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className={`shrink-0 rounded-lg border px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap ${
                categoryFilter === 'all'
                  ? 'border-teal-400/70 bg-slate-800 text-teal-300'
                  : 'border-slate-800 bg-slate-950/70 text-slate-400 hover:text-slate-200'
              }`}
            >
              Все (100)
            </button>
            {ACHIEVEMENT_CATEGORIES.map((cat) => {
              const catUnclaimed = statuses.filter(
                (s) => s.def.category === cat.id && s.unlocked && !s.claimed
              ).length;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`shrink-0 rounded-lg border px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap ${
                    categoryFilter === cat.id
                      ? 'border-teal-400/70 bg-slate-800 text-teal-300'
                      : 'border-slate-800 bg-slate-950/70 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {cat.label}
                  {catUnclaimed > 0 && (
                    <span className="ml-1 font-mono-num text-[11px] text-amber-300">
                      +{catUnclaimed}
                    </span>
                  )}
                </button>
              );
            })}
          </HorizontalScrollStrip>

          {/* Achievement List */}
          <div className="space-y-2.5">
            {filtered.map(({ def, current, target, ratio, unlocked, claimed }) => {
              const ready = unlocked && !claimed;
              return (
                <article
                  key={def.id}
                  className={`rounded-xl border p-3.5 transition-colors ${
                    ready
                      ? 'border-amber-400/55 bg-amber-500/8'
                      : claimed
                        ? 'border-teal-500/25 bg-slate-900/50'
                        : 'border-slate-800/90 bg-slate-900/45'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border"
                      style={{
                        borderColor: unlocked ? `${def.accentColor}66` : 'rgba(51,65,85,0.7)',
                        backgroundColor: unlocked ? `${def.accentColor}1A` : '#0B1120',
                        color: unlocked ? def.accentColor : '#64748B',
                      }}
                    >
                      {renderIcon(def.icon, 'h-4 w-4')}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-xs font-semibold leading-snug text-slate-100">
                          {def.title}
                        </h3>
                        {claimed && (
                          <span className="flex shrink-0 items-center gap-1 text-[11px] font-semibold text-teal-300">
                            <Check className="h-3.5 w-3.5" />
                            <span>Получено</span>
                          </span>
                        )}
                      </div>

                      <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                        {def.description}
                      </p>

                      {/* Progress Bar */}
                      <div className="mt-2 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800/90">
                          <div
                            className="h-full transition-all duration-300"
                            style={{
                              width: `${Math.round(ratio * 100)}%`,
                              backgroundColor: unlocked ? def.accentColor : '#64748B',
                            }}
                          />
                        </div>
                        <span className="font-mono-num text-[11px] font-semibold text-slate-300">
                          {current}/{target}
                        </span>
                      </div>

                      {/* Unboxed Rewards + Claim */}
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 font-mono-num text-[11px] text-slate-300 tabular-nums">
                          {def.rewards.crystals > 0 && (
                            <span className="flex items-center gap-1 text-cyan-300">
                              <ResourceIcon type="crystals" size={12} />+{def.rewards.crystals}
                            </span>
                          )}
                          {def.rewards.alloy > 0 && (
                            <span className="flex items-center gap-1 text-amber-300">
                              <ResourceIcon type="alloy" size={12} />+{def.rewards.alloy}
                            </span>
                          )}
                          {def.rewards.techData > 0 && (
                            <span className="flex items-center gap-1 text-violet-300">
                              <ResourceIcon type="techData" size={12} />+{def.rewards.techData}
                            </span>
                          )}
                        </div>

                        {ready && (
                          <button
                            type="button"
                            onClick={() => onClaimAchievement(def.id)}
                            className="shrink-0 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 whitespace-nowrap transition-transform active:scale-95"
                          >
                            Забрать
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {mainTab === 'daily' && (
        <div className="flex-1 overflow-y-auto custom-scroll px-4 pb-6 pt-3 space-y-3">
          <div className="rounded-xl border border-slate-800 bg-slate-900/65 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-amber-300">
                  Ежедневные контракты (обновление в 00:00)
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                  <span>Выполнено {dailySummary.completedCount}/3 · Сундук:</span>
                  <span className="inline-flex items-center gap-0.5 font-mono-num text-cyan-300">
                    <ResourceIcon type="crystals" size={11} />+{DAILY_ALL_CLEAR_BONUS}
                  </span>
                  <span className="inline-flex items-center gap-0.5 font-mono-num text-amber-300">
                    <ResourceIcon type="alloy" size={11} />+150
                  </span>
                  <span className="inline-flex items-center gap-0.5 font-mono-num text-sky-300">
                    <ResourceIcon type="diamonds" size={11} />+{DAILY_ALL_CLEAR_DIAMONDS}
                  </span>
                </div>
              </div>
              {progress.dailyQuests.bonusClaimed ? (
                <span className="flex items-center gap-1 text-xs font-semibold text-teal-300">
                  <Check className="h-4 w-4" />
                  Получен
                </span>
              ) : (
                <button
                  type="button"
                  disabled={!dailySummary.bonusReady}
                  onClick={onClaimDailyBonus}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-2 font-mono-num text-[11px] font-bold whitespace-nowrap ${
                    dailySummary.bonusReady
                      ? 'bg-gradient-to-r from-amber-400 to-cyan-300 text-slate-950 active:scale-95'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <ResourceIcon type="crystals" size={11} />+{DAILY_ALL_CLEAR_BONUS}
                  <ResourceIcon type="alloy" size={11} />+150
                  <ResourceIcon type="diamonds" size={11} />+{DAILY_ALL_CLEAR_DIAMONDS}
                </button>
              )}
            </div>
          </div>

          {progress.dailyQuests.quests.map((item) => {
            const def = DAILY_QUEST_POOL.find((q) => q.id === item.questId);
            if (!def) return null;
            const current = Math.min(def.target, item.progress);
            const done = current >= def.target;
            const pct = Math.min(100, (current / def.target) * 100);
            return (
              <div
                key={item.questId}
                className={`rounded-xl border p-3.5 ${
                  done && !item.claimed
                    ? 'border-amber-400/55 bg-amber-500/8'
                    : 'border-slate-800/90 bg-slate-900/50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-semibold text-slate-100">{def.title}</h4>
                    <p className="mt-0.5 text-xs text-slate-400">{def.description}</p>
                  </div>
                  <span className="flex shrink-0 items-center gap-1 font-mono-num text-xs font-semibold text-cyan-300 tabular-nums">
                    <ResourceIcon type="crystals" size={14} />+{def.crystalReward}
                  </span>
                </div>
                <div className="mt-2.5 flex items-center gap-2.5">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full bg-teal-400 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="font-mono-num text-xs text-slate-300">
                    {current}/{def.target}
                  </span>
                  {done && !item.claimed && (
                    <button
                      type="button"
                      onClick={() => onClaimDailyQuest(item.questId)}
                      className="rounded-lg bg-amber-400 px-3 py-1 text-xs font-bold text-slate-950 whitespace-nowrap"
                    >
                      Забрать
                    </button>
                  )}
                  {item.claimed && (
                    <Check className="h-4 w-4 shrink-0 text-teal-300" />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {mainTab === 'archive' && (
        <ArchiveView
          progress={progress}
          endlessBestWave={endlessProgress.bestWave}
          onClaimAchievement={onClaimAchievement}
          onSelectSkin={onSelectSkin}
          onSelectTitle={onSelectTitle}
          embedded
        />
      )}
    </div>
  );
};
