import { SkillBranch, SkillDef, SkillId } from '../types/game';

export type SkillTier = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type SkillRoleCategory =
  | 'damage'
  | 'hard_control'
  | 'defense_invuln'
  | 'defense_shield'
  | 'automation'
  | 'overclock'
  | 'tactics';

export interface SkillTierBadgeMeta {
  tier: SkillTier;
  label: string;
  shortLabel: string;
  bgClass: string;
  borderClass: string;
  textClass: string;
  hex: string;
}

export const SKILL_TIER_BADGES: Record<SkillTier, SkillTierBadgeMeta> = {
  0: {
    tier: 0,
    label: 'Тир 0',
    shortLabel: 'Т0',
    bgClass: 'bg-slate-800/90',
    borderClass: 'border-slate-600/70',
    textClass: 'text-slate-300',
    hex: '#94A3B8',
  },
  1: {
    tier: 1,
    label: 'Тир I',
    shortLabel: 'ТI',
    bgClass: 'bg-blue-500/15',
    borderClass: 'border-blue-400/50',
    textClass: 'text-blue-300',
    hex: '#60A5FA',
  },
  2: {
    tier: 2,
    label: 'Тир II',
    shortLabel: 'ТII',
    bgClass: 'bg-cyan-500/15',
    borderClass: 'border-cyan-400/50',
    textClass: 'text-cyan-300',
    hex: '#22D3EE',
  },
  3: {
    tier: 3,
    label: 'Тир III',
    shortLabel: 'ТIII',
    bgClass: 'bg-emerald-500/15',
    borderClass: 'border-emerald-400/50',
    textClass: 'text-emerald-300',
    hex: '#34D399',
  },
  4: {
    tier: 4,
    label: 'Тир IV',
    shortLabel: 'ТIV',
    bgClass: 'bg-purple-500/18',
    borderClass: 'border-purple-400/55',
    textClass: 'text-purple-300',
    hex: '#C084FC',
  },
  5: {
    tier: 5,
    label: 'Тир V',
    shortLabel: 'ТV',
    bgClass: 'bg-amber-500/18',
    borderClass: 'border-amber-400/60',
    textClass: 'text-amber-300',
    hex: '#FBBF24',
  },
  6: {
    tier: 6,
    label: 'Тир VI • Квантовый',
    shortLabel: 'ТVI',
    bgClass: 'bg-fuchsia-500/20',
    borderClass: 'border-pink-400/65',
    textClass: 'text-pink-300',
    hex: '#F472B6',
  },
};

export function getSkillTierBadgeMeta(tier: number): SkillTierBadgeMeta {
  const clamped = Math.max(0, Math.min(6, Math.round(tier))) as SkillTier;
  return SKILL_TIER_BADGES[clamped];
}

/**
 * Combat & Power model specification for a single active skill.
 * Both `combatEngine.ts` and `computeSkillPowerRating()`
 * read from this single source of truth so numbers, tier bonuses, and Power % stay 100% aligned.
 */
export interface SkillCombatProfile {
  id: SkillId;
  role: SkillRoleCategory;
  /** Base cooldown at Level 1 (seconds) */
  baseCooldown: number;
  /** Cooldown reduction per level for Lv 1..5 (Lv 6..7 use 0.5x step) */
  cooldownStep: number;
  /** Hard minimum effective cooldown even with Lv 7 + protocols + boosters + CD cards */
  minEffectiveCooldownSec: number;
  /** Effective lane coverage (1.0 = single lane, 1.85 = multi-lane/partial AoE, 2.75 = full field) */
  laneCoverageWeight: number;
  /** Direct burst damage at Lv 1 (before tacticalDamageLv & meta skillPower) */
  baseDamage: number;
  /** Additional damage per in-match tacticalDamageLv */
  tacticalDmgScale: number;
  /** Sustained/DoT/Drone equivalent damage over duration at Lv 1 */
  sustainedDamageBase: number;
  /** Active buff/control/shield duration at Lv 1 (seconds) */
  baseDurationSec: number;
  /** Duration step per level (seconds) */
  durationStepSec: number;
  /** Hard cap on duration (crucial for defensive / invulnerability <= 40% uptime rule) */
  maxDurationSec: number;
  /** Control duration (stun/freeze/slow/pull equivalent at Lv 1) */
  controlSecondsValue: number;
  /** Defense value (shield % of Bastion HP + heal % + invulnerability weight) */
  shieldPct: number;
  healPct: number;
  invulnSecWeight: number;
  /** Hero DPS buff multiplier bonus (e.g. 0.45 = +45% DPS over duration) */
  dpsBuffBonus: number;
  /** Instant Overdrive charge granted (0..100) */
  overdriveCharge: number;
  /** Cooldown refund to other equipped skills (seconds) */
  cdRefundSec: number;
  /** Armor penetration (0..1) */
  armorPierce: number;
  /** Extra damage bonus vs Bosses & Mini-Bosses (e.g. 0.35 = +35%) */
  bossBonusMult: number;
  /** Extra damage bonus vs Elites & Shields (Tier III+ tactical bonus) */
  eliteShieldBonusMult: number;
  /** Execute threshold for normal enemies (e.g. 0.20 = executes <20% HP) */
  executeThreshold: number;
  /** Vulnerability debuff applied (e.g. 0.15 = +15% incoming dmg) */
  vulnDebuffBonus: number;
  vulnDebuffDuration: number;
  /** Extra bonus micro-shield to Bastion (% max HP) for Tier IV+ defensive/tactical synergy */
  bonusMicroShieldPct: number;
  /** Adjacent lane splash multiplier (0..1) for Tier IV/V AoE skills */
  adjacentSplashMult: number;
  /** Economy / utility bonus value (gold/techdata/object harvest) */
  utilityScore: number;
  /** Concise Russian summary of the Tier III–VI built-in mechanic */
  tierBonusSummary?: string;
}

/**
 * Uniform, moderate level progression multiplier for active skill effects (Lv 1–7):
 * Lv 1 = 1.000, Lv 2 = 1.055, Lv 3 = 1.110, Lv 4 = 1.165, Lv 5 = 1.220, Lv 6 = 1.260, Lv 7 = 1.300.
 * Combined with ~2.8–3.0% cooldown reduction per level, total Power Index (effect / cooldown)
 * scales smoothly up to maxLevel 7.
 */
export function getSkillEffectLevelMult(level: number): number {
  const lv = Math.max(1, Math.min(7, Math.floor(level || 1)));
  if (lv <= 5) {
    return Number((1 + (lv - 1) * 0.055).toFixed(4));
  }
  return Number((1.22 + (lv - 5) * 0.04).toFixed(4));
}

export function getSkillCooldownFromProfile(profile: SkillCombatProfile, level: number): number {
  const lv = Math.max(1, Math.min(7, Math.floor(level || 1)));
  const stepsUpTo5 = Math.min(4, lv - 1);
  const stepsAbove5 = Math.max(0, lv - 5);
  const raw =
    profile.baseCooldown -
    stepsUpTo5 * profile.cooldownStep -
    stepsAbove5 * (profile.cooldownStep * 0.5);
  return Math.max(profile.minEffectiveCooldownSec, Number(raw.toFixed(1)));
}

export function getSkillDurationForLevel(profile: SkillCombatProfile, level: number): number {
  if (profile.baseDurationSec <= 0) return 0;
  const lv = Math.max(1, Math.min(7, Math.floor(level || 1)));
  const stepsUpTo5 = Math.min(4, lv - 1);
  const stepsAbove5 = Math.max(0, lv - 5);
  const raw =
    profile.baseDurationSec +
    stepsUpTo5 * profile.durationStepSec +
    stepsAbove5 * (profile.durationStepSec * 0.5);
  const capped = profile.maxDurationSec > 0 ? Math.min(profile.maxDurationSec, raw) : raw;
  return Number(capped.toFixed(2));
}

