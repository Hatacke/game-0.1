import type { EnemyType } from '../types/game';

/**
 * 7 distinct cosmic flagship visual archetypes distributed across all Bosses of Acts 1–10.
 */
export type BossVisualArchetype =
  | 'siege_dreadnought' // Осадный Дредноут
  | 'phantom_cruiser'   // Фантомный Крейсер
  | 'cyber_carrier'     // Кибер-Авианосец
  | 'chrono_architect'  // Хроно-Архитектор
  | 'bio_leviathan'     // Био-Левиафан Роя
  | 'cryo_citadel'      // Крио-Цитадель
  | 'obsidian_titan';   // Обсидиановый Титан

/**
 * Movement & evasion behavior classes for Bosses.
 */
export type BossMovementClass = 'dreadnought' | 'cruiser' | 'phantom';

/**
 * 6 new special Boss abilities (each Boss receives a thematic pair of 2).
 */
export type BossSpecialAbilityId =
  | 'phase_blink'      // Фазовый блинк с голограммой
  | 'orbit_shields'    // Орбитальные щиты-спутники
  | 'adaptive_plating' // Адаптивные бронеплиты
  | 'gravity_push'     // Гравитационный импульс
  | 'holo_twin'        // Боевой двойник (Фаза 2–3)
  | 'core_overcharge'; // Форсаж реактора (+35% входящего урона, ускоренный огонь)

/**
 * Unified attack pool (4 classic + 5 new dynamic Boss attacks).
 */
export type BossAttackKind =
  | 'beam'
  | 'fan_sweep'
  | 'plasma_barrage'
  | 'energy_waves'
  | 'tracking_triple_shot' // Прицельная очередь (3 быстрых болта по линии Героя с интервалом 0.42с)
  | 'cross_beams'          // Сходящиеся лезвия / X-прожиг
  | 'cluster_barrage'      // Кассетный шторм (4-5 взрывов в шахматном порядке)
  | 'homing_torpedoes'     // Плазмо-торпеды с донаведением (0.35с подруливания -> фиксация курса)
  | 'sweeping_arc';        // Электро-волна по дуге (2-3 линии подряд)

export interface BossVisualPalette {
  hullDark: string;
  hullMid: string;
  hullLight: string;
  trim: string;
  accent: string;
  core: string;
  engine: string;
}

export interface BossMovementProfile {
  movementClass: BossMovementClass;
  /** Horizontal cruise speed in px/s */
  patrolSpeed: number;
  /** Max horizontal excursion from arena center (px) */
  patrolAmplitude: number;
  /** Seconds between picking new patrol anchor points */
  patrolPauseMin: number;
  patrolPauseMax: number;
  /** Can evade dash in Phase 1 (true for phantoms/cruisers; heavy dreadnoughts start in Phase 2) */
  evadeInPhase1: boolean;
  /** Cooldown between evade dashes in seconds (4.5–6.5s) */
  evadeCdBase: number;
  evadeCdPhase3: number;
  /** Evade dash animation duration (0.16–0.22s) */
  evadeDashDuration: number;
  /** Number of dense hero hits required to trigger an evade dash */
  evadeHitThreshold: number;
}

export interface BossOverhaulProfile {
  archetype: BossVisualArchetype;
  archetypeLabel: string;
  movement: BossMovementProfile;
  abilities: [BossSpecialAbilityId, BossSpecialAbilityId];
  preferredNewAttacks: BossAttackKind[];
  palette: BossVisualPalette;
  /** Optional scale modifier (0.94..1.08) for silhouette variety */
  scale: number;
}

export const BOSS_ARCHETYPE_LABELS: Record<BossVisualArchetype, string> = {
  siege_dreadnought: 'Осадный Дредноут',
  phantom_cruiser: 'Фантомный Крейсер',
  cyber_carrier: 'Кибер-Авианосец',
  chrono_architect: 'Хроно-Архитектор',
  bio_leviathan: 'Био-Левиафан Роя',
  cryo_citadel: 'Крио-Цитадель',
  obsidian_titan: 'Обсидиановый Титан',
};

export const BOSS_ABILITY_LABELS: Record<BossSpecialAbilityId, string> = {
  phase_blink: 'ФАЗОВЫЙ БЛИНК',
  orbit_shields: 'ОРБИТАЛЬНЫЕ ЩИТЫ',
  adaptive_plating: 'АДАПТИВНАЯ БРОНЯ',
  gravity_push: 'ГРАВИ-ИМПУЛЬС',
  holo_twin: 'БОЕВОЙ ДВОЙНИК',
  core_overcharge: 'ФОРСАЖ РЕАКТОРА',
};

const MOVEMENT_PROFILES: Record<BossMovementClass, BossMovementProfile> = {
  dreadnought: {
    movementClass: 'dreadnought',
    patrolSpeed: 34,
    patrolAmplitude: 56,
    patrolPauseMin: 1.8,
    patrolPauseMax: 2.9,
    evadeInPhase1: false,
    evadeCdBase: 6.4,
    evadeCdPhase3: 5.4,
    evadeDashDuration: 0.22,
    evadeHitThreshold: 11,
  },
  cruiser: {
    movementClass: 'cruiser',
    patrolSpeed: 54,
    patrolAmplitude: 84,
    patrolPauseMin: 1.1,
    patrolPauseMax: 2.0,
    evadeInPhase1: true,
    evadeCdBase: 5.6,
    evadeCdPhase3: 4.8,
    evadeDashDuration: 0.19,
    evadeHitThreshold: 8,
  },
  phantom: {
    movementClass: 'phantom',
    patrolSpeed: 76,
    patrolAmplitude: 102,
    patrolPauseMin: 0.55,
    patrolPauseMax: 1.25,
    evadeInPhase1: true,
    evadeCdBase: 4.8,
    evadeCdPhase3: 4.5,
    evadeDashDuration: 0.16,
    evadeHitThreshold: 6,
  },
};

