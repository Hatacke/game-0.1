import React, { useEffect } from 'react';
import { Check, Flame, Hammer, Sparkles, Trophy, X } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { getWeaponById, getWeaponPowerStats } from '../data/campaign';
import { WeaponId } from '../types/game';
import { WeaponArtwork } from './WeaponArtwork';

interface WeaponUnlockModalProps {
  weaponId: WeaponId;
  sourceSubtitle?: string;
  isEquipped: boolean;
  baseAttackDamage?: number;
  onEquipNow: (weaponId: WeaponId) => void;
  onClose: () => void;
}

export const WeaponUnlockModal: React.FC<WeaponUnlockModalProps> = ({
  weaponId,
  sourceSubtitle,
  isEquipped,
  baseAttackDamage,
  onEquipNow,
  onClose,
}) => {
  const weapon = getWeaponById(weaponId);
  const stats = getWeaponPowerStats(weapon);
  const effectiveDmg =
    baseAttackDamage !== undefined ? Math.round(baseAttackDamage * weapon.damageMult) : null;
  const effectiveRate = (2.6 * weapon.fireRateMult).toFixed(2);
  const isBossTrophy = weapon.unlockSource === 'boss';

  const resolvedSubtitle =
    sourceSubtitle ||
    (weapon.unlockSource === 'forge' && weapon.forgeUnlockLevel
      ? `Оружейная Кузница • Ур. ${weapon.forgeUnlockLevel}`
      : weapon.unlockBossName
        ? `Трофей Босса: ${weapon.unlockBossName}`
        : weapon.unlockLabel);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Новое оружие: ${weapon.name}`}
      className="absolute inset-0 z-50 flex items-center justify-center bg-[#060C1A]/86 p-4 backdrop-blur-xs"
      onClick={() => {
        soundEngine.uiClick();
        onClose();
      }}
    >
      <div
        className="obs-chrome-nav relative w-full max-w-[376px] overflow-hidden rounded-2xl border p-4 shadow-[0_0_50px_rgba(4,10,24,0.9)]"
        style={{
          borderColor: `${weapon.projectileColor}88`,
          boxShadow: `0 0 42px -12px ${weapon.projectileColor}88`,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top subtle accent glow */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-28 opacity-25"
          style={{
            background: `radial-gradient(ellipse at 50% 0%, ${weapon.projectileColor}, transparent 72%)`,
          }}
        />

        {/* Header */}
        <div className="relative flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#FAE897]">
              {isBossTrophy ? (
                <Trophy className="h-3.5 w-3.5 shrink-0 text-[#FAE897]" />
              ) : (
                <Hammer className="h-3.5 w-3.5 shrink-0 text-orange-300" />
              )}
              <span>Новое оружие открыто!</span>
            </div>
            <div className="mt-0.5 text-[11px] font-medium text-[#C5D6EE]">{resolvedSubtitle}</div>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.uiClick();
              onClose();
            }}
            aria-label="Закрыть окно награды"
            className="obs-btn-secondary !min-h-[40px] flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Clean meta strip above SVG frame (no overlap on artwork) */}
        <div className="mt-3 flex items-center justify-between gap-2 font-mono-num text-micro">
          <div className="flex items-center gap-1.5 font-semibold text-[#C5D6EE]">
            <span>Тир {stats.tier}</span>
            {weapon.isExotic && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-0.5 text-[#FAE897]">
                  <Sparkles className="h-2.5 w-2.5" />
                  Экзотика
                </span>
              </>
            )}
          </div>
          <div className="font-bold text-[#38ECC8]">Мощь {stats.powerPct}%</div>
        </div>

        {/* Large Weapon Showcase */}
        <div
          className="obs-pedestal relative mt-1.5 overflow-hidden rounded-xl p-2"
          style={{ borderColor: `${weapon.projectileColor}55` }}
        >
          <div className="h-[112px] w-full">
            <WeaponArtwork
              weaponId={weapon.id}
              accentColor={weapon.projectileColor}
              className="h-full w-full"
            />
          </div>
        </div>

        {/* Weapon Name & Description */}
        <div className="mt-3">
          <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
            <h3 className="font-display text-base font-bold text-[#F8FBFF]">{weapon.name}</h3>
            <span className="text-[11px] font-semibold" style={{ color: weapon.projectileColor }}>
              {weapon.tagline}
            </span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-[#C5D6EE]">{weapon.description}</p>
        </div>

        {/* Combat Stats Strip */}
        <div className="obs-pedestal mt-3 grid grid-cols-3 gap-1.5 rounded-xl p-2 text-center font-mono-num">
          <div>
            <div className="text-[11px] text-[#9EB5D9]">Урон</div>
            <div className="text-xs font-bold text-[#F8FBFF]">
              ×{weapon.damageMult.toFixed(2)}
              {effectiveDmg !== null && (
                <span className="ml-0.5 text-[11px] font-normal text-[#C5D6EE]">
                  ({effectiveDmg})
                </span>
              )}
            </div>
          </div>
          <div className="border-x border-[#E2EEFF]/12">
            <div className="text-[11px] text-[#9EB5D9]">Темп</div>
            <div className="text-xs font-bold text-[#F8FBFF]">{effectiveRate}/с</div>
          </div>
          <div>
            <div className="text-[11px] text-[#9EB5D9]">1 цель / 3 цели</div>
            <div className="text-xs font-bold text-[#38ECC8]">
              {stats.singleTargetPct}% / {stats.groupTargetPct}%
            </div>
          </div>
        </div>

        {/* Special traits row */}
        <div className="mt-2 flex flex-wrap gap-x-2.5 gap-y-1 font-mono-num text-[11px]">
          {weapon.armorPierce > 0 && (
            <span className="text-amber-300">Бронебой {Math.round(weapon.armorPierce * 100)}%</span>
          )}
          {weapon.pierceCount > 1 && (
            <span className="text-yellow-300">Пробитие {weapon.pierceCount}</span>
          )}
          {weapon.splashRadius > 0 && (
            <span className="text-orange-300">Сплеш {Math.round(weapon.splashMult * 100)}%</span>
          )}
          {weapon.burnPoolDuration && (
            <span className="text-orange-300">Горение {weapon.burnPoolDuration}с</span>
          )}
          {weapon.guaranteedRicochetMult && (
            <span className="text-emerald-300">
              Отскок {Math.round(weapon.guaranteedRicochetMult * 100)}%
            </span>
          )}
          {weapon.acidPoolDuration && (
            <span className="text-lime-300">Кислота {weapon.acidPoolDuration}с</span>
          )}
          {weapon.homingSalvoCount && (
            <span className="text-amber-300">Залп ×{weapon.homingSalvoCount}</span>
          )}
          {weapon.chainTargetsCount && weapon.chainTargetsCount > 1 && (
            <span className="text-sky-300">Цепь ×{weapon.chainTargetsCount}</span>
          )}
          {weapon.chainEveryNShots > 0 && (
            <span className="text-sky-300">Цепь /{weapon.chainEveryNShots}</span>
          )}
          {weapon.baseCritBonus && (
            <span className="text-purple-300">
              Крит +{Math.round(weapon.baseCritBonus * 100)}%
              {weapon.critDamageMult ? ` (×${weapon.critDamageMult.toFixed(2)})` : ''}
            </span>
          )}
          {weapon.continuousBeamRamp && (
            <span className="text-amber-300">
              Прожиг +{Math.round(weapon.continuousBeamRamp * 100)}%
            </span>
          )}
          {weapon.rampMaxBonus > 0 && (
            <span className="text-fuchsia-300">
              Разгон +{Math.round(weapon.rampMaxBonus * 100)}%
            </span>
          )}
          {weapon.gatlingMaxBonus && (
            <span className="text-orange-300">
              Разгон +{Math.round(weapon.gatlingMaxBonus * 100)}%
            </span>
          )}
          {weapon.cryoSlowDuration && (
            <span className="text-cyan-300">
              Крио {weapon.cryoSlowDuration}с
              {weapon.cryoBonusVsSlowed ? ` · +${Math.round(weapon.cryoBonusVsSlowed * 100)}%` : ''}
            </span>
          )}
          {weapon.knockbackPower && <span className="text-indigo-300">Отброс</span>}
          {weapon.novaEveryNShots && (
            <span className="text-yellow-300">Нова каждые {weapon.novaEveryNShots}</span>
          )}
          {weapon.splitOnKillCount && (
            <span className="text-teal-300">{weapon.splitOnKillCount} осколка</span>
          )}
          {weapon.singularityPull && <span className="text-fuchsia-300">Стягивание</span>}
          {weapon.vulnerabilizeOnHit && (
            <span className="text-violet-300">
              Метка +{Math.round(weapon.vulnerabilizeOnHit * 100)}%
            </span>
          )}
          {weapon.executeThreshold && (
            <span className="text-teal-300">
              Казнь &lt;{Math.round(weapon.executeThreshold * 100)}%
            </span>
          )}
          {weapon.cooldownRefundOnKill && (
            <span className="text-sky-300">−{weapon.cooldownRefundOnKill}с откат/фраг</span>
          )}
        </div>

        {/* Action Buttons */}
        <div className="mt-4 flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              soundEngine.uiClick();
              onClose();
            }}
            className="obs-btn-secondary flex-1 rounded-xl py-2.5 text-xs font-semibold whitespace-nowrap"
          >
            В Арсенал
          </button>
          <button
            type="button"
            disabled={isEquipped}
            onClick={() => {
              soundEngine.upgradePick();
              onEquipNow(weapon.id);
              onClose();
            }}
            className={`flex flex-[1.5] items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold whitespace-nowrap ${
              isEquipped
                ? 'obs-btn-disabled !text-[#38ECC8] cursor-default'
                : 'obs-btn-jade'
            }`}
          >
            {isEquipped ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>Уже экипировано</span>
              </>
            ) : (
              <>
                <Flame className="h-3.5 w-3.5" />
                <span>Экипировать сейчас</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
