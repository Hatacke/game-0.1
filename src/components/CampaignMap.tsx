import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ChevronRight,
  Crosshair,
  Crown,
  Database,
  Gem,
  HeartPulse,
  Lock,
  Shield,
  Skull,
  Sparkles,
  Star,
  Wrench,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { getWeaponForMission, MISSIONS, SECTORS } from '../data/campaign';
import { MissionConfig, PlayerProgress, SectorId } from '../types/game';

interface CampaignMapProps {
  progress: PlayerProgress;
  focusMissionId: string | null;
  savedScrollTop: number | null;
  onSaveScrollTop: (scrollTop: number) => void;
  onSelectMission: (mission: MissionConfig) => void;
}

export const CampaignMap: React.FC<CampaignMapProps> = ({
  progress,
  focusMissionId,
  savedScrollTop,
  onSaveScrollTop,
  onSelectMission,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const missionRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const sectorRefs = useRef<Record<number, HTMLElement | null>>({});

  const totalStars = Object.values(progress.missionStars).reduce((acc, s) => acc + s, 0);
  const maxStars = MISSIONS.length * 3;
  const resolvedFocusId =
    focusMissionId ?? MISSIONS[progress.unlockedMissionIndex]?.id ?? MISSIONS[0].id;
  const resolvedFocusSector =
    MISSIONS.find((m) => m.id === resolvedFocusId)?.sectorId ?? 1;
  const act2Unlocked =
    progress.unlockedMissionIndex >= 82 || progress.clearedSectors.includes(18);
  const act3Unlocked =
    progress.unlockedMissionIndex >= 182 || progress.clearedSectors.includes(38);
  const act4Unlocked =
    progress.unlockedMissionIndex >= 232 || progress.clearedSectors.includes(48);
  const [actTab, setActTab] = useState<1 | 2 | 3 | 4>(() =>
    resolvedFocusSector > 48 ? 4 : resolvedFocusSector > 38 ? 3 : resolvedFocusSector > 18 ? 2 : 1
  );

  useEffect(() => {
    if (!focusMissionId) return;
    const targetSector = MISSIONS.find((m) => m.id === focusMissionId)?.sectorId;
    if (!targetSector) return;
    const desiredAct: 1 | 2 | 3 | 4 =
      targetSector > 48 ? 4 : targetSector > 38 ? 3 : targetSector > 18 ? 2 : 1;
    setActTab(desiredAct);
  }, [focusMissionId]);

  const visibleSectors = SECTORS.filter((s) =>
    actTab === 1
      ? s.id <= 18
      : actTab === 2
        ? s.id >= 19 && s.id <= 38
        : actTab === 3
          ? s.id >= 39 && s.id <= 48
          : s.id >= 49
  );

  useLayoutEffect(() => {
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

  const handleSelectAct = (nextAct: 1 | 2 | 3 | 4) => {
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
      className="flex-1 overflow-y-auto custom-scroll px-4 pb-6 pt-3"
    >
      {/* Compact campaign progress summary */}
      <div className="mb-3 flex items-baseline justify-between border-b border-slate-800/80 pb-3">
        <div>
          <h2 className="font-display text-sm font-semibold tracking-tight text-slate-100">
            Карта прорыва
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            {SECTORS.length} секторов · {MISSIONS.length} миссий кампании
          </p>
        </div>
        <div className="flex items-center gap-1.5 font-mono-num text-xs text-amber-300">
          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
          <span>
            {totalStars}/{maxStars}
          </span>
        </div>
      </div>

      {/* Act I / Act II / Act III / Act IV Segmented Switcher */}
      <div className="mb-3 grid grid-cols-2 sm:grid-cols-4 gap-1 rounded-xl border border-slate-800 bg-slate-950/80 p-1">
        <button
          type="button"
          onClick={() => handleSelectAct(1)}
          className={`flex items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 text-[10.5px] font-semibold whitespace-nowrap transition-colors ${
            actTab === 1
              ? 'bg-slate-800 text-teal-300'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <span>Акт I (I–XVIII)</span>
        </button>
        <button
          type="button"
          onClick={() => handleSelectAct(2)}
          className={`flex items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 text-[10.5px] font-semibold whitespace-nowrap transition-colors ${
            actTab === 2
              ? 'bg-slate-800 text-amber-300'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          {!act2Unlocked && <Lock className="h-2.5 w-2.5 shrink-0 text-slate-500" />}
          <span>Акт II (XIX–XXXVIII)</span>
        </button>
        <button
          type="button"
          onClick={() => handleSelectAct(3)}
          className={`flex items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 text-[10.5px] font-semibold whitespace-nowrap transition-colors ${
            actTab === 3
              ? 'bg-slate-800 text-fuchsia-300'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          {!act3Unlocked && <Lock className="h-2.5 w-2.5 shrink-0 text-slate-500" />}
          <span>Акт III (XXXIX–XLVIII)</span>
        </button>
        <button
          type="button"
          onClick={() => handleSelectAct(4)}
          className={`flex items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 text-[10.5px] font-semibold whitespace-nowrap transition-colors ${
            actTab === 4
              ? 'bg-slate-800 text-sky-300'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          {!act4Unlocked && <Lock className="h-2.5 w-2.5 shrink-0 text-slate-500" />}
          <span>Акт IV (XLIX–LVIII)</span>
        </button>
      </div>

      {actTab === 2 && !act2Unlocked && (
        <div className="mb-3 flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-950/20 px-3 py-2 text-[11px] leading-snug text-amber-200/90">
          <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
          <span>
            Внешний Рубеж откроется после победы над Абсолютным Нексусом (18.5). Доступен обзор секторов XIX–XXXVIII.
          </span>
        </div>
      )}

      {actTab === 3 && !act3Unlocked && (
        <div className="mb-3 flex items-start gap-2 rounded-xl border border-fuchsia-500/35 bg-fuchsia-950/25 px-3 py-2 text-[11px] leading-snug text-fuchsia-200/90">
          <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-fuchsia-300" />
          <span>
            Акт III «За Пределом» откроется после победы над Первоистоком Роя (38.5). Доступен обзор секторов XXXIX–XLVIII.
          </span>
        </div>
      )}

      {actTab === 4 && !act4Unlocked && (
        <div className="mb-3 flex items-start gap-2 rounded-xl border border-sky-500/35 bg-sky-950/25 px-3 py-2 text-[11px] leading-snug text-sky-200/90">
          <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-300" />
          <span>
            Акт IV «Звёздная Бездна» откроется после победы над Абсолютом За Пределом (48.5). Доступен обзор секторов XLIX–LVIII.
          </span>
        </div>
      )}

      {/* Quick Sector Jump Bar */}
      <div className="mb-4 flex gap-1 overflow-x-auto pb-1">
        {visibleSectors.map((s) => {
          const firstMission = MISSIONS.find((m) => m.sectorId === s.id);
          const unlocked = Boolean(firstMission && firstMission.index <= progress.unlockedMissionIndex);
          const cleared = progress.clearedSectors.includes(s.id);
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => jumpToSector(s.id)}
              className={`shrink-0 rounded-md border px-2 py-1 font-mono-num text-[10px] font-bold transition-colors whitespace-nowrap ${
                cleared
                  ? 'border-teal-500/45 bg-teal-500/12 text-teal-200'
                  : unlocked
                    ? 'border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-500'
                    : 'border-slate-800/60 bg-slate-950/60 text-slate-500'
              }`}
              style={unlocked && !cleared ? { borderColor: `${s.palette.accentHex}66`, color: s.palette.accentHex } : undefined}
            >
              {s.roman}
            </button>
          );
        })}
      </div>

      {/* Vertical campaign progression */}
      <div className="space-y-6">
        {visibleSectors.map((sector) => {
          const sectorMissions = MISSIONS.filter((m) => m.sectorId === sector.id);
          const sectorUnlocked = sectorMissions[0].index <= progress.unlockedMissionIndex;

          return (
            <section
              key={sector.id}
              ref={(el) => {
                sectorRefs.current[sector.id] = el;
              }}
              className="rounded-xl border border-slate-800/90 bg-slate-900/55 p-3.5"
              style={{
                backgroundImage: `linear-gradient(180deg, ${sector.palette.surfaceTint} 0%, rgba(15,23,42,0.45) 100%)`,
              }}
            >
              {/* Sector header */}
              <div className="mb-3 flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span style={{ color: sector.palette.accentHex }} className="font-semibold">
                      Сектор {sector.roman}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{sector.subtitle}</span>
                  </div>
                  <h3 className="font-display mt-0.5 text-sm font-semibold text-slate-100">
                    {sector.name}
                  </h3>
                </div>
                {!sectorUnlocked && <Lock className="mt-1 h-4 w-4 shrink-0 text-slate-500" />}
              </div>

              {/* Location modifier summary */}
              <div className="mb-3.5 border-y border-slate-800/80 py-2 text-xs leading-relaxed text-slate-300">
                <span className="font-semibold" style={{ color: sector.palette.accentHex }}>
                  {sector.modifierName}:{' '}
                </span>
                <span className="text-slate-400">{sector.modifierDescription}</span>
              </div>

              {/* Vertical connected mission nodes */}
              <div className="relative space-y-2.5">
                {/* Vertical connector line */}
                <div
                  className="pointer-events-none absolute bottom-5 left-[19px] top-5 w-px"
                  style={{ backgroundColor: 'rgba(148, 163, 184, 0.22)' }}
                />

                {sectorMissions.map((mission) => {
                  const unlocked = mission.index <= progress.unlockedMissionIndex;
                  const stars = progress.missionStars[mission.id] || 0;
                  const isCurrent =
                    (mission.index === progress.unlockedMissionIndex && stars === 0) ||
                    mission.id === resolvedFocusId;
                  const isBoss = mission.objectiveType === 'defeat_boss';
                  const trophyWeapon = isBoss ? getWeaponForMission(mission) : undefined;
                  const showTrophyBadge = Boolean(
                    trophyWeapon && !progress.unlockedWeapons.includes(trophyWeapon.id)
                  );

                  return (
                    <button
                      key={mission.id}
                      ref={(el) => {
                        missionRefs.current[mission.id] = el;
                      }}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => onSelectMission(mission)}
                      className={`group relative flex w-full items-center gap-3 rounded-lg border p-2.5 text-left transition-all duration-150 ${
                        unlocked
                          ? isCurrent
                            ? 'border-teal-400/55 bg-slate-900/95 shadow-[0_0_16px_rgba(45,212,191,0.1)] hover:border-teal-300/80 active:scale-[0.99]'
                            : 'border-slate-800/90 bg-slate-950/65 hover:border-slate-600/80 active:scale-[0.99]'
                          : 'cursor-not-allowed border-slate-800/40 bg-slate-950/35 opacity-55'
                      }`}
                    >
                      {/* Geometric mission node indicator */}
                      <div
                        className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border font-mono-num text-xs font-bold"
                        style={{
                          borderColor: unlocked ? sector.palette.accentHex : 'rgba(71,85,105,0.5)',
                          backgroundColor: unlocked
                            ? stars > 0
                              ? `${sector.palette.accentHex}22`
                              : '#0B1220'
                            : '#090D16',
                          color: unlocked ? sector.palette.accentHex : '#64748B',
                        }}
                      >
                        {!unlocked ? (
                          <Lock className="h-3.5 w-3.5" />
                        ) : isBoss && mission.bossIsOmega ? (
                          <Crown className="h-4 w-4 text-amber-300" />
                        ) : isBoss ? (
                          <Skull className="h-4 w-4" />
                        ) : mission.objectiveType === 'collect_crystals' ? (
                          <Sparkles className="h-4 w-4" />
                        ) : mission.objectiveType === 'destroy_shieldbearers' ? (
                          <Shield className="h-4 w-4" />
                        ) : mission.objectiveType === 'destroy_medics' ? (
                          <HeartPulse className="h-4 w-4" />
                        ) : (
                          `${sector.id}.${mission.numberInSector}`
                        )}
                      </div>

                      {/* Mission title & objective */}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-semibold text-slate-100">
                            {mission.name}
                            {mission.id === '18-5' && (
                              <span className="ml-1.5 text-[10px] font-semibold text-amber-300">
                                · Финал Акта I
                              </span>
                            )}
                            {mission.id === '38-5' && (
                              <span className="ml-1.5 text-[10px] font-semibold text-amber-300">
                                · Финал Акта II
                              </span>
                            )}
                            {mission.id === '48-5' && (
                              <span className="ml-1.5 text-[10px] font-semibold text-fuchsia-300">
                                · Финал Акта III
                              </span>
                            )}
                            {mission.id === '58-5' && (
                              <span className="ml-1.5 text-[10px] font-semibold text-sky-300">
                                · Финал Акта IV
                              </span>
                            )}
                            {mission.bossIsOmega &&
                              mission.id !== '38-5' &&
                              mission.id !== '48-5' &&
                              mission.id !== '58-5' && (
                              <span className="ml-1.5 text-[10px] font-semibold text-amber-300">
                                · Омега
                              </span>
                            )}
                          </span>
                          {/* Stars */}
                          <div className="flex shrink-0 items-center gap-0.5">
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
                        <div className="mt-0.5 flex items-center justify-between gap-2 text-xs text-slate-400">
                          <span className="truncate">{mission.objectiveLabel}</span>
                          {unlocked && (
                            <span className="flex shrink-0 items-center gap-1.5 font-mono-num text-[11px]">
                              <span className="flex items-center gap-0.5 text-cyan-300">
                                <Gem className="h-3 w-3" />
                                {stars === 0 ? mission.crystalRewardFirst : mission.crystalRewardReplay}
                              </span>
                              {(mission.alloyReward || 0) > 0 && (
                                <span className="flex items-center gap-0.5 text-amber-300">
                                  <Wrench className="h-2.5 w-2.5" />
                                  {mission.alloyReward}
                                </span>
                              )}
                              {(mission.techDataReward || 0) > 0 && (
                                <span className="flex items-center gap-0.5 text-violet-300">
                                  <Database className="h-2.5 w-2.5" />
                                  {mission.techDataReward}
                                </span>
                              )}
                            </span>
                          )}
                        </div>
                        {showTrophyBadge && trophyWeapon && (
                          <div
                            className="mt-1.5 inline-flex max-w-full items-center gap-1.5 rounded-md border px-2 py-0.5 text-[10.5px] font-semibold"
                            style={{
                              borderColor: `${trophyWeapon.projectileColor}66`,
                              backgroundColor: `${trophyWeapon.projectileColor}18`,
                              color: trophyWeapon.isExotic ? '#FDE047' : '#FCD34D',
                            }}
                          >
                            <Crosshair className="h-3 w-3 shrink-0" style={{ color: trophyWeapon.projectileColor }} />
                            <span className="truncate">
                              Трофей: {trophyWeapon.name}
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
  );
};