const PALETTE_PRESETS = {
  steelAmber: {
    hullDark: '#161F30',
    hullMid: '#28364E',
    hullLight: '#526582',
    trim: '#F59E0B',
    accent: '#FBBF24',
    core: '#FEF08A',
    engine: '#38BDF8',
  },
  crimsonForge: {
    hullDark: '#231117',
    hullMid: '#411B25',
    hullLight: '#73303E',
    trim: '#FB7185',
    accent: '#F43F5E',
    core: '#FDE047',
    engine: '#FB923C',
  },
  voidNeon: {
    hullDark: '#16112A',
    hullMid: '#2A1D4E',
    hullLight: '#4C3682',
    trim: '#C084FC',
    accent: '#E879F9',
    core: '#F5D0FE',
    engine: '#A855F7',
  },
  cryoFrost: {
    hullDark: '#0D1E30',
    hullMid: '#183754',
    hullLight: '#33658A',
    trim: '#7DD3FC',
    accent: '#38BDF8',
    core: '#E0F2FE',
    engine: '#22D3EE',
  },
  bioAcid: {
    hullDark: '#112118',
    hullMid: '#1E3D2A',
    hullLight: '#346847',
    trim: '#84CC16',
    accent: '#4ADE80',
    core: '#D9F99D',
    engine: '#22C55E',
  },
  chronoPlatinum: {
    hullDark: '#171C2B',
    hullMid: '#2E3750',
    hullLight: '#64748B',
    trim: '#E2E8F0',
    accent: '#A78BFA',
    core: '#67E8F9',
    engine: '#818CF8',
  },
  obsidianGold: {
    hullDark: '#121014',
    hullMid: '#252129',
    hullLight: '#4A4138',
    trim: '#F59E0B',
    accent: '#FDE047',
    core: '#FB923C',
    engine: '#FBBF24',
  },
  solarMolten: {
    hullDark: '#24140D',
    hullMid: '#4A2512',
    hullLight: '#85441D',
    trim: '#F97316',
    accent: '#FACC15',
    core: '#FEF9C3',
    engine: '#FB923C',
  },
  prismCobalt: {
    hullDark: '#101B33',
    hullMid: '#1E3461',
    hullLight: '#3B5E9C',
    trim: '#60A5FA',
    accent: '#22D3EE',
    core: '#E0F2FE',
    engine: '#38BDF8',
  },
  emeraldSpire: {
    hullDark: '#0D2220',
    hullMid: '#163D38',
    hullLight: '#28665E',
    trim: '#34D399',
    accent: '#2DD4BF',
    core: '#CCFBF1',
    engine: '#10B981',
  },
} satisfies Record<string, BossVisualPalette>;

function hashBossId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

const ARCHETYPE_DEFAULT_PALETTE: Record<BossVisualArchetype, BossVisualPalette> = {
  siege_dreadnought: PALETTE_PRESETS.steelAmber,
  phantom_cruiser: PALETTE_PRESETS.voidNeon,
  cyber_carrier: PALETTE_PRESETS.crimsonForge,
  chrono_architect: PALETTE_PRESETS.chronoPlatinum,
  bio_leviathan: PALETTE_PRESETS.bioAcid,
  cryo_citadel: PALETTE_PRESETS.cryoFrost,
  obsidian_titan: PALETTE_PRESETS.obsidianGold,
};

const ARCHETYPE_DEFAULT_MOVEMENT: Record<BossVisualArchetype, BossMovementClass> = {
  siege_dreadnought: 'dreadnought',
  phantom_cruiser: 'phantom',
  cyber_carrier: 'cruiser',
  chrono_architect: 'cruiser',
  bio_leviathan: 'cruiser',
  cryo_citadel: 'dreadnought',
  obsidian_titan: 'dreadnought',
};

const ARCHETYPE_DEFAULT_ABILITIES: Record<
  BossVisualArchetype,
  [BossSpecialAbilityId, BossSpecialAbilityId]
> = {
  siege_dreadnought: ['adaptive_plating', 'core_overcharge'],
  phantom_cruiser: ['phase_blink', 'holo_twin'],
  cyber_carrier: ['orbit_shields', 'holo_twin'],
  chrono_architect: ['orbit_shields', 'gravity_push'],
  bio_leviathan: ['core_overcharge', 'gravity_push'],
  cryo_citadel: ['orbit_shields', 'adaptive_plating'],
  obsidian_titan: ['core_overcharge', 'phase_blink'],
};

const ARCHETYPE_PREFERRED_ATTACKS: Record<BossVisualArchetype, BossAttackKind[]> = {
  siege_dreadnought: ['cluster_barrage', 'homing_torpedoes', 'cross_beams'],
  phantom_cruiser: ['tracking_triple_shot', 'cross_beams', 'sweeping_arc'],
  cyber_carrier: ['homing_torpedoes', 'cluster_barrage', 'tracking_triple_shot'],
  chrono_architect: ['cross_beams', 'sweeping_arc', 'tracking_triple_shot'],
  bio_leviathan: ['cluster_barrage', 'sweeping_arc', 'homing_torpedoes'],
  cryo_citadel: ['cross_beams', 'cluster_barrage', 'sweeping_arc'],
  obsidian_titan: ['tracking_triple_shot', 'cross_beams', 'homing_torpedoes', 'sweeping_arc'],
};

