import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, ShieldAlert, SkipForward, Sparkles } from 'lucide-react';
import { ActiveTutorialHint } from '../data/tutorialConfig';
import { soundEngine } from '../audio/soundEngine';
import { IskraAvatar } from './IskraAvatar';

interface RectBox {
  left: number;
  top: number;
  width: number;
  height: number;
  containerW: number;
  containerH: number;
}

interface TutorialOverlayProps {
  hint: ActiveTutorialHint | null;
  onSkip: () => void;
  onAcknowledge?: (hint: ActiveTutorialHint) => void;
}

/**
 * Interactive spotlight onboarding overlay guided by AI assistant «Искра».
 * Uses a 4-strip scrim cutout so the highlighted button remains bright and
 * 100% natively clickable, with automatic smart positioning above/below the target.
 */
export const TutorialOverlay: React.FC<TutorialOverlayProps> = ({
  hint,
  onSkip,
  onAcknowledge,
}) => {
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const [rect, setRect] = useState<RectBox | null>(null);
  const lastScrolledSelectorRef = useRef<string | null>(null);

  const selector = hint?.targetSelector ?? null;

  useLayoutEffect(() => {
    if (!selector) {
      setRect(null);
      lastScrolledSelectorRef.current = null;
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

      if (lastScrolledSelectorRef.current !== selector) {
        lastScrolledSelectorRef.current = selector;
        try {
          target.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
        } catch {
          // Ignore scrollIntoView errors in non-scrollable containers
        }
      }

      const tRect = target.getBoundingClientRect();
      if (tRect.width < 4 || tRect.height < 4) {
        setRect(null);
        return;
      }

      const pad = 5;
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
    const intervalId = window.setInterval(measure, 180);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearInterval(intervalId);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [selector]);

  if (!hint) return null;

  const hasHole = Boolean(rect);
  const holeTop = rect?.top ?? 0;
  const holeLeft = rect?.left ?? 0;
  const holeWidth = rect?.width ?? 0;
  const holeHeight = rect?.height ?? 0;
  const holeBottom = holeTop + holeHeight;
  const holeRight = holeLeft + holeWidth;
  const holeCenterX = holeLeft + holeWidth / 2;
  const holeCenterY = holeTop + holeHeight / 2;
  const containerW = rect?.containerW ?? 400;
  const containerH = rect?.containerH ?? 760;

  // Place Iskra card ABOVE the spotlight if target sits in the lower half, otherwise BELOW
  const placeAbove = hasHole ? holeCenterY > containerH * 0.52 : false;
  const arrowLeft = Math.max(26, Math.min(containerW - 26, holeCenterX));

  const cardStyle: React.CSSProperties = hasHole
    ? placeAbove
      ? {
          bottom: Math.max(16, containerH - holeTop + 18),
        }
      : {
          top: Math.min(containerH - 170, holeBottom + 18),
        }
    : {
        bottom: 84,
      };

  return (
    <div
      ref={overlayRef}
      role="dialog"
      aria-label={hint.title}
      className="pointer-events-none absolute inset-0 z-[35] overflow-hidden"
    >
      {/* 4-strip click-through scrim around the spotlight cutout */}
      {hasHole ? (
        <>
          {/* Top strip */}
          <div
            className="pointer-events-auto absolute left-0 right-0 top-0 bg-slate-950/65 transition-all duration-200"
            style={{ height: Math.max(0, holeTop) }}
          />
          {/* Bottom strip */}
          <div
            className="pointer-events-auto absolute bottom-0 left-0 right-0 bg-slate-950/65 transition-all duration-200"
            style={{ top: Math.max(0, holeBottom) }}
          />
          {/* Left strip */}
          <div
            className="pointer-events-auto absolute left-0 bg-slate-950/65 transition-all duration-200"
            style={{
              top: holeTop,
              height: holeHeight,
              width: Math.max(0, holeLeft),
            }}
          />
          {/* Right strip */}
          <div
            className="pointer-events-auto absolute right-0 bg-slate-950/65 transition-all duration-200"
            style={{
              top: holeTop,
              height: holeHeight,
              left: Math.max(0, holeRight),
            }}
          />

          {/* Bright glowing cutout ring (pointer-events-none so the real button underneath receives clicks!) */}
          <div
            className="pointer-events-none absolute rounded-xl border-2 border-teal-300 transition-all duration-200"
            style={{
              left: holeLeft,
              top: holeTop,
              width: holeWidth,
              height: holeHeight,
              boxShadow: '0 0 0 2px rgba(45, 212, 191, 0.28), 0 0 22px rgba(45, 212, 191, 0.65)',
            }}
          />

          {/* Pulsing pointer arrow pointing straight at the highlighted control */}
          <div
            className="pointer-events-none absolute z-10 -translate-x-1/2 animate-bounce text-teal-300 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]"
            style={{
              left: arrowLeft,
              ...(placeAbove
                ? { top: Math.max(8, holeTop - 22) }
                : { top: Math.min(containerH - 28, holeBottom + 2) }),
            }}
          >
            {placeAbove ? (
              <ChevronDown className="h-5 w-5 stroke-[2.75]" />
            ) : (
              <ChevronUp className="h-5 w-5 stroke-[2.75]" />
            )}
          </div>
        </>
      ) : null}

      {/* Compact Sci-Fi Iskra Dialog Card */}
      <div
        className="pointer-events-auto absolute left-3 right-3 z-20 transition-all duration-200"
        style={cardStyle}
      >
        <div className="rounded-2xl border border-teal-400/55 bg-[#0A1324]/95 p-3 shadow-[0_14px_34px_rgba(2,6,23,0.85)] backdrop-blur-md">
          <div className="flex items-start gap-2.5">
            <div className="shrink-0 pt-0.5">
              <IskraAvatar size={36} accentColor="#2DD4BF" mood={hint.mood} />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                  <span className="shrink-0 rounded bg-teal-400/20 px-1.5 py-0.5 font-mono-num text-xs font-bold text-teal-300">
                    {hint.stepNumber}/{hint.totalSteps}
                  </span>
                  <span className="min-w-0 break-words font-display text-[13px] font-bold leading-tight tracking-tight text-teal-200">
                    {hint.title}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.uiClick();
                    onSkip();
                  }}
                  aria-label="Пропустить обучение"
                  className="flex min-h-[40px] shrink-0 items-center gap-1 rounded-md border border-slate-700/80 bg-slate-900/90 px-2 py-1 text-xs font-semibold text-slate-300 transition-colors hover:border-slate-500 hover:text-white active:scale-95"
                >
                  <SkipForward className="h-3 w-3" />
                  <span>Пропустить</span>
                </button>
              </div>

              <p className="mt-1.5 text-sm leading-snug text-slate-100">{hint.message}</p>

              {hint.ackLabel && onAcknowledge && (
                <div className="mt-2.5 flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.uiClick();
                      onAcknowledge(hint);
                    }}
                    className="rounded-lg bg-teal-400/20 px-3.5 py-1.5 text-[13px] font-semibold text-teal-200 ring-1 ring-teal-400/45 transition-colors hover:bg-teal-400/30 active:scale-95"
                  >
                    {hint.ackLabel}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface CombatTutorialBannerProps {
  variant: 'controls' | 'skill' | 'boss';
  title: string;
  message: string;
  /** Optional countdown in seconds (used for Boss 2.5s soft-pause) */
  remainingSeconds?: number;
  totalSeconds?: number;
  onDismiss: () => void;
  onSkipAll: () => void;
}

/**
 * Compact combat-time Iskra onboarding banners (Step 1 controls, Step 1 skill callout, Step 4 boss dodge).
 * Strictly concise (1–2 short sentences), mobile-safe, never traps the player.
 */
export const CombatTutorialBanner: React.FC<CombatTutorialBannerProps> = ({
  variant,
  title,
  message,
  remainingSeconds,
  totalSeconds,
  onDismiss,
  onSkipAll,
}) => {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => setMounted(true));
    return () => window.cancelAnimationFrame(id);
  }, []);

  if (variant === 'controls') {
    return (
      <div
        className={`pointer-events-none absolute inset-x-3 top-14 z-30 transition-all duration-200 ${
          mounted ? 'translate-y-0 opacity-100' : '-translate-y-2 opacity-0'
        }`}
      >
        <div className="pointer-events-auto rounded-2xl border border-teal-400/60 bg-[#0A1324]/92 px-3 py-2.5 shadow-[0_10px_28px_rgba(2,6,23,0.85)] backdrop-blur-md">
          <div className="flex items-start gap-2.5">
            <div className="shrink-0 pt-0.5">
              <IskraAvatar size={32} accentColor="#2DD4BF" mood="victory" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1 font-display text-[13px] font-bold text-teal-300">
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  <span>{title}</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.uiClick();
                    onSkipAll();
                  }}
                  className="shrink-0 rounded border border-slate-700 bg-slate-900/90 px-2 py-0.5 text-xs font-semibold text-slate-300 hover:text-white"
                >
                  Пропустить
                </button>
              </div>
              <p className="mt-1 text-sm leading-snug text-slate-100">{message}</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (variant === 'skill') {
    return (
      <div
        className={`pointer-events-none absolute inset-x-3 bottom-2 z-30 transition-all duration-200 ${
          mounted ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'
        }`}
      >
        <div className="pointer-events-auto rounded-xl border border-amber-400/70 bg-[#121626]/95 px-3 py-2 shadow-[0_8px_24px_rgba(2,6,23,0.9)] backdrop-blur-md">
          <div className="flex items-center gap-2.5">
            <IskraAvatar size={28} accentColor="#FBBF24" mood="victory" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-[13px] font-bold text-amber-300">
                  {title}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.uiClick();
                    onSkipAll();
                  }}
                  className="shrink-0 rounded border border-slate-700 bg-slate-900/90 px-2 py-0.5 text-xs font-semibold text-slate-300 hover:text-white"
                >
                  Пропустить
                </button>
              </div>
              <p className="mt-1 text-sm font-medium leading-snug text-slate-100">
                {message}
              </p>
            </div>
          </div>
        </div>
        {/* Arrow pointing down toward the first active skill button */}
        <div className="ml-[16%] mt-0.5 inline-flex -translate-x-1/2 animate-bounce text-amber-300 drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]">
          <ChevronDown className="h-5 w-5 stroke-[2.75]" />
        </div>
      </div>
    );
  }

  // variant === 'boss' (Step 4: soft 2.5s pause banner)
  const pct =
    remainingSeconds !== undefined && totalSeconds && totalSeconds > 0
      ? Math.max(0, Math.min(100, (remainingSeconds / totalSeconds) * 100))
      : 0;

  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/62 px-4 backdrop-blur-[1px]"
      onClick={() => {
        soundEngine.uiClick();
        onDismiss();
      }}
    >
      <div
        className={`w-full max-w-[360px] rounded-2xl border border-rose-400/65 bg-[#120D1C]/96 p-3.5 shadow-[0_18px_40px_rgba(2,6,23,0.92)] transition-all duration-200 ${
          mounted ? 'scale-100 opacity-100' : 'scale-95 opacity-0'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-2.5">
          <div className="shrink-0 pt-0.5">
            <IskraAvatar size={38} accentColor="#FB7185" mood="alert" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1 font-display text-sm font-bold text-rose-300">
                <ShieldAlert className="h-4 w-4 shrink-0" />
                <span>{title}</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  soundEngine.uiClick();
                  onSkipAll();
                }}
                className="shrink-0 rounded border border-slate-700 bg-slate-900/90 px-2 py-0.5 text-xs font-semibold text-slate-300 hover:text-white"
              >
                Пропустить
              </button>
            </div>
            <p className="mt-1.5 text-sm leading-snug text-slate-100">{message}</p>
          </div>
        </div>

        {/* Soft pause countdown bar */}
        <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-rose-400 to-teal-300 transition-all duration-100"
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="mt-2.5 flex items-center justify-between gap-2">
          <span className="font-mono-num text-xs text-slate-300">
            Бой продолжится через {(remainingSeconds ?? 0).toFixed(1)}с
          </span>
          <button
            type="button"
            onClick={() => {
              soundEngine.uiClick();
              onDismiss();
            }}
            className="rounded-lg bg-teal-400 px-3.5 py-1.5 text-sm font-bold text-slate-950 transition-transform active:scale-95"
          >
            В бой!
          </button>
        </div>
      </div>
    </div>
  );
};