export const SKILL_COMBAT_PROFILES: Record<SkillId, SkillCombatProfile> = {
  // ==================== ТИР 0: СТАРТОВЫЕ НАВЫКИ (100–104% на Ур. 1) ====================
  pulse_wave: {
    id: 'pulse_wave',
    role: 'damage',
    baseCooldown: 20,
    cooldownStep: 0.6,
    minEffectiveCooldownSec: 8.0,
    laneCoverageWeight: 2.35,
    baseDamage: 72,
    tacticalDmgScale: 11,
    sustainedDamageBase: 0,
    baseDurationSec: 1.6,
    durationStepSec: 0.08,
    maxDurationSec: 2.0,
    controlSecondsValue: 1.9,
    shieldPct: 0,
    healPct: 0,
    invulnSecWeight: 0,
    dpsBuffBonus: 0,
    overdriveCharge: 0,
    cdRefundSec: 0,
    armorPierce: 0.1,
    bossBonusMult: 0,
    eliteShieldBonusMult: 0,
    executeThreshold: 0,
    vulnDebuffBonus: 0,
    vulnDebuffDuration: 0,
    bonusMicroShieldPct: 0,
    adjacentSplashMult: 0,
    utilityScore: 10,
  },
  orbital_beam: {
    id: 'orbital_beam',
    role: 'damage',
    baseCooldown: 22,
    cooldownStep: 0.65,
    minEffectiveCooldownSec: 8.0,
    laneCoverageWeight: 1.35,
    baseDamage: 140,
    tacticalDmgScale: 22,
    sustainedDamageBase: 0,
    baseDurationSec: 0.65,
    durationStepSec: 0,
    maxDurationSec: 0.65,
    controlSecondsValue: 0,
    shieldPct: 0,
    healPct: 0,
    invulnSecWeight: 0,
    dpsBuffBonus: 0,
    overdriveCharge: 0,
    cdRefundSec: 0,
    armorPierce: 1.0,
    bossBonusMult: 0.05,
    eliteShieldBonusMult: 0,
    executeThreshold: 0,
    vulnDebuffBonus: 0,
    vulnDebuffDuration: 0,
    bonusMicroShieldPct: 0,
    adjacentSplashMult: 0,
    utilityScore: 6,
  },
  stasis_storm: {
    id: 'stasis_storm',
    role: 'hard_control',
    baseCooldown: 28,
    cooldownStep: 0.85,
    minEffectiveCooldownSec: 16.0,
    laneCoverageWeight: 2.5,
    baseDamage: 0,
    tacticalDmgScale: 8,
    sustainedDamageBase: 98,
    baseDurationSec: 4.2,
    durationStepSec: 0.22,
    maxDurationSec: 5.5,
    controlSecondsValue: 4.0,
    shieldPct: 0,
    healPct: 0,
    invulnSecWeight: 0,
    dpsBuffBonus: 0,
    overdriveCharge: 0,
    cdRefundSec: 0,
    armorPierce: 0,
    bossBonusMult: 0,
    eliteShieldBonusMult: 0,
    executeThreshold: 0,
    vulnDebuffBonus: 0,
    vulnDebuffDuration: 0,
    bonusMicroShieldPct: 0,
    adjacentSplashMult: 0,
    utilityScore: 12,
  },

  // ==================== ВЕТКА 1: ШТУРМ (Т1 115% → Т5 184%) ====================
  plasma_barrage: {
    id: 'plasma_barrage',
    role: 'damage',
    baseCooldown: 19,
    cooldownStep: 0.55,
    minEffectiveCooldownSec: 8.0,
    laneCoverageWeight: 2.2,
    baseDamage: 122,
    tacticalDmgScale: 16,
    sustainedDamageBase: 0,
    baseDurationSec: 0,
    durationStepSec: 0,
    maxDurationSec: 0,
    controlSecondsValue: 0,
    shieldPct: 0,
    healPct: 0,
    invulnSecWeight: 0,
    dpsBuffBonus: 0,
    overdriveCharge: 0,
    cdRefundSec: 0,
    armorPierce: 0.2,
    bossBonusMult: 0.05,
    eliteShieldBonusMult: 0,
    executeThreshold: 0,
    vulnDebuffBonus: 0,
    vulnDebuffDuration: 0,
    bonusMicroShieldPct: 0,
    adjacentSplashMult: 0,
    utilityScore: 4,
  },
  carpet_strike: {
    id: 'carpet_strike',
    role: 'damage',
    baseCooldown: 22,
    cooldownStep: 0.65,
    minEffectiveCooldownSec: 8.0,
    laneCoverageWeight: 2.5,
    baseDamage: 122,
    tacticalDmgScale: 17,
    sustainedDamageBase: 22,
    baseDurationSec: 0,
    durationStepSec: 0,
    maxDurationSec: 0,
    controlSecondsValue: 0,
    shieldPct: 0,
    healPct: 0,
    invulnSecWeight: 0,
    dpsBuffBonus: 0,
    overdriveCharge: 0,
    cdRefundSec: 0,
    armorPierce: 0.25,
    bossBonusMult: 0.1,
    eliteShieldBonusMult: 0,
    executeThreshold: 0,
    vulnDebuffBonus: 0,
    vulnDebuffDuration: 0,
    bonusMicroShieldPct: 0,
    adjacentSplashMult: 0,
    utilityScore: 6,
  },
  rail_salvo: {
    id: 'rail_salvo',
    role: 'damage',
    baseCooldown: 23,
    cooldownStep: 0.7,
    minEffectiveCooldownSec: 8.0,
    laneCoverageWeight: 2.45,
    baseDamage: 132,
    tacticalDmgScale: 19,
    sustainedDamageBase: 0,
    baseDurationSec: 0,
    durationStepSec: 0,
    maxDurationSec: 0,
    controlSecondsValue: 0,
    shieldPct: 0,
    healPct: 0,
    invulnSecWeight: 0,
    dpsBuffBonus: 0,
    overdriveCharge: 12,
    cdRefundSec: 0,
    armorPierce: 1.0,
    bossBonusMult: 0.1,
    eliteShieldBonusMult: 0.2,
    executeThreshold: 0,
    vulnDebuffBonus: 0,
    vulnDebuffDuration: 0,
    bonusMicroShieldPct: 0,
    adjacentSplashMult: 0,
    utilityScore: 4,
    tierBonusSummary: '+20% урона по щитам и элите, +12% заряда Овердрайва.',
  },
  shrapnel_bomb: {
    id: 'shrapnel_bomb',
    role: 'damage',
    baseCooldown: 24,
    cooldownStep: 0.7,
    minEffectiveCooldownSec: 8.0,
    laneCoverageWeight: 2.55,
    baseDamage: 96,
    tacticalDmgScale: 16,
    sustainedDamageBase: 52,
    baseDurationSec: 3.5,
    durationStepSec: 0.15,
    maxDurationSec: 4.3,
    controlSecondsValue: 0,
    shieldPct: 0,
    healPct: 0,
    invulnSecWeight: 0,
    dpsBuffBonus: 0,
    overdriveCharge: 10,
    cdRefundSec: 0,
    armorPierce: 0.6,
    bossBonusMult: 0.15,
    eliteShieldBonusMult: 0.15,
    executeThreshold: 0,
    vulnDebuffBonus: 0.15,
    vulnDebuffDuration: 3.5,
    bonusMicroShieldPct: 0,
    adjacentSplashMult: 0.35,
    utilityScore: 6,
    tierBonusSummary: '60% пробития брони + метка уязвимости +15% на 3.5с всем целям.',
  },
  solar_collapse: {
    id: 'solar_collapse',
    role: 'damage',
    baseCooldown: 28,
    cooldownStep: 0.85,
    minEffectiveCooldownSec: 8.0,
    laneCoverageWeight: 2.35,
    baseDamage: 144,
    tacticalDmgScale: 24,
    sustainedDamageBase: 0,
    baseDurationSec: 2.0,
    durationStepSec: 0.1,
    maxDurationSec: 2.5,
    controlSecondsValue: 1.2,
    shieldPct: 0,
    healPct: 0,
    invulnSecWeight: 0,
    dpsBuffBonus: 0,
    overdriveCharge: 14,
    cdRefundSec: 0,
    armorPierce: 0.75,
    bossBonusMult: 0.4,
    eliteShieldBonusMult: 0.15,
    executeThreshold: 0.2,
    vulnDebuffBonus: 0.18,
    vulnDebuffDuration: 3.5,
    bonusMicroShieldPct: 0,
    adjacentSplashMult: 0.45,
    utilityScore: 6,
    tierBonusSummary: '+40% по Боссам/Мини-боссам, 45% сплеш на соседние линии и добивание <20% ОЗ.',
  },

  // ==================== ВЕТКА 2: КОНТРОЛЬ (Т1 115% → Т2a 126% → Т2b 130% → Т5 181%) ====================
  cryo_freeze: {
    id: 'cryo_freeze',
    role: 'hard_control',
    baseCooldown: 21,
    cooldownStep: 0.65,
    minEffectiveCooldownSec: 15.0,
    laneCoverageWeight: 1.45,
    baseDamage: 80,
    tacticalDmgScale: 12,
    sustainedDamageBase: 0,
    baseDurationSec: 3.0,
    durationStepSec: 0.18,
    maxDurationSec: 4.0,
    controlSecondsValue: 3.9,
    shieldPct: 0,
    healPct: 0,
    invulnSecWeight: 0,
    dpsBuffBonus: 0,
    overdriveCharge: 0,
    cdRefundSec: 0,
    armorPierce: 0.15,
    bossBonusMult: 0,
    eliteShieldBonusMult: 0,
    executeThreshold: 0,
    vulnDebuffBonus: 0.12,
    vulnDebuffDuration: 3.0,
    bonusMicroShieldPct: 0,
    adjacentSplashMult: 0,
    utilityScore: 12,
  },
  gravity_well: {
    id: 'gravity_well',
    role: 'hard_control',
    baseCooldown: 22,
    cooldownStep: 0.65,
    minEffectiveCooldownSec: 14.5,
    laneCoverageWeight: 1.6,
    baseDamage: 84,
    tacticalDmgScale: 12,
    sustainedDamageBase: 0,
    baseDurationSec: 4.0,
    durationStepSec: 0.2,
    maxDurationSec: 5.0,
    controlSecondsValue: 3.3,
    shieldPct: 0,
    healPct: 0,
    invulnSecWeight: 0,
    dpsBuffBonus: 0,
    overdriveCharge: 8,
    cdRefundSec: 0,
    armorPierce: 0.2,
    bossBonusMult: 0.05,
    eliteShieldBonusMult: 0,
    executeThreshold: 0,
    vulnDebuffBonus: 0.26,
    vulnDebuffDuration: 4.0,
    bonusMicroShieldPct: 0,
    adjacentSplashMult: 0,
    utilityScore: 14,
  },
  emp_flash: {
    id: 'emp_flash',
    role: 'hard_control',
    baseCooldown: 23,
    cooldownStep: 0.7,
    minEffectiveCooldownSec: 15.0,
    laneCoverageWeight: 2.5,
    baseDamage: 70,
    tacticalDmgScale: 12,
    sustainedDamageBase: 0,
    baseDurationSec: 2.5,
    durationStepSec: 0.15,
    maxDurationSec: 3.4,
    controlSecondsValue: 3.4,
    shieldPct: 0,
    healPct: 0,
    invulnSecWeight: 0,
    dpsBuffBonus: 0,
    overdriveCharge: 8,
    cdRefundSec: 0,
    armorPierce: 0.5,
    bossBonusMult: 0.05,
    eliteShieldBonusMult: 0.15,
    executeThreshold: 0,
    vulnDebuffBonus: 0,
    vulnDebuffDuration: 0,
    bonusMicroShieldPct: 0,
    adjacentSplashMult: 0,
    utilityScore: 22,
  },
  grav_rewind: {
    id: 'grav_rewind',
    role: 'hard_control',
    baseCooldown: 25,
    cooldownStep: 0.75,
    minEffectiveCooldownSec: 15.0,
    laneCoverageWeight: 2.65,
    baseDamage: 78,
    tacticalDmgScale: 13,
    sustainedDamageBase: 0,
    baseDurationSec: 3.2,
    durationStepSec: 0.18,
    maxDurationSec: 4.2,
    controlSecondsValue: 4.2,
    shieldPct: 0,
    healPct: 0,
    invulnSecWeight: 0,
    dpsBuffBonus: 0,
    overdriveCharge: 12,
    cdRefundSec: 0,
    armorPierce: 0.3,
    bossBonusMult: 0.1,
    eliteShieldBonusMult: 0.15,
    executeThreshold: 0,
    vulnDebuffBonus: 0,
    vulnDebuffDuration: 0,
    bonusMicroShieldPct: 0,
    adjacentSplashMult: 0,
    utilityScore: 16,
    tierBonusSummary: 'Грави-удар по всем линиям (+15% по элите) и +12% заряда Овердрайва.',
  },
  time_loop: {
    id: 'time_loop',
    role: 'hard_control',
    baseCooldown: 26,
    cooldownStep: 0.8,
    minEffectiveCooldownSec: 15.5,
    laneCoverageWeight: 2.6,
    baseDamage: 74,
    tacticalDmgScale: 13,
    sustainedDamageBase: 26,
    baseDurationSec: 4.6,
    durationStepSec: 0.2,
    maxDurationSec: 5.8,
    controlSecondsValue: 3.8,
    shieldPct: 0,
    healPct: 0,
    invulnSecWeight: 0,
    dpsBuffBonus: 0,
    overdriveCharge: 10,
    cdRefundSec: 0,
    armorPierce: 0.5,
    bossBonusMult: 0.15,
    eliteShieldBonusMult: 0.15,
    executeThreshold: 0,
    vulnDebuffBonus: 0.16,
    vulnDebuffDuration: 3.5,
    bonusMicroShieldPct: 0,
    adjacentSplashMult: 0,
    utilityScore: 12,
    tierBonusSummary: '50% пробития брони + метка уязвимости +16% на 3.5с всем целям.',
  },
  magnetic_trap: {
    id: 'magnetic_trap',
    role: 'hard_control',
    baseCooldown: 28,
    cooldownStep: 0.85,
    minEffectiveCooldownSec: 16.0,
    laneCoverageWeight: 2.6,
    baseDamage: 56,
    tacticalDmgScale: 12,
    sustainedDamageBase: 92,
    baseDurationSec: 4.8,
    durationStepSec: 0.22,
    maxDurationSec: 6.0,
    controlSecondsValue: 3.7,
    shieldPct: 0,
    healPct: 0,
    invulnSecWeight: 0,
    dpsBuffBonus: 0,
    overdriveCharge: 12,
    cdRefundSec: 0,
    armorPierce: 0.65,
    bossBonusMult: 0.3,
    eliteShieldBonusMult: 0.15,
    executeThreshold: 0,
    vulnDebuffBonus: 0.16,
    vulnDebuffDuration: 3.5,
    bonusMicroShieldPct: 0,
    adjacentSplashMult: 0,
    utilityScore: 10,
    tierBonusSummary: 'Стяжка всех линий, +30% по Боссам/Мини-боссам, 65% пробития и +16% уязвимости.',
  },

  // ==================== ВЕТКА 3: АВТОМАТИЗАЦИЯ (Т1 115% → Т2a 126% → Т2b 130% → Т5 180%) ====================
  sentry_turret: {
    id: 'sentry_turret',
    role: 'automation',
    baseCooldown: 22,
    cooldownStep: 0.65,
    minEffectiveCooldownSec: 8.0,
    laneCoverageWeight: 1.4,
    baseDamage: 0,
    tacticalDmgScale: 0,
    sustainedDamageBase: 215,
    baseDurationSec: 10.0,
    durationStepSec: 0.5,
    maxDurationSec: 12.5,
    controlSecondsValue: 0,
    shieldPct: 0,
    healPct: 0,
    invulnSecWeight: 0,
    dpsBuffBonus: 0,
    overdriveCharge: 0,
    cdRefundSec: 0,
    armorPierce: 0.15,
    bossBonusMult: 0,
    eliteShieldBonusMult: 0,
    executeThreshold: 0,
    vulnDebuffBonus: 0,
    vulnDebuffDuration: 0,
    bonusMicroShieldPct: 0,
    adjacentSplashMult: 0,
    utilityScore: 10,
  },
  interceptor_drone: {
    id: 'interceptor_drone',
    role: 'automation',
    baseCooldown: 24,
    cooldownStep: 0.7,
    minEffectiveCooldownSec: 8.0,
    laneCoverageWeight: 2.1,
    baseDamage: 0,
    tacticalDmgScale: 0,
    sustainedDamageBase: 192,
    baseDurationSec: 9.0,
    durationStepSec: 0.45,
    maxDurationSec: 11.2,
    controlSecondsValue: 0,
    shieldPct: 0,
    healPct: 0,
    invulnSecWeight: 0,
    dpsBuffBonus: 0,
    overdriveCharge: 6,
    cdRefundSec: 0,
    armorPierce: 0.25,
    bossBonusMult: 0.08,
    eliteShieldBonusMult: 0,
    executeThreshold: 0,
    vulnDebuffBonus: 0,
    vulnDebuffDuration: 0,
    bonusMicroShieldPct: 0,
    adjacentSplashMult: 0,
    utilityScore: 20,
  },
  micro_drone_swarm: {
    id: 'micro_drone_swarm',
    role: 'automation',
    baseCooldown: 22,
    cooldownStep: 0.65,
    minEffectiveCooldownSec: 8.0,
    laneCoverageWeight: 2.3,
    baseDamage: 0,
    tacticalDmgScale: 0,
    sustainedDamageBase: 176,
    baseDurationSec: 7.5,
    durationStepSec: 0.35,
    maxDurationSec: 9.2,
    controlSecondsValue: 0,
    shieldPct: 0,
    healPct: 0,
    invulnSecWeight: 0,
    dpsBuffBonus: 0,
    overdriveCharge: 8,
    cdRefundSec: 0,
    armorPierce: 0.25,
    bossBonusMult: 0.08,
    eliteShieldBonusMult: 0,
    executeThreshold: 0,
    vulnDebuffBonus: 0,
    vulnDebuffDuration: 0,
    bonusMicroShieldPct: 0,
    adjacentSplashMult: 0,
    utilityScore: 12,
  },
  laser_satellite: {
    id: 'laser_satellite',
    role: 'automation',
    baseCooldown: 24,
    cooldownStep: 0.7,
    minEffectiveCooldownSec: 8.0,
    laneCoverageWeight: 2.5,
    baseDamage: 42,
    tacticalDmgScale: 10,
    sustainedDamageBase: 126,
    baseDurationSec: 5.0,
    durationStepSec: 0.25,
    maxDurationSec: 6.4,
    controlSecondsValue: 0,
    shieldPct: 0,
    healPct: 0,
    invulnSecWeight: 0,
    dpsBuffBonus: 0,
    overdriveCharge: 12,
    cdRefundSec: 0,
    armorPierce: 0.55,
    bossBonusMult: 0.12,
    eliteShieldBonusMult: 0.2,
    executeThreshold: 0,
    vulnDebuffBonus: 0,
    vulnDebuffDuration: 0,
    bonusMicroShieldPct: 0,
    adjacentSplashMult: 0,
    utilityScore: 8,
    tierBonusSummary: '55% пробития брони, +20% по щитам и +12% заряда Овердрайва.',
  },
  demolition_drone: {
    id: 'demolition_drone',
    role: 'automation',
    baseCooldown: 24,
    cooldownStep: 0.7,
    minEffectiveCooldownSec: 8.0,
    laneCoverageWeight: 2.05,
    baseDamage: 128,
    tacticalDmgScale: 22,
    sustainedDamageBase: 0,
    baseDurationSec: 3.5,
    durationStepSec: 0.15,
    maxDurationSec: 4.3,
    controlSecondsValue: 0.8,
    shieldPct: 0,
    healPct: 0,
    invulnSecWeight: 0,
    dpsBuffBonus: 0,
    overdriveCharge: 12,
    cdRefundSec: 0,
    armorPierce: 0.8,
    bossBonusMult: 0.2,
    eliteShieldBonusMult: 0.2,
    executeThreshold: 0,
    vulnDebuffBonus: 0.18,
    vulnDebuffDuration: 3.5,
    bonusMicroShieldPct: 0,
    adjacentSplashMult: 0.4,
    utilityScore: 8,
    tierBonusSummary: '80% пробития брони, +18% уязвимости на 3.5с и осколочный сплеш по соседней линии.',
  },
  auto_repair_drone: {
    id: 'auto_repair_drone',
    role: 'automation',
    baseCooldown: 28,
    cooldownStep: 0.85,
    minEffectiveCooldownSec: 12.0,
    laneCoverageWeight: 2.35,
    baseDamage: 0,
    tacticalDmgScale: 10,
    sustainedDamageBase: 174,
    baseDurationSec: 8.0,
    durationStepSec: 0.4,
    maxDurationSec: 10.0,
    controlSecondsValue: 0,
    shieldPct: 0.2,
    healPct: 0.27,
    invulnSecWeight: 0,
    dpsBuffBonus: 0,
    overdriveCharge: 14,
    cdRefundSec: 0,
    armorPierce: 0.5,
    bossBonusMult: 0.25,
    eliteShieldBonusMult: 0.15,
    executeThreshold: 0,
    vulnDebuffBonus: 0,
    vulnDebuffDuration: 0,
    bonusMicroShieldPct: 0.1,
    adjacentSplashMult: 0,
    utilityScore: 36,
    tierBonusSummary: 'ПВО-перехват снарядов с ответным залпом (+25% по Боссам) + мгновенный щит +10%.',
  },

  // ==================== ВЕТКА 4: ОБОРОНА (Т1 114% → Т5 182%) ====================
  kinetic_barrier: {
    id: 'kinetic_barrier',
    role: 'defense_shield',
    baseCooldown: 22,
    cooldownStep: 0.65,
    minEffectiveCooldownSec: 13.0,
    laneCoverageWeight: 1.55,
    baseDamage: 48,
    tacticalDmgScale: 8,
    sustainedDamageBase: 0,
    baseDurationSec: 4.0,
    durationStepSec: 0.2,
    maxDurationSec: 5.0,
    controlSecondsValue: 2.6,
    shieldPct: 0.36,
    healPct: 0,
    invulnSecWeight: 0,
    dpsBuffBonus: 0,
    overdriveCharge: 8,
    cdRefundSec: 0,
    armorPierce: 0,
    bossBonusMult: 0,
    eliteShieldBonusMult: 0,
    executeThreshold: 0,
    vulnDebuffBonus: 0,
    vulnDebuffDuration: 0,
    bonusMicroShieldPct: 0,
    adjacentSplashMult: 0,
    utilityScore: 14,
  },
  reflective_dome: {
    id: 'reflective_dome',
    role: 'defense_invuln',
    baseCooldown: 27,
    cooldownStep: 0.8,
    minEffectiveCooldownSec: 14.0,
    laneCoverageWeight: 2.25,
    baseDamage: 0,
    tacticalDmgScale: 8,
    sustainedDamageBase: 122,
    baseDurationSec: 3.8,
    durationStepSec: 0.18,
    maxDurationSec: 4.7,
    controlSecondsValue: 0,
    shieldPct: 0.19,
    healPct: 0,
    invulnSecWeight: 2.68,
    dpsBuffBonus: 0,
    overdriveCharge: 10,
    cdRefundSec: 0,
    armorPierce: 0.35,
    bossBonusMult: 0.1,
    eliteShieldBonusMult: 0,
    executeThreshold: 0,
    vulnDebuffBonus: 0,
    vulnDebuffDuration: 0,
    bonusMicroShieldPct: 0,
    adjacentSplashMult: 0,
    utilityScore: 14,
  },
  emergency_reset: {
    id: 'emergency_reset',
    role: 'defense_shield',
    baseCooldown: 27,
    cooldownStep: 0.8,
    minEffectiveCooldownSec: 14.0,
    laneCoverageWeight: 2.35,
    baseDamage: 62,
    tacticalDmgScale: 10,
    sustainedDamageBase: 0,
    baseDurationSec: 0,
    durationStepSec: 0,
    maxDurationSec: 0,
    controlSecondsValue: 1.8,
    shieldPct: 0.1,
    healPct: 0.2,
    invulnSecWeight: 0,
    dpsBuffBonus: 0,
    overdriveCharge: 26,
    cdRefundSec: 5.8,
    armorPierce: 0.25,
    bossBonusMult: 0,
    eliteShieldBonusMult: 0.15,
    executeThreshold: 0,
    vulnDebuffBonus: 0,
    vulnDebuffDuration: 0,
    bonusMicroShieldPct: 0,
    adjacentSplashMult: 0,
    utilityScore: 14,
    tierBonusSummary: 'Отталкивающий импульсный удар (+15% по элите) и +26% заряда Овердрайва.',
  },
  energy_absorption: {
    id: 'energy_absorption',
    role: 'defense_invuln',
    baseCooldown: 28,
    cooldownStep: 0.85,
    minEffectiveCooldownSec: 14.5,
    laneCoverageWeight: 2.4,
    baseDamage: 0,
    tacticalDmgScale: 0,
    sustainedDamageBase: 76,
    baseDurationSec: 4.2,
    durationStepSec: 0.2,
    maxDurationSec: 5.2,
    controlSecondsValue: 0,
    shieldPct: 0.42,
    healPct: 0.08,
    invulnSecWeight: 2.6,
    dpsBuffBonus: 0.16,
    overdriveCharge: 40,
    cdRefundSec: 0,
    armorPierce: 0,
    bossBonusMult: 0,
    eliteShieldBonusMult: 0,
    executeThreshold: 0,
    vulnDebuffBonus: 0.15,
    vulnDebuffDuration: 3.0,
    bonusMicroShieldPct: 0.06,
    adjacentSplashMult: 0,
    utilityScore: 18,
    tierBonusSummary: 'Микро-щит Бастиону +6% ОЗ и метка уязвимости +15% на 3с атакующим врагам.',
  },
  indestructibility: {
    id: 'indestructibility',
    role: 'defense_invuln',
    baseCooldown: 34,
    cooldownStep: 1.0,
    minEffectiveCooldownSec: 15.0,
    laneCoverageWeight: 2.55,
    baseDamage: 102,
    tacticalDmgScale: 15,
    sustainedDamageBase: 0,
    baseDurationSec: 3.2,
    durationStepSec: 0.18,
    maxDurationSec: 4.1,
    controlSecondsValue: 0.9,
    shieldPct: 0.12,
    healPct: 0.15,
    invulnSecWeight: 4.35,
    dpsBuffBonus: 0.46,
    overdriveCharge: 18,
    cdRefundSec: 0,
    armorPierce: 0.55,
    bossBonusMult: 0.3,
    eliteShieldBonusMult: 0.15,
    executeThreshold: 0,
    vulnDebuffBonus: 0,
    vulnDebuffDuration: 0,
    bonusMicroShieldPct: 0.08,
    adjacentSplashMult: 0,
    utilityScore: 16,
    tierBonusSummary: 'Ударная волна по всем линиям (+30% по Боссам) и бонусный микро-щит +8% ОЗ.',
  },

  // ==================== ВЕТКА 5: РАЗГОН (Т1 115% → Т2a 126% → Т2b 130% → Т5 182%) ====================
  twin_barrel: {
    id: 'twin_barrel',
    role: 'overclock',
    baseCooldown: 20,
    cooldownStep: 0.6,
    minEffectiveCooldownSec: 8.0,
    laneCoverageWeight: 1.65,
    baseDamage: 0,
    tacticalDmgScale: 0,
    sustainedDamageBase: 0,
    baseDurationSec: 6.2,
    durationStepSec: 0.3,
    maxDurationSec: 7.7,
    controlSecondsValue: 0,
    shieldPct: 0,
    healPct: 0,
    invulnSecWeight: 0,
    dpsBuffBonus: 1.12,
    overdriveCharge: 10,
    cdRefundSec: 0,
    armorPierce: 0,
    bossBonusMult: 0,
    eliteShieldBonusMult: 0,
    executeThreshold: 0,
    vulnDebuffBonus: 0,
    vulnDebuffDuration: 0,
    bonusMicroShieldPct: 0,
    adjacentSplashMult: 0,
    utilityScore: 10,
  },
  headhunter: {
    id: 'headhunter',
    role: 'overclock',
    baseCooldown: 22,
    cooldownStep: 0.65,
    minEffectiveCooldownSec: 8.0,
    laneCoverageWeight: 1.65,
    baseDamage: 0,
    tacticalDmgScale: 0,
    sustainedDamageBase: 0,
    baseDurationSec: 7.0,
    durationStepSec: 0.35,
    maxDurationSec: 8.8,
    controlSecondsValue: 0,
    shieldPct: 0,
    healPct: 0,
    invulnSecWeight: 0,
    dpsBuffBonus: 1.02,
    overdriveCharge: 12,
    cdRefundSec: 0,
    armorPierce: 0.25,
    bossBonusMult: 0.28,
    eliteShieldBonusMult: 0.25,
    executeThreshold: 0,
    vulnDebuffBonus: 0,
    vulnDebuffDuration: 0,
    bonusMicroShieldPct: 0,
    adjacentSplashMult: 0,
    utilityScore: 12,
  },
  core_overcharge: {
    id: 'core_overcharge',
    role: 'overclock',
    baseCooldown: 24,
    cooldownStep: 0.7,
    minEffectiveCooldownSec: 8.0,
    laneCoverageWeight: 1.95,
    baseDamage: 0,
    tacticalDmgScale: 0,
    sustainedDamageBase: 0,
    baseDurationSec: 5.8,
    durationStepSec: 0.3,
    maxDurationSec: 7.3,
    controlSecondsValue: 0,
    shieldPct: 0,
    healPct: 0,
    invulnSecWeight: 0,
    dpsBuffBonus: 1.28,
    overdriveCharge: 40,
    cdRefundSec: 0,
    armorPierce: 0.35,
    bossBonusMult: 0.12,
    eliteShieldBonusMult: 0,
    executeThreshold: 0,
    vulnDebuffBonus: 0,
    vulnDebuffDuration: 0,
    bonusMicroShieldPct: 0,
    adjacentSplashMult: 0,
    utilityScore: 16,
  },
  chain_resonance: {
    id: 'chain_resonance',
    role: 'overclock',
    baseCooldown: 23,
    cooldownStep: 0.7,
    minEffectiveCooldownSec: 8.0,
    laneCoverageWeight: 2.45,
    baseDamage: 0,
    tacticalDmgScale: 0,
    sustainedDamageBase: 0,
    baseDurationSec: 6.7,
    durationStepSec: 0.32,
    maxDurationSec: 8.2,
    controlSecondsValue: 0,
    shieldPct: 0,
    healPct: 0,
    invulnSecWeight: 0,
    dpsBuffBonus: 1.16,
    overdriveCharge: 14,
    cdRefundSec: 0,
    armorPierce: 0.3,
    bossBonusMult: 0.12,
    eliteShieldBonusMult: 0.18,
    executeThreshold: 0,
    vulnDebuffBonus: 0,
    vulnDebuffDuration: 0,
    bonusMicroShieldPct: 0,
    adjacentSplashMult: 0,
    utilityScore: 14,
    tierBonusSummary: '+18% урона по щитам/броне во время рикошета и +14% заряда Овердрайва.',
  },
  instant_intercept: {
    id: 'instant_intercept',
    role: 'overclock',
    baseCooldown: 25,
    cooldownStep: 0.75,
    minEffectiveCooldownSec: 8.0,
    laneCoverageWeight: 2.35,
    baseDamage: 48,
    tacticalDmgScale: 8,
    sustainedDamageBase: 0,
    baseDurationSec: 6.5,
    durationStepSec: 0.32,
    maxDurationSec: 8.0,
    controlSecondsValue: 0,
    shieldPct: 0,
    healPct: 0,
    invulnSecWeight: 0,
    dpsBuffBonus: 1.0,
    overdriveCharge: 14,
    cdRefundSec: 0,
    armorPierce: 0.6,
    bossBonusMult: 0.18,
    eliteShieldBonusMult: 0.15,
    executeThreshold: 0,
    vulnDebuffBonus: 0.15,
    vulnDebuffDuration: 3.0,
    bonusMicroShieldPct: 0,
    adjacentSplashMult: 0,
    utilityScore: 12,
    tierBonusSummary: '60% пробития брони выстрелами Перехвата + метка уязвимости +15% на 3с.',
  },
  reactor_overdrive: {
    id: 'reactor_overdrive',
    role: 'overclock',
    baseCooldown: 30,
    cooldownStep: 0.9,
    minEffectiveCooldownSec: 10.0,
    laneCoverageWeight: 2.55,
    baseDamage: 84,
    tacticalDmgScale: 13,
    sustainedDamageBase: 0,
    baseDurationSec: 5.2,
    durationStepSec: 0.28,
    maxDurationSec: 6.6,
    controlSecondsValue: 0,
    shieldPct: 0,
    healPct: 0,
    invulnSecWeight: 0,
    dpsBuffBonus: 1.04,
    overdriveCharge: 35,
    cdRefundSec: 5.5,
    armorPierce: 0.5,
    bossBonusMult: 0.3,
    eliteShieldBonusMult: 0.15,
    executeThreshold: 0,
    vulnDebuffBonus: 0,
    vulnDebuffDuration: 0,
    bonusMicroShieldPct: 0,
    adjacentSplashMult: 0,
    utilityScore: 20,
    tierBonusSummary: '+30% урона по Боссам/Мини-боссам, -5.5с КД союзных навыков и импульс по всем линиям.',
  },

  // ==================== ВЕТКА 6: ТАКТИКА И ВЗЛОМ (Т1 116% → Т5 177%) ====================
  vulnerability_mark: {
    id: 'vulnerability_mark',
    role: 'tactics',
    baseCooldown: 19,
    cooldownStep: 0.55,
    minEffectiveCooldownSec: 8.0,
    laneCoverageWeight: 1.65,
    baseDamage: 44,
    tacticalDmgScale: 8,
    sustainedDamageBase: 0,
    baseDurationSec: 5.8,
    durationStepSec: 0.25,
    maxDurationSec: 7.0,
    controlSecondsValue: 0,
    shieldPct: 0,
    healPct: 0,
    invulnSecWeight: 0,
    dpsBuffBonus: 0.22,
    overdriveCharge: 8,
    cdRefundSec: 0,
    armorPierce: 0.2,
    bossBonusMult: 0.08,
    eliteShieldBonusMult: 0,
    executeThreshold: 0,
    vulnDebuffBonus: 0.4,
    vulnDebuffDuration: 5.8,
    bonusMicroShieldPct: 0,
    adjacentSplashMult: 0,
    utilityScore: 10,
  },
  swarm_hack: {
    id: 'swarm_hack',
    role: 'tactics',
    baseCooldown: 23,
    cooldownStep: 0.7,
    minEffectiveCooldownSec: 8.0,
    laneCoverageWeight: 2.1,
    baseDamage: 84,
    tacticalDmgScale: 15,
    sustainedDamageBase: 0,
    baseDurationSec: 4.5,
    durationStepSec: 0.2,
    maxDurationSec: 5.6,
    controlSecondsValue: 1.8,
    shieldPct: 0,
    healPct: 0,
    invulnSecWeight: 0,
    dpsBuffBonus: 0,
    overdriveCharge: 8,
    cdRefundSec: 0,
    armorPierce: 0.3,
    bossBonusMult: 0.08,
    eliteShieldBonusMult: 0,
    executeThreshold: 0,
    vulnDebuffBonus: 0.3,
    vulnDebuffDuration: 4.5,
    bonusMicroShieldPct: 0,
    adjacentSplashMult: 0,
    utilityScore: 18,
  },
  gold_impulse: {
    id: 'gold_impulse',
    role: 'tactics',
    baseCooldown: 24,
    cooldownStep: 0.7,
    minEffectiveCooldownSec: 8.0,
    laneCoverageWeight: 2.45,
    baseDamage: 84,
    tacticalDmgScale: 13,
    sustainedDamageBase: 0,
    baseDurationSec: 6.5,
    durationStepSec: 0.35,
    maxDurationSec: 8.4,
    controlSecondsValue: 0.9,
    shieldPct: 0,
    healPct: 0,
    invulnSecWeight: 0,
    dpsBuffBonus: 0.22,
    overdriveCharge: 14,
    cdRefundSec: 0,
    armorPierce: 0.25,
    bossBonusMult: 0.1,
    eliteShieldBonusMult: 0.15,
    executeThreshold: 0,
    vulnDebuffBonus: 0,
    vulnDebuffDuration: 0,
    bonusMicroShieldPct: 0,
    adjacentSplashMult: 0,
    utilityScore: 64,
    tierBonusSummary: '+15% по элите, лёгкий отброс врагов и +14% заряда Овердрайва.',
  },
  crystal_detonation: {
    id: 'crystal_detonation',
    role: 'tactics',
    baseCooldown: 24,
    cooldownStep: 0.7,
    minEffectiveCooldownSec: 8.0,
    laneCoverageWeight: 2.5,
    baseDamage: 108,
    tacticalDmgScale: 20,
    sustainedDamageBase: 0,
    baseDurationSec: 3.5,
    durationStepSec: 0.15,
    maxDurationSec: 4.3,
    controlSecondsValue: 0.6,
    shieldPct: 0,
    healPct: 0,
    invulnSecWeight: 0,
    dpsBuffBonus: 0,
    overdriveCharge: 14,
    cdRefundSec: 0,
    armorPierce: 0.75,
    bossBonusMult: 0.18,
    eliteShieldBonusMult: 0.15,
    executeThreshold: 0,
    vulnDebuffBonus: 0.18,
    vulnDebuffDuration: 3.5,
    bonusMicroShieldPct: 0,
    adjacentSplashMult: 0.35,
    utilityScore: 36,
    tierBonusSummary: '75% пробития брони, +18% уязвимости на 3.5с и резервный центр-взрыв, если объектов нет.',
  },
  acid_field: {
    id: 'acid_field',
    role: 'tactics',
    baseCooldown: 26,
    cooldownStep: 0.8,
    minEffectiveCooldownSec: 8.0,
    laneCoverageWeight: 2.65,
    baseDamage: 40,
    tacticalDmgScale: 8,
    sustainedDamageBase: 114,
    baseDurationSec: 6.5,
    durationStepSec: 0.32,
    maxDurationSec: 8.2,
    controlSecondsValue: 0.6,
    shieldPct: 0,
    healPct: 0,
    invulnSecWeight: 0,
    dpsBuffBonus: 0,
    overdriveCharge: 12,
    cdRefundSec: 0,
    armorPierce: 1.0,
    bossBonusMult: 0.35,
    eliteShieldBonusMult: 0.2,
    executeThreshold: 0.18,
    vulnDebuffBonus: 0.18,
    vulnDebuffDuration: 3.5,
    bonusMicroShieldPct: 0,
    adjacentSplashMult: 0,
    utilityScore: 10,
    tierBonusSummary: '100% плавление брони, +35% по Боссам/Мини-боссам и добивание <18% ОЗ.',
  },

  // ==================== ВЕТКА 7: КВАНТОВЫЙ СИНТЕЗ — ТИР VI (195% → 200% → 205% → 210% → 215%) ====================
  quantum_singularity: {
    id: 'quantum_singularity',
    role: 'hard_control',
    baseCooldown: 30,
    cooldownStep: 0.9,
    minEffectiveCooldownSec: 15.5,
    laneCoverageWeight: 2.7,
    baseDamage: 128,
    tacticalDmgScale: 22,
    sustainedDamageBase: 0,
    baseDurationSec: 4.6,
    durationStepSec: 0.2,
    maxDurationSec: 5.6,
    controlSecondsValue: 3.4,
    shieldPct: 0,
    healPct: 0,
    invulnSecWeight: 0,
    dpsBuffBonus: 0,
    overdriveCharge: 16,
    cdRefundSec: 0,
    armorPierce: 1.0,
    bossBonusMult: 0.3,
    eliteShieldBonusMult: 0.2,
    executeThreshold: 0.16,
    vulnDebuffBonus: 0.28,
    vulnDebuffDuration: 4.5,
    bonusMicroShieldPct: 0,
    adjacentSplashMult: 0,
    utilityScore: 16,
    tierBonusSummary: 'Квантовая стяжка всех линий, 100% пробитие, +30% по Боссам и добивание <16% ОЗ.',
  },
  chrono_inversion: {
    id: 'chrono_inversion',
    role: 'hard_control',
    baseCooldown: 32,
    cooldownStep: 0.95,
    minEffectiveCooldownSec: 16.0,
    laneCoverageWeight: 2.75,
    baseDamage: 100,
    tacticalDmgScale: 16,
    sustainedDamageBase: 0,
    baseDurationSec: 3.0,
    durationStepSec: 0.15,
    maxDurationSec: 3.8,
    controlSecondsValue: 4.0,
    shieldPct: 0.16,
    healPct: 0.14,
    invulnSecWeight: 0,
    dpsBuffBonus: 0,
    overdriveCharge: 18,
    cdRefundSec: 4.5,
    armorPierce: 0.85,
    bossBonusMult: 0.3,
    eliteShieldBonusMult: 0.2,
    executeThreshold: 0,
    vulnDebuffBonus: 0.18,
    vulnDebuffDuration: 3.5,
    bonusMicroShieldPct: 0.06,
    adjacentSplashMult: 0,
    utilityScore: 26,
    tierBonusSummary: 'Очистка снарядов, откат КД союзных навыков, ремонт +14% и хроно-удар (+30% по Боссам).',
  },
  photon_cataclysm: {
    id: 'photon_cataclysm',
    role: 'damage',
    baseCooldown: 31,
    cooldownStep: 0.95,
    minEffectiveCooldownSec: 9.0,
    laneCoverageWeight: 2.85,
    baseDamage: 180,
    tacticalDmgScale: 30,
    sustainedDamageBase: 0,
    baseDurationSec: 0.72,
    durationStepSec: 0,
    maxDurationSec: 0.72,
    controlSecondsValue: 0.5,
    shieldPct: 0,
    healPct: 0,
    invulnSecWeight: 0,
    dpsBuffBonus: 0,
    overdriveCharge: 18,
    cdRefundSec: 0,
    armorPierce: 1.0,
    bossBonusMult: 0.35,
    eliteShieldBonusMult: 0.25,
    executeThreshold: 0.22,
    vulnDebuffBonus: 0.2,
    vulnDebuffDuration: 3.5,
    bonusMicroShieldPct: 0,
    adjacentSplashMult: 0,
    utilityScore: 14,
    tierBonusSummary: 'Синхронные лучи по всем линиям, 100% пробитие, +35% по Боссам и добивание <22% ОЗ.',
  },
  aegis_protocol: {
    id: 'aegis_protocol',
    role: 'defense_invuln',
    baseCooldown: 36,
    cooldownStep: 1.1,
    minEffectiveCooldownSec: 16.0,
    laneCoverageWeight: 2.65,
    baseDamage: 52,
    tacticalDmgScale: 10,
    sustainedDamageBase: 118,
    baseDurationSec: 3.8,
    durationStepSec: 0.2,
    maxDurationSec: 4.8,
    controlSecondsValue: 0,
    shieldPct: 0.36,
    healPct: 0.14,
    invulnSecWeight: 4.25,
    dpsBuffBonus: 0.15,
    overdriveCharge: 16,
    cdRefundSec: 0,
    armorPierce: 1.0,
    bossBonusMult: 0.35,
    eliteShieldBonusMult: 0.2,
    executeThreshold: 0,
    vulnDebuffBonus: 0.14,
    vulnDebuffDuration: 3.0,
    bonusMicroShieldPct: 0.08,
    adjacentSplashMult: 0,
    utilityScore: 18,
    tierBonusSummary: 'Неуязвимость (до 30% времени боя), цепные молнии каждые 0.65с (+35% по Боссам) и щит.',
  },
  omega_resonance: {
    id: 'omega_resonance',
    role: 'overclock',
    baseCooldown: 35,
    cooldownStep: 1.05,
    minEffectiveCooldownSec: 10.0,
    laneCoverageWeight: 2.8,
    baseDamage: 115,
    tacticalDmgScale: 22,
    sustainedDamageBase: 0,
    baseDurationSec: 5.5,
    durationStepSec: 0.28,
    maxDurationSec: 6.9,
    controlSecondsValue: 0.6,
    shieldPct: 0,
    healPct: 0,
    invulnSecWeight: 0,
    dpsBuffBonus: 1.02,
    overdriveCharge: 34,
    cdRefundSec: 2.5,
    armorPierce: 1.0,
    bossBonusMult: 0.4,
    eliteShieldBonusMult: 0.25,
    executeThreshold: 0.2,
    vulnDebuffBonus: 0.16,
    vulnDebuffDuration: 3.5,
    bonusMicroShieldPct: 0,
    adjacentSplashMult: 0,
    utilityScore: 20,
    tierBonusSummary: 'Овердрайв + Двойной ствол + Перехват, ударная волна (+40% по Боссам) и добивание <20% ОЗ.',
  },
};

