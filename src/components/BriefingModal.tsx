import React, { useMemo } from 'react';
import { Crosshair, Play, Sparkles, Star, X, Zap } from 'lucide-react';
import { ResourceIcon } from './ResourceIcon';
import { pluralize } from '../utils/pluralize';
import { getEnemyArchiveEntry, getSectorById, getWeaponForMission } from '../data/campaign';
import { formatActLevelLabel } from '../data/campaignActs';
import { getBossDiamondKey, getBossDiamondReward } from '../data/diamondContent';
import { formatMiniBossAbilitiesSummary } from '../data/miniBosses';
import {
  EnemyType,
  MissionConfig,
  PlayerProgress,
  SkillId,
  SupportHeroKind,
  WeaponId,
} from '../types/game';
import { EnemyIllustration } from './EnemyIllustration';
import { SupportHeroSelector } from './HeroPortraitSvg';
import { IskraAvatar } from './IskraAvatar';
import { SkillSelector } from './SkillSelector';
import { WeaponArtwork } from './WeaponArtwork';
import { WeaponSelector } from './WeaponSelector';
import { AdminPreBattleBuilder } from './AdminPreBattleBuilder';
import { AdminBattleBuildConfig } from '../state/adminSandbox';

interface BriefingModalProps {
  mission: MissionConfig;
  previousStars: number;
  progress: PlayerProgress;
  onSelectWeapon: (weaponId: WeaponId) => void;
  onEquipSkill: (skillId: SkillId, targetSlotIndex?: number) => void;
  onSelectSupportHero?: (kind: SupportHeroKind | null) => void;
  onStart: () => void;
  onClose: () => void;
  adminMode?: boolean;
  adminBattleBuild?: AdminBattleBuildConfig;
  onChangeAdminBattleBuild?: (next: AdminBattleBuildConfig) => void;
  onApplyAdminBattleBuildToProfile?: (build: AdminBattleBuildConfig) => void;
}

