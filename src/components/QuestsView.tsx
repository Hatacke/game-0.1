import React, { useState } from 'react';
import {
  Award,
  Bomb,
  BookOpen,
  CalendarCheck,
  Check,
  Crosshair,
  Crown,
  Database,
  Flame,
  Gem,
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
import {
  ACHIEVEMENT_CATEGORIES,
  Achievement100Icon,
  getAchievements100Statuses,
  getUnclaimedAchievements100Count,
} from '../data/achievements100';
import {
  DAILY_ALL_CLEAR_BONUS,
  DAILY_QUEST_POOL,
  getDailyQuestsSummary,
} from '../data/dailyQuests';
import {
  AchievementCategory,
  AchievementId,
  DailyQuestId,
  PlayerProgress,
} from '../types/game';
import { ArchiveView } from './ArchiveView';

interface QuestsViewProps {
  progress: PlayerProgress;
  onClaimAchievement: (id: AchievementId) => void;
  onClaimAllAchievements: () => void;
  onClaimDailyQuest: (questId: DailyQuestId) => void;
  onClaimDailyBonus: () => void;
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
  onClaimAchievement,
  onClaimAllAchievements,
  onClaimDailyQuest,
  onClaimDailyBonus,
}) => {
  const [mainTab, setMainTab] = useState<'achievements' | 'daily' | 'archive'>('achievements');
  const [categoryFilter, setCategoryFilter] = useState<AchievementCategory | 'all'>('all');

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
              Задания и Архив
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              100 достижений, контракты дня и база знаний
            </p>
          </div>
          <div className="font-mono-num text-xs font-semibold text-teal-300">
            {unlockedCount}/100
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-800 bg-slate-950/75 p-1">
          <button
            type="button"
            onClick={() => {
              soundEngine.uiClick();
              setMainTab('achievements');
            }}
            className={`flex items-center justify-center gap-1 rounded-lg py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
              mainTab === 'achievements'
                ? 'bg-slate-800 text-teal-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Trophy className="h-3.5 w-3.5 shrink-0" />
            <span>100 целей</span>
            {unclaimedCount > 0 && (
              <span className="font-mono-num text-[10px] text-amber-300">({unclaimedCount})</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.uiClick();
              setMainTab('daily');
            }}
            className={`flex items-center justify-center gap-1 rounded-lg py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
              mainTab === 'daily'
                ? 'bg-slate-800 text-amber-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <CalendarCheck className="h-3.5 w-3.5 shrink-0" />
            <span>На день</span>
            {dailySummary.unclaimedCount > 0 && (
              <span className="font-mono-num text-[10px] text-amber-300">
                ({dailySummary.unclaimedCount})
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.uiClick();
              setMainTab('archive');
            }}
            className={`flex items-center justify-center gap-1 rounded-lg py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
              mainTab === 'archive'
                ? 'bg-slate-800 text-cyan-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5 shrink-0" />
            <span>Архив</span>
          </button>
        </div>
      </div>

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
                    soundEngine.victory();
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
          <div className="mb-3.5 flex gap-1.5 overflow-x-auto pb-1">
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
                    <span className="ml-1 font-mono-num text-[10px] text-amber-300">
                      +{catUnclaimed}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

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
                        <div className="flex items-center gap-2.5 font-mono-num text-[11px] text-slate-300">
                          {def.rewards.crystals > 0 && (
                            <span className="flex items-center gap-0.5 text-cyan-300">
                              <Gem className="h-3 w-3" />+{def.rewards.crystals}
                            </span>
                          )}
                          {def.rewards.alloy > 0 && (
                            <span className="flex items-center gap-0.5 text-amber-300">
                              <Wrench className="h-3 w-3" />+{def.rewards.alloy}
                            </span>
                          )}
                          {def.rewards.techData > 0 && (
                            <span className="flex items-center gap-0.5 text-violet-300">
                              <Database className="h-3 w-3" />+{def.rewards.techData}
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
                <div className="text-xs font-semibold text-amber-300">Бонус за 3 из 3 задач</div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  Выполнено {dailySummary.completedCount}/3 · Награда +{DAILY_ALL_CLEAR_BONUS} крист.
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
                  className={`rounded-lg px-3 py-1.5 font-mono-num text-xs font-bold whitespace-nowrap ${
                    dailySummary.bonusReady
                      ? 'bg-amber-400 text-slate-950 active:scale-95'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  +{DAILY_ALL_CLEAR_BONUS} крист.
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
                  <span className="flex shrink-0 items-center gap-1 font-mono-num text-xs font-semibold text-cyan-300">
                    <Gem className="h-3.5 w-3.5" />+{def.crystalReward}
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
        <ArchiveView progress={progress} onClaimAchievement={onClaimAchievement} embedded />
      )}
    </div>
  );
};
