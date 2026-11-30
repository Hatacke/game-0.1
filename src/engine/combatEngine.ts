import { musicEngine } from '../audio/musicEngine';
import { soundEngine } from '../audio/soundEngine';
import {
  getBaseSiegeRewards,
  getBaseTurretStats,
  getBaseWallMaxHp,
} from '../data/baseConfig';
import {
  getEnemyArchiveEntry,
  getSectorById,
  getSkillById,
  getSkillCooldownForLevel,
  getWeaponById,
  getWeaponForBoss,
  ROGUELITE_UPGRADES,
  SKILLS_CATALOG,
} from '../data/campaign';
import {
  generateEndlessWave,
  getEndlessCycleNumber,
  getEndlessScaling,
} from '../data/endlessGenerator';
import { getExpansionEnemyHpScale } from '../data/sectorsExpansion';
import { getHeroSkinById } from '../data/exoticWeaponsAndSkins';
import { FrameBudgetMonitor, ObjectPool } from '../game/ObjectPool';
import { drawEnemyModel, getEnemyShardColor } from './enemyRenderer';
import {
  DiscoveryEvent,
  DiscoveryId,
  EnemyType,
  FieldObjectKind,
  HeroSkinDef,
  HudSnapshot,
  MissionConfig,
  MissionOutcome,
  PlayerProgress,
  RogueliteUpgrade,
  SectorConfig,
  SkillId,
  WaveBannerEvent,
  WeaponDef,
  WeaponId,
} from '../types/game';

const WORLD_W = 360;
const WORLD_H = 740;
const LANE_CENTERS: [number, number, number] = [66, 180, 294];
const LANE_WIDTH = 104;
const HERO_Y = 648;
const BASTION_Y = 688;

type BossModuleKind =
  | 'hangar'
  | 'void_node'
  | 'sniper_pod'
  | 'shield_gen'
  | 'wing_turret';

interface BossModule {
  id: string;
  lane: 0 | 2;
  kind: BossModuleKind;
  label: string;
  hp: number;
  maxHp: number;
  destroyed: boolean;
  hitFlash: number;
  actionTimer: number;
  sniperAim: number; // 0..1 for sniper_pod
  accentColor: string;
}

interface EnemyEntity {
  id: number;
  type: EnemyType;
  lane: 0 | 1 | 2;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  speed: number;
  radius: number;
  damage: number;
  goldValue: number;
  hitFlash: number;
  recoilY: number;
  shieldFlash: number;
  bayFlash: number;
  slowTimer: number;
  stunTimer: number;
  attackCooldown: number;
  specialCooldown: number; // phase blink / medic heal / juggernaut shot / carrier spawn / sniper aim
  sniperAimProgress: number; // 0..1 while sniper charges shot
  elite: boolean;
  isBoss: boolean;
  bossPhase: 1 | 2;
  bossName?: string;
  bossTargetLane: 0 | 1 | 2;
  bossMoveTimer: number;
  telegraphLanes: (0 | 1 | 2)[];
  telegraphTimer: number;
  telegraphDuration: number;
  summonCooldown: number;
  // Upgraded 3-lane interactive boss mechanics
  bossModules: BossModule[];
  bossShieldedLanes: (0 | 1 | 2)[];
  bossVulnerableLane: 0 | 1 | 2 | null;
  bossInvulnerable: boolean;
  bossPatternTimer: number;
  bossRegenTimer: number;
  bossCryoLane: 0 | 1 | 2 | null;
  bossShardTimer: number;
  bossCastLabel: string | null;
  bossCastInterruptible: boolean;
  bossInterruptDamage: number;
  bossInterruptThreshold: number;
  bossHeliosStage: 0 | 1 | 2 | 3; // 0/1/2 = wave lanes 1->2->3, 3 = cooled core window
  bossReconfigFlash: number;
  bossArmorShed: boolean;
  bossVoidNodesDeployed: boolean;
  vulnerableTimer: number;
  vulnerableBonus: number;
  // 2.0 enemy & boss extensions
  hitCounter: number;
  acidMeltTimer: number;
  leechTimer: number;
  bossSubPhase3: boolean;
  // 4.0 Act II extensions
  omega?: boolean;
  reflectTimer?: number;
  reflectActive?: boolean;
  warped?: boolean;
}

interface FieldObjectEntity {
  id: number;
  kind: FieldObjectKind;
  lane: 0 | 1 | 2;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  hitFlash: number;
  pulsePhase: number;
}

interface ProjectileEntity {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  isCrit: boolean;
  isIntercept: boolean;
  targetId: number;
  targetKind: 'enemy' | 'field_object' | 'boss_module' | 'ice_shard';
  lane: 0 | 1 | 2;
  isRicochet: boolean;
  ricochetsLeft: number;
  chainLightningStacks: number;
  pierceLeft: number;
  splashRadius: number;
  splashMult: number;
  weaponArcProc: boolean;
  armorPierce: number;
  hitIds: Set<number>;
  hitBoltIds?: Set<number>;
  color: string;
  fromTurret: boolean;
  fromOverdrive: boolean;
  weaponId?: WeaponId;
  homing?: boolean;
  acidDuration?: number;
  knockbackPower?: number;
  cryoSlowDuration?: number;
  cryoBonusVsSlowed?: number;
  guaranteedRicochetMult?: number;
  splitOnKillCount?: number;
  novaExplosion?: boolean;
  singularityPull?: boolean;
  executeThreshold?: number;
  cooldownRefundOnKill?: number;
  vulnerabilizeOnHit?: number;
}

interface EnemyBoltEntity {
  id?: number;
  x: number;
  y: number;
  vy: number;
  damage: number;
  lane: 0 | 1 | 2;
  color: string;
  destructible?: boolean;
  hp?: number;
  maxHp?: number;
  radius?: number;
  hitFlash?: number;
  kind?: 'plasma' | 'ice_shard' | 'sniper_bolt' | 'mortar_shell';
}

interface ParticleEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  color: string;
  shape: 'diamond' | 'square' | 'shard';
  angle?: number;
  vAngle?: number;
}

interface FloatingTextEntity {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
}

interface WaveSpawnQueueItem {
  time: number;
  type: EnemyType;
  lane: 0 | 1 | 2;
  elite: boolean;
}

interface FieldSpawnQueueItem {
  time: number;
  kind: FieldObjectKind;
}

interface VisualEffect {
  kind:
    | 'pulse_wave'
    | 'orbital_beam'
    | 'boss_slam'
    | 'phase_burst'
    | 'emp_ring'
    | 'heal_ring'
    | 'lightning_arc'
    | 'gravity_wave'
    | 'stasis_strike'
    | 'barrier_wave'
    | 'sapper_blast'
    | 'intercept_beam'
    | 'plasma_splash'
    | 'gravity_well'
    | 'nova_ring'
    | 'meteor_strike'
    | 'laser_sat';
  timer: number;
  duration: number;
  lane?: 0 | 1 | 2;
  x?: number;
  y?: number;
  x2?: number;
  y2?: number;
  radius?: number;
  points?: { x: number; y: number }[];
  color: string;
}

export interface CombatCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onIskraMessage: (text: string, mood?: 'calm' | 'alert' | 'victory', durationMs?: number) => void;
  onRogueliteOffer: (cards: RogueliteUpgrade[]) => void;
  onDiscovery: (event: DiscoveryEvent) => void;
  onWaveBanner: (banner: WaveBannerEvent) => void;
  onMissionComplete: (outcome: MissionOutcome) => void;
}

export class CombatEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private mission: MissionConfig;
  private sector: SectorConfig;
  private progress: PlayerProgress;
  private callbacks: CombatCallbacks;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private paused = false;
  private awaitingUpgrade = false;
  private awaitingDiscovery = false;
  private ended = false;
  private speedMultiplier: 1 | 2 = 1;
  private seenIntelIds: Set<DiscoveryId>;
  private discoveryHighlights: { x: number; y: number; radius: number; color: string }[] = [];

  private entityCounter = 1;
  private elapsedTime = 0;
  private hudSyncAccum = 0;

  // Core combat state
  private activeLane: 0 | 1 | 2 = 1;
  private heroX = LANE_CENTERS[1];
  private heroMoveStartX = LANE_CENTERS[1];
  private heroMoveTargetX = LANE_CENTERS[1];
  private heroMoveElapsed = 0.09;
  private readonly heroMoveDuration = 0.09; // 90 ms snappy glide
  private heroFireTimer = 0;
  private heroWaitingForTarget = false;
  private heroRecoil = 0;
  private shotsFiredCounter = 0;
  private weapon: WeaponDef;
  private voidResonatorTargetKey: string | null = null;
  private voidResonatorHits = 0;
  private gatlingRampStacks = 0;

  // "Intercept" lane-switch bonus mechanic
  private readonly interceptCooldownMax = 2.5;
  private readonly interceptWindowMax = 1.5;
  private interceptCooldown = 0;
  private interceptActiveTimer = 0;

  private bastionMaxHp = 120;
  private bastionHp = 120;
  private bastionShield = 0;
  private bastionMaxShield = 60;
  private bastionShieldTimer = 0;
  private bastionHitFlash = 0;
  private stasisTimer = 0;
  private stasisMaxTimer = 6;
  private stasisStrikeTimer = 0;
  private tutorialStep = 0;

  // Base Siege 2.0 walls & turrets
  private isBaseSiege = false;
  private siegeLevel = 1;
  private baseWallMaxHp = 0;
  private baseWallHp = 0;
  private baseTurrets: { lane: 0 | 1 | 2; x: number; y: number; timer: number }[] = [];

  // Overdrive gauge mechanic
  private overdriveCharge = 0; // 0..100
  private overdriveActiveTimer = 0;
  private overdriveMaxTimer = 6;

  private gold = 0;
  private tacticalDamageLv = 0;
  private tacticalSpeedLv = 0;
  private tacticalRepairCount = 0;
  private tacticalTurretBoostLv = 0;
  private tacticalUpgradesBoughtInMatch = 0;
  private goldSpentInMatch = 0;
  private goldEarnedInMatch = 0;

  private equippedSkills: SkillId[] = ['pulse_wave', 'orbital_beam', 'stasis_storm'];
  private skillLevels: Partial<Record<SkillId, number>> = {
    pulse_wave: 1,
    orbital_beam: 1,
    stasis_storm: 1,
  };
  private skillCooldowns: Partial<Record<SkillId, number>> = {
    pulse_wave: 0,
    orbital_beam: 0,
    stasis_storm: 0,
  };
  private coreOverchargeTimer = 0;
  private coreOverchargeMaxTimer = 5;
  private droneTimer = 0;
  private droneMaxTimer = 8;
  private droneX = LANE_CENTERS[1];
  private droneY = HERO_Y - 56;
  private droneFireTimer = 0;
  private droneDamageMult = 0.72;
  private droneTargetPos: { x: number; y: number } | null = null;

  // 2.0 active skill buffs & summons
  private timeLoopTimer = 0;
  private magneticTrapTimer = 0;
  private magneticTrapTick = 0;
  private tempTurrets: { lane: 0 | 1 | 2; timer: number; fireTimer: number; dmgMult: number }[] = [];
  private microDrones: { x: number; y: number; timer: number; fireTimer: number; angle: number }[] = [];
  private laserSatelliteTimer = 0;
  private laserSatelliteFireTimer = 0;
  private laserSatelliteLane: 0 | 1 | 2 = 1;
  private laserSatelliteDmg = 45;
  private repairDroneTimer = 0;
  private repairDroneTickTimer = 0;
  private repairDroneAmt = 8;
  private reflectiveDomeTimer = 0;
  private energyAbsorptionTimer = 0;
  private indestructibilityTimer = 0;
  private twinBarrelTimer = 0;
  private headhunterTimer = 0;
  private chainResonanceTimer = 0;
  private instantInterceptTimer = 0;
  private reactorOverdriveTimer = 0;
  private goldImpulseTimer = 0;
  private beaconOverclockTimer = 0;
  private acidPools: {
    lane: 0 | 1 | 2;
    x: number;
    y: number;
    radius: number;
    timer: number;
    tickTimer: number;
    dmg: number;
  }[] = [];

  // Roguelite stacks
  private upgradeStacks: Record<string, number> = {};
  private turretLanes: (0 | 1 | 2)[] = [];
  private turretTimers: number[] = [];
  private turretStunTimers: number[] = [];

  // 5.0 Quantum & Exotic state + Performance / Haptics / Skins
  private aegisProtocolTimer = 0;
  private aegisBoltTimer = 0;
  private act3SurgeActive = false;
  private heroSkin: HeroSkinDef;
  private hapticsEnabled = true;
  private frameBudget = new FrameBudgetMonitor();
  private particlePool = new ObjectPool<ParticleEntity>(
    () => ({
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 3,
      alpha: 1,
      life: 0,
      maxLife: 0.3,
      color: '#2DD4BF',
      shape: 'diamond',
    }),
    (pt) => {
      pt.life = 0;
      pt.alpha = 1;
      pt.angle = undefined;
      pt.vAngle = undefined;
    },
    120,
    360
  );
  private floatingTextPool = new ObjectPool<FloatingTextEntity>(
    () => ({
      x: 0,
      y: 0,
      vy: -34,
      text: '',
      color: '#F8FAFC',
      scale: 1,
      life: 0,
      maxLife: 0.72,
    }),
    (ft) => {
      ft.life = 0;
      ft.text = '';
      ft.scale = 1;
    },
    48,
    140
  );

  // Entities
  private enemies: EnemyEntity[] = [];
  private fieldObjects: FieldObjectEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private enemyBolts: EnemyBoltEntity[] = [];
  private particles: ParticleEntity[] = [];
  private floatingTexts: FloatingTextEntity[] = [];
  private effects: VisualEffect[] = [];

  // Wave & objective tracking
  private currentWaveIdx = 0;
  private waveElapsed = 0;
  private spawnQueue: WaveSpawnQueueItem[] = [];
  private fieldSpawnQueue: FieldSpawnQueueItem[] = [];
  private waveClearDelay = 0;

  private crystalsDestroyed = 0;
  private shieldbearersDestroyed = 0;
  private medicsDestroyed = 0;
  private eliteDestroyed = 0;
  private enemiesDefeatedTotal = 0;
  private sappersDefusedInMatch = 0;
  private overdrivesUsedInMatch = 0;
  private skillsUsedInMatch = 0;
  private bastionTookHpDamage = false;
  private reachedMaxShieldInMatch = false;
  private bossDefeatedInMatch = false;
  private bossesDefeatedCount = 0;
  private bossModulesDestroyedInMatch = 0;
  private interceptKillsInMatch = 0;
  private alloyEarnedInMatch = 0;
  private techDataEarnedInMatch = 0;
  private enemiesKilledByType: Partial<Record<EnemyType, number>> = {};
  private fieldObjectsByKind: Partial<Record<FieldObjectKind, number>> = {};
  private endlessScore = 0;
  private wavesCleared = 0;
  private highestCycleReached = 1;
  private timeRemaining: number | null = null;
  private discoveredInMatch = new Set<EnemyType>();

  // Location modifier timers
  private modifierCycleTimer = 0;
  private ionStormActive = false;
  private gravityBuffActive = false;
  private timeAnomalyActive = false;
  private solarFlareActive = false;
  private solarBurnTimer = 0;
  private quantumResonanceActive = false;
  private prismOverclockActive = false;
  private singularitySurgeActive = false;
  private magneticPulseActive = false;
  private naniteSwarmActive = false;
  private naniteHealTimer = 0;
  private crimsonOverdriveActive = false;
  private chronoRiftActive = false;
  private eternityCollapseActive = false;
  private modHazardTimer = 8;
  private lavaWarnTimer = 0;
  private corrosionTickTimer = 1.6;
  private fluxSurgeActive = false;
  private act2BurstActive = false;
  private specialLane: 0 | 1 | 2 | null = null; // overheat / cryo / polarity / lava / conveyor / act2 lane
  private specialLaneTimer = 0;

  // Camera shake
  private shakeIntensity = 0;
  private shakeX = 0;
  private shakeY = 0;

  // Background stars / ambient specks
  private ambientNodes: { x: number; y: number; size: number; speed: number; alpha: number }[] = [];

  constructor(
    canvas: HTMLCanvasElement,
    mission: MissionConfig,
    progress: PlayerProgress,
    callbacks: CombatCallbacks
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D context unavailable');
    this.ctx = ctx;
    this.mission = mission;
    this.sector = getSectorById(mission.sectorId);
    this.progress = progress;
    this.weapon = getWeaponById(progress.selectedWeapon);
    this.heroSkin = getHeroSkinById(progress.selectedSkin);
    this.hapticsEnabled = progress.hapticsEnabled ?? true;
    this.frameBudget.setHighFpsMode(progress.performanceMode === 'high_fps');
    if (Array.isArray(progress.equippedSkills) && progress.equippedSkills.length > 0) {
      this.equippedSkills = progress.equippedSkills.slice(0, 3);
    }
    if (progress.skillLevels) {
      this.skillLevels = { ...this.skillLevels, ...progress.skillLevels };
    }
    this.callbacks = callbacks;
    this.seenIntelIds = new Set<DiscoveryId>(progress.seenIntelIds || []);

    this.initAmbient();
    this.initMatchState();
    this.startWave(0);
    this.emitHud();
  }

  private vibrate(pattern: number | number[]) {
    if (!this.hapticsEnabled) return;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch {
      // Ignore unsupported haptic environments
    }
  }

  private initAmbient() {
    this.ambientNodes = [];
    for (let i = 0; i < 32; i++) {
      this.ambientNodes.push({
        x: Math.random() * WORLD_W,
        y: Math.random() * WORLD_H,
        size: 1 + Math.random() * 2,
        speed: 6 + Math.random() * 14,
        alpha: 0.1 + Math.random() * 0.25,
      });
    }
  }

  private initMatchState() {
    const hpMeta = this.progress.metaUpgrades.bastionHp || 0;
    const goldMeta = this.progress.metaUpgrades.goldIncome || 0;
    const skillMeta = this.progress.metaUpgrades.skillPower || 0;
    const ccLv = this.progress.base?.buildings.command_center || 1;
    const domeLv = this.progress.base?.buildings.dome_generator || 0;

    this.isBaseSiege =
      this.mission.objectiveType === 'base_siege' || Boolean(this.mission.isBaseSiege);
    this.siegeLevel = this.mission.siegeLevel || this.progress.base?.siegeLevel || 1;

    const fragileRaid = Boolean(this.mission.deepRaidMutators?.includes('fragile_shield'));
    const hpPenalty = fragileRaid ? 0.75 : 1.0;
    this.bastionMaxHp = Math.round(120 * (1 + hpMeta * 0.18) * (1 + ccLv * 0.05) * hpPenalty);
    this.bastionHp = this.bastionMaxHp;
    this.bastionMaxShield = Math.round(this.bastionMaxHp * 0.5 * (1 + domeLv * 0.08));
    this.bastionShield = this.isBaseSiege && domeLv > 0 ? Math.round(this.bastionMaxShield * 0.45) : 0;
    this.bastionShieldTimer = this.bastionShield > 0 ? 18 : 0;
    this.tutorialStep = 0;
    this.stasisMaxTimer = 6 + skillMeta * 0.4;
    this.gold = Math.round(25 * (1 + goldMeta * 0.1));

    if (this.isBaseSiege) {
      this.baseWallMaxHp = getBaseWallMaxHp(this.progress);
      this.baseWallHp = this.baseWallMaxHp;
      const turretCfg = getBaseTurretStats(this.progress);
      const siegeLanes: (0 | 1 | 2)[] = [0, 2, 1, 0];
      this.baseTurrets = [];
      for (let i = 0; i < turretCfg.count; i++) {
        const lane = siegeLanes[i % siegeLanes.length];
        const xOff = i === 3 ? -22 : i === 2 ? 22 : 0;
        this.baseTurrets.push({
          lane,
          x: LANE_CENTERS[lane] + xOff,
          y: BASTION_Y - 30,
          timer: 0.25 + i * 0.18,
        });
      }
    } else {
      this.baseWallMaxHp = 0;
      this.baseWallHp = 0;
      this.baseTurrets = [];
    }

    if (this.mission.objectiveType === 'timed_elimination' && this.mission.timeLimitSec) {
      this.timeRemaining = this.mission.timeLimitSec;
    }

    this.resetSectorModifierState();
  }

  private resetSectorModifierState() {
    this.modifierCycleTimer = 0;
    this.ionStormActive = false;
    this.gravityBuffActive = false;
    this.timeAnomalyActive = false;
    this.solarFlareActive = false;
    this.solarBurnTimer = 0;
    this.quantumResonanceActive = false;
    this.prismOverclockActive = false;
    this.singularitySurgeActive = false;
    this.magneticPulseActive = false;
    this.naniteSwarmActive = false;
    this.naniteHealTimer = 0;
    this.crimsonOverdriveActive = false;
    this.chronoRiftActive = false;
    this.eternityCollapseActive = false;
    this.modHazardTimer = 8;
    this.lavaWarnTimer = 0;
    this.corrosionTickTimer = 1.6;
    this.fluxSurgeActive = false;
    this.act2BurstActive = false;
    this.specialLane = null;
    this.specialLaneTimer = 0;

    if (this.sector.modifierType === 'overheat') {
      this.specialLane = 1;
      this.specialLaneTimer = 10;
    } else if (this.sector.modifierType === 'cryo_storm') {
      this.specialLane = 0;
      this.specialLaneTimer = 11;
    } else if (this.sector.modifierType === 'polarity_shift') {
      this.specialLane = 1;
      this.specialLaneTimer = 9;
    } else if (this.sector.modifierType === 'conveyor') {
      this.specialLane = 1;
      this.specialLaneTimer = 12;
    } else if (this.sector.modifierType === 'lava_eruptions') {
      this.specialLane = Math.floor(Math.random() * 3) as 0 | 1 | 2;
      this.lavaWarnTimer = 3.0;
      this.specialLaneTimer = 8;
    } else if (this.sector.modifierType === 'minefield') {
      this.modHazardTimer = 6.5;
    } else if (this.sector.modifierType === 'meteor_shower') {
      this.modHazardTimer = 7.0;
    } else if (this.sector.modifierType === 'singularity_flux') {
      this.modifierCycleTimer = 9.0;
    } else if (this.sector.modifierType === 'ion_storm') {
      this.modifierCycleTimer = 11;
    } else if (this.sector.modifierType === 'gravity_shift') {
      this.modifierCycleTimer = 12;
    } else if (this.sector.modifierType === 'time_anomaly') {
      this.modifierCycleTimer = 14;
    } else if (this.sector.modifierType === 'solar_flare') {
      this.modifierCycleTimer = 13;
    } else if (this.sector.modifierType === 'quantum_resonance') {
      this.modifierCycleTimer = 12;
    } else if (this.sector.modifierType === 'prism_overclock') {
      this.modifierCycleTimer = 11;
    } else if (this.sector.modifierType === 'singularity_surge') {
      this.modifierCycleTimer = 12;
    } else if (this.sector.modifierType === 'magnetic_pulse') {
      this.modifierCycleTimer = 10;
    } else if (this.sector.modifierType === 'nanite_swarm') {
      this.modifierCycleTimer = 11;
    } else if (this.sector.modifierType === 'crimson_overdrive') {
      this.modifierCycleTimer = 10;
    } else if (this.sector.modifierType === 'chrono_rift') {
      this.modifierCycleTimer = 11;
    } else if (this.sector.modifierType === 'eternity_collapse') {
      this.modifierCycleTimer = 11;
    } else if (
      this.sector.modifierType === 'act2_cryo_corona' ||
      this.sector.modifierType === 'act2_inquisition' ||
      this.sector.modifierType === 'act2_shadow_labyrinth'
    ) {
      this.specialLane = 1;
      this.specialLaneTimer = 10;
    } else if (this.sector.modifierType.startsWith('act2_')) {
      this.modifierCycleTimer = 10;
    } else if (this.sector.modifierType.startsWith('act3_')) {
      this.act3SurgeActive = false;
      this.modifierCycleTimer = 9;
      if (this.sector.modifierType === 'act3_quantum_drift' || this.sector.modifierType === 'act3_eclipse_corona') {
        this.specialLane = 1;
        this.specialLaneTimer = 8;
      }
    }
  }

  retreatEndless() {
    if (!this.mission.isEndless || this.ended) return;
    this.paused = false;
    this.finishMission(false);
  }

  start() {
    if (this.rafId !== null) return;
    musicEngine.start(this.mission.sectorId, Boolean(this.mission.isDeepRaid));
    this.syncMusic();
    this.lastTimestamp = performance.now();
    const loop = (now: number) => {
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const clampedDt = Math.min(Math.max(rawDt, 0), 0.05);

      if (!this.paused && !this.awaitingUpgrade && !this.awaitingDiscovery && !this.ended) {
        this.update(clampedDt * this.speedMultiplier, clampedDt);
      } else {
        this.shakeIntensity = Math.max(0, this.shakeIntensity - clampedDt * 25);
      }

      this.render();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  destroy() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    musicEngine.stop(0.2);
  }

  setPaused(p: boolean) {
    this.paused = p;
    this.syncMusic();
  }

  advanceDiscovery() {
    this.discoveryHighlights.shift();
    if (this.discoveryHighlights.length === 0) {
      this.awaitingDiscovery = false;
    }
    this.syncMusic();
  }

  setSpeed(mult: 1 | 2) {
    this.speedMultiplier = mult;
    this.syncMusic();
  }

  getActiveLane(): 0 | 1 | 2 {
    return this.activeLane;
  }

  selectLane(lane: 0 | 1 | 2) {
    if (this.ended || this.paused || this.awaitingUpgrade || this.awaitingDiscovery) return;
    if (this.activeLane !== lane) {
      this.activeLane = lane;
      this.heroMoveStartX = this.heroX;
      this.heroMoveTargetX = LANE_CENTERS[lane];
      this.heroMoveElapsed = 0;
      this.gatlingRampStacks = 0;

      // Arm "Перехват" (Intercept) if internal 2.5s cooldown is ready
      if (this.interceptCooldown <= 0) {
        this.interceptActiveTimer = this.interceptWindowMax;
      }

      if (this.heroWaitingForTarget) {
        this.heroFireTimer = 0;
        this.heroWaitingForTarget = false;
      } else {
        const minCadence = (1 / this.getHeroFireRate()) * 0.35;
        this.heroFireTimer = Math.min(this.heroFireTimer, minCadence);
      }
      soundEngine.laneSwitch();
      this.emitHud();
    }
  }

  handleCanvasPointer(clientX: number, clientY: number) {
    if (this.ended || this.paused || this.awaitingUpgrade || this.awaitingDiscovery) return;
    const rect = this.canvas.getBoundingClientRect();
    const relX = (clientX - rect.left) / rect.width;
    const relY = (clientY - rect.top) / rect.height;
    if (relY < 0 || relY > 1) return;
    const lane: 0 | 1 | 2 = relX < 1 / 3 ? 0 : relX < 2 / 3 ? 1 : 2;
    this.selectLane(lane);
  }

  activateOverdrive() {
    if (this.ended || this.paused || this.awaitingUpgrade || this.awaitingDiscovery) return;
    if (this.overdriveCharge < 100 || this.overdriveActiveTimer > 0) return;

    const bonusSec = (this.upgradeStacks['overdrive_boost'] || 0) * 2;
    this.overdriveMaxTimer = 6 + bonusSec;
    this.overdriveActiveTimer = this.overdriveMaxTimer;
    this.overdriveCharge = 0;
    this.overdrivesUsedInMatch += 1;

    soundEngine.overdriveActivate();
    this.triggerShake(7);
    this.spawnBurst(this.heroX, HERO_Y, '#FBBF24', 22);
    this.spawnFloatingText(WORLD_W / 2, HERO_Y - 38, 'ОВЕРДРАЙВ ЯДРА!', '#FDE047', 1.25);
    this.callbacks.onIskraMessage('Овердрайв активирован! 100% крит и ускоренный залп.', 'victory');
    this.emitHud();
  }

  private addOverdriveCharge(baseAmount: number) {
    if (this.overdriveActiveTimer > 0) return;
    const reactorLv = this.progress.base?.buildings.energy_reactor || 1;
    const reactorMult = 1 + reactorLv * 0.03;
    const boostMult = 1 + (this.upgradeStacks['overdrive_boost'] || 0) * 0.3;
    const anomalyMult = this.timeAnomalyActive ? 2.0 : 1.0;
    const singularityMult = this.singularitySurgeActive ? 1.8 : 1.0;
    const eternityMult = this.eternityCollapseActive ? 2.0 : 1.0;
    const fluxMult = this.fluxSurgeActive ? 1.5 : 1.0;
    const solarMult = this.solarFlareActive ? 0.5 : 1.0;
    const act2OdMult =
      this.sector.modifierType === 'act2_plasma_storm'
        ? 1.35
        : this.sector.modifierType === 'act2_titan_forge' ||
            this.sector.modifierType === 'act2_singularity_source'
          ? 1.45
          : 1.0;
    this.overdriveCharge = Math.min(
      100,
      this.overdriveCharge +
        baseAmount *
          reactorMult *
          boostMult *
          anomalyMult *
          singularityMult *
          eternityMult *
          fluxMult *
          solarMult *
          act2OdMult
    );
  }

  private getCooldownMultiplier(): number {
    const cdStacks = this.upgradeStacks['cooldown'] || 0;
    return Math.pow(0.85, cdStacks);
  }

  private getSkillLevel(skillId: SkillId): number {
    const def = getSkillById(skillId);
    return Math.max(1, Math.min(def.maxLevel, this.skillLevels[skillId] || 1));
  }

  private getSkillMaxCooldown(skillId: SkillId): number {
    const def = getSkillById(skillId);
    const baseCd = getSkillCooldownForLevel(def, this.getSkillLevel(skillId));
    return Number((baseCd * this.getCooldownMultiplier()).toFixed(1));
  }

  private getSkillPowerMultiplier(): number {
    const metaLv = this.progress.metaUpgrades.skillPower || 0;
    const gravBonus = this.gravityBuffActive ? 1.4 : 1.0;
    const naniteBonus = this.naniteSwarmActive ? 1.55 : 1.0;
    const act2SkillBonus =
      (this.sector.modifierType === 'act2_resonance_tunnel' && this.act2BurstActive ? 1.25 : 1.0) *
      (this.sector.modifierType === 'act2_gravity_pit' && this.act2BurstActive ? 1.35 : 1.0) *
      (this.sector.modifierType === 'act2_architect_gate' && this.act2BurstActive ? 1.3 : 1.0) *
      (this.sector.modifierType === 'act2_singularity_source' ? 1.35 : 1.0) *
      (this.sector.modifierType === 'act3_astral_mirror' && this.act3SurgeActive ? 1.4 : 1.0) *
      (this.sector.modifierType === 'act3_beyond_horizon' ? 1.35 : 1.0);
    return (1 + metaLv * 0.16) * gravBonus * naniteBonus * act2SkillBonus;
  }

  private getHeroBaseDamage(): number {
    const metaLv = this.progress.metaUpgrades.attack || 0;
    const base = 18 * (1 + metaLv * 0.14);
    const singularityBonus = this.singularitySurgeActive ? 1.3 : 1.0;
    const crimsonBonus = this.crimsonOverdriveActive ? 1.4 : 1.0;
    const eternityBonus = this.eternityCollapseActive ? 1.35 : 1.0;
    const reactorBonus = this.reactorOverdriveTimer > 0 ? 1.35 : 1.0;
    const act3DmgBonus =
      (this.sector.modifierType === 'act3_void_tides' && this.act3SurgeActive ? 1.3 : 1.0) *
      (this.sector.modifierType === 'act3_omega_nexus' && this.act3SurgeActive ? 1.35 : 1.0) *
      (this.sector.modifierType === 'act3_beyond_horizon' ? 1.25 : 1.0);
    const polarityBonus =
      this.sector.modifierType === 'polarity_shift' && this.specialLane === this.activeLane
        ? 1.3
        : 1.0;
    return (
      base *
      (1 + this.tacticalDamageLv * 0.1) *
      singularityBonus *
      crimsonBonus *
      eternityBonus *
      reactorBonus *
      act3DmgBonus *
      polarityBonus
    );
  }

  private getHeroDamage(): number {
    return this.getHeroBaseDamage() * this.weapon.damageMult;
  }

  private getHeroFireRate(): number {
    const base = 2.6;
    const tac = 1 + this.tacticalSpeedLv * 0.08;
    const overdriveBonus = this.overdriveActiveTimer > 0 ? 1.6 : 1.0;
    const prismBonus = this.prismOverclockActive ? 1.35 : 1.0;
    const chronoBonus = this.chronoRiftActive ? 1.4 : 1.0;
    const eternityBonus = this.eternityCollapseActive ? 1.25 : 1.0;
    const reactorBonus = this.reactorOverdriveTimer > 0 ? 1.5 : 1.0;
    const beaconBonus = this.beaconOverclockTimer > 0 ? 1.45 : 1.0;
    const tailwindBonus = this.sector.modifierType === 'tailwind_storm' ? 1.15 : 1.0;
    const gatlingBonus =
      this.weapon.gatlingRampPerShot && this.weapon.gatlingMaxBonus
        ? 1 + Math.min(this.weapon.gatlingMaxBonus, this.gatlingRampStacks * this.weapon.gatlingRampPerShot)
        : 1.0;
    const cryoPenalty =
      this.sector.modifierType === 'cryo_storm' &&
      this.specialLane === this.activeLane &&
      this.overdriveActiveTimer <= 0
        ? 0.8
        : 1.0;
    const act2CryoPenalty =
      (this.sector.modifierType === 'act2_cryo_corona' ||
        this.sector.modifierType === 'act2_shadow_labyrinth') &&
      this.specialLane === this.activeLane &&
      this.overdriveActiveTimer <= 0 &&
      this.interceptActiveTimer <= 0
        ? 0.85
        : 1.0;
    const cryoDroneSlow =
      this.enemies.some(
        (e) => e.type === 'cryo_drone' && e.lane === this.activeLane && e.y > 140 && e.stunTimer <= 0
      ) && this.overdriveActiveTimer <= 0
        ? 0.82
        : 1.0;
    const activeBoss = this.enemies.find((e) => e.isBoss);
    const bossCryoPenalty =
      activeBoss &&
      activeBoss.bossCryoLane === this.activeLane &&
      this.overdriveActiveTimer <= 0
        ? 0.45
        : 1.0;
    const act3RateBonus =
      (this.sector.modifierType === 'act3_tachyon_surge' ? 1.22 : 1.0) *
      (this.sector.modifierType === 'act3_beyond_horizon' ? 1.2 : 1.0);
    return (
      base *
      tac *
      overdriveBonus *
      prismBonus *
      chronoBonus *
      eternityBonus *
      reactorBonus *
      beaconBonus *
      tailwindBonus *
      gatlingBonus *
      cryoPenalty *
      act2CryoPenalty *
      cryoDroneSlow *
      bossCryoPenalty *
      act3RateBonus *
      this.weapon.fireRateMult
    );
  }

  private getGoldMultiplier(): number {
    const metaLv = this.progress.metaUpgrades.goldIncome || 0;
    const rogueLv = this.upgradeStacks['gold'] || 0;
    const anomalyGold = this.timeAnomalyActive ? 1.25 : 1.0;
    const naniteGold = this.naniteSwarmActive ? 1.25 : 1.0;
    const act2Gold =
      this.sector.modifierType === 'act2_cyber_necropolis' ||
      this.sector.modifierType === 'act2_entropy_limit'
        ? 1.3
        : 1.0;
    const goldImpulseMult = this.goldImpulseTimer > 0 ? 2.0 : 1.0;
    return (1 + metaLv * 0.1) * (1 + rogueLv * 0.25) * anomalyGold * naniteGold * act2Gold * goldImpulseMult;
  }

  private getTacticalCosts() {
    const dmgLv = this.tacticalDamageLv;
    const spdLv = this.tacticalSpeedLv;
    const tbLv = this.tacticalTurretBoostLv;
    return {
      damage: 40 + dmgLv * 28 + Math.floor(dmgLv * dmgLv * 5),
      speed: 40 + spdLv * 28 + Math.floor(spdLv * spdLv * 5),
      repair: 45 + this.tacticalRepairCount * 25,
      turretBoost: 50 + tbLv * 35,
    };
  }

  buyTacticalUpgrade(kind: 'damage' | 'speed' | 'repair' | 'turret_boost') {
    if (this.ended || this.paused || this.awaitingUpgrade || this.awaitingDiscovery) return;
    const costs = this.getTacticalCosts();
    const cost = kind === 'turret_boost' ? costs.turretBoost : costs[kind];
    if (this.gold < cost) return;

    if (kind === 'repair') {
      const hpFull = this.bastionHp >= this.bastionMaxHp;
      const shieldFull = this.bastionShield >= this.bastionMaxShield;
      const wallFull = !this.isBaseSiege || this.baseWallHp >= this.baseWallMaxHp;
      if (hpFull && shieldFull && wallFull) return;

      this.gold -= cost;
      this.goldSpentInMatch += cost;
      this.tacticalUpgradesBoughtInMatch += 1;
      this.tacticalRepairCount += 1;
      const amount = Math.round(this.bastionMaxHp * 0.25);

      let hpGain = 0;
      let shieldGain = 0;

      if (!hpFull) {
        const missing = this.bastionMaxHp - this.bastionHp;
        hpGain = Math.min(missing, amount);
        this.bastionHp = Math.min(this.bastionMaxHp, this.bastionHp + hpGain);
        const overflow = amount - hpGain;
        if (overflow > 0) {
          shieldGain = Math.min(this.bastionMaxShield - this.bastionShield, overflow);
          this.bastionShield += shieldGain;
        }
      } else {
        shieldGain = Math.min(this.bastionMaxShield - this.bastionShield, amount);
        this.bastionShield += shieldGain;
      }

      if (this.isBaseSiege && this.baseWallMaxHp > 0) {
        const wallRestore = Math.round(this.baseWallMaxHp * 0.35);
        this.baseWallHp = Math.min(this.baseWallMaxHp, this.baseWallHp + wallRestore);
      }

      soundEngine.upgradePick();

      if (shieldGain > 0) {
        if (this.bastionShield >= this.bastionMaxShield) {
          this.reachedMaxShieldInMatch = true;
        }
        this.bastionShieldTimer = 14;
        this.triggerShake(4.5);
        this.effects.push({
          kind: 'barrier_wave',
          timer: 0,
          duration: 0.48,
          color: '#38BDF8',
        });
        for (const e of this.enemies) {
          if (!e.isBoss && e.y > BASTION_Y - 220) {
            e.y = Math.max(46, e.y - 78);
            e.slowTimer = Math.max(e.slowTimer, 0.9);
          }
        }
        const label =
          hpGain > 0 ? `+${hpGain} ОЗ · +${shieldGain} ЩИТ` : `БАРЬЕР +${shieldGain} ЩИТ`;
        this.spawnFloatingText(WORLD_W / 2, BASTION_Y - 18, label, '#7DD3FC', 1.12);
        this.spawnBurst(WORLD_W / 2, BASTION_Y - 4, '#38BDF8', 16);
      } else {
        this.spawnFloatingText(WORLD_W / 2, BASTION_Y - 14, `+${hpGain} ОЗ`, '#34D399', 1.15);
        this.spawnBurst(WORLD_W / 2, BASTION_Y, '#34D399', 14);
      }
    } else if (kind === 'damage') {
      this.gold -= cost;
      this.goldSpentInMatch += cost;
      this.tacticalUpgradesBoughtInMatch += 1;
      this.tacticalDamageLv += 1;
      soundEngine.upgradePick();
      this.spawnFloatingText(this.heroX, HERO_Y - 26, 'УРОН +10%', '#FBBF24', 1.05);
    } else if (kind === 'speed') {
      this.gold -= cost;
      this.goldSpentInMatch += cost;
      this.tacticalUpgradesBoughtInMatch += 1;
      this.tacticalSpeedLv += 1;
      soundEngine.upgradePick();
      this.spawnFloatingText(this.heroX, HERO_Y - 26, 'ТЕМП +8%', '#38BDF8', 1.05);
    } else if (kind === 'turret_boost') {
      this.gold -= cost;
      this.goldSpentInMatch += cost;
      this.tacticalUpgradesBoughtInMatch += 1;
      this.tacticalTurretBoostLv += 1;
      soundEngine.upgradePick();
      this.spawnFloatingText(WORLD_W / 2, BASTION_Y - 38, 'ТУРЕЛИ +25%', '#FB7185', 1.08);
    }
    this.emitHud();
  }

  useSkill(skillId: SkillId) {
    if (this.ended || this.paused || this.awaitingUpgrade || this.awaitingDiscovery) return;
    if (!this.equippedSkills.includes(skillId)) return;
    if ((this.skillCooldowns[skillId] ?? 0) > 0) return;

    this.skillsUsedInMatch += 1;
    this.vibrate([15, 25, 15]);
    const lv = this.getSkillLevel(skillId);
    const powerMult = this.getSkillPowerMultiplier();
    const maxCd = this.getSkillMaxCooldown(skillId);
    this.skillCooldowns[skillId] = maxCd;

    if (skillId === 'pulse_wave') {
      soundEngine.skillPulseWave();
      this.triggerShake(7);
      this.effects.push({
        kind: 'pulse_wave',
        timer: 0,
        duration: 0.58,
        color: this.sector.palette.allyPrimary,
      });

      const levelMult = 1 + (lv - 1) * 0.18;
      const baseDmg = Math.round((36 + this.tacticalDamageLv * 9) * 1.35 * powerMult * levelMult);
      for (const e of [...this.enemies]) {
        if (e.isBoss) {
          for (const mod of e.bossModules) {
            if (!mod.destroyed) {
              this.damageBossModule(e, mod, Math.round(baseDmg * 0.75), false, false);
            }
          }
          const dmg = this.applyLaneIncomingModifiers(baseDmg, 1, false);
          this.damageEnemy(e, dmg, true, false, false, 1);
          if (e.telegraphTimer > 0) {
            e.telegraphTimer = Math.max(0.05, e.telegraphTimer - e.telegraphDuration * 0.38);
          }
        } else {
          const dmg = this.applyLaneIncomingModifiers(baseDmg, e.lane, false);
          this.damageEnemy(e, dmg, true, false, false, e.lane);
          if (e.sniperAimProgress > 0) {
            e.sniperAimProgress = 0;
          }
          if (e.type === 'juggernaut') {
            e.y = Math.max(46, e.y - 28);
            e.slowTimer = Math.max(e.slowTimer, 1.2);
          } else {
            e.y = Math.max(46, e.y - 110);
            e.slowTimer = Math.max(e.slowTimer, 1.6);
          }
        }
      }
      for (const fo of [...this.fieldObjects]) {
        this.damageFieldObject(fo, baseDmg);
      }
      // Pulse wave also shatters Cryo boss ice shards across the field
      for (let bi = this.enemyBolts.length - 1; bi >= 0; bi--) {
        const b = this.enemyBolts[bi];
        if (b.destructible) {
          this.damageIceShard(b, baseDmg);
        }
      }
    } else if (skillId === 'orbital_beam') {
      soundEngine.skillOrbitalBeam();
      this.triggerShake(8);
      const targetLane = this.activeLane;
      this.effects.push({
        kind: 'orbital_beam',
        timer: 0,
        duration: 0.65,
        lane: targetLane,
        color: '#F59E0B',
      });

      const levelMult = 1 + (lv - 1) * 0.2;
      const baseDmg = Math.round((105 + this.tacticalDamageLv * 20) * 1.4 * powerMult * levelMult);
      for (const e of [...this.enemies]) {
        if (e.isBoss) {
          const laneMod = e.bossModules.find((m) => !m.destroyed && m.lane === targetLane);
          if (laneMod) {
            this.damageBossModule(e, laneMod, baseDmg, true, false);
          } else {
            const dmg = this.applyLaneIncomingModifiers(baseDmg, targetLane, true);
            this.damageEnemy(e, dmg, true, true, false, targetLane);
          }
        } else if (e.lane === targetLane) {
          const dmg = this.applyLaneIncomingModifiers(baseDmg, e.lane, true);
          this.damageEnemy(e, dmg, true, true, false, e.lane);
        }
      }
      for (const fo of [...this.fieldObjects]) {
        if (fo.lane === targetLane) {
          this.damageFieldObject(fo, baseDmg);
        }
      }
      for (let bi = this.enemyBolts.length - 1; bi >= 0; bi--) {
        const b = this.enemyBolts[bi];
        if (b.destructible && b.lane === targetLane) {
          this.damageIceShard(b, baseDmg);
        }
      }
      this.spawnBurst(LANE_CENTERS[targetLane], 320, '#FBBF24', 20);
    } else if (skillId === 'stasis_storm') {
      soundEngine.skillStasisStorm();
      const skillMeta = this.progress.metaUpgrades.skillPower || 0;
      const duration = 6 + skillMeta * 0.4 + (lv - 1) * 0.8;
      this.stasisMaxTimer = duration;
      this.stasisTimer = duration;
      this.stasisStrikeTimer = 0.16;
      this.triggerShake(6);
      for (const e of this.enemies) {
        if (e.sniperAimProgress > 0) e.sniperAimProgress *= 0.35;
      }
      this.spawnFloatingText(WORLD_W / 2, HERO_Y - 36, 'СТАЗИС-ШТОРМ!', '#C4B5FD', 1.18);
      this.spawnBurst(WORLD_W / 2, HERO_Y - 10, '#A78BFA', 22);
    } else if (skillId === 'gravity_well') {
      soundEngine.skillGravityWell();
      this.triggerShake(6.5);
      const targetLane = this.activeLane;
      const laneEnemies = this.enemies.filter((e) => !e.isBoss && e.lane === targetLane && e.y > 0);
      const activeBoss = this.enemies.find((e) => e.isBoss && e.y > 10);
      const rawWellY =
        laneEnemies.length > 0
          ? laneEnemies.reduce((acc, e) => acc + e.y, 0) / laneEnemies.length
          : activeBoss
            ? activeBoss.y + 42
            : 250;
      const wellY = Math.max(125, Math.min(BASTION_Y - 115, rawWellY));
      const wellX = LANE_CENTERS[targetLane];
      const vulnBonus = 0.25 + (lv - 1) * 0.05;
      const pullDmg = Math.round((28 + this.tacticalDamageLv * 6) * powerMult);

      this.effects.push({
        kind: 'gravity_well',
        timer: 0,
        duration: 0.72,
        lane: targetLane,
        x: wellX,
        y: wellY,
        color: '#EC4899',
      });

      laneEnemies.forEach((e, idx) => {
        const offset = (idx - (laneEnemies.length - 1) / 2) * 5;
        e.y = Math.max(55, Math.min(BASTION_Y - 70, wellY + offset));
        e.vulnerableTimer = Math.max(e.vulnerableTimer, 4.0);
        e.vulnerableBonus = Math.max(e.vulnerableBonus, vulnBonus);
        e.slowTimer = Math.max(e.slowTimer, 1.5);
        if (e.sniperAimProgress > 0) e.sniperAimProgress = 0;
        this.damageEnemy(e, pullDmg, true, false, false, targetLane);
      });

      if (activeBoss) {
        activeBoss.vulnerableTimer = Math.max(activeBoss.vulnerableTimer, 4.0);
        activeBoss.vulnerableBonus = Math.max(activeBoss.vulnerableBonus, vulnBonus);
        const mod = activeBoss.bossModules.find((m) => !m.destroyed && m.lane === targetLane);
        if (mod) {
          this.damageBossModule(activeBoss, mod, pullDmg, true, false);
        } else {
          this.damageEnemy(activeBoss, pullDmg, true, false, false, targetLane);
        }
      }

      this.spawnBurst(wellX, wellY, '#EC4899', 18);
      this.spawnFloatingText(
        wellX,
        wellY - 24,
        `ГРАВИ-ВОРОНКА +${Math.round(vulnBonus * 100)}%`,
        '#F472B6',
        1.08
      );
    } else if (skillId === 'interceptor_drone') {
      soundEngine.skillInterceptorDrone();
      const duration = 8 + (lv - 1) * 1.5;
      this.droneMaxTimer = duration;
      this.droneTimer = duration;
      this.droneX = this.heroX;
      this.droneY = HERO_Y - 52;
      this.droneFireTimer = 0.08;
      this.droneDamageMult = 0.72 * (1 + (lv - 1) * 0.15);
      this.droneTargetPos = null;
      this.spawnBurst(this.heroX, HERO_Y - 34, '#38BDF8', 14);
      this.spawnFloatingText(this.heroX, HERO_Y - 48, 'ДРОН-ПЕРЕХВАТЧИК!', '#7DD3FC', 1.08);
    } else if (skillId === 'core_overcharge') {
      soundEngine.skillCoreOvercharge();
      this.triggerShake(5);
      const duration = 5 + (lv - 1) * 0.7;
      const overdriveGain = 35 + (lv - 1) * 5;
      this.coreOverchargeMaxTimer = duration;
      this.coreOverchargeTimer = duration;
      this.addOverdriveCharge(overdriveGain);
      this.spawnBurst(this.heroX, HERO_Y - 8, '#FACC15', 18);
      this.spawnFloatingText(
        this.heroX,
        HERO_Y - 38,
        `ФОРСАЖ +${overdriveGain}% ОД`,
        '#FDE047',
        1.12
      );
    } else if (skillId === 'plasma_barrage') {
      soundEngine.skillOrbitalBeam();
      this.triggerShake(8);
      const dmg = Math.round((44 + this.tacticalDamageLv * 10) * powerMult * (1 + (lv - 1) * 0.22));
      for (let k = 0; k < 6; k++) {
        const lane = (k % 3) as 0 | 1 | 2;
        const bx = LANE_CENTERS[lane];
        const by = 140 + Math.floor(k / 3) * 180 + Math.random() * 60;
        this.effects.push({ kind: 'plasma_splash', timer: 0, duration: 0.35, x: bx, y: by, radius: 66, color: '#FB923C' });
        this.spawnBurst(bx, by, '#FB923C', 10);
        for (const e of [...this.enemies]) {
          if ((e.isBoss && e.y > 10) || (e.lane === lane && Math.abs(e.y - by) < 120)) {
            this.damageEnemy(e, dmg, true, false, false, lane);
          }
        }
      }
      this.spawnFloatingText(WORLD_W / 2, 220, 'ПЛАЗМЕННЫЙ ШКВАЛ!', '#FB923C', 1.15);
    } else if (skillId === 'carpet_strike') {
      soundEngine.skillOrbitalBeam();
      this.triggerShake(9.5);
      const dmg = Math.round((68 + this.tacticalDamageLv * 14) * powerMult * (1 + (lv - 1) * 0.22));
      for (const lane of [0, 1, 2] as const) {
        this.effects.push({ kind: 'orbital_beam', timer: 0, duration: 0.48, lane, color: '#F97316' });
        for (const e of [...this.enemies]) {
          if (e.isBoss) {
            const mod = e.bossModules.find((m) => !m.destroyed && m.lane === lane);
            if (mod) this.damageBossModule(e, mod, Math.round(dmg * 0.7), true, false);
            else this.damageEnemy(e, Math.round(dmg * 0.55), true, false, false, lane);
          } else if (e.lane === lane) {
            this.damageEnemy(e, dmg, true, true, false, lane);
          }
        }
      }
      this.spawnFloatingText(WORLD_W / 2, 250, 'КОВРОВАЯ БОМБАРДИРОВКА!', '#FDBA74', 1.12);
    } else if (skillId === 'rail_salvo') {
      soundEngine.interceptShot();
      this.triggerShake(7.5);
      const dmg = Math.round((88 + this.tacticalDamageLv * 16) * powerMult * (1 + (lv - 1) * 0.2));
      for (const lane of [0, 1, 2] as const) {
        this.effects.push({ kind: 'intercept_beam', timer: 0, duration: 0.28, x: LANE_CENTERS[lane], y: HERO_Y - 12, x2: LANE_CENTERS[lane], y2: 24, color: '#FACC15' });
        for (const e of [...this.enemies]) {
          if (e.isBoss || e.lane === lane) {
            this.damageEnemy(e, dmg, true, true, false, lane, 1.0);
          }
        }
      }
      this.spawnFloatingText(WORLD_W / 2, HERO_Y - 46, 'РЕЛЬСОВЫЙ ЗАЛП!', '#FDE047', 1.15);
    } else if (skillId === 'shrapnel_bomb') {
      soundEngine.empBlast();
      this.triggerShake(8);
      const dmg = Math.round((62 + this.tacticalDamageLv * 12) * powerMult * (1 + (lv - 1) * 0.22));
      this.effects.push({ kind: 'sapper_blast', timer: 0, duration: 0.45, x: WORLD_W / 2, y: 290, color: '#FB7185' });
      for (const e of [...this.enemies]) {
        if (e.y > 0) this.damageEnemy(e, dmg, true, false, false, e.lane);
      }
      for (let s = 0; s < 10; s++) {
        const a = (Math.PI * 2 * s) / 10;
        this.projectiles.push({
          id: this.entityCounter++,
          x: WORLD_W / 2,
          y: 290,
          vx: Math.cos(a) * 460,
          vy: Math.sin(a) * 460,
          damage: Math.round(dmg * 0.45),
          isCrit: false,
          isIntercept: false,
          targetId: 0,
          targetKind: 'enemy',
          lane: 1,
          isRicochet: true,
          ricochetsLeft: 0,
          chainLightningStacks: 0,
          pierceLeft: 1,
          splashRadius: 0,
          splashMult: 0,
          weaponArcProc: false,
          armorPierce: 0.25,
          hitIds: new Set(),
          color: '#FBBF24',
          fromTurret: true,
          fromOverdrive: false,
        });
      }
      this.spawnFloatingText(WORLD_W / 2, 260, 'ОСКОЛОЧНЫЙ ЗАРЯД!', '#FDE047', 1.12);
    } else if (skillId === 'solar_collapse') {
      soundEngine.skillGravityWell();
      this.triggerShake(10);
      const dmg = Math.round((95 + this.tacticalDamageLv * 18) * powerMult * (1 + (lv - 1) * 0.24));
      this.effects.push({ kind: 'phase_burst', timer: 0, duration: 0.65, x: WORLD_W / 2, y: 260, color: '#F59E0B' });
      for (const e of [...this.enemies]) {
        if (!e.isBoss && e.y > 20) {
          e.y = Math.max(80, Math.min(BASTION_Y - 120, e.y + (260 - e.y) * 0.45));
          e.stunTimer = Math.max(e.stunTimer, 2.2 + (lv - 1) * 0.3);
        }
        this.damageEnemy(e, dmg, true, true, false, e.lane);
      }
      this.spawnFloatingText(WORLD_W / 2, 240, 'СОЛНЕЧНЫЙ КОЛЛАПС!', '#FDE047', 1.2);
    } else if (skillId === 'cryo_freeze') {
      soundEngine.skillStasisStorm();
      this.triggerShake(6);
      const freezeDur = 2.6 + (lv - 1) * 0.45;
      const dmg = Math.round((40 + this.tacticalDamageLv * 8) * powerMult);
      this.effects.push({ kind: 'gravity_wave', timer: 0, duration: 0.5, color: '#38BDF8' });
      for (const e of [...this.enemies]) {
        if (!e.isBoss) {
          e.stunTimer = Math.max(e.stunTimer, freezeDur);
          e.slowTimer = Math.max(e.slowTimer, 5.0);
        }
        this.damageEnemy(e, dmg, true, false, false, e.lane);
      }
      this.spawnFloatingText(WORLD_W / 2, 280, 'КРИО-ЗАМОРОЗКА!', '#7DD3FC', 1.18);
    } else if (skillId === 'emp_flash') {
      soundEngine.empBlast();
      this.triggerShake(7.5);
      const stunDur = 2.4 + (lv - 1) * 0.35;
      const dmg = Math.round((46 + this.tacticalDamageLv * 9) * powerMult);
      this.effects.push({ kind: 'emp_ring', timer: 0, duration: 0.55, x: WORLD_W / 2, y: 340, color: '#38BDF8' });
      for (const e of [...this.enemies]) {
        e.acidMeltTimer = Math.max(e.acidMeltTimer, 6);
        if (!e.isBoss) e.stunTimer = Math.max(e.stunTimer, stunDur);
        else if (e.telegraphTimer > 0) {
          e.telegraphLanes = [];
          e.telegraphTimer = 0;
          e.bossCastLabel = null;
        }
        this.damageEnemy(e, dmg, true, false, false, e.lane);
      }
      this.spawnFloatingText(WORLD_W / 2, 310, 'ЭМИ-ВСПЫШКА!', '#7DD3FC', 1.15);
    } else if (skillId === 'grav_rewind') {
      soundEngine.gravityShift();
      this.triggerShake(7);
      const push = 160 + (lv - 1) * 22;
      for (const e of this.enemies) {
        if (!e.isBoss) {
          e.y = Math.max(32, e.y - push);
          e.slowTimer = Math.max(e.slowTimer, 3.0);
        }
      }
      this.effects.push({ kind: 'pulse_wave', timer: 0, duration: 0.5, color: '#C084FC' });
      this.spawnFloatingText(WORLD_W / 2, 320, 'ГРАВИ-ОТКАТ!', '#E9D5FF', 1.15);
    } else if (skillId === 'time_loop') {
      soundEngine.skillStasisStorm();
      this.timeLoopTimer = 5.0 + (lv - 1) * 0.7;
      for (const e of [...this.enemies]) {
        const dmg = Math.min(280, Math.round(e.hp * (0.14 + (lv - 1) * 0.02)));
        if (dmg > 0) this.damageEnemy(e, dmg, true, false, false, e.lane);
      }
      this.spawnFloatingText(WORLD_W / 2, 300, 'ПЕТЛЯ ВРЕМЕНИ!', '#A78BFA', 1.15);
    } else if (skillId === 'magnetic_trap') {
      soundEngine.skillGravityWell();
      this.magneticTrapTimer = 7.0 + (lv - 1) * 1.0;
      this.magneticTrapTick = 0.25;
      this.spawnFloatingText(WORLD_W / 2, 320, 'МАГНИТНАЯ ЛОВУШКА!', '#38BDF8', 1.12);
    } else if (skillId === 'sentry_turret') {
      soundEngine.skillInterceptorDrone();
      this.tempTurrets.push({
        lane: this.activeLane,
        timer: 10 + (lv - 1) * 1.5,
        fireTimer: 0.1,
        dmgMult: 0.85 + (lv - 1) * 0.15,
      });
      this.spawnFloatingText(LANE_CENTERS[this.activeLane], HERO_Y - 52, 'ТУРЕЛЬ РАЗВЁРНУТА!', '#2DD4BF', 1.05);
    } else if (skillId === 'micro_drone_swarm') {
      soundEngine.skillInterceptorDrone();
      const dur = 7 + (lv - 1) * 1.0;
      for (let d = 0; d < 5; d++) {
        this.microDrones.push({
          x: this.heroX + (d - 2) * 16,
          y: HERO_Y - 38,
          timer: dur,
          fireTimer: 0.1 + d * 0.08,
          angle: (Math.PI * 2 * d) / 5,
        });
      }
      this.spawnFloatingText(this.heroX, HERO_Y - 54, 'РОЙ МИКРО-ДРОНОВ!', '#7DD3FC', 1.08);
    } else if (skillId === 'laser_satellite') {
      soundEngine.skillOrbitalBeam();
      this.laserSatelliteTimer = 4.2 + (lv - 1) * 0.5;
      this.laserSatelliteFireTimer = 0.05;
      this.laserSatelliteLane = this.activeLane;
      this.laserSatelliteDmg = Math.round((46 + this.tacticalDamageLv * 10) * powerMult * (1 + (lv - 1) * 0.18));
      this.spawnFloatingText(WORLD_W / 2, 160, 'ЛАЗЕРНЫЙ СПУТНИК!', '#FDE047', 1.15);
    } else if (skillId === 'demolition_drone') {
      soundEngine.empBlast();
      const target = [...this.enemies].sort((a, b) => b.hp - a.hp)[0];
      const tx = target ? target.x : LANE_CENTERS[this.activeLane];
      const ty = target ? target.y : 220;
      const dmg = Math.round((135 + this.tacticalDamageLv * 22) * powerMult * (1 + (lv - 1) * 0.22));
      this.effects.push({ kind: 'sapper_blast', timer: 0, duration: 0.55, x: tx, y: ty, color: '#F97316' });
      this.spawnBurst(tx, ty, '#F97316', 22);
      for (const e of [...this.enemies]) {
        if (Math.hypot(e.x - tx, e.y - ty) < 165) {
          this.damageEnemy(e, dmg, true, true, false, e.lane);
        }
      }
      this.spawnFloatingText(tx, ty - 20, 'ДРОН-СМЕРТНИК!', '#FB923C', 1.15);
    } else if (skillId === 'auto_repair_drone') {
      soundEngine.upgradePick();
      this.repairDroneTimer = 8.0 + (lv - 1) * 1.0;
      this.repairDroneTickTimer = 0.2;
      this.repairDroneAmt = Math.round(this.bastionMaxHp * (0.045 + (lv - 1) * 0.01));
      this.spawnFloatingText(WORLD_W / 2, BASTION_Y - 34, 'РЕМДРОН АКТИВЕН!', '#34D399', 1.1);
    } else if (skillId === 'kinetic_barrier') {
      soundEngine.upgradePick();
      const gain = Math.round(this.bastionMaxHp * (0.45 + (lv - 1) * 0.07));
      this.bastionShield = Math.min(this.bastionMaxShield + Math.round(gain * 0.4), this.bastionShield + gain);
      if (this.bastionShield >= this.bastionMaxShield) this.reachedMaxShieldInMatch = true;
      this.bastionShieldTimer = 14;
      this.effects.push({ kind: 'barrier_wave', timer: 0, duration: 0.45, color: '#38BDF8' });
      for (const e of this.enemies) {
        if (!e.isBoss && e.y > BASTION_Y - 220) e.y = Math.max(60, e.y - 95);
      }
      this.spawnFloatingText(WORLD_W / 2, BASTION_Y - 24, `КИНЕТИК-БАРЬЕР +${gain}`, '#7DD3FC', 1.12);
    } else if (skillId === 'reflective_dome') {
      soundEngine.upgradePick();
      this.reflectiveDomeTimer = 6.0 + (lv - 1) * 0.8;
      this.spawnFloatingText(WORLD_W / 2, BASTION_Y - 26, 'ЗЕРКАЛЬНЫЙ КУПОЛ!', '#A5F3FC', 1.12);
    } else if (skillId === 'emergency_reset') {
      soundEngine.skillCoreOvercharge();
      for (const eq of this.equippedSkills) {
        if (eq !== skillId) {
          this.skillCooldowns[eq] = Math.max(
            0,
            (this.skillCooldowns[eq] ?? 0) * (1 - (0.65 + (lv - 1) * 0.08))
          );
        }
      }
      this.addOverdriveCharge(25 + (lv - 1) * 4);
      this.spawnFloatingText(this.heroX, HERO_Y - 38, 'АВАРИЙНЫЙ СБРОС!', '#67E8F9', 1.12);
    } else if (skillId === 'energy_absorption') {
      soundEngine.skillCoreOvercharge();
      this.energyAbsorptionTimer = 5.0 + (lv - 1) * 0.6;
      const gain = 38 + (lv - 1) * 6;
      this.addOverdriveCharge(gain);
      const shieldAdd = Math.round(this.bastionMaxShield * 0.35);
      this.bastionShield = Math.min(this.bastionMaxShield, this.bastionShield + shieldAdd);
      this.bastionShieldTimer = 12;
      this.spawnFloatingText(WORLD_W / 2, BASTION_Y - 26, `ПОГЛОЩЕНИЕ +${gain}% ОД`, '#38BDF8', 1.12);
    } else if (skillId === 'indestructibility') {
      soundEngine.overdriveActivate();
      this.indestructibilityTimer = 4.5 + (lv - 1) * 0.7;
      const heal = Math.round(this.bastionMaxHp * 0.15);
      this.bastionHp = Math.min(this.bastionMaxHp, this.bastionHp + heal);
      this.spawnFloatingText(WORLD_W / 2, BASTION_Y - 28, 'НЕРУШИМОСТЬ!', '#FDE047', 1.2);
    } else if (skillId === 'twin_barrel') {
      soundEngine.shot(true);
      this.twinBarrelTimer = 6.0 + (lv - 1) * 0.9;
      this.spawnFloatingText(this.heroX, HERO_Y - 36, 'СДВОЕННЫЙ ОГОНЬ!', '#FB7185', 1.12);
    } else if (skillId === 'headhunter') {
      soundEngine.shot(true);
      this.headhunterTimer = 6.0 + (lv - 1) * 0.8;
      this.spawnFloatingText(this.heroX, HERO_Y - 36, 'ОХОТНИК ЗА ГОЛОВАМИ!', '#FDE047', 1.12);
    } else if (skillId === 'chain_resonance') {
      soundEngine.interceptShot();
      this.chainResonanceTimer = 7.0 + (lv - 1) * 0.9;
      this.spawnFloatingText(this.heroX, HERO_Y - 36, 'ЦЕПНОЙ РЕЗОНАНС!', '#38BDF8', 1.12);
    } else if (skillId === 'instant_intercept') {
      soundEngine.interceptShot();
      this.interceptCooldown = 0;
      this.interceptActiveTimer = 2.5;
      this.instantInterceptTimer = 4.5 + (lv - 1) * 0.8;
      this.spawnFloatingText(this.heroX, HERO_Y - 36, 'МОЛНИЕНОСНЫЙ ПЕРЕХВАТ!', '#2DD4BF', 1.14);
    } else if (skillId === 'reactor_overdrive') {
      soundEngine.skillCoreOvercharge();
      this.reactorOverdriveTimer = 5.5 + (lv - 1) * 0.8;
      this.addOverdriveCharge(35 + (lv - 1) * 5);
      this.spawnFloatingText(this.heroX, HERO_Y - 36, 'ФОРСАЖ РЕАКТОРА!', '#FACC15', 1.15);
    } else if (skillId === 'vulnerability_mark') {
      soundEngine.gravityShift();
      const bonus = 0.45 + (lv - 1) * 0.08;
      for (const e of this.enemies) {
        e.vulnerableTimer = Math.max(e.vulnerableTimer, 7.0);
        e.vulnerableBonus = Math.max(e.vulnerableBonus, bonus);
      }
      this.spawnFloatingText(WORLD_W / 2, 260, `МЕТКА УЯЗВИМОСТИ +${Math.round(bonus * 100)}%`, '#F472B6', 1.12);
    } else if (skillId === 'swarm_hack') {
      soundEngine.empBlast();
      const maxTargets = 3 + (lv - 1);
      const targets = this.enemies.filter((e) => !e.isBoss && e.y > 10).slice(0, maxTargets);
      for (const t of targets) {
        t.stunTimer = Math.max(t.stunTimer, 4.0);
        t.vulnerableTimer = Math.max(t.vulnerableTimer, 5.0);
        t.vulnerableBonus = Math.max(t.vulnerableBonus, 0.35);
        this.gold += 8;
        this.goldEarnedInMatch += 8;
        this.spawnBurst(t.x, t.y, '#A78BFA', 10);
      }
      this.spawnFloatingText(WORLD_W / 2, 280, `ВЗЛОМ РОЯ (${targets.length})!`, '#C4B5FD', 1.12);
    } else if (skillId === 'gold_impulse') {
      soundEngine.upgradePick();
      const bonus = 45 + (lv - 1) * 15;
      this.gold += bonus;
      this.goldEarnedInMatch += bonus;
      this.goldImpulseTimer = 6.0;
      const dmg = Math.round((32 + this.tacticalDamageLv * 6) * powerMult);
      for (const e of [...this.enemies]) {
        if (e.y > 0) this.damageEnemy(e, dmg, true, false, false, e.lane);
      }
      this.spawnFloatingText(WORLD_W / 2, HERO_Y - 40, `+${bonus} ЗОЛОТА · ×2!`, '#FDE047', 1.18);
    } else if (skillId === 'crystal_detonation') {
      soundEngine.crystalShatter();
      this.triggerShake(8);
      const blastDmg = Math.round((90 + this.tacticalDamageLv * 18) * powerMult * (1 + (lv - 1) * 0.2));
      for (const fo of [...this.fieldObjects]) {
        const fx = fo.x;
        const fy = fo.y;
        this.damageFieldObject(fo, fo.maxHp + 100);
        this.effects.push({ kind: 'sapper_blast', timer: 0, duration: 0.42, x: fx, y: fy, color: '#22D3EE' });
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - fx, e.y - fy) < 160) {
            this.damageEnemy(e, blastDmg, true, true, false, e.lane);
          }
        }
      }
      this.spawnFloatingText(WORLD_W / 2, 290, 'ДЕТОНАЦИЯ КРИСТАЛЛОВ!', '#67E8F9', 1.15);
    } else if (skillId === 'acid_field') {
      soundEngine.gravityShift();
      const dur = 5.5 + (lv - 1) * 0.8;
      const tickDmg = Math.round((16 + this.tacticalDamageLv * 4) * powerMult * (1 + (lv - 1) * 0.18));
      for (const lane of [0, 1, 2] as const) {
        this.acidPools.push({
          lane,
          x: LANE_CENTERS[lane],
          y: 340,
          radius: 170,
          timer: dur,
          tickTimer: 0.2,
          dmg: tickDmg,
        });
      }
      this.spawnFloatingText(WORLD_W / 2, 320, 'КИСЛОТНОЕ ПОЛЕ!', '#84CC16', 1.15);
    } else if (skillId === 'quantum_singularity') {
      soundEngine.skillGravityWell();
      this.triggerShake(11);
      const centerX = LANE_CENTERS[1];
      const centerY = 270;
      this.effects.push({ kind: 'gravity_well', timer: 0, duration: 0.95, x: centerX, y: centerY, color: '#E879F9' });
      this.effects.push({ kind: 'nova_ring', timer: 0, duration: 0.6, x: centerX, y: centerY, radius: 175, color: '#C084FC' });
      const collapseDmg = Math.round((155 + this.tacticalDamageLv * 24) * powerMult * (1 + (lv - 1) * 0.24));
      for (const e of [...this.enemies]) {
        if (e.y < 10) continue;
        if (!e.isBoss) {
          e.lane = 1;
          e.x = centerX;
          e.y = Math.max(60, e.y + (centerY - e.y) * 0.62);
          e.stunTimer = Math.max(e.stunTimer, 2.2);
        }
        e.vulnerableTimer = Math.max(e.vulnerableTimer, 5.5);
        e.vulnerableBonus = Math.max(e.vulnerableBonus, 0.35);
        this.damageEnemy(e, collapseDmg, true, true, false, 1, 1);
      }
      this.spawnBurst(centerX, centerY, '#E879F9', 26);
      this.spawnFloatingText(centerX, centerY - 26, 'КВАНТОВАЯ СИНГУЛЯРНОСТЬ!', '#F0ABFC', 1.22);
    } else if (skillId === 'chrono_inversion') {
      soundEngine.skillStasisStorm();
      this.triggerShake(8);
      const freezeDur = 4.2 + (lv - 1) * 0.45;
      const rewindDist = 115 + (lv - 1) * 18;
      this.stasisTimer = Math.max(this.stasisTimer, freezeDur);
      this.enemyBolts = [];
      for (const e of this.enemies) {
        if (e.y > 0) {
          if (!e.isBoss) {
            e.y = Math.max(36, e.y - rewindDist);
            e.stunTimer = Math.max(e.stunTimer, freezeDur * 0.72);
          } else {
            e.slowTimer = Math.max(e.slowTimer, freezeDur);
          }
          e.slowTimer = Math.max(e.slowTimer, freezeDur);
          this.spawnBurst(e.x, e.y, '#38BDF8', 5);
        }
      }
      const refundSec = 2.8 + (lv - 1) * 0.4;
      for (const eq of this.equippedSkills) {
        if (eq !== skillId) {
          this.skillCooldowns[eq] = Math.max(0, (this.skillCooldowns[eq] ?? 0) - refundSec);
        }
      }
      this.spawnFloatingText(WORLD_W / 2, 240, 'ХРОНО-ИНВЕРСИЯ!', '#7DD3FC', 1.24);
    } else if (skillId === 'photon_cataclysm') {
      soundEngine.skillOrbitalBeam();
      this.triggerShake(13);
      const laneDmg = Math.round((175 + this.tacticalDamageLv * 28) * powerMult * (1 + (lv - 1) * 0.25));
      for (const lane of [0, 1, 2] as const) {
        this.effects.push({ kind: 'orbital_beam', timer: 0, duration: 0.72, lane, color: '#FDE047' });
        this.spawnBurst(LANE_CENTERS[lane], 280, '#FDE047', 12);
      }
      for (const e of [...this.enemies]) {
        if (e.y > -10) {
          if (e.isBoss) {
            for (const mod of e.bossModules) {
              if (!mod.destroyed) this.damageBossModule(e, mod, Math.round(laneDmg * 0.8), true, false);
            }
          }
          this.damageEnemy(e, laneDmg, true, true, false, e.lane, 1);
        }
      }
      this.spawnFloatingText(WORLD_W / 2, 250, 'ФОТОННЫЙ КАТАКЛИЗМ!', '#FEF08A', 1.25);
    } else if (skillId === 'aegis_protocol') {
      soundEngine.overdriveActivate();
      const dur = 5.5 + (lv - 1) * 0.6;
      this.aegisProtocolTimer = Math.max(this.aegisProtocolTimer, dur);
      this.aegisBoltTimer = 0.25;
      this.indestructibilityTimer = Math.max(this.indestructibilityTimer, dur);
      const heal = Math.round(this.bastionMaxHp * (0.22 + (lv - 1) * 0.04));
      this.bastionHp = Math.min(this.bastionMaxHp, this.bastionHp + heal);
      this.bastionShield = this.bastionMaxShield;
      this.bastionShieldTimer = 14;
      this.effects.push({ kind: 'barrier_wave', timer: 0, duration: 0.65, color: '#2DD4BF' });
      this.spawnFloatingText(WORLD_W / 2, BASTION_Y - 30, `ПРОТОКОЛ ЭГИДА +${heal} ОЗ`, '#5EEAD4', 1.2);
    } else if (skillId === 'omega_resonance') {
      soundEngine.overdriveActivate();
      this.triggerShake(10);
      const buffDur = 7.0 + (lv - 1) * 0.7;
      this.overdriveActiveTimer = Math.max(this.overdriveActiveTimer, buffDur);
      this.overdriveMaxTimer = Math.max(this.overdriveMaxTimer, buffDur);
      this.twinBarrelTimer = Math.max(this.twinBarrelTimer, buffDur);
      this.instantInterceptTimer = Math.max(this.instantInterceptTimer, buffDur);
      this.interceptCooldown = 0;
      const shockDmg = Math.round((95 + this.tacticalDamageLv * 16) * powerMult * (1 + (lv - 1) * 0.2));
      this.effects.push({ kind: 'nova_ring', timer: 0, duration: 0.55, x: this.heroX, y: HERO_Y - 24, radius: 220, color: '#FDE047' });
      for (const e of [...this.enemies]) {
        if (e.y > 0) this.damageEnemy(e, shockDmg, true, true, true, e.lane, 1);
      }
      this.spawnFloatingText(this.heroX, HERO_Y - 44, 'ОМЕГА-РЕЗОНАНС!', '#FDE047', 1.26);
    }

    this.emitHud();
  }

  applyRogueliteUpgrade(upgradeId: string) {
    if (!this.awaitingUpgrade) return;
    soundEngine.upgradePick();
    this.upgradeStacks[upgradeId] = (this.upgradeStacks[upgradeId] || 0) + 1;

    if (upgradeId === 'turret') {
      const preferredOrder: (0 | 1 | 2)[] = [
        this.activeLane,
        ((this.activeLane + 1) % 3) as 0 | 1 | 2,
        ((this.activeLane + 2) % 3) as 0 | 1 | 2,
      ];
      const freeLane = preferredOrder.find((l) => !this.turretLanes.includes(l));
      if (freeLane !== undefined) {
        this.turretLanes.push(freeLane);
        this.turretTimers.push(0.2);
        this.turretStunTimers.push(0);
      }
    }

    this.awaitingUpgrade = false;
    this.startWave(this.currentWaveIdx + 1);
    this.emitHud();
  }

  private startWave(index: number) {
    this.currentWaveIdx = index;
    this.waveElapsed = 0;
    this.spawnQueue = [];
    this.fieldSpawnQueue = [];

    let waveCfg = this.mission.waves[index];
    let totalWaves: number | null = this.mission.waves.length;
    let isFinaleAssault = totalWaves >= 2 && index >= totalWaves - 2;
    let intervalMult = isFinaleAssault ? 0.92 : 1.0;
    let bonusEliteChance = index >= 2 ? Math.min(0.64, (index - 1) * 0.08) : 0;

    if (this.mission.isEndless) {
      const waveNumber = index + 1;
      const generated = generateEndlessWave(waveNumber);
      const scaling = getEndlessScaling(waveNumber);
      this.highestCycleReached = Math.max(this.highestCycleReached, generated.cycleNumber);

      if (generated.sectorId !== this.sector.id) {
        this.sector = getSectorById(generated.sectorId);
        this.resetSectorModifierState();
        musicEngine.setSector(generated.sectorId);
      }

      waveCfg = generated.config;
      totalWaves = null;
      isFinaleAssault = generated.isBossWave;
      intervalMult = 1.0;
      bonusEliteChance = scaling.eliteChance;

      this.callbacks.onWaveBanner({
        waveNumber,
        totalWaves: null,
        threatPercent: scaling.threatPercent,
        eliteChancePercent: Math.round(bonusEliteChance * 100),
        isFinaleAssault: generated.isBossWave,
        subtitle: generated.archetypeName,
        isBossWave: generated.isBossWave,
      });
    } else {
      if (!waveCfg) return;
      if (index >= 1) {
        this.callbacks.onWaveBanner({
          waveNumber: index + 1,
          totalWaves,
          threatPercent: Math.round(index * 16),
          eliteChancePercent: Math.round(bonusEliteChance * 100),
          isFinaleAssault,
        });
      }
    }

    if (!waveCfg) return;

    if (waveCfg.iskraHint) {
      this.callbacks.onIskraMessage(
        waveCfg.iskraHint,
        this.mission.isEndless && isFinaleAssault ? 'alert' : 'calm'
      );
    }

    for (const entry of waveCfg.spawns) {
      const initialDelay = entry.delay ?? 0.6;
      const isBossType = entry.type.startsWith('boss_');
      for (let i = 0; i < entry.count; i++) {
        const lane = entry.lanes
          ? entry.lanes[i % entry.lanes.length]
          : (Math.floor(Math.random() * 3) as 0 | 1 | 2);
        const promotedElite =
          !isBossType &&
          (Boolean(entry.elite) || (bonusEliteChance > 0 && Math.random() < bonusEliteChance));
        this.spawnQueue.push({
          time: initialDelay + i * entry.interval * intervalMult,
          type: entry.type,
          lane,
          elite: promotedElite,
        });
      }
    }
    this.spawnQueue.sort((a, b) => a.time - b.time);

    const crystalCount = waveCfg.crystals ?? 0;
    for (let i = 0; i < crystalCount; i++) {
      this.fieldSpawnQueue.push({ time: 3.0 + i * 7.0, kind: 'crystal' });
    }
    const empCount = waveCfg.empCells ?? 0;
    for (let i = 0; i < empCount; i++) {
      this.fieldSpawnQueue.push({ time: 6.5 + i * 9.5, kind: 'emp_cell' });
    }
    const repairCount = waveCfg.repairPods ?? 0;
    for (let i = 0; i < repairCount; i++) {
      this.fieldSpawnQueue.push({ time: 11.0 + i * 12.0, kind: 'repair_pod' });
    }
    if (waveCfg.fieldItems) {
      let idxOffset = 0;
      for (const [k, cnt] of Object.entries(waveCfg.fieldItems) as [FieldObjectKind, number][]) {
        for (let i = 0; i < (cnt || 0); i++) {
          this.fieldSpawnQueue.push({ time: 5.0 + idxOffset * 6.5, kind: k });
          idxOffset++;
        }
      }
    }
    // Radar Array building passive: chance for bonus rare field item
    const radarLv = this.progress.base?.buildings.radar_array || 0;
    if (radarLv > 0 && Math.random() < radarLv * 0.04 + 0.12) {
      const rarePool: FieldObjectKind[] = [
        'data_capsule',
        'overclock_beacon',
        'cooldown_reset',
        'gold_safe',
        'emp_mine',
      ];
      const chosen = rarePool[Math.floor(Math.random() * rarePool.length)];
      this.fieldSpawnQueue.push({ time: 8.5, kind: chosen });
    }
    this.fieldSpawnQueue.sort((a, b) => a.time - b.time);
  }

  private spawnEnemy(type: EnemyType, lane: 0 | 1 | 2, elite: boolean) {
    this.discoveredInMatch.add(type);
    const waveIdx = this.currentWaveIdx;
    const isEndless = Boolean(this.mission.isEndless);
    const endlessScaling = isEndless ? getEndlessScaling(waveIdx + 1) : null;
    const waveHpScale = endlessScaling ? endlessScaling.hpMult : 1 + waveIdx * 0.16;
    const waveSpeedScale = endlessScaling ? endlessScaling.speedMult : 1 + waveIdx * 0.035;
    const waveDmgScale = endlessScaling ? endlessScaling.dmgMult : 1 + waveIdx * 0.08;
    const act2Diff = this.mission.sectorId > 18 ? this.mission.sectorId - 18 : 0;
    const act2HpScale =
      act2Diff > 0
        ? getExpansionEnemyHpScale(18) * (1 + act2Diff * 0.14 + Math.pow(act2Diff, 1.15) * 0.03)
        : 0;
    const hpSectorScale = isEndless
      ? 1.0
      : this.isBaseSiege
        ? 1 + (this.siegeLevel - 1) * 0.32
        : this.mission.sectorId > 18
          ? act2HpScale
          : this.mission.sectorId >= 9
            ? getExpansionEnemyHpScale(this.mission.sectorId)
            : 1 + (this.mission.sectorId - 1) * 0.34 + this.mission.index * 0.05;
    const dmgScale = isEndless
      ? 1.0
      : this.isBaseSiege
        ? 1 + (this.siegeLevel - 1) * 0.18
        : this.mission.sectorId > 18
          ? (1 + 17 * 0.22) * (1 + act2Diff * 0.06)
          : 1 + (this.mission.sectorId - 1) * 0.22;
    const speedSectorOffset = isEndless ? 0 : Math.min(10, this.mission.sectorId - 1);
    const hpBaseBoost = 1.0;
    const bossHpScale = isEndless
      ? Math.pow(1.5, getEndlessCycleNumber(waveIdx + 1) - 1) *
        (0.95 + Math.min(0.65, waveIdx * 0.012))
      : this.mission.sectorId > 18
        ? act2HpScale / 14
        : this.mission.sectorId >= 9
          ? getExpansionEnemyHpScale(this.mission.sectorId) / 14
          : hpBaseBoost;
    const speedBaseBoost = 1.035;
    const eliteMult = elite ? 1.38 : 1;

    let hp = 36;
    let speed = 64;
    let radius = 16;
    let damage = 12;
    let goldValue = 11;
    let isBoss = false;
    let bossName: string | undefined;
    let specialCooldown = 3.5;

    if (type === 'scout') {
      hp = Math.round(32 * hpBaseBoost * hpSectorScale * waveHpScale * eliteMult);
      speed = (74 + speedSectorOffset * 5) * speedBaseBoost * waveSpeedScale;
      radius = 15;
      damage = Math.round(10 * dmgScale * waveDmgScale);
      goldValue = elite ? 6 : 4;
    } else if (type === 'shieldbearer') {
      hp = Math.round(82 * hpBaseBoost * hpSectorScale * waveHpScale * eliteMult);
      speed = (36 + speedSectorOffset * 2.6) * speedBaseBoost * waveSpeedScale;
      radius = 20;
      damage = Math.round(16 * dmgScale * waveDmgScale);
      goldValue = elite ? 13 : 9;
    } else if (type === 'sapper') {
      hp = Math.round(64 * hpBaseBoost * hpSectorScale * waveHpScale * eliteMult);
      speed = (38 + speedSectorOffset * 2.2) * speedBaseBoost * waveSpeedScale;
      radius = 18;
      damage = Math.round(46 * dmgScale * waveDmgScale);
      goldValue = elite ? 14 : 10;
    } else if (type === 'phase_jumper') {
      hp = Math.round(52 * hpBaseBoost * hpSectorScale * waveHpScale * eliteMult);
      speed = (64 + speedSectorOffset * 3.8) * speedBaseBoost * waveSpeedScale;
      radius = 16;
      damage = Math.round(14 * dmgScale * waveDmgScale);
      goldValue = elite ? 13 : 9;
      specialCooldown = 3.2;
    } else if (type === 'medic') {
      hp = Math.round(74 * hpBaseBoost * hpSectorScale * waveHpScale * eliteMult);
      speed = (34 + speedSectorOffset * 2) * speedBaseBoost * waveSpeedScale;
      radius = 18;
      damage = Math.round(10 * dmgScale * waveDmgScale);
      goldValue = elite ? 15 : 11;
      specialCooldown = 3.4;
    } else if (type === 'juggernaut') {
      hp = Math.round(210 * hpBaseBoost * hpSectorScale * waveHpScale * eliteMult);
      speed = (25 + speedSectorOffset * 1.4) * speedBaseBoost * waveSpeedScale;
      radius = 24;
      damage = Math.round(18 * dmgScale * waveDmgScale);
      goldValue = elite ? 22 : 16;
      specialCooldown = 2.8;
    } else if (type === 'sniper') {
      hp = Math.round(64 * hpBaseBoost * hpSectorScale * waveHpScale * eliteMult);
      speed = (46 + speedSectorOffset * 2.2) * speedBaseBoost * waveSpeedScale;
      radius = 16;
      damage = Math.round(24 * dmgScale * waveDmgScale);
      goldValue = elite ? 16 : 12;
      specialCooldown = 2.4;
    } else if (type === 'carrier') {
      hp = Math.round(175 * hpBaseBoost * hpSectorScale * waveHpScale * eliteMult);
      speed = (24 + speedSectorOffset * 1.4) * speedBaseBoost * waveSpeedScale;
      radius = 23;
      damage = Math.round(15 * dmgScale * waveDmgScale);
      goldValue = elite ? 20 : 15;
      specialCooldown = 5.2;
    } else if (type === 'stealth') {
      hp = Math.round(48 * hpSectorScale * waveHpScale * eliteMult);
      speed = (68 + speedSectorOffset * 3.2) * speedBaseBoost * waveSpeedScale;
      radius = 15;
      damage = Math.round(15 * dmgScale * waveDmgScale);
      goldValue = elite ? 14 : 10;
    } else if (type === 'splitter') {
      hp = Math.round(88 * hpSectorScale * waveHpScale * eliteMult);
      speed = (44 + speedSectorOffset * 2.2) * speedBaseBoost * waveSpeedScale;
      radius = 18;
      damage = Math.round(14 * dmgScale * waveDmgScale);
      goldValue = elite ? 15 : 11;
    } else if (type === 'jammer') {
      hp = Math.round(78 * hpSectorScale * waveHpScale * eliteMult);
      speed = (32 + speedSectorOffset * 1.8) * speedBaseBoost * waveSpeedScale;
      radius = 17;
      damage = Math.round(12 * dmgScale * waveDmgScale);
      goldValue = elite ? 16 : 12;
      specialCooldown = 4.2;
    } else if (type === 'shield_proj') {
      hp = Math.round(96 * hpSectorScale * waveHpScale * eliteMult);
      speed = (35 + speedSectorOffset * 2.0) * speedBaseBoost * waveSpeedScale;
      radius = 18;
      damage = Math.round(14 * dmgScale * waveDmgScale);
      goldValue = elite ? 17 : 12;
    } else if (type === 'berserker') {
      hp = Math.round(105 * hpSectorScale * waveHpScale * eliteMult);
      speed = (50 + speedSectorOffset * 2.6) * speedBaseBoost * waveSpeedScale;
      radius = 18;
      damage = Math.round(22 * dmgScale * waveDmgScale);
      goldValue = elite ? 17 : 13;
    } else if (type === 'mortar') {
      hp = Math.round(115 * hpSectorScale * waveHpScale * eliteMult);
      speed = (28 + speedSectorOffset * 1.5) * speedBaseBoost * waveSpeedScale;
      radius = 20;
      damage = Math.round(26 * dmgScale * waveDmgScale);
      goldValue = elite ? 19 : 14;
      specialCooldown = 3.4;
    } else if (type === 'leech') {
      hp = Math.round(84 * hpSectorScale * waveHpScale * eliteMult);
      speed = (42 + speedSectorOffset * 2.0) * speedBaseBoost * waveSpeedScale;
      radius = 17;
      damage = Math.round(12 * dmgScale * waveDmgScale);
      goldValue = elite ? 17 : 12;
      specialCooldown = 3.2;
    } else if (type === 'mirror') {
      hp = Math.round(98 * hpSectorScale * waveHpScale * eliteMult);
      speed = (40 + speedSectorOffset * 2.0) * speedBaseBoost * waveSpeedScale;
      radius = 18;
      damage = Math.round(16 * dmgScale * waveDmgScale);
      goldValue = elite ? 18 : 13;
    } else if (type === 'chrono') {
      hp = Math.round(92 * hpSectorScale * waveHpScale * eliteMult);
      speed = (38 + speedSectorOffset * 2.0) * speedBaseBoost * waveSpeedScale;
      radius = 17;
      damage = Math.round(14 * dmgScale * waveDmgScale);
      goldValue = elite ? 18 : 13;
    } else if (type === 'incubator') {
      hp = Math.round(165 * hpSectorScale * waveHpScale * eliteMult);
      speed = (22 + speedSectorOffset * 1.2) * speedBaseBoost * waveSpeedScale;
      radius = 22;
      damage = Math.round(16 * dmgScale * waveDmgScale);
      goldValue = elite ? 22 : 16;
      specialCooldown = 4.6;
    } else if (type === 'breaker') {
      hp = Math.round(230 * hpSectorScale * waveHpScale * eliteMult);
      speed = (26 + speedSectorOffset * 1.3) * speedBaseBoost * waveSpeedScale;
      radius = 23;
      damage = Math.round(32 * dmgScale * waveDmgScale);
      goldValue = elite ? 24 : 18;
    } else if (type === 'commander') {
      hp = Math.round(190 * hpSectorScale * waveHpScale * eliteMult);
      speed = (30 + speedSectorOffset * 1.5) * speedBaseBoost * waveSpeedScale;
      radius = 21;
      damage = Math.round(20 * dmgScale * waveDmgScale);
      goldValue = elite ? 25 : 19;
    } else if (type === 'boss_perimeter') {
      isBoss = true;
      bossName = 'Страж Периметра';
      hp = Math.round(1280 * bossHpScale);
      speed = 26 * speedBaseBoost;
      radius = 34;
      damage = Math.round(28 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 55;
    } else if (type === 'boss_engineer') {
      isBoss = true;
      bossName = 'Инженер Разлома';
      hp = Math.round(1950 * bossHpScale);
      speed = 32 * speedBaseBoost;
      radius = 35;
      damage = Math.round(34 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 70;
    } else if (type === 'boss_core') {
      isBoss = true;
      bossName = 'Ядро Роя';
      hp = Math.round(2950 * bossHpScale);
      speed = 30 * speedBaseBoost;
      radius = 38;
      damage = Math.round(42 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 90;
    } else if (type === 'boss_cryo') {
      isBoss = true;
      bossName = 'Крио-Монолит';
      hp = Math.round(3750 * bossHpScale);
      speed = 28 * speedBaseBoost;
      radius = 37;
      damage = Math.round(44 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 110;
    } else if (type === 'boss_architect') {
      isBoss = true;
      bossName = 'Архитектор Роя';
      hp = Math.round(5100 * bossHpScale);
      speed = 34 * speedBaseBoost;
      radius = 40;
      damage = Math.round(50 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 135;
    } else if (type === 'boss_void') {
      isBoss = true;
      bossName = 'Владыка Разлома';
      hp = Math.round(6800 * bossHpScale);
      speed = 35 * speedBaseBoost;
      radius = 42;
      damage = Math.round(56 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 155;
    } else if (type === 'boss_helios') {
      isBoss = true;
      bossName = 'Гелиос-Титан';
      hp = Math.round(8600 * bossHpScale);
      speed = 32 * speedBaseBoost;
      radius = 42;
      damage = Math.round(62 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 170;
    } else if (type === 'boss_omega') {
      isBoss = true;
      bossName = 'Омега-Конструкт';
      hp = Math.round(11500 * bossHpScale);
      speed = 36 * speedBaseBoost;
      radius = 44;
      damage = Math.round(68 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 190;
    } else if (type === 'boss_vulcan') {
      isBoss = true;
      bossName = 'Вулкан-Титан';
      hp = Math.round(12500 * bossHpScale);
      speed = 32 * speedBaseBoost;
      radius = 44;
      damage = Math.round(74 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 220;
    } else if (type === 'boss_stormbird') {
      isBoss = true;
      bossName = 'Буревестник';
      hp = Math.round(13800 * bossHpScale);
      speed = 38 * speedBaseBoost;
      radius = 43;
      damage = Math.round(78 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 240;
    } else if (type === 'boss_matriarch') {
      isBoss = true;
      bossName = 'Призрачный Матриарх';
      hp = Math.round(15200 * bossHpScale);
      speed = 35 * speedBaseBoost;
      radius = 44;
      damage = Math.round(82 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 260;
    } else if (type === 'boss_corrosion_hydra') {
      isBoss = true;
      bossName = 'Гидра Коррозии';
      hp = Math.round(16800 * bossHpScale);
      speed = 34 * speedBaseBoost;
      radius = 45;
      damage = Math.round(86 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 280;
    } else if (type === 'boss_magnet_colossus') {
      isBoss = true;
      bossName = 'Магнитный Колосс';
      hp = Math.round(18600 * bossHpScale);
      speed = 34 * speedBaseBoost;
      radius = 46;
      damage = Math.round(92 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 300;
    } else if (type === 'boss_arsenal') {
      isBoss = true;
      bossName = 'Арсенал-0';
      hp = Math.round(20500 * bossHpScale);
      speed = 36 * speedBaseBoost;
      radius = 46;
      damage = Math.round(98 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 320;
    } else if (type === 'boss_chronos_x') {
      isBoss = true;
      bossName = 'Хронос';
      hp = Math.round(22800 * bossHpScale);
      speed = 39 * speedBaseBoost;
      radius = 46;
      damage = Math.round(104 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 350;
    } else if (type === 'boss_megaconveyor') {
      isBoss = true;
      bossName = 'Мега-Конвейер';
      hp = Math.round(25200 * bossHpScale);
      speed = 34 * speedBaseBoost;
      radius = 47;
      damage = Math.round(110 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 380;
    } else if (type === 'boss_stardevourer') {
      isBoss = true;
      bossName = 'Звёздный Пожиратель';
      hp = Math.round(28000 * bossHpScale);
      speed = 38 * speedBaseBoost;
      radius = 48;
      damage = Math.round(118 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 420;
    } else if (type === 'boss_nexus_abs') {
      isBoss = true;
      bossName = 'Абсолютный Нексус';
      hp = Math.round(33500 * bossHpScale);
      speed = 40 * speedBaseBoost;
      radius = 49;
      damage = Math.round(128 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 500;
    } else if (type === 'warper') {
      hp = Math.round(74 * hpSectorScale * waveHpScale * eliteMult);
      speed = (62 + speedSectorOffset * 2.5) * speedBaseBoost * waveSpeedScale;
      radius = 16;
      damage = Math.round(16 * dmgScale * waveDmgScale);
      goldValue = elite ? 16 : 12;
      specialCooldown = 3.0;
    } else if (type === 'parasite') {
      hp = Math.round(62 * hpSectorScale * waveHpScale * eliteMult);
      speed = (58 + speedSectorOffset * 2.2) * speedBaseBoost * waveSpeedScale;
      radius = 15;
      damage = Math.round(14 * dmgScale * waveDmgScale);
      goldValue = elite ? 14 : 10;
      specialCooldown = 3.6;
    } else if (type === 'cryo_drone') {
      hp = Math.round(92 * hpSectorScale * waveHpScale * eliteMult);
      speed = (38 + speedSectorOffset * 1.8) * speedBaseBoost * waveSpeedScale;
      radius = 18;
      damage = Math.round(14 * dmgScale * waveDmgScale);
      goldValue = elite ? 18 : 13;
    } else if (type === 'siphon') {
      hp = Math.round(96 * hpSectorScale * waveHpScale * eliteMult);
      speed = (40 + speedSectorOffset * 1.9) * speedBaseBoost * waveSpeedScale;
      radius = 17;
      damage = Math.round(15 * dmgScale * waveDmgScale);
      goldValue = elite ? 18 : 14;
      specialCooldown = 3.6;
    } else if (type === 'rammer') {
      hp = Math.round(135 * hpSectorScale * waveHpScale * eliteMult);
      speed = (46 + speedSectorOffset * 2.1) * speedBaseBoost * waveSpeedScale;
      radius = 21;
      damage = Math.round(28 * dmgScale * waveDmgScale);
      goldValue = elite ? 20 : 15;
    } else if (type === 'reflector') {
      hp = Math.round(115 * hpSectorScale * waveHpScale * eliteMult);
      speed = (36 + speedSectorOffset * 1.7) * speedBaseBoost * waveSpeedScale;
      radius = 18;
      damage = Math.round(16 * dmgScale * waveDmgScale);
      goldValue = elite ? 19 : 14;
    } else if (type === 'brood_queen') {
      hp = Math.round(205 * hpSectorScale * waveHpScale * eliteMult);
      speed = (23 + speedSectorOffset * 1.2) * speedBaseBoost * waveSpeedScale;
      radius = 23;
      damage = Math.round(18 * dmgScale * waveDmgScale);
      goldValue = elite ? 25 : 19;
      specialCooldown = 4.6;
    } else if (type === 'linker') {
      hp = Math.round(125 * hpSectorScale * waveHpScale * eliteMult);
      speed = (34 + speedSectorOffset * 1.6) * speedBaseBoost * waveSpeedScale;
      radius = 18;
      damage = Math.round(14 * dmgScale * waveDmgScale);
      goldValue = elite ? 20 : 15;
    } else if (type === 'volatile') {
      hp = Math.round(78 * hpSectorScale * waveHpScale * eliteMult);
      speed = (52 + speedSectorOffset * 2.2) * speedBaseBoost * waveSpeedScale;
      radius = 17;
      damage = Math.round(32 * dmgScale * waveDmgScale);
      goldValue = elite ? 16 : 12;
    } else if (type === 'nexus_guard') {
      hp = Math.round(240 * hpSectorScale * waveHpScale * eliteMult);
      speed = (28 + speedSectorOffset * 1.4) * speedBaseBoost * waveSpeedScale;
      radius = 23;
      damage = Math.round(26 * dmgScale * waveDmgScale);
      goldValue = elite ? 26 : 20;
    } else if (type === 'boss_ice_leviathan') {
      isBoss = true;
      bossName = 'Ледяной Левиафан';
      hp = Math.round(36000 * bossHpScale);
      speed = 34 * speedBaseBoost;
      radius = 47;
      damage = Math.round(132 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 540;
    } else if (type === 'boss_phantom_dreadnought') {
      isBoss = true;
      bossName = 'Фантомный Дредноут';
      hp = Math.round(38000 * bossHpScale);
      speed = 38 * speedBaseBoost;
      radius = 47;
      damage = Math.round(138 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 560;
    } else if (type === 'boss_energy_devourer') {
      isBoss = true;
      bossName = 'Пожиратель Энергии';
      hp = Math.round(40000 * bossHpScale);
      speed = 36 * speedBaseBoost;
      radius = 48;
      damage = Math.round(144 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 590;
    } else if (type === 'boss_mirror_emperor') {
      isBoss = true;
      bossName = 'Зеркальный Император';
      hp = Math.round(42000 * bossHpScale);
      speed = 36 * speedBaseBoost;
      radius = 48;
      damage = Math.round(150 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 620;
    } else if (type === 'boss_titan_rammer') {
      isBoss = true;
      bossName = 'Титан-Таран';
      hp = Math.round(45500 * bossHpScale);
      speed = 34 * speedBaseBoost;
      radius = 49;
      damage = Math.round(158 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 650;
    } else if (type === 'boss_swarm_smith') {
      isBoss = true;
      bossName = 'Кузнец Роя';
      hp = Math.round(47000 * bossHpScale);
      speed = 34 * speedBaseBoost;
      radius = 48;
      damage = Math.round(162 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 680;
    } else if (type === 'boss_triple_singularity') {
      isBoss = true;
      bossName = 'Тройная Сингулярность';
      hp = Math.round(50000 * bossHpScale);
      speed = 38 * speedBaseBoost;
      radius = 49;
      damage = Math.round(168 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 710;
    } else if (type === 'boss_entropy_lord') {
      isBoss = true;
      bossName = 'Повелитель Энтропии';
      hp = Math.round(53000 * bossHpScale);
      speed = 39 * speedBaseBoost;
      radius = 49;
      damage = Math.round(176 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 740;
    } else if (type === 'boss_high_inquisitor') {
      isBoss = true;
      bossName = 'Верховный Инквизитор';
      hp = Math.round(56000 * bossHpScale);
      speed = 38 * speedBaseBoost;
      radius = 50;
      damage = Math.round(184 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 780;
    } else if (type === 'boss_primal_source') {
      isBoss = true;
      bossName = 'Первоисток Роя';
      hp = Math.round(62000 * bossHpScale);
      speed = 40 * speedBaseBoost;
      radius = 52;
      damage = Math.round(196 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 900;
    } else if (type === 'quantum_wraith') {
      hp = Math.round(145 * hpSectorScale * waveHpScale * eliteMult);
      speed = (66 + speedSectorOffset * 2.4) * speedBaseBoost * waveSpeedScale;
      radius = 17;
      damage = Math.round(24 * dmgScale * waveDmgScale);
      goldValue = elite ? 24 : 18;
      specialCooldown = 2.6;
    } else if (type === 'void_weaver') {
      hp = Math.round(168 * hpSectorScale * waveHpScale * eliteMult);
      speed = (42 + speedSectorOffset * 1.9) * speedBaseBoost * waveSpeedScale;
      radius = 18;
      damage = Math.round(22 * dmgScale * waveDmgScale);
      goldValue = elite ? 26 : 19;
      specialCooldown = 3.2;
    } else if (type === 'null_paladin') {
      hp = Math.round(275 * hpSectorScale * waveHpScale * eliteMult);
      speed = (32 + speedSectorOffset * 1.5) * speedBaseBoost * waveSpeedScale;
      radius = 22;
      damage = Math.round(30 * dmgScale * waveDmgScale);
      goldValue = elite ? 30 : 22;
    } else if (type === 'rift_colossus') {
      hp = Math.round(360 * hpSectorScale * waveHpScale * eliteMult);
      speed = (24 + speedSectorOffset * 1.2) * speedBaseBoost * waveSpeedScale;
      radius = 25;
      damage = Math.round(38 * dmgScale * waveDmgScale);
      goldValue = elite ? 36 : 26;
    } else if (type === 'chrono_archon') {
      hp = Math.round(215 * hpSectorScale * waveHpScale * eliteMult);
      speed = (48 + speedSectorOffset * 2.0) * speedBaseBoost * waveSpeedScale;
      radius = 19;
      damage = Math.round(28 * dmgScale * waveDmgScale);
      goldValue = elite ? 32 : 24;
      specialCooldown = 3.4;
    } else if (type === 'boss_rift_sentinel') {
      isBoss = true;
      bossName = 'Страж Предела';
      hp = Math.round(68000 * bossHpScale);
      speed = 38 * speedBaseBoost;
      radius = 50;
      damage = Math.round(205 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 950;
    } else if (type === 'boss_quantum_hydra') {
      isBoss = true;
      bossName = 'Квантовая Гидра';
      hp = Math.round(74000 * bossHpScale);
      speed = 39 * speedBaseBoost;
      radius = 51;
      damage = Math.round(215 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 1020;
    } else if (type === 'boss_void_empress') {
      isBoss = true;
      bossName = 'Императрица Пустоты';
      hp = Math.round(80000 * bossHpScale);
      speed = 40 * speedBaseBoost;
      radius = 51;
      damage = Math.round(225 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 1100;
    } else if (type === 'boss_tachyon_titan') {
      isBoss = true;
      bossName = 'Тахион-Титан';
      hp = Math.round(88000 * bossHpScale);
      speed = 42 * speedBaseBoost;
      radius = 52;
      damage = Math.round(238 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 1180;
    } else if (type === 'boss_astral_weaver') {
      isBoss = true;
      bossName = 'Астральный Ткач';
      hp = Math.round(95000 * bossHpScale);
      speed = 40 * speedBaseBoost;
      radius = 52;
      damage = Math.round(248 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 1260;
    } else if (type === 'boss_entropy_engine') {
      isBoss = true;
      bossName = 'Двигатель Энтропии';
      hp = Math.round(104000 * bossHpScale);
      speed = 38 * speedBaseBoost;
      radius = 53;
      damage = Math.round(260 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 1340;
    } else if (type === 'boss_eclipse_monarch') {
      isBoss = true;
      bossName = 'Монарх Затмения';
      hp = Math.round(114000 * bossHpScale);
      speed = 41 * speedBaseBoost;
      radius = 53;
      damage = Math.round(274 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 1440;
    } else if (type === 'boss_omega_prime') {
      isBoss = true;
      bossName = 'Омега-Прайм';
      hp = Math.round(126000 * bossHpScale);
      speed = 41 * speedBaseBoost;
      radius = 54;
      damage = Math.round(290 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 1550;
    } else if (type === 'boss_reality_eater') {
      isBoss = true;
      bossName = 'Пожиратель Реальности';
      hp = Math.round(140000 * bossHpScale);
      speed = 42 * speedBaseBoost;
      radius = 55;
      damage = Math.round(310 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 1700;
    } else if (type === 'boss_beyond_absolute') {
      isBoss = true;
      bossName = 'Абсолют За Пределом';
      hp = Math.round(165000 * bossHpScale);
      speed = 43 * speedBaseBoost;
      radius = 56;
      damage = Math.round(335 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 2200;
    }

    const isOmegaBoss = isBoss && Boolean(this.mission.bossIsOmega);
    if (isOmegaBoss) {
      hp = Math.round(hp * 1.22);
      damage = Math.round(damage * 1.15);
      if (bossName && !bossName.includes('Омега')) {
        bossName = `${bossName} · Омега`;
      }
    }

    // Deep Raid Depth & Risk Mutator scaling
    if (this.mission.isDeepRaid) {
      const depth = this.mission.deepRaidDepth || 1;
      const depthMult = 1 + (depth - 1) * 0.24;
      hp = Math.round(hp * depthMult);
      damage = Math.round(damage * (1 + (depth - 1) * 0.14));
      const muts = this.mission.deepRaidMutators || [];
      if (muts.includes('iron_carapace')) hp = Math.round(hp * 1.35);
      if (muts.includes('swift_swarm')) speed *= 1.22;
      if (muts.includes('overclocked_foes')) damage = Math.round(damage * 1.35);
    }

    if (!isBoss) {
      if (
        this.sector.modifierType === 'act2_monolith_shadow' ||
        this.sector.modifierType === 'act2_swarm_bastion' ||
        (this.sector.modifierType === 'act2_titan_forge' && (type === 'rammer' || type === 'nexus_guard' || type === 'brood_queen'))
      ) {
        hp = Math.round(hp * 1.15);
      }
      if (this.sector.modifierType === 'act2_entropy_limit' || this.sector.modifierType === 'act3_entropy_cascade') {
        damage = Math.round(damage * 1.12);
      }
    }

    const enemy: EnemyEntity = {
      id: this.entityCounter++,
      type,
      lane: isBoss ? 1 : lane,
      x: isBoss ? LANE_CENTERS[1] : LANE_CENTERS[lane],
      y: isBoss ? -44 : -28,
      hp,
      maxHp: hp,
      speed,
      radius,
      damage,
      goldValue,
      hitFlash: 0,
      recoilY: 0,
      shieldFlash: 0,
      bayFlash: 0,
      slowTimer: 0,
      stunTimer: 0,
      attackCooldown: isBoss ? 3.8 : 1.0,
      specialCooldown,
      sniperAimProgress: 0,
      elite,
      isBoss,
      bossPhase: 1,
      bossName,
      bossTargetLane: 1,
      bossMoveTimer: 3.5,
      telegraphLanes: [],
      telegraphTimer: 0,
      telegraphDuration: 2.2,
      summonCooldown: 6.4,
      bossModules: [],
      bossShieldedLanes: [],
      bossVulnerableLane: null,
      bossInvulnerable: false,
      bossPatternTimer: 5.5,
      bossRegenTimer: 4.0,
      bossCryoLane: null,
      bossShardTimer: 2.8,
      bossCastLabel: null,
      bossCastInterruptible: false,
      bossInterruptDamage: 0,
      bossInterruptThreshold: Math.max(85, Math.round(hp * 0.075)),
      bossHeliosStage: 0,
      bossReconfigFlash: 0,
      bossArmorShed: false,
      bossVoidNodesDeployed: false,
      vulnerableTimer: 0,
      vulnerableBonus: 0,
      hitCounter: 0,
      acidMeltTimer: 0,
      leechTimer: 3.0,
      bossSubPhase3: false,
      omega: isOmegaBoss,
      reflectTimer:
        type === 'reflector'
          ? 2.2
          : this.sector.modifierType === 'act2_mirror_prism'
            ? 1.5
            : 0,
      reflectActive: this.sector.modifierType === 'act2_mirror_prism' && !isBoss,
      warped: false,
    };

    if (isBoss) {
      this.initBossMechanics(enemy);
    }

    this.enemies.push(enemy);
    if (
      !isBoss &&
      this.sector.modifierType === 'duplication' &&
      (type === 'scout' || type === 'splitter') &&
      Math.random() < 0.16 &&
      this.enemies.length < 48
    ) {
      const cloneLane = ((lane + 1) % 3) as 0 | 1 | 2;
      this.enemies.push({
        ...enemy,
        id: this.entityCounter++,
        lane: cloneLane,
        x: LANE_CENTERS[cloneLane],
        y: -46,
        hp: Math.max(12, Math.round(hp * 0.55)),
        maxHp: Math.max(12, Math.round(hp * 0.55)),
      });
    }

    if (isBoss) {
      soundEngine.bossWarning();
      this.triggerShake(6);
      const hint = this.getBossTacticalHint(type);
      this.callbacks.onIskraMessage(hint, 'alert', 4000);
    }
  }

  private initBossMechanics(boss: EnemyEntity) {
    const modHp = (ratio: number) => Math.max(120, Math.round(boss.maxHp * ratio));
    switch (boss.type) {
      case 'boss_perimeter': {
        boss.bossVulnerableLane = 1;
        boss.bossShieldedLanes = [0, 2];
        boss.bossPatternTimer = 5.5;
        break;
      }
      case 'boss_engineer': {
        boss.bossModules = [
          {
            id: `${boss.id}_L`,
            lane: 0,
            kind: 'hangar',
            label: 'АНГАР I',
            hp: modHp(0.18),
            maxHp: modHp(0.18),
            destroyed: false,
            hitFlash: 0,
            actionTimer: 4.8,
            sniperAim: 0,
            accentColor: '#E879F9',
          },
          {
            id: `${boss.id}_R`,
            lane: 2,
            kind: 'hangar',
            label: 'АНГАР III',
            hp: modHp(0.18),
            maxHp: modHp(0.18),
            destroyed: false,
            hitFlash: 0,
            actionTimer: 6.4,
            sniperAim: 0,
            accentColor: '#E879F9',
          },
        ];
        boss.bossRegenTimer = 4.0;
        break;
      }
      case 'boss_core': {
        boss.bossInterruptThreshold = Math.max(120, Math.round(boss.maxHp * 0.08));
        boss.attackCooldown = 3.2;
        break;
      }
      case 'boss_cryo': {
        boss.bossCryoLane = 0;
        boss.bossPatternTimer = 6.5;
        boss.bossShardTimer = 2.6;
        break;
      }
      case 'boss_architect': {
        boss.bossVulnerableLane = 2;
        boss.bossShieldedLanes = [0, 1];
        boss.bossPatternTimer = 8.0;
        break;
      }
      case 'boss_void': {
        boss.bossVulnerableLane = 1;
        boss.bossPatternTimer = 7.0;
        break;
      }
      case 'boss_helios': {
        boss.bossHeliosStage = 0;
        boss.attackCooldown = 2.4;
        break;
      }
      case 'boss_omega': {
        boss.bossModules = [
          {
            id: `${boss.id}_L`,
            lane: 0,
            kind: 'sniper_pod',
            label: 'СНАЙПЕР',
            hp: modHp(0.17),
            maxHp: modHp(0.17),
            destroyed: false,
            hitFlash: 0,
            actionTimer: 3.6,
            sniperAim: 0,
            accentColor: '#FB7185',
          },
          {
            id: `${boss.id}_R`,
            lane: 2,
            kind: 'shield_gen',
            label: 'ЩИТ-ГЕН',
            hp: modHp(0.17),
            maxHp: modHp(0.17),
            destroyed: false,
            hitFlash: 0,
            actionTimer: 4.0,
            sniperAim: 0,
            accentColor: '#38BDF8',
          },
        ];
        break;
      }
      case 'boss_prism': {
        boss.bossVulnerableLane = 0;
        boss.bossShieldedLanes = [1, 2];
        boss.bossPatternTimer = 7.0;
        break;
      }
      case 'boss_singularity':
      case 'boss_magnetar': {
        boss.bossModules = [
          {
            id: `${boss.id}_L`,
            lane: 0,
            kind: 'sniper_pod',
            label: 'ПИЛОН I',
            hp: modHp(0.16),
            maxHp: modHp(0.16),
            destroyed: false,
            hitFlash: 0,
            actionTimer: 4.0,
            sniperAim: 0,
            accentColor: boss.type === 'boss_magnetar' ? '#22D3EE' : '#FBBF24',
          },
          {
            id: `${boss.id}_R`,
            lane: 2,
            kind: 'shield_gen',
            label: 'ЩИТ III',
            hp: modHp(0.16),
            maxHp: modHp(0.16),
            destroyed: false,
            hitFlash: 0,
            actionTimer: 4.0,
            sniperAim: 0,
            accentColor: '#38BDF8',
          },
        ];
        break;
      }
      case 'boss_hydra': {
        boss.bossModules = [
          {
            id: `${boss.id}_L`,
            lane: 0,
            kind: 'hangar',
            label: 'КОКОН I',
            hp: modHp(0.16),
            maxHp: modHp(0.16),
            destroyed: false,
            hitFlash: 0,
            actionTimer: 5.0,
            sniperAim: 0,
            accentColor: '#4ADE80',
          },
          {
            id: `${boss.id}_R`,
            lane: 2,
            kind: 'hangar',
            label: 'КОКОН III',
            hp: modHp(0.16),
            maxHp: modHp(0.16),
            destroyed: false,
            hitFlash: 0,
            actionTimer: 6.4,
            sniperAim: 0,
            accentColor: '#4ADE80',
          },
        ];
        boss.bossRegenTimer = 4.0;
        break;
      }
      case 'boss_crimson': {
        boss.bossModules = [
          {
            id: `${boss.id}_L`,
            lane: 0,
            kind: 'wing_turret',
            label: 'ОРУДИЕ I',
            hp: modHp(0.15),
            maxHp: modHp(0.15),
            destroyed: false,
            hitFlash: 0,
            actionTimer: 3.4,
            sniperAim: 0,
            accentColor: '#F43F5E',
          },
          {
            id: `${boss.id}_R`,
            lane: 2,
            kind: 'wing_turret',
            label: 'ОРУДИЕ III',
            hp: modHp(0.15),
            maxHp: modHp(0.15),
            destroyed: false,
            hitFlash: 0,
            actionTimer: 4.6,
            sniperAim: 0,
            accentColor: '#F43F5E',
          },
        ];
        boss.bossInterruptThreshold = Math.max(180, Math.round(boss.maxHp * 0.075));
        break;
      }
      case 'boss_chronos': {
        boss.bossVulnerableLane = 1;
        boss.bossShieldedLanes = [0, 2];
        boss.bossCryoLane = 2;
        boss.bossPatternTimer = 6.0;
        boss.bossShardTimer = 3.2;
        break;
      }
      case 'boss_eternity': {
        boss.bossModules = [
          {
            id: `${boss.id}_L`,
            lane: 0,
            kind: 'sniper_pod',
            label: 'КОПЬЁ I',
            hp: modHp(0.16),
            maxHp: modHp(0.16),
            destroyed: false,
            hitFlash: 0,
            actionTimer: 3.5,
            sniperAim: 0,
            accentColor: '#FDE047',
          },
          {
            id: `${boss.id}_R`,
            lane: 2,
            kind: 'shield_gen',
            label: 'ЭГИДА III',
            hp: modHp(0.16),
            maxHp: modHp(0.16),
            destroyed: false,
            hitFlash: 0,
            actionTimer: 4.0,
            sniperAim: 0,
            accentColor: '#38BDF8',
          },
        ];
        break;
      }
      case 'boss_vulcan': {
        boss.bossModules = [
          { id: `${boss.id}_L`, lane: 0, kind: 'wing_turret', label: 'МОЛОТ I', hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 3.4, sniperAim: 0, accentColor: '#F97316' },
          { id: `${boss.id}_R`, lane: 2, kind: 'shield_gen', label: 'БРОНЯ III', hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 4.0, sniperAim: 0, accentColor: '#FBBF24' },
        ];
        break;
      }
      case 'boss_stormbird': {
        boss.bossVulnerableLane = 0;
        boss.bossShieldedLanes = [1, 2];
        boss.bossPatternTimer = 6.5;
        boss.bossModules = [
          { id: `${boss.id}_L`, lane: 0, kind: 'sniper_pod', label: 'ПИЛОН I', hp: modHp(0.14), maxHp: modHp(0.14), destroyed: false, hitFlash: 0, actionTimer: 3.5, sniperAim: 0, accentColor: '#38BDF8' },
          { id: `${boss.id}_R`, lane: 2, kind: 'sniper_pod', label: 'ПИЛОН III', hp: modHp(0.14), maxHp: modHp(0.14), destroyed: false, hitFlash: 0, actionTimer: 4.5, sniperAim: 0, accentColor: '#A78BFA' },
        ];
        break;
      }
      case 'boss_matriarch': {
        boss.bossModules = [
          { id: `${boss.id}_L`, lane: 0, kind: 'hangar', label: 'КОКОН I', hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 4.8, sniperAim: 0, accentColor: '#E879F9' },
          { id: `${boss.id}_R`, lane: 2, kind: 'hangar', label: 'КОКОН III', hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 5.8, sniperAim: 0, accentColor: '#F472B6' },
        ];
        break;
      }
      case 'boss_corrosion_hydra': {
        boss.bossModules = [
          { id: `${boss.id}_L`, lane: 0, kind: 'hangar', label: 'ПАСТЬ I', hp: modHp(0.17), maxHp: modHp(0.17), destroyed: false, hitFlash: 0, actionTimer: 5.2, sniperAim: 0, accentColor: '#84CC16' },
          { id: `${boss.id}_R`, lane: 2, kind: 'hangar', label: 'ПАСТЬ III', hp: modHp(0.17), maxHp: modHp(0.17), destroyed: false, hitFlash: 0, actionTimer: 6.2, sniperAim: 0, accentColor: '#4ADE80' },
        ];
        boss.bossRegenTimer = 4.0;
        break;
      }
      case 'boss_magnet_colossus': {
        boss.bossModules = [
          { id: `${boss.id}_L`, lane: 0, kind: 'wing_turret', label: 'КАТУШКА I', hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 3.2, sniperAim: 0, accentColor: '#22D3EE' },
          { id: `${boss.id}_R`, lane: 2, kind: 'shield_gen', label: 'ЩИТ III', hp: modHp(0.17), maxHp: modHp(0.17), destroyed: false, hitFlash: 0, actionTimer: 4.0, sniperAim: 0, accentColor: '#38BDF8' },
        ];
        boss.bossCryoLane = 1;
        boss.bossPatternTimer = 6.0;
        break;
      }
      case 'boss_arsenal': {
        boss.bossModules = [
          { id: `${boss.id}_L`, lane: 0, kind: 'wing_turret', label: 'РАКЕТЫ I', hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 2.8, sniperAim: 0, accentColor: '#FB7185' },
          { id: `${boss.id}_R`, lane: 2, kind: 'sniper_pod', label: 'РЕЛЬСА III', hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 3.4, sniperAim: 0, accentColor: '#FBBF24' },
        ];
        boss.bossShardTimer = 3.0;
        break;
      }
      case 'boss_chronos_x': {
        boss.bossVulnerableLane = 1;
        boss.bossShieldedLanes = [0, 2];
        boss.bossCryoLane = 0;
        boss.bossPatternTimer = 6.0;
        boss.bossShardTimer = 2.8;
        boss.bossInterruptThreshold = Math.max(220, Math.round(boss.maxHp * 0.08));
        break;
      }
      case 'boss_megaconveyor': {
        boss.bossModules = [
          { id: `${boss.id}_L`, lane: 0, kind: 'hangar', label: 'ЛИНИЯ I', hp: modHp(0.17), maxHp: modHp(0.17), destroyed: false, hitFlash: 0, actionTimer: 4.5, sniperAim: 0, accentColor: '#F59E0B' },
          { id: `${boss.id}_R`, lane: 2, kind: 'hangar', label: 'ЛИНИЯ III', hp: modHp(0.17), maxHp: modHp(0.17), destroyed: false, hitFlash: 0, actionTimer: 5.5, sniperAim: 0, accentColor: '#F59E0B' },
        ];
        break;
      }
      case 'boss_stardevourer': {
        boss.bossVulnerableLane = 2;
        boss.bossShieldedLanes = [0, 1];
        boss.bossPatternTimer = 6.5;
        break;
      }
      case 'boss_nexus_abs': {
        boss.bossModules = [
          { id: `${boss.id}_L`, lane: 0, kind: 'sniper_pod', label: 'ГЕНЕЗИС I', hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 3.2, sniperAim: 0, accentColor: '#FDE047' },
          { id: `${boss.id}_R`, lane: 2, kind: 'shield_gen', label: 'ОМЕГА-ЩИТ', hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 4.0, sniperAim: 0, accentColor: '#2DD4BF' },
        ];
        boss.bossVulnerableLane = 1;
        boss.bossPatternTimer = 6.0;
        break;
      }
      case 'boss_ice_leviathan': {
        boss.bossCryoLane = 0;
        boss.bossPatternTimer = 6.0;
        boss.bossShardTimer = 2.6;
        boss.bossModules = [
          { id: `${boss.id}_L`, lane: 0, kind: 'shield_gen', label: 'КРИО-ЩИТ I', hp: modHp(0.15), maxHp: modHp(0.15), destroyed: false, hitFlash: 0, actionTimer: 4.0, sniperAim: 0, accentColor: '#38BDF8' },
          { id: `${boss.id}_R`, lane: 2, kind: 'sniper_pod', label: 'ШПИЛЬ III', hp: modHp(0.15), maxHp: modHp(0.15), destroyed: false, hitFlash: 0, actionTimer: 3.4, sniperAim: 0, accentColor: '#22D3EE' },
        ];
        break;
      }
      case 'boss_phantom_dreadnought':
      case 'boss_mirror_emperor':
      case 'boss_high_inquisitor': {
        boss.bossVulnerableLane = 2;
        boss.bossShieldedLanes = [0, 1];
        boss.bossPatternTimer = 6.0;
        boss.bossModules = [
          { id: `${boss.id}_L`, lane: 0, kind: 'sniper_pod', label: 'ФАНТОМ I', hp: modHp(0.15), maxHp: modHp(0.15), destroyed: false, hitFlash: 0, actionTimer: 3.4, sniperAim: 0, accentColor: '#C084FC' },
          { id: `${boss.id}_R`, lane: 2, kind: 'shield_gen', label: 'ПРИЗМА III', hp: modHp(0.15), maxHp: modHp(0.15), destroyed: false, hitFlash: 0, actionTimer: 4.0, sniperAim: 0, accentColor: '#38BDF8' },
        ];
        break;
      }
      case 'boss_energy_devourer':
      case 'boss_entropy_lord': {
        boss.bossInterruptThreshold = Math.max(240, Math.round(boss.maxHp * 0.08));
        boss.bossModules = [
          { id: `${boss.id}_L`, lane: 0, kind: 'wing_turret', label: 'КАТУШКА I', hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 3.2, sniperAim: 0, accentColor: '#F43F5E' },
          { id: `${boss.id}_R`, lane: 2, kind: 'wing_turret', label: 'КАТУШКА III', hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 4.0, sniperAim: 0, accentColor: '#F59E0B' },
        ];
        break;
      }
      case 'boss_titan_rammer': {
        boss.bossModules = [
          { id: `${boss.id}_L`, lane: 0, kind: 'wing_turret', label: 'ТАРАН I', hp: modHp(0.17), maxHp: modHp(0.17), destroyed: false, hitFlash: 0, actionTimer: 3.4, sniperAim: 0, accentColor: '#F97316' },
          { id: `${boss.id}_R`, lane: 2, kind: 'shield_gen', label: 'БАСТИОН III', hp: modHp(0.17), maxHp: modHp(0.17), destroyed: false, hitFlash: 0, actionTimer: 4.0, sniperAim: 0, accentColor: '#FB923C' },
        ];
        break;
      }
      case 'boss_swarm_smith': {
        boss.bossModules = [
          { id: `${boss.id}_L`, lane: 0, kind: 'hangar', label: 'ЦЕХ I', hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 4.5, sniperAim: 0, accentColor: '#84CC16' },
          { id: `${boss.id}_R`, lane: 2, kind: 'hangar', label: 'ЦЕХ III', hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 5.5, sniperAim: 0, accentColor: '#4ADE80' },
        ];
        boss.bossRegenTimer = 4.0;
        break;
      }
      case 'boss_triple_singularity':
      case 'boss_primal_source':
      case 'boss_omega_prime':
      case 'boss_beyond_absolute': {
        boss.bossVulnerableLane = 1;
        boss.bossShieldedLanes = [0, 2];
        boss.bossPatternTimer = 5.2;
        boss.bossModules = [
          { id: `${boss.id}_L`, lane: 0, kind: 'sniper_pod', label: 'ЯДРО I', hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 3.0, sniperAim: 0, accentColor: '#22D3EE' },
          { id: `${boss.id}_R`, lane: 2, kind: 'shield_gen', label: 'ЯДРО III', hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 3.6, sniperAim: 0, accentColor: '#FDE047' },
        ];
        break;
      }
      case 'boss_rift_sentinel':
      case 'boss_tachyon_titan':
      case 'boss_eclipse_monarch': {
        boss.bossVulnerableLane = 0;
        boss.bossShieldedLanes = [1, 2];
        boss.bossPatternTimer = 5.6;
        boss.bossModules = [
          { id: `${boss.id}_L`, lane: 0, kind: 'wing_turret', label: 'ПИЛОН I', hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 3.1, sniperAim: 0, accentColor: '#38BDF8' },
          { id: `${boss.id}_R`, lane: 2, kind: 'shield_gen', label: 'ЭГИДА III', hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 3.8, sniperAim: 0, accentColor: '#E879F9' },
        ];
        break;
      }
      case 'boss_quantum_hydra':
      case 'boss_astral_weaver': {
        boss.bossModules = [
          { id: `${boss.id}_L`, lane: 0, kind: 'hangar', label: 'РАЗЛОМ I', hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 4.4, sniperAim: 0, accentColor: '#A78BFA' },
          { id: `${boss.id}_R`, lane: 2, kind: 'hangar', label: 'РАЗЛОМ III', hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 5.4, sniperAim: 0, accentColor: '#2DD4BF' },
        ];
        boss.bossRegenTimer = 3.8;
        break;
      }
      case 'boss_void_empress':
      case 'boss_entropy_engine':
      case 'boss_reality_eater': {
        boss.bossInterruptThreshold = Math.max(280, Math.round(boss.maxHp * 0.08));
        boss.bossCryoLane = boss.type === 'boss_void_empress' ? 2 : null;
        boss.bossPatternTimer = 5.8;
        boss.bossModules = [
          { id: `${boss.id}_L`, lane: 0, kind: 'sniper_pod', label: 'УЗЕЛ I', hp: modHp(0.15), maxHp: modHp(0.15), destroyed: false, hitFlash: 0, actionTimer: 3.2, sniperAim: 0, accentColor: '#F472B6' },
          { id: `${boss.id}_R`, lane: 2, kind: 'wing_turret', label: 'УЗЕЛ III', hp: modHp(0.15), maxHp: modHp(0.15), destroyed: false, hitFlash: 0, actionTimer: 3.8, sniperAim: 0, accentColor: '#FB923C' },
        ];
        break;
      }
      default:
        break;
    }
  }

  private getBossTacticalHint(type: EnemyType): string {
    switch (type) {
      case 'boss_perimeter':
        return 'Страж перекрывает щитом 2 линии — бейте по открытой золотой линии!';
      case 'boss_engineer':
        return 'Уничтожьте боковые ангары на 1-й и 3-й линиях, чтобы остановить ремонт и призыв!';
      case 'boss_core':
        return 'При зарядке двойного лазера бейте по центральному ядру (линия 2), чтобы сбить выстрел!';
      case 'boss_cryo':
        return 'Уходите с замороженной линии и сбивайте ледяные осколки на соседних линиях!';
      case 'boss_architect':
        return 'Архитектор перестраивает броню каждые 8 сек — ловите золотую линию ударом «Перехвата»!';
      case 'boss_void':
        return 'На 50% прочности Владыка станет неуязвим — разбейте оба энергоузла по краям!';
      case 'boss_helios':
        return 'Гелиос поджигает линии слева направо (1→2→3) — затем бейте в остывшее ядро по центру!';
      case 'boss_omega':
        return 'Уничтожьте правый генератор щита (линия 3) и левую турель-снайпер (линия 1), чтобы пробить ядро!';
      case 'boss_vulcan':
        return 'Вулкан-Титан обрушивает удары лавы и прикрыт бронёй справа — сбивайте фланговые модули!';
      case 'boss_stormbird':
        return 'Буревестник меняет открытую грань и держит 2 пилона — бейте по золотой линии!';
      case 'boss_matriarch':
        return 'Призрачный Матриарх плодит невидимок из коконов — сносите 1-ю и 3-ю линии в первую очередь!';
      case 'boss_corrosion_hydra':
        return 'Уничтожьте обе пасти Гидры, чтобы остановить её регенерацию и кислотные сбросы!';
      case 'boss_magnet_colossus':
        return 'Магнитный Колосс замедляет линию поля — смените линию и снимите правый щит!';
      case 'boss_arsenal':
        return 'Сбивайте летящие ракеты Арсенала-0 и уничтожьте боковые орудийные башни!';
      case 'boss_chronos_x':
        return 'Когда Хронос начнёт «ОТКАТ ВРЕМЕНИ», бейте по центру (линия 2), чтобы сорвать лечение!';
      case 'boss_megaconveyor':
        return 'Перекройте оба сборочных конвейера на флангах, иначе орда задавит числом!';
      case 'boss_stardevourer':
        return 'При 50% ОЗ Пожиратель откроет узлы — уничтожьте их, чтобы вернуть уязвимость ядра!';
      case 'boss_nexus_abs':
        return 'Финал Акта I! Абсолютный Нексус имеет 3 фазы — сносите модули и ловите золотую линию!';
      case 'boss_ice_leviathan':
        return 'Ледяной Левиафан замораживает линию и мечет осколки — уходите на свободные фланги!';
      case 'boss_phantom_dreadnought':
        return 'Фантомный Дредноут постоянно смещает уязвимую точку — используйте «Перехват»!';
      case 'boss_energy_devourer':
        return 'Срывайте перезарядку Пожирателя Энергии по центру и уничтожайте его катушки!';
      case 'boss_mirror_emperor':
        return 'Зеркальный Император отражает удары по закрытым линиям — цельтесь в золотой просвет!';
      case 'boss_titan_rammer':
        return 'Титан-Таран защищён тяжёлой бронёй справа — снесите правый щит и фланговый таран!';
      case 'boss_swarm_smith':
        return 'Уничтожьте оба сборочных цеха Кузнеца Роя на 1-й и 3-й линиях!';
      case 'boss_triple_singularity':
        return 'Тройная Сингулярность вращает 3 ядра — сносите фланги и ловите открытую линию!';
      case 'boss_entropy_lord':
        return 'Повелитель Энтропии бьёт двойным лучом — сбивайте каст по центру!';
      case 'boss_high_inquisitor':
        return 'Верховный Инквизитор меняет броню — бейте «Перехватом» по уязвимому сектору!';
      case 'boss_primal_source':
        return 'Первоисток Роя! Уничтожьте фланговые ядра и используйте все 3 линии в 3 фазах боя!';
      case 'boss_rift_sentinel':
        return 'Страж Предела переключает барьеры — снимайте правую Эгиду и ловите золотую линию!';
      case 'boss_quantum_hydra':
        return 'Квантовая Гидра плодит фантомов из двух разломов — закройте фланги 1 и 3!';
      case 'boss_void_empress':
        return 'Императрица Пустоты замораживает линию и заряжает луч — срывайте каст по центру!';
      case 'boss_tachyon_titan':
        return 'Тахион-Титан разгоняет темп — используйте «Перехват» по уязвимому сектору!';
      case 'boss_astral_weaver':
        return 'Астральный Ткач восстанавливает броню — уничтожьте оба фланговых узла!';
      case 'boss_entropy_engine':
        return 'Двигатель Энтропии перегружает центр — сбивайте каст и сносите катушки!';
      case 'boss_eclipse_monarch':
        return 'Монарх Затмения прикрыт теневым щитом — бейте по золотой линии и правому генератору!';
      case 'boss_omega_prime':
        return 'Омега-Прайм комбинирует щит и снайперский пилон — разбейте оба ядра!';
      case 'boss_reality_eater':
        return 'Пожиратель Реальности дестабилизирует линии — срывайте заряд по центру!';
      case 'boss_beyond_absolute':
        return 'ФИНАЛ АКТА III! Абсолют За Пределом сражается в 3 фазах — задействуйте квантовые навыки!';
      default:
        return this.mission.bossIntroLine || 'Обнаружен босс сектора! Используйте все три линии!';
    }
  }

  private spawnFieldObject(kind: FieldObjectKind) {
    const occupiedLanes = new Set(this.fieldObjects.map((o) => o.lane));
    const freeLanes = ([0, 1, 2] as const).filter((l) => !occupiedLanes.has(l));
    const lane =
      freeLanes.length > 0
        ? freeLanes[Math.floor(Math.random() * freeLanes.length)]
        : (Math.floor(Math.random() * 3) as 0 | 1 | 2);

    const baseHp =
      kind === 'emp_cell' || kind === 'emp_mine' || kind === 'plasma_barrel'
        ? 38
        : kind === 'repair_pod' || kind === 'repair_container'
          ? 44
          : kind === 'gold_safe'
            ? 68
            : 48;
    const rawHp = this.mission.isEndless
      ? baseHp + this.sector.id * 14 + this.currentWaveIdx * 10
      : this.mission.sectorId >= 9
        ? baseHp * Math.max(1, getExpansionEnemyHpScale(this.mission.sectorId) * 0.45)
        : baseHp + this.mission.sectorId * 16;
    const hp = kind === 'crystal' ? Math.round(rawHp * 0.7) : Math.round(rawHp);
    const fo: FieldObjectEntity = {
      id: this.entityCounter++,
      kind,
      lane,
      x: LANE_CENTERS[lane],
      y: 230 + Math.random() * 210,
      hp,
      maxHp: hp,
      hitFlash: 0,
      pulsePhase: Math.random() * Math.PI * 2,
    };
    this.fieldObjects.push(fo);

    if (!this.seenIntelIds.has(kind)) {
      const color =
        kind === 'emp_cell' || kind === 'overclock_beacon'
          ? '#F59E0B'
          : kind === 'repair_pod' || kind === 'repair_container'
            ? '#34D399'
            : kind === 'plasma_barrel'
              ? '#FB923C'
              : kind === 'data_capsule' || kind === 'grav_anchor'
                ? '#A78BFA'
                : kind === 'gold_safe'
                  ? '#FACC15'
                  : '#22D3EE';
      this.triggerDiscovery(
        { id: kind, category: 'item', itemKind: kind },
        fo.x,
        fo.y,
        28,
        color
      );
    }
  }

  private triggerDiscovery(
    event: DiscoveryEvent,
    x: number,
    y: number,
    radius: number,
    color: string
  ) {
    if (this.seenIntelIds.has(event.id)) return;
    this.seenIntelIds.add(event.id);
    this.awaitingDiscovery = true;
    this.discoveryHighlights.push({ x, y, radius, color });
    this.syncMusic();
    this.callbacks.onDiscovery(event);
  }

  private update(dt: number, realDt: number) {
    this.frameBudget.recordFrame(realDt);
    this.elapsedTime += dt;
    this.waveElapsed += dt;

    if (this.timeRemaining !== null) {
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
      if (this.timeRemaining <= 0 && !this.ended) {
        this.finishMission(false);
        return;
      }
    }

    this.updateLocationModifier(dt);

    const cdRate =
      (this.ionStormActive ? 2.0 : 1.0) *
      (this.prismOverclockActive ? 1.5 : 1.0) *
      (this.chronoRiftActive ? 1.8 : 1.0) *
      (this.magneticPulseActive ? 0.8 : 1.0) *
      (this.sector.modifierType === 'act3_tachyon_surge' ? 1.25 : 1.0) *
      (this.sector.modifierType === 'act3_beyond_horizon' ? 1.3 : 1.0);
    for (const key of Object.keys(this.skillCooldowns) as SkillId[]) {
      if ((this.skillCooldowns[key] || 0) > 0) {
        this.skillCooldowns[key] = Math.max(0, (this.skillCooldowns[key] || 0) - dt * cdRate);
      }
    }

    // Quantum Aegis Protocol lightning retaliation
    if (this.aegisProtocolTimer > 0) {
      this.aegisProtocolTimer = Math.max(0, this.aegisProtocolTimer - dt);
      this.aegisBoltTimer -= dt;
      if (this.aegisBoltTimer <= 0 && this.enemies.length > 0) {
        this.aegisBoltTimer = 0.72;
        const targets = [...this.enemies]
          .filter((e) => e.y > 20)
          .sort((a, b) => b.y - a.y)
          .slice(0, 3);
        const boltDmg = Math.round((48 + this.tacticalDamageLv * 10) * this.getSkillPowerMultiplier());
        for (const t of targets) {
          this.effects.push({
            kind: 'lightning_arc',
            timer: 0,
            duration: 0.22,
            points: [
              { x: WORLD_W / 2, y: BASTION_Y - 12 },
              { x: t.x, y: t.y },
            ],
            color: '#2DD4BF',
          });
          this.damageEnemy(t, boltDmg, true, true, false, t.lane, 1);
        }
      }
    }

    if (this.stasisTimer > 0) {
      this.stasisTimer = Math.max(0, this.stasisTimer - dt);
      this.stasisStrikeTimer -= dt;
      if (this.stasisStrikeTimer <= 0) {
        this.stasisStrikeTimer = 0.65;
        this.triggerStasisStrike();
      }
    }
    if (this.bastionShield > 0) {
      this.bastionShieldTimer = Math.max(0, this.bastionShieldTimer - dt);
      if (this.bastionShieldTimer <= 0) {
        this.bastionShield = 0;
      }
    }
    if (this.overdriveActiveTimer > 0)
      this.overdriveActiveTimer = Math.max(0, this.overdriveActiveTimer - dt);
    if (this.coreOverchargeTimer > 0) {
      this.coreOverchargeTimer = Math.max(0, this.coreOverchargeTimer - dt);
    }
    if (this.droneTimer > 0) {
      this.updateInterceptorDrone(dt);
    } else {
      this.droneTargetPos = null;
    }

    // 2.0 Buff & Summon Timers
    if (this.timeLoopTimer > 0) this.timeLoopTimer = Math.max(0, this.timeLoopTimer - dt);
    if (this.reflectiveDomeTimer > 0)
      this.reflectiveDomeTimer = Math.max(0, this.reflectiveDomeTimer - dt);
    if (this.energyAbsorptionTimer > 0)
      this.energyAbsorptionTimer = Math.max(0, this.energyAbsorptionTimer - dt);
    if (this.indestructibilityTimer > 0)
      this.indestructibilityTimer = Math.max(0, this.indestructibilityTimer - dt);
    if (this.twinBarrelTimer > 0) this.twinBarrelTimer = Math.max(0, this.twinBarrelTimer - dt);
    if (this.headhunterTimer > 0) this.headhunterTimer = Math.max(0, this.headhunterTimer - dt);
    if (this.chainResonanceTimer > 0)
      this.chainResonanceTimer = Math.max(0, this.chainResonanceTimer - dt);
    if (this.instantInterceptTimer > 0) {
      this.instantInterceptTimer = Math.max(0, this.instantInterceptTimer - dt);
      this.interceptCooldown = 0;
    }
    if (this.reactorOverdriveTimer > 0)
      this.reactorOverdriveTimer = Math.max(0, this.reactorOverdriveTimer - dt);
    if (this.goldImpulseTimer > 0) this.goldImpulseTimer = Math.max(0, this.goldImpulseTimer - dt);
    if (this.beaconOverclockTimer > 0)
      this.beaconOverclockTimer = Math.max(0, this.beaconOverclockTimer - dt);

    // Acid pools DoT + armor melt
    for (let i = this.acidPools.length - 1; i >= 0; i--) {
      const pool = this.acidPools[i];
      pool.timer -= dt;
      if (pool.timer <= 0) {
        this.acidPools.splice(i, 1);
        continue;
      }
      pool.tickTimer -= dt;
      if (pool.tickTimer <= 0) {
        pool.tickTimer = 0.45;
        for (const e of [...this.enemies]) {
          if (
            (e.isBoss && e.y > 10) ||
            (e.lane === pool.lane && Math.hypot(e.x - pool.x, e.y - pool.y) <= pool.radius)
          ) {
            e.acidMeltTimer = Math.max(e.acidMeltTimer, 2.2);
            this.damageEnemy(e, pool.dmg, true, false, false, pool.lane, 0.5);
          }
        }
      }
    }

    // Magnetic trap pull & shock
    if (this.magneticTrapTimer > 0) {
      this.magneticTrapTimer = Math.max(0, this.magneticTrapTimer - dt);
      this.magneticTrapTick -= dt;
      if (this.magneticTrapTick <= 0) {
        this.magneticTrapTick = 0.6;
        const trapDmg = Math.round(22 * this.getSkillPowerMultiplier());
        for (const e of [...this.enemies]) {
          if (!e.isBoss && e.y > 40) {
            e.slowTimer = Math.max(e.slowTimer, 1.0);
            e.y = Math.max(40, e.y + (290 - e.y) * 0.14);
            this.damageEnemy(e, trapDmg, true, false, false, e.lane);
          }
        }
      }
    }

    // Temporary Sentry Turrets
    for (let i = this.tempTurrets.length - 1; i >= 0; i--) {
      const st = this.tempTurrets[i];
      st.timer -= dt;
      if (st.timer <= 0) {
        this.tempTurrets.splice(i, 1);
        continue;
      }
      st.fireTimer -= dt;
      if (st.fireTimer <= 0) {
        if (this.tryFireTurret(st.lane, st.dmgMult, '#2DD4BF')) {
          st.fireTimer = 0.42;
        } else {
          st.fireTimer = 0.1;
        }
      }
    }

    // Micro Drone Swarm
    for (let i = this.microDrones.length - 1; i >= 0; i--) {
      const md = this.microDrones[i];
      md.timer -= dt;
      if (md.timer <= 0) {
        this.microDrones.splice(i, 1);
        continue;
      }
      md.angle += dt * 3.6;
      md.x = this.heroX + Math.cos(md.angle) * 32;
      md.y = HERO_Y - 36 + Math.sin(md.angle * 1.4) * 10;
      md.fireTimer -= dt;
      if (md.fireTimer <= 0) {
        const target = this.enemies
          .filter((e) => e.y > 10)
          .sort((a, b) => b.y - a.y)[0];
        if (target) {
          md.fireTimer = 0.45;
          const dx = target.x - md.x;
          const dy = target.y - md.y;
          const d = Math.hypot(dx, dy) || 1;
          this.projectiles.push({
            id: this.entityCounter++,
            x: md.x,
            y: md.y,
            vx: (dx / d) * 620,
            vy: (dy / d) * 620,
            damage: Math.max(4, Math.round(this.getHeroBaseDamage() * 0.42)),
            isCrit: false,
            isIntercept: false,
            targetId: target.id,
            targetKind: 'enemy',
            lane: target.lane,
            isRicochet: true,
            ricochetsLeft: 0,
            chainLightningStacks: 0,
            pierceLeft: 1,
            splashRadius: 0,
            splashMult: 0,
            weaponArcProc: false,
            armorPierce: 0.2,
            hitIds: new Set(),
            color: '#7DD3FC',
            fromTurret: true,
            fromOverdrive: false,
          });
        } else {
          md.fireTimer = 0.12;
        }
      }
    }

    // Laser Satellite sweep
    if (this.laserSatelliteTimer > 0) {
      this.laserSatelliteTimer = Math.max(0, this.laserSatelliteTimer - dt);
      this.laserSatelliteFireTimer -= dt;
      if (this.laserSatelliteFireTimer <= 0) {
        this.laserSatelliteFireTimer = 0.38;
        const lane = this.laserSatelliteLane;
        this.laserSatelliteLane = ((lane + 1) % 3) as 0 | 1 | 2;
        this.effects.push({
          kind: 'laser_sat',
          timer: 0,
          duration: 0.25,
          lane,
          color: '#FDE047',
        });
        for (const e of [...this.enemies]) {
          if (e.isBoss || e.lane === lane) {
            this.damageEnemy(e, this.laserSatelliteDmg, true, false, false, lane, 0.4);
          }
        }
      }
    }

    // Auto Repair Drone
    if (this.repairDroneTimer > 0) {
      this.repairDroneTimer = Math.max(0, this.repairDroneTimer - dt);
      this.repairDroneTickTimer -= dt;
      if (this.repairDroneTickTimer <= 0) {
        this.repairDroneTickTimer = 1.0;
        const heal = this.repairDroneAmt;
        this.bastionHp = Math.min(this.bastionMaxHp, this.bastionHp + heal);
        if (this.isBaseSiege && this.baseWallMaxHp > 0) {
          this.baseWallHp = Math.min(this.baseWallMaxHp, this.baseWallHp + Math.round(heal * 1.4));
        }
        this.spawnBurst(WORLD_W / 2, BASTION_Y - 12, '#34D399', 6);
        this.spawnFloatingText(WORLD_W / 2, BASTION_Y - 24, `+${heal} РЕМДРОН`, '#34D399', 0.85);
      }
    }

    // Base Siege Citadel Perimeter Turrets
    if (this.isBaseSiege && this.baseTurrets.length > 0 && !this.solarFlareActive) {
      const turretStats = getBaseTurretStats(this.progress);
      const boostMult = 1 + this.tacticalTurretBoostLv * 0.25;
      for (const bt of this.baseTurrets) {
        bt.timer -= dt;
        if (bt.timer <= 0) {
          const laneEnemy = this.enemies
            .filter((e) => !e.isBoss && e.lane === bt.lane && e.y > 0)
            .sort((a, b) => b.y - a.y)[0];
          const activeBoss = !laneEnemy ? this.enemies.find((e) => e.isBoss && e.y > 10) : undefined;
          if (laneEnemy || activeBoss) {
            bt.timer = 1 / turretStats.fireRate;
            this.projectiles.push({
              id: this.entityCounter++,
              x: bt.x,
              y: bt.y - 10,
              vx: 0,
              vy: -640,
              damage: Math.round(turretStats.damage * boostMult),
              isCrit: false,
              isIntercept: false,
              targetId: laneEnemy ? laneEnemy.id : activeBoss!.id,
              targetKind: 'enemy',
              lane: bt.lane,
              isRicochet: false,
              ricochetsLeft: 0,
              chainLightningStacks: 0,
              pierceLeft: 1,
              splashRadius: 0,
              splashMult: 0,
              weaponArcProc: false,
              armorPierce: 0.2,
              hitIds: new Set(),
              color: '#38BDF8',
              fromTurret: true,
              fromOverdrive: false,
            });
          } else {
            bt.timer = 0.14;
          }
        }
      }
    }

    if (this.bastionHitFlash > 0) this.bastionHitFlash = Math.max(0, this.bastionHitFlash - dt);
    if (this.interceptCooldown > 0) {
      this.interceptCooldown = Math.max(0, this.interceptCooldown - dt);
    }
    if (this.interceptActiveTimer > 0) {
      this.interceptActiveTimer = Math.max(0, this.interceptActiveTimer - dt);
    }

    // Paced onboarding tips in Mission 1-1 during the first 15 seconds
    if (this.mission.id === '1-1') {
      if (this.tutorialStep === 0 && this.elapsedTime >= 0.9) {
        this.tutorialStep = 1;
        this.callbacks.onIskraMessage('Тапайте по линиям, чтобы менять цель', 'calm');
      } else if (this.tutorialStep === 1 && this.elapsedTime >= 6.0) {
        this.tutorialStep = 2;
        this.callbacks.onIskraMessage('Разбивайте кристаллы для бонусов', 'calm');
      } else if (this.tutorialStep === 2 && this.elapsedTime >= 11.5) {
        this.tutorialStep = 3;
        this.callbacks.onIskraMessage('Используйте навыки против щитов и групп', 'calm');
      }
    }

    if (this.heroMoveElapsed < this.heroMoveDuration) {
      this.heroMoveElapsed = Math.min(this.heroMoveDuration, this.heroMoveElapsed + realDt);
      const t = this.heroMoveElapsed / this.heroMoveDuration;
      const ease = 1 - Math.pow(1 - t, 3);
      this.heroX = this.heroMoveStartX + (this.heroMoveTargetX - this.heroMoveStartX) * ease;
    } else {
      this.heroX = LANE_CENTERS[this.activeLane];
    }
    this.heroRecoil = Math.max(0, this.heroRecoil - dt * 28);

    while (this.spawnQueue.length > 0 && this.spawnQueue[0].time <= this.waveElapsed) {
      const next = this.spawnQueue.shift()!;
      this.spawnEnemy(next.type, next.lane, next.elite);
    }

    while (this.fieldSpawnQueue.length > 0 && this.fieldSpawnQueue[0].time <= this.waveElapsed) {
      const next = this.fieldSpawnQueue.shift()!;
      this.spawnFieldObject(next.kind);
    }

    // Never softlock crystal collection mission
    if (
      this.mission.objectiveType === 'collect_crystals' &&
      this.crystalsDestroyed < this.mission.targetCount &&
      !this.fieldObjects.some((f) => f.kind === 'crystal') &&
      !this.fieldSpawnQueue.some((f) => f.kind === 'crystal') &&
      this.spawnQueue.length === 0
    ) {
      this.spawnFieldObject('crystal');
      if (this.enemies.length === 0) {
        this.spawnEnemy('scout', Math.floor(Math.random() * 3) as 0 | 1 | 2, false);
      }
    }

    // Hero auto-firing (strictly along activeLane)
    this.heroFireTimer -= dt;
    if (this.heroFireTimer <= 0) {
      const fired = this.tryFireHero();
      if (fired) {
        this.heroWaitingForTarget = false;
        this.heroFireTimer = 1 / this.getHeroFireRate();
      } else {
        this.heroWaitingForTarget = true;
        this.heroFireTimer = 0.04;
      }
    }

    // Auto-turrets (temporarily jammed during Sector VII Solar Flare or Sapper AoE blast)
    for (let i = 0; i < this.turretLanes.length; i++) {
      if (this.turretStunTimers[i] > 0) {
        this.turretStunTimers[i] = Math.max(0, this.turretStunTimers[i] - dt);
        continue;
      }
      if (!this.solarFlareActive) {
        this.turretTimers[i] -= dt;
        if (this.turretTimers[i] <= 0) {
          if (this.tryFireTurret(this.turretLanes[i])) {
            this.turretTimers[i] = 0.7;
          } else {
            this.turretTimers[i] = 0.12;
          }
        }
      }
    }

    // Solar flare periodic burn across all enemies
    if (this.solarFlareActive) {
      this.solarBurnTimer -= dt;
      if (this.solarBurnTimer <= 0) {
        this.solarBurnTimer = 0.8;
        const burnDmg = Math.round(14 + this.sector.id * 4);
        for (const e of [...this.enemies]) {
          if (e.y > 0) {
            this.damageEnemy(e, burnDmg, true, false);
            this.spawnBurst(e.x, e.y, '#FB923C', 3);
          }
        }
      }
    }

    // Nanite swarm periodic enemy regeneration (3% max HP per second for regular units, 1% for bosses)
    if (this.naniteSwarmActive) {
      this.naniteHealTimer -= dt;
      if (this.naniteHealTimer <= 0) {
        this.naniteHealTimer = 1.0;
        for (const e of this.enemies) {
          if (e.y > 0 && e.hp < e.maxHp) {
            const healAmt = Math.max(1, Math.round(e.maxHp * (e.isBoss ? 0.01 : 0.03)));
            e.hp = Math.min(e.maxHp, e.hp + healAmt);
            this.spawnBurst(e.x, e.y, '#4ADE80', 2);
          }
        }
      }
    }

    for (const fo of this.fieldObjects) {
      fo.pulsePhase += dt * 3.4;
      fo.hitFlash = Math.max(0, fo.hitFlash - dt);
    }

    this.updateEnemies(dt);
    if (this.ended) return;

    this.updateEnemyBolts(dt);
    if (this.ended) return;

    this.updateProjectiles(dt);
    this.updateEffects(dt);

    for (const node of this.ambientNodes) {
      node.y += node.speed * dt;
      if (node.y > WORLD_H + 6) {
        node.y = -6;
        node.x = Math.random() * WORLD_W;
      }
    }

    if (this.shakeIntensity > 0) {
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 26);
      this.shakeX = (Math.random() * 2 - 1) * this.shakeIntensity;
      this.shakeY = (Math.random() * 2 - 1) * this.shakeIntensity;
    } else {
      this.shakeX = 0;
      this.shakeY = 0;
    }

    this.checkProgression(dt);

    this.hudSyncAccum += dt;
    if (this.hudSyncAccum >= 0.07) {
      this.hudSyncAccum = 0;
      this.emitHud();
    }
  }

  private updateLocationModifier(dt: number) {
    const mod = this.sector.modifierType;
    if (mod === 'ion_storm') {
      this.modifierCycleTimer -= dt;
      if (this.modifierCycleTimer <= 0) {
        if (this.ionStormActive) {
          this.ionStormActive = false;
          this.modifierCycleTimer = 15;
        } else {
          this.ionStormActive = true;
          this.modifierCycleTimer = 5;
          this.callbacks.onIskraMessage('Ионная буря! Перезарядка навыков ×2, враги ускорены.', 'calm');
        }
      }
    } else if (mod === 'overheat' || mod === 'cryo_storm' || mod === 'polarity_shift' || mod === 'conveyor') {
      this.specialLaneTimer -= dt;
      if (this.specialLaneTimer <= 0) {
        const candidates = ([0, 1, 2] as const).filter((l) => l !== this.specialLane);
        this.specialLane = candidates[Math.floor(Math.random() * candidates.length)];
        this.specialLaneTimer = mod === 'overheat' ? 10 : mod === 'conveyor' ? 12 : 9;
      }
    } else if (mod === 'lava_eruptions') {
      this.lavaWarnTimer -= dt;
      if (this.lavaWarnTimer <= 0) {
        const lavaLane = this.specialLane ?? 1;
        this.effects.push({ kind: 'boss_slam', timer: 0, duration: 0.45, lane: lavaLane, color: '#F97316' });
        this.triggerShake(5);
        for (const e of [...this.enemies]) {
          if (!e.isBoss && e.lane === lavaLane) {
            this.damageEnemy(e, Math.round(45 + this.sector.id * 12), true, false, false, lavaLane);
          }
        }
        if (this.activeLane === lavaLane) {
          this.damageBastion(Math.round(8 + this.sector.id));
        }
        const candidates = ([0, 1, 2] as const).filter((l) => l !== lavaLane);
        this.specialLane = candidates[Math.floor(Math.random() * candidates.length)];
        this.lavaWarnTimer = 8.5;
        this.specialLaneTimer = 8.5;
      }
    } else if (mod === 'corrosion') {
      this.corrosionTickTimer -= dt;
      if (this.corrosionTickTimer <= 0) {
        this.corrosionTickTimer = 2.0;
        const dmg = Math.max(1, Math.round(this.bastionMaxHp * 0.012));
        if (this.bastionShield > 0) {
          this.bastionShield = Math.max(0, this.bastionShield - dmg);
        } else if (this.bastionHp > Math.round(this.bastionMaxHp * 0.2)) {
          this.bastionHp = Math.max(1, this.bastionHp - dmg);
        }
      }
    } else if (mod === 'minefield') {
      this.modHazardTimer -= dt;
      if (this.modHazardTimer <= 0) {
        this.modHazardTimer = 9.0;
        if (this.fieldObjects.length < 4) {
          this.spawnFieldObject(Math.random() < 0.6 ? 'emp_mine' : 'plasma_barrel');
        }
      }
    } else if (mod === 'meteor_shower') {
      this.modHazardTimer -= dt;
      if (this.modHazardTimer <= 0) {
        this.modHazardTimer = 6.5;
        const lane = Math.floor(Math.random() * 3) as 0 | 1 | 2;
        const my = 160 + Math.random() * 240;
        const mx = LANE_CENTERS[lane];
        this.effects.push({ kind: 'meteor_strike', timer: 0, duration: 0.45, x: mx, y: my, color: '#FB923C' });
        this.spawnBurst(mx, my, '#FB923C', 14);
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - mx, e.y - my) < 120) {
            this.damageEnemy(e, Math.round(70 + this.sector.id * 15), true, true, false, e.lane);
          }
        }
      }
    } else if (mod === 'singularity_flux') {
      this.modifierCycleTimer -= dt;
      if (this.modifierCycleTimer <= 0) {
        this.fluxSurgeActive = !this.fluxSurgeActive;
        this.modifierCycleTimer = this.fluxSurgeActive ? 5.5 : 8.5;
        if (this.fluxSurgeActive) {
          this.triggerGravityShift();
        }
      }
    } else if (mod === 'gravity_shift') {
      this.modifierCycleTimer -= dt;
      if (this.modifierCycleTimer <= 0) {
        if (this.gravityBuffActive) {
          this.gravityBuffActive = false;
          this.modifierCycleTimer = 9;
        } else {
          this.gravityBuffActive = true;
          this.modifierCycleTimer = 5;
          this.triggerGravityShift();
        }
      }
    } else if (mod === 'time_anomaly') {
      this.modifierCycleTimer -= dt;
      if (this.modifierCycleTimer <= 0) {
        if (this.timeAnomalyActive) {
          this.timeAnomalyActive = false;
          this.modifierCycleTimer = 12;
        } else {
          this.timeAnomalyActive = true;
          this.modifierCycleTimer = 6;
          soundEngine.gravityShift();
          this.callbacks.onIskraMessage('Аномалия времени! Враги +20%, но золото +25% и Овердрайв ×2!', 'calm');
        }
      }
    } else if (mod === 'solar_flare') {
      this.modifierCycleTimer -= dt;
      if (this.modifierCycleTimer <= 0) {
        if (this.solarFlareActive) {
          this.solarFlareActive = false;
          this.modifierCycleTimer = 11;
        } else {
          this.solarFlareActive = true;
          this.solarBurnTimer = 0.35;
          this.modifierCycleTimer = 5;
          soundEngine.gravityShift();
          this.callbacks.onIskraMessage(
            'Солнечная вспышка! Враги горят, но турели заглушены и заряд Овердрайва снижен.',
            'alert'
          );
        }
      }
    } else if (mod === 'quantum_resonance') {
      this.modifierCycleTimer -= dt;
      if (this.modifierCycleTimer <= 0) {
        if (this.quantumResonanceActive) {
          this.quantumResonanceActive = false;
          this.modifierCycleTimer = 9;
        } else {
          this.quantumResonanceActive = true;
          this.modifierCycleTimer = 6;
          soundEngine.gravityShift();
          this.callbacks.onIskraMessage(
            'Квантовый резонанс! +1 рикошет и +25% крита, но враги ускорены на 15%!',
            'calm'
          );
        }
      }
    } else if (mod === 'prism_overclock') {
      this.modifierCycleTimer -= dt;
      if (this.modifierCycleTimer <= 0) {
        if (this.prismOverclockActive) {
          this.prismOverclockActive = false;
          this.modifierCycleTimer = 8;
        } else {
          this.prismOverclockActive = true;
          this.modifierCycleTimer = 6;
          soundEngine.gravityShift();
          this.callbacks.onIskraMessage(
            'Призматический разгон! Темп стрельбы +35% и откат ×1.5, но враги +20%!',
            'calm'
          );
        }
      }
    } else if (mod === 'singularity_surge') {
      this.modifierCycleTimer -= dt;
      if (this.modifierCycleTimer <= 0) {
        if (this.singularitySurgeActive) {
          this.singularitySurgeActive = false;
          this.modifierCycleTimer = 9;
        } else {
          this.singularitySurgeActive = true;
          this.modifierCycleTimer = 6;
          soundEngine.gravityShift();
          this.callbacks.onIskraMessage(
            'Импульс сингулярности! Урон +30% и заряд Овердрайва ×1.8, но враги ускорены на 15%!',
            'calm'
          );
        }
      }
    } else if (mod === 'magnetic_pulse') {
      this.modifierCycleTimer -= dt;
      if (this.modifierCycleTimer <= 0) {
        if (this.magneticPulseActive) {
          this.magneticPulseActive = false;
          this.modifierCycleTimer = 8;
        } else {
          this.magneticPulseActive = true;
          this.modifierCycleTimer = 6;
          soundEngine.gravityShift();
          this.callbacks.onIskraMessage(
            'Магнитный импульс! Враги замедлены на 15% и крит +30%, но откат навыков −20%!',
            'calm'
          );
        }
      }
    } else if (mod === 'nanite_swarm') {
      this.modifierCycleTimer -= dt;
      if (this.modifierCycleTimer <= 0) {
        if (this.naniteSwarmActive) {
          this.naniteSwarmActive = false;
          this.modifierCycleTimer = 9;
        } else {
          this.naniteSwarmActive = true;
          this.naniteHealTimer = 0.7;
          this.modifierCycleTimer = 6;
          soundEngine.gravityShift();
          this.callbacks.onIskraMessage(
            'Рой нанитов! Навыки +55% и золото +25%, но враги медленно регенерируют!',
            'alert'
          );
        }
      }
    } else if (mod === 'crimson_overdrive') {
      this.modifierCycleTimer -= dt;
      if (this.modifierCycleTimer <= 0) {
        if (this.crimsonOverdriveActive) {
          this.crimsonOverdriveActive = false;
          this.modifierCycleTimer = 8;
        } else {
          this.crimsonOverdriveActive = true;
          this.modifierCycleTimer = 6;
          soundEngine.gravityShift();
          this.callbacks.onIskraMessage(
            'Багровый форсаж! Урон +40% и +1 рикошет, но враги быстрее (+22%) и опаснее (+15%)!',
            'alert'
          );
        }
      }
    } else if (mod === 'chrono_rift') {
      this.modifierCycleTimer -= dt;
      if (this.modifierCycleTimer <= 0) {
        if (this.chronoRiftActive) {
          this.chronoRiftActive = false;
          this.modifierCycleTimer = 9;
        } else {
          this.chronoRiftActive = true;
          this.modifierCycleTimer = 6;
          soundEngine.gravityShift();
          this.callbacks.onIskraMessage(
            'Хроно-разлом! Темп стрельбы +40% и откат навыков ×1.8, но враги ускорены на 25%!',
            'calm'
          );
        }
      }
    } else if (mod === 'eternity_collapse') {
      this.modifierCycleTimer -= dt;
      if (this.modifierCycleTimer <= 0) {
        if (this.eternityCollapseActive) {
          this.eternityCollapseActive = false;
          this.modifierCycleTimer = 9;
        } else {
          this.eternityCollapseActive = true;
          this.modifierCycleTimer = 6;
          soundEngine.gravityShift();
          this.callbacks.onIskraMessage(
            'Коллапс Вечности! Урон +35%, темп +25% и Овердрайв ×2, но враги ускорены на 20%!',
            'alert'
          );
        }
      }
    } else if (
      mod === 'act2_cryo_corona' ||
      mod === 'act2_inquisition' ||
      mod === 'act2_shadow_labyrinth'
    ) {
      this.specialLaneTimer -= dt;
      if (this.specialLaneTimer <= 0) {
        if (this.specialLane !== null) {
          this.specialLane = null;
          this.specialLaneTimer = mod === 'act2_cryo_corona' ? 9.5 : 7.0;
        } else {
          this.specialLane = Math.floor(Math.random() * 3) as 0 | 1 | 2;
          this.specialLaneTimer = mod === 'act2_cryo_corona' ? 4.5 : 5.0;
        }
      }
    } else if (mod === 'act2_fleet_wreckage' || mod === 'act2_swarm_bastion') {
      this.modifierCycleTimer -= dt;
      if (this.modifierCycleTimer <= 0) {
        this.modifierCycleTimer = 14;
        if (this.fieldObjects.length < 4) {
          const kind: FieldObjectKind =
            mod === 'act2_fleet_wreckage'
              ? Math.random() < 0.55
                ? 'data_capsule'
                : 'repair_container'
              : Math.random() < 0.55
                ? 'emp_mine'
                : 'repair_container';
          this.spawnFieldObject(kind);
        }
      }
    } else if (mod === 'act2_plasma_storm' || mod === 'act2_supernova' || mod === 'act2_sun_shard') {
      this.modifierCycleTimer -= dt;
      if (this.modifierCycleTimer <= 0) {
        if (this.act2BurstActive) {
          this.act2BurstActive = false;
          this.modifierCycleTimer = mod === 'act2_supernova' ? 11 : 9.5;
        } else {
          this.act2BurstActive = true;
          this.modifierCycleTimer = 3.5;
          const blastDmg = Math.round(90 + this.sector.id * 22);
          for (const e of [...this.enemies]) {
            if (e.y > 0) this.damageEnemy(e, blastDmg, true, false, false, e.lane);
          }
          if (mod === 'act2_supernova' && this.turretLanes.length > 0) {
            this.turretStunTimers[0] = Math.max(this.turretStunTimers[0] || 0, 2.2);
          }
          soundEngine.empBlast();
        }
      }
    } else if (mod === 'act2_acid_belt') {
      this.modifierCycleTimer -= dt;
      if (this.modifierCycleTimer <= 0) {
        this.modifierCycleTimer = 15;
        if (this.enemies.length < 34) {
          const lane = Math.floor(Math.random() * 3) as 0 | 1 | 2;
          this.spawnMinionAt(Math.random() < 0.5 ? 'parasite' : 'volatile', lane, 22);
        }
      }
    } else if (
      mod === 'act2_mirror_prism' ||
      mod === 'act2_resonance_tunnel' ||
      mod === 'act2_gravity_pit' ||
      mod === 'act2_quantum_seam' ||
      mod === 'act2_architect_gate'
    ) {
      this.modifierCycleTimer -= dt;
      if (this.modifierCycleTimer <= 0) {
        this.act2BurstActive = !this.act2BurstActive;
        this.modifierCycleTimer = this.act2BurstActive ? 5.0 : 8.0;
        if (this.act2BurstActive && mod === 'act2_gravity_pit') {
          soundEngine.gravityShift();
          for (const e of this.enemies) {
            if (!e.isBoss && e.y > 40 && e.lane !== 1) {
              e.lane = 1;
              e.x = LANE_CENTERS[1];
            }
          }
        }
      }
    } else if (mod.startsWith('act3_')) {
      if (mod === 'act3_quantum_drift' || mod === 'act3_eclipse_corona') {
        this.specialLaneTimer -= dt;
        if (this.specialLaneTimer <= 0) {
          const candidates = ([0, 1, 2] as const).filter((l) => l !== this.specialLane);
          this.specialLane = candidates[Math.floor(Math.random() * candidates.length)];
          this.specialLaneTimer = 8.0;
        }
      }
      this.modifierCycleTimer -= dt;
      if (this.modifierCycleTimer <= 0) {
        this.act3SurgeActive = !this.act3SurgeActive;
        this.modifierCycleTimer = this.act3SurgeActive ? 5.5 : 8.5;
        if (this.act3SurgeActive && mod === 'act3_reality_fracture') {
          soundEngine.gravityShift();
          this.triggerGravityShift();
        } else if (this.act3SurgeActive && mod === 'act3_entropy_cascade') {
          const surgeDmg = Math.round(140 + this.sector.id * 24);
          for (const e of [...this.enemies]) {
            if (e.y > 20) this.damageEnemy(e, surgeDmg, true, false, false, e.lane);
          }
          soundEngine.empBlast();
        }
      }
    }
  }

  private triggerStasisStrike() {
    const candidates = this.enemies.filter((e) => e.y > 0);
    if (candidates.length === 0) return;

    // Prioritize closest threatening enemies or bosses
    const sorted = [...candidates].sort((a, b) => b.y - a.y);
    const pool = sorted.slice(0, Math.min(4, sorted.length));
    const target = pool[Math.floor(Math.random() * pool.length)];

    const powerMult = this.getSkillPowerMultiplier();
    const baseDmg = Math.round(((52 + this.tacticalDamageLv * 10) / 3) * powerMult);
    const dmg = this.applyLaneIncomingModifiers(baseDmg, target.lane, false);

    this.effects.push({
      kind: 'stasis_strike',
      timer: 0,
      duration: 0.34,
      x: target.x,
      y: target.y,
      color: '#C4B5FD',
    });
    soundEngine.stasisStrike();
    this.spawnBurst(target.x, target.y, '#A78BFA', 10);
    this.damageEnemy(target, dmg, true, false);
  }

  private triggerGravityShift() {
    soundEngine.gravityShift();
    this.triggerShake(5);
    this.effects.push({
      kind: 'gravity_wave',
      timer: 0,
      duration: 0.65,
      color: '#34D399',
    });

    for (const e of this.enemies) {
      if (e.isBoss || e.y < 30) continue;
      const shiftDir = Math.random() > 0.5 ? 1 : -1;
      const nextLane = Math.max(0, Math.min(2, e.lane + shiftDir)) as 0 | 1 | 2;
      if (nextLane === e.lane) {
        e.lane = (e.lane === 0 ? 1 : e.lane === 2 ? 1 : 0) as 0 | 1 | 2;
      } else {
        e.lane = nextLane;
      }
      e.x = LANE_CENTERS[e.lane];
    }
    this.callbacks.onIskraMessage('Гравитационный сдвиг! Враги сместились, урон навыков +40%!', 'calm');
  }

  private getActiveLaneTarget(): {
    enemy?: EnemyEntity;
    fieldObject?: FieldObjectEntity;
    bossModule?: { boss: EnemyEntity; mod: BossModule };
    bossHull?: EnemyEntity;
    iceShard?: EnemyBoltEntity;
  } | null {
    const lane = this.activeLane;

    const urgentSapper = this.enemies
      .filter((e) => !e.isBoss && e.lane === lane && e.type === 'sapper' && e.y > 410)
      .sort((a, b) => b.y - a.y)[0];
    if (urgentSapper) {
      return { enemy: urgentSapper };
    }

    const laneIceShard = this.enemyBolts
      .filter((b) => b.destructible && b.lane === lane && b.y > 10)
      .sort((a, b) => b.y - a.y)[0];

    const laneEnemies = this.enemies
      .filter((e) => !e.isBoss && e.lane === lane && e.y > -12)
      .sort((a, b) => b.y - a.y);

    const laneObject = this.fieldObjects
      .filter((o) => o.lane === lane)
      .sort((a, b) => b.y - a.y)[0];

    // Shoot down incoming ice shards if they're closer or unblocked
    if (
      laneIceShard &&
      (!laneEnemies[0] || laneIceShard.y >= laneEnemies[0].y - 30) &&
      (!laneObject || laneIceShard.y >= laneObject.y)
    ) {
      return { iceShard: laneIceShard };
    }

    if (laneObject && (!laneEnemies[0] || laneEnemies[0].y < laneObject.y + 65)) {
      return { fieldObject: laneObject };
    }
    if (laneEnemies[0]) {
      return { enemy: laneEnemies[0] };
    }

    // Check 3-lane boss presence (side destructible module first, else boss lane hull/core)
    const activeBoss = this.enemies.find((e) => e.isBoss && e.y > 10);
    if (activeBoss) {
      const mod = activeBoss.bossModules.find((m) => !m.destroyed && m.lane === lane);
      if (mod) {
        return { bossModule: { boss: activeBoss, mod } };
      }
      return { bossHull: activeBoss };
    }

    return null;
  }

  private tryFireHero(): boolean {
    const lane = this.activeLane;
    const target = this.getActiveLaneTarget();
    if (!target) return false;

    const targetEnemy = target.enemy || target.bossHull;
    const targetObject = target.fieldObject;
    const targetBossMod = target.bossModule;
    const targetIceShard = target.iceShard;

    if (targetEnemy || targetBossMod) {
      this.shotsFiredCounter += 1;
    }

    if (this.weapon.gatlingRampPerShot && this.weapon.gatlingMaxBonus) {
      this.gatlingRampStacks = Math.min(20, this.gatlingRampStacks + 1);
    }

    const isIntercept = this.interceptActiveTimer > 0 || this.instantInterceptTimer > 0;
    if (this.interceptActiveTimer > 0) {
      this.interceptActiveTimer = 0;
      this.interceptCooldown = this.instantInterceptTimer > 0 ? 0 : this.interceptCooldownMax;
    }

    const isOverdrive = this.overdriveActiveTimer > 0;
    const targetInCryo =
      targetEnemy &&
      this.sector.modifierType === 'cryo_storm' &&
      this.specialLane === lane;
    const forgeLv = this.progress.base?.buildings.weapon_forge || 0;

    const echoCloseCrit =
      this.sector.modifierType === 'act2_echo_nebula' && targetEnemy && targetEnemy.y > 320 ? 0.25 : 0;
    const critChance =
      (isOverdrive ? 1.0 : 0.08 + (this.upgradeStacks['crit'] || 0) * 0.15 + forgeLv * 0.02) +
      (this.weapon.baseCritBonus || 0) +
      (this.coreOverchargeTimer > 0 ? 0.5 : 0) +
      (this.headhunterTimer > 0 ? 0.65 : 0) +
      (targetInCryo ? 0.25 : 0) +
      (this.quantumResonanceActive ? 0.25 : 0) +
      (this.magneticPulseActive ? 0.3 : 0) +
      (this.sector.modifierType === 'act2_quantum_seam' && this.act2BurstActive ? 0.25 : 0) +
      echoCloseCrit;
    const isCrit = isIntercept || Math.random() < critChance;
    const mirrorCritBoost = this.sector.modifierType === 'act2_mirror_prism' ? 1.2 : 1.0;
    const baseCritMult =
      (this.headhunterTimer > 0 ? 2.6 : (this.weapon.critDamageMult || 2.0)) * mirrorCritBoost;
    const act2InterceptBonus =
      (this.sector.modifierType === 'act2_monolith_shadow' ? 1.25 : 1.0) *
      (this.sector.modifierType === 'act2_resonance_tunnel' && this.act2BurstActive ? 1.25 : 1.0) *
      (this.sector.modifierType === 'act2_architect_gate' && this.act2BurstActive ? 1.3 : 1.0);
    const interceptMult = (this.instantInterceptTimer > 0 ? 2.25 : 1.8) * act2InterceptBonus;
    const dmgMult = isIntercept ? interceptMult : isCrit ? baseCritMult : 1.0;

    let rampMult = 1.0;
    const targetKey = targetIceShard
      ? `shard:${targetIceShard.id || 0}`
      : targetObject
        ? `fo:${targetObject.id}`
        : targetBossMod
          ? `mod:${targetBossMod.mod.id}`
          : targetEnemy
            ? `enemy:${targetEnemy.id}`
            : null;
    if (this.weapon.rampPerHit > 0 && targetKey) {
      if (targetKey !== this.voidResonatorTargetKey) {
        this.voidResonatorTargetKey = targetKey;
        this.voidResonatorHits = 0;
      }
      const bonus = Math.min(
        this.weapon.rampMaxBonus,
        this.voidResonatorHits * this.weapon.rampPerHit
      );
      rampMult = 1 + bonus;
      const maxStacks = Math.round(this.weapon.rampMaxBonus / this.weapon.rampPerHit);
      this.voidResonatorHits = Math.min(maxStacks, this.voidResonatorHits + 1);
    }

    const dmg = Math.round(this.getHeroDamage() * dmgMult * rampMult);
    const ricochets =
      (this.upgradeStacks['ricochet'] || 0) +
      (isOverdrive ? 1 : 0) +
      (this.quantumResonanceActive ? 1 : 0) +
      (this.crimsonOverdriveActive ? 1 : 0) +
      (this.sector.modifierType === 'act2_quantum_seam' && this.act2BurstActive ? 1 : 0);

    const lightningStacks = this.upgradeStacks['chain_lightning'] || 0;
    const procLightning =
      (lightningStacks > 0 && targetEnemy !== undefined && this.shotsFiredCounter % 4 === 0
        ? lightningStacks
        : 0) + (this.chainResonanceTimer > 0 && targetEnemy !== undefined ? 1 : 0);

    const weaponArcProc =
      this.weapon.chainEveryNShots > 0 &&
      (targetEnemy !== undefined || targetBossMod !== undefined) &&
      this.shotsFiredCounter % this.weapon.chainEveryNShots === 0;

    const novaExplosion =
      Boolean(this.weapon.novaEveryNShots && this.weapon.novaEveryNShots > 0) &&
      this.shotsFiredCounter > 0 &&
      this.shotsFiredCounter % (this.weapon.novaEveryNShots || 5) === 0;

    const baseSpeed =
      this.weapon.id === 'rail_lance' || this.weapon.id === 'shadow_sniper'
        ? 880
        : this.weapon.id === 'arc_projector' || this.weapon.id === 'prism_laser'
          ? 760
          : this.weapon.id === 'grav_mortar' || this.weapon.id === 'acid_launcher'
            ? 560
            : 660;
    const speed = isIntercept ? Math.max(baseSpeed, 880) : isOverdrive ? baseSpeed + 100 : baseSpeed;
    const shotX = LANE_CENTERS[lane];

    const targetId = targetIceShard
      ? targetIceShard.id || 0
      : targetObject
        ? targetObject.id
        : targetBossMod
          ? targetBossMod.boss.id
          : targetEnemy!.id;
    const targetKind: ProjectileEntity['targetKind'] = targetIceShard
      ? 'ice_shard'
      : targetObject
        ? 'field_object'
        : targetBossMod
          ? 'boss_module'
          : 'enemy';

    const projectileColor = isIntercept
      ? '#2DD4BF'
      : isOverdrive
        ? '#FDE047'
        : isCrit && this.weapon.id === 'pulse_rifle'
          ? '#FDE047'
          : this.weapon.projectileColor;

    const salvoCount = this.weapon.homingSalvoCount || 1;
    const barrelOffsets =
      this.twinBarrelTimer > 0
        ? [-8, 8]
        : salvoCount > 1
          ? [-10, 10]
          : [0];

    for (const bx of barrelOffsets) {
      this.projectiles.push({
        id: this.entityCounter++,
        x: shotX + bx,
        y: HERO_Y - 16,
        vx: salvoCount > 1 ? bx * 3.5 : 0,
        vy: -speed,
        damage: dmg,
        isCrit,
        isIntercept,
        targetId,
        targetKind,
        lane,
        isRicochet: false,
        ricochetsLeft: ricochets,
        chainLightningStacks: bx === barrelOffsets[0] ? procLightning : 0,
        pierceLeft: this.weapon.pierceCount + (this.coreOverchargeTimer > 0 ? 1 : 0),
        splashRadius: this.weapon.splashRadius,
        splashMult: this.weapon.splashMult,
        weaponArcProc: bx === barrelOffsets[0] ? weaponArcProc : false,
        armorPierce: this.weapon.armorPierce,
        hitIds: new Set(),
        color: projectileColor,
        fromTurret: false,
        fromOverdrive: isOverdrive,
        weaponId: this.weapon.id,
        homing: salvoCount > 1,
        acidDuration: this.weapon.acidPoolDuration,
        knockbackPower: this.weapon.knockbackPower,
        cryoSlowDuration: this.weapon.cryoSlowDuration,
        cryoBonusVsSlowed: this.weapon.cryoBonusVsSlowed,
        guaranteedRicochetMult: this.weapon.guaranteedRicochetMult,
        splitOnKillCount: this.weapon.splitOnKillCount,
        novaExplosion: bx === barrelOffsets[0] ? novaExplosion : false,
        singularityPull: this.weapon.singularityPull,
        executeThreshold: this.weapon.executeThreshold,
        cooldownRefundOnKill: this.weapon.cooldownRefundOnKill,
        vulnerabilizeOnHit: this.weapon.vulnerabilizeOnHit,
      });
    }

    if (isIntercept) {
      this.vibrate(18);
      const targetY = targetIceShard
        ? targetIceShard.y
        : targetObject
          ? targetObject.y
          : targetBossMod
            ? targetBossMod.boss.y + 18
            : targetEnemy!.y;
      this.effects.push({
        kind: 'intercept_beam',
        timer: 0,
        duration: 0.17,
        x: shotX,
        y: HERO_Y - 18,
        x2: shotX,
        y2: Math.max(24, targetY),
        color: '#2DD4BF',
      });
      this.spawnBurst(shotX, HERO_Y - 18, '#FDE047', 6);
      this.heroRecoil = 7.5;
      soundEngine.interceptShot();
    } else {
      this.heroRecoil =
        this.weapon.id === 'rail_lance' || this.weapon.id === 'shadow_sniper'
          ? 8.0
          : this.weapon.id === 'plasma_scatter' || this.weapon.id === 'grav_mortar'
            ? 6.5
            : 5.0;
      soundEngine.shot(isCrit, this.weapon.id);
    }
    return true;
  }

  private triggerChainLightning(primary: EnemyEntity, stacks: number) {
    const chainTargets: EnemyEntity[] = [primary];
    const remaining = this.enemies.filter((e) => e.id !== primary.id && e.y > 0);
    let current = primary;

    for (let k = 0; k < 2 + stacks; k++) {
      const next = remaining
        .filter((e) => !chainTargets.includes(e) && Math.hypot(e.x - current.x, e.y - current.y) < 215)
        .sort((a, b) => Math.hypot(a.x - current.x, a.y - current.y) - Math.hypot(b.x - current.x, b.y - current.y))[0];
      if (!next) break;
      chainTargets.push(next);
      current = next;
    }

    if (chainTargets.length < 2) return;

    const arcDmg = Math.round(this.getHeroDamage() * (0.65 + stacks * 0.25));
    const pts = chainTargets.map((e) => ({ x: e.x, y: e.y }));
    this.effects.push({
      kind: 'lightning_arc',
      timer: 0,
      duration: 0.24,
      points: pts,
      color: '#38BDF8',
    });

    for (let i = 1; i < chainTargets.length; i++) {
      this.damageEnemy(chainTargets[i], arcDmg, true, false, false, chainTargets[i].lane);
    }
  }

  private tryFireTurret(lane: 0 | 1 | 2, dmgMult = 0.6, color?: string): boolean {
    const laneEnemy = this.enemies
      .filter((e) => !e.isBoss && e.lane === lane && e.y > 0)
      .sort((a, b) => b.y - a.y)[0];
    const activeBoss = !laneEnemy ? this.enemies.find((e) => e.isBoss && e.y > 10) : undefined;
    const bossMod = activeBoss?.bossModules.find((m) => !m.destroyed && m.lane === lane);

    if (!laneEnemy && !activeBoss) return false;

    const startX = LANE_CENTERS[lane];
    const startY = HERO_Y - 36;
    const speed = 580;

    this.projectiles.push({
      id: this.entityCounter++,
      x: startX,
      y: startY,
      vx: 0,
      vy: -speed,
      damage: Math.round(this.getHeroBaseDamage() * dmgMult),
      isCrit: false,
      isIntercept: false,
      targetId: laneEnemy ? laneEnemy.id : activeBoss!.id,
      targetKind: bossMod ? 'boss_module' : 'enemy',
      lane,
      isRicochet: false,
      ricochetsLeft: 0,
      chainLightningStacks: 0,
      pierceLeft: 1,
      splashRadius: 0,
      splashMult: 0,
      weaponArcProc: false,
      armorPierce: 0,
      hitIds: new Set(),
      color: color || this.sector.palette.allySecondary,
      fromTurret: true,
      fromOverdrive: false,
    });
    return true;
  }

  private updateInterceptorDrone(dt: number) {
    this.droneTimer = Math.max(0, this.droneTimer - dt);
    this.droneFireTimer -= dt;

    // Priority target selection across all 3 lanes:
    // 1. Interactive field objects (energy crystals, EMP, repair pods)
    // 2. Destructible cryo shards near Bastion
    // 3. Dangerous priority enemies (sapper, sniper, medic, carrier) or closest threats
    // 4. Boss modules / boss vulnerable lane
    let targetX = LANE_CENTERS[this.activeLane];
    let targetY = 260;
    let targetId = 0;
    let targetKind: ProjectileEntity['targetKind'] = 'enemy';
    let targetLane: 0 | 1 | 2 = this.activeLane;
    let hasTarget = false;

    const topFieldObj = [...this.fieldObjects].sort((a, b) => {
      const scoreA = (a.kind === 'crystal' ? 0 : 1) * 100 - a.y * 0.1;
      const scoreB = (b.kind === 'crystal' ? 0 : 1) * 100 - b.y * 0.1;
      return scoreA - scoreB;
    })[0];

    const urgentShard = this.enemyBolts
      .filter((b) => b.destructible && b.y > 120)
      .sort((a, b) => b.y - a.y)[0];

    const priorityEnemy = this.enemies
      .filter((e) => !e.isBoss && e.y > 15)
      .sort((a, b) => {
        const threatA =
          a.y +
          (a.type === 'sapper' ? 190 : a.type === 'sniper' ? 130 : a.type === 'medic' ? 95 : 0);
        const threatB =
          b.y +
          (b.type === 'sapper' ? 190 : b.type === 'sniper' ? 130 : b.type === 'medic' ? 95 : 0);
        return threatB - threatA;
      })[0];

    const urgentEnemy = priorityEnemy && priorityEnemy.y > BASTION_Y - 230 ? priorityEnemy : null;

    if (urgentEnemy) {
      hasTarget = true;
      targetX = urgentEnemy.x;
      targetY = urgentEnemy.y;
      targetId = urgentEnemy.id;
      targetKind = 'enemy';
      targetLane = urgentEnemy.lane;
    } else if (urgentShard && urgentShard.y > BASTION_Y - 260) {
      hasTarget = true;
      targetX = urgentShard.x;
      targetY = urgentShard.y;
      targetId = urgentShard.id || 0;
      targetKind = 'ice_shard';
      targetLane = urgentShard.lane;
    } else if (topFieldObj) {
      hasTarget = true;
      targetX = topFieldObj.x;
      targetY = topFieldObj.y;
      targetId = topFieldObj.id;
      targetKind = 'field_object';
      targetLane = topFieldObj.lane;
    } else if (priorityEnemy) {
      hasTarget = true;
      targetX = priorityEnemy.x;
      targetY = priorityEnemy.y;
      targetId = priorityEnemy.id;
      targetKind = 'enemy';
      targetLane = priorityEnemy.lane;
    } else if (urgentShard) {
      hasTarget = true;
      targetX = urgentShard.x;
      targetY = urgentShard.y;
      targetId = urgentShard.id || 0;
      targetKind = 'ice_shard';
      targetLane = urgentShard.lane;
    } else {
      const activeBoss = this.enemies.find((e) => e.isBoss && e.y > 10);
      if (activeBoss) {
        hasTarget = true;
        const aliveMod = activeBoss.bossModules.find((m) => !m.destroyed);
        if (aliveMod) {
          targetLane = aliveMod.lane;
          targetX = LANE_CENTERS[aliveMod.lane];
          targetY = activeBoss.y + 18;
          targetId = activeBoss.id;
          targetKind = 'boss_module';
        } else {
          targetLane = activeBoss.bossVulnerableLane ?? this.activeLane;
          targetX = LANE_CENTERS[targetLane];
          targetY = activeBoss.y + 12;
          targetId = activeBoss.id;
          targetKind = 'enemy';
        }
      }
    }

    this.droneTargetPos = hasTarget ? { x: targetX, y: targetY } : null;
    const hoverX = hasTarget ? targetX : LANE_CENTERS[this.activeLane];
    const hoverY = hasTarget
      ? Math.max(130, Math.min(HERO_Y - 48, targetY + 62))
      : HERO_Y - 58;

    const blend = 1 - Math.exp(-9.5 * dt);
    this.droneX += (hoverX - this.droneX) * blend;
    this.droneY += (hoverY - this.droneY) * blend;

    if (hasTarget && this.droneFireTimer <= 0 && Math.abs(this.droneX - targetX) < 28) {
      this.droneFireTimer = 0.28;
      const dmg = Math.max(
        4,
        Math.round(this.getHeroBaseDamage() * this.droneDamageMult * (1 + (this.progress.metaUpgrades.skillPower || 0) * 0.08))
      );
      this.projectiles.push({
        id: this.entityCounter++,
        x: targetX,
        y: this.droneY - 10,
        vx: 0,
        vy: -720,
        damage: dmg,
        isCrit: false,
        isIntercept: false,
        targetId,
        targetKind,
        lane: targetLane,
        isRicochet: false,
        ricochetsLeft: 0,
        chainLightningStacks: 0,
        pierceLeft: 1,
        splashRadius: 0,
        splashMult: 0,
        weaponArcProc: false,
        armorPierce: 0.25,
        hitIds: new Set(),
        color: '#38BDF8',
        fromTurret: true,
        fromOverdrive: false,
      });
    } else if (this.droneFireTimer <= 0) {
      this.droneFireTimer = 0.08;
    }
  }

  private updateEnemies(dt: number) {
    const stormSpeedMult =
      (this.ionStormActive ? 1.25 : 1.0) *
      (this.timeAnomalyActive ? 1.2 : 1.0) *
      (this.quantumResonanceActive ? 1.15 : 1.0) *
      (this.prismOverclockActive ? 1.2 : 1.0) *
      (this.singularitySurgeActive ? 1.15 : 1.0) *
      (this.magneticPulseActive ? 0.85 : 1.0) *
      (this.crimsonOverdriveActive ? 1.22 : 1.0) *
      (this.chronoRiftActive ? 1.25 : 1.0) *
      (this.eternityCollapseActive ? 1.2 : 1.0) *
      (this.sector.modifierType === 'act2_fleet_wreckage' ? 1.12 : 1.0) *
      (this.sector.modifierType === 'act2_quantum_seam' && this.act2BurstActive ? 1.15 : 1.0) *
      (this.sector.modifierType === 'act2_entropy_limit' ? 1.15 : 1.0) *
      (this.timeLoopTimer > 0 ? 0.5 : 1.0);
    const stasisMoveMult = this.stasisTimer > 0 ? 0.3 : 1.0;
    const stasisActionDt = this.stasisTimer > 0 ? dt * 0.4 : dt;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.shieldFlash = Math.max(0, e.shieldFlash - dt);
      e.bayFlash = Math.max(0, e.bayFlash - dt);
      if (e.acidMeltTimer > 0) e.acidMeltTimer = Math.max(0, e.acidMeltTimer - dt);
      if (e.reflectTimer && e.reflectTimer > 0) {
        e.reflectTimer -= dt;
        if (e.reflectTimer <= 0) {
          if (e.type === 'reflector') {
            e.reflectActive = !e.reflectActive;
            e.reflectTimer = e.reflectActive ? 1.8 : 2.5;
          } else {
            e.reflectActive = false;
            e.reflectTimer = 0;
          }
        }
      }
      if (e.recoilY !== 0) {
        e.recoilY *= Math.max(0, 1 - dt * 18);
        if (Math.abs(e.recoilY) < 0.08) e.recoilY = 0;
      }
      if (e.elite && !e.isBoss && e.y > 0 && this.particles.length < 220 && Math.random() < dt * 2.4) {
        this.particles.push({
          x: e.x + (Math.random() * 24 - 12),
          y: e.y + (Math.random() * 14 - 7),
          vx: (Math.random() - 0.5) * 14,
          vy: -18 - Math.random() * 20,
          size: 2 + Math.random() * 1.8,
          alpha: 0.9,
          life: 0,
          maxLife: 0.48 + Math.random() * 0.28,
          color: '#FDE047',
          shape: 'diamond',
        });
      }
      if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);
      if (e.vulnerableTimer > 0) {
        e.vulnerableTimer = Math.max(0, e.vulnerableTimer - dt);
        if (e.vulnerableTimer <= 0) e.vulnerableBonus = 0;
      }
      if (e.stunTimer > 0) {
        e.stunTimer = Math.max(0, e.stunTimer - dt);
        e.sniperAimProgress = 0;
        continue; // stunned by EMP
      }

      const cryoSlow =
        this.sector.modifierType === 'cryo_storm' && this.specialLane === e.lane
          ? 0.6
          : this.sector.modifierType === 'act2_cryo_corona' && this.specialLane === e.lane
            ? 0.65
            : 1.0;
      const conveyorBoost =
        this.sector.modifierType === 'conveyor' && this.specialLane === e.lane ? 1.25 : 1.0;
      const berserkBoost =
        e.type === 'berserker' ? 1 + (1 - Math.max(0, e.hp / e.maxHp)) * 1.15 : 1.0;
      const rammerCharge = e.type === 'rammer' && e.y >= 320 ? 1.85 : 1.0;
      const sunShardVolatile =
        this.sector.modifierType === 'act2_sun_shard' && (e.type === 'volatile' || e.type === 'sapper')
          ? 1.18
          : 1.0;
      const chronoCommanderAura = this.enemies.some(
        (other) =>
          other.id !== e.id &&
          (other.type === 'chrono' || other.type === 'commander') &&
          Math.hypot(other.x - e.x, other.y - e.y) < 130
      )
        ? 1.25
        : 1.0;

      const slowMult =
        (e.slowTimer > 0 ? 0.72 : 1.0) *
        cryoSlow *
        conveyorBoost *
        berserkBoost *
        rammerCharge *
        sunShardVolatile *
        chronoCommanderAura *
        stasisMoveMult;

      if (!this.seenIntelIds.has(e.type) && e.y >= (e.isBoss ? 68 : 28)) {
        const entry = getEnemyArchiveEntry(e.type);
        this.triggerDiscovery(
          {
            id: e.type,
            category: e.isBoss ? 'boss' : 'enemy',
            enemyType: e.type,
          },
          e.x,
          e.y,
          e.radius + 12,
          entry?.accentColor ?? this.sector.palette.enemyPrimary
        );
      }

      if (e.isBoss) {
        this.updateBoss(e, dt, stormSpeedMult * slowMult, stasisActionDt);
        continue;
      }

      // Phase Jumper lateral blink
      if (e.type === 'phase_jumper' && e.y > 100 && e.y < BASTION_Y - 120) {
        e.specialCooldown -= stasisActionDt;
        if (e.specialCooldown <= 0) {
          e.specialCooldown = 3.6;
          const otherLanes = ([0, 1, 2] as const).filter((l) => l !== e.lane);
          const nextLane = otherLanes[Math.floor(Math.random() * otherLanes.length)];
          this.spawnBurst(e.x, e.y, '#C084FC', 8);
          e.lane = nextLane;
          e.x = LANE_CENTERS[nextLane];
          this.spawnBurst(e.x, e.y, '#E9D5FF', 10);
          soundEngine.phaseBlink();
          this.spawnFloatingText(e.x, e.y - 16, 'ФАЗА', '#C084FC', 0.85);
        }
      }

      // Medic AoE heal pulse
      if (e.type === 'medic' && e.y > 40) {
        e.specialCooldown -= stasisActionDt;
        if (e.specialCooldown <= 0) {
          e.specialCooldown = 3.5;
          let healedAny = false;
          for (const ally of this.enemies) {
            if (ally.hp < ally.maxHp && Math.hypot(ally.x - e.x, ally.y - e.y) < 150) {
              const healAmt = ally.isBoss
                ? Math.min(55, Math.round(ally.maxHp * 0.03))
                : Math.round(ally.maxHp * 0.18);
              ally.hp = Math.min(ally.maxHp, ally.hp + healAmt);
              healedAny = true;
            }
          }
          if (healedAny) {
            soundEngine.medicHeal();
            this.effects.push({
              kind: 'heal_ring',
              timer: 0,
              duration: 0.45,
              x: e.x,
              y: e.y,
              color: '#34D399',
            });
          }
        }
      }

      // Carrier, Incubator & Brood Queen periodic spawns
      if (
        (e.type === 'carrier' || e.type === 'incubator' || e.type === 'brood_queen') &&
        e.y > 60 &&
        e.y < BASTION_Y - 90
      ) {
        e.specialCooldown -= stasisActionDt;
        if (e.specialCooldown <= 0) {
          e.specialCooldown = e.type === 'brood_queen' ? 4.8 : e.type === 'incubator' ? 4.6 : 5.4;
          e.bayFlash = 0.48;
          const leftLane = Math.max(0, e.lane - 1) as 0 | 1 | 2;
          const rightLane = Math.min(2, e.lane + 1) as 0 | 1 | 2;
          const minionType: EnemyType =
            e.type === 'brood_queen' && Math.random() < 0.35
              ? 'parasite'
              : e.type === 'incubator' && Math.random() < 0.4
                ? 'splitter'
                : 'scout';
          this.spawnMinionAt(minionType, leftLane, Math.max(20, e.y + 18));
          this.spawnMinionAt('scout', rightLane, Math.max(20, e.y + 18));
          if (e.type === 'brood_queen') {
            this.spawnMinionAt('scout', e.lane, Math.max(20, e.y + 22));
          }
          this.spawnBurst(e.x, e.y, '#818CF8', 8);
          this.spawnFloatingText(
            e.x,
            e.y - 18,
            e.type === 'brood_queen' ? 'ВЫВОДОК' : e.type === 'incubator' ? 'КОКОН' : 'РОЙ',
            '#A5B4FC',
            0.85
          );
        }
      }

      // Siphon & Parasite periodic energy/shield drain
      if ((e.type === 'siphon' || e.type === 'parasite') && e.y > 90 && e.y < BASTION_Y - 75) {
        e.specialCooldown -= stasisActionDt;
        if (e.specialCooldown <= 0) {
          e.specialCooldown = e.type === 'siphon' ? 3.8 : 4.2;
          if (e.type === 'siphon') {
            if (this.bastionShield > 0) {
              const sDrain = Math.min(this.bastionShield, Math.round(e.damage * 0.7));
              this.bastionShield = Math.max(0, this.bastionShield - sDrain);
              this.spawnFloatingText(e.x, e.y - 16, `ЩИТ -${sDrain}`, '#F43F5E', 0.8);
            } else if (this.overdriveCharge > 0 && this.overdriveActiveTimer <= 0) {
              this.overdriveCharge = Math.max(0, this.overdriveCharge - 5);
              this.spawnFloatingText(e.x, e.y - 16, '-5% ОД', '#FB7185', 0.8);
            }
          } else {
            const pDmg = Math.max(3, Math.round(e.damage * 0.4));
            this.damageBastion(pDmg);
          }
          this.spawnBurst(e.x, e.y, '#A855F7', 5);
        }
      }

      // Jammer increases skill cooldowns slightly
      if (e.type === 'jammer' && e.y > 80 && e.y < BASTION_Y - 80) {
        e.specialCooldown -= stasisActionDt;
        if (e.specialCooldown <= 0) {
          e.specialCooldown = 4.2;
          for (const sk of this.equippedSkills) {
            if ((this.skillCooldowns[sk] || 0) > 0) {
              this.skillCooldowns[sk] = (this.skillCooldowns[sk] || 0) + 0.6;
            }
          }
          this.spawnBurst(e.x, e.y, '#F472B6', 6);
          this.spawnFloatingText(e.x, e.y - 14, 'ПОМЕХИ', '#F472B6', 0.78);
        }
      }

      // Leech drains Bastion energy from afar
      if (e.type === 'leech' && e.y > 140 && e.y < BASTION_Y - 70) {
        e.leechTimer -= stasisActionDt;
        if (e.leechTimer <= 0) {
          e.leechTimer = 3.2;
          const drain = Math.max(3, Math.round(e.damage * 0.45));
          this.damageBastion(drain);
          this.spawnBurst(e.x, e.y, '#A855F7', 6);
          this.spawnFloatingText(e.x, e.y - 14, `ПИЯВКА -${drain}`, '#C084FC', 0.8);
        }
      }

      // Mortar stops at y=250 and launches destructible mortar shells
      if (e.type === 'mortar') {
        const stopY = 250;
        if (e.y < stopY) {
          e.y += e.speed * stormSpeedMult * slowMult * dt;
        } else {
          e.specialCooldown -= stasisActionDt;
          if (e.specialCooldown <= 0) {
            e.specialCooldown = 3.4;
            const dmg = this.applyOverheatOutgoing(e.damage, e.lane);
            const shellHp = Math.max(20, Math.round(this.getHeroBaseDamage() * 1.4));
            this.enemyBolts.push({
              id: this.entityCounter++,
              x: e.x,
              y: e.y + 18,
              vy: 120,
              damage: dmg,
              lane: e.lane,
              color: '#FB923C',
              destructible: true,
              hp: shellHp,
              maxHp: shellHp,
              radius: 14,
              hitFlash: 0,
              kind: 'mortar_shell',
            });
            this.spawnBurst(e.x, e.y + 18, '#FB923C', 6);
          }
        }
        continue;
      }

      // Sniper stops high up-field and charges laser shot
      if (e.type === 'sniper') {
        const stopY = 248;
        if (e.y < stopY) {
          e.y += e.speed * stormSpeedMult * slowMult * dt;
          e.sniperAimProgress = 0;
        } else {
          e.sniperAimProgress += stasisActionDt / 2.4;
          if (e.sniperAimProgress >= 1) {
            e.sniperAimProgress = 0;
            const dmg = this.applyOverheatOutgoing(e.damage, e.lane);
            this.enemyBolts.push({
              x: e.x,
              y: e.y + 18,
              vy: 420,
              damage: dmg,
              lane: e.lane,
              color: '#FB7185',
            });
            soundEngine.shot(true);
            this.spawnBurst(e.x, e.y + 18, '#FB7185', 6);
          }
        }
        continue;
      }

      // Juggernaut stops at mid-field and fires ranged plasma bolts
      if (e.type === 'juggernaut') {
        const stopY = 400;
        if (e.y < stopY) {
          e.y += e.speed * stormSpeedMult * slowMult * dt;
        } else {
          e.specialCooldown -= stasisActionDt;
          if (e.specialCooldown <= 0) {
            e.specialCooldown = 2.7;
            const boltDmg = this.applyOverheatOutgoing(e.damage, e.lane);
            this.enemyBolts.push({
              x: e.x,
              y: e.y + 20,
              vy: 230,
              damage: boltDmg,
              lane: e.lane,
              color: '#FB923C',
            });
            this.spawnBurst(e.x, e.y + 20, '#FB923C', 5);
          }
        }
        continue;
      }

      // Standard lane advance
      const stopY = e.type === 'sapper' ? BASTION_Y - 18 : BASTION_Y - 26;
      if (e.y < stopY) {
        e.y += e.speed * stormSpeedMult * slowMult * dt;
      } else {
        if (e.type === 'sapper') {
          this.enemies.splice(i, 1);
          this.detonateSapper(e);
          continue;
        } else {
          e.attackCooldown -= stasisActionDt;
          if (e.attackCooldown <= 0) {
            e.attackCooldown = 1.35;
            const dmg = this.applyOverheatOutgoing(e.damage, e.lane);
            this.damageBastion(dmg, e.type === 'breaker');
          }
        }
      }
    }
  }

  private detonateSapper(e: EnemyEntity) {
    const BLAST_RADIUS = 148;
    const blastX = e.x;
    const blastY = BASTION_Y - 8;
    const dmg = this.applyOverheatOutgoing(e.damage, e.lane);

    this.effects.push({
      kind: 'sapper_blast',
      timer: 0,
      duration: 0.62,
      x: blastX,
      y: blastY,
      color: '#F43F5E',
    });

    this.spawnBurst(blastX, blastY, '#F43F5E', 24);
    this.spawnBurst(blastX, blastY, '#FBBF24', 14);
    this.triggerShake(11);
    soundEngine.enemyExplode(true);
    this.spawnFloatingText(blastX, blastY - 26, `ВЗРЫВ! -${dmg}`, '#FB7185', 1.24);

    // AoE shockwave disrupts auto-turrets within blast radius across adjacent lanes
    for (let t = 0; t < this.turretLanes.length; t++) {
      const tx = LANE_CENTERS[this.turretLanes[t]];
      if (Math.abs(tx - blastX) <= BLAST_RADIUS) {
        this.turretStunTimers[t] = Math.max(this.turretStunTimers[t], 3.5);
        this.spawnBurst(tx, HERO_Y - 36, '#F59E0B', 10);
        this.spawnFloatingText(tx, HERO_Y - 52, 'ТУРЕЛЬ ОГЛУШЕНА', '#FDE047', 0.85);
      }
    }

    // Concussive AoE staggers Hero weapon briefly and disrupts Overdrive charge if nearby
    if (Math.abs(this.heroX - blastX) <= BLAST_RADIUS) {
      this.heroFireTimer = Math.max(this.heroFireTimer, 0.55);
      if (this.overdriveActiveTimer <= 0 && this.overdriveCharge > 0) {
        this.overdriveCharge = Math.max(0, this.overdriveCharge - 10);
      }
    }

    this.damageBastion(dmg);
  }

  private spawnMinionAt(type: EnemyType, lane: 0 | 1 | 2, y: number) {
    const beforeLen = this.enemies.length;
    this.spawnEnemy(type, lane, false);
    if (this.enemies.length > beforeLen) {
      const spawned = this.enemies[this.enemies.length - 1];
      spawned.y = y;
      spawned.goldValue = Math.max(2, Math.floor(spawned.goldValue * 0.4));
    }
  }

  private updateEnemyBolts(dt: number) {
    for (let i = this.enemyBolts.length - 1; i >= 0; i--) {
      const b = this.enemyBolts[i];
      if (b.hitFlash && b.hitFlash > 0) {
        b.hitFlash = Math.max(0, b.hitFlash - dt);
      }
      b.y += b.vy * dt;
      if (b.y >= BASTION_Y - 6) {
        this.damageBastion(b.damage);
        this.spawnBurst(b.x, BASTION_Y - 4, b.color, b.kind === 'ice_shard' ? 12 : 8);
        this.enemyBolts.splice(i, 1);
      }
    }
  }

  private getBossAccentColor(type: EnemyType): string {
    switch (type) {
      case 'boss_ice_leviathan':
        return '#38BDF8';
      case 'boss_phantom_dreadnought':
        return '#C084FC';
      case 'boss_energy_devourer':
        return '#F43F5E';
      case 'boss_mirror_emperor':
        return '#E2E8F0';
      case 'boss_titan_rammer':
        return '#F97316';
      case 'boss_swarm_smith':
        return '#84CC16';
      case 'boss_triple_singularity':
        return '#22D3EE';
      case 'boss_entropy_lord':
        return '#F59E0B';
      case 'boss_high_inquisitor':
        return '#F472B6';
      case 'boss_primal_source':
        return '#FDE047';
      case 'boss_rift_sentinel':
        return '#22D3EE';
      case 'boss_quantum_hydra':
        return '#A78BFA';
      case 'boss_void_empress':
        return '#E879F9';
      case 'boss_tachyon_titan':
        return '#38BDF8';
      case 'boss_astral_weaver':
        return '#2DD4BF';
      case 'boss_entropy_engine':
        return '#FB923C';
      case 'boss_eclipse_monarch':
        return '#F43F5E';
      case 'boss_omega_prime':
        return '#FBBF24';
      case 'boss_reality_eater':
        return '#C084FC';
      case 'boss_beyond_absolute':
        return '#FDE047';
      case 'boss_nexus_abs':
        return '#FDE047';
      case 'boss_stardevourer':
        return '#C084FC';
      case 'boss_megaconveyor':
        return '#F59E0B';
      case 'boss_chronos_x':
        return '#A78BFA';
      case 'boss_arsenal':
        return '#FB7185';
      case 'boss_magnet_colossus':
        return '#22D3EE';
      case 'boss_corrosion_hydra':
        return '#84CC16';
      case 'boss_matriarch':
        return '#E879F9';
      case 'boss_stormbird':
        return '#38BDF8';
      case 'boss_vulcan':
        return '#F97316';
      case 'boss_eternity':
        return '#FDE047';
      case 'boss_chronos':
        return '#A78BFA';
      case 'boss_crimson':
        return '#F43F5E';
      case 'boss_hydra':
        return '#4ADE80';
      case 'boss_magnetar':
        return '#22D3EE';
      case 'boss_singularity':
        return '#FBBF24';
      case 'boss_prism':
        return '#60A5FA';
      case 'boss_omega':
        return '#F472B6';
      case 'boss_helios':
        return '#FB923C';
      case 'boss_void':
        return '#C084FC';
      case 'boss_architect':
        return '#34D399';
      case 'boss_cryo':
        return '#38BDF8';
      case 'boss_engineer':
        return '#E879F9';
      case 'boss_perimeter':
        return '#F59E0B';
      default:
        return '#EF4444';
    }
  }

  private updateBoss(boss: EnemyEntity, dt: number, _moveMult: number, actionDt: number) {
    const restY = 116;
    if (boss.y < restY) {
      boss.y = Math.min(restY, boss.y + 62 * dt);
      return;
    }

    // Keep 3-lane bosses anchored symmetrically across all 3 lanes
    boss.x += (LANE_CENTERS[1] - boss.x) * Math.min(1, dt * 6);
    boss.lane = 1;
    boss.bossReconfigFlash = Math.max(0, boss.bossReconfigFlash - dt);

    const bossColor = this.getBossAccentColor(boss.type);

    // Two-phase (and Nexus 3-phase) transitions
    const isPhase2Ready =
      boss.bossPhase === 1 &&
      boss.hp <= boss.maxHp * (boss.type === 'boss_nexus_abs' ? 0.66 : 0.5);
    if (isPhase2Ready && boss.type !== 'boss_perimeter' && boss.type !== 'boss_engineer' && boss.type !== 'boss_cryo' && boss.type !== 'boss_helios') {
      boss.bossPhase = 2;
      this.triggerShake(12);
      soundEngine.bossWarning();
      this.effects.push({
        kind: 'phase_burst',
        timer: 0,
        duration: 0.75,
        x: boss.x,
        y: boss.y,
        color: bossColor,
      });
      if (this.mission.bossPhaseTwoLine) {
        this.callbacks.onIskraMessage(this.mission.bossPhaseTwoLine, 'alert');
      }

      if ((boss.type === 'boss_void' || boss.type === 'boss_stardevourer') && !boss.bossVoidNodesDeployed) {
        boss.bossVoidNodesDeployed = true;
        boss.bossInvulnerable = true;
        boss.bossVulnerableLane = null;
        boss.bossShieldedLanes = [];
        const nodeHp = Math.max(150, Math.round(boss.maxHp * 0.16));
        const nodeColor = boss.type === 'boss_stardevourer' ? '#FDE047' : '#C084FC';
        boss.bossModules = [
          {
            id: `${boss.id}_VN_L`,
            lane: 0,
            kind: 'void_node',
            label: 'УЗЕЛ I',
            hp: nodeHp,
            maxHp: nodeHp,
            destroyed: false,
            hitFlash: 0,
            actionTimer: 4.5,
            sniperAim: 0,
            accentColor: nodeColor,
          },
          {
            id: `${boss.id}_VN_R`,
            lane: 2,
            kind: 'void_node',
            label: 'УЗЕЛ III',
            hp: nodeHp,
            maxHp: nodeHp,
            destroyed: false,
            hitFlash: 0,
            actionTimer: 5.8,
            sniperAim: 0,
            accentColor: nodeColor,
          },
        ];
        this.spawnFloatingText(boss.x, boss.y + 34, 'НЕУЯЗВИМОСТЬ · РАЗБЕЙ УЗЛЫ!', '#E9D5FF', 1.05);
        this.spawnMinionAt('phase_jumper', 0, boss.y + 36);
        this.spawnMinionAt('phase_jumper', 2, boss.y + 36);
      } else if (boss.type === 'boss_omega') {
        boss.bossArmorShed = true;
        boss.bossShieldedLanes = [];
        this.spawnFloatingText(boss.x, boss.y + 34, 'СБРОС БРОНИ · УСКОРЕНИЕ!', '#F472B6', 1.08);
        this.spawnEnemy('carrier', 0, true);
        this.spawnEnemy('medic', 1, false);
        this.spawnEnemy('sniper', 2, true);
      } else if (boss.type === 'boss_vulcan') {
        boss.bossArmorShed = true;
        this.spawnEnemy('berserker', 0, true);
        this.spawnEnemy('breaker', 2, false);
      } else if (boss.type === 'boss_stormbird') {
        this.spawnEnemy('phase_jumper', 0, true);
        this.spawnEnemy('sniper', 2, true);
      } else if (boss.type === 'boss_matriarch') {
        this.spawnEnemy('stealth', 0, true);
        this.spawnEnemy('stealth', 2, true);
      } else if (boss.type === 'boss_corrosion_hydra') {
        this.spawnEnemy('splitter', 0, true);
        this.spawnEnemy('medic', 1, false);
        this.spawnEnemy('splitter', 2, true);
      } else if (boss.type === 'boss_magnet_colossus') {
        this.spawnEnemy('shield_proj', 0, true);
        this.spawnEnemy('jammer', 2, false);
      } else if (boss.type === 'boss_arsenal') {
        this.spawnEnemy('mortar', 0, true);
        this.spawnEnemy('sniper', 2, true);
      } else if (boss.type === 'boss_chronos_x') {
        this.spawnEnemy('chrono', 0, true);
        this.spawnEnemy('mirror', 2, true);
      } else if (boss.type === 'boss_megaconveyor') {
        this.spawnEnemy('incubator', 0, true);
        this.spawnEnemy('breaker', 2, true);
      } else if (boss.type === 'boss_nexus_abs') {
        boss.bossArmorShed = true;
        this.spawnEnemy('commander', 0, true);
        this.spawnEnemy('chrono', 2, true);
        this.spawnFloatingText(boss.x, boss.y + 34, 'ФАЗА II · КОРОНА РАЗЛОМА!', '#FDE047', 1.08);
      } else if (boss.type === 'boss_ice_leviathan') {
        this.spawnEnemy('cryo_drone', 0, true);
        this.spawnEnemy('warper', 2, true);
      } else if (boss.type === 'boss_phantom_dreadnought') {
        this.spawnEnemy('warper', 0, true);
        this.spawnEnemy('stealth', 2, true);
      } else if (boss.type === 'boss_energy_devourer') {
        this.spawnEnemy('siphon', 0, true);
        this.spawnEnemy('volatile', 2, true);
      } else if (boss.type === 'boss_mirror_emperor') {
        this.spawnEnemy('reflector', 0, true);
        this.spawnEnemy('linker', 2, true);
      } else if (boss.type === 'boss_titan_rammer') {
        boss.bossArmorShed = true;
        this.spawnEnemy('rammer', 0, true);
        this.spawnEnemy('nexus_guard', 2, false);
      } else if (boss.type === 'boss_swarm_smith') {
        this.spawnEnemy('brood_queen', 0, false);
        this.spawnEnemy('parasite', 2, true);
      } else if (boss.type === 'boss_triple_singularity') {
        this.spawnEnemy('linker', 0, true);
        this.spawnEnemy('warper', 2, true);
      } else if (boss.type === 'boss_entropy_lord') {
        this.spawnEnemy('volatile', 0, true);
        this.spawnEnemy('reflector', 2, true);
      } else if (boss.type === 'boss_high_inquisitor') {
        this.spawnEnemy('nexus_guard', 0, true);
        this.spawnEnemy('siphon', 2, true);
      } else if (boss.type === 'boss_primal_source') {
        boss.bossArmorShed = true;
        this.spawnEnemy('nexus_guard', 0, true);
        this.spawnEnemy('warper', 2, true);
        this.spawnFloatingText(boss.x, boss.y + 34, 'ФАЗА II · ПЕРВОИСТОК!', '#FDE047', 1.12);
      } else if (boss.type === 'boss_eternity') {
        boss.bossArmorShed = true;
        this.spawnEnemy('juggernaut', 0, true);
        this.spawnEnemy('carrier', 1, false);
        this.spawnEnemy('juggernaut', 2, true);
      } else if (boss.type === 'boss_chronos') {
        this.spawnEnemy('phase_jumper', 0, true);
        this.spawnEnemy('sniper', 1, false);
        this.spawnEnemy('phase_jumper', 2, true);
      } else if (boss.type === 'boss_crimson') {
        boss.bossArmorShed = true;
        this.spawnEnemy('sapper', 0, true);
        this.spawnEnemy('juggernaut', 1, false);
        this.spawnEnemy('sapper', 2, true);
      } else if (boss.type === 'boss_hydra') {
        this.spawnEnemy('medic', 0, false);
        this.spawnEnemy('carrier', 1, false);
        this.spawnEnemy('medic', 2, false);
      } else if (boss.type === 'boss_magnetar') {
        this.spawnEnemy('shieldbearer', 0, true);
        this.spawnEnemy('sniper', 1, false);
        this.spawnEnemy('shieldbearer', 2, true);
      } else if (boss.type === 'boss_singularity') {
        this.spawnEnemy('sapper', 0, false);
        this.spawnEnemy('carrier', 1, false);
        this.spawnEnemy('sapper', 2, false);
      } else if (boss.type === 'boss_prism') {
        this.spawnEnemy('phase_jumper', 0, false);
        this.spawnEnemy('sapper', 1, false);
        this.spawnEnemy('phase_jumper', 2, false);
      } else if (boss.type === 'boss_architect') {
        this.spawnEnemy('phase_jumper', 0, false);
        this.spawnEnemy('medic', 1, false);
        this.spawnEnemy('phase_jumper', 2, false);
      } else {
        this.spawnEnemy('sapper', 0, false);
        this.spawnEnemy('sapper', 2, false);
      }
    }

    // Phase 3 finale for Absolute Nexus, Primal Source & Beyond Absolute at 33% HP
    if (
      (boss.type === 'boss_nexus_abs' ||
        boss.type === 'boss_primal_source' ||
        boss.type === 'boss_beyond_absolute') &&
      !boss.bossSubPhase3 &&
      boss.hp <= boss.maxHp * 0.33
    ) {
      boss.bossSubPhase3 = true;
      this.triggerShake(14);
      soundEngine.bossWarning();
      this.spawnFloatingText(
        boss.x,
        boss.y + 34,
        boss.type === 'boss_beyond_absolute'
          ? 'ФАЗА III · ГОРИЗОНТ ПРЕДЕЛА!'
          : boss.type === 'boss_primal_source'
            ? 'ФАЗА III · ПРОБУЖДЕНИЕ ИСТОКА!'
            : 'ФАЗА III · АБСОЛЮТНЫЙ СИНГУЛЯР!',
        '#F43F5E',
        1.14
      );
      if (boss.type === 'boss_beyond_absolute') {
        this.spawnEnemy('null_paladin', 0, true);
        this.spawnEnemy('chrono_archon', 1, true);
        this.spawnEnemy('quantum_wraith', 2, true);
      } else {
        this.spawnEnemy(boss.type === 'boss_primal_source' ? 'nexus_guard' : 'breaker', 0, true);
        this.spawnEnemy(boss.type === 'boss_primal_source' ? 'brood_queen' : 'incubator', 1, true);
        this.spawnEnemy(boss.type === 'boss_primal_source' ? 'siphon' : 'commander', 2, true);
      }
    }

    // Update destructible side modules on lanes 0 & 2
    for (const mod of boss.bossModules) {
      mod.hitFlash = Math.max(0, mod.hitFlash - dt);
      if (mod.destroyed) continue;
      const mx = LANE_CENTERS[mod.lane];
      const my = boss.y + 18;

      if (mod.kind === 'hangar') {
        mod.actionTimer -= actionDt;
        if (mod.actionTimer <= 0) {
          mod.actionTimer = boss.bossPhase === 2 ? 5.2 : 6.4;
          const spawnType: EnemyType = Math.random() < 0.65 ? 'sapper' : 'medic';
          this.spawnMinionAt(spawnType, mod.lane, my + 24);
          this.spawnBurst(mx, my + 12, mod.accentColor, 8);
          this.spawnFloatingText(mx, my + 24, spawnType === 'sapper' ? 'САПЁР' : 'МЕДИК', mod.accentColor, 0.8);
        }
      } else if (mod.kind === 'void_node') {
        mod.actionTimer -= actionDt;
        if (mod.actionTimer <= 0) {
          mod.actionTimer = 5.4;
          this.spawnMinionAt('phase_jumper', mod.lane, my + 24);
          this.spawnBurst(mx, my + 12, '#C084FC', 8);
          this.spawnFloatingText(mx, my + 24, 'ПРЫГУН', '#E9D5FF', 0.8);
        }
      } else if (mod.kind === 'sniper_pod') {
        if (boss.telegraphLanes.length === 0) {
          mod.sniperAim += actionDt / (boss.bossPhase === 2 ? 2.8 : 3.5);
          if (mod.sniperAim >= 1) {
            mod.sniperAim = 0;
            const boltDmg = this.applyOverheatOutgoing(Math.round(boss.damage * 0.42), mod.lane);
            this.enemyBolts.push({
              x: mx,
              y: my + 18,
              vy: 420,
              damage: boltDmg,
              lane: mod.lane,
              color: mod.accentColor,
              kind: 'sniper_bolt',
            });
            soundEngine.shot(true);
            this.spawnBurst(mx, my + 18, mod.accentColor, 7);
          }
        }
      } else if (mod.kind === 'wing_turret') {
        mod.actionTimer -= actionDt;
        if (mod.actionTimer <= 0) {
          mod.actionTimer = boss.bossPhase === 2 ? 2.5 : 3.3;
          const boltDmg = this.applyOverheatOutgoing(Math.round(boss.damage * 0.36), mod.lane);
          this.enemyBolts.push({
            x: mx,
            y: my + 18,
            vy: 260,
            damage: boltDmg,
            lane: mod.lane,
            color: mod.accentColor,
            kind: 'plasma',
          });
          this.spawnBurst(mx, my + 18, mod.accentColor, 5);
        }
      }
    }

    // Boss-specific active patterns (Vulnerable lane switching)
    if (
      boss.type === 'boss_perimeter' ||
      boss.type === 'boss_architect' ||
      boss.type === 'boss_prism' ||
      boss.type === 'boss_chronos' ||
      boss.type === 'boss_stormbird' ||
      boss.type === 'boss_chronos_x' ||
      boss.type === 'boss_stardevourer' ||
      boss.type === 'boss_nexus_abs' ||
      boss.type === 'boss_phantom_dreadnought' ||
      boss.type === 'boss_mirror_emperor' ||
      boss.type === 'boss_triple_singularity' ||
      boss.type === 'boss_high_inquisitor' ||
      boss.type === 'boss_primal_source'
    ) {
      boss.bossPatternTimer -= actionDt;
      if (boss.bossPatternTimer <= 0) {
        const interval =
          boss.type === 'boss_perimeter'
            ? 5.5
            : boss.type === 'boss_architect'
              ? boss.bossPhase === 2
                ? 6.4
                : 8.0
              : boss.bossPhase === 2
                ? 5.2
                : 6.4;
        boss.bossPatternTimer = interval;
        const others = ([0, 1, 2] as const).filter((l) => l !== boss.bossVulnerableLane);
        const nextVuln = others[Math.floor(Math.random() * others.length)];
        boss.bossVulnerableLane = nextVuln;
        boss.bossShieldedLanes = ([0, 1, 2] as const).filter((l) => l !== nextVuln);
        if (boss.type === 'boss_chronos' || boss.type === 'boss_chronos_x') {
          boss.bossCryoLane = boss.bossShieldedLanes[0] ?? 0;
        }
        boss.bossReconfigFlash = 0.55;
        this.spawnBurst(LANE_CENTERS[nextVuln], boss.y + 18, '#FDE047', 12);
        this.spawnFloatingText(
          LANE_CENTERS[nextVuln],
          boss.y + 42,
          'УЯЗВИМАЯ ЛИНИЯ!',
          '#FDE047',
          0.95
        );
      }
    }

    // Engineer / Hydra / Corrosion Hydra / Swarm Smith hangar regeneration while any hangar stays intact
    if (
      boss.type === 'boss_engineer' ||
      boss.type === 'boss_hydra' ||
      boss.type === 'boss_corrosion_hydra' ||
      boss.type === 'boss_swarm_smith'
    ) {
      const aliveHangars = boss.bossModules.some((m) => !m.destroyed && m.kind === 'hangar');
      if (aliveHangars && boss.hp < boss.maxHp) {
        boss.bossRegenTimer -= actionDt;
        if (boss.bossRegenTimer <= 0) {
          boss.bossRegenTimer = 4.0;
          const healAmt = Math.round(boss.maxHp * 0.02);
          boss.hp = Math.min(boss.maxHp, boss.hp + healAmt);
          soundEngine.medicHeal();
          this.effects.push({
            kind: 'heal_ring',
            timer: 0,
            duration: 0.45,
            x: boss.x,
            y: boss.y,
            color: '#34D399',
          });
          this.spawnFloatingText(boss.x, boss.y - 26, `+${healAmt} РЕМОНТ`, '#34D399', 0.92);
        }
      }
    }

    // Cryo / Chronos / Magnet Colossus / Chronos X / Arsenal / Ice Leviathan freeze & shards
    if (
      boss.type === 'boss_cryo' ||
      boss.type === 'boss_chronos' ||
      boss.type === 'boss_magnet_colossus' ||
      boss.type === 'boss_chronos_x' ||
      boss.type === 'boss_arsenal' ||
      boss.type === 'boss_ice_leviathan'
    ) {
      if (boss.type === 'boss_cryo' || boss.type === 'boss_magnet_colossus' || boss.type === 'boss_ice_leviathan') {
        boss.bossPatternTimer -= actionDt;
        if (boss.bossPatternTimer <= 0) {
          boss.bossPatternTimer = boss.omega ? 5.0 : 6.2;
          const others = ([0, 1, 2] as const).filter((l) => l !== boss.bossCryoLane);
          boss.bossCryoLane = others[Math.floor(Math.random() * others.length)];
          boss.bossReconfigFlash = 0.45;
          this.spawnFloatingText(
            LANE_CENTERS[boss.bossCryoLane],
            boss.y + 42,
            boss.type === 'boss_magnet_colossus' ? 'МАГНИТНОЕ ПОЛЕ' : 'ЛЕДЯНОЙ ЛУЧ',
            '#7DD3FC',
            0.95
          );
        }
      }
      boss.bossShardTimer -= actionDt;
      if (boss.bossShardTimer <= 0) {
        boss.bossShardTimer =
          boss.bossPhase === 2 ? 2.5 : 3.1;
        const targetLanes = ([0, 1, 2] as const).filter((l) => l !== boss.bossCryoLane);
        const shardHp = Math.max(18, Math.round(this.getHeroBaseDamage() * 1.45));
        for (const sl of targetLanes) {
          this.enemyBolts.push({
            id: this.entityCounter++,
            x: LANE_CENTERS[sl],
            y: boss.y + 34,
            vy: boss.type === 'boss_arsenal' ? 128 : 102,
            damage: this.applyOverheatOutgoing(Math.round(boss.damage * 0.48), sl),
            lane: sl,
            color: boss.type === 'boss_arsenal' ? '#FB7185' : '#7DD3FC',
            destructible: true,
            hp: shardHp,
            maxHp: shardHp,
            radius: 14,
            hitFlash: 0,
            kind: boss.type === 'boss_arsenal' ? 'mortar_shell' : 'ice_shard',
          });
        }
        this.spawnFloatingText(
          boss.x,
          boss.y + 36,
          boss.type === 'boss_arsenal' ? 'РАКЕТНЫЙ ЗАЛП' : 'ЛЕДЯНЫЕ ОСКОЛКИ',
          '#BAE6FD',
          0.85
        );
      }
    }

    // Helios cooled-core counterattack window timer
    if (boss.type === 'boss_helios' && boss.bossHeliosStage === 3) {
      boss.bossPatternTimer -= actionDt;
      if (boss.bossPatternTimer <= 0) {
        boss.bossHeliosStage = 0;
        boss.bossVulnerableLane = null;
        boss.bossCastLabel = null;
        boss.attackCooldown = 1.6;
        boss.bossReconfigFlash = 0.4;
      }
    }

    // Periodic minion summons for support bosses (outside module spawns)
    if (
      boss.type === 'boss_cryo' ||
      boss.type === 'boss_architect' ||
      boss.type === 'boss_void' ||
      boss.type === 'boss_helios' ||
      boss.type === 'boss_omega' ||
      boss.type === 'boss_prism' ||
      boss.type === 'boss_singularity' ||
      boss.type === 'boss_magnetar' ||
      boss.type === 'boss_crimson' ||
      boss.type === 'boss_chronos' ||
      boss.type === 'boss_eternity' ||
      boss.type === 'boss_vulcan' ||
      boss.type === 'boss_stormbird' ||
      boss.type === 'boss_matriarch' ||
      boss.type === 'boss_corrosion_hydra' ||
      boss.type === 'boss_magnet_colossus' ||
      boss.type === 'boss_arsenal' ||
      boss.type === 'boss_chronos_x' ||
      boss.type === 'boss_megaconveyor' ||
      boss.type === 'boss_stardevourer' ||
      boss.type === 'boss_nexus_abs' ||
      boss.type.startsWith('boss_ice_') ||
      boss.type.startsWith('boss_phantom_') ||
      boss.type.startsWith('boss_energy_') ||
      boss.type.startsWith('boss_mirror_') ||
      boss.type.startsWith('boss_titan_') ||
      boss.type.startsWith('boss_swarm_') ||
      boss.type.startsWith('boss_triple_') ||
      boss.type.startsWith('boss_entropy_') ||
      boss.type.startsWith('boss_high_') ||
      boss.type.startsWith('boss_primal_') ||
      (boss.type === 'boss_core' && boss.bossPhase === 2)
    ) {
      boss.summonCooldown -= actionDt;
      if (boss.summonCooldown <= 0) {
        const flankLanes: [0 | 1 | 2, 0 | 1 | 2] = [0, 2];
        if (boss.type === 'boss_cryo') {
          boss.summonCooldown = 8.2;
          this.spawnEnemy('medic', flankLanes[0], false);
          this.spawnEnemy('phase_jumper', flankLanes[1], false);
          this.spawnFloatingText(boss.x, boss.y + 34, 'РЕМОНТНЫЙ ОТРЯД', '#38BDF8', 0.9);
        } else if (boss.type === 'boss_ice_leviathan') {
          boss.summonCooldown = boss.omega ? 6.2 : 7.4;
          this.spawnEnemy('cryo_drone', flankLanes[0], Boolean(boss.omega));
          this.spawnEnemy('warper', flankLanes[1], false);
        } else if (boss.type === 'boss_phantom_dreadnought') {
          boss.summonCooldown = boss.omega ? 6.0 : 7.2;
          this.spawnEnemy('warper', flankLanes[0], Boolean(boss.omega));
          this.spawnEnemy('stealth', flankLanes[1], false);
        } else if (boss.type === 'boss_energy_devourer') {
          boss.summonCooldown = boss.omega ? 6.0 : 7.2;
          this.spawnEnemy('siphon', flankLanes[0], Boolean(boss.omega));
          this.spawnEnemy('volatile', flankLanes[1], false);
        } else if (boss.type === 'boss_mirror_emperor') {
          boss.summonCooldown = boss.omega ? 6.0 : 7.2;
          this.spawnEnemy('reflector', flankLanes[0], Boolean(boss.omega));
          this.spawnEnemy('linker', flankLanes[1], false);
        } else if (boss.type === 'boss_titan_rammer') {
          boss.summonCooldown = boss.omega ? 6.4 : 7.5;
          this.spawnEnemy('rammer', flankLanes[0], Boolean(boss.omega));
          this.spawnEnemy('parasite', flankLanes[1], false);
        } else if (boss.type === 'boss_swarm_smith') {
          boss.summonCooldown = boss.omega ? 6.4 : 7.5;
          this.spawnEnemy('brood_queen', flankLanes[0], false);
          this.spawnEnemy('volatile', flankLanes[1], Boolean(boss.omega));
        } else if (boss.type === 'boss_triple_singularity') {
          boss.summonCooldown = boss.omega ? 5.8 : 7.0;
          this.spawnEnemy('linker', flankLanes[0], Boolean(boss.omega));
          this.spawnEnemy('warper', flankLanes[1], true);
        } else if (boss.type === 'boss_entropy_lord') {
          boss.summonCooldown = boss.omega ? 5.8 : 7.0;
          this.spawnEnemy('volatile', flankLanes[0], true);
          this.spawnEnemy('siphon', flankLanes[1], Boolean(boss.omega));
        } else if (boss.type === 'boss_high_inquisitor') {
          boss.summonCooldown = boss.omega ? 5.8 : 6.8;
          this.spawnEnemy('nexus_guard', flankLanes[0], Boolean(boss.omega));
          this.spawnEnemy('reflector', flankLanes[1], true);
        } else if (boss.type === 'boss_primal_source') {
          boss.summonCooldown = boss.bossSubPhase3 ? 5.0 : 6.2;
          this.spawnEnemy(boss.bossSubPhase3 ? 'nexus_guard' : 'warper', flankLanes[0], true);
          this.spawnEnemy(boss.bossSubPhase3 ? 'brood_queen' : 'siphon', flankLanes[1], true);
        } else if (boss.type === 'boss_architect') {
          boss.summonCooldown = boss.bossPhase === 2 ? 6.8 : 8.2;
          this.spawnEnemy(boss.bossPhase === 2 ? 'sapper' : 'phase_jumper', flankLanes[0], false);
          this.spawnEnemy(boss.bossPhase === 2 ? 'medic' : 'sapper', flankLanes[1], false);
          this.spawnFloatingText(boss.x, boss.y + 34, 'ГВАРДИЯ ШПИЛЯ', '#34D399', 0.9);
        } else if (boss.type === 'boss_void' || boss.type === 'boss_stardevourer') {
          boss.summonCooldown = boss.bossPhase === 2 ? 6.5 : 8.0;
          this.spawnEnemy(boss.bossPhase === 2 ? 'phase_jumper' : 'sniper', flankLanes[0], false);
          this.spawnEnemy(boss.bossPhase === 2 ? 'leech' : 'phase_jumper', flankLanes[1], false);
        } else if (boss.type === 'boss_helios') {
          boss.summonCooldown = 8.2;
          this.spawnEnemy('juggernaut', flankLanes[0], false);
          this.spawnEnemy('sniper', flankLanes[1], false);
          this.spawnFloatingText(boss.x, boss.y + 34, 'КОРОНА ГЕЛИОСА', '#FB923C', 0.9);
        } else if (boss.type === 'boss_omega') {
          boss.summonCooldown = boss.bossPhase === 2 ? 6.2 : 8.0;
          this.spawnEnemy(boss.bossPhase === 2 ? 'sapper' : 'sniper', flankLanes[0], boss.bossPhase === 2);
          this.spawnEnemy(boss.bossPhase === 2 ? 'medic' : 'phase_jumper', flankLanes[1], boss.bossPhase === 2);
          this.spawnFloatingText(boss.x, boss.y + 34, 'ПРОТОКОЛ ОМЕГА', '#F472B6', 0.9);
        } else if (boss.type === 'boss_vulcan') {
          boss.summonCooldown = 7.4;
          this.spawnEnemy('berserker', flankLanes[0], boss.bossPhase === 2);
          this.spawnEnemy('sapper', flankLanes[1], false);
        } else if (boss.type === 'boss_stormbird') {
          boss.summonCooldown = 7.2;
          this.spawnEnemy('phase_jumper', flankLanes[0], false);
          this.spawnEnemy('jammer', flankLanes[1], false);
        } else if (boss.type === 'boss_matriarch') {
          boss.summonCooldown = 7.0;
          this.spawnEnemy('stealth', flankLanes[0], boss.bossPhase === 2);
          this.spawnEnemy('stealth', flankLanes[1], false);
        } else if (boss.type === 'boss_corrosion_hydra') {
          boss.summonCooldown = 7.2;
          this.spawnEnemy('splitter', flankLanes[0], false);
          this.spawnEnemy('leech', flankLanes[1], false);
        } else if (boss.type === 'boss_magnet_colossus') {
          boss.summonCooldown = 7.2;
          this.spawnEnemy('shield_proj', flankLanes[0], false);
          this.spawnEnemy('breaker', flankLanes[1], false);
        } else if (boss.type === 'boss_arsenal') {
          boss.summonCooldown = 7.2;
          this.spawnEnemy('mortar', flankLanes[0], false);
          this.spawnEnemy('sniper', flankLanes[1], boss.bossPhase === 2);
        } else if (boss.type === 'boss_chronos_x' || boss.type === 'boss_chronos') {
          boss.summonCooldown = 6.8;
          this.spawnEnemy('chrono', flankLanes[0], boss.bossPhase === 2);
          this.spawnEnemy('mirror', flankLanes[1], false);
        } else if (boss.type === 'boss_megaconveyor') {
          boss.summonCooldown = 6.5;
          this.spawnEnemy('incubator', flankLanes[0], false);
          this.spawnEnemy('splitter', flankLanes[1], true);
        } else if (boss.type === 'boss_nexus_abs') {
          boss.summonCooldown = boss.bossSubPhase3 ? 5.2 : 6.4;
          this.spawnEnemy(boss.bossSubPhase3 ? 'breaker' : 'mirror', flankLanes[0], true);
          this.spawnEnemy(boss.bossSubPhase3 ? 'commander' : 'chrono', flankLanes[1], true);
        } else if (boss.type === 'boss_prism' || boss.type === 'boss_singularity' || boss.type === 'boss_magnetar' || boss.type === 'boss_crimson' || boss.type === 'boss_eternity') {
          boss.summonCooldown = boss.bossPhase === 2 ? 6.0 : 7.4;
          this.spawnEnemy('juggernaut', flankLanes[0], boss.bossPhase === 2);
          this.spawnEnemy('sapper', flankLanes[1], false);
        } else {
          boss.summonCooldown = 7.4;
          flankLanes.forEach((l) => this.spawnEnemy('sapper', l, false));
          this.spawnFloatingText(boss.x, boss.y + 34, 'ПРИЗЫВ САПЁРОВ', '#EF4444', 0.9);
        }
      }
    }

    // Telegraphed lane slam / laser / solar flare / Chronos X rewind cast execution
    if (boss.telegraphLanes.length > 0) {
      boss.telegraphTimer += actionDt;
      if (boss.telegraphTimer >= boss.telegraphDuration) {
        if (boss.type === 'boss_chronos_x' && boss.bossCastInterruptible) {
          const heal = Math.round(boss.maxHp * 0.15);
          boss.hp = Math.min(boss.maxHp, boss.hp + heal);
          this.spawnFloatingText(boss.x, boss.y - 28, `ОТКАТ +${heal} ОЗ!`, '#A78BFA', 1.2);
          soundEngine.medicHeal();
        } else {
          for (const l of boss.telegraphLanes) {
            this.effects.push({
              kind: 'boss_slam',
              timer: 0,
              duration: 0.45,
              lane: l,
              color: bossColor,
            });
          }
          const totalDmg =
            boss.telegraphLanes.length > 1 ? Math.round(boss.damage * 1.3) : boss.damage;
          const dmg = this.applyOverheatOutgoing(totalDmg, boss.telegraphLanes[0]);
          if (boss.bossCastInterruptible && this.bastionShield > 0) {
            const absorbed = Math.min(this.bastionShield, Math.round(dmg * 0.65));
            this.bastionShield = Math.max(0, this.bastionShield - absorbed);
            soundEngine.bastionHit(true);
            this.spawnBurst(WORLD_W / 2, BASTION_Y - 12, '#38BDF8', 16);
            this.spawnFloatingText(WORLD_W / 2, BASTION_Y - 22, 'ЛАЗЕР ЗАБЛОКИРОВАН!', '#7DD3FC', 1.15);
            this.emitHud();
          } else {
            this.damageBastion(dmg);
          }
        }
        this.triggerShake(9);
        boss.telegraphLanes = [];
        boss.telegraphTimer = 0;
        boss.bossCastLabel = null;
        boss.bossCastInterruptible = false;
        boss.bossInterruptDamage = 0;

        if (boss.type === 'boss_helios') {
          if (boss.bossHeliosStage < 2) {
            boss.bossHeliosStage = (boss.bossHeliosStage + 1) as 0 | 1 | 2 | 3;
            boss.attackCooldown = 0.55;
          } else {
            boss.bossHeliosStage = 3;
            boss.bossVulnerableLane = 1;
            boss.bossPatternTimer = 4.6;
            boss.bossCastLabel = 'ЯДРО ОСТЫЛО · КОНТРАТАКА!';
            boss.bossReconfigFlash = 0.6;
            this.spawnFloatingText(boss.x, boss.y + 42, 'ОСТЫВАНИЕ ЯДРА! БЕЙТЕ ПО ЦЕНТРУ!', '#FDE047', 1.05);
            boss.attackCooldown = 4.8;
          }
        } else {
          boss.attackCooldown = boss.bossPhase === 2 ? 3.2 : 4.4;
        }
      }
    } else if (!(boss.type === 'boss_helios' && boss.bossHeliosStage === 3)) {
      boss.attackCooldown -= actionDt;
      if (boss.attackCooldown <= 0) {
        boss.telegraphTimer = 0;
        boss.bossInterruptDamage = 0;

        if (boss.type === 'boss_helios') {
          const flareLane = boss.bossHeliosStage as 0 | 1 | 2;
          boss.telegraphLanes = [flareLane];
          boss.telegraphDuration = 1.65;
          boss.bossCastLabel = `СОЛНЕЧНАЯ ВСПЫШКА · ЛИНИЯ ${flareLane + 1}`;
          boss.bossCastInterruptible = false;
        } else if (boss.type === 'boss_chronos_x' && boss.hp < boss.maxHp * 0.85 && Math.random() < 0.45) {
          boss.telegraphLanes = [1];
          boss.telegraphDuration = 3.2;
          boss.bossCastLabel = 'ОТКАТ ВРЕМЕНИ (СБИВАЙ ЦЕНТР!)';
          boss.bossCastInterruptible = true;
        } else if (
          boss.type === 'boss_core' ||
          boss.type === 'boss_crimson' ||
          boss.type === 'boss_nexus_abs' ||
          boss.type === 'boss_energy_devourer' ||
          boss.type === 'boss_entropy_lord'
        ) {
          const safeLane = Math.floor(Math.random() * 3) as 0 | 1 | 2;
          boss.telegraphLanes = ([0, 1, 2] as const).filter((l) => l !== safeLane);
          boss.telegraphDuration = boss.bossPhase === 2 ? 2.6 : 3.0;
          boss.bossCastLabel = 'ДВОЙНОЙ ЛАЗЕР (СБИВАЙ ЯДРО!)';
          boss.bossCastInterruptible = true;
        } else if (
          boss.bossPhase === 2 &&
          boss.type !== 'boss_perimeter' &&
          boss.type !== 'boss_engineer' &&
          boss.type !== 'boss_cryo'
        ) {
          const safeLane = Math.floor(Math.random() * 3) as 0 | 1 | 2;
          boss.telegraphLanes = ([0, 1, 2] as const).filter((l) => l !== safeLane);
          boss.telegraphDuration = 2.05;
          boss.bossCastLabel = 'МОЩНЫЙ ЗАЛП ПО ЛИНИЯМ';
          boss.bossCastInterruptible = false;
        } else {
          const strikeLane =
            boss.bossVulnerableLane !== null && Math.random() < 0.55
              ? boss.bossVulnerableLane
              : (Math.floor(Math.random() * 3) as 0 | 1 | 2);
          boss.telegraphLanes = [strikeLane];
          boss.telegraphDuration = boss.bossPhase === 2 ? 2.0 : 2.35;
          boss.bossCastLabel = `ЭНЕРГОУДАР · ЛИНИЯ ${strikeLane + 1}`;
          boss.bossCastInterruptible = false;
        }
        soundEngine.bossWarning();
      }
    }
  }

  private updateProjectiles(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (p.homing) {
        const tgt =
          p.targetKind === 'field_object'
            ? this.fieldObjects.find((f) => f.id === p.targetId)
            : this.enemies.find((e) => e.id === p.targetId) ||
              this.enemies.filter((e) => e.y > 10 && e.lane === p.lane).sort((a, b) => b.y - a.y)[0];
        if (tgt) {
          const dx = tgt.x - p.x;
          const dy = tgt.y - p.y;
          const dist = Math.hypot(dx, dy) || 1;
          const spd = Math.hypot(p.vx, p.vy) || 640;
          p.vx += ((dx / dist) * spd - p.vx) * Math.min(1, dt * 11);
          p.vy += ((dy / dist) * spd - p.vy) * Math.min(1, dt * 11);
        }
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.x < -30 || p.x > WORLD_W + 30 || p.y < -40 || p.y > WORLD_H + 30) {
        this.projectiles.splice(i, 1);
        continue;
      }

      let hit = false;

      // 1. Destructible Cryo/Chronos ice shards & mortar shells on projectile lane
      for (let bi = this.enemyBolts.length - 1; bi >= 0; bi--) {
        const b = this.enemyBolts[bi];
        if (!b.destructible || (!p.isRicochet && b.lane !== p.lane)) continue;
        if (b.id !== undefined && p.hitBoltIds?.has(b.id)) continue;
        if (Math.hypot(p.x - b.x, p.y - b.y) < (b.radius ?? 14) + 8) {
          this.damageIceShard(b, p.damage, p.isIntercept);
          if (!p.isRicochet && p.pierceLeft > 1) {
            p.pierceLeft -= 1;
            p.isIntercept = false;
            if (b.id !== undefined) {
              if (!p.hitBoltIds) p.hitBoltIds = new Set();
              p.hitBoltIds.add(b.id);
            }
          } else {
            this.projectiles.splice(i, 1);
            hit = true;
            break;
          }
        }
      }
      if (hit) continue;

      // 2. Interactive field objects
      if (p.targetKind === 'field_object') {
        const fo = this.fieldObjects.find((o) => o.id === p.targetId);
        if (fo && Math.hypot(p.x - fo.x, p.y - fo.y) < 23) {
          this.damageFieldObject(fo, p.damage);
          this.projectiles.splice(i, 1);
          hit = true;
        }
      }
      if (hit) continue;

      // 3. Destructible boss side modules (lanes 0 & 2) & enemies/boss hull
      for (const e of [...this.enemies]) {
        if (p.hitIds.has(e.id)) continue;

        if (e.isBoss && !p.isRicochet) {
          const mod = e.bossModules.find((m) => !m.destroyed && m.lane === p.lane);
          if (mod) {
            const mx = LANE_CENTERS[mod.lane];
            const my = e.y + 18;
            if (Math.abs(p.x - mx) < 28 && Math.abs(p.y - my) < 28) {
              p.hitIds.add(e.id);
              const dmg = this.applyLaneIncomingModifiers(p.damage, p.lane, p.isCrit);
              this.damageBossModule(e, mod, dmg, p.fromOverdrive, p.isIntercept);
              if (p.weaponArcProc) {
                p.weaponArcProc = false;
                this.triggerWeaponArc(mx, my, p.lane, dmg, e.id);
              }
              if (p.chainLightningStacks > 0) {
                this.triggerChainLightning(e, p.chainLightningStacks);
                p.chainLightningStacks = 0;
              }
              this.projectiles.splice(i, 1);
              hit = true;
              break;
            }
            continue;
          }
        }

        // Primary shots strictly hit enemies on their own lane (or 3-lane boss hull on any lane)
        if (!p.isRicochet && !e.isBoss && e.lane !== p.lane) continue;

        const isHit = e.isBoss
          ? p.isRicochet
            ? Math.abs(p.x - e.x) < 130 && Math.abs(p.y - e.y) < e.radius + 14
            : Math.abs(p.x - LANE_CENTERS[p.lane]) < 36 && Math.abs(p.y - (e.y + 8)) < e.radius + 12
          : Math.hypot(p.x - e.x, p.y - e.y) < e.radius + 7;

        if (isHit) {
          p.hitIds.add(e.id);
          const hitLane = e.isBoss ? p.lane : e.lane;
          let rawShotDmg = p.damage;
          if (p.cryoBonusVsSlowed && e.slowTimer > 0) {
            rawShotDmg = Math.round(rawShotDmg * (1 + p.cryoBonusVsSlowed));
          }
          const dmg = this.applyLaneIncomingModifiers(rawShotDmg, hitLane, p.isCrit);
          const prevHp = e.hp;
          this.damageEnemy(
            e,
            dmg,
            p.fromOverdrive,
            p.isCrit,
            p.isIntercept,
            hitLane,
            p.armorPierce
          );

          if ((this.upgradeStacks['slow'] || 0) > 0) {
            e.slowTimer = Math.max(e.slowTimer, 2.0);
          }
          if (p.cryoSlowDuration) {
            e.slowTimer = Math.max(e.slowTimer, p.cryoSlowDuration);
          }
          if (p.knockbackPower && !e.isBoss && e.hp > 0) {
            e.y = Math.max(24, e.y - p.knockbackPower);
          }
          if (p.acidDuration && !p.isRicochet) {
            e.acidMeltTimer = Math.max(e.acidMeltTimer, p.acidDuration);
            this.acidPools.push({
              lane: hitLane,
              x: LANE_CENTERS[hitLane],
              y: e.isBoss ? e.y + 18 : e.y,
              radius: 56,
              timer: p.acidDuration,
              tickTimer: 0.4,
              dmg: Math.max(4, Math.round(dmg * 0.25)),
            });
          }

          // Quantum splitter shards on kill
          if (p.splitOnKillCount && prevHp > 0 && e.hp <= 0 && !e.isBoss) {
            for (let s = 0; s < p.splitOnKillCount; s++) {
              const offset = (s - (p.splitOnKillCount - 1) / 2) * 14;
              this.projectiles.push({
                id: this.entityCounter++,
                x: e.x + offset,
                y: e.y - 8,
                vx: offset * 2.2,
                vy: -620,
                damage: Math.max(6, Math.round(dmg * 0.55)),
                isCrit: false,
                isIntercept: false,
                targetId: 0,
                targetKind: 'enemy',
                lane: hitLane,
                isRicochet: true,
                ricochetsLeft: 0,
                chainLightningStacks: 0,
                pierceLeft: 1,
                splashRadius: 0,
                splashMult: 0,
                weaponArcProc: false,
                armorPierce: p.armorPierce,
                hitIds: new Set([e.id]),
                color: '#2DD4BF',
                fromTurret: true,
                fromOverdrive: false,
              });
            }
          }

          // Exotic: Astral Helix vulnerability mark on hit
          if (p.vulnerabilizeOnHit && e.hp > 0) {
            e.vulnerableTimer = Math.max(e.vulnerableTimer, 3.0);
            e.vulnerableBonus = Math.max(e.vulnerableBonus, p.vulnerabilizeOnHit);
          }

          // Exotic: Chrono Reaver execution below threshold
          if (p.executeThreshold && !e.isBoss && e.hp > 0 && e.hp / e.maxHp <= p.executeThreshold) {
            this.spawnFloatingText(e.x, e.y - 22, 'КАЗНЬ!', '#2DD4BF', 1.05);
            this.damageEnemy(e, e.hp + 999, true, true, false, hitLane, 1);
          }

          // Exotic: Chrono Reaver cooldown refund on kill
          if (p.cooldownRefundOnKill && prevHp > 0 && e.hp <= 0) {
            for (const eq of this.equippedSkills) {
              if ((this.skillCooldowns[eq] ?? 0) > 0) {
                this.skillCooldowns[eq] = Math.max(0, (this.skillCooldowns[eq] ?? 0) - p.cooldownRefundOnKill);
              }
            }
          }

          // Nova Rifle / Beyond Catalyst periodic shockwave
          if (p.novaExplosion && !p.isRicochet) {
            const nx = e.isBoss ? LANE_CENTERS[hitLane] : e.x;
            const ny = e.isBoss ? e.y + 12 : e.y;
            const isBeyondNova = p.weaponId === 'beyond_catalyst';
            const novaRadius = isBeyondNova ? 170 : 96;
            this.effects.push({ kind: 'nova_ring', timer: 0, duration: 0.38, x: nx, y: ny, radius: novaRadius, color: '#FDE047' });
            for (const other of [...this.enemies]) {
              if (
                other.id !== e.id &&
                (isBeyondNova || other.isBoss || other.lane === hitLane) &&
                Math.hypot(other.x - nx, other.y - ny) < (isBeyondNova ? 180 : 105)
              ) {
                this.damageEnemy(other, Math.round(dmg * (isBeyondNova ? 0.78 : 0.65)), true, false, false, other.lane, p.armorPierce);
              }
            }
          }

          // AoE splash along the same lane (plus Singularity Cannon gravitational pull)
          if (p.splashRadius > 0 && !p.isRicochet) {
            const splashOriginX = e.isBoss ? LANE_CENTERS[hitLane] : e.x;
            const splashOriginY = e.isBoss ? e.y + 12 : e.y;
            const splashDmg = Math.max(1, Math.round(dmg * p.splashMult));
            this.effects.push({
              kind: 'plasma_splash',
              timer: 0,
              duration: 0.22,
              x: splashOriginX,
              y: splashOriginY,
              radius: p.splashRadius,
              color: p.color,
            });
            this.spawnBurst(splashOriginX, splashOriginY, p.color, 6);
            for (const other of [...this.enemies]) {
              if (other.id === e.id || other.isBoss || other.lane !== hitLane) continue;
              if (Math.hypot(other.x - splashOriginX, other.y - splashOriginY) <= p.splashRadius) {
                if (p.singularityPull) {
                  other.y = Math.max(24, other.y + (splashOriginY - other.y) * 0.45);
                  other.slowTimer = Math.max(other.slowTimer, 1.2);
                }
                this.damageEnemy(
                  other,
                  splashDmg,
                  false,
                  false,
                  false,
                  other.lane,
                  p.armorPierce
                );
              }
            }
          }

          // Arc Projector every-3rd-shot adjacent lane arc
          if (p.weaponArcProc) {
            p.weaponArcProc = false;
            const arcOriginX = e.isBoss ? LANE_CENTERS[hitLane] : e.x;
            const arcOriginY = e.isBoss ? e.y + 12 : e.y;
            this.triggerWeaponArc(arcOriginX, arcOriginY, hitLane, dmg, e.id);
          }

          // Chain lightning arcs AFTER primary hit
          if (p.chainLightningStacks > 0) {
            this.triggerChainLightning(e, p.chainLightningStacks);
            p.chainLightningStacks = 0;
          }

          // Guaranteed adjacent ricochet (Ricochet Disc weapon)
          if (p.guaranteedRicochetMult && !p.isRicochet) {
            const adj = this.enemies
              .filter((other) => !p.hitIds.has(other.id) && other.y > 0 && other.lane !== hitLane)
              .sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y))[0];
            if (adj) {
              const dx = adj.x - p.x;
              const dy = adj.y - p.y;
              const d = Math.hypot(dx, dy) || 1;
              this.projectiles.push({
                ...p,
                id: this.entityCounter++,
                isRicochet: true,
                guaranteedRicochetMult: undefined,
                ricochetsLeft: 0,
                damage: Math.max(4, Math.round(dmg * p.guaranteedRicochetMult)),
                vx: (dx / d) * 640,
                vy: (dy / d) * 640,
                hitIds: new Set([...p.hitIds]),
              });
            }
          }

          // Rail / Sniper piercing
          if (!p.isRicochet && !e.isBoss && p.pierceLeft > 1) {
            p.pierceLeft -= 1;
            p.isIntercept = false;
            this.spawnBurst(p.x, p.y, '#FACC15', 4);
            break;
          }

          if (p.ricochetsLeft > 0) {
            const nextTarget = this.enemies
              .filter(
                (other) => !p.hitIds.has(other.id) && Math.hypot(other.x - e.x, other.y - e.y) < 185
              )
              .sort(
                (a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y)
              )[0];
            if (nextTarget) {
              p.ricochetsLeft -= 1;
              p.isRicochet = true;
              p.isIntercept = false;
              p.damage = Math.max(4, Math.round(p.damage * 0.6));
              p.targetId = nextTarget.id;
              p.targetKind = 'enemy';
              const dx = nextTarget.x - p.x;
              const dy = nextTarget.y - p.y;
              const d = Math.hypot(dx, dy) || 1;
              p.vx = (dx / d) * 620;
              p.vy = (dy / d) * 620;
              hit = true;
              break;
            }
          }

          this.projectiles.splice(i, 1);
          hit = true;
          break;
        }
      }
    }
  }

  private triggerWeaponArc(
    originX: number,
    originY: number,
    originLane: 0 | 1 | 2,
    baseHitDmg: number,
    excludeEnemyId: number
  ) {
    const adjacentTarget = this.enemies
      .filter(
        (other) =>
          other.id !== excludeEnemyId &&
          !other.isBoss &&
          other.y > 0 &&
          Math.abs(other.lane - originLane) === 1
      )
      .sort(
        (a, b) =>
          Math.hypot(a.x - originX, a.y - originY) - Math.hypot(b.x - originX, b.y - originY)
      )[0];
    const fallbackTarget =
      adjacentTarget ||
      this.enemies
        .filter((other) => other.id !== excludeEnemyId && other.y > 0 && other.lane !== originLane)
        .sort(
          (a, b) =>
            Math.hypot(a.x - originX, a.y - originY) - Math.hypot(b.x - originX, b.y - originY)
        )[0];

    if (!fallbackTarget) return;

    const arcDmg = Math.max(1, Math.round(baseHitDmg * 0.4));
    this.effects.push({
      kind: 'lightning_arc',
      timer: 0,
      duration: 0.2,
      points: [
        { x: originX, y: originY },
        { x: fallbackTarget.x, y: fallbackTarget.y },
      ],
      color: '#A78BFA',
    });
    this.damageEnemy(
      fallbackTarget,
      arcDmg,
      false,
      false,
      false,
      fallbackTarget.lane,
      this.weapon.armorPierce
    );
    fallbackTarget.slowTimer = Math.max(fallbackTarget.slowTimer, 1.4);
  }

  private applyLaneIncomingModifiers(dmg: number, lane: 0 | 1 | 2, isCrit: boolean): number {
    let mult = 1.0;
    if (this.sector.modifierType === 'overheat' && this.specialLane === lane) {
      mult *= 1.45;
    }
    if (this.sector.modifierType === 'cryo_storm' && this.specialLane === lane && isCrit) {
      mult *= 1.35;
    }
    return Math.round(dmg * mult);
  }

  private applyOverheatOutgoing(dmg: number, lane: 0 | 1 | 2): number {
    if (this.sector.modifierType === 'overheat' && this.specialLane === lane) {
      return Math.round(dmg * 1.45);
    }
    return dmg;
  }

  private damageEnemy(
    enemy: EnemyEntity,
    rawDmg: number,
    isSkill: boolean,
    isCrit: boolean,
    isIntercept = false,
    hitLane?: 0 | 1 | 2,
    weaponArmorPierce = 0
  ) {
    if (!this.enemies.includes(enemy)) return;

    if (enemy.isBoss && enemy.bossInvulnerable) {
      enemy.shieldFlash = 0.22;
      soundEngine.hitShield();
      this.spawnBurst(LANE_CENTERS[hitLane ?? 1], enemy.y + 18, '#C084FC', 4);
      if (isIntercept) {
        this.spawnFloatingText(enemy.x, enemy.y - 20, 'ЩИТ УЗЛОВ!', '#E9D5FF', 0.92);
      }
      return;
    }

    let finalDmg = rawDmg;
    let shielded = false;

    if ((enemy.type === 'shieldbearer' || enemy.type === 'nexus_guard') && !isSkill && enemy.acidMeltTimer <= 0) {
      const pierceBonus = (this.upgradeStacks['pierce'] || 0) * 0.16;
      const acidBeltWeaken = this.sector.modifierType === 'act2_acid_belt' ? 0.3 : 0;
      let mult = Math.min(1, (enemy.type === 'nexus_guard' ? 0.65 : 0.5) + pierceBonus + acidBeltWeaken);
      if (weaponArmorPierce > 0) {
        mult = 1 - (1 - mult) * (1 - Math.min(1, weaponArmorPierce));
      }
      if (isIntercept) {
        mult = 1 - (1 - mult) * 0.5;
      }
      finalDmg = Math.max(1, Math.round(rawDmg * mult));
      if (!isIntercept && weaponArmorPierce < 0.45 && mult < 0.9) shielded = true;
    } else if (
      (enemy.isBoss || enemy.type === 'juggernaut' || enemy.type === 'breaker' || enemy.type === 'nexus_guard') &&
      !isSkill &&
      (this.upgradeStacks['pierce'] || 0) > 0
    ) {
      finalDmg = Math.round(rawDmg * (1 + (this.upgradeStacks['pierce'] || 0) * 0.22));
    }

    // Reflector shield & Act II Mirror Prism brief shield
    if (!enemy.isBoss && enemy.reflectActive && !isSkill && !isIntercept && enemy.acidMeltTimer <= 0) {
      finalDmg = Math.max(1, Math.round(finalDmg * 0.55));
      shielded = true;
    }

    // Echo Nebula long-range haze reduction & Inquisition barrier lane
    if (!enemy.isBoss && !isSkill && this.sector.modifierType === 'act2_echo_nebula' && enemy.y < 210) {
      finalDmg = Math.max(1, Math.round(finalDmg * 0.8));
    }
    if (
      this.sector.modifierType === 'act2_inquisition' &&
      this.specialLane === (hitLane ?? enemy.lane) &&
      !isSkill
    ) {
      finalDmg = Math.max(1, Math.round(finalDmg * (isIntercept ? 1.35 : 0.75)));
      if (!isIntercept) shielded = true;
    }

    // Shield Projector nearby aura reduces damage by 35% (unless acid melted or skill)
    if (!enemy.isBoss && !isSkill && enemy.acidMeltTimer <= 0) {
      const protectedByProjector = this.enemies.some(
        (other) =>
          other.id !== enemy.id &&
          other.type === 'shield_proj' &&
          Math.hypot(other.x - enemy.x, other.y - enemy.y) < 120
      );
      if (protectedByProjector) {
        finalDmg = Math.max(1, Math.round(finalDmg * 0.65));
        shielded = true;
      }
    }

    if (enemy.isBoss) {
      const lane = hitLane ?? 1;
      const hasShieldGen = enemy.bossModules.some((m) => !m.destroyed && m.kind === 'shield_gen');
      if (enemy.bossVulnerableLane !== null && enemy.bossVulnerableLane === lane) {
        finalDmg = Math.round(finalDmg * 1.45);
      } else if (enemy.bossShieldedLanes.includes(lane) && !isSkill) {
        const mult = isIntercept ? 0.65 : 0.3;
        finalDmg = Math.max(1, Math.round(finalDmg * mult));
        if (!isIntercept) shielded = true;
      } else if (hasShieldGen && !isSkill) {
        const mult = isIntercept ? 0.72 : 0.45;
        finalDmg = Math.max(1, Math.round(finalDmg * mult));
        if (!isIntercept) shielded = true;
      }

      if (enemy.bossArmorShed) {
        finalDmg = Math.round(finalDmg * 1.2);
      }

      if (enemy.bossCastInterruptible && enemy.telegraphLanes.length > 0 && lane === 1) {
        enemy.bossInterruptDamage += finalDmg;
        if (enemy.bossInterruptDamage >= enemy.bossInterruptThreshold) {
          enemy.telegraphLanes = [];
          enemy.telegraphTimer = 0;
          enemy.bossCastLabel = null;
          enemy.bossCastInterruptible = false;
          enemy.bossInterruptDamage = 0;
          enemy.attackCooldown = 3.6;
          soundEngine.moduleDestroy();
          this.triggerShake(7.5);
          this.spawnBurst(enemy.x, enemy.y + 10, '#34D399', 18);
          this.spawnFloatingText(enemy.x, enemy.y + 34, 'КАСТ СБИТ!', '#34D399', 1.18);
        }
      }
    }

    if (enemy.vulnerableTimer > 0 && enemy.vulnerableBonus > 0) {
      finalDmg = Math.round(finalDmg * (1 + enemy.vulnerableBonus));
    }

    enemy.hp -= finalDmg;
    enemy.hitFlash = 0.075;
    enemy.recoilY = enemy.isBoss ? -1.8 : -3.0;

    // Linker splits 35% of taken damage evenly across up to 2 nearby allies
    if (enemy.type === 'linker' && enemy.hp > 0 && finalDmg > 8) {
      const linked = this.enemies
        .filter((o) => o.id !== enemy.id && !o.isBoss && Math.hypot(o.x - enemy.x, o.y - enemy.y) < 145)
        .slice(0, 2);
      if (linked.length > 0) {
        const share = Math.max(1, Math.round((finalDmg * 0.35) / linked.length));
        for (const ally of linked) {
          ally.hp -= share;
          ally.hitFlash = 0.06;
          this.effects.push({
            kind: 'lightning_arc',
            timer: 0,
            duration: 0.16,
            points: [
              { x: enemy.x, y: enemy.y },
              { x: ally.x, y: ally.y },
            ],
            color: '#22D3EE',
          });
        }
      }
    }

    // Warper blinks to another lane once when dropping below 50% HP
    if (enemy.type === 'warper' && !enemy.warped && enemy.hp > 0 && enemy.hp <= enemy.maxHp * 0.5) {
      enemy.warped = true;
      const others = ([0, 1, 2] as const).filter((l) => l !== enemy.lane);
      const nextLane = others[Math.floor(Math.random() * others.length)];
      this.spawnBurst(enemy.x, enemy.y, '#A78BFA', 8);
      enemy.lane = nextLane;
      enemy.x = LANE_CENTERS[nextLane];
      soundEngine.phaseBlink();
      this.spawnFloatingText(enemy.x, enemy.y - 16, 'ВАРП!', '#C084FC', 0.85);
    }

    if (enemy.type === 'mirror' && enemy.hp > 0 && !isIntercept && !isSkill) {
      enemy.hitCounter += 1;
      if (enemy.hitCounter % 3 === 0) {
        const others = ([0, 1, 2] as const).filter((l) => l !== enemy.lane);
        const nextLane = others[Math.floor(Math.random() * others.length)];
        this.spawnBurst(enemy.x, enemy.y, '#67E8F9', 6);
        enemy.lane = nextLane;
        enemy.x = LANE_CENTERS[nextLane];
        this.spawnFloatingText(enemy.x, enemy.y - 16, 'ЗЕРКАЛО', '#67E8F9', 0.8);
      }
    }

    if (isIntercept && !enemy.isBoss) {
      enemy.y = Math.max(24, enemy.y - 16);
    }

    const hitX = enemy.isBoss && hitLane !== undefined ? LANE_CENTERS[hitLane] : enemy.x;

    if (isIntercept) {
      this.triggerShake(3.8);
      this.spawnFloatingText(hitX, enemy.y - enemy.radius - 10, 'ПЕРЕХВАТ', '#2DD4BF', 0.92);
      this.spawnFloatingText(hitX, enemy.y - enemy.radius + 5, `${finalDmg}!`, '#FDE047', 1.22);
      this.spawnBurst(hitX, enemy.y, '#2DD4BF', 8);
      this.spawnShards(hitX, enemy.y, '#FDE047', 6);
    } else if (shielded) {
      enemy.shieldFlash = 0.24;
      soundEngine.hitShield();
      this.spawnFloatingText(hitX, enemy.y - enemy.radius, `${finalDmg} ЩИТ`, '#94A3B8', 0.85);
      this.spawnBurst(hitX, enemy.y + enemy.radius * 0.72, '#38BDF8', 5);
    } else if (isCrit) {
      this.triggerShake(3.0);
      this.vibrate(12);
      this.spawnFloatingText(hitX, enemy.y - enemy.radius, `${finalDmg}!`, '#FDE047', 1.16);
      this.spawnBurst(hitX, enemy.y, '#FDE047', 6);
      this.spawnShards(hitX, enemy.y, '#FDE047', 5);
    } else {
      this.spawnFloatingText(
        hitX + (Math.random() * 14 - 7),
        enemy.y - enemy.radius,
        `${finalDmg}`,
        isSkill ? '#38BDF8' : '#F8FAFC',
        0.95
      );
      this.spawnBurst(hitX, enemy.y, getEnemyShardColor(enemy.type, this.sector.palette.enemyPrimary), 3);
    }

    if (enemy.hp <= 0) {
      if (isIntercept) {
        this.interceptKillsInMatch += 1;
      }
      const idx = this.enemies.indexOf(enemy);
      if (idx !== -1) this.enemies.splice(idx, 1);
      this.onEnemyDefeated(enemy);
    }
  }

  private damageBossModule(
    boss: EnemyEntity,
    mod: BossModule,
    rawDmg: number,
    isSkill: boolean,
    isIntercept = false
  ) {
    if (!this.enemies.includes(boss) || mod.destroyed) return;
    const pierceBonus = !isSkill ? (this.upgradeStacks['pierce'] || 0) * 0.18 : 0;
    const finalDmg = Math.max(1, Math.round(rawDmg * (1 + pierceBonus)));
    mod.hp -= finalDmg;
    mod.hitFlash = 0.09;

    const mx = LANE_CENTERS[mod.lane];
    const my = boss.y + 18;

    if (isIntercept) {
      this.triggerShake(3.6);
      this.spawnFloatingText(mx, my - 24, 'ПЕРЕХВАТ', '#2DD4BF', 0.88);
      this.spawnFloatingText(mx, my - 10, `${finalDmg}!`, '#FDE047', 1.14);
      this.spawnBurst(mx, my, '#2DD4BF', 8);
    } else {
      this.spawnFloatingText(mx + (Math.random() * 10 - 5), my - 16, `${finalDmg}`, mod.accentColor, 0.92);
      this.spawnBurst(mx, my, mod.accentColor, 4);
    }

    if (mod.hp <= 0) {
      mod.hp = 0;
      mod.destroyed = true;
      this.bossModulesDestroyedInMatch += 1;
      soundEngine.moduleDestroy();
      this.triggerShake(9.5);
      this.spawnBurst(mx, my, mod.accentColor, 20);
      this.spawnShards(mx, my, mod.accentColor, 10);
      this.spawnFloatingText(mx, my - 26, `${mod.label} РАЗБИТ!`, '#FDE047', 1.04);

      if (boss.telegraphLanes.length > 0) {
        boss.telegraphLanes = [];
        boss.telegraphTimer = 0;
        boss.bossCastLabel = null;
        boss.bossCastInterruptible = false;
        boss.bossInterruptDamage = 0;
      }
      boss.attackCooldown = Math.max(boss.attackCooldown, 2.8);

      if (
        boss.bossVoidNodesDeployed &&
        boss.bossModules.filter((m) => m.kind === 'void_node').every((m) => m.destroyed)
      ) {
        boss.bossInvulnerable = false;
        boss.bossVulnerableLane = 1;
        this.spawnFloatingText(boss.x, boss.y + 34, 'ЩИТ СНЯТ! ЯДРО ОТКРЫТО!', '#34D399', 1.15);
      }

      const bonusDmg = Math.round(boss.maxHp * 0.12);
      boss.hp -= bonusDmg;
      boss.hitFlash = 0.14;
      this.spawnFloatingText(boss.x, boss.y - 26, `-${bonusDmg} КОРПУС`, '#FB7185', 1.15);

      if (boss.hp <= 0) {
        const idx = this.enemies.indexOf(boss);
        if (idx !== -1) this.enemies.splice(idx, 1);
        this.onEnemyDefeated(boss);
      }
    }
  }

  private damageIceShard(bolt: EnemyBoltEntity, dmg: number, isIntercept = false) {
    const idx = this.enemyBolts.indexOf(bolt);
    if (idx === -1) return;
    bolt.hp = (bolt.hp ?? 20) - dmg;
    bolt.hitFlash = 0.09;
    this.spawnBurst(bolt.x, bolt.y, '#7DD3FC', 4);

    if ((bolt.hp ?? 0) <= 0) {
      this.enemyBolts.splice(idx, 1);
      this.gold += 2;
      this.goldEarnedInMatch += 2;
      soundEngine.crystalShatter();
      this.spawnBurst(bolt.x, bolt.y, '#BAE6FD', 12);
      this.spawnShards(bolt.x, bolt.y, '#7DD3FC', 6);
      this.spawnFloatingText(
        bolt.x,
        bolt.y - 10,
        isIntercept ? 'ПЕРЕХВАТ · СНАРЯД' : 'СБИТ +2',
        isIntercept ? '#2DD4BF' : '#BAE6FD',
        0.86
      );
    }
  }

  private onEnemyDefeated(enemy: EnemyEntity) {
    this.enemiesDefeatedTotal += 1;
    this.enemiesKilledByType[enemy.type] = (this.enemiesKilledByType[enemy.type] || 0) + 1;
    if (enemy.type === 'shieldbearer') this.shieldbearersDestroyed += 1;
    if (enemy.type === 'medic') this.medicsDestroyed += 1;
    if (enemy.type === 'sapper') this.sappersDefusedInMatch += 1;
    if (enemy.elite) {
      this.eliteDestroyed += 1;
      if (Math.random() < 0.45) this.alloyEarnedInMatch += 2;
    }
    if (enemy.isBoss) this.bossDefeatedInMatch = true;

    const goldEarned = Math.round(enemy.goldValue * this.getGoldMultiplier());
    this.gold += goldEarned;
    this.goldEarnedInMatch += goldEarned;
    const isHeavy =
      enemy.elite ||
      enemy.type === 'juggernaut' ||
      enemy.type === 'carrier' ||
      enemy.type === 'sapper' ||
      enemy.type === 'breaker' ||
      enemy.type === 'commander';
    this.addOverdriveCharge(isHeavy ? 3.5 : 1.6);

    // Splitter spawns 2 scouts on adjacent lanes
    if (enemy.type === 'splitter' && this.enemies.length < 44) {
      const l1 = Math.max(0, enemy.lane - 1) as 0 | 1 | 2;
      const l2 = Math.min(2, enemy.lane + 1) as 0 | 1 | 2;
      this.spawnMinionAt('scout', l1, Math.max(20, enemy.y));
      this.spawnMinionAt('scout', l2, Math.max(20, enemy.y));
      this.spawnFloatingText(enemy.x, enemy.y - 16, 'РАСКОЛ!', '#4ADE80', 0.85);
    }

    // Volatile detonates on death, scorching nearby enemies and Bastion if close
    if (enemy.type === 'volatile') {
      this.effects.push({
        kind: 'sapper_blast',
        timer: 0,
        duration: 0.42,
        x: enemy.x,
        y: enemy.y,
        color: '#FB923C',
      });
      const blastDmg = Math.max(25, Math.round(enemy.maxHp * 0.25));
      for (const other of [...this.enemies]) {
        if (!other.isBoss && Math.hypot(other.x - enemy.x, other.y - enemy.y) < 115) {
          this.damageEnemy(other, blastDmg, true, false);
        }
      }
      if (enemy.y > BASTION_Y - 150) {
        this.damageBastion(Math.round(enemy.damage * 0.75));
      }
    }

    soundEngine.enemyExplode(
      enemy.isBoss ||
        enemy.type === 'shieldbearer' ||
        enemy.type === 'juggernaut' ||
        enemy.type === 'carrier' ||
        enemy.type === 'sapper' ||
        enemy.type === 'breaker'
    );
    const shardColor = getEnemyShardColor(enemy.type, this.sector.palette.enemyPrimary);
    this.spawnBurst(enemy.x, enemy.y, shardColor, enemy.isBoss ? 24 : 8);
    this.spawnShards(enemy.x, enemy.y, shardColor, enemy.isBoss ? 14 : 7);
    if (enemy.type === 'sapper' && enemy.y > BASTION_Y - 220) {
      this.spawnFloatingText(enemy.x, enemy.y - 16, 'ОБЕЗВРЕЖЕН!', '#34D399', 0.95);
    }
    this.spawnFloatingText(enemy.x, enemy.y, `+${goldEarned}`, '#FBBF24', 0.9);

    const blastStacks = this.upgradeStacks['blast'] || 0;
    if (blastStacks > 0 && !enemy.isBoss) {
      const splashDmg = Math.round(this.getHeroBaseDamage() * 0.7 * blastStacks);
      for (const other of [...this.enemies]) {
        if (Math.hypot(other.x - enemy.x, other.y - enemy.y) < 82) {
          this.damageEnemy(other, splashDmg, true, false);
        }
      }
      this.spawnBurst(enemy.x, enemy.y, '#F97316', 10);
    }

    if (this.mission.isEndless) {
      const waveNum = this.currentWaveIdx + 1;
      const pts = enemy.isBoss
        ? 2500 * waveNum
        : enemy.elite
          ? 160 * waveNum
          : 100 * waveNum;
      this.endlessScore += pts;
    }

    if (enemy.isBoss) {
      this.bossesDefeatedCount += 1;
      this.alloyEarnedInMatch += 12;
      this.techDataEarnedInMatch += 6;
      this.triggerShake(12);
      if (this.mission.isEndless) {
        this.enemyBolts = [];
        soundEngine.victory();
        const bonusGold = 70 + (this.currentWaveIdx + 1) * 6;
        this.gold += bonusGold;
        this.goldEarnedInMatch += bonusGold;
        const healAmt = Math.round(this.bastionMaxHp * 0.15);
        this.bastionHp = Math.min(this.bastionMaxHp, this.bastionHp + healAmt);
        this.spawnFloatingText(enemy.x, enemy.y - 22, 'БОСС ПОВЕРЖЕН!', '#FDE047', 1.25);
        this.spawnFloatingText(
          WORLD_W / 2,
          BASTION_Y - 26,
          `+${bonusGold} ЗОЛ · +${healAmt} ОЗ`,
          '#34D399',
          1.0
        );
        this.callbacks.onIskraMessage(
          `Флагман уничтожен! «Бастион» восстановил +${healAmt} ОЗ и получил резерв золота.`,
          'victory'
        );
      } else {
        this.enemies = [];
        this.enemyBolts = [];
        this.spawnQueue = [];
        this.finishMission(true);
      }
    }
  }

  private damageFieldObject(fo: FieldObjectEntity, dmg: number) {
    if (!this.fieldObjects.includes(fo)) return;
    fo.hp -= dmg;
    fo.hitFlash = 0.1;
    const sparkColor =
      fo.kind === 'emp_cell' || fo.kind === 'emp_mine'
        ? '#FB923C'
        : fo.kind === 'repair_pod' || fo.kind === 'repair_container'
          ? '#34D399'
          : '#67E8F9';
    this.spawnBurst(fo.x, fo.y, sparkColor, 5);

    if (fo.hp <= 0) {
      const idx = this.fieldObjects.indexOf(fo);
      if (idx !== -1) this.fieldObjects.splice(idx, 1);

      this.fieldObjectsByKind[fo.kind] = (this.fieldObjectsByKind[fo.kind] || 0) + 1;
      this.addOverdriveCharge(4.5);

      if (fo.kind === 'crystal') {
        this.crystalsDestroyed += 1;
        soundEngine.crystalShatter();
        this.triggerShake(4);

        const bonusGold = Math.round(14 * this.getGoldMultiplier());
        this.gold += bonusGold;
        this.goldEarnedInMatch += bonusGold;
        for (const key of Object.keys(this.skillCooldowns) as SkillId[]) {
          this.skillCooldowns[key] = Math.max(0, (this.skillCooldowns[key] || 0) - 2.5);
        }
        this.spawnBurst(fo.x, fo.y, '#22D3EE', 18);
        this.spawnFloatingText(fo.x, fo.y - 10, `+${bonusGold} · ЗАРЯД`, '#67E8F9', 1.05);
      } else if (fo.kind === 'emp_cell' || fo.kind === 'emp_mine') {
        soundEngine.empBlast();
        this.triggerShake(8);
        this.effects.push({
          kind: 'emp_ring',
          timer: 0,
          duration: 0.55,
          x: fo.x,
          y: fo.y,
          color: fo.kind === 'emp_mine' ? '#38BDF8' : '#F59E0B',
        });
        const empDmg = Math.round((fo.kind === 'emp_mine' ? 88 : 68) * this.getSkillPowerMultiplier());
        const rad = fo.kind === 'emp_mine' ? 210 : 165;
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - fo.x, e.y - fo.y) < rad) {
            this.damageEnemy(e, empDmg, true, false);
            if (!e.isBoss) {
              e.stunTimer = Math.max(e.stunTimer, fo.kind === 'emp_mine' ? 3.2 : 2.6);
            } else if (e.telegraphTimer > 0) {
              e.telegraphTimer = Math.max(0.05, e.telegraphTimer - e.telegraphDuration * 0.45);
            }
          }
        }
        this.spawnBurst(fo.x, fo.y, '#F59E0B', 22);
        this.spawnFloatingText(fo.x, fo.y - 10, fo.kind === 'emp_mine' ? 'ЭМИ-МИНА!' : 'ЭМИ-РАЗРЯД!', '#FDE047', 1.15);
      } else if (fo.kind === 'plasma_barrel') {
        soundEngine.enemyExplode(true);
        this.triggerShake(9);
        this.effects.push({ kind: 'sapper_blast', timer: 0, duration: 0.5, x: fo.x, y: fo.y, color: '#FB923C' });
        const blastDmg = Math.round(115 * this.getSkillPowerMultiplier());
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - fo.x, e.y - fo.y) < 180) {
            this.damageEnemy(e, blastDmg, true, true);
          }
        }
        this.spawnBurst(fo.x, fo.y, '#FB923C', 22);
        this.spawnFloatingText(fo.x, fo.y - 10, 'ПЛАЗМО-ВЗРЫВ!', '#FDBA74', 1.18);
      } else if (fo.kind === 'data_capsule') {
        soundEngine.crystalShatter();
        this.techDataEarnedInMatch += 4;
        this.alloyEarnedInMatch += 4;
        this.spawnBurst(fo.x, fo.y, '#A78BFA', 18);
        this.spawnFloatingText(fo.x, fo.y - 10, '+4 ТЕХНО · +4 СПЛАВ', '#C4B5FD', 1.05);
      } else if (fo.kind === 'repair_pod' || fo.kind === 'repair_container') {
        soundEngine.upgradePick();
        const healAmt = Math.round(this.bastionMaxHp * (fo.kind === 'repair_container' ? 0.22 : 0.16));
        this.bastionHp = Math.min(this.bastionMaxHp, this.bastionHp + healAmt);
        const shieldAdd = fo.kind === 'repair_container' ? Math.round(this.bastionMaxShield * 0.25) : 0;
        if (shieldAdd > 0) {
          this.bastionShield = Math.min(this.bastionMaxShield, this.bastionShield + shieldAdd);
          this.bastionShieldTimer = 12;
        }
        this.spawnBurst(fo.x, fo.y, '#34D399', 18);
        this.spawnFloatingText(fo.x, fo.y - 10, `РЕМОНТ +${healAmt}`, '#34D399', 1.1);
      } else if (fo.kind === 'overclock_beacon') {
        soundEngine.skillCoreOvercharge();
        this.beaconOverclockTimer = 6.5;
        this.spawnBurst(fo.x, fo.y, '#F59E0B', 18);
        this.spawnFloatingText(fo.x, fo.y - 10, 'РАЗГОН +45% ТЕМП!', '#FDE047', 1.12);
      } else if (fo.kind === 'cooldown_reset') {
        soundEngine.skillCoreOvercharge();
        for (const eq of this.equippedSkills) {
          this.skillCooldowns[eq] = 0;
        }
        this.spawnBurst(fo.x, fo.y, '#38BDF8', 18);
        this.spawnFloatingText(fo.x, fo.y - 10, 'СБРОС ОТКАТОВ!', '#7DD3FC', 1.12);
      } else if (fo.kind === 'grav_anchor') {
        soundEngine.gravityShift();
        for (const e of this.enemies) {
          if (!e.isBoss) {
            e.y = Math.max(36, e.y - 135);
            e.slowTimer = Math.max(e.slowTimer, 3.0);
          }
        }
        this.spawnBurst(fo.x, fo.y, '#818CF8', 18);
        this.spawnFloatingText(fo.x, fo.y - 10, 'ГРАВИ-ЯКОРЬ!', '#A5B4FC', 1.12);
      } else if (fo.kind === 'gold_safe') {
        soundEngine.upgradePick();
        const bonusGold = Math.round(45 * this.getGoldMultiplier());
        this.gold += bonusGold;
        this.goldEarnedInMatch += bonusGold;
        this.alloyEarnedInMatch += 6;
        this.spawnBurst(fo.x, fo.y, '#FACC15', 22);
        this.spawnFloatingText(fo.x, fo.y - 10, `СЕЙФ +${bonusGold} ЗОЛ!`, '#FDE047', 1.15);
      }

      const frostStacks = this.upgradeStacks['frost_nova'] || 0;
      if (frostStacks > 0) {
        const novaDmg = Math.round(40 * frostStacks * this.getSkillPowerMultiplier());
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - fo.x, e.y - fo.y) < 155) {
            e.slowTimer = Math.max(e.slowTimer, 3.2);
            this.damageEnemy(e, novaDmg, true, false);
          }
        }
        this.spawnBurst(fo.x, fo.y, '#7DD3FC', 14);
      }

      this.emitHud();
    }
  }

  private damageBastion(amount: number, isBreaker = false) {
    if (this.ended) return;
    if (this.indestructibilityTimer > 0) {
      this.spawnFloatingText(WORLD_W / 2, BASTION_Y - 18, 'НЕУЯЗВИМОСТЬ!', '#FDE047', 0.95);
      return;
    }

    let remaining = this.crimsonOverdriveActive ? Math.round(amount * 1.15) : amount;
    if (this.reflectiveDomeTimer > 0) {
      const blocked = Math.round(remaining * 0.75);
      remaining = Math.max(0, remaining - blocked);
      for (const e of [...this.enemies]) {
        if (!e.isBoss && e.y > BASTION_Y - 180) {
          this.damageEnemy(e, blocked, true, false);
        }
      }
      this.spawnBurst(WORLD_W / 2, BASTION_Y - 10, '#67E8F9', 8);
      if (remaining <= 0) {
        this.emitHud();
        return;
      }
    }

    if (this.isBaseSiege && this.baseWallHp > 0) {
      const wallHit = isBreaker ? remaining * 2 : remaining;
      const absorbed = Math.min(this.baseWallHp, wallHit);
      this.baseWallHp = Math.max(0, this.baseWallHp - absorbed);
      remaining = Math.max(0, remaining - Math.round(absorbed / (isBreaker ? 2 : 1)));
      this.spawnBurst(WORLD_W / 2, BASTION_Y - 18, '#38BDF8', 8);
      if (remaining <= 0) {
        soundEngine.bastionHit(true);
        this.spawnFloatingText(WORLD_W / 2, BASTION_Y - 24, `СТЕНА -${absorbed}`, '#7DD3FC', 1.0);
        this.emitHud();
        return;
      }
    }

    if (this.bastionShield > 0) {
      const shieldHit = isBreaker ? remaining * 2 : remaining;
      const absorbed = Math.min(this.bastionShield, shieldHit);
      this.bastionShield = Math.max(0, this.bastionShield - absorbed);
      remaining = Math.max(0, remaining - Math.round(absorbed / (isBreaker ? 2 : 1)));
      this.spawnBurst(WORLD_W / 2, BASTION_Y - 8, '#38BDF8', 8);
      if (remaining <= 0) {
        soundEngine.bastionHit(true);
        this.spawnFloatingText(WORLD_W / 2, BASTION_Y - 18, `ЩИТ -${absorbed}`, '#7DD3FC', 1.0);
        this.emitHud();
        return;
      }
    }

    this.bastionHp = Math.max(0, this.bastionHp - remaining);
    this.bastionTookHpDamage = true;
    this.bastionHitFlash = 0.25;
    soundEngine.bastionHit(false);
    this.vibrate([35, 30, 50]);
    this.triggerShake(6.5);
    this.spawnFloatingText(WORLD_W / 2, BASTION_Y - 16, `-${remaining}`, '#FB7185', 1.15);

    if (this.bastionHp <= 0) {
      this.finishMission(false);
    }
    this.emitHud();
  }

  private checkProgression(dt: number) {
    if (this.ended) return;

    if (
      this.mission.objectiveType === 'timed_elimination' &&
      this.eliteDestroyed >= this.mission.targetCount
    ) {
      this.finishMission(true);
      return;
    }

    if (
      this.mission.objectiveType === 'destroy_shieldbearers' &&
      this.shieldbearersDestroyed >= this.mission.targetCount &&
      this.enemies.length === 0
    ) {
      this.finishMission(true);
      return;
    }

    if (
      this.mission.objectiveType === 'destroy_medics' &&
      this.medicsDestroyed >= this.mission.targetCount &&
      this.enemies.length === 0
    ) {
      this.finishMission(true);
      return;
    }

    const waveFinished = this.spawnQueue.length === 0 && this.enemies.length === 0;
    if (!waveFinished) {
      this.waveClearDelay = 0;
      return;
    }

    this.waveClearDelay += dt;
    if (this.waveClearDelay < 0.75) return;

    if (this.mission.isEndless) {
      this.wavesCleared = Math.max(this.wavesCleared, this.currentWaveIdx + 1);
      this.endlessScore += 500 * (this.currentWaveIdx + 1);

      this.awaitingUpgrade = true;
      const available = ROGUELITE_UPGRADES.filter(
        (u) => (this.upgradeStacks[u.id] || 0) < u.maxStacks
      );
      const pool = [...available].sort(() => Math.random() - 0.5);
      const offer = pool.slice(0, 3);
      if (offer.length === 0) {
        this.awaitingUpgrade = false;
        const supplyGold = 65 + (this.currentWaveIdx + 1) * 4;
        this.gold += supplyGold;
        this.goldEarnedInMatch += supplyGold;
        const shieldAdd = Math.round(this.bastionMaxShield * 0.35);
        this.bastionShield = Math.min(this.bastionMaxShield, this.bastionShield + shieldAdd);
        this.spawnFloatingText(
          WORLD_W / 2,
          BASTION_Y - 24,
          `ПОДКРЕПЛЕНИЕ +${supplyGold} ЗОЛ`,
          '#38BDF8',
          1.0
        );
        this.startWave(this.currentWaveIdx + 1);
        this.emitHud();
      } else {
        this.syncMusic();
        this.callbacks.onRogueliteOffer(offer);
      }
      return;
    }

    const isLastWave = this.currentWaveIdx >= this.mission.waves.length - 1;

    if (isLastWave) {
      if (
        this.mission.objectiveType === 'collect_crystals' &&
        this.crystalsDestroyed < this.mission.targetCount
      ) {
        return;
      }
      if (
        this.mission.objectiveType === 'destroy_shieldbearers' &&
        this.shieldbearersDestroyed < this.mission.targetCount
      ) {
        this.spawnEnemy('shieldbearer', Math.floor(Math.random() * 3) as 0 | 1 | 2, false);
        return;
      }
      if (
        this.mission.objectiveType === 'destroy_medics' &&
        this.medicsDestroyed < this.mission.targetCount
      ) {
        this.spawnEnemy('medic', Math.floor(Math.random() * 3) as 0 | 1 | 2, false);
        return;
      }
      this.finishMission(true);
      return;
    }

    this.awaitingUpgrade = true;
    const available = ROGUELITE_UPGRADES.filter(
      (u) => (this.upgradeStacks[u.id] || 0) < u.maxStacks
    );
    const pool = [...available].sort(() => Math.random() - 0.5);
    const offer = pool.slice(0, 3);
    if (offer.length === 0) {
      this.awaitingUpgrade = false;
      this.startWave(this.currentWaveIdx + 1);
    } else {
      this.syncMusic();
      this.callbacks.onRogueliteOffer(offer);
    }
  }

  private finishMission(victory: boolean) {
    if (this.ended) return;
    this.ended = true;
    musicEngine.stop(0.45);

    const hpPercent = Math.round((this.bastionHp / this.bastionMaxHp) * 100);
    const isEndless = Boolean(this.mission.isEndless);
    const isDeepRaid = Boolean(this.mission.isDeepRaid);
    let stars = 0;
    if (!isEndless && victory) {
      stars = hpPercent >= 80 ? 3 : hpPercent >= 40 ? 2 : 1;
      soundEngine.victory();
    } else if (isEndless && this.wavesCleared >= 5) {
      soundEngine.victory();
    } else {
      soundEngine.defeat();
    }

    const prevStars = this.progress.missionStars[this.mission.id] || 0;
    const isFirstClear = !isEndless && !this.isBaseSiege && !isDeepRaid && victory && prevStars === 0;
    let crystalsEarned = 0;
    let alloyEarned = this.alloyEarnedInMatch;
    let techDataEarned = this.techDataEarnedInMatch;
    let plasmaEarned = 0;
    let swarmCoresEarned = 0;
    let deepRaidScore = 0;

    if (isDeepRaid) {
      const depth = this.mission.deepRaidDepth || 1;
      const rewMult = this.mission.deepRaidRewardMult || 1;
      const mutCount = this.mission.deepRaidMutators?.length || 0;
      if (victory) {
        crystalsEarned = Math.round((45 + depth * 18) * rewMult);
        alloyEarned += Math.round((35 + depth * 14) * rewMult);
        techDataEarned += Math.round((16 + depth * 7) * rewMult);
        plasmaEarned = Math.round((12 + depth * 5) * rewMult);
        swarmCoresEarned = Math.max(1, Math.floor((depth + mutCount) / 2));
        deepRaidScore = Math.round(
          (depth * 1400 + this.enemiesDefeatedTotal * 28 + hpPercent * 12) * rewMult
        );
      } else {
        crystalsEarned = Math.min(25, Math.floor(this.enemiesDefeatedTotal / 3));
        alloyEarned += Math.min(20, Math.floor(this.enemiesDefeatedTotal / 3));
        deepRaidScore = Math.round((depth * 250 + this.enemiesDefeatedTotal * 14) * rewMult);
      }
    } else if (this.isBaseSiege) {
      if (victory) {
        const siegeRew = getBaseSiegeRewards(
          this.siegeLevel,
          this.progress.base?.buildings.radar_array || 0
        );
        crystalsEarned = siegeRew.crystals;
        alloyEarned += siegeRew.alloy;
        techDataEarned += siegeRew.techData;
      } else {
        crystalsEarned = Math.min(10, Math.floor(this.enemiesDefeatedTotal / 4));
        alloyEarned += Math.min(14, Math.floor(this.enemiesDefeatedTotal / 2));
      }
    } else if (isEndless) {
      crystalsEarned =
        this.wavesCleared * 3 +
        this.bossesDefeatedCount * 8 +
        Math.floor(this.enemiesDefeatedTotal / 15);
      alloyEarned += this.wavesCleared * 4 + this.bossesDefeatedCount * 10;
      techDataEarned += this.bossesDefeatedCount * 5 + Math.floor(this.wavesCleared / 2);
    } else if (victory) {
      if (isFirstClear) {
        crystalsEarned = this.mission.crystalRewardFirst + stars * 6;
      } else {
        const starDelta = Math.max(0, stars - prevStars);
        crystalsEarned = this.mission.crystalRewardReplay + starDelta * 8;
      }
      alloyEarned += this.mission.alloyReward ?? 8 + this.mission.sectorId * 2;
      techDataEarned += this.mission.techDataReward ?? (this.mission.sectorId >= 9 ? 6 + this.mission.sectorId : 2);
      if (this.mission.sectorId >= 39) {
        plasmaEarned = 4 + Math.floor((this.mission.sectorId - 38) * 1.5);
        if (this.mission.objectiveType === 'defeat_boss') {
          swarmCoresEarned = 1;
        }
      }
    } else {
      crystalsEarned = Math.min(12, Math.floor(this.enemiesDefeatedTotal / 4));
      alloyEarned += Math.min(8, Math.floor(this.enemiesDefeatedTotal / 3));
    }

    const newlyDiscovered = Array.from(this.discoveredInMatch).filter(
      (t) => !this.progress.discoveredEnemies.includes(t)
    );

    const bossWeapon = !isEndless && !this.isBaseSiege && !isDeepRaid && victory ? getWeaponForBoss(this.mission.bossType) : undefined;
    const newlyUnlockedWeapon =
      bossWeapon && !(this.progress.unlockedWeapons || []).includes(bossWeapon.id)
        ? bossWeapon.id
        : null;

    const flawlessBastion = !isEndless && victory && !this.bastionTookHpDamage;
    const wallsIntact = this.isBaseSiege && victory && this.baseWallHp >= this.baseWallMaxHp * 0.99;

    this.emitHud();
    this.callbacks.onMissionComplete({
      victory: isEndless ? false : victory,
      stars,
      crystalsEarned,
      alloyEarned,
      techDataEarned,
      plasmaEarned,
      swarmCoresEarned,
      hpPercent,
      enemiesDefeated: this.enemiesDefeatedTotal,
      eliteDefeated: this.eliteDestroyed,
      isFirstClear,
      isFinalCampaignVictory:
        !isEndless &&
        !this.isBaseSiege &&
        !isDeepRaid &&
        victory &&
        (this.mission.id === '18-5' || this.mission.id === '48-5'),
      newlyDiscoveredEnemies: newlyDiscovered,
      flawlessBastion,
      crystalsDestroyed: this.crystalsDestroyed,
      sappersDefused: this.sappersDefusedInMatch,
      overdrivesUsed: this.overdrivesUsedInMatch,
      skillsUsed: this.skillsUsedInMatch,
      reachedMaxShield: this.reachedMaxShieldInMatch,
      bossDefeated: isEndless ? this.bossesDefeatedCount > 0 : victory && this.bossDefeatedInMatch,
      bossModulesDestroyed: this.bossModulesDestroyedInMatch,
      isEndless,
      isBaseSiege: this.isBaseSiege,
      isDeepRaid,
      deepRaidDepth: this.mission.deepRaidDepth,
      deepRaidScore,
      deepRaidSectorName: this.mission.deepRaidSectorName,
      deepRaidMutatorCount: this.mission.deepRaidMutators?.length ?? 0,
      siegeLevel: this.siegeLevel,
      wallsIntact,
      waveReached: this.currentWaveIdx + 1,
      wavesCleared: this.wavesCleared,
      endlessScore: this.endlessScore,
      bossesDefeatedCount: this.bossesDefeatedCount,
      durationSec: Math.max(1, Math.round(this.elapsedTime)),
      highestSectorTier: this.highestCycleReached,
      newlyUnlockedWeapon,
      interceptKills: this.interceptKillsInMatch,
      newlyUnlockedSkills: [],
      enemiesKilledByType: { ...this.enemiesKilledByType },
      fieldObjectsByKind: { ...this.fieldObjectsByKind },
      tacticalUpgradesBought: this.tacticalUpgradesBoughtInMatch,
      goldSpent: this.goldSpentInMatch,
      goldEarned: this.goldEarnedInMatch,
      weaponId: this.weapon.id,
    });
  }

  private updateEffects(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life += dt;
      if (pt.life >= pt.maxLife) {
        this.particles.splice(i, 1);
        this.particlePool.release(pt);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.94;
      pt.vy *= 0.94;
      if (pt.angle !== undefined && pt.vAngle !== undefined) {
        pt.angle += pt.vAngle * dt;
      }
      pt.alpha = 1 - pt.life / pt.maxLife;
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life += dt;
      if (ft.life >= ft.maxLife) {
        this.floatingTexts.splice(i, 1);
        this.floatingTextPool.release(ft);
        continue;
      }
      ft.y += ft.vy * dt;
    }

    for (let i = this.effects.length - 1; i >= 0; i--) {
      const ef = this.effects[i];
      ef.timer += dt;
      if (ef.timer >= ef.duration) {
        this.effects.splice(i, 1);
      }
    }
  }

  private spawnBurst(x: number, y: number, color: string, count: number) {
    const scaledCount = Math.max(1, Math.round(count * this.frameBudget.getBurstScale()));
    const budget = Math.max(0, this.frameBudget.getParticleLimit() - this.particles.length);
    const actual = Math.min(scaledCount, budget);
    for (let i = 0; i < actual; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 145;
      const pt = this.particlePool.acquire();
      pt.x = x;
      pt.y = y;
      pt.vx = Math.cos(angle) * spd;
      pt.vy = Math.sin(angle) * spd;
      pt.size = 2.5 + Math.random() * 4;
      pt.alpha = 1;
      pt.life = 0;
      pt.maxLife = 0.28 + Math.random() * 0.25;
      pt.color = color;
      pt.shape = Math.random() > 0.4 ? 'diamond' : 'square';
      pt.angle = undefined;
      pt.vAngle = undefined;
      this.particles.push(pt);
    }
  }

  private spawnShards(x: number, y: number, color: string, count: number) {
    const scaledCount = Math.max(1, Math.round(count * this.frameBudget.getBurstScale()));
    const budget = Math.max(0, this.frameBudget.getParticleLimit() + 20 - this.particles.length);
    const actual = Math.min(scaledCount, budget);
    for (let i = 0; i < actual; i++) {
      const dir = (Math.PI * 2 * i) / Math.max(1, actual) + (Math.random() - 0.5) * 0.55;
      const spd = 65 + Math.random() * 135;
      const pt = this.particlePool.acquire();
      pt.x = x + (Math.random() - 0.5) * 8;
      pt.y = y + (Math.random() - 0.5) * 8;
      pt.vx = Math.cos(dir) * spd;
      pt.vy = Math.sin(dir) * spd;
      pt.size = 4.5 + Math.random() * 4.5;
      pt.alpha = 1;
      pt.life = 0;
      pt.maxLife = 0.36 + Math.random() * 0.28;
      pt.color = color;
      pt.shape = 'shard';
      pt.angle = Math.random() * Math.PI * 2;
      pt.vAngle = (Math.random() > 0.5 ? 1 : -1) * (6 + Math.random() * 9);
      this.particles.push(pt);
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string, scale = 1) {
    if (this.floatingTexts.length >= 60) {
      const oldest = this.floatingTexts.shift();
      if (oldest) this.floatingTextPool.release(oldest);
    }
    const ft = this.floatingTextPool.acquire();
    ft.x = Math.max(40, Math.min(WORLD_W - 40, x));
    ft.y = y;
    ft.vy = -34;
    ft.text = text;
    ft.color = color;
    ft.scale = scale;
    ft.life = 0;
    ft.maxLife = 0.72;
    this.floatingTexts.push(ft);
  }

  private triggerShake(intensity: number) {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
  }

  private syncMusic() {
    if (this.ended) return;
    const activeBoss = this.enemies.find((e) => e.isBoss);
    let maxEnemyY = 0;
    for (const e of this.enemies) {
      if (e.y > maxEnemyY) maxEnemyY = e.y;
    }
    musicEngine.update({
      hpRatio: this.bastionMaxHp > 0 ? this.bastionHp / this.bastionMaxHp : 1,
      enemyCount: this.enemies.length,
      closestEnemyProgress: Math.max(0, Math.min(1, maxEnemyY / BASTION_Y)),
      bossActive: Boolean(activeBoss),
      bossPhase: activeBoss ? activeBoss.bossPhase : 1,
      overdriveActive: this.overdriveActiveTimer > 0,
      stasisActive: this.stasisTimer > 0,
      paused: this.paused || this.awaitingUpgrade || this.awaitingDiscovery,
      speedMultiplier: this.speedMultiplier,
    });
  }

  private emitHud() {
    this.syncMusic();
    const activeBoss = this.enemies.find((e) => e.isBoss);
    const isEndless = Boolean(this.mission.isEndless);
    let objCurrent = this.currentWaveIdx + 1;
    let objTarget = this.mission.waves.length;
    let objText = isEndless
      ? activeBoss
        ? `Волна ${this.currentWaveIdx + 1} · Босс`
        : `Волна ${this.currentWaveIdx + 1}`
      : `Волна ${this.currentWaveIdx + 1}/${this.mission.waves.length}`;

    if (this.mission.objectiveType === 'collect_crystals') {
      objCurrent = Math.min(this.crystalsDestroyed, this.mission.targetCount);
      objTarget = this.mission.targetCount;
      objText = `Кристаллы: ${objCurrent}/${objTarget}`;
    } else if (this.mission.objectiveType === 'destroy_shieldbearers') {
      objCurrent = Math.min(this.shieldbearersDestroyed, this.mission.targetCount);
      objTarget = this.mission.targetCount;
      objText = `Щитоносцы: ${objCurrent}/${objTarget}`;
    } else if (this.mission.objectiveType === 'destroy_medics') {
      objCurrent = Math.min(this.medicsDestroyed, this.mission.targetCount);
      objTarget = this.mission.targetCount;
      objText = `Ремонтники: ${objCurrent}/${objTarget}`;
    } else if (this.mission.objectiveType === 'timed_elimination') {
      objCurrent = Math.min(this.eliteDestroyed, this.mission.targetCount);
      objTarget = this.mission.targetCount;
      objText = `Элита: ${objCurrent}/${objTarget}`;
    } else if (this.mission.objectiveType === 'defeat_boss') {
      objCurrent = 0;
      objTarget = 1;
      objText = activeBoss
        ? `Цель: ${activeBoss.bossName}`
        : `Волна ${this.currentWaveIdx + 1}/${this.mission.waves.length}`;
    }

    const costs = this.getTacticalCosts();
    const isModifierActive =
      this.sector.modifierType === 'ion_storm'
        ? this.ionStormActive
        : this.sector.modifierType === 'gravity_shift'
          ? this.gravityBuffActive
          : this.sector.modifierType === 'time_anomaly'
            ? this.timeAnomalyActive
            : this.sector.modifierType === 'solar_flare'
              ? this.solarFlareActive
              : this.sector.modifierType === 'quantum_resonance'
                ? this.quantumResonanceActive
                : this.sector.modifierType === 'prism_overclock'
                  ? this.prismOverclockActive
                  : this.sector.modifierType === 'singularity_surge'
                    ? this.singularitySurgeActive
                    : this.sector.modifierType === 'magnetic_pulse'
                      ? this.magneticPulseActive
                      : this.sector.modifierType === 'nanite_swarm'
                        ? this.naniteSwarmActive
                        : this.sector.modifierType === 'crimson_overdrive'
                          ? this.crimsonOverdriveActive
                          : this.sector.modifierType === 'chrono_rift'
                            ? this.chronoRiftActive
                            : this.sector.modifierType === 'eternity_collapse'
                              ? this.eternityCollapseActive
                              : this.sector.modifierType.startsWith('act2_')
                                ? this.act2BurstActive || this.specialLane !== null
                                : this.sector.modifierType.startsWith('act3_')
                                  ? this.act3SurgeActive || this.specialLane !== null
                                  : this.specialLane !== null;

    const modifierCountdown =
      this.sector.modifierType === 'ion_storm' ||
      this.sector.modifierType === 'gravity_shift' ||
      this.sector.modifierType === 'time_anomaly' ||
      this.sector.modifierType === 'solar_flare' ||
      this.sector.modifierType === 'quantum_resonance' ||
      this.sector.modifierType === 'prism_overclock' ||
      this.sector.modifierType === 'singularity_surge' ||
      this.sector.modifierType === 'magnetic_pulse' ||
      this.sector.modifierType === 'nanite_swarm' ||
      this.sector.modifierType === 'crimson_overdrive' ||
      this.sector.modifierType === 'chrono_rift' ||
      this.sector.modifierType === 'eternity_collapse' ||
      ((this.sector.modifierType.startsWith('act2_') || this.sector.modifierType.startsWith('act3_')) &&
        this.specialLane === null)
        ? Math.ceil(this.modifierCycleTimer)
        : Math.ceil(this.specialLaneTimer);

    const skillsHud = {} as HudSnapshot['skills'];
    for (const def of SKILLS_CATALOG) {
      const cd = this.skillCooldowns[def.id] || 0;
      skillsHud[def.id] = {
        cooldown: cd,
        maxCooldown: this.getSkillMaxCooldown(def.id),
        ready: cd <= 0,
        level: this.getSkillLevel(def.id),
      };
    }

    this.callbacks.onHudUpdate({
      bastionHp: Math.ceil(this.bastionHp),
      bastionMaxHp: this.bastionMaxHp,
      bastionShield: Math.ceil(this.bastionShield),
      bastionMaxShield: this.bastionMaxShield,
      baseWallHp: Math.ceil(this.baseWallHp),
      baseWallMaxHp: this.baseWallMaxHp,
      isBaseSiege: this.isBaseSiege,
      siegeLevel: this.siegeLevel,
      stasisTimer: this.stasisTimer,
      stasisMaxTimer: this.stasisMaxTimer,
      overdriveCharge: Math.floor(this.overdriveCharge),
      overdriveActiveTimer: this.overdriveActiveTimer,
      overdriveMaxTimer: this.overdriveMaxTimer,
      gold: this.gold,
      waveIndex: this.currentWaveIdx + 1,
      totalWaves: isEndless ? null : this.mission.waves.length,
      isEndless,
      endlessScore: this.endlessScore,
      wavesCleared: this.wavesCleared,
      currentSectorId: this.sector.id,
      objectiveCurrent: objCurrent,
      objectiveTarget: objTarget,
      objectiveText: objText,
      timeRemaining: this.timeRemaining,
      activeLane: this.activeLane,
      modifierState: {
        type: this.sector.modifierType,
        active: isModifierActive,
        countdown: modifierCountdown,
        specialLane: this.specialLane,
      },
      equippedSkills: [...this.equippedSkills],
      skills: skillsHud,
      coreOverchargeTimer: this.coreOverchargeTimer,
      interceptorDroneTimer: this.droneTimer,
      activeSkillBuffs: {
        twinBarrel: this.twinBarrelTimer,
        headhunter: this.headhunterTimer,
        chainResonance: this.chainResonanceTimer,
        instantIntercept: this.instantInterceptTimer,
        reflectiveDome: this.reflectiveDomeTimer,
        energyAbsorption: this.energyAbsorptionTimer,
        indestructibility: this.indestructibilityTimer,
        goldImpulse: this.goldImpulseTimer,
        overclockBeacon: this.beaconOverclockTimer,
      },
      tacticalLevels: {
        damage: this.tacticalDamageLv,
        speed: this.tacticalSpeedLv,
        repairCount: this.tacticalRepairCount,
        turretBoost: this.tacticalTurretBoostLv,
      },
      tacticalCosts: costs,
      boss: activeBoss
        ? {
            name: activeBoss.bossName || 'Босс',
            hp: Math.max(0, Math.ceil(activeBoss.hp)),
            maxHp: activeBoss.maxHp,
            phase: activeBoss.bossPhase,
            telegraphLane: activeBoss.telegraphLanes[0] ?? null,
            telegraphProgress:
              activeBoss.telegraphLanes.length > 0
                ? Math.min(1, activeBoss.telegraphTimer / activeBoss.telegraphDuration)
                : 0,
            castLabel:
              activeBoss.telegraphLanes.length > 0 ||
              (activeBoss.type === 'boss_helios' && activeBoss.bossHeliosStage === 3)
                ? activeBoss.bossCastLabel
                : null,
            castProgress:
              activeBoss.telegraphLanes.length > 0
                ? Math.min(1, activeBoss.telegraphTimer / activeBoss.telegraphDuration)
                : activeBoss.type === 'boss_helios' && activeBoss.bossHeliosStage === 3
                  ? Math.max(0.02, Math.min(1, activeBoss.bossPatternTimer / 4.6))
                  : 0,
            castInterruptible: activeBoss.bossCastInterruptible,
            castInterruptRatio: activeBoss.bossCastInterruptible
              ? Math.min(1, activeBoss.bossInterruptDamage / Math.max(1, activeBoss.bossInterruptThreshold))
              : 0,
            invulnerable: activeBoss.bossInvulnerable,
            vulnerableLane: activeBoss.bossVulnerableLane,
          }
        : null,
      equippedWeaponId: this.weapon.id,
      activeUpgrades: { ...this.upgradeStacks },
    });
  }

  // ==================== CANVAS RENDERER ====================
  private render() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    const targetW = Math.max(1, Math.floor(rect.width * dpr));
    const targetH = Math.max(1, Math.floor(rect.height * dpr));
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(targetW / WORLD_W, targetH / WORLD_H);
    ctx.translate(this.shakeX, this.shakeY);

    const pal = this.sector.palette;

    // 1. Background gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 0, WORLD_H);
    bgGrad.addColorStop(0, pal.bgTop);
    bgGrad.addColorStop(1, pal.bgBottom);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(-16, -16, WORLD_W + 32, WORLD_H + 32);

    this.renderArchitecturalBackdrop(ctx);

    // 2. Three longer tactical lanes
    const activeAccent = this.overdriveActiveTimer > 0 ? '#FDE047' : pal.allyPrimary;
    const THREAT_ZONE_Y = 455; // Lower third of the arena (approaching Bastion)

    for (let l = 0; l < 3; l++) {
      const laneIdx = l as 0 | 1 | 2;
      const cx = LANE_CENTERS[laneIdx];
      const left = cx - LANE_WIDTH / 2;
      const isActive = this.activeLane === laneIdx;
      const isOverheat = this.sector.modifierType === 'overheat' && this.specialLane === laneIdx;
      const isCryo =
        (this.sector.modifierType === 'cryo_storm' ||
          this.sector.modifierType === 'act2_cryo_corona' ||
          this.sector.modifierType === 'act2_shadow_labyrinth') &&
        this.specialLane === laneIdx;
      const isLavaWarn =
        (this.sector.modifierType === 'lava_eruptions' || this.sector.modifierType === 'act2_inquisition') &&
        this.specialLane === laneIdx;
      const isPolarity = this.sector.modifierType === 'polarity_shift' && this.specialLane === laneIdx;
      const isConveyor = this.sector.modifierType === 'conveyor' && this.specialLane === laneIdx;

      ctx.fillStyle = isActive ? pal.laneActiveFill : pal.laneFill;
      ctx.fillRect(left, 8, LANE_WIDTH, BASTION_Y - 12);

      // Soft vertical luminance gradient inside the active lane
      if (isActive) {
        const activeLaneGrad = ctx.createLinearGradient(0, BASTION_Y - 4, 0, 8);
        activeLaneGrad.addColorStop(0, activeAccent);
        activeLaneGrad.addColorStop(0.35, activeAccent);
        activeLaneGrad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.save();
        ctx.globalAlpha = this.overdriveActiveTimer > 0 ? 0.16 : 0.11;
        ctx.fillStyle = activeLaneGrad;
        ctx.fillRect(left, 8, LANE_WIDTH, BASTION_Y - 12);
        ctx.restore();
      }

      if (isOverheat) {
        const pulse = 0.16 + Math.sin(this.elapsedTime * 5) * 0.06;
        const heatGrad = ctx.createLinearGradient(0, 8, 0, BASTION_Y);
        heatGrad.addColorStop(0, `rgba(239, 68, 68, ${pulse * 1.4})`);
        heatGrad.addColorStop(1, `rgba(251, 146, 60, ${pulse * 0.7})`);
        ctx.fillStyle = heatGrad;
        ctx.fillRect(left, 8, LANE_WIDTH, BASTION_Y - 12);
        ctx.strokeStyle = 'rgba(248, 113, 113, 0.65)';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(left + 0.75, 8.75, LANE_WIDTH - 1.5, BASTION_Y - 13.5);
        this.renderLaneModifierBadge(ctx, cx, 32, 'overheat');
      } else if (isCryo) {
        const pulse = 0.14 + Math.sin(this.elapsedTime * 4) * 0.05;
        const cryoGrad = ctx.createLinearGradient(0, 8, 0, BASTION_Y);
        cryoGrad.addColorStop(0, `rgba(56, 189, 248, ${pulse * 1.5})`);
        cryoGrad.addColorStop(1, `rgba(186, 230, 253, ${pulse * 0.7})`);
        ctx.fillStyle = cryoGrad;
        ctx.fillRect(left, 8, LANE_WIDTH, BASTION_Y - 12);
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.7)';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(left + 0.75, 8.75, LANE_WIDTH - 1.5, BASTION_Y - 13.5);
        this.renderLaneModifierBadge(ctx, cx, 32, 'cryo_storm');
      } else if (isLavaWarn) {
        const pulse = 0.2 + Math.sin(this.elapsedTime * 9) * 0.1;
        const lavaGrad = ctx.createLinearGradient(0, 8, 0, BASTION_Y);
        lavaGrad.addColorStop(0, `rgba(249, 115, 22, ${pulse * 1.3})`);
        lavaGrad.addColorStop(1, `rgba(234, 88, 12, ${pulse * 0.75})`);
        ctx.fillStyle = lavaGrad;
        ctx.fillRect(left, 8, LANE_WIDTH, BASTION_Y - 12);
        ctx.strokeStyle = 'rgba(251, 146, 60, 0.8)';
        ctx.lineWidth = 1.8;
        ctx.strokeRect(left + 0.9, 8.9, LANE_WIDTH - 1.8, BASTION_Y - 13.8);
      } else if (isPolarity) {
        const pulse = 0.13 + Math.sin(this.elapsedTime * 5) * 0.05;
        ctx.fillStyle = `rgba(192, 132, 252, ${pulse})`;
        ctx.fillRect(left, 8, LANE_WIDTH, BASTION_Y - 12);
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.65)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(left + 0.75, 8.75, LANE_WIDTH - 1.5, BASTION_Y - 13.5);
      } else if (isConveyor) {
        ctx.fillStyle = 'rgba(245, 158, 11, 0.1)';
        ctx.fillRect(left, 8, LANE_WIDTH, BASTION_Y - 12);
        const offset = (this.elapsedTime * 75) % 44;
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.28)';
        ctx.lineWidth = 1.5;
        for (let cy = 24 + offset; cy < BASTION_Y - 24; cy += 44) {
          ctx.beginPath();
          ctx.moveTo(cx - 14, cy - 6);
          ctx.lineTo(cx, cy + 5);
          ctx.lineTo(cx + 14, cy - 6);
          ctx.stroke();
        }
      } else if (!isActive) {
        ctx.strokeStyle = pal.laneBorder;
        ctx.lineWidth = 1;
        ctx.strokeRect(left + 0.5, 8.5, LANE_WIDTH - 1, BASTION_Y - 13);
      }

      // Crisp soft-glowing borders on the active lane (visible even over Overheat/Cryo)
      if (isActive) {
        ctx.save();
        ctx.shadowColor = activeAccent;
        ctx.shadowBlur = 12;
        ctx.strokeStyle = activeAccent;
        ctx.globalAlpha = this.overdriveActiveTimer > 0 ? 0.85 : 0.72;
        ctx.lineWidth = 1.8;
        ctx.strokeRect(left + 0.9, 8.9, LANE_WIDTH - 1.8, BASTION_Y - 13.8);

        // Brighter side rail accents along lower half of active lane
        const railGrad = ctx.createLinearGradient(0, BASTION_Y - 4, 0, 120);
        railGrad.addColorStop(0, activeAccent);
        railGrad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.strokeStyle = railGrad;
        ctx.lineWidth = 2.4;
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.moveTo(left + 1.2, BASTION_Y - 5);
        ctx.lineTo(left + 1.2, 120);
        ctx.moveTo(left + LANE_WIDTH - 1.2, BASTION_Y - 5);
        ctx.lineTo(left + LANE_WIDTH - 1.2, 120);
        ctx.stroke();

        // Active bottom docking strip
        ctx.fillStyle = activeAccent;
        ctx.globalAlpha = 0.78;
        ctx.fillRect(left + 14, BASTION_Y - 6.5, LANE_WIDTH - 28, 2.5);
        ctx.restore();
      }

      // Threat indicator on inactive lanes when an enemy reaches the lower third of the screen
      if (!isActive) {
        let closestThreatY = -1;
        for (const e of this.enemies) {
          if (e.lane === laneIdx && e.y >= THREAT_ZONE_Y && e.y > closestThreatY) {
            closestThreatY = e.y;
          }
        }
        if (closestThreatY >= THREAT_ZONE_Y) {
          const urgency = Math.min(
            1,
            Math.max(0, (closestThreatY - THREAT_ZONE_Y) / (BASTION_Y - THREAT_ZONE_Y))
          );
          const pulse = 0.5 + 0.5 * Math.sin(this.elapsedTime * (7 + urgency * 7));
          const bottomAlpha = 0.24 + urgency * 0.24 + pulse * (0.14 + urgency * 0.14);

          ctx.save();
          // Soft pulsing crimson glow rising from the bottom edge of the lane
          const warnGrad = ctx.createLinearGradient(0, BASTION_Y - 4, 0, BASTION_Y - 128);
          warnGrad.addColorStop(0, `rgba(244, 63, 94, ${bottomAlpha.toFixed(3)})`);
          warnGrad.addColorStop(0.45, `rgba(239, 68, 68, ${(bottomAlpha * 0.36).toFixed(3)})`);
          warnGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
          ctx.fillStyle = warnGrad;
          ctx.fillRect(left + 1, BASTION_Y - 128, LANE_WIDTH - 2, 124);

          // Pulsing red bottom rim & lower corner brackets
          const rimAlpha = 0.55 + pulse * 0.42;
          ctx.shadowColor = '#F43F5E';
          ctx.shadowBlur = 10 + pulse * 6;
          ctx.strokeStyle = `rgba(251, 113, 133, ${rimAlpha.toFixed(3)})`;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(left + 1.5, BASTION_Y - 34);
          ctx.lineTo(left + 1.5, BASTION_Y - 5);
          ctx.lineTo(left + LANE_WIDTH - 1.5, BASTION_Y - 5);
          ctx.lineTo(left + LANE_WIDTH - 1.5, BASTION_Y - 34);
          ctx.stroke();

          // Subtle pulsing warning chevron at bottom of threatened lane
          ctx.shadowBlur = 0;
          ctx.strokeStyle = `rgba(254, 205, 211, ${(0.55 + pulse * 0.4).toFixed(3)})`;
          ctx.lineWidth = 1.8;
          const chevY = BASTION_Y - 15 - pulse * 2.5;
          ctx.beginPath();
          ctx.moveTo(cx - 8, chevY + 4);
          ctx.lineTo(cx, chevY - 3);
          ctx.lineTo(cx + 8, chevY + 4);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Extended tactical lane chevrons down the longer track
      ctx.save();
      ctx.strokeStyle = isActive ? activeAccent : pal.gridLine;
      ctx.globalAlpha = isActive ? 0.16 : 1;
      ctx.lineWidth = 1;
      for (let y = 58; y < BASTION_Y - 56; y += 72) {
        ctx.beginPath();
        ctx.moveTo(cx - 18, y);
        ctx.lineTo(cx, y + 10);
        ctx.lineTo(cx + 18, y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Active lane dashed targeting sightline from Hero up to nearest target (dimmed if no target)
    const sightX = LANE_CENTERS[this.activeLane];
    const sightStartY = HERO_Y - 22;
    const activeTarget = this.getActiveLaneTarget();

    ctx.save();
    if (activeTarget) {
      const targetEdgeY = activeTarget.enemy
        ? activeTarget.enemy.y + activeTarget.enemy.recoilY + activeTarget.enemy.radius + 4
        : activeTarget.fieldObject
          ? activeTarget.fieldObject.y + 18
          : activeTarget.iceShard
            ? activeTarget.iceShard.y + 12
            : activeTarget.bossModule
              ? activeTarget.bossModule.boss.y + 38
              : activeTarget.bossHull!.y + activeTarget.bossHull!.radius + 4;
      const sightEndY = Math.max(16, Math.min(sightStartY - 8, targetEdgeY));

      const sightGrad = ctx.createLinearGradient(sightX, sightStartY, sightX, sightEndY);
      sightGrad.addColorStop(0, activeAccent);
      sightGrad.addColorStop(1, '#FFFFFF');
      ctx.strokeStyle = sightGrad;
      ctx.globalAlpha = this.overdriveActiveTimer > 0 ? 0.72 : 0.56;
      ctx.setLineDash([6, 6]);
      ctx.lineDashOffset = -this.elapsedTime * 46;
      ctx.lineWidth = this.overdriveActiveTimer > 0 ? 2.0 : 1.4;
      ctx.beginPath();
      ctx.moveTo(sightX, sightStartY);
      ctx.lineTo(sightX, sightEndY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Crisp tactical target-lock reticle at the aim endpoint
      ctx.globalAlpha = this.overdriveActiveTimer > 0 ? 0.88 : 0.72;
      ctx.strokeStyle = activeAccent;
      ctx.lineWidth = 1.4;
      const tickR = 4.5 + Math.sin(this.elapsedTime * 10) * 0.8;
      ctx.beginPath();
      ctx.moveTo(sightX - tickR, sightEndY);
      ctx.lineTo(sightX, sightEndY - tickR);
      ctx.lineTo(sightX + tickR, sightEndY);
      ctx.lineTo(sightX, sightEndY + tickR);
      ctx.closePath();
      ctx.stroke();
    } else {
      // Muted/dimmed dashed sightline when active lane has no enemies or crystals
      const idleGrad = ctx.createLinearGradient(sightX, sightStartY, sightX, 20);
      idleGrad.addColorStop(0, activeAccent);
      idleGrad.addColorStop(0.75, activeAccent);
      idleGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.strokeStyle = idleGrad;
      ctx.globalAlpha = 0.16;
      ctx.setLineDash([4, 8]);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(sightX, sightStartY);
      ctx.lineTo(sightX, 20);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();

    // 3. Boss lane states (Cryo freeze, Vulnerable gold marker, Shield barriers) & attack telegraphs
    const activeBoss = this.enemies.find((e) => e.isBoss);
    if (activeBoss) {
      if (activeBoss.bossCryoLane !== null) {
        const left = LANE_CENTERS[activeBoss.bossCryoLane] - LANE_WIDTH / 2;
        const cryoGrad = ctx.createLinearGradient(0, 12, 0, BASTION_Y - 12);
        cryoGrad.addColorStop(0, 'rgba(56, 189, 248, 0.28)');
        cryoGrad.addColorStop(0.55, 'rgba(125, 211, 252, 0.12)');
        cryoGrad.addColorStop(1, 'rgba(56, 189, 248, 0.04)');
        ctx.fillStyle = cryoGrad;
        ctx.fillRect(left + 1, 10, LANE_WIDTH - 2, BASTION_Y - 14);
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.65)';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(left + 1.5, 10.5, LANE_WIDTH - 3, BASTION_Y - 15);
      }

      if (activeBoss.bossVulnerableLane !== null) {
        const vx = LANE_CENTERS[activeBoss.bossVulnerableLane];
        const vLeft = vx - LANE_WIDTH / 2;
        const pulse = 0.5 + 0.5 * Math.sin(this.elapsedTime * 7);
        const goldGrad = ctx.createLinearGradient(0, 12, 0, 210);
        goldGrad.addColorStop(0, `rgba(253, 224, 71, ${(0.22 + pulse * 0.12).toFixed(2)})`);
        goldGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = goldGrad;
        ctx.fillRect(vLeft + 2, 10, LANE_WIDTH - 4, 200);
      }

      if (activeBoss.telegraphLanes.length > 0) {
        const progress = Math.min(1, activeBoss.telegraphTimer / activeBoss.telegraphDuration);
        for (const l of activeBoss.telegraphLanes) {
          const left = LANE_CENTERS[l] - LANE_WIDTH / 2;
          ctx.fillStyle = `rgba(239, 68, 68, ${0.14 + progress * 0.22})`;
          ctx.fillRect(left, 10, LANE_WIDTH, BASTION_Y - 14);

          const fillH = (BASTION_Y - 14) * progress;
          ctx.fillStyle = 'rgba(248, 113, 113, 0.24)';
          ctx.fillRect(left, 10, LANE_WIDTH, fillH);

          ctx.strokeStyle = '#EF4444';
          ctx.lineWidth = 2;
          ctx.strokeRect(left + 1, 11, LANE_WIDTH - 2, BASTION_Y - 16);
        }
      }
    }

    // 4. Sector sweeping wave overlays
    if (
      this.ionStormActive ||
      this.timeAnomalyActive ||
      this.solarFlareActive ||
      this.quantumResonanceActive ||
      this.prismOverclockActive ||
      this.singularitySurgeActive ||
      this.magneticPulseActive ||
      this.naniteSwarmActive ||
      this.crimsonOverdriveActive ||
      this.chronoRiftActive ||
      this.eternityCollapseActive
    ) {
      const sweepY = ((this.elapsedTime * 270) % (WORLD_H + 140)) - 70;
      const stormGrad = ctx.createLinearGradient(0, sweepY - 60, 0, sweepY + 60);
      if (this.eternityCollapseActive) {
        stormGrad.addColorStop(0, 'rgba(253, 224, 71, 0)');
        stormGrad.addColorStop(0.5, 'rgba(253, 224, 71, 0.28)');
        stormGrad.addColorStop(1, 'rgba(244, 63, 94, 0)');
      } else if (this.chronoRiftActive) {
        stormGrad.addColorStop(0, 'rgba(167, 139, 250, 0)');
        stormGrad.addColorStop(0.5, 'rgba(129, 140, 248, 0.26)');
        stormGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
      } else if (this.crimsonOverdriveActive) {
        stormGrad.addColorStop(0, 'rgba(244, 63, 94, 0)');
        stormGrad.addColorStop(0.5, 'rgba(244, 63, 94, 0.28)');
        stormGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
      } else if (this.naniteSwarmActive) {
        stormGrad.addColorStop(0, 'rgba(74, 222, 128, 0)');
        stormGrad.addColorStop(0.5, 'rgba(74, 222, 128, 0.24)');
        stormGrad.addColorStop(1, 'rgba(16, 185, 129, 0)');
      } else if (this.magneticPulseActive) {
        stormGrad.addColorStop(0, 'rgba(34, 211, 238, 0)');
        stormGrad.addColorStop(0.5, 'rgba(6, 182, 212, 0.26)');
        stormGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      } else if (this.singularitySurgeActive) {
        stormGrad.addColorStop(0, 'rgba(251, 191, 36, 0)');
        stormGrad.addColorStop(0.5, 'rgba(251, 191, 36, 0.26)');
        stormGrad.addColorStop(1, 'rgba(244, 63, 94, 0)');
      } else if (this.prismOverclockActive) {
        stormGrad.addColorStop(0, 'rgba(96, 165, 250, 0)');
        stormGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.25)');
        stormGrad.addColorStop(1, 'rgba(167, 139, 250, 0)');
      } else if (this.solarFlareActive) {
        stormGrad.addColorStop(0, 'rgba(251, 146, 60, 0)');
        stormGrad.addColorStop(0.5, 'rgba(245, 158, 11, 0.28)');
        stormGrad.addColorStop(1, 'rgba(244, 63, 94, 0)');
      } else if (this.quantumResonanceActive) {
        stormGrad.addColorStop(0, 'rgba(45, 212, 191, 0)');
        stormGrad.addColorStop(0.5, 'rgba(244, 114, 182, 0.24)');
        stormGrad.addColorStop(1, 'rgba(45, 212, 191, 0)');
      } else if (this.timeAnomalyActive) {
        stormGrad.addColorStop(0, 'rgba(192, 132, 252, 0)');
        stormGrad.addColorStop(0.5, 'rgba(245, 158, 11, 0.22)');
        stormGrad.addColorStop(1, 'rgba(192, 132, 252, 0)');
      } else {
        stormGrad.addColorStop(0, 'rgba(34, 211, 238, 0)');
        stormGrad.addColorStop(0.5, 'rgba(34, 211, 238, 0.22)');
        stormGrad.addColorStop(1, 'rgba(232, 121, 249, 0)');
      }
      ctx.fillStyle = stormGrad;
      ctx.fillRect(0, sweepY - 60, WORLD_W, 120);
    }

    // Stasis Storm temporal field overlay
    if (this.stasisTimer > 0) {
      const pulse = 0.08 + Math.sin(this.elapsedTime * 6) * 0.03;
      ctx.fillStyle = `rgba(139, 92, 246, ${pulse})`;
      ctx.fillRect(0, 0, WORLD_W, BASTION_Y);

      ctx.strokeStyle = 'rgba(167, 139, 250, 0.16)';
      ctx.lineWidth = 1;
      for (let y = 30; y < BASTION_Y - 10; y += 56) {
        ctx.beginPath();
        ctx.moveTo(12, y);
        ctx.lineTo(WORLD_W - 12, y);
        ctx.stroke();
      }

      ctx.strokeStyle = 'rgba(167, 139, 250, 0.65)';
      ctx.lineWidth = 3;
      ctx.strokeRect(2, 2, WORLD_W - 4, BASTION_Y - 4);
    }

    // Overdrive golden border glow
    if (this.overdriveActiveTimer > 0) {
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, WORLD_W - 4, WORLD_H - 4);
    }

    // 4b. Acid pools & active magnetic trap
    for (const pool of this.acidPools) {
      const alpha = Math.min(1, pool.timer * 1.1) * 0.48;
      ctx.save();
      ctx.fillStyle = `rgba(132, 204, 22, ${alpha.toFixed(2)})`;
      ctx.strokeStyle = `rgba(190, 242, 100, ${(alpha * 1.35).toFixed(2)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(pool.x, pool.y, pool.radius, pool.radius * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    if (this.magneticTrapTimer > 0) {
      ctx.save();
      const pulse = 0.55 + Math.sin(this.elapsedTime * 6) * 0.2;
      ctx.strokeStyle = `rgba(56, 189, 248, ${pulse.toFixed(2)})`;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(LANE_CENTERS[1], 290, 128, this.elapsedTime * 2, this.elapsedTime * 2 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 5. Interactive Field Objects
    for (const fo of this.fieldObjects) {
      this.renderFieldObject(ctx, fo);
    }

    // 6. Auto-Turrets, Base Siege Flanking Turrets & Temporary Sentry Turrets
    for (let i = 0; i < this.turretLanes.length; i++) {
      const lane = this.turretLanes[i];
      const stunned = (this.turretStunTimers[i] || 0) > 0;
      this.renderTurret(ctx, LANE_CENTERS[lane], HERO_Y - 36, stunned);
    }
    for (const st of this.tempTurrets) {
      this.renderTurret(ctx, LANE_CENTERS[st.lane] + 18, HERO_Y - 38, this.solarFlareActive);
    }
    if (this.isBaseSiege && this.baseTurrets.length > 0) {
      for (const bt of this.baseTurrets) {
        this.renderTurret(ctx, bt.x, bt.y, this.solarFlareActive);
      }
    }

    // 7. Bastion & Hero
    this.renderBastion(ctx);
    this.renderHero(ctx);

    // 7a. Reflective Dome / Indestructibility barrier arc above Bastion
    if (this.indestructibilityTimer > 0 || this.reflectiveDomeTimer > 0) {
      ctx.save();
      const isInvuln = this.indestructibilityTimer > 0;
      ctx.strokeStyle = isInvuln ? '#FACC15' : '#34D399';
      ctx.lineWidth = isInvuln ? 3.4 : 2.6;
      ctx.globalAlpha = 0.72 + Math.sin(this.elapsedTime * 10) * 0.2;
      ctx.beginPath();
      ctx.moveTo(12, BASTION_Y - 4);
      ctx.quadraticCurveTo(WORLD_W / 2, BASTION_Y - 44, WORLD_W - 12, BASTION_Y - 4);
      ctx.stroke();
      ctx.restore();
    }

    // 7b. Active Interceptor Drone, Micro Drones & Repair Drone
    if (this.droneTimer > 0) {
      this.renderInterceptorDrone(ctx);
    }
    for (const md of this.microDrones) {
      ctx.save();
      ctx.translate(md.x, md.y);
      ctx.fillStyle = '#22D3EE';
      ctx.strokeStyle = '#CFFAFE';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(5, 0);
      ctx.lineTo(0, 6);
      ctx.lineTo(-5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    if (this.repairDroneTimer > 0) {
      const rx = WORLD_W / 2 + Math.sin(this.elapsedTime * 2.5) * 70;
      const ry = BASTION_Y - 26 + Math.cos(this.elapsedTime * 4) * 3;
      ctx.save();
      ctx.translate(rx, ry);
      ctx.fillStyle = '#065F46';
      ctx.strokeStyle = '#34D399';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#A7F3D0';
      ctx.fillRect(-1.8, -5, 3.6, 10);
      ctx.fillRect(-5, -1.8, 10, 3.6);
      ctx.restore();
    }

    // 7c. Digital Fog atmospheric veil
    if (this.sector.modifierType === 'digital_fog') {
      const fogGrad = ctx.createLinearGradient(0, 0, 0, 260);
      fogGrad.addColorStop(0, 'rgba(15, 23, 42, 0.56)');
      fogGrad.addColorStop(0.65, 'rgba(30, 41, 59, 0.25)');
      fogGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = fogGrad;
      ctx.fillRect(0, 0, WORLD_W, 260);
    }

    // 8. Enemies & Boss
    for (const e of this.enemies) {
      this.renderEnemy(ctx, e);
    }

    // 9. Enemy Ranged Bolts & Destructible Cryo Ice Shards
    for (const b of this.enemyBolts) {
      ctx.save();
      if (b.kind === 'ice_shard' || b.destructible) {
        const flash = (b.hitFlash || 0) > 0;
        const r = b.radius || 14;
        ctx.translate(b.x, b.y);
        ctx.fillStyle = flash ? '#FFFFFF' : '#0284C7';
        ctx.strokeStyle = '#E0F2FE';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, r);
        ctx.lineTo(r * 0.68, -r * 0.15);
        ctx.lineTo(0, -r * 0.9);
        ctx.lineTo(-r * 0.68, -r * 0.15);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#BAE6FD';
        ctx.beginPath();
        ctx.moveTo(0, r * 0.6);
        ctx.lineTo(r * 0.28, -r * 0.15);
        ctx.lineTo(0, -r * 0.5);
        ctx.lineTo(-r * 0.28, -r * 0.15);
        ctx.closePath();
        ctx.fill();

        if (b.hp !== undefined && b.maxHp) {
          const bw = 24;
          ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
          ctx.fillRect(-bw / 2, -r - 7, bw, 3.5);
          ctx.fillStyle = '#7DD3FC';
          ctx.fillRect(-bw / 2, -r - 7, bw * Math.max(0, b.hp / b.maxHp), 3.5);
        }
      } else if (b.kind === 'mortar_shell') {
        const flash = (b.hitFlash || 0) > 0;
        const r = b.radius || 11;
        ctx.fillStyle = flash ? '#FFFFFF' : '#EA580C';
        ctx.strokeStyle = '#FED7AA';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(b.x, b.y, r * 0.42, 0, Math.PI * 2);
        ctx.fill();
        if (b.hp !== undefined && b.maxHp) {
          ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
          ctx.fillRect(b.x - 10, b.y - r - 6, 20, 3);
          ctx.fillStyle = '#FB923C';
          ctx.fillRect(b.x - 10, b.y - r - 6, 20 * Math.max(0, b.hp / b.maxHp), 3);
        }
      } else if (b.kind === 'sniper_bolt') {
        ctx.fillStyle = b.color;
        ctx.fillRect(b.x - 2.2, b.y - 10, 4.4, 20);
        ctx.fillStyle = '#FFF1F2';
        ctx.fillRect(b.x - 1, b.y - 7, 2, 14);
      } else {
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(b.x, b.y, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFF7ED';
        ctx.beginPath();
        ctx.arc(b.x, b.y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 10. Hero Projectiles
    for (const p of this.projectiles) {
      ctx.save();
      ctx.translate(p.x, p.y);
      const angle = Math.atan2(p.vy, p.vx);
      ctx.rotate(angle);
      if (p.isIntercept) {
        ctx.shadowColor = '#2DD4BF';
        ctx.shadowBlur = 10;
        ctx.fillStyle = '#2DD4BF';
        const len = 21;
        const wid = 5.2;
        ctx.beginPath();
        ctx.moveTo(len, 0);
        ctx.lineTo(-len * 0.45, -wid);
        ctx.lineTo(-len * 0.78, 0);
        ctx.lineTo(-len * 0.45, wid);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.moveTo(len * 0.78, 0);
        ctx.lineTo(-len * 0.25, -wid * 0.46);
        ctx.lineTo(-len * 0.45, 0);
        ctx.lineTo(-len * 0.25, wid * 0.46);
        ctx.closePath();
        ctx.fill();
      } else if (!p.fromTurret && p.weaponId === 'rail_lance') {
        ctx.shadowColor = '#FACC15';
        ctx.shadowBlur = 8;
        ctx.fillStyle = p.color;
        const len = 23;
        const wid = 2.8;
        ctx.beginPath();
        ctx.moveTo(len, 0);
        ctx.lineTo(-len * 0.6, -wid);
        ctx.lineTo(-len * 0.85, 0);
        ctx.lineTo(-len * 0.6, wid);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FEF9C3';
        ctx.fillRect(-len * 0.4, -1, len * 1.1, 2);
      } else if (!p.fromTurret && p.weaponId === 'plasma_scatter') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.isCrit ? 6.2 : 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFEDD5';
        ctx.beginPath();
        ctx.arc(1.5, 0, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (!p.fromTurret && p.weaponId === 'arc_projector') {
        ctx.fillStyle = p.color;
        const len = 13;
        const wid = 2.6;
        ctx.beginPath();
        ctx.moveTo(len, 0);
        ctx.lineTo(-len * 0.3, -wid);
        ctx.lineTo(-len * 0.65, 0);
        ctx.lineTo(-len * 0.3, wid);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#EDE9FE';
        ctx.fillRect(-3, -0.9, 10, 1.8);
      } else if (!p.fromTurret && p.weaponId === 'void_resonator') {
        ctx.shadowColor = '#F43F5E';
        ctx.shadowBlur = p.isCrit ? 8 : 4;
        ctx.fillStyle = p.color;
        const len = p.isCrit ? 16 : 13;
        const wid = p.isCrit ? 4.4 : 3.6;
        ctx.beginPath();
        ctx.moveTo(len, 0);
        ctx.lineTo(0, -wid);
        ctx.lineTo(-len * 0.65, 0);
        ctx.lineTo(0, wid);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FFE4E6';
        ctx.beginPath();
        ctx.moveTo(len * 0.6, 0);
        ctx.lineTo(0, -1.6);
        ctx.lineTo(-len * 0.3, 0);
        ctx.lineTo(0, 1.6);
        ctx.closePath();
        ctx.fill();
      } else if (!p.fromTurret && p.weaponId === 'acid_launcher') {
        ctx.fillStyle = '#84CC16';
        ctx.beginPath();
        ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ECFCCB';
        ctx.beginPath();
        ctx.arc(1.5, 0, 2.3, 0, Math.PI * 2);
        ctx.fill();
      } else if (!p.fromTurret && p.weaponId === 'grav_mortar') {
        ctx.shadowColor = '#FB923C';
        ctx.shadowBlur = 7;
        ctx.fillStyle = '#FB923C';
        ctx.beginPath();
        ctx.arc(0, 0, 6.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FEF3C7';
        ctx.beginPath();
        ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
        ctx.fill();
      } else if (!p.fromTurret && p.weaponId === 'ricochet_disc') {
        ctx.fillStyle = '#34D399';
        ctx.beginPath();
        ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ECFDF5';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      } else if (!p.fromTurret && p.weaponId === 'wasp_missiles') {
        ctx.fillStyle = '#F59E0B';
        ctx.fillRect(-7, -2.2, 14, 4.4);
        ctx.fillStyle = '#FEF3C7';
        ctx.fillRect(3, -1.3, 5, 2.6);
      } else if (!p.fromTurret && p.weaponId === 'shadow_sniper') {
        ctx.shadowColor = '#C084FC';
        ctx.shadowBlur = 8;
        ctx.fillStyle = '#C084FC';
        ctx.fillRect(-13, -1.6, 26, 3.2);
        ctx.fillStyle = '#FAF5FF';
        ctx.fillRect(-8, -0.8, 18, 1.6);
      } else {
        ctx.fillStyle = p.color;
        const len = p.fromOverdrive ? 17 : p.isCrit ? 14 : p.fromTurret ? 8 : 11;
        const wid = p.fromOverdrive ? 5 : p.isCrit ? 4.2 : 3;
        ctx.beginPath();
        ctx.moveTo(len, 0);
        ctx.lineTo(-len * 0.4, -wid);
        ctx.lineTo(-len * 0.7, 0);
        ctx.lineTo(-len * 0.4, wid);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // 11. Active visual skill & field effects
    this.renderSkillEffects(ctx);

    // 12. Particles & Geometric Shards
    for (const pt of this.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.alpha);
      ctx.translate(pt.x, pt.y);
      ctx.fillStyle = pt.color;
      if (pt.shape === 'shard') {
        ctx.rotate(pt.angle || 0);
        const s = pt.size;
        ctx.beginPath();
        ctx.moveTo(s, 0);
        ctx.lineTo(-s * 0.55, -s * 0.58);
        ctx.lineTo(-s * 0.25, s * 0.52);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.lineWidth = 0.7;
        ctx.stroke();
      } else {
        if (pt.shape === 'diamond') ctx.rotate(Math.PI / 4);
        ctx.fillRect(-pt.size / 2, -pt.size / 2, pt.size, pt.size);
      }
      ctx.restore();
    }

    // 12b. Pulsing scan reticle on newly discovered enemy/item while modal is open
    if (this.awaitingDiscovery && this.discoveryHighlights.length > 0) {
      const { x, y, radius, color } = this.discoveryHighlights[0];
      const t = performance.now() / 1000;
      const pulse = 1 + Math.sin(t * 5.5) * 0.1;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(x, y, radius * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, radius * 0.85, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 13. Floating damage numbers
    for (const ft of this.floatingTexts) {
      const alpha = 1 - Math.pow(ft.life / ft.maxLife, 1.8);
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.font = `700 ${Math.round(12 * ft.scale)}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#020617';
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    ctx.restore();
  }

  private renderArchitecturalBackdrop(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = this.sector.palette.allyPrimary;
    for (const n of this.ambientNodes) {
      ctx.globalAlpha = n.alpha;
      ctx.fillRect(n.x, n.y, n.size, n.size);
    }
    ctx.globalAlpha = 1;

    ctx.fillStyle = 'rgba(255,255,255,0.024)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(130, 0);
    ctx.lineTo(0, 160);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(WORLD_W, 0);
    ctx.lineTo(WORLD_W - 110, 0);
    ctx.lineTo(WORLD_W, 140);
    ctx.closePath();
    ctx.fill();
  }

  private renderFieldObject(ctx: CanvasRenderingContext2D, fo: FieldObjectEntity) {
    const bob = Math.sin(fo.pulsePhase) * 3;
    const y = fo.y + bob;

    ctx.save();
    if (fo.kind === 'crystal') {
      ctx.beginPath();
      ctx.arc(fo.x, y, 22, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(34, 211, 238, 0.14)';
      ctx.fill();

      ctx.fillStyle = fo.hitFlash > 0 ? '#FFFFFF' : '#22D3EE';
      ctx.beginPath();
      ctx.moveTo(fo.x, y - 16);
      ctx.lineTo(fo.x + 12, y);
      ctx.lineTo(fo.x, y + 16);
      ctx.lineTo(fo.x - 12, y);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = fo.hitFlash > 0 ? '#FFFFFF' : '#A5F3FC';
      ctx.beginPath();
      ctx.moveTo(fo.x, y - 16);
      ctx.lineTo(fo.x + 12, y);
      ctx.lineTo(fo.x, y + 3);
      ctx.closePath();
      ctx.fill();

      // Pulsing target arrow & short readable tag above energy crystal
      const arrowBounce = Math.sin(this.elapsedTime * 6.5 + fo.pulsePhase) * 3.2;
      const isGoal = this.mission.objectiveType === 'collect_crystals';
      const tagColor = isGoal ? '#FDE047' : '#67E8F9';
      const tagLabel = isGoal ? 'ЦЕЛЬ' : '+ЗОЛОТО';

      ctx.fillStyle = 'rgba(2, 6, 23, 0.78)';
      const tagW = isGoal ? 38 : 54;
      ctx.fillRect(fo.x - tagW / 2, y - 47 + arrowBounce, tagW, 13);
      ctx.strokeStyle = isGoal ? 'rgba(253, 224, 71, 0.65)' : 'rgba(103, 232, 249, 0.55)';
      ctx.lineWidth = 1;
      ctx.strokeRect(fo.x - tagW / 2, y - 47 + arrowBounce, tagW, 13);

      ctx.font = '700 8.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = tagColor;
      ctx.fillText(tagLabel, fo.x, y - 37.5 + arrowBounce);

      // Pulsing downward pointer chevron
      ctx.fillStyle = tagColor;
      ctx.beginPath();
      ctx.moveTo(fo.x, y - 24 + arrowBounce);
      ctx.lineTo(fo.x - 5.5, y - 31 + arrowBounce);
      ctx.lineTo(fo.x + 5.5, y - 31 + arrowBounce);
      ctx.closePath();
      ctx.fill();
    } else if (fo.kind === 'emp_cell') {
      ctx.beginPath();
      ctx.arc(fo.x, y, 22, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(245, 158, 11, 0.16)';
      ctx.fill();

      ctx.fillStyle = fo.hitFlash > 0 ? '#FFFFFF' : '#D97706';
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (Math.PI / 3) * k;
        const px = fo.x + Math.cos(a) * 14;
        const py = y + Math.sin(a) * 14;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Lightning bolt symbol inside
      ctx.fillStyle = '#FEF3C7';
      ctx.beginPath();
      ctx.moveTo(fo.x + 2, y - 8);
      ctx.lineTo(fo.x - 5, y + 1);
      ctx.lineTo(fo.x + 1, y + 1);
      ctx.lineTo(fo.x - 2, y + 8);
      ctx.lineTo(fo.x + 5, y - 1);
      ctx.lineTo(fo.x - 1, y - 1);
      ctx.closePath();
      ctx.fill();
    } else if (fo.kind === 'repair_pod') {
      ctx.beginPath();
      ctx.arc(fo.x, y, 22, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(52, 211, 153, 0.16)';
      ctx.fill();

      ctx.fillStyle = fo.hitFlash > 0 ? '#FFFFFF' : '#065F46';
      ctx.strokeStyle = '#34D399';
      ctx.lineWidth = 1.6;
      ctx.fillRect(fo.x - 12, y - 12, 24, 24);
      ctx.strokeRect(fo.x - 12, y - 12, 24, 24);

      ctx.fillStyle = '#A7F3D0';
      ctx.fillRect(fo.x - 2.5, y - 7, 5, 14);
      ctx.fillRect(fo.x - 7, y - 2.5, 14, 5);
    } else if (fo.kind === 'emp_mine') {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.15)';
      ctx.beginPath();
      ctx.arc(fo.x, y, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = fo.hitFlash > 0 ? '#FFFFFF' : '#0C4A6E';
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(fo.x, y, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#BAE6FD';
      ctx.beginPath();
      ctx.arc(fo.x, y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (fo.kind === 'plasma_barrel') {
      ctx.fillStyle = fo.hitFlash > 0 ? '#FFFFFF' : '#7C2D12';
      ctx.strokeStyle = '#FB923C';
      ctx.lineWidth = 1.6;
      ctx.fillRect(fo.x - 10, y - 14, 20, 28);
      ctx.strokeRect(fo.x - 10, y - 14, 20, 28);
      ctx.fillStyle = '#FDBA74';
      ctx.fillRect(fo.x - 7, y - 4, 14, 8);
    } else if (fo.kind === 'data_capsule') {
      ctx.fillStyle = fo.hitFlash > 0 ? '#FFFFFF' : '#312E81';
      ctx.strokeStyle = '#A78BFA';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(fo.x, y - 15);
      ctx.lineTo(fo.x + 12, y - 6);
      ctx.lineTo(fo.x + 12, y + 8);
      ctx.lineTo(fo.x, y + 15);
      ctx.lineTo(fo.x - 12, y + 8);
      ctx.lineTo(fo.x - 12, y - 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#DDD6FE';
      ctx.fillRect(fo.x - 4, y - 4, 8, 8);
    } else if (fo.kind === 'repair_container') {
      ctx.fillStyle = fo.hitFlash > 0 ? '#FFFFFF' : '#064E3B';
      ctx.strokeStyle = '#6EE7B7';
      ctx.lineWidth = 1.6;
      ctx.fillRect(fo.x - 13, y - 10, 26, 20);
      ctx.strokeRect(fo.x - 13, y - 10, 26, 20);
      ctx.fillStyle = '#A7F3D0';
      ctx.fillRect(fo.x - 2, y - 6, 4, 12);
      ctx.fillRect(fo.x - 6, y - 2, 12, 4);
    } else if (fo.kind === 'overclock_beacon') {
      ctx.fillStyle = fo.hitFlash > 0 ? '#FFFFFF' : '#713F12';
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(fo.x, y - 16);
      ctx.lineTo(fo.x + 12, y + 12);
      ctx.lineTo(fo.x - 12, y + 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(fo.x, y + 3, 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (fo.kind === 'cooldown_reset') {
      ctx.fillStyle = fo.hitFlash > 0 ? '#FFFFFF' : '#083344';
      ctx.strokeStyle = '#22D3EE';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(fo.x, y, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#A5F3FC';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(fo.x, y, 7.5, -0.5, Math.PI * 1.25);
      ctx.stroke();
    } else if (fo.kind === 'grav_anchor') {
      ctx.fillStyle = fo.hitFlash > 0 ? '#FFFFFF' : '#1E1B4B';
      ctx.strokeStyle = '#818CF8';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(fo.x, y, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#C7D2FE';
      ctx.beginPath();
      ctx.arc(fo.x, y, 4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // gold_safe
      ctx.fillStyle = fo.hitFlash > 0 ? '#FFFFFF' : '#451A03';
      ctx.strokeStyle = '#FBBF24';
      ctx.lineWidth = 1.8;
      ctx.fillRect(fo.x - 13, y - 12, 26, 24);
      ctx.strokeRect(fo.x - 13, y - 12, 26, 24);
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(fo.x, y, 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    const w = 30;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(fo.x - w / 2, y + 20, w, 4);
    ctx.fillStyle =
      fo.kind === 'emp_cell' || fo.kind === 'gold_safe' || fo.kind === 'overclock_beacon'
        ? '#FBBF24'
        : fo.kind === 'repair_pod' || fo.kind === 'repair_container'
          ? '#34D399'
          : fo.kind === 'plasma_barrel'
            ? '#FB923C'
            : fo.kind === 'data_capsule' || fo.kind === 'grav_anchor'
              ? '#A78BFA'
              : '#67E8F9';
    ctx.fillRect(fo.x - w / 2, y + 20, w * Math.max(0, fo.hp / fo.maxHp), 4);
    ctx.restore();
  }

  private renderTurret(ctx: CanvasRenderingContext2D, x: number, y: number, stunned = false) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = stunned ? '#1E1B4B' : '#0F172A';
    ctx.strokeStyle = stunned ? '#F59E0B' : this.sector.palette.allySecondary;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(9, 0);
    ctx.lineTo(6, 8);
    ctx.lineTo(-6, 8);
    ctx.lineTo(-9, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = stunned ? '#FB7185' : this.sector.palette.allyPrimary;
    ctx.fillRect(-2, -12, 4, 7);

    if (stunned) {
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  private renderBastion(ctx: CanvasRenderingContext2D) {
    const pal = this.sector.palette;
    const hpRatio = Math.max(0, this.bastionHp / this.bastionMaxHp);

    ctx.save();
    ctx.fillStyle = this.bastionHitFlash > 0 ? '#7F1D1D' : '#111827';
    ctx.beginPath();
    ctx.moveTo(8, BASTION_Y + 6);
    ctx.lineTo(32, BASTION_Y - 4);
    ctx.lineTo(WORLD_W - 32, BASTION_Y - 4);
    ctx.lineTo(WORLD_W - 8, BASTION_Y + 6);
    ctx.lineTo(WORLD_W - 8, WORLD_H - 4);
    ctx.lineTo(8, WORLD_H - 4);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = this.bastionHitFlash > 0 ? '#FB7185' : pal.allyPrimary;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.globalAlpha = 1;

    const barW = 240;
    const barX = (WORLD_W - barW) / 2;
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(barX, BASTION_Y + 14, barW, 6);
    ctx.fillStyle = hpRatio > 0.4 ? pal.allyPrimary : '#FB7185';
    ctx.fillRect(barX, BASTION_Y + 14, barW * hpRatio, 6);

    ctx.fillStyle = pal.allyPrimary;
    ctx.beginPath();
    ctx.moveTo(WORLD_W / 2, BASTION_Y - 2);
    ctx.lineTo(WORLD_W / 2 + 12, BASTION_Y + 10);
    ctx.lineTo(WORLD_W / 2, BASTION_Y + 22);
    ctx.lineTo(WORLD_W / 2 - 12, BASTION_Y + 10);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.moveTo(WORLD_W / 2, BASTION_Y + 4);
    ctx.lineTo(WORLD_W / 2 + 5, BASTION_Y + 10);
    ctx.lineTo(WORLD_W / 2, BASTION_Y + 16);
    ctx.lineTo(WORLD_W / 2 - 5, BASTION_Y + 10);
    ctx.closePath();
    ctx.fill();

    if (this.bastionShield > 0) {
      const shieldRatio = Math.min(1, this.bastionShield / this.bastionMaxShield);
      const pulse = 0.65 + Math.sin(this.elapsedTime * 7) * 0.2;
      ctx.strokeStyle = `rgba(56, 189, 248, ${pulse})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(16, BASTION_Y + 2);
      ctx.quadraticCurveTo(WORLD_W / 2, BASTION_Y - 28, WORLD_W - 16, BASTION_Y + 2);
      ctx.stroke();

      const shieldGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
      shieldGrad.addColorStop(0, '#38BDF8');
      shieldGrad.addColorStop(1, '#FDE047');
      ctx.fillStyle = shieldGrad;
      ctx.fillRect(barX, BASTION_Y + 10, barW * shieldRatio, 3);
    }

    // Physical Citadel Energy Walls during Base Siege mode
    if (this.isBaseSiege && this.baseWallMaxHp > 0 && this.baseWallHp > 0) {
      const wallRatio = Math.max(0, Math.min(1, this.baseWallHp / this.baseWallMaxHp));
      const wallY = BASTION_Y - 12;
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.85)';
      ctx.lineWidth = 3.2;
      for (const cx of LANE_CENTERS) {
        const half = (LANE_WIDTH - 10) * 0.5 * wallRatio;
        ctx.fillStyle = 'rgba(34, 211, 238, 0.16)';
        ctx.fillRect(cx - half, wallY - 3, half * 2, 6);
        ctx.beginPath();
        ctx.moveTo(cx - half, wallY);
        ctx.lineTo(cx + half, wallY);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  private renderLaneModifierBadge(
    ctx: CanvasRenderingContext2D,
    cx: number,
    y: number,
    kind: 'overheat' | 'cryo_storm'
  ) {
    ctx.save();
    const isHeat = kind === 'overheat';
    const pulse = 0.8 + Math.sin(this.elapsedTime * 5) * 0.2;
    ctx.globalAlpha = pulse;

    // Compact dark backing badge at top of active lane
    ctx.fillStyle = isHeat ? 'rgba(69, 10, 10, 0.78)' : 'rgba(8, 47, 73, 0.78)';
    ctx.strokeStyle = isHeat ? 'rgba(248, 113, 113, 0.75)' : 'rgba(125, 211, 252, 0.8)';
    ctx.lineWidth = 1.2;
    ctx.fillRect(cx - 38, y - 10, 76, 20);
    ctx.strokeRect(cx - 38, y - 10, 76, 20);

    // Geometric icon on the left side of the badge
    const ix = cx - 26;
    const iy = y;
    if (isHeat) {
      // Flame silhouette
      ctx.fillStyle = '#FB923C';
      ctx.beginPath();
      ctx.moveTo(ix, iy - 6.5);
      ctx.quadraticCurveTo(ix + 5.5, iy - 1, ix + 3.5, iy + 5);
      ctx.quadraticCurveTo(ix, iy + 7, ix - 3.5, iy + 5);
      ctx.quadraticCurveTo(ix - 5.5, iy - 1, ix, iy - 6.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(ix, iy + 2, 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // 6-ray geometric snowflake
      ctx.strokeStyle = '#BAE6FD';
      ctx.lineWidth = 1.3;
      for (let k = 0; k < 3; k++) {
        const a = (Math.PI / 3) * k;
        ctx.beginPath();
        ctx.moveTo(ix - Math.cos(a) * 5.5, iy - Math.sin(a) * 5.5);
        ctx.lineTo(ix + Math.cos(a) * 5.5, iy + Math.sin(a) * 5.5);
        ctx.stroke();
      }
      ctx.fillStyle = '#E0F2FE';
      ctx.beginPath();
      ctx.arc(ix, iy, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.font = '700 8.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = isHeat ? '#FECACA' : '#E0F2FE';
    ctx.fillText(isHeat ? 'ПЕРЕГРЕВ' : 'КРИО', cx - 16, y + 3);
    ctx.restore();
  }

  private renderHero(ctx: CanvasRenderingContext2D) {
    const skin = this.heroSkin;
    const x = this.heroX;
    const y = HERO_Y + this.heroRecoil;
    const overclocked = this.overdriveActiveTimer > 0 || this.stasisTimer > 0;
    const accent =
      this.overdriveActiveTimer > 0
        ? '#FDE047'
        : this.stasisTimer > 0
          ? '#A78BFA'
          : skin.primaryColor;

    // Quick motion-streak afterimage during the 90 ms lane switch glide
    if (this.heroMoveElapsed < this.heroMoveDuration) {
      const trailAlpha = (1 - this.heroMoveElapsed / this.heroMoveDuration) * 0.38;
      const trailGrad = ctx.createLinearGradient(this.heroMoveStartX, y, x, y);
      trailGrad.addColorStop(0, 'rgba(255,255,255,0)');
      trailGrad.addColorStop(1, accent);
      ctx.save();
      ctx.globalAlpha = trailAlpha;
      ctx.fillStyle = trailGrad;
      const minX = Math.min(this.heroMoveStartX, x);
      const spanW = Math.abs(x - this.heroMoveStartX);
      ctx.fillRect(minX, y - 9, spanW, 18);
      ctx.restore();
    }

    ctx.save();
    ctx.translate(x, y);

    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.38;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 10, 22, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Subtle Intercept readiness / primed / recharge arc around Hero base
    if (this.interceptActiveTimer > 0) {
      const pulse = 0.72 + Math.sin(this.elapsedTime * 16) * 0.24;
      ctx.save();
      ctx.shadowColor = '#2DD4BF';
      ctx.shadowBlur = 10;
      ctx.strokeStyle = '#2DD4BF';
      ctx.globalAlpha = pulse;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 2, 26, Math.PI * 0.88, Math.PI * 2.12);
      ctx.stroke();
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 2, 23, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
      ctx.restore();
    } else if (this.interceptCooldown <= 0) {
      ctx.save();
      ctx.strokeStyle = '#2DD4BF';
      ctx.globalAlpha = 0.52 + Math.sin(this.elapsedTime * 5) * 0.14;
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.arc(0, 2, 25, Math.PI * 0.12, Math.PI * 0.88);
      ctx.stroke();
      ctx.restore();
    } else {
      const charge = 1 - Math.min(1, this.interceptCooldown / this.interceptCooldownMax);
      ctx.save();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 2, 25, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(45, 212, 191, 0.5)';
      ctx.beginPath();
      ctx.arc(0, 2, 25, Math.PI * 0.15, Math.PI * (0.15 + 0.7 * charge));
      ctx.stroke();
      ctx.restore();
    }

    // Core Overcharge / Aegis Protocol ring around Hero
    if (this.coreOverchargeTimer > 0 || this.aegisProtocolTimer > 0) {
      const pulse = 0.65 + Math.sin(this.elapsedTime * 14) * 0.25;
      ctx.save();
      ctx.strokeStyle = this.aegisProtocolTimer > 0 ? '#2DD4BF' : '#FACC15';
      ctx.globalAlpha = pulse;
      ctx.lineWidth = 2.1;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, 29, this.elapsedTime * 3, this.elapsedTime * 3 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Hero skin decorative wings
    if (skin.wingStyle === 'blade' || skin.wingStyle === 'seraph' || skin.wingStyle === 'crown' || skin.wingStyle === 'phantom' || skin.wingStyle === 'prismatic') {
      ctx.save();
      ctx.fillStyle = skin.secondaryColor;
      ctx.globalAlpha = 0.34;
      if (skin.wingStyle === 'blade') {
        ctx.beginPath();
        ctx.moveTo(-13, 3);
        ctx.lineTo(-24, -10);
        ctx.lineTo(-16, 12);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(13, 3);
        ctx.lineTo(24, -10);
        ctx.lineTo(16, 12);
        ctx.closePath();
        ctx.fill();
      } else if (skin.wingStyle === 'seraph' || skin.wingStyle === 'prismatic') {
        ctx.beginPath();
        ctx.moveTo(-12, 0);
        ctx.lineTo(-25, -4);
        ctx.lineTo(-20, 12);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(12, 0);
        ctx.lineTo(25, -4);
        ctx.lineTo(20, 12);
        ctx.closePath();
        ctx.fill();
      } else if (skin.wingStyle === 'phantom') {
        ctx.strokeStyle = skin.primaryColor;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 1, 21, Math.PI * 0.85, Math.PI * 1.15);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 1, 21, -Math.PI * 0.15, Math.PI * 0.15);
        ctx.stroke();
      } else if (skin.wingStyle === 'crown') {
        ctx.strokeStyle = skin.primaryColor;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-11, -9);
        ctx.lineTo(-19, -15);
        ctx.moveTo(11, -9);
        ctx.lineTo(19, -15);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (overclocked) {
      ctx.fillStyle =
        this.overdriveActiveTimer > 0 ? 'rgba(250, 204, 21, 0.45)' : 'rgba(167, 139, 250, 0.42)';
      ctx.beginPath();
      ctx.moveTo(-14, 2);
      ctx.lineTo(-28, -8);
      ctx.lineTo(-18, 12);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(14, 2);
      ctx.lineTo(28, -8);
      ctx.lineTo(18, 12);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = skin.hullColor;
    ctx.strokeStyle = this.interceptActiveTimer > 0 ? '#2DD4BF' : accent;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(15, 2);
    ctx.lineTo(10, 14);
    ctx.lineTo(-10, 14);
    ctx.lineTo(-15, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = this.interceptActiveTimer > 0 ? '#FDE047' : skin.coreColor;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(7, 2);
    ctx.lineTo(0, 8);
    ctx.lineTo(-7, 2);
    ctx.closePath();
    ctx.fill();

    // Weapon-specific barrel silhouette on Hero craft
    if (this.weapon.id === 'plasma_scatter') {
      ctx.fillStyle = '#FB923C';
      ctx.fillRect(-6, -21, 3.6, 8);
      ctx.fillRect(2.4, -21, 3.6, 8);
      ctx.fillStyle = '#FFEDD5';
      ctx.fillRect(-5, -22, 1.6, 3);
      ctx.fillRect(3.4, -22, 1.6, 3);
    } else if (this.weapon.id === 'rail_lance') {
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(-3.6, -27, 2.2, 13);
      ctx.fillRect(1.4, -27, 2.2, 13);
      ctx.fillStyle = '#FEF9C3';
      ctx.fillRect(-1.1, -24, 2.2, 6);
    } else if (this.weapon.id === 'arc_projector') {
      ctx.strokeStyle = '#A78BFA';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-5.5, -12);
      ctx.lineTo(-7.5, -22);
      ctx.moveTo(5.5, -12);
      ctx.lineTo(7.5, -22);
      ctx.stroke();
      ctx.fillStyle = '#EDE9FE';
      ctx.beginPath();
      ctx.arc(0, -18, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.weapon.id === 'void_resonator') {
      const rampGlow = this.voidResonatorHits > 0 ? 0.55 + (this.voidResonatorHits / 6) * 0.45 : 0.4;
      ctx.fillStyle = '#F43F5E';
      ctx.beginPath();
      ctx.moveTo(0, -25);
      ctx.lineTo(4.2, -16);
      ctx.lineTo(0, -13);
      ctx.lineTo(-4.2, -16);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = `rgba(255, 228, 230, ${rampGlow})`;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    } else {
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(-3.5, -22, 2.2, 8);
      ctx.fillRect(1.3, -22, 2.2, 8);
    }

    ctx.restore();
  }

  private renderEnemy(ctx: CanvasRenderingContext2D, e: EnemyEntity) {
    const pal = this.sector.palette;
    const flash = e.hitFlash > 0;
    const slowed = e.slowTimer > 0 || this.stasisTimer > 0;
    const stunned = e.stunTimer > 0;
    const drawY = e.y + e.recoilY;

    // 3-lane boss outer conduits, shielded plates, vulnerable golden beacon & destructible modules
    if (e.isBoss) {
      ctx.save();
      const accent = this.getBossAccentColor(e.type);

      // Structural energy conduits linking center hull to lanes 0 and 2
      if (e.bossModules.length > 0 || e.bossShieldedLanes.length > 0 || e.bossVulnerableLane !== null) {
        ctx.strokeStyle = e.bossReconfigFlash > 0 ? '#FDE047' : accent;
        ctx.globalAlpha = e.bossReconfigFlash > 0 ? 0.85 : 0.34;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(LANE_CENTERS[0], drawY + 12);
        ctx.lineTo(e.x, drawY + 4);
        ctx.lineTo(LANE_CENTERS[2], drawY + 12);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // Lane shield barriers (Boss Perimeter / Architect / Prism / Chronos / Shield Gen)
      const shieldGenActive = e.bossModules.some((m) => !m.destroyed && m.kind === 'shield_gen');
      const shieldedLanes = [...e.bossShieldedLanes];
      if (shieldGenActive && !shieldedLanes.includes(1)) shieldedLanes.push(1);
      for (const sl of shieldedLanes) {
        const sx = LANE_CENTERS[sl];
        const sy = drawY + 46;
        ctx.strokeStyle = e.shieldFlash > 0 ? '#E0F2FE' : '#38BDF8';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(sx, sy - 22, 34, Math.PI * 0.22, Math.PI * 0.78);
        ctx.stroke();
        ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
        ctx.fillRect(sx - 30, sy - 6, 60, 7);
      }

      // Golden vulnerable weak-spot lane marker
      if (e.bossVulnerableLane !== null) {
        const vx = LANE_CENTERS[e.bossVulnerableLane];
        const vy = drawY + 48;
        const pulse = 0.75 + Math.sin(this.elapsedTime * 8) * 0.22;
        ctx.globalAlpha = pulse;
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.moveTo(vx, vy - 8);
        ctx.lineTo(vx + 7, vy);
        ctx.lineTo(vx, vy + 8);
        ctx.lineTo(vx - 7, vy);
        ctx.closePath();
        ctx.fill();
        ctx.font = '700 8.5px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#FEF08A';
        ctx.fillText('УЯЗВИМ', vx, vy + 18);
        ctx.globalAlpha = 1;
      }

      // Invulnerability void dome
      if (e.bossInvulnerable) {
        ctx.strokeStyle = '#C084FC';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(e.x, drawY, e.radius + 12, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.restore();
    }

    ctx.save();
    ctx.translate(e.x, drawY);

    if (this.stasisTimer > 0 && !e.isBoss) {
      ctx.strokeStyle = 'rgba(167, 139, 250, 0.55)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 3, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (e.vulnerableTimer > 0 && !e.isBoss) {
      ctx.strokeStyle = 'rgba(236, 72, 153, 0.8)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 5, -this.elapsedTime * 2.5, -this.elapsedTime * 2.5 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (stunned) {
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    const danger =
      e.type === 'sapper' ? Math.max(0, Math.min(1, (e.y - (BASTION_Y - 280)) / 260)) : 0;
    const phaseGlitch =
      e.type === 'phase_jumper' && e.y > 100 && e.y < BASTION_Y - 120 && e.specialCooldown < 0.85
        ? Math.max(0, Math.min(1, 1 - e.specialCooldown / 0.85))
        : 0;
    const carrierPrep =
      e.type === 'carrier' && e.y > 60 && e.y < BASTION_Y - 90 && e.specialCooldown < 1.15
        ? Math.max(0, Math.min(1, 1 - e.specialCooldown / 1.15))
        : 0;
    const carrierCharge = Math.max(carrierPrep, Math.min(1, e.bayFlash / 0.45));

    const isStealthCloaked = e.type === 'stealth' && e.y < 430 && !flash;
    if (isStealthCloaked) {
      ctx.globalAlpha = 0.28;
    }

    if (e.acidMeltTimer > 0) {
      ctx.strokeStyle = 'rgba(132, 204, 22, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    drawEnemyModel(ctx, {
      type: e.type,
      time: this.elapsedTime,
      hitFlash: flash,
      slowed,
      elite: e.elite,
      bossPhase: e.bossPhase,
      omega: e.omega,
      reflectActive: e.reflectActive,
      danger,
      sniperAimProgress: e.sniperAimProgress,
      sniperLaserLen: Math.max(0, BASTION_Y - drawY),
      shieldFlash: Math.min(1, e.shieldFlash / 0.24),
      phaseGlitch,
      carrierCharge,
      sectorPrimary: pal.enemyPrimary,
    });

    ctx.restore();

    // Render destructible 3-lane boss side modules (lanes 0 & 2) with mini HP bars
    if (e.isBoss && e.bossModules.length > 0) {
      for (const mod of e.bossModules) {
        const mx = LANE_CENTERS[mod.lane];
        const my = drawY + 18;
        ctx.save();
        if (mod.destroyed) {
          ctx.strokeStyle = 'rgba(100, 116, 139, 0.45)';
          ctx.lineWidth = 1.4;
          ctx.strokeRect(mx - 12, my - 10, 24, 20);
          ctx.beginPath();
          ctx.moveTo(mx - 7, my - 5);
          ctx.lineTo(mx + 7, my + 5);
          ctx.moveTo(mx + 7, my - 5);
          ctx.lineTo(mx - 7, my + 5);
          ctx.stroke();
        } else {
          // Sniper pod targeting beam down lane
          if (mod.kind === 'sniper_pod' && mod.sniperAim > 0.2) {
            ctx.strokeStyle = `rgba(251, 113, 133, ${(0.25 + mod.sniperAim * 0.65).toFixed(2)})`;
            ctx.lineWidth = 1 + mod.sniperAim * 1.8;
            ctx.setLineDash([5, 4]);
            ctx.beginPath();
            ctx.moveTo(mx, my + 14);
            ctx.lineTo(mx, BASTION_Y - 12);
            ctx.stroke();
            ctx.setLineDash([]);
          }

          ctx.fillStyle = mod.hitFlash > 0 ? '#FFFFFF' : '#0F172A';
          ctx.strokeStyle = mod.accentColor;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(mx, my - 15);
          ctx.lineTo(mx + 16, my - 5);
          ctx.lineTo(mx + 12, my + 13);
          ctx.lineTo(mx - 12, my + 13);
          ctx.lineTo(mx - 16, my - 5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = mod.accentColor;
          ctx.beginPath();
          ctx.arc(mx, my, 5.2, 0, Math.PI * 2);
          ctx.fill();

          // Module mini HP bar & label
          const bw = 50;
          const bh = 4.5;
          const bx = mx - bw / 2;
          const by = my + 18;
          ctx.fillStyle = 'rgba(2, 6, 23, 0.88)';
          ctx.fillRect(bx, by, bw, bh);
          ctx.fillStyle = mod.accentColor;
          ctx.fillRect(bx + 0.5, by + 0.5, Math.max(2, (bw - 1) * (mod.hp / mod.maxHp)), bh - 1);

          ctx.font = '700 8px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#E2E8F0';
          ctx.fillText(mod.label, mx, my - 19);
        }
        ctx.restore();
      }
    }

    // Cleaner HP bar: visible only when damaged OR for elite units
    if (!e.isBoss && (e.hp < e.maxHp || e.elite)) {
      const bw = Math.max(28, e.radius * 2.05);
      const bh = e.elite ? 4.5 : 3.8;
      const bx = e.x - bw / 2;
      const by = drawY - e.radius - (e.elite ? 14 : 10);
      const ratio = Math.max(0, Math.min(1, e.hp / e.maxHp));

      ctx.save();
      ctx.fillStyle = 'rgba(2, 6, 23, 0.86)';
      ctx.strokeStyle = e.elite ? 'rgba(251, 191, 36, 0.55)' : 'rgba(148, 163, 184, 0.28)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = e.elite
        ? '#FBBF24'
        : getEnemyShardColor(e.type, pal.enemyPrimary);
      if (ratio > 0) {
        ctx.beginPath();
        ctx.roundRect(bx + 0.5, by + 0.5, Math.max(2, (bw - 1) * ratio), bh - 1, 1.5);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private renderSkillEffects(ctx: CanvasRenderingContext2D) {
    for (const ef of this.effects) {
      const t = ef.timer / ef.duration;
      const alpha = 1 - t;

      if (ef.kind === 'pulse_wave') {
        const y = BASTION_Y - t * (BASTION_Y + 20);
        ctx.save();
        ctx.strokeStyle = ef.color;
        ctx.globalAlpha = alpha * 0.9;
        ctx.lineWidth = 10 * (1 - t * 0.5);
        ctx.beginPath();
        ctx.moveTo(10, y);
        ctx.quadraticCurveTo(WORLD_W / 2, y - 38, WORLD_W - 10, y);
        ctx.stroke();
        ctx.restore();
      } else if (ef.kind === 'orbital_beam' && ef.lane !== undefined) {
        const cx = LANE_CENTERS[ef.lane];
        const beamW = (LANE_WIDTH - 14) * (1 - t * 0.45);
        ctx.save();
        ctx.globalAlpha = alpha;
        const grad = ctx.createLinearGradient(cx - beamW / 2, 0, cx + beamW / 2, 0);
        grad.addColorStop(0, 'rgba(245, 158, 11, 0)');
        grad.addColorStop(0.25, 'rgba(251, 191, 36, 0.78)');
        grad.addColorStop(0.5, '#FFFBEB');
        grad.addColorStop(0.75, 'rgba(251, 191, 36, 0.78)');
        grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(cx - beamW / 2, 0, beamW, BASTION_Y);
        ctx.restore();
      } else if (ef.kind === 'boss_slam' && ef.lane !== undefined) {
        const cx = LANE_CENTERS[ef.lane];
        const beamW = LANE_WIDTH * (1 - t * 0.35);
        ctx.save();
        ctx.globalAlpha = alpha * 0.9;
        ctx.fillStyle = ef.color;
        ctx.fillRect(cx - beamW / 2, 0, beamW, BASTION_Y);
        ctx.fillStyle = '#FEE2E2';
        ctx.fillRect(cx - beamW * 0.2, 0, beamW * 0.4, BASTION_Y);
        ctx.restore();
      } else if (
        ef.kind === 'heal_ring' &&
        ef.x !== undefined &&
        ef.y !== undefined
      ) {
        const r = 18 + t * 145;
        ctx.save();
        // Soft emerald healing wave wash
        const grad = ctx.createRadialGradient(ef.x, ef.y, Math.max(2, r * 0.45), ef.x, ef.y, r);
        grad.addColorStop(0, 'rgba(52, 211, 153, 0)');
        grad.addColorStop(0.72, `rgba(52, 211, 153, ${alpha * 0.24})`);
        grad.addColorStop(1, `rgba(110, 231, 183, ${alpha * 0.45})`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, r, 0, Math.PI * 2);
        ctx.fill();

        // Bright outer pulse ring
        ctx.strokeStyle = '#6EE7B7';
        ctx.globalAlpha = alpha * 0.92;
        ctx.lineWidth = 3.8 * (1 - t * 0.5);
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, r, 0, Math.PI * 2);
        ctx.stroke();

        // Trailing inner echo ring
        ctx.strokeStyle = '#A7F3D0';
        ctx.globalAlpha = alpha * 0.45;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, Math.max(6, r * 0.72), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (
        (ef.kind === 'phase_burst' || ef.kind === 'emp_ring') &&
        ef.x !== undefined &&
        ef.y !== undefined
      ) {
        const maxR = ef.kind === 'emp_ring' ? 165 : 190;
        ctx.save();
        ctx.strokeStyle = ef.color;
        ctx.globalAlpha = alpha;
        ctx.lineWidth = 6 * (1 - t * 0.5);
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, 18 + t * maxR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (ef.kind === 'lightning_arc' && ef.points && ef.points.length >= 2) {
        ctx.save();
        ctx.strokeStyle = ef.color;
        ctx.globalAlpha = alpha;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(ef.points[0].x, ef.points[0].y);
        for (let k = 1; k < ef.points.length; k++) {
          const prev = ef.points[k - 1];
          const curr = ef.points[k];
          const midX = (prev.x + curr.x) / 2 + (Math.random() * 18 - 9);
          const midY = (prev.y + curr.y) / 2 + (Math.random() * 18 - 9);
          ctx.lineTo(midX, midY);
          ctx.lineTo(curr.x, curr.y);
        }
        ctx.stroke();
        ctx.restore();
      } else if (ef.kind === 'gravity_wave') {
        const xPos = t * WORLD_W;
        ctx.save();
        ctx.globalAlpha = alpha * 0.6;
        const grad = ctx.createLinearGradient(xPos - 45, 0, xPos + 45, 0);
        grad.addColorStop(0, 'rgba(52, 211, 153, 0)');
        grad.addColorStop(0.5, 'rgba(52, 211, 153, 0.55)');
        grad.addColorStop(1, 'rgba(52, 211, 153, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(xPos - 45, 0, 90, BASTION_Y);
        ctx.restore();
      } else if (ef.kind === 'stasis_strike' && ef.x !== undefined && ef.y !== undefined) {
        ctx.save();
        ctx.globalAlpha = alpha;
        // Jagged vertical violet-cyan lightning bolt from sky to enemy
        ctx.strokeStyle = '#C4B5FD';
        ctx.lineWidth = 4 * (1 - t * 0.45);
        ctx.beginPath();
        ctx.moveTo(ef.x, 0);
        const steps = 6;
        for (let s = 1; s < steps; s++) {
          const sy = (ef.y / steps) * s;
          const jitter = ((s % 2 === 0 ? 1 : -1) * 10) * (1 - t * 0.5);
          ctx.lineTo(ef.x + jitter, sy);
        }
        ctx.lineTo(ef.x, ef.y);
        ctx.stroke();

        ctx.strokeStyle = '#F5F3FF';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Impact stasis ring
        ctx.strokeStyle = '#A78BFA';
        ctx.lineWidth = 2.6 * (1 - t * 0.5);
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, 10 + t * 38, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (ef.kind === 'barrier_wave') {
        const y = BASTION_Y - t * 190;
        ctx.save();
        ctx.strokeStyle = '#7DD3FC';
        ctx.globalAlpha = alpha * 0.9;
        ctx.lineWidth = 7 * (1 - t * 0.5);
        ctx.beginPath();
        ctx.moveTo(14, y);
        ctx.quadraticCurveTo(WORLD_W / 2, y - 34, WORLD_W - 14, y);
        ctx.stroke();
        ctx.restore();
      } else if (ef.kind === 'sapper_blast' && ef.x !== undefined && ef.y !== undefined) {
        const radius = 20 + t * 136;
        ctx.save();
        // Fiery radial flash
        const blastGrad = ctx.createRadialGradient(ef.x, ef.y, 4, ef.x, ef.y, radius);
        blastGrad.addColorStop(0, `rgba(254, 240, 138, ${alpha * 0.85})`);
        blastGrad.addColorStop(0.42, `rgba(249, 115, 22, ${alpha * 0.55})`);
        blastGrad.addColorStop(0.78, `rgba(244, 63, 94, ${alpha * 0.3})`);
        blastGrad.addColorStop(1, 'rgba(244, 63, 94, 0)');
        ctx.fillStyle = blastGrad;
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, radius, 0, Math.PI * 2);
        ctx.fill();

        // Outer crimson shockwave ring
        ctx.strokeStyle = `rgba(251, 113, 133, ${alpha * 0.95})`;
        ctx.lineWidth = 6 * (1 - t * 0.55);
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, radius, 0, Math.PI * 2);
        ctx.stroke();

        // Inner amber ring
        ctx.strokeStyle = `rgba(253, 224, 71, ${alpha * 0.85})`;
        ctx.lineWidth = 2.6 * (1 - t * 0.5);
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, radius * 0.65, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (
        ef.kind === 'intercept_beam' &&
        ef.x !== undefined &&
        ef.y !== undefined &&
        ef.x2 !== undefined &&
        ef.y2 !== undefined
      ) {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.shadowColor = '#2DD4BF';
        ctx.shadowBlur = 12;
        ctx.strokeStyle = '#2DD4BF';
        ctx.lineWidth = 7 * (1 - t * 0.45);
        ctx.beginPath();
        ctx.moveTo(ef.x, ef.y);
        ctx.lineTo(ef.x2, ef.y2);
        ctx.stroke();

        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 2.6 * (1 - t * 0.35);
        ctx.beginPath();
        ctx.moveTo(ef.x, ef.y);
        ctx.lineTo(ef.x2, ef.y2);
        ctx.stroke();
        ctx.restore();
      } else if (ef.kind === 'plasma_splash' && ef.x !== undefined && ef.y !== undefined) {
        const r = 10 + t * ((ef.radius || 58) - 10);
        ctx.save();
        ctx.globalAlpha = alpha * 0.85;
        ctx.fillStyle = 'rgba(251, 146, 60, 0.22)';
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FB923C';
        ctx.lineWidth = 2.5 * (1 - t * 0.5);
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (ef.kind === 'gravity_well' && ef.x !== undefined && ef.y !== undefined) {
        const invT = 1 - t;
        ctx.save();
        const grad = ctx.createRadialGradient(ef.x, ef.y, 4, ef.x, ef.y, 54);
        grad.addColorStop(0, `rgba(236, 72, 153, ${alpha * 0.55})`);
        grad.addColorStop(0.65, `rgba(219, 39, 119, ${alpha * 0.22})`);
        grad.addColorStop(1, 'rgba(236, 72, 153, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, 54, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#F472B6';
        ctx.globalAlpha = alpha * 0.9;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, 12 + invT * 42, t * 5, t * 5 + Math.PI * 1.45);
        ctx.stroke();

        ctx.strokeStyle = '#FCE7F3';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, 8 + invT * 24, -t * 7, -t * 7 + Math.PI * 1.3);
        ctx.stroke();
        ctx.restore();
      } else if (ef.kind === 'nova_ring' && ef.x !== undefined && ef.y !== undefined) {
        const r = 14 + t * (ef.radius || 96);
        ctx.save();
        ctx.globalAlpha = alpha * 0.9;
        ctx.strokeStyle = ef.color;
        ctx.lineWidth = 4 * (1 - t * 0.5);
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (ef.kind === 'meteor_strike' && ef.x !== undefined && ef.y !== undefined) {
        const r = 16 + t * 90;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = 'rgba(251, 146, 60, 0.25)';
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FB923C';
        ctx.lineWidth = 3 * (1 - t * 0.4);
        ctx.stroke();
        ctx.restore();
      } else if (ef.kind === 'laser_sat' && ef.x !== undefined && ef.y !== undefined) {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = '#22D3EE';
        ctx.lineWidth = 4.5 * (1 - t * 0.35);
        ctx.beginPath();
        ctx.moveTo(ef.x, 0);
        ctx.lineTo(ef.x, ef.y);
        ctx.stroke();
        ctx.strokeStyle = '#ECFEFF';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  private renderInterceptorDrone(ctx: CanvasRenderingContext2D) {
    const x = this.droneX;
    const y = this.droneY + Math.sin(this.elapsedTime * 7) * 2.5;
    ctx.save();
    if (this.droneTargetPos) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.24)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.moveTo(x, y - 10);
      ctx.lineTo(this.droneTargetPos.x, this.droneTargetPos.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.translate(x, y);
    ctx.shadowColor = '#38BDF8';
    ctx.shadowBlur = 8;
    ctx.fillStyle = '#082F49';
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(13, 3);
    ctx.lineTo(5, 7);
    ctx.lineTo(0, 4);
    ctx.lineTo(-5, 7);
    ctx.lineTo(-13, 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#E0F2FE';
    ctx.beginPath();
    ctx.arc(0, -2, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
