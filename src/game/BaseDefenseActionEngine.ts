import { soundEngine } from '../audio/soundEngine';
import { musicEngine } from '../audio/musicEngine';
import { isScreenShakeEnabled } from '../utils/screenShakeSettings';
import { getWeaponById } from '../data/campaign';
import { getBaseSiegeRewards } from '../data/baseConfig';
import { getGridStructureById } from '../data/baseGridConfig';
import { getGarrisonBonuses, getTechProtocolBonuses } from '../data/resourceSinks';
import { applyDiamondWeaponUpgrades } from '../data/diamondWeaponUpgrades';
import { getHeroSkinById } from '../data/exoticWeaponsAndSkins';
import { computePlayerCombatProfile } from '../utils/dailyRiftScaling';
import { drawGuardianHeroUnit } from '../render/heroRenderer';
import { drawEnergyWall25D } from '../render/base25DPrimitives';
import {
  drawBaseStructureCanvas,
  drawCitadelHeroUnit,
} from '../render/baseBuildingsRenderer';
import { preloadBuildingSprites } from '../render/buildingSprites';
import { preloadHeroSprites } from '../render/heroSprites';
import {
  drawEnemyProjectile,
  drawEnemyShip,
} from '../render/enemyShipsRenderer';
import { getSingularityVortexSprite } from '../render/vfxSprites';
import {
  BASE_DEFENSE_ULTS,
  BaseDefenseUltId,
  getBaseDefenseUltById,
  getUltLabOmegaBonuses,
  getUnlockedBaseDefenseUlts,
  resolveSelectedBaseDefenseUlt,
} from '../data/baseDefenseUlts';
import {
  SiegeBossArchetypeId,
  drawSiegeBossModel,
  isSiegeBossLevel,
  resolveSiegeBossForLevel,
} from '../data/siegeBosses';
import { computeBuildingMasteryBonuses } from '../data/buildingMasteryBuffs';
import {
  BaseDefenseOutcome,
  EnemyType,
  GridStructureId,
  PlayerProgress,
  WeaponDef,
} from '../types/game';

// Expanded +40% tactical arena so all base buildings fit with wide maneuver corridors
export const BDA_WORLD_W = 920;
export const BDA_WORLD_H = 1400;

export type ActionEnemyKind =
  | 'scout'
  | 'shieldbearer'
  | 'sapper'
  | 'phase_jumper'
  | 'juggernaut'
  | 'assassin'
  | 'miniboss'
  | 'boss';

export type ActionUltimateId = BaseDefenseUltId;

export const ACTION_ULTIMATES = BASE_DEFENSE_ULTS;

interface HeroUltState {
  activeUltId: BaseDefenseUltId | null;
  phase: 'charge' | 'active' | 'cooldown_vent';
  elapsed: number;
  duration: number;
  aimAngle: number;
  recoilOffset: number;
  absorbedBullets: number;
  anchorX: number;
  anchorY: number;
  spinAngle: number;
  podOpenRatio: number;
}

interface UltTether {
  targetX: number;
  targetY: number;
  life: number;
  maxLife: number;
  color: string;
  accent: string;
}

interface UltBeaconState {
  phase: 'flying' | 'burning';
  startX: number;
  startY: number;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  flightElapsed: number;
  flightDuration: number;
  tickCd: number;
}

interface UltLightningArc {
  points: Array<{ x: number; y: number }>;
  life: number;
  maxLife: number;
  color: string;
}

interface UltMissile {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  fanDuration: number;
  life: number;
  damage: number;
  splashRadius: number;
  trail: Array<{ x: number; y: number }>;
}

interface UltSingularityState {
  phase: 'flying' | 'active';
  x: number;
  y: number;
  vx: number;
  vy: number;
  flightTime: number;
  radius: number;
  tickCd: number;
}

interface UltDrone {
  id: number;
  orbitIndex: number;
  x: number;
  y: number;
  angle: number;
  fireCd: number;
  interceptCd: number;
  zapTarget?: { x: number; y: number; life: number } | null;
}

interface UltSteamPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
  color: string;
}

interface UltFrostMark {
  x: number;
  y: number;
  r: number;
  life: number;
  maxLife: number;
}

interface CoverBuilding {
  uid: string;
  defId: GridStructureId;
  name: string;
  x: number; // center x
  y: number; // center y
  w: number;
  h: number;
  level: number;
  specId?: 'a' | 'b';
  hp: number;
  maxHp: number;
  shieldHp?: number;
  maxShieldHp?: number;
  hasShield?: boolean;
  overclocked?: boolean;
  rangeBonusMult?: number;
  fillRatio?: number;
  alive: boolean;
  destroyed?: boolean;
  destroyedAt?: number;
  isCommandCenter: boolean;
  isTurret: boolean;
  isWall?: boolean;
  isTrap?: boolean;
  trapTriggered?: boolean;
  clusterId?: number;
  turretKind?: 'turret' | 'laser' | 'mortar' | 'cryo' | 'flame' | 'rail' | 'tesla' | 'inferno';
  attackDamage?: number;
  attackRate?: number;
  attackRangePx?: number;
  beamTargetId?: number;
  beamRampSec?: number;
  beamEndX?: number;
  beamEndY?: number;
  beamTimer?: number;
  fireCd: number;
  frozenTimer?: number;
  aimAngle: number;
  hitFlash: number;
  muzzleFlash: number;
  accent: string;
}

interface MiniHeroUnit {
  uid: string;
  kind: 'titan' | 'valkyrie' | 'nova';
  name: string;
  level: number;
  specId?: 'a' | 'b';
  x: number;
  y: number;
  homeX: number;
  walkPhase?: number;
  moveBlend?: number;
  facingLeft?: boolean;
  homeY: number;
  aimAngle: number;
  fireCd: number;
  abilityCd: number;
  muzzleFlash: number;
  accent: string;
}

interface ActionEnemy {
  id: number;
  kind: ActionEnemyKind;
  renderType: EnemyType | 'base_siege_boss';
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  headingAngle: number;
  radius: number;
  hp: number;
  maxHp: number;
  shield?: number;
  maxShield?: number;
  speed: number;
  bulletDamage: number;
  contactDamage: number;
  fireCd: number;
  patternIdx: number;
  stunTimer: number;
  slowTimer: number;
  hitFlash: number;
  muzzleFlash: number;
  meleeFlash?: number;
  meleeCd?: number;
  recoilOffset: number;
  sapperWarned?: boolean;
  sapperBounceCd?: number;
  dashTelegraphTimer?: number;
  dashTelegraphX?: number;
  dashTelegraphY?: number;
  dashTrailX?: number;
  dashTrailY?: number;
  dashTrailTimer?: number;
  isBoss: boolean;
  isMiniBoss?: boolean;
  isMeleeBoss?: boolean;
  dashCd?: number;
  siegeBossArchetype?: SiegeBossArchetypeId;
  isOmegaBoss?: boolean;
  bossUltName?: string;
  bossUltCd?: number;
  bossUltPhase?: 'idle' | 'telegraph' | 'active';
  bossUltTimer?: number;
  bossUltDuration?: number;
  bossUltTargetX?: number;
  bossUltTargetY?: number;
  bossUltAngle?: number;
  bossUltTickCd?: number;
  bossUltLines?: Array<{ x1: number; y1: number; x2: number; y2: number }>;
  bossUltZones?: Array<{ x: number; y: number; r: number }>;
  bossUltStep?: number;
  color: string;
  accent: string;
  telegraphTimer: number;
  telegraphAngle: number;
}

interface GroundHazard {
  id: number;
  x: number;
  y: number;
  radius: number;
  timer: number;
  maxTimer: number;
  damage: number;
  color: string;
  kind?: 'poison_pool' | 'cryo_field' | 'fire_pool';
  tickCd?: number;
  buildingTickCd?: number;
}

interface PendingEnemyBurst {
  enemyId: number;
  delay: number;
  kind: 'spiral_arm' | 'cross_fan';
  baseAngle: number;
  stepIdx: number;
  bulletDamage: number;
  speed: number;
  color: string;
}

interface Projectile {
  id: number;
  fromPlayer: boolean;
  projKind: 'plasma' | 'sniper_bolt' | 'mortar_shell' | 'boss_orb' | 'cluster_shell' | 'poison_capsule';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  color: string;
  life: number;
  pierceLeft: number;
  splashRadius: number;
  splashMult: number;
  bouncesLeft?: number;
  homing?: boolean;
  ignoresWalls?: boolean;
  applyCryoSlow?: boolean;
  shootable?: boolean;
  clusterSplitTimer?: number;
  clusterShards?: number;
  isPoisonCapsule?: boolean;
  poisonRadius?: number;
  slowedByStasis?: boolean;
  poisonDuration?: number;
  singularityPull?: boolean;
  hitIds: number[];
}

interface MiniSingularity2D {
  x: number;
  y: number;
  radius: number;
  pullRadius: number;
  timer: number;
  maxTimer: number;
  tickCd: number;
  tickDmg: number;
  remainingBudget: number;
  pulse: number;
  angle: number;
  color: string;
}

interface PickupOrb {
  id: number;
  x: number;
  y: number;
  kind: 'heal' | 'overdrive';
  life: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface DashGhost {
  x: number;
  y: number;
  angle: number;
  life: number;
  maxLife: number;
}

interface DecoyTrap {
  id: number;
  state: 'flying' | 'active';
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  x: number;
  y: number;
  flightTimer: number;
  flightDuration: number;
  lifeTimer: number;
  maxLife: number;
  hp: number;
  maxHp: number;
  aggroRadius: number;
  hitFlash: number;
}

interface ThrownBomb {
  id: number;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  x: number;
  y: number;
  flightTimer: number;
  flightDuration: number;
  radius: number;
  damage: number;
}

export interface BaseDefenseActionHud {
  siegeLevel: number;
  waveIndex: number;
  totalWaves: number;
  enemiesRemaining: number;
  ccHp: number;
  ccMaxHp: number;
  structuresAlive: number;
  structuresTotal: number;
  heroHp: number;
  heroMaxHp: number;
  heroShield: number;
  heroMaxShield: number;
  heroLives: number;
  heroMaxLives: number;
  heroRespawnTimer: number;
  dashCooldown: number;
  dashMaxCooldown: number;
  shieldCooldown: number;
  shieldMaxCooldown: number;
  shieldActiveTimer: number;
  trapCooldown: number;
  trapMaxCooldown: number;
  bombCooldown: number;
  bombMaxCooldown: number;
  overdriveCharge: number;
  overdriveActiveTimer: number;
  ultimateId: ActionUltimateId;
  unlockedUltimateIds: ActionUltimateId[];
  ultLabLevel: number;
  ultPhase: 'idle' | 'charge' | 'active' | 'cooldown_vent';
  ultAbsorbedBullets: number;
  boss: {
    name: string;
    hp: number;
    maxHp: number;
    isMiniBoss?: boolean;
    ultName?: string;
    ultTelegraphing?: boolean;
    isOmega?: boolean;
  } | null;
  bannerText: string;
  elapsedSec: number;
  overviewZoom?: boolean;
}

export class BaseDefenseActionEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private progress: PlayerProgress;
  private onHudUpdate: (hud: BaseDefenseActionHud) => void;
  private onFinish: (outcome: BaseDefenseOutcome) => void;

  private rafId: number | null = null;
  private lastTs = 0;
  private elapsedSec = 0;
  private paused = false;
  private speedMult: 1 | 2 = 1;
  private finished = false;
  private hudThrottle = 0;
  private idCounter = 1;

  // Strict hero-centered camera state (in world coords)
  private camX = BDA_WORLD_W / 2;
  private overviewZoom = false;
  private camY = BDA_WORLD_H - 190;

  // Player combat profile & weapon
  private weapon: WeaponDef;
  private heroEffectiveDps = 90;
  private heroShotDamage = 28;
  private heroFireRate = 3.0;
  private heroCritChance = 0.12;
  private heroCritMult = 2.0;

  // Hero state (Soul Knight style)
  private heroX = BDA_WORLD_W / 2;
  private heroY = BDA_WORLD_H - 190;
  private readonly heroRadius = 12.5;
  private readonly heroHurtboxRadius = 9.5; // ~76% of visual radius for fair bullet-hell dodging
  private heroAimAngle = -Math.PI / 2;
  private heroHp = 140;
  private heroMaxHp = 140;
  private heroShield = 60;
  private heroMaxShield = 60;
  private heroShieldRegenDelay = 0;
  private readonly heroShieldRegenWait = 4.3; // +0.8s longer wait before shield regen
  private heroLives = 3;
  private readonly heroMaxLives = 3;
  private heroRespawnTimer = 0;
  private heroInvulnTimer = 1.0;
  private heroSlowTimer = 0;
  private heroHitFlash = 0;
  private heroFireCd = 0;
  private heroMuzzleFlash = 0;
  private heroRecoil = 0;

  // Movement & Dash input (never reset by collisions!)
  private joyX = 0;
  private joyY = 0;
  private heroVelX = 0;
  private heroVelY = 0;
  private lastMoveX = 0;
  private lastMoveY = -1;
  private dashTimer = 0;
  private dashDirX = 0;
  private dashDirY = -1;
  private dashCooldown = 0;
  private dashMaxCooldown = 4.5;
  private dashReadyFlash = 0;

  // Tactical Skill 2: Energy Shield (CD 10s, duration 3.5s)
  private shieldCooldown = 0;
  private shieldMaxCooldown = 10.0;
  private activeShieldTimer = 0;
  private readonly activeShieldMaxDuration = 3.5;
  private activeShieldHp = 0;
  private activeShieldMaxHp = 1;
  private activeShieldFlash = 0;

  // Tactical Skill 3: Decoy Trap with Swipe Aiming (CD 12s, life 6.5s)
  private trapCooldown = 0;
  private trapMaxCooldown = 12.0;
  private trapAimActive = false;
  private trapAimNormX = 0;
  private trapAimNormY = -1;
  private trapAimStrength = 0.55;
  private activeTraps: DecoyTrap[] = [];

  // Tactical Skill 4: AoE Bomb with Swipe Aiming (CD 10.5s, blast radius 122px)
  private bombCooldown = 0;
  private bombMaxCooldown = 10.5;
  private bombAimActive = false;
  private bombAimNormX = 0;
  private bombAimNormY = -1;
  private bombAimStrength = 0.6;
  private activeBombs: ThrownBomb[] = [];
  private blastWaves: Array<{ x: number; y: number; r: number; maxR: number; life: number; maxLife: number; color: string }> = [];

  private ultimateId: ActionUltimateId = 'circular_barrage';
  private unlockedUltimateIds: ActionUltimateId[] = ['circular_barrage'];
  private ultLabLevel = 1;
  private ultPowerMult = 1.0;
  private ultChargeReqMult = 1.0;

  private heroUltState: HeroUltState = {
    activeUltId: null,
    phase: 'active',
    elapsed: 0,
    duration: 0,
    aimAngle: -Math.PI / 2,
    recoilOffset: 0,
    absorbedBullets: 0,
    anchorX: BDA_WORLD_W / 2,
    anchorY: BDA_WORLD_H - 190,
    spinAngle: 0,
    podOpenRatio: 0,
  };

  // Hero-coupled Ultimate transient states (zero shadowBlur)
  private ultTickCd = 0;
  private ultSubCount = 0;
  private ultShieldRestoredAcc = 0;
  private ultAegisShieldTimer = 0;
  private ultAegisShieldHp = 0;
  private ultAegisShieldFlash = 0;
  private ultSupernovaTrailTimer = 0;
  private ultShatteredIds = new Set<number>();
  private ultTethers: UltTether[] = [];
  private ultBeacon: UltBeaconState | null = null;
  private ultLightningArcs: UltLightningArc[] = [];
  private mortarArcs: Array<{
    sx: number;
    sy: number;
    tx: number;
    ty: number;
    t: number;
    dur: number;
    dmg: number;
    splash: number;
    color: string;
  }> = [];
  private turretPulses: Array<{
    x: number;
    y: number;
    r: number;
    maxR: number;
    life: number;
    maxLife: number;
    color: string;
  }> = [];
  private nanoRepairCd = 3.5;
  private novaHealCd = 2.8;
  private lastTrapRearmWave = 1;
  private hasEarlyWarningRadar = false;
  private ultMissiles: UltMissile[] = [];
  private ultSingularity: UltSingularityState | null = null;
  private ultDrones: UltDrone[] = [];
  private ultSteamPuffs: UltSteamPuff[] = [];
  private ultFrostMarks: UltFrostMark[] = [];
  private ultSyncPulseTimer = 0;
  private ultBeamTickCd = 0;
  private groundHazards: GroundHazard[] = [];
  private pendingBursts: PendingEnemyBurst[] = [];
  private bossRamHitUids = new Set<string>();

  // Overdrive & Garrison / Tech Protocols meta bonuses
  private overdriveCharge = 0;
  private overdriveActiveTimer = 0;
  private garrisonDmgMult = 1.0;
  private garrisonSpeedMult = 1.0;
  private garrisonFortHpMult = 1.0;
  private garrisonDmgReduction = 0;
  private protocolTrapMult = 1.0;
  private protocolUltChargeMult = 1.0;
  private protocolReviveMult = 1.0;
  private protocolPerimeterRepairPct = 0;
  private perimeterRepairTimer = 5.0;

  // Hero weapon visual telemetry & Command Center alert pin
  private heroBarrelHeat = 0;
  private heroBarrelSpin = 0;
  private heroVoidRampStacks = 0;
  private ccDamageFlash = 0;
  private ultSecondWaveFired = false;

  // Lightweight BFS/Dijkstra Flow-Field (20x31 grid, cell = 46px)
  private static readonly FLOW_CELL = 46;
  private readonly flowCols = Math.ceil(BDA_WORLD_W / BaseDefenseActionEngine.FLOW_CELL);
  private readonly flowRows = Math.ceil(BDA_WORLD_H / BaseDefenseActionEngine.FLOW_CELL);
  private flowDist: Float32Array = new Float32Array(
    Math.ceil(BDA_WORLD_W / BaseDefenseActionEngine.FLOW_CELL) *
      Math.ceil(BDA_WORLD_H / BaseDefenseActionEngine.FLOW_CELL)
  );
  private flowDirty = true;

  // Cached canvas gradients (zero per-frame allocations)
  private cachedBgGrad: CanvasGradient | null = null;
  private cachedBreachGrad: CanvasGradient | null = null;
  private cachedUltAuraGrad: CanvasGradient | null = null;
  private cachedUltAuraColor = '';

  // Arena entities
  private static readonly MAX_PARTICLES = 120;
  private static readonly MAX_FLOATING_TEXTS = 25;
  private static readonly MAX_MINI_SINGULARITIES = 3;
  private particleRingIdx = 0;
  private floatingTextRingIdx = 0;
  private weaponShakeCooldown = 0;
  private miniSingularities: MiniSingularity2D[] = [];
  private buildings: CoverBuilding[] = [];
  private miniHeroes: MiniHeroUnit[] = [];
  private enemies: ActionEnemy[] = [];
  private projectiles: Projectile[] = [];
  private pickups: PickupOrb[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private dashGhosts: DashGhost[] = [];

  // Wave management
  private siegeLevel = 1;
  private totalWaves = 3;
  private waveIndex = 0;
  private spawnQueue: Array<{ kind: ActionEnemyKind; delay: number }> = [];
  private spawnTimer = 0;
  private wavePauseTimer = 0.55;
  private heroTrail: Array<{ x: number; y: number; life: number; maxLife: number }> = [];
  private heroTrailEmitCd = 0;
  private bannerText = 'ПРИГОТОВЬТЕСЬ К ОСАДЕ';
  private bannerTimer = 2.0;
  private enemiesDefeated = 0;
  private bossDefeated = false;
  private waveEventLabel = '';

  private screenShake = 0;

  constructor(
    canvas: HTMLCanvasElement,
    progress: PlayerProgress,
    onHudUpdate: (hud: BaseDefenseActionHud) => void,
    onFinish: (outcome: BaseDefenseOutcome) => void
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    this.ctx = ctx;
    this.progress = progress;
    this.onHudUpdate = onHudUpdate;
    this.onFinish = onFinish;

    this.siegeLevel = Math.max(1, progress.base?.siegeLevel || 1);
    this.totalWaves = isSiegeBossLevel(this.siegeLevel) ? 4 : 3;
    preloadBuildingSprites();
    preloadHeroSprites();

    // Resolve player weapon & profile
    this.weapon = applyDiamondWeaponUpgrades(
      getWeaponById(progress.selectedWeapon),
      progress.diamondWeaponLevels
    );
    const profile = computePlayerCombatProfile(progress);

    // Resolve Garrison & Tech Protocol bonuses (real progression in Siege!)
    const garrison = getGarrisonBonuses(progress.garrison);
    const protocols = getTechProtocolBonuses(progress.techProtocols);
    this.garrisonDmgMult = garrison.defenseDamageMult;
    this.garrisonSpeedMult = garrison.defenseAttackSpeedMult;
    this.garrisonFortHpMult = garrison.fortificationHpMult;
    this.garrisonDmgReduction = garrison.damageReduction;
    this.protocolTrapMult = protocols.consumableAndTrapMult;
    this.protocolUltChargeMult = protocols.siegeUltChargeMult;
    this.protocolReviveMult = protocols.heroReviveTimeMult;
    this.protocolPerimeterRepairPct = protocols.perimeterRepairPctPer5s;

    this.heroEffectiveDps = Math.max(55, profile.effectiveDps * garrison.defenseDamageMult);
    this.heroFireRate = Math.max(1.2, Math.min(8.5, 2.8 * this.weapon.fireRateMult * garrison.defenseAttackSpeedMult));
    this.heroShotDamage = Math.max(14, (this.heroEffectiveDps / this.heroFireRate) * 0.92);
    this.heroCritChance = Math.min(0.68, 0.1 + (this.weapon.baseCritBonus || 0) + protocols.critChance);
    this.heroCritMult = Math.max(1.6, this.weapon.critDamageMult || 2.0);

    // Hero HP & Shield scaled by Garrison Nano-Armor & Tech Protocol Hero Nano-Revive
    this.heroMaxHp = Math.round(140 * garrison.defenseHeroHpMult * protocols.heroMaxHpMult);
    this.heroHp = this.heroMaxHp;
    this.heroMaxShield = Math.round(60 * protocols.heroShieldMult);
    this.heroShield = this.heroMaxShield;

    // Apply Tech Protocol consumable_trap_amp CD reduction to all 4 tactical skills
    const cdMult = protocols.siegeSkillCdMult;
    this.dashMaxCooldown = Number((4.5 * cdMult).toFixed(2));
    this.shieldMaxCooldown = Number((10.0 * cdMult).toFixed(2));
    this.trapMaxCooldown = Number((12.0 * cdMult).toFixed(2));
    this.bombMaxCooldown = Number((10.5 * cdMult).toFixed(2));

    // Resolve Ult Lab (consumables_workshop) level, unlocked Ults, Omega & Mastery bonuses
    const ultLabItem = (progress.base?.gridItems || []).find((i) => i.defId === 'consumables_workshop');
    this.ultLabLevel = Math.max(0, ultLabItem?.level || 0);
    const unlockedDefs = getUnlockedBaseDefenseUlts(this.ultLabLevel);
    this.unlockedUltimateIds = unlockedDefs.map((u) => u.id);
    this.ultimateId = resolveSelectedBaseDefenseUlt(progress.base?.selectedBaseDefenseUlt, this.ultLabLevel);

    const omega = getUltLabOmegaBonuses(this.ultLabLevel);
    const mastery = computeBuildingMasteryBonuses(progress.buildingMasteryBuffs);
    const specPower = ultLabItem?.specId === 'b' ? 1.15 : 1.0;
    const specCharge = ultLabItem?.specId === 'a' ? 0.88 : 1.0;
    const masteryPower = mastery.baseConsumablePowerMult || 1.0;
    const masteryCharge = Math.max(0.75, 1 - (mastery.baseConsumableCraftDiscount || 0));
    this.ultPowerMult = omega.powerMult * specPower * masteryPower;
    this.ultChargeReqMult = Math.max(0.55, (omega.chargeReqMult * specCharge * masteryCharge) / Math.max(1, this.protocolUltChargeMult));

    this.buildAdaptiveArena();
    this.emitHud();
  }

  private buildAdaptiveArena() {
    this.buildings = [];
    this.miniHeroes = [];

    // Per-run random PRNG seed so every Siege launch generates a fresh organic map
    let seed =
      ((Date.now() & 0xffffffff) ^
        Math.floor(Math.random() * 0x7fffffff) ^
        Math.imul(this.siegeLevel + 17, 2654435761)) >>>
      0;
    const rng = () => {
      seed = (seed + 0x6d2b79f5) >>> 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const randRange = (min: number, max: number) => min + rng() * (max - min);
    const randInt = (min: number, max: number) => Math.floor(randRange(min, max + 0.999));

    const ccLv = Math.max(1, this.progress.base?.buildings?.command_center || 1);
    const fortMult = 1 + Math.min(0.45, Math.max(0, this.garrisonFortHpMult - 1) * 0.45);
    const ccDef = getGridStructureById('command_center');
    const ccRealHp = Math.round(
      (ccDef.hpBase + Math.max(0, ccLv - 1) * (ccDef.hpPerLevel || 180)) * fortMult
    );
    const ccMaxHp = Math.max(900, ccRealHp);

    const ccItem = (this.progress.base?.gridItems || []).find((i) => i.defId === 'command_center');
    const allGridItems = this.progress.base?.gridItems || [];

    // Real player 30×30 base transfer: map player's actual building coordinates directly onto the Defense arena!
    if (allGridItems.length > 0 && ccItem) {
      const BDA_CELL = 26;
      const ccGridCx = ccItem.x + (ccItem.width || 3) / 2;
      const ccGridCy = ccItem.y + (ccItem.height || 3) / 2;

      // Compute bounding box of player's base so the entire fortress fits cleanly below the top spawn strip (y >= 210)
      let minGx = ccItem.x;
      let maxGx = ccItem.x + (ccItem.width || 3);
      let minGy = ccItem.y;
      let maxGy = ccItem.y + (ccItem.height || 3);
      for (const it of allGridItems) {
        const wCells = it.width || getGridStructureById(it.defId).size || 1;
        const hCells = it.height || getGridStructureById(it.defId).size || 1;
        if (it.x < minGx) minGx = it.x;
        if (it.x + wCells > maxGx) maxGx = it.x + wCells;
        if (it.y < minGy) minGy = it.y;
        if (it.y + hCells > maxGy) maxGy = it.y + hCells;
      }
      const spanX = Math.max(6, maxGx - minGx);
      const spanY = Math.max(6, maxGy - minGy);
      const usableW = BDA_WORLD_W - 88;
      const usableH = BDA_WORLD_H - 270; // reserve top 200px for enemy waves + 70px bottom margin
      const cellPx = Math.max(16, Math.min(BDA_CELL, usableW / spanX, usableH / spanY));
      const baseCenterGx = (minGx + maxGx) / 2;
      const baseCenterGy = (minGy + maxGy) / 2;
      const worldCenterX = BDA_WORLD_W / 2;
      const worldCenterY = 205 + usableH / 2;

      const mapToWorld = (gx: number, gy: number, wCells: number, hCells: number) => ({
        x: worldCenterX + (gx + wCells / 2 - baseCenterGx) * cellPx,
        y: worldCenterY + (gy + hCells / 2 - baseCenterGy) * cellPx,
        w: Math.max(18, Math.round(wCells * cellPx)),
        h: Math.max(18, Math.round(hCells * cellPx)),
      });

      const ccMapped = mapToWorld(ccItem.x, ccItem.y, ccItem.width || 3, ccItem.height || 3);
      const ccW = Math.max(66, Math.min(112, ccMapped.w));
      const ccH = Math.max(66, Math.min(112, ccMapped.h));

      this.buildings.push({
        uid: 'command_center',
        defId: 'command_center',
        name: 'Командный Центр',
        x: ccMapped.x,
        y: ccMapped.y,
        w: ccW,
        h: ccH,
        level: ccLv,
        specId: ccItem.specId,
        hp: ccMaxHp,
        maxHp: ccMaxHp,
        alive: true,
        destroyed: false,
        isCommandCenter: true,
        isTurret: false,
        clusterId: 0,
        fireCd: 0,
        aimAngle: -Math.PI / 2,
        hitFlash: 0,
        muzzleFlash: 0,
        accent: '#2DD4BF',
      });

      // Position Hero right in front of the player's Command Center
      this.heroX = ccMapped.x;
      this.heroY = Math.max(210, ccMapped.y - ccH * 0.5 - 32);
      this.camX = this.heroX;
      this.camY = Math.min(BDA_WORLD_H - 120, this.heroY + 26);

      const otherItems = allGridItems.filter((i) => i.defId !== 'command_center');
      this.hasEarlyWarningRadar = otherItems.some((i) => i.defId === 'early_warning_radar');

      const seenHeroKinds = new Set<string>();
      let cid = 1;
      for (const item of otherItems) {
        const def = getGridStructureById(item.defId);
        const wCells = item.width || def.size || 1;
        const hCells = item.height || def.size || 1;
        const mapped = mapToWorld(item.x, item.y, wCells, hCells);

        // Hero Posts -> spawn deduplicated companion heroes at their real post positions
        if (
          item.defId === 'hero_post_titan' ||
          item.defId === 'hero_post_valkyrie' ||
          item.defId === 'hero_post_nova'
        ) {
          const kind =
            item.defId === 'hero_post_titan'
              ? 'titan'
              : item.defId === 'hero_post_valkyrie'
                ? 'valkyrie'
                : 'nova';
          if (!seenHeroKinds.has(kind)) {
            seenHeroKinds.add(kind);
            this.miniHeroes.push({
              uid: item.uid,
              kind,
              name: kind === 'titan' ? 'Титан' : kind === 'valkyrie' ? 'Валькирия' : 'Нова',
              level: Math.max(1, item.level || 1),
              specId: item.specId,
              x: mapped.x,
              y: mapped.y,
              homeX: mapped.x,
              homeY: mapped.y,
              aimAngle: -Math.PI / 2,
              fireCd: 0.4 + seenHeroKinds.size * 0.2,
              abilityCd: kind === 'titan' ? 5.0 : kind === 'nova' ? 4.0 : 3.5,
              muzzleFlash: 0,
              accent: kind === 'titan' ? '#F59E0B' : kind === 'valkyrie' ? '#E879F9' : '#34D399',
            });
          }
          continue;
        }

        // Traps
        if (item.defId === 'emp_mine' || item.defId === 'cryo_trap') {
          this.buildings.push({
            uid: item.uid,
            defId: item.defId,
            name: def.name,
            x: mapped.x,
            y: mapped.y,
            w: Math.max(20, mapped.w),
            h: Math.max(20, mapped.h),
            level: Math.max(1, item.level || 1),
            specId: item.specId,
            hp: 9999,
            maxHp: 9999,
            alive: true,
            isCommandCenter: false,
            isTurret: false,
            isTrap: true,
            trapTriggered: false,
            clusterId: cid++,
            fireCd: 0,
            aimAngle: -Math.PI / 2,
            hitFlash: 0,
            muzzleFlash: 0,
            accent: def.accent,
          });
          continue;
        }

        // Walls (all real player walls at their exact grid coordinates!)
        if (item.defId === 'energy_wall') {
          const wallHp = Math.max(
            200,
            Math.round((def.hpBase + Math.max(0, (item.level || 1) - 1) * (def.hpPerLevel || 45)) * fortMult)
          );
          this.buildings.push({
            uid: item.uid,
            defId: 'energy_wall',
            name: def.name,
            x: mapped.x,
            y: mapped.y,
            w: Math.max(18, mapped.w),
            h: Math.max(18, mapped.h),
            level: Math.max(1, item.level || 1),
            hp: wallHp,
            maxHp: wallHp,
            alive: true,
            destroyed: false,
            isCommandCenter: false,
            isTurret: false,
            isWall: true,
            clusterId: cid++,
            fireCd: 0,
            aimAngle: -Math.PI / 2,
            hitFlash: 0,
            muzzleFlash: 0,
            accent: '#38BDF8',
          });
          continue;
        }

        // Combat Turrets
        const isTurret =
          item.defId === 'turret_perimeter' ||
          item.defId === 'laser_tower' ||
          item.defId === 'mortar_battery' ||
          item.defId === 'cryo_tower' ||
          item.defId === 'flame_bunker' ||
          item.defId === 'rail_tower' ||
          item.defId === 'tesla_coil' ||
          item.defId === 'inferno_emitter';

        const rawMaxHp = (def.hpBase + Math.max(0, (item.level || 1) - 1) * (def.hpPerLevel || 40)) * fortMult;
        const maxHp = Math.max(200, Math.round(Number.isFinite(rawMaxHp) ? rawMaxHp : 280));

        if (isTurret) {
          const tk: CoverBuilding['turretKind'] =
            item.defId === 'laser_tower'
              ? 'laser'
              : item.defId === 'mortar_battery'
                ? 'mortar'
                : item.defId === 'cryo_tower'
                  ? 'cryo'
                  : item.defId === 'flame_bunker'
                    ? 'flame'
                    : item.defId === 'rail_tower'
                      ? 'rail'
                      : item.defId === 'tesla_coil'
                        ? 'tesla'
                        : item.defId === 'inferno_emitter'
                          ? 'inferno'
                          : 'turret';
          const lvMult = 1 + Math.max(0, (item.level || 1) - 1) * 0.18;
          const realDamage = Math.round((def.attackDamage || 22) * lvMult * (item.specId === 'b' ? 1.15 : 1));
          const realRate = (def.attackRate || 1.5) * (item.specId === 'a' ? 1.18 : 1);
          const realRangePx = Math.round((def.attackRange || 5) * 58);
          this.buildings.push({
            uid: item.uid,
            defId: item.defId,
            name: def.name,
            x: mapped.x,
            y: mapped.y,
            w: Math.max(36, Math.min(54, mapped.w)),
            h: Math.max(36, Math.min(54, mapped.h)),
            level: Math.max(1, item.level || 1),
            specId: item.specId,
            hp: maxHp,
            maxHp,
            alive: true,
            destroyed: false,
            isCommandCenter: false,
            isTurret: true,
            turretKind: tk,
            attackDamage: realDamage,
            attackRate: realRate,
            attackRangePx: realRangePx,
            clusterId: cid++,
            fireCd: 0.4 + rng() * 0.5,
            aimAngle: -Math.PI / 2,
            hitFlash: 0,
            muzzleFlash: 0,
            accent: def.accent,
          });
        } else {
          // Peaceful / Support buildings (dimmed cleanly in render so turrets, HQ & heroes pop!)
          this.buildings.push({
            uid: item.uid,
            defId: item.defId,
            name: def.name,
            x: mapped.x,
            y: mapped.y,
            w: Math.max(24, Math.min(54, mapped.w)),
            h: Math.max(24, Math.min(54, mapped.h)),
            level: Math.max(1, item.level || 1),
            specId: item.specId,
            fillRatio: 0.5,
            hp: maxHp,
            maxHp,
            alive: true,
            destroyed: false,
            isCommandCenter: false,
            isTurret: false,
            clusterId: cid++,
            fireCd: 0,
            aimAngle: -Math.PI / 2,
            hitFlash: 0,
            muzzleFlash: 0,
            accent: def.accent,
          });
        }
      }

      // Validate finite positive HP on all non-trap structures & apply initial building auras
      for (const b of this.buildings) {
        if (!b.isTrap) {
          if (!Number.isFinite(b.maxHp) || b.maxHp <= 0) b.maxHp = 280;
          if (!Number.isFinite(b.hp) || b.hp <= 0) b.hp = b.maxHp;
          b.destroyed = false;
        }
      }
      this.recalculateStructureAuras(true);
      this.computeFlowField();
      return;
    }

    const ccX = BDA_WORLD_W / 2;
    const ccY = BDA_WORLD_H - 84;
    // 1. Command Center strictly at the bottom center (square 112x112)
    this.buildings.push({
      uid: 'command_center',
      defId: 'command_center',
      name: 'Командный Центр',
      x: ccX,
      y: ccY,
      w: 112,
      h: 112,
      level: ccLv,
      specId: ccItem?.specId,
      hp: ccMaxHp,
      maxHp: ccMaxHp,
      alive: true,
      destroyed: false,
      isCommandCenter: true,
      isTurret: false,
      clusterId: 0,
      fireCd: 0,
      aimAngle: -Math.PI / 2,
      hitFlash: 0,
      muzzleFlash: 0,
      accent: '#2DD4BF',
    });

    // 2. Read ALL real player base structures (including emp_mine & cryo_trap!)
    const gridItems = (this.progress.base?.gridItems || []).filter(
      (i) => i.defId !== 'command_center'
    );
    const baseBuildingsCount = gridItems.length;

    const trapItems = gridItems.filter(
      (i) => i.defId === 'emp_mine' || i.defId === 'cryo_trap'
    );
    const turretItems = gridItems.filter(
      (i) =>
        i.defId === 'turret_perimeter' ||
        i.defId === 'laser_tower' ||
        i.defId === 'mortar_battery' ||
        i.defId === 'cryo_tower' ||
        i.defId === 'flame_bunker' ||
        i.defId === 'rail_tower' ||
        i.defId === 'tesla_coil' ||
        i.defId === 'inferno_emitter'
    );
    const heroPosts = gridItems.filter(
      (i) =>
        i.defId === 'hero_post_titan' ||
        i.defId === 'hero_post_valkyrie' ||
        i.defId === 'hero_post_nova'
    );
    const playerWalls = gridItems.filter(
      (i) => String(i.defId).includes('wall') || String(i.defId).includes('gate')
    );
    const maxPlayerWallLv = playerWalls.reduce((mx, w) => Math.max(mx, w.level), ccLv);
    const supportBuildings = gridItems.filter(
      (i) =>
        !turretItems.includes(i) &&
        !heroPosts.includes(i) &&
        !playerWalls.includes(i) &&
        !trapItems.includes(i)
    );
    this.hasEarlyWarningRadar = gridItems.some((i) => i.defId === 'early_warning_radar');

    // Wall count & HP scaling calibrated so a wall withstands ~4-6s of focused mob fire or 1-2 Sappers/Boss rams
    const wallBonusFromBase = Math.min(8, Math.floor(playerWalls.length * 0.5));
    const wallHpBonusMult = 1 + Math.min(0.28, playerWalls.length * 0.025);
    const targetWallSegments =
      baseBuildingsCount >= 19
        ? Math.min(34, randInt(22, 30) + wallBonusFromBase)
        : baseBuildingsCount >= 9
          ? Math.min(22, randInt(12, 18) + Math.floor(wallBonusFromBase * 0.6))
          : Math.min(12, randInt(6, 10) + Math.floor(wallBonusFromBase * 0.4));

    const wallHpBase = Math.max(
      220,
      Math.round((230 + Math.min(18, ccLv) * 16) * wallHpBonusMult * fortMult)
    );

    // Guarantee 2-3 clear vertical/meandering corridors (>= 176px wide = 2.2x largest Boss diameter 78px)
    const MIN_CLUSTER_GAP = 176;
    const corridorCount = rng() < 0.5 ? 2 : 3;
    const corridors: Array<{ baseX: number; amp: number; phase: number }> =
      corridorCount === 2
        ? [
            { baseX: randRange(235, 315), amp: randRange(22, 46), phase: rng() * Math.PI * 2 },
            { baseX: randRange(605, 685), amp: randRange(22, 46), phase: rng() * Math.PI * 2 },
          ]
        : [
            { baseX: randRange(155, 210), amp: randRange(16, 32), phase: rng() * Math.PI * 2 },
            { baseX: randRange(430, 490), amp: randRange(18, 36), phase: rng() * Math.PI * 2 },
            { baseX: randRange(710, 765), amp: randRange(16, 32), phase: rng() * Math.PI * 2 },
          ];

    const isInsideCorridor = (x: number, y: number, w: number): boolean => {
      for (const c of corridors) {
        const cx = c.baseX + Math.sin((y / BDA_WORLD_H) * Math.PI * 2 + c.phase) * c.amp;
        if (Math.abs(x - cx) < 88 + w * 0.5) return true;
      }
      return false;
    };

    let nextClusterId = 1;
    const canPlaceRect = (
      x: number,
      y: number,
      w: number,
      h: number,
      clusterId: number,
      allowCorridorEdge = false
    ): boolean => {
      // Keep arena border margin, top enemy spawn strip (y < 185), and bottom Command Center + Hero zone clear
      if (x - w * 0.5 < 52 || x + w * 0.5 > BDA_WORLD_W - 52) return false;
      if (y - h * 0.5 < 185 || y + h * 0.5 > BDA_WORLD_H - 225) return false;
      if (Math.hypot(x - ccX, y - ccY) < 180 + Math.max(w, h) * 0.5) return false;
      if (!allowCorridorEdge && isInsideCorridor(x, y, w)) return false;

      for (const b of this.buildings) {
        const sameCluster = b.clusterId === clusterId;
        const gap = sameCluster ? 2 : MIN_CLUSTER_GAP;
        const dx = Math.abs(x - b.x);
        const dy = Math.abs(y - b.y);
        if (dx < (w + b.w) * 0.5 + gap && dy < (h + b.h) * 0.5 + gap) {
          return false;
        }
      }
      return true;
    };

    const pushWallSegment = (
      x: number,
      y: number,
      w: number,
      h: number,
      clusterId: number,
      idx: number
    ) => {
      this.buildings.push({
        uid: `proc_wall_${clusterId}_${idx}`,
        defId: 'energy_wall',
        name: 'Энергостена',
        x,
        y,
        w,
        h,
        level: maxPlayerWallLv,
        hp: wallHpBase,
        maxHp: wallHpBase,
        alive: true,
        destroyed: false,
        isCommandCenter: false,
        isTurret: false,
        isWall: true,
        clusterId,
        fireCd: 0,
        aimAngle: -Math.PI / 2,
        hitFlash: 0,
        muzzleFlash: 0,
        accent: '#38BDF8',
      });
    };

    let placedWalls = 0;

    // 3. Protective barricade arc in front of Command Center (leaving wide Hero exit & flanks)
    const ccBarricadeY = BDA_WORLD_H - 275;
    const ccBarricadePairs = baseBuildingsCount >= 19 ? 2 : 1;
    for (const side of [-1, 1]) {
      const cid = nextClusterId++;
      for (let s = 0; s < ccBarricadePairs; s++) {
        const wx = ccX + side * (128 + s * 48);
        const wy = ccBarricadeY + s * 10;
        if (canPlaceRect(wx, wy, 46, 22, cid, true)) {
          pushWallSegment(wx, wy, 46, 22, cid, s);
          placedWalls++;
        }
      }
    }

    // 4. Firepoints: ALL 8 player combat turret types with real stats from baseGridConfig
    const turretCap = baseBuildingsCount >= 19 ? 10 : 8;
    for (const t of turretItems.slice(0, turretCap)) {
      const def = getGridStructureById(t.defId);
      const tk: CoverBuilding['turretKind'] =
        t.defId === 'laser_tower'
          ? 'laser'
          : t.defId === 'mortar_battery'
            ? 'mortar'
            : t.defId === 'cryo_tower'
              ? 'cryo'
              : t.defId === 'flame_bunker'
                ? 'flame'
                : t.defId === 'rail_tower'
                  ? 'rail'
                  : t.defId === 'tesla_coil'
                    ? 'tesla'
                    : t.defId === 'inferno_emitter'
                      ? 'inferno'
                      : 'turret';
      const cid = nextClusterId++;
      for (let attempt = 0; attempt < 36; attempt++) {
        const tx = randRange(110, BDA_WORLD_W - 110);
        const ty = randRange(330, BDA_WORLD_H - 360);
        if (!canPlaceRect(tx, ty, 48, 48, cid)) continue;
        const rawMaxHp = (Math.min(340, def.hpBase || 240) + Math.min(18, t.level) * 18) * fortMult;
        const maxHp = Math.max(200, Math.round(Number.isFinite(rawMaxHp) ? rawMaxHp : 280));
        const lvMult = 1 + (t.level - 1) * 0.18;
        const realDamage = Math.round((def.attackDamage || 22) * lvMult * (t.specId === 'b' ? 1.15 : 1));
        const realRate = (def.attackRate || 1.5) * (t.specId === 'a' ? 1.18 : 1);
        const realRangePx = Math.round((def.attackRange || 5) * 58);
        this.buildings.push({
          uid: t.uid,
          defId: t.defId,
          name: def.name,
          x: tx,
          y: ty,
          w: 48,
          h: 48,
          level: t.level,
          specId: t.specId,
          hp: maxHp,
          maxHp,
          alive: true,
          destroyed: false,
          isCommandCenter: false,
          isTurret: true,
          turretKind: tk,
          attackDamage: realDamage,
          attackRate: realRate,
          attackRangePx: realRangePx,
          clusterId: cid,
          fireCd: 0.4 + rng() * 0.5,
          aimAngle: -Math.PI / 2,
          hitFlash: 0,
          muzzleFlash: 0,
          accent: def.accent,
        });
        // Add 1-2 protective wall blocks directly in front of the turret
        if (placedWalls < targetWallSegments) {
          const frontY = ty - 38;
          if (canPlaceRect(tx, frontY, 46, 20, cid, true)) {
            pushWallSegment(tx, frontY, 46, 20, cid, 0);
            placedWalls++;
          }
          if (placedWalls < targetWallSegments && rng() < 0.45) {
            const sideDir = rng() < 0.5 ? -1 : 1;
            const sideX = tx + sideDir * 48;
            if (canPlaceRect(sideX, frontY + 4, 42, 20, cid, true)) {
              pushWallSegment(sideX, frontY + 4, 42, 20, cid, 1);
              placedWalls++;
            }
          }
        }
        break;
      }
    }

    // 5. Industrial clusters: tight groups of 2-3 real Base support buildings with offset
    const supportCap = baseBuildingsCount >= 19 ? 10 : baseBuildingsCount >= 9 ? 7 : 4;
    const supportQueue = [...supportBuildings.slice(0, supportCap)];
    // Fallback technical blocks for very early bases so arena has tactical cover
    const fallbackDefs: GridStructureId[] = ['alloy_storage', 'energy_reactor', 'dome_generator'];
    while (supportQueue.length < 3) {
      const idx = supportQueue.length;
      supportQueue.push({
        uid: `tac_node_${idx}`,
        defId: fallbackDefs[idx % fallbackDefs.length],
        level: maxPlayerWallLv,
        x: 0,
        y: 0,
        width: 2,
        height: 2,
      });
    }

    let sIdx = 0;
    while (sIdx < supportQueue.length) {
      const groupSize = Math.min(supportQueue.length - sIdx, rng() < 0.55 ? 2 : 3);
      const cid = nextClusterId++;
      let anchorX = 0;
      let anchorY = 0;
      let foundAnchor = false;
      for (let attempt = 0; attempt < 40; attempt++) {
        const ax = randRange(125, BDA_WORLD_W - 125);
        const ay = randRange(270, BDA_WORLD_H - 350);
        if (canPlaceRect(ax, ay, 54, 48, cid)) {
          anchorX = ax;
          anchorY = ay;
          foundAnchor = true;
          break;
        }
      }
      if (!foundAnchor) {
        sIdx += 1;
        continue;
      }

      const offsets = [
        { dx: 0, dy: 0 },
        { dx: rng() < 0.5 ? 58 : -58, dy: randRange(-14, 14) },
        { dx: randRange(-26, 26), dy: rng() < 0.5 ? 54 : -54 },
      ];
      for (let g = 0; g < groupSize; g++) {
        const item = supportQueue[sIdx + g];
        const def = getGridStructureById(item.defId);
        const isOneByOne = def.size === 1;
        const bw = isOneByOne ? 24 : 48;
        const bh = isOneByOne ? 24 : 48;
        const bx = anchorX + offsets[g].dx;
        const by = anchorY + offsets[g].dy;
        if (!canPlaceRect(bx, by, bw, bh, cid, g > 0)) continue;
        const rawMaxHp = (Math.min(340, def.hpBase || 250) + Math.min(18, item.level) * 18) * fortMult;
        const maxHp = Math.max(200, Math.round(Number.isFinite(rawMaxHp) ? rawMaxHp : 290));
        this.buildings.push({
          uid: item.uid,
          defId: item.defId,
          name: def.name,
          x: bx,
          y: by,
          w: bw,
          h: bh,
          level: item.level,
          specId: item.specId,
          fillRatio: 0.5,
          hp: maxHp,
          maxHp,
          alive: true,
          destroyed: false,
          isCommandCenter: false,
          isTurret: false,
          clusterId: cid,
          fireCd: 0,
          aimAngle: -Math.PI / 2,
          hitFlash: 0,
          muzzleFlash: 0,
          accent: def.accent,
        });
      }
      sIdx += groupSize;
    }

    // 5b. Place player Traps (emp_mine & cryo_trap) on enemy approach lanes (1×1 = 24×24)
    for (const tr of trapItems.slice(0, 10)) {
      const def = getGridStructureById(tr.defId);
      const cid = nextClusterId++;
      for (let attempt = 0; attempt < 24; attempt++) {
        const tx = randRange(110, BDA_WORLD_W - 110);
        const ty = randRange(190, BDA_WORLD_H - 360);
        if (!canPlaceRect(tx, ty, 24, 24, cid, true)) continue;
        this.buildings.push({
          uid: tr.uid,
          defId: tr.defId,
          name: def.name,
          x: tx,
          y: ty,
          w: 24,
          h: 24,
          level: tr.level,
          specId: tr.specId,
          hp: 9999,
          maxHp: 9999,
          alive: true,
          isCommandCenter: false,
          isTurret: false,
          isTrap: true,
          trapTriggered: false,
          clusterId: cid,
          fireCd: 0,
          aimAngle: -Math.PI / 2,
          hitFlash: 0,
          muzzleFlash: 0,
          accent: def.accent,
        });
        break;
      }
    }

    // 6. Organic fortification wall chains (2-4 connected segments: horizontal lines, L-corners, chevron funnels)
    let chainGuard = 0;
    while (placedWalls < targetWallSegments && chainGuard < 80) {
      chainGuard++;
      const cid = nextClusterId++;
      const chainLen = Math.min(targetWallSegments - placedWalls, randInt(2, 4));
      const shapeRoll = rng();
      const shape: 'horiz' | 'l_corner' | 'chevron' =
        shapeRoll < 0.42 ? 'horiz' : shapeRoll < 0.74 ? 'l_corner' : 'chevron';
      const dirX = rng() < 0.5 ? 1 : -1;
      const dirY = rng() < 0.5 ? 1 : -1;

      const startX = randRange(105, BDA_WORLD_W - 105);
      const startY = randRange(235, BDA_WORLD_H - 335);
      const planned: Array<{ x: number; y: number; w: number; h: number }> = [];

      for (let k = 0; k < chainLen; k++) {
        if (shape === 'horiz') {
          planned.push({ x: startX + k * 48 * dirX, y: startY, w: 46, h: 22 });
        } else if (shape === 'l_corner') {
          if (k < Math.ceil(chainLen / 2)) {
            planned.push({ x: startX + k * 48 * dirX, y: startY, w: 46, h: 22 });
          } else {
            const vStep = k - Math.ceil(chainLen / 2) + 1;
            planned.push({
              x: startX + (Math.ceil(chainLen / 2) - 1) * 48 * dirX + dirX * 12,
              y: startY + vStep * 38 * dirY,
              w: 22,
              h: 44,
            });
          }
        } else {
          // Chevron funnel barricade
          planned.push({
            x: startX + k * 44 * dirX,
            y: startY + k * 16 * dirY,
            w: 44,
            h: 22,
          });
        }
      }

      const validSegments = planned.filter((seg, idx) =>
        canPlaceRect(seg.x, seg.y, seg.w, seg.h, cid, idx > 0)
      );
      if (validSegments.length >= 2 || (chainGuard > 55 && validSegments.length >= 1)) {
        validSegments.forEach((seg, idx) => {
          pushWallSegment(seg.x, seg.y, seg.w, seg.h, cid, idx);
          placedWalls++;
        });
      }
    }

    // 7. Mini-heroes from built Hero Posts — symmetric formation around Hero spawn (460, H-190)
    const miniHeroAnchors = [
      { x: BDA_WORLD_W / 2 - 165, y: BDA_WORLD_H - 195 },
      { x: BDA_WORLD_W / 2 + 165, y: BDA_WORLD_H - 195 },
      { x: BDA_WORLD_W / 2, y: BDA_WORLD_H - 255 },
    ];
    heroPosts.slice(0, 3).forEach((hp, idx) => {
      const kind =
        hp.defId === 'hero_post_titan'
          ? 'titan'
          : hp.defId === 'hero_post_valkyrie'
            ? 'valkyrie'
            : 'nova';
      const anchor = miniHeroAnchors[idx % miniHeroAnchors.length];
      this.miniHeroes.push({
        uid: hp.uid,
        kind,
        name: kind === 'titan' ? 'Титан' : kind === 'valkyrie' ? 'Валькирия' : 'Нова',
        level: Math.max(1, hp.level || 1),
        specId: hp.specId,
        x: anchor.x,
        y: anchor.y,
        homeX: anchor.x,
        homeY: anchor.y,
        aimAngle: -Math.PI / 2,
        fireCd: 0.4 + idx * 0.2,
        abilityCd: kind === 'titan' ? 5.0 : kind === 'nova' ? 4.0 : 3.5,
        muzzleFlash: 0,
        accent: kind === 'titan' ? '#F59E0B' : kind === 'valkyrie' ? '#E879F9' : '#34D399',
      });
    });

    // 8. Validate finite positive HP on all non-trap structures & apply initial building auras
    for (const b of this.buildings) {
      if (!b.isTrap) {
        if (!Number.isFinite(b.maxHp) || b.maxHp <= 0) b.maxHp = 280;
        if (!Number.isFinite(b.hp) || b.hp <= 0) b.hp = b.maxHp;
        b.destroyed = false;
      }
    }
    this.recalculateStructureAuras(true);

    this.computeFlowField();
  }

  /** Единая проверка: является ли постройка живым твёрдым препятствием (не руина и не ловушка). */
  private isSolidStructure(b: CoverBuilding): boolean {
    return b.alive && !b.destroyed && !b.isTrap;
  }

  /** Пересчёт аур башен (радар, оверклок, щит купола); при гибели саппорт-башни ауры мгновенно снимаются. */
  private recalculateStructureAuras(grantInitialShields = false) {
    const aliveRadars = this.buildings.some((b) => this.isSolidStructure(b) && b.defId === 'early_warning_radar');
    this.hasEarlyWarningRadar = aliveRadars;
    const rangeMult = aliveRadars ? 1.1 : 1.0;
    const overclockers = this.buildings.filter((b) => this.isSolidStructure(b) && b.defId === 'overclock_tower');
    const domes = this.buildings.filter((b) => this.isSolidStructure(b) && b.defId === 'dome_generator');

    for (const b of this.buildings) {
      if (!this.isSolidStructure(b)) {
        b.overclocked = false;
        b.hasShield = false;
        b.shieldHp = 0;
        continue;
      }
      if (b.isTurret) {
        b.rangeBonusMult = rangeMult;
        b.overclocked = overclockers.some((oc) => Math.hypot(oc.x - b.x, oc.y - b.y) <= 155);
      }
      const coveringDome = domes.find((dm) => {
        const rad = (dm.specId === 'b' ? 3.3 : 2.6) * 48;
        return Math.hypot(dm.x - b.x, dm.y - b.y) <= rad;
      });
      if (coveringDome) {
        if (grantInitialShields) {
          const shieldAmt = Math.round(b.maxHp * (0.2 + Math.min(10, coveringDome.level) * 0.015));
          b.maxShieldHp = shieldAmt;
          b.shieldHp = shieldAmt;
          b.hasShield = shieldAmt > 0;
        }
      } else {
        // Купол-генератор разрушен — щит на подзащитных постройках спадает
        b.shieldHp = 0;
        b.hasShield = false;
      }
    }
  }

  /** Lightweight Dijkstra/BFS flow-field from Command Center so enemies navigate around walls & L-corners */
  private computeFlowField() {
    this.flowDirty = false;
    const cols = this.flowCols;
    const rows = this.flowRows;
    const cell = BaseDefenseActionEngine.FLOW_CELL;
    const dist = this.flowDist;
    dist.fill(99999);

    const cc = this.buildings.find((b) => b.isCommandCenter);
    if (!cc) return;

    const costGrid = new Float32Array(cols * rows);
    costGrid.fill(1);
    for (const b of this.buildings) {
      if (!this.isSolidStructure(b) || b.isCommandCenter) continue;
      const x0 = Math.max(0, Math.floor((b.x - b.w / 2 - 8) / cell));
      const x1 = Math.min(cols - 1, Math.floor((b.x + b.w / 2 + 8) / cell));
      const y0 = Math.max(0, Math.floor((b.y - b.h / 2 - 8) / cell));
      const y1 = Math.min(rows - 1, Math.floor((b.y + b.h / 2 + 8) / cell));
      const cCost = b.isWall ? 7.5 : 4.5;
      for (let gy = y0; gy <= y1; gy++) {
        for (let gx = x0; gx <= x1; gx++) {
          const idx = gy * cols + gx;
          if (cCost > costGrid[idx]) costGrid[idx] = cCost;
        }
      }
    }

    const qx: number[] = [];
    const qy: number[] = [];
    const qd: number[] = [];
    const ccGx = Math.max(0, Math.min(cols - 1, Math.floor(cc.x / cell)));
    const ccGy = Math.max(0, Math.min(rows - 1, Math.floor(cc.y / cell)));
    dist[ccGy * cols + ccGx] = 0;
    qx.push(ccGx);
    qy.push(ccGy);
    qd.push(0);

    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    let head = 0;
    while (head < qx.length) {
      // Pick lowest-cost frontier cell (bounded small grid: <= 620 cells)
      let bestIdx = head;
      let bestVal = qd[head];
      const scanEnd = Math.min(qx.length, head + 48);
      for (let k = head + 1; k < scanEnd; k++) {
        if (qd[k] < bestVal) {
          bestVal = qd[k];
          bestIdx = k;
        }
      }
      if (bestIdx !== head) {
        const tx = qx[head]; qx[head] = qx[bestIdx]; qx[bestIdx] = tx;
        const ty = qy[head]; qy[head] = qy[bestIdx]; qy[bestIdx] = ty;
        const td = qd[head]; qd[head] = qd[bestIdx]; qd[bestIdx] = td;
      }
      const cx = qx[head];
      const cy = qy[head];
      const cd = qd[head];
      head++;
      if (cd > dist[cy * cols + cx]) continue;

      for (let d = 0; d < 4; d++) {
        const nx = cx + dirs[d][0];
        const ny = cy + dirs[d][1];
        if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) continue;
        const nIdx = ny * cols + nx;
        const nd = cd + costGrid[nIdx];
        if (nd < dist[nIdx]) {
          dist[nIdx] = nd;
          qx.push(nx);
          qy.push(ny);
          qd.push(nd);
        }
      }
    }
  }

  /** Sample smooth steering direction from the flow-field at world (x, y) */
  private sampleFlowDir(x: number, y: number): { dx: number; dy: number } | null {
    const cell = BaseDefenseActionEngine.FLOW_CELL;
    const gx = Math.max(0, Math.min(this.flowCols - 1, Math.floor(x / cell)));
    const gy = Math.max(0, Math.min(this.flowRows - 1, Math.floor(y / cell)));
    const curD = this.flowDist[gy * this.flowCols + gx];
    let bestD = curD;
    let bx = gx;
    let by = gy;
    for (let oy = -1; oy <= 1; oy++) {
      for (let ox = -1; ox <= 1; ox++) {
        if (ox === 0 && oy === 0) continue;
        const nx = gx + ox;
        const ny = gy + oy;
        if (nx < 0 || nx >= this.flowCols || ny < 0 || ny >= this.flowRows) continue;
        const nd = this.flowDist[ny * this.flowCols + nx];
        if (nd < bestD) {
          bestD = nd;
          bx = nx;
          by = ny;
        }
      }
    }
    if (bx === gx && by === gy) return null;
    const tx = (bx + 0.5) * cell;
    const ty = (by + 0.5) * cell;
    const len = Math.max(1, Math.hypot(tx - x, ty - y));
    return { dx: (tx - x) / len, dy: (ty - y) / len };
  }

  // Состояние Режима Админа
  private adminGodMode = false;
  private adminDamageMult = 1;
  private adminTimeScale: number | null = null;
  private prevUltReady = false;
  private tmpChainHitSet = new Set<number>();

  // ==================== PUBLIC CONTROLS ====================
  public start() {
    if (this.rafId !== null) return;
    try {
      const musicSector = Math.max(1, Math.min(100, this.siegeLevel));
      musicEngine.start(musicSector, false, 'siege');
    } catch {
      // ignore audio init error
    }
    this.lastTs = performance.now();
    const loop = (ts: number) => {
      const rawDt = Math.min(0.05, Math.max(0, (ts - this.lastTs) / 1000));
      this.lastTs = ts;
      if (!this.paused && !this.finished) {
        const effSpeed = this.adminTimeScale !== null ? this.adminTimeScale : this.speedMult;
        this.update(rawDt * effSpeed);
      }
      this.render();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  public destroy() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    try {
      musicEngine.stop(0.25);
    } catch {
      // ignore
    }
  }

  public setPaused(p: boolean) {
    this.paused = p;
    try {
      musicEngine.update({ paused: p });
    } catch {
      // ignore
    }
  }

  public setSpeed(s: 1 | 2) {
    this.speedMult = s;
    this.adminTimeScale = null;
  }

  public setAdminGodMode(enabled: boolean) {
    this.adminGodMode = enabled;
    if (enabled) {
      this.heroHp = this.heroMaxHp;
      this.heroShield = this.heroMaxShield;
      for (const b of this.buildings) {
        if (this.isSolidStructure(b)) b.hp = b.maxHp;
      }
    }
    this.emitHud();
  }

  public setAdminDamageMult(mult: number) {
    this.adminDamageMult = Math.max(1, mult);
  }

  public setAdminTimeScale(scale: number) {
    this.adminTimeScale = Math.max(0.25, Math.min(4, scale));
  }

  public adminFullCharge() {
    this.overdriveCharge = 100;
    this.dashCooldown = 0;
    this.shieldCooldown = 0;
    this.trapCooldown = 0;
    this.bombCooldown = 0;
    this.spawnFloatingText(this.heroX, this.heroY - 26, 'АДМИН: 100% УЛЬТА', '#F0ABFC');
    this.emitHud();
  }

  public adminKillAllEnemies() {
    if (this.finished) return;
    const targets = [...this.enemies];
    for (const e of targets) {
      if (!this.enemies.includes(e)) continue;
      this.damageEnemy(e, e.hp + 9999999, '#F0ABFC');
    }
    this.emitHud();
  }

  public adminSkipWave() {
    if (this.finished) return;
    this.spawnQueue = [];
    this.adminKillAllEnemies();
    if (this.finished) return;
    if (this.waveIndex >= this.totalWaves) {
      this.finishMatch(true);
      return;
    }
    this.startNextWave();
    this.emitHud();
  }

  public adminSpawnBoss() {
    if (this.finished) return;
    this.spawnEnemy('boss');
    this.emitHud();
  }

  public adminForceFinish(victory: boolean) {
    if (this.finished) return;
    this.finishMatch(victory);
  }

  public setJoystick(dx: number, dy: number) {
    const len = Math.hypot(dx, dy);
    if (len > 0.04) {
      const clamped = Math.min(1, len);
      this.joyX = (dx / len) * clamped;
      this.joyY = (dy / len) * clamped;
      this.lastMoveX = dx / len;
      this.lastMoveY = dy / len;
    } else {
      this.joyX = 0;
      this.joyY = 0;
    }
  }

  public triggerDash() {
    if (this.paused || this.finished || this.heroRespawnTimer > 0) return;
    if (this.dashCooldown > 0 || this.dashTimer > 0) return;
    this.dashTimer = 0.22;
    this.dashCooldown = this.dashMaxCooldown;
    this.heroInvulnTimer = Math.max(this.heroInvulnTimer, 0.36);
    const len = Math.hypot(this.joyX, this.joyY);
    if (len > 0.1) {
      this.dashDirX = this.joyX / len;
      this.dashDirY = this.joyY / len;
    } else {
      this.dashDirX = this.lastMoveX;
      this.dashDirY = this.lastMoveY;
    }
    soundEngine.dodge();
    this.spawnBurst(this.heroX, this.heroY, '#38BDF8', 12);
    this.emitHud();
  }

  public triggerShield() {
    if (this.paused || this.finished || this.heroRespawnTimer > 0) return;
    if (this.shieldCooldown > 0) return;
    this.shieldCooldown = this.shieldMaxCooldown;
    this.activeShieldTimer = this.activeShieldMaxDuration;
    this.activeShieldMaxHp = Math.max(1, Math.round(this.heroMaxHp * 0.42));
    this.activeShieldHp = this.activeShieldMaxHp;
    this.activeShieldFlash = 1.0;

    // Push back nearby enemies immediately around Hero (safe against walls & buildings)
    for (const e of this.enemies) {
      const dx = e.x - this.heroX;
      const dy = e.y - this.heroY;
      const d = Math.max(1, Math.hypot(dx, dy));
      if (d < 130) {
        const safe = this.resolveSafePoint(e.x + (dx / d) * 65, e.y + (dy / d) * 65, e.radius + 4);
        e.x = safe.x;
        e.y = safe.y;
      }
    }

    soundEngine.hitShield();
    this.spawnFloatingText(this.heroX, this.heroY - 30, 'ЭНЕРГОЩИТ!', '#38BDF8');
    this.spawnBurst(this.heroX, this.heroY, '#38BDF8', 16);
    this.emitHud();
  }

  private resolveSafePoint(rawX: number, rawY: number, pad = 18): { x: number; y: number } {
    let x = Math.max(pad + 12, Math.min(BDA_WORLD_W - pad - 12, rawX));
    let y = Math.max(pad + 20, Math.min(BDA_WORLD_H - pad - 20, rawY));
    for (let pass = 0; pass < 2; pass++) {
      for (const b of this.buildings) {
        if (!this.isSolidStructure(b)) continue;
        const hw = b.w / 2 + pad;
        const hh = b.h / 2 + pad;
        if (Math.abs(x - b.x) < hw && Math.abs(y - b.y) < hh) {
          const dx = x - b.x;
          const dy = y - b.y;
          const penX = hw - Math.abs(dx);
          const penY = hh - Math.abs(dy);
          if (penX < penY) {
            x = dx >= 0 ? b.x + hw : b.x - hw;
          } else {
            y = dy >= 0 ? b.y + hh : b.y - hh;
          }
        }
      }
    }
    return {
      x: Math.max(pad + 12, Math.min(BDA_WORLD_W - pad - 12, x)),
      y: Math.max(pad + 20, Math.min(BDA_WORLD_H - pad - 20, y)),
    };
  }

  private resolveSafeTrapPoint(rawX: number, rawY: number): { x: number; y: number } {
    return this.resolveSafePoint(rawX, rawY, 18);
  }

  public setTrapAim(active: boolean, normX: number, normY: number, strength: number) {
    if (!active || this.trapCooldown > 0 || this.heroRespawnTimer > 0) {
      this.trapAimActive = false;
      return;
    }
    this.trapAimActive = true;
    const len = Math.hypot(normX, normY);
    if (len > 0.05) {
      this.trapAimNormX = normX / len;
      this.trapAimNormY = normY / len;
      this.trapAimStrength = Math.max(0.2, Math.min(1, strength));
    } else {
      this.trapAimNormX = Math.cos(this.heroAimAngle);
      this.trapAimNormY = Math.sin(this.heroAimAngle);
      this.trapAimStrength = 0.55;
    }
  }

  public throwTrap(normX?: number, normY?: number, strength?: number) {
    this.trapAimActive = false;
    if (this.paused || this.finished || this.heroRespawnTimer > 0) return;
    if (this.trapCooldown > 0) return;

    let dirX = Math.cos(this.heroAimAngle);
    let dirY = Math.sin(this.heroAimAngle);
    let dist = 165;

    if (normX !== undefined && normY !== undefined && Math.hypot(normX, normY) > 0.05) {
      const len = Math.hypot(normX, normY);
      dirX = normX / len;
      dirY = normY / len;
      const str = Math.max(0.2, Math.min(1, strength ?? 0.65));
      dist = 80 + str * 210; // 80..290px throw distance
    } else if (this.enemies.length > 0) {
      // Quick tap: throw toward the nearest enemy cluster (not blindly along lastMove)
      let nearest = this.enemies[0];
      let bestD = Infinity;
      for (const e of this.enemies) {
        const d = Math.hypot(e.x - this.heroX, e.y - this.heroY);
        if (d < bestD) {
          bestD = d;
          nearest = e;
        }
      }
      if (bestD < 340) {
        const dx = nearest.x - this.heroX;
        const dy = nearest.y - this.heroY;
        const len = Math.max(1, Math.hypot(dx, dy));
        dirX = dx / len;
        dirY = dy / len;
        dist = Math.max(70, Math.min(250, bestD * 0.9));
      }
    } else if (Math.hypot(this.lastMoveX, this.lastMoveY) > 0.1) {
      dirX = this.lastMoveX;
      dirY = this.lastMoveY;
    }

    const landing = this.resolveSafeTrapPoint(this.heroX + dirX * dist, this.heroY + dirY * dist);
    this.trapCooldown = this.trapMaxCooldown;
    const trapHp = Math.round(this.heroMaxHp * 2.2);

    this.activeTraps.push({
      id: this.idCounter++,
      state: 'flying',
      startX: this.heroX,
      startY: this.heroY,
      targetX: landing.x,
      targetY: landing.y,
      x: this.heroX,
      y: this.heroY,
      flightTimer: 0,
      flightDuration: 0.28,
      lifeTimer: 6.5,
      maxLife: 6.5,
      hp: trapHp,
      maxHp: trapHp,
      aggroRadius: 205,
      hitFlash: 0,
    });

    soundEngine.dodge();
    this.spawnFloatingText(this.heroX, this.heroY - 28, 'ЛОВУШКА!', '#FB923C');
    this.emitHud();
  }

  public setBombAim(active: boolean, normX: number, normY: number, strength: number) {
    if (!active || this.bombCooldown > 0 || this.heroRespawnTimer > 0) {
      this.bombAimActive = false;
      return;
    }
    this.bombAimActive = true;
    const len = Math.hypot(normX, normY);
    if (len > 0.05) {
      this.bombAimNormX = normX / len;
      this.bombAimNormY = normY / len;
      this.bombAimStrength = Math.max(0.2, Math.min(1, strength));
    } else {
      this.bombAimNormX = Math.cos(this.heroAimAngle);
      this.bombAimNormY = Math.sin(this.heroAimAngle);
      this.bombAimStrength = 0.6;
    }
  }

  public throwBomb(normX?: number, normY?: number, strength?: number) {
    this.bombAimActive = false;
    if (this.paused || this.finished || this.heroRespawnTimer > 0) return;
    if (this.bombCooldown > 0) return;

    let targetX = this.heroX + Math.cos(this.heroAimAngle) * 185;
    let targetY = this.heroY + Math.sin(this.heroAimAngle) * 185;

    if (normX !== undefined && normY !== undefined && Math.hypot(normX, normY) > 0.05) {
      const len = Math.hypot(normX, normY);
      const str = Math.max(0.2, Math.min(1, strength ?? 0.65));
      const dist = 85 + str * 230;
      targetX = this.heroX + (normX / len) * dist;
      targetY = this.heroY + (normY / len) * dist;
    } else if (this.enemies.length > 0) {
      // Quick tap: aim at nearest enemy cluster
      let nearest = this.enemies[0];
      let bestD = Infinity;
      for (const e of this.enemies) {
        const d = Math.hypot(e.x - this.heroX, e.y - this.heroY);
        if (d < bestD) {
          bestD = d;
          nearest = e;
        }
      }
      if (bestD < 340) {
        targetX = nearest.x;
        targetY = nearest.y;
      }
    }

    targetX = Math.max(36, Math.min(BDA_WORLD_W - 36, targetX));
    targetY = Math.max(48, Math.min(BDA_WORLD_H - 48, targetY));

    this.bombCooldown = this.bombMaxCooldown;
    const bombDmg = Math.round(this.heroEffectiveDps * 3.1 * this.protocolTrapMult);

    this.activeBombs.push({
      id: this.idCounter++,
      startX: this.heroX,
      startY: this.heroY,
      targetX,
      targetY,
      x: this.heroX,
      y: this.heroY,
      flightTimer: 0,
      flightDuration: 0.28,
      radius: 122,
      damage: bombDmg,
    });

    soundEngine.dodge();
    this.spawnFloatingText(this.heroX, this.heroY - 28, 'БОМБА!', '#F43F5E');
    this.emitHud();
  }

  public setUltimate(id: ActionUltimateId) {
    if (!this.unlockedUltimateIds.includes(id)) return;
    this.ultimateId = id;
    this.emitHud();
  }

  public cycleUltimate() {
    if (this.unlockedUltimateIds.length <= 1) return;
    const idx = this.unlockedUltimateIds.indexOf(this.ultimateId);
    this.ultimateId = this.unlockedUltimateIds[(idx + 1) % this.unlockedUltimateIds.length];
    this.emitHud();
  }

  private addOverdriveCharge(baseGain: number) {
    const scaled = baseGain / Math.max(0.62, this.ultChargeReqMult);
    this.overdriveCharge = Math.min(100, this.overdriveCharge + scaled);
  }

  private getActiveUltScale(ultId: BaseDefenseUltId): number {
    const def = getBaseDefenseUltById(ultId);
    return (def.powerIndexPct / 100) * this.ultPowerMult;
  }

  private findNearestEnemy(fromX: number, fromY: number, maxDist = Infinity): ActionEnemy | null {
    let best: ActionEnemy | null = null;
    let bestD = maxDist;
    for (const e of this.enemies) {
      const d = Math.hypot(e.x - fromX, e.y - fromY);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  private findPriorityClusterTarget(): { x: number; y: number } {
    const boss = this.enemies.find((e) => e.isBoss || e.isMiniBoss);
    if (boss) return { x: boss.x, y: boss.y };
    if (this.enemies.length > 0) {
      let bestE = this.enemies[0];
      let bestScore = -1;
      for (const e of this.enemies) {
        let neighbors = 0;
        for (const o of this.enemies) {
          if (Math.hypot(o.x - e.x, o.y - e.y) <= 135) neighbors++;
        }
        const distPenalty = Math.hypot(e.x - this.heroX, e.y - this.heroY) * 0.0025;
        const score = neighbors - distPenalty;
        if (score > bestScore) {
          bestScore = score;
          bestE = e;
        }
      }
      return { x: bestE.x, y: bestE.y };
    }
    return {
      x: Math.max(48, Math.min(BDA_WORLD_W - 48, this.heroX + Math.cos(this.heroAimAngle) * 185)),
      y: Math.max(64, Math.min(BDA_WORLD_H - 64, this.heroY + Math.sin(this.heroAimAngle) * 185)),
    };
  }

  public triggerOverdrive() {
    if (
      this.paused ||
      this.finished ||
      this.heroRespawnTimer > 0 ||
      this.overdriveCharge < 100 ||
      this.heroUltState.activeUltId !== null
    ) {
      return;
    }

    const def = getBaseDefenseUltById(this.ultimateId);
    this.overdriveCharge = 0;
    this.heroShield = Math.min(this.heroMaxShield, this.heroShield + Math.round(this.heroMaxShield * 0.45));
    soundEngine.ultCast(def.id, 'charge');

    this.ultTickCd = 0;
    this.ultSubCount = 0;
    this.ultShieldRestoredAcc = 0;
    this.ultShatteredIds.clear();
    this.ultBeacon = null;
    this.ultSingularity = null;
    this.ultDrones = [];
    this.ultBeamTickCd = 0;

    this.heroUltState = {
      activeUltId: def.id,
      phase: 'charge',
      elapsed: 0,
      duration: def.chargeSec,
      aimAngle: this.heroAimAngle,
      recoilOffset: 0,
      absorbedBullets: 0,
      anchorX: this.heroX,
      anchorY: this.heroY,
      spinAngle: this.heroAimAngle,
      podOpenRatio: 0,
    };

    this.overdriveActiveTimer = Number((def.chargeSec + def.durationSec).toFixed(2));
    this.spawnFloatingText(this.heroX, this.heroY - 32, `${def.name.toUpperCase()}!`, def.color);
    this.spawnBurst(this.heroX, this.heroY, def.color, 16);

    // Immediate launch setup for Ults whose charge phase fires or ejects something from Hero
    if (def.id === 'orbital_burn') {
      const tgt = this.findPriorityClusterTarget();
      this.heroUltState.aimAngle = Math.atan2(tgt.y - this.heroY, tgt.x - this.heroX);
      this.heroAimAngle = this.heroUltState.aimAngle;
      this.heroUltState.recoilOffset = 4.0;
      this.ultBeacon = {
        phase: 'flying',
        startX: this.heroX + Math.cos(this.heroUltState.aimAngle) * 16,
        startY: this.heroY + Math.sin(this.heroUltState.aimAngle) * 16,
        x: this.heroX,
        y: this.heroY,
        targetX: tgt.x,
        targetY: tgt.y,
        flightElapsed: 0,
        flightDuration: def.chargeSec,
        tickCd: 0,
      };
    } else if (def.id === 'intercept_squadron') {
      // 4 drones eject straight out of Hero's back hangar pack
      this.ultDrones = [];
      for (let k = 0; k < 4; k++) {
        this.ultDrones.push({
          id: this.idCounter++,
          orbitIndex: k,
          x: this.heroX,
          y: this.heroY,
          angle: (Math.PI / 2) * k,
          fireCd: 0.2 + k * 0.08,
          interceptCd: 0,
          zapTarget: null,
        });
      }
      this.ultSyncPulseTimer = 0.6;
    } else if (def.id === 'supernova_collapse') {
      // Hero becomes invulnerable for the entire 1.0s levitation charge
      this.heroInvulnTimer = Math.max(this.heroInvulnTimer, def.chargeSec + 0.35);
      this.screenShake = Math.max(this.screenShake, 4);
    }

    this.emitHud();
  }

  private enterUltActivePhase(ultId: BaseDefenseUltId) {
    const def = getBaseDefenseUltById(ultId);
    const scale = this.getActiveUltScale(ultId);
    this.heroUltState.phase = 'active';
    this.heroUltState.elapsed = 0;
    this.heroUltState.duration = def.durationSec;
    this.ultTickCd = 0;
    soundEngine.ultCast(ultId, 'active');

    if (ultId === 'stasis_dome') {
      this.blastWaves.push({
        x: this.heroX,
        y: this.heroY,
        r: 16,
        maxR: 178,
        life: 0.35,
        maxLife: 0.35,
        color: '#22D3EE',
      });
      this.spawnBurst(this.heroX, this.heroY, '#22D3EE', 18);
    } else if (ultId === 'aegis_ward') {
      // Golden crouch-slam shockwave from Hero + 0.35s invuln + wall-safe knockback + repair tethers + Hero hex shield
      this.heroShield = this.heroMaxShield;
      this.heroInvulnTimer = Math.max(this.heroInvulnTimer, 0.35);
      this.ultAegisShieldTimer = def.durationSec;
      this.ultAegisShieldHp = Math.round(this.heroMaxShield * 1.45 * Math.sqrt(scale));
      this.ultAegisShieldFlash = 1.0;
      this.screenShake = Math.max(this.screenShake, 8);
      this.blastWaves.push({
        x: this.heroX,
        y: this.heroY,
        r: 18,
        maxR: 280,
        life: 0.42,
        maxLife: 0.42,
        color: '#F59E0B',
      });
      this.spawnBurst(this.heroX, this.heroY, '#F59E0B', 24);

      const cc = this.buildings.find((b) => b.isCommandCenter);
      const knockOriginX = cc ? cc.x : this.heroX;
      const knockOriginY = cc ? cc.y : this.heroY;
      const slamDmg = Math.round(this.heroEffectiveDps * 1.65 * scale);
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        const dHero = Math.hypot(e.x - this.heroX, e.y - this.heroY);
        const dCc = Math.hypot(e.x - knockOriginX, e.y - knockOriginY);
        if (dHero <= 295 || dCc <= 360) {
          const ang = Math.atan2(e.y - knockOriginY, e.x - knockOriginX);
          const push = e.isBoss ? 56 : 142;
          const safe = this.resolveSafePoint(e.x + Math.cos(ang) * push, e.y + Math.sin(ang) * push, e.radius + 4);
          e.x = safe.x;
          e.y = safe.y;
          e.stunTimer = Math.max(e.stunTimer, e.isBoss ? 0.8 : 1.35);
          this.damageEnemy(e, slamDmg, '#F59E0B');
        }
      }

      // Repair +18% HP to up to 6 nearest damaged turrets/buildings via visible golden tethers from Hero
      const damaged = this.buildings
        .filter((b) => this.isSolidStructure(b))
        .sort((a, b) => {
          const aDmg = a.hp < a.maxHp ? 0 : 1;
          const bDmg = b.hp < b.maxHp ? 0 : 1;
          if (aDmg !== bDmg) return aDmg - bDmg;
          return Math.hypot(a.x - this.heroX, a.y - this.heroY) - Math.hypot(b.x - this.heroX, b.y - this.heroY);
        })
        .slice(0, 6);
      for (const b of damaged) {
        const healAmt = Math.round(b.maxHp * 0.18 * Math.min(1.5, Math.sqrt(scale)));
        b.hp = Math.min(b.maxHp, b.hp + healAmt);
        this.ultTethers.push({
          targetX: b.x,
          targetY: b.y,
          life: 0.9,
          maxLife: 0.9,
          color: '#F59E0B',
          accent: '#FEF3C7',
        });
        this.spawnBurst(b.x, b.y, '#FDE047', 8);
      }
      this.spawnFloatingText(this.heroX, this.heroY - 26, '+18% РЕМОНТ + ЩИТ', '#FDE047');
    } else if (ultId === 'orbital_burn') {
      if (this.ultBeacon) {
        this.ultBeacon.phase = 'burning';
        this.ultBeacon.x = this.ultBeacon.targetX;
        this.ultBeacon.y = this.ultBeacon.targetY;
        this.ultBeacon.tickCd = 0;
        this.screenShake = Math.max(this.screenShake, 7);
        this.blastWaves.push({
          x: this.ultBeacon.x,
          y: this.ultBeacon.y,
          r: 14,
          maxR: 112,
          life: 0.32,
          maxLife: 0.32,
          color: '#FB923C',
        });
        this.spawnBurst(this.ultBeacon.x, this.ultBeacon.y, '#FB923C', 20);
      }
    } else if (ultId === 'carpet_salvo') {
      this.heroUltState.podOpenRatio = 1;
      this.ultSubCount = 0;
      this.ultTickCd = 0;
    } else if (ultId === 'gravity_singularity') {
      const tgt = this.findPriorityClusterTarget();
      const ang = Math.atan2(tgt.y - this.heroY, tgt.x - this.heroX);
      const dist = Math.min(230, Math.max(95, Math.hypot(tgt.x - this.heroX, tgt.y - this.heroY)));
      this.heroUltState.aimAngle = ang;
      this.heroUltState.recoilOffset = 4.5;
      this.ultSingularity = {
        phase: 'flying',
        x: this.heroX + Math.cos(ang) * 18,
        y: this.heroY + Math.sin(ang) * 18,
        vx: Math.cos(ang) * (dist / 0.24),
        vy: Math.sin(ang) * (dist / 0.24),
        flightTime: 0.24,
        radius: 195,
        tickCd: 0,
      };
      this.spawnBurst(this.heroX + Math.cos(ang) * 18, this.heroY + Math.sin(ang) * 18, '#A855F7', 14);
    } else if (ultId === 'annihilation_beam') {
      this.heroUltState.podOpenRatio = 1;
      this.heroUltState.aimAngle = this.heroAimAngle;
      this.screenShake = Math.max(this.screenShake, 8);
      this.spawnBurst(
        this.heroX + Math.cos(this.heroUltState.aimAngle) * 20,
        this.heroY + Math.sin(this.heroUltState.aimAngle) * 20,
        '#EF4444',
        18
      );
    } else if (ultId === 'supernova_collapse') {
      // Climax of Supernova Collapse (Lv.10 flagship, 195%): strong primary blast (7.5x) + delayed 2nd corona wave at +0.9s!
      this.ultSecondWaveFired = false;
      const absorbBonus = Math.min(0.4, this.heroUltState.absorbedBullets * 0.05);
      const totalDmg = Math.round(this.heroEffectiveDps * 7.5 * scale * (1 + absorbBonus));
      const bossDmg = Math.round(totalDmg * 1.25);
      const blastRadius = 560;

      this.screenShake = Math.max(this.screenShake, 14);
      soundEngine.ultCast(ultId, 'climax');
      this.blastWaves.push(
        { x: this.heroX, y: this.heroY, r: 18, maxR: blastRadius, life: 0.52, maxLife: 0.52, color: '#FACC15' },
        { x: this.heroX, y: this.heroY, r: 10, maxR: blastRadius * 0.72, life: 0.42, maxLife: 0.42, color: '#FB923C' },
        { x: this.heroX, y: this.heroY, r: 8, maxR: 72, life: 0.3, maxLife: 0.3, color: '#FEF9C3' }
      );
      this.spawnBurst(this.heroX, this.heroY, '#FACC15', 34);
      this.spawnBurst(this.heroX, this.heroY, '#FEF9C3', 20);

      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        const d = Math.hypot(e.x - this.heroX, e.y - this.heroY);
        if (d <= blastRadius) {
          this.damageEnemy(e, e.isBoss || e.isMiniBoss ? bossDmg : totalDmg, '#FACC15');
          if (e.hp > 0) {
            e.stunTimer = Math.max(e.stunTimer, e.isBoss ? 1.8 : 2.5);
          }
        }
      }

      // Golden repair tethers to nearby buildings (+15% HP)
      const nearBuildings = this.buildings
        .filter((b) => this.isSolidStructure(b) && Math.hypot(b.x - this.heroX, b.y - this.heroY) <= 440)
        .slice(0, 6);
      for (const b of nearBuildings) {
        b.hp = Math.min(b.maxHp, b.hp + Math.round(b.maxHp * 0.15));
        this.ultTethers.push({
          targetX: b.x,
          targetY: b.y,
          life: 0.85,
          maxLife: 0.85,
          color: '#FACC15',
          accent: '#FEF9C3',
        });
      }

      this.ultSupernovaTrailTimer = 2.0;
      const pctText = absorbBonus > 0 ? ` (+${Math.round(absorbBonus * 100)}%)` : '';
      this.spawnFloatingText(this.heroX, this.heroY - 36, `СВЕРХНОВАЯ!${pctText}`, '#FACC15');
    }
  }

  private enterUltVentPhase(ultId: BaseDefenseUltId) {
    const def = getBaseDefenseUltById(ultId);

    // Final detonation for Gravity Singularity + return pulse into Hero
    if (ultId === 'gravity_singularity' && this.ultSingularity) {
      const sx = this.ultSingularity.x;
      const sy = this.ultSingularity.y;
      const scale = this.getActiveUltScale(ultId);
      const implosionDmg = Math.round(this.heroEffectiveDps * 3.25 * scale);
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (Math.hypot(e.x - sx, e.y - sy) <= 195) {
          this.damageEnemy(e, implosionDmg, '#A855F7');
        }
      }
      this.blastWaves.push({
        x: sx,
        y: sy,
        r: 18,
        maxR: 195,
        life: 0.36,
        maxLife: 0.36,
        color: '#A855F7',
      });
      this.spawnBurst(sx, sy, '#C084FC', 26);
      this.screenShake = Math.max(this.screenShake, 8);
      soundEngine.ultCast(ultId, 'climax');

      // Energy return pulse along tether into Hero: +12% shield & -2s to ALL 4 tactical skills!
      this.ultTethers.push({
        targetX: sx,
        targetY: sy,
        life: 0.45,
        maxLife: 0.45,
        color: '#C084FC',
        accent: '#F5D0FE',
      });
      this.heroShield = Math.min(this.heroMaxShield, this.heroShield + Math.round(this.heroMaxShield * 0.12));
      this.dashCooldown = Math.max(0, this.dashCooldown - 2.0);
      this.shieldCooldown = Math.max(0, this.shieldCooldown - 2.0);
      this.trapCooldown = Math.max(0, this.trapCooldown - 2.0);
      this.bombCooldown = Math.max(0, this.bombCooldown - 2.0);
      this.spawnFloatingText(this.heroX, this.heroY - 26, '+12% ЩИТ · −2с ВСЕМ НАВЫКАМ', '#D8B4FE');
      this.ultSingularity = null;
    }

    if (ultId === 'orbital_burn') {
      this.ultBeacon = null;
    }
    if (ultId === 'intercept_squadron') {
      this.ultDrones = [];
    }

    this.heroUltState.phase = 'cooldown_vent';
    this.heroUltState.elapsed = 0;
    this.heroUltState.duration = def.ventSec;
    soundEngine.ultCast(ultId, 'vent');

    // Spawn initial vent steam puffs for weapons/shoulders
    if (ultId === 'circular_barrage' || ultId === 'annihilation_beam' || ultId === 'carpet_salvo' || ultId === 'orbital_burn') {
      const puffCount = ultId === 'annihilation_beam' ? 12 : 7;
      const puffColor = ultId === 'annihilation_beam' ? '#FED7AA' : '#E0F2FE';
      for (let i = 0; i < puffCount; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 28 + Math.random() * 54;
        this.ultSteamPuffs.push({
          x: this.heroX + Math.cos(this.heroUltState.aimAngle) * 14,
          y: this.heroY + Math.sin(this.heroUltState.aimAngle) * 14,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 16,
          r: 4.5 + Math.random() * 4.5,
          life: 0.35 + Math.random() * 0.25,
          maxLife: 0.6,
          color: puffColor,
        });
      }
    }
  }

  private getHeroUltSpeedMultiplier(): number {
    let mult = 1.0;
    if (this.ultSupernovaTrailTimer > 0) mult *= 1.25;
    const st = this.heroUltState;
    if (!st.activeUltId || st.phase !== 'active') return mult;
    if (st.activeUltId === 'circular_barrage') return mult * 1.25;
    if (st.activeUltId === 'tesla_storm') return mult * 1.2;
    if (st.activeUltId === 'carpet_salvo') return mult * 1.12;
    if (st.activeUltId === 'orbital_burn') return mult * 0.85;
    if (st.activeUltId === 'annihilation_beam') return mult * 0.8;
    return mult;
  }

  private updateHeroUltimate(dt: number) {
    // Decay auxiliary Ult FX regardless of active phase
    if (this.ultAegisShieldTimer > 0) {
      this.ultAegisShieldTimer = Math.max(0, this.ultAegisShieldTimer - dt);
      if (this.ultAegisShieldTimer <= 0) this.ultAegisShieldHp = 0;
    }
    if (this.ultAegisShieldFlash > 0) {
      this.ultAegisShieldFlash = Math.max(0, this.ultAegisShieldFlash - dt * 5);
    }
    if (this.ultSupernovaTrailTimer > 0) {
      this.ultSupernovaTrailTimer = Math.max(0, this.ultSupernovaTrailTimer - dt);
      if (Math.hypot(this.heroVelX, this.heroVelY) > 40 && Math.random() < 0.65) {
        this.particles.push({
          x: this.heroX + (Math.random() - 0.5) * 10,
          y: this.heroY + (Math.random() - 0.5) * 10,
          vx: -this.heroVelX * 0.15,
          vy: -this.heroVelY * 0.15,
          life: 0.28,
          maxLife: 0.28,
          color: '#FACC15',
          radius: 3.4,
        });
      }
    }

    for (let i = this.ultTethers.length - 1; i >= 0; i--) {
      this.ultTethers[i].life -= dt;
      if (this.ultTethers[i].life <= 0) this.ultTethers.splice(i, 1);
    }
    for (let i = this.ultLightningArcs.length - 1; i >= 0; i--) {
      this.ultLightningArcs[i].life -= dt;
      if (this.ultLightningArcs[i].life <= 0) this.ultLightningArcs.splice(i, 1);
    }
    for (let i = this.ultSteamPuffs.length - 1; i >= 0; i--) {
      const sp = this.ultSteamPuffs[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.r += 7 * dt;
      sp.life -= dt;
      if (sp.life <= 0) this.ultSteamPuffs.splice(i, 1);
    }
    for (let i = this.ultFrostMarks.length - 1; i >= 0; i--) {
      this.ultFrostMarks[i].life -= dt;
      if (this.ultFrostMarks[i].life <= 0) this.ultFrostMarks.splice(i, 1);
    }

    // Update homing Carpet Salvo micro-missiles even after salvo ends
    for (let i = this.ultMissiles.length - 1; i >= 0; i--) {
      const m = this.ultMissiles[i];
      m.age += dt;
      m.life -= dt;
      m.trail.push({ x: m.x, y: m.y });
      if (m.trail.length > 6) m.trail.shift();

      if (m.age >= m.fanDuration) {
        const tgt = this.findNearestEnemy(m.x, m.y, 620);
        if (tgt) {
          const desired = Math.atan2(tgt.y - m.y, tgt.x - m.x);
          const cur = Math.atan2(m.vy, m.vx);
          let diff = desired - cur;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const turn = Math.max(-9.5 * dt, Math.min(9.5 * dt, diff));
          const spd = Math.min(540, Math.hypot(m.vx, m.vy) + 360 * dt);
          const nextAng = cur + turn;
          m.vx = Math.cos(nextAng) * spd;
          m.vy = Math.sin(nextAng) * spd;
        }
      }
      m.x += m.vx * dt;
      m.y += m.vy * dt;

      let hit = false;
      for (let j = this.enemies.length - 1; j >= 0; j--) {
        const e = this.enemies[j];
        if (Math.hypot(e.x - m.x, e.y - m.y) <= e.radius + 9) {
          hit = true;
          break;
        }
      }
      if (hit || m.life <= 0) {
        for (let j = this.enemies.length - 1; j >= 0; j--) {
          const e = this.enemies[j];
          if (Math.hypot(e.x - m.x, e.y - m.y) <= m.splashRadius + e.radius) {
            this.damageEnemy(e, m.damage, '#F43F5E');
          }
        }
        this.blastWaves.push({
          x: m.x,
          y: m.y,
          r: 8,
          maxR: m.splashRadius,
          life: 0.22,
          maxLife: 0.22,
          color: '#FB7185',
        });
        this.spawnBurst(m.x, m.y, '#FB923C', 7);
        this.ultMissiles.splice(i, 1);
      }
    }

    const st = this.heroUltState;
    if (st.recoilOffset > 0) st.recoilOffset = Math.max(0, st.recoilOffset - dt * 16);
    if (!st.activeUltId) {
      if (st.podOpenRatio > 0) st.podOpenRatio = Math.max(0, st.podOpenRatio - dt * 5);
      return;
    }

    const ultId = st.activeUltId;
    st.elapsed += dt;
    st.anchorX = this.heroX;
    st.anchorY = this.heroY;
    const scale = this.getActiveUltScale(ultId);

    // 1. CHARGE PHASE
    if (st.phase === 'charge') {
      const p = Math.min(1, st.elapsed / Math.max(0.01, st.duration));
      if (ultId === 'carpet_salvo' || ultId === 'annihilation_beam' || ultId === 'intercept_squadron') {
        st.podOpenRatio = p;
      }
      if (ultId === 'orbital_burn' && this.ultBeacon && this.ultBeacon.phase === 'flying') {
        this.ultBeacon.flightElapsed += dt;
        const bt = Math.min(1, this.ultBeacon.flightElapsed / Math.max(0.01, this.ultBeacon.flightDuration));
        this.ultBeacon.x = this.ultBeacon.startX + (this.ultBeacon.targetX - this.ultBeacon.startX) * bt;
        this.ultBeacon.y = this.ultBeacon.startY + (this.ultBeacon.targetY - this.ultBeacon.startY) * bt;
      }
      if (ultId === 'intercept_squadron') {
        for (const d of this.ultDrones) {
          const orbitAng = d.angle + st.elapsed * 3.2;
          const r = 12 + p * 44;
          d.x = this.heroX + Math.cos(orbitAng) * r;
          d.y = this.heroY + Math.sin(orbitAng) * r;
        }
      }
      if (ultId === 'supernova_collapse') {
        // Invulnerable levitation: bend ALL enemy bullets on screen into spirals sucked straight into Hero's core!
        this.heroInvulnTimer = Math.max(this.heroInvulnTimer, 0.25);
        for (let i = this.projectiles.length - 1; i >= 0; i--) {
          const pr = this.projectiles[i];
          if (pr.fromPlayer) continue;
          const dx = this.heroX - pr.x;
          const dy = this.heroY - pr.y;
          const dist = Math.hypot(dx, dy);
          if (dist <= 470) {
            if (dist <= 22) {
              st.absorbedBullets += 1;
              this.spawnBurst(this.heroX, this.heroY - 12, '#FACC15', 3);
              this.projectiles.splice(i, 1);
            } else {
              const ang = Math.atan2(dy, dx);
              const spiralAng = ang + 0.55;
              const pullSpd = 460 + (470 - dist) * 0.7;
              pr.vx = Math.cos(spiralAng) * pullSpd;
              pr.vy = Math.sin(spiralAng) * pullSpd;
              pr.color = '#FACC15';
            }
          }
        }
      }
      if (st.elapsed >= st.duration) {
        this.enterUltActivePhase(ultId);
      }
      return;
    }

    // 2. ACTIVE PHASE
    if (st.phase === 'active') {
      if (ultId === 'circular_barrage') {
        st.spinAngle += dt * 11.5;
        this.heroAimAngle = st.spinAngle;
        this.ultTickCd -= dt;
        if (this.ultTickCd <= 0) {
          this.ultTickCd = 0.082;
          st.recoilOffset = 2.6;
          this.heroMuzzleFlash = 0.9;
          // Uses heroEffectiveDps (no slow-gun exploit!) + 4 spiral arms + 18% crit chance
          const isCrit = Math.random() < 0.18;
          const dmg = Math.round(this.heroEffectiveDps * 0.21 * scale * (isCrit ? 1.6 : 1.0));
          for (let k = 0; k < 4; k++) {
            const a = st.spinAngle + k * (Math.PI / 2);
            this.projectiles.push({
              id: this.idCounter++,
              fromPlayer: true,
              projKind: 'plasma',
              x: this.heroX + Math.cos(a) * 18,
              y: this.heroY + Math.sin(a) * 18,
              vx: Math.cos(a) * 690,
              vy: Math.sin(a) * 690,
              radius: isCrit ? 5.3 : 4.6,
              damage: dmg,
              color: isCrit ? '#FDE047' : '#38BDF8',
              life: 0.82,
              pierceLeft: 2,
              splashRadius: 0,
              splashMult: 0,
              hitIds: [],
            });
          }
        }
      } else if (ultId === 'stasis_dome') {
        const domeR = 178;
        // Frost trail under Hero's feet
        this.ultTickCd -= dt;
        if (this.ultTickCd <= 0) {
          this.ultTickCd = 0.14;
          if (Math.hypot(this.heroVelX, this.heroVelY) > 25) {
            this.ultFrostMarks.push({
              x: this.heroX + (Math.random() - 0.5) * 8,
              y: this.heroY + 9,
              r: 8.5,
              life: 0.85,
              maxLife: 0.85,
            });
          }
          // Balanced cryo tick (0.11 vs 0.16) with Boss cryo resistance (0.65x) so Lv.2 sits smoothly at 108%
          const cryoTickDmg = Math.round(this.heroEffectiveDps * 0.11 * scale);
          for (let i = this.enemies.length - 1; i >= 0; i--) {
            const e = this.enemies[i];
            const d = Math.hypot(e.x - this.heroX, e.y - this.heroY);
            if (d <= domeR + e.radius) {
              e.slowTimer = Math.max(e.slowTimer, 1.5);
              if (!e.isBoss) e.stunTimer = Math.max(e.stunTimer, 0.35);
              this.damageEnemy(e, e.isBoss ? Math.round(cryoTickDmg * 0.65) : cryoTickDmg, '#22D3EE');
            }
          }
        }
        // Slow enemy bullets crossing the dome boundary by 70%
        for (const pr of this.projectiles) {
          if (!pr.fromPlayer && !pr.slowedByStasis) {
            if (Math.hypot(pr.x - this.heroX, pr.y - this.heroY) <= domeR) {
              pr.vx *= 0.3;
              pr.vy *= 0.3;
              pr.slowedByStasis = true;
            }
          }
        }
        // Running close to a frozen enemy triggers bonus «РАСКОЛ!» (+35% shatter damage + ice shard burst)
        for (let i = this.enemies.length - 1; i >= 0; i--) {
          const e = this.enemies[i];
          if (this.ultShatteredIds.has(e.id)) continue;
          const d = Math.hypot(e.x - this.heroX, e.y - this.heroY);
          if (d <= 48 + e.radius && (e.stunTimer > 0 || e.slowTimer > 0)) {
            this.ultShatteredIds.add(e.id);
            const rawShatter = this.heroEffectiveDps * 1.15 * 1.35 * scale;
            const shatterDmg = Math.round(e.isBoss ? rawShatter * 0.68 : rawShatter);
            this.damageEnemy(e, shatterDmg, '#CFFAFE');
            this.spawnBurst(e.x, e.y, '#CFFAFE', 14);
            this.spawnFloatingText(e.x, e.y - 22, 'РАСКОЛ! +35%', '#67E8F9');
          }
        }
      } else if (ultId === 'orbital_burn' && this.ultBeacon) {
        // Strong auto-magnetism toward Boss / nearest enemy so dodging bullets never pulls beam off target!
        const bossInRange = this.enemies.find((e) => e.isBoss && Math.hypot(e.x - this.ultBeacon!.x, e.y - this.ultBeacon!.y) <= 280);
        const nearCol = bossInRange || this.findNearestEnemy(this.ultBeacon.x, this.ultBeacon.y, 240);
        if (nearCol) {
          this.ultBeacon.x += (nearCol.x - this.ultBeacon.x) * Math.min(1, dt * 4.8);
          this.ultBeacon.y += (nearCol.y - this.ultBeacon.y) * Math.min(1, dt * 4.8);
        } else {
          // Only steer with Hero joystick when no living target is nearby
          this.ultBeacon.x = Math.max(40, Math.min(BDA_WORLD_W - 40, this.ultBeacon.x + this.heroVelX * dt * 0.85));
          this.ultBeacon.y = Math.max(54, Math.min(BDA_WORLD_H - 54, this.ultBeacon.y + this.heroVelY * dt * 0.85));
        }
        st.aimAngle = Math.atan2(this.ultBeacon.y - this.heroY, this.ultBeacon.x - this.heroX);
        this.ultBeacon.tickCd -= dt;
        if (this.ultBeacon.tickCd <= 0) {
          this.ultBeacon.tickCd = 0.2;
          const tickDmg = Math.round(this.heroEffectiveDps * 0.44 * scale);
          for (let i = this.enemies.length - 1; i >= 0; i--) {
            const e = this.enemies[i];
            if (Math.hypot(e.x - this.ultBeacon.x, e.y - this.ultBeacon.y) <= 108 + e.radius) {
              const d = e.isBoss || e.isMiniBoss ? Math.round(tickDmg * 1.25) : tickDmg;
              this.damageEnemy(e, d, '#FB923C');
            }
          }
          if (Math.random() < 0.7) {
            this.spawnBurst(this.ultBeacon.x, this.ultBeacon.y, '#FDBA74', 4);
          }
        }
      } else if (ultId === 'tesla_storm') {
        this.ultTickCd -= dt;
        if (this.ultTickCd <= 0) {
          this.ultTickCd = 0.4;
          // Extend reach to 460px warning bolt if no foe within 330px, or zap shootable enemy ball lightning!
          const first = this.findNearestEnemy(this.heroX, this.heroY, 330) || this.findNearestEnemy(this.heroX, this.heroY, 460);
          if (!first) {
            for (let bi = this.projectiles.length - 1; bi >= 0; bi--) {
              const bp = this.projectiles[bi];
              if (!bp.fromPlayer && bp.shootable && Math.hypot(bp.x - this.heroX, bp.y - this.heroY) <= 420) {
                this.ultLightningArcs.push({
                  points: [{ x: this.heroX, y: this.heroY }, { x: bp.x, y: bp.y }],
                  life: 0.2,
                  maxLife: 0.2,
                  color: '#60A5FA',
                });
                this.spawnBurst(bp.x, bp.y, '#60A5FA', 8);
                this.removeProjectileAt(bi);
                break;
              }
            }
          }
          if (first) {
            const hitSet = this.tmpChainHitSet;
            hitSet.clear();
            const pts: Array<{ x: number; y: number }> = [{ x: this.heroX, y: this.heroY }];
            let curX = this.heroX;
            let curY = this.heroY;
            let curTarget: ActionEnemy | null = first;
            const chainDmg = Math.round(this.heroEffectiveDps * 0.62 * scale);

            for (let jump = 0; jump < 5 && curTarget; jump++) {
              hitSet.add(curTarget.id);
              // Midpoint jitter for crisp jagged lightning
              const mx = (curX + curTarget.x) / 2 + (Math.random() - 0.5) * 26;
              const my = (curY + curTarget.y) / 2 + (Math.random() - 0.5) * 26;
              pts.push({ x: mx, y: my }, { x: curTarget.x, y: curTarget.y });

              // Interrupt Assassin lunges & enemy telegraphs targeting Hero
              if (curTarget.kind === 'assassin') {
                curTarget.stunTimer = Math.max(curTarget.stunTimer, 0.65);
                curTarget.dashCd = Math.max(curTarget.dashCd ?? 0, 1.4);
              } else if (curTarget.telegraphTimer > 0 && !curTarget.isBoss) {
                curTarget.telegraphTimer = 0;
              }
              this.damageEnemy(curTarget, chainDmg, '#60A5FA');

              curX = curTarget.x;
              curY = curTarget.y;
              let nextTgt: ActionEnemy | null = null;
              let bestDSq = 185 * 185;
              for (let ci = 0; ci < this.enemies.length; ci++) {
                const cand = this.enemies[ci];
                if (hitSet.has(cand.id)) continue;
                const cdx = cand.x - curX;
                const cdy = cand.y - curY;
                const dSq = cdx * cdx + cdy * cdy;
                if (dSq < bestDSq) {
                  bestDSq = dSq;
                  nextTgt = cand;
                }
              }
              curTarget = nextTgt;
            }

            this.ultLightningArcs.push({
              points: pts,
              life: 0.24,
              maxLife: 0.24,
              color: '#60A5FA',
            });

            // Micro shield recharge per discharge (capped at +30 per cast)
            if (this.ultShieldRestoredAcc < 30) {
              const gain = Math.min(4, 30 - this.ultShieldRestoredAcc);
              this.ultShieldRestoredAcc += gain;
              this.heroShield = Math.min(this.heroMaxShield, this.heroShield + gain);
            }
          }
        }
      } else if (ultId === 'carpet_salvo') {
        this.ultTickCd -= dt;
        // Hold missile launch when arena is empty so rockets are never wasted into thin air
        if (this.ultSubCount < 16 && this.ultTickCd <= 0 && this.enemies.length > 0) {
          this.ultTickCd = 0.15;
          const side = this.ultSubCount % 2 === 0 ? -1 : 1; // Alternate left & right shoulder pods
          this.ultSubCount += 1;
          const perp = this.heroAimAngle + (Math.PI / 2) * side;
          const podX = this.heroX + Math.cos(perp) * 16;
          const podY = this.heroY + Math.sin(perp) * 16;
          const fanAng = perp + (Math.random() - 0.5) * 0.45;
          const missileDmg = Math.round(this.heroEffectiveDps * 0.54 * scale);

          this.ultMissiles.push({
            id: this.idCounter++,
            x: podX,
            y: podY,
            vx: Math.cos(fanAng) * 285,
            vy: Math.sin(fanAng) * 285,
            age: 0,
            fanDuration: 0.17,
            life: 2.2,
            damage: missileDmg,
            splashRadius: 64,
            trail: [{ x: podX, y: podY }],
          });
          st.recoilOffset = 3.2;
          this.spawnBurst(podX, podY, '#FDA4AF', 4);
        }
      } else if (ultId === 'gravity_singularity' && this.ultSingularity) {
        const sg = this.ultSingularity;
        if (sg.phase === 'flying') {
          sg.flightTime -= dt;
          sg.x = Math.max(46, Math.min(BDA_WORLD_W - 46, sg.x + sg.vx * dt));
          sg.y = Math.max(56, Math.min(BDA_WORLD_H - 56, sg.y + sg.vy * dt));
          if (sg.flightTime <= 0) {
            sg.phase = 'active';
            this.blastWaves.push({
              x: sg.x,
              y: sg.y,
              r: 14,
              maxR: sg.radius,
              life: 0.34,
              maxLife: 0.34,
              color: '#A855F7',
            });
          }
        } else {
          // Притяжение врагов с отсечением по distSq до sqrt; тик 0.28с с пропорциональным уроном (100% ДПС)
          sg.tickCd -= dt;
          const doTick = sg.tickCd <= 0;
          if (doTick) sg.tickCd = 0.28;
          const dotDmg = Math.round(this.heroEffectiveDps * (0.34 * (0.28 / 0.25)) * scale);
          const rSq = sg.radius * sg.radius;
          for (let i = this.enemies.length - 1; i >= 0; i--) {
            const e = this.enemies[i];
            const dx = sg.x - e.x;
            const dy = sg.y - e.y;
            const dSq = dx * dx + dy * dy;
            if (dSq <= rSq) {
              if (!e.isBoss && dSq > 256) {
                const d = Math.sqrt(dSq);
                const pull = (e.isMiniBoss ? 65 : 195) * dt;
                e.x += (dx / d) * pull;
                e.y += (dy / d) * pull;
                e.slowTimer = Math.max(e.slowTimer, 0.35);
              }
              if (doTick) {
                this.damageEnemy(e, dotDmg, '#C084FC');
              }
            }
          }
        }
      } else if (ultId === 'intercept_squadron') {
        st.podOpenRatio = 1;
        this.ultSyncPulseTimer -= dt;
        if (this.ultSyncPulseTimer <= 0) {
          this.ultSyncPulseTimer = 1.6;
        }
        const heroMoving = Math.hypot(this.heroVelX, this.heroVelY) > 35;
        const targetOrbitR = heroMoving ? 54 : 38;
        // Strictly scaled by heroEffectiveDps (0.28 * D * scale) — removes 7x slow-gun exploit!
        const droneDmg = Math.round(this.heroEffectiveDps * 0.28 * scale);

        for (const dr of this.ultDrones) {
          dr.angle += dt * 2.85;
          if (dr.zapTarget) {
            dr.zapTarget.life -= dt;
            if (dr.zapTarget.life <= 0) dr.zapTarget = null;
          }
          const desiredX = this.heroX + Math.cos(dr.angle) * targetOrbitR - this.heroVelX * 0.06;
          const desiredY = this.heroY + Math.sin(dr.angle) * targetOrbitR - this.heroVelY * 0.06;
          const follow = 1 - Math.exp(-11 * dt);
          dr.x += (desiredX - dr.x) * follow;
          dr.y += (desiredY - dr.y) * follow;

          // Intercept enemy bullets near Hero!
          if (dr.interceptCd > 0) dr.interceptCd -= dt;
          if (dr.interceptCd <= 0) {
            for (let bi = this.projectiles.length - 1; bi >= 0; bi--) {
              const bp = this.projectiles[bi];
              if (bp.fromPlayer) continue;
              if (Math.hypot(bp.x - this.heroX, bp.y - this.heroY) <= 120) {
                dr.interceptCd = 0.34;
                dr.zapTarget = { x: bp.x, y: bp.y, life: 0.14 };
                this.spawnBurst(bp.x, bp.y, '#10B981', 5);
                this.projectiles.splice(bi, 1);
                break;
              }
            }
          }

          // Auto-shoot nearby enemies
          dr.fireCd -= dt;
          if (dr.fireCd <= 0) {
            const tgt = this.findNearestEnemy(dr.x, dr.y, 340);
            if (tgt) {
              dr.fireCd = 0.36;
              const a = Math.atan2(tgt.y - dr.y, tgt.x - dr.x);
              this.projectiles.push({
                id: this.idCounter++,
                fromPlayer: true,
                projKind: 'plasma',
                x: dr.x,
                y: dr.y,
                vx: Math.cos(a) * 650,
                vy: Math.sin(a) * 650,
                radius: 3.8,
                damage: droneDmg,
                color: '#10B981',
                life: 0.65,
                pierceLeft: 1,
                splashRadius: 0,
                splashMult: 0,
                hitIds: [],
              });
            }
          }
        }
      } else if (ultId === 'annihilation_beam') {
        // Always auto-track priority Boss / nearest enemy cluster so player can strafe/retreat without turning beam away!
        let desiredAng = st.aimAngle;
        const bossTarget = this.enemies.find((e) => e.isBoss && Math.hypot(e.x - this.heroX, e.y - this.heroY) <= 580);
        const near = bossTarget || this.findNearestEnemy(this.heroX, this.heroY, 560);
        if (near) {
          desiredAng = Math.atan2(near.y - this.heroY, near.x - this.heroX);
        } else if (Math.hypot(this.joyX, this.joyY) > 0.15) {
          desiredAng = Math.atan2(this.joyY, this.joyX);
        }
        let diff = desiredAng - st.aimAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        st.aimAngle += Math.max(-2.6 * dt, Math.min(2.6 * dt, diff));
        this.heroAimAngle = st.aimAngle;

        // Live physical recoil pushback opposite the beam
        const bx = Math.cos(st.aimAngle);
        const by = Math.sin(st.aimAngle);
        this.moveHeroWithSliding(-bx * 44 * dt, -by * 44 * dt);
        st.recoilOffset = 4.2 + Math.sin(this.elapsedSec * 40) * 0.9;
        this.screenShake = Math.max(this.screenShake, 2.2);

        const beamLen = 540;
        const halfW = 24;
        const startX = this.heroX + bx * 18;
        const startY = this.heroY + by * 18;

        // Vaporize enemy bullets intersecting beam corridor
        for (let bi = this.projectiles.length - 1; bi >= 0; bi--) {
          const pr = this.projectiles[bi];
          if (pr.fromPlayer) continue;
          const rx = pr.x - startX;
          const ry = pr.y - startY;
          const proj = rx * bx + ry * by;
          if (proj >= 0 && proj <= beamLen) {
            const perp = Math.abs(rx * -by + ry * bx);
            if (perp <= halfW + pr.radius) {
              this.spawnBurst(pr.x, pr.y, '#FED7AA', 3);
              this.projectiles.splice(bi, 1);
            }
          }
        }

        // Rapid piercing damage to all enemies along the beam
        this.ultBeamTickCd -= dt;
        if (this.ultBeamTickCd <= 0) {
          this.ultBeamTickCd = 0.12;
          const tickDmg = Math.round(this.heroEffectiveDps * 0.42 * scale);
          for (let i = this.enemies.length - 1; i >= 0; i--) {
            const e = this.enemies[i];
            const rx = e.x - startX;
            const ry = e.y - startY;
            const proj = rx * bx + ry * by;
            if (proj >= -10 && proj <= beamLen) {
              const perp = Math.abs(rx * -by + ry * bx);
              if (perp <= halfW + e.radius) {
                this.damageEnemy(e, tickDmg, '#EF4444');
              }
            }
          }
        }
      } else if (ultId === 'supernova_collapse') {
        // Delayed 2nd coronal wave at +0.9s of the 2.0s active phase so Lv.10 flagship firmly outclasses Lv.9!
        if (!this.ultSecondWaveFired && st.elapsed >= 0.9) {
          this.ultSecondWaveFired = true;
          const absorbBonus = Math.min(0.4, st.absorbedBullets * 0.05);
          const wave2Dmg = Math.round(this.heroEffectiveDps * 4.5 * scale * (1 + absorbBonus));
          const wave2BossDmg = Math.round(wave2Dmg * 1.25);
          this.screenShake = Math.max(this.screenShake, 10);
          this.blastWaves.push(
            { x: this.heroX, y: this.heroY, r: 24, maxR: 520, life: 0.48, maxLife: 0.48, color: '#FB923C' },
            { x: this.heroX, y: this.heroY, r: 12, maxR: 360, life: 0.36, maxLife: 0.36, color: '#FEF08A' }
          );
          this.spawnBurst(this.heroX, this.heroY, '#FB923C', 24);
          for (let i = this.enemies.length - 1; i >= 0; i--) {
            const e = this.enemies[i];
            if (Math.hypot(e.x - this.heroX, e.y - this.heroY) <= 520) {
              this.damageEnemy(e, e.isBoss || e.isMiniBoss ? wave2BossDmg : wave2Dmg, '#FB923C');
            }
          }
          this.spawnFloatingText(this.heroX, this.heroY - 34, 'ОГНЕННАЯ КОРОНА!', '#FDBA74');
        }
      }

      if (st.elapsed >= st.duration) {
        this.enterUltVentPhase(ultId);
      }
      return;
    }

    // 3. COOLDOWN_VENT PHASE
    if (st.phase === 'cooldown_vent') {
      const p = Math.min(1, st.elapsed / Math.max(0.01, st.duration));
      st.podOpenRatio = Math.max(0, 1 - p);
      if (
        (ultId === 'annihilation_beam' || ultId === 'circular_barrage') &&
        Math.random() < 0.45
      ) {
        const a = st.aimAngle + (Math.random() - 0.5) * 1.4;
        this.ultSteamPuffs.push({
          x: this.heroX + Math.cos(st.aimAngle) * 14,
          y: this.heroY + Math.sin(st.aimAngle) * 14,
          vx: Math.cos(a) * 35,
          vy: Math.sin(a) * 35 - 18,
          r: 4 + Math.random() * 3.5,
          life: 0.34,
          maxLife: 0.34,
          color: ultId === 'annihilation_beam' ? '#FED7AA' : '#E0F2FE',
        });
      }
      if (st.elapsed >= st.duration) {
        st.activeUltId = null;
        st.podOpenRatio = 0;
        st.absorbedBullets = 0;
      }
    }
  }

  private clearBulletsNear(x: number, y: number, radius: number): number {
    let removed = 0;
    const rSq = radius * radius;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (!p.fromPlayer) {
        const dx = p.x - x;
        const dy = p.y - y;
        if (dx * dx + dy * dy <= rSq) {
          this.removeProjectileAt(i);
          removed++;
        }
      }
    }
    return removed;
  }

  // ==================== WAVE SPAWNING ====================
  private startNextWave() {
    this.waveIndex += 1;
    const isBossWave = this.waveIndex === this.totalWaves && isSiegeBossLevel(this.siegeLevel);
    this.waveEventLabel = '';
    if (isBossWave) {
      const resolved = resolveSiegeBossForLevel(this.siegeLevel);
      this.bannerText = `УГРОЗА ОСАДЫ: ${resolved.displayName}`;
      this.bannerTimer = 3.2;
      soundEngine.bossWarning();
    } else {
      // Tactical wave accents so waves 1–4 feel varied & rewarding
      if (this.waveIndex === 2 && this.siegeLevel % 2 === 1) {
        this.waveEventLabel = 'ПРОРЫВ САПЁРОВ';
        this.bannerText = `ВОЛНА ${this.waveIndex}/${this.totalWaves} · ПРОРЫВ САПЁРОВ`;
      } else if (this.waveIndex === 2 && this.siegeLevel % 2 === 0) {
        this.waveEventLabel = 'НАЛЁТ АССАСИНОВ';
        this.bannerText = `ВОЛНА ${this.waveIndex}/${this.totalWaves} · НАЛЁТ АССАСИНОВ`;
      } else if (this.waveIndex === 3) {
        this.waveEventLabel = 'СБРОС ПРИПАСОВ';
        this.bannerText = `ВОЛНА ${this.waveIndex}/${this.totalWaves} · СБРОС ПРИПАСОВ`;
        const p1 = this.resolveSafePoint(BDA_WORLD_W * 0.35, BDA_WORLD_H - 340, 22);
        const p2 = this.resolveSafePoint(BDA_WORLD_W * 0.65, BDA_WORLD_H - 340, 22);
        this.pickups.push(
          { id: this.idCounter++, x: p1.x, y: p1.y, kind: 'overdrive', life: 16 },
          { id: this.idCounter++, x: p2.x, y: p2.y, kind: 'heal', life: 16 }
        );
      } else {
        this.bannerText = `ВОЛНА ${this.waveIndex}/${this.totalWaves}`;
      }
      this.bannerTimer = 2.4;
      if (this.waveIndex > 1) soundEngine.waveStart();
    }

    const queue: Array<{ kind: ActionEnemyKind; delay: number }> = [];
    const baseCount = 8 + this.waveIndex * 3 + Math.min(8, Math.floor(this.siegeLevel * 0.6));

    if (isBossWave) {
      queue.push({ kind: 'boss', delay: 0.6 });
      for (let i = 0; i < Math.floor(baseCount * 0.65); i++) {
        const pool: ActionEnemyKind[] = ['scout', 'assassin', 'shieldbearer', 'sapper', 'phase_jumper'];
        queue.push({ kind: pool[i % pool.length], delay: 1.5 });
      }
    } else {
      const hasMiniBoss =
        this.waveIndex === this.totalWaves || (this.waveIndex >= 2 && this.siegeLevel >= 2);
      if (hasMiniBoss) {
        queue.push({ kind: 'miniboss', delay: 0.8 });
      }
      if (this.waveEventLabel === 'ПРОРЫВ САПЁРОВ') {
        queue.push({ kind: 'sapper', delay: 0.45 }, { kind: 'sapper', delay: 0.45 }, { kind: 'sapper', delay: 0.55 });
        const drop = this.resolveSafePoint(BDA_WORLD_W / 2, BDA_WORLD_H - 360, 22);
        this.pickups.push({ id: this.idCounter++, x: drop.x, y: drop.y, kind: 'overdrive', life: 16 });
      } else if (this.waveEventLabel === 'НАЛЁТ АССАСИНОВ') {
        queue.push({ kind: 'assassin', delay: 0.5 }, { kind: 'assassin', delay: 0.55 });
        const drop = this.resolveSafePoint(BDA_WORLD_W / 2, BDA_WORLD_H - 360, 22);
        this.pickups.push({ id: this.idCounter++, x: drop.x, y: drop.y, kind: 'heal', life: 16 });
      }
      for (let i = 0; i < baseCount; i++) {
        const roll = (i * 37 + this.waveIndex * 13 + this.siegeLevel * 7) % 100;
        let kind: ActionEnemyKind = 'scout';
        if (roll > 84 && this.waveIndex >= 2) kind = 'juggernaut';
        else if (roll > 70) kind = 'assassin';
        else if (roll > 56) kind = 'sapper';
        else if (roll > 40) kind = 'shieldbearer';
        else if (roll > 24 && this.waveIndex >= 2) kind = 'phase_jumper';
        queue.push({ kind, delay: Math.max(0.55, 1.25 - this.waveIndex * 0.12) });
      }
    }

    this.spawnQueue = queue.map((q, idx) =>
      idx < 3 ? { ...q, delay: Math.max(0.28, q.delay * 0.65) } : q
    );
    this.spawnTimer = 0.1;
  }

  private spawnEnemy(kind: ActionEnemyKind) {
    const x = 52 + Math.random() * (BDA_WORLD_W - 104);
    const y = 64 + Math.random() * 48;
    const waveMult = 1 + (this.waveIndex - 1) * 0.16;
    const siegeMult = 1 + Math.min(1.5, (this.siegeLevel - 1) * 0.08);
    // Плавное масштабирование урона врагов по уровню Осады (чтобы стены и здания честно пробивались на 1–30+ Осадах)
    const siegeDmgMult = 1 + Math.min(2.2, (this.siegeLevel - 1) * 0.065);
    const baseMobHp = this.heroEffectiveDps * 1.15 * waveMult;

    let hp = baseMobHp;
    let speed = 78;
    let radius = 16;
    let bulletDamage = Math.round(22 * siegeDmgMult);
    let contactDamage = Math.round(30 * siegeDmgMult);
    let color = '#FB7185';
    let accent = '#FDA4AF';
    let name = 'Разведчик';
    let renderType: EnemyType | 'base_siege_boss' = 'scout';
    let isBoss = false;
    let isMiniBoss = false;
    let isMeleeBoss = false;
    let siegeBossArchetype: SiegeBossArchetypeId | undefined;
    let isOmegaBoss = false;
    let bossUltName: string | undefined;
    let bossUltCd: number | undefined;

    if (kind === 'assassin') {
      hp = baseMobHp * 1.1;
      speed = 134;
      radius = 14;
      bulletDamage = Math.round(22 * siegeDmgMult);
      contactDamage = Math.round(40 * siegeDmgMult);
      color = '#E879F9';
      accent = '#F43F5E';
      name = 'Ассасин Разлома';
      renderType = 'phase_jumper';
    } else if (kind === 'boss') {
      const resolved = resolveSiegeBossForLevel(this.siegeLevel);
      const def = resolved.def;
      isBoss = true;
      isOmegaBoss = resolved.isOmega;
      siegeBossArchetype = def.id;
      bossUltName = def.ultName;
      bossUltCd = Math.max(5.5, def.ultCooldownSec * (resolved.isOmega ? 0.82 : 1.0) * 0.55);
      const omegaHpMult = resolved.isOmega ? 1.18 + resolved.tierIndex * 0.08 : 1.0;
      hp = this.heroEffectiveDps * 20 * def.hpMult * Math.min(1.65, siegeMult) * omegaHpMult;
      speed = def.baseSpeed * (resolved.isOmega ? 1.12 : 1.0);
      radius = def.radius;
      bulletDamage = Math.round(def.bulletDamage * siegeDmgMult * (resolved.isOmega ? 1.12 : 1.0));
      contactDamage = Math.round(def.contactDamage * siegeDmgMult * (resolved.isOmega ? 1.15 : 1.0));
      color = def.color;
      accent = def.accent;
      name = resolved.displayName;
      renderType = 'base_siege_boss';
    }

    if (kind === 'shieldbearer') {
      name = 'Щитоносец';
      renderType = 'shieldbearer';
      hp = baseMobHp * 1.75;
      speed = 56;
      radius = 19;
      bulletDamage = Math.round(20 * siegeDmgMult);
      contactDamage = Math.round(36 * siegeDmgMult);
      color = '#F59E0B';
      accent = '#FDE68A';
    } else if (kind === 'sapper') {
      name = 'Сапёр';
      renderType = 'sapper';
      hp = baseMobHp * 1.1;
      speed = 98;
      radius = 16;
      bulletDamage = 0;
      contactDamage = Math.round(58 * siegeDmgMult);
      color = '#EF4444';
      accent = '#FCA5A5';
    } else if (kind === 'phase_jumper') {
      name = 'Фантом-снайпер';
      renderType = 'sniper';
      hp = baseMobHp * 1.3;
      speed = 68;
      radius = 17;
      bulletDamage = Math.round(30 * siegeDmgMult);
      contactDamage = Math.round(28 * siegeDmgMult);
      color = '#A855F7';
      accent = '#E9D5FF';
    } else if (kind === 'juggernaut') {
      name = 'Джаггернаут';
      renderType = 'juggernaut';
      hp = baseMobHp * 3.1;
      speed = 44;
      radius = 23;
      bulletDamage = Math.round(25 * siegeDmgMult);
      contactDamage = Math.round(54 * siegeDmgMult);
      color = '#F97316';
      accent = '#FDBA74';
    } else if (kind === 'miniboss') {
      name = 'Осадный Страж';
      renderType = 'juggernaut';
      isMiniBoss = true;
      hp = this.heroEffectiveDps * 7.2 * waveMult * Math.min(1.4, siegeMult);
      speed = 46;
      radius = 26;
      bulletDamage = Math.round(24 * siegeDmgMult);
      contactDamage = Math.round(56 * siegeDmgMult);
      color = '#F59E0B';
      accent = '#FDE047';
    }

    this.enemies.push({
      id: this.idCounter++,
      kind,
      renderType,
      name,
      x: isBoss ? BDA_WORLD_W / 2 : x,
      y: isBoss ? 68 : y,
      vx: 0,
      vy: 0,
      headingAngle: Math.PI / 2,
      radius,
      hp: Math.round(hp),
      maxHp: Math.round(hp),
      shield: kind === 'shieldbearer' ? Math.round(hp * 0.45) : 0,
      maxShield: kind === 'shieldbearer' ? Math.round(hp * 0.45) : 0,
      speed,
      bulletDamage,
      contactDamage,
      fireCd: isBoss ? 1.1 : 1.0 + Math.random() * 0.9,
      patternIdx: 0,
      stunTimer: 0,
      slowTimer: 0,
      hitFlash: 0,
      muzzleFlash: 0,
      meleeFlash: 0,
      meleeCd: 0,
      recoilOffset: 0,
      isBoss,
      isMiniBoss,
      isMeleeBoss,
      dashCd: kind === 'assassin' ? 2.4 : isMeleeBoss ? 3.2 : 0,
      siegeBossArchetype,
      isOmegaBoss,
      bossUltName,
      bossUltCd,
      bossUltPhase: isBoss ? 'idle' : undefined,
      bossUltTimer: 0,
      bossUltDuration: 0,
      bossUltTickCd: 0,
      color,
      accent,
      telegraphTimer: 0,
      telegraphAngle: Math.PI / 2,
    });
  }

  // ==================== UPDATE LOOP ====================
  private update(dt: number) {
    this.elapsedSec += dt;
    if (this.bannerTimer > 0) this.bannerTimer = Math.max(0, this.bannerTimer - dt);
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 18);
    if (this.weaponShakeCooldown > 0) {
      this.weaponShakeCooldown = Math.max(0, this.weaponShakeCooldown - dt);
    }

    const dashRate = this.ultAegisShieldTimer > 0 ? 1.3 : 1.0;
    const prevDashCd = this.dashCooldown;
    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt * dashRate);
    if (prevDashCd > 0 && this.dashCooldown <= 0) {
      this.dashReadyFlash = 0.45;
    }
    if (this.dashReadyFlash > 0) this.dashReadyFlash = Math.max(0, this.dashReadyFlash - dt);
    if (this.ccDamageFlash > 0) this.ccDamageFlash = Math.max(0, this.ccDamageFlash - dt);
    if (this.overdriveActiveTimer > 0) {
      this.overdriveActiveTimer = Math.max(0, this.overdriveActiveTimer - dt);
    }
    if (this.flowDirty) {
      this.computeFlowField();
    }
    // Tech protocol: perimeter_self_repair — умеренный авторемонт только живых построек (не воскрешает и не перекрывает фокус врагов)
    if (this.protocolPerimeterRepairPct > 0) {
      this.perimeterRepairTimer -= dt;
      if (this.perimeterRepairTimer <= 0) {
        this.perimeterRepairTimer = 5.5;
        const cappedPct = Math.min(0.045, this.protocolPerimeterRepairPct);
        for (const b of this.buildings) {
          if (!this.isSolidStructure(b) || b.hp >= b.maxHp) continue;
          const heal = Math.max(4, Math.round(b.maxHp * cappedPct));
          b.hp = Math.min(b.maxHp, b.hp + heal);
        }
      }
    }

    // Wave progression
    if (this.waveIndex === 0) {
      this.wavePauseTimer -= dt;
      if (this.wavePauseTimer <= 0) this.startNextWave();
    } else if (this.spawnQueue.length > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const next = this.spawnQueue.shift()!;
        this.spawnEnemy(next.kind);
        this.spawnTimer = this.spawnQueue[0]?.delay ?? 0.8;
      }
    } else if (this.enemies.length === 0) {
      if (this.waveIndex >= this.totalWaves) {
        this.finishMatch(true);
        return;
      } else {
        this.wavePauseTimer -= dt;
        if (this.wavePauseTimer <= 0) {
          this.wavePauseTimer = 1.05;
          this.startNextWave();
        }
      }
    }

    this.updateHero(dt);
    this.updateCamera(dt);
    this.updateSupportUnits(dt);
    this.updateEnemies(dt);
    this.updatePendingBursts(dt);
    this.updateProjectiles(dt);
    this.updateMiniSingularities(dt);
    this.updateGroundHazards(dt);
    this.updatePickupsAndEffects(dt);

    // Check Command Center survival
    const cc = this.buildings.find((b) => b.isCommandCenter);
    if (!cc || !cc.alive) {
      this.finishMatch(false);
      return;
    }

    this.hudThrottle -= dt;
    if (this.hudThrottle <= 0) {
      this.hudThrottle = 0.08;
      this.emitHud();
    }
  }

  private updateCamera(dt: number) {
    if (this.heroRespawnTimer <= 0) {
      // Slightly offset camY downward (+26px) so more forward field is visible above bottom HUD
      this.camX = this.heroX;
      this.camY = Math.min(BDA_WORLD_H - 120, this.heroY + 26);
      return;
    }
    const cc = this.buildings.find((b) => b.isCommandCenter);
    const targetX = cc ? cc.x : BDA_WORLD_W / 2;
    const targetY = cc ? cc.y : BDA_WORLD_H - 190;
    const smooth = 1 - Math.exp(-6.0 * dt);
    this.camX += (targetX - this.camX) * smooth;
    this.camY += (targetY - this.camY) * smooth;
  }

  /**
   * Axis-separated hero movement & smooth wall-sliding collision resolution.
   * Never resets or clears joystick input on contact with any building.
   */
  private moveHeroWithSliding(dx: number, dy: number) {
    const r = this.heroRadius;
    const cornerNudge = 7;
    if (this.heroSlowTimer > 0) {
      dx *= 0.6;
      dy *= 0.6;
    }

    // 1. Resolve X axis independently
    this.heroX = Math.max(20, Math.min(BDA_WORLD_W - 20, this.heroX + dx));
    for (const b of this.buildings) {
      if (!this.isSolidStructure(b)) continue;
      const hw = b.w / 2 + r;
      const hh = b.h / 2 + r;
      const diffX = this.heroX - b.x;
      const diffY = this.heroY - b.y;
      if (Math.abs(diffX) < hw && Math.abs(diffY) < hh) {
        // Gentle corner slide if barely clipping top/bottom edge
        const penY = hh - Math.abs(diffY);
        if (penY <= cornerNudge && Math.abs(dy) < 0.01) {
          this.heroY += diffY >= 0 ? penY : -penY;
        } else {
          this.heroX = diffX >= 0 ? b.x + hw : b.x - hw;
        }
      }
    }

    // 2. Resolve Y axis independently
    this.heroY = Math.max(58, Math.min(BDA_WORLD_H - 24, this.heroY + dy));
    for (const b of this.buildings) {
      if (!this.isSolidStructure(b)) continue;
      const hw = b.w / 2 + r;
      const hh = b.h / 2 + r;
      const diffX = this.heroX - b.x;
      const diffY = this.heroY - b.y;
      if (Math.abs(diffX) < hw && Math.abs(diffY) < hh) {
        // Gentle corner slide if barely clipping left/right edge
        const penX = hw - Math.abs(diffX);
        if (penX <= cornerNudge && Math.abs(dx) < 0.01) {
          this.heroX += diffX >= 0 ? penX : -penX;
        } else {
          this.heroY = diffY >= 0 ? b.y + hh : b.y - hh;
        }
      }
    }
  }

  private updateHero(dt: number) {
    if (this.heroHitFlash > 0) this.heroHitFlash = Math.max(0, this.heroHitFlash - dt * 4);
    if (this.heroInvulnTimer > 0) this.heroInvulnTimer = Math.max(0, this.heroInvulnTimer - dt);
    if (this.heroSlowTimer > 0) this.heroSlowTimer = Math.max(0, this.heroSlowTimer - dt);
    if (this.heroMuzzleFlash > 0) this.heroMuzzleFlash = Math.max(0, this.heroMuzzleFlash - dt * 9);
    if (this.heroRecoil > 0) this.heroRecoil = Math.max(0, this.heroRecoil - dt * 16);
    if (this.shieldCooldown > 0) this.shieldCooldown = Math.max(0, this.shieldCooldown - dt);
    if (this.trapCooldown > 0) this.trapCooldown = Math.max(0, this.trapCooldown - dt);
    if (this.bombCooldown > 0) this.bombCooldown = Math.max(0, this.bombCooldown - dt);

    // Update thrown AoE Bombs
    for (let i = this.activeBombs.length - 1; i >= 0; i--) {
      const bomb = this.activeBombs[i];
      bomb.flightTimer += dt;
      const t = Math.min(1, bomb.flightTimer / bomb.flightDuration);
      bomb.x = bomb.startX + (bomb.targetX - bomb.startX) * t;
      bomb.y = bomb.startY + (bomb.targetY - bomb.startY) * t;
      if (t >= 1) {
        // High AoE explosion + knockback on regular mobs
        for (let j = this.enemies.length - 1; j >= 0; j--) {
          const e = this.enemies[j];
          const d = Math.hypot(e.x - bomb.x, e.y - bomb.y);
          if (d <= bomb.radius + e.radius) {
            this.damageEnemy(e, bomb.damage, '#F43F5E');
            if (!e.isBoss && e.hp > 0) {
              const ang = Math.atan2(e.y - bomb.y, e.x - bomb.x);
              const safe = this.resolveSafePoint(e.x + Math.cos(ang) * 48, e.y + Math.sin(ang) * 48, e.radius + 4);
              e.x = safe.x;
              e.y = safe.y;
            }
          }
        }
        if (this.blastWaves.length < 22) {
          this.blastWaves.push(
            {
              x: bomb.x,
              y: bomb.y,
              r: 16,
              maxR: bomb.radius,
              life: 0.36,
              maxLife: 0.36,
              color: '#F43F5E',
            },
            {
              x: bomb.x,
              y: bomb.y,
              r: 10,
              maxR: bomb.radius * 0.68,
              life: 0.26,
              maxLife: 0.26,
              color: '#FEF08A',
            }
          );
        }
        this.spawnBurst(bomb.x, bomb.y, '#FB923C', 20);
        this.spawnBurst(bomb.x, bomb.y, '#FEF9C3', 10);
        this.screenShake = Math.max(this.screenShake, 5.2);
        soundEngine.bombDetonate();
        this.activeBombs.splice(i, 1);
      }
    }

    for (let i = this.blastWaves.length - 1; i >= 0; i--) {
      const bw = this.blastWaves[i];
      bw.life -= dt;
      const p = 1 - Math.max(0, bw.life / bw.maxLife);
      bw.r = 16 + (bw.maxR - 16) * p;
      if (bw.life <= 0) this.blastWaves.splice(i, 1);
    }
    if (this.activeShieldTimer > 0) {
      this.activeShieldTimer = Math.max(0, this.activeShieldTimer - dt);
      if (this.activeShieldTimer <= 0) this.activeShieldHp = 0;
    }
    if (this.activeShieldFlash > 0) this.activeShieldFlash = Math.max(0, this.activeShieldFlash - dt * 5);

    // Update Decoy Traps (flight arc -> active pulsing beacon -> EMP burst)
    for (let i = this.activeTraps.length - 1; i >= 0; i--) {
      const trap = this.activeTraps[i];
      if (trap.hitFlash > 0) trap.hitFlash = Math.max(0, trap.hitFlash - dt * 5);
      if (trap.state === 'flying') {
        trap.flightTimer += dt;
        const t = Math.min(1, trap.flightTimer / trap.flightDuration);
        trap.x = trap.startX + (trap.targetX - trap.startX) * t;
        trap.y = trap.startY + (trap.targetY - trap.startY) * t;
        if (t >= 1) {
          trap.state = 'active';
          soundEngine.gravityShift();
          this.spawnBurst(trap.x, trap.y, '#FB923C', 12);
        }
      } else {
        trap.lifeTimer -= dt;
        if (trap.lifeTimer <= 0 || trap.hp <= 0) {
          // EMP burst on expiration or destruction — routes through damageEnemy() for kill count, Ult charge, bossDefeated & adminDamageMult!
          const empDmg = Math.round(this.heroEffectiveDps * 0.95 * this.protocolTrapMult);
          for (let j = this.enemies.length - 1; j >= 0; j--) {
            const e = this.enemies[j];
            if (!e) continue;
            if (Math.hypot(e.x - trap.x, e.y - trap.y) <= trap.aggroRadius * 0.85) {
              e.slowTimer = Math.max(e.slowTimer, 1.4);
              this.damageEnemy(e, empDmg, '#2DD4BF');
            }
          }
          this.spawnBurst(trap.x, trap.y, '#2DD4BF', 18);
          this.spawnFloatingText(trap.x, trap.y - 18, 'ЭМИ-ВСПЛЕСК!', '#2DD4BF');
          this.activeTraps.splice(i, 1);
        }
      }
    }

    // Respawn handling
    if (this.heroRespawnTimer > 0) {
      this.heroRespawnTimer -= dt;
      if (this.heroRespawnTimer <= 0) {
        this.heroRespawnTimer = 0;
        this.heroX = BDA_WORLD_W / 2;
        this.heroY = BDA_WORLD_H - 190;
        this.heroHp = this.heroMaxHp;
        this.heroShield = this.heroMaxShield;
        this.heroInvulnTimer = 2.0;
        this.spawnBurst(this.heroX, this.heroY, '#2DD4BF', 18);
        this.spawnFloatingText(this.heroX, this.heroY - 28, 'ГЕРОЙ В СТРОЮ!', '#2DD4BF');
        soundEngine.heroDeployThud();
      }
      return;
    }

    // Shield regeneration (longer 4.3s delay so cover & dash matter)
    if (this.heroShieldRegenDelay > 0) {
      this.heroShieldRegenDelay -= dt;
    } else if (this.heroShield < this.heroMaxShield) {
      this.heroShield = Math.min(this.heroMaxShield, this.heroShield + this.heroMaxShield * 0.24 * dt);
    }

    // Movement / Dash with smooth dt-independent inertia & X/Y axis sliding + per-Ult speed scaling
    const moveSpeed = 235 * this.getHeroUltSpeedMultiplier();
    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      const dashSpeed = 740;
      this.heroVelX = this.dashDirX * dashSpeed;
      this.heroVelY = this.dashDirY * dashSpeed;
      this.moveHeroWithSliding(this.heroVelX * dt, this.heroVelY * dt);
      this.dashGhosts.push({
        x: this.heroX,
        y: this.heroY,
        angle: this.heroAimAngle,
        life: 0.18,
        maxLife: 0.18,
      });
    } else {
      // Dynamic flight engine trail (bounded to 12 points for mobile 60 FPS)
      for (let ti = this.heroTrail.length - 1; ti >= 0; ti--) {
        this.heroTrail[ti].life -= dt;
        if (this.heroTrail[ti].life <= 0) {
          this.heroTrail.splice(ti, 1);
        }
      }
      if (this.heroTrailEmitCd > 0) this.heroTrailEmitCd -= dt;
      const moveMag = Math.hypot(this.heroVelX, this.heroVelY);
      if (moveMag > 30 && this.heroTrailEmitCd <= 0) {
        this.heroTrailEmitCd = 0.026;
        if (this.heroTrail.length >= 12) this.heroTrail.shift();
        const trailAngle = Math.atan2(this.heroVelY, this.heroVelX);
        this.heroTrail.push({
          x: this.heroX - Math.cos(trailAngle) * 11,
          y: this.heroY - Math.sin(trailAngle) * 11,
          life: 0.24,
          maxLife: 0.24,
        });
      }

      const targetVx = this.joyX * moveSpeed;
      const targetVy = this.joyY * moveSpeed;
      const hasInput = Math.hypot(this.joyX, this.joyY) > 0.01;
      if (hasInput) {
        // Direct instant velocity lock on joystick input for zero-lag arcade dodging
        this.heroVelX = targetVx;
        this.heroVelY = targetVy;
      } else {
        // Ultra-crisp stop when releasing the stick
        const stopRate = 1 - Math.exp(-48 * dt);
        this.heroVelX += (0 - this.heroVelX) * stopRate;
        this.heroVelY += (0 - this.heroVelY) * stopRate;
      }
      if (Math.hypot(this.heroVelX, this.heroVelY) > 1.5) {
        this.moveHeroWithSliding(this.heroVelX * dt, this.heroVelY * dt);
      }
    }

    // Update Hero-coupled Ultimate state machine
    this.updateHeroUltimate(dt);

    // Pause regular weapon auto-fire during Ults that commandeer the Hero's weapon (Circular Barrage, Annihilation Beam, Supernova Charge)
    const st = this.heroUltState;
    const weaponOccupied =
      (st.activeUltId === 'circular_barrage' && st.phase === 'active') ||
      (st.activeUltId === 'annihilation_beam' && (st.phase === 'charge' || st.phase === 'active')) ||
      (st.activeUltId === 'supernova_collapse' && st.phase === 'charge');

    if (weaponOccupied) {
      return;
    }

    // Auto-aim & auto-fire at nearest enemy (+15% faster base fire rate)
    let nearest: ActionEnemy | null = null;
    let bestDist = 480;
    for (const e of this.enemies) {
      const d = Math.hypot(e.x - this.heroX, e.y - this.heroY);
      if (d < bestDist) {
        bestDist = d;
        nearest = e;
      }
    }

    if (nearest) {
      this.heroAimAngle = Math.atan2(nearest.y - this.heroY, nearest.x - this.heroX);
      this.heroFireCd -= dt * 1.15 * (this.overdriveActiveTimer > 0 ? 1.25 : 1.0);
      if (this.heroFireCd <= 0) {
        this.heroFireCd = 1 / this.heroFireRate;
        this.fireHeroWeapon(this.heroAimAngle);
      }
    } else {
      if (Math.hypot(this.joyX, this.joyY) > 0.1) {
        this.heroAimAngle = Math.atan2(this.joyY, this.joyX);
      }
      this.heroFireCd = Math.max(0, this.heroFireCd - dt);
      this.heroBarrelHeat = Math.max(0, this.heroBarrelHeat - dt * 0.45);
      this.heroVoidRampStacks = Math.max(0, this.heroVoidRampStacks - dt * 1.4);
    }
  }

  private getWeaponArchetype(): 'pulse' | 'fan' | 'rail' | 'ricochet' | 'missile' {
    const id = this.weapon.id;
    if (id.includes('shotgun') || id.includes('scatter') || id.includes('trident') || id.includes('acid')) {
      return 'fan';
    }
    if (id.includes('rail') || id.includes('sniper') || id.includes('chrono') || (this.weapon.pierceCount || 0) >= 2) {
      return 'rail';
    }
    if (id.includes('tesla') || id.includes('arc') || id.includes('disc') || id.includes('resonance') || id.includes('blade')) {
      return 'ricochet';
    }
    if (id.includes('rocket') || id.includes('mortar') || id.includes('annihilator') || (this.weapon.splashRadius || 0) >= 40) {
      return 'missile';
    }
    return 'pulse';
  }

  private fireHeroWeapon(angle: number) {
    const isCrit = Math.random() < this.heroCritChance;
    const dmg = Math.round(this.heroShotDamage * (isCrit ? this.heroCritMult : 1));
    const archetype = this.getWeaponArchetype();
    const baseColor = isCrit ? '#FDE047' : this.weapon.projectileColor || '#38BDF8';

    this.heroMuzzleFlash = 1.0;
    this.heroRecoil = 3.2;
    this.heroBarrelHeat = Math.min(1, this.heroBarrelHeat + 0.14);
    this.heroBarrelSpin = (this.heroBarrelSpin + 0.85) % (Math.PI * 2);
    this.heroVoidRampStacks = Math.min(8, this.heroVoidRampStacks + 0.5);

    if (archetype === 'fan') {
      // 2. Fan / Shotgun: 4 plasma bolts in a tight cone
      const count = 4;
      for (let s = 0; s < count; s++) {
        const a = angle + (s - (count - 1) / 2) * 0.13;
        this.projectiles.push({
          id: this.idCounter++,
          fromPlayer: true,
          projKind: 'plasma',
          x: this.heroX + Math.cos(a) * 18,
          y: this.heroY + Math.sin(a) * 18,
          vx: Math.cos(a) * 680,
          vy: Math.sin(a) * 680,
          radius: 4.5,
          damage: Math.round(dmg * 0.42),
          color: baseColor,
          life: 0.72,
          pierceLeft: 1,
          splashRadius: 0,
          splashMult: 0,
          hitIds: [],
        });
      }
    } else if (archetype === 'rail') {
      // 3. Piercing Rail: ultra-fast bolt piercing 3 enemies
      this.projectiles.push({
        id: this.idCounter++,
        fromPlayer: true,
        projKind: 'sniper_bolt',
        x: this.heroX + Math.cos(angle) * 20,
        y: this.heroY + Math.sin(angle) * 20,
        vx: Math.cos(angle) * 940,
        vy: Math.sin(angle) * 940,
        radius: isCrit ? 5.6 : 4.6,
        damage: Math.round(dmg * 1.15),
        color: '#67E8F9',
        life: 1.1,
        pierceLeft: 3,
        splashRadius: 0,
        splashMult: 0,
        hitIds: [],
      });
    } else if (archetype === 'ricochet') {
      // 4. Ricochet / Chain: bounces to nearby enemy on hit
      this.projectiles.push({
        id: this.idCounter++,
        fromPlayer: true,
        projKind: 'plasma',
        x: this.heroX + Math.cos(angle) * 18,
        y: this.heroY + Math.sin(angle) * 18,
        vx: Math.cos(angle) * 730,
        vy: Math.sin(angle) * 730,
        radius: 5.0,
        damage: dmg,
        color: '#A78BFA',
        life: 1.25,
        pierceLeft: 1,
        splashRadius: 0,
        splashMult: 0,
        bouncesLeft: 2,
        hitIds: [],
      });
    } else if (archetype === 'missile') {
      // 5. Homing Explosive Missile: AoE splash
      this.projectiles.push({
        id: this.idCounter++,
        fromPlayer: true,
        projKind: 'mortar_shell',
        x: this.heroX + Math.cos(angle) * 18,
        y: this.heroY + Math.sin(angle) * 18,
        vx: Math.cos(angle) * 600,
        vy: Math.sin(angle) * 600,
        radius: 6.0,
        damage: Math.round(dmg * 1.05),
        color: '#FB923C',
        life: 1.4,
        pierceLeft: 1,
        splashRadius: 68,
        splashMult: 0.65,
        homing: true,
        hitIds: [],
      });
    } else {
      // 1. Pulse (standard): fast twin cyan bolts (+25% speed = 700)
      const perpX = -Math.sin(angle) * 5;
      const perpY = Math.cos(angle) * 5;
      for (const side of [-1, 1]) {
        this.projectiles.push({
          id: this.idCounter++,
          fromPlayer: true,
          projKind: 'plasma',
          x: this.heroX + Math.cos(angle) * 18 + perpX * side,
          y: this.heroY + Math.sin(angle) * 18 + perpY * side,
          vx: Math.cos(angle) * 700,
          vy: Math.sin(angle) * 700,
          radius: isCrit ? 4.8 : 3.9,
          damage: Math.round(dmg * 0.56),
          color: baseColor,
          life: 1.25,
          pierceLeft: Math.max(1, this.weapon.pierceCount || 1),
          splashRadius: this.weapon.splashRadius ? Math.min(54, this.weapon.splashRadius) : 0,
          splashMult: this.weapon.splashMult || 0,
          singularityPull: Boolean(this.weapon.singularityPull),
          hitIds: [],
        });
      }
    }
    soundEngine.shot(isCrit, this.weapon.id);
  }

  private updateSupportUnits(dt: number) {
    for (const b of this.buildings) {
      if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt * 4);
      if (b.muzzleFlash > 0) b.muzzleFlash = Math.max(0, b.muzzleFlash - dt * 6);
      if (b.frozenTimer && b.frozenTimer > 0) b.frozenTimer = Math.max(0, b.frozenTimer - dt);
      if (b.beamTimer && b.beamTimer > 0) {
        b.beamTimer = Math.max(0, b.beamTimer - dt);
        if (b.beamTimer <= 0) b.beamRampSec = 0;
      }
    }

    // Update mortar arcs & detonate on landing
    for (let i = this.mortarArcs.length - 1; i >= 0; i--) {
      const m = this.mortarArcs[i];
      m.t += dt;
      if (m.t >= m.dur) {
        this.spawnBurst(m.tx, m.ty, m.color, 12);
        this.turretPulses.push({ x: m.tx, y: m.ty, r: 8, maxR: m.splash, life: 0.35, maxLife: 0.35, color: m.color });
        for (const e of this.enemies) {
          if (Math.hypot(e.x - m.tx, e.y - m.ty) <= m.splash + e.radius) {
            this.damageEnemy(e, m.dmg, m.color);
          }
        }
        this.mortarArcs.splice(i, 1);
      }
    }

    // Update radial turret/repair/cryo pulses
    for (let i = this.turretPulses.length - 1; i >= 0; i--) {
      const p = this.turretPulses[i];
      p.life -= dt;
      p.r = p.maxR * (1 - Math.max(0, p.life / p.maxLife));
      if (p.life <= 0) this.turretPulses.splice(i, 1);
    }

    // Rearm triggered traps between waves
    if (this.waveIndex > this.lastTrapRearmWave) {
      this.lastTrapRearmWave = this.waveIndex;
      for (const b of this.buildings) {
        if (b.isTrap) b.trapTriggered = false;
      }
    }

    // Trigger EMP mines & Cryo traps when enemies step on them
    for (const tr of this.buildings) {
      if (!tr.isTrap || !tr.alive || tr.trapTriggered) continue;
      const hitEnemy = this.enemies.find((e) => Math.hypot(e.x - tr.x, e.y - tr.y) <= 28 + e.radius);
      if (!hitEnemy) continue;
      tr.trapTriggered = true;
      if (tr.defId === 'emp_mine') {
        soundEngine.empBlast();
        const empR = 78 + tr.level * 4;
        const empDmg = Math.round(55 + tr.level * 18);
        this.turretPulses.push({ x: tr.x, y: tr.y, r: 6, maxR: empR, life: 0.45, maxLife: 0.45, color: '#FACC15' });
        this.spawnBurst(tr.x, tr.y, '#FACC15', 14);
        for (const e of this.enemies) {
          if (Math.hypot(e.x - tr.x, e.y - tr.y) <= empR + e.radius) {
            this.damageEnemy(e, empDmg, '#FACC15');
            e.stunTimer = Math.max(e.stunTimer, e.isBoss ? 1.1 : 2.4);
          }
        }
      } else {
        // cryo_trap: 45% slow zone (slowTimer)
        soundEngine.skillStasisStorm();
        const cryoR = 84 + tr.level * 4;
        this.groundHazards.push({
          id: this.idCounter++,
          x: tr.x,
          y: tr.y,
          radius: cryoR,
          timer: 4.8,
          maxTimer: 4.8,
          damage: 0,
          color: '#38BDF8',
          kind: 'cryo_field',
        });
        this.turretPulses.push({ x: tr.x, y: tr.y, r: 6, maxR: cryoR, life: 0.45, maxLife: 0.45, color: '#38BDF8' });
        for (const e of this.enemies) {
          if (Math.hypot(e.x - tr.x, e.y - tr.y) <= cryoR + e.radius) {
            e.slowTimer = Math.max(e.slowTimer, 4.0);
          }
        }
      }
    }

    // Passive periodic building repair from alive Nano-Incubators (не воскрешает разрушенные и не перекрывает фокус)
    const incubators = this.buildings.filter((b) => this.isSolidStructure(b) && b.defId === 'nano_incubator');
    if (incubators.length > 0) {
      this.nanoRepairCd -= dt;
      if (this.nanoRepairCd <= 0) {
        this.nanoRepairCd = 5.0;
        const damaged = this.buildings
          .filter((b) => this.isSolidStructure(b) && b.hp < b.maxHp)
          .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
        if (damaged) {
          const rawHeal = incubators.reduce((acc, inc) => acc + 14 + Math.min(10, inc.level) * 4, 0);
          const healAmt = Math.min(Math.round(damaged.maxHp * 0.08), Math.round(rawHeal));
          damaged.hp = Math.min(damaged.maxHp, damaged.hp + healAmt);
          this.turretPulses.push({ x: damaged.x, y: damaged.y, r: 4, maxR: 36, life: 0.4, maxLife: 0.4, color: '#34D399' });
          this.spawnFloatingText(damaged.x, damaged.y - 18, `+${healAmt}`, '#34D399');
        }
      }
    }

    // Nova mini-hero periodic repair pulse for damaged alive buildings & Hero (умеренный, не воскрешает)
    const novaHero = this.miniHeroes.find((mh) => mh.kind === 'nova');
    if (novaHero) {
      this.novaHealCd -= dt;
      if (this.novaHealCd <= 0) {
        this.novaHealCd = 4.6;
        const damaged = this.buildings
          .filter((b) => this.isSolidStructure(b) && b.hp < b.maxHp)
          .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
        if (damaged) {
          const heal = Math.round(damaged.maxHp * 0.045 + 10);
          damaged.hp = Math.min(damaged.maxHp, damaged.hp + heal);
          this.turretPulses.push({ x: novaHero.x, y: novaHero.y, r: 6, maxR: 68, life: 0.45, maxLife: 0.45, color: '#34D399' });
          this.spawnFloatingText(damaged.x, damaged.y - 16, `+${heal}`, '#34D399');
        } else if (this.heroHp < this.heroMaxHp && this.heroRespawnTimer <= 0) {
          const hHeal = Math.round(this.heroMaxHp * 0.05);
          this.heroHp = Math.min(this.heroMaxHp, this.heroHp + hHeal);
          this.turretPulses.push({ x: novaHero.x, y: novaHero.y, r: 6, maxR: 62, life: 0.4, maxLife: 0.4, color: '#34D399' });
        }
      }
    }

    const aliveTurrets = this.buildings.filter((b) => this.isSolidStructure(b) && b.isTurret && !(b.frozenTimer && b.frozenTimer > 0));
    if (aliveTurrets.length === 0 && this.miniHeroes.length === 0) return;

    // Real per-turret DPS scaled by Garrison bonuses with gentle soft-cap (>6 turrets) instead of flat budget division!
    const turretSoftCap = aliveTurrets.length > 6 ? 6 / Math.sqrt(aliveTurrets.length * 6) : 1.0;

    // 1. All 8 Combat Turret Types using real attackDamage / attackRate / attackRange / level / specId + Garrison
    for (const b of aliveTurrets) {
      const rateMult = (b.overclocked ? 1.15 : 1.0) * this.garrisonSpeedMult;
      const rangePx = (b.attackRangePx || 300) * (b.rangeBonusMult || 1.0);
      b.fireCd -= dt * rateMult;
      if (b.fireCd <= 0 && this.enemies.length > 0) {
        let target: ActionEnemy | null = null;
        if (b.turretKind === 'rail' || b.turretKind === 'inferno') {
          // Prioritize bosses / heaviest enemies in range
          let bestScore = -1;
          for (const e of this.enemies) {
            const d = Math.hypot(e.x - b.x, e.y - b.y);
            if (d > rangePx) continue;
            const sc = (e.isBoss ? 50000 : 0) + e.hp - d * 2;
            if (sc > bestScore) {
              bestScore = sc;
              target = e;
            }
          }
        } else {
          let bestD = rangePx;
          for (const e of this.enemies) {
            const d = Math.hypot(e.x - b.x, e.y - b.y);
            if (d < bestD) {
              bestD = d;
              target = e;
            }
          }
        }

        if (target) {
          b.aimAngle = Math.atan2(target.y - b.y, target.x - b.x);
          const baseRate = b.attackRate || 1.5;
          const levelBonus = 1 + Math.max(0, b.level - 1) * 0.14;
          const rawTurretDmg = Math.max(12, (b.attackDamage || 24) * levelBonus) * this.garrisonDmgMult * turretSoftCap;
          const heroFloor = (this.heroEffectiveDps * 0.085) / Math.max(0.5, baseRate);
          const baseDmg = Math.max(10, Math.round(Math.max(rawTurretDmg, heroFloor)));
          b.muzzleFlash = 1;
          soundEngine.turretShot(b.turretKind || 'perimeter');

          if (b.turretKind === 'mortar') {
            b.fireCd = 1 / Math.max(0.35, baseRate);
            const dist = Math.hypot(target.x - b.x, target.y - b.y);
            this.mortarArcs.push({
              sx: b.x,
              sy: b.y - 8,
              tx: target.x,
              ty: target.y,
              t: 0,
              dur: Math.max(0.55, Math.min(1.05, dist / 340)),
              dmg: baseDmg,
              splash: b.specId === 'b' ? 66 : 52,
              color: '#F97316',
            });
          } else if (b.turretKind === 'laser' || b.turretKind === 'inferno') {
            const tickSec = 0.2;
            b.fireCd = tickSec;
            if (b.beamTargetId === target.id) {
              b.beamRampSec = Math.min(4.0, (b.beamRampSec || 0) + tickSec);
            } else {
              b.beamTargetId = target.id;
              b.beamRampSec = 0;
            }
            const maxRamp = b.turretKind === 'inferno' ? 2.4 : 0.85; // Inferno ramps up to x3.4!
            const rampMult = 1 + (b.beamRampSec / 4.0) * maxRamp;
            b.beamEndX = target.x;
            b.beamEndY = target.y;
            b.beamTimer = 0.24;
            this.damageEnemy(target, Math.max(4, Math.round(baseDmg * tickSec * baseRate * rampMult)), b.accent);
          } else if (b.turretKind === 'cryo') {
            b.fireCd = 1 / Math.max(0.5, baseRate);
            const pulseR = Math.min(rangePx, 155);
            this.turretPulses.push({ x: b.x, y: b.y, r: 8, maxR: pulseR, life: 0.42, maxLife: 0.42, color: '#38BDF8' });
            for (const e of this.enemies) {
              if (Math.hypot(e.x - b.x, e.y - b.y) <= pulseR + e.radius) {
                this.damageEnemy(e, Math.round(baseDmg * 0.7), '#38BDF8');
                e.slowTimer = Math.max(e.slowTimer, b.specId === 'a' ? 3.2 : 2.2);
              }
            }
          } else if (b.turretKind === 'flame') {
            b.fireCd = 1 / Math.max(1.2, baseRate);
            const coneRange = Math.min(rangePx, 175);
            for (const e of this.enemies) {
              const dx = e.x - b.x;
              const dy = e.y - b.y;
              const d = Math.hypot(dx, dy);
              if (d > coneRange + e.radius) continue;
              const angDiff = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - b.aimAngle), Math.cos(Math.atan2(dy, dx) - b.aimAngle)));
              if (angDiff <= 0.48) {
                this.damageEnemy(e, Math.round(baseDmg * 0.75), '#FB923C');
              }
            }
            // Occasional burning ground pool
            if (Math.random() < 0.28) {
              this.groundHazards.push({
                id: this.idCounter++,
                x: target.x,
                y: target.y,
                radius: 36,
                timer: 2.6,
                maxTimer: 2.6,
                damage: Math.max(4, Math.round(baseDmg * 0.25)),
                color: '#FB923C',
                kind: 'fire_pool',
              });
            }
            this.spawnBurst(b.x + Math.cos(b.aimAngle) * 34, b.y + Math.sin(b.aimAngle) * 34, '#FB923C', 4);
          } else if (b.turretKind === 'rail') {
            b.fireCd = 1 / Math.max(0.35, baseRate);
            this.projectiles.push({
              id: this.idCounter++,
              fromPlayer: true,
              projKind: 'sniper_bolt',
              x: b.x + Math.cos(b.aimAngle) * 22,
              y: b.y + Math.sin(b.aimAngle) * 22,
              vx: Math.cos(b.aimAngle) * 860,
              vy: Math.sin(b.aimAngle) * 860,
              radius: 4.5,
              damage: Math.round(baseDmg * (target.isBoss ? 1.35 : 1.0)),
              color: '#60A5FA',
              life: 1.0,
              pierceLeft: 4,
              splashRadius: 0,
              splashMult: 0,
              hitIds: [],
            });
          } else if (b.turretKind === 'tesla') {
            b.fireCd = 1 / Math.max(0.7, baseRate);
            const pts: Array<{ x: number; y: number }> = [{ x: b.x, y: b.y - 10 }];
            const hitSet = this.tmpChainHitSet;
            hitSet.clear();
            let cur: ActionEnemy | null = target;
            const maxJumps = b.specId === 'a' ? 4 : 3;
            for (let j = 0; j < maxJumps && cur; j++) {
              hitSet.add(cur.id);
              pts.push({ x: cur.x, y: cur.y });
              this.damageEnemy(cur, Math.round(baseDmg * Math.pow(0.82, j)), '#38BDF8');
              let next: ActionEnemy | null = null;
              let bestNd = 120;
              for (const cand of this.enemies) {
                if (hitSet.has(cand.id)) continue;
                const nd = Math.hypot(cand.x - cur.x, cand.y - cur.y);
                if (nd < bestNd) {
                  bestNd = nd;
                  next = cand;
                }
              }
              cur = next;
            }
            this.ultLightningArcs.push({ points: pts, life: 0.24, maxLife: 0.24, color: '#38BDF8' });
          } else {
            b.fireCd = 1 / Math.max(0.8, baseRate);
            this.projectiles.push({
              id: this.idCounter++,
              fromPlayer: true,
              projKind: 'plasma',
              x: b.x + Math.cos(b.aimAngle) * 20,
              y: b.y + Math.sin(b.aimAngle) * 20,
              vx: Math.cos(b.aimAngle) * 580,
              vy: Math.sin(b.aimAngle) * 580,
              radius: 3.6,
              damage: baseDmg,
              color: b.accent,
              life: 1.2,
              pierceLeft: b.specId === 'b' ? 2 : 1,
              splashRadius: 0,
              splashMult: 0,
              hitIds: [],
            });
          }
        } else {
          b.fireCd = 0.25;
        }
      }
    }

    // 2. Mini-heroes — distinct real combat roles (Titan shockwave/taunt, Valkyrie piercing rail crit, Nova stasis + shield regen)
    for (const mh of this.miniHeroes) {
      if (mh.muzzleFlash > 0) mh.muzzleFlash = Math.max(0, mh.muzzleFlash - dt * 7);
      const patrolX = mh.homeX + Math.sin(this.elapsedSec * 1.1 + mh.homeX) * 34;
      const patrolY = mh.homeY + Math.cos(this.elapsedSec * 0.9 + mh.homeY) * 16;
      const prevX = mh.x;
      const prevY = mh.y;
      mh.x += (patrolX - mh.x) * Math.min(1, dt * 3.5);
      mh.y += (patrolY - mh.y) * Math.min(1, dt * 3.5);
      const movedX = mh.x - prevX;
      const movedY = mh.y - prevY;
      const movedDist = Math.hypot(movedX, movedY);
      const strideFactor = mh.kind === 'titan' ? 0.19 : mh.kind === 'valkyrie' ? 0.23 : 0.21;
      if (movedDist > 0.05) {
        mh.walkPhase = ((mh.walkPhase || 0) + movedDist * strideFactor) % 6;
        mh.moveBlend = 1;
        if (Math.abs(movedX) > 0.02) {
          mh.facingLeft = movedX < 0;
        }
      } else {
        mh.moveBlend = 0;
      }

      const levelMult = 1 + (mh.level - 1) * 0.12;
      const allyDps = Math.max(18, this.heroEffectiveDps * 0.14 * levelMult * this.garrisonDmgMult);

      // Unique role active abilities
      mh.abilityCd -= dt;
      if (mh.abilityCd <= 0) {
        if (mh.kind === 'titan') {
          // Titan: Shockwave knockback + stun around Titan every 10s
          const nearby = this.enemies.filter((e) => Math.hypot(e.x - mh.x, e.y - mh.y) <= 135);
          if (nearby.length > 0) {
            mh.abilityCd = 10.0;
            const shockDmg = Math.round(allyDps * 1.9);
            this.turretPulses.push({ x: mh.x, y: mh.y, r: 8, maxR: 135, life: 0.42, maxLife: 0.42, color: '#F59E0B' });
            for (const e of nearby) {
              const ang = Math.atan2(e.y - mh.y, e.x - mh.x);
              const sp = this.resolveSafePoint(e.x + Math.cos(ang) * 52, e.y + Math.sin(ang) * 52, e.radius + 4);
              e.x = sp.x;
              e.y = sp.y;
              e.stunTimer = Math.max(e.stunTimer, e.isBoss ? 0.5 : 1.4);
              this.damageEnemy(e, shockDmg, '#F59E0B');
            }
            this.spawnFloatingText(mh.x, mh.y - 22, 'ТИТАН: ВОЛНА!', '#F59E0B');
          } else {
            mh.abilityCd = 1.0;
          }
        } else if (mh.kind === 'nova') {
          // Nova: Micro-shield regeneration for Hero & Command Center every 6s
          mh.abilityCd = 6.0;
          if (this.heroRespawnTimer <= 0 && this.heroShield < this.heroMaxShield) {
            const shieldAdd = Math.max(6, Math.round(this.heroMaxShield * 0.16));
            this.heroShield = Math.min(this.heroMaxShield, this.heroShield + shieldAdd);
            this.turretPulses.push({ x: mh.x, y: mh.y, r: 6, maxR: 72, life: 0.45, maxLife: 0.45, color: '#34D399' });
            this.spawnFloatingText(this.heroX, this.heroY - 24, `+${shieldAdd} ЩИТ`, '#34D399');
          }
        } else {
          mh.abilityCd = 6.0;
        }
      }

      mh.fireCd -= dt * this.garrisonSpeedMult;
      if (mh.fireCd <= 0 && this.enemies.length > 0) {
        const range = mh.kind === 'valkyrie' ? 460 : mh.kind === 'nova' ? 390 : 320;
        let target: ActionEnemy | null = null;
        let bestD = range;
        for (const e of this.enemies) {
          const d = Math.hypot(e.x - mh.x, e.y - mh.y);
          if (d < bestD) {
            bestD = d;
            target = e;
          }
        }
        if (target) {
          mh.aimAngle = Math.atan2(target.y - mh.y, target.x - mh.x);
          mh.muzzleFlash = 1;
          if (mh.kind === 'valkyrie') {
            // Valkyrie: Long-range piercing rail shot with 25% crit chance
            const rate = mh.specId === 'b' ? 1.35 : 1.15;
            mh.fireCd = 1 / rate;
            const isCrit = Math.random() < (mh.specId === 'b' ? 0.35 : 0.25);
            const dmg = Math.max(14, Math.round((allyDps / rate) * (isCrit ? 1.85 : 1.0)));
            this.projectiles.push({
              id: this.idCounter++,
              fromPlayer: true,
              projKind: 'sniper_bolt',
              x: mh.x + Math.cos(mh.aimAngle) * 16,
              y: mh.y + Math.sin(mh.aimAngle) * 16,
              vx: Math.cos(mh.aimAngle) * 840,
              vy: Math.sin(mh.aimAngle) * 840,
              radius: isCrit ? 4.8 : 4.0,
              damage: dmg,
              color: isCrit ? '#FDE047' : '#E879F9',
              life: 1.0,
              pierceLeft: 3,
              splashRadius: 0,
              splashMult: 0,
              hitIds: [],
            });
          } else if (mh.kind === 'nova') {
            // Nova: Stasis bolt that slows enemies on hit
            const rate = 1.5;
            mh.fireCd = 1 / rate;
            const dmg = Math.max(10, Math.round((allyDps * 0.9) / rate));
            this.projectiles.push({
              id: this.idCounter++,
              fromPlayer: true,
              projKind: 'plasma',
              x: mh.x + Math.cos(mh.aimAngle) * 14,
              y: mh.y + Math.sin(mh.aimAngle) * 14,
              vx: Math.cos(mh.aimAngle) * 600,
              vy: Math.sin(mh.aimAngle) * 600,
              radius: 4.2,
              damage: dmg,
              color: '#34D399',
              life: 1.1,
              pierceLeft: 1,
              splashRadius: 34,
              splashMult: 0.45,
              applyCryoSlow: true,
              hitIds: [],
            });
          } else {
            // Titan: Heavy twin-splash plasma vanguard shot
            const rate = 1.65;
            mh.fireCd = 1 / rate;
            const dmg = Math.max(12, Math.round((allyDps * 1.05) / rate));
            this.projectiles.push({
              id: this.idCounter++,
              fromPlayer: true,
              projKind: 'plasma',
              x: mh.x + Math.cos(mh.aimAngle) * 14,
              y: mh.y + Math.sin(mh.aimAngle) * 14,
              vx: Math.cos(mh.aimAngle) * 560,
              vy: Math.sin(mh.aimAngle) * 560,
              radius: 4.5,
              damage: dmg,
              color: '#F59E0B',
              life: 1.0,
              pierceLeft: 1,
              splashRadius: 38,
              splashMult: 0.45,
              hitIds: [],
            });
          }
        } else {
          mh.fireCd = 0.28;
        }
      }
    }
  }

  private updateEnemies(dt: number) {
    const heroAlive = this.heroRespawnTimer <= 0;
    const cc = this.buildings.find((b) => b.isCommandCenter);

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt * 5);
      if (e.muzzleFlash > 0) e.muzzleFlash = Math.max(0, e.muzzleFlash - dt * 7);
      if (e.meleeFlash && e.meleeFlash > 0) e.meleeFlash = Math.max(0, e.meleeFlash - dt * 5);
      if (e.meleeCd && e.meleeCd > 0) e.meleeCd = Math.max(0, e.meleeCd - dt);
      if (e.dashTrailTimer && e.dashTrailTimer > 0) e.dashTrailTimer = Math.max(0, e.dashTrailTimer - dt);
      if (e.sapperBounceCd && e.sapperBounceCd > 0) e.sapperBounceCd = Math.max(0, e.sapperBounceCd - dt);
      if (e.recoilOffset > 0) e.recoilOffset = Math.max(0, e.recoilOffset - dt * 14);
      if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);
      if (e.stunTimer > 0) {
        e.stunTimer = Math.max(0, e.stunTimer - dt);
        continue;
      }

      // Target selection: HERO is primary target if alive and within aggro range (340px);
      // otherwise fallback to nearest living building or Command Center.
      let targetX = cc ? cc.x : BDA_WORLD_W / 2;
      let targetY = cc ? cc.y : BDA_WORLD_H - 84;
      let targetBuilding: CoverBuilding | null = cc && this.isSolidStructure(cc) ? cc : null;
      let targetingHero = false;

      const distToHero = heroAlive ? Math.hypot(this.heroX - e.x, this.heroY - e.y) : Infinity;

      // Priority 0: Active Decoy Trap within aggro radius (attracts regular enemies, Mini-bosses AND Siege Bosses before active Ult!)
      let aggroTrap: DecoyTrap | null = null;
      if (!e.isBoss || e.bossUltPhase !== 'active') {
        let bestTrapDist = Infinity;
        for (const trap of this.activeTraps) {
          if (trap.state !== 'active') continue;
          const td = Math.hypot(trap.x - e.x, trap.y - e.y);
          const effectiveAggro = e.isBoss ? trap.aggroRadius * 1.05 : trap.aggroRadius;
          if (td <= effectiveAggro && td < bestTrapDist) {
            bestTrapDist = td;
            aggroTrap = trap;
          }
        }
      }

      if (aggroTrap) {
        targetX = aggroTrap.x;
        targetY = aggroTrap.y;
        targetBuilding = null;
        targetingHero = false;
        if (Math.hypot(aggroTrap.x - e.x, aggroTrap.y - e.y) <= e.radius + 22) {
          aggroTrap.hp -= e.contactDamage * dt * 1.4;
          aggroTrap.hitFlash = 0.8;
        }
      } else if (heroAlive && (distToHero <= 340 || e.isBoss)) {
        targetX = this.heroX;
        targetY = this.heroY;
        targetBuilding = null;
        targetingHero = true;
      } else {
        let bestB: CoverBuilding | null = cc && this.isSolidStructure(cc) ? cc : null;
        let bestBDist = bestB ? Math.hypot(bestB.x - e.x, bestB.y - e.y) : Infinity;
        for (const b of this.buildings) {
          if (!this.isSolidStructure(b) || b.isCommandCenter) continue;
          const bd = Math.hypot(b.x - e.x, b.y - e.y);
          if (bd < 250 && bd < bestBDist) {
            bestBDist = bd;
            bestB = b;
          }
        }
        if (bestB) {
          targetX = bestB.x;
          targetY = bestB.y;
          targetBuilding = bestB;
        }
      }

      const dx = targetX - e.x;
      const dy = targetY - e.y;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const angle = Math.atan2(dy, dx);
      e.headingAngle = angle;

      // Unique Siege Boss Ultimate State Machine (all 6 archetypes)
      if (e.isBoss && e.siegeBossArchetype) {
        const skipNormal = this.updateSiegeBossUlt(e, dt, targetX, targetY);
        if (skipNormal) continue;
      }

      const entryBoost = e.y < BDA_WORLD_H * 0.32 ? 1.38 : 1.0;
      const effSpeed = e.speed * (e.slowTimer > 0 ? 0.55 : 1.0) * entryBoost;

      const desiredDist =
        e.kind === 'sapper'
          ? 0
          : e.kind === 'assassin' || e.isMeleeBoss
            ? 24
            : e.isBoss
              ? 220
              : e.kind === 'phase_jumper'
                ? 210
                : 145;

      // Sapper proximity hiss warning (< 90px)
      if (e.kind === 'sapper' && !e.sapperWarned && dist < 90) {
        e.sapperWarned = true;
        soundEngine.dodge();
      }

      // Assassin & Melee Boss telegraphed 0.25s dash lunge with wall-collision check
      if ((e.kind === 'assassin' || e.isMeleeBoss) && e.dashCd !== undefined) {
        if (e.dashTelegraphTimer && e.dashTelegraphTimer > 0) {
          e.dashTelegraphTimer -= dt;
          if (e.dashTelegraphTimer <= 0 && e.dashTelegraphX !== undefined && e.dashTelegraphY !== undefined) {
            e.dashTrailX = e.x;
            e.dashTrailY = e.y;
            e.dashTrailTimer = 0.25;
            const safeDest = this.resolveSafePoint(e.dashTelegraphX, e.dashTelegraphY, e.radius + 4);
            e.x = safeDest.x;
            e.y = safeDest.y;
            this.spawnBurst(e.x, e.y, '#E879F9', e.isMeleeBoss ? 14 : 7);
            if (e.isMeleeBoss && heroAlive && Math.hypot(this.heroX - e.x, this.heroY - e.y) < 62) {
              this.damageHero(e.contactDamage);
            }
          }
        } else {
          e.dashCd -= dt;
          if (e.dashCd <= 0 && dist > 60 && dist < 260) {
            e.dashCd = e.isMeleeBoss ? 3.2 : 2.6;
            const lungeDist = e.isMeleeBoss ? 125 : 85;
            const rawX = e.x + Math.cos(angle) * lungeDist;
            const rawY = e.y + Math.sin(angle) * lungeDist;
            const safeDest = this.resolveSafePoint(rawX, rawY, e.radius + 4);
            e.dashTelegraphX = safeDest.x;
            e.dashTelegraphY = safeDest.y;
            e.dashTelegraphTimer = 0.25;
          }
        }
      }

      if (dist > desiredDist || e.kind === 'sapper') {
        let dirX = dx / dist;
        let dirY = dy / dist;
        // Use Flow-Field when marching toward CC/buildings so enemies smoothly navigate around walls & L-corners
        if (!targetingHero && !aggroTrap) {
          const flow = this.sampleFlowDir(e.x, e.y);
          if (flow) {
            dirX = dirX * 0.28 + flow.dx * 0.72;
            dirY = dirY * 0.28 + flow.dy * 0.72;
            const fl = Math.max(0.01, Math.hypot(dirX, dirY));
            dirX /= fl;
            dirY /= fl;
          }
        }
        e.vx = dirX * effSpeed;
        e.vy = dirY * effSpeed;
      } else {
        const strafeDir = e.id % 2 === 0 ? 1 : -1;
        e.vx = -Math.sin(angle) * effSpeed * 0.45 * strafeDir;
        e.vy = Math.cos(angle) * effSpeed * 0.2;
      }

      // Axis-separated enemy movement around alive solid buildings + честный контактный/ближний урон по препятствиям!
      let blockedX = false;
      let blockedY = false;
      let blockingBuilding: CoverBuilding | null = null;
      const triggerSapperBlast = (impactBuilding: CoverBuilding) => {
        const blastR = 86;
        for (const other of this.buildings) {
          if (!this.isSolidStructure(other)) continue;
          const distToEdge = Math.hypot(
            Math.max(0, Math.abs(e.x - other.x) - other.w * 0.5),
            Math.max(0, Math.abs(e.y - other.y) - other.h * 0.5)
          );
          if (other === impactBuilding || distToEdge <= blastR) {
            const mult = other.isWall ? 3.2 : 2.5;
            const falloff = other === impactBuilding ? 1.0 : Math.max(0.55, 1 - distToEdge / (blastR * 1.4));
            this.damageStructure(other, Math.round(e.contactDamage * mult * falloff), 'explosion');
          }
        }
        this.blastWaves.push({
          x: e.x,
          y: e.y,
          r: 10,
          maxR: blastR,
          life: 0.3,
          maxLife: 0.3,
          color: '#EF4444',
        });
        this.spawnBurst(e.x, e.y, '#EF4444', 10);
        soundEngine.enemyExplode(false);
        this.enemies.splice(i, 1);
      };

      e.x = Math.max(e.radius + 8, Math.min(BDA_WORLD_W - e.radius - 8, e.x + e.vx * dt));
      let exploded = false;
      for (const b of this.buildings) {
        if (!this.isSolidStructure(b)) continue;
        const hw = b.w / 2 + e.radius;
        const hh = b.h / 2 + e.radius;
        if (Math.abs(e.x - b.x) < hw && Math.abs(e.y - b.y) < hh) {
          if (e.kind === 'sapper' && (!e.sapperBounceCd || e.sapperBounceCd <= 0)) {
            triggerSapperBlast(b);
            exploded = true;
            break;
          } else {
            e.x = e.x >= b.x ? b.x + hw : b.x - hw;
            blockedX = true;
            blockingBuilding = b;
          }
        }
      }
      if (exploded) continue;

      e.y = Math.max(26, Math.min(BDA_WORLD_H - 36, e.y + e.vy * dt));
      for (const b of this.buildings) {
        if (!this.isSolidStructure(b)) continue;
        const hw = b.w / 2 + e.radius;
        const hh = b.h / 2 + e.radius;
        if (Math.abs(e.x - b.x) < hw && Math.abs(e.y - b.y) < hh) {
          if (e.kind === 'sapper' && (!e.sapperBounceCd || e.sapperBounceCd <= 0)) {
            triggerSapperBlast(b);
            exploded = true;
            break;
          } else {
            e.y = e.y >= b.y ? b.y + hh : b.y - hh;
            blockedY = true;
            blockingBuilding = b;
          }
        }
      }
      if (exploded) continue;

      // Если враг стоит вплотную к целевому зданию/стене — также атакует его в ближнем бою
      if (!blockingBuilding && targetBuilding && this.isSolidStructure(targetBuilding)) {
        const hw = targetBuilding.w * 0.5 + e.radius + 9;
        const hh = targetBuilding.h * 0.5 + e.radius + 9;
        if (Math.abs(e.x - targetBuilding.x) <= hw && Math.abs(e.y - targetBuilding.y) <= hh) {
          blockingBuilding = targetBuilding;
        }
      }

      // Ближний бой / таран по стенам и зданиям по таймеру (тяжёлые враги бьют сильнее)
      if (blockingBuilding && this.isSolidStructure(blockingBuilding) && (e.meleeCd ?? 0) <= 0) {
        const isHeavy = e.kind === 'juggernaut' || e.isMiniBoss || e.isBoss;
        const wallMult = isHeavy
          ? blockingBuilding.isWall
            ? 2.15
            : 1.75
          : e.kind === 'assassin'
            ? 1.4
            : blockingBuilding.isWall
              ? 1.3
              : 1.05;
        this.damageStructure(blockingBuilding, Math.round(e.contactDamage * wallMult), 'melee');
        e.meleeFlash = 1.0;
        e.recoilOffset = 3.2;
        e.meleeCd = e.kind === 'assassin' ? 0.65 : isHeavy ? 0.88 : 0.82;
        this.spawnBurst(
          (e.x + blockingBuilding.x) * 0.5,
          (e.y + blockingBuilding.y) * 0.5,
          '#FDE047',
          3
        );
      }

      // Tangent slide around walls when chasing Hero/Trap directly
      if (blockedY && !blockedX) {
        const flow = this.sampleFlowDir(e.x, e.y);
        const slideSign = flow && Math.abs(flow.dx) > 0.15 ? Math.sign(flow.dx) : e.x < BDA_WORLD_W / 2 ? 1 : -1;
        e.x = Math.max(e.radius + 8, Math.min(BDA_WORLD_W - e.radius - 8, e.x + slideSign * effSpeed * 0.78 * dt));
      } else if (blockedX && !blockedY) {
        const flow = this.sampleFlowDir(e.x, e.y);
        const slideSign = flow && Math.abs(flow.dy) > 0.15 ? Math.sign(flow.dy) : 1;
        e.y = Math.max(26, Math.min(BDA_WORLD_H - 36, e.y + slideSign * effSpeed * 0.78 * dt));
      }

      // Sapper / melee contact with Hero (Aegis hex shield physically knocks melee foes back!)
      if (heroAlive && Math.hypot(this.heroX - e.x, this.heroY - e.y) < e.radius + this.heroHurtboxRadius + 1) {
        if (this.ultAegisShieldTimer > 0 && this.ultAegisShieldHp > 0) {
          this.ultAegisShieldFlash = 1.0;
          const pushAng = Math.atan2(e.y - this.heroY, e.x - this.heroX);
          const pushDist = e.isBoss ? 48 : 112;
          const safePush = this.resolveSafePoint(
            e.x + Math.cos(pushAng) * pushDist,
            e.y + Math.sin(pushAng) * pushDist,
            e.radius + 4
          );
          e.x = safePush.x;
          e.y = safePush.y;
          if (e.kind === 'sapper') e.sapperBounceCd = 0.25;
          e.stunTimer = Math.max(e.stunTimer, e.isBoss ? 0.35 : 0.9);
          const aegisScale = (getBaseDefenseUltById('aegis_ward').powerIndexPct / 100) * this.ultPowerMult;
          this.damageEnemy(e, Math.round(this.heroEffectiveDps * 0.72 * aegisScale), '#F59E0B');
          this.spawnBurst(e.x, e.y, '#FDE047', 10);
          soundEngine.bastionHit(true);
        } else {
          this.damageHero(e.contactDamage);
          if (e.kind === 'sapper') {
            this.spawnBurst(e.x, e.y, '#EF4444', 14);
            this.enemies.splice(i, 1);
            continue;
          } else {
            e.y -= 22;
          }
        }
      }

      // Bullet-hell firing
      if (e.bulletDamage > 0) {
        if (e.telegraphTimer > 0) {
          e.telegraphTimer -= dt;
          if (e.telegraphTimer <= 0) {
            this.fireEnemyPattern(e, e.telegraphAngle);
          }
        } else {
          e.fireCd -= dt * (e.slowTimer > 0 ? 0.7 : 1.0);
          if (e.fireCd <= 0 && (targetingHero || targetBuilding || Boolean(aggroTrap))) {
            if (e.kind === 'phase_jumper' || e.kind === 'juggernaut' || e.isBoss || e.isMiniBoss) {
              e.telegraphTimer =
                e.isMeleeBoss ? 0.6 : e.isBoss ? 0.42 : e.kind === 'juggernaut' ? 0.35 : 0.38;
              e.telegraphAngle = angle;
              e.fireCd =
                e.isMeleeBoss ? 4.2 : e.isBoss ? 1.75 : e.isMiniBoss ? 2.0 : e.kind === 'juggernaut' ? 2.25 : 2.15;
            } else {
              this.fireEnemyPattern(e, angle);
              e.fireCd =
                e.kind === 'assassin'
                  ? 2.35
                  : e.kind === 'shieldbearer'
                    ? 2.05
                    : 1.7 + Math.random() * 0.42;
            }
          }
        }
      }
    }
  }

  /** Raycast along beam from (x0,y0) in direction ang up to maxLen; returns distance AND first hit solid structure. */
  private raycastBossBeam(
    x0: number,
    y0: number,
    ang: number,
    maxLen: number
  ): { len: number; hitBuilding: CoverBuilding | null } {
    const cos = Math.cos(ang);
    const sin = Math.sin(ang);
    const step = 14;
    for (let d = 28; d <= maxLen; d += step) {
      const px = x0 + cos * d;
      const py = y0 + sin * d;
      if (px < 0 || px > BDA_WORLD_W || py < 0 || py > BDA_WORLD_H) {
        return { len: d, hitBuilding: null };
      }
      for (const b of this.buildings) {
        if (!this.isSolidStructure(b)) continue;
        if (Math.abs(px - b.x) <= b.w * 0.5 && Math.abs(py - b.y) <= b.h * 0.5) {
          return { len: d, hitBuilding: b };
        }
      }
    }
    return { len: maxLen, hitBuilding: null };
  }

  /** Raycast along beam from (x0,y0) in direction ang up to maxLen; stops at first alive wall/building. */
  private raycastBossBeamLength(x0: number, y0: number, ang: number, maxLen: number): number {
    return this.raycastBossBeam(x0, y0, ang, maxLen).len;
  }

  /** Point-to-segment distance helper for Boss Ult dashes & beams. */
  private distPointToSegment(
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
    if (lenSq <= 0.001) return Math.hypot(px - x1, py - y1);
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
    return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
  }

  /**
   * State machine for all 6 unique Siege Boss Ultimates.
   * Returns true when normal movement/shooting should be paused during charge/dash.
   */
  private updateSiegeBossUlt(
    e: ActionEnemy,
    dt: number,
    targetX: number,
    targetY: number
  ): boolean {
    const arch = e.siegeBossArchetype;
    if (!arch) return false;
    const resolved = resolveSiegeBossForLevel(this.siegeLevel);
    const def = resolved.def;
    const isOmega = Boolean(e.isOmegaBoss);
    const heroAlive = this.heroRespawnTimer <= 0;

    if (!e.bossUltPhase || e.bossUltPhase === 'idle') {
      e.bossUltCd = (e.bossUltCd ?? def.ultCooldownSec) - dt;
      if (e.bossUltCd > 0) return false;

      // Start Ultimate Telegraph
      e.bossUltPhase = 'telegraph';
      const teleSec = def.ultTelegraphSec * (isOmega ? 0.88 : 1.0);
      e.bossUltTimer = teleSec;
      e.bossUltDuration = teleSec;
      e.bossUltTargetX = targetX;
      e.bossUltTargetY = targetY;
      e.bossUltAngle = Math.atan2(targetY - e.y, targetX - e.x);
      e.bossUltLines = [];
      e.bossUltZones = [];
      e.bossUltStep = 0;
      e.bossUltTickCd = 0;

      soundEngine.bossWarning();
      this.spawnFloatingText(e.x, e.y - e.radius - 16, `УЛЬТА: ${def.ultName}!`, def.accent, true);

      if (arch === 'ram_juggernaut') {
        const ang = e.bossUltAngle;
        const len = Math.min(520, Math.max(280, Math.hypot(targetX - e.x, targetY - e.y) + 90));
        const ex = Math.max(46, Math.min(BDA_WORLD_W - 46, e.x + Math.cos(ang) * len));
        const ey = Math.max(80, Math.min(BDA_WORLD_H - 130, e.y + Math.sin(ang) * len));
        e.bossUltLines = [{ x1: e.x, y1: e.y, x2: ex, y2: ey }];
      } else if (arch === 'cryo_matriarch') {
        const zones: Array<{ x: number; y: number; r: number }> = [
          { x: targetX, y: targetY, r: isOmega ? 105 : 94 },
        ];
        const turrets = this.buildings
          .filter((b) => this.isSolidStructure(b) && b.isTurret)
          .sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y));
        const wanted = isOmega ? 4 : 3;
        for (const t of turrets) {
          if (zones.length >= wanted) break;
          zones.push({ x: t.x, y: t.y, r: 90 });
        }
        while (zones.length < wanted) {
          const ang = (Math.PI * 2 * zones.length) / wanted + Math.random() * 0.5;
          zones.push({
            x: Math.max(85, Math.min(BDA_WORLD_W - 85, targetX + Math.cos(ang) * 145)),
            y: Math.max(180, Math.min(BDA_WORLD_H - 170, targetY + Math.sin(ang) * 145)),
            r: 88,
          });
        }
        e.bossUltZones = zones;
      } else if (arch === 'phantom_assassin') {
        const lines: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
        const baseA = e.bossUltAngle;
        for (const off of [-0.55, 0, 0.55]) {
          const a = baseA + off;
          const p1 = this.resolveSafePoint(targetX - Math.cos(a) * 185, targetY - Math.sin(a) * 185, e.radius + 6);
          const p2 = this.resolveSafePoint(targetX + Math.cos(a) * 185, targetY + Math.sin(a) * 185, e.radius + 6);
          lines.push({ x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y });
        }
        e.bossUltLines = lines;
      } else if (arch === 'inferno_sieger') {
        const count = isOmega ? 7 : 6;
        const zones: Array<{ x: number; y: number; r: number }> = [];
        for (let k = 0; k < count; k++) {
          const ang = (Math.PI * 2 * k) / count + 0.25;
          const rad = k === 0 ? 0 : 125 + (k % 2) * 70;
          const zx = Math.max(75, Math.min(BDA_WORLD_W - 75, targetX + Math.cos(ang) * rad));
          const zy = Math.max(170, Math.min(BDA_WORLD_H - 160, targetY + Math.sin(ang) * rad));
          // Keep minimum spacing so fire pools don't flood the entire CC corridor
          if (zones.some((z) => Math.hypot(z.x - zx, z.y - zy) < 110)) continue;
          zones.push({ x: zx, y: zy, r: 74 });
        }
        e.bossUltZones = zones;
      } else if (arch === 'rift_broodmother') {
        const portalCount = isOmega ? 3 : 2;
        const zones: Array<{ x: number; y: number; r: number }> = [];
        for (let k = 0; k < portalCount; k++) {
          const side = k === 0 ? -1 : k === 1 ? 1 : 0;
          const sp = this.resolveSafePoint(e.x + side * 120, e.y + (side === 0 ? 95 : 40), 28);
          zones.push({ x: sp.x, y: sp.y, r: 36 });
        }
        e.bossUltZones = zones;
      }
      return true;
    }

    if (e.bossUltPhase === 'telegraph') {
      e.bossUltTimer = (e.bossUltTimer ?? 0) - dt;
      if ((e.bossUltTimer ?? 0) > 0) return true;

      // Transition telegraph -> active execution!
      e.bossUltPhase = 'active';
      this.screenShake = Math.max(this.screenShake, 7);

      if (arch === 'ram_juggernaut') {
        this.bossRamHitUids.clear();
        e.bossUltDuration = 0.65;
        e.bossUltTimer = 0.65;
      } else if (arch === 'cryo_matriarch') {
        for (const z of e.bossUltZones || []) {
          this.spawnBurst(z.x, z.y, '#67E8F9', 14);
          if (heroAlive && Math.hypot(this.heroX - z.x, this.heroY - z.y) <= z.r) {
            this.damageHero(Math.round(e.bulletDamage * 1.45));
            this.heroSlowTimer = Math.max(this.heroSlowTimer, 2.5);
          }
          for (const b of this.buildings) {
            if (!this.isSolidStructure(b)) continue;
            if (Math.hypot(b.x - z.x, b.y - z.y) <= z.r + Math.max(b.w, b.h) * 0.45) {
              this.damageStructure(b, Math.round(e.bulletDamage * 2.1), 'boss_ult');
              if (b.alive && b.isTurret) {
                b.frozenTimer = Math.min(3.6, Math.max(b.frozenTimer || 0, 3.2));
              }
            }
          }
          this.groundHazards.push({
            id: this.idCounter++,
            x: z.x,
            y: z.y,
            radius: z.r,
            timer: 2.5,
            maxTimer: 2.5,
            damage: 0,
            color: '#38BDF8',
            kind: 'cryo_field',
            tickCd: 0.1,
          });
        }
        soundEngine.enemyExplode(true);
        this.finishSiegeBossUlt(e, def.ultCooldownSec, isOmega);
        return false;
      } else if (arch === 'phantom_assassin') {
        // +0.15s breathing gap between slashes (0.6s -> 0.9s) for fair reaction on 360px
        e.bossUltDuration = 0.9;
        e.bossUltTimer = 0.9;
        e.bossUltStep = 0;
      } else if (arch === 'inferno_sieger') {
        for (const z of e.bossUltZones || []) {
          this.spawnBurst(z.x, z.y, '#F97316', 14);
          if (heroAlive && Math.hypot(this.heroX - z.x, this.heroY - z.y) <= z.r) {
            this.damageHero(Math.round(e.bulletDamage * 1.55));
          }
          for (const b of this.buildings) {
            if (this.isSolidStructure(b) && Math.hypot(b.x - z.x, b.y - z.y) <= z.r + Math.max(b.w, b.h) * 0.48) {
              this.damageStructure(b, Math.round(e.bulletDamage * 3.2), 'boss_ult');
            }
          }
          this.groundHazards.push({
            id: this.idCounter++,
            x: z.x,
            y: z.y,
            radius: z.r,
            timer: 4.2,
            maxTimer: 4.2,
            damage: Math.round(e.bulletDamage * 0.55),
            color: '#F97316',
            kind: 'fire_pool',
            tickCd: 0.25,
            buildingTickCd: 0.35,
          });
        }
        soundEngine.enemyExplode(true);
        this.finishSiegeBossUlt(e, def.ultCooldownSec, isOmega);
        return false;
      } else if (arch === 'tesla_archon') {
        // Immediate close-range EMP pulse draining part of Hero's shield
        if (heroAlive && Math.hypot(this.heroX - e.x, this.heroY - e.y) <= 145) {
          this.heroShield = Math.max(0, this.heroShield - Math.round(this.heroMaxShield * 0.4));
          this.spawnFloatingText(this.heroX, this.heroY - 26, 'ЭМИ: -ЩИТ!', '#38BDF8', true);
        }
        this.spawnBurst(e.x, e.y, '#38BDF8', 16);
        e.bossUltDuration = isOmega ? 3.0 : 2.5;
        e.bossUltTimer = e.bossUltDuration;
      } else if (arch === 'rift_broodmother') {
        // Open 2-3 mini-portals spawning elite assassins/scouts; if at enemy cap, heal & buff existing minions!
        let spawnedAny = false;
        for (const z of e.bossUltZones || []) {
          this.spawnBurst(z.x, z.y, '#E11D48', 12);
          if (this.enemies.length < 15) {
            this.spawnEnemy(Math.random() < 0.55 ? 'assassin' : 'scout');
            const spawned = this.enemies[this.enemies.length - 1];
            if (spawned) {
              const sp = this.resolveSafePoint(z.x, z.y, spawned.radius + 4);
              spawned.x = sp.x;
              spawned.y = sp.y;
              spawnedAny = true;
            }
          }
        }
        if (!spawnedAny) {
          for (const ally of this.enemies) {
            if (ally.isBoss) continue;
            ally.hp = Math.min(ally.maxHp, ally.hp + Math.round(ally.maxHp * 0.22));
            ally.slowTimer = 0;
          }
          this.spawnFloatingText(e.x, e.y - e.radius - 16, 'УСИЛЕНИЕ РОЯ!', '#E11D48', true);
        }
        e.bossUltDuration = 2.1;
        e.bossUltTimer = 2.1;
      }
      return true;
    }

    // Active execution tick
    e.bossUltTimer = (e.bossUltTimer ?? 0) - dt;
    e.bossUltTickCd = (e.bossUltTickCd ?? 0) - dt;

    if (arch === 'ram_juggernaut') {
      const line = e.bossUltLines?.[0];
      let hitHardStop = false;
      if (line) {
        const ang = Math.atan2(line.y2 - line.y1, line.x2 - line.x1);
        const ramSpd = isOmega ? 720 : 620;
        const nextX = e.x + Math.cos(ang) * ramSpd * dt;
        const nextY = e.y + Math.sin(ang) * ramSpd * dt;
        if (nextX <= e.radius + 10 || nextX >= BDA_WORLD_W - e.radius - 10 || nextY <= 60 || nextY >= BDA_WORLD_H - 120) {
          hitHardStop = true;
        }
        e.x = Math.max(e.radius + 10, Math.min(BDA_WORLD_W - e.radius - 10, nextX));
        e.y = Math.max(60, Math.min(BDA_WORLD_H - 120, nextY));
        e.headingAngle = ang;
        // Проломный таран наносит мощный разовый проломный удар каждой задетой стене/зданию (1–2 тарана = пролом)
        for (const b of this.buildings) {
          if (!this.isSolidStructure(b) || this.bossRamHitUids.has(b.uid)) continue;
          if (
            Math.abs(e.x - b.x) < b.w * 0.5 + e.radius + 10 &&
            Math.abs(e.y - b.y) < b.h * 0.5 + e.radius + 10
          ) {
            this.bossRamHitUids.add(b.uid);
            const ramMult = b.isWall ? 4.2 : b.isCommandCenter ? 2.2 : 3.2;
            this.damageStructure(b, Math.round(e.contactDamage * ramMult), 'boss_ult');
            this.spawnBurst(b.x, b.y, '#F97316', 7);
            if (b.isCommandCenter) hitHardStop = true;
          }
        }
        if (heroAlive && Math.hypot(this.heroX - e.x, this.heroY - e.y) <= e.radius + this.heroRadius + 6) {
          this.damageHero(Math.round(e.contactDamage * 1.25));
        }
      }
      if ((e.bossUltTimer ?? 0) <= 0 || hitHardStop) {
        // Shockwave at end of Ram (damages both Hero and nearby structures!)
        this.spawnBurst(e.x, e.y, '#FDBA74', 10);
        this.screenShake = Math.max(this.screenShake, 10);
        if (heroAlive && Math.hypot(this.heroX - e.x, this.heroY - e.y) <= 125) {
          this.damageHero(Math.round(e.bulletDamage * 1.5));
        }
        for (const b of this.buildings) {
          if (!this.isSolidStructure(b) || this.bossRamHitUids.has(b.uid)) continue;
          if (Math.hypot(b.x - e.x, b.y - e.y) <= 125 + Math.max(b.w, b.h) * 0.4) {
            this.damageStructure(b, Math.round(e.contactDamage * 1.85), 'boss_ult');
          }
        }
        this.bossRamHitUids.clear();
        this.finishSiegeBossUlt(e, def.ultCooldownSec, isOmega);
      }
      return true;
    }

    if (arch === 'phantom_assassin') {
      const lines = e.bossUltLines || [];
      const progress = 1 - Math.max(0, e.bossUltTimer ?? 0) / Math.max(0.1, e.bossUltDuration ?? 0.9);
      const targetStep = Math.min(lines.length, Math.floor(progress * lines.length) + 1);
      while ((e.bossUltStep ?? 0) < targetStep) {
        const line = lines[e.bossUltStep ?? 0];
        e.bossUltStep = (e.bossUltStep ?? 0) + 1;
        if (line) {
          const safeEnd = this.resolveSafePoint(line.x2, line.y2, e.radius + 6);
          e.x = safeEnd.x;
          e.y = safeEnd.y;
          e.headingAngle = Math.atan2(line.y2 - line.y1, line.x2 - line.x1);
          this.spawnBurst((line.x1 + line.x2) * 0.5, (line.y1 + line.y2) * 0.5, '#F43F5E', 10);
          if (
            heroAlive &&
            this.distPointToSegment(this.heroX, this.heroY, line.x1, line.y1, line.x2, line.y2) <= 34
          ) {
            this.damageHero(Math.round(e.contactDamage * 0.95));
          }
          for (const b of this.buildings) {
            if (!this.isSolidStructure(b)) continue;
            if (
              this.distPointToSegment(b.x, b.y, line.x1, line.y1, line.x2, line.y2) <=
              Math.max(b.w, b.h) * 0.5 + 14
            ) {
              this.damageStructure(b, Math.round(e.contactDamage * 1.85), 'boss_ult');
            }
          }
        }
      }
      if ((e.bossUltTimer ?? 0) <= 0) {
        this.finishSiegeBossUlt(e, def.ultCooldownSec, isOmega);
      }
      return true;
    }

    if (arch === 'tesla_archon') {
      // Rotate dual 360° electric beams — честно жгут и Героя, и преграждающие стены/здания!
      const rotSpeed = isOmega ? 2.55 : 2.1;
      e.bossUltAngle = (e.bossUltAngle ?? 0) + rotSpeed * dt;
      if ((e.bossUltTickCd ?? 0) <= 0) {
        e.bossUltTickCd = 0.22;
        for (const offset of [0, Math.PI]) {
          const ang = (e.bossUltAngle ?? 0) + offset;
          const hit = this.raycastBossBeam(e.x, e.y, ang, 380);
          const bx2 = e.x + Math.cos(ang) * hit.len;
          const by2 = e.y + Math.sin(ang) * hit.len;
          if (hit.hitBuilding) {
            this.damageStructure(hit.hitBuilding, Math.round(e.bulletDamage * 1.65), 'boss_ult');
            this.spawnBurst(bx2, by2, '#38BDF8', 3);
          }
          if (heroAlive && this.distPointToSegment(this.heroX, this.heroY, e.x, e.y, bx2, by2) <= 22) {
            this.damageHero(Math.round(e.bulletDamage * 0.85));
          }
        }
      }
      if ((e.bossUltTimer ?? 0) <= 0) {
        this.finishSiegeBossUlt(e, def.ultCooldownSec, isOmega);
      }
      return true;
    }

    if (arch === 'rift_broodmother') {
      // 90° sweeping bio-laser arc — честно разъедает стены/здания на пути луча!
      const p = 1 - Math.max(0, e.bossUltTimer ?? 0) / Math.max(0.1, e.bossUltDuration ?? 2.1);
      const sweepAngle = (e.bossUltAngle ?? Math.PI / 2) - Math.PI / 4 + p * (Math.PI / 2);
      e.headingAngle = sweepAngle;
      if ((e.bossUltTickCd ?? 0) <= 0) {
        e.bossUltTickCd = 0.2;
        const hit = this.raycastBossBeam(e.x, e.y, sweepAngle, 440);
        const bx2 = e.x + Math.cos(sweepAngle) * hit.len;
        const by2 = e.y + Math.sin(sweepAngle) * hit.len;
        if (hit.hitBuilding) {
          this.damageStructure(hit.hitBuilding, Math.round(e.bulletDamage * 1.75), 'boss_ult');
          this.spawnBurst(bx2, by2, '#A3E635', 3);
        }
        if (heroAlive && this.distPointToSegment(this.heroX, this.heroY, e.x, e.y, bx2, by2) <= 26) {
          this.damageHero(Math.round(e.bulletDamage * 0.9));
        }
      }
      if ((e.bossUltTimer ?? 0) <= 0) {
        this.finishSiegeBossUlt(e, def.ultCooldownSec, isOmega);
      }
      return true;
    }

    if ((e.bossUltTimer ?? 0) <= 0) {
      this.finishSiegeBossUlt(e, def.ultCooldownSec, isOmega);
    }
    return false;
  }

  private finishSiegeBossUlt(e: ActionEnemy, baseCd: number, isOmega: boolean) {
    e.bossUltPhase = 'idle';
    e.bossUltCd = baseCd * (isOmega ? 0.82 : 1.0);
    e.bossUltLines = [];
    e.bossUltZones = [];
    e.bossUltTimer = 0;
  }

  private computeLeadAimAngle(e: ActionEnemy, projSpeed: number, fallbackAngle: number): number {
    if (this.heroRespawnTimer > 0) return fallbackAngle;
    const dx = this.heroX - e.x;
    const dy = this.heroY - e.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 10) return fallbackAngle;
    const leadTime = Math.min(0.7, dist / Math.max(120, projSpeed));
    const predX = this.heroX + this.heroVelX * leadTime;
    const predY = this.heroY + this.heroVelY * leadTime;
    return Math.atan2(predY - e.y, predX - e.x);
  }

  private spawnEnemyBullet(
    originX: number,
    originY: number,
    ang: number,
    spd: number,
    damage: number,
    rad = 5.0,
    col = '#FB7185',
    projKind: Projectile['projKind'] = 'plasma',
    extra?: Partial<Projectile>
  ) {
    this.projectiles.push({
      id: this.idCounter++,
      fromPlayer: false,
      projKind,
      x: originX,
      y: originY,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      radius: rad,
      damage,
      color: col,
      life: extra?.life ?? 3.4,
      pierceLeft: 1,
      splashRadius: 0,
      splashMult: 0,
      hitIds: [],
      ...extra,
    });
  }

  private fireEnemyPattern(e: ActionEnemy, aimAngle: number) {
    e.muzzleFlash = 1.0;
    e.recoilOffset = 3.0;

    const spawnBullet = (
      ang: number,
      spd: number,
      rad = 5.0,
      col = '#FB7185',
      projKind: Projectile['projKind'] = 'plasma',
      extra?: Partial<Projectile>
    ) => {
      this.spawnEnemyBullet(
        e.x + Math.cos(ang) * (e.radius + 5),
        e.y + Math.sin(ang) * (e.radius + 5),
        ang,
        spd,
        e.bulletDamage,
        rad,
        col,
        projKind,
        extra
      );
    };

    if (e.kind === 'scout') {
      // +31% faster (210 -> 275), alternates with lead_shot
      e.patternIdx = (e.patternIdx + 1) % 2;
      const spd = 275;
      const ang = e.patternIdx === 1 ? this.computeLeadAimAngle(e, spd, aimAngle) : aimAngle;
      spawnBullet(ang, spd, 4.8, '#FB7185', 'plasma');
    } else if (e.kind === 'shieldbearer') {
      // +31% faster (190 -> 250)
      for (const offset of [-0.26, 0, 0.26]) {
        spawnBullet(aimAngle + offset, 250, 5.2, '#F59E0B', 'plasma');
      }
    } else if (e.kind === 'phase_jumper') {
      // +29% faster (290 -> 375) with predictive lead_shot + wall-safe blink
      const spd = 375;
      const leadAng = this.computeLeadAimAngle(e, spd, aimAngle);
      spawnBullet(leadAng, spd, 5.0, '#C084FC', 'sniper_bolt');
      const safeJump = this.resolveSafePoint(e.x + (Math.random() < 0.5 ? -56 : 56), e.y, e.radius + 4);
      e.x = safeJump.x;
      e.y = safeJump.y;
    } else if (e.kind === 'juggernaut') {
      // +34% faster (160 -> 215), alternates ring & toxic poison_capsule with recoil & meleeFlash
      e.patternIdx = (e.patternIdx + 1) % 2;
      e.meleeFlash = 1.0;
      e.recoilOffset = 4.5;
      if (e.patternIdx === 0) {
        const base = this.elapsedSec;
        for (let k = 0; k < 6; k++) {
          spawnBullet(base + (k * Math.PI * 2) / 6, 215, 5.6, '#F97316', 'mortar_shell');
        }
      } else {
        const leadAng = this.computeLeadAimAngle(e, 250, aimAngle);
        spawnBullet(leadAng, 250, 8.5, '#22C55E', 'poison_capsule', {
          life: 1.0,
          isPoisonCapsule: true,
          poisonRadius: 76,
          poisonDuration: 5.8,
        });
      }
    } else if (e.kind === 'miniboss') {
      e.patternIdx = (e.patternIdx + 1) % 3;
      if (e.patternIdx === 0) {
        // Cluster shell + 2 lead plasma bolts
        spawnBullet(aimAngle, 235, 10.5, '#F43F5E', 'cluster_shell', {
          life: 2.2,
          clusterSplitTimer: 1.0,
          clusterShards: 10,
        });
        const leadAng = this.computeLeadAimAngle(e, 295, aimAngle);
        spawnBullet(leadAng - 0.14, 295, 4.8, '#FDE047', 'plasma');
        spawnBullet(leadAng + 0.14, 295, 4.8, '#FDE047', 'plasma');
      } else if (e.patternIdx === 1) {
        // Cross volley (3 staggered fan beats)
        for (let step = 0; step < 3; step++) {
          this.pendingBursts.push({
            enemyId: e.id,
            delay: step * 0.18,
            kind: 'cross_fan',
            baseAngle: aimAngle,
            stepIdx: step,
            bulletDamage: e.bulletDamage,
            speed: 265,
            color: '#F59E0B',
          });
        }
      } else {
        // Poison capsule + lead_shot trio
        const leadAng = this.computeLeadAimAngle(e, 265, aimAngle);
        spawnBullet(leadAng, 265, 8.5, '#22C55E', 'poison_capsule', {
          life: 0.95,
          isPoisonCapsule: true,
          poisonRadius: 84,
          poisonDuration: 6.2,
        });
        for (const off of [-0.18, 0, 0.18]) {
          spawnBullet(leadAng + off, 285, 5.0, '#C084FC', 'sniper_bolt');
        }
      }
    } else if (e.kind === 'boss' && e.siegeBossArchetype) {
      e.patternIdx = (e.patternIdx + 1) % 3;
      const leadAng = this.computeLeadAimAngle(e, 275, aimAngle);
      const arch = e.siegeBossArchetype;
      if (arch === 'ram_juggernaut') {
        // 5-pellet wide scatter volley + heavy slam on nearest wall
        for (const off of [-0.34, -0.17, 0, 0.17, 0.34]) {
          spawnBullet(aimAngle + off, 275, 5.4, '#FB923C', 'plasma');
        }
        for (const b of this.buildings) {
          if (!this.isSolidStructure(b)) continue;
          if (Math.hypot(b.x - e.x, b.y - e.y) <= e.radius + Math.max(b.w, b.h) * 0.5 + 32) {
            this.damageStructure(b, Math.round(e.contactDamage * 2.2), 'melee');
            this.spawnBurst(b.x, b.y, '#F97316', 8);
            break;
          }
        }
      } else if (arch === 'cryo_matriarch') {
        // Triple cryo spears that slow Hero on hit
        for (const off of [-0.18, 0, 0.18]) {
          spawnBullet(leadAng + off, 305, 5.2, '#67E8F9', 'sniper_bolt', {
            applyCryoSlow: true,
          });
        }
      } else if (arch === 'phantom_assassin') {
        // Fast twin plasma blades + short blink behind nearest wall
        for (const off of [-0.09, 0.09]) {
          spawnBullet(leadAng + off, 355, 4.8, '#F43F5E', 'sniper_bolt');
        }
        if (e.patternIdx === 0) {
          const nearWall = this.buildings.find(
            (b) => this.isSolidStructure(b) && Math.hypot(b.x - e.x, b.y - e.y) < 260 && !b.isCommandCenter
          );
          if (nearWall) {
            this.spawnBurst(e.x, e.y, '#C026D3', 8);
            const safeBlink = this.resolveSafePoint(
              nearWall.x + (e.x < nearWall.x ? 56 : -56),
              Math.max(90, Math.min(BDA_WORLD_H - 220, nearWall.y - 38)),
              e.radius + 6
            );
            e.x = safeBlink.x;
            e.y = safeBlink.y;
            this.spawnBurst(e.x, e.y, '#F43F5E', 8);
          }
        }
      } else if (arch === 'inferno_sieger') {
        // Lobbed mortar shells that fly OVER walls toward Hero / Turrets
        for (const off of [-0.14, 0.14]) {
          spawnBullet(leadAng + off, 235, 8.5, '#F97316', 'mortar_shell', {
            life: 1.45,
            ignoresWalls: true,
            splashRadius: 56,
            splashMult: 0.65,
          });
        }
      } else if (arch === 'tesla_archon') {
        // Slow homing ball lightning (shootable or lure into walls)
        for (const off of [-0.28, 0.28]) {
          spawnBullet(aimAngle + off, 165, 9.5, '#38BDF8', 'boss_orb', {
            life: 3.4,
            homing: true,
            shootable: true,
          });
        }
      } else {
        // Rift Broodmother: acid globules + periodic minion drone spawn
        for (const off of [-0.24, 0, 0.24]) {
          spawnBullet(leadAng + off, 250, 8.2, '#A3E635', 'poison_capsule', {
            life: 1.0,
            isPoisonCapsule: true,
            poisonRadius: 72,
            poisonDuration: 4.5,
          });
        }
        if (e.patternIdx === 0 && this.enemies.length < 13) {
          this.spawnEnemy('scout');
        }
      }
    } else if (e.kind === 'boss') {
      e.patternIdx = (e.patternIdx + 1) % 5;
      if (e.patternIdx === 0) {
        // 1. Cluster shells: 2 large pulsing shells that burst into 12 shards in 360°
        for (const off of [-0.24, 0.24]) {
          spawnBullet(aimAngle + off, 235, 11.5, '#F43F5E', 'cluster_shell', {
            life: 2.2,
            clusterSplitTimer: 0.95 + (off > 0 ? 0.18 : 0),
            clusterShards: 12,
          });
        }
      } else if (e.patternIdx === 1) {
        // 2. Poison capsules: 3 toxic capsules creating bubbling 85px acid zones for 6.5s
        const leadAng = this.computeLeadAimAngle(e, 260, aimAngle);
        for (const off of [-0.32, 0, 0.32]) {
          spawnBullet(leadAng + off, 260, 9.0, '#22C55E', 'poison_capsule', {
            life: 0.92 + Math.abs(off) * 0.4,
            isPoisonCapsule: true,
            poisonRadius: 86,
            poisonDuration: 6.5,
          });
        }
      } else if (e.patternIdx === 2) {
        // 3. Spiral barrage: 3 rotating spiral ribbons over 6 beats
        for (let step = 0; step < 6; step++) {
          this.pendingBursts.push({
            enemyId: e.id,
            delay: step * 0.11,
            kind: 'spiral_arm',
            baseAngle: aimAngle,
            stepIdx: step,
            bulletDamage: e.bulletDamage,
            speed: 245,
            color: '#E879F9',
          });
        }
      } else if (e.patternIdx === 3) {
        // 4. Cross volley: 3 rapid alternating fan volleys (checkerboard grid)
        for (let step = 0; step < 3; step++) {
          this.pendingBursts.push({
            enemyId: e.id,
            delay: step * 0.18,
            kind: 'cross_fan',
            baseAngle: aimAngle,
            stepIdx: step,
            bulletDamage: e.bulletDamage,
            speed: 270,
            color: '#F43F5E',
          });
        }
      } else {
        // 5. Lead-shot sniper burst + radial ring
        const leadAng = this.computeLeadAimAngle(e, 345, aimAngle);
        for (const off of [-0.11, 0, 0.11]) {
          spawnBullet(leadAng + off, 345, 5.4, '#FB7185', 'sniper_bolt');
        }
        for (let k = 0; k < 8; k++) {
          spawnBullet(aimAngle + (k * Math.PI * 2) / 8, 225, 5.2, '#F97316', 'plasma');
        }
      }
    }
  }

  private updatePendingBursts(dt: number) {
    for (let i = this.pendingBursts.length - 1; i >= 0; i--) {
      const b = this.pendingBursts[i];
      b.delay -= dt;
      if (b.delay > 0) continue;

      const owner = this.enemies.find((e) => e.id === b.enemyId);
      if (!owner) {
        this.pendingBursts.splice(i, 1);
        continue;
      }

      if (b.kind === 'spiral_arm') {
        const arms = 3;
        const twist = b.stepIdx * 0.24;
        for (let arm = 0; arm < arms; arm++) {
          const ang = b.baseAngle + twist + (arm * Math.PI * 2) / arms;
          this.spawnEnemyBullet(
            owner.x + Math.cos(ang) * (owner.radius + 6),
            owner.y + Math.sin(ang) * (owner.radius + 6),
            ang,
            b.speed,
            b.bulletDamage,
            5.0,
            b.color,
            'plasma'
          );
        }
      } else if (b.kind === 'cross_fan') {
        const halfShift = b.stepIdx % 2 === 1 ? 0.11 : 0;
        for (let k = -2; k <= 2; k++) {
          const ang = b.baseAngle + k * 0.22 + halfShift;
          this.spawnEnemyBullet(
            owner.x + Math.cos(ang) * (owner.radius + 6),
            owner.y + Math.sin(ang) * (owner.radius + 6),
            ang,
            b.speed,
            b.bulletDamage,
            5.2,
            b.color,
            'plasma'
          );
        }
      }
      this.pendingBursts.splice(i, 1);
    }
  }

  private detonateClusterShell(p: Projectile) {
    const count = p.clusterShards || 10;
    const baseAng = Math.atan2(p.vy, p.vx);
    const shardDmg = Math.max(10, Math.round(p.damage * 0.72));
    for (let k = 0; k < count; k++) {
      const ang = baseAng + (k * Math.PI * 2) / count;
      this.spawnEnemyBullet(
        p.x,
        p.y,
        ang,
        265,
        shardDmg,
        4.4,
        '#FB7185',
        'plasma',
        { life: 2.2 }
      );
    }
    this.spawnBurst(p.x, p.y, '#FDE047', 12);
    this.spawnBurst(p.x, p.y, '#F43F5E', 10);
  }

  private spawnPoisonPool(x: number, y: number, radius: number, duration: number, damage: number) {
    const clampedX = Math.max(32, Math.min(BDA_WORLD_W - 32, x));
    const clampedY = Math.max(48, Math.min(BDA_WORLD_H - 32, y));
    this.groundHazards.push({
      id: this.idCounter++,
      x: clampedX,
      y: clampedY,
      radius,
      timer: duration,
      maxTimer: duration,
      damage: Math.max(8, Math.round(damage * 0.48)),
      color: '#22C55E',
      kind: 'poison_pool',
      tickCd: 0.12,
      buildingTickCd: 0.35,
    });
    this.spawnBurst(clampedX, clampedY, '#4ADE80', 8);
    this.spawnBurst(clampedX, clampedY, '#A855F7', 6);
  }

  private updateGroundHazards(dt: number) {
    const heroAlive = this.heroRespawnTimer <= 0;
    for (let i = this.groundHazards.length - 1; i >= 0; i--) {
      const hz = this.groundHazards[i];
      hz.timer -= dt;
      if (hz.timer <= 0) {
        this.groundHazards.splice(i, 1);
        continue;
      }

      if (hz.kind === 'cryo_field') {
        if (heroAlive && Math.hypot(this.heroX - hz.x, this.heroY - hz.y) <= hz.radius) {
          this.heroSlowTimer = Math.max(this.heroSlowTimer, 0.25);
        }
        // Do NOT infinitely refresh turret freeze above 3.6s total
        continue;
      }

      // Огненные и кислотные зоны разъедают перекрытые стены, турели и постройки
      hz.buildingTickCd = (hz.buildingTickCd ?? 0.35) - dt;
      if (hz.buildingTickCd <= 0) {
        hz.buildingTickCd = 0.5;
        const structDmg = Math.max(6, Math.round(hz.damage * 1.15));
        for (const b of this.buildings) {
          if (!this.isSolidStructure(b)) continue;
          if (Math.hypot(b.x - hz.x, b.y - hz.y) <= hz.radius + Math.max(b.w, b.h) * 0.42) {
            this.damageStructure(b, structDmg, 'hazard');
          }
        }
      }

      if (heroAlive && Math.hypot(this.heroX - hz.x, this.heroY - hz.y) <= hz.radius + this.heroHurtboxRadius * 0.4) {
        hz.tickCd = (hz.tickCd ?? 0) - dt;
        if (hz.tickCd <= 0) {
          hz.tickCd = hz.kind === 'fire_pool' ? 0.4 : 0.45;
          if (this.heroInvulnTimer <= 0) {
            this.damageHero(hz.damage, true);
          }
        }
      } else {
        hz.tickCd = Math.min(hz.tickCd ?? 0.1, 0.1);
      }
    }
  }

  /** Быстрое удаление снаряда swap-and-pop без сдвигов splice и аллокаций. */
  private removeProjectileAt(idx: number) {
    const last = this.projectiles.length - 1;
    if (idx !== last) this.projectiles[idx] = this.projectiles[last];
    this.projectiles.pop();
  }

  /** Схлопывание мини-сингулярности в 2D Обороне базы с сохранением 100% остаточного ДПС. */
  private detonateMiniSingularity(v: MiniSingularity2D) {
    const collapseDmg = Math.max(1, Math.round(v.remainingBudget));
    v.remainingBudget = 0;
    const rSq = v.radius * v.radius;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e) continue;
      const dx = e.x - v.x;
      const dy = e.y - v.y;
      if (dx * dx + dy * dy <= rSq) {
        this.damageEnemy(e, collapseDmg, v.color);
      }
    }
    this.spawnBurst(v.x, v.y, v.color, 4);
  }

  /** Создаёт или сливает мини-сингулярность (кап 3, слияние в радиусе 90px, тик 0.28с, 100% ДПС). */
  private spawnOrMergeMiniSingularity(
    x: number,
    y: number,
    radius: number,
    splashDmg: number,
    color: string
  ) {
    const mergeDistSq = 90 * 90;
    for (let i = 0; i < this.miniSingularities.length; i++) {
      const existing = this.miniSingularities[i];
      const dx = existing.x - x;
      const dy = existing.y - y;
      if (dx * dx + dy * dy <= mergeDistSq) {
        existing.timer = existing.maxTimer;
        existing.remainingBudget += splashDmg;
        existing.tickDmg = Math.max(1, Math.round(existing.remainingBudget * 0.25));
        existing.x = existing.x * 0.65 + x * 0.35;
        existing.y = existing.y * 0.65 + y * 0.35;
        existing.radius = Math.max(existing.radius, radius);
        existing.pulse = 1;
        return;
      }
    }

    if (this.miniSingularities.length >= BaseDefenseActionEngine.MAX_MINI_SINGULARITIES) {
      let oldestIdx = 0;
      for (let i = 1; i < this.miniSingularities.length; i++) {
        if (this.miniSingularities[i].timer < this.miniSingularities[oldestIdx].timer) {
          oldestIdx = i;
        }
      }
      this.detonateMiniSingularity(this.miniSingularities[oldestIdx]);
      const last = this.miniSingularities.length - 1;
      if (oldestIdx !== last) this.miniSingularities[oldestIdx] = this.miniSingularities[last];
      this.miniSingularities.pop();
    }

    const tickDmg = Math.max(1, Math.round(splashDmg * 0.25));
    this.miniSingularities.push({
      x,
      y,
      radius,
      pullRadius: radius * 1.35,
      timer: 0.56,
      maxTimer: 0.56,
      tickCd: 0.28,
      tickDmg,
      remainingBudget: splashDmg,
      pulse: 1,
      angle: Math.random() * Math.PI * 2,
      color,
    });
    this.spawnBurst(x, y, color, 3);
  }

  private updateMiniSingularities(dt: number) {
    for (let i = this.miniSingularities.length - 1; i >= 0; i--) {
      const v = this.miniSingularities[i];
      v.timer -= dt;
      v.angle += dt * 4.6;
      if (v.pulse > 0) v.pulse = Math.max(0, v.pulse - dt * 3.2);

      if (v.timer <= 0) {
        this.detonateMiniSingularity(v);
        const last = this.miniSingularities.length - 1;
        if (i !== last) this.miniSingularities[i] = this.miniSingularities[last];
        this.miniSingularities.pop();
        continue;
      }

      v.tickCd -= dt;
      if (v.tickCd <= 0) {
        v.tickCd = 0.28;
        const pullRSq = v.pullRadius * v.pullRadius;
        const dmgRSq = v.radius * v.radius;
        const tickShare = Math.min(v.remainingBudget, Math.max(1, Math.round(v.tickDmg)));
        if (tickShare > 0) v.remainingBudget = Math.max(0, v.remainingBudget - tickShare);
        let pulledAny = false;
        for (let ei = this.enemies.length - 1; ei >= 0; ei--) {
          const e = this.enemies[ei];
          if (!e) continue;
          const dx = v.x - e.x;
          const dy = v.y - e.y;
          const dSq = dx * dx + dy * dy;
          if (dSq > pullRSq) continue;
          pulledAny = true;
          if (!e.isBoss && dSq > 144) {
            const d = Math.sqrt(dSq);
            const pull = e.isMiniBoss ? 14 : 32;
            e.x += (dx / d) * pull;
            e.y += (dy / d) * pull;
            e.slowTimer = Math.max(e.slowTimer, 0.8);
          }
          if (dSq <= dmgRSq && tickShare > 0) {
            this.damageEnemy(e, tickShare, v.color);
          }
        }
        if (pulledAny) this.spawnBurst(v.x, v.y, v.color, 3);
      }
    }
  }

  private updateProjectiles(dt: number) {
    const heroAlive = this.heroRespawnTimer <= 0;

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (!p) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;

      if (!p.fromPlayer && p.clusterSplitTimer !== undefined) {
        p.clusterSplitTimer -= dt;
        if (p.clusterSplitTimer <= 0) {
          this.detonateClusterShell(p);
          this.removeProjectileAt(i);
          continue;
        }
      }

      if (
        p.life <= 0 ||
        p.x < -16 ||
        p.x > BDA_WORLD_W + 16 ||
        p.y < -16 ||
        p.y > BDA_WORLD_H + 16
      ) {
        if (!p.fromPlayer && p.isPoisonCapsule) {
          this.spawnPoisonPool(p.x, p.y, p.poisonRadius || 82, p.poisonDuration || 6.2, p.damage);
        } else if (!p.fromPlayer && p.ignoresWalls && p.splashRadius > 0) {
          // Навесная мортира Инферно-Осадника взрывается в точке падения, поражая постройки, турели и Героя
          this.detonateEnemyMortarShell(p);
        }
        this.removeProjectileAt(i);
        continue;
      }

      if (p.fromPlayer) {
        let consumed = false;
        // Сбитие вражеских сбиваемых снарядов (шаровые молнии Тесла-Архонта)
        for (let k = this.projectiles.length - 1; k >= 0; k--) {
          const orb = this.projectiles[k];
          if (!orb || orb.fromPlayer || !orb.shootable || orb.life <= 0) continue;
          const odx = p.x - orb.x;
          const ody = p.y - orb.y;
          const oHitR = orb.radius + p.radius + 4;
          if (odx * odx + ody * ody <= oHitR * oHitR) {
            orb.life = 0;
            this.spawnBurst(orb.x, orb.y, '#67E8F9', 8);
            p.pierceLeft -= 1;
            if (p.pierceLeft <= 0) {
              consumed = true;
              break;
            }
          }
        }
        if (consumed) {
          this.removeProjectileAt(i);
          continue;
        }
        for (let j = this.enemies.length - 1; j >= 0; j--) {
          const e = this.enemies[j];
          if (!e || p.hitIds.includes(e.id)) continue;
          const dx = p.x - e.x;
          const dy = p.y - e.y;
          const hitR = e.radius + p.radius;
          if (dx * dx + dy * dy <= hitR * hitR) {
            p.hitIds.push(e.id);
            if (p.applyCryoSlow) {
              e.slowTimer = Math.max(e.slowTimer, 2.2);
            }
            this.damageEnemy(e, p.damage, p.color);
            if (p.splashRadius > 0 && p.splashMult > 0) {
              const splashDmg = Math.max(1, Math.round(p.damage * p.splashMult));
              if (p.singularityPull) {
                this.spawnOrMergeMiniSingularity(e.x, e.y, p.splashRadius, splashDmg, p.color);
              } else {
                const sRSq = p.splashRadius * p.splashRadius;
                for (let oi = this.enemies.length - 1; oi >= 0; oi--) {
                  const other = this.enemies[oi];
                  if (!other || other.id === e.id) continue;
                  const odx = other.x - e.x;
                  const ody = other.y - e.y;
                  if (odx * odx + ody * ody <= sRSq) {
                    this.damageEnemy(other, splashDmg, p.color);
                  }
                }
              }
            }
            p.pierceLeft -= 1;
            if (p.pierceLeft <= 0) {
              consumed = true;
              break;
            }
          }
        }
        if (consumed) this.removeProjectileAt(i);
      } else {
        // Попадание вражеской пули в активную приманку-ловушку
        let hitTrap = false;
        const trapHitR = 18 + p.radius;
        const trapHitRSq = trapHitR * trapHitR;
        for (let ti = 0; ti < this.activeTraps.length; ti++) {
          const trap = this.activeTraps[ti];
          if (trap.state !== 'active') continue;
          const dx = p.x - trap.x;
          const dy = p.y - trap.y;
          if (dx * dx + dy * dy <= trapHitRSq) {
            trap.hp -= p.damage;
            trap.hitFlash = 1;
            this.spawnBurst(p.x, p.y, '#FB923C', 5);
            hitTrap = true;
            break;
          }
        }
        if (hitTrap) {
          this.removeProjectileAt(i);
          continue;
        }

        // Блокирование укрытиями Базы (навесные миномётные снаряды Инферно-Осадника перелетают через стены!)
        let blocked = false;
        if (!p.ignoresWalls) {
          for (let bi = 0; bi < this.buildings.length; bi++) {
            const b = this.buildings[bi];
            if (!this.isSolidStructure(b)) continue;
            if (
              Math.abs(p.x - b.x) <= b.w * 0.5 + p.radius &&
              Math.abs(p.y - b.y) <= b.h * 0.5 + p.radius
            ) {
              this.damageStructure(b, p.damage, 'bullet');
              this.spawnBurst(p.x, p.y, b.accent, 4);
              if (p.bouncesLeft && p.bouncesLeft > 0) {
                p.bouncesLeft -= 1;
                if (Math.abs(p.x - b.x) > Math.abs(p.y - b.y)) p.vx = -p.vx;
                else p.vy = -p.vy;
                p.x += p.vx * 0.03;
                p.y += p.vy * 0.03;
              } else {
                blocked = true;
              }
              break;
            }
          }
        }
        if (blocked) {
          if (p.clusterSplitTimer !== undefined) {
            this.detonateClusterShell(p);
          } else if (p.isPoisonCapsule) {
            this.spawnPoisonPool(p.x, p.y, p.poisonRadius || 82, p.poisonDuration || 6.2, p.damage);
          }
          this.removeProjectileAt(i);
          continue;
        }

        // Slow homing steering for Tesla Archon's ball lightning
        if (p.homing && heroAlive) {
          const desired = Math.atan2(this.heroY - p.y, this.heroX - p.x);
          const curAng = Math.atan2(p.vy, p.vx);
          let diff = desired - curAng;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const nextAng = curAng + Math.max(-1.6 * dt, Math.min(1.6 * dt, diff));
          const spd = Math.hypot(p.vx, p.vy);
          p.vx = Math.cos(nextAng) * spd;
          p.vy = Math.sin(nextAng) * spd;
        }

        if (heroAlive) {
          const hdx = p.x - this.heroX;
          const hdy = p.y - this.heroY;
          const hr = this.heroHurtboxRadius + p.radius - 0.5;
          if (hdx * hdx + hdy * hdy <= hr * hr) {
            if (p.isPoisonCapsule) {
              this.spawnPoisonPool(p.x, p.y, p.poisonRadius || 82, p.poisonDuration || 6.2, p.damage);
            } else if (p.ignoresWalls && p.splashRadius > 0) {
              this.detonateEnemyMortarShell(p, true);
            }
            if (p.applyCryoSlow) {
              this.heroSlowTimer = Math.max(this.heroSlowTimer, 1.4);
            }
            this.damageHero(p.damage);
            this.removeProjectileAt(i);
          }
        }
      }
    }
  }

  /** Взрыв навесного мортирного снаряда врага с уроном по ближайшим укрытиям и огненной лужей. */
  private detonateEnemyMortarShell(p: Projectile, skipHeroDirect = false) {
    const cx = Math.max(24, Math.min(BDA_WORLD_W - 24, p.x));
    const cy = Math.max(36, Math.min(BDA_WORLD_H - 24, p.y));
    const splashR = Math.max(48, p.splashRadius);
    const structDmg = Math.max(12, Math.round(p.damage * 1.15));

    for (const b of this.buildings) {
      if (!this.isSolidStructure(b)) continue;
      if (Math.hypot(b.x - cx, b.y - cy) <= splashR + Math.max(b.w, b.h) * 0.4) {
        this.damageStructure(b, structDmg, 'explosion');
      }
    }

    if (
      !skipHeroDirect &&
      this.heroRespawnTimer <= 0 &&
      Math.hypot(this.heroX - cx, this.heroY - cy) <= splashR
    ) {
      this.damageHero(Math.max(8, Math.round(p.damage * (p.splashMult || 0.65))));
    }

    this.blastWaves.push({
      x: cx,
      y: cy,
      r: 10,
      maxR: splashR,
      life: 0.34,
      maxLife: 0.34,
      color: '#F97316',
    });
    this.spawnBurst(cx, cy, '#FB923C', 7);
    this.groundHazards.push({
      id: this.idCounter++,
      x: cx,
      y: cy,
      radius: Math.round(splashR * 0.72),
      timer: 3.2,
      maxTimer: 3.2,
      damage: Math.max(8, Math.round(p.damage * 0.38)),
      color: '#F97316',
      kind: 'fire_pool',
      tickCd: 0.25,
      buildingTickCd: 0.35,
    });
  }

  private damageEnemy(e: ActionEnemy, amount: number, color: string) {
    if (this.adminDamageMult > 1) {
      amount =
        this.adminDamageMult >= 999
          ? Math.max(amount, e.hp + 9999999)
          : amount * this.adminDamageMult;
    }
    if (e.shield && e.shield > 0) {
      const absorbed = Math.min(e.shield, amount);
      e.shield -= absorbed;
      amount -= absorbed;
      e.hitFlash = 1;
      if (e.shield <= 0) {
        e.shield = 0;
        this.spawnBurst(e.x, e.y, '#38BDF8', 8);
        this.spawnFloatingText(e.x, e.y - 18, 'ЩИТ ПРОБИТ!', '#38BDF8');
      }
      if (amount <= 0) return;
    }
    e.hp -= amount;
    e.hitFlash = 1;
    if (e.hp <= 0) {
      const idx = this.enemies.indexOf(e);
      if (idx >= 0) this.enemies.splice(idx, 1);
      this.enemiesDefeated += 1;
      if (e.isBoss) this.bossDefeated = true;
      // Charge Ult scaled by Omega Lab & Mastery charge requirement multiplier
      this.addOverdriveCharge(e.isBoss ? 25 : 3.6);
      this.spawnBurst(e.x, e.y, e.color, e.isBoss ? 24 : 10);
      soundEngine.enemyExplode(e.isBoss);

      if (e.isBoss || Math.random() < 0.16) {
        this.pickups.push({
          id: this.idCounter++,
          x: e.x,
          y: e.y,
          kind: Math.random() < 0.72 ? 'heal' : 'overdrive',
          life: 12,
        });
      }
    } else if (Math.random() < 0.25) {
      this.spawnBurst(e.x, e.y, color, 2);
    }
  }

  private damageHero(amount: number, isPoison = false) {
    if (this.adminGodMode) {
      this.heroHp = this.heroMaxHp;
      this.heroShield = this.heroMaxShield;
      return;
    }
    if (this.heroInvulnTimer > 0 || this.heroRespawnTimer > 0) return;
    if (this.heroUltState.activeUltId === 'supernova_collapse' && this.heroUltState.phase === 'charge') return;
    this.heroHitFlash = 1;
    if (!isPoison) {
      this.heroShieldRegenDelay = this.heroShieldRegenWait;
      this.screenShake = 5;
      soundEngine.bastionHit(this.heroShield > 0 || this.ultAegisShieldHp > 0);
    } else {
      this.spawnFloatingText(this.heroX, this.heroY - 18, `-${amount} ЯД`, '#4ADE80');
      this.spawnBurst(this.heroX, this.heroY, '#4ADE80', 4);
    }

    let rem = amount;
    // Aegis Ward golden hex shield absorbs incoming hits and flashes
    if (!isPoison && this.ultAegisShieldTimer > 0 && this.ultAegisShieldHp > 0) {
      const absorbed = Math.min(this.ultAegisShieldHp, rem);
      this.ultAegisShieldHp -= absorbed;
      this.ultAegisShieldFlash = 1.0;
      rem -= absorbed;
    }
    if (!isPoison && rem > 0 && this.heroShield > 0) {
      const absorbed = Math.min(this.heroShield, rem);
      this.heroShield -= absorbed;
      rem -= absorbed;
    }
    if (rem > 0) {
      this.heroHp -= rem;
    }
    this.heroInvulnTimer = isPoison ? 0.18 : 0.28;

    if (this.heroHp <= 0) {
      this.heroHp = 0;
      this.heroLives -= 1;
      // Cleanly reset active ultimate on Hero death so it does not freeze & resume after respawn
      if (this.heroUltState.activeUltId !== null) {
        this.heroUltState.activeUltId = null;
        this.heroUltState.elapsed = 0;
        this.heroUltState.absorbedBullets = 0;
        this.heroUltState.podOpenRatio = 0;
        this.ultBeacon = null;
        this.ultSingularity = null;
        this.ultDrones = [];
        this.ultMissiles = [];
        this.overdriveActiveTimer = 0;
      }
      this.spawnBurst(this.heroX, this.heroY, '#F43F5E', 22);
      if (this.heroLives <= 0) {
        this.spawnFloatingText(this.heroX, this.heroY - 24, 'ГЕРОЙ ПАЛ!', '#F43F5E');
        this.finishMatch(false);
      } else {
        const revSec = Math.max(1.8, Number((4.0 * this.protocolReviveMult).toFixed(1)));
        this.heroRespawnTimer = revSec;
        this.spawnFloatingText(this.heroX, this.heroY - 24, `ВОЗРОЖДЕНИЕ ${revSec}с`, '#FBBF24');
      }
      this.emitHud();
    }
  }

  /** Единый честный расчёт урона и разрушения стен, турелей, зданий и Штаба. */
  private damageStructure(
    b: CoverBuilding,
    amount: number,
    source: 'bullet' | 'melee' | 'explosion' | 'boss_ult' | 'hazard' = 'bullet'
  ) {
    if (!b || !this.isSolidStructure(b) || this.adminGodMode) return;
    if (!Number.isFinite(amount) || amount <= 0) return;

    const redMult = b.isCommandCenter
      ? Math.max(0.65, 1 - this.garrisonDmgReduction)
      : Math.max(0.75, 1 - this.garrisonDmgReduction * 0.5);
    const srcMult = source === 'bullet' ? 1.18 : 1.0;
    let remaining = Math.max(1, Math.round(amount * srcMult * redMult));

    if (b.isCommandCenter) {
      this.ccDamageFlash = 2.4;
    }

    if (b.shieldHp && b.shieldHp > 0) {
      const absorbed = Math.min(b.shieldHp, remaining);
      b.shieldHp -= absorbed;
      remaining -= absorbed;
      if (b.shieldHp <= 0) {
        b.shieldHp = 0;
        b.hasShield = false;
        this.spawnBurst(b.x, b.y, '#38BDF8', 5);
      }
    }

    if (remaining > 0) {
      b.hp = Math.max(0, b.hp - remaining);
    }

    b.hitFlash = 1;
    if (source === 'melee' || source === 'explosion' || source === 'boss_ult') {
      this.spawnBurst(b.x, b.y, b.isWall ? '#7DD3FC' : b.accent, 3);
    }

    if (b.hp <= 0) {
      b.hp = 0;
      b.alive = false;
      b.destroyed = true;
      b.destroyedAt = this.elapsedSec;
      b.shieldHp = 0;
      b.hasShield = false;

      // Немедленно гасим активный луч/стрельбу разрушенной турели
      b.beamTimer = 0;
      b.beamTargetId = undefined;
      b.beamRampSec = 0;
      b.beamEndX = undefined;
      b.beamEndY = undefined;

      this.flowDirty = true;
      this.hudThrottle = 0;

      // Пересчитываем ауры сразу после гибели башен поддержки
      if (
        b.defId === 'dome_generator' ||
        b.defId === 'overclock_tower' ||
        b.defId === 'early_warning_radar'
      ) {
        this.recalculateStructureAuras(false);
      }

      // Лёгкие визуальные эффекты разрушения (без shadowBlur): кольцо вспышки + 8–10 осколков
      this.blastWaves.push({
        x: b.x,
        y: b.y,
        r: 8,
        maxR: b.isCommandCenter ? 130 : b.isWall ? 52 : 68,
        life: 0.36,
        maxLife: 0.36,
        color: b.isCommandCenter ? '#F43F5E' : b.isWall ? '#38BDF8' : '#FB923C',
      });
      this.spawnBurst(b.x, b.y, b.isWall ? '#94A3B8' : b.accent, 6);
      this.spawnBurst(b.x, b.y, '#F97316', 4);
      soundEngine.enemyExplode(b.isCommandCenter);
      this.spawnFloatingText(
        b.x,
        b.y - 16,
        b.isCommandCenter
          ? 'ШТАБ РАЗРУШЕН!'
          : b.isWall
            ? 'ПРОЛОМ В СТЕНЕ!'
            : `${b.name} разрушен`,
        '#F43F5E',
        true
      );

      // Контр-взрыв Энергореактора или Миномётной батареи — урон ТОЛЬКО врагам в радиусе 120px!
      if (!b.isCommandCenter && (b.defId === 'energy_reactor' || b.defId === 'mortar_battery')) {
        const expR = 120;
        const expDmg = Math.max(80, Math.round(this.heroEffectiveDps * 2.1));
        for (let ei = this.enemies.length - 1; ei >= 0; ei--) {
          const en = this.enemies[ei];
          if (!en) continue;
          if (Math.hypot(en.x - b.x, en.y - b.y) <= expR + en.radius) {
            this.damageEnemy(en, expDmg, '#FB923C');
          }
        }
        this.blastWaves.push({
          x: b.x,
          y: b.y,
          r: 14,
          maxR: expR,
          life: 0.45,
          maxLife: 0.45,
          color: '#F59E0B',
        });
        this.spawnBurst(b.x, b.y, '#FDE047', 8);
        this.spawnFloatingText(b.x, b.y - 32, 'ДЕТОНАЦИЯ!', '#FDE047', true);
      }
    }
  }

  private updatePickupsAndEffects(dt: number) {
    const heroAlive = this.heroRespawnTimer <= 0;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const o = this.pickups[i];
      o.life -= dt;
      if (o.life <= 0) {
        this.pickups.splice(i, 1);
        continue;
      }
      if (heroAlive) {
        const d = Math.hypot(this.heroX - o.x, this.heroY - o.y);
        if (d < 80) {
          o.x += ((this.heroX - o.x) / Math.max(1, d)) * 260 * dt;
          o.y += ((this.heroY - o.y) / Math.max(1, d)) * 260 * dt;
        }
        if (d < 22) {
          if (o.kind === 'heal') {
            this.heroHp = Math.min(this.heroMaxHp, this.heroHp + Math.round(this.heroMaxHp * 0.2));
            const cc = this.buildings.find((b) => b.isCommandCenter && b.alive);
            if (cc) cc.hp = Math.min(cc.maxHp, cc.hp + Math.round(cc.maxHp * 0.05));
            this.spawnFloatingText(this.heroX, this.heroY - 24, '+ОЗ', '#34D399');
          } else {
            this.addOverdriveCharge(13);
            this.spawnFloatingText(this.heroX, this.heroY - 24, '+ЗАРЯД', '#FDE047');
          }
          this.pickups.splice(i, 1);
        }
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) {
        const last = this.particles.length - 1;
        if (i !== last) this.particles[i] = this.particles[last];
        this.particles.pop();
      }
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y -= 28 * dt;
      ft.life -= dt;
      if (ft.life <= 0) {
        const last = this.floatingTexts.length - 1;
        if (i !== last) this.floatingTexts[i] = this.floatingTexts[last];
        this.floatingTexts.pop();
      }
    }

    for (let i = this.dashGhosts.length - 1; i >= 0; i--) {
      this.dashGhosts[i].life -= dt;
      if (this.dashGhosts[i].life <= 0) {
        const last = this.dashGhosts.length - 1;
        if (i !== last) this.dashGhosts[i] = this.dashGhosts[last];
        this.dashGhosts.pop();
      }
    }
  }

  /** Вспышка частиц с жёстким лимитом 120 (кольцевая перезапись, макс. 8 за взрыв). */
  private spawnBurst(x: number, y: number, color: string, count: number) {
    const cappedCount = Math.min(8, count);
    for (let i = 0; i < cappedCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 50 + Math.random() * 145;
      const life = 0.22 + Math.random() * 0.28;
      if (this.particles.length >= BaseDefenseActionEngine.MAX_PARTICLES) {
        const slot = this.particleRingIdx % BaseDefenseActionEngine.MAX_PARTICLES;
        this.particleRingIdx = (slot + 1) % BaseDefenseActionEngine.MAX_PARTICLES;
        const pt = this.particles[slot];
        pt.x = x;
        pt.y = y;
        pt.vx = Math.cos(a) * spd;
        pt.vy = Math.sin(a) * spd;
        pt.radius = 2 + Math.random() * 2.6;
        pt.color = color;
        pt.life = life;
        pt.maxLife = life;
      } else {
        this.particles.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          radius: 2 + Math.random() * 2.6,
          color,
          life,
          maxLife: life,
        });
      }
    }
  }

  /** Всплывающий текст с жёстким лимитом 25 (кольцевая перезапись, пропуск мелких при > 18). */
  private spawnFloatingText(x: number, y: number, text: string, color: string, isImportant = false) {
    if (this.floatingTexts.length > 18 && !isImportant) return;
    if (this.floatingTexts.length >= BaseDefenseActionEngine.MAX_FLOATING_TEXTS) {
      const slot = this.floatingTextRingIdx % BaseDefenseActionEngine.MAX_FLOATING_TEXTS;
      this.floatingTextRingIdx = (slot + 1) % BaseDefenseActionEngine.MAX_FLOATING_TEXTS;
      const ft = this.floatingTexts[slot];
      ft.x = x;
      ft.y = y;
      ft.text = text;
      ft.color = color;
      ft.life = 0.85;
      ft.maxLife = 0.85;
    } else {
      this.floatingTexts.push({ x, y, text, color, life: 0.85, maxLife: 0.85 });
    }
  }

  private finishMatch(victory: boolean) {
    if (this.finished) return;
    this.finished = true;
    this.emitHud();

    const cc = this.buildings.find((b) => b.isCommandCenter);
    const ccHpPercent = cc && this.isSolidStructure(cc) ? Math.round((cc.hp / Math.max(1, cc.maxHp)) * 100) : 0;
    const coverStructures = this.buildings.filter((b) => !b.isTrap && !b.isCommandCenter);
    const structuresAlive = coverStructures.filter((b) => this.isSolidStructure(b)).length;
    const structuresTotal = coverStructures.length;

    const gridItems = this.progress.base?.gridItems || [];
    const radarLv = gridItems
      .filter((i) => i.defId === 'radar_array' && i.level >= 1)
      .reduce((sum, i) => sum + i.level, 0) || (this.progress.base?.buildings.radar_array || 0);
    const earlyRadarLvSum = gridItems
      .filter((i) => i.defId === 'early_warning_radar' && i.level >= 1)
      .reduce((sum, i) => sum + i.level, 0);
    const labSpecB = gridItems.some(
      (i) => i.defId === 'synthesis_lab' && i.level >= 5 && i.specId === 'b'
    );
    const masteryNow = computeBuildingMasteryBonuses(this.progress.buildingMasteryBuffs);
    const baseRew = getBaseSiegeRewards(this.siegeLevel, radarLv, {
      earlyRadarLvSum,
      masteryTechDataMult: masteryNow.baseDefenseTechDataMult,
      labSpecB,
    });
    const isBossStage = baseRew.isBossStage;
    const rewardScale = victory ? 1.0 : 0.22;
    const bossKilledScale = victory && isBossStage && this.bossDefeated ? 1.0 : (isBossStage ? 1 / 1.35 : 1.0);
    const bossCrystScale = victory && isBossStage && this.bossDefeated ? 1.0 : (isBossStage ? 1 / 1.25 : 1.0);
    if (victory) soundEngine.victory();
    else soundEngine.defeat();
    try {
      musicEngine.stop(0.4);
    } catch {
      // ignore
    }

    const outcome: BaseDefenseOutcome = {
      victory,
      defeatReason: victory
        ? undefined
        : this.heroLives <= 0 && ccHpPercent > 0
          ? 'hero_lives'
          : 'hq_destroyed',
      siegeLevel: this.siegeLevel,
      ccHpPercent,
      structuresIntact: structuresAlive,
      structuresTotal,
      wallsIntact: structuresAlive === structuresTotal,
      enemiesDefeated: this.enemiesDefeated,
      bossDefeated: this.bossDefeated,
      alloyEarned: Math.round(baseRew.alloy * rewardScale),
      techDataEarned: Math.round(baseRew.techData * rewardScale * bossKilledScale),
      nanitesEarned: Math.round(baseRew.nanites * rewardScale),
      crystalsEarned: Math.round(baseRew.crystals * rewardScale * bossCrystScale),
      swarmCoresEarned:
        victory && this.bossDefeated
          ? baseRew.swarmCores || Math.max(1, Math.floor(this.siegeLevel / 3))
          : 0,
      consumedItems: {},
    };

    this.onFinish(outcome);
  }

  private emitHud() {
    const cc = this.buildings.find((b) => b.isCommandCenter);
    const bossEntity = this.enemies.find((e) => e.isBoss || e.isMiniBoss);
    const isUltReady = this.overdriveCharge >= 100 && this.heroUltState.activeUltId === null;
    if (isUltReady && !this.prevUltReady) {
      soundEngine.readyChime();
    }
    this.prevUltReady = isUltReady;
    if (!this.finished) {
      try {
        musicEngine.update({
          hpRatio: cc && cc.maxHp > 0 ? cc.hp / cc.maxHp : 1,
          enemyCount: this.enemies.length,
          closestEnemyProgress: Math.min(1, this.enemies.length / 18),
          bossActive: Boolean(bossEntity),
          bossPhase: bossEntity && bossEntity.hp < bossEntity.maxHp * 0.4 ? 3 : bossEntity && bossEntity.hp < bossEntity.maxHp * 0.72 ? 2 : 1,
          overdriveActive: this.heroUltState.activeUltId !== null,
          paused: this.paused,
          speedMultiplier: this.speedMult,
        });
      } catch {
        // ignore
      }
    }
    const coverStructures = this.buildings.filter((b) => !b.isTrap && !b.isCommandCenter);
    const coverAlive = coverStructures.filter((b) => this.isSolidStructure(b)).length;
    this.onHudUpdate({
      siegeLevel: this.siegeLevel,
      waveIndex: Math.max(1, this.waveIndex),
      totalWaves: this.totalWaves,
      enemiesRemaining: this.enemies.length + this.spawnQueue.length,
      ccHp: Math.round(cc && this.isSolidStructure(cc) ? cc.hp : 0),
      ccMaxHp: Math.round(cc?.maxHp ?? 1000),
      structuresAlive: coverAlive,
      structuresTotal: coverStructures.length,
      heroHp: Math.round(this.heroHp),
      heroMaxHp: this.heroMaxHp,
      heroShield: Math.round(this.heroShield),
      heroMaxShield: this.heroMaxShield,
      heroLives: this.heroLives,
      heroMaxLives: this.heroMaxLives,
      heroRespawnTimer: Number(this.heroRespawnTimer.toFixed(1)),
      dashCooldown: Number(this.dashCooldown.toFixed(1)),
      dashMaxCooldown: this.dashMaxCooldown,
      shieldCooldown: Number(this.shieldCooldown.toFixed(1)),
      shieldMaxCooldown: this.shieldMaxCooldown,
      shieldActiveTimer: Number(this.activeShieldTimer.toFixed(1)),
      trapCooldown: Number(this.trapCooldown.toFixed(1)),
      trapMaxCooldown: this.trapMaxCooldown,
      bombCooldown: Number(this.bombCooldown.toFixed(1)),
      bombMaxCooldown: this.bombMaxCooldown,
      overdriveCharge: Math.round(this.overdriveCharge),
      overdriveActiveTimer: Number(this.overdriveActiveTimer.toFixed(1)),
      ultimateId: this.ultimateId,
      unlockedUltimateIds: this.unlockedUltimateIds,
      ultLabLevel: this.ultLabLevel,
      ultPhase: this.heroUltState.activeUltId ? this.heroUltState.phase : 'idle',
      ultAbsorbedBullets: this.heroUltState.absorbedBullets,
      boss: bossEntity
        ? {
            name: bossEntity.name,
            hp: Math.max(0, Math.round(bossEntity.hp)),
            maxHp: Math.round(bossEntity.maxHp),
            isMiniBoss: bossEntity.isMiniBoss,
            ultName: bossEntity.bossUltName,
            ultTelegraphing:
              bossEntity.bossUltPhase === 'telegraph' || bossEntity.bossUltPhase === 'active',
            isOmega: bossEntity.isOmegaBoss,
          }
        : null,
      bannerText: this.bannerTimer > 0 ? this.bannerText : '',
      elapsedSec: this.elapsedSec,
      overviewZoom: this.overviewZoom,
    });
  }

  public toggleOverviewZoom(): boolean {
    this.overviewZoom = !this.overviewZoom;
    this.emitHud();
    return this.overviewZoom;
  }

  // ==================== RENDER ====================
  public resize(cssW?: number, cssH?: number) {
    const rect = (this.canvas.parentElement ?? this.canvas).getBoundingClientRect();
    const w = cssW && cssW > 0 ? cssW : rect.width;
    const h = cssH && cssH > 0 ? cssH : rect.height;
    if (w <= 0 || h <= 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.max(1, Math.floor(w * dpr));
    this.canvas.height = Math.max(1, Math.floor(h * dpr));
    this.render();
  }

  private render() {
    const ctx = this.ctx;
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    if (cw <= 0 || ch <= 0) return;

    ctx.save();
    // Deep-space void outside arena bounds
    ctx.fillStyle = '#03060E';
    ctx.fillRect(0, 0, cw, ch);

    // Zoomed-out tactical viewport (or full-arena Overview when toggled by player)
    const viewWorldW = this.overviewZoom ? BDA_WORLD_W : Math.min(BDA_WORLD_W, 600);
    const scale = cw / viewWorldW;
    const viewWorldH = ch / scale;

    const halfVW = viewWorldW / 2;
    const halfVH = viewWorldH / 2;
    const activeCamX = this.camX;
    const activeCamY = this.camY;

    const shakeAmt =
      this.screenShake > 0 && isScreenShakeEnabled() ? Math.min(8, this.screenShake) : 0;
    const shakeX = shakeAmt > 0 ? (Math.random() - 0.5) * shakeAmt : 0;
    const shakeY = shakeAmt > 0 ? (Math.random() - 0.5) * shakeAmt : 0;

    ctx.translate(
      cw / 2 - (activeCamX + shakeX) * scale,
      ch / 2 - (activeCamY + shakeY) * scale
    );
    ctx.scale(scale, scale);

    // Subtle deep-space stars visible in the outer void beyond arena borders
    const visLeft = activeCamX - halfVW - 40;
    const visRight = activeCamX + halfVW + 40;
    const visTop = activeCamY - halfVH - 40;
    const visBottom = activeCamY + halfVH + 40;
    if (visLeft < 0 || visRight > BDA_WORLD_W || visTop < 0 || visBottom > BDA_WORLD_H) {
      ctx.fillStyle = 'rgba(148, 163, 184, 0.32)';
      for (let sx = -280; sx <= BDA_WORLD_W + 280; sx += 95) {
        for (let sy = -280; sy <= BDA_WORLD_H + 280; sy += 95) {
          if (sx >= 0 && sx <= BDA_WORLD_W && sy >= 0 && sy <= BDA_WORLD_H) continue;
          if (sx < visLeft || sx > visRight || sy < visTop || sy > visBottom) continue;
          const jx = ((Math.abs(sx * 37 + sy * 13) % 53) - 26);
          const jy = ((Math.abs(sx * 19 + sy * 41) % 53) - 26);
          ctx.fillRect(sx + jx, sy + jy, 1.8, 1.8);
        }
      }
    }

    // Arena deck & atmospheric tactical lighting radiating from Command Center (cached — zero per-frame allocation)
    const hqBuilding = this.buildings.find((b) => b.isCommandCenter);
    const hqX = hqBuilding ? hqBuilding.x + hqBuilding.w / 2 : BDA_WORLD_W / 2;
    const hqY = hqBuilding ? hqBuilding.y + hqBuilding.h / 2 : BDA_WORLD_H * 0.72;
    if (!this.cachedBgGrad) {
      const g = ctx.createRadialGradient(hqX, hqY, 30, hqX, hqY, BDA_WORLD_H * 0.92);
      g.addColorStop(0, '#143054');
      g.addColorStop(0.26, '#0E1F3B');
      g.addColorStop(0.62, '#0A1326');
      g.addColorStop(1, '#140C20');
      this.cachedBgGrad = g;
    }
    ctx.fillStyle = this.cachedBgGrad;
    ctx.fillRect(0, 0, BDA_WORLD_W, BDA_WORLD_H);

    // Tactical HQ zone halo + concentric defense sector rings & radial deck lines (0 shadowBlur)
    ctx.save();
    ctx.fillStyle = 'rgba(56, 236, 200, 0.045)';
    ctx.beginPath();
    ctx.arc(hqX, hqY, 170, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(56, 236, 200, 0.11)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.arc(hqX, hqY, 155, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(125, 211, 252, 0.08)';
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.arc(hqX, hqY, 295, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Subtle diagonal tactical sector guides from HQ
    ctx.strokeStyle = 'rgba(148, 197, 255, 0.05)';
    ctx.lineWidth = 1;
    for (let a = 0; a < 4; a++) {
      const ang = (Math.PI / 4) + (a * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(hqX + Math.cos(ang) * 70, hqY + Math.sin(ang) * 70);
      ctx.lineTo(hqX + Math.cos(ang) * 440, hqY + Math.sin(ang) * 440);
      ctx.stroke();
    }

    // Subtle drifting ambient starlight dust inside arena (deterministic, 0 allocations)
    ctx.fillStyle = 'rgba(198, 224, 255, 0.22)';
    for (let di = 0; di < 22; di++) {
      const px = ((di * 97 + Math.sin(this.elapsedSec * 0.4 + di) * 14) % BDA_WORLD_W + BDA_WORLD_W) % BDA_WORLD_W;
      const py = ((di * 131 + this.elapsedSec * (5 + (di % 4) * 2)) % BDA_WORLD_H);
      const r = di % 3 === 0 ? 1.8 : 1.1;
      ctx.fillRect(px, py, r, r);
    }
    ctx.restore();

    // Armored deck plates & subtle tactical grid
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.06)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= BDA_WORLD_W; x += 44) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, BDA_WORLD_H);
      ctx.stroke();
    }
    for (let y = 0; y <= BDA_WORLD_H; y += 44) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(BDA_WORLD_W, y);
      ctx.stroke();
    }

    // Crisp layered glowing perimeter border (zero shadowBlur)
    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.strokeStyle = '#F43F5E';
    ctx.lineWidth = 14;
    ctx.strokeRect(-4, -4, BDA_WORLD_W + 8, BDA_WORLD_H + 8);

    ctx.globalAlpha = 0.36;
    ctx.strokeStyle = '#2DD4BF';
    ctx.lineWidth = 5;
    ctx.strokeRect(0, 0, BDA_WORLD_W, BDA_WORLD_H);

    ctx.globalAlpha = 0.92;
    ctx.strokeStyle = '#5EEAD4';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, BDA_WORLD_W - 2, BDA_WORLD_H - 2);

    // Crimson corner hazard brackets
    ctx.strokeStyle = '#FB7185';
    ctx.lineWidth = 3;
    const cLen = 28;
    const corners: Array<[number, number, number, number]> = [
      [0, 0, 1, 1],
      [BDA_WORLD_W, 0, -1, 1],
      [0, BDA_WORLD_H, 1, -1],
      [BDA_WORLD_W, BDA_WORLD_H, -1, -1],
    ];
    for (const [cx0, cy0, dx, dy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx0 + dx * cLen, cy0);
      ctx.lineTo(cx0, cy0);
      ctx.lineTo(cx0, cy0 + dy * cLen);
      ctx.stroke();
    }
    ctx.restore();

    // Top breach portal glow (cached gradient)
    if (!this.cachedBreachGrad) {
      const g = ctx.createLinearGradient(0, 0, 0, 62);
      g.addColorStop(0, 'rgba(244, 63, 94, 0.36)');
      g.addColorStop(1, 'rgba(244, 63, 94, 0)');
      this.cachedBreachGrad = g;
    }
    ctx.fillStyle = this.cachedBreachGrad;
    ctx.fillRect(0, 0, BDA_WORLD_W, 62);

    // Early Warning Radar: breach lane telegraph arrows at top perimeter
    if (this.hasEarlyWarningRadar) {
      const rp = 0.45 + Math.sin(this.elapsedSec * 5) * 0.35;
      ctx.save();
      ctx.strokeStyle = `rgba(45, 212, 191, ${rp.toFixed(2)})`;
      ctx.lineWidth = 2;
      for (const tx of [180, BDA_WORLD_W / 2, BDA_WORLD_W - 180]) {
        ctx.beginPath();
        ctx.moveTo(tx - 12, 14);
        ctx.lineTo(tx, 26);
        ctx.lineTo(tx + 12, 14);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Проход 1: Плоские проходимые руины и обломки (рисуются ПОД аурами, юнитами и снарядами)
    for (const b of this.buildings) {
      if (b.alive && !b.destroyed) continue;
      if (
        b.x + b.w < visLeft - 36 ||
        b.x - b.w > visRight + 36 ||
        b.y + b.h < visTop - 36 ||
        b.y - b.h > visBottom + 36
      ) {
        continue;
      }
      this.drawDestroyedRuin(ctx, b);
    }

    // Soft dashed aura rings for Overclock Tower & Dome Generator
    for (const b of this.buildings) {
      if (!this.isSolidStructure(b)) continue;
      if (b.defId === 'overclock_tower') {
        ctx.save();
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.25)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.arc(b.x, b.y, 155, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      } else if (b.defId === 'dome_generator') {
        const rad = (b.specId === 'b' ? 3.3 : 2.6) * 48;
        ctx.save();
        ctx.strokeStyle = b.specId === 'a' ? 'rgba(250, 204, 21, 0.24)' : 'rgba(56, 189, 248, 0.24)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(b.x, b.y, rad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    }

    // Проход 2: Целые 2.5D постройки, турели, ловушки и стены (с отсечением за кадром)
    for (const b of this.buildings) {
      if (!b.alive || b.destroyed) continue;
      if (
        b.x + b.w < visLeft - 36 ||
        b.x - b.w > visRight + 36 ||
        b.y + b.h < visTop - 36 ||
        b.y - b.h > visBottom + 36
      ) {
        continue;
      }
      this.drawBuilding25D(ctx, b);
    }

    // Active continuous Laser & Inferno beams (2-pass, zero shadowBlur)
    for (const b of this.buildings) {
      if (!this.isSolidStructure(b) || !b.beamTimer || b.beamTimer <= 0 || b.beamEndX === undefined || b.beamEndY === undefined) continue;
      const rampRatio = Math.min(1, (b.beamRampSec || 0) / 4.0);
      const isInferno = b.turretKind === 'inferno';
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = isInferno ? 'rgba(239, 68, 68, 0.45)' : 'rgba(232, 121, 249, 0.45)';
      ctx.lineWidth = 5 + rampRatio * 6;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y - 4);
      ctx.lineTo(b.beamEndX, b.beamEndY);
      ctx.stroke();
      ctx.strokeStyle = isInferno ? '#FEF08A' : '#FDF4FF';
      ctx.lineWidth = 2 + rampRatio * 2.5;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y - 4);
      ctx.lineTo(b.beamEndX, b.beamEndY);
      ctx.stroke();
      ctx.restore();
    }

    // Mortar parabolic arcs & landing telegraph rings
    for (const m of this.mortarArcs) {
      const p = Math.max(0, Math.min(1, m.t / m.dur));
      const mx = m.sx + (m.tx - m.sx) * p;
      const arcH = Math.sin(p * Math.PI) * 78;
      const my = m.sy + (m.ty - m.sy) * p - arcH;
      ctx.save();
      // Landing telegraph circle
      ctx.strokeStyle = `rgba(249, 115, 22, ${(0.35 + p * 0.55).toFixed(2)})`;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(m.tx, m.ty, m.splash * (0.4 + p * 0.6), 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      // Shadow on ground
      ctx.fillStyle = 'rgba(2, 6, 23, 0.45)';
      ctx.beginPath();
      ctx.ellipse(mx, m.sy + (m.ty - m.sy) * p, 6, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      // Mortar shell in flight
      ctx.fillStyle = '#F97316';
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(mx, my, 5.5 + Math.sin(p * Math.PI) * 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Radial Cryo / EMP / Repair pulses
    for (const p of this.turretPulses) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha * 0.72;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Ground Hazards: Cryo Fields, Fire Pools & Toxic Pools (zero shadowBlur)
    for (const hz of this.groundHazards) {
      const fade = Math.min(1, hz.timer / 0.9);
      const pulse = 1 + 0.05 * Math.sin(this.elapsedSec * 7 + hz.id);
      const r = hz.radius * pulse;
      ctx.save();
      ctx.translate(hz.x, hz.y);
      if (hz.kind === 'cryo_field') {
        ctx.globalAlpha = 0.24 * fade;
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.72 * fade;
        ctx.strokeStyle = '#BAE6FD';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (hz.kind === 'fire_pool') {
        ctx.globalAlpha = 0.26 * fade;
        ctx.fillStyle = '#EA580C';
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.34 * fade;
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.75 * fade;
        ctx.strokeStyle = '#FB923C';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.globalAlpha = 0.18 * fade;
        ctx.fillStyle = '#A855F7';
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = 0.28 * fade;
        ctx.fillStyle = '#22C55E';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = 0.65 * fade;
        ctx.strokeStyle = '#4ADE80';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Siege Boss Ultimate Telegraphs & Active Beams / Portals / Holo-Clones (ZERO shadowBlur)
    this.renderSiegeBossUltEffects(ctx);

    // Pickups — recognizable high-contrast capsules (medical cross for heal / energy bolt for overdrive)
    for (const o of this.pickups) {
      const pulse = 1 + 0.12 * Math.sin(this.elapsedSec * 8 + o.id);
      const r = 9.5 * pulse;
      ctx.save();
      ctx.translate(o.x, o.y);
      ctx.fillStyle = o.kind === 'heal' ? 'rgba(6, 78, 59, 0.92)' : 'rgba(113, 63, 18, 0.92)';
      ctx.strokeStyle = o.kind === 'heal' ? '#34D399' : '#FDE047';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (o.kind === 'heal') {
        ctx.fillStyle = '#ECFDF5';
        ctx.fillRect(-5, -1.8, 10, 3.6);
        ctx.fillRect(-1.8, -5, 3.6, 10);
      } else {
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.moveTo(1.5, -6);
        ctx.lineTo(-4.2, 0.6);
        ctx.lineTo(0, 0.6);
        ctx.lineTo(-1.5, 6);
        ctx.lineTo(4.2, -0.6);
        ctx.lineTo(0, -0.6);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // Mini-heroes (full 2.5D Citadel hero units)
    for (const mh of this.miniHeroes) {
      drawCitadelHeroUnit(ctx, {
        kind: mh.kind,
        x: mh.x,
        y: mh.y,
        r: 13,
        angle: mh.aimAngle,
        time: this.elapsedSec,
        muzzleFlash: mh.muzzleFlash,
        showBadge: false,
        isMoving: (mh.moveBlend ?? 0) > 0.5,
        walkPhase: mh.walkPhase || 0,
        facingLeft: mh.facingLeft,
      });
    }

    // Dash jet ghosts
    for (const g of this.dashGhosts) {
      const alpha = (g.life / g.maxLife) * 0.42;
      ctx.save();
      ctx.fillStyle = `rgba(56, 189, 248, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(g.x, g.y, this.heroRadius * 1.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Frost footprints under Hero during Stasis Dome (zero shadowBlur)
    for (const fm of this.ultFrostMarks) {
      const a = Math.max(0, fm.life / fm.maxLife);
      ctx.save();
      ctx.globalAlpha = a * 0.45;
      ctx.fillStyle = '#22D3EE';
      ctx.beginPath();
      ctx.arc(fm.x, fm.y, fm.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = a * 0.7;
      ctx.strokeStyle = '#CFFAFE';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    }

    // Player Hero (detailed 2.5D exo-fighter with Hero-coupled Ult animations, recoil, levitation, pods & flaps — zero shadowBlur)
    if (this.heroRespawnTimer <= 0) {
      const skin = getHeroSkinById(this.progress.selectedSkin);
      const st = this.heroUltState;
      const isSupernovaCharge = st.activeUltId === 'supernova_collapse' && st.phase === 'charge';
      const levitateP = isSupernovaCharge ? Math.min(1, st.elapsed / Math.max(0.01, st.duration)) : 0;
      const levitateLift = isSupernovaCharge ? Math.sin(levitateP * Math.PI * 0.5) * 18 : 0;
      const drawAngle =
        st.activeUltId === 'circular_barrage' && st.phase === 'active'
          ? st.spinAngle
          : st.activeUltId === 'annihilation_beam' && (st.phase === 'charge' || st.phase === 'active')
            ? st.aimAngle
            : this.heroAimAngle;
      const totalRecoil = this.heroRecoil + st.recoilOffset;
      const recOffX = -Math.cos(drawAngle) * st.recoilOffset * 0.65;
      const recOffY = -Math.sin(drawAngle) * st.recoilOffset * 0.65;

      // Ground shadow shifts down & shrinks while levitating in Supernova Collapse
      if (levitateLift > 0.5) {
        ctx.save();
        ctx.globalAlpha = 0.42;
        ctx.fillStyle = '#020617';
        ctx.beginPath();
        ctx.ellipse(
          this.heroX,
          this.heroY + 14 + levitateLift * 0.35,
          Math.max(6, 13 - levitateLift * 0.35),
          Math.max(3, 6.5 - levitateLift * 0.16),
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();
        ctx.restore();
      }

      ctx.save();
      if (this.heroInvulnTimer > 0 && !isSupernovaCharge && Math.floor(this.elapsedSec * 20) % 2 === 0) {
        ctx.globalAlpha = 0.6;
      }

      // Dynamic engine flight trail behind Hero
      if (this.heroTrail.length > 0) {
        for (let ti = 0; ti < this.heroTrail.length; ti++) {
          const tp = this.heroTrail[ti];
          const frac = Math.max(0, tp.life / tp.maxLife);
          ctx.fillStyle = `rgba(34, 255, 204, ${(frac * 0.42).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(tp.x, tp.y, Math.max(2, frac * 6.5), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Permanent high-contrast Hero visibility ring & nose direction chevron (distinct neon-mint #22FFCC, 0 shadowBlur)
      {
        const ringPulse = 0.86 + 0.14 * Math.sin(this.elapsedSec * 7);
        const markerY = this.heroY - levitateLift;
        const markerR = this.heroRadius + 6;
        // Soft outer halo ring
        ctx.strokeStyle = `rgba(34, 255, 204, ${(0.24 * ringPulse).toFixed(3)})`;
        ctx.lineWidth = 5.5;
        ctx.beginPath();
        ctx.arc(this.heroX, markerY, markerR, 0, Math.PI * 2);
        ctx.stroke();
        // Crisp inner neon ring
        ctx.strokeStyle = `rgba(125, 255, 224, ${(0.88 * ringPulse).toFixed(3)})`;
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        ctx.arc(this.heroX, markerY, markerR, 0, Math.PI * 2);
        ctx.stroke();

        // Crisp nose direction arrow pointing along movement (or aim when stationary)
        const moveAngle =
          Math.hypot(this.heroVelX, this.heroVelY) > 25
            ? Math.atan2(this.heroVelY, this.heroVelX)
            : drawAngle;
        const tipDist = markerR + 8;
        ctx.save();
        ctx.translate(this.heroX + Math.cos(moveAngle) * tipDist, markerY + Math.sin(moveAngle) * tipDist);
        ctx.rotate(moveAngle);
        ctx.fillStyle = '#E0FFF7';
        ctx.strokeStyle = '#052E2B';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(6.5, 0);
        ctx.lineTo(-4, -4.5);
        ctx.lineTo(-1.8, 0);
        ctx.lineTo(-4, 4.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      if (this.heroShield > 0) {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(this.heroX, this.heroY - levitateLift, this.heroRadius + 10, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Dash ready pulse outline flash around Hero hull
      if (this.dashReadyFlash > 0) {
        const a = Math.min(1, this.dashReadyFlash / 0.45);
        ctx.strokeStyle = `rgba(56, 189, 248, ${(a * 0.9).toFixed(2)})`;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(this.heroX, this.heroY - levitateLift, this.heroRadius + 10 + (1 - a) * 10, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.translate(this.heroX + recOffX, this.heroY - levitateLift + recOffY);
      // Aegis Ward crouch/slam squash-and-stretch impact animation in first 0.28s of active phase
      if (st.activeUltId === 'aegis_ward' && st.phase === 'active' && st.elapsed < 0.28) {
        const sp = Math.sin((st.elapsed / 0.28) * Math.PI);
        ctx.scale(1 + sp * 0.26, 1 - sp * 0.18);
      }
      ctx.rotate(drawAngle + Math.PI / 2);

      // Sliding left/right shoulder missile pods (Carpet Salvo) & Back hangar doors (Intercept Squadron)
      if ((st.activeUltId === 'carpet_salvo' || st.activeUltId === 'intercept_squadron') && st.podOpenRatio > 0.02) {
        const slide = 10 + st.podOpenRatio * 9;
        const isDrones = st.activeUltId === 'intercept_squadron';
        for (const side of [-1, 1]) {
          ctx.fillStyle = '#334155';
          ctx.strokeStyle = isDrones ? '#10B981' : '#F43F5E';
          ctx.lineWidth = 1.4;
          ctx.fillRect(side * slide - 4, -5, 8, 12);
          ctx.strokeRect(side * slide - 4, -5, 8, 12);
          ctx.fillStyle = isDrones ? '#A7F3D0' : '#FFE4E6';
          ctx.fillRect(side * slide - 2, -6, 4, 3);
        }
      }

      // Opening glowing orange cooling flaps on Hero's back (Annihilation Beam)
      if (st.activeUltId === 'annihilation_beam' && st.podOpenRatio > 0.02) {
        const flare = st.podOpenRatio;
        for (const side of [-1, 1]) {
          ctx.save();
          ctx.translate(side * 9, 6);
          ctx.rotate(side * flare * 0.75);
          ctx.fillStyle = '#1E293B';
          ctx.strokeStyle = '#FB923C';
          ctx.lineWidth = 1.4;
          ctx.fillRect(-3.5, -2, 7, 13);
          ctx.strokeRect(-3.5, -2, 7, 13);
          ctx.fillStyle = st.phase === 'active' ? '#FEF08A' : '#FB923C';
          ctx.fillRect(-1.8, 0, 3.6, 9);
          ctx.restore();
        }
      }

      drawGuardianHeroUnit(ctx, {
        skin,
        weaponId: this.weapon.id,
        x: 0,
        y: 0,
        scale: 0.86,
        time: this.elapsedSec,
        recoil: totalRecoil,
        muzzleFlash: this.heroMuzzleFlash,
        muzzleColor: this.weapon.projectileColor || '#38BDF8',
        overdrive: this.overdriveActiveTimer > 0 || st.activeUltId !== null,
        thrusterPower: this.dashTimer > 0 ? 1.4 : Math.hypot(this.joyX, this.joyY),
        barrelHeat: this.heroBarrelHeat,
        barrelSpin: this.heroBarrelSpin,
        voidRampStacks: this.heroVoidRampStacks,
      });

      // Chest reactor / charge core glow (Stasis, Aegis, Supernova, Orbital Shoulder Emitter)
      if (st.activeUltId) {
        const uDef = getBaseDefenseUltById(st.activeUltId);
        const pulseR = 5.5 + Math.sin(this.elapsedSec * 22) * 1.8;
        ctx.globalAlpha = 0.45;
        ctx.fillStyle = uDef.color;
        ctx.beginPath();
        ctx.arc(0, -1, pulseR * 1.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = uDef.accent;
        ctx.beginPath();
        ctx.arc(0, -1, pulseR * 0.75, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Tesla Storm crackling copper-cyan electric aura around Hero shoulders
      if (st.activeUltId === 'tesla_storm' && (st.phase === 'charge' || st.phase === 'active')) {
        ctx.save();
        ctx.strokeStyle = '#60A5FA';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (let k = 0; k <= 8; k++) {
          const a = (Math.PI * 2 * k) / 8 + this.elapsedSec * 6;
          const rr = this.heroRadius + 6 + ((k % 2 === 0 ? 1 : -1) * (3 + Math.sin(this.elapsedSec * 25 + k) * 2));
          const px = this.heroX + Math.cos(a) * rr;
          const py = this.heroY + Math.sin(a) * rr;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      }

      // Supernova Collapse levitation golden absorption charge ring & absorbed counter
      if (isSupernovaCharge) {
        const ringR = 26 + levitateP * 12;
        const bonusPct = Math.min(40, st.absorbedBullets * 5);
        ctx.save();
        ctx.translate(this.heroX, this.heroY - levitateLift);
        ctx.globalAlpha = 0.24;
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.arc(0, 0, ringR, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, ringR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * levitateP);
        ctx.stroke();

        const invScale = 1 / Math.max(0.55, scale / Math.min(2, window.devicePixelRatio || 1));
        ctx.font = `800 ${Math.round(11 * invScale)}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#FEF9C3';
        ctx.fillText(`+${bonusPct}% (${st.absorbedBullets})`, 0, -ringR - 6);
        ctx.restore();
      }

      // Subtle bullet-hell hurtbox center indicator
      ctx.save();
      ctx.globalAlpha = 0.75;
      ctx.fillStyle = '#E0F2FE';
      ctx.beginPath();
      ctx.arc(this.heroX, this.heroY, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Enemies (full Campaign multi-layered ship models rotated toward heading) with Frustum Culling
    for (const e of this.enemies) {
      if (
        e.x + e.radius < visLeft - 90 ||
        e.x - e.radius > visRight + 90 ||
        e.y + e.radius < visTop - 90 ||
        e.y - e.radius > visBottom + 90
      ) {
        continue;
      }
      this.drawEnemyShipModel(ctx, e);
    }

    // Projectiles (tracers for player, campaign enemy projectiles for foes)
    for (const p of this.projectiles) {
      if (p.fromPlayer) {
        const ang = Math.atan2(p.vy, p.vx);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(ang);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.radius * 2.2, -p.radius * 0.55, p.radius * 3.4, p.radius * 1.1);
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(p.radius * 0.6, 0, p.radius * 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        drawEnemyProjectile(ctx, {
          kind: p.projKind,
          x: p.x,
          y: p.y,
          vx: p.vx,
          vy: p.vy,
          radius: p.radius,
          color: p.color,
          time: this.elapsedSec,
        });
      }
    }

    // Particles
    for (const pt of this.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating texts — compensated by 1/viewportScale so text stays >= 11px on 360px phones!
    const floatFontPx = Math.round(Math.max(12, 11.5 / Math.max(0.55, scale / Math.min(2, window.devicePixelRatio || 1))));
    ctx.font = `700 ${floatFontPx}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    for (const ft of this.floatingTexts) {
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;

    // Active Energy Shield Dome around Hero (hexagonal sci-fi dome + separate HP durability ring)
    if (this.heroRespawnTimer <= 0 && this.activeShieldTimer > 0) {
      const ratio = this.activeShieldTimer / this.activeShieldMaxDuration;
      const hpRatio = Math.max(0, Math.min(1, this.activeShieldHp / Math.max(1, this.activeShieldMaxHp)));
      const r = this.heroRadius + 15;
      ctx.save();
      ctx.translate(this.heroX, this.heroY);
      ctx.fillStyle = this.activeShieldFlash > 0.2 ? 'rgba(253, 224, 71, 0.28)' : 'rgba(56, 189, 248, 0.18)';
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (Math.PI / 3) * k + this.elapsedSec * 0.7;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = this.activeShieldFlash > 0.2 ? '#FDE047' : '#38BDF8';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Inner emerald/cyan arc: remaining Shield HP durability
      ctx.strokeStyle = hpRatio > 0.35 ? '#34D399' : '#FB7185';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, r + 1.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * hpRatio);
      ctx.stroke();

      // Outer white arc: remaining Shield duration
      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(0, 0, r + 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
      ctx.stroke();
      ctx.restore();
    }

    // Trap Swipe Aiming Arrow + Trajectory + Landing & Aggro Circle
    if (this.trapAimActive && this.heroRespawnTimer <= 0) {
      const dist = 80 + this.trapAimStrength * 210;
      const landing = this.resolveSafeTrapPoint(
        this.heroX + this.trapAimNormX * dist,
        this.heroY + this.trapAimNormY * dist
      );
      const ang = Math.atan2(landing.y - this.heroY, landing.x - this.heroX);

      ctx.save();
      // Aggro radius preview circle
      ctx.fillStyle = 'rgba(251, 146, 60, 0.08)';
      ctx.beginPath();
      ctx.arc(landing.x, landing.y, 205, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(landing.x, landing.y, 205, 0, Math.PI * 2);
      ctx.stroke();

      // Dashed trajectory line from Hero to landing point
      ctx.strokeStyle = '#FDBA74';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(this.heroX, this.heroY);
      ctx.lineTo(landing.x, landing.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Arrowhead at landing point
      ctx.translate(landing.x, landing.y);
      ctx.fillStyle = 'rgba(45, 212, 191, 0.35)';
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#2DD4BF';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.rotate(ang);
      ctx.fillStyle = '#FED7AA';
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.lineTo(-6, -7);
      ctx.lineTo(-3, 0);
      ctx.lineTo(-6, 7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Flying & Active Decoy Traps
    for (const trap of this.activeTraps) {
      ctx.save();
      if (trap.state === 'flying') {
        const t = Math.min(1, trap.flightTimer / trap.flightDuration);
        const arcLift = Math.sin(t * Math.PI) * 46;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.5)';
        ctx.beginPath();
        ctx.arc(trap.x, trap.y, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FB923C';
        ctx.beginPath();
        ctx.arc(trap.x, trap.y - arcLift, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFF7ED';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      } else {
        // Pulsing aggro waves
        const wave1 = ((this.elapsedSec * 1.4) % 1) * trap.aggroRadius;
        ctx.strokeStyle = `rgba(251, 146, 60, ${(1 - wave1 / trap.aggroRadius) * 0.45})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(trap.x, trap.y, wave1, 0, Math.PI * 2);
        ctx.stroke();

        // Holographic beacon body
        ctx.fillStyle = trap.hitFlash > 0.2 ? '#FFFFFF' : '#FB923C';
        ctx.beginPath();
        ctx.arc(trap.x, trap.y, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#2DD4BF';
        ctx.lineWidth = 2.2;
        ctx.stroke();

        // Compact HP & life bar above trap
        const bw = 34;
        const hpPct = Math.max(0, trap.hp / Math.max(1, trap.maxHp));
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.fillRect(trap.x - bw / 2, trap.y - 22, bw, 4);
        ctx.fillStyle = '#2DD4BF';
        ctx.fillRect(trap.x - bw / 2, trap.y - 22, bw * hpPct, 4);
      }
      ctx.restore();
    }

    // Bomb Swipe Aiming Arrow + Red 122px Blast Zone Circle
    if (this.bombAimActive && this.heroRespawnTimer <= 0) {
      const dist = 85 + this.bombAimStrength * 230;
      const lx = Math.max(36, Math.min(BDA_WORLD_W - 36, this.heroX + this.bombAimNormX * dist));
      const ly = Math.max(48, Math.min(BDA_WORLD_H - 48, this.heroY + this.bombAimNormY * dist));
      const ang = Math.atan2(ly - this.heroY, lx - this.heroX);
      ctx.save();
      ctx.fillStyle = 'rgba(244, 63, 94, 0.14)';
      ctx.beginPath();
      ctx.arc(lx, ly, 122, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.72)';
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(lx, ly, 122, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#FDA4AF';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(this.heroX, this.heroY);
      ctx.lineTo(lx, ly);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.translate(lx, ly);
      ctx.rotate(ang);
      ctx.fillStyle = '#FFE4E6';
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.lineTo(-6, -7);
      ctx.lineTo(-3, 0);
      ctx.lineTo(-6, 7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Flying AoE Bombs & Expanding Blast Waves (zero shadowBlur)
    for (const bomb of this.activeBombs) {
      const t = Math.min(1, bomb.flightTimer / bomb.flightDuration);
      const lift = Math.sin(t * Math.PI) * 52;
      ctx.save();
      ctx.fillStyle = 'rgba(244, 63, 94, 0.18)';
      ctx.beginPath();
      ctx.arc(bomb.targetX, bomb.targetY, bomb.radius * (0.4 + t * 0.6), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F43F5E';
      ctx.beginPath();
      ctx.arc(bomb.x, bomb.y - lift, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(bomb.x, bomb.y - lift, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    for (const bw of this.blastWaves) {
      const a = Math.max(0, bw.life / bw.maxLife);
      ctx.save();
      ctx.globalAlpha = a * 0.35;
      ctx.fillStyle = bw.color;
      ctx.beginPath();
      ctx.arc(bw.x, bw.y, bw.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = a * 0.85;
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(bw.x, bw.y, bw.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // ==================== HERO-COUPLED 10 ULTIMATE VISUALS (STRICTLY ZERO shadowBlur) ====================
    this.renderHeroUltEffects(ctx);

    ctx.restore();

    // ==================== SCREEN-SPACE OFF-SCREEN ENEMY PULSING CHEVRONS ====================
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const margin = 20 * dpr;
    const pulse = 0.78 + 0.22 * Math.sin(this.elapsedSec * 9);
    const pulseScale = 0.92 + 0.16 * Math.sin(this.elapsedSec * 9);
    for (const e of this.enemies) {
      const sx = cw / 2 + (e.x - activeCamX) * scale;
      const sy = ch / 2 + (e.y - activeCamY) * scale;
      if (sx >= 6 && sx <= cw - 6 && sy >= 6 && sy <= ch - 6) continue;

      const ang = Math.atan2(sy - ch / 2, sx - cw / 2);
      const ex = Math.max(margin, Math.min(cw - margin, sx));
      const ey = Math.max(margin, Math.min(ch - margin, sy));
      const isMajor = e.isBoss || e.isMiniBoss;
      const sz = (isMajor ? 12 : 8.5) * dpr * pulseScale;

      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(ang);
      ctx.globalAlpha = pulse;
      // Outer crisp pulsing red/amber chevron
      ctx.fillStyle = e.isBoss ? '#FF2E54' : e.isMiniBoss ? '#F59E0B' : '#FB3B5B';
      ctx.strokeStyle = 'rgba(255, 241, 242, 0.92)';
      ctx.lineWidth = 1.4 * dpr;
      ctx.beginPath();
      ctx.moveTo(sz, 0);
      ctx.lineTo(-sz * 0.75, -sz * 0.72);
      ctx.lineTo(-sz * 0.3, 0);
      ctx.lineTo(-sz * 0.75, sz * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Secondary trailing chevron for high visibility at screen edge
      ctx.globalAlpha = pulse * 0.7;
      ctx.strokeStyle = e.isBoss ? '#FDA4AF' : e.isMiniBoss ? '#FDE68A' : '#FB7185';
      ctx.lineWidth = 1.8 * dpr;
      ctx.beginPath();
      ctx.moveTo(-sz * 0.55, -sz * 0.52);
      ctx.lineTo(-sz * 0.12, 0);
      ctx.lineTo(-sz * 0.55, sz * 0.52);
      ctx.stroke();
      ctx.restore();
    }

    // ==================== CIRCULAR LOCAL RADAR (TOP-RIGHT, COMPACT 72px) ====================
    {
      const radarR = 36 * dpr; // 72px diameter — stays clear of turrets & wave arrows
      const rCx = cw - radarR - 10 * dpr;
      const rCy = radarR + 10 * dpr;
      const radarWorldRange = viewWorldW * 1.18; // ~2.36x visible screen diameter
      const worldToRadar = radarR / radarWorldRange;
      const centerWorldX = this.heroRespawnTimer > 0 ? activeCamX : this.heroX;
      const centerWorldY = this.heroRespawnTimer > 0 ? activeCamY : this.heroY;

      ctx.save();
      // Circular dark translucent radar disc
      ctx.fillStyle = 'rgba(7, 11, 20, 0.8)';
      ctx.beginPath();
      ctx.arc(rCx, rCy, radarR, 0, Math.PI * 2);
      ctx.fill();

      // Clip interior
      ctx.save();
      ctx.beginPath();
      ctx.arc(rCx, rCy, radarR - 1 * dpr, 0, Math.PI * 2);
      ctx.clip();

      // Subtle concentric rings + crosshair
      ctx.strokeStyle = 'rgba(45, 212, 191, 0.16)';
      ctx.lineWidth = 1 * dpr;
      ctx.beginPath();
      ctx.arc(rCx, rCy, radarR * 0.5, 0, Math.PI * 2);
      ctx.moveTo(rCx - radarR, rCy);
      ctx.lineTo(rCx + radarR, rCy);
      ctx.moveTo(rCx, rCy - radarR);
      ctx.lineTo(rCx, rCy + radarR);
      ctx.stroke();

      // Rotating radar scanner sweep
      const sweep = (this.elapsedSec * 1.6) % (Math.PI * 2);
      ctx.fillStyle = 'rgba(45, 212, 191, 0.12)';
      ctx.beginPath();
      ctx.moveTo(rCx, rCy);
      ctx.arc(rCx, rCy, radarR, sweep, sweep + 0.65);
      ctx.closePath();
      ctx.fill();

      // Buildings & Command Center inside radar range (destroyed structures vanish, briefly pulsing red on breach)
      for (const b of this.buildings) {
        if (b.isTrap) continue;
        const rx = (b.x - centerWorldX) * worldToRadar;
        const ry = (b.y - centerWorldY) * worldToRadar;
        if (Math.hypot(rx, ry) > radarR) continue;
        if (!this.isSolidStructure(b)) {
          if (b.destroyed && b.destroyedAt !== undefined && this.elapsedSec - b.destroyedAt < 1.8) {
            const fade = 1 - (this.elapsedSec - b.destroyedAt) / 1.8;
            ctx.fillStyle = `rgba(244, 63, 94, ${(fade * 0.85).toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(rCx + rx, rCy + ry, (2.4 + (1 - fade) * 2.6) * dpr, 0, Math.PI * 2);
            ctx.fill();
          }
          continue;
        }
        if (b.isCommandCenter) {
          ctx.fillStyle = b.hitFlash > 0 ? '#F97316' : '#2DD4BF';
          ctx.beginPath();
          ctx.arc(rCx + rx, rCy + ry, 4.2 * dpr, 0, Math.PI * 2);
          ctx.fill();
        } else if (b.isWall) {
          // Thin light-gray / cyan wall strokes matching real generated wall footprint
          const rw = Math.max(1.8 * dpr, b.w * worldToRadar);
          const rh = Math.max(1.8 * dpr, b.h * worldToRadar);
          ctx.fillStyle = b.hitFlash > 0 ? '#FB923C' : 'rgba(125, 211, 252, 0.78)';
          ctx.fillRect(rCx + rx - rw / 2, rCy + ry - rh / 2, rw, rh);
        } else if (b.isTurret) {
          // Turrets as bright cyan/amber dots
          ctx.fillStyle = b.hitFlash > 0 ? '#FB923C' : b.frozenTimer && b.frozenTimer > 0 ? '#7DD3FC' : '#2DD4BF';
          ctx.beginPath();
          ctx.arc(rCx + rx, rCy + ry, 2.2 * dpr, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Base buildings as solid squares
          ctx.fillStyle = b.hitFlash > 0 ? '#FB923C' : 'rgba(167, 139, 250, 0.82)';
          ctx.fillRect(rCx + rx - 2.2 * dpr, rCy + ry - 2.2 * dpr, 4.4 * dpr, 4.4 * dpr);
        }
      }

      // Active Decoy Traps
      for (const trap of this.activeTraps) {
        const rx = (trap.x - centerWorldX) * worldToRadar;
        const ry = (trap.y - centerWorldY) * worldToRadar;
        if (Math.hypot(rx, ry) > radarR) continue;
        ctx.fillStyle = '#FB923C';
        ctx.beginPath();
        ctx.arc(rCx + rx, rCy + ry, 2.8 * dpr, 0, Math.PI * 2);
        ctx.fill();
      }

      // Enemies inside radar range
      for (const e of this.enemies) {
        const rx = (e.x - centerWorldX) * worldToRadar;
        const ry = (e.y - centerWorldY) * worldToRadar;
        if (Math.hypot(rx, ry) > radarR) continue;
        if (e.isBoss) {
          const pulse = 4.2 + Math.sin(this.elapsedSec * 10) * 1.1;
          ctx.fillStyle = '#F43F5E';
          ctx.beginPath();
          ctx.arc(rCx + rx, rCy + ry, pulse * dpr, 0, Math.PI * 2);
          ctx.fill();
        } else if (e.isMiniBoss || e.kind === 'assassin') {
          const sz = (e.isMiniBoss ? 3.5 : 2.6) * dpr;
          ctx.fillStyle = e.isMiniBoss ? '#F59E0B' : '#E879F9';
          ctx.beginPath();
          ctx.moveTo(rCx + rx, rCy + ry - sz);
          ctx.lineTo(rCx + rx + sz, rCy + ry);
          ctx.lineTo(rCx + rx, rCy + ry + sz);
          ctx.lineTo(rCx + rx - sz, rCy + ry);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillStyle = '#FB7185';
          ctx.beginPath();
          ctx.arc(rCx + rx, rCy + ry, 2.0 * dpr, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Hero center dot + aim tick
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(rCx, rCy, 3 * dpr, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 1.5 * dpr;
      ctx.beginPath();
      ctx.moveTo(rCx, rCy);
      ctx.lineTo(
        rCx + Math.cos(this.heroAimAngle) * 7.5 * dpr,
        rCy + Math.sin(this.heroAimAngle) * 7.5 * dpr
      );
      ctx.stroke();
      ctx.restore(); // end clip

      // Radar rim
      ctx.strokeStyle = 'rgba(45, 212, 191, 0.5)';
      ctx.lineWidth = 1.6 * dpr;
      ctx.beginPath();
      ctx.arc(rCx, rCy, radarR, 0, Math.PI * 2);
      ctx.stroke();

      // Edge-clamped markers on radar rim for off-radar Command Center & Boss
      const drawEdgePin = (wx: number, wy: number, color: string) => {
        const dx = (wx - centerWorldX) * worldToRadar;
        const dy = (wy - centerWorldY) * worldToRadar;
        if (Math.hypot(dx, dy) <= radarR) return;
        const ang = Math.atan2(dy, dx);
        const px = rCx + Math.cos(ang) * (radarR - 1 * dpr);
        const py = rCy + Math.sin(ang) * (radarR - 1 * dpr);
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(ang);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(5 * dpr, 0);
        ctx.lineTo(-4 * dpr, -3.5 * dpr);
        ctx.lineTo(-4 * dpr, 3.5 * dpr);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      };
      const ccObj = this.buildings.find((b) => b.isCommandCenter && b.alive);
      if (ccObj) {
        const ccAlert = this.ccDamageFlash > 0 && Math.floor(this.elapsedSec * 10) % 2 === 0;
        drawEdgePin(ccObj.x, ccObj.y, ccAlert ? '#F43F5E' : '#2DD4BF');
      }
      for (const e of this.enemies) {
        if (e.isBoss) drawEdgePin(e.x, e.y, '#F43F5E');
      }
      ctx.restore();

      // Off-screen pulsing crimson alert pin + distance when Command Center is taking damage!
      if (ccObj && this.ccDamageFlash > 0) {
        const ccSx = (ccObj.x - activeCamX) * scale + cw / 2;
        const ccSy = (ccObj.y - activeCamY) * scale + ch / 2;
        const offScreen = ccSx < 12 || ccSx > cw - 12 || ccSy < 12 || ccSy > ch - 12;
        if (offScreen) {
          const distM = Math.round(Math.hypot(ccObj.x - this.heroX, ccObj.y - this.heroY) / 4);
          const ang = Math.atan2(ccSy - ch / 2, ccSx - cw / 2);
          const margin = 26 * dpr;
          const ex = Math.max(margin, Math.min(cw - margin, ccSx));
          const ey = Math.max(margin, Math.min(ch - margin - 90 * dpr, ccSy));
          const pulse = 0.65 + Math.sin(this.elapsedSec * 14) * 0.35;
          ctx.save();
          ctx.globalAlpha = pulse;
          ctx.translate(ex, ey);
          ctx.fillStyle = '#F43F5E';
          ctx.strokeStyle = '#FFF1F2';
          ctx.lineWidth = 1.6 * dpr;
          ctx.beginPath();
          ctx.arc(0, 0, 12 * dpr, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.rotate(ang);
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.moveTo(8 * dpr, 0);
          ctx.lineTo(-4 * dpr, -5 * dpr);
          ctx.lineTo(-4 * dpr, 5 * dpr);
          ctx.closePath();
          ctx.fill();
          ctx.rotate(-ang);
          ctx.font = `800 ${11 * dpr}px "JetBrains Mono", monospace`;
          ctx.fillStyle = '#FFE4E6';
          ctx.textAlign = 'center';
          ctx.fillText(`ШТАБ ${distM}м`, 0, -16 * dpr);
          ctx.restore();
        }
      }
    }

    // Screen-space Wave Banner (strictly bounded left of radar with maxWidth so long Boss names never overlap radar)
    if (this.bannerTimer > 0 && this.bannerText) {
      ctx.save();
      const radarReserve = 124 * dpr; // 100px radar + 24px gap
      const maxBw = Math.max(140 * dpr, cw - radarReserve - 16 * dpr);
      const bw = Math.min(220 * dpr, maxBw);
      const bh = 28 * dpr;
      const bx = 10 * dpr;
      const by = 12 * dpr;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = 'rgba(45, 212, 191, 0.72)';
      ctx.lineWidth = 1.4 * dpr;
      ctx.strokeRect(bx, by, bw, bh);
      ctx.font = `800 ${11 * dpr}px "Unbounded", system-ui, sans-serif`;
      ctx.fillStyle = '#F8FAFC';
      ctx.textAlign = 'center';
      ctx.fillText(this.bannerText, bx + bw / 2, by + 18 * dpr, bw - 14 * dpr);
      ctx.restore();
    }
  }

  /** Плоские проходимые руины, обломки и дым разрушенных стен/построек (без shadowBlur). */
  private drawDestroyedRuin(ctx: CanvasRenderingContext2D, b: CoverBuilding) {
    const x0 = b.x - b.w / 2;
    const y0 = b.y - b.h / 2;
    ctx.save();
    if (b.isWall) {
      // Разбитое основание стены и обломки арматуры (враги и Герой проходят свободно поверх)
      ctx.fillStyle = 'rgba(9, 13, 24, 0.72)';
      ctx.fillRect(x0 + 1, y0 + 1, b.w - 2, b.h - 2);
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.36)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x0 + 1.5, y0 + 1.5, b.w - 3, b.h - 3);
      ctx.fillStyle = '#334155';
      const chunks = Math.max(3, Math.min(6, Math.round(Math.max(b.w, b.h) / 14)));
      for (let d = 0; d < chunks; d++) {
        const frac = (d + 0.5) / chunks;
        const cx = b.w >= b.h ? x0 + b.w * frac : b.x + ((d % 2 === 0 ? -1 : 1) * b.w * 0.18);
        const cy = b.w >= b.h ? b.y + ((d % 2 === 0 ? -1 : 1) * b.h * 0.16) : y0 + b.h * frac;
        ctx.fillRect(cx - 3.5, cy - 2, 7, 4);
      }
      const sp = (this.elapsedSec * 0.45 + b.x * 0.013) % 1;
      ctx.fillStyle = `rgba(148, 163, 184, ${((1 - sp) * 0.24).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(b.x + Math.sin(this.elapsedSec * 1.8 + b.y) * 2.5, b.y - sp * 13, 2.5 + sp * 4.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Выжженная плоская воронка, обломки корпуса и лёгкий дым
      const r = Math.min(b.w, b.h) * 0.44;
      ctx.fillStyle = 'rgba(9, 13, 24, 0.78)';
      ctx.beginPath();
      ctx.ellipse(b.x, b.y + 1, r * 1.12, r * 0.86, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.42)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.fillStyle = '#334155';
      for (let d = 0; d < 6; d++) {
        const ang = d * 1.08 + b.x * 0.03;
        const dx = b.x + Math.cos(ang) * r * 0.5;
        const dy = b.y + Math.sin(ang) * r * 0.38;
        ctx.fillRect(dx - 3, dy - 2, 6, 4);
      }
      ctx.fillStyle = 'rgba(249, 115, 22, 0.28)';
      ctx.beginPath();
      ctx.arc(b.x, b.y, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      const smokePhase = (this.elapsedSec * 0.55 + b.x * 0.01) % 1;
      ctx.fillStyle = `rgba(148, 163, 184, ${((1 - smokePhase) * 0.32).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(
        b.x + Math.sin(this.elapsedSec * 2 + b.y) * 3,
        b.y - smokePhase * 18,
        3.5 + smokePhase * 6.5,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
    ctx.restore();
  }

  private drawBuilding25D(ctx: CanvasRenderingContext2D, b: CoverBuilding) {
    if (!b.alive || b.destroyed) return;
    const x0 = b.x - b.w / 2;
    const y0 = b.y - b.h / 2;

    if (b.isWall) {
      // Real 2.5D Energy Wall with tiers Lv.1/5/10/15 & neighbor connections (zero ctx.roundRect!)
      const horiz = b.w >= b.h;
      drawEnergyWall25D(
        ctx,
        'energy_wall',
        x0,
        y0,
        b.w,
        b.h,
        b.level,
        this.elapsedSec,
        horiz ? { left: true, right: true } : { up: true, down: true },
        b.hitFlash > 0.05
      );
      // Короткая белая вспышка при попадании по стене
      if (b.hitFlash > 0.05) {
        ctx.save();
        ctx.fillStyle = `rgba(255, 255, 255, ${(b.hitFlash * 0.42).toFixed(2)})`;
        ctx.fillRect(x0, y0, b.w, b.h);
        ctx.restore();
      }
      // Трещины и дым на стене при < 50% прочности
      if (b.hp < b.maxHp * 0.5) {
        ctx.save();
        ctx.strokeStyle = b.hp < b.maxHp * 0.25 ? 'rgba(244, 63, 94, 0.85)' : 'rgba(249, 115, 22, 0.78)';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(b.x - b.w * 0.26, b.y - b.h * 0.22);
        ctx.lineTo(b.x - b.w * 0.04, b.y + b.h * 0.05);
        ctx.lineTo(b.x + b.w * 0.22, b.y - b.h * 0.14);
        ctx.stroke();
        const sp = (this.elapsedSec * 0.85 + b.x * 0.025) % 1;
        ctx.fillStyle = `rgba(148, 163, 184, ${((1 - sp) * 0.34).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(b.x + 1, b.y - 4 - sp * 12, 2.5 + sp * 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else {
      // Soft visual separation: clearly dim peaceful buildings so combat turrets, HQ & heroes pop immediately
      const isCombatStructure =
        b.isCommandCenter ||
        b.isTurret ||
        b.isTrap ||
        b.defId === 'dome_generator' ||
        b.defId === 'overclock_tower' ||
        b.defId === 'early_warning_radar';
      if (!isCombatStructure) {
        ctx.save();
        ctx.globalAlpha = 0.6;
      }
      drawBaseStructureCanvas(ctx, {
        defId: b.defId,
        x: x0,
        y: y0,
        w: b.w,
        h: b.h,
        level: b.level,
        specId: b.specId,
        time: this.elapsedSec,
        aimAngle: b.aimAngle,
        hitFlash: b.hitFlash,
        muzzleFlash: b.muzzleFlash,
        overclocked: b.overclocked,
        trapTriggered: b.trapTriggered,
        fillRatio: b.fillRatio,
        hasShield: Boolean(b.hasShield && (b.shieldHp || 0) > 0),
        defenseMode: true,
      });
      if (!isCombatStructure) {
        ctx.restore();
      }

      // Cracks & light smoke when building HP < 50%
      if (!b.isTrap && b.hp < b.maxHp * 0.5) {
        ctx.save();
        ctx.strokeStyle = 'rgba(249, 115, 22, 0.72)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(b.x - b.w * 0.22, b.y - b.h * 0.12);
        ctx.lineTo(b.x - b.w * 0.04, b.y + b.h * 0.02);
        ctx.lineTo(b.x + b.w * 0.16, b.y - b.h * 0.08);
        ctx.stroke();
        const sp = (this.elapsedSec * 0.8 + b.x * 0.02) % 1;
        ctx.fillStyle = `rgba(148, 163, 184, ${((1 - sp) * 0.34).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(b.x + 2, b.y - 6 - sp * 14, 3 + sp * 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Frost overlay + crisp vector snowflake above turret frozen by Cryo-Matriarch Ult
      if (b.isTurret && b.frozenTimer && b.frozenTimer > 0) {
        ctx.save();
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = '#38BDF8';
        ctx.fillRect(x0 - 2, y0 - 2, b.w + 4, b.h + 4);
        ctx.globalAlpha = 0.85;
        ctx.strokeStyle = '#BAE6FD';
        ctx.lineWidth = 2;
        ctx.strokeRect(x0 - 2, y0 - 2, b.w + 4, b.h + 4);
        // Vector snowflake icon above frozen turret
        ctx.translate(b.x, y0 - 12);
        ctx.strokeStyle = '#E0F2FE';
        ctx.lineWidth = 1.5;
        for (let s = 0; s < 3; s++) {
          const a = (s * Math.PI) / 3;
          const cx = Math.cos(a) * 7;
          const cy = Math.sin(a) * 7;
          ctx.beginPath();
          ctx.moveTo(-cx, -cy);
          ctx.lineTo(cx, cy);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // Compact HP & Shield bar above damaged buildings (and always on Command Center)
    if (!b.isTrap && (b.isCommandCenter || b.hp < b.maxHp || (b.shieldHp && b.shieldHp > 0))) {
      ctx.save();
      const bw = b.w * 0.85;
      const bx = b.x - bw / 2;
      const by = y0 - 8;
      const pct = Math.max(0, b.hp / Math.max(1, b.maxHp));
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fillRect(bx, by, bw, 5);
      ctx.fillStyle = pct > 0.5 ? '#2DD4BF' : pct > 0.25 ? '#F59E0B' : '#F43F5E';
      ctx.fillRect(bx, by, bw * pct, 5);
      if (b.shieldHp && b.maxShieldHp && b.shieldHp > 0) {
        const sPct = Math.min(1, b.shieldHp / b.maxShieldHp);
        ctx.fillStyle = '#38BDF8';
        ctx.fillRect(bx, by - 3, bw * sPct, 2.2);
      }
      ctx.restore();
    }
  }

  private drawEnemyShipModel(ctx: CanvasRenderingContext2D, e: ActionEnemy) {
    ctx.save();

    // Sniper / Boss / Juggernaut telegraph beam (raycast-clipped against walls!)
    if (e.telegraphTimer > 0) {
      const beamLen = this.raycastBossBeamLength(e.x, e.y, e.telegraphAngle, 320);
      ctx.strokeStyle = e.kind === 'juggernaut' ? 'rgba(249, 115, 22, 0.72)' : 'rgba(244, 63, 94, 0.7)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([7, 4]);
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(
        e.x + Math.cos(e.telegraphAngle) * beamLen,
        e.y + Math.sin(e.telegraphAngle) * beamLen
      );
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Assassin dash telegraph line & visible 0.25s dash trail
    if (e.dashTelegraphTimer && e.dashTelegraphTimer > 0 && e.dashTelegraphX !== undefined && e.dashTelegraphY !== undefined) {
      ctx.strokeStyle = 'rgba(232, 121, 249, 0.78)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(e.dashTelegraphX, e.dashTelegraphY);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (e.dashTrailTimer && e.dashTrailTimer > 0 && e.dashTrailX !== undefined && e.dashTrailY !== undefined) {
      ctx.save();
      ctx.globalAlpha = (e.dashTrailTimer / 0.25) * 0.65;
      ctx.strokeStyle = '#E879F9';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(e.dashTrailX, e.dashTrailY);
      ctx.lineTo(e.x, e.y);
      ctx.stroke();
      ctx.restore();
    }

    // Sapper blinking blast-radius warning ring when approaching target (< 110px)
    let sapperDanger = 0;
    if (e.kind === 'sapper') {
      const dHero = Math.hypot(this.heroX - e.x, this.heroY - e.y);
      sapperDanger = Math.max(0, Math.min(1, 1 - (dHero - 30) / 140));
      if (sapperDanger > 0.25) {
        const blink = 0.35 + Math.sin(this.elapsedSec * 18) * 0.3;
        ctx.strokeStyle = `rgba(239, 68, 68, ${(blink * sapperDanger).toFixed(2)})`;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(e.x, e.y, 44, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // Rotate multi-layered Campaign ship model (or unique 2D Siege Boss model)
    ctx.translate(e.x, e.y);
    ctx.save();
    if (e.siegeBossArchetype) {
      ctx.rotate(e.headingAngle);
      drawSiegeBossModel(ctx, {
        archetype: e.siegeBossArchetype,
        radius: e.radius,
        time: this.elapsedSec,
        hitFlash: e.hitFlash > 0.1,
        isOmega: Boolean(e.isOmegaBoss),
        ultCharging: e.bossUltPhase === 'telegraph',
        ultActive: e.bossUltPhase === 'active',
        hpRatio: e.hp / Math.max(1, e.maxHp),
      });
    } else {
      // Mini-boss golden command crown & shield aura so it stands out immediately from regular Juggernaut
      if (e.isMiniBoss) {
        ctx.save();
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(0, 0, e.radius + 5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.moveTo(-8, -e.radius - 2);
        ctx.lineTo(-5, -e.radius - 10);
        ctx.lineTo(0, -e.radius - 5);
        ctx.lineTo(5, -e.radius - 10);
        ctx.lineTo(8, -e.radius - 2);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.rotate(e.headingAngle - Math.PI / 2);
      const shipScale = e.isBoss ? 1.12 : e.isMiniBoss ? 1.04 : e.kind === 'juggernaut' ? 0.94 : 0.95;
      ctx.scale(shipScale, shipScale);
      drawEnemyShip(ctx, {
        type: e.renderType,
        time: this.elapsedSec,
        hitFlash: e.hitFlash > 0.1,
        slowed: e.slowTimer > 0,
        elite: e.isBoss || !!e.isMiniBoss || e.kind === 'juggernaut',
        shieldActive: e.kind === 'shieldbearer' && (e.shield || 0) > 0,
        muzzleFlash: e.muzzleFlash,
        meleeFlash: e.meleeFlash || 0,
        recoilOffset: e.recoilOffset,
        hpRatio: e.hp / Math.max(1, e.maxHp),
        danger: sapperDanger,
        sniperAimProgress: e.telegraphTimer > 0 ? Math.max(0, Math.min(1, 1 - e.telegraphTimer / 0.38)) : 0,
      });
    }
    ctx.restore();

    // Compact HP & Shield bar above enemy
    const bw = e.isBoss ? 68 : e.isMiniBoss ? 44 : 30;
    const pct = Math.max(0, e.hp / Math.max(1, e.maxHp));
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fillRect(-bw / 2, -e.radius - 10, bw, 4.5);
    ctx.fillStyle = e.isBoss ? '#F43F5E' : e.isMiniBoss ? '#F59E0B' : '#F43F5E';
    ctx.fillRect(-bw / 2, -e.radius - 10, bw * pct, 4.5);
    if (e.maxShield && e.maxShield > 0 && (e.shield || 0) > 0) {
      const shPct = Math.max(0, (e.shield || 0) / e.maxShield);
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(-bw / 2, -e.radius - 14, bw * shPct, 2.5);
    }

    ctx.restore();
  }

  /**
   * Renders clear ground telegraphs, holo-clones, portals, and active beams for all 6 Siege Boss Ultimates.
   * Strictly 0 ctx.shadowBlur calls!
   */
  private renderSiegeBossUltEffects(ctx: CanvasRenderingContext2D) {
    for (const e of this.enemies) {
      if (!e.isBoss || !e.siegeBossArchetype || !e.bossUltPhase || e.bossUltPhase === 'idle') {
        continue;
      }
      const arch = e.siegeBossArchetype;
      const isTele = e.bossUltPhase === 'telegraph';
      const p = isTele
        ? 1 - Math.max(0, (e.bossUltTimer ?? 0) / Math.max(0.1, e.bossUltDuration ?? 1))
        : 1;

      ctx.save();
      if (arch === 'ram_juggernaut' && e.bossUltLines?.[0]) {
        const l = e.bossUltLines[0];
        ctx.strokeStyle = isTele ? '#F43F5E' : '#F97316';
        ctx.globalAlpha = isTele ? 0.22 + p * 0.35 : 0.45;
        ctx.lineWidth = e.radius * 1.9;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(l.x1, l.y1);
        ctx.lineTo(l.x2, l.y2);
        ctx.stroke();

        ctx.strokeStyle = '#FEF08A';
        ctx.globalAlpha = 0.85;
        ctx.lineWidth = 2.5;
        ctx.setLineDash([12, 8]);
        ctx.beginPath();
        ctx.moveTo(l.x1, l.y1);
        ctx.lineTo(l.x2, l.y2);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if ((arch === 'cryo_matriarch' || arch === 'inferno_sieger') && e.bossUltZones) {
        const fillCol = arch === 'cryo_matriarch' ? '#22D3EE' : '#F97316';
        const rimCol = arch === 'cryo_matriarch' ? '#F43F5E' : '#FACC15';
        for (const z of e.bossUltZones) {
          ctx.globalAlpha = 0.14 + p * 0.22;
          ctx.fillStyle = fillCol;
          ctx.beginPath();
          ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2);
          ctx.fill();

          // Filling inner danger ring showing exact detonation timing
          ctx.globalAlpha = 0.32;
          ctx.fillStyle = rimCol;
          ctx.beginPath();
          ctx.arc(z.x, z.y, z.r * p, 0, Math.PI * 2);
          ctx.fill();

          ctx.globalAlpha = 0.85;
          ctx.strokeStyle = rimCol;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (arch === 'phantom_assassin' && e.bossUltLines) {
        for (const l of e.bossUltLines) {
          ctx.strokeStyle = isTele ? '#F43F5E' : '#E879F9';
          ctx.globalAlpha = isTele ? 0.32 + p * 0.55 : 0.72;
          ctx.lineWidth = isTele ? 8 : 16;
          ctx.beginPath();
          ctx.moveTo(l.x1, l.y1);
          ctx.lineTo(l.x2, l.y2);
          ctx.stroke();

          ctx.strokeStyle = '#FFFFFF';
          ctx.globalAlpha = 0.9;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(l.x1, l.y1);
          ctx.lineTo(l.x2, l.y2);
          ctx.stroke();
        }
        // 2 flank holographic clones during telegraph
        if (isTele && e.bossUltLines.length >= 3) {
          for (const idx of [0, 2]) {
            const cl = e.bossUltLines[idx];
            ctx.save();
            ctx.translate(cl.x1, cl.y1);
            ctx.rotate(Math.atan2(cl.y2 - cl.y1, cl.x2 - cl.x1));
            ctx.globalAlpha = 0.45;
            drawSiegeBossModel(ctx, {
              archetype: 'phantom_assassin',
              radius: e.radius * 0.85,
              time: this.elapsedSec,
              hitFlash: false,
              isOmega: false,
              ultCharging: true,
              ultActive: false,
              hpRatio: 1,
            });
            ctx.restore();
          }
        }
      } else if (arch === 'tesla_archon') {
        if (isTele) {
          ctx.globalAlpha = 0.25 + p * 0.35;
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(e.x, e.y, 145 * p, 0, Math.PI * 2);
          ctx.stroke();

          // 2 crisp dashed preview lines showing exact starting angle of the 380px rotating beams!
          ctx.globalAlpha = 0.45 + p * 0.45;
          ctx.strokeStyle = '#BAE6FD';
          ctx.lineWidth = 2;
          ctx.setLineDash([8, 6]);
          for (const offset of [0, Math.PI]) {
            const ang = (e.bossUltAngle ?? 0) + offset;
            const beamLen = this.raycastBossBeamLength(e.x, e.y, ang, 380);
            ctx.beginPath();
            ctx.moveTo(e.x, e.y);
            ctx.lineTo(e.x + Math.cos(ang) * beamLen, e.y + Math.sin(ang) * beamLen);
            ctx.stroke();
          }
          ctx.setLineDash([]);
        } else {
          // Two 360° rotating electric beams (stopped cleanly by walls!)
          for (const offset of [0, Math.PI]) {
            const ang = (e.bossUltAngle ?? 0) + offset;
            const beamLen = this.raycastBossBeamLength(e.x, e.y, ang, 380);
            const bx2 = e.x + Math.cos(ang) * beamLen;
            const by2 = e.y + Math.sin(ang) * beamLen;

            ctx.strokeStyle = '#38BDF8';
            ctx.globalAlpha = 0.35;
            ctx.lineWidth = 18;
            ctx.beginPath();
            ctx.moveTo(e.x, e.y);
            ctx.lineTo(bx2, by2);
            ctx.stroke();

            ctx.strokeStyle = '#E0F2FE';
            ctx.globalAlpha = 0.95;
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(e.x, e.y);
            ctx.lineTo(bx2, by2);
            ctx.stroke();
          }
        }
      } else if (arch === 'rift_broodmother') {
        // Mini-portals
        for (const z of e.bossUltZones || []) {
          ctx.globalAlpha = 0.35;
          ctx.fillStyle = '#E11D48';
          ctx.beginPath();
          ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 0.88;
          ctx.strokeStyle = '#F43F5E';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(z.x, z.y, z.r * (0.7 + 0.3 * Math.sin(this.elapsedSec * 12)), 0, Math.PI * 2);
          ctx.stroke();
        }
        if (isTele) {
          // 90° sweep cone telegraph
          const baseA = e.bossUltAngle ?? Math.PI / 2;
          ctx.globalAlpha = 0.16 + p * 0.2;
          ctx.fillStyle = '#F43F5E';
          ctx.beginPath();
          ctx.moveTo(e.x, e.y);
          ctx.arc(e.x, e.y, 420, baseA - Math.PI / 4, baseA + Math.PI / 4);
          ctx.closePath();
          ctx.fill();
        } else {
          // Active sweeping 90° bio-laser — clipped by walls via raycastBossBeamLength!
          const sp = 1 - Math.max(0, e.bossUltTimer ?? 0) / Math.max(0.1, e.bossUltDuration ?? 2.1);
          const sweepA = (e.bossUltAngle ?? Math.PI / 2) - Math.PI / 4 + sp * (Math.PI / 2);
          const beamLen = this.raycastBossBeamLength(e.x, e.y, sweepA, 440);
          const bx2 = e.x + Math.cos(sweepA) * beamLen;
          const by2 = e.y + Math.sin(sweepA) * beamLen;
          ctx.strokeStyle = '#E11D48';
          ctx.globalAlpha = 0.38;
          ctx.lineWidth = 26;
          ctx.beginPath();
          ctx.moveTo(e.x, e.y);
          ctx.lineTo(bx2, by2);
          ctx.stroke();
          ctx.strokeStyle = '#A3E635';
          ctx.globalAlpha = 0.92;
          ctx.lineWidth = 7;
          ctx.beginPath();
          ctx.moveTo(e.x, e.y);
          ctx.lineTo(bx2, by2);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  private renderHeroUltEffects(ctx: CanvasRenderingContext2D) {
    const st = this.heroUltState;

    // 0. High-impact Hero Ult Activation Aura, Multi-Ring Shockwave & Radial Energy Rays (ZERO shadowBlur)
    if (st.activeUltId && (st.phase === 'charge' || st.phase === 'active') && this.heroRespawnTimer <= 0) {
      const ultAccent =
        st.activeUltId === 'stasis_dome'
          ? '#38BDF8'
          : st.activeUltId === 'aegis_ward' || st.activeUltId === 'orbital_burn'
            ? '#FBBF24'
            : st.activeUltId === 'tesla_storm'
              ? '#67E8F9'
              : st.activeUltId === 'gravity_singularity' || st.activeUltId === 'supernova_collapse'
                ? '#E879F9'
                : '#FB923C';
      const ultCore = '#FFFBEB';
      const p = Math.max(0, Math.min(1, st.elapsed / Math.max(0.05, st.duration)));
      const fadeOut = st.phase === 'active' ? Math.min(1, (1 - p) * 3.2) : 0.4 + p * 0.6;

      ctx.save();
      ctx.translate(this.heroX, this.heroY);

      // Cached multi-stop radial plasma glow around Hero (zero per-frame gradient allocation)
      const auraR = 54 + Math.sin(this.elapsedSec * 18) * 6;
      if (!this.cachedUltAuraGrad || this.cachedUltAuraColor !== ultAccent) {
        const g = ctx.createRadialGradient(0, 0, 6, 0, 0, 60);
        g.addColorStop(0, `${ultCore}55`);
        g.addColorStop(0.42, `${ultAccent}44`);
        g.addColorStop(1, `${ultAccent}00`);
        this.cachedUltAuraGrad = g;
        this.cachedUltAuraColor = ultAccent;
      }
      ctx.globalAlpha = fadeOut * 0.9;
      ctx.fillStyle = this.cachedUltAuraGrad;
      ctx.beginPath();
      ctx.arc(0, 0, auraR, 0, Math.PI * 2);
      ctx.fill();

      // Dual counter-rotating tactical energy rings around Hero
      ctx.globalAlpha = fadeOut * 0.85;
      ctx.strokeStyle = ultAccent;
      ctx.lineWidth = 2.4;
      for (let k = 0; k < 4; k++) {
        const a0 = this.elapsedSec * 3.6 + (k * Math.PI) / 2;
        ctx.beginPath();
        ctx.arc(0, 0, 32, a0, a0 + 0.85);
        ctx.stroke();
      }
      ctx.globalAlpha = fadeOut * 0.65;
      ctx.strokeStyle = ultCore;
      ctx.lineWidth = 1.6;
      for (let k = 0; k < 3; k++) {
        const a0 = -this.elapsedSec * 4.4 + (k * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(0, 0, 42, a0, a0 + 0.72);
        ctx.stroke();
      }

      // Triple expanding shockwave + 10 radial burst spears during initial 0.7s of active Ult
      if (st.phase === 'active' && st.elapsed < 0.72) {
        const bt = st.elapsed / 0.72;
        const burstFade = 1 - bt;
        for (let ring = 0; ring < 3; ring++) {
          const rt = Math.max(0, bt - ring * 0.12);
          if (rt <= 0 || rt >= 1) continue;
          const rr = 26 + rt * (175 + ring * 26);
          ctx.globalAlpha = (1 - rt) * (ring === 0 ? 0.75 : 0.45);
          ctx.strokeStyle = ring === 0 ? ultCore : ultAccent;
          ctx.lineWidth = (1 - rt) * (ring === 0 ? 5.5 : 3.2);
          ctx.beginPath();
          ctx.arc(0, 0, rr, 0, Math.PI * 2);
          ctx.stroke();
        }
        // 10 sharp radiating energy spears from Hero core
        ctx.globalAlpha = burstFade * 0.85;
        ctx.strokeStyle = ultCore;
        ctx.lineWidth = 2.2 * burstFade;
        for (let s = 0; s < 10; s++) {
          const ang = (Math.PI * 2 * s) / 10 + bt * 0.35;
          const rIn = 18 + bt * 68;
          const rOut = 48 + bt * 155;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ang) * rIn, Math.sin(ang) * rIn);
          ctx.lineTo(Math.cos(ang) * rOut, Math.sin(ang) * rOut);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // 1. Energy Repair & Containment Tethers from Hero's reactor (Aegis, Supernova, Singularity Return)
    for (const t of this.ultTethers) {
      const a = Math.max(0, t.life / t.maxLife);
      ctx.save();
      ctx.globalAlpha = a * 0.35;
      ctx.strokeStyle = t.color;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(this.heroX, this.heroY);
      ctx.lineTo(t.targetX, t.targetY);
      ctx.stroke();

      ctx.globalAlpha = a * 0.92;
      ctx.strokeStyle = t.accent;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(this.heroX, this.heroY);
      ctx.lineTo(t.targetX, t.targetY);
      ctx.stroke();

      // Traveling energy bead along tether
      const p = 1 - a;
      const bx = this.heroX + (t.targetX - this.heroX) * p;
      const by = this.heroY + (t.targetY - this.heroY) * p;
      ctx.fillStyle = t.accent;
      ctx.beginPath();
      ctx.arc(bx, by, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. Stasis Dome (cryo sphere locked strictly to Hero)
    if (st.activeUltId === 'stasis_dome' && (st.phase === 'charge' || st.phase === 'active')) {
      const p = st.phase === 'charge' ? st.elapsed / Math.max(0.01, st.duration) : 1;
      const domeR = 178 * p;
      const fade = st.phase === 'active' ? Math.min(1, (st.duration - st.elapsed) * 2.5) : p;
      ctx.save();
      ctx.translate(this.heroX, this.heroY);
      ctx.globalAlpha = 0.14 * fade;
      ctx.fillStyle = '#22D3EE';
      ctx.beginPath();
      ctx.arc(0, 0, domeR, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 0.55 * fade;
      ctx.strokeStyle = '#67E8F9';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, domeR, 0, Math.PI * 2);
      ctx.stroke();

      // Inner rotating cryo hex lattice
      ctx.globalAlpha = 0.32 * fade;
      ctx.strokeStyle = '#CFFAFE';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const ang = (Math.PI / 3) * k + this.elapsedSec * 0.8;
        const px = Math.cos(ang) * domeR * 0.72;
        const py = Math.sin(ang) * domeR * 0.72;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }

    // 3. Aegis Ward Golden Hexagonal Shield around Hero
    if (this.heroRespawnTimer <= 0 && this.ultAegisShieldTimer > 0 && this.ultAegisShieldHp > 0) {
      const r = this.heroRadius + 16;
      const flash = this.ultAegisShieldFlash > 0.15;
      ctx.save();
      ctx.translate(this.heroX, this.heroY);
      ctx.globalAlpha = flash ? 0.34 : 0.2;
      ctx.fillStyle = flash ? '#FEF08A' : '#F59E0B';
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const ang = (Math.PI / 3) * k - this.elapsedSec * 1.1;
        const px = Math.cos(ang) * r;
        const py = Math.sin(ang) * r;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 0.92;
      ctx.strokeStyle = flash ? '#FFFFFF' : '#FBBF24';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.restore();
    }

    // 4. Orbital Burn (Beacon flight + Hero-guided laser tether + burning ground column — NO beams from sky)
    if (this.ultBeacon) {
      const bc = this.ultBeacon;
      ctx.save();
      if (bc.phase === 'flying') {
        ctx.globalAlpha = 0.75;
        ctx.strokeStyle = '#FB923C';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(this.heroX, this.heroY);
        ctx.lineTo(bc.x, bc.y);
        ctx.stroke();
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(bc.x, bc.y, 6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Continuous bright laser guidance tether directly from Hero's shoulder emitter to the burning ground column
        const ang = Math.atan2(bc.y - this.heroY, bc.x - this.heroX);
        const sx = this.heroX + Math.cos(ang + 0.35) * 14;
        const sy = this.heroY + Math.sin(ang + 0.35) * 14;
        ctx.globalAlpha = 0.35;
        ctx.strokeStyle = '#FB923C';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(bc.x, bc.y);
        ctx.stroke();

        ctx.globalAlpha = 0.92;
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(bc.x, bc.y);
        ctx.stroke();

        // Sparking shoulder emitter ring
        ctx.fillStyle = '#FFEDD5';
        ctx.beginPath();
        ctx.arc(sx, sy, 4.5 + Math.sin(this.elapsedSec * 28) * 1.4, 0, Math.PI * 2);
        ctx.fill();

        // Burning ground column & reticle
        const pulse = 1 + Math.sin(this.elapsedSec * 22) * 0.08;
        ctx.globalAlpha = 0.22;
        ctx.fillStyle = '#EA580C';
        ctx.beginPath();
        ctx.arc(bc.x, bc.y, 108 * pulse, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = 0.42;
        ctx.fillStyle = '#FB923C';
        ctx.beginPath();
        ctx.arc(bc.x, bc.y, 58 * pulse, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = 0.85;
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(bc.x, bc.y, 24 * pulse, 0, Math.PI * 2);
        ctx.fill();

        // Rotating reticle brackets around burning column
        ctx.strokeStyle = '#FED7AA';
        ctx.lineWidth = 2.2;
        for (let k = 0; k < 4; k++) {
          const ra = this.elapsedSec * 2.2 + (k * Math.PI) / 2;
          ctx.beginPath();
          ctx.arc(bc.x, bc.y, 108, ra, ra + 0.55);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // 5. Цепные молнии Тесла-Шторма (2-проходный рендер без shadowBlur: 0.25 ореол + 1.5px белое ядро)
    for (let ai = 0; ai < this.ultLightningArcs.length; ai++) {
      const arc = this.ultLightningArcs[ai];
      if (arc.points.length < 2) continue;
      const a = Math.max(0, arc.life / arc.maxLife);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(arc.points[0].x, arc.points[0].y);
      for (let i = 1; i < arc.points.length; i++) ctx.lineTo(arc.points[i].x, arc.points[i].y);

      ctx.globalAlpha = a * 0.25;
      ctx.strokeStyle = arc.color;
      ctx.lineWidth = 6.5;
      ctx.stroke();

      ctx.globalAlpha = a;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }

    // 6. Carpet Salvo Homing Micro-Missiles + Smoke Trails
    for (const m of this.ultMissiles) {
      ctx.save();
      if (m.trail.length >= 2) {
        ctx.strokeStyle = 'rgba(251, 146, 60, 0.52)';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(m.trail[0].x, m.trail[0].y);
        for (let i = 1; i < m.trail.length; i++) ctx.lineTo(m.trail[i].x, m.trail[i].y);
        ctx.stroke();
      }
      const ang = Math.atan2(m.vy, m.vx);
      ctx.translate(m.x, m.y);
      ctx.rotate(ang);
      ctx.fillStyle = '#F43F5E';
      ctx.fillRect(-6, -2.6, 11, 5.2);
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(5, 0, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 7. Gravity Singularity (muzzle compression during charge + swirling vortex + violet containment tether from Hero)
    if (st.activeUltId === 'gravity_singularity' && st.phase === 'charge') {
      const p = Math.min(1, st.elapsed / Math.max(0.01, st.duration));
      const mx = this.heroX + Math.cos(this.heroAimAngle) * 18;
      const my = this.heroY + Math.sin(this.heroAimAngle) * 18;
      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = '#581C87';
      ctx.beginPath();
      ctx.arc(mx, my, 4 + p * 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#D8B4FE';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
    // Мини-сингулярности Квантового Опустошителя (offscreen-спрайт, кап 3, 0 shadowBlur)
    if (this.miniSingularities.length > 0) {
      const vortexSprite = getSingularityVortexSprite();
      for (let i = 0; i < this.miniSingularities.length; i++) {
        const v = this.miniSingularities[i];
        const fade = Math.min(1, v.timer / 0.16);
        const drawSize = v.radius * 2.1 * (1 + v.pulse * 0.18);
        ctx.save();
        ctx.translate(v.x, v.y);
        ctx.rotate(v.angle);
        ctx.globalAlpha = 0.9 * fade;
        if (vortexSprite) {
          ctx.drawImage(vortexSprite, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
        }
        ctx.restore();
      }
    }

    if (this.ultSingularity) {
      const sg = this.ultSingularity;
      const vortexSprite = getSingularityVortexSprite();
      ctx.save();
      // Энергосвязь Героя с центром сингулярности
      ctx.globalAlpha = 0.28;
      ctx.strokeStyle = '#A855F7';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(this.heroX, this.heroY);
      ctx.lineTo(sg.x, sg.y);
      ctx.stroke();
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = '#E9D5FF';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(this.heroX, this.heroY);
      ctx.lineTo(sg.x, sg.y);
      ctx.stroke();
      ctx.setLineDash([]);

      const wellSize = sg.phase === 'flying' ? 40 : sg.radius * 2.05;
      ctx.translate(sg.x, sg.y);
      ctx.rotate(this.elapsedSec * 4.2);
      ctx.globalAlpha = sg.phase === 'flying' ? 0.85 : 0.96;
      if (vortexSprite) {
        ctx.drawImage(vortexSprite, -wellSize * 0.5, -wellSize * 0.5, wellSize, wellSize);
      }
      ctx.restore();
    }

    // 8. Intercept Squadron (4 combat drones orbiting Hero + sync pulses + bullet intercept zaps)
    if (this.ultDrones.length > 0) {
      ctx.save();
      if (this.ultSyncPulseTimer > 1.15) {
        const sp = (1.6 - this.ultSyncPulseTimer) / 0.45;
        ctx.globalAlpha = (1 - sp) * 0.45;
        ctx.strokeStyle = '#34D399';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(this.heroX, this.heroY, 14 + sp * 62, 0, Math.PI * 2);
        ctx.stroke();
      }
      for (const dr of this.ultDrones) {
        if (dr.zapTarget) {
          ctx.globalAlpha = 0.9;
          ctx.strokeStyle = '#67E8F9';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(dr.x, dr.y);
          ctx.lineTo(dr.zapTarget.x, dr.zapTarget.y);
          ctx.stroke();
        }
        ctx.save();
        ctx.translate(dr.x, dr.y);
        ctx.rotate(dr.angle + Math.PI / 2);
        ctx.globalAlpha = 1;
        // Spread wings + drone fuselage
        ctx.fillStyle = '#065F46';
        ctx.strokeStyle = '#34D399';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.lineTo(9, 4);
        ctx.lineTo(0, 1);
        ctx.lineTo(-9, 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#D1FAE5';
        ctx.beginPath();
        ctx.arc(0, -1, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    // 9. Annihilation Beam (wide piercing hyper-laser strictly from Hero's weapon muzzle)
    if (st.activeUltId === 'annihilation_beam') {
      const ang = st.aimAngle;
      const sx = this.heroX + Math.cos(ang) * 18;
      const sy = this.heroY + Math.sin(ang) * 18;
      ctx.save();
      if (st.phase === 'charge') {
        const p = Math.min(1, st.elapsed / Math.max(0.01, st.duration));
        ctx.globalAlpha = 0.35 + p * 0.5;
        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.arc(sx, sy, 6 + p * 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(sx, sy, 3 + p * 6, 0, Math.PI * 2);
        ctx.fill();
      } else if (st.phase === 'active') {
        const len = 540;
        const pulse = 1 + Math.sin(this.elapsedSec * 36) * 0.1;
        ctx.translate(sx, sy);
        ctx.rotate(ang);
        ctx.globalAlpha = 0.28;
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(0, -24 * pulse, len, 48 * pulse);
        ctx.globalAlpha = 0.62;
        ctx.fillStyle = '#FB923C';
        ctx.fillRect(0, -13 * pulse, len, 26 * pulse);
        ctx.globalAlpha = 0.94;
        ctx.fillStyle = '#FEF9C3';
        ctx.fillRect(0, -5.5 * pulse, len, 11 * pulse);
        // Muzzle flare ring
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(4, 0, 14 * pulse, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 10. Cooldown Vent Steam Puffs around Hero's weapon & shoulders
    for (const sp of this.ultSteamPuffs) {
      const a = Math.max(0, sp.life / sp.maxLife);
      ctx.save();
      ctx.globalAlpha = a * 0.55;
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}
