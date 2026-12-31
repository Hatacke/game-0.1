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
  Play,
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
  isActFinaleMission,
  isActUnlocked,
} from '../data/campaignActs';
import { computePlayerCombatProfile } from '../utils/dailyRiftScaling';
import { MissionConfig, PlayerProgress } from '../types/game';

interface ActVisualTheme {
  headerBg: string;
  ribbonBg: string;
  progressGradient: string;
  constellationGradient: string;
  borderGlow: string;
  motif: 'station' | 'asteroids' | 'monolith' | 'rift';
}

function getActVisualTheme(actId: CampaignActId, accentHex: string): ActVisualTheme {
  switch (actId) {
    case 1:
      return {
        headerBg:
          'linear-gradient(125deg, rgba(16, 44, 62, 0.92) 0%, rgba(14, 29, 54, 0.92) 60%, rgba(45, 212, 191, 0.18) 100%)',
        ribbonBg:
          'radial-gradient(ellipse 90% 340px at 50% 0%, rgba(45, 212, 191, 0.13) 0%, rgba(19, 29, 53, 0) 70%)',
        progressGradient: 'linear-gradient(90deg, #2DD4BF 0%, #38BDF8 100%)',
        constellationGradient:
          'linear-gradient(180deg, rgba(45, 212, 191, 0.80) 0%, rgba(56, 189, 248, 0.68) 55%, rgba(250, 232, 151, 0.70) 100%)',
        borderGlow: 'rgba(45, 212, 191, 0.36)',
        motif: 'station',
      };
    case 2:
      return {
        headerBg:
          'linear-gradient(125deg, rgba(46, 32, 18, 0.92) 0%, rgba(20, 26, 46, 0.92) 60%, rgba(245, 158, 11, 0.20) 100%)',
        ribbonBg:
          'radial-gradient(ellipse 90% 340px at 50% 0%, rgba(245, 158, 11, 0.13) 0%, rgba(19, 29, 53, 0) 70%)',
        progressGradient: 'linear-gradient(90deg, #F59E0B 0%, #FDE047 100%)',
        constellationGradient:
          'linear-gradient(180deg, rgba(245, 158, 11, 0.82) 0%, rgba(251, 146, 60, 0.70) 55%, rgba(251, 113, 133, 0.68) 100%)',
        borderGlow: 'rgba(245, 158, 11, 0.38)',
        motif: 'asteroids',
      };
    case 3:
      return {
        headerBg:
          'linear-gradient(125deg, rgba(49, 18, 36, 0.92) 0%, rgba(20, 22, 46, 0.92) 60%, rgba(251, 113, 133, 0.20) 100%)',
        ribbonBg:
          'radial-gradient(ellipse 90% 340px at 50% 0%, rgba(251, 113, 133, 0.14) 0%, rgba(19, 29, 53, 0) 70%)',
        progressGradient: 'linear-gradient(90deg, #FB7185 0%, #F59E0B 100%)',
        constellationGradient:
          'linear-gradient(180deg, rgba(251, 113, 133, 0.82) 0%, rgba(244, 63, 94, 0.68) 55%, rgba(250, 232, 151, 0.72) 100%)',
        borderGlow: 'rgba(251, 113, 133, 0.40)',
        motif: 'monolith',
      };
    case 4:
      return {
        headerBg:
          'linear-gradient(125deg, rgba(36, 20, 62, 0.92) 0%, rgba(17, 23, 48, 0.92) 60%, rgba(168, 85, 247, 0.22) 100%)',
        ribbonBg:
          'radial-gradient(ellipse 90% 340px at 50% 0%, rgba(168, 85, 247, 0.15) 0%, rgba(19, 29, 53, 0) 70%)',
        progressGradient: 'linear-gradient(90deg, #A855F7 0%, #38ECC8 100%)',
        constellationGradient:
          'linear-gradient(180deg, rgba(168, 85, 247, 0.84) 0%, rgba(192, 132, 252, 0.70) 55%, rgba(56, 236, 200, 0.72) 100%)',
        borderGlow: 'rgba(168, 85, 247, 0.42)',
        motif: 'rift',
      };
    default: {
      const motifs: ActVisualTheme['motif'][] = ['rift', 'station', 'asteroids', 'monolith'];
      return {
        headerBg: `linear-gradient(125deg, rgba(18, 28, 54, 0.94) 0%, rgba(13, 22, 44, 0.92) 58%, ${accentHex}2E 100%)`,
        ribbonBg: `radial-gradient(ellipse 90% 340px at 50% 0%, ${accentHex}22 0%, rgba(19, 29, 53, 0) 70%)`,
        progressGradient: `linear-gradient(90deg, ${accentHex} 0%, #FAE897 100%)`,
        constellationGradient: `linear-gradient(180deg, ${accentHex}CC 0%, rgba(250, 232, 151, 0.68) 55%, rgba(251, 113, 133, 0.68) 100%)`,
        borderGlow: `${accentHex}5C`,
        motif: motifs[(actId - 5) % motifs.length],
      };
    }
  }
}

