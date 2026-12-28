import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Crosshair,
  Flame,
  Heart,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Star,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { AudioSettingsPanel } from './AudioSettingsPanel';
import { ResourceIcon } from './ResourceIcon';
import { pluralize } from '../utils/pluralize';
import {
  computeDailySprintRank,
  computeReflexStars,
  getReflexLevelConfig,
  MAX_REFLEX_LEVEL,
  ReflexLevelConfig,
  ReflexLevelReward,
} from '../config/reflexMode';
import {
  ReflexEngine,
  ReflexHudSnapshot,
  ReflexRunOutcome,
} from '../engine/reflexEngine';
import { MusicThemeId, ReflexLevelRecord } from '../types/game';
import { OnboardingTipModal } from './OnboardingTipModal';
import {
  OnboardingGuideId,
  shouldShowOnboardingGuide,
} from '../data/onboardingGuides';
import { AdminCombatMiniPanel } from './AdminCombatMiniPanel';
import {
  AdminBattleBuildConfig,
  AdminCombatRuntimeState,
} from '../state/adminSandbox';

export interface ReflexVictoryResult {
  isFirstClear: boolean;
  grantedReward: ReflexLevelReward;
  diamondsGranted: number;
  starsEarned?: number;
  isNewRecord?: boolean;
  dailyRank?: 'S' | 'A' | 'B' | 'C';
}

interface ReflexCombatScreenProps {
  level: number;
  configOverride?: ReflexLevelConfig | null;
  skinId?: string;
  prevRecord?: ReflexLevelRecord;
  muted: boolean;
  musicVolume?: number;
  sfxVolume?: number;
  musicTheme?: MusicThemeId;
  onToggleMute: () => void;
  onChangeMusicVolume?: (volume: number) => void;
  onChangeSfxVolume?: (volume: number) => void;
  onChangeMusicTheme?: (theme: MusicThemeId) => void;
  onVictory: (
    level: number,
    outcome: ReflexRunOutcome,
    config: ReflexLevelConfig
  ) => ReflexVictoryResult;
  onLaunchLevel: (nextLevel: number) => void;
  onExitToMap: () => void;
  adminMode?: boolean;
  adminBattleBuild?: AdminBattleBuildConfig;
}

