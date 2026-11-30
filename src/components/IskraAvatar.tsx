import React from 'react';

interface IskraAvatarProps {
  size?: number;
  accentColor?: string;
  mood?: 'calm' | 'alert' | 'victory';
  className?: string;
}

export const IskraAvatar: React.FC<IskraAvatarProps> = ({
  size = 44,
  accentColor = '#2DD4BF',
  mood = 'calm',
  className = '',
}) => {
  const coreColor = mood === 'alert' ? '#FB7185' : mood === 'victory' ? '#FBBF24' : accentColor;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Аватар навигатора Искра"
    >
      <defs>
        <linearGradient id={`iskra-bg-${mood}`} x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0F172A" />
          <stop offset="100%" stopColor="#1E293B" />
        </linearGradient>
        <linearGradient id={`iskra-facet-${mood}`} x1="32" y1="10" x2="32" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={coreColor} stopOpacity="0.95" />
          <stop offset="100%" stopColor={coreColor} stopOpacity="0.3" />
        </linearGradient>
      </defs>

      {/* Outer architectural octagon frame */}
      <polygon
        points="20,4 44,4 60,20 60,44 44,60 20,60 4,44 4,20"
        fill={`url(#iskra-bg-${mood})`}
        stroke={coreColor}
        strokeOpacity="0.55"
        strokeWidth="1.5"
      />

      {/* Inner geometric orbit ring */}
      <polygon
        points="32,10 52,32 32,54 12,32"
        fill="none"
        stroke={coreColor}
        strokeOpacity="0.28"
        strokeWidth="1.2"
      />

      {/* Stylized crystalline prism wings */}
      <polygon points="32,14 44,32 32,27" fill={coreColor} fillOpacity="0.85" />
      <polygon points="32,14 20,32 32,27" fill={coreColor} fillOpacity="0.48" />
      <polygon points="32,50 44,32 32,37" fill={`url(#iskra-facet-${mood})`} />
      <polygon points="32,50 20,32 32,37" fill={coreColor} fillOpacity="0.32" />

      {/* Central luminous eye core */}
      <polygon points="32,25 39,32 32,39 25,32" fill="#F8FAFC" />
      <circle cx="32" cy="32" r="2.6" fill={coreColor} />

      {/* Corner calibration accents */}
      <line x1="11" y1="32" x2="16" y2="32" stroke={coreColor} strokeWidth="1.5" strokeLinecap="round" />
      <line x1="48" y1="32" x2="53" y2="32" stroke={coreColor} strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
};