export function getSkillCombatProfile(skillId: SkillId): SkillCombatProfile {
  return SKILL_COMBAT_PROFILES[skillId] || SKILL_COMBAT_PROFILES.pulse_wave;
}

export function getSkillMinCooldownFloor(skillId: SkillId): number {
  return getSkillCombatProfile(skillId).minEffectiveCooldownSec;
}

export function isHardControlSkill(skillId: SkillId): boolean {
  return getSkillCombatProfile(skillId).role === 'hard_control';
}

export function isDefensiveInvulnSkill(skillId: SkillId): boolean {
  return getSkillCombatProfile(skillId).role === 'defense_invuln';
}

/**
 * Computes raw Lv 1 effectiveness value per cast directly from real combat parameters.
 * Scales uniformly with `getSkillEffectLevelMult(level)` so Lv 1 -> Lv 5 gives +9–10%/lv
 * (×1.36–1.40 total at Lv 5 including moderate CD reduction).
 */
function computeBaseSkillValueLv1(profile: SkillCombatProfile): number {
  const armorFactor = 1 + profile.armorPierce * 0.22;
  const bossFactor = 1 + profile.bossBonusMult * 0.42 + profile.eliteShieldBonusMult * 0.26;
  const splashFactor = 1 + profile.adjacentSplashMult * 0.32;

  const directDmgVal =
    profile.baseDamage *
    (0.65 + profile.laneCoverageWeight * 0.48) *
    armorFactor *
    bossFactor *
    splashFactor;

  const sustainedDmgVal =
    profile.sustainedDamageBase *
    (0.65 + profile.laneCoverageWeight * 0.34) *
    armorFactor *
    bossFactor;

  const controlVal =
    profile.controlSecondsValue * (18 + profile.laneCoverageWeight * 7.5);

  const defenseVal =
    profile.shieldPct * 240 +
    profile.healPct * 310 +
    profile.bonusMicroShieldPct * 220 +
    profile.invulnSecWeight * 36;

  const buffVal =
    profile.dpsBuffBonus *
    Math.max(4.0, profile.baseDurationSec) *
    28 *
    (0.72 + profile.laneCoverageWeight * 0.24) *
    bossFactor;

  const vulnVal =
    profile.vulnDebuffBonus *
    Math.max(2.5, profile.vulnDebuffDuration) *
    (24 + profile.laneCoverageWeight * 10);

  const resourceSynergyVal =
    profile.overdriveCharge * 1.45 +
    profile.cdRefundSec * 14 +
    profile.executeThreshold * 140 +
    profile.utilityScore;

  return (
    directDmgVal +
    sustainedDmgVal +
    controlVal +
    defenseVal +
    buffVal +
    vulnVal +
    resourceSynergyVal
  );
}

