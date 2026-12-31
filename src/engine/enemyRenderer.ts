import { EnemyType } from '../types/game';
import { drawEnemyShip } from '../render/enemyShipsRenderer';
import { drawBossFlagship } from '../render/bossRenderer';

export interface EnemyRenderOptions {
  type: EnemyType;
  time: number;
  hitFlash?: boolean;
  slowed?: boolean;
  elite?: boolean;
  bossPhase?: 1 | 2 | 3;
  /** 0..1 proximity danger for sapper */
  danger?: number;
  /** 0..1 sniper charge/lock progress */
  sniperAimProgress?: number;
  /** Distance from sniper center to Bastion in world units */
  sniperLaserLen?: number;
  /** 0..1 shieldbearer impact flare timer ratio */
  shieldFlash?: number;
  /** 0..1 phase jumper pre-blink glitch intensity */
  phaseGlitch?: number;
  /** 0..1 carrier pre-spawn / bay launch flare */
  carrierCharge?: number;
  /** 0..1 muzzle flash intensity right after firing */
  muzzleFlash?: number;
  /** 0..1 melee ram / close-range burst flash */
  meleeFlash?: number;
  /** Visual firing recoil shift backward along -Y */
  recoilOffset?: number;
  /** Lateral banking tilt in radians during lane maneuvers */
  bankAngle?: number;
  /** 0..1 HP ratio for enraged ship states */
  hpRatio?: number;
  /** True when surging forward with afterburners */
  afterburnerBoost?: boolean;
  /** True when energy shield arc is active */
  shieldActive?: boolean;
  /** 0..1 bay open & launch charge */
  bayCharge?: number;
  /** True for undiscovered Archive silhouette cards */
  locked?: boolean;
  /** Optional sector primary tint for scout/accents */
  sectorPrimary?: string;
  /** True when rendering inside Archive/Discovery thumbnail */
  isPreview?: boolean;
  /** True for Omega bosses (Act II Sectors 29-38) */
  omega?: boolean;
  /** True when Reflector shield is active */
  reflectActive?: boolean;
  /** Boss lateral maneuvering thrust (-1..1) for RCS thruster flames */
  lateralThrust?: number;
  /** Vector from boss toward Hero for rotating deck turrets */
  aimTargetDx?: number;
  aimTargetDy?: number;
  /** 0..1 how wide boss reactor shutters are opened */
  coreOpenAmount?: number;
  /** 0..1 boss weapon telegraph charge progress */
  chargeProgress?: number;
  /** 0..1 boss weapon barrel kickback */
  weaponRecoil?: number;
  /** True when boss reactor overcharge / overheat is active */
  coreOverchargeActive?: boolean;
  /** Active boss attack kind for charge coloration */
  activeAttackKind?: string | null;
}

export function isBossType(type: EnemyType): boolean {
  return type.startsWith('boss_');
}

