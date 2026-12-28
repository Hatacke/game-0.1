import React, { useEffect, useState } from 'react';
import {
  Check,
  Crosshair,
  Flame,
  Lock,
  Orbit,
  Radar,
  Rocket,
  Shield,
  Snowflake,
  Sparkles,
  Sun,
  Zap,
} from 'lucide-react';
import {
  BASE_DEFENSE_ULTS,
  BaseDefenseUltDef,
  BaseDefenseUltIconKey,
  BaseDefenseUltId,
  getUltLabOmegaBonuses,
  isUltLabFirstSelectTipSeen,
  markUltLabFirstSelectTipSeen,
  resolveSelectedBaseDefenseUlt,
} from '../data/baseDefenseUlts';

export function UltIcon({ icon, className }: { icon: BaseDefenseUltIconKey; className?: string }) {
  const cls = className || 'w-4 h-4';
  switch (icon) {
    case 'crosshair':
      return <Crosshair className={cls} />;
    case 'snowflake':
      return <Snowflake className={cls} />;
    case 'shield':
      return <Shield className={cls} />;
    case 'flame':
      return <Flame className={cls} />;
    case 'zap':
      return <Zap className={cls} />;
    case 'rocket':
      return <Rocket className={cls} />;
    case 'orbit':
      return <Orbit className={cls} />;
    case 'radar':
      return <Radar className={cls} />;
    case 'ray':
      return <Sparkles className={cls} />;
    case 'sun':
      return <Sun className={cls} />;
  }
}

interface UltLabSelectorProps {
  labLevel: number;
  selectedUltId?: BaseDefenseUltId;
  onSelectUlt: (ultId: BaseDefenseUltId) => void;
  compact?: boolean;
  showFirstOpenHint?: boolean;
  masteryBonusText?: string;
}

