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

export const BOSS_DEFEAT_FAILSAFE_MS = 3400;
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
  'reactor_collapse',
  'rift_collapse',
  'cryo_shatter',
  'orbital_annihilation',
  'plasma_bisection',
  'singularity_implosion',
  'emp_execution',
  'solar_meltdown',
  'chrono_fracture',
  'antimatter_collapse',
  'orbital_barrage',
  'acid_dissolve',
  'quantum_vaporize',
];

/**
 * Curated Act III–IV Omega rematch sector overrides so consecutive sectors
 * in Acts III (29–30) and IV (31–38) ALWAYS have distinct fatalities.
 */
const SECTOR_OVERRIDES: Partial<Record<number, BossDefeatAnimType>> = {
  29: 'chain_detonation',
  30: 'rift_collapse',
  31: 'orbital_annihilation',
  32: 'emp_execution',
  33: 'solar_meltdown',
  34: 'chain_detonation',
  35: 'cryo_shatter',
  36: 'singularity_implosion',
  37: 'reactor_collapse',
  38: 'plasma_bisection',
};

/**
 * Even thematic distribution of all 9 fatality animations across all 58+ Bosses (Acts I–VI + Bonus).
 * Verified: ZERO consecutive sectors in any Act (1–60) repeat the same animation!
 */
const BOSS_ANIM_MAP: Partial<Record<EnemyType, BossDefeatAnimType>> = {
  // Act I (Sectors 1–10): all 9 animations represented, 0 consecutive repeats
  boss_perimeter: 'chain_detonation',
  boss_engineer: 'orbital_annihilation',
  boss_core: 'reactor_collapse',
  boss_cryo: 'cryo_shatter',
  boss_architect: 'plasma_bisection',
  boss_void: 'singularity_implosion',
  boss_helios: 'solar_meltdown',
  boss_omega: 'rift_collapse',
  boss_vulcan: 'chain_detonation',
  boss_stormbird: 'emp_execution',

  // Act II (Sectors 11–20): all 9 animations represented, 0 consecutive repeats
  boss_matriarch: 'plasma_bisection',
  boss_corrosion_hydra: 'chain_detonation',
  boss_magnet_colossus: 'emp_execution',
  boss_arsenal: 'orbital_annihilation',
  boss_chronos_x: 'rift_collapse',
  boss_megaconveyor: 'reactor_collapse',
  boss_stardevourer: 'solar_meltdown',
  boss_nexus_abs: 'singularity_implosion',
  boss_ice_leviathan: 'cryo_shatter',
  boss_phantom_dreadnought: 'plasma_bisection',

  // Act III (Sectors 21–30; 29–30 via SECTOR_OVERRIDES)
  boss_energy_devourer: 'reactor_collapse',
  boss_mirror_emperor: 'cryo_shatter',
  boss_titan_rammer: 'plasma_bisection',
  boss_swarm_smith: 'orbital_annihilation',
  boss_triple_singularity: 'singularity_implosion',
  boss_entropy_lord: 'rift_collapse',
  boss_high_inquisitor: 'solar_meltdown',
  boss_primal_source: 'emp_execution',

  // Act IV (Sectors 31–38 via SECTOR_OVERRIDES; 39–40 below)
  boss_rift_sentinel: 'rift_collapse',
  boss_quantum_hydra: 'emp_execution',

  // Act V (Sectors 41–50): 0 consecutive repeats
  boss_void_empress: 'singularity_implosion',
  boss_tachyon_titan: 'plasma_bisection',
  boss_astral_weaver: 'rift_collapse',
  boss_entropy_engine: 'reactor_collapse',
  boss_eclipse_monarch: 'solar_meltdown',
  boss_omega_prime: 'orbital_annihilation',
  boss_reality_eater: 'singularity_implosion',
  boss_beyond_absolute: 'cryo_shatter',
  boss_abyss_warden: 'emp_execution',
  boss_astral_seraph: 'solar_meltdown',

  // Act VI (Sectors 51–60): all 9 animations represented, 0 consecutive repeats
  boss_gravity_archon: 'singularity_implosion',
  boss_dark_forge_titan: 'chain_detonation',
  boss_prism_sovereign: 'cryo_shatter',
  boss_pulsar_leviathan: 'emp_execution',
  boss_chrono_nemesis: 'rift_collapse',
  boss_crimson_behemoth: 'plasma_bisection',
  boss_supernova_avatar: 'solar_meltdown',
  boss_eternal_horizon: 'reactor_collapse',
  boss_astral_colossus: 'orbital_annihilation',
  boss_rift_overlord: 'singularity_implosion',

  // Bonus / Deep Raid / Endless legacy bosses
  boss_prism: 'cryo_shatter',
  boss_singularity: 'singularity_implosion',
  boss_magnetar: 'emp_execution',
  boss_hydra: 'chain_detonation',
  boss_crimson: 'plasma_bisection',
  boss_chronos: 'rift_collapse',
  boss_eternity: 'orbital_annihilation',
};

