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
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#060C1A]/80 px-4 backdrop-blur-sm"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div
        className="obs-chrome-nav w-full max-w-sm overflow-hidden rounded-3xl border p-5 shadow-[0_20px_50px_rgba(4,10,24,0.88)]"
        style={{ borderColor: `${guide.accent}60` }}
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
              className="inline-block rounded-md px-2 py-0.5 text-xs font-bold uppercase tracking-wide"
              style={{
                backgroundColor: `${guide.accent}22`,
                color: guide.accent,
              }}
            >
              {guide.badge}
            </span>
            <h3 className="font-display mt-1 text-lg font-bold leading-tight text-[#F8FBFF]">
              {guide.title}
            </h3>
            <p className="mt-0.5 text-[13px] text-[#C5D6EE]">{guide.subtitle}</p>
          </div>
        </div>

        <ul className="obs-card mt-3.5 space-y-2.5 rounded-2xl p-3.5 text-sm leading-relaxed text-[#F8FBFF]">
          {guide.bullets.map((line, i) => (
            <li key={i} className="flex items-start gap-2.5">
              <span
                className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full"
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
            className="obs-btn-gold flex w-full items-center justify-center gap-1.5 rounded-xl py-3 text-[15px] font-extrabold"
          >
            <Check className="h-4 w-4" />
            <span>{guide.actionLabel || 'Понятно'}</span>
          </button>
          <button
            type="button"
            onClick={handleSkipAll}
            className="obs-btn-secondary flex w-full items-center justify-center gap-1.5 rounded-xl py-2.5 text-[13px] font-semibold"
          >
            <SkipForward className="h-4 w-4" />
            <span>Пропустить всё обучение</span>
          </button>
        </div>
      </div>
    </div>
  );
};
