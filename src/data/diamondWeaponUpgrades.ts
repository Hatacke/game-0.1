import { WeaponDef, WeaponId } from '../types/game';
import { getTheoreticalMaxStorageCapsForHq } from './baseHqProgression';

export const DIAMOND_WEAPON_MAX_LEVEL = 5;

export type DiamondWeaponId =
  | 'star_annihilator'
  | 'tesla_storm_mk4'
  | 'eclipse_prism'
  | 'cryo_reaper'
  | 'quantum_devastator';

export const DIAMOND_WEAPON_IDS: readonly DiamondWeaponId[] = [
  'star_annihilator',
  'tesla_storm_mk4',
  'eclipse_prism',
  'cryo_reaper',
  'quantum_devastator',
] as const;

const DIAMOND_WEAPON_SET: ReadonlySet<string> = new Set(DIAMOND_WEAPON_IDS);

export function isDiamondWeaponId(id: string): id is DiamondWeaponId {
  return DIAMOND_WEAPON_SET.has(id);
}

/**
 * Множители цены прокачки по тиру элитного оружия из Алмазного магазина.
 */
export const DIAMOND_WEAPON_TIER_COST_MULT: Record<DiamondWeaponId, number> = {
  star_annihilator: 1.0,
  tesla_storm_mk4: 1.25,
  eclipse_prism: 1.55,
  cryo_reaper: 1.85,
  quantum_devastator: 2.2,
};

/**
 * Базовая стоимость переходов (умножается на tierCostMult):
 * ключ = целевой уровень (2..5).
 */
const BASE_UPGRADE_STEP_COSTS: Record<2 | 3 | 4 | 5, { alloy: number; swarmCores: number }> = {
  2: { alloy: 3000, swarmCores: 25 },
  3: { alloy: 6500, swarmCores: 60 },
  4: { alloy: 12000, swarmCores: 130 },
  5: { alloy: 20000, swarmCores: 260 },
};

/**
 * Потолок Сплава по тирам (в долях от базового макс. склада Сплава на Штабе Ур. 15 = 65 000),
 * чтобы даже без специализации «Б» и Модулей Мастерства складов игрок никогда не попал в софтлок.
 * Все текущие цены алмазных орудий укладываются ниже 70% от максимального склада.
 */
const ALLOY_SOFTLOCK_CAP_RATIO_LV4: Record<DiamondWeaponId, number> = {
  star_annihilator: 0.85,
  tesla_storm_mk4: 0.85,
  eclipse_prism: 0.85,
  cryo_reaper: 0.85,
  quantum_devastator: 0.85,
};

const ALLOY_SOFTLOCK_CAP_RATIO_LV5: Record<DiamondWeaponId, number> = {
  star_annihilator: 0.85,
  tesla_storm_mk4: 0.86,
  eclipse_prism: 0.87,
  cryo_reaper: 0.88,
  quantum_devastator: 0.89,
};

export interface DiamondWeaponUpgradeCost {
  targetLevel: 2 | 3 | 4 | 5;
  alloy: number;
  swarmCores: number;
  alloyWasCapped: boolean;
}

export interface DiamondWeaponLevelBonuses {
  level: 1 | 2 | 3 | 4 | 5;
  damageBonus: number; // накопительно (0 .. 0.28)
  fireRateBonus: number; // накопительно (0 .. 0.12)
  critChanceAdd: number; // накопительно (0 .. 0.08)
  armorPierceAdd: number; // накопительно (0 .. 0.10)
}

export const DIAMOND_WEAPON_LEVEL_BONUSES: Record<1 | 2 | 3 | 4 | 5, DiamondWeaponLevelBonuses> = {
  1: { level: 1, damageBonus: 0, fireRateBonus: 0, critChanceAdd: 0, armorPierceAdd: 0 },
  2: { level: 2, damageBonus: 0.06, fireRateBonus: 0.03, critChanceAdd: 0, armorPierceAdd: 0 },
  3: { level: 3, damageBonus: 0.13, fireRateBonus: 0.06, critChanceAdd: 0.03, armorPierceAdd: 0 },
  4: { level: 4, damageBonus: 0.2, fireRateBonus: 0.09, critChanceAdd: 0.05, armorPierceAdd: 0.05 },
  5: { level: 5, damageBonus: 0.28, fireRateBonus: 0.12, critChanceAdd: 0.08, armorPierceAdd: 0.1 },
};

