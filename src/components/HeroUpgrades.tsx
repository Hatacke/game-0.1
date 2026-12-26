import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Coins,
  Crosshair,
  Lock,
  RotateCcw,
  Shield,
  Sparkles,
  User,
  Users,
  Wrench,
  Zap,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { ResourceIcon } from './ResourceIcon';
import {
  HERO_POST_DEF_IDS,
  HERO_SYNERGIES,
  getBuiltHeroPosts,
  getGridStructureById,
  resolveSelectedSupportHero,
} from '../data/baseGridConfig';
import {
  getMetaUpgradeCost,
  getWeaponById,
  getWeaponPowerStats,
  META_UPGRADES,
  SKILLS_CATALOG,
  WEAPONS,
} from '../data/campaign';
import {
  applyDiamondWeaponUpgrades,
  getDiamondWeaponLevel,
  isDiamondWeaponId,
} from '../data/diamondWeaponUpgrades';
import { getHeroSkinById } from '../data/exoticWeaponsAndSkins';
import {
  UNLOCK_BADGES,
  UNLOCK_MESSAGES,
  getFeatureUnlocks,
} from '../data/tutorialConfig';
import {
  HeroSkinId,
  MetaUpgradeKey,
  PlayerProgress,
  SectorId,
  SkillId,
  SupportHeroKind,
  WeaponId,
} from '../types/game';
import { CommanderProfileView } from './CommanderProfileView';
import { DiamondWeaponLevelBadge } from './DiamondWeaponUpgradePanel';
import { DefenseHeroCanvasPreview, GuardianCanvasPreview } from './HeroPortraitSvg';
import { SkillSelector } from './SkillSelector';
import { TacticalCodexView } from './TacticalCodexView';
import { WeaponArtwork } from './WeaponArtwork';
import { WeaponSelector } from './WeaponSelector';

interface HeroUpgradesProps {
  progress: PlayerProgress;
  endlessBestWave: number;
  onBuyUpgrade: (key: MetaUpgradeKey) => void;
  onSelectWeapon: (weaponId: WeaponId) => void;
  onUpgradeDiamondWeapon?: (weaponId: WeaponId) => void;
  onGoToForge: () => void;
  onGoToBossSector: (sectorId: SectorId, missionId?: string) => void;
  onEquipSkill: (skillId: SkillId, targetSlotIndex?: number) => void;
  onUpgradeSkill: (skillId: SkillId) => void;
  onSynthesizeSkill: (skillId: SkillId) => void;
  onChangeCommanderName: (name: string) => void;
  onSelectSkin: (skinId: HeroSkinId) => void;
  onSelectTitle?: (titleId: import('../types/game').CommanderTitleId) => void;
  onSelectSupportHero: (kind: SupportHeroKind | null) => void;
  onExportSave: () => string;
  onImportSave: (rawJson: string) => boolean;
  onResetProgress: () => void;
  onSubTabChange?: (
    tab: 'arsenal' | 'skills' | 'squad' | 'modules' | 'codex' | 'profile'
  ) => void;
  onLockedNotice?: (message: string) => void;
}

const ICONS: Record<MetaUpgradeKey, React.ReactNode> = {
  attack: <Crosshair className="h-4 w-4 text-teal-300" />,
  bastionHp: <Shield className="h-4 w-4 text-sky-300" />,
  goldIncome: <Coins className="h-4 w-4 text-amber-300" />,
  skillPower: <Zap className="h-4 w-4 text-fuchsia-300" />,
};

