import React from 'react';
import { Cpu, Crosshair, Flame, HeartPulse, Shield, Sparkles, Zap } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { COMBAT_BOOSTERS, getCombatBoostersTotalCost } from '../data/resourceSinks';
import { CombatBoosterId, PlayerProgress } from '../types/game';

interface CombatBoostersPanelProps {
  progress: PlayerProgress;
  selected: CombatBoosterId[];
  onChange: (next: CombatBoosterId[]) => void;
}

export const CombatBoostersPanel: React.FC<CombatBoostersPanelProps> = ({
  progress,
  selected,
  onChange,
}) => {
  const totalCost = getCombatBoostersTotalCost(selected);
  const nanitesBal = progress.nanites || 0;
  const canAffordAll =
    progress.alloy >= totalCost.alloy &&
    (progress.plasma || 0) >= totalCost.plasma &&
    progress.techData >= totalCost.techData &&
    nanitesBal >= totalCost.nanites;

  const toggle = (id: CombatBoosterId) => {
    soundEngine.uiClick();
    if (selected.includes(id)) {
      onChange(selected.filter((x) => x !== id));
    } else {
      onChange([...selected, id]);
    }
  };

  const renderIcon = (id: CombatBoosterId) => {
    if (id === 'ammo') return <Flame className="h-3.5 w-3.5 shrink-0 text-orange-400" />;
    if (id === 'armor') return <Shield className="h-3.5 w-3.5 shrink-0 text-sky-400" />;
    if (id === 'beacon') return <Zap className="h-3.5 w-3.5 shrink-0 text-fuchsia-400" />;
    if (id === 'weakpoint') return <Crosshair className="h-3.5 w-3.5 shrink-0 text-rose-400" />;
    if (id === 'phoenix') return <HeartPulse className="h-3.5 w-3.5 shrink-0 text-emerald-400" />;
    if (id === 'nano_field') return <Cpu className="h-3.5 w-3.5 shrink-0 text-emerald-300" />;
    return <Sparkles className="h-3.5 w-3.5 shrink-0 text-violet-400" />;
  };

  return (
    <div className="mt-3 rounded-xl border border-slate-800/90 bg-slate-950/75 p-2.5">
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="font-bold text-slate-200">Тактическое усиление (на 1 бой)</span>
        {selected.length > 0 && (
          <span
            className={`font-mono-num text-[10.5px] font-semibold ${
              canAffordAll ? 'text-teal-300' : 'text-rose-400'
            }`}
          >
            {totalCost.alloy > 0 && `⚙ ${totalCost.alloy} `}
            {totalCost.plasma > 0 && `⚡ ${totalCost.plasma} `}
            {totalCost.techData > 0 && `🔷 ${totalCost.techData} `}
            {totalCost.nanites > 0 && `🧬 ${totalCost.nanites}`}
          </span>
        )}
      </div>

      <div className="mt-2 grid grid-cols-1 gap-1.5">
        {COMBAT_BOOSTERS.map((b) => {
          const active = selected.includes(b.id);
          const nextSelected = active ? selected : [...selected, b.id];
          const nextCost = getCombatBoostersTotalCost(nextSelected);
          const affordable =
            active ||
            (progress.alloy >= nextCost.alloy &&
              (progress.plasma || 0) >= nextCost.plasma &&
              progress.techData >= nextCost.techData &&
              nanitesBal >= nextCost.nanites);
          const isNaniteBooster = b.costNanites > 0;

          return (
            <button
              key={b.id}
              type="button"
              disabled={!affordable && !active}
              onClick={() => toggle(b.id)}
              title={b.description}
              className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left transition-all ${
                active
                  ? isNaniteBooster
                    ? 'border-emerald-400/80 bg-emerald-500/20 text-slate-100'
                    : 'border-teal-400/70 bg-teal-500/15 text-slate-100'
                  : affordable
                    ? isNaniteBooster
                      ? 'border-emerald-500/30 bg-emerald-950/20 text-slate-200 hover:border-emerald-400/50'
                      : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700'
                    : 'cursor-not-allowed border-slate-800/60 bg-slate-950/50 text-slate-500 opacity-60'
              }`}
            >
              <div className="flex min-w-0 items-center gap-2">
                {renderIcon(b.id)}
                <div className="min-w-0">
                  <div className="truncate text-[11px] font-semibold leading-tight">{b.name}</div>
                  <div className="truncate text-[10px] text-slate-400">{b.shortLabel}</div>
                </div>
              </div>
              <div className="shrink-0 text-right font-mono-num text-[10px] font-semibold">
                {b.costAlloy > 0 && (
                  <span
                    className={
                      progress.alloy >= b.costAlloy ? 'text-amber-300' : 'text-rose-400'
                    }
                  >
                    ⚙{b.costAlloy}
                  </span>
                )}
                {b.costAlloy > 0 &&
                  (b.costPlasma > 0 || b.costTechData > 0 || b.costNanites > 0) &&
                  ' '}
                {b.costPlasma > 0 && (
                  <span
                    className={
                      (progress.plasma || 0) >= b.costPlasma ? 'text-sky-300' : 'text-rose-400'
                    }
                  >
                    ⚡{b.costPlasma}
                  </span>
                )}
                {b.costPlasma > 0 && (b.costTechData > 0 || b.costNanites > 0) && ' '}
                {b.costTechData > 0 && (
                  <span
                    className={
                      progress.techData >= b.costTechData ? 'text-violet-300' : 'text-rose-400'
                    }
                  >
                    🔷{b.costTechData}
                  </span>
                )}
                {b.costTechData > 0 && b.costNanites > 0 && ' '}
                {b.costNanites > 0 && (
                  <span
                    className={
                      nanitesBal >= b.costNanites ? 'text-emerald-300' : 'text-rose-400'
                    }
                  >
                    🧬{b.costNanites}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
