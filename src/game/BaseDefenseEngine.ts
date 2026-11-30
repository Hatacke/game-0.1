import { soundEngine } from '../audio/soundEngine';
import { getSkillById, getSkillCooldownForLevel } from '../data/campaign';
import {
  getGridStructureById,
  getUnlockedBounds,
  GRID_SIZE,
  isItemOverclocked,
} from '../data/baseGridConfig';
import {
  BaseDefenseOutcome,
  BaseGridItem,
  GridStructureId,
  PlayerProgress,
  SkillId,
} from '../types/game';
import { drawBaseStructureCanvas } from '../render/baseBuildingsRenderer';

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
  hp: number;
  maxHp: number;
  shieldHp: number;
  maxShieldHp: number;
  alive: boolean;
  isWall: boolean;
  isTrap: boolean;
  trapTriggered: boolean;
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
  burnTimer: number;
  vulnTimer: number;
  jumpCd: number;
  summonCd: number;
  wallMult: number;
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
  life: number;
}

interface VisualEffect {
  kind: 'ring' | 'beam' | 'flash' | 'tracer' | 'pillar' | 'vortex';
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
  battleGold: number;
  repairCost: number;
  damagedStructuresCount: number;
  skills: BaseDefenseSkillHud[];
  pendingSkillId: SkillId | null;
  waveTelegraphSec: number;
  breachDirections: string[];
  focusedEnemy: { name: string; hp: number; maxHp: number } | null;
  selectedTurret: { name: string; level: number; rangeCells: number; dps: number } | null;
  cameraZoom: number;
  boss: { name: string; hp: number; maxHp: number } | null;
  elapsedSec: number;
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
    damage: 11,
    attackRate: 1.25,
    range: 14,
    radius: 7.5,
    gold: 9,
    color: '#FB923C',
    accent: '#FEF08A',
    wallMult: 1,
  },
  shieldbearer: {
    name: 'Щитоносец',
    hp: 138,
    shield: 75,
    speed: Math.round(29 * SPEED_REDUCTION),
    damage: 14,
    attackRate: 0.9,
    range: 16,
    radius: 9.5,
    gold: 15,
    color: '#38BDF8',
    accent: '#BAE6FD',
    wallMult: 1,
  },
  sapper: {
    name: 'Сапёр',
    hp: 86,
    shield: 0,
    speed: Math.round(36 * SPEED_REDUCTION),
    damage: 28,
    attackRate: 0.95,
    range: 14,
    radius: 8.5,
    gold: 14,
    color: '#F43F5E',
    accent: '#FDA4AF',
    wallMult: 2.35,
  },
  phase_jumper: {
    name: 'Фазовый прыгун',
    hp: 96,
    shield: 24,
    speed: Math.round(44 * SPEED_REDUCTION),
    damage: 18,
    attackRate: 1.15,
    range: 16,
    radius: 8.2,
    gold: 18,
    color: '#C084FC',
    accent: '#F5D0FE',
    wallMult: 1,
  },
  juggernaut: {
    name: 'Джаггернаут',
    hp: 340,
    shield: 40,
    speed: Math.round(23 * SPEED_REDUCTION),
    damage: 36,
    attackRate: 0.72,
    range: 20,
    radius: 12.2,
    gold: 30,
    color: '#EF4444',
    accent: '#FCA5A5',
    wallMult: 1.6,
  },
  boss: {
    name: 'Осадный Титан',
    hp: 980,
    shield: 260,
    speed: Math.round(21 * SPEED_REDUCTION),
    damage: 52,
    attackRate: 0.85,
    range: 30,
    radius: 17.5,
    gold: 95,
    color: '#F43F5E',
    accent: '#FDE047',
    wallMult: 1.85,
  },
};

