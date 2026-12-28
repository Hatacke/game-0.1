import type { BossDefeatAnimType, BossDefeatCinematicHud, EnemyType } from '../types/game';
import { renderBossFatalityCanvas } from '../render/bossFatalities';

export interface BossDefeatSubBlast {
  triggerTime: number;
  triggered: boolean;
  dx: number;
  dy: number;
  radius: number;
  age: number;
  duration: number;
  color: string;
}

export interface BossDefeatDebris {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  w: number;
  h: number;
  color: string;
  edgeColor: string;
  life: number;
  maxLife: number;
  kind: 'steel' | 'spark' | 'smoke' | 'voxel' | 'shard' | 'ember';
  trail: { x: number; y: number }[];
}

export interface BossDefeatImplosionStrand {
  angle: number;
  startDist: number;
  dist: number;
  speed: number;
  length: number;
  color: string;
  width: number;
}

export interface BossDefeatCrackBranch {
  triggerTime: number;
  points: { x: number; y: number }[];
  color: string;
  width: number;
}

export interface BossDefeatShockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  age: number;
  duration: number;
  color: string;
  lineWidth: number;
}

export interface BossDefeatCinematicState {
  // Decoupled Boss Snapshot (survives removing boss from combat `enemies` array)
  active: boolean;
  bossId: string;
  bossType: EnemyType;
  bossName: string;
  x: number;
  y: number;
  width: number;
  height: number;
  radius: number;
  primaryColor: string;
  bossPhase: 1 | 2 | 3;
  omega: boolean;
  sectorPrimary: string;
  accentColor: string;
  animType: BossDefeatAnimType;
  finisherLabel: string;
  bannerTitle: string;

  // Real-time timeline (never stalled by slow-mo timeScale)
  elapsed: number;
  startedAt: number;
  defeatStartedAt: number;
  duration: number;
  climaxTime: number;
  bannerTime: number;
  hitStopDuration: number;
  timeScale: number;
  hitStopPlayed: boolean;
  climaxTriggered: boolean;
  secondaryClimaxTriggered: boolean;
  bannerTriggered: boolean;
  vortexSnapTriggered: boolean;
  bisectAngle: number;
  continuousSparkAccum: number;

  // Visual state
  screenFlashAlpha: number;
  screenFlashColor: string;
  heroAuraTimer: number;
  heroAuraDuration: number;
  subBlasts: BossDefeatSubBlast[];
  debris: BossDefeatDebris[];
  implosionStrands: BossDefeatImplosionStrand[];
  cracks: BossDefeatCrackBranch[];
  shockwaves: BossDefeatShockwave[];
}

export const BOSS_DEFEAT_FAILSAFE_MS = 4100;
const MAX_CINEMATIC_DEBRIS = 56;

function pushDebris(state: BossDefeatCinematicState, item: BossDefeatDebris) {
  if (state.debris.length >= MAX_CINEMATIC_DEBRIS) return;
  state.debris.push(item);
}

function safeCallback(label: string, fn: () => void) {
  try {
    fn();
  } catch (err) {
    console.error(`[bossDefeatCinematic] ${label} error:`, err);
  }
}

export interface BossDefeatStepCallbacks {
  onHitStop: () => void;
  onSubBlast: (animType: BossDefeatAnimType, stepIndex: number, totalSteps: number) => void;
  onClimax: (animType: BossDefeatAnimType) => void;
  onBannerShow: () => void;
  onShake: (intensity: number) => void;
  onVibrate: (pattern: number | number[]) => void;
}

export const ALL_BOSS_DEFEAT_ANIMS: readonly BossDefeatAnimType[] = [
  'chain_detonation',
  'gravity_crush',
  'reactor_collapse',
  'sonic_shatter',
  'orbital_annihilation',
  'nano_swarm_consume',
  'plasma_bisection',
  'hyperdrive_overload',
  'cryo_shatter',
  'laser_grid_slice',
  'singularity_implosion',
  'fusion_corona',
  'rift_collapse',
  'emp_execution',
  'solar_meltdown',
  'chrono_fracture',
  'antimatter_collapse',
  'orbital_barrage',
  'acid_dissolve',
  'quantum_vaporize',
];

/**
 * Deterministic shuffled 100-Boss fatality schedule across Sectors 1–100 (Acts 1–10).
 * Guaranteed properties:
 * - Every one of the 20 fatalities appears EXACTLY 5 times across Sectors 1–100.
 * - All 6 new fatalities appear right from Acts 1–2 (Sectors 1–12).
 * - ZERO consecutive sectors anywhere in Acts 1–10 share the same fatality.
 */
const CAMPAIGN_SHUFFLED_INDICES: readonly number[] = [
  // Sectors 1–20 (Acts 1–2): all 20 distinct, showcasing the 6 new fatalities early
  0, 1, 6, 3, 2, 5, 8, 7, 14, 9, 4, 11, 10, 13, 12, 15, 17, 16, 18, 19,
  // Sectors 21–40 (Acts 3–4): all 20 distinct, starts with 7 != 19
  7, 14, 1, 17, 9, 4, 18, 11, 0, 16, 3, 12, 19, 5, 10, 15, 6, 13, 2, 8,
  // Sectors 41–60 (Acts 5–6): all 20 distinct, starts with 11 != 8
  11, 6, 19, 3, 15, 0, 13, 7, 16, 1, 18, 4, 9, 14, 2, 10, 5, 17, 8, 12,
  // Sectors 61–80 (Acts 7–8): all 20 distinct, starts with 9 != 12
  9, 18, 5, 16, 4, 11, 15, 1, 19, 6, 14, 3, 10, 17, 7, 0, 12, 8, 13, 2,
  // Sectors 81–100 (Acts 9–10): all 20 distinct, starts with 5 != 2
  5, 10, 17, 1, 14, 9, 19, 12, 3, 18, 7, 15, 0, 11, 8, 16, 4, 6, 13, 2,
];

/**
 * Direct Boss-type mapping across all 20 fatalities for non-campaign modes
 * (Deep Raid, Base Siege, Boss Hunt, custom arenas).
 */
const BOSS_ANIM_MAP: Partial<Record<EnemyType, BossDefeatAnimType>> = {
  // Act I
  boss_perimeter: 'chain_detonation',
  boss_engineer: 'gravity_crush',
  boss_core: 'plasma_bisection',
  boss_cryo: 'sonic_shatter',
  boss_architect: 'reactor_collapse',
  boss_void: 'nano_swarm_consume',
  boss_helios: 'solar_meltdown',
  boss_omega: 'hyperdrive_overload',
  boss_vulcan: 'fusion_corona',
  boss_stormbird: 'laser_grid_slice',

  // Act II
  boss_matriarch: 'orbital_annihilation',
  boss_corrosion_hydra: 'acid_dissolve',
  boss_magnet_colossus: 'singularity_implosion',
  boss_arsenal: 'emp_execution',
  boss_chronos_x: 'chrono_fracture',
  boss_megaconveyor: 'chain_detonation',
  boss_stardevourer: 'orbital_barrage',
  boss_nexus_abs: 'antimatter_collapse',
  boss_ice_leviathan: 'cryo_shatter',
  boss_phantom_dreadnought: 'quantum_vaporize',

  // Act III
  boss_energy_devourer: 'hyperdrive_overload',
  boss_mirror_emperor: 'laser_grid_slice',
  boss_titan_rammer: 'gravity_crush',
  boss_swarm_smith: 'orbital_barrage',
  boss_triple_singularity: 'singularity_implosion',
  boss_entropy_lord: 'orbital_annihilation',
  boss_high_inquisitor: 'plasma_bisection',
  boss_primal_source: 'fusion_corona',

  // Act IV
  boss_rift_sentinel: 'reactor_collapse',
  boss_quantum_hydra: 'quantum_vaporize',

  // Act V
  boss_void_empress: 'rift_collapse',
  boss_tachyon_titan: 'plasma_bisection',
  boss_astral_weaver: 'quantum_vaporize',
  boss_entropy_engine: 'sonic_shatter',
  boss_eclipse_monarch: 'chrono_fracture',
  boss_omega_prime: 'chain_detonation',
  boss_reality_eater: 'emp_execution',
  boss_beyond_absolute: 'antimatter_collapse',
  boss_abyss_warden: 'singularity_implosion',
  boss_astral_seraph: 'gravity_crush',

  // Act VI
  boss_gravity_archon: 'gravity_crush',
  boss_dark_forge_titan: 'orbital_annihilation',
  boss_prism_sovereign: 'laser_grid_slice',
  boss_pulsar_leviathan: 'solar_meltdown',
  boss_chrono_nemesis: 'chrono_fracture',
  boss_crimson_behemoth: 'chain_detonation',
  boss_supernova_avatar: 'fusion_corona',
  boss_eternal_horizon: 'orbital_barrage',
  boss_astral_colossus: 'reactor_collapse',
  boss_rift_overlord: 'rift_collapse',

  // Act 7: Осколки Горизонта (S61–S70)
  boss_grav_horizon: 'gravity_crush',
  boss_debris_matriarch: 'chain_detonation',
  boss_orbital_shatter: 'cryo_shatter',
  boss_vector_colossus: 'laser_grid_slice',
  boss_tidal_dreadnought: 'sonic_shatter',
  boss_rift_bastion: 'rift_collapse',
  boss_apogee_warden: 'orbital_annihilation',
  boss_pulsar_cruiser: 'emp_execution',
  boss_zero_g_archon: 'singularity_implosion',
  boss_horizon_sovereign: 'orbital_barrage',

  // Act 8: Кузница Роя (S71–S80)
  boss_forge_warden: 'plasma_bisection',
  boss_acid_behemoth: 'acid_dissolve',
  boss_slag_carrier: 'chain_detonation',
  boss_furnace_hydra: 'solar_meltdown',
  boss_anvil_juggernaut: 'gravity_crush',
  boss_smelter_queen: 'fusion_corona',
  boss_molten_seraph: 'solar_meltdown',
  boss_iron_leviathan: 'reactor_collapse',
  boss_corrosive_overlord: 'acid_dissolve',
  boss_swarm_foundry: 'orbital_annihilation',

  // Act 9: Хроно-Сингулярность (S81–S90)
  boss_chrono_sentinel: 'chrono_fracture',
  boss_paradox_weaver: 'quantum_vaporize',
  boss_epoch_reaper: 'plasma_bisection',
  boss_tachyon_monarch: 'hyperdrive_overload',
  boss_dilation_titan: 'gravity_crush',
  boss_echo_empress: 'sonic_shatter',
  boss_temporal_hydra: 'chrono_fracture',
  boss_hourglass_colossus: 'emp_execution',
  boss_entropy_chronos: 'antimatter_collapse',
  boss_singularity_prime: 'singularity_implosion',

  // Act 10: Предел Вечности (S91–S100)
  boss_eternal_vanguard: 'orbital_barrage',
  boss_void_harbinger: 'rift_collapse',
  boss_starfall_sovereign: 'fusion_corona',
  boss_astral_arbiter: 'laser_grid_slice',
  boss_nebula_emperor: 'nano_swarm_consume',
  boss_omega_citadel: 'solar_meltdown',
  boss_eclipse_seraphim: 'quantum_vaporize',
  boss_cosmic_architect: 'chrono_fracture',
  boss_primal_absolute: 'antimatter_collapse',
  boss_eternity_apex: 'orbital_annihilation',

  // Bonus / Deep Raid / Endless legacy bosses
  boss_prism: 'sonic_shatter',
  boss_singularity: 'gravity_crush',
  boss_magnetar: 'emp_execution',
  boss_hydra: 'nano_swarm_consume',
  boss_crimson: 'laser_grid_slice',
  boss_chronos: 'hyperdrive_overload',
  boss_eternity: 'fusion_corona',
};

