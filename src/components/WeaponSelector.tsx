import React from 'react';
import { Check, Cpu, Database, Hammer, Lock, Sparkles, Wrench } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { canForgeWeapon, getWeaponById, WEAPONS } from '../data/campaign';
import { PlayerProgress, WeaponDef, WeaponId } from '../types/game';

interface WeaponSelectorProps {
  selectedWeapon: WeaponId;
  unlockedWeapons: WeaponId[];
  onSelectWeapon: (weaponId: WeaponId) => void;
  onForgeWeapon?: (weaponId: WeaponId) => void;
  progress?: PlayerProgress;
  mode?: 'full' | 'compact';
  baseAttackDamage?: number;
}

const COMPACT_WEAPON_LABELS: Record<WeaponId, string> = {
  pulse_rifle: 'Импульс',
  plasma_scatter: 'Плазма',
  rail_lance: 'Копьё',
  arc_projector: 'Тесла',
  void_resonator: 'Пустота',
  twin_gatling: 'Гатлинг',
  cryo_blizzard: 'Вьюга',
  ricochet_disc: 'Рикошет',
  acid_launcher: 'Кислота',
  wasp_missiles: 'Оса',
  prism_laser: 'Призма',
  grav_mortar: 'Мортира',
  shadow_sniper: 'Тень',
  nova_rifle: 'Нова',
  quantum_splitter: 'Квант',
  singularity_cannon: 'Сингул.',
  tachyon_lance: 'Тахион',
  astral_helix: 'Спираль',
  chrono_reaver: 'Жнец',
  beyond_catalyst: 'Предел',
};