interface CuratedBossSpec {
  archetype: BossVisualArchetype;
  movementClass?: BossMovementClass;
  palette?: BossVisualPalette;
  abilities?: [BossSpecialAbilityId, BossSpecialAbilityId];
  preferredNewAttacks?: BossAttackKind[];
  scale?: number;
}

const CURATED_BOSS_SPECS: Partial<Record<EnemyType, CuratedBossSpec>> = {
  // Act I & Legacy Bosses (Sectors 1–18)
  boss_perimeter: {
    archetype: 'siege_dreadnought',
    palette: PALETTE_PRESETS.steelAmber,
    abilities: ['adaptive_plating', 'core_overcharge'],
    preferredNewAttacks: ['cluster_barrage', 'tracking_triple_shot'],
  },
  boss_engineer: {
    archetype: 'cyber_carrier',
    palette: PALETTE_PRESETS.steelAmber,
    abilities: ['orbit_shields', 'holo_twin'],
    preferredNewAttacks: ['homing_torpedoes', 'cluster_barrage'],
  },
  boss_core: {
    archetype: 'obsidian_titan',
    movementClass: 'cruiser',
    palette: PALETTE_PRESETS.crimsonForge,
    abilities: ['core_overcharge', 'gravity_push'],
    preferredNewAttacks: ['cross_beams', 'sweeping_arc'],
  },
  boss_cryo: {
    archetype: 'cryo_citadel',
    palette: PALETTE_PRESETS.cryoFrost,
    abilities: ['orbit_shields', 'adaptive_plating'],
    preferredNewAttacks: ['cross_beams', 'cluster_barrage'],
  },
  boss_architect: {
    archetype: 'chrono_architect',
    palette: PALETTE_PRESETS.emeraldSpire,
    abilities: ['adaptive_plating', 'gravity_push'],
    preferredNewAttacks: ['cross_beams', 'sweeping_arc'],
  },
  boss_void: {
    archetype: 'phantom_cruiser',
    palette: PALETTE_PRESETS.voidNeon,
    abilities: ['phase_blink', 'holo_twin'],
    preferredNewAttacks: ['tracking_triple_shot', 'sweeping_arc'],
  },
  boss_helios: {
    archetype: 'obsidian_titan',
    movementClass: 'cruiser',
    palette: PALETTE_PRESETS.solarMolten,
    abilities: ['core_overcharge', 'orbit_shields'],
    preferredNewAttacks: ['cross_beams', 'cluster_barrage'],
  },
  boss_omega: {
    archetype: 'obsidian_titan',
    movementClass: 'phantom',
    palette: PALETTE_PRESETS.obsidianGold,
    abilities: ['phase_blink', 'core_overcharge'],
    preferredNewAttacks: ['tracking_triple_shot', 'cross_beams', 'homing_torpedoes'],
    scale: 1.05,
  },
  boss_prism: {
    archetype: 'chrono_architect',
    palette: PALETTE_PRESETS.prismCobalt,
    abilities: ['orbit_shields', 'phase_blink'],
    preferredNewAttacks: ['cross_beams', 'tracking_triple_shot'],
  },
  boss_singularity: {
    archetype: 'chrono_architect',
    palette: PALETTE_PRESETS.obsidianGold,
    abilities: ['gravity_push', 'orbit_shields'],
    preferredNewAttacks: ['sweeping_arc', 'cross_beams'],
  },
  boss_magnetar: {
    archetype: 'cryo_citadel',
    movementClass: 'cruiser',
    palette: PALETTE_PRESETS.prismCobalt,
    abilities: ['gravity_push', 'orbit_shields'],
    preferredNewAttacks: ['sweeping_arc', 'cluster_barrage'],
  },
  boss_hydra: {
    archetype: 'bio_leviathan',
    palette: PALETTE_PRESETS.bioAcid,
    abilities: ['holo_twin', 'core_overcharge'],
    preferredNewAttacks: ['cluster_barrage', 'homing_torpedoes'],
  },
  boss_crimson: {
    archetype: 'siege_dreadnought',
    movementClass: 'cruiser',
    palette: PALETTE_PRESETS.crimsonForge,
    abilities: ['core_overcharge', 'adaptive_plating'],
    preferredNewAttacks: ['tracking_triple_shot', 'homing_torpedoes'],
  },
  boss_chronos: {
    archetype: 'chrono_architect',
    movementClass: 'phantom',
    palette: PALETTE_PRESETS.chronoPlatinum,
    abilities: ['phase_blink', 'gravity_push'],
    preferredNewAttacks: ['cross_beams', 'tracking_triple_shot'],
  },
  boss_eternity: {
    archetype: 'obsidian_titan',
    movementClass: 'cruiser',
    palette: PALETTE_PRESETS.obsidianGold,
    abilities: ['orbit_shields', 'core_overcharge'],
    preferredNewAttacks: ['cross_beams', 'sweeping_arc', 'tracking_triple_shot'],
  },
  boss_vulcan: {
    archetype: 'siege_dreadnought',
    palette: PALETTE_PRESETS.solarMolten,
    abilities: ['core_overcharge', 'gravity_push'],
    preferredNewAttacks: ['cluster_barrage', 'homing_torpedoes'],
  },
  boss_stormbird: {
    archetype: 'phantom_cruiser',
    palette: PALETTE_PRESETS.cryoFrost,
    abilities: ['phase_blink', 'holo_twin'],
    preferredNewAttacks: ['tracking_triple_shot', 'sweeping_arc'],
  },
  boss_matriarch: {
    archetype: 'cyber_carrier',
    palette: PALETTE_PRESETS.voidNeon,
    abilities: ['holo_twin', 'orbit_shields'],
    preferredNewAttacks: ['homing_torpedoes', 'cluster_barrage'],
  },
  boss_corrosion_hydra: {
    archetype: 'bio_leviathan',
    palette: PALETTE_PRESETS.bioAcid,
    abilities: ['adaptive_plating', 'holo_twin'],
    preferredNewAttacks: ['cluster_barrage', 'sweeping_arc'],
  },
  boss_magnet_colossus: {
    archetype: 'siege_dreadnought',
    palette: PALETTE_PRESETS.prismCobalt,
    abilities: ['gravity_push', 'orbit_shields'],
    preferredNewAttacks: ['sweeping_arc', 'cross_beams'],
  },
  boss_arsenal: {
    archetype: 'cyber_carrier',
    movementClass: 'dreadnought',
    palette: PALETTE_PRESETS.crimsonForge,
    abilities: ['core_overcharge', 'adaptive_plating'],
    preferredNewAttacks: ['homing_torpedoes', 'cluster_barrage', 'tracking_triple_shot'],
  },
  boss_chronos_x: {
    archetype: 'chrono_architect',
    movementClass: 'phantom',
    palette: PALETTE_PRESETS.chronoPlatinum,
    abilities: ['phase_blink', 'orbit_shields'],
    preferredNewAttacks: ['cross_beams', 'tracking_triple_shot'],
  },
  boss_megaconveyor: {
    archetype: 'cyber_carrier',
    palette: PALETTE_PRESETS.steelAmber,
    abilities: ['adaptive_plating', 'holo_twin'],
    preferredNewAttacks: ['cluster_barrage', 'homing_torpedoes'],
  },
  boss_stardevourer: {
    archetype: 'bio_leviathan',
    movementClass: 'dreadnought',
    palette: PALETTE_PRESETS.solarMolten,
    abilities: ['gravity_push', 'core_overcharge'],
    preferredNewAttacks: ['cross_beams', 'sweeping_arc'],
  },
  boss_nexus_abs: {
    archetype: 'obsidian_titan',
    movementClass: 'phantom',
    palette: PALETTE_PRESETS.obsidianGold,
    abilities: ['phase_blink', 'orbit_shields'],
    preferredNewAttacks: ['cross_beams', 'tracking_triple_shot', 'sweeping_arc'],
    scale: 1.06,
  },

  // Act II Bosses
  boss_ice_leviathan: {
    archetype: 'cryo_citadel',
    palette: PALETTE_PRESETS.cryoFrost,
    abilities: ['orbit_shields', 'gravity_push'],
  },
  boss_phantom_dreadnought: {
    archetype: 'phantom_cruiser',
    palette: PALETTE_PRESETS.voidNeon,
    abilities: ['phase_blink', 'holo_twin'],
  },
  boss_mirror_emperor: {
    archetype: 'chrono_architect',
    palette: PALETTE_PRESETS.prismCobalt,
    abilities: ['orbit_shields', 'holo_twin'],
  },
  boss_energy_devourer: {
    archetype: 'bio_leviathan',
    palette: PALETTE_PRESETS.voidNeon,
    abilities: ['core_overcharge', 'gravity_push'],
  },
  boss_titan_rammer: {
    archetype: 'siege_dreadnought',
    movementClass: 'cruiser',
    palette: PALETTE_PRESETS.crimsonForge,
    abilities: ['adaptive_plating', 'gravity_push'],
  },
  boss_swarm_smith: {
    archetype: 'cyber_carrier',
    palette: PALETTE_PRESETS.solarMolten,
    abilities: ['holo_twin', 'adaptive_plating'],
  },
  boss_triple_singularity: {
    archetype: 'chrono_architect',
    palette: PALETTE_PRESETS.voidNeon,
    abilities: ['gravity_push', 'phase_blink'],
  },
  boss_entropy_lord: {
    archetype: 'obsidian_titan',
    movementClass: 'cruiser',
    palette: PALETTE_PRESETS.crimsonForge,
    abilities: ['core_overcharge', 'holo_twin'],
  },
  boss_high_inquisitor: {
    archetype: 'obsidian_titan',
    movementClass: 'cruiser',
    palette: PALETTE_PRESETS.obsidianGold,
    abilities: ['adaptive_plating', 'orbit_shields'],
  },
  boss_primal_source: {
    archetype: 'obsidian_titan',
    movementClass: 'phantom',
    palette: PALETTE_PRESETS.obsidianGold,
    abilities: ['phase_blink', 'core_overcharge'],
    scale: 1.07,
  },

  // Act III Bosses
  boss_rift_sentinel: {
    archetype: 'siege_dreadnought',
    palette: PALETTE_PRESETS.prismCobalt,
    abilities: ['orbit_shields', 'adaptive_plating'],
  },
  boss_quantum_hydra: {
    archetype: 'bio_leviathan',
    palette: PALETTE_PRESETS.emeraldSpire,
    abilities: ['holo_twin', 'phase_blink'],
  },
  boss_void_empress: {
    archetype: 'phantom_cruiser',
    palette: PALETTE_PRESETS.voidNeon,
    abilities: ['phase_blink', 'gravity_push'],
  },
  boss_tachyon_titan: {
    archetype: 'phantom_cruiser',
    palette: PALETTE_PRESETS.cryoFrost,
    abilities: ['phase_blink', 'core_overcharge'],
  },
  boss_astral_weaver: {
    archetype: 'chrono_architect',
    palette: PALETTE_PRESETS.chronoPlatinum,
    abilities: ['orbit_shields', 'holo_twin'],
  },
  boss_entropy_engine: {
    archetype: 'cyber_carrier',
    palette: PALETTE_PRESETS.crimsonForge,
    abilities: ['core_overcharge', 'adaptive_plating'],
  },
  boss_eclipse_monarch: {
    archetype: 'obsidian_titan',
    movementClass: 'phantom',
    palette: PALETTE_PRESETS.crimsonForge,
    abilities: ['phase_blink', 'orbit_shields'],
  },
  boss_omega_prime: {
    archetype: 'obsidian_titan',
    movementClass: 'cruiser',
    palette: PALETTE_PRESETS.obsidianGold,
    abilities: ['adaptive_plating', 'core_overcharge'],
  },
  boss_reality_eater: {
    archetype: 'bio_leviathan',
    palette: PALETTE_PRESETS.voidNeon,
    abilities: ['gravity_push', 'holo_twin'],
  },
  boss_beyond_absolute: {
    archetype: 'obsidian_titan',
    movementClass: 'phantom',
    palette: PALETTE_PRESETS.obsidianGold,
    abilities: ['phase_blink', 'core_overcharge'],
    scale: 1.08,
  },

  // Act IV Bosses
  boss_abyss_warden: {
    archetype: 'siege_dreadnought',
    palette: PALETTE_PRESETS.voidNeon,
    abilities: ['adaptive_plating', 'gravity_push'],
  },
  boss_astral_seraph: {
    archetype: 'phantom_cruiser',
    palette: PALETTE_PRESETS.obsidianGold,
    abilities: ['phase_blink', 'holo_twin'],
  },
  boss_gravity_archon: {
    archetype: 'chrono_architect',
    palette: PALETTE_PRESETS.prismCobalt,
    abilities: ['gravity_push', 'orbit_shields'],
  },
  boss_dark_forge_titan: {
    archetype: 'siege_dreadnought',
    palette: PALETTE_PRESETS.solarMolten,
    abilities: ['core_overcharge', 'adaptive_plating'],
  },
  boss_prism_sovereign: {
    archetype: 'cryo_citadel',
    movementClass: 'cruiser',
    palette: PALETTE_PRESETS.prismCobalt,
    abilities: ['orbit_shields', 'holo_twin'],
  },
  boss_pulsar_leviathan: {
    archetype: 'bio_leviathan',
    palette: PALETTE_PRESETS.cryoFrost,
    abilities: ['gravity_push', 'core_overcharge'],
  },
  boss_chrono_nemesis: {
    archetype: 'chrono_architect',
    movementClass: 'phantom',
    palette: PALETTE_PRESETS.chronoPlatinum,
    abilities: ['phase_blink', 'orbit_shields'],
  },
  boss_crimson_behemoth: {
    archetype: 'bio_leviathan',
    movementClass: 'dreadnought',
    palette: PALETTE_PRESETS.crimsonForge,
    abilities: ['core_overcharge', 'adaptive_plating'],
  },
  boss_supernova_avatar: {
    archetype: 'obsidian_titan',
    movementClass: 'cruiser',
    palette: PALETTE_PRESETS.solarMolten,
    abilities: ['core_overcharge', 'gravity_push'],
  },
  boss_eternal_horizon: {
    archetype: 'obsidian_titan',
    movementClass: 'phantom',
    palette: PALETTE_PRESETS.obsidianGold,
    abilities: ['phase_blink', 'orbit_shields'],
    scale: 1.06,
  },
  boss_astral_colossus: {
    archetype: 'siege_dreadnought',
    palette: PALETTE_PRESETS.obsidianGold,
    abilities: ['adaptive_plating', 'orbit_shields'],
    scale: 1.06,
  },
  boss_rift_overlord: {
    archetype: 'obsidian_titan',
    movementClass: 'phantom',
    palette: PALETTE_PRESETS.crimsonForge,
    abilities: ['phase_blink', 'core_overcharge'],
    scale: 1.08,
  },
  // ==================== ACT 7: ОСКОЛКИ ГОРИЗОНТА (S61–S70) ====================
  boss_grav_horizon: {
    archetype: 'phantom_cruiser',
    palette: PALETTE_PRESETS.prismCobalt,
    abilities: ['gravity_push', 'phase_blink'],
  },
  boss_debris_matriarch: {
    archetype: 'cyber_carrier',
    palette: PALETTE_PRESETS.steelAmber,
    abilities: ['holo_twin', 'orbit_shields'],
  },
  boss_orbital_shatter: {
    archetype: 'cryo_citadel',
    palette: PALETTE_PRESETS.cryoFrost,
    abilities: ['orbit_shields', 'adaptive_plating'],
  },
  boss_vector_colossus: {
    archetype: 'chrono_architect',
    palette: PALETTE_PRESETS.prismCobalt,
    abilities: ['core_overcharge', 'gravity_push'],
  },
  boss_tidal_dreadnought: {
    archetype: 'siege_dreadnought',
    palette: PALETTE_PRESETS.cryoFrost,
    abilities: ['adaptive_plating', 'gravity_push'],
  },
  boss_rift_bastion: {
    archetype: 'obsidian_titan',
    movementClass: 'dreadnought',
    palette: PALETTE_PRESETS.voidNeon,
    abilities: ['orbit_shields', 'core_overcharge'],
  },
  boss_apogee_warden: {
    archetype: 'cyber_carrier',
    palette: PALETTE_PRESETS.emeraldSpire,
    abilities: ['adaptive_plating', 'holo_twin'],
  },
  boss_pulsar_cruiser: {
    archetype: 'phantom_cruiser',
    palette: PALETTE_PRESETS.cryoFrost,
    abilities: ['phase_blink', 'orbit_shields'],
  },
  boss_zero_g_archon: {
    archetype: 'chrono_architect',
    palette: PALETTE_PRESETS.chronoPlatinum,
    abilities: ['gravity_push', 'phase_blink'],
  },
  boss_horizon_sovereign: {
    archetype: 'obsidian_titan',
    movementClass: 'cruiser',
    palette: PALETTE_PRESETS.prismCobalt,
    abilities: ['core_overcharge', 'orbit_shields'],
    scale: 1.06,
  },
  // ==================== ACT 8: КУЗНИЦА РОЯ (S71–S80) ====================
  boss_forge_warden: {
    archetype: 'siege_dreadnought',
    palette: PALETTE_PRESETS.crimsonForge,
    abilities: ['adaptive_plating', 'core_overcharge'],
  },
  boss_acid_behemoth: {
    archetype: 'bio_leviathan',
    palette: PALETTE_PRESETS.bioAcid,
    abilities: ['adaptive_plating', 'gravity_push'],
  },
  boss_slag_carrier: {
    archetype: 'cyber_carrier',
    palette: PALETTE_PRESETS.solarMolten,
    abilities: ['holo_twin', 'core_overcharge'],
  },
  boss_furnace_hydra: {
    archetype: 'bio_leviathan',
    palette: PALETTE_PRESETS.solarMolten,
    abilities: ['core_overcharge', 'holo_twin'],
  },
  boss_anvil_juggernaut: {
    archetype: 'siege_dreadnought',
    palette: PALETTE_PRESETS.steelAmber,
    abilities: ['gravity_push', 'adaptive_plating'],
  },
  boss_smelter_queen: {
    archetype: 'cyber_carrier',
    palette: PALETTE_PRESETS.crimsonForge,
    abilities: ['orbit_shields', 'holo_twin'],
  },
  boss_molten_seraph: {
    archetype: 'phantom_cruiser',
    palette: PALETTE_PRESETS.solarMolten,
    abilities: ['phase_blink', 'core_overcharge'],
  },
  boss_iron_leviathan: {
    archetype: 'siege_dreadnought',
    palette: PALETTE_PRESETS.steelAmber,
    abilities: ['adaptive_plating', 'orbit_shields'],
    scale: 1.05,
  },
  boss_corrosive_overlord: {
    archetype: 'obsidian_titan',
    movementClass: 'cruiser',
    palette: PALETTE_PRESETS.bioAcid,
    abilities: ['core_overcharge', 'gravity_push'],
  },
  boss_swarm_foundry: {
    archetype: 'cyber_carrier',
    movementClass: 'dreadnought',
    palette: PALETTE_PRESETS.crimsonForge,
    abilities: ['holo_twin', 'core_overcharge'],
    scale: 1.07,
  },
  // ==================== ACT 9: ХРОНО-СИНГУЛЯРНОСТЬ (S81–S90) ====================
  boss_chrono_sentinel: {
    archetype: 'chrono_architect',
    palette: PALETTE_PRESETS.chronoPlatinum,
    abilities: ['orbit_shields', 'phase_blink'],
  },
  boss_paradox_weaver: {
    archetype: 'phantom_cruiser',
    palette: PALETTE_PRESETS.voidNeon,
    abilities: ['holo_twin', 'phase_blink'],
  },
  boss_epoch_reaper: {
    archetype: 'obsidian_titan',
    movementClass: 'phantom',
    palette: PALETTE_PRESETS.crimsonForge,
    abilities: ['phase_blink', 'core_overcharge'],
  },
  boss_tachyon_monarch: {
    archetype: 'phantom_cruiser',
    palette: PALETTE_PRESETS.prismCobalt,
    abilities: ['phase_blink', 'gravity_push'],
  },
  boss_dilation_titan: {
    archetype: 'chrono_architect',
    movementClass: 'dreadnought',
    palette: PALETTE_PRESETS.prismCobalt,
    abilities: ['gravity_push', 'adaptive_plating'],
  },
  boss_echo_empress: {
    archetype: 'cyber_carrier',
    palette: PALETTE_PRESETS.voidNeon,
    abilities: ['holo_twin', 'orbit_shields'],
  },
  boss_temporal_hydra: {
    archetype: 'bio_leviathan',
    palette: PALETTE_PRESETS.chronoPlatinum,
    abilities: ['adaptive_plating', 'phase_blink'],
  },
  boss_hourglass_colossus: {
    archetype: 'siege_dreadnought',
    palette: PALETTE_PRESETS.chronoPlatinum,
    abilities: ['orbit_shields', 'gravity_push'],
  },
  boss_entropy_chronos: {
    archetype: 'obsidian_titan',
    movementClass: 'cruiser',
    palette: PALETTE_PRESETS.voidNeon,
    abilities: ['core_overcharge', 'phase_blink'],
  },
  boss_singularity_prime: {
    archetype: 'chrono_architect',
    movementClass: 'phantom',
    palette: PALETTE_PRESETS.obsidianGold,
    abilities: ['gravity_push', 'core_overcharge'],
    scale: 1.08,
  },
  // ==================== ACT 10: ПРЕДЕЛ ВЕЧНОСТИ (S91–S100) ====================
  boss_eternal_vanguard: {
    archetype: 'siege_dreadnought',
    palette: PALETTE_PRESETS.obsidianGold,
    abilities: ['adaptive_plating', 'orbit_shields'],
  },
  boss_void_harbinger: {
    archetype: 'phantom_cruiser',
    palette: PALETTE_PRESETS.voidNeon,
    abilities: ['phase_blink', 'holo_twin'],
  },
  boss_starfall_sovereign: {
    archetype: 'obsidian_titan',
    movementClass: 'cruiser',
    palette: PALETTE_PRESETS.solarMolten,
    abilities: ['core_overcharge', 'gravity_push'],
  },
  boss_astral_arbiter: {
    archetype: 'chrono_architect',
    palette: PALETTE_PRESETS.prismCobalt,
    abilities: ['orbit_shields', 'phase_blink'],
  },
  boss_nebula_emperor: {
    archetype: 'bio_leviathan',
    palette: PALETTE_PRESETS.crimsonForge,
    abilities: ['holo_twin', 'core_overcharge'],
  },
  boss_omega_citadel: {
    archetype: 'siege_dreadnought',
    palette: PALETTE_PRESETS.solarMolten,
    abilities: ['adaptive_plating', 'orbit_shields'],
    scale: 1.06,
  },
  boss_eclipse_seraphim: {
    archetype: 'phantom_cruiser',
    palette: PALETTE_PRESETS.chronoPlatinum,
    abilities: ['phase_blink', 'orbit_shields'],
  },
  boss_cosmic_architect: {
    archetype: 'chrono_architect',
    palette: PALETTE_PRESETS.emeraldSpire,
    abilities: ['holo_twin', 'gravity_push'],
  },
  boss_primal_absolute: {
    archetype: 'cyber_carrier',
    movementClass: 'phantom',
    palette: PALETTE_PRESETS.voidNeon,
    abilities: ['orbit_shields', 'core_overcharge'],
    scale: 1.08,
  },
  boss_eternity_apex: {
    archetype: 'obsidian_titan',
    movementClass: 'phantom',
    palette: PALETTE_PRESETS.obsidianGold,
    abilities: ['phase_blink', 'core_overcharge'],
    preferredNewAttacks: ['cross_beams', 'sweeping_arc', 'tracking_triple_shot', 'cluster_barrage'],
    scale: 1.12,
  },
};

