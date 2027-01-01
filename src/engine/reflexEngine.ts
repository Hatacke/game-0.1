import { soundEngine } from '../audio/soundEngine';
import { musicEngine } from '../audio/musicEngine';
import { ReflexLevelConfig } from '../config/reflexMode';
import { isScreenShakeEnabled } from '../utils/screenShakeSettings';

export type ReflexEntityKind =
  | 'standard'
  | 'sprinter'
  | 'zigzag'
  | 'armored'
  | 'shooter'
  | 'fan_trooper'
  | 'laser_sniper'
  | 'miner'
  | 'reflector'
  | 'twin_gunner'
  | 'decoy'
  | 'chrono'
  | 'repair';

interface ReflexEntity {
  id: number;
  kind: ReflexEntityKind;
  lane: number;
  visualLane: number;
  y: number; // logical 0..1000
  speed: number; // logical units/sec
  shieldActive: boolean;
  hitFlash: number;
  age: number;
  // Zigzag phase jump state + afterimage ghost
  jumpTriggerY: number;
  jumpDirection: -1 | 0 | 1;
  jumpState: 'none' | 'telegraph' | 'done';
  jumpTimer: number;
  jumpTargetLane: number;
  afterimageLane?: number;
  afterimageTimer?: number;
  // Counter-fire / pre-fire telegraph / reflector state
  fireCd: number;
  chargeTimer: number;
  maxCharge: number;
  recoil: number;
  twinShotLeft: number;
  reflectTimer: number;
  reflectActive: boolean;
  // Динамическое притормаживание позади летящей впереди пули (0.28..1.0)
  yieldFactor: number;
}

interface ReflexEnemyBolt {
  id: number;
  lane: number;
  y: number;
  speed: number;
  color: string;
  isReflected: boolean;
  dodged: boolean;
  isBossBolt?: boolean;
  isClusterCore?: boolean;
  clusterDetonated?: boolean;
  showTrajectory?: boolean;
}

interface ReflexBoltTelegraph {
  id: number;
  lane: number;
  fromY: number;
  timer: number;
  maxTimer: number;
  color: string;
  isHeavy: boolean;
  onFire: () => void;
}

interface ReflexLaneLaser {
  id: number;
  lane: number;
  telegraphTimer: number;
  maxTelegraph: number;
  activeTimer: number;
  color: string;
  hitHero: boolean;
}

interface ReflexLaneMine {
  id: number;
  lane: number;
  y: number;
  fuseTimer: number;
  maxFuse: number;
  exploded: boolean;
}

interface ReflexBossRuntime {
  bossIndex: number;
  name: string;
  subtitle: string;
  accentColor: string;
  coreColor: string;
  lane: number;
  visualLane: number;
  y: number;
  hp: number;
  maxHp: number;
  phase: 1 | 2 | 3;
  enrageTriggered?: boolean;
  attackTimer: number;
  dodgeTimer: number;
  hitsSinceDodge: number;
  hitFlash: number;
  patternIndex: number;
  pendingActions: Array<{ delay: number; run: () => void }>;
  safeLanesHint: number[];
  safeLanesTimer: number;
  attackLabel: string;
  attackLabelTimer: number;
  exposedLanes: number[];
  exposedTimer: number;
}

interface ReflexBeam {
  lane: number;
  toLane?: number;
  fromY: number;
  toY: number;
  color: string;
  coreColor: string;
  life: number;
  maxLife: number;
  width: number;
}

interface ReflexParticle {
  x: number; // normalized 0..1 of canvas width
  y: number; // logical 0..1000
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface ReflexRing {
  x: number; // normalized 0..1
  y: number; // logical 0..1000
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
}

interface ReflexFloatText {
  x: number; // normalized 0..1
  y: number; // logical 0..1000
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface ReflexHudSnapshot {
  level: number;
  laneCount: number;
  trialFormatLabel: string;
  currentWave: number;
  totalWaves: number;
  waveBannerText: string;
  waveBannerAlpha: number;
  kills: number;
  targetKills: number;
  totalEnemiesInLevel: number;
  lives: number;
  maxLives: number;
  combo: number;
  maxCombo: number;
  flowMultiplier: number;
  flowStreak: number;
  score: number;
  accuracy: number;
  chronoRemaining: number; // seconds
  overloadRemaining: number; // seconds (x2 damage vs Boss for perfect dodges)
  overloadCharge: number; // 0..4
  rollCooldown: number;
  rollMaxCooldown: number;
  timeRemaining: number | null; // for Daily Sprint 60s
  boss: {
    name: string;
    subtitle: string;
    hp: number;
    maxHp: number;
    phase: 1 | 2 | 3;
    accentColor: string;
    coreColor: string;
    attackLabel: string;
  } | null;
  elapsedTime: number;
  status: 'playing' | 'paused' | 'victory' | 'defeat';
}

export interface ReflexRunOutcome {
  victory: boolean;
  level: number;
  kills: number;
  targetKills: number;
  livesRemaining: number;
  maxLives: number;
  maxCombo: number;
  accuracy: number;
  score: number;
  emptyTaps: number;
  decoysHit: number;
  perfectDodges: number;
  parriesCount: number;
  elapsedTime: number;
}

const LOGICAL_HEIGHT = 1000;
const HERO_Y = 898;
const BREACH_Y = 930;
const MAX_LIVES = 3;
const TAP_SHOT_COOLDOWN = 0.095;
const VICTORY_OUTRO_SEC = 1.15;
const DEFEAT_OUTRO_SEC = 0.85;
const WAVE_INTERMISSION_SEC = 1.2;
const CHRONO_DURATION = 3.5;
const CHRONO_SLOW_FACTOR = 0.55; // -45% speed
const ZIGZAG_TELEGRAPH_DURATION = 0.4;
const HERO_INVULN_DURATION = 0.95;
const OVERLOAD_DODGES_REQUIRED = 4;
const OVERLOAD_DURATION = 3.0;
// Безопасный зазор между пулей и мобом позади неё (38% высоты поля)
const SAFE_BULLET_GAP_Y = LOGICAL_HEIGHT * 0.38;
// Временное притормаживание моба позади пули до 28% от обычной скорости
const MOB_YIELD_SPEED_MULT = 0.28;
// Порог высоты поля (40%), ниже которого Босс и мобы стараются не выпускать пулю перед другим мобом
const SMART_FIRE_MOB_Y_THRESHOLD = LOGICAL_HEIGHT * 0.4;
// Краткая пауза спавна на пике плотного залпа Босса
const BOSS_VOLLEY_SPAWN_PAUSE = 0.9;

function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function isHostileKind(kind: ReflexEntityKind): boolean {
  return (
    kind === 'standard' ||
    kind === 'sprinter' ||
    kind === 'zigzag' ||
    kind === 'armored' ||
    kind === 'shooter' ||
    kind === 'fan_trooper' ||
    kind === 'laser_sniper' ||
    kind === 'miner' ||
    kind === 'reflector' ||
    kind === 'twin_gunner'
  );
}

function isBonusKind(kind: ReflexEntityKind): boolean {
  return kind === 'chrono' || kind === 'repair';
}

export class ReflexEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private config: ReflexLevelConfig;
  private onHudUpdate: (hud: ReflexHudSnapshot) => void;
  private onFinish: (outcome: ReflexRunOutcome) => void;

  private rng: () => number;
  private rafId: number | null = null;
  private lastTimestamp = 0;
  private destroyed = false;

  private width = 360;
  private height = 640;
  private dpr = 1;

  // Game state
  private status: 'playing' | 'paused' | 'victory' | 'defeat' = 'playing';
  private pendingFinish: { victory: boolean; timer: number; duration: number } | null = null;
  private heroLane: number;
  private heroVisualLane: number;
  private muzzleFlash = 0;
  private heroRecoil = 0;

  private lives = MAX_LIVES;
  private maxLives = MAX_LIVES;
  private heroInvulnTimer = 0;
  private overloadCharge = 0;
  private overloadTimer = 0;
  private bossAutoFireCd = 0;
  private kills = 0;
  private combo = 1;
  private maxCombo = 1;
  private score = 0;
  private shotsFired = 0;
  private shotsHit = 0;
  private emptyTaps = 0;
  private decoysHit = 0;

  private boss: ReflexBossRuntime | null = null;
  private enemyBolts: ReflexEnemyBolt[] = [];
  private boltTelegraphs: ReflexBoltTelegraph[] = [];
  private laneLasers: ReflexLaneLaser[] = [];
  private laneMines: ReflexLaneMine[] = [];

  private autoFireCooldown = 0;
  private bufferedTapLane: number | null = null;
  private bufferedTapTimer = 0;
  private lastHeroLaneSwitchTime = -10;
  private lastHeroLaneBeforeSwitch = -1;
  private flowStreak = 0;
  private flowMultiplier = 1;
  private hitstopTimer = 0;
  private rollCooldown = 0;
  private readonly rollMaxCooldown = 7.0;
  private rollActiveTimer = 0;
  private perfectDodgesCount = 0;
  private parriesCount = 0;
  private heroSkinId = 'default';
  private chronoTimer = 0;
  private damageFlash = 0;
  private healFlash = 0;
  private screenShake = 0;
  private elapsedTime = 0;
  private spawnTimer = 0.2;
  private bossSpawnPauseTimer = 0;
  private bonusCooldown = 5.5;
  private lastHudPush = 0;
  private nextEntityId = 1;

  // Wave & formation state
  private currentWave = 0;
  private totalWaves = 5;
  private totalEnemiesInLevel = 100;
  private wavePauseTimer = 0.25;
  private waveBannerText = '';
  private waveBannerTimer = 0;
  private waveBannerMaxTimer = 1.45;
  private heroPressureTimer = 4.2;
  private waveQueue: Array<{ kind: ReflexEntityKind; lane: number; delay: number; speedMult?: number }> = [];
  private bonusSpawnedInLevel = 0;

  private entities: ReflexEntity[] = [];
  private beams: ReflexBeam[] = [];
  private particles: ReflexParticle[] = [];
  private rings: ReflexRing[] = [];
  private floatTexts: ReflexFloatText[] = [];
  private laneFlash: number[];
  private laneErrorFlash: number[];
  private stars: Array<{ x: number; y: number; speed: number; size: number; alpha: number }> = [];

  constructor(
    canvas: HTMLCanvasElement,
    config: ReflexLevelConfig,
    callbacks: {
      onHudUpdate: (hud: ReflexHudSnapshot) => void;
      onFinish: (outcome: ReflexRunOutcome) => void;
    },
    skinId = 'default'
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) {
      throw new Error('Не удалось инициализировать 2D контекст Полигона');
    }
    this.ctx = context;
    this.config = config;
    this.heroSkinId = skinId;
    this.onHudUpdate = callbacks.onHudUpdate;
    this.onFinish = callbacks.onFinish;
    this.rng = createSeededRng(config.seed);

    this.heroLane = Math.floor(config.laneCount / 2);
    this.heroVisualLane = this.heroLane;
    this.maxLives = config.maxLives || MAX_LIVES;
    this.lives = this.maxLives;
    this.totalWaves = config.totalWaves || 5;
    this.totalEnemiesInLevel = config.targetKills;
    this.laneFlash = new Array(config.laneCount).fill(0);
    this.laneErrorFlash = new Array(config.laneCount).fill(0);

    if (config.isBossLevel && config.bossConfig) {
      const bc = config.bossConfig;
      this.currentWave = 1;
      this.wavePauseTimer = 0;
      this.waveBannerText = `БОСС: ${bc.name.toUpperCase()}`;
      this.waveBannerTimer = 1.8;
      this.boss = {
        bossIndex: bc.bossIndex,
        name: bc.name,
        subtitle: bc.subtitle,
        accentColor: bc.accentColor,
        coreColor: bc.coreColor,
        lane: Math.floor(config.laneCount / 2),
        visualLane: Math.floor(config.laneCount / 2),
        y: 145,
        hp: bc.maxHp,
        maxHp: bc.maxHp,
        phase: 1,
        enrageTriggered: false,
        attackTimer: 1.5,
        dodgeTimer: bc.dodgeInterval,
        hitsSinceDodge: 0,
        hitFlash: 0,
        patternIndex: 0,
        pendingActions: [],
        safeLanesHint: [],
        safeLanesTimer: 0,
        attackLabel: '',
        attackLabelTimer: 0,
        exposedLanes: [],
        exposedTimer: 0,
      };
    }

    // Subtle background starfield
    for (let i = 0; i < 42; i++) {
      this.stars.push({
        x: this.rng(),
        y: this.rng() * LOGICAL_HEIGHT,
        speed: 18 + this.rng() * 44,
        size: 1 + this.rng() * 1.6,
        alpha: 0.14 + this.rng() * 0.35,
      });
    }

    this.resize(canvas.clientWidth || 360, canvas.clientHeight || 640);
    this.pushHud(true);
  }

  // Состояние Режима Админа
  private adminGodMode = false;
  private adminDamageMult = 1;
  private adminTimeScale = 1;

