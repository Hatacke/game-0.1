import React from 'react';
import { Coins, Cpu, Database, Flame, Gem, Wrench, Zap } from 'lucide-react';

export type ResourceIconType =
  | 'alloy'
  | 'crystals'
  | 'diamonds'
  | 'plasma'
  | 'nanites'
  | 'techData'
  | 'swarmCores'
  | 'gold';

export interface ResourceIconProps {
  type: ResourceIconType;
  size?: number;
  className?: string;
  title?: string;
}

export const RESOURCE_LABELS: Record<ResourceIconType, string> = {
  alloy: 'Сплав',
  crystals: 'Кристаллы',
  diamonds: 'Алмазы',
  plasma: 'Плазма',
  nanites: 'Наниты',
  techData: 'Техноданные',
  swarmCores: 'Ядра Роя',
  gold: 'Боевое золото',
};

const RESOURCE_COLOR_CLASS: Record<ResourceIconType, string> = {
  alloy: 'text-amber-400',
  crystals: 'text-cyan-400',
  diamonds: 'text-sky-300',
  plasma: 'text-purple-400',
  nanites: 'text-emerald-400',
  techData: 'text-violet-400',
  swarmCores: 'text-rose-400',
  gold: 'text-amber-400',
};

/**
 * Единый компонент значков валют и ресурсов «Рубеж: Хроники Разлома».
 * Эталонные иконки соответствуют верхней глобальной панели и шапке Базы.
 */
export const ResourceIcon: React.FC<ResourceIconProps> = ({
  type,
  size = 14,
  className = '',
  title,
}) => {
  const baseClass = `shrink-0 inline-block align-middle ${RESOURCE_COLOR_CLASS[type]} ${className}`.trim();
  const ariaLabel = title ?? RESOURCE_LABELS[type];

  switch (type) {
    case 'alloy':
      return <Wrench size={size} className={baseClass} aria-label={ariaLabel} />;
    case 'crystals':
      return <Gem size={size} className={baseClass} aria-label={ariaLabel} />;
    case 'plasma':
      return <Zap size={size} className={baseClass} aria-label={ariaLabel} />;
    case 'nanites':
      return <Cpu size={size} className={baseClass} aria-label={ariaLabel} />;
    case 'techData':
      return <Database size={size} className={baseClass} aria-label={ariaLabel} />;
    case 'swarmCores':
      return <Flame size={size} className={baseClass} aria-label={ariaLabel} />;
    case 'gold':
      return <Coins size={size} className={baseClass} aria-label={ariaLabel} />;
    case 'diamonds':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={baseClass}
          role="img"
          aria-label={ariaLabel}
        >
          {/* Верхние грани (светло-голубой блик) */}
          <polygon points="6,3 18,3 22,9 2,9" fill="#BAE6FD" />
          <polygon points="8.5,3 15.5,3 17,9 7,9" fill="#E0F2FE" />
          {/* Нижние грани (насыщенный небесно-голубой алмаз) */}
          <polygon points="2,9 7,9 12,21" fill="#38BDF8" />
          <polygon points="7,9 17,9 12,21" fill="#7DD3FC" />
          <polygon points="17,9 22,9 12,21" fill="#0EA5E9" />
          {/* Контур и грани */}
          <path
            d="M6 3H18L22 9L12 21L2 9L6 3Z"
            stroke="#E0F2FE"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M2 9H22M8.5 3L7 9L12 21L17 9L15.5 3"
            stroke="#0284C7"
            strokeOpacity="0.45"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
};

/**
 * Векторная иконка серии входов (визуально отлична от иконки Ядер Роя).
 */
export const StreakIcon: React.FC<{ size?: number; className?: string }> = ({
  size = 14,
  className = '',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`shrink-0 inline-block align-middle ${className}`.trim()}
    role="img"
    aria-label="Серия входов"
  >
    <rect x="3" y="5" width="18" height="16" rx="3.5" fill="rgba(251,191,36,0.16)" stroke="#FBBF24" strokeWidth="1.8" />
    <path d="M8 3V6.5M16 3V6.5" stroke="#FDE68A" strokeWidth="1.8" strokeLinecap="round" />
    <path d="M8.5 13.5L11 16L15.8 10.5" stroke="#FEF08A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
