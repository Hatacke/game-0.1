import { MISSIONS, computeSkillPowerRating, getWeaponById } from '../data/campaign';
import { getActForSector } from '../data/campaignActs';
import { computeBuildingMasteryBonuses } from '../data/buildingMasteryBuffs';
import { applyDiamondWeaponUpgrades } from '../data/diamondWeaponUpgrades';
import { getGarrisonBonuses, getTechProtocolBonuses } from '../data/resourceSinks';
import {
  DAILY_RIFT_PRIMARY_MODIFIERS,
  DAILY_RIFT_TACTICAL_MODIFIERS,
  computeDailyRiftRewards,
  createSeededRng,
  generateCommanderHuntMiniBosses,
  getDailyRiftForDate,
  getLocalDateKey,
  resolveDailyRiftStreakStatus,
} from '../config/dailyRift';
import {
  DailyRiftMissionData,
  DailyRiftPrimaryId,
  DailyRiftScalingProfile,
  DailyRiftTacticalId,
  EnemyType,
  MissionConfig,
  PlayerProgress,
  WaveConfig,
  WaveSpawnEntry,
} from '../types/game';

export interface PlayerCombatProfile {
  effectiveDps: number;
  weaponDps: number;
  skillDps: number;
  effectiveBastionHp: number;
  rawBastionMaxHp: number;
  squadPower: number;
  maxUnlockedSector: number;
  actIndex: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
}

/**
 * Hard safety clamps so Daily Rift stays intense, skill-based, and always humanly reactable.
 */
export const DAILY_RIFT_SAFETY_CLAMPS = {
  maxEnemySpeed: 118, // px/s upper limit even under Hyper-Accel
  maxEnemySpeedMult: 1.65, // Hard multiplier clamp across all combined modifiers
  maxHeavySpeed: 64,
  maxBoltSpeed: 265,
  minInterWavePauseSec: 1.5,
  commanderHuntPauseSec: 2.5,
} as const;

/**
 * Analyzes the specific player's real save state (equipped weapon, attack/skill/HP meta upgrades,
 * active skill levels, Weapon Forge, Command Center, Dome Generator, Tech & Nano Protocols, Garrison)
 * to compute effective DPS and effective Bastion survivability.
 */
