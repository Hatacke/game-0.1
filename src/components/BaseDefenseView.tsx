import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Crosshair,
  Crown,
  FastForward,
  Flame,
  Heart,
  LogOut,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Skull,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { ResourceIcon } from './ResourceIcon';
import {
  BaseDefenseActionEngine,
  BaseDefenseActionHud,
} from '../game/BaseDefenseActionEngine';
import {
  getBaseDefenseUltById,
  getUnlockedBaseDefenseUlts,
  resolveSelectedBaseDefenseUlt,
} from '../data/baseDefenseUlts';
import { BaseDefenseOutcome, PlayerProgress } from '../types/game';
import { OnboardingTipModal } from './OnboardingTipModal';
import { IskraAvatar } from './IskraAvatar';
import {
  OnboardingGuideId,
  shouldShowOnboardingGuide,
} from '../data/onboardingGuides';
import { AdminCombatMiniPanel } from './AdminCombatMiniPanel';
import { AudioSettingsPanel } from './AudioSettingsPanel';
import { MusicThemeId } from '../types/game';
import {
  AdminBattleBuildConfig,
  AdminCombatRuntimeState,
  applyAdminBattleBuildToProgress,
} from '../state/adminSandbox';

interface BaseDefenseViewProps {
  progress: PlayerProgress;
  muted: boolean;
  musicVolume?: number;
  sfxVolume?: number;
  musicTheme?: MusicThemeId;
  onToggleMute: () => void;
  onChangeMusicVolume?: (volume: number) => void;
  onChangeSfxVolume?: (volume: number) => void;
  onChangeMusicTheme?: (theme: MusicThemeId) => void;
  onComplete: (outcome: BaseDefenseOutcome) => void;
  onExit: () => void;
  onNextSiege: () => void;
  adminMode?: boolean;
  adminBattleBuild?: AdminBattleBuildConfig;
  storySiegeTutorial?: boolean;
}