  public start() {
    if (this.destroyed || this.rafId !== null) return;
    try {
      const sector = Math.max(1, Math.min(100, this.config.level * 2));
      musicEngine.start(sector, false, 'reflex');
    } catch {
      // ignore
    }
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      if (this.destroyed) return;
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(0.05, Math.max(0, rawDt));

      if (this.status === 'playing') {
        this.update(dt * this.adminTimeScale);
      } else {
        // Keep ambient decay smooth during end screen
        this.updateVisualOnly(dt);
      }
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public destroy() {
    this.destroyed = true;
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

  public setPaused(paused: boolean) {
    if (this.status === 'victory' || this.status === 'defeat') return;
    this.status = paused ? 'paused' : 'playing';
    this.lastTimestamp = performance.now();
    try {
      musicEngine.update({ paused });
    } catch {
      // ignore
    }
    this.pushHud(true);
  }

  public setAdminGodMode(enabled: boolean) {
    this.adminGodMode = enabled;
    if (enabled) {
      this.lives = this.maxLives;
    }
    this.pushHud(true);
  }

  public setAdminDamageMult(mult: number) {
    this.adminDamageMult = Math.max(1, mult);
  }

  public setAdminTimeScale(scale: number) {
    this.adminTimeScale = Math.max(0.25, Math.min(4, scale));
  }

  public adminFullCharge() {
    this.overloadTimer = OVERLOAD_DURATION;
    this.overloadCharge = 0;
    this.addFloatText(
      this.getLaneCenterNorm(this.heroVisualLane),
      HERO_Y - 56,
      'АДМИН: ПЕРЕГРУЗКА ×2!',
      '#F0ABFC',
      1.1
    );
    this.pushHud(true);
  }

  public adminKillAllEnemies() {
    if (this.status === 'victory' || this.status === 'defeat') return;
    this.enemyBolts = [];
    this.boltTelegraphs = [];
    this.laneLasers = [];
    this.laneMines = [];
    const surviving: ReflexEntity[] = [];
    for (const e of this.entities) {
      if (isHostileKind(e.kind)) {
        this.kills += 1;
        this.spawnBurst(this.getLaneCenterNorm(e.visualLane), e.y, '#F0ABFC', 8);
      } else {
        surviving.push(e);
      }
    }
    this.entities = surviving;
    if (this.boss) {
      this.boss.hp = 0;
      this.kills += 1;
      this.spawnBurst(this.getLaneCenterNorm(this.boss.visualLane), this.boss.y, this.boss.accentColor, 32);
      this.boss = null;
      this.finishRun(true);
      return;
    }
    this.checkWaveOrVictory();
    this.pushHud(true);
  }

  public adminSkipWave() {
    if (this.status === 'victory' || this.status === 'defeat') return;
    this.waveQueue = [];
    this.adminKillAllEnemies();
    const postStatus: string = this.status;
    if (postStatus === 'victory' || postStatus === 'defeat' || this.pendingFinish) return;
    if (this.currentWave >= this.totalWaves) {
      this.finishRun(true);
    } else {
      this.wavePauseTimer = 0.05;
      this.checkWaveOrVictory();
    }
    this.pushHud(true);
  }

  public adminForceFinish(victory: boolean) {
    this.finishRun(victory);
  }

  public resize(clientWidth: number, clientHeight: number) {
    const safeW = Math.max(240, Math.floor(clientWidth));
    const safeH = Math.max(320, Math.floor(clientHeight));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = safeW;
    this.height = safeH;
    this.canvas.width = Math.round(safeW * this.dpr);
    this.canvas.height = Math.round(safeH * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  public handlePointerDown(clientX: number) {
    if (this.status !== 'playing') return;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0) return;
    const relX = (clientX - rect.left) / rect.width;
    const clamped = Math.max(0, Math.min(0.9999, relX));
    const laneIndex = Math.floor(clamped * this.config.laneCount);
    this.tapLane(laneIndex);
  }

  public moveLaneBy(delta: -1 | 1) {
    if (this.status !== 'playing') return;
    const next = Math.max(0, Math.min(this.config.laneCount - 1, this.heroLane + delta));
    this.tapLane(next);
  }

  public triggerImpulseRoll() {
    if (this.status !== 'playing' || this.pendingFinish) return;
    if (this.rollCooldown > 0) return;
    this.rollCooldown = this.rollMaxCooldown;
    this.rollActiveTimer = 0.28;
    this.heroInvulnTimer = Math.max(this.heroInvulnTimer, 0.28);
    // Clear enemy bolts & mines on Hero's current lane!
    let cleared = 0;
    for (let i = this.enemyBolts.length - 1; i >= 0; i--) {
      if (this.enemyBolts[i].lane === this.heroLane) {
        this.spawnBurst(this.getLaneCenterNorm(this.heroLane), this.enemyBolts[i].y, '#38bdf8', 6);
        this.enemyBolts.splice(i, 1);
        cleared++;
      }
    }
    for (let i = this.laneMines.length - 1; i >= 0; i--) {
      if (this.laneMines[i].lane === this.heroLane) {
        this.spawnBurst(this.getLaneCenterNorm(this.heroLane), this.laneMines[i].y, '#2dd4bf', 8);
        this.laneMines.splice(i, 1);
        cleared++;
      }
    }
    soundEngine.dodge();
    this.rings.push({
      x: this.getLaneCenterNorm(this.heroVisualLane),
      y: HERO_Y,
      radius: 10,
      maxRadius: 64,
      color: '#38bdf8',
      life: 0.28,
      maxLife: 0.28,
    });
    this.addFloatText(
      this.getLaneCenterNorm(this.heroVisualLane),
      HERO_Y - 46,
      cleared > 0 ? 'КУВЫРОК · СБРОС!' : 'ИМПУЛЬС-КУВЫРОК',
      '#7dd3fc',
      1.0
    );
    this.pushHud(true);
  }

  public tapLane(laneIndex: number) {
    if (this.status !== 'playing' || this.pendingFinish) return;
    if (laneIndex < 0 || laneIndex >= this.config.laneCount) return;

    const switched = laneIndex !== this.heroLane;
    const deltaLane = laneIndex - this.heroLane;
    if (switched) {
      this.lastHeroLaneBeforeSwitch = this.heroLane;
      this.lastHeroLaneSwitchTime = this.elapsedTime;
    }
    this.heroLane = laneIndex;
    this.laneFlash[laneIndex] = 0.28;

    if (switched) {
      soundEngine.laneSwitch(deltaLane);
    }

    // 1. Check Perfect Parry window (0.15s before enemy bolt impact on this lane!)
    if (this.tryParryOnLane(laneIndex)) {
      return;
    }

    // 2. 1-slot input buffer (~100ms) so fast 2-thumb taps are never swallowed during TAP_SHOT_COOLDOWN
    if (this.autoFireCooldown > 0) {
      this.bufferedTapLane = laneIndex;
      this.bufferedTapTimer = 0.105;
      return;
    }

    const fired = this.attemptShotOnLane(laneIndex, true);
    if (!fired) {
      this.emptyTaps += 1;
      // Gentle Flow step-down on empty tap (never fatal)
      if (this.flowStreak > 0) {
        this.flowStreak = Math.max(0, this.flowStreak - 3);
        this.recomputeFlowMultiplier();
      }
    }
  }

  private recomputeFlowMultiplier() {
    if (this.flowStreak >= 20) this.flowMultiplier = 5;
    else if (this.flowStreak >= 12) this.flowMultiplier = 3;
    else if (this.flowStreak >= 5) this.flowMultiplier = 2;
    else this.flowMultiplier = 1;
  }

  private tryParryOnLane(lane: number): boolean {
    const slow = this.chronoTimer > 0 ? 0.65 : 1;
    for (let i = this.enemyBolts.length - 1; i >= 0; i--) {
      const bolt = this.enemyBolts[i];
      if (bolt.lane !== lane) continue;
      const distToHero = HERO_Y - bolt.y;
      const parryDist = Math.max(68, bolt.speed * slow * 0.16);
      if (distToHero <= parryDist && distToHero >= -22) {
        // PERFECT PARRY!
        this.enemyBolts.splice(i, 1);
        this.parriesCount += 1;
        this.hitstopTimer = 0.03;
        this.heroInvulnTimer = Math.max(this.heroInvulnTimer, 0.2);
        this.flowStreak += 2;
        this.recomputeFlowMultiplier();
        this.combo += 2;
        this.maxCombo = Math.max(this.maxCombo, this.combo);
        this.score += 250 * this.flowMultiplier;
        this.shotsFired += 1;
        this.shotsHit += 1;
        this.autoFireCooldown = TAP_SHOT_COOLDOWN;

        soundEngine.crystalShatter();
        this.spawnBurst(this.getLaneCenterNorm(lane), HERO_Y - 24, '#fde047', 16);
        this.rings.push({
          x: this.getLaneCenterNorm(lane),
          y: HERO_Y - 18,
          radius: 12,
          maxRadius: 72,
          color: '#fde047',
          life: 0.3,
          maxLife: 0.3,
        });
        this.addFloatText(this.getLaneCenterNorm(lane), HERO_Y - 56, 'ПАРИРОВАНИЕ ×3!', '#fde047', 1.15);

        // Counter-beam deals x3 damage to Boss or destroys frontmost enemy on this lane!
        if (this.boss) {
          this.beams.push({
            lane,
            toLane: this.boss.visualLane,
            fromY: HERO_Y - 22,
            toY: this.boss.y + 20,
            color: '#facc15',
            coreColor: '#ffffff',
            life: 0.18,
            maxLife: 0.18,
            width: 8,
          });
          const parryDmg = Math.max(3, Math.round(3 * this.adminDamageMult));
          this.boss.hp = Math.max(0, this.boss.hp - parryDmg);
          this.boss.hitFlash = 0.22;
          this.spawnBurst(this.getLaneCenterNorm(this.boss.visualLane), this.boss.y + 18, '#fde047', 14);
          if (this.boss.hp <= 0) {
            this.handleBossDefeated();
          }
        } else {
          const front = this.findFrontTargetOnLane(lane);
          if (front && isHostileKind(front.kind)) {
            this.beams.push({
              lane,
              fromY: HERO_Y - 22,
              toY: Math.max(10, front.y),
              color: '#facc15',
              coreColor: '#ffffff',
              life: 0.16,
              maxLife: 0.16,
              width: 8,
            });
            this.removeEntity(front.id);
            this.kills += 1;
            this.spawnBurst(this.getLaneCenterNorm(front.visualLane), front.y, '#fde047', 16);
            this.checkWaveOrVictory();
          }
        }
        this.pushHud(true);
        return true;
      }
    }
    return false;
  }

  private findFrontTargetOnLane(lane: number): ReflexEntity | null {
    let best: ReflexEntity | null = null;
    for (const entity of this.entities) {
      if (entity.lane !== lane) continue;
      if (entity.y < -18 || entity.y >= BREACH_Y) continue;
      if (!best || entity.y > best.y) {
        best = entity;
      }
    }
    return best;
  }

  private attemptShotOnLane(lane: number, isDirectTap: boolean): boolean {
    // Выстрелы Героя всегда проходят НАСКВОЗЬ через вражеские пули строго в мобов или Босса
    const candidates = this.entities.filter(
      (e) => e.lane === lane && e.y >= (isDirectTap ? -16 : 26) && e.y < BREACH_Y
    );

    // Если на линии нет обычных целей — проверяем Босса (или его открытое ядро ×2)
    if (candidates.length === 0) {
      if (this.boss && (this.boss.lane === lane || this.boss.exposedLanes.includes(lane))) {
        this.shootBossOnLane(lane);
        return true;
      }
      return false;
    }

    // Sort closest to hero first (highest Y)
    candidates.sort((a, b) => b.y - a.y);
    const target = candidates[0];

    this.shotsFired += 1;
    this.muzzleFlash = 0.09;
    this.heroRecoil = 10;
    this.autoFireCooldown = TAP_SHOT_COOLDOWN;

    const isOverload = this.overloadTimer > 0;
    const beamColor = isOverload ? '#f59e0b' : '#38bdf8';
    const beamCore = isOverload ? '#fef08a' : '#e0f2fe';
    this.beams.push({
      lane,
      fromY: HERO_Y - 22,
      toY: Math.max(10, target.y),
      color: beamColor,
      coreColor: beamCore,
      life: 0.12,
      maxLife: 0.12,
      width: isOverload ? 7 : 5,
    });

    // Decoy target (✕ ЭМИ) hit penalty: -1 life!
    if (target.kind === 'decoy') {
      this.removeEntity(target.id);
      this.decoysHit += 1;
      this.flowStreak = 0;
      this.recomputeFlowMultiplier();
      this.hitHero(target.lane, 'ЛОЖНАЯ ЦЕЛЬ! -1');
      this.pushHud(true);
      return true;
    }

    // Reflector shield reflection!
    if (target.kind === 'reflector' && target.reflectActive) {
      target.hitFlash = 0.22;
      soundEngine.hitShield();
      this.spawnBurst(this.getLaneCenterNorm(target.visualLane), target.y, '#facc15', 10);
      this.enemyBolts.push({
        id: this.nextEntityId++,
        lane: target.lane,
        y: target.y + 18,
        speed: Math.min(760, Math.max(540, this.config.baseSpeed * 2.55)),
        color: '#facc15',
        isReflected: true,
        dodged: false,
        showTrajectory: true,
      });
      this.addFloatText(
        this.getLaneCenterNorm(target.visualLane),
        target.y - 24,
        'ОТРАЖЕНИЕ!',
        '#fde047',
        1.0
      );
      this.pushHud(true);
      return true;
    }

    // Valid target hit!
    this.shotsHit += 1;
    this.flowStreak += 1;
    this.recomputeFlowMultiplier();

    if (target.kind === 'armored' && target.shieldActive) {
      target.shieldActive = false;
      target.hitFlash = 0.24;
      target.y = Math.max(20, target.y - 26); // Satisfying knockback on shield break
      this.hitstopTimer = 0.02;
      soundEngine.hitShield();
      this.spawnBurst(this.getLaneCenterNorm(target.visualLane), target.y, '#22d3ee', 14);
      this.rings.push({
        x: this.getLaneCenterNorm(target.visualLane),
        y: target.y,
        radius: 10,
        maxRadius: 46,
        color: '#22d3ee',
        life: 0.24,
        maxLife: 0.24,
      });
      this.addFloatText(
        this.getLaneCenterNorm(target.visualLane),
        target.y - 26,
        'ЩИТ СБИТ',
        '#67e8f9',
        1.0
      );
      this.pushHud(true);
      return true;
    }

    if (target.kind === 'chrono') {
      this.removeEntity(target.id);
      this.chronoTimer = CHRONO_DURATION;
      this.combo += 1;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      this.score += 150 * Math.min(5, Math.ceil(this.combo / 4));
      soundEngine.gravityShift();
      this.spawnBurst(this.getLaneCenterNorm(target.visualLane), target.y, '#38bdf8', 18);
      this.rings.push({
        x: this.getLaneCenterNorm(target.visualLane),
        y: target.y,
        radius: 14,
        maxRadius: 120,
        color: '#38bdf8',
        life: 0.42,
        maxLife: 0.42,
      });
      this.addFloatText(
        this.getLaneCenterNorm(target.visualLane),
        target.y - 22,
        'ХРОНО -45%',
        '#7dd3fc',
        1.05
      );
      this.pushHud(true);
      return true;
    }

    if (target.kind === 'repair') {
      this.removeEntity(target.id);
      this.combo += 1;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      if (this.lives < this.maxLives) {
        this.lives += 1;
        this.healFlash = 0.35;
        soundEngine.medicHeal();
        this.addFloatText(
          this.getLaneCenterNorm(target.visualLane),
          target.y - 22,
          '+1 ЖИЗНЬ',
          '#4ade80',
          1.12
        );
      } else {
        this.score += 300;
        soundEngine.crystalShatter();
        this.addFloatText(
          this.getLaneCenterNorm(target.visualLane),
          target.y - 22,
          '+300 БОНУС',
          '#86efac',
          1.0
        );
      }
      this.spawnBurst(this.getLaneCenterNorm(target.visualLane), target.y, '#34d399', 16);
      this.rings.push({
        x: this.getLaneCenterNorm(target.visualLane),
        y: target.y,
        radius: 12,
        maxRadius: 56,
        color: '#34d399',
        life: 0.3,
        maxLife: 0.3,
      });
      this.pushHud(true);
      return true;
    }

    // Hostile destroyed!
    this.removeEntity(target.id);
    this.kills += 1;
    this.combo += 1;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    // Kills recharge Impulse Roll faster (-0.4s per kill)
    if (this.rollCooldown > 0) this.rollCooldown = Math.max(0, this.rollCooldown - 0.4);
    const basePts =
      target.kind === 'laser_sniper' || target.kind === 'reflector'
        ? 180
        : target.kind === 'fan_trooper'
          ? 175
          : target.kind === 'twin_gunner' || target.kind === 'miner'
            ? 170
            : target.kind === 'armored'
              ? 160
              : target.kind === 'shooter'
                ? 150
                : target.kind === 'sprinter'
                  ? 145
                  : target.kind === 'zigzag'
                    ? 135
                    : 110;
    const pts = (basePts + this.combo * 8) * this.flowMultiplier;
    this.score += pts;

    // Dynamic combo pitch-scaling (×1 -> ×10 -> ×25+) + crisp kill feedback
    const isHeavyTarget = target.kind === 'armored' || target.kind === 'reflector';
    const lanePan = ((target.lane + 0.5) / Math.max(1, this.config.laneCount) - 0.5) * 1.1;
    soundEngine.reflexComboHit(this.combo, lanePan, isHeavyTarget);
    soundEngine.enemyExplode(isHeavyTarget, lanePan);
    if (isHeavyTarget) {
      this.screenShake = Math.max(this.screenShake, 2.6);
    }

    const explosionColor =
      target.kind === 'sprinter'
        ? '#f59e0b'
        : target.kind === 'zigzag'
          ? '#c084fc'
          : target.kind === 'armored'
            ? '#f97316'
            : target.kind === 'laser_sniper'
              ? '#ec4899'
              : target.kind === 'miner'
                ? '#10b981'
                : target.kind === 'reflector'
                  ? '#facc15'
                  : '#fb7185';

    this.spawnBurst(this.getLaneCenterNorm(target.visualLane), target.y, explosionColor, 14);
    this.rings.push({
      x: this.getLaneCenterNorm(target.visualLane),
      y: target.y,
      radius: 8,
      maxRadius: 38,
      color: explosionColor,
      life: 0.22,
      maxLife: 0.22,
    });

    this.checkWaveOrVictory();
    this.pushHud(true);
    return true;
  }

  private shootBossOnLane(lane: number) {
    if (!this.boss) return;
    this.shotsFired += 1;
    this.shotsHit += 1;
    this.muzzleFlash = 0.08;
    this.heroRecoil = 7;
    this.bossAutoFireCd = 0.17;
    this.autoFireCooldown = 0.17;

    const isOverload = this.overloadTimer > 0;
    const isExposed = this.boss.exposedLanes.includes(lane);
    const baseDmg = (isOverload ? 2 : 1) * (isExposed ? 2 : 1);
    const dmg =
      this.adminDamageMult >= 999
        ? this.boss.hp + 999
        : Math.max(1, Math.round(baseDmg * this.adminDamageMult));
    const isBoosted = dmg > 1;
    this.boss.hp = Math.max(0, this.boss.hp - dmg);
    this.boss.hitFlash = 0.12;
    // Count 1 hit per shot (NOT *= dmg) so Boss doesn't teleport every 0.34s during ×4 Vulnerability!
    this.boss.hitsSinceDodge += 1;
    this.combo += 1;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.flowStreak += 1;
    this.recomputeFlowMultiplier();
    this.score += ((isBoosted ? 45 : 22) + Math.min(30, this.combo)) * this.flowMultiplier;

    this.beams.push({
      lane,
      toLane: isExposed ? this.boss.visualLane : lane,
      fromY: HERO_Y - 22,
      toY: this.boss.y + 26,
      color: isBoosted ? '#f59e0b' : '#38bdf8',
      coreColor: isBoosted ? '#fef08a' : '#e0f2fe',
      life: 0.1,
      maxLife: 0.1,
      width: isBoosted ? 7 : 4.5,
    });
    const bossPan = ((lane + 0.5) / Math.max(1, this.config.laneCount) - 0.5) * 1.1;
    soundEngine.reflexComboHit(this.combo, bossPan, isBoosted);
    if (isBoosted) {
      this.screenShake = Math.max(this.screenShake, 2.2);
    }
    this.spawnBurst(this.getLaneCenterNorm(this.boss.visualLane), this.boss.y + 20, isBoosted ? '#fbbf24' : '#38bdf8', 5);

    // Phase transitions at 66%, 33% and special Level 100 Omega-Zero Enrage at 25% ОЗ!
    const hpRatio = this.boss.hp / this.boss.maxHp;
    if (this.boss.phase === 1 && hpRatio <= 0.66) {
      this.boss.phase = 2;
      this.hitstopTimer = 0.025;
      this.waveBannerText = 'ФАЗА 2 — УСКОРЕНИЕ!';
      this.waveBannerTimer = 1.4;
      this.rings.push({
        x: this.getLaneCenterNorm(this.boss.visualLane),
        y: this.boss.y,
        radius: 20,
        maxRadius: 120,
        color: this.boss.accentColor,
        life: 0.4,
        maxLife: 0.4,
      });
      soundEngine.gravityShift();
    } else if (this.boss.phase === 2 && hpRatio <= 0.33) {
      this.boss.phase = 3;
      this.hitstopTimer = 0.03;
      this.waveBannerText = 'ФАЗА 3 — ЯРОСТЬ БОССА!';
      this.waveBannerTimer = 1.4;
      this.rings.push({
        x: this.getLaneCenterNorm(this.boss.visualLane),
        y: this.boss.y,
        radius: 22,
        maxRadius: 145,
        color: this.boss.coreColor,
        life: 0.45,
        maxLife: 0.45,
      });
      soundEngine.gravityShift();
    } else if (this.boss.bossIndex === 9 && !this.boss.enrageTriggered && hpRatio <= 0.25 && hpRatio > 0) {
      this.boss.enrageTriggered = true;
      this.hitstopTimer = 0.035;
      this.waveBannerText = 'ОМЕГА-НОЛЬ: ФИНАЛЬНЫЙ РАЗЛОМ!';
      this.waveBannerTimer = 1.8;
      this.rings.push({
        x: this.getLaneCenterNorm(this.boss.visualLane),
        y: this.boss.y,
        radius: 20,
        maxRadius: 190,
        color: '#fde047',
        life: 0.55,
        maxLife: 0.55,
      });
      soundEngine.bossWarning();
    }

    if (this.boss.hp <= 0) {
      this.handleBossDefeated();
      return;
    }

    this.pushHud(false);
  }

  private handleBossDefeated() {
    if (!this.boss) return;
    const bx = this.getLaneCenterNorm(this.boss.visualLane);
    const by = this.boss.y;
    const accent = this.boss.accentColor;
    const core = this.boss.coreColor;
    this.kills += 1;
    this.score += 2500 * this.flowMultiplier;
    this.hitstopTimer = 0.055;
    this.screenShake = 14;
    // 2-phase explosion shockwave (zero shadowBlur)
    this.spawnBurst(bx, by, accent, 32);
    this.spawnBurst(bx, by, core, 22);
    this.rings.push({
      x: bx,
      y: by,
      radius: 20,
      maxRadius: 185,
      color: core,
      life: 0.55,
      maxLife: 0.55,
    });
    this.rings.push({
      x: bx,
      y: by,
      radius: 10,
      maxRadius: 120,
      color: '#ffffff',
      life: 0.36,
      maxLife: 0.36,
    });
    this.boss = null;
    this.enemyBolts = [];
    this.boltTelegraphs = [];
    this.laneLasers = [];
    this.laneMines = [];
    this.bossSpawnPauseTimer = 0;
    this.finishRun(true);
  }

  private hitHero(lane: number, label = 'ПОПАДАНИЕ! -1 ОЗ') {
    if (this.status !== 'playing') return;
    if (this.adminGodMode) {
      this.addFloatText(this.getLaneCenterNorm(lane), HERO_Y - 34, 'БЛОК (АДМИН)', '#F0ABFC', 0.9);
      return;
    }
    if (this.heroInvulnTimer > 0) return;

    this.heroInvulnTimer = HERO_INVULN_DURATION;
    if (this.combo > 1) soundEngine.reflexComboBreak();
    this.combo = 1;
    this.lives = Math.max(0, this.lives - 1);
    this.damageFlash = 0.5;
    this.screenShake = 11;
    this.laneErrorFlash[lane] = 0.55;
    soundEngine.bastionHit(false);

    this.spawnBurst(this.getLaneCenterNorm(lane), HERO_Y, '#ef4444', 18);
    this.rings.push({
      x: this.getLaneCenterNorm(lane),
      y: HERO_Y,
      radius: 12,
      maxRadius: 60,
      color: '#ef4444',
      life: 0.3,
      maxLife: 0.3,
    });
    this.addFloatText(this.getLaneCenterNorm(lane), HERO_Y - 34, label, '#fca5a5', 1.05);

    if (this.lives <= 0) {
      this.finishRun(false);
    } else {
      this.pushHud(true);
    }
  }

  private awardPerfectDodge(hazardLane: number) {
    // Only award Perfect Dodge if player actively dodged out of this hazard lane within 0.45s
    // OR stood right next to the strike (no passive farming on the far side of the arena!)
    const dodgedFromLane =
      hazardLane === this.lastHeroLaneBeforeSwitch &&
      this.elapsedTime - this.lastHeroLaneSwitchTime <= 0.45;
    const isAdjacent = Math.abs(hazardLane - this.heroLane) === 1;
    if (!dodgedFromLane && !isAdjacent) return;

    this.perfectDodgesCount += 1;
    if (this.overloadTimer > 0) return;
    this.overloadCharge += 1;
    if (this.overloadCharge >= OVERLOAD_DODGES_REQUIRED) {
      this.overloadCharge = 0;
      this.overloadTimer = OVERLOAD_DURATION;
      this.score += 200 * this.flowMultiplier;
      soundEngine.crystalShatter();
      this.addFloatText(
        this.getLaneCenterNorm(this.heroVisualLane),
        HERO_Y - 56,
        'ПЕРЕГРУЗКА ×2!',
        '#fbbf24',
        1.15
      );
      this.pushHud(true);
    }
  }

  private handleEnemyBreach(enemy: ReflexEntity) {
    this.removeEntity(enemy.id);
    if (this.adminGodMode) {
      this.checkWaveOrVictory();
      this.pushHud(true);
      return;
    }
    if (this.combo > 1) soundEngine.reflexComboBreak();
    this.combo = 1;
    this.flowStreak = 0;
    this.recomputeFlowMultiplier();
    this.lives = Math.max(0, this.lives - 1);
    this.damageFlash = 0.52;
    this.screenShake = 12;
    this.laneErrorFlash[enemy.lane] = 0.6;
    soundEngine.bastionHit(false);

    this.spawnBurst(this.getLaneCenterNorm(enemy.visualLane), BREACH_Y, '#ef4444', 16);
    this.addFloatText(
      this.getLaneCenterNorm(enemy.visualLane),
      BREACH_Y - 36,
      'ПРОРЫВ! -1',
      '#fda4af',
      1.08
    );

    if (this.lives <= 0) {
      this.finishRun(false);
    } else {
      this.checkWaveOrVictory();
      this.pushHud(true);
    }
  }

  private finishRun(victory: boolean) {
    if (this.status === 'victory' || this.status === 'defeat' || this.pendingFinish) return;
    try {
      musicEngine.stop(0.35);
    } catch {
      // ignore
    }
    const duration = victory ? VICTORY_OUTRO_SEC : DEFEAT_OUTRO_SEC;
    this.pendingFinish = { victory, timer: 0, duration };

    if (victory) {
      soundEngine.victory();
      this.enemyBolts = [];
      this.boltTelegraphs = [];
      this.laneLasers = [];
      this.laneMines = [];
      this.bossSpawnPauseTimer = 0;
      // Clear leftover enemies cleanly with celebratory sparks
      for (const e of this.entities) {
        if (isHostileKind(e.kind)) {
          this.spawnBurst(this.getLaneCenterNorm(e.visualLane), e.y, '#2dd4bf', 10);
        }
      }
      this.entities = [];
      this.rings.push({
        x: 0.5,
        y: LOGICAL_HEIGHT * 0.48,
        radius: 18,
        maxRadius: 210,
        color: '#2dd4bf',
        life: 0.7,
        maxLife: 0.7,
      });
      this.waveBannerText = this.config.isBossLevel ? 'БОСС ПОВЕРЖЕН!' : 'УРОВЕНЬ ЗАЧИЩЕН!';
      this.waveBannerTimer = duration + 0.1;
    } else {
      soundEngine.enemyExplode(true);
      this.waveBannerText = 'ПОРАЖЕНИЕ';
      this.waveBannerTimer = duration + 0.1;
    }
    this.pushHud(true);
  }

  private commitFinish(victory: boolean) {
    if (this.status === 'victory' || this.status === 'defeat') return;
    this.pendingFinish = null;
    this.status = victory ? 'victory' : 'defeat';
    this.pushHud(true);
    this.onFinish({
      victory,
      level: this.config.level,
      kills: this.kills,
      targetKills: this.config.targetKills,
      livesRemaining: this.lives,
      maxLives: this.maxLives,
      maxCombo: this.maxCombo,
      accuracy: this.getAccuracy(),
      score: this.score,
      emptyTaps: this.emptyTaps,
      decoysHit: this.decoysHit,
      perfectDodges: this.perfectDodgesCount,
      parriesCount: this.parriesCount,
      elapsedTime: this.elapsedTime,
    });
  }

  private removeEntity(id: number) {
    this.entities = this.entities.filter((e) => e.id !== id);
  }

  private getAccuracy(): number {
    if (this.shotsFired <= 0) return 100;
    return Math.round((this.shotsHit / this.shotsFired) * 100);
  }

  /** Проверяет, находится ли линия под активной пулей, телеграфией, лазером или миной */
  private isLaneUnderHazard(lane: number): boolean {
    for (const bolt of this.enemyBolts) {
      if (bolt.lane === lane && bolt.y <= HERO_Y + 28) return true;
    }
    for (const tel of this.boltTelegraphs) {
      if (tel.lane === lane) return true;
    }
    for (const laser of this.laneLasers) {
      if (laser.lane === lane) return true;
    }
    for (const mine of this.laneMines) {
      if (mine.lane === lane) return true;
    }
    return false;
  }

  /** Проверяет, есть ли на линии (другой) моб, уже спустившийся ниже порога высоты (по умолчанию 40%) */
  private hasLowMobOnLane(
    lane: number,
    excludeId = -1,
    thresholdY = SMART_FIRE_MOB_Y_THRESHOLD
  ): boolean {
    for (const e of this.entities) {
      if (e.id === excludeId) continue;
      if (e.lane === lane && e.y >= thresholdY && e.y < BREACH_Y) {
        return true;
      }
    }
    return false;
  }

  /** Подбирает безопасную линию для спавна, исключая линии с телеграфией или летящими пулями */
  private findSafeSpawnLane(preferredLane: number): number | null {
    const laneCount = this.config.laneCount;

    // Если во время залпа Босса есть явно помеченные безопасные линии — направляем спавн строго туда
    if (this.boss && this.boss.safeLanesTimer > 0 && this.boss.safeLanesHint.length > 0) {
      const safePool = this.boss.safeLanesHint.filter((l) => !this.isLaneUnderHazard(l));
      if (safePool.length === 0) return null;
      if (safePool.includes(preferredLane)) return preferredLane;
      let best = safePool[0];
      let bestDist = Math.abs(best - preferredLane);
      for (const l of safePool) {
        const d = Math.abs(l - preferredLane);
        if (d < bestDist) {
          bestDist = d;
          best = l;
        }
      }
      return best;
    }

    const isTopClear = (lane: number) =>
      !this.entities.some((e) => e.lane === lane && e.y < 115);

    if (!this.isLaneUnderHazard(preferredLane)) {
      return preferredLane;
    }

    // Ищем ближайшую безопасную линию (с приоритетом свободной верхней зоны)
    let bestClear: number | null = null;
    let bestClearDist = 999;
    let bestAny: number | null = null;
    let bestAnyDist = 999;

    for (let l = 0; l < laneCount; l++) {
      if (this.isLaneUnderHazard(l)) continue;
      const dist = Math.abs(l - preferredLane);
      if (isTopClear(l) && dist < bestClearDist) {
        bestClearDist = dist;
        bestClear = l;
      }
      if (dist < bestAnyDist) {
        bestAnyDist = dist;
        bestAny = l;
      }
    }

    return bestClear !== null ? bestClear : bestAny;
  }

  /** Умный выбор линии выстрела: избегает дорожек, где уже есть моб ниже 40% поля */
  private pickSmartAimLane(preferredLane: number, disallow?: Set<number>): number | null {
    const laneCount = this.config.laneCount;
    if (
      preferredLane >= 0 &&
      preferredLane < laneCount &&
      (!disallow || !disallow.has(preferredLane)) &&
      !this.hasLowMobOnLane(preferredLane)
    ) {
      return preferredLane;
    }
    let bestLane: number | null = null;
    let bestDist = 999;
    for (let l = 0; l < laneCount; l++) {
      if (disallow && disallow.has(l)) continue;
      if (this.hasLowMobOnLane(l)) continue;
      const dist = Math.abs(l - preferredLane);
      if (dist < bestDist) {
        bestDist = dist;
        bestLane = l;
      }
    }
    if (bestLane !== null) return bestLane;
    if (
      preferredLane >= 0 &&
      preferredLane < laneCount &&
      (!disallow || !disallow.has(preferredLane))
    ) {
      return preferredLane;
    }
    return null;
  }

  /** Проверяет, должен ли моб временно притормозить, чтобы сохранить безопасный зазор за впереди летящей пулей */
  private shouldEntityYieldToHazard(entity: ReflexEntity): boolean {
    for (const bolt of this.enemyBolts) {
      if (bolt.lane !== entity.lane) continue;
      // Пуля летит впереди моба и ещё не миновала линию Героя
      if (bolt.y > entity.y && bolt.y <= HERO_Y + 28) {
        const verticalGap = bolt.y - entity.y;
        if (verticalGap < SAFE_BULLET_GAP_Y) {
          return true;
        }
      }
    }
    // Если по линии прямо сейчас бьёт или дозаряжается лазер — тоже не подталкиваем моба вплотную к Герою
    for (const laser of this.laneLasers) {
      if (laser.lane === entity.lane && entity.y > 260 && entity.y < HERO_Y - 60) {
        if (laser.telegraphTimer <= 0.35 || laser.activeTimer > 0) {
          return true;
        }
      }
    }
    return false;
  }

  private update(dt: number) {
    // Smooth slow-mo outro before showing Victory / Defeat modal so the final kill registers clearly
    if (this.pendingFinish) {
      this.pendingFinish.timer += dt;
      const glide = Math.min(1, dt * 16);
      this.heroVisualLane += (this.heroLane - this.heroVisualLane) * glide;
      if (this.waveBannerTimer > 0) {
        this.waveBannerTimer = Math.max(0, this.waveBannerTimer - dt);
      }
      this.updateVisualOnly(dt * 0.45);
      if (this.pendingFinish.timer >= this.pendingFinish.duration) {
        this.commitFinish(this.pendingFinish.victory);
      }
      return;
    }

    // Short tactile hitstop (20-35ms on armored break, boss phase, parry)
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.updateVisualOnly(dt * 0.25);
      return;
    }

    this.elapsedTime += dt;
    // Daily Sprint 60s countdown completion
    if (this.config.timeLimitSec && this.elapsedTime >= this.config.timeLimitSec) {
      this.finishRun(true);
      return;
    }

    this.autoFireCooldown = Math.max(0, this.autoFireCooldown - dt);
    this.rollCooldown = Math.max(0, this.rollCooldown - dt);
    this.rollActiveTimer = Math.max(0, this.rollActiveTimer - dt);
    if (this.bufferedTapTimer > 0) {
      this.bufferedTapTimer = Math.max(0, this.bufferedTapTimer - dt);
      if (this.autoFireCooldown <= 0 && this.bufferedTapLane !== null) {
        const bLane = this.bufferedTapLane;
        this.bufferedTapLane = null;
        this.bufferedTapTimer = 0;
        const fired = this.attemptShotOnLane(bLane, true);
        if (!fired) this.emptyTaps += 1;
      } else if (this.bufferedTapTimer <= 0) {
        this.bufferedTapLane = null;
      }
    }
    this.chronoTimer = Math.max(0, this.chronoTimer - dt);
    this.bonusCooldown = Math.max(0, this.bonusCooldown - dt);
    this.heroInvulnTimer = Math.max(0, this.heroInvulnTimer - dt);
    this.overloadTimer = Math.max(0, this.overloadTimer - dt);
    this.bossAutoFireCd = Math.max(0, this.bossAutoFireCd - dt);
    this.bossSpawnPauseTimer = Math.max(0, this.bossSpawnPauseTimer - dt);

    // Smooth visual glide for hero
    const glide = Math.min(1, dt * 34);
    this.heroVisualLane += (this.heroLane - this.heroVisualLane) * glide;

    if (this.waveBannerTimer > 0) {
      this.waveBannerTimer = Math.max(0, this.waveBannerTimer - dt);
      if (this.waveBannerTimer <= 0) this.waveBannerText = '';
    }

    // Boss level vs seamless continuous conveyor wave level
    if (this.boss) {
      this.updateBoss(dt);
      if (this.status !== 'playing') return;
    } else if (this.currentWave === 0) {
      this.wavePauseTimer -= dt;
      if (this.wavePauseTimer <= 0) {
        this.startNextWave();
      }
    } else {
      // Seamless wave transition: as soon as current wave queue empties, immediately chain next wave without pausing!
      if (this.waveQueue.length === 0 && this.currentWave < this.totalWaves) {
        this.startNextWave();
      }

      if (this.waveQueue.length > 0) {
        const activeHostiles = this.entities.filter((e) => isHostileKind(e.kind)).length;
        if (activeHostiles < this.config.maxSimultaneous && this.bossSpawnPauseTimer <= 0) {
          this.spawnTimer -= dt;
          while (this.waveQueue.length > 0 && this.spawnTimer <= 0) {
            const next = this.waveQueue[0];
            const safeLane = this.findSafeSpawnLane(next.lane);
            if (safeLane === null) {
              // All lanes temporarily under threat — brief micro-delay instead of unfair spawn
              this.spawnTimer = 0.22;
              break;
            }
            this.waveQueue.shift();
            this.spawnEntity(next.kind, safeLane, next.speedMult ?? 1);
            const upcoming = this.waveQueue[0];
            if (!upcoming) {
              // Keep conveyor rhythm ready for seamless handoff to next wave
              this.spawnTimer = 0.28;
              break;
            }
            if (upcoming.delay <= 0.001) {
              continue;
            }
            this.spawnTimer = upcoming.delay;
            break;
          }
        }
      } else {
        this.checkWaveOrVictory();
      }

      // Escalating telegraphed attacks aimed at hero's lane across waves
      this.updateHeroPressureAttacks(dt);
    }

    // Обновление телеграфий быстрых и тяжёлых выстрелов Босса
    for (let i = this.boltTelegraphs.length - 1; i >= 0; i--) {
      const tel = this.boltTelegraphs[i];
      tel.timer -= dt;
      if (tel.timer <= 0) {
        this.boltTelegraphs.splice(i, 1);
        tel.onFire();
      }
    }

    const speedMultiplier = this.chronoTimer > 0 ? CHRONO_SLOW_FACTOR : 1;

    // Update entities
    for (let i = this.entities.length - 1; i >= 0; i--) {
      const entity = this.entities[i];
      entity.age += dt;
      entity.hitFlash = Math.max(0, entity.hitFlash - dt);

      // Динамическое притормаживание моба позади пули на той же дорожке (зазор >= 38% высоты поля)
      const yielding = this.shouldEntityYieldToHazard(entity);
      const targetYield = yielding ? MOB_YIELD_SPEED_MULT : 1.0;
      const blendRate = yielding ? 14 : 3.4; // Быстро тормозит и плавно возвращает ход (окно 0.7–1.0с)
      entity.yieldFactor += (targetYield - entity.yieldFactor) * Math.min(1, dt * blendRate);

      const mult = isHostileKind(entity.kind) ? speedMultiplier : this.chronoTimer > 0 ? 0.72 : 1;
      entity.y += entity.speed * mult * entity.yieldFactor * dt;

      // Zigzag telegraph and lane jump (не прыгает на линию под летящей пулей / телеграфией)
      if (entity.kind === 'zigzag') {
        if (entity.jumpState === 'none' && entity.y >= entity.jumpTriggerY) {
          const preferredDir: -1 | 1 = entity.jumpDirection === -1 ? -1 : 1;
          let target = entity.lane + preferredDir;
          if (target < 0 || target >= this.config.laneCount) {
            target = entity.lane - preferredDir;
          }
          const blocked =
            this.isLaneUnderHazard(target) ||
            this.entities.some(
              (other) =>
                other.id !== entity.id &&
                other.lane === target &&
                Math.abs(other.y - entity.y) < 120
            );
          if (!blocked && target >= 0 && target < this.config.laneCount) {
            entity.jumpState = 'telegraph';
            entity.jumpTimer = ZIGZAG_TELEGRAPH_DURATION;
            entity.jumpTargetLane = target;
            soundEngine.phaseBlink();
          } else {
            entity.jumpState = 'done';
          }
        } else if (entity.jumpState === 'telegraph') {
          entity.jumpTimer -= dt;
          if (entity.jumpTimer <= 0) {
            if (!this.isLaneUnderHazard(entity.jumpTargetLane)) {
              entity.afterimageLane = entity.lane;
              entity.afterimageTimer = 0.28;
              entity.lane = entity.jumpTargetLane;
              this.spawnBurst(this.getLaneCenterNorm(entity.visualLane), entity.y, '#c084fc', 6);
            }
            entity.jumpState = 'done';
          }
        }
      }
      if (entity.afterimageTimer && entity.afterimageTimer > 0) {
        entity.afterimageTimer = Math.max(0, entity.afterimageTimer - dt);
      }
      if (entity.recoil > 0) {
        entity.recoil = Math.max(0, entity.recoil - dt * 18);
      }

      // Chrono softly slows enemy cooldowns & threat timers (×0.75) too!
      const threatDt = this.chronoTimer > 0 ? dt * 0.75 : dt;

      // Shooting & special counter-fire enemy behaviors with honest pre-fire telegraphs, sounds & global lane hazard budget
      if (entity.y > 55 && entity.y < HERO_Y - 160) {
        if (entity.kind === 'reflector') {
          entity.reflectTimer -= threatDt;
          if (entity.reflectTimer <= 0) {
            entity.reflectActive = !entity.reflectActive;
            entity.reflectTimer = entity.reflectActive ? 1.4 : 1.7;
            if (entity.reflectActive) soundEngine.hitShield();
          }
        } else if (
          entity.kind === 'shooter' ||
          entity.kind === 'fan_trooper' ||
          entity.kind === 'laser_sniper' ||
          entity.kind === 'miner' ||
          entity.kind === 'twin_gunner'
        ) {
          // Global hazard lane budget: regular mobs keep at least 2 safe lanes open!
          let activeHazardLanes = 0;
          for (let hl = 0; hl < this.config.laneCount; hl++) {
            if (this.isLaneUnderHazard(hl)) activeHazardLanes++;
          }
          const maxMobHazardLanes = Math.max(1, this.config.laneCount - 2);
          const boltSpeed = Math.min(640, this.config.baseSpeed * 2.15);

          if (entity.chargeTimer > 0) {
            entity.chargeTimer -= threatDt;
            if (entity.chargeTimer <= 0) {
              entity.recoil = 4.5;
              if (entity.kind === 'shooter') {
                this.enemyBolts.push({
                  id: this.nextEntityId++,
                  lane: entity.lane,
                  y: entity.y + 16,
                  speed: boltSpeed,
                  color: '#fb7185',
                  isReflected: false,
                  dodged: false,
                });
                soundEngine.shot(false);
                entity.fireCd = 2.1;
              } else if (entity.kind === 'twin_gunner') {
                this.enemyBolts.push({
                  id: this.nextEntityId++,
                  lane: entity.lane,
                  y: entity.y + 16,
                  speed: Math.min(820, boltSpeed * 1.06),
                  color: '#f97316',
                  isReflected: false,
                  dodged: false,
                });
                soundEngine.shot(false);
                if (entity.twinShotLeft > 0) {
                  entity.twinShotLeft -= 1;
                  entity.fireCd = 0.24;
                } else {
                  entity.twinShotLeft = 1;
                  entity.fireCd = 2.2;
                }
              } else if (entity.kind === 'fan_trooper') {
                let firedAny = false;
                for (const offset of [-1, 0, 1]) {
                  const l = entity.lane + offset;
                  if (
                    l >= 0 &&
                    l < this.config.laneCount &&
                    !this.hasLowMobOnLane(l, entity.id) &&
                    !this.isLaneUnderHazard(l)
                  ) {
                    this.enemyBolts.push({
                      id: this.nextEntityId++,
                      lane: l,
                      y: entity.y + 16,
                      speed: boltSpeed * 0.94,
                      color: '#a855f7',
                      isReflected: false,
                      dodged: false,
                    });
                    firedAny = true;
                  }
                }
                if (firedAny) soundEngine.shot(false);
                entity.fireCd = firedAny ? 2.75 : 0.6;
              }
            }
          } else {
            entity.fireCd -= threatDt;
            if (entity.fireCd <= 0) {
              if (activeHazardLanes >= maxMobHazardLanes) {
                entity.fireCd = 0.45;
              } else if (entity.kind === 'shooter') {
                if (entity.y > 420 || this.hasLowMobOnLane(entity.lane, entity.id)) {
                  entity.fireCd = 0.55;
                } else {
                  entity.maxCharge = 0.45;
                  entity.chargeTimer = 0.45;
                  soundEngine.enemySniperCharge();
                }
              } else if (entity.kind === 'twin_gunner') {
                if (entity.y > 420 || this.hasLowMobOnLane(entity.lane, entity.id)) {
                  entity.fireCd = 0.55;
                } else {
                  entity.maxCharge = entity.twinShotLeft === 0 ? 0.14 : 0.45;
                  entity.chargeTimer = entity.maxCharge;
                  if (entity.twinShotLeft > 0) soundEngine.enemySniperCharge();
                }
              } else if (entity.kind === 'fan_trooper') {
                const adjBusy =
                  (entity.lane > 0 && this.isLaneUnderHazard(entity.lane - 1)) ||
                  (entity.lane < this.config.laneCount - 1 && this.isLaneUnderHazard(entity.lane + 1));
                if (entity.y > 420 || adjBusy) {
                  entity.fireCd = 0.6;
                } else {
                  entity.maxCharge = 0.6;
                  entity.chargeTimer = 0.6;
                  soundEngine.enemySniperCharge();
                }
              } else if (entity.kind === 'laser_sniper') {
                const targetLane = this.pickSmartAimLane(this.heroLane);
                if (targetLane !== null && !this.hasLowMobOnLane(targetLane, entity.id)) {
                  this.laneLasers.push({
                    id: this.nextEntityId++,
                    lane: targetLane,
                    telegraphTimer: 0.68,
                    maxTelegraph: 0.68,
                    activeTimer: 0.24,
                    hitHero: false,
                    color: '#ec4899',
                  });
                  soundEngine.enemySniperCharge();
                  entity.fireCd = 3.0;
                } else {
                  entity.fireCd = 0.6;
                }
              } else if (entity.kind === 'miner') {
                const targetLane = this.pickSmartAimLane(this.heroLane);
                if (targetLane !== null && !this.hasLowMobOnLane(targetLane, entity.id)) {
                  this.laneMines.push({
                    id: this.nextEntityId++,
                    lane: targetLane,
                    y: HERO_Y - 6,
                    fuseTimer: 1.0,
                    maxFuse: 1.0,
                    exploded: false,
                  });
                  soundEngine.dodge();
                  entity.fireCd = 2.9;
                } else {
                  entity.fireCd = 0.6;
                }
              }
            }
          }
        }
      }

      // Smooth visual lane interpolation for phase jump
      entity.visualLane += (entity.lane - entity.visualLane) * Math.min(1, dt * 18);

      // Check bottom breach (decoys & bonus drones pass cleanly without penalty!)
      if (entity.y >= BREACH_Y) {
        if (isHostileKind(entity.kind)) {
          this.handleEnemyBreach(entity);
          if (this.status !== 'playing') return;
        } else {
          this.entities.splice(i, 1);
        }
      }
    }

    // Update enemy bolts (damage Hero, NOT Bastion)
    for (let i = this.enemyBolts.length - 1; i >= 0; i--) {
      const bolt = this.enemyBolts[i];
      const slow = this.chronoTimer > 0 ? 0.65 : 1;
      const prevY = bolt.y;
      bolt.y += bolt.speed * slow * dt;

      // Cluster core detonates at mid-screen into readable ~850 u/s bolts on adjacent lanes
      if (bolt.isClusterCore && !bolt.clusterDetonated && bolt.y >= 460) {
        bolt.clusterDetonated = true;
        this.spawnBurst(this.getLaneCenterNorm(bolt.lane), bolt.y, '#f43f5e', 16);
        this.rings.push({
          x: this.getLaneCenterNorm(bolt.lane),
          y: bolt.y,
          radius: 10,
          maxRadius: 58,
          color: '#fb7185',
          life: 0.25,
          maxLife: 0.25,
        });
        for (const off of [-1, 1]) {
          const adjLane = bolt.lane + off;
          if (adjLane >= 0 && adjLane < this.config.laneCount) {
            this.enemyBolts.push({
              id: this.nextEntityId++,
              lane: adjLane,
              y: bolt.y,
              speed: Math.min(850, Math.max(620, bolt.speed * 1.45)),
              color: '#f43f5e',
              isReflected: false,
              dodged: false,
              isBossBolt: true,
              showTrajectory: true,
            });
          }
        }
        this.enemyBolts.splice(i, 1);
        continue;
      }

      if (bolt.y >= HERO_Y - 26 && prevY <= HERO_Y + 26 && bolt.lane === this.heroLane) {
        this.enemyBolts.splice(i, 1);
        this.hitHero(bolt.lane, bolt.isReflected ? 'ОТРАЖЁН! -1' : 'ПОПАДАНИЕ! -1');
        if (this.status !== 'playing') return;
        continue;
      }

      if (!bolt.dodged && bolt.y > HERO_Y + 28) {
        bolt.dodged = true;
        this.awardPerfectDodge(bolt.lane);
      }

      if (bolt.y > LOGICAL_HEIGHT + 30) {
        this.enemyBolts.splice(i, 1);
      }
    }

    const hazardDt = this.chronoTimer > 0 ? dt * 0.75 : dt;

    // Update lane lasers
    for (let i = this.laneLasers.length - 1; i >= 0; i--) {
      const laser = this.laneLasers[i];
      if (laser.telegraphTimer > 0) {
        const prevT = laser.telegraphTimer;
        laser.telegraphTimer -= hazardDt;
        if (prevT > 0 && laser.telegraphTimer <= 0) {
          soundEngine.shot(true);
        }
      } else {
        laser.activeTimer -= hazardDt;
        if (!laser.hitHero && laser.lane === this.heroLane) {
          laser.hitHero = true;
          this.hitHero(laser.lane, 'ЛАЗЕР! -1');
          if (this.status !== 'playing') return;
        }
        if (laser.activeTimer <= 0) {
          if (!laser.hitHero) this.awardPerfectDodge(laser.lane);
          this.laneLasers.splice(i, 1);
        }
      }
    }

    // Update lane mines
    for (let i = this.laneMines.length - 1; i >= 0; i--) {
      const mine = this.laneMines[i];
      const prevF = mine.fuseTimer;
      mine.fuseTimer -= hazardDt;
      if (prevF > 0.35 && mine.fuseTimer <= 0.35) {
        soundEngine.enemySniperCharge();
      }
      if (mine.fuseTimer <= 0) {
        this.spawnBurst(this.getLaneCenterNorm(mine.lane), mine.y, '#10b981', 16);
        this.rings.push({
          x: this.getLaneCenterNorm(mine.lane),
          y: mine.y,
          radius: 10,
          maxRadius: 56,
          color: '#34d399',
          life: 0.25,
          maxLife: 0.25,
        });
        if (mine.lane === this.heroLane) {
          this.hitHero(mine.lane, 'МИНА! -1');
          if (this.status !== 'playing') return;
        } else {
          this.awardPerfectDodge(mine.lane);
        }
        this.laneMines.splice(i, 1);
      }
    }

    // Regular mobs require 1 tap per target (no passive auto-fire sweep).
    // Keep rhythmic auto-fire only against high-ОЗ Bosses when aligned with their lane.
    if (
      this.boss &&
      this.autoFireCooldown <= 0 &&
      this.bossAutoFireCd <= 0 &&
      (this.boss.lane === this.heroLane || this.boss.exposedLanes.includes(this.heroLane))
    ) {
      const blockingMob = this.findFrontTargetOnLane(this.heroLane);
      if (!blockingMob) {
        this.shootBossOnLane(this.heroLane);
        if (this.status !== 'playing' || this.pendingFinish) return;
      }
    }

    this.updateVisualOnly(dt);

    // Periodic HUD push (~15 Hz)
    const now = performance.now();
    if (now - this.lastHudPush >= 65) {
      this.pushHud(false);
    }
  }

  private updateBoss(dt: number) {
    const boss = this.boss;
    const bc = this.config.bossConfig;
    if (!boss || !bc) return;

    boss.hitFlash = Math.max(0, boss.hitFlash - dt);
    boss.visualLane += (boss.lane - boss.visualLane) * Math.min(1, dt * 14);
    if (boss.safeLanesTimer > 0) {
      boss.safeLanesTimer = Math.max(0, boss.safeLanesTimer - dt);
      if (boss.safeLanesTimer <= 0) boss.safeLanesHint = [];
    }
    if (boss.attackLabelTimer > 0) {
      boss.attackLabelTimer = Math.max(0, boss.attackLabelTimer - dt);
      if (boss.attackLabelTimer <= 0) boss.attackLabel = '';
    }
    if (boss.exposedTimer > 0) {
      boss.exposedTimer = Math.max(0, boss.exposedTimer - dt);
      if (boss.exposedTimer <= 0) boss.exposedLanes = [];
    }

    // Process pending delayed actions (stairs, checkerboard, sniper lock)
    for (let i = boss.pendingActions.length - 1; i >= 0; i--) {
      const act = boss.pendingActions[i];
      act.delay -= dt;
      if (act.delay <= 0) {
        act.run();
        boss.pendingActions.splice(i, 1);
      }
    }

    // Boss dodges Hero actively (Chrono gently slows boss timers by ×0.75)
    const bossDt = this.chronoTimer > 0 ? dt * 0.75 : dt;
    const phaseMult = boss.enrageTriggered ? 0.65 : boss.phase === 3 ? 0.72 : boss.phase === 2 ? 0.85 : 1.0;
    boss.dodgeTimer -= bossDt;
    if (boss.dodgeTimer <= 0 || boss.hitsSinceDodge >= 7) {
      boss.dodgeTimer = bc.dodgeInterval * phaseMult;
      boss.hitsSinceDodge = 0;
      const laneCount = this.config.laneCount;
      const candidates: number[] = [];
      for (let l = 0; l < laneCount; l++) {
        if (l !== boss.lane && l !== this.heroLane) candidates.push(l);
      }
      if (candidates.length > 0) {
        boss.lane = candidates[Math.floor(this.rng() * candidates.length)];
        soundEngine.phaseBlink();
      }
    }

    // Boss attack patterns (6 distinct readable patterns adapted for 5–7 & 8L lanes)
    boss.attackTimer -= bossDt;
    if (boss.attackTimer <= 0) {
      boss.attackTimer = bc.attackInterval * phaseMult;
      // Corsair (Lv.30, bossIndex 2) favors Cluster Drop (pattern 4)
      let pattern = boss.patternIndex % 6;
      if (boss.bossIndex === 2 && pattern === 1) pattern = 4;
      boss.patternIndex += 1;
      const laneCount = this.config.laneCount;
      const boltSpeed =
        Math.min(1120, (420 + this.config.level * 2.5) * 1.56) * (boss.phase === 3 ? 1.1 : 1);

      if (pattern === 0) {
        // 1. «Шахматный залп» — wave 1 telegraph 0.78s + 0.22s burn = 1.00s, wave 2 starts at 1.12s (0 overlap!)
        boss.attackLabel = 'ШАХМАТНЫЙ ЗАЛП';
        boss.attackLabelTimer = 1.8;
        this.bossSpawnPauseTimer = Math.max(this.bossSpawnPauseTimer, BOSS_VOLLEY_SPAWN_PAUSE);
        const startEven = this.rng() < 0.5 ? 0 : 1;
        const safeNow: number[] = [];
        const safeWave2: number[] = [];
        for (let l = 0; l < laneCount; l++) {
          if (l % 2 === startEven) {
            safeWave2.push(l);
            this.laneLasers.push({
              id: this.nextEntityId++,
              lane: l,
              telegraphTimer: 0.78,
              maxTelegraph: 0.78,
              activeTimer: 0.22,
              hitHero: false,
              color: '#f43f5e',
            });
          } else {
            safeNow.push(l);
            boss.pendingActions.push({
              delay: 1.12,
              run: () => {
                this.laneLasers.push({
                  id: this.nextEntityId++,
                  lane: l,
                  telegraphTimer: 0.82,
                  maxTelegraph: 0.82,
                  activeTimer: 0.22,
                  hitHero: false,
                  color: boss.accentColor,
                });
              },
            });
          }
        }
        boss.safeLanesHint = safeNow;
        boss.safeLanesTimer = 1.0;
        boss.pendingActions.push({
          delay: 1.12,
          run: () => {
            if (!this.boss) return;
            this.boss.safeLanesHint = safeWave2;
            this.boss.safeLanesTimer = 0.86;
          },
        });
      } else if (pattern === 1) {
        // 2. «Бегущая волна» with ascending/descending sound tick per step
        boss.attackLabel = 'БЕГУЩАЯ ВОЛНА';
        boss.attackLabelTimer = 1.5;
        this.bossSpawnPauseTimer = Math.max(this.bossSpawnPauseTimer, BOSS_VOLLEY_SPAWN_PAUSE);
        const leftToRight = this.rng() < 0.5;
        for (let i = 0; i < laneCount; i++) {
          const lane = leftToRight ? i : laneCount - 1 - i;
          boss.pendingActions.push({
            delay: i * 0.22,
            run: () => {
              soundEngine.laneSwitch();
              this.laneLasers.push({
                id: this.nextEntityId++,
                lane,
                telegraphTimer: 0.62,
                maxTelegraph: 0.62,
                activeTimer: 0.22,
                hitHero: false,
                color: '#f97316',
              });
            },
          });
        }
      } else if (pattern === 2) {
        // 3. «Сходящиеся клещи» — ALWAYS >= 2 distinct safe lanes on odd 5 & 7 lanes, wave 2 at 1.16s (0 overlap!)
        boss.attackLabel = 'КЛЕЩИ';
        boss.attackLabelTimer = 1.8;
        this.bossSpawnPauseTimer = Math.max(this.bossSpawnPauseTimer, BOSS_VOLLEY_SPAWN_PAUSE);
        const mid = Math.floor((laneCount - 1) / 2);
        const safeCenterSet = new Set<number>();
        if (laneCount % 2 === 0) {
          safeCenterSet.add(mid);
          safeCenterSet.add(mid + 1);
        } else if (laneCount >= 7) {
          safeCenterSet.add(mid - 1);
          safeCenterSet.add(mid);
          safeCenterSet.add(mid + 1);
        } else {
          // 5 lanes: 2 distinct adjacent center lanes
          const shift = this.rng() < 0.5 ? -1 : 1;
          safeCenterSet.add(mid);
          safeCenterSet.add(mid + shift);
        }
        const safeCenter = Array.from(safeCenterSet).sort((a, b) => a - b);
        const outerLanes: number[] = [];
        boss.safeLanesHint = safeCenter;
        boss.safeLanesTimer = 1.05;
        for (let l = 0; l < laneCount; l++) {
          if (!safeCenterSet.has(l)) {
            outerLanes.push(l);
            this.laneLasers.push({
              id: this.nextEntityId++,
              lane: l,
              telegraphTimer: 0.86,
              maxTelegraph: 0.86,
              activeTimer: 0.22,
              hitHero: false,
              color: '#f43f5e',
            });
          } else {
            boss.pendingActions.push({
              delay: 1.16,
              run: () => {
                this.laneLasers.push({
                  id: this.nextEntityId++,
                  lane: l,
                  telegraphTimer: 0.82,
                  maxTelegraph: 0.82,
                  activeTimer: 0.22,
                  hitHero: false,
                  color: '#ec4899',
                });
              },
            });
          }
        }
        boss.pendingActions.push({
          delay: 1.16,
          run: () => {
            if (!this.boss) return;
            this.boss.safeLanesHint = outerLanes;
            this.boss.safeLanesTimer = 0.86;
          },
        });
      } else if (pattern === 3) {
        // 4. «Прицельный удар» — sharp lock-on click on diamond telegraph!
        boss.attackLabel = 'ПРИЦЕЛЬНЫЙ УДАР';
        boss.attackLabelTimer = 1.9;
        for (let k = 0; k < 3; k++) {
          boss.pendingActions.push({
            delay: k * 0.62,
            run: () => {
              if (!this.boss) return;
              const aimedLane = this.pickSmartAimLane(this.heroLane) ?? this.heroLane;
              soundEngine.markLock();
              this.boltTelegraphs.push({
                id: this.nextEntityId++,
                lane: aimedLane,
                fromY: boss.y + 30,
                timer: 0.58,
                maxTimer: 0.58,
                color: '#f43f5e',
                isHeavy: false,
                onFire: () => {
                  if (!this.boss) return;
                  this.enemyBolts.push({
                    id: this.nextEntityId++,
                    lane: aimedLane,
                    y: boss.y + 32,
                    speed: Math.min(1100, boltSpeed * 1.12),
                    color: '#f43f5e',
                    isReflected: false,
                    dodged: false,
                    isBossBolt: true,
                    showTrajectory: true,
                  });
                },
              });
            },
          });
        }
      } else if (pattern === 4) {
        // 5. «Кассетный сброс» (split-whiskers rendered at y=460 during flight, shards capped at ~850 u/s)
        boss.attackLabel = 'КАССЕТНЫЙ СБРОС';
        boss.attackLabelTimer = 1.8;
        this.bossSpawnPauseTimer = Math.max(this.bossSpawnPauseTimer, BOSS_VOLLEY_SPAWN_PAUSE);
        const count = Math.min(laneCount - 2, boss.phase >= 2 ? 3 : 2);
        const chosen = new Set<number>();
        const cleanPool: number[] = [];
        const allPool: number[] = [];
        for (let l = 0; l < laneCount; l++) {
          allPool.push(l);
          if (!this.hasLowMobOnLane(l)) cleanPool.push(l);
        }
        const sourcePool = cleanPool.length >= count ? cleanPool : allPool;
        let guard = 0;
        while (chosen.size < count && guard < 30) {
          guard += 1;
          chosen.add(sourcePool[Math.floor(this.rng() * sourcePool.length)]);
        }
        const safeClusterLanes: number[] = [];
        for (let l = 0; l < laneCount; l++) {
          if (!chosen.has(l)) safeClusterLanes.push(l);
        }
        boss.safeLanesHint = safeClusterLanes.slice(0, 2);
        boss.safeLanesTimer = 0.9;
        for (const cl of chosen) {
          this.boltTelegraphs.push({
            id: this.nextEntityId++,
            lane: cl,
            fromY: boss.y + 32,
            timer: 0.9,
            maxTimer: 0.9,
            color: '#e11d48',
            isHeavy: true,
            onFire: () => {
              if (!this.boss) return;
              this.enemyBolts.push({
                id: this.nextEntityId++,
                lane: cl,
                y: boss.y + 34,
                speed: Math.max(410, boltSpeed * 0.6),
                color: '#e11d48',
                isReflected: false,
                dodged: false,
                isBossBolt: true,
                isClusterCore: true,
                clusterDetonated: false,
                showTrajectory: true,
              });
            },
          });
        }
      } else {
        // 6. «УЯЗВИМОСТЬ ×2» — diagonal beam into Boss core, flank bolts keep showTrajectory: true, respects phaseMult!
        boss.attackLabel = 'УЯЗВИМОСТЬ ×2';
        boss.attackLabelTimer = 2.4;
        this.bossSpawnPauseTimer = Math.max(this.bossSpawnPauseTimer, BOSS_VOLLEY_SPAWN_PAUSE);
        const exposeCount = boss.phase === 3 ? 1 : 2;
        const exposed: number[] = [];
        while (exposed.length < exposeCount) {
          const l = Math.floor(this.rng() * laneCount);
          if (!exposed.includes(l)) exposed.push(l);
        }
        boss.exposedLanes = exposed;
        boss.exposedTimer = 2.4;
        boss.attackTimer = 2.6 * phaseMult;
        for (let l = 0; l < laneCount; l++) {
          if (!exposed.includes(l) && l % 2 === 0 && !this.hasLowMobOnLane(l)) {
            this.boltTelegraphs.push({
              id: this.nextEntityId++,
              lane: l,
              fromY: boss.y + 30,
              timer: 0.88,
              maxTimer: 0.88,
              color: '#c084fc',
              isHeavy: true,
              onFire: () => {
                if (!this.boss) return;
                this.enemyBolts.push({
                  id: this.nextEntityId++,
                  lane: l,
                  y: boss.y + 30,
                  speed: Math.min(980, boltSpeed * 0.92),
                  color: '#c084fc',
                  isReflected: false,
                  dodged: false,
                  isBossBolt: true,
                  showTrajectory: true,
                });
              },
            });
          }
        }
      }
    }
  }

  private updateVisualOnly(dt: number) {
    this.muzzleFlash = Math.max(0, this.muzzleFlash - dt);
    this.heroRecoil = Math.max(0, this.heroRecoil - dt * 65);
    this.damageFlash = Math.max(0, this.damageFlash - dt);
    this.healFlash = Math.max(0, this.healFlash - dt);
    this.screenShake = Math.max(0, this.screenShake - dt * 42);

    for (let i = 0; i < this.laneFlash.length; i++) {
      this.laneFlash[i] = Math.max(0, this.laneFlash[i] - dt * 1.4);
      this.laneErrorFlash[i] = Math.max(0, this.laneErrorFlash[i] - dt * 1.4);
    }

    const starSpeedMult = this.chronoTimer > 0 ? 0.38 : 1;
    for (const star of this.stars) {
      star.y += star.speed * starSpeedMult * dt;
      if (star.y > LOGICAL_HEIGHT) {
        star.y = -4;
        star.x = this.rng();
      }
    }

    for (let i = this.beams.length - 1; i >= 0; i--) {
      this.beams[i].life -= dt;
      if (this.beams[i].life <= 0) this.beams.splice(i, 1);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      const t = 1 - Math.max(0, r.life / r.maxLife);
      r.radius = 8 + (r.maxRadius - 8) * t;
      if (r.life <= 0) this.rings.splice(i, 1);
    }

    for (let i = this.floatTexts.length - 1; i >= 0; i--) {
      const f = this.floatTexts[i];
      f.life -= dt;
      f.y -= 48 * dt;
      if (f.life <= 0) this.floatTexts.splice(i, 1);
    }
  }

  /**
   * Режиссёр атак по герою в обычных волнах: плавно усиливает давление от волны к волне,
   * всегда проверяя Fairness Guard (минимум 1 свободная соседняя линия для уклонения).
   */
  private updateHeroPressureAttacks(dt: number) {
    if (this.status !== 'playing' || this.boss || this.currentWave <= 0) return;
    if (this.entities.length === 0 && this.waveQueue.length === 0) return;

    const threatDt = this.chronoTimer > 0 ? dt * 0.65 : dt;
    this.heroPressureTimer -= threatDt;
    if (this.heroPressureTimer > 0) return;

    const waveProgress =
      this.totalWaves > 1 ? Math.min(1, (this.currentWave - 1) / (this.totalWaves - 1)) : 1;
    const L = this.config.level || 1;
    const levelFactor = L <= 10 ? (L - 1) / 10 : 1 + Math.min(1, (L - 10) / 50);

    // Base cadence: Lv 1 Wave 1 ~6.8s -> Lv 10 Final ~3.4s -> Lv 50+ Final ~2.2s
    const minCadence = L <= 10 ? 3.2 : 2.15;
    const baseCadence = Math.max(
      minCadence,
      6.8 - waveProgress * 2.4 - levelFactor * 1.15
    );
    const nextDelay = baseCadence * (0.88 + this.rng() * 0.24);

    // Fairness Guard: check total hazard lanes & guarantee an adjacent escape lane
    const laneCount = this.config.laneCount;
    let activeHazardLanes = 0;
    for (let hl = 0; hl < laneCount; hl++) {
      if (this.isLaneUnderHazard(hl)) activeHazardLanes++;
    }
    const maxAllowedHazards = Math.max(1, laneCount - 2);
    const targetLane = this.heroLane;
    const hasLeftEscape = targetLane > 0 && !this.isLaneUnderHazard(targetLane - 1);
    const hasRightEscape = targetLane < laneCount - 1 && !this.isLaneUnderHazard(targetLane + 1);

    if (
      activeHazardLanes >= maxAllowedHazards ||
      this.isLaneUnderHazard(targetLane) ||
      (!hasLeftEscape && !hasRightEscape) ||
      this.hasLowMobOnLane(targetLane, -1)
    ) {
      // Retry shortly when arena opens up
      this.heroPressureTimer = 0.65;
      return;
    }

    this.heroPressureTimer = nextDelay;

    const roll = this.rng();
    const canUseLaser = this.currentWave >= 2 && (L >= 4 || this.currentWave >= 3);
    const canUseMine = this.currentWave >= 3 && L >= 7;

    if (canUseLaser && roll < 0.34 + waveProgress * 0.14) {
      // Clear telegraphed lane laser strike on hero's lane
      const telegraph = Math.max(0.68, 0.92 - waveProgress * 0.12 - (L > 20 ? 0.06 : 0));
      this.laneLasers.push({
        id: this.nextEntityId++,
        lane: targetLane,
        telegraphTimer: telegraph,
        maxTelegraph: telegraph,
        activeTimer: 0.26,
        color: '#ec4899',
        hitHero: false,
      });
      soundEngine.enemySniperCharge();
    } else if (canUseMine && roll < 0.56) {
      // Telegraphed EMP mine drop near hero zone
      const fuse = Math.max(1.05, 1.32 - waveProgress * 0.14);
      this.laneMines.push({
        id: this.nextEntityId++,
        lane: targetLane,
        y: HERO_Y - 12,
        fuseTimer: fuse,
        maxFuse: fuse,
        exploded: false,
      });
      soundEngine.markLock();
    } else {
      // Telegraphed aimed sniper bolt with clear dotted trajectory
      const telegraph = Math.max(0.54, 0.72 - waveProgress * 0.1);
      const boltSpeed = Math.min(780, this.config.baseSpeed * (2.05 + waveProgress * 0.22));
      soundEngine.markLock();
      this.boltTelegraphs.push({
        id: this.nextEntityId++,
        lane: targetLane,
        fromY: 36,
        timer: telegraph,
        maxTimer: telegraph,
        color: '#fb7185',
        isHeavy: false,
        onFire: () => {
          if (this.status !== 'playing') return;
          this.enemyBolts.push({
            id: this.nextEntityId++,
            lane: targetLane,
            y: 38,
            speed: boltSpeed,
            color: '#fb7185',
            isReflected: false,
            dodged: false,
            showTrajectory: true,
          });
          soundEngine.shot(false);
        },
      });
    }
  }

  private checkWaveOrVictory() {
    if (this.status !== 'playing') return;
    if (this.boss) return;
    if (this.currentWave < this.totalWaves || this.waveQueue.length > 0) return;
    const activeHostiles = this.entities.filter((e) => isHostileKind(e.kind)).length;
    if (activeHostiles > 0) return;
    this.finishRun(true);
  }

  private rollHostileKind(waveProgress: number): ReflexEntityKind {
    const roll = this.rng();
    // Threatening attacker types ramp up noticeably across waves
    const threatMult = 0.72 + waveProgress * 0.85;
    const fastMult = 0.88 + waveProgress * 0.42;
    let acc = 0;
    acc += this.config.shooterChance * threatMult;
    if (roll < acc) return 'shooter';
    acc += this.config.twinGunnerChance * threatMult;
    if (roll < acc) return 'twin_gunner';
    acc += this.config.fanTrooperChance * threatMult;
    if (roll < acc) return 'fan_trooper';
    acc += this.config.laserSniperChance * threatMult;
    if (roll < acc) return 'laser_sniper';
    acc += this.config.minerChance * threatMult;
    if (roll < acc) return 'miner';
    acc += this.config.reflectorChance * (0.85 + waveProgress * 0.4);
    if (roll < acc) return 'reflector';
    acc += this.config.armoredChance * (0.85 + waveProgress * 0.45);
    if (roll < acc) return 'armored';
    acc += this.config.zigzagChance * fastMult;
    if (roll < acc) return 'zigzag';
    acc += this.config.sprinterChance * fastMult;
    if (roll < acc) return 'sprinter';
    return 'standard';
  }

  private startNextWave() {
    this.currentWave += 1;
    const isFinalWave = this.currentWave >= this.totalWaves;
    const waveProgress =
      this.totalWaves > 1 ? Math.min(1, (this.currentWave - 1) / (this.totalWaves - 1)) : 1;

    // Subtle non-blocking wave banner & sound starting from Wave 2+
    if (this.currentWave >= 2) {
      const waveTag = isFinalWave
        ? 'ФИНАЛЬНЫЙ ШКВАЛ'
        : this.currentWave === 2
          ? 'УСКОРЕНИЕ'
          : this.currentWave === 3
            ? 'ПЛОТНЫЙ ПОТОК'
            : 'ОГНЕВОЙ НАТИСК';
      this.waveBannerText = `ВОЛНА ${this.currentWave}/${this.totalWaves} • ${waveTag}`;
      this.waveBannerMaxTimer = 1.45;
      this.waveBannerTimer = 1.45;
      soundEngine.waveStart();
    } else {
      this.waveBannerText = '';
      this.waveBannerTimer = 0;
    }

    const laneCount = this.config.laneCount;
    const avgPerWave = Math.round(this.config.targetKills / Math.max(1, this.totalWaves));
    // Axis 1: Mob count & density grows noticeably wave by wave
    const waveWeight = 0.78 + waveProgress * 0.5;
    const waveHostiles = Math.max(12, Math.round(avgPerWave * waveWeight));

    // Axis 2: Conveyor interval tightens & speed accelerates every wave
    const conveyorGap = Math.max(
      0.26,
      this.config.spawnInterval * (1.06 - waveProgress * 0.28)
    );
    const L = this.config.level || 1;
    const speedMult = 1.0 + waveProgress * (L <= 10 ? 0.16 : 0.26);

    const queue: Array<{ kind: ReflexEntityKind; lane: number; delay: number; speedMult?: number }> = [];
    let added = 0;
    let lastLane = -1;
    let sameLaneStreak = 0;
    // How many conveyor mobs appear between mini-peak figures (tightens on later waves: ~5..7 -> ~3..5)
    let singlesUntilPeak = 3 + Math.floor(this.rng() * 3);

    const pickConveyorLane = (): number => {
      let lane = Math.floor(this.rng() * laneCount);
      if (lane === lastLane && (sameLaneStreak >= 1 || this.rng() < 0.72)) {
        lane = (lane + 1 + Math.floor(this.rng() * (laneCount - 1))) % laneCount;
      }
      if (lane === lastLane) {
        sameLaneStreak += 1;
      } else {
        sameLaneStreak = 0;
        lastLane = lane;
      }
      return lane;
    };

    // Fairness Guard recovery window after rapid multi-target figures
    const recoveryWindow = Math.max(0.36, Math.min(0.5, conveyorGap * 1.05));
    let pendingRecovery = false;

    while (added < waveHostiles) {
      const rem = waveHostiles - added;

      if (singlesUntilPeak <= 0 && rem >= 3) {
        // Insert one of 4 rhythmic mini-peak figures instead of full-row walls
        const figRoll = this.rng();
        const leadDelay = pendingRecovery ? recoveryWindow : conveyorGap * 0.92;
        pendingRecovery = true;

        if (figRoll < 0.30 && rem >= 3) {
          // Figure 1: «Лесенка» (fast cascade L->R or R->L, 0.18–0.24s step)
          const count = Math.min(rem, Math.min(laneCount, 3 + Math.floor(this.rng() * 2) + (waveProgress > 0.6 ? 1 : 0)));
          const leftToRight = this.rng() < 0.5;
          const startLane = Math.floor(this.rng() * (laneCount - count + 1));
          const stepDelay = Math.max(0.18, 0.24 - waveProgress * 0.05);
          for (let k = 0; k < count; k++) {
            const lane = leftToRight ? startLane + k : startLane + (count - 1 - k);
            queue.push({
              kind: this.rollHostileKind(waveProgress),
              lane,
              delay: k === 0 ? leadDelay : stepDelay,
              speedMult,
            });
            lastLane = lane;
          }
          added += count;
        } else if (figRoll < 0.56 && rem >= 3) {
          // Figure 2: «Клещи» (both outer flanks -> 0.35s later strike at center)
          const centerLane = Math.floor(laneCount / 2);
          queue.push({
            kind: this.rollHostileKind(waveProgress),
            lane: 0,
            delay: leadDelay,
            speedMult,
          });
          queue.push({
            kind: this.rollHostileKind(waveProgress),
            lane: laneCount - 1,
            delay: 0.06,
            speedMult,
          });
          queue.push({
            kind: this.rng() < 0.5 ? 'sprinter' : this.rollHostileKind(waveProgress),
            lane: centerLane,
            delay: 0.35,
            speedMult: speedMult * 1.04,
          });
          lastLane = centerLane;
          added += 3;
        } else if (figRoll < 0.78 && rem >= 2) {
          // Figure 3: «Двойной залп» (2 targets back-to-back on the same lane)
          const lane = pickConveyorLane();
          const doubleDelay = Math.max(0.2, 0.25 - waveProgress * 0.04);
          queue.push({
            kind: this.rollHostileKind(waveProgress),
            lane,
            delay: leadDelay,
            speedMult,
          });
          queue.push({
            kind: this.rng() < 0.55 ? 'sprinter' : this.rollHostileKind(waveProgress),
            lane,
            delay: doubleDelay,
            speedMult,
          });
          lastLane = lane;
          added += 2;
        } else {
          // Figure 4: «Зигзаг» (alternating adjacent lanes: A -> B -> A -> B)
          const count = Math.min(rem, 3 + (waveProgress > 0.45 && rem >= 4 ? 1 : 0));
          const baseLane = Math.floor(this.rng() * (laneCount - 1));
          const zigDelay = Math.max(0.2, 0.25 - waveProgress * 0.04);
          for (let k = 0; k < count; k++) {
            const lane = k % 2 === 0 ? baseLane : baseLane + 1;
            queue.push({
              kind: this.rollHostileKind(waveProgress),
              lane,
              delay: k === 0 ? leadDelay : zigDelay,
              speedMult,
            });
            lastLane = lane;
          }
          added += count;
        }

        // Next mini-peak after 3–6 conveyor mobs (more frequent on later waves)
        const minGapMobs = waveProgress > 0.5 ? 3 : 4;
        const maxExtra = waveProgress > 0.5 ? 2 : 3;
        singlesUntilPeak = minGapMobs + Math.floor(this.rng() * maxExtra);
      } else {
        // Chaotic conveyor stream: 1–2 targets spaced naturally across varied lanes
        const jitter = 0.86 + this.rng() * 0.28;
        const delay = pendingRecovery ? recoveryWindow : conveyorGap * jitter;
        pendingRecovery = false;
        const lane = pickConveyorLane();
        queue.push({
          kind: this.rollHostileKind(waveProgress),
          lane,
          delay,
          speedMult,
        });
        added += 1;
        singlesUntilPeak -= 1;

        // Occasional paired staggered conveyor beat (2nd mob on a different lane 0.19s later)
        if (rem >= 2 && singlesUntilPeak > 0 && this.rng() < 0.24 + waveProgress * 0.18) {
          const secondLane = pickConveyorLane();
          queue.push({
            kind: this.rollHostileKind(waveProgress),
            lane: secondLane,
            delay: Math.max(0.18, conveyorGap * 0.46),
            speedMult,
          });
          added += 1;
          singlesUntilPeak -= 1;
        }
      }
    }

    // Bonus drones: guaranteed Chrono drone in penultimate wave + optional Repair/Chrono earlier
    if (this.currentWave === this.totalWaves - 1) {
      queue.splice(Math.floor(queue.length * 0.65), 0, {
        kind: 'chrono',
        lane: Math.floor(this.rng() * laneCount),
        delay: 0.25,
        speedMult: 1,
      });
      this.bonusSpawnedInLevel += 1;
    } else if (this.currentWave === 2 && this.bonusSpawnedInLevel < 2) {
      const bonusKind: ReflexEntityKind = this.lives < this.maxLives ? 'repair' : 'chrono';
      queue.splice(Math.floor(queue.length * 0.5), 0, {
        kind: bonusKind,
        lane: Math.floor(this.rng() * laneCount),
        delay: 0.25,
        speedMult: 1,
      });
      this.bonusSpawnedInLevel += 1;
    }

    // Sync totalEnemiesInLevel accurately with actual generated hostiles across waves
    const actualWaveHostiles = queue.filter((q) => isHostileKind(q.kind)).length;
    if (this.currentWave === 1) {
      this.totalEnemiesInLevel = actualWaveHostiles * this.totalWaves;
    } else {
      const remainingWaves = Math.max(0, this.totalWaves - this.currentWave);
      const avgFuture = Math.round(actualWaveHostiles * (remainingWaves > 0 ? 1.08 : 0));
      const alreadyDone =
        this.kills + this.entities.filter((e) => isHostileKind(e.kind)).length;
      this.totalEnemiesInLevel = Math.max(
        alreadyDone + actualWaveHostiles,
        alreadyDone + actualWaveHostiles + remainingWaves * avgFuture
      );
    }

    this.waveQueue = queue;
    // Keep flow seamless: 0.1s on Wave 1, ~0.24s continuous step on subsequent waves
    this.spawnTimer = this.currentWave === 1 ? 0.1 : Math.min(0.28, conveyorGap * 0.55);
    this.pushHud(true);
  }

  private spawnEntity(kind: ReflexEntityKind, lane: number, waveSpeedMult = 1) {
    let speed = this.config.baseSpeed * waveSpeedMult;
    if (kind === 'sprinter') {
      speed = Math.min(450, speed * 1.28);
      if (this.elapsedTime > 0.2) soundEngine.dodge();
    } else if (kind === 'zigzag') speed *= 1.08;
    else if (kind === 'armored') speed *= 0.82;
    else if (kind === 'shooter' || kind === 'twin_gunner') speed *= 0.9;
    else if (kind === 'fan_trooper' || kind === 'laser_sniper' || kind === 'miner') speed *= 0.84;
    else if (kind === 'reflector') speed *= 0.86;
    else if (kind === 'decoy') speed *= 0.92;
    else if (kind === 'chrono' || kind === 'repair') speed *= 0.96;

    // Slight per-unit speed variation (+/- 6%)
    speed *= 0.94 + this.rng() * 0.12;

    const jumpDir: -1 | 1 = this.rng() < 0.5 ? -1 : 1;
    const jumpTriggerY = 300 + this.rng() * 170;

    this.entities.push({
      id: this.nextEntityId++,
      kind,
      lane,
      visualLane: lane,
      y: -26,
      speed,
      shieldActive: kind === 'armored',
      hitFlash: 0,
      age: 0,
      jumpTriggerY,
      jumpDirection: kind === 'zigzag' ? jumpDir : 0,
      jumpState: 'none',
      jumpTimer: 0,
      jumpTargetLane: lane,
      afterimageLane: lane,
      afterimageTimer: 0,
      fireCd: 0.45 + this.rng() * 0.55,
      chargeTimer: 0,
      maxCharge: kind === 'fan_trooper' ? 0.6 : 0.45,
      recoil: 0,
      twinShotLeft: 1,
      reflectTimer: 1.0 + this.rng() * 0.6,
      reflectActive: false,
      yieldFactor: 1,
    });
  }

  private spawnBurst(xNorm: number, yLogical: number, color: string, count: number) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (this.rng() - 0.5) * 0.5;
      const spd = 0.16 + this.rng() * 0.42;
      this.particles.push({
        x: xNorm,
        y: yLogical,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd * 320,
        size: 2.2 + this.rng() * 2.8,
        color,
        life: 0.24 + this.rng() * 0.22,
        maxLife: 0.46,
      });
    }
  }

