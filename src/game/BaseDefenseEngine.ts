import { soundEngine } from '../audio/soundEngine';
import {
  getSkillById,
  getSkillCombatProfile,
  getSkillCooldownForLevel,
  getSkillDurationForLevel,
  getSkillEffectLevelMult,
  getSkillMinCooldownFloor,
} from '../data/campaign';
import { getHeroSkinById } from '../data/exoticWeaponsAndSkins';
import { getGarrisonBonuses, getTechProtocolBonuses } from '../data/resourceSinks';
import {
  getGridStructureById,
  getUnlockedBounds,
  GRID_SIZE,
} from '../data/baseGridConfig';
import {
  BuildingMasteryBonuses,
  computeBuildingMasteryBonuses,
} from '../data/buildingMasteryBuffs';
import {
  BaseDefenseOutcome,
  BaseGridItem,
  CombatBoosterId,
  GridStructureId,
  PlayerProgress,
  SkillId,
  TurretFirePriority,
} from '../types/game';
import {
  drawBaseOutpostTerrain,
  drawBaseStructureCanvas,
  drawCitadelHeroUnit,
} from '../render/baseBuildingsRenderer';
import { drawGuardianHeroUnit } from '../render/heroRenderer';
import { drawEnemyProjectile, drawEnemyShip } from '../render/enemyShipsRenderer';

export type { BaseDefenseOutcome };

export const BD_CELL = 24;
export const BD_OFFSET_X = 24;
export const BD_OFFSET_Y = 24;
export const BD_WORLD_W = GRID_SIZE * BD_CELL + BD_OFFSET_X * 2;
export const BD_WORLD_H = GRID_SIZE * BD_CELL + BD_OFFSET_Y * 2;

export type BaseEnemyKind =
  | 'scout'
  | 'shieldbearer'
  | 'sapper'
  | 'phase_jumper'
  | 'juggernaut'
  | 'boss';

interface RuntimeStructure {
  uid: string;
  defId: GridStructureId;
  gx: number;
  gy: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
  level: number;
  specId?: 'a' | 'b';
  priority: TurretFirePriority;
  hp: number;
  maxHp: number;
  shieldHp: number;
  maxShieldHp: number;
  alive: boolean;
  isWall: boolean;
  isTrap: boolean;
  trapTriggered: boolean;
  trapCharges: number;
  trapRearmTimer: number;
  isDefense: boolean;
  damage: number;
  rangePx: number;
  fireRate: number;
  fireCd: number;
  aimAngle: number;
  overclocked: boolean;
  hitFlash: number;
  muzzleFlash: number;
  laserLockTargetId: number | null;
  laserRampTime: number;
  splashRadius: number;
}

interface RuntimeEnemy {
  id: number;
  kind: BaseEnemyKind;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  headingAngle: number;
  radius: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  speed: number;
  damage: number;
  attackRate: number;
  attackCd: number;
  rangePx: number;
  goldValue: number;
  isBoss: boolean;
  color: string;
  accent: string;
  hitFlash: number;
  stunTimer: number;
  slowTimer: number;
  slowFactor?: number; // 0.35..0.75 speed multiplier when slowed
  burnTimer: number;
  vulnTimer: number;
  jumpCd: number;
  summonCd: number;
  wallMult: number;
  // Cached pathfinding state (recomputed every 0.35-0.48s or when structureVersion changes)
  pathRecalcTimer?: number;
  pathStructVer?: number;
  cachedMoveAngle?: number;
  // Visual-only spacecraft firing feedback
  muzzleFlash?: number;
  meleeFlash?: number;
  recoil?: number;
}

interface RuntimeProjectile {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  damage: number;
  color: string;
  coreColor: string;
  radius: number;
  splash: number;
  isCrit: boolean;
  fromEnemy: boolean;
  targetEnemyId?: number;
  targetHeroUid?: string;
  homing?: boolean;
  homingSpeed?: number;
  life: number;
  pierceLeft?: number;
  hitIds?: Set<number>;
  slowDurationOnHit?: number;
  slowFactorOnHit?: number;
}

interface VisualEffect {
  kind: 'ring' | 'beam' | 'flash' | 'tracer' | 'pillar' | 'vortex' | 'drop_pod' | 'evac_beam';
  x: number;
  y: number;
  x2?: number;
  y2?: number;
  radius: number;
  color: string;
  coreColor?: string;
  timer: number;
  duration: number;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  timer: number;
  duration: number;
}

interface SmokeParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  timer: number;
  duration: number;
}

interface FloatingNote {
  x: number;
  y: number;
  text: string;
  color: string;
  size: number;
  timer: number;
  duration: number;
}

interface BreachPoint {
  edge: 'N' | 'S' | 'W' | 'E';
  label: string;
  x: number;
  y: number;
  gx: number;
  gy: number;
  path: Array<{ x: number; y: number }>;
}

interface EquippedSkillRuntime {
  id: SkillId;
  name: string;
  shortHint: string;
  accent: string;
  branch: string;
  level: number;
  cooldown: number;
  maxCooldown: number;
  radiusPx: number;
}

export type DefenseHeroKind = 'titan' | 'valkyrie' | 'nova';

export interface BaseDefenseHeroHud {
  uid: string;
  kind: DefenseHeroKind;
  name: string;
  roleTitle: string;
  skillName: string;
  skillShortLabel: string;
  skillSummary: string;
  accent: string;
  level: number;
  hp: number;
  maxHp: number;
  shieldHp: number;
  deployed: boolean;
  alive: boolean;
  dead: boolean;
  reviveTimer: number;
  deploying: boolean;
  skillCooldown: number;
  skillMaxCooldown: number;
  skillActiveTimer: number;
  selected: boolean;
  synergies: string[];
}

export interface BaseDefenseSkillHud {
  id: SkillId;
  name: string;
  shortHint: string;
  accent: string;
  level: number;
  cooldown: number;
  maxCooldown: number;
}

export interface BaseDefenseHud {
  siegeLevel: number;
  waveIndex: number;
  totalWaves: number;
  enemiesRemaining: number;
  ccHp: number;
  ccMaxHp: number;
  structuresAlive: number;
  structuresTotal: number;
  overdriveCharge: number;
  overdriveActiveTimer: number;
  overdriveAuto: boolean;
  skills: BaseDefenseSkillHud[];
  pendingSkillId: SkillId | null;
  heroes: BaseDefenseHeroHud[];
  activeSynergies: Array<{
    id: 'titan_valkyrie' | 'titan_nova' | 'valkyrie_nova';
    name: string;
    effect: string;
    accent: string;
  }>;
  selectedHeroUid: string | null;
  deployingHeroUid: string | null;
  waveTelegraphSec: number;
  breachDirections: string[];
  breachWarningText: string;
  focusedEnemy: { name: string; hp: number; maxHp: number } | null;
  selectedTurret: { name: string; level: number; rangeCells: number; dps: number } | null;
  cameraZoom: number;
  boss: { name: string; hp: number; maxHp: number } | null;
  elapsedSec: number;
}

interface RuntimeDefenseHero {
  uid: string;
  kind: DefenseHeroKind;
  name: string;
  roleTitle: string;
  skillName: string;
  skillShortLabel: string;
  skillSummary: string;
  accent: string;
  level: number;
  specId?: 'a' | 'b';
  postX: number;
  postY: number;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  hasMoveOrder: boolean;
  moveMarkerTimer: number;
  angle: number;
  radius: number;
  hp: number;
  maxHp: number;
  shieldHp: number;
  maxShieldHp: number;
  deployed: boolean;
  alive: boolean;
  dead: boolean;
  reviveTimer: number;
  deployAnimTimer: number;
  damageReductionTimer: number;
  tauntActiveTimer: number;
  rocketSalvoLeft: number;
  rocketSalvoCd: number;
  damage: number;
  rangePx: number;
  fireRate: number;
  fireCd: number;
  moveSpeed: number;
  skillCooldown: number;
  skillMaxCooldown: number;
  skillTimer: number;
  novaTickCd: number;
  hitFlash: number;
  muzzleFlash: number;
  focusedEnemyId: number | null;
  activeSynergies: string[];
}

const SPEED_REDUCTION = 0.75; // -25% enemy movement speed for tactical clarity

const ENEMY_TEMPLATES: Record<
  BaseEnemyKind,
  {
    name: string;
    hp: number;
    shield: number;
    speed: number;
    damage: number;
    attackRate: number;
    range: number;
    rangedHeroRange?: number;
    radius: number;
    gold: number;
    color: string;
    accent: string;
    wallMult: number;
  }
> = {
  scout: {
    name: 'Разведчик',
    hp: 62,
    shield: 0,
    speed: Math.round(42 * SPEED_REDUCTION),
    damage: 13,
    attackRate: 1.52,
    range: 15,
    radius: 9.2,
    gold: 9,
    color: '#FF6B2B',
    accent: '#FEF08A',
    wallMult: 1,
  },
  shieldbearer: {
    name: 'Щитоносец',
    hp: 138,
    shield: 75,
    speed: Math.round(29 * SPEED_REDUCTION),
    damage: 16,
    attackRate: 1.1,
    range: 18,
    radius: 11.2,
    gold: 15,
    color: '#F97316',
    accent: '#FDE68A',
    wallMult: 1,
  },
  sapper: {
    name: 'Сапёр',
    hp: 86,
    shield: 0,
    speed: Math.round(36 * SPEED_REDUCTION),
    damage: 28,
    attackRate: 1.16,
    range: 16,
    radius: 10.4,
    gold: 14,
    color: '#F43F5E',
    accent: '#FDE047',
    wallMult: 1.65,
  },
  phase_jumper: {
    name: 'Фазовый прыгун',
    hp: 96,
    shield: 24,
    speed: Math.round(44 * SPEED_REDUCTION),
    damage: 20,
    attackRate: 1.4,
    range: 18,
    rangedHeroRange: 82,
    radius: 10.0,
    gold: 18,
    color: '#FB3768',
    accent: '#FED7AA',
    wallMult: 1,
  },
  juggernaut: {
    name: 'Джаггернаут',
    hp: 340,
    shield: 40,
    speed: Math.round(23 * SPEED_REDUCTION),
    damage: 38,
    attackRate: 0.88,
    range: 22,
    rangedHeroRange: 92,
    radius: 14.4,
    gold: 30,
    color: '#EF4444',
    accent: '#FDBA74',
    wallMult: 1.4,
  },
  boss: {
    name: 'Осадный Титан',
    hp: 980,
    shield: 260,
    speed: Math.round(21 * SPEED_REDUCTION),
    damage: 54,
    attackRate: 1.04,
    range: 32,
    rangedHeroRange: 116,
    radius: 20.5,
    gold: 95,
    color: '#FF244C',
    accent: '#FDE047',
    wallMult: 1.5,
  },
};

const EDGE_LABELS: Record<'N' | 'S' | 'W' | 'E', string> = {
  N: 'Север',
  S: 'Юг',
  W: 'Запад',
  E: 'Восток',
};

const EDGE_FROM_LABELS: Record<'N' | 'S' | 'W' | 'E', string> = {
  N: 'с севера',
  S: 'с юга',
  W: 'с запада',
  E: 'с востока',
};

function lerpAngle(current: number, target: number, t: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * Math.min(1, t);
}

function getSkillRadiusPx(id: SkillId, branch: string): number {
  if (id === 'stasis_storm' || id === 'gravity_well' || id === 'chrono_inversion') return 88;
  if (id === 'orbital_beam' || id === 'solar_collapse' || id === 'photon_cataclysm') return 66;
  if (id === 'pulse_wave' || id === 'emp_flash' || id === 'quantum_singularity') return 82;
  if (branch === 'control' || branch === 'quantum') return 84;
  if (branch === 'defense' || branch === 'overclock') return 78;
  return 74;
}

