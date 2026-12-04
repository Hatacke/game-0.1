import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Coins,
  Crosshair,
  Crown,
  Database,
  FastForward,
  Flame,
  Gem,
  HeartPulse,
  LogOut,
  Maximize2,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Shield,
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
    battleGold: 35,
    repairCost: 45,
    damagedStructuresCount: 0,
    skills: [],
    pendingSkillId: null,
    heroes: [],
    activeSynergies: [],
    selectedHeroUid: null,
    waveTelegraphSec: 0,
    breachDirections: [],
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

  // Keyboard shortcuts (Q/W/E skills, R repair, Space overdrive, Escape cancel/pause)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (outcome) return;
      const eng = engineRef.current;
      if (!eng) return;

      const key = e.key.toLowerCase();
      if (key === 'escape') {
        if (hud.pendingSkillId) {
          eng.cancelSkillTargeting();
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
      } else if (key === 'r') {
        eng.triggerEmergencyRepair();
      } else if (key === ' ' && hud.overdriveCharge >= 100) {
        e.preventDefault();
        eng.activateOverdrive();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hud.pendingSkillId, hud.skills, hud.overdriveCharge, outcome]);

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
    if (hud.pendingSkillId) {
      engineRef.current?.updateAimPointer(e.clientX, e.clientY);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const eng = engineRef.current;
    if (!eng) return;

    if (hud.pendingSkillId) {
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
  const canRepair = hud.battleGold >= hud.repairCost && hud.damagedStructuresCount > 0;
  const pendingSkillDef = hud.pendingSkillId ? getSkillById(hud.pendingSkillId) : null;
  const selectedHero = hud.selectedHeroUid
    ? hud.heroes.find((h) => h.uid === hud.selectedHeroUid && h.alive) || null
    : null;

  return (
    <div className="relative w-full h-full flex flex-col bg-[#060A14] select-none overflow-hidden">
      {/* Compact Top Tactical HUD */}
      <div className="px-3 pt-2.5 pb-2 bg-slate-950/95 border-b border-slate-800/80 z-20 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-rose-500/15 border border-rose-400/35 flex items-center justify-center shrink-0">
              <Shield className="w-4 h-4 text-rose-300" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-extrabold text-slate-100 whitespace-nowrap">
                  Осада {hud.siegeLevel}
                </span>
                <span className="text-[11px] font-bold text-slate-400 font-mono-num whitespace-nowrap">
                  · Волна {hud.waveIndex}/{hud.totalWaves}
                </span>
              </div>
              <div className="flex items-center gap-2 text-[10px] text-slate-400 font-mono-num">
                <span className="text-amber-300 font-bold flex items-center gap-1 whitespace-nowrap">
                  <Coins className="w-3 h-3" />
                  {hud.battleGold}
                </span>
                <span className="whitespace-nowrap">Врагов: {hud.enemiesRemaining}</span>
              </div>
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
        className="flex-1 min-h-0 w-full relative overflow-hidden bg-[#060A14]"
      >
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onWheel={handleWheel}
          className={`w-full h-full block touch-none ${
            hud.pendingSkillId ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'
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

        {/* Pre-Wave Breach Warning Banner */}
        {hud.waveTelegraphSec > 0 && !hud.pendingSkillId && (
          <div className="absolute top-2.5 left-2.5 z-10 pointer-events-none flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-rose-950/85 border border-rose-400/50 backdrop-blur-sm">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-300 shrink-0" />
            <div className="text-[11px] font-bold text-rose-100 whitespace-nowrap font-mono-num">
              Прорыв через {hud.waveTelegraphSec.toFixed(1)}с · {hud.breachDirections.join(' + ')}
            </div>
          </div>
        )}

        {/* Slow-Mo Skill Targeting Banner */}
        {pendingSkillDef && (
          <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-950/92 border border-cyan-400/60 shadow-lg backdrop-blur-sm max-w-[92%]">
            <Crosshair className="w-4 h-4 text-cyan-300 shrink-0" />
            <div className="text-[11px] text-cyan-100 font-semibold truncate">
              <span className="font-extrabold text-white">{pendingSkillDef.name}</span> · Слоу-мо 0.2× · Тапните по цели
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

        {/* Selected Hero Tactical Banner */}
        {!pendingSkillDef && selectedHero && (
          <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-950/92 border border-amber-400/65 shadow-lg backdrop-blur-sm max-w-[92%]">
            <Crown className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <div className="text-[11px] text-amber-100 font-semibold truncate">
              <span className="font-extrabold text-white">{selectedHero.name}</span> · Тап по земле (движение) или по врагу (фокус)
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
          <div className="absolute bottom-2.5 left-2.5 z-10 pointer-events-none">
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
      </div>

      {/* Live Interactive Bottom Control Panel */}
      <div className="px-3 pt-2 pb-3 bg-slate-950/95 border-t border-slate-800/90 space-y-2 z-20 shrink-0">
        {/* Active Hero Synergies Strip */}
        {hud.activeSynergies.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto rounded-lg border border-cyan-500/35 bg-cyan-950/25 px-2.5 py-1 text-[10px]">
            <span className="shrink-0 font-bold text-cyan-300">Синергии:</span>
            <div className="flex items-center gap-2 overflow-x-auto">
              {hud.activeSynergies.map((syn) => (
                <span
                  key={syn.id}
                  className="shrink-0 font-semibold whitespace-nowrap"
                  style={{ color: syn.accent }}
                  title={syn.effect}
                >
                  {syn.name} ({syn.effect})
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Citadel Defense Heroes Strip (Portrait + Active Skill) */}
        {hud.heroes.length > 0 && (
          <div className="flex items-stretch gap-1.5 overflow-x-auto pb-0.5">
            {hud.heroes.map((hero) => {
              const hpPct = Math.max(0, Math.min(100, (hero.hp / Math.max(1, hero.maxHp)) * 100));
              const skillOnCd = hero.skillCooldown > 0.05;
              const skillActive = hero.skillActiveTimer > 0.05;
              const cdPct = skillOnCd
                ? Math.min(100, (hero.skillCooldown / Math.max(1, hero.skillMaxCooldown)) * 100)
                : 0;

              return (
                <div
                  key={hero.uid}
                  className={`flex items-stretch rounded-xl border overflow-hidden shrink-0 transition-all ${
                    !hero.alive
                      ? 'bg-slate-900/60 border-slate-800 opacity-75'
                      : hero.selected
                        ? 'bg-amber-500/15 border-amber-300 shadow-[0_0_12px_rgba(250,204,21,0.35)]'
                        : 'bg-slate-900/90 border-slate-700/80'
                  }`}
                >
                  {/* Hero Portrait / Select Button */}
                  <button
                    onClick={() => engineRef.current?.selectHero(hero.uid)}
                    disabled={!hero.alive}
                    className="relative px-2 py-1 flex items-center gap-1.5 text-left min-w-[96px] hover:bg-slate-800/60 transition-colors cursor-pointer disabled:cursor-default"
                  >
                    <div
                      className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 overflow-hidden border"
                      style={{
                        borderColor: hero.alive ? `${hero.accent}88` : '#334155',
                        backgroundColor: hero.alive ? `${hero.accent}18` : '#0f172a',
                      }}
                    >
                      {hero.alive ? (
                        <DefenseHeroPortraitSvg kind={hero.kind} size={28} />
                      ) : (
                        <span className="text-[10px] font-extrabold font-mono-num text-rose-300">
                          {Math.ceil(hero.respawnRemaining)}с
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-extrabold text-slate-100 truncate leading-none">
                          {hero.name}
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 w-full rounded-full bg-slate-950 overflow-hidden border border-slate-800">
                        <div
                          className={`h-full transition-all duration-150 ${
                            !hero.alive
                              ? 'bg-slate-700'
                              : hpPct < 35
                                ? 'bg-rose-400'
                                : 'bg-emerald-400'
                          }`}
                          style={{ width: `${hero.alive ? hpPct : 0}%` }}
                        />
                      </div>
                      <div className="mt-0.5 text-[9px] font-mono-num text-slate-400 leading-none">
                        {hero.alive ? `${hero.hp}/${hero.maxHp}` : 'Возрождение'}
                      </div>
                    </div>
                  </button>

                  {/* Active Hero Skill Button */}
                  <button
                    onClick={() => engineRef.current?.activateHeroSkill(hero.uid)}
                    disabled={!hero.alive || skillOnCd}
                    title={hero.skillName}
                    className={`relative px-2 py-1 border-l flex flex-col items-center justify-center min-w-[54px] transition-all ${
                      !hero.alive || skillOnCd
                        ? 'border-slate-800 bg-slate-950/60 text-slate-500 cursor-not-allowed'
                        : skillActive
                          ? 'border-emerald-400/60 bg-emerald-500/25 text-emerald-200'
                          : 'border-slate-700/80 bg-slate-800/80 hover:bg-slate-700/80 text-amber-200 active:scale-95 cursor-pointer'
                    }`}
                  >
                    {skillOnCd && hero.alive && (
                      <div
                        className="absolute inset-x-0 bottom-0 bg-slate-950/75 pointer-events-none"
                        style={{ height: `${cdPct}%` }}
                      />
                    )}
                    <Zap
                      className="relative z-10 w-3.5 h-3.5"
                      style={{ color: hero.alive && !skillOnCd ? hero.accent : undefined }}
                    />
                    <span className="relative z-10 text-[9px] font-extrabold font-mono-num leading-tight mt-0.5">
                      {!hero.alive
                        ? '—'
                        : skillActive
                          ? `${hero.skillActiveTimer.toFixed(1)}с`
                          : skillOnCd
                            ? `${Math.ceil(hero.skillCooldown)}с`
                            : 'Навык'}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
        {/* Citadel Overdrive Bar (+60% fire rate for 6s) + Auto toggle */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => engineRef.current?.activateOverdrive()}
            disabled={!overdriveReady}
            className={`relative flex-1 h-9 rounded-xl border overflow-hidden transition-all flex items-center justify-between px-3 ${
              overdriveActive
                ? 'border-amber-300 bg-amber-500/25 shadow-[0_0_18px_rgba(250,204,21,0.45)]'
                : overdriveReady
                  ? 'border-amber-300 bg-gradient-to-r from-amber-500/30 via-yellow-400/25 to-amber-500/30 shadow-[0_0_20px_rgba(250,204,21,0.5)] hover:brightness-110 active:scale-[0.99] cursor-pointer'
                  : 'border-slate-800 bg-slate-900/90 cursor-default'
            }`}
          >
            {/* Progress Fill */}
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
                className={`w-4 h-4 shrink-0 ${
                  overdriveReady || overdriveActive ? 'text-amber-300' : 'text-slate-400'
                }`}
              />
              <span
                className={`text-xs font-extrabold tracking-wide whitespace-nowrap ${
                  overdriveReady || overdriveActive ? 'text-amber-100' : 'text-slate-300'
                }`}
              >
                {overdriveActive
                  ? `ФОРСАЖ АКТИВЕН · +60% ТЕМП`
                  : overdriveReady
                    ? 'ФОРСАЖ ЦИТАДЕЛИ · НАЖМИТЕ!'
                    : 'Форсаж Цитадели (+60% темп · 6с)'}
              </span>
            </div>
            <span
              className={`relative z-10 text-xs font-extrabold font-mono-num whitespace-nowrap ${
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
            className={`h-9 px-2.5 rounded-xl border text-[10px] font-extrabold uppercase tracking-wider whitespace-nowrap transition-colors ${
              hud.overdriveAuto
                ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            Авто
          </button>
        </div>

        {/* 4-Column Live Tactical Row: 3 Hero Active Skills + Emergency Repair */}
        <div className="grid grid-cols-4 gap-1.5">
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
                className={`relative h-[62px] rounded-xl border overflow-hidden px-1.5 py-1 flex flex-col items-center justify-center gap-0.5 transition-all ${
                  isTargeting
                    ? 'bg-cyan-500/20 border-cyan-300 shadow-[0_0_14px_rgba(34,211,238,0.45)] scale-[1.02]'
                    : onCd
                      ? 'bg-slate-900/70 border-slate-800/90 opacity-65 cursor-not-allowed'
                      : 'bg-slate-900 hover:bg-slate-800/90 border-slate-700 hover:border-teal-400/60 active:scale-95 cursor-pointer'
                }`}
              >
                {/* Cooldown curtain */}
                {onCd && (
                  <div
                    className="absolute inset-x-0 bottom-0 bg-slate-950/75 pointer-events-none"
                    style={{ height: `${cdRatio * 100}%` }}
                  />
                )}

                <span className="absolute top-1 left-1.5 text-[9px] font-extrabold text-slate-500 font-mono-num">
                  {SLOT_KEYS[idx]}
                </span>

                <div className="relative z-10">
                  <SkillEmblem skill={def} size={26} level={sk.level} locked={onCd} />
                </div>

                <span className="relative z-10 text-[10px] font-bold text-slate-200 truncate w-full text-center leading-tight">
                  {onCd ? `${sk.cooldown.toFixed(1)}с` : sk.shortHint || sk.name}
                </span>
              </button>
            );
          })}

          {/* 4th Button: Emergency Repair (+15% HP to all damaged structures for Battle Gold) */}
          <button
            onClick={() => engineRef.current?.triggerEmergencyRepair()}
            disabled={!canRepair}
            className={`relative h-[62px] rounded-xl border px-1.5 py-1 flex flex-col items-center justify-center gap-0.5 transition-all ${
              canRepair
                ? 'bg-emerald-500/18 hover:bg-emerald-500/28 border-emerald-400/70 text-emerald-100 shadow-[0_0_12px_rgba(52,211,153,0.28)] active:scale-95 cursor-pointer'
                : 'bg-slate-900/75 border-slate-800 text-slate-500 cursor-not-allowed'
            }`}
          >
            <div className="flex items-center gap-1">
              <Wrench className={`w-4 h-4 ${canRepair ? 'text-emerald-300' : 'text-slate-500'}`} />
              <span className="text-[10px] font-extrabold font-mono-num text-emerald-300">
                +15%
              </span>
            </div>
            <span className="text-[10px] font-bold leading-tight whitespace-nowrap">
              Ремонт
            </span>
            <span
              className={`text-[10px] font-extrabold font-mono-num flex items-center gap-0.5 ${
                hud.battleGold >= hud.repairCost ? 'text-amber-300' : 'text-rose-400'
              }`}
            >
              <Coins className="w-2.5 h-2.5" />
              {hud.repairCost}
            </span>
          </button>
        </div>
      </div>

      {/* Pause Overlay */}
      {paused && !outcome && (
        <div className="absolute inset-0 z-30 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-xs rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3 text-center">
            <h3 className="text-base font-extrabold text-white">Оборона на паузе</h3>
            <p className="text-xs text-slate-400">
              Тап по герою выбирает его для перемещения или фокуса атаки, тап по врагу задаёт «Фокус огня», а тап по турели показывает радиус.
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
