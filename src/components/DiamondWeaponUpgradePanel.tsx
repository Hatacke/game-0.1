import React from 'react';
import { ArrowUpCircle, Crown, Sparkles } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { ResourceIcon } from './ResourceIcon';
import {
  DIAMOND_WEAPON_LV5_PERKS,
  DIAMOND_WEAPON_MAX_LEVEL,
  getDiamondWeaponLevel,
  getDiamondWeaponNextLevelDeltaLabel,
  getDiamondWeaponUpgradeCost,
  isDiamondWeaponId,
} from '../data/diamondWeaponUpgrades';
import { PlayerProgress, WeaponId } from '../types/game';

interface DiamondWeaponLevelBadgeProps {
  level: number;
  compact?: boolean;
}

export const DiamondWeaponLevelBadge: React.FC<DiamondWeaponLevelBadgeProps> = ({
  level,
  compact = false,
}) => {
  const isMax = level >= DIAMOND_WEAPON_MAX_LEVEL;

  if (compact) {
    return (
      <span
        className={`inline-flex items-center gap-0.5 rounded px-1 py-0.5 font-mono-num text-[7.5px] font-bold leading-none ${
          isMax
            ? 'border border-amber-400/70 bg-amber-500/25 text-amber-200 shadow-[0_0_8px_rgba(251,191,36,0.45)]'
            : 'border border-sky-400/45 bg-sky-500/20 text-sky-200'
        }`}
      >
        {isMax ? 'MAX' : `Ур.${level}`}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono-num text-[10px] font-bold leading-none whitespace-nowrap ${
        isMax
          ? 'border-amber-400/75 bg-gradient-to-r from-amber-500/25 via-yellow-400/20 to-amber-500/25 text-amber-200 shadow-[0_0_12px_rgba(251,191,36,0.38)]'
          : 'border-sky-400/45 bg-sky-500/15 text-sky-200'
      }`}
    >
      {isMax && <Crown className="h-2.5 w-2.5 animate-pulse text-amber-300" />}
      <span>{isMax ? 'Ур. 5/5 MAX' : `Ур. ${level}/${DIAMOND_WEAPON_MAX_LEVEL}`}</span>
    </span>
  );
};

interface DiamondWeaponUpgradePanelProps {
  weaponId: WeaponId;
  progress: PlayerProgress;
  onUpgrade: (weaponId: WeaponId) => void;
}

export const DiamondWeaponUpgradePanel: React.FC<DiamondWeaponUpgradePanelProps> = ({
  weaponId,
  progress,
  onUpgrade,
}) => {
  if (!isDiamondWeaponId(weaponId)) return null;

  const level = getDiamondWeaponLevel(progress.diamondWeaponLevels, weaponId);
  const perk = DIAMOND_WEAPON_LV5_PERKS[weaponId];

  if (level >= DIAMOND_WEAPON_MAX_LEVEL) {
    return (
      <div className="mt-2.5 rounded-lg border border-amber-400/50 bg-gradient-to-r from-amber-950/45 via-yellow-950/25 to-slate-950/85 p-2.5 shadow-[0_0_18px_-6px_rgba(251,191,36,0.35)]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-200">
            <Crown className="h-3.5 w-3.5 shrink-0 animate-pulse text-amber-300" />
            <span>Мастерство орудия · Ур. 5/5 MAX</span>
          </div>
          <span className="font-mono-num text-[9.5px] font-semibold text-amber-300/90">
            Перк активен
          </span>
        </div>
        <div className="mt-1.5 rounded-md border border-amber-400/25 bg-slate-950/60 px-2 py-1.5 text-[11px] leading-snug text-amber-100">
          <span className="font-semibold text-amber-300">«{perk.title}»:</span>{' '}
          <span className="text-slate-200">{perk.shortDesc}</span>
        </div>
        <div className="mt-1.5 font-mono-num text-[10px] text-amber-200/80">
          Бонус уровня: Урон +28% · Темп +12% · Крит +8% · Бронебой +10%
        </div>
      </div>
    );
  }

  const cost = getDiamondWeaponUpgradeCost(weaponId, level);
  if (!cost) return null;

  const hasAlloy = progress.alloy >= cost.alloy;
  const hasCores = (progress.swarmCores || 0) >= cost.swarmCores;
  const canAfford = hasAlloy && hasCores;
  const nextDelta = getDiamondWeaponNextLevelDeltaLabel(level);
  const isNextLv5 = cost.targetLevel === DIAMOND_WEAPON_MAX_LEVEL;

  return (
    <div
      className={`mt-2.5 rounded-lg border p-2.5 ${
        isNextLv5
          ? 'border-amber-400/40 bg-gradient-to-b from-amber-950/25 to-slate-950/85'
          : 'border-sky-400/25 bg-slate-950/75'
      }`}
    >
      {/* Top header & 5-pip progress bar */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold text-slate-100">
            Прокачка Ур. {level} → {cost.targetLevel}
          </span>
          <div className="flex items-center gap-1" aria-label={`Уровень ${level} из 5`}>
            {[1, 2, 3, 4, 5].map((step) => (
              <span
                key={step}
                className={`h-1.5 w-3 rounded-sm transition-colors ${
                  step <= level
                    ? 'bg-sky-400 shadow-[0_0_6px_rgba(56,189,248,0.65)]'
                    : step === cost.targetLevel
                      ? isNextLv5
                        ? 'bg-amber-400/60 animate-pulse'
                        : 'bg-sky-400/45 animate-pulse'
                      : 'bg-slate-800'
                }`}
              />
            ))}
          </div>
        </div>
        <span className="text-[10px] font-medium text-emerald-300/90">Мгновенно</span>
      </div>

      {/* Stat gain preview */}
      <div className="mt-1.5 font-mono-num text-[10.5px] font-semibold text-emerald-300">
        След. уровень: {nextDelta}
      </div>

      {/* Lv. 5 unique perk preview */}
      {isNextLv5 ? (
        <div className="mt-1.5 flex items-start gap-1.5 rounded-md border border-amber-400/35 bg-amber-500/10 px-2 py-1.5 text-[10.5px] leading-snug text-amber-100">
          <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
          <div>
            <span className="font-bold text-amber-300">Перк Ур. 5 «{perk.title}»:</span>{' '}
            <span>{perk.shortDesc}</span>
          </div>
        </div>
      ) : (
        <div className="mt-1 text-[10px] leading-snug text-slate-400">
          <span className="font-semibold text-amber-300/90">На Ур. 5:</span> «{perk.title}» —{' '}
          {perk.shortDesc}
        </div>
      )}

      {/* Costs & Upgrade CTA */}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2">
        <div className="flex flex-wrap items-center gap-2.5 font-mono-num text-[11px] font-bold tabular-nums">
          <span
            className={`inline-flex items-center gap-1 ${
              hasAlloy ? 'text-amber-300' : 'text-rose-400'
            }`}
            title={`Сплав: есть ${progress.alloy.toLocaleString('ru-RU')} из ${cost.alloy.toLocaleString('ru-RU')}`}
          >
            <ResourceIcon type="alloy" size={14} />
            <span>{cost.alloy.toLocaleString('ru-RU')}</span>
          </span>
          <span
            className={`inline-flex items-center gap-1 ${
              hasCores ? 'text-rose-300' : 'text-rose-400'
            }`}
            title={`Ядра Роя: есть ${(progress.swarmCores || 0).toLocaleString('ru-RU')} из ${cost.swarmCores.toLocaleString('ru-RU')}`}
          >
            <ResourceIcon type="swarmCores" size={14} />
            <span>{cost.swarmCores.toLocaleString('ru-RU')}</span>
          </span>
        </div>

        <button
          type="button"
          disabled={!canAfford}
          onClick={() => {
            if (!canAfford) return;
            soundEngine.uiClick();
            onUpgrade(weaponId);
          }}
          className={`inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11.5px] font-bold whitespace-nowrap transition-all ${
            canAfford
              ? isNextLv5
                ? 'bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 text-slate-950 shadow-[0_0_16px_-4px_rgba(251,191,36,0.75)] hover:brightness-105 active:scale-95'
                : 'bg-gradient-to-r from-sky-400 to-teal-300 text-slate-950 hover:brightness-105 active:scale-95'
              : 'cursor-not-allowed border border-slate-800 bg-slate-900 text-slate-500'
          }`}
        >
          <ArrowUpCircle className="h-3.5 w-3.5" />
          <span>Улучшить до Ур. {cost.targetLevel}</span>
        </button>
      </div>
    </div>
  );
};