function stableBossHash(input: string, salt = 0): number {
  let hash = (salt | 0) * 31 + 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

export function resolveBossDefeatAnimType(
  bossType: EnemyType | string,
  sectorId?: number,
  explicitAnimType?: BossDefeatAnimType,
  endlessWaveIdx?: number
): BossDefeatAnimType {
  if (explicitAnimType && ALL_BOSS_DEFEAT_ANIMS.includes(explicitAnimType)) {
    return explicitAnimType;
  }

  const safeType = String(bossType || 'boss_unknown');

  // In Endless mode, rotate deterministically across all 20 animations by wave + boss
  if (typeof endlessWaveIdx === 'number' && endlessWaveIdx >= 0) {
    const idx = stableBossHash(safeType, endlessWaveIdx + 1) % ALL_BOSS_DEFEAT_ANIMS.length;
    return ALL_BOSS_DEFEAT_ANIMS[idx] ?? 'chain_detonation';
  }

  // Campaign Sectors 1–100: shuffled 100-boss table (exact uniform 5× each of 20, 0 adjacent repeats)
  if (typeof sectorId === 'number' && Number.isFinite(sectorId)) {
    const s = Math.floor(sectorId);
    if (s >= 1 && s <= CAMPAIGN_SHUFFLED_INDICES.length) {
      const animIdx = CAMPAIGN_SHUFFLED_INDICES[s - 1];
      const chosen = ALL_BOSS_DEFEAT_ANIMS[animIdx];
      if (chosen) return chosen;
    }
  }

  // Direct boss type mapping (for Deep Raid / Base Siege / custom boss IDs)
  const mapped = BOSS_ANIM_MAP[safeType as EnemyType];
  if (mapped && ALL_BOSS_DEFEAT_ANIMS.includes(mapped)) {
    return mapped;
  }

  // Iron-clad deterministic hash fallback across all 20 animations — NEVER returns undefined
  const fallbackIdx =
    stableBossHash(safeType, typeof sectorId === 'number' && Number.isFinite(sectorId) ? sectorId : 1) %
    ALL_BOSS_DEFEAT_ANIMS.length;
  return ALL_BOSS_DEFEAT_ANIMS[fallbackIdx] ?? 'chain_detonation';
}

export function getBossDefeatAnimAccent(animType: BossDefeatAnimType): string {
  switch (animType) {
    case 'chain_detonation':
      return '#FB923C';
    case 'reactor_collapse':
      return '#22D3EE';
    case 'rift_collapse':
      return '#D946EF';
    case 'cryo_shatter':
      return '#7DD3FC';
    case 'orbital_annihilation':
      return '#38BDF8';
    case 'plasma_bisection':
      return '#FB7185';
    case 'singularity_implosion':
      return '#A855F7';
    case 'emp_execution':
      return '#67E8F9';
    case 'solar_meltdown':
      return '#F97316';
    case 'chrono_fracture':
      return '#E2E8F0';
    case 'antimatter_collapse':
      return '#F8FAFC';
    case 'orbital_barrage':
      return '#38BDF8';
    case 'acid_dissolve':
      return '#4ADE80';
    case 'quantum_vaporize':
      return '#C084FC';
    case 'gravity_crush':
      return '#C084FC';
    case 'sonic_shatter':
      return '#2DD4BF';
    case 'nano_swarm_consume':
      return '#10B981';
    case 'hyperdrive_overload':
      return '#38BDF8';
    case 'laser_grid_slice':
      return '#F43F5E';
    case 'fusion_corona':
      return '#F59E0B';
  }
}

export function getBossDefeatFinisherLabel(animType: BossDefeatAnimType): string {
  switch (animType) {
    case 'chain_detonation':
      return 'ЦЕПНАЯ ДЕТОНАЦИЯ';
    case 'reactor_collapse':
      return 'КОЛЛАПС ЯДРА';
    case 'rift_collapse':
      return 'ПРОСТРАНСТВЕННЫЙ РАЗЛОМ';
    case 'cryo_shatter':
      return 'КРИО-РАСКОЛ БРОНИ';
    case 'orbital_annihilation':
      return 'ОРБИТАЛЬНАЯ АННИГИЛЯЦИЯ';
    case 'plasma_bisection':
      return 'РАССЕЧЕНИЕ ПОПОЛАМ';
    case 'singularity_implosion':
      return 'СИНГУЛЯРНАЯ КАЗНЬ';
    case 'emp_execution':
      return 'ЭМИ-ПЕРЕГРУЗКА';
    case 'solar_meltdown':
      return 'СОЛНЕЧНОЕ РАСПЛАВЛЕНИЕ';
    case 'chrono_fracture':
      return 'ХРОНО-РАСПАД';
    case 'antimatter_collapse':
      return 'АНТИМАТЕРИАЛЬНЫЙ КОЛЛАПС';
    case 'orbital_barrage':
      return 'ОРБИТАЛЬНЫЙ КОВРОВЫЙ УДАР';
    case 'acid_dissolve':
      return 'КИСЛОТНОЕ РАСТВОРЕНИЕ';
    case 'quantum_vaporize':
      return 'КВАНТОВОЕ ИСПАРЕНИЕ';
    case 'gravity_crush':
      return 'ГРАВИТАЦИОННЫЙ ПРЕСС';
    case 'sonic_shatter':
      return 'РЕЗОНАНСНЫЙ РАСПАД';
    case 'nano_swarm_consume':
      return 'НАНО-ПОГЛОЩЕНИЕ';
    case 'hyperdrive_overload':
      return 'ГИПЕР-ПЕРЕГРУЗКА';
    case 'laser_grid_slice':
      return 'ЛАЗЕРНАЯ РЕШЁТКА';
    case 'fusion_corona':
      return 'ТЕРМОЯДЕРНАЯ КОРОНА';
  }
}

export function createBossDefeatCinematic(params: {
  bossId?: string;
  bossType: EnemyType;
  bossName: string;
  sectorId: number;
  x: number;
  y: number;
  radius: number;
  bossPhase: 1 | 2 | 3;
  omega: boolean;
  sectorPrimary: string;
  accentColor: string;
  explicitAnimType?: BossDefeatAnimType;
  endlessWaveIdx?: number;
}): BossDefeatCinematicState {
  const animType = resolveBossDefeatAnimType(
    params.bossType,
    params.sectorId,
    params.explicitAnimType,
    params.endlessWaveIdx
  );

  const climaxTime =
    animType === 'chain_detonation'
      ? 1.75
      : animType === 'rift_collapse'
        ? 1.5
        : animType === 'orbital_annihilation'
          ? 0.9
          : animType === 'plasma_bisection'
            ? 0.14
            : animType === 'singularity_implosion'
              ? 2.2
              : animType === 'emp_execution'
                ? 1.7
                : animType === 'solar_meltdown'
                  ? 1.6
                  : animType === 'gravity_crush'
                    ? 2.1
                    : animType === 'sonic_shatter'
                      ? 1.5
                      : animType === 'nano_swarm_consume'
                        ? 1.8
                        : animType === 'hyperdrive_overload'
                          ? 1.4
                          : animType === 'laser_grid_slice'
                            ? 1.6
                            : animType === 'fusion_corona'
                              ? 1.5
                              : 1.6;

  const duration = 3.55;
  const bannerTime =
    animType === 'orbital_annihilation'
      ? 1.75
      : animType === 'plasma_bisection'
        ? 1.95
        : animType === 'singularity_implosion'
          ? 2.05
          : animType === 'gravity_crush'
            ? 2.18
            : animType === 'rift_collapse'
              ? 1.7
              : Math.min(2.05, climaxTime + 0.18);

  const bannerTitle = 'БОСС УНИЧТОЖЕН!';
  const finisherLabel = getBossDefeatFinisherLabel(animType);
  const safeX = Number.isFinite(params.x) ? params.x : 180;
  const safeY = Number.isFinite(params.y) ? params.y : 165;
  const r = Number.isFinite(params.radius) && params.radius > 0
    ? Math.max(38, Math.min(90, params.radius))
    : 46;
  const now = performance.now();

  // Build sub-blast / audio cue timeline for pre-climax escalation
  const subBlasts: BossDefeatSubBlast[] = [];
  if (
    animType === 'chain_detonation' ||
    animType === 'reactor_collapse' ||
    animType === 'rift_collapse' ||
    animType === 'cryo_shatter'
  ) {
    const subBlastCount = animType === 'chain_detonation' ? 6 : 5;
    for (let i = 0; i < subBlastCount; i++) {
      const t = 0.2 + ((climaxTime - 0.34) * i) / Math.max(1, subBlastCount - 1);
      const angle = (i * 2.39996 + 0.4) % (Math.PI * 2);
      const dist = r * (0.18 + ((i * 37) % 100) / 145);
      subBlasts.push({
        triggerTime: t,
        triggered: false,
        dx: Math.cos(angle) * dist,
        dy: Math.sin(angle) * dist * 0.78,
        radius: 16 + (i % 3) * 8 + i * 1.4,
        age: 0,
        duration: 0.42,
        color:
          animType === 'chain_detonation'
            ? i % 2 === 0
              ? '#FB923C'
              : '#FDE047'
            : animType === 'reactor_collapse'
              ? i % 2 === 0
                ? '#22D3EE'
                : '#C084FC'
              : animType === 'rift_collapse'
                ? i % 2 === 0
                  ? '#22D3EE'
                  : '#EC4899'
                : i % 2 === 0
                  ? '#7DD3FC'
                  : '#E0F2FE',
      });
    }
  } else if (animType === 'orbital_annihilation') {
    // 3 targeting lock pips at 0.16s, 0.42s, 0.68s
    [0.16, 0.42, 0.68].forEach((trig, i) => {
      subBlasts.push({
        triggerTime: trig,
        triggered: false,
        dx: 0,
        dy: 0,
        radius: 18 + i * 6,
        age: 0,
        duration: 0.3,
        color: i === 2 ? '#FDE047' : '#38BDF8',
      });
    });
  } else if (animType === 'plasma_bisection') {
    // Crackling spark ticks during the dramatic pause (0.55s, 0.85s, 1.15s, 1.5s)
    [0.55, 0.85, 1.15, 1.5].forEach((trig, i) => {
      subBlasts.push({
        triggerTime: trig,
        triggered: false,
        dx: (i - 1.5) * 18,
        dy: (i - 1.5) * -10,
        radius: 14,
        age: 0,
        duration: 0.25,
        color: '#FB7185',
      });
    });
  } else if (animType === 'singularity_implosion') {
    // Deep gravity pull pulses (0.28s, 0.68s, 1.1s, 1.52s, 1.88s)
    [0.28, 0.68, 1.1, 1.52, 1.88].forEach((trig) => {
      subBlasts.push({
        triggerTime: trig,
        triggered: false,
        dx: 0,
        dy: 0,
        radius: 18,
        age: 0,
        duration: 0.3,
        color: '#A855F7',
      });
    });
  } else if (animType === 'emp_execution') {
    // High-voltage arc crackle hits (0.18s -> 1.48s)
    for (let i = 0; i < 6; i++) {
      subBlasts.push({
        triggerTime: 0.18 + i * 0.25,
        triggered: false,
        dx: 0,
        dy: 0,
        radius: 16,
        age: 0,
        duration: 0.26,
        color: '#67E8F9',
      });
    }
  } else if (animType === 'solar_meltdown' || animType === 'fusion_corona') {
    // Accelerating turbine / plasma corona flare steps (0.2s -> 1.32s)
    for (let i = 0; i < 5; i++) {
      subBlasts.push({
        triggerTime: 0.2 + i * 0.27,
        triggered: false,
        dx: 0,
        dy: 0,
        radius: 18,
        age: 0,
        duration: 0.3,
        color: animType === 'fusion_corona' ? '#F59E0B' : '#F97316',
      });
    }
  } else if (animType === 'gravity_crush') {
    // Crushing pressure pulses while planes grind inward (0.25 -> 1.35s) + filament hum (1.72s)
    [0.24, 0.52, 0.82, 1.12, 1.42, 1.76].forEach((trig, i) => {
      subBlasts.push({
        triggerTime: trig,
        triggered: false,
        dx: 0,
        dy: (i % 2 === 0 ? -1 : 1) * (r * 0.45),
        radius: 16,
        age: 0,
        duration: 0.28,
        color: i % 2 === 0 ? '#C084FC' : '#FBBF24',
      });
    });
  } else if (animType === 'sonic_shatter') {
    // 5 rapid ultrasonic resonance pulses (0.18 -> 1.26s)
    for (let i = 0; i < 5; i++) {
      subBlasts.push({
        triggerTime: 0.18 + i * 0.26,
        triggered: false,
        dx: 0,
        dy: 0,
        radius: 18,
        age: 0,
        duration: 0.26,
        color: '#2DD4BF',
      });
    }
  } else if (animType === 'nano_swarm_consume') {
    // Rapid swarm consumption ticks (0.22 -> 1.52s)
    for (let i = 0; i < 6; i++) {
      const a = i * 1.1;
      subBlasts.push({
        triggerTime: 0.22 + i * 0.25,
        triggered: false,
        dx: Math.cos(a) * r * 0.42,
        dy: Math.sin(a) * r * 0.36,
        radius: 14,
        age: 0,
        duration: 0.26,
        color: i % 2 === 0 ? '#10B981' : '#2DD4BF',
      });
    }
  } else if (animType === 'hyperdrive_overload') {
    // Accelerating FTL spool-up pulses (0.18 -> 1.18s)
    [0.18, 0.44, 0.72, 0.96, 1.18].forEach((trig) => {
      subBlasts.push({
        triggerTime: trig,
        triggered: false,
        dx: 0,
        dy: 0,
        radius: 16,
        age: 0,
        duration: 0.24,
        color: '#38BDF8',
      });
    });
  } else if (animType === 'laser_grid_slice') {
    // 6 laser slice beats (0.14 -> 0.89s) + 5 cascading micro-detonations (1.65 -> 2.35s)
    for (let i = 0; i < 6; i++) {
      subBlasts.push({
        triggerTime: 0.14 + i * 0.14,
        triggered: false,
        dx: (i - 2.5) * 14,
        dy: ((i % 2 === 0 ? -1 : 1) * 14),
        radius: 14,
        age: 0,
        duration: 0.22,
        color: '#F43F5E',
      });
    }
    const cascadeOffsets: [number, number][] = [
      [-r * 0.48, -r * 0.36],
      [r * 0.44, -r * 0.3],
      [-r * 0.35, r * 0.38],
      [r * 0.42, r * 0.32],
      [0, 0],
    ];
    cascadeOffsets.forEach(([dx, dy], i) => {
      subBlasts.push({
        triggerTime: 1.66 + i * 0.16,
        triggered: false,
        dx,
        dy,
        radius: 22 + i * 4,
        age: 0,
        duration: 0.36,
        color: i === 4 ? '#FFFFFF' : '#FB7185',
      });
    });
  } else {
    // Endgame 5 fatalities (chrono_fracture, antimatter_collapse, orbital_barrage, acid_dissolve, quantum_vaporize)
    const count = animType === 'orbital_barrage' ? 6 : 5;
    for (let i = 0; i < count; i++) {
      const a = i * 1.45;
      subBlasts.push({
        triggerTime: 0.2 + i * ((climaxTime - 0.35) / Math.max(1, count - 1)),
        triggered: false,
        dx: Math.cos(a) * r * 0.35,
        dy: Math.sin(a) * r * 0.3,
        radius: 16,
        age: 0,
        duration: 0.28,
        color: getBossDefeatAnimAccent(animType),
      });
    }
  }

  // Inward strands for reactor_collapse & singularity_implosion
  const implosionStrands: BossDefeatImplosionStrand[] = [];
  if (animType === 'reactor_collapse' || animType === 'singularity_implosion') {
    const strandCount = 18;
    for (let i = 0; i < strandCount; i++) {
      const angle = (Math.PI * 2 * i) / strandCount + (Math.random() - 0.5) * 0.12;
      const startDist = 110 + Math.random() * 220;
      implosionStrands.push({
        angle,
        startDist,
        dist: startDist,
        speed: 140 + Math.random() * 185,
        length: 14 + Math.random() * 24,
        color:
          animType === 'singularity_implosion'
            ? i % 3 === 0
              ? '#FBBF24'
              : i % 3 === 1
                ? '#C084FC'
                : '#E9D5FF'
            : i % 3 === 0
              ? '#E879F9'
              : i % 3 === 1
                ? '#22D3EE'
                : '#A855F7',
        width: 1.5 + Math.random() * 1.5,
      });
    }
  }

  // Luminous fracture branches for cryo_shatter
  const cracks: BossDefeatCrackBranch[] = [];
  if (animType === 'cryo_shatter') {
    const branchCount = 9;
    for (let i = 0; i < branchCount; i++) {
      const baseAngle = (Math.PI * 2 * i) / branchCount + (Math.random() - 0.5) * 0.25;
      const pts: { x: number; y: number }[] = [{ x: 0, y: 0 }];
      let cx = 0;
      let cy = 0;
      const segs = 4;
      for (let s = 1; s <= segs; s++) {
        const stepR = (r * 1.18) / segs;
        const a = baseAngle + (Math.random() - 0.5) * 0.52;
        cx += Math.cos(a) * stepR;
        cy += Math.sin(a) * stepR * 0.85;
        pts.push({ x: cx, y: cy });
      }
      cracks.push({
        triggerTime: 0.18 + (1.28 * i) / branchCount,
        points: pts,
        color: i % 3 === 0 ? '#FFFFFF' : i % 3 === 1 ? '#67E8F9' : '#38BDF8',
        width: i % 2 === 0 ? 2.4 : 1.7,
      });
    }
  }

  return {
    active: true,
    bossId: params.bossId || `${params.bossType}_${Math.round(now)}`,
    bossType: params.bossType,
    bossName: params.bossName,
    x: safeX,
    y: safeY,
    width: r * 2,
    height: r * 2,
    radius: r,
    primaryColor: params.sectorPrimary,
    bossPhase: params.bossPhase,
    omega: params.omega,
    sectorPrimary: params.sectorPrimary,
    accentColor: getBossDefeatAnimAccent(animType),
    animType,
    finisherLabel,
    bannerTitle,
    elapsed: 0,
    startedAt: now,
    defeatStartedAt: now,
    duration,
    climaxTime,
    bannerTime,
    hitStopDuration: 0.12,
    timeScale: 0,
    hitStopPlayed: false,
    climaxTriggered: false,
    secondaryClimaxTriggered: false,
    bannerTriggered: false,
    vortexSnapTriggered: false,
    bisectAngle: -0.52,
    continuousSparkAccum: 0,
    screenFlashAlpha: 0.68,
    screenFlashColor: '#FFFFFF',
    heroAuraTimer: 0,
    heroAuraDuration: 2.2,
    subBlasts,
    debris: [],
    implosionStrands,
    cracks,
    shockwaves: [
      {
        x: safeX,
        y: safeY,
        radius: r * 0.5,
        maxRadius: r * 2.3,
        age: 0,
        duration: 0.42,
        color: '#FFFFFF',
        lineWidth: 4,
      },
    ],
  };
}

export function getBossDefeatHudSnapshot(
  state: BossDefeatCinematicState | null
): BossDefeatCinematicHud | null {
  if (!state || !state.active) return null;
  return {
    active: true,
    progress: Math.min(1, state.elapsed / state.duration),
    bannerVisible: state.bannerTriggered,
    bannerTitle: state.bannerTitle,
    bossName: state.bossName,
    finisherLabel: state.finisherLabel,
    animType: state.animType,
    accentColor: state.accentColor,
  };
}

function spawnChainClimaxDebris(state: BossDefeatCinematicState) {
  state.shockwaves.push(
    {
      x: state.x,
      y: state.y,
      radius: 10,
      maxRadius: 340,
      age: 0,
      duration: 0.72,
      color: '#FDE047',
      lineWidth: 7,
    },
    {
      x: state.x,
      y: state.y,
      radius: 4,
      maxRadius: 270,
      age: 0,
      duration: 0.92,
      color: '#FB923C',
      lineWidth: 4.5,
    }
  );

  for (let i = 0; i < 12; i++) {
    const a = (Math.PI * 2 * i) / 12 + (Math.random() - 0.5) * 0.25;
    const spd = 110 + Math.random() * 240;
    pushDebris(state, {
      x: state.x + (Math.random() - 0.5) * 26,
      y: state.y + (Math.random() - 0.5) * 22,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() > 0.5 ? 1 : -1) * (5 + Math.random() * 10),
      w: 8 + Math.random() * 11,
      h: 5 + Math.random() * 7,
      color: i % 3 === 0 ? '#475569' : i % 3 === 1 ? '#64748B' : '#334155',
      edgeColor: i % 2 === 0 ? '#FB923C' : '#FDE047',
      life: 0,
      maxLife: 1.05 + Math.random() * 0.35,
      kind: 'steel',
      trail: [],
    });
  }

  for (let i = 0; i < 16; i++) {
    const a = Math.random() * Math.PI * 2;
    const spd = 150 + Math.random() * 340;
    pushDebris(state, {
      x: state.x + (Math.random() - 0.5) * 18,
      y: state.y + (Math.random() - 0.5) * 18,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      rot: a,
      vRot: 0,
      w: 3 + Math.random() * 3.5,
      h: 2,
      color: i % 3 === 0 ? '#FEF08A' : i % 3 === 1 ? '#FB923C' : '#EF4444',
      edgeColor: '#FFFFFF',
      life: 0,
      maxLife: 0.72 + Math.random() * 0.52,
      kind: 'spark',
      trail: [],
    });
  }
}

