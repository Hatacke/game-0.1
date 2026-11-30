import React, { useState } from 'react';
import {
  Coins,
  Crosshair,
  Database,
  Gem,
  Hexagon,
  RotateCcw,
  Shield,
  Sparkles,
  User,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  getMetaUpgradeCost,
  getWeaponById,
  META_UPGRADES,
  SKILLS_CATALOG,
  WEAPONS,
} from '../data/campaign';
import { getHeroSkinById } from '../data/exoticWeaponsAndSkins';
import { HeroSkinId, MetaUpgradeKey, PlayerProgress, SkillId, WeaponId } from '../types/game';
import { CommanderProfileView, HeroSkinPreviewSvg } from './CommanderProfileView';
import { SkillSelector } from './SkillSelector';
import { WeaponSelector } from './WeaponSelector';

interface HeroUpgradesProps {
  progress: PlayerProgress;
  endlessBestWave: number;
  onBuyUpgrade: (key: MetaUpgradeKey) => void;
  onSelectWeapon: (weaponId: WeaponId) => void;
  onForgeWeapon: (weaponId: WeaponId) => void;
  onEquipSkill: (skillId: SkillId, targetSlotIndex?: number) => void;
  onUpgradeSkill: (skillId: SkillId) => void;
  onSynthesizeSkill: (skillId: SkillId) => void;
  onChangeCommanderName: (name: string) => void;
  onSelectSkin: (skinId: HeroSkinId) => void;
  onExportSave: () => string;
  onImportSave: (rawJson: string) => boolean;
  onResetProgress: () => void;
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
  onForgeWeapon,
  onEquipSkill,
  onUpgradeSkill,
  onSynthesizeSkill,
  onChangeCommanderName,
  onSelectSkin,
  onExportSave,
  onImportSave,
  onResetProgress,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);
  const [subTab, setSubTab] = useState<'arsenal' | 'skills' | 'modules' | 'profile'>('arsenal');

  const activeWeapon = getWeaponById(progress.selectedWeapon);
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
        <div className="flex items-center gap-2 font-mono-num text-xs font-semibold">
          <span className="flex items-center gap-1 text-amber-300" title="Сплав">
            <Wrench className="h-3.5 w-3.5" />
            {progress.alloy}
          </span>
          <span className="flex items-center gap-1 text-violet-300" title="Техноданные">
            <Database className="h-3.5 w-3.5" />
            {progress.techData}
          </span>
          <span className="flex items-center gap-1 text-cyan-300" title="Кристаллы">
            <Gem className="h-3.5 w-3.5 text-cyan-400" />
            {progress.crystals}
          </span>
          {(progress.swarmCores || 0) > 0 && (
            <span className="flex items-center gap-1 text-yellow-300" title="Ядра Роя">
              <Hexagon className="h-3.5 w-3.5" />
              {progress.swarmCores}
            </span>
          )}
        </div>
      </div>

      {/* Geometric Bastion & Hero Schematic Card */}
      <div className="mb-4 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
        <div className="flex items-center gap-4">
          <HeroSkinPreviewSvg skin={activeSkin} size={74} />
          <div className="grid flex-1 grid-cols-2 gap-x-3 gap-y-2 text-xs">
            <div>
              <div className="text-slate-400">Урон · Темп</div>
              <div className="font-mono-num text-sm font-semibold text-slate-100">
                {weaponShotDmg} <span className="text-xs font-normal text-slate-400">· {weaponFireRate}/с</span>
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
        <div className="mt-3 flex items-center justify-between border-t border-slate-800/80 pt-2 text-[11px]">
          <span className="text-slate-400">Текущее орудие:</span>
          <span className="font-semibold" style={{ color: activeWeapon.projectileColor }}>
            {activeWeapon.name}
          </span>
        </div>
      </div>

      {/* Sub-tab Switcher: Арсенал / Навыки / Модули / Профиль */}
      <div className="mb-4 grid grid-cols-4 gap-1 rounded-xl border border-slate-800 bg-slate-950/75 p-1">
        <button
          type="button"
          onClick={() => setSubTab('arsenal')}
          className={`flex items-center justify-center gap-1 rounded-lg py-2 text-[11px] font-semibold transition-colors whitespace-nowrap ${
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
          onClick={() => setSubTab('skills')}
          className={`flex items-center justify-center gap-1 rounded-lg py-2 text-[11px] font-semibold transition-colors whitespace-nowrap ${
            subTab === 'skills'
              ? 'bg-slate-800 text-teal-300'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5 shrink-0" />
          <span>Навыки</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('modules')}
          className={`flex items-center justify-center gap-1 rounded-lg py-2 text-[11px] font-semibold transition-colors whitespace-nowrap ${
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
          onClick={() => setSubTab('profile')}
          className={`flex items-center justify-center gap-1 rounded-lg py-2 text-[11px] font-semibold transition-colors whitespace-nowrap ${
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
          onForgeWeapon={onForgeWeapon}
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
      ) : subTab === 'profile' ? (
        <CommanderProfileView
          progress={progress}
          endlessBestWave={endlessBestWave}
          onChangeCommanderName={onChangeCommanderName}
          onSelectSkin={onSelectSkin}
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
                        <span className="flex items-center gap-0.5 font-mono-num">
                          <Gem className="h-3 w-3" />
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