function inferArchetypeFromBossType(bossType: EnemyType): BossVisualArchetype {
  const s = bossType.toLowerCase();
  if (s.includes('furnace') || s.includes('smelter') || s.includes('iron') || s.includes('foundry') || s.includes('anvil')) {
    return s.includes('smelter') || s.includes('foundry') ? 'cyber_carrier' : 'siege_dreadnought';
  }
  if (s.includes('cryo') || s.includes('ice') || s.includes('frost') || s.includes('shatter') || s.includes('prism')) {
    return 'cryo_citadel';
  }
  if (s.includes('hydra') || s.includes('leviathan') || s.includes('acid') || s.includes('corros') || s.includes('behemoth') || s.includes('bio') || s.includes('queen') || s.includes('devour')) {
    return 'bio_leviathan';
  }
  if (s.includes('carrier') || s.includes('matriarch') || s.includes('conveyor') || s.includes('smith') || s.includes('slag') || s.includes('engineer')) {
    return 'cyber_carrier';
  }
  if (s.includes('chrono') || s.includes('architect') || s.includes('paradox') || s.includes('hourglass') || s.includes('temporal') || s.includes('singularity') || s.includes('archon') || s.includes('arbiter')) {
    return 'chrono_architect';
  }
  if (s.includes('phantom') || s.includes('void') || s.includes('seraph') || s.includes('reaper') || s.includes('echo') || s.includes('harbinger') || s.includes('tachyon') || s.includes('cruiser') || s.includes('eclipse')) {
    return 'phantom_cruiser';
  }
  if (s.includes('sovereign') || s.includes('emperor') || s.includes('apex') || s.includes('absolute') || s.includes('omega') || s.includes('etern') || s.includes('monarch') || s.includes('starfall') || s.includes('overlord')) {
    return 'obsidian_titan';
  }
  return 'siege_dreadnought';
}