export function computePlayerCombatProfile(progress: PlayerProgress): PlayerCombatProfile {
  const weapon = applyDiamondWeaponUpgrades(
    getWeaponById(progress.selectedWeapon),
    progress.diamondWeaponLevels
  );
  const attackMeta = Math.max(0, progress.metaUpgrades?.attack || 0);
  const hpMeta = Math.max(0, progress.metaUpgrades?.bastionHp || 0);
  const skillMeta = Math.max(0, progress.metaUpgrades?.skillPower || 0);

  const ccLv = Math.max(1, progress.base?.buildings?.command_center || 1);
  const forgeLv = Math.max(0, progress.base?.buildings?.weapon_forge || 0);
  const domeLv = Math.max(0, progress.base?.buildings?.dome_generator || 0);

  const garrison = getGarrisonBonuses(progress.garrison);
  const tech = getTechProtocolBonuses(progress.techProtocols);
  const mastery = computeBuildingMasteryBonuses(progress.buildingMasteryBuffs);

  // 1. Effective Weapon DPS (mirrors CombatEngine.getHeroBaseDamage / getHeroFireRate / crit logic)
  const baseHeroDmg =
    18 * (1 + attackMeta * 0.14) * garrison.campaignDamageMult * mastery.campaignAllDamageMult;
  const shotDamage = baseHeroDmg * weapon.damageMult;
  const fireRate =
    2.6 * garrison.campaignFireRateMult * mastery.campaignFireRateMult * weapon.fireRateMult;

  const critChance = Math.min(
    0.95,
    0.08 + forgeLv * 0.02 + (weapon.baseCritBonus || 0) + tech.critChance + mastery.campaignCritChance
  );
  const critMult = Math.max(1.5, (weapon.critDamageMult || 2.0) + mastery.campaignCritDamageBonus);
  const expectedCritFactor = 1 + critChance * (critMult - 1);

  // Moderate weapon utility bonus (pierce, splash, chain, gatling/void ramp) without inflating single-target TTK
  const weaponUtilityFactor =
    1 +
    Math.min(
      0.38,
      (weapon.pierceCount || 0) * 0.06 +
        (weapon.splashMult || 0) * 0.1 +
        (weapon.chainEveryNShots > 0 ? 0.08 : 0) +
        (weapon.gatlingMaxBonus ? weapon.gatlingMaxBonus * 0.22 : 0) +
        (weapon.rampMaxBonus ? weapon.rampMaxBonus * 0.22 : 0) +
        (weapon.homingSalvoCount ? 0.1 : 0)
    );

  const weaponDps = shotDamage * fireRate * expectedCritFactor * weaponUtilityFactor;

  // 2. Active Skills DPS contribution (equipped Tier 0–VI Power % + levels + Skill Power meta + Skill Sync CD protocol)
  const equipped = (progress.equippedSkills || []).slice(0, 3);
  const avgSkillPowerFactor =
    equipped.length > 0
      ? equipped.reduce(
          (acc, sid) =>
            acc +
            computeSkillPowerRating(sid, Math.max(1, progress.skillLevels?.[sid] || 1)).powerPct /
              100,
          0
        ) / equipped.length
      : 1.0;
  const skillPowerMult = (1 + skillMeta * 0.16) * mastery.campaignSkillPowerMult;
  const skillCycleMult = 1 / Math.max(0.65, tech.skillCooldownMult * mastery.campaignSkillCdMult);
  const skillDps =
    weaponDps * (0.19 * skillPowerMult * avgSkillPowerFactor * skillCycleMult);

  const effectiveDps = Math.max(42, Math.round(weaponDps + skillDps));

  // 3. Effective Bastion Survivability (HP + Armor/Garrison DR + Dome shield + Nano Regen + Mastery)
  const rawBastionMaxHp = Math.round(
    120 *
      (1 + hpMeta * 0.18) *
      (1 + ccLv * 0.05) *
      garrison.fortificationHpMult *
      mastery.campaignBastionHpMult
  );
  const bastionMaxShield = Math.round(
    rawBastionMaxHp * 0.5 * (1 + domeLv * 0.08) * mastery.campaignShieldCapacityMult
  );
  const totalSurvDr = 1 - (1 - garrison.damageReduction) * (1 - mastery.campaignDamageReduction);
  const drFactor = 1 / Math.max(0.5, 1 - totalSurvDr);
  const regenFactor =
    1 + (tech.bastionRegenPctPer5s + mastery.campaignBastionRegenPctPer5s) * 4.5;
  const effectiveBastionHp = Math.max(
    120,
    Math.round((rawBastionMaxHp + bastionMaxShield * 0.35) * drFactor * regenFactor)
  );

  // 4. Max unlocked Campaign Sector & Act (1..6) for wave pacing & enemy variety
  const unlockedIdx = Math.max(
    0,
    Math.min(MISSIONS.length - 1, Math.floor(progress.unlockedMissionIndex || 0))
  );
  const unlockedMissionSector = MISSIONS[unlockedIdx]?.sectorId || 1;
  const highestClearedSector = (progress.clearedSectors || []).reduce(
    (maxS, s) => Math.max(maxS, s),
    0
  );
  const maxUnlockedSector = Math.max(1, Math.min(100, Math.max(unlockedMissionSector, highestClearedSector)));
  const actIndex = getActForSector(maxUnlockedSector).id;

  // Clean squad power index for Briefing calibration readout
  const squadPower = Math.max(100, Math.round(effectiveDps * 4.2 + effectiveBastionHp * 0.55));

  return {
    effectiveDps,
    weaponDps: Math.round(weaponDps),
    skillDps: Math.round(skillDps),
    effectiveBastionHp,
    rawBastionMaxHp,
    squadPower,
    maxUnlockedSector,
    actIndex,
  };
}

/**
 * Computes individual enemy HP/Damage parameters via Target TTK (no artificial HP weakening).
 */