export const UltLabSelector: React.FC<UltLabSelectorProps> = ({
  labLevel,
  selectedUltId,
  onSelectUlt,
  compact = false,
  showFirstOpenHint = true,
  masteryBonusText,
}) => {
  const effectiveLevel = Math.max(0, Math.floor(labLevel));
  const unlockedMax = effectiveLevel > 0 ? Math.min(10, effectiveLevel) : 1;
  const activeId = resolveSelectedBaseDefenseUlt(selectedUltId, effectiveLevel);
  const omega = getUltLabOmegaBonuses(effectiveLevel);

  const [showFirstTip, setShowFirstTip] = useState(
    () => showFirstOpenHint && !isUltLabFirstSelectTipSeen()
  );

  useEffect(() => {
    if (showFirstOpenHint && !isUltLabFirstSelectTipSeen()) {
      setShowFirstTip(true);
    }
  }, [showFirstOpenHint]);

  const handlePick = (def: BaseDefenseUltDef) => {
    if (def.unlockLabLevel > unlockedMax) return;
    if (showFirstTip) {
      markUltLabFirstSelectTipSeen();
      setShowFirstTip(false);
    }
    onSelectUlt(def.id);
  };

  const dismissTip = () => {
    markUltLabFirstSelectTipSeen();
    setShowFirstTip(false);
  };

  return (
    <div className="space-y-2.5">
      {/* Header status strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-purple-500/30 bg-purple-950/25 px-3 py-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-purple-300 shrink-0" />
            <span className="text-xs font-black uppercase tracking-wider text-purple-100">
              Лаборатория Ульт · {effectiveLevel > 0 ? `Ур. ${effectiveLevel}` : 'Не построена'}
            </span>
          </div>
          <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">
            {effectiveLevel > 0 ? (
              <>
                Открыто Ульт: <span className="font-mono-num font-bold text-purple-200">{unlockedMax}/10</span>
                {omega.omegaLevels > 0 ? (
                  <span className="ml-1.5 text-amber-300 font-semibold">
                    · Тир «Омега»: +{omega.powerBonusPct}% силы, −{omega.chargeReductionPct}% заряда
                  </span>
                ) : (
                  <span className="ml-1.5 text-slate-400">
                    · На Ур. 11–15 Тир «Омега» усиливает все Ульты
                  </span>
                )}
              </>
            ) : (
              <span>
                Доступна базовая Ульта. Постройте Лабораторию Ульт, чтобы открывать Ульты 2–10.
              </span>
            )}
          </p>
          {masteryBonusText && (
            <p className="mt-1 text-[11px] font-semibold text-amber-300 leading-snug">
              Мастерство: {masteryBonusText}
            </p>
          )}
        </div>
      </div>

      {/* First-time Ult selection highlight hint (Iskra 1-line guide) */}
      {showFirstTip && (
        <div className="rounded-xl border border-cyan-400/45 bg-cyan-950/40 px-3 py-2 flex items-center justify-between gap-2">
          <div className="text-[11px] text-cyan-100 leading-snug">
            <span className="font-black text-cyan-300">Искра: </span>
            Выбранная Ульта заряжается в «Обороне базы» и запускается прямо от Героя кнопкой справа внизу.
          </div>
          <button
            type="button"
            onClick={dismissTip}
            className="shrink-0 min-h-[38px] rounded-lg border border-cyan-400/40 bg-cyan-500/20 px-2.5 py-1 text-[11px] font-bold text-cyan-100 hover:bg-cyan-500/35"
          >
            Понятно
          </button>
        </div>
      )}

      {/* 10 Progressive Ults list */}
      <div className={compact ? 'grid grid-cols-1 gap-2 max-h-[48vh] overflow-y-auto pr-0.5' : 'grid grid-cols-1 sm:grid-cols-2 gap-2'}>
        {BASE_DEFENSE_ULTS.map((ult) => {
          const isUnlocked = ult.unlockLabLevel <= unlockedMax;
          const isSelected = ult.id === activeId;
          const effectivePower = Math.round(ult.powerIndexPct * omega.powerMult);

          return (
            <div
              key={ult.id}
              className={`rounded-xl border p-2.5 transition-all ${
                isSelected
                  ? 'border-purple-400/75 bg-purple-950/35 ring-1 ring-purple-400/35'
                  : isUnlocked
                    ? 'border-white/10 bg-slate-950/75 hover:border-white/20'
                    : 'border-white/5 bg-slate-950/50 opacity-75'
              } ${showFirstTip && isUnlocked && !isSelected ? 'ring-1 ring-cyan-400/40' : ''}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div
                    className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border"
                    style={{
                      backgroundColor: isUnlocked ? `${ult.color}22` : 'rgba(15,23,42,0.8)',
                      borderColor: isUnlocked ? `${ult.color}66` : 'rgba(51,65,85,0.6)',
                      color: isUnlocked ? ult.color : '#64748B',
                    }}
                  >
                    {isUnlocked ? <UltIcon icon={ult.icon} className="w-4 h-4" /> : <Lock className="w-3.5 h-3.5" />}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[11px] font-mono-num font-bold px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                        Ур. {ult.unlockLabLevel}
                      </span>
                      <span
                        className="text-[11px] font-mono-num font-bold px-1.5 py-0.5 rounded"
                        style={{
                          backgroundColor: `${ult.color}1F`,
                          color: isUnlocked ? ult.color : '#94A3B8',
                        }}
                      >
                        Индекс {effectivePower}%
                      </span>
                    </div>
                    <div className="text-xs font-extrabold text-slate-100 leading-tight mt-0.5">
                      {ult.name}
                    </div>
                  </div>
                </div>

                {isUnlocked ? (
                  <button
                    type="button"
                    onClick={() => handlePick(ult)}
                    className={`shrink-0 min-h-[40px] rounded-lg px-2.5 py-1.5 text-[11px] font-black transition-all flex items-center gap-1 ${
                      isSelected
                        ? 'bg-purple-500/25 border border-purple-400/70 text-purple-100'
                        : 'bg-slate-800 border border-slate-600/80 text-slate-100 hover:bg-purple-600/30 hover:border-purple-400/60 active:scale-95'
                    }`}
                  >
                    {isSelected ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-purple-300" />
                        Выбрано
                      </>
                    ) : (
                      'Выбрать'
                    )}
                  </button>
                ) : (
                  <span className="shrink-0 text-[11px] font-bold text-slate-500 bg-slate-900 border border-slate-800 rounded-lg px-2 py-1 text-right leading-tight">
                    Ур. {ult.unlockLabLevel} Лаб.
                  </span>
                )}
              </div>

              <p className="mt-1.5 text-[11px] text-slate-300 leading-snug">
                {ult.heroInteraction}
              </p>

              {ult.keyEffects && ult.keyEffects.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {ult.keyEffects.map((eff, idx) => (
                    <span
                      key={idx}
                      className="rounded-md border border-white/10 bg-slate-900/90 px-1.5 py-0.5 text-[11px] text-slate-300"
                    >
                      {eff}
                    </span>
                  ))}
                </div>
              )}

              {!isUnlocked && (
                <div className="mt-1.5 text-[11px] font-semibold text-amber-400/90 flex items-center gap-1">
                  <Lock className="w-3 h-3 shrink-0" />
                  Откроется на Ур. {ult.unlockLabLevel} Лаборатории
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
