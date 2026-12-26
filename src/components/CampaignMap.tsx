import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Clock,
  Crosshair,
  Crown,
  Flame,
  HeartPulse,
  Lock,
  Shield,
  Skull,
  Sparkles,
  Star,
  Zap,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { ResourceIcon } from './ResourceIcon';
import {
  computeDailyRiftRewards,
  getDailyRiftForDate,
  getLocalDateKey,
  getTimeUntilMidnightLabel,
  resolveDailyRiftStreakStatus,
} from '../config/dailyRift';
import { getWeaponForMission, MISSIONS, SECTORS } from '../data/campaign';
import { getBossDiamondKey, getBossDiamondReward } from '../data/diamondContent';
import {
  CAMPAIGN_ACTS,
  CampaignActId,
  getActForSector,
  getActProgressStats,
  getBossNumberInAct,
  getRomanLevelInAct,
  isActFinaleMission,
  isActUnlocked,
} from '../data/campaignActs';
import { computePlayerCombatProfile } from '../utils/dailyRiftScaling';
import { MissionConfig, PlayerProgress, SectorId } from '../types/game';

interface CampaignMapProps {
  progress: PlayerProgress;
  focusMissionId: string | null;
  savedScrollTop: number | null;
  onSaveScrollTop: (scrollTop: number) => void;
  onSelectMission: (mission: MissionConfig) => void;
  onOpenDailyRift?: () => void;
  adminUnlockAll?: boolean;
  forceShowDailyRift?: boolean;
  storyOnboardingActive?: boolean;
  cascadeRevealAct?: CampaignActId | null;
  onConsumeCascadeReveal?: () => void;
}