export function computeDailyRiftScaling(
  progress: PlayerProgress,
  _primaryId: DailyRiftPrimaryId,
  _tacticalId: DailyRiftTacticalId,
  _totalDifficultyWeight: number
): DailyRiftScalingProfile {
  const profile = computePlayerCombatProfile(progress);

  // No compensatory enemy HP weakening: Extreme & tough rules stay genuinely intense
  const modifierDifficultyFactor = 1.0;

  // Golden-middle Target TTK: 1.25s mob, 4.5s elite, 19s Mini-Boss
  const baseMobHp = Math.max(36, Math.round(profile.effectiveDps * 1.25));
  const baseEliteHp = Math.max(135, Math.round(profile.effectiveDps * 4.5));
  const baseMiniBossHp = Math.max(680, Math.round(profile.effectiveDps * 19));

  // Fair Bastion damage: 9-11% (~10%) per melee hit, 5-7% (~6%) per ranged shot
  const contactMobDamage = Math.max(6, Math.round(profile.rawBastionMaxHp * 0.1));
  const rangedBoltDamage = Math.max(4, Math.round(profile.rawBastionMaxHp * 0.06));

  return {
    effectiveDps: profile.effectiveDps,
    effectiveBastionHp: profile.effectiveBastionHp,
    rawBastionMaxHp: profile.rawBastionMaxHp,
    squadPower: profile.squadPower,
    maxUnlockedSector: profile.maxUnlockedSector,
    actIndex: profile.actIndex,
    modifierDifficultyFactor: Number(modifierDifficultyFactor.toFixed(3)),
    baseMobHp,
    baseEliteHp,
    baseMiniBossHp,
    contactMobDamage,
    rangedBoltDamage,
    maxEnemySpeed: DAILY_RIFT_SAFETY_CLAMPS.maxEnemySpeed,
    maxHeavySpeed: DAILY_RIFT_SAFETY_CLAMPS.maxHeavySpeed,
    maxBoltSpeed: DAILY_RIFT_SAFETY_CLAMPS.maxBoltSpeed,
    interWavePauseSec: DAILY_RIFT_SAFETY_CLAMPS.minInterWavePauseSec,
  };
}

function getEnemyPoolForAct(actIndex: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10): {
  light: EnemyType[];
  medium: EnemyType[];
  heavy: EnemyType[];
  ranged: EnemyType[];
} {
  if (actIndex <= 1) {
    return {
      light: ['scout', 'phase_jumper'],
      medium: ['shieldbearer', 'sapper', 'medic'],
      heavy: ['juggernaut', 'carrier'],
      ranged: ['sniper'],
    };
  }
  if (actIndex === 2) {
    return {
      light: ['scout', 'phase_jumper', 'stealth'],
      medium: ['shieldbearer', 'sapper', 'splitter', 'berserker', 'medic'],
      heavy: ['juggernaut', 'breaker', 'commander'],
      ranged: ['sniper', 'mortar'],
    };
  }
  if (actIndex >= 7) {
    return {
      light: ['grav_drifter', 'chrono_stalker', 'ew_saboteur', 'reactor_kamikaze'],
      medium: ['aegis_frigate', 'prism_interceptor', 'corrosive_bomber'],
      heavy: ['siege_breacher', 'cosmic_juggernaut', 'rift_colossus'],
      ranged: ['prism_interceptor', 'corrosive_bomber', 'sniper'],
    };
  }
  return {
    light: ['scout', 'phase_jumper', 'stealth', 'warper'],
    medium: ['shieldbearer', 'sapper', 'splitter', 'berserker', 'chrono', 'rammer'],
    heavy: ['juggernaut', 'breaker', 'commander', 'nexus_guard'],
    ranged: ['sniper', 'mortar'],
  };
}

/**
 * Generates deterministic, well-paced waves tailored to the Daily Rift rules and player Act.
 */
