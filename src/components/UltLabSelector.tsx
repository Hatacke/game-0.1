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
      <div className="obs-card flex flex-wrap items-center justify-between gap-2 rounded-2xl border-purple-400/35 px-3 py-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-purple-300 shrink-0" />
            <span className="font-display text-xs font-bold tracking-tight text-[#F8FBFF]">
              Лаборатория Ульт · {effectiveLevel > 0 ? `Ур. ${effectiveLevel}` : 'Не построена'}
            </span>
          </div>
          <p className="text-[11px] text-[#C5D6EE] mt-0.5 leading-snug">
            {effectiveLevel > 0 ? (
              <>
                Открыто Ульт: <span className="font-mono-num font-bold text-purple-200">{unlockedMax}/10</span>
                {omega.omegaLevels > 0 ? (
                  <span className="ml-1.5 text-[#FAE897] font-semibold">
                    · Тир «Омега»: +{omega.powerBonusPct}% силы, −{omega.chargeReductionPct}% заряда
                  </span>
                ) : (
                  <span className="ml-1.5 text-[#9EB5D9]">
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
            <p className="mt-1 text-[11px] font-semibold text-[#FAE897] leading-snug">
              Мастерство: {masteryBonusText}
            </p>
          )}
        </div>
      </div>

      {/* First-time Ult selection highlight hint (Iskra 1-line guide) */}
      {showFirstTip && (
        <div className="obs-card rounded-2xl border-[#38ECC8]/45 px-3 py-2 flex items-center justify-between gap-2">
          <div className="text-[11px] text-[#F8FBFF] leading-snug">
            <span className="font-bold text-[#38ECC8]">Искра: </span>
            Выбранная Ульта заряжается в «Обороне базы» и запускается прямо от Героя кнопкой справа внизу.
          </div>
          <button
            type="button"
            onClick={dismissTip}
            className="obs-btn-secondary !min-h-[40px] shrink-0 rounded-xl px-3 py-1 text-[11px] font-bold"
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
              className={`rounded-2xl p-2.5 transition-all ${
                isSelected
                  ? 'obs-card border-[#38ECC8]/60 ring-1 ring-[#38ECC8]/30'
                  : isUnlocked
                    ? 'obs-card'
                    : 'obs-card-locked'
              } ${showFirstTip && isUnlocked && !isSelected ? 'ring-1 ring-[#38ECC8]/40' : ''}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div
                    className="obs-pedestal w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      borderColor: isUnlocked ? `${ult.color}66` : undefined,
                      color: isUnlocked ? ult.color : '#8399BF',
                    }}
                  >
                    {isUnlocked ? <UltIcon icon={ult.icon} className="w-4 h-4" /> : <Lock className="w-3.5 h-3.5" />}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[11px] font-mono-num font-bold px-1.5 py-0.5 rounded-md bg-[#081326] text-[#C5D6EE]">
                        Ур. {ult.unlockLabLevel}
                      </span>
                      <span
                        className="text-[11px] font-mono-num font-bold px-1.5 py-0.5 rounded-md"
                        style={{
                          backgroundColor: `${ult.color}1F`,
                          color: isUnlocked ? ult.color : '#9EB5D9',
                        }}
                      >
                        Индекс {effectivePower}%
                      </span>
                    </div>
                    <div className="text-xs font-extrabold text-[#F8FBFF] leading-tight mt-0.5">
                      {ult.name}
                    </div>
                  </div>
                </div>

                {isUnlocked ? (
                  <button
                    type="button"
                    onClick={() => handlePick(ult)}
                    className={`shrink-0 !min-h-[40px] rounded-xl px-3 py-1.5 text-[11px] font-bold flex items-center gap-1 ${
                      isSelected
                        ? 'obs-btn-secondary !border-[#38ECC8]/55 !bg-[#38ECC8]/18 !text-[#9FFAE6]'
                        : 'obs-btn-jade'
                    }`}
                  >
                    {isSelected ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#38ECC8]" />
                        Выбрано
                      </>
                    ) : (
                      'Выбрать'
                    )}
                  </button>
                ) : (
                  <span className="obs-btn-disabled !min-h-[40px] inline-flex shrink-0 items-center rounded-xl px-2.5 py-1 text-[11px] font-bold">
                    Ур. {ult.unlockLabLevel} Лаб.
                  </span>
                )}
              </div>

              <p className="mt-1.5 text-[11px] text-[#C5D6EE] leading-snug">
                {ult.heroInteraction}
              </p>

              {ult.keyEffects && ult.keyEffects.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {ult.keyEffects.map((eff, idx) => (
                    <span
                      key={idx}
                      className="obs-pedestal rounded-md px-1.5 py-0.5 text-[11px] text-[#C5D6EE]"
                    >
                      {eff}
                    </span>
                  ))}
                </div>
              )}

              {!isUnlocked && (
                <div className="mt-1.5 text-[11px] font-semibold text-[#FAE897] flex items-center gap-1">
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