export const WeaponEmblem: React.FC<{ weapon: WeaponDef; size?: number }> = ({
  weapon,
  size = 32,
}) => {
  const c = weapon.projectileColor;

  const renderGlyph = () => {
    switch (weapon.id) {
      case 'pulse_rifle':
        return (
          <g>
            <polygon points="18,6 23,17 20,28 16,28 13,17" fill="#0F172A" stroke={c} strokeWidth="1.5" />
            <polygon points="18,9 20.5,18 18,24 15.5,18" fill={c} />
            <line x1="18" y1="4" x2="18" y2="9" stroke="#F8FAFC" strokeWidth="1.8" />
          </g>
        );
      case 'plasma_scatter':
        return (
          <g>
            <polygon points="11,26 9,15 18,9 27,15 25,26" fill="#1E1B18" stroke={c} strokeWidth="1.5" />
            <circle cx="18" cy="18" r="5" fill={c} fillOpacity="0.35" stroke={c} strokeWidth="1.2" />
            <circle cx="18" cy="18" r="2.2" fill="#FEF08A" />
          </g>
        );
      case 'rail_lance':
        return (
          <g>
            <line x1="15" y1="29" x2="15" y2="9" stroke={c} strokeWidth="1.6" />
            <line x1="21" y1="29" x2="21" y2="9" stroke={c} strokeWidth="1.6" />
            <polygon points="18,5 20.5,14 18,28 15.5,14" fill="#FEF08A" />
            <rect x="13" y="21" width="10" height="4" fill="#0F172A" stroke={c} strokeWidth="1.2" />
          </g>
        );
      case 'arc_projector':
        return (
          <g>
            <polygon points="18,7 25,22 18,26 11,22" fill="#131126" stroke={c} strokeWidth="1.5" />
            <polyline points="12,13 17,15 15,19 22,17 19,24" stroke="#E9D5FF" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        );
      case 'void_resonator':
        return (
          <g>
            <polygon points="18,6 26,18 18,30 10,18" fill="#1F0B16" stroke={c} strokeWidth="1.5" />
            <polygon points="18,11 22,18 18,25 14,18" fill={c} fillOpacity="0.45" />
            <circle cx="18" cy="18" r="2.6" fill="#FDA4AF" />
          </g>
        );
      case 'twin_gatling':
        return (
          <g>
            <rect x="11" y="9" width="4" height="18" rx="1" fill="#0F172A" stroke={c} strokeWidth="1.4" />
            <rect x="21" y="9" width="4" height="18" rx="1" fill="#0F172A" stroke={c} strokeWidth="1.4" />
            <rect x="10" y="20" width="16" height="6" rx="1.5" fill={c} fillOpacity="0.4" stroke={c} strokeWidth="1.2" />
          </g>
        );
      case 'cryo_blizzard':
        return (
          <g>
            <line x1="18" y1="7" x2="18" y2="29" stroke={c} strokeWidth="1.7" />
            <line x1="8" y1="13" x2="28" y2="23" stroke={c} strokeWidth="1.7" />
            <line x1="28" y1="13" x2="8" y2="23" stroke={c} strokeWidth="1.7" />
            <circle cx="18" cy="18" r="3.5" fill="#E0F2FE" />
          </g>
        );
      case 'ricochet_disc':
        return (
          <g>
            <circle cx="18" cy="18" r="9.5" fill={c} fillOpacity="0.25" stroke={c} strokeWidth="1.8" />
            <circle cx="18" cy="18" r="4" fill="#ECFDF5" />
          </g>
        );
      case 'acid_launcher':
        return (
          <g>
            <rect x="12" y="10" width="12" height="16" rx="3" fill="#1A2E05" stroke={c} strokeWidth="1.6" />
            <circle cx="18" cy="19" r="3.5" fill="#BEF264" />
          </g>
        );
      case 'wasp_missiles':
        return (
          <g>
            <polygon points="13,7 16,15 16,27 10,27 10,15" fill={c} fillOpacity="0.6" stroke="#FEF3C7" strokeWidth="1.2" />
            <polygon points="23,7 26,15 26,27 20,27 20,15" fill={c} fillOpacity="0.6" stroke="#FEF3C7" strokeWidth="1.2" />
          </g>
        );
      case 'prism_laser':
        return (
          <g>
            <polygon points="18,6 28,26 8,26" fill={c} fillOpacity="0.25" stroke={c} strokeWidth="1.6" />
            <line x1="18" y1="6" x2="18" y2="26" stroke="#FAE8FF" strokeWidth="2" />
          </g>
        );
      case 'grav_mortar':
        return (
          <g>
            <circle cx="18" cy="18" r="9" fill="#431407" stroke={c} strokeWidth="1.8" />
            <circle cx="18" cy="18" r="4.5" fill={c} />
          </g>
        );
      case 'shadow_sniper':
        return (
          <g>
            <line x1="8" y1="28" x2="28" y2="8" stroke={c} strokeWidth="2.2" />
            <circle cx="18" cy="18" r="5" fill="none" stroke="#F3E8FF" strokeWidth="1.4" />
          </g>
        );
      case 'nova_rifle':
        return (
          <g>
            <polygon points="18,6 21,15 30,18 21,21 18,30 15,21 6,18 15,15" fill={c} fillOpacity="0.35" stroke={c} strokeWidth="1.4" />
            <circle cx="18" cy="18" r="3" fill="#FEF9C3" />
          </g>
        );
      case 'quantum_splitter':
        return (
          <g>
            <polygon points="18,7 26,15 23,27 13,27 10,15" fill="#042F2E" stroke={c} strokeWidth="1.6" />
            <line x1="18" y1="12" x2="12" y2="24" stroke="#CCFBF1" strokeWidth="1.5" />
            <line x1="18" y1="12" x2="24" y2="24" stroke="#CCFBF1" strokeWidth="1.5" />
            <circle cx="18" cy="12" r="2.2" fill="#CCFBF1" />
          </g>
        );
      case 'singularity_cannon':
        return (
          <g>
            <circle cx="18" cy="18" r="9" fill="#2E1065" stroke={c} strokeWidth="1.6" />
            <circle cx="18" cy="18" r="4.5" fill="#090D16" stroke="#F0ABFC" strokeWidth="1.5" />
            <path d="M10 18 A8 8 0 0 1 26 18" stroke={c} strokeWidth="1.2" strokeDasharray="3 2" />
          </g>
        );
      case 'tachyon_lance':
        return (
          <g>
            <polygon points="18,4 22,15 19.5,31 16.5,31 14,15" fill="#0C1E33" stroke={c} strokeWidth="1.5" />
            <line x1="18" y1="5" x2="18" y2="30" stroke="#E0F2FE" strokeWidth="2.1" />
            <line x1="11" y1="22" x2="25" y2="22" stroke={c} strokeWidth="1.4" />
          </g>
        );
      case 'astral_helix':
        return (
          <g>
            <path d="M12 28 C12 20, 24 16, 24 8" stroke={c} strokeWidth="1.9" strokeLinecap="round" />
            <path d="M24 28 C24 20, 12 16, 12 8" stroke="#E9D5FF" strokeWidth="1.7" strokeLinecap="round" />
            <circle cx="18" cy="18" r="2.8" fill="#F5D0FE" />
          </g>
        );
      case 'chrono_reaver':
        return (
          <g>
            <polygon points="18,6 27,16 18,30 9,16" fill="#042F2E" stroke={c} strokeWidth="1.6" />
            <line x1="18" y1="11" x2="18" y2="18" stroke="#FEF08A" strokeWidth="1.7" strokeLinecap="round" />
            <line x1="18" y1="18" x2="23" y2="20" stroke="#CCFBF1" strokeWidth="1.5" strokeLinecap="round" />
          </g>
        );
      case 'beyond_catalyst':
        return (
          <g>
            <polygon points="18,4 23,13 32,18 23,23 18,32 13,23 4,18 13,13" fill={c} fillOpacity="0.3" stroke={c} strokeWidth="1.5" />
            <polygon points="18,9 22,18 18,27 14,18" fill="#FFFFFF" />
          </g>
        );
    }
  };

  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" className="shrink-0">
      <rect
        x="1.5"
        y="1.5"
        width="33"
        height="33"
        rx="7"
        fill="#080D1A"
        stroke={c}
        strokeOpacity="0.4"
      />
      {renderGlyph()}
    </svg>
  );
};