function inferPaletteFromBossType(
  bossType: EnemyType,
  archetype: BossVisualArchetype
): BossVisualPalette {
  const s = bossType.toLowerCase();
  if (s.includes('molten') || s.includes('furnace') || s.includes('smelter') || s.includes('forge') || s.includes('vulcan') || s.includes('solar') || s.includes('starfall')) {
    return PALETTE_PRESETS.solarMolten;
  }
  if (s.includes('chrono') || s.includes('temporal') || s.includes('paradox') || s.includes('hourglass') || s.includes('epoch')) {
    return PALETTE_PRESETS.chronoPlatinum;
  }
  if (s.includes('iron') || s.includes('anvil') || s.includes('bastion') || s.includes('vector') || s.includes('vanguard')) {
    return PALETTE_PRESETS.steelAmber;
  }
  if (s.includes('cryo') || s.includes('ice') || s.includes('zero_g') || s.includes('tidal') || s.includes('pulsar')) {
    return PALETTE_PRESETS.cryoFrost;
  }
  if (s.includes('acid') || s.includes('corros') || s.includes('hydra')) {
    return PALETTE_PRESETS.bioAcid;
  }
  if (s.includes('crimson') || s.includes('reaper') || s.includes('blood') || s.includes('slag')) {
    return PALETTE_PRESETS.crimsonForge;
  }
  if (s.includes('void') || s.includes('phantom') || s.includes('nebula') || s.includes('echo') || s.includes('eclipse')) {
    return PALETTE_PRESETS.voidNeon;
  }
  if (s.includes('etern') || s.includes('apex') || s.includes('sovereign') || s.includes('emperor') || s.includes('absolute') || s.includes('arbiter')) {
    return PALETTE_PRESETS.obsidianGold;
  }
  return ARCHETYPE_DEFAULT_PALETTE[archetype];
}

