import type { BossDefeatAnimType, BossDefeatCinematicHud, EnemyType } from '../types/game';
import { drawEnemyModel } from './enemyRenderer';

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
  kind: 'steel' | 'spark' | 'smoke' | 'voxel' | 'shard';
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
  bossType: EnemyType;
  bossName: string;
  x: number;
  y: number;
  radius: number;
  bossPhase: 1 | 2 | 3;
  omega: boolean;
  sectorPrimary: string;
  accentColor: string;
  animType: BossDefeatAnimType;
  bannerTitle: string;
  elapsed: number;
  defeatStartedAt: number;
  duration: number;
  climaxTime: number;
  bannerTime: number;
  hitStopDuration: number;
  timeScale: number;
  hitStopPlayed: boolean;
  climaxTriggered: boolean;
  bannerTriggered: boolean;
  vortexSnapTriggered: boolean;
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

export const BOSS_DEFEAT_FAILSAFE_MS = 3200;
const MAX_CINEMATIC_DEBRIS = 45;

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

const CHAIN_DETONATION_BOSSES = new Set<EnemyType>([
  'boss_perimeter',
  'boss_engineer',
  'boss_vulcan',
  'boss_arsenal',
  'boss_megaconveyor',
  'boss_titan_rammer',
  'boss_swarm_smith',
  'boss_crimson',
  'boss_tachyon_titan',
  'boss_dark_forge_titan',
  'boss_crimson_behemoth',
]);

const REACTOR_COLLAPSE_BOSSES = new Set<EnemyType>([
  'boss_core',
  'boss_helios',
  'boss_omega',
  'boss_stormbird',
  'boss_singularity',
  'boss_magnetar',
  'boss_magnet_colossus',
  'boss_stardevourer',
  'boss_energy_devourer',
  'boss_triple_singularity',
  'boss_primal_source',
  'boss_eclipse_monarch',
  'boss_omega_prime',
  'boss_astral_seraph',
  'boss_gravity_archon',
  'boss_pulsar_leviathan',
  'boss_supernova_avatar',
]);

const RIFT_COLLAPSE_BOSSES = new Set<EnemyType>([
  'boss_void',
  'boss_architect',
  'boss_chronos',
  'boss_chronos_x',
  'boss_nexus_abs',
  'boss_eternity',
  'boss_phantom_dreadnought',
  'boss_entropy_lord',
  'boss_rift_sentinel',
  'boss_void_empress',
  'boss_astral_weaver',
  'boss_entropy_engine',
  'boss_reality_eater',
  'boss_beyond_absolute',
  'boss_abyss_warden',
  'boss_chrono_nemesis',
  'boss_eternal_horizon',
  'boss_rift_overlord',
]);

const CRYO_SHATTER_BOSSES = new Set<EnemyType>([
  'boss_cryo',
  'boss_prism',
  'boss_hydra',
  'boss_matriarch',
  'boss_corrosion_hydra',
  'boss_ice_leviathan',
  'boss_mirror_emperor',
  'boss_high_inquisitor',
  'boss_quantum_hydra',
  'boss_prism_sovereign',
  'boss_astral_colossus',
]);

const ANIM_ORDER: BossDefeatAnimType[] = [
  'chain_detonation',
  'reactor_collapse',
  'cryo_shatter',
  'rift_collapse',
];

export function resolveBossDefeatAnimType(
  bossType: EnemyType,
  sectorId: number
): BossDefeatAnimType {
  if (CHAIN_DETONATION_BOSSES.has(bossType)) return 'chain_detonation';
  if (REACTOR_COLLAPSE_BOSSES.has(bossType)) return 'reactor_collapse';
  if (RIFT_COLLAPSE_BOSSES.has(bossType)) return 'rift_collapse';
  if (CRYO_SHATTER_BOSSES.has(bossType)) return 'cryo_shatter';
  if (sectorId >= 39) return 'rift_collapse';

  let hash = sectorId * 31;
  for (let i = 0; i < bossType.length; i++) {
    hash = (hash * 37 + bossType.charCodeAt(i)) | 0;
  }
  return ANIM_ORDER[Math.abs(hash) % ANIM_ORDER.length];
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
  }
}