  private addFloatText(xNorm: number, yLogical: number, text: string, color: string, scale = 1) {
    this.floatTexts.push({
      x: Math.max(0.14, Math.min(0.86, xNorm)),
      y: yLogical,
      text,
      color,
      life: 0.72,
      maxLife: 0.72,
      scale,
    });
  }

  private getLaneCenterNorm(laneFloat: number): number {
    return (laneFloat + 0.5) / this.config.laneCount;
  }

  private pushHud(force: boolean) {
    if (!force && this.destroyed) return;
    this.lastHudPush = performance.now();
    if (this.status === 'playing' || this.status === 'paused') {
      try {
        musicEngine.update({
          combo: this.combo,
          bossActive: Boolean(this.boss && this.boss.hp > 0),
          bossPhase: this.boss ? (this.boss.phase as 1 | 2 | 3) : 1,
          stasisActive: this.chronoTimer > 0,
          overdriveActive: this.overloadTimer > 0,
          paused: this.status === 'paused',
          hpRatio: this.maxLives > 0 ? this.lives / this.maxLives : 1,
        });
      } catch {
        // ignore
      }
    }
    const bannerElapsed = Math.max(0, this.waveBannerMaxTimer - this.waveBannerTimer);
    const waveBannerAlpha =
      !this.waveBannerText || this.waveBannerTimer <= 0
        ? 0
        : bannerElapsed < 0.15
          ? bannerElapsed / 0.15
          : this.waveBannerTimer < 0.45
            ? Math.max(0, this.waveBannerTimer / 0.45)
            : 1;

    this.onHudUpdate({
      level: this.config.level,
      laneCount: this.config.laneCount,
      trialFormatLabel: this.config.trialFormatLabel,
      currentWave: Math.max(1, this.currentWave),
      totalWaves: this.totalWaves,
      waveBannerText: this.waveBannerText,
      waveBannerAlpha,
      kills: this.kills,
      targetKills: this.config.targetKills,
      totalEnemiesInLevel: this.totalEnemiesInLevel,
      lives: this.lives,
      maxLives: this.maxLives,
      combo: this.combo,
      maxCombo: this.maxCombo,
      flowMultiplier: this.flowMultiplier,
      flowStreak: this.flowStreak,
      score: this.score,
      accuracy: this.getAccuracy(),
      chronoRemaining: this.chronoTimer,
      overloadRemaining: this.overloadTimer,
      overloadCharge: this.overloadCharge,
      rollCooldown: this.rollCooldown,
      rollMaxCooldown: this.rollMaxCooldown,
      timeRemaining: this.config.timeLimitSec
        ? Math.max(0, this.config.timeLimitSec - this.elapsedTime)
        : null,
      boss: this.boss
        ? {
            name: this.boss.name,
            subtitle: this.boss.subtitle,
            hp: this.boss.hp,
            maxHp: this.boss.maxHp,
            phase: this.boss.phase,
            accentColor: this.boss.accentColor,
            coreColor: this.boss.coreColor,
            attackLabel: this.boss.attackLabelTimer > 0 ? this.boss.attackLabel : '',
          }
        : null,
      elapsedTime: this.elapsedTime,
      status: this.status,
    });
  }