function buildDailyRiftWaves(
  dateKey: string,
  primaryId: DailyRiftPrimaryId,
  tacticalId: DailyRiftTacticalId,
  actIndex: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10
): WaveConfig[] {
  // Commander Hunt disables regular waves: 1 dedicated encounter wave with 3 sequential Mini-Bosses
  if (primaryId === 'commander_hunt') {
    return [
      {
        spawns: [],
        crystals: 2,
        empCells: 1,
        repairPods: 0,
        fieldItems: {
          overclock_beacon: 1,
          cooldown_reset: 1,
        },
        iskraHint:
          'Охота на командиров! Уничтожьте 3 подвижных Мини-боссов по очереди — пауза между ними 2.5 сек.',
      },
    ];
  }

  let seed = 7331;
  for (let i = 0; i < dateKey.length; i++) {
    seed = ((seed << 5) - seed + dateKey.charCodeAt(i)) >>> 0;
  }
  const rng = createSeededRng(seed ^ (actIndex * 997));
  const pool = getEnemyPoolForAct(actIndex);
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rng() * arr.length)] || arr[0];

  const isAdrenaline = primaryId === 'adrenaline_sprint';
  const isSniperRange = primaryId === 'sniper_range';
  const isGlassCannon = primaryId === 'glass_cannon';
  const isEliteHunt = primaryId === 'elite_hunt';
  // Hyper-Accel no longer shrinks spawn intervals (0% reduction)
  const scaledInterval = (sec: number) => Number(Math.max(0.36, sec).toFixed(2));
  // 4-5 snappy waves (~60-80 total enemies instead of exhausting 110+)
  const waveCount = isAdrenaline || actIndex >= 4 ? 5 : 4;

  // Late-act elite pool for «Охота на Элиту»
  const eliteHuntPool = {
    light: ['grav_drifter', 'chrono_stalker', 'ew_saboteur', 'reactor_kamikaze'] as EnemyType[],
    medium: ['aegis_frigate', 'prism_interceptor', 'corrosive_bomber', 'nexus_guard'] as EnemyType[],
    heavy: ['siege_breacher', 'commander', 'rift_colossus'] as EnemyType[],
    ranged: ['prism_interceptor', 'corrosive_bomber', 'sniper'] as EnemyType[],
  };
  const effectivePool = isEliteHunt ? eliteHuntPool : pool;

  const waves: WaveConfig[] = [];
  for (let w = 0; w < waveCount; w++) {
    const spawns: WaveSpawnEntry[] = [];
    const lightType = pick(effectivePool.light);
    const medType = pick(effectivePool.medium);
    const heavyType = pick(effectivePool.heavy);
    const rangedType = pick(effectivePool.ranged);

    // Light pressure echelon (reduced total count in Elite Hunt, but elite-promoted)
    spawns.push({
      type: lightType,
      count: isEliteHunt ? 3 + Math.floor(w / 2) : isAdrenaline ? 6 + w : 5 + w,
      interval: scaledInterval(isEliteHunt ? 0.95 : isAdrenaline ? 0.56 : 0.72),
      delay: 0.35,
      elite: isEliteHunt || (isAdrenaline && w >= 1),
    });

    // Medium tactical echelon
    spawns.push({
      type: medType,
      count: isEliteHunt
        ? 2 + Math.floor((w + 1) / 2)
        : isAdrenaline
          ? 4 + Math.floor(w / 2)
          : 3 + Math.floor((w + 1) / 2),
      interval: scaledInterval(isEliteHunt ? 1.25 : isAdrenaline ? 0.88 : 1.08),
      delay: 1.8,
      elite: isEliteHunt || (isAdrenaline ? w >= 1 : w >= 2),
    });

    // Ranged / Sniper echelon (doubled in Sniper Range!)
    if (isSniperRange) {
      spawns.push({
        type: 'sniper',
        count: 3 + w,
        interval: scaledInterval(1.35),
        delay: 1.3,
        elite: w >= 2,
      });
      if (effectivePool.ranged.length > 1) {
        spawns.push({
          type: rangedType,
          count: 1 + Math.floor((w + 1) / 2),
          interval: scaledInterval(1.9),
          delay: 3.0,
          elite: w >= 3,
        });
      }
    } else if (w >= 1) {
      spawns.push({
        type: rangedType,
        count: 1 + Math.floor((w + 1) / 2),
        interval: scaledInterval(1.8),
        delay: 2.9,
        elite: isEliteHunt,
      });
    }

    // Heavy / Elite anchor from wave 2 onward (from wave 1 in Elite Hunt)
    if (w >= 1 || isEliteHunt) {
      spawns.push({
        type: heavyType,
        count: isEliteHunt
          ? 1 + Math.floor((w + 1) / 2)
          : isAdrenaline
            ? 1 + Math.floor((w + 1) / 2)
            : 1 + Math.floor(w / 2),
        interval: scaledInterval(2.25),
        delay: 4.0,
        elite: isEliteHunt || isAdrenaline || w >= 2,
      });
    }

    // Focused final elite wave
    if (w === waveCount - 1) {
      spawns.push({
        type: pick(effectivePool.medium),
        count: isEliteHunt ? 2 : isAdrenaline ? 4 : 3,
        interval: scaledInterval(0.95),
        delay: 4.8,
        elite: true,
      });
      spawns.push({
        type: pick(effectivePool.heavy),
        count: isEliteHunt ? 2 : 1,
        interval: scaledInterval(1.9),
        delay: 5.8,
        elite: true,
      });
    }

    waves.push({
      spawns,
      crystals: w % 2 === 0 ? 1 : 2,
      empCells: w === 1 || w === waveCount - 2 ? 1 : 0,
      repairPods: !isGlassCannon && w === 2 ? 1 : 0,
      fieldItems: {
        ...(w === 1 ? { overclock_beacon: 1 } : {}),
        ...(w === 2 ? { plasma_barrel: 1 } : {}),
        ...(w === 3 ? { cooldown_reset: 1 } : {}),
        ...(w === waveCount - 1 ? { plasma_barrel: 1 } : {}),
      },
      iskraHint:
        w === 0
          ? `Разлом дня активирован! ${
              tacticalId === 'infected_lane'
                ? 'Следите за заражёнными дорожками и вовремя меняйте линии.'
                : tacticalId === 'gravity_shift_rift'
                  ? 'Готовьтесь к гравитационным сдвигам врагов по стрелкам.'
                  : tacticalId === 'stunning_storm'
                    ? 'Уходите с линии во время предупреждения ЭМИ-молнии ради +12% Овердрайва.'
                    : primaryId === 'bastion_corrosion'
                      ? 'Уничтожайте врагов сериями по 5, чтобы компенсировать коррозию Бастиона.'
                      : 'Враги откалиброваны под мощь вашего отряда. Покажите мастерство!'
            }`
          : undefined,
    });
  }

  return waves;
}

