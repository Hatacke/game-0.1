import {
  BaseDefenseUltId,
  DailyRiftPrimaryId,
  DailyRiftTacticalId,
  EndlessProgress,
  GarrisonUpgradesState,
  MetaUpgradeKey,
  PlayerProgress,
  SkillId,
  TechProtocolsState,
  WeaponId,
} from '../types/game';
import { DEFAULT_TECH_PROTOCOLS, GARRISON_MAX_LEVEL, TECH_PROTOCOLS } from '../data/resourceSinks';
import { clampDiamondWeaponLevel, isDiamondWeaponId } from '../data/diamondWeaponUpgrades';
import { BASE_EQUIPPED_SKILLS } from './persistence';

export const ADMIN_BACKUP_KEY = 'rubezh_admin_backup';
export const ADMIN_CONFIG_KEY = 'rubezh_admin_sandbox_v1';
export const ADMIN_SECRET_CODE = '7777';

export type AdminTimeScale = 0.5 | 1 | 2 | 4;
export type AdminDamageMult = 1 | 10 | 999999;
export type AdminMetaPresetId = 'reset' | 'act1' | 'act4' | 'act7' | 'max';

export interface AdminSandboxConfig {
  enabled: boolean;
  cloudPaused: boolean;
  unlockAllContent: boolean;
  freeBuild: boolean;
  customDailyRiftPrimary: DailyRiftPrimaryId | null;
  customDailyRiftTactical: DailyRiftTacticalId | null;
}

export interface AdminBattleBuildConfig {
  enabled: boolean;
  applyMode: 'override' | 'profile';
  metaUpgrades: Record<MetaUpgradeKey, number>;
  garrison: {
    firepowerLevel: number;
    armorLevel: number;
    tacticalAiLevel: number;
    nanoArmorLevel: number;
  };
  techProtocols: TechProtocolsState;
  selectedWeapon: WeaponId;
  diamondWeaponLevel: 1 | 2 | 3 | 4 | 5;
  equippedSkills: [SkillId, SkillId, SkillId];
  skillLevels: Partial<Record<SkillId, number>>;
  baseDefenseUltId: BaseDefenseUltId;
  ultLabLevel: number;
  turretLevelOverride: number | null;
  startingGold: number;
  startingSpeed: AdminTimeScale;
  startGodMode: boolean;
}

export interface AdminCombatRuntimeState {
  godMode: boolean;
  damageMult: AdminDamageMult;
  timeScale: AdminTimeScale;
}

export interface AdminBackupRecord {
  savedAt: number;
  progress: PlayerProgress;
  endlessProgress: EndlessProgress;
}

export const DEFAULT_ADMIN_SANDBOX_CONFIG: AdminSandboxConfig = {
  enabled: false,
  cloudPaused: true,
  unlockAllContent: false,
  freeBuild: false,
  customDailyRiftPrimary: null,
  customDailyRiftTactical: null,
};

export function hasAdminUrlParam(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get('admin') === '1' || params.get('admin') === 'true';
  } catch {
    return false;
  }
}

export function loadAdminSandboxConfig(): AdminSandboxConfig {
  const fromUrl = hasAdminUrlParam();
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(ADMIN_CONFIG_KEY) : null;
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AdminSandboxConfig>;
      const enabled = fromUrl || Boolean(parsed.enabled);
      return {
        enabled,
        cloudPaused: enabled ? (parsed.cloudPaused ?? true) : Boolean(parsed.cloudPaused),
        unlockAllContent: Boolean(parsed.unlockAllContent),
        freeBuild: Boolean(parsed.freeBuild),
        customDailyRiftPrimary: (parsed.customDailyRiftPrimary as DailyRiftPrimaryId | null) ?? null,
        customDailyRiftTactical: (parsed.customDailyRiftTactical as DailyRiftTacticalId | null) ?? null,
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    ...DEFAULT_ADMIN_SANDBOX_CONFIG,
    enabled: fromUrl,
    cloudPaused: true,
  };
}

export function saveAdminSandboxConfig(cfg: AdminSandboxConfig): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(ADMIN_CONFIG_KEY, JSON.stringify(cfg));
    }
  } catch {
    // ignore storage errors
  }
}

export function saveAdminBackup(
  progress: PlayerProgress,
  endlessProgress: EndlessProgress
): AdminBackupRecord | null {
  try {
    const record: AdminBackupRecord = {
      savedAt: Date.now(),
      progress: JSON.parse(JSON.stringify(progress)) as PlayerProgress,
      endlessProgress: JSON.parse(JSON.stringify(endlessProgress)) as EndlessProgress,
    };
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(ADMIN_BACKUP_KEY, JSON.stringify(record));
    }
    return record;
  } catch {
    return null;
  }
}

export function loadAdminBackup(): AdminBackupRecord | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(ADMIN_BACKUP_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AdminBackupRecord>;
    if (!parsed || typeof parsed.savedAt !== 'number' || !parsed.progress || !parsed.endlessProgress) {
      return null;
    }
    return parsed as AdminBackupRecord;
  } catch {
    return null;
  }
}