function spawnReactorSupernova(state: BossDefeatCinematicState) {
  state.shockwaves.push(
    {
      x: state.x,
      y: state.y,
      radius: 6,
      maxRadius: 430,
      age: 0,
      duration: 0.95,
      color: '#22D3EE',
      lineWidth: 9,
    },
    {
      x: state.x,
      y: state.y,
      radius: 2,
      maxRadius: 340,
      age: 0,
      duration: 1.1,
      color: '#E879F9',
      lineWidth: 5,
    }
  );

  for (let i = 0; i < 28; i++) {
    const a = (Math.PI * 2 * i) / 28 + (Math.random() - 0.5) * 0.14;
    const spd = 140 + Math.random() * 320;
    pushDebris(state, {
      x: state.x,
      y: state.y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      rot: a,
      vRot: 0,
      w: 4 + Math.random() * 4.5,
      h: 2.5,
      color: i % 3 === 0 ? '#FFFFFF' : i % 3 === 1 ? '#22D3EE' : '#C084FC',
      edgeColor: '#E0F2FE',
      life: 0,
      maxLife: 0.8 + Math.random() * 0.52,
      kind: 'spark',
      trail: [],
    });
  }
}

function spawnCryoShatterShards(state: BossDefeatCinematicState) {
  state.shockwaves.push(
    {
      x: state.x,
      y: state.y,
      radius: 12,
      maxRadius: 320,
      age: 0,
      duration: 0.78,
      color: '#7DD3FC',
      lineWidth: 6,
    },
    {
      x: state.x,
      y: state.y,
      radius: 6,
      maxRadius: 230,
      age: 0,
      duration: 0.9,
      color: '#E0F2FE',
      lineWidth: 3.5,
    }
  );

  const shardCount = 16;
  for (let i = 0; i < shardCount; i++) {
    const a = (Math.PI * 2 * i) / shardCount + (Math.random() - 0.5) * 0.22;
    const spd = 95 + Math.random() * 195;
    pushDebris(state, {
      x: state.x + Math.cos(a) * (8 + Math.random() * 18),
      y: state.y + Math.sin(a) * (8 + Math.random() * 16),
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      rot: a + Math.random(),
      vRot: (Math.random() > 0.5 ? 1 : -1) * (3.5 + Math.random() * 6),
      w: 11 + Math.random() * 9,
      h: 7 + Math.random() * 6,
      color: i % 3 === 0 ? '#38BDF8' : i % 3 === 1 ? '#BAE6FD' : '#67E8F9',
      edgeColor: '#FFFFFF',
      life: 0,
      maxLife: 1.18 + Math.random() * 0.25,
      kind: 'shard',
      trail: [],
    });
  }

  for (let i = 0; i < 14; i++) {
    const a = Math.random() * Math.PI * 2;
    const spd = 80 + Math.random() * 210;
    pushDebris(state, {
      x: state.x,
      y: state.y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      rot: a,
      vRot: 0,
      w: 3.5,
      h: 3.5,
      color: '#E0F2FE',
      edgeColor: '#7DD3FC',
      life: 0,
      maxLife: 0.75 + Math.random() * 0.4,
      kind: 'spark',
      trail: [],
    });
  }
}