const EDGE_LABELS: Record<'N' | 'S' | 'W' | 'E', string> = {
  N: 'Север',
  S: 'Юг',
  W: 'Запад',
  E: 'Восток',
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
  private notes: FloatingNote[] = [];
  private nextEnemyId = 1;

  // Flow field toward Command Center
  private flowField: number[][] = [];
  private flowDirty = true;

  // Hero Sentinel Drone
  private heroX = BD_WORLD_W / 2;
  private heroY = BD_WORLD_H / 2 + 28;
  private heroTargetX = BD_WORLD_W / 2;
  private heroTargetY = BD_WORLD_H / 2 + 28;
  private heroAngle = -Math.PI / 2;
  private heroFireCd = 0;
  private heroDamage = 26;
  private heroTapMarkerTimer = 0;

  // Interactive Combat Controls
  private battleGold = 35;
  private repairUses = 0;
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

  constructor(
    canvas: HTMLCanvasElement,
    progress: PlayerProgress,
    onHud: (hud: BaseDefenseHud) => void,
    onFinish: (outcome: BaseDefenseOutcome) => void
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    this.ctx = ctx;
    this.progress = progress;
    this.onHud = onHud;
    this.onFinish = onFinish;

    this.siegeLevel = Math.max(1, progress.base?.siegeLevel || 1);
    this.expansionStage = Math.max(0, Math.min(4, progress.base?.expansionStage ?? 0));
    this.totalWaves = this.siegeLevel % 3 === 0 ? 4 : 3;

    this.initSkills();
    this.initStructures();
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
    this.heroDamage = Math.round(28 * (1 + attackLv * 0.14 + weaponForgeLv * 0.08));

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
      const maxCd = Math.max(4, getSkillCooldownForLevel(def, level));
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
    const placed: BaseGridItem[] = this.progress.base?.gridItems || [];
    const reactors = placed.filter((s) => s.defId === 'energy_reactor');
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
      const overclocked = isItemOverclocked(ps) || nearReactor;

      const levelScale = 1 + (ps.level - 1) * 0.28;
      let hp = Math.round((def.hpBase + (ps.level - 1) * def.hpPerLevel) * hpUpgradeBonus);
      let damage = def.attackDamage ? Math.round(def.attackDamage * levelScale) : 0;
      let fireRate = def.attackRate || 0;
      let rangeCells = def.attackRange || 0;
      let splashRadius = def.splashRadius ? def.splashRadius * BD_CELL : ps.defId === 'mortar_battery' ? 40 : 0;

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
        if (ps.specId === 'a') splashRadius = 48;
        if (ps.specId === 'b') {
          damage *= 1.35;
          splashRadius = 56;
        }
      } else if (ps.defId === 'energy_wall' && ps.specId === 'b') {
        hp = Math.round(hp * 1.5);
      }

      if (overclocked && (damage > 0 || ps.defId === 'dome_generator')) {
        fireRate *= 1.25;
        damage *= 1.15;
      }

      const isDefense =
        ps.defId === 'turret_perimeter' ||
        ps.defId === 'laser_tower' ||
        ps.defId === 'mortar_battery' ||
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
        hp,
        maxHp: hp,
        shieldHp: 0,
        maxShieldHp: 0,
        alive: true,
        isWall: ps.defId === 'energy_wall',
        isTrap: ps.defId === 'emp_mine' || ps.defId === 'cryo_trap',
        trapTriggered: false,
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
    const domes = this.structures.filter((s) => s.defId === 'dome_generator');
    for (const dome of domes) {
      const domeRadius = (dome.specId === 'b' ? 3.3 : 2.6) * BD_CELL;
      const shieldBonus = Math.round(
        (240 + dome.level * 120) * (dome.specId === 'b' ? 1.45 : 1.0)
      );
      for (const st of this.structures) {
        if (st.isTrap) continue;
        if (Math.hypot(st.cx - dome.cx, st.cy - dome.cy) <= domeRadius) {
          st.maxShieldHp += shieldBonus;
          st.shieldHp += shieldBonus;
        }
      }
    }
  }

  // ============================================================================
  // CAMERA & VIEWPORT CONTROLS
  // ============================================================================

  public resize(cssW: number, cssH: number, snapCamera = false) {
    if (cssW <= 10 || cssH <= 10) return;
    this.viewW = cssW;
    this.viewH = cssH;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);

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
    this.emitHud();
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
        const simScale = this.pendingSkillId ? 0.2 : this.speedMult;
        this.update(rawDt * simScale, rawDt);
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
    if (!this.pendingSkillId) return;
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

    // 2. Check tap on an enemy -> Focus Fire lock!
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
      this.effects.push({
        kind: 'ring',
        x: hitEnemy.x,
        y: hitEnemy.y,
        radius: hitEnemy.radius + 16,
        color: '#F43F5E',
        timer: 0,
        duration: 0.35,
      });
      this.notes.push({
        x: hitEnemy.x,
        y: hitEnemy.y - hitEnemy.radius - 10,
        text: 'ФОКУС ОГНЯ',
        color: '#FDA4AF',
        size: 10,
        timer: 0,
        duration: 0.75,
      });
      soundEngine.uiClick();
      this.emitHud();
      return;
    }

    // 3. Check tap on a defensive structure / turret -> toggle its attack range circle!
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

    // 4. Tap empty ground -> move Hero Sentinel Drone & clear turret selection
    this.selectedStructureUid = null;
    this.heroTargetX = wx;
    this.heroTargetY = wy;
    this.heroTapMarkerTimer = 0.45;
    this.emitHud();
  }

  public getRepairCost(): number {
    return Math.min(120, 45 + this.repairUses * 15);
  }

  public triggerEmergencyRepair(): boolean {
    if (this.ended || this.paused) return false;
    const cost = this.getRepairCost();
    const damaged = this.structures.filter((s) => s.alive && !s.isTrap && s.hp < s.maxHp);
    if (this.battleGold < cost || damaged.length === 0) return false;

    this.battleGold -= cost;
    this.repairUses += 1;

    for (const st of damaged) {
      st.hp = Math.min(st.maxHp, st.hp + st.maxHp * 0.2);
      this.spawnSparks(st.cx, st.cy, '#34D399', 4, 48);
    }

    const cc = this.structures.find((s) => s.defId === 'command_center');
    const rx = cc ? cc.cx : BD_WORLD_W / 2;
    const ry = cc ? cc.cy : BD_WORLD_H / 2;
    this.effects.push({
      kind: 'ring',
      x: rx,
      y: ry,
      radius: 210,
      color: '#34D399',
      timer: 0,
      duration: 0.7,
    });
    this.notes.push({
      x: rx,
      y: ry - 22,
      text: `РЕМОНТ +20% (${damaged.length})`,
      color: '#6EE7B7',
      size: 12,
      timer: 0,
      duration: 1.15,
    });
    soundEngine.medicHeal();
    this.emitHud();
    return true;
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
    const skillMetaMult = 1 + (this.progress.metaUpgrades?.skillPower || 0) * 0.1;
    const powerScale = (1 + (sk.level - 1) * 0.24) * (1 + (this.siegeLevel - 1) * 0.14) * skillMetaMult;
    const radius = sk.radiusPx;
    const baseSkillDmg = Math.round(115 * powerScale);
    this.shakeTimer = 0.22;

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
      const dmg = Math.round(baseSkillDmg * 1.55);
      for (const e of [...this.enemies]) {
        if (Math.hypot(e.x - wx, e.y - wy) <= radius) {
          this.damageEnemy(e, dmg, true, sk.accent);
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
      const dmg = Math.round(baseSkillDmg * 1.15);
      for (const e of [...this.enemies]) {
        const d = Math.hypot(e.x - wx, e.y - wy);
        if (d <= radius * 1.15) {
          // Pull enemies tightly toward singularity core
          e.x += (wx - e.x) * 0.68;
          e.y += (wy - e.y) * 0.68;
          e.stunTimer = Math.max(e.stunTimer, e.isBoss ? 1.1 : 2.1);
          this.damageEnemy(e, dmg, true, sk.accent);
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
      const dmg = Math.round(baseSkillDmg * 0.9);
      for (const e of [...this.enemies]) {
        if (Math.hypot(e.x - wx, e.y - wy) <= radius) {
          e.stunTimer = Math.max(e.stunTimer, e.isBoss ? 1.2 : 2.9);
          e.slowTimer = Math.max(e.slowTimer, 5.2);
          e.vulnTimer = Math.max(e.vulnTimer, 4.5);
          this.damageEnemy(e, dmg, true, sk.accent);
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
      // Shield & heal nearby structures AND damage nearby enemies
      for (const st of this.structures) {
        if (!st.alive || st.isTrap) continue;
        if (Math.hypot(st.cx - wx, st.cy - wy) <= radius * 1.15) {
          st.hp = Math.min(st.maxHp, st.hp + st.maxHp * 0.16);
          const shieldAdd = Math.round(140 * powerScale);
          st.maxShieldHp = Math.max(st.maxShieldHp, st.shieldHp + shieldAdd);
          st.shieldHp += shieldAdd;
          this.spawnSparks(st.cx, st.cy, sk.accent, 4, 42);
        }
      }
      const dmg = Math.round(baseSkillDmg * 0.95);
      for (const e of [...this.enemies]) {
        if (Math.hypot(e.x - wx, e.y - wy) <= radius) {
          this.damageEnemy(e, dmg, true, sk.accent);
        }
      }
    } else {
      // High-impact tactical shockwave / assault / automation / tactics / quantum blast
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
      const dmg = Math.round(baseSkillDmg * 1.25);
      for (const e of [...this.enemies]) {
        const d = Math.hypot(e.x - wx, e.y - wy);
        if (d <= radius) {
          // Knockback outward
          const ang = Math.atan2(e.y - wy, e.x - wx);
          const push = e.isBoss ? 8 : 22;
          e.x = Math.max(8, Math.min(BD_WORLD_W - 8, e.x + Math.cos(ang) * push));
          e.y = Math.max(8, Math.min(BD_WORLD_H - 8, e.y + Math.sin(ang) * push));
          e.vulnTimer = Math.max(e.vulnTimer, 4.0);
          this.damageEnemy(e, dmg, true, sk.accent);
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

    for (let step = 0; step < 26; step++) {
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
    const baseCount = 5 + lv * 2 + w * 2;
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

    // 3.0 seconds pre-wave breach telegraph!
    this.waveTelegraphTimer = 3.0;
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
    const lvScale = 1 + (this.siegeLevel - 1) * 0.21;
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
      attackCd: 0.25,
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

    // Update Hero Sentinel Drone
    this.updateHeroDrone(dt);

    // Update Enemies
    this.updateEnemies(dt);

    // Update Projectiles
    this.updateProjectiles(dt);

    // Update Effects, Sparks & Floating Notes
    for (let i = this.effects.length - 1; i >= 0; i--) {
      this.effects[i].timer += dt;
      if (this.effects[i].timer >= this.effects[i].duration) {
        this.effects.splice(i, 1);
      }
    }
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.timer += dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vx *= 0.9;
      sp.vy *= 0.9;
      if (sp.timer >= sp.duration) this.sparks.splice(i, 1);
    }
    for (let i = this.notes.length - 1; i >= 0; i--) {
      this.notes[i].timer += dt;
      this.notes[i].y -= 18 * dt;
      if (this.notes[i].timer >= this.notes[i].duration) {
        this.notes.splice(i, 1);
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
    if (this.hudThrottle >= 0.1) {
      this.hudThrottle = 0;
      this.emitHud();
    }
  }

  private findTurretTarget(st: RuntimeStructure): RuntimeEnemy | null {
    // 1. Focus Fire priority: if focused enemy is inside turret range, lock immediately!
    if (this.focusedEnemyId !== null) {
      const focused = this.enemies.find((e) => e.id === this.focusedEnemyId);
      if (focused && Math.hypot(focused.x - st.cx, focused.y - st.cy) <= st.rangePx + focused.radius) {
        return focused;
      }
    }

    // 2. Otherwise prioritize closest enemy to this turret
    let target: RuntimeEnemy | null = null;
    let bestDist = Infinity;
    for (const e of this.enemies) {
      const d = Math.hypot(e.x - st.cx, e.y - st.cy);
      if (d <= st.rangePx + e.radius && d < bestDist) {
        bestDist = d;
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

      // Dome generator passive shield recharge
      if (st.defId === 'dome_generator') {
        const domeRadius = (st.specId === 'b' ? 3.3 : 2.6) * BD_CELL;
        for (const other of this.structures) {
          if (!other.alive || other.isTrap || other.maxShieldHp <= 0) continue;
          if (Math.hypot(other.cx - st.cx, other.cy - st.cy) <= domeRadius) {
            other.shieldHp = Math.min(other.maxShieldHp, other.shieldHp + 11 * dt);
          }
        }
      }

      // Traps (EMP mine & Cryo trap)
      if (st.isTrap && !st.trapTriggered) {
        const triggerEnemy = this.enemies.find((e) => Math.hypot(e.x - st.cx, e.y - st.cy) <= 18);
        if (triggerEnemy) {
          st.trapTriggered = true;
          const radius = st.defId === 'emp_mine' ? 62 : 70;
          const trapDmg = st.defId === 'emp_mine' ? 75 + st.level * 30 : 34 + st.level * 14;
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

      st.fireCd -= dt * rateMult;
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

      const critChance =
        (this.overdriveActiveTimer > 0 ? 0.24 : 0.11) +
        (this.progress.metaUpgrades?.attack || 0) * 0.012;
      const isCrit = Math.random() < critChance;
      const critMult = isCrit ? 1.65 : 1.0;

      if (st.defId === 'laser_tower') {
        if (st.laserLockTargetId === target.id) {
          st.laserRampTime = Math.min(4, st.laserRampTime + 1 / st.fireRate);
        } else {
          st.laserLockTargetId = target.id;
          st.laserRampTime = 0;
        }
        const rampMult = 1 + st.laserRampTime * (st.specId === 'a' ? 0.52 : 0.3);
        const dmg = Math.round(st.damage * rampMult * critMult);
        this.damageEnemy(target, dmg, isCrit, '#38BDF8');

        // Crisp multi-layer glowing laser beam
        this.effects.push({
          kind: 'beam',
          x: mx,
          y: my,
          x2: target.x,
          y2: target.y,
          radius: isCrit ? 3.2 : 2.3,
          color: this.overdriveActiveTimer > 0 ? '#FACC15' : '#22D3EE',
          coreColor: '#F0F9FF',
          timer: 0,
          duration: 0.17,
        });

        // Spec B prism beam chains to secondary enemy
        if (st.specId === 'b') {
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

    const rateMult = this.overdriveActiveTimer > 0 ? 1.6 : 1.0;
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

  private updateEnemies(dt: number) {
    const cc = this.structures.find((s) => s.defId === 'command_center');
    if (!cc) return;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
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
            radius: 2.2,
            color: '#C084FC',
            coreColor: '#F5D0FE',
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
              radius: 6.5,
              hp: Math.round(tpl.hp * lvScale * 0.72),
              maxHp: Math.round(tpl.hp * lvScale * 0.72),
              shield: 0,
              maxShield: 0,
              speed: tpl.speed,
              damage: Math.round(tpl.damage * 0.8),
              attackRate: 1.2,
              attackCd: 0.4,
              rangePx: 14,
              goldValue: 5,
              isBoss: false,
              color: '#FDBA74',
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

      // Check adjacent structure in attack range
      let blockingTarget: RuntimeStructure | null = null;
      let bestBlockDist = Infinity;
      for (const st of this.structures) {
        if (!st.alive || st.isTrap) continue;
        const halfW = (st.w * BD_CELL) / 2;
        const halfH = (st.h * BD_CELL) / 2;
        const dx = Math.max(0, Math.abs(e.x - st.cx) - halfW);
        const dy = Math.max(0, Math.abs(e.y - st.cy) - halfH);
        const edgeDist = Math.hypot(dx, dy);
        if (edgeDist <= e.rangePx + e.radius * 0.5 && edgeDist < bestBlockDist) {
          bestBlockDist = edgeDist;
          blockingTarget = st;
        }
      }

      if (blockingTarget) {
        const aimToBlock = Math.atan2(blockingTarget.cy - e.y, blockingTarget.cx - e.x);
        e.headingAngle = lerpAngle(e.headingAngle, aimToBlock, dt * 12);
        e.attackCd -= dt;
        if (e.attackCd <= 0) {
          e.attackCd = 1 / e.attackRate;
          const dmg = Math.round(e.damage * (blockingTarget.isWall ? e.wallMult : 1));
          this.damageStructure(blockingTarget, dmg, e);
        }
        continue;
      }

      // Follow flow field toward Command Center
      const gx = Math.floor((e.x - BD_OFFSET_X) / BD_CELL);
      const gy = Math.floor((e.y - BD_OFFSET_Y) / BD_CELL);
      let moveAngle = Math.atan2(cc.cy - e.y, cc.cx - e.x);

      if (gx >= 0 && gx < GRID_SIZE && gy >= 0 && gy < GRID_SIZE && this.flowField[gy]) {
        let bestVal = this.flowField[gy][gx];
        let bestNx = gx;
        let bestNy = gy;
        for (const [ox, oy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
          [1, 1],
          [-1, 1],
          [1, -1],
          [-1, -1],
        ]) {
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
          moveAngle = Math.atan2(ty - e.y, tx - e.x);
        }
      }

      const spd = e.speed * (e.slowTimer > 0 ? 0.5 : 1);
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
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;

      if (p.life <= 0 || p.x < -30 || p.x > BD_WORLD_W + 30 || p.y < -30 || p.y > BD_WORLD_H + 30) {
        this.projectiles.splice(i, 1);
        continue;
      }

      if (!p.fromEnemy) {
        let hitEnemy: RuntimeEnemy | null = null;
        for (const e of this.enemies) {
          if (Math.hypot(e.x - p.x, e.y - p.y) <= e.radius + p.radius + 3.5) {
            hitEnemy = e;
            break;
          }
        }
        if (hitEnemy) {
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
            this.spawnSparks(p.x, p.y, p.color, 6, 75);
            for (const e of [...this.enemies]) {
              if (Math.hypot(e.x - p.x, e.y - p.y) <= p.splash) {
                this.damageEnemy(e, p.damage, p.isCrit, p.color);
              }
            }
          } else {
            this.damageEnemy(hitEnemy, p.damage, p.isCrit, p.color);
          }
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  private spawnSparks(x: number, y: number, color: string, count: number, speed = 72) {
    if (this.sparks.length > 140) return;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.45 + Math.random() * 0.75);
      this.sparks.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        color: i === 0 ? '#FFFFFF' : color,
        size: 1.4 + Math.random() * 1.4,
        timer: 0,
        duration: 0.16 + Math.random() * 0.14,
      });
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

    const amount = enemy.vulnTimer > 0 ? rawAmount * 1.3 : rawAmount;
    if (!silentDot) {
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

    // Show floating damage numbers ONLY on crits and skill explosions (zero bullet spam!)
    if (showDamageNumber && amount >= 10) {
      this.notes.push({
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

      this.battleGold += enemy.goldValue;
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
    st.hitFlash = 0.12;
    let rem = amount;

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

    if (st.hp <= 0) {
      st.hp = 0;
      st.alive = false;
      this.flowDirty = true;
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
    const lab = this.structures.find((s) => s.defId === 'synthesis_lab');
    const techMult = (1 + radarLv * 0.1) * (lab?.specId === 'b' ? 1.2 : 1.0);

    const lv = this.siegeLevel;
    const rewardRatio = victory ? 1 : 0.25;
    const alloyEarned = Math.round((32 + lv * 12) * rewardRatio);
    const techDataEarned = Math.round((16 + lv * 7) * techMult * rewardRatio);
    const nanitesEarned = Math.round((10 + lv * 4) * rewardRatio);
    const crystalsEarned = Math.round((20 + Math.min(60, lv * 5)) * rewardRatio);
    const swarmCoresEarned = victory && lv % 3 === 0 ? (lv >= 9 ? 2 : 1) : 0;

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
      battleGold: this.battleGold,
      repairCost: this.getRepairCost(),
      damagedStructuresCount: nonTrap.filter((s) => s.alive && s.hp < s.maxHp).length,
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
      waveTelegraphSec: this.waveTelegraphActive ? Math.max(0, this.waveTelegraphTimer) : 0,
      breachDirections: this.breachPoints.map((b) => b.label),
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
    const fill = flash ? '#FFFFFF' : e.color;
    const accent = flash ? '#FFFFFF' : e.accent;
    const stroke = e.stunTimer > 0 ? '#FACC15' : e.slowTimer > 0 ? '#67E8F9' : '#090E1A';

    ctx.save();
    ctx.translate(e.x, e.y);

    // Subtle ground contact shadow
    ctx.fillStyle = 'rgba(2, 6, 23, 0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 2.2, r * 0.9, r * 0.65, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(e.headingAngle);

    switch (e.kind) {
      case 'scout': {
        // Sharp swept dart triangle with twin tail wings
        ctx.fillStyle = fill;
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(r * 1.32, 0);
        ctx.lineTo(-r * 0.92, -r * 0.95);
        ctx.lineTo(-r * 0.45, 0);
        ctx.lineTo(-r * 0.92, r * 0.95);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Cockpit stripe / engine glint
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.moveTo(r * 0.62, 0);
        ctx.lineTo(-r * 0.12, -r * 0.28);
        ctx.lineTo(-r * 0.12, r * 0.28);
        ctx.closePath();
        ctx.fill();
        break;
      }

      case 'shieldbearer': {
        // Armored Hexagon hull
        ctx.fillStyle = flash ? '#FFFFFF' : '#1E3A5F';
        ctx.strokeStyle = fill;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (Math.PI / 3) * k;
          const px = Math.cos(a) * r;
          const py = Math.sin(a) * r;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Inner tactical chevron
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.moveTo(r * 0.55, 0);
        ctx.lineTo(-r * 0.28, -r * 0.42);
        ctx.lineTo(-r * 0.1, 0);
        ctx.lineTo(-r * 0.28, r * 0.42);
        ctx.closePath();
        ctx.fill();

        // Glowing cyan front energy shield arc (stronger when shield > 0)
        ctx.strokeStyle = e.shield > 0 ? '#67E8F9' : 'rgba(56, 189, 248, 0.35)';
        ctx.lineWidth = e.shield > 0 ? 2.4 : 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.26, -0.95, 0.95);
        ctx.stroke();
        break;
      }

      case 'sapper': {
        // Spiky crimson minesaw / demolition core
        const spikes = 8;
        ctx.fillStyle = fill;
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (let k = 0; k < spikes * 2; k++) {
          const a = (Math.PI * k) / spikes + this.elapsedSec * 2.2;
          const rad = k % 2 === 0 ? r * 1.24 : r * 0.66;
          const px = Math.cos(a) * rad;
          const py = Math.sin(a) * rad;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Glowing unstable inner diamond
        const pulse = 0.72 + Math.sin(this.elapsedSec * 12) * 0.28;
        ctx.fillStyle = flash ? '#FFFFFF' : `rgba(254, 240, 138, ${pulse})`;
        ctx.beginPath();
        ctx.moveTo(r * 0.48, 0);
        ctx.lineTo(0, -r * 0.42);
        ctx.lineTo(-r * 0.48, 0);
        ctx.lineTo(0, r * 0.42);
        ctx.closePath();
        ctx.fill();
        break;
      }

      case 'phase_jumper': {
        // Angular violet diamond / twin phase wings
        ctx.fillStyle = fill;
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(r * 1.35, 0);
        ctx.lineTo(r * 0.1, -r * 0.95);
        ctx.lineTo(-r * 1.05, -r * 0.55);
        ctx.lineTo(-r * 0.52, 0);
        ctx.lineTo(-r * 1.05, r * 0.55);
        ctx.lineTo(r * 0.1, r * 0.95);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Phase blade spine
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-r * 0.35, 0);
        ctx.lineTo(r * 0.85, 0);
        ctx.stroke();
        break;
      }

      case 'juggernaut': {
        // Heavy armored trapezoidal dreadnought with twin forward cannons
        ctx.fillStyle = '#334155';
        ctx.fillRect(r * 0.35, -r * 0.65, r * 0.75, r * 0.28);
        ctx.fillRect(r * 0.35, r * 0.37, r * 0.75, r * 0.28);

        ctx.fillStyle = fill;
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(r * 1.05, -r * 0.55);
        ctx.lineTo(r * 1.05, r * 0.55);
        ctx.lineTo(-r * 0.88, r * 0.95);
        ctx.lineTo(-r * 1.08, r * 0.45);
        ctx.lineTo(-r * 1.08, -r * 0.45);
        ctx.lineTo(-r * 0.88, -r * 0.95);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Heavy armor ridge + crimson visor
        ctx.fillStyle = flash ? '#FFFFFF' : '#7F1D1D';
        ctx.fillRect(-r * 0.5, -r * 0.48, r * 0.9, r * 0.96);
        ctx.fillStyle = accent;
        ctx.fillRect(r * 0.45, -r * 0.36, r * 0.22, r * 0.72);
        break;
      }

      case 'boss': {
        // Imposing multi-layered Siege Titan hull
        // Outer swept battle wings
        ctx.fillStyle = flash ? '#FFFFFF' : '#4C0519';
        ctx.strokeStyle = fill;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(r * 1.25, 0);
        ctx.lineTo(r * 0.42, -r * 0.88);
        ctx.lineTo(-r * 0.55, -r * 1.18);
        ctx.lineTo(-r * 1.12, -r * 0.65);
        ctx.lineTo(-r * 0.82, 0);
        ctx.lineTo(-r * 1.12, r * 0.65);
        ctx.lineTo(-r * 0.55, r * 1.18);
        ctx.lineTo(r * 0.42, r * 0.88);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Second armored octagonal deck
        ctx.fillStyle = fill;
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = (Math.PI * 2 * k) / 8 + Math.PI / 8;
          const px = Math.cos(a) * r * 0.64;
          const py = Math.sin(a) * r * 0.64;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Rotating siege core prism
        ctx.save();
        ctx.rotate(this.elapsedSec * 2.5);
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.moveTo(r * 0.38, 0);
        ctx.lineTo(0, -r * 0.38);
        ctx.lineTo(-r * 0.38, 0);
        ctx.lineTo(0, r * 0.38);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // Boss shield arc when active
        if (e.shield > 0) {
          ctx.strokeStyle = 'rgba(103, 232, 249, 0.88)';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(0, 0, r * 1.25, -1.15, 1.15);
          ctx.stroke();
        }
        break;
      }
    }

    ctx.restore();

    // Status cue rings (stun / vulnerability)
    if (e.stunTimer > 0) {
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([3, 2]);
      ctx.beginPath();
      ctx.arc(e.x, e.y, r + 3.5, this.elapsedSec * 4, this.elapsedSec * 4 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Focus Fire animated lock-on reticle!
    if (this.focusedEnemyId === e.id) {
      const lockR = r + 7 + Math.sin(this.elapsedSec * 10) * 1.4;
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(this.elapsedSec * 2.2);
      ctx.strokeStyle = '#FB7185';
      ctx.lineWidth = 1.8;
      for (let q = 0; q < 4; q++) {
        const a = (Math.PI / 2) * q;
        ctx.beginPath();
        ctx.arc(0, 0, lockR, a - 0.35, a + 0.35);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (lockR - 3), Math.sin(a) * (lockR - 3));
        ctx.lineTo(Math.cos(a) * (lockR + 3.5), Math.sin(a) * (lockR + 3.5));
        ctx.stroke();
      }
      ctx.restore();
    }

    // Conditional HP bar: strictly hidden at 100% HP!
    if (e.hp < e.maxHp || (e.maxShield > 0 && e.shield < e.maxShield)) {
      const bw = Math.max(18, r * 2.25);
      const bx = e.x - bw / 2;
      const by = e.y - r - 8;
      ctx.fillStyle = 'rgba(2, 6, 23, 0.88)';
      ctx.fillRect(bx - 0.5, by - 0.5, bw + 1, 3.6);
      ctx.fillStyle = e.isBoss ? '#F43F5E' : '#FB7185';
      ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), 2.6);
      if (e.shield > 0 && e.maxShield > 0) {
        ctx.fillStyle = '#38BDF8';
        ctx.fillRect(bx, by - 2.2, bw * Math.min(1, e.shield / e.maxShield), 1.6);
      }
    }
  }

  private drawBreachTelegraphs(ctx: CanvasRenderingContext2D) {
    if (this.breachPoints.length === 0) return;
    let alpha = 0;
    if (this.waveTelegraphActive) {
      alpha = 0.72 + Math.sin(this.elapsedSec * 9) * 0.25;
    } else if (this.wavePathFadeTimer > 0) {
      alpha = (this.wavePathFadeTimer / 3.2) * 0.45;
    }
    if (alpha <= 0.02) return;

    ctx.save();
    for (const bp of this.breachPoints) {
      // Pulsing crimson dashed attack route line
      if (bp.path.length >= 2) {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = '#F43F5E';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([7, 6]);
        ctx.lineDashOffset = -this.elapsedSec * 36;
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
          ctx.moveTo(5.5, 0);
          ctx.lineTo(-3.5, -3.8);
          ctx.lineTo(-1.5, 0);
          ctx.lineTo(-3.5, 3.8);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }

      // Glowing Breach Point Portal Marker
      ctx.save();
      ctx.globalAlpha = Math.min(1, alpha * 1.15);
      const pulseR = 11 + Math.sin(this.elapsedSec * 8) * 2.5;
      const g = ctx.createRadialGradient(bp.x, bp.y, 1, bp.x, bp.y, pulseR * 1.7);
      g.addColorStop(0, 'rgba(251, 113, 133, 0.92)');
      g.addColorStop(0.5, 'rgba(244, 63, 94, 0.35)');
      g.addColorStop(1, 'rgba(244, 63, 94, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(bp.x, bp.y, pulseR * 1.7, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#FDA4AF';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(bp.x, bp.y, pulseR, 0, Math.PI * 2);
      ctx.stroke();

      // Exclamation / Breach diamond core
      ctx.fillStyle = '#FFF1F2';
      ctx.beginPath();
      ctx.moveTo(bp.x, bp.y - 5);
      ctx.lineTo(bp.x + 5, bp.y);
      ctx.lineTo(bp.x, bp.y + 5);
      ctx.lineTo(bp.x - 5, bp.y);
      ctx.closePath();
      ctx.fill();

      if (this.waveTelegraphActive) {
        ctx.font = '700 9px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#FFE4E6';
        ctx.fillText(
          `ПРОРЫВ ${this.waveTelegraphTimer.toFixed(1)}с`,
          bp.x,
          bp.y - pulseR - 5
        );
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
    ctx.fillStyle = '#060A14';
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    // Subtle radial arena depth glow
    const bgGrad = ctx.createRadialGradient(
      this.viewW / 2,
      this.viewH / 2,
      20,
      this.viewW / 2,
      this.viewH / 2,
      Math.max(this.viewW, this.viewH) * 0.65
    );
    bgGrad.addColorStop(0, '#0C1628');
    bgGrad.addColorStop(1, '#050912');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    // Camera transform: center viewport -> zoom -> pan to camX/camY
    ctx.save();
    if (this.shakeTimer > 0) {
      ctx.translate((Math.random() - 0.5) * 4.5, (Math.random() - 0.5) * 4.5);
    }
    ctx.translate(this.viewW / 2, this.viewH / 2);
    ctx.scale(this.camZoom, this.camZoom);
    ctx.translate(-this.camX, -this.camY);

    // 1. Tactical Arena Floor (near-invisible grid lines during combat: opacity 0.08)
    const bounds = getUnlockedBounds(this.expansionStage);
    const activeX = BD_OFFSET_X + bounds.min * BD_CELL;
    const activeY = BD_OFFSET_Y + bounds.min * BD_CELL;
    const activeSpan = bounds.size * BD_CELL;

    // Outer perimeter zone
    ctx.fillStyle = '#070C17';
    ctx.fillRect(BD_OFFSET_X, BD_OFFSET_Y, GRID_SIZE * BD_CELL, GRID_SIZE * BD_CELL);

    // Active unlocked base deck
    ctx.fillStyle = '#0B1323';
    ctx.fillRect(activeX, activeY, activeSpan, activeSpan);

    // Ultra-subtle grid lines (opacity 0.08) on unlocked area only
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    for (let i = bounds.min; i <= bounds.max + 1; i++) {
      const gxPx = BD_OFFSET_X + i * BD_CELL;
      ctx.moveTo(gxPx, activeY);
      ctx.lineTo(gxPx, activeY + activeSpan);
      const gyPx = BD_OFFSET_Y + i * BD_CELL;
      ctx.moveTo(activeX, gyPx);
      ctx.lineTo(activeX + activeSpan, gyPx);
    }
    ctx.stroke();

    // Subtle perimeter warning boundary
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.34)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(activeX, activeY, activeSpan, activeSpan);

    // 2. Dome Shield Radius Rings (subtle)
    for (const dome of this.structures) {
      if (!dome.alive || dome.defId !== 'dome_generator') continue;
      const rPx = (dome.specId === 'b' ? 3.3 : 2.6) * BD_CELL;
      ctx.beginPath();
      ctx.arc(dome.cx, dome.cy, rPx, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(34, 211, 238, 0.04)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.22)';
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }

    // 3. Selected Turret Attack Range Highlight Ring (tap any turret!)
    if (this.selectedStructureUid) {
      const sel = this.structures.find((s) => s.uid === this.selectedStructureUid && s.alive);
      if (sel) {
        const range =
          sel.defId === 'dome_generator'
            ? (sel.specId === 'b' ? 3.3 : 2.6) * BD_CELL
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

    // 4. Directional Breach Point Routes & Portals
    this.drawBreachTelegraphs(ctx);

    // 5. Structures (walls first so turrets & CC render cleanly on top!)
    const orderedStructures = [...this.structures].sort((a, b) => {
      if (a.isWall !== b.isWall) return a.isWall ? -1 : 1;
      if (a.isDefense !== b.isDefense) return a.isDefense ? 1 : -1;
      return 0;
    });

    for (const st of orderedStructures) {
      const px = BD_OFFSET_X + st.gx * BD_CELL;
      const py = BD_OFFSET_Y + st.gy * BD_CELL;
      const pw = st.w * BD_CELL;
      const ph = st.h * BD_CELL;

      if (!st.alive) {
        ctx.fillStyle = 'rgba(30, 41, 59, 0.28)';
        ctx.fillRect(px + 3, py + 3, pw - 6, ph - 6);
        continue;
      }

      const wallNeighbors = st.isWall
        ? {
            up: this.structures.some((o) => o.alive && o.isWall && o.gx === st.gx && o.gy === st.gy - 1),
            down: this.structures.some((o) => o.alive && o.isWall && o.gx === st.gx && o.gy === st.gy + 1),
            left: this.structures.some((o) => o.alive && o.isWall && o.gx === st.gx - 1 && o.gy === st.gy),
            right: this.structures.some((o) => o.alive && o.isWall && o.gx === st.gx + 1 && o.gy === st.gy),
          }
        : undefined;

      // Golden overdrive aura around firing turrets
      if (this.overdriveActiveTimer > 0 && st.isDefense) {
        ctx.save();
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.65)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(st.cx, st.cy, Math.max(pw, ph) * 0.56, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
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
        wallNeighbors,
        defenseMode: true,
      });

      // Conditional HP bar: strictly shown ONLY when structure is damaged (hp < maxHp)!
      if (!st.isTrap && st.hp < st.maxHp) {
        const bw = Math.max(14, pw - 4);
        const bx = st.cx - bw / 2;
        const by = py - 4;
        ctx.fillStyle = 'rgba(2, 6, 23, 0.9)';
        ctx.fillRect(bx - 0.5, by - 0.5, bw + 1, 3.6);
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

    // 6. Enemies (Stylized geometric models, nose-oriented!)
    for (const e of this.enemies) {
      this.drawGeometricEnemy(ctx, e);
    }

    // 7. Hero Sentinel Drone
    if (this.heroTapMarkerTimer > 0) {
      ctx.strokeStyle = 'rgba(45, 212, 191, 0.72)';
      ctx.lineWidth = 1.4;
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
    ctx.fillStyle = '#0F172A';
    ctx.strokeStyle = this.overdriveActiveTimer > 0 ? '#FACC15' : '#2DD4BF';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(0, -10.5);
    ctx.lineTo(8.5, 6.5);
    ctx.lineTo(0, 3);
    ctx.lineTo(-8.5, 6.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = this.overdriveActiveTimer > 0 ? '#FEF08A' : '#99F6E4';
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.lineTo(2.6, 1.5);
    ctx.lineTo(-2.6, 1.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 8. Glowing Projectiles with Motion Trails
    for (const p of this.projectiles) {
      ctx.save();
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.radius * 1.45;
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      ctx.moveTo(p.prevX - p.vx * 0.015, p.prevY - p.vy * 0.015);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();

      ctx.globalAlpha = 1;
      ctx.fillStyle = p.coreColor;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * 0.78, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 9. Combat Effects (Tracers, Beams, Orbital Pillars, Shockwave Rings, Vortexes)
    for (const ef of this.effects) {
      const progress = Math.min(1, ef.timer / ef.duration);
      const alpha = Math.max(0, 1 - progress);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (ef.kind === 'ring') {
        ctx.strokeStyle = ef.color;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, ef.radius * (0.28 + 0.72 * progress), 0, Math.PI * 2);
        ctx.stroke();
      } else if (ef.kind === 'vortex') {
        ctx.strokeStyle = ef.color;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, ef.radius * (1 - progress * 0.72), 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = `${ef.color}33`;
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, ef.radius * (1 - progress * 0.65), 0, Math.PI * 2);
        ctx.fill();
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
        ctx.lineWidth = ef.radius * 2.1;
        ctx.globalAlpha = alpha * 0.42;
        ctx.beginPath();
        ctx.moveTo(ef.x, ef.y);
        ctx.lineTo(ef.x2, ef.y2);
        ctx.stroke();

        ctx.strokeStyle = ef.coreColor || ef.color;
        ctx.lineWidth = ef.radius;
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

    // 10. Crisp Impact Sparks
    for (const sp of this.sparks) {
      const alpha = Math.max(0, 1 - sp.timer / sp.duration);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = sp.color;
      ctx.lineWidth = sp.size;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sp.x, sp.y);
      ctx.lineTo(sp.x - sp.vx * 0.032, sp.y - sp.vy * 0.032);
      ctx.stroke();
      ctx.restore();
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
    }

    // 12. Floating Crits, Skill Impacts & Wave Announcements
    ctx.textAlign = 'center';
    for (const n of this.notes) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - n.timer / n.duration);
      ctx.font = `800 ${n.size}px "JetBrains Mono", sans-serif`;
      ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
      ctx.fillText(n.text, n.x + 0.8, n.y + 0.8);
      ctx.fillStyle = n.color;
      ctx.fillText(n.text, n.x, n.y);
      ctx.restore();
    }

    ctx.restore(); // end camera transform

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