const ALL_SPECIAL_ABILITIES: BossSpecialAbilityId[] = [
  'phase_blink',
  'orbit_shields',
  'adaptive_plating',
  'gravity_push',
  'holo_twin',
  'core_overcharge',
];

const profileCache = new Map<EnemyType, BossOverhaulProfile>();

/**
 * Returns the complete overhaul profile (archetype, palette, movement/evasion, 2 new abilities, attack preferences)
 * deterministically for ANY Boss across Acts 1–10.
 */
export function getBossOverhaulProfile(bossType: EnemyType): BossOverhaulProfile {
  const cached = profileCache.get(bossType);
  if (cached) return cached;

  const curated = CURATED_BOSS_SPECS[bossType];
  const archetype = curated?.archetype ?? inferArchetypeFromBossType(bossType);
  const movementClass = curated?.movementClass ?? ARCHETYPE_DEFAULT_MOVEMENT[archetype];
  const palette = curated?.palette ?? inferPaletteFromBossType(bossType, archetype);

  let abilities: [BossSpecialAbilityId, BossSpecialAbilityId];
  if (curated?.abilities) {
    abilities = curated.abilities;
  } else {
    const h = hashBossId(bossType);
    const defaultPair = ARCHETYPE_DEFAULT_ABILITIES[archetype];
    const first = defaultPair[0];
    const secondCandidate = ALL_SPECIAL_ABILITIES[(h + 2) % ALL_SPECIAL_ABILITIES.length];
    const second = secondCandidate === first ? defaultPair[1] : secondCandidate;
    abilities = [first, second];
  }

  const preferredNewAttacks =
    curated?.preferredNewAttacks ?? ARCHETYPE_PREFERRED_ATTACKS[archetype];

  const profile: BossOverhaulProfile = {
    archetype,
    archetypeLabel: BOSS_ARCHETYPE_LABELS[archetype],
    movement: MOVEMENT_PROFILES[movementClass],
    abilities,
    preferredNewAttacks,
    palette,
    scale: curated?.scale ?? 1.0,
  };

  profileCache.set(bossType, profile);
  return profile;
}