export const CampaignMap: React.FC<CampaignMapProps> = ({
  progress,
  focusMissionId,
  savedScrollTop,
  onSaveScrollTop,
  onSelectMission,
  onOpenDailyRift,
  adminUnlockAll = false,
  forceShowDailyRift = false,
  storyOnboardingActive = false,
  cascadeRevealAct = null,
  onConsumeCascadeReveal,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const missionRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const sectorRefs = useRef<Record<number, HTMLElement | null>>({});
  const [riftClockTick, setRiftClockTick] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setRiftClockTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const riftNow = new Date(riftClockTick);
  const riftDateKey = getLocalDateKey(riftNow);
  const riftCountdown = getTimeUntilMidnightLabel(riftNow);
  const dailyRiftSelection = getDailyRiftForDate(riftDateKey);
  const dailyRiftStreak = resolveDailyRiftStreakStatus(progress.dailyRift, riftDateKey);
  const dailyRiftProfile = computePlayerCombatProfile(progress);
  const dailyRiftRewards = computeDailyRiftRewards(
    dailyRiftProfile.actIndex,
    dailyRiftSelection.difficultyTier,
    dailyRiftStreak.streakOnWinToday
  );

  const totalStars = Object.values(progress.missionStars).reduce((acc, s) => acc + s, 0);
  const maxStars = MISSIONS.length * 3;
  const resolvedFocusId =
    focusMissionId ?? MISSIONS[progress.unlockedMissionIndex]?.id ?? MISSIONS[0].id;
  const resolvedFocusSector =
    MISSIONS.find((m) => m.id === resolvedFocusId)?.sectorId ?? 1;

  const [actTab, setActTab] = useState<CampaignActId>(() => getActForSector(resolvedFocusSector).id);
  const [activeCascadeAct, setActiveCascadeAct] = useState<CampaignActId | null>(null);
  const [cascadeRevealedCount, setCascadeRevealedCount] = useState<number>(10);
  const [cascadeCurrentSectorLevels, setCascadeCurrentSectorLevels] = useState<number>(4);
  const [shakeTick, setShakeTick] = useState<number>(0);
  const [flashTick, setFlashTick] = useState<number>(0);

  useEffect(() => {
    if (!focusMissionId || activeCascadeAct !== null) return;
    const targetSector = MISSIONS.find((m) => m.id === focusMissionId)?.sectorId;
    if (!targetSector) return;
    setActTab(getActForSector(targetSector).id);
  }, [focusMissionId, activeCascadeAct]);

  // Cinematic Sector-by-Sector Focus Camera:
  // Smoothly glides to each sector, dissolves dark fog, then reveals levels 1 -> 2 -> 3 -> BOSS one by one right in front of the player!
  useEffect(() => {
    if (!cascadeRevealAct) return;
    setActTab(cascadeRevealAct);
    setActiveCascadeAct(cascadeRevealAct);
    const startCount = cascadeRevealAct === 1 ? 1 : 0;
    setCascadeRevealedCount(startCount);
    setCascadeCurrentSectorLevels(4);
    setShakeTick((n) => n + 1);
    setFlashTick((n) => n + 1);
    soundEngine.actUnlockRumble();

    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }

    let cancelled = false;
    let rafId = 0;
    const timers: number[] = [];

    const easeInOutCubic = (t: number) =>
      t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

    const smoothScrollTo = (targetY: number, durationMs: number) => {
      const container = scrollContainerRef.current;
      if (!container) return;
      if (rafId) window.cancelAnimationFrame(rafId);
      const startY = container.scrollTop;
      const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);
      const clampedTarget = Math.max(0, Math.min(maxScroll, targetY));
      const t0 = performance.now();
      const step = (now: number) => {
        if (cancelled) return;
        const p = Math.min(1, (now - t0) / Math.max(1, durationMs));
        container.scrollTop = startY + (clampedTarget - startY) * easeInOutCubic(p);
        if (p < 1) {
          rafId = window.requestAnimationFrame(step);
        }
      };
      rafId = window.requestAnimationFrame(step);
    };

    const getSectorScrollTop = (sectorId: number): number => {
      const container = scrollContainerRef.current;
      const el = sectorRefs.current[sectorId];
      if (!container || !el) return 0;
      const cRect = container.getBoundingClientRect();
      const eRect = el.getBoundingClientRect();
      // Center the emerging sector nicely in the viewport
      const topInScroll = eRect.top - cRect.top + container.scrollTop;
      return Math.max(0, topInScroll - Math.max(24, (container.clientHeight - el.offsetHeight) * 0.35));
    };

    const actStartSector = (cascadeRevealAct - 1) * 10 + 1;
    const totalToReveal = 10 - startCount;
    const perSectorMs = 1520; // 450ms camera glide + 1070ms fog dissolve & 4-level step-by-step pop-in
    const introMs = 650;

    for (let stepIdx = 0; stepIdx < totalToReveal; stepIdx++) {
      const sectorIndexInAct = startCount + stepIdx; // 0..9
      const sectorId = actStartSector + sectorIndexInAct;
      const baseTime = introMs + stepIdx * perSectorMs;

      // 1. Glide camera smoothly to this sector
      timers.push(
        window.setTimeout(() => {
          if (cancelled) return;
          smoothScrollTo(getSectorScrollTop(sectorId), 480);
        }, baseTime)
      );

      // 2. Once sector is centered: dissolve dark fog & show sector frame (0 levels yet!)
      timers.push(
        window.setTimeout(() => {
          if (cancelled) return;
          setCascadeRevealedCount(sectorIndexInAct + 1);
          setCascadeCurrentSectorLevels(0);
          soundEngine.actSectorBlast(stepIdx);
        }, baseTime + 320)
      );

      // 3. Pop in levels 1 -> 2 -> 3 -> BOSS one by one while camera holds steady on the sector
      [1, 2, 3, 4].forEach((lvCount, lvIdx) => {
        timers.push(
          window.setTimeout(() => {
            if (cancelled) return;
            setCascadeCurrentSectorLevels(lvCount);
          }, baseTime + 560 + lvIdx * 210)
        );
      });
    }

    // Finale chord & smooth glide back to the first newly unlocked sector
    const finaleTime = introMs + totalToReveal * perSectorMs + 420;
    timers.push(
      window.setTimeout(() => {
        if (cancelled) return;
        soundEngine.actUnlockFinale();
        setFlashTick((n) => n + 1);
        const firstNewSectorId = cascadeRevealAct === 1 ? 2 : actStartSector;
        smoothScrollTo(getSectorScrollTop(firstNewSectorId), 1150);
      }, finaleTime)
    );

    timers.push(
      window.setTimeout(() => {
        if (cancelled) return;
        setActiveCascadeAct(null);
        setCascadeRevealedCount(10);
        setCascadeCurrentSectorLevels(4);
        onConsumeCascadeReveal?.();
      }, finaleTime + 1300)
    );

    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      for (const id of timers) window.clearTimeout(id);
    };
  }, [cascadeRevealAct, onConsumeCascadeReveal]);

  const visibleActs = adminUnlockAll
    ? CAMPAIGN_ACTS
    : CAMPAIGN_ACTS.filter(
        (a) =>
          isActUnlocked(a.id, progress) ||
          a.id === activeCascadeAct ||
          a.id === cascadeRevealAct
      );

  useEffect(() => {
    if (!visibleActs.some((a) => a.id === actTab)) {
      setActTab(visibleActs[visibleActs.length - 1]?.id ?? 1);
    }
  }, [visibleActs, actTab]);

  const activeAct = visibleActs.find((a) => a.id === actTab) || visibleActs[0] || CAMPAIGN_ACTS[0];
  const activeActUnlocked = adminUnlockAll || isActUnlocked(activeAct.id, progress);
  const activeActStats = getActProgressStats(activeAct, MISSIONS, progress);
  const actCompletionPct =
    activeActStats.totalMissions > 0
      ? Math.round((activeActStats.clearedMissions / activeActStats.totalMissions) * 100)
      : 0;

  const isFirstBossDefeated = adminUnlockAll || progress.clearedSectors.includes(1);
  const rawActSectors = SECTORS.filter(
    (s) => s.id >= activeAct.sectorStart && s.id <= activeAct.sectorEnd
  );
  const visibleSectors =
    activeCascadeAct === activeAct.id
      ? rawActSectors
      : !isFirstBossDefeated && activeAct.id === 1
        ? rawActSectors.filter((s) => s.id === 1)
        : rawActSectors;

  useLayoutEffect(() => {
    if (activeCascadeAct !== null) return;
    const container = scrollContainerRef.current;
    if (!container) return;

    if (savedScrollTop !== null) {
      container.scrollTop = savedScrollTop;
      return;
    }

    const targetEl = missionRefs.current[resolvedFocusId];
    if (!targetEl) {
      container.scrollTop = 0;
      return;
    }

    const containerRect = container.getBoundingClientRect();
    const targetRect = targetEl.getBoundingClientRect();
    const offsetTop = targetRect.top - containerRect.top + container.scrollTop;
    const centeredTop = Math.max(
      0,
      offsetTop - container.clientHeight / 2 + targetEl.offsetHeight / 2
    );
    container.scrollTop = centeredTop;
  }, [resolvedFocusId, savedScrollTop, actTab]);

  const jumpToSector = (sectorId: SectorId) => {
    const el = sectorRefs.current[sectorId];
    if (!el || !scrollContainerRef.current) return;
    soundEngine.uiClick();
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSelectAct = (nextAct: CampaignActId) => {
    if (actTab === nextAct) return;
    soundEngine.uiClick();
    setActTab(nextAct);
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  };

  return (
    <div
      ref={scrollContainerRef}
      onScroll={(e) => onSaveScrollTop(e.currentTarget.scrollTop)}
      className="relative flex-1 overflow-y-auto custom-scroll px-4 pb-6 pt-3"
    >
      {/* Full-viewport energetic flash burst & receding bottom dark mist during Act reveal */}
      {flashTick > 0 && activeCascadeAct !== null && (
        <div
          key={`flash_${flashTick}`}
          aria-hidden="true"
          className="act-flash-burst pointer-events-none fixed inset-0 z-50 bg-gradient-to-b from-teal-300/35 via-amber-300/15 to-transparent"
        />
      )}
      {activeCascadeAct !== null && (
        <div
          aria-hidden="true"
          className="pointer-events-none sticky bottom-0 left-0 right-0 z-30 -mb-32 h-32 bg-gradient-to-t from-[#04070F] via-[#060B17]/92 to-transparent backdrop-blur-[4px]"
        />
      )}

      <div className={shakeTick > 0 && activeCascadeAct !== null ? 'act-screen-shake' : ''}>
      {/* Compact campaign progress summary */}
      <div className="mb-3 flex items-baseline justify-between border-b border-slate-800/80 pb-3">
        <div>
          <h2 className="font-display text-sm font-semibold tracking-tight text-slate-100">
            Карта прорыва
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            {!isFirstBossDefeated
              ? 'Акт I · Сектор 1 · Прорыв периметра'
              : `${visibleActs.length} ${visibleActs.length === 1 ? 'акт' : visibleActs.length <= 4 ? 'акта' : 'актов'} · ${visibleActs.length * 10} боссов`}
          </p>
        </div>
        <div className="flex items-center gap-1.5 font-mono-num text-xs text-amber-300">
          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
          <span>
            {totalStars}/{maxStars}
          </span>
        </div>
      </div>

      {/* Daily Rift Featured Card («⚡ Разлом дня») — revealed after Sector 2 Boss (2-4); hidden during Act cascade reveal */}
      {onOpenDailyRift &&
        activeCascadeAct === null &&
        (adminUnlockAll || forceShowDailyRift || progress.clearedSectors.includes(2)) && (
        <button
          type="button"
          data-story-target="daily-rift-card"
          onClick={() => {
            soundEngine.uiClick();
            onOpenDailyRift();
          }}
          className="group mb-3 w-full rounded-xl border p-3 text-left transition-all hover:brightness-110 active:scale-[0.99]"
          style={{
            borderColor: dailyRiftStreak.completedToday
              ? 'rgba(52, 211, 153, 0.42)'
              : dailyRiftSelection.difficultyTier === 'extreme'
                ? 'rgba(244, 63, 94, 0.55)'
                : 'rgba(245, 158, 11, 0.5)',
            backgroundImage: dailyRiftStreak.completedToday
              ? 'linear-gradient(135deg, rgba(16,185,129,0.14) 0%, rgba(15,23,42,0.88) 70%)'
              : dailyRiftSelection.difficultyTier === 'extreme'
                ? 'linear-gradient(135deg, rgba(244,63,94,0.2) 0%, rgba(139,92,246,0.16) 50%, rgba(15,23,42,0.92) 100%)'
                : 'linear-gradient(135deg, rgba(245,158,11,0.18) 0%, rgba(56,189,248,0.12) 52%, rgba(15,23,42,0.92) 100%)',
          }}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-bold">
                <span className="inline-flex items-center gap-1 text-amber-300">
                  <Zap className="h-3.5 w-3.5 shrink-0" />
                  <span>Разлом дня</span>
                </span>
                <span
                  className={`rounded border px-1.5 py-px text-[9.5px] font-bold ${
                    dailyRiftSelection.difficultyTier === 'extreme'
                      ? 'border-rose-400/60 bg-rose-500/20 text-rose-200'
                      : 'border-amber-400/55 bg-amber-500/18 text-amber-200'
                  }`}
                >
                  {dailyRiftSelection.difficultyTier === 'extreme' ? 'Экстремальный' : 'Сложный'}
                </span>
                {dailyRiftStreak.currentDisplayStreak > 0 && (
                  <span className="inline-flex items-center gap-0.5 font-mono-num text-[10px] text-orange-300">
                    <Flame className="h-3 w-3" />
                    {dailyRiftStreak.currentDisplayStreak} дн.
                  </span>
                )}
              </div>
              <div className="font-display mt-1 text-sm font-bold leading-snug text-slate-50">
                {dailyRiftSelection.title}
              </div>
            </div>

            <div className="flex shrink-0 flex-col items-end gap-0.5">
              {dailyRiftStreak.completedToday ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Пройдено</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-amber-300">
                  <span>Доступно</span>
                  <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              )}
              <span className="inline-flex items-center gap-1 font-mono-num text-[10px] text-slate-400">
                <Clock className="h-2.5 w-2.5 text-cyan-300" />
                {riftCountdown}
              </span>
            </div>
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-2 font-mono-num font-semibold tabular-nums">
              <span className="inline-flex items-center gap-1 rounded border border-sky-400/35 bg-sky-500/12 px-1.5 py-0.5 text-[10.5px] text-sky-200">
                <ResourceIcon type="diamonds" size={11} />+{dailyRiftRewards.diamonds} Алм.
              </span>
              <span className="inline-flex items-center gap-1 text-[10.5px] text-cyan-300">
                <ResourceIcon type="crystals" size={11} />+{dailyRiftRewards.crystals} Кр.
              </span>
              <span className="inline-flex items-center gap-1 text-[10.5px] text-rose-300">
                <ResourceIcon type="swarmCores" size={11} />+{dailyRiftRewards.swarmCores}
              </span>
            </div>
            <span className="text-[10px] text-slate-400">
              {dailyRiftStreak.completedToday
                ? 'Завершено · Новое в 00:00'
                : 'Адаптивный баланс · Бесплатно'}
            </span>
          </div>
        </button>
      )}

      {/* Unified Sticky Act Unlock Banner — flush to top (-top-3 -mx-4) with opaque backdrop so scrolling content never peeks above */}
      {activeCascadeAct === activeAct.id && (
        <div className="sticky -top-3 z-40 -mx-4 -mt-3 mb-3 bg-[#0A101D] px-4 pb-2 pt-3 shadow-[0_10px_28px_rgba(2,6,23,0.95)]">
          <div className="story-unlock-materialize flex items-center justify-between gap-2 overflow-hidden rounded-xl border border-teal-400/80 bg-gradient-to-r from-[#071824] via-[#0B2436] to-[#081220] px-3 py-2">
            <div className="min-w-0">
              <div className="font-mono-num text-[9.5px] font-extrabold tracking-[0.16em] text-teal-300 uppercase">
                {activeCascadeAct === 1
                  ? `${activeAct.shortLabel} ОТКРЫТ · СЕКТОРЫ 2–10`
                  : `${activeAct.shortLabel} ОТКРЫТ · СЕКТОРЫ ${activeAct.sectorStart}–${activeAct.sectorEnd}`}
              </div>
              <div className="font-display mt-0.5 truncate text-xs font-bold text-white">
                {activeAct.title}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                soundEngine.uiClick();
                setActiveCascadeAct(null);
                setCascadeRevealedCount(10);
                onConsumeCascadeReveal?.();
                if (scrollContainerRef.current) {
                  scrollContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
                }
              }}
              className="shrink-0 rounded-lg border border-teal-400/55 bg-slate-950 px-2.5 py-1 font-mono-num text-[10px] font-bold text-teal-200 transition-colors hover:bg-teal-950/70 active:scale-95"
            >
              Пропустить ▸
            </button>
          </div>
        </div>
      )}

      {/* Dynamic Segmented Switcher for UNLOCKED Campaign Acts only (no spoilers for future acts!) */}
      {visibleActs.length > 1 && (
      <div
        className={`mb-3 grid gap-1 rounded-xl border border-slate-800 bg-slate-950/80 p-1 ${
          visibleActs.length === 2
            ? 'grid-cols-2'
            : visibleActs.length === 3
              ? 'grid-cols-3'
              : 'grid-cols-3 sm:grid-cols-5'
        }`}
      >
        {visibleActs.map((act) => {
          const unlocked = adminUnlockAll || isActUnlocked(act.id, progress);
          const isSelected = actTab === act.id;
          const actDone = progress.clearedSectors.includes(act.sectorEnd);
          const isJustUnlocked = activeCascadeAct === act.id;
          return (
            <button
              key={act.id}
              type="button"
              onClick={() => handleSelectAct(act.id)}
              className={`relative flex flex-col items-center justify-center rounded-lg px-1.5 py-1.5 transition-colors ${
                isJustUnlocked ? 'story-unlock-materialize ring-2 ring-teal-300' : ''
              } ${
                isSelected
                  ? 'bg-slate-800 shadow-inner'
                  : 'text-slate-400 hover:bg-slate-900/70 hover:text-slate-200'
              }`}
              style={
                isSelected
                  ? {
                      color: act.accentColor,
                      boxShadow: `inset 0 0 0 1px ${act.accentColor}44`,
                    }
                  : undefined
              }
            >
              <span className="flex items-center gap-1 text-[10.5px] font-bold whitespace-nowrap">
                {!unlocked ? (
                  <Lock className="h-2.5 w-2.5 shrink-0 text-slate-500" />
                ) : actDone ? (
                  <Crown className="h-2.5 w-2.5 shrink-0 text-amber-300" />
                ) : null}
                <span>{act.shortLabel}</span>
              </span>
              <span className="font-mono-num text-[9px] opacity-70">{act.romanRange}</span>
            </button>
          );
        })}
      </div>
      )}

      {/* Active Act Progress Header: Bosses X/10 & Levels Y/50 */}
      <div
        className="mb-3 rounded-xl border bg-slate-900/70 p-3"
        style={{
          borderColor: `${activeAct.accentColor}40`,
          backgroundImage: `linear-gradient(135deg, ${activeAct.accentColor}14 0%, rgba(15,23,42,0.75) 100%)`,
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold">
              <span style={{ color: activeAct.accentColor }}>{activeAct.shortLabel}</span>
              <span className="text-slate-500">·</span>
              <span className="text-slate-400">Секторы {activeAct.romanRange}</span>
            </div>
            <h3 className="font-display mt-0.5 truncate text-sm font-bold text-slate-50">
              {activeAct.title}
            </h3>
          </div>
          <div className="shrink-0 text-right font-mono-num text-[11px] text-amber-300">
            <span className="inline-flex items-center gap-1">
              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
              {activeActStats.earnedStars}/{activeActStats.maxStars}
            </span>
          </div>
        </div>

        {/* Dedicated Bosses X/10 and Levels Y/50 metrics */}
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <div className="flex items-center justify-between rounded-lg border border-slate-800/90 bg-slate-950/75 px-2.5 py-1.5">
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-300">
              <Skull className="h-3.5 w-3.5 shrink-0" style={{ color: activeAct.accentColor }} />
              <span>Боссы</span>
            </span>
            <span className="font-mono-num text-xs font-bold text-slate-100">
              {activeActStats.clearedBosses} / {activeActStats.totalBosses}
            </span>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-slate-800/90 bg-slate-950/75 px-2.5 py-1.5">
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-300">
              <Shield className="h-3.5 w-3.5 shrink-0 text-teal-300" />
              <span>Уровни</span>
            </span>
            <span className="font-mono-num text-xs font-bold text-slate-100">
              {activeActStats.clearedMissions} / {activeActStats.totalMissions}
            </span>
          </div>
        </div>

        {/* Act progress bar + tactical lane rule note */}
        <div className="mt-2.5">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-950/90">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${actCompletionPct}%`,
                backgroundColor: activeAct.accentColor,
              }}
            />
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-400">
            <span>
              {activeAct.id === 1
                ? '3 линии · Боссы №8–10 на 4 линиях'
                : activeAct.id <= 3
                  ? '3 линии · Все боссы на 4 линиях'
                  : 'Расширенное поле · Все уровни и боссы на 4 линиях'}
            </span>
            <span className="font-mono-num font-semibold" style={{ color: activeAct.accentColor }}>
              {actCompletionPct}%
            </span>
          </div>
        </div>
      </div>

      {/* Lock Banner when previewing a locked Act */}
      {!activeActUnlocked && (
        <div
          className="mb-3 flex items-start gap-2 rounded-xl border px-3 py-2 text-[11px] leading-snug text-slate-200"
          style={{
            borderColor: `${activeAct.accentColor}4D`,
            backgroundColor: `${activeAct.accentColor}16`,
          }}
        >
          <Lock
            className="mt-0.5 h-3.5 w-3.5 shrink-0"
            style={{ color: activeAct.accentColor }}
          />
          <span>
            {activeAct.shortLabel} «{activeAct.title}» заблокирован. {activeAct.unlockRequirementLabel}. Доступен обзор секторов {activeAct.romanRange}.
          </span>
        </div>
      )}

      {/* Quick Sector Jump Bar (hidden until Sector 1 Boss is defeated) */}
      {visibleSectors.length > 1 && (
      <div className="mb-4 grid grid-cols-5 sm:grid-cols-10 gap-1">
        {visibleSectors.map((s, sIdx) => {
          const firstMission = MISSIONS.find((m) => m.sectorId === s.id);
          const unlocked =
            adminUnlockAll ||
            Boolean(firstMission && firstMission.index <= progress.unlockedMissionIndex);
          const cleared = progress.clearedSectors.includes(s.id);
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => jumpToSector(s.id)}
              className={`rounded-md border px-1.5 py-1 font-mono-num text-[10px] font-bold transition-colors whitespace-nowrap text-center ${
                activeCascadeAct === activeAct.id ? 'story-node-reveal' : ''
              } ${
                cleared
                  ? 'border-teal-500/45 bg-teal-500/12 text-teal-200'
                  : unlocked
                    ? 'border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-500'
                    : 'border-slate-800/60 bg-slate-950/60 text-slate-500'
              }`}
              style={{
                ...(unlocked && !cleared
                  ? { borderColor: `${s.palette.accentHex}66`, color: s.palette.accentHex }
                  : {}),
                ...(activeCascadeAct === activeAct.id
                  ? { animationDelay: `${sIdx * 75}ms`, opacity: 0 }
                  : {}),
              }}
            >
              {s.id}
            </button>
          );
        })}
      </div>
      )}

      {/* Vertical campaign progression */}
      <div className="space-y-6">
        {visibleSectors.map((sector, sectorIdx) => {
          const sectorMissions = MISSIONS.filter((m) => m.sectorId === sector.id);
          const sectorUnlocked =
            adminUnlockAll ||
            (sectorMissions.length > 0 &&
              sectorMissions[0].index <= progress.unlockedMissionIndex);
          const bossInAct = getBossNumberInAct(sector.id);
          const sectorCleared = progress.clearedSectors.includes(sector.id);
          const isCascading =
            activeCascadeAct === activeAct.id && (activeCascadeAct > 1 || sector.id > 1);
          const isFogHidden = isCascading && sectorIdx >= cascadeRevealedCount;
          const isFogEmerging = isCascading && sectorIdx < cascadeRevealedCount;
          const isNewestBlasted =
            isFogEmerging && sectorIdx === cascadeRevealedCount - 1;

          return (
            <section
              key={sector.id}
              ref={(el) => {
                sectorRefs.current[sector.id] = el;
              }}
              className={`relative overflow-hidden rounded-xl border bg-slate-900/55 p-3.5 transition-colors duration-500 ${
                isFogHidden
                  ? 'act-sector-fog-hidden'
                  : isFogEmerging
                    ? 'act-sector-fog-emerge'
                    : ''
              } ${
                isNewestBlasted
                  ? 'border-teal-300/85 ring-1 ring-teal-300/60'
                  : 'border-slate-800/90'
              }`}
              style={{
                backgroundImage: `linear-gradient(180deg, ${sector.palette.surfaceTint} 0%, rgba(15,23,42,0.45) 100%)`,
              }}
            >
              {/* Dissolving dark blurred fog veil over each emerging sector */}
              {isFogEmerging && (
                <div
                  aria-hidden="true"
                  className="act-fog-veil-dissolve pointer-events-none absolute inset-0 z-20 rounded-xl bg-gradient-to-b from-[#060A14]/95 via-[#091224]/88 to-[#050811]/95 backdrop-blur-md"
                >
                  <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-teal-300/90 to-transparent" />
                </div>
              )}
              {/* Sector header */}
              <div className="mb-3 flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
                    <span style={{ color: sector.palette.accentHex }} className="font-semibold">
                      Сектор {sector.id}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Глава {bossInAct}/10</span>
                    <span aria-hidden="true">·</span>
                    <span>{sector.subtitle}</span>
                  </div>
                  <h3 className="font-display mt-0.5 text-sm font-semibold text-slate-100">
                    {sector.name}
                  </h3>
                </div>
                {sectorCleared ? (
                  <span className="shrink-0 rounded-md border border-teal-500/40 bg-teal-500/12 px-1.5 py-0.5 text-[10px] font-semibold text-teal-300">
                    Пройден
                  </span>
                ) : !sectorUnlocked ? (
                  <Lock className="mt-1 h-4 w-4 shrink-0 text-slate-500" />
                ) : null}
              </div>

              {/* Location debuff summary */}
              <div className="mb-3.5 border-y border-slate-800/80 py-2 text-xs leading-relaxed text-slate-300">
                {sector.modifierType !== 'none' && (
                  <span className="mr-1.5 inline-flex items-center rounded border border-rose-500/35 bg-rose-500/12 px-1 py-px text-[9.5px] font-bold uppercase tracking-wide text-rose-300">
                    Дебафф
                  </span>
                )}
                <span
                  className="font-semibold"
                  style={{
                    color: sector.modifierType === 'none' ? '#94A3B8' : '#FDA4AF',
                  }}
                >
                  {sector.modifierName}:{' '}
                </span>
                <span className="text-slate-400">{sector.modifierDescription}</span>
              </div>

              {/* Vertical connected mission nodes */}
              <div className="relative space-y-2.5">
                {/* Vertical connector line (hidden while sector is veiled in fog or its levels are still popping in) */}
                {!isFogHidden && !(isNewestBlasted && cascadeCurrentSectorLevels < 4) && (
                  <div
                    className="pointer-events-none absolute bottom-5 left-[19px] top-5 w-px transition-colors duration-500"
                    style={{
                      backgroundColor:
                        storyOnboardingActive && !adminUnlockAll && sector.id === 1
                          ? 'rgba(45, 212, 191, 0.55)'
                          : 'rgba(148, 163, 184, 0.22)',
                    }}
                  />
                )}

                {sectorMissions
                  .filter((mission) => {
                    if (activeCascadeAct !== null) return true;
                    if (!storyOnboardingActive || adminUnlockAll) return true;
                    if (sector.id !== 1) return false;
                    return mission.index <= progress.unlockedMissionIndex;
                  })
                  .map((mission, missionIdx) => {
                  const unlocked =
                    adminUnlockAll || mission.index <= progress.unlockedMissionIndex;
                  const stars = progress.missionStars[mission.id] || 0;
                  const isNewlyRevealed =
                    storyOnboardingActive &&
                    !adminUnlockAll &&
                    mission.index === progress.unlockedMissionIndex &&
                    stars === 0;
                  const isCurrent =
                    (mission.index === progress.unlockedMissionIndex && stars === 0) ||
                    mission.id === resolvedFocusId;
                  const isBoss = mission.objectiveType === 'defeat_boss';
                  const isBlitz =
                    !isBoss &&
                    (Boolean(mission.isBlitz) || mission.objectiveType === 'blitz_breakthrough');
                  const miniBoss = !isBoss ? mission.miniBoss : undefined;
                  const romanLevel = getRomanLevelInAct(mission);
                  const bossDiamondKey = isBoss ? getBossDiamondKey(mission.sectorId) : null;
                  const bossDiamondReward = isBoss ? getBossDiamondReward(mission.sectorId) : 0;
                  const bossDiamondClaimed = Boolean(
                    bossDiamondKey && (progress.claimedBossDiamondIds || []).includes(bossDiamondKey)
                  );
                  const finaleAct = isBoss ? isActFinaleMission(mission.id) : undefined;
                  const isCampaignFinale = mission.id === '60-5';
                  const trophyWeapon = isBoss ? getWeaponForMission(mission) : undefined;
                  const weaponUnlocked = Boolean(
                    trophyWeapon && progress.unlockedWeapons.includes(trophyWeapon.id)
                  );
                  const showTrophyBadge = Boolean(trophyWeapon);
                  const isFourLaneAct1Boss =
                    isBoss && mission.sectorId >= 8 && mission.sectorId <= 10;

                  const isActiveRevealingSector =
                    isFogEmerging && sectorIdx === cascadeRevealedCount - 1;
                  const isLevelHiddenByCascade =
                    isFogHidden ||
                    (isActiveRevealingSector && missionIdx >= cascadeCurrentSectorLevels);
                  const isLevelJustPopped =
                    isActiveRevealingSector && missionIdx < cascadeCurrentSectorLevels;
                  const isCascadingLevel = isFogEmerging;

                  return (
                    <button
                      key={mission.id}
                      data-story-target={`mission-${mission.id}`}
                      ref={(el) => {
                        missionRefs.current[mission.id] = el;
                      }}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => onSelectMission(mission)}
                      className={`group relative flex w-full items-center gap-3 rounded-lg border text-left transition-all duration-150 ${
                        isLevelHiddenByCascade
                          ? 'opacity-0 invisible pointer-events-none'
                          : isLevelJustPopped
                            ? 'act-level-pop-in'
                            : isNewlyRevealed
                              ? 'story-node-reveal'
                              : ''
                      } ${
                        isBoss ? 'p-3' : 'p-2.5'
                      } ${
                        unlocked || isCascadingLevel
                          ? isBoss
                            ? isCurrent || isCascadingLevel
                              ? 'border-amber-400/80 bg-gradient-to-r from-amber-950/50 via-slate-900/95 to-slate-900/95 shadow-[0_0_20px_rgba(251,191,36,0.2)] hover:border-amber-300 active:scale-[0.99]'
                              : 'border-amber-500/40 bg-gradient-to-r from-amber-950/25 via-slate-950/80 to-slate-950/75 hover:border-amber-400/70 active:scale-[0.99]'
                            : miniBoss
                              ? isCurrent || isCascadingLevel
                                ? 'border-purple-400/70 bg-gradient-to-r from-purple-950/40 via-slate-900/95 to-amber-950/20 shadow-[0_0_16px_rgba(168,85,247,0.16)] hover:border-purple-300/80 active:scale-[0.99]'
                                : 'border-purple-500/35 bg-gradient-to-r from-purple-950/20 via-slate-950/75 to-amber-950/15 hover:border-purple-400/60 active:scale-[0.99]'
                              : isBlitz
                                ? isCurrent || isCascadingLevel
                                  ? 'border-amber-400/70 bg-gradient-to-r from-amber-950/35 via-slate-900/95 to-cyan-950/25 shadow-[0_0_16px_rgba(251,191,36,0.16)] hover:border-amber-300/80 active:scale-[0.99]'
                                  : 'border-amber-500/30 bg-gradient-to-r from-amber-950/15 via-slate-950/75 to-cyan-950/15 hover:border-amber-400/55 active:scale-[0.99]'
                                : isCurrent || isCascadingLevel
                                  ? 'border-teal-400/60 bg-slate-900/95 shadow-[0_0_16px_rgba(45,212,191,0.12)] hover:border-teal-300/80 active:scale-[0.99]'
                                  : 'border-slate-800/90 bg-slate-950/65 hover:border-slate-600/80 active:scale-[0.99]'
                          : isBoss
                            ? 'cursor-not-allowed border-amber-500/20 bg-amber-950/10 opacity-65'
                            : 'cursor-not-allowed border-slate-800/40 bg-slate-950/35 opacity-55'
                      }`}
                    >
                      {/* Geometric mission node indicator (Bosses get larger crowned/skull emblem) */}
                      <div
                        className={`relative z-10 flex shrink-0 items-center justify-center rounded-lg border font-mono-num text-xs font-bold ${
                          isBoss ? 'h-10 w-10' : 'h-9 w-9'
                        }`}
                        style={{
                          borderColor: isBoss
                            ? unlocked
                              ? finaleAct || mission.bossIsOmega
                                ? '#FBBF24'
                                : sector.palette.accentHex
                              : 'rgba(245,158,11,0.38)'
                            : unlocked
                              ? sector.palette.accentHex
                              : 'rgba(71,85,105,0.5)',
                          backgroundColor: isBoss
                            ? unlocked
                              ? stars > 0
                                ? 'rgba(251, 191, 36, 0.22)'
                                : 'rgba(245, 158, 11, 0.14)'
                              : '#140F0A'
                            : unlocked
                              ? stars > 0
                                ? `${sector.palette.accentHex}22`
                                : '#0B1220'
                              : '#090D16',
                          color: isBoss
                            ? unlocked
                              ? finaleAct || mission.bossIsOmega
                                ? '#FDE047'
                                : '#FBBF24'
                              : '#B45309'
                            : unlocked
                              ? sector.palette.accentHex
                              : '#64748B',
                        }}
                      >
                        {!unlocked ? (
                          isBoss ? (
                            <Skull className="h-4 w-4 opacity-70" />
                          ) : (
                            <Lock className="h-3.5 w-3.5" />
                          )
                        ) : isBoss && (finaleAct || mission.bossIsOmega) ? (
                          <Crown className="h-5 w-5 text-amber-300" />
                        ) : isBoss ? (
                          <Skull className="h-5 w-5" />
                        ) : mission.objectiveType === 'defeat_miniboss' || Boolean(miniBoss) ? (
                          <Crosshair className="h-4 w-4 text-purple-300" />
                        ) : isBlitz ? (
                          <Zap className="h-4 w-4 text-amber-300" />
                        ) : mission.objectiveType === 'collect_crystals' ? (
                          <Sparkles className="h-4 w-4" />
                        ) : mission.objectiveType === 'destroy_shieldbearers' ? (
                          <Shield className="h-4 w-4" />
                        ) : mission.objectiveType === 'destroy_medics' ? (
                          <HeartPulse className="h-4 w-4" />
                        ) : (
                          <span className="text-[11px] tracking-tight">{romanLevel}</span>
                        )}
                      </div>

                      {/* Mission title & objective */}
                      <div className="min-w-0 flex-1">
                        {isBoss ? (
                          <div className="mb-0.5 flex flex-wrap items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide">
                            <span className="font-mono-num text-slate-300">
                              Ур. {romanLevel}
                            </span>
                            <span className="text-slate-600">·</span>
                            <span
                              className="font-mono-num"
                              style={{ color: finaleAct ? activeAct.accentColor : '#FBBF24' }}
                            >
                              Босс {bossInAct}/10
                            </span>
                            {isCampaignFinale ? (
                              <span className="text-rose-300">· Финал Кампании</span>
                            ) : finaleAct ? (
                              <span style={{ color: finaleAct.accentColor }}>
                                · Финал {finaleAct.shortLabel}
                              </span>
                            ) : mission.bossIsOmega ? (
                              <span className="text-amber-300">· Омега</span>
                            ) : null}
                            {isFourLaneAct1Boss && (
                              <span className="rounded border border-cyan-400/40 bg-cyan-500/15 px-1 py-px text-[9px] font-bold text-cyan-200 normal-case">
                                4 линии
                              </span>
                            )}
                            {bossDiamondReward > 0 && (
                              <span
                                className={`inline-flex items-center gap-1 rounded border px-1.5 py-px font-mono-num text-[9.5px] font-bold normal-case tabular-nums ${
                                  bossDiamondClaimed
                                    ? 'border-slate-700/80 bg-slate-900/80 text-slate-400'
                                    : 'border-sky-400/50 bg-sky-500/15 text-sky-200'
                                }`}
                              >
                                <ResourceIcon type="diamonds" size={10} />
                                <span>{bossDiamondClaimed ? 'Получено' : `+${bossDiamondReward}`}</span>
                              </span>
                            )}
                          </div>
                        ) : (
                          <div className="mb-0.5 flex flex-wrap items-center gap-1.5 text-[10px] font-semibold text-slate-400">
                            <span style={{ color: sector.palette.accentHex }}>
                              {activeAct.shortLabel} · Уровень {romanLevel}
                            </span>
                            {isBlitz && (
                              <span className="inline-flex items-center gap-0.5 rounded border border-amber-400/50 bg-gradient-to-r from-amber-500/20 to-cyan-500/15 px-1.5 py-px text-[9.5px] font-bold text-amber-200">
                                <Zap className="h-2.5 w-2.5 shrink-0" />
                                <span>Блиц</span>
                              </span>
                            )}
                            {miniBoss && (
                              <span className="inline-flex items-center gap-1 rounded border border-purple-400/45 bg-gradient-to-r from-purple-500/25 via-fuchsia-500/15 to-amber-500/20 px-1.5 py-px text-[9px] font-bold text-amber-200">
                                <Crosshair className="h-2.5 w-2.5 text-purple-300" />
                                <span>Мини-босс</span>
                              </span>
                            )}
                          </div>
                        )}
                        <div className="flex items-start justify-between gap-2">
                          <span
                            className={`text-sm font-semibold leading-snug ${
                              isBoss ? 'text-amber-50' : 'truncate text-slate-100'
                            }`}
                          >
                            {mission.name}
                          </span>
                          {/* Stars */}
                          <div className="mt-0.5 flex shrink-0 items-center gap-0.5">
                            {[1, 2, 3].map((n) => (
                              <Star
                                key={n}
                                className={`h-3 w-3 ${
                                  n <= stars
                                    ? 'fill-amber-400 text-amber-400'
                                    : 'text-slate-700'
                                }`}
                              />
                            ))}
                          </div>
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-xs text-slate-400">
                          <span className="leading-snug">{mission.objectiveLabel}</span>
                          {unlocked && (
                            <span className="flex shrink-0 items-center gap-1.5 font-mono-num text-[11px] tabular-nums">
                              <span className="flex items-center gap-0.5 text-cyan-300">
                                <ResourceIcon type="crystals" size={11} />
                                {stars === 0
                                  ? mission.crystalRewardFirst
                                  : mission.crystalRewardReplay}
                              </span>
                              {(mission.alloyReward || 0) > 0 && (
                                <span className="flex items-center gap-0.5 text-amber-300">
                                  <ResourceIcon type="alloy" size={10} />
                                  {mission.alloyReward}
                                </span>
                              )}
                              {(mission.techDataReward || 0) > 0 && (
                                <span className="flex items-center gap-0.5 text-violet-300">
                                  <ResourceIcon type="techData" size={10} />
                                  {mission.techDataReward}
                                </span>
                              )}
                            </span>
                          )}
                        </div>
                        {showTrophyBadge && trophyWeapon && (
                          <div
                            className="mt-1.5 inline-flex max-w-full items-center gap-1.5 rounded-md border px-2 py-0.5 text-[10.5px] font-semibold"
                            style={
                              weaponUnlocked
                                ? {
                                    borderColor: 'rgba(16, 185, 129, 0.35)',
                                    backgroundColor: 'rgba(16, 185, 129, 0.1)',
                                    color: '#6EE7B7',
                                  }
                                : {
                                    borderColor: `${trophyWeapon.projectileColor}66`,
                                    backgroundColor: `${trophyWeapon.projectileColor}18`,
                                    color: trophyWeapon.isExotic ? '#FDE047' : '#FCD34D',
                                  }
                            }
                          >
                            <Crosshair
                              className="h-3 w-3 shrink-0"
                              style={{
                                color: weaponUnlocked
                                  ? '#34D399'
                                  : trophyWeapon.projectileColor,
                              }}
                            />
                            <span className="truncate">
                              {weaponUnlocked ? 'Получено: ' : 'Трофей: '}
                              {trophyWeapon.name}
                              {trophyWeapon.isExotic ? ' ★' : ''}
                            </span>
                          </div>
                        )}
                      </div>

                      {unlocked && (
                        <ChevronRight className="h-4 w-4 shrink-0 text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-200" />
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
      </div>
    </div>
  );
};
