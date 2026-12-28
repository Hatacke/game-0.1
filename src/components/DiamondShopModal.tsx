import React, { useEffect, useRef, useState } from 'react';
import { Check, Crosshair, Shield, Sparkles, X } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { ResourceIcon } from './ResourceIcon';
import { getWeaponPowerStats } from '../data/campaign';
import { DIAMOND_SKINS, DIAMOND_WEAPONS } from '../data/diamondContent';
import {
  applyDiamondWeaponUpgrades,
  getDiamondWeaponLevel,
} from '../data/diamondWeaponUpgrades';
import { drawGuardianHeroUnit } from '../render/heroRenderer';
import { HeroSkinDef, HeroSkinId, PlayerProgress, WeaponId } from '../types/game';
import {
  DiamondWeaponLevelBadge,
  DiamondWeaponUpgradePanel,
} from './DiamondWeaponUpgradePanel';
import { WeaponArtwork } from './WeaponArtwork';

interface DiamondShopModalProps {
  progress: PlayerProgress;
  onBuyWeapon: (weaponId: WeaponId) => void;
  onEquipWeapon: (weaponId: WeaponId) => void;
  onUpgradeWeapon?: (weaponId: WeaponId) => void;
  onBuySkin: (skinId: HeroSkinId) => void;
  onEquipSkin: (skinId: HeroSkinId) => void;
  onClose: () => void;
}

const SkinCanvasPreview: React.FC<{ skin: HeroSkinDef; weaponId: WeaponId }> = ({
  skin,
  weaponId,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let rafId = 0;
    const start = performance.now();

    const draw = (now: number) => {
      const t = (now - start) / 1000;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const size = 72;
      if (canvas.width !== size * dpr) {
        canvas.width = size * dpr;
        canvas.height = size * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      const bg = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, 34);
      bg.addColorStop(0, `${skin.primaryColor}35`);
      bg.addColorStop(1, 'rgba(9, 13, 24, 0)');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, size, size);

      drawGuardianHeroUnit(ctx, {
        skin,
        weaponId,
        x: size / 2,
        y: size / 2 + 8,
        scale: 1.05,
        time: t,
        thrusterPower: 0.45 + 0.25 * Math.sin(t * 3),
        showShadow: false,
      });

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [skin, weaponId]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: 72, height: 72 }}
      className="shrink-0 rounded-xl border border-slate-800 bg-slate-950/85"
    />
  );
};