export interface DiamondWeaponLv5PerkDef {
  title: string;
  shortDesc: string;
}

export const DIAMOND_WEAPON_LV5_PERKS: Record<DiamondWeaponId, DiamondWeaponLv5PerkDef> = {
  star_annihilator: {
    title: 'Сверхновая вспышка',
    shortDesc: 'Радиус взрыва и урон от горения линии увеличены на +30%.',
  },
  tesla_storm_mk4: {
    title: 'Штормовой разряд',
    shortDesc: 'Молния перескакивает на +1 доп. цель и замедляет на 15%.',
  },
  eclipse_prism: {
    title: 'Спектр затмения',
    shortDesc: 'Скорость разгона луча +25%, метка уязвимости усилена на +5%.',
  },
  cryo_reaper: {
    title: 'Вечная стужа',
    shortDesc: 'При убийстве вылетает +1 ледяной осколок, замедление длится на +0.5с дольше.',
  },
  quantum_devastator: {
    title: 'Горизонт событий',
    shortDesc: 'Мини-сингулярность наносит +25% урона и сильнее стягивает врагов на линии.',
  },
};

export function clampDiamondWeaponLevel(raw: unknown): 1 | 2 | 3 | 4 | 5 {
  const n = typeof raw === 'number' && Number.isFinite(raw) ? Math.floor(raw) : 1;
  if (n <= 1) return 1;
  if (n >= DIAMOND_WEAPON_MAX_LEVEL) return 5;
  return n as 1 | 2 | 3 | 4 | 5;
}

export function getDiamondWeaponLevel(
  levels: Record<string, number> | undefined,
  weaponId: string
): 1 | 2 | 3 | 4 | 5 {
  if (!isDiamondWeaponId(weaponId)) return 1;
  return clampDiamondWeaponLevel(levels?.[weaponId]);
}

function roundNiceAlloy(val: number): number {
  if (val >= 10000) return Math.round(val / 100) * 100;
  if (val >= 2000) return Math.round(val / 50) * 50;
  return Math.round(val / 10) * 10;
}

function roundNiceCores(val: number): number {
  if (val >= 100) return Math.round(val / 5) * 5;
  if (val >= 40) return Math.round(val / 5) * 5;
  return Math.round(val);
}

/**
 * Рассчитывает стоимость мгновенного улучшения алмазного оружия с currentLevel до currentLevel + 1.
 * Автоматически защищает цену Сплава от превышения 85–89% макс. склада Сплава на Штабе Ур. 15.
 */
export function getDiamondWeaponUpgradeCost(
  weaponId: WeaponId | string,
  currentLevel: number
): DiamondWeaponUpgradeCost | null {
  if (!isDiamondWeaponId(weaponId)) return null;
  const lv = clampDiamondWeaponLevel(currentLevel);
  if (lv >= DIAMOND_WEAPON_MAX_LEVEL) return null;

  const targetLevel = (lv + 1) as 2 | 3 | 4 | 5;
  const base = BASE_UPGRADE_STEP_COSTS[targetLevel];
  const mult = DIAMOND_WEAPON_TIER_COST_MULT[weaponId];

  const rawAlloy = roundNiceAlloy(base.alloy * mult);
  const swarmCores = roundNiceCores(base.swarmCores * mult);

  // Реальная максимальная вместимость склада Сплава на Штабе Ур. 15 (без спец. Б и мастерства)
  const hq15MaxAlloyCap = getTheoreticalMaxStorageCapsForHq(15).alloy;
  const ratio =
    targetLevel === 5
      ? ALLOY_SOFTLOCK_CAP_RATIO_LV5[weaponId]
      : targetLevel === 4
        ? ALLOY_SOFTLOCK_CAP_RATIO_LV4[weaponId]
        : 0.85;
  const maxSafeAlloy = Math.floor((hq15MaxAlloyCap * ratio) / 100) * 100;

  const alloy = Math.min(rawAlloy, maxSafeAlloy);
  const alloyWasCapped = rawAlloy > maxSafeAlloy;

  return {
    targetLevel,
    alloy,
    swarmCores,
    alloyWasCapped,
  };
}