export const HeroUpgrades: React.FC<HeroUpgradesProps> = ({
  progress,
  endlessBestWave,
  onBuyUpgrade,
  onSelectWeapon,
  onUpgradeDiamondWeapon,
  onGoToForge,
  onGoToBossSector,
  onEquipSkill,
  onUpgradeSkill,
  onSynthesizeSkill,
  onChangeCommanderName,
  onSelectSkin,
  onSelectTitle,
  onSelectSupportHero,
  onExportSave,
  onImportSave,
  onResetProgress,
  onSubTabChange,
  onLockedNotice,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);
  const [subTab, setSubTab] = useState<'arsenal' | 'skills' | 'squad' | 'modules' | 'codex' | 'profile'>('arsenal');
  const unlocks = useMemo(() => getFeatureUnlocks(progress), [progress]);

  useEffect(() => {
    onSubTabChange?.(subTab);
  }, [subTab, onSubTabChange]);

  useEffect(() => {
    if (subTab === 'skills' && !unlocks.labCraftExpeditionsUnlocked) {
      setSubTab('arsenal');
    }
  }, [subTab, unlocks.labCraftExpeditionsUnlocked]);

  const builtHeroPosts = getBuiltHeroPosts(progress.base);
  const activeSupportKind = resolveSelectedSupportHero(progress)?.kind ?? null;

  const activeWeaponBase = getWeaponById(progress.selectedWeapon);
  const activeWeapon = applyDiamondWeaponUpgrades(activeWeaponBase, progress.diamondWeaponLevels);
  const activeWeaponDiamondLv = isDiamondWeaponId(activeWeaponBase.id)
    ? getDiamondWeaponLevel(progress.diamondWeaponLevels, activeWeaponBase.id)
    : 1;
  const activeWeaponPower = getWeaponPowerStats(activeWeaponBase, progress.diamondWeaponLevels);
  const activeSkin = getHeroSkinById(progress.selectedSkin);
  const baseAttackDmg = Math.round(18 * (1 + progress.metaUpgrades.attack * 0.14));
  const weaponShotDmg = Math.round(baseAttackDmg * activeWeapon.damageMult);
  const weaponFireRate = (2.6 * activeWeapon.fireRateMult).toFixed(2);
  const bastionHp = Math.round(120 * (1 + progress.metaUpgrades.bastionHp * 0.18));
  const goldBonusPct = progress.metaUpgrades.goldIncome * 10;
  const skillPowerPct = progress.metaUpgrades.skillPower * 16;

  return (
    <div className="flex-1 overflow-y-auto custom-scroll px-4 pb-6 pt-3">
      {/* Header */}
      <div className="mb-4 flex items-baseline justify-between gap-2 border-b border-slate-800/80 pb-3">
        <div>
          <h2 className="font-display text-sm font-semibold tracking-tight text-slate-100">
            Герой и Арсенал
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Оружие, навыки (до 7 ур.) и модули (до 40 ур.)
          </p>
        </div>
        <div className="flex items-center gap-2 font-mono-num text-xs font-semibold tabular-nums">
          <span className="flex items-center gap-1 text-amber-300" title="Сплав">
            <ResourceIcon type="alloy" size={14} />
            {progress.alloy}
          </span>
          <span className="flex items-center gap-1 text-violet-300" title="Техноданные">
            <ResourceIcon type="techData" size={14} />
            {progress.techData}
          </span>
          <span className="flex items-center gap-1 text-cyan-300" title="Кристаллы">
            <ResourceIcon type="crystals" size={14} />
            {progress.crystals}
          </span>
          {(progress.swarmCores || 0) > 0 && (
            <span className="flex items-center gap-1 text-rose-300" title="Ядра Роя">
              <ResourceIcon type="swarmCores" size={14} />
              {progress.swarmCores}
            </span>
          )}
        </div>
      </div>

      {/* Live 2.5D Guardian Exo-Armor & Bastion Card */}
      <div className="mb-4 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
        <div className="flex items-center gap-4">
          <GuardianCanvasPreview skin={activeSkin} weaponId={progress.selectedWeapon} size={82} />
          <div className="grid flex-1 grid-cols-2 gap-x-3 gap-y-2 text-xs">
            <div>
              <div className="text-slate-400">Урон · Темп</div>
              <div className="font-mono-num whitespace-nowrap text-sm font-semibold text-slate-100">
                {weaponShotDmg} <span className="whitespace-nowrap text-xs font-normal text-slate-400">· {weaponFireRate}/с</span>
              </div>
            </div>
            <div>
              <div className="text-slate-400">Прочность ядра</div>
              <div className="font-mono-num text-sm font-semibold text-slate-100">{bastionHp} ОЗ</div>
            </div>
            <div>
              <div className="text-slate-400">Бонус золота</div>
              <div className="font-mono-num text-sm font-semibold text-amber-300">+{goldBonusPct}%</div>
            </div>
            <div>
              <div className="text-slate-400">Сила навыков</div>
              <div className="font-mono-num text-sm font-semibold text-teal-300">+{skillPowerPct}%</div>
            </div>
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between gap-3 border-t border-slate-800/80 pt-2.5 text-[11px]">
          <div className="min-w-0 flex-1">
            <div className="text-[10px] text-slate-400">Текущее орудие</div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="font-semibold" style={{ color: activeWeapon.projectileColor }}>
                {activeWeapon.name}
              </span>
              {isDiamondWeaponId(activeWeapon.id) && (
                <DiamondWeaponLevelBadge level={activeWeaponDiamondLv} />
              )}
              <span className="font-mono-num text-[10.5px] font-semibold text-teal-300">
                Мощь {activeWeaponPower.powerPct}%
              </span>
            </div>
          </div>
          <div className="h-[44px] w-[108px] shrink-0">
            <WeaponArtwork
              weaponId={activeWeapon.id}
              accentColor={activeWeapon.projectileColor}
              className="h-full w-full"
            />
          </div>
        </div>
      </div>

      {/* Sub-tab Switcher: Оружие / Навыки / Отряд / Модули / Кодекс / Профиль */}
      <div className="mb-4 grid grid-cols-6 gap-1 rounded-xl border border-slate-800 bg-slate-950/75 p-1">
        <button
          type="button"
          data-tutorial-target="hero-tab-arsenal"
          onClick={() => setSubTab('arsenal')}
          className={`flex flex-col items-center justify-center gap-0.5 rounded-lg px-0.5 py-1.5 text-[9.5px] font-semibold transition-colors whitespace-nowrap sm:flex-row sm:gap-1 sm:py-2 sm:text-[10.5px] ${
            subTab === 'arsenal'
              ? 'bg-slate-800 text-teal-300'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Crosshair className="h-3.5 w-3.5 shrink-0" />
          <span>Оружие</span>
        </button>
        <button
          type="button"
          data-story-target="hero-tab-skills"
          onClick={() => {
            if (!unlocks.labCraftExpeditionsUnlocked) {
              soundEngine.uiClick();
              onLockedNotice?.(UNLOCK_MESSAGES.labCraftExpeditions);
              return;
            }
            setSubTab('skills');
          }}
          title={
            unlocks.labCraftExpeditionsUnlocked
              ? 'Навыки'
              : `Откроется после ${UNLOCK_BADGES.labCraftExpeditions}`
          }
          className={`flex flex-col items-center justify-center gap-0.5 rounded-lg px-0.5 py-1.5 text-[9.5px] font-semibold transition-colors whitespace-nowrap sm:flex-row sm:gap-1 sm:py-2 sm:text-[10.5px] ${
            !unlocks.labCraftExpeditionsUnlocked
              ? 'text-slate-500 opacity-75'
              : subTab === 'skills'
                ? 'bg-slate-800 text-teal-300'
                : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          {unlocks.labCraftExpeditionsUnlocked ? (
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
          ) : (
            <Lock className="h-3.5 w-3.5 shrink-0" />
          )}
          <span>{unlocks.labCraftExpeditionsUnlocked ? 'Навыки' : UNLOCK_BADGES.labCraftExpeditions}</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('squad')}
          className={`flex flex-col items-center justify-center gap-0.5 rounded-lg px-0.5 py-1.5 text-[9.5px] font-semibold transition-colors whitespace-nowrap sm:flex-row sm:gap-1 sm:py-2 sm:text-[10.5px] ${
            subTab === 'squad'
              ? 'bg-slate-800 text-emerald-300'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Users className="h-3.5 w-3.5 shrink-0" />
          <span>Отряд</span>
        </button>
        <button
          type="button"
          data-story-target="hero-tab-modules"
          onClick={() => setSubTab('modules')}
          className={`flex flex-col items-center justify-center gap-0.5 rounded-lg px-0.5 py-1.5 text-[9.5px] font-semibold transition-colors whitespace-nowrap sm:flex-row sm:gap-1 sm:py-2 sm:text-[10.5px] ${
            subTab === 'modules'
              ? 'bg-slate-800 text-teal-300'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Wrench className="h-3.5 w-3.5 shrink-0" />
          <span>Модули</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('codex')}
          title="Тактический справочник"
          className={`flex flex-col items-center justify-center gap-0.5 rounded-lg px-0.5 py-1.5 text-[9.5px] font-semibold transition-colors whitespace-nowrap sm:flex-row sm:gap-1 sm:py-2 sm:text-[10.5px] ${
            subTab === 'codex'
              ? 'bg-slate-800 text-amber-300'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <BookOpen className="h-3.5 w-3.5 shrink-0" />
          <span>Кодекс</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('profile')}
          className={`flex flex-col items-center justify-center gap-0.5 rounded-lg px-0.5 py-1.5 text-[9.5px] font-semibold transition-colors whitespace-nowrap sm:flex-row sm:gap-1 sm:py-2 sm:text-[10.5px] ${
            subTab === 'profile'
              ? 'bg-slate-800 text-fuchsia-300'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <User className="h-3.5 w-3.5 shrink-0" />
          <span>Профиль</span>
        </button>
      </div>

      {subTab === 'arsenal' ? (
        <WeaponSelector
          selectedWeapon={progress.selectedWeapon}
          unlockedWeapons={progress.unlockedWeapons}
          onSelectWeapon={onSelectWeapon}
          onUpgradeDiamondWeapon={onUpgradeDiamondWeapon}
          onGoToForge={onGoToForge}
          onGoToBossSector={onGoToBossSector}
          progress={progress}
          baseAttackDamage={baseAttackDmg}
          mode="full"
        />
      ) : subTab === 'skills' ? (
        <SkillSelector
          progress={progress}
          onEquipSkill={onEquipSkill}
          onUpgradeSkill={onUpgradeSkill}
          onSynthesizeSkill={onSynthesizeSkill}
          mode="full"
        />
      ) : subTab === 'squad' ? (
        <div className="space-y-3">
          {/* Squad Synergies Card */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
                <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
                Синергии отряда в Обороне (до 3.5 кл.)
              </span>
              <span className="font-mono-num text-[10.5px] text-slate-400">
                Постов: {builtHeroPosts.length}/3
              </span>
            </div>
            <div className="space-y-1.5">
              {HERO_SYNERGIES.map((syn) => {
                const hasA = builtHeroPosts.some((p) => p.kind === syn.a);
                const hasB = builtHeroPosts.some((p) => p.kind === syn.b);
                const unlocked = hasA && hasB;
                return (
                  <div
                    key={syn.id}
                    className={`rounded-lg border px-2.5 py-2 text-[11px] ${
                      unlocked
                        ? 'border-cyan-500/40 bg-cyan-950/20 text-slate-200'
                        : 'border-slate-800/80 bg-slate-950/60 text-slate-500'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold" style={{ color: unlocked ? syn.colorA : undefined }}>
                        {syn.title}
                      </span>
                      <span className="font-mono-num text-[10px]">
                        {unlocked ? 'Доступна в Обороне' : 'Нужны оба поста'}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[10.5px] leading-snug text-slate-400">{syn.effectText}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 3 Defense & Campaign Companion Heroes */}
          {(['titan', 'valkyrie', 'nova'] as const).map((kind) => {
            const def = getGridStructureById(HERO_POST_DEF_IDS[kind]);
            const info = def.heroInfo!;
            const built = builtHeroPosts.find((p) => p.kind === kind);
            const isSelected = activeSupportKind === kind;
            const lv = built?.item.level || 0;

            return (
              <div
                key={kind}
                className="rounded-xl border bg-slate-900/65 p-3.5"
                style={{
                  borderColor: isSelected ? `${def.accent}AA` : '#1E293B',
                }}
              >
                <div className="flex items-start gap-3">
                  <DefenseHeroCanvasPreview kind={kind} size={68} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-sm font-bold" style={{ color: def.accent }}>
                        {info.heroName}
                      </h3>
                      <span className="font-mono-num text-[11px] font-semibold text-slate-300">
                        {built ? `Пост ур. ${lv}` : 'Не построен'}
                      </span>
                    </div>
                    <div className="text-[11px] font-medium text-slate-300">
                      {info.roleTitle} · {def.name}
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-slate-400">
                      <span className="font-semibold text-teal-300">Поддержка (1/1 · 7с):</span>{' '}
                      {info.campaignSupportSummary}
                    </p>
                  </div>
                </div>

                {/* Lv 3 / 6 / 10 Perks */}
                {info.perks && info.perks.length > 0 && (
                  <div className="mt-3 space-y-1 border-t border-slate-800/80 pt-2.5">
                    {info.perks.map((perk) => {
                      const unlocked = lv >= perk.level;
                      return (
                        <div
                          key={perk.level}
                          className={`flex items-start gap-2 rounded-lg px-2 py-1 text-[11px] ${
                            unlocked ? 'bg-slate-950/75 text-slate-200' : 'bg-slate-950/35 text-slate-500'
                          }`}
                        >
                          {unlocked ? (
                            <CheckCircle2
                              className="mt-0.5 h-3.5 w-3.5 shrink-0"
                              style={{ color: def.accent }}
                            />
                          ) : (
                            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-600" />
                          )}
                          <div className="min-w-0 flex-1">
                            <span className="font-mono-num font-bold">Ур.{perk.level}</span>{' '}
                            <span className="font-semibold">{perk.name}:</span>{' '}
                            <span className={unlocked ? 'text-slate-300' : 'text-slate-500'}>
                              {perk.description}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="mt-3 flex items-center justify-between gap-2">
                  <span className="text-[10.5px] text-slate-400">
                    {built
                      ? 'В бою вызывается кнопкой на панели'
                      : 'Постройте пост в разделе «База → Герои»'}
                  </span>
                  <button
                    type="button"
                    disabled={!built}
                    onClick={() => {
                      soundEngine.uiClick();
                      onSelectSupportHero(kind);
                    }}
                    className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-all ${
                      !built
                        ? 'bg-slate-800/70 text-slate-500 cursor-not-allowed'
                        : isSelected
                          ? 'bg-emerald-500/20 border border-emerald-400/60 text-emerald-200 cursor-default'
                          : 'bg-teal-400 text-slate-950 hover:bg-teal-300 active:scale-95'
                    }`}
                  >
                    {!built ? 'Закрыто' : isSelected ? 'Выбран напарником' : 'Выбрать напарником'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : subTab === 'codex' ? (
        <TacticalCodexView progress={progress} />
      ) : subTab === 'profile' ? (
        <CommanderProfileView
          progress={progress}
          endlessBestWave={endlessBestWave}
          onChangeCommanderName={onChangeCommanderName}
          onSelectSkin={onSelectSkin}
          onSelectTitle={onSelectTitle}
          onExportSave={onExportSave}
          onImportSave={onImportSave}
        />
      ) : (
        <div className="space-y-3">
          {META_UPGRADES.map((def) => {
            const level = progress.metaUpgrades[def.key] || 0;
            const isMax = level >= def.maxLevel;
            const cost = getMetaUpgradeCost(def, level);
            const canAfford = !isMax && progress.crystals >= cost;

            return (
              <div
                key={def.key}
                className="rounded-xl border border-slate-800/90 bg-slate-900/50 p-3.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-950/80 border border-slate-800">
                      {ICONS[def.key]}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-semibold text-slate-100">{def.name}</h3>
                        <span className="font-mono-num text-xs text-slate-400">
                          Ур. {level}/{def.maxLevel}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                        {def.description}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Level progress bar with milestone ticks & upgrade button */}
                <div className="mt-3 flex items-center justify-between gap-3">
                  <div className="flex-1">
                    <div className="mb-1.5 flex items-center justify-between text-[11px]">
                      <span className="text-teal-300">{def.effectPerLevelLabel}</span>
                      <span className="font-mono-num text-[10px] text-slate-500">
                        {Math.round((level / def.maxLevel) * 100)}%
                      </span>
                    </div>
                    <div className="relative h-2 w-full overflow-hidden rounded-full bg-slate-800/90">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-teal-500 to-cyan-300 transition-all duration-200"
                        style={{ width: `${Math.min(100, (level / def.maxLevel) * 100)}%` }}
                      />
                      {[10, 20, 30].map((mark) => (
                        <span
                          key={mark}
                          className="pointer-events-none absolute inset-y-0 w-px bg-slate-950/80"
                          style={{ left: `${(mark / def.maxLevel) * 100}%` }}
                        />
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    data-story-target={`hero-upgrade-${def.key}`}
                    disabled={!canAfford}
                    onClick={() => onBuyUpgrade(def.key)}
                    className={`flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-all duration-150 ${
                      isMax
                        ? 'bg-slate-800/80 text-slate-500 cursor-default'
                        : canAfford
                          ? 'bg-teal-400 text-slate-950 hover:bg-teal-300 active:scale-95'
                          : 'bg-slate-800/70 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {isMax ? (
                      <span>Максимум</span>
                    ) : (
                      <>
                        <span>Улучшить</span>
                        <span className="flex items-center gap-0.5 font-mono-num tabular-nums">
                          <ResourceIcon
                            type="crystals"
                            size={12}
                            className={canAfford ? 'text-slate-950' : ''}
                          />
                          {cost}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Reset progress footer action */}
      <div className="mt-6 border-t border-slate-800/80 pt-4">
        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="flex items-center gap-1.5 text-xs text-slate-500 transition-colors hover:text-rose-400"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Сбросить прогресс кампании</span>
          </button>
        ) : (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-rose-500/35 bg-rose-950/25 px-3 py-2">
            <span className="text-xs text-rose-200">Удалить все сохранения?</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-md px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800 whitespace-nowrap"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetProgress();
                  setConfirmReset(false);
                }}
                className="rounded-md bg-rose-500 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-400 whitespace-nowrap"
              >
                Сбросить
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
