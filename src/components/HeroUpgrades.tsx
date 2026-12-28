import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Coins,
  Crosshair,
  Heart,
  Lock,
  Save,
  Shield,
  Sparkles,
  Timer,
  User,
  Users,
  Wrench,
  Zap,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { ResourceIcon } from './ResourceIcon';
import { computeBuildingMasteryBonuses } from '../data/buildingMasteryBuffs';
import { getGarrisonBonuses } from '../data/resourceSinks';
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
  onSubTabChange?: (
    tab: 'arsenal' | 'skills' | 'squad' | 'modules' | 'codex' | 'profile'
  ) => void;
  onLockedNotice?: (message: string) => void;
  adminUnlockAll?: boolean;
  onOpenDiamondShop?: () => void;
}

type LoadoutPresetId = 'boss' | 'crowd' | 'farm';
interface LoadoutPreset {
  weapon: WeaponId;
  skills: SkillId[];
  support: SupportHeroKind | null;
}
const LOADOUT_PRESETS_KEY = 'coreward_hero_loadout_presets_v1';
const LOADOUT_PRESET_LABELS: Record<LoadoutPresetId, string> = {
  boss: 'Босс',
  crowd: 'Толпа',
  farm: 'Фарм',
};

function loadLoadoutPresets(): Partial<Record<LoadoutPresetId, LoadoutPreset>> {
  try {
    const raw = window.localStorage.getItem(LOADOUT_PRESETS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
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
  onSubTabChange,
  onLockedNotice,
  adminUnlockAll = false,
  onOpenDiamondShop,
}) => {
  const [subTab, setSubTab] = useState<'arsenal' | 'skills' | 'squad' | 'modules' | 'codex' | 'profile'>('arsenal');
  const [presets, setPresets] = useState<Partial<Record<LoadoutPresetId, LoadoutPreset>>>(() =>
    loadLoadoutPresets()
  );
  const [activePresetId, setActivePresetId] = useState<LoadoutPresetId>('boss');
  const unlocks = useMemo(() => getFeatureUnlocks(progress), [progress]);
  const skillsUnlocked = unlocks.labCraftExpeditionsUnlocked || adminUnlockAll;

  useEffect(() => {
    onSubTabChange?.(subTab);
  }, [subTab, onSubTabChange]);

  useEffect(() => {
    if (subTab === 'skills' && !skillsUnlocked) {
      setSubTab('arsenal');
    }
  }, [subTab, skillsUnlocked]);

  const builtHeroPosts = getBuiltHeroPosts(progress.base);
  const activeSupportKind = resolveSelectedSupportHero(progress)?.kind ?? null;

  const activeWeaponBase = getWeaponById(progress.selectedWeapon);
  const activeWeapon = applyDiamondWeaponUpgrades(activeWeaponBase, progress.diamondWeaponLevels);
  const activeWeaponDiamondLv = isDiamondWeaponId(activeWeaponBase.id)
    ? getDiamondWeaponLevel(progress.diamondWeaponLevels, activeWeaponBase.id)
    : 1;
  const activeWeaponPower = getWeaponPowerStats(activeWeaponBase, progress.diamondWeaponLevels);
  const activeSkin = getHeroSkinById(progress.selectedSkin);

  // Same formulas as combatEngine.getHeroBaseDamage() / initMatchState()
  const garrison = getGarrisonBonuses(progress.garrison);
  const mastery = computeBuildingMasteryBonuses(progress.buildingMasteryBuffs);
  const ccLv = progress.base?.buildings.command_center || 1;
  const moduleAttackMult = 1 + progress.metaUpgrades.attack * 0.14;
  const baseAttackDmg = Math.round(18 * moduleAttackMult * garrison.campaignDamageMult);
  const realAttackDmg = Math.round(
    18 * moduleAttackMult * garrison.campaignDamageMult * mastery.campaignAllDamageMult
  );
  const weaponShotDmg = Math.round(realAttackDmg * activeWeapon.damageMult);
  const weaponFireRate = (2.6 * activeWeapon.fireRateMult * garrison.campaignFireRateMult).toFixed(2);
  const moduleHpMult = 1 + progress.metaUpgrades.bastionHp * 0.18;
  const ccHpMult = 1 + ccLv * 0.05;
  const bastionHp = Math.round(
    120 * moduleHpMult * ccHpMult * garrison.fortificationHpMult * mastery.campaignBastionHpMult
  );
  const goldBonusPct = progress.metaUpgrades.goldIncome * 10;
  const skillPowerPct = progress.metaUpgrades.skillPower * 16;
  const pctLabel = (mult: number) => `+${Math.round((mult - 1) * 100)}%`;

  const saveCurrentPreset = () => {
    const next = {
      ...presets,
      [activePresetId]: {
        weapon: progress.selectedWeapon,
        skills: [...progress.equippedSkills],
        support: activeSupportKind,
      },
    };
    setPresets(next);
    try {
      window.localStorage.setItem(LOADOUT_PRESETS_KEY, JSON.stringify(next));
    } catch {
      /* storage unavailable */
    }
    soundEngine.upgradePick();
  };

  const applyPreset = (id: LoadoutPresetId) => {
    setActivePresetId(id);
    soundEngine.uiClick();
    const p = presets[id];
    if (!p) return;
    if (progress.unlockedWeapons.includes(p.weapon)) onSelectWeapon(p.weapon);
    p.skills.slice(0, 3).forEach((skillId, idx) => {
      if (skillId && progress.unlockedSkills.includes(skillId)) onEquipSkill(skillId, idx);
    });
    if (p.support && builtHeroPosts.some((b) => b.kind === p.support)) {
      onSelectSupportHero(p.support);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto custom-scroll px-4 pb-6 pt-3">
      {/* Header */}
      <div className="mb-4 flex items-baseline justify-between gap-2 border-b border-slate-800/80 pb-3">
        <div className="min-w-0">
          <h2 className="font-display text-title font-semibold tracking-tight text-slate-100">
            Герой и Арсенал
          </h2>
          <p className="mt-0.5 text-label text-slate-400">
            Оружие, навыки (до <span className="font-mono-num tabular-nums">7</span> ур.) и модули (до{' '}
            <span className="font-mono-num tabular-nums">40</span> ур.)
          </p>
        </div>
        {(progress.techData > 0 || (progress.swarmCores || 0) > 0) && (
          <div className="flex shrink-0 items-center gap-2 font-mono-num text-label font-semibold tabular-nums">
            <span className="flex items-center gap-1 whitespace-nowrap text-violet-300" title="Техноданные">
              <ResourceIcon type="techData" size={14} />
              {progress.techData}
            </span>
            {(progress.swarmCores || 0) > 0 && (
              <span className="flex items-center gap-1 whitespace-nowrap text-rose-300" title="Ядра Роя">
                <ResourceIcon type="swarmCores" size={14} />
                {progress.swarmCores}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Compact Live 2.5D Guardian Exo-Armor & Bastion Card (~40px leaner) */}
      <div className="mb-3 rounded-xl border border-slate-800 bg-slate-900/60 p-3">
        <div className="flex items-center gap-3">
          <GuardianCanvasPreview skin={activeSkin} weaponId={progress.selectedWeapon} size={68} />
          <div className="grid flex-1 grid-cols-2 gap-x-2.5 gap-y-1.5 text-label">
            <div>
              <div className="text-micro text-slate-400">Урон · Темп</div>
              <div className="font-mono-num whitespace-nowrap text-sm font-semibold tabular-nums text-slate-100">
                {weaponShotDmg}{' '}
                <span className="whitespace-nowrap text-micro font-normal text-slate-400">
                  · {weaponFireRate}/с
                </span>
              </div>
            </div>
            <div>
              <div className="text-micro text-slate-400">Прочность ядра</div>
              <div className="flex items-baseline gap-1 whitespace-nowrap">
                <span className="font-mono-num text-sm font-semibold tabular-nums text-slate-100">
                  {bastionHp}
                </span>
                <span className="font-sans text-micro font-semibold text-slate-400">ОЗ</span>
              </div>
            </div>
            <div>
              <div className="text-micro text-slate-400">Бонус золота</div>
              <div className="font-mono-num text-xs font-semibold text-amber-300">+{goldBonusPct}%</div>
            </div>
            <div>
              <div className="text-micro text-slate-400">Сила навыков</div>
              <div className="font-mono-num text-xs font-semibold text-teal-300">+{skillPowerPct}%</div>
            </div>
          </div>
        </div>
        {/* Real combat breakdown (matches combatEngine) */}
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-micro text-slate-400">
          <span>
            Урон: База <span className="font-mono-num text-slate-300">18</span>
            {progress.metaUpgrades.attack > 0 && ` · Модули ${pctLabel(moduleAttackMult)}`}
            {garrison.campaignDamageMult > 1 && ` · Гарнизон ${pctLabel(garrison.campaignDamageMult)}`}
            {mastery.campaignAllDamageMult > 1 && ` · База ${pctLabel(mastery.campaignAllDamageMult)}`}
          </span>
          <span className="text-slate-600">|</span>
          <span>
            Ядро: Штаб <span className="font-mono-num text-slate-300">{pctLabel(ccHpMult)}</span>
            {progress.metaUpgrades.bastionHp > 0 && ` · Модули ${pctLabel(moduleHpMult)}`}
            {garrison.fortificationHpMult > 1 && ` · Гарнизон ${pctLabel(garrison.fortificationHpMult)}`}
          </span>
        </div>
        <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-800/80 pt-2 text-[11px]">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="font-semibold" style={{ color: activeWeapon.projectileColor }}>
                {activeWeapon.name}
              </span>
              {isDiamondWeaponId(activeWeapon.id) && (
                <DiamondWeaponLevelBadge level={activeWeaponDiamondLv} />
              )}
              <span className="font-mono-num text-[11px] font-semibold text-teal-300">
                Мощь {activeWeaponPower.powerPct}%
              </span>
            </div>
          </div>
          <div className="h-[34px] w-[88px] shrink-0">
            <WeaponArtwork
              weaponId={activeWeapon.id}
              accentColor={activeWeapon.projectileColor}
              className="h-full w-full"
            />
          </div>
        </div>
      </div>

      {/* 3 Quick Loadout Presets (Босс / Толпа / Фарм) */}
      <div className="mb-3 flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-950/75 p-1">
        {(['boss', 'crowd', 'farm'] as const).map((pid) => {
          const saved = Boolean(presets[pid]);
          const isCurrent = activePresetId === pid;
          return (
            <button
              key={pid}
              type="button"
              onClick={() => applyPreset(pid)}
              title={
                saved
                  ? `Загрузить сборку «${LOADOUT_PRESET_LABELS[pid]}»`
                  : `Выбрать слот «${LOADOUT_PRESET_LABELS[pid]}» и сохранить текущую сборку`
              }
              className={`flex min-h-[40px] flex-1 items-center justify-center gap-1 rounded-lg px-2 text-micro font-semibold whitespace-nowrap transition-colors ${
                isCurrent
                  ? 'bg-slate-800 text-teal-300'
                  : saved
                    ? 'text-slate-300 hover:bg-slate-900'
                    : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              <span>{LOADOUT_PRESET_LABELS[pid]}</span>
              {saved && <span className="h-1.5 w-1.5 rounded-full bg-teal-400" />}
            </button>
          );
        })}
        <button
          type="button"
          onClick={saveCurrentPreset}
          title={`Сохранить текущее оружие, 3 навыка и напарника в пресет «${LOADOUT_PRESET_LABELS[activePresetId]}»`}
          className="flex min-h-[40px] shrink-0 items-center gap-1 rounded-lg border border-teal-500/40 bg-teal-500/15 px-2.5 text-micro font-semibold text-teal-200 whitespace-nowrap transition-colors hover:bg-teal-500/25 active:scale-95"
        >
          <Save className="h-3.5 w-3.5 shrink-0" />
          <span>Сохранить</span>
        </button>
      </div>

      {/* Sub-tab Switcher: 2×3 spacious grid (Оружие / Навыки / Отряд / Модули / Справочник / Профиль) */}
      <div className="mb-3.5 grid grid-cols-3 gap-1 rounded-xl border border-slate-800 bg-slate-950/75 p-1">
        <button
          type="button"
          data-tutorial-target="hero-tab-arsenal"
          onClick={() => setSubTab('arsenal')}
          className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-micro font-semibold transition-colors whitespace-nowrap ${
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
            if (!skillsUnlocked) {
              soundEngine.uiClick();
              onLockedNotice?.(UNLOCK_MESSAGES.labCraftExpeditions);
              return;
            }
            setSubTab('skills');
          }}
          title={
            skillsUnlocked
              ? 'Навыки'
              : `Откроется после ${UNLOCK_BADGES.labCraftExpeditions}`
          }
          className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-micro font-semibold transition-colors whitespace-nowrap ${
            !skillsUnlocked
              ? 'text-slate-400 opacity-80'
              : subTab === 'skills'
                ? 'bg-slate-800 text-teal-300'
                : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          {skillsUnlocked ? (
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
          ) : (
            <Lock className="h-3.5 w-3.5 shrink-0" />
          )}
          <span>Навыки</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('squad')}
          className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-micro font-semibold transition-colors whitespace-nowrap ${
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
          className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-micro font-semibold transition-colors whitespace-nowrap ${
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
          title="Справочник отряда (герои обороны)"
          className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-micro font-semibold transition-colors whitespace-nowrap ${
            subTab === 'codex'
              ? 'bg-slate-800 text-amber-300'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <BookOpen className="h-3.5 w-3.5 shrink-0" />
          <span>Справочник</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('profile')}
          className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-micro font-semibold transition-colors whitespace-nowrap ${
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
        <div className="space-y-3">
          {onOpenDiamondShop && (
            <button
              type="button"
              onClick={() => {
                soundEngine.uiClick();
                onOpenDiamondShop();
              }}
              className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-sky-400/40 bg-gradient-to-r from-sky-950/60 via-violet-950/45 to-slate-900/90 px-3.5 py-2 text-left transition-colors hover:border-sky-300/60 active:scale-[0.99]"
            >
              <span className="flex items-center gap-2 text-label font-bold text-sky-100">
                <ResourceIcon type="diamonds" size={16} />
                <span>Алмазный магазин</span>
                <span className="text-micro font-normal text-slate-400">· Оружие и скины</span>
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg border border-sky-400/35 bg-sky-950/70 px-2.5 py-1 font-mono-num text-label font-bold text-sky-200 tabular-nums">
                <ResourceIcon type="diamonds" size={13} />
                {(progress.diamonds || 0).toLocaleString('ru-RU')}
              </span>
            </button>
          )}
          <WeaponSelector
            selectedWeapon={progress.selectedWeapon}
            unlockedWeapons={progress.unlockedWeapons}
            onSelectWeapon={onSelectWeapon}
            onUpgradeDiamondWeapon={onUpgradeDiamondWeapon}
            onGoToForge={onGoToForge}
            onGoToBossSector={onGoToBossSector}
            progress={progress}
            baseAttackDamage={realAttackDmg}
            mode="full"
          />
        </div>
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
                Синергии отряда рядом (3–4 кл.)
              </span>
              <span className="font-mono-num text-[11px] text-slate-400">
                Постов: {builtHeroPosts.length}/3
              </span>
            </div>
            <div className="space-y-2">
              {HERO_SYNERGIES.map((syn) => {
                const hasA = builtHeroPosts.some((p) => p.kind === syn.a);
                const hasB = builtHeroPosts.some((p) => p.kind === syn.b);
                const unlocked = hasA && hasB;
                const heroNames: Record<SupportHeroKind, string> = {
                  titan: 'Титан',
                  valkyrie: 'Валькирия',
                  nova: 'Нова',
                };
                const missingLabel = !hasA && !hasB
                  ? `Нужны посты: ${heroNames[syn.a]} и ${heroNames[syn.b]}`
                  : !hasA
                    ? `Нужен пост: ${heroNames[syn.a]}`
                    : `Нужен пост: ${heroNames[syn.b]}`;
                return (
                  <div
                    key={syn.id}
                    className={`rounded-lg border px-2.5 py-2 text-[11px] ${
                      unlocked
                        ? 'border-cyan-500/40 bg-cyan-950/20 text-slate-200'
                        : 'border-slate-800/80 bg-slate-950/60 text-slate-400'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <div className="flex shrink-0 items-center -space-x-1.5">
                          <DefenseHeroCanvasPreview kind={syn.a} size={28} />
                          <DefenseHeroCanvasPreview kind={syn.b} size={28} />
                        </div>
                        <span
                          className="break-words font-semibold"
                          style={{ color: unlocked ? syn.colorA : undefined }}
                        >
                          {syn.title}
                        </span>
                      </div>
                      <span
                        className={`rounded-md px-1.5 py-0.5 font-mono-num text-[11px] font-semibold ${
                          unlocked
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {unlocked ? 'Активна' : missingLabel}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-slate-400">
                      {syn.effectText.replace(/\s*\(3\.5 кл\.\)/g, ' (когда герои стоят рядом)')}
                    </p>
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
            const effLv = Math.max(1, lv);
            const estHp = Math.round(
              (info.hpBase + (effLv - 1) * info.hpPerLevel) *
                (1 + (progress.metaUpgrades.bastionHp || 0) * 0.05)
            );
            const estDmg = Math.round(
              info.attackDamage *
                (1 + (effLv - 1) * 0.25) *
                (1 + (progress.metaUpgrades.attack || 0) * 0.06)
            );
            const RoleIcon =
              kind === 'titan' ? Shield : kind === 'valkyrie' ? Crosshair : Sparkles;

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
                      <h3
                        className="flex items-center gap-1.5 font-display text-sm font-bold"
                        style={{ color: def.accent }}
                      >
                        <RoleIcon className="h-3.5 w-3.5 shrink-0" />
                        <span>{info.heroName}</span>
                      </h3>
                      <span className="font-mono-num text-[11px] font-semibold text-slate-300">
                        {built ? `Пост ур. ${lv}` : 'Не построен'}
                      </span>
                    </div>
                    <div className="text-[11px] font-medium text-slate-300">
                      {info.roleTitle} · {def.name}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono-num text-micro text-slate-300">
                      <span className="inline-flex items-center gap-1 whitespace-nowrap">
                        <Heart className="h-3 w-3 text-emerald-400" />
                        <span>{estHp}</span>
                        <span className="font-sans text-slate-400">ОЗ</span>
                      </span>
                      <span className="inline-flex items-center gap-1 whitespace-nowrap">
                        <Zap className="h-3 w-3 text-amber-300" />
                        <span>{estDmg}</span>
                        <span className="font-sans text-slate-400">урон</span>
                      </span>
                      <span className="inline-flex items-center gap-1 whitespace-nowrap">
                        <Timer className="h-3 w-3 text-sky-300" />
                        <span>{info.skillCooldown}с</span>
                        <span className="font-sans text-slate-400">· {info.attackRange} кл.</span>
                      </span>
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

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.uiClick();
                      setSubTab('codex');
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1 text-micro font-semibold text-amber-300 hover:text-amber-200"
                  >
                    <BookOpen className="h-3.5 w-3.5 shrink-0" />
                    <span>Подробнее в Справочнике</span>
                  </button>
                  <button
                    type="button"
                    disabled={!built}
                    onClick={() => {
                      soundEngine.uiClick();
                      onSelectSupportHero(kind);
                    }}
                    className={`min-h-[44px] shrink-0 rounded-lg px-3.5 py-1.5 text-label font-bold whitespace-nowrap transition-all ${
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
            const stepPctByKey: Record<MetaUpgradeKey, number> = {
              attack: 14,
              bastionHp: 18,
              goldIncome: 10,
              skillPower: 16,
            };
            const stepPct = stepPctByKey[def.key];
            const curBonusPct = level * stepPct;
            const nextBonusPct = Math.min(def.maxLevel, level + 1) * stepPct;
            let bulkCount = 0;
            let bulkCost = 0;
            for (let i = 0; i < 5 && level + i < def.maxLevel; i++) {
              const stepCost = getMetaUpgradeCost(def, level + i);
              if (bulkCost + stepCost <= progress.crystals) {
                bulkCost += stepCost;
                bulkCount += 1;
              } else {
                break;
              }
            }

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

                {/* Current -> Next bonus summary + progress bar */}
                <div className="mt-2.5">
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1 text-micro">
                    <span className="font-mono-num font-semibold text-teal-300">
                      {isMax
                        ? `Сейчас: +${curBonusPct}% (МАКС.)`
                        : `Сейчас: +${curBonusPct}% → След.: +${nextBonusPct}%`}
                    </span>
                    <span className="font-mono-num text-slate-500">
                      {def.effectPerLevelLabel} · {Math.round((level / def.maxLevel) * 100)}%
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

                {/* Upgrade & x5 quick-buy buttons (>=44px) */}
                <div className="mt-2.5 flex items-center justify-end gap-2">
                  {!isMax && bulkCount >= 2 && (
                    <button
                      type="button"
                      onClick={() => {
                        for (let i = 0; i < bulkCount; i++) onBuyUpgrade(def.key);
                      }}
                      className="flex min-h-[44px] shrink-0 items-center gap-1 rounded-lg border border-teal-400/50 bg-teal-500/15 px-3 py-2 font-mono-num text-xs font-bold text-teal-200 whitespace-nowrap transition-all hover:bg-teal-500/25 active:scale-95"
                    >
                      <span>×{bulkCount}</span>
                      <ResourceIcon type="crystals" size={12} />
                      <span>{bulkCost}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    data-story-target={`hero-upgrade-${def.key}`}
                    disabled={!canAfford}
                    onClick={() => onBuyUpgrade(def.key)}
                    className={`flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-all duration-150 ${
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
    </div>
  );
};
