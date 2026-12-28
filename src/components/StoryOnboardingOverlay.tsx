import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Flame, Radio, ShieldAlert, Skull, Sparkles, Zap } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import {
  StorySpotlightSpec,
  StoryUnlockBanner,
} from '../systems/storyOnboarding';
import { IskraAvatar } from './IskraAvatar';
import { ResourceIcon } from './ResourceIcon';

interface RectBox {
  left: number;
  top: number;
  width: number;
  height: number;
  containerW: number;
  containerH: number;
}

interface StoryOnboardingOverlayProps {
  /** Phase 0 full-screen awakening cinematic (3-4 sec) before Battle 1.1 */
  showIntroCinematic: boolean;
  onFinishIntroCinematic: () => void;
  /** Dramatic full-screen Deep Raid unlock cinematic (after Act III / Sector 30 Boss or Admin preview) */
  showDeepRaidUnlockAnim?: boolean;
  onFinishDeepRaidUnlockAnim?: () => void;
  /** Holographic "СИСТЕМА РАЗБЛОКИРОВАНА / ДОСТУП ОТКРЫТ" banner */
  unlockBanner: StoryUnlockBanner | null;
  onDismissUnlockBanner: () => void;
  /** Hard spotlight overlay for interactive actions (no Skip button for regular players in Act 1 Sector 1) */
  spotlight: StorySpotlightSpec | null;
  onSpotlightAction?: (spec: StorySpotlightSpec) => void;
  onDismissSpotlightLater?: (spec: StorySpotlightSpec) => void;
}