export function createBossDefeatCinematic(params: {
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
}): BossDefeatCinematicState {
  const animType = resolveBossDefeatAnimType(params.bossType, params.sectorId);
  const climaxTime =
    animType === 'chain_detonation'
      ? 1.8
      : animType === 'rift_collapse'
        ? 1.5
        : 1.6;
  const duration = 3.05;
  const bannerTime = animType === 'rift_collapse' ? 1.7 : climaxTime + 0.14;
  const bannerTitle =
    animType === 'rift_collapse' || animType === 'reactor_collapse'
      ? 'УГРОЗА ЛИКВИДИРОВАНА'
      : 'БОСС УНИЧТОЖЕН!';

  const r = Math.max(38, params.radius);

  // Build sub-blast sequence for 0.15s -> climaxTime
  const subBlastCount = animType === 'chain_detonation' ? 6 : 5;
  const subBlasts: BossDefeatSubBlast[] = [];
  for (let i = 0; i < subBlastCount; i++) {
    const t = 0.22 + ((climaxTime - 0.34) * i) / Math.max(1, subBlastCount - 1);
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

  // Build inward energy strands for reactor_collapse (lightweight for mobile GPU)
  const implosionStrands: BossDefeatImplosionStrand[] = [];
  if (animType === 'reactor_collapse') {
    const strandCount = 18;
    for (let i = 0; i < strandCount; i++) {
      const angle = (Math.PI * 2 * i) / strandCount + (Math.random() - 0.5) * 0.12;
      const startDist = 115 + Math.random() * 240;
      implosionStrands.push({
        angle,
        startDist,
        dist: startDist,
        speed: 145 + Math.random() * 190,
        length: 14 + Math.random() * 26,
        color: i % 3 === 0 ? '#E879F9' : i % 3 === 1 ? '#22D3EE' : '#A855F7',
        width: 1.5 + Math.random() * 1.6,
      });
    }
  }

  // Build luminous fracture branches for cryo_shatter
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
    bossType: params.bossType,
    bossName: params.bossName,
    x: params.x,
    y: params.y,
    radius: r,
    bossPhase: params.bossPhase,
    omega: params.omega,
    sectorPrimary: params.sectorPrimary,
    accentColor: getBossDefeatAnimAccent(animType),
    animType,
    bannerTitle,
    elapsed: 0,
    defeatStartedAt: performance.now(),
    duration,
    climaxTime,
    bannerTime,
    hitStopDuration: 0.15,
    timeScale: 0,
    hitStopPlayed: false,
    climaxTriggered: false,
    bannerTriggered: false,
    vortexSnapTriggered: false,
    screenFlashAlpha: 0.72,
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
        maxRadius: r * 2.4,
        age: 0,
        duration: 0.45,
        color: '#FFFFFF',
        lineWidth: 4,
      },
    ],
  };
}

export function getBossDefeatHudSnapshot(
  state: BossDefeatCinematicState | null
): BossDefeatCinematicHud | null {
  if (!state) return null;
  return {
    active: true,
    progress: Math.min(1, state.elapsed / state.duration),
    bannerVisible: state.bannerTriggered,
    bannerTitle: state.bannerTitle,
    bossName: state.bossName,
    animType: state.animType,
    accentColor: state.accentColor,
  };
}

