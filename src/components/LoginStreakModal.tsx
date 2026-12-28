import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Flame,
  Gift,
  X,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { pluralize } from '../utils/pluralize';
import { ResourceIcon, StreakIcon } from './ResourceIcon';
import {
  LOGIN_STREAK_MILESTONES,
  LoginStreakDailyGift,
  formatCountdownHMS,
  formatDailyGiftSummary,
  formatDaysRussian,
  getDailyLoginGiftCycle,
  getLoginStreakStatus,
  getMsUntilNextLocalDay,
} from '../config/loginStreak';
import { PlayerProgress } from '../types/game';
import { HorizontalScrollStrip } from './HorizontalScrollStrip';

interface LoginStreakModalProps {
  progress: PlayerProgress;
  onClaimDailyGift: () => LoginStreakDailyGift | null;
  onClaimMilestone: (milestoneDays: number) => number;
  onClose: () => void;
}

const renderGiftRewards = (gift: LoginStreakDailyGift, compact: boolean) => {
  const rows: Array<{
    key: string;
    icon: React.ReactNode;
    amount: string;
    label: string;
    colorClass: string;
  }> = [];

  if (gift.alloy) {
    rows.push({
      key: 'alloy',
      icon: <ResourceIcon type="alloy" size={14} />,
      amount: `+${gift.alloy.toLocaleString('ru-RU')}`,
      label: 'Сплав',
      colorClass: 'text-amber-200',
    });
  }
  if (gift.plasma) {
    rows.push({
      key: 'plasma',
      icon: <ResourceIcon type="plasma" size={14} />,
      amount: `+${gift.plasma.toLocaleString('ru-RU')}`,
      label: 'Плазма',
      colorClass: 'text-purple-200',
    });
  }
  if (gift.crystals) {
    rows.push({
      key: 'crystals',
      icon: <ResourceIcon type="crystals" size={14} />,
      amount: `+${gift.crystals.toLocaleString('ru-RU')}`,
      label: 'Кристаллы',
      colorClass: 'text-cyan-200',
    });
  }
  if (gift.nanites) {
    rows.push({
      key: 'nanites',
      icon: <ResourceIcon type="nanites" size={14} />,
      amount: `+${gift.nanites.toLocaleString('ru-RU')}`,
      label: 'Наниты',
      colorClass: 'text-emerald-200',
    });
  }
  if (gift.techData) {
    rows.push({
      key: 'techData',
      icon: <ResourceIcon type="techData" size={14} />,
      amount: `+${gift.techData.toLocaleString('ru-RU')}`,
      label: 'Техноданные',
      colorClass: 'text-violet-200',
    });
  }
  if (gift.swarmCores) {
    rows.push({
      key: 'swarmCores',
      icon: <ResourceIcon type="swarmCores" size={14} />,
      amount: `+${gift.swarmCores}`,
      label: 'Ядра Роя',
      colorClass: 'text-rose-200',
    });
  }

  if (!compact) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        {rows.map((r) => (
          <div key={r.key} className="flex items-center gap-1.5">
            {r.icon}
            <span className={`font-mono-num text-xs font-bold tabular-nums ${r.colorClass}`}>
              {r.amount}
            </span>
            <span className="text-[11px] text-slate-300">{r.label}</span>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="mt-1.5 flex flex-col items-center gap-1">
      {rows.map((r) => (
        <div key={r.key} className="flex items-center justify-center gap-1 leading-tight">
          {r.icon}
          <span className={`font-mono-num text-[11px] font-bold tabular-nums ${r.colorClass}`}>
            {r.amount}
          </span>
        </div>
      ))}
      <span className="max-w-full whitespace-normal break-words text-center text-[11px] leading-tight text-slate-400">
        {rows.length === 1 ? rows[0].label : rows.map((r) => r.label).join(' · ')}
      </span>
    </div>
  );
};

export const LoginStreakModal: React.FC<LoginStreakModalProps> = ({
  progress,
  onClaimDailyGift,
  onClaimMilestone,
  onClose,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [claimBanner, setClaimBanner] = useState<string | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const nowDate = useMemo(() => new Date(nowMs), [nowMs]);
  const status = useMemo(
    () => getLoginStreakStatus(progress.loginStreak, nowDate),
    [progress.loginStreak, nowDate]
  );
  const giftCycle = useMemo(() => getDailyLoginGiftCycle(progress), [progress]);
  const countdownText = formatCountdownHMS(getMsUntilNextLocalDay(nowDate));

  const claimedMilestonesSet = useMemo(
    () => new Set(progress.loginStreak?.claimedMilestones || []),
    [progress.loginStreak]
  );

  const handleClaimDaily = () => {
    const gift = onClaimDailyGift();
    if (!gift) return;
    soundEngine.rewardClaim();
    setClaimBanner(`Подарок дня получен: ${formatDailyGiftSummary(gift)}`);
  };

  const handleClaimMilestoneClick = (days: number) => {
    const gained = onClaimMilestone(days);
    if (gained <= 0) return;
    soundEngine.rewardClaim();
    setClaimBanner(
      `Юбилейная награда за ${days} дн.: +${gained} ${pluralize(gained, ['Алмаз', 'Алмаза', 'Алмазов'])}!`
    );
  };

  const firstReadyMilestone = status.readyMilestones[0] || null;
  const activeDayNumber = status.activeCycleDayIndex + 1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Серия входов"
    >
      <div className="flex max-h-[90dvh] w-full max-w-[396px] flex-col overflow-hidden rounded-2xl border border-amber-400/35 bg-gradient-to-b from-[#0E172A] via-[#0B1222] to-[#080D18] shadow-[0_0_48px_rgba(245,158,11,0.16)]">
        {/* ==================== HEADER ==================== */}
        <div className="shrink-0 border-b border-slate-800/90 bg-[#0D1628]/95 px-4 py-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/15 text-amber-300">
                  <StreakIcon size={18} />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-sm font-bold leading-snug text-slate-50">
                    {status.effectiveDisplayStreak > 0 ? (
                      <>
                        {status.effectiveDisplayStreak}{' '}
                        {formatDaysRussian(status.effectiveDisplayStreak)} подряд
                      </>
                    ) : (
                      'Серия входов'
                    )}
                  </h2>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-400">
                    <span className="font-mono-num tabular-nums text-slate-300">
                      Рекорд: {status.maxStreak} дн.
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 font-mono-num tabular-nums text-cyan-300">
                      <Clock className="h-3 w-3 shrink-0" />
                      До обновления: {countdownText}
                    </span>
                  </div>
                </div>
              </div>

              {status.streakBroken && (
                <p className="mt-2 text-[11px] leading-snug text-amber-300/90">
                  Предыдущая серия прервалась после пропуска дня — заберите подарок, чтобы начать с 1-го дня.
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                soundEngine.uiClick();
                onClose();
              }}
              aria-label="Закрыть окно серии входов"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-800 bg-slate-900/90 text-slate-300 transition-colors hover:border-slate-700 hover:text-white active:scale-95"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* ==================== SCROLLABLE CONTENT ==================== */}
        <div className="custom-scroll flex-1 min-h-0 space-y-4 overflow-y-auto px-4 py-3.5">
          {claimBanner && (
            <div className="rounded-xl border border-emerald-400/45 bg-emerald-500/12 px-3 py-2 text-xs font-semibold text-emerald-200">
              {claimBanner}
            </div>
          )}

          {/* ---------- BLOCK 1: 7-DAY DAILY GIFTS ---------- */}
          <section aria-label="Ежедневные подарки">
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Gift className="h-4 w-4 text-amber-300" />
                <h3 className="font-display text-xs font-semibold text-slate-100">
                  Подарки за вход
                </h3>
              </div>
              <span className="font-mono-num text-[11px] tabular-nums text-slate-400">
                День {activeDayNumber} из 7
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {giftCycle.map((gift, idx) => {
                const isDay7 = gift.dayNumber === 7;
                const isCompletedInCycle = status.claimedToday
                  ? idx <= status.activeCycleDayIndex
                  : idx < status.activeCycleDayIndex;
                const isTodayReady = !status.claimedToday && idx === status.activeCycleDayIndex;

                return (
                  <div
                    key={gift.dayNumber}
                    className={`relative rounded-xl border p-2 transition-colors ${
                      isDay7 ? 'col-span-3 px-3 py-2.5' : 'text-center'
                    } ${
                      isTodayReady
                        ? isDay7
                          ? 'border-amber-300 bg-gradient-to-r from-amber-500/20 via-yellow-500/12 to-amber-500/20 shadow-[0_0_18px_rgba(251,191,36,0.22)]'
                          : 'border-amber-300 bg-amber-500/15 shadow-[0_0_14px_rgba(251,191,36,0.18)]'
                        : isCompletedInCycle
                          ? 'border-emerald-500/40 bg-emerald-950/25'
                          : isDay7
                            ? 'border-amber-500/35 bg-gradient-to-r from-slate-900/95 via-amber-950/25 to-slate-900/95'
                            : 'border-slate-800/90 bg-slate-900/75'
                    }`}
                  >
                    {isDay7 ? (
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className={`font-display text-[11px] font-bold ${
                                isTodayReady
                                  ? 'text-amber-200'
                                  : isCompletedInCycle
                                    ? 'text-emerald-300'
                                    : 'text-amber-300'
                              }`}
                            >
                              День 7 · Финал цикла
                            </span>
                            {isCompletedInCycle && (
                              <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-emerald-300">
                                <Check className="h-3 w-3" />
                                Забрано
                              </span>
                            )}
                            {isTodayReady && (
                              <span className="text-[11px] font-bold text-amber-200">
                                · Сегодня
                              </span>
                            )}
                          </div>
                          <div className="mt-1.5">{renderGiftRewards(gift, false)}</div>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center justify-between text-[11px]">
                          <span
                            className={`font-mono-num font-semibold ${
                              isTodayReady
                                ? 'text-amber-200'
                                : isCompletedInCycle
                                  ? 'text-emerald-300'
                                  : 'text-slate-400'
                            }`}
                          >
                            День {gift.dayNumber}
                          </span>
                          {isCompletedInCycle ? (
                            <Check className="h-3.5 w-3.5 text-emerald-400" />
                          ) : isTodayReady ? (
                            <span className="text-[11px] font-bold text-amber-300">Сегодня</span>
                          ) : null}
                        </div>
                        {renderGiftRewards(gift, true)}
                      </>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-2.5">
              {!status.claimedToday ? (
                <button
                  type="button"
                  onClick={handleClaimDaily}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 px-4 py-2.5 text-xs font-bold text-slate-950 shadow-[0_0_20px_rgba(251,191,36,0.3)] transition-transform hover:brightness-105 active:scale-[0.98]"
                >
                  <Gift className="h-4 w-4 shrink-0" />
                  <span>Забрать подарок дня</span>
                </button>
              ) : (
                <div className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-950/30 px-3 py-2 text-xs font-semibold text-emerald-200">
                  <Check className="h-4 w-4 shrink-0 text-emerald-400" />
                  <span>Подарок дня получен</span>
                  <span aria-hidden="true" className="text-emerald-500/60">
                    ·
                  </span>
                  <span className="font-mono-num text-[11px] tabular-nums text-slate-300">
                    {countdownText}
                  </span>
                </div>
              )}
            </div>
          </section>

          {/* ---------- BLOCK 2: DIAMOND MILESTONES ---------- */}
          <section
            aria-label="Вехи серии (Алмазы)"
            className="border-t border-slate-800/85 pt-3.5"
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="font-display inline-flex items-center gap-1 text-xs font-semibold text-slate-100">
                <span>Вехи серии</span>
                <ResourceIcon type="diamonds" size={12} />
              </h3>
              <span className="text-right text-[11px] text-sky-300">
                {firstReadyMilestone ? (
                  <strong className="inline-flex items-center gap-0.5 font-semibold text-amber-300 tabular-nums">
                    <span>Доступно +{firstReadyMilestone.diamonds}</span>
                    <ResourceIcon type="diamonds" size={11} />
                    <span>!</span>
                  </strong>
                ) : status.nextMilestone ? (
                  <span className="inline-flex items-center gap-0.5 tabular-nums">
                    <span>До +{status.nextMilestone.diamonds}</span>
                    <ResourceIcon type="diamonds" size={11} />
                    <span>осталось</span>
                    <strong className="font-mono-num">
                      {status.daysUntilNextMilestone} дн.
                    </strong>
                  </span>
                ) : (
                  'Все вехи получены'
                )}
              </span>
            </div>

            {/* Progress bar to nearest unclaimed milestone */}
            {status.nextMilestone && (
              <div className="mb-2.5">
                <div className="mb-1 flex items-center justify-between text-[11px] text-slate-400">
                  <span>Ближайшая цель: {status.nextMilestone.days} дн.</span>
                  <span className="font-mono-num tabular-nums text-slate-200">
                    {status.effectiveDisplayStreak} / {status.nextMilestone.days} дн.
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-900">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-sky-400 via-cyan-300 to-amber-300 transition-all duration-300"
                    style={{
                      width: `${Math.max(
                        status.effectiveDisplayStreak > 0 ? 4 : 0,
                        Math.round(status.nextMilestoneProgressRatio * 100)
                      )}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {/* Bright claim CTA when a diamond milestone is ready */}
            {firstReadyMilestone && (
              <button
                type="button"
                onClick={() => handleClaimMilestoneClick(firstReadyMilestone.days)}
                className="mb-2.5 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-400 via-cyan-300 to-violet-400 px-4 py-2.5 text-xs font-bold text-slate-950 shadow-[0_0_22px_rgba(56,189,248,0.35)] transition-transform hover:brightness-105 active:scale-[0.98]"
              >
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <span>Забрать +{firstReadyMilestone.diamonds}</span>
                  <ResourceIcon type="diamonds" size={13} />
                  <span>
                    ({firstReadyMilestone.days}{' '}
                    {formatDaysRussian(firstReadyMilestone.days)} серии)
                  </span>
                </span>
              </button>
            )}

            {/* Horizontal scrollable strip of all 9 milestones */}
            <HorizontalScrollStrip className="flex items-stretch gap-2 pb-1">
              {LOGIN_STREAK_MILESTONES.map((m) => {
                const isClaimed = claimedMilestonesSet.has(m.days);
                const isReady =
                  !isClaimed &&
                  Math.max(status.effectiveDisplayStreak, status.maxStreak) >= m.days;
                const remainingDays = Math.max(0, m.days - status.effectiveDisplayStreak);

                if (isReady) {
                  return (
                    <button
                      key={m.days}
                      type="button"
                      onClick={() => handleClaimMilestoneClick(m.days)}
                      className="flex w-[90px] shrink-0 flex-col items-center justify-between rounded-xl border border-sky-300 bg-gradient-to-b from-sky-500/25 to-violet-500/20 px-2 py-2 text-center shadow-[0_0_16px_rgba(56,189,248,0.28)] transition-transform active:scale-95"
                    >
                      <span className="font-mono-num text-[11px] font-bold text-sky-200">
                        {m.days} дн.
                      </span>
                      <span className="my-1 inline-flex items-center gap-1 font-mono-num text-sm font-bold tabular-nums text-white">
                        <ResourceIcon type="diamonds" size={13} />+{m.diamonds}
                      </span>
                      <span className="text-[11px] font-bold text-amber-300">Забрать</span>
                    </button>
                  );
                }

                return (
                  <div
                    key={m.days}
                    className={`flex w-[90px] shrink-0 flex-col items-center justify-between rounded-xl border px-2 py-2 text-center ${
                      isClaimed
                        ? 'border-emerald-500/40 bg-emerald-950/25'
                        : 'border-slate-800/90 bg-slate-900/75'
                    }`}
                  >
                    <span
                      className={`font-mono-num text-[11px] font-semibold ${
                        isClaimed ? 'text-emerald-300' : 'text-slate-400'
                      }`}
                    >
                      {m.days} дн.
                    </span>
                    <span
                      className={`my-1 inline-flex items-center gap-1 font-mono-num text-sm font-bold tabular-nums ${
                        isClaimed ? 'text-emerald-200' : 'text-sky-200'
                      }`}
                    >
                      <ResourceIcon type="diamonds" size={13} />+{m.diamonds}
                    </span>
                    {isClaimed ? (
                      <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-emerald-300">
                        <Check className="h-3 w-3" />
                        Получено
                      </span>
                    ) : (
                      <span className="font-mono-num text-[11px] tabular-nums text-slate-400">
                        Ещё {remainingDays} дн.
                      </span>
                    )}
                  </div>
                );
              })}
            </HorizontalScrollStrip>

            <p className="mt-2 text-[11px] leading-snug text-slate-500">
              Юбилейные награды Алмазами за вехи серии выдаются один раз на аккаунт.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
};
