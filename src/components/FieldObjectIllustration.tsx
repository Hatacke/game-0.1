import React from 'react';
import { FieldObjectKind } from '../types/game';

interface FieldObjectIllustrationProps {
  kind: FieldObjectKind;
  size?: number;
}

export const FieldObjectIllustration: React.FC<FieldObjectIllustrationProps> = ({
  kind,
  size = 64,
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
    >
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="10"
        fill="#0B1120"
        stroke="rgba(148,163,184,0.22)"
        strokeWidth="1"
      />
      {kind === 'crystal' && (
        <g>
          <circle cx="32" cy="32" r="21" fill="rgba(34,211,238,0.14)" />
          <polygon
            points="32,12 46,32 32,52 18,32"
            fill="#22D3EE"
            stroke="#A5F3FC"
            strokeWidth="1.6"
          />
          <polygon points="32,12 46,32 32,35" fill="#A5F3FC" />
          <polygon points="32,18 39,32 32,45 25,32" fill="#ECFEFF" opacity="0.55" />
        </g>
      )}
      {kind === 'emp_cell' && (
        <g>
          <circle cx="32" cy="32" r="22" fill="rgba(245,158,11,0.16)" />
          <polygon
            points="48,32 40,46 24,46 16,32 24,18 40,18"
            fill="#D97706"
            stroke="#FDE68A"
            strokeWidth="1.8"
          />
          <polygon points="34,21 25,33 32,33 29,43 39,31 32,31" fill="#FEF3C7" />
        </g>
      )}
      {kind === 'repair_pod' && (
        <g>
          <circle cx="32" cy="32" r="22" fill="rgba(52,211,153,0.16)" />
          <rect
            x="17"
            y="17"
            width="30"
            height="30"
            rx="4"
            fill="#065F46"
            stroke="#34D399"
            strokeWidth="1.8"
          />
          <rect x="29" y="22" width="6" height="20" rx="1" fill="#A7F3D0" />
          <rect x="22" y="29" width="20" height="6" rx="1" fill="#A7F3D0" />
        </g>
      )}
      {kind === 'emp_mine' && (
        <g>
          <circle cx="32" cy="32" r="21" fill="rgba(56,189,248,0.16)" />
          <circle cx="32" cy="32" r="13" fill="#0C4A6E" stroke="#38BDF8" strokeWidth="1.8" />
          <path d="M32 13v5M32 46v5M13 32h5M46 32h5" stroke="#7DD3FC" strokeWidth="2" />
          <circle cx="32" cy="32" r="5" fill="#E0F2FE" />
        </g>
      )}
      {kind === 'plasma_barrel' && (
        <g>
          <circle cx="32" cy="32" r="21" fill="rgba(249,115,22,0.18)" />
          <rect x="21" y="15" width="22" height="34" rx="5" fill="#9A3412" stroke="#FB923C" strokeWidth="1.8" />
          <line x1="21" y1="24" x2="43" y2="24" stroke="#FDBA74" strokeWidth="1.4" />
          <line x1="21" y1="40" x2="43" y2="40" stroke="#FDBA74" strokeWidth="1.4" />
          <circle cx="32" cy="32" r="4.5" fill="#FEF08A" />
        </g>
      )}
      {kind === 'data_capsule' && (
        <g>
          <circle cx="32" cy="32" r="21" fill="rgba(167,139,250,0.18)" />
          <polygon
            points="32,14 47,23 47,41 32,50 17,41 17,23"
            fill="#4C1D95"
            stroke="#A78BFA"
            strokeWidth="1.8"
          />
          <rect x="26" y="25" width="12" height="14" rx="2" fill="#DDD6FE" />
          <line x1="29" y1="30" x2="35" y2="30" stroke="#4C1D95" strokeWidth="1.6" />
          <line x1="29" y1="34" x2="35" y2="34" stroke="#4C1D95" strokeWidth="1.6" />
        </g>
      )}
      {kind === 'repair_container' && (
        <g>
          <circle cx="32" cy="32" r="21" fill="rgba(45,212,191,0.16)" />
          <rect x="15" y="19" width="34" height="26" rx="5" fill="#115E59" stroke="#2DD4BF" strokeWidth="1.8" />
          <rect x="29" y="24" width="6" height="16" rx="1" fill="#CCFBF1" />
          <rect x="24" y="29" width="16" height="6" rx="1" fill="#CCFBF1" />
        </g>
      )}
      {kind === 'overclock_beacon' && (
        <g>
          <circle cx="32" cy="32" r="21" fill="rgba(251,191,36,0.18)" />
          <polygon points="32,12 41,38 32,48 23,38" fill="#B45309" stroke="#FBBF24" strokeWidth="1.8" />
          <circle cx="32" cy="24" r="5" fill="#FEF08A" />
        </g>
      )}
      {kind === 'cooldown_reset' && (
        <g>
          <circle cx="32" cy="32" r="21" fill="rgba(56,189,248,0.16)" />
          <circle cx="32" cy="32" r="14" fill="#1E293B" stroke="#38BDF8" strokeWidth="1.8" />
          <path d="M23 32a9 9 0 1 1 3 6.7" stroke="#7DD3FC" strokeWidth="2.2" strokeLinecap="round" />
          <polygon points="20,35 26,35 23,41" fill="#7DD3FC" />
        </g>
      )}
      {kind === 'grav_anchor' && (
        <g>
          <circle cx="32" cy="32" r="21" fill="rgba(192,132,252,0.18)" />
          <circle cx="32" cy="32" r="13" fill="#2E1065" stroke="#C084FC" strokeWidth="1.8" />
          <circle cx="32" cy="32" r="6" fill="#0F172A" stroke="#F5D0FE" strokeWidth="1.6" />
          <circle cx="32" cy="32" r="2.2" fill="#F5D0FE" />
        </g>
      )}
      {kind === 'gold_safe' && (
        <g>
          <circle cx="32" cy="32" r="21" fill="rgba(250,204,21,0.18)" />
          <rect x="16" y="18" width="32" height="28" rx="4" fill="#78350F" stroke="#FACC15" strokeWidth="2" />
          <circle cx="32" cy="32" r="7" fill="#FEF08A" stroke="#92400E" strokeWidth="1.5" />
          <circle cx="32" cy="32" r="2.2" fill="#92400E" />
        </g>
      )}
    </svg>
  );
};