export class BaseDefenseEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private progress: PlayerProgress;
  private onHud: (hud: BaseDefenseHud) => void;
  private onFinish: (outcome: BaseDefenseOutcome) => void;

  private rafId: number | null = null;
  private lastTime = 0;
  private paused = false;
  private speedMult: 1 | 2 = 1;
  private ended = false;
  private elapsedSec = 0;
  private hudThrottle = 0;

  private siegeLevel: number;
  private expansionStage: number;
  private totalWaves: number;
  private waveIndex = 0;
  private waveQueue: Array<{ kind: BaseEnemyKind; breachIdx: number }> = [];
  private waveSpawnTimer = 0;
  private waveBreakTimer = 0.25;
  private waveTelegraphTimer = 0;
  private waveTelegraphActive = false;
  private wavePathFadeTimer = 0;
  private breachPoints: BreachPoint[] = [];

  private structures: RuntimeStructure[] = [];
  private enemies: RuntimeEnemy[] = [];
  private projectiles: RuntimeProjectile[] = [];
  private effects: VisualEffect[] = [];
  private sparks: SparkParticle[] = [];
  private smokes: SmokeParticle[] = [];
  private notes: FloatingNote[] = [];
  private smokeEmitCd = 0;
  private nextEnemyId = 1;

  // Flow field toward Command Center
  private flowField: number[][] = [];
  private flowDirty = true;
  private structureVersion = 0;

  // Offscreen Static Layer Cache (terrain + dimmed peaceful buildings + walls + rubble)
  private staticCacheCanvas: HTMLCanvasElement | null = null;
  private staticCacheCtx: CanvasRenderingContext2D | null = null;
  private staticCacheDirty = true;
  private staticCacheScale = 0;
  private dynamicStructures: RuntimeStructure[] = [];
  private staticStructures: RuntimeStructure[] = [];

  // Particle & Floating Note Ring-Buffer Cursors (hard caps: <=100 particles total, <=25 notes)
  private static readonly MAX_SPARKS = 75;
  private static readonly MAX_SMOKES = 25;
  private static readonly MAX_NOTES = 25;
  private sparkRingIdx = 0;
  private smokeRingIdx = 0;
  private noteRingIdx = 0;

  // Hero Sentinel Drone
  private heroX = BD_WORLD_W / 2;
  private heroY = BD_WORLD_H / 2 + 28;
  private heroTargetX = BD_WORLD_W / 2;
  private heroTargetY = BD_WORLD_H / 2 + 28;
  private heroAngle = -Math.PI / 2;
  private heroFireCd = 0;
  private heroDamage = 26;
  private heroTapMarkerTimer = 0;

  // Interactive Combat Controls (Overdrive + Targeted Tactical Skills — no Repair button)
  private overdriveCharge = 0;
  private overdriveActiveTimer = 0;
  private overdriveAuto = false;
  private skills: EquippedSkillRuntime[] = [];
  private pendingSkillId: SkillId | null = null;
  private aimWorldX = BD_WORLD_W / 2;
  private aimWorldY = BD_WORLD_H / 2;

  // Focus Fire & Turret Range Inspection
  private focusedEnemyId: number | null = null;
  private selectedStructureUid: string | null = null;

  // Citadel Defense Heroes (Titan, Valkyrie, Nova — deployed manually from hand)
  private defenseHeroes: RuntimeDefenseHero[] = [];
  private selectedHeroUid: string | null = null;
  private deployingHeroUid: string | null = null;

  // Camera Viewport & Zoom/Pan
  private viewW = 390;
  private viewH = 520;
  private dpr = 1;
  private camX = BD_WORLD_W / 2;
  private camY = BD_WORLD_H / 2;
  private camZoom = 1.25;
  private targetZoom = 1.25;
  private baseFitZoom = 1.25;
  private minZoom = 0.72;
  private maxZoom = 2.6;

  // Stats
  private enemiesDefeated = 0;
  private bossDefeated = false;
  private wallsDamagedToZero = false;
  private shakeTimer = 0;
  private activeBoosters: CombatBoosterId[] = [];
  private masteryBonuses: BuildingMasteryBonuses;
  private perimeterRepairTimer = 0;
  private phoenixUsed = false;
  private ccPhoenixShieldTimer = 0;

  constructor(
    canvas: HTMLCanvasElement,
    progress: PlayerProgress,
    onHud: (hud: BaseDefenseHud) => void,
    onFinish: (outcome: BaseDefenseOutcome) => void,
    activeBoosters: CombatBoosterId[] = []
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    this.ctx = ctx;
    this.progress = progress;
    this.onHud = onHud;
    this.onFinish = onFinish;
    this.activeBoosters = activeBoosters;
    this.masteryBonuses = computeBuildingMasteryBonuses(progress.buildingMasteryBuffs);

    this.siegeLevel = Math.max(1, progress.base?.siegeLevel || 1);
    this.expansionStage = Math.max(0, Math.min(4, progress.base?.expansionStage ?? 0));
    this.totalWaves = this.siegeLevel % 3 === 0 ? 4 : 3;

    this.initSkills();
    this.initStructures();
    this.initDefenseHeroes();
    this.computeFlowField();

    const cc = this.structures.find((s) => s.defId === 'command_center');
    if (cc) {
      this.heroX = cc.cx;
      this.heroY = cc.cy + 28;
      this.heroTargetX = this.heroX;
      this.heroTargetY = this.heroY;
      this.camX = cc.cx;
      this.camY = cc.cy;
      this.aimWorldX = cc.cx;
      this.aimWorldY = cc.cy - 44;
    }

    const attackLv = progress.metaUpgrades?.attack || 0;
    const weaponForgeLv = progress.base.buildings.weapon_forge || 0;
    const garrisonBonuses = getGarrisonBonuses(progress.garrison);
    const ammoBoosterMult = this.activeBoosters.includes('ammo') ? 1.15 : 1.0;
    this.heroDamage = Math.round(
      28 * (1 + attackLv * 0.14 + weaponForgeLv * 0.08) * garrisonBonuses.defenseDamageMult * ammoBoosterMult
    );

    // Initial sizing fallback before ResizeObserver fires
    const rect = canvas.getBoundingClientRect();
    this.resize(Math.max(300, rect.width || 390), Math.max(300, rect.height || 520), true);

    this.emitHud();
  }

  private initSkills() {
    const equipped =
      this.progress.equippedSkills && this.progress.equippedSkills.length > 0
        ? this.progress.equippedSkills.slice(0, 3)
        : (['pulse_wave', 'orbital_beam', 'stasis_storm'] as SkillId[]);

    this.skills = equipped.map((id) => {
      const def = getSkillById(id);
      const level = Math.max(1, this.progress.skillLevels?.[id] || 1);
      const beaconCdMult = this.activeBoosters.includes('beacon') ? 0.8 : 1.0;
      const protocolCdMult = getTechProtocolBonuses(this.progress.techProtocols).skillCooldownMult;
      const masteryCdMult = this.masteryBonuses.baseDefenseSkillCdMult;
      const maxCd = Math.max(
        getSkillMinCooldownFloor(def.id),
        Number(
          (
            getSkillCooldownForLevel(def, level) *
            beaconCdMult *
            protocolCdMult *
            masteryCdMult
          ).toFixed(1)
        )
      );
      return {
        id: def.id,
        name: def.name,
        shortHint: def.shortHint,
        accent: def.accent,
        branch: def.branch,
        level,
        cooldown: 0,
        maxCooldown: maxCd,
        radiusPx: getSkillRadiusPx(def.id, def.branch),
      };
    });
  }

  private initStructures() {
    // Only completed structures (level >= 1) participate in Citadel Defense;
    // buildings currently upgrading (level >= 1) operate normally at their current level.
    const placed: BaseGridItem[] = (this.progress.base?.gridItems || []).filter(
      (s) => s.level >= 1
    );
    const reactors = placed.filter((s) => s.defId === 'energy_reactor');
    const earlyRadars = placed.filter((s) => s.defId === 'early_warning_radar');
    const earlyRadarRangeMult =
      earlyRadars.length > 0
        ? 1 +
          earlyRadars.reduce((acc, r) => acc + 0.1 + (r.specId === 'b' ? 0.08 : 0) + (r.level - 1) * 0.01, 0)
        : 1.0;
    const hpUpgradeBonus = 1 + (this.progress.metaUpgrades?.bastionHp || 0) * 0.07;

    this.structures = placed.map((ps) => {
      const def = getGridStructureById(ps.defId);
      const cx = BD_OFFSET_X + (ps.x + ps.width / 2) * BD_CELL;
      const cy = BD_OFFSET_Y + (ps.y + ps.height / 2) * BD_CELL;

      const nearReactor = reactors.some((r) => {
        const rx = r.x + r.width / 2;
        const ry = r.y + r.height / 2;
        const sx = ps.x + ps.width / 2;
        const sy = ps.y + ps.height / 2;
        return Math.hypot(rx - sx, ry - sy) <= 3.1 && r.uid !== ps.uid;
      });
      const overclocked = nearReactor;

      const levelScale = 1 + (ps.level - 1) * 0.28;
      const garrisonBonuses = getGarrisonBonuses(this.progress.garrison);
      const m = this.masteryBonuses;
      const tMastery = m.turrets[ps.defId];
      const isEnergyTurret =
        ps.defId === 'laser_tower' ||
        ps.defId === 'tesla_coil' ||
        ps.defId === 'inferno_emitter' ||
        ps.defId === 'rail_tower';
      const ccArmorBoosterMult =
        ps.defId === 'command_center' && this.activeBoosters.includes('armor') ? 1.25 : 1.0;
      const ammoBoosterMult = this.activeBoosters.includes('ammo') ? 1.15 : 1.0;
      let hp = Math.round(
        (def.hpBase + (ps.level - 1) * def.hpPerLevel) *
          hpUpgradeBonus *
          garrisonBonuses.fortificationHpMult *
          ccArmorBoosterMult *
          m.baseAllStructuresHpMult *
          (1 + (tMastery?.hpBonus || 0))
      );
      let damage = def.attackDamage
        ? Math.round(
            def.attackDamage *
              levelScale *
              garrisonBonuses.defenseDamageMult *
              ammoBoosterMult *
              m.baseAllTurretDamageMult *
              (isEnergyTurret ? m.baseEnergyTurretDamageMult : 1.0) *
              (1 + (tMastery?.damageBonus || 0))
          )
        : 0;
      let fireRate =
        (def.attackRate || 0) *
        garrisonBonuses.defenseAttackSpeedMult *
        m.baseAllTurretFireRateMult *
        (1 + (tMastery?.fireRateBonus || 0));
      let rangeCells =
        (def.attackRange || 0) *
        m.baseAllTurretRangeMult *
        (1 + (tMastery?.rangeBonus || 0));
      let splashRadius =
        (def.splashRadius ? def.splashRadius * BD_CELL : ps.defId === 'mortar_battery' ? 40 : 0) *
        (1 + (tMastery?.splashRadiusBonus || 0));

      if (ps.defId === 'command_center') {
        if (ps.specId === 'a') {
          damage = Math.max(damage, 28 + ps.level * 9);
          fireRate = 1.65;
          rangeCells = 4.6;
        } else if (ps.specId === 'b') {
          hp = Math.round(hp * 1.45);
        }
      } else if (ps.defId === 'turret_perimeter') {
        if (ps.specId === 'a') {
          fireRate *= 1.65;
          damage *= 0.85;
        } else if (ps.specId === 'b') {
          damage *= 1.95;
          fireRate *= 0.68;
          rangeCells *= 1.3;
        }
      } else if (ps.defId === 'laser_tower') {
        if (ps.specId === 'a') damage *= 1.25;
        if (ps.specId === 'b') rangeCells *= 1.15;
      } else if (ps.defId === 'mortar_battery') {
        if (ps.specId === 'a') splashRadius = 48 * (1 + (tMastery?.splashRadiusBonus || 0));
        if (ps.specId === 'b') {
          damage *= 1.35;
          splashRadius = 56 * (1 + (tMastery?.splashRadiusBonus || 0));
        }
      } else if (ps.defId === 'rail_tower') {
        if (ps.specId === 'a') fireRate *= 1.25;
        if (ps.specId === 'b') damage *= 1.2;
      } else if (ps.defId === 'flame_bunker') {
        if (ps.specId === 'a') rangeCells *= 1.3;
        if (ps.specId === 'b') hp = Math.round(hp * 1.5);
      } else if (ps.defId === 'cryo_tower') {
        if (ps.specId === 'a') rangeCells *= 1.25;
        if (ps.specId === 'b') damage *= 1.45;
      } else if (ps.defId === 'tesla_coil') {
        if (ps.specId === 'b') damage *= 1.35;
      } else if (ps.defId === 'inferno_emitter') {
        if (ps.specId === 'b') rangeCells *= 1.2;
      } else if (ps.defId === 'energy_wall' && ps.specId === 'b') {
        hp = Math.round(hp * 1.5);
      }

      if (rangeCells > 0 && earlyRadarRangeMult > 1) {
        rangeCells *= earlyRadarRangeMult;
      }

      if (overclocked && (damage > 0 || ps.defId === 'dome_generator')) {
        fireRate *= 1.25;
        damage *= 1.15;
      }

      const isDefense =
        ps.defId === 'turret_perimeter' ||
        ps.defId === 'laser_tower' ||
        ps.defId === 'mortar_battery' ||
        ps.defId === 'rail_tower' ||
        ps.defId === 'flame_bunker' ||
        ps.defId === 'cryo_tower' ||
        ps.defId === 'tesla_coil' ||
        ps.defId === 'inferno_emitter' ||
        (ps.defId === 'command_center' && damage > 0);

      return {
        uid: ps.uid,
        defId: ps.defId,
        gx: ps.x,
        gy: ps.y,
        w: ps.width,
        h: ps.height,
        cx,
        cy,
        level: ps.level,
        specId: ps.specId,
        priority: ps.priority || 'nearest',
        hp,
        maxHp: hp,
        shieldHp: 0,
        maxShieldHp: 0,
        alive: true,
        isWall: ps.defId === 'energy_wall',
        isTrap: ps.defId === 'emp_mine' || ps.defId === 'cryo_trap',
        trapTriggered: false,
        trapCharges: this.activeBoosters.includes('nano_field') ? 2 : 1,
        trapRearmTimer: 0,
        isDefense,
        damage,
        rangePx: rangeCells * BD_CELL,
        fireRate,
        fireCd: Math.random() * 0.35,
        aimAngle: -Math.PI / 2,
        overclocked,
        hitFlash: 0,
        muzzleFlash: 0,
        laserLockTargetId: null,
        laserRampTime: 0,
        splashRadius,
      };
    });

    // Apply Dome Generator initial shields
    const domeMastery = this.masteryBonuses.turrets.dome_generator;
    const domeShieldMult = 1 + (domeMastery?.shieldStrengthBonus || 0);
    const domes = this.structures.filter((s) => s.defId === 'dome_generator');
    for (const dome of domes) {
      const domeRadius = (dome.specId === 'b' ? 3.3 : 2.6) * BD_CELL;
      const shieldBonus = Math.round(
        (240 + dome.level * 120) * (dome.specId === 'b' ? 1.45 : 1.0) * domeShieldMult
      );
      for (const st of this.structures) {
        if (st.isTrap) continue;
        const dx = st.cx - dome.cx;
        const dy = st.cy - dome.cy;
        if (dx * dx + dy * dy <= domeRadius * domeRadius) {
          st.maxShieldHp += shieldBonus;
          st.shieldHp += shieldBonus;
        }
      }
    }

    // Command Center Lv.15 Omega Mastery: starting energy shield
    if (this.masteryBonuses.baseCcStartShieldPct > 0) {
      const ccStruct = this.structures.find((s) => s.defId === 'command_center');
      if (ccStruct) {
        const ccStartShield = Math.round(ccStruct.maxHp * this.masteryBonuses.baseCcStartShieldPct);
        ccStruct.maxShieldHp += ccStartShield;
        ccStruct.shieldHp += ccStartShield;
      }
    }

    // Partition & pre-sort structures once for fast rendering (zero per-frame sort allocation)
    const rank = (s: RuntimeStructure) =>
      s.isTrap ? 0 : s.defId === 'command_center' ? 4 : s.isDefense ? 3 : s.isWall ? 2 : 1;
    const sorted = [...this.structures].sort((a, b) => rank(a) - rank(b));
    this.dynamicStructures = [];
    this.staticStructures = [];
    for (const st of sorted) {
      if (st.isDefense || st.defId === 'command_center' || st.isTrap) {
        this.dynamicStructures.push(st);
      } else {
        this.staticStructures.push(st);
      }
    }
    this.staticCacheDirty = true;
  }

  private rebuildStaticCache() {
    if (typeof document === 'undefined') return;
    const scale = Math.min(1.5, Math.max(1, this.dpr));
    const targetW = Math.round(BD_WORLD_W * scale);
    const targetH = Math.round(BD_WORLD_H * scale);

    if (!this.staticCacheCanvas) {
      this.staticCacheCanvas = document.createElement('canvas');
      this.staticCacheCtx = this.staticCacheCanvas.getContext('2d');
    }
    const sctx = this.staticCacheCtx;
    if (!this.staticCacheCanvas || !sctx) return;

    if (
      this.staticCacheCanvas.width !== targetW ||
      this.staticCacheCanvas.height !== targetH ||
      this.staticCacheScale !== scale
    ) {
      this.staticCacheCanvas.width = targetW;
      this.staticCacheCanvas.height = targetH;
      this.staticCacheScale = scale;
    }

    sctx.save();
    sctx.setTransform(scale, 0, 0, scale, 0, 0);
    sctx.clearRect(0, 0, BD_WORLD_W, BD_WORLD_H);

    // 1. Tactical Outpost Terrain (drawn once into cache, not 60x/sec!)
    const bounds = getUnlockedBounds(this.expansionStage);
    sctx.save();
    sctx.translate(BD_OFFSET_X, BD_OFFSET_Y);
    drawBaseOutpostTerrain(sctx, {
      gridSize: GRID_SIZE,
      cellPx: BD_CELL,
      bounds,
      time: 0,
      showSharpGrid: false,
      isCombat: true,
    });
    sctx.restore();

    // 2. Dome Shield & Overclock Tower static radius rings
    for (const dome of this.structures) {
      if (!dome.alive) continue;
      if (dome.defId === 'dome_generator') {
        const rPx = (dome.specId === 'b' ? 3.3 : 2.6) * BD_CELL;
        sctx.beginPath();
        sctx.arc(dome.cx, dome.cy, rPx, 0, Math.PI * 2);
        sctx.fillStyle = 'rgba(34, 211, 238, 0.04)';
        sctx.fill();
        sctx.strokeStyle = 'rgba(34, 211, 238, 0.22)';
        sctx.lineWidth = 0.9;
        sctx.stroke();
      } else if (dome.defId === 'overclock_tower') {
        const rPx = (dome.specId === 'a' ? 5.2 : 4.0) * BD_CELL;
        sctx.beginPath();
        sctx.arc(dome.cx, dome.cy, rPx, 0, Math.PI * 2);
        sctx.fillStyle = 'rgba(250, 204, 21, 0.035)';
        sctx.fill();
        sctx.strokeStyle = 'rgba(250, 204, 21, 0.24)';
        sctx.lineWidth = 0.9;
        sctx.setLineDash([4, 4]);
        sctx.stroke();
        sctx.setLineDash([]);
      }
    }

    // 3. O(1) wall adjacency lookup (replaces 100k+ iterations/frame)
    const wallCells = new Set<number>();
    for (const st of this.staticStructures) {
      if (st.alive && st.isWall) {
        wallCells.add(st.gy * GRID_SIZE + st.gx);
      }
    }

    // 4. Rubble footprints for destroyed dynamic structures
    for (const st of this.dynamicStructures) {
      if (st.alive) continue;
      const px = BD_OFFSET_X + st.gx * BD_CELL;
      const py = BD_OFFSET_Y + st.gy * BD_CELL;
      sctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
      sctx.fillRect(px + 3, py + 3, st.w * BD_CELL - 6, st.h * BD_CELL - 6);
    }

    // 5. All static structures: dimmed peaceful buildings (NO ctx.filter!) + energy walls
    for (const st of this.staticStructures) {
      const px = BD_OFFSET_X + st.gx * BD_CELL;
      const py = BD_OFFSET_Y + st.gy * BD_CELL;
      const pw = st.w * BD_CELL;
      const ph = st.h * BD_CELL;

      if (!st.alive) {
        sctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
        sctx.fillRect(px + 3, py + 3, pw - 6, ph - 6);
        continue;
      }

      const wallNeighbors = st.isWall
        ? {
            up: wallCells.has((st.gy - 1) * GRID_SIZE + st.gx),
            down: wallCells.has((st.gy + 1) * GRID_SIZE + st.gx),
            left: wallCells.has(st.gy * GRID_SIZE + (st.gx - 1)),
            right: wallCells.has(st.gy * GRID_SIZE + (st.gx + 1)),
          }
        : undefined;

      drawBaseStructureCanvas(sctx, {
        defId: st.defId,
        x: px,
        y: py,
        w: pw,
        h: ph,
        level: st.level,
        time: 0,
        specId: st.specId,
        overclocked: false,
        selected: false,
        aimAngle: st.aimAngle,
        hitFlash: 0,
        muzzleFlash: 0,
        hasShield: false,
        trapTriggered: false,
        wallNeighbors,
        defenseMode: true,
      });

      // Dim peaceful buildings by ~40% with a fast translucent dusk veil (ZERO ctx.filter!)
      if (!st.isWall) {
        sctx.fillStyle = 'rgba(4, 8, 18, 0.44)';
        sctx.fillRect(px + 1, py + 1, pw - 2, ph - 2);
      }
    }

    sctx.restore();
    this.staticCacheDirty = false;
  }

  private initDefenseHeroes() {
    const bastionMult = 1 + (this.progress.metaUpgrades?.bastionHp || 0) * 0.05;
    const attackMult = 1 + (this.progress.metaUpgrades?.attack || 0) * 0.06;
    const garrisonBonuses = getGarrisonBonuses(this.progress.garrison);
    const techBonuses = getTechProtocolBonuses(this.progress.techProtocols);
    const heroes: RuntimeDefenseHero[] = [];
    const kindOrder: Record<DefenseHeroKind, number> = { titan: 0, valkyrie: 1, nova: 2 };

    for (const st of this.structures) {
      const def = getGridStructureById(st.defId);
      if (!def.isHeroPost || !def.heroInfo) continue;

      const info = def.heroInfo;
      const kind = info.heroKind;
      const lv = st.level;
      const heroMastery = this.masteryBonuses.heroes[kind];
      let maxHp = Math.round(
        (info.hpBase + (lv - 1) * info.hpPerLevel) *
          bastionMult *
          techBonuses.heroMaxHpMult *
          garrisonBonuses.defenseHeroHpMult *
          (1 + heroMastery.hpBonus)
      );
      if (kind === 'titan' && lv >= 3) {
        maxHp = Math.round(maxHp * 1.15);
      }
      if (kind === 'titan' && st.specId === 'a') {
        maxHp = Math.round(maxHp * 1.45);
      }

      const dmgScale = 1 + (lv - 1) * 0.25;
      const damage = Math.round(
        info.attackDamage * dmgScale * attackMult * (1 + heroMastery.damageBonus)
      );
      const fireRate =
        info.attackRate * (kind === 'valkyrie' && st.specId === 'b' ? 1.2 : 1.0);
      const rangeCells = info.attackRange + (kind === 'valkyrie' && lv >= 3 ? 1.0 : 0);
      const skillCdReduction =
        ((kind === 'titan' || kind === 'valkyrie') && lv >= 10 ? 0.8 : 1.0) *
        techBonuses.skillCooldownMult *
        this.masteryBonuses.baseDefenseSkillCdMult;

      const initMaxShield = kind === 'titan' ? Math.round(maxHp * 0.55) : 0;

      const skillSpec =
        kind === 'titan'
          ? {
              skillName: 'Энергощит и Таунт',
              skillShortLabel: 'Щит',
              skillSummary:
                'На 4с окружает себя щитом, отталкивает врагов рядом, агрит их и снижает входящий урон на 60%.',
              baseCd: 16,
            }
          : kind === 'valkyrie'
            ? {
                skillName: 'Ракетный залп',
                skillShortLabel: 'Ракеты',
                skillSummary:
                  'Выпускает серию самонаводящихся микроракет по ближайшему скоплению врагов.',
                baseCd: 16,
              }
            : {
                skillName: 'Крио-импульс',
                skillShortLabel: 'Крио',
                skillSummary:
                  'Замораживает и сильно замедляет врагов вокруг себя на 4с, позволяя отойти за стены.',
                baseCd: 17,
              };

      heroes.push({
        uid: st.uid,
        kind,
        name: info.heroName,
        roleTitle: info.roleTitle,
        skillName: skillSpec.skillName,
        skillShortLabel: skillSpec.skillShortLabel,
        skillSummary: skillSpec.skillSummary,
        accent: def.accent,
        level: lv,
        specId: st.specId,
        postX: st.cx,
        postY: st.cy,
        x: st.cx,
        y: st.cy,
        targetX: st.cx,
        targetY: st.cy,
        hasMoveOrder: false,
        moveMarkerTimer: 0,
        angle: -Math.PI / 2,
        radius: kind === 'titan' ? 11.4 : kind === 'valkyrie' ? 10.4 : 10.6,
        hp: maxHp,
        maxHp,
        shieldHp: 0,
        maxShieldHp: initMaxShield,
        deployed: false,
        alive: true,
        dead: false,
        reviveTimer: 0,
        deployAnimTimer: 0,
        damageReductionTimer: 0,
        tauntActiveTimer: 0,
        rocketSalvoLeft: 0,
        rocketSalvoCd: 0,
        damage,
        rangePx: rangeCells * BD_CELL,
        fireRate,
        fireCd: 0.15,
        moveSpeed: kind === 'titan' ? 76 : kind === 'valkyrie' ? 88 : 82,
        skillCooldown: 0,
        skillMaxCooldown: Number((skillSpec.baseCd * skillCdReduction).toFixed(1)),
        skillTimer: 0,
        novaTickCd: 0.8,
        hitFlash: 0,
        muzzleFlash: 0,
        focusedEnemyId: null,
        activeSynergies: [],
      });
    }

    heroes.sort((a, b) => kindOrder[a.kind] - kindOrder[b.kind]);
    this.defenseHeroes = heroes;
  }

  public selectHero(uid: string | null) {
    if (this.ended) return;
    if (!uid) {
      this.selectedHeroUid = null;
      this.deployingHeroUid = null;
      this.emitHud();
      return;
    }

    const hero = this.defenseHeroes.find((h) => h.uid === uid);
    if (!hero || hero.dead) return;

    // Undeployed hero -> enter hand-deployment mode (Clash of Clans style)
    if (!hero.deployed) {
      if (this.deployingHeroUid === hero.uid) {
        this.deployingHeroUid = null;
      } else {
        this.deployingHeroUid = hero.uid;
        this.selectedHeroUid = null;
        this.pendingSkillId = null;
        this.selectedStructureUid = null;
        this.aimWorldX = this.camX;
        this.aimWorldY = this.camY;
      }
      soundEngine.uiClick();
      this.emitHud();
      return;
    }

    if (!hero.alive) return;

    // Deployed hero -> select / deselect for tactical movement & targeting
    if (this.selectedHeroUid === hero.uid) {
      this.selectedHeroUid = null;
    } else {
      this.selectedHeroUid = hero.uid;
      this.deployingHeroUid = null;
      this.pendingSkillId = null;
      this.selectedStructureUid = null;
    }
    soundEngine.uiClick();
    this.emitHud();
  }

  public cancelHeroDeploy() {
    if (!this.deployingHeroUid) return;
    this.deployingHeroUid = null;
    this.emitHud();
  }

  private isPointBlockedBySolidStructure(x: number, y: number, pad = 4): boolean {
    for (const st of this.structures) {
      if (!st.alive || st.isTrap) continue;
      const sx = BD_OFFSET_X + st.gx * BD_CELL;
      const sy = BD_OFFSET_Y + st.gy * BD_CELL;
      const sw = st.w * BD_CELL;
      const sh = st.h * BD_CELL;
      if (x >= sx - pad && x <= sx + sw + pad && y >= sy - pad && y <= sy + sh + pad) {
        return true;
      }
    }
    return false;
  }

  private findFreeDeployPoint(wx: number, wy: number, heroRadius: number): { x: number; y: number } | null {
    const bounds = getUnlockedBounds(this.expansionStage);
    const minCoord = BD_OFFSET_X + bounds.min * BD_CELL + heroRadius;
    const maxCoord = BD_OFFSET_X + (bounds.max + 1) * BD_CELL - heroRadius;
    const cx = Math.max(minCoord, Math.min(maxCoord, wx));
    const cy = Math.max(minCoord, Math.min(maxCoord, wy));

    if (!this.isPointBlockedBySolidStructure(cx, cy, heroRadius * 0.45)) {
      return { x: cx, y: cy };
    }

    // Gentle ring search so tapping near a wall/building smoothly snaps to the free adjacent tile
    for (let dist = 12; dist <= 56; dist += 10) {
      for (let step = 0; step < 12; step++) {
        const ang = (Math.PI * 2 * step) / 12;
        const tx = Math.max(minCoord, Math.min(maxCoord, cx + Math.cos(ang) * dist));
        const ty = Math.max(minCoord, Math.min(maxCoord, cy + Math.sin(ang) * dist));
        if (!this.isPointBlockedBySolidStructure(tx, ty, heroRadius * 0.45)) {
          return { x: tx, y: ty };
        }
      }
    }
    return null;
  }

  private deployHeroAt(uid: string, wx: number, wy: number) {
    const h = this.defenseHeroes.find((hero) => hero.uid === uid && !hero.deployed && !hero.dead);
    if (!h) {
      this.deployingHeroUid = null;
      this.emitHud();
      return;
    }

    const freeSpot = this.findFreeDeployPoint(wx, wy, h.radius);
    if (!freeSpot) {
      this.notes.push({
        x: wx,
        y: wy - 10,
        text: 'ЗАНЯТО — ВЫБЕРИТЕ СВОБОДНУЮ ТОЧКУ',
        color: '#FDA4AF',
        size: 10,
        timer: 0,
        duration: 0.9,
      });
      return;
    }

    h.deployed = true;
    h.alive = true;
    h.dead = false;
    h.x = freeSpot.x;
    h.y = freeSpot.y;
    h.targetX = freeSpot.x;
    h.targetY = freeSpot.y;
    h.hasMoveOrder = false;
    h.moveMarkerTimer = 0.5;
    h.deployAnimTimer = 0.55;

    // Face nearest enemy or breach point upon drop
    const nearestEnemy = this.enemies[0];
    if (nearestEnemy) {
      h.angle = Math.atan2(nearestEnemy.y - h.y, nearestEnemy.x - h.x);
    } else if (this.breachPoints[0]) {
      h.angle = Math.atan2(this.breachPoints[0].y - h.y, this.breachPoints[0].x - h.x);
    }

    this.deployingHeroUid = null;
    this.selectedHeroUid = h.uid;
    this.shakeTimer = Math.max(this.shakeTimer, 0.14);

    // Drop-pod impact animation & energy wave
    this.effects.push({
      kind: 'drop_pod',
      x: h.x,
      y: h.y,
      radius: 26,
      color: h.accent,
      coreColor: '#FFFFFF',
      timer: 0,
      duration: 0.48,
    });
    this.effects.push({
      kind: 'ring',
      x: h.x,
      y: h.y,
      radius: 44,
      color: h.accent,
      timer: 0,
      duration: 0.45,
    });
    this.spawnSparks(h.x, h.y, h.accent, 14, 96);
    this.notes.push({
      x: h.x,
      y: h.y - 20,
      text: `ВЫСАДКА: ${h.name.toUpperCase()}`,
      color: h.accent,
      size: 11,
      timer: 0,
      duration: 1.0,
    });
    soundEngine.skillPulseWave();
    this.emitHud();
  }

  public activateHeroSkill(uid: string) {
    if (this.ended || this.paused) return;
    const h = this.defenseHeroes.find((hero) => hero.uid === uid);
    if (!h || !h.deployed || !h.alive || h.dead || h.skillCooldown > 0.05) return;

    h.skillCooldown = h.skillMaxCooldown;

    if (h.kind === 'titan') {
      // Титан: «Энергощит и Таунт» — 4с щит + -60% входящего урона + отталкивание и агр врагов
      const lv3Mult = h.level >= 3 ? 1.15 : 1.0;
      const titanSkillMult = 1 + this.masteryBonuses.heroes.titan.skillPowerBonus;
      const shieldBonus = Math.round(
        (260 + h.level * 70) * lv3Mult * (h.specId === 'a' ? 1.45 : 1) * titanSkillMult
      );
      h.shieldHp += shieldBonus;
      h.maxShieldHp = Math.max(h.maxShieldHp, h.shieldHp);
      h.skillTimer = 4.0;
      h.damageReductionTimer = 4.0;
      h.tauntActiveTimer = 4.0;

      const pushRadius = h.specId === 'b' ? 92 : 76;
      const shockDmg = Math.round(
        (78 + h.level * 22) * (h.specId === 'b' ? 1.35 : 1) * titanSkillMult
      );
      for (const e of [...this.enemies]) {
        const d = Math.hypot(e.x - h.x, e.y - h.y);
        if (d <= pushRadius + e.radius) {
          const ang = Math.atan2(e.y - h.y, e.x - h.x);
          const push = e.isBoss ? 10 : 28;
          e.x = Math.max(10, Math.min(BD_WORLD_W - 10, e.x + Math.cos(ang) * push));
          e.y = Math.max(10, Math.min(BD_WORLD_H - 10, e.y + Math.sin(ang) * push));
          e.stunTimer = Math.max(e.stunTimer, e.isBoss ? 0.45 : 0.9);
          this.damageEnemy(e, shockDmg, true, '#F59E0B');
        }
      }
      this.effects.push({
        kind: 'ring',
        x: h.x,
        y: h.y,
        radius: pushRadius,
        color: '#F59E0B',
        timer: 0,
        duration: 0.55,
      });
      this.effects.push({
        kind: 'ring',
        x: h.x,
        y: h.y,
        radius: 124,
        color: '#38BDF8',
        timer: 0,
        duration: 0.65,
      });
      this.spawnSparks(h.x, h.y, '#FDE047', 12, 96);
      this.notes.push({
        x: h.x,
        y: h.y - 18,
        text: 'ЭНЕРГОЩИТ И ТАУНТ!',
        color: '#FCD34D',
        size: 11,
        timer: 0,
        duration: 1.05,
      });
      soundEngine.skillPulseWave();
    } else if (h.kind === 'valkyrie') {
      // Валькирия: «Ракетный залп» — серия самонаводящихся микроракет по ближайшему скоплению врагов
      if (this.enemies.length === 0) {
        h.skillCooldown = 0;
        this.notes.push({
          x: h.x,
          y: h.y - 16,
          text: 'НЕТ ЦЕЛЕЙ',
          color: '#CBD5E1',
          size: 10,
          timer: 0,
          duration: 0.7,
        });
        this.emitHud();
        return;
      }

      const salvoCount = h.level >= 6 ? 8 : 6;
      h.rocketSalvoLeft = salvoCount;
      h.rocketSalvoCd = 0;
      h.skillTimer = salvoCount * 0.11 + 0.25;
      this.spawnSparks(h.x, h.y, '#F0ABFC', 10, 78);
      this.notes.push({
        x: h.x,
        y: h.y - 18,
        text: 'РАКЕТНЫЙ ЗАЛП!',
        color: '#F5D0FE',
        size: 11,
        timer: 0,
        duration: 1.0,
      });
      soundEngine.skillOrbitalBeam();
    } else {
      // Нова: «Крио-импульс» — замораживает и замедляет врагов вокруг себя на 4с
      h.skillTimer = 4.0;
      const cryoRadius = h.level >= 10 ? 124 : 108;
      const freezeCore = cryoRadius * 0.68;
      const novaSkillMult = 1 + this.masteryBonuses.heroes.nova.skillPowerBonus;
      const cryoDmg = Math.round((58 + h.level * 18) * novaSkillMult);

      for (const e of [...this.enemies]) {
        const d = Math.hypot(e.x - h.x, e.y - h.y);
        if (d <= cryoRadius + e.radius) {
          if (d <= freezeCore + e.radius) {
            e.stunTimer = Math.max(e.stunTimer, e.isBoss ? 0.75 : 1.7);
          }
          e.slowTimer = Math.max(e.slowTimer, 4.0);
          e.slowFactor = Math.min(e.slowFactor ?? 0.3, 0.3);
          this.damageEnemy(e, cryoDmg, true, '#38BDF8');
        }
      }
      this.effects.push({
        kind: 'ring',
        x: h.x,
        y: h.y,
        radius: cryoRadius,
        color: '#38BDF8',
        timer: 0,
        duration: 0.65,
      });
      this.effects.push({
        kind: 'flash',
        x: h.x,
        y: h.y,
        radius: cryoRadius * 0.75,
        color: 'rgba(56, 189, 248, 0.34)',
        timer: 0,
        duration: 0.45,
      });
      this.spawnSparks(h.x, h.y, '#7DD3FC', 14, 92);
      this.notes.push({
        x: h.x,
        y: h.y - 18,
        text: 'КРИО-ИМПУЛЬС!',
        color: '#7DD3FC',
        size: 11,
        timer: 0,
        duration: 1.05,
      });
      soundEngine.skillStasisStorm();
    }

    this.emitHud();
  }

  // ============================================================================
  // CAMERA & VIEWPORT CONTROLS
  // ============================================================================

  public resize(cssW: number, cssH: number, snapCamera = false) {
    if (cssW <= 10 || cssH <= 10) return;
    this.viewW = cssW;
    this.viewH = cssH;
    const nextDpr = Math.min(window.devicePixelRatio || 1, 1.5);
    if (nextDpr !== this.dpr) {
      this.dpr = nextDpr;
      this.staticCacheDirty = true;
    }

    const backingW = Math.round(cssW * this.dpr);
    const backingH = Math.round(cssH * this.dpr);
    if (this.canvas.width !== backingW || this.canvas.height !== backingH) {
      this.canvas.width = backingW;
      this.canvas.height = backingH;
    }

    const bounds = getUnlockedBounds(this.expansionStage);
    // Frame active unlocked base + 1.8 cells margin for breach portals
    const spanPx = (bounds.size + 3.4) * BD_CELL;
    const fitZoom = Math.min(cssW / spanPx, cssH / spanPx);
    this.baseFitZoom = Math.max(0.75, Math.min(2.15, fitZoom));
    this.minZoom = Math.max(0.65, this.baseFitZoom * 0.72);
    this.maxZoom = Math.max(2.3, this.baseFitZoom * 2.15);

    if (snapCamera) {
      this.camZoom = this.baseFitZoom;
      this.targetZoom = this.baseFitZoom;
      const centerPx = BD_OFFSET_X + (bounds.min + bounds.size / 2) * BD_CELL;
      this.camX = centerPx;
      this.camY = centerPx;
    } else {
      this.targetZoom = Math.max(this.minZoom, Math.min(this.maxZoom, this.targetZoom));
      this.camZoom = Math.max(this.minZoom, Math.min(this.maxZoom, this.camZoom));
      this.clampCamera();
    }
  }

  private clampCamera() {
    const bounds = getUnlockedBounds(this.expansionStage);
    const minWorld = BD_OFFSET_X + (bounds.min - 1.5) * BD_CELL;
    const maxWorld = BD_OFFSET_X + (bounds.max + 2.5) * BD_CELL;
    this.camX = Math.max(minWorld, Math.min(maxWorld, this.camX));
    this.camY = Math.max(minWorld, Math.min(maxWorld, this.camY));
  }

  public panBy(screenDx: number, screenDy: number) {
    this.camX -= screenDx / this.camZoom;
    this.camY -= screenDy / this.camZoom;
    this.clampCamera();
  }

  public zoomIn() {
    this.targetZoom = Math.min(this.maxZoom, this.targetZoom * 1.22);
    this.emitHud();
  }

  public zoomOut() {
    this.targetZoom = Math.max(this.minZoom, this.targetZoom / 1.22);
    this.emitHud();
  }

  public zoomByWheel(deltaY: number) {
    const factor = deltaY < 0 ? 1.12 : 1 / 1.12;
    this.targetZoom = Math.max(this.minZoom, Math.min(this.maxZoom, this.targetZoom * factor));
  }

  public resetCamera() {
    const bounds = getUnlockedBounds(this.expansionStage);
    const centerPx = BD_OFFSET_X + (bounds.min + bounds.size / 2) * BD_CELL;
    this.camX = centerPx;
    this.camY = centerPx;
    this.targetZoom = this.baseFitZoom;
    this.emitHud();
  }

  public screenToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const wx = (sx - this.viewW / 2) / this.camZoom + this.camX;
    const wy = (sy - this.viewH / 2) / this.camZoom + this.camY;
    return { x: wx, y: wy };
  }

  // ============================================================================
  // PUBLIC LIFECYCLE & INTERACTIVE CONTROLS
  // ============================================================================

  public start() {
    if (this.rafId !== null) return;
    this.lastTime = performance.now();
    const loop = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;

      // Smooth camera zoom interpolation even while paused/targeting
      this.camZoom += (this.targetZoom - this.camZoom) * Math.min(1, rawDt * 11);

      if (!this.paused && !this.ended) {
        // 0.2x tactical slow-mo when aiming a hero active skill!
        if (this.pendingSkillId) {
          this.update(Math.min(rawDt * 0.2, 0.05), rawDt);
        } else if (this.speedMult === 2) {
          // 2 clamped substeps (each <= 0.05s) so 2x speed never tunnels or spikes physics
          const stepDt = Math.min(rawDt, 0.05);
          this.update(stepDt, rawDt * 0.5);
          if (!this.ended) this.update(stepDt, rawDt * 0.5);
        } else {
          this.update(Math.min(rawDt, 0.05), rawDt);
        }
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
  }

  public setPaused(p: boolean) {
    this.paused = p;
  }

  public setSpeed(mult: 1 | 2) {
    this.speedMult = mult;
  }

  public toggleOverdriveAuto() {
    this.overdriveAuto = !this.overdriveAuto;
    if (this.overdriveAuto && this.overdriveCharge >= 100 && this.overdriveActiveTimer <= 0) {
      this.activateOverdrive();
      return;
    }
    this.emitHud();
  }

  public updateAimPointer(clientX: number, clientY: number) {
    if (!this.pendingSkillId && !this.deployingHeroUid) return;
    const pt = this.screenToWorld(clientX, clientY);
    this.aimWorldX = Math.max(8, Math.min(BD_WORLD_W - 8, pt.x));
    this.aimWorldY = Math.max(8, Math.min(BD_WORLD_H - 8, pt.y));
  }

  public beginSkillTargeting(skillId: SkillId) {
    if (this.ended || this.paused) return;
    // Clicking active targeting skill again cancels targeting
    if (this.pendingSkillId === skillId) {
      this.pendingSkillId = null;
      this.emitHud();
      return;
    }
    const sk = this.skills.find((s) => s.id === skillId);
    if (!sk || sk.cooldown > 0.05) return;

    this.pendingSkillId = skillId;
    this.deployingHeroUid = null;
    this.selectedHeroUid = null;
    // Pre-aim onto focused enemy, nearest enemy cluster, or Command Center front
    const focused = this.focusedEnemyId
      ? this.enemies.find((e) => e.id === this.focusedEnemyId)
      : null;
    if (focused) {
      this.aimWorldX = focused.x;
      this.aimWorldY = focused.y;
    } else if (this.enemies.length > 0) {
      this.aimWorldX = this.enemies[0].x;
      this.aimWorldY = this.enemies[0].y;
    } else {
      this.aimWorldX = this.camX;
      this.aimWorldY = this.camY;
    }
    soundEngine.uiClick();
    this.emitHud();
  }

  public cancelSkillTargeting() {
    if (!this.pendingSkillId) return;
    this.pendingSkillId = null;
    this.emitHud();
  }

  public handleTapAtClient(clientX: number, clientY: number) {
    if (this.ended || this.paused) return;
    const pt = this.screenToWorld(clientX, clientY);
    const wx = Math.max(8, Math.min(BD_WORLD_W - 8, pt.x));
    const wy = Math.max(8, Math.min(BD_WORLD_H - 8, pt.y));

    // 1. If in slow-mo skill targeting mode -> cast skill at exact tapped world point!
    if (this.pendingSkillId) {
      this.castSkillAt(this.pendingSkillId, wx, wy);
      return;
    }

    // 2. If in Hero hand-deployment mode -> deploy Hero onto tapped free point!
    if (this.deployingHeroUid) {
      this.deployHeroAt(this.deployingHeroUid, wx, wy);
      return;
    }

    // 3. Check tap on a deployed alive Defense Hero -> toggle Hero selection!
    let tappedHero: RuntimeDefenseHero | null = null;
    let bestHeroDist = Infinity;
    for (const h of this.defenseHeroes) {
      if (!h.deployed || !h.alive) continue;
      const d = Math.hypot(h.x - wx, h.y - wy);
      if (d <= h.radius + 13 && d < bestHeroDist) {
        bestHeroDist = d;
        tappedHero = h;
      }
    }
    if (tappedHero) {
      this.selectedHeroUid =
        this.selectedHeroUid === tappedHero.uid ? null : tappedHero.uid;
      this.selectedStructureUid = null;
      soundEngine.uiClick();
      this.emitHud();
      return;
    }

    const activeSelectedHero = this.selectedHeroUid
      ? this.defenseHeroes.find((h) => h.uid === this.selectedHeroUid && h.deployed && h.alive)
      : null;

    // 4. Check tap on an enemy -> Hero Focus (if hero selected) or Global Focus Fire!
    let hitEnemy: RuntimeEnemy | null = null;
    let bestEnemyDist = Infinity;
    for (const e of this.enemies) {
      const d = Math.hypot(e.x - wx, e.y - wy);
      const hitRadius = Math.max(20, e.radius + 11);
      if (d <= hitRadius && d < bestEnemyDist) {
        bestEnemyDist = d;
        hitEnemy = e;
      }
    }
    if (hitEnemy) {
      this.focusedEnemyId = hitEnemy.id;
      this.selectedStructureUid = null;
      if (activeSelectedHero) {
        activeSelectedHero.focusedEnemyId = hitEnemy.id;
        activeSelectedHero.hasMoveOrder = false;
      }
      this.effects.push({
        kind: 'ring',
        x: hitEnemy.x,
        y: hitEnemy.y,
        radius: hitEnemy.radius + 16,
        color: activeSelectedHero ? '#2DD4BF' : '#F43F5E',
        timer: 0,
        duration: 0.35,
      });
      this.notes.push({
        x: hitEnemy.x,
        y: hitEnemy.y - hitEnemy.radius - 10,
        text: activeSelectedHero ? `ЦЕЛЬ: ${activeSelectedHero.name.toUpperCase()}` : 'ФОКУС ОГНЯ',
        color: activeSelectedHero ? '#5EEAD4' : '#FDA4AF',
        size: 10,
        timer: 0,
        duration: 0.75,
      });
      soundEngine.uiClick();
      this.emitHud();
      return;
    }

    // 5. If a deployed Defense Hero is selected and player taps map -> command Hero relocation!
    if (activeSelectedHero) {
      const dest = this.findFreeDeployPoint(wx, wy, activeSelectedHero.radius) || { x: wx, y: wy };
      activeSelectedHero.targetX = dest.x;
      activeSelectedHero.targetY = dest.y;
      activeSelectedHero.hasMoveOrder = true;
      activeSelectedHero.moveMarkerTimer = 1.05;
      activeSelectedHero.focusedEnemyId = null;
      this.selectedStructureUid = null;
      soundEngine.uiClick();
      this.emitHud();
      return;
    }

    // 6. Check tap on a defensive structure / turret -> toggle its attack range circle!
    const tappedStructure = this.structures.find((st) => {
      if (!st.alive || (!st.isDefense && st.defId !== 'dome_generator')) return false;
      const sx = BD_OFFSET_X + st.gx * BD_CELL;
      const sy = BD_OFFSET_Y + st.gy * BD_CELL;
      return wx >= sx - 3 && wx <= sx + st.w * BD_CELL + 3 && wy >= sy - 3 && wy <= sy + st.h * BD_CELL + 3;
    });
    if (tappedStructure) {
      this.selectedStructureUid =
        this.selectedStructureUid === tappedStructure.uid ? null : tappedStructure.uid;
      soundEngine.uiClick();
      this.emitHud();
      return;
    }

    // 7. Tap empty ground -> move Commander Patrol Drone & clear turret selection
    this.selectedStructureUid = null;
    this.heroTargetX = wx;
    this.heroTargetY = wy;
    this.heroTapMarkerTimer = 0.45;
    this.emitHud();
  }

  public activateOverdrive() {
    if (this.ended || this.paused || this.overdriveCharge < 100 || this.overdriveActiveTimer > 0) {
      return;
    }
    this.overdriveCharge = 0;
    this.overdriveActiveTimer = 6.0;
    this.shakeTimer = 0.24;
    soundEngine.overdriveActivate();

    const cc = this.structures.find((s) => s.defId === 'command_center');
    if (cc) {
      this.effects.push({
        kind: 'ring',
        x: cc.cx,
        y: cc.cy,
        radius: 175,
        color: '#FACC15',
        timer: 0,
        duration: 0.65,
      });
      this.notes.push({
        x: cc.cx,
        y: cc.cy - 24,
        text: 'ФОРСАЖ ЦИТАДЕЛИ +60%',
        color: '#FDE047',
        size: 12,
        timer: 0,
        duration: 1.3,
      });
    }
    this.emitHud();
  }

  private castSkillAt(skillId: SkillId, wx: number, wy: number) {
    const sk = this.skills.find((s) => s.id === skillId);
    this.pendingSkillId = null;
    if (!sk || sk.cooldown > 0.05) {
      this.emitHud();
      return;
    }

    sk.cooldown = sk.maxCooldown;
    const profile = getSkillCombatProfile(skillId);
    const eff = getSkillEffectLevelMult(sk.level);
    const dur = getSkillDurationForLevel(profile, sk.level);
    const skillMetaMult = 1 + (this.progress.metaUpgrades?.skillPower || 0) * 0.1;
    const siegeScale = 1 + (this.siegeLevel - 1) * 0.14;
    const radius = sk.radiusPx;
    const rawProfileOffense = Math.max(
      68,
      profile.baseDamage + profile.sustainedDamageBase * 0.55
    );
    const rawSkillDmg = Math.round(rawProfileOffense * 1.85 * eff * siegeScale * skillMetaMult);
    this.shakeTimer = 0.22;

    if (profile.overdriveCharge > 0) {
      this.overdriveCharge = Math.min(
        100,
        this.overdriveCharge + profile.overdriveCharge * eff
      );
    }

    if (profile.cdRefundSec > 0) {
      const refund = profile.cdRefundSec * eff;
      for (const other of this.skills) {
        if (other.id !== skillId && other.cooldown > 0) {
          other.cooldown = Math.max(0, Number((other.cooldown - refund).toFixed(1)));
        }
      }
    }

    const applySiegeSkillDamage = (e: RuntimeEnemy, mult = 1.0) => {
      if (e.hp <= 0) return;
      let finalMult = mult;
      if (e.isBoss) {
        finalMult *= 1 + profile.bossBonusMult;
      }
      if (e.shield > 0 || e.kind === 'shieldbearer' || e.kind === 'juggernaut') {
        finalMult *= 1 + profile.eliteShieldBonusMult;
      }
      if (
        profile.armorPierce >= 0.45 &&
        (e.kind === 'juggernaut' || e.kind === 'shieldbearer' || e.isBoss)
      ) {
        finalMult *= 1 + profile.armorPierce * 0.28;
      }
      if (profile.vulnDebuffBonus > 0) {
        e.vulnTimer = Math.max(e.vulnTimer, profile.vulnDebuffDuration || 3.5);
      }
      const dmg = Math.round(rawSkillDmg * finalMult);
      this.damageEnemy(e, dmg, true, sk.accent);
      if (
        profile.executeThreshold > 0 &&
        !e.isBoss &&
        e.hp > 0 &&
        e.hp <= e.maxHp * profile.executeThreshold
      ) {
        this.damageEnemy(e, e.hp + e.shield + 50, true, sk.accent);
      }
    };

    const isOrbital =
      skillId === 'orbital_beam' ||
      skillId === 'solar_collapse' ||
      skillId === 'photon_cataclysm' ||
      skillId === 'laser_satellite' ||
      skillId === 'rail_salvo';
    const isStasis =
      skillId === 'stasis_storm' ||
      skillId === 'cryo_freeze' ||
      skillId === 'emp_flash' ||
      skillId === 'time_loop' ||
      skillId === 'chrono_inversion' ||
      sk.branch === 'control';
    const isGravity =
      skillId === 'gravity_well' ||
      skillId === 'grav_rewind' ||
      skillId === 'magnetic_trap' ||
      skillId === 'quantum_singularity';
    const isDefense =
      sk.branch === 'defense' ||
      skillId === 'core_overcharge' ||
      skillId === 'aegis_protocol' ||
      skillId === 'auto_repair_drone';

    if (profile.shieldPct > 0 || profile.bonusMicroShieldPct > 0 || profile.healPct > 0) {
      const totalShieldRatio = profile.shieldPct + profile.bonusMicroShieldPct;
      const healRatio = profile.healPct;
      for (const st of this.structures) {
        if (!st.alive || st.isTrap) continue;
        if (Math.hypot(st.cx - wx, st.cy - wy) <= radius * 1.15) {
          if (totalShieldRatio > 0) {
            const shieldAdd = Math.round(
              Math.max(70, st.maxHp * totalShieldRatio * 0.85) * eff * skillMetaMult
            );
            st.maxShieldHp = Math.max(st.maxShieldHp, st.shieldHp + shieldAdd);
            st.shieldHp += shieldAdd;
          }
          if (healRatio > 0 && st.hp < st.maxHp) {
            st.hp = Math.min(st.maxHp, Math.round(st.hp + st.maxHp * healRatio * 0.65 * eff));
          }
          this.spawnSparks(st.cx, st.cy, sk.accent, 3, 40);
        }
      }
    }

    if (isOrbital) {
      soundEngine.skillOrbitalBeam();
      this.effects.push({
        kind: 'pillar',
        x: wx,
        y: wy,
        radius: radius * 0.72,
        color: sk.accent,
        coreColor: '#FEF9C3',
        timer: 0,
        duration: 0.62,
      });
      this.effects.push({
        kind: 'ring',
        x: wx,
        y: wy,
        radius: radius * 1.1,
        color: sk.accent,
        timer: 0,
        duration: 0.55,
      });
      for (const e of [...this.enemies]) {
        if (Math.hypot(e.x - wx, e.y - wy) <= radius) {
          applySiegeSkillDamage(e, 1.15);
          e.burnTimer = Math.max(e.burnTimer, 3.5);
        }
      }
    } else if (isGravity) {
      soundEngine.skillGravityWell();
      this.effects.push({
        kind: 'vortex',
        x: wx,
        y: wy,
        radius,
        color: sk.accent,
        timer: 0,
        duration: 0.75,
      });
      const stunBase = Math.max(1.4, Math.min(2.6, (dur || 3.2) * 0.55));
      for (const e of [...this.enemies]) {
        const d = Math.hypot(e.x - wx, e.y - wy);
        if (d <= radius * 1.15) {
          e.x += (wx - e.x) * (e.isBoss ? 0.25 : 0.68);
          e.y += (wy - e.y) * (e.isBoss ? 0.25 : 0.68);
          e.stunTimer = Math.max(e.stunTimer, e.isBoss ? stunBase * 0.4 : stunBase);
          applySiegeSkillDamage(e, 1.0);
        }
      }
    } else if (isStasis) {
      soundEngine.skillStasisStorm();
      this.effects.push({
        kind: 'ring',
        x: wx,
        y: wy,
        radius,
        color: sk.accent,
        timer: 0,
        duration: 0.65,
      });
      this.effects.push({
        kind: 'flash',
        x: wx,
        y: wy,
        radius: radius * 0.75,
        color: `${sk.accent}55`,
        timer: 0,
        duration: 0.45,
      });
      const stunBase = Math.max(1.6, Math.min(2.9, (dur || 3.5) * 0.65));
      const slowDur = Math.max(3.6, (dur || 3.5) * 1.25);
      for (const e of [...this.enemies]) {
        if (Math.hypot(e.x - wx, e.y - wy) <= radius) {
          e.stunTimer = Math.max(e.stunTimer, e.isBoss ? stunBase * 0.4 : stunBase);
          e.slowTimer = Math.max(e.slowTimer, slowDur);
          e.vulnTimer = Math.max(e.vulnTimer, Math.max(3.5, profile.vulnDebuffDuration || 4.0));
          applySiegeSkillDamage(e, 0.92);
        }
      }
    } else if (isDefense) {
      soundEngine.skillCoreOvercharge();
      this.effects.push({
        kind: 'ring',
        x: wx,
        y: wy,
        radius: radius * 1.05,
        color: sk.accent,
        timer: 0,
        duration: 0.6,
      });
      for (const e of [...this.enemies]) {
        if (Math.hypot(e.x - wx, e.y - wy) <= radius) {
          if (profile.controlSecondsValue > 0) {
            const ang = Math.atan2(e.y - wy, e.x - wx);
            const push = e.isBoss ? 6 : 18;
            e.x = Math.max(8, Math.min(BD_WORLD_W - 8, e.x + Math.cos(ang) * push));
            e.y = Math.max(8, Math.min(BD_WORLD_H - 8, e.y + Math.sin(ang) * push));
          }
          applySiegeSkillDamage(e, 0.95);
        }
      }
    } else {
      // High-impact tactical shockwave / assault / automation / overclock / tactics / quantum blast
      soundEngine.skillPulseWave();
      this.effects.push({
        kind: 'ring',
        x: wx,
        y: wy,
        radius,
        color: sk.accent,
        timer: 0,
        duration: 0.52,
      });
      this.effects.push({
        kind: 'flash',
        x: wx,
        y: wy,
        radius: radius * 0.45,
        color: '#FFFFFF',
        timer: 0,
        duration: 0.24,
      });
      const blastMult =
        profile.dpsBuffBonus >= 0.8
          ? 1.15 + profile.dpsBuffBonus * 0.35
          : 1.05 + profile.adjacentSplashMult * 0.3;
      for (const e of [...this.enemies]) {
        const d = Math.hypot(e.x - wx, e.y - wy);
        if (d <= radius) {
          const ang = Math.atan2(e.y - wy, e.x - wx);
          const push = e.isBoss ? 8 : 22;
          e.x = Math.max(8, Math.min(BD_WORLD_W - 8, e.x + Math.cos(ang) * push));
          e.y = Math.max(8, Math.min(BD_WORLD_H - 8, e.y + Math.sin(ang) * push));
          e.vulnTimer = Math.max(e.vulnTimer, Math.max(3.5, profile.vulnDebuffDuration || 3.8));
          applySiegeSkillDamage(e, blastMult);
        }
      }
    }

    this.spawnSparks(wx, wy, sk.accent, 12, 95);
    this.notes.push({
      x: wx,
      y: wy - 14,
      text: sk.name.toUpperCase(),
      color: sk.accent,
      size: 11,
      timer: 0,
      duration: 0.95,
    });
    this.emitHud();
  }

  // ============================================================================
  // PATHFINDING & DIRECTIONAL BREACH POINTS
  // ============================================================================

  private computeFlowField() {
    this.flowDirty = false;
    const dist: number[][] = Array.from({ length: GRID_SIZE }, () =>
      Array(GRID_SIZE).fill(9999)
    );
    const cc = this.structures.find((s) => s.defId === 'command_center');
    if (!cc) {
      this.flowField = dist;
      return;
    }

    const wallGrid: boolean[][] = Array.from({ length: GRID_SIZE }, () =>
      Array(GRID_SIZE).fill(false)
    );
    const blockGrid: boolean[][] = Array.from({ length: GRID_SIZE }, () =>
      Array(GRID_SIZE).fill(false)
    );

    for (const st of this.structures) {
      if (!st.alive || st.isTrap || st.defId === 'command_center') continue;
      for (let dy = 0; dy < st.h; dy++) {
        for (let dx = 0; dx < st.w; dx++) {
          const x = st.gx + dx;
          const y = st.gy + dy;
          if (x >= 0 && x < GRID_SIZE && y >= 0 && y < GRID_SIZE) {
            if (st.isWall) wallGrid[y][x] = true;
            else blockGrid[y][x] = true;
          }
        }
      }
    }

    const queue: Array<[number, number, number]> = [];
    for (let dy = 0; dy < cc.h; dy++) {
      for (let dx = 0; dx < cc.w; dx++) {
        dist[cc.gy + dy][cc.gx + dx] = 0;
        queue.push([cc.gx + dx, cc.gy + dy, 0]);
      }
    }

    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];

    while (queue.length > 0) {
      queue.sort((a, b) => a[2] - b[2]);
      const [cx, cy, cd] = queue.shift()!;
      if (cd > dist[cy][cx]) continue;

      for (const [dx, dy] of dirs) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || nx >= GRID_SIZE || ny < 0 || ny >= GRID_SIZE) continue;
        const stepCost = wallGrid[ny][nx] ? 5.5 : blockGrid[ny][nx] ? 3.2 : 1;
        const nd = cd + stepCost;
        if (nd < dist[ny][nx]) {
          dist[ny][nx] = nd;
          queue.push([nx, ny, nd]);
        }
      }
    }
    this.flowField = dist;
  }

  private tracePathFromCell(startGx: number, startGy: number, startX: number, startY: number): Array<{ x: number; y: number }> {
    const pts: Array<{ x: number; y: number }> = [{ x: startX, y: startY }];
    let gx = Math.max(0, Math.min(GRID_SIZE - 1, startGx));
    let gy = Math.max(0, Math.min(GRID_SIZE - 1, startGy));
    const visited = new Set<string>();
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ];

    for (let step = 0; step < 38; step++) {
      const key = `${gx},${gy}`;
      if (visited.has(key)) break;
      visited.add(key);

      const cx = BD_OFFSET_X + (gx + 0.5) * BD_CELL;
      const cy = BD_OFFSET_Y + (gy + 0.5) * BD_CELL;
      pts.push({ x: cx, y: cy });

      const curVal = this.flowField[gy]?.[gx] ?? 999;
      if (curVal <= 0.1) break;

      let bestVal = curVal;
      let nextGx = gx;
      let nextGy = gy;
      for (const [dx, dy] of dirs) {
        const nx = gx + dx;
        const ny = gy + dy;
        if (nx < 0 || nx >= GRID_SIZE || ny < 0 || ny >= GRID_SIZE) continue;
        const v = this.flowField[ny][nx];
        if (v < bestVal) {
          bestVal = v;
          nextGx = nx;
          nextGy = ny;
        }
      }
      if (nextGx === gx && nextGy === gy) break;
      gx = nextGx;
      gy = nextGy;
    }

    const cc = this.structures.find((s) => s.defId === 'command_center');
    if (cc) {
      pts.push({ x: cc.cx, y: cc.cy });
    }
    return pts;
  }

  private selectBreachPoints(count: number): BreachPoint[] {
    const bounds = getUnlockedBounds(this.expansionStage);
    const edges: Array<'N' | 'S' | 'W' | 'E'> = ['N', 'E', 'S', 'W'];
    // Deterministic-ish shuffle seeded by wave & siege so directions feel deliberate and varied
    const startIdx = (this.siegeLevel * 2 + this.waveIndex) % 4;
    const chosenEdges: Array<'N' | 'S' | 'W' | 'E'> = [];
    chosenEdges.push(edges[startIdx]);
    if (count >= 2) {
      // Pick adjacent or opposite flank for crisp readable 2-vector pincer
      chosenEdges.push(edges[(startIdx + (this.waveIndex % 2 === 0 ? 1 : 2)) % 4]);
    }

    const pad = 16;
    const minPx = BD_OFFSET_X + bounds.min * BD_CELL;
    const maxPx = BD_OFFSET_X + (bounds.max + 1) * BD_CELL;
    const midStart = bounds.min + 2;
    const midEnd = bounds.max - 2;

    return chosenEdges.map((edge, idx) => {
      const cellPos =
        midStart + Math.floor(((this.waveIndex * 3 + idx * 5 + this.siegeLevel) % Math.max(1, midEnd - midStart + 1)));
      let gx = cellPos;
      let gy = cellPos;
      let x = BD_OFFSET_X + (cellPos + 0.5) * BD_CELL;
      let y = BD_OFFSET_Y + (cellPos + 0.5) * BD_CELL;

      if (edge === 'N') {
        gx = cellPos;
        gy = bounds.min;
        y = minPx - pad;
      } else if (edge === 'S') {
        gx = cellPos;
        gy = bounds.max;
        y = maxPx + pad;
      } else if (edge === 'W') {
        gx = bounds.min;
        gy = cellPos;
        x = minPx - pad;
      } else {
        gx = bounds.max;
        gy = cellPos;
        x = maxPx + pad;
      }

      const path = this.tracePathFromCell(gx, gy, x, y);
      return {
        edge,
        label: EDGE_LABELS[edge],
        x,
        y,
        gx,
        gy,
        path,
      };
    });
  }

  private prepareNextWave() {
    if (this.flowDirty) this.computeFlowField();
    this.waveIndex += 1;
    const lv = this.siegeLevel;
    const w = this.waveIndex;
    const isBossWave = w === this.totalWaves && lv % 3 === 0;

    // 1 Breach Point on Wave 1; 2 Breach Points on Waves 2+
    const breachCount = w === 1 ? 1 : 2;
    this.breachPoints = this.selectBreachPoints(breachCount);

    const rawKinds: BaseEnemyKind[] = [];
    const baseCount = 5 + Math.round(lv * 1.6) + w * 2;
    for (let i = 0; i < baseCount; i++) {
      const r = Math.random();
      if (lv >= 3 && r < 0.14) rawKinds.push('juggernaut');
      else if (lv >= 2 && r < 0.30) rawKinds.push('phase_jumper');
      else if (r < 0.52) rawKinds.push('sapper');
      else if (r < 0.72) rawKinds.push('shieldbearer');
      else rawKinds.push('scout');
    }
    if (isBossWave) rawKinds.push('boss');

    this.waveQueue = rawKinds.map((kind, i) => ({
      kind,
      breachIdx: i % this.breachPoints.length,
    }));

    // 3.0 seconds pre-wave breach telegraph + bonus from Early Warning Radars!
    const earlyRadarCount = this.structures.filter(
      (s) => s.alive && s.defId === 'early_warning_radar'
    ).length;
    this.waveTelegraphTimer = 3.0 + Math.min(3.0, earlyRadarCount * 1.2);
    this.waveTelegraphActive = true;
    this.wavePathFadeTimer = 0;
    this.waveSpawnTimer = 0.25;

    const cc = this.structures.find((s) => s.defId === 'command_center');
    const dirLabel = this.breachPoints.map((b) => b.label).join(' + ');
    this.notes.push({
      x: cc ? cc.cx : BD_WORLD_W / 2,
      y: (cc ? cc.cy : BD_WORLD_H / 2) - 34,
      text: isBossWave
        ? `ПРОРЫВ БОССА · ${dirLabel.toUpperCase()}`
        : `ВОЛНА ${w}/${this.totalWaves} · ${dirLabel.toUpperCase()}`,
      color: isBossWave ? '#FDA4AF' : '#FDE047',
      size: 11,
      timer: 0,
      duration: 2.0,
    });
    if (isBossWave) soundEngine.bossWarning();
    else soundEngine.uiClick();
    this.emitHud();
  }

  private spawnEnemyFromBreach(kind: BaseEnemyKind, breachIdx: number) {
    const tpl = ENEMY_TEMPLATES[kind];
    const lvScale = 1 + (this.siegeLevel - 1) * 0.24;
    const bp = this.breachPoints[breachIdx] || this.breachPoints[0];
    const cc = this.structures.find((s) => s.defId === 'command_center');

    // Slight perpendicular spread at the breach portal so units march in a clean squad column
    const jitter = (Math.random() - 0.5) * 20;
    const x = bp ? bp.x + (bp.edge === 'N' || bp.edge === 'S' ? jitter : 0) : BD_WORLD_W / 2;
    const y = bp ? bp.y + (bp.edge === 'W' || bp.edge === 'E' ? jitter : 0) : 16;

    const initialAngle = cc ? Math.atan2(cc.cy - y, cc.cx - x) : Math.PI / 2;

    this.enemies.push({
      id: this.nextEnemyId++,
      kind,
      name: kind === 'boss' ? `${tpl.name} Mk.${Math.ceil(this.siegeLevel / 3)}` : tpl.name,
      x,
      y,
      vx: Math.cos(initialAngle) * tpl.speed,
      vy: Math.sin(initialAngle) * tpl.speed,
      headingAngle: initialAngle,
      radius: tpl.radius,
      hp: Math.round(tpl.hp * lvScale),
      maxHp: Math.round(tpl.hp * lvScale),
      shield: Math.round(tpl.shield * lvScale),
      maxShield: Math.round(tpl.shield * lvScale),
      speed: tpl.speed,
      damage: Math.round(tpl.damage * (1 + (this.siegeLevel - 1) * 0.14)),
      attackRate: tpl.attackRate,
      attackCd: 0.2,
      rangePx: tpl.range,
      goldValue: Math.round(tpl.gold * (1 + (this.progress.metaUpgrades?.goldIncome || 0) * 0.08)),
      isBoss: kind === 'boss',
      color: tpl.color,
      accent: tpl.accent,
      hitFlash: 0,
      stunTimer: 0,
      slowTimer: 0,
      burnTimer: 0,
      vulnTimer: 0,
      jumpCd: 4.4,
      summonCd: 7.8,
      wallMult: tpl.wallMult,
    });
  }

  // ============================================================================
  // SIMULATION TICK
  // ============================================================================

  private update(dt: number, realDt: number) {
    this.elapsedSec += dt;
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - realDt);
    if (this.heroTapMarkerTimer > 0) {
      this.heroTapMarkerTimer = Math.max(0, this.heroTapMarkerTimer - dt);
    }
    if (this.overdriveActiveTimer > 0) {
      this.overdriveActiveTimer = Math.max(0, this.overdriveActiveTimer - dt);
    }
    if (this.ccPhoenixShieldTimer > 0) {
      this.ccPhoenixShieldTimer = Math.max(0, this.ccPhoenixShieldTimer - dt);
    }
    // Нано-протокол «Самовосстановление периметра» + мастерство Нано-инкубатора: пассивный ремонт стен и турелей каждые 5с
    const basePerimeterRepairPct =
      getTechProtocolBonuses(this.progress.techProtocols).perimeterRepairPctPer5s +
      this.masteryBonuses.baseWallRegenPctPer5s;
    const perimeterRepairPct =
      basePerimeterRepairPct * this.masteryBonuses.baseRepairEfficiencyMult;
    if (perimeterRepairPct > 0) {
      this.perimeterRepairTimer += dt;
      if (this.perimeterRepairTimer >= 5) {
        this.perimeterRepairTimer -= 5;
        let repairedCount = 0;
        for (const st of this.structures) {
          if (!st.alive || st.isTrap || (!st.isWall && !st.isDefense)) continue;
          if (st.hp < st.maxHp) {
            const heal = Math.max(1, Math.round(st.maxHp * perimeterRepairPct));
            st.hp = Math.min(st.maxHp, st.hp + heal);
            repairedCount += 1;
            if (repairedCount <= 4) {
              this.spawnSparks(st.cx, st.cy, '#34D399', 3, 28);
            }
          }
        }
        if (repairedCount > 0) {
          const cc = this.structures.find((s) => s.defId === 'command_center');
          if (cc) {
            this.notes.push({
              x: cc.cx,
              y: cc.cy - 28,
              text: `🧬 РЕМОНТ ПЕРИМЕТРА (+${Number((perimeterRepairPct * 100).toFixed(1))}%)`,
              color: '#34D399',
              size: 9.5,
              timer: 0,
              duration: 1.15,
            });
          }
        }
      }
    }

    // Skill cooldowns
    for (const sk of this.skills) {
      if (sk.cooldown > 0) sk.cooldown = Math.max(0, sk.cooldown - dt);
    }

    // Auto-activate overdrive if toggled on and charge hit 100%
    if (this.overdriveAuto && this.overdriveCharge >= 100 && this.overdriveActiveTimer <= 0) {
      this.activateOverdrive();
    }

    // Wave lifecycle: pre-wave 3s telegraph -> directional breach spawning
    if (this.waveIndex === 0) {
      this.waveBreakTimer -= dt;
      if (this.waveBreakTimer <= 0) {
        this.prepareNextWave();
      }
    } else if (this.waveTelegraphActive) {
      this.waveTelegraphTimer -= dt;
      if (this.waveTelegraphTimer <= 0) {
        this.waveTelegraphActive = false;
        this.waveTelegraphTimer = 0;
        this.wavePathFadeTimer = 3.2; // keep faint path hint briefly as vanguard pours in
      }
    } else if (this.waveQueue.length > 0) {
      if (this.wavePathFadeTimer > 0) {
        this.wavePathFadeTimer = Math.max(0, this.wavePathFadeTimer - dt);
      }
      this.waveSpawnTimer -= dt;
      if (this.waveSpawnTimer <= 0) {
        const next = this.waveQueue.shift()!;
        this.spawnEnemyFromBreach(next.kind, next.breachIdx);
        this.waveSpawnTimer = Math.max(0.32, 0.92 - this.siegeLevel * 0.03);
      }
    } else if (this.enemies.length === 0) {
      if (this.waveIndex >= this.totalWaves) {
        this.finishDefense(true);
        return;
      }
      this.waveBreakTimer -= dt;
      if (this.waveBreakTimer <= 0) {
        this.waveBreakTimer = 1.6;
        this.prepareNextWave();
      }
    }

    if (this.flowDirty) this.computeFlowField();

    // Update structures & turrets
    this.updateStructures(dt);

    // Update Citadel Defense Heroes
    this.updateDefenseHeroes(dt);

    // Update Hero Sentinel Drone
    this.updateHeroDrone(dt);

    // Update Enemies
    this.updateEnemies(dt);

    // Update Projectiles
    this.updateProjectiles(dt);

    // Emit light dark smoke above damaged buildings (capped at MAX_SMOKES ring buffer)
    this.smokeEmitCd -= dt;
    if (this.smokeEmitCd <= 0) {
      this.smokeEmitCd = 0.28;
      for (const st of this.structures) {
        if (!st.alive || st.isTrap || st.hp >= st.maxHp * 0.88) continue;
        const dmgRatio = 1 - st.hp / st.maxHp;
        if (Math.random() < 0.25 + dmgRatio * 0.45) {
          this.pushSmoke({
            x: st.cx + (Math.random() - 0.5) * Math.min(18, st.w * BD_CELL * 0.45),
            y: st.cy - Math.min(10, st.h * BD_CELL * 0.22),
            vx: (Math.random() - 0.35) * 8,
            vy: -(11 + Math.random() * 10),
            radius: 3.4 + dmgRatio * 3.6 + Math.random() * 2.2,
            alpha: 0.28 + dmgRatio * 0.26,
            timer: 0,
            duration: 1.15 + Math.random() * 0.65,
          });
        }
      }
    }

    // Update Effects, Sparks, Smoke & Floating Notes using O(1) swap-and-pop
    for (let i = this.effects.length - 1; i >= 0; i--) {
      this.effects[i].timer += dt;
      if (this.effects[i].timer >= this.effects[i].duration) {
        const last = this.effects.length - 1;
        if (i !== last) this.effects[i] = this.effects[last];
        this.effects.pop();
      }
    }
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.timer += dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vx *= 0.9;
      sp.vy *= 0.9;
      if (sp.timer >= sp.duration) {
        const last = this.sparks.length - 1;
        if (i !== last) this.sparks[i] = this.sparks[last];
        this.sparks.pop();
      }
    }
    for (let i = this.smokes.length - 1; i >= 0; i--) {
      const sm = this.smokes[i];
      sm.timer += dt;
      sm.x += sm.vx * dt;
      sm.y += sm.vy * dt;
      sm.radius += 4.2 * dt;
      if (sm.timer >= sm.duration) {
        const last = this.smokes.length - 1;
        if (i !== last) this.smokes[i] = this.smokes[last];
        this.smokes.pop();
      }
    }
    for (let i = this.notes.length - 1; i >= 0; i--) {
      this.notes[i].timer += dt;
      this.notes[i].y -= 18 * dt;
      if (this.notes[i].timer >= this.notes[i].duration) {
        const last = this.notes.length - 1;
        if (i !== last) this.notes[i] = this.notes[last];
        this.notes.pop();
      }
    }

    // Clear dead focused enemy
    if (this.focusedEnemyId !== null && !this.enemies.some((e) => e.id === this.focusedEnemyId)) {
      this.focusedEnemyId = null;
    }

    // Check Command Center survival
    const cc = this.structures.find((s) => s.defId === 'command_center');
    if (!cc || !cc.alive) {
      this.finishDefense(false);
      return;
    }

    this.hudThrottle += realDt;
    if (this.hudThrottle >= 0.14) {
      this.hudThrottle = 0;
      this.emitHud();
    }
  }

  private findTurretTarget(st: RuntimeStructure): RuntimeEnemy | null {
    // 1. Focus Fire priority: squared-distance check (zero Math.sqrt!)
    if (this.focusedEnemyId !== null) {
      const focused = this.enemies.find((e) => e.id === this.focusedEnemyId);
      if (focused) {
        const dx = focused.x - st.cx;
        const dy = focused.y - st.cy;
        const maxR = st.rangePx + focused.radius;
        if (dx * dx + dy * dy <= maxR * maxR) {
          return focused;
        }
      }
    }

    // 2. Apply configured turret fire priority ('nearest' | 'strongest' | 'fastest') using squared distance
    let target: RuntimeEnemy | null = null;
    let bestScore = -Infinity;
    for (const e of this.enemies) {
      const dx = e.x - st.cx;
      const dy = e.y - st.cy;
      const dSq = dx * dx + dy * dy;
      const maxR = st.rangePx + e.radius;
      if (dSq > maxR * maxR) continue;
      let score = -dSq;
      if (st.priority === 'strongest') {
        score = e.hp + e.shield * 1.15 - dSq * 0.0001;
      } else if (st.priority === 'fastest') {
        score = e.speed * 10 - dSq * 0.0001;
      }
      if (score > bestScore) {
        bestScore = score;
        target = e;
      }
    }
    return target;
  }

  private updateStructures(dt: number) {
    // Overdrive boosts ALL turret firing speed by +60% for 6 seconds!
    const rateMult = this.overdriveActiveTimer > 0 ? 1.6 : 1.0;

    for (const st of this.structures) {
      if (!st.alive) continue;
      if (st.hitFlash > 0) st.hitFlash = Math.max(0, st.hitFlash - dt);
      if (st.muzzleFlash > 0) st.muzzleFlash = Math.max(0, st.muzzleFlash - dt);

      // Dome generator passive shield recharge (squared distance)
      if (st.defId === 'dome_generator') {
        const domeRadius = (st.specId === 'b' ? 3.3 : 2.6) * BD_CELL;
        const domeRadiusSq = domeRadius * domeRadius;
        const domeRegenMult = 1 + (this.masteryBonuses.turrets.dome_generator?.shieldRegenBonus || 0);
        for (const other of this.structures) {
          if (!other.alive || other.isTrap || other.maxShieldHp <= 0) continue;
          const dx = other.cx - st.cx;
          const dy = other.cy - st.cy;
          if (dx * dx + dy * dy <= domeRadiusSq) {
            other.shieldHp = Math.min(other.maxShieldHp, other.shieldHp + 11 * domeRegenMult * dt);
          }
        }
      }

      // Traps (EMP mine & Cryo trap)
      if (st.isTrap && !st.trapTriggered) {
        if (st.trapRearmTimer > 0) {
          st.trapRearmTimer = Math.max(0, st.trapRearmTimer - dt);
          continue;
        }
        const triggerEnemy = this.enemies.find((e) => Math.hypot(e.x - st.cx, e.y - st.cy) <= 18);
        if (triggerEnemy) {
          const trapProtocolMult = getTechProtocolBonuses(
            this.progress.techProtocols
          ).consumableAndTrapMult;
          const nanoFieldMult = this.activeBoosters.includes('nano_field') ? 1.3 : 1.0;
          const radius = st.defId === 'emp_mine' ? 62 : 70;
          const baseTrapDmg = st.defId === 'emp_mine' ? 75 + st.level * 30 : 34 + st.level * 14;
          const trapDmg = Math.round(
            baseTrapDmg *
              trapProtocolMult *
              nanoFieldMult *
              this.masteryBonuses.baseConsumablePowerMult
          );
          for (const e of [...this.enemies]) {
            if (Math.hypot(e.x - st.cx, e.y - st.cy) <= radius) {
              if (st.defId === 'emp_mine') {
                e.stunTimer = Math.max(e.stunTimer, e.isBoss ? 1.1 : 2.8);
                e.shield = 0;
              } else {
                e.slowTimer = Math.max(e.slowTimer, 5.2);
              }
              this.damageEnemy(e, trapDmg, true, st.defId === 'emp_mine' ? '#FACC15' : '#60A5FA');
            }
          }
          st.trapCharges = Math.max(0, st.trapCharges - 1);
          if (st.trapCharges > 0) {
            st.trapRearmTimer = 1.6;
            this.notes.push({
              x: st.cx,
              y: st.cy - 14,
              text: `🧬 2-Й ЗАРЯД ГОТОВ!`,
              color: '#34D399',
              size: 9.5,
              timer: 0,
              duration: 1.05,
            });
          } else {
            st.trapTriggered = true;
          }
          this.effects.push({
            kind: 'ring',
            x: st.cx,
            y: st.cy,
            radius,
            color: st.defId === 'emp_mine' ? '#F59E0B' : '#60A5FA',
            timer: 0,
            duration: 0.45,
          });
          soundEngine.empBlast();
        }
        continue;
      }

      if (!st.isDefense || st.damage <= 0 || st.fireRate <= 0) continue;

      const target = this.findTurretTarget(st);

      // Smoothly rotate barrel toward active target even between shots
      if (target) {
        const desiredAngle = Math.atan2(target.y - st.cy, target.x - st.cx);
        st.aimAngle = lerpAngle(st.aimAngle, desiredAngle, dt * 16);
      }

      let novaHasteMult = 1.0;
      for (const h of this.defenseHeroes) {
        if (!h.deployed || !h.alive || h.kind !== 'nova') continue;
        if (Math.hypot(h.x - st.cx, h.y - st.cy) > 72) continue;
        if (h.level >= 6) {
          novaHasteMult = Math.max(novaHasteMult, 1.18);
        }
      }

      // Overclock Tower aura (+15% fire rate within 4 cells, +28% with Spec B, +1.5%/lv)
      let overclockAuraMult = 1.0;
      const ocMastery = this.masteryBonuses.turrets.overclock_tower;
      for (const oc of this.structures) {
        if (!oc.alive || oc.defId !== 'overclock_tower') continue;
        const auraR =
          ((oc.specId === 'a' ? 5.2 : 4.0) + (ocMastery?.auraRadiusBonusCells || 0)) * BD_CELL;
        if (Math.hypot(oc.cx - st.cx, oc.cy - st.cy) <= auraR) {
          const bonus =
            ((oc.specId === 'b' ? 0.28 : 0.15) + (oc.level - 1) * 0.015) *
            (1 + (ocMastery?.auraEfficiencyBonus || 0));
          overclockAuraMult = Math.max(overclockAuraMult, 1 + bonus);
        }
      }

      st.fireCd -= dt * rateMult * novaHasteMult * overclockAuraMult;
      if (st.fireCd > 0) continue;
      if (!target) {
        st.laserLockTargetId = null;
        st.laserRampTime = 0;
        continue;
      }

      const muzzleDist = Math.min(st.w, st.h) * BD_CELL * 0.44;
      const mx = st.cx + Math.cos(st.aimAngle) * muzzleDist;
      const my = st.cy + Math.sin(st.aimAngle) * muzzleDist;
      st.muzzleFlash = 0.14;
      st.fireCd = 1 / st.fireRate;

      const critChance = Math.min(
        0.75,
        (this.overdriveActiveTimer > 0 ? 0.24 : 0.11) +
          (this.progress.metaUpgrades?.attack || 0) * 0.012 +
          this.masteryBonuses.baseAllTurretCritChance
      );
      const isCrit = Math.random() < critChance;
      const critMult = isCrit ? 1.65 : 1.0;

      if (st.defId === 'laser_tower' || st.defId === 'inferno_emitter') {
        const isInferno = st.defId === 'inferno_emitter';
        if (st.laserLockTargetId === target.id) {
          st.laserRampTime = Math.min(4.5, st.laserRampTime + 1 / st.fireRate);
        } else {
          st.laserLockTargetId = target.id;
          st.laserRampTime = 0;
        }
        const beamMastery = this.masteryBonuses.turrets[st.defId];
        const rampRate =
          (isInferno
            ? st.specId === 'a'
              ? 0.72
              : 0.55
            : st.specId === 'a'
              ? 0.52
              : 0.3) *
          (1 + (beamMastery?.rampSpeedBonus || 0));
        const rampMult = 1 + st.laserRampTime * rampRate;
        const dmg = Math.round(st.damage * rampMult * critMult);
        this.damageEnemy(target, dmg, isCrit, isInferno ? '#FB923C' : '#38BDF8');
        if (isInferno) {
          target.burnTimer = Math.max(target.burnTimer, 2.2);
        }

        const beamThick = isInferno
          ? Math.min(5.4, 2.4 + st.laserRampTime * 0.65)
          : isCrit
            ? 3.2
            : 2.3;
        this.effects.push({
          kind: 'beam',
          x: mx,
          y: my,
          x2: target.x,
          y2: target.y,
          radius: beamThick,
          color: isInferno
            ? '#F97316'
            : this.overdriveActiveTimer > 0
              ? '#FACC15'
              : '#22D3EE',
          coreColor: isInferno ? '#FEF08A' : '#F0F9FF',
          timer: 0,
          duration: isInferno ? 0.16 : 0.17,
        });

        // Spec B prism beam chains to secondary enemy
        if (!isInferno && st.specId === 'b') {
          const second = this.enemies.find(
            (e) => e.id !== target.id && Math.hypot(e.x - target.x, e.y - target.y) <= 78
          );
          if (second) {
            this.damageEnemy(second, Math.round(dmg * 0.58), false, '#38BDF8');
            this.effects.push({
              kind: 'beam',
              x: target.x,
              y: target.y,
              x2: second.x,
              y2: second.y,
              radius: 1.7,
              color: '#38BDF8',
              coreColor: '#E0F2FE',
              timer: 0,
              duration: 0.15,
            });
          }
        }
      } else if (st.defId === 'rail_tower') {
        const dx = target.x - mx;
        const dy = target.y - my;
        const dist = Math.hypot(dx, dy) || 1;
        const ux = dx / dist;
        const uy = dy / dist;
        const lineLen = st.rangePx + 24;
        const ex = mx + ux * lineLen;
        const ey = my + uy * lineLen;

        const railExtraPierce = this.masteryBonuses.turrets.rail_tower?.extraPierceTargets || 0;
        const maxPierce = (st.specId === 'a' ? 5 : 3) + railExtraPierce;
        let pierced = 0;
        const lineHits = [...this.enemies]
          .filter((e) => {
            const px = e.x - mx;
            const py = e.y - my;
            const proj = px * ux + py * uy;
            if (proj < -12 || proj > lineLen) return false;
            const perp = Math.abs(px * -uy + py * ux);
            return perp <= e.radius + 14;
          })
          .sort(
            (a, b) =>
              Math.hypot(a.x - mx, a.y - my) - Math.hypot(b.x - mx, b.y - my)
          );

        for (const hit of lineHits) {
          if (pierced >= maxPierce) break;
          const bossOrShield = hit.isBoss || hit.kind === 'juggernaut' || hit.shield > 0;
          const bonusMult = bossOrShield ? (st.specId === 'b' ? 1.55 : 1.35) : 1.0;
          const dmg = Math.round(st.damage * critMult * bonusMult * (pierced === 0 ? 1 : 0.78));
          this.damageEnemy(hit, dmg, isCrit || pierced === 0, '#60A5FA');
          pierced += 1;
        }

        this.effects.push({
          kind: 'beam',
          x: mx,
          y: my,
          x2: ex,
          y2: ey,
          radius: isCrit ? 4.0 : 3.1,
          color: '#3B82F6',
          coreColor: '#EFF6FF',
          timer: 0,
          duration: 0.2,
        });
      } else if (st.defId === 'tesla_coil') {
        const teslaExtraChain = this.masteryBonuses.turrets.tesla_coil?.extraChainTargets || 0;
        const maxChain = (st.specId === 'a' ? 6 : 4) + teslaExtraChain;
        const visited = new Set<number>([target.id]);
        const chainNodes: RuntimeEnemy[] = [target];
        let curr = target;
        while (chainNodes.length < maxChain) {
          let nextNode: RuntimeEnemy | null = null;
          let bestD = 76;
          for (const e of this.enemies) {
            if (visited.has(e.id)) continue;
            const d = Math.hypot(e.x - curr.x, e.y - curr.y);
            if (d <= bestD) {
              bestD = d;
              nextNode = e;
            }
          }
          if (!nextNode) break;
          visited.add(nextNode.id);
          chainNodes.push(nextNode);
          curr = nextNode;
        }

        let prevX = st.cx;
        let prevY = st.cy;
        chainNodes.forEach((node, idx) => {
          const decay = Math.pow(0.84, idx);
          const shieldBonus = node.shield > 0 ? 1.4 : 1.0;
          const dmg = Math.round(st.damage * critMult * decay * shieldBonus);
          this.damageEnemy(node, dmg, idx === 0 && isCrit, '#22D3EE');
          this.effects.push({
            kind: 'beam',
            x: prevX,
            y: prevY,
            x2: node.x,
            y2: node.y,
            radius: Math.max(1.4, 2.6 - idx * 0.25),
            color: '#22D3EE',
            coreColor: '#ECFEFF',
            timer: 0,
            duration: 0.16,
          });
          prevX = node.x;
          prevY = node.y;
        });
      } else if (st.defId === 'cryo_tower') {
        const cryoR = st.rangePx;
        const cryoMastery = this.masteryBonuses.turrets.cryo_tower;
        const baseSlowFactor = st.specId === 'b' ? 0.55 : 0.45;
        const slowFactor = Math.max(0.22, baseSlowFactor - (cryoMastery?.slowPowerBonus || 0));
        const slowDur = 2.6 * (1 + (cryoMastery?.slowDurationBonus || 0));
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - st.cx, e.y - st.cy) <= cryoR + e.radius) {
            e.slowTimer = Math.max(e.slowTimer, slowDur);
            e.slowFactor = Math.min(e.slowFactor ?? 1, slowFactor);
            this.damageEnemy(e, Math.round(st.damage * critMult), false, '#7DD3FC');
          }
        }
        this.effects.push({
          kind: 'ring',
          x: st.cx,
          y: st.cy,
          radius: cryoR,
          color: '#38BDF8',
          timer: 0,
          duration: 0.36,
        });
      } else if (st.defId === 'flame_bunker') {
        const coneRange = st.rangePx + 14;
        const halfCone = 0.58; // ~66 degree cone
        for (const e of [...this.enemies]) {
          const ex = e.x - st.cx;
          const ey = e.y - st.cy;
          const dist = Math.hypot(ex, ey);
          if (dist > coneRange + e.radius) continue;
          const angDiff = Math.abs(Math.atan2(Math.sin(Math.atan2(ey, ex) - st.aimAngle), Math.cos(Math.atan2(ey, ex) - st.aimAngle)));
          if (angDiff <= halfCone || dist <= 26) {
            e.burnTimer = Math.max(e.burnTimer, st.specId === 'a' ? 3.5 : 2.5);
            if (st.specId === 'b') {
              e.slowTimer = Math.max(e.slowTimer, 1.5);
              e.slowFactor = Math.min(e.slowFactor ?? 1, 0.72);
            }
            this.damageEnemy(e, Math.round(st.damage * critMult), false, '#FB923C');
          }
        }
        this.effects.push({
          kind: 'tracer',
          x: mx,
          y: my,
          x2: mx + Math.cos(st.aimAngle) * Math.min(coneRange * 0.72, 54),
          y2: my + Math.sin(st.aimAngle) * Math.min(coneRange * 0.72, 54),
          radius: 5.5,
          color: '#FB923C',
          coreColor: '#FEF08A',
          timer: 0,
          duration: 0.14,
        });
      } else {
        const isMortar = st.defId === 'mortar_battery';
        const speed = isMortar ? 185 : 320;
        const dx = target.x - mx;
        const dy = target.y - my;
        const dist = Math.hypot(dx, dy) || 1;
        const boltColor = isMortar
          ? '#FB923C'
          : this.overdriveActiveTimer > 0
            ? '#FACC15'
            : '#FB7185';

        // Crisp glowing tracer flash from muzzle toward target
        if (!isMortar) {
          this.effects.push({
            kind: 'tracer',
            x: mx,
            y: my,
            x2: mx + (dx / dist) * Math.min(dist, 56),
            y2: my + (dy / dist) * Math.min(dist, 56),
            radius: isCrit ? 2.1 : 1.4,
            color: boltColor,
            coreColor: '#FFFBEB',
            timer: 0,
            duration: 0.09,
          });
        }

        this.projectiles.push({
          x: mx,
          y: my,
          prevX: mx,
          prevY: my,
          vx: (dx / dist) * speed,
          vy: (dy / dist) * speed,
          damage: Math.round(st.damage * critMult),
          color: boltColor,
          coreColor: '#FEF9C3',
          radius: isMortar ? 4.2 : isCrit ? 3.0 : 2.3,
          splash: st.splashRadius,
          isCrit,
          fromEnemy: false,
          targetEnemyId: target.id,
          life: 1.8,
        });
      }
    }
  }

  private updateHeroDrone(dt: number) {
    const dx = this.heroTargetX - this.heroX;
    const dy = this.heroTargetY - this.heroY;
    const dist = Math.hypot(dx, dy);
    if (dist > 3) {
      const move = Math.min(dist, 128 * dt);
      this.heroX += (dx / dist) * move;
      this.heroY += (dy / dist) * move;
      this.heroAngle = lerpAngle(this.heroAngle, Math.atan2(dy, dx), dt * 10);
    }

    // Focus Fire priority for hero guardian drone!
    let target: RuntimeEnemy | null = null;
    if (this.focusedEnemyId !== null) {
      const focused = this.enemies.find((e) => e.id === this.focusedEnemyId);
      if (focused && Math.hypot(focused.x - this.heroX, focused.y - this.heroY) <= 175) {
        target = focused;
      }
    }
    if (!target) {
      let bestDist = 148;
      for (const e of this.enemies) {
        const d = Math.hypot(e.x - this.heroX, e.y - this.heroY);
        if (d < bestDist) {
          bestDist = d;
          target = e;
        }
      }
    }

    if (target) {
      this.heroAngle = lerpAngle(
        this.heroAngle,
        Math.atan2(target.y - this.heroY, target.x - this.heroX),
        dt * 14
      );
    }

    const garrisonSpeedMult = getGarrisonBonuses(this.progress.garrison).defenseAttackSpeedMult;
    const rateMult = (this.overdriveActiveTimer > 0 ? 1.6 : 1.0) * garrisonSpeedMult;
    this.heroFireCd -= dt * rateMult;
    if (this.heroFireCd <= 0 && target) {
      this.heroFireCd = 0.24;
      const distT = Math.hypot(target.x - this.heroX, target.y - this.heroY) || 1;
      const isCrit = Math.random() < (this.overdriveActiveTimer > 0 ? 0.28 : 0.14);
      const dmg = Math.round(this.heroDamage * (isCrit ? 1.65 : 1.0));
      const color = this.overdriveActiveTimer > 0 ? '#FACC15' : '#2DD4BF';

      this.effects.push({
        kind: 'tracer',
        x: this.heroX,
        y: this.heroY,
        x2: this.heroX + ((target.x - this.heroX) / distT) * Math.min(distT, 44),
        y2: this.heroY + ((target.y - this.heroY) / distT) * Math.min(distT, 44),
        radius: 1.5,
        color,
        coreColor: '#F0FDFA',
        timer: 0,
        duration: 0.08,
      });

      this.projectiles.push({
        x: this.heroX,
        y: this.heroY,
        prevX: this.heroX,
        prevY: this.heroY,
        vx: ((target.x - this.heroX) / distT) * 340,
        vy: ((target.y - this.heroY) / distT) * 340,
        damage: dmg,
        color,
        coreColor: '#CCFBF1',
        radius: isCrit ? 3.0 : 2.3,
        splash: 0,
        isCrit,
        fromEnemy: false,
        targetEnemyId: target.id,
        life: 1.3,
      });
    }
  }

  private damageDefenseHero(
    hero: RuntimeDefenseHero,
    amount: number,
    attacker?: RuntimeEnemy
  ) {
    if (!hero.deployed || !hero.alive || hero.dead) return;
    hero.hitFlash = 0.14;

    // Titan's «Энергощит и Таунт» reduces incoming damage by 60% for 4 seconds!
    const effectiveAmount = hero.damageReductionTimer > 0 ? amount * 0.4 : amount;
    let rem = effectiveAmount;
    if (hero.shieldHp > 0) {
      const absorbed = Math.min(hero.shieldHp, rem);
      hero.shieldHp -= absorbed;
      rem -= absorbed;
    }
    hero.hp -= rem;
    this.spawnSparks(
      hero.x,
      hero.y,
      hero.shieldHp > 0 || hero.damageReductionTimer > 0 ? '#38BDF8' : '#FB7185',
      4,
      56
    );

    // Titan Lv.6 Perk: «Шипастый щит» — reflects 20% incoming damage back to attacker
    if (hero.kind === 'titan' && hero.level >= 6 && attacker && attacker.hp > 0) {
      const reflectDmg = Math.max(4, Math.round(amount * 0.2));
      this.damageEnemy(attacker, reflectDmg, false, '#F59E0B', true);
    }

    if (hero.hp <= 0) {
      hero.hp = 0;
      hero.alive = false;
      hero.dead = true;
      const reviveMult =
        getTechProtocolBonuses(this.progress.techProtocols).heroReviveTimeMult *
        Math.max(0.5, 1 - this.masteryBonuses.heroes[hero.kind].reviveTimeReduction);
      hero.reviveTimer = Number((24 * reviveMult).toFixed(1));
      hero.hasMoveOrder = false;
      hero.focusedEnemyId = null;
      hero.skillTimer = 0;
      hero.damageReductionTimer = 0;
      hero.tauntActiveTimer = 0;
      hero.rocketSalvoLeft = 0;
      if (this.selectedHeroUid === hero.uid) {
        this.selectedHeroUid = null;
      }
      this.effects.push({
        kind: 'evac_beam',
        x: hero.x,
        y: hero.y,
        radius: 22,
        color: '#F43F5E',
        coreColor: '#FFE4E6',
        timer: 0,
        duration: 0.72,
      });
      this.effects.push({
        kind: 'ring',
        x: hero.x,
        y: hero.y,
        radius: 34,
        color: '#FB7185',
        timer: 0,
        duration: 0.55,
      });
      this.spawnSparks(hero.x, hero.y, '#FDA4AF', 14, 92);
      this.notes.push({
        x: hero.x,
        y: hero.y - 16,
        text: `${hero.name.toUpperCase()} — РЕАНИМАЦИЯ ${Math.ceil(hero.reviveTimer)}С`,
        color: '#FDA4AF',
        size: 10.5,
        timer: 0,
        duration: 1.5,
      });
      soundEngine.empBlast();
      this.emitHud();
    }
  }

  private getActiveHeroSynergies(): {
    titanValkyrie: boolean;
    titanNova: boolean;
    valkyrieNova: boolean;
    pairs: Array<{
      id: 'titan_valkyrie' | 'titan_nova' | 'valkyrie_nova';
      title: string;
      effect: string;
      accent: string;
      a: RuntimeDefenseHero;
      b: RuntimeDefenseHero;
      colorA: string;
      colorB: string;
    }>;
  } {
    const SYN_R = 3.5 * BD_CELL; // 84px
    const SYN_R_SQ = SYN_R * SYN_R;
    const titan = this.defenseHeroes.find((h) => h.deployed && h.alive && h.kind === 'titan');
    const valk = this.defenseHeroes.find((h) => h.deployed && h.alive && h.kind === 'valkyrie');
    const nova = this.defenseHeroes.find((h) => h.deployed && h.alive && h.kind === 'nova');

    const distSq = (a: RuntimeDefenseHero, b: RuntimeDefenseHero) => {
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      return dx * dx + dy * dy;
    };

    const titanValkyrie = Boolean(titan && valk && distSq(titan, valk) <= SYN_R_SQ);
    const titanNova = Boolean(titan && nova && distSq(titan, nova) <= SYN_R_SQ);
    const valkyrieNova = Boolean(valk && nova && distSq(valk, nova) <= SYN_R_SQ);

    const pairs: Array<{
      id: 'titan_valkyrie' | 'titan_nova' | 'valkyrie_nova';
      title: string;
      effect: string;
      accent: string;
      a: RuntimeDefenseHero;
      b: RuntimeDefenseHero;
      colorA: string;
      colorB: string;
    }> = [];
    if (titanValkyrie && titan && valk) {
      pairs.push({
        id: 'titan_valkyrie',
        title: 'Огневой рубеж',
        effect: '+25% скоростр. Валькирии',
        accent: '#F59E0B',
        a: titan,
        b: valk,
        colorA: '#F59E0B',
        colorB: '#E879F9',
      });
    }
    if (titanNova && titan && nova) {
      pairs.push({
        id: 'titan_nova',
        title: 'Несокрушимый барьер',
        effect: '+3% щита/с Титану',
        accent: '#34D399',
        a: titan,
        b: nova,
        colorA: '#F59E0B',
        colorB: '#34D399',
      });
    }
    if (valkyrieNova && valk && nova) {
      pairs.push({
        id: 'valkyrie_nova',
        title: 'Крио-наведение',
        effect: '-30% скор. врагов',
        accent: '#E879F9',
        a: valk,
        b: nova,
        colorA: '#E879F9',
        colorB: '#34D399',
      });
    }

    return { titanValkyrie, titanNova, valkyrieNova, pairs };
  }

  private clampHeroPositionToBase(h: RuntimeDefenseHero) {
    const bounds = getUnlockedBounds(this.expansionStage);
    const minX = BD_OFFSET_X + bounds.min * BD_CELL + h.radius;
    const maxX = BD_OFFSET_X + (bounds.max + 1) * BD_CELL - h.radius;
    h.x = Math.max(minX, Math.min(maxX, h.x));
    h.y = Math.max(minX, Math.min(maxX, h.y));
  }

  private updateDefenseHeroes(dt: number) {
    const rateMult = this.overdriveActiveTimer > 0 ? 1.45 : 1.0;
    const syn = this.getActiveHeroSynergies();

    for (const h of this.defenseHeroes) {
      if (h.dead) {
        h.activeSynergies = [];
        if (h.reviveTimer > 0) {
          h.reviveTimer = Math.max(0, h.reviveTimer - dt);
          if (h.reviveTimer <= 0) {
            h.dead = false;
            h.alive = true;
            h.deployed = true;
            h.hp = h.maxHp;
            h.shieldHp = h.maxShieldHp > 0 ? Math.round(h.maxShieldHp * 0.5) : 0;
            h.x = h.postX;
            h.y = h.postY;
            h.targetX = h.postX;
            h.targetY = h.postY;
            h.hasMoveOrder = false;
            h.deployAnimTimer = 0.55;
            this.effects.push({
              kind: 'ring',
              x: h.x,
              y: h.y,
              radius: 36,
              color: '#10B981',
              timer: 0,
              duration: 0.55,
            });
            this.spawnSparks(h.x, h.y, '#34D399', 14, 78);
            this.notes.push({
              x: h.x,
              y: h.y - 18,
              text: `🧬 ${h.name.toUpperCase()} В СТРОЮ!`,
              color: '#34D399',
              size: 10.5,
              timer: 0,
              duration: 1.4,
            });
            soundEngine.upgradePick();
          }
        }
        continue;
      }
      if (!h.deployed || !h.alive) {
        h.activeSynergies = [];
        continue;
      }

      if (h.hitFlash > 0) h.hitFlash = Math.max(0, h.hitFlash - dt);
      if (h.muzzleFlash > 0) h.muzzleFlash = Math.max(0, h.muzzleFlash - dt);
      if (h.moveMarkerTimer > 0) h.moveMarkerTimer = Math.max(0, h.moveMarkerTimer - dt);
      if (h.deployAnimTimer > 0) h.deployAnimTimer = Math.max(0, h.deployAnimTimer - dt);
      if (h.skillCooldown > 0) h.skillCooldown = Math.max(0, h.skillCooldown - dt);
      if (h.skillTimer > 0) h.skillTimer = Math.max(0, h.skillTimer - dt);
      if (h.damageReductionTimer > 0) {
        h.damageReductionTimer = Math.max(0, h.damageReductionTimer - dt);
      }
      if (h.tauntActiveTimer > 0) {
        h.tauntActiveTimer = Math.max(0, h.tauntActiveTimer - dt);
      }

      const mySyns: string[] = [];
      if (h.kind === 'titan') {
        if (syn.titanValkyrie) mySyns.push('Огневой рубеж');
        if (syn.titanNova) mySyns.push('Несокрушимый барьер');
      } else if (h.kind === 'valkyrie') {
        if (syn.titanValkyrie) mySyns.push('Огневой рубеж');
        if (syn.valkyrieNova) mySyns.push('Крио-наведение');
      } else {
        if (syn.titanNova) mySyns.push('Несокрушимый барьер');
        if (syn.valkyrieNova) mySyns.push('Крио-наведение');
      }
      h.activeSynergies = mySyns;

      if (h.focusedEnemyId !== null && !this.enemies.some((e) => e.id === h.focusedEnemyId)) {
        h.focusedEnemyId = null;
      }

      // Synergy: Titan + Nova => Titan regens +3% maxHP/s energy shield
      if (h.kind === 'titan' && syn.titanNova) {
        const cap = Math.max(h.maxShieldHp, Math.round(h.maxHp * 0.55));
        h.maxShieldHp = cap;
        if (h.shieldHp < cap) {
          h.shieldHp = Math.min(cap, h.shieldHp + h.maxHp * 0.03 * dt);
        }
      }

      // Nova Lv.10 Perk: restores +2% maxHP/s energy shield to nearby deployed allies
      if (h.kind === 'nova' && h.level >= 10) {
        for (const ally of this.defenseHeroes) {
          if (!ally.deployed || !ally.alive || ally.uid === h.uid) continue;
          if (Math.hypot(ally.x - h.x, ally.y - h.y) <= 72) {
            const allyCap = Math.max(ally.maxShieldHp, Math.round(ally.maxHp * 0.45));
            ally.maxShieldHp = allyCap;
            if (ally.shieldHp < allyCap) {
              ally.shieldHp = Math.min(allyCap, ally.shieldHp + ally.maxHp * 0.019 * dt);
            }
          }
        }
      }

      // Valkyrie: active «Ракетный залп» staggered homing micro-missile launches
      if (h.kind === 'valkyrie' && h.rocketSalvoLeft > 0) {
        h.rocketSalvoCd -= dt;
        if (h.rocketSalvoCd <= 0) {
          h.rocketSalvoCd = 0.1;
          h.rocketSalvoLeft -= 1;
          // Pick nearest cluster enemy (spread across nearby enemies in the cluster)
          const sortedEnemies = [...this.enemies].sort(
            (a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y)
          );
          const pick = sortedEnemies[h.rocketSalvoLeft % Math.max(1, Math.min(4, sortedEnemies.length))];
          if (pick) {
            const baseAng = Math.atan2(pick.y - h.y, pick.x - h.x);
            const fanOffset = ((h.rocketSalvoLeft % 2 === 0 ? 1 : -1) * (0.32 + (h.rocketSalvoLeft % 3) * 0.14));
            const launchAng = baseAng + fanOffset;
            const speed = 290;
            h.angle = lerpAngle(h.angle, baseAng, 0.5);
            h.muzzleFlash = 0.12;
            const valkSkillMult = 1 + this.masteryBonuses.heroes.valkyrie.skillPowerBonus;
            const rocketDmg = Math.round(
              h.damage * 0.92 * (h.specId === 'a' ? 1.2 : 1.0) * valkSkillMult
            );
            this.projectiles.push({
              x: h.x,
              y: h.y,
              prevX: h.x,
              prevY: h.y,
              vx: Math.cos(launchAng) * speed,
              vy: Math.sin(launchAng) * speed,
              damage: rocketDmg,
              color: '#F472B6',
              coreColor: '#FEF08A',
              radius: 3.3,
              splash: 26,
              isCrit: true,
              fromEnemy: false,
              targetEnemyId: pick.id,
              homing: true,
              homingSpeed: 315,
              life: 2.2,
            });
            this.spawnSparks(h.x, h.y, '#F0ABFC', 3, 55);
          }
        }
      }

      // Tactical Movement: Heroes strictly follow player's manual position/retreat orders
      // and hold their chosen cover position behind walls instead of running out blindly!
      let moved = false;
      if (h.hasMoveOrder) {
        const dx = h.targetX - h.x;
        const dy = h.targetY - h.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= 3.5) {
          h.x = h.targetX;
          h.y = h.targetY;
          h.hasMoveOrder = false;
        } else {
          const step = Math.min(dist, h.moveSpeed * dt);
          h.x += (dx / dist) * step;
          h.y += (dy / dist) * step;
          h.angle = lerpAngle(h.angle, Math.atan2(dy, dx), dt * 13);
          moved = true;
        }
      } else if (h.focusedEnemyId !== null) {
        const foc = this.enemies.find((e) => e.id === h.focusedEnemyId);
        if (foc) {
          const d = Math.hypot(foc.x - h.x, foc.y - h.y);
          if (d > h.rangePx * 0.92) {
            const step = Math.min(d - h.rangePx * 0.85, h.moveSpeed * dt);
            h.x += ((foc.x - h.x) / d) * step;
            h.y += ((foc.y - h.y) / d) * step;
            h.angle = lerpAngle(h.angle, Math.atan2(foc.y - h.y, foc.x - h.x), dt * 12);
            moved = true;
          }
        }
      }

      this.clampHeroPositionToBase(h);

      // Target selection inside range
      let target: RuntimeEnemy | null = null;
      if (h.focusedEnemyId !== null) {
        const foc = this.enemies.find((e) => e.id === h.focusedEnemyId);
        if (foc && Math.hypot(foc.x - h.x, foc.y - h.y) <= h.rangePx + foc.radius + 4) {
          target = foc;
        }
      }
      if (!target) {
        let bestScore = -Infinity;
        for (const e of this.enemies) {
          const d = Math.hypot(e.x - h.x, e.y - h.y);
          if (d > h.rangePx + e.radius) continue;
          let score = -d;
          if (h.kind === 'valkyrie') {
            const eliteBonus = e.isBoss
              ? 5000
              : e.kind === 'juggernaut'
                ? 2500
                : e.kind === 'sapper'
                  ? 1600
                  : e.kind === 'phase_jumper'
                    ? 1200
                    : 0;
            score = eliteBonus + e.hp + e.shield - d * 0.15;
          }
          if (score > bestScore) {
            bestScore = score;
            target = e;
          }
        }
      }

      if (target && !moved) {
        h.angle = lerpAngle(h.angle, Math.atan2(target.y - h.y, target.x - h.x), dt * 13);
      }

      // Synergy: Titan + Valkyrie => Valkyrie +25% fire rate
      const synergyFireMult = h.kind === 'valkyrie' && syn.titanValkyrie ? 1.25 : 1.0;
      h.fireCd -= dt * rateMult * synergyFireMult;
      if (h.fireCd <= 0 && target) {
        h.fireCd = 1 / h.fireRate;
        h.muzzleFlash = 0.12;
        const dx = target.x - h.x;
        const dy = target.y - h.y;
        const dist = Math.hypot(dx, dy) || 1;

        if (h.kind === 'titan') {
          const isCrit = Math.random() < 0.14;
          const dmg = Math.round(h.damage * (isCrit ? 1.55 : 1));
          this.effects.push({
            kind: 'tracer',
            x: h.x,
            y: h.y,
            x2: target.x,
            y2: target.y,
            radius: 2.3,
            color: '#F59E0B',
            coreColor: '#FEF3C7',
            timer: 0,
            duration: 0.11,
          });
          this.damageEnemy(target, dmg, isCrit, '#F59E0B');
          if (h.level >= 10) {
            target.slowTimer = Math.max(target.slowTimer, 1.5);
            target.slowFactor = Math.min(target.slowFactor ?? 0.75, 0.75);
          }
          // Light cleave around Titan's strike
          for (const e of [...this.enemies]) {
            if (e.id !== target.id && Math.hypot(e.x - target.x, e.y - target.y) <= 22) {
              this.damageEnemy(e, Math.round(dmg * 0.45), false, '#F59E0B');
              if (h.level >= 10) {
                e.slowTimer = Math.max(e.slowTimer, 1.5);
                e.slowFactor = Math.min(e.slowFactor ?? 0.75, 0.75);
              }
            }
          }
        } else if (h.kind === 'valkyrie') {
          const lv3Crit = h.level >= 3 ? 0.12 : 0;
          const critChance = 0.24 + lv3Crit + (h.specId === 'b' ? 0.15 : 0);
          const isCrit = Math.random() < critChance;
          const bossSpecMult =
            h.specId === 'a' && (target.isBoss || target.kind === 'juggernaut') ? 1.4 : 1.0;
          const lv10BossMult =
            h.level >= 10 && (target.isBoss || target.kind === 'juggernaut') ? 1.25 : 1.0;
          const dmg = Math.round(h.damage * bossSpecMult * lv10BossMult * (isCrit ? 1.75 : 1.0));
          this.effects.push({
            kind: 'tracer',
            x: h.x,
            y: h.y,
            x2: h.x + (dx / dist) * Math.min(dist, 64),
            y2: h.y + (dy / dist) * Math.min(dist, 64),
            radius: isCrit ? 2.4 : 1.8,
            color: '#E879F9',
            coreColor: '#FDF4FF',
            timer: 0,
            duration: 0.1,
          });
          this.projectiles.push({
            x: h.x,
            y: h.y,
            prevX: h.x,
            prevY: h.y,
            vx: (dx / dist) * 440,
            vy: (dy / dist) * 440,
            damage: dmg,
            color: '#E879F9',
            coreColor: '#FAE8FF',
            radius: isCrit ? 3.2 : 2.6,
            splash: 0,
            isCrit,
            fromEnemy: false,
            targetEnemyId: target.id,
            life: 1.5,
            pierceLeft: h.level >= 6 ? 2 : 0,
            hitIds: new Set<number>(),
            slowDurationOnHit: syn.valkyrieNova ? 1.8 : 0,
            slowFactorOnHit: syn.valkyrieNova ? 0.7 : undefined,
          });
        } else {
          // Nova: AoE Stasis Pulse that slows enemies (+30% radius at Lv.10)
          const isCrit = Math.random() < 0.12;
          const dmg = Math.round(h.damage * (isCrit ? 1.5 : 1.0));
          const pulseRadius = h.level >= 10 ? 44 : 34;
          const slowMult = h.specId === 'a' ? 0.35 : 0.5;
          this.effects.push({
            kind: 'ring',
            x: target.x,
            y: target.y,
            radius: pulseRadius,
            color: '#34D399',
            timer: 0,
            duration: 0.28,
          });
          this.effects.push({
            kind: 'tracer',
            x: h.x,
            y: h.y,
            x2: target.x,
            y2: target.y,
            radius: 1.8,
            color: '#34D399',
            coreColor: '#ECFDF5',
            timer: 0,
            duration: 0.11,
          });
          for (const e of [...this.enemies]) {
            if (Math.hypot(e.x - target.x, e.y - target.y) <= pulseRadius + e.radius) {
              e.slowTimer = Math.max(e.slowTimer, h.specId === 'a' ? 2.8 : 2.0);
              e.slowFactor = Math.min(e.slowFactor ?? slowMult, slowMult);
              this.damageEnemy(e, dmg, isCrit && e.id === target.id, '#34D399');
            }
          }
        }
      }
    }
  }

  private segmentIntersectsRect(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    rx: number,
    ry: number,
    rw: number,
    rh: number
  ): boolean {
    const dx = x2 - x1;
    const dy = y2 - y1;
    let t0 = 0;
    let t1 = 1;
    const p = [-dx, dx, -dy, dy];
    const q = [x1 - rx, rx + rw - x1, y1 - ry, ry + rh - y1];
    for (let i = 0; i < 4; i++) {
      if (Math.abs(p[i]) < 1e-6) {
        if (q[i] < 0) return false;
      } else {
        const t = q[i] / p[i];
        if (p[i] < 0) {
          if (t > t1) return false;
          if (t > t0) t0 = t;
        } else {
          if (t < t0) return false;
          if (t < t1) t1 = t;
        }
      }
    }
    return t0 <= t1;
  }

  private hasStructureCoverBetween(x1: number, y1: number, x2: number, y2: number): boolean {
    for (const st of this.structures) {
      if (!st.alive || st.isTrap) continue;
      const sx = BD_OFFSET_X + st.gx * BD_CELL + 2;
      const sy = BD_OFFSET_Y + st.gy * BD_CELL + 2;
      const sw = st.w * BD_CELL - 4;
      const sh = st.h * BD_CELL - 4;
      if (this.segmentIntersectsRect(x1, y1, x2, y2, sx, sy, sw, sh)) {
        return true;
      }
    }
    return false;
  }

  private updateEnemies(dt: number) {
    const cc = this.structures.find((s) => s.defId === 'command_center');
    if (!cc) return;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.muzzleFlash && e.muzzleFlash > 0) e.muzzleFlash = Math.max(0, e.muzzleFlash - dt * 5.2);
      if (e.meleeFlash && e.meleeFlash > 0) e.meleeFlash = Math.max(0, e.meleeFlash - dt * 4.8);
      if (e.recoil && e.recoil > 0) e.recoil = Math.max(0, e.recoil - dt * 14);
      if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);
      if (e.vulnTimer > 0) e.vulnTimer = Math.max(0, e.vulnTimer - dt);
      if (e.burnTimer > 0) {
        e.burnTimer = Math.max(0, e.burnTimer - dt);
        this.damageEnemy(e, 14 * dt, false, '#FB923C', true);
        if (!this.enemies.includes(e)) continue;
      }
      if (e.stunTimer > 0) {
        e.stunTimer = Math.max(0, e.stunTimer - dt);
        continue;
      }

      // Phase Jumper blink over walls
      if (e.kind === 'phase_jumper') {
        e.jumpCd -= dt;
        if (e.jumpCd <= 0) {
          e.jumpCd = 5.4;
          const ang = Math.atan2(cc.cy - e.y, cc.cx - e.x);
          const nx = Math.max(16, Math.min(BD_WORLD_W - 16, e.x + Math.cos(ang) * 44));
          const ny = Math.max(16, Math.min(BD_WORLD_H - 16, e.y + Math.sin(ang) * 44));
          this.effects.push({
            kind: 'beam',
            x: e.x,
            y: e.y,
            x2: nx,
            y2: ny,
            radius: 2.4,
            color: '#FB3768',
            coreColor: '#FED7AA',
            timer: 0,
            duration: 0.25,
          });
          e.x = nx;
          e.y = ny;
          e.headingAngle = ang;
        }
      }

      // Boss periodically summons scout escorts
      if (e.isBoss) {
        e.summonCd -= dt;
        if (e.summonCd <= 0) {
          e.summonCd = 9.0;
          for (let s = 0; s < 2; s++) {
            const tpl = ENEMY_TEMPLATES.scout;
            const lvScale = 1 + (this.siegeLevel - 1) * 0.16;
            const sx = Math.max(12, Math.min(BD_WORLD_W - 12, e.x + (s === 0 ? -18 : 18)));
            const sy = Math.max(12, Math.min(BD_WORLD_H - 12, e.y + 12));
            this.enemies.push({
              id: this.nextEnemyId++,
              kind: 'scout',
              name: 'Дрон-миньон',
              x: sx,
              y: sy,
              vx: 0,
              vy: 0,
              headingAngle: e.headingAngle,
              radius: 7.8,
              hp: Math.round(tpl.hp * lvScale * 0.72),
              maxHp: Math.round(tpl.hp * lvScale * 0.72),
              shield: 0,
              maxShield: 0,
              speed: tpl.speed,
              damage: Math.round(tpl.damage * 0.8),
              attackRate: 1.46,
              attackCd: 0.32,
              rangePx: 15,
              goldValue: 5,
              isBoss: false,
              color: '#FF6B2B',
              accent: '#FEF08A',
              hitFlash: 0,
              stunTimer: 0,
              slowTimer: 0,
              burnTimer: 0,
              vulnTimer: 0,
              jumpCd: 99,
              summonCd: 99,
              wallMult: 1,
            });
          }
        }
      }

      // Real Enemy Hero-Aggro & Wall Cover Mechanics:
      // Exposed heroes in front of walls draw enemy fire & pursuit;
      // heroes pulled behind walls/buildings lose melee aggro so enemies attack walls instead!
      const tpl = ENEMY_TEMPLATES[e.kind];
      const rangedHeroRange = tpl.rangedHeroRange || 0;
      let meleeTargetHero: RuntimeDefenseHero | null = null;
      let rangedTargetHero: RuntimeDefenseHero | null = null;
      let aggroHero: RuntimeDefenseHero | null = null;
      let bestMeleeScore = Infinity;
      let bestRangedScore = Infinity;
      let bestAggroScore = Infinity;

      for (const h of this.defenseHeroes) {
        if (!h.deployed || !h.alive || h.dead) continue;
        const hd = Math.hypot(h.x - e.x, h.y - e.y);
        const behindCover = this.hasStructureCoverBetween(e.x, e.y, h.x, h.y);
        const isTauntingTitan = h.kind === 'titan' && h.tauntActiveTimer > 0;
        const detectRadius = isTauntingTitan ? 142 : h.kind === 'titan' ? 128 : 118;

        // If hero is behind walls/buildings, enemies cannot reach or aggro them directly
        if (behindCover && hd > e.rangePx + e.radius + h.radius + 2) {
          continue;
        }

        if (hd <= e.rangePx + e.radius + h.radius + 5) {
          const score = isTauntingTitan ? hd - 90 : h.kind === 'titan' ? hd - 45 : hd;
          if (score < bestMeleeScore) {
            bestMeleeScore = score;
            meleeTargetHero = h;
          }
        }

        if (!behindCover && rangedHeroRange > 0 && hd <= rangedHeroRange + h.radius) {
          const score = isTauntingTitan ? hd - 90 : h.kind === 'titan' ? hd - 45 : hd;
          if (score < bestRangedScore) {
            bestRangedScore = score;
            rangedTargetHero = h;
          }
        }

        if (!behindCover && hd <= detectRadius) {
          const score = isTauntingTitan ? hd - 100 : h.kind === 'titan' ? hd - 45 : hd;
          if (score < bestAggroScore) {
            bestAggroScore = score;
            aggroHero = h;
          }
        }
      }

      // 1. Direct melee engagement with exposed Hero
      if (meleeTargetHero) {
        const aimToHero = Math.atan2(meleeTargetHero.y - e.y, meleeTargetHero.x - e.x);
        e.headingAngle = lerpAngle(e.headingAngle, aimToHero, dt * 12);
        e.attackCd -= dt;
        if (e.attackCd <= 0) {
          e.attackCd = 1 / e.attackRate;
          e.muzzleFlash = 1;
          e.meleeFlash = 1;
          e.recoil = 2.6;
          const noseX = e.x + Math.cos(e.headingAngle) * e.radius;
          const noseY = e.y + Math.sin(e.headingAngle) * e.radius;
          this.effects.push({
            kind: 'tracer',
            x: noseX,
            y: noseY,
            x2: meleeTargetHero.x,
            y2: meleeTargetHero.y,
            radius: 2.3,
            color: '#F43F5E',
            coreColor: '#FEF08A',
            timer: 0,
            duration: 0.12,
          });
          this.spawnSparks(meleeTargetHero.x, meleeTargetHero.y, '#FB7185', 4, 48);
          this.damageDefenseHero(meleeTargetHero, e.damage, e);
        }
        continue;
      }

      // 2. Ranged enemies shoot red plasma bolts at exposed Hero (blocked if Hero retreats behind walls!)
      if (rangedTargetHero) {
        const aimToHero = Math.atan2(rangedTargetHero.y - e.y, rangedTargetHero.x - e.x);
        e.headingAngle = lerpAngle(e.headingAngle, aimToHero, dt * 12);
        e.attackCd -= dt;
        if (e.attackCd <= 0) {
          e.attackCd = 1 / Math.max(0.78, e.attackRate * 0.9);
          e.muzzleFlash = 1;
          e.recoil = 2.8;
          const noseX = e.x + Math.cos(e.headingAngle) * e.radius;
          const noseY = e.y + Math.sin(e.headingAngle) * e.radius;
          const dist = Math.hypot(rangedTargetHero.x - noseX, rangedTargetHero.y - noseY) || 1;
          const speed = 235;
          this.projectiles.push({
            x: noseX,
            y: noseY,
            prevX: noseX,
            prevY: noseY,
            vx: ((rangedTargetHero.x - noseX) / dist) * speed,
            vy: ((rangedTargetHero.y - noseY) / dist) * speed,
            damage: Math.round(e.damage * 0.85),
            color: '#FF3B30',
            coreColor: '#FEF08A',
            radius: e.isBoss ? 4.0 : 3.0,
            splash: 0,
            isCrit: false,
            fromEnemy: true,
            targetHeroUid: rangedTargetHero.uid,
            life: 1.4,
          });
          this.spawnSparks(noseX, noseY, '#FF6B2B', 4, 48);
        }
        continue;
      }

      // 3. Check adjacent structure (walls / buildings) in attack range using squared distance
      let blockingTarget: RuntimeStructure | null = null;
      let bestBlockDistSq = Infinity;
      const reach = e.rangePx + e.radius * 0.5;
      const reachSq = reach * reach;
      for (const st of this.structures) {
        if (!st.alive || st.isTrap) continue;
        const halfW = (st.w * BD_CELL) * 0.5;
        const halfH = (st.h * BD_CELL) * 0.5;
        const dx = Math.max(0, Math.abs(e.x - st.cx) - halfW);
        const dy = Math.max(0, Math.abs(e.y - st.cy) - halfH);
        const edgeDistSq = dx * dx + dy * dy;
        if (edgeDistSq <= reachSq && edgeDistSq < bestBlockDistSq) {
          bestBlockDistSq = edgeDistSq;
          blockingTarget = st;
        }
      }

      if (blockingTarget) {
        const aimToBlock = Math.atan2(blockingTarget.cy - e.y, blockingTarget.cx - e.x);
        e.headingAngle = lerpAngle(e.headingAngle, aimToBlock, dt * 12);
        e.attackCd -= dt;
        if (e.attackCd <= 0) {
          e.attackCd = 1 / e.attackRate;
          e.muzzleFlash = 1;
          e.meleeFlash = 1;
          e.recoil = 2.5;
          const noseX = e.x + Math.cos(e.headingAngle) * e.radius;
          const noseY = e.y + Math.sin(e.headingAngle) * e.radius;
          const hitX = noseX + Math.cos(aimToBlock) * Math.min(18, Math.hypot(blockingTarget.cx - noseX, blockingTarget.cy - noseY));
          const hitY = noseY + Math.sin(aimToBlock) * Math.min(18, Math.hypot(blockingTarget.cx - noseX, blockingTarget.cy - noseY));
          this.effects.push({
            kind: 'tracer',
            x: noseX,
            y: noseY,
            x2: hitX,
            y2: hitY,
            radius: e.isBoss ? 2.8 : 2.0,
            color: e.color,
            coreColor: '#FEF08A',
            timer: 0,
            duration: 0.11,
          });
          this.spawnSparks(hitX, hitY, e.accent, 3, 42);
          const dmg = Math.round(e.damage * (blockingTarget.isWall ? e.wallMult : 1));
          this.damageStructure(blockingTarget, dmg, e);
        }
        continue;
      }

      // 4. Move toward exposed aggroed Hero if in clear LOS, otherwise follow cached flow-field angle (recalc every 0.35-0.45s or on structure destruction)
      // Recover attack cooldown while marching (down to a short 0.2s first-strike windup) so enemies strike promptly upon reaching the next wall/turret/hero
      if (e.attackCd > 0.2) {
        e.attackCd = Math.max(0.2, e.attackCd - dt);
      }
      let moveAngle: number;
      if (aggroHero) {
        moveAngle = Math.atan2(aggroHero.y - e.y, aggroHero.x - e.x);
      } else {
        e.pathRecalcTimer = (e.pathRecalcTimer ?? 0) - dt;
        if (
          e.cachedMoveAngle === undefined ||
          e.pathRecalcTimer <= 0 ||
          e.pathStructVer !== this.structureVersion
        ) {
          e.pathRecalcTimer = 0.35 + (e.id % 5) * 0.025;
          e.pathStructVer = this.structureVersion;
          let nextAngle = Math.atan2(cc.cy - e.y, cc.cx - e.x);
          const gx = Math.floor((e.x - BD_OFFSET_X) / BD_CELL);
          const gy = Math.floor((e.y - BD_OFFSET_Y) / BD_CELL);
          if (gx >= 0 && gx < GRID_SIZE && gy >= 0 && gy < GRID_SIZE && this.flowField[gy]) {
            let bestVal = this.flowField[gy][gx];
            let bestNx = gx;
            let bestNy = gy;
            for (let oi = 0; oi < 8; oi++) {
              const ox = oi === 0 || oi === 4 || oi === 6 ? 1 : oi === 1 || oi === 5 || oi === 7 ? -1 : 0;
              const oy = oi === 2 || oi === 4 || oi === 5 ? 1 : oi === 3 || oi === 6 || oi === 7 ? -1 : 0;
              const nx = gx + ox;
              const ny = gy + oy;
              if (nx < 0 || nx >= GRID_SIZE || ny < 0 || ny >= GRID_SIZE) continue;
              const v = this.flowField[ny][nx];
              if (v < bestVal) {
                bestVal = v;
                bestNx = nx;
                bestNy = ny;
              }
            }
            if (bestNx !== gx || bestNy !== gy) {
              const tx = BD_OFFSET_X + (bestNx + 0.5) * BD_CELL;
              const ty = BD_OFFSET_Y + (bestNy + 0.5) * BD_CELL;
              nextAngle = Math.atan2(ty - e.y, tx - e.x);
            }
          }
          e.cachedMoveAngle = nextAngle;
        }
        moveAngle = e.cachedMoveAngle;
      }

      if (e.slowTimer <= 0) {
        e.slowFactor = undefined;
      }
      const spd = e.speed * (e.slowTimer > 0 ? e.slowFactor ?? 0.5 : 1);
      e.vx = Math.cos(moveAngle) * spd;
      e.vy = Math.sin(moveAngle) * spd;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.headingAngle = lerpAngle(e.headingAngle, moveAngle, dt * 10);
    }
  }

  private updateProjectiles(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.prevX = p.x;
      p.prevY = p.y;

      // Homing steering for Valkyrie's micro-missiles (squared distance)
      if (p.homing && !p.fromEnemy) {
        let target =
          p.targetEnemyId !== undefined
            ? this.enemies.find((e) => e.id === p.targetEnemyId) || null
            : null;
        if (!target && this.enemies.length > 0) {
          let bestDSq = Infinity;
          for (const e of this.enemies) {
            const dx = e.x - p.x;
            const dy = e.y - p.y;
            const dSq = dx * dx + dy * dy;
            if (dSq < bestDSq) {
              bestDSq = dSq;
              target = e;
            }
          }
          if (target) p.targetEnemyId = target.id;
        }
        if (target) {
          const desiredAng = Math.atan2(target.y - p.y, target.x - p.x);
          const curAng = Math.atan2(p.vy, p.vx);
          const nextAng = lerpAngle(curAng, desiredAng, Math.min(1, dt * 11));
          const spd = p.homingSpeed || Math.hypot(p.vx, p.vy) || 300;
          p.vx = Math.cos(nextAng) * spd;
          p.vy = Math.sin(nextAng) * spd;
        }
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;

      if (p.life <= 0 || p.x < -30 || p.x > BD_WORLD_W + 30 || p.y < -30 || p.y > BD_WORLD_H + 30) {
        const last = this.projectiles.length - 1;
        if (i !== last) this.projectiles[i] = this.projectiles[last];
        this.projectiles.pop();
        continue;
      }

      if (p.fromEnemy) {
        // Enemy projectiles are physically intercepted by walls/buildings (making cover real!)
        let blockedByStruct: RuntimeStructure | null = null;
        for (const st of this.structures) {
          if (!st.alive || st.isTrap) continue;
          const sx = BD_OFFSET_X + st.gx * BD_CELL;
          const sy = BD_OFFSET_Y + st.gy * BD_CELL;
          if (
            p.x >= sx - p.radius &&
            p.x <= sx + st.w * BD_CELL + p.radius &&
            p.y >= sy - p.radius &&
            p.y <= sy + st.h * BD_CELL + p.radius
          ) {
            blockedByStruct = st;
            break;
          }
        }
        if (blockedByStruct) {
          this.spawnSparks(p.x, p.y, '#FB923C', 4, 52);
          blockedByStruct.hitFlash = 0.08;
          const last = this.projectiles.length - 1;
          if (i !== last) this.projectiles[i] = this.projectiles[last];
          this.projectiles.pop();
          continue;
        }

        // Hit deployed alive Hero (squared distance)
        let hitHero: RuntimeDefenseHero | null = null;
        for (const h of this.defenseHeroes) {
          if (!h.deployed || !h.alive || h.dead) continue;
          const dx = h.x - p.x;
          const dy = h.y - p.y;
          const r = h.radius + p.radius + 3;
          if (dx * dx + dy * dy <= r * r) {
            hitHero = h;
            break;
          }
        }
        if (hitHero) {
          this.damageDefenseHero(hitHero, p.damage);
          const last = this.projectiles.length - 1;
          if (i !== last) this.projectiles[i] = this.projectiles[last];
          this.projectiles.pop();
        }
        continue;
      }

      // Friendly projectile hitting enemies (squared distance)
      let hitEnemy: RuntimeEnemy | null = null;
      for (const e of this.enemies) {
        if (p.hitIds && p.hitIds.has(e.id)) continue;
        const dx = e.x - p.x;
        const dy = e.y - p.y;
        const r = e.radius + p.radius + 4;
        if (dx * dx + dy * dy <= r * r) {
          hitEnemy = e;
          break;
        }
      }
      if (hitEnemy) {
        if (p.hitIds) p.hitIds.add(hitEnemy.id);
        if (p.slowDurationOnHit && p.slowDurationOnHit > 0) {
          hitEnemy.slowTimer = Math.max(hitEnemy.slowTimer, p.slowDurationOnHit);
          if (p.slowFactorOnHit !== undefined) {
            hitEnemy.slowFactor = Math.min(
              hitEnemy.slowFactor ?? p.slowFactorOnHit,
              p.slowFactorOnHit
            );
          }
        }
        if (p.splash > 0) {
          this.effects.push({
            kind: 'ring',
            x: p.x,
            y: p.y,
            radius: p.splash,
            color: p.color,
            timer: 0,
            duration: 0.3,
          });
          this.spawnSparks(p.x, p.y, p.color, 6, 82);
          for (let ei = this.enemies.length - 1; ei >= 0; ei--) {
            const e = this.enemies[ei];
            const dx = e.x - p.x;
            const dy = e.y - p.y;
            const r = p.splash + e.radius * 0.5;
            if (dx * dx + dy * dy <= r * r) {
              this.damageEnemy(e, p.damage, p.isCrit, p.color);
            }
          }
        } else {
          this.damageEnemy(hitEnemy, p.damage, p.isCrit, p.color);
        }

        if (p.pierceLeft && p.pierceLeft > 0) {
          p.pierceLeft -= 1;
          p.damage = Math.round(p.damage * 0.72);
        } else {
          const last = this.projectiles.length - 1;
          if (i !== last) this.projectiles[i] = this.projectiles[last];
          this.projectiles.pop();
        }
      }
    }
  }

  private pushSmoke(smoke: SmokeParticle) {
    if (this.smokes.length < BaseDefenseEngine.MAX_SMOKES) {
      this.smokes.push(smoke);
    } else {
      const idx = this.smokeRingIdx % BaseDefenseEngine.MAX_SMOKES;
      this.smokes[idx] = smoke;
      this.smokeRingIdx = idx + 1;
    }
  }

  private pushNote(note: FloatingNote) {
    if (this.notes.length < BaseDefenseEngine.MAX_NOTES) {
      this.notes.push(note);
    } else {
      const idx = this.noteRingIdx % BaseDefenseEngine.MAX_NOTES;
      this.notes[idx] = note;
      this.noteRingIdx = idx + 1;
    }
  }

  private spawnSparks(x: number, y: number, color: string, count: number, speed = 72) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.45 + Math.random() * 0.75);
      const spark: SparkParticle = {
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        color: i === 0 ? '#FFFFFF' : color,
        size: 1.4 + Math.random() * 1.4,
        timer: 0,
        duration: 0.16 + Math.random() * 0.14,
      };
      if (this.sparks.length < BaseDefenseEngine.MAX_SPARKS) {
        this.sparks.push(spark);
      } else {
        const idx = this.sparkRingIdx % BaseDefenseEngine.MAX_SPARKS;
        this.sparks[idx] = spark;
        this.sparkRingIdx = idx + 1;
      }
    }
  }

  private damageEnemy(
    enemy: RuntimeEnemy,
    rawAmount: number,
    showDamageNumber: boolean,
    sparkColor = '#FEF08A',
    silentDot = false
  ) {
    const idx = this.enemies.indexOf(enemy);
    if (idx === -1) return;

    let amount = enemy.vulnTimer > 0 ? rawAmount * 1.3 : rawAmount;
    if (
      this.activeBoosters.includes('weakpoint') &&
      (enemy.isBoss || enemy.kind === 'juggernaut')
    ) {
      amount *= 1.2;
    }
    let showNum = showDamageNumber;
    if (!silentDot) {
      const techBonuses = getTechProtocolBonuses(this.progress.techProtocols);
      if (techBonuses.critChance > 0 && Math.random() < techBonuses.critChance) {
        amount *= techBonuses.critDamageMult;
        showNum = true;
      }
      enemy.hitFlash = 0.12;
      this.spawnSparks(enemy.x, enemy.y, sparkColor, 4, 68);
    }

    let rem = amount;
    if (enemy.shield > 0) {
      const absorbed = Math.min(enemy.shield, rem);
      enemy.shield -= absorbed;
      rem -= absorbed;
    }
    enemy.hp -= rem;

    // Show floating damage numbers ONLY on crits and skill explosions (capped at MAX_NOTES)
    if (showNum && amount >= 10) {
      this.pushNote({
        x: enemy.x + (Math.random() - 0.5) * 10,
        y: enemy.y - enemy.radius - 6,
        text: `${Math.round(amount)}!`,
        color: sparkColor === '#38BDF8' ? '#BAE6FD' : '#FDE047',
        size: 11,
        timer: 0,
        duration: 0.58,
      });
    }

    if (enemy.hp <= 0) {
      this.enemies.splice(idx, 1);
      this.enemiesDefeated += 1;
      if (enemy.isBoss) this.bossDefeated = true;
      if (this.focusedEnemyId === enemy.id) this.focusedEnemyId = null;

      this.overdriveCharge = Math.min(100, this.overdriveCharge + (enemy.isBoss ? 40 : 6.5));

      this.effects.push({
        kind: 'ring',
        x: enemy.x,
        y: enemy.y,
        radius: enemy.radius * 2.2,
        color: enemy.color,
        timer: 0,
        duration: 0.28,
      });
      this.spawnSparks(enemy.x, enemy.y, enemy.accent, enemy.isBoss ? 14 : 6, enemy.isBoss ? 115 : 82);
    }
  }

  private damageStructure(st: RuntimeStructure, amount: number, attacker: RuntimeEnemy) {
    if (st.defId === 'command_center' && this.ccPhoenixShieldTimer > 0) {
      this.spawnSparks(st.cx, st.cy, '#34D399', 5, 50);
      return;
    }
    st.hitFlash = 0.12;
    let rem = amount;
    if (st.defId === 'command_center') {
      const nanoArmorDr = getGarrisonBonuses(this.progress.garrison).damageReduction;
      if (nanoArmorDr > 0) {
        rem = Math.max(1, Math.round(rem * (1 - nanoArmorDr)));
      }
    }

    if (st.shieldHp > 0) {
      const absorbed = Math.min(st.shieldHp, rem);
      st.shieldHp -= absorbed;
      rem -= absorbed;
      const domeA = this.structures.find(
        (d) =>
          d.alive &&
          d.defId === 'dome_generator' &&
          d.specId === 'a' &&
          Math.hypot(d.cx - st.cx, d.cy - st.cy) <= 2.8 * BD_CELL
      );
      if (domeA) {
        this.damageEnemy(attacker, Math.round(absorbed * 0.45), false, '#FACC15');
      }
    }

    // Energy wall spec A reflects melee damage
    if (st.isWall && st.specId === 'a') {
      this.damageEnemy(attacker, Math.round(amount * 0.4), false, '#FACC15');
    }

    st.hp -= rem;
    this.spawnSparks(st.cx, st.cy, '#FB7185', 3, 45);
    this.effects.push({
      kind: 'flash',
      x: st.cx,
      y: st.cy,
      radius: 7,
      color: '#FB7185',
      timer: 0,
      duration: 0.14,
    });

    // Бустер «Протокол «Феникс»» для Штаба: 1 раз за бой при HP < 25% -> +35% HP и щит 3с
    if (
      st.defId === 'command_center' &&
      !this.phoenixUsed &&
      this.activeBoosters.includes('phoenix') &&
      st.hp < st.maxHp * 0.25
    ) {
      this.phoenixUsed = true;
      const restore = Math.round(st.maxHp * 0.35);
      st.hp = Math.min(st.maxHp, Math.max(1, st.hp) + restore);
      this.ccPhoenixShieldTimer = 3.0;
      this.shakeTimer = 0.22;
      this.effects.push({
        kind: 'ring',
        x: st.cx,
        y: st.cy,
        radius: 68,
        color: '#10B981',
        timer: 0,
        duration: 0.65,
      });
      this.spawnSparks(st.cx, st.cy, '#34D399', 22, 110);
      this.notes.push({
        x: st.cx,
        y: st.cy - 26,
        text: `ПРОТОКОЛ «ФЕНИКС»! +${restore} ОЗ`,
        color: '#34D399',
        size: 12,
        timer: 0,
        duration: 1.8,
      });
      soundEngine.skillCoreOvercharge();
      return;
    }

    if (st.hp <= 0) {
      st.hp = 0;
      st.alive = false;
      this.flowDirty = true;
      this.structureVersion += 1;
      this.staticCacheDirty = true;
      if (this.selectedStructureUid === st.uid) this.selectedStructureUid = null;
      if (st.isWall) this.wallsDamagedToZero = true;
      this.shakeTimer = 0.18;
      this.effects.push({
        kind: 'ring',
        x: st.cx,
        y: st.cy,
        radius: 28,
        color: '#F43F5E',
        timer: 0,
        duration: 0.4,
      });
      this.spawnSparks(st.cx, st.cy, '#FB7185', 8, 85);
      if (st.defId === 'command_center') {
        this.finishDefense(false);
      }
    }
  }

  private finishDefense(victory: boolean) {
    if (this.ended) return;
    this.ended = true;
    this.pendingSkillId = null;

    const cc = this.structures.find((s) => s.defId === 'command_center');
    const ccHpPercent = cc && cc.maxHp > 0 ? Math.max(0, Math.round((cc.hp / cc.maxHp) * 100)) : 0;
    const nonTrap = this.structures.filter((s) => !s.isTrap);
    const structuresAlive = nonTrap.filter((s) => s.alive).length;

    const radarLv = this.progress.base.buildings.radar_array || 0;
    const earlyRadars = this.structures.filter((s) => s.defId === 'early_warning_radar').length;
    const lab = this.structures.find((s) => s.defId === 'synthesis_lab');
    const techMult = (1 + radarLv * 0.1 + earlyRadars * 0.12) * (lab?.specId === 'b' ? 1.2 : 1.0);

    const lv = this.siegeLevel;
    const rewardRatio = victory ? 1 : 0.25;
    const lootMult = this.activeBoosters.includes('loot_scanner') ? 1.35 : 1.0;
    const m = this.masteryBonuses;
    const alloyEarned = Math.round(
      (34 + lv * 13) * rewardRatio * lootMult * m.campaignMissionAlloyMult
    );
    const techDataEarned = Math.round(
      (18 + lv * 8) * techMult * rewardRatio * m.baseDefenseTechDataMult
    );
    const nanitesEarned = Math.round(
      (12 + lv * 5) * rewardRatio * lootMult * m.campaignMissionNanitesMult
    );
    const crystalsEarned = Math.round(
      (22 + Math.min(75, lv * 5)) * rewardRatio * m.campaignMissionCrystalsMult
    );
    const baseCores = victory && lv % 3 === 0 ? (lv >= 9 ? 2 : 1) : 0;
    const swarmCoresEarned =
      baseCores > 0 && lootMult > 1
        ? Math.max(baseCores + 1, Math.round(baseCores * lootMult))
        : baseCores;

    if (victory) soundEngine.victory();
    else soundEngine.defeat();

    this.emitHud();
    this.onFinish({
      victory,
      siegeLevel: lv,
      ccHpPercent,
      structuresIntact: structuresAlive,
      structuresTotal: nonTrap.length,
      wallsIntact: victory && !this.wallsDamagedToZero,
      enemiesDefeated: this.enemiesDefeated,
      bossDefeated: this.bossDefeated,
      alloyEarned,
      techDataEarned,
      nanitesEarned,
      crystalsEarned,
      swarmCoresEarned,
      consumedItems: {},
    });
  }

  private emitHud() {
    const cc = this.structures.find((s) => s.defId === 'command_center');
    const nonTrap = this.structures.filter((s) => !s.isTrap);
    const bossEnemy = this.enemies.find((e) => e.isBoss);
    const focused = this.focusedEnemyId
      ? this.enemies.find((e) => e.id === this.focusedEnemyId)
      : null;
    const selSt = this.selectedStructureUid
      ? this.structures.find((s) => s.uid === this.selectedStructureUid && s.alive)
      : null;

    const breachWarningText =
      this.breachPoints.length === 1
        ? `⚠ Прорыв ${EDGE_FROM_LABELS[this.breachPoints[0].edge]}`
        : this.breachPoints.length >= 2
          ? `⚠ ${this.breachPoints.map((b) => b.label).join(' + ')}`
          : '';

    this.onHud({
      siegeLevel: this.siegeLevel,
      waveIndex: Math.max(1, this.waveIndex),
      totalWaves: this.totalWaves,
      enemiesRemaining: this.enemies.length + this.waveQueue.length,
      ccHp: Math.max(0, Math.round(cc?.hp ?? 0)),
      ccMaxHp: Math.max(1, Math.round(cc?.maxHp ?? 1)),
      structuresAlive: nonTrap.filter((s) => s.alive).length,
      structuresTotal: nonTrap.length,
      overdriveCharge: Math.round(this.overdriveCharge),
      overdriveActiveTimer: this.overdriveActiveTimer,
      overdriveAuto: this.overdriveAuto,
      skills: this.skills.map((s) => ({
        id: s.id,
        name: s.name,
        shortHint: s.shortHint,
        accent: s.accent,
        level: s.level,
        cooldown: s.cooldown,
        maxCooldown: s.maxCooldown,
      })),
      pendingSkillId: this.pendingSkillId,
      heroes: this.defenseHeroes.map((h) => ({
        uid: h.uid,
        kind: h.kind,
        name: h.name,
        roleTitle: h.roleTitle,
        skillName: h.skillName,
        skillShortLabel: h.skillShortLabel,
        skillSummary: h.skillSummary,
        accent: h.accent,
        level: h.level,
        hp: Math.max(0, Math.round(h.hp)),
        maxHp: Math.max(1, Math.round(h.maxHp)),
        shieldHp: Math.max(0, Math.round(h.shieldHp)),
        deployed: h.deployed,
        alive: h.alive,
        dead: h.dead,
        reviveTimer: h.reviveTimer,
        deploying: this.deployingHeroUid === h.uid,
        skillCooldown: h.skillCooldown,
        skillMaxCooldown: h.skillMaxCooldown,
        skillActiveTimer: h.skillTimer,
        selected: this.selectedHeroUid === h.uid,
        synergies: h.activeSynergies,
      })),
      activeSynergies: this.getActiveHeroSynergies().pairs.map((p) => ({
        id: p.id,
        name: p.title,
        effect: p.effect,
        accent: p.accent,
      })),
      selectedHeroUid: this.selectedHeroUid,
      deployingHeroUid: this.deployingHeroUid,
      waveTelegraphSec: this.waveTelegraphActive ? Math.max(0, this.waveTelegraphTimer) : 0,
      breachDirections: this.breachPoints.map((b) => b.label),
      breachWarningText,
      focusedEnemy: focused
        ? {
            name: focused.name,
            hp: Math.max(0, Math.round(focused.hp)),
            maxHp: Math.max(1, Math.round(focused.maxHp)),
          }
        : null,
      selectedTurret: selSt
        ? {
            name: getGridStructureById(selSt.defId).name,
            level: selSt.level,
            rangeCells: Number((selSt.rangePx / BD_CELL).toFixed(1)),
            dps: Math.round(selSt.damage * selSt.fireRate),
          }
        : null,
      cameraZoom: Number(this.camZoom.toFixed(2)),
      boss: bossEnemy
        ? {
            name: bossEnemy.name,
            hp: Math.max(0, Math.round(bossEnemy.hp)),
            maxHp: Math.max(1, Math.round(bossEnemy.maxHp)),
          }
        : null,
      elapsedSec: Math.floor(this.elapsedSec),
    });
  }

  // ============================================================================
  // GEOMETRIC ENEMY MODELS (ZERO FLAT CIRCLES — NOSE-ALIGNED TO HEADING)
  // ============================================================================

  private drawGeometricEnemy(ctx: CanvasRenderingContext2D, e: RuntimeEnemy) {
    const r = e.radius;
    const flash = e.hitFlash > 0.01;

    ctx.save();
    ctx.translate(e.x, e.y);

    // Fast translucent underglow circle (zero shadowBlur, zero per-enemy gradient)
    const glowR = r * (e.isBoss ? 1.55 : 1.38);
    ctx.fillStyle =
      e.slowTimer > 0
        ? 'rgba(56, 189, 248, 0.24)'
        : e.isBoss
          ? 'rgba(244, 63, 94, 0.26)'
          : 'rgba(255, 68, 56, 0.18)';
    ctx.beginPath();
    ctx.arc(0, 0, glowR, 0, Math.PI * 2);
    ctx.fill();

    // Crisp ground contact shadow
    ctx.fillStyle = 'rgba(2, 6, 23, 0.58)';
    ctx.beginPath();
    ctx.ellipse(0, 2.4, r * 0.96, r * 0.68, 0, 0, Math.PI * 2);
    ctx.fill();

    // enemyShipsRenderer draws ships nose-down (+Y forward); rotate so +Y aligns with headingAngle
    ctx.rotate(e.headingAngle - Math.PI / 2);
    const shipScale = e.isBoss ? r / 18.5 : r / 13.2;
    ctx.scale(shipScale, shipScale);

    drawEnemyShip(ctx, {
      type: e.kind === 'boss' ? 'base_siege_boss' : e.kind,
      time: this.elapsedSec,
      hitFlash: flash,
      slowed: e.slowTimer > 0,
      muzzleFlash: e.muzzleFlash ?? 0,
      meleeFlash: e.meleeFlash ?? 0,
      recoilOffset: e.recoil ?? 0,
      shieldActive: e.shield > 0,
      hpRatio: e.hp / Math.max(1, e.maxHp),
      phaseGlitch: e.kind === 'phase_jumper' && e.jumpCd < 0.7 ? 1 - e.jumpCd / 0.7 : 0,
      danger: e.kind === 'sapper' ? 0.65 : 0,
      afterburnerBoost: e.kind === 'phase_jumper' && e.jumpCd < 0.7,
    });

    ctx.restore();

    // Cryo-slow frost ring (Nova's Cryo-Impulse)
    if (e.slowTimer > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(e.x, e.y, r + 2.8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Stun cue ring
    if (e.stunTimer > 0) {
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.9)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([3, 2]);
      ctx.beginPath();
      ctx.arc(e.x, e.y, r + 4.2, this.elapsedSec * 4, this.elapsedSec * 4 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Focus Fire animated lock-on reticle
    if (this.focusedEnemyId === e.id) {
      const lockR = r + 7 + Math.sin(this.elapsedSec * 10) * 1.4;
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(this.elapsedSec * 2.2);
      ctx.strokeStyle = '#FB7185';
      ctx.lineWidth = 2.0;
      for (let q = 0; q < 4; q++) {
        const a = (Math.PI / 2) * q;
        ctx.beginPath();
        ctx.arc(0, 0, lockR, a - 0.35, a + 0.35);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (lockR - 3), Math.sin(a) * (lockR - 3));
        ctx.lineTo(Math.cos(a) * (lockR + 3.8), Math.sin(a) * (lockR + 3.8));
        ctx.stroke();
      }
      ctx.restore();
    }

    // Smart HP bar: strictly hidden at 100% HP!
    if (e.hp < e.maxHp || (e.maxShield > 0 && e.shield < e.maxShield)) {
      const bw = Math.max(20, r * 2.3);
      const bx = e.x - bw / 2;
      const by = e.y - r - 8.5;
      ctx.fillStyle = 'rgba(2, 6, 23, 0.92)';
      ctx.fillRect(bx - 0.7, by - 0.7, bw + 1.4, 4.0);
      ctx.fillStyle = e.isBoss ? '#FF2E4D' : '#FB7185';
      ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), 2.6);
      if (e.shield > 0 && e.maxShield > 0) {
        ctx.fillStyle = '#38BDF8';
        ctx.fillRect(bx, by - 2.3, bw * Math.min(1, e.shield / e.maxShield), 1.6);
      }
    }
  }

  private drawBreachTelegraphs(ctx: CanvasRenderingContext2D) {
    if (this.breachPoints.length === 0) return;
    let alpha = 0;
    if (this.waveTelegraphActive) {
      alpha = 0.76 + Math.sin(this.elapsedSec * 10) * 0.24;
    } else if (this.wavePathFadeTimer > 0) {
      alpha = (this.wavePathFadeTimer / 3.2) * 0.42;
    }
    if (alpha <= 0.02) return;

    ctx.save();
    for (const bp of this.breachPoints) {
      // Pulsing crimson dashed attack route line
      if (bp.path.length >= 2) {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = '#FF3B4E';
        ctx.lineWidth = 2.6;
        ctx.setLineDash([7, 6]);
        ctx.lineDashOffset = -this.elapsedSec * 40;
        ctx.beginPath();
        ctx.moveTo(bp.path[0].x, bp.path[0].y);
        for (let k = 1; k < bp.path.length; k++) {
          ctx.lineTo(bp.path[k].x, bp.path[k].y);
        }
        ctx.stroke();
        ctx.setLineDash([]);

        // Directional chevron arrowheads along route
        for (let k = 1; k < bp.path.length - 1; k += 2) {
          const p0 = bp.path[k - 1];
          const p1 = bp.path[k];
          const ang = Math.atan2(p1.y - p0.y, p1.x - p0.x);
          const mx = (p0.x + p1.x) / 2;
          const my = (p0.y + p1.y) / 2;
          ctx.save();
          ctx.translate(mx, my);
          ctx.rotate(ang);
          ctx.fillStyle = '#FDA4AF';
          ctx.beginPath();
          ctx.moveTo(6.2, 0);
          ctx.lineTo(-3.8, -4.2);
          ctx.lineTo(-1.6, 0);
          ctx.lineTo(-3.8, 4.2);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }

      // Glowing Breach Point Portal Marker + bold inward arrow
      ctx.save();
      ctx.globalAlpha = Math.min(1, alpha * 1.15);
      const pulseR = 12 + Math.sin(this.elapsedSec * 9) * 2.8;
      const g = ctx.createRadialGradient(bp.x, bp.y, 1, bp.x, bp.y, pulseR * 1.85);
      g.addColorStop(0, 'rgba(255, 68, 88, 0.95)');
      g.addColorStop(0.5, 'rgba(244, 63, 94, 0.38)');
      g.addColorStop(1, 'rgba(244, 63, 94, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(bp.x, bp.y, pulseR * 1.85, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#FDA4AF';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(bp.x, bp.y, pulseR, 0, Math.PI * 2);
      ctx.stroke();

      // Inward-pointing red arrow right at the breach point
      const inwardAngle =
        bp.edge === 'N'
          ? Math.PI / 2
          : bp.edge === 'S'
            ? -Math.PI / 2
            : bp.edge === 'W'
              ? 0
              : Math.PI;
      ctx.save();
      ctx.translate(bp.x, bp.y);
      ctx.rotate(inwardAngle);
      ctx.fillStyle = '#FFF1F2';
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(-4, -6);
      ctx.lineTo(-1.5, 0);
      ctx.lineTo(-4, 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      if (this.waveTelegraphActive) {
        const tag = `⚠ Прорыв ${EDGE_FROM_LABELS[bp.edge]}`;
        ctx.font = '800 9.5px "JetBrains Mono", sans-serif';
        ctx.textAlign = 'center';
        const tw = ctx.measureText(tag).width + 10;
        const tx = bp.x;
        const ty = bp.y - pulseR - 14;
        ctx.fillStyle = 'rgba(76, 5, 25, 0.9)';
        ctx.strokeStyle = 'rgba(251, 113, 133, 0.8)';
        ctx.lineWidth = 1;
        ctx.fillRect(tx - tw / 2, ty - 8, tw, 13);
        ctx.strokeRect(tx - tw / 2, ty - 8, tw, 13);
        ctx.fillStyle = '#FFE4E6';
        ctx.fillText(tag, tx, ty + 1.5);
      }
      ctx.restore();
    }
    ctx.restore();
  }

  private drawScreenEdgeBreachWarnings(ctx: CanvasRenderingContext2D) {
    if (!this.waveTelegraphActive || this.breachPoints.length === 0) return;

    const edges = Array.from(new Set(this.breachPoints.map((b) => b.edge)));
    const pulse = 0.55 + Math.abs(Math.sin(this.elapsedSec * 7.5)) * 0.45;
    const bounce = Math.sin(this.elapsedSec * 10) * 5;

    ctx.save();
    for (const edge of edges) {
      let cx = this.viewW / 2;
      let cy = this.viewH / 2;
      let ang = 0;

      if (edge === 'N') {
        cx = this.viewW / 2;
        cy = 24 + bounce;
        ang = Math.PI / 2;
      } else if (edge === 'S') {
        cx = this.viewW / 2;
        cy = this.viewH - 24 - bounce;
        ang = -Math.PI / 2;
      } else if (edge === 'W') {
        cx = 24 + bounce;
        cy = this.viewH / 2;
        ang = 0;
      } else {
        cx = this.viewW - 24 - bounce;
        cy = this.viewH / 2;
        ang = Math.PI;
      }

      // Edge crimson glow bar
      ctx.save();
      ctx.globalAlpha = pulse * 0.32;
      ctx.fillStyle = '#F43F5E';
      if (edge === 'N') ctx.fillRect(0, 0, this.viewW, 6);
      else if (edge === 'S') ctx.fillRect(0, this.viewH - 6, this.viewW, 6);
      else if (edge === 'W') ctx.fillRect(0, 0, 6, this.viewH);
      else ctx.fillRect(this.viewW - 6, 0, 6, this.viewH);
      ctx.restore();

      // Pulsing double red chevron arrows pointing inward
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      ctx.globalAlpha = pulse;
      for (const ox of [-7, 5]) {
        ctx.fillStyle = '#FF3B4E';
        ctx.strokeStyle = '#FFF1F2';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(ox + 9, 0);
        ctx.lineTo(ox - 5, -9);
        ctx.lineTo(ox - 1.5, 0);
        ctx.lineTo(ox - 5, 9);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  // ============================================================================
  // MAIN RENDER PIPELINE (DPR-SCALED + CAMERA TRANSFORM)
  // ============================================================================

  private render() {
    const ctx = this.ctx;
    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // Deep space-slate backdrop filling entire viewport cleanly
    ctx.fillStyle = '#050811';
    ctx.fillStyle = '#060B16';
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    // Camera transform: center viewport -> zoom -> pan to camX/camY
    ctx.save();
    if (this.shakeTimer > 0) {
      ctx.translate((Math.random() - 0.5) * 4.5, (Math.random() - 0.5) * 4.5);
    }
    ctx.translate(this.viewW / 2, this.viewH / 2);
    ctx.scale(this.camZoom, this.camZoom);
    ctx.translate(-this.camX, -this.camY);

    // 1. Single fast GPU blit of the cached static layer (terrain + dimmed peaceful buildings + walls + static rings)
    if (this.staticCacheDirty || !this.staticCacheCanvas) {
      this.rebuildStaticCache();
    }
    if (this.staticCacheCanvas) {
      ctx.drawImage(this.staticCacheCanvas, 0, 0, BD_WORLD_W, BD_WORLD_H);
    }

    // 2. Selected Turret / Aura Tower Range Highlight Ring
    if (this.selectedStructureUid) {
      const sel = this.structures.find((s) => s.uid === this.selectedStructureUid && s.alive);
      if (sel) {
        const range =
          sel.defId === 'dome_generator'
            ? (sel.specId === 'b' ? 3.3 : 2.6) * BD_CELL
            : sel.defId === 'overclock_tower'
              ? (sel.specId === 'a' ? 5.2 : 4.0) * BD_CELL
              : sel.rangePx;
        if (range > 0) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(sel.cx, sel.cy, range, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(45, 212, 191, 0.09)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(94, 234, 212, 0.85)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([5, 4]);
          ctx.lineDashOffset = -this.elapsedSec * 16;
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // 3. Directional Breach Point Routes & Portals
    this.drawBreachTelegraphs(ctx);

    // 4. Static structure hit-flash overlays & damaged HP bars (buildings & walls already blitted from cache!)
    for (const st of this.staticStructures) {
      if (!st.alive) continue;
      const px = BD_OFFSET_X + st.gx * BD_CELL;
      const py = BD_OFFSET_Y + st.gy * BD_CELL;
      const pw = st.w * BD_CELL;
      const ph = st.h * BD_CELL;

      if (st.hitFlash > 0.01) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.fillRect(px + 1, py + 1, pw - 2, ph - 2);
      }

      if (st.hp < st.maxHp) {
        const bw = Math.max(16, pw - 4);
        const bx = st.cx - bw / 2;
        const by = py - 4.5;
        ctx.fillStyle = 'rgba(2, 6, 23, 0.92)';
        ctx.fillRect(bx - 0.6, by - 0.6, bw + 1.2, 3.8);
        const ratio = Math.max(0, st.hp / st.maxHp);
        ctx.fillStyle = ratio < 0.35 ? '#FB7185' : '#34D399';
        ctx.fillRect(bx, by, bw * ratio, 2.6);
      }
    }

    // 5. Dynamic Structures ONLY (live turrets with rotating barrels, Command Center, untriggered traps)
    for (const st of this.dynamicStructures) {
      if (!st.alive) continue;
      const px = BD_OFFSET_X + st.gx * BD_CELL;
      const py = BD_OFFSET_Y + st.gy * BD_CELL;
      const pw = st.w * BD_CELL;
      const ph = st.h * BD_CELL;

      // Golden overdrive aura around firing turrets
      if (this.overdriveActiveTimer > 0 && st.isDefense) {
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(st.cx, st.cy, Math.max(pw, ph) * 0.56, 0, Math.PI * 2);
        ctx.stroke();
      }

      drawBaseStructureCanvas(ctx, {
        defId: st.defId,
        x: px,
        y: py,
        w: pw,
        h: ph,
        level: st.level,
        time: this.elapsedSec,
        specId: st.specId,
        overclocked: st.overclocked || (this.overdriveActiveTimer > 0 && st.isDefense),
        selected: this.selectedStructureUid === st.uid,
        aimAngle: st.aimAngle,
        hitFlash: st.hitFlash,
        muzzleFlash: st.muzzleFlash,
        hasShield: st.shieldHp > 0,
        trapTriggered: st.trapTriggered,
        defenseMode: true,
      });

      // Fast translucent turret muzzle flash starburst (zero createRadialGradient!)
      if (st.isDefense && st.muzzleFlash > 0.01) {
        const mf = Math.min(1, st.muzzleFlash / 0.09);
        const dist = Math.max(pw, ph) * 0.44;
        const mx = st.cx + Math.cos(st.aimAngle) * dist;
        const my = st.cy + Math.sin(st.aimAngle) * dist;
        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(st.aimAngle);
        ctx.globalAlpha = 0.32 * mf;
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.arc(0, 0, 8.5 * mf, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = mf;
        ctx.fillStyle = '#FEF9C3';
        ctx.beginPath();
        ctx.moveTo(9 * mf, 0);
        ctx.lineTo(0, -2.5 * mf);
        ctx.lineTo(-2 * mf, 0);
        ctx.lineTo(0, 2.5 * mf);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Smart HP bar: strictly shown ONLY when structure is damaged (hp < maxHp)!
      if (!st.isTrap && st.hp < st.maxHp) {
        const bw = Math.max(16, pw - 4);
        const bx = st.cx - bw / 2;
        const by = py - 4.5;
        ctx.fillStyle = 'rgba(2, 6, 23, 0.92)';
        ctx.fillRect(bx - 0.6, by - 0.6, bw + 1.2, 3.8);
        const ratio = Math.max(0, st.hp / st.maxHp);
        ctx.fillStyle =
          st.defId === 'command_center'
            ? '#2DD4BF'
            : ratio < 0.35
              ? '#FB7185'
              : '#34D399';
        ctx.fillRect(bx, by, bw * ratio, 2.6);
      }
    }

    // 5b. Light dark smoke puffs drifting above damaged buildings (no per-puff save/restore)
    if (this.smokes.length > 0) {
      ctx.fillStyle = '#1E293B';
      for (const sm of this.smokes) {
        const p = Math.min(1, sm.timer / sm.duration);
        ctx.globalAlpha = (1 - p) * 0.42;
        ctx.beginPath();
        ctx.arc(sm.x, sm.y, sm.radius * (0.75 + p * 0.95), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // 6. Enemies (High-contrast geometric silhouettes, nose-oriented!)
    for (const e of this.enemies) {
      this.drawGeometricEnemy(ctx, e);
    }

    // 7. Guardian Exo-Unit (Commander Patrol Unit)
    if (this.heroTapMarkerTimer > 0) {
      ctx.strokeStyle = 'rgba(45, 212, 191, 0.78)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(
        this.heroTargetX,
        this.heroTargetY,
        7 + (0.45 - this.heroTapMarkerTimer) * 20,
        0,
        Math.PI * 2
      );
      ctx.stroke();
    }
    ctx.save();
    ctx.translate(this.heroX, this.heroY);
    ctx.rotate(this.heroAngle + Math.PI / 2);
    drawGuardianHeroUnit(ctx, {
      skin: getHeroSkinById(this.progress.selectedSkin),
      weaponId: this.progress.selectedWeapon,
      x: 0,
      y: 0,
      scale: 0.68,
      time: this.elapsedSec,
      barrelSpin: this.elapsedSec * 12,
      overdrive: this.overdriveActiveTimer > 0,
      thrusterPower: 0.55,
      showShadow: true,
    });
    ctx.restore();

    // 7a. Hero Synergy Link Beams (<= 3.5 cells, deployed & alive only)
    const synRender = this.getActiveHeroSynergies();
    for (const pair of synRender.pairs) {
      ctx.save();
      const grad = ctx.createLinearGradient(pair.a.x, pair.a.y, pair.b.x, pair.b.y);
      grad.addColorStop(0, pair.colorA);
      grad.addColorStop(1, pair.colorB);
      ctx.strokeStyle = grad;
      ctx.globalAlpha = 0.6 + Math.sin(this.elapsedSec * 6) * 0.22;
      ctx.lineWidth = 1.9;
      ctx.setLineDash([5, 4]);
      ctx.lineDashOffset = -this.elapsedSec * 24;
      ctx.beginPath();
      ctx.moveTo(pair.a.x, pair.a.y);
      ctx.lineTo(pair.b.x, pair.b.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 7b. Hand-Deployed Citadel Heroes (Titan, Valkyrie, Nova) + turquoise move markers + HP bars
    for (const h of this.defenseHeroes) {
      if (!h.deployed || !h.alive || h.dead) continue;

      // Turquoise dashed movement path & pulsing destination marker
      if (h.hasMoveOrder || h.moveMarkerTimer > 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(45, 212, 191, 0.88)';
        ctx.lineWidth = 1.8;
        if (h.hasMoveOrder) {
          ctx.setLineDash([4, 4]);
          ctx.lineDashOffset = -this.elapsedSec * 26;
          ctx.beginPath();
          ctx.moveTo(h.x, h.y);
          ctx.lineTo(h.targetX, h.targetY);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        const markerR = 5.5 + Math.sin(this.elapsedSec * 10) * 1.4;
        ctx.fillStyle = 'rgba(34, 211, 238, 0.22)';
        ctx.beginPath();
        ctx.arc(h.targetX, h.targetY, markerR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Crisp turquoise center dot
        ctx.fillStyle = '#5EEAD4';
        ctx.beginPath();
        ctx.arc(h.targetX, h.targetY, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Show hero attack range faintly when selected
      if (this.selectedHeroUid === h.uid) {
        ctx.save();
        ctx.strokeStyle = 'rgba(45, 212, 191, 0.35)';
        ctx.lineWidth = 1.1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.rangePx, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Titan's active Energy Shield & Taunt protective dome
      if (h.kind === 'titan' && (h.damageReductionTimer > 0 || h.tauntActiveTimer > 0)) {
        ctx.save();
        const shieldPulse = 0.72 + Math.sin(this.elapsedSec * 11) * 0.22;
        ctx.strokeStyle = `rgba(251, 191, 36, ${shieldPulse})`;
        ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.radius + 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Nova's active Cryo-Impulse frosty AoE ring
      if (h.kind === 'nova' && h.skillTimer > 0) {
        ctx.save();
        const cryoPulse = 0.55 + Math.sin(this.elapsedSec * 9) * 0.25;
        ctx.strokeStyle = `rgba(103, 232, 249, ${cryoPulse})`;
        ctx.fillStyle = 'rgba(56, 189, 248, 0.1)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([5, 4]);
        ctx.lineDashOffset = -this.elapsedSec * 20;
        ctx.beginPath();
        ctx.arc(h.x, h.y, 4.2 * BD_CELL, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Brief landing scale pop right after drop-pod deployment
      ctx.save();
      if (h.deployAnimTimer > 0) {
        const pop = 1 + (h.deployAnimTimer / 0.55) * 0.32;
        ctx.translate(h.x, h.y);
        ctx.scale(pop, pop);
        ctx.translate(-h.x, -h.y);
      }

      drawCitadelHeroUnit(ctx, {
        kind: h.kind,
        x: h.x,
        y: h.y,
        r: h.radius,
        angle: h.angle,
        time: this.elapsedSec,
        hitFlash: h.hitFlash,
        shieldHp: h.shieldHp,
        selected: this.selectedHeroUid === h.uid,
        novaAuraTimer: 0,
        muzzleFlash: h.muzzleFlash,
      });
      ctx.restore();

      // Hero HP & Shield Bar (always cleanly visible below deployed hero)
      const bw = 26;
      const bx = h.x - bw / 2;
      const by = h.y + h.radius + 4;
      ctx.fillStyle = 'rgba(2, 6, 23, 0.92)';
      ctx.fillRect(bx - 0.6, by - 0.6, bw + 1.2, 4.0);
      ctx.fillStyle = h.hp / h.maxHp < 0.35 ? '#FB7185' : '#34D399';
      ctx.fillRect(bx, by, bw * Math.max(0, h.hp / h.maxHp), 2.8);
      if (h.shieldHp > 0 && h.maxShieldHp > 0) {
        ctx.fillStyle = '#38BDF8';
        ctx.fillRect(bx, by - 2.3, bw * Math.min(1, h.shieldHp / h.maxShieldHp), 1.6);
      }
    }

    // 8. Juicy Glowing Projectiles with Crisp Tracers (zero shadowBlur)
    if (this.projectiles.length > 0) {
      ctx.lineCap = 'round';
      for (const p of this.projectiles) {
        if (p.fromEnemy) {
          drawEnemyProjectile(ctx, {
            kind: p.radius >= 3.8 ? 'rocket' : 'plasma',
            x: p.x,
            y: p.y,
            vx: p.vx,
            vy: p.vy,
            color: p.color,
            radius: p.radius * 1.4,
            time: this.elapsedSec,
          });
          continue;
        }
        const trailMult = p.homing ? 0.036 : 0.024;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.radius * (p.homing ? 1.85 : 1.65);
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.moveTo(p.prevX - p.vx * trailMult, p.prevY - p.vy * trailMult);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();

        ctx.globalAlpha = 1;
        ctx.fillStyle = p.coreColor;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * 0.85, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // 9. Combat Effects (Tracers, Beams, Drop-Pods, Evac Beams, Orbital Pillars, Shockwaves)
    for (const ef of this.effects) {
      const progress = Math.min(1, ef.timer / ef.duration);
      const alpha = Math.max(0, 1 - progress);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (ef.kind === 'ring') {
        ctx.strokeStyle = ef.color;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, ef.radius * (0.25 + 0.75 * progress), 0, Math.PI * 2);
        ctx.stroke();
      } else if (ef.kind === 'vortex') {
        ctx.strokeStyle = ef.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, ef.radius * (1 - progress * 0.72), 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = `${ef.color}33`;
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, ef.radius * (1 - progress * 0.65), 0, Math.PI * 2);
        ctx.fill();
      } else if (ef.kind === 'drop_pod') {
        // High-impact orbital drop beam + landing energy flare
        const colW = ef.radius * 0.48 * (1 - progress * 0.55);
        const grad = ctx.createLinearGradient(ef.x - colW, ef.y, ef.x + colW, ef.y);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(0.5, ef.color);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(ef.x - colW, ef.y - 240, colW * 2, 244);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(ef.x - colW * 0.28, ef.y - 240, colW * 0.56, 244);
        ctx.strokeStyle = ef.color;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, ef.radius * (0.3 + progress * 1.1), 0, Math.PI * 2);
        ctx.stroke();
      } else if (ef.kind === 'evac_beam') {
        // Crimson emergency extraction pillar when a Hero falls permanently
        const w = ef.radius * 0.55 * (1 - progress * 0.45);
        const grad = ctx.createLinearGradient(ef.x - w, ef.y, ef.x + w, ef.y);
        grad.addColorStop(0, 'rgba(244,63,94,0)');
        grad.addColorStop(0.5, '#FB7185');
        grad.addColorStop(1, 'rgba(244,63,94,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(ef.x - w, ef.y - 220, w * 2, 224);
        ctx.fillStyle = '#FFE4E6';
        ctx.fillRect(ef.x - w * 0.22, ef.y - 220, w * 0.44, 224);
      } else if (ef.kind === 'pillar') {
        const w = ef.radius * (1 - progress * 0.35);
        const grad = ctx.createLinearGradient(ef.x - w, ef.y, ef.x + w, ef.y);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(0.5, ef.color);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(ef.x - w, ef.y - 260, w * 2, 265);
        ctx.fillStyle = ef.coreColor || '#FFFFFF';
        ctx.fillRect(ef.x - w * 0.25, ef.y - 260, w * 0.5, 265);
      } else if ((ef.kind === 'beam' || ef.kind === 'tracer') && ef.x2 !== undefined && ef.y2 !== undefined) {
        ctx.lineCap = 'round';
        ctx.strokeStyle = ef.color;
        ctx.lineWidth = ef.radius * 2.3;
        ctx.globalAlpha = alpha * 0.48;
        ctx.beginPath();
        ctx.moveTo(ef.x, ef.y);
        ctx.lineTo(ef.x2, ef.y2);
        ctx.stroke();

        ctx.strokeStyle = ef.coreColor || ef.color;
        ctx.lineWidth = ef.radius * 1.1;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.moveTo(ef.x, ef.y);
        ctx.lineTo(ef.x2, ef.y2);
        ctx.stroke();
      } else if (ef.kind === 'flash') {
        ctx.fillStyle = ef.color;
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, ef.radius * alpha, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 10. Crisp Impact Sparks (zero per-spark save/restore)
    if (this.sparks.length > 0) {
      ctx.lineCap = 'round';
      for (const sp of this.sparks) {
        ctx.globalAlpha = Math.max(0, 1 - sp.timer / sp.duration);
        ctx.strokeStyle = sp.color;
        ctx.lineWidth = sp.size * 1.15;
        ctx.beginPath();
        ctx.moveTo(sp.x, sp.y);
        ctx.lineTo(sp.x - sp.vx * 0.036, sp.y - sp.vy * 0.036);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    // 11. Active Skill Targeting Reticle (during 0.2x Slow-Mo!)
    if (this.pendingSkillId) {
      const sk = this.skills.find((s) => s.id === this.pendingSkillId);
      if (sk) {
        const r = sk.radiusPx;
        ctx.save();
        ctx.beginPath();
        ctx.arc(this.aimWorldX, this.aimWorldY, r, 0, Math.PI * 2);
        ctx.fillStyle = `${sk.accent}24`;
        ctx.fill();
        ctx.strokeStyle = sk.accent;
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 5]);
        ctx.lineDashOffset = -performance.now() * 0.03;
        ctx.stroke();
        ctx.setLineDash([]);

        // Inner crosshairs
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(this.aimWorldX - 10, this.aimWorldY);
        ctx.lineTo(this.aimWorldX + 10, this.aimWorldY);
        ctx.moveTo(this.aimWorldX, this.aimWorldY - 10);
        ctx.lineTo(this.aimWorldX, this.aimWorldY + 10);
        ctx.stroke();
        ctx.restore();
      }
    } else if (this.deployingHeroUid) {
      // 11b. Hero Hand-Deployment Drop-Zone Preview Reticle
      const dh = this.defenseHeroes.find((h) => h.uid === this.deployingHeroUid);
      if (dh) {
        const blocked = this.isPointBlockedBySolidStructure(this.aimWorldX, this.aimWorldY, 10);
        const col = blocked ? '#FB7185' : dh.accent;
        const pulseR = 14 + Math.sin(performance.now() * 0.008) * 2.5;
        ctx.save();
        ctx.beginPath();
        ctx.arc(this.aimWorldX, this.aimWorldY, pulseR, 0, Math.PI * 2);
        ctx.fillStyle = blocked ? 'rgba(251, 113, 133, 0.18)' : `${dh.accent}26`;
        ctx.fill();
        ctx.strokeStyle = col;
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.lineDashOffset = -performance.now() * 0.025;
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(this.aimWorldX - 7, this.aimWorldY);
        ctx.lineTo(this.aimWorldX + 7, this.aimWorldY);
        ctx.moveTo(this.aimWorldX, this.aimWorldY - 7);
        ctx.lineTo(this.aimWorldX, this.aimWorldY + 7);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 12. Floating Crits, Skill Impacts & Wave Announcements (zero per-note save/restore)
    if (this.notes.length > 0) {
      ctx.textAlign = 'center';
      for (const n of this.notes) {
        ctx.globalAlpha = Math.max(0, 1 - n.timer / n.duration);
        ctx.font = `800 ${n.size}px "JetBrains Mono", sans-serif`;
        ctx.fillStyle = 'rgba(2, 6, 23, 0.88)';
        ctx.fillText(n.text, n.x + 0.8, n.y + 0.8);
        ctx.fillStyle = n.color;
        ctx.fillText(n.text, n.x, n.y);
      }
      ctx.globalAlpha = 1;
    }

    ctx.restore(); // end camera transform

    // Screen-space pulsing red edge arrows for pre-wave breach warnings
    this.drawScreenEdgeBreachWarnings(ctx);

    // Screen-space slow-mo tactical vignette when aiming a skill
    if (this.pendingSkillId) {
      const vig = ctx.createRadialGradient(
        this.viewW / 2,
        this.viewH / 2,
        Math.min(this.viewW, this.viewH) * 0.3,
        this.viewW / 2,
        this.viewH / 2,
        Math.max(this.viewW, this.viewH) * 0.72
      );
      vig.addColorStop(0, 'rgba(6, 182, 212, 0)');
      vig.addColorStop(1, 'rgba(6, 182, 212, 0.22)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
    }

    ctx.restore();
  }
}