function computeRawSkillValue(profile: SkillCombatProfile, level: number): number {
  return computeBaseSkillValueLv1(profile) * getSkillEffectLevelMult(level);
}

// Reference 100% baseline: Tier 0 starter `pulse_wave` at Level 1
const BASELINE_PULSE_WAVE_VPS =
  computeRawSkillValue(SKILL_COMBAT_PROFILES.pulse_wave, 1) /
  getSkillCooldownFromProfile(SKILL_COMBAT_PROFILES.pulse_wave, 1);

export interface SkillPowerRating {
  skillId: SkillId;
  level: number;
  cooldownSec: number;
  minEffectiveCooldownSec: number;
  powerPct: number;
  lv1PowerPct: number;
  lv5PowerPct: number;
  rawValuePerSec: number;
  /** Peak defensive/invulnerability/control uptime % under worst-case CD reduction (strictly <= 40%) */
  peakUptimePct: number;
}

/**
 * Single source of truth for Skill Power Index (`Мощь %`).
 * Evaluates real combat effectiveness per second of cooldown (`effectiveness / CD`),
 * normalized so Tier 0 starter `Импульсная волна` (Ур. 1) = 100%.
 */
export function computeSkillPowerRating(skillId: SkillId, level = 1): SkillPowerRating {
  const profile = getSkillCombatProfile(skillId);
  const clampedLv = Math.max(1, Math.min(7, Math.floor(level || 1)));

  const cdAtLv = getSkillCooldownFromProfile(profile, clampedLv);
  const vpsAtLv = computeRawSkillValue(profile, clampedLv) / cdAtLv;
  const powerPct = Math.max(100, Math.round((vpsAtLv / BASELINE_PULSE_WAVE_VPS) * 100));

  const cdLv1 = getSkillCooldownFromProfile(profile, 1);
  const lv1PowerPct = Math.max(
    100,
    Math.round((computeRawSkillValue(profile, 1) / cdLv1 / BASELINE_PULSE_WAVE_VPS) * 100)
  );

  const cdLv5 = getSkillCooldownFromProfile(profile, 5);
  const lv5PowerPct = Math.max(
    100,
    Math.round((computeRawSkillValue(profile, 5) / cdLv5 / BASELINE_PULSE_WAVE_VPS) * 100)
  );

  const lv7Cd = getSkillCooldownFromProfile(profile, 7);
  const minPossibleCd = Math.max(profile.minEffectiveCooldownSec, Number((lv7Cd * 0.62).toFixed(1)));
  const maxDur = getSkillDurationForLevel(profile, 7);
  const isUptimeTracked =
    profile.role === 'defense_invuln' || profile.role === 'hard_control';
  const peakUptimePct =
    isUptimeTracked && maxDur > 0 ? Math.round((maxDur / minPossibleCd) * 100) : 0;

  return {
    skillId,
    level: clampedLv,
    cooldownSec: cdAtLv,
    minEffectiveCooldownSec: profile.minEffectiveCooldownSec,
    powerPct,
    lv1PowerPct,
    lv5PowerPct,
    rawValuePerSec: Number(vpsAtLv.toFixed(2)),
    peakUptimePct,
  };
}