function spawnDualBisectionExplosions(state: BossDefeatCinematicState) {
  const angle = state.bisectAngle;
  const nx = -Math.sin(angle);
  const ny = Math.cos(angle);
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const sepDist = state.radius * 0.95 + 22;

  for (const side of [-1, 1] as const) {
    const bx = state.x + nx * side * sepDist + dx * side * 8;
    const by = state.y + ny * side * sepDist + dy * side * 8;
    state.shockwaves.push(
      {
        x: bx,
        y: by,
        radius: 8,
        maxRadius: 230,
        age: 0,
        duration: 0.68,
        color: '#FB7185',
        lineWidth: 6.5,
      },
      {
        x: bx,
        y: by,
        radius: 4,
        maxRadius: 160,
        age: 0,
        duration: 0.82,
        color: '#FDE047',
        lineWidth: 3.5,
      }
    );

    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * 2 * i) / 6 + Math.random() * 0.35;
      const spd = 100 + Math.random() * 200;
      pushDebris(state, {
        x: bx,
        y: by,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() > 0.5 ? 1 : -1) * (5 + Math.random() * 9),
        w: 9 + Math.random() * 8,
        h: 5 + Math.random() * 5,
        color: '#475569',
        edgeColor: '#FB7185',
        life: 0,
        maxLife: 0.95,
        kind: 'steel',
        trail: [],
      });
    }

    for (let i = 0; i < 8; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 130 + Math.random() * 260;
      pushDebris(state, {
        x: bx,
        y: by,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        rot: a,
        vRot: 0,
        w: 3.6,
        h: 2,
        color: i % 2 === 0 ? '#FFF1F2' : '#FB7185',
        edgeColor: '#FFFFFF',
        life: 0,
        maxLife: 0.72 + Math.random() * 0.25,
        kind: 'spark',
        trail: [],
      });
    }
  }
}

