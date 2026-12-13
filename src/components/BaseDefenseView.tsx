import React, { useEffect, useRef, useState } from 'react';
import {
  Crown,
  Database,
  FastForward,
  Gem,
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
  Wrench,
  Zap,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { getSkillById } from '../data/campaign';
import {
  BaseDefenseActionEngine,
  BaseDefenseActionHud,
} from '../game/BaseDefenseActionEngine';
import { BaseDefenseOutcome, CombatBoosterId, PlayerProgress, SkillId } from '../types/game';
import { SkillEmblem } from './SkillSelector';

interface BaseDefenseViewProps {
  progress: PlayerProgress;
  activeBoosters?: CombatBoosterId[];
  muted: boolean;
  onToggleMute: () => void;
  onComplete: (outcome: BaseDefenseOutcome) => void;
  onExit: () => void;
  onNextSiege: () => void;
}

export const BaseDefenseView: React.FC<BaseDefenseViewProps> = ({
  progress,
  activeBoosters = [],
  muted,
  onToggleMute,
  onComplete,
  onExit,
  onNextSiege,
}) => {
  const arenaWrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<BaseDefenseActionEngine | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  // Virtual joystick state
  const joyPadRef = useRef<HTMLDivElement | null>(null);
  const joyPointerIdRef = useRef<number | null>(null);
  const [joyKnob, setJoyKnob] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  const [paused, setPaused] = useState(false);
  const [speedMult, setSpeedMult] = useState<1 | 2>(1);
  const [outcome, setOutcome] = useState<BaseDefenseOutcome | null>(null);
  const [hud, setHud] = useState<BaseDefenseActionHud>({
    siegeLevel: progress.base?.siegeLevel || 1,
    waveIndex: 1,
    totalWaves: (progress.base?.siegeLevel || 1) % 3 === 0 ? 4 : 3,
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
    dashMaxCooldown: 2.0,
    overdriveCharge: 0,
    overdriveActiveTimer: 0,
    skills: [],
    boss: null,
    bannerText: '',
    elapsedSec: 0,
  });

  // Boot Action Engine & ResizeObserver
  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = arenaWrapperRef.current;
    if (!canvas || !wrapper) return;

    const engine = new BaseDefenseActionEngine(
      canvas,
      progress,
      (snap) => setHud(snap),
      (res) => {
        setOutcome(res);
        onCompleteRef.current(res);
      },
      activeBoosters
    );
    engineRef.current = engine;
    engine.resize();
    engine.start();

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
        const sid = hud.skills[0]?.id;
        if (sid) engineRef.current?.triggerSkill(sid);
      } else if (e.code === 'Digit2' || e.code === 'KeyW') {
        // W is movement, so only Digit2
        if (e.code === 'Digit2') {
          const sid = hud.skills[1]?.id;
          if (sid) engineRef.current?.triggerSkill(sid);
        }
      } else if (e.code === 'Digit3' || e.code === 'KeyE') {
        const sid = hud.skills[2]?.id;
        if (sid) engineRef.current?.triggerSkill(sid);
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
  }, [hud.skills]);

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
  const updateJoystickFromClient = (clientX: number, clientY: number) => {
    const pad = joyPadRef.current;
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.4;
    const rawDx = clientX - cx;
    const rawDy = clientY - cy;
    const dist = Math.hypot(rawDx, rawDy);
    const clampedDist = Math.min(maxR, dist);
    const nx = dist > 1 ? rawDx / dist : 0;
    const ny = dist > 1 ? rawDy / dist : 0;
    const ratio = maxR > 0 ? clampedDist / maxR : 0;
    setJoyKnob({ x: nx * clampedDist, y: ny * clampedDist, active: true });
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
    setJoyKnob({ x: 0, y: 0, active: false });
    engineRef.current?.setJoystick(0, 0);
  };

  const heroHpPct = Math.max(0, Math.min(100, (hud.heroHp / Math.max(1, hud.heroMaxHp)) * 100));
  const heroShPct = Math.max(0, Math.min(100, (hud.heroShield / Math.max(1, hud.heroMaxShield)) * 100));
  const ccPct = Math.max(0, Math.min(100, (hud.ccHp / Math.max(1, hud.ccMaxHp)) * 100));
  const dashReady = hud.dashCooldown <= 0 && hud.heroRespawnTimer <= 0;
  const overdriveReady = hud.overdriveCharge >= 100 && hud.overdriveActiveTimer <= 0;

  return (
    <div className="fixed inset-0 z-40 mx-auto flex w-full max-w-[430px] flex-col overflow-hidden bg-[#070B14]">
      {/* ==================== TOP HUD ==================== */}
      <header className="z-20 shrink-0 w-full border-b border-slate-800/90 bg-[#0B1220]/95 px-2.5 pb-1.5 pt-[max(8px,env(safe-area-inset-top))]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="rounded border border-teal-400/40 bg-teal-500/15 px-1.5 py-px font-mono-num text-[10px] font-bold text-teal-200 whitespace-nowrap">
              Осада {hud.siegeLevel}
            </span>
            <span className="font-mono-num text-[11px] font-semibold text-slate-200 whitespace-nowrap">
              Волна {hud.waveIndex}/{hud.totalWaves}
            </span>
            <span className="font-mono-num text-[10px] text-rose-300 whitespace-nowrap">
              · {hud.enemiesRemaining} враг.
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={handleToggleSpeed}
              className={`flex h-7 items-center gap-0.5 rounded-md border px-1.5 font-mono-num text-[10px] font-bold ${
                speedMult === 2
                  ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                  : 'border-slate-700 bg-slate-900 text-slate-300'
              }`}
            >
              <FastForward className="h-3 w-3" />
              <span>×{speedMult}</span>
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-700 bg-slate-900 text-slate-300"
              aria-label="Звук"
            >
              {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={handleTogglePause}
              className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-700 bg-slate-900 text-slate-300"
              aria-label="Пауза"
            >
              {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={onExit}
              className="flex h-7 w-7 items-center justify-center rounded-md border border-rose-500/40 bg-rose-950/50 text-rose-300"
              aria-label="Выход"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Row 2: Hero HP/Shield/Lives vs Command Center HP */}
        <div className="mt-1.5 grid grid-cols-2 gap-2">
          {/* Hero Vitality */}
          <div className="rounded-lg border border-slate-800 bg-slate-950/80 px-2 py-1">
            <div className="flex items-center justify-between text-[10px]">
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
              <div className="mt-1 font-mono-num text-[10px] font-bold text-amber-300">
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
            <div className="flex items-center justify-between text-[10px]">
              <span className="font-semibold text-teal-200">Штаб</span>
              <span className="font-mono-num text-[10px] text-slate-300">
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
            <div className="mt-0.5 flex items-center justify-between text-[9px] text-slate-400">
              <span>Укрытия: {hud.structuresAlive}/{hud.structuresTotal}</span>
              <span>Автоогонь</span>
            </div>
          </div>
        </div>

        {/* Boss HP bar if active */}
        {hud.boss && (
          <div className="mt-1.5 rounded-md border border-rose-500/50 bg-rose-950/40 px-2 py-1">
            <div className="flex items-center justify-between text-[10px] font-bold text-rose-200">
              <span className="flex items-center gap-1">
                <Skull className="h-3 w-3 text-rose-400" />
                {hud.boss.name}
              </span>
              <span className="font-mono-num">
                {hud.boss.hp}/{hud.boss.maxHp}
              </span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-900">
              <div
                className="h-full bg-gradient-to-r from-rose-500 to-fuchsia-400"
                style={{ width: `${Math.max(0, (hud.boss.hp / Math.max(1, hud.boss.maxHp)) * 100)}%` }}
              />
            </div>
          </div>
        )}
      </header>

      {/* ==================== ACTION ARENA CANVAS ==================== */}
      <div
        ref={arenaWrapperRef}
        className="relative flex-1 min-h-0 w-full overflow-hidden select-none"
      >
        <canvas
          ref={canvasRef}
          className="absolute inset-0 block h-full w-full touch-none select-none"
        />
      </div>

      {/* ==================== SOUL KNIGHT STYLE CONTROLS FOOTER ==================== */}
      <footer className="z-20 shrink-0 w-full touch-none select-none border-t border-slate-800/90 bg-[#0B1220]/98 px-3 pt-2 pb-[max(34px,calc(env(safe-area-inset-bottom,0px)+28px))]">
        {/* Row 1: 3 Hero Skills (multitouch-safe onPointerDown) */}
        <div className="mb-2.5 grid grid-cols-3 gap-1.5">
          {hud.skills.map((sk) => {
            const def = getSkillById(sk.id as SkillId);
            const canCast = sk.ready && hud.heroRespawnTimer <= 0;
            return (
              <button
                key={sk.id}
                type="button"
                disabled={!canCast}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  if (canCast) engineRef.current?.triggerSkill(sk.id);
                }}
                className={`relative flex touch-none select-none items-center justify-center gap-1.5 overflow-hidden rounded-lg border px-2 py-1.5 text-left transition-all ${
                  canCast
                    ? 'border-slate-700 bg-slate-900 text-slate-100 active:scale-[0.97]'
                    : 'border-slate-800 bg-slate-950/70 text-slate-500 opacity-70'
                }`}
                style={sk.ready ? { borderColor: `${sk.accent}80` } : undefined}
              >
                <SkillEmblem skill={def} size={18} />
                <div className="min-w-0 leading-tight">
                  <div className="truncate text-[10px] font-semibold">{sk.name}</div>
                  <div className="font-mono-num text-[9px] text-slate-400">
                    {sk.ready ? 'Готов' : `${sk.cooldown.toFixed(1)}с`}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Row 2: Large Left Virtual Joystick (+33%) + Right Dash & Overdrive */}
        <div className="flex items-center justify-between gap-2.5">
          {/* Enlarged Virtual Joystick (128x128 outer, 56x56 knob) */}
          <div
            ref={joyPadRef}
            onPointerDown={handleJoyDown}
            onPointerMove={handleJoyMove}
            onPointerUp={handleJoyUp}
            onPointerCancel={handleJoyUp}
            className="relative flex h-32 w-32 shrink-0 items-center justify-center rounded-full border-2 border-slate-600/90 bg-slate-900/90 touch-none select-none shadow-inner"
          >
            <div className="pointer-events-none absolute inset-3.5 rounded-full border border-dashed border-slate-700/70" />
            <div
              className={`pointer-events-none flex h-14 w-14 items-center justify-center rounded-full border-2 transition-colors ${
                joyKnob.active
                  ? 'border-sky-200 bg-sky-500/85 shadow-[0_0_18px_rgba(56,189,248,0.7)]'
                  : 'border-slate-400 bg-slate-700/90'
              }`}
              style={{
                transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)`,
              }}
            >
              <div className="h-4 w-4 rounded-full bg-white/80" />
            </div>
          </div>

          {/* Center Tactical Hint */}
          <div className="min-w-0 flex-1 text-center text-[10px] leading-snug text-slate-400">
            <div className="font-semibold text-slate-300">Джойстик: движение</div>
            <div>Прячься за зданиями, жми Рывок и навыки вторым пальцем</div>
          </div>

          {/* Right Action Buttons: Dash + Overdrive (multitouch-safe onPointerDown) */}
          <div className="flex shrink-0 flex-col items-end gap-2">
            <button
              type="button"
              disabled={!dashReady}
              onPointerDown={(e) => {
                e.stopPropagation();
                if (dashReady) engineRef.current?.triggerDash();
              }}
              className={`flex h-16 w-24 touch-none select-none flex-col items-center justify-center rounded-2xl border font-bold transition-all active:scale-95 ${
                dashReady
                  ? 'border-sky-300/85 bg-gradient-to-br from-sky-500/95 to-cyan-600/95 text-slate-950 shadow-[0_0_18px_rgba(56,189,248,0.5)]'
                  : 'border-slate-800 bg-slate-950 text-slate-500'
              }`}
            >
              <Wind className="h-5 w-5" />
              <span className="font-mono-num text-[11px]">
                {dashReady ? 'РЫВОК' : `${hud.dashCooldown.toFixed(1)}с`}
              </span>
            </button>

            <button
              type="button"
              disabled={!overdriveReady}
              onPointerDown={(e) => {
                e.stopPropagation();
                if (overdriveReady) engineRef.current?.triggerOverdrive();
              }}
              className={`flex h-9 w-24 touch-none select-none items-center justify-center gap-1 rounded-xl border font-mono-num text-[10.5px] font-bold transition-all ${
                overdriveReady
                  ? 'border-amber-300 bg-amber-400 text-slate-950 shadow-[0_0_14px_rgba(251,191,36,0.55)]'
                  : hud.overdriveActiveTimer > 0
                    ? 'border-amber-400/70 bg-amber-500/25 text-amber-200'
                    : 'border-slate-800 bg-slate-950 text-slate-400'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>
                {hud.overdriveActiveTimer > 0
                  ? `${hud.overdriveActiveTimer.toFixed(1)}с`
                  : `${hud.overdriveCharge}%`}
              </span>
            </button>
          </div>
        </div>
      </footer>

      {/* ==================== PAUSE OVERLAY ==================== */}
      {paused && !outcome && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs">
          <div className="w-[260px] rounded-2xl border border-slate-700 bg-slate-900 p-4 text-center shadow-2xl">
            <div className="font-display text-sm font-bold text-slate-100">ПАУЗА</div>
            <div className="mt-3 flex flex-col gap-2">
              <button
                type="button"
                onClick={handleTogglePause}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-teal-500 py-2 text-xs font-bold text-slate-950"
              >
                <Play className="h-4 w-4" />
                Продолжить бой
              </button>
              <button
                type="button"
                onClick={onExit}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 py-2 text-xs font-semibold text-slate-200"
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
          <div className="w-full max-w-[330px] rounded-2xl border border-slate-700 bg-[#0B1220] p-4 text-center shadow-2xl">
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
            <div className="mt-3 grid grid-cols-2 gap-1.5 text-left text-xs">
              <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1.5">
                <span className="flex items-center gap-1 text-slate-300">
                  <Wrench className="h-3.5 w-3.5 text-amber-300" /> Сплав
                </span>
                <span className="font-mono-num font-bold text-amber-200">+{outcome.alloyEarned}</span>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1.5">
                <span className="flex items-center gap-1 text-slate-300">
                  <Database className="h-3.5 w-3.5 text-sky-300" /> Техно
                </span>
                <span className="font-mono-num font-bold text-sky-200">+{outcome.techDataEarned}</span>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1.5">
                <span className="flex items-center gap-1 text-slate-300">
                  <Zap className="h-3.5 w-3.5 text-emerald-300" /> Наниты
                </span>
                <span className="font-mono-num font-bold text-emerald-200">+{outcome.nanitesEarned}</span>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1.5">
                <span className="flex items-center gap-1 text-slate-300">
                  <Gem className="h-3.5 w-3.5 text-cyan-300" /> Крист.
                </span>
                <span className="font-mono-num font-bold text-cyan-200">+{outcome.crystalsEarned}</span>
              </div>
              {outcome.swarmCoresEarned > 0 && (
                <div className="col-span-2 flex items-center justify-between rounded-lg border border-fuchsia-500/40 bg-fuchsia-950/30 px-2.5 py-1.5">
                  <span className="flex items-center gap-1 text-fuchsia-200">
                    <Crown className="h-3.5 w-3.5 text-fuchsia-300" /> Ядра Роя
                  </span>
                  <span className="font-mono-num font-bold text-fuchsia-200">
                    +{outcome.swarmCoresEarned}
                  </span>
                </div>
              )}
            </div>

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={onExit}
                className="flex-1 rounded-xl border border-slate-700 bg-slate-800 py-2.5 text-xs font-semibold text-slate-200"
              >
                На Базу
              </button>
              <button
                type="button"
                onClick={onNextSiege}
                className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-gradient-to-r from-teal-400 to-cyan-400 py-2.5 text-xs font-bold text-slate-950"
              >
                {outcome.victory ? (
                  <>
                    <span>Осада {outcome.siegeLevel + 1}</span>
                  </>
                ) : (
                  <>
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Повторить</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