export const DiamondShopModal: React.FC<DiamondShopModalProps> = ({
  progress,
  onBuyWeapon,
  onEquipWeapon,
  onUpgradeWeapon,
  onBuySkin,
  onEquipSkin,
  onClose,
}) => {
  const [tab, setTab] = useState<'weapons' | 'skins'>('weapons');
  const diamonds = progress.diamonds || 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-sm">
      <div className="flex max-h-[92dvh] w-full max-w-[430px] flex-col overflow-hidden rounded-2xl border border-sky-400/40 bg-[#0A1020] shadow-[0_0_40px_rgba(56,189,248,0.18)]">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-800/90 bg-gradient-to-r from-sky-950/60 via-violet-950/40 to-slate-950 px-4 py-3">
          <div>
            <h2 className="font-display flex items-center gap-1.5 text-sm font-bold text-slate-50">
              <ResourceIcon type="diamonds" size={16} />
              <span>Алмазный магазин</span>
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Элитное оружие и уникальные экзокостюмы за Алмазы
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg border border-sky-400/40 bg-sky-950/50 px-2.5 py-1 font-mono-num text-xs font-bold text-sky-200 tabular-nums">
              <ResourceIcon type="diamonds" size={13} />
              <span>{diamonds.toLocaleString('ru-RU')}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть магазин"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-slate-300 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Sub-tabs */}
        <div className="shrink-0 border-b border-slate-800/80 px-4 py-2.5">
          <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-800 bg-slate-950/80 p-1">
            <button
              type="button"
              onClick={() => {
                soundEngine.uiClick();
                setTab('weapons');
              }}
              className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-colors ${
                tab === 'weapons'
                  ? 'bg-gradient-to-r from-sky-500/25 to-violet-500/25 text-sky-200'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Crosshair className="h-3.5 w-3.5" />
              <span>Оружие ({DIAMOND_WEAPONS.length})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.uiClick();
                setTab('skins');
              }}
              className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-colors ${
                tab === 'skins'
                  ? 'bg-gradient-to-r from-violet-500/25 to-fuchsia-500/25 text-fuchsia-200'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Shield className="h-3.5 w-3.5" />
              <span>Скины Героя ({DIAMOND_SKINS.length})</span>
            </button>
          </div>
          {tab === 'weapons' && (
            <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-slate-800/80 bg-slate-950/60 px-2.5 py-1.5 text-[11px]">
              <span className="text-slate-400">Ресурсы для прокачки Ур. 1–5:</span>
              <div className="flex items-center gap-3 font-mono-num font-bold tabular-nums">
                <span className="inline-flex items-center gap-1 text-amber-300" title="Сплав">
                  <ResourceIcon type="alloy" size={12} />
                  {progress.alloy.toLocaleString('ru-RU')}
                </span>
                <span className="inline-flex items-center gap-1 text-rose-300" title="Ядра Роя">
                  <ResourceIcon type="swarmCores" size={12} />
                  {(progress.swarmCores || 0).toLocaleString('ru-RU')}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto custom-scroll space-y-3 px-4 py-3">
          {tab === 'weapons' &&
            DIAMOND_WEAPONS.map((baseW) => {
              const owned = progress.unlockedWeapons.includes(baseW.id);
              const equipped = progress.selectedWeapon === baseW.id;
              const price = baseW.diamondPrice || 100;
              const canAfford = diamonds >= price;
              const diamondLv = owned
                ? getDiamondWeaponLevel(progress.diamondWeaponLevels, baseW.id)
                : 1;
              const w = owned ? applyDiamondWeaponUpgrades(baseW, diamondLv) : baseW;
              const stats = getWeaponPowerStats(
                baseW,
                owned ? progress.diamondWeaponLevels : undefined
              );

              return (
                <div
                  key={w.id}
                  className="rounded-xl border border-slate-800/90 bg-slate-900/65 p-3"
                  style={{
                    borderColor: equipped
                      ? `${w.projectileColor}88`
                      : owned
                        ? `${w.projectileColor}40`
                        : undefined,
                  }}
                >
                  <div className="mb-1.5 flex items-center justify-between gap-2 font-mono-num text-micro">
                    <span className="font-semibold text-slate-400">Тир {stats.tier}</span>
                    <span className="font-bold text-teal-300">Мощь {stats.powerPct}%</span>
                  </div>
                  <div className="h-[74px] w-full overflow-hidden rounded-lg">
                    <WeaponArtwork weaponId={w.id} accentColor={w.projectileColor} />
                  </div>
                  <div className="mt-2.5 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="text-sm font-bold text-slate-100">{w.name}</h3>
                        {owned && <DiamondWeaponLevelBadge level={diamondLv} />}
                      </div>
                      <p
                        className="text-[11px] font-semibold"
                        style={{ color: w.projectileColor }}
                      >
                        {w.tagline}
                      </p>
                    </div>
                    {equipped ? (
                      <span className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-300">
                        <Check className="h-3.5 w-3.5" />
                        В руках
                      </span>
                    ) : owned ? (
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.uiClick();
                          onEquipWeapon(w.id);
                        }}
                        className="min-h-[44px] shrink-0 rounded-lg bg-teal-400 px-3.5 py-2 text-xs font-bold text-slate-950 active:scale-95"
                      >
                        Выбрать
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => {
                          soundEngine.purchaseConfirm();
                          onBuyWeapon(w.id);
                        }}
                        className={`inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-lg px-3.5 py-2 font-mono-num text-xs font-bold whitespace-nowrap tabular-nums transition-transform ${
                          canAfford
                            ? 'bg-gradient-to-r from-sky-400 to-violet-400 text-slate-950 active:scale-95'
                            : 'cursor-not-allowed bg-slate-800 text-slate-500'
                        }`}
                      >
                        <ResourceIcon type="diamonds" size={12} />
                        <span>{price}</span>
                      </button>
                    )}
                  </div>
                  <p className="mt-1.5 text-[11.5px] leading-relaxed text-slate-300">
                    {w.description}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono-num text-[11px] text-slate-400">
                    <span>
                      Урон <strong className="text-slate-100">×{w.damageMult.toFixed(2)}</strong>
                    </span>
                    <span>
                      Темп <strong className="text-slate-100">{(2.6 * w.fireRateMult).toFixed(2)}/с</strong>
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
                    {w.burnPoolDuration ? (
                      <span className="text-orange-300">Горение {w.burnPoolDuration}с</span>
                    ) : null}
                    {w.acidPoolDuration ? (
                      <span className="text-lime-300">Кислота {w.acidPoolDuration}с</span>
                    ) : null}
                    {w.chainTargetsCount && w.chainTargetsCount > 1 ? (
                      <span className="text-sky-300">Цепь ×{w.chainTargetsCount}</span>
                    ) : null}
                    {w.baseCritBonus ? (
                      <span className="text-purple-300">
                        Крит +{Math.round(w.baseCritBonus * 100)}%
                      </span>
                    ) : null}
                    {w.continuousBeamRamp ? (
                      <span className="text-amber-300">
                        Прожиг +{Math.round(w.continuousBeamRamp * 100)}%
                      </span>
                    ) : null}
                    {w.rampMaxBonus > 0 ? (
                      <span className="text-fuchsia-300">
                        Разгон +{Math.round(w.rampMaxBonus * 100)}%
                      </span>
                    ) : null}
                    {w.vulnerabilizeOnHit ? (
                      <span className="text-violet-300">
                        Метка +{Math.round(w.vulnerabilizeOnHit * 100)}%
                      </span>
                    ) : null}
                    {w.cryoSlowDuration ? (
                      <span className="text-cyan-300">
                        Крио {w.cryoSlowDuration}с
                        {w.cryoBonusVsSlowed ? ` · +${Math.round(w.cryoBonusVsSlowed * 100)}%` : ''}
                      </span>
                    ) : null}
                    {w.splitOnKillCount ? (
                      <span className="text-teal-300">{w.splitOnKillCount} осколка</span>
                    ) : null}
                    {w.homingSalvoCount ? (
                      <span className="text-amber-300">Залп ×{w.homingSalvoCount}</span>
                    ) : null}
                    {w.singularityPull ? (
                      <span className="text-fuchsia-300">Стягивание</span>
                    ) : null}
                  </div>
                  {owned && onUpgradeWeapon && (
                    <DiamondWeaponUpgradePanel
                      weaponId={w.id}
                      progress={progress}
                      onUpgrade={onUpgradeWeapon}
                    />
                  )}
                </div>
              );
            })}

          {tab === 'skins' &&
            DIAMOND_SKINS.map((skin) => {
              const owned = progress.unlockedSkins.includes(skin.id);
              const equipped = progress.selectedSkin === skin.id;
              const price = skin.diamondPrice || 50;
              const canAfford = diamonds >= price;

              return (
                <div
                  key={skin.id}
                  className="rounded-xl border border-slate-800/90 bg-slate-900/65 p-3"
                  style={{
                    borderColor: equipped
                      ? `${skin.primaryColor}88`
                      : owned
                        ? `${skin.primaryColor}40`
                        : undefined,
                  }}
                >
                  <div className="flex items-start gap-3">
                    <SkinCanvasPreview skin={skin} weaponId={progress.selectedWeapon} />
                    <div className="min-w-0 flex-1">
                      <h3 className="break-words text-sm font-bold leading-snug text-slate-100">
                        {skin.name}
                      </h3>
                      <p
                        className="mt-0.5 break-words text-label font-semibold leading-snug"
                        style={{ color: skin.primaryColor }}
                      >
                        {skin.tagline}
                      </p>
                      <p className="mt-1.5 break-words text-micro leading-relaxed text-slate-400">
                        {skin.description}
                      </p>
                    </div>
                  </div>
                  <div className="mt-2.5 flex items-center justify-end border-t border-slate-800/70 pt-2">
                    {equipped ? (
                      <span className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-300">
                        <Check className="h-3.5 w-3.5" />
                        Надет
                      </span>
                    ) : owned ? (
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.skinEquip();
                          onEquipSkin(skin.id);
                        }}
                        className="min-h-[44px] rounded-lg bg-teal-400 px-4 py-2 text-xs font-bold text-slate-950 active:scale-95"
                      >
                        Надеть
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => {
                          soundEngine.purchaseConfirm();
                          onBuySkin(skin.id);
                        }}
                        className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-4 py-2 font-mono-num text-xs font-bold whitespace-nowrap tabular-nums transition-transform ${
                          canAfford
                            ? 'bg-gradient-to-r from-sky-400 to-violet-400 text-slate-950 active:scale-95'
                            : 'cursor-not-allowed bg-slate-800 text-slate-500'
                        }`}
                      >
                        <ResourceIcon type="diamonds" size={13} />
                        <span>Купить за {price}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
        </div>

        {/* Footer hint */}
        <div className="shrink-0 border-t border-slate-800/80 bg-slate-950/90 px-4 py-2 text-center text-[11px] text-slate-400">
          <Sparkles className="mr-1 inline h-3 w-3 text-sky-400" />
          Алмазы добываются за первую победу над Боссами и в Шахте алмазов на Базе.
        </div>
      </div>
    </div>
  );
};