export function resolveBossDefeatAnimType(
  bossType: EnemyType,
  sectorId: number,
  explicitAnimType?: BossDefeatAnimType,
  endlessWaveIdx?: number
): BossDefeatAnimType {
  if (explicitAnimType && ALL_BOSS_DEFEAT_ANIMS.includes(explicitAnimType)) {
    return explicitAnimType;
  }

  // In Endless mode, rotate deterministically by wave + boss so repeated bosses look fresh
  if (typeof endlessWaveIdx === 'number' && endlessWaveIdx >= 0) {
    let h = (endlessWaveIdx + 1) * 41;
    for (let i = 0; i < bossType.length; i++) {
      h = (h * 31 + bossType.charCodeAt(i)) | 0;
    }
    return ALL_BOSS_DEFEAT_ANIMS[Math.abs(h) % ALL_BOSS_DEFEAT_ANIMS.length];
  }

  // Curated Omega rematch sector override (Acts III–IV)
  const sectorOverride = SECTOR_OVERRIDES[sectorId];
  if (sectorOverride) return sectorOverride;

  // Acts 7–10 (Sectors 61–100): showcase the 5 new fatalities + thematic variety with 0 consecutive repeats
  if (sectorId >= 61) {
    const endgameOrder: BossDefeatAnimType[] = [
      'orbital_barrage',
      'antimatter_collapse',
      'quantum_vaporize',
      'acid_dissolve',
      'chrono_fracture',
      'singularity_implosion',
      'plasma_bisection',
    ];
    return endgameOrder[(sectorId - 61) % endgameOrder.length];
  }

  // Exact boss type mapping
  const mapped = BOSS_ANIM_MAP[bossType];
  if (mapped) return mapped;

  // Keyword archetype fallback for any future/custom boss IDs
  const lower = String(bossType).toLowerCase();
  if (lower.includes('cryo') || lower.includes('ice') || lower.includes('prism') || lower.includes('mirror')) {
    return 'cryo_shatter';
  }
  if (lower.includes('solar') || lower.includes('helios') || lower.includes('supernova') || lower.includes('eclipse')) {
    return 'solar_meltdown';
  }
  if (lower.includes('singularity') || lower.includes('gravity') || lower.includes('void')) {
    return 'singularity_implosion';
  }
  if (lower.includes('storm') || lower.includes('magnet') || lower.includes('pulsar') || lower.includes('emp')) {
    return 'emp_execution';
  }
  if (lower.includes('crimson') || lower.includes('rammer') || lower.includes('behemoth') || lower.includes('blade')) {
    return 'plasma_bisection';
  }
  if (lower.includes('orbital') || lower.includes('arsenal') || lower.includes('seraph') || lower.includes('colossus')) {
    return 'orbital_annihilation';
  }
  if (lower.includes('rift') || lower.includes('chrono') || lower.includes('phantom') || lower.includes('entropy')) {
    return 'rift_collapse';
  }
  if (lower.includes('core') || lower.includes('reactor') || lower.includes('energy')) {
    return 'reactor_collapse';
  }

  // Final mathematically-guaranteed deterministic fallback across all 9 animations
  let hash = (sectorId || 1) * 31;
  for (let i = 0; i < lower.length; i++) {
    hash = (hash * 37 + lower.charCodeAt(i)) | 0;
  }
  return ALL_BOSS_DEFEAT_ANIMS[Math.abs(hash) % ALL_BOSS_DEFEAT_ANIMS.length];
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
                  : 1.6;

  const duration = 3.0;
  const bannerTime =
    animType === 'orbital_annihilation'
      ? 1.75
      : animType === 'plasma_bisection'
        ? 1.95
        : animType === 'singularity_implosion'
          ? 2.05
          : animType === 'rift_collapse'
            ? 1.7
            : Math.min(2.05, climaxTime + 0.16);

  const bannerTitle = 'БОСС УНИЧТОЖЕН!';
  const finisherLabel = getBossDefeatFinisherLabel(animType);
  const r = Math.max(38, params.radius || 46);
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
  } else if (animType === 'solar_meltdown') {
    // Accelerating turbine plasma flare steps (0.2s -> 1.35s)
    for (let i = 0; i < 5; i++) {
      subBlasts.push({
        triggerTime: 0.2 + i * 0.28,
        triggered: false,
        dx: 0,
        dy: 0,
        radius: 18,
        age: 0,
        duration: 0.3,
        color: '#F97316',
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
    x: params.x,
    y: params.y,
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
        x: params.x,
        y: params.y,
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
      } else if (state.animType === 'solar_meltdown') {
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
      // Mini-sun flash + 3 concentric fiery rings at 1.6s
      state.screenFlashColor = '#FEF9C3';
      state.screenFlashAlpha = 0.92;
      spawnSolarMeltdownClimax(state);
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
    safeCallback('onClimax', () => callbacks.onClimax('chain_detonation'));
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

  // Update debris particles
  for (let i = state.debris.length - 1; i >= 0; i--) {
    const d = state.debris[i];
    d.life += safeRealDt;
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
  renderBossFatalityCanvas(ctx, state, worldW, worldH);
}
