import React, { useState } from 'react';
import { ArrowDownWideNarrow, Check, ChevronDown, ChevronUp, Lock } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { ResourceIcon } from './ResourceIcon';
import { getBuildingById } from '../data/baseConfig';
import {
  computeSkillPowerRating,
  getSkillById,
  getSkillCooldownForLevel,
  getSkillInspectorNumbers,
  getSkillSynthesisStatus,
  getSkillTierBadgeMeta,
  getSkillUpgradeAlloyCost,
  getSkillUpgradeCost,
  SKILLS_CATALOG,
} from '../data/campaign';
import { SKILL_BRANCHES } from '../data/skillsExpansion';
import { PlayerProgress, SkillBranch, SkillDef, SkillId } from '../types/game';
import { HorizontalScrollStrip } from './HorizontalScrollStrip';

const SLOT_NUMBERS = [1, 2, 3] as const;

interface SkillSelectorProps {
  progress: PlayerProgress;
  onEquipSkill: (skillId: SkillId, targetSlotIndex?: number) => void;
  onUpgradeSkill?: (skillId: SkillId) => void;
  onSynthesizeSkill?: (skillId: SkillId) => void;
  mode?: 'full' | 'compact';
}

export const SkillEmblem: React.FC<{
  skill: SkillDef;
  size?: number;
  level?: number;
  locked?: boolean;
}> = ({ skill, size = 32, level, locked = false }) => {
  const c = locked ? '#64748B' : skill.accent;

  const renderInner = () => {
    switch (skill.id) {
      case 'pulse_wave':
        return (
          <g>
            <path d="M7 22 Q18 11 29 22" stroke={c} strokeWidth="1.9" strokeLinecap="round" />
            <path d="M10.5 26 Q18 18 25.5 26" stroke={c} strokeOpacity="0.65" strokeWidth="1.5" strokeLinecap="round" />
            <path d="M12 13.5 Q18 8 24 13.5" stroke="#CCFBF1" strokeWidth="1.6" strokeLinecap="round" />
          </g>
        );
      case 'orbital_beam':
        return (
          <g>
            <rect x="15" y="5" width="6" height="23" rx="1.5" fill={c} fillOpacity="0.38" />
            <line x1="18" y1="5" x2="18" y2="28" stroke="#FEF3C7" strokeWidth="2.3" />
            <ellipse cx="18" cy="27.5" rx="8.5" ry="2.6" stroke={c} strokeWidth="1.4" />
          </g>
        );
      case 'stasis_storm':
        return (
          <g>
            <circle cx="18" cy="18" r="8.5" stroke={c} strokeWidth="1.6" strokeDasharray="3 2.5" />
            <circle cx="18" cy="18" r="4.2" fill={c} fillOpacity="0.5" stroke="#EDE9FE" strokeWidth="1.3" />
            <line x1="18" y1="7" x2="18" y2="11" stroke={c} strokeWidth="1.6" />
            <line x1="18" y1="25" x2="18" y2="29" stroke={c} strokeWidth="1.6" />
          </g>
        );
      case 'gravity_well':
        return (
          <g>
            <circle cx="18" cy="18" r="9" stroke={c} strokeWidth="1.5" strokeOpacity="0.7" />
            <path d="M18 9 A9 9 0 0 1 26 21" stroke="#FBCFE8" strokeWidth="1.7" strokeLinecap="round" />
            <path d="M18 27 A9 9 0 0 1 10 15" stroke={c} strokeWidth="1.7" strokeLinecap="round" />
            <circle cx="18" cy="18" r="3.4" fill="#0F172A" stroke={c} strokeWidth="1.6" />
          </g>
        );
      case 'interceptor_drone':
        return (
          <g>
            <polygon points="18,7 26,18 21,26 15,26 10,18" fill="#0F172A" stroke={c} strokeWidth="1.7" />
            <polygon points="18,11 21.5,18 18,22 14.5,18" fill={c} />
            <line x1="8" y1="15" x2="11" y2="18" stroke="#E0F2FE" strokeWidth="1.6" />
            <line x1="28" y1="15" x2="25" y2="18" stroke="#E0F2FE" strokeWidth="1.6" />
          </g>
        );
      case 'core_overcharge':
        return (
          <g>
            <polygon points="19.5,6 11.5,19 17.5,19 16,30 25,16.5 19,16.5" fill={c} fillOpacity="0.35" stroke={c} strokeWidth="1.5" strokeLinejoin="round" />
            <polygon points="19,8.5 13.5,18 18,18 17,26.5 23,17.5 18.5,17.5" fill="#FEF08A" />
          </g>
        );
      // ==================== ВЕТКА 1: ШТУРМ (5 уникальных иконок) ====================
      case 'plasma_barrage':
        // 6 веерных ракет
        return (
          <g>
            {[
              [12, 24, 10, 12],
              [15, 25, 14, 9],
              [18, 25, 18, 7],
              [21, 25, 22, 9],
              [24, 24, 26, 12],
            ].map(([x1, y1, x2, y2], idx) => (
              <g key={idx}>
                <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={c} strokeWidth="1.7" strokeLinecap="round" />
                <circle cx={x2} cy={y2} r="1.4" fill="#FEF08A" />
              </g>
            ))}
            <path d="M11 26 Q18 23 25 26" stroke={c} strokeWidth="1.5" strokeLinecap="round" />
          </g>
        );
      case 'carpet_strike':
        // 3 каскадных взрыва по вертикали
        return (
          <g>
            <circle cx="18" cy="10" r="3.4" fill={c} fillOpacity="0.4" stroke="#FEF08A" strokeWidth="1.3" />
            <circle cx="15" cy="18" r="4.2" fill={c} fillOpacity="0.5" stroke={c} strokeWidth="1.5" />
            <circle cx="20.5" cy="25.5" r="4.6" fill="#FEF08A" fillOpacity="0.85" stroke={c} strokeWidth="1.4" />
            <line x1="18" y1="6" x2="18" y2="29" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1" strokeDasharray="2 2" />
          </g>
        );
      case 'rail_salvo':
        // Толстый пробивной луч с шевронами
        return (
          <g>
            <rect x="15.8" y="6" width="4.4" height="24" rx="1.5" fill={c} fillOpacity="0.4" />
            <line x1="18" y1="6" x2="18" y2="30" stroke="#FFFFFF" strokeWidth="2.1" />
            <polyline points="11,14 18,9 25,14" stroke={c} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
            <polyline points="11,22 18,17 25,22" stroke="#FEF08A" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        );
      case 'shrapnel_bomb':
        // Бомба с разлётом 6 осколков
        return (
          <g>
            <circle cx="18" cy="18" r="4.6" fill={c} stroke="#FFE4E6" strokeWidth="1.4" />
            {[0, 60, 120, 180, 240, 300].map((deg) => {
              const rad = (deg * Math.PI) / 180;
              return (
                <line
                  key={deg}
                  x1={18 + Math.cos(rad) * 6.4}
                  y1={18 + Math.sin(rad) * 6.4}
                  x2={18 + Math.cos(rad) * 10.8}
                  y2={18 + Math.sin(rad) * 10.8}
                  stroke="#FEF08A"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              );
            })}
          </g>
        );
      case 'solar_collapse':
        // Взрывающееся солнце с короной
        return (
          <g>
            <circle cx="18" cy="18" r="5.5" fill="#FEF08A" stroke={c} strokeWidth="1.6" />
            <circle cx="18" cy="18" r="2.6" fill="#FFFFFF" />
            {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
              const rad = (deg * Math.PI) / 180;
              return (
                <polygon
                  key={deg}
                  points={`${18 + Math.cos(rad) * 12},${18 + Math.sin(rad) * 12} ${18 + Math.cos(rad + 0.25) * 7},${18 + Math.sin(rad + 0.25) * 7} ${18 + Math.cos(rad - 0.25) * 7},${18 + Math.sin(rad - 0.25) * 7}`}
                  fill={c}
                />
              );
            })}
          </g>
        );

      // ==================== ВЕТКА 2: КОНТРОЛЬ (5 уникальных иконок) ====================
      case 'cryo_freeze':
        // Кристальная снежинка
        return (
          <g>
            {[0, 60, 120].map((deg) => {
              const rad = (deg * Math.PI) / 180;
              const dx = Math.cos(rad) * 10;
              const dy = Math.sin(rad) * 10;
              return (
                <line
                  key={deg}
                  x1={18 - dx}
                  y1={18 - dy}
                  x2={18 + dx}
                  y2={18 + dy}
                  stroke={c}
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
              );
            })}
            <polygon points="18,13.5 22,18 18,22.5 14,18" fill="#E0F2FE" stroke={c} strokeWidth="1.1" />
          </g>
        );
      case 'emp_flash':
        // ЭМИ-волна с перечёркнутым щитом
        return (
          <g>
            <path d="M18 8 L25 11.5 V18.5 C25 23 21.5 26 18 27.5 C14.5 26 11 23 11 18.5 V11.5 Z" stroke={c} strokeWidth="1.4" fill={c} fillOpacity="0.18" />
            <polyline points="16,11 13.5,18 18.5,18 16.5,24.5" stroke="#FEF08A" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            <line x1="9" y1="26" x2="27" y2="10" stroke="#FB7185" strokeWidth="1.8" strokeLinecap="round" />
          </g>
        );
      case 'grav_rewind':
        // Двойная стрелка назад внутри грави-кольца
        return (
          <g>
            <circle cx="18" cy="18" r="9.5" stroke={c} strokeWidth="1.5" strokeDasharray="4 2" />
            <polyline points="17.5,13 12.5,18 17.5,23" stroke="#E0F2FE" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
            <polyline points="23.5,13 18.5,18 23.5,23" stroke={c} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        );
      case 'time_loop':
        // Песочные часы времени
        return (
          <g>
            <path d="M11 8 H25 L19.5 18 L25 28 H11 L16.5 18 Z" fill={c} fillOpacity="0.22" stroke={c} strokeWidth="1.6" strokeLinejoin="round" />
            <line x1="10" y1="8" x2="26" y2="8" stroke="#E0F2FE" strokeWidth="1.8" strokeLinecap="round" />
            <line x1="10" y1="28" x2="26" y2="28" stroke="#E0F2FE" strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="18" cy="23.5" r="2.2" fill="#E0F2FE" />
          </g>
        );
      case 'magnetic_trap':
        // Подковообразный магнит с силовыми дугами стяжки
        return (
          <g>
            <path d="M12 10 V19 A6 6 0 0 0 24 19 V10" stroke={c} strokeWidth="2.4" strokeLinecap="round" />
            <rect x="10.5" y="8" width="3.5" height="4" rx="0.8" fill="#E0F2FE" />
            <rect x="22" y="8" width="3.5" height="4" rx="0.8" fill="#E0F2FE" />
            <circle cx="18" cy="14" r="2.2" fill="#FEF08A" />
            <path d="M14.5 14 Q18 11 21.5 14" stroke="#FEF08A" strokeWidth="1.2" />
          </g>
        );

      // ==================== ВЕТКА 3: АВТОМАТИЗАЦИЯ (5 уникальных иконок) ====================
      case 'sentry_turret':
        // Башня-турель с двумя стволами
        return (
          <g>
            <rect x="13" y="7" width="2.4" height="9" rx="0.8" fill="#E0F2FE" />
            <rect x="20.6" y="7" width="2.4" height="9" rx="0.8" fill="#E0F2FE" />
            <rect x="11" y="14" width="14" height="9" rx="2.5" fill="#0F172A" stroke={c} strokeWidth="1.7" />
            <circle cx="18" cy="18.5" r="2.2" fill={c} />
            <path d="M10 27 L14 23 H22 L26 27 Z" fill={c} fillOpacity="0.4" stroke={c} strokeWidth="1.3" />
          </g>
        );
      case 'micro_drone_swarm':
        // 3 треугольных микро-дрона в строю
        return (
          <g>
            <polygon points="18,7 22,14 14,14" fill={c} stroke="#E0F2FE" strokeWidth="1" />
            <polygon points="11.5,18 15.5,25 7.5,25" fill={c} fillOpacity="0.8" stroke="#E0F2FE" strokeWidth="1" />
            <polygon points="24.5,18 28.5,25 20.5,25" fill={c} fillOpacity="0.8" stroke="#E0F2FE" strokeWidth="1" />
            <circle cx="18" cy="18.5" r="1.6" fill="#FEF08A" />
          </g>
        );
      case 'laser_satellite':
        // Орбитальный спутник с солнечными панелями и лучом вниз
        return (
          <g>
            <rect x="6.5" y="10" width="6.5" height="6" rx="1" fill={c} fillOpacity="0.35" stroke={c} strokeWidth="1.2" />
            <rect x="23" y="10" width="6.5" height="6" rx="1" fill={c} fillOpacity="0.35" stroke={c} strokeWidth="1.2" />
            <rect x="14.5" y="9" width="7" height="8" rx="1.5" fill="#0F172A" stroke="#E0F2FE" strokeWidth="1.4" />
            <line x1="18" y1="17" x2="18" y2="29" stroke={c} strokeWidth="2.8" strokeLinecap="round" />
            <line x1="18" y1="17" x2="18" y2="29" stroke="#FFFFFF" strokeWidth="1.2" strokeLinecap="round" />
          </g>
        );
      case 'demolition_drone':
        // Дрон-бомба с прицелом и вспышкой
        return (
          <g>
            <circle cx="18" cy="18" r="7.5" fill={c} fillOpacity="0.25" stroke={c} strokeWidth="1.6" />
            <line x1="18" y1="7.5" x2="18" y2="12" stroke="#FEF08A" strokeWidth="1.7" />
            <line x1="18" y1="24" x2="18" y2="28.5" stroke="#FEF08A" strokeWidth="1.7" />
            <line x1="7.5" y1="18" x2="12" y2="18" stroke="#FEF08A" strokeWidth="1.7" />
            <line x1="24" y1="18" x2="28.5" y2="18" stroke="#FEF08A" strokeWidth="1.7" />
            <polygon points="18,13 21.5,18 18,23 14.5,18" fill="#FEF08A" />
          </g>
        );
      case 'auto_repair_drone':
        // Ремонтный дрон с крестом и мини-щитом
        return (
          <g>
            <rect x="10" y="10" width="16" height="16" rx="4.5" fill="#0F172A" stroke={c} strokeWidth="1.6" />
            <rect x="16.2" y="12.5" width="3.6" height="11" rx="0.8" fill="#6EE7B7" />
            <rect x="12.5" y="16.2" width="11" height="3.6" rx="0.8" fill="#6EE7B7" />
            <circle cx="9.5" cy="9.5" r="1.5" fill={c} />
            <circle cx="26.5" cy="9.5" r="1.5" fill={c} />
          </g>
        );

      // ==================== ВЕТКА 4: ОБОРОНА (5 уникальных иконок) ====================
      case 'kinetic_barrier':
        // Энергостена-барьер с гекс-линиями
        return (
          <g>
            <rect x="8" y="13" width="20" height="10" rx="2.5" fill={c} fillOpacity="0.28" stroke={c} strokeWidth="1.8" />
            <line x1="13" y1="13" x2="13" y2="23" stroke="#D1FAE5" strokeWidth="1.3" />
            <line x1="18" y1="13" x2="18" y2="23" stroke="#D1FAE5" strokeWidth="1.3" />
            <line x1="23" y1="13" x2="23" y2="23" stroke="#D1FAE5" strokeWidth="1.3" />
            <line x1="8" y1="10" x2="28" y2="10" stroke="#6EE7B7" strokeWidth="1.4" strokeLinecap="round" />
          </g>
        );
      case 'reflective_dome':
        // Полусфера купола с отражающейся стрелкой
        return (
          <g>
            <path d="M8.5 24 A9.5 9.5 0 0 1 27.5 24 Z" fill={c} fillOpacity="0.26" stroke={c} strokeWidth="1.7" />
            <polyline points="11,11 18,16 25,9" stroke="#FEF08A" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            <polyline points="21.5,9 25,9 25,12.5" stroke="#FEF08A" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        );
      case 'emergency_reset':
        // Круговая стрелка сброса с ремонтным плюсом
        return (
          <g>
            <path d="M25.5 14 A8.5 8.5 0 1 0 26 21" stroke={c} strokeWidth="1.9" strokeLinecap="round" />
            <polyline points="22.5,14 26,14 26,10.5" stroke={c} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="16.8" y="14" width="2.4" height="8" rx="0.6" fill="#D1FAE5" />
            <rect x="14" y="16.8" width="8" height="2.4" rx="0.6" fill="#D1FAE5" />
          </g>
        );
      case 'energy_absorption':
        // Щит со стрелкой поглощения внутрь
        return (
          <g>
            <path d="M18 7 L27 11 V19 C27 24.5 22.5 28 18 29.5 C13.5 28 9 24.5 9 19 V11 Z" fill={c} fillOpacity="0.2" stroke={c} strokeWidth="1.5" />
            <line x1="18" y1="11" x2="18" y2="22" stroke="#FEF08A" strokeWidth="1.9" strokeLinecap="round" />
            <polyline points="14,18.5 18,22.5 22,18.5" stroke="#FEF08A" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        );
      case 'indestructibility':
        // Золотая эгида с короной и аурой
        return (
          <g>
            <path d="M18 8 L26.5 11.5 V19 C26.5 24 22.2 27.5 18 29 C13.8 27.5 9.5 24 9.5 19 V11.5 Z" fill="#FDE047" fillOpacity="0.28" stroke="#FDE047" strokeWidth="1.8" />
            <polygon points="13,18 14.5,13 18,16 21.5,13 23,18 22,22 14,22" fill="#FEF08A" stroke="#FFFFFF" strokeWidth="0.8" />
          </g>
        );

      // ==================== ВЕТКА 5: РАЗГОН (5 уникальных иконок) ====================
      case 'twin_barrel':
        // Два параллельных ствола с выстрелами
        return (
          <g>
            <rect x="11.5" y="13" width="4.5" height="14" rx="1.2" fill="#0F172A" stroke={c} strokeWidth="1.5" />
            <rect x="20" y="13" width="4.5" height="14" rx="1.2" fill="#0F172A" stroke={c} strokeWidth="1.5" />
            <polygon points="13.7,6.5 16,11.5 11.4,11.5" fill="#FEF08A" />
            <polygon points="22.2,6.5 24.5,11.5 19.9,11.5" fill="#FEF08A" />
          </g>
        );
      case 'headhunter':
        // Прицел с короной цели
        return (
          <g>
            <circle cx="18" cy="18" r="8.5" stroke={c} strokeWidth="1.5" />
            <line x1="18" y1="6.5" x2="18" y2="11" stroke={c} strokeWidth="1.6" />
            <line x1="18" y1="25" x2="18" y2="29.5" stroke={c} strokeWidth="1.6" />
            <line x1="6.5" y1="18" x2="11" y2="18" stroke={c} strokeWidth="1.6" />
            <line x1="25" y1="18" x2="29.5" y2="18" stroke={c} strokeWidth="1.6" />
            <polygon points="13.5,20 15,14.5 18,17 21,14.5 22.5,20" fill="#FEF08A" />
          </g>
        );
      case 'chain_resonance':
        // Ломаная цепная молния с узлами
        return (
          <g>
            <polyline points="9,24 14,15 21,21 27,10" stroke={c} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="9" cy="24" r="2.2" fill="#FEF08A" />
            <circle cx="14" cy="15" r="2.2" fill="#FFFFFF" />
            <circle cx="21" cy="21" r="2.2" fill="#FFFFFF" />
            <circle cx="27" cy="10" r="2.4" fill="#FEF08A" />
          </g>
        );
      case 'instant_intercept':
        // Двойная стрелка смены линии + вспышка перехвата
        return (
          <g>
            <line x1="9" y1="18" x2="27" y2="18" stroke={c} strokeWidth="1.8" strokeLinecap="round" />
            <polyline points="13,13.5 8.5,18 13,22.5" stroke={c} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            <polyline points="23,13.5 27.5,18 23,22.5" stroke={c} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            <polygon points="18,9 20.2,15.8 25,18 20.2,20.2 18,27 15.8,20.2 11,18 15.8,15.8" fill="#FEF08A" fillOpacity="0.9" />
          </g>
        );
      case 'reactor_overdrive':
        // Пылающее ядро реактора со стрелками разгона
        return (
          <g>
            <circle cx="18" cy="18" r="5.5" fill="#FDE047" stroke={c} strokeWidth="1.5" />
            <circle cx="18" cy="18" r="2.4" fill="#FFFFFF" />
            <path d="M10 14 A9 9 0 0 1 22 9.5" stroke={c} strokeWidth="1.8" strokeLinecap="round" />
            <path d="M26 22 A9 9 0 0 1 14 26.5" stroke="#FEF08A" strokeWidth="1.8" strokeLinecap="round" />
          </g>
        );

      // ==================== ВЕТКА 6: ТАКТИКА И ВЗЛОМ (5 уникальных иконок) ====================
      case 'vulnerability_mark':
        // Мишень с восклицательным знаком уязвимости
        return (
          <g>
            <polygon points="18,7 28,18 18,29 8,18" fill={c} fillOpacity="0.22" stroke={c} strokeWidth="1.6" />
            <rect x="16.9" y="12" width="2.2" height="7.5" rx="1" fill="#FFFFFF" />
            <circle cx="18" cy="22.8" r="1.4" fill="#FEF08A" />
          </g>
        );
      case 'swarm_hack':
        // Кибер-чип взлома с контактами
        return (
          <g>
            <rect x="11.5" y="11.5" width="13" height="13" rx="2" fill="#0F172A" stroke={c} strokeWidth="1.6" />
            <line x1="14" y1="8" x2="14" y2="11.5" stroke={c} strokeWidth="1.5" />
            <line x1="22" y1="8" x2="22" y2="11.5" stroke={c} strokeWidth="1.5" />
            <line x1="14" y1="24.5" x2="14" y2="28" stroke={c} strokeWidth="1.5" />
            <line x1="22" y1="24.5" x2="22" y2="28" stroke={c} strokeWidth="1.5" />
            <path d="M14.5 16 L17 18.5 L14.5 21 M19 20.5 H22" stroke="#F0ABFC" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        );
      case 'gold_impulse':
        // Монета с золотой импульсной волной
        return (
          <g>
            <circle cx="18" cy="18" r="6.8" fill="#F59E0B" fillOpacity="0.3" stroke="#FDE047" strokeWidth="1.7" />
            <polygon points="18,13 21.5,18 18,23 14.5,18" fill="#FEF08A" />
            <circle cx="18" cy="18" r="10.2" stroke={c} strokeWidth="1.2" strokeDasharray="3 3" />
          </g>
        );
      case 'crystal_detonation':
        // Треснувший кристалл со вспышкой детонации
        return (
          <g>
            <polygon points="18,7 25,15 22,27 14,27 11,15" fill={c} fillOpacity="0.32" stroke={c} strokeWidth="1.5" />
            <polyline points="18,8 16.5,16 20,19 17.5,26.5" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="25.5" cy="10.5" r="1.8" fill="#FEF08A" />
            <circle cx="10" cy="23.5" r="1.5" fill="#FEF08A" />
          </g>
        );
      case 'acid_field':
        // Капля кислоты с пузырями
        return (
          <g>
            <path d="M18 7.5 C18 7.5 25.5 16.5 25.5 21.2 A7.5 7.5 0 0 1 10.5 21.2 C10.5 16.5 18 7.5 18 7.5 Z" fill={c} fillOpacity="0.35" stroke={c} strokeWidth="1.6" />
            <circle cx="15.5" cy="21" r="1.8" fill="#ECFCCB" />
            <circle cx="20.2" cy="18.5" r="1.3" fill="#ECFCCB" />
            <circle cx="19.5" cy="23.5" r="1.1" fill="#BEF264" />
          </g>
        );

      // ==================== ВЕТКА 7: КВАНТОВЫЙ СИНТЕЗ — ТИР VI (5 уникальных иконок) ====================
      case 'quantum_singularity':
        // Чёрная дыра с наклонным диском аккреции
        return (
          <g>
            <ellipse cx="18" cy="18" rx="11.5" ry="4.4" transform="rotate(-24 18 18)" stroke="#F0ABFC" strokeWidth="1.7" />
            <circle cx="18" cy="18" r="5.2" fill="#020617" stroke={c} strokeWidth="1.8" />
            <ellipse cx="18" cy="18" rx="11.5" ry="4.4" transform="rotate(-24 18 18)" stroke="#FFFFFF" strokeWidth="1" strokeDasharray="10 14" />
          </g>
        );
      case 'chrono_inversion':
        // Перевёрнутые квантовые песочные часы со спиралью времени
        return (
          <g>
            <circle cx="18" cy="18" r="10" stroke={c} strokeWidth="1.3" strokeDasharray="4 2" />
            <path d="M12.5 10 H23.5 L18 18 L23.5 26 H12.5 L18 18 Z" fill={c} fillOpacity="0.32" stroke="#E0F2FE" strokeWidth="1.4" strokeLinejoin="round" />
            <circle cx="18" cy="13.2" r="1.6" fill="#FFFFFF" />
          </g>
        );
      case 'photon_cataclysm':
        // 4 синхронных нисходящих фотонных луча
        return (
          <g>
            {[10.5, 15.5, 20.5, 25.5].map((lx, idx) => (
              <g key={lx}>
                <line x1={lx} y1={idx % 2 === 0 ? 7 : 9} x2={lx} y2="28" stroke={c} strokeWidth="2.4" strokeLinecap="round" />
                <line x1={lx} y1={idx % 2 === 0 ? 7 : 9} x2={lx} y2="28" stroke="#FFFFFF" strokeWidth="1" strokeLinecap="round" />
              </g>
            ))}
            <ellipse cx="18" cy="28" rx="10" ry="2.2" fill="#FEF08A" fillOpacity="0.45" />
          </g>
        );
      case 'aegis_protocol':
        // Гексагональный квантовый купол с молниями
        return (
          <g>
            <polygon points="18,7 26.5,12 26.5,24 18,29 9.5,24 9.5,12" fill={c} fillOpacity="0.25" stroke={c} strokeWidth="1.7" />
            <polyline points="19,10.5 14.5,18 18.5,18 16.5,25.5 22,17 18,17" fill="#FEF08A" stroke="#FFFFFF" strokeWidth="0.8" strokeLinejoin="round" />
          </g>
        );
      case 'omega_resonance':
        // Знак Ω (Омега) с солнечной вспышкой
        return (
          <g>
            <circle cx="18" cy="18" r="10.5" fill={c} fillOpacity="0.16" />
            <path d="M11 25.5 H15 L14.2 22.8 A6.6 6.6 0 1 1 21.8 22.8 L21 25.5 H25" stroke="#FEF08A" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="18" cy="14" r="2.2" fill="#FFFFFF" />
          </g>
        );

      default:
        return (
          <g>
            <polygon points="18,7 26.5,13 24,25 12,25 9.5,13" fill={c} fillOpacity="0.26" stroke={c} strokeWidth="1.6" />
            <circle cx="18" cy="17.5" r="3.9" fill="#F3E8FF" stroke={c} strokeWidth="1.3" />
          </g>
        );
    }
  };

  const isTier6 = skill.tier >= 6 || Boolean(skill.isQuantum);

  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" className="shrink-0">
      <polygon
        points="18,1.5 32.5,9.5 32.5,26.5 18,34.5 3.5,26.5 3.5,9.5"
        fill="#080E1C"
        stroke={isTier6 && !locked ? '#FDE047' : c}
        strokeWidth={isTier6 ? '1.7' : '1.3'}
        strokeOpacity={locked ? 0.35 : 0.85}
      />
      {isTier6 && !locked && (
        <polygon
          points="18,3.2 31,10.3 31,25.7 18,32.8 5,25.7 5,10.3"
          fill="none"
          stroke={c}
          strokeWidth="0.9"
          strokeOpacity="0.7"
        />
      )}
      <polygon
        points="18,4 30,10.8 30,25.2 18,32 6,25.2 6,10.8"
        fill={c}
        fillOpacity={locked ? 0.03 : isTier6 ? 0.14 : 0.09}
      />
      {renderInner()}
      {typeof level === 'number' && !locked && (
        <g>
          {Array.from({ length: Math.min(7, skill.maxLevel || 7) }).map((_, i) => (
            <rect
              key={i}
              x={8.5 + i * 2.8}
              y={30.4}
              width={2}
              height={1.8}
              rx={0.5}
              fill={i < level ? c : '#1E293B'}
            />
          ))}
        </g>
      )}
    </svg>
  );
};