const ActHeaderMotifSvg: React.FC<{ motif: ActVisualTheme['motif']; accent: string }> = ({
  motif,
  accent,
}) => {
  if (motif === 'station') {
    // Орбитальная станция и защитные кольца
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 180 76"
        className="pointer-events-none absolute right-0 top-0 h-full w-44 opacity-[0.22]"
        fill="none"
      >
        <circle cx="136" cy="38" r="28" stroke={accent} strokeWidth="1.2" strokeDasharray="4 3" />
        <circle cx="136" cy="38" r="16" stroke={accent} strokeWidth="1.5" />
        <ellipse cx="136" cy="38" rx="46" ry="13" stroke={accent} strokeWidth="1" transform="rotate(-14 136 38)" />
        <rect x="131" y="16" width="10" height="44" rx="2" fill={accent} fillOpacity="0.28" />
        <rect x="114" y="34" width="44" height="8" rx="2" fill={accent} fillOpacity="0.24" />
        <circle cx="136" cy="38" r="4" fill={accent} />
      </svg>
    );
  }
  if (motif === 'asteroids') {
    // Астероидный пояс и сканерные дуги
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 180 76"
        className="pointer-events-none absolute right-0 top-0 h-full w-44 opacity-[0.24]"
        fill="none"
      >
        <path d="M56 72 C 92 48, 128 24, 178 8" stroke={accent} strokeWidth="1" strokeDasharray="3 4" />
        <path d="M74 74 C 110 54, 142 36, 180 24" stroke={accent} strokeWidth="0.9" strokeOpacity="0.7" />
        <polygon points="108,24 120,18 128,28 121,38 109,35" fill={accent} fillOpacity="0.32" stroke={accent} strokeWidth="1" />
        <polygon points="142,42 156,36 164,47 154,58 140,54" fill={accent} fillOpacity="0.28" stroke={accent} strokeWidth="1" />
        <polygon points="152,14 161,11 166,19 158,24" fill={accent} fillOpacity="0.35" />
        <circle cx="94" cy="54" r="3" fill={accent} fillOpacity="0.5" />
        <circle cx="132" cy="60" r="2" fill={accent} fillOpacity="0.6" />
      </svg>
    );
  }
  if (motif === 'monolith') {
    // Ядро цитадели / шпили Монолита
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 180 76"
        className="pointer-events-none absolute right-0 top-0 h-full w-44 opacity-[0.24]"
        fill="none"
      >
        <polygon points="136,6 154,32 148,74 124,74 118,32" fill={accent} fillOpacity="0.25" stroke={accent} strokeWidth="1.2" />
        <polygon points="102,24 112,42 109,74 95,74 92,42" fill={accent} fillOpacity="0.20" stroke={accent} strokeWidth="1" />
        <polygon points="164,22 174,40 171,74 157,74 154,40" fill={accent} fillOpacity="0.20" stroke={accent} strokeWidth="1" />
        <polygon points="136,22 143,36 136,50 129,36" fill={accent} fillOpacity="0.65" />
        <line x1="84" y1="72" x2="178" y2="72" stroke={accent} strokeWidth="1" strokeOpacity="0.5" />
      </svg>
    );
  }
  // Неоновый разлом / пространственная трещина
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 180 76"
      className="pointer-events-none absolute right-0 top-0 h-full w-44 opacity-[0.28]"
      fill="none"
    >
      <path d="M112 4 L128 24 L118 39 L142 56 L132 74" stroke={accent} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M128 24 L152 18 M118 39 L96 46 M142 56 L166 52" stroke={accent} strokeWidth="1.1" strokeOpacity="0.7" strokeLinecap="round" />
      <ellipse cx="130" cy="39" rx="34" ry="18" stroke={accent} strokeWidth="1" strokeDasharray="3 3" strokeOpacity="0.65" />
      <circle cx="128" cy="24" r="3" fill={accent} />
      <circle cx="142" cy="56" r="2.5" fill={accent} />
    </svg>
  );
};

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
    dailyRiftStreak.streakOnWinToday,
    dailyRiftSelection.primary.id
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

  // Жёсткое правило: не более 1 керамического блока (.obs-ceramic) на всём экране Карты
  const primaryCeramicMissionId = (() => {
    const actMissions = MISSIONS.filter(
      (m) => m.sectorId >= activeAct.sectorStart && m.sectorId <= activeAct.sectorEnd
    );
    const nextUnclear = actMissions.find(
      (m) =>
        (adminUnlockAll || m.index <= progress.unlockedMissionIndex) &&
        (progress.missionStars[m.id] || 0) === 0 &&
        m.objectiveType !== 'defeat_boss'
    );
    if (nextUnclear) return nextUnclear.id;
    const focused = actMissions.find(
      (m) =>
        m.id === resolvedFocusId &&
        (adminUnlockAll || m.index <= progress.unlockedMissionIndex) &&
        m.objectiveType !== 'defeat_boss'
    );
    return focused?.id ?? null;
  })();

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

  const handleSelectAct = (nextAct: CampaignActId) => {
    if (actTab === nextAct) return;
    soundEngine.uiClick();
    setActTab(nextAct);
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  };

  const activeActTheme = getActVisualTheme(activeAct.id, activeAct.accentColor);

  return (
    <div
      ref={scrollContainerRef}
      onScroll={(e) => onSaveScrollTop(e.currentTarget.scrollTop)}
      className="relative flex-1 overflow-y-auto custom-scroll px-4 pb-6 pt-3 transition-[background] duration-500"
      style={{ backgroundImage: activeActTheme.ribbonBg }}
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
      <div className="mb-3 flex items-center justify-between gap-2 border-b border-[#E2EEFF]/12 pb-2.5">
        <div className="min-w-0">
          <h2 className="font-display text-title font-semibold tracking-tight text-[#F5F8FF]">
            Карта прорыва
          </h2>
          <p className="mt-0.5 text-xs text-[#C6D5EE]">
            {!isFirstBossDefeated ? (
              'Сектор 1 · Прорыв периметра'
            ) : (
              <>
                Секторов пройдено:{' '}
                <span className="font-mono-num font-semibold tabular-nums text-[#38ECC8]">
                  {progress.clearedSectors.length}/{SECTORS.length}
                </span>
              </>
            )}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1 rounded-full border border-[#FAE897]/30 bg-[#FAE897]/10 px-2.5 py-1 font-mono-num text-xs font-semibold text-[#FAE897] tabular-nums">
          <Star className="h-3.5 w-3.5 fill-[#FAE897] text-[#FAE897]" />
          <span>
            {totalStars}/{maxStars}
          </span>
        </div>
      </div>

      {/* Compact Daily Rift Card («Разлом дня») — .obs-card с золотым/бирюзовым акцентом (не .obs-ceramic) */}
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
          className="obs-card group relative mb-3 w-full overflow-hidden rounded-2xl p-3 text-left transition-all hover:brightness-105 active:translate-y-[1px]"
          style={{
            borderColor: dailyRiftStreak.completedToday
              ? 'rgba(56, 236, 200, 0.42)'
              : dailyRiftSelection.difficultyTier === 'extreme'
                ? 'rgba(251, 113, 133, 0.48)'
                : 'rgba(250, 232, 151, 0.45)',
          }}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-[3px]"
            style={{
              backgroundColor: dailyRiftStreak.completedToday
                ? '#38ECC8'
                : dailyRiftSelection.difficultyTier === 'extreme'
                  ? '#FB7185'
                  : '#FAE897',
            }}
          />
          <div className="flex items-center justify-between gap-2 pl-1">
            <div className="flex min-w-0 items-center gap-1.5">
              <Zap className="h-3.5 w-3.5 shrink-0 text-[#FAE897]" />
              <span className="font-display truncate text-xs font-bold text-[#F5F8FF]">
                Разлом дня
              </span>
              {dailyRiftStreak.currentDisplayStreak > 0 && (
                <span className="inline-flex shrink-0 items-center gap-0.5 font-mono-num text-[11px] font-semibold text-amber-300">
                  <Flame className="h-3 w-3" />
                  {dailyRiftStreak.currentDisplayStreak}
                </span>
              )}
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 font-mono-num text-[11px] text-[#C6D5EE] whitespace-nowrap">
              <Clock className="h-3 w-3 text-[#38ECC8]" />
              {riftCountdown}
            </span>
          </div>

          {/* 2 compact modifier chips */}
          <div className="mt-2 flex flex-wrap items-center gap-1.5 pl-1">
            <span className="max-w-full truncate rounded-lg border border-[#E2EEFF]/16 bg-[#0B1326]/65 px-2 py-0.5 text-[11px] font-medium text-[#E6F0FC]">
              {dailyRiftSelection.primary.name}
            </span>
            <span className="max-w-full truncate rounded-lg border border-[#E2EEFF]/14 bg-[#0B1326]/55 px-2 py-0.5 text-[11px] font-medium text-[#C6D5EE]">
              {dailyRiftSelection.tactical.name}
            </span>
          </div>

          {/* Single reward row + entry action */}
          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#E2EEFF]/12 pt-2 pl-1">
            <div className="flex flex-wrap items-center gap-2 font-mono-num text-[11px] font-semibold tabular-nums">
              <span className="inline-flex items-center gap-1 text-sky-200">
                <ResourceIcon type="diamonds" size={12} />+{dailyRiftRewards.diamonds}
              </span>
              <span className="inline-flex items-center gap-1 text-cyan-200">
                <ResourceIcon type="crystals" size={12} />+{dailyRiftRewards.crystals}
              </span>
              <span className="inline-flex items-center gap-1 text-rose-200">
                <ResourceIcon type="swarmCores" size={12} />+{dailyRiftRewards.swarmCores}
              </span>
            </div>
            {dailyRiftStreak.completedToday ? (
              <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-[#38ECC8] whitespace-nowrap">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Пройдено
              </span>
            ) : (
              <span className="inline-flex shrink-0 items-center gap-0.5 rounded-lg border border-[#FAE897]/40 bg-[#FAE897]/15 px-2.5 py-1 text-[11px] font-bold text-[#FAE897] whitespace-nowrap">
                Войти
                <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            )}
          </div>
        </button>
      )}

      {/* Unified Sticky Act Unlock Banner */}
      {activeCascadeAct === activeAct.id && (
        <div className="sticky -top-3 z-40 -mx-4 -mt-3 mb-3 bg-[#131D35]/95 px-4 pb-2 pt-3 shadow-[0_10px_28px_rgba(4,10,24,0.85)]">
          <div className="story-unlock-materialize obs-card flex items-center justify-between gap-2 overflow-hidden rounded-xl border-[#38ECC8]/60 px-3 py-2">
            <div className="min-w-0">
              <div className="text-xs font-bold text-[#38ECC8]">
                Акт {activeCascadeAct} открыт
              </div>
              <div className="font-display mt-0.5 truncate text-xs font-semibold text-white">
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
              className="obs-btn-secondary inline-flex min-h-[44px] shrink-0 items-center gap-0.5 rounded-lg px-2.5 py-1 text-micro font-bold text-[#38ECC8]"
            >
              <span>Пропустить</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Compact Horizontal Strip of Campaign Acts (Акт 1 … Акт 10) */}
      {visibleActs.length > 1 && (
      <div className="obs-rail scroll-fade-r mb-3 flex items-center gap-1 overflow-x-auto rounded-xl p-1 pr-6 scrollbar-none">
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
              className={`relative flex min-h-[40px] shrink-0 items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                isJustUnlocked ? 'story-unlock-materialize ring-2 ring-[#38ECC8]' : ''
              } ${
                isSelected
                  ? 'bg-[#E2EEFF]/[0.16] text-[#F5F8FF]'
                  : 'text-[#9CB2D4] hover:bg-[#E2EEFF]/[0.08] hover:text-white'
              }`}
              style={
                isSelected
                  ? {
                      boxShadow: `inset 0 -2px 0 ${act.accentColor}`,
                    }
                  : undefined
              }
            >
              {!unlocked ? (
                <Lock className="h-3 w-3 shrink-0 text-[#7C92B8]" />
              ) : actDone ? (
                <Crown className="h-3 w-3 shrink-0 text-[#FAE897]" />
              ) : null}
              <span>Акт {act.id}</span>
            </button>
          );
        })}
      </div>
      )}

      {/* Atmospheric Active Act Header with themed palette, SVG silhouette & progress bar */}
      <div
        className="obs-card relative mb-3 overflow-hidden rounded-2xl px-3.5 py-2.5 transition-all duration-300"
        style={{
          background: activeActTheme.headerBg,
          borderColor: activeActTheme.borderGlow,
        }}
      >
        <ActHeaderMotifSvg motif={activeActTheme.motif} accent={activeAct.accentColor} />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-[3.5px]"
          style={{ background: activeActTheme.progressGradient }}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[1px]"
          style={{
            background: `linear-gradient(90deg, ${activeAct.accentColor}88 0%, rgba(244,249,255,0.22) 50%, transparent 100%)`,
          }}
        />
        <div className="relative z-10 flex items-start justify-between gap-2 pl-1">
          <h3 className="font-display min-w-0 flex-1 text-[13px] font-semibold leading-snug text-[#F5F8FF] sm:text-sm">
            <span style={{ color: activeAct.accentColor }}>Акт {activeAct.id}</span>
            <span className="mx-1.5 text-[#9CB2D4]">—</span>
            <span>{activeAct.title}</span>
          </h3>
          <span
            className="shrink-0 rounded-md border border-[#E2EEFF]/18 bg-[#0B1326]/75 px-1.5 py-0.5 font-mono-num text-[11px] font-semibold tabular-nums"
            style={{ color: activeAct.accentColor }}
          >
            {actCompletionPct}%
          </span>
        </div>
        <div className="relative z-10 mt-2 ml-1 h-1.5 w-full overflow-hidden rounded-full bg-[#0B1326]/85">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${actCompletionPct}%`,
              background: activeActTheme.progressGradient,
            }}
          />
        </div>
      </div>

      {/* Lock Banner when previewing a locked Act */}
      {!activeActUnlocked && (
        <div className="obs-card-locked mb-3 flex items-start gap-2 rounded-xl px-3 py-2 text-[11px] leading-snug text-[#C6D5EE]">
          <Lock
            className="mt-0.5 h-3.5 w-3.5 shrink-0"
            style={{ color: activeAct.accentColor }}
          />
          <span>
            Акт {activeAct.id} заблокирован. {activeAct.unlockRequirementLabel}.
          </span>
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
              className={`obs-card relative overflow-hidden rounded-2xl p-3.5 transition-colors duration-500 ${
                isFogHidden
                  ? 'act-sector-fog-hidden'
                  : isFogEmerging
                    ? 'act-sector-fog-emerge'
                    : ''
              } ${
                isNewestBlasted ? 'border-[#38ECC8]/80 ring-1 ring-[#38ECC8]/50' : ''
              }`}
            >
              {/* Thin top sector accent stripe (controls Act/Sector color without muddying sapphire) */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-[2px]"
                style={{
                  background: `linear-gradient(90deg, transparent, ${sector.palette.accentHex}, transparent)`,
                }}
              />
              {/* Dissolving dark blurred fog veil over each emerging sector */}
              {isFogEmerging && (
                <div
                  aria-hidden="true"
                  className="act-fog-veil-dissolve pointer-events-none absolute inset-0 z-20 rounded-2xl bg-gradient-to-b from-[#0E1830]/95 via-[#142342]/88 to-[#0B1326]/95"
                >
                  <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#38ECC8]/90 to-transparent" />
                </div>
              )}
              {/* Clean Sector Header (single numbering: Сектор N + название) */}
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      style={{ color: sector.palette.accentHex }}
                      className="shrink-0 font-mono-num text-xs font-bold tabular-nums"
                    >
                      Сектор {sector.id}
                    </span>
                    <h3 className="font-display truncate text-sm font-semibold text-[#F5F8FF]">
                      {sector.name}
                    </h3>
                  </div>
                </div>
                {sectorCleared ? (
                  <span className="shrink-0 rounded-full border border-[#38ECC8]/40 bg-[#38ECC8]/14 px-2 py-0.5 text-[11px] font-semibold text-[#38ECC8]">
                    Пройден
                  </span>
                ) : !sectorUnlocked ? (
                  <Lock className="h-4 w-4 shrink-0 text-[#7C92B8]" />
                ) : null}
              </div>

              {/* Concise location modifier (shown only when active) */}
              {sector.modifierType !== 'none' && (
                <div className="mb-3 border-y border-[#E2EEFF]/12 py-1.5 text-xs leading-snug text-[#C6D5EE]">
                  <span className="font-semibold text-rose-300">{sector.modifierName}: </span>
                  <span>{sector.modifierDescription}</span>
                </div>
              )}

              {/* Vertical connected mission nodes (1–3 + Босс) with geometrically centered constellation line */}
              <div className="relative space-y-2.5">
                {/* Vertical constellation line: px-3 (12px) + 1px border + 18px (half of w-9 marker) = 31px center */}
                {!isFogHidden && !(isNewestBlasted && cascadeCurrentSectorLevels < 4) && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-6 left-[30px] top-6 w-[2px] rounded-full transition-colors duration-500"
                    style={{
                      background: activeActTheme.constellationGradient,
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
                  const isPrimaryCeramic =
                    unlocked && !isBoss && mission.id === primaryCeramicMissionId;
                  const isBlitz =
                    !isBoss &&
                    (Boolean(mission.isBlitz) || mission.objectiveType === 'blitz_breakthrough');
                  const miniBoss = !isBoss ? mission.miniBoss : undefined;
                  const missionSlotNum = mission.numberInSector;
                  const bossDiamondKey = isBoss ? getBossDiamondKey(mission.sectorId) : null;
                  const bossDiamondReward = isBoss ? getBossDiamondReward(mission.sectorId) : 0;
                  const bossDiamondClaimed = Boolean(
                    bossDiamondKey && (progress.claimedBossDiamondIds || []).includes(bossDiamondKey)
                  );
                  const finaleAct = isBoss ? isActFinaleMission(mission.id) : undefined;
                  const isCampaignFinale = mission.id === '100-4';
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

                  const cardSurfaceClass =
                    unlocked || isCascadingLevel
                      ? isBoss
                        ? 'obs-boss-card rounded-[14px] hover:brightness-105 active:translate-y-[1px]'
                        : isPrimaryCeramic
                          ? 'obs-ceramic hover:brightness-[1.02] active:translate-y-[1px]'
                          : 'obs-card rounded-[14px] hover:brightness-105 active:translate-y-[1px]'
                      : isBoss
                        ? 'obs-card-locked cursor-not-allowed rounded-[14px] border-rose-400/20'
                        : 'obs-card-locked cursor-not-allowed rounded-[14px]';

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
                      className={`group relative flex w-full flex-col px-3 py-2.5 text-left transition-all duration-150 ${
                        isLevelHiddenByCascade
                          ? 'opacity-0 invisible pointer-events-none'
                          : isLevelJustPopped
                            ? 'act-level-pop-in'
                            : isNewlyRevealed
                              ? 'story-node-reveal'
                              : ''
                      } ${cardSurfaceClass}`}
                    >
                      <div className="flex w-full items-center gap-3">
                        {/* Fixed 36x36 geometric mission node marker (keeps constellation line dead-center) */}
                        <div className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center">
                          <span
                            aria-hidden="true"
                            className="absolute inset-[3px] rotate-45 rounded-[6px] border"
                            style={{
                              borderColor: !unlocked
                                ? 'rgba(148, 174, 214, 0.28)'
                                : isBoss
                                  ? '#FB7185'
                                  : isPrimaryCeramic
                                    ? '#05A994'
                                    : stars > 0
                                      ? '#38ECC8'
                                      : 'rgba(226, 238, 255, 0.42)',
                              backgroundColor: !unlocked
                                ? '#0E172C'
                                : isBoss
                                  ? '#341226'
                                  : isPrimaryCeramic
                                    ? '#0E1B36'
                                    : stars > 0
                                      ? '#0E313B'
                                      : '#152445',
                            }}
                          />
                          <span
                            className="relative z-10 flex items-center justify-center font-mono-num text-xs font-bold"
                            style={{
                              color: !unlocked
                                ? '#7C92B8'
                                : isBoss
                                  ? finaleAct || mission.bossIsOmega
                                    ? '#FAE897'
                                    : '#FDA4AF'
                                  : isPrimaryCeramic
                                    ? '#38ECC8'
                                    : stars > 0
                                      ? '#38ECC8'
                                      : '#E6F0FC',
                            }}
                          >
                            {!unlocked ? (
                              isBoss ? (
                                <Skull className="h-4 w-4 opacity-75" />
                              ) : (
                                <Lock className="h-3.5 w-3.5" />
                              )
                            ) : isBoss && (finaleAct || mission.bossIsOmega) ? (
                              <Crown className="h-4 w-4 text-[#FAE897]" />
                            ) : isBoss ? (
                              <Skull className="h-4 w-4" />
                            ) : mission.objectiveType === 'defeat_miniboss' || Boolean(miniBoss) ? (
                              <Crosshair className="h-4 w-4" />
                            ) : isBlitz ? (
                              <Zap className="h-4 w-4" />
                            ) : mission.objectiveType === 'collect_crystals' ? (
                              <Sparkles className="h-4 w-4" />
                            ) : mission.objectiveType === 'destroy_shieldbearers' ? (
                              <Shield className="h-4 w-4" />
                            ) : mission.objectiveType === 'destroy_medics' ? (
                              <HeartPulse className="h-4 w-4" />
                            ) : (
                              <span className="font-mono-num text-xs font-bold tabular-nums">
                                {missionSlotNum}
                              </span>
                            )}
                          </span>
                        </div>

                        {/* Mission title & objective */}
                        <div className="min-w-0 flex-1">
                          {isBoss ? (
                            <div className="mb-0.5 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                              <span style={{ color: finaleAct ? '#FAE897' : '#FDA4AF' }}>
                                {isCampaignFinale
                                  ? 'Финал Кампании'
                                  : finaleAct
                                    ? `Босс · Финал Акта ${finaleAct.id}`
                                    : mission.bossIsOmega
                                      ? 'Омега-Босс'
                                      : 'Босс сектора'}
                              </span>
                              {isFourLaneAct1Boss && (
                                <span className="rounded border border-cyan-300/40 bg-cyan-400/15 px-1.5 py-px text-[11px] font-medium text-cyan-200">
                                  4 линии
                                </span>
                              )}
                              {bossDiamondReward > 0 && (
                                <span
                                  className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-px font-mono-num text-[11px] font-semibold tabular-nums ${
                                    bossDiamondClaimed
                                      ? 'border-[#E2EEFF]/15 bg-[#0B1326]/65 text-[#9CB2D4]'
                                      : 'border-sky-300/45 bg-sky-400/18 text-sky-100'
                                  }`}
                                >
                                  <ResourceIcon type="diamonds" size={10} />
                                  <span>{bossDiamondClaimed ? 'Получено' : `+${bossDiamondReward}`}</span>
                                </span>
                              )}
                            </div>
                          ) : (isBlitz || miniBoss || isPrimaryCeramic) ? (
                            <div className="mb-0.5 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                              {isPrimaryCeramic && (
                                <span className="inline-flex items-center gap-1 rounded-full border border-[#05A994]/35 bg-[#05A994]/14 px-2 py-px text-[10.5px] font-bold text-[#04685E]">
                                  Текущая цель
                                </span>
                              )}
                              {isBlitz && (
                                <span
                                  className={`inline-flex items-center gap-0.5 rounded-full border px-1.5 py-px text-[10.5px] font-semibold ${
                                    isPrimaryCeramic
                                      ? 'border-amber-700/30 bg-amber-500/15 text-amber-900'
                                      : 'border-[#FAE897]/45 bg-[#FAE897]/14 text-[#FAE897]'
                                  }`}
                                >
                                  <Zap className="h-2.5 w-2.5 shrink-0" />
                                  <span>Блиц</span>
                                </span>
                              )}
                              {miniBoss && (
                                <span
                                  className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-px text-[10.5px] font-semibold ${
                                    isPrimaryCeramic
                                      ? 'border-purple-700/30 bg-purple-600/12 text-purple-900'
                                      : 'border-purple-400/45 bg-purple-500/20 text-purple-200'
                                  }`}
                                >
                                  <Crosshair className="h-2.5 w-2.5" />
                                  <span>Мини-босс</span>
                                </span>
                              )}
                            </div>
                          ) : null}

                          <div className="flex items-start justify-between gap-2">
                            <span
                              className={`text-body font-bold leading-tight line-clamp-2 whitespace-normal ${
                                !unlocked
                                  ? 'text-[#7C92B8]'
                                  : isPrimaryCeramic
                                    ? 'text-[#0E1B36]'
                                    : isBoss
                                      ? 'text-rose-50'
                                      : 'text-[#F5F8FF]'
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
                                      ? isPrimaryCeramic
                                        ? 'fill-amber-600 text-amber-700'
                                        : 'fill-[#FAE897] text-[#FAE897]'
                                      : isPrimaryCeramic
                                        ? 'text-[#0E1B36]/40'
                                        : 'text-[#E2EEFF]/24'
                                  }`}
                                />
                              ))}
                            </div>
                          </div>

                          <div
                            className={`mt-1 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs ${
                              !unlocked
                                ? 'text-[#8399BF]'
                                : isPrimaryCeramic
                                  ? 'font-medium text-[#263B61]'
                                  : 'text-[#C5D6EE]'
                            }`}
                          >
                            <span className="leading-snug">{mission.objectiveLabel}</span>
                            {unlocked && (
                              <span
                                className={`flex shrink-0 items-center gap-1.5 font-mono-num text-[11px] font-semibold tabular-nums ${
                                  isPrimaryCeramic
                                    ? 'rounded-lg bg-[#0E1B36]/90 px-2 py-0.5 shadow-sm'
                                    : ''
                                }`}
                              >
                                <span className="flex items-center gap-0.5 text-cyan-200">
                                  <ResourceIcon type="crystals" size={11} />
                                  {stars === 0
                                    ? mission.crystalRewardFirst
                                    : mission.crystalRewardReplay}
                                </span>
                                {(mission.alloyReward || 0) > 0 && (
                                  <span className="flex items-center gap-0.5 text-amber-200">
                                    <ResourceIcon type="alloy" size={10} />
                                    {mission.alloyReward}
                                  </span>
                                )}
                                {(mission.techDataReward || 0) > 0 && (
                                  <span className="flex items-center gap-0.5 text-violet-200">
                                    <ResourceIcon type="techData" size={10} />
                                    {mission.techDataReward}
                                  </span>
                                )}
                              </span>
                            )}
                          </div>

                          {showTrophyBadge && trophyWeapon && (
                            <div
                              className="mt-1.5 inline-flex max-w-full items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold"
                              style={
                                weaponUnlocked
                                  ? {
                                      borderColor: 'rgba(56, 236, 200, 0.35)',
                                      backgroundColor: 'rgba(56, 236, 200, 0.12)',
                                      color: '#6EE7B7',
                                    }
                                  : {
                                      borderColor: 'rgba(250, 232, 151, 0.42)',
                                      backgroundColor: 'rgba(250, 232, 151, 0.14)',
                                      color: '#FAE897',
                                    }
                              }
                            >
                              <Crosshair
                                className="h-3 w-3 shrink-0"
                                style={{
                                  color: weaponUnlocked
                                    ? '#38ECC8'
                                    : '#FAE897',
                                }}
                              />
                              <span className="line-clamp-2 whitespace-normal leading-tight">
                                {weaponUnlocked ? 'Получено: ' : 'Трофей: '}
                                {trophyWeapon.name}
                              </span>
                              {trophyWeapon.isExotic && (
                                <Star className="h-3 w-3 shrink-0 fill-[#FAE897] text-[#FAE897]" />
                              )}
                            </div>
                          )}
                        </div>

                        {unlocked && !isPrimaryCeramic && (
                          <ChevronRight className="h-4 w-4 shrink-0 text-[#9CB2D4] transition-transform group-hover:translate-x-0.5 group-hover:text-white" />
                        )}
                      </div>

                      {/* Primary Gold CTA Strip for the ONE active ceramic mission (or current Boss) */}
                      {(isPrimaryCeramic || (isBoss && unlocked && isCurrent && stars === 0)) && (
                        <span className="obs-btn-gold font-display mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl px-3 text-xs font-bold tracking-wide">
                          <Play className="h-3.5 w-3.5 fill-current" />
                          <span>{isBoss ? 'НА ШТУРМ БОССА' : 'ВСТУПИТЬ В БОЙ'}</span>
                        </span>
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