  // ==================== RENDERING (ZERO ctx.shadowBlur) ====================

  private render() {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const scaleY = h / LOGICAL_HEIGHT;
    const laneCount = this.config.laneCount;
    const laneW = w / laneCount;

    ctx.save();

    // Screen shake on damage / heavy impacts (respects user toggle)
    if (this.screenShake > 0.2 && isScreenShakeEnabled()) {
      const clamped = Math.min(8, this.screenShake);
      const sx = (Math.random() - 0.5) * clamped;
      const sy = (Math.random() - 0.5) * clamped * 0.65;
      ctx.translate(sx, sy);
    }

    // 1. Tactical arena backdrop (10 unique themes per decade)
    const theme = this.config.theme;
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    if (this.chronoTimer > 0) {
      bgGrad.addColorStop(0, '#07182b');
      bgGrad.addColorStop(0.55, '#0b1e36');
      bgGrad.addColorStop(1, '#081326');
    } else {
      bgGrad.addColorStop(0, theme.bgTop);
      bgGrad.addColorStop(1, theme.bgBottom);
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle moving starfield
    for (const star of this.stars) {
      ctx.fillStyle =
        this.chronoTimer > 0
          ? `rgba(125, 211, 252, ${star.alpha})`
          : theme.starColor;
      ctx.fillRect(star.x * w, star.y * scaleY, star.size, star.size * 1.4);
    }

    // 2. Lane columns, active highlight & tap feedback
    for (let i = 0; i < laneCount; i++) {
      const lx = i * laneW;
      // Alternating subtle lane contrast for crisp 5–8 lane readability
      if (i % 2 === 1) {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.032)';
        ctx.fillRect(lx, 0, laneW, h);
      }

      // Active hero lane soft glow
      if (i === this.heroLane) {
        const activeGrad = ctx.createLinearGradient(0, 0, 0, h);
        activeGrad.addColorStop(0, 'rgba(45, 212, 191, 0.03)');
        activeGrad.addColorStop(0.72, 'rgba(45, 212, 191, 0.09)');
        activeGrad.addColorStop(1, 'rgba(56, 189, 248, 0.16)');
        ctx.fillStyle = activeGrad;
        ctx.fillRect(lx, 0, laneW, h);
      } else if (laneCount === 8 && Math.abs(i - this.heroLane) === 1) {
        // Subtle adjacent lane highlight for 8-lane Expert clarity
        ctx.fillStyle = 'rgba(56, 189, 248, 0.035)';
        ctx.fillRect(lx, 0, laneW, h);
      }

      // Tap flash
      if (this.laneFlash[i] > 0) {
        ctx.fillStyle = `rgba(56, 189, 248, ${this.laneFlash[i] * 0.35})`;
        ctx.fillRect(lx, 0, laneW, h);
      }

      // Error flash
      if (this.laneErrorFlash[i] > 0) {
        ctx.fillStyle = `rgba(244, 63, 94, ${this.laneErrorFlash[i] * 0.45})`;
        ctx.fillRect(lx, 0, laneW, h);
      }

      // Crisp thin vertical lane divider
      if (i > 0) {
        ctx.strokeStyle =
          i === this.heroLane || i === this.heroLane + 1
            ? 'rgba(56, 189, 248, 0.38)'
            : 'rgba(148, 163, 184, 0.16)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(Math.round(lx) + 0.5, 0);
        ctx.lineTo(Math.round(lx) + 0.5, h);
        ctx.stroke();
      }
    }

    // Subtle horizontal distance markers
    ctx.strokeStyle = theme.gridTint;
    ctx.lineWidth = 1;
    for (let gy = 200; gy <= 800; gy += 200) {
      const py = Math.round(gy * scaleY) + 0.5;
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(w, py);
      ctx.stroke();
    }

    // 3. Breach defense line
    const breachPy = BREACH_Y * scaleY;
    ctx.fillStyle = 'rgba(244, 63, 94, 0.08)';
    ctx.fillRect(0, breachPy, w, h - breachPy);

    ctx.strokeStyle = 'rgba(244, 63, 94, 0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(0, breachPy);
    ctx.lineTo(w, breachPy);
    ctx.stroke();
    ctx.setLineDash([]);

    // Lane tap numbers along bottom edge (11px legible monospace)
    ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < laneCount; i++) {
      ctx.fillStyle =
        i === this.heroLane ? 'rgba(103, 232, 249, 0.92)' : 'rgba(148, 163, 184, 0.42)';
      ctx.fillText(String(i + 1), (i + 0.5) * laneW, h - 11);
    }