export const WeaponSelector: React.FC<WeaponSelectorProps> = ({
  selectedWeapon,
  unlockedWeapons,
  onSelectWeapon,
  onForgeWeapon,
  progress,
  mode = 'full',
  baseAttackDamage,
}) => {
  const activeWeapon = getWeaponById(selectedWeapon);

  if (mode === 'compact') {
    return (
      <div className="rounded-xl border border-slate-800 bg-slate-900/65 p-2.5">
        <div className="mb-2 flex items-center justify-between gap-2 text-[11px]">
          <span className="font-semibold text-slate-300">
            Оружие ({unlockedWeapons.length}/{WEAPONS.length})
          </span>
          <span className="truncate font-semibold" style={{ color: activeWeapon.projectileColor }}>
            {activeWeapon.name} · {activeWeapon.tagline}
          </span>
        </div>

        <div className="grid max-h-[124px] grid-cols-5 gap-1.5 overflow-y-auto custom-scroll pr-0.5">
          {WEAPONS.map((w) => {
            const unlocked = unlockedWeapons.includes(w.id);
            const selected = selectedWeapon === w.id;
            return (
              <button
                key={w.id}
                type="button"
                disabled={!unlocked}
                title={unlocked ? `${w.name}: ${w.tagline}` : `Закрыто: ${w.unlockLabel}`}
                onClick={() => {
                  if (!unlocked) return;
                  soundEngine.uiClick();
                  onSelectWeapon(w.id);
                }}
                className={`relative flex flex-col items-center justify-center rounded-lg border p-1.5 transition-all ${
                  selected
                    ? 'bg-slate-800/95'
                    : unlocked
                      ? 'border-slate-800 bg-slate-950/75 hover:border-slate-600 active:scale-95'
                      : 'border-slate-800/60 bg-slate-950/40 opacity-45 cursor-not-allowed'
                }`}
                style={
                  selected
                    ? {
                        borderColor: w.projectileColor,
                        boxShadow: `0 0 12px -4px ${w.projectileColor}`,
                      }
                    : undefined
                }
              >
                <WeaponEmblem weapon={w} size={24} />
                <span className="mt-1 w-full truncate text-center text-[8.5px] font-medium text-slate-200">
                  {COMPACT_WEAPON_LABELS[w.id]}
                </span>
                {!unlocked && (
                  <span className="absolute right-1 top-1 flex h-3.5 w-3.5 items-center justify-center rounded bg-slate-950/90 text-slate-400">
                    <Lock className="h-2.5 w-2.5" />
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <p className="mt-2 text-[10px] leading-snug text-slate-400">{activeWeapon.description}</p>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {WEAPONS.map((w) => {
        const unlocked = unlockedWeapons.includes(w.id);
        const selected = selectedWeapon === w.id;
        const effectiveDmg =
          baseAttackDamage !== undefined ? Math.round(baseAttackDamage * w.damageMult) : null;
        const effectiveRate = (2.6 * w.fireRateMult).toFixed(2);
        const forgeable = Boolean(!unlocked && progress && canForgeWeapon(progress, w));

        return (
          <div
            key={w.id}
            className={`rounded-xl border p-3.5 transition-all ${
              selected
                ? 'bg-slate-900/90'
                : unlocked
                  ? 'border-slate-800/90 bg-slate-900/50'
                  : 'border-slate-800/60 bg-slate-950/50 opacity-85'
            }`}
            style={
              selected
                ? {
                    borderColor: w.projectileColor,
                    boxShadow: `0 0 16px -6px ${w.projectileColor}`,
                  }
                : undefined
            }
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-2.5">
                <WeaponEmblem weapon={w} size={38} />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <h3 className="text-sm font-semibold text-slate-100">{w.name}</h3>
                    {w.isExotic && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-300">
                        <Sparkles className="h-3 w-3" />
                        Экзотика
                      </span>
                    )}
                    <span
                      className="text-[11px] font-medium"
                      style={{ color: w.projectileColor }}
                    >
                      {w.tagline}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                    {w.description}
                  </p>
                </div>
              </div>
            </div>

            {/* Key stats strip */}
            <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-800/80 pt-2 font-mono-num text-[11px] text-slate-300">
              <span>
                Урон:{' '}
                <strong className="text-slate-100">
                  ×{w.damageMult.toFixed(2)}
                  {effectiveDmg !== null ? ` (${effectiveDmg})` : ''}
                </strong>
              </span>
              <span>
                Темп: <strong className="text-slate-100">{effectiveRate}/с</strong>
              </span>
              {w.armorPierce > 0 && (
                <span className="text-amber-300">
                  Бронебой {Math.round(w.armorPierce * 100)}%
                </span>
              )}
              {w.pierceCount > 1 && (
                <span className="text-yellow-300">Пробитие {w.pierceCount}</span>
              )}
              {w.splashRadius > 0 && (
                <span className="text-orange-300">
                  Сплеш {Math.round(w.splashMult * 100)}%
                </span>
              )}
              {w.guaranteedRicochetMult && (
                <span className="text-emerald-300">Отскок {Math.round(w.guaranteedRicochetMult * 100)}%</span>
              )}
              {w.acidPoolDuration && <span className="text-lime-300">Кислота {w.acidPoolDuration}с</span>}
              {w.homingSalvoCount && <span className="text-amber-300">Залп ×{w.homingSalvoCount}</span>}
              {w.baseCritBonus && (
                <span className="text-purple-300">Крит +{Math.round(w.baseCritBonus * 100)}%</span>
              )}
              {w.novaEveryNShots && (
                <span className="text-yellow-300">Нова каждые {w.novaEveryNShots}</span>
              )}
              {w.splitOnKillCount && (
                <span className="text-teal-300">{w.splitOnKillCount} осколка</span>
              )}
              {w.singularityPull && (
                <span className="text-fuchsia-300">Стягивание</span>
              )}
              {w.vulnerabilizeOnHit && (
                <span className="text-violet-300">
                  Метка +{Math.round(w.vulnerabilizeOnHit * 100)}%
                </span>
              )}
              {w.executeThreshold && (
                <span className="text-teal-300">
                  Казнь &lt;{Math.round(w.executeThreshold * 100)}%
                </span>
              )}
              {w.cooldownRefundOnKill && (
                <span className="text-sky-300">−{w.cooldownRefundOnKill}с КД/фраг</span>
              )}
            </div>

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
              {!unlocked ? (
                <div className="min-w-0 flex-1 space-y-0.5 text-[11px] text-slate-400">
                  <div className="flex items-center gap-1.5">
                    <Lock className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                    <span>{w.unlockLabel}</span>
                  </div>
                  {w.forgeReq && (
                    <div className="flex flex-wrap items-center gap-2.5 pl-5 font-mono-num text-[10.5px]">
                      <span className="text-orange-300">Кузница ур.{w.forgeReq.forgeLevel}</span>
                      <span className="flex items-center gap-0.5 text-amber-300">
                        <Wrench className="h-3 w-3" />
                        {w.forgeReq.alloyCost}
                      </span>
                      <span className="flex items-center gap-0.5 text-violet-300">
                        <Database className="h-3 w-3" />
                        {w.forgeReq.techDataCost}
                      </span>
                      {(w.forgeReq.swarmCoreCost || 0) > 0 && (
                        <span className="flex items-center gap-0.5 text-rose-300">
                          <Cpu className="h-3 w-3" />
                          {w.forgeReq.swarmCoreCost} Ядер
                        </span>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <span className="text-[11px] text-slate-500">{w.unlockLabel}</span>
              )}

              {unlocked ? (
                <button
                  type="button"
                  disabled={selected}
                  onClick={() => {
                    soundEngine.uiClick();
                    onSelectWeapon(w.id);
                  }}
                  className={`flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-all ${
                    selected
                      ? 'bg-slate-800 text-teal-300 cursor-default'
                      : 'bg-teal-400 text-slate-950 hover:bg-teal-300 active:scale-95'
                  }`}
                >
                  {selected ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Экипировано</span>
                    </>
                  ) : (
                    <span>Выбрать</span>
                  )}
                </button>
              ) : (
                w.forgeReq &&
                onForgeWeapon && (
                  <button
                    type="button"
                    disabled={!forgeable}
                    onClick={() => {
                      soundEngine.upgradePick();
                      onForgeWeapon(w.id);
                    }}
                    className={`flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-all ${
                      forgeable
                        ? 'bg-orange-400 text-slate-950 hover:bg-orange-300 active:scale-95'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <Hammer className="h-3.5 w-3.5" />
                    <span>Выковать</span>
                  </button>
                )
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
