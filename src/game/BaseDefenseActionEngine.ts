import { soundEngine } from '../audio/soundEngine';
import {
  getSkillById,
  getSkillCooldownForLevel,
  getSkillMinCooldownFloor,
  getWeaponById,
} from '../data/campaign';
import { getBaseSiegeRewards } from '../data/baseConfig';
import { applyDiamondWeaponUpgrades } from '../data/diamondWeaponUpgrades';
import { getHeroSkinById } from '../data/exoticWeaponsAndSkins';
import { computePlayerCombatProfile } from '../utils/dailyRiftScaling';
import { drawGuardianHeroUnit } from '../render/heroRenderer';
import {
  drawBaseStructureCanvas,
  drawCitadelHeroUnit,
} from '../render/baseBuildingsRenderer';
import {
  drawEnemyProjectile,
  drawEnemyShip,
} from '../render/enemyShipsRenderer';
import {
  BaseDefenseOutcome,
  CombatBoosterId,
  EnemyType,
  GridStructureId,
  PlayerProgress,
  SkillId,
  WeaponDef,
} from '../types/game';

// Expanded 1.57x tactical arena with smooth camera following
export const BDA_WORLD_W = 660;
export const BDA_WORLD_H = 1020;

export type ActionEnemyKind =
  | 'scout'
  | 'shieldbearer'
  | 'sapper'
  | 'phase_jumper'
  | 'juggernaut'
  | 'boss';

interface CoverBuilding {
  uid: string;
  defId: GridStructureId;
  name: string;
  x: number; // center x
  y: number; // center y
  w: number;
  h: number;
  level: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  isCommandCenter: boolean;
  isTurret: boolean;
  turretKind?: 'turret' | 'laser' | 'mortar' | 'cryo';
  fireCd: number;
  aimAngle: number;
  hitFlash: number;
  muzzleFlash: number;
  accent: string;
}

interface MiniHeroUnit {
  uid: string;
  kind: 'titan' | 'valkyrie' | 'nova';
  name: string;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  aimAngle: number;
  fireCd: number;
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
  speed: number;
  bulletDamage: number;
  contactDamage: number;
  fireCd: number;
  patternIdx: number;
  stunTimer: number;
  slowTimer: number;
  hitFlash: number;
  muzzleFlash: number;
  recoilOffset: number;
  isBoss: boolean;
  color: string;
  accent: string;
  telegraphTimer: number;
  telegraphAngle: number;
}

interface Projectile {
  id: number;
  fromPlayer: boolean;
  projKind: 'plasma' | 'sniper_bolt' | 'mortar_shell' | 'boss_orb';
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
  hitIds: Set<number>;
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

export interface ActionSkillHud {
  id: SkillId;
  name: string;
  accent: string;
  cooldown: number;
  maxCooldown: number;
  ready: boolean;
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
  overdriveCharge: number;
  overdriveActiveTimer: number;
  skills: ActionSkillHud[];
  boss: {
    name: string;
    hp: number;
    maxHp: number;
  } | null;
  bannerText: string;
  elapsedSec: number;
}

export class BaseDefenseActionEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private progress: PlayerProgress;
  private activeBoosters: CombatBoosterId[];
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

  // Smooth camera state (in world coords)
  private camX = BDA_WORLD_W / 2;
  private camY = BDA_WORLD_H - 280;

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
  private readonly heroRadius = 15;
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
  private heroHitFlash = 0;
  private heroFireCd = 0;
  private heroMuzzleFlash = 0;
  private heroRecoil = 0;

  // Movement & Dash input (never reset by collisions!)
  private joyX = 0;
  private joyY = 0;
  private lastMoveX = 0;
  private lastMoveY = -1;
  private dashTimer = 0;
  private dashDirX = 0;
  private dashDirY = -1;
  private dashCooldown = 0;
  private readonly dashMaxCooldown = 2.0;

  // Overdrive & Skills
  private overdriveCharge = 0;
  private overdriveActiveTimer = 0;
  private skillIds: SkillId[] = [];
  private skillCooldowns: Record<string, number> = {};
  private skillMaxCooldowns: Record<string, number> = {};

  // Arena entities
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
  private wavePauseTimer = 1.2;
  private bannerText = 'ПРИГОТОВЬТЕСЬ К ОСАДЕ';
  private bannerTimer = 2.0;
  private enemiesDefeated = 0;
  private bossDefeated = false;
  private supportDpsBudget = 20;

  private screenShake = 0;

  constructor(
    canvas: HTMLCanvasElement,
    progress: PlayerProgress,
    onHudUpdate: (hud: BaseDefenseActionHud) => void,
    onFinish: (outcome: BaseDefenseOutcome) => void,
    activeBoosters: CombatBoosterId[] = []
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    this.ctx = ctx;
    this.progress = progress;
    this.activeBoosters = activeBoosters;
    this.onHudUpdate = onHudUpdate;
    this.onFinish = onFinish;

    this.siegeLevel = Math.max(1, progress.base?.siegeLevel || 1);
    this.totalWaves = this.siegeLevel % 3 === 0 ? 4 : 3;

    // Resolve player weapon & profile
    this.weapon = applyDiamondWeaponUpgrades(
      getWeaponById(progress.selectedWeapon),
      progress.diamondWeaponLevels
    );
    const profile = computePlayerCombatProfile(progress);
    const ammoMult = activeBoosters.includes('ammo') ? 1.15 : 1.0;
    const armorMult = activeBoosters.includes('armor') ? 1.25 : 1.0;

    this.heroEffectiveDps = Math.max(55, profile.effectiveDps * ammoMult);
    this.heroFireRate = Math.max(1.2, Math.min(8.5, 2.8 * this.weapon.fireRateMult));
    this.heroShotDamage = Math.max(14, (this.heroEffectiveDps / this.heroFireRate) * 0.92);
    this.heroCritChance = Math.min(0.65, 0.1 + (this.weapon.baseCritBonus || 0));
    this.heroCritMult = Math.max(1.6, this.weapon.critDamageMult || 2.0);

    // Hero HP & tuned shield (-25% max shield vs previous 80 -> 60)
    this.heroMaxHp = Math.round(140 * armorMult);
    this.heroHp = this.heroMaxHp;
    this.heroMaxShield = Math.round(60 * armorMult);
    this.heroShield = this.heroMaxShield;

    // Support turrets + mini-heroes strictly ~25% of hero DPS
    this.supportDpsBudget = Math.max(14, this.heroEffectiveDps * 0.25);

    // Setup 3 equipped skills
    this.skillIds = (progress.equippedSkills || []).slice(0, 3);
    for (const sid of this.skillIds) {
      const def = getSkillById(sid);
      const lv = Math.max(1, progress.skillLevels?.[sid] || 1);
      const cd = Math.max(getSkillMinCooldownFloor(sid), getSkillCooldownForLevel(def, lv) * 0.85);
      this.skillMaxCooldowns[sid] = Number(cd.toFixed(1));
      this.skillCooldowns[sid] = 0;
    }

    this.buildAdaptiveArena();
    this.emitHud();
  }