export function getAdminBackupTimestamp(): number | null {
  const rec = loadAdminBackup();
  return rec ? rec.savedAt : null;
}

export function getMetaPresetValues(preset: AdminMetaPresetId): {
  metaUpgrades: Record<MetaUpgradeKey, number>;
  garrison: {
    firepowerLevel: number;
    armorLevel: number;
    tacticalAiLevel: number;
    nanoArmorLevel: number;
  };
  techProtocols: TechProtocolsState;
} {
  const mkProtocols = (ratio: number): TechProtocolsState => {
    const out = { ...DEFAULT_TECH_PROTOCOLS };
    for (const def of TECH_PROTOCOLS) {
      out[def.id] = ratio <= 0 ? 0 : ratio >= 1 ? def.maxLevel : Math.round(def.maxLevel * ratio);
    }
    return out;
  };

  switch (preset) {
    case 'reset':
      return {
        metaUpgrades: { attack: 0, bastionHp: 0, goldIncome: 0, skillPower: 0 },
        garrison: { firepowerLevel: 0, armorLevel: 0, tacticalAiLevel: 0, nanoArmorLevel: 0 },
        techProtocols: mkProtocols(0),
      };
    case 'act1':
      return {
        metaUpgrades: { attack: 4, bastionHp: 4, goldIncome: 3, skillPower: 3 },
        garrison: { firepowerLevel: 2, armorLevel: 2, tacticalAiLevel: 1, nanoArmorLevel: 1 },
        techProtocols: mkProtocols(0.15),
      };
    case 'act4':
      return {
        metaUpgrades: { attack: 16, bastionHp: 16, goldIncome: 14, skillPower: 15 },
        garrison: { firepowerLevel: 14, armorLevel: 14, tacticalAiLevel: 12, nanoArmorLevel: 12 },
        techProtocols: mkProtocols(0.45),
      };
    case 'act7':
      return {
        metaUpgrades: { attack: 28, bastionHp: 28, goldIncome: 26, skillPower: 28 },
        garrison: { firepowerLevel: 32, armorLevel: 32, tacticalAiLevel: 30, nanoArmorLevel: 30 },
        techProtocols: mkProtocols(0.75),
      };
    case 'max':
      return {
        metaUpgrades: { attack: 40, bastionHp: 40, goldIncome: 40, skillPower: 40 },
        garrison: {
          firepowerLevel: GARRISON_MAX_LEVEL,
          armorLevel: GARRISON_MAX_LEVEL,
          tacticalAiLevel: GARRISON_MAX_LEVEL,
          nanoArmorLevel: GARRISON_MAX_LEVEL,
        },
        techProtocols: mkProtocols(1),
      };
  }
}

export function createAdminBattleBuildFromProgress(progress: PlayerProgress): AdminBattleBuildConfig {
  const eq = progress.equippedSkills || BASE_EQUIPPED_SKILLS;
  const s0: SkillId = eq[0] || 'pulse_wave';
  const s1: SkillId = eq[1] || 'orbital_beam';
  const s2: SkillId = eq[2] || 'stasis_storm';
  const ultLabItem = (progress.base?.gridItems || []).find((i) => i.defId === 'consumables_workshop');
  const ultLabLevel = Math.max(1, Math.min(15, ultLabItem?.level || 1));
  const selectedWeapon = progress.selectedWeapon || 'pulse_rifle';
  const diamondLevel = isDiamondWeaponId(selectedWeapon)
    ? clampDiamondWeaponLevel(progress.diamondWeaponLevels?.[selectedWeapon] ?? 1)
    : 1;

  return {
    enabled: false,
    applyMode: 'override',
    metaUpgrades: {
      attack: progress.metaUpgrades?.attack ?? 0,
      bastionHp: progress.metaUpgrades?.bastionHp ?? 0,
      goldIncome: progress.metaUpgrades?.goldIncome ?? 0,
      skillPower: progress.metaUpgrades?.skillPower ?? 0,
    },
    garrison: {
      firepowerLevel: progress.garrison?.firepowerLevel ?? 0,
      armorLevel: progress.garrison?.armorLevel ?? 0,
      tacticalAiLevel: progress.garrison?.tacticalAiLevel ?? 0,
      nanoArmorLevel: progress.garrison?.nanoArmorLevel ?? 0,
    },
    techProtocols: {
      ...DEFAULT_TECH_PROTOCOLS,
      ...(progress.techProtocols || {}),
    },
    selectedWeapon,
    diamondWeaponLevel: diamondLevel,
    equippedSkills: [s0, s1, s2],
    skillLevels: {
      ...(progress.skillLevels || {}),
      [s0]: Math.max(1, Math.min(5, progress.skillLevels?.[s0] ?? 1)),
      [s1]: Math.max(1, Math.min(5, progress.skillLevels?.[s1] ?? 1)),
      [s2]: Math.max(1, Math.min(5, progress.skillLevels?.[s2] ?? 1)),
    },
    baseDefenseUltId: progress.base?.selectedBaseDefenseUlt || 'circular_barrage',
    ultLabLevel,
    turretLevelOverride: null,
    startingGold: 0,
    startingSpeed: 1,
    startGodMode: false,
  };
}