    // 4. Pulse laser beams (supports diagonal beam to Boss core via toLane)
    for (const beam of this.beams) {
      const alpha = Math.max(0, beam.life / beam.maxLife);
      const bx1 = (beam.lane + 0.5) * laneW;
      const bx2 = ((beam.toLane ?? beam.lane) + 0.5) * laneW;
      const y1 = beam.fromY * scaleY;
      const y2 = beam.toY * scaleY;

      // Outer glow ribbon (layered translucent stroke, zero shadowBlur)
      ctx.strokeStyle = beam.color;
      ctx.globalAlpha = alpha * 0.34;
      ctx.lineWidth = beam.width * 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(bx1, y1);
      ctx.lineTo(bx2, y2);
      ctx.stroke();

      // Core beam
      ctx.strokeStyle = beam.coreColor;
      ctx.globalAlpha = alpha * 0.96;
      ctx.lineWidth = Math.max(2, beam.width * 0.55);
      ctx.beginPath();
      ctx.moveTo(bx1, y1);
      ctx.lineTo(bx2, y2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Helper: vector warning triangle (zero text emoji ⚠)
    const drawWarnTriangle = (cx: number, cy: number, sz: number, fill: string) => {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx, cy - sz);
      ctx.lineTo(cx + sz * 0.95, cy + sz * 0.78);
      ctx.lineTo(cx - sz * 0.95, cy + sz * 0.78);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = '#020617';
      ctx.fillRect(cx - 1.1, cy - sz * 0.38, 2.2, sz * 0.62);
      ctx.fillRect(cx - 1.1, cy + sz * 0.36, 2.2, 2.2);
      ctx.restore();
    };

    // Helper: vector checkmark (zero text glyph ✓)
    const drawCheckMark = (cx: number, cy: number, sz: number, color: string) => {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - sz * 0.65, cy + sz * 0.05);
      ctx.lineTo(cx - sz * 0.15, cy + sz * 0.55);
      ctx.lineTo(cx + sz * 0.7, cy - sz * 0.55);
      ctx.stroke();
      ctx.restore();
    };