/**
 * Computes accelerated, fair Boss heavy telegraph duration based on sector, phase, and lane count.
 * Act 1: ~1.10–1.20s; Late Acts & Phase 3: ~0.85–0.95s (hard floor 0.85s).
 */
export function getBossHeavyTelegraphDuration(
  sectorId: number,
  phase: 1 | 2 | 3,
  laneCount: 3 | 4,
  baseFactor = 1.0
): number {
  // Smoothly scale from 1.18s (Sector 1) down to 0.94s (Sector 60+)
  const sectorProgress = Math.max(0, Math.min(1, (sectorId - 1) / 55));
  const actBase = 1.18 - sectorProgress * 0.22;
  const phaseTrim = phase === 3 ? 0.08 : phase === 2 ? 0.04 : 0;
  const fourLaneBonus = laneCount === 4 ? 0.08 : 0;
  const raw = (actBase - phaseTrim) * baseFactor + fourLaneBonus;
  return Math.max(0.85, Math.min(1.24, raw));
}

/**
 * Computes accelerated Boss fast debuff telegraph duration.
 * Target: 0.55–0.65s (strict human-reaction floor >= 0.50s).
 */
export function getBossFastTelegraphDuration(
  sectorId: number,
  phase: 1 | 2 | 3,
  laneCount: 3 | 4
): number {
  const sectorProgress = Math.max(0, Math.min(1, (sectorId - 1) / 60));
  const base = 0.65 - sectorProgress * 0.06 - (phase === 3 ? 0.05 : phase === 2 ? 0.025 : 0);
  const fourLaneBonus = laneCount === 4 ? 0.05 : 0;
  return Math.max(0.5, Math.min(0.66, base + fourLaneBonus));
}

/**
 * Computes tighter pause between Boss attacks (-20% in Phase 2, -30% in Phase 3).
 */
export function getBossAttackPause(phase: 1 | 2 | 3, coreOverchargeActive: boolean): number {
  const base = phase === 3 ? 1.85 : phase === 2 ? 2.25 : 2.85;
  return coreOverchargeActive ? base * 0.72 : base;
}