function spawnChainClimaxDebris(state: BossDefeatCinematicState) {
  // Double concentric shockwaves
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

  // Spinning steel armor debris plates (capped for mobile smoothness)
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

  // Incandescent fiery sparks across the battlefield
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

  // Faceted crystal shards with glowing trails (capped)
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

  // Strictly advance on real time (never stalled by timeScale === 0 or frame hitches)
  state.elapsed = Math.max(state.elapsed + safeRealDt, wallElapsedSec);

  // Hit-stop first 0.15s, then smooth slow-mo ramp 0.35 -> 1.0
  if (state.elapsed < state.hitStopDuration) {
    state.timeScale = 0;
  } else {
    const ramp = Math.min(1, (state.elapsed - state.hitStopDuration) / 1.45);
    state.timeScale = 0.35 + 0.65 * (ramp * ramp * (3 - 2 * ramp));
  }

  const simDt = safeRealDt * Math.max(0.12, state.timeScale);
  state.heroAuraTimer = Math.min(state.heroAuraDuration, state.heroAuraTimer + safeRealDt);
  state.screenFlashAlpha = Math.max(0, state.screenFlashAlpha - safeRealDt * 2.1);

  // Trigger sequential pre-climax sub-blasts / cracks / glitch rips
  for (let i = 0; i < state.subBlasts.length; i++) {
    const sb = state.subBlasts[i];
    if (!sb.triggered && state.elapsed >= sb.triggerTime) {
      sb.triggered = true;
      safeCallback('onSubBlast', () =>
        callbacks.onSubBlast(state.animType, i, state.subBlasts.length)
      );
      const shakePower = 3.5 + (i / Math.max(1, state.subBlasts.length - 1)) * 6.5;
      safeCallback('onShake', () => callbacks.onShake(shakePower));

      const bx = state.x + sb.dx;
      const by = state.y + sb.dy;
      if (state.animType === 'chain_detonation') {
        // Local smoke puff + flying hot sparks (strictly capped)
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
        // Shed glowing cyan-magenta digital voxels (strictly capped)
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
      }
    }
    if (sb.triggered) {
      sb.age += safeRealDt;
    }
  }

  // Continuous rising vibration shake just before climax
  if (state.elapsed > state.hitStopDuration && state.elapsed < state.climaxTime) {
    const buildup = (state.elapsed - state.hitStopDuration) / (state.climaxTime - state.hitStopDuration);
    if (buildup > 0.55) {
      safeCallback('onShake', () => callbacks.onShake(2.2 + buildup * 4.2));
    }
  }

  // Reactor implosion strands converging inward during 0.0 -> 1.6s
  if (state.animType === 'reactor_collapse' && !state.climaxTriggered) {
    const pullBoost = 1 + (state.elapsed / state.climaxTime) * 2.2;
    for (const strand of state.implosionStrands) {
      strand.dist -= strand.speed * pullBoost * simDt;
      if (strand.dist <= 6) {
        strand.dist = strand.startDist;
      }
    }
  }

  // Climax trigger
  if (!state.climaxTriggered && state.elapsed >= state.climaxTime) {
    state.climaxTriggered = true;
    safeCallback('onClimax', () => callbacks.onClimax(state.animType));
    safeCallback('onShake', () => callbacks.onShake(16));
    safeCallback('onVibrate', () => callbacks.onVibrate([35, 25, 65]));

    if (state.animType === 'chain_detonation') {
      state.screenFlashColor = '#FFF7ED';
      state.screenFlashAlpha = 0.85;
      spawnChainClimaxDebris(state);
    } else if (state.animType === 'reactor_collapse') {
      state.screenFlashColor = '#ECFEFF';
      state.screenFlashAlpha = 0.94;
      spawnReactorSupernova(state);
    } else if (state.animType === 'cryo_shatter') {
      state.screenFlashColor = '#E0F2FE';
      state.screenFlashAlpha = 0.82;
      spawnCryoShatterShards(state);
    } else {
      // rift_collapse: vortex opens forcefully at 1.5s and pulls hull in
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
    }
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
    if (state.animType === 'rift_collapse' && state.climaxTriggered && !state.vortexSnapTriggered && d.kind === 'voxel') {
      // Spiral voxels into the open rift vortex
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

  return {
    finished: state.elapsed >= state.duration || wallElapsedMs >= BOSS_DEFEAT_FAILSAFE_MS,
    simDt,
  };
}

function drawBossSilhouette(
  ctx: CanvasRenderingContext2D,
  state: BossDefeatCinematicState,
  hitFlash: boolean
) {
  drawEnemyModel(ctx, {
    type: state.bossType,
    time: state.elapsed,
    hitFlash,
    slowed: state.animType === 'cryo_shatter',
    elite: false,
    bossPhase: state.bossPhase,
    omega: state.omega,
    reflectActive: false,
    danger: 1,
    sniperAimProgress: 0,
    sniperLaserLen: 0,
    shieldFlash: 0,
    phaseGlitch: state.animType === 'rift_collapse' ? 1 : 0,
    carrierCharge: 0,
    sectorPrimary: state.sectorPrimary,
  });
}

export function renderBossDefeatCinematic(
  ctx: CanvasRenderingContext2D,
  state: BossDefeatCinematicState,
  worldW: number,
  worldH: number
) {
  const inHitStop = state.elapsed < state.hitStopDuration;

  ctx.save();

  // Subtle dark cinematic radial focus vignette
  const vigAlpha = Math.min(0.42, state.elapsed * 0.9) * Math.max(0.25, 1 - Math.max(0, state.elapsed - 2.4) * 1.1);
  const vig = ctx.createRadialGradient(state.x, state.y, 40, worldW / 2, worldH / 2, worldH * 0.72);
  vig.addColorStop(0, 'rgba(2, 6, 23, 0)');
  vig.addColorStop(1, `rgba(2, 6, 23, ${vigAlpha.toFixed(3)})`);
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, worldW, worldH);

  // ==================== 1. CHAIN DETONATION ====================
  if (state.animType === 'chain_detonation') {
    if (!state.climaxTriggered) {
      const p = Math.min(1, state.elapsed / state.climaxTime);
      const tilt = p * 0.34 * Math.sin(p * 1.9 + 0.5);
      const jitterX = (Math.random() - 0.5) * (2.5 + p * 8);
      const jitterY = (Math.random() - 0.5) * (2 + p * 6);
      ctx.save();
      ctx.translate(state.x + jitterX, state.y + jitterY + p * 12);
      ctx.rotate(tilt);
      drawBossSilhouette(ctx, state, inHitStop || Math.sin(state.elapsed * 38) > 0.72);
      // Glowing molten core bleed over damaged hull
      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, state.radius * 1.15);
      glow.addColorStop(0, `rgba(254, 240, 138, ${(0.22 + p * 0.55).toFixed(2)})`);
      glow.addColorStop(0.55, `rgba(249, 115, 22, ${(0.12 + p * 0.35).toFixed(2)})`);
      glow.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, state.radius * 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Sequential orange-yellow local explosions
    for (const sb of state.subBlasts) {
      if (!sb.triggered || sb.age >= sb.duration) continue;
      const t = sb.age / sb.duration;
      const r = sb.radius * (0.4 + t * 1.25);
      const alpha = 1 - t;
      const bx = state.x + sb.dx;
      const by = state.y + sb.dy;
      ctx.save();
      ctx.globalAlpha = alpha;
      const grad = ctx.createRadialGradient(bx, by, 1, bx, by, r);
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(0.32, '#FEF08A');
      grad.addColorStop(0.7, '#FB923C');
      grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 2 * alpha;
      ctx.beginPath();
      ctx.arc(bx, by, r * 0.9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // ==================== 2. REACTOR COLLAPSE ====================
  if (state.animType === 'reactor_collapse') {
    if (!state.climaxTriggered) {
      const p = Math.min(1, state.elapsed / state.climaxTime);
      // Last 0.22s violently compresses to a blinding point before supernova
      const compressStart = 0.84;
      const scale =
        p < compressStart
          ? 1 + (p / compressStart) * 0.14
          : Math.max(0.08, 1.14 * (1 - (p - compressStart) / (1 - compressStart)));

      // Inward energy streams being sucked from across the entire battlefield
      ctx.save();
      for (const strand of state.implosionStrands) {
        const x1 = state.x + Math.cos(strand.angle) * strand.dist;
        const y1 = state.y + Math.sin(strand.angle) * strand.dist;
        const x2 = state.x + Math.cos(strand.angle) * (strand.dist + strand.length);
        const y2 = state.y + Math.sin(strand.angle) * (strand.dist + strand.length);
        const a = Math.min(1, 0.3 + p * 0.7) * Math.min(1, strand.dist / 50);
        ctx.strokeStyle = strand.color;
        ctx.globalAlpha = a;
        ctx.lineWidth = strand.width;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(x1, y1, strand.width * 0.85, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Boss hull trembling & compressing
      const jx = (Math.random() - 0.5) * (3 + p * 7);
      const jy = (Math.random() - 0.5) * (3 + p * 7);
      ctx.save();
      ctx.translate(state.x + jx, state.y + jy);
      ctx.scale(scale, scale);
      drawBossSilhouette(ctx, state, inHitStop || p > 0.76);
      ctx.restore();

      // Swelling cyan/violet overloaded reactor core
      const coreR =
        p < compressStart
          ? 12 + (p / compressStart) * (state.radius * 0.95)
          : Math.max(6, state.radius * 1.05 * (1 - (p - compressStart) / (1 - compressStart)));
      ctx.save();
      const coreGrad = ctx.createRadialGradient(state.x, state.y, 2, state.x, state.y, coreR * 1.7);
      coreGrad.addColorStop(0, '#FFFFFF');
      coreGrad.addColorStop(0.32, '#67E8F9');
      coreGrad.addColorStop(0.68, '#A855F7');
      coreGrad.addColorStop(1, 'rgba(168, 85, 247, 0)');
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(state.x, state.y, coreR * 1.7, 0, Math.PI * 2);
      ctx.fill();

      // Spinning magnetic containment arcs collapsing inward
      ctx.strokeStyle = '#67E8F9';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(state.x, state.y, coreR * 1.15, state.elapsed * 7, state.elapsed * 7 + Math.PI * 1.3);
      ctx.stroke();
      ctx.strokeStyle = '#E879F9';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(state.x, state.y, coreR * 0.85, -state.elapsed * 9, -state.elapsed * 9 + Math.PI * 1.4);
      ctx.stroke();
      ctx.restore();
    } else {
      // Supernova starburst flare after climax
      const post = Math.min(1, (state.elapsed - state.climaxTime) / 1.15);
      const flareAlpha = Math.max(0, 1 - post);
      ctx.save();
      ctx.globalAlpha = flareAlpha;
      const novaGrad = ctx.createRadialGradient(
        state.x,
        state.y,
        4,
        state.x,
        state.y,
        140 + post * 180
      );
      novaGrad.addColorStop(0, '#FFFFFF');
      novaGrad.addColorStop(0.25, '#67E8F9');
      novaGrad.addColorStop(0.6, 'rgba(192, 132, 252, 0.55)');
      novaGrad.addColorStop(1, 'rgba(192, 132, 252, 0)');
      ctx.fillStyle = novaGrad;
      ctx.beginPath();
      ctx.arc(state.x, state.y, 140 + post * 180, 0, Math.PI * 2);
      ctx.fill();

      // Horizontal & diagonal neon lens flares
      ctx.fillStyle = '#CFFAFE';
      ctx.fillRect(0, state.y - 3 * flareAlpha, worldW, 6 * flareAlpha);
      ctx.restore();
    }
  }

  // ==================== 3. RIFT COLLAPSE ====================
  if (state.animType === 'rift_collapse') {
    const vortexX = state.x;
    const vortexY = state.y + 34;

    // Spatial rift vortex beneath the boss during 1.5s -> 2.38s
    if (state.climaxTriggered && !state.vortexSnapTriggered) {
      const vp = Math.min(1, (state.elapsed - state.climaxTime) / (2.38 - state.climaxTime));
      const openFactor = vp < 0.78 ? Math.min(1, vp / 0.25) : Math.max(0.05, 1 - (vp - 0.78) / 0.22);
      const rx = 74 * openFactor;
      const ry = 28 * openFactor;

      ctx.save();
      ctx.translate(vortexX, vortexY);
      const vGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, rx * 1.25);
      vGrad.addColorStop(0, '#020617');
      vGrad.addColorStop(0.45, '#581C87');
      vGrad.addColorStop(0.78, '#D946EF');
      vGrad.addColorStop(1, 'rgba(34, 211, 238, 0)');
      ctx.fillStyle = vGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx * 1.25, ry * 1.45, 0, 0, Math.PI * 2);
      ctx.fill();

      // Rotating dimensional rings
      for (let ring = 0; ring < 3; ring++) {
        ctx.strokeStyle = ring % 2 === 0 ? '#22D3EE' : '#F0ABFC';
        ctx.lineWidth = 2.2 - ring * 0.4;
        ctx.setLineDash([10, 6]);
        ctx.beginPath();
        ctx.ellipse(
          0,
          0,
          rx * (0.45 + ring * 0.28),
          ry * (0.45 + ring * 0.28),
          Math.sin(state.elapsed * 4 + ring) * 0.08,
          state.elapsed * (6 + ring * 3),
          state.elapsed * (6 + ring * 3) + Math.PI * 1.75
        );
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Glitching / slicing boss hull pulled into the vortex
    if (!state.vortexSnapTriggered) {
      const pullProgress = state.climaxTriggered
        ? Math.min(1, (state.elapsed - state.climaxTime) / (2.38 - state.climaxTime))
        : 0;
      const glitchIntensity = state.climaxTriggered ? 1 : Math.min(1, state.elapsed / state.climaxTime);
      const curY = state.y + (vortexY - state.y) * Math.pow(pullProgress, 1.6);
      const curScale = Math.max(0.04, 1 - Math.pow(pullProgress, 1.45));
      const spin = pullProgress * Math.PI * 1.8;

      const sliceCount = 4;
      const boxH = state.radius * 2.5;
      const sliceH = boxH / sliceCount;

      for (let s = 0; s < sliceCount; s++) {
        const yTop = -boxH / 2 + s * sliceH;
        const shift =
          Math.sin(state.elapsed * 48 + s * 2.7) * (6 + glitchIntensity * 22) * (1 - pullProgress * 0.4);
        const flickerHide = Math.sin(state.elapsed * 65 + s * 4.1) > 0.86 && glitchIntensity > 0.35;
        if (flickerHide) continue;

        ctx.save();
        ctx.translate(state.x, curY);
        ctx.rotate(spin);
        ctx.scale(curScale, curScale * (1 - pullProgress * 0.35));

        ctx.beginPath();
        ctx.rect(-state.radius * 2, yTop, state.radius * 4, sliceH + 0.5);
        ctx.clip();

        // Main glitched slice
        ctx.save();
        ctx.translate(shift, 0);
        drawBossSilhouette(ctx, state, inHitStop);
        ctx.restore();

        // RGB chromatic aberration strips (cyan & magenta edges)
        ctx.globalAlpha = 0.45 * glitchIntensity;
        ctx.fillStyle = s % 2 === 0 ? '#22D3EE' : '#EC4899';
        ctx.fillRect(-state.radius * 1.2 + shift * 1.35, yTop + 1, state.radius * 2.4, Math.max(2, sliceH * 0.36));
        ctx.restore();
      }
    }
  }

  // ==================== 4. CRYO SHATTER / ARMOR OVERLOAD ====================
  if (state.animType === 'cryo_shatter') {
    if (!state.climaxTriggered) {
      const p = Math.min(1, state.elapsed / state.climaxTime);
      const vib = 2 + p * 7.5;
      const jx = (Math.random() - 0.5) * vib;
      const jy = (Math.random() - 0.5) * vib;

      ctx.save();
      ctx.translate(state.x + jx, state.y + jy);
      drawBossSilhouette(ctx, state, inHitStop || p > 0.86);

      // Internal pressurized cryo-overload luminescence
      const innerGlow = ctx.createRadialGradient(0, 0, 2, 0, 0, state.radius * 1.1);
      innerGlow.addColorStop(0, `rgba(224, 242, 254, ${(0.25 + p * 0.65).toFixed(2)})`);
      innerGlow.addColorStop(0.6, `rgba(56, 189, 248, ${(0.12 + p * 0.42).toFixed(2)})`);
      innerGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = innerGlow;
      ctx.beginPath();
      ctx.arc(0, 0, state.radius * 1.15, 0, Math.PI * 2);
      ctx.fill();

      // Rapidly spreading incandescent fracture cracks across the hull (no shadowBlur)
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const crack of state.cracks) {
        if (state.elapsed < crack.triggerTime) continue;
        const grow = Math.min(1, (state.elapsed - crack.triggerTime) / 0.24);
        const maxSegs = crack.points.length - 1;
        const fSeg = grow * maxSegs;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(crack.points[0].x, crack.points[0].y);
        for (let k = 1; k <= maxSegs; k++) {
          if (fSeg >= k) {
            ctx.lineTo(crack.points[k].x, crack.points[k].y);
          } else if (fSeg > k - 1) {
            const frac = fSeg - (k - 1);
            const prev = crack.points[k - 1];
            const next = crack.points[k];
            ctx.lineTo(prev.x + (next.x - prev.x) * frac, prev.y + (next.y - prev.y) * frac);
            break;
          }
        }
        const baseW = crack.width * (0.85 + p * 0.55);
        // Lightweight outer halo stroke instead of shadowBlur
        ctx.globalAlpha = 0.32;
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = baseW * 2.6;
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = crack.color;
        ctx.lineWidth = baseW;
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }
  }

  // ==================== SHOCKWAVE RINGS (no shadowBlur) ====================
  for (const sw of state.shockwaves) {
    const p = sw.age / sw.duration;
    const alpha = Math.max(0, 1 - p);
    const coreW = Math.max(1, sw.lineWidth * alpha);
    ctx.save();
    ctx.strokeStyle = sw.color;
    // Soft translucent halo ring
    ctx.globalAlpha = alpha * 0.28;
    ctx.lineWidth = coreW * 2.6;
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
    ctx.stroke();
    // Crisp inner ring
    ctx.globalAlpha = alpha;
    ctx.lineWidth = coreW;
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // ==================== DEBRIS, SHARDS, VOXELS, SPARKS (no shadowBlur) ====================
  for (const d of state.debris) {
    const alpha = Math.max(0, 1 - Math.pow(d.life / d.maxLife, 1.55));
    ctx.save();
    if ((d.kind === 'shard' || d.kind === 'spark') && d.trail.length > 1) {
      ctx.strokeStyle = d.color;
      ctx.lineCap = 'round';
      for (let t = 1; t < d.trail.length; t++) {
        const segAlpha = (t / d.trail.length) * alpha * (d.kind === 'shard' ? 0.5 : 0.4);
        ctx.globalAlpha = segAlpha;
        ctx.lineWidth = d.kind === 'shard' ? (t / d.trail.length) * 4.2 : 2;
        ctx.beginPath();
        ctx.moveTo(d.trail[t - 1].x, d.trail[t - 1].y);
        ctx.lineTo(d.trail[t].x, d.trail[t].y);
        ctx.stroke();
      }
    }

    ctx.globalAlpha = d.kind === 'smoke' ? alpha * 0.42 : alpha;
    ctx.translate(d.x, d.y);
    ctx.rotate(d.rot);

    if (d.kind === 'smoke') {
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.arc(0, 0, d.w * 0.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.kind === 'steel') {
      ctx.fillStyle = d.color;
      ctx.strokeStyle = d.edgeColor;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-d.w * 0.5, -d.h * 0.35);
      ctx.lineTo(d.w * 0.35, -d.h * 0.55);
      ctx.lineTo(d.w * 0.55, d.h * 0.25);
      ctx.lineTo(-d.w * 0.3, d.h * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (d.kind === 'shard') {
      ctx.fillStyle = d.color;
      ctx.strokeStyle = d.edgeColor;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(d.w * 0.7, 0);
      ctx.lineTo(-d.w * 0.2, -d.h * 0.65);
      ctx.lineTo(-d.w * 0.65, d.h * 0.12);
      ctx.lineTo(-d.w * 0.1, d.h * 0.62);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (d.kind === 'voxel') {
      ctx.fillStyle = d.color;
      ctx.fillRect(-d.w / 2, -d.h / 2, d.w, d.h);
      ctx.strokeStyle = d.edgeColor;
      ctx.lineWidth = 0.9;
      ctx.strokeRect(-d.w / 2, -d.h / 2, d.w, d.h);
    } else {
      ctx.fillStyle = d.color;
      ctx.fillRect(-d.w, -d.h / 2, d.w * 2, d.h);
    }
    ctx.restore();
  }

  // ==================== HIT-STOP / CLIMAX SCREEN FLASH ====================
  if (state.screenFlashAlpha > 0.005) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.85, state.screenFlashAlpha);
    ctx.fillStyle = state.screenFlashColor;
    ctx.fillRect(0, 0, worldW, worldH);
    ctx.restore();
  }

  ctx.restore();
}