export const SkillSelector: React.FC<SkillSelectorProps> = ({
  progress,
  onEquipSkill,
  onUpgradeSkill,
  onSynthesizeSkill,
  mode = 'full',
}) => {
  const [activeSlotIndex, setActiveSlotIndex] = useState<0 | 1 | 2>(0);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [branchFilter, setBranchFilter] = useState<SkillBranch | 'all'>('all');
  const [sortMode, setSortMode] = useState<'branch' | 'power'>('branch');
  const [lockedPreviewId, setLockedPreviewId] = useState<SkillId | null>(null);
  const [expandedSkills, setExpandedSkills] = useState<Record<string, boolean>>({});

  const toggleSkillDetails = (id: SkillId) => {
    soundEngine.uiClick();
    setExpandedSkills((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const equipped = progress.equippedSkills;
  const activeSlotSkillId = equipped[activeSlotIndex] ?? equipped[0];
  const previewSkill = getSkillById(lockedPreviewId ?? activeSlotSkillId);
  const previewLv = progress.skillLevels[previewSkill.id] || 1;
  const previewPower = computeSkillPowerRating(previewSkill.id, previewLv);
  const previewTierMeta = getSkillTierBadgeMeta(previewSkill.tier);

  const equippedPowers = equipped.map((id) =>
    computeSkillPowerRating(id, progress.skillLevels[id] || 1).powerPct
  );
  const weakestEquippedPower =
    equippedPowers.length > 0 ? Math.min(...equippedPowers) : 100;

  const unlockedList = SKILLS_CATALOG.filter((s) => progress.unlockedSkills.includes(s.id));
  const baseFiltered = SKILLS_CATALOG.filter(
    (s) => branchFilter === 'all' || s.branch === branchFilter
  );
  const filteredCatalog =
    sortMode === 'power'
      ? [...baseFiltered].sort((a, b) => {
          const pA = computeSkillPowerRating(a.id, progress.skillLevels[a.id] || 1).powerPct;
          const pB = computeSkillPowerRating(b.id, progress.skillLevels[b.id] || 1).powerPct;
          if (pB !== pA) return pB - pA;
          return b.tier - a.tier;
        })
      : baseFiltered;

  if (mode === 'compact') {
    const sortedCompact = [...unlockedList].sort((a, b) => {
      const pA = computeSkillPowerRating(a.id, progress.skillLevels[a.id] || 1).powerPct;
      const pB = computeSkillPowerRating(b.id, progress.skillLevels[b.id] || 1).powerPct;
      return pB - pA;
    });

    return (
      <div className="rounded-xl border border-slate-800 bg-slate-900/65 p-2.5">
        <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px]">
          <span className="font-semibold text-slate-200">
            Активные навыки
            {pickerOpen && (
              <span className="ml-1.5 font-mono-num text-[11px] font-normal text-slate-400">
                ({unlockedList.length}/{SKILLS_CATALOG.length}) · Слот {SLOT_NUMBERS[activeSlotIndex]}
              </span>
            )}
          </span>
          <button
            type="button"
            onClick={() => {
              soundEngine.uiClick();
              setPickerOpen((v) => !v);
            }}
            className={`min-h-[38px] rounded-md border px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${
              pickerOpen
                ? 'border-teal-400/50 bg-teal-500/15 text-teal-200'
                : 'border-slate-700 bg-slate-800/80 text-slate-300 hover:border-slate-500 hover:text-slate-100'
            }`}
          >
            {pickerOpen ? 'Готово' : 'Изменить'}
          </button>
        </div>

        {/* 3 Active Slots Row (Слот 1 / Слот 2 / Слот 3) */}
        <div className="grid grid-cols-3 gap-1.5">
          {[0, 1, 2].map((slotIdx) => {
            const sId = equipped[slotIdx] ?? SKILLS_CATALOG[slotIdx].id;
            const def = getSkillById(sId);
            const lv = progress.skillLevels[sId] || 1;
            const rating = computeSkillPowerRating(def.id, lv);
            const isSlotSelected = pickerOpen && activeSlotIndex === slotIdx;
            return (
              <button
                key={slotIdx}
                type="button"
                onClick={() => {
                  soundEngine.uiClick();
                  setLockedPreviewId(null);
                  setActiveSlotIndex(slotIdx as 0 | 1 | 2);
                  setPickerOpen(true);
                }}
                className={`flex flex-col items-start gap-1 rounded-lg border px-2 py-1.5 text-left transition-all ${
                  isSlotSelected
                    ? 'bg-slate-800/95'
                    : 'border-slate-800 bg-slate-950/80 hover:border-slate-600'
                }`}
                style={
                  isSlotSelected
                    ? {
                        borderColor: def.accent,
                        boxShadow: `0 0 10px -4px ${def.accent}`,
                      }
                    : undefined
                }
              >
                <div className="flex w-full items-center justify-between gap-1">
                  <SkillEmblem skill={def} size={20} />
                  <span className="font-mono-num text-[11px] font-semibold text-teal-300">
                    {rating.powerPct}%
                  </span>
                </div>
                <div className="line-clamp-2 w-full whitespace-normal text-[11px] font-medium leading-tight text-slate-100">
                  {def.name}
                </div>
              </button>
            );
          })}
        </div>

        {/* Collapsible Unlocked Skills Drawer */}
        {pickerOpen && (
          <div className="mt-2 border-t border-slate-800/80 pt-2">
            <div className="grid max-h-[154px] grid-cols-3 gap-1.5 overflow-y-auto custom-scroll pr-0.5">
              {sortedCompact.map((def) => {
                const slotIdx = equipped.indexOf(def.id);
                const isEquipped = slotIdx !== -1;
                const lv = progress.skillLevels[def.id] || 1;
                const rating = computeSkillPowerRating(def.id, lv);
                const tierMeta = getSkillTierBadgeMeta(def.tier);
                const deltaWeakest = rating.powerPct - weakestEquippedPower;
                return (
                  <button
                    key={def.id}
                    type="button"
                    onClick={() => {
                      soundEngine.uiClick();
                      setLockedPreviewId(null);
                      onEquipSkill(def.id, activeSlotIndex);
                    }}
                    className={`relative flex flex-col items-center justify-center rounded-lg border p-1.5 transition-all ${
                      isEquipped
                        ? 'bg-slate-800/90'
                        : 'border-slate-800 bg-slate-950/75 hover:border-slate-600 active:scale-95'
                    }`}
                    style={isEquipped ? { borderColor: def.accent } : undefined}
                  >
                    <span
                      className={`absolute left-1 top-1 rounded border px-1 font-mono-num text-[11px] font-bold ${tierMeta.bgClass} ${tierMeta.borderClass} ${tierMeta.textClass}`}
                    >
                      {tierMeta.shortLabel}
                    </span>
                    <SkillEmblem skill={def} size={22} />
                    <span className="mt-1 w-full truncate text-center text-[11px] font-medium text-slate-200">
                      {def.name}
                    </span>
                    <div className="flex items-center gap-1 font-mono-num text-[11px]">
                      <span className="text-slate-300">Ур.{lv}</span>
                      <span className="text-teal-300">{rating.powerPct}%</span>
                      {!isEquipped && deltaWeakest !== 0 && (
                        <span className={deltaWeakest > 0 ? 'text-emerald-400' : 'text-rose-400'}>
                          {deltaWeakest > 0 ? `+${deltaWeakest}%` : `${deltaWeakest}%`}
                        </span>
                      )}
                    </div>
                    {isEquipped && (
                      <span
                        className="absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded bg-slate-950/90 px-0.5 font-mono-num text-[11px] font-bold"
                        style={{ color: def.accent }}
                      >
                        {SLOT_NUMBERS[slotIdx]}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-2 text-[11px] leading-snug text-slate-400">
              <span>
                <strong style={{ color: previewSkill.accent }}>
                  {previewSkill.name} ({previewTierMeta.shortLabel} · Мощь {previewPower.powerPct}%):
                </strong>{' '}
                {previewSkill.description}
              </span>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {/* Compact Active 3-Slot Selector (Слот 1 / Слот 2 / Слот 3) */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/65 p-2.5">
        <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-slate-200">Активные слоты</span>
          <span className="font-mono-num text-[11px] text-teal-300">
            Слот {SLOT_NUMBERS[activeSlotIndex]}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {[0, 1, 2].map((slotIdx) => {
            const sId = equipped[slotIdx] ?? SKILLS_CATALOG[slotIdx].id;
            const def = getSkillById(sId);
            const lv = progress.skillLevels[sId] || 1;
            const rating = computeSkillPowerRating(def.id, lv);
            const isSlotSelected = activeSlotIndex === slotIdx;

            return (
              <button
                key={slotIdx}
                type="button"
                onClick={() => {
                  soundEngine.uiClick();
                  setActiveSlotIndex(slotIdx as 0 | 1 | 2);
                }}
                className={`flex min-w-0 flex-col items-start overflow-hidden rounded-lg border p-1.5 text-left transition-all ${
                  isSlotSelected
                    ? 'bg-slate-800/95'
                    : 'border-slate-800 bg-slate-950/75 hover:border-slate-600'
                }`}
                style={
                  isSlotSelected
                    ? {
                        borderColor: def.accent,
                        boxShadow: `0 0 10px -5px ${def.accent}`,
                      }
                    : undefined
                }
              >
                <div className="flex w-full items-center justify-between gap-1">
                  <SkillEmblem skill={def} size={20} />
                  <span
                    className="font-mono-num text-[11px] font-bold"
                    style={{ color: isSlotSelected ? def.accent : '#94A3B8' }}
                  >
                    Слот {SLOT_NUMBERS[slotIdx]}
                  </span>
                </div>
                <div className="mt-1 truncate w-full text-[11px] font-semibold leading-tight text-slate-100">
                  {def.name}
                </div>
                <div className="mt-0.5 flex w-full items-center justify-between gap-1 font-mono-num text-[11px] leading-none text-slate-400">
                  <span>Ур.{lv}</span>
                  <span className="font-bold text-teal-300">{rating.powerPct}%</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Single-Row Branch Filter + Sort Toggle */}
      <div className="flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/55 p-1.5">
        <HorizontalScrollStrip className="flex min-w-0 flex-1 gap-1">
          <button
            type="button"
            onClick={() => {
              soundEngine.uiTab();
              setBranchFilter('all');
            }}
            className={`min-h-[34px] shrink-0 rounded-lg px-2.5 text-[11px] font-semibold whitespace-nowrap transition-colors ${
              branchFilter === 'all'
                ? 'bg-slate-800 text-teal-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Все
          </button>
          {SKILL_BRANCHES.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => {
                soundEngine.uiTab();
                setBranchFilter(b.id);
              }}
              className={`min-h-[34px] shrink-0 rounded-lg px-2.5 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                branchFilter === b.id
                  ? 'bg-slate-800 text-slate-100'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              style={branchFilter === b.id ? { color: b.accent } : undefined}
            >
              {b.name}
            </button>
          ))}
        </HorizontalScrollStrip>

        <button
          type="button"
          onClick={() => {
            soundEngine.uiTab();
            setSortMode((prev) => (prev === 'branch' ? 'power' : 'branch'));
          }}
          title={sortMode === 'power' ? 'Сортировка: по мощи' : 'Сортировка: по веткам'}
          className={`flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg border px-2 text-[11px] font-semibold whitespace-nowrap transition-colors ${
            sortMode === 'power'
              ? 'border-amber-400/50 bg-amber-500/15 text-amber-300'
              : 'border-slate-700/80 bg-slate-950/80 text-slate-300 hover:border-slate-600'
          }`}
        >
          <ArrowDownWideNarrow className="h-3.5 w-3.5" />
          <span>{sortMode === 'power' ? 'Мощь' : 'Ветки'}</span>
        </button>
      </div>

      {/* Compact Skill Cards */}
      <div className="space-y-2">
        {filteredCatalog.map((def) => {
          const synth = getSkillSynthesisStatus(progress, def);
          const unlocked = synth.unlocked;
          const equippedSlotIdx = equipped.indexOf(def.id);
          const isEquipped = equippedSlotIdx !== -1;
          const isInActiveSlot = equippedSlotIdx === activeSlotIndex;
          const level = progress.skillLevels[def.id] || 1;
          const isMax = level >= def.maxLevel;
          const cooldownSec = getSkillCooldownForLevel(def, level);
          const rating = computeSkillPowerRating(def.id, unlocked ? level : 1);
          const tierMeta = getSkillTierBadgeMeta(def.tier);
          const deltaWeakest = rating.powerPct - weakestEquippedPower;
          const crystalCost = getSkillUpgradeCost(def, level);
          const alloyCost = getSkillUpgradeAlloyCost(def, level);
          const canUpgrade =
            unlocked &&
            !isMax &&
            progress.crystals >= crystalCost &&
            progress.alloy >= alloyCost;
          const reqBuilding = def.synthesis ? getBuildingById(def.synthesis.buildingId) : null;
          const detailsExpanded = Boolean(expandedSkills[def.id]);

          return (
            <div
              key={def.id}
              className={`rounded-xl border p-3 transition-all ${
                isEquipped
                  ? 'bg-slate-900/90'
                  : unlocked
                    ? 'border-slate-800/90 bg-slate-900/50'
                    : 'border-slate-800/60 bg-slate-950/55'
              }`}
              style={
                isEquipped
                  ? {
                      borderColor: def.accent,
                      boxShadow: `0 0 14px -7px ${def.accent}`,
                    }
                  : undefined
              }
            >
              {/* Compact Front Face: Emblem + Name/Tier/Level + Power % + 1-line summary */}
              <div className="flex items-start gap-2.5">
                <div className={!unlocked ? 'opacity-60' : undefined}>
                  <SkillEmblem skill={def} size={36} level={unlocked ? level : undefined} locked={!unlocked} />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1">
                        <span
                          className={`rounded border px-1 py-0.5 font-mono-num text-[11px] font-bold leading-none ${tierMeta.bgClass} ${tierMeta.borderClass} ${tierMeta.textClass}`}
                        >
                          {tierMeta.shortLabel}
                        </span>
                        <h3 className="truncate text-sm font-semibold text-slate-100">{def.name}</h3>
                      </div>
                      <div
                        className="mt-0.5 truncate text-[11px] font-medium"
                        style={{ color: def.accent }}
                      >
                        {def.shortHint}
                      </div>
                    </div>

                    <div className="shrink-0 text-right font-mono-num leading-tight">
                      <div className="text-xs font-bold text-teal-300">
                        Мощь {rating.powerPct}%
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {unlocked ? `Ур.${level}/${def.maxLevel}` : `${cooldownSec}с`}
                        {!isEquipped && deltaWeakest > 0 && (
                          <span className="ml-1 text-emerald-400">+{deltaWeakest}%</span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Row + Details Toggle */}
              {unlocked ? (
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5 border-t border-slate-800/70 pt-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={isInActiveSlot}
                      onClick={() => {
                        soundEngine.uiClick();
                        onEquipSkill(def.id, activeSlotIndex);
                      }}
                      className={`flex min-h-[36px] items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap transition-all ${
                        isInActiveSlot
                          ? 'cursor-default border-slate-700 bg-slate-800 text-teal-300'
                          : isEquipped
                            ? 'border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-500 active:scale-95'
                            : 'border-slate-700 bg-slate-900 text-slate-100 hover:border-teal-400/70 active:scale-95'
                      }`}
                    >
                      {isInActiveSlot ? (
                        <>
                          <Check className="h-3 w-3" />
                          <span>Слот {SLOT_NUMBERS[activeSlotIndex]}</span>
                        </>
                      ) : isEquipped ? (
                        <span>
                          Слот {SLOT_NUMBERS[equippedSlotIdx]} → {SLOT_NUMBERS[activeSlotIndex]}
                        </span>
                      ) : (
                        <span>В слот {SLOT_NUMBERS[activeSlotIndex]}</span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleSkillDetails(def.id)}
                      aria-expanded={detailsExpanded}
                      className={`inline-flex min-h-[36px] items-center gap-0.5 rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors ${
                        detailsExpanded
                          ? 'border-teal-400/50 bg-teal-500/10 text-teal-200'
                          : 'border-slate-800 bg-slate-950/70 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                      }`}
                    >
                      <span>Детали</span>
                      {detailsExpanded ? (
                        <ChevronUp className="h-3 w-3" />
                      ) : (
                        <ChevronDown className="h-3 w-3" />
                      )}
                    </button>
                  </div>

                  {onUpgradeSkill && (
                    <button
                      type="button"
                      disabled={!canUpgrade}
                      onClick={() => onUpgradeSkill(def.id)}
                      className={`flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap transition-all ${
                        isMax
                          ? 'cursor-default bg-slate-800/80 text-slate-500'
                          : canUpgrade
                            ? 'bg-teal-400 text-slate-950 hover:bg-teal-300 active:scale-95'
                            : 'cursor-not-allowed bg-slate-800/70 text-slate-500'
                      }`}
                    >
                      {isMax ? (
                        <span>Макс.</span>
                      ) : (
                        <>
                          <span>Улучшить</span>
                          <span className="flex items-center gap-1 font-mono-num tabular-nums">
                            <span className="flex items-center gap-0.5">
                              <ResourceIcon type="crystals" size={11} />
                              {crystalCost}
                            </span>
                            <span className="flex items-center gap-0.5">
                              <ResourceIcon type="alloy" size={11} />
                              {alloyCost}
                            </span>
                          </span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              ) : (
                def.synthesis && (
                  <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-800/70 pt-2">
                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
                      <button
                        type="button"
                        onClick={() => toggleSkillDetails(def.id)}
                        aria-expanded={detailsExpanded}
                        className={`inline-flex min-h-[34px] items-center gap-0.5 rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors ${
                          detailsExpanded
                            ? 'border-teal-400/50 bg-teal-500/10 text-teal-200'
                            : 'border-slate-800 bg-slate-950/70 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                        }`}
                      >
                        <span>Детали</span>
                        {detailsExpanded ? (
                          <ChevronUp className="h-3 w-3" />
                        ) : (
                          <ChevronDown className="h-3 w-3" />
                        )}
                      </button>

                      <span className="inline-flex items-center gap-1.5 font-mono-num tabular-nums">
                        <span className={`flex items-center gap-0.5 ${synth.alloyMet ? 'text-amber-300' : 'text-rose-400'}`}>
                          <ResourceIcon type="alloy" size={11} />
                          {def.synthesis.alloyCost}
                        </span>
                        <span className={`flex items-center gap-0.5 ${synth.techMet ? 'text-violet-300' : 'text-rose-400'}`}>
                          <ResourceIcon type="techData" size={11} />
                          {def.synthesis.techDataCost}
                        </span>
                        {(def.synthesis.swarmCoreCost ?? 0) > 0 && (
                          <span className={`flex items-center gap-0.5 ${synth.coreMet ? 'text-rose-300' : 'text-rose-400'}`}>
                            <ResourceIcon type="swarmCores" size={11} />
                            ×{def.synthesis.swarmCoreCost}
                          </span>
                        )}
                      </span>
                    </div>

                    {onSynthesizeSkill && (
                      <button
                        type="button"
                        disabled={!synth.canSynthesize}
                        onClick={() => {
                          soundEngine.upgradePick();
                          onSynthesizeSkill(def.id);
                        }}
                        className={`flex min-h-[36px] shrink-0 items-center justify-center gap-1 rounded-lg px-3 py-1 text-xs font-semibold whitespace-nowrap transition-all ${
                          synth.canSynthesize
                            ? 'bg-violet-400 text-slate-950 hover:bg-violet-300 active:scale-95'
                            : 'cursor-not-allowed bg-slate-800 text-slate-500'
                        }`}
                      >
                        {!synth.canSynthesize && <Lock className="h-3 w-3" />}
                        <span>Синтез</span>
                      </button>
                    )}
                  </div>
                )
              )}

              {/* Expandable Skill Details Drawer */}
              {detailsExpanded && (
                <div className="mt-2.5 space-y-2 border-t border-slate-800/80 pt-2 text-[11px]">
                  <p className="leading-relaxed text-slate-300">{def.description}</p>

                  {(() => {
                    const inspectorRows = getSkillInspectorNumbers(def, unlocked ? level : 1);
                    if (inspectorRows.length === 0) return null;
                    return (
                      <div className="flex flex-wrap gap-1.5">
                        {inspectorRows.map((row) => (
                          <span
                            key={row.label}
                            className="inline-flex items-center gap-1 rounded border border-slate-800 bg-slate-950/80 px-1.5 py-0.5 font-mono-num text-[11px] tabular-nums text-slate-200"
                          >
                            <span className="font-sans text-slate-400">{row.label}:</span>
                            <span className="font-semibold text-teal-200">{row.current}</span>
                            {row.next && unlocked && !isMax && (
                              <span className="text-emerald-400">→ {row.next}</span>
                            )}
                          </span>
                        ))}
                      </div>
                    );
                  })()}

                  {def.tier >= 3 && def.tierBonusLabel && (
                    <div className="rounded border border-emerald-500/25 bg-emerald-950/25 px-2 py-1 text-emerald-300">
                      Бонус Тира: {def.tierBonusLabel}
                    </div>
                  )}

                  {unlocked ? (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-teal-300">{def.upgradeBonusLabel}</span>
                        <span className="font-mono-num text-slate-300">Откат: {cooldownSec}с</span>
                      </div>
                      <div className="flex gap-1">
                        {Array.from({ length: def.maxLevel }).map((_, i) => (
                          <div
                            key={i}
                            className="h-1.5 flex-1 rounded-xs transition-colors"
                            style={{
                              backgroundColor: i < level ? def.accent : '#1E293B',
                            }}
                          />
                        ))}
                      </div>
                    </div>
                  ) : (
                    def.synthesis && (
                      <div className="text-slate-400">
                        Требования:{' '}
                        <span className={synth.labMet ? 'text-teal-300' : 'text-rose-300'}>
                          Лаб. ур.{def.synthesis.labLevel}
                        </span>
                        {reqBuilding && (
                          <>
                            {' · '}
                            <span className={synth.buildingMet ? 'text-teal-300' : 'text-rose-300'}>
                              {reqBuilding.shortName} ур.{def.synthesis.buildingLevel}
                            </span>
                          </>
                        )}
                        {' · '}
                        <span>Откат {cooldownSec}с</span>
                      </div>
                    )
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