export const ReflexCombatScreen: React.FC<ReflexCombatScreenProps> = ({
  level,
  configOverride = null,
  skinId = 'default',
  prevRecord,
  muted,
  musicVolume = 0.75,
  sfxVolume = 0.85,
  musicTheme = 'adaptive',
  onToggleMute,
  onChangeMusicVolume,
  onChangeSfxVolume,
  onChangeMusicTheme,
  onVictory,
  onLaunchLevel,
  onExitToMap,
  adminMode = false,
  adminBattleBuild,
}) => {
  const config = useMemo(
    () => configOverride ?? getReflexLevelConfig(level),
    [configOverride, level]
  );
  const arenaRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<ReflexEngine | null>(null);
  const onVictoryRef = useRef(onVictory);
  onVictoryRef.current = onVictory;
  const swipeStartRef = useRef<{ x: number; y: number; rolled: boolean } | null>(null);

  const [runNonce, setRunNonce] = useState(0);
  const [activeGuideId, setActiveGuideId] = useState<OnboardingGuideId | null>(null);
  const [adminRuntime, setAdminRuntime] = useState<AdminCombatRuntimeState>(() => ({
    godMode: Boolean(adminMode && adminBattleBuild?.enabled && adminBattleBuild.startGodMode),
    damageMult: 1,
    timeScale:
      adminMode && adminBattleBuild?.enabled ? adminBattleBuild.startingSpeed : 1,
  }));
  const adminModeRef = useRef(adminMode);
  adminModeRef.current = adminMode;
  const adminBuildRef = useRef(adminBattleBuild);
  adminBuildRef.current = adminBattleBuild;
  const [hud, setHud] = useState<ReflexHudSnapshot>(() => ({
    level: config.level,
    laneCount: config.laneCount,
    trialFormatLabel: config.trialFormatLabel,
    currentWave: 1,
    totalWaves: config.totalWaves,
    waveBannerText:
      config.isBossLevel && config.bossConfig
        ? `БОСС: ${config.bossConfig.name.toUpperCase()}`
        : config.trialFormat === 'daily_sprint'
          ? 'РЕАКЦИЯ ДНЯ · 60С'
          : config.trialFormat === 'expert_8l'
            ? 'ПЕРЕГРУЗКА 8Л'
            : 'ВОЛНА 1',
    kills: 0,
    targetKills: config.targetKills,
    totalEnemiesInLevel: config.targetKills,
    lives: config.maxLives,
    maxLives: config.maxLives,
    combo: 1,
    maxCombo: 1,
    flowMultiplier: 1,
    flowStreak: 0,
    score: 0,
    accuracy: 100,
    chronoRemaining: 0,
    overloadRemaining: 0,
    overloadCharge: 0,
    rollCooldown: 0,
    rollMaxCooldown: 7,
    timeRemaining: config.timeLimitSec ?? null,
    boss:
      config.isBossLevel && config.bossConfig
        ? {
            name: config.bossConfig.name,
            subtitle: config.bossConfig.subtitle,
            hp: config.bossConfig.maxHp,
            maxHp: config.bossConfig.maxHp,
            phase: 1,
            accentColor: config.bossConfig.accentColor,
            coreColor: config.bossConfig.coreColor,
            attackLabel: '',
          }
        : null,
    elapsedTime: 0,
    status: 'playing',
  }));
  const [outcome, setOutcome] = useState<ReflexRunOutcome | null>(null);
  const [victoryReward, setVictoryReward] = useState<ReflexVictoryResult | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = arenaRef.current;
    if (!canvas || !container) return;

    setOutcome(null);
    setVictoryReward(null);

    const engine = new ReflexEngine(
      canvas,
      config,
      {
        onHudUpdate: (snapshot) => setHud(snapshot),
        onFinish: (result) => {
          setOutcome(result);
          if (result.victory) {
            const rewardRes = onVictoryRef.current(config.level, result, config);
            setVictoryReward(rewardRes);
          }
        },
      },
      skinId
    );
    engineRef.current = engine;
    if (adminModeRef.current && adminBuildRef.current?.enabled) {
      if (adminBuildRef.current.startGodMode) engine.setAdminGodMode(true);
      if (adminBuildRef.current.startingSpeed !== 1) {
        engine.setAdminTimeScale(adminBuildRef.current.startingSpeed);
      }
      setAdminRuntime({
        godMode: Boolean(adminBuildRef.current.startGodMode),
        damageMult: 1,
        timeScale: adminBuildRef.current.startingSpeed,
      });
    } else {
      setAdminRuntime({ godMode: false, damageMult: 1, timeScale: 1 });
    }
    engine.resize(container.clientWidth, container.clientHeight);
    engine.start();
    const guideCandidate: OnboardingGuideId = config.isBossLevel ? 'reflex_boss' : 'reflex_polygon';
    if (shouldShowOnboardingGuide(guideCandidate)) {
      setActiveGuideId(guideCandidate);
      engine.setPaused(true);
    } else {
      setActiveGuideId(null);
    }

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          engine.resize(width, height);
        }
      }
    });
    ro.observe(container);

    return () => {
      ro.disconnect();
      engine.destroy();
      engineRef.current = null;
    };
  }, [config, runNonce, skinId]);

  // Keyboard support for desktop testing (1-8, A/D, Arrows, Space/Shift for Roll, Escape)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;
      if (e.key === 'Escape') {
        if (hud.status === 'playing') engine.setPaused(true);
        else if (hud.status === 'paused') engine.setPaused(false);
        return;
      }
      if (hud.status !== 'playing') return;
      if (e.key === ' ' || e.key === 'Shift') {
        e.preventDefault();
        engine.triggerImpulseRoll();
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A' || e.key === 'ф' || e.key === 'Ф') {
        e.preventDefault();
        engine.moveLaneBy(-1);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D' || e.key === 'в' || e.key === 'В') {
        e.preventDefault();
        engine.moveLaneBy(1);
      } else if (e.key >= '1' && e.key <= '8') {
        const idx = Number(e.key) - 1;
        if (idx < config.laneCount) {
          e.preventDefault();
          engine.tapLane(idx);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [config.laneCount, hud.status]);

  const progressPct = Math.min(
    100,
    Math.round((hud.kills / Math.max(1, hud.totalEnemiesInLevel || hud.targetKills)) * 100)
  );

  const handleRestart = () => {
    soundEngine.uiClick();
    setRunNonce((n) => n + 1);
  };

  const earnedStars = outcome
    ? victoryReward?.starsEarned ??
      computeReflexStars({
        victory: outcome.victory,
        livesRemaining: outcome.livesRemaining,
        maxLives: outcome.maxLives,
        accuracy: outcome.accuracy,
      })
    : 1;
  const dailyRank =
    config.trialFormat === 'daily_sprint' && outcome
      ? victoryReward?.dailyRank ?? computeDailySprintRank(outcome.score)
      : null;
  const isSpecial =
    config.trialFormat === 'daily_sprint' || config.trialFormat === 'expert_8l';

  return (
    <div className="relative flex h-[100dvh] max-h-[100dvh] w-full flex-col overflow-hidden bg-[#060c1a] text-slate-100 select-none">
      {/* 1. Compact Top HUD (40x40 Mute & Pause touch targets) */}
      <header className="shrink-0 border-b border-slate-800/90 bg-[#0b1326]/95 px-2.5 pt-2 pb-1.5">
        <div className="flex items-center justify-between gap-1.5">
          {/* Left: Level + Wave/Timer Indicator */}
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/35 bg-cyan-500/15 px-2 py-0.5 text-[11px] font-bold text-cyan-200 whitespace-nowrap">
              <Zap className="h-3 w-3 text-cyan-300" />
              {config.trialFormat === 'daily_sprint'
                ? 'Спринт'
                : config.trialFormat === 'expert_8l'
                  ? '8Л'
                  : `Исп. ${hud.level}`}
            </span>
            <div className="font-mono-num text-xs font-bold text-white whitespace-nowrap">
              {hud.timeRemaining !== null ? (
                <span className="text-amber-300">{Math.ceil(hud.timeRemaining)}с</span>
              ) : hud.boss ? (
                <span className="text-rose-300">БОСС · Ф{hud.boss.phase}</span>
              ) : (
                <>
                  В{hud.currentWave}
                  <span className="text-slate-400">/{hud.totalWaves}</span>
                </>
              )}
            </div>
          </div>

          {/* Center: Combo × Flow / Chrono / Overload */}
          <div className="flex items-center gap-1">
            {hud.overloadRemaining > 0 ? (
              <span className="inline-flex items-center gap-1 rounded-md border border-amber-400/60 bg-amber-500/20 px-1.5 py-0.5 font-mono-num text-[11px] font-extrabold text-amber-200">
                <Zap className="h-3 w-3 shrink-0" />
                <span>×2 {hud.overloadRemaining.toFixed(1)}с</span>
              </span>
            ) : hud.chronoRemaining > 0 ? (
              <span className="inline-flex items-center gap-1 rounded-md border border-sky-400/50 bg-sky-500/20 px-1.5 py-0.5 font-mono-num text-[11px] font-bold text-sky-200">
                <Clock className="h-3 w-3" />
                {hud.chronoRemaining.toFixed(1)}с
              </span>
            ) : (
              <span className="rounded-md border border-slate-700/80 bg-slate-900/90 px-1.5 py-0.5 font-mono-num text-[11px] font-bold text-amber-300">
                ×{hud.combo}
              </span>
            )}
            {hud.flowMultiplier >= 2 && (
              <span className="inline-flex items-center gap-0.5 rounded-md border border-fuchsia-400/50 bg-fuchsia-500/20 px-1.5 py-0.5 font-mono-num text-[11px] font-extrabold text-fuchsia-200">
                <Flame className="h-3 w-3 text-fuchsia-300" />×{hud.flowMultiplier}
              </span>
            )}
          </div>

          {/* Right: Hearts + 40x40 Mute + 40x40 Pause */}
          <div className="flex shrink-0 items-center gap-1">
            <div
              className="flex items-center gap-0.5 rounded-lg border border-slate-800 bg-slate-950/80 px-1.5 py-1.5"
              aria-label={`Жизни: ${hud.lives} из ${hud.maxLives}`}
            >
              {Array.from({ length: hud.maxLives }).map((_, idx) => {
                const alive = idx < hud.lives;
                return (
                  <Heart
                    key={idx}
                    className={`h-3.5 w-3.5 transition-transform ${
                      alive ? 'fill-rose-500 text-rose-400 scale-100' : 'text-slate-700 scale-90'
                    }`}
                  />
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => {
                soundEngine.uiClick();
                onToggleMute();
              }}
              aria-label={muted ? 'Включить звук' : 'Выключить звук'}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.uiClick();
                if (hud.status === 'playing') engineRef.current?.setPaused(true);
                else if (hud.status === 'paused') engineRef.current?.setPaused(false);
              }}
              aria-label="Пауза"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Boss HP Bar or Wave Progress Bar */}
        {hud.boss ? (
          <div className="mt-1.5">
            <div className="mb-0.5 flex items-center justify-between gap-2 text-[11px] font-bold">
              <span className="truncate text-rose-200">
                {hud.boss.name}{' '}
                <span className="font-normal text-slate-400">· {hud.boss.subtitle}</span>
              </span>
              <span className="shrink-0 font-mono-num text-slate-300">
                {hud.boss.hp} / {hud.boss.maxHp}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-900">
              <div
                className="h-full rounded-full transition-all duration-100"
                style={{
                  width: `${Math.max(0, Math.round((hud.boss.hp / Math.max(1, hud.boss.maxHp)) * 100))}%`,
                  backgroundColor: hud.boss.accentColor,
                }}
              />
            </div>
            {hud.boss.attackLabel && (
              <div className="mt-1 flex justify-center">
                <span
                  className={`rounded-md border px-2 py-0.5 text-[11px] font-extrabold tracking-wide ${
                    hud.boss.attackLabel.includes('×2')
                      ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                      : 'border-rose-400/60 bg-rose-500/25 text-rose-100'
                  }`}
                >
                  {hud.boss.attackLabel}
                </span>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-900">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-teal-300 transition-all duration-150"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        )}
      </header>

      {/* 2. Flexible Canvas Arena (tap to shoot + swipe-down for Impulse Roll) */}
      <div
        ref={arenaRef}
        className="relative min-h-0 flex-1 overflow-hidden touch-none"
        onPointerDown={(e) => {
          e.preventDefault();
          swipeStartRef.current = { x: e.clientX, y: e.clientY, rolled: false };
          engineRef.current?.handlePointerDown(e.clientX);
        }}
        onPointerMove={(e) => {
          const st = swipeStartRef.current;
          if (!st || st.rolled) return;
          const dy = e.clientY - st.y;
          const dx = Math.abs(e.clientX - st.x);
          if (dy >= 42 && dy > dx * 1.4) {
            st.rolled = true;
            engineRef.current?.triggerImpulseRoll();
          }
        }}
        onPointerUp={() => {
          swipeStartRef.current = null;
        }}
        onPointerCancel={() => {
          swipeStartRef.current = null;
        }}
      >
        {/* Wave transition banner */}
        {hud.waveBannerText && hud.status === 'playing' && (
          <div className="pointer-events-none absolute inset-x-0 top-1/3 z-20 flex justify-center px-4">
            <div
              className={`rounded-xl border px-5 py-2 text-center font-display text-sm font-extrabold tracking-widest uppercase backdrop-blur-xs shadow-xl ${
                hud.waveBannerText.includes('ФИНАЛЬНЫЙ') || hud.waveBannerText.includes('РАЗЛОМ')
                  ? 'border-rose-400/75 bg-rose-950/75 text-rose-100'
                  : 'border-cyan-400/65 bg-slate-950/75 text-cyan-100'
              }`}
            >
              {hud.waveBannerText}
            </div>
          </div>
        )}
        <canvas ref={canvasRef} className="block h-full w-full" />
      </div>

      {/* 3. Ultra-Compact Safe Bottom Footer with Impulse Roll button (no double safe-area inset) */}
      <footer className="shrink-0 border-t border-slate-800/80 bg-[#091020]/95 px-2.5 py-1.5 text-[11px] text-slate-400">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="truncate font-semibold text-cyan-300/90">
              {hud.trialFormatLabel} · {hud.laneCount}л
            </div>
            <div className="font-mono-num text-[11px] text-slate-400">
              Счёт {hud.score.toLocaleString('ru-RU')} · Точн. {hud.accuracy}%
            </div>
          </div>
          <button
            type="button"
            disabled={hud.rollCooldown > 0 || hud.status !== 'playing'}
            onClick={() => engineRef.current?.triggerImpulseRoll()}
            className={`flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-bold transition-all ${
              hud.rollCooldown <= 0
                ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-100 active:scale-[0.96]'
                : 'border-slate-700/80 bg-slate-900/80 text-slate-500'
            }`}
          >
            <Shield className="h-3.5 w-3.5" />
            <span className="font-mono-num">
              {hud.rollCooldown <= 0 ? 'Кувырок' : `${hud.rollCooldown.toFixed(1)}с`}
            </span>
          </button>
        </div>
      </footer>

      <OnboardingTipModal
        guideId={activeGuideId}
        onClose={() => {
          setActiveGuideId(null);
          engineRef.current?.setPaused(false);
        }}
      />

      {/* Pause Modal */}
      {hud.status === 'paused' && !outcome && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/80 px-4 backdrop-blur-sm">
          <div className="w-full max-w-xs overflow-hidden rounded-3xl border border-white/15 bg-slate-950/92 p-5 text-center shadow-[0_20px_50px_rgba(2,6,23,0.75)] backdrop-blur-md">
            <div className="mx-auto mb-3 h-1 w-12 rounded-full bg-gradient-to-r from-teal-400 to-cyan-400" />
            <h3 className="font-display text-lg font-bold text-white">Пауза</h3>
            <p className="mt-1 text-xs text-slate-400">
              {config.sectorLabel} · {config.laneCount} линий
            </p>
            {onChangeMusicVolume && onChangeSfxVolume && (
              <div className="mt-3">
                <AudioSettingsPanel
                  compact
                  muted={muted}
                  musicVolume={musicVolume}
                  sfxVolume={sfxVolume}
                  musicTheme={musicTheme}
                  onToggleMute={onToggleMute}
                  onChangeMusicVolume={onChangeMusicVolume}
                  onChangeSfxVolume={onChangeSfxVolume}
                  onChangeMusicTheme={onChangeMusicTheme}
                />
              </div>
            )}
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  soundEngine.uiClick();
                  engineRef.current?.setPaused(false);
                }}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-cyan-400 py-2.5 text-sm font-bold text-slate-950"
              >
                <Play className="h-4 w-4 fill-slate-950" />
                Продолжить
              </button>
              <button
                type="button"
                onClick={handleRestart}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 py-2.5 text-sm font-semibold text-slate-200"
              >
                <RotateCcw className="h-4 w-4" />
                Начать заново
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.uiClick();
                  onExitToMap();
                }}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-800 bg-slate-950 py-2.5 text-sm font-semibold text-slate-400"
              >
                <ArrowLeft className="h-4 w-4" />
                На карту
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Victory / Defeat Results Overlay */}
      {outcome && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/85 px-4 backdrop-blur-sm">
          <div
            className={`w-full max-w-sm overflow-hidden rounded-3xl border p-5 shadow-[0_20px_50px_rgba(2,6,23,0.75)] backdrop-blur-md ${
              outcome.victory
                ? 'border-teal-400/45 bg-gradient-to-b from-[#0f2438]/95 to-slate-950/95'
                : 'border-rose-500/40 bg-gradient-to-b from-[#23101d]/95 to-slate-950/95'
            }`}
          >
            <div
              className={`mx-auto mb-3 h-1 w-14 rounded-full bg-gradient-to-r ${
                outcome.victory ? 'from-teal-400 to-cyan-400' : 'from-rose-500 to-amber-400'
              }`}
            />
            <div className="text-center">
              <div
                className={`mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border ${
                  outcome.victory
                    ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-300'
                    : 'border-rose-500/50 bg-rose-500/20 text-rose-300'
                }`}
              >
                {outcome.victory ? (
                  <Trophy className="h-6 w-6" />
                ) : (
                  <Crosshair className="h-6 w-6" />
                )}
              </div>
              <h3 className="font-display mt-2.5 text-xl font-extrabold text-white">
                {outcome.victory
                  ? config.trialFormat === 'daily_sprint'
                    ? `Спринт завершён! Ранг ${dailyRank}`
                    : config.trialFormat === 'expert_8l'
                      ? 'Перегрузка 8Л пройдена!'
                      : `Испытание ${outcome.level} пройдено!`
                  : 'Испытание провалено'}
              </h3>

              {/* Stars row on Victory */}
              {outcome.victory && !isSpecial && (
                <div className="mt-1.5 flex items-center justify-center gap-1.5">
                  {[1, 2, 3].map((s) => (
                    <Star
                      key={s}
                      className={`h-5 w-5 ${
                        s <= earnedStars
                          ? 'fill-amber-400 text-amber-300'
                          : 'text-slate-700'
                      }`}
                    />
                  ))}
                </div>
              )}

              <p className="mt-1 text-xs text-slate-400">
                {outcome.victory
                  ? `${config.laneCount} линий · Время: ${outcome.elapsedTime.toFixed(1)}с · Счёт: ${outcome.score.toLocaleString('ru-RU')}`
                  : `Уничтожено ${outcome.kills} из ${outcome.targetKills} целей`}
              </p>
              {outcome.victory && (victoryReward?.isNewRecord || prevRecord) && !isSpecial && (
                <div className="mt-1 text-[11px] font-semibold text-amber-300">
                  {victoryReward?.isNewRecord
                    ? 'Новый личный рекорд!'
                    : prevRecord
                      ? `Личный рекорд: ${prevRecord.bestScore.toLocaleString('ru-RU')}`
                      : null}
                </div>
              )}
            </div>

            {/* Key Stats */}
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2">
                <div className="text-[11px] text-slate-400">Точность</div>
                <div className="font-mono-num mt-0.5 text-base font-bold text-cyan-300">
                  {outcome.accuracy}%
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2">
                <div className="text-[11px] text-slate-400">Макс. комбо</div>
                <div className="font-mono-num mt-0.5 text-base font-bold text-amber-300">
                  ×{outcome.maxCombo}
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2">
                <div className="text-[11px] text-slate-400">Жизни</div>
                <div className="font-mono-num mt-0.5 inline-flex items-center justify-center gap-1 text-base font-bold text-rose-300">
                  <span>
                    {outcome.livesRemaining}/{outcome.maxLives}
                  </span>
                  <Heart className="h-3.5 w-3.5 fill-rose-500 text-rose-400" />
                </div>
              </div>
            </div>

            {/* Victory Rewards Block */}
            {outcome.victory && victoryReward && (
              <div className="mt-3.5 rounded-xl border border-slate-800 bg-slate-950/75 p-3">
                {victoryReward.isFirstClear ||
                victoryReward.diamondsGranted > 0 ||
                victoryReward.grantedReward.crystals > 0 ||
                victoryReward.grantedReward.alloy > 0 ? (
                  <>
                    <div className="mb-2 text-center text-[11px] font-bold tracking-wide text-teal-300 uppercase">
                      Полученные награды
                    </div>
                    {victoryReward.diamondsGranted > 0 && (
                      <div className="mb-2 flex items-center justify-center gap-1.5 rounded-xl border border-sky-300/60 bg-sky-500/20 py-2 font-mono-num text-base font-extrabold text-white tabular-nums">
                        <ResourceIcon type="diamonds" size={16} />
                        <span>
                          +{victoryReward.diamondsGranted}{' '}
                          {pluralize(victoryReward.diamondsGranted, [
                            'Алмаз',
                            'Алмаза',
                            'Алмазов',
                          ])}
                          {!config.trialFormat || config.trialFormat === 'standard'
                            ? config.isDiamondMilestone
                              ? ' (Юбилей!)'
                              : ''
                            : ''}
                        </span>
                      </div>
                    )}
                    <div className="flex flex-wrap justify-center gap-1.5 text-[11px] font-semibold tabular-nums">
                      {victoryReward.grantedReward.alloy > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-amber-400/30 bg-amber-500/10 px-2 py-1 font-mono-num text-amber-300">
                          <ResourceIcon type="alloy" size={12} />+{victoryReward.grantedReward.alloy}
                        </span>
                      )}
                      {victoryReward.grantedReward.crystals > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/30 bg-cyan-500/10 px-2 py-1 font-mono-num text-cyan-300">
                          <ResourceIcon type="crystals" size={12} />+{victoryReward.grantedReward.crystals}
                        </span>
                      )}
                      {victoryReward.grantedReward.plasma > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-purple-400/30 bg-purple-500/10 px-2 py-1 font-mono-num text-purple-300">
                          <ResourceIcon type="plasma" size={12} />+{victoryReward.grantedReward.plasma}
                        </span>
                      )}
                      {victoryReward.grantedReward.nanites > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-2 py-1 font-mono-num text-emerald-300">
                          <ResourceIcon type="nanites" size={12} />+{victoryReward.grantedReward.nanites}
                        </span>
                      )}
                      {victoryReward.grantedReward.techData > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-violet-400/30 bg-violet-500/10 px-2 py-1 font-mono-num text-violet-300">
                          <ResourceIcon type="techData" size={12} />+{victoryReward.grantedReward.techData}
                        </span>
                      )}
                      {victoryReward.grantedReward.swarmCores > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-rose-400/35 bg-rose-500/15 px-2 py-1 font-mono-num text-rose-200">
                          <ResourceIcon type="swarmCores" size={12} />+
                          {victoryReward.grantedReward.swarmCores}{' '}
                          {pluralize(victoryReward.grantedReward.swarmCores, ['Ядро', 'Ядра', 'Ядер'])}
                        </span>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="flex items-center justify-center gap-1.5 py-1 text-xs font-semibold text-emerald-300">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Пройдено · Тренировочный забег</span>
                  </div>
                )}
              </div>
            )}

            {/* Defeat hint */}
            {!outcome.victory && (
              <div className="mt-3 rounded-xl border border-rose-500/20 bg-rose-950/25 px-3 py-2 text-center text-[11px] text-rose-200/90">
                Тапай прямо по полосам, парируй пули в последний момент, используй Кувырок (свайп вниз) и пропускай зелёные ложные цели!
              </div>
            )}

            {/* Action Buttons */}
            <div className="mt-4">
              {outcome.victory ? (
                !isSpecial && outcome.level < MAX_REFLEX_LEVEL ? (
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.uiClick();
                        onExitToMap();
                      }}
                      className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-2 py-3 text-xs font-semibold text-slate-200 transition-transform active:scale-[0.98]"
                    >
                      <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
                      <span>На карту</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.uiClick();
                        onLaunchLevel(outcome.level + 1);
                      }}
                      className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-teal-400 px-2 py-3 text-center text-xs font-extrabold leading-tight text-slate-950 shadow-[0_6px_18px_rgba(34,211,238,0.28)] transition-transform active:scale-[0.98]"
                    >
                      <Play className="h-3.5 w-3.5 shrink-0 fill-slate-950" />
                      <span>Следующее испытание</span>
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={handleRestart}
                      className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-2 py-3 text-xs font-semibold text-slate-200"
                    >
                      <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                      <span>Ещё раз</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.uiClick();
                        onExitToMap();
                      }}
                      className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-teal-400 px-2 py-3 text-xs font-extrabold text-slate-950"
                    >
                      <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
                      <span>На карту</span>
                    </button>
                  </div>
                )
              ) : (
                <div className="flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={handleRestart}
                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 py-3 text-sm font-extrabold text-white transition-transform active:scale-[0.98]"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>
                      {isSpecial ? 'Повторить забег' : `Повторить Испытание ${outcome.level}`}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.uiClick();
                      onExitToMap();
                    }}
                    className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-slate-800 bg-slate-950 py-2.5 text-xs font-semibold text-slate-300 transition-transform active:scale-[0.98]"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>На карту</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {adminMode && !outcome && (
        <AdminCombatMiniPanel
          modeLabel="Полигон Реакции"
          fabTop={10}
          fabRight={104}
          runtime={adminRuntime}
          actions={{
            onToggleGodMode: (next) => {
              setAdminRuntime((prev) => ({ ...prev, godMode: next }));
              engineRef.current?.setAdminGodMode(next);
            },
            onSetDamageMult: (mult) => {
              setAdminRuntime((prev) => ({ ...prev, damageMult: mult }));
              engineRef.current?.setAdminDamageMult(mult);
            },
            onSetTimeScale: (scale) => {
              setAdminRuntime((prev) => ({ ...prev, timeScale: scale }));
              engineRef.current?.setAdminTimeScale(scale);
            },
            onFullCharge: () => engineRef.current?.adminFullCharge(),
            onKillAllEnemies: () => engineRef.current?.adminKillAllEnemies(),
            onSkipWave: () => engineRef.current?.adminSkipWave(),
            onInstantWin: () => engineRef.current?.adminForceFinish(true),
            onInstantLose: () => engineRef.current?.adminForceFinish(false),
            onPauseChange: (p) => engineRef.current?.setPaused(p),
          }}
        />
      )}
    </div>
  );
};