/**
 * Создаёт копию PlayerProgress с применённым админ-билдом (для режима Override — без изменения реального сейва,
 * или для режима Profile — с сохранением в профиль).
 */
export function applyAdminBattleBuildToProgress(
  baseProgress: PlayerProgress,
  build: AdminBattleBuildConfig
): PlayerProgress {
  const nextDiamondLevels: Record<string, number> = {
    ...(baseProgress.diamondWeaponLevels || {}),
  };
  if (isDiamondWeaponId(build.selectedWeapon)) {
    nextDiamondLevels[build.selectedWeapon] = clampDiamondWeaponLevel(build.diamondWeaponLevel);
  }

  const nextSkillLevels = {
    ...(baseProgress.skillLevels || {}),
  } as Record<SkillId, number>;
  for (const sid of build.equippedSkills) {
    const lv = build.skillLevels[sid];
    if (typeof lv === 'number' && Number.isFinite(lv)) {
      nextSkillLevels[sid] = Math.max(1, Math.min(5, Math.floor(lv)));
    }
  }

  const nextUnlockedWeapons = baseProgress.unlockedWeapons.includes(build.selectedWeapon)
    ? baseProgress.unlockedWeapons
    : [...baseProgress.unlockedWeapons, build.selectedWeapon];

  const nextUnlockedSkills = Array.from(
    new Set([...baseProgress.unlockedSkills, ...build.equippedSkills])
  );

  // Обновляем уровень Лаборатории Ульт (и при необходимости турелей) в копии сетки Базы
  const hasWorkshop = (baseProgress.base?.gridItems || []).some(
    (i) => i.defId === 'consumables_workshop'
  );
  const nextGridItems = (baseProgress.base?.gridItems || []).map((item) => {
    if (item.defId === 'consumables_workshop') {
      return { ...item, level: Math.max(1, Math.min(15, Math.floor(build.ultLabLevel))) };
    }
    if (
      build.turretLevelOverride !== null &&
      build.turretLevelOverride >= 1 &&
      (item.defId === 'turret_perimeter' ||
        item.defId === 'laser_tower' ||
        item.defId === 'mortar_battery' ||
        item.defId === 'rail_tower' ||
        item.defId === 'flame_bunker' ||
        item.defId === 'cryo_tower' ||
        item.defId === 'tesla_coil' ||
        item.defId === 'inferno_emitter' ||
        item.defId === 'overclock_tower' ||
        item.defId === 'hero_post_titan' ||
        item.defId === 'hero_post_valkyrie' ||
        item.defId === 'hero_post_nova')
    ) {
      return {
        ...item,
        level: Math.max(1, Math.min(15, Math.floor(build.turretLevelOverride))),
      };
    }
    return item;
  });

  if (!hasWorkshop) {
    nextGridItems.push({
      uid: 'admin_virtual_ult_lab',
      defId: 'consumables_workshop',
      x: 10,
      y: 10,
      width: 2,
      height: 2,
      level: Math.max(1, Math.min(15, Math.floor(build.ultLabLevel))),
    });
  }

  const nextGarrison: GarrisonUpgradesState = {
    firepowerLevel: Math.max(0, Math.min(GARRISON_MAX_LEVEL, Math.floor(build.garrison.firepowerLevel))),
    armorLevel: Math.max(0, Math.min(GARRISON_MAX_LEVEL, Math.floor(build.garrison.armorLevel))),
    tacticalAiLevel: Math.max(0, Math.min(GARRISON_MAX_LEVEL, Math.floor(build.garrison.tacticalAiLevel))),
    nanoArmorLevel: Math.max(0, Math.min(GARRISON_MAX_LEVEL, Math.floor(build.garrison.nanoArmorLevel))),
  };

  return {
    ...baseProgress,
    metaUpgrades: {
      attack: Math.max(0, Math.min(40, Math.floor(build.metaUpgrades.attack))),
      bastionHp: Math.max(0, Math.min(40, Math.floor(build.metaUpgrades.bastionHp))),
      goldIncome: Math.max(0, Math.min(40, Math.floor(build.metaUpgrades.goldIncome))),
      skillPower: Math.max(0, Math.min(40, Math.floor(build.metaUpgrades.skillPower))),
    },
    garrison: nextGarrison,
    techProtocols: {
      ...DEFAULT_TECH_PROTOCOLS,
      ...build.techProtocols,
    },
    selectedWeapon: build.selectedWeapon,
    unlockedWeapons: nextUnlockedWeapons,
    diamondWeaponLevels: nextDiamondLevels,
    equippedSkills: [...build.equippedSkills],
    unlockedSkills: nextUnlockedSkills,
    skillLevels: nextSkillLevels,
    base: {
      ...baseProgress.base,
      selectedBaseDefenseUlt: build.baseDefenseUltId,
      gridItems: nextGridItems,
    },
  };
}

export function formatBackupDateRu(ts: number): string {
  try {
    return new Date(ts).toLocaleString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return '';
  }
}
