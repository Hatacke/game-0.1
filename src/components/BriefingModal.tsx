import React, { useMemo, useState } from 'react';
import { Crosshair, Database, Gem, Play, Sparkles, Star, Wrench, X } from 'lucide-react';
import { getEnemyArchiveEntry, getSectorById, getWeaponForMission } from '../data/campaign';
import { formatActLevelLabel } from '../data/campaignActs';
import { getBossDiamondKey, getBossDiamondReward } from '../data/diamondContent';
import { formatMiniBossAbilitiesSummary } from '../data/miniBosses';
import {
  CombatBoosterId,
  EnemyType,
  MissionConfig,
  PlayerProgress,
  SkillId,
  SupportHeroKind,
  WeaponId,
} from '../types/game';
import { CombatBoostersPanel } from './CombatBoostersPanel';
import { EnemyIllustration } from './EnemyIllustration';
import { SupportHeroSelector } from './HeroPortraitSvg';
import { IskraAvatar } from './IskraAvatar';
import { SkillSelector } from './SkillSelector';
import { WeaponArtwork } from './WeaponArtwork';
import { WeaponSelector } from './WeaponSelector';

interface BriefingModalProps {
  mission: MissionConfig;
  previousStars: number;
  progress: PlayerProgress;
  onSelectWeapon: (weaponId: WeaponId) => void;
  onEquipSkill: (skillId: SkillId, targetSlotIndex?: number) => void;
  onSelectSupportHero?: (kind: SupportHeroKind | null) => void;
  onStart: (boosters?: CombatBoosterId[]) => void;
  onClose: () => void;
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
}) => {
  const sector = getSectorById(mission.sectorId);
  const [selectedBoosters, setSelectedBoosters] = useState<CombatBoosterId[]>([]);
  const bossTrophyWeapon = getWeaponForMission(mission);
  const hasUncollectedTrophy = Boolean(
    bossTrophyWeapon && !progress.unlockedWeapons.includes(bossTrophyWeapon.id)
  );
  const isBoss = mission.objectiveType === 'defeat_boss';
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
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/82 p-4 backdrop-blur-xs">
      <div className="w-full max-w-[390px] max-h-[92dvh] overflow-y-auto custom-scroll rounded-2xl border border-slate-700/80 bg-[#0C1322] p-5 shadow-2xl">
        {/* Top bar */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
              <span style={{ color: sector.palette.accentHex }} className="font-semibold">
                {formatActLevelLabel(mission)}
              </span>
              <span aria-hidden="true">·</span>
              <span>Сектор {sector.id} ({sector.name})</span>
            </div>
            <h2 className="font-display mt-1 text-base font-semibold text-slate-100">
              {mission.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть брифинг"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Iskra briefing dialogue */}
        <div className="mt-3.5 flex items-start gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-3">
          <IskraAvatar
            size={44}
            accentColor={sector.palette.accentHex}
            mood={
              mission.objectiveType === 'defeat_boss' || mission.objectiveType === 'defeat_miniboss'
                ? 'alert'
                : 'calm'
            }
            className="shrink-0"
          />
          <div className="min-w-0">
            <div className="text-xs font-semibold" style={{ color: sector.palette.accentHex }}>
              Навигатор «Искра»
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-200">{mission.briefing}</p>
          </div>
        </div>

        {/* Objective & Modifier */}
        <div className="mt-3.5 space-y-2 border-y border-slate-800/90 py-2.5 text-xs">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-slate-400">Задача миссии</span>
            <span
              className={`text-right font-semibold ${
                mission.objectiveType === 'defeat_miniboss'
                  ? 'text-amber-200'
                  : 'text-slate-100'
              }`}
            >
              {mission.objectiveLabel}
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-slate-400">Условие сектора</span>
            <span className="text-right font-medium" style={{ color: sector.palette.accentHex }}>
              {sector.modifierName}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-slate-400">Награда</span>
            <div className="flex flex-wrap items-center justify-end gap-2.5">
              <span className="flex items-center gap-1 font-mono-num font-semibold text-cyan-300">
                <Gem className="h-3.5 w-3.5" />
                {previousStars === 0 ? mission.crystalRewardFirst : mission.crystalRewardReplay}
              </span>
              {(mission.alloyReward || 0) > 0 && (
                <span className="flex items-center gap-1 font-mono-num font-semibold text-amber-300">
                  <Wrench className="h-3 w-3" />
                  {mission.alloyReward}
                </span>
              )}
              {(mission.techDataReward || 0) > 0 && (
                <span className="flex items-center gap-1 font-mono-num font-semibold text-violet-300">
                  <Database className="h-3 w-3" />
                  {mission.techDataReward}
                </span>
              )}
              {isBoss && bossDiamondReward > 0 && (
                <span
                  className={`rounded-md border px-1.5 py-0.5 font-mono-num text-[11px] font-bold ${
                    bossDiamondClaimed
                      ? 'border-slate-700 bg-slate-900 text-slate-400'
                      : 'border-sky-400/50 bg-sky-500/15 text-sky-200'
                  }`}
                >
                  {bossDiamondClaimed ? '💎 Получено' : `💎 +${bossDiamondReward}`}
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

        {/* Enemy Fleet Preview Strip */}
        {missionEnemyShips.length > 0 && (
          <div className="mt-3 rounded-xl border border-slate-800/90 bg-slate-900/60 px-3 py-2">
            <div className="mb-1.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              <span>Корабли Роя в секторе</span>
              <span className="font-mono-num text-slate-500">{mission.waves.length} волн</span>
            </div>
            <div className="flex items-start gap-2 overflow-x-auto pb-0.5 custom-scroll">
              {missionEnemyShips.map((ship) => (
                <div
                  key={ship.type}
                  title={ship.name}
                  className="flex w-[50px] shrink-0 flex-col items-center gap-1"
                >
                  <EnemyIllustration type={ship.type} elite={ship.elite} size={38} />
                  <span className="w-full truncate text-center text-[9px] leading-tight text-slate-300">
                    {ship.name}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Pre-boss Mini-Boss tactical intel card */}
        {mission.miniBoss && (
          <div
            className="mt-3 rounded-xl border border-purple-400/45 bg-gradient-to-r from-purple-950/40 via-slate-900/90 to-amber-950/25 px-3 py-2.5"
            style={{
              boxShadow: `0 0 18px -8px ${mission.miniBoss.accentColor}77`,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-amber-300">
                <Crosshair className="h-3 w-3 shrink-0 text-purple-300" />
                <span>Мини-босс финальной волны</span>
              </div>
              <span
                className="rounded border px-1.5 py-px text-[9.5px] font-semibold"
                style={{
                  borderColor: `${mission.miniBoss.accentColor}66`,
                  backgroundColor: `${mission.miniBoss.accentColor}1A`,
                  color: mission.miniBoss.accentColor,
                }}
              >
                {mission.miniBoss.archetypeLabel}
              </span>
            </div>
            <div className="mt-1 text-xs font-bold text-slate-100">
              {mission.miniBoss.name}
            </div>
            <div className="mt-1 text-[11px] leading-snug text-purple-100/90">
              <span className="text-slate-400">Способности: </span>
              {formatMiniBossAbilitiesSummary(mission.miniBoss.abilities)}
            </div>
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5 font-mono-num text-[10px] text-amber-200/90">
              <span>
                Волны до выхода: {Math.max(1, mission.waves.length - 1)}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="text-amber-300">+{mission.miniBoss.bonusAlloy} Сплав</span>
                <span className="text-slate-600">·</span>
                <span className="text-cyan-300">+{mission.miniBoss.bonusCrystals} Кр.</span>
              </span>
            </div>
          </div>
        )}

        {/* Uncollected Boss Weapon Trophy Banner */}
        {hasUncollectedTrophy && bossTrophyWeapon && (
          <div
            className="mt-3 flex items-center gap-2.5 rounded-xl border bg-[#141022]/90 px-3 py-2"
            style={{
              borderColor: `${bossTrophyWeapon.projectileColor}66`,
              boxShadow: `0 0 18px -8px ${bossTrophyWeapon.projectileColor}66`,
            }}
          >
            <div className="h-[40px] w-[92px] shrink-0 overflow-hidden rounded-lg border border-slate-800 bg-[#060B16] p-0.5">
              <WeaponArtwork
                weaponId={bossTrophyWeapon.id}
                accentColor={bossTrophyWeapon.projectileColor}
                showBackdrop={false}
                className="h-full w-full"
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-amber-300">
                <Crosshair className="h-3 w-3 shrink-0" />
                <span>Трофей за победу</span>
                {bossTrophyWeapon.isExotic && (
                  <span className="inline-flex items-center gap-0.5 text-fuchsia-300">
                    · <Sparkles className="h-2.5 w-2.5" /> Экзотика
                  </span>
                )}
              </div>
              <div className="truncate text-xs font-bold text-slate-100">
                Трофей: {bossTrophyWeapon.name}
              </div>
              <div className="truncate text-[10px] text-slate-400">
                {bossTrophyWeapon.tagline}
              </div>
            </div>
          </div>
        )}

        {/* Pre-mission Weapon & Skill Loadout */}
        <div className="mt-3.5 space-y-2.5">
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
          <CombatBoostersPanel
            progress={progress}
            selected={selectedBoosters}
            onChange={setSelectedBoosters}
          />
        </div>

        {/* Actions */}
        <div className="mt-4 flex items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl border border-slate-700 bg-slate-900 py-3 text-xs font-semibold text-slate-300 whitespace-nowrap transition-colors hover:bg-slate-800"
          >
            Назад
          </button>
          <button
            type="button"
            onClick={() => onStart(selectedBoosters)}
            className="flex flex-[1.7] items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold text-slate-950 whitespace-nowrap transition-transform active:scale-[0.98]"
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
