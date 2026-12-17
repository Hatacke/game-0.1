import { soundEngine } from '../audio/soundEngine';
import { ReflexLevelConfig } from '../config/reflexMode';

export type ReflexEntityKind =
  | 'standard'
  | 'sprinter'
  | 'zigzag'
  | 'armored'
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
  // Zigzag phase jump state
  jumpTriggerY: number;
  jumpDirection: -1 | 0 | 1;
  jumpState: 'none' | 'telegraph' | 'done';
  jumpTimer: number;
  jumpTargetLane: number;
  // Decoy fairness grace
  decoyLabelVisible: boolean;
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
const OVERHEAT_DURATION = 0.25;
const WAVE_INTERMISSION_SEC = 1.2;
const CHRONO_DURATION = 3.5;
const CHRONO_SLOW_FACTOR = 0.55; // -45% speed
const ZIGZAG_TELEGRAPH_DURATION = 0.4;
const DECOY_AUTOFIRE_GRACE = 1.2;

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
    kind === 'armored'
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
  private heroLane: number;
  private heroVisualLane: number;
  private muzzleFlash = 0;
  private heroRecoil = 0;

  private lives = MAX_LIVES;
  private kills = 0;
  private combo = 1;
  private maxCombo = 1;
  private score = 0;
  private shotsFired = 0;
  private shotsHit = 0;
  private emptyTaps = 0;
  private decoysHit = 0;
  private decoysSpawnedCount = 0;

  private overheatTimer = 0;
  private autoFireCooldown = 0;
  private chronoTimer = 0;
  private damageFlash = 0;
  private healFlash = 0;
  private screenShake = 0;
  private elapsedTime = 0;
  private spawnTimer = 0.2;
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
    this.totalWaves = config.totalWaves || 5;
    this.totalEnemiesInLevel = config.targetKills;
    this.laneFlash = new Array(config.laneCount).fill(0);
    this.laneErrorFlash = new Array(config.laneCount).fill(0);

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

  public start() {
    if (this.destroyed || this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      if (this.destroyed) return;
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(0.05, Math.max(0, rawDt));

      if (this.status === 'playing') {
        this.update(dt);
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
    if (this.status !== 'playing') return;
    if (laneIndex < 0 || laneIndex >= this.config.laneCount) return;

    const switched = laneIndex !== this.heroLane;
    this.heroLane = laneIndex;
    this.laneFlash[laneIndex] = 0.28;

    if (switched) {
      soundEngine.laneSwitch();
    }

    // If overheated, Hero still repositions immediately, but cannot fire
    if (this.overheatTimer > 0) {
      this.laneErrorFlash[laneIndex] = 0.25;
      return;
    }

    // Instant shot on tap (0ms logical delay)
    this.autoFireCooldown = 0;
    const fired = this.attemptShotOnLane(laneIndex, true);
    if (!fired) {
      // Empty lane tap penalty: reset combo + 0.35s overheat
      this.triggerOverheatPenalty(laneIndex);
    }
  }

  private triggerOverheatPenalty(laneIndex: number) {
    this.emptyTaps += 1;
    this.shotsFired += 1;
    this.combo = 1;
    this.overheatTimer = OVERHEAT_DURATION;
    this.laneErrorFlash[laneIndex] = 0.4;
    soundEngine.debuffApply('skill_lock');

    this.addFloatText(
      this.getLaneCenterNorm(laneIndex),
      HERO_Y - 58,
      'ПЕРЕГРЕВ',
      '#fb7185',
      0.95
    );
    this.pushHud(true);
  }

  private findFrontTargetOnLane(lane: number, includeDecoys: boolean): ReflexEntity | null {
    let best: ReflexEntity | null = null;
    for (const entity of this.entities) {
      if (entity.lane !== lane) continue;
      if (entity.y < -18 || entity.y >= BREACH_Y) continue;
      if (!includeDecoys && entity.kind === 'decoy') continue;
      if (!best || entity.y > best.y) {
        best = entity;
      }
    }
    return best;
  }

  private attemptShotOnLane(lane: number, isDirectTap: boolean): boolean {
    // Check if there is any shootable entity on this lane
    // If both a hostile/bonus and a decoy are in the lane, shoot whichever is in front (closest to Hero),
    // EXCEPT during passive auto-fire when decoy still has fairness grace timer.
    const candidates = this.entities.filter(
      (e) => e.lane === lane && e.y >= (isDirectTap ? -16 : 26) && e.y < BREACH_Y
    );
    if (candidates.length === 0) return false;

    // Sort closest to hero first (highest Y)
    candidates.sort((a, b) => b.y - a.y);

    let target: ReflexEntity | null = null;
    for (const candidate of candidates) {
      if (candidate.kind === 'decoy') {
        if (!isDirectTap && (candidate.age < DECOY_AUTOFIRE_GRACE || candidate.y < 180)) {
          // Passive fairness grace: do not auto-fire on freshly spawned decoy
          continue;
        }
        // Direct tap on a lane where decoy is frontmost, or player stayed on decoy lane past 1.2s
        target = candidate;
        break;
      } else {
        target = candidate;
        break;
      }
    }

    if (!target) return false;

    this.shotsFired += 1;
    this.muzzleFlash = 0.09;
    this.heroRecoil = 10;
    this.autoFireCooldown = 0.14;

    const beamColor = target.kind === 'decoy' ? '#facc15' : '#38bdf8';
    const beamCore = target.kind === 'decoy' ? '#fef08a' : '#e0f2fe';
    this.beams.push({
      lane,
      fromY: HERO_Y - 22,
      toY: Math.max(10, target.y),
      color: beamColor,
      coreColor: beamCore,
      life: 0.12,
      maxLife: 0.12,
      width: target.kind === 'decoy' ? 6 : 5,
    });

    if (target.kind === 'decoy') {
      this.handleDecoyShot(target);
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
      if (this.lives < MAX_LIVES) {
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
    const pts = (target.kind === 'armored' ? 160 : target.kind === 'zigzag' ? 130 : 100) + this.combo * 8;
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

  private handleDecoyShot(decoy: ReflexEntity) {
    this.removeEntity(decoy.id);
    this.decoysHit += 1;
    this.combo = 1;
    this.lives = Math.max(0, this.lives - 1);
    this.damageFlash = 0.5;
    this.screenShake = 11;
    this.laneErrorFlash[decoy.lane] = 0.55;
    soundEngine.bastionHit(false);
    soundEngine.debuffApply('stun');

    this.spawnBurst(this.getLaneCenterNorm(decoy.visualLane), decoy.y, '#facc15', 18);
    this.rings.push({
      x: this.getLaneCenterNorm(decoy.visualLane),
      y: decoy.y,
      radius: 12,
      maxRadius: 68,
      color: '#ef4444',
      life: 0.32,
      maxLife: 0.32,
    });
    this.addFloatText(
      this.getLaneCenterNorm(decoy.visualLane),
      decoy.y - 24,
      'ЛОЖНАЯ ЦЕЛЬ! -1 ♥',
      '#fca5a5',
      1.05
    );

    if (this.lives <= 0) {
      this.finishRun(false);
    } else {
      this.checkWaveOrVictory();
      this.pushHud(true);
    }
  }

  private handleEnemyBreach(enemy: ReflexEntity) {
    this.removeEntity(enemy.id);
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
    if (this.status === 'victory' || this.status === 'defeat') return;
    this.status = victory ? 'victory' : 'defeat';
    if (victory) {
      soundEngine.victory();
      // Clear leftover enemies cleanly with celebratory sparks
      for (const e of this.entities) {
        if (isHostileKind(e.kind)) {
          this.spawnBurst(this.getLaneCenterNorm(e.visualLane), e.y, '#2dd4bf', 8);
        }
      }
      this.entities = [];
    } else {
      soundEngine.enemyExplode(true);
    }
    this.pushHud(true);
    this.onFinish({
      victory,
      level: this.config.level,
      kills: this.kills,
      targetKills: this.config.targetKills,
      livesRemaining: this.lives,
      maxLives: MAX_LIVES,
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

  private update(dt: number) {
    this.elapsedTime += dt;
    this.overheatTimer = Math.max(0, this.overheatTimer - dt);
    this.autoFireCooldown = Math.max(0, this.autoFireCooldown - dt);
    this.chronoTimer = Math.max(0, this.chronoTimer - dt);
    this.bonusCooldown = Math.max(0, this.bonusCooldown - dt);

    // Smooth visual glide for hero
    const glide = Math.min(1, dt * 34);
    this.heroVisualLane += (this.heroLane - this.heroVisualLane) * glide;

    if (this.waveBannerTimer > 0) {
      this.waveBannerTimer = Math.max(0, this.waveBannerTimer - dt);
      if (this.waveBannerTimer <= 0) this.waveBannerText = '';
    }

    // Wave & Formation Spawning
    if (this.currentWave === 0) {
      this.wavePauseTimer -= dt;
      if (this.wavePauseTimer <= 0) {
        this.startNextWave();
      }
    } else if (this.waveQueue.length > 0) {
      const activeHostiles = this.entities.filter((e) => isHostileKind(e.kind)).length;
      if (activeHostiles < this.config.maxSimultaneous) {
        this.spawnTimer -= dt;
        while (this.waveQueue.length > 0 && this.spawnTimer <= 0) {
          const next = this.waveQueue.shift()!;
          let lane = next.lane;
          if (next.kind === 'decoy' && lane === this.heroLane) {
            lane = (lane + 1) % this.config.laneCount;
          }
          this.spawnEntity(next.kind, lane, next.speedMult ?? 1);
          const upcoming = this.waveQueue[0];
          if (!upcoming) break;
          if (upcoming.delay <= 0.001) {
            // Synchronous formation (e.g. rank/line)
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

    const speedMultiplier = this.chronoTimer > 0 ? CHRONO_SLOW_FACTOR : 1;

    // Update entities
    for (let i = this.entities.length - 1; i >= 0; i--) {
      const entity = this.entities[i];
      entity.age += dt;
      entity.hitFlash = Math.max(0, entity.hitFlash - dt);

      // Slow applies to hostiles; bonus & decoy move gently too under chrono
      const mult = isHostileKind(entity.kind) ? speedMultiplier : this.chronoTimer > 0 ? 0.72 : 1;
      entity.y += entity.speed * mult * dt;

      // Zigzag telegraph and lane jump
      if (entity.kind === 'zigzag') {
        if (entity.jumpState === 'none' && entity.y >= entity.jumpTriggerY) {
          const preferredDir: -1 | 1 = entity.jumpDirection === -1 ? -1 : 1;
          let target = entity.lane + preferredDir;
          if (target < 0 || target >= this.config.laneCount) {
            target = entity.lane - preferredDir;
          }
          // Check if target lane is clear near this Y
          const blocked = this.entities.some(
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
            entity.lane = entity.jumpTargetLane;
            entity.jumpState = 'done';
            this.spawnBurst(
              this.getLaneCenterNorm(entity.visualLane),
              entity.y,
              '#c084fc',
              6
            );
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
          // Decoys and missed bonus drones exit harmlessly
          this.entities.splice(i, 1);
        }
      }
    }

    // Passive auto-fire when Hero is standing on a lane with a target (e.g. armored 2nd hit or incoming mob)
    if (this.overheatTimer <= 0 && this.autoFireCooldown <= 0) {
      const target = this.findFrontTargetOnLane(this.heroLane, true);
      if (target) {
        this.attemptShotOnLane(this.heroLane, false);
        if (this.status !== 'playing') return;
      }
    }

    this.updateVisualOnly(dt);

    // Periodic HUD push (~15 Hz) for chrono/overheat bars
    const now = performance.now();
    if (now - this.lastHudPush >= 65) {
      this.pushHud(false);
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
    if (this.currentWave === 0 || this.waveQueue.length > 0) return;
    const activeHostiles = this.entities.filter((e) => isHostileKind(e.kind)).length;
    if (activeHostiles > 0) return;

    // Decoys do NOT block wave completion — clear remaining decoys gracefully
    this.entities = this.entities.filter((e) => !e.kind || e.kind !== 'decoy');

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
    const cArmored = this.config.armoredChance * (isFinalWave ? 1.15 : 1);
    const cZigzag = cArmored + this.config.zigzagChance;
    const cSprinter = cZigzag + this.config.sprinterChance * (isFinalWave ? 1.2 : 1);
    if (roll < cArmored) return 'armored';
    if (roll < cZigzag) return 'zigzag';
    if (roll < cSprinter) return 'sprinter';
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
    const baseGap = this.config.spawnInterval * (isFinalWave ? 0.78 : 1.0);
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

    // Add at most 1–2 decoys per wave, spaced away from synchronous ranks
    const maxDecoysInWave = this.config.level >= 2 ? (this.rng() < 0.45 ? 2 : 1) : 1;
    for (let d = 0; d < maxDecoysInWave; d++) {
      const insertIdx = Math.min(queue.length, Math.max(2, Math.floor((queue.length / (maxDecoysInWave + 1)) * (d + 1))));
      queue.splice(insertIdx, 0, {
        kind: 'decoy',
        lane: Math.floor(this.rng() * laneCount),
        delay: baseGap * 0.7,
        speedMult: 1,
      });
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
      const bonusKind: ReflexEntityKind = this.lives < MAX_LIVES ? 'repair' : 'chrono';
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
    if (kind === 'sprinter') speed *= 1.44;
    else if (kind === 'zigzag') speed *= 1.08;
    else if (kind === 'armored') speed *= 0.82;
    else if (kind === 'decoy') speed *= 0.92;
    else if (kind === 'chrono' || kind === 'repair') speed *= 0.96;

    // Slight per-unit speed variation (+/- 6%)
    speed *= 0.94 + this.rng() * 0.12;

    const jumpDir: -1 | 1 = this.rng() < 0.5 ? -1 : 1;
    const jumpTriggerY = 300 + this.rng() * 170;

    let decoyLabelVisible = false;
    if (kind === 'decoy') {
      this.decoysSpawnedCount += 1;
      decoyLabelVisible = this.decoysSpawnedCount <= 2;
    }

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
      decoyLabelVisible,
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
      maxLives: MAX_LIVES,
      combo: this.combo,
      maxCombo: this.maxCombo,
      score: this.score,
      accuracy: this.getAccuracy(),
      overheatRatio: Math.min(1, this.overheatTimer / OVERHEAT_DURATION),
      chronoRemaining: this.chronoTimer,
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

      // Active hero lane soft glow
      if (i === this.heroLane) {
        const activeGrad = ctx.createLinearGradient(0, 0, 0, h);
        if (this.overheatTimer > 0) {
          activeGrad.addColorStop(0, 'rgba(244, 63, 94, 0.03)');
          activeGrad.addColorStop(0.75, 'rgba(244, 63, 94, 0.11)');
          activeGrad.addColorStop(1, 'rgba(244, 63, 94, 0.18)');
        } else {
          activeGrad.addColorStop(0, 'rgba(45, 212, 191, 0.03)');
          activeGrad.addColorStop(0.72, 'rgba(45, 212, 191, 0.09)');
          activeGrad.addColorStop(1, 'rgba(56, 189, 248, 0.16)');
        }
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

    // 5. Entities (scaled cleanly to lane width for 6–8 lanes)
    const entityRadius = Math.max(12, Math.min(22, laneW * 0.34));
    for (const entity of this.entities) {
      const ex = (entity.visualLane + 0.5) * laneW;
      const ey = entity.y * scaleY;
      this.drawEntity(ctx, entity, ex, ey, entityRadius, laneW);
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

    const overheated = this.overheatTimer > 0;
    const accent = overheated ? '#f43f5e' : '#38bdf8';
    const core = overheated ? '#fda4af' : '#e0f2fe';

    // Thruster flame underneath
    const flameLen = r * (0.65 + Math.sin(this.elapsedTime * 36) * 0.18);
    ctx.fillStyle = overheated ? 'rgba(244, 63, 94, 0.35)' : 'rgba(56, 189, 248, 0.35)';
    ctx.beginPath();
    ctx.moveTo(-r * 0.36, r * 0.55);
    ctx.lineTo(0, r * 0.55 + flameLen);
    ctx.lineTo(r * 0.36, r * 0.55);
    ctx.closePath();
    ctx.fill();

    // Soft halo circle (no shadowBlur)
    ctx.fillStyle = overheated ? 'rgba(244, 63, 94, 0.16)' : 'rgba(56, 189, 248, 0.14)';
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

    // Overheat red bar directly above Hero
    if (overheated) {
      const barW = Math.max(30, r * 2.1);
      const barH = 5;
      const ratio = Math.min(1, this.overheatTimer / OVERHEAT_DURATION);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fillRect(-barW * 0.5, -r * 1.55, barW, barH);
      ctx.fillStyle = '#fb7185';
      ctx.fillRect(-barW * 0.5, -r * 1.55, barW * ratio, barH);
      ctx.strokeStyle = '#fda4af';
      ctx.lineWidth = 1;
      ctx.strokeRect(-barW * 0.5, -r * 1.55, barW, barH);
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
    } else if (entity.kind === 'decoy') {
      // Unmistakable DO-NOT-SHOOT friendly/EMP drone: bright lime/yellow aura + bold ✕
      const pulse = 1 + Math.sin(this.elapsedTime * 11) * 0.08;

      // Outer warning aura
      ctx.fillStyle = 'rgba(163, 230, 53, 0.22)';
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.32 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Octagonal friendly pod
      ctx.fillStyle = '#1a2e05';
      ctx.strokeStyle = '#a3e635';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.86, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // High-contrast ✕ prohibition cross
      const xSize = r * 0.42;
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-xSize, -xSize);
      ctx.lineTo(xSize, xSize);
      ctx.moveTo(xSize, -xSize);
      ctx.lineTo(-xSize, xSize);
      ctx.stroke();

      // Clear warning tag on early decoys or if Hero is sitting in this lane
      if (entity.decoyLabelVisible || entity.lane === this.heroLane) {
        ctx.font = '800 8px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillStyle = '#fef08a';
        ctx.fillText(entity.lane === this.heroLane ? 'УЙДИ!' : 'НЕ БИТЬ', 0, -r * 1.34);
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
}