function spawnSingularityRupture(state: BossDefeatCinematicState) {
  state.shockwaves.push(
    {
      x: state.x,
      y: state.y,
      radius: 4,
      maxRadius: 460,
      age: 0,
      duration: 0.78,
      color: '#C084FC',
      lineWidth: 8.5,
    },
    {
      x: state.x,
      y: state.y,
      radius: 2,
      maxRadius: 360,
      age: 0,
      duration: 0.9,
      color: '#FFFFFF',
      lineWidth: 4.5,
    }
  );

  for (let i = 0; i < 30; i++) {
    const a = (Math.PI * 2 * i) / 30 + (Math.random() - 0.5) * 0.15;
    const spd = 120 + Math.random() * 340;
    pushDebris(state, {
      x: state.x,
      y: state.y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      rot: a,
      vRot: 0,
      w: 3.2 + Math.random() * 3.5,
      h: 2.2,
      color: i % 3 === 0 ? '#FFFFFF' : i % 3 === 1 ? '#D8B4FE' : '#FBBF24',
      edgeColor: '#FFFFFF',
      life: 0,
      maxLife: 0.65 + Math.random() * 0.35,
      kind: 'spark',
      trail: [],
    });
  }
}

function spawnEmpClimaxSparks(state: BossDefeatCinematicState) {
  state.shockwaves.push(
    {
      x: state.x,
      y: state.y,
      radius: 10,
      maxRadius: 420,
      age: 0,
      duration: 0.9,
      color: '#22D3EE',
      lineWidth: 7.5,
    },
    {
      x: state.x,
      y: state.y,
      radius: 4,
      maxRadius: 310,
      age: 0,
      duration: 1.05,
      color: '#E0F2FE',
      lineWidth: 4,
    }
  );

  for (let i = 0; i < 30; i++) {
    const a = (Math.PI * 2 * i) / 30 + (Math.random() - 0.5) * 0.2;
    const spd = 95 + Math.random() * 290;
    pushDebris(state, {
      x: state.x + (Math.random() - 0.5) * 24,
      y: state.y + (Math.random() - 0.5) * 24,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      rot: a,
      vRot: 0,
      w: 3.5 + Math.random() * 3.5,
      h: 2,
      color: i % 2 === 0 ? '#FFFFFF' : '#67E8F9',
      edgeColor: '#38BDF8',
      life: 0,
      maxLife: 0.8 + Math.random() * 0.45,
      kind: 'spark',
      trail: [],
    });
  }
}

function spawnSolarMeltdownClimax(state: BossDefeatCinematicState) {
  // 3 concentric fiery rings
  state.shockwaves.push(
    {
      x: state.x,
      y: state.y,
      radius: 8,
      maxRadius: 410,
      age: 0,
      duration: 0.82,
      color: '#FEF08A',
      lineWidth: 8,
    },
    {
      x: state.x,
      y: state.y,
      radius: 6,
      maxRadius: 330,
      age: 0,
      duration: 0.98,
      color: '#F97316',
      lineWidth: 6,
    },
    {
      x: state.x,
      y: state.y,
      radius: 4,
      maxRadius: 245,
      age: 0,
      duration: 1.15,
      color: '#DC2626',
      lineWidth: 4,
    }
  );

  // Gently drifting glowing solar embers & ash
  for (let i = 0; i < 32; i++) {
    const a = Math.random() * Math.PI * 2;
    const spd = 45 + Math.random() * 195;
    pushDebris(state, {
      x: state.x + (Math.random() - 0.5) * 32,
      y: state.y + (Math.random() - 0.5) * 32,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd - 30,
      rot: 0,
      vRot: 0,
      w: 3.5 + Math.random() * 4,
      h: 3.5,
      color: i % 3 === 0 ? '#FEF08A' : i % 3 === 1 ? '#FB923C' : '#F97316',
      edgeColor: '#FFFFFF',
      life: 0,
      maxLife: 1.05 + Math.random() * 0.4,
      kind: 'ember',
      trail: [],
    });
  }
}

function spawnGravityCrushRupture(state: BossDefeatCinematicState) {
  state.shockwaves.push(
    {
      x: state.x,
      y: state.y,
      radius: 8,
      maxRadius: 430,
      age: 0,
      duration: 0.78,
      color: '#C084FC',
      lineWidth: 8,
    },
    {
      x: state.x,
      y: state.y,
      radius: 4,
      maxRadius: 310,
      age: 0,
      duration: 0.88,
      color: '#FBBF24',
      lineWidth: 5,
    }
  );
  // Horizontal burst of high-pressure sparks
  for (let i = 0; i < 28; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const angle = (side === 1 ? 0 : Math.PI) + (Math.random() - 0.5) * 0.65;
    const spd = 160 + Math.random() * 340;
    pushDebris(state, {
      x: state.x,
      y: state.y + (Math.random() - 0.5) * state.radius * 1.4,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd,
      rot: angle,
      vRot: 0,
      w: 4.5 + Math.random() * 4,
      h: 2.2,
      color: i % 3 === 0 ? '#FFFFFF' : i % 3 === 1 ? '#E879F9' : '#FBBF24',
      edgeColor: '#FFFFFF',
      life: 0,
      maxLife: 0.68 + Math.random() * 0.35,
      kind: 'spark',
      trail: [],
    });
  }
}

function spawnSonicShatterShards(state: BossDefeatCinematicState) {
  state.shockwaves.push(
    {
      x: state.x,
      y: state.y,
      radius: 10,
      maxRadius: 380,
      age: 0,
      duration: 0.82,
      color: '#2DD4BF',
      lineWidth: 7,
    },
    {
      x: state.x,
      y: state.y,
      radius: 6,
      maxRadius: 270,
      age: 0,
      duration: 0.95,
      color: '#FFFFFF',
      lineWidth: 3.5,
    }
  );
  // 22 polygonal vibrating shards flying out in arcs
  const shardCount = 22;
  for (let i = 0; i < shardCount; i++) {
    const a = (Math.PI * 2 * i) / shardCount + (Math.random() - 0.5) * 0.18;
    const spd = 105 + Math.random() * 215;
    pushDebris(state, {
      x: state.x + Math.cos(a) * (6 + Math.random() * 22),
      y: state.y + Math.sin(a) * (6 + Math.random() * 20),
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd - 35,
      rot: a,
      vRot: (Math.random() > 0.5 ? 1 : -1) * (5 + Math.random() * 8),
      w: 9 + Math.random() * 8,
      h: 6 + Math.random() * 6,
      color: i % 3 === 0 ? '#2DD4BF' : i % 3 === 1 ? '#99F6E4' : '#38BDF8',
      edgeColor: '#FFFFFF',
      life: 0,
      maxLife: 1.15 + Math.random() * 0.3,
      kind: 'shard',
      trail: [],
    });
  }
}

function spawnHyperdrivePopSparks(state: BossDefeatCinematicState) {
  state.shockwaves.push(
    {
      x: state.x,
      y: state.y,
      radius: 8,
      maxRadius: 360,
      age: 0,
      duration: 0.85,
      color: '#38BDF8',
      lineWidth: 7,
    },
    {
      x: state.x,
      y: state.y,
      radius: 4,
      maxRadius: 240,
      age: 0,
      duration: 0.98,
      color: '#E0F2FE',
      lineWidth: 3.5,
    }
  );
  for (let i = 0; i < 28; i++) {
    const a = Math.random() * Math.PI * 2;
    const spd = 85 + Math.random() * 240;
    pushDebris(state, {
      x: state.x + (Math.random() - 0.5) * 32,
      y: state.y + (Math.random() - 0.5) * 60,
      vx: Math.cos(a) * spd * 0.75,
      vy: Math.sin(a) * spd - 45,
      rot: a,
      vRot: 0,
      w: 3.8 + Math.random() * 3.5,
      h: 2,
      color: i % 2 === 0 ? '#FFFFFF' : '#38BDF8',
      edgeColor: '#7DD3FC',
      life: 0,
      maxLife: 0.85 + Math.random() * 0.45,
      kind: 'spark',
      trail: [],
    });
  }
}

function spawnLaserGridCascadeClimax(state: BossDefeatCinematicState) {
  state.shockwaves.push(
    {
      x: state.x,
      y: state.y,
      radius: 10,
      maxRadius: 380,
      age: 0,
      duration: 0.82,
      color: '#F43F5E',
      lineWidth: 7,
    },
    {
      x: state.x,
      y: state.y,
      radius: 6,
      maxRadius: 260,
      age: 0,
      duration: 0.94,
      color: '#FDE047',
      lineWidth: 4,
    }
  );
  for (let i = 0; i < 16; i++) {
    const a = (Math.PI * 2 * i) / 16 + (Math.random() - 0.5) * 0.2;
    const spd = 95 + Math.random() * 220;
    pushDebris(state, {
      x: state.x + (Math.random() - 0.5) * 30,
      y: state.y + (Math.random() - 0.5) * 26,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() > 0.5 ? 1 : -1) * (6 + Math.random() * 8),
      w: 9 + Math.random() * 7,
      h: 8 + Math.random() * 6,
      color: '#334155',
      edgeColor: i % 2 === 0 ? '#FB7185' : '#FFFFFF',
      life: 0,
      maxLife: 0.95 + Math.random() * 0.3,
      kind: 'voxel',
      trail: [],
    });
  }
  for (let i = 0; i < 16; i++) {
    const a = Math.random() * Math.PI * 2;
    const spd = 140 + Math.random() * 280;
    pushDebris(state, {
      x: state.x,
      y: state.y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      rot: a,
      vRot: 0,
      w: 4,
      h: 2,
      color: i % 2 === 0 ? '#FFFFFF' : '#FB7185',
      edgeColor: '#FDE047',
      life: 0,
      maxLife: 0.65 + Math.random() * 0.35,
      kind: 'spark',
      trail: [],
    });
  }
}

