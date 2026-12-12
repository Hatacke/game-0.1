import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowRight,
  Crosshair,
  Crown,
  Database,
  FastForward,
  Flame,
  Gem,
  LogOut,
  Maximize2,
  Minus,
  Pause,
  Play,
  Plus,
  Rocket,
  RotateCcw,
  Shield,
  Skull,
  Snowflake,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { getSkillById } from '../data/campaign';
import { HorizontalScrollStrip } from './HorizontalScrollStrip';
import {
  BaseDefenseEngine,
  BaseDefenseHud,
  BaseDefenseOutcome,
} from '../game/BaseDefenseEngine';
import { CombatBoosterId, PlayerProgress, SkillId } from '../types/game';
import { DefenseHeroPortraitSvg } from './HeroPortraitSvg';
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

const SLOT_KEYS = ['Q', 'W', 'E'] as const;

export const BaseDefenseView: React.FC<BaseDefenseViewProps> = ({
  progress,
  activeBoosters = [],
  muted,
  onToggleMute,
  onComplete,
  onExit,
  onNextSiege,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<BaseDefenseEngine | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  // Pointer drag vs tap tracking
  const pointerStateRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    dragged: boolean;
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    dragged: false,
  });

  const [paused, setPaused] = useState(false);
  const [speedMult, setSpeedMult] = useState<1 | 2>(1);
  const [outcome, setOutcome] = useState<BaseDefenseOutcome | null>(null);
  const [hud, setHud] = useState<BaseDefenseHud>({
    siegeLevel: progress.base?.siegeLevel || 1,
    waveIndex: 1,
    totalWaves: (progress.base?.siegeLevel || 1) % 3 === 0 ? 4 : 3,
    enemiesRemaining: 0,
    ccHp: 1000,
    ccMaxHp: 1000,
    structuresAlive: 1,
    structuresTotal: 1,
    overdriveCharge: 0,
    overdriveActiveTimer: 0,
    overdriveAuto: false,
    skills: [],
    pendingSkillId: null,
    heroes: [],
    activeSynergies: [],
    selectedHeroUid: null,
    deployingHeroUid: null,
    waveTelegraphSec: 0,
    breachDirections: [],
    breachWarningText: '',
    focusedEnemy: null,
    selectedTurret: null,
    cameraZoom: 1,
    boss: null,
    elapsedSec: 0,
  });

  // Boot BaseDefenseEngine + responsive ResizeObserver
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const engine = new BaseDefenseEngine(
      canvas,
      progress,
      (nextHud) => setHud(nextHud),
      (res) => {
        setOutcome(res);
        onCompleteRef.current(res);
      },
      activeBoosters
    );
    engineRef.current = engine;

    const rect = container.getBoundingClientRect();
    engine.resize(rect.width, rect.height, true);
    engine.start();

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 10 && height > 10) {
          engine.resize(width, height, false);
        }
      }
    });
    ro.observe(container);

    return () => {
      ro.disconnect();
      engine.destroy();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progress.base?.siegeLevel]);

  // Keyboard shortcuts (Q/W/E skills, Space overdrive, Escape cancel/pause)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (outcome) return;
      const eng = engineRef.current;
      if (!eng) return;

      const key = e.key.toLowerCase();
      if (key === 'escape') {
        if (hud.pendingSkillId) {
          eng.cancelSkillTargeting();
        } else if (hud.deployingHeroUid) {
          eng.cancelHeroDeploy();
        } else if (hud.selectedHeroUid) {
          eng.selectHero(null);
        } else {
          setPaused((prev) => {
            const next = !prev;
            eng.setPaused(next);
            return next;
          });
        }
      } else if (key === 'q' && hud.skills[0]) {
        eng.beginSkillTargeting(hud.skills[0].id);
      } else if (key === 'w' && hud.skills[1]) {
        eng.beginSkillTargeting(hud.skills[1].id);
      } else if (key === 'e' && hud.skills[2]) {
        eng.beginSkillTargeting(hud.skills[2].id);
      } else if (key === ' ' && hud.overdriveCharge >= 100) {
        e.preventDefault();
        eng.activateOverdrive();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    hud.pendingSkillId,
    hud.deployingHeroUid,
    hud.selectedHeroUid,
    hud.skills,
    hud.overdriveCharge,
    outcome,
  ]);

  const togglePause = () => {
    const next = !paused;
    setPaused(next);
    engineRef.current?.setPaused(next);
    soundEngine.uiClick();
  };

  const toggleSpeed = () => {
    const next: 1 | 2 = speedMult === 1 ? 2 : 1;
    setSpeedMult(next);
    engineRef.current?.setSpeed(next);
    soundEngine.uiClick();
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (outcome || paused) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointerStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      dragged: false,
    };
    if (hud.pendingSkillId || hud.deployingHeroUid) {
      engineRef.current?.updateAimPointer(e.clientX, e.clientY);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const eng = engineRef.current;
    if (!eng) return;

    if (hud.pendingSkillId || hud.deployingHeroUid) {
      eng.updateAimPointer(e.clientX, e.clientY);
    }

    const ps = pointerStateRef.current;
    if (!ps.active || ps.pointerId !== e.pointerId) return;

    const totalDist = Math.hypot(e.clientX - ps.startX, e.clientY - ps.startY);
    if (totalDist > 7 && !hud.pendingSkillId) {
      ps.dragged = true;
    }

    if (ps.dragged) {
      const dx = e.clientX - ps.lastX;
      const dy = e.clientY - ps.lastY;
      eng.panBy(dx, dy);
    }
    ps.lastX = e.clientX;
    ps.lastY = e.clientY;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ps = pointerStateRef.current;
    if (!ps.active || ps.pointerId !== e.pointerId) return;
    ps.active = false;
    ps.pointerId = null;

    if (!ps.dragged) {
      engineRef.current?.handleTapAtClient(e.clientX, e.clientY);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    engineRef.current?.zoomByWheel(e.deltaY);
  };

  const handleSkillClick = (skillId: SkillId) => {
    engineRef.current?.beginSkillTargeting(skillId);
  };

  const ccPct = Math.max(0, Math.min(100, (hud.ccHp / Math.max(1, hud.ccMaxHp)) * 100));
  const overdriveReady = hud.overdriveCharge >= 100 && hud.overdriveActiveTimer <= 0;
  const overdriveActive = hud.overdriveActiveTimer > 0;
  const pendingSkillDef = hud.pendingSkillId ? getSkillById(hud.pendingSkillId) : null;
  const deployingHero = hud.deployingHeroUid
    ? hud.heroes.find((h) => h.uid === hud.deployingHeroUid && !h.deployed && !h.dead) || null
    : null;
  const selectedHero = hud.selectedHeroUid
    ? hud.heroes.find((h) => h.uid === hud.selectedHeroUid && h.deployed && h.alive) || null
    : null;

  const renderHeroSkillIcon = (kind: 'titan' | 'valkyrie' | 'nova', active: boolean, accent: string) => {
    const style = { color: active ? accent : undefined };
    if (kind === 'titan') return <Shield className="relative z-10 w-3.5 h-3.5" style={style} />;
    if (kind === 'valkyrie') return <Rocket className="relative z-10 w-3.5 h-3.5" style={style} />;
    return <Snowflake className="relative z-10 w-3.5 h-3.5" style={style} />;
  };

  return (
    <div className="relative h-[100dvh] max-h-[100dvh] w-full flex flex-col bg-[#050811] select-none overflow-hidden pt-[env(safe-area-inset-top)]">
      {/* Compact Top Tactical HUD */}
      <div className="px-3 pt-2 pb-1.5 bg-slate-950/95 border-b border-slate-800/80 z-20 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-6 h-6 rounded-lg bg-rose-500/15 border border-rose-400/35 flex items-center justify-center shrink-0">
              <Shield className="w-3.5 h-3.5 text-rose-300" />
            </div>
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs font-extrabold text-slate-100 whitespace-nowrap">
                Осада {hud.siegeLevel}
              </span>
              <span className="text-[11px] font-bold text-slate-400 font-mono-num whitespace-nowrap">
                Волна {hud.waveIndex}/{hud.totalWaves}
              </span>
              <span className="text-[11px] font-bold text-rose-300 font-mono-num whitespace-nowrap">
                · Врагов: {hud.enemiesRemaining}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={toggleSpeed}
              className={`h-7 px-2 rounded-lg border text-[11px] font-bold font-mono-num flex items-center gap-1 whitespace-nowrap transition-colors ${
                speedMult === 2
                  ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              <FastForward className="w-3 h-3" />
              {speedMult}×
            </button>
            <button
              onClick={onToggleMute}
              aria-label="Звук"
              className="w-7 h-7 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-300 hover:text-white"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
            <button
              onClick={togglePause}
              aria-label="Пауза"
              className="w-7 h-7 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-300 hover:text-white"
            >
              {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Command Center Integrity Bar */}
        <div className="mt-1.5 flex items-center gap-2">
          <span className="text-[10px] font-bold text-teal-300 whitespace-nowrap">КЦ</span>
          {activeBoosters.length > 0 && (
            <span className="flex shrink-0 items-center gap-0.5 rounded border border-teal-400/40 bg-teal-500/15 px-1 py-px text-[9.5px]">
              {activeBoosters.includes('ammo') && <span title="+15% урон">🔥</span>}
              {activeBoosters.includes('armor') && <span title="+25% прочность КЦ">🛡</span>}
              {activeBoosters.includes('beacon') && <span title="-20% КД">⚡</span>}
              {activeBoosters.includes('weakpoint') && <span title="+20% урон по Боссам и элите">🎯</span>}
              {activeBoosters.includes('loot_scanner') && <span title="+35% ресурсов за бой">📦</span>}
              {activeBoosters.includes('phoenix') && (
                <span
                  title="Протокол «Феникс»: авто-спасение КЦ при <25% HP (+35% HP и щит 3с)"
                  className="rounded bg-emerald-500/25 px-0.5 text-emerald-200"
                >
                  🧬🔥
                </span>
              )}
              {activeBoosters.includes('nano_field') && (
                <span
                  title="Нано-усиление ловушек: 2-й заряд мин и +30% урона"
                  className="rounded bg-emerald-500/25 px-0.5 text-emerald-200"
                >
                  🧬⚡
                </span>
              )}
            </span>
          )}
          <div className="flex-1 h-2 rounded-full bg-slate-900 overflow-hidden border border-slate-800">
            <div
              className={`h-full transition-all duration-150 ${
                ccPct < 35
                  ? 'bg-gradient-to-r from-rose-600 to-rose-400'
                  : 'bg-gradient-to-r from-teal-500 to-emerald-400'
              }`}
              style={{ width: `${ccPct}%` }}
            />
          </div>
          <span className="text-[10px] font-bold text-slate-200 font-mono-num whitespace-nowrap">
            {hud.ccHp}/{hud.ccMaxHp}
          </span>
        </div>

        {/* Boss Bar */}
        {hud.boss && (
          <div className="mt-1.5 flex items-center gap-2 px-2 py-1 rounded-lg bg-rose-950/60 border border-rose-500/40">
            <Flame className="w-3.5 h-3.5 text-rose-300 shrink-0" />
            <span className="text-[10px] font-bold text-rose-200 truncate">{hud.boss.name}</span>
            <div className="flex-1 h-1.5 rounded-full bg-slate-950 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-rose-500 to-amber-400 transition-all"
                style={{ width: `${Math.max(0, (hud.boss.hp / hud.boss.maxHp) * 100)}%` }}
              />
            </div>
            <span className="text-[10px] font-bold text-rose-200 font-mono-num whitespace-nowrap">
              {hud.boss.hp}
            </span>
          </div>
        )}
      </div>

      {/* Full-Bleed Responsive Battlefield Canvas */}
      <div
        ref={containerRef}
        className="flex-1 min-h-0 w-full relative overflow-hidden bg-[#050811]"
      >
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onWheel={handleWheel}
          className={`absolute inset-0 w-full h-full block touch-none ${
            hud.pendingSkillId || hud.deployingHeroUid
              ? 'cursor-crosshair'
              : 'cursor-grab active:cursor-grabbing'
          }`}
        />

        {/* Floating Camera Controls (+ / - / Fit) */}
        <div className="absolute top-2.5 right-2.5 z-10 flex flex-col gap-1.5">
          <button
            onClick={() => engineRef.current?.zoomIn()}
            title="Приблизить"
            className="w-8 h-8 rounded-lg bg-slate-950/85 hover:bg-slate-900 border border-slate-700/80 text-slate-200 flex items-center justify-center backdrop-blur-sm active:scale-95 transition"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            onClick={() => engineRef.current?.zoomOut()}
            title="Отдалить"
            className="w-8 h-8 rounded-lg bg-slate-950/85 hover:bg-slate-900 border border-slate-700/80 text-slate-200 flex items-center justify-center backdrop-blur-sm active:scale-95 transition"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            onClick={() => engineRef.current?.resetCamera()}
            title="По размеру базы"
            className="w-8 h-8 rounded-lg bg-slate-950/85 hover:bg-slate-900 border border-slate-700/80 text-teal-300 flex items-center justify-center backdrop-blur-sm active:scale-95 transition"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Pre-Wave Breach Warning Banner (3s before enemies enter) */}
        {hud.waveTelegraphSec > 0 && !pendingSkillDef && !deployingHero && (
          <div className="absolute top-2.5 left-2.5 z-10 pointer-events-none flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-rose-950/90 border border-rose-400/70 shadow-[0_0_16px_rgba(244,63,94,0.38)] backdrop-blur-sm animate-pulse">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-300 shrink-0" />
            <div className="text-[11px] font-extrabold text-rose-100 whitespace-nowrap font-mono-num">
              {hud.breachWarningText || `⚠ Прорыв: ${hud.breachDirections.join(' + ')}`} ·{' '}
              {hud.waveTelegraphSec.toFixed(1)}с
            </div>
          </div>
        )}

        {/* Slow-Mo Skill Targeting Banner */}
        {pendingSkillDef && (
          <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-950/92 border border-cyan-400/65 shadow-lg backdrop-blur-sm max-w-[92%]">
            <Crosshair className="w-4 h-4 text-cyan-300 shrink-0" />
            <div className="text-[11px] text-cyan-100 font-semibold truncate">
              <span className="font-extrabold text-white">{pendingSkillDef.name}</span> · Слоу-мо 0.2× · Тап по цели
            </div>
            <button
              onClick={() => engineRef.current?.cancelSkillTargeting()}
              className="ml-1 px-2 py-0.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-bold flex items-center gap-1 whitespace-nowrap"
            >
              <X className="w-3 h-3" />
              Отмена
            </button>
          </div>
        )}

        {/* Hero Hand-Deployment Banner */}
        {!pendingSkillDef && deployingHero && (
          <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-950/94 border border-teal-400/75 shadow-[0_0_18px_rgba(45,212,191,0.32)] backdrop-blur-sm max-w-[92%]">
            <ArrowDownToLine className="w-3.5 h-3.5 text-teal-300 shrink-0" />
            <div className="text-[11px] text-teal-100 font-semibold truncate">
              <span className="font-extrabold text-white">Высадка: {deployingHero.name}</span> · Тап на свободную точку базы
            </div>
            <button
              onClick={() => engineRef.current?.cancelHeroDeploy()}
              className="ml-1 px-2 py-0.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-bold flex items-center gap-0.5 whitespace-nowrap"
            >
              <X className="w-3 h-3" />
              Отмена
            </button>
          </div>
        )}

        {/* Selected Deployed Hero Tactical Banner */}
        {!pendingSkillDef && !deployingHero && selectedHero && (
          <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-950/92 border border-teal-400/60 shadow-lg backdrop-blur-sm max-w-[92%]">
            <Crown className="w-3.5 h-3.5 text-teal-300 shrink-0" />
            <div className="text-[11px] text-teal-100 font-semibold truncate">
              <span className="font-extrabold text-white">{selectedHero.name}</span> · Тап на точку для отвода за стены или на врага
            </div>
            <button
              onClick={() => engineRef.current?.selectHero(null)}
              className="ml-1 px-1.5 py-0.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-bold flex items-center gap-0.5 whitespace-nowrap"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}

        {/* Contextual Focus Target or Selected Turret Info */}
        {!pendingSkillDef && (hud.focusedEnemy || hud.selectedTurret) && (
          <div className="absolute bottom-2 left-2.5 z-10 pointer-events-none">
            {hud.focusedEnemy ? (
              <div className="flex items-center gap-2 px-2.5 py-1 rounded-lg bg-rose-950/85 border border-rose-500/50 backdrop-blur-sm">
                <Crosshair className="w-3.5 h-3.5 text-rose-300 shrink-0" />
                <span className="text-[11px] font-bold text-rose-100 whitespace-nowrap">
                  Фокус: {hud.focusedEnemy.name}
                </span>
                <span className="text-[10px] font-mono-num text-rose-200 whitespace-nowrap">
                  {hud.focusedEnemy.hp}/{hud.focusedEnemy.maxHp}
                </span>
              </div>
            ) : hud.selectedTurret ? (
              <div className="flex items-center gap-2 px-2.5 py-1 rounded-lg bg-slate-950/85 border border-teal-500/50 backdrop-blur-sm">
                <span className="text-[11px] font-bold text-teal-200 whitespace-nowrap">
                  {hud.selectedTurret.name} Ур.{hud.selectedTurret.level}
                </span>
                <span className="text-[10px] font-mono-num text-slate-300 whitespace-nowrap">
                  Дальность {hud.selectedTurret.rangeCells} · УВС {hud.selectedTurret.dps}
                </span>
              </div>
            ) : null}
          </div>
        )}

        {/* Subtle Floating Active Hero Synergies Pill (keeps bottom panel strictly 2 compact rows) */}
        {hud.activeSynergies.length > 0 && (
          <div className="absolute bottom-2 right-2.5 z-10 pointer-events-none flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-950/85 border border-cyan-500/35 backdrop-blur-sm max-w-[55%]">
            <Sparkles className="w-3 h-3 text-cyan-300 shrink-0" />
            <span className="text-[10px] font-bold text-cyan-200 truncate">
              {hud.activeSynergies.map((s) => s.name).join(' · ')}
            </span>
          </div>
        )}
      </div>

      {/* Compact 2-Row Bottom Control Panel (No Repair Button — Maximum Battlefield View) */}
      <div className="px-2.5 pt-1.5 pb-[max(1rem,env(safe-area-inset-bottom))] bg-slate-950/96 border-t border-slate-800/90 space-y-1.5 z-20 shrink-0 w-full">
        {/* ROW 1: HEROES (Hand-Deploy -> Move / Unique Active Skill / Permanent Death) */}
        {hud.heroes.length > 0 ? (
          <HorizontalScrollStrip className="flex items-stretch gap-1.5 pr-1">
            {hud.heroes.map((hero) => {
              const hpPct = Math.max(0, Math.min(100, (hero.hp / Math.max(1, hero.maxHp)) * 100));
              const skillOnCd = hero.skillCooldown > 0.05;
              const skillActive = hero.skillActiveTimer > 0.05;
              const cdPct = skillOnCd
                ? Math.min(100, (hero.skillCooldown / Math.max(1, hero.skillMaxCooldown)) * 100)
                : 0;

              // State 1: Undeployed hero (tap card -> highlight -> tap map to drop in!)
              if (!hero.deployed && !hero.dead) {
                return (
                  <button
                    key={hero.uid}
                    onClick={() => engineRef.current?.selectHero(hero.uid)}
                    title={`${hero.name} (${hero.roleTitle}) — ${hero.skillName}: ${hero.skillSummary}`}
                    className={`flex-1 min-w-[116px] h-[46px] px-2 rounded-xl border flex items-center gap-2 text-left transition-all cursor-pointer active:scale-[0.98] ${
                      hero.deploying
                        ? 'bg-teal-500/20 border-teal-300 shadow-[0_0_14px_rgba(45,212,191,0.45)]'
                        : 'bg-slate-900/95 border-slate-700/90 hover:border-teal-400/60'
                    }`}
                  >
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 overflow-hidden border"
                      style={{
                        borderColor: hero.deploying ? '#5EEAD4' : `${hero.accent}88`,
                        backgroundColor: `${hero.accent}1A`,
                      }}
                    >
                      <DefenseHeroPortraitSvg kind={hero.kind} size={30} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-extrabold text-slate-100 truncate leading-tight">
                        {hero.name}
                      </div>
                      <div
                        className={`mt-0.5 inline-flex items-center gap-1 text-[10px] font-extrabold leading-none ${
                          hero.deploying ? 'text-teal-200' : 'text-amber-300'
                        }`}
                      >
                        <ArrowDownToLine className="w-2.5 h-2.5 shrink-0" />
                        <span>{hero.deploying ? 'Точка на карте' : 'Высадить'}</span>
                      </div>
                    </div>
                  </button>
                );
              }

              // State 2: Fallen hero (Reanimating or Выбыл)
              if (hero.dead || !hero.alive) {
                const reviving = hero.reviveTimer > 0.05;
                return (
                  <div
                    key={hero.uid}
                    className={`flex-1 min-w-[116px] h-[46px] px-2 rounded-xl border flex items-center gap-2 ${
                      reviving
                        ? 'border-emerald-500/40 bg-emerald-950/35 opacity-85'
                        : 'border-slate-800 bg-slate-950/90 opacity-60 grayscale'
                    }`}
                  >
                    <div className="w-8 h-8 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center shrink-0 overflow-hidden">
                      <DefenseHeroPortraitSvg kind={hero.kind} size={28} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-bold text-slate-300 truncate leading-tight">
                        {hero.name}
                      </div>
                      <div
                        className={`mt-0.5 flex items-center gap-1 text-[10px] font-extrabold leading-none ${
                          reviving ? 'text-emerald-300 font-mono-num' : 'text-rose-400'
                        }`}
                      >
                        <Skull className="w-2.5 h-2.5 shrink-0" />
                        <span>
                          {reviving ? `Реанимация ${Math.ceil(hero.reviveTimer)}с` : 'Выбыл'}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              }

              // State 3: Deployed & Alive (Left = Select/Move, Right = Integrated Unique Active Skill)
              return (
                <div
                  key={hero.uid}
                  className={`flex-1 min-w-[138px] h-[46px] flex items-stretch rounded-xl border overflow-hidden transition-all ${
                    hero.selected
                      ? 'bg-teal-500/15 border-teal-300 shadow-[0_0_12px_rgba(45,212,191,0.38)]'
                      : 'bg-slate-900/95 border-slate-700/85'
                  }`}
                >
                  {/* Portrait + HP / Select for Movement */}
                  <button
                    onClick={() => engineRef.current?.selectHero(hero.uid)}
                    className="flex-1 min-w-0 px-1.5 py-1 flex items-center gap-1.5 text-left hover:bg-slate-800/55 transition-colors cursor-pointer"
                  >
                    <div
                      className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 overflow-hidden border"
                      style={{
                        borderColor: `${hero.accent}88`,
                        backgroundColor: `${hero.accent}18`,
                      }}
                    >
                      <DefenseHeroPortraitSvg kind={hero.kind} size={28} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[10.5px] font-extrabold text-slate-100 truncate leading-none">
                        {hero.name}
                      </div>
                      <div className="mt-1 h-1.5 w-full rounded-full bg-slate-950 overflow-hidden border border-slate-800">
                        <div
                          className={`h-full transition-all duration-150 ${
                            hpPct < 35 ? 'bg-rose-400' : 'bg-emerald-400'
                          }`}
                          style={{ width: `${hpPct}%` }}
                        />
                      </div>
                      <div className="mt-0.5 text-[9px] font-mono-num text-slate-400 leading-none truncate">
                        {hero.hp}/{hero.maxHp}
                        {hero.shieldHp > 0 ? ` +${hero.shieldHp}` : ''}
                      </div>
                    </div>
                  </button>

                  {/* Integrated Unique Active Skill Button */}
                  <button
                    onClick={() => engineRef.current?.activateHeroSkill(hero.uid)}
                    disabled={skillOnCd}
                    title={`${hero.skillName}: ${hero.skillSummary}`}
                    className={`relative px-2 border-l flex flex-col items-center justify-center min-w-[52px] transition-all ${
                      skillOnCd
                        ? 'border-slate-800 bg-slate-950/75 text-slate-500 cursor-not-allowed'
                        : skillActive
                          ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-100'
                          : 'border-slate-700/80 bg-slate-800/85 hover:bg-slate-700/85 text-slate-100 active:scale-95 cursor-pointer'
                    }`}
                  >
                    {skillOnCd && (
                      <div
                        className="absolute inset-x-0 bottom-0 bg-slate-950/80 pointer-events-none"
                        style={{ height: `${cdPct}%` }}
                      />
                    )}
                    {renderHeroSkillIcon(hero.kind, !skillOnCd, hero.accent)}
                    <span className="relative z-10 text-[9px] font-extrabold font-mono-num leading-tight mt-0.5 whitespace-nowrap">
                      {skillActive
                        ? `${hero.skillActiveTimer.toFixed(1)}с`
                        : skillOnCd
                          ? `${Math.ceil(hero.skillCooldown)}с`
                          : hero.skillShortLabel}
                    </span>
                  </button>
                </div>
              );
            })}
          </HorizontalScrollStrip>
        ) : (
          <div className="h-[34px] px-3 rounded-xl bg-slate-900/70 border border-slate-800/80 flex items-center justify-center text-[11px] text-slate-400">
            Постройте посты Героев на Базе для ручной высадки в Обороне
          </div>
        )}

        {/* ROW 2: COMPACT TACTICAL ROW (Overdrive + Auto + 3 Targeted Combat Skills — NO Repair) */}
        <div className="flex items-stretch gap-1.5 h-[44px]">
          {/* Citadel Overdrive + Auto */}
          <div className="flex items-stretch gap-1 flex-[1.35] min-w-0">
            <button
              onClick={() => engineRef.current?.activateOverdrive()}
              disabled={!overdriveReady}
              title="Форсаж Цитадели: +60% темп огня всех турелей на 6с"
              className={`relative flex-1 min-w-0 rounded-xl border overflow-hidden transition-all flex items-center justify-between px-2.5 ${
                overdriveActive
                  ? 'border-amber-300 bg-amber-500/25 shadow-[0_0_16px_rgba(250,204,21,0.42)]'
                  : overdriveReady
                    ? 'border-amber-300 bg-gradient-to-r from-amber-500/30 via-yellow-400/25 to-amber-500/30 shadow-[0_0_16px_rgba(250,204,21,0.45)] hover:brightness-110 active:scale-[0.98] cursor-pointer'
                    : 'border-slate-800 bg-slate-900/90 cursor-default'
              }`}
            >
              <div
                className={`absolute inset-y-0 left-0 transition-all duration-150 ${
                  overdriveActive
                    ? 'bg-gradient-to-r from-amber-400/45 to-yellow-300/35'
                    : overdriveReady
                      ? 'bg-gradient-to-r from-amber-500/40 to-yellow-400/35'
                      : 'bg-gradient-to-r from-teal-500/25 to-amber-500/25'
                }`}
                style={{
                  width: overdriveActive
                    ? `${Math.min(100, (hud.overdriveActiveTimer / 6) * 100)}%`
                    : `${Math.min(100, hud.overdriveCharge)}%`,
                }}
              />
              <div className="relative z-10 flex items-center gap-1.5 min-w-0">
                <Zap
                  className={`w-3.5 h-3.5 shrink-0 ${
                    overdriveReady || overdriveActive ? 'text-amber-300' : 'text-slate-400'
                  }`}
                />
                <span
                  className={`text-[11px] font-extrabold truncate ${
                    overdriveReady || overdriveActive ? 'text-amber-100' : 'text-slate-300'
                  }`}
                >
                  {overdriveActive
                    ? 'ФОРСАЖ'
                    : overdriveReady
                      ? 'ФОРСАЖ!'
                      : 'Форсаж'}
                </span>
              </div>
              <span
                className={`relative z-10 text-[11px] font-extrabold font-mono-num ml-1 whitespace-nowrap ${
                  overdriveReady || overdriveActive ? 'text-amber-200' : 'text-slate-400'
                }`}
              >
                {overdriveActive
                  ? `${hud.overdriveActiveTimer.toFixed(1)}с`
                  : `${hud.overdriveCharge}%`}
              </span>
            </button>

            <button
              onClick={() => engineRef.current?.toggleOverdriveAuto()}
              title="Автоматически активировать Форсаж на 100%"
              className={`px-2 rounded-xl border text-[9.5px] font-extrabold uppercase tracking-wide whitespace-nowrap transition-colors ${
                hud.overdriveAuto
                  ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              Авто
            </button>
          </div>

          {/* 3 Targeted Combat Skills (Q / W / E) */}
          <div className="flex items-stretch gap-1 flex-[1.65] min-w-0">
            {hud.skills.slice(0, 3).map((sk, idx) => {
              const def = getSkillById(sk.id);
              const onCd = sk.cooldown > 0.05;
              const isTargeting = hud.pendingSkillId === sk.id;
              const cdRatio = onCd ? Math.min(1, sk.cooldown / Math.max(1, sk.maxCooldown)) : 0;

              return (
                <button
                  key={sk.id}
                  onClick={() => handleSkillClick(sk.id)}
                  disabled={onCd}
                  title={`${sk.name} (${SLOT_KEYS[idx]})`}
                  className={`relative flex-1 min-w-0 rounded-xl border overflow-hidden px-1 flex items-center justify-center gap-1 transition-all ${
                    isTargeting
                      ? 'bg-cyan-500/22 border-cyan-300 shadow-[0_0_12px_rgba(34,211,238,0.45)]'
                      : onCd
                        ? 'bg-slate-900/75 border-slate-800/90 opacity-65 cursor-not-allowed'
                        : 'bg-slate-900 hover:bg-slate-800/90 border-slate-700 hover:border-teal-400/60 active:scale-95 cursor-pointer'
                  }`}
                >
                  {onCd && (
                    <div
                      className="absolute inset-x-0 bottom-0 bg-slate-950/80 pointer-events-none"
                      style={{ height: `${cdRatio * 100}%` }}
                    />
                  )}

                  <span className="absolute top-0.5 left-1 text-[8px] font-extrabold text-slate-500 font-mono-num">
                    {SLOT_KEYS[idx]}
                  </span>

                  <div className="relative z-10 shrink-0">
                    <SkillEmblem skill={def} size={22} level={sk.level} locked={onCd} />
                  </div>

                  <span className="relative z-10 text-[9.5px] font-bold text-slate-200 truncate leading-tight">
                    {onCd ? `${sk.cooldown.toFixed(1)}с` : sk.shortHint || sk.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Pause Overlay */}
      {paused && !outcome && (
        <div className="absolute inset-0 z-30 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-xs rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3 text-center">
            <h3 className="text-base font-extrabold text-white">Оборона на паузе</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Высаживайте Героев вручную в нужные точки. Если Герой под огнём — отведите его за стены или здания, чтобы сбросить агр. Павший Герой выбывает до конца Осады.
            </p>
            <div className="flex flex-col gap-2">
              <button
                onClick={togglePause}
                className="w-full py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-extrabold whitespace-nowrap"
              >
                Продолжить бой
              </button>
              <button
                onClick={onExit}
                className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                Отступить на базу
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Outcome Modal */}
      {outcome && (
        <div className="absolute inset-0 z-40 bg-slate-950/88 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4">
            <div className="text-center space-y-1">
              <div
                className={`w-12 h-12 mx-auto rounded-2xl flex items-center justify-center border ${
                  outcome.victory
                    ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                    : 'bg-rose-500/20 border-rose-400/40 text-rose-300'
                }`}
              >
                <Trophy className="w-6 h-6" />
              </div>
              <h2 className="text-lg font-extrabold text-white">
                {outcome.victory
                  ? `Осада ${outcome.siegeLevel} отбита!`
                  : `Цитадель пала (Осада ${outcome.siegeLevel})`}
              </h2>
              <p className="text-xs text-slate-400">
                Прочность КЦ: <span className="text-teal-300 font-bold">{outcome.ccHpPercent}%</span> ·
                Уцелело строений:{' '}
                <span className="text-slate-200 font-bold">
                  {outcome.structuresIntact}/{outcome.structuresTotal}
                </span>
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-slate-950/80 border border-slate-800 px-3 py-2 flex items-center justify-between">
                <span className="text-[11px] text-slate-400 flex items-center gap-1">
                  <Wrench className="w-3.5 h-3.5 text-slate-300" /> Сплав
                </span>
                <span className="text-xs font-extrabold text-slate-100 font-mono-num">
                  +{outcome.alloyEarned}
                </span>
              </div>
              <div className="rounded-xl bg-slate-950/80 border border-slate-800 px-3 py-2 flex items-center justify-between">
                <span className="text-[11px] text-slate-400 flex items-center gap-1">
                  <Database className="w-3.5 h-3.5 text-sky-400" /> Техно-данные
                </span>
                <span className="text-xs font-extrabold text-sky-300 font-mono-num">
                  +{outcome.techDataEarned}
                </span>
              </div>
              <div className="rounded-xl bg-slate-950/80 border border-slate-800 px-3 py-2 flex items-center justify-between">
                <span className="text-[11px] text-slate-400 flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-400" /> Наниты
                </span>
                <span className="text-xs font-extrabold text-emerald-300 font-mono-num">
                  +{outcome.nanitesEarned}
                </span>
              </div>
              <div className="rounded-xl bg-slate-950/80 border border-slate-800 px-3 py-2 flex items-center justify-between">
                <span className="text-[11px] text-slate-400 flex items-center gap-1">
                  <Gem className="w-3.5 h-3.5 text-cyan-400" /> Кристаллы
                </span>
                <span className="text-xs font-extrabold text-cyan-300 font-mono-num">
                  +{outcome.crystalsEarned}
                </span>
              </div>
            </div>

            {outcome.swarmCoresEarned > 0 && (
              <div className="rounded-xl bg-fuchsia-500/15 border border-fuchsia-400/40 px-3 py-2 flex items-center justify-between">
                <span className="text-xs font-bold text-fuchsia-200 flex items-center gap-1.5">
                  <Flame className="w-4 h-4 text-fuchsia-300" />
                  Ядро Роя за победу над Боссом
                </span>
                <span className="text-sm font-extrabold text-fuchsia-200 font-mono-num">
                  +{outcome.swarmCoresEarned}
                </span>
              </div>
            )}

            <div className="flex gap-2">
              <button
                onClick={onExit}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold whitespace-nowrap"
              >
                К базе
              </button>
              {outcome.victory ? (
                <button
                  onClick={onNextSiege}
                  className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-500 text-slate-950 text-xs font-extrabold flex items-center justify-center gap-1 whitespace-nowrap"
                >
                  Осада {outcome.siegeLevel + 1}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  onClick={onNextSiege}
                  className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold flex items-center justify-center gap-1 whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Повторить
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