/**
 * Короткая строка прироста при переходе с currentLevel на currentLevel + 1.
 */
export function getDiamondWeaponNextLevelDeltaLabel(currentLevel: number): string {
  const lv = clampDiamondWeaponLevel(currentLevel);
  if (lv >= DIAMOND_WEAPON_MAX_LEVEL) return '';
  const cur = DIAMOND_WEAPON_LEVEL_BONUSES[lv];
  const next = DIAMOND_WEAPON_LEVEL_BONUSES[(lv + 1) as 2 | 3 | 4 | 5];

  const parts: string[] = [];
  const dDmg = Math.round((next.damageBonus - cur.damageBonus) * 100);
  const dRate = Math.round((next.fireRateBonus - cur.fireRateBonus) * 100);
  const dCrit = Math.round((next.critChanceAdd - cur.critChanceAdd) * 100);
  const dPierce = Math.round((next.armorPierceAdd - cur.armorPierceAdd) * 100);

  if (dDmg > 0) parts.push(`Урон +${dDmg}%`);
  if (dRate > 0) parts.push(`Темп +${dRate}%`);
  if (dCrit > 0) parts.push(`Крит +${dCrit}%`);
  if (dPierce > 0) parts.push(`Бронебой +${dPierce}%`);

  return parts.join(' · ');
}

/**
 * Возвращает эффективное описание оружия с применёнными бонусами уровня (Ур. 1–5)
 * и уникальным перком Ур. 5 (для 5 алмазных орудий). Обычные пушки возвращаются без изменений.
 */
export function applyDiamondWeaponUpgrades(
  weapon: WeaponDef,
  levelOrMap?: number | Record<string, number>
): WeaponDef {
  if (!isDiamondWeaponId(weapon.id)) return weapon;
  const level =
    typeof levelOrMap === 'number'
      ? clampDiamondWeaponLevel(levelOrMap)
      : getDiamondWeaponLevel(levelOrMap, weapon.id);
  if (level <= 1) return weapon;

  const b = DIAMOND_WEAPON_LEVEL_BONUSES[level];
  const upgraded: WeaponDef = {
    ...weapon,
    damageMult: Number((weapon.damageMult * (1 + b.damageBonus)).toFixed(4)),
    fireRateMult: Number((weapon.fireRateMult * (1 + b.fireRateBonus)).toFixed(4)),
    baseCritBonus: Number(((weapon.baseCritBonus || 0) + b.critChanceAdd).toFixed(4)),
    armorPierce: Math.min(1, Number((weapon.armorPierce + b.armorPierceAdd).toFixed(4))),
  };

  if (level >= 5) {
    switch (weapon.id) {
      case 'star_annihilator':
        upgraded.splashRadius = Math.round(weapon.splashRadius * 1.3);
        upgraded.burnPoolDuration = weapon.burnPoolDuration
          ? Number((weapon.burnPoolDuration * 1.15).toFixed(2))
          : 3.9;
        upgraded.burnDamageMult = 1.3;
        break;
      case 'tesla_storm_mk4':
        upgraded.chainTargetsCount = (weapon.chainTargetsCount || 3) + 1;
        upgraded.chainSlowPct = 0.15;
        break;
      case 'eclipse_prism':
        upgraded.rampPerHit = Number((weapon.rampPerHit * 1.25).toFixed(4));
        if (weapon.continuousBeamRamp) {
          upgraded.continuousBeamRamp = Number((weapon.continuousBeamRamp * 1.25).toFixed(4));
        }
        upgraded.vulnerabilizeOnHit = Number(((weapon.vulnerabilizeOnHit || 0.15) + 0.05).toFixed(4));
        break;
      case 'cryo_reaper':
        upgraded.splitOnKillCount = (weapon.splitOnKillCount || 2) + 1;
        upgraded.cryoSlowDuration = Number(((weapon.cryoSlowDuration || 2.6) + 0.5).toFixed(2));
        break;
      case 'quantum_devastator':
        upgraded.splashMult = Number((weapon.splashMult * 1.25).toFixed(4));
        upgraded.singularityPullMult = 1.45;
        break;
    }
  }

  return upgraded;
}