/**
 * Builds the complete playable MissionConfig for today's Daily Rift, individually calibrated to `progress`.
 */
export function buildDailyRiftMissionConfig(
  progress: PlayerProgress,
  dateKey = getLocalDateKey(),
  overrides?: {
    primaryId?: DailyRiftPrimaryId | null;
    tacticalId?: DailyRiftTacticalId | null;
  }
): {
  mission: MissionConfig;
  data: DailyRiftMissionData;
} {
  const baseSelection = getDailyRiftForDate(dateKey);
  const customPrimary = overrides?.primaryId
    ? DAILY_RIFT_PRIMARY_MODIFIERS.find((m) => m.id === overrides.primaryId)
    : undefined;
  const customTactical = overrides?.tacticalId
    ? DAILY_RIFT_TACTICAL_MODIFIERS.find((m) => m.id === overrides.tacticalId)
    : undefined;
  const primary = customPrimary ?? baseSelection.primary;
  const tactical = customTactical ?? baseSelection.tactical;
  const totalDifficultyWeight = primary.difficultyWeight + tactical.difficultyWeight;
  const difficultyTier = totalDifficultyWeight >= 5 ? 'extreme' : 'hard';
  const selection = {
    ...baseSelection,
    primary,
    tactical,
    totalDifficultyWeight,
    difficultyTier: difficultyTier as DailyRiftMissionData['difficultyTier'],
    title:
      customPrimary || customTactical
        ? `${primary.name} × ${tactical.name}`
        : baseSelection.title,
  };
  const scaling = computeDailyRiftScaling(
    progress,
    selection.primary.id,
    selection.tactical.id,
    selection.totalDifficultyWeight
  );

  const streakStatus = resolveDailyRiftStreakStatus(progress.dailyRift, dateKey);
  const rewards = computeDailyRiftRewards(
    scaling.actIndex,
    selection.difficultyTier,
    streakStatus.streakOnWinToday,
    selection.primary.id
  );

  const isCommanderHunt = selection.primary.id === 'commander_hunt';
  const commanderMiniBosses = isCommanderHunt
    ? generateCommanderHuntMiniBosses(dateKey, scaling.maxUnlockedSector, false)
    : undefined;

  const waves = buildDailyRiftWaves(
    dateKey,
    selection.primary.id,
    selection.tactical.id,
    scaling.actIndex
  );

  const data: DailyRiftMissionData = {
    dateKey,
    title: selection.title,
    primaryId: selection.primary.id,
    tacticalId: selection.tactical.id,
    difficultyTier: selection.difficultyTier,
    totalDifficultyWeight: selection.totalDifficultyWeight,
    scaling,
    rewards,
    alreadyCompletedToday: streakStatus.completedToday,
    commanderMiniBosses,
  };

  const laneCount: 3 | 4 = scaling.actIndex >= 4 ? 4 : 3;

  const mission: MissionConfig = {
    id: `daily_rift_${dateKey}`,
    index: 0,
    sectorId: selection.sectorThemeId,
    numberInSector: 1,
    name: `Разлом дня`,
    objectiveType: isCommanderHunt ? 'defeat_miniboss' : 'survive_waves',
    objectiveLabel: isCommanderHunt
      ? 'Уничтожить 3 Командиров'
      : `Отразить ${waves.length} ${waves.length >= 2 && waves.length <= 4 ? 'волны' : 'волн'} Разлома`,
    targetCount: isCommanderHunt ? 3 : waves.length,
    miniBoss: isCommanderHunt && commanderMiniBosses ? commanderMiniBosses[0] : undefined,
    crystalRewardFirst: rewards.crystals,
    crystalRewardReplay: 0,
    alloyReward: 0,
    techDataReward: 0,
    briefing: `${selection.primary.summary} ${selection.tactical.summary}`,
    waves,
    laneCount,
    isDailyRift: true,
    dailyRift: data,
  };

  return { mission, data };
}
