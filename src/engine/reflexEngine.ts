import { soundEngine } from '../audio/soundEngine';
import { ReflexLevelConfig } from '../config/reflexMode';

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
  // Zigzag phase jump state
  jumpTriggerY: number;
  jumpDirection: -1 | 0 | 1;
  jumpState: 'none' | 'telegraph' | 'done';
  jumpTimer: number;
  jumpTargetLane: number;
  // Counter-fire / reflector state
  fireCd: number;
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
  name: string;
  accentColor: string;
  lane: number;
  visualLane: number;
  y: number;
  hp: number;
  maxHp: number;
  phase: 1 | 2 | 3;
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
  currentWave: number;
  totalWaves: number;
  waveBannerText: string;
  kills: number;
  targetKills: number;
  totalEnemiesInLevel: number;
  lives: number;
  maxLives: number;
  combo: number;
  maxCombo: number;
  score: number;
  accuracy: number;
  overheatRatio: number; // 0..1
  chronoRemaining: number; // seconds
  overloadRemaining: number; // seconds (x2 damage vs Boss for perfect dodges)
  overloadCharge: number; // 0..4
  boss: {
    name: string;
    hp: number;
    maxHp: number;
    phase: 1 | 2 | 3;
    accentColor: string;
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

  private overheatTimer = 0;
  private autoFireCooldown = 0;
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
  private wavePauseTimer = 0.9;
  private waveBannerText = 'ВОЛНА 1';
  private waveBannerTimer = 1.1;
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
    }
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) {
      throw new Error('Не удалось инициализировать 2D контекст Полигона');
    }
    this.ctx = context;
    this.config = config;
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
        name: bc.name,
        accentColor: bc.accentColor,
        lane: Math.floor(config.laneCount / 2),
        visualLane: Math.floor(config.laneCount / 2),
        y: 145,
        hp: bc.maxHp,
        maxHp: bc.maxHp,
        phase: 1,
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
  }

  public setPaused(paused: boolean) {
    if (this.status === 'victory' || this.status === 'defeat') return;
    this.status = paused ? 'paused' : 'playing';
    this.lastTimestamp = performance.now();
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

  public tapLane(laneIndex: number) {
    if (this.status !== 'playing' || this.pendingFinish) return;
    if (laneIndex < 0 || laneIndex >= this.config.laneCount) return;

    const switched = laneIndex !== this.heroLane;
    this.heroLane = laneIndex;
    this.laneFlash[laneIndex] = 0.28;

    if (switched) {
      soundEngine.laneSwitch();
    }

    // Free lane switching for dodging Boss/enemy attacks — NO overheat penalty!
    // Respect short shot delay between taps; 1 tap = 1 shot against the frontmost target.
    if (this.autoFireCooldown > 0) return;

    const fired = this.attemptShotOnLane(laneIndex, true);
    if (!fired) {
      this.emptyTaps += 1;
    }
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

    // Reflector shield reflection!
    if (target.kind === 'reflector' && target.reflectActive) {
      target.hitFlash = 0.2;
      soundEngine.hitShield();
      this.spawnBurst(this.getLaneCenterNorm(target.visualLane), target.y, '#facc15', 10);
      this.enemyBolts.push({
        id: this.nextEntityId++,
        lane: target.lane,
        y: target.y + 18,
        speed: Math.min(1140, this.config.baseSpeed * 3.7),
        color: '#facc15',
        isReflected: true,
        dodged: false,
      });
      this.addFloatText(
        this.getLaneCenterNorm(target.visualLane),
        target.y - 24,
        'ОТРАЖЕНИЕ!',
        '#fde047',
        0.9
      );
      this.pushHud(true);
      return true;
    }

    // Valid target hit!
    this.shotsHit += 1;

    if (target.kind === 'armored' && target.shieldActive) {
      target.shieldActive = false;
      target.hitFlash = 0.22;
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
        0.92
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
          '+1 ♥',
          '#4ade80',
          1.15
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
    const pts = (target.kind === 'armored' ? 160 : target.kind === 'zigzag' ? 130 : 110) + this.combo * 8;
    this.score += pts;

    soundEngine.shot(this.combo >= 10);
    soundEngine.enemyExplode(target.kind === 'armored');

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
    this.boss.hitsSinceDodge += dmg;
    this.combo += 1;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.score += (isBoosted ? 45 : 22) + Math.min(30, this.combo);

    this.beams.push({
      lane,
      fromY: HERO_Y - 22,
      toY: this.boss.y + 26,
      color: isBoosted ? '#f59e0b' : '#38bdf8',
      coreColor: isBoosted ? '#fef08a' : '#e0f2fe',
      life: 0.1,
      maxLife: 0.1,
      width: isBoosted ? 7 : 4.5,
    });
    soundEngine.shot(isBoosted);
    this.spawnBurst(this.getLaneCenterNorm(this.boss.visualLane), this.boss.y + 20, isBoosted ? '#fbbf24' : '#38bdf8', 5);

    // Phase transitions at 66% and 33%
    const hpRatio = this.boss.hp / this.boss.maxHp;
    if (this.boss.phase === 1 && hpRatio <= 0.66) {
      this.boss.phase = 2;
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
      this.waveBannerText = 'ФАЗА 3 — ЯРОСТЬ БОССА!';
      this.waveBannerTimer = 1.4;
      this.rings.push({
        x: this.getLaneCenterNorm(this.boss.visualLane),
        y: this.boss.y,
        radius: 20,
        maxRadius: 140,
        color: '#f43f5e',
        life: 0.45,
        maxLife: 0.45,
      });
      soundEngine.gravityShift();
    }

    if (this.boss.hp <= 0) {
      this.kills += 1;
      this.score += 2500;
      this.spawnBurst(this.getLaneCenterNorm(this.boss.visualLane), this.boss.y, this.boss.accentColor, 36);
      this.rings.push({
        x: this.getLaneCenterNorm(this.boss.visualLane),
        y: this.boss.y,
        radius: 24,
        maxRadius: 180,
        color: '#fbbf24',
        life: 0.55,
        maxLife: 0.55,
      });
      this.boss = null;
      this.enemyBolts = [];
      this.boltTelegraphs = [];
      this.laneLasers = [];
      this.laneMines = [];
      this.bossSpawnPauseTimer = 0;
      this.finishRun(true);
      return;
    }

    this.pushHud(false);
  }

  private hitHero(lane: number, label = 'ПОПАДАНИЕ! -1 ♥') {
    if (this.status !== 'playing') return;
    if (this.adminGodMode) {
      this.addFloatText(this.getLaneCenterNorm(lane), HERO_Y - 34, 'БЛОК (АДМИН)', '#F0ABFC', 0.9);
      return;
    }
    if (this.heroInvulnTimer > 0) return;

    this.heroInvulnTimer = HERO_INVULN_DURATION;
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

  private awardPerfectDodge() {
    if (this.overloadTimer > 0) return;
    this.overloadCharge += 1;
    if (this.overloadCharge >= OVERLOAD_DODGES_REQUIRED) {
      this.overloadCharge = 0;
      this.overloadTimer = OVERLOAD_DURATION;
      this.score += 200;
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
    this.combo = 1;
    this.lives = Math.max(0, this.lives - 1);
    this.damageFlash = 0.52;
    this.screenShake = 12;
    this.laneErrorFlash[enemy.lane] = 0.6;
    soundEngine.bastionHit(false);

    this.spawnBurst(this.getLaneCenterNorm(enemy.visualLane), BREACH_Y, '#ef4444', 16);
    this.addFloatText(
      this.getLaneCenterNorm(enemy.visualLane),
      BREACH_Y - 36,
      'ПРОРЫВ! -1 ♥',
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

    this.elapsedTime += dt;
    this.overheatTimer = Math.max(0, this.overheatTimer - dt);
    this.autoFireCooldown = Math.max(0, this.autoFireCooldown - dt);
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

    // Boss level vs normal wave level
    if (this.boss) {
      this.updateBoss(dt);
      if (this.status !== 'playing') return;
    } else if (this.currentWave === 0) {
      this.wavePauseTimer -= dt;
      if (this.wavePauseTimer <= 0) {
        this.startNextWave();
      }
    } else if (this.waveQueue.length > 0) {
      const activeHostiles = this.entities.filter((e) => isHostileKind(e.kind)).length;
      if (activeHostiles < this.config.maxSimultaneous && this.bossSpawnPauseTimer <= 0) {
        this.spawnTimer -= dt;
        while (this.waveQueue.length > 0 && this.spawnTimer <= 0) {
          const next = this.waveQueue[0];
          const safeLane = this.findSafeSpawnLane(next.lane);
          if (safeLane === null) {
            // Все дорожки временно под обстрелом — ставим короткую паузу вместо нечестного спавна
            this.spawnTimer = 0.22;
            break;
          }
          this.waveQueue.shift();
          this.spawnEntity(next.kind, safeLane, next.speedMult ?? 1);
          const upcoming = this.waveQueue[0];
          if (!upcoming) break;
          if (upcoming.delay <= 0.001) {
            continue;
          }
          this.spawnTimer = upcoming.delay;
          break;
        }
      }
    } else {
      this.checkWaveOrVictory();
      if (this.wavePauseTimer > 0 && this.status === 'playing') {
        this.wavePauseTimer -= dt;
        if (this.wavePauseTimer <= 0) {
          this.startNextWave();
        }
      }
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
              entity.lane = entity.jumpTargetLane;
              this.spawnBurst(this.getLaneCenterNorm(entity.visualLane), entity.y, '#c084fc', 6);
            }
            entity.jumpState = 'done';
          }
        }
      }

      // Shooting & special counter-fire enemy behaviors (+55–62% скорость пуль + запрет выстрела перед низким мобом)
      if (entity.y > 55 && entity.y < HERO_Y - 160) {
        if (entity.kind === 'reflector') {
          entity.reflectTimer -= dt;
          if (entity.reflectTimer <= 0) {
            entity.reflectActive = !entity.reflectActive;
            entity.reflectTimer = entity.reflectActive ? 1.4 : 1.7;
          }
        } else if (
          entity.kind === 'shooter' ||
          entity.kind === 'fan_trooper' ||
          entity.kind === 'laser_sniper' ||
          entity.kind === 'miner' ||
          entity.kind === 'twin_gunner'
        ) {
          entity.fireCd -= dt;
          if (entity.fireCd <= 0) {
            // Ускорение пуль стреляющих мобов на +55–62% (без двойного хроно-замедления)
            const boltSpeed = Math.min(640, this.config.baseSpeed * 2.15);
            if (entity.kind === 'shooter') {
              // Не выпускаем пулю прямо перед другим мобом ниже 40% высоты поля
              if (entity.y > 520 || this.hasLowMobOnLane(entity.lane, entity.id)) {
                entity.fireCd = 0.55;
              } else {
                this.enemyBolts.push({
                  id: this.nextEntityId++,
                  lane: entity.lane,
                  y: entity.y + 16,
                  speed: boltSpeed,
                  color: '#fb7185',
                  isReflected: false,
                  dodged: false,
                });
                entity.fireCd = 2.1;
              }
            } else if (entity.kind === 'twin_gunner') {
              if (entity.y > 520 || this.hasLowMobOnLane(entity.lane, entity.id)) {
                entity.fireCd = 0.55;
              } else {
                this.enemyBolts.push({
                  id: this.nextEntityId++,
                  lane: entity.lane,
                  y: entity.y + 16,
                  speed: Math.min(1140, boltSpeed * 1.06),
                  color: '#f97316',
                  isReflected: false,
                  dodged: false,
                });
                if (entity.twinShotLeft > 0) {
                  entity.twinShotLeft -= 1;
                  entity.fireCd = 0.22;
                } else {
                  entity.twinShotLeft = 1;
                  entity.fireCd = 2.2;
                }
              }
            } else if (entity.kind === 'fan_trooper') {
              let firedAny = false;
              if (entity.y <= 500) {
                for (const offset of [-1, 0, 1]) {
                  const l = entity.lane + offset;
                  if (
                    l >= 0 &&
                    l < this.config.laneCount &&
                    !this.hasLowMobOnLane(l, entity.id)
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
              }
              entity.fireCd = firedAny ? 2.7 : 0.55;
            } else if (entity.kind === 'laser_sniper') {
              const targetLane = this.pickSmartAimLane(this.heroLane);
              if (targetLane !== null && !this.hasLowMobOnLane(targetLane, entity.id)) {
                this.laneLasers.push({
                  id: this.nextEntityId++,
                  lane: targetLane,
                  telegraphTimer: 0.65,
                  maxTelegraph: 0.65,
                  activeTimer: 0.24,
                  hitHero: false,
                  color: '#ec4899',
                });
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
                entity.fireCd = 2.9;
              } else {
                entity.fireCd = 0.6;
              }
            }
          }
        }
      }

      // Smooth visual lane interpolation for phase jump
      entity.visualLane += (entity.lane - entity.visualLane) * Math.min(1, dt * 18);

      // Check bottom breach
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

      // Cluster core detonates at mid-screen into fast bolts on adjacent lanes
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
              speed: Math.min(1240, bolt.speed * 1.72),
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
        this.hitHero(bolt.lane, bolt.isReflected ? 'ОТРАЖЁН! -1 ♥' : 'ПОПАДАНИЕ! -1 ♥');
        if (this.status !== 'playing') return;
        continue;
      }

      if (!bolt.dodged && bolt.y > HERO_Y + 28) {
        bolt.dodged = true;
        this.awardPerfectDodge();
      }

      if (bolt.y > LOGICAL_HEIGHT + 30) {
        this.enemyBolts.splice(i, 1);
      }
    }

    // Update lane lasers
    for (let i = this.laneLasers.length - 1; i >= 0; i--) {
      const laser = this.laneLasers[i];
      if (laser.telegraphTimer > 0) {
        laser.telegraphTimer -= dt;
      } else {
        laser.activeTimer -= dt;
        if (!laser.hitHero && laser.lane === this.heroLane) {
          laser.hitHero = true;
          this.hitHero(laser.lane, 'ЛАЗЕР! -1 ♥');
          if (this.status !== 'playing') return;
        }
        if (laser.activeTimer <= 0) {
          if (!laser.hitHero) this.awardPerfectDodge();
          this.laneLasers.splice(i, 1);
        }
      }
    }

    // Update lane mines
    for (let i = this.laneMines.length - 1; i >= 0; i--) {
      const mine = this.laneMines[i];
      mine.fuseTimer -= dt;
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
          this.hitHero(mine.lane, 'МИНА! -1 ♥');
          if (this.status !== 'playing') return;
        } else {
          this.awardPerfectDodge();
        }
        this.laneMines.splice(i, 1);
      }
    }

    // Regular mobs require 1 tap per target (no passive auto-fire sweep).
    // Keep rhythmic auto-fire only against high-HP Bosses when aligned with their lane.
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

    // Boss dodges Hero actively
    const phaseMult = boss.phase === 3 ? 0.72 : boss.phase === 2 ? 0.85 : 1.0;
    boss.dodgeTimer -= dt;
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

    // Boss attack patterns (6 distinct readable patterns adapted for 6–8 lanes)
    boss.attackTimer -= dt;
    if (boss.attackTimer <= 0) {
      boss.attackTimer = bc.attackInterval * phaseMult;
      const pattern = boss.patternIndex % 6;
      boss.patternIndex += 1;
      const laneCount = this.config.laneCount;
      // Ускорение всех снарядов Босса на +62% для стремительного освобождения дорожек
      const boltSpeed =
        Math.min(1180, (420 + this.config.level * 2.5) * 1.62) * (boss.phase === 3 ? 1.12 : 1);

      if (pattern === 0) {
        // 1. «Шахматный залп» (odd lanes -> 0.85s later even lanes)
        boss.attackLabel = '⚠ ШАХМАТНЫЙ ЗАЛП';
        boss.attackLabelTimer = 1.6;
        this.bossSpawnPauseTimer = Math.max(this.bossSpawnPauseTimer, BOSS_VOLLEY_SPAWN_PAUSE);
        const startEven = this.rng() < 0.5 ? 0 : 1;
        const safeNow: number[] = [];
        for (let l = 0; l < laneCount; l++) {
          if (l % 2 === startEven) {
            this.laneLasers.push({
              id: this.nextEntityId++,
              lane: l,
              telegraphTimer: 0.88,
              maxTelegraph: 0.88,
              activeTimer: 0.24,
              hitHero: false,
              color: '#f43f5e',
            });
          } else {
            safeNow.push(l);
            boss.pendingActions.push({
              delay: 0.85,
              run: () => {
                this.laneLasers.push({
                  id: this.nextEntityId++,
                  lane: l,
                  telegraphTimer: 0.88,
                  maxTelegraph: 0.88,
                  activeTimer: 0.24,
                  hitHero: false,
                  color: boss.accentColor,
                });
              },
            });
          }
        }
        boss.safeLanesHint = safeNow;
        boss.safeLanesTimer = 0.85;
      } else if (pattern === 1) {
        // 2. «Бегущая волна» (sweeping lasers L->R or R->L, 0.22s step)
        boss.attackLabel = '⚠ БЕГУЩАЯ ВОЛНА';
        boss.attackLabelTimer = 1.5;
        this.bossSpawnPauseTimer = Math.max(this.bossSpawnPauseTimer, BOSS_VOLLEY_SPAWN_PAUSE);
        const leftToRight = this.rng() < 0.5;
        for (let i = 0; i < laneCount; i++) {
          const lane = leftToRight ? i : laneCount - 1 - i;
          boss.pendingActions.push({
            delay: i * 0.22,
            run: () => {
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
        // 3. «Сходящиеся клещи» (outer lanes -> center lanes, always leaving >= 2 safe lanes)
        boss.attackLabel = '⚠ КЛЕЩИ';
        boss.attackLabelTimer = 1.6;
        this.bossSpawnPauseTimer = Math.max(this.bossSpawnPauseTimer, BOSS_VOLLEY_SPAWN_PAUSE);
        const midLeft = Math.floor((laneCount - 1) / 2);
        const midRight = Math.ceil((laneCount - 1) / 2);
        const safeCenter = [midLeft, midRight];
        boss.safeLanesHint = safeCenter;
        boss.safeLanesTimer = 0.92;
        for (let l = 0; l < laneCount; l++) {
          if (!safeCenter.includes(l)) {
            this.laneLasers.push({
              id: this.nextEntityId++,
              lane: l,
              telegraphTimer: 0.9,
              maxTelegraph: 0.9,
              activeTimer: 0.24,
              hitHero: false,
              color: '#f43f5e',
            });
          } else {
            boss.pendingActions.push({
              delay: 0.95,
              run: () => {
                this.laneLasers.push({
                  id: this.nextEntityId++,
                  lane: l,
                  telegraphTimer: 0.85,
                  maxTelegraph: 0.85,
                  activeTimer: 0.24,
                  hitHero: false,
                  color: '#ec4899',
                });
              },
            });
          }
        }
      } else if (pattern === 3) {
        // 4. «Прицельная тройка» (3 быстрых снаряда с честной телеграфией 0.58с перед каждым выстрелом)
        boss.attackLabel = '⚠ ПРИЦЕЛЬНЫЙ УДАР';
        boss.attackLabelTimer = 1.9;
        for (let k = 0; k < 3; k++) {
          boss.pendingActions.push({
            delay: k * 0.62,
            run: () => {
              if (!this.boss) return;
              const aimedLane = this.pickSmartAimLane(this.heroLane) ?? this.heroLane;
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
                    speed: Math.min(1260, boltSpeed * 1.18),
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
        // 5. «Кассетный сброс» (тяжёлая атака: честная телеграфия 0.90с + ускоренные кассетные ядра)
        boss.attackLabel = '⚠ КАССЕТНЫЙ СБРОС';
        boss.attackLabelTimer = 1.8;
        this.bossSpawnPauseTimer = Math.max(this.bossSpawnPauseTimer, BOSS_VOLLEY_SPAWN_PAUSE);
        const count = Math.min(laneCount - 2, boss.phase >= 2 ? 3 : 2);
        const chosen = new Set<number>();
        // Предпочитаем дорожки без низких мобов (< 40% высоты поля)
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
                speed: Math.max(410, boltSpeed * 0.62),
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
        // 6. «Перекрёстный залп с окном уязвимости» (телеграфия 0.88с + стремительные фланговые болты)
        boss.attackLabel = '★ УЯЗВИМОСТЬ ×2';
        boss.attackLabelTimer = 2.4;
        this.bossSpawnPauseTimer = Math.max(this.bossSpawnPauseTimer, BOSS_VOLLEY_SPAWN_PAUSE);
        const exposeCount = boss.phase === 3 ? 1 : 2;
        const exposed: number[] = [];
        while (exposed.length < exposeCount) {
          const l = Math.floor(this.rng() * laneCount);
          if (!exposed.includes(l)) exposed.push(l);
        }
        boss.exposedLanes = exposed;
        boss.exposedTimer = 2.5;
        boss.attackTimer = 2.6;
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
                  speed: Math.min(1180, boltSpeed * 0.96),
                  color: '#c084fc',
                  isReflected: false,
                  dodged: false,
                  isBossBolt: true,
                  showTrajectory: false,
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

  private checkWaveOrVictory() {
    if (this.status !== 'playing') return;
    if (this.boss) return;
    if (this.currentWave === 0 || this.waveQueue.length > 0) return;
    const activeHostiles = this.entities.filter((e) => isHostileKind(e.kind)).length;
    if (activeHostiles > 0) return;

    if (this.currentWave >= this.totalWaves) {
      this.finishRun(true);
    } else if (this.wavePauseTimer <= 0) {
      this.wavePauseTimer = WAVE_INTERMISSION_SEC;
      const nextWave = this.currentWave + 1;
      this.waveBannerText =
        nextWave === this.totalWaves ? 'ФИНАЛЬНЫЙ ШКВАЛ!' : `ВОЛНА ${nextWave}`;
      this.waveBannerTimer = WAVE_INTERMISSION_SEC + 0.35;
    }
  }

  private rollHostileKind(isFinalWave: boolean): ReflexEntityKind {
    const roll = this.rng();
    let acc = 0;
    acc += this.config.shooterChance * (isFinalWave ? 1.15 : 1);
    if (roll < acc) return 'shooter';
    acc += this.config.fanTrooperChance * (isFinalWave ? 1.15 : 1);
    if (roll < acc) return 'fan_trooper';
    acc += this.config.laserSniperChance * (isFinalWave ? 1.15 : 1);
    if (roll < acc) return 'laser_sniper';
    acc += this.config.minerChance * (isFinalWave ? 1.15 : 1);
    if (roll < acc) return 'miner';
    acc += this.config.reflectorChance * (isFinalWave ? 1.15 : 1);
    if (roll < acc) return 'reflector';
    acc += this.config.twinGunnerChance * (isFinalWave ? 1.15 : 1);
    if (roll < acc) return 'twin_gunner';
    acc += this.config.armoredChance * (isFinalWave ? 1.15 : 1);
    if (roll < acc) return 'armored';
    acc += this.config.zigzagChance;
    if (roll < acc) return 'zigzag';
    acc += this.config.sprinterChance * (isFinalWave ? 1.2 : 1);
    if (roll < acc) return 'sprinter';
    return 'standard';
  }

  private startNextWave() {
    this.currentWave += 1;
    const isFinalWave = this.currentWave >= this.totalWaves;
    this.waveBannerText = isFinalWave ? 'ФИНАЛЬНЫЙ ШКВАЛ!' : `ВОЛНА ${this.currentWave}`;
    this.waveBannerTimer = 1.25;

    const laneCount = this.config.laneCount;
    const avgPerWave = Math.round(this.config.targetKills / this.totalWaves);
    const waveWeight = isFinalWave ? 1.25 : 0.85 + (this.currentWave / this.totalWaves) * 0.25;
    const waveHostiles = Math.max(14, Math.round(avgPerWave * waveWeight));
    const baseGap = Math.max(0.47, this.config.spawnInterval * (isFinalWave ? 0.88 : 1.0));
    const speedMult = isFinalWave ? 1.08 : 1.0;

    const queue: Array<{ kind: ReflexEntityKind; lane: number; delay: number; speedMult?: number }> = [];
    let added = 0;

    while (added < waveHostiles) {
      const rem = waveHostiles - added;
      const formRoll = this.rng();

      if (formRoll < 0.34 && rem >= 4) {
        // Formation 1: «Лесенка / Диагональ» (4–6 mobs on adjacent lanes, 0.15s step)
        const count = Math.min(rem, Math.min(laneCount, 4 + Math.floor(this.rng() * 3)));
        const leftToRight = this.rng() < 0.5;
        const startLane = Math.floor(this.rng() * (laneCount - count + 1));
        for (let k = 0; k < count; k++) {
          const lane = leftToRight ? startLane + k : startLane + (count - 1 - k);
          queue.push({
            kind: this.rollHostileKind(isFinalWave),
            lane,
            delay: k === 0 ? baseGap * 1.15 : 0.15,
            speedMult,
          });
        }
        added += count;
      } else if (formRoll < 0.64 && rem >= 3) {
        // Formation 2: «Синхронная шеренга» (3–4 mobs simultaneously on different lanes)
        const count = Math.min(rem, Math.min(laneCount - 1, 3 + (this.rng() < 0.45 ? 1 : 0)));
        const lanes: number[] = [];
        for (let l = 0; l < laneCount; l++) lanes.push(l);
        for (let i = lanes.length - 1; i > 0; i--) {
          const j = Math.floor(this.rng() * (i + 1));
          const tmp = lanes[i];
          lanes[i] = lanes[j];
          lanes[j] = tmp;
        }
        for (let k = 0; k < count; k++) {
          queue.push({
            kind: this.rollHostileKind(isFinalWave),
            lane: lanes[k],
            delay: k === 0 ? baseGap * 1.3 : 0,
            speedMult,
          });
        }
        added += count;
      } else if (formRoll < 0.86 && rem >= 2) {
        // Formation 3: «Поток на линию» (2–3 fast Sprinters in a chain on 1 lane)
        const count = Math.min(rem, 2 + (this.rng() < 0.5 ? 1 : 0));
        const lane = Math.floor(this.rng() * laneCount);
        for (let k = 0; k < count; k++) {
          queue.push({
            kind: 'sprinter',
            lane,
            delay: k === 0 ? baseGap : 0.18,
            speedMult,
          });
        }
        added += count;
      } else {
        // Fast single burst
        queue.push({
          kind: this.rollHostileKind(isFinalWave),
          lane: Math.floor(this.rng() * laneCount),
          delay: baseGap * 0.85,
          speedMult,
        });
        added += 1;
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

    this.waveQueue = queue;
    this.spawnTimer = 0.15;
    this.pushHud(true);
  }

  private spawnEntity(kind: ReflexEntityKind, lane: number, waveSpeedMult = 1) {
    let speed = this.config.baseSpeed * waveSpeedMult;
    if (kind === 'sprinter') speed = Math.min(450, speed * 1.28);
    else if (kind === 'zigzag') speed *= 1.08;
    else if (kind === 'armored') speed *= 0.82;
    else if (kind === 'shooter' || kind === 'twin_gunner') speed *= 0.9;
    else if (kind === 'fan_trooper' || kind === 'laser_sniper' || kind === 'miner') speed *= 0.84;
    else if (kind === 'reflector') speed *= 0.86;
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
      fireCd: 0.45 + this.rng() * 0.55,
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
    this.onHudUpdate({
      level: this.config.level,
      laneCount: this.config.laneCount,
      currentWave: Math.max(1, this.currentWave),
      totalWaves: this.totalWaves,
      waveBannerText: this.waveBannerText,
      kills: this.kills,
      targetKills: this.config.targetKills,
      totalEnemiesInLevel: this.totalEnemiesInLevel,
      lives: this.lives,
      maxLives: this.maxLives,
      combo: this.combo,
      maxCombo: this.maxCombo,
      score: this.score,
      accuracy: this.getAccuracy(),
      overheatRatio: 0,
      chronoRemaining: this.chronoTimer,
      overloadRemaining: this.overloadTimer,
      overloadCharge: this.overloadCharge,
      boss: this.boss
        ? {
            name: this.boss.name,
            hp: this.boss.hp,
            maxHp: this.boss.maxHp,
            phase: this.boss.phase,
            accentColor: this.boss.accentColor,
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

    // Screen shake on damage
    if (this.screenShake > 0.2) {
      const sx = (Math.random() - 0.5) * this.screenShake;
      const sy = (Math.random() - 0.5) * this.screenShake * 0.6;
      ctx.translate(sx, sy);
    }

    // 1. Deep tactical arena backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    if (this.chronoTimer > 0) {
      bgGrad.addColorStop(0, '#07182b');
      bgGrad.addColorStop(0.55, '#0b1e36');
      bgGrad.addColorStop(1, '#081326');
    } else {
      bgGrad.addColorStop(0, '#060c1a');
      bgGrad.addColorStop(0.55, '#0b1326');
      bgGrad.addColorStop(1, '#0d162c');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle moving starfield
    for (const star of this.stars) {
      ctx.fillStyle =
        this.chronoTimer > 0
          ? `rgba(125, 211, 252, ${star.alpha})`
          : `rgba(148, 163, 184, ${star.alpha})`;
      ctx.fillRect(star.x * w, star.y * scaleY, star.size, star.size * 1.4);
    }

    // 2. Lane columns, active highlight & tap feedback
    for (let i = 0; i < laneCount; i++) {
      const lx = i * laneW;
      // Alternating ultra-subtle lane contrast for crisp 6–8 lane readability
      if (i % 2 === 1) {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.028)';
        ctx.fillRect(lx, 0, laneW, h);
      }

      // Active hero lane soft glow (no overheat red tint)
      if (i === this.heroLane) {
        const activeGrad = ctx.createLinearGradient(0, 0, 0, h);
        activeGrad.addColorStop(0, 'rgba(45, 212, 191, 0.03)');
        activeGrad.addColorStop(0.72, 'rgba(45, 212, 191, 0.09)');
        activeGrad.addColorStop(1, 'rgba(56, 189, 248, 0.16)');
        ctx.fillStyle = activeGrad;
        ctx.fillRect(lx, 0, laneW, h);
      }

      // Tap flash
      if (this.laneFlash[i] > 0) {
        ctx.fillStyle = `rgba(56, 189, 248, ${this.laneFlash[i] * 0.35})`;
        ctx.fillRect(lx, 0, laneW, h);
      }

      // Error/overheat flash
      if (this.laneErrorFlash[i] > 0) {
        ctx.fillStyle = `rgba(244, 63, 94, ${this.laneErrorFlash[i] * 0.45})`;
        ctx.fillRect(lx, 0, laneW, h);
      }

      // Crisp thin vertical lane divider
      if (i > 0) {
        ctx.strokeStyle =
          i === this.heroLane || i === this.heroLane + 1
            ? 'rgba(56, 189, 248, 0.36)'
            : 'rgba(148, 163, 184, 0.15)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(Math.round(lx) + 0.5, 0);
        ctx.lineTo(Math.round(lx) + 0.5, h);
        ctx.stroke();
      }
    }

    // Subtle horizontal distance markers
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.05)';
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

    // Lane tap numbers along bottom edge (very clean & subtle)
    ctx.font = '600 9px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < laneCount; i++) {
      ctx.fillStyle =
        i === this.heroLane ? 'rgba(103, 232, 249, 0.85)' : 'rgba(148, 163, 184, 0.32)';
      ctx.fillText(String(i + 1), (i + 0.5) * laneW, h - 10);
    }

    // 4. Pulse laser beams
    for (const beam of this.beams) {
      const alpha = Math.max(0, beam.life / beam.maxLife);
      const bx = (beam.lane + 0.5) * laneW;
      const y1 = beam.fromY * scaleY;
      const y2 = beam.toY * scaleY;

      // Outer glow ribbon (layered translucent stroke, zero shadowBlur)
      ctx.strokeStyle = beam.color;
      ctx.globalAlpha = alpha * 0.32;
      ctx.lineWidth = beam.width * 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(bx, y1);
      ctx.lineTo(bx, y2);
      ctx.stroke();

      // Core beam
      ctx.strokeStyle = beam.coreColor;
      ctx.globalAlpha = alpha * 0.95;
      ctx.lineWidth = Math.max(2, beam.width * 0.55);
      ctx.beginPath();
      ctx.moveTo(bx, y1);
      ctx.lineTo(bx, y2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // 4.4. Boss exposed core golden vulnerability lanes (×2 DMG!)
    if (this.boss && this.boss.exposedLanes.length > 0) {
      const pulse = 0.16 + Math.sin(this.elapsedTime * 16) * 0.06;
      for (const exLane of this.boss.exposedLanes) {
        const lx = exLane * laneW;
        ctx.fillStyle = `rgba(250, 204, 21, ${pulse})`;
        ctx.fillRect(lx, 0, laneW, h);
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2;
        ctx.strokeRect(lx + 1, 2, laneW - 2, h - 4);
        ctx.font = '800 10px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fef08a';
        ctx.fillText('×2 УРОН', (exLane + 0.5) * laneW, HERO_Y * scaleY - 38);
      }
    }

    // 4.5. Boss safe-lane green-teal corridor hints with ✓ marker
    if (this.boss && this.boss.safeLanesHint.length > 0) {
      const pulse = 0.12 + Math.sin(this.elapsedTime * 14) * 0.05;
      for (const safeLane of this.boss.safeLanesHint) {
        ctx.fillStyle = `rgba(45, 212, 191, ${pulse})`;
        ctx.fillRect(safeLane * laneW, 0, laneW, h);
        ctx.font = '900 18px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#5eead4';
        ctx.fillText('✓', (safeLane + 0.5) * laneW, HERO_Y * scaleY - 40);
      }
    }

    // 4.6. Lane lasers (high-contrast danger corridor + fill bar + ⚠ icon -> active burn)
    for (const laser of this.laneLasers) {
      const laneX = laser.lane * laneW;
      const lx = (laser.lane + 0.5) * laneW;
      if (laser.telegraphTimer > 0) {
        const ratio = Math.max(0, Math.min(1, 1 - laser.telegraphTimer / laser.maxTelegraph));
        const blink = Math.floor(this.elapsedTime * 16) % 2 === 0;
        // Pulsing red-orange danger corridor
        ctx.fillStyle = `rgba(244, 63, 94, ${0.12 + ratio * 0.22})`;
        ctx.fillRect(laneX, 0, laneW, h);
        // Filling warning column from top to bottom showing exact time until hit
        ctx.fillStyle = `rgba(251, 146, 60, ${0.18 + ratio * 0.2})`;
        ctx.fillRect(laneX + 2, 0, laneW - 4, h * ratio);
        // Crisp dashed center laser guide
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
        // Bold blinking ⚠ near Hero height
        ctx.font = '900 18px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = blink ? '#fef08a' : '#fb7185';
        ctx.fillText('⚠', lx, HERO_Y * scaleY - 40);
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

    // 4.7. Lane mines (shrinking fuse ring)
    for (const mine of this.laneMines) {
      const mx = (mine.lane + 0.5) * laneW;
      const my = mine.y * scaleY;
      const ratio = Math.max(0, mine.fuseTimer / mine.maxFuse);
      const maxR = Math.max(14, laneW * 0.42);
      ctx.fillStyle = 'rgba(16, 185, 129, 0.18)';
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
      const heroPyHint = HERO_Y * scaleY;
      const progress = Math.max(0, Math.min(1, 1 - tel.timer / tel.maxTimer));
      const blink = Math.floor(this.elapsedTime * 20) % 2 === 0;

      // Лёгкая полупрозрачная подсветка линии
      ctx.fillStyle = tel.color;
      ctx.globalAlpha = (tel.isHeavy ? 0.09 : 0.06) + progress * (tel.isHeavy ? 0.14 : 0.1);
      ctx.fillRect(laneX + 2, startY, laneW - 4, h - startY);

      // Чёткий пунктирный прицельный луч
      ctx.strokeStyle = blink ? '#ffffff' : tel.color;
      ctx.globalAlpha = 0.45 + progress * 0.45;
      ctx.lineWidth = tel.isHeavy ? 2.2 : 1.5;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(lx, startY);
      ctx.lineTo(lx, h);
      ctx.stroke();
      ctx.setLineDash([]);

      // Сходящийся прицельный ромб на уровне Героя
      const lockR = Math.max(5, (tel.isHeavy ? 17 : 13) * (1 - progress * 0.55));
      ctx.strokeStyle = blink ? '#fef08a' : tel.color;
      ctx.globalAlpha = 0.7 + progress * 0.3;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(lx, heroPyHint - lockR);
      ctx.lineTo(lx + lockR, heroPyHint);
      ctx.lineTo(lx, heroPyHint + lockR);
      ctx.lineTo(lx - lockR, heroPyHint);
      ctx.closePath();
      ctx.stroke();

      if (tel.isHeavy) {
        ctx.font = '900 15px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = blink ? '#fef08a' : '#fb7185';
        ctx.globalAlpha = 0.9;
        ctx.fillText('⚠', lx, heroPyHint - 34);
      }
      ctx.globalAlpha = 1;
    }

    // 4.8. Z-order: трассеры, ауры и компактные энерго-иглы вражеских пуль рисуются ПОД моделями мобов (без shadowBlur)
    for (const bolt of this.enemyBolts) {
      const bx = (bolt.lane + 0.5) * laneW;
      const by = bolt.y * scaleY;

      // Тонкий направляющий трассер для быстрых снарядов Босса и кассетных ядер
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
        // Компактная кассетная боеголовка (не перекрывает силуэты мобов)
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
        // Компактная узкая вытянутая энерго-игла / плазменный болт: короткий хвост + алая/фиолетовая обводка + белое ядро
        const isBoss = Boolean(bolt.isBossBolt);
        const halfW = isBoss ? 3.2 : 2.5;
        const tipY = by + (isBoss ? 10 : 8.5);
        const backY = by - (isBoss ? 9 : 7.5);
        const tailLen = isBoss ? 18 : 13;

        // Короткий полупрозрачный хвост и узкая аура
        ctx.fillStyle = bolt.color;
        ctx.globalAlpha = isBoss ? 0.28 : 0.22;
        ctx.beginPath();
        ctx.moveTo(bx, tipY + 2);
        ctx.lineTo(bx + halfW * 1.45, by);
        ctx.lineTo(bx, backY - tailLen);
        ctx.lineTo(bx - halfW * 1.45, by);
        ctx.closePath();
        ctx.fill();

        // Чёткий узкий ромбовидный корпус энерго-иглы с яркой обводкой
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

        // Острое чисто-белое ядро внутри иглы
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

    // 5. Entities (scaled cleanly to lane width for 6–8 lanes)
    const entityRadius = Math.max(12, Math.min(22, laneW * 0.34));
    for (const entity of this.entities) {
      const ex = (entity.visualLane + 0.5) * laneW;
      const ey = entity.y * scaleY;
      this.drawEntity(ctx, entity, ex, ey, entityRadius, laneW);
    }

    // 5.5. Boss Flagship
    if (this.boss) {
      const bx = (this.boss.visualLane + 0.5) * laneW;
      const by = this.boss.y * scaleY;
      this.drawBoss(ctx, this.boss, bx, by, Math.max(20, Math.min(34, laneW * 0.54)));
    }

    // 6. Hero Ship («Импульсная винтовка Полигона»)
    const heroX = (this.heroVisualLane + 0.5) * laneW;
    const heroPy = HERO_Y * scaleY + this.heroRecoil * scaleY * 0.6;
    this.drawHero(ctx, heroX, heroPy, Math.max(13, Math.min(22, laneW * 0.36)));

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

    // 8. Particles
    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = alpha;
      ctx.fillRect(p.x * w - p.size * 0.5, p.y * scaleY - p.size * 0.5, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // 9. Floating combat callouts
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const f of this.floatTexts) {
      const alpha = Math.min(1, (f.life / f.maxLife) * 1.4);
      const fontSize = Math.round(11 * f.scale);
      ctx.font = `800 ${fontSize}px system-ui, -apple-system, sans-serif`;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#020617';
      ctx.fillText(f.text, f.x * w + 1, f.y * scaleY + 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x * w, f.y * scaleY);
    }
    ctx.globalAlpha = 1;

    // 10. Chrono screen border tint
    if (this.chronoTimer > 0) {
      const pulse = 0.16 + Math.sin(this.elapsedTime * 8) * 0.05;
      ctx.strokeStyle = `rgba(56, 189, 248, ${pulse + 0.25})`;
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, w - 6, h - 6);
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

    if (this.heroInvulnTimer > 0 && Math.floor(this.elapsedTime * 18) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }

    const overloaded = this.overloadTimer > 0;
    const accent = overloaded ? '#fbbf24' : '#38bdf8';
    const core = overloaded ? '#fef08a' : '#e0f2fe';

    // Thruster flame underneath
    const flameLen = r * (0.65 + Math.sin(this.elapsedTime * 36) * 0.18);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.beginPath();
    ctx.moveTo(-r * 0.36, r * 0.55);
    ctx.lineTo(0, r * 0.55 + flameLen);
    ctx.lineTo(r * 0.36, r * 0.55);
    ctx.closePath();
    ctx.fill();

    // Soft halo circle (no shadowBlur)
    ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.28, 0, Math.PI * 2);
    ctx.fill();

    // Twin precision pulse barrels
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-r * 0.42, -r * 1.08, r * 0.18, r * 0.72);
    ctx.fillRect(r * 0.24, -r * 1.08, r * 0.18, r * 0.72);
    ctx.fillStyle = accent;
    ctx.fillRect(-r * 0.42, -r * 1.14, r * 0.18, r * 0.16);
    ctx.fillRect(r * 0.24, -r * 1.14, r * 0.18, r * 0.16);

    // Swept tactical wings
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.95);
    ctx.lineTo(r * 0.92, r * 0.48);
    ctx.lineTo(r * 0.42, r * 0.62);
    ctx.lineTo(0, r * 0.34);
    ctx.lineTo(-r * 0.42, r * 0.62);
    ctx.lineTo(-r * 0.92, r * 0.48);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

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
      ctx.fillStyle = 'rgba(224, 242, 254, 0.85)';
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

    ctx.translate(x, y);

    if (entity.kind === 'standard') {
      // Crimson-orange drone interceptor
      ctx.fillStyle = 'rgba(244, 63, 94, 0.16)';
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.15, 0, Math.PI * 2);
      ctx.fill();

      // Engine glow tail
      ctx.fillStyle = 'rgba(251, 146, 60, 0.55)';
      ctx.beginPath();
      ctx.moveTo(-r * 0.3, -r * 0.65);
      ctx.lineTo(0, -r * 1.18);
      ctx.lineTo(r * 0.3, -r * 0.65);
      ctx.closePath();
      ctx.fill();

      // Hull
      ctx.fillStyle = '#3b0f1e';
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.92);
      ctx.lineTo(r * 0.88, -r * 0.35);
      ctx.lineTo(r * 0.38, -r * 0.68);
      ctx.lineTo(0, -r * 0.42);
      ctx.lineTo(-r * 0.38, -r * 0.68);
      ctx.lineTo(-r * 0.88, -r * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Core eye
      ctx.fillStyle = '#fda4af';
      ctx.beginPath();
      ctx.arc(0, r * 0.08, r * 0.25, 0, Math.PI * 2);
      ctx.fill();
    } else if (entity.kind === 'sprinter') {
      // Sleek fast amber needle-interceptor
      ctx.fillStyle = 'rgba(245, 158, 11, 0.18)';
      ctx.fillRect(-r * 0.18, -r * 1.9, r * 0.36, r * 1.3);

      ctx.fillStyle = '#451a03';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, r * 1.12);
      ctx.lineTo(r * 0.54, -r * 0.2);
      ctx.lineTo(r * 0.72, -r * 0.78);
      ctx.lineTo(0, -r * 0.46);
      ctx.lineTo(-r * 0.72, -r * 0.78);
      ctx.lineTo(-r * 0.54, -r * 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(0, r * 0.66);
      ctx.lineTo(r * 0.18, -r * 0.1);
      ctx.lineTo(-r * 0.18, -r * 0.1);
      ctx.closePath();
      ctx.fill();
    } else if (entity.kind === 'zigzag') {
      // Violet phase jumper with diamond core
      ctx.fillStyle = 'rgba(192, 132, 252, 0.18)';
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#2e1065';
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 1.6;
      // Split curved wings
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

      // Inner phase diamond
      ctx.fillStyle = '#e9d5ff';
      ctx.beginPath();
      ctx.moveTo(0, r * 0.38);
      ctx.lineTo(r * 0.3, 0);
      ctx.lineTo(0, -r * 0.38);
      ctx.lineTo(-r * 0.3, 0);
      ctx.closePath();
      ctx.fill();
    } else if (entity.kind === 'armored') {
      // Heavy gunship (2 shots when shieldActive)
      const bodyStroke = entity.shieldActive ? '#94a3b8' : '#fb923c';
      const coreColor = entity.hitFlash > 0 ? '#ffffff' : entity.shieldActive ? '#f97316' : '#ef4444';

      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = bodyStroke;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.95);
      ctx.lineTo(r * 0.82, r * 0.35);
      ctx.lineTo(r * 0.92, -r * 0.45);
      ctx.lineTo(r * 0.42, -r * 0.82);
      ctx.lineTo(-r * 0.42, -r * 0.82);
      ctx.lineTo(-r * 0.92, -r * 0.45);
      ctx.lineTo(-r * 0.82, r * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Core
      ctx.fillStyle = coreColor;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2);
      ctx.fill();

      // Bright cyan energy shield dome (layered, zero shadowBlur)
      if (entity.shieldActive) {
        ctx.fillStyle = 'rgba(34, 211, 238, 0.18)';
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.24, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(34, 211, 238, 0.42)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.2, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#67e8f9';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.2, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (entity.kind === 'shooter' || entity.kind === 'twin_gunner') {
      // Counter-fire gunship (crimson / fiery orange)
      const isTwin = entity.kind === 'twin_gunner';
      const stroke = isTwin ? '#fb923c' : '#fb7185';
      ctx.fillStyle = isTwin ? '#431407' : '#4c0519';
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.96);
      ctx.lineTo(r * 0.84, -r * 0.25);
      ctx.lineTo(r * 0.52, -r * 0.8);
      ctx.lineTo(-r * 0.52, -r * 0.8);
      ctx.lineTo(-r * 0.84, -r * 0.25);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Forward barrels
      ctx.fillStyle = stroke;
      if (isTwin) {
        ctx.fillRect(-r * 0.44, r * 0.35, r * 0.2, r * 0.72);
        ctx.fillRect(r * 0.24, r * 0.35, r * 0.2, r * 0.72);
      } else {
        ctx.fillRect(-r * 0.14, r * 0.4, r * 0.28, r * 0.74);
      }
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
      ctx.fill();
    } else if (entity.kind === 'fan_trooper') {
      // 3-barrel purple fan cruiser
      ctx.fillStyle = '#3b0764';
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.88);
      ctx.lineTo(r * 0.96, r * 0.18);
      ctx.lineTo(r * 0.65, -r * 0.74);
      ctx.lineTo(-r * 0.65, -r * 0.74);
      ctx.lineTo(-r * 0.96, r * 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e879f9';
      ctx.beginPath();
      ctx.arc(0, r * 0.1, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
    } else if (entity.kind === 'laser_sniper') {
      // Long sleek magenta laser sniper
      ctx.fillStyle = '#500724';
      ctx.strokeStyle = '#ec4899';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(0, r * 1.18);
      ctx.lineTo(r * 0.56, -r * 0.58);
      ctx.lineTo(0, -r * 0.86);
      ctx.lineTo(-r * 0.56, -r * 0.58);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fbcfe8';
      ctx.beginPath();
      ctx.arc(0, r * 0.18, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
    } else if (entity.kind === 'miner') {
      // Emerald tactical mine-layer
      ctx.fillStyle = '#064e3b';
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#a7f3d0';
      ctx.fillRect(-r * 0.34, -r * 0.34, r * 0.68, r * 0.68);
    } else if (entity.kind === 'reflector') {
      // Golden prism ship with active reflect ring
      ctx.fillStyle = '#422006';
      ctx.strokeStyle = entity.reflectActive ? '#fef08a' : '#eab308';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.92);
      ctx.lineTo(r * 0.86, 0);
      ctx.lineTo(0, -r * 0.92);
      ctx.lineTo(-r * 0.86, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (entity.reflectActive) {
        ctx.fillStyle = 'rgba(250, 204, 21, 0.22)';
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.24, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.2, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (entity.kind === 'chrono') {
      // Bonus Chrono Drone (sky cyan)
      ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.25, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#082f49';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.86, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Clock hands
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -r * 0.46);
      ctx.moveTo(0, 0);
      ctx.lineTo(r * 0.36, r * 0.12);
      ctx.stroke();
    } else if (entity.kind === 'repair') {
      // Bonus Repair Drone (emerald medical cross)
      ctx.fillStyle = 'rgba(52, 211, 153, 0.22)';
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.25, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#022c22';
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.86, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Bold green-white + cross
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
    r: number
  ) {
    ctx.save();
    ctx.translate(x, y);

    const pulse = 1 + Math.sin(this.elapsedTime * 8) * 0.06;
    // Outer phase aura (zero shadowBlur)
    ctx.fillStyle = boss.accentColor;
    ctx.globalAlpha = 0.16;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.48 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Wing hull
    ctx.fillStyle = boss.hitFlash > 0 ? '#475569' : '#0f172a';
    ctx.strokeStyle = boss.hitFlash > 0 ? '#ffffff' : boss.accentColor;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, r * 1.05);
    ctx.lineTo(r * 1.15, r * 0.2);
    ctx.lineTo(r * 0.88, -r * 0.72);
    ctx.lineTo(r * 0.32, -r * 0.48);
    ctx.lineTo(0, -r * 0.92);
    ctx.lineTo(-r * 0.32, -r * 0.48);
    ctx.lineTo(-r * 0.88, -r * 0.72);
    ctx.lineTo(-r * 1.15, r * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner core
    ctx.fillStyle = boss.accentColor;
    ctx.beginPath();
    ctx.arc(0, r * 0.08, r * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, r * 0.08, r * 0.16, 0, Math.PI * 2);
    ctx.fill();

    // Compact inline HP bar directly above Boss
    const barW = Math.max(46, r * 2.5);
    const barH = 6;
    const hpRatio = Math.max(0, boss.hp / boss.maxHp);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.88)';
    ctx.fillRect(-barW * 0.5, -r * 1.38, barW, barH);
    ctx.fillStyle = boss.accentColor;
    ctx.fillRect(-barW * 0.5, -r * 1.38, barW * hpRatio, barH);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(-barW * 0.5, -r * 1.38, barW, barH);

    ctx.restore();
  }
}