export interface SkillInspectorNumberRow {
  label: string;
  current: string;
  next?: string;
}

/**
 * Returns real, concrete numbers at the current and next level for the Lab Inspector drawer.
 */
export function getSkillInspectorNumbers(
  def: SkillDef,
  level: number
): SkillInspectorNumberRow[] {
  const profile = getSkillCombatProfile(def.id);
  const lv = Math.max(1, Math.min(def.maxLevel, Math.floor(level || 1)));
  const isMax = lv >= def.maxLevel;
  const nextLv = Math.min(def.maxLevel, lv + 1);
  const effNow = getSkillEffectLevelMult(lv);
  const effNext = getSkillEffectLevelMult(nextLv);
  const rows: SkillInspectorNumberRow[] = [];

  const cdNow = getSkillCooldownFromProfile(profile, lv);
  const cdNext = getSkillCooldownFromProfile(profile, nextLv);
  rows.push({
    label: 'Перезарядка',
    current: `${cdNow}с`,
    next: !isMax && cdNext !== cdNow ? `${cdNext}с` : undefined,
  });

  if (profile.baseDamage > 0) {
    const dmgNow = Math.round(profile.baseDamage * effNow);
    const dmgNext = Math.round(profile.baseDamage * effNext);
    rows.push({
      label: 'Базовый урон',
      current: `${dmgNow}`,
      next: !isMax && dmgNext !== dmgNow ? `${dmgNext}` : undefined,
    });
  }

  if (profile.sustainedDamageBase > 0) {
    const dotNow = Math.round(profile.sustainedDamageBase * effNow);
    const dotNext = Math.round(profile.sustainedDamageBase * effNext);
    rows.push({
      label: profile.role === 'automation' ? 'Урон дрона/турели' : 'Сумм. урон эффекта',
      current: `~${dotNow}`,
      next: !isMax && dotNext !== dotNow ? `~${dotNext}` : undefined,
    });
  }

  if (profile.baseDurationSec >= 1.2) {
    const durNow = getSkillDurationForLevel(profile, lv);
    const durNext = getSkillDurationForLevel(profile, nextLv);
    rows.push({
      label: 'Длительность',
      current: `${durNow}с`,
      next: !isMax && durNext !== durNow ? `${durNext}с` : undefined,
    });
  }

  if (profile.shieldPct > 0) {
    const sNow = Math.round(profile.shieldPct * effNow * 100);
    const sNext = Math.round(profile.shieldPct * effNext * 100);
    rows.push({
      label: 'Щит Бастиона',
      current: `+${sNow}% ОЗ`,
      next: !isMax && sNext !== sNow ? `+${sNext}%` : undefined,
    });
  }

  if (profile.healPct > 0) {
    const hNow = Math.round(profile.healPct * effNow * 100);
    const hNext = Math.round(profile.healPct * effNext * 100);
    rows.push({
      label: 'Ремонт ОЗ',
      current: `+${hNow}%`,
      next: !isMax && hNext !== hNow ? `+${hNext}%` : undefined,
    });
  }

  if (profile.vulnDebuffBonus > 0) {
    const vNow = Math.round(profile.vulnDebuffBonus * effNow * 100);
    const vNext = Math.round(profile.vulnDebuffBonus * effNext * 100);
    rows.push({
      label: 'Уязвимость врагов',
      current: `+${vNow}%`,
      next: !isMax && vNext !== vNow ? `+${vNext}%` : undefined,
    });
  }

  if (profile.overdriveCharge > 0) {
    const odNow = Math.round(profile.overdriveCharge * effNow);
    const odNext = Math.round(profile.overdriveCharge * effNext);
    rows.push({
      label: 'Заряд Овердрайва',
      current: `+${odNow}%`,
      next: !isMax && odNext !== odNow ? `+${odNext}%` : undefined,
    });
  }

  if (profile.armorPierce >= 0.5) {
    rows.push({
      label: 'Пробитие брони',
      current: `${Math.round(profile.armorPierce * 100)}%`,
    });
  }

  if (profile.cdRefundSec > 0) {
    const refNow = Number((profile.cdRefundSec * effNow).toFixed(1));
    const refNext = Number((profile.cdRefundSec * effNext).toFixed(1));
    rows.push({
      label: 'Ускорение отката',
      current: `−${refNow}с`,
      next: !isMax && refNext !== refNow ? `−${refNext}с` : undefined,
    });
  }

  if (profile.eliteShieldBonusMult >= 0.15) {
    rows.push({
      label: 'По элите и щитам',
      current: `+${Math.round(profile.eliteShieldBonusMult * 100)}%`,
    });
  }

  if (profile.bossBonusMult >= 0.2) {
    rows.push({
      label: 'Урон по Боссам',
      current: `+${Math.round(profile.bossBonusMult * 100)}%`,
    });
  }

  return rows;
}

/**
 * Helper to find the previous skill in the same branch (ordered by tier, then synthesis cost)
 * so UI cards can display "+14% к предыдущему".
 */
export function getPreviousBranchSkill(
  catalog: SkillDef[],
  skill: SkillDef
): SkillDef | null {
  const branchOrdered = catalog
    .filter((s) => s.branch === skill.branch)
    .sort((a, b) => {
      if (a.tier !== b.tier) return a.tier - b.tier;
      const costA = (a.synthesis?.alloyCost ?? 0) + (a.synthesis?.techDataCost ?? 0);
      const costB = (b.synthesis?.alloyCost ?? 0) + (b.synthesis?.techDataCost ?? 0);
      return costA - costB;
    });
  const idx = branchOrdered.findIndex((s) => s.id === skill.id);
  return idx > 0 ? branchOrdered[idx - 1] : null;
}

export const SKILL_BRANCH_ORDER: SkillBranch[] = [
  'assault',
  'control',
  'automation',
  'defense',
  'overclock',
  'tactics',
  'quantum',
];
