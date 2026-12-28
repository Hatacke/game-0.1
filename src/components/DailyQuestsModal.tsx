import React, { useEffect, useState } from 'react';
import {
  Bomb,
  CalendarCheck,
  Check,
  Clock,
  Crosshair,
  Crown,
  Gem,
  Gift,
  ShieldCheck,
  Sparkles,
  Star,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { ResourceIcon } from './ResourceIcon';
import {
  DAILY_ALL_CLEAR_BONUS,
  DAILY_ALL_CLEAR_DIAMONDS,
  DailyQuestIcon,
  getDailyQuestDef,
  getDailyQuestsSummary,
  getTimeUntilNextDayLabel,
} from '../data/dailyQuests';
import { DailyQuestId, DailyQuestsState } from '../types/game';

interface DailyQuestsModalProps {
  dailyQuests: DailyQuestsState;
  onClaimQuest: (questId: DailyQuestId) => void;
  onClaimBonus: () => void;
  onClose: () => void;
}

const renderQuestIcon = (icon: DailyQuestIcon, className: string) => {
  switch (icon) {
    case 'crosshair':
      return <Crosshair className={className} />;
    case 'shieldCheck':
      return <ShieldCheck className={className} />;
    case 'trophy':
      return <Trophy className={className} />;
    case 'star':
      return <Star className={className} />;
    case 'gem':
      return <Gem className={className} />;
    case 'bomb':
      return <Bomb className={className} />;
    case 'zap':
      return <Zap className={className} />;
    case 'sparkles':
      return <Sparkles className={className} />;
    case 'crown':
      return <Crown className={className} />;
  }
};

export const DailyQuestsModal: React.FC<DailyQuestsModalProps> = ({
  dailyQuests,
  onClaimQuest,
  onClaimBonus,
  onClose,
}) => {
  const [countdownLabel, setCountdownLabel] = useState(() => getTimeUntilNextDayLabel());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setCountdownLabel(getTimeUntilNextDayLabel());
    }, 30000);
    return () => window.clearInterval(timer);
  }, []);

  const summary = getDailyQuestsSummary(dailyQuests);

  return (
    <div
      className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/82 p-4 backdrop-blur-xs"
      onClick={() => {
        soundEngine.uiClick();
        onClose();
      }}
    >
      <div
        className="flex max-h-[86dvh] w-full max-w-[385px] flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-[#0C1322] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-800/90 bg-slate-900/60 px-4 py-3.5">
          <div>
            <div className="flex items-center gap-1.5">
              <CalendarCheck className="h-4 w-4 text-teal-300" />
              <h3 className="font-display text-sm font-semibold text-slate-100">
                Ежедневные задачи
              </h3>
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-400">
              <Clock className="h-3 w-3 text-slate-500" />
              <span>Обновление через {countdownLabel}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.uiClose();
              onClose();
            }}
            aria-label="Закрыть ежедневные задачи"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable quest list */}
        <div className="flex-1 space-y-2.5 overflow-y-auto custom-scroll p-4">
          {dailyQuests.quests.map((item) => {
            const def = getDailyQuestDef(item.questId);
            if (!def) return null;

            const current = Math.min(item.progress, def.target);
            const ratio = Math.min(1, current / def.target);
            const completed = current >= def.target;
            const readyToClaim = completed && !item.claimed;

            return (
              <article
                key={def.id}
                className={`rounded-xl border p-3 transition-colors ${
                  readyToClaim
                    ? 'border-amber-400/55 bg-amber-500/8'
                    : item.claimed
                      ? 'border-teal-500/30 bg-slate-900/55'
                      : 'border-slate-800/90 bg-slate-900/50'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border"
                    style={{
                      borderColor: completed ? `${def.accentColor}66` : 'rgba(51, 65, 85, 0.7)',
                      backgroundColor: completed ? `${def.accentColor}1A` : '#0B1120',
                      color: completed ? def.accentColor : '#94A3B8',
                    }}
                  >
                    {renderQuestIcon(def.icon, 'h-4 w-4')}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="text-xs font-semibold leading-snug text-slate-100">
                        {def.title}
                      </h4>
                      {item.claimed ? (
                        <span className="flex shrink-0 items-center gap-1 text-[11px] font-semibold text-teal-300">
                          <Check className="h-3.5 w-3.5" />
                          <span>Получено</span>
                        </span>
                      ) : !readyToClaim ? (
                        <span className="flex shrink-0 items-center gap-0.5 font-mono-num text-[11px] font-semibold text-cyan-300 tabular-nums">
                          <ResourceIcon type="crystals" size={12} />+{def.crystalReward}
                        </span>
                      ) : null}
                    </div>

                    <p className="mt-0.5 text-[11px] leading-relaxed text-slate-400">
                      {def.description}
                    </p>

                    <div className="mt-2 flex items-center gap-2.5">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800/90">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${Math.round(ratio * 100)}%`,
                            backgroundColor: completed ? def.accentColor : '#38BDF8',
                          }}
                        />
                      </div>
                      <span
                        className={`font-mono-num text-[11px] font-semibold ${
                          completed ? 'text-slate-100' : 'text-slate-400'
                        }`}
                      >
                        {current}/{def.target}
                      </span>
                    </div>

                    {readyToClaim && (
                      <button
                        type="button"
                        onClick={() => onClaimQuest(def.id)}
                        className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg bg-amber-400 py-2 text-xs font-semibold text-slate-950 transition-transform active:scale-[0.98]"
                      >
                        <span>Забрать награду</span>
                        <span className="flex items-center gap-0.5 font-mono-num tabular-nums">
                          <ResourceIcon type="crystals" size={12} className="text-slate-950" />+{def.crystalReward}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}

          {/* Daily 3/3 Bonus Chest Card */}
          <div
            className={`rounded-xl border p-3.5 transition-colors ${
              summary.bonusReady
                ? 'border-amber-400/70 bg-gradient-to-r from-amber-500/15 via-yellow-500/10 to-amber-500/15'
                : dailyQuests.bonusClaimed
                  ? 'border-teal-500/35 bg-teal-950/20'
                  : 'border-slate-800/90 bg-slate-950/65'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Gift
                  className={`h-4 w-4 ${
                    summary.bonusReady
                      ? 'text-amber-300'
                      : dailyQuests.bonusClaimed
                        ? 'text-teal-300'
                        : 'text-slate-400'
                  }`}
                />
                <div>
                  <div className="text-xs font-semibold text-slate-100">
                    Бонус за все 3 задачи
                  </div>
                  <div className="font-mono-num text-[11px] text-slate-400">
                    Выполнено {summary.completedCount}/3
                  </div>
                </div>
              </div>

              {dailyQuests.bonusClaimed ? (
                <span className="flex items-center gap-1 text-[11px] font-semibold text-teal-300">
                  <Check className="h-3.5 w-3.5" />
                  <span>Получено</span>
                </span>
              ) : (
                <span className="flex flex-wrap items-center justify-end gap-1.5 font-mono-num text-[11px] font-bold tabular-nums">
                  <span className="inline-flex items-center gap-0.5 text-cyan-300">
                    <ResourceIcon type="crystals" size={12} />+{DAILY_ALL_CLEAR_BONUS}
                  </span>
                  <span className="inline-flex items-center gap-0.5 text-amber-300">
                    <ResourceIcon type="alloy" size={12} />+150
                  </span>
                  <span className="inline-flex items-center gap-0.5 text-sky-300">
                    <ResourceIcon type="diamonds" size={12} />+{DAILY_ALL_CLEAR_DIAMONDS}
                  </span>
                </span>
              )}
            </div>

            <div className="mt-2.5 grid grid-cols-3 gap-1.5">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className={`h-1.5 rounded-full transition-colors ${
                    idx < summary.completedCount ? 'bg-amber-400' : 'bg-slate-800'
                  }`}
                />
              ))}
            </div>

            {summary.bonusReady && (
              <button
                type="button"
                onClick={onClaimBonus}
                className="mt-3 flex min-h-[44px] w-full flex-wrap items-center justify-center gap-1.5 rounded-lg bg-amber-400 px-3 py-2 text-xs font-semibold text-slate-950 transition-transform active:scale-[0.98]"
              >
                <span>Забрать сундук</span>
                <span className="inline-flex items-center gap-1 font-mono-num font-bold tabular-nums">
                  <ResourceIcon type="crystals" size={12} />+{DAILY_ALL_CLEAR_BONUS}
                  <ResourceIcon type="alloy" size={12} />+150
                  <ResourceIcon type="diamonds" size={12} />+{DAILY_ALL_CLEAR_DIAMONDS}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