  private buildAdaptiveArena() {
    this.buildings = [];
    this.miniHeroes = [];

    const armorMult = this.activeBoosters.includes('armor') ? 1.25 : 1.0;
    const ccLv = Math.max(1, this.progress.base?.buildings?.command_center || 1);
    const ccMaxHp = Math.round((900 + ccLv * 150) * armorMult);

    // 1. Massive 2.5D Command Center strictly at the bottom center
    this.buildings.push({
      uid: 'command_center',
      defId: 'command_center',
      name: 'Командный Центр',
      x: BDA_WORLD_W / 2,
      y: BDA_WORLD_H - 84,
      w: 118,
      h: 108,
      level: ccLv,
      hp: ccMaxHp,
      maxHp: ccMaxHp,
      alive: true,
      isCommandCenter: true,
      isTurret: false,
      fireCd: 0,
      aimAngle: -Math.PI / 2,
      hitFlash: 0,
      muzzleFlash: 0,
      accent: '#2DD4BF',
    });

    // 2. Collect real built structures from player's base grid
    const gridItems = (this.progress.base?.gridItems || []).filter(
      (i) => i.defId !== 'command_center' && i.defId !== 'emp_mine' && i.defId !== 'cryo_trap'
    );

    const turretItems = gridItems.filter(
      (i) =>
        i.defId === 'turret_perimeter' ||
        i.defId === 'laser_tower' ||
        i.defId === 'mortar_battery' ||
        i.defId === 'cryo_tower'
    );
    const heroPosts = gridItems.filter(
      (i) =>
        i.defId === 'hero_post_titan' ||
        i.defId === 'hero_post_valkyrie' ||
        i.defId === 'hero_post_nova'
    );
    const walls = gridItems.filter((i) => String(i.defId).includes('wall'));
    const supportBuildings = gridItems.filter(
      (i) => !turretItems.includes(i) && !heroPosts.includes(i) && !walls.includes(i)
    );

    // Spacious staggered tactical slots across 660x1020 arena (>= 100px corridors = 3.3x hero diameter)
    const slots: Array<{ x: number; y: number }> = [
      // Upper-mid forward defense line
      { x: 145, y: 275 },
      { x: 515, y: 275 },
      { x: 330, y: 345 },
      // Central tactical cover line
      { x: 120, y: 490 },
      { x: 540, y: 490 },
      { x: 255, y: 550 },
      { x: 405, y: 550 },
      // Lower-mid inner guard ring protecting Command Center
      { x: 155, y: 715 },
      { x: 505, y: 715 },
      { x: 330, y: 755 },
    ];

    const selectedForField: Array<{
      uid: string;
      defId: GridStructureId;
      name: string;
      isTurret: boolean;
      turretKind?: 'turret' | 'laser' | 'mortar' | 'cryo';
      level: number;
      accent: string;
      w: number;
      h: number;
    }> = [];

    // Up to 4 turrets (+40% larger 2.5D footprints)
    for (const t of turretItems.slice(0, 4)) {
      const tk =
        t.defId === 'laser_tower'
          ? 'laser'
          : t.defId === 'mortar_battery'
            ? 'mortar'
            : t.defId === 'cryo_tower'
              ? 'cryo'
              : 'turret';
      selectedForField.push({
        uid: t.uid,
        defId: t.defId,
        name:
          tk === 'laser'
            ? 'Лазер'
            : tk === 'mortar'
              ? 'Мортира'
              : tk === 'cryo'
                ? 'Крио-башня'
                : 'Турель',
        isTurret: true,
        turretKind: tk,
        level: t.level,
        accent:
          tk === 'laser'
            ? '#38BDF8'
            : tk === 'mortar'
              ? '#F97316'
              : tk === 'cryo'
                ? '#67E8F9'
                : '#2DD4BF',
        w: 58,
        h: 58,
      });
    }

    // Real support buildings (Weapon Forge, Dome, Factories, Lab...)
    for (const s of supportBuildings.slice(0, 4)) {
      selectedForField.push({
        uid: s.uid,
        defId: s.defId,
        name: 'Модуль базы',
        isTurret: false,
        level: s.level,
        accent: '#A78BFA',
        w: 64,
        h: 58,
      });
    }

    // Walls from player's base
    for (const w of walls.slice(0, Math.max(0, 9 - selectedForField.length))) {
      selectedForField.push({
        uid: w.uid,
        defId: w.defId,
        name: 'Барьер',
        isTurret: false,
        level: w.level,
        accent: '#64748B',
        w: 66,
        h: 48,
      });
    }

    // Guarantee at least 6 substantial 2.5D cover structures on the expanded map
    const fallbackIds: GridStructureId[] = ['alloy_storage', 'energy_reactor', 'dome_generator'];
    while (selectedForField.length < 6) {
      const idx = selectedForField.length;
      const fallbackDef = fallbackIds[idx % fallbackIds.length];
      selectedForField.push({
        uid: `tac_cover_${idx}`,
        defId: fallbackDef,
        name: 'Укрытие',
        isTurret: false,
        level: ccLv,
        accent: '#64748B',
        w: 62,
        h: 54,
      });
    }

    const count = Math.min(slots.length, selectedForField.length);
    for (let i = 0; i < count; i++) {
      const item = selectedForField[i];
      const slot = slots[i];
      const baseHp = item.isTurret ? 280 : 380;
      const maxHp = Math.round((baseHp + item.level * 50) * armorMult);
      this.buildings.push({
        uid: item.uid,
        defId: item.defId,
        name: item.name,
        x: slot.x,
        y: slot.y,
        w: item.w,
        h: item.h,
        level: item.level,
        hp: maxHp,
        maxHp,
        alive: true,
        isCommandCenter: false,
        isTurret: item.isTurret,
        turretKind: item.turretKind,
        fireCd: 0.4 + Math.random() * 0.5,
        aimAngle: -Math.PI / 2,
        hitFlash: 0,
        muzzleFlash: 0,
        accent: item.accent,
      });
    }

    // 3. Mini-heroes from built Hero Posts (~25% support budget)
    const miniHeroAnchors = [
      { x: 205, y: BDA_WORLD_H - 185 },
      { x: 455, y: BDA_WORLD_H - 185 },
      { x: 330, y: BDA_WORLD_H - 235 },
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
        x: anchor.x,
        y: anchor.y,
        homeX: anchor.x,
        homeY: anchor.y,
        aimAngle: -Math.PI / 2,
        fireCd: 0.5 + idx * 0.2,
        muzzleFlash: 0,
        accent: kind === 'titan' ? '#38BDF8' : kind === 'valkyrie' ? '#F59E0B' : '#E879F9',
      });
    });
  }

  // ==================== PUBLIC CONTROLS ====================
  public start() {
    if (this.rafId !== null) return;
    this.lastTs = performance.now();
    const loop = (ts: number) => {
      const rawDt = Math.min(0.05, Math.max(0, (ts - this.lastTs) / 1000));
      this.lastTs = ts;
      if (!this.paused && !this.finished) {
        this.update(rawDt * this.speedMult);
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

  public setSpeed(s: 1 | 2) {
    this.speedMult = s;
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
    this.dashTimer = 0.2;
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
    this.spawnBurst(this.heroX, this.heroY, '#38BDF8', 10);
    this.emitHud();
  }

  public triggerOverdrive() {
    if (this.paused || this.finished || this.overdriveCharge < 100 || this.overdriveActiveTimer > 0) {
      return;
    }
    this.overdriveCharge = 0;
    this.overdriveActiveTimer = 6.0;
    this.heroShield = this.heroMaxShield;
    this.spawnFloatingText(this.heroX, this.heroY - 28, 'ОВЕРДРАЙВ!', '#FDE047');
    this.spawnBurst(this.heroX, this.heroY, '#FDE047', 18);
    soundEngine.overdriveActivate();
    this.emitHud();
  }

  public triggerSkill(skillId: SkillId) {
    if (this.paused || this.finished || this.heroRespawnTimer > 0) return;
    if ((this.skillCooldowns[skillId] || 0) > 0) return;
    const def = getSkillById(skillId);
    this.skillCooldowns[skillId] = this.skillMaxCooldowns[skillId] || 10;

    // Clear nearby enemy bullets + deal AoE / targeted skill impact
    const clearedBullets = this.clearBulletsNear(this.heroX, this.heroY, 165);
    if (clearedBullets > 0) {
      this.spawnBurst(this.heroX, this.heroY, def.accent, 12);
    }

    const skillDmg = this.heroEffectiveDps * 2.4;
    const targets = [...this.enemies].sort(
      (a, b) =>
        Math.hypot(a.x - this.heroX, a.y - this.heroY) -
        Math.hypot(b.x - this.heroX, b.y - this.heroY)
    );

    if (def.branch === 'defense') {
      this.heroShield = this.heroMaxShield;
      this.heroHp = Math.min(this.heroMaxHp, this.heroHp + Math.round(this.heroMaxHp * 0.25));
      for (const e of targets.slice(0, 6)) {
        const ang = Math.atan2(e.y - this.heroY, e.x - this.heroX);
        e.x = Math.max(24, Math.min(BDA_WORLD_W - 24, e.x + Math.cos(ang) * 58));
        e.y = Math.max(30, e.y - 44);
        e.stunTimer = Math.max(e.stunTimer, 1.2);
        this.damageEnemy(e, skillDmg * 0.55, def.accent);
      }
      this.spawnFloatingText(this.heroX, this.heroY - 30, def.name, def.accent);
    } else if (def.branch === 'control') {
      for (const e of targets.slice(0, 8)) {
        e.slowTimer = Math.max(e.slowTimer, 4.0);
        e.stunTimer = Math.max(e.stunTimer, e.isBoss ? 0.6 : 1.5);
        this.damageEnemy(e, skillDmg * 0.75, def.accent);
      }
      this.spawnFloatingText(this.heroX, this.heroY - 30, def.name, def.accent);
    } else {
      for (const e of targets.slice(0, 5)) {
        this.damageEnemy(e, skillDmg, def.accent);
        this.spawnBurst(e.x, e.y, def.accent, 8);
      }
      this.spawnFloatingText(this.heroX, this.heroY - 30, def.name, def.accent);
    }

    soundEngine.skillPulseWave();
    this.emitHud();
  }

  private clearBulletsNear(x: number, y: number, radius: number): number {
    let removed = 0;
    this.projectiles = this.projectiles.filter((p) => {
      if (!p.fromPlayer && Math.hypot(p.x - x, p.y - y) <= radius) {
        removed++;
        return false;
      }
      return true;
    });
    return removed;
  }

  // ==================== WAVE SPAWNING ====================
  private startNextWave() {
    this.waveIndex += 1;
    const isBossWave = this.waveIndex === this.totalWaves && this.siegeLevel % 3 === 0;
    this.bannerText = isBossWave
      ? `ВОЛНА ${this.waveIndex}/${this.totalWaves} · ОСАДНЫЙ БОСС!`
      : `ВОЛНА ${this.waveIndex}/${this.totalWaves}`;
    this.bannerTimer = 2.2;

    const queue: Array<{ kind: ActionEnemyKind; delay: number }> = [];
    const baseCount = 8 + this.waveIndex * 3 + Math.min(8, Math.floor(this.siegeLevel * 0.6));

    if (isBossWave) {
      queue.push({ kind: 'boss', delay: 0.6 });
      for (let i = 0; i < Math.floor(baseCount * 0.65); i++) {
        const pool: ActionEnemyKind[] = ['scout', 'shieldbearer', 'sapper', 'phase_jumper'];
        queue.push({ kind: pool[i % pool.length], delay: 1.5 });
      }
    } else {
      for (let i = 0; i < baseCount; i++) {
        const roll = (i * 37 + this.waveIndex * 13 + this.siegeLevel * 7) % 100;
        let kind: ActionEnemyKind = 'scout';
        if (roll > 84 && this.waveIndex >= 2) kind = 'juggernaut';
        else if (roll > 66) kind = 'sapper';
        else if (roll > 46) kind = 'shieldbearer';
        else if (roll > 28 && this.waveIndex >= 2) kind = 'phase_jumper';
        queue.push({ kind, delay: Math.max(0.55, 1.25 - this.waveIndex * 0.12) });
      }
    }

    this.spawnQueue = queue;
    this.spawnTimer = 0.25;
  }

  private spawnEnemy(kind: ActionEnemyKind) {
    const x = 48 + Math.random() * (BDA_WORLD_W - 96);
    const y = 34;
    const waveMult = 1 + (this.waveIndex - 1) * 0.16;
    const siegeMult = 1 + Math.min(1.5, (this.siegeLevel - 1) * 0.08);
    const baseMobHp = this.heroEffectiveDps * 1.15 * waveMult;

    let hp = baseMobHp;
    let speed = 78;
    let radius = 16;
    let bulletDamage = 20;
    let contactDamage = 26;
    let color = '#FB7185';
    let accent = '#FDA4AF';
    let name = 'Разведчик';
    let renderType: EnemyType | 'base_siege_boss' = 'scout';
    let isBoss = false;

    if (kind === 'shieldbearer') {
      name = 'Щитоносец';
      renderType = 'shieldbearer';
      hp = baseMobHp * 1.75;
      speed = 56;
      radius = 19;
      bulletDamage = 18;
      contactDamage = 32;
      color = '#F59E0B';
      accent = '#FDE68A';
    } else if (kind === 'sapper') {
      name = 'Сапёр';
      renderType = 'sapper';
      hp = baseMobHp * 1.1;
      speed = 98;
      radius = 16;
      bulletDamage = 0;
      contactDamage = 52;
      color = '#EF4444';
      accent = '#FCA5A5';
    } else if (kind === 'phase_jumper') {
      name = 'Фантом-снайпер';
      renderType = 'sniper';
      hp = baseMobHp * 1.3;
      speed = 68;
      radius = 17;
      bulletDamage = 28;
      contactDamage = 24;
      color = '#A855F7';
      accent = '#E9D5FF';
    } else if (kind === 'juggernaut') {
      name = 'Джаггернаут';
      renderType = 'juggernaut';
      hp = baseMobHp * 3.1;
      speed = 44;
      radius = 23;
      bulletDamage = 22;
      contactDamage = 48;
      color = '#F97316';
      accent = '#FDBA74';
    } else if (kind === 'boss') {
      name = 'Осадный Титан Роя';
      renderType = 'base_siege_boss';
      isBoss = true;
      hp = this.heroEffectiveDps * 22 * Math.min(1.6, siegeMult);
      speed = 42;
      radius = 34;
      bulletDamage = 24;
      contactDamage = 65;
      color = '#E11D48';
      accent = '#F43F5E';
    }

    this.enemies.push({
      id: this.idCounter++,
      kind,
      renderType,
      name,
      x: isBoss ? BDA_WORLD_W / 2 : x,
      y: isBoss ? 64 : y,
      vx: 0,
      vy: 0,
      headingAngle: Math.PI / 2,
      radius,
      hp: Math.round(hp),
      maxHp: Math.round(hp),
      speed,
      bulletDamage,
      contactDamage,
      fireCd: 1.0 + Math.random() * 0.9,
      patternIdx: 0,
      stunTimer: 0,
      slowTimer: 0,
      hitFlash: 0,
      muzzleFlash: 0,
      recoilOffset: 0,
      isBoss,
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

    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    if (this.overdriveActiveTimer > 0) {
      this.overdriveActiveTimer = Math.max(0, this.overdriveActiveTimer - dt);
    }
    for (const sid of this.skillIds) {
      if ((this.skillCooldowns[sid] || 0) > 0) {
        this.skillCooldowns[sid] = Math.max(0, this.skillCooldowns[sid] - dt);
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
          this.wavePauseTimer = 2.0;
          this.startNextWave();
        }
      }
    }

    this.updateHero(dt);
    this.updateCamera(dt);
    this.updateSupportUnits(dt);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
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
    const cc = this.buildings.find((b) => b.isCommandCenter);
    const targetX = this.heroRespawnTimer > 0 && cc ? cc.x : this.heroX;
    const targetY = this.heroRespawnTimer > 0 && cc ? cc.y - 80 : this.heroY - 45;
    const smooth = Math.min(1, dt * 6.5);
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

    // 1. Resolve X axis independently
    this.heroX = Math.max(20, Math.min(BDA_WORLD_W - 20, this.heroX + dx));
    for (const b of this.buildings) {
      if (!b.alive) continue;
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
      if (!b.alive) continue;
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
    if (this.heroMuzzleFlash > 0) this.heroMuzzleFlash = Math.max(0, this.heroMuzzleFlash - dt * 9);
    if (this.heroRecoil > 0) this.heroRecoil = Math.max(0, this.heroRecoil - dt * 16);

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
      }
      return;
    }

    // Shield regeneration (longer 4.3s delay so cover & dash matter)
    if (this.heroShieldRegenDelay > 0) {
      this.heroShieldRegenDelay -= dt;
    } else if (this.heroShield < this.heroMaxShield) {
      this.heroShield = Math.min(this.heroMaxShield, this.heroShield + this.heroMaxShield * 0.24 * dt);
    }

    // Movement / Dash with independent X/Y axis sliding
    const moveSpeed = this.overdriveActiveTimer > 0 ? 275 : 225;
    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      const dashSpeed = 720;
      this.moveHeroWithSliding(this.dashDirX * dashSpeed * dt, this.dashDirY * dashSpeed * dt);
      this.dashGhosts.push({
        x: this.heroX,
        y: this.heroY,
        angle: this.heroAimAngle,
        life: 0.18,
        maxLife: 0.18,
      });
    } else {
      this.moveHeroWithSliding(this.joyX * moveSpeed * dt, this.joyY * moveSpeed * dt);
    }

    // Auto-aim & auto-fire at nearest enemy
    let nearest: ActionEnemy | null = null;
    let bestDist = 440;
    for (const e of this.enemies) {
      const d = Math.hypot(e.x - this.heroX, e.y - this.heroY);
      if (d < bestDist) {
        bestDist = d;
        nearest = e;
      }
    }

    if (nearest) {
      this.heroAimAngle = Math.atan2(nearest.y - this.heroY, nearest.x - this.heroX);
      this.heroFireCd -= dt * (this.overdriveActiveTimer > 0 ? 1.55 : 1.0);
      if (this.heroFireCd <= 0) {
        this.heroFireCd = 1 / this.heroFireRate;
        this.fireHeroWeapon(this.heroAimAngle);
      }
    } else {
      if (Math.hypot(this.joyX, this.joyY) > 0.1) {
        this.heroAimAngle = Math.atan2(this.joyY, this.joyX);
      }
      this.heroFireCd = Math.max(0, this.heroFireCd - dt);
    }
  }

  private fireHeroWeapon(angle: number) {
    const isCrit = Math.random() < this.heroCritChance;
    const dmg = Math.round(this.heroShotDamage * (isCrit ? this.heroCritMult : 1));
    const speed = 560;
    const salvo = Math.min(3, this.weapon.homingSalvoCount || 1);

    this.heroMuzzleFlash = 1.0;
    this.heroRecoil = 3.2;

    for (let s = 0; s < salvo; s++) {
      const spread = salvo > 1 ? (s - (salvo - 1) / 2) * 0.14 : 0;
      const a = angle + spread;
      this.projectiles.push({
        id: this.idCounter++,
        fromPlayer: true,
        projKind: 'plasma',
        x: this.heroX + Math.cos(a) * 18,
        y: this.heroY + Math.sin(a) * 18,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        radius: isCrit ? 5.5 : 4.4,
        damage: salvo > 1 ? Math.round(dmg / Math.sqrt(salvo)) : dmg,
        color: isCrit ? '#FDE047' : this.weapon.projectileColor || '#38BDF8',
        life: 1.4,
        pierceLeft: Math.max(1, this.weapon.pierceCount || 1),
        splashRadius: this.weapon.splashRadius ? Math.min(62, this.weapon.splashRadius) : 0,
        splashMult: this.weapon.splashMult || 0,
        hitIds: new Set<number>(),
      });
    }
    soundEngine.shot(isCrit, this.weapon.id);
  }

  private updateSupportUnits(dt: number) {
    for (const b of this.buildings) {
      if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt * 4);
      if (b.muzzleFlash > 0) b.muzzleFlash = Math.max(0, b.muzzleFlash - dt * 6);
    }

    const aliveTurrets = this.buildings.filter((b) => b.alive && b.isTurret);
    const totalSupporters = aliveTurrets.length + this.miniHeroes.length;
    if (totalSupporters === 0) return;

    const perUnitDps = this.supportDpsBudget / totalSupporters;

    // 1. Turrets
    for (const b of aliveTurrets) {
      b.fireCd -= dt;
      if (b.fireCd <= 0 && this.enemies.length > 0) {
        let target: ActionEnemy | null = null;
        let bestD = 320;
        for (const e of this.enemies) {
          const d = Math.hypot(e.x - b.x, e.y - b.y);
          if (d < bestD) {
            bestD = d;
            target = e;
          }
        }
        if (target) {
          b.aimAngle = Math.atan2(target.y - b.y, target.x - b.x);
          const rate = b.turretKind === 'mortar' ? 0.7 : b.turretKind === 'laser' ? 1.4 : 1.8;
          b.fireCd = 1 / rate;
          b.muzzleFlash = 1;
          const dmg = Math.max(6, Math.round(perUnitDps / rate));
          this.projectiles.push({
            id: this.idCounter++,
            fromPlayer: true,
            projKind: b.turretKind === 'mortar' ? 'mortar_shell' : 'plasma',
            x: b.x + Math.cos(b.aimAngle) * 20,
            y: b.y + Math.sin(b.aimAngle) * 20,
            vx: Math.cos(b.aimAngle) * 430,
            vy: Math.sin(b.aimAngle) * 430,
            radius: b.turretKind === 'mortar' ? 5.5 : 3.6,
            damage: dmg,
            color: b.accent,
            life: 1.2,
            pierceLeft: 1,
            splashRadius: b.turretKind === 'mortar' ? 46 : 0,
            splashMult: b.turretKind === 'mortar' ? 0.5 : 0,
            hitIds: new Set<number>(),
          });
        } else {
          b.fireCd = 0.25;
        }
      }
    }

    // 2. Mini-heroes
    for (const mh of this.miniHeroes) {
      if (mh.muzzleFlash > 0) mh.muzzleFlash = Math.max(0, mh.muzzleFlash - dt * 7);
      const patrolX = mh.homeX + Math.sin(this.elapsedSec * 1.1 + mh.homeX) * 34;
      const patrolY = mh.homeY + Math.cos(this.elapsedSec * 0.9 + mh.homeY) * 16;
      mh.x += (patrolX - mh.x) * Math.min(1, dt * 3.5);
      mh.y += (patrolY - mh.y) * Math.min(1, dt * 3.5);

      mh.fireCd -= dt;
      if (mh.fireCd <= 0 && this.enemies.length > 0) {
        let target: ActionEnemy | null = null;
        let bestD = 360;
        for (const e of this.enemies) {
          const d = Math.hypot(e.x - mh.x, e.y - mh.y);
          if (d < bestD) {
            bestD = d;
            target = e;
          }
        }
        if (target) {
          mh.aimAngle = Math.atan2(target.y - mh.y, target.x - mh.x);
          const rate = 1.6;
          mh.fireCd = 1 / rate;
          mh.muzzleFlash = 1;
          const dmg = Math.max(8, Math.round(perUnitDps / rate));
          this.projectiles.push({
            id: this.idCounter++,
            fromPlayer: true,
            projKind: 'plasma',
            x: mh.x + Math.cos(mh.aimAngle) * 14,
            y: mh.y + Math.sin(mh.aimAngle) * 14,
            vx: Math.cos(mh.aimAngle) * 450,
            vy: Math.sin(mh.aimAngle) * 450,
            radius: 3.8,
            damage: dmg,
            color: mh.accent,
            life: 1.2,
            pierceLeft: 1,
            splashRadius: 0,
            splashMult: 0,
            hitIds: new Set<number>(),
          });
        } else {
          mh.fireCd = 0.3;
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
      let targetBuilding: CoverBuilding | null = cc && cc.alive ? cc : null;
      let targetingHero = false;

      const distToHero = heroAlive ? Math.hypot(this.heroX - e.x, this.heroY - e.y) : Infinity;
      if (heroAlive && (distToHero <= 340 || e.isBoss)) {
        targetX = this.heroX;
        targetY = this.heroY;
        targetBuilding = null;
        targetingHero = true;
      } else {
        let bestB: CoverBuilding | null = cc && cc.alive ? cc : null;
        let bestBDist = bestB ? Math.hypot(bestB.x - e.x, bestB.y - e.y) : Infinity;
        for (const b of this.buildings) {
          if (!b.alive || b.isCommandCenter) continue;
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
      const effSpeed = e.speed * (e.slowTimer > 0 ? 0.55 : 1.0);

      const desiredDist = e.kind === 'sapper' ? 0 : e.isBoss ? 220 : e.kind === 'phase_jumper' ? 210 : 145;

      if (dist > desiredDist || e.kind === 'sapper') {
        e.vx = (dx / dist) * effSpeed;
        e.vy = (dy / dist) * effSpeed;
      } else {
        const strafeDir = e.id % 2 === 0 ? 1 : -1;
        e.vx = -Math.sin(angle) * effSpeed * 0.45 * strafeDir;
        e.vy = Math.cos(angle) * effSpeed * 0.2;
      }

      // Axis-separated enemy movement around buildings
      e.x = Math.max(e.radius + 8, Math.min(BDA_WORLD_W - e.radius - 8, e.x + e.vx * dt));
      let exploded = false;
      for (const b of this.buildings) {
        if (!b.alive) continue;
        const hw = b.w / 2 + e.radius;
        const hh = b.h / 2 + e.radius;
        if (Math.abs(e.x - b.x) < hw && Math.abs(e.y - b.y) < hh) {
          if (e.kind === 'sapper') {
            this.damageBuilding(b, e.contactDamage * 1.45);
            this.spawnBurst(e.x, e.y, '#EF4444', 16);
            this.enemies.splice(i, 1);
            exploded = true;
            break;
          } else {
            e.x = e.x >= b.x ? b.x + hw : b.x - hw;
          }
        }
      }
      if (exploded) continue;

      e.y = Math.max(26, Math.min(BDA_WORLD_H - 36, e.y + e.vy * dt));
      for (const b of this.buildings) {
        if (!b.alive) continue;
        const hw = b.w / 2 + e.radius;
        const hh = b.h / 2 + e.radius;
        if (Math.abs(e.x - b.x) < hw && Math.abs(e.y - b.y) < hh) {
          if (e.kind === 'sapper') {
            this.damageBuilding(b, e.contactDamage * 1.45);
            this.spawnBurst(e.x, e.y, '#EF4444', 16);
            this.enemies.splice(i, 1);
            exploded = true;
            break;
          } else {
            e.y = e.y >= b.y ? b.y + hh : b.y - hh;
          }
        }
      }
      if (exploded) continue;

      // Sapper / melee contact with Hero
      if (heroAlive && Math.hypot(this.heroX - e.x, this.heroY - e.y) < e.radius + this.heroRadius + 2) {
        this.damageHero(e.contactDamage);
        if (e.kind === 'sapper') {
          this.spawnBurst(e.x, e.y, '#EF4444', 14);
          this.enemies.splice(i, 1);
          continue;
        } else {
          e.y -= 22;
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
          if (e.fireCd <= 0 && (targetingHero || targetBuilding)) {
            if (e.kind === 'phase_jumper' || e.isBoss) {
              e.telegraphTimer = 0.45;
              e.telegraphAngle = angle;
              e.fireCd = e.isBoss ? 1.85 : 2.3;
            } else {
              this.fireEnemyPattern(e, angle);
              e.fireCd =
                e.kind === 'juggernaut'
                  ? 2.4
                  : e.kind === 'shieldbearer'
                    ? 2.15
                    : 1.75 + Math.random() * 0.45;
            }
          }
        }
      }
    }
  }

  private fireEnemyPattern(e: ActionEnemy, aimAngle: number) {
    e.muzzleFlash = 1.0;
    e.recoilOffset = 3.0;

    const spawnBullet = (
      ang: number,
      spd: number,
      rad = 5.0,
      col = '#FB7185',
      projKind: 'plasma' | 'sniper_bolt' | 'mortar_shell' | 'boss_orb' = 'plasma'
    ) => {
      this.projectiles.push({
        id: this.idCounter++,
        fromPlayer: false,
        projKind,
        x: e.x + Math.cos(ang) * (e.radius + 5),
        y: e.y + Math.sin(ang) * (e.radius + 5),
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        radius: rad,
        damage: e.bulletDamage,
        color: col,
        life: 3.6,
        pierceLeft: 1,
        splashRadius: 0,
        splashMult: 0,
        hitIds: new Set<number>(),
      });
    };

    if (e.kind === 'scout') {
      spawnBullet(aimAngle, 210, 4.8, '#FB7185', 'plasma');
    } else if (e.kind === 'shieldbearer') {
      for (const offset of [-0.26, 0, 0.26]) {
        spawnBullet(aimAngle + offset, 190, 5.2, '#F59E0B', 'plasma');
      }
    } else if (e.kind === 'phase_jumper') {
      spawnBullet(aimAngle, 290, 5.0, '#C084FC', 'sniper_bolt');
      e.x = Math.max(36, Math.min(BDA_WORLD_W - 36, e.x + (Math.random() < 0.5 ? -56 : 56)));
    } else if (e.kind === 'juggernaut') {
      const base = this.elapsedSec;
      for (let k = 0; k < 6; k++) {
        spawnBullet(base + (k * Math.PI * 2) / 6, 160, 5.6, '#F97316', 'mortar_shell');
      }
    } else if (e.kind === 'boss') {
      e.patternIdx = (e.patternIdx + 1) % 3;
      if (e.patternIdx === 0) {
        for (let k = -2; k <= 2; k++) {
          spawnBullet(aimAngle + k * 0.2, 205, 6.0, '#F43F5E', 'plasma');
        }
      } else if (e.patternIdx === 1) {
        for (let k = 0; k < 10; k++) {
          spawnBullet(aimAngle + (k * Math.PI * 2) / 10, 168, 5.6, '#E879F9', 'mortar_shell');
        }
      } else {
        for (const off of [-0.1, 0, 0.1]) {
          spawnBullet(aimAngle + off, 260, 5.5, '#FB7185', 'sniper_bolt');
        }
      }
    }
  }

  private updateProjectiles(dt: number) {
    const heroAlive = this.heroRespawnTimer <= 0;

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;

      if (
        p.life <= 0 ||
        p.x < -16 ||
        p.x > BDA_WORLD_W + 16 ||
        p.y < -16 ||
        p.y > BDA_WORLD_H + 16
      ) {
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.fromPlayer) {
        let consumed = false;
        for (let j = this.enemies.length - 1; j >= 0; j--) {
          const e = this.enemies[j];
          if (p.hitIds.has(e.id)) continue;
          if (Math.hypot(p.x - e.x, p.y - e.y) <= e.radius + p.radius) {
            p.hitIds.add(e.id);
            this.damageEnemy(e, p.damage, p.color);
            if (p.splashRadius > 0 && p.splashMult > 0) {
              for (const other of this.enemies) {
                if (other.id !== e.id && Math.hypot(other.x - e.x, other.y - e.y) <= p.splashRadius) {
                  this.damageEnemy(other, Math.round(p.damage * p.splashMult), p.color);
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
        if (consumed) this.projectiles.splice(i, 1);
      } else {
        // Enemy bullet blocked by 2.5D cover buildings
        let blocked = false;
        for (const b of this.buildings) {
          if (!b.alive) continue;
          if (
            Math.abs(p.x - b.x) <= b.w / 2 + p.radius &&
            Math.abs(p.y - b.y) <= b.h / 2 + p.radius
          ) {
            this.damageBuilding(b, p.damage);
            this.spawnBurst(p.x, p.y, b.accent, 4);
            blocked = true;
            break;
          }
        }
        if (blocked) {
          this.projectiles.splice(i, 1);
          continue;
        }

        if (heroAlive && Math.hypot(p.x - this.heroX, p.y - this.heroY) <= this.heroRadius + p.radius - 1) {
          this.damageHero(p.damage);
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  private damageEnemy(e: ActionEnemy, amount: number, color: string) {
    e.hp -= amount;
    e.hitFlash = 1;
    if (e.hp <= 0) {
      const idx = this.enemies.indexOf(e);
      if (idx >= 0) this.enemies.splice(idx, 1);
      this.enemiesDefeated += 1;
      if (e.isBoss) this.bossDefeated = true;
      this.overdriveCharge = Math.min(100, this.overdriveCharge + (e.isBoss ? 35 : 5));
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

  private damageHero(amount: number) {
    if (this.heroInvulnTimer > 0 || this.heroRespawnTimer > 0) return;
    this.heroHitFlash = 1;
    this.heroShieldRegenDelay = this.heroShieldRegenWait;
    this.screenShake = 5;
    soundEngine.bastionHit(this.heroShield > 0);

    let rem = amount;
    if (this.heroShield > 0) {
      const absorbed = Math.min(this.heroShield, rem);
      this.heroShield -= absorbed;
      rem -= absorbed;
    }
    if (rem > 0) {
      this.heroHp -= rem;
    }
    this.heroInvulnTimer = 0.28;

    if (this.heroHp <= 0) {
      this.heroHp = 0;
      this.heroLives -= 1;
      this.spawnBurst(this.heroX, this.heroY, '#F43F5E', 22);
      if (this.heroLives <= 0) {
        this.spawnFloatingText(this.heroX, this.heroY - 24, 'ГЕРОЙ ПАЛ!', '#F43F5E');
        this.finishMatch(false);
      } else {
        this.heroRespawnTimer = 4.0;
        this.spawnFloatingText(this.heroX, this.heroY - 24, 'ВОЗРОЖДЕНИЕ 4с', '#FBBF24');
      }
      this.emitHud();
    }
  }

  private damageBuilding(b: CoverBuilding, amount: number) {
    if (!b.alive) return;
    b.hp -= amount;
    b.hitFlash = 1;
    if (b.hp <= 0) {
      b.hp = 0;
      b.alive = false;
      this.spawnBurst(b.x, b.y, b.accent, b.isCommandCenter ? 28 : 16);
      this.spawnFloatingText(
        b.x,
        b.y - 16,
        b.isCommandCenter ? 'ШТАБ РАЗРУШЕН!' : `${b.name} разрушен`,
        '#F43F5E'
      );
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
            this.spawnFloatingText(this.heroX, this.heroY - 24, '+HP', '#34D399');
          } else {
            this.overdriveCharge = Math.min(100, this.overdriveCharge + 18);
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
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y -= 28 * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }

    for (let i = this.dashGhosts.length - 1; i >= 0; i--) {
      this.dashGhosts[i].life -= dt;
      if (this.dashGhosts[i].life <= 0) this.dashGhosts.splice(i, 1);
    }
  }

  private spawnBurst(x: number, y: number, color: string, count: number) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 50 + Math.random() * 145;
      const life = 0.22 + Math.random() * 0.28;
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

  private spawnFloatingText(x: number, y: number, text: string, color: string) {
    this.floatingTexts.push({ x, y, text, color, life: 0.9, maxLife: 0.9 });
  }

  private finishMatch(victory: boolean) {
    if (this.finished) return;
    this.finished = true;
    this.emitHud();

    const cc = this.buildings.find((b) => b.isCommandCenter);
    const ccHpPercent = cc ? Math.round((cc.hp / Math.max(1, cc.maxHp)) * 100) : 0;
    const structuresAlive = this.buildings.filter((b) => b.alive).length;
    const structuresTotal = this.buildings.length;

    const baseRew = getBaseSiegeRewards(this.siegeLevel, 1);
    const lootMult = this.activeBoosters.includes('loot_scanner') ? 1.35 : 1.0;
    const rewardScale = victory ? lootMult : 0.22;
    const baseNanites = 12 + this.siegeLevel * 5;
    if (victory) soundEngine.victory();
    else soundEngine.defeat();

    const outcome: BaseDefenseOutcome = {
      victory,
      siegeLevel: this.siegeLevel,
      ccHpPercent,
      structuresIntact: structuresAlive,
      structuresTotal,
      wallsIntact: structuresAlive === structuresTotal,
      enemiesDefeated: this.enemiesDefeated,
      bossDefeated: this.bossDefeated,
      alloyEarned: Math.round(baseRew.alloy * rewardScale),
      techDataEarned: Math.round(baseRew.techData * rewardScale),
      nanitesEarned: Math.round(baseNanites * rewardScale),
      crystalsEarned: Math.round(baseRew.crystals * rewardScale),
      swarmCoresEarned: victory && this.bossDefeated ? Math.max(1, Math.floor(this.siegeLevel / 3)) : 0,
      consumedItems: {},
    };

    this.onFinish(outcome);
  }

  private emitHud() {
    const cc = this.buildings.find((b) => b.isCommandCenter);
    const bossEntity = this.enemies.find((e) => e.isBoss);
    this.onHudUpdate({
      siegeLevel: this.siegeLevel,
      waveIndex: Math.max(1, this.waveIndex),
      totalWaves: this.totalWaves,
      enemiesRemaining: this.enemies.length + this.spawnQueue.length,
      ccHp: Math.round(cc?.hp ?? 0),
      ccMaxHp: Math.round(cc?.maxHp ?? 1000),
      structuresAlive: this.buildings.filter((b) => b.alive).length,
      structuresTotal: this.buildings.length,
      heroHp: Math.round(this.heroHp),
      heroMaxHp: this.heroMaxHp,
      heroShield: Math.round(this.heroShield),
      heroMaxShield: this.heroMaxShield,
      heroLives: this.heroLives,
      heroMaxLives: this.heroMaxLives,
      heroRespawnTimer: Number(this.heroRespawnTimer.toFixed(1)),
      dashCooldown: Number(this.dashCooldown.toFixed(1)),
      dashMaxCooldown: this.dashMaxCooldown,
      overdriveCharge: Math.round(this.overdriveCharge),
      overdriveActiveTimer: Number(this.overdriveActiveTimer.toFixed(1)),
      skills: this.skillIds.map((sid) => {
        const def = getSkillById(sid);
        const cd = this.skillCooldowns[sid] || 0;
        return {
          id: sid,
          name: def.name,
          accent: def.accent,
          cooldown: Number(cd.toFixed(1)),
          maxCooldown: this.skillMaxCooldowns[sid] || 10,
          ready: cd <= 0,
        };
      }),
      boss: bossEntity
        ? { name: bossEntity.name, hp: Math.round(bossEntity.hp), maxHp: bossEntity.maxHp }
        : null,
      bannerText: this.bannerTimer > 0 ? this.bannerText : '',
      elapsedSec: this.elapsedSec,
    });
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
    ctx.fillStyle = '#060A15';
    ctx.fillRect(0, 0, cw, ch);

    // Camera viewport: show ~440 world px across canvas width so 2.5D buildings & ships look crisp and large
    const viewWorldW = Math.min(BDA_WORLD_W, 440);
    const scale = cw / viewWorldW;
    const viewWorldH = ch / scale;

    const halfVW = viewWorldW / 2;
    const halfVH = viewWorldH / 2;
    const clampedCamX =
      viewWorldW >= BDA_WORLD_W
        ? BDA_WORLD_W / 2
        : Math.max(halfVW, Math.min(BDA_WORLD_W - halfVW, this.camX));
    const clampedCamY =
      viewWorldH >= BDA_WORLD_H
        ? BDA_WORLD_H / 2
        : Math.max(halfVH, Math.min(BDA_WORLD_H - halfVH, this.camY));

    const shakeX = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake : 0;
    const shakeY = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake : 0;

    ctx.translate(
      cw / 2 - (clampedCamX + shakeX) * scale,
      ch / 2 - (clampedCamY + shakeY) * scale
    );
    ctx.scale(scale, scale);

    // Arena deck & atmospheric lighting
    const bgGrad = ctx.createLinearGradient(0, 0, 0, BDA_WORLD_H);
    bgGrad.addColorStop(0, '#160B1D');
    bgGrad.addColorStop(0.18, '#0A1222');
    bgGrad.addColorStop(0.84, '#08101E');
    bgGrad.addColorStop(1, '#091E28');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, BDA_WORLD_W, BDA_WORLD_H);

    // Armored deck plates & subtle tactical grid
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.065)';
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

    // Perimeter border
    ctx.strokeStyle = 'rgba(45, 212, 191, 0.25)';
    ctx.lineWidth = 2;
    ctx.strokeRect(2, 2, BDA_WORLD_W - 4, BDA_WORLD_H - 4);

    // Top breach portal glow
    const breachGrad = ctx.createLinearGradient(0, 0, 0, 62);
    breachGrad.addColorStop(0, 'rgba(244, 63, 94, 0.36)');
    breachGrad.addColorStop(1, 'rgba(244, 63, 94, 0)');
    ctx.fillStyle = breachGrad;
    ctx.fillRect(0, 0, BDA_WORLD_W, 62);

    // 2.5D Buildings (Command Center, Turrets, Base Modules, Cover)
    for (const b of this.buildings) {
      this.drawBuilding25D(ctx, b);
    }

    // Pickups
    for (const o of this.pickups) {
      const pulse = 1 + 0.16 * Math.sin(this.elapsedSec * 9 + o.id);
      ctx.save();
      ctx.fillStyle = o.kind === 'heal' ? '#34D399' : '#FDE047';
      ctx.beginPath();
      ctx.arc(o.x, o.y, 7.5 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.4;
      ctx.stroke();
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

    // Player Hero (detailed 2.5D exo-fighter with equipped weapon, recoil & muzzle flash)
    if (this.heroRespawnTimer <= 0) {
      const skin = getHeroSkinById(this.progress.selectedSkin);
      ctx.save();
      if (this.heroInvulnTimer > 0 && Math.floor(this.elapsedSec * 20) % 2 === 0) {
        ctx.globalAlpha = 0.6;
      }
      if (this.heroShield > 0) {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(this.heroX, this.heroY, this.heroRadius + 7, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.translate(this.heroX, this.heroY);
      ctx.rotate(this.heroAimAngle + Math.PI / 2);
      drawGuardianHeroUnit(ctx, {
        skin,
        weaponId: this.weapon.id,
        x: 0,
        y: 0,
        scale: 0.92,
        time: this.elapsedSec,
        recoil: this.heroRecoil,
        muzzleFlash: this.heroMuzzleFlash,
        muzzleColor: this.weapon.projectileColor || '#38BDF8',
        overdrive: this.overdriveActiveTimer > 0,
        thrusterPower: this.dashTimer > 0 ? 1.4 : Math.hypot(this.joyX, this.joyY),
      });
      ctx.restore();
    }

    // Enemies (full Campaign multi-layered ship models rotated toward heading)
    for (const e of this.enemies) {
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

    // Floating texts
    ctx.font = '700 12px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    for (const ft of this.floatingTexts) {
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();

    // Screen-space Wave Banner (always centered at top of visible viewport)
    if (this.bannerTimer > 0 && this.bannerText) {
      ctx.save();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const bw = 250 * dpr;
      const bh = 28 * dpr;
      const bx = (cw - bw) / 2;
      const by = 16 * dpr;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = 'rgba(45, 212, 191, 0.7)';
      ctx.lineWidth = 1.4 * dpr;
      ctx.strokeRect(bx, by, bw, bh);
      ctx.font = `800 ${11 * dpr}px "Unbounded", system-ui, sans-serif`;
      ctx.fillStyle = '#F8FAFC';
      ctx.textAlign = 'center';
      ctx.fillText(this.bannerText, cw / 2, by + 18 * dpr);
      ctx.restore();
    }
  }

  private drawBuilding25D(ctx: CanvasRenderingContext2D, b: CoverBuilding) {
    const x0 = b.x - b.w / 2;
    const y0 = b.y - b.h / 2;

    if (!b.alive) {
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.5)';
      ctx.fillRect(x0, y0, b.w, b.h);
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.35)';
      ctx.setLineDash([5, 4]);
      ctx.strokeRect(x0, y0, b.w, b.h);
      ctx.restore();
      return;
    }

    drawBaseStructureCanvas(ctx, {
      defId: b.defId,
      x: x0,
      y: y0,
      w: b.w,
      h: b.h,
      level: b.level,
      time: this.elapsedSec,
      aimAngle: b.aimAngle,
      hitFlash: b.hitFlash,
      muzzleFlash: b.muzzleFlash,
      hasShield: b.isCommandCenter,
      defenseMode: true,
    });

    // Compact HP bar above damaged buildings (and always on Command Center)
    if (b.isCommandCenter || b.hp < b.maxHp) {
      ctx.save();
      const bw = b.w * 0.85;
      const bx = b.x - bw / 2;
      const by = y0 - 8;
      const pct = Math.max(0, b.hp / Math.max(1, b.maxHp));
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fillRect(bx, by, bw, 5);
      ctx.fillStyle = pct > 0.5 ? '#2DD4BF' : pct > 0.25 ? '#F59E0B' : '#F43F5E';
      ctx.fillRect(bx, by, bw * pct, 5);
      ctx.restore();
    }
  }

  private drawEnemyShipModel(ctx: CanvasRenderingContext2D, e: ActionEnemy) {
    ctx.save();

    // Sniper / Boss telegraph beam
    if (e.telegraphTimer > 0) {
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.65)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([7, 4]);
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(
        e.x + Math.cos(e.telegraphAngle) * 320,
        e.y + Math.sin(e.telegraphAngle) * 320
      );
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Rotate multi-layered Campaign ship model so its nose points along headingAngle
    ctx.translate(e.x, e.y);
    ctx.save();
    ctx.rotate(e.headingAngle - Math.PI / 2);
    const shipScale = e.isBoss ? 1.12 : e.kind === 'juggernaut' ? 0.92 : 0.82;
    ctx.scale(shipScale, shipScale);
    drawEnemyShip(ctx, {
      type: e.renderType,
      time: this.elapsedSec,
      hitFlash: e.hitFlash > 0.1,
      slowed: e.slowTimer > 0,
      elite: e.isBoss || e.kind === 'juggernaut',
      shieldActive: e.kind === 'shieldbearer',
      muzzleFlash: e.muzzleFlash,
      recoilOffset: e.recoilOffset,
      hpRatio: e.hp / Math.max(1, e.maxHp),
      danger: e.kind === 'sapper' ? 0.8 : 0,
      sniperAimProgress: e.telegraphTimer > 0 ? 1 - e.telegraphTimer / 0.45 : 0,
    });
    ctx.restore();

    // Compact HP bar above enemy
    const bw = e.isBoss ? 68 : 30;
    const pct = Math.max(0, e.hp / Math.max(1, e.maxHp));
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fillRect(-bw / 2, -e.radius - 10, bw, 4.5);
    ctx.fillStyle = e.isBoss ? '#F43F5E' : e.color;
    ctx.fillRect(-bw / 2, -e.radius - 10, bw * pct, 4.5);

    ctx.restore();
  }
}
