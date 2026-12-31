import React, { useState } from 'react';
import {
  ArrowUpRight,
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Gauge,
  Hammer,
  Lock,
  Search,
  ShieldHalf,
  Skull,
  SlidersHorizontal,
  Sparkles,
  Swords,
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
import { HorizontalScrollStrip } from './HorizontalScrollStrip';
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

interface WeaponHighlightChip {
  label: string;
  toneClass: string;
}

function getWeaponHighlightChips(w: WeaponDef): WeaponHighlightChip[] {
  const chips: WeaponHighlightChip[] = [];
  if (w.armorPierce > 0) {
    chips.push({ label: `Бронебой ${Math.round(w.armorPierce * 100)}%`, toneClass: 'text-amber-300 border-amber-500/30 bg-amber-950/30' });
  }
  if (w.pierceCount > 1) {
    chips.push({ label: `Пробитие ×${w.pierceCount}`, toneClass: 'text-yellow-300 border-yellow-500/30 bg-yellow-950/25' });
  }
  if (w.splashRadius > 0) {
    chips.push({ label: `Сплеш ${Math.round(w.splashMult * 100)}%`, toneClass: 'text-orange-300 border-orange-500/30 bg-orange-950/25' });
  }
  if (w.homingSalvoCount && w.homingSalvoCount > 1) {
    chips.push({ label: `Залп ×${w.homingSalvoCount}`, toneClass: 'text-amber-300 border-amber-500/30 bg-amber-950/25' });
  }
  if (w.chainEveryNShots > 0) {
    chips.push({
      label: w.chainEveryNShots === 1 ? 'Цепь ×1' : `Цепь /${w.chainEveryNShots}`,
      toneClass: 'text-sky-300 border-sky-500/30 bg-sky-950/25',
    });
  }
  if (w.cryoSlowDuration) {
    chips.push({ label: `Крио ${w.cryoSlowDuration}с`, toneClass: 'text-cyan-300 border-cyan-500/30 bg-cyan-950/25' });
  }
  if (w.burnPoolDuration) {
    chips.push({ label: `Горение ${w.burnPoolDuration}с`, toneClass: 'text-orange-300 border-orange-500/30 bg-orange-950/25' });
  }
  if (w.acidPoolDuration) {
    chips.push({ label: `Кислота ${w.acidPoolDuration}с`, toneClass: 'text-lime-300 border-lime-500/30 bg-lime-950/25' });
  }
  if (w.baseCritBonus) {
    chips.push({ label: `Крит +${Math.round(w.baseCritBonus * 100)}%`, toneClass: 'text-purple-300 border-purple-500/30 bg-purple-950/25' });
  }
  if (w.guaranteedRicochetMult) {
    chips.push({ label: `Отскок ${Math.round(w.guaranteedRicochetMult * 100)}%`, toneClass: 'text-emerald-300 border-emerald-500/30 bg-emerald-950/25' });
  }
  if (w.singularityPull) {
    chips.push({ label: 'Стягивание', toneClass: 'text-fuchsia-300 border-fuchsia-500/30 bg-fuchsia-950/25' });
  }
  if (w.executeThreshold) {
    chips.push({ label: `Казнь <${Math.round(w.executeThreshold * 100)}%`, toneClass: 'text-teal-300 border-teal-500/30 bg-teal-950/25' });
  }
  if (w.rampMaxBonus > 0) {
    chips.push({ label: `Разгон +${Math.round(w.rampMaxBonus * 100)}%`, toneClass: 'text-fuchsia-300 border-fuchsia-500/30 bg-fuchsia-950/25' });
  } else if (w.gatlingMaxBonus) {
    chips.push({ label: `Разгон +${Math.round(w.gatlingMaxBonus * 100)}%`, toneClass: 'text-orange-300 border-orange-500/30 bg-orange-950/25' });
  } else if (w.continuousBeamRamp) {
    chips.push({ label: `Прожиг +${Math.round(w.continuousBeamRamp * 100)}%`, toneClass: 'text-amber-300 border-amber-500/30 bg-amber-950/25' });
  }
  if (w.vulnerabilizeOnHit) {
    chips.push({ label: `Метка +${Math.round(w.vulnerabilizeOnHit * 100)}%`, toneClass: 'text-violet-300 border-violet-500/30 bg-violet-950/25' });
  }
  if (w.knockbackPower) {
    chips.push({ label: 'Отброс', toneClass: 'text-indigo-300 border-indigo-500/30 bg-indigo-950/25' });
  }
  return chips.slice(0, 3);
}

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
  const [filter, setFilter] = useState<'all' | 'open' | 'forge' | 'boss' | 'diamond'>('all');
  const [sortBy, setSortBy] = useState<'tier' | 'power' | 'single' | 'group'>('tier');
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [expandedSpecs, setExpandedSpecs] = useState<Record<string, boolean>>({});
  const diamondLevels = progress?.diamondWeaponLevels;
  const activeWeaponBase = getWeaponById(selectedWeapon);
  const activeWeapon = applyDiamondWeaponUpgrades(activeWeaponBase, diamondLevels);
  const activeWeaponLv = isDiamondWeaponId(activeWeapon.id)
    ? getDiamondWeaponLevel(diamondLevels, activeWeapon.id)
    : 1;
  const activePower = getWeaponPowerStats(activeWeaponBase, diamondLevels);

  const toggleWeaponSpecs = (id: WeaponId) => {
    soundEngine.uiClick();
    setExpandedSpecs((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const renderDeltaText = (targetPowerPct: number, compact = false) => {
    const diffPct = Math.round(((targetPowerPct - activePower.powerPct) / activePower.powerPct) * 100);
    if (diffPct === 0) {
      return (
        <span
          title="Равно текущему экипированному оружию"
          className="font-mono-num whitespace-nowrap text-[10.5px] font-semibold text-[#9CB2D4]"
        >
          {compact ? '= тек.' : '= к тек.'}
        </span>
      );
    }
    const isBetter = diffPct > 0;
    return (
      <span
        title="Сравнение с текущим экипированным оружием"
        className={`font-mono-num whitespace-nowrap text-[10.5px] font-bold ${
          isBetter ? 'text-emerald-400' : 'text-rose-400'
        }`}
      >
        {isBetter
          ? compact
            ? `▲ +${diffPct}%`
            : `▲ +${diffPct}% к тек.`
          : compact
            ? `▼ -${Math.abs(diffPct)}%`
            : `▼ -${Math.abs(diffPct)}% к тек.`}
      </span>
    );
  };

  if (mode === 'compact') {
    return (
      <div className="obs-card rounded-2xl p-2.5">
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
            <div className="obs-pedestal h-[36px] w-[78px] shrink-0 overflow-hidden rounded-xl px-1 py-0.5">
              <WeaponArtwork
                weaponId={activeWeapon.id}
                accentColor={activeWeapon.projectileColor}
                showBackdrop={false}
                className="h-full w-full"
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-[11px] text-[#C5D6EE]">
                <span>Оружие</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num font-semibold text-[#38ECC8]">
                  Мощь {activePower.powerPct}%
                </span>
              </div>
              <div className="mt-0.5 flex items-center gap-1.5">
                <span
                  className="line-clamp-2 whitespace-normal text-xs font-semibold leading-tight"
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
            className={`obs-btn-secondary !min-h-[40px] shrink-0 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold ${
              pickerOpen ? '!border-[#38ECC8]/55 !bg-[#38ECC8]/18 !text-[#9FFAE6]' : ''
            }`}
          >
            {pickerOpen ? 'Готово' : 'Сменить'}
          </button>
        </div>

        {/* Collapsible Weapon Picker Grid */}
        {pickerOpen && (
          <div className="mt-2 border-t border-[#E2EEFF]/14 pt-2">
            <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px] text-[#C5D6EE]">
              <span className="truncate">{activeWeapon.tagline}</span>
              <span className="shrink-0 font-mono-num">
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
                    className={`relative flex flex-col items-center justify-center rounded-xl border px-1 py-1.5 transition-all ${
                      selected
                        ? 'bg-[#172544]'
                        : unlocked
                          ? 'obs-pedestal hover:border-[#E2EEFF]/35 active:scale-95'
                          : 'obs-card-locked cursor-not-allowed opacity-55'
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
                    <span className="mt-0.5 w-full truncate text-center text-[11px] font-semibold text-[#F8FBFF]">
                      {COMPACT_WEAPON_LABELS[w.id]}
                    </span>
                    <div className="flex items-center gap-1 leading-none">
                      <span className="font-mono-num text-[11px] font-semibold text-[#C5D6EE]">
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
                      <span className="absolute right-0.5 top-0.5 flex h-3.5 w-3.5 items-center justify-center rounded bg-[#081326]/90 text-[#9EB5D9]">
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
  const normalizedQuery = query.trim().toLowerCase();

  const visibleWeapons = WEAPONS.filter((w) => {
    const unlocked = unlockedWeapons.includes(w.id);
    if (filter === 'open' && !unlocked) return false;
    if (filter === 'forge' && w.unlockSource !== 'forge') return false;
    if (filter === 'boss' && w.unlockSource !== 'boss') return false;
    if (filter === 'diamond' && w.unlockSource !== 'diamond_shop') return false;
    if (normalizedQuery && !w.name.toLowerCase().includes(normalizedQuery)) return false;
    return true;
  });
  const statCache = new Map(
    visibleWeapons.map((w) => [
      w.id,
      getWeaponPowerStats(w, unlockedWeapons.includes(w.id) ? diamondLevels : undefined),
    ])
  );
  if (sortBy !== 'tier') {
    visibleWeapons.sort((a, b) => {
      const sa = statCache.get(a.id)!;
      const sb = statCache.get(b.id)!;
      if (sortBy === 'power') return sb.powerPct - sa.powerPct;
      if (sortBy === 'single') return sb.singleTargetPct - sa.singleTargetPct;
      return sb.groupTargetPct - sa.groupTargetPct;
    });
  }

  const renderCompare = (value: number, base: number) => {
    if (Math.abs(value - base) < 0.005) return null;
    return value > base ? (
      <ChevronUp className="inline h-3 w-3 text-emerald-400" aria-label="лучше экипированного" />
    ) : (
      <ChevronDown className="inline h-3 w-3 text-rose-400" aria-label="хуже экипированного" />
    );
  };

  const hasActiveSearchOrSort = Boolean(query.trim()) || sortBy !== 'tier';

  return (
    <div className="space-y-2.5">
      {/* Compact 1-Row Filter Strip + Collapsible Search/Sort */}
      <div className="obs-rail rounded-2xl p-1.5">
        <div className="flex items-center gap-1.5">
          <HorizontalScrollStrip className="scroll-fade-r flex min-w-0 flex-1 gap-1 pr-6">
            {(
              [
                { id: 'all', label: 'Все' },
                { id: 'open', label: 'Открытые' },
                { id: 'forge', label: 'Кузница' },
                { id: 'boss', label: 'Боссы' },
                { id: 'diamond', label: 'Алмазные' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  soundEngine.uiClick();
                  setFilter(opt.id);
                }}
                className={`min-h-[40px] shrink-0 rounded-xl px-2.5 text-[11.5px] font-semibold whitespace-nowrap transition-all ${
                  filter === opt.id
                    ? 'bg-[#E2EEFF]/[0.18] text-[#F8FBFF] ring-1 ring-[#FAE897]/45'
                    : 'text-[#C5D6EE] hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </HorizontalScrollStrip>

          <button
            type="button"
            onClick={() => {
              soundEngine.uiClick();
              setSearchOpen((v) => !v);
            }}
            aria-expanded={searchOpen}
            aria-label="Поиск и сортировка оружия"
            className={`obs-btn-secondary relative flex !min-h-[40px] shrink-0 items-center gap-1 rounded-xl px-2.5 text-[11px] font-semibold ${
              searchOpen || hasActiveSearchOrSort
                ? 'border-[#38ECC8]/50 bg-[#38ECC8]/15 text-[#9FFAE6]'
                : ''
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            {hasActiveSearchOrSort && !searchOpen && (
              <span className="h-1.5 w-1.5 rounded-full bg-[#38ECC8]" />
            )}
          </button>
        </div>

        {searchOpen && (
          <div className="mt-1.5 space-y-1.5 border-t border-[#E2EEFF]/12 pt-1.5">
            <div className="flex items-center gap-1.5">
              <label className="obs-pedestal flex min-h-[40px] min-w-0 flex-1 items-center gap-1.5 rounded-xl px-2.5">
                <Search className="h-3.5 w-3.5 shrink-0 text-[#9CB2D4]" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Поиск по названию"
                  aria-label="Поиск оружия по названию"
                  className="w-full min-w-0 bg-transparent text-xs text-[#F5F8FF] outline-none placeholder:text-[#7C92B8]"
                />
              </label>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                aria-label="Сортировка оружия"
                className="obs-pedestal min-h-[40px] shrink-0 rounded-xl px-2 text-xs font-semibold text-[#E6F0FC] outline-none"
              >
                <option value="tier">По тиру</option>
                <option value="power">По мощи</option>
                <option value="single">1 цель</option>
                <option value="group">3 цели</option>
              </select>
            </div>
            <div className="font-mono-num text-[11px] text-[#9CB2D4]">
              Показано {visibleWeapons.length} из {WEAPONS.length} · открыто {unlockedWeapons.length}
            </div>
          </div>
        )}
      </div>

      {visibleWeapons.length === 0 && (
        <div className="obs-card-locked rounded-2xl p-4 text-center text-xs text-[#9CB2D4]">
          Ничего не найдено — измените фильтр или запрос.
        </div>
      )}

      {visibleWeapons.map((baseW) => {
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
        const highlightChips = getWeaponHighlightChips(w);
        const specsExpanded = Boolean(expandedSpecs[w.id]);

        const pedestalGlow = isDiamond
          ? 'rgba(125, 211, 252, 0.24)'
          : isBossWeapon || w.isExotic
            ? 'rgba(250, 232, 151, 0.22)'
            : 'rgba(56, 236, 200, 0.20)';

        return (
          <div
            key={w.id}
            className={`rounded-2xl p-3 transition-all ${
              unlocked ? 'obs-card' : 'obs-card-locked'
            }`}
            style={
              selected
                ? {
                    borderColor: isDiamond || w.isExotic ? 'rgba(250, 232, 151, 0.72)' : 'rgba(56, 236, 200, 0.68)',
                  }
                : undefined
            }
          >
            {/* 1. Deep Contrast Showcase Pedestal (.obs-pedestal) + Name/Tier/Level + Power % */}
            <div className="flex items-start gap-2.5">
              <div
                className="obs-pedestal relative h-[64px] w-[114px] shrink-0 overflow-hidden rounded-xl"
                style={{
                  backgroundImage: `linear-gradient(rgba(226, 238, 255, 0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(226, 238, 255, 0.05) 1px, transparent 1px), radial-gradient(ellipse 75% 70% at 50% 52%, ${pedestalGlow} 0%, #081326 78%)`,
                  backgroundSize: '14px 14px, 14px 14px, 100% 100%',
                }}
              >
                <WeaponArtwork
                  weaponId={w.id}
                  accentColor={w.projectileColor}
                  className="h-full w-full"
                />
                {!unlocked && (
                  <span className="pointer-events-none absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded bg-[#081326]/90 text-[#9CB2D4]">
                    <Lock className="h-2.5 w-2.5" />
                  </span>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1">
                      <h3
                        className={`line-clamp-2 whitespace-normal text-sm font-semibold leading-tight ${
                          unlocked ? 'text-[#F8FBFF]' : 'text-[#C5D6EE]'
                        }`}
                      >
                        {w.name}
                      </h3>
                      {unlocked && isDiamond && <DiamondWeaponLevelBadge level={diamondLv} compact />}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] leading-snug">
                      <span className="font-mono-num font-semibold text-[#C5D6EE]">
                        Тир {stats.tier}
                      </span>
                      {selected && (
                        <span className="rounded-full border border-[#38ECC8]/45 bg-[#38ECC8]/14 px-1.5 py-px text-[10px] font-bold text-[#38ECC8]">
                          Экипировано
                        </span>
                      )}
                      {w.isExotic && (
                        <span className="inline-flex items-center gap-0.5 text-[#FAE897]">
                          <Sparkles className="h-2.5 w-2.5" />
                          Экзотика
                        </span>
                      )}
                      <span
                        className="font-medium"
                        style={{ color: unlocked ? w.projectileColor : '#9EB5D9' }}
                      >
                        · {w.tagline}
                      </span>
                    </div>
                  </div>

                  {/* Single Primary Power Metric */}
                  <div className="shrink-0 text-right font-mono-num leading-tight">
                    <div className="text-xs font-bold text-[#38ECC8]">Мощь {stats.powerPct}%</div>
                    {!selected && <div>{renderDeltaText(stats.powerPct, false)}</div>}
                  </div>
                </div>

                {/* 2. Max 2-3 Short Key Feature Chips */}
                {highlightChips.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-1">
                    {highlightChips.map((chip) => (
                      <span
                        key={chip.label}
                        className={`rounded-md border px-1.5 py-0.5 font-mono-num text-[11px] font-medium leading-none ${chip.toneClass}`}
                      >
                        {chip.label}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {unlocked && isDiamond && progress && onUpgradeDiamondWeapon && (
              <div className="mt-2">
                <DiamondWeaponUpgradePanel
                  weaponId={w.id}
                  progress={progress}
                  onUpgrade={onUpgradeDiamondWeapon}
                />
              </div>
            )}

            {/* Unlock Requirement Row (dedicated full-width line so it never truncates to "Кузн") */}
            {!unlocked && (
              <div className="mt-2.5 flex items-center gap-1.5 rounded-xl border border-[#E2EEFF]/12 bg-[#081326]/70 px-2.5 py-1.5 text-[11.5px] font-medium text-[#C5D6EE]">
                {isForgeWeapon ? (
                  <span className="inline-flex items-center gap-1.5 text-amber-200">
                    <Hammer className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      Открытие: Кузница ур. {w.forgeUnlockLevel}
                      {currentForgeLv > 0 ? ` (сейчас ${currentForgeLv}/10)` : ''}
                    </span>
                  </span>
                ) : isBossWeapon ? (
                  <span className="inline-flex items-center gap-1.5 text-[#FAE897]">
                    <Skull className="h-3.5 w-3.5 shrink-0 text-rose-300" />
                    <span>Трофей Босса · Сектор {w.unlockSectorId}</span>
                  </span>
                ) : (
                  <span>{w.unlockLabel}</span>
                )}
              </div>
            )}

            {/* 3 & 4. Action Button + Collapsible Характеристики Toggle */}
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2EEFF]/14 pt-2.5">
              <button
                type="button"
                onClick={() => toggleWeaponSpecs(w.id)}
                aria-expanded={specsExpanded}
                className={`obs-btn-secondary inline-flex !min-h-[40px] shrink-0 items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-semibold ${
                  specsExpanded ? 'border-[#38ECC8]/50 bg-[#38ECC8]/14 text-[#9FFAE6]' : ''
                }`}
              >
                <span>Характеристики</span>
                {specsExpanded ? (
                  <ChevronUp className="h-3 w-3" />
                ) : (
                  <ChevronDown className="h-3 w-3" />
                )}
              </button>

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
                  className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold whitespace-nowrap ${
                    selected
                      ? 'min-h-[40px] cursor-default border border-[#38ECC8]/45 bg-[#38ECC8]/14 text-[#9FFAE6]'
                      : 'obs-btn-jade !min-h-[40px]'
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
                  className="obs-btn-secondary flex !min-h-[40px] shrink-0 items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold text-amber-200 whitespace-nowrap"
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
                  className="obs-btn-secondary flex !min-h-[40px] shrink-0 items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold text-[#FAE897] whitespace-nowrap"
                >
                  <Skull className="h-3.5 w-3.5 text-rose-300" />
                  <span>Сектор {w.unlockSectorId}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>

            {/* Expandable Full Technical Datasheet */}
            {specsExpanded && (
              <div className="mt-2.5 space-y-2 border-t border-[#E2EEFF]/12 pt-2 text-[11px]">
                <p className="leading-relaxed text-[#C6D5EE]">{w.description}</p>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-num text-slate-300">
                  <span className="inline-flex items-center gap-1 whitespace-nowrap" title="Урон за выстрел">
                    <Swords className="h-3 w-3 text-rose-300" />
                    <strong className="text-slate-100">
                      {w.homingSalvoCount && w.homingSalvoCount > 1 && effectiveDmg !== null
                        ? `${w.homingSalvoCount}×${effectiveDmg} (${w.homingSalvoCount * effectiveDmg})`
                        : `×${w.damageMult.toFixed(2)}${effectiveDmg !== null ? ` (${effectiveDmg})` : ''}`}
                    </strong>
                    {!selected && renderCompare(w.damageMult, activeWeapon.damageMult)}
                    {w.rampMaxBonus > 0 && effectiveDmg !== null && (
                      <span className="text-fuchsia-300">
                        → {Math.round(effectiveDmg * (1 + w.rampMaxBonus))}
                      </span>
                    )}
                  </span>
                  <span className="inline-flex items-center gap-1 whitespace-nowrap" title="Темп стрельбы">
                    <Gauge className="h-3 w-3 text-sky-300" />
                    <strong className="text-slate-100">{effectiveRate}/с</strong>
                    {!selected && renderCompare(w.fireRateMult, activeWeapon.fireRateMult)}
                  </span>
                  <span className="whitespace-nowrap text-slate-400">
                    1 цель:{' '}
                    <strong className={stats.singleTargetPct < 100 ? 'text-amber-300' : 'text-slate-200'}>
                      {stats.singleTargetPct}%
                    </strong>{' '}
                    · 3 цели: <strong className="text-slate-200">{stats.groupTargetPct}%</strong>
                  </span>
                  {w.armorPierce > 0 && (
                    <span className="inline-flex items-center gap-1 text-amber-300">
                      <ShieldHalf className="h-3 w-3" />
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
                  {w.burnPoolDuration && (
                    <span className="text-orange-300">Горение {w.burnPoolDuration}с</span>
                  )}
                  {w.guaranteedRicochetMult && (
                    <span className="text-emerald-300">Отскок {Math.round(w.guaranteedRicochetMult * 100)}%</span>
                  )}
                  {w.acidPoolDuration && <span className="text-lime-300">Кислота {w.acidPoolDuration}с</span>}
                  {w.homingSalvoCount && <span className="text-amber-300">Залп ×{w.homingSalvoCount}</span>}
                  {w.baseCritBonus && (
                    <span className="inline-flex items-center gap-1 text-purple-300">
                      <Crosshair className="h-3 w-3" />
                      Крит +{Math.round(w.baseCritBonus * 100)}%
                      {w.critDamageMult ? ` (×${w.critDamageMult.toFixed(2)})` : ''}
                    </span>
                  )}
                  {w.chainEveryNShots > 0 && (
                    <span className="text-sky-300">
                      {w.chainEveryNShots === 1 ? 'Дуга ×1' : `Цепь /${w.chainEveryNShots}`}
                    </span>
                  )}
                  {w.rampMaxBonus > 0 && (
                    <span className="text-fuchsia-300">Разгон +{Math.round(w.rampMaxBonus * 100)}%</span>
                  )}
                  {w.gatlingMaxBonus && (
                    <span className="text-orange-300" title="Сбрасывается при смене линии">
                      Разгон +{Math.round(w.gatlingMaxBonus * 100)}%
                    </span>
                  )}
                  {w.continuousBeamRamp && (
                    <span className="text-amber-300">Прожиг +{Math.round(w.continuousBeamRamp * 100)}%</span>
                  )}
                  {w.knockbackPower && <span className="text-indigo-300">Отброс</span>}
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
                    <span className="text-sky-300">−{w.cooldownRefundOnKill}с отката за убийство</span>
                  )}
                  {w.chainTargetsCount && w.chainTargetsCount > 1 && (
                    <span className="text-sky-300">Целей в цепи ×{w.chainTargetsCount}</span>
                  )}
                  {w.cryoSlowDuration && (
                    <span className="text-cyan-300">
                      Крио {w.cryoSlowDuration}с
                      {w.cryoBonusVsSlowed ? ` · +${Math.round(w.cryoBonusVsSlowed * 100)}%` : ''}
                    </span>
                  )}
                </div>

                <div className="text-slate-500">
                  {isBossWeapon && w.unlockBossName
                    ? `Источник: Босс ${w.unlockBossName} (Сектор ${w.unlockSectorId})`
                    : `Источник: ${w.unlockLabel}`}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