export const StoryOnboardingOverlay: React.FC<StoryOnboardingOverlayProps> = ({
  showIntroCinematic,
  onFinishIntroCinematic,
  showDeepRaidUnlockAnim = false,
  onFinishDeepRaidUnlockAnim,
  unlockBanner,
  onDismissUnlockBanner,
  spotlight,
  onSpotlightAction,
  onDismissSpotlightLater,
}) => {
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [rect, setRect] = useState<RectBox | null>(null);
  const [cardHeight, setCardHeight] = useState<number>(176);
  const lastScrolledRef = useRef<string | null>(null);
  const [introBeat, setIntroBeat] = useState<0 | 1 | 2 | 3>(0);
  const [raidBeat, setRaidBeat] = useState<0 | 1 | 2 | 3>(0);

  // Deep Raid dramatic unlock cinematic timeline
  useEffect(() => {
    if (!showDeepRaidUnlockAnim) {
      setRaidBeat(0);
      return;
    }
    setRaidBeat(0);
    soundEngine.actUnlockRumble();
    const t1 = window.setTimeout(() => {
      setRaidBeat(1);
      soundEngine.actSectorBlast(2);
    }, 450);
    const t2 = window.setTimeout(() => {
      setRaidBeat(2);
      soundEngine.actUnlockFinale();
    }, 1250);
    const t3 = window.setTimeout(() => {
      setRaidBeat(3);
    }, 1950);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [showDeepRaidUnlockAnim]);

  // Phase 0 cinematic timeline: deliberate, readable beats; NO auto-skip — player clicks "Вступить в бой"
  useEffect(() => {
    if (!showIntroCinematic) {
      setIntroBeat(0);
      return;
    }
    setIntroBeat(0);
    const t1 = window.setTimeout(() => setIntroBeat(1), 350);
    const t2 = window.setTimeout(() => setIntroBeat(2), 1650);
    const t3 = window.setTimeout(() => setIntroBeat(3), 2750);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [showIntroCinematic]);

  const selector = spotlight?.targetSelector ?? null;

  useLayoutEffect(() => {
    if (!spotlight || showIntroCinematic || showDeepRaidUnlockAnim || unlockBanner) return;
    if (cardRef.current) {
      const h = cardRef.current.offsetHeight;
      if (h > 40 && Math.abs(h - cardHeight) > 4) {
        setCardHeight(h);
      }
    }
  }, [spotlight?.id, rect, showIntroCinematic, showDeepRaidUnlockAnim, unlockBanner, cardHeight]);

  useLayoutEffect(() => {
    if (!selector || showIntroCinematic || showDeepRaidUnlockAnim || unlockBanner) {
      setRect(null);
      lastScrolledRef.current = null;
      return;
    }

    const measure = () => {
      const container = overlayRef.current;
      if (!container) return;
      const target = document.querySelector(selector) as HTMLElement | null;
      const cRect = container.getBoundingClientRect();
      if (!target) {
        setRect(null);
        return;
      }
      if (lastScrolledRef.current !== selector) {
        lastScrolledRef.current = selector;
        try {
          target.scrollIntoView({ behavior: 'auto', block: 'center', inline: 'nearest' });
        } catch {
          // ignore
        }
      }
      const tRect = target.getBoundingClientRect();
      if (tRect.width < 4 || tRect.height < 4) {
        setRect(null);
        return;
      }
      const pad = 6;
      const left = Math.max(2, tRect.left - cRect.left - pad);
      const top = Math.max(2, tRect.top - cRect.top - pad);
      const right = Math.min(cRect.width - 2, tRect.right - cRect.left + pad);
      const bottom = Math.min(cRect.height - 2, tRect.bottom - cRect.top + pad);
      setRect({
        left,
        top,
        width: Math.max(12, right - left),
        height: Math.max(12, bottom - top),
        containerW: cRect.width,
        containerH: cRect.height,
      });
    };

    measure();
    const rafId = window.requestAnimationFrame(measure);
    const intervalId = window.setInterval(measure, 160);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearInterval(intervalId);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [selector, showIntroCinematic, showDeepRaidUnlockAnim, unlockBanner]);

  // ==================== 0. DEEP RAID UNLOCK CINEMATIC ====================
  if (showDeepRaidUnlockAnim) {
    return (
      <div
        role="dialog"
        aria-label="Глубокий Рейд открыт"
        className={`absolute inset-0 z-[72] flex flex-col items-center justify-center overflow-hidden bg-[#06030D] px-4 text-center ${
          raidBeat === 1 ? 'act-reveal-shake' : ''
        }`}
      >
        {/* Background crimson/fuchsia rift glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-700"
          style={{
            opacity: raidBeat >= 1 ? 1 : 0.35,
            background:
              'radial-gradient(circle at 50% 34%, rgba(232,121,249,0.28) 0%, rgba(225,29,72,0.16) 36%, rgba(6,3,13,0.96) 76%)',
          }}
        />

        {/* Diagonal dimensional rift tear — strictly behind top ambiance, never slicing the title or skull */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-[-20%] top-[11%] h-[2px] -rotate-6 bg-gradient-to-r from-transparent via-fuchsia-400/55 to-transparent transition-all duration-700"
          style={{
            opacity: raidBeat >= 1 ? 0.65 : 0.15,
            transform: `rotate(-6deg) scaleX(${raidBeat >= 1 ? 1 : 0.2})`,
          }}
        />

        {/* Top-right Skip button */}
        {onFinishDeepRaidUnlockAnim && (
          <button
            type="button"
            onClick={() => {
              soundEngine.uiClick();
              onFinishDeepRaidUnlockAnim();
            }}
            className="absolute right-3.5 top-3.5 z-20 inline-flex min-h-[36px] items-center gap-0.5 rounded-lg border border-fuchsia-400/35 bg-slate-950/75 px-2.5 py-1 text-[11px] font-bold text-fuchsia-200 transition-colors hover:bg-fuchsia-950/60"
          >
            <span>Пропустить</span>
          </button>
        )}

        <div className="relative z-10 w-full max-w-[336px] space-y-3">
          {/* Emblem & breach shockwave rings */}
          <div className="relative mx-auto flex h-20 w-20 items-center justify-center">
            {raidBeat >= 1 && (
              <>
                <div
                  aria-hidden="true"
                  className="story-sonar-ring pointer-events-none absolute -inset-2 rounded-full border-2 border-fuchsia-400/80"
                />
                <div
                  aria-hidden="true"
                  className="story-sonar-ring-delayed pointer-events-none absolute -inset-2 rounded-full border-2 border-rose-500/75"
                />
              </>
            )}
            <div
              className={`flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-fuchsia-400/80 bg-gradient-to-br from-fuchsia-950/90 via-rose-950/90 to-slate-950 transition-all duration-500 ${
                raidBeat >= 1 ? 'scale-100 opacity-100' : 'scale-50 opacity-0'
              }`}
            >
              <Skull className="h-8 w-8 text-fuchsia-300" />
            </div>
          </div>

          {/* Unlock title */}
          <div
            className={`transition-all duration-500 ${
              raidBeat >= 1 ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0'
            }`}
          >
            <div className="font-mono-num text-[11px] font-extrabold tracking-[0.24em] text-rose-400 uppercase">
              РАЗЛОМ ПРОРВАН · НОВЫЙ РЕЖИМ
            </div>
            <h2 className="font-display mt-1 bg-gradient-to-r from-fuchsia-200 via-white to-rose-200 bg-clip-text text-xl font-black tracking-tight text-transparent">
              ГЛУБОКИЙ РЕЙД ОТКРЫТ
            </h2>
          </div>

          {/* Swarm intercept + Iskra briefing */}
          <div
            className={`space-y-2 transition-all duration-500 ${
              raidBeat >= 2 ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'
            }`}
          >
            <div className="rounded-xl border border-rose-500/55 bg-rose-950/35 p-2.5 text-left">
              <div className="flex items-start gap-2">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-rose-500/60 bg-rose-950/85">
                  <Radio className="h-4 w-4 text-rose-400 animate-pulse" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-mono-num text-[11px] font-bold tracking-wider text-rose-400 uppercase">
                    ПЕРЕХВАТ РОЯ · ГЛУБИННЫЙ КОНТУР
                  </div>
                  <p className="mt-0.5 text-[11.5px] leading-snug text-rose-100">
                    «Защитный барьер III Акта разрушен. Активировать стражей аномальных секторов!»
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-fuchsia-400/45 bg-slate-950/90 p-2.5 text-left">
              <div className="flex items-start gap-2">
                <IskraAvatar size={34} accentColor="#E879F9" mood="alert" className="shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="font-mono-num text-[11px] font-bold tracking-wider text-fuchsia-300 uppercase">
                    ИИ-Навигатор «Искра»
                  </div>
                  <p className="mt-0.5 text-[11.5px] leading-snug text-slate-100">
                    Командир, мы пробились в «Глубокий Рейд»! Пройдём короткую тренировочную вылазку на 3 волны (в полных рейдах — 7 комнат с Боссом), чтобы освоить мутаторы риска.
                  </p>
                </div>
              </div>

              <div className="mt-2 grid grid-cols-3 gap-1.5 border-t border-slate-800/80 pt-2 text-center">
                <div className="rounded-lg bg-slate-900/90 px-1.5 py-1">
                  <Flame className="mx-auto h-3.5 w-3.5 text-fuchsia-300" />
                  <div className="mt-0.5 text-[11px] font-bold text-slate-200">Ротации 1ч</div>
                </div>
                <div className="rounded-lg bg-slate-900/90 px-1.5 py-1">
                  <Zap className="mx-auto h-3.5 w-3.5 text-amber-300" />
                  <div className="mt-0.5 text-[11px] font-bold text-slate-200">Мутаторы</div>
                </div>
                <div className="rounded-lg bg-slate-900/90 px-1.5 py-1">
                  <div className="flex justify-center">
                    <ResourceIcon type="swarmCores" size={14} />
                  </div>
                  <div className="mt-0.5 text-[11px] font-bold text-slate-200">Ядра Роя</div>
                </div>
              </div>
            </div>
          </div>

          {/* CTA button */}
          <div
            className={`pt-1.5 transition-all duration-500 ${
              raidBeat >= 3 ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-4 opacity-0'
            }`}
          >
            <div className="relative">
              <div
                aria-hidden="true"
                className="story-sonar-ring pointer-events-none absolute -inset-1 rounded-xl border-2 border-fuchsia-400/80"
              />
              <button
                type="button"
                onClick={() => {
                  soundEngine.uiClick();
                  onFinishDeepRaidUnlockAnim?.();
                }}
                className="relative flex w-full items-center justify-center gap-2 rounded-xl border-2 border-fuchsia-300 bg-gradient-to-r from-fuchsia-400 via-rose-400 to-amber-300 py-3 text-xs font-extrabold tracking-wider text-slate-950 uppercase transition-transform active:scale-[0.97]"
              >
                <Flame className="h-4 w-4 text-slate-950" />
                <span>Перейти к обучению Рейда</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==================== 1. PHASE 0: AWAKENING CINEMATIC ====================
  if (showIntroCinematic) {
    return (
      <div
        role="dialog"
        aria-label="Аварийное пробуждение"
        onClick={() => {
          if (introBeat < 3) setIntroBeat(3);
        }}
        className="absolute inset-0 z-[70] flex flex-col items-center justify-center overflow-hidden bg-[#04070F] px-5 text-center"
      >
        {/* Subtle horizontal turquoise scanline — stays in upper ambiance, never slices button hint */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-teal-400/55 to-transparent animate-pulse"
          style={{ top: introBeat === 0 ? '14%' : introBeat === 1 ? '18%' : '22%', transition: 'top 0.7s ease-out' }}
        />

        <div className="relative z-10 w-full max-w-[330px] space-y-3.5">
          <div className="font-mono-num text-[11px] font-bold tracking-[0.26em] text-teal-400/90 uppercase">
            РУБЕЖ · АВАРИЙНЫЙ ПРОТОКОЛ
          </div>

          {/* Beat 1: Iskra terminal */}
          <div
            className={`rounded-2xl border border-teal-400/45 bg-slate-950/90 p-3.5 text-left transition-all duration-500 ${
              introBeat >= 1 ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0'
            }`}
          >
            <div className="flex items-start gap-2.5">
              <IskraAvatar size={40} mood="alert" />
              <div className="min-w-0 flex-1">
                <div className="font-mono-num text-[11px] font-bold tracking-wider text-teal-300 uppercase">
                  ИИ-Навигатор «Искра»
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-100">
                  Системы Бастиона выведены из стазиса. Внимание, Командир — авангард Роя уже в периметре!
                </p>
              </div>
            </div>
          </div>

          {/* Beat 2: Swarm red glitch intercept */}
          <div
            className={`rounded-2xl border border-rose-500/60 bg-rose-950/35 p-3.5 text-left transition-all duration-500 ${
              introBeat >= 2 ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0'
            }`}
          >
            <div className="flex items-start gap-2.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-500/60 bg-rose-950/80">
                <Radio className="h-5 w-5 text-rose-400 animate-pulse" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-mono-num text-[11px] font-bold tracking-wider text-rose-400 uppercase">
                  ПЕРЕХВАТ СИГНАЛА · РОЙ
                </div>
                <p className="mt-1 text-xs font-medium leading-relaxed text-rose-100">
                  «Обнаружен уцелевший сектор. Начать зачистку.»
                </p>
              </div>
            </div>
          </div>

          <div
            className={`pt-2 transition-all duration-500 ${
              introBeat >= 3 ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-4 opacity-0'
            }`}
          >
            <div className="relative">
              <div
                aria-hidden="true"
                className="story-sonar-ring pointer-events-none absolute -inset-1 rounded-xl border-2 border-teal-400/75"
              />
              <button
                type="button"
                onClick={() => {
                  soundEngine.uiClick();
                  onFinishIntroCinematic();
                }}
                className="relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-xl border-2 border-teal-300 bg-gradient-to-r from-teal-400 to-cyan-300 py-3 text-xs font-extrabold tracking-wider text-slate-950 uppercase shadow-[0_0_24px_rgba(45,212,191,0.45)] transition-transform active:scale-[0.97]"
              >
                <Zap className="h-4 w-4 text-slate-950" />
                <span>Вступить в бой</span>
              </button>
            </div>
            <div className="mt-2 flex items-center justify-center gap-1 font-mono-num text-[11px] font-semibold text-teal-300/90 animate-pulse">
              <ChevronUp className="h-3.5 w-3.5" />
              <span>Нажмите, чтобы начать первый бой</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==================== 2. HOLOGRAPHIC UNLOCK / STORY BANNER ====================
  if (unlockBanner) {
    const isSwarm = unlockBanner.speaker === 'swarm';
    const borderClass =
      unlockBanner.accent === 'crimson'
        ? 'border-rose-500/65 bg-gradient-to-b from-rose-950/90 to-slate-950/95'
        : unlockBanner.accent === 'amber'
          ? 'border-amber-400/65 bg-gradient-to-b from-amber-950/85 to-slate-950/95'
          : unlockBanner.accent === 'violet'
            ? 'border-violet-400/65 bg-gradient-to-b from-violet-950/85 to-slate-950/95'
            : 'border-teal-400/65 bg-gradient-to-b from-teal-950/85 to-slate-950/95';
    const tagColor =
      unlockBanner.accent === 'crimson'
        ? 'text-rose-300'
        : unlockBanner.accent === 'amber'
          ? 'text-amber-300'
          : unlockBanner.accent === 'violet'
            ? 'text-violet-300'
            : 'text-teal-300';

    return (
      <div
        role="dialog"
        aria-label={unlockBanner.title}
        className="absolute inset-0 z-[65] flex items-center justify-center bg-slate-950/80 px-4 backdrop-blur-[2px]"
      >
        <div
          className={`story-holo-pop relative w-full max-w-[332px] overflow-hidden rounded-2xl border p-4 shadow-2xl ${borderClass}`}
        >
          {/* Holographic top scanline bar */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-teal-300 to-transparent opacity-80"
          />

          <div className="flex items-center justify-between gap-2">
            <span className={`font-mono-num text-[11px] font-extrabold tracking-[0.2em] uppercase ${tagColor}`}>
              {unlockBanner.tag}
            </span>
            {unlockBanner.resourceIcon ? (
              <ResourceIcon type={unlockBanner.resourceIcon} size={18} />
            ) : (
              <Sparkles className={`h-4 w-4 ${tagColor}`} />
            )}
          </div>

          <h3 className="font-display mt-1.5 text-base font-bold text-white">
            {unlockBanner.title}
          </h3>
          <p className="text-[11px] font-medium text-slate-300">{unlockBanner.subtitle}</p>

          <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-slate-800/90 bg-slate-950/75 p-2.5">
            {isSwarm ? (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-rose-500/50 bg-rose-950/70">
                <ShieldAlert className="h-4 w-4 text-rose-400" />
              </div>
            ) : (
              <IskraAvatar size={36} mood="calm" />
            )}
            <div className="min-w-0 flex-1">
              <div className={`font-mono-num text-[11px] font-bold uppercase ${isSwarm ? 'text-rose-400' : 'text-teal-300'}`}>
                {isSwarm ? 'ПЕРЕХВАТ РОЯ' : 'Искра'}
              </div>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-100">
                {unlockBanner.dialogue}
              </p>
              {unlockBanner.secondaryDialogue && (
                <p className="mt-1 text-[11px] leading-snug text-slate-300">
                  {unlockBanner.secondaryDialogue}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.uiClick();
              onDismissUnlockBanner();
            }}
            className="mt-3.5 w-full rounded-xl bg-teal-400 py-2.5 text-xs font-extrabold tracking-wide text-slate-950 transition-transform active:scale-[0.98]"
          >
            Принято
          </button>
        </div>
      </div>
    );
  }

  // ==================== 3. HARD SPOTLIGHT OVERLAY ====================
  if (!spotlight) return null;

  const hasHole = Boolean(rect);
  const holeTop = rect?.top ?? 0;
  const holeLeft = rect?.left ?? 0;
  const holeWidth = rect?.width ?? 0;
  const holeHeight = rect?.height ?? 0;
  const holeBottom = holeTop + holeHeight;
  const holeRight = holeLeft + holeWidth;
  const holeCenterX = holeLeft + holeWidth / 2;
  const holeCenterY = holeTop + holeHeight / 2;
  const containerW = rect?.containerW ?? 390;
  const containerH = rect?.containerH ?? 800;

  const placeAbove = hasHole ? holeCenterY > containerH * 0.52 : false;
  const arrowLeft = Math.max(26, Math.min(containerW - 26, holeCenterX));

  const cardStyle: React.CSSProperties = hasHole
    ? placeAbove
      ? { bottom: Math.max(14, Math.min(containerH - cardHeight - 16, containerH - holeTop + 44)) }
      : { top: Math.max(12, Math.min(containerH - cardHeight - 16, holeBottom + 44)) }
    : { bottom: 82 };

  const displayMessage =
    spotlight.id === 'story_claim_first_quest' && !hasHole
      ? 'Все доступные награды уже собраны — переходи к штурму Главного Босса Сектора 1!'
      : spotlight.message;

  const accentHex =
    spotlight.accent === 'crimson'
      ? '#FB7185'
      : spotlight.accent === 'amber'
        ? '#FBBF24'
        : '#2DD4BF';

  const ringBorder =
    spotlight.accent === 'crimson'
      ? 'border-rose-400'
      : spotlight.accent === 'amber'
        ? 'border-amber-300'
        : 'border-teal-300';

  const badgeBg =
    spotlight.accent === 'crimson'
      ? 'bg-rose-500 text-white border-rose-200'
      : spotlight.accent === 'amber'
        ? 'bg-amber-400 text-slate-950 border-amber-100'
        : 'bg-teal-400 text-slate-950 border-teal-100';

  const cardBorder =
    spotlight.accent === 'crimson'
      ? 'border-rose-500/80'
      : spotlight.accent === 'amber'
        ? 'border-amber-400/80'
        : 'border-teal-400/80';

  return (
    <div
      ref={overlayRef}
      role="dialog"
      aria-label={spotlight.title}
      className="pointer-events-none absolute inset-0 z-[55] overflow-hidden"
    >
      {/* 4-strip click-blocking dark scrim around spotlight hole */}
      {hasHole ? (
        <>
          <div
            className="pointer-events-auto absolute left-0 right-0 top-0 bg-[#04070F]/80 transition-all duration-200"
            style={{ height: Math.max(0, holeTop) }}
          />
          <div
            className="pointer-events-auto absolute bottom-0 left-0 right-0 bg-[#04070F]/80 transition-all duration-200"
            style={{ top: Math.max(0, holeBottom) }}
          />
          <div
            className="pointer-events-auto absolute left-0 bg-[#04070F]/80 transition-all duration-200"
            style={{ top: holeTop, height: holeHeight, width: Math.max(0, holeLeft) }}
          />
          <div
            className="pointer-events-auto absolute right-0 bg-[#04070F]/80 transition-all duration-200"
            style={{ top: holeTop, height: holeHeight, left: Math.max(0, holeRight) }}
          />

          {/* Expanding double radar sonar rings around target — clamped inside viewport edges */}
          <div
            aria-hidden="true"
            className={`story-sonar-ring pointer-events-none absolute rounded-2xl border-2 ${ringBorder}`}
            style={{
              left: Math.max(4, holeLeft - 1),
              top: Math.max(4, holeTop - 1),
              width: Math.min(containerW - 8, holeWidth + 2),
              height: Math.min(containerH - 8, holeHeight + 2),
            }}
          />
          <div
            aria-hidden="true"
            className={`story-sonar-ring-delayed pointer-events-none absolute rounded-2xl border-2 ${ringBorder}`}
            style={{
              left: Math.max(4, holeLeft - 1),
              top: Math.max(4, holeTop - 1),
              width: Math.min(containerW - 8, holeWidth + 2),
              height: Math.min(containerH - 8, holeHeight + 2),
            }}
          />

          {/* High-contrast inner target border + tactical corner lock brackets */}
          <div
            aria-hidden="true"
            className={`story-bracket-pulse pointer-events-none absolute rounded-xl border-2 ${ringBorder}`}
            style={{
              left: holeLeft,
              top: holeTop,
              width: holeWidth,
              height: holeHeight,
              boxShadow: `0 0 20px ${accentHex}70, inset 0 0 12px ${accentHex}45`,
            }}
          >
            <span className={`absolute -left-1 -top-1 h-3 w-3 rounded-tl-md border-l-[3px] border-t-[3px] ${ringBorder}`} />
            <span className={`absolute -right-1 -top-1 h-3 w-3 rounded-tr-md border-r-[3px] border-t-[3px] ${ringBorder}`} />
            <span className={`absolute -bottom-1 -left-1 h-3 w-3 rounded-bl-md border-b-[3px] border-l-[3px] ${ringBorder}`} />
            <span className={`absolute -bottom-1 -right-1 h-3 w-3 rounded-br-md border-b-[3px] border-r-[3px] ${ringBorder}`} />
          </div>

          {/* Animated moving "НАЖМИ" directional pointer pointing straight at the highlighted area */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute z-10 flex -translate-x-1/2 flex-col items-center ${
              placeAbove ? 'story-pointer-down' : 'story-pointer-up'
            }`}
            style={{
              left: arrowLeft,
              top: placeAbove
                ? Math.max(8, holeTop - 38)
                : Math.min(containerH - 42, holeBottom + 6),
            }}
          >
            {!placeAbove && (
              <ChevronUp className="h-5 w-5 -mb-1 drop-shadow" style={{ color: accentHex }} />
            )}
            <span
              className={`rounded-full border px-2.5 py-0.5 font-mono-num text-[11px] font-extrabold tracking-wider uppercase shadow-lg ${badgeBg}`}
            >
              НАЖМИ
            </span>
            {placeAbove && (
              <ChevronDown className="h-5 w-5 -mt-1 drop-shadow" style={{ color: accentHex }} />
            )}
          </div>
        </>
      ) : null}

      {/* Iskra / Swarm compact dialogue card (auto-positioned, zero overlap with target) */}
      <div
        ref={cardRef}
        key={spotlight.id}
        className="story-holo-pop pointer-events-auto absolute inset-x-3 transition-all duration-200"
        style={cardStyle}
      >
        <div
          className={`rounded-2xl border bg-[#080F1E]/96 p-3 shadow-2xl backdrop-blur-md ${cardBorder}`}
        >
          <div className="flex items-start gap-2.5">
            {spotlight.speaker === 'swarm' ? (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-500/60 bg-rose-950/75">
                <Radio className="h-5 w-5 text-rose-400 animate-pulse" />
              </div>
            ) : (
              <IskraAvatar
                size={40}
                mood={spotlight.accent === 'crimson' ? 'alert' : 'calm'}
              />
            )}
            <div className="min-w-0 flex-1">
              {spotlight.phaseLabel && (
                <div className="font-mono-num text-[11px] font-bold tracking-[0.18em] text-teal-400 uppercase">
                  {spotlight.phaseLabel}
                </div>
              )}
              <div className="mt-0.5 text-xs font-bold text-white">{spotlight.title}</div>
              <p className="mt-0.5 text-[11.5px] leading-snug text-slate-200">
                {displayMessage}
              </p>

              {(spotlight.actionButtonLabel || spotlight.allowDismissLater) && (
                <div className="mt-2 flex items-center gap-2">
                  {spotlight.actionButtonLabel && onSpotlightAction && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.uiClick();
                        onSpotlightAction(spotlight);
                      }}
                      className="rounded-lg bg-teal-400 px-3 py-1.5 text-[11px] font-extrabold text-slate-950 transition-transform active:scale-95"
                    >
                      {spotlight.actionButtonLabel}
                    </button>
                  )}
                  {spotlight.allowDismissLater && onDismissSpotlightLater && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.uiClick();
                        onDismissSpotlightLater(spotlight);
                      }}
                      className="rounded-lg border border-slate-700 bg-slate-900/90 px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 transition-colors hover:text-white active:scale-95"
                    >
                      Позже
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