export const BaseDefenseView: React.FC<BaseDefenseViewProps> = ({
  progress,
  muted,
  musicVolume = 0.75,
  sfxVolume = 0.85,
  musicTheme = 'adaptive',
  onToggleMute,
  onChangeMusicVolume,
  onChangeSfxVolume,
  onChangeMusicTheme,
  onComplete,
  onExit,
  onNextSiege,
  adminMode = false,
  adminBattleBuild,
  storySiegeTutorial = false,
}) => {
  const arenaWrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<BaseDefenseActionEngine | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  // Virtual joystick state (knob transform driven directly via ref for 0-lag 60fps touch response)
  const joyPadRef = useRef<HTMLDivElement | null>(null);
  const joyKnobRef = useRef<HTMLDivElement | null>(null);
  const joyPointerIdRef = useRef<number | null>(null);
  const [joyActive, setJoyActive] = useState(false);

  // Trap & Bomb swipe-aiming states (independent pointerIds for full multitouch with joystick)
  const trapPointerIdRef = useRef<number | null>(null);
  const trapStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const trapDragRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const [isAimingTrap, setIsAimingTrap] = useState(false);

  const bombPointerIdRef = useRef<number | null>(null);
  const bombStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const bombDragRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const [isAimingBomb, setIsAimingBomb] = useState(false);

  const [paused, setPaused] = useState(false);
  const [activeGuideId, setActiveGuideId] = useState<OnboardingGuideId | null>(() =>
    !storySiegeTutorial && shouldShowOnboardingGuide('base_defense_2d')
      ? 'base_defense_2d'
      : null
  );
  const [siegeTutStep, setSiegeTutStep] = useState<'joy' | 'skills' | 'ult' | 'done'>(() =>
    storySiegeTutorial ? 'joy' : 'done'
  );
  const [siegeDoneToast, setSiegeDoneToast] = useState<string | null>(null);
  const siegeToastTimerRef = useRef<number | null>(null);

  const showSiegeToast = (msg: string) => {
    setSiegeDoneToast(msg);
    if (siegeToastTimerRef.current !== null) {
      window.clearTimeout(siegeToastTimerRef.current);
    }
    siegeToastTimerRef.current = window.setTimeout(() => {
      setSiegeDoneToast(null);
      siegeToastTimerRef.current = null;
    }, 1700);
  };

  useEffect(() => {
    return () => {
      if (siegeToastTimerRef.current !== null) {
        window.clearTimeout(siegeToastTimerRef.current);
      }
    };
  }, []);

  // Step 1 -> 2: advance once player uses joystick
  useEffect(() => {
    if (!storySiegeTutorial || siegeTutStep !== 'joy' || !joyActive) return;
    const t = window.setTimeout(() => {
      setSiegeTutStep('skills');
      showSiegeToast('Джойстик освоен!');
    }, 850);
    return () => window.clearTimeout(t);
  }, [storySiegeTutorial, siegeTutStep, joyActive]);
  const [speedMult, setSpeedMult] = useState<1 | 2>(1);
  const [adminRuntime, setAdminRuntime] = useState<AdminCombatRuntimeState>(() => ({
    godMode: Boolean(adminMode && adminBattleBuild?.enabled && adminBattleBuild.startGodMode),
    damageMult: 1,
    timeScale:
      adminMode && adminBattleBuild?.enabled ? adminBattleBuild.startingSpeed : 1,
  }));
  const [outcome, setOutcome] = useState<BaseDefenseOutcome | null>(null);
  const [hud, setHud] = useState<BaseDefenseActionHud>({
    siegeLevel: progress.base?.siegeLevel || 1,
    waveIndex: 1,
    totalWaves: (progress.base?.siegeLevel || 1) % 5 === 0 ? 4 : 3,
    enemiesRemaining: 0,
    ccHp: 1000,
    ccMaxHp: 1000,
    structuresAlive: 1,
    structuresTotal: 1,
    heroHp: 140,
    heroMaxHp: 140,
    heroShield: 60,
    heroMaxShield: 60,
    heroLives: 3,
    heroMaxLives: 3,
    heroRespawnTimer: 0,
    dashCooldown: 0,
    dashMaxCooldown: 4.5,
    shieldCooldown: 0,
    shieldMaxCooldown: 10.0,
    shieldActiveTimer: 0,
    trapCooldown: 0,
    trapMaxCooldown: 12.0,
    bombCooldown: 0,
    bombMaxCooldown: 10.5,
    overdriveCharge: 0,
    overdriveActiveTimer: 0,
    ultimateId: resolveSelectedBaseDefenseUlt(
      progress.base?.selectedBaseDefenseUlt,
      progress.base?.gridItems?.find((i) => i.defId === 'consumables_workshop')?.level || 0
    ),
    unlockedUltimateIds: getUnlockedBaseDefenseUlts(
      progress.base?.gridItems?.find((i) => i.defId === 'consumables_workshop')?.level || 0
    ).map((u) => u.id),
    ultLabLevel:
      progress.base?.gridItems?.find((i) => i.defId === 'consumables_workshop')?.level || 0,
    ultPhase: 'idle',
    ultAbsorbedBullets: 0,
    boss: null,
    bannerText: '',
    elapsedSec: 0,
  });

  // Step 2 -> 3: advance once player uses any tactical skill (Dash / Shield / Trap / Bomb)
  const anySkillOnCooldown =
    hud.dashCooldown > 0 ||
    hud.shieldCooldown > 0 ||
    hud.trapCooldown > 0 ||
    hud.bombCooldown > 0;
  useEffect(() => {
    if (!storySiegeTutorial || siegeTutStep !== 'skills' || !anySkillOnCooldown) return;
    setSiegeTutStep('ult');
    showSiegeToast('Навык применён! Ульта заряжена!');
    engineRef.current?.adminFullCharge();
  }, [storySiegeTutorial, siegeTutStep, anySkillOnCooldown]);

  // Boot Action Engine & ResizeObserver
  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = arenaWrapperRef.current;
    if (!canvas || !wrapper) return;

    const engineProgress =
      adminMode && adminBattleBuild?.enabled && adminBattleBuild.applyMode === 'override'
        ? applyAdminBattleBuildToProgress(progress, adminBattleBuild)
        : progress;

    const engine = new BaseDefenseActionEngine(
      canvas,
      engineProgress,
      (snap) => setHud(snap),
      (res) => {
        setOutcome(res);
        onCompleteRef.current(res);
      }
    );
    engineRef.current = engine;
    if (adminMode && adminBattleBuild?.enabled) {
      if (adminBattleBuild.startGodMode) engine.setAdminGodMode(true);
      if (adminBattleBuild.startingSpeed !== 1) {
        engine.setAdminTimeScale(adminBattleBuild.startingSpeed);
      }
    }
    engine.resize();
    engine.start();
    if (!storySiegeTutorial && shouldShowOnboardingGuide('base_defense_2d')) {
      engine.setPaused(true);
    }

    const syncSize = () => {
      const rect = wrapper.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        engine.resize(rect.width, rect.height);
      }
    };

    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => syncSize()) : null;
    observer?.observe(wrapper);
    window.addEventListener('resize', syncSize);
    window.visualViewport?.addEventListener('resize', syncSize);

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', syncSize);
      window.visualViewport?.removeEventListener('resize', syncSize);
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  // Desktop keyboard support (WASD / Arrows + Space for Dash + 1-3 for Skills)
  useEffect(() => {
    const keys = new Set<string>();
    const updateDir = () => {
      let dx = 0;
      let dy = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) dx -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) dx += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) dy -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) dy += 1;
      engineRef.current?.setJoystick(dx, dy);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(
          e.code
        )
      ) {
        keys.add(e.code);
        updateDir();
      } else if (e.code === 'Space' || e.code === 'ShiftLeft') {
        e.preventDefault();
        engineRef.current?.triggerDash();
      } else if (e.code === 'Digit1' || e.code === 'KeyQ') {
        engineRef.current?.triggerShield();
      } else if (e.code === 'Digit2' || e.code === 'KeyE') {
        engineRef.current?.throwTrap();
      } else if (e.code === 'Digit4' || e.code === 'KeyF') {
        engineRef.current?.throwBomb();
      } else if (e.code === 'Digit3' || e.code === 'KeyR') {
        engineRef.current?.triggerOverdrive();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (keys.delete(e.code)) {
        updateDir();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  const handleTogglePause = () => {
    soundEngine.uiClick();
    const next = !paused;
    setPaused(next);
    engineRef.current?.setPaused(next);
  };

  const handleToggleSpeed = () => {
    soundEngine.uiClick();
    const next: 1 | 2 = speedMult === 1 ? 2 : 1;
    setSpeedMult(next);
    engineRef.current?.setSpeed(next);
  };

  // Virtual Joystick pointer handlers (strict pointerId isolation for true 2-finger multitouch)
  // Uses fixed pad center + direct DOM transform (no React re-render per move) for instant 0ms response
  const setJoyKnobTransform = (x: number, y: number) => {
    if (joyKnobRef.current) {
      joyKnobRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    }
  };

  const updateJoystickFromClient = (clientX: number, clientY: number) => {
    const pad = joyPadRef.current;
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.42;
    const rawDx = clientX - cx;
    const rawDy = clientY - cy;
    const dist = Math.hypot(rawDx, rawDy);
    // Minimal 2px deadzone for immediate twitch-dodging
    if (dist < 2) {
      setJoyKnobTransform(0, 0);
      engineRef.current?.setJoystick(0, 0);
      return;
    }
    const clampedDist = Math.min(maxR, dist);
    const nx = rawDx / dist;
    const ny = rawDy / dist;
    // Reach 100% speed at 45% ring tilt for crisp, ultra-fast dodging
    const ratio = maxR > 0 ? Math.min(1, clampedDist / (maxR * 0.45)) : 0;
    setJoyKnobTransform(nx * clampedDist, ny * clampedDist);
    engineRef.current?.setJoystick(nx * ratio, ny * ratio);
  };

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerIdRef.current !== null && joyPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    joyPointerIdRef.current = e.pointerId;
    setJoyActive(true);
    updateJoystickFromClient(e.clientX, e.clientY);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateJoystickFromClient(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
    joyPointerIdRef.current = null;
    setJoyActive(false);
    setJoyKnobTransform(0, 0);
    engineRef.current?.setJoystick(0, 0);
  };

  const heroHpPct = Math.max(0, Math.min(100, (hud.heroHp / Math.max(1, hud.heroMaxHp)) * 100));
  const heroShPct = Math.max(0, Math.min(100, (hud.heroShield / Math.max(1, hud.heroMaxShield)) * 100));
  const ccPct = Math.max(0, Math.min(100, (hud.ccHp / Math.max(1, hud.ccMaxHp)) * 100));
  const dashReady = hud.dashCooldown <= 0 && hud.heroRespawnTimer <= 0;
  const shieldReady = hud.shieldCooldown <= 0 && hud.heroRespawnTimer <= 0;
  const trapReady = hud.trapCooldown <= 0 && hud.heroRespawnTimer <= 0;
  const bombReady = hud.bombCooldown <= 0 && hud.heroRespawnTimer <= 0;
  const overdriveReady = hud.overdriveCharge >= 100 && hud.overdriveActiveTimer <= 0;

  const handleBombDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!bombReady) return;
    if (bombPointerIdRef.current !== null && bombPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    bombPointerIdRef.current = e.pointerId;
    bombStartRef.current = { x: e.clientX, y: e.clientY };
    bombDragRef.current = { dx: 0, dy: 0 };
    setIsAimingBomb(true);
    engineRef.current?.setBombAim(true, 0, 0, 0.6);
  };

  const handleBombMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (bombPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    const dx = e.clientX - bombStartRef.current.x;
    const dy = e.clientY - bombStartRef.current.y;
    bombDragRef.current = { dx, dy };
    const dist = Math.hypot(dx, dy);
    if (dist >= 12) {
      engineRef.current?.setBombAim(true, dx / dist, dy / dist, Math.min(1, dist / 82));
    } else {
      engineRef.current?.setBombAim(true, 0, 0, 0.6);
    }
  };

  const handleBombUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (bombPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
    const { dx, dy } = bombDragRef.current;
    const dist = Math.hypot(dx, dy);
    bombPointerIdRef.current = null;
    setIsAimingBomb(false);
    if (dist >= 12) {
      engineRef.current?.throwBomb(dx / dist, dy / dist, Math.min(1, dist / 82));
    } else {
      engineRef.current?.throwBomb();
    }
  };

  // Trap swipe-aiming handlers (strict pointerId isolation)
  const handleTrapDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!trapReady) return;
    if (trapPointerIdRef.current !== null && trapPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    trapPointerIdRef.current = e.pointerId;
    trapStartRef.current = { x: e.clientX, y: e.clientY };
    trapDragRef.current = { dx: 0, dy: 0 };
    setIsAimingTrap(true);
    engineRef.current?.setTrapAim(true, 0, 0, 0.55);
  };

  const handleTrapMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (trapPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    const dx = e.clientX - trapStartRef.current.x;
    const dy = e.clientY - trapStartRef.current.y;
    trapDragRef.current = { dx, dy };
    const dist = Math.hypot(dx, dy);
    const maxSwipe = 82;
    if (dist >= 12) {
      engineRef.current?.setTrapAim(true, dx / dist, dy / dist, Math.min(1, dist / maxSwipe));
    } else {
      engineRef.current?.setTrapAim(true, 0, 0, 0.55);
    }
  };

  const handleTrapUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (trapPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
    const { dx, dy } = trapDragRef.current;
    const dist = Math.hypot(dx, dy);
    trapPointerIdRef.current = null;
    setIsAimingTrap(false);
    if (dist >= 12) {
      engineRef.current?.throwTrap(dx / dist, dy / dist, Math.min(1, dist / 82));
    } else {
      // Quick tap: throw straight ahead
      engineRef.current?.throwTrap();
    }
  };

  return (
    <div className="fixed inset-0 z-40 mx-auto flex w-full max-w-[430px] flex-col overflow-hidden bg-[#070B14]">
      {/* ==================== TOP HUD ==================== */}
      <header className="z-20 shrink-0 w-full border-b border-slate-800/90 bg-[#0B1220]/95 px-2 pb-1.5 pt-[max(6px,env(safe-area-inset-top))]">
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex min-w-0 items-center gap-1">
            <span className="rounded border border-teal-400/40 bg-teal-500/15 px-1.5 py-0.5 font-mono-num text-[11px] font-bold text-teal-200 whitespace-nowrap">
              Осада {hud.siegeLevel}
            </span>
            <span className="font-mono-num text-[11px] font-semibold text-slate-200 whitespace-nowrap">
              В{hud.waveIndex}/{hud.totalWaves}
            </span>
            <span className="font-mono-num text-[11px] text-rose-300 whitespace-nowrap">
              · {hud.enemiesRemaining}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {(() => {
              const effectiveSpeed =
                adminMode && adminRuntime.timeScale !== 1 ? adminRuntime.timeScale : speedMult;
              return (
                <button
                  type="button"
                  onClick={handleToggleSpeed}
                  className={`flex h-10 min-w-[40px] items-center justify-center gap-0.5 rounded-lg border px-1.5 font-mono-num text-[11px] font-bold ${
                    effectiveSpeed > 1
                      ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                      : effectiveSpeed < 1
                        ? 'border-fuchsia-400/65 bg-fuchsia-500/20 text-fuchsia-200'
                        : 'border-slate-700 bg-slate-900 text-slate-300'
                  }`}
                >
                  <FastForward className="h-3.5 w-3.5" />
                  <span>×{effectiveSpeed}</span>
                </button>
              );
            })()}
            <button
              type="button"
              onClick={onToggleMute}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-300"
              aria-label={muted ? 'Включить звук' : 'Выключить звук'}
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={handleTogglePause}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-300"
              aria-label="Пауза"
            >
              {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={onExit}
              className="ml-1.5 flex h-10 w-10 items-center justify-center rounded-lg border border-rose-500/45 bg-rose-950/60 text-rose-300"
              aria-label="Выход"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Row 2: Hero HP/Shield/Lives vs Command Center HP */}
        <div className="mt-1.5 grid grid-cols-2 gap-2">
          {/* Hero Vitality */}
          <div className="rounded-lg border border-slate-800 bg-slate-950/80 px-2 py-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-sky-200">Герой</span>
              <div className="flex items-center gap-0.5">
                {Array.from({ length: hud.heroMaxLives }).map((_, i) => (
                  <Heart
                    key={i}
                    className={`h-3 w-3 ${
                      i < hud.heroLives
                        ? 'fill-rose-500 text-rose-400'
                        : 'text-slate-700'
                    }`}
                  />
                ))}
              </div>
            </div>
            {hud.heroRespawnTimer > 0 ? (
              <div className="mt-1 font-mono-num text-[11px] font-bold text-amber-300">
                Возрождение: {hud.heroRespawnTimer.toFixed(1)}с
              </div>
            ) : (
              <div className="mt-1 space-y-0.5">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-emerald-400 transition-all duration-75"
                    style={{ width: `${heroHpPct}%` }}
                  />
                </div>
                <div className="h-1 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-sky-400 transition-all duration-75"
                    style={{ width: `${heroShPct}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Command Center Vitality */}
          <div className="rounded-lg border border-slate-800 bg-slate-950/80 px-2 py-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-teal-200">Штаб</span>
              <span className="font-mono-num text-[11px] text-slate-300">
                {hud.ccHp}/{hud.ccMaxHp}
              </span>
            </div>
            <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full transition-all duration-100 ${
                  ccPct > 50 ? 'bg-teal-400' : ccPct > 25 ? 'bg-amber-400' : 'bg-rose-500'
                }`}
                style={{ width: `${ccPct}%` }}
              />
            </div>
            <div className="mt-0.5 flex items-center justify-between text-[11px] text-slate-400">
              <span className={hud.structuresAlive < hud.structuresTotal ? 'font-semibold text-amber-300' : ''}>
                Укрытия: {hud.structuresAlive}/{hud.structuresTotal}
              </span>
              <span>Автоогонь</span>
            </div>
          </div>
        </div>

        {/* Boss or Mini-Boss HP bar (distinct amber Mini-Boss badge vs crimson Boss bar) */}
        {hud.boss && (
          <div
            className={`mt-1.5 rounded-md border px-2 py-1 ${
              hud.boss.isMiniBoss
                ? 'border-amber-500/55 bg-amber-950/45'
                : 'border-rose-500/50 bg-rose-950/40'
            }`}
          >
            <div
              className={`flex items-center justify-between gap-2 text-[11px] font-bold ${
                hud.boss.isMiniBoss ? 'text-amber-200' : 'text-rose-200'
              }`}
            >
              <span className="flex min-w-0 items-center gap-1.5 truncate">
                {hud.boss.isMiniBoss ? (
                  <span className="shrink-0 rounded border border-amber-400/55 bg-amber-500/20 px-1.5 py-px text-[11px] font-extrabold text-amber-200">
                    МИНИ-БОСС
                  </span>
                ) : (
                  <Skull className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                )}
                <span className="truncate">{hud.boss.name}</span>
                {hud.boss.ultTelegraphing && hud.boss.ultName && (
                  <span className="shrink-0 animate-pulse rounded bg-amber-400/20 px-1.5 py-px text-[11px] text-amber-200">
                    {hud.boss.ultName}
                  </span>
                )}
              </span>
              <span className="shrink-0 font-mono-num">
                {hud.boss.hp}/{hud.boss.maxHp}
              </span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-900">
              <div
                className={`h-full bg-gradient-to-r ${
                  hud.boss.isMiniBoss
                    ? 'from-amber-500 to-yellow-400'
                    : 'from-rose-500 to-fuchsia-400'
                }`}
                style={{ width: `${Math.max(0, (hud.boss.hp / Math.max(1, hud.boss.maxHp)) * 100)}%` }}
              />
            </div>
          </div>
        )}
      </header>

      {/* ==================== FULL-SCREEN ACTION ARENA CANVAS + FLOATING CONTROLS ==================== */}
      <div
        ref={arenaWrapperRef}
        className="relative flex-1 min-h-0 w-full overflow-hidden select-none"
      >
        <canvas
          ref={canvasRef}
          className="absolute inset-0 block h-full w-full touch-none select-none"
        />

        {/* Interactive Story Tutorial Banners inside Base Defense */}
        {storySiegeTutorial && !outcome && siegeDoneToast && (
          <div className="pointer-events-none absolute inset-x-3 top-3 z-25 flex justify-center">
            <div className="story-holo-pop flex items-center gap-2 rounded-full border border-emerald-400/75 bg-emerald-950/92 px-3.5 py-1.5 text-xs font-bold text-emerald-200 shadow-xl">
              <Check className="h-3.5 w-3.5 text-emerald-300" />
              <span>{siegeDoneToast}</span>
            </div>
          </div>
        )}

        {storySiegeTutorial && !outcome && !siegeDoneToast && siegeTutStep !== 'done' && (() => {
          const title =
            siegeTutStep === 'joy'
              ? 'ИСКРА · УПРАВЛЕНИЕ ЭКЗОКОСТЮМОМ'
              : siegeTutStep === 'skills'
                ? 'ИСКРА · ТАКТИЧЕСКИЕ НАВЫКИ'
                : 'ИСКРА · БОЕВАЯ УЛЬТА';
          const text =
            siegeTutStep === 'joy'
              ? 'Двигай джойстиком слева! Герой автоматически ведёт огонь по ближайшим целям.'
              : siegeTutStep === 'skills'
                ? 'Примени любой навык справа: Рывок, Щит, Ловушку (свайп) или Бомбу (свайп)!'
                : 'Ульта заряжена на 100%! Нажми золотую кнопку Ульты справа для мощного удара!';
          return (
            <div
              key={siegeTutStep}
              className="story-holo-pop pointer-events-none absolute inset-x-3 top-3 z-25 flex items-center gap-2.5 overflow-hidden rounded-xl border border-teal-400/75 bg-[#081222]/94 px-3 py-2 shadow-2xl"
            >
              <div
                aria-hidden="true"
                className="story-scan-sweep pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-teal-300/25 to-transparent"
              />
              <IskraAvatar size={30} mood="calm" className="relative z-10 shrink-0" />
              <div className="relative z-10 min-w-0">
                <div className="font-mono-num text-[11px] font-bold tracking-wider text-teal-300">
                  {title}
                </div>
                <p className="mt-0.5 text-[11px] leading-snug text-slate-100">{text}</p>
              </div>
            </div>
          );
        })()}

        {/* Floating Translucent Controls directly over lower map (zero backdrop-blur for stable 60fps on Android) */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-end justify-between gap-2 px-3 pb-[max(44px,calc(env(safe-area-inset-bottom,0px)+36px))]">
          {/* Left: Dynamic Translucent Virtual Joystick */}
          <div
            ref={joyPadRef}
            onPointerDown={handleJoyDown}
            onPointerMove={handleJoyMove}
            onPointerUp={handleJoyUp}
            onPointerCancel={handleJoyUp}
            className={`pointer-events-auto relative flex h-36 w-36 shrink-0 items-center justify-center rounded-full border bg-slate-950/55 touch-none select-none ${
              storySiegeTutorial && siegeTutStep === 'joy'
                ? 'border-teal-300 ring-2 ring-teal-300 shadow-[0_0_24px_rgba(45,212,191,0.55)]'
                : 'border-white/15'
            }`}
          >
            {storySiegeTutorial && siegeTutStep === 'joy' && (
              <>
                <div
                  aria-hidden="true"
                  className="story-sonar-ring pointer-events-none absolute -inset-1.5 rounded-full border-2 border-teal-300"
                />
                <div className="story-pointer-down pointer-events-none absolute -top-10 left-1/2 z-30 flex flex-col items-center">
                  <span className="rounded-full border border-teal-100 bg-teal-400 px-2.5 py-0.5 font-mono-num text-[11px] font-extrabold tracking-wider text-slate-950 uppercase shadow-lg whitespace-nowrap">
                    ДВИГАЙ
                  </span>
                  <ChevronDown className="h-4 w-4 -mt-1 text-teal-300" />
                </div>
              </>
            )}
            <div className="pointer-events-none absolute inset-4 rounded-full border border-dashed border-white/15" />
            <div
              ref={joyKnobRef}
              className={`pointer-events-none flex h-14 w-14 items-center justify-center rounded-full border-2 transition-colors will-change-transform ${
                joyActive
                  ? 'border-sky-200 bg-sky-500/75 shadow-[0_0_16px_rgba(56,189,248,0.55)]'
                  : 'border-slate-300/60 bg-slate-800/75'
              }`}
              style={{
                transform: 'translate3d(0px, 0px, 0)',
              }}
            >
              <div className="h-3.5 w-3.5 rounded-full bg-white/80" />
            </div>
          </div>

          {/* Right: Ultimate Bar + 2×2 Tactical Skills (Dash, Shield, Trap, Bomb) */}
          <div className="pointer-events-auto flex shrink-0 flex-col items-end gap-1.5">
            {/* Compact Ultimate Trigger + Switcher (cycles only unlocked Ults) */}
            <div className="relative flex items-center gap-1.5">
              {storySiegeTutorial && siegeTutStep === 'ult' && overdriveReady && (
                <div className="story-pointer-down pointer-events-none absolute -top-9 right-2 z-30 flex flex-col items-center">
                  <span className="rounded-full border border-amber-100 bg-amber-400 px-2.5 py-0.5 font-mono-num text-[11px] font-extrabold tracking-wider text-slate-950 uppercase shadow-lg whitespace-nowrap">
                    ЖМИ УЛЬТУ
                  </span>
                  <ChevronDown className="h-4 w-4 -mt-1 text-amber-300" />
                </div>
              )}
              {(() => {
                const activeUlt = getBaseDefenseUltById(hud.ultimateId);
                const canCycle = hud.unlockedUltimateIds.length > 1 && hud.ultPhase === 'idle';
                return (
                  <button
                    type="button"
                    disabled={!canCycle}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      if (!canCycle) return;
                      soundEngine.uiClick();
                      engineRef.current?.cycleUltimate();
                    }}
                    className={`flex h-10 items-center justify-center rounded-lg border border-white/15 bg-slate-950/80 px-2.5 text-[11px] font-bold ${
                      canCycle ? 'active:scale-95' : 'opacity-90 cursor-default'
                    }`}
                    style={{ color: activeUlt.color }}
                  >
                    {activeUlt.shortName}
                    {canCycle ? ' ↻' : ''}
                  </button>
                );
              })()}
              <button
                type="button"
                disabled={!overdriveReady}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  if (overdriveReady) {
                    engineRef.current?.triggerOverdrive();
                    if (storySiegeTutorial && siegeTutStep === 'ult') {
                      setSiegeTutStep('done');
                      showSiegeToast('Ульта применена! Удержи Штаб!');
                    }
                  }
                }}
                className={`relative flex h-11 min-w-[82px] touch-none select-none items-center justify-center gap-1 rounded-xl border px-2.5 font-mono-num text-[11px] font-extrabold transition-all active:scale-95 ${
                  overdriveReady
                    ? storySiegeTutorial && siegeTutStep === 'ult'
                      ? 'border-amber-100 bg-amber-400 text-slate-950 ring-2 ring-amber-300 animate-pulse'
                      : 'border-amber-300 bg-amber-400/95 text-slate-950'
                    : hud.overdriveActiveTimer > 0 || hud.ultPhase !== 'idle'
                      ? 'border-purple-400/80 bg-purple-900/75 text-purple-100'
                      : 'border-white/15 bg-slate-950/80 text-slate-300'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>
                  {hud.ultPhase === 'charge'
                    ? 'ЗАРЯД'
                    : hud.ultPhase === 'cooldown_vent'
                      ? 'ПАР'
                      : hud.overdriveActiveTimer > 0
                        ? `${hud.overdriveActiveTimer.toFixed(1)}с`
                        : `${hud.overdriveCharge}%`}
                </span>
              </button>
            </div>

            {/* 2×2 Translucent Skills Grid: Dash, Shield, Trap (swipe), Bomb (swipe) */}
            <div
              className={`relative grid grid-cols-2 gap-1.5 rounded-2xl ${
                storySiegeTutorial && siegeTutStep === 'skills'
                  ? 'p-1 ring-2 ring-amber-300 shadow-[0_0_20px_rgba(251,191,36,0.45)]'
                  : ''
              }`}
            >
              {storySiegeTutorial && siegeTutStep === 'skills' && (
                <div className="story-pointer-down pointer-events-none absolute -top-9 left-1/2 z-30 flex flex-col items-center">
                  <span className="rounded-full border border-amber-100 bg-amber-400 px-2.5 py-0.5 font-mono-num text-[11px] font-extrabold tracking-wider text-slate-950 uppercase shadow-lg whitespace-nowrap">
                    НАВЫКИ
                  </span>
                  <ChevronDown className="h-4 w-4 -mt-1 text-amber-300" />
                </div>
              )}
              {/* 1. Dash */}
              <button
                type="button"
                disabled={!dashReady}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  if (dashReady) engineRef.current?.triggerDash();
                }}
                className={`relative flex h-14 w-[72px] touch-none select-none flex-col items-center justify-center overflow-hidden rounded-2xl border font-bold transition-all active:scale-95 ${
                  dashReady
                    ? 'border-sky-300/80 bg-sky-500/85 text-slate-950'
                    : 'border-white/10 bg-slate-950/80 text-slate-400'
                }`}
              >
                {!dashReady && hud.dashCooldown > 0 && (
                  <div
                    className="pointer-events-none absolute inset-x-0 bottom-0 bg-sky-400/25"
                    style={{ height: `${Math.min(100, (hud.dashCooldown / hud.dashMaxCooldown) * 100)}%` }}
                  />
                )}
                <Wind className="h-4 w-4" />
                <span className="font-mono-num text-[11px]">
                  {dashReady ? 'Рывок' : `${hud.dashCooldown.toFixed(1)}с`}
                </span>
              </button>

              {/* 2. Shield */}
              <button
                type="button"
                disabled={!shieldReady}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  if (shieldReady) engineRef.current?.triggerShield();
                }}
                className={`relative flex h-14 w-[72px] touch-none select-none flex-col items-center justify-center overflow-hidden rounded-2xl border font-bold transition-all active:scale-95 ${
                  hud.shieldActiveTimer > 0
                    ? 'border-amber-300 bg-amber-500/50 text-amber-100'
                    : shieldReady
                      ? 'border-teal-300/80 bg-teal-500/85 text-slate-950'
                      : 'border-white/10 bg-slate-950/80 text-slate-400'
                }`}
              >
                {!shieldReady && hud.shieldCooldown > 0 && (
                  <div
                    className="pointer-events-none absolute inset-x-0 bottom-0 bg-teal-400/25"
                    style={{ height: `${Math.min(100, (hud.shieldCooldown / hud.shieldMaxCooldown) * 100)}%` }}
                  />
                )}
                <Shield className="h-4 w-4" />
                <span className="font-mono-num text-[11px]">
                  {hud.shieldActiveTimer > 0
                    ? `${hud.shieldActiveTimer.toFixed(1)}с`
                    : shieldReady
                      ? 'Щит'
                      : `${hud.shieldCooldown.toFixed(1)}с`}
                </span>
              </button>

              {/* 3. Decoy Trap (swipe 360°) */}
              <button
                type="button"
                disabled={!trapReady}
                onPointerDown={handleTrapDown}
                onPointerMove={handleTrapMove}
                onPointerUp={handleTrapUp}
                onPointerCancel={handleTrapUp}
                className={`relative flex h-14 w-[72px] touch-none select-none flex-col items-center justify-center overflow-hidden rounded-2xl border font-bold transition-all ${
                  isAimingTrap
                    ? 'border-orange-200 bg-orange-500 text-slate-950 scale-105'
                    : trapReady
                      ? 'border-orange-300/80 bg-orange-500/85 text-slate-950'
                      : 'border-white/10 bg-slate-950/80 text-slate-400'
                }`}
              >
                {!trapReady && hud.trapCooldown > 0 && (
                  <div
                    className="pointer-events-none absolute inset-x-0 bottom-0 bg-orange-400/25"
                    style={{ height: `${Math.min(100, (hud.trapCooldown / hud.trapMaxCooldown) * 100)}%` }}
                  />
                )}
                <Crosshair className="h-4 w-4" />
                <span className="font-mono-num text-[11px]">
                  {isAimingTrap ? 'Цель...' : trapReady ? 'Ловушка' : `${hud.trapCooldown.toFixed(1)}с`}
                </span>
              </button>

              {/* 4. AoE Bomb (swipe 360°) */}
              <button
                type="button"
                disabled={!bombReady}
                onPointerDown={handleBombDown}
                onPointerMove={handleBombMove}
                onPointerUp={handleBombUp}
                onPointerCancel={handleBombUp}
                className={`relative flex h-14 w-[72px] touch-none select-none flex-col items-center justify-center overflow-hidden rounded-2xl border font-bold transition-all ${
                  isAimingBomb
                    ? 'border-rose-200 bg-rose-500 text-white scale-105'
                    : bombReady
                      ? 'border-rose-300/85 bg-rose-500/85 text-white'
                      : 'border-white/10 bg-slate-950/80 text-slate-400'
                }`}
              >
                {!bombReady && hud.bombCooldown > 0 && (
                  <div
                    className="pointer-events-none absolute inset-x-0 bottom-0 bg-rose-400/25"
                    style={{ height: `${Math.min(100, (hud.bombCooldown / hud.bombMaxCooldown) * 100)}%` }}
                  />
                )}
                <Flame className="h-4 w-4" />
                <span className="font-mono-num text-[11px]">
                  {isAimingBomb ? 'Цель...' : bombReady ? 'Бомба' : `${hud.bombCooldown.toFixed(1)}с`}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <OnboardingTipModal
        guideId={activeGuideId}
        onClose={() => {
          setActiveGuideId(null);
          if (!paused) {
            engineRef.current?.setPaused(false);
          }
        }}
      />

      {adminMode && !outcome && (
        <AdminCombatMiniPanel
          modeLabel="Оборона базы"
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
            onSpawnBoss: () => engineRef.current?.adminSpawnBoss(),
            onInstantWin: () => engineRef.current?.adminForceFinish(true),
            onInstantLose: () => engineRef.current?.adminForceFinish(false),
            onPauseChange: (p) => {
              if (!paused) engineRef.current?.setPaused(p);
            },
          }}
        />
      )}

      {/* ==================== PAUSE OVERLAY ==================== */}
      {paused && !outcome && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/80 px-4 backdrop-blur-sm">
          <div className="w-full max-w-xs overflow-hidden rounded-3xl border border-white/15 bg-slate-950/92 p-5 text-center shadow-[0_20px_50px_rgba(2,6,23,0.75)] backdrop-blur-md">
            <div className="mx-auto mb-3 h-1 w-12 rounded-full bg-gradient-to-r from-teal-400 to-cyan-400" />
            <div className="font-display text-base font-bold text-slate-100">ПАУЗА</div>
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
                onClick={handleTogglePause}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-400 to-cyan-400 py-2.5 text-xs font-bold text-slate-950 active:scale-95"
              >
                <Play className="h-4 w-4 fill-slate-950" />
                Продолжить бой
              </button>
              <button
                type="button"
                onClick={onExit}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-slate-900 py-2.5 text-xs font-semibold text-slate-200 active:scale-95"
              >
                <LogOut className="h-4 w-4" />
                Вернуться на Базу
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== OUTCOME MODAL ==================== */}
      {outcome && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm">
          <div
            className={`w-full max-w-sm overflow-hidden rounded-3xl border p-5 text-center shadow-[0_20px_50px_rgba(2,6,23,0.75)] backdrop-blur-md ${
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
            <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full border border-slate-700 bg-slate-900">
              {outcome.victory ? (
                <Trophy className="h-6 w-6 text-amber-300" />
              ) : (
                <Shield className="h-6 w-6 text-rose-400" />
              )}
            </div>
            <h2
              className={`font-display text-base font-extrabold ${
                outcome.victory ? 'text-teal-300' : 'text-rose-400'
              }`}
            >
              {outcome.victory ? `ОСАДА ${outcome.siegeLevel} ОТБИТА!` : 'ОБОРОНА ПРОРВАНА'}
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Уничтожено врагов: <strong className="text-slate-200">{outcome.enemiesDefeated}</strong> ·
              Штаб: <strong className="text-slate-200">{outcome.ccHpPercent}%</strong>
            </p>

            {/* Rewards */}
            <div className="mt-3 grid grid-cols-2 gap-1.5 text-left text-xs tabular-nums">
              <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1.5">
                <span className="flex items-center gap-1 text-slate-300">
                  <ResourceIcon type="alloy" size={14} /> Сплав
                </span>
                <span className="font-mono-num font-bold text-amber-200">+{outcome.alloyEarned}</span>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1.5">
                <span className="flex items-center gap-1 text-slate-300">
                  <ResourceIcon type="techData" size={14} /> Техно
                </span>
                <span className="font-mono-num font-bold text-violet-200">+{outcome.techDataEarned}</span>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1.5">
                <span className="flex items-center gap-1 text-slate-300">
                  <ResourceIcon type="nanites" size={14} /> Наниты
                </span>
                <span className="font-mono-num font-bold text-emerald-200">+{outcome.nanitesEarned}</span>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1.5">
                <span className="flex items-center gap-1 text-slate-300">
                  <ResourceIcon type="crystals" size={14} /> Крист.
                </span>
                <span className="font-mono-num font-bold text-cyan-200">+{outcome.crystalsEarned}</span>
              </div>
              {outcome.swarmCoresEarned > 0 && (
                <div className="col-span-2 flex items-center justify-between rounded-lg border border-rose-500/40 bg-rose-950/30 px-2.5 py-1.5">
                  <span className="flex items-center gap-1 text-rose-200">
                    <ResourceIcon type="swarmCores" size={14} /> Ядра Роя
                  </span>
                  <span className="font-mono-num font-bold text-rose-200">
                    +{outcome.swarmCoresEarned}
                  </span>
                </div>
              )}
            </div>

            {storySiegeTutorial && outcome.victory ? (
              <div className="mt-4">
                <button
                  type="button"
                  onClick={onExit}
                  className="flex w-full items-center justify-center rounded-xl bg-gradient-to-r from-teal-400 to-cyan-400 px-2 py-3 text-xs font-extrabold text-slate-950 transition-transform active:scale-[0.98]"
                >
                  На Базу
                </button>
              </div>
            ) : (
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onExit}
                className="flex items-center justify-center rounded-xl border border-slate-700 bg-slate-800 px-2 py-3 text-xs font-semibold text-slate-200 transition-transform active:scale-[0.98]"
              >
                На Базу
              </button>
              <button
                type="button"
                onClick={onNextSiege}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-400 to-cyan-400 px-2 py-3 text-xs font-bold leading-tight text-slate-950 transition-transform active:scale-[0.98]"
              >
                {outcome.victory ? (
                  <span>Следующая Осада</span>
                ) : (
                  <>
                    <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                    <span>Повторить</span>
                  </>
                )}
              </button>
            </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
