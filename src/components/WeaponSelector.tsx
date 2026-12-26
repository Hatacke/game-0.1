import React, { useState } from 'react';
import {
  ArrowUpRight,
  Building2,
  Check,
  Hammer,
  Lock,
  Skull,
  Sparkles,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import {
  getWeaponById,
  getWeaponPowerStats,
  WEAPONS,
} from '../data/campaign';
import {
  applyDiamondWeaponUpgrades,
  getDiamondWeaponLevel,
  isDiamondWeaponId,
} from '../data/diamondWeaponUpgrades';
import { PlayerProgress, SectorId, WeaponDef, WeaponId } from '../types/game';
import {
  DiamondWeaponLevelBadge,
  DiamondWeaponUpgradePanel,
} from './DiamondWeaponUpgradePanel';
import { WeaponArtwork } from './WeaponArtwork';

interface WeaponSelectorProps {
  selectedWeapon: WeaponId;
  unlockedWeapons: WeaponId[];
  onSelectWeapon: (weaponId: WeaponId) => void;
  onUpgradeDiamondWeapon?: (weaponId: WeaponId) => void;
  onGoToForge?: () => void;
  onGoToBossSector?: (sectorId: SectorId, missionId?: string) => void;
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
  abyss_disruptor: 'Дезинтегр.',
  dark_star_cannon: 'Тёмн.Звезда',
  pulsar_storm_gun: 'Пульсар',
  crimson_eclipse_blade: 'Затмение',
  eternity_sovereign: 'Вечность',
  star_annihilator: 'Аннигил.',
  tesla_storm_mk4: 'Тесла IV',
  eclipse_prism: 'Призма II',
  cryo_reaper: 'Крио-Жнец',
  quantum_devastator: 'Опустош.',
  grav_impulsor: 'Импульсар',
  resonance_carbine: 'Резонанс',
  acid_sprayer: 'Распылит.',
  plasma_trident: 'Тридент',
  inferno_rail: 'Инферно',
  chrono_rifle: 'Хроно',
  phase_shotgun: 'Фаз-дроб.',
  void_annihilator: 'Пустота II',
  omega_star_gatling: 'Омега-Гат.',
  eternity_blade: 'Клинок Веч.',
};

/**
 * Компактная обёртка иллюстрации оружия (без абстрактных геометрических фигур).
 */
export const WeaponEmblem: React.FC<{ weapon: WeaponDef; size?: number }> = ({
  weapon,
  size = 44,
}) => {
  const width = Math.round(size * 2.2);
  return (
    <div style={{ width, height: size }} className="shrink-0">
      <WeaponArtwork
        weaponId={weapon.id}
        accentColor={weapon.projectileColor}
        className="h-full w-full"
      />
    </div>
  );
};

export const WeaponSelector: React.FC<WeaponSelectorProps> = ({
  selectedWeapon,
  unlockedWeapons,
  onSelectWeapon,
  onUpgradeDiamondWeapon,
  onGoToForge,
  onGoToBossSector,
  progress,
  mode = 'full',
  baseAttackDamage,
}) => {
  const [pickerOpen, setPickerOpen] = useState(false);
  const diamondLevels = progress?.diamondWeaponLevels;
  const activeWeaponBase = getWeaponById(selectedWeapon);
  const activeWeapon = applyDiamondWeaponUpgrades(activeWeaponBase, diamondLevels);
  const activeWeaponLv = isDiamondWeaponId(activeWeapon.id)
    ? getDiamondWeaponLevel(diamondLevels, activeWeapon.id)
    : 1;
  const activePower = getWeaponPowerStats(activeWeaponBase, diamondLevels);

  const renderDeltaText = (targetPowerPct: number, compact = false) => {
    const diffPct = Math.round(((targetPowerPct - activePower.powerPct) / activePower.powerPct) * 100);
    if (diffPct === 0) {
      return (
        <span className={`font-mono-num font-semibold text-slate-400 ${compact ? 'text-[8px]' : 'text-[11px]'}`}>
          {compact ? '0%' : '0% ДПС'}
        </span>
      );
    }
    const isBetter = diffPct > 0;
    return (
      <span
        className={`font-mono-num font-bold ${
          isBetter ? 'text-emerald-400' : 'text-rose-400'
        } ${compact ? 'text-[8px]' : 'text-[11px]'}`}
      >
        {isBetter ? `+${diffPct}%` : `−${Math.abs(diffPct)}%`}
        {compact ? '' : ' ДПС'}
      </span>
    );
  };

  if (mode === 'compact') {
    return (
      <div className="rounded-xl border border-slate-800 bg-slate-900/65 p-2.5">
        {/* Compact Active Weapon Row */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              soundEngine.uiClick();
              setPickerOpen((v) => !v);
            }}
            className="flex min-w-0 flex-1 items-center gap-2 text-left"
          >
            <div className="h-[34px] w-[76px] shrink-0 overflow-hidden rounded-lg border border-slate-800/90 bg-[#070C18] px-1 py-0.5">
              <WeaponArtwork
                weaponId={activeWeapon.id}
                accentColor={activeWeapon.projectileColor}
                showBackdrop={false}
                className="h-full w-full"
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
                <span>Оружие</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num text-teal-300 font-semibold">
                  Мощь {activePower.powerPct}%
                </span>
              </div>
              <div className="mt-0.5 flex items-center gap-1.5">
                <span
                  className="truncate text-xs font-semibold"
                  style={{ color: activeWeapon.projectileColor }}
                >
                  {activeWeapon.name}
                </span>
                {isDiamondWeaponId(activeWeapon.id) && unlockedWeapons.includes(activeWeapon.id) && (
                  <DiamondWeaponLevelBadge level={activeWeaponLv} compact />
                )}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.uiClick();
              setPickerOpen((v) => !v);
            }}
            className={`shrink-0 rounded-md border px-2 py-1 text-[10px] font-semibold transition-colors ${
              pickerOpen
                ? 'border-teal-400/50 bg-teal-500/15 text-teal-200'
                : 'border-slate-700 bg-slate-800/80 text-slate-300 hover:border-slate-500 hover:text-slate-100'
            }`}
          >
            {pickerOpen ? 'Готово' : 'Сменить'}
          </button>
        </div>

        {/* Collapsible Weapon Picker Grid */}
        {pickerOpen && (
          <div className="mt-2 border-t border-slate-800/80 pt-2">
            <div className="mb-1.5 flex items-center justify-between gap-2 text-[10px] text-slate-400">
              <span className="truncate">{activeWeapon.tagline}</span>
              <span className="shrink-0 font-mono-num">
                1ц <strong className="text-slate-200">{activePower.singleTargetPct}%</strong> · 3ц{' '}
                <strong className="text-slate-200">{activePower.groupTargetPct}%</strong> ·{' '}
                {unlockedWeapons.length}/{WEAPONS.length}
              </span>
            </div>

            <div className="grid max-h-[162px] grid-cols-4 gap-1.5 overflow-y-auto custom-scroll pr-0.5">
              {WEAPONS.map((w) => {
                const unlocked = unlockedWeapons.includes(w.id);
                const selected = selectedWeapon === w.id;
                const isDiamond = isDiamondWeaponId(w.id);
                const diamondLv =
                  isDiamond && unlocked ? getDiamondWeaponLevel(diamondLevels, w.id) : 1;
                const stats = getWeaponPowerStats(w, unlocked ? diamondLevels : undefined);
                return (
                  <button
                    key={w.id}
                    type="button"
                    disabled={!unlocked}
                    title={
                      unlocked
                        ? `${w.name}${isDiamond ? ` (Ур. ${diamondLv}/5)` : ''} (Мощь ${stats.powerPct}%): ${w.tagline}`
                        : `Закрыто (Мощь ${stats.powerPct}%): ${w.unlockLabel}`
                    }
                    onClick={() => {
                      if (!unlocked) return;
                      soundEngine.uiClick();
                      onSelectWeapon(w.id);
                      setPickerOpen(false);
                    }}
                    className={`relative flex flex-col items-center justify-center rounded-lg border px-1 py-1 transition-all ${
                      selected
                        ? 'bg-slate-800/95'
                        : unlocked
                          ? 'border-slate-800 bg-slate-950/75 hover:border-slate-600 active:scale-95'
                          : 'border-slate-800/60 bg-slate-950/40 opacity-50 cursor-not-allowed'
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
                    <div className="h-[24px] w-full">
                      <WeaponArtwork
                        weaponId={w.id}
                        accentColor={w.projectileColor}
                        showBackdrop={false}
                        className="h-full w-full"
                      />
                    </div>
                    <span className="mt-0.5 w-full truncate text-center text-[8.5px] font-semibold text-slate-200">
                      {COMPACT_WEAPON_LABELS[w.id]}
                    </span>
                    <div className="flex items-center gap-1 leading-none">
                      <span className="font-mono-num text-[8px] font-semibold text-slate-400">
                        {stats.powerPct}%
                      </span>
                      {!selected && renderDeltaText(stats.powerPct, true)}
                    </div>
                    {unlocked && isDiamond && (
                      <span className="absolute right-0.5 top-0.5">
                        <DiamondWeaponLevelBadge level={diamondLv} compact />
                      </span>
                    )}
                    {!unlocked && (
                      <span className="absolute right-0.5 top-0.5 flex h-3.5 w-3.5 items-center justify-center rounded bg-slate-950/90 text-slate-400">
                        <Lock className="h-2.5 w-2.5" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  const currentForgeLv = progress?.base?.buildings.weapon_forge || 0;

  return (
    <div className="space-y-3">
      {WEAPONS.map((baseW) => {
        const unlocked = unlockedWeapons.includes(baseW.id);
        const selected = selectedWeapon === baseW.id;
        const isDiamond = isDiamondWeaponId(baseW.id);
        const diamondLv = isDiamond && unlocked ? getDiamondWeaponLevel(diamondLevels, baseW.id) : 1;
        const w = isDiamond && unlocked ? applyDiamondWeaponUpgrades(baseW, diamondLv) : baseW;
        const stats = getWeaponPowerStats(baseW, unlocked ? diamondLevels : undefined);
        const effectiveDmg =
          baseAttackDamage !== undefined ? Math.round(baseAttackDamage * w.damageMult) : null;
        const effectiveRate = (2.6 * w.fireRateMult).toFixed(2);
        const isForgeWeapon = w.unlockSource === 'forge' && typeof w.forgeUnlockLevel === 'number';
        const isBossWeapon = w.unlockSource === 'boss' && w.unlockSectorId !== undefined;

        return (
          <div
            key={w.id}
            className={`rounded-xl border p-3.5 transition-all ${
              selected
                ? 'bg-slate-900/90'
                : unlocked
                  ? 'border-slate-800/90 bg-slate-900/55'
                  : 'border-slate-800/60 bg-slate-950/55 opacity-85'
            }`}
            style={
              selected
                ? {
                    borderColor: w.projectileColor,
                    boxShadow: `0 0 18px -6px ${w.projectileColor}`,
                  }
                : undefined
            }
          >
            {/* Верхняя тактическая витрина оружия (чистая шапка над чертежом — без наезда на рамку) */}
            <div className="mb-1.5 flex items-center justify-between gap-2 font-mono-num text-[10.5px]">
              <div className="flex items-center gap-1.5 font-semibold text-slate-400">
                <span>Тир {stats.tier}</span>
                {w.isExotic && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-0.5 text-amber-300">
                      <Sparkles className="h-2.5 w-2.5" />
                      Экзотика
                    </span>
                  </>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <span className="font-bold text-teal-300">Мощь {stats.powerPct}%</span>
                {!selected && (
                  <>
                    <span className="text-slate-600">·</span>
                    {renderDeltaText(stats.powerPct, false)}
                  </>
                )}
              </div>
            </div>
            <div className="relative mb-2.5 overflow-hidden rounded-lg">
              <WeaponArtwork
                weaponId={w.id}
                accentColor={w.projectileColor}
                className="h-[84px] w-full"
              />
              {!unlocked && (
                <div className="pointer-events-none absolute bottom-1.5 right-2 flex items-center gap-1 rounded bg-slate-950/80 px-1.5 py-0.5 text-[10px] font-semibold text-slate-300">
                  <Lock className="h-3 w-3" />
                  <span>Закрыто</span>
                </div>
              )}
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h3 className="text-sm font-semibold text-slate-100">{w.name}</h3>
                  {unlocked && isDiamond && <DiamondWeaponLevelBadge level={diamondLv} />}
                </div>
                <span
                  className="text-[11px] font-medium"
                  style={{ color: w.projectileColor }}
                >
                  {w.tagline}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                {w.description}
              </p>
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
              <span className="text-slate-400">
                1ц: <strong className="text-slate-200">{stats.singleTargetPct}%</strong> · 3ц:{' '}
                <strong className="text-slate-200">{stats.groupTargetPct}%</strong>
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
              {w.chainTargetsCount && w.chainTargetsCount > 1 && (
                <span className="text-sky-300">Цепь ×{w.chainTargetsCount}</span>
              )}
              {w.cryoSlowDuration && (
                <span className="text-cyan-300">Крио {w.cryoSlowDuration}с</span>
              )}
            </div>

            {unlocked && isDiamond && progress && onUpgradeDiamondWeapon && (
              <DiamondWeaponUpgradePanel
                weaponId={w.id}
                progress={progress}
                onUpgrade={onUpgradeDiamondWeapon}
              />
            )}

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
              {!unlocked ? (
                <div className="min-w-0 flex-1 space-y-0.5 text-[11px]">
                  {isForgeWeapon ? (
                    <>
                      <div className="flex items-center gap-1.5 font-semibold text-orange-300">
                        <Hammer className="h-3.5 w-3.5 shrink-0" />
                        <span>Оружейная Кузница • Ур. {w.forgeUnlockLevel}</span>
                      </div>
                      <div className="pl-5 text-[10.5px] text-slate-400">
                        {currentForgeLv > 0
                          ? `Текущий уровень Кузницы: ${currentForgeLv}/10 · откроется автоматически`
                          : 'Постройте Оружейную Кузницу на Базе'}
                      </div>
                    </>
                  ) : isBossWeapon ? (
                    <>
                      <div className="flex items-center gap-1.5 font-semibold text-amber-300">
                        <Skull className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                        <span>
                          Босс: {w.unlockBossName} (Сектор {w.unlockSectorId})
                        </span>
                      </div>
                      <div className="pl-5 text-[10.5px] text-slate-400">
                        Гарантированный трофей за первую победу
                      </div>
                    </>
                  ) : (
                    <div className="flex items-center gap-1.5 text-slate-400">
                      <Lock className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                      <span>{w.unlockLabel}</span>
                    </div>
                  )}
                </div>
              ) : (
                <span className="text-[11px] text-slate-500">{w.unlockLabel}</span>
              )}

              {unlocked ? (
                <button
                  type="button"
                  data-tutorial-target={
                    !selected && w.id !== 'pulse_rifle' ? 'weapon-equip-new' : undefined
                  }
                  disabled={selected}
                  onClick={() => {
                    soundEngine.uiClick();
                    onSelectWeapon(w.id);
                  }}
                  className={`flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-all ${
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
                    <span>Экипировать</span>
                  )}
                </button>
              ) : isForgeWeapon && onGoToForge ? (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.uiClick();
                    onGoToForge();
                  }}
                  className="flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg border border-orange-400/50 bg-orange-500/15 px-3 py-1.5 text-xs font-semibold text-orange-200 whitespace-nowrap transition-all hover:bg-orange-500/25 active:scale-95"
                >
                  <Building2 className="h-3.5 w-3.5" />
                  <span>На Базу</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              ) : isBossWeapon && onGoToBossSector && w.unlockSectorId !== undefined ? (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.uiClick();
                    onGoToBossSector(w.unlockSectorId!, w.unlockMissionId);
                  }}
                  className="flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg border border-amber-400/50 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-200 whitespace-nowrap transition-all hover:bg-amber-500/25 active:scale-95"
                >
                  <Skull className="h-3.5 w-3.5 text-rose-300" />
                  <span>К сектору {w.unlockSectorId}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
};