export function getEnemyShardColor(type: EnemyType, fallback = '#FB7185'): string {
  switch (type) {
    case 'scout':
      return '#FB7185';
    case 'shieldbearer':
      return '#38BDF8';
    case 'sapper':
      return '#F97316';
    case 'sniper':
      return '#F43F5E';
    case 'phase_jumper':
      return '#C084FC';
    case 'medic':
      return '#34D399';
    case 'carrier':
      return '#818CF8';
    case 'juggernaut':
      return '#FB923C';
    case 'boss_perimeter':
      return '#FB7185';
    case 'boss_engineer':
      return '#E879F9';
    case 'boss_core':
      return '#FBBF24';
    case 'boss_cryo':
      return '#38BDF8';
    case 'boss_architect':
      return '#34D399';
    case 'boss_void':
      return '#C084FC';
    case 'boss_helios':
      return '#F59E0B';
    case 'boss_omega':
      return '#2DD4BF';
    case 'boss_prism':
      return '#60A5FA';
    case 'boss_singularity':
      return '#F43F5E';
    case 'boss_magnetar':
      return '#22D3EE';
    case 'boss_hydra':
      return '#4ADE80';
    case 'boss_crimson':
      return '#F43F5E';
    case 'boss_chronos':
      return '#A78BFA';
    case 'boss_eternity':
      return '#FDE047';
    case 'stealth':
      return '#94A3B8';
    case 'splitter':
      return '#34D399';
    case 'jammer':
      return '#A78BFA';
    case 'shield_proj':
      return '#38BDF8';
    case 'berserker':
      return '#FB7185';
    case 'mortar':
      return '#F97316';
    case 'leech':
      return '#E879F9';
    case 'mirror':
      return '#F8FAFC';
    case 'chrono':
      return '#818CF8';
    case 'incubator':
      return '#4ADE80';
    case 'breaker':
      return '#EF4444';
    case 'commander':
      return '#FBBF24';
    case 'boss_vulcan':
      return '#F97316';
    case 'boss_stormbird':
      return '#38BDF8';
    case 'boss_matriarch':
      return '#E879F9';
    case 'boss_corrosion_hydra':
      return '#84CC16';
    case 'boss_magnet_colossus':
      return '#22D3EE';
    case 'boss_arsenal':
      return '#FB7185';
    case 'boss_chronos_x':
      return '#A78BFA';
    case 'boss_megaconveyor':
      return '#F59E0B';
    case 'boss_stardevourer':
      return '#FB923C';
    case 'boss_nexus_abs':
      return '#FDE047';
    // Act II regular enemies
    case 'warper':
      return '#C084FC';
    case 'parasite':
      return '#84CC16';
    case 'cryo_drone':
      return '#38BDF8';
    case 'siphon':
      return '#E879F9';
    case 'rammer':
      return '#F97316';
    case 'reflector':
      return '#FBBF24';
    case 'brood_queen':
      return '#D946EF';
    case 'linker':
      return '#2DD4BF';
    case 'volatile':
      return '#FB7185';
    case 'nexus_guard':
      return '#FDE047';
    // Act II bosses
    case 'boss_ice_leviathan':
      return '#38BDF8';
    case 'boss_phantom_dreadnought':
      return '#C084FC';
    case 'boss_mirror_emperor':
      return '#E2E8F0';
    case 'boss_energy_devourer':
      return '#E879F9';
    case 'boss_titan_rammer':
      return '#F97316';
    case 'boss_swarm_smith':
      return '#84CC16';
    case 'boss_triple_singularity':
      return '#F43F5E';
    case 'boss_entropy_lord':
      return '#818CF8';
    case 'boss_high_inquisitor':
      return '#FBBF24';
    case 'boss_primal_source':
      return '#FDE047';
    // Act III regular enemies (5.0)
    case 'quantum_wraith':
      return '#38BDF8';
    case 'void_weaver':
      return '#C084FC';
    case 'null_paladin':
      return '#FDE047';
    case 'rift_colossus':
      return '#FB7185';
    case 'chrono_archon':
      return '#2DD4BF';
    // Act III bosses (5.0)
    case 'boss_rift_sentinel':
      return '#38BDF8';
    case 'boss_quantum_hydra':
      return '#34D399';
    case 'boss_void_empress':
      return '#C084FC';
    case 'boss_tachyon_titan':
      return '#22D3EE';
    case 'boss_astral_weaver':
      return '#A78BFA';
    case 'boss_entropy_engine':
      return '#F97316';
    case 'boss_eclipse_monarch':
      return '#FB923C';
    case 'boss_omega_prime':
      return '#F472B6';
    case 'boss_reality_eater':
      return '#E879F9';
    case 'boss_beyond_absolute':
      return '#FDE047';
    // Act IV enemies & bosses
    case 'astral_lancer':
      return '#38BDF8';
    case 'singularity_orb':
      return '#A855F7';
    case 'entropy_sentinel':
      return '#22D3EE';
    case 'abyssal_leecher':
      return '#FB7185';
    case 'cosmic_juggernaut':
      return '#FDE047';
    case 'boss_abyss_warden':
      return '#38BDF8';
    case 'boss_astral_seraph':
      return '#22D3EE';
    case 'boss_gravity_archon':
      return '#A855F7';
    case 'boss_dark_forge_titan':
      return '#F97316';
    case 'boss_prism_sovereign':
      return '#60A5FA';
    case 'boss_pulsar_leviathan':
      return '#2DD4BF';
    case 'boss_chrono_nemesis':
      return '#C084FC';
    case 'boss_crimson_behemoth':
      return '#FB7185';
    case 'boss_supernova_avatar':
      return '#FBBF24';
    case 'boss_eternal_horizon':
      return '#FDE047';
    case 'boss_astral_colossus':
      return '#38BDF8';
    case 'boss_rift_overlord':
      return '#F43F5E';
    default:
      return fallback;
  }
}

// ---------------------------------------------------------------------------
// Unified Entry Point — Used 1-to-1 by CombatEngine & EnemyIllustration
// ---------------------------------------------------------------------------

export function drawEnemyModel(ctx: CanvasRenderingContext2D, opts: EnemyRenderOptions) {
  const boss = isBossType(opts.type);

  if (!boss) {
    ctx.save();
    if (opts.locked) {
      ctx.globalAlpha = 0.55;
    }
    drawEnemyShip(ctx, {
      type: opts.type,
      time: opts.time,
      hitFlash: opts.hitFlash,
      slowed: opts.slowed,
      elite: opts.elite,
      danger: opts.danger,
      sniperAimProgress: opts.sniperAimProgress,
      sniperLaserLen: opts.sniperLaserLen,
      shieldFlash: opts.shieldFlash,
      phaseGlitch: opts.phaseGlitch,
      bayCharge: opts.bayCharge ?? opts.carrierCharge,
      muzzleFlash: opts.muzzleFlash,
      meleeFlash: opts.meleeFlash,
      recoilOffset: opts.recoilOffset,
      bankAngle: opts.bankAngle,
      hpRatio: opts.hpRatio,
      afterburnerBoost: opts.afterburnerBoost,
      shieldActive: opts.shieldActive ?? true,
      reflectActive: opts.reflectActive,
      locked: opts.locked,
      sectorPrimary: opts.sectorPrimary,
      isPreview: opts.isPreview,
    });
    if (opts.hitFlash && !opts.isPreview) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.56)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 17, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    return;
  }

  drawBossFlagship(ctx, {
    type: opts.type,
    time: opts.time,
    hpRatio: opts.hpRatio ?? 1,
    bossPhase: opts.bossPhase ?? 1,
    omega: opts.omega,
    hitFlash: opts.hitFlash,
    slowed: opts.slowed,
    locked: opts.locked,
    bankAngle: opts.bankAngle ?? 0,
    lateralThrust: opts.lateralThrust ?? 0,
    aimTargetDx: opts.aimTargetDx ?? 0,
    aimTargetDy: opts.aimTargetDy ?? 260,
    coreOpenAmount: opts.coreOpenAmount ?? 0,
    chargeProgress: opts.chargeProgress ?? 0,
    weaponRecoil: opts.weaponRecoil ?? 0,
    coreOverchargeActive: opts.coreOverchargeActive ?? false,
    activeAttackKind: opts.activeAttackKind ?? null,
    sectorPrimary: opts.sectorPrimary,
    isPreview: opts.isPreview,
  });
  if (opts.hitFlash && !opts.isPreview) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.44)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 44, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

