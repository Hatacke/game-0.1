import React from 'react';
import { Check, SkipForward } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import {
  markOnboardingGuideSeen,
  ONBOARDING_GUIDES,
  OnboardingGuideId,
  skipAllOnboardingGuides,
} from '../data/onboardingGuides';
import { IskraAvatar } from './IskraAvatar';

interface OnboardingTipModalProps {
  guideId: OnboardingGuideId | null;
  onClose: () => void;
}

export const OnboardingTipModal: React.FC<OnboardingTipModalProps> = ({
  guideId,
  onClose,
}) => {
  if (!guideId) return null;
  const guide = ONBOARDING_GUIDES[guideId];
  if (!guide) return null;

  const handleConfirm = () => {
    soundEngine.uiClick();
    markOnboardingGuideSeen(guide.id);
    onClose();
  };

  const handleSkipAll = () => {
    soundEngine.uiClick();
    skipAllOnboardingGuides();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/75 px-4 backdrop-blur-sm"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div
        className="w-full max-w-sm overflow-hidden rounded-3xl border bg-slate-950/95 p-5 shadow-[0_20px_50px_rgba(2,6,23,0.85)] backdrop-blur-md"
        style={{ borderColor: `${guide.accent}55` }}
      >
        <div
          className="mx-auto mb-3 h-1 w-14 rounded-full"
          style={{ backgroundColor: guide.accent }}
        />

        <div className="flex items-center gap-3">
          <div className="shrink-0">
            <IskraAvatar size={46} accentColor={guide.accent} mood={guide.mood} />
          </div>
          <div className="min-w-0 flex-1">
            <span
              className="inline-block rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide"
              style={{
                backgroundColor: `${guide.accent}22`,
                color: guide.accent,
              }}
            >
              {guide.badge}
            </span>
            <h3 className="font-display mt-0.5 text-base font-bold leading-tight text-white">
              {guide.title}
            </h3>
            <p className="text-[11px] text-slate-400">{guide.subtitle}</p>
          </div>
        </div>

        <ul className="mt-3.5 space-y-2 rounded-2xl border border-white/10 bg-slate-900/75 p-3 text-xs leading-relaxed text-slate-200">
          {guide.bullets.map((line, i) => (
            <li key={i} className="flex items-start gap-2">
              <span
                className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: guide.accent }}
              />
              <span>{line}</span>
            </li>
          ))}
        </ul>

        <div className="mt-4 flex flex-col gap-2">
          <button
            type="button"
            onClick={handleConfirm}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm font-extrabold text-slate-950 transition-transform active:scale-[0.98]"
            style={{ backgroundColor: guide.accent }}
          >
            <Check className="h-4 w-4" />
            <span>{guide.actionLabel || 'Понятно'}</span>
          </button>
          <button
            type="button"
            onClick={handleSkipAll}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-slate-900/80 py-2 text-[11px] font-semibold text-slate-400 hover:text-slate-200 active:scale-[0.98]"
          >
            <SkipForward className="h-3.5 w-3.5" />
            <span>Пропустить всё обучение</span>
          </button>
        </div>
      </div>
    </div>
  );
};