    const heroPyRef = HERO_Y * scaleY;

    // 4.4. Boss exposed core golden vulnerability lanes (×2 DMG!) at HERO_Y - 62 + glowing energy node
    if (this.boss && this.boss.exposedLanes.length > 0) {
      const pulse = 0.16 + Math.sin(this.elapsedTime * 16) * 0.06;
      const bossY = this.boss.y * scaleY;
      for (const exLane of this.boss.exposedLanes) {
        const lx = exLane * laneW;
        const cx = (exLane + 0.5) * laneW;
        ctx.fillStyle = `rgba(250, 204, 21, ${pulse})`;
        ctx.fillRect(lx, 0, laneW, h);
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2;
        ctx.strokeRect(lx + 1, 2, laneW - 2, h - 4);

        // Glowing target energy node in exposed lane connected visually to Boss
        const nodeR = 8 + Math.sin(this.elapsedTime * 14) * 2;
        ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
        ctx.beginPath();
        ctx.arc(cx, bossY + 26, nodeR * 1.65, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(cx, bossY + 26, nodeR * 0.72, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.font = '800 11px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fef08a';
        ctx.fillText('×2 УРОН', cx, heroPyRef - 62);
      }
    }

    // 4.5. Boss safe-lane green-teal corridor hints with vector checkmark at HERO_Y - 38
    if (this.boss && this.boss.safeLanesHint.length > 0) {
      const pulse = 0.12 + Math.sin(this.elapsedTime * 14) * 0.05;
      for (const safeLane of this.boss.safeLanesHint) {
        ctx.fillStyle = `rgba(45, 212, 191, ${pulse})`;
        ctx.fillRect(safeLane * laneW, 0, laneW, h);
        drawCheckMark((safeLane + 0.5) * laneW, heroPyRef - 38, 10, '#5eead4');
      }
    }

    // 4.6. Lane lasers (high-contrast danger corridor + fill bar + vector warning at HERO_Y - 84)
    for (const laser of this.laneLasers) {
      const laneX = laser.lane * laneW;
      const lx = (laser.lane + 0.5) * laneW;
      if (laser.telegraphTimer > 0) {
        const ratio = Math.max(0, Math.min(1, 1 - laser.telegraphTimer / laser.maxTelegraph));
        const blink = Math.floor(this.elapsedTime * 16) % 2 === 0;
        ctx.fillStyle = `rgba(244, 63, 94, ${0.12 + ratio * 0.22})`;
        ctx.fillRect(laneX, 0, laneW, h);
        ctx.fillStyle = `rgba(251, 146, 60, ${0.18 + ratio * 0.2})`;
        ctx.fillRect(laneX + 2, 0, laneW - 4, h * ratio);
        ctx.strokeStyle = blink ? '#ffffff' : laser.color;
        ctx.globalAlpha = 0.65 + ratio * 0.35;
        ctx.lineWidth = 2.2;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(lx, 0);
        ctx.lineTo(lx, h);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
        drawWarnTriangle(lx, heroPyRef - 84, 9.5, blink ? '#fef08a' : '#fb7185');
      } else {
        ctx.fillStyle = laser.color;
        ctx.globalAlpha = 0.38;
        ctx.fillRect(laneX + laneW * 0.1, 0, laneW * 0.8, h);
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = 0.95;
        ctx.fillRect(lx - 3.5, 0, 7, h);
        ctx.globalAlpha = 1;
      }
    }

    // 4.7. Lane mines (shrinking fuse ring + pulsing danger dot)
    for (const mine of this.laneMines) {
      const mx = (mine.lane + 0.5) * laneW;
      const my = mine.y * scaleY;
      const ratio = Math.max(0, mine.fuseTimer / mine.maxFuse);
      const maxR = Math.max(14, laneW * 0.42);
      ctx.fillStyle = ratio < 0.35 ? 'rgba(244, 63, 94, 0.22)' : 'rgba(16, 185, 129, 0.18)';
      ctx.beginPath();
      ctx.arc(mx, my, maxR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = ratio < 0.35 ? '#f43f5e' : '#34d399';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(mx, my, Math.max(5, maxR * ratio), 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = ratio < 0.35 ? '#fda4af' : '#a7f3d0';
      ctx.beginPath();
      ctx.arc(mx, my, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4.75. Предвыстрельная телеграфия быстрых/тяжёлых снарядов Босса (рисуется ПОД мобами, строго без shadowBlur)
    for (const tel of this.boltTelegraphs) {
      const laneX = tel.lane * laneW;
      const lx = (tel.lane + 0.5) * laneW;
      const startY = tel.fromY * scaleY;
      const progress = Math.max(0, Math.min(1, 1 - tel.timer / tel.maxTimer));
      const blink = Math.floor(this.elapsedTime * 20) % 2 === 0;

      ctx.fillStyle = tel.color;
      ctx.globalAlpha = (tel.isHeavy ? 0.09 : 0.06) + progress * (tel.isHeavy ? 0.14 : 0.1);
      ctx.fillRect(laneX + 2, startY, laneW - 4, h - startY);

      ctx.strokeStyle = blink ? '#ffffff' : tel.color;
      ctx.globalAlpha = 0.45 + progress * 0.45;
      ctx.lineWidth = tel.isHeavy ? 2.2 : 1.5;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(lx, startY);
      ctx.lineTo(lx, h);
      ctx.stroke();
      ctx.setLineDash([]);

      const lockR = Math.max(5, (tel.isHeavy ? 17 : 13) * (1 - progress * 0.55));
      ctx.strokeStyle = blink ? '#fef08a' : tel.color;
      ctx.globalAlpha = 0.7 + progress * 0.3;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(lx, heroPyRef - lockR);
      ctx.lineTo(lx + lockR, heroPyRef);
      ctx.lineTo(lx, heroPyRef + lockR);
      ctx.lineTo(lx - lockR, heroPyRef);
      ctx.closePath();
      ctx.stroke();

      if (tel.isHeavy) {
        ctx.globalAlpha = 0.92;
        drawWarnTriangle(lx, heroPyRef - lockR - 10, 7.5, blink ? '#fef08a' : '#fb7185');
      }
      ctx.globalAlpha = 1;
    }

    // 4.8. Z-order: трассеры, «усы» кассетного сброса и компактные энерго-иглы вражеских пуль (без shadowBlur)
    for (const bolt of this.enemyBolts) {
      const bx = (bolt.lane + 0.5) * laneW;
      const by = bolt.y * scaleY;

      if (bolt.showTrajectory) {
        ctx.strokeStyle = bolt.color;
        ctx.globalAlpha = 0.24;
        ctx.lineWidth = 1.2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx, h);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      }

      if (bolt.isClusterCore) {
        // Side split-whiskers warning at y=460 pointing to adjacent lanes BEFORE split
        if (!bolt.clusterDetonated && bolt.y < 460) {
          const splitY = 460 * scaleY;
          ctx.strokeStyle = '#fb7185';
          ctx.globalAlpha = 0.65;
          ctx.lineWidth = 1.6;
          ctx.setLineDash([4, 4]);
          for (const adj of [bolt.lane - 1, bolt.lane + 1]) {
            if (adj >= 0 && adj < laneCount) {
              const adjX = (adj + 0.5) * laneW;
              ctx.beginPath();
              ctx.moveTo(bx, splitY);
              ctx.lineTo(adjX, splitY + 14);
              ctx.lineTo(adjX, h);
              ctx.stroke();
            }
          }
          ctx.setLineDash([]);
          ctx.globalAlpha = 1;
        }

        const pulse = 1 + Math.sin(this.elapsedTime * 18) * 0.14;
        ctx.fillStyle = '#f43f5e';
        ctx.globalAlpha = 0.22;
        ctx.beginPath();
        ctx.arc(bx, by, 10.5 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;

        ctx.fillStyle = '#e11d48';
        ctx.strokeStyle = '#fda4af';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(bx, by + 9.5);
        ctx.lineTo(bx + 6.5, by);
        ctx.lineTo(bx, by - 9.5);
        ctx.lineTo(bx - 6.5, by);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(bx, by, 3, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const isBoss = Boolean(bolt.isBossBolt);
        const halfW = isBoss ? 3.2 : 2.5;
        const tipY = by + (isBoss ? 10 : 8.5);
        const backY = by - (isBoss ? 9 : 7.5);
        const tailLen = isBoss ? 18 : 13;

        ctx.fillStyle = bolt.color;
        ctx.globalAlpha = isBoss ? 0.28 : 0.22;
        ctx.beginPath();
        ctx.moveTo(bx, tipY + 2);
        ctx.lineTo(bx + halfW * 1.45, by);
        ctx.lineTo(bx, backY - tailLen);
        ctx.lineTo(bx - halfW * 1.45, by);
        ctx.closePath();
        ctx.fill();

        ctx.globalAlpha = 0.96;
        ctx.fillStyle = bolt.color;
        ctx.strokeStyle = isBoss ? '#fda4af' : bolt.color;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(bx, tipY);
        ctx.lineTo(bx + halfW, by - 1);
        ctx.lineTo(bx, backY);
        ctx.lineTo(bx - halfW, by - 1);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.moveTo(bx, tipY - 2.2);
        ctx.lineTo(bx + halfW * 0.44, by - 0.5);
        ctx.lineTo(bx, backY + 2.8);
        ctx.lineTo(bx - halfW * 0.44, by - 0.5);
        ctx.closePath();
        ctx.fill();
      }
    }

    // 5. Entities (scaled cleanly to lane width for 5–8 lanes)
    const entityRadius = Math.max(11, Math.min(22, laneW * 0.34));
    for (const entity of this.entities) {
      const ex = (entity.visualLane + 0.5) * laneW;
      const ey = entity.y * scaleY;
      this.drawEntity(ctx, entity, ex, ey, entityRadius, laneW);
    }

    // 5.5. Boss Flagship (strictly bounded within laneW * 0.94)
    if (this.boss) {
      const bx = (this.boss.visualLane + 0.5) * laneW;
      const by = this.boss.y * scaleY;
      this.drawBoss(ctx, this.boss, bx, by, Math.max(16, Math.min(30, laneW * 0.41)), laneW);
    }

    // 6. Hero Ship («Импульсная винтовка Полигона» + skin customization)
    const heroX = (this.heroVisualLane + 0.5) * laneW;
    const heroPy = HERO_Y * scaleY + this.heroRecoil * scaleY * 0.6;
    this.drawHero(ctx, heroX, heroPy, Math.max(12, Math.min(22, laneW * 0.35)));

    // 7. Shockwave rings
    for (const r of this.rings) {
      const alpha = Math.max(0, r.life / r.maxLife);
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = alpha * 0.75;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(r.x * w, r.y * scaleY, r.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // 8. Directional triangular debris particles (replaces uniform squares)
    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      const px = p.x * w;
      const py = p.y * scaleY;
      const ang = Math.atan2(p.vy, p.vx * w);
      const sz = p.size * (0.65 + alpha * 0.5);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.moveTo(px + Math.cos(ang) * sz * 1.4, py + Math.sin(ang) * sz * 1.4);
      ctx.lineTo(px + Math.cos(ang + 2.3) * sz * 0.8, py + Math.sin(ang + 2.3) * sz * 0.8);
      ctx.lineTo(px + Math.cos(ang - 2.3) * sz * 0.8, py + Math.sin(ang - 2.3) * sz * 0.8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 9. Floating combat callouts (>= 11px legible)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const f of this.floatTexts) {
      const alpha = Math.min(1, (f.life / f.maxLife) * 1.4);
      const fontSize = Math.max(11, Math.round(12 * f.scale));
      ctx.font = `800 ${fontSize}px system-ui, -apple-system, sans-serif`;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#020617';
      ctx.fillText(f.text, f.x * w + 1, f.y * scaleY + 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x * w, f.y * scaleY);
    }
    ctx.globalAlpha = 1;

    // 10. Chrono / Flow screen border tint
    if (this.chronoTimer > 0) {
      const pulse = 0.16 + Math.sin(this.elapsedTime * 8) * 0.05;
      ctx.strokeStyle = `rgba(56, 189, 248, ${pulse + 0.25})`;
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, w - 6, h - 6);
    } else if (this.flowMultiplier >= 2) {
      const pulse = 0.14 + Math.sin(this.elapsedTime * 10) * 0.06;
      const flowColor =
        this.flowMultiplier >= 5
          ? `rgba(250, 204, 21, ${pulse + 0.22})`
          : this.flowMultiplier >= 3
          ? `rgba(192, 132, 252, ${pulse + 0.18})`
          : `rgba(56, 189, 248, ${pulse + 0.15})`;
      ctx.strokeStyle = flowColor;
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, w - 4, h - 4);
    }

    // 11. Damage / Heal screen vignette
    if (this.damageFlash > 0) {
      const a = Math.min(0.45, this.damageFlash * 0.9);
      ctx.fillStyle = `rgba(225, 29, 72, ${a * 0.55})`;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = `rgba(244, 63, 94, ${a + 0.35})`;
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, w - 10, h - 10);
    } else if (this.healFlash > 0) {
      const a = Math.min(0.35, this.healFlash * 0.85);
      ctx.strokeStyle = `rgba(52, 211, 153, ${a + 0.2})`;
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, w - 8, h - 8);
    }

    ctx.restore();
  }

  private drawHero(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
    ctx.save();
    ctx.translate(x, y);

    const rolling = this.rollActiveTimer > 0;
    if (rolling) {
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.48, 0, Math.PI * 2);
      ctx.stroke();
    } else if (this.heroInvulnTimer > 0 && Math.floor(this.elapsedTime * 18) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }

    const overloaded = this.overloadTimer > 0;
    const isStriker = this.heroSkinId === 'reflex_striker';
    const accent = overloaded
      ? '#fbbf24'
      : isStriker
      ? '#22d3ee'
      : '#38bdf8';
    const trim = isStriker ? '#fde047' : accent;
    const core = overloaded ? '#fef08a' : isStriker ? '#fef9c3' : '#e0f2fe';

    // Thruster flame underneath
    const flameLen = r * (0.65 + Math.sin(this.elapsedTime * 36) * 0.18);
    ctx.fillStyle = isStriker ? 'rgba(250, 204, 21, 0.42)' : 'rgba(56, 189, 248, 0.35)';
    ctx.beginPath();
    ctx.moveTo(-r * 0.36, r * 0.55);
    ctx.lineTo(0, r * 0.55 + flameLen);
    ctx.lineTo(r * 0.36, r * 0.55);
    ctx.closePath();
    ctx.fill();

    // Soft halo circle (zero shadowBlur)
    ctx.fillStyle = isStriker ? 'rgba(34, 211, 238, 0.18)' : 'rgba(56, 189, 248, 0.14)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.28, 0, Math.PI * 2);
    ctx.fill();

    // Twin precision pulse barrels
    ctx.fillStyle = isStriker ? '#e2e8f0' : '#cbd5e1';
    ctx.fillRect(-r * 0.42, -r * 1.08, r * 0.18, r * 0.72);
    ctx.fillRect(r * 0.24, -r * 1.08, r * 0.18, r * 0.72);
    ctx.fillStyle = trim;
    ctx.fillRect(-r * 0.42, -r * 1.16, r * 0.18, r * 0.18);
    ctx.fillRect(r * 0.24, -r * 1.16, r * 0.18, r * 0.18);

    // Swept tactical wings
    ctx.fillStyle = isStriker ? '#0f172a' : '#1e293b';
    ctx.strokeStyle = trim;
    ctx.lineWidth = isStriker ? 2 : 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.98);
    ctx.lineTo(r * 0.94, r * 0.46);
    ctx.lineTo(r * 0.42, r * 0.62);
    ctx.lineTo(0, r * 0.34);
    ctx.lineTo(-r * 0.42, r * 0.62);
    ctx.lineTo(-r * 0.94, r * 0.46);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Reflex Striker lightning chevron wing stripes
    if (isStriker) {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-r * 0.64, r * 0.3);
      ctx.lineTo(-r * 0.28, -r * 0.18);
      ctx.moveTo(r * 0.64, r * 0.3);
      ctx.lineTo(r * 0.28, -r * 0.18);
      ctx.stroke();
    }

    // Central cockpit & energy core
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.64);
    ctx.lineTo(r * 0.28, r * 0.18);
    ctx.lineTo(0, r * 0.32);
    ctx.lineTo(-r * 0.28, r * 0.18);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, -r * 0.12, r * 0.16, 0, Math.PI * 2);
    ctx.fill();