export const BriefingModal: React.FC<BriefingModalProps> = ({
  mission,
  previousStars,
  progress,
  onSelectWeapon,
  onEquipSkill,
  onSelectSupportHero,
  onStart,
  onClose,
  adminMode = false,
  adminBattleBuild,
  onChangeAdminBattleBuild,
  onApplyAdminBattleBuildToProfile,
}) => {
  const sector = getSectorById(mission.sectorId);
  const bossTrophyWeapon = getWeaponForMission(mission);
  const hasUncollectedTrophy = Boolean(
    bossTrophyWeapon && !progress.unlockedWeapons.includes(bossTrophyWeapon.id)
  );
  const isBoss = mission.objectiveType === 'defeat_boss';
  const isBlitz =
    !isBoss && (Boolean(mission.isBlitz) || mission.objectiveType === 'blitz_breakthrough');
  const blitzEnemyCount = isBlitz
    ? mission.blitzTotalEnemies ||
      mission.targetCount ||
      mission.waves.reduce((sum, w) => sum + w.spawns.reduce((s, sp) => s + sp.count, 0), 0)
    : 0;
  const bossDiamondReward = isBoss ? getBossDiamondReward(mission.sectorId) : 0;
  const bossDiamondClaimed =
    isBoss && (progress.claimedBossDiamondIds || []).includes(getBossDiamondKey(mission.sectorId));

  const missionEnemyShips = useMemo(() => {
    const seen = new Set<EnemyType>();
    const list: { type: EnemyType; elite: boolean; name: string }[] = [];
    for (const wave of mission.waves) {
      for (const sp of wave.spawns) {
        if (sp.type.startsWith('boss_') || seen.has(sp.type)) continue;
        seen.add(sp.type);
        const entry = getEnemyArchiveEntry(sp.type);
        list.push({
          type: sp.type,
          elite: Boolean(sp.elite),
          name: entry?.name ?? sp.type,
        });
        if (list.length >= 6) return list;
      }
    }
    return list;
  }, [mission.waves]);

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/82 p-3 backdrop-blur-xs">
      <div className="flex max-h-[90dvh] w-full max-w-[390px] flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-[#0C1322] shadow-2xl">
        {/* Sticky Compact Header */}
        <div className="flex shrink-0 items-center justify-between gap-2.5 border-b border-slate-800/90 px-4 py-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
              <span style={{ color: sector.palette.accentHex }} className="font-semibold">
                {formatActLevelLabel(mission)}
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate">
                Сектор {sector.id} ({sector.name})
              </span>
            </div>
            <h2 className="font-display truncate text-sm font-semibold text-slate-100">
              {mission.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть брифинг"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Compact Scrollable Body */}
        <div className="custom-scroll flex-1 min-h-0 space-y-2.5 overflow-y-auto px-4 py-3">
          {/* Compact Objective, Sector Debuff & Rewards Block */}
          <div className="space-y-1.5 rounded-xl border border-slate-800/90 bg-slate-900/55 px-3 py-2">
            {isBlitz ? (
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
                  <span className="inline-flex items-center gap-1 rounded-md border border-amber-400/50 bg-gradient-to-r from-amber-500/20 to-cyan-500/15 px-2 py-0.5 font-bold text-amber-200">
                    <Zap className="h-3 w-3 shrink-0" />
                    <span>
                      Блиц-прорыв · {blitzEnemyCount}{' '}
                      {pluralize(blitzEnemyCount, ['враг', 'врага', 'врагов'])}
                    </span>
                  </span>
                </div>
                <p className="text-[10.5px] leading-snug text-slate-300">
                  Непрерывный шквал без пауз и выбора карт. Усиливайтесь за золото прямо в бою!
                </p>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
                <span
                  className={`rounded-md border px-2 py-0.5 font-semibold ${
                    mission.objectiveType === 'defeat_miniboss'
                      ? 'border-amber-500/40 bg-amber-950/35 text-amber-200'
                      : 'border-slate-700/80 bg-slate-950/80 text-slate-100'
                  }`}
                >
                  {mission.objectiveLabel}
                </span>
                <span className="ml-auto font-mono-num text-[10px] text-slate-400">
                  {mission.waves.length}{' '}
                  {pluralize(mission.waves.length, ['волна', 'волны', 'волн'])}
                </span>
              </div>
            )}

            {sector.modifierType !== 'none' && (
              <div className="space-y-0.5 rounded-lg border border-rose-500/30 bg-rose-950/20 px-2.5 py-1.5 text-[10.5px] leading-snug">
                <div className="font-bold text-rose-300">
                  Дебафф · {sector.modifierName}
                </div>
                <div className="text-slate-300">{sector.modifierDescription}</div>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 border-t border-slate-800/70 pt-1.5 text-[11px]">
              <span className="text-slate-400">Награда</span>
              <div className="flex flex-wrap items-center justify-end gap-2 tabular-nums">
                <span className="flex items-center gap-1 font-mono-num font-semibold text-cyan-300">
                  <ResourceIcon type="crystals" size={12} />
                  {previousStars === 0 ? mission.crystalRewardFirst : mission.crystalRewardReplay}
                </span>
                {(mission.alloyReward || 0) > 0 && (
                  <span className="flex items-center gap-1 font-mono-num font-semibold text-amber-300">
                    <ResourceIcon type="alloy" size={12} />
                    {mission.alloyReward}
                  </span>
                )}
                {(mission.techDataReward || 0) > 0 && (
                  <span className="flex items-center gap-1 font-mono-num font-semibold text-violet-300">
                    <ResourceIcon type="techData" size={12} />
                    {mission.techDataReward}
                  </span>
                )}
                {isBoss && bossDiamondReward > 0 && (
                  <span
                    className={`inline-flex items-center gap-1 rounded border px-1.5 py-px font-mono-num text-[10px] font-bold ${
                      bossDiamondClaimed
                        ? 'border-slate-700 bg-slate-900 text-slate-400'
                        : 'border-sky-400/50 bg-sky-500/15 text-sky-200'
                    }`}
                  >
                    <ResourceIcon type="diamonds" size={10} />
                    <span>{bossDiamondClaimed ? 'Получено' : `+${bossDiamondReward}`}</span>
                  </span>
                )}
                {previousStars > 0 && (
                  <span className="flex items-center gap-0.5">
                    {[1, 2, 3].map((n) => (
                      <Star
                        key={n}
                        className={`h-3 w-3 ${
                          n <= previousStars ? 'fill-amber-400 text-amber-400' : 'text-slate-700'
                        }`}
                      />
                    ))}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Compact Iskra Briefing */}
          <div className="flex items-start gap-2.5 rounded-xl border border-slate-800 bg-slate-900/60 px-2.5 py-2">
            <IskraAvatar
              size={34}
              accentColor={sector.palette.accentHex}
              mood={
                mission.objectiveType === 'defeat_boss' ||
                mission.objectiveType === 'defeat_miniboss'
                  ? 'alert'
                  : 'calm'
              }
              className="shrink-0"
            />
            <p className="min-w-0 text-[11px] leading-snug text-slate-200">
              <span className="font-semibold" style={{ color: sector.palette.accentHex }}>
                Искра:{' '}
              </span>
              {mission.briefing}
            </p>
          </div>

          {/* Pre-boss Mini-Boss compact card */}
          {mission.miniBoss && (
            <div
              className="rounded-xl border border-purple-400/45 bg-gradient-to-r from-purple-950/35 via-slate-900/90 to-amber-950/20 px-3 py-2"
              style={{
                boxShadow: `0 0 14px -8px ${mission.miniBoss.accentColor}77`,
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-1.5">
                  <Crosshair className="h-3 w-3 shrink-0 text-purple-300" />
                  <span className="truncate text-xs font-bold text-slate-100">
                    {mission.miniBoss.name}
                  </span>
                </div>
                <span
                  className="shrink-0 rounded border px-1.5 py-px text-[9.5px] font-semibold"
                  style={{
                    borderColor: `${mission.miniBoss.accentColor}66`,
                    backgroundColor: `${mission.miniBoss.accentColor}1A`,
                    color: mission.miniBoss.accentColor,
                  }}
                >
                  {mission.miniBoss.archetypeLabel}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-center justify-between gap-1 text-[10.5px] leading-snug text-purple-100/90">
                <span className="min-w-0 flex-1 truncate">
                  {formatMiniBossAbilitiesSummary(mission.miniBoss.abilities)}
                </span>
                <span className="shrink-0 font-mono-num text-[10px]">
                  <span className="text-amber-300">+{mission.miniBoss.bonusAlloy} Спл.</span>
                  {' · '}
                  <span className="text-cyan-300">+{mission.miniBoss.bonusCrystals} Кр.</span>
                </span>
              </div>
            </div>
          )}

          {/* Uncollected Boss Weapon Trophy Banner */}
          {hasUncollectedTrophy && bossTrophyWeapon && (
            <div
              className="flex items-center gap-2 rounded-xl border bg-[#141022]/90 px-2.5 py-1.5"
              style={{
                borderColor: `${bossTrophyWeapon.projectileColor}66`,
              }}
            >
              <div className="h-[32px] w-[72px] shrink-0 overflow-hidden rounded-md border border-slate-800 bg-[#060B16] p-0.5">
                <WeaponArtwork
                  weaponId={bossTrophyWeapon.id}
                  accentColor={bossTrophyWeapon.projectileColor}
                  showBackdrop={false}
                  className="h-full w-full"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1 text-[9.5px] font-bold uppercase tracking-wide text-amber-300">
                  <Crosshair className="h-2.5 w-2.5 shrink-0" />
                  <span>Трофей</span>
                  {bossTrophyWeapon.isExotic && (
                    <span className="inline-flex items-center gap-0.5 text-fuchsia-300">
                      · <Sparkles className="h-2.5 w-2.5" /> Экзотика
                    </span>
                  )}
                </div>
                <div className="truncate text-xs font-bold text-slate-100">
                  {bossTrophyWeapon.name}
                </div>
              </div>
            </div>
          )}

          {/* Compact Loadout Selectors */}
          <WeaponSelector
            mode="compact"
            progress={progress}
            selectedWeapon={progress.selectedWeapon}
            unlockedWeapons={progress.unlockedWeapons}
            onSelectWeapon={onSelectWeapon}
          />
          <SkillSelector
            mode="compact"
            progress={progress}
            onEquipSkill={onEquipSkill}
          />
          <SupportHeroSelector
            progress={progress}
            onSelectSupportHero={onSelectSupportHero}
          />

          {/* Compact Enemy Fleet Preview Strip */}
          {missionEnemyShips.length > 0 && (
            <div className="flex items-center gap-2 rounded-xl border border-slate-800/80 bg-slate-900/50 px-2.5 py-1.5">
              <span className="shrink-0 text-[10px] font-semibold text-slate-400">Враги:</span>
              <div className="custom-scroll flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto">
                {missionEnemyShips.map((ship) => (
                  <div
                    key={ship.type}
                    title={ship.name}
                    className="flex shrink-0 items-center gap-1 rounded-md border border-slate-800/80 bg-slate-950/70 px-1.5 py-0.5"
                  >
                    <EnemyIllustration type={ship.type} elite={ship.elite} size={20} />
                    <span className="text-[9.5px] text-slate-300 whitespace-nowrap">
                      {ship.name}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
          {adminMode && adminBattleBuild && onChangeAdminBattleBuild && (
            <AdminPreBattleBuilder
              mode="campaign"
              progress={progress}
              build={adminBattleBuild}
              onChange={onChangeAdminBattleBuild}
              onApplyToProfile={onApplyAdminBattleBuildToProfile}
            />
          )}
        </div>

        {/* Pinned Bottom Action Bar */}
        <div className="flex shrink-0 items-center gap-2.5 border-t border-slate-800 bg-[#090F1D]/95 px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl border border-slate-700 bg-slate-900 py-3 text-xs font-semibold text-slate-300 whitespace-nowrap transition-colors hover:bg-slate-800"
          >
            Назад
          </button>
          <button
            type="button"
            onClick={() => onStart()}
            className="flex flex-[1.9] items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold text-slate-950 whitespace-nowrap shadow-lg transition-transform active:scale-[0.98]"
            style={{ backgroundColor: sector.palette.accentHex }}
          >
            <Play className="h-4 w-4 fill-current" />
            <span>В бой</span>
          </button>
        </div>
      </div>
    </div>
  );
};