function spawnGenericEndgameClimax(state: BossDefeatCinematicState, primaryColor: string, secondaryColor: string) {
  state.shockwaves.push(
    {
      x: state.x,
      y: state.y,
      radius: 8,
      maxRadius: 380,
      age: 0,
      duration: 0.85,
      color: primaryColor,
      lineWidth: 7.5,
    },
    {
      x: state.x,
      y: state.y,
      radius: 4,
      maxRadius: 270,
      age: 0,
      duration: 0.98,
      color: secondaryColor,
      lineWidth: 4,
    }
  );
  for (let i = 0; i < 24; i++) {
    const a = (Math.PI * 2 * i) / 24 + (Math.random() - 0.5) * 0.2;
    const spd = 100 + Math.random() * 260;
    pushDebris(state, {
      x: state.x + (Math.random() - 0.5) * 20,
      y: state.y + (Math.random() - 0.5) * 20,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      rot: a,
      vRot: 0,
      w: 3.8 + Math.random() * 3.5,
      h: 2.4,
      color: i % 2 === 0 ? primaryColor : secondaryColor,
      edgeColor: '#FFFFFF',
      life: 0,
      maxLife: 0.8 + Math.random() * 0.4,
      kind: i % 3 === 0 ? 'voxel' : 'spark',
      trail: [],
    });
  }
}