    // Muzzle flash
    if (this.muzzleFlash > 0) {
      ctx.fillStyle = isStriker ? 'rgba(254, 240, 138, 0.88)' : 'rgba(224, 242, 254, 0.85)';
      ctx.beginPath();
      ctx.arc(0, -r * 1.18, r * 0.38, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawEntity(
    ctx: CanvasRenderingContext2D,
    entity: ReflexEntity,
    x: number,
    y: number,
    r: number,
    laneW: number
  ) {
    ctx.save();

    // Zigzag telegraph arrow before phase jump (0.4s)
    if (entity.kind === 'zigzag' && entity.jumpState === 'telegraph') {
      const targetX = (entity.jumpTargetLane + 0.5) * laneW;
      const dir = targetX > x ? 1 : -1;
      const pulse = 0.55 + Math.sin(this.elapsedTime * 32) * 0.35;

      // Dashed phase corridor
      ctx.strokeStyle = `rgba(216, 180, 254, ${pulse})`;
      ctx.lineWidth = 2.4;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(targetX, y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Arrowhead at target lane
      const ax = targetX - dir * 2;
      ctx.fillStyle = `rgba(233, 213, 255, ${pulse + 0.1})`;
      ctx.beginPath();
      ctx.moveTo(ax + dir * 7, y);
      ctx.lineTo(ax - dir * 5, y - 6);
      ctx.lineTo(ax - dir * 5, y + 6);
      ctx.closePath();
      ctx.fill();

      // Ghost target circle
      ctx.strokeStyle = `rgba(192, 132, 252, ${pulse * 0.75})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(targetX, y, r * 0.65, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Zigzag afterimage ghost on previous lane
    if (entity.kind === 'zigzag' && (entity.afterimageTimer ?? 0) > 0) {
      const ghostX = ((entity.afterimageLane ?? entity.lane) + 0.5) * laneW;
      ctx.save();
      ctx.globalAlpha = Math.min(0.42, (entity.afterimageTimer ?? 0) * 1.7);
      ctx.strokeStyle = '#d8b4fe';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(ghostX, y + r * 0.85);
      ctx.lineTo(ghostX + r * 0.85, y);
      ctx.lineTo(ghostX, y - r * 0.72);
      ctx.lineTo(ghostX - r * 0.85, y);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }

    ctx.translate(x, y);

    if (entity.kind === 'standard') {
      // 2-layer Crimson-orange drone interceptor with blinking visor & subtle bank
      const bank = Math.sin(entity.age * 7 + entity.id) * 0.08;
      ctx.rotate(bank);
      ctx.fillStyle = 'rgba(244, 63, 94, 0.16)';
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.12, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(251, 146, 60, 0.58)';
      ctx.beginPath();
      ctx.moveTo(-r * 0.28, -r * 0.65);
      ctx.lineTo(0, -r * 1.22);
      ctx.lineTo(r * 0.28, -r * 0.65);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = entity.hitFlash > 0 ? '#9f1239' : '#3b0f1e';
      ctx.strokeStyle = entity.hitFlash > 0 ? '#ffffff' : '#fb7185';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.94);
      ctx.lineTo(r * 0.88, -r * 0.32);
      ctx.lineTo(r * 0.4, -r * 0.7);
      ctx.lineTo(0, -r * 0.42);
      ctx.lineTo(-r * 0.4, -r * 0.7);
      ctx.lineTo(-r * 0.88, -r * 0.32);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner armor plate
      ctx.fillStyle = '#68152d';
      ctx.beginPath();
      ctx.moveTo(0, r * 0.56);
      ctx.lineTo(r * 0.46, -r * 0.18);
      ctx.lineTo(-r * 0.46, -r * 0.18);
      ctx.closePath();
      ctx.fill();

      // Blinking visor eye
      const eyeBright = Math.sin(this.elapsedTime * 10 + entity.id) > -0.2;
      ctx.fillStyle = eyeBright ? '#fda4af' : '#fb7185';
      ctx.beginPath();
      ctx.arc(0, r * 0.1, r * 0.24, 0, Math.PI * 2);
      ctx.fill();
    } else if (entity.kind === 'sprinter') {
      // Sleek amber needle-interceptor with tapered wedge speed lines (no fillRect tail)
      ctx.fillStyle = 'rgba(245, 158, 11, 0.28)';
      ctx.beginPath();
      ctx.moveTo(-r * 0.3, -r * 0.55);
      ctx.lineTo(0, -r * 2.05);
      ctx.lineTo(r * 0.3, -r * 0.55);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(253, 224, 71, 0.5)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-r * 0.56, -r * 0.6);
      ctx.lineTo(-r * 0.4, -r * 1.45);
      ctx.moveTo(r * 0.56, -r * 0.6);
      ctx.lineTo(r * 0.4, -r * 1.45);
      ctx.stroke();

      ctx.fillStyle = '#451a03';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, r * 1.14);
      ctx.lineTo(r * 0.54, -r * 0.18);
      ctx.lineTo(r * 0.72, -r * 0.78);
      ctx.lineTo(0, -r * 0.46);
      ctx.lineTo(-r * 0.72, -r * 0.78);
      ctx.lineTo(-r * 0.54, -r * 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(0, r * 0.68);
      ctx.lineTo(r * 0.18, -r * 0.1);
      ctx.lineTo(-r * 0.18, -r * 0.1);
      ctx.closePath();
      ctx.fill();
    } else if (entity.kind === 'zigzag') {
      // Violet phase jumper with diamond core
      ctx.fillStyle = 'rgba(192, 132, 252, 0.18)';
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.16, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#2e1065';
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.9);
      ctx.lineTo(r * 0.92, 0);
      ctx.lineTo(r * 0.55, -r * 0.76);
      ctx.lineTo(0, -r * 0.3);
      ctx.lineTo(-r * 0.55, -r * 0.76);
      ctx.lineTo(-r * 0.92, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#e9d5ff';
      ctx.beginPath();
      ctx.moveTo(0, r * 0.38);
      ctx.lineTo(r * 0.3, 0);
      ctx.lineTo(0, -r * 0.38);
      ctx.lineTo(-r * 0.3, 0);
      ctx.closePath();
      ctx.fill();
    } else if (entity.kind === 'armored') {
      // Heavy gunship with 2-segment crackable shield clamped strictly to laneW * 0.44
      const bodyStroke = entity.shieldActive ? '#94a3b8' : '#fb923c';
      const coreColor = entity.hitFlash > 0 ? '#ffffff' : entity.shieldActive ? '#f97316' : '#ef4444';

      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = bodyStroke;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.94);
      ctx.lineTo(r * 0.8, r * 0.35);
      ctx.lineTo(r * 0.88, -r * 0.45);
      ctx.lineTo(r * 0.4, -r * 0.8);
      ctx.lineTo(-r * 0.4, -r * 0.8);
      ctx.lineTo(-r * 0.88, -r * 0.45);
      ctx.lineTo(-r * 0.8, r * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = coreColor;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2);
      ctx.fill();

      if (entity.shieldActive) {
        const shieldR = Math.min(r * 1.18, laneW * 0.44);
        ctx.fillStyle = 'rgba(34, 211, 238, 0.16)';
        ctx.beginPath();
        ctx.arc(0, 0, shieldR, 0, Math.PI * 2);
        ctx.fill();

        // 2-segment armored shield arcs
        ctx.strokeStyle = '#67e8f9';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, shieldR, -Math.PI * 0.42, Math.PI * 0.42);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, shieldR, Math.PI * 0.58, Math.PI * 1.42);
        ctx.stroke();
      }
    } else if (entity.kind === 'shooter' || entity.kind === 'twin_gunner') {
      const isTwin = entity.kind === 'twin_gunner';
      const stroke = isTwin ? '#fb923c' : '#fb7185';
      const recoilY = -(entity.recoil || 0) * 6;
      ctx.translate(0, recoilY);

      ctx.fillStyle = isTwin ? '#431407' : '#4c0519';
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.7;
      if (isTwin) {
        // Distinct wide twin-turret hull
        ctx.beginPath();
        ctx.moveTo(0, r * 0.72);
        ctx.lineTo(r * 0.96, r * 0.38);
        ctx.lineTo(r * 0.88, -r * 0.65);
        ctx.lineTo(-r * 0.88, -r * 0.65);
        ctx.lineTo(-r * 0.96, r * 0.38);
        ctx.closePath();
      } else {
        ctx.beginPath();
        ctx.moveTo(0, r * 0.96);
        ctx.lineTo(r * 0.82, -r * 0.25);
        ctx.lineTo(r * 0.5, -r * 0.8);
        ctx.lineTo(-r * 0.5, -r * 0.8);
        ctx.lineTo(-r * 0.82, -r * 0.25);
        ctx.closePath();
      }
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = stroke;
      if (isTwin) {
        ctx.fillRect(-r * 0.52, r * 0.25, r * 0.22, r * 0.78);
        ctx.fillRect(r * 0.3, r * 0.25, r * 0.22, r * 0.78);
      } else {
        ctx.fillRect(-r * 0.14, r * 0.4, r * 0.28, r * 0.74);
      }
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
      ctx.fill();

      // Pre-fire muzzle charge telegraph glow (0.45s)
      if (entity.chargeTimer > 0) {
        const ch = 1 - entity.chargeTimer / Math.max(0.1, entity.maxCharge);
        const glowR = 2.5 + ch * 5.5;
        ctx.fillStyle = '#ffffff';
        if (isTwin) {
          ctx.beginPath();
          ctx.arc(-r * 0.41, r * 1.04, glowR, 0, Math.PI * 2);
          ctx.arc(r * 0.41, r * 1.04, glowR, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(0, r * 1.14, glowR, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (entity.kind === 'fan_trooper') {
      // 3-barrel purple fan cruiser with 3 diverging barrels + warm-up glow
      ctx.fillStyle = '#3b0764';
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.84);
      ctx.lineTo(r * 0.96, r * 0.16);
      ctx.lineTo(r * 0.64, -r * 0.74);
      ctx.lineTo(-r * 0.64, -r * 0.74);
      ctx.lineTo(-r * 0.96, r * 0.16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 3 diverging barrels: left-down, center-down, right-down
      ctx.strokeStyle = '#e879f9';
      ctx.lineWidth = Math.max(2.2, r * 0.18);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, r * 0.45);
      ctx.lineTo(0, r * 1.12);
      ctx.moveTo(-r * 0.42, r * 0.32);
      ctx.lineTo(-r * 0.84, r * 0.92);
      ctx.moveTo(r * 0.42, r * 0.32);
      ctx.lineTo(r * 0.84, r * 0.92);
      ctx.stroke();

      ctx.fillStyle = '#e879f9';
      ctx.beginPath();
      ctx.arc(0, r * 0.08, r * 0.28, 0, Math.PI * 2);
      ctx.fill();

      if (entity.chargeTimer > 0) {
        const ch = 1 - entity.chargeTimer / Math.max(0.1, entity.maxCharge);
        ctx.fillStyle = '#ffffff';
        const gr = 2 + ch * 4.5;
        ctx.beginPath();
        ctx.arc(0, r * 1.12, gr, 0, Math.PI * 2);
        ctx.arc(-r * 0.84, r * 0.92, gr * 0.85, 0, Math.PI * 2);
        ctx.arc(r * 0.84, r * 0.92, gr * 0.85, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (entity.kind === 'laser_sniper') {
      // Long sleek rail sniper + thin aiming optic beam
      ctx.strokeStyle = 'rgba(244, 114, 182, 0.38)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(0, r * 1.24);
      ctx.lineTo(0, r * 3.8);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#500724';
      ctx.strokeStyle = '#ec4899';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(0, r * 1.28);
      ctx.lineTo(r * 0.52, -r * 0.56);
      ctx.lineTo(0, -r * 0.9);
      ctx.lineTo(-r * 0.52, -r * 0.56);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Long rail barrel
      ctx.fillStyle = '#f472b6';
      ctx.fillRect(-r * 0.1, r * 0.4, r * 0.2, r * 0.92);
      ctx.fillStyle = '#fbcfe8';
      ctx.beginPath();
      ctx.arc(0, r * 0.14, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
    } else if (entity.kind === 'miner') {
      // Hexagonal emerald mine-layer with blinking side pods
      ctx.fillStyle = '#064e3b';
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (Math.PI / 3) * k - Math.PI / 6;
        const px = Math.cos(a) * r * 0.9;
        const py = Math.sin(a) * r * 0.9;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Blinking side mine containers
      const blink = Math.floor(this.elapsedTime * 8) % 2 === 0;
      ctx.fillStyle = blink ? '#fde047' : '#10b981';
      ctx.fillRect(-r * 0.96, -r * 0.24, r * 0.24, r * 0.48);
      ctx.fillRect(r * 0.72, -r * 0.24, r * 0.24, r * 0.48);

      ctx.fillStyle = '#a7f3d0';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
      ctx.fill();
    } else if (entity.kind === 'reflector') {
      // Golden prism ship with 0.35s pre-reflect dashed warning ring + hitFlash
      const preWarn = !entity.reflectActive && entity.reflectTimer <= 0.35;
      ctx.fillStyle = entity.hitFlash > 0 ? '#fef08a' : '#422006';
      ctx.strokeStyle = entity.hitFlash > 0 ? '#ffffff' : entity.reflectActive ? '#fef08a' : '#eab308';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.92);
      ctx.lineTo(r * 0.86, 0);
      ctx.lineTo(0, -r * 0.92);
      ctx.lineTo(-r * 0.86, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      const ringR = Math.min(r * 1.18, laneW * 0.44);
      if (entity.reflectActive) {
        ctx.fillStyle = 'rgba(250, 204, 21, 0.22)';
        ctx.beginPath();
        ctx.arc(0, 0, ringR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, ringR, 0, Math.PI * 2);
        ctx.stroke();
      } else if (preWarn) {
        const blink = Math.floor(this.elapsedTime * 22) % 2 === 0;
        ctx.strokeStyle = blink ? '#fef08a' : '#f59e0b';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(0, 0, ringR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    } else if (entity.kind === 'decoy') {
      // High-contrast lime EMP decoy drone with pulsing halo & bold vector ✕ (DO NOT SHOOT!)
      const pulse = 1 + Math.sin(this.elapsedTime * 12) * 0.1;
      const haloR = Math.min(r * 1.24 * pulse, laneW * 0.45);
      ctx.fillStyle = 'rgba(132, 204, 22, 0.22)';
      ctx.beginPath();
      ctx.arc(0, 0, haloR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#1a2e05';
      ctx.strokeStyle = '#a3e635';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.86, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Bold vector ✕
      const arm = r * 0.44;
      ctx.strokeStyle = '#d9f99d';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-arm, -arm);
      ctx.lineTo(arm, arm);
      ctx.moveTo(arm, -arm);
      ctx.lineTo(-arm, arm);
      ctx.stroke();
    } else if (entity.kind === 'chrono') {
      // Bonus Chrono Drone with rotating clock hands & soft time wave ring
      const waveR = r * (1.05 + ((this.elapsedTime * 1.4) % 0.45));
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, Math.min(waveR, laneW * 0.45), 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.15, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#082f49';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.86, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Rotating clock hands
      const minAng = this.elapsedTime * 3.8;
      const hrAng = this.elapsedTime * 0.9;
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(minAng) * r * 0.48, Math.sin(minAng) * r * 0.48);
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(hrAng) * r * 0.34, Math.sin(hrAng) * r * 0.34);
      ctx.stroke();
    } else if (entity.kind === 'repair') {
      // Bonus Repair Drone with breathing green halo & rising micro-particles (+ symbol)
      const breath = 1 + Math.sin(this.elapsedTime * 7) * 0.1;
      ctx.fillStyle = 'rgba(52, 211, 153, 0.22)';
      ctx.beginPath();
      ctx.arc(0, 0, Math.min(r * 1.2 * breath, laneW * 0.45), 0, Math.PI * 2);
      ctx.fill();

      // Rising micro-sparks
      ctx.fillStyle = '#6ee7b7';
      for (let k = 0; k < 3; k++) {
        const phase = (this.elapsedTime * 1.6 + k * 0.33) % 1;
        const px = (k - 1) * r * 0.45;
        const py = r * 0.5 - phase * r * 1.4;
        ctx.globalAlpha = 1 - phase;
        ctx.fillRect(px - 1.2, py - 1.2, 2.4, 2.4);
      }
      ctx.globalAlpha = 1;

      ctx.fillStyle = '#022c22';
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.86, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const arm = r * 0.46;
      const thick = r * 0.24;
      ctx.fillStyle = '#a7f3d0';
      ctx.fillRect(-thick * 0.5, -arm, thick, arm * 2);
      ctx.fillRect(-arm, -thick * 0.5, arm * 2, thick);
    }

    ctx.restore();
  }

  private drawBoss(
    ctx: CanvasRenderingContext2D,
    boss: ReflexBossRuntime,
    x: number,
    y: number,
    r: number,
    laneW: number
  ) {
    ctx.save();
    ctx.translate(x, y);

    // Strictly cap half-width inside laneW * 0.47 (total width <= laneW * 0.94, zero spillover!)
    const maxHalf = laneW * 0.46;
    const rr = Math.min(r, maxHalf * 0.92);
    const pulse = 1 + Math.sin(this.elapsedTime * 8) * 0.05;
    const hit = boss.hitFlash > 0;
    const fill = hit ? '#475569' : '#0f172a';
    const stroke = hit ? '#ffffff' : boss.accentColor;

    // Outer phase aura (zero shadowBlur, bounded inside lane)
    ctx.fillStyle = boss.accentColor;
    ctx.globalAlpha = 0.16;
    ctx.beginPath();
    ctx.arc(0, 0, Math.min(maxHalf, rr * 1.18 * pulse), 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2.2;

    const idx = boss.bossIndex % 10;
    if (idx === 0) {
      // Lv.10 Авангард-Х: sharp twin-wing interceptor
      ctx.beginPath();
      ctx.moveTo(0, rr * 1.08);
      ctx.lineTo(rr * 1.02, -rr * 0.15);
      ctx.lineTo(rr * 0.72, -rr * 0.88);
      ctx.lineTo(0, -rr * 0.42);
      ctx.lineTo(-rr * 0.72, -rr * 0.88);
      ctx.lineTo(-rr * 1.02, -rr * 0.15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (idx === 1) {
      // Lv.20 Гелиос: wide emitter hull + lens ring + spinning side shutters
      ctx.beginPath();
      ctx.moveTo(0, rr * 0.92);
      ctx.lineTo(rr * 1.04, rr * 0.15);
      ctx.lineTo(rr * 0.86, -rr * 0.65);
      ctx.lineTo(-rr * 0.86, -rr * 0.65);
      ctx.lineTo(-rr * 1.04, rr * 0.15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = boss.coreColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, rr * 0.64, this.elapsedTime * 2, this.elapsedTime * 2 + Math.PI * 1.2);
      ctx.stroke();
    } else if (idx === 2) {
      // Lv.30 Корсар: heavy bomber with 2 external weapon pylons
      ctx.beginPath();
      ctx.moveTo(0, rr * 0.95);
      ctx.lineTo(rr * 0.96, rr * 0.42);
      ctx.lineTo(rr * 0.96, -rr * 0.68);
      ctx.lineTo(rr * 0.35, -rr * 0.82);
      ctx.lineTo(-rr * 0.35, -rr * 0.82);
      ctx.lineTo(-rr * 0.96, -rr * 0.68);
      ctx.lineTo(-rr * 0.96, rr * 0.42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = boss.coreColor;
      ctx.fillRect(-rr * 0.84, rr * 0.35, rr * 0.24, rr * 0.45);
      ctx.fillRect(rr * 0.6, rr * 0.35, rr * 0.24, rr * 0.45);
    } else if (idx === 3) {
      // Lv.40 Зенит: 3-spike geometric crown
      ctx.beginPath();
      ctx.moveTo(0, rr * 1.1);
      ctx.lineTo(rr * 0.48, rr * 0.28);
      ctx.lineTo(rr * 1.02, rr * 0.48);
      ctx.lineTo(rr * 0.72, -rr * 0.74);
      ctx.lineTo(0, -rr * 0.95);
      ctx.lineTo(-rr * 0.72, -rr * 0.74);
      ctx.lineTo(-rr * 1.02, rr * 0.48);
      ctx.lineTo(-rr * 0.48, rr * 0.28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (idx === 4) {
      // Lv.50 Гиперион: diamond citadel + 2 rotating shield arcs
      ctx.beginPath();
      ctx.moveTo(0, rr * 0.98);
      ctx.lineTo(rr * 0.88, 0);
      ctx.lineTo(0, -rr * 0.98);
      ctx.lineTo(-rr * 0.88, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = boss.coreColor;
      ctx.lineWidth = 2.2;
      const rot = this.elapsedTime * 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, rr * 0.98, rot, rot + 1.4);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, rr * 0.98, rot + Math.PI, rot + Math.PI + 1.4);
      ctx.stroke();
    } else if (idx === 5) {
      // Lv.60 Затмение: dark disc crescent + neon halo
      ctx.beginPath();
      ctx.arc(0, 0, rr * 0.86, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = boss.coreColor;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, rr * 0.08, rr * 0.62, 0.2, Math.PI - 0.2);
      ctx.stroke();
    } else if (idx === 6) {
      // Lv.70 Вулкан: armored ram + glowing side vents
      ctx.beginPath();
      ctx.moveTo(0, rr * 1.08);
      ctx.lineTo(rr * 0.94, rr * 0.22);
      ctx.lineTo(rr * 0.84, -rr * 0.82);
      ctx.lineTo(-rr * 0.84, -rr * 0.82);
      ctx.lineTo(-rr * 0.94, rr * 0.22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = boss.coreColor;
      ctx.fillRect(-rr * 0.72, -rr * 0.35, rr * 0.22, rr * 0.52);
      ctx.fillRect(rr * 0.5, -rr * 0.35, rr * 0.22, rr * 0.52);
    } else if (idx === 7) {
      // Lv.80 Пульсар: twin-section hull with pulsing energy rings
      ctx.beginPath();
      ctx.moveTo(0, rr * 1.0);
      ctx.lineTo(rr * 0.95, rr * 0.1);
      ctx.lineTo(rr * 0.5, -rr * 0.85);
      ctx.lineTo(-rr * 0.5, -rr * 0.85);
      ctx.lineTo(-rr * 0.95, rr * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = boss.coreColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, rr * 0.96, rr * 0.34, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (idx === 8) {
      // Lv.90 Квантум: 6-wing geometric seraph
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (Math.PI / 3) * k + Math.PI / 6;
        const rad = k % 2 === 0 ? rr * 1.02 : rr * 0.76;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Lv.100 Омега-Ноль: multi-layered final golden crown (#fde047)
      ctx.beginPath();
      ctx.moveTo(0, rr * 1.12);
      ctx.lineTo(rr * 0.62, rr * 0.45);
      ctx.lineTo(rr * 1.02, -rr * 0.08);
      ctx.lineTo(rr * 0.76, -rr * 0.82);
      ctx.lineTo(rr * 0.28, -rr * 0.52);
      ctx.lineTo(0, -rr * 1.02);
      ctx.lineTo(-rr * 0.28, -rr * 0.52);
      ctx.lineTo(-rr * 0.76, -rr * 0.82);
      ctx.lineTo(-rr * 1.02, -rr * 0.08);
      ctx.lineTo(-rr * 0.62, rr * 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, rr * 0.84, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Inner reactor core using boss.coreColor
    ctx.fillStyle = boss.coreColor;
    ctx.beginPath();
    ctx.arc(0, rr * 0.06, rr * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, rr * 0.06, rr * 0.15, 0, Math.PI * 2);
    ctx.fill();

    // Compact inline ОЗ bar strictly bounded within laneW * 0.92
    const barW = Math.min(laneW * 0.9, Math.max(36, rr * 2.1));
    const barH = 5.5;
    const hpRatio = Math.max(0, boss.hp / boss.maxHp);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.9)';
    ctx.fillRect(-barW * 0.5, -rr * 1.32, barW, barH);
    ctx.fillStyle = boss.enrageTriggered ? '#fde047' : boss.accentColor;
    ctx.fillRect(-barW * 0.5, -rr * 1.32, barW * hpRatio, barH);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
    ctx.lineWidth = 1;
    ctx.strokeRect(-barW * 0.5, -rr * 1.32, barW, barH);

    ctx.restore();
  }
}
