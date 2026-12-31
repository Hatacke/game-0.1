import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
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
  META_UPGRADES,
} from '../data/campaign';
import { applyDiamondWeaponUpgrades } from '../data/diamondWeaponUpgrades';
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
import { DefenseHeroCanvasPreview, GuardianCanvasPreview } from './HeroPortraitSvg';
import { HorizontalScrollStrip } from './HorizontalScrollStrip';
import { SkillSelector } from './SkillSelector';
import { TacticalCodexView } from './TacticalCodexView';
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
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [presets, setPresets] = useState<Partial<Record<LoadoutPresetId, LoadoutPreset>>>(() =>
    loadLoadoutPresets()
  );
  const [activePresetId, setActivePresetId] = useState<LoadoutPresetId>('boss');
  const [presetSavedFlash, setPresetSavedFlash] = useState(false);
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
  const activeSkin = getHeroSkinById(progress.selectedSkin);

  // Same formulas as combatEngine.getHeroBaseDamage() / initMatchState()
  const garrison = getGarrisonBonuses(progress.garrison);
  const mastery = computeBuildingMasteryBonuses(progress.buildingMasteryBuffs);
  const ccLv = progress.base?.buildings.command_center || 1;
  const moduleAttackMult = 1 + progress.metaUpgrades.attack * 0.14;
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
    setPresetSavedFlash(true);
    window.setTimeout(() => setPresetSavedFlash(false), 1200);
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
    <div className="flex-1 overflow-y-auto custom-scroll px-3.5 pb-6 pt-2.5">
      {/* Compact Hero Summary Card */}
      <div className="obs-card mb-2.5 rounded-2xl p-2.5">
        <div className="flex items-center gap-2.5">
          <div className="obs-pedestal shrink-0 overflow-hidden rounded-xl border-[#FAE897]/40 p-0.5">
            <GuardianCanvasPreview skin={activeSkin} weaponId={progress.selectedWeapon} size={50} />
          </div>

          {/* 2 Primary Stats: Damage & Core HP */}
          <div className="grid min-w-0 flex-1 grid-cols-2 gap-2">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold leading-tight text-[#9CB2D4]">Урон</div>
              <div className="font-mono-num truncate text-[15px] font-bold tabular-nums text-[#FAE897]">
                {weaponShotDmg}
              </div>
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold leading-tight text-[#9CB2D4]">ОЗ Ядра</div>
              <div className="font-mono-num truncate text-[15px] font-bold tabular-nums text-[#38ECC8]">
                {bastionHp}
              </div>
            </div>
          </div>

          {/* Right Controls: Diamond Shop button + Details button (>=40px) */}
          <div className="flex shrink-0 items-center gap-1.5">
            {onOpenDiamondShop && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.uiClick();
                  onOpenDiamondShop();
                }}
                title={`Алмазный магазин (${(progress.diamonds || 0).toLocaleString('ru-RU')})`}
                aria-label="Алмазный магазин"
                className="obs-btn-diamond flex !min-h-[40px] h-10 w-10 items-center justify-center rounded-xl p-0"
              >
                <ResourceIcon type="diamonds" size={16} />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                soundEngine.uiClick();
                setDetailsOpen((v) => !v);
              }}
              aria-expanded={detailsOpen}
              className={`obs-btn-secondary flex !min-h-[40px] items-center gap-1 rounded-xl px-2.5 py-1 text-[11.5px] font-semibold ${
                detailsOpen ? 'border-[#38ECC8]/55 bg-[#38ECC8]/15 text-[#9FFAE6]' : ''
              }`}
            >
              <span>Детали</span>
              {detailsOpen ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>

        {/* Collapsible Details: Secondary Stats, Formulas, Resources & Loadout Presets */}
        {detailsOpen && (
          <div className="mt-2.5 space-y-2.5 border-t border-[#E2EEFF]/12 pt-2.5">
            {/* Secondary stats + secondary resources */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="text-[#9CB2D4]">
                  Темп:{' '}
                  <strong className="font-mono-num text-[#F5F8FF]">{weaponFireRate}/с</strong>
                </span>
                <span className="text-[#9CB2D4]">
                  Золото:{' '}
                  <strong className="font-mono-num text-[#FAE897]">+{goldBonusPct}%</strong>
                </span>
                <span className="text-[#9CB2D4]">
                  Навыки:{' '}
                  <strong className="font-mono-num text-[#38ECC8]">+{skillPowerPct}%</strong>
                </span>
              </div>
              {(progress.techData > 0 || (progress.swarmCores || 0) > 0) && (
                <div className="flex items-center gap-2 font-mono-num font-semibold tabular-nums">
                  {progress.techData > 0 && (
                    <span className="inline-flex items-center gap-1 text-violet-300" title="Техноданные">
                      <ResourceIcon type="techData" size={12} />
                      {progress.techData}
                    </span>
                  )}
                  {(progress.swarmCores || 0) > 0 && (
                    <span className="inline-flex items-center gap-1 text-rose-300" title="Ядра Роя">
                      <ResourceIcon type="swarmCores" size={12} />
                      {progress.swarmCores}
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Real combat breakdown (matches combatEngine) */}
            <div className="obs-pedestal space-y-0.5 rounded-xl px-2.5 py-2 text-[11px] text-[#C6D5EE]">
              <div>
                Урон: База <span className="font-mono-num font-semibold text-[#F5F8FF]">18</span>
                {progress.metaUpgrades.attack > 0 && ` · Модули ${pctLabel(moduleAttackMult)}`}
                {garrison.campaignDamageMult > 1 && ` · Гарнизон ${pctLabel(garrison.campaignDamageMult)}`}
                {mastery.campaignAllDamageMult > 1 && ` · База ${pctLabel(mastery.campaignAllDamageMult)}`}
              </div>
              <div>
                Ядро: Штаб <span className="font-mono-num font-semibold text-[#F5F8FF]">{pctLabel(ccHpMult)}</span>
                {progress.metaUpgrades.bastionHp > 0 && ` · Модули ${pctLabel(moduleHpMult)}`}
                {garrison.fortificationHpMult > 1 && ` · Гарнизон ${pctLabel(garrison.fortificationHpMult)}`}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Quick Loadout Presets Strip (Босс / Толпа / Фарм / Сохранить) — always accessible in Hero tab */}
      <div className="obs-rail mb-2.5 flex items-center gap-1 rounded-2xl p-1">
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
              className={`flex min-h-[40px] flex-1 items-center justify-center gap-1 rounded-xl px-2 text-[11.5px] font-semibold whitespace-nowrap transition-colors active:translate-y-[1px] ${
                isCurrent
                  ? 'bg-[#E2EEFF]/[0.18] text-[#F5F8FF] ring-1 ring-[#FAE897]/45'
                  : saved
                    ? 'text-[#C6D5EE] hover:bg-[#E2EEFF]/[0.08]'
                    : 'text-[#8CA4CC] hover:text-[#E6F0FC]'
              }`}
            >
              <span>{LOADOUT_PRESET_LABELS[pid]}</span>
              {saved && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#38ECC8]" />}
            </button>
          );
        })}
        <button
          type="button"
          onClick={saveCurrentPreset}
          title={`Сохранить текущее оружие, 3 навыка и напарника в пресет «${LOADOUT_PRESET_LABELS[activePresetId]}»`}
          className={`obs-btn-secondary flex !min-h-[40px] shrink-0 items-center gap-1 rounded-xl px-2.5 text-[11px] font-semibold whitespace-nowrap transition-colors ${
            presetSavedFlash
              ? 'border-[#38ECC8]/70 bg-[#38ECC8]/25 text-[#F5F8FF]'
              : 'border-[#38ECC8]/40 bg-[#38ECC8]/15 text-[#9FFAE6]'
          }`}
        >
          {presetSavedFlash ? (
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#38ECC8]" />
          ) : (
            <Save className="h-3.5 w-3.5 shrink-0" />
          )}
          <span>{presetSavedFlash ? 'Готово' : 'Сохр.'}</span>
        </button>
      </div>

      {/* Single-Row Horizontal Scrollable Sub-tab Strip (overflow-x-auto, unified active capsule) */}
      <HorizontalScrollStrip className="obs-rail scroll-fade-r mb-2.5 flex gap-1 rounded-2xl p-1 pr-6">
        <button
          type="button"
          data-tutorial-target="hero-tab-arsenal"
          onClick={() => {
            soundEngine.uiTab();
            setSubTab('arsenal');
          }}
          className={`flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap active:translate-y-[1px] ${
            subTab === 'arsenal'
              ? 'bg-[#E2EEFF]/[0.18] text-[#F5F8FF] ring-1 ring-[#FAE897]/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]'
              : 'text-[#B6C9E8] hover:text-white'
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
            soundEngine.uiTab();
            setSubTab('skills');
          }}
          title={
            skillsUnlocked
              ? 'Навыки'
              : `Откроется после ${UNLOCK_BADGES.labCraftExpeditions}`
          }
          className={`flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap active:translate-y-[1px] ${
            !skillsUnlocked
              ? 'text-[#7C92B8]'
              : subTab === 'skills'
                ? 'bg-[#E2EEFF]/[0.18] text-[#F5F8FF] ring-1 ring-[#FAE897]/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]'
                : 'text-[#B6C9E8] hover:text-white'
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
          onClick={() => {
            soundEngine.uiTab();
            setSubTab('squad');
          }}
          className={`flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap active:translate-y-[1px] ${
            subTab === 'squad'
              ? 'bg-[#E2EEFF]/[0.18] text-[#F5F8FF] ring-1 ring-[#38ECC8]/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]'
              : 'text-[#B6C9E8] hover:text-white'
          }`}
        >
          <Users className="h-3.5 w-3.5 shrink-0" />
          <span>Отряд</span>
        </button>
        <button
          type="button"
          data-story-target="hero-tab-modules"
          onClick={() => {
            soundEngine.uiTab();
            setSubTab('modules');
          }}
          className={`flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap active:translate-y-[1px] ${
            subTab === 'modules'
              ? 'bg-[#E2EEFF]/[0.18] text-[#F5F8FF] ring-1 ring-[#38ECC8]/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]'
              : 'text-[#B6C9E8] hover:text-white'
          }`}
        >
          <Wrench className="h-3.5 w-3.5 shrink-0" />
          <span>Модули</span>
        </button>
        <button
          type="button"
          onClick={() => {
            soundEngine.uiTab();
            setSubTab('codex');
          }}
          title="Справочник отряда (герои обороны)"
          className={`flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap active:translate-y-[1px] ${
            subTab === 'codex'
              ? 'bg-[#E2EEFF]/[0.18] text-[#F5F8FF] ring-1 ring-[#FAE897]/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]'
              : 'text-[#B6C9E8] hover:text-white'
          }`}
        >
          <BookOpen className="h-3.5 w-3.5 shrink-0" />
          <span>Справочник</span>
        </button>
        <button
          type="button"
          onClick={() => {
            soundEngine.uiTab();
            setSubTab('profile');
          }}
          className={`flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap active:translate-y-[1px] ${
            subTab === 'profile'
              ? 'bg-[#E2EEFF]/[0.18] text-[#F5F8FF] ring-1 ring-[#FAE897]/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]'
              : 'text-[#B6C9E8] hover:text-white'
          }`}
        >
          <User className="h-3.5 w-3.5 shrink-0" />
          <span>Профиль</span>
        </button>
      </HorizontalScrollStrip>

      {subTab === 'arsenal' ? (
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
          <div className="obs-card rounded-2xl p-3.5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-[#F5F8FF]">
                <Sparkles className="h-3.5 w-3.5 text-[#38ECC8]" />
                Синергии отряда рядом (3–4 кл.)
              </span>
              <span className="font-mono-num text-[11px] text-[#9CB2D4]">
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
                    className={`rounded-xl px-2.5 py-2 text-[11px] ${
                      unlocked
                        ? 'obs-pedestal border-[#38ECC8]/40 text-[#E6F0FC]'
                        : 'obs-card-locked'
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
                          style={{ color: unlocked ? syn.colorA : '#C6D5EE' }}
                        >
                          {syn.title}
                        </span>
                      </div>
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono-num text-[11px] font-semibold ${
                          unlocked
                            ? 'border border-[#38ECC8]/35 bg-[#38ECC8]/15 text-[#38ECC8]'
                            : 'border border-[#E2EEFF]/12 bg-[#0B1326]/70 text-[#9CB2D4]'
                        }`}
                      >
                        {unlocked ? 'Активна' : missingLabel}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-[#C6D5EE]">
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
                className="obs-card rounded-2xl p-3.5"
                style={isSelected ? { borderColor: `${def.accent}AA` } : undefined}
              >
                <div className="flex items-start gap-3">
                  <div className="obs-pedestal shrink-0 overflow-hidden rounded-xl p-1">
                    <DefenseHeroCanvasPreview kind={kind} size={64} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3
                        className="flex items-center gap-1.5 font-display text-sm font-bold"
                        style={{ color: def.accent }}
                      >
                        <RoleIcon className="h-3.5 w-3.5 shrink-0" />
                        <span>{info.heroName}</span>
                      </h3>
                      <span className="font-mono-num text-[11px] font-semibold text-[#C6D5EE]">
                        {built ? `Пост ур. ${lv}` : 'Не построен'}
                      </span>
                    </div>
                    <div className="text-[11px] font-medium text-[#E6F0FC]">
                      {info.roleTitle} · {def.name}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono-num text-micro text-[#E6F0FC]">
                      <span className="inline-flex items-center gap-1 whitespace-nowrap">
                        <Heart className="h-3 w-3 text-[#38ECC8]" />
                        <span>{estHp}</span>
                        <span className="font-sans text-[#9CB2D4]">ОЗ</span>
                      </span>
                      <span className="inline-flex items-center gap-1 whitespace-nowrap">
                        <Zap className="h-3 w-3 text-[#FAE897]" />
                        <span>{estDmg}</span>
                        <span className="font-sans text-[#9CB2D4]">урон</span>
                      </span>
                      <span className="inline-flex items-center gap-1 whitespace-nowrap">
                        <Timer className="h-3 w-3 text-sky-300" />
                        <span>{info.skillCooldown}с</span>
                        <span className="font-sans text-[#9CB2D4]">· {info.attackRange} кл.</span>
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-[#C6D5EE]">
                      <span className="font-semibold text-[#38ECC8]">Поддержка (1/1 · 7с):</span>{' '}
                      {info.campaignSupportSummary}
                    </p>
                  </div>
                </div>

                {/* Lv 3 / 6 / 10 Perks */}
                {info.perks && info.perks.length > 0 && (
                  <div className="mt-3 space-y-1 border-t border-[#E2EEFF]/12 pt-2.5">
                    {info.perks.map((perk) => {
                      const unlocked = lv >= perk.level;
                      return (
                        <div
                          key={perk.level}
                          className={`flex items-start gap-2 rounded-lg px-2 py-1.5 text-[11px] ${
                            unlocked ? 'obs-pedestal text-[#E6F0FC]' : 'obs-card-locked'
                          }`}
                        >
                          {unlocked ? (
                            <CheckCircle2
                              className="mt-0.5 h-3.5 w-3.5 shrink-0"
                              style={{ color: def.accent }}
                            />
                          ) : (
                            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#7C92B8]" />
                          )}
                          <div className="min-w-0 flex-1">
                            <span className="font-mono-num font-bold">Ур.{perk.level}</span>{' '}
                            <span className="font-semibold">{perk.name}:</span>{' '}
                            <span className={unlocked ? 'text-[#C6D5EE]' : 'text-[#7C92B8]'}>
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
                    className="obs-btn-secondary inline-flex !min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-micro font-semibold text-[#FAE897]"
                  >
                    <BookOpen className="h-3.5 w-3.5 shrink-0" />
                    <span>В Справочнике</span>
                  </button>
                  <button
                    type="button"
                    disabled={!built}
                    onClick={() => {
                      soundEngine.uiClick();
                      onSelectSupportHero(kind);
                    }}
                    className={`shrink-0 rounded-xl px-3.5 py-2 text-label font-bold whitespace-nowrap ${
                      !built
                        ? 'obs-btn-disabled'
                        : isSelected
                          ? 'min-h-[44px] cursor-default border border-[#38ECC8]/55 bg-[#38ECC8]/15 text-[#9FFAE6]'
                          : 'obs-btn-jade'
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
                className="obs-card rounded-2xl p-3.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <div className="obs-pedestal mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl">
                      {ICONS[def.key]}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-semibold text-[#F5F8FF]">{def.name}</h3>
                        <span className="font-mono-num text-xs text-[#9CB2D4]">
                          Ур. {level}/{def.maxLevel}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs leading-relaxed text-[#C6D5EE]">
                        {def.description}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Current -> Next bonus summary + sapphire-jade progress bar */}
                <div className="mt-2.5">
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1 text-micro">
                    <span className="font-mono-num font-semibold text-[#38ECC8]">
                      {isMax
                        ? `Сейчас: +${curBonusPct}% (МАКС.)`
                        : `Сейчас: +${curBonusPct}% → След.: +${nextBonusPct}%`}
                    </span>
                    <span className="font-mono-num text-[#9CB2D4]">
                      {def.effectPerLevelLabel} · {Math.round((level / def.maxLevel) * 100)}%
                    </span>
                  </div>
                  <div className="relative h-2 w-full overflow-hidden rounded-full bg-[#081326]/90">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#05A994] to-[#38ECC8] transition-all duration-200"
                      style={{ width: `${Math.min(100, (level / def.maxLevel) * 100)}%` }}
                    />
                    {[10, 20, 30].map((mark) => (
                      <span
                        key={mark}
                        className="pointer-events-none absolute inset-y-0 w-px bg-[#081326]/90"
                        style={{ left: `${(mark / def.maxLevel) * 100}%` }}
                      />
                    ))}
                  </div>
                </div>

                {/* Upgrade & x5 quick-buy buttons (>=44px) */}
                <div className="mt-3 flex items-center justify-end gap-2">
                  {!isMax && bulkCount >= 2 && (
                    <button
                      type="button"
                      onClick={() => {
                        for (let i = 0; i < bulkCount; i++) onBuyUpgrade(def.key);
                      }}
                      className="obs-btn-secondary flex shrink-0 items-center gap-1 rounded-xl px-3 py-2 font-mono-num text-xs font-bold text-[#9FFAE6] whitespace-nowrap"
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
                    className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap ${
                      isMax || !canAfford ? 'obs-btn-disabled' : 'obs-btn-jade'
                    }`}
                  >
                    {isMax ? (
                      <span>Максимум</span>
                    ) : (
                      <>
                        <span>Улучшить</span>
                        <span className="flex items-center gap-0.5 font-mono-num tabular-nums">
                          <ResourceIcon type="crystals" size={12} />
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