export function stepBossDefeatCinematic(
  state: BossDefeatCinematicState,
  realDt: number,
  callbacks: BossDefeatStepCallbacks
): { finished: boolean; simDt: number } {
  const safeRealDt = Number.isFinite(realDt) && realDt > 0 ? Math.min(realDt, 0.1) : 0;
  const nowMs = performance.now();
  const wallElapsedMs = Math.max(0, nowMs - state.defeatStartedAt);
  const wallElapsedSec = wallElapsedMs / 1000;

  if (!state.hitStopPlayed) {
    state.hitStopPlayed = true;
    safeCallback('onHitStop', () => callbacks.onHitStop());
    safeCallback('onShake', () => callbacks.onShake(11));
    safeCallback('onVibrate', () => callbacks.onVibrate(24));
  }

  // Strictly advance on real wall time (never stalled by slow-mo timeScale === 0)
  state.elapsed = Math.max(state.elapsed + safeRealDt, wallElapsedSec);

  // Brief hit-stop first 0.12s, then smooth slow-mo ramp 0.38 -> 1.0
  if (state.elapsed < state.hitStopDuration) {
    state.timeScale = 0;
  } else {
    const ramp = Math.min(1, (state.elapsed - state.hitStopDuration) / 1.4);
    state.timeScale = 0.38 + 0.62 * (ramp * ramp * (3 - 2 * ramp));
  }

  const simDt = safeRealDt * Math.max(0.14, state.timeScale);
  state.heroAuraTimer = Math.min(state.heroAuraDuration, state.heroAuraTimer + safeRealDt);
  state.screenFlashAlpha = Math.max(0, state.screenFlashAlpha - safeRealDt * 2.15);

  // Trigger sequential pre-climax sub-blasts / audio cues
  for (let i = 0; i < state.subBlasts.length; i++) {
    const sb = state.subBlasts[i];
    if (!sb.triggered && state.elapsed >= sb.triggerTime) {
      sb.triggered = true;
      safeCallback('onSubBlast', () =>
        callbacks.onSubBlast(state.animType, i, state.subBlasts.length)
      );
      const shakePower = 3.2 + (i / Math.max(1, state.subBlasts.length - 1)) * 6.0;
      safeCallback('onShake', () => callbacks.onShake(shakePower));

      const bx = state.x + sb.dx;
      const by = state.y + sb.dy;
      if (state.animType === 'chain_detonation') {
        pushDebris(state, {
          x: bx + (Math.random() - 0.5) * 10,
          y: by + (Math.random() - 0.5) * 10,
          vx: (Math.random() - 0.5) * 28,
          vy: -22 - Math.random() * 28,
          rot: 0,
          vRot: 0,
          w: 12 + Math.random() * 10,
          h: 12,
          color: '#475569',
          edgeColor: '#94A3B8',
          life: 0,
          maxLife: 0.72 + Math.random() * 0.25,
          kind: 'smoke',
          trail: [],
        });
        for (let k = 0; k < 2; k++) {
          const a = Math.random() * Math.PI * 2;
          const spd = 70 + Math.random() * 120;
          pushDebris(state, {
            x: bx,
            y: by,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            rot: a,
            vRot: 0,
            w: 3.2,
            h: 2,
            color: k % 2 === 0 ? '#FEF08A' : '#FB923C',
            edgeColor: '#FFFFFF',
            life: 0,
            maxLife: 0.45 + Math.random() * 0.25,
            kind: 'spark',
            trail: [],
          });
        }
      } else if (state.animType === 'rift_collapse') {
        for (let v = 0; v < 3; v++) {
          const a = Math.random() * Math.PI * 2;
          const spd = 40 + Math.random() * 90;
          pushDebris(state, {
            x: bx + (Math.random() - 0.5) * 22,
            y: by + (Math.random() - 0.5) * 18,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd - 12,
            rot: 0,
            vRot: 0,
            w: 5 + Math.random() * 6,
            h: 5 + Math.random() * 6,
            color: v % 2 === 0 ? '#22D3EE' : '#EC4899',
            edgeColor: '#FFFFFF',
            life: 0,
            maxLife: 0.7 + Math.random() * 0.35,
            kind: 'voxel',
            trail: [],
          });
        }
      } else if (state.animType === 'plasma_bisection') {
        for (let k = 0; k < 3; k++) {
          const a = state.bisectAngle + (Math.random() - 0.5) * 1.4;
          const spd = 65 + Math.random() * 115;
          pushDebris(state, {
            x: bx,
            y: by,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            rot: a,
            vRot: 0,
            w: 3.4,
            h: 2,
            color: k % 2 === 0 ? '#FFFFFF' : '#FB7185',
            edgeColor: '#FFFFFF',
            life: 0,
            maxLife: 0.42,
            kind: 'spark',
            trail: [],
          });
        }
      } else if (state.animType === 'emp_execution') {
        for (let k = 0; k < 3; k++) {
          const a = Math.random() * Math.PI * 2;
          const spd = 85 + Math.random() * 140;
          pushDebris(state, {
            x: state.x + (Math.random() - 0.5) * state.radius,
            y: state.y + (Math.random() - 0.5) * state.radius,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            rot: a,
            vRot: 0,
            w: 3.5,
            h: 2,
            color: k % 2 === 0 ? '#FFFFFF' : '#67E8F9',
            edgeColor: '#22D3EE',
            life: 0,
            maxLife: 0.45,
            kind: 'spark',
            trail: [],
          });
        }
      } else if (state.animType === 'solar_meltdown' || state.animType === 'fusion_corona') {
        for (let k = 0; k < 3; k++) {
          const a = Math.random() * Math.PI * 2;
          const spd = 65 + Math.random() * 125;
          pushDebris(state, {
            x: state.x + (Math.random() - 0.5) * 20,
            y: state.y + (Math.random() - 0.5) * 20,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd - 20,
            rot: 0,
            vRot: 0,
            w: 4,
            h: 4,
            color: k % 2 === 0 ? '#FEF08A' : '#F97316',
            edgeColor: '#FFFFFF',
            life: 0,
            maxLife: 0.65,
            kind: 'ember',
            trail: [],
          });
        }
      } else if (state.animType === 'gravity_crush') {
        // Pressure sparks shooting vertically out from between the converging planes
        for (let k = 0; k < 3; k++) {
          const up = k % 2 === 0 ? -1 : 1;
          pushDebris(state, {
            x: state.x + (Math.random() - 0.5) * 14,
            y: state.y + up * state.radius * 0.45,
            vx: (Math.random() - 0.5) * 85,
            vy: up * (110 + Math.random() * 165),
            rot: up * Math.PI * 0.5,
            vRot: 0,
            w: 3.8,
            h: 2,
            color: k % 2 === 0 ? '#FBBF24' : '#E879F9',
            edgeColor: '#FFFFFF',
            life: 0,
            maxLife: 0.48,
            kind: 'spark',
            trail: [],
          });
        }
      } else if (state.animType === 'laser_grid_slice' && sb.triggerTime >= 1.6) {
        // Cascading fragment micro-detonation burst
        for (let k = 0; k < 3; k++) {
          const a = Math.random() * Math.PI * 2;
          const spd = 90 + Math.random() * 160;
          pushDebris(state, {
            x: bx,
            y: by,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            rot: a,
            vRot: 0,
            w: 3.6,
            h: 2,
            color: k % 2 === 0 ? '#FFFFFF' : '#FB7185',
            edgeColor: '#FDE047',
            life: 0,
            maxLife: 0.42,
            kind: 'spark',
            trail: [],
          });
        }
      }
    }
    if (sb.triggered) {
      sb.age += safeRealDt;
    }
  }

  // Continuous rising sparks inside Orbital Annihilation beam (0.9 -> 2.1s)
  if (state.animType === 'orbital_annihilation' && state.elapsed >= 0.9 && state.elapsed < 2.1) {
    safeCallback('onShake', () => callbacks.onShake(5.5));
    state.continuousSparkAccum += safeRealDt;
    if (state.continuousSparkAccum >= 0.065) {
      state.continuousSparkAccum = 0;
      for (let k = 0; k < 2; k++) {
        pushDebris(state, {
          x: state.x + (Math.random() - 0.5) * 44,
          y: state.y + (Math.random() - 0.5) * 24,
          vx: (Math.random() - 0.5) * 75,
          vy: -(160 + Math.random() * 210),
          rot: -Math.PI / 2,
          vRot: 0,
          w: 4 + Math.random() * 3,
          h: 2,
          color: k % 2 === 0 ? '#FFFFFF' : '#38BDF8',
          edgeColor: '#FDE047',
          life: 0,
          maxLife: 0.55 + Math.random() * 0.3,
          kind: 'spark',
          trail: [],
        });
      }
    }
  }

  // Continuous rising vibration shake just before climax
  if (state.elapsed > state.hitStopDuration && state.elapsed < state.climaxTime) {
    const denom = Math.max(0.1, state.climaxTime - state.hitStopDuration);
    const buildup = (state.elapsed - state.hitStopDuration) / denom;
    if (buildup > 0.55) {
      safeCallback('onShake', () => callbacks.onShake(2.2 + buildup * 4.2));
    }
  }

  // Inward strands for reactor_collapse & singularity_implosion
  if (
    (state.animType === 'reactor_collapse' || state.animType === 'singularity_implosion') &&
    !state.climaxTriggered
  ) {
    const pullBoost = 1 + (state.elapsed / Math.max(0.5, state.climaxTime)) * 2.4;
    for (const strand of state.implosionStrands) {
      strand.dist -= strand.speed * pullBoost * simDt;
      if (strand.dist <= 6) {
        strand.dist = strand.startDist;
      }
    }
  }

  // Primary Climax trigger
  if (!state.climaxTriggered && state.elapsed >= state.climaxTime) {
    state.climaxTriggered = true;
    safeCallback('onClimax', () => callbacks.onClimax(state.animType));
    safeCallback('onShake', () => callbacks.onShake(15));
    safeCallback('onVibrate', () => callbacks.onVibrate([35, 25, 60]));

    if (state.animType === 'chain_detonation') {
      state.screenFlashColor = '#FFF7ED';
      state.screenFlashAlpha = 0.82;
      spawnChainClimaxDebris(state);
    } else if (state.animType === 'reactor_collapse') {
      state.screenFlashColor = '#ECFEFF';
      state.screenFlashAlpha = 0.9;
      spawnReactorSupernova(state);
    } else if (state.animType === 'cryo_shatter') {
      state.screenFlashColor = '#E0F2FE';
      state.screenFlashAlpha = 0.8;
      spawnCryoShatterShards(state);
    } else if (state.animType === 'rift_collapse') {
      state.screenFlashColor = '#F5D0FE';
      state.screenFlashAlpha = 0.45;
      state.shockwaves.push({
        x: state.x,
        y: state.y + 34,
        radius: 10,
        maxRadius: 210,
        age: 0,
        duration: 0.72,
        color: '#D946EF',
        lineWidth: 5,
      });
    } else if (state.animType === 'orbital_annihilation') {
      // Orbital beam strikes at 0.9s
      state.screenFlashColor = '#E0F2FE';
      state.screenFlashAlpha = 0.78;
      state.shockwaves.push(
        {
          x: state.x,
          y: state.y,
          radius: 12,
          maxRadius: 280,
          age: 0,
          duration: 0.65,
          color: '#38BDF8',
          lineWidth: 7,
        },
        {
          x: state.x,
          y: state.y,
          radius: 8,
          maxRadius: 190,
          age: 0,
          duration: 0.75,
          color: '#FDE047',
          lineWidth: 4,
        }
      );
    } else if (state.animType === 'plasma_bisection') {
      // Blinding diagonal slash impact at 0.14s
      state.screenFlashColor = '#FFF1F2';
      state.screenFlashAlpha = 0.8;
    } else if (state.animType === 'singularity_implosion') {
      // Gravitational rupture at 2.2s
      state.screenFlashColor = '#F3E8FF';
      state.screenFlashAlpha = 0.92;
      spawnSingularityRupture(state);
    } else if (state.animType === 'emp_execution') {
      // Final spherical EMP lightning web at 1.7s
      state.screenFlashColor = '#ECFEFF';
      state.screenFlashAlpha = 0.86;
      spawnEmpClimaxSparks(state);
    } else if (state.animType === 'solar_meltdown') {
      // Solar Meltdown: fiery flash + falling plasma embers
      state.screenFlashColor = '#FEF9C3';
      state.screenFlashAlpha = 0.9;
      spawnSolarMeltdownClimax(state);
      for (let i = 0; i < 16; i++) {
        state.debris.push({
          x: state.x + (Math.random() - 0.5) * 60,
          y: state.y + (Math.random() - 0.5) * 30,
          vx: (Math.random() - 0.5) * 90,
          vy: 75 + Math.random() * 140,
          rot: 0,
          vRot: 0,
          w: 4.5,
          h: 4.5,
          color: i % 2 === 0 ? '#F97316' : '#FDE047',
          edgeColor: '#FEF9C3',
          life: 0,
          maxLife: 1.05 + Math.random() * 0.45,
          kind: 'ember',
          trail: [],
        });
      }
    } else if (state.animType === 'fusion_corona') {
      // Fusion Corona: distinct double coronal loop burst + golden radial rays
      state.screenFlashColor = '#FFFBEB';
      state.screenFlashAlpha = 0.94;
      state.shockwaves.push(
        { x: state.x, y: state.y, radius: 10, maxRadius: 360, age: 0, duration: 0.72, color: '#FDE047', lineWidth: 7 },
        { x: state.x, y: state.y, radius: 6, maxRadius: 270, age: 0, duration: 0.92, color: '#F97316', lineWidth: 5 }
      );
      for (let i = 0; i < 24; i++) {
        const a = (i * Math.PI * 2) / 24;
        const spd = 190 + (i % 3) * 85;
        state.debris.push({
          x: state.x,
          y: state.y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          rot: a,
          vRot: 0,
          w: 8,
          h: 2.5,
          color: i % 2 === 0 ? '#FEF08A' : '#FB923C',
          edgeColor: '#FFFFFF',
          life: 0,
          maxLife: 0.85 + Math.random() * 0.35,
          kind: 'spark',
          trail: [],
        });
      }
    } else if (state.animType === 'gravity_crush') {
      // Horizontal rupture & double shockwaves at 2.1s
      state.screenFlashColor = '#FAF5FF';
      state.screenFlashAlpha = 0.88;
      spawnGravityCrushRupture(state);
    } else if (state.animType === 'sonic_shatter') {
      // Resonant hull shatter into 22 polygonal shards at 1.5s
      state.screenFlashColor = '#CCFBF1';
      state.screenFlashAlpha = 0.82;
      spawnSonicShatterShards(state);
    } else if (state.animType === 'nano_swarm_consume') {
      // Final core flash + emerald shockwave + 16 emerald core sparks
      state.screenFlashColor = '#ECFDF5';
      state.screenFlashAlpha = 0.82;
      state.shockwaves.push(
        {
          x: state.x,
          y: state.y,
          radius: 6,
          maxRadius: 340,
          age: 0,
          duration: 0.85,
          color: '#10B981',
          lineWidth: 6.5,
        },
        {
          x: state.x,
          y: state.y,
          radius: 4,
          maxRadius: 240,
          age: 0,
          duration: 0.95,
          color: '#5EEAD4',
          lineWidth: 3.5,
        }
      );
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI * 2) / 16 + (Math.random() - 0.5) * 0.18;
        const spd = 130 + Math.random() * 140;
        state.debris.push({
          x: state.x,
          y: state.y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          rot: a,
          vRot: 4,
          w: 4.5,
          h: 4.5,
          color: i % 2 === 0 ? '#34D399' : '#A7F3D0',
          edgeColor: '#ECFDF5',
          life: 0,
          maxLife: 0.9 + Math.random() * 0.35,
          kind: 'spark',
          trail: [],
        });
      }
    } else if (state.animType === 'hyperdrive_overload') {
      // Spatial warp rupture + explosive debris trail so boss clearly dies instead of escaping
      state.screenFlashColor = '#FEE2E2';
      state.screenFlashAlpha = 0.9;
      spawnHyperdrivePopSparks(state);
      for (let i = 0; i < 14; i++) {
        const a = (i * Math.PI * 2) / 14;
        state.debris.push({
          x: state.x + (Math.random() - 0.5) * 24,
          y: state.y + (Math.random() - 0.5) * 24,
          vx: Math.cos(a) * (120 + Math.random() * 110),
          vy: Math.sin(a) * (120 + Math.random() * 110),
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 8,
          w: 6,
          h: 4,
          color: i % 2 === 0 ? '#FB7185' : '#38BDF8',
          edgeColor: '#FFF1F2',
          life: 0,
          maxLife: 1.0 + Math.random() * 0.35,
          kind: 'steel',
          trail: [],
        });
      }
    } else if (state.animType === 'laser_grid_slice') {
      // Begin cascading micro-detonations of sliced fragments at 1.6s
      state.screenFlashColor = '#FFF1F2';
      state.screenFlashAlpha = 0.72;
      spawnLaserGridCascadeClimax(state);
    } else if (state.animType === 'chrono_fracture') {
      // Unique climax: shattering clockwork hands & platinum rings
      state.screenFlashColor = '#F1F5F9';
      state.screenFlashAlpha = 0.85;
      state.shockwaves.push(
        { x: state.x, y: state.y, radius: 12, maxRadius: 310, age: 0, duration: 0.85, color: '#E2E8F0', lineWidth: 5 },
        { x: state.x, y: state.y, radius: 6, maxRadius: 200, age: 0, duration: 1.0, color: '#38BDF8', lineWidth: 3 }
      );
      for (let i = 0; i < 18; i++) {
        const a = (i * Math.PI * 2) / 18;
        state.debris.push({
          x: state.x,
          y: state.y,
          vx: Math.cos(a) * (110 + (i % 3) * 65),
          vy: Math.sin(a) * (110 + (i % 3) * 65),
          rot: a,
          vRot: (i % 2 === 0 ? 1 : -1) * 5.5,
          w: i % 3 === 0 ? 12 : 5,
          h: 2.5,
          color: i % 2 === 0 ? '#E2E8F0' : '#38BDF8',
          edgeColor: '#FFFFFF',
          life: 0,
          maxLife: 1.05,
          kind: 'shard',
          trail: [],
        });
      }
    } else if (state.animType === 'antimatter_collapse') {
      // Unique climax: stark black-white-violet inversion shockwave
      state.screenFlashColor = '#FFFFFF';
      state.screenFlashAlpha = 0.96;
      state.shockwaves.push(
        { x: state.x, y: state.y, radius: 4, maxRadius: 380, age: 0, duration: 0.65, color: '#A855F7', lineWidth: 8 },
        { x: state.x, y: state.y, radius: 8, maxRadius: 280, age: 0, duration: 0.85, color: '#FFFFFF', lineWidth: 4 }
      );
      for (let i = 0; i < 20; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 150 + Math.random() * 170;
        state.debris.push({
          x: state.x,
          y: state.y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          rot: a,
          vRot: 6,
          w: 5.5,
          h: 5.5,
          color: i % 2 === 0 ? '#FFFFFF' : '#A855F7',
          edgeColor: '#E9D5FF',
          life: 0,
          maxLife: 0.95,
          kind: 'shard',
          trail: [],
        });
      }
    } else if (state.animType === 'orbital_barrage') {
      // Unique climax: smoky crater + vertical shrapnel columns
      state.screenFlashColor = '#E0F2FE';
      state.screenFlashAlpha = 0.86;
      state.shockwaves.push(
        { x: state.x, y: state.y, radius: 14, maxRadius: 330, age: 0, duration: 0.78, color: '#38BDF8', lineWidth: 6 }
      );
      for (let i = 0; i < 16; i++) {
        state.debris.push({
          x: state.x + (Math.random() - 0.5) * 70,
          y: state.y + (Math.random() - 0.5) * 40,
          vx: (Math.random() - 0.5) * 45,
          vy: -140 - Math.random() * 160,
          rot: 0,
          vRot: 3,
          w: i % 2 === 0 ? 12 : 4,
          h: i % 2 === 0 ? 12 : 10,
          color: i % 2 === 0 ? '#64748B' : '#FDE047',
          edgeColor: i % 2 === 0 ? '#94A3B8' : '#FEF9C3',
          life: 0,
          maxLife: 1.05,
          kind: i % 2 === 0 ? 'smoke' : 'spark',
          trail: [],
        });
      }
    } else if (state.animType === 'acid_dissolve') {
      // Unique climax: acid droplets & toxic vapor burst
      state.screenFlashColor = '#DCFCE7';
      state.screenFlashAlpha = 0.78;
      state.shockwaves.push(
        { x: state.x, y: state.y, radius: 8, maxRadius: 290, age: 0, duration: 0.88, color: '#4ADE80', lineWidth: 5.5 }
      );
      for (let i = 0; i < 22; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 70 + Math.random() * 135;
        state.debris.push({
          x: state.x + (Math.random() - 0.5) * 35,
          y: state.y + (Math.random() - 0.5) * 35,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd + 35,
          rot: 0,
          vRot: 0,
          w: 5 + Math.random() * 4,
          h: 5 + Math.random() * 4,
          color: i % 2 === 0 ? '#4ADE80' : '#A3E635',
          edgeColor: '#DCFCE7',
          life: 0,
          maxLife: 1.1,
          kind: i % 3 === 0 ? 'smoke' : 'ember',
          trail: [],
        });
      }
    } else if (state.animType === 'quantum_vaporize') {
      // Unique climax: matrix voxel grid scatter
      state.screenFlashColor = '#F3E8FF';
      state.screenFlashAlpha = 0.84;
      state.shockwaves.push(
        { x: state.x, y: state.y, radius: 10, maxRadius: 320, age: 0, duration: 0.76, color: '#C084FC', lineWidth: 5 }
      );
      for (let gx = -2; gx <= 2; gx++) {
        for (let gy = -2; gy <= 2; gy++) {
          state.debris.push({
            x: state.x + gx * 14,
            y: state.y + gy * 12,
            vx: gx * 68 + (Math.random() - 0.5) * 30,
            vy: gy * 62 - 35,
            rot: 0,
            vRot: 0,
            w: 6,
            h: 6,
            color: (gx + gy) % 2 === 0 ? '#C084FC' : '#38BDF8',
            edgeColor: '#F3E8FF',
            life: 0,
            maxLife: 0.95,
            kind: 'voxel',
            trail: [],
          });
        }
      }
    }
  }

  // Secondary climax events for multi-beat fatalities
  if (
    state.animType === 'plasma_bisection' &&
    !state.secondaryClimaxTriggered &&
    state.elapsed >= 2.0
  ) {
    state.secondaryClimaxTriggered = true;
    state.screenFlashColor = '#FFE4E6';
    state.screenFlashAlpha = 0.78;
    safeCallback('onClimax', () => callbacks.onClimax('plasma_bisection'));
    safeCallback('onShake', () => callbacks.onShake(15));
    safeCallback('onVibrate', () => callbacks.onVibrate([30, 20, 55]));
    spawnDualBisectionExplosions(state);
  }

  if (
    state.animType === 'orbital_annihilation' &&
    !state.secondaryClimaxTriggered &&
    state.elapsed >= 2.1
  ) {
    state.secondaryClimaxTriggered = true;
    state.screenFlashColor = '#E0F2FE';
    state.screenFlashAlpha = 0.65;
    safeCallback('onShake', () => callbacks.onShake(12));
    state.shockwaves.push(
      {
        x: state.x,
        y: state.y,
        radius: 10,
        maxRadius: 380,
        age: 0,
        duration: 0.75,
        color: '#FFFFFF',
        lineWidth: 7,
      },
      {
        x: state.x,
        y: state.y,
        radius: 6,
        maxRadius: 290,
        age: 0,
        duration: 0.85,
        color: '#38BDF8',
        lineWidth: 4.5,
      }
    );
  }

  // Rift collapse vortex snap-shut flash at ~2.38s
  if (
    state.animType === 'rift_collapse' &&
    !state.vortexSnapTriggered &&
    state.elapsed >= 2.38
  ) {
    state.vortexSnapTriggered = true;
    state.screenFlashColor = '#E879F9';
    state.screenFlashAlpha = 0.82;
    safeCallback('onShake', () => callbacks.onShake(13));
    state.shockwaves.push(
      {
        x: state.x,
        y: state.y + 34,
        radius: 6,
        maxRadius: 340,
        age: 0,
        duration: 0.58,
        color: '#E879F9',
        lineWidth: 7,
      },
      {
        x: state.x,
        y: state.y + 34,
        radius: 4,
        maxRadius: 240,
        age: 0,
        duration: 0.65,
        color: '#22D3EE',
        lineWidth: 3.5,
      }
    );
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 110 + Math.random() * 230;
      pushDebris(state, {
        x: state.x,
        y: state.y + 34,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        rot: 0,
        vRot: 0,
        w: 4 + Math.random() * 5,
        h: 4 + Math.random() * 5,
        color: i % 2 === 0 ? '#E879F9' : '#22D3EE',
        edgeColor: '#FFFFFF',
        life: 0,
        maxLife: 0.62,
        kind: 'voxel',
        trail: [],
      });
    }
  }

  // Banner show + triumphant sci-fi victory chord
  if (!state.bannerTriggered && state.elapsed >= state.bannerTime) {
    state.bannerTriggered = true;
    safeCallback('onBannerShow', () => callbacks.onBannerShow());
  }

  // Update debris particles (sync life aging with simDt so particles don't bog down during slow-mo)
  for (let i = state.debris.length - 1; i >= 0; i--) {
    const d = state.debris[i];
    d.life += simDt;
    if (d.life >= d.maxLife) {
      state.debris.splice(i, 1);
      continue;
    }
    if (d.kind === 'shard' || d.kind === 'spark') {
      d.trail.push({ x: d.x, y: d.y });
      if (d.trail.length > (d.kind === 'shard' ? 5 : 3)) {
        d.trail.shift();
      }
    }
    if (
      state.animType === 'rift_collapse' &&
      state.climaxTriggered &&
      !state.vortexSnapTriggered &&
      d.kind === 'voxel'
    ) {
      const vx = state.x - d.x;
      const vy = state.y + 34 - d.y;
      d.vx += (vx * 5.2 - vy * 3.1) * simDt;
      d.vy += (vy * 5.2 + vx * 3.1) * simDt;
    }
    d.x += d.vx * simDt;
    d.y += d.vy * simDt;
    if (d.kind === 'steel') {
      d.vy += 95 * simDt;
      d.vx *= 0.985;
    } else if (d.kind === 'smoke') {
      d.w += 22 * simDt;
      d.vx *= 0.94;
      d.vy *= 0.95;
    } else if (d.kind === 'ember') {
      d.vy -= 18 * simDt;
      d.vx += Math.sin(state.elapsed * 8 + i) * 16 * simDt;
      d.vx *= 0.96;
      d.vy *= 0.96;
    } else {
      d.vx *= 0.965;
      d.vy *= 0.965;
    }
    d.rot += d.vRot * simDt;
  }

  // Update shockwaves
  for (let i = state.shockwaves.length - 1; i >= 0; i--) {
    const sw = state.shockwaves[i];
    sw.age += safeRealDt;
    if (sw.age >= sw.duration) {
      state.shockwaves.splice(i, 1);
      continue;
    }
    const p = sw.age / sw.duration;
    const ease = 1 - Math.pow(1 - p, 3);
    sw.radius = sw.maxRadius * ease;
  }

  const finished =
    state.elapsed >= state.duration || wallElapsedMs >= BOSS_DEFEAT_FAILSAFE_MS;
  if (finished) {
    state.active = false;
  }

  return {
    finished,
    simDt,
  };
}

export function renderBossDefeatCinematic(
  ctx: CanvasRenderingContext2D,
  state: BossDefeatCinematicState,
  worldW: number,
  worldH: number
) {
  ctx.save();
  try {
    renderBossFatalityCanvas(ctx, state, worldW, worldH);
  } catch (err) {
    console.error('[bossDefeatCinematic] render error:', err);
  } finally {
    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.shadowBlur = 0;
  }
}
