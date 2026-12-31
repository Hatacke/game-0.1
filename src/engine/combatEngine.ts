import { musicEngine } from '../audio/musicEngine';
import { soundEngine } from '../audio/soundEngine';
import { isScreenShakeEnabled } from '../utils/screenShakeSettings';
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
  getSkillCombatProfile,
  getSkillDurationForLevel,
  getSkillEffectLevelMult,
  getSkillMinCooldownFloor,
  getWeaponById,
  getWeaponForMission,
  ROGUELITE_UPGRADES,
  SKILLS_CATALOG,
} from '../data/campaign';
import type { SkillCombatProfile } from '../data/skillBalance';
import {
  generateEndlessWave,
  getEndlessCycleNumber,
  getEndlessScaling,
} from '../data/endlessGenerator';
import { resolveSelectedSupportHero } from '../data/baseGridConfig';
import {
  BLITZ_BREAKTHROUGH_CONFIG,
  FOUR_LANE_BALANCE,
  PRE_BOSS_WAVE_CONFIG,
  REGULAR_WAVE_PACING,
  getCampaignBossHpMult,
  getCampaignEnemyDmgScale,
  getCampaignEnemyHpScale,
  getCampaignRegularLevelBoost,
  getCampaignMissionLaneCount,
  isActFinaleMission,
} from '../data/campaignActs';
import { getHeroSkinById } from '../data/exoticWeaponsAndSkins';
import { getBossDiamondKey, getBossDiamondReward } from '../data/diamondContent';
import {
  applyDiamondWeaponUpgrades,
  getDiamondWeaponLevel,
  isDiamondWeaponId,
} from '../data/diamondWeaponUpgrades';
import { getGarrisonBonuses, getTechProtocolBonuses } from '../data/resourceSinks';
import {
  BuildingMasteryBonuses,
  computeBuildingMasteryBonuses,
} from '../data/buildingMasteryBuffs';
import { FrameBudgetMonitor, ObjectPool } from '../game/ObjectPool';
import { drawCitadelHeroUnit } from '../render/baseBuildingsRenderer';
import { drawGuardianHeroUnit } from '../render/heroRenderer';
import { drawEnemyProjectile, drawEnemySpecialBeam } from '../render/enemyShipsRenderer';
import {
  drawBossEvadeTrail,
  drawBossHoloTwin,
  drawBossHologramDecoy,
  drawBossOrbitShield,
} from '../render/bossRenderer';
import { getGravityWellSprite, getSingularityVortexSprite } from '../render/vfxSprites';
import {
  BOSS_ABILITY_LABELS,
  BossAttackKind,
  BossOverhaulProfile,
  BossSpecialAbilityId,
  getBossAttackPause,
  getBossFastTelegraphDuration,
  getBossHeavyTelegraphDuration,
  getBossOverhaulProfile,
} from '../config/bossOverhaulConfig';
import { drawEnemyModel, getEnemyShardColor } from './enemyRenderer';
import { drawMiniBossModel } from './miniBossRenderer';
import { formatMiniBossAbilitiesSummary, getSectorMainBossBaseHp } from '../data/miniBosses';
import { computePlayerCombatProfile } from '../utils/dailyRiftScaling';
import { computeDeepRaidRewards } from '../data/deepRaidRewards';
import {
  BOSS_DEFEAT_FAILSAFE_MS,
  BossDefeatCinematicState,
  createBossDefeatCinematic,
  getBossDefeatHudSnapshot,
  renderBossDefeatCinematic,
  stepBossDefeatCinematic,
} from './bossDefeatCinematic';
import {
  BossDefeatAnimType,
  CinematicAlertEvent,
  DailyRiftHudState,
  DiscoveryEvent,
  DiscoveryId,
  EnemyType,
  FieldObjectKind,
  HeroDebuffHudItem,
  HeroDebuffType,
  HeroSkinDef,
  HudSnapshot,
  LaneIndex,
  MiniBossConfig,
  MissionConfig,
  MissionOutcome,
  PlayerProgress,
  RogueliteUpgrade,
  SectorConfig,
  SkillId,
  SupportHeroKind,
  TacticalNotificationEvent,
  WaveBannerEvent,
  WeaponDef,
  WeaponId,
} from '../types/game';

const WORLD_W = 360;
const WORLD_H = 740;
const LANE_CENTERS_3: [number, number, number] = [66, 180, 294];
const LANE_WIDTH_3 = 104;
const LANE_CENTERS_4: [number, number, number, number] = [48, 136, 224, 312];
const LANE_WIDTH_4 = 80;
const HERO_Y = 648;
const BASTION_Y = 688;
const MINI_BOSS_RANGED_CHARGE_DURATION = 0.64;
const SAPPER_DETONATE_Y = HERO_Y - 46;

const HERO_DEBUFF_META: Record<
  HeroDebuffType,
  { label: string; popup: string; duration: number; color: string; shortTag: string }
> = {
  stun: {
    label: 'Оглушение',
    popup: 'ОГЛУШЕНИЕ!',
    duration: 1.2,
    color: '#FACC15',
    shortTag: 'ЭМИ',
  },
  slow: {
    label: 'Замедление',
    popup: 'ЗАМЕДЛЕНИЕ!',
    duration: 3.0,
    color: '#38BDF8',
    shortTag: 'КРИО',
  },
  weaken: {
    label: 'Снижение урона',
    popup: '-35% УРОНА!',
    duration: 4.0,
    color: '#A855F7',
    shortTag: 'КОРРОЗИЯ',
  },
  skill_lock: {
    label: 'Блок навыков',
    popup: 'СБОЙ НАВЫКОВ!',
    duration: 3.5,
    color: '#EF4444',
    shortTag: 'ВЗЛОМ',
  },
  aim_glitch: {
    label: 'Сбой наведения',
    popup: 'СБОЙ ПРИЦЕЛА!',
    duration: 3.0,
    color: '#EC4899',
    shortTag: 'ГЛИТЧ',
  },
};

type BossModuleKind =
  | 'hangar'
  | 'void_node'
  | 'sniper_pod'
  | 'shield_gen'
  | 'wing_turret';

interface BossModule {
  id: string;
  lane: LaneIndex;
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
  lane: LaneIndex;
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
  teslaSlowTimer?: number;
  stunTimer: number;
  attackCooldown: number;
  specialCooldown: number; // phase blink / medic heal / juggernaut shot / carrier spawn / sniper aim
  sniperAimProgress: number; // 0..1 while sniper charges shot
  elite: boolean;
  isBoss: boolean;
  bossPhase: 1 | 2 | 3;
  bossPhaseTransitionTimer: number;
  bossOverheatTimer: number;
  bossHasPermanentVulnPattern: boolean;
  bossActiveAttackKind: BossAttackKind | null;
  bossFanSequence: LaneIndex[];
  bossFanIndex: number;
  bossAttackCycleIndex: number;
  bossName?: string;
  bossTargetLane: LaneIndex;
  bossMoveTimer: number;
  telegraphLanes: LaneIndex[];
  telegraphTimer: number;
  telegraphDuration: number;
  summonCooldown: number;
  // Upgraded multi-lane interactive boss mechanics
  bossModules: BossModule[];
  bossShieldedLanes: LaneIndex[];
  bossVulnerableLane: LaneIndex | null;
  bossInvulnerable: boolean;
  bossPatternTimer: number;
  bossRegenTimer: number;
  bossCryoLane: LaneIndex | null;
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
  // Boss fast debuff attacks
  bossFastAttackCooldown: number;
  bossFastTelegraphLane: LaneIndex | null;
  bossFastTelegraphTimer: number;
  bossFastTelegraphDuration: number;
  bossFastDebuff: HeroDebuffType | null;
  bossFastAttackSeq: number;
  // Mini-Boss runtime state (pre-boss field commander)
  miniBoss?: MiniBossRuntimeState;
  // Daily Rift tactical runtime fields
  riftEnergyShield?: number;
  riftMaxEnergyShield?: number;
  riftPhantomEligible?: boolean;
  riftPhantomUsed?: boolean;
  // Elite affixes & Act 7-10 / Audit 05 tactical enemy extensions
  eliteAffix?: 'barrier' | 'haste' | 'regen' | 'detonate' | 'ricochet';
  eliteBarrierHp?: number;
  eliteBarrierMaxHp?: number;
  eliteRicochetCd?: number;
  gravDriftUsed?: boolean;
  reflectTelegraphTimer?: number;
  berserkerYelled?: boolean;
  stealthTextCd?: number;
  afterimageX?: number;
  afterimageY?: number;
  afterimageTimer?: number;
  riftPhantomTimer?: number;
  riftLastDamagedElapsed?: number;
  // Visual-only spacecraft animation state
  muzzleFlash?: number;
  meleeFlash?: number;
  bankAngle?: number;
  prevVisualX?: number;
  // Boss overhaul runtime state (movement, evasion, 6 special abilities, 5 new attacks)
  bossOverhaul?: BossOverhaulRuntimeState;
  // Blitz Breakthrough main wave counter tag
  fromBlitzWave?: boolean;
}

interface BossOrbitShield {
  id: number;
  angleOffset: number;
  hp: number;
  maxHp: number;
  hitFlash: number;
}

interface BossHoloTwin {
  id: number;
  x: number;
  y: number;
  lane: LaneIndex;
  hp: number;
  maxHp: number;
  timer: number;
  maxTimer: number;
  fireCd: number;
  hitFlash: number;
}

interface BossOverhaulRuntimeState {
  profile: BossOverhaulProfile;
  patrolTargetX: number;
  patrolPauseTimer: number;
  vx: number;
  lateralThrust: number;
  evadeCd: number;
  evadeHitCount: number;
  evadeHitDecayTimer: number;
  evadeDash: { fromX: number; toX: number; elapsed: number; duration: number } | null;
  evadeTrail: { fromX: number; fromY: number; toX: number; toY: number; alpha: number } | null;
  weaponRecoil: number;
  decoy: { x: number; y: number; lane: LaneIndex; timer: number; maxTimer: number } | null;
  orbitShields: BossOrbitShield[];
  orbitAngle: number;
  sameLaneHitLane: LaneIndex | null;
  sameLaneDuration: number;
  sameLaneIdleTimer: number;
  adaptiveShieldLane: LaneIndex | null;
  adaptiveTimer: number;
  gravWarnTimer: number;
  gravWarnMax: number;
  gravPushDir: -1 | 1;
  holoTwin: BossHoloTwin | null;
  coreOverchargeTimer: number;
  coreOverchargeShotCd: number;
  abilityCd: number;
  abilityCursor: number;
  lastAttackKind: BossAttackKind | null;
  attackStepIndex: number;
  attackStepTotal: number;
  attackStepLanes: LaneIndex[][];
  crossInward: boolean;
}

interface MiniBossRuntimeState {
  config: MiniBossConfig;
  hitBurstCounter: number;
  evadeCd: number;
  ghostAfterimage: { x: number; y: number; alpha: number } | null;
  roamCd: number;
  moveStartX: number;
  moveTargetX: number;
  moveElapsed: number;
  moveDuration: number;
  retreatTimer: number;
  meleeAttackCd: number;
  rangedCd: number;
  rangedChargeTimer: number;
  rangedShotsLeft: number;
  rangedShotInterval: number;
  throwCd: number;
  bayOpenTimer: number;
  stealthCd: number;
  stealthTimer: number;
  invulnCd: number;
  invulnTimer: number;
  siphonCd: number;
  siphonBeamTimer: number;
  siphonTargetIds: number[];
  jamCd: number;
  reflectCd: number;
  reflectTelegraphTimer: number;
  reflectActiveTimer: number;
  reflectDamageDealtInWindow: number;
  castLabel: string | null;
  castProgress: number;
}

interface ThrownMinionArc {
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  targetLane: LaneIndex;
  elapsed: number;
  duration: number;
  color: string;
}

interface FieldObjectEntity {
  id: number;
  kind: FieldObjectKind;
  lane: LaneIndex;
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
  lane: LaneIndex;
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
  isShard?: boolean;
}

interface MiniSingularity {
  lane: LaneIndex;
  x: number;
  y: number;
  radius: number;
  pullRadius: number;
  pullFactor: number;
  slowDuration: number;
  timer: number;
  maxTimer: number;
  tickTimer: number;
  tickDmg: number;
  remainingBudget: number;
  armorPierce: number;
  pulse: number;
  angle: number;
  color: string;
}

interface EnemyBoltEntity {
  id?: number;
  x: number;
  y: number;
  vy: number;
  damage: number;
  lane: LaneIndex;
  color: string;
  destructible?: boolean;
  hp?: number;
  maxHp?: number;
  radius?: number;
  hitFlash?: number;
  kind?: 'plasma' | 'ice_shard' | 'sniper_bolt' | 'mortar_shell' | 'rocket' | 'boss_orb' | 'boss_debuff' | 'poison_capsule';
  debuffType?: HeroDebuffType;
  fastSeq?: number;
  vx?: number;
  homingTimer?: number;
  lockedSpeed?: number;
  isBossTorpedo?: boolean;
  isBossTrackingBolt?: boolean;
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
  lane: LaneIndex;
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
    | 'laser_sat'
    | 'cleanse_wave'
    | 'medic_heal'
    | 'siphon_drain'
    | 'jammer_wave'
    | 'sniper_fire_beam'
    | 'melee_cannon'
    | 'melee_ram_arc'
    | 'cross_beam'
    | 'cluster_blast'
    | 'electric_arc'
    | 'gravity_push_wave';
  timer: number;
  duration: number;
  lane?: LaneIndex;
  lanes?: LaneIndex[];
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
  onIskraMessage: (
    text: string,
    mood?: 'calm' | 'alert' | 'victory',
    durationMs?: number,
    speaker?: 'iskra' | 'boss',
    speakerName?: string
  ) => void;
  onTacticalNotification?: (event: TacticalNotificationEvent) => void;
  onCinematicAlert?: (event: CinematicAlertEvent) => void;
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
  private laneCount: 3 | 4 = 3;
  private laneExpandTimer = 0;
  private readonly laneExpandDuration = 1.5;
  private activeLane: LaneIndex = 1;
  private heroX = LANE_CENTERS_3[1];
  private heroMoveStartX = LANE_CENTERS_3[1];
  private heroMoveTargetX = LANE_CENTERS_3[1];
  private heroMoveElapsed = 0.07;
  private readonly heroMoveDuration = 0.07; // 70 ms snappy easeOutExpo teleport-dash
  private heroDashTrail: {
    fromX: number;
    toX: number;
    timer: number;
    duration: number;
  } | null = null;
  private heroFireTimer = 0;
  private heroWaitingForTarget = false;
  private heroRecoil = 0;
  private weaponRecoil = 0;
  private weaponHeat = 0;
  private gatlingSpinAngle = 0;
  private heroMuzzleFlash = 0;
  private heroMuzzleColor = '#38BDF8';
  private shotsFiredCounter = 0;
  private weapon: WeaponDef;
  private diamondWeaponLevel = 1;
  private voidResonatorTargetKey: string | null = null;
  private voidResonatorHits = 0;
  private gatlingRampStacks = 0;

  // Campaign Companion Support Hero (Titan / Valkyrie / Nova) — strictly 1/1 per battle, 7s duration
  private supportHeroKind: SupportHeroKind | null = null;
  private supportHeroLevel = 1;
  private supportHeroCharges = 1;
  private supportHeroMaxCharges = 1;
  private supportHeroActiveTimer = 0;
  private readonly supportHeroDuration = 7.0;
  private supportHeroEvacTimer = 0;
  private readonly supportHeroEvacDuration = 0.72;
  private supportHeroX = LANE_CENTERS_3[1];
  private supportHeroY = HERO_Y - 38;
  private supportHeroTickTimer = 0;
  private supportHeroShotsLeft = 0;
  private supportHeroMuzzleFlash = 0;
  private supportHeroAngle = -Math.PI / 2;

  // Boss clarity banners (attack warnings & phase banners)
  private bossWarningText: string | null = null;
  private bossWarningTimer = 0;
  private bossWarningColor = '#F97316';
  private bossPhaseBannerText: string | null = null;
  private bossPhaseBannerTimer = 0;
  private bossDefeatCinematic: BossDefeatCinematicState | null = null;
  private lastBossFatalityAnimType: BossDefeatAnimType | null = null;
  private bossDefeatChordPlayed = false;
  private hasTriggeredBossDefeat = false;
  private defeatStartedAt: number | null = null;
  private destroyed = false;

  // "Intercept" lane-switch bonus mechanic
  private readonly interceptCooldownMax = 2.0;
  private readonly instantInterceptCooldownSec = 0.5;
  private readonly interceptWindowMax = 1.5;
  private readonly laneSwitchAimDelaySec = 0.2;
  private interceptCooldown = 0;
  private interceptActiveTimer = 0;

  private bastionMaxHp = 120;
  private bastionHp = 120;
  private bastionShield = 0;
  private bastionMaxShield = 60;
  private bastionShieldTimer = 0;
  private bastionHitFlash = 0;
  private bastionNanoRegenTimer = 0;
  private stasisTimer = 0;
  private stasisMaxTimer = 6;
  private stasisStrikeTimer = 0;
  private tutorialStep = 0;

  // Base Siege 2.0 walls & turrets
  private isBaseSiege = false;
  private siegeLevel = 1;
  private baseWallMaxHp = 0;
  private baseWallHp = 0;
  private baseTurrets: { lane: LaneIndex; x: number; y: number; timer: number }[] = [];

  // Overdrive gauge mechanic
  private masteryBonuses: BuildingMasteryBonuses = computeBuildingMasteryBonuses();
  private overdriveCharge = 0; // 0..100
  private prevOverdriveReady = false;
  private prevAudioWaveIdx = -1;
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
  private damageStats = { weapon: 0, skills: 0, intercept: 0, turrets: 0 };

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
  private droneX = LANE_CENTERS_3[1];
  private droneY = HERO_Y - 56;
  private droneFireTimer = 0;
  private droneDamageMult = 0.72;
  private droneTargetPos: { x: number; y: number } | null = null;

  // 2.0 active skill buffs & summons
  private timeLoopTimer = 0;
  private magneticTrapTimer = 0;
  private magneticTrapTick = 0;
  private tempTurrets: { lane: LaneIndex; timer: number; fireTimer: number; dmgMult: number }[] = [];
  private microDrones: { x: number; y: number; timer: number; fireTimer: number; angle: number }[] = [];
  private laserSatelliteTimer = 0;
  private laserSatelliteFireTimer = 0;
  private laserSatelliteLane: LaneIndex = 1;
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
  private static readonly MAX_PARTICLES = 120;
  private static readonly MAX_FLOATING_TEXTS = 25;
  private static readonly MAX_SHARD_PROJECTILES = 26;
  private static readonly MAX_MINI_SINGULARITIES = 2;
  private static readonly MAX_IMPACT_SHOCKWAVES = 16;
  private particleRingIdx = 0;
  private floatingTextRingIdx = 0;
  private weaponShakeCooldown = 0;
  private overdriveFlashTimer = 0;
  private impactShockwaves: Array<{
    x: number;
    y: number;
    maxRadius: number;
    color: string;
    lineWidth: number;
    life: number;
    maxLife: number;
  }> = [];
  private miniSingularities: MiniSingularity[] = [];
  private acidPools: {
    lane: LaneIndex;
    x: number;
    y: number;
    radius: number;
    timer: number;
    tickTimer: number;
    dmg: number;
    isBurn?: boolean;
  }[] = [];

  // Boss 3-phase & lane-dodge state
  private bossSlowFireTimer = 0;
  private bossHazardZones: {
    lane: LaneIndex;
    timer: number;
    tickTimer: number;
    damage: number;
  }[] = [];
  private rewardedAttackKey = '';
  private heroDebuffs: Record<HeroDebuffType, number> = {
    stun: 0,
    slow: 0,
    weaken: 0,
    skill_lock: 0,
    aim_glitch: 0,
  };
  private stunImmunityTimer = 0;
  private laneSwitchDelayTimer = 0;
  private hitstopTimer = 0;
  private comboReactionCd = 0;
  private lastComboNotifTime = -10;
  private fieldEventTimer = 11.5;
  private energyCellLane: LaneIndex | null = null;
  private energyCellTimer = 0;
  private meteorDrops: Array<{ lane: LaneIndex; timer: number; maxTimer: number }> = [];
  private crystalConvoy: { x: number; y: number; vx: number; hp: number; maxHp: number; hitFlash: number } | null = null;
  private lastBossFastDebuff: HeroDebuffType | null = null;
  private miniBossSpawned = false;
  private miniBossDefeated = false;
  private hasTriggeredMiniBossDefeat = false;
  private miniBossDefeatTimer = 0;
  private miniBossEscortTimer = 0;
  private miniBossEscortSapperCd = 0;
  private miniBossBonusCrystals = 0;
  private thrownMinions: ThrownMinionArc[] = [];
  private jammedSkill: { skillId: SkillId; remaining: number; duration: number } | null = null;
  private ewSabotageTimer = 0;

  // Roguelite stacks
  private upgradeStacks: Record<string, number> = {};
  private turretLanes: LaneIndex[] = [];
  private turretTimers: number[] = [];
  private turretStunTimers: number[] = [];

  // 5.0 Quantum & Exotic state + Performance / Haptics / Skins
  private aegisProtocolTimer = 0;
  private aegisBoltTimer = 0;
  private act3SurgeActive = false;
  private act4SurgeActive = false;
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
  private densityHoldElapsed = 0;
  private lastEdgeFastSpawnTime0 = -10;
  private lastEdgeFastSpawnTime3 = -10;
  private bossSummonedIds = new Set<number>();

  // Blitz Breakthrough («Блиц-прорыв») runtime state
  private isBlitzMission = false;
  private blitzTotalEnemies = 0;
  private blitzDefeatedCount = 0;
  private blitzSpawnedCount = 0;
  private blitzCard33Triggered = false;
  private blitzCard66Triggered = false;
  private blitzFinalPushShown = false;
  private blitzMidWaveUpgradePending = false;
  private blitzOverflowHoldTimer = 0;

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
  private specialLane: LaneIndex | null = null; // overheat / cryo / polarity / lava / conveyor / act2 lane
  private specialLaneTimer = 0;

  // Daily Rift runtime state
  private dailyRiftLaneStayTimer = 0;
  private dailyRiftOverheated = false;
  private dailyRiftSwapBoostTimer = 0;
  private dailyRiftAdrenalineStacks = 0;
  private dailyRiftAdrenalineTimer = 0;
  private dailyRiftInfectedCycleTimer = 9;
  private dailyRiftInfectedLanes: LaneIndex[] = [];
  private dailyRiftInfectedWarnTimer = 0;
  private dailyRiftInfectedActiveTimer = 0;
  private dailyRiftGravCycleTimer = 6;
  private dailyRiftGravWarnTimer = 0;
  private dailyRiftGravDir: -1 | 1 = 1;
  private dailyRiftJamCycleTimer = 12;
  private dailyRiftSpawnCounter = 0;
  private dailyRiftCommandersKilled = 0;
  private dailyRiftNextCommanderTimer = 0;
  private dailyRiftChainDepth = 0;
  private dailyRiftCorrosionTimer = 4.0;
  private dailyRiftCorrosionKills = 0;
  private dailyRiftChronoCycleTimer = 10.0;
  private dailyRiftChronoActiveTimer = 0;
  private dailyRiftStormCycleTimer = 12.0;
  private dailyRiftStormWarnTimer = 0;
  private dailyRiftStormLane: LaneIndex | null = null;
  private dailyRiftMirrorClock = 0;

  // Camera shake
  private shakeIntensity = 0;
  private shakeX = 0;
  private shakeY = 0;

  // Background stars / ambient specks
  private ambientNodes: { x: number; y: number; size: number; speed: number; alpha: number }[] = [];

  // Состояние Режима Админа (боевые читы)
  private adminGodMode = false;
  private adminDamageMult = 1;
  private adminTimeScale: number | null = null;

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
    const baseWeapon = getWeaponById(progress.selectedWeapon);
    this.diamondWeaponLevel = isDiamondWeaponId(baseWeapon.id)
      ? getDiamondWeaponLevel(progress.diamondWeaponLevels, baseWeapon.id)
      : 1;
    this.weapon = applyDiamondWeaponUpgrades(baseWeapon, this.diamondWeaponLevel);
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
    const initialWaveIdx =
      this.mission.adminStartWave && this.mission.adminStartWave > 1
        ? this.mission.isEndless
          ? Math.max(0, Math.floor(this.mission.adminStartWave) - 1)
          : Math.min(
              Math.max(0, this.mission.waves.length - 1),
              Math.floor(this.mission.adminStartWave) - 1
            )
        : 0;
    this.startWave(initialWaveIdx);
    this.emitHud();
  }

  private vibrate(_pattern: number | number[]) {
    // Vibration intentionally disabled across gameplay for crisp mobile responsiveness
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

  private resolveInitialLaneCount(): 3 | 4 {
    if (this.mission.laneCount) return this.mission.laneCount;
    if (this.mission.isEndless || this.isBaseSiege || this.mission.isDeepRaid) return 3;
    return getCampaignMissionLaneCount(
      this.mission.sectorId,
      this.mission.objectiveType === 'defeat_boss'
    );
  }

  private getAllLanes(): LaneIndex[] {
    return this.laneCount === 4 ? [0, 1, 2, 3] : [0, 1, 2];
  }

  private randomLane(): LaneIndex {
    return Math.floor(Math.random() * this.laneCount) as LaneIndex;
  }

  private getLaneCenters(): number[] {
    if (this.laneCount === 3) return LANE_CENTERS_3;
    if (this.laneExpandTimer > 0) {
      const t = 1 - Math.max(0, Math.min(1, this.laneExpandTimer / this.laneExpandDuration));
      const ease = 1 - Math.pow(1 - t, 3);
      const fromCenters = [66, 180, 294, 344];
      return LANE_CENTERS_4.map((toX, idx) => fromCenters[idx] + (toX - fromCenters[idx]) * ease);
    }
    return LANE_CENTERS_4;
  }

  private getLaneWidth(): number {
    if (this.laneCount === 3) return LANE_WIDTH_3;
    if (this.laneExpandTimer > 0) {
      const t = 1 - Math.max(0, Math.min(1, this.laneExpandTimer / this.laneExpandDuration));
      const ease = 1 - Math.pow(1 - t, 3);
      return LANE_WIDTH_3 + (LANE_WIDTH_4 - LANE_WIDTH_3) * ease;
    }
    return LANE_WIDTH_4;
  }

  private expandToFourLanes(iskraText: string) {
    if (this.laneCount === 4) return;
    this.laneCount = 4;
    this.laneExpandTimer = this.laneExpandDuration;
    this.heroMoveTargetX = LANE_CENTERS_4[this.activeLane];
    soundEngine.bossWarning();
    this.triggerShake(7);
    this.callbacks.onCinematicAlert?.({
      title: 'РАСШИРЕНИЕ РУБЕЖА · 4 ЛИНИИ',
      subtitle: 'Периметр расширен — держите все полосы',
      tone: 'violet',
      durationMs: 1450,
    });
    this.callbacks.onIskraMessage(iskraText, 'alert', 2800, 'iskra');
    this.emitHud();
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
    this.isBlitzMission =
      Boolean(this.mission.isBlitz) || this.mission.objectiveType === 'blitz_breakthrough';
    this.blitzTotalEnemies = this.isBlitzMission
      ? this.mission.blitzTotalEnemies || this.mission.targetCount || 0
      : 0;
    this.blitzDefeatedCount = 0;
    this.blitzSpawnedCount = 0;
    this.blitzCard33Triggered = false;
    this.blitzCard66Triggered = false;
    this.blitzFinalPushShown = false;
    this.blitzMidWaveUpgradePending = false;
    this.blitzOverflowHoldTimer = 0;

    this.laneCount = this.resolveInitialLaneCount();
    this.laneExpandTimer = 0;
    this.lastEdgeFastSpawnTime0 = -10;
    this.lastEdgeFastSpawnTime3 = -10;
    this.bossSummonedIds.clear();
    this.activeLane = 1;
    const startCenterX = this.getLaneCenters()[1];
    this.heroX = startCenterX;
    this.heroMoveStartX = startCenterX;
    this.heroMoveTargetX = startCenterX;
    this.heroMoveElapsed = this.heroMoveDuration;
    this.droneX = startCenterX;

    const chosenSupport = resolveSelectedSupportHero(this.progress);
    if (chosenSupport) {
      this.supportHeroKind = chosenSupport.kind;
      this.supportHeroLevel = chosenSupport.item.level;
    } else {
      this.supportHeroKind = null;
      this.supportHeroLevel = 1;
    }
    const garrisonBonuses = getGarrisonBonuses(this.progress.garrison);
    this.supportHeroMaxCharges = 1;
    this.supportHeroCharges = this.supportHeroMaxCharges;
    this.supportHeroActiveTimer = 0;
    this.supportHeroEvacTimer = 0;
    this.bossWarningText = null;
    this.bossWarningTimer = 0;
    this.bossPhaseBannerText = null;
    this.bossPhaseBannerTimer = 0;
    this.bossDefeatCinematic = null;
    this.lastBossFatalityAnimType = null;
    this.bossDefeatChordPlayed = false;
    this.hasTriggeredBossDefeat = false;
    this.defeatStartedAt = null;
    this.destroyed = false;
    this.supportHeroX = startCenterX;
    this.supportHeroY = HERO_Y - 38;
    this.supportHeroTickTimer = 0;
    this.supportHeroShotsLeft = 0;
    this.supportHeroMuzzleFlash = 0;
    this.supportHeroAngle = -Math.PI / 2;

    this.masteryBonuses = computeBuildingMasteryBonuses(this.progress.buildingMasteryBuffs);
    const m = this.masteryBonuses;
    const fragileRaid = Boolean(this.mission.deepRaidMutators?.includes('fragile_shield'));
    const hpPenalty = fragileRaid ? 0.75 : 1.0;
    const isGlassCannonRift = this.mission.dailyRift?.primaryId === 'glass_cannon';
    if (isGlassCannonRift) {
      this.bastionMaxHp = 1;
      this.bastionHp = 1;
      this.bastionMaxShield = 0;
      this.bastionShield = 0;
      this.bastionShieldTimer = 0;
    } else {
      this.bastionMaxHp = Math.round(
        120 *
          (1 + hpMeta * 0.18) *
          (1 + ccLv * 0.05) *
          hpPenalty *
          garrisonBonuses.fortificationHpMult *
          m.campaignBastionHpMult
      );
      this.bastionHp = this.bastionMaxHp;
      this.bastionMaxShield = Math.round(
        this.bastionMaxHp * 0.5 * (1 + domeLv * 0.08) * m.campaignShieldCapacityMult
      );
      let startShield =
        this.isBaseSiege && domeLv > 0 ? Math.round(this.bastionMaxShield * 0.45) : 0;
      if (m.campaignStartBarrierPct > 0) {
        startShield += Math.round(this.bastionMaxHp * m.campaignStartBarrierPct);
      }
      if (startShield > 0) {
        this.bastionMaxShield = Math.max(this.bastionMaxShield, startShield);
        this.bastionShield = Math.min(this.bastionMaxShield, startShield);
        this.bastionShieldTimer = Math.max(18, m.campaignStartBarrierPct > 0 ? 22 : 18);
      } else {
        this.bastionShield = 0;
        this.bastionShieldTimer = 0;
      }
    }
    this.overdriveCharge = Math.min(100, Math.max(0, m.campaignStartOverdrive));
    this.tutorialStep = 0;
    this.stasisMaxTimer = (6 + skillMeta * 0.4) * m.campaignControlDurationMult;
    this.gold = Math.round(25 * (1 + goldMeta * 0.1));

    // Reset Daily Rift runtime state
    this.dailyRiftLaneStayTimer = 0;
    this.dailyRiftOverheated = false;
    this.dailyRiftSwapBoostTimer = 0;
    this.dailyRiftAdrenalineStacks = 0;
    this.dailyRiftAdrenalineTimer = 0;
    this.dailyRiftInfectedCycleTimer = 9;
    this.dailyRiftInfectedLanes = [];
    this.dailyRiftInfectedWarnTimer = 0;
    this.dailyRiftInfectedActiveTimer = 0;
    this.dailyRiftGravCycleTimer = 6;
    this.dailyRiftGravWarnTimer = 0;
    this.dailyRiftGravDir = 1;
    this.dailyRiftJamCycleTimer = 12;
    this.dailyRiftSpawnCounter = 0;
    this.dailyRiftCommandersKilled = 0;
    this.dailyRiftNextCommanderTimer = 0;
    this.dailyRiftChainDepth = 0;
    this.dailyRiftCorrosionTimer = 4.0;
    this.dailyRiftCorrosionKills = 0;
    this.dailyRiftChronoCycleTimer = 10.0;
    this.dailyRiftChronoActiveTimer = 0;
    this.dailyRiftStormCycleTimer = 12.0;
    this.dailyRiftStormWarnTimer = 0;
    this.dailyRiftStormLane = null;
    this.dailyRiftMirrorClock = 0;

    if (this.isBaseSiege) {
      this.baseWallMaxHp = getBaseWallMaxHp(this.progress);
      this.baseWallHp = this.baseWallMaxHp;
      const turretCfg = getBaseTurretStats(this.progress);
      const siegeLanes: LaneIndex[] = [0, 2, 1, 0];
      const centers = this.getLaneCenters();
      this.baseTurrets = [];
      for (let i = 0; i < turretCfg.count; i++) {
        const lane = siegeLanes[i % siegeLanes.length];
        const xOff = i === 3 ? -22 : i === 2 ? 22 : 0;
        this.baseTurrets.push({
          lane,
          x: centers[lane] + xOff,
          y: BASTION_Y - 30,
          timer: 0.25 + i * 0.18,
        });
      }
    } else {
      this.baseWallMaxHp = 0;
      this.baseWallHp = 0;
      this.baseTurrets = [];
    }

    this.densityHoldElapsed = 0;
    if (!this.isMiniBossMission() && this.mission.timeLimitSec && this.mission.timeLimitSec > 0) {
      const safeLimit = Math.max(this.mission.timeLimitSec, this.mission.waves.length * 46);
      this.timeRemaining = safeLimit;
    } else {
      this.timeRemaining = null;
    }

    this.bossSlowFireTimer = 0;
    this.bossHazardZones = [];
    this.rewardedAttackKey = '';
    this.heroDebuffs = {
      stun: 0,
      slow: 0,
      weaken: 0,
      skill_lock: 0,
      aim_glitch: 0,
    };
    this.stunImmunityTimer = 0;
    this.laneSwitchDelayTimer = 0;
    this.lastBossFastDebuff = null;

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
      this.specialLane = this.randomLane();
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
    } else if (this.sector.modifierType.startsWith('act4_')) {
      this.act4SurgeActive = false;
      this.modifierCycleTimer = 8.5;
      if (
        this.sector.modifierType === 'act4_abyss_rift' ||
        this.sector.modifierType === 'act4_eternity_edge' ||
        this.sector.modifierType === 'act4_astral_monolith'
      ) {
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
    this.destroyed = false;
    try {
      musicEngine.start(this.mission.sectorId, Boolean(this.mission.isDeepRaid));
      this.syncMusic();
    } catch (err) {
      console.error('[CombatEngine] Audio start error:', err);
    }
    this.lastTimestamp = performance.now();
    const loop = (now: number) => {
      if (this.destroyed) return;
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const clampedDt = Number.isFinite(rawDt) ? Math.min(Math.max(rawDt, 0), 0.05) : 0.016;

      try {
        // Hard wall-clock failsafe: force victory if boss defeat exceeds 3200 ms regardless of timeScale/modals/VFX
        if (
          (this.hasTriggeredBossDefeat || this.bossDefeatCinematic) &&
          !this.ended &&
          this.defeatStartedAt !== null &&
          now - this.defeatStartedAt >= BOSS_DEFEAT_FAILSAFE_MS
        ) {
          this.forceCompleteBossDefeat();
        } else if (this.bossDefeatCinematic && !this.ended) {
          // Run boss defeat cinematic strictly on realDt (do not force-clear pause if user paused!)
          if (!this.paused) {
            this.updateBossDefeatCinematic(clampedDt);
          }
        } else if (
          !this.paused &&
          !this.awaitingUpgrade &&
          !this.awaitingDiscovery &&
          !this.ended &&
          !this.hasTriggeredBossDefeat
        ) {
          const effectiveSpeed =
            this.adminTimeScale !== null ? this.adminTimeScale : this.speedMultiplier;
          this.update(clampedDt * effectiveSpeed, clampedDt);
        } else {
          this.shakeIntensity = Math.max(0, this.shakeIntensity - clampedDt * 25);
        }
      } catch (err) {
        console.error('[CombatEngine] Update loop error:', err);
        if ((this.hasTriggeredBossDefeat || this.bossDefeatCinematic) && !this.ended) {
          this.forceCompleteBossDefeat();
        }
      }

      try {
        this.render();
      } catch (err) {
        console.error('[CombatEngine] Render error:', err);
      }

      if (!this.destroyed) {
        this.rafId = requestAnimationFrame(loop);
      }
    };
    this.rafId = requestAnimationFrame(loop);
  }

  /**
   * Аварийное завершение кинематографичной победы над Боссом (предохранитель от зависания).
   */
  forceCompleteBossDefeat() {
    if (this.ended) return;
    if (this.mission.isEndless) {
      if (!this.hasTriggeredBossDefeat && !this.bossDefeatCinematic) return;
      this.hasTriggeredBossDefeat = false;
      this.bossDefeatCinematic = null;
      this.defeatStartedAt = null;
      this.paused = false;
      this.shakeIntensity = 0;
      this.shakeX = 0;
      this.shakeY = 0;
      this.heroFireTimer = 0.25;

      try {
        soundEngine.victory();
      } catch {
        // ignore audio errors
      }
      const bonusGold = 70 + (this.currentWaveIdx + 1) * 6;
      this.gold += bonusGold;
      this.goldEarnedInMatch += bonusGold;
      const healAmt = Math.round(this.bastionMaxHp * 0.1);
      this.bastionHp = Math.min(this.bastionMaxHp, this.bastionHp + healAmt);
      this.spawnFloatingText(
        WORLD_W / 2,
        BASTION_Y - 26,
        `+${bonusGold} ЗОЛ · +${healAmt} ОЗ`,
        '#34D399',
        1.05
      );
      this.callbacks.onTacticalNotification?.({
        tone: 'gold',
        icon: 'bonus',
        text: `Флагман уничтожен · +${healAmt} ОЗ и +${bonusGold} золота`,
        durationMs: 2400,
        priority: 4,
      });
      this.emitHud();
      return;
    }

    this.hasTriggeredBossDefeat = true;
    this.bossDefeatCinematic = null;
    this.paused = false;
    this.awaitingUpgrade = false;
    this.awaitingDiscovery = false;
    this.shakeIntensity = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.finishMission(true);
  }

  destroy() {
    this.destroyed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    try {
      musicEngine.stop(0.2);
    } catch (err) {
      console.error('[CombatEngine] Audio stop error:', err);
    }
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
    this.adminTimeScale = null;
    this.syncMusic();
  }

  // ==================== ХУКИ РЕЖИМА АДМИНА ====================
  setAdminGodMode(enabled: boolean) {
    this.adminGodMode = enabled;
    if (enabled) {
      this.bastionHp = this.bastionMaxHp;
    }
    this.emitHud();
  }

  setAdminDamageMult(mult: number) {
    this.adminDamageMult = Math.max(1, mult);
  }

  setAdminTimeScale(scale: number) {
    this.adminTimeScale = Math.max(0.25, Math.min(4, scale));
    this.syncMusic();
  }

  adminFullCharge() {
    this.overdriveCharge = 100;
    for (const key of Object.keys(this.skillCooldowns) as SkillId[]) {
      this.skillCooldowns[key] = 0;
    }
    this.spawnFloatingText(this.heroX, BASTION_Y - 38, 'АДМИН: 100% ЗАРЯД', '#F0ABFC', 1.05);
    this.emitHud();
  }

  adminAddGold(amount: number) {
    this.gold = Math.max(0, this.gold + Math.round(amount));
    this.spawnFloatingText(
      WORLD_W / 2,
      BASTION_Y - 56,
      `+${Math.round(amount).toLocaleString('ru-RU')} ЗОЛОТА`,
      '#FDE047',
      1.0
    );
    this.emitHud();
  }

  adminKillAllEnemies() {
    if (this.ended || this.hasTriggeredBossDefeat) return;
    const targets = [...this.enemies];
    for (const e of targets) {
      if (!this.enemies.includes(e)) continue;
      if (e.miniBoss) {
        e.miniBoss.invulnTimer = 0;
        e.miniBoss.stealthTimer = 0;
        e.miniBoss.reflectActiveTimer = 0;
      }
      if (e.isBoss) {
        e.bossInvulnerable = false;
        e.bossShieldedLanes = [];
      }
      this.damageEnemy(e, e.hp + 9999999, true, true, false, e.lane, 1, true);
    }
    this.emitHud();
  }

  adminSkipWave() {
    if (this.ended || this.hasTriggeredBossDefeat) return;
    this.spawnQueue = [];
    this.adminKillAllEnemies();
    if (this.ended || this.hasTriggeredBossDefeat) return;
    if (!this.mission.isEndless && this.currentWaveIdx >= this.mission.waves.length - 1) {
      this.finishMission(true);
      return;
    }
    this.startWave(this.currentWaveIdx + 1);
    this.emitHud();
  }

  adminSpawnBoss() {
    if (this.ended || this.hasTriggeredBossDefeat) return;
    if (this.enemies.some((e) => e.isBoss)) return;
    let bossType: EnemyType | undefined = this.mission.bossType;
    if (!bossType) {
      for (const w of this.mission.waves) {
        const found = w.spawns.find((s) => s.type.startsWith('boss_'));
        if (found) {
          bossType = found.type;
          break;
        }
      }
    }
    if (!bossType) {
      bossType = 'boss_rift_sentinel';
    }
    this.spawnEnemy(bossType, 1, false);
    this.emitHud();
  }

  adminForceFinish(victory: boolean) {
    if (this.ended) return;
    this.hasTriggeredBossDefeat = false;
    this.bossDefeatCinematic = null;
    this.finishMission(victory);
  }

  getLaneCount(): 3 | 4 {
    return this.laneCount;
  }

  getActiveLane(): LaneIndex {
    return this.activeLane;
  }

  stepLane(dir: -1 | 1) {
    if (
      this.ended ||
      this.paused ||
      this.awaitingUpgrade ||
      this.awaitingDiscovery ||
      this.bossDefeatCinematic
    ) {
      return;
    }
    if (this.heroDebuffs.stun > 0) return;
    if (this.laneSwitchDelayTimer > 0) return;

    const target = Math.max(0, Math.min(this.laneCount - 1, this.activeLane + dir)) as LaneIndex;
    if (target !== this.activeLane) {
      this.moveToAdjacentLane(target);
    }
  }

  selectLane(lane: LaneIndex) {
    if (
      this.ended ||
      this.paused ||
      this.awaitingUpgrade ||
      this.awaitingDiscovery ||
      this.bossDefeatCinematic
    ) {
      return;
    }
    if (this.heroDebuffs.stun > 0) return;
    if (this.laneSwitchDelayTimer > 0) return;
    const clamped = Math.max(0, Math.min(this.laneCount - 1, lane)) as LaneIndex;
    if (clamped !== this.activeLane) {
      this.moveToAdjacentLane(clamped);
    }
  }

  private moveToAdjacentLane(lane: LaneIndex) {
    if (this.activeLane === lane) return;
    if (this.laneSwitchDelayTimer > 0) return;
    const prevLane = this.activeLane;
    this.activeLane = lane;
    if (this.heroDebuffs.slow > 0) {
      this.laneSwitchDelayTimer = 0.35;
    }
    const centers = this.getLaneCenters();
    this.heroMoveStartX = this.heroX;
    this.heroMoveTargetX = centers[lane];
    this.heroMoveElapsed = 0;
    this.heroDashTrail = {
      fromX: this.heroX,
      toX: centers[lane],
      timer: 0,
      duration: 0.16,
    };
    this.gatlingRampStacks = 0;

    // Daily Rift «Режим перегрева»: instant lane switch cools weapon and grants +15% damage for 1.2s
    if (this.mission.dailyRift?.primaryId === 'overheat_mode') {
      const wasHeated = this.dailyRiftOverheated || this.dailyRiftLaneStayTimer >= 1.2;
      this.dailyRiftLaneStayTimer = 0;
      this.dailyRiftOverheated = false;
      this.dailyRiftSwapBoostTimer = 1.2;
      if (wasHeated) {
        this.spawnFloatingText(centers[lane], HERO_Y - 40, '+15% ОХЛАЖДЕНИЕ!', '#38BDF8', 0.96);
      }
    }

    // Detect "УКЛОНЕНИЕ!" when leaving a dangerous boss lane just before impact onto a safe lane
    let dodgeKey: string | null = null;
    let dodgeBonusOd = 10;
    const activeBoss = this.enemies.find(
      (e) =>
        e.isBoss &&
        e.bossPhaseTransitionTimer <= 0 &&
        (e.telegraphLanes.length > 0 || e.bossFastTelegraphLane !== null)
    );
    if (activeBoss) {
      if (activeBoss.telegraphLanes.length > 0) {
        const remaining = activeBoss.telegraphDuration - activeBoss.telegraphTimer;
        if (
          remaining > 0 &&
          remaining <= 0.55 &&
          activeBoss.telegraphLanes.includes(prevLane) &&
          !activeBoss.telegraphLanes.includes(lane)
        ) {
          dodgeKey = `boss_${activeBoss.id}_${activeBoss.bossAttackCycleIndex}_${activeBoss.bossFanIndex}`;
          dodgeBonusOd = 10;
        }
      }
      if (!dodgeKey && activeBoss.bossFastTelegraphLane === prevLane) {
        const fastRemaining =
          activeBoss.bossFastTelegraphDuration - activeBoss.bossFastTelegraphTimer;
        if (fastRemaining > 0 && fastRemaining <= 0.35) {
          dodgeKey = `fast_${activeBoss.id}_${activeBoss.bossFastAttackSeq}`;
          dodgeBonusOd = 8;
        }
      }
    }
    if (!dodgeKey) {
      const incomingFastBolt = this.enemyBolts.find(
        (b) =>
          b.kind === 'boss_debuff' &&
          b.lane === prevLane &&
          b.y >= HERO_Y - 265 &&
          b.y <= HERO_Y - 4
      );
      const destHasFastBolt = this.enemyBolts.some(
        (b) =>
          b.kind === 'boss_debuff' &&
          b.lane === lane &&
          b.y >= HERO_Y - 265 &&
          b.y <= HERO_Y + 6
      );
      if (incomingFastBolt && !destHasFastBolt) {
        dodgeKey = `fast_bolt_${incomingFastBolt.fastSeq ?? incomingFastBolt.id ?? Math.round(incomingFastBolt.y)}`;
        dodgeBonusOd = 8;
      }
    }
    if (!dodgeKey) {
      const incomingBossThreat = this.enemyBolts.find(
        (b) =>
          (b.kind === 'boss_orb' || b.isBossTorpedo || b.isBossTrackingBolt) &&
          b.lane === prevLane &&
          b.y >= HERO_Y - 190 &&
          b.y <= HERO_Y - 6
      );
      const destHasBossThreat = this.enemyBolts.some(
        (b) =>
          (b.kind === 'boss_orb' || b.isBossTorpedo || b.isBossTrackingBolt) &&
          b.lane === lane &&
          b.y >= HERO_Y - 190 &&
          b.y <= HERO_Y + 6
      );
      if (incomingBossThreat && !destHasBossThreat) {
        dodgeKey = `orb_${incomingBossThreat.id ?? Math.round(incomingBossThreat.y)}`;
        dodgeBonusOd = 10;
      }
    }
    if (dodgeKey && this.rewardedAttackKey !== dodgeKey) {
      this.rewardedAttackKey = dodgeKey;
      if (this.overdriveActiveTimer <= 0) {
        this.overdriveCharge = Math.min(100, this.overdriveCharge + dodgeBonusOd);
      }
      soundEngine.dodge();
      this.spawnFloatingText(
        centers[lane],
        HERO_Y - 40,
        `УКЛОНЕНИЕ! +${dodgeBonusOd}% ОД`,
        '#22D3EE',
        1.15
      );
      this.spawnBurst(centers[lane], HERO_Y - 10, '#22D3EE', 10);
    }

    // Arm "Перехват" (Intercept) if internal 2.0s cooldown is ready (or still primed from empty lane)
    const isInterceptReady = this.interceptCooldown <= 0 || this.interceptActiveTimer > 0;
    if (isInterceptReady) {
      this.interceptActiveTimer = this.interceptWindowMax;
      // Primed Intercept fires immediately on target acquisition
      this.heroFireTimer = 0;
    } else {
      // Preserve strictly the remaining weapon shot cooldown (time elapsed since last shot is already subtracted)
      this.heroFireTimer = Math.max(0, this.heroFireTimer);
    }
    this.heroWaitingForTarget = false;
    soundEngine.laneSwitch(lane - prevLane);
    this.emitHud();
  }

  handleCanvasPointer(clientX: number, clientY: number) {
    if (
      this.ended ||
      this.paused ||
      this.awaitingUpgrade ||
      this.awaitingDiscovery ||
      this.bossDefeatCinematic
    ) {
      return;
    }
    const rect = this.canvas.getBoundingClientRect();
    const relX = (clientX - rect.left) / rect.width;
    const relY = (clientY - rect.top) / rect.height;
    if (relY < 0 || relY > 1) return;
    const tappedLane = Math.max(
      0,
      Math.min(this.laneCount - 1, Math.floor(relX * this.laneCount))
    ) as LaneIndex;
    if (tappedLane !== this.activeLane) {
      this.selectLane(tappedLane);
    }
  }

  private hasActiveHeroDebuffs(): boolean {
    return (
      this.heroDebuffs.stun > 0 ||
      this.heroDebuffs.slow > 0 ||
      this.heroDebuffs.weaken > 0 ||
      this.heroDebuffs.skill_lock > 0 ||
      this.heroDebuffs.aim_glitch > 0
    );
  }

  private cleanseHeroDebuffs() {
    if (!this.hasActiveHeroDebuffs()) return;
    if (this.heroDebuffs.stun > 0) {
      this.stunImmunityTimer = 5.0;
    }
    this.heroDebuffs = {
      stun: 0,
      slow: 0,
      weaken: 0,
      skill_lock: 0,
      aim_glitch: 0,
    };
    this.laneSwitchDelayTimer = 0;
    soundEngine.cleanse();
    this.effects.push({
      kind: 'cleanse_wave',
      timer: 0,
      duration: 0.55,
      x: this.heroX,
      y: HERO_Y,
      color: '#2DD4BF',
    });
    this.spawnBurst(this.heroX, HERO_Y - 8, '#2DD4BF', 20);
    this.callbacks.onTacticalNotification?.({
      tone: 'cyan',
      icon: 'cleanse',
      text: 'Очищение · все дебаффы сняты',
      durationMs: 2100,
      priority: 3,
    });
  }

  activateOverdrive() {
    if (
      this.ended ||
      this.paused ||
      this.awaitingUpgrade ||
      this.awaitingDiscovery ||
      this.bossDefeatCinematic
    ) {
      return;
    }
    if (this.overdriveCharge < 100 || this.overdriveActiveTimer > 0) return;

    const bonusSec = (this.upgradeStacks['overdrive_boost'] || 0) * 2;
    this.overdriveMaxTimer = 6 + bonusSec;
    this.overdriveActiveTimer = this.overdriveMaxTimer;
    this.overdriveCharge = 0;
    this.overdrivesUsedInMatch += 1;

    soundEngine.overdriveActivate();
    this.overdriveFlashTimer = 0.45;
    this.triggerShake(7);
    this.spawnImpactShockwave(this.heroX, HERO_Y, 165, '#FACC15', 4.2);
    this.spawnBurst(this.heroX, HERO_Y, '#FBBF24', 22);
    this.cleanseHeroDebuffs();
    this.callbacks.onTacticalNotification?.({
      tone: 'gold',
      icon: 'overdrive',
      text: 'Овердрайв ×1.6 · 100% крит и ускоренный залп',
      durationMs: 2400,
      priority: 4,
    });
    this.emitHud();
  }

  activateHeroSupport() {
    if (
      this.ended ||
      this.paused ||
      this.awaitingUpgrade ||
      this.awaitingDiscovery ||
      this.bossDefeatCinematic
    ) {
      return;
    }
    if (!this.supportHeroKind) return;
    if (this.heroDebuffs.stun > 0) return;
    if (
      this.supportHeroCharges <= 0 ||
      this.supportHeroActiveTimer > 0 ||
      this.supportHeroEvacTimer > 0
    ) {
      return;
    }

    this.supportHeroCharges = Math.max(0, this.supportHeroCharges - 1);
    this.supportHeroActiveTimer = this.supportHeroDuration;
    this.supportHeroEvacTimer = 0;
    this.supportHeroX = this.heroX;
    this.supportHeroAngle = -Math.PI / 2;
    this.supportHeroMuzzleFlash = 0;

    soundEngine.heroSupportCast(this.supportHeroKind);
    this.triggerShake(5);

    if (this.supportHeroKind === 'titan') {
      this.supportHeroY = HERO_Y - 38;
      this.supportHeroTickTimer = 0.05;
      this.spawnBurst(this.heroX, HERO_Y - 38, '#F59E0B', 18);
      this.callbacks.onTacticalNotification?.({
        tone: 'gold',
        icon: 'support',
        text: 'Титан в строю · барьер и оглушение (7с)',
        durationMs: 2400,
        priority: 4,
      });
    } else if (this.supportHeroKind === 'valkyrie') {
      this.supportHeroY = HERO_Y - 76;
      this.supportHeroShotsLeft = 4;
      this.supportHeroTickTimer = 0.14;
      this.spawnBurst(this.heroX, HERO_Y - 72, '#E879F9', 18);
      this.callbacks.onTacticalNotification?.({
        tone: 'gold',
        icon: 'support',
        text: 'Валькирия на орбите · 4 гарантированных крита',
        durationMs: 2400,
        priority: 4,
      });
    } else if (this.supportHeroKind === 'nova') {
      this.supportHeroX = this.heroX <= WORLD_W / 2 ? this.heroX + 34 : this.heroX - 34;
      this.supportHeroY = HERO_Y - 26;
      const healAmt = Math.max(
        8,
        Math.round(this.bastionMaxHp * (0.07 + (this.supportHeroLevel - 1) * 0.008))
      );
      this.bastionHp = Math.min(this.bastionMaxHp, this.bastionHp + healAmt);
      this.cleanseHeroDebuffs();
      this.effects.push({
        kind: 'nova_ring',
        timer: 0,
        duration: 0.6,
        x: WORLD_W / 2,
        y: WORLD_H * 0.52,
        radius: 260,
        color: '#34D399',
      });
      this.spawnBurst(this.heroX, BASTION_Y - 20, '#34D399', 20);
      this.callbacks.onTacticalNotification?.({
        tone: 'gold',
        icon: 'support',
        text: `Нова · очищение, +${healAmt} ОЗ и замедление −40%`,
        durationMs: 2400,
        priority: 4,
      });
    }

    this.emitHud();
  }

  private updateSupportHero(dt: number) {
    if (this.supportHeroMuzzleFlash > 0) {
      this.supportHeroMuzzleFlash = Math.max(0, this.supportHeroMuzzleFlash - dt * 7);
    }

    // Flashy upward thruster evacuation once 7s support expires
    if (this.supportHeroEvacTimer > 0 && this.supportHeroKind) {
      this.supportHeroEvacTimer = Math.max(0, this.supportHeroEvacTimer - dt);
      const progress = 1 - this.supportHeroEvacTimer / this.supportHeroEvacDuration;
      this.supportHeroY -= dt * (280 + progress * 680);
      this.supportHeroAngle = -Math.PI / 2;
      if (Math.random() < 0.85) {
        this.particles.push({
          x: this.supportHeroX + (Math.random() - 0.5) * 14,
          y: this.supportHeroY + 16,
          vx: (Math.random() - 0.5) * 32,
          vy: 140 + Math.random() * 140,
          size: 2.8 + Math.random() * 2.5,
          color: Math.random() < 0.55 ? '#FDE047' : '#38BDF8',
          alpha: 0.9,
          life: 0,
          maxLife: 0.26,
          shape: 'diamond',
        });
      }
      return;
    }

    if (this.supportHeroActiveTimer <= 0 || !this.supportHeroKind) return;

    this.supportHeroActiveTimer = Math.max(0, this.supportHeroActiveTimer - dt);

    // Trigger evacuation animation right when 7s ends
    if (this.supportHeroActiveTimer <= 0) {
      this.supportHeroEvacTimer = this.supportHeroEvacDuration;
      const accent =
        this.supportHeroKind === 'titan'
          ? '#F59E0B'
          : this.supportHeroKind === 'valkyrie'
            ? '#E879F9'
            : '#34D399';
      this.effects.push({
        kind: 'nova_ring',
        timer: 0,
        duration: 0.36,
        x: this.supportHeroX,
        y: this.supportHeroY,
        radius: 56,
        color: '#FDE047',
      });
      this.spawnBurst(this.supportHeroX, this.supportHeroY + 8, accent, 14);
      this.spawnBurst(this.supportHeroX, this.supportHeroY + 12, '#FDE047', 10);
      this.spawnFloatingText(this.supportHeroX, this.supportHeroY - 22, 'ЭВАКУАЦИЯ!', '#FDE047', 0.98);
      soundEngine.gravityShift();
      this.emitHud();
      return;
    }

    if (this.supportHeroKind === 'titan') {
      this.supportHeroX += (this.heroX - this.supportHeroX) * Math.min(1, dt * 10);
      this.supportHeroY = HERO_Y - 38;
      this.supportHeroAngle = -Math.PI / 2;
      this.supportHeroTickTimer -= dt;
      if (this.supportHeroTickTimer <= 0) {
        this.supportHeroTickTimer = 1.8;
        this.supportHeroMuzzleFlash = 1.0;
        const slamY = this.supportHeroY - 18;
        const slamRadius = 120;
        const slamDmg = Math.round(
          (75 + this.supportHeroLevel * 22) * this.getSkillPowerMultiplier()
        );
        this.effects.push({
          kind: 'nova_ring',
          timer: 0,
          duration: 0.42,
          x: this.supportHeroX,
          y: slamY,
          radius: slamRadius,
          color: '#F59E0B',
        });
        this.spawnBurst(this.supportHeroX, slamY, '#F59E0B', 14);
        soundEngine.empBlast();
        for (const e of [...this.enemies]) {
          if (e.y < 10) continue;
          if (Math.hypot(e.x - this.supportHeroX, e.y - slamY) <= slamRadius + e.radius) {
            e.stunTimer = Math.max(e.stunTimer, e.isBoss ? 0.35 : 1.0);
            this.damageEnemy(e, slamDmg, true, false, false, e.lane, 0.35);
          }
        }
      }
    } else if (this.supportHeroKind === 'valkyrie') {
      this.supportHeroX += (this.heroX - this.supportHeroX) * Math.min(1, dt * 8);
      this.supportHeroY = HERO_Y - 76 + Math.sin(this.elapsedTime * 5) * 3;
      this.supportHeroTickTimer -= dt;
      if (this.supportHeroTickTimer <= 0 && this.supportHeroShotsLeft > 0) {
        const candidates = this.enemies.filter((e) => e.y > 16);
        if (candidates.length > 0) {
          candidates.sort((a, b) => {
            if (a.isBoss !== b.isBoss) return a.isBoss ? -1 : 1;
            return b.hp - a.hp;
          });
          const target = candidates[0];
          this.supportHeroShotsLeft -= 1;
          this.supportHeroTickTimer = 1.35;
          this.supportHeroMuzzleFlash = 1.0;
          this.supportHeroAngle = Math.atan2(
            target.y - this.supportHeroY,
            target.x - this.supportHeroX
          );
          const valkDmg = Math.round(
            this.getHeroDamage() * (3.2 + (this.supportHeroLevel - 1) * 0.25)
          );
          this.effects.push({
            kind: 'intercept_beam',
            timer: 0,
            duration: 0.24,
            x: this.supportHeroX,
            y: this.supportHeroY - 12,
            x2: target.x,
            y2: target.y,
            color: '#E879F9',
          });
          this.spawnBurst(target.x, target.y, '#F0ABFC', 12);
          soundEngine.interceptShot();
          this.damageEnemy(target, valkDmg, true, true, false, target.lane, 0.75);
        } else {
          this.supportHeroTickTimer = 0.2;
        }
      }
    } else if (this.supportHeroKind === 'nova') {
      const targetX = this.heroX <= WORLD_W / 2 ? this.heroX + 34 : this.heroX - 34;
      this.supportHeroX += (targetX - this.supportHeroX) * Math.min(1, dt * 8);
      this.supportHeroY = HERO_Y - 26 + Math.sin(this.elapsedTime * 4) * 2.5;
      this.supportHeroAngle = -Math.PI / 2;
    }
  }

  private addOverdriveCharge(baseAmount: number) {
    if (this.overdriveActiveTimer > 0) return;
    const reactorLv = this.progress.base?.buildings.energy_reactor || 1;
    const reactorMult = 1 + reactorLv * 0.03;
    const boostMult = 1 + (this.upgradeStacks['overdrive_boost'] || 0) * 0.3;
    const solarMult = this.solarFlareActive ? 0.5 : 1.0;
    const plasmaStormOdMult =
      this.sector.modifierType === 'act2_plasma_storm' && this.act2BurstActive ? 0.65 : 1.0;
    const prismHorizonOdMult =
      this.sector.modifierType === 'act4_prism_horizon' && this.act4SurgeActive ? 0.65 : 1.0;
    const blitzOdMult = this.isBlitzMission ? 1.1 : 1.0;
    const ewSabotageMult = this.ewSabotageTimer > 0 ? 0.5 : 1.0;
    this.overdriveCharge = Math.min(
      100,
      this.overdriveCharge +
        baseAmount *
          reactorMult *
          boostMult *
          solarMult *
          plasmaStormOdMult *
          prismHorizonOdMult *
          blitzOdMult *
          ewSabotageMult *
          this.masteryBonuses.campaignOverdriveGainMult
    );
  }

  private getCooldownMultiplier(): number {
    const cdStacks = this.upgradeStacks['cooldown'] || 0;
    return Math.max(0.62, Math.pow(0.88, cdStacks));
  }

  private getSkillLevel(skillId: SkillId): number {
    const def = getSkillById(skillId);
    return Math.max(1, Math.min(def.maxLevel, this.skillLevels[skillId] || 1));
  }

  private getSkillMaxCooldown(skillId: SkillId): number {
    const def = getSkillById(skillId);
    const baseCd = getSkillCooldownForLevel(def, this.getSkillLevel(skillId));
    const protocolCdMult = getTechProtocolBonuses(this.progress.techProtocols).skillCooldownMult;
    const masteryCdMult = this.masteryBonuses.campaignSkillCdMult;
    const riftPrimary = this.mission.dailyRift?.primaryId;
    const riftCdMult =
      riftPrimary === 'energy_storm' ? 0.45 : riftPrimary === 'hyper_accel' ? 0.8 : 1.0;
    // Железный предохранитель: жёсткий контроль >= 14–16с, атакующие >= 8с, инвульн-барьеры <= 40% аптайма
    const minFloor = getSkillMinCooldownFloor(skillId);
    return Math.max(
      minFloor,
      Number(
        (
          baseCd *
          this.getCooldownMultiplier() *
          protocolCdMult *
          masteryCdMult *
          riftCdMult
        ).toFixed(1)
      )
    );
  }

  private getSkillPowerMultiplier(): number {
    const metaLv = this.progress.metaUpgrades.skillPower || 0;
    const weakenMult = this.heroDebuffs.weaken > 0 ? 0.65 : 1.0;
    const rift = this.mission.dailyRift;
    const riftGlassMult = rift?.primaryId === 'glass_cannon' ? 2.2 : 1.0;
    const riftJamMult = rift?.tacticalId === 'arsenal_jam' && this.jammedSkill ? 1.15 : 1.0;
    return (
      (1 + metaLv * 0.16) *
      weakenMult *
      riftGlassMult *
      riftJamMult *
      this.masteryBonuses.campaignSkillPowerMult
    );
  }

  /**
   * Суммарный множитель тактического апгрейда «Урон» с убывающей отдачей:
   * Ур. 1–3: +10% за уровень, Ур. 4–5: +7%, Ур. 6+: +5%.
   */
  private getTacticalDamageMult(): number {
    let bonus = 0;
    for (let lv = 1; lv <= this.tacticalDamageLv; lv++) {
      bonus += lv <= 3 ? 0.1 : lv <= 5 ? 0.07 : 0.05;
    }
    return 1 + bonus;
  }

  /**
   * Суммарный множитель тактического апгрейда «Темп» с убывающей отдачей:
   * Ур. 1–3: +8% за уровень, Ур. 4–5: +6%, Ур. 6+: +4%.
   */
  private getTacticalSpeedMult(): number {
    let bonus = 0;
    for (let lv = 1; lv <= this.tacticalSpeedLv; lv++) {
      bonus += lv <= 3 ? 0.08 : lv <= 5 ? 0.06 : 0.04;
    }
    return 1 + bonus;
  }

  private getHeroBaseDamage(): number {
    const metaLv = this.progress.metaUpgrades.attack || 0;
    const garrisonDmgMult = getGarrisonBonuses(this.progress.garrison).campaignDamageMult;
    const base = 18 * (1 + metaLv * 0.14) * garrisonDmgMult;
    const reactorBonus = this.reactorOverdriveTimer > 0 ? 1.38 : 1.0;
    const indestructibilityBonus =
      this.indestructibilityTimer > 0
        ? 1 + 0.46 * getSkillEffectLevelMult(this.getSkillLevel('indestructibility'))
        : 1.0;
    const weakenMult = this.heroDebuffs.weaken > 0 ? 0.65 : 1.0;
    const riftPrimary = this.mission.dailyRift?.primaryId;
    const riftDmgMult =
      riftPrimary === 'glass_cannon'
        ? 2.2
        : riftPrimary === 'energy_storm'
          ? 0.55
          : riftPrimary === 'overheat_mode'
            ? this.dailyRiftOverheated
              ? 0.5
              : this.dailyRiftSwapBoostTimer > 0
                ? 1.15
                : 1.0
            : 1.0;
    return (
      base *
      this.getTacticalDamageMult() *
      reactorBonus *
      indestructibilityBonus *
      weakenMult *
      riftDmgMult *
      this.masteryBonuses.campaignAllDamageMult
    );
  }

  private getHeroDamage(): number {
    return this.getHeroBaseDamage() * this.weapon.damageMult;
  }

  private getHeroFireRate(): number {
    const base = 2.6;
    const tac = this.getTacticalSpeedMult();
    const overdriveBonus = this.overdriveActiveTimer > 0 ? 1.6 : 1.0;
    const reactorBonus = this.reactorOverdriveTimer > 0 ? 1.5 : 1.0;
    const beaconBonus = this.beaconOverclockTimer > 0 ? 1.45 : 1.0;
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
    const act4LaneSlowPenalty =
      (this.sector.modifierType === 'act4_eternity_edge' ||
        this.sector.modifierType === 'act4_astral_monolith') &&
      this.specialLane === this.activeLane &&
      this.overdriveActiveTimer <= 0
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
    const bossBeamSlow = this.bossSlowFireTimer > 0 ? 0.6 : 1.0;
    const slowDebuffMult = this.heroDebuffs.slow > 0 ? 0.6 : 1.0;
    const garrisonFireRateMult = getGarrisonBonuses(this.progress.garrison).campaignFireRateMult;
    const rift = this.mission.dailyRift;
    const riftFireRateMult =
      (rift?.primaryId === 'hyper_accel' ? 1.25 : 1.0) *
      (rift?.primaryId === 'adrenaline_sprint'
        ? 1 + Math.min(0.35, this.dailyRiftAdrenalineStacks * 0.035)
        : 1.0) *
      (rift?.tacticalId === 'infected_lane' &&
      this.dailyRiftInfectedActiveTimer > 0 &&
      this.dailyRiftInfectedLanes.includes(this.activeLane)
        ? 0.65
        : 1.0) *
      (rift?.tacticalId === 'chrono_glitch' && this.dailyRiftChronoActiveTimer > 0 ? 0.7 : 1.0);
    return (
      base *
      tac *
      garrisonFireRateMult *
      overdriveBonus *
      reactorBonus *
      beaconBonus *
      gatlingBonus *
      cryoPenalty *
      act2CryoPenalty *
      act4LaneSlowPenalty *
      cryoDroneSlow *
      bossCryoPenalty *
      bossBeamSlow *
      slowDebuffMult *
      riftFireRateMult *
      this.masteryBonuses.campaignFireRateMult *
      this.weapon.fireRateMult
    );
  }

  private getGoldMultiplier(): number {
    const metaLv = this.progress.metaUpgrades.goldIncome || 0;
    const rogueLv = this.upgradeStacks['gold'] || 0;
    const masteryAdd = Math.max(0, this.masteryBonuses.campaignCombatGoldMult - 1);
    const goldImpulseMult = this.goldImpulseTimer > 0 ? 2.0 : 1.0;
    // Аддитивное сложение меты, Roguelite-карт и Модулей Мастерства Завода Сплавов (без мультипликативного перекрута)
    return (1 + metaLv * 0.1 + rogueLv * 0.25 + masteryAdd) * goldImpulseMult;
  }

  private getTacticalCosts() {
    const dmgLv = this.tacticalDamageLv;
    const spdLv = this.tacticalSpeedLv;
    const tbLv = this.tacticalTurretBoostLv;
    const costMult = Math.max(0.75, this.masteryBonuses.campaignTacticalUpgradeCostMult);
    // Плавный скейлинг цены по секторам Кампании компенсирует рост goldValue врагов и goldIncome в поздних Актах,
    // удерживая число тактических покупок в рамках 3–6 осмысленных решений за уровень.
    const sectorCostScale = this.isCampaignMode()
      ? 1 + Math.max(0, this.mission.sectorId - 1) * 0.045
      : 1.0;
    const mult = costMult * sectorCostScale;
    const shieldLockdownMult =
      this.mission.dailyRift?.tacticalId === 'shield_lockdown' ? 2 : 1;
    return {
      damage: Math.max(35, Math.round(48 * Math.pow(1.75, dmgLv) * mult)),
      speed: Math.max(35, Math.round(48 * Math.pow(1.75, spdLv) * mult)),
      repair: Math.max(
        35,
        Math.round(45 * Math.pow(1.45, this.tacticalRepairCount) * mult * shieldLockdownMult)
      ),
      turretBoost: Math.max(35, Math.round((50 + tbLv * 35) * costMult)),
    };
  }

  buyTacticalUpgrade(kind: 'damage' | 'speed' | 'repair' | 'turret_boost') {
    if (
      this.ended ||
      this.paused ||
      this.awaitingUpgrade ||
      this.awaitingDiscovery ||
      this.bossDefeatCinematic
    ) {
      return;
    }
    const costs = this.getTacticalCosts();
    const cost = kind === 'turret_boost' ? costs.turretBoost : costs[kind];
    if (this.gold < cost) return;

    if (kind === 'repair') {
      const isGlassCannonRift = this.mission.dailyRift?.primaryId === 'glass_cannon';
      const hpFull = isGlassCannonRift || this.bastionHp >= this.bastionMaxHp;
      const shieldFull = isGlassCannonRift || this.bastionShield >= this.bastionMaxShield;
      const wallFull = !this.isBaseSiege || this.baseWallHp >= this.baseWallMaxHp;
      const hadDebuffs = this.hasActiveHeroDebuffs();
      if (hpFull && shieldFull && wallFull && !hadDebuffs) return;

      this.gold -= cost;
      this.goldSpentInMatch += cost;
      this.tacticalUpgradesBoughtInMatch += 1;
      this.tacticalRepairCount += 1;
      const consumableAmp =
        getTechProtocolBonuses(this.progress.techProtocols).consumableAndTrapMult *
        this.masteryBonuses.campaignBarrierHealMult;
      const amount = Math.round(this.bastionMaxHp * 0.2 * consumableAmp);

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
        const wallRestore = Math.round(this.baseWallMaxHp * 0.3 * consumableAmp);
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
      } else if (hpGain > 0) {
        this.spawnFloatingText(WORLD_W / 2, BASTION_Y - 14, `+${hpGain} ОЗ`, '#34D399', 1.15);
        this.spawnBurst(WORLD_W / 2, BASTION_Y, '#34D399', 14);
      }
      this.cleanseHeroDebuffs();
    } else if (kind === 'damage') {
      this.gold -= cost;
      this.goldSpentInMatch += cost;
      this.tacticalUpgradesBoughtInMatch += 1;
      this.tacticalDamageLv += 1;
      const stepPct = this.tacticalDamageLv <= 3 ? 10 : this.tacticalDamageLv <= 5 ? 7 : 5;
      soundEngine.upgradePick();
      this.spawnFloatingText(this.heroX, HERO_Y - 26, `УРОН +${stepPct}%`, '#FBBF24', 1.05);
    } else if (kind === 'speed') {
      this.gold -= cost;
      this.goldSpentInMatch += cost;
      this.tacticalUpgradesBoughtInMatch += 1;
      this.tacticalSpeedLv += 1;
      const stepPct = this.tacticalSpeedLv <= 3 ? 8 : this.tacticalSpeedLv <= 5 ? 6 : 4;
      soundEngine.upgradePick();
      this.spawnFloatingText(this.heroX, HERO_Y - 26, `ТЕМП +${stepPct}%`, '#38BDF8', 1.05);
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
    if (
      this.ended ||
      this.paused ||
      this.awaitingUpgrade ||
      this.awaitingDiscovery ||
      this.bossDefeatCinematic
    ) {
      return;
    }
    if (this.heroDebuffs.stun > 0 || this.heroDebuffs.skill_lock > 0) return;
    if (this.jammedSkill && this.jammedSkill.skillId === skillId) return;
    if (!this.equippedSkills.includes(skillId)) return;
    if ((this.skillCooldowns[skillId] ?? 0) > 0) return;

    this.skillsUsedInMatch += 1;
    const lv = this.getSkillLevel(skillId);
    const profile = getSkillCombatProfile(skillId);
    const eff = getSkillEffectLevelMult(lv);
    const dur = getSkillDurationForLevel(profile, lv);
    const powerMult = this.getSkillPowerMultiplier();
    const aoeRadiusMult = this.mission.dailyRift?.tacticalId === 'gravity_shift_rift' ? 1.1 : 1.0;
    const ctrlMult = this.masteryBonuses.campaignControlDurationMult;
    const maxCd = this.getSkillMaxCooldown(skillId);
    this.skillCooldowns[skillId] = maxCd;

    // Daily Rift «Блокировка щитов»: +5% микро-щита при применении любого активного навыка (работает даже при bastionMaxShield === 0)
    if (
      this.mission.dailyRift?.tacticalId === 'shield_lockdown' &&
      this.mission.dailyRift?.primaryId !== 'glass_cannon'
    ) {
      const shieldPool =
        this.bastionMaxShield > 0
          ? this.bastionMaxShield
          : Math.max(20, Math.round(this.bastionMaxHp * 0.25));
      const microShield = Math.max(4, Math.round(shieldPool * 0.05));
      this.bastionShield = Math.min(shieldPool, this.bastionShield + microShield);
      this.bastionShieldTimer = Math.max(this.bastionShieldTimer, 10);
      this.spawnFloatingText(this.heroX, BASTION_Y - 18, `+${microShield} ЩИТ`, '#38BDF8', 0.85);
    }

    const calcSkillDmg = (overrideBase?: number, overrideScale?: number) => {
      const b = overrideBase ?? profile.baseDamage;
      const sc = overrideScale ?? profile.tacticalDmgScale;
      return Math.max(1, Math.round((b + this.tacticalDamageLv * sc) * powerMult * eff));
    };

    const applyTierDamageToEnemy = (
      e: EnemyEntity,
      baseDmg: number,
      hitLane: LaneIndex,
      armorPierceOverride?: number,
      isIntercept = false
    ) => {
      let dmg = baseDmg;
      if ((e.isBoss || e.miniBoss) && profile.bossBonusMult > 0) {
        dmg = Math.round(dmg * (1 + profile.bossBonusMult));
      }
      const isShieldedOrElite =
        e.elite ||
        e.miniBoss ||
        e.type === 'shieldbearer' ||
        e.type === 'nexus_guard' ||
        e.type === 'null_paladin' ||
        e.type === 'entropy_sentinel' ||
        (e.riftEnergyShield || 0) > 0;
      if (isShieldedOrElite && profile.eliteShieldBonusMult > 0) {
        dmg = Math.round(dmg * (1 + profile.eliteShieldBonusMult));
      }
      if (profile.vulnDebuffBonus > 0 && profile.vulnDebuffDuration > 0) {
        const vDur = profile.vulnDebuffDuration * ctrlMult;
        e.vulnerableTimer = Math.max(e.vulnerableTimer, vDur);
        e.vulnerableBonus = Math.max(e.vulnerableBonus, profile.vulnDebuffBonus * eff);
      }
      const pierce = armorPierceOverride ?? profile.armorPierce;
      this.damageEnemy(e, dmg, true, pierce >= 0.5, isIntercept, hitLane, pierce);
      // Tier V / VI instant execute for weakened regular/elite enemies (never Boss or Mini-Boss)
      if (
        profile.executeThreshold > 0 &&
        !e.isBoss &&
        !e.miniBoss &&
        e.hp > 0 &&
        e.maxHp > 0 &&
        e.hp / e.maxHp <= profile.executeThreshold &&
        this.enemies.includes(e)
      ) {
        this.spawnFloatingText(e.x, e.y - 18, 'ДОБИВАНИЕ!', '#FDE047', 0.96);
        this.damageEnemy(e, e.hp + 999, true, true, false, hitLane, 1);
      }
    };

    const applyEnemyStunSafe = (e: EnemyEntity, stunSec: number, slowSec = 0) => {
      if (stunSec > 0) {
        // Боссы и Мини-боссы получают 40% длительности жёсткого контроля — защита от перма-стана
        const scaledStun = e.isBoss || e.miniBoss ? stunSec * 0.4 : stunSec;
        if (e.isBoss) {
          e.slowTimer = Math.max(e.slowTimer, Math.max(slowSec, scaledStun * 1.35));
        } else {
          e.stunTimer = Math.max(e.stunTimer, scaledStun);
        }
      }
      if (slowSec > 0) {
        e.slowTimer = Math.max(e.slowTimer, slowSec);
      }
    };

    const grantMicroShieldAndOd = () => {
      if (profile.overdriveCharge > 0) {
        this.addOverdriveCharge(Math.round(profile.overdriveCharge * eff));
      }
      if (profile.bonusMicroShieldPct > 0 && this.mission.dailyRift?.primaryId !== 'glass_cannon') {
        const add = Math.max(1, Math.round(this.bastionMaxHp * profile.bonusMicroShieldPct * eff));
        this.bastionShield = Math.min(this.bastionMaxShield + add, this.bastionShield + add);
        this.bastionShieldTimer = Math.max(this.bastionShieldTimer, 10);
      }
    };

    if (skillId === 'pulse_wave') {
      soundEngine.skillPulseWave();
      this.triggerShake(5);
      this.spawnImpactShockwave(this.heroX, HERO_Y - 12, 160, this.sector.palette.allyPrimary, 4);
      this.effects.push({
        kind: 'pulse_wave',
        timer: 0,
        duration: 0.58,
        color: this.sector.palette.allyPrimary,
      });

      const baseDmg = calcSkillDmg();
      for (const e of [...this.enemies]) {
        if (e.isBoss) {
          for (const mod of e.bossModules) {
            if (!mod.destroyed) {
              this.damageBossModule(e, mod, Math.round(baseDmg * 0.75), false, false);
            }
          }
          const dmg = this.applyLaneIncomingModifiers(baseDmg, 1, false);
          applyTierDamageToEnemy(e, dmg, 1);
          if (e.telegraphTimer > 0) {
            e.telegraphTimer = Math.max(0.05, e.telegraphTimer - e.telegraphDuration * 0.35);
          }
        } else {
          const dmg = this.applyLaneIncomingModifiers(baseDmg, e.lane, false);
          applyTierDamageToEnemy(e, dmg, e.lane);
          if (e.sniperAimProgress > 0) e.sniperAimProgress = 0;
          const pushDist = e.miniBoss ? 36 : e.type === 'juggernaut' ? 32 : 108;
          e.y = Math.max(46, e.y - pushDist);
          applyEnemyStunSafe(e, 0, Math.max(1.2, dur));
        }
      }
      for (const fo of [...this.fieldObjects]) {
        this.damageFieldObject(fo, baseDmg);
      }
      for (let bi = this.enemyBolts.length - 1; bi >= 0; bi--) {
        const b = this.enemyBolts[bi];
        if (b.destructible) this.damageIceShard(b, baseDmg);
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

      const baseDmg = calcSkillDmg();
      for (const e of [...this.enemies]) {
        if (e.isBoss) {
          const laneMod = e.bossModules.find((m) => !m.destroyed && m.lane === targetLane);
          if (laneMod) {
            this.damageBossModule(e, laneMod, baseDmg, true, false);
          } else {
            const dmg = this.applyLaneIncomingModifiers(baseDmg, targetLane, true);
            applyTierDamageToEnemy(e, dmg, targetLane, 1.0);
          }
        } else if (e.lane === targetLane) {
          const dmg = this.applyLaneIncomingModifiers(baseDmg, e.lane, true);
          applyTierDamageToEnemy(e, dmg, e.lane, 1.0);
        }
      }
      for (const fo of [...this.fieldObjects]) {
        if (fo.lane === targetLane) this.damageFieldObject(fo, baseDmg);
      }
      for (let bi = this.enemyBolts.length - 1; bi >= 0; bi--) {
        const b = this.enemyBolts[bi];
        if (b.destructible && b.lane === targetLane) this.damageIceShard(b, baseDmg);
      }
      this.spawnBurst(this.getLaneCenters()[targetLane], 320, '#FBBF24', 20);
    } else if (skillId === 'stasis_storm') {
      soundEngine.skillStasisStorm();
      const skillMeta = this.progress.metaUpgrades.skillPower || 0;
      const duration = Math.min(6.0, (dur + Math.min(0.6, skillMeta * 0.03)) * ctrlMult);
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
      const wellX = this.getLaneCenters()[targetLane];
      const pullDmg = calcSkillDmg();
      this.spawnImpactShockwave(wellX, wellY, 140, '#C084FC', 4);
      this.spawnBurst(wellX, wellY, '#A855F7', 12);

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
        applyEnemyStunSafe(e, 0, 2.0 * ctrlMult);
        if (e.sniperAimProgress > 0) e.sniperAimProgress = 0;
        applyTierDamageToEnemy(e, pullDmg, targetLane);
      });

      if (activeBoss) {
        const mod = activeBoss.bossModules.find((m) => !m.destroyed && m.lane === targetLane);
        if (mod) {
          this.damageBossModule(activeBoss, mod, pullDmg, true, false);
        } else {
          applyTierDamageToEnemy(activeBoss, pullDmg, targetLane);
        }
      }
      grantMicroShieldAndOd();

      this.spawnBurst(wellX, wellY, '#EC4899', 18);
      this.spawnFloatingText(
        wellX,
        wellY - 24,
        `ГРАВИ-ВОРОНКА +${Math.round(profile.vulnDebuffBonus * eff * 100)}%`,
        '#F472B6',
        1.08
      );
    } else if (skillId === 'interceptor_drone') {
      soundEngine.skillInterceptorDrone();
      const droneBoost = this.masteryBonuses.campaignDronePowerMult;
      const duration = dur * (1 + (droneBoost - 1) * 0.4);
      this.droneMaxTimer = duration;
      this.droneTimer = duration;
      this.droneX = this.heroX;
      this.droneY = HERO_Y - 52;
      this.droneFireTimer = 0.08;
      this.droneDamageMult = 0.78 * eff * droneBoost;
      this.droneTargetPos = null;
      grantMicroShieldAndOd();
      this.spawnBurst(this.heroX, HERO_Y - 34, '#38BDF8', 14);
      this.spawnFloatingText(this.heroX, HERO_Y - 48, 'ДРОН-ПЕРЕХВАТЧИК!', '#7DD3FC', 1.08);
    } else if (skillId === 'core_overcharge') {
      soundEngine.skillCoreOvercharge();
      this.triggerShake(5);
      this.coreOverchargeMaxTimer = dur;
      this.coreOverchargeTimer = dur;
      grantMicroShieldAndOd();
      this.spawnBurst(this.heroX, HERO_Y - 8, '#FACC15', 18);
      this.spawnFloatingText(
        this.heroX,
        HERO_Y - 38,
        `ФОРСАЖ +${Math.round(profile.overdriveCharge * eff)}% ОД`,
        '#FDE047',
        1.12
      );
    } else if (skillId === 'plasma_barrage') {
      soundEngine.rocketSalvo();
      this.triggerShake(8);
      const dmg = calcSkillDmg();
      const centers = this.getLaneCenters();
      const shots = this.laneCount * 2;
      for (let k = 0; k < shots; k++) {
        const lane = (k % this.laneCount) as LaneIndex;
        const bx = centers[lane];
        const by = 140 + Math.floor(k / this.laneCount) * 180 + Math.random() * 60;
        this.effects.push({
          kind: 'plasma_splash',
          timer: 0,
          duration: 0.35,
          x: bx,
          y: by,
          radius: Math.round(68 * aoeRadiusMult),
          color: '#FB923C',
        });
        this.spawnImpactShockwave(bx, by, Math.round(78 * aoeRadiusMult), '#FB923C', 3);
        this.spawnBurst(bx, by, '#FB923C', 10);
        for (const e of [...this.enemies]) {
          if (
            (e.isBoss && e.y > 10) ||
            (e.lane === lane && Math.abs(e.y - by) < 120 * aoeRadiusMult)
          ) {
            applyTierDamageToEnemy(e, Math.round(dmg * 0.65), lane);
          }
        }
      }
      this.spawnFloatingText(WORLD_W / 2, 220, 'ПЛАЗМЕННЫЙ ШКВАЛ!', '#FB923C', 1.15);
    } else if (skillId === 'carpet_strike') {
      soundEngine.skillOrbitalBeam();
      this.triggerShake(9.5);
      const dmg = calcSkillDmg();
      for (const lane of this.getAllLanes()) {
        this.effects.push({
          kind: 'orbital_beam',
          timer: 0,
          duration: 0.48,
          lane,
          color: '#F97316',
        });
        for (const e of [...this.enemies]) {
          if (e.isBoss) {
            const mod = e.bossModules.find((m) => !m.destroyed && m.lane === lane);
            if (mod) this.damageBossModule(e, mod, Math.round(dmg * 0.7), true, false);
            else applyTierDamageToEnemy(e, Math.round(dmg * 0.6), lane);
          } else if (e.lane === lane) {
            applyTierDamageToEnemy(e, dmg, lane);
          }
        }
      }
      this.spawnFloatingText(WORLD_W / 2, 250, 'КОВРОВАЯ БОМБАРДИРОВКА!', '#FDBA74', 1.12);
    } else if (skillId === 'rail_salvo') {
      soundEngine.interceptShot();
      this.triggerShake(7.5);
      const dmg = calcSkillDmg();
      const centers = this.getLaneCenters();
      grantMicroShieldAndOd();
      for (const lane of this.getAllLanes()) {
        this.effects.push({
          kind: 'intercept_beam',
          timer: 0,
          duration: 0.28,
          x: centers[lane],
          y: HERO_Y - 12,
          x2: centers[lane],
          y2: 24,
          color: '#FACC15',
        });
        for (const e of [...this.enemies]) {
          if (e.isBoss || e.lane === lane) {
            applyTierDamageToEnemy(e, dmg, lane, 1.0);
          }
        }
      }
      this.spawnFloatingText(WORLD_W / 2, HERO_Y - 46, 'РЕЛЬСОВЫЙ ЗАЛП!', '#FDE047', 1.15);
    } else if (skillId === 'shrapnel_bomb') {
      soundEngine.empBlast();
      this.triggerShake(8);
      const dmg = calcSkillDmg();
      grantMicroShieldAndOd();
      this.effects.push({
        kind: 'sapper_blast',
        timer: 0,
        duration: 0.45,
        x: WORLD_W / 2,
        y: 290,
        color: '#FB7185',
      });
      for (const e of [...this.enemies]) {
        if (e.y > 0) applyTierDamageToEnemy(e, dmg, e.lane);
      }
      for (let s = 0; s < 10; s++) {
        const a = (Math.PI * 2 * s) / 10;
        this.projectiles.push({
          id: this.entityCounter++,
          x: WORLD_W / 2,
          y: 290,
          vx: Math.cos(a) * 460,
          vy: Math.sin(a) * 460,
          damage: Math.round(dmg * 0.5),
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
          armorPierce: profile.armorPierce,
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
      grantMicroShieldAndOd();
      const counts = [0, 0, 0, 0];
      for (const e of this.enemies) {
        if (!e.isBoss && e.y > 0) counts[e.lane] += 1;
      }
      let targetLane: LaneIndex = this.activeLane;
      let bestCount = counts[this.activeLane] || 0;
      for (const l of this.getAllLanes()) {
        if (counts[l] > bestCount) {
          bestCount = counts[l];
          targetLane = l;
        }
      }

      const dmg = calcSkillDmg();
      const splashDmg = Math.round(dmg * (profile.adjacentSplashMult || 0.45));
      const cx = this.getLaneCenters()[targetLane];
      this.effects.push({
        kind: 'phase_burst',
        timer: 0,
        duration: 0.65,
        x: cx,
        y: 260,
        color: '#F59E0B',
      });
      this.effects.push({
        kind: 'orbital_beam',
        timer: 0,
        duration: 0.52,
        lane: targetLane,
        color: '#F59E0B',
      });
      for (const e of [...this.enemies]) {
        if (e.isBoss) {
          applyTierDamageToEnemy(e, dmg, targetLane);
        } else if (e.lane === targetLane && e.y > 10) {
          e.y = Math.max(80, Math.min(BASTION_Y - 120, e.y + (260 - e.y) * 0.45));
          applyEnemyStunSafe(e, dur * ctrlMult);
          applyTierDamageToEnemy(e, dmg, e.lane);
        } else if (Math.abs(e.lane - targetLane) === 1 && e.y > 10) {
          applyTierDamageToEnemy(e, splashDmg, e.lane);
        }
      }
      this.spawnFloatingText(cx, 240, 'СОЛНЕЧНЫЙ КОЛЛАПС!', '#FDE047', 1.2);
    } else if (skillId === 'cryo_freeze') {
      soundEngine.skillStasisStorm();
      this.triggerShake(6);
      const freezeDur = dur * ctrlMult;
      const dmg = calcSkillDmg();
      const laneX = this.getLaneCenters()[this.activeLane];
      this.effects.push({ kind: 'gravity_wave', timer: 0, duration: 0.5, color: '#38BDF8' });
      for (const e of [...this.enemies]) {
        if (e.isBoss) {
          applyEnemyStunSafe(e, freezeDur, freezeDur * 1.3);
          applyTierDamageToEnemy(e, dmg, this.activeLane);
        } else if (e.lane === this.activeLane) {
          applyEnemyStunSafe(e, freezeDur, freezeDur + 1.5);
          applyTierDamageToEnemy(e, dmg, e.lane);
        }
      }
      this.spawnFloatingText(laneX, 280, 'КРИО-ЗАМОРОЗКА!', '#7DD3FC', 1.18);
    } else if (skillId === 'emp_flash') {
      soundEngine.empBlast();
      this.triggerShake(7.5);
      const stunDur = dur * ctrlMult;
      const dmg = calcSkillDmg();
      grantMicroShieldAndOd();
      this.effects.push({
        kind: 'emp_ring',
        timer: 0,
        duration: 0.55,
        x: WORLD_W / 2,
        y: 340,
        color: '#38BDF8',
      });
      for (const e of [...this.enemies]) {
        e.acidMeltTimer = Math.max(e.acidMeltTimer, 6);
        if (e.isBoss && e.telegraphTimer > 0) {
          e.telegraphLanes = [];
          e.telegraphTimer = 0;
          e.bossCastLabel = null;
        }
        if (e.sniperAimProgress > 0) e.sniperAimProgress = 0;
        applyEnemyStunSafe(e, stunDur, stunDur);
        applyTierDamageToEnemy(e, dmg, e.lane);
      }
      this.spawnFloatingText(WORLD_W / 2, 310, 'ЭМИ-ВСПЫШКА!', '#7DD3FC', 1.15);
    } else if (skillId === 'grav_rewind') {
      soundEngine.gravityShift();
      this.triggerShake(7);
      const push = 155 + (lv - 1) * 14;
      const dmg = calcSkillDmg();
      grantMicroShieldAndOd();
      for (const e of [...this.enemies]) {
        if (!e.isBoss) {
          e.y = Math.max(32, e.y - (e.miniBoss ? push * 0.45 : push));
          applyEnemyStunSafe(e, 0, dur * ctrlMult);
        } else {
          applyEnemyStunSafe(e, 0, dur * 0.5);
        }
        if (e.y > 0) applyTierDamageToEnemy(e, dmg, e.lane);
      }
      this.effects.push({ kind: 'pulse_wave', timer: 0, duration: 0.5, color: '#C084FC' });
      this.spawnFloatingText(WORLD_W / 2, 320, 'ГРАВИ-ОТКАТ!', '#E9D5FF', 1.15);
    } else if (skillId === 'time_loop') {
      soundEngine.skillStasisStorm();
      this.timeLoopTimer = dur * ctrlMult;
      const flatDmg = calcSkillDmg();
      grantMicroShieldAndOd();
      for (const e of [...this.enemies]) {
        const pctCap = Math.min(Math.round(flatDmg * 1.45), Math.round(e.hp * 0.14 * eff));
        const dmg = Math.max(flatDmg, pctCap);
        applyEnemyStunSafe(e, 0, dur * ctrlMult);
        applyTierDamageToEnemy(e, dmg, e.lane);
      }
      this.spawnFloatingText(WORLD_W / 2, 300, 'ПЕТЛЯ ВРЕМЕНИ!', '#A78BFA', 1.15);
    } else if (skillId === 'magnetic_trap') {
      soundEngine.skillGravityWell();
      this.magneticTrapTimer = dur * ctrlMult;
      this.magneticTrapTick = 0.25;
      grantMicroShieldAndOd();
      const initialDmg = calcSkillDmg();
      for (const e of [...this.enemies]) {
        if (e.y > 0) applyTierDamageToEnemy(e, initialDmg, e.lane);
      }
      this.spawnFloatingText(WORLD_W / 2, 320, 'МАГНИТНАЯ ЛОВУШКА!', '#38BDF8', 1.12);
    } else if (skillId === 'sentry_turret') {
      soundEngine.turretDeploy();
      const droneBoost = this.masteryBonuses.campaignDronePowerMult;
      this.tempTurrets.push({
        lane: this.activeLane,
        timer: dur * (1 + (droneBoost - 1) * 0.35),
        fireTimer: 0.1,
        dmgMult: 0.9 * eff * droneBoost,
      });
      this.spawnFloatingText(
        this.getLaneCenters()[this.activeLane],
        HERO_Y - 52,
        'ТУРЕЛЬ РАЗВЁРНУТА!',
        '#2DD4BF',
        1.05
      );
    } else if (skillId === 'micro_drone_swarm') {
      soundEngine.skillInterceptorDrone();
      const droneBoost = this.masteryBonuses.campaignDronePowerMult;
      const swarmDur = dur * (1 + (droneBoost - 1) * 0.35);
      grantMicroShieldAndOd();
      for (let d = 0; d < 5; d++) {
        this.microDrones.push({
          x: this.heroX + (d - 2) * 16,
          y: HERO_Y - 38,
          timer: swarmDur,
          fireTimer: 0.1 + d * 0.08,
          angle: (Math.PI * 2 * d) / 5,
        });
      }
      this.spawnFloatingText(this.heroX, HERO_Y - 54, 'РОЙ МИКРО-ДРОНОВ!', '#7DD3FC', 1.08);
    } else if (skillId === 'laser_satellite') {
      soundEngine.skillOrbitalBeam();
      const droneBoost = this.masteryBonuses.campaignDronePowerMult;
      grantMicroShieldAndOd();
      this.laserSatelliteTimer = dur * (1 + (droneBoost - 1) * 0.35);
      this.laserSatelliteFireTimer = 0.05;
      this.laserSatelliteLane = this.activeLane;
      this.laserSatelliteDmg = Math.round(calcSkillDmg() * droneBoost);
      this.spawnFloatingText(WORLD_W / 2, 160, 'ЛАЗЕРНЫЙ СПУТНИК!', '#FDE047', 1.15);
    } else if (skillId === 'demolition_drone') {
      soundEngine.empBlast();
      const droneBoost = this.masteryBonuses.campaignDronePowerMult;
      grantMicroShieldAndOd();
      const target = [...this.enemies].sort((a, b) => b.hp - a.hp)[0];
      const tx = target ? target.x : this.getLaneCenters()[this.activeLane];
      const ty = target ? target.y : 220;
      const targetLane = target ? target.lane : this.activeLane;
      const dmg = Math.round(calcSkillDmg() * droneBoost);
      const adjSplashDmg = Math.round(dmg * (profile.adjacentSplashMult || 0.4));
      this.effects.push({
        kind: 'sapper_blast',
        timer: 0,
        duration: 0.55,
        x: tx,
        y: ty,
        color: '#F97316',
      });
      this.spawnBurst(tx, ty, '#F97316', 22);
      for (const e of [...this.enemies]) {
        if (Math.hypot(e.x - tx, e.y - ty) < 170 * aoeRadiusMult) {
          applyTierDamageToEnemy(e, dmg, e.lane);
        } else if (Math.abs(e.lane - targetLane) === 1 && e.y > 10) {
          applyTierDamageToEnemy(e, adjSplashDmg, e.lane);
        }
      }
      this.spawnFloatingText(tx, ty - 20, 'ДРОН-ПОДРЫВНИК!', '#FB923C', 1.15);
    } else if (skillId === 'auto_repair_drone') {
      soundEngine.repairHum();
      const droneBoost = this.masteryBonuses.campaignDronePowerMult;
      this.repairDroneTimer = dur * (1 + (droneBoost - 1) * 0.35);
      this.repairDroneTickTimer = 0.2;
      const totalHealPct = profile.healPct * eff;
      const ticks = Math.max(4, Math.round(this.repairDroneTimer));
      this.repairDroneAmt = Math.max(1, Math.round((this.bastionMaxHp * totalHealPct) / ticks));
      if (profile.shieldPct > 0 && this.mission.dailyRift?.primaryId !== 'glass_cannon') {
        const sGain = Math.round(this.bastionMaxHp * profile.shieldPct * eff);
        this.bastionShield = Math.min(this.bastionMaxShield + sGain, this.bastionShield + sGain);
        this.bastionShieldTimer = Math.max(this.bastionShieldTimer, 12);
      }
      grantMicroShieldAndOd();
      this.spawnFloatingText(WORLD_W / 2, BASTION_Y - 34, 'АВТО-РЕМОНТНИК АКТИВЕН!', '#34D399', 1.1);
    } else if (skillId === 'kinetic_barrier') {
      soundEngine.shieldDeploy();
      const gain = Math.round(this.bastionMaxHp * profile.shieldPct * eff);
      if (this.mission.dailyRift?.primaryId !== 'glass_cannon') {
        this.bastionShield = Math.min(this.bastionMaxShield + Math.round(gain * 0.45), this.bastionShield + gain);
        if (this.bastionShield >= this.bastionMaxShield) this.reachedMaxShieldInMatch = true;
        this.bastionShieldTimer = 14;
      }
      grantMicroShieldAndOd();
      this.effects.push({ kind: 'barrier_wave', timer: 0, duration: 0.45, color: '#38BDF8' });
      const dmg = calcSkillDmg();
      for (const e of [...this.enemies]) {
        if (!e.isBoss && e.lane === this.activeLane && e.y > 40) {
          e.y = Math.max(60, e.y - (e.miniBoss ? 48 : 110));
          applyEnemyStunSafe(e, Math.min(2.6, dur * 0.55), dur * ctrlMult);
          applyTierDamageToEnemy(e, dmg, e.lane);
        }
      }
      this.spawnFloatingText(
        this.getLaneCenters()[this.activeLane],
        BASTION_Y - 24,
        `КИНЕТИК-БАРЬЕР +${gain}`,
        '#7DD3FC',
        1.12
      );
    } else if (skillId === 'reflective_dome') {
      soundEngine.shieldDeploy();
      this.reflectiveDomeTimer = Math.min(4.7, dur);
      if (this.mission.dailyRift?.primaryId !== 'glass_cannon' && profile.shieldPct > 0) {
        const gain = Math.round(this.bastionMaxHp * profile.shieldPct * eff);
        this.bastionShield = Math.min(this.bastionMaxShield + gain, this.bastionShield + gain);
        this.bastionShieldTimer = Math.max(this.bastionShieldTimer, 10);
      }
      grantMicroShieldAndOd();
      this.spawnFloatingText(WORLD_W / 2, BASTION_Y - 26, 'ОТРАЖАЮЩИЙ КУПОЛ!', '#A5F3FC', 1.12);
    } else if (skillId === 'emergency_reset') {
      soundEngine.skillCoreOvercharge();
      const refundSec = profile.cdRefundSec * eff;
      for (const eq of this.equippedSkills) {
        if (eq !== skillId) {
          this.skillCooldowns[eq] = Math.max(0, (this.skillCooldowns[eq] ?? 0) - refundSec);
        }
      }
      const heal =
        this.mission.dailyRift?.primaryId === 'glass_cannon'
          ? 0
          : Math.round(this.bastionMaxHp * profile.healPct * eff);
      if (heal > 0) this.bastionHp = Math.min(this.bastionMaxHp, this.bastionHp + heal);
      if (profile.shieldPct > 0 && this.mission.dailyRift?.primaryId !== 'glass_cannon') {
        const shieldAdd = Math.round(this.bastionMaxHp * profile.shieldPct * eff);
        this.bastionShield = Math.min(this.bastionMaxShield + shieldAdd, this.bastionShield + shieldAdd);
        this.bastionShieldTimer = Math.max(this.bastionShieldTimer, 10);
      }
      const dmg = calcSkillDmg();
      for (const e of [...this.enemies]) {
        if (!e.isBoss && e.y > BASTION_Y - 240) {
          e.y = Math.max(60, e.y - (e.miniBoss ? 50 : 120));
        }
        if (e.y > 0) applyTierDamageToEnemy(e, dmg, e.lane);
      }
      grantMicroShieldAndOd();
      this.spawnFloatingText(this.heroX, HERO_Y - 38, `АВАРИЙНЫЙ СБРОС +${heal}`, '#67E8F9', 1.12);
    } else if (skillId === 'energy_absorption') {
      soundEngine.skillCoreOvercharge();
      this.energyAbsorptionTimer = Math.min(5.2, dur);
      grantMicroShieldAndOd();
      if (this.mission.dailyRift?.primaryId !== 'glass_cannon') {
        const shieldAdd = Math.round(this.bastionMaxHp * profile.shieldPct * eff);
        this.bastionShield = Math.min(this.bastionMaxShield + shieldAdd, this.bastionShield + shieldAdd);
        this.bastionShieldTimer = 12;
      }
      for (const e of this.enemies) {
        if (e.y > BASTION_Y - 240 && profile.vulnDebuffBonus > 0) {
          e.vulnerableTimer = Math.max(e.vulnerableTimer, profile.vulnDebuffDuration);
          e.vulnerableBonus = Math.max(e.vulnerableBonus, profile.vulnDebuffBonus * eff);
        }
      }
      this.spawnFloatingText(
        WORLD_W / 2,
        BASTION_Y - 26,
        `ПОГЛОЩЕНИЕ +${Math.round(profile.overdriveCharge * eff)}% ОД`,
        '#38BDF8',
        1.12
      );
    } else if (skillId === 'indestructibility') {
      soundEngine.overdriveActivate();
      this.indestructibilityTimer = Math.min(4.1, dur);
      if (this.mission.dailyRift?.primaryId !== 'glass_cannon') {
        const heal = Math.round(this.bastionMaxHp * profile.healPct * eff);
        this.bastionHp = Math.min(this.bastionMaxHp, this.bastionHp + heal);
      }
      grantMicroShieldAndOd();
      const waveDmg = calcSkillDmg();
      this.effects.push({ kind: 'barrier_wave', timer: 0, duration: 0.55, color: '#FBBF24' });
      for (const e of [...this.enemies]) {
        if (e.y > 0) {
          applyEnemyStunSafe(e, 0.9);
          applyTierDamageToEnemy(e, waveDmg, e.lane);
        }
      }
      this.spawnFloatingText(WORLD_W / 2, BASTION_Y - 28, 'НЕСОКРУШИМОСТЬ!', '#FDE047', 1.2);
    } else if (skillId === 'twin_barrel') {
      soundEngine.buffCharge();
      this.twinBarrelTimer = dur;
      grantMicroShieldAndOd();
      this.spawnFloatingText(this.heroX, HERO_Y - 36, 'ДВОЙНОЙ СТВОЛ!', '#FB7185', 1.12);
    } else if (skillId === 'headhunter') {
      soundEngine.markLock();
      this.headhunterTimer = dur;
      grantMicroShieldAndOd();
      this.spawnFloatingText(this.heroX, HERO_Y - 36, 'ОХОТНИК ЗА ГОЛОВАМИ!', '#FDE047', 1.12);
    } else if (skillId === 'chain_resonance') {
      soundEngine.interceptShot();
      this.chainResonanceTimer = dur;
      grantMicroShieldAndOd();
      this.spawnFloatingText(this.heroX, HERO_Y - 36, 'ЦЕПНОЙ РЕЗОНАНС!', '#38BDF8', 1.12);
    } else if (skillId === 'instant_intercept') {
      soundEngine.interceptShot();
      this.interceptCooldown = 0;
      this.interceptActiveTimer = 2.5;
      this.instantInterceptTimer = dur;
      grantMicroShieldAndOd();
      const burstDmg = calcSkillDmg();
      const target = [...this.enemies].filter((e) => e.y > 10).sort((a, b) => b.y - a.y)[0];
      if (target) {
        this.effects.push({
          kind: 'intercept_beam',
          timer: 0,
          duration: 0.28,
          x: this.heroX,
          y: HERO_Y - 12,
          x2: target.x,
          y2: target.y,
          color: '#2DD4BF',
        });
        applyTierDamageToEnemy(target, burstDmg, target.lane);
      }
      this.spawnFloatingText(this.heroX, HERO_Y - 36, 'МГНОВЕННЫЙ ПЕРЕХВАТ!', '#2DD4BF', 1.14);
    } else if (skillId === 'reactor_overdrive') {
      soundEngine.skillCoreOvercharge();
      this.reactorOverdriveTimer = dur;
      grantMicroShieldAndOd();
      for (const eq of this.equippedSkills) {
        if (eq !== skillId) {
          this.skillCooldowns[eq] = Math.max(0, (this.skillCooldowns[eq] ?? 0) - profile.cdRefundSec * eff);
        }
      }
      const pulseDmg = calcSkillDmg();
      this.effects.push({
        kind: 'nova_ring',
        timer: 0,
        duration: 0.45,
        x: this.heroX,
        y: HERO_Y - 20,
        radius: 200,
        color: '#FACC15',
      });
      for (const e of [...this.enemies]) {
        if (e.y > 0) applyTierDamageToEnemy(e, pulseDmg, e.lane);
      }
      this.spawnFloatingText(this.heroX, HERO_Y - 36, 'ПЕРЕГРУЗКА РЕАКТОРА!', '#FACC15', 1.15);
    } else if (skillId === 'vulnerability_mark') {
      soundEngine.markLock();
      const dmg = calcSkillDmg();
      grantMicroShieldAndOd();
      for (const e of [...this.enemies]) {
        if (e.isBoss || e.lane === this.activeLane) {
          applyTierDamageToEnemy(e, dmg, e.lane);
        }
      }
      this.spawnFloatingText(
        this.getLaneCenters()[this.activeLane],
        260,
        `МЕТКА УЯЗВИМОСТИ +${Math.round(profile.vulnDebuffBonus * eff * 100)}%`,
        '#F472B6',
        1.12
      );
    } else if (skillId === 'swarm_hack') {
      soundEngine.empBlast();
      const maxTargets = Math.min(5, 2 + Math.floor((lv - 1) / 2) + (lv >= 3 ? 1 : 0));
      const targets = this.enemies.filter((e) => !e.isBoss && e.y > 10).slice(0, maxTargets);
      const hackDmg = calcSkillDmg();
      grantMicroShieldAndOd();
      for (const t of targets) {
        applyEnemyStunSafe(t, Math.min(3.5, dur * 0.65 * ctrlMult));
        this.grantCombatGold(10);
        this.effects.push({
          kind: 'sapper_blast',
          timer: 0,
          duration: 0.38,
          x: t.x,
          y: t.y,
          color: '#C084FC',
        });
        this.spawnBurst(t.x, t.y, '#A78BFA', 10);
        for (const other of [...this.enemies]) {
          if (Math.hypot(other.x - t.x, other.y - t.y) < 120 * aoeRadiusMult) {
            applyTierDamageToEnemy(other, hackDmg, other.lane);
          }
        }
      }
      this.spawnFloatingText(WORLD_W / 2, 280, `ВЗЛОМ РОЯ (${targets.length})!`, '#C4B5FD', 1.12);
    } else if (skillId === 'gold_impulse') {
      soundEngine.goldBurst();
      const bonus = this.grantCombatGold(50 * eff);
      this.goldImpulseTimer = dur;
      grantMicroShieldAndOd();
      const dmg = calcSkillDmg();
      for (const e of [...this.enemies]) {
        if (e.y > 0) {
          if (!e.isBoss) e.y = Math.max(40, e.y - (e.miniBoss ? 22 : 48));
          applyTierDamageToEnemy(e, dmg, e.lane);
        }
      }
      this.spawnFloatingText(WORLD_W / 2, HERO_Y - 40, `+${bonus} ЗОЛОТА · ×2!`, '#FDE047', 1.18);
    } else if (skillId === 'crystal_detonation') {
      soundEngine.crystalShatter();
      this.triggerShake(8);
      grantMicroShieldAndOd();
      const blastDmg = calcSkillDmg();
      if (this.fieldObjects.length > 0) {
        for (const fo of [...this.fieldObjects]) {
          const fx = fo.x;
          const fy = fo.y;
          this.damageFieldObject(fo, fo.maxHp + 100);
          this.effects.push({
            kind: 'sapper_blast',
            timer: 0,
            duration: 0.42,
            x: fx,
            y: fy,
            color: '#22D3EE',
          });
          for (const e of [...this.enemies]) {
            if (Math.hypot(e.x - fx, e.y - fy) < 165 * aoeRadiusMult) {
              applyTierDamageToEnemy(e, blastDmg, e.lane);
            }
          }
        }
      } else {
        // Резервный квантовый подрыв в центре поля, если объектов сейчас нет
        this.effects.push({
          kind: 'sapper_blast',
          timer: 0,
          duration: 0.48,
          x: WORLD_W / 2,
          y: 280,
          color: '#22D3EE',
        });
        for (const e of [...this.enemies]) {
          if (e.y > 0) applyTierDamageToEnemy(e, Math.round(blastDmg * 0.9), e.lane);
        }
      }
      this.spawnFloatingText(WORLD_W / 2, 290, 'ДЕТОНАЦИЯ КРИСТАЛЛОВ!', '#67E8F9', 1.15);
    } else if (skillId === 'acid_field') {
      soundEngine.acidSizzle();
      grantMicroShieldAndOd();
      const initDmg = calcSkillDmg();
      const tickDmg = Math.max(
        6,
        Math.round((profile.sustainedDamageBase / 12 + this.tacticalDamageLv * 3.5) * powerMult * eff)
      );
      const centers = this.getLaneCenters();
      for (const lane of this.getAllLanes()) {
        this.upsertAcidPool(lane, centers[lane], 340, Math.round(175 * aoeRadiusMult), dur, tickDmg, false);
      }
      for (const e of [...this.enemies]) {
        if (e.y > 0) {
          e.acidMeltTimer = Math.max(e.acidMeltTimer, dur);
          applyTierDamageToEnemy(e, initDmg, e.lane);
        }
      }
      this.spawnFloatingText(WORLD_W / 2, 320, 'КИСЛОТНОЕ ПОЛЕ!', '#84CC16', 1.15);
    } else if (skillId === 'quantum_singularity') {
      soundEngine.quantumRift();
      this.triggerShake(11);
      grantMicroShieldAndOd();
      const centerX = WORLD_W / 2;
      const centerY = 270;
      const pullLane: LaneIndex = this.laneCount === 4 ? (this.activeLane <= 1 ? 1 : 2) : 1;
      this.effects.push({
        kind: 'gravity_well',
        timer: 0,
        duration: 0.95,
        x: centerX,
        y: centerY,
        color: '#E879F9',
      });
      this.effects.push({
        kind: 'nova_ring',
        timer: 0,
        duration: 0.6,
        x: centerX,
        y: centerY,
        radius: Math.round(175 * aoeRadiusMult),
        color: '#C084FC',
      });
      const collapseDmg = calcSkillDmg();
      for (const e of [...this.enemies]) {
        if (e.y < 10) continue;
        if (!e.isBoss) {
          e.lane = pullLane;
          e.x = centerX;
          e.y = Math.max(60, e.y + (centerY - e.y) * 0.62);
          applyEnemyStunSafe(e, Math.min(2.6, dur * 0.48 * ctrlMult));
        } else {
          if (e.telegraphTimer > 0 && e.bossCastInterruptible) {
            e.telegraphLanes = [];
            e.telegraphTimer = 0;
            e.bossCastLabel = null;
          }
          applyEnemyStunSafe(e, dur * 0.45 * ctrlMult);
        }
        applyTierDamageToEnemy(e, collapseDmg, pullLane, 1.0);
      }
      this.spawnBurst(centerX, centerY, '#E879F9', 26);
      this.spawnFloatingText(centerX, centerY - 26, 'СИНГУЛЯРНОСТЬ РАЗЛОМА!', '#F0ABFC', 1.22);
    } else if (skillId === 'chrono_inversion') {
      soundEngine.chronoStop();
      this.triggerShake(8);
      const freezeDur = Math.min(3.8, dur * ctrlMult);
      const rewindDist = Math.round(115 * eff);
      this.stasisTimer = Math.max(this.stasisTimer, freezeDur);
      this.enemyBolts = [];
      let hpHeal = 0;
      if (this.mission.dailyRift?.primaryId !== 'glass_cannon') {
        hpHeal = Math.round(this.bastionMaxHp * profile.healPct * eff);
        const shieldHeal = Math.round(this.bastionMaxHp * profile.shieldPct * eff);
        this.bastionHp = Math.min(this.bastionMaxHp, this.bastionHp + hpHeal);
        this.bastionShield = Math.min(this.bastionMaxShield + shieldHeal, this.bastionShield + shieldHeal);
        this.bastionShieldTimer = Math.max(this.bastionShieldTimer, 10);
      }
      grantMicroShieldAndOd();
      const dmg = calcSkillDmg();
      for (const e of [...this.enemies]) {
        if (e.y > 0) {
          if (!e.isBoss) {
            e.y = Math.max(36, e.y - (e.miniBoss ? rewindDist * 0.45 : rewindDist));
            applyEnemyStunSafe(e, freezeDur * 0.65, freezeDur);
          } else {
            applyEnemyStunSafe(e, freezeDur, freezeDur);
          }
          applyTierDamageToEnemy(e, dmg, e.lane);
          this.spawnBurst(e.x, e.y, '#38BDF8', 5);
        }
      }
      const refundSec = Math.min(6.0, profile.cdRefundSec * eff);
      for (const eq of this.equippedSkills) {
        if (eq !== skillId) {
          this.skillCooldowns[eq] = Math.max(0, (this.skillCooldowns[eq] ?? 0) - refundSec);
        }
      }
      this.spawnFloatingText(WORLD_W / 2, 240, `ХРОНО-ИНВЕРСИЯ +${hpHeal} ОЗ!`, '#7DD3FC', 1.24);
    } else if (skillId === 'photon_cataclysm') {
      soundEngine.skillOrbitalBeam(true);
      this.triggerShake(13);
      grantMicroShieldAndOd();
      const laneDmg = calcSkillDmg();
      const centers = this.getLaneCenters();
      for (const lane of this.getAllLanes()) {
        this.effects.push({
          kind: 'orbital_beam',
          timer: 0,
          duration: 0.72,
          lane,
          color: '#FDE047',
        });
        this.spawnBurst(centers[lane], 280, '#FDE047', 12);
      }
      for (const e of [...this.enemies]) {
        if (e.y > -10) {
          if (e.isBoss) {
            for (const mod of e.bossModules) {
              if (!mod.destroyed) {
                this.damageBossModule(e, mod, Math.round(laneDmg * 0.85), true, false);
              }
            }
          }
          applyTierDamageToEnemy(e, laneDmg, e.lane, 1.0);
        }
      }
      this.spawnFloatingText(WORLD_W / 2, 250, 'ФОТОННЫЙ КАТАКЛИЗМ!', '#FEF08A', 1.25);
    } else if (skillId === 'aegis_protocol') {
      soundEngine.shieldDeploy(true);
      const cappedDur = Math.min(4.8, dur);
      this.aegisProtocolTimer = Math.max(this.aegisProtocolTimer, cappedDur);
      this.aegisBoltTimer = 0.25;
      this.indestructibilityTimer = Math.max(this.indestructibilityTimer, cappedDur);
      let heal = 0;
      if (this.mission.dailyRift?.primaryId !== 'glass_cannon') {
        heal = Math.round(this.bastionMaxHp * profile.healPct * eff);
        this.bastionHp = Math.min(this.bastionMaxHp, this.bastionHp + heal);
        const shieldRefill = Math.round(this.bastionMaxHp * profile.shieldPct * eff);
        this.bastionShield = Math.min(this.bastionMaxShield + shieldRefill, this.bastionShield + shieldRefill);
        this.bastionShieldTimer = 14;
      }
      grantMicroShieldAndOd();
      const initDmg = calcSkillDmg();
      for (const e of [...this.enemies]) {
        if (e.y > 0) applyTierDamageToEnemy(e, initDmg, e.lane, 1.0);
      }
      this.effects.push({ kind: 'barrier_wave', timer: 0, duration: 0.65, color: '#2DD4BF' });
      this.spawnFloatingText(WORLD_W / 2, BASTION_Y - 30, `ПРОТОКОЛ «ЭГИДА» +${heal} ОЗ`, '#5EEAD4', 1.2);
    } else if (skillId === 'omega_resonance') {
      soundEngine.overdriveActivate();
      this.triggerShake(10);
      this.overdriveActiveTimer = Math.max(this.overdriveActiveTimer, dur);
      this.overdriveMaxTimer = Math.max(this.overdriveMaxTimer, dur);
      this.twinBarrelTimer = Math.max(this.twinBarrelTimer, dur);
      this.instantInterceptTimer = Math.max(this.instantInterceptTimer, dur);
      this.interceptCooldown = 0;
      grantMicroShieldAndOd();
      for (const eq of this.equippedSkills) {
        if (eq !== skillId) {
          this.skillCooldowns[eq] = Math.max(0, (this.skillCooldowns[eq] ?? 0) - profile.cdRefundSec * eff);
        }
      }
      const shockDmg = calcSkillDmg();
      this.effects.push({
        kind: 'nova_ring',
        timer: 0,
        duration: 0.55,
        x: this.heroX,
        y: HERO_Y - 24,
        radius: 220,
        color: '#FDE047',
      });
      for (const e of [...this.enemies]) {
        if (e.y > 0) applyTierDamageToEnemy(e, shockDmg, e.lane, 1.0, true);
      }
      this.spawnFloatingText(this.heroX, HERO_Y - 44, 'РЕЗОНАНС ОМЕГИ!', '#FDE047', 1.26);
    }

    this.emitHud();
  }

  applyRogueliteUpgrade(upgradeId: string) {
    if (!this.awaitingUpgrade) return;
    soundEngine.upgradePick();
    this.upgradeStacks[upgradeId] = (this.upgradeStacks[upgradeId] || 0) + 1;

    if (upgradeId === 'turret') {
      const preferredOrder: LaneIndex[] = [];
      for (let offset = 0; offset < this.laneCount; offset++) {
        preferredOrder.push(((this.activeLane + offset) % this.laneCount) as LaneIndex);
      }
      const freeLane = preferredOrder.find((l) => !this.turretLanes.includes(l));
      if (freeLane !== undefined) {
        this.turretLanes.push(freeLane);
        this.turretTimers.push(0.2);
        this.turretStunTimers.push(0);
      }
    }

    this.awaitingUpgrade = false;
    if (this.blitzMidWaveUpgradePending) {
      this.blitzMidWaveUpgradePending = false;
      this.syncMusic();
      this.emitHud();
      return;
    }
    this.startWave(this.currentWaveIdx + 1);
    this.emitHud();
  }

  private startWave(index: number) {
    this.currentWaveIdx = index;
    this.waveElapsed = 0;
    this.spawnQueue = [];
    this.fieldSpawnQueue = [];

    if (this.mission.isEndless && index + 1 >= 51 && this.laneCount === 3) {
      this.expandToFourLanes('Разлом расширился! Активна 4-я линия');
    } else if (this.mission.isDeepRaid && index >= 3 && this.laneCount === 3) {
      this.expandToFourLanes('Внимание: Широкий фронт (4 линии)');
    }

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

      this.callbacks.onTacticalNotification?.({
        tone: generated.isBossWave ? 'crimson' : 'crimson',
        icon: 'wave',
        text: generated.isBossWave
          ? `Волна ${waveNumber} · Выход Флагмана!`
          : `Волна ${waveNumber} · ${generated.archetypeName}`,
        durationMs: 2200,
        priority: generated.isBossWave ? 4 : 3,
      });
      if (generated.isBossWave) {
        this.callbacks.onCinematicAlert?.({
          title: `ВОЛНА ${waveNumber} · ФЛАГМАН`,
          subtitle: generated.archetypeName,
          tone: 'crimson',
          durationMs: 1450,
        });
      }
    } else {
      if (!waveCfg) return;
      const isMiniBossFinalWave = Boolean(
        this.mission.miniBoss && !this.miniBossSpawned && index === this.mission.waves.length - 1
      );
      if (index >= 1) {
        const threatPct = Math.round(index * 16);
        this.callbacks.onTacticalNotification?.({
          tone: isMiniBossFinalWave ? 'violet' : 'crimson',
          icon: 'wave',
          text:
            isMiniBossFinalWave && this.mission.miniBoss
              ? `Волна ${index + 1}/${totalWaves} · Мини-босс: ${this.mission.miniBoss.name}`
              : totalWaves !== null
                ? `Волна ${index + 1}/${totalWaves} · Угроза +${threatPct}%`
                : `Волна ${index + 1} · Угроза +${threatPct}%`,
          durationMs: 2200,
          priority: isMiniBossFinalWave ? 4 : 3,
        });
      }
      if (isMiniBossFinalWave && this.mission.miniBoss) {
        this.miniBossSpawned = true;
        this.spawnMiniBoss(this.mission.miniBoss);
        this.callbacks.onCinematicAlert?.({
          title: 'ВЫХОДИТ МИНИ-БОСС',
          subtitle: this.mission.miniBoss.name,
          tone: 'violet',
          durationMs: 1450,
        });
        this.callbacks.onIskraMessage(
          `${this.mission.miniBoss.name} (${this.mission.miniBoss.archetypeLabel}) · ${formatMiniBossAbilitiesSummary(this.mission.miniBoss.abilities)}`,
          'alert',
          2800,
          'iskra'
        );
      }
    }

    if (!waveCfg) return;

    if (waveCfg.iskraHint) {
      this.callbacks.onIskraMessage(
        waveCfg.iskraHint,
        this.mission.isEndless && isFinaleAssault ? 'alert' : 'calm',
        2800,
        'iskra'
      );
    }

    const hasBossInWave = waveCfg.spawns.some((s) => s.type.startsWith('boss_'));
    const isCampaignBossMission =
      this.mission.objectiveType === 'defeat_boss' &&
      !this.mission.isEndless &&
      !this.mission.isDeepRaid;

    // Pre-boss regroup heal: restore +20% of Bastion max HP right as the Boss wave begins
    if (isCampaignBossMission && hasBossInWave && index > 0 && this.bastionHp > 0) {
      const regroupHeal = Math.max(
        1,
        Math.round(this.bastionMaxHp * FOUR_LANE_BALANCE.preBossRegroupHealPct)
      );
      this.bastionHp = Math.min(this.bastionMaxHp, this.bastionHp + regroupHeal);
      soundEngine.medicHeal();
      this.effects.push({
        kind: 'heal_ring',
        timer: 0,
        duration: 0.65,
        x: WORLD_W / 2,
        y: BASTION_Y - 12,
        color: '#34D399',
      });
      this.callbacks.onTacticalNotification?.({
        tone: 'gold',
        icon: 'bonus',
        text: 'Перегруппировка · +20% ОЗ Бастиона · Выход Босса',
        durationMs: 2400,
        priority: 4,
      });
      this.emitHud();
    }

    // Keep campaign boss missions strictly faithful to their 2 short warm-up waves (~25-35 enemies total).
    // Regular campaign missions are already calibrated in campaign.ts (16-26 on 3L, 18-28 on 4L)
    // and split into 3-4 sequential echelons over 12.2-16.0s of active spawning.
    this.densityHoldElapsed = 0;
    const isRegularCampaignWave =
      !isCampaignBossMission &&
      !hasBossInWave &&
      !this.mission.isEndless &&
      !this.mission.isDeepRaid &&
      !this.isBaseSiege;

    const regularUnits: Array<{
      baseTime: number;
      type: EnemyType;
      lane: LaneIndex;
      elite: boolean;
    }> = [];
    const bossUnits: Array<{
      time: number;
      type: EnemyType;
      lane: LaneIndex;
      elite: boolean;
    }> = [];

    const laneSpawnIntervalMult =
      this.laneCount === 4 ? FOUR_LANE_BALANCE.spawnIntervalMult : 1.0;

    const countScale =
      isCampaignBossMission || isRegularCampaignWave
        ? 1.0
        : hasBossInWave
          ? 1.55
          : index >= 2 || this.mission.isEndless || this.mission.isDeepRaid
            ? 1.65
            : 1.58;

    for (const entry of waveCfg.spawns) {
      const initialDelay = entry.delay ?? 0.6;
      const isBossType = entry.type.startsWith('boss_');
      const effectiveLanes: LaneIndex[] | undefined = entry.lanes
        ? this.laneCount === 4 && !isBossType && !entry.lanes.includes(3)
          ? [...entry.lanes, 3]
          : entry.lanes
        : undefined;

      if (isBossType) {
        for (let i = 0; i < entry.count; i++) {
          const lane = effectiveLanes
            ? effectiveLanes[i % effectiveLanes.length]
            : (1 as LaneIndex);
          bossUnits.push({
            time: Math.max(1.4, initialDelay + i * entry.interval * intervalMult),
            type: entry.type,
            lane,
            elite: false,
          });
        }
        continue;
      }

      const expandedCount =
        isCampaignBossMission || isRegularCampaignWave
          ? Math.max(1, entry.count)
          : Math.max(entry.count + 1, Math.round(entry.count * countScale));
      const origSpan = Math.max(
        0.8,
        (entry.count - 1) * entry.interval * intervalMult * laneSpawnIntervalMult
      );
      for (let i = 0; i < expandedCount; i++) {
        const lane = effectiveLanes
          ? effectiveLanes[i % effectiveLanes.length]
          : this.randomLane();
        const promotedElite =
          Boolean(entry.elite) ||
          (!isCampaignBossMission && bonusEliteChance > 0 && Math.random() < bonusEliteChance);
        const relPos = expandedCount > 1 ? i / (expandedCount - 1) : 0;
        regularUnits.push({
          baseTime: initialDelay + relPos * origSpan,
          type: entry.type,
          lane,
          elite: promotedElite,
        });
      }
    }

    regularUnits.sort((a, b) => a.baseTime - b.baseTime);

    const totalRegular = regularUnits.length;
    if (this.isBlitzMission && totalRegular > 0) {
      // «Блиц-прорыв»: единая непрерывная быстрая волна с 3 скрытыми фазами темпа (0-30%, 30-75%, 75-100%)
      // и дозированным выходом тяжеловесов/сапёров (не чаще 1 на 8-10 мобов)
      const lightPool = regularUnits.filter((u) => !this.isBlitzHeavyOrSapper(u.type));
      const heavyPool = regularUnits.filter((u) => this.isBlitzHeavyOrSapper(u.type));

      const shuffleInPlace = <T,>(arr: T[]) => {
        for (let i = arr.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          const tmp = arr[i];
          arr[i] = arr[j];
          arr[j] = tmp;
        }
      };
      shuffleInPlace(lightPool);
      shuffleInPlace(heavyPool);

      const heavyGap =
        this.laneCount === 4
          ? BLITZ_BREAKTHROUGH_CONFIG.heavyMinGap
          : BLITZ_BREAKTHROUGH_CONFIG.heavyMinGap + 1;
      const orderedUnits: typeof regularUnits = [];
      let lightIdx = 0;
      let heavyIdx = 0;
      let sinceLastHeavy = 4; // Первые 5 мобов всегда лёгкие/средние для плавного разгона

      for (let slot = 0; slot < totalRegular; slot++) {
        const allowHeavy =
          slot >= 5 &&
          heavyIdx < heavyPool.length &&
          sinceLastHeavy >= heavyGap;
        if (allowHeavy) {
          orderedUnits.push(heavyPool[heavyIdx++]);
          sinceLastHeavy = 0;
        } else if (lightIdx < lightPool.length) {
          orderedUnits.push(lightPool[lightIdx++]);
          sinceLastHeavy += 1;
        } else if (heavyIdx < heavyPool.length) {
          orderedUnits.push(heavyPool[heavyIdx++]);
          sinceLastHeavy = 0;
        }
      }

      const sectorId = this.mission.sectorId;
      const blitzBoost = this.getCampaignRegularBoost();
      const baseInterval = Math.max(
        0.64,
        ((this.laneCount === 4 ? 0.88 : 0.98) - Math.min(0.14, sectorId * 0.0022)) *
          blitzBoost.spawnIntervalMult
      );
      let cursorTime = 0.55;
      let prevLane: LaneIndex = -1 as LaneIndex;

      for (let i = 0; i < orderedUnits.length; i++) {
        const u = orderedUnits[i];
        const ratio = i / Math.max(1, orderedUnits.length);

        // Стараемся не дублировать одну и ту же линию подряд при парных сбросах
        let spawnLane = u.lane;
        if (spawnLane === prevLane && Math.random() < 0.72) {
          const others = this.getAllLanes().filter((l) => l !== prevLane);
          spawnLane = others[Math.floor(Math.random() * others.length)];
        }
        prevLane = spawnLane;

        this.spawnQueue.push({
          time: Number(cursorTime.toFixed(2)),
          type: u.type,
          lane: spawnLane,
          elite: u.elite,
        });

        let stepMult = 1.0; // Фаза 1: Разгон (0–30%)
        if (ratio >= BLITZ_BREAKTHROUGH_CONFIG.phase3Ratio) {
          // Фаза 3: Финальный шквал (75–100%)
          stepMult = i % 4 === 2 ? 0.24 : 0.68;
        } else if (ratio >= BLITZ_BREAKTHROUGH_CONFIG.phase2Ratio) {
          // Фаза 2: Давление (30–75%)
          stepMult = i % 5 === 3 ? 0.28 : 0.82;
        }

        const jitter = (Math.random() - 0.5) * 0.08;
        cursorTime += Math.max(0.18, baseInterval * stepMult + jitter);
      }

      this.blitzTotalEnemies = this.spawnQueue.length;
      const waveSpan = Math.max(24, cursorTime);

      const blitzFieldKinds: FieldObjectKind[] = [];
      for (let i = 0; i < (waveCfg.crystals ?? 0); i++) blitzFieldKinds.push('crystal');
      for (let i = 0; i < (waveCfg.empCells ?? 0); i++) blitzFieldKinds.push('emp_cell');
      for (let i = 0; i < (waveCfg.repairPods ?? 0); i++) blitzFieldKinds.push('repair_pod');
      if (waveCfg.fieldItems) {
        for (const [k, cnt] of Object.entries(waveCfg.fieldItems) as [FieldObjectKind, number][]) {
          for (let i = 0; i < (cnt || 0); i++) blitzFieldKinds.push(k);
        }
      }
      const radarLvBlitz = this.progress.base?.buildings.radar_array || 0;
      if (radarLvBlitz > 0 && Math.random() < radarLvBlitz * 0.04 + 0.12) {
        const rarePool: FieldObjectKind[] = [
          'data_capsule',
          'overclock_beacon',
          'cooldown_reset',
          'gold_safe',
          'emp_mine',
        ];
        blitzFieldKinds.push(rarePool[Math.floor(Math.random() * rarePool.length)]);
      }
      if (blitzFieldKinds.length > 0) {
        const usableSpan = Math.max(12, waveSpan - 8);
        const step = usableSpan / (blitzFieldKinds.length + 1);
        for (let i = 0; i < blitzFieldKinds.length; i++) {
          this.fieldSpawnQueue.push({
            time: Number((4.0 + step * (i + 1)).toFixed(2)),
            kind: blitzFieldKinds[i],
          });
        }
      }
      this.spawnQueue.sort((a, b) => a.time - b.time);
      this.enforceFourLaneEdgeSpacing();
      this.fieldSpawnQueue.sort((a, b) => a.time - b.time);
      return;
    }

    if (totalRegular > 0) {
      let echelonCount: number;
      let echelonGap: number;
      let startTime: number;
      let desiredSpawnSpan: number;
      let minIntra: number;
      let maxIntra: number;

      if (isRegularCampaignWave) {
        // 3-4 sequential echelons with 2.8-3.8s gaps across 12.2-16.0s of active spawning
        echelonCount =
          totalRegular >= 20 || index >= 1
            ? REGULAR_WAVE_PACING.maxEchelons
            : REGULAR_WAVE_PACING.minEchelons;
        const rawGap =
          this.laneCount === 4
            ? 3.35 + (index % 2) * 0.3
            : 2.95 + (index % 2) * 0.25;
        const regBoost = this.getCampaignRegularBoost();
        echelonGap =
          Math.max(
            REGULAR_WAVE_PACING.minEchelonGapSec,
            Math.min(REGULAR_WAVE_PACING.maxEchelonGapSec, rawGap)
          ) * regBoost.spawnIntervalMult;
        startTime = 0.55;
        const rawSpan =
          12.6 + Math.min(2.2, index * 0.55) + (this.laneCount === 4 ? 1.05 : 0);
        desiredSpawnSpan =
          Math.max(
            REGULAR_WAVE_PACING.minActiveSpawnSpanSec,
            Math.min(REGULAR_WAVE_PACING.maxActiveSpawnSpanSec, rawSpan)
          ) * regBoost.spawnIntervalMult;
        minIntra = 0.20;
        maxIntra = 0.72 * regBoost.spawnIntervalMult;
        // Тактическое усиление финальной волны Ур. 1 (с 3-го сектора): 1–2 элитных врага
        if (
          regBoost.finalWaveElites > 0 &&
          index === this.mission.waves.length - 1 &&
          regularUnits.length > 0
        ) {
          let toPromote = regBoost.finalWaveElites;
          const preferredTypes = new Set<EnemyType>([
            'shieldbearer',
            'sniper',
            'phase_jumper',
            'juggernaut',
            'mortar',
          ]);
          for (let ui = regularUnits.length - 1; ui >= 0 && toPromote > 0; ui--) {
            if (!regularUnits[ui].elite && preferredTypes.has(regularUnits[ui].type)) {
              regularUnits[ui].elite = true;
              toPromote--;
            }
          }
          for (let ui = regularUnits.length - 1; ui >= 0 && toPromote > 0; ui--) {
            if (!regularUnits[ui].elite) {
              regularUnits[ui].elite = true;
              toPromote--;
            }
          }
        }
      } else {
        const isCampaignPreBossWave = isCampaignBossMission && !hasBossInWave;
        const preBossPaceMult = isCampaignPreBossWave
          ? PRE_BOSS_WAVE_CONFIG.preBossSpawnIntervalMult
          : 1.0;
        echelonCount = isCampaignPreBossWave
          ? totalRegular >= 20
            ? 4
            : 3
          : totalRegular >= 13
            ? 3
            : totalRegular >= 6
              ? 2
              : 1;
        const baseEchelonGap =
          echelonCount >= 4 ? 2.45 : echelonCount === 3 ? 2.85 : echelonCount === 2 ? 3.1 : 0;
        echelonGap = baseEchelonGap * (this.laneCount === 4 ? 1.15 : 1.0) * preBossPaceMult;
        startTime = hasBossInWave ? (isCampaignBossMission ? 4.2 : 0.75) : 0.55;
        // Target spawn span (+25% slower pacing on 4-lane maps for step-by-step lane switching; ×0.85 denser on pre-boss waves)
        desiredSpawnSpan = hasBossInWave
          ? Math.min(24, (isCampaignBossMission ? 15.0 : 13.5) + totalRegular * 0.45) * laneSpawnIntervalMult
          : Math.min(
              (isCampaignPreBossWave ? 17.5 : 18.5) * laneSpawnIntervalMult,
              Math.max(11.4, 11.2 + index * 0.95 + (this.mission.isEndless ? 1.2 : 0)) *
                laneSpawnIntervalMult
            ) * preBossPaceMult;
        minIntra = (isCampaignPreBossWave ? 0.24 : 0.34) * laneSpawnIntervalMult * preBossPaceMult;
        maxIntra = (isCampaignBossMission && hasBossInWave ? 3.8 : 0.92) * laneSpawnIntervalMult * preBossPaceMult;
      }

      const totalGaps = Math.max(0, echelonCount - 1) * echelonGap;
      const intraSteps = Math.max(1, totalRegular - echelonCount);
      const rawIntraInterval = (desiredSpawnSpan - startTime - totalGaps) / intraSteps;
      const intraInterval = Math.max(minIntra, Math.min(maxIntra, rawIntraInterval));

      let cursorTime = startTime;
      let unitIdx = 0;
      for (let eIdx = 0; eIdx < echelonCount; eIdx++) {
        const remainingUnits = totalRegular - unitIdx;
        const remainingEchelons = echelonCount - eIdx;
        const echelonSize = Math.ceil(remainingUnits / remainingEchelons);

        for (let k = 0; k < echelonSize && unitIdx < totalRegular; k++) {
          const u = regularUnits[unitIdx++];
          // Slight natural micro-jitter without losing lane spacing
          const jitter = k === 0 ? 0 : (Math.random() - 0.5) * Math.min(0.14, intraInterval * 0.25);
          this.spawnQueue.push({
            time: Math.max(startTime, cursorTime + jitter),
            type: u.type,
            lane: u.lane,
            elite: u.elite,
          });
          if (k < echelonSize - 1) {
            cursorTime += intraInterval;
          }
        }
        if (eIdx < echelonCount - 1) {
          cursorTime += echelonGap;
        }
      }
    }

    for (const b of bossUnits) {
      this.spawnQueue.push(b);
    }
    this.spawnQueue.sort((a, b) => a.time - b.time);
    this.enforceFourLaneEdgeSpacing();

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

  private getCampaignRegularBoost() {
    const isRegularCampaign =
      !this.mission.isEndless &&
      !this.mission.isDailyRift &&
      !this.mission.isDeepRaid &&
      !this.isBaseSiege &&
      this.mission.objectiveType !== 'defeat_boss' &&
      this.mission.objectiveType !== 'defeat_miniboss' &&
      !this.mission.miniBoss;
    return getCampaignRegularLevelBoost(
      this.mission.sectorId,
      this.mission.numberInSector,
      isRegularCampaign
    );
  }

  private isBlitzHeavyOrSapper(type: EnemyType): boolean {
    return (
      type === 'shieldbearer' ||
      type === 'juggernaut' ||
      type === 'sniper' ||
      type === 'sapper' ||
      type === 'carrier' ||
      type === 'breaker' ||
      type === 'commander' ||
      type === 'mortar' ||
      type === 'incubator' ||
      type === 'volatile' ||
      type === 'nexus_guard' ||
      type === 'brood_queen' ||
      type === 'rift_colossus' ||
      type === 'null_paladin' ||
      type === 'entropy_sentinel' ||
      type === 'cosmic_juggernaut' ||
      type === 'mirror' ||
      type === 'reflector' ||
      type === 'shield_proj' ||
      type === 'jammer'
    );
  }

  private triggerBlitzMidWaveUpgrade() {
    if (this.ended || this.awaitingUpgrade || this.hasTriggeredBossDefeat) return;
    const available = ROGUELITE_UPGRADES.filter(
      (u) => (this.upgradeStacks[u.id] || 0) < u.maxStacks
    );
    if (available.length === 0) return;
    const offer = [...available].sort(() => Math.random() - 0.5).slice(0, 3);
    if (offer.length === 0) return;
    this.blitzMidWaveUpgradePending = true;
    this.awaitingUpgrade = true;
    this.syncMusic();
    this.callbacks.onRogueliteOffer(offer);
  }

  private isFastOrSapperEnemy(type: EnemyType): boolean {
    return (
      type === 'scout' ||
      type === 'sapper' ||
      type === 'phase_jumper' ||
      type === 'stealth' ||
      type === 'berserker' ||
      type === 'warper' ||
      type === 'parasite' ||
      type === 'rammer' ||
      type === 'volatile' ||
      type === 'quantum_wraith' ||
      type === 'astral_lancer'
    );
  }

  /**
   * На 4-линейных картах запрещает одновременный спавн быстрых врагов / Сапёров
   * на крайних линиях (1-я [0] и 4-я [3]): гарантирует паузу минимум 2.0 сек.
   */
  private enforceFourLaneEdgeSpacing() {
    if (this.laneCount !== 4 || this.spawnQueue.length < 2) return;
    const minGap = FOUR_LANE_BALANCE.edgeFastSpawnMinGapSec;
    for (let pass = 0; pass < 3; pass++) {
      let changed = false;
      let lastLane0 = -999;
      let lastLane3 = -999;
      for (const item of this.spawnQueue) {
        if (item.type.startsWith('boss_') || !this.isFastOrSapperEnemy(item.type)) continue;
        if (item.lane === 0) {
          if (item.time - lastLane3 < minGap) {
            item.time = Number((lastLane3 + minGap + 0.05).toFixed(2));
            changed = true;
          }
          lastLane0 = Math.max(lastLane0, item.time);
        } else if (item.lane === 3) {
          if (item.time - lastLane0 < minGap) {
            item.time = Number((lastLane0 + minGap + 0.05).toFixed(2));
            changed = true;
          }
          lastLane3 = Math.max(lastLane3, item.time);
        }
      }
      if (!changed) break;
      this.spawnQueue.sort((a, b) => a.time - b.time);
    }
  }

  private spawnEnemy(
    type: EnemyType,
    lane: LaneIndex,
    elite: boolean,
    options?: {
      fromBossSummon?: boolean;
      fromBlitzWave?: boolean;
      hpMult?: number;
      suppressDuplication?: boolean;
    }
  ) {
    if (this.hasTriggeredBossDefeat || this.ended) return;
    this.discoveredInMatch.add(type);
    const waveIdx = this.currentWaveIdx;
    const isEndless = Boolean(this.mission.isEndless);
    const endlessScaling = isEndless ? getEndlessScaling(waveIdx + 1) : null;
    const waveHpScale = endlessScaling ? endlessScaling.hpMult : 1 + waveIdx * 0.16;
    const waveSpeedScale = endlessScaling ? endlessScaling.speedMult : 1 + waveIdx * 0.035;
    const waveDmgScale = endlessScaling ? endlessScaling.dmgMult : 1 + waveIdx * 0.08;
    const sectorId = this.mission.sectorId;
    const regBoost = this.getCampaignRegularBoost();
    const hpSectorScale = isEndless
      ? 1.0
      : this.isBaseSiege
        ? 1 + (this.siegeLevel - 1) * 0.28
        : getCampaignEnemyHpScale(sectorId, this.mission.numberInSector) * regBoost.hpMult;
    const dmgScale = isEndless
      ? 1.0
      : this.isBaseSiege
        ? 1 + (this.siegeLevel - 1) * 0.16
        : getCampaignEnemyDmgScale(sectorId, this.mission.numberInSector) * regBoost.dmgMult;
    const speedSectorOffset = isEndless ? 0 : Math.min(10, sectorId - 1);
    const hpBaseBoost = 1.0;
    const campaignBossHpMult = getCampaignBossHpMult(sectorId);
    const bossHpScale = isEndless
      ? Math.pow(1.5, getEndlessCycleNumber(waveIdx + 1) - 1) *
        (0.95 + Math.min(0.65, waveIdx * 0.012)) *
        2.25
      : hpBaseBoost * campaignBossHpMult;
    const speedBaseBoost = 1.035;
    const eliteMult = elite ? 1.38 : 1;

    let hp = 36;
    let speed = 64;
    let radius = 16;
    let damage = 12;
    let goldValue = 11;
    let isBoss =
      type.startsWith('boss_') ||
      (this.mission.objectiveType === 'defeat_boss' &&
        Boolean(this.mission.bossType) &&
        type === this.mission.bossType);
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
      specialCooldown = 1.4;
    } else if (type === 'sniper') {
      hp = Math.round(64 * hpBaseBoost * hpSectorScale * waveHpScale * eliteMult);
      speed = (46 + speedSectorOffset * 2.2) * speedBaseBoost * waveSpeedScale;
      radius = 16;
      damage = Math.round(24 * dmgScale * waveDmgScale);
      goldValue = elite ? 16 : 12;
      specialCooldown = 1.92;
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
      specialCooldown = 1.6;
    } else if (type === 'leech') {
      hp = Math.round(84 * hpSectorScale * waveHpScale * eliteMult);
      speed = (42 + speedSectorOffset * 2.0) * speedBaseBoost * waveSpeedScale;
      radius = 17;
      damage = Math.round(12 * dmgScale * waveDmgScale);
      goldValue = elite ? 17 : 12;
      specialCooldown = 2.55;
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
      hp = Math.round(1400 * bossHpScale);
      speed = 26 * speedBaseBoost;
      radius = 34;
      damage = Math.round(26 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 55;
    } else if (type === 'boss_engineer') {
      isBoss = true;
      bossName = 'Инженер Разлома';
      hp = Math.round(2050 * bossHpScale);
      speed = 32 * speedBaseBoost;
      radius = 35;
      damage = Math.round(32 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 70;
    } else if (type === 'boss_core') {
      isBoss = true;
      bossName = 'Ядро Роя';
      hp = Math.round(2950 * bossHpScale);
      speed = 30 * speedBaseBoost;
      radius = 38;
      damage = Math.round(38 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 90;
    } else if (type === 'boss_cryo') {
      isBoss = true;
      bossName = 'Крио-Монолит';
      hp = Math.round(3950 * bossHpScale);
      speed = 28 * speedBaseBoost;
      radius = 37;
      damage = Math.round(42 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 110;
    } else if (type === 'boss_architect') {
      isBoss = true;
      bossName = 'Архитектор Роя';
      hp = Math.round(5100 * bossHpScale);
      speed = 34 * speedBaseBoost;
      radius = 40;
      damage = Math.round(46 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 135;
    } else if (type === 'boss_void') {
      isBoss = true;
      bossName = 'Владыка Разлома';
      hp = Math.round(6400 * bossHpScale);
      speed = 35 * speedBaseBoost;
      radius = 42;
      damage = Math.round(52 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 155;
    } else if (type === 'boss_helios') {
      isBoss = true;
      bossName = 'Гелиос-Титан';
      hp = Math.round(7800 * bossHpScale);
      speed = 32 * speedBaseBoost;
      radius = 42;
      damage = Math.round(56 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 170;
    } else if (type === 'boss_omega') {
      isBoss = true;
      bossName = 'Омега-Конструкт';
      hp = Math.round(8800 * bossHpScale);
      speed = 35 * speedBaseBoost;
      radius = 44;
      damage = Math.round(60 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 190;
    } else if (type === 'boss_vulcan') {
      isBoss = true;
      bossName = 'Вулкан-Титан';
      hp = Math.round(9900 * bossHpScale);
      speed = 32 * speedBaseBoost;
      radius = 44;
      damage = Math.round(64 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 220;
    } else if (type === 'boss_stormbird') {
      isBoss = true;
      bossName = 'Буревестник';
      hp = Math.round(11200 * bossHpScale);
      speed = 37 * speedBaseBoost;
      radius = 43;
      damage = Math.round(68 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 240;
    } else if (type === 'boss_matriarch') {
      isBoss = true;
      bossName = 'Призрачный Матриарх';
      hp = Math.round(12600 * bossHpScale);
      speed = 35 * speedBaseBoost;
      radius = 44;
      damage = Math.round(74 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 260;
    } else if (type === 'boss_corrosion_hydra') {
      isBoss = true;
      bossName = 'Гидра Коррозии';
      hp = Math.round(14200 * bossHpScale);
      speed = 34 * speedBaseBoost;
      radius = 45;
      damage = Math.round(78 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 280;
    } else if (type === 'boss_magnet_colossus') {
      isBoss = true;
      bossName = 'Магнитный Колосс';
      hp = Math.round(16000 * bossHpScale);
      speed = 34 * speedBaseBoost;
      radius = 46;
      damage = Math.round(84 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 300;
    } else if (type === 'boss_arsenal') {
      isBoss = true;
      bossName = 'Арсенал-0';
      hp = Math.round(18000 * bossHpScale);
      speed = 36 * speedBaseBoost;
      radius = 46;
      damage = Math.round(90 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 320;
    } else if (type === 'boss_chronos_x') {
      isBoss = true;
      bossName = 'Хронос';
      hp = Math.round(20400 * bossHpScale);
      speed = 39 * speedBaseBoost;
      radius = 46;
      damage = Math.round(96 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 350;
    } else if (type === 'boss_megaconveyor') {
      isBoss = true;
      bossName = 'Мега-Конвейер';
      hp = Math.round(23000 * bossHpScale);
      speed = 34 * speedBaseBoost;
      radius = 47;
      damage = Math.round(102 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 380;
    } else if (type === 'boss_stardevourer') {
      isBoss = true;
      bossName = 'Звёздный Пожиратель';
      hp = Math.round(26000 * bossHpScale);
      speed = 38 * speedBaseBoost;
      radius = 48;
      damage = Math.round(110 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 420;
    } else if (type === 'boss_nexus_abs') {
      isBoss = true;
      bossName = 'Абсолютный Нексус';
      hp = Math.round(30000 * bossHpScale);
      speed = 40 * speedBaseBoost;
      radius = 49;
      damage = Math.round(118 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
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
      specialCooldown = 2.85;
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
      specialCooldown = 2.85;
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
    } else if (type === 'astral_lancer') {
      hp = Math.round(175 * hpSectorScale * waveHpScale * eliteMult);
      speed = (70 + speedSectorOffset * 2.4) * speedBaseBoost * waveSpeedScale;
      radius = 17;
      damage = Math.round(28 * dmgScale * waveDmgScale);
      goldValue = elite ? 28 : 21;
      specialCooldown = 2.5;
    } else if (type === 'singularity_orb') {
      hp = Math.round(210 * hpSectorScale * waveHpScale * eliteMult);
      speed = (40 + speedSectorOffset * 1.8) * speedBaseBoost * waveSpeedScale;
      radius = 19;
      damage = Math.round(26 * dmgScale * waveDmgScale);
      goldValue = elite ? 32 : 24;
      specialCooldown = 2.55;
    } else if (type === 'entropy_sentinel') {
      hp = Math.round(315 * hpSectorScale * waveHpScale * eliteMult);
      speed = (33 + speedSectorOffset * 1.5) * speedBaseBoost * waveSpeedScale;
      radius = 22;
      damage = Math.round(34 * dmgScale * waveDmgScale);
      goldValue = elite ? 35 : 26;
    } else if (type === 'abyssal_leecher') {
      hp = Math.round(235 * hpSectorScale * waveHpScale * eliteMult);
      speed = (46 + speedSectorOffset * 2.0) * speedBaseBoost * waveSpeedScale;
      radius = 19;
      damage = Math.round(30 * dmgScale * waveDmgScale);
      goldValue = elite ? 34 : 25;
      specialCooldown = 2.4;
    } else if (type === 'cosmic_juggernaut') {
      hp = Math.round(415 * hpSectorScale * waveHpScale * eliteMult);
      speed = (25 + speedSectorOffset * 1.2) * speedBaseBoost * waveSpeedScale;
      radius = 25;
      damage = Math.round(42 * dmgScale * waveDmgScale);
      goldValue = elite ? 42 : 30;
      specialCooldown = 1.3;
    } else if (type === 'boss_abyss_warden') {
      isBoss = true;
      bossName = 'Страж Бездны';
      hp = Math.round(178000 * bossHpScale);
      speed = 40 * speedBaseBoost;
      radius = 52;
      damage = Math.round(350 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 2350;
    } else if (type === 'boss_astral_seraph') {
      isBoss = true;
      bossName = 'Астральный Серафим';
      hp = Math.round(192000 * bossHpScale);
      speed = 42 * speedBaseBoost;
      radius = 53;
      damage = Math.round(365 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 2500;
    } else if (type === 'boss_gravity_archon') {
      isBoss = true;
      bossName = 'Архонт Гравитации';
      hp = Math.round(206000 * bossHpScale);
      speed = 41 * speedBaseBoost;
      radius = 53;
      damage = Math.round(380 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 2650;
    } else if (type === 'boss_dark_forge_titan') {
      isBoss = true;
      bossName = 'Титан Тёмной Кузни';
      hp = Math.round(220000 * bossHpScale);
      speed = 39 * speedBaseBoost;
      radius = 54;
      damage = Math.round(398 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 2800;
    } else if (type === 'boss_prism_sovereign') {
      isBoss = true;
      bossName = 'Владыка Призмы';
      hp = Math.round(234000 * bossHpScale);
      speed = 42 * speedBaseBoost;
      radius = 54;
      damage = Math.round(415 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 2950;
    } else if (type === 'boss_pulsar_leviathan') {
      isBoss = true;
      bossName = 'Пульсарный Левиафан';
      hp = Math.round(248000 * bossHpScale);
      speed = 42 * speedBaseBoost;
      radius = 55;
      damage = Math.round(432 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 3150;
    } else if (type === 'boss_chrono_nemesis') {
      isBoss = true;
      bossName = 'Хроно-Немезида';
      hp = Math.round(265000 * bossHpScale);
      speed = 43 * speedBaseBoost;
      radius = 55;
      damage = Math.round(450 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 3350;
    } else if (type === 'boss_crimson_behemoth') {
      isBoss = true;
      bossName = 'Багровый Бегемот';
      hp = Math.round(282000 * bossHpScale);
      speed = 41 * speedBaseBoost;
      radius = 56;
      damage = Math.round(470 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 3550;
    } else if (type === 'boss_supernova_avatar') {
      isBoss = true;
      bossName = 'Аватар Сверхновой';
      hp = Math.round(300000 * bossHpScale);
      speed = 43 * speedBaseBoost;
      radius = 56;
      damage = Math.round(490 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 3800;
    } else if (type === 'boss_eternal_horizon') {
      isBoss = true;
      bossName = 'Вечный Горизонт';
      hp = Math.round(325000 * bossHpScale);
      speed = 44 * speedBaseBoost;
      radius = 58;
      damage = Math.round(520 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 4400;
    } else if (type === 'boss_astral_colossus') {
      isBoss = true;
      bossName = 'Астральный Колосс';
      hp = Math.round(350000 * bossHpScale);
      speed = 44 * speedBaseBoost;
      radius = 58;
      damage = Math.round(545 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 4800;
    } else if (type === 'boss_rift_overlord') {
      isBoss = true;
      bossName = 'Владыка Сердца Разлома';
      hp = Math.round(385000 * bossHpScale);
      speed = 45 * speedBaseBoost;
      radius = 60;
      damage = Math.round(580 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 5600;
    } else if (type === 'boss_prism') {
      isBoss = true;
      bossName = 'Призматический Архонт';
      hp = Math.round(14500 * bossHpScale);
      speed = 40 * speedBaseBoost;
      radius = 52;
      damage = Math.round(150 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 820;
    } else if (type === 'boss_singularity') {
      isBoss = true;
      bossName = 'Ядро Сингулярности';
      hp = Math.round(18500 * bossHpScale);
      speed = 38 * speedBaseBoost;
      radius = 54;
      damage = Math.round(175 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 980;
    } else if (type === 'boss_magnetar') {
      isBoss = true;
      bossName = 'Магнетар Разлома';
      hp = Math.round(22000 * bossHpScale);
      speed = 40 * speedBaseBoost;
      radius = 54;
      damage = Math.round(190 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 1120;
    } else if (type === 'boss_hydra') {
      isBoss = true;
      bossName = 'Гидра Роя';
      hp = Math.round(25500 * bossHpScale);
      speed = 41 * speedBaseBoost;
      radius = 54;
      damage = Math.round(205 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 1280;
    } else if (type === 'boss_crimson') {
      isBoss = true;
      bossName = 'Багровый Жнец';
      hp = Math.round(31000 * bossHpScale);
      speed = 43 * speedBaseBoost;
      radius = 55;
      damage = Math.round(225 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 1480;
    } else if (type === 'boss_chronos') {
      isBoss = true;
      bossName = 'Хронос-Хранитель';
      hp = Math.round(38000 * bossHpScale);
      speed = 43 * speedBaseBoost;
      radius = 55;
      damage = Math.round(245 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 1700;
    } else if (type === 'boss_eternity') {
      isBoss = true;
      bossName = 'Страж Вечности';
      hp = Math.round(48000 * bossHpScale);
      speed = 44 * speedBaseBoost;
      radius = 58;
      damage = Math.round(275 * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 2100;
    } else if (
      type === 'grav_drifter' ||
      type === 'corrosive_bomber' ||
      type === 'chrono_stalker' ||
      type === 'aegis_frigate' ||
      type === 'prism_interceptor' ||
      type === 'siege_breacher' ||
      type === 'ew_saboteur' ||
      type === 'reactor_kamikaze'
    ) {
      const baseHpMap: Record<string, number> = {
        grav_drifter: 145,
        corrosive_bomber: 215,
        chrono_stalker: 155,
        aegis_frigate: 235,
        prism_interceptor: 165,
        siege_breacher: 360,
        ew_saboteur: 150,
        reactor_kamikaze: 130,
      };
      const baseSpdMap: Record<string, number> = {
        grav_drifter: 64,
        corrosive_bomber: 38,
        chrono_stalker: 70,
        aegis_frigate: 36,
        prism_interceptor: 56,
        siege_breacher: 28,
        ew_saboteur: 58,
        reactor_kamikaze: 68,
      };
      hp = Math.round((baseHpMap[type] || 180) * hpSectorScale * waveHpScale * eliteMult);
      speed = ((baseSpdMap[type] || 48) + speedSectorOffset * 1.8) * speedBaseBoost * waveSpeedScale;
      radius = type === 'siege_breacher' ? 24 : type === 'corrosive_bomber' || type === 'aegis_frigate' ? 20 : 17;
      damage = Math.round((type === 'siege_breacher' ? 38 : type === 'reactor_kamikaze' ? 42 : 24) * dmgScale * waveDmgScale);
      goldValue = elite ? 32 : 24;
      specialCooldown = type === 'chrono_stalker' ? 4.0 : 3.2;
    } else if (isBoss) {
      const archive = getEnemyArchiveEntry(type);
      bossName = archive?.name || `Флагман Сектора ${sectorId}`;
      const baseBossHp = sectorId >= 61 ? getSectorMainBossBaseHp(sectorId) : 16000;
      hp = Math.round(baseBossHp * bossHpScale);
      speed = 42 * speedBaseBoost;
      radius = 54;
      damage = Math.round((160 + Math.max(0, sectorId - 60) * 3) * (isEndless ? Math.min(2.4, waveDmgScale) : 1));
      goldValue = 900 + Math.max(0, sectorId - 60) * 35;
    }

    const isOmegaBoss = isBoss && Boolean(this.mission.bossIsOmega);
    if (isOmegaBoss) {
      hp = Math.round(hp * 1.22);
      damage = Math.round(damage * 1.15);
      if (bossName && !bossName.includes('Омега')) {
        bossName = `${bossName} · Омега`;
      }
    }

    // Deep Raid Adaptive Scaling (calibrated to player profile from Act 3+ floor, Depth 1..10 + Risk Mutators)
    if (this.mission.isDeepRaid) {
      const depth = this.mission.deepRaidDepth || 1;
      const depthHpMult = 1 + (depth - 1) * 0.22;
      const depthDmgMult = 1 + (depth - 1) * 0.12;
      const profile = computePlayerCombatProfile(this.progress);
      // Adaptive scaling floor calibrated to Act 3 weapons & progression (~650 effective DPS)
      const raidScaledDps = Math.max(650, profile.effectiveDps);
      const muts = this.mission.deepRaidMutators || [];
      const isHeavyType =
        type === 'juggernaut' ||
        type === 'carrier' ||
        type === 'breaker' ||
        type === 'commander' ||
        type === 'nexus_guard' ||
        type === 'brood_queen' ||
        type === 'rift_colossus' ||
        type === 'null_paladin' ||
        type === 'entropy_sentinel' ||
        type === 'cosmic_juggernaut';

      if (isBoss) {
        const omegaMult = isOmegaBoss ? 1.22 : 1.0;
        hp = Math.max(2400, Math.round(raidScaledDps * 36 * depthHpMult * omegaMult));
        damage = Math.max(12, Math.round(profile.rawBastionMaxHp * 0.14 * depthDmgMult));
      } else {
        const roleMult = elite ? 1.55 : isHeavyType ? 1.45 : 1.0;
        const waveRamp = 1 + Math.min(0.32, this.currentWaveIdx * 0.08);
        hp = Math.max(40, Math.round(raidScaledDps * 1.15 * roleMult * waveRamp * depthHpMult));
        damage = Math.max(6, Math.round(profile.rawBastionMaxHp * (isHeavyType ? 0.11 : 0.08) * depthDmgMult));
      }
      if (muts.includes('iron_carapace')) hp = Math.round(hp * 1.35);
      if (muts.includes('swift_swarm')) speed *= 1.22;
      if (muts.includes('overclocked_foes')) damage = Math.round(damage * 1.35);
      if (this.mission.id === 'deep_raid_tutorial') {
        hp = Math.round(hp * 0.8);
        damage = Math.max(4, Math.round(damage * 0.65));
      }
    }

    if (!isBoss) {
      // Boost regular enemy HP (+18%) so enemies reach mid-field instead of melting at top edge
      hp = Math.round(hp * 1.18);
      // Внутриуровневая эскалация прочности на обычных уровнях Кампании (Ур. 1 и Ур. 2 Блиц-прорыв),
      // компенсирующая покупки тактических апгрейдов за золото к финалу уровня
      if (this.isBlitzMission && this.isCampaignMode() && this.blitzTotalEnemies > 0) {
        const blitzProgress = this.blitzSpawnedCount / Math.max(1, this.blitzTotalEnemies);
        const blitzHpRamp =
          blitzProgress >= 0.75 ? 1.25 : blitzProgress >= 0.4 ? 1.12 : 1.0;
        if (blitzHpRamp > 1.0) {
          hp = Math.round(hp * blitzHpRamp);
        }
      } else if (this.isRegularLevel1Campaign()) {
        const regularLv1RampTable = [1.0, 1.08, 1.17, 1.28, 1.38];
        const lv1Ramp =
          regularLv1RampTable[Math.min(regularLv1RampTable.length - 1, Math.max(0, waveIdx))] ?? 1.0;
        if (lv1Ramp > 1.0) {
          hp = Math.round(hp * lv1Ramp);
        }
      }
      if (
        this.sector.modifierType === 'act2_monolith_shadow' ||
        this.sector.modifierType === 'act2_swarm_bastion' ||
        this.sector.modifierType === 'act3_entropy_cascade' ||
        (this.sector.modifierType === 'act2_titan_forge' && (type === 'rammer' || type === 'nexus_guard' || type === 'brood_queen'))
      ) {
        hp = Math.round(hp * 1.15);
      }
      if (
        this.sector.modifierType === 'act3_beyond_horizon' ||
        this.sector.modifierType === 'act4_rift_heart'
      ) {
        hp = Math.round(hp * 1.12);
      }
      if (
        this.sector.modifierType === 'act4_dark_forge' ||
        this.sector.modifierType === 'act4_astral_monolith'
      ) {
        hp = Math.round(hp * 1.18);
      }
      if (
        this.sector.modifierType === 'act2_entropy_limit' ||
        this.sector.modifierType === 'act2_singularity_source' ||
        this.sector.modifierType === 'act3_entropy_cascade' ||
        this.sector.modifierType === 'act4_crimson_nebula' ||
        this.sector.modifierType === 'act4_eternal_nexus' ||
        this.sector.modifierType === 'act4_rift_heart'
      ) {
        damage = Math.round(damage * 1.12);
      }
      if (this.laneCount === 4) {
        // 4-lane step-by-step movement calibration: -20% extra HP (0.9 * 0.8 = 0.72), -25% damage, -10% speed
        hp = Math.max(10, Math.round(hp * FOUR_LANE_BALANCE.enemyHpMult));
        damage = Math.max(1, Math.round(damage * FOUR_LANE_BALANCE.enemyDmgMult));
        speed *= FOUR_LANE_BALANCE.enemySpeedMult;
      }
      if (options?.fromBossSummon) {
        // Boss-summoned minions have -35% HP so the player is not overwhelmed while dodging boss attacks
        hp = Math.max(8, Math.round(hp * FOUR_LANE_BALANCE.bossMinionHpMult));
        goldValue = Math.max(2, Math.floor(goldValue * 0.45));
      }
      if (this.laneCount === 4 && this.isFastOrSapperEnemy(type)) {
        if (lane === 0) this.lastEdgeFastSpawnTime0 = this.elapsedTime;
        else if (lane === 3) this.lastEdgeFastSpawnTime3 = this.elapsedTime;
      }
    }

    // Daily Rift Individual Adaptive Scaling & Modifiers (Target TTK + Safety Clamps)
    const rift = this.mission.dailyRift;
    let riftEnergyShield = 0;
    let riftMaxEnergyShield = 0;
    let riftPhantomEligible = false;
    if (rift && !isBoss) {
      const sc = rift.scaling;
      const isRangedType = type === 'sniper' || type === 'mortar';
      const isHeavyType =
        type === 'juggernaut' ||
        type === 'carrier' ||
        type === 'breaker' ||
        type === 'commander' ||
        type === 'nexus_guard' ||
        type === 'brood_queen' ||
        type === 'rift_colossus' ||
        type === 'null_paladin';
      const isLightType =
        type === 'scout' ||
        type === 'phase_jumper' ||
        type === 'stealth' ||
        type === 'warper' ||
        type === 'parasite';

      const roleHpMult = elite
        ? 1.0
        : isHeavyType
          ? 1.65
          : isRangedType
            ? 0.92
            : isLightType
              ? 0.84
              : 1.15;
      const waveRamp = 1 + Math.min(0.32, this.currentWaveIdx * 0.075);
      hp = Math.max(
        20,
        Math.round((elite ? sc.baseEliteHp : sc.baseMobHp * roleHpMult) * waveRamp)
      );
      damage = isRangedType
        ? sc.rangedBoltDamage
        : Math.max(4, Math.round(sc.contactMobDamage * (isHeavyType ? 1.2 : 1.0)));

      if (rift.primaryId === 'sniper_range') {
        hp = Math.round(hp * 1.35);
        if (isRangedType || type === 'juggernaut' || type === 'cosmic_juggernaut') {
          specialCooldown = Number((specialCooldown * 0.85).toFixed(2));
        }
      }
      if (rift.tacticalId === 'chain_detonation') {
        hp = Math.round(hp * 1.45);
      }
      let riftSpeedMult = 1.0;
      if (rift.primaryId === 'hyper_accel') {
        riftSpeedMult *= 1.55;
      } else if (rift.primaryId === 'adrenaline_sprint') {
        riftSpeedMult *= 1.15;
      }
      // Hard speed multiplier clamp (<= x1.65)
      speed *= Math.min(1.65, riftSpeedMult);
      const speedCap = isHeavyType ? sc.maxHeavySpeed : sc.maxEnemySpeed;
      speed = Math.min(speedCap, Math.max(18, speed));

      if (rift.tacticalId === 'swarm_shields') {
        riftMaxEnergyShield = Math.max(8, Math.round(hp * 0.35));
        riftEnergyShield = riftMaxEnergyShield;
      }
      if (rift.tacticalId === 'phantom_vanguard') {
        this.dailyRiftSpawnCounter += 1;
        if (this.dailyRiftSpawnCounter % 3 === 0) {
          riftPhantomEligible = true;
        }
      }
    }

    // Все обычные враги, выходящие во время фазы Мини-босса, получают -25% HP для быстрой зачистки линий
    const effectiveHpMult =
      options?.hpMult !== undefined
        ? options.hpMult
        : !isBoss && !options?.fromBossSummon && this.hasAliveMiniBoss()
          ? 0.75
          : 1.0;
    if (effectiveHpMult !== 1.0) {
      hp = Math.max(8, Math.round(hp * effectiveHpMult));
      if (riftMaxEnergyShield > 0) {
        riftMaxEnergyShield = Math.max(6, Math.round(riftMaxEnergyShield * effectiveHpMult));
        riftEnergyShield = riftMaxEnergyShield;
      }
    }

    const centers = this.getLaneCenters();
    const enemy: EnemyEntity = {
      id: this.entityCounter++,
      type,
      lane: isBoss ? 1 : lane,
      x: isBoss ? WORLD_W / 2 : centers[lane],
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
      attackCooldown: isBoss ? 3.2 : 0.36 + Math.random() * 0.12,
      specialCooldown,
      sniperAimProgress: 0,
      elite,
      isBoss,
      riftEnergyShield: riftMaxEnergyShield > 0 ? riftEnergyShield : undefined,
      riftMaxEnergyShield: riftMaxEnergyShield > 0 ? riftMaxEnergyShield : undefined,
      riftPhantomEligible: riftPhantomEligible || undefined,
      riftPhantomUsed: false,
      riftPhantomTimer: 0,
      riftLastDamagedElapsed: this.elapsedTime,
      bossPhase: 1,
      bossPhaseTransitionTimer: 0,
      bossOverheatTimer: 0,
      bossHasPermanentVulnPattern: false,
      bossActiveAttackKind: null,
      bossFanSequence: [],
      bossFanIndex: 0,
      bossAttackCycleIndex: 0,
      bossName,
      bossTargetLane: 1,
      bossMoveTimer: 3.5,
      telegraphLanes: [],
      telegraphTimer: 0,
      telegraphDuration: 1.85,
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
      leechTimer: 2.4,
      bossSubPhase3: false,
      omega: isOmegaBoss,
      reflectTimer:
        type === 'reflector' || type === 'entropy_sentinel'
          ? 2.2
          : this.sector.modifierType === 'act2_mirror_prism'
            ? 1.5
            : 0,
      reflectActive: this.sector.modifierType === 'act2_mirror_prism' && !isBoss,
      warped: false,
      bossFastAttackCooldown: isBoss ? 3.6 + Math.random() * 1.0 : 99,
      bossFastTelegraphLane: null,
      bossFastTelegraphTimer: 0,
      bossFastTelegraphDuration: 0.78,
      bossFastDebuff: null,
      bossFastAttackSeq: 0,
      fromBlitzWave: Boolean(options?.fromBlitzWave),
    };

    // Assign 1 of 5 tactical elite affixes for elite non-boss enemies (Acts 2–10 / Endgame modes)
    if (elite && !isBoss && (sectorId >= 11 || isEndless || Boolean(this.mission.dailyRift))) {
      const affixes: Array<'barrier' | 'haste' | 'regen' | 'detonate' | 'ricochet'> = [
        'barrier',
        'haste',
        'regen',
        'detonate',
        'ricochet',
      ];
      const picked = affixes[(this.entityCounter + sectorId) % affixes.length];
      enemy.eliteAffix = picked;
      if (picked === 'barrier') {
        const bHp = Math.max(24, Math.round(hp * 0.3));
        enemy.eliteBarrierHp = bHp;
        enemy.eliteBarrierMaxHp = bHp;
      }
    }

    if (isBoss) {
      this.initBossMechanics(enemy);
    }

    this.enemies.push(enemy);
    if (
      !this.hasTriggeredBossDefeat &&
      !isBoss &&
      !options?.suppressDuplication &&
      this.sector.modifierType === 'duplication' &&
      (type === 'scout' || type === 'splitter') &&
      Math.random() < 0.16 &&
      this.enemies.length < 48
    ) {
      const cloneLane = ((lane + 1) % this.laneCount) as LaneIndex;
      this.enemies.push({
        ...enemy,
        id: this.entityCounter++,
        lane: cloneLane,
        x: this.getLaneCenters()[cloneLane],
        y: -46,
        hp: Math.max(12, Math.round(hp * 0.55)),
        maxHp: Math.max(12, Math.round(hp * 0.55)),
        fromBlitzWave: false,
      });
    }

    if (isBoss) {
      soundEngine.bossWarning();
      this.triggerShake(6);
      const hint = this.getBossTacticalHint(type);
      this.callbacks.onCinematicAlert?.({
        title: 'ВНИМАНИЕ · ВЫХОД БОССА',
        subtitle: enemy.bossName || 'Флагман Роя',
        tone: 'crimson',
        durationMs: 1450,
      });
      this.callbacks.onIskraMessage(hint, 'alert', 2800, 'iskra');
    }
  }

  private initBossMechanics(boss: EnemyEntity) {
    const modHp = (ratio: number) => Math.max(120, Math.round(boss.maxHp * ratio));
    const rightLane: LaneIndex = this.laneCount === 4 ? 3 : 2;
    const rightRoman = this.laneCount === 4 ? 'IV' : 'III';
    const shieldedExcept = (vuln: LaneIndex) =>
      this.getAllLanes().filter((l) => l !== vuln);

    switch (boss.type) {
      case 'boss_perimeter': {
        boss.bossVulnerableLane = 1;
        boss.bossShieldedLanes = shieldedExcept(1);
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
            lane: rightLane,
            kind: 'hangar',
            label: `АНГАР ${rightRoman}`,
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
        boss.attackCooldown = 2.7;
        break;
      }
      case 'boss_cryo': {
        boss.bossCryoLane = 0;
        boss.bossPatternTimer = 6.5;
        boss.bossShardTimer = 2.2;
        break;
      }
      case 'boss_architect': {
        boss.bossVulnerableLane = rightLane;
        boss.bossShieldedLanes = shieldedExcept(rightLane);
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
        boss.attackCooldown = 2.05;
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
            lane: rightLane,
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
        boss.bossShieldedLanes = shieldedExcept(0);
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
            lane: rightLane,
            kind: 'shield_gen',
            label: `ЩИТ ${rightRoman}`,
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
            lane: rightLane,
            kind: 'hangar',
            label: `КОКОН ${rightRoman}`,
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
            lane: rightLane,
            kind: 'wing_turret',
            label: `ОРУДИЕ ${rightRoman}`,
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
        boss.bossShieldedLanes = shieldedExcept(1);
        boss.bossCryoLane = rightLane;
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
            lane: rightLane,
            kind: 'shield_gen',
            label: `ЭГИДА ${rightRoman}`,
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
          { id: `${boss.id}_R`, lane: rightLane, kind: 'shield_gen', label: `БРОНЯ ${rightRoman}`, hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 4.0, sniperAim: 0, accentColor: '#FBBF24' },
        ];
        break;
      }
      case 'boss_stormbird': {
        boss.bossVulnerableLane = 0;
        boss.bossShieldedLanes = shieldedExcept(0);
        boss.bossPatternTimer = 6.5;
        boss.bossModules = [
          { id: `${boss.id}_L`, lane: 0, kind: 'sniper_pod', label: 'ПИЛОН I', hp: modHp(0.14), maxHp: modHp(0.14), destroyed: false, hitFlash: 0, actionTimer: 3.5, sniperAim: 0, accentColor: '#38BDF8' },
          { id: `${boss.id}_R`, lane: rightLane, kind: 'sniper_pod', label: `ПИЛОН ${rightRoman}`, hp: modHp(0.14), maxHp: modHp(0.14), destroyed: false, hitFlash: 0, actionTimer: 4.5, sniperAim: 0, accentColor: '#A78BFA' },
        ];
        break;
      }
      case 'boss_matriarch': {
        boss.bossModules = [
          { id: `${boss.id}_L`, lane: 0, kind: 'hangar', label: 'КОКОН I', hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 4.8, sniperAim: 0, accentColor: '#E879F9' },
          { id: `${boss.id}_R`, lane: rightLane, kind: 'hangar', label: `КОКОН ${rightRoman}`, hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 5.8, sniperAim: 0, accentColor: '#F472B6' },
        ];
        break;
      }
      case 'boss_corrosion_hydra': {
        boss.bossModules = [
          { id: `${boss.id}_L`, lane: 0, kind: 'hangar', label: 'ПАСТЬ I', hp: modHp(0.17), maxHp: modHp(0.17), destroyed: false, hitFlash: 0, actionTimer: 5.2, sniperAim: 0, accentColor: '#84CC16' },
          { id: `${boss.id}_R`, lane: rightLane, kind: 'hangar', label: `ПАСТЬ ${rightRoman}`, hp: modHp(0.17), maxHp: modHp(0.17), destroyed: false, hitFlash: 0, actionTimer: 6.2, sniperAim: 0, accentColor: '#4ADE80' },
        ];
        boss.bossRegenTimer = 4.0;
        break;
      }
      case 'boss_magnet_colossus': {
        boss.bossModules = [
          { id: `${boss.id}_L`, lane: 0, kind: 'wing_turret', label: 'КАТУШКА I', hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 3.2, sniperAim: 0, accentColor: '#22D3EE' },
          { id: `${boss.id}_R`, lane: rightLane, kind: 'shield_gen', label: `ЩИТ ${rightRoman}`, hp: modHp(0.17), maxHp: modHp(0.17), destroyed: false, hitFlash: 0, actionTimer: 4.0, sniperAim: 0, accentColor: '#38BDF8' },
        ];
        boss.bossCryoLane = 1;
        boss.bossPatternTimer = 6.0;
        break;
      }
      case 'boss_arsenal': {
        boss.bossModules = [
          { id: `${boss.id}_L`, lane: 0, kind: 'wing_turret', label: 'РАКЕТЫ I', hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 2.8, sniperAim: 0, accentColor: '#FB7185' },
          { id: `${boss.id}_R`, lane: rightLane, kind: 'sniper_pod', label: `РЕЛЬСА ${rightRoman}`, hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 3.4, sniperAim: 0, accentColor: '#FBBF24' },
        ];
        boss.bossShardTimer = 3.0;
        break;
      }
      case 'boss_chronos_x': {
        boss.bossVulnerableLane = 1;
        boss.bossShieldedLanes = shieldedExcept(1);
        boss.bossCryoLane = 0;
        boss.bossPatternTimer = 6.0;
        boss.bossShardTimer = 2.8;
        boss.bossInterruptThreshold = Math.max(220, Math.round(boss.maxHp * 0.08));
        break;
      }
      case 'boss_megaconveyor': {
        boss.bossModules = [
          { id: `${boss.id}_L`, lane: 0, kind: 'hangar', label: 'ЛИНИЯ I', hp: modHp(0.17), maxHp: modHp(0.17), destroyed: false, hitFlash: 0, actionTimer: 4.5, sniperAim: 0, accentColor: '#F59E0B' },
          { id: `${boss.id}_R`, lane: rightLane, kind: 'hangar', label: `ЛИНИЯ ${rightRoman}`, hp: modHp(0.17), maxHp: modHp(0.17), destroyed: false, hitFlash: 0, actionTimer: 5.5, sniperAim: 0, accentColor: '#F59E0B' },
        ];
        break;
      }
      case 'boss_stardevourer': {
        boss.bossVulnerableLane = rightLane;
        boss.bossShieldedLanes = shieldedExcept(rightLane);
        boss.bossPatternTimer = 6.5;
        break;
      }
      case 'boss_nexus_abs': {
        boss.bossModules = [
          { id: `${boss.id}_L`, lane: 0, kind: 'sniper_pod', label: 'ГЕНЕЗИС I', hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 3.2, sniperAim: 0, accentColor: '#FDE047' },
          { id: `${boss.id}_R`, lane: rightLane, kind: 'shield_gen', label: 'ОМЕГА-ЩИТ', hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 4.0, sniperAim: 0, accentColor: '#2DD4BF' },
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
          { id: `${boss.id}_R`, lane: rightLane, kind: 'sniper_pod', label: `ШПИЛЬ ${rightRoman}`, hp: modHp(0.15), maxHp: modHp(0.15), destroyed: false, hitFlash: 0, actionTimer: 3.4, sniperAim: 0, accentColor: '#22D3EE' },
        ];
        break;
      }
      case 'boss_phantom_dreadnought': {
        boss.bossVulnerableLane = rightLane;
        boss.bossShieldedLanes = shieldedExcept(rightLane);
        boss.bossPatternTimer = 6.0;
        boss.bossModules = [
          { id: `${boss.id}_L`, lane: 0, kind: 'sniper_pod', label: 'ФАНТОМ I', hp: modHp(0.15), maxHp: modHp(0.15), destroyed: false, hitFlash: 0, actionTimer: 3.4, sniperAim: 0, accentColor: '#C084FC' },
          { id: `${boss.id}_R`, lane: rightLane, kind: 'shield_gen', label: `ЗАВЕСА ${rightRoman}`, hp: modHp(0.15), maxHp: modHp(0.15), destroyed: false, hitFlash: 0, actionTimer: 4.0, sniperAim: 0, accentColor: '#38BDF8' },
        ];
        break;
      }
      case 'boss_mirror_emperor': {
        boss.bossVulnerableLane = 1;
        boss.bossShieldedLanes = shieldedExcept(1);
        boss.bossPatternTimer = 5.4;
        boss.bossModules = [
          { id: `${boss.id}_L`, lane: 0, kind: 'shield_gen', label: 'ЗЕРКАЛО I', hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 3.6, sniperAim: 0, accentColor: '#38BDF8' },
          { id: `${boss.id}_R`, lane: rightLane, kind: 'sniper_pod', label: `ПРИЗМА ${rightRoman}`, hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 3.1, sniperAim: 0, accentColor: '#E879F9' },
        ];
        break;
      }
      case 'boss_high_inquisitor': {
        boss.bossInterruptThreshold = Math.max(240, Math.round(boss.maxHp * 0.08));
        boss.bossVulnerableLane = 0;
        boss.bossShieldedLanes = shieldedExcept(0);
        boss.bossPatternTimer = 5.6;
        boss.bossModules = [
          { id: `${boss.id}_L`, lane: 0, kind: 'wing_turret', label: 'СУДЬЯ I', hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 3.0, sniperAim: 0, accentColor: '#F43F5E' },
          { id: `${boss.id}_R`, lane: rightLane, kind: 'sniper_pod', label: `КАРА ${rightRoman}`, hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 3.5, sniperAim: 0, accentColor: '#FBBF24' },
        ];
        break;
      }
      case 'boss_energy_devourer': {
        boss.bossInterruptThreshold = Math.max(240, Math.round(boss.maxHp * 0.08));
        boss.bossModules = [
          { id: `${boss.id}_L`, lane: 0, kind: 'wing_turret', label: 'СИФОН I', hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 3.2, sniperAim: 0, accentColor: '#F43F5E' },
          { id: `${boss.id}_R`, lane: rightLane, kind: 'wing_turret', label: `ПОГЛОТ. ${rightRoman}`, hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 4.0, sniperAim: 0, accentColor: '#A855F7' },
        ];
        break;
      }
      case 'boss_entropy_lord': {
        boss.bossInterruptThreshold = Math.max(250, Math.round(boss.maxHp * 0.08));
        boss.bossCryoLane = rightLane;
        boss.bossPatternTimer = 5.8;
        boss.bossModules = [
          { id: `${boss.id}_L`, lane: 0, kind: 'shield_gen', label: 'РАСПАД I', hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 3.6, sniperAim: 0, accentColor: '#F59E0B' },
          { id: `${boss.id}_R`, lane: rightLane, kind: 'sniper_pod', label: `ЭНТРОП. ${rightRoman}`, hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 3.2, sniperAim: 0, accentColor: '#F43F5E' },
        ];
        break;
      }
      case 'boss_titan_rammer': {
        boss.bossModules = [
          { id: `${boss.id}_L`, lane: 0, kind: 'wing_turret', label: 'ТАРАН I', hp: modHp(0.17), maxHp: modHp(0.17), destroyed: false, hitFlash: 0, actionTimer: 3.4, sniperAim: 0, accentColor: '#F97316' },
          { id: `${boss.id}_R`, lane: rightLane, kind: 'shield_gen', label: `БАСТИОН ${rightRoman}`, hp: modHp(0.17), maxHp: modHp(0.17), destroyed: false, hitFlash: 0, actionTimer: 4.0, sniperAim: 0, accentColor: '#FB923C' },
        ];
        break;
      }
      case 'boss_swarm_smith': {
        boss.bossModules = [
          { id: `${boss.id}_L`, lane: 0, kind: 'hangar', label: 'ЦЕХ I', hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 4.5, sniperAim: 0, accentColor: '#84CC16' },
          { id: `${boss.id}_R`, lane: rightLane, kind: 'hangar', label: `ЦЕХ ${rightRoman}`, hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 5.5, sniperAim: 0, accentColor: '#4ADE80' },
        ];
        boss.bossRegenTimer = 4.0;
        break;
      }
      case 'boss_triple_singularity': {
        // 3 real synchronized singularity cores across 3 lanes!
        boss.bossVulnerableLane = 1;
        boss.bossShieldedLanes = shieldedExcept(1);
        boss.bossPatternTimer = 5.0;
        boss.bossModules = [
          { id: `${boss.id}_L`, lane: 0, kind: 'sniper_pod', label: 'ЯДРО I', hp: modHp(0.13), maxHp: modHp(0.13), destroyed: false, hitFlash: 0, actionTimer: 3.0, sniperAim: 0, accentColor: '#22D3EE' },
          { id: `${boss.id}_M`, lane: 1, kind: 'wing_turret', label: 'ЯДРО II', hp: modHp(0.13), maxHp: modHp(0.13), destroyed: false, hitFlash: 0, actionTimer: 3.4, sniperAim: 0, accentColor: '#A855F7' },
          { id: `${boss.id}_R`, lane: rightLane, kind: 'shield_gen', label: `ЯДРО ${rightRoman}`, hp: modHp(0.13), maxHp: modHp(0.13), destroyed: false, hitFlash: 0, actionTimer: 3.8, sniperAim: 0, accentColor: '#FDE047' },
        ];
        break;
      }
      case 'boss_beyond_absolute': {
        // Unique 3-module finale for Act III
        boss.bossInterruptThreshold = Math.max(320, Math.round(boss.maxHp * 0.08));
        boss.bossVulnerableLane = 1;
        boss.bossShieldedLanes = shieldedExcept(1);
        boss.bossPatternTimer = 4.9;
        boss.bossModules = [
          { id: `${boss.id}_L`, lane: 0, kind: 'sniper_pod', label: 'ПРЕДЕЛ I', hp: modHp(0.14), maxHp: modHp(0.14), destroyed: false, hitFlash: 0, actionTimer: 2.8, sniperAim: 0, accentColor: '#FDE047' },
          { id: `${boss.id}_M`, lane: 1, kind: 'wing_turret', label: 'АБСОЛЮТ', hp: modHp(0.14), maxHp: modHp(0.14), destroyed: false, hitFlash: 0, actionTimer: 3.3, sniperAim: 0, accentColor: '#E879F9' },
          { id: `${boss.id}_R`, lane: rightLane, kind: 'shield_gen', label: `ЭГИДА ${rightRoman}`, hp: modHp(0.14), maxHp: modHp(0.14), destroyed: false, hitFlash: 0, actionTimer: 3.6, sniperAim: 0, accentColor: '#22D3EE' },
        ];
        break;
      }
      case 'boss_primal_source':
      case 'boss_omega_prime': {
        boss.bossVulnerableLane = 1;
        boss.bossShieldedLanes = shieldedExcept(1);
        boss.bossPatternTimer = 5.2;
        boss.bossModules = [
          { id: `${boss.id}_L`, lane: 0, kind: 'sniper_pod', label: boss.type === 'boss_omega_prime' ? 'ОМЕГА I' : 'ИСТОК I', hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 3.0, sniperAim: 0, accentColor: '#22D3EE' },
          { id: `${boss.id}_R`, lane: rightLane, kind: 'shield_gen', label: boss.type === 'boss_omega_prime' ? `ПРАЙМ ${rightRoman}` : `ИСТОК ${rightRoman}`, hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 3.6, sniperAim: 0, accentColor: '#FDE047' },
        ];
        break;
      }
      case 'boss_rift_sentinel':
      case 'boss_tachyon_titan':
      case 'boss_eclipse_monarch': {
        boss.bossVulnerableLane = 0;
        boss.bossShieldedLanes = shieldedExcept(0);
        boss.bossPatternTimer = 5.6;
        boss.bossModules = [
          { id: `${boss.id}_L`, lane: 0, kind: 'wing_turret', label: 'ПИЛОН I', hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 3.1, sniperAim: 0, accentColor: '#38BDF8' },
          { id: `${boss.id}_R`, lane: rightLane, kind: 'shield_gen', label: `ЭГИДА ${rightRoman}`, hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 3.8, sniperAim: 0, accentColor: '#E879F9' },
        ];
        break;
      }
      case 'boss_quantum_hydra':
      case 'boss_astral_weaver': {
        boss.bossModules = [
          { id: `${boss.id}_L`, lane: 0, kind: 'hangar', label: 'РАЗЛОМ I', hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 4.4, sniperAim: 0, accentColor: '#A78BFA' },
          { id: `${boss.id}_R`, lane: rightLane, kind: 'hangar', label: `РАЗЛОМ ${rightRoman}`, hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 5.4, sniperAim: 0, accentColor: '#2DD4BF' },
        ];
        boss.bossRegenTimer = 3.8;
        break;
      }
      case 'boss_void_empress':
      case 'boss_entropy_engine':
      case 'boss_reality_eater': {
        boss.bossInterruptThreshold = Math.max(280, Math.round(boss.maxHp * 0.08));
        boss.bossCryoLane = boss.type === 'boss_void_empress' ? rightLane : null;
        boss.bossPatternTimer = 5.8;
        boss.bossModules = [
          { id: `${boss.id}_L`, lane: 0, kind: 'sniper_pod', label: 'УЗЕЛ I', hp: modHp(0.15), maxHp: modHp(0.15), destroyed: false, hitFlash: 0, actionTimer: 3.2, sniperAim: 0, accentColor: '#F472B6' },
          { id: `${boss.id}_R`, lane: rightLane, kind: 'wing_turret', label: `УЗЕЛ ${rightRoman}`, hp: modHp(0.15), maxHp: modHp(0.15), destroyed: false, hitFlash: 0, actionTimer: 3.8, sniperAim: 0, accentColor: '#FB923C' },
        ];
        break;
      }
      case 'boss_abyss_warden':
      case 'boss_dark_forge_titan':
      case 'boss_crimson_behemoth': {
        boss.bossVulnerableLane = 0;
        boss.bossShieldedLanes = shieldedExcept(0);
        boss.bossPatternTimer = 5.4;
        boss.bossModules = [
          { id: `${boss.id}_L`, lane: 0, kind: 'wing_turret', label: 'ПИЛОН I', hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 3.0, sniperAim: 0, accentColor: boss.type === 'boss_crimson_behemoth' ? '#FB7185' : '#F97316' },
          { id: `${boss.id}_R`, lane: rightLane, kind: 'shield_gen', label: `ЭГИДА ${rightRoman}`, hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 3.6, sniperAim: 0, accentColor: '#38BDF8' },
        ];
        break;
      }
      case 'boss_astral_seraph':
      case 'boss_prism_sovereign': {
        boss.bossVulnerableLane = boss.type === 'boss_prism_sovereign' ? rightLane : null;
        if (boss.bossVulnerableLane !== null) {
          boss.bossShieldedLanes = shieldedExcept(boss.bossVulnerableLane);
          boss.bossPatternTimer = 5.4;
        }
        boss.bossModules = [
          { id: `${boss.id}_L`, lane: 0, kind: 'hangar', label: 'РАЗЛОМ I', hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 4.3, sniperAim: 0, accentColor: '#22D3EE' },
          { id: `${boss.id}_R`, lane: rightLane, kind: 'hangar', label: `РАЗЛОМ ${rightRoman}`, hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 5.2, sniperAim: 0, accentColor: '#60A5FA' },
        ];
        boss.bossRegenTimer = 3.8;
        break;
      }
      case 'boss_gravity_archon':
      case 'boss_pulsar_leviathan': {
        boss.bossCryoLane = 0;
        boss.bossPatternTimer = 5.5;
        boss.bossShardTimer = 2.5;
        boss.bossInterruptThreshold = Math.max(320, Math.round(boss.maxHp * 0.08));
        boss.bossModules = [
          { id: `${boss.id}_L`, lane: 0, kind: 'shield_gen', label: 'КРИО-ЩИТ I', hp: modHp(0.15), maxHp: modHp(0.15), destroyed: false, hitFlash: 0, actionTimer: 3.8, sniperAim: 0, accentColor: '#A855F7' },
          { id: `${boss.id}_R`, lane: rightLane, kind: 'sniper_pod', label: `ПУЛЬСАР ${rightRoman}`, hp: modHp(0.15), maxHp: modHp(0.15), destroyed: false, hitFlash: 0, actionTimer: 3.1, sniperAim: 0, accentColor: '#2DD4BF' },
        ];
        break;
      }
      case 'boss_supernova_avatar': {
        boss.bossInterruptThreshold = Math.max(360, Math.round(boss.maxHp * 0.08));
        boss.bossVulnerableLane = 1;
        boss.bossShieldedLanes = shieldedExcept(1);
        boss.bossPatternTimer = 5.0;
        boss.bossModules = [
          { id: `${boss.id}_L`, lane: 0, kind: 'wing_turret', label: 'КОРОНА I', hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 2.8, sniperAim: 0, accentColor: '#F97316' },
          { id: `${boss.id}_R`, lane: rightLane, kind: 'sniper_pod', label: `ВСПЫШКА ${rightRoman}`, hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 3.2, sniperAim: 0, accentColor: '#FDE047' },
        ];
        break;
      }
      case 'boss_eternal_horizon': {
        boss.bossInterruptThreshold = Math.max(360, Math.round(boss.maxHp * 0.08));
        boss.bossVulnerableLane = rightLane;
        boss.bossShieldedLanes = shieldedExcept(rightLane);
        boss.bossPatternTimer = 5.1;
        boss.bossModules = [
          { id: `${boss.id}_L`, lane: 0, kind: 'shield_gen', label: 'ГОРИЗОНТ I', hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 3.4, sniperAim: 0, accentColor: '#38BDF8' },
          { id: `${boss.id}_R`, lane: rightLane, kind: 'sniper_pod', label: `ВЕЧНОСТЬ ${rightRoman}`, hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 2.9, sniperAim: 0, accentColor: '#FDE047' },
        ];
        break;
      }
      case 'boss_rift_overlord': {
        boss.bossInterruptThreshold = Math.max(380, Math.round(boss.maxHp * 0.08));
        boss.bossVulnerableLane = 1;
        boss.bossShieldedLanes = shieldedExcept(1);
        boss.bossPatternTimer = 4.8;
        boss.bossModules = [
          { id: `${boss.id}_L`, lane: 0, kind: 'wing_turret', label: 'РАЗЛОМ I', hp: modHp(0.14), maxHp: modHp(0.14), destroyed: false, hitFlash: 0, actionTimer: 2.8, sniperAim: 0, accentColor: '#F43F5E' },
          { id: `${boss.id}_M`, lane: 1, kind: 'hangar', label: 'СЕРДЦЕ', hp: modHp(0.14), maxHp: modHp(0.14), destroyed: false, hitFlash: 0, actionTimer: 4.5, sniperAim: 0, accentColor: '#FB7185' },
          { id: `${boss.id}_R`, lane: rightLane, kind: 'shield_gen', label: `ТРОН ${rightRoman}`, hp: modHp(0.14), maxHp: modHp(0.14), destroyed: false, hitFlash: 0, actionTimer: 3.4, sniperAim: 0, accentColor: '#FDE047' },
        ];
        break;
      }
      case 'boss_chrono_nemesis':
      case 'boss_astral_colossus': {
        boss.bossInterruptThreshold = Math.max(360, Math.round(boss.maxHp * 0.08));
        boss.bossVulnerableLane = 1;
        boss.bossShieldedLanes = shieldedExcept(1);
        boss.bossCryoLane = rightLane;
        boss.bossPatternTimer = 5.2;
        boss.bossShardTimer = 2.6;
        boss.bossModules = [
          { id: `${boss.id}_L`, lane: 0, kind: 'sniper_pod', label: boss.type === 'boss_chrono_nemesis' ? 'ХРОНО I' : 'АСТРАЛ I', hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 2.9, sniperAim: 0, accentColor: '#FDE047' },
          { id: `${boss.id}_R`, lane: rightLane, kind: 'shield_gen', label: `ЩИТ ${rightRoman}`, hp: modHp(0.16), maxHp: modHp(0.16), destroyed: false, hitFlash: 0, actionTimer: 3.5, sniperAim: 0, accentColor: '#C084FC' },
        ];
        break;
      }
      default: {
        // Full 4-lane modular boss mechanics for ALL 40 Act 7–10 bosses (no more empty stubs!)
        const profile = getBossOverhaulProfile(boss.type);
        const accent = profile.palette.accent;
        const glow = profile.palette.core;
        const vulnLane = (this.sector.id % this.laneCount) as LaneIndex;
        boss.bossVulnerableLane = vulnLane;
        boss.bossShieldedLanes = shieldedExcept(vulnLane);
        boss.bossPatternTimer = 5.2;
        boss.bossInterruptThreshold = Math.max(340, Math.round(boss.maxHp * 0.08));

        if (boss.type === 'boss_eternity_apex') {
          // Sector 100 Grand Finale: 3 Omega modules + cryo lane + interruptible casts
          boss.bossCryoLane = 2 as LaneIndex;
          boss.bossShardTimer = 2.4;
          boss.bossModules = [
            { id: `${boss.id}_L`, lane: 0, kind: 'sniper_pod', label: 'АПЕКС I', hp: modHp(0.14), maxHp: modHp(0.14), destroyed: false, hitFlash: 0, actionTimer: 2.8, sniperAim: 0, accentColor: '#FDE047' },
            { id: `${boss.id}_M`, lane: 1, kind: 'wing_turret', label: 'ВЕЧНОСТЬ', hp: modHp(0.14), maxHp: modHp(0.14), destroyed: false, hitFlash: 0, actionTimer: 3.1, sniperAim: 0, accentColor: '#FFFFFF' },
            { id: `${boss.id}_R`, lane: rightLane, kind: 'shield_gen', label: `ОМЕГА ${rightRoman}`, hp: modHp(0.14), maxHp: modHp(0.14), destroyed: false, hitFlash: 0, actionTimer: 3.5, sniperAim: 0, accentColor: '#38BDF8' },
          ];
        } else if (profile.archetype === 'cyber_carrier' || profile.archetype === 'bio_leviathan') {
          boss.bossRegenTimer = 3.8;
          boss.bossModules = [
            { id: `${boss.id}_L`, lane: 0, kind: 'hangar', label: 'АНГАР I', hp: modHp(0.15), maxHp: modHp(0.15), destroyed: false, hitFlash: 0, actionTimer: 4.4, sniperAim: 0, accentColor: accent },
            { id: `${boss.id}_R`, lane: rightLane, kind: 'wing_turret', label: `ТУРЕЛЬ ${rightRoman}`, hp: modHp(0.15), maxHp: modHp(0.15), destroyed: false, hitFlash: 0, actionTimer: 3.3, sniperAim: 0, accentColor: glow },
          ];
        } else if (profile.archetype === 'cryo_citadel' || profile.archetype === 'chrono_architect') {
          boss.bossCryoLane = (this.sector.id % 2 === 0 ? 0 : rightLane) as LaneIndex;
          boss.bossShardTimer = 2.6;
          boss.bossModules = [
            { id: `${boss.id}_L`, lane: 0, kind: 'shield_gen', label: 'КРИО-ЩИТ I', hp: modHp(0.15), maxHp: modHp(0.15), destroyed: false, hitFlash: 0, actionTimer: 3.6, sniperAim: 0, accentColor: accent },
            { id: `${boss.id}_R`, lane: rightLane, kind: 'sniper_pod', label: `ШПИЛЬ ${rightRoman}`, hp: modHp(0.15), maxHp: modHp(0.15), destroyed: false, hitFlash: 0, actionTimer: 3.1, sniperAim: 0, accentColor: glow },
          ];
        } else if (this.sector.id >= 91) {
          // Act 10 bosses get 3-module endgame array
          boss.bossModules = [
            { id: `${boss.id}_L`, lane: 0, kind: 'sniper_pod', label: 'ПИЛОН I', hp: modHp(0.13), maxHp: modHp(0.13), destroyed: false, hitFlash: 0, actionTimer: 3.0, sniperAim: 0, accentColor: accent },
            { id: `${boss.id}_M`, lane: 2 as LaneIndex, kind: 'wing_turret', label: 'ЯДРО III', hp: modHp(0.13), maxHp: modHp(0.13), destroyed: false, hitFlash: 0, actionTimer: 3.4, sniperAim: 0, accentColor: glow },
            { id: `${boss.id}_R`, lane: rightLane, kind: 'shield_gen', label: `ЭГИДА ${rightRoman}`, hp: modHp(0.13), maxHp: modHp(0.13), destroyed: false, hitFlash: 0, actionTimer: 3.7, sniperAim: 0, accentColor: '#38BDF8' },
          ];
        } else {
          boss.bossModules = [
            { id: `${boss.id}_L`, lane: 0, kind: 'wing_turret', label: 'ПИЛОН I', hp: modHp(0.15), maxHp: modHp(0.15), destroyed: false, hitFlash: 0, actionTimer: 3.1, sniperAim: 0, accentColor: accent },
            { id: `${boss.id}_R`, lane: rightLane, kind: 'shield_gen', label: `ЭГИДА ${rightRoman}`, hp: modHp(0.15), maxHp: modHp(0.15), destroyed: false, hitFlash: 0, actionTimer: 3.6, sniperAim: 0, accentColor: glow },
          ];
        }
        break;
      }
    }
    if (boss.bossVulnerableLane !== null) {
      boss.bossHasPermanentVulnPattern = true;
    }
    boss.bossOverhaul = this.createBossOverhaulState(boss);
  }

  private createBossOverhaulState(boss: EnemyEntity): BossOverhaulRuntimeState {
    const profile = getBossOverhaulProfile(boss.type);
    const state: BossOverhaulRuntimeState = {
      profile,
      patrolTargetX: WORLD_W / 2,
      patrolPauseTimer: 0.75,
      vx: 0,
      lateralThrust: 0,
      evadeCd: 2.6,
      evadeHitCount: 0,
      evadeHitDecayTimer: 0,
      evadeDash: null,
      evadeTrail: null,
      weaponRecoil: 0,
      decoy: null,
      orbitShields: [],
      orbitAngle: 0,
      sameLaneHitLane: null,
      sameLaneDuration: 0,
      sameLaneIdleTimer: 0,
      adaptiveShieldLane: null,
      adaptiveTimer: 0,
      gravWarnTimer: 0,
      gravWarnMax: 0.7,
      gravPushDir: 1,
      holoTwin: null,
      coreOverchargeTimer: 0,
      coreOverchargeShotCd: 0,
      abilityCd: 5.8,
      abilityCursor: 0,
      lastAttackKind: null,
      attackStepIndex: 0,
      attackStepTotal: 0,
      attackStepLanes: [],
      crossInward: true,
    };
    if (profile.abilities.includes('orbit_shields')) {
      this.spawnBossOrbitShields(state, 2);
    }
    return state;
  }

  private spawnBossOrbitShields(bo: BossOverhaulRuntimeState, count: number) {
    const shieldHp = Math.max(42, Math.round(this.getHeroBaseDamage() * 2.5));
    bo.orbitShields = [];
    for (let i = 0; i < count; i++) {
      bo.orbitShields.push({
        id: this.entityCounter++,
        angleOffset: (Math.PI * 2 * i) / count,
        hp: shieldHp,
        maxHp: shieldHp,
        hitFlash: 0,
      });
    }
  }

  private getBossHitHalfWidth(boss: EnemyEntity): number {
    const centers = this.getLaneCenters();
    const laneStep = centers.length > 1 ? centers[1] - centers[0] : 88;
    // Hull always spans strictly 2 adjacent lanes
    return laneStep * 0.92;
  }

  private getBossHullLanes(boss: EnemyEntity): [LaneIndex, LaneIndex] {
    const centers = this.getLaneCenters();
    const maxStart = Math.max(0, this.laneCount - 2);
    let bestStart = Math.min(maxStart, this.laneCount === 4 ? 1 : 0);
    let bestDist = Infinity;
    for (let s = 0; s <= maxStart; s++) {
      const midX = (centers[s] + centers[s + 1]) * 0.5;
      const d = Math.abs(boss.x - midX);
      if (d < bestDist) {
        bestDist = d;
        bestStart = s;
      }
    }
    return [bestStart as LaneIndex, (bestStart + 1) as LaneIndex];
  }

  private getBossAllowedHullBounds(boss: EnemyEntity): {
    minX: number;
    maxX: number;
    allowedMidXs: number[];
  } {
    const centers = this.getLaneCenters();
    const maxStart = Math.max(0, this.laneCount - 2);
    const liveModLanes = new Set<number>();
    for (const m of boss.bossModules) {
      if (!m.destroyed) liveModLanes.add(m.lane);
    }

    const allowedStarts: number[] = [];
    for (let s = 0; s <= maxStart; s++) {
      if (!liveModLanes.has(s) && !liveModLanes.has(s + 1)) {
        allowedStarts.push(s);
      }
    }
    if (allowedStarts.length === 0) {
      allowedStarts.push(this.laneCount === 4 ? 1 : 0);
    }
    const allowedMidXs = allowedStarts.map((s) => (centers[s] + centers[s + 1]) * 0.5);
    return {
      minX: allowedMidXs[0],
      maxX: allowedMidXs[allowedMidXs.length - 1],
      allowedMidXs,
    };
  }

  private getBossOrbitShieldPos(
    boss: EnemyEntity,
    bo: BossOverhaulRuntimeState,
    shield: BossOrbitShield
  ): { x: number; y: number; angle: number } {
    const angle = bo.orbitAngle + shield.angleOffset;
    const rx = 74;
    const ry = 40;
    return {
      x: boss.x + Math.cos(angle) * rx,
      y: boss.y + Math.sin(angle) * ry,
      angle,
    };
  }

  private findNearestLane(x: number): LaneIndex {
    const centers = this.getLaneCenters();
    let best: LaneIndex = 0;
    let bestDist = Infinity;
    for (let i = 0; i < centers.length; i++) {
      const d = Math.abs(x - centers[i]);
      if (d < bestDist) {
        bestDist = d;
        best = i as LaneIndex;
      }
    }
    return best;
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
        return 'Финал Акта 1! Абсолютный Нексус имеет 3 фазы — сносите модули и ловите золотую линию!';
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
      case 'boss_abyss_warden':
        return 'Страж Бездны меняет уязвимый сектор — сбейте правую Эгиду и бейте «Перехватом»!';
      case 'boss_astral_seraph':
        return 'Астральный Серафим черпает силы из фланговых разломов — закройте линии 1 и 4!';
      case 'boss_gravity_archon':
        return 'Архонт Гравитации замораживает линию и мечет осколки — уходите на свободные фланги!';
      case 'boss_dark_forge_titan':
        return 'Титан Тёмной Кузни защищён справа — уничтожьте Эгиду и силовой пилон!';
      case 'boss_prism_sovereign':
        return 'Владыка Призмы вращает зеркальный щит — бейте по открытой золотой линии!';
      case 'boss_pulsar_leviathan':
        return 'Пульсарный Левиафан Омега обрушивает шквал осколков — сбивайте их и берегите щит!';
      case 'boss_chrono_nemesis':
        return 'Когда Хроно-Немезида начнёт «ОТКАТ ВРЕМЕНИ», бейте по центру, чтобы сорвать лечение!';
      case 'boss_crimson_behemoth':
        return 'Багровый Бегемот Омега призывает дредноуты — сносите правый щит и ловите золотую линию!';
      case 'boss_supernova_avatar':
        return 'Аватар Сверхновой перегревает центр — сбивайте каст по центральным линиям!';
      case 'boss_eternal_horizon':
        return 'Вечный Горизонт Омега бьёт в 3 фазах — срывайте «Откат времени» по центру и используйте все 4 линии!';
      case 'boss_astral_colossus':
        return 'Астральный Колосс Омега замораживает фланг и перестраивает ядро — сносите правый щит и бейте по золотой линии!';
      case 'boss_rift_overlord':
        return 'ФИНАЛ КАМПАНИИ! Владыка Сердца Разлома сражается в 3 яростных фазах — срывайте касты по центру и задействуйте весь Арсенал!';
      default:
        return this.mission.bossIntroLine || 'Обнаружен босс сектора! Используйте все линии!';
    }
  }

  private spawnFieldObject(kind: FieldObjectKind) {
    const occupiedLanes = new Set(this.fieldObjects.map((o) => o.lane));
    const freeLanes = this.getAllLanes().filter((l) => !occupiedLanes.has(l));
    const lane =
      freeLanes.length > 0
        ? freeLanes[Math.floor(Math.random() * freeLanes.length)]
        : this.randomLane();

    const baseHp =
      kind === 'emp_cell' || kind === 'emp_mine' || kind === 'plasma_barrel'
        ? 38
        : kind === 'repair_pod' || kind === 'repair_container'
          ? 44
          : kind === 'gold_safe'
            ? 68
            : 48;
    let hp: number;
    if (this.mission.isDeepRaid) {
      const depth = this.mission.deepRaidDepth || 1;
      const depthHpMult = 1 + (depth - 1) * 0.16;
      const profile = computePlayerCombatProfile(this.progress);
      // Same Act 3+ adaptive DPS floor as Deep Raid enemies so field objects match enemy TTK
      const raidScaledDps = Math.max(650, profile.effectiveDps);
      const ttkFactor =
        kind === 'crystal'
          ? 0.7
          : kind === 'emp_cell' || kind === 'emp_mine' || kind === 'plasma_barrel'
            ? 0.85
            : kind === 'repair_pod' || kind === 'repair_container'
              ? 0.95
              : kind === 'gold_safe'
                ? 1.35
                : 0.9;
      hp = Math.max(60, Math.round(raidScaledDps * ttkFactor * depthHpMult));
    } else {
      const rawHp = this.mission.isEndless
        ? baseHp + this.sector.id * 14 + this.currentWaveIdx * 10
        : this.mission.sectorId >= 9
          ? baseHp *
            Math.max(
              1,
              getCampaignEnemyHpScale(this.mission.sectorId, this.mission.numberInSector) * 0.45
            )
          : baseHp + this.mission.sectorId * 16;
      hp = kind === 'crystal' ? Math.round(rawHp * 0.7) : Math.round(rawHp);
    }
    const fo: FieldObjectEntity = {
      id: this.entityCounter++,
      kind,
      lane,
      x: this.getLaneCenters()[lane],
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
    // Do not interrupt pacing with blocking discovery popups during scripted 1-1 onboarding or 3-wave Deep Raid tutorial
    if (
      this.mission.id === 'deep_raid_tutorial' ||
      (this.mission.id === '1-1' && !this.progress.storyOnboarding?.completed)
    ) {
      return;
    }
    this.awaitingDiscovery = true;
    this.discoveryHighlights.push({ x, y, radius, color });
    this.syncMusic();
    this.callbacks.onDiscovery(event);
  }

  private update(dt: number, realDt: number) {
    if (this.ended || this.hasTriggeredBossDefeat) return;
    this.frameBudget.recordFrame(realDt);
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - realDt);
      return;
    }
    if (this.weaponShakeCooldown > 0) {
      this.weaponShakeCooldown = Math.max(0, this.weaponShakeCooldown - realDt);
    }
    if (this.comboReactionCd > 0) {
      this.comboReactionCd = Math.max(0, this.comboReactionCd - dt);
    }
    this.elapsedTime += dt;
    this.waveElapsed += dt;

    if (this.laneExpandTimer > 0) {
      this.laneExpandTimer = Math.max(0, this.laneExpandTimer - realDt);
      const centers = this.getLaneCenters();
      for (const e of this.enemies) {
        if (!e.isBoss) e.x = centers[e.lane];
      }
      for (const fo of this.fieldObjects) {
        fo.x = centers[fo.lane];
      }
      for (const pool of this.acidPools) {
        pool.x = centers[pool.lane];
      }
      for (const vortex of this.miniSingularities) {
        vortex.x = centers[vortex.lane];
      }
      this.heroMoveTargetX = centers[this.activeLane];
    }

    const inInterWaveBreather =
      this.spawnQueue.length === 0 && this.enemies.length === 0 && this.waveClearDelay > 0;
    if (this.timeRemaining !== null && !this.isMiniBossMission() && !inInterWaveBreather) {
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
      if (this.timeRemaining <= 0 && !this.ended) {
        this.finishMission(false);
        return;
      }
    }

    if (this.miniBossDefeatTimer > 0) {
      this.miniBossDefeatTimer = Math.max(0, this.miniBossDefeatTimer - realDt);
      this.updateEffects(realDt);
      if (this.miniBossDefeatTimer <= 0 && !this.ended) {
        this.finishMission(true);
      }
      return;
    }

    this.updateLocationModifier(dt);
    this.updateDailyRift(dt);
    this.updateRegularFieldEvents(dt);

    if (this.heroDebuffs.skill_lock <= 0) {
      const cdRate =
        (this.magneticPulseActive ? 0.8 : 1.0) *
        (this.sector.modifierType === 'act2_architect_gate' && this.act2BurstActive ? 0.8 : 1.0) *
        (this.sector.modifierType === 'act3_null_field' ? 0.85 : 1.0) *
        (this.sector.modifierType === 'act4_pulsar_ring' && this.act4SurgeActive ? 0.8 : 1.0);
      for (const key of Object.keys(this.skillCooldowns) as SkillId[]) {
        if ((this.skillCooldowns[key] || 0) > 0) {
          this.skillCooldowns[key] = Math.max(0, (this.skillCooldowns[key] || 0) - dt * cdRate);
        }
      }
    }

    // Hero debuff timers & 5.0s hidden stun immunity window
    if (this.stunImmunityTimer > 0) {
      this.stunImmunityTimer = Math.max(0, this.stunImmunityTimer - dt);
    }
    if (this.laneSwitchDelayTimer > 0) {
      this.laneSwitchDelayTimer = Math.max(0, this.laneSwitchDelayTimer - dt);
    }
    const wasStunned = this.heroDebuffs.stun > 0;
    for (const dKey of ['stun', 'slow', 'weaken', 'skill_lock', 'aim_glitch'] as const) {
      if (this.heroDebuffs[dKey] > 0) {
        this.heroDebuffs[dKey] = Math.max(0, this.heroDebuffs[dKey] - dt);
      }
    }
    if (wasStunned && this.heroDebuffs.stun <= 0) {
      this.stunImmunityTimer = 5.0;
    }
    if (this.heroDebuffs.slow <= 0) {
      this.laneSwitchDelayTimer = 0;
    }

    // Quantum Aegis Protocol lightning retaliation
    if (this.aegisProtocolTimer > 0) {
      this.aegisProtocolTimer = Math.max(0, this.aegisProtocolTimer - dt);
      this.aegisBoltTimer -= dt;
      if (this.aegisBoltTimer <= 0 && this.enemies.length > 0) {
        this.aegisBoltTimer = 0.65;
        const targets = [...this.enemies]
          .filter((e) => e.y > 20)
          .sort((a, b) => b.y - a.y)
          .slice(0, 3);
        const aegisEff = getSkillEffectLevelMult(this.getSkillLevel('aegis_protocol'));
        const aegisProf = getSkillCombatProfile('aegis_protocol');
        const boltDmg = Math.round((46 + this.tacticalDamageLv * 10) * this.getSkillPowerMultiplier() * aegisEff);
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
          const dmgFinal = (t.isBoss || t.miniBoss) ? Math.round(boltDmg * (1 + aegisProf.bossBonusMult)) : boltDmg;
          this.damageEnemy(t, dmgFinal, true, true, false, t.lane, 1);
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
    // Нано-протокол «Нано-регенерация Бастиона» + мастерство Нано-инкубатора — отключено в «Стеклянной пушке»
    const bastionRegenPct =
      this.mission.dailyRift?.primaryId === 'glass_cannon'
        ? 0
        : getTechProtocolBonuses(this.progress.techProtocols).bastionRegenPctPer5s +
          this.masteryBonuses.campaignBastionRegenPctPer5s;
    if (bastionRegenPct > 0 && !this.ended && this.bastionHp > 0) {
      this.bastionNanoRegenTimer += dt;
      if (this.bastionNanoRegenTimer >= 5) {
        this.bastionNanoRegenTimer -= 5;
        if (this.bastionHp < this.bastionMaxHp) {
          const heal = Math.max(1, Math.round(this.bastionMaxHp * bastionRegenPct));
          this.bastionHp = Math.min(this.bastionMaxHp, this.bastionHp + heal);
          this.spawnFloatingText(WORLD_W / 2, BASTION_Y - 26, `+${heal} ОЗ`, '#34D399', 0.9);
          this.emitHud();
        }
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
      if (this.interceptCooldown > this.instantInterceptCooldownSec) {
        this.interceptCooldown = this.instantInterceptCooldownSec;
      }
    }
    if (this.reactorOverdriveTimer > 0)
      this.reactorOverdriveTimer = Math.max(0, this.reactorOverdriveTimer - dt);
    if (this.goldImpulseTimer > 0) this.goldImpulseTimer = Math.max(0, this.goldImpulseTimer - dt);
    if (this.beaconOverclockTimer > 0)
      this.beaconOverclockTimer = Math.max(0, this.beaconOverclockTimer - dt);

    if (this.bossSlowFireTimer > 0) {
      this.bossSlowFireTimer = Math.max(0, this.bossSlowFireTimer - dt);
    }

    // Burning plasma hazard zones left by Boss "Плазменный обстрел"
    for (let i = this.bossHazardZones.length - 1; i >= 0; i--) {
      const hz = this.bossHazardZones[i];
      hz.timer -= dt;
      if (hz.timer <= 0) {
        this.bossHazardZones.splice(i, 1);
        continue;
      }
      hz.tickTimer -= dt;
      if (hz.tickTimer <= 0) {
        hz.tickTimer = 0.65;
        if (this.activeLane === hz.lane) {
          this.damageBastion(hz.damage);
          this.spawnBurst(this.getLaneCenters()[hz.lane], HERO_Y - 6, '#FB923C', 6);
        }
      }
    }

    // Кислотные и огненные зоны DoT (макс. 1 на линию, интервал 0.45с, distSq, без спама цифр урона)
    for (let i = this.acidPools.length - 1; i >= 0; i--) {
      const pool = this.acidPools[i];
      pool.timer -= dt;
      if (pool.timer <= 0) {
        const last = this.acidPools.length - 1;
        if (i !== last) this.acidPools[i] = this.acidPools[last];
        this.acidPools.pop();
        continue;
      }
      pool.tickTimer -= dt;
      if (pool.tickTimer <= 0) {
        pool.tickTimer = 0.45;
        const rSq = pool.radius * pool.radius;
        for (let ei = this.enemies.length - 1; ei >= 0; ei--) {
          const e = this.enemies[ei];
          if (!e) continue;
          if (e.isBoss && e.y > 10) {
            e.acidMeltTimer = Math.max(e.acidMeltTimer, 2.2);
            this.damageEnemy(e, pool.dmg, true, false, false, pool.lane, 0.5, true);
          } else if (e.lane === pool.lane) {
            const dx = e.x - pool.x;
            const dy = e.y - pool.y;
            if (dx * dx + dy * dy <= rSq) {
              e.acidMeltTimer = Math.max(e.acidMeltTimer, 2.2);
              this.damageEnemy(e, pool.dmg, true, false, false, pool.lane, 0.5, true);
            }
          }
        }
      }
    }

    // Мини-сингулярности Квантового Опустошителя (кап 2, тики 0.28с с 100% ДПС, distSq, 3 искры)
    this.updateMiniSingularities(dt);

    // Magnetic trap pull & shock
    if (this.magneticTrapTimer > 0) {
      this.magneticTrapTimer = Math.max(0, this.magneticTrapTimer - dt);
      this.magneticTrapTick -= dt;
      if (this.magneticTrapTick <= 0) {
        this.magneticTrapTick = 0.6;
        const trapProf = getSkillCombatProfile('magnetic_trap');
        const trapEff = getSkillEffectLevelMult(this.getSkillLevel('magnetic_trap'));
        const trapDmg = Math.round((24 + this.tacticalDamageLv * 5) * this.getSkillPowerMultiplier() * trapEff);
        for (const e of [...this.enemies]) {
          if (e.y > 30) {
            if (!e.isBoss) {
              e.slowTimer = Math.max(e.slowTimer, 1.0);
              e.y = Math.max(40, e.y + (290 - e.y) * (e.miniBoss ? 0.06 : 0.14));
            }
            const dmgFinal = e.isBoss || e.miniBoss ? Math.round(trapDmg * (1 + trapProf.bossBonusMult)) : trapDmg;
            this.damageEnemy(e, dmgFinal, true, false, false, e.lane, trapProf.armorPierce);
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
        this.laserSatelliteLane = ((lane + 1) % this.laneCount) as LaneIndex;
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

    // Auto Repair Drone (blocked from exceeding 1 HP in Glass Cannon Daily Rift) + Tier V ПВО-перехват с ответным залпом
    if (this.repairDroneTimer > 0) {
      this.repairDroneTimer = Math.max(0, this.repairDroneTimer - dt);
      this.repairDroneTickTimer -= dt;
      if (this.repairDroneTickTimer <= 0) {
        this.repairDroneTickTimer = 1.0;
        if (this.mission.dailyRift?.primaryId !== 'glass_cannon') {
          const heal = this.repairDroneAmt;
          this.bastionHp = Math.min(this.bastionMaxHp, this.bastionHp + heal);
          if (this.isBaseSiege && this.baseWallMaxHp > 0) {
            this.baseWallHp = Math.min(this.baseWallMaxHp, this.baseWallHp + Math.round(heal * 1.4));
          }
          this.spawnBurst(WORLD_W / 2, BASTION_Y - 12, '#34D399', 6);
          this.spawnFloatingText(WORLD_W / 2, BASTION_Y - 24, `+${heal} РЕМДРОН`, '#34D399', 0.85);
        }
        // ПВО-перехват подлетающих снарядов и ответный залп по ближайшему врагу/боссу
        let intercepted = 0;
        for (let bi = this.enemyBolts.length - 1; bi >= 0 && intercepted < 3; bi--) {
          const b = this.enemyBolts[bi];
          if (!b.destructible && b.y > 160) {
            this.spawnBurst(b.x, b.y, '#34D399', 4);
            this.enemyBolts.splice(bi, 1);
            intercepted += 1;
          }
        }
        const repProf = getSkillCombatProfile('auto_repair_drone');
        const repEff = getSkillEffectLevelMult(this.getSkillLevel('auto_repair_drone'));
        const salvoTarget = [...this.enemies].filter((e) => e.y > 20).sort((a, b) => b.y - a.y)[0];
        if (salvoTarget) {
          const salvoDmg = Math.round(
            (28 + this.tacticalDamageLv * 5) *
              this.getSkillPowerMultiplier() *
              repEff *
              (salvoTarget.isBoss || salvoTarget.miniBoss ? 1 + repProf.bossBonusMult : 1)
          );
          this.effects.push({
            kind: 'intercept_beam',
            timer: 0,
            duration: 0.2,
            x: WORLD_W / 2,
            y: BASTION_Y - 18,
            x2: salvoTarget.x,
            y2: salvoTarget.y,
            color: '#34D399',
          });
          this.damageEnemy(salvoTarget, salvoDmg, true, false, false, salvoTarget.lane, repProf.armorPierce);
        }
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
          const bossMod = activeBoss?.bossModules.find((m) => !m.destroyed && m.lane === bt.lane);
          const bossOnLane = Boolean(
            bossMod || (activeBoss && this.getBossHullLanes(activeBoss).includes(bt.lane))
          );
          if (laneEnemy || bossOnLane) {
            bt.timer = 1 / turretStats.fireRate;
            const btSpawnY = laneEnemy
              ? Math.min(BASTION_Y - 6, Math.max(bt.y - 10, laneEnemy.y + 20))
              : bt.y - 10;
            this.projectiles.push({
              id: this.entityCounter++,
              x: bt.x,
              y: btSpawnY,
              vx: 0,
              vy: -640,
              damage: Math.round(turretStats.damage * boostMult),
              isCrit: false,
              isIntercept: false,
              targetId: laneEnemy ? laneEnemy.id : activeBoss!.id,
              targetKind: bossMod ? 'boss_module' : 'enemy',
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

    // Paced onboarding tips in Mission 1-1 routed to top tactical HUD slot (zero Canvas clutter)
    if (this.mission.id === '1-1') {
      if (this.tutorialStep === 0 && this.elapsedTime >= 0.9) {
        this.tutorialStep = 1;
        this.callbacks.onTacticalNotification?.({
          tone: 'cyan',
          icon: 'bonus',
          text: 'Тапайте по линиям или свайпайте для смены цели',
          durationMs: 2400,
          priority: 2,
        });
      } else if (this.tutorialStep === 1 && this.elapsedTime >= 6.0) {
        this.tutorialStep = 2;
        this.callbacks.onTacticalNotification?.({
          tone: 'cyan',
          icon: 'bonus',
          text: 'Разбивайте кристаллы на поле для бонусов',
          durationMs: 2400,
          priority: 2,
        });
      } else if (this.tutorialStep === 2 && this.elapsedTime >= 11.5) {
        this.tutorialStep = 3;
        this.callbacks.onTacticalNotification?.({
          tone: 'cyan',
          icon: 'bonus',
          text: 'Применяйте навыки против щитов и групп врагов',
          durationMs: 2400,
          priority: 2,
        });
      }
    }

    if (this.bossWarningTimer > 0) {
      this.bossWarningTimer = Math.max(0, this.bossWarningTimer - realDt);
      if (this.bossWarningTimer <= 0) {
        this.bossWarningText = null;
      }
    }
    if (this.bossPhaseBannerTimer > 0) {
      this.bossPhaseBannerTimer = Math.max(0, this.bossPhaseBannerTimer - realDt);
      if (this.bossPhaseBannerTimer <= 0) {
        this.bossPhaseBannerText = null;
      }
    }

    if (this.heroMoveElapsed < this.heroMoveDuration) {
      this.heroMoveElapsed = Math.min(this.heroMoveDuration, this.heroMoveElapsed + realDt);
      const t = this.heroMoveElapsed / this.heroMoveDuration;
      const ease = t >= 1 ? 1 : 1 - Math.pow(2, -10 * t); // easeOutExpo
      this.heroX = this.heroMoveStartX + (this.heroMoveTargetX - this.heroMoveStartX) * ease;
    } else {
      this.heroX = this.getLaneCenters()[this.activeLane];
    }
    if (this.heroDashTrail) {
      this.heroDashTrail.timer += realDt;
      if (this.heroDashTrail.timer >= this.heroDashTrail.duration) {
        this.heroDashTrail = null;
      }
    }
    if (this.jammedSkill) {
      this.jammedSkill.remaining = Math.max(0, this.jammedSkill.remaining - realDt);
      if (this.jammedSkill.remaining <= 0) {
        this.jammedSkill = null;
      }
    }
    if (this.ewSabotageTimer > 0) {
      this.ewSabotageTimer = Math.max(0, this.ewSabotageTimer - realDt);
    }
    this.updateThrownMinions(dt);
    this.updateMiniBossEscort(dt);
    this.heroRecoil = Math.max(0, this.heroRecoil - dt * 18);
    this.weaponRecoil = Math.max(0, this.weaponRecoil - dt * 24);
    this.heroMuzzleFlash = Math.max(0, this.heroMuzzleFlash - dt * 9.0);
    this.weaponHeat = Math.max(0, this.weaponHeat - dt * 0.28);
    this.gatlingSpinAngle += dt * (4.5 + this.gatlingRampStacks * 1.45 + this.weaponHeat * 16);
    this.updateSupportHero(dt);

    const isRegularCampaignWave =
      !this.isBlitzMission &&
      this.mission.objectiveType !== 'defeat_boss' &&
      !this.mission.isEndless &&
      !this.mission.isDeepRaid &&
      !this.isBaseSiege;

    // On Blitz Breakthrough, never let the arena sit empty for >0.45s;
    // on regular campaign waves, preserve the 2.8-3.8s echelon pacing;
    // on boss/endless/siege waves, keep the fast dead-air trimmer.
    if (this.enemies.length === 0 && this.spawnQueue.length > 0) {
      const waitLeft = this.spawnQueue[0].time - this.waveElapsed;
      if (this.isBlitzMission) {
        if (waitLeft > 0.45) {
          const shift = waitLeft - 0.25;
          for (let qi = 0; qi < this.spawnQueue.length; qi++) {
            this.spawnQueue[qi].time -= shift;
          }
        }
      } else if (isRegularCampaignWave) {
        if (waitLeft > REGULAR_WAVE_PACING.maxEchelonGapSec) {
          const shift = waitLeft - 3.2;
          for (let qi = 0; qi < this.spawnQueue.length; qi++) {
            this.spawnQueue[qi].time -= shift;
          }
        }
      } else if (waitLeft > 1.15) {
        const shift = waitLeft - 0.9;
        for (let qi = 0; qi < this.spawnQueue.length; qi++) {
          this.spawnQueue[qi].time -= shift;
        }
      }
    }

    const maxConcurrentRegular =
      this.laneCount === 4
        ? REGULAR_WAVE_PACING.maxConcurrent4Lane
        : REGULAR_WAVE_PACING.maxConcurrent3Lane;
    const maxConcurrentBlitz =
      this.laneCount === 4
        ? BLITZ_BREAKTHROUGH_CONFIG.maxConcurrent4Lane
        : BLITZ_BREAKTHROUGH_CONFIG.maxConcurrent3Lane;
    const maxSimultaneousBlitzHeavies =
      this.laneCount === 4
        ? BLITZ_BREAKTHROUGH_CONFIG.maxSimultaneousHeavies4Lane
        : BLITZ_BREAKTHROUGH_CONFIG.maxSimultaneousHeavies3Lane;

    if (this.isBlitzMission && this.blitzOverflowHoldTimer > 0) {
      this.blitzOverflowHoldTimer = Math.max(0, this.blitzOverflowHoldTimer - dt);
      // Shift upcoming queue gently while holding overflow so we never dump a giant burst on resume
      for (let qi = 0; qi < this.spawnQueue.length; qi++) {
        this.spawnQueue[qi].time += dt;
      }
    }

    let spawnAttempts = 0;
    while (
      this.spawnQueue.length > 0 &&
      this.spawnQueue[0].time <= this.waveElapsed &&
      spawnAttempts < 12 &&
      (!this.isBlitzMission || this.blitzOverflowHoldTimer <= 0)
    ) {
      spawnAttempts += 1;
      const peek = this.spawnQueue[0];
      if (this.isBlitzMission) {
        let activeCount = 0;
        let activeHeavies = 0;
        for (let ei = 0; ei < this.enemies.length; ei++) {
          const en = this.enemies[ei];
          if (!en.isBoss) {
            activeCount += 1;
            if (this.isBlitzHeavyOrSapper(en.type)) activeHeavies += 1;
          }
        }
        // Защита от перегрузки экрана: мягкий лимит (9 на 3 линиях, 11 на 4 линиях) + короткая пауза 0.45с
        if (activeCount >= maxConcurrentBlitz) {
          this.blitzOverflowHoldTimer = BLITZ_BREAKTHROUGH_CONFIG.overflowPauseSec;
          break;
        }
        // Не более 1-2 тяжеловесов/сапёров одновременно на поле
        if (this.isBlitzHeavyOrSapper(peek.type) && activeHeavies >= maxSimultaneousBlitzHeavies) {
          const lightSwapIdx = this.spawnQueue.findIndex(
            (q, idx) => idx > 0 && !this.isBlitzHeavyOrSapper(q.type)
          );
          if (lightSwapIdx > 0) {
            const swapTime = peek.time;
            const lightItem = this.spawnQueue[lightSwapIdx];
            this.spawnQueue[0] = { ...lightItem, time: swapTime };
            this.spawnQueue[lightSwapIdx] = { ...peek, time: lightItem.time };
          } else {
            peek.time = this.waveElapsed + 0.5;
            this.spawnQueue.sort((a, b) => a.time - b.time);
            break;
          }
        }
      } else if (isRegularCampaignWave && !peek.type.startsWith('boss_')) {
        let activeRegular = 0;
        for (let ei = 0; ei < this.enemies.length; ei++) {
          if (!this.enemies[ei].isBoss) activeRegular += 1;
        }
        if (activeRegular >= maxConcurrentRegular && this.densityHoldElapsed < 4.2) {
          this.densityHoldElapsed += dt;
          break;
        }
      }

      const activePeek = this.spawnQueue[0];
      // Live 4-lane opposite-edge fast-enemy/Sapper guard (minimum 2.0s between lane 1 and lane 4)
      if (
        this.laneCount === 4 &&
        !activePeek.type.startsWith('boss_') &&
        this.isFastOrSapperEnemy(activePeek.type)
      ) {
        const minGap = FOUR_LANE_BALANCE.edgeFastSpawnMinGapSec;
        const tooSoonOn0 =
          activePeek.lane === 0 && this.elapsedTime - this.lastEdgeFastSpawnTime3 < minGap;
        const tooSoonOn3 =
          activePeek.lane === 3 && this.elapsedTime - this.lastEdgeFastSpawnTime0 < minGap;
        if (tooSoonOn0 || tooSoonOn3) {
          activePeek.time = this.waveElapsed + 0.3;
          this.spawnQueue.sort((a, b) => a.time - b.time);
          break;
        }
      }

      const next = this.spawnQueue.shift()!;
      this.densityHoldElapsed = 0;
      if (this.isBlitzMission) {
        this.spawnEnemy(next.type, next.lane, next.elite, { fromBlitzWave: true });
        this.blitzSpawnedCount += 1;
        if (
          !this.blitzFinalPushShown &&
          this.blitzTotalEnemies > 0 &&
          this.blitzSpawnedCount / this.blitzTotalEnemies >= BLITZ_BREAKTHROUGH_CONFIG.phase3Ratio
        ) {
          this.blitzFinalPushShown = true;
          soundEngine.bossWarning();
          this.callbacks.onCinematicAlert?.({
            title: 'ФИНАЛЬНЫЙ НАТИСК',
            subtitle: 'Максимальная плотность потока — удержите рубеж!',
            tone: 'crimson',
            durationMs: 1450,
          });
          this.callbacks.onTacticalNotification?.({
            tone: 'crimson',
            icon: 'alert',
            text: 'Финальный натиск · последний шквал врагов!',
            durationMs: 2400,
            priority: 5,
          });
        }
      } else {
        this.spawnEnemy(next.type, next.lane, next.elite);
      }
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
        this.spawnEnemy('scout', this.randomLane(), false);
      }
    }

    // Hero auto-firing (strictly along activeLane; disabled during Stun debuff or Boss defeat)
    if (this.heroDebuffs.stun <= 0 && !this.hasTriggeredBossDefeat) {
      this.heroFireTimer -= dt;
      if (this.heroFireTimer <= 0) {
        const fired = this.tryFireHero();
        if (fired) {
          this.heroWaitingForTarget = false;
          this.heroFireTimer = 1 / this.getHeroFireRate();
        } else {
          this.heroWaitingForTarget = true;
          this.heroFireTimer = this.interceptActiveTimer > 0 ? 0 : 0.04;
        }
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

    // Solar flare only jams auto-turrets & halves Overdrive charge (no positive burn on enemies)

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
    if (this.ended || this.hasTriggeredBossDefeat || this.bossDefeatCinematic?.active) return;
    if (this.catchDeadBosses()) return;

    this.updateEnemyBolts(dt);
    if (this.ended || this.hasTriggeredBossDefeat || this.bossDefeatCinematic?.active) return;
    if (this.catchDeadBosses()) return;

    this.updateProjectiles(dt);
    if (this.ended || this.hasTriggeredBossDefeat || this.bossDefeatCinematic?.active) return;
    if (this.catchDeadBosses()) return;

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

    if (this.catchDeadBosses()) return;
    if (this.ended || this.hasTriggeredBossDefeat || this.bossDefeatCinematic?.active) return;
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
          this.callbacks.onTacticalNotification?.({
            tone: 'violet',
            icon: 'anomaly',
            text: 'Ионная буря · враги ускорены на 25%',
            durationMs: 2200,
            priority: 3,
          });
        }
      }
    } else if (mod === 'overheat' || mod === 'cryo_storm' || mod === 'polarity_shift' || mod === 'conveyor') {
      this.specialLaneTimer -= dt;
      if (this.specialLaneTimer <= 0) {
        const candidates = this.getAllLanes().filter((l) => l !== this.specialLane);
        this.specialLane = candidates[Math.floor(Math.random() * candidates.length)];
        this.specialLaneTimer = mod === 'overheat' ? 10 : mod === 'conveyor' ? 12 : 9;
      }
    } else if (mod === 'lava_eruptions') {
      this.lavaWarnTimer -= dt;
      if (this.lavaWarnTimer <= 0) {
        const lavaLane = this.specialLane ?? 1;
        this.effects.push({ kind: 'boss_slam', timer: 0, duration: 0.45, lane: lavaLane, color: '#F97316' });
        this.triggerShake(5);
        if (this.activeLane === lavaLane) {
          this.damageBastion(Math.round(8 + this.sector.id));
        }
        const candidates = this.getAllLanes().filter((l) => l !== lavaLane);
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
        this.modHazardTimer = 12.0;
        for (let ti = 0; ti < this.turretLanes.length; ti++) {
          this.turretStunTimers[ti] = Math.max(this.turretStunTimers[ti] || 0, 2.5);
        }
        if (this.turretLanes.length > 0) {
          soundEngine.empBlast();
          this.callbacks.onTacticalNotification?.({
            tone: 'violet',
            icon: 'anomaly',
            text: 'Помехи минного поля · автотурели заглушены (2.5с)',
            durationMs: 2200,
            priority: 3,
          });
        }
      }
    } else if (mod === 'meteor_shower') {
      this.modHazardTimer -= dt;
      if (this.modHazardTimer <= 0) {
        this.modHazardTimer = 6.5;
        const lane = this.randomLane();
        const my = HERO_Y - 18;
        const mx = this.getLaneCenters()[lane];
        this.effects.push({ kind: 'meteor_strike', timer: 0, duration: 0.45, x: mx, y: my, color: '#FB923C' });
        this.spawnBurst(mx, my, '#FB923C', 14);
        if (this.activeLane === lane) {
          this.damageBastion(Math.round(8 + this.sector.id));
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
          this.callbacks.onTacticalNotification?.({
            tone: 'violet',
            icon: 'anomaly',
            text: 'Аномалия времени · враги ускорены на 20%',
            durationMs: 2200,
            priority: 3,
          });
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
          this.callbacks.onTacticalNotification?.({
            tone: 'violet',
            icon: 'anomaly',
            text: 'Солнечная вспышка · турели заглушены, Овердрайв −50%',
            durationMs: 2300,
            priority: 3,
          });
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
          this.callbacks.onTacticalNotification?.({
            tone: 'violet',
            icon: 'anomaly',
            text: 'Квантовый шквал · враги ускорены на 15%',
            durationMs: 2200,
            priority: 3,
          });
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
          this.callbacks.onTacticalNotification?.({
            tone: 'violet',
            icon: 'anomaly',
            text: 'Призматический всплеск · враги ускорены на 20%',
            durationMs: 2200,
            priority: 3,
          });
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
          this.callbacks.onTacticalNotification?.({
            tone: 'violet',
            icon: 'anomaly',
            text: 'Импульс сингулярности · враги ускорены на 15%',
            durationMs: 2200,
            priority: 3,
          });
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
          this.callbacks.onTacticalNotification?.({
            tone: 'violet',
            icon: 'anomaly',
            text: 'Магнитный импульс · перезарядка навыков −20%',
            durationMs: 2200,
            priority: 3,
          });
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
          this.callbacks.onTacticalNotification?.({
            tone: 'violet',
            icon: 'anomaly',
            text: 'Рой нанитов · враги регенерируют ОЗ',
            durationMs: 2200,
            priority: 3,
          });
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
          this.callbacks.onTacticalNotification?.({
            tone: 'violet',
            icon: 'anomaly',
            text: 'Багровый шторм · враги +22% скор., +15% урон',
            durationMs: 2300,
            priority: 3,
          });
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
          this.callbacks.onTacticalNotification?.({
            tone: 'violet',
            icon: 'anomaly',
            text: 'Хроно-разлом · враги ускорены на 25%',
            durationMs: 2200,
            priority: 3,
          });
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
          this.callbacks.onTacticalNotification?.({
            tone: 'violet',
            icon: 'anomaly',
            text: 'Коллапс Вечности · враги ускорены на 20%',
            durationMs: 2200,
            priority: 3,
          });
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
          this.specialLane = this.randomLane();
          this.specialLaneTimer = mod === 'act2_cryo_corona' ? 4.5 : 5.0;
        }
      }
    } else if (mod === 'act2_fleet_wreckage' || mod === 'act2_swarm_bastion') {
      // Pure debuff sectors: enemy speed (+12%) / enemy HP (+15%) active without free player item spawns
    } else if (mod === 'act2_plasma_storm' || mod === 'act2_supernova' || mod === 'act2_sun_shard') {
      this.modifierCycleTimer -= dt;
      if (this.modifierCycleTimer <= 0) {
        if (this.act2BurstActive) {
          this.act2BurstActive = false;
          this.modifierCycleTimer = mod === 'act2_supernova' ? 11 : 9.5;
        } else {
          this.act2BurstActive = true;
          this.modifierCycleTimer = 3.5;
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
          const lane = this.randomLane();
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
          const centers = this.getLaneCenters();
          for (const e of this.enemies) {
            const midL: LaneIndex = this.laneCount === 4 ? (e.lane < 2 ? 1 : 2) : 1;
            if (!e.isBoss && e.y > 40 && e.lane !== midL) {
              e.lane = midL;
              e.x = centers[midL];
            }
          }
        }
      }
    } else if (mod.startsWith('act3_')) {
      if (mod === 'act3_quantum_drift' || mod === 'act3_eclipse_corona') {
        this.specialLaneTimer -= dt;
        if (this.specialLaneTimer <= 0) {
          const candidates = this.getAllLanes().filter((l) => l !== this.specialLane);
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
        }
      }
    } else if (mod.startsWith('act4_')) {
      if (
        mod === 'act4_abyss_rift' ||
        mod === 'act4_eternity_edge' ||
        mod === 'act4_astral_monolith'
      ) {
        this.specialLaneTimer -= dt;
        if (this.specialLaneTimer <= 0) {
          const candidates = this.getAllLanes().filter((l) => l !== this.specialLane);
          this.specialLane = candidates[Math.floor(Math.random() * candidates.length)];
          this.specialLaneTimer = 8.0;
        }
      }
      this.modifierCycleTimer -= dt;
      if (this.modifierCycleTimer <= 0) {
        this.act4SurgeActive = !this.act4SurgeActive;
        this.modifierCycleTimer = this.act4SurgeActive ? 5.5 : 7.5;
        if (this.act4SurgeActive && mod === 'act4_collapse_field') {
          soundEngine.gravityShift();
          this.triggerGravityShift();
        } else if (this.act4SurgeActive && mod === 'act4_supernova_throne') {
          for (let ti = 0; ti < this.turretLanes.length; ti++) {
            this.turretStunTimers[ti] = Math.max(this.turretStunTimers[ti] || 0, 2.2);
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

    const centers = this.getLaneCenters();
    for (const e of this.enemies) {
      if (e.isBoss || e.y < 30) continue;
      const shiftDir = Math.random() > 0.5 ? 1 : -1;
      const nextLane = Math.max(0, Math.min(this.laneCount - 1, e.lane + shiftDir)) as LaneIndex;
      if (nextLane === e.lane) {
        e.lane = (e.lane === 0 ? 1 : e.lane === this.laneCount - 1 ? this.laneCount - 2 : 0) as LaneIndex;
      } else {
        e.lane = nextLane;
      }
      e.x = centers[e.lane];
    }
    this.callbacks.onTacticalNotification?.({
      tone: 'violet',
      icon: 'anomaly',
      text: 'Гравитационный сдвиг · смещение линий, навыки +40%',
      durationMs: 2200,
      priority: 3,
    });
  }

  /**
   * Enemies pulled into the dead center (WORLD_W / 2) on 4-lane maps sit between lanes 1 and 2,
   * so allow targeting and hitting them from BOTH middle lanes (1 and 2).
   */
  private isEnemyTargetableFromLane(e: EnemyEntity, lane: LaneIndex): boolean {
    if (e.lane === lane) return true;
    if (
      this.laneCount === 4 &&
      (lane === 1 || lane === 2) &&
      Math.abs(e.x - WORLD_W / 2) <= this.getLaneWidth() * 0.45
    ) {
      return true;
    }
    return false;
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
      .filter(
        (e) =>
          !e.isBoss &&
          this.isEnemyTargetableFromLane(e, lane) &&
          e.type === 'sapper' &&
          e.y > 410
      )
      .sort((a, b) => b.y - a.y)[0];
    if (urgentSapper) {
      return { enemy: urgentSapper };
    }

    const laneIceShard = this.enemyBolts
      .filter((b) => b.destructible && b.lane === lane && b.y > 10)
      .sort((a, b) => b.y - a.y)[0];

    const laneEnemies = this.enemies
      .filter(
        (e) =>
          !e.isBoss &&
          this.isEnemyTargetableFromLane(e, lane) &&
          e.y > -12 &&
          e.y <= BASTION_Y + 40 &&
          !(e.miniBoss && e.miniBoss.stealthTimer > 0)
      )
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

    // Check boss presence (destructible side modules, holo twin, decoy, orbit shields, or hull overlapping lane)
    const activeBoss = this.enemies.find((e) => e.isBoss && e.y > 10);
    if (activeBoss) {
      const mod = activeBoss.bossModules.find((m) => !m.destroyed && m.lane === lane);
      if (mod) {
        return { bossModule: { boss: activeBoss, mod } };
      }
      const centers = this.getLaneCenters();
      const laneX = centers[lane];
      const bo = activeBoss.bossOverhaul;
      if (bo) {
        if (bo.holoTwin && Math.abs(bo.holoTwin.x - laneX) < 42) {
          return { bossHull: activeBoss };
        }
        if (bo.decoy && Math.abs(bo.decoy.x - laneX) < 46) {
          return { bossHull: activeBoss };
        }
        for (const sh of bo.orbitShields) {
          const pos = this.getBossOrbitShieldPos(activeBoss, bo, sh);
          if (Math.abs(pos.x - laneX) < 38) {
            return { bossHull: activeBoss };
          }
        }
        const hullLanes = this.getBossHullLanes(activeBoss);
        if (!hullLanes.includes(lane)) {
          return null;
        }
      } else {
        const hullLanes = this.getBossHullLanes(activeBoss);
        if (!hullLanes.includes(lane)) {
          return null;
        }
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
      this.interceptCooldown =
        this.instantInterceptTimer > 0
          ? this.instantInterceptCooldownSec
          : this.interceptCooldownMax;
    }

    const isOverdrive = this.overdriveActiveTimer > 0;
    const forgeLv = this.progress.base?.buildings.weapon_forge || 0;
    const aimGlitched = this.heroDebuffs.aim_glitch > 0;
    const riftSwarmShields = this.mission.dailyRift?.tacticalId === 'swarm_shields';
    const critChance = aimGlitched
      ? 0
      : (isOverdrive ? 1.0 : 0.08 + (this.upgradeStacks['crit'] || 0) * 0.15 + forgeLv * 0.02) +
        (this.weapon.baseCritBonus || 0) +
        (this.coreOverchargeTimer > 0 ? 0.5 : 0) +
        (this.headhunterTimer > 0 ? 0.2 : 0) +
        (riftSwarmShields ? 0.1 : 0) +
        this.masteryBonuses.campaignCritChance;
    const isCrit = aimGlitched ? false : isIntercept || Math.random() < critChance;
    const chronoCritMult =
      this.mission.dailyRift?.tacticalId === 'chrono_glitch' && this.dailyRiftChronoActiveTimer > 0
        ? 2.0
        : 1.0;
    const baseCritMult =
      ((this.weapon.critDamageMult || 2.0) + this.masteryBonuses.campaignCritDamageBonus) *
      chronoCritMult;
    const interceptMult = this.instantInterceptTimer > 0 ? 2.25 : 1.8;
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
    const ricochets = (this.upgradeStacks['ricochet'] || 0) + (isOverdrive ? 1 : 0);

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
      this.weapon.id === 'rail_lance' || this.weapon.id === 'shadow_sniper' || this.weapon.id === 'tachyon_lance'
        ? 880
        : this.weapon.id === 'arc_projector' ||
            this.weapon.id === 'prism_laser' ||
            this.weapon.id === 'abyss_disruptor' ||
            this.weapon.id === 'pulsar_storm_gun' ||
            this.weapon.id === 'eternity_sovereign'
          ? 780
          : this.weapon.id === 'grav_mortar' ||
              this.weapon.id === 'acid_launcher' ||
              this.weapon.id === 'dark_star_cannon'
            ? 580
            : 680;
    const speed = isIntercept ? Math.max(baseSpeed, 880) : isOverdrive ? baseSpeed + 100 : baseSpeed;
    const shotX = this.getLaneCenters()[lane];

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
      const glitchVx = aimGlitched
        ? (Math.random() < 0.5 ? -1 : 1) * (145 + Math.random() * 145)
        : 0;
      const glitchOffsetX = aimGlitched ? (Math.random() - 0.5) * 10 : 0;
      this.projectiles.push({
        id: this.entityCounter++,
        x: shotX + bx + glitchOffsetX,
        y: HERO_Y + 12,
        vx: (salvoCount > 1 && !aimGlitched ? bx * 3.5 : 0) + glitchVx,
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
        splashRadius:
          this.weapon.splashRadius > 0
            ? Math.round(this.weapon.splashRadius * this.masteryBonuses.campaignAoeRadiusMult)
            : 0,
        splashMult:
          this.weapon.splashMult > 0
            ? this.weapon.splashMult * this.masteryBonuses.campaignAoeDamageMult
            : 0,
        weaponArcProc: bx === barrelOffsets[0] ? weaponArcProc : false,
        armorPierce: Math.min(
          1,
          this.weapon.armorPierce +
            (riftSwarmShields ? 0.1 : 0) +
            this.masteryBonuses.campaignArmorPierce
        ),
        hitIds: new Set(),
        color: projectileColor,
        fromTurret: false,
        fromOverdrive: isOverdrive,
        weaponId: this.weapon.id,
        homing: salvoCount > 1 && !aimGlitched,
        acidDuration: this.weapon.acidPoolDuration || this.weapon.burnPoolDuration,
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
      this.heroRecoil = 2.6;
      this.weaponRecoil = 5.4;
      this.weaponHeat = Math.min(1, this.weaponHeat + 0.24);
      this.heroMuzzleFlash = this.diamondWeaponLevel >= 5 ? 1.35 : 1.0;
      this.heroMuzzleColor = '#2DD4BF';
      soundEngine.interceptShot();
    } else {
      const isHeavyGun =
        this.weapon.id === 'rail_lance' ||
        this.weapon.id === 'shadow_sniper' ||
        this.weapon.id === 'grav_mortar' ||
        this.weapon.id === 'singularity_cannon' ||
        this.weapon.id === 'dark_star_cannon';
      const isMediumKick =
        this.weapon.id === 'plasma_scatter' ||
        this.weapon.id === 'acid_launcher' ||
        this.weapon.id === 'tachyon_lance' ||
        this.weapon.id === 'beyond_catalyst' ||
        this.weapon.id === 'abyss_disruptor' ||
        this.weapon.id === 'crimson_eclipse_blade' ||
        this.weapon.id === 'eternity_sovereign';
      this.heroRecoil = isHeavyGun ? 2.4 : isMediumKick ? 1.8 : 1.1;
      this.weaponRecoil = isHeavyGun ? 5.2 : isMediumKick ? 4.3 : 3.3;
      const heatStep =
        this.weapon.id === 'twin_gatling' || this.weapon.id === 'pulsar_storm_gun'
          ? 0.095
          : isHeavyGun
            ? 0.28
            : isMediumKick
              ? 0.2
              : 0.13;
      this.weaponHeat = Math.min(1, this.weaponHeat + heatStep);
      this.heroMuzzleFlash = this.diamondWeaponLevel >= 5 ? 1.35 : 1.0;
      this.heroMuzzleColor = projectileColor;
      const shotPan = ((this.activeLane + 0.5) / Math.max(1, this.laneCount) - 0.5) * 1.1;
      soundEngine.shot(isCrit, this.weapon.id, shotPan);
    }
    return true;
  }

  private triggerChainLightning(primary: EnemyEntity, stacks: number) {
    const chainTargets: EnemyEntity[] = [primary];
    const maxJumps = 2 + stacks;
    const maxDistSq = 215 * 215;
    let current = primary;

    // Однопроходный поиск ближайшей цели через distSq (без filter/sort и лишних массивов)
    for (let k = 0; k < maxJumps; k++) {
      let best: EnemyEntity | null = null;
      let bestDistSq = maxDistSq;
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (e.y <= 0 || chainTargets.includes(e)) continue;
        const dx = e.x - current.x;
        const dy = e.y - current.y;
        const dSq = dx * dx + dy * dy;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          best = e;
        }
      }
      if (!best) break;
      chainTargets.push(best);
      current = best;
    }

    if (chainTargets.length < 2) return;

    const arcDmg = Math.round(this.getHeroDamage() * (0.65 + stacks * 0.25));
    const pts: { x: number; y: number }[] = [];
    for (let i = 0; i < chainTargets.length; i++) {
      pts.push({ x: chainTargets[i].x, y: chainTargets[i].y });
    }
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

  private tryFireTurret(lane: LaneIndex, dmgMult = 0.6, color?: string): boolean {
    const laneEnemy = this.enemies
      .filter(
        (e) =>
          !e.isBoss &&
          this.isEnemyTargetableFromLane(e, lane) &&
          e.y > 0 &&
          e.y <= BASTION_Y + 40
      )
      .sort((a, b) => b.y - a.y)[0];
    const activeBoss = !laneEnemy ? this.enemies.find((e) => e.isBoss && e.y > 10) : undefined;
    const bossMod = activeBoss?.bossModules.find((m) => !m.destroyed && m.lane === lane);
    const bossOnLane = Boolean(
      bossMod || (activeBoss && this.getBossHullLanes(activeBoss).includes(lane))
    );

    if (!laneEnemy && !bossOnLane) return false;

    const startX = this.getLaneCenters()[lane];
    const startY = laneEnemy
      ? Math.min(BASTION_Y - 6, Math.max(HERO_Y - 16, laneEnemy.y + 22))
      : HERO_Y - 36;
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

    // Priority target selection across all lanes:
    // 1. Interactive field objects (energy crystals, EMP, repair pods)
    // 2. Destructible cryo shards near Bastion
    // 3. Dangerous priority enemies (sapper, sniper, medic, carrier) or closest threats
    // 4. Boss modules / boss vulnerable lane
    const centers = this.getLaneCenters();
    let targetX = centers[this.activeLane];
    let targetY = 260;
    let targetId = 0;
    let targetKind: ProjectileEntity['targetKind'] = 'enemy';
    let targetLane: LaneIndex = this.activeLane;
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
          targetX = centers[aliveMod.lane];
          targetY = activeBoss.y + 18;
          targetId = activeBoss.id;
          targetKind = 'boss_module';
        } else {
          targetLane = activeBoss.bossVulnerableLane ?? this.activeLane;
          targetX = centers[targetLane];
          targetY = activeBoss.y + 12;
          targetId = activeBoss.id;
          targetKind = 'enemy';
        }
      }
    }

    this.droneTargetPos = hasTarget ? { x: targetX, y: targetY } : null;
    const hoverX = hasTarget ? targetX : centers[this.activeLane];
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
      const droneShotY = Math.min(BASTION_Y - 6, Math.max(this.droneY - 10, targetY + 18));
      this.projectiles.push({
        id: this.entityCounter++,
        x: targetX,
        y: droneShotY,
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

  private updateDailyRift(dt: number) {
    const rift = this.mission.dailyRift;
    if (!rift) return;

    // 1. Glass Cannon strict invariant: Bastion HP locked at 1/1, Shield locked at 0
    if (rift.primaryId === 'glass_cannon') {
      this.bastionMaxHp = 1;
      if (this.bastionHp > 1) this.bastionHp = 1;
      this.bastionMaxShield = 0;
      this.bastionShield = 0;
      this.bastionShieldTimer = 0;
    }

    // 2. Overheat Mode: >2.5s on same lane overheats (-50% dmg); lane swap grants 1.2s +15% dmg
    if (rift.primaryId === 'overheat_mode') {
      if (this.dailyRiftSwapBoostTimer > 0) {
        this.dailyRiftSwapBoostTimer = Math.max(0, this.dailyRiftSwapBoostTimer - dt);
      }
      if (this.enemies.length > 0 || this.spawnQueue.length > 0) {
        this.dailyRiftLaneStayTimer += dt;
        if (this.dailyRiftLaneStayTimer >= 2.5 && !this.dailyRiftOverheated) {
          this.dailyRiftOverheated = true;
          this.spawnFloatingText(this.heroX, HERO_Y - 40, 'ПЕРЕГРЕВ -50%!', '#F97316', 1.0);
        }
      }
    }

    // 3. Adrenaline Sprint: stacks decay after 2.0s without kill
    if (rift.primaryId === 'adrenaline_sprint' && this.dailyRiftAdrenalineStacks > 0) {
      this.dailyRiftAdrenalineTimer -= dt;
      if (this.dailyRiftAdrenalineTimer <= 0) {
        this.dailyRiftAdrenalineStacks = 0;
        this.dailyRiftAdrenalineTimer = 0;
      }
    }

    // 4. Infected Lane: every 9s strictly 1 random lane warns 1.2s, then acid anomaly active 4.5s (-35% Hero fire rate, no enemy speed boost)
    if (rift.tacticalId === 'infected_lane') {
      if (this.dailyRiftInfectedWarnTimer > 0) {
        this.dailyRiftInfectedWarnTimer -= dt;
        if (this.dailyRiftInfectedWarnTimer <= 0) {
          this.dailyRiftInfectedWarnTimer = 0;
          this.dailyRiftInfectedActiveTimer = 4.5;
          const centers = this.getLaneCenters();
          for (const laneIdx of this.dailyRiftInfectedLanes) {
            const cx = centers[laneIdx];
            this.spawnFloatingText(cx, 120, 'ЗАРАЖЕНИЕ!', '#84CC16', 0.96);
          }
        }
      } else if (this.dailyRiftInfectedActiveTimer > 0) {
        this.dailyRiftInfectedActiveTimer -= dt;
        if (this.dailyRiftInfectedActiveTimer <= 0) {
          this.dailyRiftInfectedActiveTimer = 0;
          this.dailyRiftInfectedLanes = [];
          this.dailyRiftInfectedCycleTimer = 9.0;
        }
      } else if (this.enemies.length > 0 || this.spawnQueue.length > 0) {
        this.dailyRiftInfectedCycleTimer -= dt;
        if (this.dailyRiftInfectedCycleTimer <= 0) {
          const pool = [...this.getAllLanes()];
          const idx = Math.floor(Math.random() * pool.length);
          this.dailyRiftInfectedLanes = pool.length > 0 ? [pool[idx]] : [];
          this.dailyRiftInfectedWarnTimer = 1.2;
        }
      }
    }

    // 5. Gravity Shift Rift: every 6s warns 1.0s with directional arrows, then synchronously shifts regular enemies 1 lane
    if (rift.tacticalId === 'gravity_shift_rift') {
      if (this.dailyRiftGravWarnTimer > 0) {
        this.dailyRiftGravWarnTimer -= dt;
        if (this.dailyRiftGravWarnTimer <= 0) {
          this.dailyRiftGravWarnTimer = 0;
          this.dailyRiftGravCycleTimer = 6.0;
          const centers = this.getLaneCenters();
          const dir = this.dailyRiftGravDir;
          let shiftedAny = false;
          for (const e of this.enemies) {
            if (!e.isBoss && !e.miniBoss && e.y > 0) {
              const nextLane = (((e.lane + dir) % this.laneCount) + this.laneCount) % this.laneCount;
              e.lane = nextLane as LaneIndex;
              e.x = centers[e.lane];
              shiftedAny = true;
            }
          }
          if (shiftedAny) {
            soundEngine.gravityShift();
            this.spawnFloatingText(
              WORLD_W / 2,
              155,
              dir > 0 ? 'ГРАВИ-СДВИГ →' : '← ГРАВИ-СДВИГ',
              '#C084FC',
              1.05
            );
          }
        }
      } else if (this.enemies.length > 0) {
        this.dailyRiftGravCycleTimer -= dt;
        if (this.dailyRiftGravCycleTimer <= 0) {
          this.dailyRiftGravDir = Math.random() < 0.5 ? -1 : 1;
          this.dailyRiftGravWarnTimer = 1.0;
        }
      }
    }

    // 6. Arsenal Jam: every 12s blocks 1 random equipped skill for 5.0s; remaining skills gain +15% dmg
    if (rift.tacticalId === 'arsenal_jam' && this.equippedSkills.length > 0) {
      if (!this.jammedSkill && (this.enemies.length > 0 || this.spawnQueue.length > 0)) {
        this.dailyRiftJamCycleTimer -= dt;
        if (this.dailyRiftJamCycleTimer <= 0) {
          this.dailyRiftJamCycleTimer = 12.0;
          const picked =
            this.equippedSkills[Math.floor(Math.random() * this.equippedSkills.length)];
          this.jammedSkill = { skillId: picked, remaining: 5.0, duration: 5.0 };
          soundEngine.empBlast();
          this.spawnFloatingText(WORLD_W / 2, HERO_Y - 56, 'ПОМЕХИ! ДРУГИЕ НАВЫКИ +15%', '#FB7185', 1.02);
        }
      }
    }

    // 7. Commander Hunt: 2.5s breather between sequential Mini-Bosses #1 -> #2 -> #3
    if (rift.primaryId === 'commander_hunt' && this.dailyRiftNextCommanderTimer > 0) {
      this.dailyRiftNextCommanderTimer = Math.max(0, this.dailyRiftNextCommanderTimer - dt);
      if (this.dailyRiftNextCommanderTimer <= 0 && !this.ended) {
        const list = rift.commanderMiniBosses || [];
        const nextCfg = list[this.dailyRiftCommandersKilled];
        if (nextCfg) {
          this.spawnMiniBoss(nextCfg);
          this.callbacks.onCinematicAlert?.({
            title: `КОМАНДИР ${this.dailyRiftCommandersKilled + 1}/3`,
            subtitle: `${nextCfg.name} · ${nextCfg.archetypeLabel}`,
            tone: 'violet',
            durationMs: 1450,
          });
          this.callbacks.onTacticalNotification?.({
            tone: 'violet',
            icon: 'alert',
            text: `Командир ${this.dailyRiftCommandersKilled + 1}/3 · ${nextCfg.name}`,
            durationMs: 2400,
            priority: 4,
          });
          this.emitHud();
        }
      }
    }

    // 8. Bastion Corrosion: -1% max HP every 4s while wave is active (+2% HP every 5 kills in onEnemyKilled)
    if (
      rift.primaryId === 'bastion_corrosion' &&
      !this.ended &&
      (this.enemies.length > 0 || this.spawnQueue.length > 0)
    ) {
      this.dailyRiftCorrosionTimer -= dt;
      if (this.dailyRiftCorrosionTimer <= 0) {
        this.dailyRiftCorrosionTimer = 4.0;
        if (!this.adminGodMode) {
          const tickDmg = Math.max(1, Math.round(this.bastionMaxHp * 0.01));
          this.spawnFloatingText(WORLD_W / 2, BASTION_Y - 12, `−${tickDmg} КОРРОЗИЯ`, '#4ADE80', 0.88);
          this.damageBastion(tickDmg);
          if (this.ended) return;
        }
      }
    }

    // 9. Chrono Glitch: every 10s for 3s -> fireRate * 0.7, critMult * 2.0
    if (rift.tacticalId === 'chrono_glitch') {
      if (this.dailyRiftChronoActiveTimer > 0) {
        this.dailyRiftChronoActiveTimer = Math.max(0, this.dailyRiftChronoActiveTimer - dt);
        if (this.dailyRiftChronoActiveTimer <= 0) {
          this.dailyRiftChronoCycleTimer = 10.0;
        }
      } else if (this.enemies.length > 0 || this.spawnQueue.length > 0) {
        this.dailyRiftChronoCycleTimer -= dt;
        if (this.dailyRiftChronoCycleTimer <= 0) {
          this.dailyRiftChronoActiveTimer = 3.0;
          this.spawnFloatingText(this.heroX, HERO_Y - 46, 'ХРОНО-СБОЙ: КРИТ ×2!', '#C084FC', 1.0);
        }
      }
    }

    // 10. Stunning Storm: every 12s random lane warns 1.3s -> EMP bolt (aim_glitch 2.5s on hit, +12% Overdrive on dodge)
    if (rift.tacticalId === 'stunning_storm') {
      if (this.dailyRiftStormWarnTimer > 0 && this.dailyRiftStormLane !== null) {
        this.dailyRiftStormWarnTimer -= dt;
        if (this.dailyRiftStormWarnTimer <= 0) {
          const lane = this.dailyRiftStormLane;
          const cx = this.getLaneCenters()[lane];
          this.dailyRiftStormWarnTimer = 0;
          this.dailyRiftStormLane = null;
          this.dailyRiftStormCycleTimer = 12.0;

          soundEngine.empBlast();
          this.effects.push({
            kind: 'lightning_arc',
            timer: 0,
            duration: 0.28,
            points: [
              { x: cx, y: 12 },
              { x: cx + (Math.random() - 0.5) * 18, y: HERO_Y * 0.45 },
              { x: cx, y: HERO_Y + 6 },
            ],
            color: '#38BDF8',
          });
          this.spawnBurst(cx, HERO_Y, '#38BDF8', 12);

          if (this.activeLane === lane) {
            if (!this.adminGodMode) {
              this.heroDebuffs.aim_glitch = Math.max(this.heroDebuffs.aim_glitch, 2.5);
              this.spawnFloatingText(cx, HERO_Y - 42, 'ЭМИ: СБОЙ НАВЕДЕНИЯ!', '#38BDF8', 1.02);
            }
          } else {
            this.overdriveCharge = Math.min(100, this.overdriveCharge + 12);
            this.spawnFloatingText(this.heroX, HERO_Y - 42, 'УКЛОНЕНИЕ +12% ОВЕРДРАЙВА', '#67E8F9', 0.96);
          }
        }
      } else if (this.enemies.length > 0 || this.spawnQueue.length > 0) {
        this.dailyRiftStormCycleTimer -= dt;
        if (this.dailyRiftStormCycleTimer <= 0) {
          const lanes = this.getAllLanes();
          this.dailyRiftStormLane = lanes[Math.floor(Math.random() * lanes.length)] ?? 0;
          this.dailyRiftStormWarnTimer = 1.3;
        }
      }
    }

    // 11. Mirror Swarm: global 6s clock; elites gain golden -50% dmg shield for 1.5s every 6s
    if (rift.tacticalId === 'mirror_swarm') {
      this.dailyRiftMirrorClock = (this.dailyRiftMirrorClock + dt) % 6.0;
    }
  }

  private isDailyRiftMirrorActive(): boolean {
    return (
      this.mission.dailyRift?.tacticalId === 'mirror_swarm' &&
      this.dailyRiftMirrorClock >= 4.5
    );
  }

  private spawnMiniBoss(cfg: MiniBossConfig) {
    if (this.hasTriggeredBossDefeat || this.ended) return;
    const sectorId = this.mission.sectorId;
    const centers = this.getLaneCenters();
    const startLane = (this.laneCount === 4 ? 1 : 1) as LaneIndex;

    const rift = this.mission.dailyRift;
    let hp: number;
    let speed: number;
    let damage: number;
    let riftMaxEnergyShield = 0;

    if (rift) {
      const sc = rift.scaling;
      const huntMult = rift.primaryId === 'commander_hunt' ? 0.75 : 1.0;
      const chainMult = rift.tacticalId === 'chain_detonation' ? 1.45 : 1.0;
      const sniperHpMult = rift.primaryId === 'sniper_range' ? 1.35 : 1.0;
      hp = Math.max(480, Math.round(sc.baseMiniBossHp * huntMult * chainMult * sniperHpMult));
      const baseSpeed = 24;
      const mbSpeedMult = Math.min(
        1.65,
        rift.primaryId === 'hyper_accel' ? 1.55 : rift.primaryId === 'adrenaline_sprint' ? 1.15 : 1.0
      );
      speed = Math.min(sc.maxHeavySpeed, baseSpeed * mbSpeedMult);
      damage = Math.max(6, Math.round(sc.contactMobDamage * 1.15));
      if (rift.tacticalId === 'swarm_shields') {
        riftMaxEnergyShield = Math.max(60, Math.round(hp * 0.35));
      }
    } else {
      // Iron-clad balance: 35-45% of sector's main Boss HP
      const mainBossHp = getSectorMainBossBaseHp(sectorId) * getCampaignBossHpMult(sectorId);
      hp = Math.max(180, Math.round(mainBossHp * cfg.hpRatioOfSectorBoss));

      // Slow forward speed: ~36-43% of Scout speed, clamped so top->Bastion takes ~22-30 seconds
      const speedSectorOffset = Math.min(10, sectorId - 1);
      const scoutSpeed = (74 + speedSectorOffset * 5) * 1.035;
      speed = Math.min(28, Math.max(20, scoutSpeed * cfg.speedRatioOfScout));

      // Reduced Bastion contact/melee damage (-42% vs previous)
      const dmgScale = getCampaignEnemyDmgScale(sectorId, this.mission.numberInSector);
      damage = Math.max(6, Math.round(14 * dmgScale));
    }

    const startX = centers[startLane];
    const entity: EnemyEntity = {
      id: this.entityCounter++,
      type: 'commander',
      lane: startLane,
      x: startX,
      y: -36,
      hp,
      maxHp: hp,
      speed,
      radius: 25,
      damage,
      goldValue: cfg.bonusGold,
      hitFlash: 0,
      recoilY: 0,
      shieldFlash: 0,
      bayFlash: 0,
      slowTimer: 0,
      stunTimer: 0,
      attackCooldown: 1.5,
      specialCooldown: 3.0,
      sniperAimProgress: 0,
      elite: true,
      isBoss: false,
      riftEnergyShield: riftMaxEnergyShield > 0 ? riftMaxEnergyShield : undefined,
      riftMaxEnergyShield: riftMaxEnergyShield > 0 ? riftMaxEnergyShield : undefined,
      riftLastDamagedElapsed: this.elapsedTime,
      bossPhase: 1,
      bossPhaseTransitionTimer: 0,
      bossOverheatTimer: 0,
      bossHasPermanentVulnPattern: false,
      bossActiveAttackKind: null,
      bossFanSequence: [],
      bossFanIndex: 0,
      bossAttackCycleIndex: 0,
      bossName: cfg.name,
      bossTargetLane: startLane,
      bossMoveTimer: 0,
      telegraphLanes: [],
      telegraphTimer: 0,
      telegraphDuration: 0,
      summonCooldown: 0,
      bossModules: [],
      bossShieldedLanes: [],
      bossVulnerableLane: null,
      bossInvulnerable: false,
      bossPatternTimer: 0,
      bossRegenTimer: 0,
      bossCryoLane: null,
      bossShardTimer: 0,
      bossCastLabel: null,
      bossCastInterruptible: false,
      bossInterruptDamage: 0,
      bossInterruptThreshold: 0,
      bossHeliosStage: 0,
      bossReconfigFlash: 0,
      bossArmorShed: false,
      bossVoidNodesDeployed: false,
      vulnerableTimer: 0,
      vulnerableBonus: 0,
      hitCounter: 0,
      acidMeltTimer: 0,
      leechTimer: 0,
      bossSubPhase3: false,
      bossFastAttackCooldown: 99,
      bossFastTelegraphLane: null,
      bossFastTelegraphTimer: 0,
      bossFastTelegraphDuration: 0,
      bossFastDebuff: null,
      bossFastAttackSeq: 0,
      miniBoss: {
        config: cfg,
        hitBurstCounter: 0,
        evadeCd: 2.8,
        ghostAfterimage: null,
        roamCd: 2.6,
        moveStartX: startX,
        moveTargetX: startX,
        moveElapsed: 0.14,
        moveDuration: 0.14,
        retreatTimer: 0,
        meleeAttackCd: 0,
        rangedCd: 2.9,
        rangedChargeTimer: 0,
        rangedShotsLeft: 0,
        rangedShotInterval: 0,
        throwCd: 4.2,
        bayOpenTimer: 0,
        stealthCd: 5.5,
        stealthTimer: 0,
        invulnCd: 5.8,
        invulnTimer: 0,
        siphonCd: 6.2,
        siphonBeamTimer: 0,
        siphonTargetIds: [],
        jamCd: 6.5,
        reflectCd: 6.0,
        reflectTelegraphTimer: 0,
        reflectActiveTimer: 0,
        reflectDamageDealtInWindow: 0,
        castLabel: null,
        castProgress: 0,
      },
    };

    this.enemies.push(entity);
    this.hasTriggeredMiniBossDefeat = false;
    this.miniBossEscortTimer = 2.4;
    this.miniBossEscortSapperCd = 5.0;
    this.spawnBurst(startX, 24, cfg.accentColor, 18);
    this.spawnFloatingText(startX, 58, `МИНИ-БОСС: ${cfg.name.toUpperCase()}`, '#FDE047', 1.15);
    this.triggerShake(5.5);
  }

  private hasAliveMiniBoss(): boolean {
    if (this.hasTriggeredMiniBossDefeat || this.miniBossDefeated || this.miniBossDefeatTimer > 0) {
      return false;
    }
    return this.enemies.some((e) => Boolean(e.miniBoss) && e.hp > 0);
  }

  private getNextMiniBossEscortInterval(hasThrowMinions: boolean): number {
    const baseMin = this.laneCount >= 4 ? 3.5 : 3.8;
    const baseMax = this.laneCount >= 4 ? 4.5 : 4.8;
    const extra = hasThrowMinions ? 2.0 : 0;
    return baseMin + extra + Math.random() * (baseMax - baseMin);
  }

  private pickMiniBossEscortType(allowSapperThisTick: boolean): EnemyType {
    const sectorId = this.mission.sectorId;
    const hasAliveSapper = this.enemies.some((e) => e.type === 'sapper' && e.hp > 0);
    const hasAliveSniper = this.enemies.some((e) => e.type === 'sniper' && e.hp > 0);

    const missionTypes = new Set<EnemyType>();
    for (const wave of this.mission.waves) {
      for (const s of wave.spawns) {
        missionTypes.add(s.type);
      }
    }

    // Никогда не спавним элитных врагов, Джаггернаутов или двух Сапёров одновременно
    const canSpawnSapper =
      allowSapperThisTick &&
      !hasAliveSapper &&
      this.miniBossEscortSapperCd <= 0 &&
      (sectorId >= 2 || missionTypes.has('sapper'));

    const canSpawnSniper =
      !hasAliveSniper &&
      (sectorId >= 11 || missionTypes.has('sniper'));

    const canSpawnShield = sectorId >= 2 || missionTypes.has('shieldbearer');

    const roll = Math.random();
    if (canSpawnSapper && roll < 0.14) {
      return 'sapper';
    }
    if (canSpawnSniper && roll < (canSpawnSapper ? 0.25 : 0.13)) {
      return 'sniper';
    }
    if (canSpawnShield && roll < 0.48) {
      return 'shieldbearer';
    }
    return 'scout';
  }

  private updateMiniBossEscort(dt: number) {
    if (
      this.hasTriggeredMiniBossDefeat ||
      this.miniBossDefeated ||
      this.miniBossDefeatTimer > 0 ||
      this.hasTriggeredBossDefeat ||
      this.ended
    ) {
      return;
    }

    // Исключение для «Разлома дня»: сценарий «Охота на командиров» («Только мини-боссы»)
    if (this.mission.dailyRift?.primaryId === 'commander_hunt') return;

    const miniBoss = this.enemies.find((e) => Boolean(e.miniBoss) && e.hp > 0);
    if (!miniBoss || !miniBoss.miniBoss) return;
    if (miniBoss.y < 12) return;

    if (this.miniBossEscortSapperCd > 0) {
      this.miniBossEscortSapperCd = Math.max(0, this.miniBossEscortSapperCd - dt);
    }

    const abilities = miniBoss.miniBoss.config.abilities;
    const hasThrowMinions = abilities.includes('throw_minions');

    // Жёсткий лимит обычных врагов рядом с Мини-боссом: 3 (3 линии) / 4 (4 линии), -1 при throw_minions
    const baseCap = this.laneCount >= 4 ? 4 : 3;
    const escortCap = Math.max(1, baseCap - (hasThrowMinions ? 1 : 0));

    const regularMobs = this.enemies.filter((e) => !e.isBoss && !e.miniBoss && e.hp > 0);
    // Если лимит достигнут — ставим таймер на паузу до освобождения места
    if (regularMobs.length >= escortCap) {
      return;
    }

    this.miniBossEscortTimer -= dt;
    if (this.miniBossEscortTimer > 0) return;

    const freeSlots = escortCap - regularMobs.length;
    const desiredCount = Math.random() < 0.55 ? 2 : 1;
    const spawnCount = Math.min(freeSlots, desiredCount);

    const allLanes = this.getAllLanes();
    const usedLanesThisTick = new Set<LaneIndex>();
    let spawnedSapperThisTick = false;

    for (let k = 0; k < spawnCount; k++) {
      // Предпочитаем свободные дорожки (не дорожку Мини-босса), чтобы не прикрывать его «живым щитом»
      const nonBossLanes = allLanes.filter((l) => l !== miniBoss.lane && !usedLanesThisTick.has(l));
      const freeTopNonBoss = nonBossLanes.filter(
        (l) => !regularMobs.some((m) => m.lane === l && m.y < 210)
      );
      const lanePool =
        freeTopNonBoss.length > 0
          ? freeTopNonBoss
          : nonBossLanes.length > 0
            ? nonBossLanes
            : allLanes.filter((l) => !usedLanesThisTick.has(l));

      const pickedLane =
        lanePool.length > 0
          ? lanePool[Math.floor(Math.random() * lanePool.length)]
          : allLanes[Math.floor(Math.random() * allLanes.length)];

      usedLanesThisTick.add(pickedLane);

      const escortType = this.pickMiniBossEscortType(!spawnedSapperThisTick);
      if (escortType === 'sapper') {
        spawnedSapperThisTick = true;
        this.miniBossEscortSapperCd = 12 + Math.random() * 3;
      }

      this.spawnEnemy(escortType, pickedLane, false, {
        hpMult: 0.75,
        suppressDuplication: true,
      });
    }

    this.miniBossEscortTimer = this.getNextMiniBossEscortInterval(hasThrowMinions);
  }

  private updateThrownMinions(dt: number) {
    for (let i = this.thrownMinions.length - 1; i >= 0; i--) {
      const arc = this.thrownMinions[i];
      arc.elapsed += dt;
      if (arc.elapsed >= arc.duration) {
        this.thrownMinions.splice(i, 1);
        if (!this.hasTriggeredBossDefeat && !this.hasTriggeredMiniBossDefeat && !this.ended && this.enemies.length < 44) {
          this.spawnMinionAt('scout', arc.targetLane, Math.max(40, Math.min(BASTION_Y - 120, arc.targetY)));
          const landed = this.enemies[this.enemies.length - 1];
          if (landed && !landed.isBoss && !landed.miniBoss) {
            landed.hp = Math.max(12, Math.round(landed.hp * 0.62));
            landed.maxHp = landed.hp;
          }
          this.spawnBurst(arc.targetX, arc.targetY, arc.color, 9);
        }
      }
    }
  }

  private shiftMiniBossLane(e: EnemyEntity, targetLane: LaneIndex, duration = 0.14) {
    const mb = e.miniBoss;
    if (!mb || targetLane === e.lane) return;
    const centers = this.getLaneCenters();
    mb.ghostAfterimage = { x: e.x, y: e.y, alpha: 0.92 };
    e.lane = targetLane;
    mb.moveStartX = e.x;
    mb.moveTargetX = centers[targetLane];
    mb.moveElapsed = 0;
    mb.moveDuration = duration;
  }

  private updateMiniBoss(
    e: EnemyEntity,
    dt: number,
    actionDt: number,
    slowMult: number,
    indexInEnemies: number
  ) {
    const mb = e.miniBoss!;
    const abilities = mb.config.abilities;
    const centers = this.getLaneCenters();

    // Smooth horizontal lane dash / roam
    if (mb.moveElapsed < mb.moveDuration) {
      mb.moveElapsed = Math.min(mb.moveDuration, mb.moveElapsed + dt);
      const t = mb.moveElapsed / mb.moveDuration;
      const ease = 1 - Math.pow(1 - t, 3);
      e.x = mb.moveStartX + (mb.moveTargetX - mb.moveStartX) * ease;
    } else {
      e.x = centers[e.lane];
    }

    if (mb.ghostAfterimage) {
      mb.ghostAfterimage.alpha = Math.max(0, mb.ghostAfterimage.alpha - dt * 2.2);
      if (mb.ghostAfterimage.alpha <= 0) mb.ghostAfterimage = null;
    }

    // Cooldowns tick down
    mb.evadeCd = Math.max(0, mb.evadeCd - actionDt);
    mb.roamCd = Math.max(0, mb.roamCd - actionDt);
    mb.meleeAttackCd = Math.max(0, mb.meleeAttackCd - actionDt);
    mb.rangedCd = Math.max(0, mb.rangedCd - actionDt);
    mb.throwCd = Math.max(0, mb.throwCd - actionDt);
    mb.bayOpenTimer = Math.max(0, mb.bayOpenTimer - dt);
    mb.stealthCd = Math.max(0, mb.stealthCd - actionDt);
    mb.invulnCd = Math.max(0, mb.invulnCd - actionDt);
    mb.siphonCd = Math.max(0, mb.siphonCd - actionDt);
    mb.jamCd = Math.max(0, mb.jamCd - actionDt);
    mb.reflectCd = Math.max(0, mb.reflectCd - actionDt);

    mb.castLabel = null;
    mb.castProgress = 0;

    // Active timers
    if (mb.stealthTimer > 0) {
      mb.stealthTimer = Math.max(0, mb.stealthTimer - dt);
      if (mb.stealthTimer <= 0) {
        this.spawnBurst(e.x, e.y, '#C084FC', 10);
      }
    }

    if (mb.invulnTimer > 0) {
      mb.invulnTimer = Math.max(0, mb.invulnTimer - dt);
      mb.castLabel = 'ЭНЕРГОСФЕРА';
      mb.castProgress = mb.invulnTimer / 2.25;
      if (mb.invulnTimer <= 0) {
        // Post-shield 2s vulnerability window (+20% damage)
        e.vulnerableTimer = Math.max(e.vulnerableTimer, 2.0);
        e.vulnerableBonus = Math.max(e.vulnerableBonus, 0.2);
        this.spawnBurst(e.x, e.y, '#34D399', 10);
        this.spawnFloatingText(e.x, e.y - 24, 'УЯЗВИМ +20%!', '#34D399', 0.98);
      }
    }

    if (mb.reflectTelegraphTimer > 0) {
      mb.reflectTelegraphTimer = Math.max(0, mb.reflectTelegraphTimer - dt);
      mb.castLabel = 'ОТРАЖЕНИЕ!';
      mb.castProgress = 1 - mb.reflectTelegraphTimer / 1.0;
      if (mb.reflectTelegraphTimer <= 0) {
        mb.reflectActiveTimer = 2.2;
        mb.reflectDamageDealtInWindow = 0;
        soundEngine.hitShield();
        this.spawnBurst(e.x, e.y, '#F43F5E', 12);
      }
    } else if (mb.reflectActiveTimer > 0) {
      mb.reflectActiveTimer = Math.max(0, mb.reflectActiveTimer - dt);
      mb.castLabel = 'ОТРАЖЕНИЕ';
      mb.castProgress = mb.reflectActiveTimer / 2.2;
    }

    // Active Ally Siphon channel (can be interrupted if player kills donors!)
    if (mb.siphonBeamTimer > 0) {
      mb.siphonBeamTimer = Math.max(0, mb.siphonBeamTimer - dt);
      mb.castLabel = 'ВАМПИРИЗМ';
      mb.castProgress = 1 - mb.siphonBeamTimer / 1.3;
      const aliveDonors = mb.siphonTargetIds
        .map((id) => this.enemies.find((o) => o.id === id))
        .filter((o): o is EnemyEntity => Boolean(o && o.hp > 0));
      if (aliveDonors.length === 0) {
        mb.siphonBeamTimer = 0;
        mb.siphonTargetIds = [];
        this.spawnFloatingText(e.x, e.y - 24, 'ЛЕЧЕНИЕ СОРВАНО!', '#34D399', 0.96);
      } else if (mb.siphonBeamTimer <= 0) {
        let totalHeal = 0;
        for (const donor of aliveDonors) {
          const drain = Math.min(donor.hp, Math.round(donor.maxHp * 0.75));
          donor.hp -= drain;
          totalHeal += Math.round(e.maxHp * 0.055);
          this.spawnBurst(donor.x, donor.y, '#F43F5E', 8);
          if (donor.hp <= 0) {
            donor.hp = 0;
            this.onEnemyDefeated(donor);
          }
        }
        const cappedHeal = Math.min(Math.round(e.maxHp * 0.11), totalHeal);
        if (cappedHeal > 0) {
          e.hp = Math.min(e.maxHp, e.hp + cappedHeal);
          soundEngine.medicHeal();
          this.spawnBurst(e.x, e.y, '#34D399', 10);
          this.spawnFloatingText(e.x, e.y - 26, `+${cappedHeal} ОЗ`, '#34D399', 1.0);
        }
        mb.siphonTargetIds = [];
      }
    }

    // Ranged Burst telegraph & volley
    let pausedForCast = false;
    if (mb.rangedChargeTimer > 0) {
      pausedForCast = true;
      mb.rangedChargeTimer = Math.max(0, mb.rangedChargeTimer - actionDt);
      mb.castLabel = 'ОБСТРЕЛ';
      mb.castProgress = 1 - mb.rangedChargeTimer / MINI_BOSS_RANGED_CHARGE_DURATION;
      if (mb.rangedChargeTimer <= 0) {
        mb.rangedShotsLeft = 3;
        mb.rangedShotInterval = 0;
      }
    } else if (mb.rangedShotsLeft > 0) {
      pausedForCast = true;
      mb.rangedShotInterval -= actionDt;
      if (mb.rangedShotInterval <= 0) {
        mb.rangedShotsLeft -= 1;
        mb.rangedShotInterval = 0.16;
        // -30% reduced ranged burst damage vs previous tuning
        const shotDmg = Math.max(4, Math.round(e.damage * 0.48));
        this.enemyBolts.push({
          x: e.x + (Math.random() - 0.5) * 10,
          y: e.y + e.radius * 0.7,
          vy: 290,
          damage: shotDmg,
          color: '#FB7185',
          radius: 5.5,
          lane: e.lane,
          kind: 'plasma',
        });
        this.spawnBurst(e.x, e.y + e.radius * 0.7, '#FB7185', 4);
      }
    }

    // Slow, steady forward advance toward Bastion (no melee_strike sprint)
    if (mb.retreatTimer > 0) {
      mb.retreatTimer = Math.max(0, mb.retreatTimer - dt);
      e.y = Math.max(46, e.y - 125 * dt);
    } else if (!pausedForCast && e.y < BASTION_Y - 18) {
      e.y = Math.min(BASTION_Y - 18, e.y + e.speed * slowMult * dt);
    }

    // Trigger abilities once Mini-Boss is well inside the battlefield
    if (e.y > 55 && e.y < BASTION_Y - 30) {
      // 1. Agile Roam (snappy 0.15s lane shifts + occasional 30-50px short hop back)
      if (abilities.includes('agile_roam') && mb.roamCd <= 0 && !pausedForCast) {
        const otherLanes = this.getAllLanes().filter((l) => l !== e.lane);
        if (otherLanes.length > 0) {
          const nextLane = otherLanes[Math.floor(Math.random() * otherLanes.length)];
          this.shiftMiniBossLane(e, nextLane, 0.15);
          if (e.y > 160 && Math.random() < 0.4) {
            mb.retreatTimer = 0.28 + Math.random() * 0.12; // ~35-50px brief hop back
          }
          mb.roamCd = 2.4 + Math.random() * 0.9;
        }
      } else if (mb.roamCd <= 0 && !pausedForCast) {
        // Baseline snappy sidestep even without agile_roam
        const adj: LaneIndex[] = [];
        if (e.lane > 0) adj.push((e.lane - 1) as LaneIndex);
        if (e.lane < this.laneCount - 1) adj.push((e.lane + 1) as LaneIndex);
        if (adj.length > 0) {
          this.shiftMiniBossLane(e, adj[Math.floor(Math.random() * adj.length)], 0.16);
        }
        mb.roamCd = 4.2 + Math.random() * 1.2;
      }

      // 2. Ranged Burst (snappy 0.64s red telegraph)
      if (abilities.includes('ranged_burst') && mb.rangedCd <= 0 && !pausedForCast && mb.stealthTimer <= 0) {
        mb.rangedChargeTimer = MINI_BOSS_RANGED_CHARGE_DURATION;
        mb.rangedCd = 4.5 + Math.random() * 1.0;
      }

      // 3. Throw Minions (parabolic arc with shadow to 2-3 random lanes)
      if (abilities.includes('throw_minions') && mb.throwCd <= 0 && this.enemies.length < 36) {
        const count = this.laneCount === 4 ? 3 : 2;
        const allLanes = this.getAllLanes();
        for (let k = 0; k < count; k++) {
          const lane = allLanes[Math.floor(Math.random() * allLanes.length)];
          const targetY = Math.min(BASTION_Y - 135, Math.max(95, e.y + 40 + Math.random() * 90));
          this.thrownMinions.push({
            startX: e.x,
            startY: e.y,
            targetX: centers[lane],
            targetY,
            targetLane: lane,
            elapsed: 0,
            duration: 0.78 + k * 0.1,
            color: mb.config.accentColor,
          });
        }
        mb.bayOpenTimer = 1.0;
        mb.throwCd = 7.4;
        this.spawnBurst(e.x, e.y, '#34D399', 10);
        this.spawnFloatingText(e.x, e.y - 24, 'СБРОС РОЯ!', '#6EE7B7', 0.96);
      }

      // 4. Stealth Cloak (CD >= 8.5s, 2.4s full invisibility; AoE skills break it)
      if (
        abilities.includes('stealth_cloak') &&
        mb.stealthCd <= 0 &&
        mb.stealthTimer <= 0 &&
        mb.rangedChargeTimer <= 0
      ) {
        mb.stealthTimer = 2.4;
        mb.stealthCd = 8.8;
        soundEngine.phaseBlink();
        this.spawnBurst(e.x, e.y, '#A855F7', 12);
        this.spawnFloatingText(e.x, e.y - 24, 'НЕВИДИМОСТЬ!', '#D8B4FE', 0.96);
      }

      // 5. Invulnerability Shell (CD >= 8.5s, 2.25s gold dome -> 2s +20% vuln)
      if (abilities.includes('invuln_shell') && mb.invulnCd <= 0 && mb.invulnTimer <= 0) {
        mb.invulnTimer = 2.25;
        mb.invulnCd = 8.6;
        soundEngine.hitShield();
        this.spawnBurst(e.x, e.y, '#FDE047', 12);
        this.spawnFloatingText(e.x, e.y - 24, 'ЭНЕРГОСФЕРА!', '#FEF08A', 0.96);
      }

      // 6. Ally Siphon (CD >= 8.0s, triggers when HP < 75% and regular allies exist)
      if (
        abilities.includes('ally_siphon') &&
        mb.siphonCd <= 0 &&
        mb.siphonBeamTimer <= 0 &&
        e.hp < e.maxHp * 0.75
      ) {
        const donors = this.enemies
          .filter((o) => o.id !== e.id && !o.isBoss && !o.miniBoss && o.y > 10 && o.hp > 0)
          .sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y))
          .slice(0, 2);
        if (donors.length > 0) {
          mb.siphonTargetIds = donors.map((d) => d.id);
          mb.siphonBeamTimer = 1.3;
          mb.siphonCd = 8.4;
          this.spawnFloatingText(e.x, e.y - 24, 'СИФОН СОЮЗНИКОВ!', '#FB7185', 0.95);
        }
      }

      // 7. Skill Jam (blocks 1 random equipped Hero skill for 4.5s)
      if (abilities.includes('skill_jam') && mb.jamCd <= 0 && !this.jammedSkill) {
        const pool = this.progress.equippedSkills.slice(0, 3);
        if (pool.length > 0) {
          const picked = pool[Math.floor(Math.random() * pool.length)];
          this.jammedSkill = { skillId: picked, remaining: 4.5, duration: 4.5 };
          mb.jamCd = 9.5;
          this.spawnBurst(e.x, e.y, '#EF4444', 12);
          this.spawnFloatingText(e.x, e.y - 24, 'ВЗЛОМ НАВЫКА!', '#FCA5A5', 0.98);
          this.emitHud();
        }
      }

      // 9. Melee Strike mid-field lunge (gives melee_strike real combat impact before Bastion contact)
      if (
        abilities.includes('melee_strike') &&
        e.y >= 220 &&
        e.y < BASTION_Y - 120 &&
        mb.roamCd <= 0
      ) {
        mb.roamCd = 3.2;
        e.y = Math.min(HERO_Y - 42, e.y + 48);
        e.meleeFlash = 1;
        this.spawnBurst(e.x, e.y, '#FB7185', 8);
        this.spawnFloatingText(e.x, e.y - 24, 'ВЫПАД!', '#FDA4AF', 0.92);
      }

      // 8. Damage Reflect (CD >= 8.5s, 1.0s warning -> 2.2s active, capped <= 7% Bastion HP)
      if (
        abilities.includes('damage_reflect') &&
        mb.reflectCd <= 0 &&
        mb.reflectTelegraphTimer <= 0 &&
        mb.reflectActiveTimer <= 0
      ) {
        mb.reflectTelegraphTimer = 1.0;
        mb.reflectCd = 8.8;
        this.spawnFloatingText(e.x, e.y - 30, 'ОТРАЖЕНИЕ!', '#FDE047', 1.08);
      }
    }

    // Reached Bastion front line: hold position and strike at a snappy 1.5s interval
    if (e.y >= BASTION_Y - 18) {
      e.y = BASTION_Y - 18;
      if (mb.meleeAttackCd <= 0) {
        const strikeMult = abilities.includes('melee_strike') ? 1.35 : 1.0;
        this.damageBastion(Math.max(4, Math.round(e.damage * strikeMult)));
        mb.meleeAttackCd = 1.5;
        e.recoilY = -6;
        this.triggerShake(4.8);
        this.spawnBurst(e.x, BASTION_Y - 10, '#F43F5E', 10);
        if (abilities.includes('melee_strike')) {
          this.spawnFloatingText(e.x, BASTION_Y - 34, 'УДАР ВБЛИЗИ!', '#FB7185', 0.98);
        }
      }
      if (e.hp <= 0) {
        this.enemies.splice(indexInEnemies, 1);
        this.onEnemyDefeated(e);
      }
    }
  }

  private updateEnemies(dt: number) {
    const stormSpeedMult =
      (this.ionStormActive ? 1.25 : 1.0) *
      (this.timeAnomalyActive ? 1.2 : 1.0) *
      (this.quantumResonanceActive ? 1.15 : 1.0) *
      (this.prismOverclockActive ? 1.2 : 1.0) *
      (this.singularitySurgeActive ? 1.15 : 1.0) *
      (this.crimsonOverdriveActive ? 1.22 : 1.0) *
      (this.chronoRiftActive ? 1.25 : 1.0) *
      (this.eternityCollapseActive ? 1.2 : 1.0) *
      (this.sector.modifierType === 'tailwind_storm' ? 1.12 : 1.0) *
      (this.sector.modifierType === 'act2_fleet_wreckage' ? 1.12 : 1.0) *
      (this.sector.modifierType === 'act2_quantum_seam' && this.act2BurstActive ? 1.15 : 1.0) *
      (this.sector.modifierType === 'act2_resonance_tunnel' && this.act2BurstActive ? 1.15 : 1.0) *
      (this.sector.modifierType === 'act2_cyber_necropolis' ? 1.12 : 1.0) *
      (this.sector.modifierType === 'act2_entropy_limit' ? 1.15 : 1.0) *
      (this.sector.modifierType === 'act2_singularity_source' ? 1.12 : 1.0) *
      (this.sector.modifierType === 'act3_quantum_drift' && this.act3SurgeActive ? 1.15 : 1.0) *
      (this.sector.modifierType === 'act3_void_tides' && this.act3SurgeActive ? 1.16 : 1.0) *
      (this.sector.modifierType === 'act3_tachyon_surge' ? 1.15 : 1.0) *
      (this.sector.modifierType === 'act3_omega_nexus' && this.act3SurgeActive ? 1.18 : 1.0) *
      (this.sector.modifierType === 'act3_beyond_horizon' ? 1.14 : 1.0) *
      (this.sector.modifierType === 'act4_astral_storm' && this.act4SurgeActive ? 1.18 : 1.0) *
      (this.sector.modifierType === 'act4_crimson_nebula' && this.act4SurgeActive ? 1.18 : 1.0) *
      (this.sector.modifierType === 'act4_eternal_nexus' ? 1.16 : 1.0) *
      (this.sector.modifierType === 'act4_rift_heart' ? 1.18 : 1.0) *
      (this.timeLoopTimer > 0 ? 0.5 : 1.0);
    const stasisMoveMult = this.stasisTimer > 0 ? 0.3 : 1.0;
    const stasisActionDt = this.stasisTimer > 0 ? dt * 0.4 : dt;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hp <= 0) {
        this.enemies.splice(i, 1);
        continue;
      }
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.shieldFlash = Math.max(0, e.shieldFlash - dt);
      e.bayFlash = Math.max(0, e.bayFlash - dt);
      if (e.acidMeltTimer > 0) e.acidMeltTimer = Math.max(0, e.acidMeltTimer - dt);
      // Daily Rift tactical enemy behaviors (Phantom Vanguard + Vampiric Swarm)
      const activeRift = this.mission.dailyRift;
      if (activeRift && !e.isBoss) {
        if (activeRift.tacticalId === 'phantom_vanguard') {
          if (e.riftPhantomTimer && e.riftPhantomTimer > 0) {
            e.riftPhantomTimer = Math.max(0, e.riftPhantomTimer - dt);
          } else if (e.riftPhantomEligible && !e.riftPhantomUsed && e.y >= 260 && e.y < BASTION_Y - 110) {
            e.riftPhantomUsed = true;
            e.riftPhantomTimer = 1.8;
            this.spawnBurst(e.x, e.y, '#A855F7', 8);
            this.spawnFloatingText(e.x, e.y - 18, 'ФАЗА!', '#C084FC', 0.88);
          }
        }
        if (
          activeRift.tacticalId === 'vampiric_swarm' &&
          e.hp > 0 &&
          e.hp < e.maxHp &&
          e.y > 20 &&
          this.elapsedTime - (e.riftLastDamagedElapsed ?? 0) >= 2.0
        ) {
          e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.06 * dt);
        }
      }
      if (e.reflectTelegraphTimer && e.reflectTelegraphTimer > 0) {
        e.reflectTelegraphTimer = Math.max(0, e.reflectTelegraphTimer - dt);
        if (e.reflectTelegraphTimer <= 0) {
          e.reflectActive = true;
          e.reflectTimer = e.type === 'entropy_sentinel' ? 2.2 : 1.8;
        }
      } else if (e.reflectTimer && e.reflectTimer > 0) {
        e.reflectTimer -= dt;
        if (e.reflectTimer <= 0) {
          if (e.type === 'reflector' || e.type === 'entropy_sentinel') {
            if (e.reflectActive) {
              e.reflectActive = false;
              e.reflectTimer = e.type === 'entropy_sentinel' ? 2.1 : 2.5;
            } else {
              // 0.7s fair warning telegraph before activating reflection
              e.reflectTelegraphTimer = 0.7;
              e.reflectTimer = 0;
            }
          } else {
            e.reflectActive = false;
            e.reflectTimer = 0;
          }
        }
      }
      if (e.afterimageTimer && e.afterimageTimer > 0) {
        e.afterimageTimer = Math.max(0, e.afterimageTimer - dt);
      }
      if (e.stealthTextCd && e.stealthTextCd > 0) {
        e.stealthTextCd = Math.max(0, e.stealthTextCd - dt);
      }
      if (e.eliteRicochetCd && e.eliteRicochetCd > 0) {
        e.eliteRicochetCd = Math.max(0, e.eliteRicochetCd - dt);
      }
      if (e.eliteAffix === 'regen' && e.hp > 0 && e.hp < e.maxHp && e.y > 20) {
        e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.035 * dt);
      }
      if (e.type === 'berserker' && !e.berserkerYelled && e.hp / Math.max(1, e.maxHp) < 0.52) {
        e.berserkerYelled = true;
        this.spawnFloatingText(e.x, e.y - 20, 'ЯРОСТЬ!', '#FB7185', 0.9);
      }
      if (e.recoilY !== 0) {
        e.recoilY *= Math.max(0, 1 - dt * 18);
        if (Math.abs(e.recoilY) < 0.08) e.recoilY = 0;
      }
      if (e.muzzleFlash && e.muzzleFlash > 0) {
        e.muzzleFlash = Math.max(0, e.muzzleFlash - dt * 5.2);
      }
      if (e.meleeFlash && e.meleeFlash > 0) {
        e.meleeFlash = Math.max(0, e.meleeFlash - dt * 4.8);
      }
      const prevX = e.prevVisualX ?? e.x;
      const dxVisual = e.x - prevX;
      e.prevVisualX = e.x;
      if (Math.abs(dxVisual) > 0.4) {
        const targetBank = Math.max(-0.26, Math.min(0.26, dxVisual * 0.015));
        e.bankAngle = targetBank;
      } else if (e.bankAngle && Math.abs(e.bankAngle) > 0.005) {
        e.bankAngle *= Math.max(0, 1 - dt * 7.5);
      } else if (e.bankAngle) {
        e.bankAngle = 0;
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
      if (e.teslaSlowTimer && e.teslaSlowTimer > 0) {
        e.teslaSlowTimer = Math.max(0, e.teslaSlowTimer - dt);
      }
      if (e.vulnerableTimer > 0) {
        e.vulnerableTimer = Math.max(0, e.vulnerableTimer - dt);
        if (e.vulnerableTimer <= 0) e.vulnerableBonus = 0;
      }
      if (e.stunTimer > 0) {
        e.stunTimer = Math.max(0, e.stunTimer - dt);
        e.sniperAimProgress = 0;
        continue; // stunned by EMP
      }

      const specialLaneSpeedBoost =
        (this.sector.modifierType === 'conveyor' ||
          this.sector.modifierType === 'polarity_shift' ||
          this.sector.modifierType === 'act3_eclipse_corona' ||
          this.sector.modifierType === 'act4_abyss_rift') &&
        this.specialLane === e.lane
          ? 1.22
          : 1.0;
      const berserkBoost =
        e.type === 'berserker' ? 1 + (1 - Math.max(0, e.hp / e.maxHp)) * 1.15 : 1.0;
      const rammerCharge = e.type === 'rammer' && e.y >= 320 ? 1.85 : 1.0;
      const sunShardVolatile =
        this.sector.modifierType === 'act2_sun_shard' && (e.type === 'volatile' || e.type === 'sapper')
          ? 1.18
          : 1.0;
      const lancerBoost = e.type === 'astral_lancer' && e.y >= 340 ? 1.35 : 1.0;
      const chronoCommanderAura = this.enemies.some(
        (other) =>
          other.id !== e.id &&
          other.hp > 0 &&
          (other.type === 'chrono' ||
            other.type === 'commander' ||
            other.type === 'chrono_archon' ||
            other.type === 'abyssal_leecher' ||
            other.type === 'void_weaver' ||
            other.eliteAffix === 'haste') &&
          Math.hypot(other.x - e.x, other.y - e.y) < 130
      )
        ? 1.22
        : 1.0;

      const novaSupportSlow =
        this.supportHeroActiveTimer > 0 && this.supportHeroKind === 'nova' ? 0.6 : 1.0;

      const rawSlowMult =
        (e.slowTimer > 0 ? 0.72 : 1.0) *
        (e.teslaSlowTimer && e.teslaSlowTimer > 0 ? 0.85 : 1.0) *
        novaSupportSlow *
        specialLaneSpeedBoost *
        berserkBoost *
        rammerCharge *
        lancerBoost *
        sunShardVolatile *
        chronoCommanderAura *
        stasisMoveMult;

      // Hard speed multiplier clamp (<= x1.65 total across all active modifiers in Daily Rift)
      const riftSpawnSpeedFactor = activeRift
        ? activeRift.primaryId === 'hyper_accel'
          ? 1.55
          : activeRift.primaryId === 'adrenaline_sprint'
            ? 1.15
            : 1.0
        : 1.0;
      const slowMult = activeRift
        ? Math.min(1.65 / Math.max(0.01, riftSpawnSpeedFactor * Math.max(1, stormSpeedMult)), rawSlowMult)
        : rawSlowMult;

      if (e.miniBoss) {
        this.updateMiniBoss(e, dt, stasisActionDt, slowMult, i);
        continue;
      }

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

      // Phase Jumper / Quantum Wraith / Astral Lancer lateral blink
      if (
        (e.type === 'phase_jumper' || e.type === 'quantum_wraith' || e.type === 'astral_lancer') &&
        e.y > 100 &&
        e.y < BASTION_Y - 120
      ) {
        e.specialCooldown -= stasisActionDt;
        if (e.specialCooldown <= 0) {
          e.specialCooldown = e.type === 'astral_lancer' ? 2.8 : 3.6;
          const otherLanes = this.getAllLanes().filter((l) => l !== e.lane);
          const nextLane = otherLanes[Math.floor(Math.random() * otherLanes.length)];
          const blinkCol = e.type === 'astral_lancer' ? '#38BDF8' : '#C084FC';
          const oldX = e.x;
          this.spawnBurst(e.x, e.y, blinkCol, 8);
          e.lane = nextLane;
          e.x = this.getLaneCenters()[nextLane];
          e.bankAngle = Math.max(-0.26, Math.min(0.26, (e.x - oldX) * 0.003));
          this.spawnBurst(e.x, e.y, '#E9D5FF', 10);
          soundEngine.phaseBlink();
          this.spawnFloatingText(e.x, e.y - 16, 'ФАЗА', blinkCol, 0.85);
        }
      }

      // Medic AoE heal pulse
      if (e.type === 'medic' && e.y > 40) {
        e.specialCooldown -= stasisActionDt;
        if (e.specialCooldown <= 0) {
          e.specialCooldown = 3.5;
          let healedAny = false;
          let beamCount = 0;
          for (const ally of this.enemies) {
            if (ally.hp < ally.maxHp && Math.hypot(ally.x - e.x, ally.y - e.y) < 150) {
              const healAmt = ally.isBoss
                ? Math.min(55, Math.round(ally.maxHp * 0.03))
                : Math.round(ally.maxHp * 0.18);
              ally.hp = Math.min(ally.maxHp, ally.hp + healAmt);
              healedAny = true;
              if (ally.id !== e.id && beamCount < 4) {
                beamCount++;
                this.effects.push({
                  kind: 'medic_heal',
                  timer: 0,
                  duration: 0.44,
                  x: e.x,
                  y: e.y + 10,
                  x2: ally.x,
                  y2: ally.y,
                  color: '#34D399',
                });
              }
            }
          }
          if (healedAny) {
            e.muzzleFlash = 0.85;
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
          const leftLane = Math.max(0, e.lane - 1) as LaneIndex;
          const rightLane = Math.min(this.laneCount - 1, e.lane + 1) as LaneIndex;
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

      // Siphon, Parasite & Singularity Orb periodic energy/shield drain
      if (
        (e.type === 'siphon' || e.type === 'parasite' || e.type === 'singularity_orb') &&
        e.y > 90 &&
        e.y < BASTION_Y - 75
      ) {
        e.specialCooldown -= stasisActionDt;
        if (e.specialCooldown <= 0) {
          e.specialCooldown = e.type === 'singularity_orb' ? 2.7 : e.type === 'siphon' ? 3.05 : 3.35;
          if (e.type === 'siphon' || e.type === 'singularity_orb') {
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
          e.muzzleFlash = 0.9;
          this.effects.push({
            kind: 'siphon_drain',
            timer: 0,
            duration: 0.42,
            x: e.x,
            y: e.y + 12,
            x2: e.x,
            y2: BASTION_Y - 10,
            color: e.type === 'singularity_orb' ? '#818CF8' : '#C084FC',
          });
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
          e.muzzleFlash = 0.9;
          this.effects.push({
            kind: 'jammer_wave',
            timer: 0,
            duration: 0.52,
            x: e.x,
            y: e.y + 14,
            radius: 105,
            color: '#F472B6',
          });
          this.spawnBurst(e.x, e.y, '#F472B6', 6);
          this.spawnFloatingText(e.x, e.y - 14, 'ПОМЕХИ', '#F472B6', 0.78);
        }
      }

      // Leech & Abyssal Leecher drain Bastion energy from afar
      if ((e.type === 'leech' || e.type === 'abyssal_leecher') && e.y > 140 && e.y < BASTION_Y - 70) {
        e.leechTimer -= stasisActionDt;
        if (e.leechTimer <= 0) {
          e.leechTimer = e.type === 'abyssal_leecher' ? 2.3 : 2.55;
          const drain = Math.max(3, Math.round(e.damage * 0.45));
          this.damageBastion(drain);
          const lCol = e.type === 'abyssal_leecher' ? '#FB7185' : '#A855F7';
          e.muzzleFlash = 0.9;
          this.effects.push({
            kind: 'siphon_drain',
            timer: 0,
            duration: 0.46,
            x: e.x,
            y: e.y + 13,
            x2: e.x,
            y2: BASTION_Y - 10,
            color: lCol,
          });
          this.spawnBurst(e.x, e.y, lCol, 6);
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
            e.specialCooldown = activeRift?.primaryId === 'sniper_range' ? 2.3 : 2.7;
            const dmg = this.applyOverheatOutgoing(e.damage, e.lane);
            const shellHp = Math.max(20, Math.round(this.getHeroBaseDamage() * 1.4));
            e.muzzleFlash = 1;
            e.recoilY = -2.8;
            e.bayFlash = 0.45;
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

      // Void Weaver (Act 3): periodic mini-heal beam to injured nearby ally + speed aura
      if (e.type === 'void_weaver' && e.y > 60 && e.y < BASTION_Y - 70) {
        e.specialCooldown -= stasisActionDt;
        if (e.specialCooldown <= 0) {
          e.specialCooldown = 3.4;
          const injured = this.enemies.find(
            (o) =>
              o.id !== e.id &&
              !o.isBoss &&
              o.hp > 0 &&
              o.hp < o.maxHp &&
              Math.hypot(o.x - e.x, o.y - e.y) < 165
          );
          if (injured) {
            const healAmt = Math.max(8, Math.round(injured.maxHp * 0.12));
            injured.hp = Math.min(injured.maxHp, injured.hp + healAmt);
            this.effects.push({
              kind: 'medic_heal',
              timer: 0,
              duration: 0.45,
              x: e.x,
              y: e.y,
              x2: injured.x,
              y2: injured.y,
              color: '#A855F7',
            });
            this.spawnBurst(injured.x, injured.y, '#C084FC', 5);
          }
        }
      }

      // Corrosive Bomber (Act 7-10): fires poison_capsule acid volley down the lane
      if (e.type === 'corrosive_bomber' && e.y > 70 && e.y < BASTION_Y - 90) {
        e.specialCooldown -= stasisActionDt;
        if (e.specialCooldown <= 0) {
          e.specialCooldown = 3.6;
          e.muzzleFlash = 0.9;
          e.recoilY = -2.2;
          this.enemyBolts.push({
            x: e.x,
            y: e.y + 16,
            vy: 205,
            damage: this.applyOverheatOutgoing(e.damage, e.lane),
            lane: e.lane,
            color: '#4ADE80',
            kind: 'poison_capsule',
          });
          this.spawnBurst(e.x, e.y + 16, '#4ADE80', 5);
        }
      }

      // Chrono Stalker (Act 7-10): sudden forward chrono-dash every 4.0s with afterimage
      if (e.type === 'chrono_stalker' && e.y > 70 && e.y < BASTION_Y - 110) {
        e.specialCooldown -= stasisActionDt;
        if (e.specialCooldown <= 0) {
          e.specialCooldown = 4.0;
          e.afterimageX = e.x;
          e.afterimageY = e.y;
          e.afterimageTimer = 0.32;
          e.y = Math.min(HERO_Y - 40, e.y + 58);
          this.spawnBurst(e.x, e.y, '#E2E8F0', 7);
          this.spawnFloatingText(e.x, e.y - 16, 'ХРОНО-РЫВОК!', '#93C5FD', 0.8);
        }
      }

      // EW Saboteur (Act 7-10): jammer_wave pulse cutting Overdrive gain by 50% for 3s
      if (e.type === 'ew_saboteur' && e.y > 80 && e.y < BASTION_Y - 80) {
        e.specialCooldown -= stasisActionDt;
        if (e.specialCooldown <= 0) {
          e.specialCooldown = 4.2;
          this.ewSabotageTimer = Math.max(this.ewSabotageTimer, 3.0);
          e.muzzleFlash = 0.85;
          this.effects.push({
            kind: 'jammer_wave',
            timer: 0,
            duration: 0.5,
            x: e.x,
            y: e.y,
            radius: 75,
            color: '#FACC15',
          });
          this.spawnFloatingText(e.x, e.y - 18, 'ПОМЕХИ ОВЕРДРАЙВА', '#FDE047', 0.88);
        }
      }

      // Chrono Archon & Rift Colossus: telegraphed ranged siege shots
      if ((e.type === 'chrono_archon' || e.type === 'rift_colossus') && e.y > 90 && e.y < BASTION_Y - 100) {
        e.specialCooldown -= stasisActionDt;
        if (e.specialCooldown <= 0) {
          e.specialCooldown = e.type === 'chrono_archon' ? 3.8 : 3.6;
          e.muzzleFlash = 0.95;
          e.recoilY = -2.6;
          const col = e.type === 'chrono_archon' ? '#38BDF8' : '#C084FC';
          this.enemyBolts.push({
            x: e.x,
            y: e.y + 18,
            vy: e.type === 'chrono_archon' ? 310 : 220,
            damage: this.applyOverheatOutgoing(Math.round(e.damage * 0.9), e.lane),
            lane: e.lane,
            color: col,
            kind: e.type === 'chrono_archon' ? 'sniper_bolt' : 'plasma',
          });
          this.spawnBurst(e.x, e.y + 18, col, 6);
        }
      }

      // Sniper & Prism Interceptor (Act 7-10) stop high up-field and charge laser shot
      if (e.type === 'sniper' || e.type === 'prism_interceptor') {
        const stopY = e.type === 'prism_interceptor' ? 220 : 248;
        if (e.y < stopY) {
          e.y += e.speed * stormSpeedMult * slowMult * dt;
          e.sniperAimProgress = 0;
        } else {
          const baseAimDur = e.type === 'prism_interceptor' ? 1.15 : 1.92;
          const sniperAimDur = activeRift?.primaryId === 'sniper_range' ? baseAimDur * 0.85 : baseAimDur;
          e.sniperAimProgress += stasisActionDt / sniperAimDur;
          if (e.sniperAimProgress >= 1) {
            e.sniperAimProgress = 0;
            const dmg = this.applyOverheatOutgoing(e.damage, e.lane);
            const isSniperRangeRift = this.mission.dailyRift?.primaryId === 'sniper_range';
            const beamCol = e.type === 'prism_interceptor' ? '#F472B6' : '#FB7185';
            e.muzzleFlash = 1;
            e.recoilY = -3.0;
            this.effects.push({
              kind: 'sniper_fire_beam',
              timer: 0,
              duration: 0.17,
              x: e.x,
              y: e.y + 18,
              x2: e.x,
              y2: BASTION_Y - 8,
              color: beamCol,
            });
            this.enemyBolts.push({
              x: e.x,
              y: e.y + 18,
              vy: isSniperRangeRift ? 245 : e.type === 'prism_interceptor' ? 460 : 420,
              damage: dmg,
              lane: e.lane,
              color: beamCol,
              kind: 'sniper_bolt',
            });
            if (isSniperRangeRift) {
              // Telegraphed 2-shot burst in «Снайперский тир»
              this.enemyBolts.push({
                x: e.x,
                y: e.y - 14,
                vy: 245,
                damage: Math.max(2, Math.round(dmg * 0.7)),
                lane: e.lane,
                color: '#F472B6',
                kind: 'sniper_bolt',
              });
            }
            soundEngine.shot(true);
            this.spawnBurst(e.x, e.y + 18, beamCol, 6);
          }
        }
        continue;
      }

      // Juggernaut & Cosmic Juggernaut stop at mid-field and fire ranged plasma bolts
      if (e.type === 'juggernaut' || e.type === 'cosmic_juggernaut') {
        const stopY = 400;
        if (e.y < stopY) {
          e.y += e.speed * stormSpeedMult * slowMult * dt;
        } else {
          e.specialCooldown -= stasisActionDt;
          if (e.specialCooldown <= 0) {
            const baseJugCd = e.type === 'cosmic_juggernaut' ? 1.92 : 2.15;
            e.specialCooldown =
              activeRift?.primaryId === 'sniper_range' ? baseJugCd * 0.85 : baseJugCd;
            const boltDmg = this.applyOverheatOutgoing(e.damage, e.lane);
            const col = e.type === 'cosmic_juggernaut' ? '#FDE047' : '#FB923C';
            e.muzzleFlash = 1;
            e.recoilY = -2.8;
            if (e.type === 'cosmic_juggernaut') {
              // Dual fan volley for Cosmic Juggernaut
              for (const offset of [-10, 10]) {
                this.enemyBolts.push({
                  x: e.x + offset,
                  y: e.y + 20,
                  vy: 260,
                  damage: Math.max(4, Math.round(boltDmg * 0.62)),
                  lane: e.lane,
                  color: col,
                  kind: 'plasma',
                });
              }
            } else {
              this.enemyBolts.push({
                x: e.x,
                y: e.y + 20,
                vy: 230,
                damage: boltDmg,
                lane: e.lane,
                color: col,
                kind: 'rocket',
              });
            }
            this.spawnBurst(e.x, e.y + 20, col, 6);
          }
        }
        continue;
      }

      // Standard lane advance (stops cleanly above Hero barrel; sappers trigger ~20% sooner near Bastion)
      const stopY = e.type === 'sapper' ? SAPPER_DETONATE_Y : HERO_Y - 28;
      if (e.y < stopY) {
        e.y += e.speed * stormSpeedMult * slowMult * dt;
      } else {
        if (e.type === 'sapper') {
          this.enemies.splice(i, 1);
          if (this.isBlitzMission && e.fromBlitzWave && this.blitzTotalEnemies > 0) {
            this.blitzDefeatedCount = Math.min(this.blitzTotalEnemies, this.blitzDefeatedCount + 1);
          }
          this.detonateSapper(e);
          continue;
        } else {
          e.attackCooldown -= stasisActionDt;
          if (e.attackCooldown <= 0) {
            e.attackCooldown = 1.05;
            const dmg = this.applyOverheatOutgoing(e.damage, e.lane);
            e.muzzleFlash = 1;
            e.meleeFlash = 1;
            e.recoilY = -2.6;
            const isRamUnit =
              e.type === 'rammer' ||
              e.type === 'berserker' ||
              e.type === 'breaker' ||
              e.type === 'shieldbearer' ||
              e.type === 'astral_lancer' ||
              e.type === 'nexus_guard' ||
              e.type === 'rift_colossus';
            const atkColor = getEnemyShardColor(e.type, this.sector.palette.enemyPrimary);
            this.effects.push({
              kind: isRamUnit ? 'melee_ram_arc' : 'melee_cannon',
              timer: 0,
              duration: 0.2,
              x: e.x,
              y: e.y + 12,
              x2: e.x,
              y2: BASTION_Y - 6,
              color: atkColor,
            });
            this.spawnBurst(e.x, BASTION_Y - 8, atkColor, 5);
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
    const centers = this.getLaneCenters();
    for (let t = 0; t < this.turretLanes.length; t++) {
      const tx = centers[this.turretLanes[t]];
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

  private spawnMinionAt(type: EnemyType, lane: LaneIndex, y: number, fromBossSummon = false) {
    if (this.hasTriggeredBossDefeat || this.ended) return;
    if (fromBossSummon) {
      this.spawnBossMinion(type, lane, false, y);
      return;
    }
    const beforeLen = this.enemies.length;
    this.spawnEnemy(type, lane, false, { hpMult: 1.0, suppressDuplication: true });
    if (this.enemies.length > beforeLen) {
      const spawned = this.enemies[this.enemies.length - 1];
      spawned.y = y;
      spawned.goldValue = Math.max(2, Math.floor(spawned.goldValue * 0.4));
    }
  }

  /**
   * Призыв миньона Боссом: строгое ограничение числа активных помощников (макс. 2–3 на поле),
   * снижение HP на -35% и защита крайних линий (1-я ↔ 4-я, пауза >= 2.0с) на 4-линейных картах.
   */
  private spawnBossMinion(
    type: EnemyType,
    lane: LaneIndex,
    elite = false,
    customY?: number
  ): boolean {
    if (this.hasTriggeredBossDefeat || this.ended) return false;
    const activeNonBoss = this.enemies.filter((e) => !e.isBoss).length;
    if (activeNonBoss >= FOUR_LANE_BALANCE.maxActiveBossMinions) {
      return false;
    }

    let resolvedLane = lane;
    if (this.laneCount === 4 && this.isFastOrSapperEnemy(type)) {
      const minGap = FOUR_LANE_BALANCE.edgeFastSpawnMinGapSec;
      if (resolvedLane === 0 && this.elapsedTime - this.lastEdgeFastSpawnTime3 < minGap) {
        resolvedLane = 1;
      } else if (resolvedLane === 3 && this.elapsedTime - this.lastEdgeFastSpawnTime0 < minGap) {
        resolvedLane = 2;
      }
    }

    const beforeLen = this.enemies.length;
    this.spawnEnemy(type, resolvedLane, elite, { fromBossSummon: true });
    if (this.enemies.length > beforeLen) {
      const spawned = this.enemies[this.enemies.length - 1];
      if (customY !== undefined) {
        spawned.y = customY;
      }
      this.bossSummonedIds.add(spawned.id);
      return true;
    }
    return false;
  }

  private updateEnemyBolts(dt: number) {
    const rift = this.mission.dailyRift;
    const centers = this.getLaneCenters();
    for (let i = this.enemyBolts.length - 1; i >= 0; i--) {
      const b = this.enemyBolts[i];
      if (b.hitFlash && b.hitFlash > 0) {
        b.hitFlash = Math.max(0, b.hitFlash - dt);
      }

      // Homing Plasma Torpedoes: gently steer toward Hero for 0.35s, then lock course & accelerate!
      if (b.homingTimer !== undefined && b.homingTimer > 0) {
        b.homingTimer -= dt;
        const dx = this.heroX - b.x;
        const steerSpeed = Math.max(-210, Math.min(210, dx * 3.8));
        b.x += steerSpeed * dt;
        b.lane = this.findNearestLane(b.x);
        if (b.homingTimer <= 0) {
          b.homingTimer = 0;
          b.lane = this.findNearestLane(b.x);
          b.x = centers[b.lane];
          b.vx = 0;
          if (b.lockedSpeed) {
            b.vy = b.lockedSpeed;
          }
          this.spawnBurst(b.x, b.y, '#FDE047', 6);
        }
      } else if (b.vx) {
        b.x += b.vx * dt;
        b.lane = this.findNearestLane(b.x);
      }

      const effectiveVy = rift
        ? Math.min(
            rift.scaling.maxBoltSpeed,
            rift.primaryId === 'hyper_accel' ? b.vy * 1.55 : b.vy
          )
        : b.vy;
      b.y += effectiveVy * dt;
      // Titan Companion Shield intercepts non-debuff enemy projectiles in a wide arc
      if (
        this.supportHeroActiveTimer > 0 &&
        this.supportHeroKind === 'titan' &&
        b.kind !== 'boss_debuff' &&
        b.y >= this.supportHeroY - 22 &&
        b.y <= this.supportHeroY + 14 &&
        Math.abs(b.x - this.supportHeroX) <= 52
      ) {
        this.spawnBurst(b.x, this.supportHeroY - 14, '#38BDF8', 8);
        soundEngine.hitShield();
        this.enemyBolts.splice(i, 1);
        continue;
      }
      if (b.kind === 'boss_debuff') {
        if (b.y >= HERO_Y - 18 && b.y <= HERO_Y + 18 && b.lane === this.activeLane) {
          if (b.debuffType) {
            this.applyHeroDebuff(b.debuffType);
          }
          this.spawnBurst(b.x, HERO_Y - 6, b.color, 14);
          this.enemyBolts.splice(i, 1);
          continue;
        }
        if (b.y >= BASTION_Y + 6) {
          this.spawnBurst(b.x, BASTION_Y - 6, b.color, 6);
          this.enemyBolts.splice(i, 1);
        }
        continue;
      }
      if (b.kind === 'boss_orb' || b.isBossTorpedo || b.isBossTrackingBolt) {
        if (b.y >= HERO_Y - 18 && b.y <= HERO_Y + 18 && b.lane === this.activeLane) {
          this.damageBastion(b.damage);
          this.spawnBurst(b.x, HERO_Y - 8, b.color || '#FB923C', 14);
          this.enemyBolts.splice(i, 1);
          continue;
        }
        if (b.y >= BASTION_Y - 6) {
          if (b.isBossTorpedo) {
            this.damageBastion(Math.max(4, Math.round(b.damage * 0.45)));
          }
          this.spawnBurst(b.x, BASTION_Y - 8, b.color || '#FB923C', 6);
          this.enemyBolts.splice(i, 1);
        }
        continue;
      }
      if (b.y >= BASTION_Y - 6) {
        this.damageBastion(b.damage);
        this.spawnBurst(b.x, BASTION_Y - 4, b.color, b.kind === 'ice_shard' ? 12 : 8);
        this.enemyBolts.splice(i, 1);
      }
    }
  }

  private getBossFastDebuffPool(boss: EnemyEntity): HeroDebuffType[] {
    if (
      this.sector.id >= 19 ||
      Boolean(this.mission.isEndless) ||
      Boolean(this.mission.isDeepRaid) ||
      boss.omega ||
      boss.type === 'boss_omega'
    ) {
      return ['stun', 'slow', 'weaken', 'skill_lock', 'aim_glitch'];
    }
    switch (boss.type) {
      case 'boss_perimeter':
        return ['stun', 'weaken'];
      case 'boss_engineer':
        return ['skill_lock', 'aim_glitch', 'stun'];
      case 'boss_core':
        return ['weaken', 'stun', 'skill_lock'];
      case 'boss_cryo':
        return ['slow', 'aim_glitch'];
      case 'boss_architect':
        return ['skill_lock', 'stun', 'aim_glitch'];
      case 'boss_void':
        return ['aim_glitch', 'weaken', 'skill_lock'];
      case 'boss_helios':
        return ['weaken', 'stun'];
      default:
        return ['stun', 'weaken', 'skill_lock'];
    }
  }

  private isHeavyBossAttackKind(kind: BossAttackKind | null): boolean {
    return (
      kind === 'beam' ||
      kind === 'plasma_barrage' ||
      kind === 'cross_beams' ||
      kind === 'cluster_barrage' ||
      kind === 'sweeping_arc'
    );
  }

  private pickBossFastDebuff(boss: EnemyEntity): HeroDebuffType {
    const basePool = this.getBossFastDebuffPool(boss);
    const heavyComboRisk =
      boss.telegraphLanes.includes(this.activeLane) &&
      this.isHeavyBossAttackKind(boss.bossActiveAttackKind) &&
      boss.telegraphDuration - boss.telegraphTimer <= 2.4;

    const canStun =
      this.stunImmunityTimer <= 0 && this.heroDebuffs.stun <= 0 && !heavyComboRisk;

    let filtered = canStun ? [...basePool] : basePool.filter((d) => d !== 'stun');
    if (filtered.length === 0) {
      filtered = ['weaken', 'slow'];
    }
    if (filtered.length > 1 && this.lastBossFastDebuff) {
      const noRepeat = filtered.filter((d) => d !== this.lastBossFastDebuff);
      if (noRepeat.length > 0) filtered = noRepeat;
    }
    return filtered[Math.floor(Math.random() * filtered.length)];
  }

  private applyHeroDebuff(debuff: HeroDebuffType) {
    let applied = debuff;
    if (applied === 'stun') {
      const activeBoss = this.enemies.find((e) => e.isBoss);
      const heavyComboRisk =
        activeBoss &&
        activeBoss.telegraphLanes.includes(this.activeLane) &&
        this.isHeavyBossAttackKind(activeBoss.bossActiveAttackKind) &&
        activeBoss.telegraphDuration - activeBoss.telegraphTimer <= 1.5;
      if (this.stunImmunityTimer > 0 || heavyComboRisk) {
        applied = 'weaken';
      }
    }

    const meta = HERO_DEBUFF_META[applied];
    // Refresh duration without stacking magnitude
    this.heroDebuffs[applied] = meta.duration;
    if (applied === 'stun') {
      this.heroFireTimer = Math.max(this.heroFireTimer, 0.2);
    }
    soundEngine.debuffApply(applied);
    this.triggerShake(applied === 'stun' ? 7 : 4.5);
    this.spawnFloatingText(this.heroX, HERO_Y - 36, meta.popup, meta.color, 1.16);
    this.emitHud();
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

  private startBossOverheat(boss: EnemyEntity) {
    boss.bossOverheatTimer = 3.5;
    const centers = this.getLaneCenters();
    if (!boss.bossHasPermanentVulnPattern) {
      const lanes = this.getAllLanes();
      const nextLane = lanes[Math.floor(Math.random() * lanes.length)];
      boss.bossVulnerableLane = nextLane;
      boss.bossShieldedLanes = [];
      boss.bossReconfigFlash = 0.5;
      this.spawnBurst(centers[nextLane], boss.y + 24, '#FDE047', 12);
      this.spawnFloatingText(
        centers[nextLane],
        boss.y + 44,
        'УЯЗВИМОСТЬ +35%!',
        '#FDE047',
        1.0
      );
    } else if (boss.bossVulnerableLane !== null) {
      this.spawnFloatingText(
        centers[boss.bossVulnerableLane],
        boss.y + 44,
        'ПЕРЕГРЕВ +35%!',
        '#FDE047',
        0.95
      );
    }
  }

  private triggerBossPhaseTransition(boss: EnemyEntity, targetPhase: 2 | 3) {
    if (boss.bossPhase >= targetPhase) return;
    boss.bossPhase = targetPhase;
    boss.bossPhaseTransitionTimer = 1.2;
    boss.bossReconfigFlash = 1.2;
    boss.bossCastLabel = 'ПЕРЕСТРОЙКА ЯДРА';
    boss.telegraphLanes = [];
    boss.telegraphTimer = 0;
    boss.bossCastInterruptible = false;
    boss.bossInterruptDamage = 0;
    boss.bossActiveAttackKind = null;
    boss.bossFanSequence = [];
    boss.bossFanIndex = 0;
    boss.bossOverheatTimer = 0;
    boss.bossFastTelegraphLane = null;
    boss.bossFastTelegraphTimer = 0;
    boss.bossFastDebuff = null;
    if (!boss.bossHasPermanentVulnPattern) {
      boss.bossVulnerableLane = null;
    }

    this.bossPhaseBannerText =
      targetPhase === 2
        ? 'ФАЗА 2 · УСИЛЕНИЕ'
        : boss.type === 'boss_rift_overlord'
          ? 'ФАЗА 3 · СЕРДЦЕ РАЗЛОМА'
          : boss.type === 'boss_astral_colossus'
            ? 'ФАЗА 3 · АСТРАЛЬНЫЙ КОЛЛАПС'
            : boss.type === 'boss_eternal_horizon'
              ? 'ФАЗА 3 · ГОРИЗОНТ ВЕЧНОСТИ'
              : boss.type === 'boss_beyond_absolute'
                ? 'ФАЗА 3 · ГОРИЗОНТ ПРЕДЕЛА'
                : boss.type === 'boss_primal_source'
                  ? 'ФАЗА 3 · ПРОБУЖДЕНИЕ ИСТОКА'
                  : boss.type === 'boss_nexus_abs'
                    ? 'ФАЗА 3 · АБСОЛЮТНЫЙ СИНГУЛЯР'
                    : 'ФАЗА 3 · ПРЕДЕЛ МОЩНОСТИ';
    this.bossPhaseBannerTimer = 1.45;
    this.bossWarningText = null;
    this.bossWarningTimer = 0;

    const bossColor = this.getBossAccentColor(boss.type);
    this.triggerShake(targetPhase === 3 ? 14 : 12);
    soundEngine.bossWarning();
    this.emitHud();
    this.effects.push({
      kind: 'phase_burst',
      timer: 0,
      duration: 0.75,
      x: boss.x,
      y: boss.y,
      color: bossColor,
    });

    if (targetPhase === 2) {
      this.callbacks.onTacticalNotification?.({
        tone: 'violet',
        icon: 'anomaly',
        text: `${boss.bossName || 'Босс'} · переход во II фазу`,
        durationMs: 2200,
        priority: 4,
      });
      if (this.mission.bossPhaseTwoLine) {
        this.callbacks.onIskraMessage(
          this.mission.bossPhaseTwoLine,
          'alert',
          2800,
          'boss',
          boss.bossName || 'Босс'
        );
      } else {
        this.callbacks.onIskraMessage(
          `${boss.bossName || 'Босс'} переходит во II фазу — перестройка систем!`,
          'alert',
          2800,
          'iskra'
        );
      }

      const rightLane: LaneIndex = this.laneCount === 4 ? 3 : 2;
      const rightRoman = this.laneCount === 4 ? 'IV' : 'III';

      if ((boss.type === 'boss_void' || boss.type === 'boss_stardevourer') && !boss.bossVoidNodesDeployed) {
        boss.bossVoidNodesDeployed = true;
        boss.bossInvulnerable = true;
        boss.bossVulnerableLane = null;
        boss.bossShieldedLanes = [];
        const nodeHp = Math.max(150, Math.round(boss.maxHp * 0.14));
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
            lane: rightLane,
            kind: 'void_node',
            label: `УЗЕЛ ${rightRoman}`,
            hp: nodeHp,
            maxHp: nodeHp,
            destroyed: false,
            hitFlash: 0,
            actionTimer: 5.8,
            sniperAim: 0,
            accentColor: nodeColor,
          },
        ];
        this.spawnFloatingText(boss.x, boss.y + 34, 'ФАЗА II · РАЗБЕЙ УЗЛЫ!', '#E9D5FF', 1.05);
        this.spawnBossMinion('phase_jumper', 0, false, boss.y + 36);
        this.spawnBossMinion('phase_jumper', rightLane, false, boss.y + 36);
      } else if (boss.type === 'boss_omega' || boss.type === 'boss_vulcan' || boss.type === 'boss_titan_rammer' || boss.type === 'boss_dark_forge_titan' || boss.type === 'boss_supernova_avatar') {
        boss.bossArmorShed = true;
        boss.bossShieldedLanes = [];
        this.spawnFloatingText(boss.x, boss.y + 34, 'ФАЗА II · СБРОС БРОНИ!', '#F472B6', 1.08);
        this.spawnBossMinion(boss.type.startsWith('boss_dark_') || boss.type.startsWith('boss_supernova_') ? 'astral_lancer' : 'berserker', 0, true);
        this.spawnBossMinion(boss.type.startsWith('boss_dark_') || boss.type.startsWith('boss_supernova_') ? 'abyssal_leecher' : 'sniper', rightLane, false);
      } else if (
        boss.type === 'boss_nexus_abs' ||
        boss.type === 'boss_primal_source' ||
        boss.type === 'boss_eternal_horizon' ||
        boss.type === 'boss_astral_colossus' ||
        boss.type === 'boss_rift_overlord'
      ) {
        boss.bossArmorShed = true;
        const isEndgameAbyss =
          boss.type === 'boss_eternal_horizon' ||
          boss.type === 'boss_astral_colossus' ||
          boss.type === 'boss_rift_overlord';
        this.spawnBossMinion(isEndgameAbyss ? 'entropy_sentinel' : 'commander', 0, true);
        this.spawnBossMinion(isEndgameAbyss ? 'singularity_orb' : 'chrono', rightLane, false);
        this.spawnFloatingText(boss.x, boss.y + 34, 'ФАЗА II · ПЕРЕСТРОЙКА!', '#FDE047', 1.08);
      } else if (boss.type.startsWith('boss_abyss_') || boss.type.startsWith('boss_astral_') || boss.type.startsWith('boss_gravity_') || boss.type.startsWith('boss_prism_') || boss.type.startsWith('boss_pulsar_') || boss.type.startsWith('boss_chrono_') || boss.type.startsWith('boss_crimson_')) {
        this.spawnFloatingText(boss.x, boss.y + 34, 'ФАЗА II · УСИЛЕНИЕ!', bossColor, 1.05);
        this.spawnBossMinion('astral_lancer', 0, false);
        this.spawnBossMinion('abyssal_leecher', rightLane, false);
      } else {
        this.spawnFloatingText(boss.x, boss.y + 34, 'ФАЗА II · УСИЛЕНИЕ!', bossColor, 1.05);
        this.spawnBossMinion('phase_jumper', 0, false);
        this.spawnBossMinion('sapper', rightLane, false);
      }
      return;
    }

    // Phase 3 transition (33% HP) — full title is already shown cleanly in DOM bossPhaseBannerText (no duplicate overlapping Canvas floating text)
    const rightLane: LaneIndex = this.laneCount === 4 ? 3 : 2;
    boss.bossSubPhase3 = true;
    this.callbacks.onTacticalNotification?.({
      tone: 'crimson',
      icon: 'alert',
      text: `${boss.bossName || 'Босс'} · Фаза III — критический режим`,
      durationMs: 2300,
      priority: 5,
    });
    this.callbacks.onIskraMessage(
      `${boss.bossName || 'Босс'} в критическом режиме (Фаза III) — уклоняйтесь от залпов!`,
      'alert',
      2800,
      'boss',
      boss.bossName || 'Босс'
    );
    if (
      boss.type === 'boss_eternal_horizon' ||
      boss.type === 'boss_astral_colossus' ||
      boss.type === 'boss_rift_overlord'
    ) {
      this.spawnBossMinion('cosmic_juggernaut', 0, true);
      this.spawnBossMinion('astral_lancer', rightLane, true);
    } else if (boss.type === 'boss_beyond_absolute') {
      this.spawnBossMinion('null_paladin', 0, true);
      this.spawnBossMinion('quantum_wraith', rightLane, true);
    } else if (boss.type === 'boss_nexus_abs' || boss.type === 'boss_primal_source') {
      this.spawnBossMinion('nexus_guard', 0, true);
      this.spawnBossMinion('siphon', rightLane, true);
    } else if (boss.type.startsWith('boss_abyss_') || boss.type.startsWith('boss_astral_') || boss.type.startsWith('boss_gravity_') || boss.type.startsWith('boss_dark_') || boss.type.startsWith('boss_prism_') || boss.type.startsWith('boss_pulsar_') || boss.type.startsWith('boss_chrono_') || boss.type.startsWith('boss_crimson_') || boss.type.startsWith('boss_supernova_')) {
      this.spawnBossMinion('entropy_sentinel', 0, true);
      this.spawnBossMinion('singularity_orb', rightLane, true);
    } else {
      this.spawnBossMinion('juggernaut', 0, false);
      this.spawnBossMinion('sapper', rightLane, true);
    }
  }

  private beginNextBossAttack(boss: EnemyEntity) {
    boss.telegraphTimer = 0;
    boss.bossInterruptDamage = 0;
    boss.bossAttackCycleIndex += 1;
    const bo = boss.bossOverhaul;

    // Optional Chronos X / Chrono Nemesis / Eternal Horizon / Rift Overlord interruptible cast every 3rd cycle
    if (
      (boss.type === 'boss_chronos_x' ||
        boss.type === 'boss_chrono_nemesis' ||
        boss.type === 'boss_supernova_avatar' ||
        boss.type === 'boss_eternal_horizon' ||
        boss.type === 'boss_rift_overlord') &&
      boss.hp < boss.maxHp * 0.85 &&
      boss.bossAttackCycleIndex % 3 === 0
    ) {
      boss.bossActiveAttackKind = null;
      boss.telegraphLanes = this.laneCount === 4 ? [1, 2] : [1];
      boss.telegraphDuration = 2.35 + (this.laneCount === 4 ? 0.18 : 0);
      boss.bossCastLabel =
        boss.type === 'boss_supernova_avatar'
          ? 'ПЕРЕГРЕВ СВЕРХНОВОЙ (СБИВАЙ ЦЕНТР!)'
          : boss.type === 'boss_rift_overlord'
            ? 'РЕГЕНЕРАЦИЯ РАЗЛОМА (СБИВАЙ ЦЕНТР!)'
            : 'ОТКАТ ВРЕМЕНИ (СБИВАЙ ЦЕНТР!)';
      boss.bossCastInterruptible = true;
      this.setBossWarning(
        boss.type === 'boss_supernova_avatar'
          ? 'ПЕРЕГРЕВ — СБИВАЙ ЦЕНТР!'
          : boss.type === 'boss_rift_overlord'
            ? 'ИМПУЛЬС РАЗЛОМА — СБИВАЙ ЦЕНТР!'
            : 'ОТКАТ ВРЕМЕНИ — СБИВАЙ ЦЕНТР!',
        '#38BDF8'
      );
      soundEngine.bossWarning();
      return;
    }

    // Mix classic attacks with each Boss's preferred new dynamic attacks
    const preferredNew = bo?.profile.preferredNewAttacks ?? [
      'tracking_triple_shot',
      'cross_beams',
      'cluster_barrage',
    ];
    const allNewPool: BossAttackKind[] = [
      ...preferredNew,
      'tracking_triple_shot',
      'cross_beams',
      'cluster_barrage',
      'homing_torpedoes',
      'sweeping_arc',
    ];
    const classicPool: BossAttackKind[] = ['beam', 'fan_sweep', 'plasma_barrage', 'energy_waves'];
    // Alternate heavily toward the 5 new dynamic attacks (~62% new, ~38% classic)
    const useNew =
      boss.bossAttackCycleIndex % 3 !== 1 || boss.bossPhase >= 2 && Math.random() < 0.68;
    const rawPool = useNew ? allNewPool : classicPool;
    const nonRepeat = rawPool.filter((k) => k !== bo?.lastAttackKind);
    const pickPool = nonRepeat.length > 0 ? nonRepeat : rawPool;
    const kind = pickPool[Math.floor(Math.random() * pickPool.length)];
    if (bo) {
      bo.lastAttackKind = kind;
      bo.attackStepIndex = 0;
      bo.attackStepTotal = 0;
      bo.attackStepLanes = [];
    }

    boss.bossActiveAttackKind = kind;
    boss.bossCastInterruptible = false;

    const allLanes = this.getAllLanes();
    const lastLane = (this.laneCount - 1) as LaneIndex;
    const stunLockRiskOnActive =
      this.heroDebuffs.stun > 0 ||
      (boss.bossFastTelegraphLane === this.activeLane && boss.bossFastDebuff === 'stun');

    if (kind === 'beam') {
      if (boss.bossPhase === 1) {
        const safeFallback = allLanes.filter((l) => l !== this.activeLane)[0];
        const targetLane = stunLockRiskOnActive
          ? safeFallback
          : Math.random() < 0.72
            ? this.activeLane
            : this.randomLane();
        boss.telegraphLanes = [targetLane];
      } else if (this.laneCount === 4) {
        const patterns: LaneIndex[][] = [
          [0, 2],
          [1, 3],
          [0, 3],
          [1, 2],
        ];
        const safePatterns = patterns.filter((p) => !p.includes(this.activeLane));
        const activePatterns = patterns.filter((p) => p.includes(this.activeLane));
        const pool = stunLockRiskOnActive
          ? safePatterns
          : Math.random() < 0.75
            ? activePatterns
            : patterns;
        boss.telegraphLanes = [...pool[Math.floor(Math.random() * pool.length)]];
      } else {
        const candidates = allLanes.filter((l) => l !== this.activeLane);
        const safeLane = stunLockRiskOnActive
          ? this.activeLane
          : candidates.length > 0 && Math.random() < 0.75
            ? candidates[Math.floor(Math.random() * candidates.length)]
            : this.randomLane();
        boss.telegraphLanes = allLanes.filter((l) => l !== safeLane);
      }
      boss.telegraphDuration = getBossHeavyTelegraphDuration(
        this.sector.id,
        boss.bossPhase,
        this.laneCount,
        1.0
      );
      boss.bossCastLabel = 'ПРОЖИГАЮЩИЙ ЛУЧ';
    } else if (kind === 'fan_sweep') {
      const leftToRight = boss.bossAttackCycleIndex % 2 === 1;
      boss.bossFanSequence = leftToRight ? [...allLanes] : [...allLanes].reverse();
      boss.bossFanIndex = 0;
      boss.telegraphLanes = [boss.bossFanSequence[0]];
      boss.telegraphDuration = Math.max(
        0.52,
        (boss.bossPhase === 3 ? 0.52 : 0.58) + (this.laneCount === 4 ? 0.08 : 0)
      );
      boss.bossCastLabel = 'ВЕЕРНЫЙ ЗАЛП';
    } else if (kind === 'plasma_barrage') {
      const others = allLanes.filter((l) => l !== this.activeLane);
      const lockedLane = stunLockRiskOnActive
        ? others[Math.floor(Math.random() * others.length)]
        : this.activeLane;
      if (boss.bossPhase === 3) {
        const extraPool = allLanes.filter(
          (l) => l !== lockedLane && (!stunLockRiskOnActive || l !== this.activeLane)
        );
        const extra = extraPool[Math.floor(Math.random() * extraPool.length)] ?? lockedLane;
        boss.telegraphLanes = extra === lockedLane ? [lockedLane] : [lockedLane, extra];
      } else {
        boss.telegraphLanes = [lockedLane];
      }
      boss.telegraphDuration = getBossHeavyTelegraphDuration(
        this.sector.id,
        boss.bossPhase,
        this.laneCount,
        0.92
      );
      boss.bossCastLabel = 'ПЛАЗМЕННЫЙ ОБСТРЕЛ';
    } else if (kind === 'energy_waves') {
      if (this.laneCount === 4) {
        const others = allLanes.filter((l) => l !== this.activeLane);
        const first =
          !stunLockRiskOnActive && Math.random() < 0.75
            ? this.activeLane
            : others[Math.floor(Math.random() * others.length)];
        const secondPool = allLanes.filter(
          (l) => l !== first && (!stunLockRiskOnActive || l !== this.activeLane)
        );
        const second = secondPool[Math.floor(Math.random() * secondPool.length)] ?? first;
        boss.telegraphLanes = first === second ? [first] : [first, second];
      } else {
        const candidates = allLanes.filter((l) => l !== this.activeLane);
        const safeLane =
          candidates.length > 0 && Math.random() < 0.75
            ? candidates[Math.floor(Math.random() * candidates.length)]
            : this.randomLane();
        boss.telegraphLanes = allLanes.filter((l) => l !== safeLane);
      }
      boss.telegraphDuration = Math.max(
        0.58,
        getBossHeavyTelegraphDuration(this.sector.id, boss.bossPhase, this.laneCount, 0.72)
      );
      boss.bossCastLabel = 'ЭНЕРГОБАРЬЕРЫ-ВОЛНЫ';
    } else if (kind === 'tracking_triple_shot') {
      // 3 ultra-fast bolts targeting Hero's current lane with 0.42s intervals
      const targetLane = stunLockRiskOnActive
        ? allLanes.filter((l) => l !== this.activeLane)[0]
        : this.activeLane;
      if (bo) {
        bo.attackStepIndex = 0;
        bo.attackStepTotal = 3;
      }
      boss.telegraphLanes = [targetLane];
      boss.telegraphDuration = Math.max(0.5, 0.54 + (this.laneCount === 4 ? 0.06 : 0));
      boss.bossCastLabel = 'ПРИЦЕЛЬНАЯ ОЧЕРЕДЬ';
    } else if (kind === 'cross_beams') {
      // Two-stage converging/diverging X-laser sweep (always >= 1 safe lane!)
      const inward = boss.bossAttackCycleIndex % 2 === 0;
      const edgeStage: LaneIndex[] = [0, lastLane];
      const centerStage: LaneIndex[] = this.laneCount === 4 ? [1, 2] : [1];
      const stages = inward ? [edgeStage, centerStage] : [centerStage, edgeStage];
      if (bo) {
        bo.crossInward = inward;
        bo.attackStepIndex = 0;
        bo.attackStepTotal = 2;
        bo.attackStepLanes = stages;
      }
      boss.telegraphLanes = [...stages[0]];
      boss.telegraphDuration = getBossHeavyTelegraphDuration(
        this.sector.id,
        boss.bossPhase,
        this.laneCount,
        0.95
      );
      boss.bossCastLabel = inward ? 'X-ПРОЖИГ (К ЦЕНТРУ)' : 'X-ПРОЖИГ (К КРАЯМ)';
    } else if (kind === 'cluster_barrage') {
      // 4–5 rapid checkerboard targeted explosions with shrinking crosshairs
      const count = boss.bossPhase === 3 ? 5 : 4;
      const steps: LaneIndex[][] = [];
      let prevLane: LaneIndex = -1 as LaneIndex;
      for (let s = 0; s < count; s++) {
        if (this.laneCount === 4) {
          const pair: LaneIndex[] = s % 2 === 0 ? [0, 2] : [1, 3];
          steps.push(pair);
        } else {
          const pool = allLanes.filter((l) => l !== prevLane);
          const pick =
            s === 0 && !stunLockRiskOnActive
              ? this.activeLane
              : pool[Math.floor(Math.random() * pool.length)];
          prevLane = pick;
          steps.push([pick]);
        }
      }
      if (bo) {
        bo.attackStepIndex = 0;
        bo.attackStepTotal = steps.length;
        bo.attackStepLanes = steps;
      }
      boss.telegraphLanes = [...steps[0]];
      boss.telegraphDuration = Math.max(0.56, 0.64 - (boss.bossPhase === 3 ? 0.06 : 0));
      boss.bossCastLabel = 'КАССЕТНЫЙ ШТОРМ';
    } else if (kind === 'homing_torpedoes') {
      // Launch 2 destructible homing plasma torpedoes from outer lanes (center safe)
      boss.telegraphLanes = [0, lastLane];
      boss.telegraphDuration = Math.max(
        0.72,
        getBossHeavyTelegraphDuration(this.sector.id, boss.bossPhase, this.laneCount, 0.78)
      );
      boss.bossCastLabel = 'ПЛАЗМО-ТОРПЕДЫ';
    } else {
      // sweeping_arc: high-speed electric wave across 2–3 consecutive lanes (always >= 1 edge lane safe)
      const hitLeftSide =
        stunLockRiskOnActive
          ? this.activeLane === lastLane
          : this.activeLane === 0 || (this.activeLane === 1 && Math.random() < 0.55);
      boss.telegraphLanes =
        this.laneCount === 4
          ? hitLeftSide
            ? [0, 1, 2]
            : [1, 2, 3]
          : hitLeftSide
            ? [0, 1]
            : [1, 2];
      boss.telegraphDuration = getBossHeavyTelegraphDuration(
        this.sector.id,
        boss.bossPhase,
        this.laneCount,
        0.96
      );
      boss.bossCastLabel = 'ЭЛЕКТРО-ВОЛНА';
    }

    this.setBossWarning(this.formatBossAttackWarning(kind, boss.telegraphLanes), '#F97316');
    soundEngine.bossWarning();
  }

  private setBossWarning(text: string, color = '#F97316') {
    this.bossWarningText = text;
    this.bossWarningTimer = 1.35;
    this.bossWarningColor = color;
    this.emitHud();
  }

  private formatBossAttackWarning(kind: BossAttackKind, telegraphLanes: LaneIndex[]): string {
    if (kind === 'beam') {
      const centerLanes: LaneIndex[] = this.laneCount === 4 ? [1, 2] : [1];
      const edgeLanes: LaneIndex[] = this.laneCount === 4 ? [0, 3] : [0, 2];
      const hitsCenter = centerLanes.some((l) => telegraphLanes.includes(l));
      const edgesSafe = edgeLanes.some((l) => !telegraphLanes.includes(l));
      const centerSafe = centerLanes.some((l) => !telegraphLanes.includes(l));
      if (hitsCenter && edgesSafe && !centerSafe) {
        return 'ЛУЧ ПО ЦЕНТРУ — УЙДИ НА КРАЙ';
      }
      if (!hitsCenter && centerSafe) {
        return 'ЛУЧ ПО ФЛАНГУ — УЙДИ В ЦЕНТР';
      }
      return 'ПРОЖИГАЮЩИЙ ЛУЧ — СМЕНИ ЛИНИЮ';
    }
    if (kind === 'fan_sweep') {
      return 'ВЕЕРНЫЙ ЗАЛП — УКЛОНЯЙСЯ ПО ОЧЕРЕДИ';
    }
    if (kind === 'plasma_barrage') {
      return 'ПЛАЗМЕННЫЙ ОБСТРЕЛ — УЙДИ ИЗ ПРИЦЕЛА';
    }
    if (kind === 'tracking_triple_shot') {
      return 'ПРИЦЕЛЬНАЯ ОЧЕРЕДЬ — ДВИГАЙСЯ!';
    }
    if (kind === 'cross_beams') {
      return 'X-ПРОЖИГ — СЛЕДИ ЗА СХОЖДЕНИЕМ!';
    }
    if (kind === 'cluster_barrage') {
      return 'КАССЕТНЫЙ ШТОРМ — УХОДИ ИЗ ПРИЦЕЛОВ!';
    }
    if (kind === 'homing_torpedoes') {
      return 'ПЛАЗМО-ТОРПЕДЫ — СБИВАЙ ИЛИ УКЛОНЯЙСЯ!';
    }
    if (kind === 'sweeping_arc') {
      return 'ЭЛЕКТРО-ВОЛНА — БЕГИ НА СВОБОДНЫЙ КРАЙ!';
    }
    return 'ЭНЕРГОВОЛНЫ — УЙДИ В БЕЗОПАСНУЮ ЛИНИЮ';
  }

  private updateBossMovement(boss: EnemyEntity, dt: number, actionDt: number) {
    const bo = boss.bossOverhaul;
    if (!bo) {
      boss.x += (WORLD_W / 2 - boss.x) * Math.min(1, dt * 6);
      boss.lane = 1;
      return;
    }

    const centers = this.getLaneCenters();
    const minX = Math.max(centers[0] - 8, WORLD_W / 2 - bo.profile.movement.patrolAmplitude);
    const maxX = Math.min(
      centers[this.laneCount - 1] + 8,
      WORLD_W / 2 + bo.profile.movement.patrolAmplitude
    );
    const prevX = boss.x;

    // Decay evade cooldown, hit burst accumulator, trail & weapon recoil
    bo.evadeCd = Math.max(0, bo.evadeCd - actionDt);
    bo.weaponRecoil = Math.max(0, bo.weaponRecoil - dt * 4.5);
    if (bo.evadeHitDecayTimer > 0) {
      bo.evadeHitDecayTimer -= dt;
      if (bo.evadeHitDecayTimer <= 0) {
        bo.evadeHitCount = 0;
      }
    }
    if (bo.evadeTrail) {
      bo.evadeTrail.alpha = Math.max(0, bo.evadeTrail.alpha - dt * 2.4);
      if (bo.evadeTrail.alpha <= 0.01) {
        bo.evadeTrail = null;
      }
    }

    // Active lateral evade dash interpolation (0.16–0.22s snappy cubic ease-out)
    if (bo.evadeDash) {
      bo.evadeDash.elapsed += dt;
      const p = Math.min(1, bo.evadeDash.elapsed / Math.max(0.08, bo.evadeDash.duration));
      const eased = 1 - Math.pow(1 - p, 3);
      boss.x = bo.evadeDash.fromX + (bo.evadeDash.toX - bo.evadeDash.fromX) * eased;
      if (p >= 1) {
        bo.patrolTargetX = boss.x;
        bo.patrolPauseTimer = 0.45;
        bo.evadeDash = null;
      }
    } else {
      // Pause horizontal drift during Phase transitions, interruptible casts, or heavy beam locks
      const isLockedInCast =
        boss.bossPhaseTransitionTimer > 0 ||
        boss.bossCastInterruptible ||
        (boss.telegraphLanes.length > 0 &&
          (boss.bossActiveAttackKind === 'beam' || boss.bossActiveAttackKind === 'cross_beams'));

      if (!isLockedInCast && actionDt > 0) {
        const distToTarget = bo.patrolTargetX - boss.x;
        if (Math.abs(distToTarget) < 5) {
          bo.patrolPauseTimer -= actionDt;
          if (bo.patrolPauseTimer <= 0) {
            const mp = bo.profile.movement;
            const phaseMult = boss.bossPhase === 3 ? 0.72 : boss.bossPhase === 2 ? 0.86 : 1.0;
            bo.patrolPauseTimer =
              (mp.patrolPauseMin + Math.random() * (mp.patrolPauseMax - mp.patrolPauseMin)) *
              phaseMult;
            // Pick from allowed 2-lane hull positions (only freed side-turret lanes are unlocked!)
            const bounds = this.getBossAllowedHullBounds(boss);
            const candidates = bounds.allowedMidXs.filter((mx) => Math.abs(mx - boss.x) > 12);
            bo.patrolTargetX =
              candidates.length > 0
                ? candidates[Math.floor(Math.random() * candidates.length)]
                : bounds.allowedMidXs[0];
          }
        } else {
          const bounds = this.getBossAllowedHullBounds(boss);
          bo.patrolTargetX = Math.max(bounds.minX, Math.min(bounds.maxX, bo.patrolTargetX));
          const clampedDist = bo.patrolTargetX - boss.x;
          const phaseSpeedMult = boss.bossPhase === 3 ? 1.28 : boss.bossPhase === 2 ? 1.12 : 1.0;
          const maxStep = bo.profile.movement.patrolSpeed * phaseSpeedMult * actionDt;
          boss.x += Math.sign(clampedDist) * Math.min(Math.abs(clampedDist), maxStep);
        }
      }
    }

    const rawVx = dt > 0.0001 ? (boss.x - prevX) / dt : 0;
    bo.vx += (rawVx - bo.vx) * Math.min(1, dt * 11);
    bo.lateralThrust = Math.max(-1, Math.min(1, bo.vx / 115));
    const targetBank = Math.max(-0.105, Math.min(0.105, bo.vx / 520));
    boss.bankAngle = (boss.bankAngle ?? 0) + (targetBank - (boss.bankAngle ?? 0)) * Math.min(1, dt * 10);
    boss.lane = this.findNearestLane(boss.x);
  }

  private triggerBossEvadeDash(boss: EnemyEntity, heroLane: LaneIndex) {
    const bo = boss.bossOverhaul;
    if (!bo) return;
    const bounds = this.getBossAllowedHullBounds(boss);
    const awayMidXs = bounds.allowedMidXs.filter((mx) => Math.abs(mx - boss.x) >= 32);
    if (awayMidXs.length === 0) return;

    const centers = this.getLaneCenters();
    const heroX = centers[heroLane];
    awayMidXs.sort((a, b) => Math.abs(b - heroX) - Math.abs(a - heroX));
    const toX = awayMidXs[0];
    if (Math.abs(toX - boss.x) < 28) return;

    const fromX = boss.x;
    bo.evadeDash = {
      fromX,
      toX,
      elapsed: 0,
      duration: bo.profile.movement.evadeDashDuration,
    };
    bo.evadeTrail = {
      fromX,
      fromY: boss.y,
      toX,
      toY: boss.y,
      alpha: 0.95,
    };
    bo.evadeCd =
      boss.bossPhase === 3
        ? bo.profile.movement.evadeCdPhase3
        : bo.profile.movement.evadeCdBase;
    bo.evadeHitCount = 0;

    soundEngine.phaseBlink();
    this.spawnBurst(fromX, boss.y, bo.profile.palette.accent, 10);
    this.spawnFloatingText(toX, boss.y - 36, 'МАНЁВР!', bo.profile.palette.accent, 0.96);
  }

  private updateBossSpecialAbilities(boss: EnemyEntity, dt: number, actionDt: number) {
    const bo = boss.bossOverhaul;
    if (!bo) return;
    const centers = this.getLaneCenters();

    // 1. Hologram Decoy timer (phase_blink)
    if (bo.decoy) {
      bo.decoy.timer -= dt;
      if (bo.decoy.timer <= 0) {
        this.spawnBurst(bo.decoy.x, bo.decoy.y, '#67E8F9', 8);
        bo.decoy = null;
      }
    }

    // 2. Orbiting Shield Satellites rotation & flash decay
    if (bo.orbitShields.length > 0) {
      const orbitSpeed = boss.bossPhase === 3 ? 2.15 : boss.bossPhase === 2 ? 1.85 : 1.55;
      bo.orbitAngle += orbitSpeed * actionDt;
      for (const sh of bo.orbitShields) {
        sh.hitFlash = Math.max(0, sh.hitFlash - dt);
      }
    }

    // 3. Adaptive Plating timer & idle decay
    if (bo.sameLaneIdleTimer > 0) {
      bo.sameLaneIdleTimer -= dt;
      if (bo.sameLaneIdleTimer <= 0) {
        bo.sameLaneDuration = 0;
        bo.sameLaneHitLane = null;
      }
    }
    if (bo.adaptiveTimer > 0) {
      bo.adaptiveTimer -= dt;
      if (bo.adaptiveTimer <= 0) {
        bo.adaptiveShieldLane = null;
      }
    }

    // 4. Gravity Push telegraph & Hero lane shift execution
    if (bo.gravWarnTimer > 0) {
      bo.gravWarnTimer -= dt;
      if (bo.gravWarnTimer <= 0) {
        bo.gravWarnTimer = 0;
        let dest = (this.activeLane + bo.gravPushDir) as number;
        if (dest < 0 || dest >= this.laneCount) {
          dest = this.activeLane - bo.gravPushDir;
        }
        const clamped = Math.max(0, Math.min(this.laneCount - 1, dest)) as LaneIndex;
        if (clamped !== this.activeLane) {
          const oldX = this.heroX;
          this.activeLane = clamped;
          this.heroMoveStartX = oldX;
          this.heroMoveTargetX = centers[clamped];
          this.heroMoveElapsed = 0;
          this.heroDashTrail = {
            fromX: oldX,
            toX: centers[clamped],
            timer: 0,
            duration: 0.18,
          };
          this.effects.push({
            kind: 'gravity_push_wave',
            timer: 0,
            duration: 0.42,
            x: oldX,
            y: HERO_Y,
            x2: centers[clamped],
            y2: HERO_Y,
            color: '#A855F7',
          });
          soundEngine.phaseBlink();
          this.triggerShake(5.5);
          this.spawnFloatingText(centers[clamped], HERO_Y - 40, 'ГРАВИ-СДВИГ!', '#C084FC', 1.05);
          this.emitHud();
        }
      }
    }

    // 5. Combat Holo-Twin (Phase 2–3): fires plasma bolts until destroyed or expired
    if (bo.holoTwin) {
      const twin = bo.holoTwin;
      twin.timer -= dt;
      twin.hitFlash = Math.max(0, twin.hitFlash - dt);
      twin.fireCd -= actionDt;
      if (twin.fireCd <= 0) {
        twin.fireCd = boss.bossPhase === 3 ? 1.15 : 1.38;
        const twinDmg = this.applyOverheatOutgoing(Math.round(boss.damage * 0.45), twin.lane);
        this.enemyBolts.push({
          id: this.entityCounter++,
          x: twin.x,
          y: twin.y + 24,
          vy: 420,
          damage: twinDmg,
          lane: twin.lane,
          color: '#E879F9',
          radius: 9,
          kind: 'plasma',
          isBossTrackingBolt: true,
        });
        this.spawnBurst(twin.x, twin.y + 24, '#E879F9', 6);
        soundEngine.shot(true);
      }
      if (twin.timer <= 0) {
        this.spawnBurst(twin.x, twin.y, '#E879F9', 12);
        bo.holoTwin = null;
      }
    }

    // 6. Core Overcharge (4s: open core shutters, +35% incoming dmg, rapid bonus bolts)
    if (bo.coreOverchargeTimer > 0) {
      bo.coreOverchargeTimer = Math.max(0, bo.coreOverchargeTimer - dt);
      bo.coreOverchargeShotCd -= actionDt;
      if (bo.coreOverchargeShotCd <= 0) {
        bo.coreOverchargeShotCd = 0.85;
        const targetLane = this.activeLane;
        const shotDmg = this.applyOverheatOutgoing(Math.round(boss.damage * 0.48), targetLane);
        this.enemyBolts.push({
          id: this.entityCounter++,
          x: centers[targetLane],
          y: boss.y + 30,
          vy: 560,
          damage: shotDmg,
          lane: targetLane,
          color: '#FDE047',
          radius: 10,
          kind: 'sniper_bolt',
          isBossTrackingBolt: true,
        });
        bo.weaponRecoil = 0.85;
        this.spawnBurst(centers[targetLane], boss.y + 30, '#FDE047', 6);
        soundEngine.shot(true);
      }
    }

    // Periodic special ability scheduler (cycles through the Boss's 2 assigned abilities)
    bo.abilityCd -= actionDt;
    if (bo.abilityCd <= 0 && boss.telegraphLanes.length === 0) {
      const abilities = bo.profile.abilities;
      const activeEligible: BossSpecialAbilityId[] = abilities.filter((ab) => {
        if (ab === 'adaptive_plating') return false; // Passive reactive trigger
        if (ab === 'holo_twin' && (boss.bossPhase < 2 || bo.holoTwin !== null)) return false;
        if (ab === 'orbit_shields' && bo.orbitShields.length >= 2) return false;
        if (ab === 'core_overcharge' && bo.coreOverchargeTimer > 0) return false;
        if (ab === 'gravity_push' && bo.gravWarnTimer > 0) return false;
        return true;
      });

      if (activeEligible.length > 0) {
        const chosen = activeEligible[bo.abilityCursor % activeEligible.length];
        bo.abilityCursor += 1;
        this.triggerBossSpecialAbility(boss, bo, chosen);
        bo.abilityCd =
          boss.bossPhase === 3
            ? 6.4 + Math.random() * 1.4
            : boss.bossPhase === 2
              ? 7.8 + Math.random() * 1.6
              : 9.4 + Math.random() * 1.8;
      } else {
        bo.abilityCd = 2.6;
      }
    }
  }

  private triggerBossSpecialAbility(
    boss: EnemyEntity,
    bo: BossOverhaulRuntimeState,
    ability: BossSpecialAbilityId
  ) {
    const centers = this.getLaneCenters();
    const allLanes = this.getAllLanes();
    const label = BOSS_ABILITY_LABELS[ability];

    if (ability === 'phase_blink') {
      const oldX = boss.x;
      const oldLane = this.findNearestLane(oldX);
      const oppositeLane: LaneIndex =
        oldLane <= 0 ? ((this.laneCount - 1) as LaneIndex) : oldLane >= this.laneCount - 1 ? 0 : Math.random() < 0.5 ? 0 : ((this.laneCount - 1) as LaneIndex);
      const minX = Math.max(centers[0] - 8, WORLD_W / 2 - bo.profile.movement.patrolAmplitude);
      const maxX = Math.min(
        centers[this.laneCount - 1] + 8,
        WORLD_W / 2 + bo.profile.movement.patrolAmplitude
      );
      const destX = Math.max(minX, Math.min(maxX, centers[oppositeLane]));
      bo.decoy = { x: oldX, y: boss.y, lane: oldLane, timer: 1.8, maxTimer: 1.8 };
      bo.evadeTrail = { fromX: oldX, fromY: boss.y, toX: destX, toY: boss.y, alpha: 1.0 };
      boss.x = destX;
      bo.patrolTargetX = destX;
      boss.lane = this.findNearestLane(destX);
      soundEngine.phaseBlink();
      this.spawnBurst(oldX, boss.y, '#67E8F9', 12);
      this.spawnBurst(destX, boss.y, bo.profile.palette.accent, 14);
      this.spawnFloatingText(destX, boss.y - 38, label, '#67E8F9', 1.02);
    } else if (ability === 'orbit_shields') {
      const count = boss.bossPhase >= 2 ? 3 : 2;
      this.spawnBossOrbitShields(bo, count);
      soundEngine.hitShield();
      this.spawnBurst(boss.x, boss.y, '#38BDF8', 14);
      this.spawnFloatingText(boss.x, boss.y - 38, label, '#38BDF8', 1.0);
    } else if (ability === 'gravity_push') {
      bo.gravWarnMax = 0.7;
      bo.gravWarnTimer = 0.7;
      bo.gravPushDir =
        this.activeLane === 0
          ? 1
          : this.activeLane === this.laneCount - 1
            ? -1
            : Math.random() < 0.5
              ? -1
              : 1;
      this.setBossWarning('ГРАВИ-ИМПУЛЬС — СДВИГ ЛИНИИ!', '#C084FC');
      soundEngine.bossWarning();
      this.spawnFloatingText(boss.x, boss.y - 38, label, '#C084FC', 1.0);
    } else if (ability === 'holo_twin') {
      const bossLane = this.findNearestLane(boss.x);
      const oppositePool = allLanes.filter((l) => l !== bossLane);
      const twinLane =
        oppositePool[oppositePool.length - 1] ?? (bossLane === 0 ? ((this.laneCount - 1) as LaneIndex) : 0);
      const twinHp = Math.max(70, Math.round(this.getHeroBaseDamage() * 3.8));
      bo.holoTwin = {
        id: this.entityCounter++,
        x: centers[twinLane],
        y: boss.y + 18,
        lane: twinLane,
        hp: twinHp,
        maxHp: twinHp,
        timer: 6.0,
        maxTimer: 6.0,
        fireCd: 0.9,
        hitFlash: 0,
      };
      soundEngine.phaseBlink();
      this.spawnBurst(centers[twinLane], boss.y + 18, '#E879F9', 14);
      this.spawnFloatingText(centers[twinLane], boss.y - 26, label, '#F5D0FE', 1.02);
    } else if (ability === 'core_overcharge') {
      bo.coreOverchargeTimer = 4.0;
      bo.coreOverchargeShotCd = 0.55;
      soundEngine.bossWarning();
      this.spawnBurst(boss.x, boss.y, '#FDE047', 16);
      this.spawnFloatingText(boss.x, boss.y - 38, 'ФОРСАЖ ЯДРА (+35% УРОН)!', '#FDE047', 1.08);
      this.setBossWarning('ФОРСАЖ РЕАКТОРА — БЕЙ В ОТКРЫТОЕ ЯДРО (+35%)!', '#FDE047');
    }
  }

  private updateBoss(boss: EnemyEntity, dt: number, _moveMult: number, actionDt: number) {
    const restY = 116;
    if (boss.y < restY) {
      boss.y = Math.min(restY, boss.y + 62 * dt);
      return;
    }

    this.updateBossMovement(boss, dt, actionDt);
    boss.bossReconfigFlash = Math.max(0, boss.bossReconfigFlash - dt);

    // Post-attack golden overheat vulnerability window (3.5s)
    if (boss.bossOverheatTimer > 0) {
      boss.bossOverheatTimer = Math.max(0, boss.bossOverheatTimer - dt);
      if (boss.bossOverheatTimer <= 0 && !boss.bossHasPermanentVulnPattern) {
        boss.bossVulnerableLane = null;
      }
    }

    // 1.2s invulnerable reconfiguration at 66% and 33% HP thresholds
    if (boss.bossPhaseTransitionTimer > 0) {
      boss.bossPhaseTransitionTimer = Math.max(0, boss.bossPhaseTransitionTimer - dt);
      boss.bossCastLabel = 'ПЕРЕСТРОЙКА ЯДРА';
      if (boss.bossPhaseTransitionTimer <= 0) {
        boss.bossCastLabel = null;
        boss.attackCooldown = 0.65;
      }
      return;
    }

    // Fallback phase check if HP dropped outside normal damage handlers
    if (boss.bossPhase === 1 && boss.hp <= Math.ceil(boss.maxHp * 0.66)) {
      this.triggerBossPhaseTransition(boss, 2);
      return;
    }
    if (boss.bossPhase === 2 && boss.hp <= Math.ceil(boss.maxHp * 0.33)) {
      this.triggerBossPhaseTransition(boss, 3);
      return;
    }

    const bossColor = this.getBossAccentColor(boss.type);

    const centers = this.getLaneCenters();
    const allLanes = this.getAllLanes();

    // Update 6 new Boss special abilities (blink, orbit shields, adaptive plating, gravity push, holo twin, core overcharge)
    this.updateBossSpecialAbilities(boss, dt, actionDt);

    // Update destructible side modules on outer flank lanes
    for (const mod of boss.bossModules) {
      mod.hitFlash = Math.max(0, mod.hitFlash - dt);
      if (mod.destroyed) continue;
      const mx = centers[mod.lane];
      const my = boss.y + 18;

      if (mod.kind === 'hangar') {
        mod.actionTimer -= actionDt;
        if (mod.actionTimer <= 0) {
          mod.actionTimer = (boss.bossPhase === 3 ? 5.2 : boss.bossPhase === 2 ? 5.8 : 6.8) * (this.laneCount === 4 ? 1.15 : 1.0);
          const spawnType: EnemyType = Math.random() < 0.65 ? 'sapper' : 'medic';
          if (this.spawnBossMinion(spawnType, mod.lane, false, my + 24)) {
            this.spawnBurst(mx, my + 12, mod.accentColor, 8);
            this.spawnFloatingText(mx, my + 24, spawnType === 'sapper' ? 'САПЁР' : 'МЕДИК', mod.accentColor, 0.8);
          }
        }
      } else if (mod.kind === 'void_node') {
        mod.actionTimer -= actionDt;
        if (mod.actionTimer <= 0) {
          mod.actionTimer = (boss.bossPhase === 3 ? 5.4 : 6.0) * (this.laneCount === 4 ? 1.15 : 1.0);
          if (this.spawnBossMinion('phase_jumper', mod.lane, false, my + 24)) {
            this.spawnBurst(mx, my + 12, '#C084FC', 8);
            this.spawnFloatingText(mx, my + 24, 'ПРЫГУН', '#E9D5FF', 0.8);
          }
        }
      } else if (mod.kind === 'sniper_pod') {
        if (boss.telegraphLanes.length === 0) {
          mod.sniperAim += actionDt / (boss.bossPhase === 3 ? 1.85 : boss.bossPhase === 2 ? 2.15 : 2.65);
          if (mod.sniperAim >= 1) {
            mod.sniperAim = 0;
            const boltDmg = this.applyOverheatOutgoing(Math.round(boss.damage * 0.42), mod.lane);
            this.enemyBolts.push({
              x: mx,
              y: my + 18,
              vy: 590,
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
          mod.actionTimer = boss.bossPhase === 3 ? 1.6 : boss.bossPhase === 2 ? 1.85 : 2.4;
          const boltDmg = this.applyOverheatOutgoing(Math.round(boss.damage * 0.36), mod.lane);
          this.enemyBolts.push({
            x: mx,
            y: my + 18,
            vy: 370,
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
    if (boss.bossHasPermanentVulnPattern) {
      boss.bossPatternTimer -= actionDt;
      if (boss.bossPatternTimer <= 0) {
        const interval =
          boss.type === 'boss_perimeter'
            ? 5.5
            : boss.type === 'boss_architect'
              ? boss.bossPhase >= 2
                ? 6.4
                : 8.0
              : boss.bossPhase >= 2
                ? 5.2
                : 6.4;
        boss.bossPatternTimer = interval;
        const others = allLanes.filter((l) => l !== boss.bossVulnerableLane);
        const nextVuln = others[Math.floor(Math.random() * others.length)];
        boss.bossVulnerableLane = nextVuln;
        boss.bossShieldedLanes = allLanes.filter((l) => l !== nextVuln);
        if (boss.type === 'boss_chronos' || boss.type === 'boss_chronos_x' || boss.type === 'boss_chrono_nemesis') {
          boss.bossCryoLane = boss.bossShieldedLanes[0] ?? 0;
        }
        boss.bossReconfigFlash = 0.55;
        this.spawnBurst(centers[nextVuln], boss.y + 18, '#FDE047', 12);
        this.spawnFloatingText(
          centers[nextVuln],
          boss.y + 42,
          'УЯЗВИМАЯ ЛИНИЯ!',
          '#FDE047',
          0.95
        );
      }
    }

    // Engineer / Hydra / Corrosion Hydra / Swarm Smith / Astral Seraph / Prism Sovereign hangar regeneration while any hangar stays intact
    if (
      boss.type === 'boss_engineer' ||
      boss.type === 'boss_hydra' ||
      boss.type === 'boss_corrosion_hydra' ||
      boss.type === 'boss_swarm_smith' ||
      boss.type === 'boss_astral_seraph' ||
      boss.type === 'boss_prism_sovereign'
    ) {
      const aliveHangars = boss.bossModules.some((m) => !m.destroyed && m.kind === 'hangar');
      if (aliveHangars && boss.hp < boss.maxHp) {
        boss.bossRegenTimer -= actionDt;
        if (boss.bossRegenTimer <= 0) {
          boss.bossRegenTimer = 4.2;
          const healAmt = Math.round(boss.maxHp * 0.015);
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

    // Cryo / Chronos / Magnet Colossus / Chronos X / Arsenal / Ice Leviathan / Gravity Archon / Pulsar Leviathan freeze & shards
    if (
      boss.type === 'boss_cryo' ||
      boss.type === 'boss_chronos' ||
      boss.type === 'boss_magnet_colossus' ||
      boss.type === 'boss_chronos_x' ||
      boss.type === 'boss_arsenal' ||
      boss.type === 'boss_ice_leviathan' ||
      boss.type === 'boss_gravity_archon' ||
      boss.type === 'boss_pulsar_leviathan' ||
      boss.type === 'boss_chrono_nemesis'
    ) {
      if (
        boss.type === 'boss_cryo' ||
        boss.type === 'boss_magnet_colossus' ||
        boss.type === 'boss_ice_leviathan' ||
        boss.type === 'boss_gravity_archon' ||
        boss.type === 'boss_pulsar_leviathan'
      ) {
        boss.bossPatternTimer -= actionDt;
        if (boss.bossPatternTimer <= 0) {
          boss.bossPatternTimer = boss.omega ? 5.0 : 6.2;
          const others = allLanes.filter((l) => l !== boss.bossCryoLane);
          boss.bossCryoLane = others[Math.floor(Math.random() * others.length)];
          boss.bossReconfigFlash = 0.45;
          this.spawnFloatingText(
            centers[boss.bossCryoLane],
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
          boss.bossPhase === 3 ? 2.1 : boss.bossPhase === 2 ? 2.4 : 2.8;
        const targetLanes = allLanes.filter((l) => l !== boss.bossCryoLane);
        const shardHp = Math.max(18, Math.round(this.getHeroBaseDamage() * 1.45));
        for (const sl of targetLanes) {
          this.enemyBolts.push({
            id: this.entityCounter++,
            x: centers[sl],
            y: boss.y + 34,
            vy: boss.type === 'boss_arsenal' ? 180 : 145,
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
      boss.type.startsWith('boss_abyss_') ||
      boss.type.startsWith('boss_astral_') ||
      boss.type.startsWith('boss_gravity_') ||
      boss.type.startsWith('boss_dark_') ||
      boss.type.startsWith('boss_prism_') ||
      boss.type.startsWith('boss_pulsar_') ||
      boss.type.startsWith('boss_chrono_') ||
      boss.type.startsWith('boss_crimson_') ||
      boss.type.startsWith('boss_supernova_') ||
      boss.type === 'boss_eternal_horizon' ||
      boss.type === 'boss_astral_colossus' ||
      boss.type === 'boss_rift_overlord' ||
      (boss.type === 'boss_core' && boss.bossPhase >= 2)
    ) {
      boss.summonCooldown -= actionDt;
      if (boss.summonCooldown <= 0) {
        const flankLanes: [LaneIndex, LaneIndex] =
          this.laneCount === 4 ? [0, 2] : [0, 2];
        const phaseScale =
          (boss.bossPhase === 3 ? 0.88 : 1.0) * (this.laneCount === 4 ? 1.15 : 1.0);
        if (boss.type === 'boss_cryo') {
          boss.summonCooldown = 8.4 * phaseScale;
          this.spawnBossMinion('medic', flankLanes[0], false);
          this.spawnBossMinion('phase_jumper', flankLanes[1], false);
          this.spawnFloatingText(boss.x, boss.y + 34, 'РЕМОНТНЫЙ ОТРЯД', '#38BDF8', 0.9);
        } else if (boss.type === 'boss_ice_leviathan') {
          boss.summonCooldown = (boss.omega ? 6.6 : 7.8) * phaseScale;
          this.spawnBossMinion('cryo_drone', flankLanes[0], Boolean(boss.omega));
          this.spawnBossMinion('warper', flankLanes[1], false);
        } else if (boss.type === 'boss_phantom_dreadnought') {
          boss.summonCooldown = (boss.omega ? 6.4 : 7.6) * phaseScale;
          this.spawnBossMinion('warper', flankLanes[0], Boolean(boss.omega));
          this.spawnBossMinion('stealth', flankLanes[1], false);
        } else if (boss.type === 'boss_energy_devourer') {
          boss.summonCooldown = (boss.omega ? 6.4 : 7.6) * phaseScale;
          this.spawnBossMinion('siphon', flankLanes[0], Boolean(boss.omega));
          this.spawnBossMinion('volatile', flankLanes[1], false);
        } else if (boss.type === 'boss_mirror_emperor') {
          boss.summonCooldown = (boss.omega ? 6.4 : 7.6) * phaseScale;
          this.spawnBossMinion('reflector', flankLanes[0], Boolean(boss.omega));
          this.spawnBossMinion('linker', flankLanes[1], false);
        } else if (boss.type === 'boss_titan_rammer') {
          boss.summonCooldown = (boss.omega ? 6.8 : 7.8) * phaseScale;
          this.spawnBossMinion('rammer', flankLanes[0], Boolean(boss.omega));
          this.spawnBossMinion('parasite', flankLanes[1], false);
        } else if (boss.type === 'boss_swarm_smith') {
          boss.summonCooldown = (boss.omega ? 6.8 : 7.8) * phaseScale;
          this.spawnBossMinion('brood_queen', flankLanes[0], false);
          this.spawnBossMinion('volatile', flankLanes[1], Boolean(boss.omega));
        } else if (boss.type === 'boss_triple_singularity') {
          boss.summonCooldown = (boss.omega ? 6.2 : 7.4) * phaseScale;
          this.spawnBossMinion('linker', flankLanes[0], Boolean(boss.omega));
          this.spawnBossMinion('warper', flankLanes[1], true);
        } else if (boss.type === 'boss_entropy_lord') {
          boss.summonCooldown = (boss.omega ? 6.2 : 7.4) * phaseScale;
          this.spawnBossMinion('volatile', flankLanes[0], true);
          this.spawnBossMinion('siphon', flankLanes[1], Boolean(boss.omega));
        } else if (boss.type === 'boss_high_inquisitor') {
          boss.summonCooldown = (boss.omega ? 6.2 : 7.2) * phaseScale;
          this.spawnBossMinion('nexus_guard', flankLanes[0], Boolean(boss.omega));
          this.spawnBossMinion('reflector', flankLanes[1], true);
        } else if (boss.type === 'boss_primal_source') {
          boss.summonCooldown = (boss.bossSubPhase3 ? 5.6 : 6.6) * (this.laneCount === 4 ? 1.15 : 1.0);
          this.spawnBossMinion(boss.bossSubPhase3 ? 'nexus_guard' : 'warper', flankLanes[0], true);
          this.spawnBossMinion(boss.bossSubPhase3 ? 'brood_queen' : 'siphon', flankLanes[1], true);
        } else if (boss.type === 'boss_abyss_warden' || boss.type === 'boss_astral_seraph') {
          boss.summonCooldown = 6.6 * phaseScale;
          this.spawnBossMinion('astral_lancer', flankLanes[0], boss.bossPhase >= 2);
          this.spawnBossMinion('entropy_sentinel', flankLanes[1], false);
        } else if (boss.type === 'boss_gravity_archon' || boss.type === 'boss_prism_sovereign') {
          boss.summonCooldown = 6.4 * phaseScale;
          this.spawnBossMinion('singularity_orb', flankLanes[0], boss.bossPhase >= 2);
          this.spawnBossMinion('abyssal_leecher', flankLanes[1], false);
        } else if (boss.type === 'boss_dark_forge_titan' || boss.type === 'boss_crimson_behemoth') {
          boss.summonCooldown = (boss.omega ? 6.0 : 6.6) * phaseScale;
          this.spawnBossMinion('cosmic_juggernaut', flankLanes[0], Boolean(boss.omega));
          this.spawnBossMinion('astral_lancer', flankLanes[1], true);
        } else if (boss.type === 'boss_pulsar_leviathan' || boss.type === 'boss_chrono_nemesis') {
          boss.summonCooldown = (boss.omega ? 5.9 : 6.4) * phaseScale;
          this.spawnBossMinion('abyssal_leecher', flankLanes[0], true);
          this.spawnBossMinion('singularity_orb', flankLanes[1], Boolean(boss.omega));
        } else if (
          boss.type === 'boss_supernova_avatar' ||
          boss.type === 'boss_eternal_horizon' ||
          boss.type === 'boss_astral_colossus' ||
          boss.type === 'boss_rift_overlord'
        ) {
          boss.summonCooldown = (boss.bossSubPhase3 ? 5.4 : 6.2) * (this.laneCount === 4 ? 1.15 : 1.0);
          this.spawnBossMinion(boss.bossSubPhase3 ? 'cosmic_juggernaut' : 'entropy_sentinel', flankLanes[0], true);
          this.spawnBossMinion(boss.bossSubPhase3 ? 'astral_lancer' : 'singularity_orb', flankLanes[1], true);
        } else if (boss.type === 'boss_architect') {
          boss.summonCooldown = (boss.bossPhase >= 2 ? 7.0 : 8.4) * phaseScale;
          this.spawnBossMinion(boss.bossPhase >= 2 ? 'sapper' : 'phase_jumper', flankLanes[0], false);
          this.spawnBossMinion(boss.bossPhase >= 2 ? 'medic' : 'sapper', flankLanes[1], false);
          this.spawnFloatingText(boss.x, boss.y + 34, 'ГВАРДИЯ ШПИЛЯ', '#34D399', 0.9);
        } else if (boss.type === 'boss_void' || boss.type === 'boss_stardevourer') {
          boss.summonCooldown = (boss.bossPhase >= 2 ? 6.8 : 8.2) * phaseScale;
          this.spawnBossMinion(boss.bossPhase >= 2 ? 'phase_jumper' : 'sniper', flankLanes[0], false);
          this.spawnBossMinion(boss.bossPhase >= 2 ? 'leech' : 'phase_jumper', flankLanes[1], false);
        } else if (boss.type === 'boss_helios') {
          boss.summonCooldown = 8.4 * phaseScale;
          this.spawnBossMinion('juggernaut', flankLanes[0], false);
          this.spawnBossMinion('sniper', flankLanes[1], false);
          this.spawnFloatingText(boss.x, boss.y + 34, 'КОРОНА ГЕЛИОСА', '#FB923C', 0.9);
        } else if (boss.type === 'boss_omega') {
          boss.summonCooldown = (boss.bossPhase >= 2 ? 6.8 : 8.4) * phaseScale;
          this.spawnBossMinion(boss.bossPhase >= 2 ? 'sapper' : 'sniper', flankLanes[0], boss.bossPhase >= 2);
          this.spawnBossMinion(boss.bossPhase >= 2 ? 'medic' : 'phase_jumper', flankLanes[1], boss.bossPhase >= 2);
          this.spawnFloatingText(boss.x, boss.y + 34, 'ПРОТОКОЛ ОМЕГА', '#F472B6', 0.9);
        } else if (boss.type === 'boss_vulcan') {
          boss.summonCooldown = 7.8 * phaseScale;
          this.spawnBossMinion('berserker', flankLanes[0], boss.bossPhase >= 2);
          this.spawnBossMinion('sapper', flankLanes[1], false);
        } else if (boss.type === 'boss_stormbird') {
          boss.summonCooldown = 7.6 * phaseScale;
          this.spawnBossMinion('phase_jumper', flankLanes[0], false);
          this.spawnBossMinion('jammer', flankLanes[1], false);
        } else if (boss.type === 'boss_matriarch') {
          boss.summonCooldown = 7.4 * phaseScale;
          this.spawnBossMinion('stealth', flankLanes[0], boss.bossPhase >= 2);
          this.spawnBossMinion('stealth', flankLanes[1], false);
        } else if (boss.type === 'boss_corrosion_hydra') {
          boss.summonCooldown = 7.6 * phaseScale;
          this.spawnBossMinion('splitter', flankLanes[0], false);
          this.spawnBossMinion('leech', flankLanes[1], false);
        } else if (boss.type === 'boss_magnet_colossus') {
          boss.summonCooldown = 7.6 * phaseScale;
          this.spawnBossMinion('shield_proj', flankLanes[0], false);
          this.spawnBossMinion('breaker', flankLanes[1], false);
        } else if (boss.type === 'boss_arsenal') {
          boss.summonCooldown = 7.6 * phaseScale;
          this.spawnBossMinion('mortar', flankLanes[0], false);
          this.spawnBossMinion('sniper', flankLanes[1], boss.bossPhase >= 2);
        } else if (boss.type === 'boss_chronos_x' || boss.type === 'boss_chronos') {
          boss.summonCooldown = 7.2 * phaseScale;
          this.spawnBossMinion('chrono', flankLanes[0], boss.bossPhase >= 2);
          this.spawnBossMinion('mirror', flankLanes[1], false);
        } else if (boss.type === 'boss_megaconveyor') {
          boss.summonCooldown = 6.9 * phaseScale;
          this.spawnBossMinion('incubator', flankLanes[0], false);
          this.spawnBossMinion('splitter', flankLanes[1], true);
        } else if (boss.type === 'boss_nexus_abs') {
          boss.summonCooldown = (boss.bossSubPhase3 ? 5.6 : 6.8) * (this.laneCount === 4 ? 1.15 : 1.0);
          this.spawnBossMinion(boss.bossSubPhase3 ? 'breaker' : 'mirror', flankLanes[0], true);
          this.spawnBossMinion(boss.bossSubPhase3 ? 'commander' : 'chrono', flankLanes[1], true);
        } else if (
          boss.type === 'boss_prism' ||
          boss.type === 'boss_singularity' ||
          boss.type === 'boss_magnetar' ||
          boss.type === 'boss_crimson' ||
          boss.type === 'boss_eternity'
        ) {
          boss.summonCooldown = (boss.bossPhase >= 2 ? 6.4 : 7.8) * phaseScale;
          this.spawnBossMinion('juggernaut', flankLanes[0], boss.bossPhase >= 2);
          this.spawnBossMinion('sapper', flankLanes[1], false);
        } else {
          boss.summonCooldown = 7.8 * phaseScale;
          flankLanes.forEach((l) => this.spawnBossMinion('sapper', l, false));
          this.spawnFloatingText(boss.x, boss.y + 34, 'ПРИЗЫВ САПЁРОВ', '#EF4444', 0.9);
        }
      }
    }

    // Telegraphed 3-lane boss special attacks (always >= 1 safe lane)
    if (boss.telegraphLanes.length > 0) {
      boss.telegraphTimer += actionDt;
      if (boss.telegraphTimer >= boss.telegraphDuration) {
        if (
          (boss.type === 'boss_chronos_x' ||
            boss.type === 'boss_chrono_nemesis' ||
            boss.type === 'boss_supernova_avatar' ||
            boss.type === 'boss_eternal_horizon' ||
            boss.type === 'boss_rift_overlord') &&
          boss.bossCastInterruptible
        ) {
          const heal = Math.round(boss.maxHp * 0.12);
          boss.hp = Math.min(boss.maxHp, boss.hp + heal);
          this.spawnFloatingText(boss.x, boss.y - 28, `ОТКАТ +${heal} ОЗ!`, '#A78BFA', 1.2);
          soundEngine.medicHeal();
          this.triggerShake(8);
          boss.telegraphLanes = [];
          boss.telegraphTimer = 0;
          boss.bossCastLabel = null;
          boss.bossCastInterruptible = false;
          boss.bossInterruptDamage = 0;
          boss.bossActiveAttackKind = null;
          this.startBossOverheat(boss);
          boss.attackCooldown = boss.bossPhase === 3 ? 2.1 : boss.bossPhase === 2 ? 2.7 : 3.35;
          return;
        }

        const kind = boss.bossActiveAttackKind;
        const firedLanes = [...boss.telegraphLanes];
        const heroHit = firedLanes.includes(this.activeLane);
        const bo = boss.bossOverhaul;
        const overchargeActive = Boolean(bo && bo.coreOverchargeTimer > 0);
        const nextPause = getBossAttackPause(boss.bossPhase, overchargeActive);
        if (bo) {
          bo.weaponRecoil = 1.0;
        }

        if (kind === 'energy_waves') {
          const orbHp = Math.max(36, Math.round(this.getHeroBaseDamage() * 2.1));
          const orbSpeed = boss.bossPhase === 3 ? 230 : 195;
          const orbDmg = Math.max(10, Math.round(boss.damage * 0.85));
          for (const l of firedLanes) {
            this.enemyBolts.push({
              id: this.entityCounter++,
              x: centers[l],
              y: boss.y + 38,
              vy: orbSpeed,
              damage: this.applyOverheatOutgoing(orbDmg, l),
              lane: l,
              color: '#FB923C',
              destructible: true,
              hp: orbHp,
              maxHp: orbHp,
              radius: 20,
              hitFlash: 0,
              kind: 'boss_orb',
            });
            this.spawnBurst(centers[l], boss.y + 38, '#FB923C', 10);
          }
          this.spawnFloatingText(boss.x, boss.y + 34, 'ЭНЕРГОСФЕРЫ!', '#FB923C', 1.0);
          this.triggerShake(7);
          boss.telegraphLanes = [];
          boss.telegraphTimer = 0;
          boss.bossCastLabel = null;
          boss.bossActiveAttackKind = null;
          this.startBossOverheat(boss);
          boss.attackCooldown = nextPause;
          return;
        }

        if (kind === 'tracking_triple_shot') {
          const shotLane = firedLanes[0] ?? this.activeLane;
          const boltDmg = this.applyOverheatOutgoing(Math.round(boss.damage * 0.68), shotLane);
          this.enemyBolts.push({
            id: this.entityCounter++,
            x: centers[shotLane],
            y: boss.y + 34,
            vy: 860,
            damage: boltDmg,
            lane: shotLane,
            color: '#F43F5E',
            radius: 11,
            kind: 'sniper_bolt',
            isBossTrackingBolt: true,
          });
          soundEngine.shot(true);
          this.spawnBurst(centers[shotLane], boss.y + 34, '#F43F5E', 10);
          this.triggerShake(5.5);

          if (bo && bo.attackStepIndex + 1 < bo.attackStepTotal) {
            bo.attackStepIndex += 1;
            boss.telegraphLanes = [this.activeLane];
            boss.telegraphTimer = 0;
            boss.telegraphDuration = 0.42;
            boss.bossCastLabel = `ПРИЦЕЛЬНАЯ ОЧЕРЕДЬ (${bo.attackStepIndex + 1}/3)`;
            soundEngine.bossWarning();
            return;
          }

          boss.telegraphLanes = [];
          boss.telegraphTimer = 0;
          boss.bossCastLabel = null;
          boss.bossActiveAttackKind = null;
          this.startBossOverheat(boss);
          boss.attackCooldown = nextPause;
          return;
        }

        if (kind === 'cross_beams') {
          soundEngine.bossBeam();
          const crossDmg = this.applyOverheatOutgoing(Math.round(boss.damage * 1.02), firedLanes[0]);
          for (const l of firedLanes) {
            this.effects.push({
              kind: 'cross_beam',
              timer: 0,
              duration: 0.44,
              lane: l,
              x: boss.x,
              y: boss.y + 22,
              x2: centers[l],
              y2: BASTION_Y,
              color: '#F43F5E',
            });
          }
          if (heroHit) {
            this.damageBastion(crossDmg);
            this.spawnFloatingText(this.heroX, HERO_Y - 34, 'X-ПРОЖИГ!', '#FB7185', 1.0);
          } else {
            this.spawnFloatingText(this.heroX, HERO_Y - 32, 'ЧИСТО!', '#67E8F9', 0.85);
          }
          this.triggerShake(9.5);

          if (bo && bo.attackStepIndex + 1 < bo.attackStepLanes.length) {
            bo.attackStepIndex += 1;
            boss.telegraphLanes = [...bo.attackStepLanes[bo.attackStepIndex]];
            boss.telegraphTimer = 0;
            boss.telegraphDuration = Math.max(
              0.74,
              getBossHeavyTelegraphDuration(this.sector.id, boss.bossPhase, this.laneCount, 0.78)
            );
            boss.bossCastLabel = bo.crossInward ? 'X-ПРОЖИГ · ЦЕНТР!' : 'X-ПРОЖИГ · ФЛАНГИ!';
            soundEngine.bossWarning();
            return;
          }

          boss.telegraphLanes = [];
          boss.telegraphTimer = 0;
          boss.bossCastLabel = null;
          boss.bossActiveAttackKind = null;
          this.startBossOverheat(boss);
          boss.attackCooldown = nextPause;
          return;
        }

        if (kind === 'cluster_barrage') {
          soundEngine.enemyExplode(true);
          const clusterDmg = this.applyOverheatOutgoing(Math.round(boss.damage * 0.74), firedLanes[0]);
          for (const l of firedLanes) {
            this.effects.push({
              kind: 'cluster_blast',
              timer: 0,
              duration: 0.42,
              x: centers[l],
              y: HERO_Y - 8,
              lane: l,
              radius: 44,
              color: '#FB923C',
            });
            this.spawnBurst(centers[l], HERO_Y - 8, '#FB923C', 14);
          }
          if (heroHit) {
            this.damageBastion(clusterDmg);
          }
          this.triggerShake(7.5);

          if (bo && bo.attackStepIndex + 1 < bo.attackStepLanes.length) {
            bo.attackStepIndex += 1;
            boss.telegraphLanes = [...bo.attackStepLanes[bo.attackStepIndex]];
            boss.telegraphTimer = 0;
            boss.telegraphDuration = Math.max(0.52, 0.58 - (boss.bossPhase === 3 ? 0.05 : 0));
            boss.bossCastLabel = `КАССЕТНЫЙ ШТОРМ (${bo.attackStepIndex + 1}/${bo.attackStepLanes.length})`;
            soundEngine.bossWarning();
            return;
          }

          boss.telegraphLanes = [];
          boss.telegraphTimer = 0;
          boss.bossCastLabel = null;
          boss.bossActiveAttackKind = null;
          this.startBossOverheat(boss);
          boss.attackCooldown = nextPause;
          return;
        }

        if (kind === 'homing_torpedoes') {
          const torpHp = Math.max(28, Math.round(this.getHeroBaseDamage() * 1.75));
          const torpDmg = Math.max(12, Math.round(boss.damage * 0.82));
          for (const l of firedLanes) {
            this.enemyBolts.push({
              id: this.entityCounter++,
              x: centers[l],
              y: boss.y + 34,
              vy: 235,
              vx: 0,
              homingTimer: 0.35,
              lockedSpeed: boss.bossPhase === 3 ? 620 : 550,
              damage: this.applyOverheatOutgoing(torpDmg, l),
              lane: l,
              color: '#F97316',
              destructible: true,
              hp: torpHp,
              maxHp: torpHp,
              radius: 16,
              hitFlash: 0,
              kind: 'rocket',
              isBossTorpedo: true,
            });
            this.spawnBurst(centers[l], boss.y + 34, '#FDE047', 10);
          }
          soundEngine.shot(true);
          this.spawnFloatingText(boss.x, boss.y + 34, 'ПЛАЗМО-ТОРПЕДЫ!', '#F97316', 1.02);
          this.triggerShake(6.5);
          boss.telegraphLanes = [];
          boss.telegraphTimer = 0;
          boss.bossCastLabel = null;
          boss.bossActiveAttackKind = null;
          this.startBossOverheat(boss);
          boss.attackCooldown = nextPause;
          return;
        }

        if (kind === 'sweeping_arc') {
          soundEngine.bossBeam();
          const arcDmg = this.applyOverheatOutgoing(Math.round(boss.damage * 0.94), firedLanes[0]);
          this.effects.push({
            kind: 'electric_arc',
            timer: 0,
            duration: 0.46,
            lanes: [...firedLanes],
            y: HERO_Y - 12,
            color: '#38BDF8',
          });
          for (const l of firedLanes) {
            this.spawnBurst(centers[l], HERO_Y - 12, '#38BDF8', 12);
          }
          if (heroHit) {
            this.damageBastion(arcDmg);
            this.spawnFloatingText(this.heroX, HERO_Y - 34, 'ЭЛЕКТРО-УДАР!', '#38BDF8', 1.02);
          } else {
            this.spawnFloatingText(this.heroX, HERO_Y - 32, 'ЧИСТО!', '#67E8F9', 0.85);
          }
          this.triggerShake(9);
          boss.telegraphLanes = [];
          boss.telegraphTimer = 0;
          boss.bossCastLabel = null;
          boss.bossActiveAttackKind = null;
          this.startBossOverheat(boss);
          boss.attackCooldown = nextPause;
          return;
        }

        // Visual beam / slam on telegraphed lanes
        for (const l of firedLanes) {
          this.effects.push({
            kind: 'boss_slam',
            timer: 0,
            duration: 0.45,
            lane: l,
            color: kind === 'plasma_barrage' ? '#FB923C' : bossColor,
          });
        }

        if (kind === 'beam') {
          soundEngine.bossBeam();
          const beamDmg = this.applyOverheatOutgoing(
            firedLanes.length > 1 ? Math.round(boss.damage * 1.15) : boss.damage,
            firedLanes[0]
          );
          if (heroHit) {
            this.damageBastion(beamDmg);
            this.bossSlowFireTimer = 1.5;
            this.spawnFloatingText(this.heroX, HERO_Y - 34, 'ПЕРЕГРЕВ ОРУДИЯ!', '#FB923C', 1.0);
          } else {
            this.spawnFloatingText(this.heroX, HERO_Y - 32, 'ЧИСТО!', '#67E8F9', 0.85);
          }
          this.triggerShake(10);
          boss.telegraphLanes = [];
          boss.telegraphTimer = 0;
          boss.bossCastLabel = null;
          boss.bossActiveAttackKind = null;
          this.startBossOverheat(boss);
          boss.attackCooldown = nextPause;
          return;
        }

        if (kind === 'fan_sweep') {
          soundEngine.bossBeam();
          const sweepDmg = this.applyOverheatOutgoing(Math.round(boss.damage * 0.82), firedLanes[0]);
          if (heroHit) {
            this.damageBastion(sweepDmg);
          }
          this.triggerShake(7);

          const nextIdx = boss.bossFanIndex + 1;
          if (nextIdx < boss.bossFanSequence.length) {
            boss.bossFanIndex = nextIdx;
            boss.telegraphLanes = [boss.bossFanSequence[nextIdx]];
            boss.telegraphTimer = 0;
            boss.telegraphDuration = Math.max(
              0.5,
              (boss.bossPhase === 3 ? 0.5 : 0.56) + (this.laneCount === 4 ? 0.08 : 0)
            );
            boss.bossCastLabel = 'ВЕЕРНЫЙ ЗАЛП';
            soundEngine.bossWarning();
            return;
          }

          boss.telegraphLanes = [];
          boss.telegraphTimer = 0;
          boss.bossCastLabel = null;
          boss.bossActiveAttackKind = null;
          boss.bossFanSequence = [];
          boss.bossFanIndex = 0;
          this.startBossOverheat(boss);
          boss.attackCooldown = nextPause;
          return;
        }

        if (kind === 'plasma_barrage') {
          soundEngine.enemyExplode(true);
          const impactDmg = this.applyOverheatOutgoing(Math.round(boss.damage * 0.95), firedLanes[0]);
          if (heroHit) {
            this.damageBastion(impactDmg);
          }
          const burnTickDmg = Math.max(5, Math.round(boss.damage * 0.25));
          for (const l of firedLanes) {
            this.spawnBurst(centers[l], HERO_Y - 12, '#FB923C', 16);
            const existing = this.bossHazardZones.find((z) => z.lane === l);
            if (existing) {
              existing.timer = 3.5;
              existing.damage = burnTickDmg;
            } else {
              this.bossHazardZones.push({
                lane: l,
                timer: 3.5,
                tickTimer: 0.45,
                damage: burnTickDmg,
              });
            }
          }
          this.triggerShake(10);
          boss.telegraphLanes = [];
          boss.telegraphTimer = 0;
          boss.bossCastLabel = null;
          boss.bossActiveAttackKind = null;
          this.startBossOverheat(boss);
          boss.attackCooldown = nextPause;
          return;
        }

        // Fallback strike
        const fallbackDmg = this.applyOverheatOutgoing(boss.damage, firedLanes[0]);
        if (heroHit) {
          this.damageBastion(fallbackDmg);
        }
        this.triggerShake(8);
        boss.telegraphLanes = [];
        boss.telegraphTimer = 0;
        boss.bossCastLabel = null;
        boss.bossCastInterruptible = false;
        boss.bossInterruptDamage = 0;
        boss.bossActiveAttackKind = null;
        this.startBossOverheat(boss);
        boss.attackCooldown = nextPause;
      }
    } else {
      boss.attackCooldown -= actionDt;
      if (boss.attackCooldown <= 0) {
        this.beginNextBossAttack(boss);
      }
    }

    // Boss Fast Debuff Attacks (accelerated to 0.55–0.65s telegraph with >=0.50s floor, +40% projectile speed)
    if (boss.bossFastTelegraphLane !== null && boss.bossFastDebuff) {
      boss.bossFastTelegraphTimer += actionDt;
      if (boss.bossFastTelegraphTimer >= boss.bossFastTelegraphDuration) {
        const firedLane = boss.bossFastTelegraphLane;
        const debuff = boss.bossFastDebuff;
        const meta = HERO_DEBUFF_META[debuff];
        this.enemyBolts.push({
          id: this.entityCounter++,
          x: centers[firedLane],
          y: boss.y + 30,
          vy: 1040,
          damage: 0,
          lane: firedLane,
          color: meta.color,
          radius: 10,
          kind: 'boss_debuff',
          debuffType: debuff,
          fastSeq: boss.bossFastAttackSeq,
        });
        if (boss.bossOverhaul) {
          boss.bossOverhaul.weaponRecoil = 0.7;
        }
        this.spawnBurst(centers[firedLane], boss.y + 30, meta.color, 9);
        boss.bossFastTelegraphLane = null;
        boss.bossFastTelegraphTimer = 0;
        boss.bossFastDebuff = null;
        boss.bossFastAttackCooldown =
          boss.bossPhase === 3
            ? 3.4 + Math.random() * 0.45
            : boss.bossPhase === 2
              ? 3.9 + Math.random() * 0.6
              : 4.7 + Math.random() * 0.75;
      }
    } else {
      boss.bossFastAttackCooldown -= actionDt;
      if (boss.bossFastAttackCooldown <= 0) {
        const debuff = this.pickBossFastDebuff(boss);
        boss.bossFastTelegraphLane = this.activeLane;
        boss.bossFastTelegraphTimer = 0;
        // Accelerated fast debuff telegraph (0.55–0.65s, strict human-reaction floor >= 0.50s)
        boss.bossFastTelegraphDuration = getBossFastTelegraphDuration(
          this.sector.id,
          boss.bossPhase,
          this.laneCount
        );
        boss.bossFastDebuff = debuff;
        boss.bossFastAttackSeq += 1;
        this.lastBossFastDebuff = debuff;
        const fastMeta = HERO_DEBUFF_META[debuff];
        this.setBossWarning(`БЫСТРЫЙ ВЫПАД (${fastMeta.shortTag}) — СМЕНИ ЛИНИЮ`, fastMeta.color);
        soundEngine.bossFastTelegraph(debuff);
      }
    }
  }

  private distToSegment(
    px: number,
    py: number,
    x1: number,
    y1: number,
    x2: number,
    y2: number
  ): number {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq <= 0.0001) return Math.hypot(px - x1, py - y1);
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  /** Обновляет или создаёт не более 1 зоны горения/кислоты на линии (без наслоения и спама). */
  private upsertAcidPool(
    lane: LaneIndex,
    x: number,
    y: number,
    radius: number,
    duration: number,
    dmg: number,
    isBurn: boolean
  ) {
    for (let i = 0; i < this.acidPools.length; i++) {
      const existing = this.acidPools[i];
      if (existing.lane === lane) {
        existing.timer = Math.max(existing.timer, duration);
        existing.y = existing.y * 0.55 + y * 0.45;
        existing.x = x;
        existing.radius = Math.max(existing.radius, radius);
        existing.dmg = Math.max(existing.dmg, dmg);
        if (isBurn) existing.isBurn = true;
        return;
      }
    }
    this.acidPools.push({
      lane,
      x,
      y,
      radius,
      timer: duration,
      tickTimer: 0.42,
      dmg,
      isBurn,
    });
  }

  /** Схлопывание мини-сингулярности: мгновенно наносит остаточный бюджет урона (100% ДПС сохранён). */
  private detonateMiniSingularity(v: MiniSingularity) {
    const collapseDmg = Math.max(1, Math.round(v.remainingBudget));
    v.remainingBudget = 0;
    const rSq = v.radius * v.radius;
    for (let ei = this.enemies.length - 1; ei >= 0; ei--) {
      const other = this.enemies[ei];
      if (!other || other.isBoss || other.lane !== v.lane) continue;
      const dx = other.x - v.x;
      const dy = other.y - v.y;
      if (dx * dx + dy * dy <= rSq) {
        this.damageEnemy(other, collapseDmg, false, false, false, other.lane, v.armorPierce, false);
      }
    }
    this.effects.push({
      kind: 'plasma_splash',
      timer: 0,
      duration: 0.2,
      x: v.x,
      y: v.y,
      radius: v.radius * 0.92,
      color: v.color,
    });
    this.spawnBurst(v.x, v.y, v.color, 4);
  }

  /** Создаёт или сливает мини-сингулярность (кап 2, слияние на той же линии или в пределах 90px). */
  private spawnOrMergeMiniSingularity(
    lane: LaneIndex,
    x: number,
    y: number,
    radius: number,
    pullRadius: number,
    pullFactor: number,
    slowDuration: number,
    splashDmg: number,
    armorPierce: number,
    color: string
  ) {
    const mergeDistSq = 90 * 90;
    for (let i = 0; i < this.miniSingularities.length; i++) {
      const existing = this.miniSingularities[i];
      const dx = existing.x - x;
      const dy = existing.y - y;
      if (existing.lane === lane || dx * dx + dy * dy <= mergeDistSq) {
        // Слияние: обновляем таймер, суммируем бюджет урона (100% ДПС) и усиливаем пульсацию
        existing.timer = existing.maxTimer;
        existing.remainingBudget += splashDmg;
        existing.tickDmg = Math.max(1, Math.round(existing.remainingBudget * 0.25));
        existing.y = existing.y * 0.6 + y * 0.4;
        existing.radius = Math.max(existing.radius, radius);
        existing.pullRadius = Math.max(existing.pullRadius, pullRadius);
        existing.pullFactor = Math.max(existing.pullFactor, pullFactor);
        existing.slowDuration = Math.max(existing.slowDuration, slowDuration);
        existing.pulse = 1;
        return;
      }
    }

    // Если достигнут лимит 2 воронки — мгновенно схлопываем самую старую с остаточным уроном
    if (this.miniSingularities.length >= CombatEngine.MAX_MINI_SINGULARITIES) {
      let oldestIdx = 0;
      for (let i = 1; i < this.miniSingularities.length; i++) {
        if (this.miniSingularities[i].timer < this.miniSingularities[oldestIdx].timer) {
          oldestIdx = i;
        }
      }
      const oldest = this.miniSingularities[oldestIdx];
      this.detonateMiniSingularity(oldest);
      const last = this.miniSingularities.length - 1;
      if (oldestIdx !== last) this.miniSingularities[oldestIdx] = this.miniSingularities[last];
      this.miniSingularities.pop();
    }

    const tickDmg = Math.max(1, Math.round(splashDmg * 0.25));
    this.miniSingularities.push({
      lane,
      x,
      y,
      radius,
      pullRadius,
      pullFactor,
      slowDuration,
      timer: 0.56,
      maxTimer: 0.56,
      tickTimer: 0.28,
      tickDmg,
      remainingBudget: splashDmg,
      armorPierce,
      pulse: 1,
      angle: Math.random() * Math.PI * 2,
      color,
    });
    this.spawnBurst(x, y, color, 3);
  }

  /** Тики притяжения и схлопывания мини-сингулярностей (0.28с, distSq до sqrt, без спама цифр). */
  private updateMiniSingularities(dt: number) {
    for (let i = this.miniSingularities.length - 1; i >= 0; i--) {
      const v = this.miniSingularities[i];
      v.timer -= dt;
      v.angle += dt * 4.8;
      if (v.pulse > 0) v.pulse = Math.max(0, v.pulse - dt * 3.4);

      if (v.timer <= 0) {
        this.detonateMiniSingularity(v);
        const last = this.miniSingularities.length - 1;
        if (i !== last) this.miniSingularities[i] = this.miniSingularities[last];
        this.miniSingularities.pop();
        continue;
      }

      v.tickTimer -= dt;
      if (v.tickTimer <= 0) {
        v.tickTimer = 0.28;
        const pullRSq = v.pullRadius * v.pullRadius;
        const dmgRSq = v.radius * v.radius;
        const tickShare = Math.min(v.remainingBudget, Math.max(1, Math.round(v.tickDmg)));
        if (tickShare > 0) {
          v.remainingBudget = Math.max(0, v.remainingBudget - tickShare);
        }
        let pulledAny = false;
        for (let ei = this.enemies.length - 1; ei >= 0; ei--) {
          const other = this.enemies[ei];
          if (!other || other.isBoss || other.lane !== v.lane) continue;
          const dx = other.x - v.x;
          const dy = other.y - v.y;
          const dSq = dx * dx + dy * dy;
          if (dSq > pullRSq) continue;
          pulledAny = true;
          other.y = Math.max(24, other.y + (v.y - other.y) * v.pullFactor * 0.55);
          other.slowTimer = Math.max(other.slowTimer, v.slowDuration);
          if (dSq <= dmgRSq && tickShare > 0) {
            this.damageEnemy(other, tickShare, false, false, false, other.lane, v.armorPierce, true);
          }
        }
        if (pulledAny) {
          this.spawnBurst(v.x, v.y, v.color, 3);
        }
      }
    }
  }

  /** Быстрое удаление снаряда swap-and-pop без сдвига массива и аллокаций. */
  private removeProjectileAt(idx: number) {
    if (idx < 0 || idx >= this.projectiles.length) return;
    const last = this.projectiles.length - 1;
    if (idx !== last) {
      this.projectiles[idx] = this.projectiles[last];
    }
    this.projectiles.pop();
  }

  private updateProjectiles(dt: number) {
    const laneCenters = this.getLaneCenters();
    let activeShardCount = 0;
    for (let k = 0; k < this.projectiles.length; k++) {
      if (this.projectiles[k].isShard) activeShardCount++;
    }

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (!p) continue;
      if (p.homing) {
        const laneCenterX = laneCenters[p.lane];
        let aimX: number | null = null;
        let aimY: number | null = null;

        if (p.targetKind === 'field_object') {
          let fo: FieldObjectEntity | undefined;
          for (let fi = 0; fi < this.fieldObjects.length; fi++) {
            if (this.fieldObjects[fi].id === p.targetId) {
              fo = this.fieldObjects[fi];
              break;
            }
          }
          if (fo) {
            aimX = fo.x;
            aimY = fo.y;
          }
        } else if (p.targetKind === 'boss_module') {
          let boss: EnemyEntity | undefined;
          for (let ei = 0; ei < this.enemies.length; ei++) {
            const candidate = this.enemies[ei];
            if (candidate.id === p.targetId && candidate.isBoss) {
              boss = candidate;
              break;
            }
          }
          const mod = boss?.bossModules.find((m) => !m.destroyed && m.lane === p.lane);
          if (boss && mod) {
            aimX = laneCenterX;
            aimY = boss.y + 18;
          }
        } else {
          // Однопроходный поиск цели без filter/sort
          let tgt: EnemyEntity | null = null;
          let fallback: EnemyEntity | null = null;
          for (let ei = 0; ei < this.enemies.length; ei++) {
            const e = this.enemies[ei];
            if (e.id === p.targetId) {
              tgt = e;
              break;
            }
            if (!e.isBoss && e.y > 10 && this.isEnemyTargetableFromLane(e, p.lane)) {
              if (!fallback || e.y > fallback.y) fallback = e;
            }
          }
          const chosen = tgt || fallback;
          if (chosen) {
            if (chosen.isBoss) {
              aimX = laneCenterX;
              aimY = chosen.y;
            } else if (p.isRicochet || this.isEnemyTargetableFromLane(chosen, p.lane)) {
              aimX = chosen.x;
              aimY = chosen.y;
            }
          }
        }

        if (aimX !== null && aimY !== null) {
          const dx = aimX - p.x;
          const dy = aimY - p.y;
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;
          const spd = Math.sqrt(p.vx * p.vx + p.vy * p.vy) || 640;
          const blend = Math.min(1, dt * 11);
          p.vx += ((dx / dist) * spd - p.vx) * blend;
          p.vy += ((dy / dist) * spd - p.vy) * blend;
        } else {
          const spd = Math.sqrt(p.vx * p.vx + p.vy * p.vy) || 640;
          const blend = Math.min(1, dt * 11);
          p.vx += (0 - p.vx) * blend;
          p.vy += (-spd - p.vy) * blend;
        }
      }

      const prevX = p.x;
      const prevY = p.y;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.x < -30 || p.x > WORLD_W + 30 || p.y < -40 || p.y > WORLD_H + 30) {
        if (p.isShard) activeShardCount = Math.max(0, activeShardCount - 1);
        this.removeProjectileAt(i);
        continue;
      }

      let hit = false;

      // 1. Разрушаемые осколки льда, снаряды миномёта и сферы Босса
      for (let bi = this.enemyBolts.length - 1; bi >= 0; bi--) {
        const b = this.enemyBolts[bi];
        if (!b.destructible || (!p.isRicochet && b.lane !== p.lane)) continue;
        if (b.id !== undefined && p.hitBoltIds?.has(b.id)) continue;
        if (this.distToSegment(b.x, b.y, prevX, prevY, p.x, p.y) < (b.radius ?? 14) + 9) {
          this.damageIceShard(b, p.damage, p.isIntercept);
          if (!p.isRicochet && p.pierceLeft > 1) {
            p.pierceLeft -= 1;
            p.isIntercept = false;
            if (b.id !== undefined) {
              if (!p.hitBoltIds) p.hitBoltIds = new Set();
              p.hitBoltIds.add(b.id);
            }
          } else {
            if (p.isShard) activeShardCount = Math.max(0, activeShardCount - 1);
            this.removeProjectileAt(i);
            hit = true;
            break;
          }
        }
      }
      if (hit) continue;

      // 2. Интерактивные объекты поля
      if (p.targetKind === 'field_object') {
        let fo: FieldObjectEntity | undefined;
        for (let fi = 0; fi < this.fieldObjects.length; fi++) {
          if (this.fieldObjects[fi].id === p.targetId) {
            fo = this.fieldObjects[fi];
            break;
          }
        }
        if (fo && this.distToSegment(fo.x, fo.y, prevX, prevY, p.x, p.y) < 23) {
          this.damageFieldObject(fo, p.damage);
          if (p.isShard) activeShardCount = Math.max(0, activeShardCount - 1);
          this.removeProjectileAt(i);
          hit = true;
        }
      }
      if (hit) continue;

      // 3. Модули Босса, голограммы, щиты и враги (обратный цикл без клонирования [...this.enemies])
      const centers = laneCenters;
      for (let ei = this.enemies.length - 1; ei >= 0; ei--) {
        const e = this.enemies[ei];
        if (!e || p.hitIds.has(e.id)) continue;

        if (e.isBoss && e.bossOverhaul) {
          const bo = e.bossOverhaul;

          // 3a. Боевой голо-двойник (Фаза 2–3)
          if (bo.holoTwin) {
            const twin = bo.holoTwin;
            if (this.distToSegment(twin.x, twin.y, prevX, prevY, p.x, p.y) < 30) {
              const dmg = this.applyLaneIncomingModifiers(p.damage, p.lane, p.isCrit);
              twin.hp -= dmg;
              twin.hitFlash = 0.14;
              soundEngine.hitShield();
              this.spawnBurst(twin.x, twin.y, '#E879F9', 6);
              if (twin.hp <= 0) {
                this.spawnBurst(twin.x, twin.y, '#F5D0FE', 10);
                soundEngine.moduleDestroy();
                this.spawnFloatingText(twin.x, twin.y - 22, 'ДВОЙНИК СБИТ! +6% ОД', '#F5D0FE', 1.0, true);
                if (this.overdriveActiveTimer <= 0) {
                  this.overdriveCharge = Math.min(100, this.overdriveCharge + 6);
                }
                bo.holoTwin = null;
              }
              if (p.pierceLeft > 0) {
                p.pierceLeft -= 1;
              } else {
                if (p.isShard) activeShardCount = Math.max(0, activeShardCount - 1);
                this.removeProjectileAt(i);
                hit = true;
                break;
              }
            }
          }

          // 3b. Орбитальные спутники-щиты
          if (bo.orbitShields.length > 0 && !p.fromOverdrive) {
            let interceptedByShield = false;
            for (let si = bo.orbitShields.length - 1; si >= 0; si--) {
              const sh = bo.orbitShields[si];
              const pos = this.getBossOrbitShieldPos(e, bo, sh);
              if (this.distToSegment(pos.x, pos.y, prevX, prevY, p.x, p.y) < 20) {
                const dmg = this.applyLaneIncomingModifiers(p.damage, p.lane, p.isCrit);
                sh.hp -= dmg;
                sh.hitFlash = 0.14;
                soundEngine.hitShield();
                this.spawnBurst(pos.x, pos.y, '#38BDF8', 5);
                if (sh.hp <= 0) {
                  bo.orbitShields.splice(si, 1);
                  soundEngine.moduleDestroy();
                  this.spawnBurst(pos.x, pos.y, '#BAE6FD', 8);
                  this.spawnFloatingText(pos.x, pos.y - 14, 'ЩИТ ПРОБИТ!', '#7DD3FC', 0.92, true);
                }
                if (p.pierceLeft > 0) {
                  p.pierceLeft -= 1;
                } else {
                  if (p.isShard) activeShardCount = Math.max(0, activeShardCount - 1);
                  this.removeProjectileAt(i);
                  hit = true;
                  interceptedByShield = true;
                }
                break;
              }
            }
            if (interceptedByShield) break;
          }

          // 3c. Голограмма-обманка
          if (bo.decoy) {
            if (this.distToSegment(bo.decoy.x, bo.decoy.y, prevX, prevY, p.x, p.y) < 34) {
              const dx = bo.decoy.x;
              const dy = bo.decoy.y;
              bo.decoy = null;
              soundEngine.hitShield();
              this.spawnBurst(dx, dy, '#67E8F9', 8);
              this.spawnFloatingText(dx, dy - 18, 'ГОЛОГРАММА!', '#A5F3FC', 0.96, true);
              if (p.isShard) activeShardCount = Math.max(0, activeShardCount - 1);
              this.removeProjectileAt(i);
              hit = true;
              break;
            }
          }
        }

        if (e.isBoss && !p.isRicochet) {
          const mod = e.bossModules.find((m) => !m.destroyed && m.lane === p.lane);
          if (mod) {
            const mx = centers[mod.lane];
            const my = e.y + 18;
            if (this.distToSegment(mx, my, prevX, prevY, p.x, p.y) < 30) {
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
              if (p.isShard) activeShardCount = Math.max(0, activeShardCount - 1);
              this.removeProjectileAt(i);
              hit = true;
              break;
            }
            continue;
          }
        }

        if (!p.isRicochet && !e.isBoss && e.lane !== p.lane) continue;

        const minY = Math.min(prevY, p.y);
        const maxY = Math.max(prevY, p.y);
        const closeZoneMargin = e.y >= HERO_Y - 65 ? 18 : 8;
        const bossHitHalfW = e.isBoss ? this.getBossHitHalfWidth(e) : 0;
        const bossLaneStructHit = e.isBoss && this.getBossHullLanes(e).includes(p.lane);
        const isHit = e.isBoss
          ? p.isRicochet
            ? (Math.abs(p.x - e.x) < bossHitHalfW + 30 &&
                minY <= e.y + e.radius + 14 &&
                maxY >= e.y - e.radius - 14) ||
              this.distToSegment(e.x, e.y, prevX, prevY, p.x, p.y) < e.radius + 20
            : bossLaneStructHit &&
              Math.abs(p.x - centers[p.lane]) < 36 &&
              minY <= e.y + e.radius + 12 &&
              maxY >= e.y - e.radius - 12
          : this.distToSegment(e.x, e.y, prevX, prevY, p.x, p.y) < e.radius + closeZoneMargin;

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
            const isStarAnnihilator = p.weaponId === 'star_annihilator';
            const isStarLv5 = isStarAnnihilator && this.diamondWeaponLevel >= 5;
            e.acidMeltTimer = Math.max(e.acidMeltTimer, p.acidDuration);
            this.upsertAcidPool(
              hitLane,
              centers[hitLane],
              e.isBoss ? e.y + 18 : e.y,
              isStarLv5 ? Math.round(56 * 1.3) : 56,
              p.acidDuration,
              Math.max(4, Math.round(dmg * 0.25 * (isStarLv5 ? 1.3 : 1.0))),
              isStarAnnihilator
            );
          }

          // Осколки при убийстве («Крио-Жнец», «Квантовый Рассекатель»): жёсткий кап 26 активных осколков
          if (p.splitOnKillCount && prevHp > 0 && e.hp <= 0 && !e.isBoss) {
            const room = Math.max(0, CombatEngine.MAX_SHARD_PROJECTILES - activeShardCount);
            const toSpawn = Math.min(p.splitOnKillCount, room);
            for (let s = 0; s < toSpawn; s++) {
              const offset = (s - (toSpawn - 1) / 2) * 14;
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
                color: p.weaponId === 'cryo_reaper' ? '#7DD3FC' : '#2DD4BF',
                fromTurret: true,
                fromOverdrive: false,
                isShard: true,
              });
              activeShardCount++;
            }
          }

          // Экзотика: метка уязвимости («Астральная Спираль»)
          if (p.vulnerabilizeOnHit && e.hp > 0) {
            e.vulnerableTimer = Math.max(e.vulnerableTimer, 3.0);
            e.vulnerableBonus = Math.max(e.vulnerableBonus, p.vulnerabilizeOnHit);
          }

          // Экзотика: казнь ниже порога («Хроно-Жнец»)
          if (p.executeThreshold && !e.isBoss && e.hp > 0 && e.hp / e.maxHp <= p.executeThreshold) {
            this.spawnFloatingText(e.x, e.y - 22, 'КАЗНЬ!', '#2DD4BF', 1.05, true);
            this.damageEnemy(e, e.hp + 999, true, true, false, hitLane, 1);
          }

          // Экзотика: откат навыков при убийстве
          if (p.cooldownRefundOnKill && prevHp > 0 && e.hp <= 0) {
            for (const eq of this.equippedSkills) {
              if ((this.skillCooldowns[eq] ?? 0) > 0) {
                this.skillCooldowns[eq] = Math.max(0, (this.skillCooldowns[eq] ?? 0) - p.cooldownRefundOnKill);
              }
            }
          }

          // Ударная волна Новы / Катализатора / Владыки Вечности (distSq, без клонирования массива)
          if (p.novaExplosion && !p.isRicochet) {
            const nx = e.isBoss ? centers[hitLane] : e.x;
            const ny = e.isBoss ? e.y + 12 : e.y;
            const isBeyondNova =
              p.weaponId === 'beyond_catalyst' || p.weaponId === 'eternity_sovereign';
            const novaRadius = isBeyondNova ? 152 : 96;
            const hitRadius = (isBeyondNova ? 158 : 105) * this.masteryBonuses.campaignAoeRadiusMult;
            const hitRadiusSq = hitRadius * hitRadius;
            const novaDmg = Math.round(
              dmg *
                (isBeyondNova ? 0.64 : 0.65) *
                this.masteryBonuses.campaignAoeDamageMult
            );
            this.effects.push({ kind: 'nova_ring', timer: 0, duration: 0.38, x: nx, y: ny, radius: novaRadius, color: '#FDE047' });
            for (let oi = this.enemies.length - 1; oi >= 0; oi--) {
              const other = this.enemies[oi];
              if (!other || other.id === e.id) continue;
              if (!isBeyondNova && !other.isBoss && other.lane !== hitLane) continue;
              const dx = other.x - nx;
              const dy = other.y - ny;
              if (dx * dx + dy * dy < hitRadiusSq) {
                this.damageEnemy(other, novaDmg, true, false, false, other.lane, p.armorPierce, true);
              }
            }
          }

          // Взрыв по площади или мини-сингулярность («Квантовый Опустошитель» / «Сингулярная пушка»)
          if (p.splashRadius > 0 && !p.isRicochet) {
            const splashOriginX = e.isBoss ? centers[hitLane] : e.x;
            const splashOriginY = e.isBoss ? e.y + 12 : e.y;
            const splashDmg = Math.max(1, Math.round(dmg * p.splashMult));

            if (p.singularityPull) {
              const isQuantumLv5 = p.weaponId === 'quantum_devastator' && this.diamondWeaponLevel >= 5;
              const effectivePullRadius = isQuantumLv5 ? p.splashRadius * 1.12 : p.splashRadius;
              this.spawnOrMergeMiniSingularity(
                hitLane,
                splashOriginX,
                splashOriginY,
                p.splashRadius,
                effectivePullRadius,
                isQuantumLv5 ? 0.62 : 0.45,
                isQuantumLv5 ? 1.45 : 1.2,
                splashDmg,
                p.armorPierce,
                p.color
              );
            } else {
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
              const splashRSq = p.splashRadius * p.splashRadius;
              for (let oi = this.enemies.length - 1; oi >= 0; oi--) {
                const other = this.enemies[oi];
                if (!other || other.id === e.id || other.isBoss || other.lane !== hitLane) continue;
                const dx = other.x - splashOriginX;
                const dy = other.y - splashOriginY;
                if (dx * dx + dy * dy <= splashRSq) {
                  this.damageEnemy(
                    other,
                    splashDmg,
                    false,
                    false,
                    false,
                    other.lane,
                    p.armorPierce,
                    true
                  );
                }
              }
            }
          }

          // Цепная дуга оружия («Тесла-Шторм Мк.IV», «Дуговой проектор», «Квантовый Опустошитель»)
          if (p.weaponArcProc) {
            p.weaponArcProc = false;
            const arcOriginX = e.isBoss ? centers[hitLane] : e.x;
            const arcOriginY = e.isBoss ? e.y + 12 : e.y;
            this.triggerWeaponArc(arcOriginX, arcOriginY, hitLane, dmg, e.id);
          }

          // Цепная молния от улучшений
          if (p.chainLightningStacks > 0) {
            this.triggerChainLightning(e, p.chainLightningStacks);
            p.chainLightningStacks = 0;
          }

          // Гарантированный рикошет на соседнюю линию (однопроходный distSq)
          if (p.guaranteedRicochetMult && !p.isRicochet) {
            let adj: EnemyEntity | null = null;
            let bestDistSq = Infinity;
            for (let oi = 0; oi < this.enemies.length; oi++) {
              const other = this.enemies[oi];
              if (p.hitIds.has(other.id) || other.y <= 0 || other.lane === hitLane) continue;
              const dx = other.x - e.x;
              const dy = other.y - e.y;
              const dSq = dx * dx + dy * dy;
              if (dSq < bestDistSq) {
                bestDistSq = dSq;
                adj = other;
              }
            }
            if (adj) {
              const dx = adj.x - p.x;
              const dy = adj.y - p.y;
              const d = Math.sqrt(dx * dx + dy * dy) || 1;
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

          // Пробитие целей навылет
          if (!p.isRicochet && !e.isBoss && p.pierceLeft > 1) {
            p.pierceLeft -= 1;
            p.isIntercept = false;
            this.spawnBurst(p.x, p.y, '#FACC15', 3);
            break;
          }

          // Обычный рикошет (однопроходный distSq)
          if (p.ricochetsLeft > 0) {
            let nextTarget: EnemyEntity | null = null;
            let bestDistSq = 185 * 185;
            for (let oi = 0; oi < this.enemies.length; oi++) {
              const other = this.enemies[oi];
              if (p.hitIds.has(other.id)) continue;
              const dx = other.x - e.x;
              const dy = other.y - e.y;
              const dSq = dx * dx + dy * dy;
              if (dSq < bestDistSq) {
                bestDistSq = dSq;
                nextTarget = other;
              }
            }
            if (nextTarget) {
              p.ricochetsLeft -= 1;
              p.isRicochet = true;
              p.isIntercept = false;
              p.damage = Math.max(4, Math.round(p.damage * 0.6));
              p.targetId = nextTarget.id;
              p.targetKind = 'enemy';
              const dx = nextTarget.x - p.x;
              const dy = nextTarget.y - p.y;
              const d = Math.sqrt(dx * dx + dy * dy) || 1;
              p.vx = (dx / d) * 620;
              p.vy = (dy / d) * 620;
              hit = true;
              break;
            }
          }

          if (p.isShard) activeShardCount = Math.max(0, activeShardCount - 1);
          this.removeProjectileAt(i);
          hit = true;
          break;
        }
      }
    }
  }

  private triggerWeaponArc(
    originX: number,
    originY: number,
    originLane: LaneIndex,
    baseHitDmg: number,
    excludeEnemyId: number
  ) {
    const maxTargets = Math.max(1, this.weapon.chainTargetsCount || 1);
    const targets: EnemyEntity[] = [];

    // Однопроходный подбор целей без filter/sort (приоритет: соседние линии -> остальные линии)
    for (let step = 0; step < maxTargets; step++) {
      let bestAdj: EnemyEntity | null = null;
      let bestAdjDistSq = Infinity;
      let bestOther: EnemyEntity | null = null;
      let bestOtherDistSq = Infinity;

      for (let i = 0; i < this.enemies.length; i++) {
        const other = this.enemies[i];
        if (other.id === excludeEnemyId || other.y <= 0 || targets.includes(other)) continue;
        if (!other.isBoss && Math.abs(other.lane - originLane) === 1) {
          const dx = other.x - originX;
          const dy = other.y - originY;
          const dSq = dx * dx + dy * dy;
          if (dSq < bestAdjDistSq) {
            bestAdjDistSq = dSq;
            bestAdj = other;
          }
        } else if (other.lane !== originLane) {
          const dx = other.x - originX;
          const dy = other.y - originY;
          const dSq = dx * dx + dy * dy;
          if (dSq < bestOtherDistSq) {
            bestOtherDistSq = dSq;
            bestOther = other;
          }
        }
      }

      const chosen = bestAdj || bestOther;
      if (!chosen) break;
      targets.push(chosen);
    }

    if (targets.length === 0) return;

    const arcDmgMult = this.weapon.chainArcDamageMult ?? (maxTargets > 1 ? 0.52 : 0.4);
    const arcDmg = Math.max(1, Math.round(baseHitDmg * arcDmgMult));
    const arcColor = this.weapon.id === 'tesla_storm_mk4' ? '#38BDF8' : '#A78BFA';
    let prevX = originX;
    let prevY = originY;
    for (let i = 0; i < targets.length; i++) {
      const target = targets[i];
      this.effects.push({
        kind: 'lightning_arc',
        timer: 0,
        duration: 0.22,
        points: [
          { x: prevX, y: prevY },
          { x: target.x, y: target.y },
        ],
        color: arcColor,
      });
      this.damageEnemy(target, arcDmg, false, false, false, target.lane, this.weapon.armorPierce, true);
      if (this.weapon.id === 'tesla_storm_mk4') {
        if (this.diamondWeaponLevel >= 5) {
          target.teslaSlowTimer = Math.max(target.teslaSlowTimer || 0, 1.5);
        }
      } else {
        target.slowTimer = Math.max(target.slowTimer, 1.4);
      }
      prevX = target.x;
      prevY = target.y;
    }
  }

  private applyLaneIncomingModifiers(dmg: number, _lane: LaneIndex, _isCrit: boolean): number {
    // Персональные баффы секторов удалены: модификаторы секторов действуют исключительно как дебаффы
    return dmg;
  }

  private applyOverheatOutgoing(dmg: number, lane: LaneIndex): number {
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
    hitLane?: LaneIndex,
    weaponArmorPierce = 0,
    suppressFloatingText = false
  ) {
    if (this.hasTriggeredBossDefeat || this.ended) return;
    if (!this.enemies.includes(enemy)) return;
    if (enemy.elite && this.isDailyRiftMirrorActive()) {
      rawDmg = Math.max(1, Math.round(rawDmg * 0.5));
      enemy.shieldFlash = Math.max(enemy.shieldFlash, 0.14);
    }
    if (this.adminDamageMult > 1) {
      rawDmg =
        this.adminDamageMult >= 999
          ? Math.max(rawDmg, enemy.hp + 9999999)
          : rawDmg * this.adminDamageMult;
    }

    const centers = this.getLaneCenters();
    if (enemy.miniBoss) {
      const mb = enemy.miniBoss;
      // Stealth Cloak: immune to direct shots (with clear ripple + feedback), broken immediately by AoE skills!
      if (mb.stealthTimer > 0) {
        if (!isSkill) {
          if ((enemy.stealthTextCd ?? 0) <= 0) {
            enemy.stealthTextCd = 0.7;
            this.spawnBurst(enemy.x, enemy.y, '#C084FC', 4);
            this.spawnFloatingText(enemy.x, enemy.y - 26, 'СКРЫТ (ПО ОБЛАСТИ)', '#E9D5FF', 0.85);
          }
          return;
        }
        mb.stealthTimer = 0;
        this.spawnBurst(enemy.x, enemy.y, '#C084FC', 14);
        this.spawnFloatingText(enemy.x, enemy.y - 28, 'ДЕМАСКИРОВАН!', '#E9D5FF', 1.05);
      }

      // Invulnerability Shell: 0 damage from shots; active skills shorten remaining shell duration!
      if (mb.invulnTimer > 0) {
        enemy.shieldFlash = 0.2;
        soundEngine.hitShield();
        this.spawnBurst(enemy.x, enemy.y + 10, '#FEF08A', 4);
        if (isSkill) {
          mb.invulnTimer = Math.max(0, mb.invulnTimer - 0.65);
          this.spawnFloatingText(enemy.x, enemy.y - 26, 'ПРОБИТИЕ СФЕРЫ!', '#FDE047', 0.94);
        } else if (Math.random() < 0.45) {
          this.spawnFloatingText(enemy.x, enemy.y - 26, 'БЛОК', '#FEF08A', 0.94);
        }
        return;
      }

      // Damage Reflect: reflects capped <= 7% max Bastion HP per reflect window with visible sparks
      if (mb.reflectActiveTimer > 0 && !isSkill) {
        const maxReflectTotal = Math.max(6, Math.round(this.bastionMaxHp * 0.07));
        const budgetLeft = Math.max(0, maxReflectTotal - mb.reflectDamageDealtInWindow);
        if (budgetLeft > 0) {
          const reflected = Math.min(budgetLeft, Math.max(1, Math.round(rawDmg * 0.14)));
          mb.reflectDamageDealtInWindow += reflected;
          this.damageBastion(reflected);
          // Visible reflected sparks flying down toward Bastion
          this.effects.push({
            kind: 'lightning_arc',
            timer: 0,
            duration: 0.14,
            points: [
              { x: enemy.x, y: enemy.y + 10 },
              { x: this.heroX + (Math.random() - 0.5) * 16, y: BASTION_Y - 8 },
            ],
            color: '#F43F5E',
          });
          this.spawnBurst(this.heroX, BASTION_Y - 10, '#FB7185', 4);
        }
        enemy.shieldFlash = 0.2;
        soundEngine.hitShield();
        rawDmg = Math.max(1, Math.round(rawDmg * 0.35));
      }

      // Evade Dash: after 4 direct hits (CD 3.8s), never during active rangedChargeTimer
      if (
        mb.config.abilities.includes('evade_dash') &&
        !isSkill &&
        mb.evadeCd <= 0 &&
        mb.rangedChargeTimer <= 0
      ) {
        mb.hitBurstCounter += 1;
        if (mb.hitBurstCounter >= 4) {
          mb.hitBurstCounter = 0;
          mb.evadeCd = 3.8;
          const adj: LaneIndex[] = [];
          if (enemy.lane > 0) adj.push((enemy.lane - 1) as LaneIndex);
          if (enemy.lane < this.laneCount - 1) adj.push((enemy.lane + 1) as LaneIndex);
          if (adj.length > 0) {
            const nextLane = adj[Math.floor(Math.random() * adj.length)];
            this.shiftMiniBossLane(enemy, nextLane, 0.13);
            if (enemy.y > 140 && Math.random() < 0.35) {
              enemy.y = Math.max(52, enemy.y - (32 + Math.random() * 18));
            }
            soundEngine.phaseBlink();
            this.spawnBurst(enemy.x, enemy.y, '#C084FC', 8);
            this.spawnFloatingText(enemy.x, enemy.y - 24, 'УКЛОНЕНИЕ!', '#D8B4FE', 0.94);
          }
        }
      }
    }

    // Grav Drifter (Act 7-10): shifts to an adjacent lane on first hit with afterimage
    if (enemy.type === 'grav_drifter' && !enemy.gravDriftUsed && enemy.y > 70) {
      enemy.gravDriftUsed = true;
      const adj: LaneIndex[] = [];
      if (enemy.lane > 0) adj.push((enemy.lane - 1) as LaneIndex);
      if (enemy.lane < this.laneCount - 1) adj.push((enemy.lane + 1) as LaneIndex);
      if (adj.length > 0) {
        enemy.afterimageX = enemy.x;
        enemy.afterimageY = enemy.y;
        enemy.afterimageTimer = 0.28;
        const nextL = adj[Math.floor(Math.random() * adj.length)];
        enemy.lane = nextL;
        enemy.x = centers[nextL];
        this.spawnBurst(enemy.x, enemy.y, '#38BDF8', 7);
        this.spawnFloatingText(enemy.x, enemy.y - 18, 'ГРАВИ-СДВИГ!', '#7DD3FC', 0.82);
      }
    }

    // Elite affix: Ricochet (22% chance to deflect 1 regular shot, 2.2s CD)
    if (
      enemy.eliteAffix === 'ricochet' &&
      !isSkill &&
      (enemy.eliteRicochetCd ?? 0) <= 0 &&
      Math.random() < 0.22
    ) {
      enemy.eliteRicochetCd = 2.2;
      enemy.shieldFlash = 0.22;
      soundEngine.hitShield();
      this.spawnBurst(enemy.x, enemy.y, '#FDE047', 6);
      this.spawnFloatingText(enemy.x, enemy.y - 20, 'РИКОШЕТ!', '#FDE047', 0.85);
      return;
    }

    // Elite affix: Barrier absorbs damage before HP
    if (enemy.eliteAffix === 'barrier' && (enemy.eliteBarrierHp ?? 0) > 0) {
      const absorb = Math.min(enemy.eliteBarrierHp!, Math.max(1, Math.round(rawDmg)));
      enemy.eliteBarrierHp = Math.max(0, enemy.eliteBarrierHp! - absorb);
      enemy.shieldFlash = 0.2;
      soundEngine.hitShield();
      this.spawnBurst(enemy.x, enemy.y, '#38BDF8', 4);
      if (enemy.eliteBarrierHp > 0) return;
      rawDmg = Math.max(1, rawDmg - absorb);
      this.spawnFloatingText(enemy.x, enemy.y - 20, 'БАРЬЕР СНЯТ!', '#38BDF8', 0.85);
    }

    if (enemy.isBoss && (enemy.bossInvulnerable || enemy.bossPhaseTransitionTimer > 0)) {
      enemy.shieldFlash = 0.22;
      soundEngine.hitShield();
      this.spawnBurst(
        centers[hitLane ?? 1],
        enemy.y + 18,
        enemy.bossPhaseTransitionTimer > 0 ? '#67E8F9' : '#C084FC',
        4
      );
      if (isIntercept) {
        this.spawnFloatingText(
          enemy.x,
          enemy.y - 20,
          enemy.bossPhaseTransitionTimer > 0 ? 'ПЕРЕСТРОЙКА!' : 'ЩИТ УЗЛОВ!',
          enemy.bossPhaseTransitionTimer > 0 ? '#67E8F9' : '#E9D5FF',
          0.92
        );
      }
      return;
    }

    let finalDmg = rawDmg;
    let shielded = false;

    if (!isSkill && !isCrit) {
      const techBonuses = getTechProtocolBonuses(this.progress.techProtocols);
      if (techBonuses.critChance > 0 && Math.random() < techBonuses.critChance) {
        finalDmg *= techBonuses.critDamageMult;
        isCrit = true;
      }
    }

    if (
      (enemy.type === 'shieldbearer' ||
        enemy.type === 'nexus_guard' ||
        enemy.type === 'null_paladin' ||
        enemy.type === 'entropy_sentinel') &&
      !isSkill &&
      enemy.acidMeltTimer <= 0
    ) {
      const pierceBonus = (this.upgradeStacks['pierce'] || 0) * 0.16;
      const baseArmor =
        enemy.type === 'nexus_guard' || enemy.type === 'null_paladin' || enemy.type === 'entropy_sentinel'
          ? 0.65
          : 0.5;
      let mult = Math.min(1, baseArmor + pierceBonus);
      if (weaponArmorPierce > 0) {
        mult = 1 - (1 - mult) * (1 - Math.min(1, weaponArmorPierce));
      }
      if (isIntercept) {
        mult = 1 - (1 - mult) * 0.5;
      }
      finalDmg = Math.max(1, Math.round(rawDmg * mult));
      if (!isIntercept && weaponArmorPierce < 0.45 && mult < 0.9) shielded = true;
    } else if (
      (enemy.isBoss ||
        enemy.type === 'juggernaut' ||
        enemy.type === 'breaker' ||
        enemy.type === 'nexus_guard' ||
        enemy.type === 'rift_colossus' ||
        enemy.type === 'cosmic_juggernaut') &&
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

    // Echo Nebula & Astral Mirror long-range haze reduction & Inquisition barrier lane (pure debuffs)
    if (
      !enemy.isBoss &&
      !isSkill &&
      (this.sector.modifierType === 'act2_echo_nebula' ||
        (this.sector.modifierType === 'act3_astral_mirror' && this.act3SurgeActive)) &&
      enemy.y < 210
    ) {
      finalDmg = Math.max(1, Math.round(finalDmg * 0.8));
    }
    if (
      this.sector.modifierType === 'act2_inquisition' &&
      this.specialLane === (hitLane ?? enemy.lane) &&
      !isSkill
    ) {
      finalDmg = Math.max(1, Math.round(finalDmg * 0.75));
      shielded = true;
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
        finalDmg = Math.round(finalDmg * 1.35);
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
        finalDmg = Math.round(finalDmg * 1.15);
      }

      // Boss Overhaul special ability interactions & active evasion dash
      const bo = enemy.bossOverhaul;
      if (bo) {
        // Core Overcharge: open reactor core takes +35% incoming damage!
        if (bo.coreOverchargeTimer > 0) {
          finalDmg = Math.round(finalDmg * 1.35);
        }

        // Adaptive Plating: -45% weapon damage on the adapted lane; tracks >3.5s continuous fire
        if (bo.adaptiveTimer > 0 && bo.adaptiveShieldLane === lane && !isSkill) {
          finalDmg = Math.max(1, Math.round(finalDmg * 0.55));
          shielded = true;
        } else if (
          bo.profile.abilities.includes('adaptive_plating') &&
          !isSkill &&
          bo.adaptiveTimer <= 0
        ) {
          if (bo.sameLaneHitLane === lane) {
            const shotStep = Math.max(0.14, Math.min(0.45, 1 / Math.max(1.5, this.getHeroFireRate())));
            bo.sameLaneDuration += shotStep;
          } else {
            bo.sameLaneHitLane = lane;
            bo.sameLaneDuration = 0.25;
          }
          bo.sameLaneIdleTimer = 1.25;

          if (bo.sameLaneDuration >= 3.5) {
            bo.adaptiveShieldLane = lane;
            bo.adaptiveTimer = 5.5;
            bo.sameLaneDuration = 0;
            soundEngine.hitShield();
            this.spawnBurst(centers[lane], enemy.y + 26, '#F59E0B', 12);
            this.spawnFloatingText(centers[lane], enemy.y + 42, 'АДАПТ. БРОНЯ -45%!', '#FBBF24', 0.96);
            if (!enemy.bossHasPermanentVulnPattern) {
              const others = this.getAllLanes().filter((l) => l !== lane);
              if (others.length > 0) {
                const openLane = others[Math.floor(Math.random() * others.length)];
                enemy.bossVulnerableLane = openLane;
                enemy.bossOverheatTimer = Math.max(enemy.bossOverheatTimer, 4.5);
                this.spawnFloatingText(centers[openLane], enemy.y + 42, 'УЯЗВИМОСТЬ +35%!', '#FDE047', 0.96);
              }
            }
          }
        }

        // Boss Active Evade Dash (CD 4.5–6.5s; disabled during overheat/vuln/overcharge/beam cast)
        const canEvade =
          !isSkill &&
          bo.evadeCd <= 0 &&
          !bo.evadeDash &&
          enemy.bossOverheatTimer <= 0 &&
          bo.coreOverchargeTimer <= 0 &&
          enemy.bossVulnerableLane !== lane &&
          enemy.bossPhaseTransitionTimer <= 0 &&
          !enemy.bossCastInterruptible &&
          !(
            enemy.telegraphLanes.length > 0 &&
            (enemy.bossActiveAttackKind === 'beam' ||
              enemy.bossActiveAttackKind === 'cross_beams')
          ) &&
          (enemy.bossPhase >= 2 || bo.profile.movement.evadeInPhase1);

        if (canEvade) {
          bo.evadeHitCount += 1;
          bo.evadeHitDecayTimer = 2.0;
          if (bo.evadeHitCount >= bo.profile.movement.evadeHitThreshold) {
            this.triggerBossEvadeDash(enemy, lane);
          }
        }
      }

      if (
        enemy.bossCastInterruptible &&
        enemy.telegraphLanes.length > 0 &&
        (this.laneCount === 4 ? lane === 1 || lane === 2 : lane === 1)
      ) {
        enemy.bossInterruptDamage += finalDmg;
        if (enemy.bossInterruptDamage >= enemy.bossInterruptThreshold) {
          enemy.telegraphLanes = [];
          enemy.telegraphTimer = 0;
          enemy.bossCastLabel = null;
          enemy.bossCastInterruptible = false;
          enemy.bossInterruptDamage = 0;
          enemy.bossActiveAttackKind = null;
          enemy.attackCooldown = 2.45;
          soundEngine.moduleDestroy();
          this.triggerShake(7.5);
          this.spawnBurst(enemy.x, enemy.y + 10, '#34D399', 18);
          this.spawnFloatingText(enemy.x, enemy.y + 34, 'КАСТ СБИТ!', '#34D399', 1.18);
        }
      }
    }

    if (
      this.headhunterTimer > 0 &&
      (enemy.elite || enemy.isBoss || enemy.miniBoss || enemy.type === 'shieldbearer')
    ) {
      const hhBonus = 0.65 * getSkillEffectLevelMult(this.getSkillLevel('headhunter'));
      finalDmg = Math.round(finalDmg * (1 + hhBonus));
    }

    if (enemy.vulnerableTimer > 0 && enemy.vulnerableBonus > 0) {
      finalDmg = Math.round(finalDmg * (1 + enemy.vulnerableBonus));
    }

    // Building Mastery Lv10/Lv15 conditional damage bonuses
    const m = this.masteryBonuses;
    if ((enemy.isBoss || enemy.miniBoss) && m.campaignBossDamageMult > 1) {
      finalDmg = Math.round(finalDmg * m.campaignBossDamageMult);
    }
    if ((enemy.elite || enemy.miniBoss) && m.campaignEliteDamageMult > 1) {
      finalDmg = Math.round(finalDmg * m.campaignEliteDamageMult);
    }
    if (
      (shielded || (enemy.riftEnergyShield || 0) > 0) &&
      m.campaignShieldedDamageMult > 1
    ) {
      finalDmg = Math.round(finalDmg * m.campaignShieldedDamageMult);
    }
    if (
      (enemy.slowTimer > 0 ||
        (enemy.teslaSlowTimer && enemy.teslaSlowTimer > 0) ||
        enemy.stunTimer > 0 ||
        this.stasisTimer > 0) &&
      m.campaignSlowedDamageMult > 1
    ) {
      finalDmg = Math.round(finalDmg * m.campaignSlowedDamageMult);
    }
    if (enemy.y > BASTION_Y - 190 && m.campaignCloseRangeDamageMult > 1) {
      finalDmg = Math.round(finalDmg * m.campaignCloseRangeDamageMult);
    }
    if (
      (this.chainResonanceTimer > 0 || this.quantumResonanceActive || this.naniteSwarmActive) &&
      m.campaignComboDamageMult > 1
    ) {
      finalDmg = Math.round(finalDmg * m.campaignComboDamageMult);
    }

    // Daily Rift tactical combat interactions (Vampiric Swarm, Phantom Vanguard, Swarm Shields)
    enemy.riftLastDamagedElapsed = this.elapsedTime;
    const activeRift = this.mission.dailyRift;
    if (activeRift && !enemy.isBoss) {
      if (activeRift.tacticalId === 'vampiric_swarm' && enemy.hp < enemy.maxHp * 0.5) {
        finalDmg = Math.round(finalDmg * 1.1);
      }
      if (activeRift.tacticalId === 'phantom_vanguard' && (enemy.riftPhantomTimer ?? 0) > 0) {
        if (!isSkill) {
          finalDmg = Math.max(1, Math.round(finalDmg * 0.25));
          shielded = true;
        } else {
          enemy.riftPhantomTimer = 0;
          finalDmg = Math.round(finalDmg * 1.35);
          isCrit = true;
          this.spawnBurst(enemy.x, enemy.y, '#C084FC', 12);
          this.spawnFloatingText(enemy.x, enemy.y - 24, 'ФАЗА СБИТА!', '#E9D5FF', 1.04);
        }
      }
    }

    if (enemy.isBoss) {
      const phaseFloor =
        enemy.bossPhase === 1
          ? Math.ceil(enemy.maxHp * 0.66)
          : enemy.bossPhase === 2
            ? Math.ceil(enemy.maxHp * 0.33)
            : 0;
      enemy.hp = Math.max(phaseFloor, enemy.hp - finalDmg);
      if (enemy.bossPhase === 1 && enemy.hp <= phaseFloor) {
        this.triggerBossPhaseTransition(enemy, 2);
      } else if (enemy.bossPhase === 2 && enemy.hp <= phaseFloor) {
        this.triggerBossPhaseTransition(enemy, 3);
      }
    } else {
      let dmgToHp = finalDmg;
      if (enemy.riftEnergyShield && enemy.riftEnergyShield > 0) {
        const absorbed = Math.min(enemy.riftEnergyShield, dmgToHp);
        enemy.riftEnergyShield = Math.max(0, enemy.riftEnergyShield - absorbed);
        dmgToHp -= absorbed;
        enemy.shieldFlash = 0.16;
        if (enemy.riftEnergyShield <= 0) {
          this.spawnBurst(enemy.x, enemy.y, '#22D3EE', 10);
          this.spawnFloatingText(enemy.x, enemy.y - 20, 'ЩИТ ПРОБИТ!', '#67E8F9', 0.92);
        }
      }
      if (dmgToHp > 0) {
        enemy.hp -= dmgToHp;
      }
    }
    if (finalDmg > 0) {
      if (isSkill) this.damageStats.skills += finalDmg;
      else if (isIntercept) this.damageStats.intercept += finalDmg;
      else this.damageStats.weapon += finalDmg;
    }
    enemy.hitFlash = 0.085;
    enemy.recoilY = enemy.isBoss ? -2.4 : isCrit ? -5.5 : -3.4;
    if (isCrit && !isSkill) {
      this.triggerWeaponShake(enemy.isBoss || enemy.elite ? 2.0 : 1.5);
    }

    // Микро-фриз (hitStop) на критах оружия отключён для плавных 60 FPS при скорострельной стрельбе

    // Искры дыма при < 40% ОЗ
    if (!enemy.isBoss && enemy.hp > 0 && enemy.hp < enemy.maxHp * 0.4 && Math.random() < 0.25) {
      this.spawnBurst(enemy.x + (Math.random() - 0.5) * 14, enemy.y, '#94A3B8', 2);
    }

    // Бонус энергоячейки на линии (+20% урона)
    if (this.energyCellTimer > 0 && this.energyCellLane === enemy.lane && enemy.hp > 0) {
      const bonusCellDmg = Math.max(1, Math.round(finalDmg * 0.2));
      if (enemy.isBoss) {
        const cellPhaseFloor =
          enemy.bossPhase === 1
            ? Math.ceil(enemy.maxHp * 0.66)
            : enemy.bossPhase === 2
              ? Math.ceil(enemy.maxHp * 0.33)
              : 0;
        enemy.hp = Math.max(cellPhaseFloor, enemy.hp - bonusCellDmg);
      } else {
        enemy.hp -= bonusCellDmg;
      }
    }

    // Стихийные комбо-реакции («РАСКОЛ!» и «ДЕТОНАЦИЯ!») — однопроходный цикл без filter/slice
    if (this.comboReactionCd <= 0 && enemy.hp > 0 && finalDmg > 6) {
      const comboMult = getTechProtocolBonuses(this.progress.techProtocols).comboReactionMult || 1;
      if (enemy.slowTimer > 0 && (isCrit || weaponArmorPierce > 0)) {
        this.comboReactionCd = 0.4;
        const shatterDmg = Math.max(4, Math.round(finalDmg * 0.35 * comboMult));
        let hitNeighbors = 0;
        for (let ni = this.enemies.length - 1; ni >= 0 && hitNeighbors < 2; ni--) {
          const o = this.enemies[ni];
          if (!o || o.id === enemy.id || o.isBoss) continue;
          if (Math.abs(o.lane - enemy.lane) === 1 && Math.abs(o.y - enemy.y) < 135) {
            o.hp -= shatterDmg;
            o.hitFlash = 0.1;
            this.spawnBurst(o.x, o.y, '#67E8F9', 4);
            if (o.hp <= 0) this.onEnemyDefeated(o);
            hitNeighbors++;
          }
        }
        if (hitNeighbors > 0) {
          soundEngine.comboReaction('shatter');
          this.spawnBurst(enemy.x, enemy.y, '#67E8F9', 6);
          this.spawnFloatingText(enemy.x, enemy.y - 28, 'РАСКОЛ!', '#67E8F9', 1.05, true);
          if (this.elapsedTime - this.lastComboNotifTime >= 2.2) {
            this.lastComboNotifTime = this.elapsedTime;
            this.callbacks.onTacticalNotification?.({
              tone: 'cyan',
              icon: 'combo',
              text: 'Комбо «Раскол» · осколки по соседним линиям',
              durationMs: 2000,
              priority: 2,
            });
          }
        }
      } else if (enemy.vulnerableTimer > 0 && (isCrit || isSkill)) {
        this.comboReactionCd = 0.45;
        const detDmg = Math.max(5, Math.round(finalDmg * 0.4 * comboMult));
        const detRadSq = 115 * 115;
        let hitNearby = 0;
        for (let ni = this.enemies.length - 1; ni >= 0 && hitNearby < 3; ni--) {
          const o = this.enemies[ni];
          if (!o || o.id === enemy.id || o.isBoss) continue;
          const dx = o.x - enemy.x;
          const dy = o.y - enemy.y;
          if (dx * dx + dy * dy < detRadSq) {
            o.hp -= detDmg;
            o.hitFlash = 0.1;
            this.spawnBurst(o.x, o.y, '#FB923C', 4);
            if (o.hp <= 0) this.onEnemyDefeated(o);
            hitNearby++;
          }
        }
        if (hitNearby > 0) {
          soundEngine.comboReaction('detonate');
          this.triggerShake(4.2);
          this.spawnImpactShockwave(enemy.x, enemy.y, 115, '#F97316', 3.5);
          this.spawnBurst(enemy.x, enemy.y, '#F97316', 7);
          this.spawnFloatingText(enemy.x, enemy.y - 28, 'ДЕТОНАЦИЯ!', '#FDBA74', 1.08, true);
          if (this.elapsedTime - this.lastComboNotifTime >= 2.2) {
            this.lastComboNotifTime = this.elapsedTime;
            this.callbacks.onTacticalNotification?.({
              tone: 'cyan',
              icon: 'combo',
              text: 'Комбо «Детонация» · взрывная волна по зоне',
              durationMs: 2000,
              priority: 2,
            });
          }
        }
      }
    }

    // Линкер делит 35% входящего урона между ближайшими союзниками (distSq, без filter)
    if (enemy.type === 'linker' && enemy.hp > 0 && finalDmg > 8) {
      const linkRadSq = 145 * 145;
      const linked: EnemyEntity[] = [];
      for (let li = 0; li < this.enemies.length && linked.length < 2; li++) {
        const o = this.enemies[li];
        if (o.id === enemy.id || o.isBoss) continue;
        const dx = o.x - enemy.x;
        const dy = o.y - enemy.y;
        if (dx * dx + dy * dy < linkRadSq) linked.push(o);
      }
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

    // Варпер телепортируется на другую линию при <= 50% ОЗ
    if (enemy.type === 'warper' && !enemy.warped && enemy.hp > 0 && enemy.hp <= enemy.maxHp * 0.5) {
      enemy.warped = true;
      const others = this.getAllLanes().filter((l) => l !== enemy.lane);
      const nextLane = others[Math.floor(Math.random() * others.length)];
      this.spawnBurst(enemy.x, enemy.y, '#A78BFA', 6);
      enemy.lane = nextLane;
      enemy.x = centers[nextLane];
      soundEngine.phaseBlink();
      this.spawnFloatingText(enemy.x, enemy.y - 16, 'ВАРП!', '#C084FC', 0.85, true);
    }

    if (enemy.type === 'mirror' && enemy.hp > 0 && !isIntercept && !isSkill) {
      enemy.hitCounter += 1;
      if (enemy.hitCounter % 3 === 0) {
        const others = this.getAllLanes().filter((l) => l !== enemy.lane);
        const nextLane = others[Math.floor(Math.random() * others.length)];
        this.spawnBurst(enemy.x, enemy.y, '#67E8F9', 5);
        enemy.lane = nextLane;
        enemy.x = centers[nextLane];
        this.spawnFloatingText(enemy.x, enemy.y - 16, 'ЗЕРКАЛО', '#67E8F9', 0.8, true);
      }
    }

    if (isIntercept && !enemy.isBoss) {
      enemy.y = Math.max(24, enemy.y - 16);
    }

    const hitX = enemy.isBoss && hitLane !== undefined ? centers[hitLane] : enemy.x;

    if (isIntercept) {
      this.triggerWeaponShake(2.2);
      this.spawnFloatingText(hitX, enemy.y - enemy.radius - 10, 'ПЕРЕХВАТ', '#2DD4BF', 0.92, true);
      this.spawnFloatingText(hitX, enemy.y - enemy.radius + 5, `${finalDmg}!`, '#FDE047', 1.22, true);
      this.spawnBurst(hitX, enemy.y, '#2DD4BF', 6);
      this.spawnShards(hitX, enemy.y, '#FDE047', 4);
    } else if (shielded) {
      enemy.shieldFlash = 0.24;
      soundEngine.hitShield();
      if (!suppressFloatingText) {
        this.spawnFloatingText(hitX, enemy.y - enemy.radius, `${finalDmg} ЩИТ`, '#94A3B8', 0.85, false);
      }
      this.spawnBurst(hitX, enemy.y + enemy.radius * 0.72, '#38BDF8', 4);
    } else if (isCrit) {
      this.triggerWeaponShake(1.8);
      if (!suppressFloatingText) {
        this.spawnFloatingText(hitX, enemy.y - enemy.radius, `${finalDmg}!`, '#FDE047', 1.16, true);
      }
      this.spawnBurst(hitX, enemy.y, '#FDE047', 5);
      this.spawnShards(hitX, enemy.y, '#FDE047', 3);
    } else {
      if (!suppressFloatingText) {
        this.spawnFloatingText(
          hitX + (Math.random() * 14 - 7),
          enemy.y - enemy.radius,
          `${finalDmg}`,
          isSkill ? '#38BDF8' : '#F8FAFC',
          0.95,
          false
        );
      }
      this.spawnBurst(hitX, enemy.y, getEnemyShardColor(enemy.type, this.sector.palette.enemyPrimary), 2);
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
    if (this.hasTriggeredBossDefeat || this.ended) return;
    if (!this.enemies.includes(boss) || mod.destroyed || boss.bossPhaseTransitionTimer > 0) return;
    const pierceBonus = !isSkill ? (this.upgradeStacks['pierce'] || 0) * 0.18 : 0;
    const modBreakMult = getTechProtocolBonuses(this.progress.techProtocols).bossModuleDamageMult || 1;
    const finalDmg = Math.max(1, Math.round(rawDmg * (1 + pierceBonus) * modBreakMult));
    mod.hp -= finalDmg;
    mod.hitFlash = 0.09;

    const mx = this.getLaneCenters()[mod.lane];
    const my = boss.y + 18;

    if (isIntercept) {
      this.triggerWeaponShake(2.2);
      this.spawnFloatingText(mx, my - 24, 'ПЕРЕХВАТ', '#2DD4BF', 0.88, true);
      this.spawnFloatingText(mx, my - 10, `${finalDmg}!`, '#FDE047', 1.14, true);
      this.spawnBurst(mx, my, '#2DD4BF', 6);
    } else {
      this.spawnFloatingText(mx + (Math.random() * 10 - 5), my - 16, `${finalDmg}`, mod.accentColor, 0.92, false);
      this.spawnBurst(mx, my, mod.accentColor, 3);
    }

    if (mod.hp <= 0) {
      mod.hp = 0;
      mod.destroyed = true;
      this.bossModulesDestroyedInMatch += 1;
      soundEngine.moduleDestroy();
      this.triggerShake(7.5);
      this.spawnBurst(mx, my, mod.accentColor, 8);
      this.spawnShards(mx, my, mod.accentColor, 6);
      this.spawnFloatingText(mx, my - 26, `${mod.label} РАЗБИТ!`, '#FDE047', 1.04, true);

      if (boss.telegraphLanes.length > 0) {
        boss.telegraphLanes = [];
        boss.telegraphTimer = 0;
        boss.bossCastLabel = null;
        boss.bossCastInterruptible = false;
        boss.bossInterruptDamage = 0;
        boss.bossActiveAttackKind = null;
      }
      boss.attackCooldown = Math.max(boss.attackCooldown, 2.45);

      if (
        boss.bossVoidNodesDeployed &&
        boss.bossModules.filter((m) => m.kind === 'void_node').every((m) => m.destroyed)
      ) {
        boss.bossInvulnerable = false;
        boss.bossVulnerableLane = 1;
        this.spawnFloatingText(boss.x, boss.y + 34, 'ЩИТ СНЯТ! ЯДРО ОТКРЫТО!', '#34D399', 1.15);
      }

      const bonusDmg = Math.round(boss.maxHp * 0.12);
      const phaseFloor =
        boss.bossPhase === 1
          ? Math.ceil(boss.maxHp * 0.66)
          : boss.bossPhase === 2
            ? Math.ceil(boss.maxHp * 0.33)
            : 0;
      boss.hp = Math.max(phaseFloor, boss.hp - bonusDmg);
      boss.hitFlash = 0.14;
      this.spawnFloatingText(boss.x, boss.y - 26, `-${bonusDmg} КОРПУС`, '#FB7185', 1.15);

      if (boss.bossPhase === 1 && boss.hp <= phaseFloor) {
        this.triggerBossPhaseTransition(boss, 2);
      } else if (boss.bossPhase === 2 && boss.hp <= phaseFloor) {
        this.triggerBossPhaseTransition(boss, 3);
      } else if (boss.hp <= 0) {
        const idx = this.enemies.indexOf(boss);
        if (idx !== -1) this.enemies.splice(idx, 1);
        this.onEnemyDefeated(boss);
      }
    }
  }

  private isBossEntity(enemy: EnemyEntity): boolean {
    return (
      enemy.isBoss ||
      enemy.type.startsWith('boss_') ||
      (this.mission.objectiveType === 'defeat_boss' &&
        Boolean(this.mission.bossType) &&
        enemy.type === this.mission.bossType)
    );
  }

  private isCampaignMode(): boolean {
    return (
      !this.mission.isEndless &&
      !this.mission.isDeepRaid &&
      !this.mission.isDailyRift &&
      !this.isBaseSiege
    );
  }

  private isRegularLevel1Campaign(): boolean {
    return (
      this.isCampaignMode() &&
      !this.isBlitzMission &&
      this.mission.numberInSector === 1 &&
      this.mission.objectiveType !== 'defeat_boss' &&
      this.mission.objectiveType !== 'defeat_miniboss' &&
      !this.mission.miniBoss
    );
  }

  /**
   * Начисление боевого золота в бою.
   * - В Кампании базовый множитель ×0.90 (-10%).
   * - На Ур. 1 (Обычный): дополнительное снижение -22% (×0.78).
   * - На Ур. 2 («Блиц-прорыв», 70–150 врагов): коэффициент ×0.65 (прежний бонус +15% убран).
   * - На Мини-боссах (Ур. 3), Боссах (Ур. 4), в Глубоком Рейде, Бездне, Разломе дня и Осаде базовый приток не режется.
   */
  private grantCombatGold(rawAmount: number): number {
    if (rawAmount <= 0) return 0;
    const modeGoldMult = this.isBlitzMission
      ? 0.65
      : this.isRegularLevel1Campaign()
        ? 0.78
        : 1.0;
    const adjusted = this.isCampaignMode()
      ? Math.max(1, Math.round(rawAmount * 0.9 * modeGoldMult))
      : Math.max(1, Math.round(rawAmount * modeGoldMult));
    this.gold += adjusted;
    this.goldEarnedInMatch += adjusted;
    return adjusted;
  }

  /**
   * Железный перехватчик мёртвых Боссов после любого источника урона (пушка, навык, DoT, дрон, напарник, турель).
   */
  private catchDeadBosses(): boolean {
    if (this.ended || this.hasTriggeredBossDefeat || this.bossDefeatCinematic?.active) {
      return false;
    }
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const candidate = this.enemies[i];
      if (this.isBossEntity(candidate) && candidate.hp <= 0) {
        this.enemies.splice(i, 1);
        this.onEnemyDefeated(candidate);
        if (this.ended || this.hasTriggeredBossDefeat || this.bossDefeatCinematic?.active) {
          return true;
        }
      }
    }
    return false;
  }

  private damageIceShard(bolt: EnemyBoltEntity, dmg: number, isIntercept = false) {
    const idx = this.enemyBolts.indexOf(bolt);
    if (idx === -1) return;
    const isOrb = bolt.kind === 'boss_orb';
    bolt.hp = (bolt.hp ?? 20) - dmg;
    bolt.hitFlash = 0.09;
    this.spawnBurst(bolt.x, bolt.y, isOrb ? '#FB923C' : '#7DD3FC', 4);

    if ((bolt.hp ?? 0) <= 0) {
      this.enemyBolts.splice(idx, 1);
      const shardGold = this.grantCombatGold(2);
      soundEngine.crystalShatter();
      this.spawnBurst(bolt.x, bolt.y, isOrb ? '#FED7AA' : '#BAE6FD', 12);
      this.spawnShards(bolt.x, bolt.y, isOrb ? '#FB923C' : '#7DD3FC', 6);
      this.spawnFloatingText(
        bolt.x,
        bolt.y - 10,
        isOrb
          ? isIntercept
            ? 'ПЕРЕХВАТ · СФЕРА'
            : `СФЕРА СБИТА +${shardGold}`
          : isIntercept
            ? 'ПЕРЕХВАТ · СНАРЯД'
            : `СБИТ +${shardGold}`,
        isIntercept ? '#2DD4BF' : isOrb ? '#FED7AA' : '#BAE6FD',
        0.86
      );
    }
  }

  private onEnemyDefeated(enemy: EnemyEntity) {
    const isBossUnit = this.isBossEntity(enemy);
    if (isBossUnit) {
      if (this.hasTriggeredBossDefeat || this.ended) return;
      enemy.isBoss = true;
      this.hasTriggeredBossDefeat = true;
      this.defeatStartedAt = performance.now();
    }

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

    // «Блиц-прорыв»: единый непрерывный поток без пауз и без всплывающего выбора карт
    if (this.isBlitzMission && enemy.fromBlitzWave && this.blitzTotalEnemies > 0) {
      this.blitzDefeatedCount = Math.min(this.blitzTotalEnemies, this.blitzDefeatedCount + 1);
    }

    const goldEarned = this.grantCombatGold(enemy.goldValue * this.getGoldMultiplier());
    const isHeavy =
      enemy.elite ||
      enemy.type === 'juggernaut' ||
      enemy.type === 'carrier' ||
      enemy.type === 'sapper' ||
      enemy.type === 'breaker' ||
      enemy.type === 'commander';
    this.addOverdriveCharge(isHeavy ? 3.5 : 1.6);

    // Splitter spawns 2 scouts on adjacent lanes (strictly blocked once Boss is defeated)
    if (!this.hasTriggeredBossDefeat && enemy.type === 'splitter' && this.enemies.length < 44) {
      const l1 = Math.max(0, enemy.lane - 1) as LaneIndex;
      const l2 = Math.min(this.laneCount - 1, enemy.lane + 1) as LaneIndex;
      this.spawnMinionAt('scout', l1, Math.max(20, enemy.y));
      this.spawnMinionAt('scout', l2, Math.max(20, enemy.y));
      this.spawnFloatingText(enemy.x, enemy.y - 16, 'РАСКОЛ!', '#4ADE80', 0.85);
    }

    // Killing a skill-jamming mini-boss immediately lifts the skill jam!
    if (enemy.miniBoss && enemy.miniBoss.config.abilities.includes('skill_jam') && this.jammedSkill) {
      this.jammedSkill = null;
      this.spawnFloatingText(enemy.x, enemy.y - 26, 'ПОМЕХИ СНЯТЫ!', '#34D399', 0.95);
    }

    // Reactor Kamikaze (Act 7-10) & Elite Detonate affix: plasma pool / blast on death
    if (
      !this.hasTriggeredBossDefeat &&
      (enemy.type === 'reactor_kamikaze' || enemy.eliteAffix === 'detonate')
    ) {
      const isKamikaze = enemy.type === 'reactor_kamikaze';
      this.effects.push({
        kind: 'sapper_blast',
        timer: 0,
        duration: isKamikaze ? 0.65 : 0.42,
        x: enemy.x,
        y: enemy.y,
        color: isKamikaze ? '#C084FC' : '#F97316',
      });
      if (isKamikaze && enemy.y > BASTION_Y - 190) {
        this.damageBastion(Math.max(8, Math.round(enemy.damage * 0.85)));
        this.spawnFloatingText(enemy.x, enemy.y - 18, 'ПЛАЗМА-ЛУЖА!', '#E9D5FF', 0.9);
      } else if (enemy.eliteAffix === 'detonate') {
        const blastDmg = Math.max(20, Math.round(enemy.maxHp * 0.2));
        for (const other of [...this.enemies]) {
          if (!other.isBoss && other.id !== enemy.id && Math.hypot(other.x - enemy.x, other.y - enemy.y) < 105) {
            this.damageEnemy(other, blastDmg, true, false);
          }
        }
        if (enemy.y > BASTION_Y - 140) {
          this.damageBastion(Math.max(6, Math.round(enemy.damage * 0.55)));
        }
      }
    }

    // Volatile detonates on death, scorching nearby enemies and Bastion if close (blocked after Boss defeat)
    if (!this.hasTriggeredBossDefeat && enemy.type === 'volatile') {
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

    if (!isBossUnit) {
      const explodePan = ((enemy.lane + 0.5) / Math.max(1, this.laneCount) - 0.5) * 1.1;
      soundEngine.enemyExplode(
        enemy.type === 'shieldbearer' ||
          enemy.type === 'juggernaut' ||
          enemy.type === 'carrier' ||
          enemy.type === 'sapper' ||
          enemy.type === 'breaker',
        explodePan
      );
      const shardColor = getEnemyShardColor(enemy.type, this.sector.palette.enemyPrimary);
      this.spawnBurst(enemy.x, enemy.y, shardColor, 8);
      this.spawnShards(enemy.x, enemy.y, shardColor, 7);
      if (enemy.type === 'sapper' && enemy.y > BASTION_Y - 220) {
        this.spawnFloatingText(enemy.x, enemy.y - 16, 'ОБЕЗВРЕЖЕН!', '#34D399', 0.95);
      }
      this.spawnFloatingText(enemy.x, enemy.y, `+${goldEarned}`, '#FBBF24', 0.9);
    }

    const blastStacks = this.upgradeStacks['blast'] || 0;
    if (!this.hasTriggeredBossDefeat && blastStacks > 0 && !enemy.isBoss) {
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

    // Daily Rift on-kill effects (Adrenaline Sprint + Bastion Corrosion + Chain Detonation)
    const riftKill = this.mission.dailyRift;
    if (riftKill && !this.hasTriggeredBossDefeat) {
      if (riftKill.primaryId === 'adrenaline_sprint') {
        this.dailyRiftAdrenalineStacks = Math.min(10, this.dailyRiftAdrenalineStacks + 1);
        this.dailyRiftAdrenalineTimer = 2.0;
      }
      if (riftKill.primaryId === 'bastion_corrosion') {
        this.dailyRiftCorrosionKills += 1;
        if (this.dailyRiftCorrosionKills >= 5) {
          this.dailyRiftCorrosionKills = 0;
          const healAmt = Math.max(2, Math.round(this.bastionMaxHp * 0.02));
          if (this.bastionHp < this.bastionMaxHp) {
            this.bastionHp = Math.min(this.bastionMaxHp, this.bastionHp + healAmt);
            this.spawnFloatingText(WORLD_W / 2, BASTION_Y - 20, `+${healAmt} ОЗ`, '#34D399', 0.92);
          }
        }
      }
      if (riftKill.tacticalId === 'chain_detonation' && this.dailyRiftChainDepth < 4) {
        this.dailyRiftChainDepth += 1;
        const blastDmg = Math.max(10, Math.round(enemy.maxHp * 0.25));
        this.effects.push({
          kind: 'sapper_blast',
          timer: 0,
          duration: 0.36,
          x: enemy.x,
          y: enemy.y,
          color: '#F97316',
        });
        for (const other of [...this.enemies]) {
          if (other.id !== enemy.id && Math.hypot(other.x - enemy.x, other.y - enemy.y) < 115) {
            this.damageEnemy(other, blastDmg, true, false, false, other.lane);
          }
        }
        this.dailyRiftChainDepth = Math.max(0, this.dailyRiftChainDepth - 1);
      }
    }

    if (enemy.miniBoss) {
      const mbCfg = enemy.miniBoss.config;
      const isCommanderHunt = this.mission.dailyRift?.primaryId === 'commander_hunt';
      if (isCommanderHunt) {
        this.dailyRiftCommandersKilled += 1;
      }
      const isFinalCommander = !isCommanderHunt || this.dailyRiftCommandersKilled >= 3;

      this.alloyEarnedInMatch += mbCfg.bonusAlloy;
      this.miniBossBonusCrystals += mbCfg.bonusCrystals;
      this.jammedSkill = null;
      this.thrownMinions = [];
      this.enemyBolts = [];
      this.triggerShake(10.5);
      soundEngine.moduleDestroy();
      this.effects.push({
        kind: 'heal_ring',
        timer: 0,
        duration: 0.75,
        x: enemy.x,
        y: enemy.y,
        color: mbCfg.accentColor,
      });
      this.spawnBurst(enemy.x, enemy.y, mbCfg.accentColor, 28);
      this.spawnBurst(enemy.x, enemy.y, '#FDE047', 18);
      this.spawnShards(enemy.x, enemy.y, mbCfg.accentColor, 16);

      if (isFinalCommander) {
        this.hasTriggeredMiniBossDefeat = true;
        this.miniBossDefeated = true;
        this.miniBossEscortTimer = 0;
        this.spawnQueue = [];
        this.effects.push({
          kind: 'pulse_wave',
          timer: 0,
          duration: 0.65,
          x: enemy.x,
          y: enemy.y,
          color: '#FDE047',
        });
        this.spawnFloatingText(
          enemy.x,
          enemy.y - 30,
          isCommanderHunt ? 'ВСЕ 3 КОМАНДИРА ПОВЕРЖЕНЫ!' : 'МИНИ-БОСС ПОВЕРЖЕН!',
          '#FDE047',
          1.22
        );
        if (!this.mission.isDailyRift) {
          this.spawnFloatingText(
            enemy.x,
            enemy.y - 10,
            `+${mbCfg.bonusAlloy} Сплав · +${mbCfg.bonusCrystals} Кр.`,
            '#C084FC',
            0.98
          );
        }

        // Shockwave cleanly wipes remaining regular mobs so victory triggers smoothly after 1.0s
        const stragglers = this.enemies.filter((o) => o.id !== enemy.id && !o.isBoss && !o.miniBoss);
        for (const mob of stragglers) {
          this.grantCombatGold(mob.goldValue * this.getGoldMultiplier());
          this.enemiesDefeatedTotal += 1;
          this.spawnBurst(mob.x, mob.y, '#FDE047', 6);
          this.spawnShards(mob.x, mob.y, mbCfg.accentColor, 4);
        }
        this.enemies = this.enemies.filter((o) => o.isBoss || Boolean(o.miniBoss));

        this.miniBossDefeatTimer = 1.0;
      } else {
        // Sequential Commander Hunt: clear stragglers and queue next Commander in 2.5s
        this.enemies = this.enemies.filter((o) => o.isBoss || Boolean(o.miniBoss));
        this.dailyRiftNextCommanderTimer = 2.5;
        this.spawnFloatingText(
          enemy.x,
          enemy.y - 30,
          `КОМАНДИР ${this.dailyRiftCommandersKilled}/3 ПОВЕРЖЕН!`,
          '#FDE047',
          1.18
        );
        this.callbacks.onTacticalNotification?.({
          tone: 'gold',
          icon: 'bonus',
          text: `Командир ${this.dailyRiftCommandersKilled}/3 повержен · следующий через 2.5с`,
          durationMs: 2400,
          priority: 4,
        });
      }
      this.emitHud();
    }

    if (isBossUnit) {
      this.bossesDefeatedCount += 1;
      this.alloyEarnedInMatch += 12;
      this.techDataEarnedInMatch += 6;
      this.bossHazardZones = [];
      this.bossSlowFireTimer = 0;
      this.triggerShake(12);
      this.startBossDefeatCinematic(enemy);
    }
  }

  private startBossDefeatCinematic(boss: EnemyEntity) {
    if (this.bossDefeatCinematic || this.ended) return;

    this.hasTriggeredBossDefeat = true;
    this.paused = false;
    this.defeatStartedAt = performance.now();

    try {
      // 1. Immediate full player protection: wipe all enemy projectiles, lasers, hazards, spawns & debuffs
      this.enemyBolts = [];
      this.bossHazardZones = [];
      this.acidPools = [];
      this.miniSingularities = [];
      this.thrownMinions = [];
      this.bossSlowFireTimer = 0;
      this.bossWarningText = null;
      this.bossWarningTimer = 0;
      this.bossPhaseBannerText = null;
      this.bossPhaseBannerTimer = 0;
      this.heroDebuffs = {
        stun: 0,
        slow: 0,
        weaken: 0,
        skill_lock: 0,
        aim_glitch: 0,
      };
      this.laneSwitchDelayTimer = 0;
      this.spawnQueue = [];
      this.fieldSpawnQueue = [];
      this.projectiles = [];
      this.awaitingDiscovery = false;
      this.discoveryHighlights = [];
      this.awaitingUpgrade = false;
      this.heroMuzzleFlash = 0;
      this.heroRecoil = 0;
      this.weaponRecoil = 0;
      this.heroFireTimer = 999;

      // Clear all old floating damage numbers so they don't pile up during Boss explosion
      for (const ft of this.floatingTexts) {
        this.floatingTextPool.release(ft);
      }
      this.floatingTexts = [];

      // Trim lingering combat particles to keep mobile frame rate silky smooth
      while (this.particles.length > 10) {
        const pt = this.particles.pop();
        if (pt) this.particlePool.release(pt);
      }

      // 2. Cleanly remove remaining minions WITHOUT triggering death effects/splitters/particle spam
      const remainingMinions = this.enemies.filter((e) => !this.isBossEntity(e));
      const maxMinionRings = Math.min(4, remainingMinions.length);
      for (let i = 0; i < maxMinionRings; i++) {
        const m = remainingMinions[i];
        this.effects.push({
          kind: 'nova_ring',
          timer: 0,
          duration: 0.34,
          x: m.x,
          y: m.y,
          radius: 42,
          color: '#67E8F9',
        });
      }
      this.enemies = [];

      // 3. Hero gracefully aligns to the center of the active formation
      const centers = this.getLaneCenters();
      const targetAlignX =
        this.laneCount === 4
          ? (centers[1] + centers[2]) / 2
          : centers[1];
      this.heroMoveStartX = this.heroX;
      this.heroMoveTargetX = targetAlignX;
      this.heroMoveElapsed = 0;

      // 4. Initialize the real-time cinematic boss destruction sequence (with 3400ms wall-clock failsafe)
      this.bossDefeatChordPlayed = false;
      const cin = createBossDefeatCinematic({
        bossId: String(boss.id),
        bossType: boss.type,
        bossName: boss.bossName || 'Босс сектора',
        sectorId: this.sector.id,
        x: boss.x,
        y: boss.y,
        radius: boss.radius,
        bossPhase: boss.bossPhase,
        omega: Boolean(boss.omega),
        sectorPrimary: this.sector.palette.enemyPrimary,
        accentColor: this.getBossAccentColor(boss.type),
        endlessWaveIdx: this.mission.isEndless ? this.currentWaveIdx : undefined,
      });
      cin.defeatStartedAt = this.defeatStartedAt;
      this.bossDefeatCinematic = cin;
      this.lastBossFatalityAnimType = cin.animType;

      // Single clean shockwave ripple sweeping away threats from the boss hull
      this.effects.push({
        kind: 'emp_ring',
        timer: 0,
        duration: 0.65,
        x: boss.x,
        y: boss.y,
        color: this.bossDefeatCinematic.accentColor,
      });

      this.hudSyncAccum = 0;
      try {
        this.emitHud();
      } catch (hudErr) {
        console.error('[CombatEngine] startBossDefeatCinematic emitHud error:', hudErr);
      }
    } catch (err) {
      console.error('[CombatEngine] startBossDefeatCinematic error:', err);
      this.forceCompleteBossDefeat();
    }
  }

  private updateBossDefeatCinematic(realDt: number) {
    const cin = this.bossDefeatCinematic;
    if (!cin || this.ended) return;

    const startRef = this.defeatStartedAt ?? cin.defeatStartedAt;
    if (performance.now() - startRef >= BOSS_DEFEAT_FAILSAFE_MS) {
      this.forceCompleteBossDefeat();
      return;
    }

    try {
      const { finished, simDt } = stepBossDefeatCinematic(cin, realDt, {
        onHitStop: () => {
          try {
            soundEngine.bossDefeatHitStop();
          } catch {
            // ignore audio errors
          }
        },
        onSubBlast: (animType, stepIndex, totalSteps) => {
          try {
            soundEngine.bossDefeatSubBlast(animType, stepIndex, totalSteps);
          } catch {
            // ignore audio errors
          }
        },
        onClimax: (animType) => {
          try {
            soundEngine.bossDefeatClimax(animType);
          } catch {
            // ignore audio errors
          }
        },
        onBannerShow: () => {
          this.bossDefeatChordPlayed = true;
          try {
            soundEngine.bossDefeatVictoryChord(this.mission.sectorId);
          } catch {
            // ignore audio errors
          }
          try {
            this.emitHud();
          } catch {
            // ignore hud sync errors
          }
        },
        onShake: (intensity) => {
          this.triggerShake(intensity);
        },
        onVibrate: (pattern) => {
          this.vibrate(pattern);
        },
      });

      // Smoothly align Hero to center formation after hit-stop ends
      if (cin.elapsed >= cin.hitStopDuration) {
        const alignDuration = 0.42;
        this.heroMoveElapsed = Math.min(alignDuration, this.heroMoveElapsed + realDt);
        const t = Math.min(1, this.heroMoveElapsed / alignDuration);
        const ease = 1 - Math.pow(1 - t, 3);
        this.heroX = this.heroMoveStartX + (this.heroMoveTargetX - this.heroMoveStartX) * ease;
        this.weaponHeat = Math.max(0, this.weaponHeat - realDt * 2.4);
        this.heroRecoil = Math.max(0, this.heroRecoil - realDt * 28);
        this.weaponRecoil = Math.max(0, this.weaponRecoil - realDt * 24);
      }

      // Update lingering combat particles & shockwaves in cinematic slow-mo
      this.updateEffects(simDt);

      // Camera shake decay
      if (this.shakeIntensity > 0) {
        this.shakeIntensity = Math.max(0, this.shakeIntensity - realDt * 22);
        this.shakeX = (Math.random() * 2 - 1) * this.shakeIntensity;
        this.shakeY = (Math.random() * 2 - 1) * this.shakeIntensity;
      } else {
        this.shakeX = 0;
        this.shakeY = 0;
      }

      this.hudSyncAccum += realDt;
      if (this.hudSyncAccum >= 0.08) {
        this.hudSyncAccum = 0;
        this.emitHud();
      }

      if (finished || performance.now() - startRef >= BOSS_DEFEAT_FAILSAFE_MS) {
        this.forceCompleteBossDefeat();
      }
    } catch (err) {
      console.error('[CombatEngine] updateBossDefeatCinematic error:', err);
      this.forceCompleteBossDefeat();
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

        const bonusGold = this.grantCombatGold(14 * this.getGoldMultiplier());
        for (const key of Object.keys(this.skillCooldowns) as SkillId[]) {
          this.skillCooldowns[key] = Math.max(0, (this.skillCooldowns[key] || 0) - 2.5);
        }
        this.spawnBurst(fo.x, fo.y, '#22D3EE', 18);
        this.spawnFloatingText(fo.x, fo.y - 10, `+${bonusGold} · ЗАРЯД`, '#67E8F9', 1.05);
        this.callbacks.onTacticalNotification?.({
          tone: 'cyan',
          icon: 'bonus',
          text: `Энергокристалл · +${bonusGold} золота, −2.5с откат`,
          durationMs: 2000,
          priority: 2,
        });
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
        const trapAmp = getTechProtocolBonuses(this.progress.techProtocols).consumableAndTrapMult;
        const empDmg = Math.round(
          (fo.kind === 'emp_mine' ? 88 : 68) * this.getSkillPowerMultiplier() * trapAmp
        );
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
        this.callbacks.onTacticalNotification?.({
          tone: 'cyan',
          icon: 'bonus',
          text: fo.kind === 'emp_mine' ? 'ЭМИ-мина · враги в радиусе оглушены' : 'ЭМИ-разряд · враги в радиусе оглушены',
          durationMs: 2000,
          priority: 2,
        });
      } else if (fo.kind === 'plasma_barrel') {
        soundEngine.enemyExplode(true);
        this.triggerShake(9);
        this.effects.push({ kind: 'sapper_blast', timer: 0, duration: 0.5, x: fo.x, y: fo.y, color: '#FB923C' });
        const trapAmp = getTechProtocolBonuses(this.progress.techProtocols).consumableAndTrapMult;
        const blastDmg = Math.round(115 * this.getSkillPowerMultiplier() * trapAmp);
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - fo.x, e.y - fo.y) < 180) {
            this.damageEnemy(e, blastDmg, true, true);
          }
        }
        this.spawnBurst(fo.x, fo.y, '#FB923C', 22);
        this.spawnFloatingText(fo.x, fo.y - 10, 'ПЛАЗМО-ВЗРЫВ!', '#FDBA74', 1.18);
        this.callbacks.onTacticalNotification?.({
          tone: 'cyan',
          icon: 'bonus',
          text: 'Плазмо-взрыв · массовый урон по зоне',
          durationMs: 2000,
          priority: 2,
        });
      } else if (fo.kind === 'data_capsule') {
        soundEngine.crystalShatter();
        const foBonus = Math.round(4 * this.masteryBonuses.campaignFieldObjectBonusMult);
        this.techDataEarnedInMatch += foBonus;
        this.alloyEarnedInMatch += foBonus;
        this.spawnBurst(fo.x, fo.y, '#A78BFA', 18);
        this.spawnFloatingText(fo.x, fo.y - 10, `+${foBonus} ТЕХНО · +${foBonus} СПЛАВ`, '#C4B5FD', 1.05);
        this.callbacks.onTacticalNotification?.({
          tone: 'cyan',
          icon: 'bonus',
          text: `Капсула данных · +${foBonus} техно и +${foBonus} сплава`,
          durationMs: 2000,
          priority: 2,
        });
      } else if (fo.kind === 'repair_pod' || fo.kind === 'repair_container') {
        soundEngine.upgradePick();
        const consumableAmp =
          getTechProtocolBonuses(this.progress.techProtocols).consumableAndTrapMult *
          this.masteryBonuses.campaignBarrierHealMult *
          this.masteryBonuses.campaignFieldObjectBonusMult;
        const healAmt = Math.round(
          this.bastionMaxHp * (fo.kind === 'repair_container' ? 0.17 : 0.11) * consumableAmp
        );
        this.bastionHp = Math.min(this.bastionMaxHp, this.bastionHp + healAmt);
        const shieldAdd =
          fo.kind === 'repair_container'
            ? Math.round(this.bastionMaxShield * 0.2 * consumableAmp)
            : 0;
        if (shieldAdd > 0) {
          this.bastionShield = Math.min(this.bastionMaxShield, this.bastionShield + shieldAdd);
          this.bastionShieldTimer = 12;
        }
        this.spawnBurst(fo.x, fo.y, '#34D399', 18);
        this.spawnFloatingText(fo.x, fo.y - 10, `РЕМОНТ +${healAmt}`, '#34D399', 1.1);
        this.callbacks.onTacticalNotification?.({
          tone: 'cyan',
          icon: 'bonus',
          text:
            shieldAdd > 0
              ? `Ремонт Бастиона · +${healAmt} ОЗ и +${shieldAdd} щита`
              : `Ремонт Бастиона · +${healAmt} ОЗ`,
          durationMs: 2100,
          priority: 2,
        });
      } else if (fo.kind === 'overclock_beacon') {
        soundEngine.skillCoreOvercharge();
        this.beaconOverclockTimer = 6.5;
        this.spawnBurst(fo.x, fo.y, '#F59E0B', 18);
        this.spawnFloatingText(fo.x, fo.y - 10, 'РАЗГОН +45% ТЕМП!', '#FDE047', 1.12);
        this.callbacks.onTacticalNotification?.({
          tone: 'cyan',
          icon: 'bonus',
          text: 'Маяк разгона · темп огня +45% (6.5с)',
          durationMs: 2100,
          priority: 3,
        });
      } else if (fo.kind === 'cooldown_reset') {
        soundEngine.skillCoreOvercharge();
        for (const eq of this.equippedSkills) {
          this.skillCooldowns[eq] = 0;
        }
        this.spawnBurst(fo.x, fo.y, '#38BDF8', 18);
        this.spawnFloatingText(fo.x, fo.y - 10, 'СБРОС ОТКАТОВ!', '#7DD3FC', 1.12);
        this.callbacks.onTacticalNotification?.({
          tone: 'cyan',
          icon: 'bonus',
          text: 'Сброс откатов · все навыки готовы к бою',
          durationMs: 2100,
          priority: 3,
        });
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
        this.callbacks.onTacticalNotification?.({
          tone: 'cyan',
          icon: 'bonus',
          text: 'Грави-якорь · враги отброшены и замедлены',
          durationMs: 2100,
          priority: 2,
        });
      } else if (fo.kind === 'gold_safe') {
        soundEngine.upgradePick();
        const bonusGold = this.grantCombatGold(45 * this.getGoldMultiplier());
        this.alloyEarnedInMatch += 6;
        this.spawnBurst(fo.x, fo.y, '#FACC15', 22);
        this.spawnFloatingText(fo.x, fo.y - 10, `СЕЙФ +${bonusGold} ЗОЛ!`, '#FDE047', 1.15);
        this.callbacks.onTacticalNotification?.({
          tone: 'gold',
          icon: 'bonus',
          text: `Золотой сейф · +${bonusGold} золота и +6 сплава`,
          durationMs: 2100,
          priority: 2,
        });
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
    if (this.ended || this.bossDefeatCinematic) return;
    if (this.adminGodMode) {
      this.bastionHp = this.bastionMaxHp;
      return;
    }
    if (this.indestructibilityTimer > 0) {
      this.spawnFloatingText(WORLD_W / 2, BASTION_Y - 18, 'НЕУЯЗВИМОСТЬ!', '#FDE047', 0.95);
      return;
    }

    let remaining = this.crimsonOverdriveActive ? Math.round(amount * 1.15) : amount;
    // Гарнизон «Нано-броня и живучесть» + мастерство зданий (до -20% от мастерства)
    const nanoArmorDr = getGarrisonBonuses(this.progress.garrison).damageReduction;
    if (nanoArmorDr > 0) {
      remaining = Math.max(1, Math.round(remaining * (1 - nanoArmorDr)));
    }
    if (this.masteryBonuses.campaignDamageReduction > 0) {
      remaining = Math.max(
        1,
        Math.round(remaining * (1 - this.masteryBonuses.campaignDamageReduction))
      );
    }
    if (this.reflectiveDomeTimer > 0) {
      const reflected = Math.round(remaining);
      remaining = 0;
      for (const e of [...this.enemies]) {
        if (!e.isBoss && e.y > BASTION_Y - 180) {
          this.damageEnemy(e, reflected, true, false);
        }
      }
      this.spawnBurst(WORLD_W / 2, BASTION_Y - 10, '#67E8F9', 8);
      this.emitHud();
      return;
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

  private isMiniBossMission(): boolean {
    return Boolean(this.mission.miniBoss) || this.mission.objectiveType === 'defeat_miniboss';
  }

  private checkProgression(dt: number) {
    if (
      this.ended ||
      this.miniBossDefeatTimer > 0 ||
      this.bossDefeatCinematic?.active ||
      this.hasTriggeredBossDefeat
    ) {
      return;
    }

    const miniBossMission = this.isMiniBossMission();

    if (!miniBossMission) {
      const elimProgress = this.mission.objectiveLabel.includes('элит')
        ? this.eliteDestroyed
        : this.enemiesDefeatedTotal;
      if (
        this.mission.objectiveType === 'timed_elimination' &&
        elimProgress >= this.mission.targetCount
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
    }

    const waveFinished = this.spawnQueue.length === 0 && this.enemies.length === 0;
    if (!waveFinished) {
      this.waveClearDelay = 0;
      return;
    }

    const isLastWavePreview =
      !this.mission.isEndless && this.currentWaveIdx >= this.mission.waves.length - 1;
    const isRegularInterWave =
      !this.mission.isEndless &&
      !this.isBaseSiege &&
      this.mission.objectiveType !== 'defeat_boss' &&
      !isLastWavePreview;
    const requiredWaveClearDelay = this.mission.dailyRift
      ? Math.max(this.mission.dailyRift.scaling.interWavePauseSec, isRegularInterWave ? REGULAR_WAVE_PACING.interWaveBreatherSec : 1.5)
      : isRegularInterWave
        ? REGULAR_WAVE_PACING.interWaveBreatherSec
        : 0.75;

    if (
      this.mission.dailyRift?.primaryId === 'commander_hunt' &&
      (this.dailyRiftNextCommanderTimer > 0 || this.dailyRiftCommandersKilled < 3)
    ) {
      if (!this.miniBossSpawned && this.mission.miniBoss) {
        this.miniBossSpawned = true;
        this.spawnMiniBoss(this.mission.miniBoss);
        this.emitHud();
      }
      return;
    }

    this.waveClearDelay += dt;
    if (this.waveClearDelay < requiredWaveClearDelay) return;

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
        const shieldAdd = Math.round(this.bastionMaxShield * 0.3);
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
      if (miniBossMission) {
        // Iron-clad failsafe: never finish before Mini-Boss has spawned and been defeated
        if (!this.miniBossSpawned && this.mission.miniBoss) {
          this.miniBossSpawned = true;
          this.spawnMiniBoss(this.mission.miniBoss);
          this.callbacks.onCinematicAlert?.({
            title: 'ВЫХОДИТ МИНИ-БОСС',
            subtitle: this.mission.miniBoss.name,
            tone: 'violet',
            durationMs: 1450,
          });
          this.callbacks.onTacticalNotification?.({
            tone: 'violet',
            icon: 'alert',
            text: `Мини-босс · ${this.mission.miniBoss.name}`,
            durationMs: 2400,
            priority: 4,
          });
          this.emitHud();
          return;
        }
        const miniBossAlive = this.enemies.some((e) => Boolean(e.miniBoss) && e.hp > 0);
        if (miniBossAlive || !this.miniBossDefeated) {
          return;
        }
        this.finishMission(true);
        return;
      }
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
        this.spawnEnemy('shieldbearer', this.randomLane(), false);
        return;
      }
      if (
        this.mission.objectiveType === 'destroy_medics' &&
        this.medicsDestroyed < this.mission.targetCount
      ) {
        this.spawnEnemy('medic', this.randomLane(), false);
        return;
      }
      if (this.mission.objectiveType === 'defeat_boss' && !this.bossDefeatedInMatch) {
        // Iron-clad failsafe: never finish a boss mission before the Boss spawns and triggers its fatality
        const bossAlive = this.enemies.some((e) => this.isBossEntity(e));
        const bossQueued = this.spawnQueue.some(
          (s) => s.type.startsWith('boss_') || (Boolean(this.mission.bossType) && s.type === this.mission.bossType)
        );
        if (!bossAlive && !bossQueued && this.mission.bossType) {
          this.spawnEnemy(this.mission.bossType, 1, false);
          this.emitHud();
        }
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
    // Iron-clad guard: NEVER prematurely jump to Victory while Boss fatality cinematic is playing
    if (victory && this.bossDefeatCinematic?.active) {
      return;
    }
    // Iron-clad guard: NEVER allow premature victory on a Mini-Boss level before the Mini-Boss is defeated
    if (victory && this.isMiniBossMission() && (!this.miniBossSpawned || !this.miniBossDefeated)) {
      return;
    }
    this.ended = true;
    this.bossDefeatCinematic = null;
    this.heroDebuffs = {
      stun: 0,
      slow: 0,
      weaken: 0,
      skill_lock: 0,
      aim_glitch: 0,
    };
    this.stunImmunityTimer = 0;
    this.laneSwitchDelayTimer = 0;
    for (const e of this.enemies) {
      if (e.isBoss) {
        e.bossFastTelegraphLane = null;
        e.bossFastDebuff = null;
      }
    }
    this.enemyBolts = this.enemyBolts.filter((b) => b.kind !== 'boss_debuff');
    try {
      musicEngine.stop(0.45);
    } catch (err) {
      console.error('[CombatEngine] musicEngine.stop error:', err);
    }

    const hpPercent = this.bastionMaxHp > 0 ? Math.round((this.bastionHp / this.bastionMaxHp) * 100) : 0;
    const isEndless = Boolean(this.mission.isEndless);
    const isDeepRaid = Boolean(this.mission.isDeepRaid);
    const isDailyRift = Boolean(this.mission.isDailyRift && this.mission.dailyRift);
    const dailyRiftData = this.mission.dailyRift;
    const dailyRiftFirstClearToday = Boolean(
      isDailyRift &&
        dailyRiftData &&
        victory &&
        !dailyRiftData.alreadyCompletedToday &&
        this.progress.dailyRift?.lastCompletedDate !== dailyRiftData.dateKey
    );
    let stars = 0;
    try {
      if (!isEndless && victory) {
        stars = hpPercent >= 80 ? 3 : hpPercent >= 40 ? 2 : 1;
        if (!this.bossDefeatChordPlayed) {
          soundEngine.victory();
        }
      } else if (isEndless && this.wavesCleared >= 5) {
        soundEngine.victory();
      } else {
        soundEngine.defeat();
      }
    } catch (err) {
      console.error('[CombatEngine] Victory/defeat audio error:', err);
    }

    const prevStars = this.progress.missionStars[this.mission.id] || 0;
    const isFirstClear =
      !isEndless && !this.isBaseSiege && !isDeepRaid && !isDailyRift && victory && prevStars === 0;
    let crystalsEarned = 0;
    let alloyEarned = isDailyRift ? 0 : this.alloyEarnedInMatch;
    let techDataEarned = isDailyRift ? 0 : this.techDataEarnedInMatch;
    let plasmaEarned = 0;
    let swarmCoresEarned = 0;
    let diamondsEarned = 0;
    let deepRaidScore = 0;
    let newlyDiscovered: EnemyType[] = [];
    let newlyUnlockedWeapon: WeaponId | null = null;
    let isFinalCampaignVictory = false;

    try {
      if (isDailyRift && dailyRiftData) {
        if (dailyRiftFirstClearToday) {
          diamondsEarned = dailyRiftData.rewards.diamonds;
          crystalsEarned = dailyRiftData.rewards.crystals;
          swarmCoresEarned = dailyRiftData.rewards.swarmCores;
        }
      } else if (isDeepRaid) {
        const depth = this.mission.deepRaidDepth || 1;
        const rewMult = this.mission.deepRaidRewardMult || 1;
        const mutCount = this.mission.deepRaidMutators?.length || 0;
        if (victory) {
          const raidRew = computeDeepRaidRewards(depth, rewMult, mutCount);
          crystalsEarned = raidRew.crystals;
          alloyEarned += raidRew.alloy;
          techDataEarned += raidRew.techData;
          plasmaEarned = raidRew.plasma;
          swarmCoresEarned = raidRew.swarmCores;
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
        crystalsEarned += this.miniBossBonusCrystals;
        alloyEarned += this.mission.alloyReward ?? 8 + this.mission.sectorId * 2;
        techDataEarned += this.mission.techDataReward ?? (this.mission.sectorId >= 9 ? 6 + this.mission.sectorId : 2);
        if (this.mission.sectorId >= 41) {
          plasmaEarned = 4 + Math.floor((this.mission.sectorId - 40) * 1.4);
          if (this.mission.objectiveType === 'defeat_boss') {
            swarmCoresEarned =
              this.mission.id === '100-4'
                ? 4
                : this.mission.sectorId >= 80
                  ? 3
                  : this.mission.sectorId >= 60
                    ? 2
                    : 1;
          }
        }
        // Строго одноразовая награда Алмазами за первую победу над каждым Боссом кампании
        if (this.mission.objectiveType === 'defeat_boss') {
          const bossKey = getBossDiamondKey(this.mission.sectorId);
          const alreadyClaimed = (this.progress.claimedBossDiamondIds || []).includes(bossKey);
          if (!alreadyClaimed) {
            diamondsEarned = getBossDiamondReward(this.mission.sectorId);
          }
        }
      } else {
        crystalsEarned = Math.min(12, Math.floor(this.enemiesDefeatedTotal / 4));
        alloyEarned += Math.min(8, Math.floor(this.enemiesDefeatedTotal / 3));
      }

      if (!isDailyRift) {
        const m = this.masteryBonuses;
        if (alloyEarned > 0 && m.campaignMissionAlloyMult > 1) {
          alloyEarned = Math.round(alloyEarned * m.campaignMissionAlloyMult);
        }
        if (plasmaEarned > 0 && m.campaignMissionPlasmaMult > 1) {
          plasmaEarned = Math.round(plasmaEarned * m.campaignMissionPlasmaMult);
        }
        if (crystalsEarned > 0 && m.campaignMissionCrystalsMult > 1) {
          crystalsEarned = Math.round(crystalsEarned * m.campaignMissionCrystalsMult);
        }
      }

      newlyDiscovered = Array.from(this.discoveredInMatch).filter(
        (t) => !(this.progress.discoveredEnemies || []).includes(t)
      );

      const bossWeapon = !isEndless && !this.isBaseSiege && !isDeepRaid && !isDailyRift && victory ? getWeaponForMission(this.mission) : undefined;
      newlyUnlockedWeapon =
        bossWeapon && !(this.progress.unlockedWeapons || []).includes(bossWeapon.id)
          ? bossWeapon.id
          : null;

      isFinalCampaignVictory =
        !isEndless &&
        !this.isBaseSiege &&
        !isDeepRaid &&
        !isDailyRift &&
        victory &&
        Boolean(isActFinaleMission(this.mission.id));
    } catch (err) {
      console.error('[CombatEngine] Reward calculation error:', err);
    }

    const flawlessBastion = !isEndless && victory && !this.bastionTookHpDamage;
    const wallsIntact = this.isBaseSiege && victory && this.baseWallHp >= this.baseWallMaxHp * 0.99;

    try {
      this.emitHud();
    } catch (err) {
      console.error('[CombatEngine] Final emitHud error:', err);
    }

    try {
      this.callbacks.onMissionComplete({
        victory: isEndless ? false : victory,
        stars,
        crystalsEarned,
        alloyEarned,
        techDataEarned,
        plasmaEarned,
        swarmCoresEarned,
        diamondsEarned,
        hpPercent,
        enemiesDefeated: this.enemiesDefeatedTotal,
        eliteDefeated: this.eliteDestroyed,
        isFirstClear,
        isFinalCampaignVictory,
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
        damageBreakdown: { ...this.damageStats },
        goldSpent: this.goldSpentInMatch,
        goldEarned: this.goldEarnedInMatch,
        weaponId: this.weapon.id,
        isDailyRift,
        dailyRiftDateKey: dailyRiftData?.dateKey,
        dailyRiftFirstClearToday,
        dailyRiftStreakAfter: dailyRiftData?.rewards.effectiveStreak,
        fatalitySeen: this.lastBossFatalityAnimType ?? undefined,
        miniBossDefeated: victory && Boolean(this.mission.miniBoss || this.mission.objectiveType === 'defeat_miniboss'),
      });
    } catch (err) {
      console.error('[CombatEngine] onMissionComplete callback error:', err);
    }
  }

  private updateEffects(dt: number) {
    // Быстрое обновление и удаление swap-and-pop без сдвигов splice
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life += dt;
      if (pt.life >= pt.maxLife) {
        const last = this.particles.length - 1;
        if (i !== last) this.particles[i] = this.particles[last];
        this.particles.pop();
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
        const last = this.floatingTexts.length - 1;
        if (i !== last) this.floatingTexts[i] = this.floatingTexts[last];
        this.floatingTexts.pop();
        this.floatingTextPool.release(ft);
        continue;
      }
      ft.y += ft.vy * dt;
    }

    for (let i = this.effects.length - 1; i >= 0; i--) {
      const ef = this.effects[i];
      ef.timer += dt;
      if (ef.timer >= ef.duration) {
        const last = this.effects.length - 1;
        if (i !== last) this.effects[i] = this.effects[last];
        this.effects.pop();
      }
    }

    if (this.overdriveFlashTimer > 0) {
      this.overdriveFlashTimer = Math.max(0, this.overdriveFlashTimer - dt);
    }

    for (let i = this.impactShockwaves.length - 1; i >= 0; i--) {
      const sw = this.impactShockwaves[i];
      sw.life += dt;
      if (sw.life >= sw.maxLife) {
        const last = this.impactShockwaves.length - 1;
        if (i !== last) this.impactShockwaves[i] = this.impactShockwaves[last];
        this.impactShockwaves.pop();
      }
    }
  }

  private spawnImpactShockwave(
    x: number,
    y: number,
    maxRadius: number,
    color: string,
    lineWidth = 3.2,
    maxLife = 0.34
  ) {
    if (this.impactShockwaves.length >= CombatEngine.MAX_IMPACT_SHOCKWAVES) {
      this.impactShockwaves.shift();
    }
    this.impactShockwaves.push({
      x,
      y,
      maxRadius,
      color,
      lineWidth,
      life: 0,
      maxLife,
    });
  }

  /** Выделяет частицу в пределах жёсткого лимита 120 (кольцевая перезапись без спайков GC). */
  private acquireParticleSlot(): ParticleEntity {
    const cap = Math.min(CombatEngine.MAX_PARTICLES, this.frameBudget.getParticleLimit());
    if (this.particles.length >= cap && this.particles.length > 0) {
      const slot = this.particleRingIdx % this.particles.length;
      this.particleRingIdx = (slot + 1) % this.particles.length;
      return this.particles[slot];
    }
    const pt = this.particlePool.acquire();
    this.particles.push(pt);
    return pt;
  }

  private spawnBurst(x: number, y: number, color: string, count: number) {
    const clampedCount = Math.min(8, count);
    const actual = Math.max(1, Math.round(clampedCount * this.frameBudget.getBurstScale()));
    for (let i = 0; i < actual; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 145;
      const pt = this.acquireParticleSlot();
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
    }
  }

  private spawnShards(x: number, y: number, color: string, count: number) {
    const clampedCount = Math.min(8, count);
    const actual = Math.max(1, Math.round(clampedCount * this.frameBudget.getBurstScale()));
    for (let i = 0; i < actual; i++) {
      const dir = (Math.PI * 2 * i) / Math.max(1, actual) + (Math.random() - 0.5) * 0.55;
      const spd = 65 + Math.random() * 135;
      const pt = this.acquireParticleSlot();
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
    }
  }

  private spawnFloatingText(
    x: number,
    y: number,
    text: string,
    color: string,
    scale = 1,
    isImportant = false
  ) {
    if (this.hasTriggeredBossDefeat || this.bossDefeatCinematic) return;
    // При переполнении (> 18 активных надписей) пропускаем мелкие некритовые цифры урона
    if (this.floatingTexts.length > 18 && !isImportant && scale < 1.05) {
      return;
    }
    let ft: FloatingTextEntity;
    if (this.floatingTexts.length >= CombatEngine.MAX_FLOATING_TEXTS) {
      const slot = this.floatingTextRingIdx % this.floatingTexts.length;
      this.floatingTextRingIdx = (slot + 1) % this.floatingTexts.length;
      ft = this.floatingTexts[slot];
    } else {
      ft = this.floatingTextPool.acquire();
      this.floatingTexts.push(ft);
    }
    ft.x = Math.max(40, Math.min(WORLD_W - 40, x));
    ft.y = y;
    ft.vy = -34;
    ft.text = text;
    ft.color = color;
    ft.scale = scale;
    ft.life = 0;
    ft.maxLife = 0.68;
  }

  private triggerShake(intensity: number) {
    if (!isScreenShakeEnabled()) return;
    this.shakeIntensity = Math.max(this.shakeIntensity, Math.min(8.5, intensity));
  }

  /** Мягкая оружейная тряска с глобальным кулдауном 0.25с (исключает дрожание на пулемётах и залпах). */
  private triggerWeaponShake(intensity: number) {
    if (!isScreenShakeEnabled()) return;
    if (this.weaponShakeCooldown > 0) return;
    this.weaponShakeCooldown = 0.25;
    this.shakeIntensity = Math.max(this.shakeIntensity, Math.min(2.2, intensity));
  }

  private syncMusic() {
    if (this.ended) return;
    try {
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
    } catch (err) {
      console.error('[CombatEngine] syncMusic error:', err);
    }
  }

  private emitHud() {
    this.syncMusic();
    const isOdReady = this.overdriveCharge >= 100 && this.overdriveActiveTimer <= 0;
    if (isOdReady && !this.prevOverdriveReady) {
      soundEngine.readyChime();
    }
    this.prevOverdriveReady = isOdReady;
    if (this.currentWaveIdx > this.prevAudioWaveIdx) {
      if (this.prevAudioWaveIdx >= 0) {
        soundEngine.waveStart();
      }
      this.prevAudioWaveIdx = this.currentWaveIdx;
    }
    const activeBoss = this.enemies.find((e) => e.isBoss);
    const isEndless = Boolean(this.mission.isEndless);
    let objCurrent = this.currentWaveIdx + 1;
    let objTarget = this.mission.waves.length;
    let objText = isEndless
      ? activeBoss
        ? `Волна ${this.currentWaveIdx + 1} · Босс`
        : `Волна ${this.currentWaveIdx + 1}`
      : `Волна ${this.currentWaveIdx + 1}/${this.mission.waves.length}`;

    if (this.isBlitzMission) {
      const blitzTotal = Math.max(1, this.blitzTotalEnemies || this.mission.targetCount || 50);
      objCurrent = Math.min(this.blitzDefeatedCount, blitzTotal);
      objTarget = blitzTotal;
      objText = `Блиц: ${objCurrent} / ${objTarget}`;
    } else if (this.mission.objectiveType === 'collect_crystals') {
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
    } else if (this.mission.dailyRift?.primaryId === 'commander_hunt') {
      const activeMiniBoss = this.enemies.find((e) => Boolean(e.miniBoss));
      const mbName = activeMiniBoss?.miniBoss?.config.name;
      objCurrent = this.dailyRiftCommandersKilled;
      objTarget = 3;
      objText =
        this.dailyRiftCommandersKilled >= 3
          ? 'Все 3 командира ликвидированы!'
          : mbName
            ? `Командир ${this.dailyRiftCommandersKilled + 1}/3: ${mbName}`
            : `Командиры: ${this.dailyRiftCommandersKilled}/3 (выход...)`;
    } else if (this.isMiniBossMission()) {
      const warmupTotal = Math.max(1, this.mission.waves.length - 1);
      const activeMiniBoss = this.enemies.find((e) => Boolean(e.miniBoss));
      const mbName = activeMiniBoss?.miniBoss?.config.name || this.mission.miniBoss?.name || 'Мини-босс';
      if (this.miniBossDefeated) {
        objCurrent = 1;
        objTarget = 1;
        objText = `Мини-босс «${mbName}» ликвидирован!`;
      } else if (activeMiniBoss || this.miniBossSpawned) {
        objCurrent = 0;
        objTarget = 1;
        objText = `Цель: Уничтожить «${mbName}»`;
      } else {
        const waveNum = Math.min(warmupTotal, this.currentWaveIdx + 1);
        objCurrent = waveNum;
        objTarget = warmupTotal;
        objText = `Цель: Уничтожить мини-босса • Волны до выхода: ${waveNum}/${warmupTotal}`;
      }
    } else if (this.mission.objectiveType === 'defeat_boss') {
      objCurrent = this.bossDefeatCinematic ? 1 : 0;
      objTarget = 1;
      objText = this.bossDefeatCinematic
        ? 'Угроза ликвидирована'
        : activeBoss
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
                                  : this.sector.modifierType.startsWith('act4_')
                                    ? this.act4SurgeActive || this.specialLane !== null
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
      ((this.sector.modifierType.startsWith('act2_') ||
        this.sector.modifierType.startsWith('act3_') ||
        this.sector.modifierType.startsWith('act4_')) &&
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
      laneCount: this.laneCount,
      laneExpandProgress:
        this.laneExpandTimer > 0
          ? Math.max(0, Math.min(1, 1 - this.laneExpandTimer / this.laneExpandDuration))
          : 1,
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
      bossSlowFireTimer: this.bossSlowFireTimer,
      heroDebuffs: (['stun', 'slow', 'weaken', 'skill_lock', 'aim_glitch'] as const)
        .filter((d) => this.heroDebuffs[d] > 0)
        .map((d) => ({
          type: d,
          label: HERO_DEBUFF_META[d].label,
          remaining: this.heroDebuffs[d],
          duration: HERO_DEBUFF_META[d].duration,
          color: HERO_DEBUFF_META[d].color,
        })),
      jammedSkill: this.jammedSkill ? { ...this.jammedSkill } : null,
      laneSwitchDelay: this.laneSwitchDelayTimer,
      boss: activeBoss
        ? {
            name: activeBoss.bossName || 'Босс',
            hp: Math.max(0, Math.ceil(activeBoss.hp)),
            maxHp: activeBoss.maxHp,
            phase: activeBoss.bossPhase,
            phaseTransition: activeBoss.bossPhaseTransitionTimer > 0,
            overheatTimer: activeBoss.bossOverheatTimer,
            telegraphLane: activeBoss.telegraphLanes[0] ?? null,
            telegraphProgress:
              activeBoss.telegraphLanes.length > 0
                ? Math.min(1, activeBoss.telegraphTimer / activeBoss.telegraphDuration)
                : 0,
            castLabel:
              activeBoss.bossPhaseTransitionTimer > 0
                ? 'ПЕРЕСТРОЙКА ЯДРА'
                : activeBoss.telegraphLanes.length > 0
                  ? activeBoss.bossCastLabel
                  : activeBoss.bossOverheatTimer > 0
                    ? `УЯЗВИМОСТЬ +35% (${activeBoss.bossOverheatTimer.toFixed(1)}с)`
                    : null,
            castProgress:
              activeBoss.bossPhaseTransitionTimer > 0
                ? Math.max(0.02, 1 - activeBoss.bossPhaseTransitionTimer / 1.2)
                : activeBoss.telegraphLanes.length > 0
                  ? Math.min(1, activeBoss.telegraphTimer / activeBoss.telegraphDuration)
                  : activeBoss.bossOverheatTimer > 0
                    ? Math.max(0.02, Math.min(1, activeBoss.bossOverheatTimer / 3.5))
                    : 0,
            castInterruptible: activeBoss.bossCastInterruptible,
            castInterruptRatio: activeBoss.bossCastInterruptible
              ? Math.min(1, activeBoss.bossInterruptDamage / Math.max(1, activeBoss.bossInterruptThreshold))
              : 0,
            invulnerable: activeBoss.bossInvulnerable || activeBoss.bossPhaseTransitionTimer > 0,
            vulnerableLane: activeBoss.bossVulnerableLane,
            warningText: this.bossWarningTimer > 0 ? this.bossWarningText : null,
            warningColor: this.bossWarningColor,
            phaseBannerText: this.bossPhaseBannerTimer > 0 ? this.bossPhaseBannerText : null,
          }
        : null,
      equippedWeaponId: this.weapon.id,
      activeUpgrades: { ...this.upgradeStacks },
      blitz: this.isBlitzMission
        ? (() => {
            const total = Math.max(1, this.blitzTotalEnemies || this.mission.targetCount || 50);
            const defeated = Math.min(total, this.blitzDefeatedCount);
            const ratio = Math.max(defeated, this.blitzSpawnedCount) / total;
            const phase: 1 | 2 | 3 =
              ratio >= BLITZ_BREAKTHROUGH_CONFIG.phase3Ratio
                ? 3
                : ratio >= BLITZ_BREAKTHROUGH_CONFIG.phase2Ratio
                  ? 2
                  : 1;
            return { defeated, total, phase };
          })()
        : null,
      supportHero: this.supportHeroKind
        ? {
            kind: this.supportHeroKind,
            name:
              this.supportHeroKind === 'titan'
                ? 'Титан'
                : this.supportHeroKind === 'valkyrie'
                  ? 'Валькирия'
                  : 'Нова',
            accent:
              this.supportHeroKind === 'titan'
                ? '#F59E0B'
                : this.supportHeroKind === 'valkyrie'
                  ? '#E879F9'
                  : '#34D399',
            cooldown: 0,
            maxCooldown: 0,
            activeTimer: this.supportHeroActiveTimer,
            duration: this.supportHeroDuration,
            ready:
              this.supportHeroCharges > 0 &&
              this.supportHeroActiveTimer <= 0 &&
              this.supportHeroEvacTimer <= 0,
            charges: this.supportHeroCharges,
            maxCharges: this.supportHeroMaxCharges,
            used: this.supportHeroCharges <= 0 && this.supportHeroActiveTimer <= 0,
          }
        : null,
      bossDefeatCinematic: getBossDefeatHudSnapshot(this.bossDefeatCinematic),
      dailyRift: this.mission.dailyRift
        ? (() => {
            const dr = this.mission.dailyRift;
            const state: DailyRiftHudState = {
              primaryId: dr.primaryId,
              tacticalId: dr.tacticalId,
              difficultyTier: dr.difficultyTier,
              overheatRatio:
                dr.primaryId === 'overheat_mode'
                  ? Math.min(1, this.dailyRiftLaneStayTimer / 2.5)
                  : 0,
              overheated: dr.primaryId === 'overheat_mode' && this.dailyRiftOverheated,
              swapBoostTimer:
                dr.primaryId === 'overheat_mode' ? this.dailyRiftSwapBoostTimer : 0,
              adrenalineStacks:
                dr.primaryId === 'adrenaline_sprint' ? this.dailyRiftAdrenalineStacks : 0,
              adrenalineTimer:
                dr.primaryId === 'adrenaline_sprint' ? this.dailyRiftAdrenalineTimer : 0,
              infectedLane:
                dr.tacticalId === 'infected_lane' ? (this.dailyRiftInfectedLanes[0] ?? null) : null,
              infectedLanes:
                dr.tacticalId === 'infected_lane' ? [...this.dailyRiftInfectedLanes] : [],
              infectedWarnTimer:
                dr.tacticalId === 'infected_lane' ? this.dailyRiftInfectedWarnTimer : 0,
              infectedActiveTimer:
                dr.tacticalId === 'infected_lane' ? this.dailyRiftInfectedActiveTimer : 0,
              gravWarnTimer:
                dr.tacticalId === 'gravity_shift_rift' ? this.dailyRiftGravWarnTimer : 0,
              gravDir: this.dailyRiftGravDir,
              commandersDefeated:
                dr.primaryId === 'commander_hunt' ? this.dailyRiftCommandersKilled : 0,
              commandersTotal: dr.primaryId === 'commander_hunt' ? 3 : 0,
              nextCommanderTimer:
                dr.primaryId === 'commander_hunt' ? this.dailyRiftNextCommanderTimer : 0,
              glassCannon: dr.primaryId === 'glass_cannon',
              jamDamageBoostActive:
                dr.tacticalId === 'arsenal_jam' && Boolean(this.jammedSkill),
              chronoGlitchActiveTimer:
                dr.tacticalId === 'chrono_glitch' ? this.dailyRiftChronoActiveTimer : 0,
              stormWarnLane:
                dr.tacticalId === 'stunning_storm' ? this.dailyRiftStormLane : null,
              stormWarnTimer:
                dr.tacticalId === 'stunning_storm' ? this.dailyRiftStormWarnTimer : 0,
              corrosionKillsToHeal:
                dr.primaryId === 'bastion_corrosion'
                  ? Math.max(1, 5 - this.dailyRiftCorrosionKills)
                  : 0,
            };
            return state;
          })()
        : null,
      nextWaveBreather:
        !isEndless &&
        !this.isBaseSiege &&
        this.mission.objectiveType !== 'defeat_boss' &&
        this.currentWaveIdx < this.mission.waves.length - 1 &&
        !this.ended &&
        !this.awaitingUpgrade &&
        this.spawnQueue.length === 0 &&
        this.enemies.length === 0 &&
        this.waveClearDelay > 0 &&
        this.waveClearDelay < REGULAR_WAVE_PACING.interWaveBreatherSec
          ? {
              nextWave: this.currentWaveIdx + 2,
              totalWaves: this.mission.waves.length,
              remainingSec: Math.max(
                0,
                Number(
                  (REGULAR_WAVE_PACING.interWaveBreatherSec - this.waveClearDelay).toFixed(1)
                )
              ),
              totalSec: REGULAR_WAVE_PACING.interWaveBreatherSec,
            }
          : null,
    });
  }

  // ==================== CANVAS RENDERER ====================
  public resize(cssWidth?: number, cssHeight?: number) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const hostRect = (this.canvas.parentElement ?? this.canvas).getBoundingClientRect();
    const width = typeof cssWidth === 'number' && cssWidth > 0 ? cssWidth : hostRect.width;
    const height = typeof cssHeight === 'number' && cssHeight > 0 ? cssHeight : hostRect.height;
    if (width <= 0 || height <= 0) return;

    const targetW = Math.max(1, Math.floor(width * dpr));
    const targetH = Math.max(1, Math.floor(height * dpr));
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
    this.render();
  }

  private updateRegularFieldEvents(dt: number) {
    // Only on normal campaign Levels 1 & 2 (non-boss, non-miniboss, non-special modes)
    const isRegularLevel =
      !this.mission.dailyRift &&
      !this.mission.isEndless &&
      !this.mission.isDeepRaid &&
      !this.mission.isBaseSiege &&
      this.mission.objectiveType !== 'defeat_boss' &&
      !this.isMiniBossMission() &&
      this.mission.numberInSector <= 2;

    if (this.energyCellTimer > 0) {
      this.energyCellTimer = Math.max(0, this.energyCellTimer - dt);
      if (this.energyCellTimer <= 0) this.energyCellLane = null;
    }

    for (let i = this.meteorDrops.length - 1; i >= 0; i--) {
      const m = this.meteorDrops[i];
      m.timer -= dt;
      if (m.timer <= 0) {
        const cx = this.getLaneCenters()[m.lane];
        const meteorDmg = Math.max(25, Math.round(this.getHeroBaseDamage() * this.weapon.damageMult * 2.8));
        for (const e of [...this.enemies]) {
          if (!e.isBoss && e.lane === m.lane && e.y > 40) {
            this.damageEnemy(e, meteorDmg, true, false, false, m.lane);
          }
        }
        this.spawnBurst(cx, 380, '#FB923C', 14);
        soundEngine.enemyExplode(false);
        this.meteorDrops.splice(i, 1);
      }
    }

    if (this.crystalConvoy) {
      const c = this.crystalConvoy;
      c.x += c.vx * dt;
      if (c.hitFlash > 0) c.hitFlash = Math.max(0, c.hitFlash - dt * 5);
      // Check player projectile hits against Crystal Convoy
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const p = this.projectiles[i];
        if (Math.hypot(p.x - c.x, p.y - c.y) < 26) {
          c.hp -= p.damage;
          c.hitFlash = 1;
          this.spawnBurst(c.x, c.y, '#FDE047', 5);
          this.projectiles.splice(i, 1);
          if (c.hp <= 0) {
            this.miniBossBonusCrystals += 10;
            this.overdriveCharge = Math.min(100, this.overdriveCharge + 25);
            soundEngine.crystalShatter();
            this.spawnBurst(c.x, c.y, '#22D3EE', 18);
            this.spawnFloatingText(c.x, c.y - 14, '+10 Алм. · +25% ОД!', '#67E8F9', 1.1);
            this.crystalConvoy = null;
            break;
          }
        }
      }
      if (this.crystalConvoy && (c.x < -36 || c.x > WORLD_W + 36)) {
        this.crystalConvoy = null;
      }
    }

    if (!isRegularLevel || this.enemies.length === 0) return;

    this.fieldEventTimer -= dt;
    if (this.fieldEventTimer <= 0) {
      this.fieldEventTimer = 14 + Math.random() * 4;
      const roll = Math.random();
      if (roll < 0.36 && !this.crystalConvoy) {
        // Event 1: Crystal Convoy flying horizontally across the arena
        const fromLeft = Math.random() < 0.5;
        const convoyHp = Math.max(30, Math.round(this.getHeroBaseDamage() * this.weapon.damageMult * 3.2));
        this.crystalConvoy = {
          x: fromLeft ? -22 : WORLD_W + 22,
          y: 148,
          vx: fromLeft ? 68 : -68,
          hp: convoyHp,
          maxHp: convoyHp,
          hitFlash: 0,
        };
        this.spawnFloatingText(WORLD_W / 2, 118, 'КОНВОЙ С КРИСТАЛЛАМИ!', '#67E8F9', 1.04);
        soundEngine.crystalShatter();
      } else if (roll < 0.72) {
        // Event 2: Energy Cell ×2 on a random lane for 5.5s
        this.energyCellLane = this.randomLane();
        this.energyCellTimer = 5.5;
        const cx = this.getLaneCenters()[this.energyCellLane];
        this.spawnFloatingText(cx, 120, 'ЭНЕРГО-ЯЧЕЙКА +20%', '#FDE047', 1.0);
        soundEngine.crystalShatter();
      } else {
        // Event 3: Meteor Rain on 2 random lanes dealing AoE to enemies
        const lanes = this.getAllLanes();
        const l1 = lanes[Math.floor(Math.random() * lanes.length)];
        const l2 = lanes[(lanes.indexOf(l1) + 1) % lanes.length];
        this.meteorDrops.push(
          { lane: l1, timer: 0.75, maxTimer: 0.75 },
          { lane: l2, timer: 0.95, maxTimer: 0.95 }
        );
        this.spawnFloatingText(WORLD_W / 2, 110, 'МЕТЕОРИТНЫЙ ДОЖДЬ!', '#FDBA74', 1.02);
      }
    }
  }

  private renderActThemeBackdrop(ctx: CanvasRenderingContext2D) {
    const act = Math.max(1, Math.min(10, Math.ceil(this.sector.id / 10)));
    const t = this.elapsedTime;
    const accent = this.sector.palette.accentHex || '#2DD4BF';
    const enemyTint = this.sector.palette.enemyPrimary || '#FB7185';
    ctx.save();

    // Shared subtle deep-space parallax dust (14 lightweight specs, 0 shadowBlur, never competes with bullets)
    ctx.fillStyle = '#E2E8F0';
    for (let s = 0; s < 14; s++) {
      const sx = ((s * 67 + 19) % (WORLD_W - 24)) + 12;
      const sy = ((s * 97 + t * (6 + (s % 3) * 3.5)) % (BASTION_Y - 24)) + 12;
      const sr = s % 4 === 0 ? 1.4 : 0.9;
      ctx.globalAlpha = 0.08 + (s % 3) * 0.04;
      ctx.fillRect(sx, sy, sr, sr);
    }

    ctx.strokeStyle = accent;
    ctx.fillStyle = accent;

    if (act === 1) {
      // Act 1 (Периметр): distant Citadel horizon towers + tactical radar sweep arcs
      ctx.globalAlpha = 0.08;
      ctx.fillStyle = '#020617';
      ctx.beginPath();
      ctx.moveTo(0, 128);
      ctx.lineTo(28, 128);
      ctx.lineTo(36, 98);
      ctx.lineTo(54, 98);
      ctx.lineTo(62, 122);
      ctx.lineTo(104, 122);
      ctx.lineTo(116, 84);
      ctx.lineTo(132, 84);
      ctx.lineTo(142, 126);
      ctx.lineTo(226, 126);
      ctx.lineTo(238, 92);
      ctx.lineTo(256, 92);
      ctx.lineTo(266, 120);
      ctx.lineTo(318, 120);
      ctx.lineTo(328, 96);
      ctx.lineTo(348, 96);
      ctx.lineTo(WORLD_W, 124);
      ctx.lineTo(WORLD_W, 144);
      ctx.lineTo(0, 144);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = accent;
      ctx.globalAlpha = 0.065;
      ctx.lineWidth = 1.1;
      for (let r = 1; r <= 3; r++) {
        ctx.beginPath();
        ctx.arc(WORLD_W / 2, 225, 62 * r, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Slow radar sweep ray
      const sweep = t * 0.42;
      ctx.globalAlpha = 0.09;
      ctx.beginPath();
      ctx.moveTo(WORLD_W / 2, 225);
      ctx.lineTo(WORLD_W / 2 + Math.cos(sweep) * 186, 225 + Math.sin(sweep) * 186);
      ctx.stroke();
    } else if (act === 2) {
      // Act 2 (Внешний Рубеж): drifting faceted crystal spires + orbital debris lines
      ctx.globalAlpha = 0.085;
      ctx.lineWidth = 1.1;
      for (let i = 0; i < 7; i++) {
        const y = ((t * (12 + i * 2.5) + i * 102) % (BASTION_Y + 30)) - 15;
        const x = 32 + ((i * 69) % (WORLD_W - 64));
        const sz = 8 + (i % 3) * 4;
        ctx.beginPath();
        ctx.moveTo(x, y - sz);
        ctx.lineTo(x + sz * 0.58, y);
        ctx.lineTo(x, y + sz);
        ctx.lineTo(x - sz * 0.58, y);
        ctx.closePath();
        ctx.stroke();
        ctx.globalAlpha = 0.04;
        ctx.fill();
        ctx.globalAlpha = 0.085;
      }
      // Subtle diagonal canyon fracture
      ctx.globalAlpha = 0.05;
      ctx.beginPath();
      ctx.moveTo(16, 48);
      ctx.lineTo(140, 185);
      ctx.lineTo(95, 310);
      ctx.stroke();
    } else if (act === 3 || act === 8) {
      // Act 3 (Осада Монолита) & Act 8 (Багровый Шторм): distant Monolith silhouette + rising forge embers
      ctx.save();
      ctx.globalAlpha = 0.09;
      ctx.fillStyle = '#020617';
      ctx.beginPath();
      ctx.moveTo(WORLD_W / 2 - 64, 180);
      ctx.lineTo(WORLD_W / 2 - 42, 42);
      ctx.lineTo(WORLD_W / 2, 18);
      ctx.lineTo(WORLD_W / 2 + 42, 42);
      ctx.lineTo(WORLD_W / 2 + 64, 180);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = enemyTint;
      ctx.globalAlpha = 0.08;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = enemyTint;
      ctx.globalAlpha = 0.11;
      for (let i = 0; i < 12; i++) {
        const y = BASTION_Y - (((t * (16 + i * 2.2) + i * 64) % (BASTION_Y + 10)) - 5);
        const x = 22 + ((i * 41 + Math.sin(t * 0.9 + i) * 16) % (WORLD_W - 44));
        ctx.beginPath();
        ctx.arc(x, y, i % 3 === 0 ? 2.2 : 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (act === 4 || act === 9) {
      // Act 4 (Сердце Разлома) & Act 9 (Хроно-Сингулярность): diagonal Spatial Rift tear + counter-rotating rings
      ctx.save();
      ctx.globalAlpha = 0.075;
      ctx.fillStyle = enemyTint;
      ctx.beginPath();
      ctx.moveTo(WORLD_W * 0.84, 30);
      ctx.lineTo(WORLD_W * 0.62, 165);
      ctx.lineTo(WORLD_W * 0.44, 290);
      ctx.lineTo(WORLD_W * 0.54, 165);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(WORLD_W / 2, 215);
      ctx.rotate(t * (act === 9 ? 0.18 : -0.13));
      ctx.globalAlpha = 0.08;
      ctx.lineWidth = 1.3;
      ctx.setLineDash([12, 10]);
      ctx.beginPath();
      ctx.arc(0, 0, 128, 0, Math.PI * 2);
      ctx.stroke();
      ctx.rotate(-t * 0.32);
      ctx.strokeStyle = enemyTint;
      ctx.setLineDash([6, 12]);
      ctx.beginPath();
      ctx.arc(0, 0, 88, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    } else if (act === 5 || act === 6) {
      // Act 5 (За Пределом) & Act 6 (Орбитальная Кузница): dual astral aurora ribbons + orbital ring arcs
      ctx.globalAlpha = 0.065;
      ctx.lineWidth = 16;
      ctx.beginPath();
      for (let x = 0; x <= WORLD_W; x += 24) {
        const y = 148 + Math.sin(x * 0.018 + t * 0.65) * 24;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      ctx.strokeStyle = enemyTint;
      ctx.globalAlpha = 0.045;
      ctx.lineWidth = 10;
      ctx.beginPath();
      for (let x = 0; x <= WORLD_W; x += 24) {
        const y = 212 + Math.cos(x * 0.02 - t * 0.5) * 18;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    } else {
      // Acts 7 & 10: planetary horizon curvature + twin orbital ellipses & triumph rays
      ctx.save();
      ctx.globalAlpha = 0.075;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(WORLD_W / 2, 430, 310, Math.PI * 1.18, Math.PI * 1.82);
      ctx.stroke();

      ctx.translate(WORLD_W / 2, 196);
      ctx.rotate(-0.26);
      ctx.globalAlpha = 0.075;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 152, 50, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.rotate(0.52);
      ctx.strokeStyle = enemyTint;
      ctx.globalAlpha = 0.055;
      ctx.beginPath();
      ctx.ellipse(0, 0, 118, 36, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  private render() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = (this.canvas.parentElement ?? this.canvas).getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const targetW = Math.max(1, Math.floor(rect.width * dpr));
    const targetH = Math.max(1, Math.floor(rect.height * dpr));
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }

    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.shadowBlur = 0;
    ctx.clearRect(0, 0, targetW, targetH);

    ctx.save();
    try {
      ctx.scale(targetW / WORLD_W, targetH / WORLD_H);
      ctx.translate(this.shakeX, this.shakeY);

    const pal = this.sector.palette;

    // 1. Background gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 0, WORLD_H);
    bgGrad.addColorStop(0, pal.bgTop);
    bgGrad.addColorStop(1, pal.bgBottom);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(-16, -16, WORLD_W + 32, WORLD_H + 32);

    const activeBossForFrame = this.enemies.find((e) => e.isBoss);
    const isBossTelegraphing = Boolean(
      activeBossForFrame &&
        (activeBossForFrame.telegraphLanes.length > 0 ||
          activeBossForFrame.bossFastTelegraphLane !== null)
    );

    this.renderArchitecturalBackdrop(ctx, isBossTelegraphing);
    this.renderActThemeBackdrop(ctx);

    // Active Energy Cell ×2 lane highlight & Meteor Rain warnings (Levels 1–2 field events)
    if (this.energyCellTimer > 0 && this.energyCellLane !== null) {
      const eCenters = this.getLaneCenters();
      const eLaneW = this.getLaneWidth();
      const ex = eCenters[this.energyCellLane] - eLaneW / 2;
      const pulse = 0.1 + Math.sin(this.elapsedTime * 10) * 0.04;
      ctx.save();
      ctx.fillStyle = `rgba(250, 204, 21, ${pulse})`;
      ctx.fillRect(ex, 10, eLaneW, BASTION_Y - 14);
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(ex + 1, 12, eLaneW - 2, BASTION_Y - 18);
      ctx.font = '800 9px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FEF08A';
      ctx.fillText('×2 ЯЧЕЙКА', eCenters[this.energyCellLane], 38);
      ctx.restore();
    }
    // Golden Crystal Convoy flying horizontally across the arena
    if (this.crystalConvoy) {
      const c = this.crystalConvoy;
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.fillStyle = 'rgba(34, 211, 238, 0.22)';
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = c.hitFlash > 0.2 ? '#FFFFFF' : '#FACC15';
      ctx.strokeStyle = '#22D3EE';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(18, 0);
      ctx.lineTo(0, 14);
      ctx.lineTo(-18, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      const hpPct = Math.max(0, c.hp / Math.max(1, c.maxHp));
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.fillRect(-18, -22, 36, 4);
      ctx.fillStyle = '#22D3EE';
      ctx.fillRect(-18, -22, 36 * hpPct, 4);
      ctx.restore();
    }

    for (const md of this.meteorDrops) {
      const mCenters = this.getLaneCenters();
      const mx = mCenters[md.lane];
      const ratio = 1 - Math.max(0, md.timer / md.maxTimer);
      const my = 40 + ratio * 380;
      ctx.save();
      ctx.fillStyle = 'rgba(249, 115, 22, 0.25)';
      ctx.beginPath();
      ctx.arc(mx, my, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FDBA74';
      ctx.beginPath();
      ctx.arc(mx, my, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. Dynamic tactical lanes (3 or 4 lanes)
    const centers = this.getLaneCenters();
    const laneW = this.getLaneWidth();
    const allLanes = this.getAllLanes();
    const activeAccent = this.overdriveActiveTimer > 0 ? '#FDE047' : pal.allyPrimary;
    const THREAT_ZONE_Y = 455; // Lower third of the arena (approaching Bastion)

    for (const laneIdx of allLanes) {
      const cx = centers[laneIdx];
      const left = cx - laneW / 2;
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
      ctx.fillRect(left, 8, laneW, BASTION_Y - 12);

      // Soft vertical luminance gradient inside the active lane
      if (isActive) {
        const activeLaneGrad = ctx.createLinearGradient(0, BASTION_Y - 4, 0, 8);
        activeLaneGrad.addColorStop(0, activeAccent);
        activeLaneGrad.addColorStop(0.35, activeAccent);
        activeLaneGrad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.save();
        ctx.globalAlpha = this.overdriveActiveTimer > 0 ? 0.16 : 0.11;
        ctx.fillStyle = activeLaneGrad;
        ctx.fillRect(left, 8, laneW, BASTION_Y - 12);
        ctx.restore();
      }

      if (isOverheat) {
        const pulse = 0.16 + Math.sin(this.elapsedTime * 5) * 0.06;
        const heatGrad = ctx.createLinearGradient(0, 8, 0, BASTION_Y);
        heatGrad.addColorStop(0, `rgba(239, 68, 68, ${pulse * 1.4})`);
        heatGrad.addColorStop(1, `rgba(251, 146, 60, ${pulse * 0.7})`);
        ctx.fillStyle = heatGrad;
        ctx.fillRect(left, 8, laneW, BASTION_Y - 12);
        ctx.strokeStyle = 'rgba(248, 113, 113, 0.65)';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(left + 0.75, 8.75, laneW - 1.5, BASTION_Y - 13.5);
        this.renderLaneModifierBadge(ctx, cx, 32, 'overheat');
      } else if (isCryo) {
        const pulse = 0.14 + Math.sin(this.elapsedTime * 4) * 0.05;
        const cryoGrad = ctx.createLinearGradient(0, 8, 0, BASTION_Y);
        cryoGrad.addColorStop(0, `rgba(56, 189, 248, ${pulse * 1.5})`);
        cryoGrad.addColorStop(1, `rgba(186, 230, 253, ${pulse * 0.7})`);
        ctx.fillStyle = cryoGrad;
        ctx.fillRect(left, 8, laneW, BASTION_Y - 12);
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.7)';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(left + 0.75, 8.75, laneW - 1.5, BASTION_Y - 13.5);
        this.renderLaneModifierBadge(ctx, cx, 32, 'cryo_storm');
      } else if (isLavaWarn) {
        const pulse = 0.2 + Math.sin(this.elapsedTime * 9) * 0.1;
        const lavaGrad = ctx.createLinearGradient(0, 8, 0, BASTION_Y);
        lavaGrad.addColorStop(0, `rgba(249, 115, 22, ${pulse * 1.3})`);
        lavaGrad.addColorStop(1, `rgba(234, 88, 12, ${pulse * 0.75})`);
        ctx.fillStyle = lavaGrad;
        ctx.fillRect(left, 8, laneW, BASTION_Y - 12);
        ctx.strokeStyle = 'rgba(251, 146, 60, 0.8)';
        ctx.lineWidth = 1.8;
        ctx.strokeRect(left + 0.9, 8.9, laneW - 1.8, BASTION_Y - 13.8);
      } else if (isPolarity) {
        const pulse = 0.13 + Math.sin(this.elapsedTime * 5) * 0.05;
        ctx.fillStyle = `rgba(192, 132, 252, ${pulse})`;
        ctx.fillRect(left, 8, laneW, BASTION_Y - 12);
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.65)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(left + 0.75, 8.75, laneW - 1.5, BASTION_Y - 13.5);
      } else if (isConveyor) {
        ctx.fillStyle = 'rgba(245, 158, 11, 0.1)';
        ctx.fillRect(left, 8, laneW, BASTION_Y - 12);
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
        ctx.strokeRect(left + 0.5, 8.5, laneW - 1, BASTION_Y - 13);
      }

      // Subtle cyan flash during 1.5s 4-lane expansion animation
      if (this.laneExpandTimer > 0) {
        const flashAlpha = (this.laneExpandTimer / this.laneExpandDuration) * (laneIdx === 3 ? 0.34 : 0.14);
        ctx.save();
        ctx.fillStyle = `rgba(34, 211, 238, ${flashAlpha.toFixed(3)})`;
        ctx.fillRect(left, 8, laneW, BASTION_Y - 12);
        ctx.strokeStyle = `rgba(103, 232, 249, ${(flashAlpha * 1.9).toFixed(3)})`;
        ctx.lineWidth = laneIdx === 3 ? 2 : 1.2;
        ctx.strokeRect(left + 1, 9, laneW - 2, BASTION_Y - 14);
        ctx.restore();
      }

      // Чёткие светящиеся рамки активной линии (слоями globalAlpha без shadowBlur)
      if (isActive) {
        ctx.save();
        ctx.strokeStyle = activeAccent;
        ctx.globalAlpha = this.overdriveActiveTimer > 0 ? 0.24 : 0.18;
        ctx.lineWidth = 4.6;
        ctx.strokeRect(left + 0.9, 8.9, laneW - 1.8, BASTION_Y - 13.8);

        ctx.globalAlpha = this.overdriveActiveTimer > 0 ? 0.85 : 0.72;
        ctx.lineWidth = 1.8;
        ctx.strokeRect(left + 0.9, 8.9, laneW - 1.8, BASTION_Y - 13.8);

        // Боковые направляющие в нижней части активной линии (без покадрового градиента)
        ctx.strokeStyle = activeAccent;
        ctx.lineWidth = 2.4;
        ctx.globalAlpha = 0.52;
        ctx.beginPath();
        ctx.moveTo(left + 1.2, BASTION_Y - 5);
        ctx.lineTo(left + 1.2, 240);
        ctx.moveTo(left + laneW - 1.2, BASTION_Y - 5);
        ctx.lineTo(left + laneW - 1.2, 240);
        ctx.stroke();

        // Нижняя полоса стыковки активной линии
        ctx.fillStyle = activeAccent;
        ctx.globalAlpha = 0.78;
        ctx.fillRect(left + 12, BASTION_Y - 6.5, laneW - 24, 2.5);
        ctx.restore();
      }

      // Индикатор угрозы на неактивных линиях при приближении врагов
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
          // Мягкая красная подсветка снизу линии (2 слоя без shadowBlur и градиента)
          ctx.fillStyle = '#F43F5E';
          ctx.globalAlpha = bottomAlpha * 0.42;
          ctx.fillRect(left + 1, BASTION_Y - 76, laneW - 2, 72);
          ctx.globalAlpha = bottomAlpha * 0.18;
          ctx.fillRect(left + 1, BASTION_Y - 128, laneW - 2, 52);

          // Пульсирующая красная окантовка (внешний ореол + чёткая линия без shadowBlur)
          const rimAlpha = 0.55 + pulse * 0.42;
          ctx.strokeStyle = '#F43F5E';
          ctx.globalAlpha = rimAlpha * 0.3;
          ctx.lineWidth = 5.4;
          ctx.beginPath();
          ctx.moveTo(left + 1.5, BASTION_Y - 34);
          ctx.lineTo(left + 1.5, BASTION_Y - 5);
          ctx.lineTo(left + laneW - 1.5, BASTION_Y - 5);
          ctx.lineTo(left + laneW - 1.5, BASTION_Y - 34);
          ctx.stroke();

          ctx.strokeStyle = '#FB7185';
          ctx.globalAlpha = rimAlpha;
          ctx.lineWidth = 2.4;
          ctx.stroke();

          // Предупреждающий шеврон у нижнего края
          ctx.strokeStyle = '#FECDD3';
          ctx.globalAlpha = 0.55 + pulse * 0.4;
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

      // Daily Rift «Заражённая линия» visual overlay (NO shadowBlur)
      if (
        this.mission.dailyRift?.tacticalId === 'infected_lane' &&
        this.dailyRiftInfectedLanes.includes(laneIdx) &&
        (this.dailyRiftInfectedWarnTimer > 0 || this.dailyRiftInfectedActiveTimer > 0)
      ) {
        const isWarn = this.dailyRiftInfectedWarnTimer > 0;
        const pulse = 0.5 + 0.5 * Math.sin(this.elapsedTime * (isWarn ? 16 : 6));
        ctx.save();
        ctx.fillStyle = isWarn
          ? `rgba(163, 230, 53, ${(0.08 + pulse * 0.1).toFixed(3)})`
          : `rgba(132, 204, 22, ${(0.16 + pulse * 0.08).toFixed(3)})`;
        ctx.fillRect(left + 1, 8, laneW - 2, BASTION_Y - 12);
        ctx.strokeStyle = isWarn
          ? `rgba(217, 249, 157, ${(0.55 + pulse * 0.35).toFixed(3)})`
          : `rgba(163, 230, 53, ${(0.72 + pulse * 0.25).toFixed(3)})`;
        ctx.lineWidth = isWarn ? 1.8 : 2.2;
        if (isWarn) ctx.setLineDash([8, 6]);
        ctx.strokeRect(left + 1.5, 9, laneW - 3, BASTION_Y - 14);
        ctx.setLineDash([]);
        ctx.font = '800 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = isWarn ? '#ECFCCB' : '#D9F99D';
        ctx.fillText(isWarn ? 'ЗАРАЖЕНИЕ' : 'ЗАРАЖЕНИЕ −35%', cx, 42);
        ctx.restore();
      }

      // Daily Rift «Оглушающий шторм» EMP lightning telegraph overlay (ZERO shadowBlur)
      if (
        this.mission.dailyRift?.tacticalId === 'stunning_storm' &&
        this.dailyRiftStormLane === laneIdx &&
        this.dailyRiftStormWarnTimer > 0
      ) {
        const pulse = 0.5 + 0.5 * Math.sin(this.elapsedTime * 22);
        ctx.save();
        ctx.fillStyle = `rgba(56, 189, 248, ${(0.1 + pulse * 0.14).toFixed(3)})`;
        ctx.fillRect(left + 1, 8, laneW - 2, BASTION_Y - 12);
        ctx.strokeStyle = `rgba(125, 211, 252, ${(0.65 + pulse * 0.35).toFixed(3)})`;
        ctx.lineWidth = 2.2;
        ctx.setLineDash([7, 5]);
        ctx.strokeRect(left + 1.5, 9, laneW - 3, BASTION_Y - 14);
        ctx.setLineDash([]);
        ctx.font = '800 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#E0F2FE';
        ctx.fillText('ЭМИ-МОЛНИЯ', cx, 42);
        ctx.restore();
      }

      // Extended tactical lane chevrons down the longer track (softly dimmed during boss telegraphs)
      ctx.save();
      ctx.strokeStyle = isActive ? activeAccent : pal.gridLine;
      ctx.globalAlpha = (isActive ? 0.16 : 1) * (isBossTelegraphing ? 0.35 : 1);
      ctx.lineWidth = 1;
      const chevHalf = this.laneCount === 4 ? 14 : 18;
      for (let y = 58; y < BASTION_Y - 56; y += 72) {
        ctx.beginPath();
        ctx.moveTo(cx - chevHalf, y);
        ctx.lineTo(cx, y + 10);
        ctx.lineTo(cx + chevHalf, y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Daily Rift «Гравитационный сдвиг»: subtle lane-border pulse only (no big arrows or center box obscuring enemies)
    if (
      this.mission.dailyRift?.tacticalId === 'gravity_shift_rift' &&
      this.dailyRiftGravWarnTimer > 0
    ) {
      const pulse = 0.5 + 0.5 * Math.sin(this.elapsedTime * 18);
      ctx.save();
      ctx.strokeStyle = `rgba(192, 132, 252, ${(0.12 + pulse * 0.14).toFixed(3)})`;
      ctx.lineWidth = 1.5;
      const laneW = WORLD_W / this.laneCount;
      for (let i = 1; i < this.laneCount; i++) {
        const lx = i * laneW;
        ctx.beginPath();
        ctx.moveTo(lx, 24);
        ctx.lineTo(lx, HERO_Y - 18);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Active lane dashed targeting sightline from Hero up to nearest target (dimmed if no target)
    const sightX = centers[this.activeLane];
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

    // 3. Boss lane states (Cryo freeze, Vulnerable gold marker, Telegraphs, Burning hazard zones)
    for (const hz of this.bossHazardZones) {
      const cx = centers[hz.lane];
      const left = cx - laneW / 2;
      const fade = Math.min(1, hz.timer / 0.8);
      const pulse = 0.55 + Math.sin(this.elapsedTime * 12 + hz.lane) * 0.25;
      ctx.save();
      const fireGrad = ctx.createLinearGradient(0, HERO_Y - 58, 0, BASTION_Y - 4);
      fireGrad.addColorStop(0, 'rgba(249, 115, 22, 0)');
      fireGrad.addColorStop(0.35, `rgba(249, 115, 22, ${(0.24 * fade * pulse).toFixed(2)})`);
      fireGrad.addColorStop(1, `rgba(239, 68, 68, ${(0.45 * fade).toFixed(2)})`);
      ctx.fillStyle = fireGrad;
      ctx.fillRect(left + 2, HERO_Y - 58, laneW - 4, BASTION_Y - HERO_Y + 54);
      ctx.strokeStyle = `rgba(251, 146, 60, ${(0.85 * fade).toFixed(2)})`;
      ctx.lineWidth = 1.8;
      ctx.strokeRect(left + 2, HERO_Y - 42, laneW - 4, BASTION_Y - HERO_Y + 38);
      ctx.font = '700 8.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = `rgba(254, 215, 170, ${(0.9 * fade).toFixed(2)})`;
      ctx.fillText('ЗОНА ОГНЯ', cx, HERO_Y - 46);
      ctx.restore();
    }

    const activeBoss = this.enemies.find((e) => e.isBoss);
    if (activeBoss) {
      if (activeBoss.bossCryoLane !== null && activeBoss.bossCryoLane < this.laneCount) {
        const left = centers[activeBoss.bossCryoLane] - laneW / 2;
        const cryoGrad = ctx.createLinearGradient(0, 12, 0, BASTION_Y - 12);
        cryoGrad.addColorStop(0, 'rgba(56, 189, 248, 0.28)');
        cryoGrad.addColorStop(0.55, 'rgba(125, 211, 252, 0.12)');
        cryoGrad.addColorStop(1, 'rgba(56, 189, 248, 0.04)');
        ctx.fillStyle = cryoGrad;
        ctx.fillRect(left + 1, 10, laneW - 2, BASTION_Y - 14);
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.65)';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(left + 1.5, 10.5, laneW - 3, BASTION_Y - 15);
      }

      if (activeBoss.bossVulnerableLane !== null && activeBoss.bossVulnerableLane < this.laneCount) {
        const vx = centers[activeBoss.bossVulnerableLane];
        const vLeft = vx - laneW / 2;
        const pulse = 0.5 + 0.5 * Math.sin(this.elapsedTime * 7);
        const goldGrad = ctx.createLinearGradient(0, 12, 0, 260);
        goldGrad.addColorStop(0, `rgba(253, 224, 71, ${(0.28 + pulse * 0.14).toFixed(2)})`);
        goldGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = goldGrad;
        ctx.fillRect(vLeft + 2, 10, laneW - 4, 250);
      }

      if (activeBoss.telegraphLanes.length > 0) {
        const progress = Math.min(1, activeBoss.telegraphTimer / activeBoss.telegraphDuration);
        const atkKind = activeBoss.bossActiveAttackKind;
        const shortTag =
          atkKind === 'beam'
            ? 'ЛУЧ'
            : atkKind === 'fan_sweep'
              ? 'ЗАЛП'
              : atkKind === 'plasma_barrage'
                ? 'ОБСТРЕЛ'
                : atkKind === 'energy_waves'
                  ? 'ВОЛНА'
                  : atkKind === 'tracking_triple_shot'
                    ? 'ОЧЕРЕДЬ'
                    : atkKind === 'cross_beams'
                      ? 'X-ЛУЧ'
                      : atkKind === 'cluster_barrage'
                        ? 'ШТОРМ'
                        : atkKind === 'homing_torpedoes'
                          ? 'ТОРПЕДЫ'
                          : atkKind === 'sweeping_arc'
                            ? 'ДУГА'
                            : 'УДАР';
        const badgeW = Math.min(68, laneW - 8);
        for (const l of activeBoss.telegraphLanes) {
          if (l >= this.laneCount) continue;
          const cx = centers[l];
          const left = cx - laneW / 2;
          ctx.save();
          const isElectric = atkKind === 'sweeping_arc';
          ctx.fillStyle = isElectric
            ? `rgba(56, 189, 248, ${(0.12 + progress * 0.22).toFixed(2)})`
            : `rgba(239, 68, 68, ${(0.14 + progress * 0.24).toFixed(2)})`;
          ctx.fillRect(left, 10, laneW, BASTION_Y - 14);

          const fillH = (BASTION_Y - 14) * progress;
          ctx.fillStyle = isElectric ? 'rgba(34, 211, 238, 0.22)' : 'rgba(249, 115, 22, 0.24)';
          ctx.fillRect(left, 10, laneW, fillH);

          // Bright leading progress bar descending down the lane
          ctx.fillStyle = isElectric
            ? progress > 0.72
              ? '#E0F2FE'
              : '#38BDF8'
            : progress > 0.72
              ? '#FEF08A'
              : '#FB7185';
          ctx.fillRect(left + 2, 10 + fillH - 2, laneW - 4, 3.5);

          ctx.strokeStyle = isElectric
            ? '#38BDF8'
            : progress > 0.72
              ? '#F97316'
              : '#EF4444';
          ctx.lineWidth = 2.2;
          ctx.strokeRect(left + 1, 11, laneW - 2, BASTION_Y - 16);

          // Top warning '!' badge
          ctx.fillStyle = isElectric ? 'rgba(8, 47, 73, 0.92)' : 'rgba(127, 29, 29, 0.9)';
          ctx.fillRect(cx - badgeW / 2, 20, badgeW, 18);
          ctx.strokeStyle = isElectric ? '#7DD3FC' : '#FCA5A5';
          ctx.lineWidth = 1.2;
          ctx.strokeRect(cx - badgeW / 2, 20, badgeW, 18);
          ctx.font = '800 8.5px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#FEF2F2';
          ctx.fillText(`! ${shortTag} !`, cx, 32);

          // Shrinking crimson/orange target reticle for Plasma Barrage & Cluster Barrage
          if (atkKind === 'plasma_barrage' || atkKind === 'cluster_barrage') {
            const retR = (this.laneCount === 4 ? 28 : 34) - progress * (this.laneCount === 4 ? 16 : 20);
            ctx.strokeStyle = progress > 0.7 ? '#FDE047' : '#FB923C';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.arc(cx, HERO_Y - 10, Math.max(8, retR), 0, Math.PI * 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(cx - retR - 5, HERO_Y - 10);
            ctx.lineTo(cx + retR + 5, HERO_Y - 10);
            ctx.moveTo(cx, HERO_Y - 10 - retR - 5);
            ctx.lineTo(cx, HERO_Y - 10 + retR + 5);
            ctx.stroke();
          }

          // Diagonal converging X-laser sightline from Boss to target lane
          if (atkKind === 'cross_beams') {
            ctx.strokeStyle = progress > 0.7 ? '#FEF08A' : '#F43F5E';
            ctx.globalAlpha = 0.35 + progress * 0.55;
            ctx.lineWidth = 2 + progress * 2.5;
            ctx.setLineDash([8, 5]);
            ctx.beginPath();
            ctx.moveTo(activeBoss.x, activeBoss.y + 20);
            ctx.lineTo(cx, BASTION_Y - 8);
            ctx.stroke();
            ctx.setLineDash([]);
          }

          // Homing Torpedo dual lock brackets
          if (atkKind === 'homing_torpedoes') {
            const br = 20 - progress * 8;
            ctx.strokeStyle = '#F97316';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(cx - br, activeBoss.y + 42);
            ctx.lineTo(cx, activeBoss.y + 56);
            ctx.lineTo(cx + br, activeBoss.y + 42);
            ctx.stroke();
          }
          ctx.restore();
        }

        // Horizontal electric wave guide connecting targeted consecutive lanes
        if (atkKind === 'sweeping_arc' && activeBoss.telegraphLanes.length >= 2) {
          const sorted = [...activeBoss.telegraphLanes].sort((a, b) => a - b);
          const x1 = centers[sorted[0]] - laneW * 0.38;
          const x2 = centers[sorted[sorted.length - 1]] + laneW * 0.38;
          ctx.save();
          ctx.strokeStyle = progress > 0.72 ? '#E0F2FE' : '#38BDF8';
          ctx.globalAlpha = 0.55 + progress * 0.4;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          const segs = 10;
          for (let s = 0; s <= segs; s++) {
            const px = x1 + ((x2 - x1) * s) / segs;
            const py = HERO_Y - 12 + (s % 2 === 0 ? -5 : 5) * Math.sin(this.elapsedTime * 28 + s);
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
          ctx.restore();
        }

        // Soft emerald/turquoise safe-lane arrow hints at bottom of non-targeted lanes (ZERO shadowBlur)
        const heroInDanger = activeBoss.telegraphLanes.includes(this.activeLane);
        const safePulse = 0.55 + 0.45 * Math.sin(this.elapsedTime * (heroInDanger ? 12 : 7));
        for (const safeLane of allLanes) {
          if (activeBoss.telegraphLanes.includes(safeLane)) continue;
          const sx = centers[safeLane];
          const sLeft = sx - laneW / 2;
          ctx.save();
          const safeGrad = ctx.createLinearGradient(0, BASTION_Y - 4, 0, HERO_Y - 64);
          safeGrad.addColorStop(0, `rgba(45, 212, 191, ${(0.22 + safePulse * 0.14).toFixed(3)})`);
          safeGrad.addColorStop(1, 'rgba(45, 212, 191, 0)');
          ctx.fillStyle = safeGrad;
          ctx.fillRect(sLeft + 2, HERO_Y - 64, laneW - 4, BASTION_Y - HERO_Y + 60);

          ctx.strokeStyle = `rgba(52, 211, 153, ${(0.48 + safePulse * 0.35).toFixed(3)})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(sLeft + 4, BASTION_Y - 26);
          ctx.lineTo(sLeft + 4, BASTION_Y - 6);
          ctx.lineTo(sLeft + laneW - 4, BASTION_Y - 6);
          ctx.lineTo(sLeft + laneW - 4, BASTION_Y - 26);
          ctx.stroke();

          // Soft pulsing emerald/turquoise double chevron arrow hint near Hero Y (translucent halo, zero shadowBlur)
          const bounce = Math.sin(this.elapsedTime * 10) * 3;
          const ay = HERO_Y - 30 + bounce;
          ctx.strokeStyle = `rgba(45, 212, 191, ${(0.28 + safePulse * 0.18).toFixed(3)})`;
          ctx.lineWidth = 5.5;
          for (let k = 0; k < 2; k++) {
            const ky = ay + k * 7;
            ctx.beginPath();
            ctx.moveTo(sx - 10, ky - 4);
            ctx.lineTo(sx, ky + 3);
            ctx.lineTo(sx + 10, ky - 4);
            ctx.stroke();
          }
          ctx.strokeStyle = `rgba(94, 234, 212, ${(0.7 + safePulse * 0.28).toFixed(3)})`;
          ctx.lineWidth = 2.2;
          for (let k = 0; k < 2; k++) {
            const ky = ay + k * 7;
            ctx.beginPath();
            ctx.moveTo(sx - 10, ky - 4);
            ctx.lineTo(sx, ky + 3);
            ctx.lineTo(sx + 10, ky - 4);
            ctx.stroke();
          }

          if (heroInDanger) {
            ctx.font = '700 10.5px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillStyle = `rgba(167, 243, 208, ${(0.78 + safePulse * 0.22).toFixed(3)})`;
            ctx.fillText('СЮДА', sx, HERO_Y - 40);
          }
          ctx.restore();
        }
      }

      // Gravity Push ability telegraph ring around Hero (0.7s warning, zero shadowBlur)
      const activeBo = activeBoss.bossOverhaul;
      if (activeBo && activeBo.gravWarnTimer > 0) {
        const gp = 1 - activeBo.gravWarnTimer / Math.max(0.1, activeBo.gravWarnMax);
        const r = 44 - gp * 20;
        const dir = activeBo.gravPushDir;
        ctx.save();
        ctx.strokeStyle = '#C084FC';
        ctx.globalAlpha = 0.26 + gp * 0.2;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(this.heroX, HERO_Y, r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = '#E9D5FF';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(this.heroX, HERO_Y, r, this.elapsedTime * 6, this.elapsedTime * 6 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Directional push arrow showing sideways impulse
        const ax = this.heroX + dir * (24 + gp * 10);
        ctx.strokeStyle = '#F5D0FE';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(ax - dir * 8, HERO_Y - 7);
        ctx.lineTo(ax, HERO_Y);
        ctx.lineTo(ax - dir * 8, HERO_Y + 7);
        ctx.stroke();
        ctx.restore();
      }

      // Boss fast debuff attack converging colored diamond reticle (ZERO shadowBlur)
      if (
        activeBoss.bossFastTelegraphLane !== null &&
        activeBoss.bossFastTelegraphLane < this.laneCount &&
        activeBoss.bossFastDebuff
      ) {
        const progress = Math.min(
          1,
          activeBoss.bossFastTelegraphTimer / Math.max(0.1, activeBoss.bossFastTelegraphDuration)
        );
        const meta = HERO_DEBUFF_META[activeBoss.bossFastDebuff];
        const tx = centers[activeBoss.bossFastTelegraphLane];
        const ty = HERO_Y - 2;
        const rOuter =
          (this.laneCount === 4 ? 34 : 42) - progress * (this.laneCount === 4 ? 22 : 28);
        const rInner = Math.max(5, rOuter * 0.52);

        ctx.save();
        // Thin lock-on laser sightline from Boss down to Hero target lane
        ctx.strokeStyle = meta.color;
        ctx.globalAlpha = 0.25 + progress * 0.5;
        ctx.lineWidth = 1.4 + progress * 1.1;
        ctx.setLineDash([6, 5]);
        ctx.lineDashOffset = -this.elapsedTime * 110;
        ctx.beginPath();
        ctx.moveTo(activeBoss.x, activeBoss.y + 24);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.setLineDash([]);

        // Subtle lane highlight floor glow
        ctx.globalAlpha = 0.08 + progress * 0.14;
        ctx.fillStyle = meta.color;
        ctx.fillRect(tx - laneW / 2 + 4, ty - 46, laneW - 8, 66);

        // Soft translucent outer glow diamond (zero shadowBlur)
        ctx.globalAlpha = 0.34;
        ctx.strokeStyle = meta.color;
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(tx, ty - rOuter);
        ctx.lineTo(tx + rOuter, ty);
        ctx.lineTo(tx, ty + rOuter);
        ctx.lineTo(tx - rOuter, ty);
        ctx.closePath();
        ctx.stroke();

        // Converging bright colored diamond reticle
        ctx.globalAlpha = 0.94;
        ctx.strokeStyle = progress > 0.72 ? '#FFFFFF' : meta.color;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(tx, ty - rOuter);
        ctx.lineTo(tx + rOuter, ty);
        ctx.lineTo(tx, ty + rOuter);
        ctx.lineTo(tx - rOuter, ty);
        ctx.closePath();
        ctx.stroke();

        // Inner converging diamond
        ctx.strokeStyle = meta.color;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(tx, ty - rInner);
        ctx.lineTo(tx + rInner, ty);
        ctx.lineTo(tx, ty + rInner);
        ctx.lineTo(tx - rInner, ty);
        ctx.closePath();
        ctx.stroke();

        // Crisp center target pip
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(tx, ty, 2.5 + progress * 1.8, 0, Math.PI * 2);
        ctx.fill();

        // Compact tag pill above reticle
        const pillW = Math.min(68, laneW - 8);
        ctx.fillStyle = 'rgba(2, 6, 23, 0.88)';
        ctx.fillRect(tx - pillW / 2, ty - rOuter - 20, pillW, 14);
        ctx.strokeStyle = meta.color;
        ctx.lineWidth = 1.1;
        ctx.strokeRect(tx - pillW / 2, ty - rOuter - 20, pillW, 14);
        ctx.font = '800 8.5px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = meta.color;
        ctx.fillText(`◆ ${meta.shortTag}`, tx, ty - rOuter - 10);
        ctx.restore();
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

    // Overdrive golden energy vignette + activation edge flash (0 ctx.shadowBlur)
    if (this.overdriveActiveTimer > 0 || this.overdriveFlashTimer > 0) {
      const pulse = 0.5 + 0.5 * Math.sin(this.elapsedTime * 10);
      const flashBoost = this.overdriveFlashTimer > 0 ? (this.overdriveFlashTimer / 0.45) * 0.42 : 0;
      const edgeAlpha = (this.overdriveActiveTimer > 0 ? 0.22 + pulse * 0.1 : 0) + flashBoost;
      const edgeSize = 38 + flashBoost * 42;
      ctx.save();
      const topG = ctx.createLinearGradient(0, 0, 0, edgeSize);
      topG.addColorStop(0, `rgba(250, 204, 21, ${edgeAlpha.toFixed(3)})`);
      topG.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = topG;
      ctx.fillRect(0, 0, WORLD_W, edgeSize);

      const botG = ctx.createLinearGradient(0, WORLD_H, 0, WORLD_H - edgeSize);
      botG.addColorStop(0, `rgba(245, 158, 11, ${edgeAlpha.toFixed(3)})`);
      botG.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = botG;
      ctx.fillRect(0, WORLD_H - edgeSize, WORLD_W, edgeSize);

      const leftG = ctx.createLinearGradient(0, 0, edgeSize * 0.85, 0);
      leftG.addColorStop(0, `rgba(250, 204, 21, ${(edgeAlpha * 0.85).toFixed(3)})`);
      leftG.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = leftG;
      ctx.fillRect(0, 0, edgeSize * 0.85, WORLD_H);

      const rightG = ctx.createLinearGradient(WORLD_W, 0, WORLD_W - edgeSize * 0.85, 0);
      rightG.addColorStop(0, `rgba(250, 204, 21, ${(edgeAlpha * 0.85).toFixed(3)})`);
      rightG.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = rightG;
      ctx.fillRect(WORLD_W - edgeSize * 0.85, 0, edgeSize * 0.85, WORLD_H);

      ctx.strokeStyle = `rgba(254, 240, 138, ${Math.min(0.85, edgeAlpha + 0.25).toFixed(3)})`;
      ctx.lineWidth = 3;
      ctx.strokeRect(1.5, 1.5, WORLD_W - 3, WORLD_H - 3);
      ctx.restore();
    }

    // 4b. Кислотные / огненные зоны (1 на линию) и мини-сингулярности (offscreen-спрайт, 0 shadowBlur)
    for (let i = 0; i < this.acidPools.length; i++) {
      const pool = this.acidPools[i];
      const alpha = Math.min(1, pool.timer * 1.1) * 0.42;
      ctx.save();
      ctx.fillStyle = pool.isBurn ? '#F97316' : '#84CC16';
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.ellipse(pool.x, pool.y, pool.radius, pool.radius * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = pool.isBurn ? '#FDE047' : '#BEF264';
      ctx.globalAlpha = Math.min(0.85, alpha * 1.45);
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    }

    if (this.miniSingularities.length > 0) {
      const vortexSprite = getSingularityVortexSprite();
      for (let i = 0; i < this.miniSingularities.length; i++) {
        const v = this.miniSingularities[i];
        const fade = Math.min(1, v.timer / 0.16);
        const pulseScale = 1 + v.pulse * 0.18;
        const drawSize = v.radius * 1.55 * pulseScale;
        ctx.save();
        ctx.translate(v.x, v.y);
        ctx.rotate(v.angle);
        ctx.globalAlpha = 0.92 * fade;
        if (vortexSprite) {
          ctx.drawImage(vortexSprite, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
        }
        if (v.pulse > 0.05) {
          ctx.strokeStyle = '#E879F9';
          ctx.globalAlpha = v.pulse * 0.55 * fade;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, drawSize * 0.44, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    if (this.magneticTrapTimer > 0) {
      ctx.save();
      const pulse = 0.55 + Math.sin(this.elapsedTime * 6) * 0.2;
      ctx.strokeStyle = `rgba(56, 189, 248, ${pulse.toFixed(2)})`;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(WORLD_W / 2, 290, 128, this.elapsedTime * 2, this.elapsedTime * 2 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 5. Interactive Field Objects
    for (const fo of this.fieldObjects) {
      this.renderFieldObject(ctx, fo);
    }

    // 6. Auto-Turrets, Base Siege Flanking Turrets & Temporary Sentry Turrets (with live barrel recoil & muzzle flash)
    for (let i = 0; i < this.turretLanes.length; i++) {
      const lane = this.turretLanes[i];
      const stunned = (this.turretStunTimers[i] || 0) > 0;
      const tTimer = this.turretTimers[i] || 0;
      const recoil = !stunned && tTimer > 0.5 ? Math.min(1, (tTimer - 0.5) / 0.2) : 0;
      const flash = !stunned && tTimer > 0.58 ? Math.min(1, (tTimer - 0.58) / 0.12) : 0;
      this.renderTurret(ctx, centers[lane], HERO_Y - 36, stunned, recoil, flash);
    }
    for (const st of this.tempTurrets) {
      const stRecoil = !this.solarFlareActive && st.fireTimer > 0.22 ? Math.min(1, (st.fireTimer - 0.22) / 0.15) : 0;
      this.renderTurret(
        ctx,
        centers[st.lane] + (this.laneCount === 4 ? 14 : 18),
        HERO_Y - 38,
        this.solarFlareActive,
        stRecoil,
        stRecoil > 0.45 ? stRecoil : 0
      );
    }
    if (this.isBaseSiege && this.baseTurrets.length > 0) {
      for (const bt of this.baseTurrets) {
        const btRecoil = !this.solarFlareActive && bt.timer > 0.35 ? Math.min(1, (bt.timer - 0.35) / 0.16) : 0;
        this.renderTurret(ctx, bt.x, bt.y, this.solarFlareActive, btRecoil, btRecoil > 0.45 ? btRecoil : 0);
      }
    }

    // 7. Bastion, Hero & Support Companion
    this.renderBastion(ctx);
    this.renderHero(ctx);
    this.renderSupportHero(ctx);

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

    // 7d. Live energy tethers between Linkers / Shield Projectors and nearby allies (zero shadowBlur)
    for (const e of this.enemies) {
      if (e.isBoss || e.y < 10) continue;
      if (e.type === 'linker') {
        let linked = 0;
        for (const ally of this.enemies) {
          if (ally.id === e.id || ally.isBoss) continue;
          if (Math.hypot(ally.x - e.x, ally.y - e.y) < 145) {
            drawEnemySpecialBeam(ctx, {
              kind: 'energy_link',
              x1: e.x,
              y1: e.y,
              x2: ally.x,
              y2: ally.y,
              color: '#818CF8',
              progress: 0.35,
              time: this.elapsedTime,
            });
            linked++;
            if (linked >= 2) break;
          }
        }
      } else if (e.type === 'shield_proj' || e.type === 'aegis_frigate') {
        let bestAlly: EnemyEntity | null = null;
        let bestDist = 185;
        for (const ally of this.enemies) {
          if (ally.id === e.id || ally.isBoss || ally.lane !== e.lane || ally.y < e.y) continue;
          const d = ally.y - e.y;
          if (d < bestDist) {
            bestDist = d;
            bestAlly = ally;
          }
        }
        if (bestAlly) {
          drawEnemySpecialBeam(ctx, {
            kind: 'shield_tether',
            x1: e.x,
            y1: e.y + 12,
            x2: bestAlly.x,
            y2: bestAlly.y - 8,
            color: '#38BDF8',
            progress: 0.35,
            time: this.elapsedTime,
          });
        }
      }
    }

    // 8. Enemies & Boss
    for (const e of this.enemies) {
      this.renderEnemy(ctx, e);
    }

    // 8b. Mini-Boss Thrown Minion Parabolic Arcs & Landing Shadows
    for (const arc of this.thrownMinions) {
      const t = Math.max(0, Math.min(1, arc.elapsed / Math.max(0.1, arc.duration)));
      const lift = Math.sin(t * Math.PI) * 72;
      const curX = arc.startX + (arc.targetX - arc.startX) * t;
      const curY = arc.startY + (arc.targetY - arc.startY) * t - lift;

      ctx.save();
      // Dashed parabolic trajectory preview
      ctx.strokeStyle = arc.color;
      ctx.globalAlpha = 0.42 * (1 - t * 0.5);
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(arc.startX, arc.startY);
      const midX = (arc.startX + arc.targetX) / 2;
      const midY = (arc.startY + arc.targetY) / 2 - 96;
      ctx.quadraticCurveTo(midX, midY, arc.targetX, arc.targetY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Ground landing shadow expanding as minion approaches landing
      ctx.globalAlpha = 0.25 + t * 0.45;
      ctx.fillStyle = 'rgba(2, 6, 23, 0.8)';
      ctx.beginPath();
      ctx.ellipse(arc.targetX, arc.targetY + 4, 6 + t * 8, 3 + t * 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = arc.color;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Flying mini-drone pod along the arc
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = arc.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(curX, curY, 7 + Math.sin(t * Math.PI) * 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(curX, curY, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 9. Enemy Ranged Bolts, Rockets, Mortar Shells, Boss Orbs & Ice Shards (zero shadowBlur)
    for (const b of this.enemyBolts) {
      const boltKind =
        b.kind === 'boss_orb' ||
        b.kind === 'mortar_shell' ||
        b.kind === 'ice_shard' ||
        b.kind === 'boss_debuff' ||
        b.kind === 'sniper_bolt' ||
        b.kind === 'rocket'
          ? b.kind
          : b.destructible
            ? 'ice_shard'
            : 'plasma';
      drawEnemyProjectile(ctx, {
        kind: boltKind,
        x: b.x,
        y: b.y,
        vy: b.vy,
        color: b.color,
        radius: b.radius,
        time: this.elapsedTime,
        hitFlash: (b.hitFlash || 0) > 0,
        hp: b.hp,
        maxHp: b.maxHp,
        arcProgress:
          boltKind === 'mortar_shell'
            ? Math.max(0, Math.min(1, (b.y - 250) / Math.max(1, BASTION_Y - 250)))
            : undefined,
      });
    }

    // 10. Снаряды Героя (нулевой shadowBlur и нулевые покадровые градиенты — только лёгкие слои globalAlpha)
    for (let pi = 0; pi < this.projectiles.length; pi++) {
      const p = this.projectiles[pi];
      if (!p) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      const angle = Math.atan2(p.vy, p.vx);
      ctx.rotate(angle);

      if (p.isIntercept) {
        // Бирюзовое копьё Перехвата (2-слойное свечение без shadowBlur)
        ctx.fillStyle = '#2DD4BF';
        ctx.globalAlpha = 0.28;
        ctx.beginPath();
        ctx.moveTo(25, 0);
        ctx.lineTo(-10, -7.2);
        ctx.lineTo(-27, 0);
        ctx.lineTo(-10, 7.2);
        ctx.closePath();
        ctx.fill();

        ctx.globalAlpha = 0.92;
        ctx.beginPath();
        ctx.moveTo(22, 0);
        ctx.lineTo(-10, -4.6);
        ctx.lineTo(-24, 0);
        ctx.lineTo(-10, 4.6);
        ctx.closePath();
        ctx.fill();

        ctx.globalAlpha = 1;
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(-7, 0, 2.5, 6.2, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(-5, -1.3, 22, 2.6);
      } else if (!p.fromTurret && p.weaponId === 'tesla_storm_mk4') {
        // Алмазная пушка «Тесла-Шторм Мк.IV»: 2-проходной электроразряд без shadowBlur
        const zig = Math.sin(this.elapsedTime * 58 + p.id) * 3.0;
        ctx.strokeStyle = '#38BDF8';
        ctx.globalAlpha = 0.28;
        ctx.lineWidth = 6.2;
        ctx.beginPath();
        ctx.moveTo(-16, 0);
        ctx.lineTo(-7, zig);
        ctx.lineTo(1, -zig * 0.85);
        ctx.lineTo(9, zig * 0.7);
        ctx.lineTo(17, 0);
        ctx.stroke();

        ctx.globalAlpha = 1;
        ctx.strokeStyle = '#E0F2FE';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      } else if (!p.fromTurret && p.weaponId === 'star_annihilator') {
        // Алмазная пушка «Звёздный Аннигилятор»: раскалённый солнечный снаряд
        ctx.fillStyle = '#F97316';
        ctx.globalAlpha = 0.28;
        ctx.beginPath();
        ctx.ellipse(-1, 0, 18, 7.6, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = 0.94;
        ctx.fillStyle = '#FB923C';
        ctx.beginPath();
        ctx.moveTo(17, 0);
        ctx.lineTo(1, -5);
        ctx.lineTo(-18, 0);
        ctx.lineTo(1, 5);
        ctx.closePath();
        ctx.fill();

        ctx.globalAlpha = 1;
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.ellipse(4, 0, 8.5, 2.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(-2, -1, 13, 2);
      } else if (!p.fromTurret && p.weaponId === 'cryo_reaper') {
        // Алмазная пушка «Крио-Жнец»: ледяное лезвие с кристаллическим следом
        ctx.fillStyle = '#38BDF8';
        ctx.globalAlpha = 0.26;
        ctx.beginPath();
        ctx.ellipse(0, 0, 17, 6.8, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = 0.95;
        ctx.fillStyle = '#22D3EE';
        ctx.beginPath();
        ctx.moveTo(18, 0);
        ctx.lineTo(2, -5);
        ctx.lineTo(-15, -1.8);
        ctx.lineTo(-9, 0);
        ctx.lineTo(-15, 1.8);
        ctx.lineTo(2, 5);
        ctx.closePath();
        ctx.fill();

        ctx.globalAlpha = 1;
        ctx.fillStyle = '#F0F9FF';
        ctx.beginPath();
        ctx.moveTo(15, 0);
        ctx.lineTo(2, -2.1);
        ctx.lineTo(-7, 0);
        ctx.lineTo(2, 2.1);
        ctx.closePath();
        ctx.fill();
      } else if (!p.fromTurret && p.weaponId === 'eclipse_prism') {
        // Алмазная пушка «Призма Затмения»: 3-слойный призматический луч без shadowBlur и градиентов
        ctx.fillStyle = '#C084FC';
        ctx.globalAlpha = 0.25;
        ctx.fillRect(-24, -4.8, 48, 9.6);
        ctx.fillStyle = '#E879F9';
        ctx.globalAlpha = 0.82;
        ctx.fillRect(-22, -2.3, 46, 4.6);
        ctx.fillStyle = '#FFFFFF';
        ctx.globalAlpha = 1;
        ctx.fillRect(-16, -1, 38, 2);
      } else if (!p.fromTurret && p.weaponId === 'rail_lance') {
        // Гиперзвуковой рельсовый дротик + ударные кольца (без shadowBlur и градиента)
        ctx.fillStyle = '#38BDF8';
        ctx.globalAlpha = 0.28;
        ctx.fillRect(-32, -3.6, 56, 7.2);
        ctx.globalAlpha = 0.9;
        ctx.beginPath();
        ctx.moveTo(24, 0);
        ctx.lineTo(-8, -2.5);
        ctx.lineTo(-34, 0);
        ctx.lineTo(-8, 2.5);
        ctx.closePath();
        ctx.fill();

        ctx.globalAlpha = 1;
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.85)';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.ellipse(-3, 0, 1.8, 5.2, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(-12, 0, 1.8, 4.2, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(-21, 0, 1.8, 3.0, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(-10, -0.9, 30, 1.8);
      } else if (!p.fromTurret && p.weaponId === 'plasma_scatter') {
        // Пять раскалённых дробинок плазмы (без shadowBlur)
        const pellets: Array<[number, number, number]> = [
          [7, 0, 1.0],
          [3, -4.6, 0.85],
          [3, 4.6, 0.85],
          [-2, -8.2, 0.72],
          [-2, 8.2, 0.72],
        ];
        for (let k = 0; k < pellets.length; k++) {
          const [px, py, s] = pellets[k];
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.moveTo(px + 6.5 * s, py);
          ctx.lineTo(px - 2 * s, py - 2.4 * s);
          ctx.lineTo(px - 7.5 * s, py);
          ctx.lineTo(px - 2 * s, py + 2.4 * s);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#FFF7ED';
          ctx.beginPath();
          ctx.ellipse(px + 1.2 * s, py, 2.6 * s, 1.1 * s, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (!p.fromTurret && p.weaponId === 'arc_projector') {
        // 2-проходная электродуга (без shadowBlur)
        const zig = Math.sin(this.elapsedTime * 55 + p.id) * 2.8;
        ctx.strokeStyle = p.color;
        ctx.globalAlpha = 0.28;
        ctx.lineWidth = 5.4;
        ctx.beginPath();
        ctx.moveTo(-16, 0);
        ctx.lineTo(-8, zig);
        ctx.lineTo(-1, -zig * 0.9);
        ctx.lineTo(7, zig * 0.7);
        ctx.lineTo(15, 0);
        ctx.stroke();

        ctx.globalAlpha = 1;
        ctx.strokeStyle = '#EDE9FE';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else if (!p.fromTurret && p.weaponId === 'void_resonator') {
        // Игла пустоты (без shadowBlur)
        const len = p.isCrit ? 19 : 15;
        const wid = p.isCrit ? 4.4 : 3.4;
        ctx.fillStyle = '#F43F5E';
        ctx.globalAlpha = 0.26;
        ctx.beginPath();
        ctx.ellipse(0, 0, len, wid * 1.65, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = 1;
        ctx.fillStyle = '#4C0519';
        ctx.strokeStyle = '#F43F5E';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(len, 0);
        ctx.lineTo(1, -wid);
        ctx.lineTo(-len * 0.85, 0);
        ctx.lineTo(1, wid);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = '#FDA4AF';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.ellipse(-5, 0, 2, wid * 1.25, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#FFE4E6';
        ctx.fillRect(-5, -1, len * 0.85, 2);
      } else if (!p.fromTurret && p.weaponId === 'twin_gatling') {
        // Сдвоенные трассеры Гатлинга (фиксированные цвета без градиента)
        for (const [ox, oy] of [
          [2, -2.8],
          [-4, 2.8],
        ]) {
          ctx.fillStyle = p.color;
          ctx.globalAlpha = 0.82;
          ctx.beginPath();
          ctx.moveTo(ox + 10, oy);
          ctx.lineTo(ox - 4, oy - 1.6);
          ctx.lineTo(ox - 15, oy);
          ctx.lineTo(ox - 4, oy + 1.6);
          ctx.closePath();
          ctx.fill();
          ctx.globalAlpha = 1;
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(ox + 2, oy - 0.7, 6, 1.4);
        }
      } else if (!p.fromTurret && p.weaponId === 'cryo_blizzard') {
        // Ледяное копьё (без shadowBlur)
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.moveTo(16, 0);
        ctx.lineTo(2, -4.4);
        ctx.lineTo(-14, -1.6);
        ctx.lineTo(-9, 0);
        ctx.lineTo(-14, 1.6);
        ctx.lineTo(2, 4.4);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#E0F2FE';
        ctx.beginPath();
        ctx.moveTo(13, 0);
        ctx.lineTo(2, -2);
        ctx.lineTo(-7, 0);
        ctx.lineTo(2, 2);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = 'rgba(186, 230, 253, 0.75)';
        ctx.fillRect(-19, -3.5, 2.2, 2.2);
        ctx.fillRect(-16, 2.2, 2, 2);
      } else if (!p.fromTurret && p.weaponId === 'ricochet_disc') {
        // Вращающийся энерго-диск (без shadowBlur)
        ctx.save();
        ctx.rotate(this.elapsedTime * 22 + p.id);
        ctx.fillStyle = '#34D399';
        ctx.globalAlpha = 0.24;
        ctx.beginPath();
        ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = 1;
        ctx.fillStyle = '#065F46';
        ctx.strokeStyle = '#34D399';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        const teeth = 6;
        for (let t = 0; t < teeth * 2; t++) {
          const r = t % 2 === 0 ? 7.8 : 5.1;
          const a = (t * Math.PI) / teeth;
          const tx = Math.cos(a) * r;
          const ty = Math.sin(a) * r;
          if (t === 0) ctx.moveTo(tx, ty);
          else ctx.lineTo(tx, ty);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = '#A7F3D0';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-4.8, 0);
        ctx.lineTo(4.8, 0);
        ctx.moveTo(0, -4.8);
        ctx.lineTo(0, 4.8);
        ctx.stroke();
        ctx.fillStyle = '#ECFDF5';
        ctx.beginPath();
        ctx.arc(0, 0, 2.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (!p.fromTurret && p.weaponId === 'acid_launcher') {
        // Биокислотный снаряд (без градиента)
        ctx.fillStyle = 'rgba(132, 204, 22, 0.35)';
        ctx.beginPath();
        ctx.moveTo(10, -3.5);
        ctx.lineTo(-18, 0);
        ctx.lineTo(10, 3.5);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#365314';
        ctx.strokeStyle = '#A3E635';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.ellipse(2, 0, 7.5, 4.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ECFCCB';
        ctx.beginPath();
        ctx.ellipse(4, 0, 3.2, 1.6, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#BEF264';
        ctx.beginPath();
        ctx.arc(-9, -3.2, 1.5, 0, Math.PI * 2);
        ctx.arc(-13, 2.8, 1.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (!p.fromTurret && p.weaponId === 'wasp_missiles') {
        // Микроракета «Оса» (без покадрового градиента)
        const flameLen = 9 + Math.sin(this.elapsedTime * 50 + p.id) * 3;
        ctx.fillStyle = '#F97316';
        ctx.globalAlpha = 0.72;
        ctx.beginPath();
        ctx.moveTo(-6, -2.2);
        ctx.lineTo(-7 - flameLen, 0);
        ctx.lineTo(-6, 2.2);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.moveTo(-6, -1.2);
        ctx.lineTo(-6 - flameLen * 0.52, 0);
        ctx.lineTo(-6, 1.2);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#94A3B8';
        ctx.beginPath();
        ctx.moveTo(-4, -2);
        ctx.lineTo(-7.5, -5.2);
        ctx.lineTo(-1.5, -2);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-4, 2);
        ctx.lineTo(-7.5, 5.2);
        ctx.lineTo(-1.5, 2);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#CBD5E1';
        ctx.fillRect(-6, -2.1, 11, 4.2);
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.moveTo(11, 0);
        ctx.lineTo(5, -2.4);
        ctx.lineTo(5, 2.4);
        ctx.closePath();
        ctx.fill();
      } else if (!p.fromTurret && p.weaponId === 'prism_laser') {
        // Лазерный луч (3 слоя без shadowBlur)
        ctx.fillStyle = 'rgba(232, 121, 249, 0.24)';
        ctx.fillRect(-20, -4.4, 42, 8.8);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
        ctx.fillRect(-16, -2.8, 34, 1.3);
        ctx.fillStyle = 'rgba(232, 121, 249, 0.88)';
        ctx.fillRect(-18, -2, 38, 4);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(-14, -0.9, 32, 1.8);
      } else if (!p.fromTurret && p.weaponId === 'grav_mortar') {
        // Гравитационный снаряд миномёта (без shadowBlur)
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.35)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(0, 0, 4.2, 9.2, 0.28, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#C084FC';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        ctx.fillStyle = '#1E1B4B';
        ctx.strokeStyle = '#FB923C';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(10, 0);
        ctx.lineTo(3, -5.2);
        ctx.lineTo(-8, -4.4);
        ctx.lineTo(-11, 0);
        ctx.lineTo(-8, 4.4);
        ctx.lineTo(3, 5.2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#FEF3C7';
        ctx.beginPath();
        ctx.ellipse(2, 0, 3.6, 1.8, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (!p.fromTurret && p.weaponId === 'shadow_sniper') {
        // Теневой снайперский гипер-импульс (без shadowBlur и градиента)
        ctx.fillStyle = 'rgba(192, 132, 252, 0.3)';
        ctx.fillRect(-32, -3.4, 54, 6.8);
        ctx.fillStyle = '#C084FC';
        ctx.fillRect(-30, -1.5, 52, 3);

        ctx.strokeStyle = '#F43F5E';
        ctx.lineWidth = 1.25;
        for (const cx of [4, -9]) {
          ctx.beginPath();
          ctx.moveTo(cx + 5, 0);
          ctx.lineTo(cx - 2, -5.2);
          ctx.moveTo(cx + 5, 0);
          ctx.lineTo(cx - 2, 5.2);
          ctx.stroke();
        }
        ctx.fillStyle = '#FAF5FF';
        ctx.fillRect(-8, -0.8, 28, 1.6);
      } else if (!p.fromTurret && p.weaponId === 'nova_rifle') {
        // Солнечный болт Новы (без shadowBlur и градиента)
        ctx.fillStyle = 'rgba(249, 115, 22, 0.32)';
        ctx.beginPath();
        ctx.ellipse(-1, 0, 18, 6.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.moveTo(16, 0);
        ctx.lineTo(1, -4.6);
        ctx.lineTo(-20, 0);
        ctx.lineTo(1, 4.6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.ellipse(4, 0, 7, 1.8, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (!p.fromTurret && p.weaponId === 'quantum_splitter') {
        // Фазовые осколки (без shadowBlur)
        ctx.fillStyle = '#2DD4BF';
        ctx.beginPath();
        ctx.moveTo(14, -2.4);
        ctx.lineTo(-4, -5);
        ctx.lineTo(-10, -2.4);
        ctx.lineTo(-4, -0.5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#E879F9';
        ctx.beginPath();
        ctx.moveTo(14, 2.4);
        ctx.lineTo(-4, 0.5);
        ctx.lineTo(-10, 2.4);
        ctx.lineTo(-4, 5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, -1, 10, 2);
      } else if (!p.fromTurret && p.weaponId === 'singularity_cannon') {
        // Мини-чёрная дыра (слои globalAlpha без shadowBlur)
        ctx.save();
        ctx.rotate(this.elapsedTime * 7 + p.id);
        ctx.fillStyle = 'rgba(232, 121, 249, 0.24)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 14, 6.2, 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#E879F9';
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.ellipse(0, 0, 11.5, 4.2, 0.35, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#F5D0FE';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.ellipse(0, 0, 8.5, 3, -0.35, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = '#020617';
        ctx.strokeStyle = '#C084FC';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, 4.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (!p.fromTurret && p.weaponId === 'tachyon_lance') {
        // Тахионное копьё (без shadowBlur и градиента)
        ctx.fillStyle = 'rgba(34, 211, 238, 0.28)';
        ctx.fillRect(-34, -3.6, 60, 7.2);
        ctx.fillStyle = '#22D3EE';
        ctx.beginPath();
        ctx.moveTo(26, 0);
        ctx.lineTo(-8, -2.6);
        ctx.lineTo(-34, 0);
        ctx.lineTo(-8, 2.6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(-6, -1, 26, 2);

        ctx.strokeStyle = '#CFFAFE';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.ellipse(2, 0, 1.8, 5.5, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(-9, 0, 1.8, 4.5, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(-19, 0, 1.8, 3.2, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (!p.fromTurret && p.weaponId === 'astral_helix') {
        // Двойная астральная спираль (без shadowBlur)
        const phase = this.elapsedTime * 18 + p.id;
        ctx.strokeStyle = '#F472B6';
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        for (let sx = -16; sx <= 14; sx += 4) {
          const sy = Math.sin(sx * 0.25 + phase) * 3.6;
          if (sx === -16) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        for (let sx = -16; sx <= 14; sx += 4) {
          const sy = -Math.sin(sx * 0.25 + phase) * 3.6;
          if (sx === -16) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(13, 0, 2.1, 0, Math.PI * 2);
        ctx.fill();
      } else if (!p.fromTurret && p.weaponId === 'chrono_reaver') {
        // Хроно-полумесяц (без shadowBlur)
        ctx.strokeStyle = 'rgba(45, 212, 191, 0.3)';
        ctx.lineWidth = 5.4;
        ctx.beginPath();
        ctx.arc(2, 0, 7.5, -Math.PI * 0.45, Math.PI * 0.45);
        ctx.stroke();
        ctx.strokeStyle = '#2DD4BF';
        ctx.lineWidth = 2.6;
        ctx.stroke();
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(4, 0, 5.2, -Math.PI * 0.4, Math.PI * 0.4);
        ctx.stroke();
        ctx.fillStyle = 'rgba(45, 212, 191, 0.35)';
        ctx.fillRect(-14, -1.4, 16, 2.8);
      } else if (!p.fromTurret && p.weaponId === 'beyond_catalyst') {
        // Катализатор Запределья (без shadowBlur)
        ctx.fillStyle = 'rgba(253, 224, 71, 0.24)';
        ctx.beginPath();
        ctx.ellipse(2, 0, 20, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.moveTo(14, -1);
        ctx.lineTo(-6, -6.5);
        ctx.lineTo(-14, -1.5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#E879F9';
        ctx.beginPath();
        ctx.moveTo(14, 1);
        ctx.lineTo(-6, 6.5);
        ctx.lineTo(-14, 1.5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.moveTo(22, 0);
        ctx.lineTo(-2, -3.2);
        ctx.lineTo(-18, 0);
        ctx.lineTo(-2, 3.2);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(-4, -1.1, 21, 2.2);
      } else if (!p.fromTurret && p.weaponId === 'abyss_disruptor') {
        // Разрушитель Бездны: высокий союзный силуэтный контраст (бело-бирюзовое копье)
        ctx.fillStyle = 'rgba(34, 211, 238, 0.30)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 21, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#22D3EE';
        ctx.beginPath();
        ctx.moveTo(22, 0);
        ctx.lineTo(-4, -4.6);
        ctx.lineTo(-18, -1.2);
        ctx.lineTo(-12, 0);
        ctx.lineTo(-18, 1.2);
        ctx.lineTo(-4, 4.6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(-5, -1.5, 22, 3.0);
      } else if (!p.fromTurret && p.weaponId === 'dark_star_cannon') {
        // Сфера Тёмной Звезды: чёткий союзный бело-золотой обод + направленный хвост
        ctx.fillStyle = 'rgba(192, 132, 252, 0.24)';
        ctx.beginPath();
        ctx.ellipse(-2, 0, 17, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.ellipse(0, 0, 12.5, 4.8, 0.3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#090218';
        ctx.strokeStyle = '#67E8F9';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(0, 0, 5.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(1.5, 0, 1.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (!p.fromTurret && p.weaponId === 'pulsar_storm_gun') {
        // Двойная бирюзовая пульсирующая дуга (без shadowBlur)
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.32)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(4, 0, 8.5, -Math.PI * 0.42, Math.PI * 0.42);
        ctx.stroke();
        ctx.strokeStyle = '#22D3EE';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(4, 0, 8.5, -Math.PI * 0.42, Math.PI * 0.42);
        ctx.stroke();
        ctx.strokeStyle = '#E0F2FE';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(-2, 0, 5.5, -Math.PI * 0.38, Math.PI * 0.38);
        ctx.stroke();
      } else if (!p.fromTurret && p.weaponId === 'pulse_rifle') {
        // Импульсная винтовка: характерный трассер с двойной вспышкой и микро-гильзами
        ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
        ctx.fillRect(-14, -3.2, 26, 6.4);
        ctx.fillStyle = '#38BDF8';
        ctx.fillRect(-11, -1.8, 23, 3.6);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(2, -1.1, 11, 2.2);
        ctx.fillStyle = '#FDE047';
        ctx.fillRect(-9, -3.2, 2.2, 1.2);
        ctx.fillRect(-5, 2.0, 2.2, 1.2);
      } else if (!p.fromTurret && p.weaponId === 'quantum_devastator') {
        // Квантовый Опустошитель: сфера тёмной материи с ярким бело-бирюзовым союзным кольцом
        ctx.fillStyle = 'rgba(34, 211, 238, 0.24)';
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.ellipse(0, 0, 14, 5.2, 0.35, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#090414';
        ctx.strokeStyle = '#22D3EE';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(0, 0, 5.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#E0F2FE';
        ctx.beginPath();
        ctx.arc(2, 0, 2.0, 0, Math.PI * 2);
        ctx.fill();
      } else if (!p.fromTurret && p.weaponId === 'grav_impulsor') {
        // Грави-Импульсар: грави-кольцевой снаряд
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.ellipse(2, 0, 10, 6.5, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#7DD3FC';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(2, 0, 10, 6.5, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#E0F2FE';
        ctx.beginPath();
        ctx.arc(3, 0, 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (!p.fromTurret && p.weaponId === 'resonance_carbine') {
        // Резонансный Карабин: расширяющиеся звуковые дуги
        ctx.strokeStyle = '#22D3EE';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(5, 0, 9.5, -Math.PI * 0.44, Math.PI * 0.44);
        ctx.stroke();
        ctx.strokeStyle = '#67E8F9';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(-1, 0, 6.5, -Math.PI * 0.4, Math.PI * 0.4);
        ctx.stroke();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(-6, 0, 4.0, -Math.PI * 0.35, Math.PI * 0.35);
        ctx.stroke();
      } else if (!p.fromTurret && p.weaponId === 'acid_sprayer') {
        // Кислотный Распылитель: пенно-кислотная струя
        ctx.fillStyle = 'rgba(74, 222, 128, 0.32)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 13, 5.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#4ADE80';
        ctx.beginPath();
        ctx.arc(5, 0, 4.2, 0, Math.PI * 2);
        ctx.arc(-2, -2.2, 2.8, 0, Math.PI * 2);
        ctx.arc(-4, 2.2, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ECFCCB';
        ctx.beginPath();
        ctx.arc(6, -0.8, 1.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (!p.fromTurret && p.weaponId === 'plasma_trident') {
        // Плазменный Тридент: огненный болт с трезубым следом
        ctx.fillStyle = 'rgba(249, 115, 22, 0.3)';
        ctx.beginPath();
        ctx.moveTo(15, 0);
        ctx.lineTo(-10, -5.5);
        ctx.lineTo(-6, 0);
        ctx.lineTo(-10, 5.5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.moveTo(14, 0);
        ctx.lineTo(-8, -3.2);
        ctx.lineTo(-4, 0);
        ctx.lineTo(-8, 3.2);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FEF08A';
        ctx.fillRect(-3, -1.1, 13, 2.2);
      } else if (!p.fromTurret && p.weaponId === 'inferno_rail') {
        // Инферно-Рельса: плазменно-лавовый луч с горящим следом
        ctx.fillStyle = 'rgba(251, 113, 133, 0.28)';
        ctx.fillRect(-20, -4.5, 42, 9);
        ctx.fillStyle = '#F97316';
        ctx.fillRect(-16, -2.6, 36, 5.2);
        ctx.fillStyle = '#FEF08A';
        ctx.fillRect(-12, -1.2, 32, 2.4);
      } else if (!p.fromTurret && p.weaponId === 'chrono_rifle') {
        // Хроно-Винтовка: игла со светящимися хроно-кольцами
        ctx.strokeStyle = '#E9D5FF';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(-5, 0, 3.2, 6.5, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#C084FC';
        ctx.beginPath();
        ctx.moveTo(18, 0);
        ctx.lineTo(0, -2.5);
        ctx.lineTo(-12, 0);
        ctx.lineTo(0, 2.5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(1, -0.9, 14, 1.8);
      } else if (!p.fromTurret && p.weaponId === 'phase_shotgun') {
        // Фазовый Дробовик: залп фазовых осколков
        ctx.fillStyle = '#E879F9';
        for (const [ox, oy] of [[7, 0], [1, -4.2], [1, 4.2], [-6, -2.2], [-6, 2.2]]) {
          ctx.beginPath();
          ctx.moveTo(ox + 5, oy);
          ctx.lineTo(ox - 2, oy - 1.8);
          ctx.lineTo(ox - 2, oy + 1.8);
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(5, -0.8, 5, 1.6);
      } else if (!p.fromTurret && p.weaponId === 'void_annihilator') {
        // Аннигилятор Пустоты: сфера тёмной материи с грави-шлейфом
        ctx.fillStyle = 'rgba(168, 85, 247, 0.28)';
        ctx.beginPath();
        ctx.ellipse(-4, 0, 16, 6.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#090414';
        ctx.strokeStyle = '#C084FC';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(3, 0, 5.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(4.5, 0, 1.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (!p.fromTurret && p.weaponId === 'omega_star_gatling') {
        // Звёздный Гатлинг «Омега»: звёздные золотые трассеры
        ctx.fillStyle = 'rgba(251, 191, 36, 0.3)';
        ctx.fillRect(-15, -3.4, 30, 6.8);
        ctx.fillStyle = '#FBBF24';
        ctx.fillRect(-13, -1.8, 26, 3.6);
        ctx.fillStyle = '#FEF9C3';
        ctx.beginPath();
        ctx.moveTo(15, 0);
        ctx.lineTo(9, -3.6);
        ctx.lineTo(7, 0);
        ctx.lineTo(9, 3.6);
        ctx.closePath();
        ctx.fill();
      } else if (!p.fromTurret && p.weaponId === 'eternity_blade') {
        // Рассекатель Апекса (Сектор 100): широкие бело-золотые дуговые энерго-волны
        ctx.strokeStyle = 'rgba(103, 232, 249, 0.34)';
        ctx.lineWidth = 8.5;
        ctx.beginPath();
        ctx.arc(3, 0, 14, -Math.PI * 0.48, Math.PI * 0.48);
        ctx.stroke();
        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = 4.0;
        ctx.beginPath();
        ctx.arc(3, 0, 14, -Math.PI * 0.48, Math.PI * 0.48);
        ctx.stroke();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(5, 0, 11.5, -Math.PI * 0.42, Math.PI * 0.42);
        ctx.stroke();
      } else if (!p.fromTurret && p.weaponId === 'crimson_eclipse_blade') {
        // Алый клинок Затмения: широкий белый серп-лезвие внутри алой дуги (не путается с врагами)
        ctx.strokeStyle = 'rgba(251, 113, 133, 0.32)';
        ctx.lineWidth = 6.5;
        ctx.beginPath();
        ctx.arc(3, 0, 9.2, -Math.PI * 0.46, Math.PI * 0.46);
        ctx.stroke();
        ctx.strokeStyle = '#FB7185';
        ctx.lineWidth = 3.2;
        ctx.stroke();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(5.5, 0, 6.8, -Math.PI * 0.40, Math.PI * 0.40);
        ctx.stroke();
      } else if (!p.fromTurret && p.weaponId === 'eternity_sovereign') {
        // Владыка Вечности (без shadowBlur)
        ctx.fillStyle = 'rgba(253, 224, 71, 0.26)';
        ctx.beginPath();
        ctx.ellipse(2, 0, 22, 8.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.moveTo(18, -1);
        ctx.lineTo(-6, -7);
        ctx.lineTo(-16, -2);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FB7185';
        ctx.beginPath();
        ctx.moveTo(18, 1);
        ctx.lineTo(-6, 7);
        ctx.lineTo(-16, 2);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.moveTo(24, 0);
        ctx.lineTo(-4, -3.5);
        ctx.lineTo(-20, 0);
        ctx.lineTo(-4, 3.5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(-4, -1.2, 23, 2.4);
      } else {
        // Базовые и турельные импульсные снаряды (фиксированные цвета без createLinearGradient)
        const isLv5DiamondShot =
          !p.fromTurret && Boolean(p.weaponId && isDiamondWeaponId(p.weaponId)) && this.diamondWeaponLevel >= 5;
        const len = (p.fromOverdrive ? 19 : p.isCrit ? 16 : p.fromTurret ? 11 : 14) * (isLv5DiamondShot ? 1.18 : 1);
        const wid = (p.fromOverdrive ? 4.4 : p.isCrit ? 3.8 : p.fromTurret ? 2.4 : 3.1) * (isLv5DiamondShot ? 1.2 : 1);
        if (isLv5DiamondShot) {
          ctx.fillStyle = p.color;
          ctx.globalAlpha = 0.28;
          ctx.beginPath();
          ctx.ellipse(0, 0, len * 1.12, wid * 1.9, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = p.color;
        ctx.globalAlpha = 0.88;
        ctx.beginPath();
        ctx.moveTo(len, 0);
        ctx.lineTo(0, -wid);
        ctx.lineTo(-len * 0.9, 0);
        ctx.lineTo(0, wid);
        ctx.closePath();
        ctx.fill();

        ctx.globalAlpha = 1;
        ctx.fillStyle = isLv5DiamondShot ? '#FEF9C3' : '#FFFFFF';
        ctx.beginPath();
        ctx.ellipse(len * 0.28, 0, len * (isLv5DiamondShot ? 0.5 : 0.42), wid * (isLv5DiamondShot ? 0.46 : 0.36), 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 11. Active visual skill & field effects
    this.renderSkillEffects(ctx);

    // 11b. Impact Shockwaves & detonation flashes (pooled, 0 ctx.shadowBlur)
    for (let i = 0; i < this.impactShockwaves.length; i++) {
      const sw = this.impactShockwaves[i];
      const t = Math.min(1, sw.life / Math.max(0.01, sw.maxLife));
      const easeOut = 1 - (1 - t) * (1 - t);
      const radius = Math.max(4, sw.maxRadius * easeOut);
      const alpha = Math.max(0, 1 - t);
      ctx.save();
      // Short crisp detonation core flash during first 28% of life
      if (t < 0.28) {
        const flashAlpha = (1 - t / 0.28) * 0.55;
        ctx.globalAlpha = flashAlpha;
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, Math.max(8, sw.maxRadius * 0.28 * (1 - t)), 0, Math.PI * 2);
        ctx.fill();
      }
      // Expanding outer shockwave ring
      ctx.globalAlpha = alpha * 0.82;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = Math.max(1, sw.lineWidth * (1 - t * 0.65));
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, radius, 0, Math.PI * 2);
      ctx.stroke();
      // Inner soft echo ring
      ctx.globalAlpha = alpha * 0.42;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, radius * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 12. Particles & Geometric Shards (lightly dimmed during Boss telegraphs for crisp readability)
    const particleTelegraphMult = isBossTelegraphing ? 0.38 : 1;
    for (const pt of this.particles) {
      if (!pt) continue;
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.alpha * particleTelegraphMult);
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
      if (!ft) continue;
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

    // 14. Boss Defeat Cinematic overlay (20 unique boss death sequences + shockwaves + debris + flash)
    if (this.bossDefeatCinematic) {
      renderBossDefeatCinematic(ctx, this.bossDefeatCinematic, WORLD_W, WORLD_H);
    }
    } finally {
      ctx.restore();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.shadowBlur = 0;
    }
  }

  private renderArchitecturalBackdrop(ctx: CanvasRenderingContext2D, dimForTelegraph = false) {
    const dimMult = dimForTelegraph ? 0.35 : 1;
    ctx.fillStyle = this.sector.palette.allyPrimary;
    for (const n of this.ambientNodes) {
      ctx.globalAlpha = n.alpha * dimMult;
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
    const entityScale = this.laneCount === 4 ? 0.85 : 1;

    ctx.save();
    if (entityScale !== 1) {
      ctx.translate(fo.x, y);
      ctx.scale(entityScale, entityScale);
      ctx.translate(-fo.x, -y);
    }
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

  private renderTurret(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    stunned = false,
    recoil = 0,
    muzzleFlash = 0
  ) {
    const entityScale = this.laneCount === 4 ? 0.85 : 1;
    const primary = stunned ? '#FB7185' : this.sector.palette.allyPrimary;
    const secondary = stunned ? '#F59E0B' : this.sector.palette.allySecondary;
    const kickY = recoil * 3.6;

    ctx.save();
    ctx.translate(x, y);
    if (entityScale !== 1) ctx.scale(entityScale, entityScale);

    // Armored octagonal pedestal base with corner rivets
    ctx.fillStyle = '#090F1E';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-7, -9);
    ctx.lineTo(7, -9);
    ctx.lineTo(11, -4);
    ctx.lineTo(11, 6);
    ctx.lineTo(7, 10);
    ctx.lineTo(-7, 10);
    ctx.lineTo(-11, 6);
    ctx.lineTo(-11, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Twin recoiling plasma barrels with cooling shroud
    for (const bx of [-3.4, 3.4]) {
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 0.85;
      ctx.fillRect(bx - 1.5, -14.5 + kickY, 3, 9.5);
      ctx.strokeRect(bx - 1.5, -14.5 + kickY, 3, 9.5);
      // Glowing rail tip
      ctx.fillStyle = primary;
      ctx.fillRect(bx - 0.8, -15 + kickY, 1.6, 3.2);
    }

    // Muzzle flash starburst on shot (0 shadowBlur)
    if (muzzleFlash > 0.05 && !stunned) {
      const ms = 4.5 + muzzleFlash * 4.2;
      ctx.save();
      ctx.globalAlpha = muzzleFlash * 0.45;
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.arc(0, -15.5 + kickY, ms * 1.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = muzzleFlash * 0.95;
      ctx.fillStyle = '#FFFFFF';
      for (const bx of [-3.4, 3.4]) {
        ctx.beginPath();
        ctx.moveTo(bx, -15.5 - ms + kickY);
        ctx.lineTo(bx + 1.8, -15 + kickY);
        ctx.lineTo(bx, -13.5 + kickY);
        ctx.lineTo(bx - 1.8, -15 + kickY);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // Beveled turret housing (responds slightly to recoil)
    ctx.save();
    ctx.translate(0, kickY * 0.4);
    ctx.fillStyle = stunned ? '#1E1B4B' : '#0F172A';
    ctx.strokeStyle = secondary;
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    ctx.moveTo(0, -9.5);
    ctx.lineTo(9, -1);
    ctx.lineTo(6.5, 8);
    ctx.lineTo(-6.5, 8);
    ctx.lineTo(-9, -1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Top illuminated armor bevel facet
    ctx.fillStyle = 'rgba(241, 245, 249, 0.14)';
    ctx.beginPath();
    ctx.moveTo(0, -8.5);
    ctx.lineTo(7.4, -1.2);
    ctx.lineTo(3.8, 1.4);
    ctx.lineTo(-3.8, 1.4);
    ctx.lineTo(-7.4, -1.2);
    ctx.closePath();
    ctx.fill();

    // Central luminous energy core
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.arc(0, 1, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = stunned ? '#F59E0B' : '#F8FAFC';
    ctx.beginPath();
    ctx.arc(0, 1, 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (stunned) {
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(0, 0, 14.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  private renderBastion(ctx: CanvasRenderingContext2D) {
    const pal = this.sector.palette;
    const hpRatio = Math.max(0, this.bastionHp / this.bastionMaxHp);
    const t = this.elapsedTime;
    const critical = hpRatio < 0.32;
    const damaged = hpRatio < 0.65;

    ctx.save();
    // Main armored fortress deck hull
    ctx.fillStyle = this.bastionHitFlash > 0 ? '#7F1D1D' : '#0E172A';
    ctx.beginPath();
    ctx.moveTo(6, BASTION_Y + 6);
    ctx.lineTo(30, BASTION_Y - 5);
    ctx.lineTo(WORLD_W - 30, BASTION_Y - 5);
    ctx.lineTo(WORLD_W - 6, BASTION_Y + 6);
    ctx.lineTo(WORLD_W - 6, WORLD_H - 3);
    ctx.lineTo(6, WORLD_H - 3);
    ctx.closePath();
    ctx.fill();

    // Top illuminated metallic bevel strip along Bastion front lip
    ctx.fillStyle = this.bastionHitFlash > 0 ? 'rgba(254, 202, 202, 0.22)' : 'rgba(226, 232, 240, 0.09)';
    ctx.beginPath();
    ctx.moveTo(10, BASTION_Y + 5);
    ctx.lineTo(31, BASTION_Y - 4);
    ctx.lineTo(WORLD_W - 31, BASTION_Y - 4);
    ctx.lineTo(WORLD_W - 10, BASTION_Y + 5);
    ctx.lineTo(WORLD_W - 20, BASTION_Y + 8);
    ctx.lineTo(20, BASTION_Y + 8);
    ctx.closePath();
    ctx.fill();

    // Armored side flank pylons & panel seams
    for (const side of [-1, 1]) {
      const px = side < 0 ? 12 : WORLD_W - 44;
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 1;
      ctx.fillRect(px, BASTION_Y + 7, 32, 16);
      ctx.strokeRect(px, BASTION_Y + 7, 32, 16);
      // Power conduit channel leading toward core
      ctx.strokeStyle = critical ? '#FB7185' : pal.allyPrimary;
      ctx.globalAlpha = critical ? 0.35 + 0.35 * Math.sin(t * 14) : 0.42;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(side < 0 ? 44 : WORLD_W - 44, BASTION_Y + 11);
      ctx.lineTo(WORLD_W / 2 + side * 16, BASTION_Y + 11);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Perimeter hull accent trim
    ctx.strokeStyle = this.bastionHitFlash > 0 || critical ? '#FB7185' : pal.allyPrimary;
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(6, BASTION_Y + 6);
    ctx.lineTo(30, BASTION_Y - 5);
    ctx.lineTo(WORLD_W - 30, BASTION_Y - 5);
    ctx.lineTo(WORLD_W - 6, BASTION_Y + 6);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Visual Bastion hull damage cracks & flickering short-circuit sparks (<65% and <32% HP)
    if (damaged) {
      ctx.save();
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 1.6;
      const cracks = [
        [68, BASTION_Y + 2, 82, BASTION_Y + 11, 76, BASTION_Y + 19],
        [WORLD_W - 74, BASTION_Y + 1, WORLD_W - 88, BASTION_Y + 10, WORLD_W - 82, BASTION_Y + 18],
      ];
      for (const [x1, y1, x2, y2, x3, y3] of cracks) {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.lineTo(x3, y3);
        ctx.stroke();
      }
      if (critical) {
        // Emergency crimson glow cracks & deterministic electrical flicker sparks
        ctx.strokeStyle = '#F97316';
        ctx.globalAlpha = 0.55 + Math.sin(t * 18) * 0.35;
        ctx.lineWidth = 1;
        for (const [x1, y1, x2, y2] of cracks) {
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
        if (Math.sin(t * 23) > 0.65) {
          ctx.fillStyle = '#FEF08A';
          ctx.fillRect(79, BASTION_Y + 8, 3, 3);
        }
        if (Math.cos(t * 19) > 0.68) {
          ctx.fillStyle = '#FB923C';
          ctx.fillRect(WORLD_W - 90, BASTION_Y + 7, 3, 3);
        }
      }
      ctx.restore();
    }

    // Recessed Bastion HP bar
    const barW = 240;
    const barX = (WORLD_W - barW) / 2;
    ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
    ctx.fillRect(barX - 1, BASTION_Y + 13, barW + 2, 8);
    ctx.fillStyle = hpRatio > 0.4 ? pal.allyPrimary : '#FB7185';
    ctx.fillRect(barX, BASTION_Y + 14, barW * hpRatio, 6);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.fillRect(barX, BASTION_Y + 14, barW * hpRatio, 1.8);

    // Sculpted Central Coreward Crystal Node (layered glow, 0 shadowBlur)
    const coreColor = critical ? '#FB7185' : pal.allyPrimary;
    ctx.save();
    ctx.globalAlpha = 0.26;
    ctx.fillStyle = coreColor;
    ctx.beginPath();
    ctx.arc(WORLD_W / 2, BASTION_Y + 10, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.fillStyle = '#0F172A';
    ctx.strokeStyle = coreColor;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(WORLD_W / 2, BASTION_Y - 3);
    ctx.lineTo(WORLD_W / 2 + 13, BASTION_Y + 10);
    ctx.lineTo(WORLD_W / 2, BASTION_Y + 23);
    ctx.lineTo(WORLD_W / 2 - 13, BASTION_Y + 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = coreColor;
    ctx.beginPath();
    ctx.moveTo(WORLD_W / 2, BASTION_Y + 1);
    ctx.lineTo(WORLD_W / 2 + 8.5, BASTION_Y + 10);
    ctx.lineTo(WORLD_W / 2, BASTION_Y + 19);
    ctx.lineTo(WORLD_W / 2 - 8.5, BASTION_Y + 10);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.moveTo(WORLD_W / 2, BASTION_Y + 5);
    ctx.lineTo(WORLD_W / 2 + 4.5, BASTION_Y + 10);
    ctx.lineTo(WORLD_W / 2, BASTION_Y + 15);
    ctx.lineTo(WORLD_W / 2 - 4.5, BASTION_Y + 10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    if (this.bastionShield > 0) {
      const shieldRatio = Math.min(1, this.bastionShield / this.bastionMaxShield);
      const pulse = 0.65 + Math.sin(t * 7) * 0.2;
      // Outer soft dome halo
      ctx.strokeStyle = `rgba(56, 189, 248, ${(pulse * 0.35).toFixed(2)})`;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(14, BASTION_Y + 2);
      ctx.quadraticCurveTo(WORLD_W / 2, BASTION_Y - 30, WORLD_W - 14, BASTION_Y + 2);
      ctx.stroke();

      // Crisp inner energy barrier arc
      ctx.strokeStyle = `rgba(125, 211, 252, ${pulse.toFixed(2)})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(16, BASTION_Y + 2);
      ctx.quadraticCurveTo(WORLD_W / 2, BASTION_Y - 28, WORLD_W - 16, BASTION_Y + 2);
      ctx.stroke();

      // Segmented hex ticks along shield dome
      ctx.strokeStyle = `rgba(224, 242, 254, ${(pulse * 0.55).toFixed(2)})`;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([8, 12]);
      ctx.beginPath();
      ctx.moveTo(22, BASTION_Y + 4);
      ctx.quadraticCurveTo(WORLD_W / 2, BASTION_Y - 22, WORLD_W - 22, BASTION_Y + 4);
      ctx.stroke();
      ctx.setLineDash([]);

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
      const centers = this.getLaneCenters();
      const laneW = this.getLaneWidth();
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.85)';
      ctx.lineWidth = 3.2;
      for (const cx of centers) {
        const half = (laneW - 10) * 0.5 * wallRatio;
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
    if (this.laneCount === 4) {
      ctx.translate(cx, y);
      ctx.scale(0.86, 0.86);
      ctx.translate(-cx, -y);
    }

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
    const accent =
      this.overdriveActiveTimer > 0
        ? '#FDE047'
        : this.stasisTimer > 0
          ? '#A78BFA'
          : skin.primaryColor;

    const trailColor =
      this.overdriveActiveTimer > 0
        ? '#FDE047'
        : this.stasisTimer > 0
          ? '#A78BFA'
          : skin.trailColor || skin.primaryColor;

    // Crisp teleport-dash energy trail & ghost afterimage between old and new lane
    if (this.heroDashTrail) {
      const tr = this.heroDashTrail;
      const fade = Math.max(0, 1 - tr.timer / tr.duration);
      const trailToX = this.heroMoveElapsed < this.heroMoveDuration ? x : tr.toX;
      const dist = Math.abs(trailToX - tr.fromX);
      if (dist > 4) {
        ctx.save();
        // Outer luminous energy ribbon using skin.trailColor
        const trailGrad = ctx.createLinearGradient(tr.fromX, y, trailToX, y);
        trailGrad.addColorStop(0, 'rgba(255,255,255,0)');
        trailGrad.addColorStop(0.45, trailColor);
        trailGrad.addColorStop(1, '#FFFFFF');
        ctx.globalAlpha = fade * 0.56;
        ctx.fillStyle = trailGrad;
        ctx.beginPath();
        ctx.moveTo(tr.fromX, y);
        ctx.lineTo(trailToX, y - 11);
        ctx.lineTo(trailToX, y + 11);
        ctx.closePath();
        ctx.fill();

        // Sharp inner plasma core streak
        ctx.globalAlpha = fade * 0.85;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(tr.fromX, y);
        ctx.lineTo(trailToX, y);
        ctx.stroke();

        // Secondary flanking speed lines
        ctx.globalAlpha = fade * 0.5;
        ctx.strokeStyle = trailColor;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(tr.fromX + (trailToX - tr.fromX) * 0.15, y - 6);
        ctx.lineTo(trailToX, y - 6);
        ctx.moveTo(tr.fromX + (trailToX - tr.fromX) * 0.15, y + 6);
        ctx.lineTo(trailToX, y + 6);
        ctx.stroke();

        // Thematic diamond-skin swipe particles (zero shadowBlur)
        const dir = trailToX >= tr.fromX ? 1 : -1;
        if (skin.wingStyle === 'stealth') {
          // Кибер-Призрак: цифровые пиксели
          ctx.fillStyle = trailColor;
          ctx.globalAlpha = fade * 0.85;
          for (let i = 0; i < 6; i++) {
            const frac = (i + 0.5) / 6;
            const px = tr.fromX + (trailToX - tr.fromX) * frac;
            const py = y + ((i % 2 === 0 ? -1 : 1) * (5 + (i % 3) * 3));
            ctx.fillRect(px - 2, py - 2, 4, 3);
          }
        } else if (skin.wingStyle === 'centurion' || skin.wingStyle === 'titan') {
          // Центурион / Солнечный Титан: огненные искры
          ctx.fillStyle = '#FDE047';
          ctx.globalAlpha = fade * 0.9;
          for (let i = 0; i < 5; i++) {
            const frac = (i + 0.4) / 5;
            const px = tr.fromX + (trailToX - tr.fromX) * frac;
            const py = y + Math.sin(i * 2.4 + tr.timer * 24) * 9;
            ctx.beginPath();
            ctx.arc(px, py, 1.8 * fade + 0.6, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (skin.wingStyle === 'wolf') {
          // Арктический Волк: морозные ромбы
          ctx.fillStyle = '#E0F2FE';
          ctx.globalAlpha = fade * 0.85;
          for (let i = 0; i < 4; i++) {
            const frac = (i + 0.5) / 4;
            const px = tr.fromX + (trailToX - tr.fromX) * frac;
            const py = y + (i % 2 === 0 ? -7 : 7);
            ctx.beginPath();
            ctx.moveTo(px, py - 3.5);
            ctx.lineTo(px + 2.5, py);
            ctx.lineTo(px, py + 3.5);
            ctx.lineTo(px - 2.5, py);
            ctx.closePath();
            ctx.fill();
          }
        } else if (skin.wingStyle === 'toxic') {
          // Токсичный Жнец: кислотные капли
          ctx.fillStyle = '#A3E635';
          ctx.globalAlpha = fade * 0.8;
          for (let i = 0; i < 5; i++) {
            const frac = (i + 0.3) / 5;
            const px = tr.fromX + (trailToX - tr.fromX) * frac;
            const py = y + (i % 2 === 0 ? -6 : 6) + (1 - fade) * 5;
            ctx.beginPath();
            ctx.arc(px, py, 2.2, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (skin.wingStyle === 'chrono') {
          // Хроно-Страж: двойной темпоральный призрак-кольцо на полпути
          ctx.strokeStyle = trailColor;
          ctx.lineWidth = 1.5;
          for (const frac of [0.35, 0.68]) {
            ctx.globalAlpha = fade * frac * 0.65;
            const px = tr.fromX + (trailToX - tr.fromX) * frac;
            ctx.beginPath();
            ctx.arc(px - dir * 3, y, 9 * fade + 3, 0, Math.PI * 2);
            ctx.stroke();
          }
        }

        // Fading departure ghost ring at old lane
        ctx.globalAlpha = fade * 0.36;
        ctx.strokeStyle = trailColor;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(tr.fromX, y + 4, 14 * fade + 4, 6 * fade + 2, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    const entityScale = this.laneCount === 4 ? 0.85 : 1;
    ctx.save();
    ctx.translate(x, y);
    if (entityScale !== 1) ctx.scale(entityScale, entityScale);

    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.38;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 10, 22, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Subtle Intercept readiness / primed / recharge arc around Hero base (2.0s base CD)
    if (this.interceptActiveTimer > 0) {
      const pulse = 0.72 + Math.sin(this.elapsedTime * 16) * 0.24;
      ctx.save();
      ctx.strokeStyle = '#2DD4BF';
      ctx.globalAlpha = pulse * 0.24;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, 2, 26, Math.PI * 0.88, Math.PI * 2.12);
      ctx.stroke();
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
      const activeCooldownMax =
        this.instantInterceptTimer > 0
          ? this.instantInterceptCooldownSec
          : this.interceptCooldownMax;
      const charge = 1 - Math.min(1, this.interceptCooldown / activeCooldownMax);
      ctx.save();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 2, 25, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(45, 212, 191, 0.55)';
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

    // Beam overheat slow indicator around Hero craft
    if (this.bossSlowFireTimer > 0) {
      const pulse = 0.55 + Math.sin(this.elapsedTime * 16) * 0.3;
      ctx.save();
      ctx.strokeStyle = `rgba(251, 146, 60, ${pulse.toFixed(2)})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 25, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 2.5D Exo-Armored Guardian with Equipped Skin & Weapon
    const isVictoryPose = Boolean(this.bossDefeatCinematic);
    const dashProgress =
      !isVictoryPose && this.heroMoveElapsed < this.heroMoveDuration
        ? 1 - this.heroMoveElapsed / this.heroMoveDuration
        : 0;
    const moveDir = Math.sign(this.heroMoveTargetX - this.heroMoveStartX);
    const tiltRad = isVictoryPose ? 0 : moveDir * dashProgress * 0.28;
    const thrusterPower = isVictoryPose
      ? 0.72
      : Math.max(dashProgress, this.overdriveActiveTimer > 0 ? 0.88 : 0.28);

    // Victory energy aura flaring around Hero during boss defeat cinematic
    if (this.bossDefeatCinematic) {
      const auraT = this.bossDefeatCinematic.heroAuraTimer;
      const auraP = Math.min(1, auraT / this.bossDefeatCinematic.heroAuraDuration);
      const flareAlpha =
        auraP < 0.25
          ? auraP / 0.25
          : Math.max(0.28, 1 - (auraP - 0.25) * 0.85);
      const pulse = 0.85 + Math.sin(auraT * 9) * 0.15;
      ctx.save();
      const auraGrad = ctx.createRadialGradient(0, 0, 6, 0, 0, 48);
      auraGrad.addColorStop(0, `rgba(254, 240, 138, ${(0.52 * flareAlpha).toFixed(2)})`);
      auraGrad.addColorStop(0.5, `rgba(45, 212, 191, ${(0.34 * flareAlpha).toFixed(2)})`);
      auraGrad.addColorStop(1, 'rgba(45, 212, 191, 0)');
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(0, 0, 48, 0, Math.PI * 2);
      ctx.fill();

      // Expanding victory energy shock ring around Hero
      if (auraT < 0.75) {
        const rp = auraT / 0.75;
        ctx.strokeStyle = '#FEF08A';
        ctx.globalAlpha = (1 - rp) * 0.9;
        ctx.lineWidth = 2.8 * (1 - rp * 0.5);
        ctx.beginPath();
        ctx.arc(0, 0, 18 + rp * 48, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Orbiting victory halo ring & subtle upward light pillar
      ctx.strokeStyle = '#2DD4BF';
      ctx.globalAlpha = 0.72 * flareAlpha * pulse;
      ctx.lineWidth = 2.0;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, 31, auraT * 3.2, auraT * 3.2 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = '#FDE047';
      ctx.globalAlpha = 0.55 * flareAlpha;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, 10, 29, 9.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    drawGuardianHeroUnit(ctx, {
      skin,
      weaponId: this.weapon.id,
      x: 0,
      y: 0,
      scale: 1,
      time: this.elapsedTime,
      recoil: isVictoryPose ? 0 : this.weaponRecoil,
      muzzleFlash: isVictoryPose ? 0 : this.heroMuzzleFlash,
      muzzleColor: this.heroMuzzleColor || this.weapon.projectileColor,
      barrelHeat: this.weaponHeat,
      barrelSpin: this.gatlingSpinAngle,
      tiltRad,
      thrusterPower,
      overdrive: isVictoryPose || this.overdriveActiveTimer > 0,
      stasis: this.stasisTimer > 0,
      interceptPrimed: this.interceptActiveTimer > 0,
      voidRampStacks: this.voidResonatorHits,
      showShadow: true,
    });

    // Hero Debuff Visual Overlays
    if (this.heroDebuffs.slow > 0) {
      // Icy frost crust encasing Hero
      ctx.save();
      ctx.fillStyle = 'rgba(125, 211, 252, 0.24)';
      ctx.strokeStyle = '#7DD3FC';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(18, -4);
      ctx.lineTo(14, 15);
      ctx.lineTo(-14, 15);
      ctx.lineTo(-18, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Crystalline frost spikes
      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 1.2;
      for (let k = 0; k < 4; k++) {
        const a = (Math.PI / 2) * k + 0.4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 14, Math.sin(a) * 10);
        ctx.lineTo(Math.cos(a) * 21, Math.sin(a) * 15);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (this.heroDebuffs.weaken > 0) {
      // Corrosive violet smoke puffs rising around Hero
      ctx.save();
      for (let s = 0; s < 4; s++) {
        const phase = (this.elapsedTime * 2.2 + s * 0.25) % 1;
        const sx = Math.sin(this.elapsedTime * 4 + s * 2.1) * 14;
        const sy = 10 - phase * 32;
        const sr = 5 + phase * 6;
        ctx.globalAlpha = (1 - phase) * 0.5;
        ctx.fillStyle = s % 2 === 0 ? '#A855F7' : '#C084FC';
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (this.heroDebuffs.skill_lock > 0) {
      // Crimson-black glitch ring & lock crosshairs
      ctx.save();
      const rot = this.elapsedTime * 3.5;
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, 27, rot, rot + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = '#7F1D1D';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-19, -15);
      ctx.lineTo(-13, -9);
      ctx.moveTo(19, -15);
      ctx.lineTo(13, -9);
      ctx.stroke();
      ctx.restore();
    }

    if (this.heroDebuffs.aim_glitch > 0) {
      // Magenta digital scanlines & jittering offset reticle
      ctx.save();
      ctx.fillStyle = 'rgba(236, 72, 153, 0.55)';
      for (let g = 0; g < 3; g++) {
        const gx = Math.sin(this.elapsedTime * 32 + g * 4.1) * 12;
        const gy = -16 + g * 12;
        ctx.fillRect(gx - 12, gy, 24, 2);
      }
      ctx.strokeStyle = '#F43F5E';
      ctx.lineWidth = 1.4;
      const offX = Math.sin(this.elapsedTime * 24) * 7;
      ctx.strokeRect(offX - 7, -27, 14, 14);
      ctx.restore();
    }

    if (this.heroDebuffs.stun > 0) {
      // Orbiting rotating yellow stars & electric sparks
      ctx.save();
      for (let st = 0; st < 3; st++) {
        const a = this.elapsedTime * 6.5 + (Math.PI * 2 * st) / 3;
        const sx = Math.cos(a) * 18;
        const sy = -18 + Math.sin(a) * 6;
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.moveTo(sx, sy - 4.5);
        ctx.lineTo(sx + 1.6, sy - 1.4);
        ctx.lineTo(sx + 4.5, sy);
        ctx.lineTo(sx + 1.6, sy + 1.4);
        ctx.lineTo(sx, sy + 4.5);
        ctx.lineTo(sx - 1.6, sy + 1.4);
        ctx.lineTo(sx - 4.5, sy);
        ctx.lineTo(sx - 1.6, sy - 1.4);
        ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 1.6;
      const jx = (Math.random() - 0.5) * 18;
      const jy = (Math.random() - 0.5) * 18;
      ctx.beginPath();
      ctx.moveTo(jx, jy);
      ctx.lineTo(jx + (Math.random() - 0.5) * 14, jy - 8);
      ctx.stroke();
      ctx.restore();
    }

    // Daily Rift «Режим перегрева» crisp heat/boost gauge right below Hero (NO shadowBlur)
    if (this.mission.dailyRift?.primaryId === 'overheat_mode') {
      const gw = 46;
      const gh = 5;
      const gx = -gw / 2;
      const gy = 22;
      const isBoost = this.dailyRiftSwapBoostTimer > 0 && !this.dailyRiftOverheated;
      const ratio = isBoost
        ? Math.min(1, this.dailyRiftSwapBoostTimer / 1.2)
        : Math.min(1, this.dailyRiftLaneStayTimer / 2.5);
      ctx.save();
      ctx.fillStyle = 'rgba(2, 6, 23, 0.88)';
      ctx.fillRect(gx, gy, gw, gh);
      ctx.strokeStyle = this.dailyRiftOverheated
        ? '#F97316'
        : isBoost
          ? '#38BDF8'
          : 'rgba(148, 163, 184, 0.45)';
      ctx.lineWidth = 1;
      ctx.strokeRect(gx, gy, gw, gh);
      ctx.fillStyle = this.dailyRiftOverheated
        ? '#EF4444'
        : isBoost
          ? '#38BDF8'
          : ratio > 0.72
            ? '#F97316'
            : '#FACC15';
      if (ratio > 0) {
        ctx.fillRect(gx + 0.5, gy + 0.5, Math.max(2, (gw - 1) * ratio), gh - 1);
      }
      ctx.restore();
    }

    ctx.restore();
  }

  private renderSupportHero(ctx: CanvasRenderingContext2D) {
    if ((this.supportHeroActiveTimer <= 0 && this.supportHeroEvacTimer <= 0) || !this.supportHeroKind) {
      return;
    }

    const kind = this.supportHeroKind;
    const x = this.supportHeroX;
    const y = this.supportHeroY;
    const isEvacuating = this.supportHeroEvacTimer > 0 && this.supportHeroActiveTimer <= 0;
    const evacAlpha = isEvacuating
      ? Math.max(0, Math.min(1, this.supportHeroEvacTimer / 0.34))
      : 1;

    ctx.save();
    ctx.globalAlpha = evacAlpha;

    if (isEvacuating) {
      // Bright upward jet thruster exhaust streak during evacuation takeoff
      const plumeH = 42 + (1 - this.supportHeroEvacTimer / this.supportHeroEvacDuration) * 65;
      const plumeGrad = ctx.createLinearGradient(x, y + 8, x, y + 8 + plumeH);
      plumeGrad.addColorStop(0, '#FFFFFF');
      plumeGrad.addColorStop(0.28, '#FDE047');
      plumeGrad.addColorStop(0.7, '#38BDF8');
      plumeGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = plumeGrad;
      ctx.beginPath();
      ctx.moveTo(x - 8, y + 8);
      ctx.lineTo(x + 8, y + 8);
      ctx.lineTo(x, y + 8 + plumeH);
      ctx.closePath();
      ctx.fill();
    } else if (kind === 'titan') {
      // Wide curved barrier arc ahead of Titan
      const pulse = 0.72 + Math.sin(this.elapsedTime * 12) * 0.22;
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 3.2;
      ctx.globalAlpha = pulse;
      ctx.beginPath();
      ctx.moveTo(x - 50, y - 4);
      ctx.quadraticCurveTo(x, y - 34, x + 50, y - 4);
      ctx.stroke();
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(x - 42, y - 2);
      ctx.quadraticCurveTo(x, y - 26, x + 42, y - 2);
      ctx.stroke();
    } else if (kind === 'nova') {
      // Cryo-stasis healing & slow aura
      const pulse = 0.45 + Math.sin(this.elapsedTime * 6) * 0.2;
      ctx.strokeStyle = '#34D399';
      ctx.lineWidth = 1.8;
      ctx.globalAlpha = pulse;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(x, y, 42, this.elapsedTime * 1.6, this.elapsedTime * 1.6 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = evacAlpha;
    drawCitadelHeroUnit(ctx, {
      kind,
      x,
      y,
      r: 13.5,
      angle: this.supportHeroAngle,
      time: this.elapsedTime,
      shieldHp: kind === 'titan' ? 1 : 0,
      novaAuraTimer: kind === 'nova' ? this.supportHeroActiveTimer : 0,
      muzzleFlash: this.supportHeroMuzzleFlash,
      showBadge: false,
    });
    ctx.restore();

    // Depleting golden timer bar directly ABOVE the active companion Hero
    if (!isEvacuating && this.supportHeroActiveTimer > 0) {
      const ratio = Math.max(0, Math.min(1, this.supportHeroActiveTimer / this.supportHeroDuration));
      const barW = 38;
      const barH = 4.5;
      const barX = x - barW / 2;
      const barY = y - 26;
      ctx.save();
      ctx.fillStyle = 'rgba(2, 6, 23, 0.88)';
      ctx.fillRect(barX - 1, barY - 1, barW + 2, barH + 2);
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
      ctx.lineWidth = 0.9;
      ctx.strokeRect(barX - 1, barY - 1, barW + 2, barH + 2);

      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(barX, barY, barW * ratio, barH);
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(barX, barY, barW * ratio, 1.6);

      ctx.font = '700 10.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FEF08A';
      ctx.fillText(`${this.supportHeroActiveTimer.toFixed(1)}с`, x, barY - 4);
      ctx.restore();
    }
  }

  private renderEnemy(ctx: CanvasRenderingContext2D, e: EnemyEntity) {
    const pal = this.sector.palette;
    const flash = e.hitFlash > 0;
    const slowed = e.slowTimer > 0 || this.stasisTimer > 0;
    const stunned = e.stunTimer > 0;
    const drawY = e.y + e.recoilY;

    const centers = this.getLaneCenters();
    const entityScale = !e.isBoss && this.laneCount === 4 ? 0.85 : 1;

    // Multi-lane boss outer conduits, shielded plates, vulnerable golden beacon, evade trail & ability entities (ZERO shadowBlur)
    if (e.isBoss) {
      ctx.save();
      const accent = this.getBossAccentColor(e.type);
      const bo = e.bossOverhaul;

      // Ghost dash ribbon trail when Boss performs evade dash or phase blink
      if (bo?.evadeTrail) {
        drawBossEvadeTrail(
          ctx,
          bo.evadeTrail.fromX,
          bo.evadeTrail.fromY,
          bo.evadeTrail.toX,
          bo.evadeTrail.toY,
          bo.profile.palette.accent,
          bo.evadeTrail.alpha
        );
      }

      // Shimmering hologram decoy left behind by `phase_blink`
      if (bo?.decoy) {
        drawBossHologramDecoy(
          ctx,
          e.type,
          bo.decoy.x,
          bo.decoy.y,
          this.elapsedTime,
          bo.decoy.timer / Math.max(0.1, bo.decoy.maxTimer)
        );
      }

      // Structural energy conduits linking center hull to outer flank lanes
      if (e.bossModules.length > 0 || e.bossShieldedLanes.length > 0 || e.bossVulnerableLane !== null) {
        ctx.strokeStyle = e.bossReconfigFlash > 0 ? '#FDE047' : accent;
        ctx.globalAlpha = e.bossReconfigFlash > 0 ? 0.85 : 0.34;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(centers[0], drawY + 12);
        ctx.lineTo(e.x, drawY + 4);
        ctx.lineTo(centers[this.laneCount - 1], drawY + 12);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // Lane shield barriers (Boss Perimeter / Architect / Prism / Chronos / Shield Gen)
      const shieldGenActive = e.bossModules.some((m) => !m.destroyed && m.kind === 'shield_gen');
      const shieldedLanes = [...e.bossShieldedLanes];
      if (shieldGenActive) {
        const genProtected: LaneIndex[] = this.laneCount === 4 ? [1, 2] : [1];
        for (const gl of genProtected) {
          if (!shieldedLanes.includes(gl)) shieldedLanes.push(gl);
        }
      }
      const shieldHalfW = this.laneCount === 4 ? 24 : 30;
      const shieldArcR = this.laneCount === 4 ? 28 : 34;
      for (const sl of shieldedLanes) {
        if (sl >= this.laneCount) continue;
        const sx = centers[sl];
        const sy = drawY + 46;
        ctx.strokeStyle = e.shieldFlash > 0 ? '#E0F2FE' : '#38BDF8';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(sx, sy - 22, shieldArcR, Math.PI * 0.22, Math.PI * 0.78);
        ctx.stroke();
        ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
        ctx.fillRect(sx - shieldHalfW, sy - 6, shieldHalfW * 2, 7);
      }

      // Adaptive golden plating shield bar (-45% dmg on adapted lane)
      if (bo && bo.adaptiveTimer > 0 && bo.adaptiveShieldLane !== null && bo.adaptiveShieldLane < this.laneCount) {
        const ax = centers[bo.adaptiveShieldLane];
        const ay = drawY + 46;
        const badgeW = Math.min(86, this.getLaneWidth() - 4);
        ctx.save();
        ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
        ctx.fillRect(ax - shieldHalfW - 4, ay - 9, (shieldHalfW + 4) * 2, 10);
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(ax, ay - 22, shieldArcR + 2, Math.PI * 0.2, Math.PI * 0.8);
        ctx.stroke();

        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.fillRect(ax - badgeW / 2, ay + 6, badgeW, 14);
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(ax - badgeW / 2, ay + 6, badgeW, 14);
        ctx.font = '800 7.5px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#FDE68A';
        ctx.fillText('БРОНЯ -45%', ax, ay + 15.5);
        ctx.restore();
      }

      // Golden vulnerable weak-spot lane marker (+35% damage, ZERO shadowBlur)
      if (e.bossVulnerableLane !== null && e.bossVulnerableLane < this.laneCount) {
        const vx = centers[e.bossVulnerableLane];
        const vy = drawY + 48;
        const pulse = 0.82 + Math.sin(this.elapsedTime * 8) * 0.18;
        const badgeW = Math.min(92, this.getLaneWidth() - 4);
        ctx.save();
        ctx.globalAlpha = pulse * 0.32;
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.arc(vx, vy, 13, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = pulse;
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.moveTo(vx, vy - 8);
        ctx.lineTo(vx + 7, vy);
        ctx.lineTo(vx, vy + 8);
        ctx.lineTo(vx - 7, vy);
        ctx.closePath();
        ctx.fill();

        // High-contrast dark-backed gold badge directly on the vulnerable lane
        ctx.globalAlpha = 1;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.fillRect(vx - badgeW / 2, vy + 10, badgeW, 15);
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 1.3;
        ctx.strokeRect(vx - badgeW / 2, vy + 10, badgeW, 15);

        ctx.font = '800 8px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#FEF08A';
        ctx.fillText('УЯЗВИМОСТЬ +35%', vx, vy + 20.5);
        if (e.bossOverheatTimer > 0) {
          const bw = badgeW - 8;
          ctx.fillStyle = 'rgba(2, 6, 23, 0.88)';
          ctx.fillRect(vx - bw / 2, vy + 27, bw, 3.5);
          ctx.fillStyle = '#FDE047';
          ctx.fillRect(vx - bw / 2, vy + 27, bw * Math.min(1, e.bossOverheatTimer / 3.5), 3.5);
        }
        ctx.restore();
      }

      // Invulnerability void dome or 1.2s reconfiguration barrier
      if (e.bossInvulnerable || e.bossPhaseTransitionTimer > 0) {
        const isReconfig = e.bossPhaseTransitionTimer > 0;
        ctx.strokeStyle = isReconfig ? '#22D3EE' : '#C084FC';
        ctx.lineWidth = isReconfig ? 2.8 : 2.4;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(
          e.x,
          drawY,
          e.radius + 14,
          isReconfig ? this.elapsedTime * 3 : 0,
          (isReconfig ? this.elapsedTime * 3 : 0) + Math.PI * 2
        );
        ctx.stroke();
        ctx.setLineDash([]);
        if (isReconfig) {
          ctx.font = '700 10.5px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#A5F3FC';
          ctx.fillText('ПЕРЕСТРОЙКА', e.x, drawY - e.radius - 19);
        }
      }

      ctx.restore();
    }

    ctx.save();
    ctx.translate(e.x, drawY);
    if (entityScale !== 1) ctx.scale(entityScale, entityScale);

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
      e.type === 'sapper'
        ? Math.max(0, Math.min(1, (e.y - (BASTION_Y - 280)) / (SAPPER_DETONATE_Y - (BASTION_Y - 280))))
        : 0;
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
    const isRiftPhased = (e.riftPhantomTimer ?? 0) > 0;
    if (isStealthCloaked) {
      ctx.globalAlpha = 0.28;
    } else if (isRiftPhased) {
      ctx.globalAlpha = 0.44;
      ctx.strokeStyle = '#C084FC';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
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

    if (e.miniBoss) {
      const mb = e.miniBoss;
      // Crisp translucent ghost dash trail & afterimage on lateral dodge/roam
      if (mb.ghostAfterimage) {
        const gx = mb.ghostAfterimage.x - e.x;
        const gy = mb.ghostAfterimage.y - drawY;
        const gAlpha = mb.ghostAfterimage.alpha;
        ctx.save();
        // Horizontal energy dash ribbon connecting old lane -> current position
        const grad = ctx.createLinearGradient(gx, gy, 0, 0);
        grad.addColorStop(0, 'rgba(255,255,255,0)');
        grad.addColorStop(0.55, mb.config.accentColor);
        grad.addColorStop(1, '#FFFFFF');
        ctx.globalAlpha = gAlpha * 0.45;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.lineTo(0, -e.radius * 0.65);
        ctx.lineTo(0, e.radius * 0.65);
        ctx.closePath();
        ctx.fill();

        // Fading ghosted silhouette at previous lane
        ctx.globalAlpha = gAlpha * 0.36;
        ctx.fillStyle = mb.config.accentColor;
        ctx.beginPath();
        ctx.arc(gx, gy, e.radius * 0.78, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();
      }

      // Ally-siphon beams to donor enemies
      if (mb.siphonBeamTimer > 0 && mb.siphonTargetIds.length > 0) {
        ctx.save();
        for (const donorId of mb.siphonTargetIds) {
          const donor = this.enemies.find((o) => o.id === donorId);
          if (!donor) continue;
          const dx = donor.x - e.x;
          const dy = donor.y - drawY;
          const grad = ctx.createLinearGradient(0, 0, dx, dy);
          grad.addColorStop(0, '#34D399');
          grad.addColorStop(1, '#F43F5E');
          ctx.strokeStyle = grad;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(dx, dy);
          ctx.stroke();

          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(dx, dy);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.restore();
      }

      drawMiniBossModel(ctx, {
        archetype: mb.config.archetype,
        name: mb.config.name,
        accentColor: mb.config.accentColor,
        time: this.elapsedTime,
        radius: e.radius,
        hp: e.hp,
        maxHp: e.maxHp,
        hitFlash: flash,
        stealthActive: mb.stealthTimer > 0,
        invulnActive: mb.invulnTimer > 0,
        reflectTelegraph: mb.reflectTelegraphTimer > 0 ? 1 - mb.reflectTelegraphTimer / 1.0 : 0,
        reflectActive: mb.reflectActiveTimer > 0,
        rangedCharge:
          mb.rangedChargeTimer > 0 ? 1 - mb.rangedChargeTimer / MINI_BOSS_RANGED_CHARGE_DURATION : 0,
        laserLen: Math.max(0, BASTION_Y - drawY),
        vulnerable: e.vulnerableTimer > 0 && mb.invulnTimer <= 0,
        castLabel: mb.castLabel,
        castProgress: mb.castProgress,
        bayOpen: Math.min(1, mb.bayOpenTimer),
      });
    } else {
      const mortarPrep =
        e.type === 'mortar' && e.y >= 245 && e.specialCooldown < 0.75
          ? Math.max(0, Math.min(1, 1 - e.specialCooldown / 0.75))
          : 0;
      const afterburnerBoost =
        (e.type === 'rammer' && e.y >= 320) ||
        (e.type === 'astral_lancer' && e.y >= 340) ||
        (e.type === 'berserker' && e.hp < e.maxHp * 0.65);

      const bo = e.isBoss ? e.bossOverhaul : undefined;
      const bossCoreOpen = e.isBoss
        ? bo && bo.coreOverchargeTimer > 0
          ? 1
          : e.bossOverheatTimer > 0
            ? 0.92
            : e.bossVulnerableLane !== null
              ? 0.62
              : e.bossPhase === 3
                ? 0.34
                : 0.08
        : undefined;
      const bossCharge = e.isBoss
        ? e.telegraphLanes.length > 0
          ? Math.min(1, e.telegraphTimer / Math.max(0.1, e.telegraphDuration))
          : e.bossFastTelegraphLane !== null
            ? Math.min(1, e.bossFastTelegraphTimer / Math.max(0.1, e.bossFastTelegraphDuration))
            : 0
        : undefined;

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
        bayCharge: Math.max(carrierCharge, mortarPrep),
        muzzleFlash: e.muzzleFlash ?? 0,
        meleeFlash: e.meleeFlash ?? 0,
        recoilOffset: Math.max(0, -e.recoilY),
        bankAngle: e.bankAngle ?? 0,
        hpRatio: e.hp / Math.max(1, e.maxHp),
        afterburnerBoost,
        shieldActive: true,
        sectorPrimary: pal.enemyPrimary,
        lateralThrust: bo?.lateralThrust,
        aimTargetDx: e.isBoss ? this.heroX - e.x : undefined,
        aimTargetDy: e.isBoss ? HERO_Y - drawY : undefined,
        coreOpenAmount: bossCoreOpen,
        chargeProgress: bossCharge,
        weaponRecoil: bo?.weaponRecoil,
        coreOverchargeActive: Boolean(bo && bo.coreOverchargeTimer > 0),
        activeAttackKind: e.bossActiveAttackKind,
      });
    }

    ctx.restore();

    // Daily Rift «Зеркальный рой»: golden -50% damage shield ring on elite enemies (ZERO shadowBlur)
    if (e.elite && this.isDailyRiftMirrorActive()) {
      const mPulse = 0.72 + 0.28 * Math.sin(this.elapsedTime * 14);
      const mRad = Math.max(20, (e.radius || 18) * 1.38);
      ctx.save();
      ctx.fillStyle = `rgba(250, 204, 21, ${(0.12 * mPulse).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(e.x, drawY, mRad, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(254, 240, 138, ${mPulse.toFixed(3)})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(e.x, drawY, mRad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Render orbiting shield satellites & combat holo-twin above Boss hull (ZERO shadowBlur)
    if (e.isBoss && e.bossOverhaul) {
      const bo = e.bossOverhaul;
      if (bo.orbitShields.length > 0) {
        for (const sh of bo.orbitShields) {
          const pos = this.getBossOrbitShieldPos(e, bo, sh);
          drawBossOrbitShield(
            ctx,
            pos.x,
            pos.y + e.recoilY,
            pos.angle,
            sh.hp,
            sh.maxHp,
            sh.hitFlash,
            bo.profile.palette.accent
          );
        }
      }
      if (bo.holoTwin) {
        drawBossHoloTwin(
          ctx,
          e.type,
          bo.holoTwin.x,
          bo.holoTwin.y,
          bo.holoTwin.hp,
          bo.holoTwin.maxHp,
          bo.holoTwin.hitFlash,
          this.elapsedTime
        );
      }
    }

    // Render destructible boss side modules (outer flank lanes) with mini HP bars
    if (e.isBoss && e.bossModules.length > 0) {
      const modScale = this.laneCount === 4 ? 0.85 : 1;
      for (const mod of e.bossModules) {
        const mx = centers[mod.lane];
        const my = drawY + 18;
        ctx.save();
        if (modScale !== 1) {
          ctx.translate(mx, my);
          ctx.scale(modScale, modScale);
          ctx.translate(-mx, -my);
        }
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

          ctx.font = '700 10.5px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#E2E8F0';
          ctx.fillText(mod.label, mx, my - 19);
        }
        ctx.restore();
      }
    }

    // Cleaner HP bar: visible when damaged, elite, or holding a Daily Rift energy shield (never duplicate on mini-bosses!)
    const hasRiftShield = Boolean(e.riftMaxEnergyShield && (e.riftEnergyShield ?? 0) > 0);
    if (!e.isBoss && !e.miniBoss && (e.hp < e.maxHp || e.elite || hasRiftShield)) {
      const bw = Math.max(24, e.radius * 2.05 * entityScale);
      const bh = e.elite ? 4.8 : 4.0;
      const bx = e.x - bw / 2;
      const by = drawY - e.radius * entityScale - (e.elite ? 13 : 9);
      const ratio = Math.max(0, Math.min(1, e.hp / e.maxHp));

      ctx.save();
      ctx.fillStyle = 'rgba(2, 6, 23, 0.90)';
      ctx.strokeStyle = e.elite ? 'rgba(251, 191, 36, 0.75)' : 'rgba(15, 23, 42, 0.95)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 2);
      ctx.fill();
      ctx.stroke();

      // Unified warm hostile HP bar color (no green/cyan/white enemy HP confusion)
      ctx.fillStyle = e.elite ? '#FBBF24' : '#F43F5E';
      if (ratio > 0) {
        ctx.beginPath();
        ctx.roundRect(bx + 0.5, by + 0.5, Math.max(2, (bw - 1) * ratio), bh - 1, 1.5);
        ctx.fill();
      }

      // Dedicated thin shield/phase bar for shieldbearer & nexus_guard above hostile red HP bar
      if ((e.type === 'shieldbearer' || e.type === 'nexus_guard') && e.hp > 0) {
        const sby = by - 3.6;
        ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
        ctx.fillRect(bx, sby, bw, 2.6);
        ctx.fillStyle = e.type === 'nexus_guard' ? '#38BDF8' : '#7DD3FC';
        ctx.fillRect(bx + 0.5, sby + 0.5, Math.max(2, (bw - 1) * Math.min(1, ratio + 0.15)), 1.6);
      }

      // Elite Barrier bar & tactical elite affix tag above HP bar
      if (e.elite && e.eliteAffix) {
        if (e.eliteAffix === 'barrier' && e.eliteBarrierMaxHp && (e.eliteBarrierHp ?? 0) > 0) {
          const bRatio = Math.max(0, Math.min(1, (e.eliteBarrierHp || 0) / e.eliteBarrierMaxHp));
          const bby = by - 3.8;
          ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
          ctx.fillRect(bx, bby, bw, 2.8);
          ctx.fillStyle = '#38BDF8';
          ctx.fillRect(bx + 0.5, bby + 0.5, Math.max(2, (bw - 1) * bRatio), 1.8);
        }
        const affixLabel =
          e.eliteAffix === 'barrier'
            ? 'БАРЬЕР'
            : e.eliteAffix === 'haste'
              ? 'УСКОР.'
              : e.eliteAffix === 'regen'
                ? 'РЕГЕН'
                : e.eliteAffix === 'detonate'
                  ? 'ВЗРЫВ'
                  : 'РИКОШ.';
        const affixCol =
          e.eliteAffix === 'barrier'
            ? '#38BDF8'
            : e.eliteAffix === 'haste'
              ? '#60A5FA'
              : e.eliteAffix === 'regen'
                ? '#4ADE80'
                : e.eliteAffix === 'detonate'
                  ? '#FB923C'
                  : '#FDE047';
        ctx.font = '700 10.5px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(2, 6, 23, 0.82)';
        ctx.fillRect(e.x - 24, by - 16, 48, 11.5);
        ctx.fillStyle = affixCol;
        ctx.fillText(affixLabel, e.x, by - 6.5);
      }

      // Reflector / Entropy Sentinel 0.7s pre-reflect yellow warning frame
      if (e.reflectTelegraphTimer && e.reflectTelegraphTimer > 0) {
        const blink = Math.sin(this.elapsedTime * 28) > 0;
        ctx.strokeStyle = blink ? '#FDE047' : '#F59E0B';
        ctx.lineWidth = 1.8;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(e.x, drawY, e.radius + 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Mirror drone: 3 charge pips showing 3-hit block cycle
      if (e.type === 'mirror') {
        const rem = e.hitCounter % 3;
        for (let k = 0; k < 3; k++) {
          ctx.fillStyle = k < rem ? '#FDE047' : 'rgba(148, 163, 184, 0.45)';
          ctx.beginPath();
          ctx.arc(e.x - 6 + k * 6, drawY + e.radius + 5, 2.0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Chrono / Void Weaver / Haste Elite speed aura ring
      if (
        e.type === 'chrono' ||
        e.type === 'void_weaver' ||
        e.eliteAffix === 'haste'
      ) {
        ctx.strokeStyle = e.type === 'void_weaver' ? 'rgba(192, 132, 252, 0.45)' : 'rgba(56, 189, 248, 0.42)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.arc(e.x, drawY, e.radius + 9 + Math.sin(this.elapsedTime * 5) * 2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Ghost afterimage on lane-blink / grav-drift / chrono-stalker dash
      if (e.afterimageTimer && e.afterimageTimer > 0 && e.afterimageX !== undefined && e.afterimageY !== undefined) {
        ctx.globalAlpha = Math.min(0.45, e.afterimageTimer * 1.4);
        ctx.strokeStyle = '#93C5FD';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(e.afterimageX, e.afterimageY, e.radius * 0.85, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // Daily Rift «Энергощиты Роя» cyan shield bar stacked cleanly above HP bar (NO shadowBlur)
      if (hasRiftShield && e.riftMaxEnergyShield) {
        const sRatio = Math.max(0, Math.min(1, (e.riftEnergyShield || 0) / e.riftMaxEnergyShield));
        const sby = by - (e.type === 'shieldbearer' || e.type === 'nexus_guard' ? 7.4 : 4.2);
        ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
        ctx.fillRect(bx, sby, bw, 3);
        ctx.fillStyle = '#22D3EE';
        if (sRatio > 0) {
          ctx.fillRect(bx + 0.5, sby + 0.5, Math.max(2, (bw - 1) * sRatio), 2);
        }
      }
      ctx.restore();
    }
  }

  private renderSkillEffects(ctx: CanvasRenderingContext2D) {
    const centers = this.getLaneCenters();
    const laneW = this.getLaneWidth();
    for (const ef of this.effects) {
      const t = ef.timer / ef.duration;
      const alpha = 1 - t;

      if (
        (ef.kind === 'medic_heal' ||
          ef.kind === 'siphon_drain' ||
          ef.kind === 'jammer_wave' ||
          ef.kind === 'sniper_fire_beam' ||
          ef.kind === 'melee_cannon' ||
          ef.kind === 'melee_ram_arc') &&
        ef.x !== undefined &&
        ef.y !== undefined
      ) {
        drawEnemySpecialBeam(ctx, {
          kind: ef.kind,
          x1: ef.x,
          y1: ef.y,
          x2: ef.x2,
          y2: ef.y2,
          radius: ef.radius,
          color: ef.color,
          progress: t,
          time: this.elapsedTime,
        });
      } else if (ef.kind === 'pulse_wave') {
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
        const cx = centers[ef.lane];
        const beamW = (laneW - 14) * (1 - t * 0.45);
        ctx.save();
        ctx.fillStyle = '#F59E0B';
        ctx.globalAlpha = alpha * 0.25;
        ctx.fillRect(cx - beamW * 0.5, 0, beamW, BASTION_Y);
        ctx.fillStyle = '#FBBF24';
        ctx.globalAlpha = alpha * 0.72;
        ctx.fillRect(cx - beamW * 0.3, 0, beamW * 0.6, BASTION_Y);
        ctx.fillStyle = '#FFFBEB';
        ctx.globalAlpha = alpha;
        ctx.fillRect(cx - beamW * 0.12, 0, beamW * 0.24, BASTION_Y);
        ctx.restore();
      } else if (ef.kind === 'boss_slam' && ef.lane !== undefined) {
        const cx = centers[ef.lane];
        const beamW = laneW * (1 - t * 0.35);
        ctx.save();
        ctx.globalAlpha = alpha * 0.9;
        ctx.fillStyle = ef.color;
        ctx.fillRect(cx - beamW / 2, 0, beamW, BASTION_Y);
        ctx.fillStyle = '#FEE2E2';
        ctx.fillRect(cx - beamW * 0.2, 0, beamW * 0.4, BASTION_Y);
        ctx.restore();
      } else if (
        ef.kind === 'cross_beam' &&
        ef.x !== undefined &&
        ef.y !== undefined &&
        ef.x2 !== undefined &&
        ef.y2 !== undefined
      ) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.strokeStyle = ef.color;
        ctx.globalAlpha = alpha * 0.35;
        ctx.lineWidth = (laneW * 0.62) * (1 - t * 0.35);
        ctx.beginPath();
        ctx.moveTo(ef.x, ef.y);
        ctx.lineTo(ef.x2, ef.y2);
        ctx.stroke();

        ctx.strokeStyle = '#FB7185';
        ctx.globalAlpha = alpha * 0.85;
        ctx.lineWidth = 14 * (1 - t * 0.4);
        ctx.beginPath();
        ctx.moveTo(ef.x, ef.y);
        ctx.lineTo(ef.x2, ef.y2);
        ctx.stroke();

        ctx.strokeStyle = '#FFFFFF';
        ctx.globalAlpha = alpha;
        ctx.lineWidth = 5 * (1 - t * 0.4);
        ctx.beginPath();
        ctx.moveTo(ef.x, ef.y);
        ctx.lineTo(ef.x2, ef.y2);
        ctx.stroke();
        ctx.restore();
      } else if (ef.kind === 'cluster_blast' && ef.x !== undefined && ef.y !== undefined) {
        const maxR = ef.radius ?? 44;
        const r = 10 + t * maxR;
        ctx.save();
        ctx.fillStyle = ef.color;
        ctx.globalAlpha = alpha * 0.32;
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, r, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FEF08A';
        ctx.globalAlpha = alpha * 0.65;
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, r * 0.52, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#FFFFFF';
        ctx.globalAlpha = alpha * 0.9;
        ctx.lineWidth = 2.6 * (1 - t * 0.5);
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (ef.kind === 'electric_arc' && ef.lanes && ef.lanes.length >= 2) {
        const sorted = [...ef.lanes].sort((a, b) => a - b);
        const x1 = centers[sorted[0]] - laneW * 0.44;
        const x2 = centers[sorted[sorted.length - 1]] + laneW * 0.44;
        const ey = ef.y ?? HERO_Y - 12;
        ctx.save();
        // Translucent electric band
        ctx.fillStyle = '#38BDF8';
        ctx.globalAlpha = alpha * 0.25;
        ctx.fillRect(x1, ey - 22, x2 - x1, 44);
        // Outer arc glow
        ctx.strokeStyle = '#38BDF8';
        ctx.globalAlpha = alpha * 0.6;
        ctx.lineWidth = 10 * (1 - t * 0.4);
        ctx.beginPath();
        const segs = 12;
        for (let s = 0; s <= segs; s++) {
          const px = x1 + ((x2 - x1) * s) / segs;
          const py = ey + (s % 2 === 0 ? -9 : 9) * (1 - t * 0.35);
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        // Crisp white lightning core
        ctx.strokeStyle = '#FFFFFF';
        ctx.globalAlpha = alpha;
        ctx.lineWidth = 2.8;
        ctx.stroke();
        ctx.restore();
      } else if (
        ef.kind === 'gravity_push_wave' &&
        ef.x !== undefined &&
        ef.y !== undefined &&
        ef.x2 !== undefined &&
        ef.y2 !== undefined
      ) {
        ctx.save();
        const r = 16 + t * 52;
        ctx.strokeStyle = '#C084FC';
        ctx.globalAlpha = alpha * 0.7;
        ctx.lineWidth = 4 * (1 - t * 0.5);
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#F5D0FE';
        ctx.globalAlpha = alpha * 0.85;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(ef.x, ef.y);
        ctx.lineTo(ef.x2, ef.y2);
        ctx.stroke();
        ctx.restore();
      } else if (
        ef.kind === 'heal_ring' &&
        ef.x !== undefined &&
        ef.y !== undefined
      ) {
        const r = 18 + t * 145;
        ctx.save();
        ctx.fillStyle = '#34D399';
        ctx.globalAlpha = alpha * 0.16;
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, r, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#6EE7B7';
        ctx.globalAlpha = alpha * 0.92;
        ctx.lineWidth = 3.8 * (1 - t * 0.5);
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, r, 0, Math.PI * 2);
        ctx.stroke();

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
        // 2-проходная молния без shadowBlur: широкий полупрозрачный ореол + чёткое белое ядро 1.5px
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(ef.points[0].x, ef.points[0].y);
        for (let k = 1; k < ef.points.length; k++) {
          const prev = ef.points[k - 1];
          const curr = ef.points[k];
          if (!prev || !curr) continue;
          const midX = (prev.x + curr.x) * 0.5 + (Math.random() * 14 - 7);
          const midY = (prev.y + curr.y) * 0.5 + (Math.random() * 14 - 7);
          ctx.lineTo(midX, midY);
          ctx.lineTo(curr.x, curr.y);
        }
        ctx.strokeStyle = ef.color;
        ctx.globalAlpha = alpha * 0.25;
        ctx.lineWidth = 6;
        ctx.stroke();

        ctx.strokeStyle = '#FFFFFF';
        ctx.globalAlpha = alpha;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      } else if (ef.kind === 'gravity_wave') {
        const xPos = t * WORLD_W;
        ctx.save();
        ctx.fillStyle = '#34D399';
        ctx.globalAlpha = alpha * 0.14;
        ctx.fillRect(xPos - 45, 0, 90, BASTION_Y);
        ctx.globalAlpha = alpha * 0.34;
        ctx.fillRect(xPos - 22, 0, 44, BASTION_Y);
        ctx.fillStyle = '#A7F3D0';
        ctx.globalAlpha = alpha * 0.52;
        ctx.fillRect(xPos - 6, 0, 12, BASTION_Y);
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
      } else if (ef.kind === 'cleanse_wave' && ef.x !== undefined && ef.y !== undefined) {
        const r = 14 + t * 115;
        ctx.save();
        ctx.strokeStyle = 'rgba(45, 212, 191, 0.25)';
        ctx.globalAlpha = alpha * 0.9;
        ctx.lineWidth = 10 * (1 - t * 0.45);
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#2DD4BF';
        ctx.globalAlpha = alpha * 0.95;
        ctx.lineWidth = 4.6 * (1 - t * 0.5);
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#99F6E4';
        ctx.globalAlpha = alpha * 0.7;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, Math.max(8, r * 0.65), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (ef.kind === 'sapper_blast' && ef.x !== undefined && ef.y !== undefined) {
        const radius = 20 + t * 136;
        ctx.save();
        ctx.fillStyle = '#F43F5E';
        ctx.globalAlpha = alpha * 0.2;
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#F97316';
        ctx.globalAlpha = alpha * 0.38;
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, radius * 0.62, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FEF08A';
        ctx.globalAlpha = alpha * 0.65;
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, radius * 0.28, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#FB7185';
        ctx.globalAlpha = alpha * 0.95;
        ctx.lineWidth = 6 * (1 - t * 0.55);
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, radius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#FDE047';
        ctx.globalAlpha = alpha * 0.85;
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
        ctx.strokeStyle = ef.color || '#2DD4BF';
        ctx.globalAlpha = alpha * 0.32;
        ctx.lineWidth = 12 * (1 - t * 0.45);
        ctx.beginPath();
        ctx.moveTo(ef.x, ef.y);
        ctx.lineTo(ef.x2, ef.y2);
        ctx.stroke();

        ctx.globalAlpha = alpha;
        ctx.strokeStyle = ef.color || '#2DD4BF';
        ctx.lineWidth = 6.2 * (1 - t * 0.45);
        ctx.beginPath();
        ctx.moveTo(ef.x, ef.y);
        ctx.lineTo(ef.x2, ef.y2);
        ctx.stroke();

        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 2.4 * (1 - t * 0.35);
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
        // Грави-колодец через предрендеренный offscreen-спрайт (без покадрового createRadialGradient)
        const invT = 1 - t;
        const gwSprite = getGravityWellSprite();
        ctx.save();
        ctx.translate(ef.x, ef.y);
        ctx.rotate(t * 4.2);
        ctx.globalAlpha = alpha * 0.92;
        if (gwSprite) {
          ctx.drawImage(gwSprite, -54, -54, 108, 108);
        }

        ctx.strokeStyle = '#FCE7F3';
        ctx.globalAlpha = alpha * 0.85;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, 8 + invT * 24, -t * 7, -t * 7 + Math.PI * 1.3);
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
    // Crisp layered drone aura (zero shadowBlur)
    ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.fill();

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
